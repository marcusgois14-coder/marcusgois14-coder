// Shelving runs: pegboard backing, four shelves with pale lips and price tags, dark uprights and
// brackets, kick base, end panels, black fascia and the coloured genre band above.

import { CFG, ZONES, makeRng } from './config.js';
import { sectionById } from './catalog.js';
import { PEG_W, PEG_H, CONCRETE_SIZE } from './textures.js';

const COL = {
  shelfTop: '#a8a79e', shelfBack: '#4f4e49', shelfEdge: '#121213', shelfUnder: '#1b1b1c', lip: '#cfcec4',
  upright: '#1a1a1b', base: '#141415', fascia: '#0e0e10', trim: '#d9d7cc', endPanel: '#a09f97',
};

const TAGS = ['#eeede6', '#eeede6', '#eeede6', '#eeede6', '#eeede6', '#dfe36a', '#9fd65a', '#e8504a'];

// Quad on a plane of constant x, facing nrm (+1 => +x). u runs left-to-right as seen from the front.
export function wallX(geo, x, nrm, sA, sB, yA, yB, col, uv = [0, 0, 1, 1]) {
  const zA = -sA, zB = -sB;
  if (nrm > 0) geo.quad([x, yA, zA], [x, yA, zB], [x, yB, zB], [x, yB, zA], col, uv);
  else geo.quad([x, yA, zB], [x, yA, zA], [x, yB, zA], [x, yB, zB], col, uv);
}

// Quad on a plane of constant s, facing nrm in z (+1 => toward the entrance / +z).
export function wallS(geo, s, nrm, xA, xB, yA, yB, col, uv = [0, 0, 1, 1]) {
  const z = -s;
  if (nrm > 0) geo.quad([xA, yA, z], [xB, yA, z], [xB, yB, z], [xA, yB, z], col, uv);
  else geo.quad([xB, yA, z], [xA, yA, z], [xA, yB, z], [xB, yB, z], col, uv);
}

// Box given in aisle terms: |x| range on one side, y range, s range.
export function sideBox(geo, side, xNear, xFar, y0, y1, s0, s1, faces) {
  const xa = side * xNear, xb = side * xFar;
  const f = (typeof faces === 'string') ? faces : {
    // 'front' faces the aisle, 'back' faces away from it
    [side < 0 ? 'px' : 'nx']: faces.front, [side < 0 ? 'nx' : 'px']: faces.back,
    py: faces.top, ny: faces.bottom, pz: faces.s0,      // faces looking away from the entrance are never built
  };
  geo.box(Math.min(xa, xb), y0, -s1, Math.max(xa, xb), y1, -s0, f);
}

function bandSegments(run) {
  if (run.kind !== 'main') return [{ s0: run.s0, s1: run.s1, color: run.kind === 'endcap' ? '#0f0f11' : '#c9b47f' }];
  const out = [];
  for (const z of ZONES) {
    const a = Math.max(run.s0, z.s0), b = Math.min(run.s1, z.s1);
    if (b > a) out.push({ s0: a, s1: b, color: sectionById(run.side < 0 ? z.left : z.right).band, section: run.side < 0 ? z.left : z.right });
  }
  return out;
}

export function buildRun(run, geos) {
  const { flat, peg, concrete } = geos;
  const side = run.side, face = -side;                 // face = direction the unit looks (toward the aisle)
  const P = run.pegX, rng = makeRng(Math.round(run.s0 * 100) + (side > 0 ? 7 : 3));
  const xPeg = side * P;
  const baseY = 0.13;

  // pegboard
  const uv = side < 0
    ? [run.s0 / PEG_W, baseY / PEG_H, run.s1 / PEG_W, CFG.unitTop / PEG_H]
    : [run.s1 / PEG_W, baseY / PEG_H, run.s0 / PEG_W, CFG.unitTop / PEG_H];
  wallX(peg, xPeg, face, run.s0, run.s1, baseY, CFG.unitTop, '#ffffff', uv);

  // shelves, lips, tags
  CFG.shelfY.forEach((y, lvl) => {
    const d = CFG.shelfDepth[lvl], front = P - d;
    sideBox(flat, side, front, P, y - CFG.shelfThick, y, run.s0, run.s1, { bottom: COL.shelfUnder });
    // shelf top: pale laminate that falls into shadow toward the pegboard
    const xf = side * front, xb = side * P, z0 = -run.s0, z1 = -run.s1, lit = COL.shelfTop, dim = COL.shelfBack;
    if (side < 0) flat.quad([xb, y, z0], [xf, y, z0], [xf, y, z1], [xb, y, z1], [dim, lit, lit, dim]);
    else flat.quad([xf, y, z0], [xb, y, z0], [xb, y, z1], [xf, y, z1], [lit, dim, dim, lit]);
    sideBox(flat, side, front - 0.012, front, y - 0.05, y + 0.004, run.s0, run.s1, { front: COL.shelfEdge, top: COL.shelfEdge, bottom: COL.shelfEdge });
    sideBox(flat, side, front - 0.012, front - 0.008, y + 0.004, y + 0.034, run.s0, run.s1, { front: COL.lip, back: COL.lip, top: COL.lip });
    for (let s = run.s0 + rng.range(0.1, 0.5); s < run.s1 - 0.1; s += rng.range(0.3, 0.95)) {
      const w = rng.range(0.03, 0.05);
      wallX(flat, side * (front - 0.0135), face, s, s + w, y - 0.04, y - 0.012, rng.pick(TAGS));
    }
  });

  // uprights and shelf brackets
  const step = 1.22;
  for (let s = run.s0 + 0.02; s < run.s1 - 0.05; s += step) {
    sideBox(flat, side, P - 0.02, P, baseY, CFG.unitTop, s, s + 0.036, { front: COL.upright, s0: COL.upright });
    CFG.shelfY.forEach((y, lvl) => {
      sideBox(flat, side, P - CFG.shelfDepth[lvl] * 0.82, P - 0.02, y - CFG.shelfThick - 0.05, y - CFG.shelfThick, s + 0.008, s + 0.028, { bottom: COL.upright, s0: COL.upright });
    });
  }

  // kick base
  sideBox(flat, side, P - CFG.shelfDepth[0] + 0.05, P, 0, baseY, run.s0, run.s1, { front: COL.base, top: COL.base });
  sideBox(flat, side, P - 0.03, P, baseY, CFG.shelfY[0] - CFG.shelfThick, run.s0, run.s1, { front: COL.base });

  // End panels (concrete-grey laminate). Only faces that look toward the entrance can ever be seen:
  // the outside of the panel at the start of a run and the inside of the panel at its far end.
  const cs = CONCRETE_SIZE;
  for (const s of [run.s0, run.s1 - 0.03]) {
    if (s <= CFG.roomStart + 0.01) continue;
    const xa = side * (P - CFG.shelfDepth[0] - 0.02), xb = side * (P + 0.04);
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), dark = run.kind === 'endcap';
    if (dark) wallS(flat, s, 1, x0, x1, 0, CFG.unitTop, '#161617');
    else wallS(concrete, s, 1, x0, x1, 0, CFG.unitTop, COL.endPanel, [x0 / cs, 0, x1 / cs, CFG.unitTop / cs]);
    // thin edge so the panel has thickness when seen from the aisle
    wallX(flat, side * (P - CFG.shelfDepth[0] - 0.02), face, s, s + 0.03, 0, CFG.unitTop, dark ? '#161617' : '#8a8982');
  }

  // fascia, trim and coloured band
  const B = run.kind === 'alcove' ? P - 0.175 : CFG.bandX, xBand = side * B;
  sideBox(flat, side, B, P, CFG.unitTop, CFG.fasciaTop, run.s0, run.s1, { front: COL.fascia, bottom: COL.fascia, s0: COL.fascia });
  sideBox(flat, side, B - 0.006, B, CFG.fasciaTop, CFG.trimTop, run.s0, run.s1, { front: COL.trim, bottom: COL.trim, top: COL.trim, s0: COL.trim });
  const segments = bandSegments(run);
  for (const seg of segments) wallX(flat, xBand, face, seg.s0, seg.s1, CFG.trimTop, CFG.ceilY, seg.color);
  if (run.s0 > CFG.roomStart + 0.01) {
    // the band returns around the corner at the start of a run
    wallS(flat, run.s0, 1, Math.min(xBand, side * (P + 0.04)), Math.max(xBand, side * (P + 0.04)), CFG.trimTop, CFG.ceilY, segments[0].color);
  }
  return segments;
}
