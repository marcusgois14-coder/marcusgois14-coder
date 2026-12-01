// Small shared helpers: math, easing, the frame loop, a time-based tween runner and drag inertia.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Frame-rate independent exponential approach factor.
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const px = (v) => Math.round(v * 100) / 100;

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

// requestAnimationFrame loop with clamped deltas; stops while the tab is hidden.
export function startLoop(fn) {
  let id = 0;
  let last = 0;
  const frame = (now) => {
    id = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 1 / 15) : 1 / 60;
    last = now;
    fn(dt);
  };
  const sync = () => {
    if (document.hidden) {
      cancelAnimationFrame(id);
      id = 0;
    } else if (!id) {
      last = 0;
      id = requestAnimationFrame(frame);
    }
  };
  document.addEventListener('visibilitychange', sync);
  sync();
}

// Tweens advance with the loop clock (already clamped), never with wall time.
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
      this.items.push({ t: -(opts.delay || 0), d: Math.max(duration, 1e-4), fn, ease: opts.ease || ease.linear, resolve });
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

// One axis of a drag: follows the finger, keeps its momentum after release and springs back
// softly when pushed past its limits.
export class Glide {
  constructor() {
    this.x = 0;
    this.v = 0;
    this.min = 0;
    this.max = 0;
    this.held = false;
    this.t = 0;
  }

  limits(a, b) {
    this.min = Math.min(a, b);
    this.max = Math.max(a, b);
  }

  grab() {
    this.held = true;
    this.v = 0;
    this.t = performance.now();
  }

  drag(dx) {
    const now = performance.now();
    const dt = Math.max(8, now - this.t) / 1000;
    this.t = now;
    const out = this.x < this.min ? this.min - this.x : this.x > this.max ? this.x - this.max : 0;
    const step = out > 0 ? dx * (0.5 / (1 + out / 60)) : dx;
    this.x += step;
    this.v = lerp(this.v, step / dt, 0.4);
  }

  release() {
    this.held = false;
    if (performance.now() - this.t > 90) this.v = 0;
    this.v = clamp(this.v, -2600, 2600);
  }

  stop() {
    this.v = 0;
    this.x = clamp(this.x, this.min, this.max);
  }

  update(dt) {
    if (this.held) return;
    this.x += this.v * dt;
    this.v *= Math.exp(-3.4 * dt);
    const inside = clamp(this.x, this.min, this.max);
    if (inside !== this.x) {
      this.x += (inside - this.x) * damp(11, dt);
      this.v *= Math.exp(-14 * dt);
      if (Math.abs(inside - this.x) < 0.2) this.x = inside;
    }
    if (Math.abs(this.v) < 4) this.v = 0;
  }
}

// Cached style writes for a stage layer, so a frame only touches what changed.
export function layer(el) {
  const last = { t: null, o: null, f: null, v: null };
  return {
    el,
    transform(t) {
      if (t !== last.t) el.style.transform = last.t = t;
    },
    opacity(o) {
      o = Math.round(clamp(o) * 1000) / 1000;
      if (o !== last.o) el.style.opacity = last.o = o;
      this.visible(o > 0);
    },
    filter(f) {
      if (f !== last.f) el.style.filter = last.f = f;
    },
    // blur given in screen px (the filter works in the layer's own, scaled, pixels)
    blur(screenPx, scale, extra = '') {
      const b = screenPx > 0.15 ? `blur(${px(screenPx / scale)}px)` : '';
      this.filter(`${b} ${extra}`.trim() || 'none');
    },
    visible(on) {
      if (on !== last.v) el.style.visibility = (last.v = on) ? 'visible' : 'hidden';
    },
  };
}

// translate + uniform scale with the origin at the top-left corner.
export const tf = (x, y, s) => `translate3d(${px(x)}px,${px(y)}px,0) scale(${Math.round(s * 1e5) / 1e5})`;
