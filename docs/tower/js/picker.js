// Floor picking on the hero: storey highlight, pearl marker, hairline leader and the navy card,
// all derived from the hero placement. Mouse: hover shows, click enters. Touch: a tap selects
// (sliding a finger along the tower scrubs), tapping the card, its Explore button or the same
// storey again enters, tapping elsewhere clears.
import { clamp, px } from './util.js';

export function createPicker({ tower, vp, onEnter }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    band: $('band'),
    marker: $('marker'),
    leader: $('leader'),
    tip: $('tip'),
    word: $('tipWord'),
    num: $('tipNum'),
    title: $('tipTitle'),
    meta: $('tipMeta'),
    badge: $('tipBadge'),
    stage: $('stage'),
  };
  let band = null;
  let pinned = false;
  let enabled = false;
  let py = null; // pointer height while hovering
  let ref = 1; // hero scale the band element was sized at
  let tipW = 0;
  let tipH = 0;
  let pressOnTower = false;
  let scrubbing = false;

  function hit(x, y, tol) {
    const P = tower.P;
    const ix = (x - P.x) / P.s;
    const iy = (y - P.y) / P.s;
    const t = tol / P.s;
    for (const b of tower.stack) if (iy >= b.y0 && iy < b.y1 && ix >= b.x0 - t && ix <= b.x1 + t) return b;
    return null;
  }

  function nearest(y) {
    const iy = (y - tower.P.y) / tower.P.s;
    const st = tower.stack;
    return st.find((b) => iy < b.y1) || st[st.length - 1];
  }

  function fill(b) {
    const i = b.info;
    el.word.textContent = i.word;
    el.num.textContent = i.label;
    el.title.textContent = i.name;
    el.meta.textContent = i.meta;
    el.badge.textContent = i.badge;
    el.badge.classList.toggle('is-muted', i.status !== 'available');
    el.tip.classList.toggle('can-enter', i.enterable);
    el.tip.setAttribute('aria-label', i.enterable ? `Explore ${i.word} ${i.label}, ${i.name}` : `${i.word} ${i.label}, ${i.name}`);
  }

  // The band is sized at the current scale; per frame only a transform follows the breathing.
  function size() {
    if (!band) return;
    const P = tower.P;
    ref = P.s;
    el.band.style.width = `${px(P.s * (band.x1 - band.x0))}px`;
    el.band.style.height = `${px(P.s * (band.y1 - band.y0))}px`;
    el.tip.classList.toggle('is-pinned', pinned);
    tipW = el.tip.offsetWidth;
    tipH = el.tip.offsetHeight;
  }

  let sized = '';
  function select(b, y = null, force = false) {
    if (b !== band) {
      band = b;
      if (b) fill(b);
    }
    py = y;
    const on = !!band && enabled;
    const key = on ? `${band.floor}|${pinned}` : '';
    if (on && (force || key !== sized)) size();
    sized = key;
    for (const n of [el.band, el.marker, el.leader, el.tip]) n.classList.toggle('is-on', on);
    el.tip.classList.toggle('is-pinned', on && pinned);
    el.stage.style.cursor = on && !pinned && band.info.enterable ? 'pointer' : '';
    if (on) position();
  }

  function clear() {
    pinned = false;
    select(null);
  }

  function position() {
    const P = tower.P;
    const b = band;
    const L = P.x + P.s * b.x0;
    const R = P.x + P.s * b.x1;
    const T = P.y + P.s * b.y0;
    const B = P.y + P.s * b.y1;
    el.band.style.transform = `translate3d(${px(L)}px,${px(T)}px,0) scale(${(P.s / ref).toFixed(5)})`;
    const gap = clamp(vp.w * 0.028, 22, 44);
    const top = vp.headerBottom + 4;
    const bottom = vp.h - vp.footer - 8;
    let my = py === null ? (T + B) / 2 : clamp(py, T + 2, B - 2);
    let mx;
    let tx;
    let ty;
    let lead;
    const right = R + gap + tipW + 14 <= vp.w;
    if (right || L - gap - tipW - 14 >= 0) {
      // beside the tower, the leader running level from the shaft edge
      ty = clamp(my - tipH / 2, top, bottom - tipH);
      my = clamp(my, Math.max(T + 2, ty + 10), Math.min(B - 2, ty + tipH - 10));
      mx = right ? R : L;
      tx = right ? R + gap : L - gap - tipW;
      lead = [right ? R : L - gap, my, gap, 1];
    } else {
      // over the tower, above or below the storey so it is never covered
      const cx = (L + R) / 2;
      tx = clamp(cx - tipW / 2, 12, vp.w - tipW - 12);
      const below = bottom - B >= tipH + gap || bottom - B > T - top;
      ty = below ? B + gap : T - gap - tipH;
      mx = cx;
      my = below ? B : T;
      lead = [cx, below ? B : T - gap, 1, gap];
    }
    el.marker.style.transform = `translate3d(${px(mx)}px,${px(my)}px,0)`;
    el.leader.style.transform = `translate3d(${px(lead[0])}px,${px(lead[1])}px,0) scale(${px(lead[2])},${px(lead[3])})`;
    el.tip.style.transform = `translate3d(${Math.round(tx)}px,${Math.round(ty)}px,0)`;
  }

  function enter() {
    if (enabled && band && band.info.enterable) onEnter(band.floor);
  }
  el.tip.addEventListener('click', enter);

  return {
    hover(e) {
      if (enabled && !pinned && e.pointerType === 'mouse') select(hit(e.clientX, e.clientY, 4), e.clientY);
    },
    leave(e) {
      if (enabled && !pinned && e.pointerType === 'mouse') select(null);
    },
    press(e) {
      scrubbing = false;
      pressOnTower = enabled && e.pointerType !== 'mouse' && !!hit(e.clientX, e.clientY, 18);
    },
    // a finger pressed on the tower and moved: the selection follows it; true when consumed
    drag(e, dist) {
      if (!pressOnTower || (!scrubbing && dist < 10)) return false;
      scrubbing = true;
      pinned = true;
      select(nearest(e.clientY));
      return true;
    },
    tap(e) {
      if (!enabled) return;
      if (e.pointerType === 'mouse') {
        const b = hit(e.clientX, e.clientY, 4);
        if (b && b.info.enterable) onEnter(b.floor);
        return;
      }
      if (scrubbing) return;
      const b = hit(e.clientX, e.clientY, 18);
      if (!b) return clear();
      if (pinned && b === band) return enter();
      pinned = true;
      select(b);
    },
    update() {
      if (band && enabled) position();
    },
    refresh() {
      if (band && enabled) select(band, py, true);
    },
    clear,
    setEnabled(on) {
      enabled = on;
      if (!on) {
        pinned = false;
        select(band);
      }
    },
  };
}
