// Builds the static store: carpet, ceiling grid with light panels and vents, shelving runs, genre
// bands with posters, hanging signs, the concrete break, the cross-aisle alcove and the back wall.

import * as THREE from 'three';
import { CFG, ZONES, RUNS, lightS, makeRng } from './config.js';
import { Geo, rgb } from './geo.js';
import { storeMaterial, emissiveMaterial } from './materials.js';
import { pegboardTexture, carpetTexture, ceilingTexture, concreteTexture, CARPET_SIZE, CONCRETE_SIZE } from './textures.js';
import { buildRun, wallX, wallS, sideBox } from './shelving.js';
import { SIDE_LIGHTS } from './light.js';
import { GENRE_SIGN_ASPECT } from './signs.js';
import { POSTER_ASPECT } from './atlas.js';

const FRAME = '#151516';

function floorQuad(geo, x0, x1, s0, s1) {
  const u = CARPET_SIZE;
  geo.quad([x0, 0, -s0], [x1, 0, -s0], [x1, 0, -s1], [x0, 0, -s1], '#ffffff', [x0 / u, s0 / u, x1 / u, s1 / u]);
}

function ceilQuad(geo, x0, x1, s0, s1) {
  const t = CFG.tile, y = CFG.ceilY;
  geo.quad([x0, y, -s1], [x1, y, -s1], [x1, y, -s0], [x0, y, -s0], '#ffffff', [x0 / t, s1 / t, x1 / t, s0 / t]);
}

// A sign quad on a side wall/band, with a thin dark backing frame.
function wallSign(geos, side, xAbs, sC, yC, w, h, rect, frame = 0.012) {
  const x = side * (xAbs - 0.014), face = -side;
  wallX(geos.signs, x, face, sC - w / 2, sC + w / 2, yC - h / 2, yC + h / 2, '#ffffff', rect);
  if (frame) sideBox(geos.flat, side, xAbs - 0.012, xAbs, yC - h / 2 - frame, yC + h / 2 + frame, sC - w / 2 - frame, sC + w / 2 + frame, { front: FRAME, top: FRAME, bottom: FRAME, s0: FRAME });
}

function concreteBox(geo, x0, x1, s0, s1, y1, faces) {
  const c = CONCRETE_SIZE, col = '#ffffff';
  if (faces.includes('px')) wallX(geo, x1, 1, s0, s1, 0, y1, col, [s0 / c, 0, s1 / c, y1 / c]);
  if (faces.includes('nx')) wallX(geo, x0, -1, s0, s1, 0, y1, col, [s1 / c, 0, s0 / c, y1 / c]);
  if (faces.includes('pz')) wallS(geo, s0, 1, x0, x1, 0, y1, col, [x0 / c + 0.37, 0, x1 / c + 0.37, y1 / c]);
}

function bandDecor(run, segments, geos, signRect, posters, rng) {
  const side = run.side, yC = (CFG.trimTop + CFG.ceilY) / 2;
  const ph = 0.6, pw = ph * POSTER_ASPECT, tw = 1.56, th = tw / GENRE_SIGN_ASPECT;
  for (const seg of segments) {
    if (!seg.section) continue;
    const zone = ZONES.find((z) => (side < 0 ? z.left : z.right) === seg.section);
    const first = zone === ZONES[0];
    // genre title board: at the start of the section (mid-band for the first one, which starts behind the camera)
    const titleS = first ? 5.1 : zone.s0 + 0.35 + tw / 2;
    const hasTitle = titleS - tw / 2 > seg.s0 && titleS + tw / 2 < seg.s1;
    if (hasTitle) wallSign(geos, side, CFG.bandX, titleS, yC, tw, th, signRect[seg.section], 0.02);
    const rects = posters.bySection[seg.section];
    let k = rng.int(0, 2);
    for (let s = seg.s0 + 0.42; s < seg.s1 - 0.36; s += 0.68) {
      if (hasTitle && Math.abs(s - titleS) < tw / 2 + pw / 2 + 0.08) continue;
      if (seg.noPoster && Math.abs(s - seg.noPoster) < 0.55) continue;
      const x = side * (CFG.bandX - 0.012);
      wallX(geos.posters, x, -side, s - pw / 2, s + pw / 2, yC - ph / 2, yC + ph / 2, '#ffffff', rects[k++ % rects.length]);
    }
  }
}

export function buildStore({ signs, posters, aniso }) {
  const D = 0.62;   // tessellation step for the baked vertex lighting
  const geos = { flat: new Geo(D), peg: new Geo(D), concrete: new Geo(D), carpet: new Geo(D), ceiling: new Geo(0.25), signs: new Geo(D), posters: new Geo(D), lights: new Geo(), vents: new Geo() };
  const R = signs.rect, rng = makeRng(404);
  const { alcove: A, breakR: BR } = CFG;

  // ---- floor & ceiling ----
  floorQuad(geos.carpet, -CFG.pegX, CFG.pegX, CFG.roomStart, CFG.roomEnd);
  floorQuad(geos.carpet, -A.backX, -CFG.pegX, A.s0, A.s1);
  ceilQuad(geos.ceiling, -CFG.bandX, CFG.bandX, CFG.roomStart, CFG.roomEnd);
  ceilQuad(geos.ceiling, -CFG.bandX - 1.5, -CFG.bandX, A.s0, A.s1 + 0.5);
  ceilQuad(geos.ceiling, CFG.bandX, CFG.bandX + 0.75, BR.endcap1, BR.pillar1);

  // ---- light panels + vents ----
  const panelCol = rgb([8.5, 8.1, 7.2]);
  const panels = [];
  for (let k = 0; k < CFG.lightCount; k++) panels.push([0, lightS(k), k]);
  for (const [x, s] of SIDE_LIGHTS) panels.push([x, s, 1]);
  for (const [cx, s, k] of panels) {
    const y = CFG.ceilY - 0.006, hw = CFG.tile, hl = CFG.tile;
    geos.lights.quad([cx - hw, y, -(s + hl)], [cx + hw, y, -(s + hl)], [cx + hw, y, -(s - hl)], [cx - hw, y, -(s - hl)], panelCol, [0, 0, 1, 1], k);
    // dark diffuser frame + centre bar
    for (const [x0, x1, s0, s1] of [[-hw - 0.02, -hw + 0.012, s - hl, s + hl], [hw - 0.012, hw + 0.02, s - hl, s + hl], [-hw, hw, s - hl - 0.02, s - hl + 0.012], [-hw, hw, s + hl - 0.012, s + hl + 0.02], [-0.008, 0.008, s - hl, s + hl]]) {
      geos.flat.quad([cx + x0, y - 0.004, -s1], [cx + x1, y - 0.004, -s1], [cx + x1, y - 0.004, -s0], [cx + x0, y - 0.004, -s0], '#2a2926');
    }
  }
  for (const s of CFG.vents) {
    const y = CFG.ceilY - 0.008, hx = CFG.tile - 0.02, hs = CFG.tile / 2 - 0.02;
    geos.vents.quad([-hx, y, -(s + hs)], [hx, y, -(s + hs)], [hx, y, -(s - hs)], [-hx, y, -(s - hs)], rgb([1.5, 1.5, 1.5]), R.vent, 1);
  }

  // ---- shelving runs with their bands ----
  for (const run of RUNS) {
    const segments = buildRun(run, geos);
    if (run.kind === 'main') {
      if (run.side < 0 && run.s1 === A.s0) segments[segments.length - 1].noPoster = A.s0 - 0.55;
      bandDecor(run, segments, geos, R, posters, rng);
    }
    // shelf talkers poking up above the lips
    for (let s = run.s0 + rng.range(0.6, 2.4); s < run.s1 - 0.3; s += rng.range(1.6, 4.2)) {
      const lvl = rng.int(0, 2), name = rng.pick(['talkNew', 'talkStaff', 'talkDeal']);
      const x = run.side * (run.pegX - CFG.shelfDepth[lvl] - 0.016), y = CFG.shelfY[lvl] + 0.03;
      wallX(geos.signs, x, -run.side, s - 0.04, s + 0.04, y, y + 0.08, '#ffffff', R[name]);
    }
  }
  // a few posters over the recessed unit in the cross-aisle
  {
    const yC = (CFG.trimTop + CFG.ceilY) / 2, ph = 0.6, pw = ph * POSTER_ASPECT, x = -(A.backX - 0.175 - 0.012);
    ['scifi', 'new', 'horror'].forEach((id, i) => {
      const s = A.s0 + 0.55 + i * 0.76;
      wallX(geos.posters, x, 1, s - pw / 2, s + pw / 2, yC - ph / 2, yC + ph / 2, '#ffffff', posters.bySection[id][i % posters.bySection[id].length]);
    });
  }
  // membership sign on the comedy band, just before the cross-aisle
  wallSign(geos, -1, CFG.bandX, A.s0 - 0.55, 2.5, 0.78, 0.23, R.member, 0.012);
  // staff picks header on the black endcap unit
  wallSign(geos, 1, CFG.bandX, (BR.endcap0 + BR.endcap1) / 2 + 0.03, 2.48, 0.86, 0.253, R.staff, 0);

  // ---- hanging genre signs at each section change ----
  for (const zone of ZONES.slice(1)) {
    const s = zone.s0 - 0.15, w = 0.98, h = w / GENRE_SIGN_ASPECT, y0 = 2.16;
    for (const [id, cx] of [[zone.left, -0.52], [zone.right, 0.52]]) {
      wallS(geos.signs, s, 1, cx - w / 2, cx + w / 2, y0, y0 + h, [1.7, 1.7, 1.7], R[id]);
      geos.flat.box(cx - w / 2 - 0.012, y0 - 0.012, -s - 0.03, cx + w / 2 + 0.012, y0 + h + 0.012, -s - 0.008, { pz: FRAME, px: FRAME, nx: FRAME, ny: FRAME, py: FRAME });
      for (const wx of [cx - w * 0.38, cx + w * 0.38]) geos.flat.box(wx - 0.003, y0 + h, -s - 0.018, wx + 0.003, CFG.ceilY, -s - 0.012, { pz: '#77766f', px: '#77766f', nx: '#77766f' });
    }
  }

  // ---- right-hand break: concrete wall, pillar, signs, leaning board ----
  const wallXr = 1.02;
  concreteBox(geos.concrete, wallXr, CFG.pegX + 0.6, BR.endcap1, BR.wall1, CFG.ceilY, ['nx', 'pz']);
  concreteBox(geos.concrete, 0.80, 1.40, BR.wall1, BR.pillar1, CFG.ceilY, ['nx', 'pz']);
  wallSign(geos, 1, wallXr, BR.endcap1 + 0.95, 2.34, 0.56, 0.2, R.nights, 0.008);
  wallSign(geos, 1, wallXr, BR.endcap1 + 0.5, 1.58, 0.42, 0.27, R.rewind, 0.01);
  {
    // promo board leaning against the wall beside the pillar
    const s0 = BR.wall1 - 0.72, s1 = BR.wall1 - 0.1, xb = wallXr - 0.2, xt = wallXr - 0.012, top = 0.9;
    geos.signs.quad([xb, 0.005, -s1], [xb, 0.005, -s0], [xt, top, -s0], [xt, top, -s1], '#ffffff', R.board);
    geos.flat.quad([xb, 0.005, -s0], [xt + 0.01, 0.005, -s0], [xt + 0.01, top, -s0], [xt, top, -s0], '#d9d8d0');
  }

  // ---- cross-aisle alcove on the left ----
  const cs = CONCRETE_SIZE, dim = '#ffffff';
  wallS(geos.concrete, A.s1, 1, -A.backX - 0.1, -1.42, 0, CFG.ceilY, dim, [0, 0, (A.backX - 1.42) / cs, CFG.ceilY / cs]);
  wallX(geos.concrete, -A.backX - 0.02, 1, A.s0, A.s1, 0, CFG.ceilY, dim, [0, 0, (A.s1 - A.s0) / cs, CFG.ceilY / cs]);
  concreteBox(geos.concrete, -1.42, -0.86, A.s1, A.s1 + A.pillar, CFG.ceilY, ['px', 'pz']);
  {
    // the far wall of the cross-aisle faces the walker: framed one-sheets under the shop's sign
    const ph = 0.72, pw = ph * POSTER_ASPECT, xC = -(A.backX + 1.42) / 2 + 0.04, yC = 1.42, z = -A.s1;
    [['action', -1], ['comedy', 1]].forEach(([id, k]) => {
      const x0 = xC + k * 0.29 - pw / 2, f = 0.022;
      geos.flat.box(x0 - f, yC - ph / 2 - f, z, x0 + pw + f, yC + ph / 2 + f, z + 0.014, { pz: FRAME, px: FRAME, nx: FRAME, py: FRAME, ny: FRAME });
      wallS(geos.posters, A.s1 - 0.0145, 1, x0, x0 + pw, yC - ph / 2, yC + ph / 2, '#ffffff', posters.bySection[id][k > 0 ? 2 : 1]);
    });
    wallS(geos.signs, A.s1 - 0.004, 1, xC - 0.42, xC + 0.42, 2.06, 2.39, '#ffffff', R.brand);
  }

  // ---- back wall with the returns counter ----
  const E = CFG.roomEnd, wall = '#5d7178', wallSide = '#4a5a60';
  wallS(geos.flat, E, 1, -1.36, 1.36, 0, CFG.ceilY, wall);
  wallX(geos.flat, -1.34, 1, CFG.shelfEnd, E, 0, CFG.ceilY, wallSide);
  wallX(geos.flat, 1.34, -1, CFG.shelfEnd, E, 0, CFG.ceilY, wallSide);
  geos.flat.box(-0.98, 0, -(E - 0.25), 0.98, 1.02, -(E - 0.8), { pz: '#3d2c22', px: '#33251c', nx: '#33251c' });
  geos.flat.box(-1.02, 1.02, -(E - 0.22), 1.02, 1.06, -(E - 0.84), { pz: '#b9b2a0', py: '#cfc8b5', px: '#b9b2a0', nx: '#b9b2a0' });
  wallS(geos.flat, E - 0.805, 1, -0.3, 0.3, 0.66, 0.74, '#050505');
  wallS(geos.signs, E - 0.806, 1, -0.24, 0.24, 0.76, 0.92, '#ffffff', R.slot);
  wallS(geos.signs, E - 0.012, 1, -0.8, 0.8, 2.22, 2.62, '#ffffff', R.returns);
  wallS(geos.signs, E - 0.012, 1, -0.56, 0.56, 1.4, 1.84, '#ffffff', R.brand);
  wallS(geos.signs, E - 0.012, 1, 0.74, 1.16, 1.5, 1.77, '#ffffff', R.rewind);

  // ---- meshes ----
  const group = new THREE.Group();
  const add = (geo, material, extra) => {
    if (!geo.i.length) return null;
    const mesh = new THREE.Mesh(geo.build(extra), material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
  };
  // bake(bounce, glow): store lighting goes into the vertex colours
  add(geos.flat.bake(0.5), storeMaterial());
  add(geos.peg.bake(0.5), storeMaterial({ map: pegboardTexture(aniso) }));
  add(geos.concrete.bake(0.5), storeMaterial({ map: concreteTexture(aniso) }));
  add(geos.carpet.bake(0.2), storeMaterial({ map: carpetTexture(aniso) }));
  add(geos.ceiling.bake(1.45), storeMaterial({ map: ceilingTexture(aniso) }));
  add(geos.signs.bake(0.6, 0.2), storeMaterial({ map: signs.texture, cutout: true }));
  add(geos.posters.bake(0.6, 0.03), storeMaterial({ map: posters.texture }));
  add(geos.lights, emissiveMaterial({ fogScale: 0.62 }), 'aLight');
  add(geos.vents, emissiveMaterial({ map: signs.texture, fogScale: 0.8 }), 'aLight');

  return group;
}
