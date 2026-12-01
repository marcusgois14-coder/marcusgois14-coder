// Scene 1 — distribution hall exterior: docks, red fascia, office block, yard, forecourt, front road.
// Also owns the roof / back-wall "cutaway" parts that open the hall for the warehouse scene.
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo, Path, rng, smoothstep, xf } from './util.js';

export const HALL = { x0: -66, x1: 0, z0: -30, z1: 0, top: 10.9, roof: 10.1, floor: 1.1, fascia: 5.3, strip: -9.5 };
export const OFFICE = { x0: 0, x1: 17, z0: -14, z1: 2.6, top: 11.6 };
export const DOCK = { first: -4, pitch: 4.2, count: 15, w: 3, y0: 1.1, h: 3.5, park: 10.1 };
export const ROAD_Z = 38.5;
const doorX = (i) => DOCK.first - DOCK.pitch * i;
const BOX = new THREE.BoxGeometry(1, 1, 1);

/** Rounded-rectangle slab lying on the ground (kerbed island / pavement). r = [nw, ne, se, sw] or number. */
export function island(g, x0, z0, x1, z1, r, h = 0.16, color = P.clayHi) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r, s = new THREE.Shape();
  // shape y = -world z, so "north" (small z) is up
  s.moveTo(x0 + rr[0], -z0); s.lineTo(x1 - rr[1], -z0); s.absarc(x1 - rr[1], -z0 - rr[1], rr[1], Math.PI / 2, 0, true);
  s.lineTo(x1, -z1 + rr[2]); s.absarc(x1 - rr[2], -z1 + rr[2], rr[2], 0, -Math.PI / 2, true);
  s.lineTo(x0 + rr[3], -z1); s.absarc(x0 + rr[3], -z1 + rr[3], rr[3], -Math.PI / 2, -Math.PI, true);
  s.lineTo(x0, -z0 - rr[0]); s.absarc(x0 + rr[0], -z0 - rr[0], rr[0], Math.PI, Math.PI / 2, true);
  const geom = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 7 });
  g.add(geom, color, xf(0, 0, 0, -Math.PI / 2, 0, 0));
  geom.dispose();
}

function buildHall(g, rect) {
  const H = HALL, len = H.x1 - H.x0;
  // plinth = warehouse floor
  g.slab(H.x0, 0, H.z0, len, H.floor, H.z1 - H.z0, P.clayHi);
  // dock wall: recessed door plane, pillars, sill and lintel in front of it
  g.slab(H.x0, 0, -0.4, len, H.fascia, 0.18, P.clayLo);
  g.slab(H.x0, 0, -0.22, len, DOCK.y0, 0.22, P.clay);
  g.slab(H.x0, DOCK.y0 + DOCK.h, -0.22, len, H.fascia - DOCK.y0 - DOCK.h, 0.22, P.clay);
  for (let i = 0; i <= DOCK.count; i++) { // pillars between doors
    const xa = i === DOCK.count ? H.x0 : doorX(i) + DOCK.w / 2, xb = i === 0 ? H.x1 : doorX(i - 1) - DOCK.w / 2;
    g.slab(xa, DOCK.y0, -0.22, xb - xa, DOCK.h, 0.22, P.clay);
  }
  for (let i = 0; i < DOCK.count; i++) {
    const x = doorX(i), slat = DOCK.h / 5;
    for (let k = 0; k < 5; k++) g.box(DOCK.w, slat - 0.03, 0.06, x, DOCK.y0 + slat * (k + 0.5), -0.19 - (k % 2) * 0.015, k % 2 ? P.doorDeep : P.door);
    for (const s of [1, -1]) g.box(0.3, 0.5, 0.2, x + s * 1.15, 0.8, 0.1, P.dark);   // bumpers
    g.box(DOCK.w, 3.4, 0.06, x, DOCK.y0 + 1.75, -0.43, P.steelLight);               // door seen from inside
  }
  // red fascia with the wordmark
  g.slab(H.x0 - 0.15, H.fascia, -0.4, len + 0.15, H.top - H.fascia, 0.85, P.red);
  g.decal(15.2, 3.8, rect.mark, -13.6, (H.fascia + H.top) / 2, 0.47, 0);
  // west end wall + red corner posts
  g.slab(H.x0, 0, H.z0, 0.4, H.top, H.z1 - H.z0 - 0.4, P.clay);
  g.slab(H.x0 - 0.12, 0, H.z0 - 0.12, 1.7, H.top + 0.05, 1.7, P.red);
  g.slab(H.x1 - 1.58, 0, H.z0 - 0.12, 1.7, H.top + 0.05, 1.7, P.red);
  // fixed roof strip over the dock zone, with its edge beam
  g.slab(H.x0 + 0.4, H.roof, H.strip, len - 0.4, 0.3, -0.4 - H.strip, P.roof);
  g.slab(H.x0 + 0.4, H.roof - 0.25, H.strip - 0.3, len - 0.4, 0.75, 0.3, P.clayHi);
  // roof furniture on the fixed strip: sawtooth panel rows, masts along the edge
  const tilt = 0.42;
  for (const z of [-3.1, -6.4]) for (let x = H.x0 + 5; x < -20; x += 4.6) {
    g.add(BOX, P.glassPale, xf(x + 2.1, H.roof + 0.95, z, tilt, 0, 0, 4.2, 0.08, 2.0));
    g.box(4.2, 0.9, 0.08, x + 2.1, H.roof + 0.75, z - 0.86, P.door);
  }
  for (let x = H.x0 + 6; x < -3; x += 11.2) {
    g.cyl(0.09, 2.6, x, H.roof + 1.7, H.strip + 0.1, P.dark, 'y', 6);
    g.cyl(0.2, 0.5, x, H.roof + 0.65, H.strip + 0.1, P.dark, 'y', 6);
  }
  for (const [x, z] of [[-8.5, -4.5], [-15.5, -6.2]]) { // AC units near the office corner
    g.rbox(1.9, 0.95, 1.5, 0.12, x, H.roof + 0.78, z, P.clayHi);
    g.cyl(0.5, 0.06, x, H.roof + 1.27, z, P.steel, 'y', 10);
  }
}

function buildOffice(g, glow) {
  const O = OFFICE, w = O.x1 - O.x0, d = O.z1 - O.z0;
  g.slab(O.x0, 0, O.z0, w, O.top, d, P.clayHi);
  g.slab(O.x0 + 0.45, O.top, O.z0 + 0.45, w - 0.9, 0.04, d - 0.9, P.roof);           // roof deck inside the parapet
  g.rbox(5.2, 2.4, 4.2, 0.12, O.x1 - 4.4, O.top + 1.2, O.z0 + 3.6, P.clayLo);         // penthouse
  g.box(5.6, 0.14, 4.6, O.x1 - 4.4, O.top + 2.45, O.z0 + 3.6, P.clayHi);
  for (const [x, z] of [[4, -3], [4, -8.5], [9.5, 0.2]]) {
    g.rbox(1.9, 0.95, 1.5, 0.12, x, O.top + 0.5, z, P.clayLo);
    g.cyl(0.5, 0.06, x, O.top + 0.99, z, P.steel, 'y', 10);
  }
  // east face: three floors of twin windows, mostly lit
  const rnd = rng(7);
  for (let f = 0; f < 3; f++) for (let c = 0; c < 3; c++) {
    const y = 2.55 + f * 3.05, z = O.z0 + 3.1 + c * 5.2, lit = rnd() > 0.24;
    g.box(0.1, 2.05, 3.0, O.x1 + 0.02, y, z, P.clayLo);
    for (const s of [-1, 1]) (lit ? glow : g).box(0.06, 1.75, 1.25, O.x1 + 0.09, y, z + s * 0.72, lit ? P.warm : P.glassPale);
  }
  // south face: tall stair window and the red entrance portal
  g.box(1.5, 7.3, 0.1, 4.3, 5.6, O.z1 + 0.02, P.clayLo);
  glow.box(1.15, 6.9, 0.06, 4.3, 5.6, O.z1 + 0.09, P.warm);
  g.rbox(5.2, 4.4, 3.5, 0.1, 10.7, 2.2, O.z1 + 1.75, P.red);
  glow.box(3.9, 3.5, 0.06, 10.7, 1.9, O.z1 + 3.52, P.warm);
  g.box(0.12, 3.5, 0.08, 10.7, 1.9, O.z1 + 3.56, P.red);
  // wall facing the hall interior: ribbed, with a red end strip (seen in the cutaway)
  for (let y = 2.2; y < O.top - 1; y += 1.5) g.box(0.06, 0.12, 10.5, O.x0 - 0.03, y, O.z0 + 6.6, P.clayLo);
  g.slab(O.x0 - 0.5, HALL.floor, O.z0 - 0.3, 0.5, O.top - HALL.floor, 1.5, P.red);
}

function buildGrounds(g, kit) {
  // yard bay lines + stop line
  for (let i = 0; i <= DOCK.count; i++) g.box(0.14, 0.03, 17.5, doorX(i) + DOCK.pitch / 2, 0.015, 9.6, P.line);
  g.box(DOCK.count * DOCK.pitch, 0.03, 0.14, doorX(DOCK.count - 1) + (DOCK.count - 1) * DOCK.pitch / 2, 0.015, 18.4, P.line);
  // forecourt island with the big sweeping kerb, far-side verge, west and north lawns
  island(g, -1, 3.2, 44, 27.5, [2, 6, 17, 3]);
  island(g, -260, ROAD_Z + 4.3, 62, ROAD_Z + 26, [6, 20, 6, 6]);
  island(g, -112, -34, -72, 26, 7);
  island(g, -90, -78, 34, -38.5, [8, 8, 8, 8]);
  island(g, HALL.x0 - 1.5, -33.6, OFFICE.x1 + 1.5, OFFICE.z0 - 0.02, [0.6, 0.6, 0.6, 0.6], 0.14);
  island(g, 21, -15, 52, 0.5, 3);
  // road centre dashes
  for (let x = -250; x < 56; x += 9) g.box(3.2, 0.03, 0.16, x, 0.015, ROAD_Z, P.line);
  for (const z of [ROAD_Z - 3.6, ROAD_Z + 3.6]) g.box(310, 0.03, 0.14, -97, 0.015, z, P.line);
  // parking bays east of the office
  for (let k = 0; k < 9; k++) g.box(0.12, 0.03, 5, 23 + k * 3, 0.175, -11.5, P.line);
  // yard masts
  for (const [x, z, ry] of [[-22, 30.5, Math.PI / 2], [-52, 30.5, Math.PI / 2], [-69.5, 12, 0]]) g.merge(kit.make.lamp(10), xf(x, 0, z, 0, ry, 0));
}

export function buildDepot({ kit, fleet, forest, people, cars }) {
  const group = new THREE.Group();
  const g = new Geo(), glow = new Geo();
  buildHall(g, kit.rect);
  buildOffice(g, glow);
  buildGrounds(g, kit);
  group.add(kit.mesh(g), kit.mesh(glow, { glow: true }));

  // ---- cutaway parts: unit boxes that retract (roof), drop (walls) or shrink (roof plant)
  const parts = [], H = HALL, n = 6, sw = (H.x1 - H.x0 - 0.4) / n;
  for (let k = 0; k < n; k++) {
    const xa = H.x1 - (k + 1) * sw, delay = k * 0.09;
    parts.push({ kind: 0, x: xa + sw / 2, w: sw + 0.02, delay, color: P.roof });
    parts.push({ kind: 1, x: xa + sw / 2, z: H.z0 + 0.2, w: sw + 0.02, d: 0.4, delay: delay + 0.05, color: P.clay });
  }
  parts.push({ kind: 1, x: H.x1 - 0.2, z: (H.z0 + OFFICE.z0) / 2, w: 0.4, d: OFFICE.z0 - H.z0, delay: 0, color: P.clay });
  const plant = [[-9, -17, 6.5, 0.9, 2.4, P.glass], [-21, -24, 1.9, 1, 1.5, P.clayHi], [-27, -14, 6.5, 0.9, 2.4, P.glass], [-36, -21, 1.9, 1, 1.5, P.clayHi],
    [-45, -15, 6.5, 0.9, 2.4, P.glass], [-55, -23, 1.9, 1, 1.5, P.clayHi], [-60, -13, 6.5, 0.9, 2.4, P.glass]];
  for (const [x, z, w, h, d, color] of plant) parts.push({ kind: 2, x, z, w, h, d, delay: Math.min(0.5, (-x / sw) * 0.09), color });
  const reveal = kit.instanced(new Geo().box(1, 1, 1, 0, 0, 0, '#ffffff').build(), parts.length, { color: true });
  const col = new THREE.Color();
  parts.forEach((p, i) => reveal.setColorAt(i, col.set(p.color)));
  reveal.frustumCulled = false;
  group.add(reveal);

  let lastCut = -1;
  function setCut(cut) {
    if (Math.abs(cut - lastCut) < 1e-4) return;
    lastCut = cut;
    const roofDepth = H.strip - 0.3 - (H.z0 + 0.4);
    parts.forEach((p, i) => {
      const r = smoothstep(p.delay, p.delay + 0.5, cut);
      if (p.kind === 0) {
        const dz = roofDepth * (1 - r);
        reveal.setMatrixAt(i, xf(p.x, H.roof + 0.15, H.strip - 0.3 - dz / 2, 0, 0, 0, p.w, r > 0.999 ? 0 : 0.3, dz));
      } else if (p.kind === 1) {
        const h = H.top + (H.floor + 0.4 - H.top) * r;
        reveal.setMatrixAt(i, xf(p.x, h / 2, p.z, 0, 0, 0, p.w, h, p.d));
      } else {
        const s = 1 - r;
        reveal.setMatrixAt(i, xf(p.x, H.roof + 0.3 + (p.h * s) / 2, p.z, 0, 0, 0, p.w * s, p.h * s, p.d * s));
      }
    });
    reveal.instanceMatrix.needsUpdate = true;
  }
  setCut(0);

  // ---- vehicles
  for (const i of [1, 8, 9, 11, 13]) fleet.addParked(doorX(i), DOCK.park, 0, 1);
  fleet.addParked(-33.5, 23.2, -1, 0.04, { bend: 0.1 });
  const out = (x, pts) => new Path([[x, 0, DOCK.park - kit.dims.trailer.axle], [x, 0, 12], [x, 0, 19], ...pts]);
  fleet.addShuttle(out(doorX(4), [[-19.6, 0, 25.5], [-14.5, 0, 31.5], [-5, 0, 35.3], [8, 0, 36.6]]), { period: 52, phase: 6, dwell: 9 });
  fleet.addShuttle(out(doorX(12), [[-56, 0, 25.5], [-62, 0, 31.5], [-72, 0, 35], [-86, 0, 36.6]]), { period: 61, phase: 30, dwell: 14 });

  // ---- planting, people, cars
  const T = (x, z, v = 0, s = 1) => forest.push({ x, y: 0.16, z, v, s });
  T(2.3, 4.6, 1, 0.95); T(1.9, 8.6, 0, 1); T(3.4, 19.4, 0, 1.05); T(3.2, 15.2, 3, 1); T(23, 14, 2, 0.95); T(27, 13.4, 3, 1.1);
  T(30.5, 7, 0, 1.1); T(34.5, 3.6, 3, 1.1); T(21.4, -2.4, 0, 1.1); T(23.4, -5.6, 3, 0.9); T(14, 22, 1, 1); T(38, 18, 1, 1.05); T(8.5, 24.5, 3, 0.9);
  T(4.6, 45.2, 0, 1.1); T(12.8, 49, 2, 0.95); T(18.8, 45.6, 1, 1.15); T(-8, 46, 2, 1); T(-21, 48.5, 0, 1); T(-36, 45.5, 1, 1.1);
  T(-52, 47.5, 0, 0.95); T(31, 46, 0, 1); T(44, 49, 2, 1); T(-70, 46, 2, 1); T(-90, 49, 0, 1.1); T(26, 51, 3, 1.2); T(-28, 52, 3, 1.1);
  const rnd = rng(42);
  for (let k = 0; k < 26; k++) T(-108 + rnd() * 32, -30 + rnd() * 52, k % 4, 0.85 + rnd() * 0.4);
  for (let k = 0; k < 40; k++) T(-86 + rnd() * 116, -75 + rnd() * 33, (k * 7) % 4, 0.85 + rnd() * 0.45);
  for (let k = 0; k < 30; k++) T(-250 + rnd() * 170, ROAD_Z + 7 + rnd() * 16, k % 4, 0.85 + rnd() * 0.4);
  for (const [x, z, ry] of [[-31, 11, 0.5], [-30.1, 11.5, 3.6], [10.6, 12.8, 1], [10.4, 7.3, 0], [-12.5, 22, 2], [-58, 16.5, 4], [26, 4, 2.4]]) people.push({ x, y: z > 3 && x > -1 ? 0.16 : 0, z, ry });
  for (const [x, z, ry] of [[24.5, -11.2, Math.PI / 2], [30.5, -11.4, -Math.PI / 2], [39.5, -11.1, Math.PI / 2], [6.5, -36.3, 0.05], [-22, -36.2, Math.PI]]) cars.push({ x, y: z > -30 ? 0.16 : 0, z, ry });

  return { group, setCut };
}
