// Render pipeline: store -> scene target (HDR, or 8-bit on phones) -> quarter-res blur (bloom, and the
// depth-of-field backdrop of the inspect state) -> one VHS/CRT composite pass. The inspected tape renders into its own layer so it
// stays sharp over the blurred store.

import * as THREE from 'three';

const FS_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const DOWN_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(min(c * 0.25, vec3(24.0)), 1.0);
}
`;

const BLUR_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 0.227027;
  c += (texture2D(tMap, vUv + uStep * 1.384615).rgb + texture2D(tMap, vUv - uStep * 1.384615).rgb) * 0.316216;
  c += (texture2D(tMap, vUv + uStep * 3.230769).rgb + texture2D(tMap, vUv - uStep * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
`;

const FINAL_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene, tBlur, tTape;
uniform float uPx;          // device pixels per CSS pixel
uniform float uTime, uBlurMix, uDim, uTapeOn, uTapeGain, uGlitch, uBloom, uExposure, uRange;
uniform vec2 uSoften;       // half-texel horizontal offset: tape-like softness that also hides stair-steps

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main() {
  vec2 uv = vUv;
  float n = hash(gl_FragCoord.xy / uPx + fract(uTime) * 91.7);
  // tracking glitch: a thin band that drifts up the picture and tears sideways
  // (visible for under a second out of every eleven)
  float cycle = fract((uTime + 6.0) / 11.0);
  float band = smoothstep(0.006, 0.0, abs(uv.y - (1.0 - cycle * 14.0))) * step(cycle, 0.0715) * uGlitch;
  uv.x += band * (n - 0.5) * 0.03;

  // chromatic fringing grows toward the edges: red and blue come from two opposite taps, green from both
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  vec2 ca = c * (0.0006 + r2 * 0.006);
  vec3 a = texture2D(tScene, uv + ca + uSoften).rgb, b = texture2D(tScene, uv - ca - uSoften).rgb;
  vec3 sharp = vec3(a.r, (a.g + b.g) * 0.5, b.b) * uRange;
  vec3 soft = texture2D(tBlur, uv).rgb * uRange;
  vec3 col = mix(sharp, soft, uBlurMix) * uDim + max(soft - 0.8, 0.0) * uBloom * (1.0 - 0.6 * uBlurMix);
  col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), 0.4 * uBlurMix);    // the store drains of colour behind the tape

  if (uTapeOn > 0.5) {
    vec4 t = texture2D(tTape, uv);
    col = col * (1.0 - t.a) + t.rgb * uTapeGain;    // the 8-bit tape layer is lifted so its whites survive the tone curve
  }

  // exposure with a soft shoulder (white at ~3x) so the light panels blow out, then a little contrast
  col *= uExposure;
  col = min(col * (1.0 + col * 0.11) / (1.0 + col), 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, 1.1);

  float line = abs(fract(gl_FragCoord.y / (uPx * 3.0)) - 0.5) * 2.0;     // soft scanlines, 3 CSS px pitch
  col *= 1.0 - 0.09 * line;
  col += (n - 0.5) * 0.045 * (1.0 - 0.5 * luma) + band * 0.07;
  col *= 1.0 - smoothstep(0.14, 0.75, r2) * 0.7;

  gl_FragColor = vec4(sqrt(max(col, 0.0)), 1.0);     // gamma 2.0 display encode
}
`;

export class Post {
  constructor(renderer, { msaa = 0, hdr = true } = {}) {
    this.renderer = renderer;
    const gl = renderer.getContext();
    const canFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.hdr = hdr && canFloat;
    this.type = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    // The 8-bit path stores scene radiance / 4 in sRGB targets so highlights above 1.0 survive.
    this.outScale = this.hdr ? 1 : 0.25;
    this.msaa = msaa;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri, null);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);

    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.down = mk(DOWN_FRAG, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.blur = mk(BLUR_FRAG, { tMap: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.final = mk(FINAL_FRAG, {
      tScene: { value: null }, tBlur: { value: null }, tTape: { value: null },
      uPx: { value: 1 }, uTime: { value: 0 }, uSoften: { value: new THREE.Vector2() },
      uBlurMix: { value: 0 }, uDim: { value: 1 }, uTapeOn: { value: 0 }, uTapeGain: { value: 1.8 }, uGlitch: { value: 1 },
      uBloom: { value: this.hdr ? 0.5 : 0.95 }, uExposure: { value: 1.0 }, uRange: { value: 1 / this.outScale },
    });

    this.rtScene = this.target(4, 4, true, msaa);
    this.rtA = this.target(2, 2, false, 0);
    this.rtB = this.target(2, 2, false, 0);
    this.rtTape = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, samples: 4, depthBuffer: true });
    this.rtTape.texture.colorSpace = THREE.SRGBColorSpace;
    this.clear = new THREE.Color(0, 0, 0);
  }

  target(w, h, depth, samples) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: this.type, depthBuffer: depth, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    if (this.type === THREE.UnsignedByteType) rt.texture.colorSpace = THREE.SRGBColorSpace;
    return rt;
  }

  setSize(w, h, pixelRatio) {
    const W = Math.max(2, Math.round(w * pixelRatio)), H = Math.max(2, Math.round(h * pixelRatio));
    this.rtScene.setSize(W, H);
    this.rtTape.setSize(W, H);
    const qw = Math.max(2, W >> 2), qh = Math.max(2, H >> 2);
    this.rtA.setSize(qw, qh); this.rtB.setSize(qw, qh);
    this.final.uniforms.uPx.value = pixelRatio;
    this.final.uniforms.uSoften.value.set((this.msaa ? 0.25 : 0.5) / W, 0);
    this.down.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.qTexel = [1 / qw, 1 / qh];
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  // state: { time, blur 0..1, dim 0..1 (1 = undimmed), glitch 0..1, tapeScene|null }
  render(scene, camera, state) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.setClearColor(this.clear, 1);
    r.clear();
    r.render(scene, camera);

    this.down.uniforms.tMap.value = this.rtScene.texture;
    this.pass(this.down, this.rtA);
    const iterations = state.blur > 0.01 ? 3 : 2;
    for (let i = 0; i < iterations; i++) {
      const spread = 1 + i * (1.2 + 0.8 * state.blur);
      this.blur.uniforms.tMap.value = this.rtA.texture;
      this.blur.uniforms.uStep.value.set(this.qTexel[0] * spread, 0);
      this.pass(this.blur, this.rtB);
      this.blur.uniforms.tMap.value = this.rtB.texture;
      this.blur.uniforms.uStep.value.set(0, this.qTexel[1] * spread);
      this.pass(this.blur, this.rtA);
    }

    const u = this.final.uniforms;
    if (state.tapeScene) {
      r.setRenderTarget(this.rtTape);
      r.setClearColor(this.clear, 0);
      r.clear();
      r.render(state.tapeScene, camera);
      u.tTape.value = this.rtTape.texture;
    }
    u.uTapeOn.value = state.tapeScene ? 1 : 0;
    u.tScene.value = this.rtScene.texture;
    u.tBlur.value = this.rtA.texture;
    u.uTime.value = state.time;
    u.uBlurMix.value = state.blur;
    u.uDim.value = state.dim;
    u.uGlitch.value = state.glitch;
    this.pass(this.final, null);
  }
}
