// Store materials. Lighting is baked on the CPU (light.js): static geometry carries it in its vertex
// colours, tapes carry one value per box face. The shaders only add the distance fade to black, so a
// fragment costs one texture fetch and a multiply — cheap on phones and in software renderers.
// There are no scene lights and no shadow maps.

import * as THREE from 'three';
import { LIGHT_COLOR, AMBIENT } from './light.js';

export const storeUniforms = {
  uFog: { value: 0.125 },
  uOutScale: { value: 1 },     // 1 for the HDR pipeline, 0.25 when rendering to 8-bit targets
  uLightGain: { value: new Float32Array(16).fill(1) },   // per-panel flicker, emissive panels only
};

const VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vShade;
uniform float uFog, uFogScale, uOutScale;
#ifdef TAPE
  attribute float aFace;      // box face 0..5 (+x, -x, +y, -y, +z, -z); -x is the spine, +-z the cover
  attribute vec4 aFront;      // atlas rect (u0, v0, du, dv)
  attribute vec4 aSpine;
  attribute vec4 aTint;       // rgb edge colour, a = brightness
  attribute vec3 aLightA;     // baked light on faces +x, -x, +y
  attribute vec3 aLightB;     // baked light on faces -y, +z, -z
  uniform vec2 uWhite;        // uv of a white texel in the atlas, used by the plain edges
#endif
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 tint = vec3(1.0);
  vUv = uv;
  #ifdef USE_COLOR
    tint = color;
  #endif
  #ifdef TAPE
    bool cover = aFace > 3.5, spine = aFace > 0.5 && aFace < 1.5;
    vec4 r = cover ? aFront : aSpine;
    vUv = (cover || spine) ? r.xy + uv * r.zw : uWhite;
    vec3 la = aFace < 2.5 ? aLightA : aLightB;
    float f = aFace < 2.5 ? aFace : aFace - 3.0;
    float l = f < 0.5 ? la.x : (f < 1.5 ? la.y : la.z);
    tint = ((cover || spine) ? vec3(1.0) : aTint.rgb) * aTint.a
         * (vec3(${AMBIENT.join(', ')}) + vec3(${LIGHT_COLOR.map((v) => v.toFixed(3)).join(', ')}) * l);
  #endif
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  vec4 wp = modelMatrix * p;
  float d = distance(wp.xyz, cameraPosition) * uFog * uFogScale;
  vShade = tint * exp(-d * d) * uOutScale;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */`
varying vec2 vUv;
varying vec3 vShade;
#ifdef USE_TEX
  uniform sampler2D map;
#endif
void main() {
  #ifdef USE_TEX
    vec4 t = texture2D(map, vUv);
    #ifdef CUTOUT
      if (t.a < 0.5) discard;
    #endif
    gl_FragColor = vec4(t.rgb * vShade, 1.0);
  #else
    gl_FragColor = vec4(vShade, 1.0);
  #endif
}
`;

// Flat (vertex colours only), textured (map * vertex colours) or the instanced tape boxes.
export function storeMaterial({ map = null, vertexColors = true, tape = false, cutout = false, fogScale = 1, white = null } = {}) {
  const defines = {};
  if (map) defines.USE_TEX = 1;
  if (tape) defines.TAPE = 1;
  if (cutout) defines.CUTOUT = 1;
  return new THREE.ShaderMaterial({
    defines,
    uniforms: {
      uFog: storeUniforms.uFog, uOutScale: storeUniforms.uOutScale,
      map: { value: map }, uFogScale: { value: fogScale }, uWhite: { value: white || new THREE.Vector2() },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    vertexColors,
  });
}

// Light panels and vents: vertex colour is emitted as-is (HDR), with lighter fog so the far panels
// still read as a receding row of lights. `aLight` picks the panel's flicker gain.
export function emissiveMaterial({ map = null, fogScale = 0.55 } = {}) {
  return new THREE.ShaderMaterial({
    defines: map ? { USE_TEX: 1 } : {},
    uniforms: { ...storeUniforms, map: { value: map }, uFogScale: { value: fogScale } },
    vertexShader: /* glsl */`
      attribute float aLight;
      uniform float uLightGain[16];
      uniform float uFog, uFogScale, uOutScale;
      varying vec3 vShade; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float d = distance(wp.xyz, cameraPosition) * uFog * uFogScale;
        vShade = color * uLightGain[int(aLight + 0.5)] * exp(-d * d) * uOutScale;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: FRAG,
    vertexColors: true,
  });
}
