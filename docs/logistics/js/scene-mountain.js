// Scene 3 — mountain pass: faceted pale-green hills, a white serpentine highway that links the depot's
// front road to the port, trucks cruising both ways, teal trees in clusters.
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Path, lerp, rng, saturate, smoothstep } from './util.js';
import { ROAD_Z } from './scene-depot.js';

// Highway centreline [x, y, z]: depot front road -> east bend -> four hairpins over the pass -> port.
export const HIGHWAY = [
  [-420, 0, ROAD_Z], [-200, 0, ROAD_Z], [-60, 0, ROAD_Z], [44, 0, ROAD_Z], [76, 0, 33], [96, 0, 13], [103, 0, -30], [108, 0, -95],
  [128, 0, -140], [165, 3, -185], [215, 9, -225], [238, 15, -262], [205, 20, -290], [120, 26, -290], [88, 30, -305], [98, 34, -335],
  [190, 40, -362], [236, 45, -388], [215, 49, -418], [110, 52, -422], [20, 50, -432], [-6, 46, -458], [20, 40, -490], [95, 30, -520],
  [135, 20, -560], [150, 9, -610], [120, 2, -680], [70, 0, -740], [48, 0, -785],
];
const REGION = { x0: -150, x1: 420, z0: -650, z1: -95, cell: 7.5 };
const ROAD_HALF = 4.4, LANE = 1.9, RIBBON_FROM_X = 46;

function hash(ix, iz) { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), ux), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), ux), uz);
}

export function buildMountain({ kit, fleet, forest }) {
  const group = new THREE.Group();
  const road = new Path(HIGHWAY, { step: 1.5 });
  const q = [0, 0, 0], q2 = [0, 0, 0];

  // road samples inside the hills, for flattening the terrain around the carriageway
  const near = [];
  for (let s = 0; s <= road.length; s += 4) { road.at(s, q); if (q[2] < -60) near.push(q[0], q[1], q[2]); }
  let nd = 0, ny = 0;
  function nearest(x, z) {
    let best = 1e9, by = 0;
    for (let k = 0; k < near.length; k += 3) { const dx = near[k] - x, dz = near[k + 2] - z, d = dx * dx + dz * dz; if (d < best) { best = d; by = near[k + 1]; } }
    nd = Math.sqrt(best); ny = by;
  }
  const mask = (x, z) => smoothstep(0, 115, Math.min(x - REGION.x0, REGION.x1 - x, z - REGION.z0, REGION.z1 - z));
  function base(x, z) {
    const dome = 62 * Math.exp(-(((x - 125) / 190) ** 2 + ((z + 405) / 170) ** 2));
    const east = 30 * Math.exp(-(((x - 330) / 80) ** 2 + ((z + 330) / 120) ** 2));
    const west = 26 * Math.exp(-(((x + 70) / 70) ** 2 + ((z + 300) / 110) ** 2));
    return dome + east + west + (vnoise(x / 62, z / 62) - 0.5) * 20 + (vnoise(x / 23 + 9, z / 23) - 0.5) * 7;
  }
  function heightAt(x, z) {
    const h0 = Math.max(0, base(x, z)) * mask(x, z);
    nearest(x, z);
    return lerp(ny - 0.3, h0, smoothstep(6.5, 36, nd));
  }

  // ---- terrain: jittered grid, one flat colour per facet
  const nx = Math.round((REGION.x1 - REGION.x0) / REGION.cell), nz = Math.round((REGION.z1 - REGION.z0) / REGION.cell);
  const rnd = rng(77), vx = new Float32Array((nx + 1) * (nz + 1)), vy = new Float32Array(vx.length), vz = new Float32Array(vx.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, edge = i === 0 || j === 0 || i === nx || j === nz ? 0 : 1;
    vx[k] = REGION.x0 + i * REGION.cell + (rnd() - 0.5) * REGION.cell * 0.55 * edge;
    vz[k] = REGION.z0 + j * REGION.cell + (rnd() - 0.5) * REGION.cell * 0.55 * edge;
    vy[k] = heightAt(vx[k], vz[k]) - 0.06;
  }
  const tris = nx * nz * 2, pos = new Float32Array(tris * 9), nor = new Float32Array(tris * 9), col = new Float32Array(tris * 9), uv = new Float32Array(tris * 6);
  const cClay = new THREE.Color(P.clay), cHill = new THREE.Color(P.hill), cDeep = new THREE.Color(P.hillDeep), cRock = new THREE.Color(P.rock), c = new THREE.Color();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
  let o = 0;
  const face = (i0, i1, i2) => {
    a.set(vx[i0], vy[i0], vz[i0]); b.set(vx[i1], vy[i1], vz[i1]); d.set(vx[i2], vy[i2], vz[i2]);
    n.copy(b).sub(a).cross(b.copy(d).sub(a)).normalize();
    const cx = (vx[i0] + vx[i1] + vx[i2]) / 3, cz = (vz[i0] + vz[i1] + vz[i2]) / 3, cy = (vy[i0] + vy[i1] + vy[i2]) / 3;
    const steep = smoothstep(0.1, 0.3, 1 - n.y) * smoothstep(0.25, 0.7, vnoise(cx / 40 + 3, cz / 40));
    c.copy(cHill).lerp(cDeep, smoothstep(0.35, 0.75, vnoise(cx / 55, cz / 55 + 5))).lerp(cRock, steep);
    c.lerpColors(cClay, c, smoothstep(0.4, 9, cy));
    for (const i of [i0, i1, i2]) {
      pos[o] = vx[i]; pos[o + 1] = vy[i]; pos[o + 2] = vz[i];
      nor[o] = n.x; nor[o + 1] = n.y; nor[o + 2] = n.z;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      o += 3;
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i, k1 = k + 1, k2 = k + nx + 1, k3 = k2 + 1;
    if ((i + j) % 2) { face(k, k2, k1); face(k1, k2, k3); } else { face(k, k2, k3); face(k, k3, k1); }
  }
  for (let k = 0; k < uv.length; k += 2) { uv[k] = 0.03; uv[k + 1] = 0.97; }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const terrain = new THREE.Mesh(tg, kit.mat.clay);
  terrain.castShadow = terrain.receiveShadow = true;
  terrain.matrixAutoUpdate = false;
  group.add(terrain);

  // ---- road ribbon: white carriageway with grey edge strips
  const rp = [], rc = [], cEdge = new THREE.Color('#a4aab2'), cRoad = new THREE.Color(P.clayHi);
  const strips = [[-ROAD_HALF, -ROAD_HALF + 0.55, cEdge], [-ROAD_HALF + 0.55, ROAD_HALF - 0.55, cRoad], [ROAD_HALF - 0.55, ROAD_HALF, cEdge]];
  let prev = null;
  for (let s = 0; s <= road.length; s += 3) {
    road.at(s, q);
    if (q[2] > 0 && q[0] < RIBBON_FROM_X) continue;
    road.at(Math.min(road.length, s + 1.5), q2);
    let tx = q2[0] - q[0], tz = q2[2] - q[2];
    if (tx === 0 && tz === 0) { tx = prev ? prev.tx : 1; tz = prev ? prev.tz : 0; }
    const l = Math.hypot(tx, tz), cur = { x: q[0], y: q[1] + 0.05, z: q[2], rx: -tz / l, rz: tx / l, tx, tz };
    if (prev) for (const [u0, u1, colr] of strips) {
      const pts = [[prev, u0], [cur, u1], [cur, u0], [prev, u0], [prev, u1], [cur, u1]]; // wound to face up
      for (const [pt, u] of pts) { rp.push(pt.x + pt.rx * u, pt.y, pt.z + pt.rz * u); rc.push(colr.r, colr.g, colr.b); }
    }
    prev = cur;
  }
  const rg = new THREE.BufferGeometry(), rn = new Float32Array(rp.length), ruv = new Float32Array((rp.length / 3) * 2);
  for (let k = 0; k < rn.length; k += 3) rn[k + 1] = 1;
  for (let k = 0; k < ruv.length; k += 2) { ruv[k] = 0.03; ruv[k + 1] = 0.97; }
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setAttribute('normal', new THREE.BufferAttribute(rn, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  rg.setAttribute('uv', new THREE.BufferAttribute(ruv, 2));
  const ribbon = new THREE.Mesh(rg, kit.mat.clay);
  ribbon.receiveShadow = true;
  ribbon.matrixAutoUpdate = false;
  group.add(ribbon);

  // ---- traffic: both lanes of the highway
  const there = road.offset(LANE), back = road.offset(-LANE, true), perLane = 5;
  for (let k = 0; k < perLane; k++) {
    fleet.addOnPath(there, { speed: 7.5, s0: 398 + (k * there.length) / perLane });
    fleet.addOnPath(back, { speed: 7.5, s0: 120 + ((k + 0.45) * back.length) / perLane });
  }

  // ---- trees: clustered on gentle ground away from the road
  const tr = rng(905);
  for (let tries = 0, placed = 0; tries < 5200 && placed < 330; tries++) {
    const x = lerp(REGION.x0 + 40, REGION.x1 - 40, tr()), z = lerp(REGION.z0 + 40, REGION.z1 - 30, tr());
    if (vnoise(x / 34 + 11, z / 34) < 0.56 - 0.2 * vnoise(x / 120, z / 120 + 2)) continue;
    const y = heightAt(x, z);
    if (nd < 11 || y < 2.5) continue;
    if (Math.abs(heightAt(x + 4, z) - y) > 2.6 || Math.abs(heightAt(x, z + 4) - y) > 2.6) continue;
    forest.push({ x, y: y - 0.2, z, v: placed % 5 === 4 ? 3 : placed % 3, s: 1.5 + tr() * 0.9 });
    placed++;
  }

  return { group, heightAt, road: { path: road, lane: LANE } };
}
