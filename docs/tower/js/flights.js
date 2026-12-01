// The camera moves between states. Each flight animates transform, opacity and (mid-flight only)
// blur of the persistent stage layers on the shared tween clock; settle() then puts every layer
// exactly where the target state wants it.
import { FACADE, PLAN, load } from './media.js';
import { clamp, ease, layer, lerp, px, smoothstep, tf } from './util.js';

// facade.jpg's edges are feathered by these fractions of its width / height (CSS mask)
const FEATHER_X = 0.09;
const FEATHER_Y = 0.06;
const FCX = (FACADE.x0 + FACADE.x1) / 2;
const FCY = (FACADE.y0 + FACADE.y1) / 2;
const MODEL_W = PLAN.model.x1 - PLAN.model.x0;
const ROOM_ZOOM = 2.3;
const TILT = 52; // degrees the model is tipped back while it unfolds out of the slab

export function createFlights({ vp, tweens, tower, plan, rooms, lights }) {
  const $ = (id) => document.getElementById(id);
  const facadeImg = $('facade');
  const planImg = $('planImg');
  const facade = layer(facadeImg);
  const slice = layer($('slice'));
  const shadow = layer($('sliceShadow'));
  const planLayer = layer($('plan'));
  const fly = (on, ...lays) => {
    for (const l of lays) l.el.style.willChange = on ? 'transform, opacity' : '';
  };

  // facade.jpg at the end of the push-in: the storey centred, its feathered edges off screen
  function facadeRest() {
    const ax = vp.w / 2;
    const ay = vp.h / 2;
    const ex = FACADE.w * FEATHER_X;
    const ey = FACADE.h * FEATHER_Y;
    const s =
      1.004 *
      Math.max(ax / (FCX - ex), (vp.w - ax) / (FACADE.w - ex - FCX), ay / (FCY - ey), (vp.h - ay) / (FACADE.h - ey - FCY));
    return { s, x: ax - s * FCX, y: ay - s * FCY, ax, ay };
  }

  // The push-in as one camera, e = 0 hero at rest .. e = 1 facade at rest. facade.jpg is registered
  // on the chosen storey with one uniform ratio (weighted toward the tower's width, the strongest
  // outline), so both photos move as a single picture.
  function cameraPath(band) {
    const m = tower.meta;
    const P0 = { ...tower.P };
    const F = facadeRest();
    const rh = (band.y1 - band.y0) / (FACADE.y1 - FACADE.y0);
    const rw = (m.shaft[1] - m.shaft[0]) / (FACADE.x1 - FACADE.x0);
    const r = Math.pow(rh, 0.35) * Math.pow(rw, 0.65);
    const zB = Math.min(2.4, (F.s / (P0.s * r)) * 0.85); // hand over before the hero turns soft
    return { P0, F, r, hx: (m.shaft[0] + m.shaft[1]) / 2, hy: (band.y0 + band.y1) / 2, lnZ: Math.log(F.s / (P0.s * r)), zA: zB * 0.55, zB };
  }

  function camera(c, e, blur) {
    const z = Math.exp(c.lnZ * e);
    const ax = lerp(c.P0.x + c.P0.s * c.hx, c.F.ax, e);
    const ay = lerp(c.P0.y + c.P0.s * c.hy, c.F.ay, e);
    const s = c.P0.s * z;
    tower.place({ x: ax - s * c.hx, y: ay - s * c.hy, s });
    tower.layer.blur(blur, s);
    const sf = s * c.r;
    facade.transform(tf(ax - sf * FCX, ay - sf * FCY, sf));
    facade.opacity(smoothstep(c.zA, c.zB, z));
    // facade.jpg's sky is a shade darker than the hero's: lifted while both are on screen
    const lift = 1 + 0.08 * (1 - smoothstep(0.72, 1, e));
    facade.blur(blur, sf, lift > 1.001 ? `brightness(${lift.toFixed(3)})` : '');
  }

  // The storey slice, `lift` scaling it about its centre; `toward` (a plan placement) and `cross`
  // morph it onto the model's footprint while the two cross-fade.
  function sliceRect(F) {
    const { w, h } = lights.size;
    return { cx: F.x + F.s * (FACADE.x0 + w / 2), cy: F.y + F.s * (FACADE.y0 + h / 2), w: F.s * w, h: F.s * h };
  }
  function placeSlice(F, lift, toward, cross) {
    const S = sliceRect(F);
    const k = 1 + 0.07 * lift;
    const w = lerp(S.w * k, toward.s * MODEL_W, cross);
    const cx = lerp(S.cx, toward.x, cross);
    const cy = lerp(S.cy - vp.h * 0.025 * lift, toward.y, cross);
    const s = (F.s * w) / S.w;
    const h = (S.h * w) / S.w;
    slice.transform(tf(cx - w / 2, cy - h / 2, s));
    slice.opacity(1 - cross);
    // soft shadow under the lifted slab
    const o = 0.55 * lift * (1 - cross);
    shadow.opacity(o);
    if (o > 0) shadow.transform(`translate3d(${px(cx - 50)}px,${px(cy + h * (0.5 + 0.5 * lift) - 50)}px,0) scale(${px(w / 90)},${px((h * 0.9) / 100)})`);
  }

  const tipped = (to) => ({ x: to.x, y: to.y, s: to.s, rx: to.rx, ry: to.ry });
  const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t), rx: lerp(a.rx, b.rx, t), ry: lerp(a.ry, b.ry, t) });

  async function ensureFacade() {
    await Promise.all([load(facadeImg, FACADE.src), load(planImg, PLAN.src)]);
    lights.build(facadeImg);
  }

  // tower -> floorplan: push in, light the storey, lift it out and unfold it into the model
  async function toPlan(band) {
    await ensureFacade();
    plan.reset();
    plan.layout();
    const c = cameraPath(band);
    const F = c.F;
    fly(true, tower.layer, facade);
    tower.layer.opacity(1);
    await tweens.run(1.1, (k) => camera(c, ease.inOutCubic(k), 2.4 * Math.sin(Math.PI * k) ** 2));
    tower.layer.opacity(0);
    tower.layer.filter('none');
    fly(false, tower.layer);

    fly(true, slice, planLayer);
    placeSlice(F, 0, plan.rest, 0);
    await tweens.run(0.5, (k) => lights.set(k), { ease: ease.outCubic });

    const end = plan.rest;
    const S = sliceRect(F);
    const start = { x: S.cx, y: S.cy, s: end.s * 0.8, rx: TILT, ry: 0 };
    await tweens.run(1.4, (k) => {
      const lift = ease.outCubic(clamp(k / 0.42));
      const drop = ease.inCubic(clamp((k - 0.04) / 0.6));
      const p = mix(start, end, ease.inOutCubic(clamp((k - 0.3) / 0.7)));
      facade.transform(tf(F.x, F.y + vp.h * 0.18 * drop, F.s));
      facade.blur(10 * drop, F.s);
      facade.opacity(1 - smoothstep(0.25, 0.7, k));
      plan.placeGlow(p, smoothstep(0.04, 0.5, k));
      plan.place(p, smoothstep(0.34, 0.58, k));
      placeSlice(F, lift, p, smoothstep(0.36, 0.64, k));
    });
    fly(false, facade, slice, planLayer);
  }

  // floorplan -> tower: the model folds back into the lit slab, the facade rises around it,
  // the lights go out and the camera pulls back to the hero
  async function toTower(band) {
    await ensureFacade();
    tower.update(0, false);
    const c = cameraPath(band);
    const F = c.F;
    const from = plan.current();
    const S = sliceRect(F);
    const end = { x: S.cx, y: S.cy, s: plan.rest.s * 0.8, rx: TILT, ry: 0 };
    fly(true, facade, slice, planLayer);
    tower.layer.opacity(0);
    await tweens.run(1.15, (k) => {
      const p = mix(tipped(from), end, ease.inOutCubic(clamp(k / 0.6)));
      const rise = 1 - ease.outCubic(clamp((k - 0.26) / 0.6));
      const seat = 1 - ease.inOutCubic(clamp((k - 0.55) / 0.45));
      plan.place(p, 1 - smoothstep(0.28, 0.54, k));
      plan.placeGlow(p, 1 - smoothstep(0.35, 0.9, k));
      facade.transform(tf(F.x, F.y + vp.h * 0.18 * rise, F.s));
      facade.blur(10 * rise, F.s);
      facade.opacity(smoothstep(0.3, 0.72, k));
      placeSlice(F, seat, p, 1 - smoothstep(0.26, 0.56, k));
      lights.set(1, 1 - smoothstep(0.8, 1, k));
    });
    slice.opacity(0);
    shadow.opacity(0);
    lights.set(0);
    plan.place(from, 0);
    plan.navy.opacity(0);
    fly(false, slice, planLayer);
    fly(true, tower.layer);
    tower.layer.opacity(1);
    await tweens.run(0.9, (k) => camera(c, 1 - ease.inOutCubic(k), 2.2 * Math.sin(Math.PI * k) ** 2));
    fly(false, tower.layer, facade);
  }

  // the plan zooms into a hotspot while the room arrives from a little closer and settles
  function roomFlight(item, from, k, inward) {
    const A = plan.anchor(item.id, from);
    const e = inward ? ease.inOutCubic(clamp(k / 0.9)) : 1 - ease.inOutCubic(clamp((k - 0.05) / 0.95));
    const z = Math.pow(ROOM_ZOOM, e);
    const ax = lerp(A.x, vp.w / 2, e);
    const ay = lerp(A.y, vp.h / 2, e);
    const p = { x: ax + (from.x - A.x) * z, y: ay + (from.y - A.y) * z, s: from.s * z, rx: from.rx * (1 - e), ry: from.ry * (1 - e) };
    plan.place(p, 1);
    plan.img.blur(14 * smoothstep(0.08, 0.8, e), p.s);
    return p;
  }

  async function toRoom(id) {
    await rooms.load(id);
    const item = rooms.get(id);
    rooms.reset(item);
    rooms.front(id);
    const from = plan.current();
    fly(true, planLayer, item.lay);
    await tweens.run(1.8, (k) => {
      const p = roomFlight(item, from, k, true);
      plan.placeGlow(p, 1 - smoothstep(0.62, 0.86, k));
      rooms.place(item, 1.12 - 0.12 * ease.outCubic(clamp((k - 0.22) / 0.78)), smoothstep(0.25, 0.72, k));
    });
    fly(false, planLayer, item.lay);
  }

  async function fromRoom() {
    await load(planImg, PLAN.src);
    const item = rooms.active;
    const to = plan.current();
    fly(true, planLayer, item.lay);
    await tweens.run(1.6, (k) => {
      const p = roomFlight(item, to, k, false);
      plan.placeGlow(p, 1);
      rooms.place(item, 1 + 0.12 * ease.inCubic(clamp(k / 0.7)), 1 - smoothstep(0.12, 0.55, k));
    });
    fly(false, planLayer, item.lay);
  }

  // Put every layer where `name` wants it (also the landing of every flight and of instant jumps).
  async function settle(name, roomId, resetRoom) {
    if (name === 'floorplan') await load(planImg, PLAN.src);
    if (name === 'interior') await rooms.load(roomId);
    facade.opacity(0);
    facade.filter('none');
    slice.opacity(0);
    shadow.opacity(0);
    lights.set(0);
    tower.layer.filter('none');
    tower.layer.opacity(name === 'tower' ? 1 : 0);
    if (name === 'tower') tower.update(0, true);
    plan.img.filter('none');
    const p = plan.current();
    plan.place(p, name === 'floorplan' ? 1 : 0);
    plan.placeGlow(p, name === 'floorplan' ? 1 : 0);
    if (name === 'interior') {
      const item = rooms.front(roomId);
      if (resetRoom) rooms.reset(item);
      rooms.place(item, 1, 1);
      rooms.hideOthers();
    } else {
      rooms.hideAll();
    }
  }

  // everything a state needs is decoded (used before cross-fades)
  async function prepare(name, roomId) {
    if (name === 'floorplan') await load(planImg, PLAN.src);
    if (name === 'interior') await rooms.load(roomId);
  }

  return { toPlan, toTower, toRoom, fromRoom, settle, prepare };
}
