// Tiny merged-geometry builder: quads and axis-aligned boxes with per-vertex colour, in world space.
// Quads are diced into cells no longer than `maxEdge` so the baked per-vertex lighting has enough
// samples to show the pools of light along long shelves, walls and floors.

import * as THREE from 'three';
import { lightAt, LIGHT_COLOR, AMBIENT } from './light.js';

const _c = new THREE.Color();
const cache = new Map();

// sRGB hex string (or [r,g,b] linear) -> linear rgb triple, optionally scaled (HDR for emissives)
export function rgb(hex, scale = 1) {
  if (Array.isArray(hex)) return hex.map((v) => v * scale);
  let v = cache.get(hex);
  if (!v) { _c.set(hex); v = [_c.r, _c.g, _c.b]; cache.set(hex, v); }
  return scale === 1 ? v : [v[0] * scale, v[1] * scale, v[2] * scale];
}

export class Geo {
  constructor(maxEdge = 0) { this.maxEdge = maxEdge; this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.extra = null; }

  // a,b,c,d counter-clockwise seen from the front. uv = [u0, v0, u1, v1] with a=(u0,v0), c=(u1,v1).
  // col is one colour, or four (one per corner) for a gradient.
  quad(a, b, c, d, col = '#ffffff', uv = [0, 0, 1, 1], extra) {
    const base = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const corners = Array.isArray(col) && col.length === 4 ? col.map((c) => rgb(c)) : null;
    const cc = corners ? null : rgb(col);
    const m = this.maxEdge;
    const nu = m ? Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / m)) : 1;
    const nv = m ? Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / m)) : 1;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv;
      for (let i = 0; i <= nu; i++) {
        const s = i / nu, wa = (1 - s) * (1 - t), wb = s * (1 - t), wc = s * t, wd = (1 - s) * t;
        this.p.push(a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd, a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd, a[2] * wa + b[2] * wb + c[2] * wc + d[2] * wd);
        this.n.push(nx, ny, nz);
        if (corners) for (let k = 0; k < 3; k++) this.c.push(corners[0][k] * wa + corners[1][k] * wb + corners[2][k] * wc + corners[3][k] * wd);
        else this.c.push(cc[0], cc[1], cc[2]);
        this.u.push(uv[0] + (uv[2] - uv[0]) * s, uv[1] + (uv[3] - uv[1]) * t);
        if (extra !== undefined) (this.extra ||= []).push(extra);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const k = base + j * (nu + 1) + i;
        this.i.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
      }
    }
    return this;
  }

  // Axis-aligned box from min/max corners. `faces` maps px/nx/py/ny/pz/nz to a colour; omitted faces
  // are skipped. A plain colour paints all six.
  box(x0, y0, z0, x1, y1, z1, faces) {
    const f = (typeof faces === 'string' || Array.isArray(faces)) ? { px: faces, nx: faces, py: faces, ny: faces, pz: faces, nz: faces } : faces;
    if (f.px) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], f.px);
    if (f.nx) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], f.nx);
    if (f.py) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], f.py);
    if (f.ny) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], f.ny);
    if (f.pz) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], f.pz);
    if (f.nz) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], f.nz);
    return this;
  }

  // Multiply every vertex colour by the store lighting at that vertex (see light.js).
  bake(bounce, glow = 0) {
    const { p, n, c } = this;
    for (let i = 0; i < p.length; i += 3) {
      const l = lightAt(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], bounce);
      for (let k = 0; k < 3; k++) c[i + k] *= AMBIENT[k] + LIGHT_COLOR[k] * l + glow;
    }
    return this;
  }

  build(extraName) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (extraName && this.extra) g.setAttribute(extraName, new THREE.Float32BufferAttribute(this.extra, 1));
    g.setIndex(this.i);
    return g;
  }
}
