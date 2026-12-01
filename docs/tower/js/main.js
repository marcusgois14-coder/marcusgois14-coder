// The Marlowe - boot, input routing, render graph and the window.__site test hook.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { createSkyline } from './skyline.js';
import { createApartment } from './apartment.js';
import { createExplore } from './explore.js';
import { createUI } from './ui.js';
import { createStates, STATES } from './states.js';
import { createBackdrop, createMotionBlur } from './passes.js';
import { Tweens } from './util.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);

if (!stage) {
  document.getElementById('nogl').hidden = false;
  document.body.classList.remove('is-loading');
  window.__site = { ready: false, state: 'unsupported', states: STATES, go: () => Promise.resolve(), stats: () => ({ calls: 0, triangles: 0 }) };
} else {
  boot();
}

async function boot() {
  // canvas-drawn textures and tooltip metrics need the web fonts (or their fallbacks) settled
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);

  const { renderer, size, coarse } = stage;
  const tweens = new Tweens();
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

  // what the frame is made of; the state machine drives these
  const view = {
    skyline: true,
    apartment: false,
    backdrop: 0, // navy backdrop opacity over the skyline
    blur: 0, // vertical motion blur of the skyline (fraction of viewport height)
    clip: new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6),
  };
  const clipList = [view.clip];
  const noClip = [];

  const skyline = createSkyline();
  const apartment = createApartment({ envMap: stage.envMap, coarse, tweens });
  const backdrop = createBackdrop();
  const blur = createMotionBlur();

  let frameWaiters = [];
  const nextFrame = () => new Promise((resolve) => frameWaiters.push(resolve));

  let states = null;
  const ui = createUI({
    rooms: apartment.rooms,
    coarse,
    onRoom: (id) => states.go('interior', { room: id }),
    onBackTower: () => states.go('tower'),
    onBackPlan: () => states.go('floorplan'),
  });
  const explore = createExplore({
    skyline,
    size,
    coarse,
    onEnter: (floor) => states.go('floorplan', { floor }),
  });
  states = createStates({
    skyline,
    apartment,
    explore,
    ui,
    tweens,
    view,
    nextFrame,
    reduced: () => reducedQuery.matches,
  });

  // how much of the viewport the floor-plan panel covers (side card or bottom sheet)
  const panel = document.getElementById('panel');
  const inset = { right: 0, bottom: 0 };
  stage.onResize((s) => {
    const sheet = panel.offsetWidth > s.w * 0.7;
    inset.right = sheet ? 0 : (panel.offsetWidth / s.w) * 0.55;
    inset.bottom = sheet ? panel.offsetHeight / s.h : 0;
    skyline.resize(s.aspect, s.h);
    apartment.resize(s.aspect, inset);
    states.refit();
  });

  // --- input -----------------------------------------------------------------------------------
  const press = { id: -1, x: 0, y: 0, lastX: 0, lastY: 0, moved: 0 };
  const track = (e) => {
    const nx = (e.clientX / size.w) * 2 - 1;
    const ny = (e.clientY / size.h) * 2 - 1;
    skyline.pointer(nx, ny);
    apartment.pointer(nx, ny);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (press.id !== -1) return;
    press.id = e.pointerId;
    press.x = press.lastX = e.clientX;
    press.y = press.lastY = e.clientY;
    press.moved = 0;
    canvas.setPointerCapture(e.pointerId);
    ui.closeHotspots();
  });
  canvas.addEventListener('pointermove', (e) => {
    track(e);
    if (e.pointerId === press.id) {
      const dx = e.clientX - press.lastX;
      const dy = e.clientY - press.lastY;
      press.lastX = e.clientX;
      press.lastY = e.clientY;
      press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x, e.clientY - press.y));
      if (states.state !== 'tower' && !states.busy) apartment.drag(dx / size.w, dy / size.h);
    }
    if (states.state === 'tower') explore.hover(e);
  });
  const release = (e) => {
    if (e.pointerId !== press.id) return;
    press.id = -1;
    if (e.type === 'pointerup' && press.moved < 9 && states.state === 'tower') explore.tap(e);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', (e) => explore.leave(e));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // --- frame -----------------------------------------------------------------------------------
  function render() {
    renderer.info.reset();
    renderer.clear();
    if (view.skyline) {
      renderer.toneMapping = THREE.NoToneMapping;
      if (view.blur > 0.003) blur.render(renderer, skyline.scene, skyline.camera, view.blur, size);
      else renderer.render(skyline.scene, skyline.camera);
    }
    if (view.apartment || view.backdrop > 0.003) {
      renderer.toneMapping = THREE.NoToneMapping;
      backdrop.render(renderer, view.skyline ? view.backdrop : 1, size.aspect);
    }
    if (view.apartment) {
      renderer.clearDepth();
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.clippingPlanes = clipList;
      renderer.render(apartment.scene, apartment.camera);
      renderer.clippingPlanes = noClip;
    }
  }

  const site = {
    ready: false,
    states: STATES,
    get state() {
      return states.state;
    },
    go: (name, opts) => states.go(name, opts),
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
  window.__site = site;

  // Warm-up: draw the apartment once behind the loading veil so its shaders and shadow map are
  // ready, then show the tower. "ready" flips after the first real hero frame has been presented.
  states.go('floorplan', { instant: true });
  let frames = 0;
  stage.start((dt, time) => {
    tweens.update(dt);
    if (view.skyline) {
      skyline.update(dt, time, states.state === 'tower' && !states.busy);
      explore.update(dt);
    }
    if (view.apartment) {
      apartment.update(dt, time);
      if (states.state === 'floorplan') ui.placeHotspots(apartment, size);
    }
    render();

    frames++;
    if (frames === 1) states.go('tower', { instant: true });
    if (frames === 3) {
      site.ready = true;
      document.body.classList.remove('is-loading');
    }
    if (frameWaiters.length) {
      const waiters = frameWaiters;
      frameWaiters = [];
      for (const resolve of waiters) resolve();
    }
  });
}
