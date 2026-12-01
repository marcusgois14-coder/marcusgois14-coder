// Renderer, clay lighting, fog and the camera/sun rig that follows the rail sample.
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { DEG, clamp, lerp, saturate } from './util.js';

const BASE_FOV = 25, TALL_FOV = 34, TALL_DIST = 1.5; // portrait screens widen the lens and step back
const SUN_BEARING = 105, SUN_ELEVATION = 50;          // sun sits to the camera's upper left
const SHADOW_SIZE = 1024, SHADOW_DEPTH = 900;

export function isCoarse() {
  return matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse() ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.fog);
  scene.fog = new THREE.Fog(PALETTE.fog, 150, 600);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 10, 3000);
  const hemi = new THREE.HemisphereLight('#f3f6ff', '#c9d2e4', 2.12);
  const sun = new THREE.DirectionalLight('#fff4e4', 1.62);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.0006;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = SHADOW_DEPTH * 2;
  scene.add(hemi, sun, sun.target);

  let tall = 0, width = 1, height = 1;
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), centre = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function resize(w, h) {
    width = Math.max(1, w); height = Math.max(1, h);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    tall = saturate((1.5 - aspect) / 1.04);
    camera.aspect = aspect;
    camera.fov = lerp(BASE_FOV, TALL_FOV, tall);
    // on portrait screens the HUD covers the lower third: lift the picture
    if (tall > 0.02) camera.setViewOffset(width, height, 0, height * 0.115 * tall, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  /** Place camera, fog and sun for a rail sample; (px, py) are small parallax offsets in degrees. */
  function applyView(v, px, py) {
    const az = (v.az + px) * DEG, el = clamp(v.el + py, 8, 86) * DEG, ce = Math.cos(el);
    const d = v.dist * lerp(1, TALL_DIST, tall);
    camera.position.set(v.tx + d * ce * Math.cos(az), v.ty + d * Math.sin(el), v.tz + d * ce * Math.sin(az));
    camera.lookAt(v.tx, v.ty, v.tz);
    camera.near = Math.max(4, d * 0.2);
    camera.far = d + 2600;
    camera.updateProjectionMatrix();
    scene.fog.near = v.fogNear + (d - v.dist);
    scene.fog.far = v.fogFar + (d - v.dist) * 1.6;

    // sun: rotates with the rail bearing; shadow box follows the target, snapped to whole texels
    const sa = (v.az + SUN_BEARING) * DEG, se = SUN_ELEVATION * DEG, e = v.shadow * lerp(1, 1.25, tall);
    dir.set(Math.cos(se) * Math.cos(sa), Math.sin(se), Math.cos(se) * Math.sin(sa));
    right.crossVectors(UP, dir).normalize();
    up.crossVectors(dir, right);
    const texel = (2 * e) / SHADOW_SIZE;
    centre.set(v.tx, 0, v.tz);
    const cr = Math.round(centre.dot(right) / texel) * texel, cu = Math.round(centre.dot(up) / texel) * texel, cd = centre.dot(dir);
    centre.set(0, 0, 0).addScaledVector(right, cr).addScaledVector(up, cu).addScaledVector(dir, cd);
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(dir, SHADOW_DEPTH);
    sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera;
    if (sc.right !== e) { sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.updateProjectionMatrix(); }
    sun.shadow.normalBias = texel * 1.6;
  }

  return { renderer, scene, camera, sun, hemi, resize, applyView, size: () => [width, height], portrait: () => tall };
}
