// Scene 4 — container port: a finger pier with ship-to-shore cranes, a moored container ship in a
// faceted basin, stacking yards and the customs gate where the highway arrives. The airport that shares
// the waterfront is built by scene-airport.js into the same static mesh.
import * as THREE from 'three';
import { PALETTE as P, SITES, COAST_Z } from './config.js';
import { Geo, Path, rng, xf } from './util.js';
import { island } from './scene-depot.js';
import { ISO, containerLite, groundDecal, ship, stsCrane, stsTrolley } from './prefabs.js';
import { buildAirport } from './scene-airport.js';

const SEA_Y = -3.4;
// plan extents relative to the port anchor (x east, z south; the open sea is towards -z)
const PIER = { x0: -4, x1: 52, z0: -186 };
const APRON = { x0: -440, x1: -74, z0: -150 };
const EAST = { x0: 132, x1: 430, z0: -96 };
const CRANES = [[12, -148], [12, -104], [12, -60], [EAST.x0 + 12, -48]];
const TINTS = ['#ffffff', '#ffffff', '#f1f2f4', '#e6e9ec', '#dfe3e8'];

/** Faceted sea patch: jittered grid, one tint per facet, vertices bob in the vertex shader. */
function buildSea(x0, x1, z0, z1, time) {
  const cell = 18, nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell), rnd = rng(404), row = nx + 1;
  const vx = new Float32Array(row * (nz + 1)), vz = new Float32Array(vx.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const inner = i === 0 || j === 0 || i === nx || j === nz ? 0 : 1;
    vx[j * row + i] = x0 + i * (x1 - x0) / nx + (rnd() - 0.5) * cell * 0.62 * inner;
    vz[j * row + i] = z0 + j * (z1 - z0) / nz + (rnd() - 0.5) * cell * 0.62 * inner;
  }
  const n = nx * nz * 6, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const mid = new THREE.Color(P.water), deep = new THREE.Color('#9bcff1'), pale = new THREE.Color('#eaf4fc'), c = new THREE.Color();
  let o = 0;
  const face = (...ids) => {
    const t = rnd();
    c.copy(mid).lerp(t < 0.5 ? deep : pale, Math.abs(t - 0.5) * (t < 0.5 ? 1.4 : 1.9));
    for (const i of ids) { pos[o] = vx[i]; pos[o + 1] = SEA_Y; pos[o + 2] = vz[i]; nor[o + 1] = 1; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; o += 3; }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * row + i, k1 = k + 1, k2 = k + row, k3 = k2 + 1;
    if ((i + j) % 2) { face(k, k2, k1); face(k1, k2, k3); } else { face(k, k2, k3); face(k, k3, k1); }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n\ttransformed.y += sin(uTime * 0.8 + position.x * 0.37 + position.z * 0.29) * 0.8;');
  };
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** Push a block of stacked containers into `list`. cols run along the containers' long axis. */
function block(list, rnd, x, z, cols, rows, maxTier, alongZ, red = 0.045) {
  const pl = ISO.len + 0.5, pw = ISO.w + 0.28;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const tiers = Math.max(0, Math.round(maxTier * (0.35 + rnd() * 0.75)));
    for (let t = 0; t < tiers; t++) {
      const a = (c - (cols - 1) / 2) * pl, b = (r - (rows - 1) / 2) * pw;
      list.push({ x: x + (alongZ ? b : a), y: t * ISO.h, z: z + (alongZ ? a : b), ry: alongZ ? Math.PI / 2 : 0, color: rnd() < red ? P.red : TINTS[Math.floor(rnd() * TINTS.length)] });
    }
  }
}

function customsGate(rect) {
  const g = new Geo();
  g.box(34, 1.7, 16, 0, 7.2, 0, P.red);                                         // canopy
  g.box(34.4, 0.3, 16.4, 0, 8.2, 0, P.redDeep);
  g.decal(6.4, 1.6, rect.mark, 0, 7.2, -8.02, Math.PI);
  for (let k = -2; k <= 2; k++) {
    g.box(0.7, 6.5, 0.7, k * 7.6, 3.25, 0, P.clayHi);
    g.rbox(1.1, 0.3, 15, 0.1, k * 7.6, 0.15, 0, P.clayHi);                       // lane islands
    if (k % 2) { g.box(2, 2.7, 3.2, k * 7.6, 1.65, 0, P.clayHi); g.box(2.04, 0.9, 3.24, k * 7.6, 2.1, 0, P.glass); }
  }
  return g;
}

export function buildPort(ctx) {
  const { kit, fleet, forest, people, cars } = ctx;
  const group = new THREE.Group(), g = new Geo(), { x: X, z: Z } = SITES.port, rnd = rng(31), time = { value: 0 };

  // ---- sea and land masses
  const far = new Geo().add(new THREE.PlaneGeometry(5600, 2600), P.water, xf(-150, SEA_Y - 0.95, COAST_Z - 1300, -Math.PI / 2, 0, 0));
  group.add(kit.mesh(far, { cast: false }), buildSea(X - 640, X + 600, Z - 600, COAST_Z, time));
  g.slab(-2950, -8, COAST_Z - 1.5, 5600, 8, 1.5, P.clay);                       // seawall under the coast
  for (const m of [PIER, APRON, EAST]) g.slab(X + m.x0, -8, Z + m.z0, m.x1 - m.x0, 8, COAST_Z - Z - m.z0, P.clay);
  const kerb = (m) => {                                                         // pale coping along the quay edges
    g.slab(X + m.x0, 0, Z + m.z0, m.x1 - m.x0, 0.14, 1.1, P.clayHi);
    g.slab(X + m.x0, 0, Z + m.z0, 1.1, 0.14, COAST_Z - Z - m.z0, P.clayHi);
    g.slab(X + m.x1 - 1.1, 0, Z + m.z0, 1.1, 0.14, COAST_Z - Z - m.z0, P.clayHi);
  };
  kerb(PIER); kerb(APRON); kerb(EAST);
  for (const lx of [2, 22]) g.slab(X + lx - 0.2, 0, Z + PIER.z0 + 4, 0.4, 0.09, 176, P.steelLight);          // crane rails
  for (const lx of [2, 22]) g.slab(X + EAST.x0 + lx - 0.2, 0, Z + EAST.z0 + 4, 0.4, 0.09, 96, P.steelLight);
  for (let k = 0; k < 9; k++) for (const lx of [PIER.x0 + 1.6, EAST.x0 + 1.6]) g.cyl(0.42, 0.7, X + lx, 0.35, Z - 168 + k * 20, P.steel, 'y', 8); // bollards

  // ---- cranes and their travelling trolleys
  const cranes = kit.instanced(stsCrane().build(), CRANES.length);
  CRANES.forEach(([lx, lz], i) => kit.place(cranes, i, X + lx, 0, Z + lz, Math.PI));
  const trolleys = kit.instanced(stsTrolley().build(), CRANES.length);
  trolleys.frustumCulled = false;
  group.add(cranes, trolleys);

  // ---- ship in the basin (bow out to sea)
  const vessel = kit.mesh(ship());
  group.add(vessel);

  // ---- container stacks: pier, east yard, behind the gate
  const boxes = [];
  for (const lz of [-152, -106, -60, -14]) block(boxes, rnd, X + 40.5, Z + lz, 3, 5, 3.2, true);
  for (const lz of [-126, -82]) block(boxes, rnd, X + 15.6, Z + lz, 1, 2, 1.8, true, 0);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) block(boxes, rnd, X + EAST.x0 + 62 + a * 47, Z - 74 + b * 25, 3, 5, 4, false);
  for (let a = 0; a < 3; a++) block(boxes, rnd, X + 96 + a * 46, Z + 46, 3, 4, 3, false);
  const stacks = kit.instanced(containerLite().build(), boxes.length, { color: true });
  const tint = new THREE.Color();
  boxes.forEach((b, i) => { kit.place(stacks, i, b.x, b.y, b.z, b.ry); stacks.setColorAt(i, tint.set(b.color)); });
  group.add(stacks);

  // ---- customs: gate over the end of the highway, inspection pad with the painted lettering, office
  g.merge(customsGate(kit.rect), xf(X + 10.5, 0, Z + 50, 0, 0.455, 0));
  g.slab(X - 62, 0, Z + 74, 58, 0.05, 17, P.clayHi);
  groundDecal(g, 50, 12.5, kit.rect.customs, X - 33, 0.09, Z + 82.5, Math.PI);
  g.slab(X - 74, 0, Z + 106, 38, 8.4, 22, P.clay);                              // customs office
  g.slab(X - 73.4, 8.4, Z + 106.6, 36.8, 0.5, 20.8, P.door);
  for (let k = 0; k < 6; k++) g.cyl(0.9, 0.7, X - 68 + (k % 3) * 5, 9.2, Z + 112 + Math.floor(k / 3) * 5, P.steelLight, 'y', 10);
  g.box(8, 2.2, 5, X - 46, 10, Z + 121, P.steelLight);
  g.slab(X - 74, 2.6, Z + 105.9, 38, 2.2, 0.1, P.glass);
  g.slab(X - 36.1, 2.6, Z + 106, 0.2, 2.2, 22, P.glass);
  const crates = rng(12);
  for (let k = 0; k < 9; k++) { const s = 1.6 + crates() * 1.4; g.box(s, s, s, X - 8 + (k % 3) * 3.6 + crates(), s / 2, Z + 97 + Math.floor(k / 3) * 3.6, k % 2 ? P.card : P.cardDeep, crates()); }
  g.merge(kit.make.car(P.red), xf(X - 18, 0, Z + 94, 0, 0.5, 0, 1.25, 1.35, 1.25));
  g.merge(kit.make.car(P.red), xf(X + 30, 0, Z + 84, 0, 2.2, 0, 1.25, 1.35, 1.25));
  for (const [dx, dz, ry] of [[-12, 92, 1], [-4, 93, 4], [4, 60, 2], [20, 62, 0.4], [-50, 100, 3], [10, -30, 1], [26, -90, 2], [28, -150, 5]]) people.push({ x: X + dx, z: Z + dz, ry });
  for (const [dx, dz] of [[-70, 134], [-64, 134], [-58, 134], [-46, 134]]) cars.push({ x: X + dx, z: Z + dz, ry: Math.PI / 2 });

  // ---- trucks: gate -> pier under the crane portals -> round the pier head -> back out
  const route = new Path([[14.6, 54.1], [12.2, 49.2], [10.8, 44], [14, 32], [24, 18], [28, 0], [28, -40], [28, -160], [26, -172], [18, -178], [10, -170],
    [7.5, -150], [7.5, -30], [6, 10], [3.5, 40], [8.8, 50.8], [11.4, 56.2]].map(([x, z]) => [X + x, 0, Z + z]), { step: 1.5 });
  const q = [0, 0, 0], q2 = [0, 0, 0];
  for (let s = 20; s < route.length - 20; s += 7) {                             // dashed guide line along the route
    route.at(s, q); route.at(s + 1, q2);
    g.box(3.2, 0.05, 0.3, q[0], 0.03, q[2], P.line, Math.atan2(-(q2[2] - q[2]), q2[0] - q[0]));
  }
  for (let k = 0; k < 4; k++) fleet.addOnPath(route, { speed: 5.5, s0: (k * route.length) / 4 + 30 });
  fleet.addParked(X + 15.6, Z - 38, 0, -1);
  fleet.addParked(X - 44, Z + 68, 1, 0.05);
  fleet.addParked(X - 22, Z + 63, 1, -0.04);
  fleet.addParked(X + 70, Z + 30, -0.4, 1, { bend: 0.2 });
  // ---- greens either side of the highway where it comes off the pass
  island(g, X - 66, Z + 150, X + 36, Z + 262, 16, 0.22, P.hill);
  island(g, X + 92, Z + 78, X + 300, Z + 190, 22, 0.22, P.hill);
  for (let k = 0; k < 16; k++) forest.push({ x: X - 56 + rnd() * 82, y: 0.2, z: Z + 158 + rnd() * 96, v: k % 4, s: 1.5 + rnd() });
  for (let k = 0; k < 22; k++) forest.push({ x: X + 102 + rnd() * 188, y: 0.2, z: Z + 88 + rnd() * 92, v: k % 4, s: 1.5 + rnd() });

  const airport = buildAirport(ctx, g, X, Z, APRON);
  group.add(kit.mesh(g), ...airport.meshes);

  function update(t) {
    time.value = t;
    for (let i = 0; i < CRANES.length; i++) {
      const reach = i === 3 ? 14 : 17 - 19 * Math.cos(t * 0.21 + i * 2.1);       // quay side <-> over the ship
      kit.place(trolleys, i, X + CRANES[i][0] - reach, 0, Z + CRANES[i][1], Math.PI);
    }
    trolleys.instanceMatrix.needsUpdate = true;
    vessel.matrix.copy(xf(X - 21, Math.sin(t * 0.5) * 0.22, Z - 104, Math.sin(t * 0.37) * 0.005, Math.PI / 2, 0));
    vessel.matrixWorldNeedsUpdate = true;
    airport.update(t);
  }
  return { group, update };
}
