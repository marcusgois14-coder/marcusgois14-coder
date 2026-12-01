// Assembles the blue-hour skyline scene and owns its camera shots (hero framing, facade zoom).
import * as THREE from 'three';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createContext, CAM_D, CAM_H, SHORE_Z, MIRROR_HALF, MIRROR_H } from './context.js';
import { createHero } from './hero.js';
import { T, floorSpan } from './floors.js';
import { makeShot, copyShot, applyShot } from './rig.js';
import { damp } from './util.js';

export function createSkyline() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 16 / 9, 30, 5000);
  const ctx = createContext();
  const sky = createSky({ camD: CAM_D, camH: CAM_H });
  const water = createWater({
    shoreZ: SHORE_Z,
    nearZ: CAM_D + 40,
    mirror: ctx.mirror,
    mirrorHalfSpan: MIRROR_HALF,
    mirrorHeight: MIRROR_H,
    refZ: 6,
  });
  const hero = createHero();
  scene.add(sky.mesh, water.mesh, ctx.group, hero.group);

  const shot = makeShot(); // base shot, driven by the state machine
  const final = makeShot(); // base shot + pointer parallax
  const sway = { x: 0, y: 0, tx: 0, ty: 0, amount: 1 };
  let aspect = 16 / 9;
  let short = false; // landscape phones: leave room for the header

  // Hero framing: tower ~80% of the viewport height (less on narrow screens, where its width
  // is the limit, and on very short ones) with the waterline in the bottom tenth, like a
  // shift-lens photograph.
  function heroShot(out) {
    const fill = short ? 0.7 : 0.8;
    const hvis = Math.max(T.ROOF_TOP / fill, T.SLAB_W / (0.6 * aspect));
    const extra = 1 - T.ROOF_TOP / (fill * hvis);
    const yBottom = -((short ? 0.13 : 0.105) + 0.5 * extra) * hvis;
    out.pos.set(0, CAM_H, CAM_D);
    out.tgt.set(0, CAM_H, 0);
    out.tanF = hvis / 2 / CAM_D;
    out.shift = (yBottom + hvis / 2 - CAM_H) / (hvis / 2);
    return out;
  }

  // Facade close-up centred on a storey, still seen from low down so slab soffits stay visible.
  function zoomShot(out, floor) {
    const span = floorSpan(floor);
    const ym = (span.y0 + span.y1) / 2;
    const hvis = Math.max(14 * T.STOREY, (T.SLAB_W * 0.96) / aspect);
    const dist = 300;
    const py = Math.max(CAM_H + 4, ym * 0.3);
    out.tgt.set(0, ym, 0);
    out.pos.set(0, py, Math.sqrt(dist * dist - (ym - py) * (ym - py)));
    out.tanF = hvis / 2 / dist;
    out.shift = 0;
    return out;
  }

  function resize(a, height) {
    aspect = a;
    short = height < 520;
    camera.aspect = a;
  }

  function pointer(nx, ny) {
    sway.tx = nx;
    sway.ty = ny;
  }

  function update(dt, time, alive) {
    const k = damp(3.2, dt);
    sway.x += (sway.tx - sway.x) * k;
    sway.y += (sway.ty - sway.y) * k;
    copyShot(final, shot);
    const ox = sway.x * 7 * sway.amount;
    const oy = -sway.y * 1.6 * sway.amount;
    final.pos.x += ox;
    final.tgt.x += ox;
    final.pos.y += oy;
    final.tgt.y += oy;
    applyShot(camera, final);
    sky.update(time);
    water.update(time);
    hero.update(dt, alive);
  }

  heroShot(shot);
  return { scene, camera, hero, shot, sway, heroShot, zoomShot, resize, pointer, update };
}
