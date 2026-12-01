// Store dimensions (metres) and layout. `s` is distance walked along the aisle; world z = -s.
// Left side of the aisle is x < 0, right side is x > 0.

export const CFG = {
  eye: 1.36,
  ceilY: 2.82,
  pegX: 1.30,          // |x| of the pegboard planes
  bandX: 1.125,        // |x| of the coloured header band faces
  shelfY: [0.30, 0.76, 1.22, 1.68],
  shelfDepth: [0.36, 0.30, 0.26, 0.23],   // bottom shelf is the deepest
  shelfThick: 0.024,
  unitTop: 2.02,       // underside of the black fascia
  fasciaTop: 2.12,
  trimTop: 2.145,      // pale trim strip, band starts above it
  roomStart: -1.2,
  shelfEnd: 41.0,      // shelving stops here, leaving room for the returns counter
  roomEnd: 43.0,       // back wall
  walkMin: 0,
  walkMax: 40.2,
  tile: 0.5,           // ceiling tile edge; light panels are 2 x 2 tiles
  lightS0: 3.0,        // first panel; one every lightStep down the centre line
  lightStep: 3.0,
  lightCount: 14,
  vents: [10.75, 28.75],
  tape: { w: 0.126, h: 0.226, d: 0.0315 },   // a VHS slipcase, ~1.2x life size so covers read from the aisle
  // cross-aisle alcove on the left, concrete break on the right
  alcove: { s0: 14.0, s1: 16.6, backX: 2.65, pillar: 0.5 },
  breakR: { endcap0: 12.0, endcap1: 13.0, wall1: 14.7, pillar1: 15.3 },
};

// Genre zones along the aisle: [s0, s1) with the section id shelved on each side.
export const ZONES = [
  { s0: CFG.roomStart, s1: 8.25, left: 'new', right: 'family' },
  { s0: 8.25, s1: 19.5, left: 'comedy', right: 'action' },
  { s0: 19.5, s1: 30.5, left: 'horror', right: 'scifi' },
  { s0: 30.5, s1: CFG.shelfEnd, left: 'drama', right: 'thriller' },
];

// Shelving runs parallel to the aisle. side -1 = left, +1 = right.
// kind 'endcap' is the black-framed staff-picks unit, 'alcove' the set-back unit in the cross-aisle.
export const RUNS = [
  { side: -1, s0: CFG.roomStart, s1: CFG.alcove.s0, pegX: CFG.pegX, kind: 'main' },
  { side: -1, s0: CFG.alcove.s1 + CFG.alcove.pillar, s1: CFG.shelfEnd, pegX: CFG.pegX, kind: 'main' },
  { side: 1, s0: CFG.roomStart, s1: CFG.breakR.endcap0, pegX: CFG.pegX, kind: 'main' },
  { side: 1, s0: CFG.breakR.pillar1, s1: CFG.shelfEnd, pegX: CFG.pegX, kind: 'main' },
  { side: 1, s0: CFG.breakR.endcap0 + 0.06, s1: CFG.breakR.endcap1, pegX: CFG.pegX, kind: 'endcap' },
  { side: -1, s0: CFG.alcove.s0 + 0.05, s1: CFG.alcove.s1 - 0.05, pegX: CFG.alcove.backX, kind: 'alcove' },
];

export function zoneAt(s) {
  for (let i = ZONES.length - 1; i >= 0; i--) if (s >= ZONES[i].s0) return i;
  return 0;
}

export const lightS = (k) => CFG.lightS0 + k * CFG.lightStep;

// Deterministic PRNG so the store is stocked the same way on every visit.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next());
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  return next;
}

export const isCoarse = () => matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 520;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
