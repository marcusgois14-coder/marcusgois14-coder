// Small shared helpers: math, easing, seeded random and a time-based tween runner.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Frame-rate independent exponential approach factor.
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tweens advance with the app clock (already clamped), never with wall time.
export class Tweens {
  constructor() {
    this.items = [];
    this.skip = false; // while true every tween completes immediately (fast-forward)
  }

  // run(duration, fn(k 0..1), {delay, ease}) -> Promise resolved when finished or fast-forwarded.
  run(duration, fn, opts = {}) {
    if (this.skip) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.items.push({
        t: -(opts.delay || 0),
        d: Math.max(duration, 1e-4),
        fn,
        ease: opts.ease || ease.linear,
        resolve,
      });
    });
  }

  wait(duration) {
    return this.run(duration, () => {});
  }

  update(dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t += dt;
      if (it.t < 0) continue;
      const k = Math.min(1, it.t / it.d);
      it.fn(it.ease(k));
      if (k >= 1) {
        items.splice(i, 1);
        it.resolve();
      }
    }
  }

  // Jump every running tween to its end state.
  finish() {
    const items = this.items.splice(0);
    for (const it of items) {
      it.fn(1);
      it.resolve();
    }
  }
}

export const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
