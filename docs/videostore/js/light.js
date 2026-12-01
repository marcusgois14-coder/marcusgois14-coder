// Store lighting, evaluated once on the CPU and baked into vertex colours (static geometry) or
// per-face instance attributes (tapes). The only lights are the ceiling panels along the aisle.

import { CFG } from './config.js';

export const LIGHT_COLOR = [1.0, 0.97, 0.9];
export const AMBIENT = [0.016, 0.017, 0.021];

const LY = CFG.ceilY - 0.04;

// Panels off the centre line (the cross-aisle has one of its own): [x, s]
export const SIDE_LIGHTS = [[-1.5, CFG.alcove.s0 + 1.0]];

function panel(lx, ly, lz, nx, ny, nz, out) {
  const d2 = lx * lx + ly * ly + lz * lz, inv = 1 / Math.sqrt(d2);
  const e = 1 / (1 + 0.38 * d2);
  out.direct += e * (0.35 + 0.65 * Math.max(ly * inv, 0)) * Math.max((nx * lx + ny * ly + nz * lz) * inv * 0.85 + 0.15, 0);
  out.pool += e;
}
const acc = { direct: 0, pool: 0 };

// Scalar light arriving at point (x,y,z) with normal (nx,ny,nz); z is world z (= -s).
// A lambert term (panels throw most of their light downwards, which makes the pools on the carpet)
// plus `bounce` times a soft non-directional fill around each pool.
export function lightAt(x, y, z, nx, ny, nz, bounce) {
  const k0 = Math.round((-CFG.lightS0 - z) / CFG.lightStep);
  acc.direct = 0; acc.pool = 0;
  for (let k = Math.max(0, k0 - 2); k <= Math.min(CFG.lightCount - 1, k0 + 2); k++) {
    panel(-x, LY - y, -(CFG.lightS0 + k * CFG.lightStep) - z, nx, ny, nz, acc);
  }
  for (const [sx, ss] of SIDE_LIGHTS) panel(sx - x, LY - y, -ss - z, nx, ny, nz, acc);
  return acc.direct * 1.75 + acc.pool * bounce;
}
