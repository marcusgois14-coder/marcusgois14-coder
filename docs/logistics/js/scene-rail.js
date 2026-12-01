// Scene 5 — rail terminal: parallel tracks with container trains (one rolling through), a red
// rail-mounted gantry crane that shuttles a container between a truck and the stack, white stacks.
// Tracks run along world X; z offsets below are relative to the scene anchor.
import * as THREE from 'three';
import { PALETTE as P, SITES } from './config.js';
import { Geo, lerp, rng, smoothstep, xf } from './util.js';
import { island } from './scene-depot.js';
import { ISO, containerLite, loco, rmgFrame, rmgTrolley, wagon } from './prefabs.js';

const TRACKS = [-27, -20, -13, -6, 15.5];       // z of each track centre; the last one runs under the crane
const HALF = 440, WAGON = 20.4, LOOP = HALF * 2 - 40, TRAIN_SPEED = 3.6, FADE = 14;
const CRANE = { z0: 1, z1: 35.5, h: 24, a: 7.6, b: 27.2, top: 18.5, ya: 1.36, yb: ISO.h * 2 };
const CYCLE = 46;                               // seconds for one there-and-back of the crane
const TINTS = ['#ffffff', '#f4f5f6', '#e9ecef', '#dfe3e8', '#cfd4da'];

function sleeperTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e4e6ea'; ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#b3b8bf'; ctx.fillRect(10, 7, 12, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function buildRail({ kit, fleet, forest, people }) {
  const group = new THREE.Group(), g = new Geo(), { x: X, z: Z } = SITES.rail, rnd = rng(8), tint = new THREE.Color();

  // ---- track beds (sleepers are a repeating texture) and rails
  const bedGeo = new THREE.PlaneGeometry(HALF * 2, 3.5), uv = bedGeo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * (HALF * 2) / 1.25);
  bedGeo.rotateX(-Math.PI / 2);
  const beds = new THREE.InstancedMesh(bedGeo, new THREE.MeshLambertMaterial({ map: sleeperTexture() }), TRACKS.length);
  beds.receiveShadow = true;
  TRACKS.forEach((tz, i) => {
    kit.place(beds, i, X, 0.04, Z + tz);
    for (const s of [-0.76, 0.76]) g.box(HALF * 2, 0.2, 0.15, X, 0.14, Z + tz + s, '#9da3ab');
  });
  group.add(beds);
  for (const z of [CRANE.z0, CRANE.z1]) g.box(170, 0.12, 0.5, X, 0.06, Z + z, P.steelLight);      // crane rails
  g.slab(X - 150, 0, Z + 4.4, 300, 0.05, 0.3, P.line);                                             // truck lane edges
  g.slab(X - 150, 0, Z + 10.8, 300, 0.05, 0.3, P.line);

  // ---- rolling stock. lists: wagons [x, z], boxes {x, y, z, color}, red marked containers [x, y, z]
  const wag = [], boxes = [], reds = [], moving = { wag: [], boxes: [], reds: [], locos: [] };
  const consist = (out, x0, z, n, { locoAt = -1, redFrom = 99, empty = 0.25 } = {}) => {
    for (let k = 0; k < n; k++) {
      const x = x0 + k * WAGON;
      if (k === locoAt) { out.locos.push([x, z]); continue; }
      out.wag.push([x, z]);
      if (rnd() < empty) continue;
      if (k >= redFrom) out.reds.push([x, 1.25, z]);
      else out.boxes.push({ x, y: 1.25, z, ry: 0, color: TINTS[2 + Math.floor(rnd() * 3)] });
    }
  };
  const fixed = { wag, boxes, reds, locos: [] };
  consist(fixed, -300, TRACKS[1], 26, { empty: 0.4 });
  consist(fixed, 60, TRACKS[2], 14, { locoAt: 0, empty: 0.3 });
  consist(fixed, -270, TRACKS[2], 10, { empty: 0.35 });
  consist(fixed, 30, TRACKS[3], 14, { empty: 0.85 });
  consist(fixed, -290, TRACKS[3], 9, { empty: 0.5 });
  consist(fixed, -70, TRACKS[4], 9, { empty: 0.55 });
  consist(moving, 0, TRACKS[0], 15, { locoAt: 0, redFrom: 1, empty: 0.12 });

  // ---- stacks: under the crane, the big blocks beyond it, a pair in the foreground
  const block = (x, z, cols, rows, maxTier, fixedTiers) => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const tiers = fixedTiers ? fixedTiers[r] : Math.max(1, Math.round(maxTier * (0.45 + rnd() * 0.6)));
      for (let t = 0; t < tiers; t++) boxes.push({ x: x + (c - (cols - 1) / 2) * (ISO.len + 0.5), y: t * ISO.h, z: z + (r - (rows - 1) / 2) * (ISO.w + 0.3), ry: 0, color: TINTS[Math.floor(rnd() * 4)] });
    }
  };
  block(0, CRANE.b, 1, 3, 0, [3, 2, 3]);
  for (const x of [-92, -46, 46, 92]) block(x, CRANE.b, 3, 3, 3);
  for (let k = 0; k < 6; k++) block(-112 + k * 46, 52, 3, 6, 5.4);
  for (const x of [70, 116]) block(x, -42, 3, 3, 3.4);

  const liteGeo = containerLite().build(), wagonGeo = wagon().build(), locoGeo = loco(kit.rect).build();
  const redGeo = kit.make.container({ len: ISO.len, color: P.red, mark: true }).build();
  const set = (list, geo, fn) => {
    const m = kit.instanced(geo, Math.max(1, list.length), { color: !!list[0] && !!list[0].color });
    m.count = list.length;
    list.forEach((it, i) => fn(m, i, it));
    return m;
  };
  const at = (ox, oz) => ({
    wag: (m, i, [x, z]) => kit.place(m, i, ox + x, 0.06, oz + z),
    box: (m, i, b) => { kit.place(m, i, ox + b.x, b.y, oz + b.z, b.ry); m.setColorAt(i, tint.set(b.color)); },
    red: (m, i, [x, y, z]) => kit.place(m, i, ox + x, y, oz + z),
  });
  const world = at(X, Z), local = at(0, 0);
  group.add(set(wag, wagonGeo, world.wag), set(boxes, liteGeo, world.box), set(reds, redGeo, world.red));
  for (const [x, z] of fixed.locos) g.merge(loco(kit.rect), xf(X + x, 0.06, Z + z, 0, Math.PI, 0));
  // the rolling train: every car is an instance that loops along track 0 and shrinks away at the ends
  const cars = [];
  const roll = (list, geo, fn, y, ry = 0) => {
    const m = set(list, geo, fn);
    m.frustumCulled = false;
    list.forEach((it, i) => cars.push({ m, i, off: it.x !== undefined ? it.x : it[0], y, ry }));
    return m;
  };
  group.add(roll(moving.wag, wagonGeo, local.wag, 0.06), roll(moving.boxes, liteGeo, local.box, 1.25), roll(moving.reds, redGeo, local.red, 1.25), roll(moving.locos, locoGeo, local.wag, 0.06, Math.PI));

  // ---- gantry crane: static frame, travelling trolley, hoist ropes, spreader and the live container
  g.merge(rmgFrame(CRANE.z0, CRANE.z1, { h: CRANE.h }), xf(X, 0, Z));
  const trolley = kit.mesh(rmgTrolley(CRANE.h));
  const ropeGeo = new Geo();
  for (const sx of [1, -1]) for (const sz of [1, -1]) ropeGeo.box(0.14, 1, 0.14, sx * 4.6, -0.5, sz * 1.0, P.dark);
  const ropes = kit.mesh(ropeGeo, { cast: false });
  const spreader = kit.mesh(new Geo().box(ISO.len + 0.3, 0.45, 2.5, 0, 0.22, 0, P.warm).box(3, 0.5, 1.6, 0, 0.6, 0, P.steel));
  const cargo = new THREE.Mesh(redGeo, kit.mat.clay);
  cargo.castShadow = cargo.receiveShadow = true;
  cargo.matrixAutoUpdate = false;
  group.add(trolley, ropes, spreader, cargo);

  // truck waiting under the crane: tractor from the fleet, skeletal trailer built here
  const tx = X - 7.4, tz = Z + CRANE.a;
  fleet.addParked(tx, tz, -1, 0, { trailer: false });
  g.box(12.8, 0.3, 1.1, tx + 6.6, 1.12, tz, P.dark);
  for (const dx of [0.4, 6.4, 12.6]) g.box(0.3, 0.2, 2.4, tx + dx, 1.2, tz, P.dark);
  for (const dx of [9.2, 10.5, 11.8]) for (const s of [1, -1]) g.cyl(0.52, 0.6, tx + dx, 0.52, tz + s * 0.96, P.dark, 'z', 12);
  fleet.addParked(X + 58, Z + CRANE.a, -1, 0);
  fleet.addParked(X - 96, Z + CRANE.a + 0.3, -1, 0.02);

  // ---- trailer park on the way to the headquarters
  const yard = [];
  for (let k = 0; k < 16; k++) if (k !== 5 && k !== 11) yard.push([X + 12 + (k % 8) * 5.4, Z + 104 + Math.floor(k / 8) * 34, Math.floor(k / 8) ? -Math.PI / 2 : Math.PI / 2]);
  const trailers = kit.instanced(kit.geo.trailer, yard.length);
  yard.forEach(([x, z, ry], i) => kit.place(trailers, i, x, 0, z, ry));
  group.add(trailers);
  g.slab(X + 4, 0, Z + 96, 50, 0.05, 0.3, P.line); g.slab(X + 4, 0, Z + 145.7, 50, 0.05, 0.3, P.line);
  for (let k = 0; k < 9; k++) { g.slab(X + 9.3 + k * 5.4, 0, Z + 96, 0.25, 0.05, 14, P.line); g.slab(X + 9.3 + k * 5.4, 0, Z + 132, 0.25, 0.05, 14, P.line); }
  island(g, X + 62, Z + 92, X + 100, Z + 150, 9, 0.22, P.hill);
  for (let k = 0; k < 12; k++) forest.push({ x: X + 68 + rnd() * 26, y: 0.2, z: Z + 98 + rnd() * 46, v: k % 4, s: 1.3 + rnd() * 0.8 });
  for (let k = 0; k < 16; k++) g.box(0.3, 0.04, 3.4, X - 6, 0.03, Z + 70 + k * 9, P.line);

  // ---- surroundings: lamp masts, verge with trees, people
  const mast = kit.make.lamp(13);
  for (let k = 0; k < 5; k++) g.merge(mast, xf(X - 130 + k * 72, 0, Z - 38, 0, -Math.PI / 2, 0));
  island(g, X - 260, Z - 82, X + 300, Z - 58, 11, 0.22, P.hill);
  for (let k = 0; k < 22; k++) forest.push({ x: X + 30 + rnd() * 250, y: 0.2, z: Z - 78 + rnd() * 16, v: k % 4, s: 1.1 + rnd() * 0.6 });
  for (const [dx, dz, ry] of [[-14, 5, 1], [9, 11, 4], [22, 3, 2], [-40, 9.6, 0], [60, -34, 3], [-70, -34, 5], [10, 38.5, 2]]) people.push({ x: X + dx, z: Z + dz, ry });

  group.add(kit.mesh(g));
  const bump = (q) => smoothstep(0.12, 0.44, q) - smoothstep(0.58, 0.9, q);

  function update(t) {
    const head = t * TRAIN_SPEED + 420;
    for (let n = 0; n < cars.length; n++) {
      const c = cars[n], d = (((head - c.off) % LOOP) + LOOP) % LOOP;
      kit.place(c.m, c.i, X + HALF - 20 - d, c.y, Z + TRACKS[0], c.ry, smoothstep(0, FADE, d) * (1 - smoothstep(LOOP - FADE, LOOP, d)));
      c.m.instanceMatrix.needsUpdate = true;
    }
    const p = ((t / CYCLE) % 1) * 4, k = Math.floor(p), q = p - k, carry = k % 2 === 1, atB = k === 1 || k === 2;
    const s = k === 0 ? 0 : k === 2 ? 1 : k === 1 ? smoothstep(0, 0.36, q) : 1 - smoothstep(0, 0.36, q);
    const drop = carry ? smoothstep(0.4, 0.7, q) - smoothstep(0.8, 1, q) : bump(q);
    const held = carry ? q < 0.75 : q > 0.5;
    const z = Z + lerp(CRANE.a, CRANE.b, s), down = (atB ? CRANE.yb : CRANE.ya) + ISO.h;
    const y = lerp(CRANE.top, down, drop);
    trolley.matrix.copy(xf(X, 0, z));
    spreader.matrix.copy(xf(X, y, z));
    ropes.matrix.copy(xf(X, CRANE.h + 2.3, z, 0, 0, 0, 1, CRANE.h + 1.3 - y, 1));
    const rest = (k === 1 && !held) || k === 2 ? 1 : (k === 3 && !held) || k === 0 ? 0 : -1;
    if (held) cargo.matrix.copy(xf(X, y - ISO.h, z));
    else cargo.matrix.copy(xf(X, rest ? CRANE.yb : CRANE.ya, Z + (rest ? CRANE.b : CRANE.a)));
    trolley.matrixWorldNeedsUpdate = spreader.matrixWorldNeedsUpdate = ropes.matrixWorldNeedsUpdate = cargo.matrixWorldNeedsUpdate = true;
  }
  return { group, update };
}
