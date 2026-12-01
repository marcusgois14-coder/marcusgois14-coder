// Camera rail: cubic Hermite interpolation of the RAIL keys (target, bearing, elevation, distance,
// shadow box, fog). Stops have zero velocity so the camera settles on each scene. Every key can carry
// `tall` overrides; the rail is built twice and the two samples are blended by how portrait the screen is.
import { RAIL } from './config.js';
import { clamp, lerp } from './util.js';

const CH = 9; // tx ty tz az el ln(dist) shadow fogNear fogFar

function build(keys) {
  const n = keys.length, us = keys.map((k) => k.u), val = new Float32Array(n * CH), tan = new Float32Array(n * CH), out = new Float32Array(CH);
  keys.forEach((k, i) => val.set([k.target[0], k.target[1], k.target[2], k.az, k.el, Math.log(k.dist), k.shadow, k.fog[0], k.fog[1]], i * CH));
  for (let i = 1; i < n - 1; i++) {
    if (keys[i].stop) continue; // zero tangent
    for (let c = 0; c < CH; c++) tan[i * CH + c] = (val[(i + 1) * CH + c] - val[(i - 1) * CH + c]) / (us[i + 1] - us[i - 1]);
  }
  return (u) => {
    u = clamp(u, us[0], us[n - 1]);
    let i = 0;
    while (i < n - 2 && u > us[i + 1]) i++;
    const h = us[i + 1] - us[i], t = (u - us[i]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (let c = 0; c < CH; c++) out[c] = h00 * val[i * CH + c] + h10 * h * tan[i * CH + c] + h01 * val[(i + 1) * CH + c] + h11 * h * tan[(i + 1) * CH + c];
    return out;
  };
}

export function createRail() {
  const wide = build(RAIL), tall = build(RAIL.map((k) => ({ ...k, ...k.tall })));
  const stops = RAIL.filter((k) => k.stop).map((k) => ({ name: k.stop, u: k.u }));
  const out = { tx: 0, ty: 0, tz: 0, az: 0, el: 0, dist: 0, shadow: 0, fogNear: 0, fogFar: 0 };

  /** Rail sample at u; `portrait` (0..1) blends towards the tall-screen variant. */
  function sample(u, portrait = 0) {
    const a = wide(u), b = tall(u);
    out.tx = lerp(a[0], b[0], portrait); out.ty = lerp(a[1], b[1], portrait); out.tz = lerp(a[2], b[2], portrait);
    out.az = lerp(a[3], b[3], portrait); out.el = lerp(a[4], b[4], portrait); out.dist = Math.exp(lerp(a[5], b[5], portrait));
    out.shadow = lerp(a[6], b[6], portrait); out.fogNear = lerp(a[7], b[7], portrait); out.fogFar = lerp(a[8], b[8], portrait);
    return out;
  }

  return { sample, stops, max: RAIL[RAIL.length - 1].u };
}
