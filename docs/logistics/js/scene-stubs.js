// Scenes 4-6 — PLACEHOLDER MASSING for the port/airport, rail terminal and headquarters.
// Each builder returns { group, update(time, u) } and sits on its anchor from config.SITES, so the
// rail, tabs, hotspots and scroll already work end to end. Replace a builder with a full scene module
// (same signature, same anchor) without touching anything else.
import * as THREE from 'three';
import { PALETTE as P, SITES } from './config.js';
import { Geo, rng } from './util.js';
import { island } from './scene-depot.js';

const noop = () => {};

export function buildPort({ kit, forest }) {
  const group = new THREE.Group(), g = new Geo(), { x: X, z: Z } = SITES.port, rnd = rng(31);
  // harbour basin (south of the quay line), quay, ship, three gantries
  g.slab(X - 300, 0.02, Z - 420, 620, 0.06, 400, P.water);
  g.slab(X - 80, 0, Z - 26, 210, 2.2, 46, P.clayHi);
  g.rbox(118, 9, 19, 2.5, X + 20, 4.2, Z - 38, P.red);
  g.slab(X + 54, 8.6, Z - 45, 16, 9, 14, P.clayHi);
  for (let k = 0; k < 8; k++) g.slab(X - 34 + k * 10.6, 8.6, Z - 46, 9.6, 2.6 * (1 + (k % 3)), 16, k % 2 ? P.clay : P.clayLo);
  for (const cx of [X - 28, X + 12, X + 52]) {
    for (const sx of [-9, 9]) for (const sz of [-14, 2]) g.box(1.6, 30, 1.6, cx + sx, 17.2, Z + sz, P.clayHi);
    g.box(21, 2.2, 3, cx, 32, Z + 2, P.clayHi); g.box(21, 2.2, 3, cx, 32, Z - 14, P.clayHi);
    g.box(3.4, 2.6, 62, cx, 34, Z - 24, P.clayHi);
  }
  for (let k = 0; k < 46; k++) { // container stacks behind the cranes
    const sx = X - 70 + (k % 12) * 15, sz = Z + 26 + Math.floor(k / 12) * 9, n = 1 + Math.floor(rnd() * 3);
    g.slab(sx, 0, sz, 12.2, 2.6 * n, 2.44 * 2, rnd() > 0.85 ? P.red : P.clay);
  }
  // customs yard and airport apron further inland
  g.decal(46, 11.5, kit.rect.customs, X + 110, 0.06, Z + 88, 0, -Math.PI / 2);
  g.slab(X - 150, 0, Z + 150, 90, 16, 46, P.clayHi);
  g.slab(X - 40, 0, Z + 168, 70, 9, 30, P.clayLo);
  for (const [px, pz] of [[X - 70, Z + 96], [X - 20, Z + 110], [X + 30, Z + 124]]) {
    g.rbox(34, 3.8, 3.8, 1.6, px, 3.4, pz, P.red, 0.5);
    g.rbox(4.4, 0.5, 32, 0.2, px, 3.2, pz, P.red, 0.5);
  }
  for (let k = 0; k < 14; k++) forest.push({ x: X + 150 + rnd() * 70, y: 0, z: Z + 40 + rnd() * 130, v: k % 4, s: 1.6 + rnd() });
  group.add(kit.mesh(g));
  return { group, update: noop };
}

export function buildRail({ kit }) {
  const group = new THREE.Group(), g = new Geo(), { x: X, z: Z } = SITES.rail, rnd = rng(8);
  const ry = Math.PI * 0.25, m = new THREE.Matrix4().makeTranslation(X, 0, Z).multiply(new THREE.Matrix4().makeRotationY(ry)), part = new Geo();
  for (let t = 0; t < 5; t++) { // tracks with wagons
    const tz = -24 + t * 11;
    part.box(330, 0.3, 3.2, 0, 0.15, tz, P.clayLo);
    for (const s of [-0.75, 0.75]) part.box(330, 0.16, 0.14, 0, 0.38, tz + s, P.steel);
    if (t === 2) continue;
    for (let k = 0; k < 12; k++) {
      const wx = -150 + k * 21 + t * 6;
      part.box(19, 0.7, 2.8, wx, 1.1, tz, P.steel);
      if (rnd() > 0.25) part.box(12.2, 2.6, 2.44, wx, 2.75, tz, rnd() > 0.7 ? P.red : P.clayLo);
    }
  }
  for (const sx of [-16, 16]) for (const sz of [-34, 34]) part.box(2.4, 26, 2.4, sx, 13, sz, P.red); // gantry
  for (const sx of [-16, 16]) part.box(3, 3, 82, sx, 27.5, 0, P.red);
  part.box(36, 2.4, 4, 0, 27.5, -6, P.red);
  for (let k = 0; k < 30; k++) part.slab(40 + (k % 6) * 13, 0, 36 + Math.floor(k / 6) * 6, 12.2, 2.6 * (1 + Math.floor(rnd() * 4)), 4.9, P.clay);
  g.merge(part, m);
  group.add(kit.mesh(g));
  return { group, update: noop };
}

export function buildHQ({ kit, forest, cars }) {
  const group = new THREE.Group(), g = new Geo(), glow = new Geo(), { x: X, z: Z } = SITES.hq, rnd = rng(19);
  const block = (cx, cz, w, d, h) => {
    g.slab(cx - w / 2, 0, cz - d / 2, w, h, d, P.glass);
    g.slab(cx - w / 2 - 0.4, h, cz - d / 2 - 0.4, w + 0.8, 1.4, d + 0.8, P.red);
    for (let y = 2.4; y < h - 1; y += 3.4) for (let k = 0; k < 9; k++) {
      if (rnd() > 0.5) glow.box(w / 10, 2.2, 0.1, cx - w / 2 + (k + 0.6) * (w / 9.2), y, cz + d / 2 + 0.06, P.warm);
      if (rnd() > 0.5) glow.box(0.1, 2.2, d / 10, cx - w / 2 - 0.06, y, cz - d / 2 + (k + 0.6) * (d / 9.2), P.warm);
    }
  };
  block(X + 8, Z, 34, 30, 46); block(X - 40, Z + 6, 34, 30, 28); block(X - 82, Z - 8, 30, 24, 17);
  g.slab(X + 25, 0, Z - 15, 13, 56, 14, P.red);
  g.decal(12, 4.8, kit.rect.markTall, X + 31.5, 46, Z - 0.9, 0);
  g.cyl(0.5, 16, X + 4, 55, Z - 4, P.dark, 'y', 6);
  island(g, X - 62, Z + 34, X - 4, Z + 78, 5, 0.3, '#dff3e6');
  for (let k = 0; k < 26; k++) forest.push({ x: X - 58 + rnd() * 50, y: 0.3, z: Z + 38 + rnd() * 36, v: k % 3, s: 1.3 + rnd() * 0.6 });
  for (let k = 0; k < 6; k++) cars.push({ x: X + 10 + k * 4.2, y: 0, z: Z + 30, ry: Math.PI / 2 });
  group.add(kit.mesh(g), kit.mesh(glow, { glow: true }));
  return { group, update: noop };
}
