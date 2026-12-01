// LATE FEE VIDEO — boot, state machine ("aisle" / "inspect"), render loop and the window.__site test hook.

import * as THREE from 'three';
import { ZONES, isCoarse, reducedMotion } from './config.js';
import { FILMS, SECTIONS } from './catalog.js';
import { COVER_FONTS } from './coverart.js';
import { tapeAtlas, posterAtlas } from './atlas.js';
import { signAtlas } from './signs.js';
import { buildStore } from './store.js';
import { storeUniforms } from './materials.js';
import { Tapes } from './tapes.js';
import { Walk } from './controls.js';
import { Post } from './post.js';
import { Inspect } from './inspect.js';
import { Hud } from './hud.js';
import { Interaction } from './interaction.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view'), veil = $('veil'), veilMsg = $('veilMsg'), veilBar = $('veilBar'), fade = $('fade');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const site = { ready: false, state: 'aisle', states: ['aisle', 'inspect'], go: () => Promise.resolve(), stats: () => ({ calls: 0, triangles: 0 }) };
window.__site = site;

async function progress(p, msg) {
  veilBar.style.width = `${Math.round(p * 100)}%`;
  veilMsg.textContent = msg;
  await nextFrame(); await nextFrame();
}

function fail(msg) {
  veilMsg.classList.add('err');
  veilMsg.textContent = msg;
  veilBar.parentElement.hidden = true;
}

async function loadFonts() {
  if (!document.fonts) return;
  const all = Promise.all(COVER_FONTS.map((f) => document.fonts.load(f).catch(() => null)));
  await Promise.race([all, wait(4500)]);
}

// Three render tiers. Desktop GPUs get the HDR pipeline ("desktop"); phones an 8-bit one with MSAA,
// which is cheap on their tile GPUs ("phone"); software rasterisers resolve MSAA very slowly, so they
// run 8-bit without it ("software"). For QA a tier can be forced with ?gfx=desktop|phone|software.
function pickQuality(renderer, coarse) {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tiers = {
    desktop: { msaa: 4, hdr: true, aniso: Math.min(8, maxAniso) },
    phone: { msaa: 4, hdr: false, aniso: Math.min(4, maxAniso) },
    software: { msaa: 0, hdr: false, aniso: Math.min(2, maxAniso) },
  };
  const forced = new URLSearchParams(location.search).get('gfx');
  if (tiers[forced]) return tiers[forced];
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return tiers.software;
  return coarse ? tiers.phone : tiers.desktop;
}

// Probe for WebGL 2 on a throwaway canvas first, so an unsupported device gets the message, not an error.
function hasWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (err) {
    return false;
  }
}

async function boot() {
  const closed = 'Sorry — the store is closed on this device. Late Fee Video needs WebGL 2; try a recent browser with hardware acceleration switched on.';
  if (!hasWebGL2()) { fail(closed); return; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch (err) {
    fail(closed);
    return;
  }
  const coarse = isCoarse();
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.info.autoReset = false;
  renderer.autoClear = false;

  await progress(0.12, 'LOADING TYPE…');
  await loadFonts();
  const quality = pickQuality(renderer, coarse);
  const aniso = quality.aniso;

  await progress(0.3, 'PRINTING BOX ART…');
  const atlas = tapeAtlas(aniso);
  await progress(0.5, 'HANGING POSTERS…');
  const posters = posterAtlas(aniso);
  const signs = signAtlas(aniso);
  await progress(0.66, 'STOCKING SHELVES…');
  const scene = new THREE.Scene();
  const store = buildStore({ signs, posters, aniso });
  const tapes = new Tapes(atlas);
  scene.add(store, tapes.group);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.04, 70);
  camera.rotation.order = 'YXZ';
  const walk = new Walk(camera);
  const post = new Post(renderer, quality);
  storeUniforms.uOutScale.value = post.outScale;
  const inspect = new Inspect({ renderer, camera, tapes, aniso, panel: $('panel') });
  const hud = new Hud();
  const calm = reducedMotion();

  let width = 1, height = 1;
  function resize() {
    const r = $('app').getBoundingClientRect();
    width = Math.max(1, Math.round(r.width)); height = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);
    post.setSize(width, height, pixelRatio());
    walk.setAspect(width / height);
    inspect.relayout();
  }
  resize();
  new ResizeObserver(resize).observe($('app'));
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  // ---- states ----
  const setState = (name) => { site.state = name; document.documentElement.dataset.state = name; };
  setState('aisle');
  const app = {
    busy: false,
    async crossFade(fn) {
      fade.classList.add('on'); await wait(170);
      fn();
      await nextFrame(); fade.classList.remove('on'); await wait(170);
    },
    async jump(zoneIndex, instant) {
      const i = Math.max(0, Math.min(ZONES.length - 1, zoneIndex)), s = walk.zoneStart(i);
      if (instant) return walk.flyTo(s, true);
      if (calm) return app.crossFade(() => walk.flyTo(s, true));
      return walk.flyTo(s, false);
    },
    async inspectSlot(slot, instant) {
      if (app.busy || inspect.active || slot < 0) return;
      app.busy = true; walk.frozen = true; walk.target = walk.s; setState('inspect');
      hud.hideHint();
      if (calm && !instant) await app.crossFade(() => inspect.open(slot, true));
      else await inspect.open(slot, instant);
      app.busy = false;
    },
    async go(name, opts = {}) {
      const instant = !!opts.instant;
      while (app.busy) await nextFrame();
      if (name === 'aisle') {
        if (inspect.active) {
          app.busy = true;
          if (calm && !instant) await app.crossFade(() => inspect.close(true));
          else await inspect.close(instant);
          app.busy = false;
        }
        walk.frozen = false; setState('aisle');
        if (opts.section !== undefined) {
          const id = typeof opts.section === 'number' ? opts.section : ZONES.findIndex((z) => z.left === opts.section || z.right === opts.section);
          await app.jump(id, instant);
        } else if (typeof opts.s === 'number') await walk.flyTo(opts.s, instant);
        walk.look(opts.yaw, opts.pitch);
      } else if (name === 'inspect') {
        if (inspect.active && opts.film === undefined) return;
        if (inspect.active) await app.go('aisle', { instant });
        let slot = tapes.hover;
        if (opts.film !== undefined) {
          // a specific title: stand in front of one of its face-out copies first
          const film = typeof opts.film === 'number' ? FILMS[opts.film] : FILMS.find((f) => f.id === opts.film);
          slot = film ? tapes.frontCopy(film.index) : -1;
          if (slot >= 0) { await walk.flyTo(tapes.slots[slot].s - 1.3, true); walk.update(0, frameState.time, true); camera.updateMatrixWorld(); }
        }
        if (slot < 0) slot = tapes.suggest(camera, walk.s);
        await app.inspectSlot(slot, instant);
      } else {
        throw new Error(`Unknown state "${name}". States: ${site.states.join(', ')}`);
      }
      if (instant) { walk.snapLook(); tapes.update(0, true); }
      await nextFrame(); await nextFrame();
    },
  };

  const interaction = new Interaction({ canvas, camera, walk, tapes, inspect, hud, app });
  $('prevSection').addEventListener('click', () => { if (!inspect.active) app.jump(walk.zone - 1); });
  $('nextSection').addEventListener('click', () => { if (!inspect.active) app.jump(walk.zone + 1); });
  $('putBack').addEventListener('click', () => app.go('aisle'));

  // ---- loop ----
  const clock = new THREE.Clock();
  const frameState = { time: 0, blur: 0, dim: 1, glitch: calm ? 0 : 1, tapeScene: null };
  const stats = { calls: 0, triangles: 0 };
  const gains = storeUniforms.uLightGain.value;
  let frames = 0;

  function frame() {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    frameState.time += dt;
    const t = frameState.time;
    walk.update(dt, t, calm);
    camera.updateMatrixWorld();
    interaction.update(width, height);
    tapes.cull(walk.s);
    tapes.update(dt, false);
    inspect.update(dt, calm);
    hud.update(walk.s, walk.zone, walk.yaw);
    // one tired tube further down the aisle
    if (!calm) gains[6] = 0.86 + 0.14 * Math.sin(t * 37.0) * Math.sin(t * 5.3) * (Math.sin(t * 0.9) > 0.55 ? 1 : 0.15);

    const a = inspect.amount;
    frameState.blur = a; frameState.dim = 1 - 0.78 * a;
    frameState.tapeScene = inspect.active ? inspect.scene : null;
    renderer.info.reset();
    post.render(scene, camera, frameState);
    stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
    frames++;
  }

  site.go = (name, opts) => app.go(name, opts);
  site.stats = () => ({ calls: stats.calls, triangles: stats.triangles });
  site.sections = SECTIONS.map((s) => s.id);
  site.films = FILMS.map((f) => f.id);
  Object.defineProperty(site, 'position', { get: () => walk.s });
  // Where a pickable tape currently is on screen (CSS px). The head follows the pointer, so call it
  // again after moving the mouse there, until the point stops changing; then click.
  const probe = new THREE.Vector3();
  let probeSlot = -1;
  site.tapeAt = (fresh) => {
    const stale = probeSlot < 0 || tapes.slots[probeSlot].s < walk.s + 0.4 || tapes.slots[probeSlot].s > walk.s + 4.2;
    if (fresh || stale) probeSlot = tapes.suggest(camera, walk.s);
    if (probeSlot < 0) return null;
    tapes.anchor(probeSlot, probe); probe.y -= 0.12;
    probe.project(camera);
    return { x: (probe.x * 0.5 + 0.5) * width, y: (-probe.y * 0.5 + 0.5) * height, title: FILMS[tapes.slots[probeSlot].film].title };
  };

  await progress(0.9, 'ADJUSTING TRACKING…');
  const run = () => { clock.getDelta(); renderer.setAnimationLoop(frame); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) renderer.setAnimationLoop(null); else run(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); });
  canvas.addEventListener('webglcontextrestored', run);
  run();
  while (frames < 2) await nextFrame();
  veilBar.style.width = '100%';
  veil.classList.add('gone');
  site.ready = true;
  setTimeout(() => hud.showHint(8), 500);
}

boot().catch((err) => {
  console.error(err);
  fail('Something jammed in the VCR. Reload the page to try again.');
});
