// Blue-hour sky: a far backdrop plane with a vertical gradient and a slowly drifting cloud layer.
// Living in world space (not screen space) it zooms and parallaxes with the camera for free.
import * as THREE from 'three';
import { PAL, SKY_W, SKY_H, SKY_Y0, makeCloudTexture } from './textures.js';

// The gradient is evaluated per vertex (the plane is finely sliced vertically), which keeps the
// full-screen fragment work down to a single texture fetch.
const VERT = /* glsl */ `
uniform vec3 uCol[6];
uniform float uStop[6];
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vUv = uv;
  float h = ${SKY_Y0.toFixed(1)} + uv.y * ${SKY_H.toFixed(1)};
  vec3 col = uCol[0];
  for (int i = 1; i < 6; i++) {
    col = mix(col, uCol[i], smoothstep(uStop[i - 1], uStop[i], h));
  }
  vCol = col;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uClouds;
uniform float uDrift;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vec4 c = texture2D(uClouds, vec2(vUv.x + uDrift, vUv.y));
  gl_FragColor = vec4(mix(vCol, c.rgb, c.a), 1.0);
  #include <colorspace_fragment>
}`;

export function createSky({ camD, camH, z = -1500 }) {
  const s = (camD - z) / camD;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uClouds: { value: makeCloudTexture() },
      uDrift: { value: 0 },
      uCol: { value: PAL.sky.map(([, c]) => new THREE.Color(c)) },
      uStop: { value: PAL.sky.map(([h]) => h) },
    },
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SKY_W * s, SKY_H * s, 1, 64), material);
  mesh.position.set(0, camH + (SKY_Y0 + SKY_H / 2 - camH) * s, z);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time) {
      material.uniforms.uDrift.value = time * 0.00022;
    },
  };
}
