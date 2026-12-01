// Everything around the hero tower: neighbouring towers, the low shoreline with trees, palms,
// houses and warm lights, plus the painted elevation the water mirrors.
// Positions are authored in "apparent metres" - where things land at the hero tower's plane as
// seen from the hero camera - and converted to real size for their depth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFacadeTexture, makeHouseTexture, makeGlowTexture, makeMirrorTexture, PAL } from './textures.js';
import { mulberry32 } from './util.js';
import { T } from './floors.js';

export const CAM_D = 420;
export const CAM_H = 6;
export const SHORE_Z = 16;
export const MIRROR_HALF = 420;
export const MIRROR_H = 48;

const scaleAt = (z) => (CAM_D - z) / CAM_D;
const realY = (ay, z) => CAM_H + (ay - CAM_H) * scaleAt(z);

function shadeBox(w, h, d, front, left, right, top = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const f = [right, left, top, 0.4, front, 0.5];
  const arr = new Float32Array(72);
  for (let i = 0; i < 6; i++) for (let v = 0; v < 4; v++) arr.fill(f[i], (i * 4 + v) * 3, (i * 4 + v) * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function colourBox(w, h, d, hex, sideK = 0.72) {
  const g = new THREE.BoxGeometry(w, h, d);
  const c = new THREE.Color(hex);
  const k = [sideK, sideK, 1.05, 0.5, 1, sideK];
  const arr = new Float32Array(72);
  for (let i = 0; i < 6; i++) {
    for (let v = 0; v < 4; v++) {
      const o = (i * 4 + v) * 3;
      arr[o] = c.r * k[i];
      arr[o + 1] = c.g * k[i];
      arr[o + 2] = c.b * k[i];
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// ax: apparent centre, ah: apparent height, w/d: apparent footprint, z: real depth, rot: yaw
const TOWERS = [
  { ax: -127, ah: 70, w: 31, d: 28, z: -165, rot: 0.62, floors: 31, bays: 14, wall: '#7681a8', left: 1.06, front: 0.78, seed: 3, lit: 0.07, piers: 7, dark: 0.3 },
  { ax: -86, ah: 19.5, w: 23, d: 18, z: -300, rot: 0.12, floors: 9, bays: 16, wall: '#717ca2', seed: 9, lit: 0.08, haze: 0.36, piers: 4 },
  { ax: -47.5, ah: 34.5, w: 19, d: 16, z: -235, rot: -0.2, floors: 15, bays: 10, wall: '#787ea6', right: 0.84, seed: 5, lit: 0.09, haze: 0.3, core: 1.1, piers: 5 },
  { ax: -60, ah: 12, w: 22, d: 12, z: -225, rot: 0, floors: 4, bays: 14, wall: '#707ba1', seed: 12, lit: 0.14, haze: 0.32, style: 'grid', piers: 14 },
  { ax: 66, ah: 42, w: 40, d: 22, z: -135, rot: -0.06, floors: 18, bays: 18, wall: '#7f8bae', seed: 21, lit: 0.08, haze: 0.2, style: 'grid', piers: 6 },
  { ax: 128, ah: 66, w: 30, d: 30, z: -195, rot: -0.55, floors: 29, bays: 14, wall: '#737da4', right: 0.76, front: 1.04, seed: 8, lit: 0.07, piers: 7, dark: 0.25 },
  { ax: 103, ah: 10, w: 13, d: 10, z: -70, rot: 0, floors: 3, bays: 8, wall: '#7b88ab', seed: 31, lit: 0.18, haze: 0.14, style: 'grid', piers: 8 },
  { ax: -196, ah: 52, w: 34, d: 26, z: -260, rot: 0.3, floors: 22, bays: 14, wall: '#6f79a1', left: 1.0, front: 0.82, seed: 14, lit: 0.07, haze: 0.32, piers: 7 },
  { ax: 196, ah: 46, w: 36, d: 24, z: -240, rot: -0.25, floors: 19, bays: 16, wall: '#737ea4', seed: 17, lit: 0.07, haze: 0.32, style: 'grid', piers: 4 },
  { ax: -262, ah: 38, w: 30, d: 24, z: -320, rot: 0.1, floors: 15, bays: 14, wall: '#6d789f', seed: 23, lit: 0.07, haze: 0.4, piers: 7 },
  { ax: 258, ah: 58, w: 28, d: 26, z: -330, rot: -0.4, floors: 24, bays: 12, wall: '#6e78a0', seed: 27, lit: 0.07, haze: 0.4, piers: 6 },
];

// apparent x, width, height, real z, texture seed
const HOUSES = [
  [-118, 12, 5.2, 9, 1],
  [-97, 15, 4.2, 10, 2],
  [-142, 11, 4.8, 8, 3],
  [-39, 7, 3.9, 10, 4],
  [51, 12, 3.8, 12, 2],
  [87, 10, 4.6, 8, 1],
  [124, 9, 4.2, 10, 3],
  [152, 13, 5, 8, 4],
  [-190, 16, 5.5, 8, 2],
  [205, 15, 5, 8, 1],
  [-250, 15, 5, 8, 3],
  [262, 13, 4.8, 8, 4],
];

function palmGeometry() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.016, 0.03, 1, 5, 3).translate(0, 0.5, 0);
  const tp = trunk.attributes.position;
  const tc = new Float32Array(tp.count * 3);
  const c0 = new THREE.Color('#4a3b33');
  const c1 = new THREE.Color('#1c1a24');
  const c = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    tp.setX(i, tp.getX(i) + Math.sin(y * 2.2) * 0.035);
    c.lerpColors(c0, c1, y).toArray(tc, i * 3);
  }
  trunk.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  trunk.deleteAttribute('uv');
  trunk.deleteAttribute('normal');
  parts.push(trunk.toNonIndexed());

  // fronds: hanging ribbons radiating from the crown, so they read from any horizontal angle
  const rnd = mulberry32(99);
  const fa = new THREE.Color('#0b2130');
  const fb = new THREE.Color('#1a4354');
  const SEG = 5;
  const lean = Math.sin(2.2) * 0.035; // the crown follows the bent trunk
  for (let f = 0; f < 12; f++) {
    const phi = (f / 12) * Math.PI * 2 + rnd() * 0.4;
    const L = 0.3 + rnd() * 0.12;
    const rise = 0.25 + rnd() * 0.5;
    const droop = 0.9 + rnd() * 0.6;
    const pos = [];
    const col = [];
    const pt = (s, hang) => {
      const r = L * s;
      const y = 1 + L * (rise * s - droop * s * s) - hang;
      return [lean + Math.cos(phi) * r, y, Math.sin(phi) * r];
    };
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG;
      const s1 = (i + 1) / SEG;
      const w0 = 0.085 * Math.sin(Math.PI * (0.12 + 0.88 * s0)) + 0.008;
      const w1 = 0.085 * Math.sin(Math.PI * (0.12 + 0.88 * s1)) + 0.008;
      const a = pt(s0, 0);
      const b = pt(s1, 0);
      const d = pt(s1, w1);
      const e = pt(s0, w0);
      pos.push(...a, ...e, ...b, ...b, ...e, ...d);
      const ca = c.lerpColors(fa, fb, s0).toArray();
      const cb = c.lerpColors(fa, fb, s1).toArray();
      col.push(...ca, ...ca, ...cb, ...cb, ...ca, ...cb);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function treeGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const arr = new Float32Array(p.count * 3);
  const lo = new THREE.Color('#050d1a');
  const hi = new THREE.Color('#12293f');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.lerpColors(lo, hi, Math.max(0, p.getY(i)) ** 1.5).toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
}

export function createContext() {
  const group = new THREE.Group();
  const rnd = mulberry32(42);
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();

  // --- neighbouring towers -------------------------------------------------------------------
  const extras = [];
  for (const t of TOWERS) {
    const k = scaleAt(t.z);
    const h = realY(t.ah, t.z);
    const tex = makeFacadeTexture({ haze: 0.22, ...t });
    const geo = shadeBox(t.w * k, h, t.d * k, t.front || 1, t.left || 0.74, t.right || 0.74);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }));
    mesh.position.set(t.ax * k, h / 2, t.z - (t.d * k) / 2);
    mesh.rotation.y = t.rot;
    group.add(mesh);
    // roof plant and parapet in the hazed wall colour
    const hazed = col.set(t.wall).lerp(new THREE.Color('#1878ea'), (t.haze || 0.22) * 1.1).getHexString();
    const cap = colourBox(t.w * k * 1.03, 1.1 * k, t.d * k * 1.03, `#${hazed}`).translate(0, h + 0.5 * k, 0);
    const plant = colourBox(t.w * k * 0.3, 2.6 * k, t.d * k * 0.42, `#${hazed}`, 0.8).translate(t.w * k * 0.08, h + 2.1 * k, 0);
    for (const g of [cap, plant]) {
      g.rotateY(t.rot).translate(mesh.position.x, 0, mesh.position.z);
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      extras.push(g);
    }
  }

  // --- land, quay ----------------------------------------------------------------------------
  const land = colourBox(6000, 1.2, 900, '#16305f', 1).translate(0, 0.6, SHORE_Z - 450);
  const quay = colourBox(88, 1.5, 40, '#8ea4d6', 0.8).translate(0, 0.75, SHORE_Z + 0.8 - 20);
  const seawall = colourBox(6000, 0.5, 2, '#4f6fb6', 1).translate(0, 1.0, SHORE_Z + 0.2 - 1);
  for (const g of [land, quay, seawall]) {
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    extras.push(g);
  }
  group.add(new THREE.Mesh(mergeGeometries(extras), flat));

  // --- houses --------------------------------------------------------------------------------
  const houseMats = [1, 2, 3, 4].map(
    (seed) => new THREE.MeshBasicMaterial({ map: makeHouseTexture(seed * 7), vertexColors: true })
  );
  for (const [ax, w, h, z, seed] of HOUSES) {
    const k = scaleAt(z);
    const mesh = new THREE.Mesh(shadeBox(w * k, h * k, 8, 1, 0.7, 0.7), houseMats[seed - 1]);
    mesh.position.set(ax * k, 1.2 + (h * k) / 2, z - 4);
    group.add(mesh);
  }

  // --- trees ---------------------------------------------------------------------------------
  const blobs = [];
  for (let x = -560; x <= 560; x += 8.5) {
    if (Math.abs(x) < 36) continue;
    blobs.push([x + (rnd() - 0.5) * 6, -30 - rnd() * 40, 4.2 + rnd() * 2.8]);
  }
  for (let x = -400; x <= 400; x += 5.4) {
    if (Math.abs(x) < 34 || rnd() < 0.22) continue;
    blobs.push([x + (rnd() - 0.5) * 4, -16 + rnd() * 14, 2.4 + rnd() * 2.3]);
  }
  const trees = new THREE.InstancedMesh(treeGeometry(), flat, blobs.length);
  blobs.forEach(([x, z, r], i) => {
    e.set(0, rnd() * 6.28, 0);
    trees.setMatrixAt(i, m4.compose(p.set(x, 1.2 + r * 0.55, z), q.setFromEuler(e), s.set(r * 1.25, r * 0.85, r)));
    trees.setColorAt(i, col.setScalar(0.75 + rnd() * 0.6));
  });
  group.add(trees);

  // --- palms ---------------------------------------------------------------------------------
  const palms = [];
  for (let i = 0; i < 11; i++) palms.push([-27 + i * 5.4 + (rnd() - 0.5) * 1.4, 1.5, 12.5, 9.8 + rnd() * 2.4, 1]);
  for (let i = 0; i < 44; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    palms.push([side * (33 + rnd() ** 1.6 * 330), 1.2, 1 + rnd() * 12, 7 + rnd() * 5.5, 0]);
  }
  palms.push([-26.5, T.POD_TOP + 0.2, 2, 5.2, 0], [-23.6, T.POD_TOP + 0.2, 1, 4.2, 0]);
  const palmMesh = new THREE.InstancedMesh(
    palmGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    palms.length
  );
  palms.forEach(([x, y, z, h, warm], i) => {
    e.set((rnd() - 0.5) * 0.08, rnd() * 6.28, (rnd() - 0.5) * 0.1);
    palmMesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e), s.set(h, h, h)));
    // palms in front of the lobby catch its warm light
    palmMesh.setColorAt(i, warm ? col.setRGB(2.0, 1.25, 0.8) : col.setScalar(0.8 + rnd() * 0.5));
  });
  group.add(palmMesh);

  // --- warm shoreline lights -----------------------------------------------------------------
  const lights = [];
  for (let i = 0; i < 70; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = side * (34 + rnd() ** 1.3 * 330);
    lights.push([x, 2 + rnd() * 3.6, 9 + rnd() * 5, 0.8 + rnd() * 1.3, rnd() < 0.9 ? 0 : 1]);
  }
  for (const [ax, w, h, z] of HOUSES) {
    const k = scaleAt(z);
    lights.push([ax * k - w * 0.3, 1.6 + h * 0.4, z + 0.5, 1.6, 0], [ax * k + w * 0.25, 1.6 + h * 0.5, z + 0.5, 1.3, 0]);
  }
  const lightMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: makeGlowTexture(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    lights.length
  );
  const warm = new THREE.Color('#ffbe72');
  const cool = new THREE.Color('#d6e4ff');
  lights.forEach(([x, y, z, r, kind], i) => {
    lightMesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q.identity(), s.set(r * 2.1, r * 2.1, 1)));
    lightMesh.setColorAt(i, col.copy(kind ? cool : warm).multiplyScalar(0.55 + rnd() * 0.5));
  });
  lightMesh.renderOrder = 4;
  group.add(lightMesh);

  // --- painted elevation for the water mirror --------------------------------------------------
  const mirror = makeMirrorTexture(MIRROR_HALF, MIRROR_H, (g, X, Y) => {
    const rect = (x0, x1, y0, y1, fill) => {
      g.fillStyle = fill;
      g.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1));
    };
    for (const t of TOWERS) rect(t.ax - t.w * 0.6, t.ax + t.w * 0.6, 0, Math.min(t.ah, MIRROR_H), 'rgba(150,170,230,0.5)');
    for (const [x, z, r] of blobs) {
      const k = 1 / scaleAt(z);
      g.fillStyle = 'rgba(12,34,66,0.6)';
      g.beginPath();
      g.ellipse(X(x * k), Y(1.2 + r * 0.6 * k), (r * 1.25 * k * 1024) / (2 * MIRROR_HALF), (r * 0.9 * k * 256) / MIRROR_H, 0, 0, 6.3);
      g.fill();
    }
    for (const [ax, w, h] of HOUSES) rect(ax - w / 2, ax + w / 2, 1.2, 1.2 + h, '#a9b8e4');
    // hero tower: quay, glowing lobby, podium glass, shaft
    rect(-T.SLAB_W / 2, T.SLAB_W / 2, T.POD_TOP, MIRROR_H, '#2a6fc8');
    rect(-T.POD_W / 2, T.POD_W / 2, T.LOBBY_TOP, T.POD_TOP, '#3f7fd0');
    rect(-44, 44, 0, 1.5, '#6f8fd0');
    const glow = g.createLinearGradient(0, Y(T.LOBBY_TOP), 0, Y(T.LOBBY_Y));
    glow.addColorStop(0, '#ffb24a');
    glow.addColorStop(0.6, '#ffd27a');
    glow.addColorStop(1, '#ffa63c');
    rect(-T.POD_W / 2 + 2, T.POD_W / 2 - 2, T.LOBBY_Y, T.LOBBY_TOP, glow);
    for (const [x, y, z, r, kind] of lights) {
      const k = 1 / scaleAt(z);
      g.fillStyle = kind ? '#e6eeff' : PAL.warm;
      g.beginPath();
      g.arc(X(x * k), Y(y), Math.max(1.6, (r * 1024) / (2 * MIRROR_HALF)), 0, 6.3);
      g.fill();
    }
  });

  return { group, mirror };
}
