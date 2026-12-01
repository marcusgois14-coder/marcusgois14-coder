/*
 * PREFAB KIT — every model in the Norvane world is built here from boxes, chamfer-boxes and cylinders.
 *
 *   const kit = createKit(atlas);
 *
 *   kit.mat.clay        the one lit material (vertex colours x atlas texture) — share it everywhere
 *   kit.mat.glow        unlit material (vertex colours x atlas) for lit windows, lamps and glazed facades
 *   kit.rect.mark       atlas rects for decals: mark (white on red, 4:1), markInv, customs, markTall (2.5:1),
 *                       facade (44 x 16 office panes, see atlas.FACADE), lobby (tall warm glazing)
 *
 *   kit.make.<prefab>(opts) returns a Geo (util.js) you can keep adding to, merge() into a static scene
 *   chunk, or .build() into a BufferGeometry:
 *     tractor()                    red cab unit. Origin: ground point under the rear axle, front = +X.
 *     trailer({mark})              red box trailer with wordmark. Origin: ground under the king-pin, body
 *                                  runs toward -X. Pair with a tractor at the same origin.
 *     tree(seed, {h, r})           faceted teal crown on a trunk.      bush(seed, {r})
 *     person()                     1.75 m grey figure.
 *     container({len, color, mark})  ISO box, origin ground centre, long axis X.
 *     box()                        1 m cardboard cube (origin bottom centre) — scale per instance.
 *     rackBay({w, d, levels})      pallet-rack bay; kit.dims.rack lists the deck heights.
 *     car(color)                   small rounded car, front = +X.
 *     lamp(h)                      yard light mast.
 *
 *   kit.geo.<name>      ready-built shared BufferGeometries of the common prefabs (tractor, trailer,
 *                       trees[3], bush, person, box, rackBay, car) for instancing.
 *   kit.instanced(geometry, count, {color, cast, receive})   InstancedMesh on kit.mat.clay.
 *   kit.mesh(geo, {glow, cast, receive})                     Mesh from a Geo.
 *   kit.place(mesh, i, x, y, z, ry, sx, sy, sz)              write one static instance matrix.
 *   kit.dims            wheelbases / hitch distances / rack levels used by fleet.js and the scenes.
 *
 * Vehicles on a path: see fleet.js (Fleet.addOnPath / addShuttle / addParked).
 * Larger one-off prefabs (jet, ship, cranes, wagon, locomotive, light container) live in prefabs.js.
 * Conventions: metres, Y up, colours from config.PALETTE, flat facets come from non-indexed geometry
 * with face normals (trees, terrain) — no flatShading flag, so one material serves everything.
 */
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo, rng, xf } from './util.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

export const DIMS = {
  tractor: { wheelbase: 3.75, length: 6.3 },
  trailer: { axle: 6.95, rear: 9.6, front: 1.4, height: 4.03 },
  rack: { w: 2.7, d: 1.5, h: 7.5, levels: [0.14, 2.0, 3.85, 5.7] },
};

function wheel(g, x, z, w, r = 0.52) {
  g.cyl(r, w, x, r, z, P.dark, 'z', 14);
  g.cyl(r * 0.5, w + 0.05, x, r, z, P.steelLight, 'z', 10);
}

function tractor() {
  const g = new Geo(), R = P.red;
  g.box(6.2, 0.34, 0.95, 1.7, 0.8, 0, P.dark);                       // chassis
  g.rbox(2.55, 2.8, 2.5, 0.22, 3.62, 2.36, 0, R);                    // cab x 2.35..4.9
  g.rbox(0.55, 0.52, 2.5, 0.12, 4.7, 0.74, 0, R);                    // bumper
  g.box(0.08, 0.66, 1.75, 4.9, 1.5, 0, P.dark);                      // grille
  g.box(0.06, 0.15, 0.44, 4.975, 0.76, 0.88, '#fff3d6');             // headlights
  g.box(0.06, 0.15, 0.44, 4.975, 0.76, -0.88, '#fff3d6');
  g.box(0.08, 0.95, 2.16, 4.9, 2.86, 0, P.glass);                    // windscreen
  g.box(1.05, 0.78, 2.54, 4.25, 2.92, 0, P.glass);                   // side windows
  g.box(0.24, 0.12, 2.3, 4.96, 3.46, 0, P.redDeep);                  // sun visor
  g.rbox(1.75, 0.5, 2.3, 0.2, 3.3, 3.92, 0, R);                      // roof deflector
  for (const s of [1, -1]) {
    g.box(0.12, 0.46, 0.14, 4.78, 2.86, s * 1.4, P.dark);            // mirrors
    g.rbox(1.6, 0.16, 0.72, 0.06, 0, 1.2, s * 0.94, R);              // rear mudguards
    g.cyl(0.33, 1.25, 1.95, 0.74, s * 1.0, P.steelLight, 'x', 10);   // tanks
    wheel(g, 0, s * 0.96, 0.62);
    wheel(g, DIMS.tractor.wheelbase, s * 1.06, 0.36);
  }
  g.cyl(0.55, 0.14, 0.15, 1.04, 0, P.dark, 'y', 12);                 // fifth wheel
  return g;
}

function trailer(rect, { mark = true } = {}) {
  const g = new Geo(), R = P.red, x0 = -DIMS.trailer.rear, cx = -4.1;
  g.rbox(11, 2.85, 2.55, 0.07, cx, 2.6, 0, R);                       // body y 1.18..4.03
  if (mark) {
    g.decal(6.8, 1.7, rect.mark, cx, 2.62, 1.29, 0);
    g.decal(6.8, 1.7, rect.mark, cx, 2.62, -1.29, Math.PI);
  }
  g.box(0.06, 2.62, 2.32, x0 - 0.02, 2.6, 0, P.redDeep);             // rear doors
  g.box(0.05, 2.5, 0.05, x0 - 0.07, 2.6, 0.4, P.steelLight);
  g.box(0.05, 2.5, 0.05, x0 - 0.07, 2.6, -0.4, P.steelLight);
  g.box(10.1, 0.26, 1.0, cx - 0.25, 1.05, 0, P.dark);                // chassis
  g.box(0.14, 0.2, 2.4, x0 + 0.12, 0.64, 0, P.dark);                 // underrun bar
  for (const s of [1, -1]) {
    g.box(4.0, 0.1, 0.06, -3.3, 0.74, s * 1.2, P.steelLight);        // side guards
    g.box(0.14, 0.9, 0.14, -1.25, 0.55, s * 0.7, P.dark);            // landing legs
    g.box(0.05, 0.12, 0.4, x0 - 0.04, 0.98, s * 0.95, '#ff9d8c');    // tail lights
    wheel(g, -6.3, s * 0.96, 0.62);
    wheel(g, -7.6, s * 0.96, 0.62);
  }
  return g;
}

// Faceted crown: a jittered icosahedron, wider towards the top.
function crown(seed, rx, ry, jitter) {
  const rnd = rng(seed), ico = new THREE.IcosahedronGeometry(1, 0), pos = ico.attributes.position, seen = new Map();
  for (let k = 0; k < pos.count; k++) {
    const key = [pos.getX(k), pos.getY(k), pos.getZ(k)].map((v) => Math.round(v * 100)).join(',');
    if (!seen.has(key)) seen.set(key, [1 + (rnd() - 0.5) * jitter, 1 + (rnd() - 0.5) * jitter, 1 + (rnd() - 0.5) * jitter]);
    const j = seen.get(key), y = pos.getY(k), wide = 1 + 0.2 * y;
    pos.setXYZ(k, pos.getX(k) * rx * wide * j[0], y * ry * j[1], pos.getZ(k) * rx * wide * j[2]);
  }
  ico.computeVertexNormals();
  return ico;
}

function tree(seed, { h = 5.4, r = 1.45 } = {}) {
  const g = new Geo(), trunk = h * 0.34, ch = h - trunk;
  g.cyl(0.14, trunk + 0.5, 0, (trunk + 0.5) / 2, 0, P.trunk, 'y', 5, 0.65);
  const y0 = trunk, shade = (x, y) => 0.84 + 0.16 * Math.min(1, Math.max(0, (y - y0) / ch));
  g.add(crown(seed, r, ch / 2, 0.34), P.teal, xf(0, trunk + ch / 2, 0, 0, seed * 1.7, 0), { shade });
  return g;
}

function bush(seed, { r = 1.0 } = {}) {
  const g = new Geo();
  g.add(crown(seed, r, r * 0.62, 0.4), P.teal, xf(0, r * 0.45, 0, 0, seed, 0), { shade: (x, y) => 0.86 + 0.14 * Math.min(1, y / r) });
  return g;
}

function person() {
  const g = new Geo();
  g.box(0.32, 0.82, 0.22, 0, 0.41, 0, P.person);
  g.rbox(0.44, 0.64, 0.27, 0.07, 0, 1.12, 0, P.person);
  g.add(new THREE.IcosahedronGeometry(0.15, 1), '#6b7077', xf(0, 1.6, 0));
  return g;
}

function box() {
  const g = new Geo();
  g.box(1, 1, 1, 0, 0.5, 0, P.card);
  g.box(0.16, 0.012, 1.006, 0, 1.0, 0, P.cardDeep); // tape
  return g;
}

function rackBay({ w = DIMS.rack.w, d = DIMS.rack.d, h = DIMS.rack.h, levels = DIMS.rack.levels } = {}) {
  const g = new Geo(), px = w / 2 - 0.06, pz = d / 2 - 0.06;
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.box(0.12, h, 0.12, sx * px, h / 2, sz * pz, P.steel);
  const decks = [...levels, h - 0.1];
  decks.forEach((y, k) => {
    for (const sz of [1, -1]) g.box(w, 0.14, 0.08, 0, y - 0.02, sz * pz, P.steel);
    g.box(w - 0.06, 0.05, d - 0.1, 0, y + 0.075, 0, k === decks.length - 1 ? P.clayHi : P.steelLight);
  });
  for (const sx of [1, -1]) for (let k = 0; k < decks.length - 1; k++) { // X bracing on both end frames
    const y0 = decks[k] + 0.1, y1 = decks[k + 1] - 0.1, dz = pz * 2, dy = y1 - y0, len = Math.hypot(dz, dy);
    for (const s of [1, -1]) g.add(UNIT_BOX, P.steel, xf(sx * px, (y0 + y1) / 2, 0, Math.atan2(s * dz, dy), 0, 0, 0.05, len, 0.05));
  }
  return g;
}

function car(color = P.clayHi) {
  const g = new Geo();
  g.rbox(4.3, 0.74, 1.84, 0.24, 0, 0.68, 0, color);
  g.rbox(2.35, 0.62, 1.64, 0.26, -0.25, 1.3, 0, P.glass);
  g.rbox(2.0, 0.1, 1.46, 0.04, -0.25, 1.6, 0, color);
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.cyl(0.34, 0.24, sx * 1.36, 0.34, sz * 0.84, P.dark, 'z', 10);
  return g;
}

function container(rect, { len = 6.06, color = P.clay, mark = false } = {}) {
  const g = new Geo(), hh = 2.59, hw = 1.22, trim = new THREE.Color(color).multiplyScalar(0.9).getStyle();
  g.box(len, hh, hw * 2, 0, hh / 2, 0, color);
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.box(0.16, hh + 0.02, 0.16, sx * (len / 2 - 0.05), hh / 2, sz * (hw - 0.05), trim);
  for (const sz of [1, -1]) for (const y of [0.08, hh - 0.08]) g.box(len, 0.16, 0.08, 0, y, sz * (hw + 0.005), trim);
  g.box(0.05, hh - 0.4, 0.05, len / 2 + 0.02, hh / 2, 0.35, trim);
  g.box(0.05, hh - 0.4, 0.05, len / 2 + 0.02, hh / 2, -0.35, trim);
  if (mark) {
    const mw = Math.min(len * 0.62, 5.2);
    g.decal(mw, mw / 4, rect.mark, 0, hh / 2, hw + 0.012, 0);
    g.decal(mw, mw / 4, rect.mark, 0, hh / 2, -hw - 0.012, Math.PI);
  }
  return g;
}

function lamp(h = 9) {
  const g = new Geo();
  g.cyl(0.11, h, 0, h / 2, 0, P.steelLight, 'y', 6, 0.7);
  g.box(1.5, 0.1, 0.14, 0.7, h, 0, P.steelLight);
  g.box(0.7, 0.12, 0.3, 1.25, h - 0.08, 0, P.clayHi);
  return g;
}

export function createKit(atlas) {
  const clay = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas.texture });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, map: atlas.texture });
  const rect = atlas.rect;
  const make = {
    tractor, trailer: (o) => trailer(rect, o), tree, bush, person, box, rackBay, car, lamp,
    container: (o) => container(rect, o),
  };
  const geo = {
    tractor: tractor().build(),
    trailer: trailer(rect).build(),
    trees: [tree(3, { h: 5.6, r: 1.5 }).build(), tree(11, { h: 4.6, r: 1.25 }).build(), tree(27, { h: 6.4, r: 1.7 }).build()],
    bush: bush(5).build(),
    person: person().build(),
    box: box().build(),
    rackBay: rackBay().build(),
    car: car().build(),
  };

  function instanced(geometry, count, { color = false, cast = true, receive = true } = {}) {
    const m = new THREE.InstancedMesh(geometry, clay, count);
    m.castShadow = cast; m.receiveShadow = receive;
    if (color) { m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.array.fill(1); }
    return m;
  }

  function mesh(g, { glow: useGlow = false, cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(g.build(), useGlow ? glow : clay);
    m.castShadow = cast && !useGlow; m.receiveShadow = receive && !useGlow;
    m.matrixAutoUpdate = false;
    return m;
  }

  function place(m, i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
    m.setMatrixAt(i, xf(x, y, z, 0, ry, 0, sx, sy, sz));
  }

  return { mat: { clay, glow }, rect, make, geo, instanced, mesh, place, dims: DIMS };
}
