// Curtain-wall shader for the hero tower. One quad draws every glazing bay of a facade:
// bays, mullions, transoms, sky-tinted panes and warm lit interiors driven by a tiny data texture
// (bays x storeys). Real 3D slabs, fins and balustrades sit in front of it.
import * as THREE from 'three';

export function createLitMap(cols = 8, rows = 32) {
  const data = new Uint8Array(cols * rows * 4);
  const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return {
    tex,
    cols,
    rows,
    // row and bay are 0-based, level 0..1, seed picks the interior variation
    set(row, bay, level, seed) {
      const k = (row * cols + bay) * 4;
      data[k] = Math.round(level * 255);
      if (seed !== undefined) data[k + 1] = seed;
      tex.needsUpdate = true;
    },
  };
}

// Bay boundaries (0..1 across the facade) from relative bay widths.
export function bayBounds(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  const out = [0];
  let acc = 0;
  for (const w of weights) {
    acc += w;
    out.push(acc / total);
  }
  return out;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uLit;
uniform vec2 uLitSize;
uniform float uLitFrom;
uniform float uBounds[9];
uniform float uBays;
uniform float uFloors;
uniform float uFloor0;
uniform float uWidth;
uniform float uStorey;
uniform float uSel;
uniform float uSelAmt;
uniform float uPane;
uniform float uMargin;
uniform float uTransoms;
uniform vec3 uGlassTop;
uniform vec3 uGlassBottom;
uniform vec3 uReflect;
uniform vec3 uFrame;
uniform vec3 uWarmA;
uniform vec3 uWarmB;
uniform vec2 uShade;
varying vec2 vUv;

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

// Anti-aliased line that never fully vanishes when it gets thinner than a pixel.
float lineMask(float d, float halfW) {
  float aa = max(fwidth(d), 1e-5);
  float m = 1.0 - smoothstep(halfW - aa, halfW + aa, d);
  return m * clamp(halfW / aa * 1.6, 0.5, 1.0);
}

void main() {
  float x = vUv.x;
  float bay;
  float b0;
  float b1;
  if (uBays > 0.0) {
    // equal bays
    bay = min(floor(x * uBays), uBays - 1.0);
    b0 = bay / uBays;
    b1 = (bay + 1.0) / uBays;
  } else {
    int bi = 0;
    for (int i = 1; i < 8; i++) {
      if (x >= uBounds[i]) bi = i;
    }
    b0 = uBounds[bi];
    b1 = uBounds[bi + 1];
    bay = float(bi);
  }
  float bayW = (b1 - b0) * uWidth;
  float bx = (x - b0) * uWidth;

  float fy = vUv.y * uFloors;
  float row = min(floor(fy), uFloors - 1.0);
  float v = fy - row;

  float gx0 = uMargin;
  float gx1 = bayW - uMargin;
  float n = max(1.0, floor((gx1 - gx0) / uPane + 0.5));
  float pw = (gx1 - gx0) / n;
  float px = clamp((bx - gx0) / pw, 0.0, n - 0.001);
  float pane = floor(px);
  float pf = px - pane;
  float mull = lineMask(min(pf, 1.0 - pf) * pw, 0.05);
  float ty = v * uTransoms;
  float tf = fract(ty);
  float trans = lineMask(min(tf, 1.0 - tf) * uStorey / uTransoms, 0.045);

  float tt = (row + v) / uFloors;
  vec3 glass = mix(uGlassBottom, uGlassTop, tt);
  float hp = hash(vec2(bay * 13.0 + pane, row + uFloor0 * 7.0));
  float hb = hash(vec2(bay + 3.7, row * 1.3 + uFloor0));
  glass *= 0.9 + 0.12 * hp + 0.08 * hb;
  // broad pale reflections of the sky and clouds, broken up pane by pane
  float sky = vnoise(vec2(x * uWidth / 13.0 + uFloor0, (row + v) * uStorey / 8.0));
  float refl = smoothstep(0.42, 0.92, sky) * (0.35 + 0.65 * hp);
  refl += smoothstep(0.9, 1.0, hash(vec2(pane + bay * 5.0, row * 3.1 + 1.7 + floor(ty)))) * 0.5;
  glass = mix(glass, uReflect, refl * 0.34);
  // soffit and balcony shadow darken the top of every storey
  glass *= mix(uShade.x, uShade.y, smoothstep(0.56, 0.8, v));

  vec4 L = texture2D(uLit, vec2((bay + 0.5) / uLitSize.x, (row + uFloor0 + 0.5) / uLitSize.y));
  float lit = L.r * step(uLitFrom, v);
  // the selected storey switches on from the centre outwards
  float sel = step(abs(row - uSel), 0.5) * smoothstep(0.0, 0.22, uSelAmt * 1.3 - abs(x - 0.5) * 2.0);
  lit = max(lit, sel);

  float seed = L.g * 255.0 + row * 3.0 + bay;
  float ph = hash(vec2(pane + 1.3, seed));
  vec3 warm = mix(uWarmB, uWarmA, clamp(0.3 + ph * 0.9 - abs(px / n - 0.5) * 0.4, 0.0, 1.0));
  warm *= mix(0.7, 1.1, smoothstep(0.05, 0.7, v));
  float fb = floor(bx / 0.9);
  float blk = step(0.58, hash(vec2(fb, seed + 9.0)));
  blk *= 1.0 - smoothstep(0.0, 0.05, v - (0.2 + 0.22 * hash(vec2(fb, seed))));
  warm = mix(warm, warm * vec3(0.42, 0.3, 0.22), blk * 0.75);
  warm += vec3(0.12, 0.09, 0.05) * smoothstep(0.8, 0.96, v);

  vec3 col = mix(glass, warm, lit);
  col = mix(col, uFrame, max(mull, trans) * (1.0 - 0.3 * lit));
  float aaX = max(fwidth(bx), 1e-5);
  float gmask = smoothstep(gx0 - aaX, gx0 + aaX, bx) * (1.0 - smoothstep(gx1 - aaX, gx1 + aaX, bx));
  col = mix(uFrame * 0.8, col, gmask);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createFacadeMaterial(lit, o) {
  const bounds = o.bounds || [0, 0, 0, 0, 0, 0, 0, 0, 1];
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uLit: { value: lit.tex },
      uLitSize: { value: new THREE.Vector2(lit.cols, lit.rows) },
      uLitFrom: { value: o.litFrom || 0 },
      uBounds: { value: bounds },
      uBays: { value: o.bays || 0 },
      uFloors: { value: o.floors },
      uFloor0: { value: o.floor0 },
      uWidth: { value: o.width },
      uStorey: { value: o.storey },
      uSel: { value: -10 },
      uSelAmt: { value: 0 },
      uPane: { value: o.pane || 1.15 },
      uMargin: { value: o.margin === undefined ? 0.4 : o.margin },
      uTransoms: { value: o.transoms || 2 },
      uGlassTop: { value: new THREE.Color(o.glassTop || '#1660c2') },
      uGlassBottom: { value: new THREE.Color(o.glassBottom || '#19539e') },
      uReflect: { value: new THREE.Color(o.reflect || '#4f9cec') },
      uFrame: { value: new THREE.Color(o.frame || '#0a2a6c') },
      uWarmA: { value: new THREE.Color(o.warmA || '#fff0cc') },
      uWarmB: { value: new THREE.Color(o.warmB || '#ffae52') },
      uShade: { value: new THREE.Vector2(...(o.shade || [1.05, 0.5])) },
    },
  });
}
