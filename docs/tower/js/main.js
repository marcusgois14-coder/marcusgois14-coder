// Gois Residence - boot, input routing, frame loop and the window.__site test hook.
import { FACADE, PLAN, ROOMS, HERO_LAND, HERO_PORT, load } from './media.js';
import { Tweens, startLoop } from './util.js';
import { createViewport } from './viewport.js';
import { createTower } from './tower.js';
import { createPicker } from './picker.js';
import { createLights } from './lights.js';
import { createPlan } from './plan.js';
import { createRooms } from './rooms.js';
import { createFlights } from './flights.js';
import { createUI } from './ui.js';
import { createStates, STATES } from './states.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reducedQuery.matches;

const vp = createViewport();
const tweens = new Tweens();
let states = null;
const go = (name, opts) => states.go(name, opts);

const tower = createTower({ vp, reduced });
const picker = createPicker({ tower, vp, onEnter: (floor) => go('floorplan', { floor }) });
const lights = createLights();
const plan = createPlan({ vp, tweens, onRoom: (room) => go('interior', { room }) });
const rooms = createRooms({ vp, tweens });
const flights = createFlights({ vp, tweens, tower, plan, rooms, lights });
const ui = createUI({
  onRoom: (room) => go('interior', { room }),
  onBackTower: () => go('tower'),
  onBackPlan: () => go('floorplan'),
});

let frameWaiters = [];
const nextFrame = () => new Promise((resolve) => frameWaiters.push(resolve));
states = createStates({ vp, tower, picker, plan, rooms, ui, flights, tweens, nextFrame, reduced });

$('hintText').textContent = matchMedia('(pointer: coarse)').matches ? 'Tap a floor to explore' : 'Hover a floor to explore';

let markReady;
const booted = new Promise((resolve) => (markReady = resolve));
const site = {
  ready: false,
  states: STATES,
  get state() {
    return states.state;
  },
  go: (name, opts) => booted.then(() => states.go(name, opts)),
  stats: () => ({ calls: 0, triangles: 0 }),
};
window.__site = site;

// --- input: one pointer stream for mouse, pen and touch --------------------------------------
const press = { id: -1, x: 0, y: 0, lx: 0, ly: 0, moved: 0, captured: false };
const live = (name) => states.state === name && !states.busy;

stage.addEventListener('pointerdown', (e) => {
  if (press.id !== -1 || !e.isPrimary || e.button > 0) return;
  Object.assign(press, { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0, captured: false });
  if (live('tower')) picker.press(e);
  else if (live('floorplan')) plan.grab();
  else if (live('interior')) rooms.grab();
});

stage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    // parallax and tilt follow the mouse, unless motion is reduced
    const k = reduced() ? 0 : 1;
    const nx = ((e.clientX / vp.w) * 2 - 1) * k;
    const ny = ((e.clientY / vp.h) * 2 - 1) * k;
    tower.pointer(nx, ny);
    plan.pointer(nx, ny);
    rooms.pointer(nx, ny);
    if (live('tower')) picker.hover(e);
  }
  if (e.pointerId !== press.id) return;
  const dx = e.clientX - press.lx;
  const dy = e.clientY - press.ly;
  press.lx = e.clientX;
  press.ly = e.clientY;
  press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x, e.clientY - press.y));
  if (states.busy) return;
  let dragging = false;
  if (states.state === 'tower') dragging = picker.drag(e, press.moved);
  else if (press.moved > 6) {
    dragging = true;
    if (states.state === 'floorplan') plan.drag(dx);
    else rooms.drag(dx, dy);
  }
  // capture only once it is a drag, so taps still reach hotspots
  if (dragging && !press.captured) {
    press.captured = true;
    stage.setPointerCapture(e.pointerId);
  }
});

const release = (e) => {
  if (e.pointerId !== press.id) return;
  press.id = -1;
  plan.release();
  rooms.release();
  // the click guard below only concerns the click this release produces
  if (press.moved >= 8) setTimeout(() => (press.moved = 0), 0);
  if (e.type !== 'pointerup' || press.moved >= 8 || states.busy) return;
  if (states.state === 'tower') picker.tap(e);
  else if (states.state === 'floorplan' && !e.target.closest('.hot')) plan.closeHots();
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', (e) => picker.leave(e));
stage.addEventListener('contextmenu', (e) => e.preventDefault());
// a drag that ended on a hotspot is not a click
stage.addEventListener(
  'click',
  (e) => {
    if (press.moved >= 8) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);

// --- layout ----------------------------------------------------------------------------------
let relayoutQueued = false;
function relayout() {
  relayoutQueued = false;
  const { w, h } = vp;
  vp.measure();
  if (vp.w !== w || vp.h !== h) states.rush();
  tower.layout();
  plan.layout();
  rooms.layout();
  picker.refresh();
  if (!states.busy && states.state === 'floorplan') {
    const p = plan.current();
    plan.place(p, 1);
    plan.placeGlow(p, 1);
  }
  if (tower.wantsSwitch()) {
    tower.prepare().then((switched) => {
      if (switched) picker.clear();
    }, () => {});
  }
}
const queueRelayout = () => {
  if (!relayoutQueued) {
    relayoutQueued = true;
    requestAnimationFrame(relayout);
  }
};
window.addEventListener('resize', queueRelayout);
window.addEventListener('orientationchange', queueRelayout);
if (document.fonts) document.fonts.ready.then(queueRelayout);

// --- frame -----------------------------------------------------------------------------------
startLoop((dt) => {
  tweens.update(dt);
  tower.update(dt, live('tower'));
  if (live('tower')) picker.update();
  plan.update(dt, live('floorplan'));
  rooms.update(dt, live('interior'));
  if (frameWaiters.length) {
    const waiters = frameWaiters;
    frameWaiters = [];
    for (const resolve of waiters) resolve();
  }
});

// --- boot: the veil stays until the hero photograph is decoded and painted --------------------
async function boot() {
  vp.measure();
  try {
    await tower.prepare();
  } catch (err) {
    $('veilNote').textContent = 'The tour could not load. Please reload the page.';
    console.warn(err);
    return;
  }
  await states.land('tower');
  await nextFrame();
  await nextFrame();
  site.ready = true;
  document.body.classList.remove('is-loading');
  markReady();
  // everything else in the background; the facade also yields the lit storey slice
  load($('facade'), FACADE.src).then((img) => lights.build(img), () => {});
  load($('planImg'), PLAN.src).catch(() => {});
  for (const r of ROOMS) rooms.load(r.id).catch(() => {});
  const other = vp.portrait ? HERO_LAND : HERO_PORT;
  load($(other === HERO_LAND ? 'heroLand' : 'heroPort'), other.src).catch(() => {});
}
boot();
