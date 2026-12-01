// Small math helpers, a seeded RNG, the merged-geometry builder used by every prefab,
// and an arc-length path table for vehicles.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const saturate = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = saturate((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (cur, target, k, dt) => target + (cur - target) * Math.exp(-k * dt);
export const DEG = Math.PI / 180;

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
const _nm = new THREE.Matrix3(), _c = new THREE.Color();

/** Shared scratch transform: translate, rotate (XYZ euler, radians), scale. Valid until the next call. */
export function xf(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
const cylCache = new Map();
function unitCyl(seg, taper) {
  const k = seg + ':' + taper;
  if (!cylCache.has(k)) cylCache.set(k, new THREE.CylinderGeometry(taper, 1, 1, seg, 1));
  return cylCache.get(k);
}

/**
 * Geo — accumulates parts into ONE indexed BufferGeometry with position / normal / color / uv.
 * Every part gets a flat vertex colour; UVs point at the atlas' white texel unless a `uv` rect is given
 * (decals). Faces keep the source normals, so boxes stay crisp and cylinders stay smooth.
 */
export class Geo {
  constructor(whiteUV = [0.03, 0.97]) {
    this.p = []; this.n = []; this.c = []; this.uv = []; this.i = [];
    this.white = whiteUV;
  }

  /** Add any BufferGeometry. opts: { uv:[u0,v0,u1,v1], shade:(x,y,z)=>multiplier } */
  add(geom, color, matrix, opts) {
    const pos = geom.attributes.position, nor = geom.attributes.normal, uvs = geom.attributes.uv;
    const base = this.p.length / 3;
    if (matrix) _nm.getNormalMatrix(matrix);
    _c.set(color);
    const rect = opts && opts.uv, shade = opts && opts.shade;
    for (let k = 0; k < pos.count; k++) {
      _v.fromBufferAttribute(pos, k);
      if (matrix) _v.applyMatrix4(matrix);
      this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(nor, k);
      if (matrix) _n.applyMatrix3(_nm).normalize();
      this.n.push(_n.x, _n.y, _n.z);
      const m = shade ? shade(_v.x, _v.y, _v.z) : 1;
      this.c.push(_c.r * m, _c.g * m, _c.b * m);
      if (rect && uvs) this.uv.push(lerp(rect[0], rect[2], uvs.getX(k)), lerp(rect[1], rect[3], uvs.getY(k)));
      else this.uv.push(this.white[0], this.white[1]);
    }
    if (geom.index) { const ix = geom.index; for (let k = 0; k < ix.count; k++) this.i.push(base + ix.getX(k)); }
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }

  /** Axis-aligned box centred at (x,y,z), optionally yawed by ry. */
  box(w, h, d, x, y, z, color, ry = 0, opts) { return this.add(UNIT_BOX, color, xf(x, y, z, 0, ry, 0, w, h, d), opts); }

  /** Box given by its min corner + size (handy for architecture). */
  slab(x0, y0, z0, w, h, d, color, opts) { return this.box(w, h, d, x0 + w / 2, y0 + h / 2, z0 + d / 2, color, 0, opts); }

  /** Cylinder of radius r / height h centred at (x,y,z). axis 'x'|'y'|'z'; taper = top radius / bottom radius. */
  cyl(r, h, x, y, z, color, axis = 'y', seg = 12, taper = 1, opts) {
    const rx = axis === 'z' ? Math.PI / 2 : 0, rz = axis === 'x' ? -Math.PI / 2 : 0;
    return this.add(unitCyl(seg, taper), color, xf(x, y, z, rx, 0, rz, r, h, r), opts);
  }

  /** Chamfered ("soft clay") box: flat faces, smooth-shaded bevels of radius r. */
  rbox(w, h, d, r, x, y, z, color, ry = 0, opts) { return this.add(chamferBox(w, h, d, r), color, xf(x, y, z, 0, ry, 0), opts); }

  /** Textured quad (atlas rect), w x h, placed by a full matrix (plane faces +Z before the transform). */
  decal(w, h, rect, x, y, z, ry = 0, rx = 0, color = '#ffffff') {
    return this.add(UNIT_PLANE, color, xf(x, y, z, rx, ry, 0, w, h, 1), { uv: rect });
  }

  /** Append another Geo transformed by a matrix (prefab reuse inside static merges). */
  merge(other, matrix) {
    const base = this.p.length / 3;
    if (matrix) _nm.getNormalMatrix(matrix);
    for (let k = 0; k < other.p.length; k += 3) {
      _v.set(other.p[k], other.p[k + 1], other.p[k + 2]);
      _n.set(other.n[k], other.n[k + 1], other.n[k + 2]);
      if (matrix) { _v.applyMatrix4(matrix); _n.applyMatrix3(_nm).normalize(); }
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
    }
    for (let k = 0; k < other.c.length; k++) this.c.push(other.c[k]);
    for (let k = 0; k < other.uv.length; k++) this.uv.push(other.uv[k]);
    for (let k = 0; k < other.i.length; k++) this.i.push(base + other.i[k]);
    return this;
  }

  get triangles() { return this.i.length / 3; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Box with chamfered edges; each vertex carries its face normal, so bevels shade as soft rounds. */
export function chamferBox(w, h, d, r) {
  const a = w / 2, b = h / 2, c = d / 2;
  r = Math.min(r, a * 0.98, b * 0.98, c * 0.98);
  const pos = new Float32Array(72), nor = new Float32Array(72);
  // vertex id: axis*8 + (sign>0?0:4) + (s1>0?0:2) + (s2>0?0:1)
  const vid = (axis, sign, s1, s2) => axis * 8 + (sign > 0 ? 0 : 4) + (s1 > 0 ? 0 : 2) + (s2 > 0 ? 0 : 1);
  for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
    const o = vid(axis, sign, s1, s2) * 3;
    if (axis === 0) { pos[o] = sign * a; pos[o + 1] = s1 * (b - r); pos[o + 2] = s2 * (c - r); }
    else if (axis === 1) { pos[o] = s1 * (a - r); pos[o + 1] = sign * b; pos[o + 2] = s2 * (c - r); }
    else { pos[o] = s1 * (a - r); pos[o + 1] = s2 * (b - r); pos[o + 2] = sign * c; }
    nor[o + axis] = sign;
  }
  const idx = [];
  const tri = (i0, i1, i2) => { // wind outward (shape is convex and centred)
    const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
    const ux = pos[i1 * 3] - ax, uy = pos[i1 * 3 + 1] - ay, uz = pos[i1 * 3 + 2] - az;
    const vx = pos[i2 * 3] - ax, vy = pos[i2 * 3 + 1] - ay, vz = pos[i2 * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = ax + (ux + vx) / 3, cy = ay + (uy + vy) / 3, cz = az + (uz + vz) / 3;
    if (nx * cx + ny * cy + nz * cz >= 0) idx.push(i0, i1, i2); else idx.push(i0, i2, i1);
  };
  const quad = (i0, i1, i2, i3) => { tri(i0, i1, i2); tri(i0, i2, i3); };
  for (let axis = 0; axis < 3; axis++) for (const s of [1, -1]) quad(vid(axis, s, 1, 1), vid(axis, s, 1, -1), vid(axis, s, -1, -1), vid(axis, s, -1, 1));
  for (const sa of [1, -1]) for (const sb of [1, -1]) {
    quad(vid(0, sa, sb, 1), vid(0, sa, sb, -1), vid(1, sb, sa, -1), vid(1, sb, sa, 1)); // X|Y edge
    quad(vid(0, sa, 1, sb), vid(0, sa, -1, sb), vid(2, sb, sa, -1), vid(2, sb, sa, 1)); // X|Z edge
    quad(vid(1, sa, 1, sb), vid(1, sa, -1, sb), vid(2, sb, -1, sa), vid(2, sb, 1, sa)); // Y|Z edge
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) tri(vid(0, sx, sy, sz), vid(1, sy, sx, sz), vid(2, sz, sx, sy));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(48), 2));
  g.setIndex(idx);
  return g;
}

/**
 * Write a pose (origin p, forward f, uniform scale s) into a column-major mat4 array at offset o.
 * Local +X maps to f, +Y stays as upright as f allows — the convention every vehicle prefab uses.
 */
export function writePose(a, o, px, py, pz, fx, fy, fz, s = 1) {
  let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  let zx = -fz, zz = fx; l = Math.hypot(zx, zz) || 1; zx /= l; zz /= l;
  a[o] = fx * s; a[o + 1] = fy * s; a[o + 2] = fz * s; a[o + 3] = 0;
  a[o + 4] = -zz * fy * s; a[o + 5] = (zz * fx - zx * fz) * s; a[o + 6] = zx * fy * s; a[o + 7] = 0;
  a[o + 8] = zx * s; a[o + 9] = 0; a[o + 10] = zz * s; a[o + 11] = 0;
  a[o + 12] = px; a[o + 13] = py; a[o + 14] = pz; a[o + 15] = 1;
}

/** Arc-length table over a Catmull-Rom spline; at() is allocation-free. */
export class Path {
  constructor(points, { closed = false, step = 1.5, tension = 0.5 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(q[0], q[1], q[2])), closed, 'catmullrom', tension);
    curve.arcLengthDivisions = Math.max(200, points.length * 6);
    this.length = curve.getLength();
    this.closed = closed;
    this.n = Math.max(8, Math.ceil(this.length / step));
    this.step = this.length / this.n;
    const pts = curve.getSpacedPoints(this.n);
    this.table = new Float32Array((this.n + 1) * 3);
    pts.forEach((q, k) => { this.table[k * 3] = q.x; this.table[k * 3 + 1] = q.y; this.table[k * 3 + 2] = q.z; });
  }

  /** Position at distance s (clamped, or wrapped when closed) written to out[0..2]. */
  at(s, out) {
    if (this.closed) s = ((s % this.length) + this.length) % this.length; else s = clamp(s, 0, this.length);
    const f = s / this.step, k = Math.min(this.n - 1, Math.floor(f)), t = f - k, o = k * 3, T = this.table;
    out[0] = T[o] + (T[o + 3] - T[o]) * t; out[1] = T[o + 1] + (T[o + 4] - T[o + 1]) * t; out[2] = T[o + 2] + (T[o + 5] - T[o + 2]) * t;
    return out;
  }

  /** New path shifted sideways by d metres (positive = to the right of travel); `reverse` flips its direction. */
  offset(d, reverse = false) {
    const pts = [], a = [0, 0, 0], b = [0, 0, 0];
    for (let k = 0; k <= this.n; k += 2) {
      const s = k * this.step;
      this.at(Math.max(0, s - this.step), a); this.at(Math.min(this.length, s + this.step), b);
      const tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1;
      this.at(s, a);
      pts.push([a[0] - (tz / l) * d, a[1], a[2] + (tx / l) * d]);
    }
    if (reverse) pts.reverse();
    return new Path(pts, { closed: this.closed, step: this.step });
  }
}
