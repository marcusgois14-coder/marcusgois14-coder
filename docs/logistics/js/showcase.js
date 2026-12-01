// "After the world" section: a Norvane semi-truck on a turntable, rendered in its own small canvas
// only while the section is on screen. PLACEHOLDER MODEL: it reuses the kit tractor + trailer; swap
// buildTruck() for the detailed hero truck (chrome wheels, curtain-side trailer) without touching the rest.
import * as THREE from 'three';
import { isCoarse } from './stage.js';

function buildTruck(kit) {
  const rig = new THREE.Group();
  for (const geometry of [kit.geo.tractor, kit.geo.trailer]) rig.add(new THREE.Mesh(geometry, kit.mat.clay));
  rig.position.x = 2.35; // centre the rig on the turntable
  return rig;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 2, 64, 64, 63);
  g.addColorStop(0, 'rgba(60,66,80,0.42)'); g.addColorStop(0.55, 'rgba(60,66,80,0.16)'); g.addColorStop(1, 'rgba(60,66,80,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createShowcase({ canvas, kit }) {
  let renderer = null, scene, camera, table, w = 0, h = 0, time = 0;
  const info = { calls: 0, triangles: 0 };

  function init() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse() ? 1.5 : 2));
    renderer.setClearColor(0xffffff, 0);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(20, 1, 1, 200);
    scene.add(new THREE.HemisphereLight('#ffffff', '#cfd6e2', 2.2));
    const key = new THREE.DirectionalLight('#fff6ea', 1.7);
    key.position.set(-6, 12, -9);
    scene.add(key);
    table = new THREE.Group();
    table.add(buildTruck(kit));
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(-1.2, 0.02, 0);
    table.add(blob);
    scene.add(table);
  }

  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!renderer || (cw === w && ch === h) || !cw || !ch) return;
    w = cw; h = ch;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /** progress: 0 as the section enters the viewport, 1 as it leaves — drives the turntable parallax. */
  function render(dt, progress) {
    if (!renderer) init();
    resize();
    time += dt;
    const fit = Math.max(1, 1.55 / camera.aspect);            // step back on narrow canvases
    table.rotation.y = -0.2 + (progress - 0.5) * 0.9 + Math.sin(time * 0.35) * 0.03;
    camera.position.set(18 * fit, 5.2 * fit, -34 * fit);
    camera.lookAt(-0.6, 2.0, 0);
    renderer.render(scene, camera);
    info.calls = renderer.info.render.calls; info.triangles = renderer.info.render.triangles;
  }

  return { render, info };
}
