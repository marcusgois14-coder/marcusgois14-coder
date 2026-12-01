// Hero photograph: the framing every overlay derives from (one scale + offset), the ambient life
// (slow breathing zoom and pointer parallax; the water shimmer is CSS) and the stack of floor bands.
import { HERO_LAND, HERO_PORT, load } from './media.js';
import { buildStack } from './floors.js';
import { clamp, damp, layer, tf } from './util.js';

const BREATH = 0.03; // extra zoom at the top of a breath
const PERIOD = 40; // seconds for 1.00 -> 1.03 -> 1.00
const PARALLAX = 7; // px, fine pointers only

export function createTower({ vp, reduced }) {
  const group = document.getElementById('hero');
  const hero = layer(group);
  const imgs = new Map([
    [HERO_LAND, document.getElementById('heroLand')],
    [HERO_PORT, document.getElementById('heroPort')],
  ]);
  const water = document.getElementById('water');
  const runoff = document.getElementById('runoff');
  const base = { s: 1, x: 0, y: 0 };
  const P = { s: 1, x: 0, y: 0 }; // current placement: screen = P.x + P.s * image px
  const amb = { t: 0, x: 0, y: 0, tx: 0, ty: 0 };
  const anchor = { x: 0, y: 0 };
  let meta = null;
  let stack = [];
  let par = 0;

  const wanted = () => (vp.portrait ? HERO_PORT : HERO_LAND);

  // Switch to the photograph that suits the orientation once it is decoded.
  async function prepare() {
    const m = wanted();
    await load(imgs.get(m), m.src);
    if (m === meta || m !== wanted()) return false;
    meta = m;
    stack = buildStack(m);
    for (const [k, img] of imgs) img.hidden = k !== m;
    group.style.width = `${m.w}px`;
    group.style.height = `${m.h}px`;
    water.style.top = `${m.water}px`;
    water.style.height = `${m.h - m.water}px`;
    runoff.style.background = `linear-gradient(to bottom, ${m.runoff})`;
    layout();
    return true;
  }

  // Cover the viewport with the whole tower in view and centred; when covering would crop the
  // roof or the podium, fit the tower instead and let the sky and water run on past the photo.
  function layout() {
    if (!meta) return;
    const m = meta;
    const top = m.lines[0];
    const bot = m.podium.y1;
    anchor.x = (m.shaft[0] + m.shaft[1]) / 2;
    anchor.y = (top + bot) / 2;
    const tall = (bot - top) * (1 + BREATH);
    par = vp.coarse || reduced() ? 0 : PARALLAX;
    const t = vp.headerBottom + 10;
    const b = vp.h - vp.footer - 10;
    const cover = Math.max((vp.w + 2 * par) / m.w, (vp.h + 2 * par) / m.h);
    let s = cover;
    if (vp.portrait) s = Math.max(s, ((b - t) / tall) * 0.78); // portrait: a larger tower, easier to tap
    s = Math.min(s, (vp.h - 12) / tall);
    const fx = s * m.w >= vp.w + 2 * par - 0.5;
    const fy = s * m.h >= vp.h + 2 * par - 0.5;
    let x = vp.w / 2 - s * anchor.x;
    let y = clamp((t + b) / 2 - s * anchor.y, 6 - s * (anchor.y - tall / 2), vp.h - 6 - s * (anchor.y + tall / 2));
    if (fx) x = clamp(x, vp.w + par - s * m.w, -par);
    if (fy) y = clamp(y, vp.h + par - s * m.h, -par);
    base.s = s;
    base.x = x;
    base.y = y;
    group.classList.toggle('is-fit-x', !fx);
    group.classList.toggle('is-fit-y', !fy);
    update(0, false);
  }

  // live: the tower state is on screen and owns the hero layer.
  function update(dt, live) {
    if (!meta) return;
    if (live) {
      if (!reduced()) amb.t += dt;
      const k = damp(2.4, dt);
      amb.x += (amb.tx - amb.x) * k;
      amb.y += (amb.ty - amb.y) * k;
    }
    const z = 1 + BREATH * 0.5 * (1 - Math.cos((2 * Math.PI * amb.t) / PERIOD));
    P.s = base.s * z;
    P.x = base.x + base.s * anchor.x - P.s * anchor.x + amb.x * par;
    P.y = base.y + base.s * anchor.y - P.s * anchor.y + amb.y * par;
    if (live) hero.transform(tf(P.x, P.y, P.s));
  }

  return {
    prepare,
    layout,
    update,
    layer: hero,
    get P() {
      return P;
    },
    get meta() {
      return meta;
    },
    get stack() {
      return stack;
    },
    wantsSwitch: () => meta && wanted() !== meta,
    band: (floor) => stack.find((b) => b.floor === floor && b.info.enterable) || null,
    pointer(nx, ny) {
      amb.tx = -clamp(nx, -1, 1);
      amb.ty = -clamp(ny, -1, 1);
    },
    place(p) {
      hero.transform(tf(p.x, p.y, p.s));
    },
  };
}
