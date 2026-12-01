// The hero tower: instanced balcony slabs and glass balustrades, party-wall fins, shader glazing,
// a glazed crown under a thin roof plate and a wider glowing podium. Everything is unlit
// (colours are authored for blue hour), so the skyline needs no lights at all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, floorSpan } from './floors.js';
import { createLitMap, createFacadeMaterial, bayBounds } from './facade.js';
import { makeRailingTexture, makeLobbyTexture, makeGlowTexture } from './textures.js';
import { mulberry32, clamp } from './util.js';

const BAY_WEIGHTS = [1.3, 1.05, 0.9, 0.85, 0.85, 0.9, 1.05, 1.3];
const MAX_GLOWS = 24;

// BoxGeometry with a flat colour per face group, so "lighting" is authored, not computed.
function faceBox(w, h, d, f) {
  const g = new THREE.BoxGeometry(w, h, d);
  const cols = [f.side, f.side, f.top || f.side, f.bottom || f.side, f.front, f.back || f.side];
  const arr = new Float32Array(72);
  const c = new THREE.Color();
  for (let face = 0; face < 6; face++) {
    c.set(cols[face]);
    for (let v = 0; v < 4; v++) c.toArray(arr, (face * 4 + v) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function createHero() {
  const group = new THREE.Group();
  const bounds = bayBounds(BAY_WEIGHTS);
  const lit = createLitMap(8, 32); // row = floor - 1
  const crownLit = createLitMap(16, 1);
  const podLit = createLitMap(20, 1);
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const resH = T.RES_TOP - T.POD_TOP;
  const fullD = T.DEPTH + 2 * T.BALC;
  const m4 = new THREE.Matrix4();

  // --- residential shaft ---------------------------------------------------------------------
  const slabGeo = faceBox(T.SLAB_W, 0.34, fullD, {
    top: '#6aa0ea',
    bottom: '#0b3790',
    front: '#cfe2fc',
    side: '#a6c4f2',
  }).translate(0, 0, -fullD / 2);
  const slabYs = [];
  for (let f = T.FIRST_RES + 1; f <= T.LAST_RES; f++) slabYs.push(floorSpan(f).y0);
  slabYs.push(T.RES_TOP);
  const slabs = new THREE.InstancedMesh(slabGeo, flat, slabYs.length);
  slabYs.forEach((y, i) => slabs.setMatrixAt(i, m4.makeTranslation(0, y, 0)));
  group.add(slabs);

  const railH = 1.12;
  const railFront = new THREE.PlaneGeometry(T.SLAB_W - 0.3, railH).translate(0, 0.17 + railH / 2, -0.12);
  const railL = new THREE.PlaneGeometry(fullD, railH)
    .rotateY(-Math.PI / 2)
    .translate(-T.SLAB_W / 2 + 0.12, 0.17 + railH / 2, -fullD / 2);
  const railR = new THREE.PlaneGeometry(fullD, railH)
    .rotateY(Math.PI / 2)
    .translate(T.SLAB_W / 2 - 0.12, 0.17 + railH / 2, -fullD / 2);
  const railMat = new THREE.MeshBasicMaterial({
    map: makeRailingTexture(),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const railYs = [T.POD_TOP + 0.1, ...slabYs];
  const rails = new THREE.InstancedMesh(mergeGeometries([railFront, railL, railR]), railMat, railYs.length);
  railYs.forEach((y, i) => rails.setMatrixAt(i, m4.makeTranslation(0, y, 0)));
  rails.renderOrder = 2;
  group.add(rails);

  const finGeos = bounds.map((b) =>
    faceBox(0.34, resH, 1.1, { front: '#0b2c74', side: '#092561' }).translate(
      -T.BODY_W / 2 + b * T.BODY_W,
      T.POD_TOP + resH / 2,
      -T.BALC + 0.55
    )
  );
  // recessed core behind the glazing, visible at the wrap-around corner balconies
  finGeos.push(
    faceBox(T.SLAB_W - 2, resH, T.DEPTH - 2, { front: '#0a2a6e', side: '#0d3a8e' }).translate(
      0,
      T.POD_TOP + resH / 2,
      -T.BALC - 1.6 - (T.DEPTH - 2) / 2
    )
  );
  group.add(new THREE.Mesh(mergeGeometries(finGeos), flat));

  const facadeMat = createFacadeMaterial(lit, {
    bounds,
    floors: T.LAST_RES - T.FIRST_RES + 1,
    floor0: T.FIRST_RES - 1,
    width: T.BODY_W,
    storey: T.STOREY,
  });
  const facade = new THREE.Mesh(new THREE.PlaneGeometry(T.BODY_W, resH), facadeMat);
  facade.position.set(0, T.POD_TOP + resH / 2, -T.BALC);
  group.add(facade);

  // --- crown ---------------------------------------------------------------------------------
  const crownH = T.CROWN_TOP - T.RES_TOP - 0.17;
  const crownMat = createFacadeMaterial(crownLit, {
    bays: 16,
    floors: 1,
    floor0: 0,
    width: T.CROWN_W,
    storey: crownH,
    pane: 1.44,
    margin: 0.02,
    transoms: 3,
    litFrom: 0.34,
    glassTop: '#1458b6',
    glassBottom: '#1763c6',
    warmA: '#ffe6dc',
    warmB: '#f3bfb2',
    shade: [1.04, 0.72],
  });
  const crown = new THREE.Mesh(new THREE.PlaneGeometry(T.CROWN_W, crownH), crownMat);
  crown.position.set(0, T.RES_TOP + 0.17 + crownH / 2, -1.5);
  group.add(crown);
  const roofGeos = [
    faceBox(T.CROWN_W - 0.2, crownH, T.DEPTH, { front: '#0b2d74', side: '#0f3f98' }).translate(
      0,
      T.RES_TOP + 0.17 + crownH / 2,
      -1.6 - T.DEPTH / 2
    ),
    faceBox(T.SLAB_W + 2.6, 0.3, fullD + 3.4, {
      top: '#7fb0f2',
      bottom: '#3f78d6',
      front: '#eef5ff',
      side: '#c0d6f8',
    }).translate(0, T.ROOF_TOP - 0.15, 1.5 - (fullD + 3.4) / 2),
    faceBox(T.SLAB_W - 1, 0.42, fullD, {
      top: '#7fb0f2',
      bottom: '#5c90e4',
      front: '#b5cef6',
      side: '#9dbcf0',
    }).translate(0, T.ROOF_TOP - 0.5, 0.2 - fullD / 2),
  ];
  group.add(new THREE.Mesh(mergeGeometries(roofGeos), flat));

  // --- podium --------------------------------------------------------------------------------
  const podD = 38;
  const podGeos = [
    faceBox(T.POD_W, 0.5, podD + 2, { top: '#6aa0ea', bottom: '#0d3d98', front: '#e3eeff', side: '#abc8f3' }).translate(
      0,
      T.POD_TOP - 0.08,
      6.6 - (podD + 2) / 2
    ),
    faceBox(T.POD_W - 0.8, 0.5, podD, { top: '#c9b08a', bottom: '#e0b574', front: '#d9dff0', side: '#a9b9e0' }).translate(
      0,
      T.LOBBY_TOP + 0.22,
      6.2 - podD / 2
    ),
    faceBox(T.POD_W - 2.6, T.POD_TOP - T.LOBBY_Y, podD - 2, { front: '#0b2d74', side: '#11408f' }).translate(
      0,
      (T.POD_TOP + T.LOBBY_Y) / 2,
      4.4 - (podD - 2) / 2
    ),
  ];
  group.add(new THREE.Mesh(mergeGeometries(podGeos), flat));

  const amenH = T.POD_TOP - T.LOBBY_TOP - 0.8;
  const podMat = createFacadeMaterial(podLit, {
    bays: 20,
    floors: 1,
    floor0: 0,
    width: T.POD_W - 2.4,
    storey: amenH,
    pane: 1.45,
    margin: 0.06,
    transoms: 2,
    glassTop: '#175aae',
    glassBottom: '#194f98',
    shade: [1.04, 0.66],
  });
  const amenity = new THREE.Mesh(new THREE.PlaneGeometry(T.POD_W - 2.4, amenH), podMat);
  amenity.position.set(0, T.LOBBY_TOP + 0.47 + amenH / 2, 4.5);
  group.add(amenity);

  const lobbyH = T.LOBBY_TOP - T.LOBBY_Y;
  const lobby = new THREE.Mesh(
    new THREE.PlaneGeometry(T.POD_W - 4, lobbyH),
    new THREE.MeshBasicMaterial({ map: makeLobbyTexture() })
  );
  lobby.position.set(0, T.LOBBY_Y + lobbyH / 2, 4.6);
  group.add(lobby);

  // --- lit units and their soft halos ----------------------------------------------------------
  const glowMat = new THREE.MeshBasicMaterial({
    map: makeGlowTexture(),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMat, MAX_GLOWS);
  glows.renderOrder = 3;
  glows.frustumCulled = false;
  group.add(glows);
  const warm = new THREE.Color('#ffb866');
  const tmpC = new THREE.Color();
  const scl = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  for (let i = 0; i < MAX_GLOWS; i++) {
    glows.setMatrixAt(i, m4.makeScale(0, 0, 0));
    glows.setColorAt(i, tmpC.setRGB(0, 0, 0));
  }

  // Where a run of bays sits on the elevation, per facade.
  function place(u) {
    const span = floorSpan(u.floor);
    let x0;
    let x1;
    let z = 0.6;
    if (u.floor === 2) {
      const w = T.POD_W - 2.4;
      x0 = -w / 2 + (u.bay0 / podLit.cols) * w;
      x1 = -w / 2 + ((u.bay1 + 1) / podLit.cols) * w;
      z = 7;
    } else if (u.floor === T.CROWN_FLOOR) {
      x0 = -T.CROWN_W / 2 + (u.bay0 / crownLit.cols) * T.CROWN_W;
      x1 = -T.CROWN_W / 2 + ((u.bay1 + 1) / crownLit.cols) * T.CROWN_W;
    } else {
      x0 = -T.BODY_W / 2 + bounds[u.bay0] * T.BODY_W;
      x1 = -T.BODY_W / 2 + bounds[u.bay1 + 1] * T.BODY_W;
    }
    const h = Math.min(span.y1 - span.y0, 6.5);
    pos.set((x0 + x1) / 2, (span.y0 + span.y1) / 2, z);
    scl.set((x1 - x0) * 1.9 + 3, h * 2.3, 1);
    glows.setMatrixAt(u.index, m4.compose(pos, quat, scl));
    glows.instanceMatrix.needsUpdate = true;
  }
  function paint(u) {
    const map = u.floor === 2 ? podLit : u.floor === T.CROWN_FLOOR ? crownLit : lit;
    const row = map === lit ? u.floor - 1 : 0;
    for (let b = u.bay0; b <= u.bay1; b++) map.set(row, b, u.level, (u.seed + b * 37) & 255);
    glows.setColorAt(u.index, tmpC.copy(warm).multiplyScalar(u.level * 0.2));
    glows.instanceColor.needsUpdate = true;
  }

  // [floor, first bay, last bay, level, seed]
  const STATIC = [
    [32, 5, 7, 0.78, 12],
    [32, 10, 10, 0.3, 60],
    [31, 2, 2, 0.45, 40],
    [30, 0, 0, 1, 77],
    [25, 4, 5, 1, 21],
    [19, 5, 6, 1, 64],
    [14, 6, 6, 0.3, 90],
    [11, 2, 2, 0.26, 13],
    [6, 6, 6, 0.95, 55],
    [4, 2, 3, 0.55, 31],
    [2, 11, 13, 1, 8],
    [2, 14, 15, 0.75, 44],
    [2, 4, 4, 0.4, 19],
    [2, 18, 18, 0.5, 3],
  ];
  const units = STATIC.map(([floor, bay0, bay1, level, seed], index) => {
    const u = { floor, bay0, bay1, level, target: level, max: level, seed, index };
    place(u);
    paint(u);
    return u;
  });

  // lobby halo and the wide halo of a storey that has just been switched on
  const lobbyGlow = MAX_GLOWS - 1;
  glows.setMatrixAt(lobbyGlow, m4.compose(pos.set(0, 5.5, 9), quat, scl.set(T.POD_W * 1.45, 30, 1)));
  glows.setColorAt(lobbyGlow, tmpC.copy(warm).multiplyScalar(0.2));
  const selGlow = MAX_GLOWS - 2;

  // --- occasional life: a unit switches its lights on or off --------------------------------
  const rnd = mulberry32(2027);
  const dynamic = [];
  for (let i = 0; i < 5; i++) {
    const u = { floor: 10, bay0: 0, bay1: 0, level: 0, target: 0, max: 1, seed: 0, index: units.length + i };
    dynamic.push(u);
  }
  let nextToggle = 3.5;
  function toggleSomething() {
    let on = 0;
    let free = null;
    let lit1 = null;
    for (const u of dynamic) {
      if (u.target > 0) {
        on++;
        if (!lit1 || rnd() < 0.5) lit1 = u;
      } else if (u.level === 0) free = u;
    }
    if (lit1 && (on >= 4 || !free || rnd() < 0.4)) {
      lit1.target = 0;
      return;
    }
    if (!free) return;
    const floor = 5 + Math.floor(rnd() * 24);
    const bay0 = Math.floor(rnd() * 7);
    const bay1 = bay0 + (rnd() < 0.5 ? 1 : 0);
    for (const u of units) if (u.floor === floor && u.bay0 <= bay1 && u.bay1 >= bay0) return;
    for (const u of dynamic) if (u.level > 0 && u.floor === floor && u.bay0 <= bay1 && u.bay1 >= bay0) return;
    Object.assign(free, { floor, bay0, bay1, seed: Math.floor(rnd() * 200), max: 0.7 + rnd() * 0.3 });
    free.target = free.max;
    place(free);
  }

  let selFloor = 0;
  function setSelected(floor, amount) {
    const a = clamp(amount);
    facadeMat.uniforms.uSel.value = floor >= T.FIRST_RES && floor <= T.LAST_RES ? floor - T.FIRST_RES : -10;
    facadeMat.uniforms.uSelAmt.value = a;
    crownMat.uniforms.uSel.value = floor === T.CROWN_FLOOR ? 0 : -10;
    crownMat.uniforms.uSelAmt.value = a;
    if (floor && floor !== selFloor) {
      const span = floorSpan(floor);
      const h = span.y1 - span.y0;
      glows.setMatrixAt(selGlow, m4.compose(pos.set(0, span.y0 + h / 2, 1), quat, scl.set(T.SLAB_W * 1.6, h * 3.4, 1)));
      glows.instanceMatrix.needsUpdate = true;
    }
    selFloor = floor;
    glows.setColorAt(selGlow, tmpC.copy(warm).multiplyScalar(floor ? a * 0.3 : 0));
    glows.instanceColor.needsUpdate = true;
  }

  function update(dt, alive) {
    if (alive) {
      nextToggle -= dt;
      if (nextToggle <= 0) {
        nextToggle = 3 + rnd() * 4;
        toggleSomething();
      }
    }
    for (const u of dynamic) {
      if (u.level === u.target) continue;
      const step = dt / 0.9;
      u.level = u.target > u.level ? Math.min(u.target, u.level + step) : Math.max(u.target, u.level - step);
      paint(u);
    }
  }

  return { group, bounds, setSelected, update };
}
