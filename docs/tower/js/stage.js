// Renderer, sizing, environment map and the frame loop (time-based, paused while hidden).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createStage(canvas) {
  const coarse = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  // three r170 needs WebGL2; asking for the context ourselves keeps the failure path quiet
  const attrs = { antialias: true, stencil: false, alpha: false, powerPreference: 'high-performance' };
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', attrs);
  } catch (err) {
    gl = null;
  }
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, ...attrs });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const size = { w: 0, h: 0, aspect: 1, dpr: 1 };
  const resizeListeners = [];
  function fit() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    if (w === size.w && h === size.h && dpr === size.dpr) return;
    size.w = w;
    size.h = h;
    size.dpr = dpr;
    size.aspect = w / h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    for (const fn of resizeListeners) fn(size);
  }

  let frame = null;
  let last = 0;
  let time = 0;
  let raf = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    // clamp: slow software renderers and tab switches must not make animations jump
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    fit();
    frame(dt, time);
  }
  function start(fn) {
    frame = fn;
    last = performance.now();
    raf = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
  }

  fit();
  return {
    renderer,
    envMap,
    size,
    coarse,
    start,
    onResize(fn) {
      resizeListeners.push(fn);
      fn(size);
    },
  };
}
