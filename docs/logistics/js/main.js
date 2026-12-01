// Boot: renderer, atlas, world, rail, scroll, HUD, render loop and the window.__site test hook.
import { STATES } from './config.js';
import { createStage } from './stage.js';
import { createAtlas } from './atlas.js';
import { createKit } from './kit.js';
import { createWorld } from './world.js';
import { createRail } from './rail.js';
import { createScroll } from './scroll.js';
import { createUI } from './ui.js';
import { createShowcase } from './showcase.js';
import { damp } from './util.js';

const $ = (s) => document.querySelector(s);
const site = { ready: false, state: 'road', states: STATES, go: () => Promise.reject(new Error('not ready')), stats: () => ({ calls: 0, triangles: 0 }) };
window.__site = site;

function fontsReady() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const load = Promise.all([document.fonts.load('800 64px Outfit'), document.fonts.load('300 16px Outfit')]).then(() => document.fonts.ready);
  return Promise.race([load, new Promise((r) => setTimeout(r, 3500))]).catch(() => {});
}

async function boot() {
  let stage;
  try { stage = createStage($('#world')); } catch (err) {
    document.body.classList.remove('is-loading');
    document.body.classList.add('no-webgl');
    $('#nogl').hidden = false;
    return;
  }
  await fontsReady();
  const { renderer, scene, camera } = stage;
  const kit = createKit(createAtlas(renderer));
  const world = createWorld({ scene, kit });
  const rail = createRail();
  const stageEl = $('#stage');
  const scroll = createScroll({ track: $('#track'), stage: stageEl, showcase: $('#showcase'), veil: $('#fogveil'), stops: rail.stops, states: STATES });
  const ui = createUI({ scroll, stops: rail.stops, camera, groundY: world.groundY });
  const showcase = createShowcase({ canvas: $('#truck'), kit });

  let raf = 0, last = performance.now(), time = 0, worldCalls = 0, worldTris = 0, worldOn = false, truckOn = false;
  // Resizing clears the canvas, so redraw at once: a collapsing URL bar or a rotation never shows a blank frame.
  const fit = () => {
    stage.resize(stageEl.clientWidth, stageEl.clientHeight); ui.resize(); scroll.measure();
    if (worldOn) renderer.render(scene, camera);
  };
  new ResizeObserver(fit).observe(stageEl);
  window.addEventListener('orientationchange', fit);
  fit();

  // pointer parallax (fine pointers only): a couple of degrees of orbit
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let mx = 0, my = 0, px = 0, py = 0;
  if (fine) window.addEventListener('pointermove', (e) => { mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1; }, { passive: true });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    const u = scroll.update(dt);
    worldOn = scroll.worldVisible();
    truckOn = scroll.showcaseVisible();
    site.state = scroll.stateName();
    if (worldOn) {
      px = damp(px, mx * -2.2, 3, dt); py = damp(py, my * 1.1, 3, dt);
      stage.applyView(rail.sample(u, stage.portrait()), px, py);
      world.update(time, u);
      renderer.render(scene, camera);
      worldCalls = renderer.info.render.calls; worldTris = renderer.info.render.triangles;
      ui.update(u, site.state);
    }
    if (truckOn) showcase.render(dt, scroll.showcaseProgress());
    if (!site.ready) { site.ready = true; document.body.classList.remove('is-loading'); }
  }
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });

  site.go = (name, opts) => scroll.go(name, opts);
  site.stats = () => ({
    calls: (worldOn ? worldCalls : 0) + (truckOn ? showcase.info.calls : 0),
    triangles: (worldOn ? worldTris : 0) + (truckOn ? showcase.info.triangles : 0),
  });
  site.seek = (u) => scroll.seek(u); // test aid: jump to any rail position (0..5)
  renderer.compile(scene, camera);
  raf = requestAnimationFrame(frame);
}

boot();
