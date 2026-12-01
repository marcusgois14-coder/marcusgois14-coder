// Camera rail: cubic Hermite interpolation of the RAIL keys (target, bearing, elevation, distance,
// shadow box, fog). Stops have zero velocity so the camera settles on each scene.
import { RAIL } from './config.js';
import { clamp } from './util.js';

const CH = 9; // tx ty tz az el ln(dist) shadow fogNear fogFar

export function createRail() {
  const n = RAIL.length, us = RAIL.map((k) => k.u);
  const val = new Float32Array(n * CH), tan = new Float32Array(n * CH);
  RAIL.forEach((k, i) => {
    val.set([k.target[0], k.target[1], k.target[2], k.az, k.el, Math.log(k.dist), k.shadow, k.fog[0], k.fog[1]], i * CH);
  });
  for (let i = 0; i < n; i++) {
    if (RAIL[i].stop || i === 0 || i === n - 1) continue; // zero tangent
    for (let c = 0; c < CH; c++) tan[i * CH + c] = (val[(i + 1) * CH + c] - val[(i - 1) * CH + c]) / (us[i + 1] - us[i - 1]);
  }
  const stops = RAIL.filter((k) => k.stop).map((k) => ({ name: k.stop, u: k.u }));
  const out = { tx: 0, ty: 0, tz: 0, az: 0, el: 0, dist: 0, shadow: 0, fogNear: 0, fogFar: 0 };
  const tmp = new Float32Array(CH);

  function sample(u) {
    u = clamp(u, us[0], us[n - 1]);
    let i = 0;
    while (i < n - 2 && u > us[i + 1]) i++;
    const h = us[i + 1] - us[i], t = (u - us[i]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (let c = 0; c < CH; c++) {
      tmp[c] = h00 * val[i * CH + c] + h10 * h * tan[i * CH + c] + h01 * val[(i + 1) * CH + c] + h11 * h * tan[(i + 1) * CH + c];
    }
    out.tx = tmp[0]; out.ty = tmp[1]; out.tz = tmp[2]; out.az = tmp[3]; out.el = tmp[4];
    out.dist = Math.exp(tmp[5]); out.shadow = tmp[6]; out.fogNear = tmp[7]; out.fogFar = tmp[8];
    return out;
  }

  return { sample, stops, max: us[n - 1] };
}
