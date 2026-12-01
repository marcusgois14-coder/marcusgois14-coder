// Stocks the shelves: lays out every tape (spine-out rows and leaning face-out groups), draws them as
// a few instanced chunks reading the cover atlas, and handles picking and the hover "pull out".

import * as THREE from 'three';
import { CFG, RUNS, ZONES, zoneAt, makeRng } from './config.js';
import { FILMS, filmsOf } from './catalog.js';
import { spineColor } from './coverart.js';
import { storeMaterial } from './materials.js';
import { rgb } from './geo.js';
import { lightAt } from './light.js';

const { w: TW, h: TH, d: TD } = CFG.tape;
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3();

// Ray/box slab test on one axis; narrows the shared [slabT0, slabT1] interval.
let slabT0 = 0, slabT1 = 0;
function slab(o, d, h) {
  if (Math.abs(d) < 1e-7) return Math.abs(o) <= h;
  const a = (-h - o) / d, b = (h - o) / d;
  slabT0 = Math.max(slabT0, Math.min(a, b));
  slabT1 = Math.min(slabT1, Math.max(a, b));
  return slabT0 <= slabT1;
}

function sectionFilms() {
  const cache = {};
  return (id) => (cache[id] ||= filmsOf(id));
}

function layout() {
  const slots = [];
  const filmsFor = sectionFilms();
  const push = (run, film, xAbs, yBottom, s, yaw, tilt, local, face, shade) => {
    _e.set(tilt, yaw, 0);
    _m.makeRotationFromEuler(_e);
    _v.set(local[0], TH / 2 + local[1], local[2]).applyMatrix4(_m);
    slots.push({
      film: film.index, face, shade, s, side: run.side,
      x: run.side * xAbs + _v.x, y: yBottom + _v.y, z: -s + _v.z, yaw, tilt,
    });
  };

  for (const run of RUNS) {
    const rng = makeRng(9000 + Math.round(run.s0 * 37) + (run.side > 0 ? 1 : 0) + run.pegX * 11);
    const faceYaw = run.side < 0 ? Math.PI / 2 : -Math.PI / 2;      // cover looks at the aisle
    const spineYaw = run.side < 0 ? Math.PI : 0;                    // spine (-x face) looks at the aisle
    // Titles run alphabetically along each shelf; every shelf level starts a few letters further on,
    // so one bay shows several different films instead of four rows of the same one.
    const filmAt = (s, lvl, jitter) => {
      if (run.kind !== 'main') return rng.pick(FILMS);
      const zone = ZONES[zoneAt(s)], list = filmsFor(run.side < 0 ? zone.left : zone.right), n = list.length;
      const z0 = Math.max(zone.s0, -0.5), f = (s - z0) / (zone.s1 - z0);
      const i = Math.floor(f * n) + (3 - lvl) * 3 + (jitter ? rng.int(-1, 1) : 0);
      return list[((i % n) + n) % n];
    };

    CFG.shelfY.forEach((shelfY, lvl) => {
      const front = run.pegX - CFG.shelfDepth[lvl];
      const pFace = [0.58, 0.64, 0.58, 0.3][lvl], levelShade = lvl === 3 ? 0.9 : 1;
      const end = run.s1 - 0.07;
      let s = run.s0 + rng.range(0.06, 0.2);
      while (s < end - 0.1) {
        if (rng() < pFace) {
          // face-out group: copies of one title side by side, each a short fanned stack
          const film = filmAt(s, lvl, false), pitch = TW + 0.014;
          const n = Math.min(rng.pick([1, 1, 2, 2, 2, 3, 3]), Math.floor((end - s) / pitch));
          if (n < 1) break;
          const lean = -rng.range(0.2, 0.3), deep = rng.int(1, lvl < 2 ? 3 : 2);
          for (let i = 0; i < n; i++) {
            const stack = Math.max(1, deep - rng.int(0, 1));
            for (let j = 0; j < stack; j++) {
              push(run, film, front + 0.03 + TD / 2, shelfY + 0.002, s + TW / 2 + i * pitch, faceYaw, lean,
                [j * 0.011, 0, -j * (TD + 0.003)], true, levelShade * [1, 0.8, 0.68, 0.6][j]);
            }
          }
          s += n * pitch + 0.02;
        } else {
          // spine-out row
          const pitch = TD + 0.0018;
          const n = Math.min(rng.int(4, 12), Math.floor((end - s) / pitch));
          if (n < 1) break;
          let film = filmAt(s, lvl, true);
          for (let i = 0; i < n; i++) {
            if (i && rng.chance(0.62)) film = filmAt(s + i * pitch, lvl, true);
            push(run, film, front + 0.022 + TW / 2 + rng.range(0, 0.014), shelfY + 0.002, s + TD / 2 + i * pitch,
              spineYaw + rng.range(-0.025, 0.025), 0, [0, 0, 0], false, levelShade * 0.95);
          }
          s += n * pitch;
          if (rng.chance(0.4) && s + 0.09 < end) {
            // one last tape slumped against the row
            const dir = run.side < 0 ? -1 : 1;
            push(run, filmAt(s, lvl, true), front + 0.03 + TW / 2, shelfY + 0.002, s + 0.05, spineYaw, dir * 0.22, [0, 0, 0], false, levelShade * 0.95);
            s += 0.075;
          }
        }
        const g = rng(), roomy = lvl === 3 ? 1 : 0.55;
        s += g < 0.6 ? rng.range(0.02, 0.06) : g < 0.9 ? rng.range(0.08, 0.2) * roomy : rng.range(0.26, 0.5) * roomy;
      }
    });
  }
  return slots;
}

const CHUNK = 6;          // metres of aisle per instanced chunk (lets far shelves be skipped)
const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const HALF = [TW / 2, TW / 2, TH / 2, TH / 2, TD / 2, TD / 2];

export class Tapes {
  constructor(atlas) {
    this.slots = layout();
    this.group = new THREE.Group();
    this.chunks = [];
    const material = storeMaterial({ map: atlas.texture, tape: true, vertexColors: false, white: new THREE.Vector2(...atlas.white) });
    const box = new THREE.BoxGeometry(TW, TH, TD);
    const faceId = new Float32Array(24);
    for (let v = 0; v < 24; v++) faceId[v] = Math.floor(v / 4);
    box.setAttribute('aFace', new THREE.BufferAttribute(faceId, 1));
    const edge = FILMS.map((f) => rgb(spineColor(f)));

    const byChunk = new Map();
    this.slots.forEach((slot, i) => {
      const c = Math.floor((slot.s - CFG.roomStart) / CHUNK);
      if (!byChunk.has(c)) byChunk.set(c, []);
      byChunk.get(c).push(i);
    });
    for (const [c, ids] of [...byChunk].sort((a, b) => a[0] - b[0])) {
      const n = ids.length;
      const front = new Float32Array(n * 4), spine = new Float32Array(n * 4), tint = new Float32Array(n * 4);
      const lightA = new Float32Array(n * 3), lightB = new Float32Array(n * 3);
      const geo = box.clone();
      const chunk = { s0: CFG.roomStart + c * CHUNK, s1: CFG.roomStart + (c + 1) * CHUNK, tint: new THREE.InstancedBufferAttribute(tint, 4) };
      chunk.mesh = new THREE.InstancedMesh(geo, material, n);
      ids.forEach((i, j) => {
        const slot = this.slots[i];
        slot.chunk = chunk; slot.local = j;
        front.set(atlas.front[slot.film], j * 4);
        spine.set(atlas.spine[slot.film], j * 4);
        tint.set(edge[slot.film], j * 4); tint[j * 4 + 3] = slot.shade;
        this.restMatrix(i, _m);
        chunk.mesh.setMatrixAt(j, _m);
        // bake the store light per box face (tops sit under the next shelf, so they get a little less)
        FACE_N.forEach((nrm, f) => {
          _v.set(nrm[0], nrm[1], nrm[2]).transformDirection(_m);
          const l = lightAt(slot.x + _v.x * HALF[f], slot.y + _v.y * HALF[f], slot.z + _v.z * HALF[f], _v.x, _v.y, _v.z, 0.55);
          (f < 3 ? lightA : lightB)[j * 3 + (f % 3)] = f === 2 ? l * 0.8 : l;
        });
      });
      geo.setAttribute('aFront', new THREE.InstancedBufferAttribute(front, 4));
      geo.setAttribute('aSpine', new THREE.InstancedBufferAttribute(spine, 4));
      geo.setAttribute('aTint', chunk.tint);
      geo.setAttribute('aLightA', new THREE.InstancedBufferAttribute(lightA, 3));
      geo.setAttribute('aLightB', new THREE.InstancedBufferAttribute(lightB, 3));
      chunk.mesh.instanceMatrix.needsUpdate = true;
      chunk.mesh.matrixAutoUpdate = false;
      chunk.mesh.computeBoundingSphere();
      this.group.add(chunk.mesh);
      this.chunks.push(chunk);
    }

    this.pops = new Map();       // slot index -> { k, target }
    this.hover = -1;
    this.hidden = -1;
  }

  // Skip the chunks that are behind the camera or lost in the dark at the far end.
  cull(camS) {
    for (const c of this.chunks) c.mesh.visible = c.s1 > camS - 1.5 && c.s0 < camS + 24;
  }

  restMatrix(i, out) {
    const t = this.slots[i];
    _e.set(t.tilt, t.yaw, 0);
    return out.makeRotationFromEuler(_e).setPosition(t.x, t.y, t.z);
  }

  // Current world matrix of a slot, including how far it is pulled out of the shelf.
  matrixOf(i, out) {
    const t = this.slots[i], pop = this.pops.get(i), k = pop ? pop.k : 0;
    this.restMatrix(i, out);
    if (k > 0) { out.elements[12] += -t.side * 0.055 * k; out.elements[13] += 0.012 * k; }
    return out;
  }

  write(i) {
    const { chunk, local } = this.slots[i];
    if (i === this.hidden) _m.makeScale(0, 0, 0); else this.matrixOf(i, _m);
    chunk.mesh.setMatrixAt(local, _m);
    chunk.mesh.instanceMatrix.addUpdateRange(local * 16, 16);
    chunk.mesh.instanceMatrix.needsUpdate = true;
  }

  setHover(i) {
    if (i === this.hover) return;
    const prev = this.pops.get(this.hover);
    if (prev) prev.target = 0;
    if (this.hover >= 0) this.setShade(this.hover, 1);
    this.hover = i;
    if (i >= 0) {
      const pop = this.pops.get(i);
      if (pop) pop.target = 1; else this.pops.set(i, { k: 0, target: 1 });
      this.setShade(i, 1.3);
    }
  }

  setShade(i, mult) {
    const { chunk, local, shade } = this.slots[i];
    chunk.tint.array[local * 4 + 3] = shade * mult;
    chunk.tint.addUpdateRange(local * 4, 4);
    chunk.tint.needsUpdate = true;
  }

  setHidden(i) {
    const prev = this.hidden;
    this.hidden = i;
    if (prev >= 0) this.write(prev);
    if (i >= 0) this.write(i);
  }

  update(dt, instant) {
    if (!this.pops.size) return;
    const a = instant ? 1 : 1 - Math.exp(-dt * 14);
    for (const [i, pop] of this.pops) {
      pop.k += (pop.target - pop.k) * a;
      if (pop.target === 0 && pop.k < 0.004) { pop.k = 0; this.pops.delete(i); }
      this.write(i);
    }
  }

  // Nearest tape hit by the ray within reach of the camera, or -1.
  pick(ray, camS, reach = 4.2) {
    let best = -1, bestT = reach;
    const hx = TW / 2, hy = TH / 2, hz = TD / 2;
    for (let i = 0; i < this.slots.length; i++) {
      const t = this.slots[i];
      if (t.s < camS - 1 || t.s > camS + reach || i === this.hidden) continue;
      _inv.copy(this.matrixOf(i, _m)).invert();
      _o.copy(ray.origin).applyMatrix4(_inv);
      _d.copy(ray.direction).transformDirection(_inv);
      slabT0 = 0; slabT1 = bestT;
      if (slab(_o.x, _d.x, hx) && slab(_o.y, _d.y, hy) && slab(_o.z, _d.z, hz) && slabT0 < bestT) { bestT = slabT0; best = i; }
    }
    return best;
  }

  // World-space point just above a tape (anchor for the floating label).
  anchor(i, out) {
    return out.set(0, TH / 2 + 0.02, 0).applyMatrix4(this.matrixOf(i, _m));
  }

  // A front face-out copy of the given film (the one nearest the start of the aisle), or -1.
  frontCopy(film) {
    let best = -1;
    this.slots.forEach((t, i) => { if (t.film === film && t.face && t.shade >= 0.9 && t.s > 1.3 && (best < 0 || t.s < this.slots[best].s)) best = i; });
    return best;
  }

  // A clearly visible face-out tape a little ahead of the camera, preferring the right-hand shelves
  // (used by the test hook and when the inspect state is forced by script).
  suggest(camera, camS) {
    let best = -1, bestScore = 1e9;
    for (let i = 0; i < this.slots.length; i++) {
      const t = this.slots[i];
      if (!t.face || t.shade < 0.9 || t.s < camS + 0.5 || t.s > camS + 4) continue;
      _v.set(t.x, t.y, t.z).project(camera);
      if (Math.abs(_v.x) > 0.82 || Math.abs(_v.y) > 0.6 || _v.z > 1) continue;
      const score = (_v.x - 0.4) * (_v.x - 0.4) + _v.y * _v.y * 2 + (t.s - camS) * 0.05;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best >= 0) return best;
    // nothing on screen (e.g. facing the back wall): fall back to the nearest front copy
    for (let i = 0; i < this.slots.length; i++) {
      const t = this.slots[i], score = Math.abs(t.s - camS - 1);
      if (t.face && t.shade >= 0.9 && score < bestScore) { bestScore = score; best = i; }
    }
    return best;
  }
}
