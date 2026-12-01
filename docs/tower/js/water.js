// Bay water: a single quad whose shader mirrors a painted elevation of the shoreline.
// For each water fragment the mirrored ray is intersected with the tower plane analytically,
// then smeared by animated ripples, which gives the long warm light streaks of calm water.
import * as THREE from 'three';

const FRAG = /* glsl */ `
uniform sampler2D uMirror;
uniform vec2 uMirrorSize;
uniform float uTime;
uniform float uRefZ;
uniform float uShoreZ;
uniform vec3 uTint;
uniform vec3 uBase;
varying vec3 vW;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float dw = max(cameraPosition.z - vW.z, 1.0);
  float k = (cameraPosition.z - uRefZ) / dw;
  float dz = vW.z - uShoreZ;

  float r1 = vnoise(vec2(vW.x * 0.05 + uTime * 0.2, vW.z * 0.26 - uTime * 0.3));
  float r2 = vnoise(vec2(vW.x * 0.17 - uTime * 0.27, vW.z * 0.9 + uTime * 0.45));
  float r3 = vnoise(vec2(vW.x * 0.46 + uTime * 0.35, vW.z * 2.4 - uTime * 0.8));
  float rip = r1 * 0.5 + r2 * 0.3 + r3 * 0.2;
  float rough = rip - 0.5;

  float hm = cameraPosition.y * (k - 1.0);
  float xm = cameraPosition.x + (vW.x - cameraPosition.x) * k;
  vec2 a = vec2((xm + rough * 5.0) / uMirrorSize.x + 0.5, (hm * (1.0 + rough * 1.6) + 0.6) / uMirrorSize.y);
  vec2 b = vec2((xm - rough * 3.0) / uMirrorSize.x + 0.5, (hm * (1.7 - rough * 1.4) + 2.2) / uMirrorSize.y);
  vec3 refl = texture2D(uMirror, a).rgb * 0.58 + texture2D(uMirror, b).rgb * 0.42;

  vec3 col = mix(uBase, refl * uTint, 0.62);
  col *= mix(1.0, 0.8, smoothstep(0.0, 300.0, dz));
  col *= 0.94 + rough * 0.4;
  col += smoothstep(0.62, 0.86, rip) * vec3(0.01, 0.03, 0.075);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createWater({ shoreZ, nearZ, mirror, mirrorHalfSpan, mirrorHeight, refZ }) {
  const depth = nearZ - shoreZ;
  const geo = new THREE.PlaneGeometry(6000, depth).rotateX(-Math.PI / 2).translate(0, 0, shoreZ + depth / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: FRAG,
    uniforms: {
      uMirror: { value: mirror },
      uMirrorSize: { value: new THREE.Vector2(mirrorHalfSpan * 2, mirrorHeight) },
      uTime: { value: 0 },
      uRefZ: { value: refZ },
      uShoreZ: { value: shoreZ },
      uTint: { value: new THREE.Color('#a9cbea') },
      uBase: { value: new THREE.Color('#0b60d2') },
    },
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}
