// PLACEHOLDER APARTMENT - stage 2 replaces the contents of this module and keeps its interface.
// It is the only module that knows what is inside the residence: the dollhouse, the interior,
// their lighting and every camera pose in apartment space.
//
// createApartment({ envMap, coarse, tweens }) returns:
//   scene, camera    THREE.Scene and the PerspectiveCamera this module owns. Leave scene.background
//                    null in the dollhouse: main.js paints the navy radial backdrop behind it (the
//                    dusk outlook for interiors is geometry inside this scene). Keep camera.far
//                    >= 600: during the intro the camera sits ~150-250 units from the model.
//   size             { x, y, z } bounding box of the model in scene units. The model is centred on
//                    the origin, floor at y = 0, long axis along x, glazing at -z, entry wall at +z.
//                    states.js scales it to the tower width to register it inside a storey.
//   rooms            [{ id, label }] in tab order; rooms[0] is the default interior.
//   anchor(id)       THREE.Vector3 (world space) where a room's hotspot sits; ui.js projects it
//                    with `camera` every frame to place the DOM hotspot.
//   setFloor(info)   floor data from floors.js (name, beds, baths, price...) for optional variations.
//   setView(name, { instant, duration }) -> Promise
//                    name = 'dollhouse' or a room id. A flight MUST start from the camera's current
//                    pose (states.js hands the camera over mid-air after the intro), run on the
//                    shared `tweens` clock (tweens.run honours fast-forward), and have ceiling,
//                    full-height walls and outlook in place by the time the camera is inside.
//   hold(pose|null)  external camera control: while a pose { position, target, fov } is held it is
//                    applied verbatim every update (states.js mutates it in place during the intro
//                    and outro); released by hold(null) or the next setView().
//   view             name of the current / target view.
//   pointer(nx, ny)  pointer position in -1..1: parallax tilt (dollhouse) / look-around (interior).
//   drag(dx, dy)     drag deltas in viewport fractions: limited orbit / limited yaw-pitch.
//   resize(aspect, inset)
//                    inset = { right, bottom }: fractions of the viewport covered by the side panel
//                    or the phone bottom sheet, so the dollhouse can be framed in what is left.
//   update(dt, time) called every frame while the scene is visible (dt is clamped, in seconds).
//
// Rendering notes: main.js draws this scene after the skyline with ACES tone mapping and depth
// cleared, and always passes ONE global clipping plane (renderer.clippingPlanes, apartment world
// space, normal +z) that lets the model slide out of the facade like a drawer; built-in materials
// honour it automatically, a ShaderMaterial needs `clipping: true` plus the clipping chunks.
// Budget: one shadow-casting light (map <= 2048, shadow.autoUpdate = false works well for a
// static model), merged / instanced geometry, no allocations inside update().
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, ease, damp } from './util.js';

const SIZE = { x: 20, y: 2.8, z: 9 };
const ROOMS = [
  { id: 'living', label: 'Living & Kitchen', anchor: [1, 1.1, 0.2], eye: [2.0, 1.5, 3.7], look: [-1.8, 1.1, -4.5] },
  { id: 'bedroom', label: 'Primary Bedroom', anchor: [-6.6, 1.1, -1.6], eye: [-4.6, 1.5, 0.6], look: [-8.6, 1.0, -4.5] },
  { id: 'bath', label: 'Primary Bath', anchor: [-6.4, 1.1, 2.6], eye: [-4.4, 1.5, 3.8], look: [-9, 0.9, 1.6] },
];

function duskTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#16327e');
  grad.addColorStop(0.42, '#3f78d8');
  grad.addColorStop(0.5, '#86a6e6');
  grad.addColorStop(0.52, '#24509e');
  grad.addColorStop(1, '#0d2a66');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createApartment({ envMap, coarse, tweens }) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 1200);

  const mat = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const white = mat('#f3f1ec', 0.9);
  const oak = mat('#d9b98f', 0.7);
  const cream = mat('#efe6d6', 0.95);
  const stone = mat('#e9e4da', 0.5);
  const bronze = mat('#4a3c30', 0.5, { metalness: 0.5 });
  const glass = mat('#7fa6e8', 0.1, { transparent: true, opacity: 0.28, depthWrite: false });
  const add = (geo, material, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const soft = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 3, r);

  // shell: slab, three solid walls with capped tops, glazed back wall
  const { x: W, y: H, z: D } = SIZE;
  add(box(W, 0.3, D), white, 0, -0.15, 0);
  add(box(W - 0.6, 0.02, D - 0.6), oak, 0, 0.011, 0, false);
  add(box(0.3, H, D), white, -W / 2 + 0.15, H / 2, 0);
  add(box(0.3, H, D), white, W / 2 - 0.15, H / 2, 0);
  add(box(W / 2 - 1.2, H, 0.3), white, -W / 4 - 0.6, H / 2, D / 2 - 0.15);
  add(box(W / 2 - 0.2, H, 0.3), white, W / 4 + 0.1, H / 2, D / 2 - 0.15);
  add(box(1.0, 2.2, 0.08), mat('#6a5646', 0.6), -0.7, 1.1, D / 2 - 0.15);
  for (let i = 0; i <= 10; i++) add(box(0.09, H, 0.12), bronze, -W / 2 + 0.3 + (i * (W - 0.6)) / 10, H / 2, -D / 2 + 0.1);
  add(box(W - 0.6, 0.1, 0.12), bronze, 0, H - 0.05, -D / 2 + 0.1);
  add(box(W - 0.6, H, 0.03), glass, 0, H / 2, -D / 2 + 0.1, false);
  // partitions
  add(box(0.18, H, D * 0.62), white, -4.2, H / 2, -D * 0.19);
  add(box(5.2, H, 0.18), white, -7.1, H / 2, 0.8);
  add(box(0.18, H, D * 0.6), white, 5.6, H / 2, -D * 0.2);
  // furniture stand-ins
  add(soft(2.1, 0.55, 2.3), cream, -7.4, 0.3, -2.6);
  add(soft(2.1, 0.9, 0.2, 0.06), oak, -7.4, 0.55, -3.9);
  add(box(4.2, 0.02, 3), mat('#c3a57c', 1), 0.2, 0.025, -1.2, false);
  add(soft(3, 0.72, 1.05, 0.3), cream, 0.6, 0.38, -0.5);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 32), stone, 0.2, 0.19, -1.9);
  add(box(0.1, 2.2, 3.4), oak, -4.0, 1.1, -1.4);
  add(box(0.06, 0.95, 1.7), mat('#0c0f18', 0.3), -3.92, 1.35, -1.4);
  add(soft(2.6, 0.92, 1.1, 0.04), stone, 4.0, 0.46, 1.5);
  add(box(0.65, 2.4, 3.6), oak, 5.15, 1.2, -1.9);
  add(soft(2.0, 0.55, 2.2), cream, 8.1, 0.3, -2.6);
  add(soft(1.7, 0.6, 0.8, 0.25), white, -8.4, 0.3, 2.9);

  // interior-only pieces
  const ceiling = add(box(W, 0.2, D), white, 0, H + 0.1, 0, false);
  const outlook = new THREE.Mesh(
    new THREE.CylinderGeometry(160, 160, 220, 24, 1, true, Math.PI * 0.5, Math.PI),
    new THREE.MeshBasicMaterial({ map: duskTexture(), side: THREE.BackSide, toneMapped: false })
  );
  outlook.position.set(0, 2, 0);
  scene.add(outlook);
  function setInside(on) {
    ceiling.visible = on;
    outlook.visible = on;
    key.shadow.needsUpdate = true;
  }

  scene.add(new THREE.HemisphereLight('#fff3df', '#a39a88', 2.1));
  const key = new THREE.DirectionalLight('#ffe9c8', 2.2);
  key.position.set(6, 14, 9);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.autoUpdate = false; // static scene: refreshed only when the ceiling toggles
  scene.add(key);
  setInside(false);

  // --- camera ---------------------------------------------------------------------------------
  let aspect = 16 / 9;
  const inset = { right: 0, bottom: 0 };
  const cur = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const from = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const to = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const orbit = { az: 0, el: 0, lookX: 0, lookY: 0, px: 0, py: 0, tx: 0, ty: 0 };
  let held = null;
  let flying = false;
  const api = { view: 'dollhouse' };
  const off = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();

  const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  function poseFor(name, out) {
    const room = roomById[name];
    if (room) {
      out.position.fromArray(room.eye);
      out.target.fromArray(room.look);
      out.fov = aspect < 1 ? 78 : 56;
      return out;
    }
    // three-quarter dollhouse; on portrait screens swing round so the long axis runs up the screen
    const portrait = clamp((1.25 - aspect) / 0.7);
    const az = lerp(0.42, 1.18, portrait) + orbit.az;
    const el = clamp(lerp(0.84, 0.98, portrait) + orbit.el, 0.45, 1.25);
    const fov = 30;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const spanX = Math.abs(W * Math.cos(az)) + Math.abs(D * Math.sin(az));
    const spanY = (Math.abs(W * Math.sin(az)) + Math.abs(D * Math.cos(az))) * Math.sin(el) + H * Math.cos(el);
    const dist = Math.max(
      spanX / (lerp(0.86, 0.94, portrait) * (1 - inset.right) * 2 * tan * aspect),
      spanY / (0.8 * (1 - inset.bottom) * 2 * tan)
    );
    out.target.set(0, 0.4, 0);
    out.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(out.target);
    // slide the frame so the model sits in the part of the viewport the UI leaves free
    right.set(Math.cos(az), 0, -Math.sin(az));
    up.set(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el));
    off.copy(right).multiplyScalar(inset.right * dist * tan * aspect).addScaledVector(up, -(inset.bottom - 0.04) * dist * tan);
    out.position.add(off);
    out.target.add(off);
    out.fov = fov;
    return out;
  }

  function setView(name, { instant = false, duration = 1.8 } = {}) {
    const inside = name !== 'dollhouse';
    const wasInside = api.view !== 'dollhouse';
    api.view = name;
    held = null;
    orbit.lookX = 0;
    orbit.lookY = 0;
    if (!inside) {
      orbit.az = 0;
      orbit.el = 0;
    }
    if (instant) {
      flying = false;
      setInside(inside);
      return Promise.resolve();
    }
    from.position.copy(cur.position);
    from.target.copy(cur.target);
    from.fov = cur.fov;
    flying = true;
    let swapped = inside === wasInside;
    return tweens
      .run(
        duration,
        (k) => {
          poseFor(name, to);
          cur.position.lerpVectors(from.position, to.position, k);
          cur.target.lerpVectors(from.target, to.target, Math.min(1, k * 1.15));
          cur.fov = lerp(from.fov, to.fov, k);
          if (!swapped && k > (inside ? 0.5 : 0.45)) {
            swapped = true;
            setInside(inside);
          }
        },
        { ease: ease.inOutCubic }
      )
      .then(() => {
        if (api.view === name) flying = false;
      });
  }

  function update(dt) {
    const k = damp(4, dt);
    orbit.px += (orbit.tx - orbit.px) * k;
    orbit.py += (orbit.ty - orbit.py) * k;
    if (held) {
      cur.position.copy(held.position);
      cur.target.copy(held.target);
      cur.fov = held.fov;
    } else if (!flying) {
      poseFor(api.view, cur);
    }
    camera.position.copy(cur.position);
    camera.near = held ? 2 : 0.1; // the registered intro camera sits far away
    camera.fov = cur.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.lookAt(cur.target);
    if (!held && !flying) {
      if (api.view === 'dollhouse') {
        // gentle parallax: slide the eye sideways / up around the target
        off.set(orbit.px * 1.6, -orbit.py * 1.0, 0).applyQuaternion(camera.quaternion);
        camera.position.add(off);
        camera.lookAt(cur.target);
      } else {
        camera.rotateY(-orbit.px * 0.1 - orbit.lookX);
        camera.rotateX(-orbit.py * 0.05 - orbit.lookY);
      }
    }
    camera.updateMatrixWorld();
  }

  const anchors = Object.fromEntries(ROOMS.map((r) => [r.id, new THREE.Vector3().fromArray(r.anchor)]));
  poseFor('dollhouse', cur);
  return Object.assign(api, {
    scene,
    camera,
    size: SIZE,
    rooms: ROOMS.map(({ id, label }) => ({ id, label })),
    anchor: (id) => anchors[id],
    setFloor() {},
    setView,
    hold(pose) {
      held = pose;
      if (pose) flying = false;
    },
    pointer(nx, ny) {
      orbit.tx = nx;
      orbit.ty = ny;
    },
    drag(dx, dy) {
      if (api.view === 'dollhouse') {
        orbit.az = clamp(orbit.az - dx * 2.2, -0.6, 0.6);
        orbit.el = clamp(orbit.el + dy * 1.2, -0.3, 0.3);
      } else {
        orbit.lookX = clamp(orbit.lookX - dx * 1.4, -0.7, 0.7);
        orbit.lookY = clamp(orbit.lookY - dy * 0.8, -0.25, 0.25);
      }
    },
    resize(a, frame) {
      aspect = a;
      if (frame) Object.assign(inset, frame);
    },
    update,
  });
}
