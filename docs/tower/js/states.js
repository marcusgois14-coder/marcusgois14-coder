// State machine: "tower" (skyline hero), "floorplan" (dollhouse) and "interior" (inside a room),
// with the flights between them. All animation runs on the shared Tweens clock.
import * as THREE from 'three';
import { T, floorSpan, floorInfo, DEFAULT_FLOOR } from './floors.js';
import { makeShot, copyShot, lerpShot } from './rig.js';
import { ease, lerp, smoothstep } from './util.js';

export const STATES = ['tower', 'floorplan', 'interior'];

export function createStates({ skyline, apartment, explore, ui, tweens, view, reduced, nextFrame }) {
  const { hero, sway } = skyline;
  let state = 'tower';
  let floor = DEFAULT_FLOOR;
  let room = apartment.rooms[0].id;
  let busy = false;
  let chain = Promise.resolve();

  const shotA = makeShot();
  const shotB = makeShot();
  // pose handed to the apartment camera while the model is registered inside the tower
  const pose = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const poseA = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const poseB = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const origin = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const fade = document.getElementById('fade');

  const setUI = (name) => {
    document.body.dataset.ui = name;
  };
  const setState = (name) => {
    state = name;
    document.body.dataset.state = name;
  };

  // The apartment model is scaled to the tower's width and centred on the chosen storey;
  // zOff slides it along the tower's depth axis (negative = inside, positive = floating in front).
  const modelScale = () => (T.BODY_W * 0.94) / apartment.size.x;
  const zInside = () => -(modelScale() * apartment.size.z * 0.5 + 0.6);
  const zOutside = () => modelScale() * apartment.size.z * 0.5 + 7;
  function registered(out, shot, zOff) {
    const s = modelScale();
    const span = floorSpan(floor);
    origin.set(0, (span.y0 + span.y1) / 2 - (s * apartment.size.y) / 2, zOff);
    out.position.copy(shot.pos).sub(origin).divideScalar(s);
    out.target.copy(shot.tgt).sub(origin).divideScalar(s);
    out.fov = THREE.MathUtils.radToDeg(2 * Math.atan(shot.tanF));
    // clip everything still behind the facade plane (z = 0 in tower space)
    view.clip.constant = zOff / s;
    return out;
  }
  const clipOff = () => {
    view.clip.constant = 1e6;
  };

  // --- end states (also used for instant jumps) ------------------------------------------------
  function applyTower() {
    view.skyline = true;
    view.apartment = false;
    view.backdrop = 0;
    view.blur = 0;
    clipOff();
    apartment.hold(null);
    skyline.heroShot(skyline.shot);
    sway.amount = 1;
    hero.setSelected(0, 0);
    explore.state.fade = 1;
    explore.clear();
    explore.snap();
    explore.setEnabled(true);
    setState('tower');
    setUI('tower');
  }

  function applyApartment() {
    view.skyline = false;
    view.apartment = true;
    view.backdrop = 1;
    view.blur = 0;
    clipOff();
    hero.setSelected(0, 0);
    explore.setEnabled(false);
    explore.clear();
    explore.snap();
    apartment.hold(null);
    const info = floorInfo(floor);
    apartment.setFloor(info);
    ui.setFloor(info);
  }

  function applyFloorplan() {
    applyApartment();
    apartment.setView('dollhouse', { instant: true });
    ui.closeHotspots();
    setState('floorplan');
    setUI('floorplan');
  }

  function applyInterior() {
    applyApartment();
    apartment.setView(room, { instant: true });
    ui.setRoom(room);
    setState('interior');
    setUI('interior');
  }

  // --- flights ---------------------------------------------------------------------------------
  async function intro() {
    const info = floorInfo(floor);
    setUI('none');
    if (explore.state.floor !== floor) explore.show(floor);
    explore.setEnabled(false);
    apartment.setFloor(info);
    ui.setFloor(info);
    copyShot(shotA, skyline.shot);
    skyline.zoomShot(shotB, floor);
    const sway0 = sway.amount;

    // 1. push in on the facade; the storey lights up as the camera arrives
    await Promise.all([
      tweens.run(1.0, (k) => {
        lerpShot(skyline.shot, shotA, shotB, k);
        sway.amount = sway0 * (1 - k);
      }, { ease: ease.inOutCubic }),
      tweens.run(0.55, (k) => hero.setSelected(floor, k), { delay: 0.62, ease: ease.outCubic }),
      tweens.run(0.3, (k) => { explore.state.fade = 1 - k; }, { delay: 0.8 }),
    ]);

    // 2. the storey slides out of the facade as the apartment model
    apartment.setView('dollhouse', { instant: true });
    apartment.hold(registered(pose, skyline.shot, zInside()));
    view.apartment = true;
    await tweens.run(0.55, (k) => registered(pose, skyline.shot, lerp(zInside(), zOutside(), k)), { ease: ease.inOutCubic });

    // 3. the tower drops away into navy while the camera rises to the three-quarter view
    clipOff();
    const fly = apartment.setView('dollhouse', { duration: 1.3 });
    tweens.run(0.35, () => {}, { delay: 0.75 }).then(() => setUI('floorplan'));
    await tweens.run(0.75, (k) => {
      const rise = 190 * k;
      skyline.shot.pos.y = shotB.pos.y + rise;
      skyline.shot.tgt.y = shotB.tgt.y + rise;
      view.blur = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.16;
      view.backdrop = smoothstep(0.1, 1, k);
    }, { ease: ease.inCubic });
    view.skyline = false;
    view.blur = 0;
    view.backdrop = 1;
    hero.setSelected(0, 0);
    await fly;
    setState('floorplan');
    setUI('floorplan');
  }

  async function outro() {
    setUI('none');
    ui.closeHotspots();
    // bring the zoomed facade back behind the navy backdrop
    skyline.zoomShot(shotB, floor);
    copyShot(skyline.shot, shotB);
    sway.amount = 0;
    hero.setSelected(floor, 1);
    explore.state.fade = 0;
    view.skyline = true;
    view.backdrop = 1;

    // 1. the camera backs off until the model is registered in front of its storey again
    const cam = apartment.camera;
    poseA.position.copy(cam.position);
    cam.getWorldDirection(fwd);
    poseA.target.copy(cam.position).addScaledVector(fwd, cam.position.length());
    poseA.fov = cam.fov;
    registered(poseB, shotB, zOutside());
    clipOff();
    pose.position.copy(poseA.position);
    pose.target.copy(poseA.target);
    pose.fov = poseA.fov;
    apartment.hold(pose);
    await tweens.run(0.8, (k) => {
      pose.position.lerpVectors(poseA.position, poseB.position, k);
      pose.target.lerpVectors(poseA.target, poseB.target, k);
      pose.fov = poseA.fov * Math.pow(poseB.fov / poseA.fov, k);
      view.backdrop = 1 - smoothstep(0.25, 1, k);
    }, { ease: ease.inOutCubic });
    view.backdrop = 0;

    // 2. it slides back into the facade, 3. the lights go out and the camera pulls back
    await tweens.run(0.4, (k) => registered(pose, shotB, lerp(zOutside(), zInside(), k)), { ease: ease.inOutCubic });
    view.apartment = false;
    apartment.hold(null);
    clipOff();
    skyline.heroShot(shotA);
    explore.clear();
    await tweens.run(1.0, (k) => {
      lerpShot(skyline.shot, shotB, shotA, k);
      sway.amount = k;
      hero.setSelected(floor, 1 - smoothstep(0, 0.5, k));
    }, { ease: ease.inOutCubic });
    applyTower();
  }

  async function enterRoom() {
    setUI('none');
    ui.closeHotspots();
    ui.setRoom(room);
    await apartment.setView(room, { duration: 2 });
    setState('interior');
    setUI('interior');
  }

  async function leaveRoom() {
    setUI('none');
    await apartment.setView('dollhouse', { duration: 1.8 });
    setState('floorplan');
    setUI('floorplan');
  }

  // Reduced motion: dip to navy, swap, come back.
  async function crossFade(apply) {
    fade.classList.add('is-on');
    await tweens.wait(0.24);
    apply();
    await nextFrame();
    fade.classList.remove('is-on');
    await tweens.wait(0.24);
  }

  async function transition(name, opts) {
    if (!STATES.includes(name)) throw new Error(`Unknown state "${name}"`);
    const info = opts.floor ? floorInfo(opts.floor) : null;
    const wantFloor = info && info.enterable ? opts.floor : floor;
    const wantRoom = opts.room && apartment.rooms.some((r) => r.id === opts.room) ? opts.room : null;
    const from = state;
    const floorChanged = name !== 'tower' && wantFloor !== floor;
    const roomChanged = name === 'interior' && wantRoom && wantRoom !== room;
    if (name === from && !floorChanged && !roomChanged && !opts.instant) return;
    if (name !== 'tower') floor = wantFloor;
    if (wantRoom) room = wantRoom;
    else if (name === 'interior' && from !== 'interior') room = apartment.rooms[0].id;

    const apply = name === 'tower' ? applyTower : name === 'floorplan' ? applyFloorplan : applyInterior;
    busy = true;
    try {
      if (opts.instant) {
        tweens.finish();
        apply();
        await nextFrame();
      } else if (reduced() || (floorChanged && from !== 'tower')) {
        await crossFade(apply);
      } else if (from === 'tower' && name === 'floorplan') {
        await intro();
      } else if (from === 'tower' && name === 'interior') {
        await intro();
        await enterRoom();
      } else if (from === 'floorplan' && name === 'interior') {
        await enterRoom();
      } else if (from === 'interior' && name === 'interior') {
        ui.setRoom(room);
        await apartment.setView(room, { duration: 1.5 });
      } else if (from === 'interior' && name === 'floorplan') {
        await leaveRoom();
      } else if (from === 'floorplan' && name === 'tower') {
        await outro();
      } else if (from === 'interior' && name === 'tower') {
        await leaveRoom();
        await outro();
      } else {
        await crossFade(apply);
      }
    } finally {
      busy = false;
    }
  }

  // Requests are serialised so a flight is never interrupted half-way.
  // An instant request fast-forwards whatever is still playing.
  function go(name, opts = {}) {
    if (opts.instant) {
      tweens.skip = true;
      tweens.finish();
    }
    chain = chain.then(() => {
      if (opts.instant) tweens.skip = false;
      return transition(name, opts);
    });
    const result = chain;
    chain = chain.catch((err) => console.warn(err));
    return result;
  }

  return {
    go,
    get state() {
      return state;
    },
    get busy() {
      return busy;
    },
    get floor() {
      return floor;
    },
    get room() {
      return room;
    },
    // keep the hero framing right after a resize / orientation change
    refit() {
      if (state === 'tower' && !busy) skyline.heroShot(skyline.shot);
    },
    start() {
      applyTower();
    },
  };
}
