// "After the world" section: the hero Norvane semi-truck on a turntable, rendered in its own small
// canvas only while the section is on screen. Studio lighting comes from three's RoomEnvironment.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isCoarse } from './stage.js';
import { buildHeroTruck } from './hero-truck.js';

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 2, 64, 64, 63);
  g.addColorStop(0, 'rgba(52,58,72,0.5)'); g.addColorStop(0.5, 'rgba(60,66,80,0.2)'); g.addColorStop(1, 'rgba(60,66,80,0)');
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
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.75;
    pmrem.dispose();
    camera = new THREE.PerspectiveCamera(20, 1, 1, 200);
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9d0dc', 0.7));
    const key = new THREE.DirectionalLight('#fff4e6', 1.7);
    key.position.set(3, 13, -16);
    scene.add(key);
    table = new THREE.Group();
    const rig = buildHeroTruck({ texture: kit.mat.clay.map, rect: kit.rect });
    rig.position.x = 3.65; // centre the rig on the turntable
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(25, 8), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.02, 0);
    table.add(rig, blob);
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
    const fit = Math.max(1, 1.5 / camera.aspect);            // step back on narrow canvases
    table.rotation.y = 0.5 + (progress - 0.5) * 0.9 + Math.sin(time * 0.35) * 0.03;
    camera.position.set(8 * fit, 4.4 * fit, -34 * fit);
    camera.lookAt(0.6, 1.9, 0);
    renderer.render(scene, camera);
    info.calls = renderer.info.render.calls; info.triangles = renderer.info.render.triangles;
  }

  return { render, info };
}
