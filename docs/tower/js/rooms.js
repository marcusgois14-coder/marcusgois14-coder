// Interior view: one persistent layer per room photograph, covering the viewport with a little
// overscan. Desktop follows the pointer with a slow parallax; touch drags with inertia and soft
// limits. Portrait phones start on the telling part of the room and drift once to show there is more.
import { ROOMS, load } from './media.js';
import { Glide, clamp, damp, ease, layer, smoothstep, tf } from './util.js';

const OVERSCAN = 1.07;

export function createRooms({ vp, tweens }) {
  const items = ROOMS.map((r) => {
    const img = document.getElementById(`room-${r.id}`);
    return { ...r, img, lay: layer(img), cur: { x: 0, y: 0, s: 1 } };
  });
  const gx = new Glide();
  const gy = new Glide();
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  const drift = { t: -1, amp: 0 };
  const hint = document.getElementById('dragHint');
  let active = items[0];
  let drifted = false;

  const get = (id) => items.find((i) => i.id === id) || items[0];

  // cover with overscan, centred on the room's focus
  function frame(item) {
    const s = Math.max(vp.w / item.w, vp.h / item.h) * OVERSCAN;
    const minX = vp.w - s * item.w;
    const minY = vp.h - s * item.h;
    return { s, minX, minY, x: clamp(vp.w / 2 - s * item.focus * item.w, minX, 0), y: minY / 2 };
  }

  // back to the starting view of a room
  function reset(item) {
    const f = frame(item);
    gx.limits(f.minX, 0);
    gy.limits(f.minY, 0);
    gx.x = f.x;
    gy.x = f.y;
    gx.v = gy.v = 0;
    par.x = par.y = 0;
    drift.t = -1;
    item.cur = { x: f.x, y: f.y, s: f.s };
  }

  function layout() {
    const f = frame(active);
    gx.limits(f.minX, 0);
    gy.limits(f.minY, 0);
    gx.stop();
    gy.stop();
  }

  // scale k about the screen centre, used by flights
  function place(item, k, opacity) {
    const c = item.cur;
    const cx = vp.w / 2;
    const cy = vp.h / 2;
    item.lay.transform(tf(cx - (cx - c.x) * k, cy - (cy - c.y) * k, c.s * k));
    item.lay.opacity(opacity);
  }

  function update(dt, live) {
    if (!live) return;
    const f = frame(active);
    let x;
    let y;
    if (vp.coarse) {
      gx.update(dt);
      gy.update(dt);
      x = gx.x;
      y = gy.x;
      if (drift.t >= 0) {
        drift.t += dt;
        const k = clamp(drift.t / 2.6);
        x = clamp(x - drift.amp * Math.sin(Math.PI * ease.inOutSine(k)), f.minX, 0);
        if (k >= 1) drift.t = -1;
      }
    } else {
      const k = damp(1.6, dt);
      par.x += (par.tx - par.x) * k;
      par.y += (par.ty - par.y) * k;
      x = clamp(f.x + par.x * Math.min(-f.minX / 2, 60), f.minX, 0);
      y = clamp(f.y + par.y * Math.min(-f.minY / 2, 34), f.minY, 0);
    }
    active.cur = { x, y, s: f.s };
    active.lay.transform(tf(x, y, f.s));
  }

  return {
    layout,
    place,
    update,
    reset,
    get,
    get active() {
      return active;
    },
    load: (id) => load(get(id).img, get(id).src),
    // make a room the one in front (others stay as they are until hidden)
    front(id) {
      active = get(id);
      for (const i of items) i.img.classList.toggle('is-front', i === active);
      return active;
    },
    hideOthers() {
      for (const i of items) if (i !== active) i.lay.opacity(0);
    },
    hideAll() {
      for (const i of items) i.lay.opacity(0);
    },
    // walking from one room to the next: the old one comes toward you and fades, the new settles in
    async swap(id) {
      const prev = active;
      const next = get(id);
      if (next === prev) return;
      await load(next.img, next.src);
      reset(next);
      this.front(id);
      await tweens.run(0.9, (k) => {
        place(prev, 1 + 0.07 * ease.inOutCubic(k), 1 - smoothstep(0.55, 1, k));
        place(next, 1.08 - 0.08 * ease.outCubic(k), smoothstep(0, 0.65, k));
      });
      prev.lay.opacity(0);
    },
    // portrait phones: one short drift across the room the first time
    invite(reduced) {
      if (!vp.coarse || !vp.portrait || drifted) return;
      drifted = true;
      hint.querySelector('span').textContent = 'Drag to look around';
      hint.classList.add('is-on');
      setTimeout(() => hint.classList.remove('is-on'), 2600);
      if (reduced) return;
      const f = frame(active);
      drift.amp = Math.min(vp.w * 0.32, gx.x - f.minX);
      drift.t = 0;
    },
    pointer(nx, ny) {
      par.tx = -clamp(nx, -1, 1);
      par.ty = -clamp(ny, -1, 1);
    },
    grab() {
      if (!vp.coarse) return;
      if (drift.t >= 0) {
        gx.x = active.cur.x;
        drift.t = -1;
      }
      gx.grab();
      gy.grab();
    },
    drag(dx, dy) {
      if (!gx.held) return;
      hint.classList.remove('is-on');
      gx.drag(dx);
      gy.drag(dy);
    },
    release() {
      if (gx.held) {
        gx.release();
        gy.release();
      }
    },
  };
}
