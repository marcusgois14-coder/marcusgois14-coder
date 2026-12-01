// Scene 6 — headquarters: two dark-glazed blocks with lit windows and red parapets, the red tower
// carrying the wordmark, roof plant, white neighbours, a plaza park, parked cars and forested hills
// behind. The camera looks north-east, so the -z ("left") and -x ("right") faces are the ones on show.
import * as THREE from 'three';
import { PALETTE as P, SITES, CAR_PAINTS } from './config.js';
import { FACADE } from './atlas.js';
import { Geo, rng, smoothstep, xf } from './util.js';
import { island } from './scene-depot.js';
import { vnoise } from './scene-mountain.js';
import { strut } from './prefabs.js';

const FLOOR = 3.6, PANE = 1.5, LOBBY = 5.6, CORE = '#22262c';
const BOX = new THREE.BoxGeometry(1, 1, 1);
const FWD = [Math.SQRT1_2, Math.SQRT1_2], SIDE = [-Math.SQRT1_2, Math.SQRT1_2]; // view axes on the ground

/** One glazed wall: a single atlas quad showing panes x floors cells picked from the facade tile. */
function wall(glow, rect, rnd, cx, y0, cz, width, floors, ry, shade, height = floors * FLOOR) {
  const panes = Math.min(FACADE.cols, Math.round(width / PANE));
  const c0 = Math.floor(rnd() * (FACADE.cols - panes + 1)), r0 = Math.floor(rnd() * (FACADE.rows - floors + 1));
  const du = (rect[2] - rect[0]) / FACADE.cols, dv = (rect[3] - rect[1]) / FACADE.rows;
  glow.decal(width, height, [rect[0] + c0 * du, rect[1] + r0 * dv, rect[0] + (c0 + panes) * du, rect[1] + (r0 + floors) * dv], cx, y0 + height / 2, cz, ry, 0, shade);
}

// the four faces of a box footprint: [centre x, centre z, width, yaw, shade]
const faces = (x0, z0, w, d, e) => [
  [x0 + w / 2, z0 - e, w, Math.PI, '#ffffff'], [x0 - e, z0 + d / 2, d, -Math.PI / 2, '#e9e6e0'],
  [x0 + w / 2, z0 + d + e, w, 0, '#cfcfcf'], [x0 + w + e, z0 + d / 2, d, Math.PI / 2, '#cfcfcf'],
];

/** Curtain-walled block: lit lobby, `floors` of panes, red parapet, grey roof. Returns its roof height. */
function glazed(g, glow, rect, rnd, x0, z0, w, d, floors, lobby = LOBBY) {
  const h = lobby + floors * FLOOR;
  g.slab(x0 + 0.12, 0, z0 + 0.12, w - 0.24, h, d - 0.24, CORE);
  for (const [cx, cz, width, ry, shade] of faces(x0, z0, w, d, 0.02)) {
    wall(glow, rect.facade, rnd, cx, lobby, cz, width, floors, ry, shade);
    glow.decal(width, lobby, rect.lobby, cx, lobby / 2, cz, ry, 0, shade);
  }
  for (const [dx, dz] of [[0, 0], [w, 0], [0, d], [w, d]]) g.box(0.5, h, 0.5, x0 + dx, h / 2, z0 + dz, CORE);
  g.slab(x0 - 0.35, lobby - 0.3, z0 - 0.35, w + 0.7, 0.5, d + 0.7, CORE);
  g.slab(x0 - 0.5, h, z0 - 0.5, w + 1, 1.5, d + 1, P.red);
  g.slab(x0 + 0.5, h + 1.5, z0 + 0.5, w - 1, 0.12, d - 1, P.roof);
  return h + 1.6;
}

/** White office with ribbon windows on every face. Returns its roof height. */
function office(g, glow, rect, rnd, x0, z0, w, d, floors, color = P.clay) {
  const h = floors * FLOOR + 1;
  g.slab(x0, 0, z0, w, h, d, color);
  g.slab(x0 - 0.25, h, z0 - 0.25, w + 0.5, 0.7, d + 0.5, P.clayHi);
  g.slab(x0 + 0.7, h + 0.7, z0 + 0.7, w - 1.4, 0.1, d - 1.4, P.roof);
  for (let f = 0; f < floors; f++) for (const [cx, cz, width, ry, shade] of faces(x0, z0, w, d, 0.04)) {
    wall(glow, rect.facade, rnd, cx, f * FLOOR + 1.3, cz, width - 3, 1, ry, shade, 1.9);
  }
  return h + 0.8;
}

function portal(g, x, z, alongX) {
  const [dx, dz] = alongX ? [1, 0] : [0, 1];
  for (const s of [-3.2, 3.2]) g.box(0.9, 5.4, 0.9, x + dx * s, 2.7, z + dz * s, P.red);
  g.box(alongX ? 7.3 : 1.6, 0.9, alongX ? 1.6 : 7.3, x, 5.6, z, P.red);
}

/** Faceted hill range behind the campus, laid out in view axes (r across, f away from the camera). */
function buildHills(kit, X, Z, forest) {
  const height = (r, f) => 44 * smoothstep(110, 230, f) * (1 - smoothstep(330, 470, f)) * (1 - smoothstep(300, 440, Math.abs(r)))
    * (0.45 + 0.9 * vnoise(r / 95 + 4, f / 95)) + (vnoise(r / 31, f / 31 + 7) - 0.5) * 6 * smoothstep(120, 180, f);
  const R0 = -440, R1 = 440, F0 = 104, F1 = 476, cell = 9.5, nr = Math.round((R1 - R0) / cell), nf = Math.round((F1 - F0) / cell), row = nr + 1;
  const rnd = rng(606), vr = new Float32Array(row * (nf + 1)), vf = new Float32Array(vr.length), vy = new Float32Array(vr.length);
  for (let j = 0; j <= nf; j++) for (let i = 0; i <= nr; i++) {
    const k = j * row + i, inner = i === 0 || j === 0 || i === nr || j === nf ? 0 : 1;
    vr[k] = R0 + i * cell + (rnd() - 0.5) * cell * 0.55 * inner;
    vf[k] = F0 + j * cell + (rnd() - 0.5) * cell * 0.55 * inner;
    vy[k] = Math.max(0, height(vr[k], vf[k])) * inner - 0.05;
  }
  const n = nr * nf * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const cClay = new THREE.Color(P.clay), cHill = new THREE.Color(P.hill), cDeep = new THREE.Color(P.hillDeep), c = new THREE.Color();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), nv = new THREE.Vector3();
  const wx = (k) => X + vr[k] * SIDE[0] + vf[k] * FWD[0], wz = (k) => Z + vr[k] * SIDE[1] + vf[k] * FWD[1];
  let o = 0;
  const face = (i0, i1, i2) => {
    a.set(wx(i0), vy[i0], wz(i0)); b.set(wx(i1), vy[i1], wz(i1)); d.set(wx(i2), vy[i2], wz(i2));
    nv.copy(b).sub(a).cross(b.copy(d).sub(a)).normalize();
    const cy = (vy[i0] + vy[i1] + vy[i2]) / 3;
    c.copy(cHill).lerp(cDeep, smoothstep(0.35, 0.75, vnoise(a.x / 55, a.z / 55 + 5))).lerpColors(cClay, c, smoothstep(0.3, 7, cy));
    for (const i of [i0, i1, i2]) {
      pos[o] = wx(i); pos[o + 1] = vy[i]; pos[o + 2] = wz(i);
      nor[o] = nv.x; nor[o + 1] = nv.y; nor[o + 2] = nv.z;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      o += 3;
    }
  };
  for (let j = 0; j < nf; j++) for (let i = 0; i < nr; i++) {
    const k = j * row + i, k1 = k + 1, k2 = k + row, k3 = k2 + 1;
    if ((i + j) % 2) { face(k, k1, k2); face(k1, k3, k2); } else { face(k, k3, k2); face(k, k1, k3); }
  }
  for (let k = 0; k < uv.length; k += 2) { uv[k] = 0.03; uv[k + 1] = 0.97; }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geom, kit.mat.clay);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;

  const tr = rng(77);
  for (let tries = 0, placed = 0; tries < 6000 && placed < 460; tries++) {
    const r = R0 + 40 + tr() * (R1 - R0 - 80), f = F0 + 22 + tr() * (F1 - F0 - 60), y = height(r, f);
    if (y < 1.6 || vnoise(r / 38 + 3, f / 38) < 0.3) continue;
    forest.push({ x: X + r * SIDE[0] + f * FWD[0], y: y - 0.3, z: Z + r * SIDE[1] + f * FWD[1], v: placed % 5 === 4 ? 3 : placed % 3, s: 1.05 + tr() * 0.75 });
    placed++;
  }
  return mesh;
}

export function buildHQ({ kit, forest, people, cars }) {
  const group = new THREE.Group(), g = new Geo(), glow = new Geo(), { x: X, z: Z } = SITES.hq, rnd = rng(19), rect = kit.rect;

  // ---- pavements and the plaza park in front
  island(g, X - 46, Z - 24, X + 22, Z + 30, 3, 0.16, P.clayHi);
  island(g, X + 16, Z - 64, X + 54, Z - 20, 3, 0.16, P.clayHi);
  island(g, X - 44, Z - 110, X + 12, Z - 56, 7, 0.3, '#d3efdc');
  g.slab(X - 44, 0.3, Z - 84.2, 56, 0.03, 2.4, P.clayHi);
  g.slab(X - 17.2, 0.3, Z - 110, 2.4, 0.03, 54, P.clayHi);
  for (let k = 0; k < 32; k++) {
    const x = X - 41 + rnd() * 50, z = Z - 107 + rnd() * 48;
    if (Math.abs(z - (Z - 83)) < 3 || Math.abs(x - (X - 16)) < 3) continue;
    forest.push({ x, y: 0.3, z, v: k % 3, s: 1.25 + rnd() * 0.7 });
  }

  // ---- tower block with the red tower and its low red-roofed annex
  const top = glazed(g, glow, rect, rnd, X - 13, Z - 17, 30, 34, 9);
  const tw = { x0: X - 25, z0: Z - 17.3, w: 12, d: 22, h: top + 5.5 };
  g.slab(tw.x0, 0, tw.z0, tw.w, tw.h, tw.d, P.red);
  g.slab(tw.x0 + 0.5, tw.h, tw.z0 + 0.5, tw.w - 1, 0.3, tw.d - 1, P.redDeep);
  g.decal(10.6, 4.24, rect.markTall, tw.x0 + tw.w / 2, tw.h - 4, tw.z0 - 0.05, Math.PI);
  g.decal(18, 4.5, rect.mark, tw.x0 - 0.05, tw.h - 4.4, tw.z0 + tw.d / 2, -Math.PI / 2);
  glazed(g, glow, rect, rnd, X - 42, Z - 9, 17, 26, 1, 4.6);
  portal(g, X + 3, Z - 17.6, true);

  // roof plant: penthouse, antenna with rings, two radomes, coolers
  g.slab(X - 6, top, Z - 8, 16, 5.5, 13, P.clayLo);
  g.slab(X - 6.3, top + 5.5, Z - 8.3, 16.6, 0.4, 13.6, P.clayHi);
  g.cyl(0.32, 19, X + 12, top + 9.5, Z + 12, P.dark, 'y', 8, 0.5);
  for (const y of [6, 10, 13.5]) g.cyl(1.3 - y * 0.05, 0.5, X + 12, top + y, Z + 12, P.steel, 'y', 10);
  for (const [dx, dz, r] of [[-2, -3, 2.3], [5, 1.5, 1.8]]) g.add(new THREE.IcosahedronGeometry(r, 1), P.steelLight, xf(X + dx, top + 5.9 + r * 0.7, Z + dz));
  for (let k = 0; k < 4; k++) g.box(3.2, 1.6, 2.4, X - 9 + k * 4.4, top + 0.8, Z + 12, k % 2 ? P.steelLight : P.clayHi);
  strut(g, [X + 12, top + 9, Z + 12], [X + 8, top, Z + 9], 0.12, P.dark);
  strut(g, [X + 12, top + 9, Z + 12], [X + 15, top, Z + 8], 0.12, P.dark);

  // ---- mid block
  const mid = glazed(g, glow, rect, rnd, X + 21, Z - 58, 28, 32, 5);
  portal(g, X + 20.4, Z - 34, false);
  for (let k = 0; k < 6; k++) g.box(3.4, 1.5, 2.6, X + 26 + (k % 3) * 7, mid + 0.75, Z - 52 + Math.floor(k / 3) * 14, k % 2 ? P.clayHi : P.steelLight);
  g.slab(X + 30, mid, Z - 44, 9, 2.6, 6, P.clayLo);

  // ---- white neighbours (ribbon windows, solar roofs)
  const solar = (x0, z0, cols, rows, y) => {
    for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) g.add(BOX, a % 2 ? '#c9d9ea' : P.glassPale, xf(x0 + a * 5, y + 0.6, z0 + b * 3.4, 0, 0, 0.3, 4.4, 0.1, 2.2));
  };
  let h = office(g, glow, rect, rnd, X + 78, Z - 104, 52, 46, 3);
  solar(X + 84, Z - 98, 9, 6, h); g.slab(X + 112, h, Z - 72, 12, 3, 9, P.clayLo);
  h = office(g, glow, rect, rnd, X + 46, Z - 172, 48, 40, 2);
  solar(X + 52, Z - 166, 4, 10, h); g.slab(X + 78, h, Z - 160, 10, 2.4, 20, P.clayLo);
  h = office(g, glow, rect, rnd, X - 74, Z + 58, 52, 50, 3);
  for (let k = 0; k < 5; k++) g.box(4, 1.7, 3, X - 66 + k * 9, h + 0.85, Z + 70 + (k % 2) * 22, P.steelLight);
  h = office(g, glow, rect, rnd, X - 136, Z + 26, 44, 40, 2, P.clayLo);
  g.slab(X - 128, h, Z + 34, 16, 2.2, 10, P.clay);
  office(g, glow, rect, rnd, X + 40, Z + 10, 46, 44, 4);
  office(g, glow, rect, rnd, X + 110, Z - 30, 40, 60, 2, P.clayLo);

  // ---- street furniture: parked cars, lane dashes, people
  const parked = [];
  for (let k = 0; k < 9; k++) if (k !== 3 && k !== 6) parked.push([X - 40 + k * 5.2, Z - 30.5, Math.PI / 2]);
  for (let k = 0; k < 6; k++) if (k !== 2) parked.push([X - 52, Z - 6 + k * 5.2, 0]);
  parked.push([X - 2, Z - 44, Math.PI], [X - 63, Z - 58, Math.PI / 2], [X - 30, Z - 40, 0]);
  parked.forEach(([x, z, ry], i) => cars.push({ x, z, ry, s: 1.12, color: CAR_PAINTS[i % CAR_PAINTS.length] }));
  for (let k = 0; k < 14; k++) g.box(3, 0.04, 0.3, X - 120 + k * 9, 0.03, Z - 42, P.line);
  for (let k = 0; k < 20; k++) g.box(0.3, 0.04, 3, X - 60, 0.03, Z - 130 + k * 9, P.line);
  for (const [dx, dz, ry] of [[4, -22, 1], [-4, -24, 3], [-20, -82, 2], [-30, -90, 5], [-8, -74, 0], [18, -30, 4], [-34, -26, 2]]) people.push({ x: X + dx, y: dz < -56 ? 0.3 : 0.16, z: Z + dz, ry });

  group.add(kit.mesh(g), kit.mesh(glow, { glow: true }), buildHills(kit, X, Z, forest));
  return { group, update() {} };
}
