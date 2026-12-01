// Fleet: every tractor + trailer in the world lives in two InstancedMeshes. Rigs are either parked,
// cruising along a Path (looping, fading in/out at its ends) or shuttling in and out of a dock.
// The trailer is articulated: its axle trails the tractor along the same path.
import { writePose, smoothstep, saturate } from './util.js';

const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
const FADE = 14; // metres over which cruising rigs scale in/out at path ends

export class Fleet {
  constructor(kit, capacity = 48) {
    this.wb = kit.dims.tractor.wheelbase;
    this.hitch = kit.dims.trailer.axle;
    this.tractors = kit.instanced(kit.geo.tractor, capacity);
    this.trailers = kit.instanced(kit.geo.trailer, capacity);
    for (const m of [this.tractors, this.trailers]) { m.count = 0; m.frustumCulled = false; }
    this.capacity = capacity;
    this.movers = [];
  }

  _slot() {
    if (this.tractors.count >= this.capacity) throw new Error('Fleet capacity exceeded');
    const i = this.tractors.count++;
    this.trailers.count = this.tractors.count;
    return i;
  }

  /** Parked rig: tractor rear axle at (x,y,z), cab facing (fx,fz); `bend` (rad) kinks the trailer. */
  addParked(x, z, fx, fz, { y = 0, bend = 0, trailer = true } = {}) {
    const i = this._slot() * 16;
    writePose(this.tractors.instanceMatrix.array, i, x, y, z, fx, 0, fz, 1);
    const c = Math.cos(bend), s = Math.sin(bend);
    writePose(this.trailers.instanceMatrix.array, i, x, y, z, fx * c - fz * s, 0, fx * s + fz * c, trailer ? 1 : 0);
  }

  /** Rig cruising along `path` at `speed` m/s, starting `s0` metres in; wraps at the end. */
  addOnPath(path, { speed = 9, s0 = 0 } = {}) {
    this.movers.push({ kind: 0, slot: this._slot(), path, speed, s0, span: path.length - this.wb - this.hitch });
  }

  /**
   * Rig that waits docked at the start of `path`, pulls out to its end, pauses and reverses back in.
   * The path must start where the trailer axle rests when docked.
   */
  addShuttle(path, { period = 46, phase = 0, dwell = 12, pause = 3, speed = 5 } = {}) {
    const span = path.length - this.wb - this.hitch, out = span / speed;
    this.movers.push({ kind: 1, slot: this._slot(), path, span, period: Math.max(period, dwell + pause + out * 2.4), phase, dwell, pause, out });
  }

  update(time) {
    const ta = this.tractors.instanceMatrix.array, tr = this.trailers.instanceMatrix.array;
    for (let k = 0; k < this.movers.length; k++) {
      const m = this.movers[k];
      let s, scale = 1;
      if (m.kind === 0) {
        s = (m.s0 + m.speed * time) % m.span;
        scale = smoothstep(0, FADE, s) * (1 - smoothstep(m.span - FADE, m.span, s));
      } else {
        const t = (time + m.phase) % m.period, back = m.out * 1.4;
        let f;
        if (t < m.dwell) f = 0;
        else if (t < m.dwell + m.out) f = smoothstep(0, 1, (t - m.dwell) / m.out);
        else if (t < m.dwell + m.out + m.pause) f = 1;
        else f = 1 - smoothstep(0, 1, saturate((t - m.dwell - m.out - m.pause) / back));
        s = f * m.span;
      }
      s += this.hitch;
      m.path.at(s, A); m.path.at(s + this.wb, B); m.path.at(s - this.hitch, C);
      const o = m.slot * 16;
      writePose(ta, o, A[0], A[1], A[2], B[0] - A[0], B[1] - A[1], B[2] - A[2], scale);
      writePose(tr, o, A[0], A[1], A[2], A[0] - C[0], A[1] - C[1], A[2] - C[2], scale);
    }
    if (this.movers.length) { this.tractors.instanceMatrix.needsUpdate = true; this.trailers.instanceMatrix.needsUpdate = true; }
  }
}
