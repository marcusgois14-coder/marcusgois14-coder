// Floor exploration on the hero: picks the storey under the pointer, draws the outline band and
// the pearl marker in 3D, and positions the DOM tooltip + leader line next to the tower.
import * as THREE from 'three';
import { T, floorSpan, floorAt, floorInfo } from './floors.js';
import { clamp, damp } from './util.js';

const BAND_PAD = 3.4;

const BAND_FRAG = /* glsl */ `
uniform vec2 uHalf;
uniform float uOpacity;
varying vec2 vP;
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
void main() {
  float d = sdBox(vP, uHalf);
  float aa = max(fwidth(d), 1e-4);
  float lw = max(0.06, aa * 0.75);
  float line = 1.0 - smoothstep(lw - aa * 0.7, lw + aa * 0.7, abs(d));
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float glow = exp(-max(d, 0.0) / ${(BAND_PAD * 0.26).toFixed(2)}) * (1.0 - inside) * 0.42;
  glow += exp(-abs(min(d, 0.0)) / 0.45) * inside * 0.16;
  float a = max(line, inside * 0.14 + glow);
  gl_FragColor = vec4(vec3(0.86, 0.94, 1.0), a * uOpacity);
  #include <colorspace_fragment>
}`;

const MARK_FRAG = /* glsl */ `
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float aa = max(fwidth(r), 1e-4);
  float disc = 1.0 - smoothstep(0.58 - aa, 0.58 + aa, r);
  float ring = 1.0 - smoothstep(0.03, 0.03 + aa * 1.4, abs(r - 0.58));
  float halo = exp(-max(r - 0.58, 0.0) * 8.0) * (1.0 - disc) * 0.5;
  vec3 pearl = mix(vec3(1.0), vec3(0.93, 0.9, 0.86), smoothstep(0.0, 0.58, length(p + vec2(0.14, -0.16))));
  float a = max(disc * 0.84, ring) + halo;
  gl_FragColor = vec4(mix(pearl, vec3(1.0), ring), a * uOpacity * step(r, 1.0));
  #include <colorspace_fragment>
}`;

const QUAD_VERT = /* glsl */ `
uniform vec2 uFull;
varying vec2 vP;
varying vec2 vUv;
void main() {
  vUv = uv;
  vP = position.xy * uFull;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export function createExplore({ skyline, size, coarse, onEnter }) {
  const { camera } = skyline;
  const quad = new THREE.PlaneGeometry(1, 1);
  const overlay = { transparent: true, depthTest: false, depthWrite: false };
  const bandMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: BAND_FRAG,
    uniforms: { uFull: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2() }, uOpacity: { value: 0 } },
    ...overlay,
  });
  const band = new THREE.Mesh(quad, bandMat);
  band.renderOrder = 20;
  band.visible = false;
  const markMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: MARK_FRAG,
    uniforms: { uFull: { value: new THREE.Vector2(1, 1) }, uOpacity: { value: 0 } },
    ...overlay,
  });
  const marker = new THREE.Mesh(quad, markMat);
  marker.renderOrder = 21;
  marker.visible = false;
  skyline.scene.add(band, marker);

  const el = {
    tip: document.getElementById('tip'),
    leader: document.getElementById('leader'),
    num: document.getElementById('tipNum'),
    title: document.getElementById('tipTitle'),
    meta: document.getElementById('tipMeta'),
    badge: document.getElementById('tipBadge'),
    go: document.getElementById('tipGo'),
    hint: document.getElementById('hintText'),
    canvas: document.getElementById('stage'),
  };
  if (coarse) el.hint.textContent = 'Tap a floor to explore';
  el.tip.classList.toggle('is-touch', coarse);

  const state = {
    enabled: false,
    floor: 0, // floor shown by band/marker/tooltip
    x: 0,
    y: 0,
    pinned: false, // selected by tap (stays until cleared)
    tipOn: false,
    fade: 1, // external multiplier used by transitions
    tipW: 0,
    tipH: 0,
    span: null, // floorSpan of the shown floor
  };
  let bandOpacity = 0;
  let bandTarget = 0;

  const ray = new THREE.Vector3();
  const v = new THREE.Vector3();
  // Intersect the pointer ray with the tower's front plane (z = 0).
  function pick(clientX, clientY) {
    v.set((clientX / size.w) * 2 - 1, -(clientY / size.h) * 2 + 1, 0.5).unproject(camera);
    ray.copy(v).sub(camera.position);
    if (ray.z >= -1e-6) return null;
    const t = -camera.position.z / ray.z;
    const x = camera.position.x + ray.x * t;
    const y = camera.position.y + ray.y * t;
    const floor = floorAt(x, y);
    return floor ? { floor, x, y } : null;
  }

  function setFloor(floor, x, y) {
    if (floor !== state.floor) {
      state.floor = floor;
      if (floor) {
        const info = floorInfo(floor);
        const span = floorSpan(floor);
        state.span = span;
        const h = span.y1 - span.y0;
        band.scale.set(span.halfW * 2 + 0.7 + BAND_PAD * 2, h + BAND_PAD * 2, 1);
        band.position.set(0, span.y0 + h / 2, floor <= 2 ? 7.2 : floor >= T.CROWN_FLOOR ? 1.9 : 0.4);
        bandMat.uniforms.uFull.value.set(band.scale.x, band.scale.y);
        bandMat.uniforms.uHalf.value.set(span.halfW + 0.35, h / 2);
        el.num.textContent = floor;
        el.title.textContent = info.name;
        el.meta.textContent = info.meta;
        el.badge.textContent = info.badge;
        el.badge.classList.toggle('is-muted', info.status !== 'available');
        el.go.classList.toggle('is-shown', info.enterable);
        state.tipW = el.tip.offsetWidth;
        state.tipH = el.tip.offsetHeight;
      }
    }
    if (floor) {
      const span = state.span;
      state.x = clamp(x, -span.halfW + 1.5, span.halfW - 1.5);
      state.y = clamp(y, span.y0 + 0.4, span.y1 - 0.4);
    }
    bandTarget = floor ? 1 : 0;
    state.tipOn = !!floor && state.enabled;
    el.canvas.style.cursor = floor && state.enabled && floorInfo(floor).enterable ? 'pointer' : '';
  }

  function clear() {
    state.pinned = false;
    setFloor(0, 0, 0);
  }

  function enter(floor) {
    const info = floorInfo(floor);
    if (info && info.enterable) onEnter(floor);
  }

  // --- input (wired by main, active only in the tower state) ---------------------------------
  function hover(e) {
    if (!state.enabled || e.pointerType === 'touch' || state.pinned) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) setFloor(hit.floor, hit.x, hit.y);
    else setFloor(0, 0, 0);
  }
  function leave(e) {
    if (state.enabled && e.pointerType !== 'touch' && !state.pinned) setFloor(0, 0, 0);
  }
  function tap(e) {
    if (!state.enabled) return;
    const hit = pick(e.clientX, e.clientY);
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (!hit) return clear();
      if (state.pinned && hit.floor === state.floor) return enter(hit.floor);
      state.pinned = true;
      setFloor(hit.floor, hit.x, hit.y);
    } else if (hit) {
      setFloor(hit.floor, hit.x, hit.y);
      enter(hit.floor);
    }
  }
  el.go.addEventListener('click', () => {
    if (state.enabled && state.floor) enter(state.floor);
  });

  // --- per-frame placement -------------------------------------------------------------------
  const p = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    p.set(x, y, z).project(camera);
    p.x = (p.x * 0.5 + 0.5) * size.w;
    p.y = (-p.y * 0.5 + 0.5) * size.h;
    return p;
  };

  function update(dt) {
    bandOpacity += (bandTarget - bandOpacity) * damp(16, dt);
    const o = bandOpacity * state.fade;
    const on = o > 0.01 && state.floor > 0;
    band.visible = on;
    marker.visible = on;
    bandMat.uniforms.uOpacity.value = o;
    markMat.uniforms.uOpacity.value = o;
    const showTip = state.tipOn && state.enabled && state.floor > 0;
    el.tip.classList.toggle('is-on', showTip);
    el.leader.classList.toggle('is-on', showTip);
    if (!on) return;

    // marker keeps a constant size on screen
    const z = band.position.z + 0.2;
    const dist = Math.max(1, camera.position.z - z);
    const px = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / size.h;
    const d = (coarse ? 30 : 25) / 0.58;
    marker.position.set(state.x, state.y, z);
    marker.scale.setScalar(d * px);

    if (!showTip) return;
    const span = state.span;
    const ym = (span.y0 + span.y1) / 2;
    const edge = toScreen(span.halfW + 0.35, ym, band.position.z);
    const ex = edge.x;
    const ey = edge.y;
    const gap = clamp(size.w * 0.03, 24, 46);
    const w = state.tipW;
    const h = state.tipH;
    let tx;
    let ty;
    if (ex + gap + w + 12 <= size.w) {
      tx = ex + gap;
      ty = clamp(ey - h / 2, 58, size.h - h - 56);
      const ly = clamp(ey, ty + 8, ty + h - 8);
      el.leader.style.transform = `translate3d(${ex + 2}px,${ly}px,0) scale(${gap - 2},1)`;
    } else {
      // narrow screens: card under (or over) the storey with a short vertical leader
      const yTop = toScreen(0, span.y1, band.position.z).y;
      const yBot = toScreen(0, span.y0, band.position.z).y;
      tx = clamp(size.w / 2 - w / 2, 12, size.w - w - 12);
      const below = yBot + 22 + h < size.h - 120;
      ty = below ? yBot + 22 : yTop - 22 - h;
      el.leader.style.transform = `translate3d(${size.w / 2}px,${below ? yBot + 3 : ty + h}px,0) scale(1,19)`;
    }
    el.tip.style.transform = `translate3d(${Math.round(tx)}px,${Math.round(ty)}px,0)`;
  }

  return {
    state,
    hover,
    leave,
    tap,
    update,
    clear,
    // show a storey programmatically (used when a floor is entered without a pointer)
    show(floor, x = 0) {
      const span = floorSpan(floor);
      setFloor(floor, x, (span.y0 + span.y1) / 2);
    },
    setEnabled(on) {
      state.enabled = on;
      if (!on) {
        state.tipOn = false;
        state.pinned = false;
        el.canvas.style.cursor = '';
      }
    },
    snap() {
      bandOpacity = bandTarget;
    },
  };
}
