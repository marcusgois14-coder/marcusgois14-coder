// Scene 4 (airport half): the apron on the promontory beside the basin, a terminal with a lit facade,
// the cargo hangar, parked jets, one jet taxiing a loop and one flying a circuit overhead whose shadow
// sweeps the apron. Static parts go into the port's Geo; the jets are one InstancedMesh.
import * as THREE from 'three';
import { PALETTE as P, CAR_PAINTS } from './config.js';
import { Geo, Path, rng } from './util.js';
import { plane } from './prefabs.js';

const _e = new THREE.Euler(0, 0, 0, 'YZX'), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
const A = [0, 0, 0], B = [0, 0, 0];
const STANDS = [[-190, 40, Math.PI], [-190, -44, Math.PI], [-196, -118, Math.PI + 0.32]];

export function buildAirport({ kit, people, cars, forest }, g, X, Z, APRON) {
  const glow = new Geo(), rnd = rng(61);

  // ---- terminal: clay block, warm glazing behind white fins on the apron side
  const tx0 = X - 286, tx1 = X - 240, tz0 = Z - 142, len = 214;
  g.slab(tx0, 0, tz0, 46, 13, len, P.clay);
  g.slab(tx0 + 1.2, 13, tz0 + 1.2, 43.6, 0.5, len - 2.4, P.roof);
  g.slab(tx1 - 2, 11.4, tz0 - 0.6, 4.2, 1.9, len + 1.2, P.clayHi);              // eaves
  g.slab(tx1, 6.1, tz0 + 3, 0.9, 0.7, len - 6, P.clayHi);
  for (let k = 0; k < 13; k++) for (const dx of [9, 25]) g.box(9, 0.5, 5, tx0 + dx + 3, 13.75, tz0 + 14 + k * 15.6, P.glassPale); // skylights
  for (let z = tz0 + 3; z <= tz0 + len - 3; z += 5.2) {
    g.box(1.0, 10.6, 0.5, tx1 + 0.5, 6.1, z, P.clayHi);
    for (const y of [3.7, 9.1]) {
      const t = rnd();
      if (z < tz0 + len - 6) glow.box(0.1, 4.4, 4.7, tx1 + 0.06, y, z + 2.6, t < 0.14 ? P.glass : t < 0.6 ? P.warm : '#ffe3a6');
    }
  }
  for (let k = 0; k < 6; k++) glow.box(4.6, 2.4, 0.1, tx0 + 6 + k * 6.6, 8.2, tz0 - 0.06, rnd() < 0.3 ? P.glass : P.warm);
  for (let k = 0; k < 6; k++) g.box(5, 1.8, 4, tx0 + 21, 14.4, tz0 + 22 + k * 34, k % 3 ? P.steelLight : P.door);
  g.slab(tx1, 6.2, Z - 8, 32, 0.8, 16, P.door);                                 // boarding canopy
  g.slab(tx1, 5.6, Z - 7.4, 31.4, 0.6, 14.8, P.clayHi);
  for (const dx of [10, 29]) for (const dz of [-6, 6]) g.box(0.7, 5.6, 0.7, tx1 + dx, 2.8, Z + dz, P.clayHi);

  // ---- cargo hangar with ridge lights and sectional doors facing the apron
  const hx0 = X - 204, hz0 = Z + 142;
  g.slab(hx0, 0, hz0, 120, 16, 52, P.clayLo);
  g.slab(hx0 - 0.6, 16, hz0 - 0.6, 121.2, 0.7, 53.2, P.roof);
  for (let k = 0; k < 7; k++) { g.box(5, 1.1, 46, hx0 + 9 + k * 17, 17.2, hz0 + 26, P.steelLight); g.box(3.4, 0.3, 44, hx0 + 9 + k * 17, 17.85, hz0 + 26, P.glassPale); }
  for (let k = 0; k < 5; k++) g.slab(hx0 + 8 + k * 21.4, 0, hz0 - 0.3, 19.4, 12, 0.4, k % 2 ? P.doorDeep : P.door);
  g.slab(hx0 + 120, 0, hz0 + 8, 0.3, 9, 30, P.door);

  // ---- apron markings: edge line, stand lead-ins, stop bars, piano keys at the corner
  const line = (x0, z0, w, d) => g.slab(X + x0, 0, Z + z0, w, 0.05, d, P.line);
  line(APRON.x0 + 6, APRON.z0 + 5, APRON.x1 - APRON.x0 - 11, 0.5);
  line(APRON.x1 - 5.5, APRON.z0 + 5, 0.5, 150);
  for (const [sx, sz] of STANDS) { line(sx - 20, sz - 0.25, 66, 0.5); line(sx - 22, sz - 7, 0.6, 14); }
  for (let k = 0; k < 9; k++) line(-98 + k * 2.6, -146, 1.3, 16);
  for (let k = 0; k < 7; k++) line(-232 + k * 2.6, -146, 1.3, 16);

  // ---- jets: three on stand, one taxiing a loop, one flying a circuit
  const planes = kit.instanced(plane(kit.rect).build(), STANDS.length + 2);
  planes.frustumCulled = false;
  const pose = (i, x, y, z, yaw, pitch = 0, roll = 0) => {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(roll, yaw, pitch)), _s.set(1, 1, 1));
    planes.setMatrixAt(i, _m);
  };
  STANDS.forEach(([sx, sz, yaw], i) => pose(i, X + sx, 0, Z + sz, yaw));
  const loop = [], cx = -124, r = 22;
  for (let k = 0; k <= 6; k++) loop.push([cx + r * Math.cos((k * Math.PI) / 6), -118 - r * Math.sin((k * Math.PI) / 6)]);
  loop.push([cx - r, -80], [cx - r, -44]);
  for (let k = 0; k <= 6; k++) loop.push([cx - r * Math.cos((k * Math.PI) / 6), -6 + r * Math.sin((k * Math.PI) / 6)]);
  loop.push([cx + r, -44], [cx + r, -80]);
  const taxi = new Path(loop.map(([x, z]) => [X + x, 0, Z + z]), { closed: true, step: 2 });
  for (let s = 0; s < taxi.length; s += 6) {
    taxi.at(s, A); taxi.at(s + 1, B);
    g.box(3, 0.05, 0.4, A[0], 0.03, A[2], P.line, Math.atan2(-(B[2] - A[2]), B[0] - A[0]));
  }
  const ring = [];
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; ring.push([X - 60 + 230 * Math.cos(a), 82 + 8 * Math.sin(a + 1), Z + 60 + 120 * Math.sin(a)]); }
  const circuit = new Path(ring, { closed: true, step: 6 });

  for (const [dx, dz, ry] of [[-214, 12, 1], [-220, -12, 4], [-170, -20, 2], [-150, 70, 0.5], [-120, 128, 3]]) people.push({ x: X + dx, z: Z + dz, ry });
  // landside car park behind the terminal, hedged with trees
  const px0 = X - 356, pz0 = Z - 120;
  g.slab(px0, 0, pz0, 58, 0.06, 176, P.clayHi);
  for (let row = 0; row < 3; row++) {
    line(-350 + row * 19, -116, 0.4, 168);
    for (let k = 0; k < 30; k++) if (rnd() > 0.32) cars.push({ x: px0 + 10.5 + row * 19 + (k % 2 ? 0 : -9), y: 0.06, z: pz0 + 8 + Math.floor(k / 2) * 11.4, ry: k % 2 ? 0 : Math.PI, s: 1.15, color: CAR_PAINTS[Math.floor(rnd() * CAR_PAINTS.length)] });
  }
  for (let k = 0; k < 14; k++) forest.push({ x: px0 - 9 - (k % 2) * 7, y: 0, z: pz0 + 6 + k * 12.5, v: k % 3, s: 1.5 + rnd() * 0.7 });

  function update(t) {
    let s = t * 4.2;
    taxi.at(s, A); taxi.at(s + 3, B);
    pose(STANDS.length, A[0], 0, A[2], Math.atan2(-(B[2] - A[2]), B[0] - A[0]));
    s = t * 34 + 520;
    circuit.at(s, A); circuit.at(s + 8, B);
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    pose(STANDS.length + 1, A[0], A[1], A[2], Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 0.2);
    planes.instanceMatrix.needsUpdate = true;
  }

  return { meshes: [planes, kit.mesh(glow, { glow: true })], update };
}
