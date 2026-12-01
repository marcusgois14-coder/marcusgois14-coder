// Floor-plan view: the cutaway model photograph on a CSS navy backdrop that continues its own
// background, the room hotspots (children of the plan layer, so they travel with it), a gentle
// pointer tilt on desktop and a horizontal drag-pan with inertia on portrait phones.
import { PLAN, ROOMS } from './media.js';
import { Glide, clamp, damp, layer, px } from './util.js';

const PERSPECTIVE = 1600;
// radial glow fitted to plan.jpg's own background (image px); the element spans k radii each way
const GLOW = { cx: 1390, cy: 790, rx: 1400, ry: 1060, k: 1.6 };
const W2 = PLAN.w / 2;
const H2 = PLAN.h / 2;

export function createPlan({ vp, tweens, onRoom }) {
  const $ = (id) => document.getElementById(id);
  const group = $('plan');
  const plan = layer(group);
  const img = layer($('planImg'));
  const navy = layer($('navy'));
  const glow = layer($('glow'));
  const hint = $('dragHint');
  const rest = { x: 0, y: 0, s: 1 }; // centre of the photo on screen, and its scale
  const pan = new Glide();
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let pannable = false;
  let nudge = 0;
  let hinted = false;
  let hintTimer = 0;

  Object.assign(glow.el.style, {
    width: `${2 * GLOW.rx * GLOW.k}px`,
    height: `${2 * GLOW.ry * GLOW.k}px`,
  });

  const hots = ROOMS.map((room) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hot';
    b.style.left = `${room.at[0] * PLAN.w}px`;
    b.style.top = `${room.at[1] * PLAN.h}px`;
    b.setAttribute('aria-label', `Enter ${room.label}`);
    b.innerHTML = '<span class="hot__dot"></span><span class="hot__label"></span>';
    b.lastChild.textContent = room.label;
    // the label opens toward whichever side has room on screen
    const side = () => {
      const r = b.getBoundingClientRect();
      const dot = b.classList.contains('is-left') ? r.right - 20 : r.left + 20;
      b.classList.toggle('is-left', dot + 40 + b.lastChild.scrollWidth > vp.w - 8);
    };
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') side();
    });
    b.addEventListener('click', (e) => {
      // touch: the first tap opens the label, the second enters
      const touch = e.pointerType ? e.pointerType !== 'mouse' : vp.coarse;
      if (touch && !b.classList.contains('is-open')) {
        closeHots();
        side();
        b.classList.add('is-open');
        return;
      }
      onRoom(room.id);
    });
    $('hotspots').append(b);
    return b;
  });

  function closeHots() {
    for (const b of hots) b.classList.remove('is-open');
  }

  function layout() {
    const m = PLAN.model;
    const mw = m.x1 - m.x0;
    const mh = m.y1 - m.y0;
    const mcx = (m.x0 + m.x1) / 2 - W2;
    const mcy = (m.y0 + m.y1) / 2 - H2;
    const top = vp.headerBottom + 8;
    if (vp.sheet) {
      // phone: rooms readable above the bottom sheet; the model runs wider than the screen
      const bottom = vp.h - vp.panelH - 8;
      const s = ((bottom - top) * 0.82) / mh;
      const lo = vp.w - 16 - s * (m.x1 - W2);
      const hi = 16 - s * (m.x0 - W2);
      rest.s = s;
      rest.y = (top + bottom) / 2 - s * mcy;
      pannable = lo < hi;
      rest.x = pannable ? clamp(vp.w / 2 - s * (ROOMS[0].at[0] * PLAN.w - W2), lo, hi) : vp.w / 2 - s * mcx;
      pan.limits(pannable ? lo - rest.x : 0, pannable ? hi - rest.x : 0);
    } else {
      const left = 28;
      const right = vp.w - vp.panelW - 28;
      const bottom = vp.h - 28;
      const s = Math.min((right - left) / mw, (bottom - top) / mh) * 0.97;
      rest.s = s;
      rest.x = (left + right) / 2 - s * mcx;
      rest.y = (top + bottom) / 2 - s * mcy;
      pannable = false;
      pan.limits(0, 0);
    }
    pan.stop();
    group.style.setProperty('--inv', (1 / rest.s).toFixed(4));
  }

  // p: {x, y} centre of the photo on screen, s scale, rx/ry tilt in degrees; (ox, oy) is the
  // top-left of the transformed element in photo px
  const transform = (p, ox, oy) =>
    `translate3d(${px(p.x)}px,${px(p.y)}px,0) perspective(${PERSPECTIVE}px) rotateX(${p.rx.toFixed(2)}deg) ` +
    `rotateY(${p.ry.toFixed(2)}deg) scale(${p.s.toFixed(5)}) translate(${px(ox - W2)}px,${px(oy - H2)}px)`;

  function place(p, opacity = 1) {
    plan.transform(transform(p, 0, 0));
    plan.opacity(opacity);
  }

  // the backdrop glow moves (and tilts) with the photo so the two backgrounds always coincide
  function placeGlow(p, opacity) {
    glow.transform(transform(p, GLOW.cx - GLOW.rx * GLOW.k, GLOW.cy - GLOW.ry * GLOW.k));
    navy.opacity(opacity);
  }

  const current = () => ({ x: rest.x + pan.x + nudge, y: rest.y, s: rest.s, rx: tilt.x, ry: tilt.y });

  function update(dt, live) {
    if (!live) return;
    pan.update(dt);
    const k = damp(3.5, dt);
    tilt.x += (tilt.tx - tilt.x) * k;
    tilt.y += (tilt.ty - tilt.y) * k;
    const p = current();
    place(p, 1);
    placeGlow(p, 1);
  }

  function showHint(on) {
    clearTimeout(hintTimer);
    if (on) hint.querySelector('span').textContent = 'Drag to explore the plan';
    hint.classList.toggle('is-on', on);
    if (on) hintTimer = setTimeout(() => hint.classList.remove('is-on'), 2600);
  }

  return {
    layout,
    place,
    placeGlow,
    update,
    current,
    closeHots,
    img,
    navy,
    get rest() {
      return { ...rest, rx: 0, ry: 0 };
    },
    // screen point of a room's hotspot for a placement (tilt ignored: it is a few degrees)
    anchor(id, p) {
      const r = ROOMS.find((room) => room.id === id);
      return { x: p.x + p.s * (r.at[0] * PLAN.w - W2), y: p.y + p.s * (r.at[1] * PLAN.h - H2) };
    },
    // arriving from the tower: centred on the living room, flat
    reset() {
      pan.x = 0;
      pan.v = 0;
      nudge = 0;
      tilt.x = tilt.y = tilt.tx = tilt.ty = 0;
      closeHots();
    },
    // phones: say once that the model can be dragged, with a small nudge
    invite(reduced) {
      if (!pannable || hinted) return;
      hinted = true;
      showHint(true);
      if (reduced) return;
      tweens.run(1.4, (k) => {
        nudge = -Math.sin(Math.PI * k) * Math.min(56, vp.w * 0.14);
      }, { delay: 0.35 });
    },
    pointer(nx, ny) {
      tilt.ty = clamp(nx, -1, 1) * 3.5;
      tilt.tx = -clamp(ny, -1, 1) * 2.5;
    },
    grab() {
      if (!pannable) return;
      pan.grab();
    },
    drag(dx) {
      if (!pannable || !pan.held) return;
      showHint(false);
      pan.drag(dx);
    },
    release() {
      if (pan.held) pan.release();
    },
  };
}
