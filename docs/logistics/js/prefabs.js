// Heavy prefabs for the port, airport and rail scenes: light ISO container (instanced by the hundred),
// cargo jet, ship-to-shore crane + trolley, container ship, flat wagon, locomotive, rail gantry crane.
// Same conventions as kit.js: every builder returns a Geo, metres, Y up, vehicles face +X.
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo, rng, xf } from './util.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();

export const ISO = { len: 12.19, h: 2.6, w: 2.44 };

/** Square-section strut between two points. */
export function strut(g, a, b, t, color) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _d.length();
  _q.setFromUnitVectors(UP, _d.normalize());
  _m.compose(_c.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(t, len, t));
  return g.add(BOX, color, _m);
}

/** Atlas decal lying flat on the ground; with yaw 0 it reads along +X with its top towards -Z. */
export function groundDecal(g, w, h, rect, x, y, z, yaw = 0, color = '#ffffff') {
  _m.makeRotationY(yaw).multiply(_r.makeRotationX(-Math.PI / 2)).scale(_s.set(w, h, 1)).setPosition(x, y, z);
  return g.add(PLANE, color, _m, { uv: rect });
}

/** Extruded plan outline (points are [x, z]) standing from y0 to y0 + h. */
export function prism(g, pts, y0, h, color, matrix) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geom = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  _m.makeRotationX(-Math.PI / 2).setPosition(0, y0, 0);
  if (matrix) _m.premultiply(matrix);
  g.add(geom, color, _m);
  geom.dispose();
  return g;
}

/** White 40 ft container for instancing; tint it with the instance colour. */
export function containerLite() {
  const g = new Geo(), { len, h, w } = ISO;
  g.box(len - 0.1, h - 0.06, w - 0.1, 0, h / 2, 0, '#ffffff');
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.box(0.24, h, 0.24, sx * (len / 2 - 0.12), h / 2, sz * (w / 2 - 0.12), '#d4d6d9');
  return g;
}

/** Red cargo jet, 38 m long, nose +X, wheels on y = 0. */
export function plane(rect) {
  const g = new Geo(), R = P.red, cy = 4.3, r = 2.0;
  g.cyl(r, 25, 1.5, cy, 0, R, 'x', 14);                                        // tube x -11..14
  g.cyl(r, 4.6, 16.3, cy - 0.12, 0, R, 'x', 14, 0.3);                          // nose
  g.add(new THREE.IcosahedronGeometry(0.66, 1), R, xf(18.5, cy - 0.2, 0));
  g.add(new THREE.CylinderGeometry(0.42, 1, 1, 14, 1), R, xf(-15, cy + 0.72, 0, 0, 0, Math.PI / 2 - 0.18, r, 8.2, r)); // tail cone
  g.box(1.5, 0.62, 2.9, 15.2, cy + 0.78, 0, P.glass);                          // cockpit glazing
  const wing = (sign, pts, y, t) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, sign * z)));
    const geom = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
    g.add(geom, R, xf(0, y, 0, Math.PI / 2, 0, 0));
    geom.dispose();
  };
  for (const s of [1, -1]) {
    wing(s, [[4.5, 1.6], [-4.6, 17.2], [-6.6, 17.2], [-3.6, 1.6]], 3.5, 0.5);  // main wing
    wing(s, [[-13.6, 0.8], [-17.6, 6.6], [-19, 6.6], [-17.4, 0.8]], 5.5, 0.32); // stabiliser
    g.cyl(1.08, 4.4, 1.2, 2.3, s * 6.2, R, 'x', 12);                           // engine
    g.cyl(0.86, 0.3, 3.42, 2.3, s * 6.2, P.dark, 'x', 12);
    g.box(2.6, 1.0, 0.4, 0.2, 3.1, s * 6.2, P.redDeep);
    g.box(1.0, 1.0, 1.1, -1.6, 0.5, s * 2.5, P.dark);                          // main gear
    g.box(0.24, 1.6, 0.24, -1.6, 1.6, s * 2.5, P.steelLight);
    g.decal(7.2, 1.8, rect.mark, -5.2, cy + 0.25, s * (r + 0.03), s > 0 ? 0 : Math.PI);
  }
  const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-11.4, 5.9], [-17.4, 13.4], [-19.6, 13.4], [-17.9, 5.9]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.44, bevelEnabled: false });
  g.add(fin, R, xf(0, 0, -0.22));
  fin.dispose();
  g.box(0.7, 0.9, 0.5, 12.4, 0.45, 0, P.dark);                                 // nose gear
  g.box(0.2, 1.6, 0.2, 12.4, 1.5, 0, P.steelLight);
  return g;
}

/**
 * Ship-to-shore gantry. Origin: centre of the rail gauge on the quay; the boom reaches out along +X
 * (rotate the instance to face the water). Rails 20 m apart, 18 m between legs along the quay.
 */
export function stsCrane() {
  const g = new Geo(), W = P.clayHi, S = P.steelLight, lx = 10, lz = 9, top = 34, boomY = 37;
  for (const sx of [1, -1]) {
    g.box(1.5, 1.5, lz * 2 + 4, sx * lx, 1.3, 0, W);                           // sill beams with bogies
    g.box(1.2, 1.2, lz * 2, sx * lx, top, 0, W);
    for (const sz of [1, -1]) {
      g.box(1.3, top, 1.3, sx * lx, top / 2, sz * lz, W);
      g.box(2.4, 0.9, 3.6, sx * lx, 0.45, sz * (lz + 0.6), S);
    }
    strut(g, [sx * lx, 15, -lz], [sx * lx, top, lz], 0.6, S);
    strut(g, [sx * lx, 15, lz], [sx * lx, top, -lz], 0.6, S);
  }
  for (const sz of [1, -1]) {
    g.box(lx * 2, 1.1, 1.1, 0, 15, sz * lz, W);                                // portal ties
    g.box(lx * 2, 1.1, 1.1, 0, top, sz * lz, W);
    strut(g, [-lx, 15, sz * lz], [lx, top, sz * lz], 0.6, S);
    strut(g, [lx, 15, sz * lz], [-lx, top, sz * lz], 0.6, S);
    g.box(72, 1.7, 1.1, 19, boomY, sz * 3.2, W);                               // boom girders x -17..55
    strut(g, [lx, top, sz * lz], [5, 58, sz * 1.6], 0.9, W);                   // A-frame
    strut(g, [-lx, top, sz * lz], [5, 58, sz * 1.6], 0.7, W);
    strut(g, [5, 58, sz * 1.6], [30, boomY + 0.8, sz * 3.2], 0.28, P.steel);   // forestays
    strut(g, [5, 58, sz * 1.6], [53, boomY + 0.8, sz * 3.2], 0.28, P.steel);
    strut(g, [5, 58, sz * 1.6], [-16, boomY + 0.8, sz * 3.2], 0.28, P.steel);  // backstay
  }
  for (let x = -17; x <= 55; x += 8) g.box(0.7, 0.7, 6.4, x, boomY + 0.2, 0, S);
  g.box(1.2, 1.2, 4.2, 5, 58, 0, W);
  g.box(11, 5.2, 8, -9, boomY + 3.6, 0, W);                                    // machinery house
  g.box(11.4, 0.4, 8.4, -9, boomY + 6.4, 0, P.roof);
  g.box(2, 2.4, 2, lx - 2.4, 12, -lz - 0.4, W);                                // leg cabin
  return g;
}

/** Trolley with operator cab, hoist ropes, spreader and a container; origin on the boom axis at quay level. */
export function stsTrolley(color = P.clayLo) {
  const g = new Geo(), y = 36.2;
  g.box(4.6, 1.3, 7.6, 0, y, 0, P.steel);
  g.box(2.6, 2.6, 2.6, 2.2, y - 2.2, 0, P.clayHi);
  g.box(2.64, 1.0, 2.64, 2.2, y - 2.0, 0, P.glass);
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.box(0.12, 11, 0.12, sx * 1.0, y - 6.2, sz * 5.4, P.dark);
  g.box(2.5, 0.5, ISO.len + 0.2, 0, y - 11.9, 0, P.warm);                      // spreader
  g.box(ISO.w, ISO.h, ISO.len, 0, y - 13.5, 0, color);
  return g;
}

/** Container ship: red hull, white deck boxes, bridge aft. Long axis X, bow +X, y = 0 is quay level. */
export function ship() {
  const g = new Geo(), rnd = rng(88), L = 66, B = 11.5, deck = 6.4;
  const outline = (k) => [[-L, -B * 0.72], [-L + 5, -B], [L - 28, -B], [L - 9, -B * 0.55], [L, 0], [L - 9, B * 0.55], [L - 28, B], [-L + 5, B], [-L, B * 0.72]].map(([x, z]) => [x * k, z * k]);
  prism(g, outline(1), -6.5, deck + 5.6, P.red);
  prism(g, outline(1.004), -4.6, 1.9, P.redDeep);                              // boot stripe
  prism(g, outline(1.002), deck - 0.9, 0.9, P.clayHi);                         // bulwark
  for (let bay = 0; bay < 7; bay++) {
    const x = -36 + bay * 12.9, tiers = 2 + Math.floor(rnd() * 3);
    for (let a = -3; a <= 3; a++) {
      const n = Math.max(1, tiers - (rnd() > 0.7 ? 1 : 0) - (Math.abs(a) === 3 && bay > 5 ? 1 : 0));
      for (let t = 0; t < n; t++) g.box(12.1, 2.5, 2.46, x, deck + 1.3 + t * 2.6, a * 2.68, rnd() > 0.72 ? P.clayLo : rnd() > 0.5 ? P.clay : P.clayHi);
    }
  }
  g.box(12, 14, 19, -52, deck + 7, 0, P.clayHi);                               // accommodation block
  g.box(12.3, 1.3, 19.3, -52, deck + 12, 0, P.glass);
  g.box(5, 0.8, 25, -49, deck + 13.4, 0, P.clayHi);                            // bridge wings
  g.box(4.2, 5.5, 5.5, -55, deck + 16.8, 0, P.red);                            // funnel
  g.box(4.4, 0.8, 5.7, -55, deck + 18.6, 0, P.dark);
  g.cyl(0.22, 7, -49.5, deck + 17.5, 0, P.steelLight, 'y', 6);
  g.box(0.2, 0.2, 5, -49.5, deck + 19.5, 0, P.steelLight);
  g.cyl(0.26, 9, 56, deck + 4.5, 0, P.steelLight, 'y', 6);                     // foremast
  g.box(0.2, 0.2, 4, 56, deck + 7.4, 0, P.steelLight);
  g.box(5, 1.2, 6, 50, deck + 0.6, 0, P.clay);
  return g;
}

/** Flat container wagon, 19.6 m over buffers, deck top at y = 1.25. */
export function wagon() {
  const g = new Geo(), len = 19.6;
  g.box(len - 0.8, 0.42, 2.7, 0, 1.04, 0, P.steel);
  g.box(len - 0.3, 0.3, 0.5, 0, 0.78, 0, P.dark);
  for (const sx of [1, -1]) {
    g.box(3.4, 0.5, 2.2, sx * 6.6, 0.52, 0, P.dark);                           // bogie
    for (const dx of [-0.95, 0.95]) g.cyl(0.46, 1.72, sx * 6.6 + dx, 0.46, 0, P.door, 'z', 10);
    for (const sz of [1, -1]) g.box(0.5, 0.28, 0.28, sx * (len / 2 - 0.22), 1.0, sz * 0.88, P.dark); // buffers
  }
  return g;
}

/** Red electric locomotive, 19 m, front +X. */
export function loco(rect) {
  const g = new Geo(), R = P.red;
  g.box(18.2, 0.5, 2.5, 0, 0.95, 0, P.dark);
  g.rbox(18.6, 2.9, 2.9, 0.3, 0, 2.62, 0, R);
  for (const sx of [1, -1]) {
    g.box(0.5, 1.0, 2.5, sx * 9.08, 3.2, 0, P.glass);                          // windscreens
    g.box(1.7, 0.85, 2.94, sx * 7.6, 3.15, 0, P.glass);                        // cab side windows
    g.box(3.6, 0.6, 2.3, sx * 5.8, 0.52, 0, P.dark);
    for (const dx of [-1.1, 1.1]) g.cyl(0.52, 1.74, sx * 5.8 + dx, 0.52, 0, P.door, 'z', 10);
    g.box(0.12, 0.16, 0.5, sx * 9.32, 1.5, 0.8, '#fff3d6');
    g.box(0.12, 0.16, 0.5, sx * 9.32, 1.5, -0.8, '#fff3d6');
    g.decal(7.6, 1.9, rect.mark, 0, 2.55, sx * 1.47, sx > 0 ? 0 : Math.PI);
  }
  g.box(13, 0.34, 2.1, 0, 4.2, 0, P.steelLight);                               // roof gear
  g.box(2.2, 0.5, 1.4, -3.4, 4.5, 0, P.steel);
  strut(g, [2.2, 4.3, 0], [3.8, 5.5, 0], 0.12, P.dark);                        // pantograph
  strut(g, [3.8, 5.5, 0], [2.6, 6.2, 0], 0.12, P.dark);
  g.box(0.2, 0.1, 1.9, 2.6, 6.24, 0, P.dark);
  return g;
}

/**
 * Rail-mounted gantry crane (red). Rails run along X; the bridge spans Z from z0 to z1 with short
 * cantilevers. Returns the static frame; the trolley is separate so it can travel.
 */
export function rmgFrame(z0, z1, { h = 24, base = 17 } = {}) {
  const g = new Geo(), R = P.red, D = P.redDeep, span = z1 - z0 + 16, mid = (z0 + z1) / 2;
  for (const z of [z0, z1]) {
    g.box(base + 5, 1.5, 1.6, 0, 1.25, z, R);                                  // sill beam on bogies
    for (const sx of [1, -1]) {
      g.box(3.6, 1.0, 2.2, sx * (base / 2 + 0.6), 0.5, z, P.dark);
      strut(g, [sx * base / 2, 1.6, z], [sx * 4.4, h, z], 1.7, R);             // raked legs
    }
    g.box(9.6, 1.3, 1.5, 0, h * 0.56, z, D);
  }
  for (const sx of [1, -1]) {
    g.box(2.1, 2.5, span, sx * 4.4, h + 1.1, mid, R);                          // twin bridge girders
    g.box(0.9, 0.16, span - 1, sx * 4.4, h + 2.43, mid, '#f3d9b0');            // walkway on top
  }
  for (const z of [z0 - 8, z1 + 8]) g.box(10.9, 2.5, 1.6, 0, h + 1.1, z + (z < mid ? 0.8 : -0.8), R);
  g.box(2.6, 2.6, 2.6, 6.6, h - 1.6, z0 + 3, P.clayHi);                        // operator cab
  g.box(2.64, 1.0, 2.64, 6.6, h - 1.3, z0 + 3, P.glass);
  return g;
}

/** RMG trolley: sits across the twin girders; origin on the crane axis at rail level. */
export function rmgTrolley(h = 24) {
  const g = new Geo();
  g.box(10.4, 1.3, 5.4, 0, h + 2.9, 0, P.redDeep);
  g.box(5, 1.6, 3.2, 0, h + 4.2, 0, P.clayHi);
  return g;
}
