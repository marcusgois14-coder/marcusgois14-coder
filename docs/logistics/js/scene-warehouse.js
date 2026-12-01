// Scene 2 — hall interior revealed by the cutaway: pallet racks full of cartons, roller conveyors
// feeding sorters, a shuttling forklift. Everything stands on the hall plinth (HALL.floor).
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo, rng, smoothstep, xf } from './util.js';
import { HALL } from './scene-depot.js';

const FLOOR = HALL.floor;
const RACK = { rows: 7, x0: -24.5, pitch: 5.6, blocks: [-24.5, -16.7, -8.9] };
const BELTS = [{ x: -7.5, z0: -3.6, z1: -22.6 }, { x: -12.5, z0: -3.6, z1: -18.6 }, { x: -17.5, z0: -3.6, z1: -14.6 }];
const BELT_TOP = FLOOR + 0.97, BELT_SPEED = 0.9, BELT_GAP = 2.6;
const AISLE = { z: -28.55, xa: -23, xb: -57, period: 34 };

function forklift() {
  const g = new Geo();
  g.rbox(1.7, 0.85, 1.15, 0.12, -0.2, 0.78, 0, P.red);
  g.rbox(0.55, 0.75, 1.12, 0.14, -1.15, 0.72, 0, P.redDeep);
  for (const x of [-0.8, 0.35]) for (const s of [1, -1]) g.box(0.06, 1.05, 0.06, x, 1.7, s * 0.5, P.dark);
  g.box(1.35, 0.06, 1.15, -0.22, 2.24, 0, P.dark);
  g.box(0.5, 0.45, 0.5, -0.45, 1.4, 0, P.dark);                      // seat
  for (const s of [1, -1]) {
    g.box(0.1, 2.9, 0.1, 0.8, 1.6, s * 0.38, P.dark);                // mast
    g.box(1.15, 0.06, 0.14, 1.45, 0.42, s * 0.3, P.steel);           // forks
    g.cyl(0.3, 0.22, 0.45, 0.3, s * 0.56, P.dark, 'z', 10);
    g.cyl(0.24, 0.2, -0.9, 0.24, s * 0.5, P.dark, 'z', 10);
  }
  g.box(0.08, 0.1, 0.86, 0.8, 3.0, 0, P.dark);
  g.box(0.06, 0.6, 1.0, 0.9, 0.75, 0, P.dark);
  g.box(0.95, 0.12, 0.95, 1.5, 0.52, 0, P.cardDeep);                 // pallet + carton
  g.box(0.9, 0.8, 0.9, 1.5, 0.98, 0, P.card);
  return g;
}

function conveyor(g, b) {
  const len = b.z0 - b.z1, zc = (b.z0 + b.z1) / 2;
  g.box(1.16, 0.22, len, b.x, BELT_TOP - 0.13, zc, P.steelLight);
  g.box(0.92, 0.04, len - 0.1, b.x, BELT_TOP - 0.01, zc, P.door);
  for (const s of [1, -1]) g.box(0.06, 0.17, len, b.x + s * 0.56, BELT_TOP + 0.04, zc, P.clayHi);
  for (let z = b.z0 - 0.5; z > b.z1; z -= 2.7) for (const s of [1, -1]) g.box(0.1, 0.86, 0.1, b.x + s * 0.46, FLOOR + 0.43, z, P.steel);
  // sorter at the far end swallows the cartons
  const mz = b.z1 - 0.9;
  g.rbox(2.3, 2.5, 2.5, 0.14, b.x, FLOOR + 1.25, mz, P.steelLight);
  g.rbox(2.5, 0.28, 2.7, 0.08, b.x, FLOOR + 2.62, mz, P.clayHi);
  g.box(1.3, 0.75, 0.06, b.x, BELT_TOP + 0.4, mz + 1.26, P.dark);
  g.box(0.5, 0.7, 0.06, b.x + 1.16, FLOOR + 1.5, mz, P.glass, Math.PI / 2);
}

export function buildWarehouse({ kit, people }) {
  const group = new THREE.Group();
  const rnd = rng(1207), g = new Geo(), boxes = [];
  const addBox = (x, y, z, sx, sy, sz) => boxes.push(x, y, z, sx, sy, sz);

  // ---- racks: rows along X, each row = 3 blocks of two bays running along Z
  const bays = [];
  for (let r = 0; r < RACK.rows; r++) for (const bz of RACK.blocks) for (const s of [-1, 1]) bays.push([RACK.x0 - r * RACK.pitch, bz + s * kit.dims.rack.w / 2]);
  const racks = kit.instanced(kit.geo.rackBay, bays.length);
  bays.forEach(([x, z], i) => {
    kit.place(racks, i, x, FLOOR, z, Math.PI / 2);
    for (const lv of kit.dims.rack.levels) {
      if (rnd() < 0.07) continue;
      const y = FLOOR + lv + 0.1, half = kit.dims.rack.w / 2 - 0.16;
      let zc = z - half;
      while (zc < z + half - 0.5) {
        const w = 0.55 + rnd() * 0.6, d = 0.8 + rnd() * 0.45, h = 0.5 + rnd() * 0.75;
        if (zc + w > z + half) break;
        const bx = x + (rnd() - 0.5) * 0.12;
        addBox(bx, y, zc + w / 2, d, h, w);
        if (h < 0.85 && rnd() < 0.45) addBox(bx, y + h, zc + w / 2, d * (0.6 + rnd() * 0.35), 0.3 + rnd() * 0.4, w * (0.7 + rnd() * 0.28));
        zc += w + 0.05 + rnd() * 0.14;
      }
    }
  });
  group.add(racks);

  // ---- conveyors, sorters, staged pallets
  BELTS.forEach((b) => conveyor(g, b));
  const pile = (x, z, nx, ny, nz, s = 0.56) => {
    g.box(nx * s + 0.12, 0.14, nz * s + 0.12, x, FLOOR + 0.07, z, P.cardDeep);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      if (j === ny - 1 && rnd() < 0.35) continue;
      addBox(x + (i - (nx - 1) / 2) * s, FLOOR + 0.14 + j * s * 0.9, z + (k - (nz - 1) / 2) * s, s * 0.95, s * 0.9, s * 0.95);
    }
  };
  pile(-3.4, -5.2, 2, 3, 2); pile(-3.3, -8.4, 2, 2, 2); pile(-10, -2.4, 3, 2, 2); pile(-15, -2.3, 2, 3, 2); pile(-20.3, -3, 2, 2, 3);
  pile(-3.6, -12.5, 2, 2, 2, 0.7); pile(-20.6, -9.5, 2, 3, 2, 0.6); pile(-3.5, -26.3, 2, 2, 2, 0.62); pile(-20.5, -21, 3, 2, 2, 0.6);
  // aisle markings on the floor
  g.box(40, 0.02, 0.12, -41.3, FLOOR + 0.012, -27.75, P.line);
  g.box(0.12, 0.02, 24.5, -22.2, FLOOR + 0.012, -15.6, P.line);
  group.add(kit.mesh(g));

  // ---- cartons (static)
  const count = boxes.length / 6, cartons = kit.instanced(kit.geo.box, count, { color: true }), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const o = i * 6, v = 0.9 + rnd() * 0.16;
    cartons.setMatrixAt(i, xf(boxes[o], boxes[o + 1], boxes[o + 2], 0, (rnd() - 0.5) * 0.08, 0, boxes[o + 3], boxes[o + 4], boxes[o + 5]));
    cartons.setColorAt(i, col.setRGB(v, v * (0.96 + rnd() * 0.06), v * (0.9 + rnd() * 0.12)));
  }
  group.add(cartons);

  // ---- cartons riding the belts
  const riders = [];
  BELTS.forEach((b) => { const len = b.z0 - b.z1 + 0.6; for (let s = 0; s < len - 1; s += BELT_GAP) riders.push({ b, len, s0: s + rnd() * 0.6, size: 0.5 + rnd() * 0.32, h: 0.35 + rnd() * 0.3, x: (rnd() - 0.5) * 0.14 }); });
  const moving = kit.instanced(kit.geo.box, riders.length);
  moving.frustumCulled = false;
  group.add(moving);

  // ---- forklift
  const lift = kit.mesh(forklift());
  group.add(lift);
  const liftPos = new THREE.Vector3(), liftQuat = new THREE.Quaternion(), liftScale = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);

  for (const [x, z, ry] of [[-9.6, -25.6, 0.6], [-10.5, -26.1, 3.4], [-15.4, -9.5, 1.6], [-27.6, -20.5, 0.2], [-44, -28.6, 2]]) people.push({ x, y: FLOOR, z, ry });

  function update(time) {
    for (let i = 0; i < riders.length; i++) {
      const r = riders[i], s = (r.s0 + time * BELT_SPEED) % r.len, k = r.size * smoothstep(0, 0.5, s);
      moving.setMatrixAt(i, xf(r.b.x + r.x, BELT_TOP, r.b.z0 - s, 0, 0, 0, k, r.h * (k / r.size), k));
    }
    moving.instanceMatrix.needsUpdate = true;
    // forklift: out along the aisle, turn, back
    const p = (time / AISLE.period) % 1;
    const run = p < 0.5 ? smoothstep(0.02, 0.44, p) : 1 - smoothstep(0.52, 0.94, p);
    const yaw = Math.PI * (p < 0.5 ? 1 - smoothstep(0.44, 0.5, p) : smoothstep(0.94, 1, p));
    liftPos.set(AISLE.xa + (AISLE.xb - AISLE.xa) * run, FLOOR, AISLE.z);
    liftQuat.setFromAxisAngle(Y, yaw);
    lift.matrix.compose(liftPos, liftQuat, liftScale);
  }

  return { group, update };
}
