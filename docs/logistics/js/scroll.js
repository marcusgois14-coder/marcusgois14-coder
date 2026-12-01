// Native page scroll -> rail position. The canvas is position:sticky inside a tall track; `u` is the
// smoothed scroll progress in stop units. go(name) scrolls to a state (tabs and the test hook use it).
import { clamp, damp } from './util.js';

const SMOOTH = 5.5;

export function createScroll({ track, stage, showcase, veil, stops, states }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const last = stops[stops.length - 1].u;
  let top = 0, seg = 1, target = 0, u = 0, tween = null, pending = null;
  let trackH = 0, tail = null; // tail: px past the end of the track once the rail is done (showcase, footer), else null

  function measure() {
    const keep = target, past = tail, h = track.offsetHeight;
    top = track.getBoundingClientRect().top + window.scrollY;
    seg = Math.max(1, (h - stage.offsetHeight) / last);
    // Rotation / window resize changes the track length: stay at the same place on the rail (or in the
    // sections after it). A phone's collapsing URL bar only resizes the stage, never the track.
    if (trackH && Math.abs(h - trackH) > 2) window.scrollTo({ top: past === null ? top + keep * seg : top + h + past, left: 0, behavior: 'instant' });
    trackH = h;
    read();
  }
  function read() {
    if (track.offsetHeight !== trackH) { measure(); return; } // scrolled by a relayout: re-anchor first
    const y = window.scrollY - top;
    target = clamp(y / seg, 0, last);
    tail = y > last * seg + 1 ? y - trackH : null;
  }
  const yOf = (name) => (name === 'truck' ? showcase.getBoundingClientRect().top + window.scrollY : top + stops.find((s) => s.name === name).u * seg);
  const jump = (y) => { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); read(); u = target; };

  function stateName() {
    const r = showcase.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.5) return 'truck';
    let best = stops[0];
    for (const s of stops) if (Math.abs(s.u - u) < Math.abs(best.u - u)) best = s;
    return best.name;
  }

  // also lifts the fog, so a fade interrupted by the user's own scroll never leaves the world hidden
  function finish() { tween = null; veil.classList.remove('is-on'); if (pending) { const p = pending; pending = null; p.resolve(); } }
  function cancel() { if (tween) finish(); }
  for (const ev of ['wheel', 'touchstart', 'keydown']) window.addEventListener(ev, cancel, { passive: true });
  window.addEventListener('scroll', read, { passive: true });

  /** Scroll to a state. instant: no animation. Far jumps (and reduced motion) cross-fade through white fog. */
  function go(name, { instant = false } = {}) {
    if (!states.includes(name)) return Promise.reject(new Error('Unknown state: ' + name));
    cancel();
    measure();
    const y = yOf(name), from = window.scrollY, span = Math.abs(y - from) / seg;
    return new Promise((resolve) => {
      pending = { resolve };
      if (instant) { jump(y); tween = { kind: 'settle', frames: 2 }; return; }
      if (span < 0.01) { tween = { kind: 'settle', frames: 1 }; return; }
      if (reduced.matches || span > 2.4) { veil.classList.add('is-on'); tween = { kind: 'fade', t: 0, y }; return; }
      tween = { kind: 'glide', t: 0, from, y, dur: 1.1 + 0.55 * Math.min(2.4, span) };
    });
  }

  function update(dt) {
    if (tween) {
      if (tween.kind === 'glide') {
        tween.t = Math.min(1, tween.t + dt / tween.dur);
        const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - ((-2 * tween.t + 2) ** 3) / 2;
        window.scrollTo(0, tween.from + (tween.y - tween.from) * e);
        read();
        if (tween.t >= 1) tween = { kind: 'settle', frames: 1 };
      } else if (tween.kind === 'fade') {
        tween.t += dt;
        if (tween.t > 0.32 && !tween.done) { jump(tween.y); tween.done = true; veil.classList.remove('is-on'); }
        if (tween.t > 0.7) tween = { kind: 'settle', frames: 1 };
      } else if (Math.abs(u - target) < 0.004 && --tween.frames <= 0) finish();
    }
    u = Math.abs(u - target) < 0.0005 ? target : damp(u, target, SMOOTH, dt);
    return u;
  }

  /** How far the showcase section has travelled through the viewport (0 entering .. 1 leaving). */
  function showcaseProgress() {
    const r = showcase.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh - r.top) / (vh + r.height), 0, 1);
  }
  const worldVisible = () => track.getBoundingClientRect().bottom > 0;
  const showcaseVisible = () => { const r = showcase.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; };

  /** Jump straight to rail position v (stop units). */
  function seek(v) { cancel(); measure(); jump(top + clamp(v, 0, last) * seg); }

  measure();
  u = target;
  return { update, go, seek, measure, stateName, showcaseProgress, worldVisible, showcaseVisible, get u() { return u; }, last };
}
