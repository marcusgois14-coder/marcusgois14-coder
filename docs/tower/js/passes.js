// Two tiny full-screen passes used between the skyline and the apartment:
//  - a navy radial backdrop that can fade in over the skyline (and is the floor-plan background)
//  - a vertical motion blur used only while the tower drops out of frame.
import * as THREE from 'three';

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function quadScene(material) {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return scene;
}

export function createBackdrop() {
  const camera = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      uniform float uAspect;
      uniform vec3 uInner;
      uniform vec3 uOuter;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - vec2(0.5, 0.54)) * vec2(min(uAspect, 1.9), 1.0);
        vec3 col = mix(uInner, uOuter, smoothstep(0.05, 0.92, length(p)));
        // a little dither hides gradient banding on 8-bit displays
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(col, uAlpha);
        #include <colorspace_fragment>
      }`,
    uniforms: {
      uAlpha: { value: 1 },
      uAspect: { value: 1.78 },
      uInner: { value: new THREE.Color('#24388c') },
      uOuter: { value: new THREE.Color('#070c22') },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const scene = quadScene(material);
  return {
    render(renderer, alpha, aspect) {
      material.uniforms.uAlpha.value = alpha;
      material.uniforms.uAspect.value = aspect;
      renderer.render(scene, camera);
    },
  };
}

export function createMotionBlur() {
  const camera = new THREE.Camera();
  const target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap;
      uniform float uBlur;
      varying vec2 vUv;
      void main() {
        vec3 acc = vec3(0.0);
        for (int i = 0; i < 11; i++) {
          float o = (float(i) / 10.0 - 0.5) * uBlur;
          acc += texture2D(tMap, vec2(vUv.x, clamp(vUv.y + o, 0.0, 1.0))).rgb;
        }
        gl_FragColor = vec4(acc / 11.0, 1.0);
        #include <colorspace_fragment>
      }`,
    uniforms: { tMap: { value: target.texture }, uBlur: { value: 0 } },
    depthTest: false,
    depthWrite: false,
  });
  const scene = quadScene(material);
  return {
    // amount = blur length as a fraction of the viewport height
    render(renderer, source, sourceCamera, amount, size) {
      const w = Math.max(2, Math.round(size.w * size.dpr * 0.5));
      const h = Math.max(2, Math.round(size.h * size.dpr * 0.5));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(source, sourceCamera);
      renderer.setRenderTarget(null);
      material.uniforms.uBlur.value = amount;
      renderer.render(scene, camera);
    },
  };
}
