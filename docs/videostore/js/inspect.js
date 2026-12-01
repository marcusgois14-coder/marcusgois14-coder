// Inspect state: the chosen tape leaves its slot as a high-resolution slipcase, flies to the viewer,
// turns slowly by itself and can be dragged around; the info panel is filled from the catalogue.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CFG } from './config.js';
import { FILMS } from './catalog.js';
import { drawFront, drawSpine, drawBack, drawEnd, trimColor, scuff } from './coverart.js';
import { makeCanvas, canvasTexture } from './textures.js';

const { w: TW, h: TH, d: TD } = CFG.tape;
const FACE_W = 640, FACE_H = 1148, SPINE_W = 160, END_W = 256, END_H = 64, FLY = 0.8;
const TURN = 0.011, MAX_SPIN = 14;     // radians per dragged pixel; fastest fling in rad/s
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const _from = new THREE.Matrix4(), _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _scl = new THREE.Vector3();
const _target = new THREE.Vector3(), _tq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _eul = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Inspect {
  constructor({ renderer, camera, tapes, aniso, panel }) {
    this.camera = camera; this.tapes = tapes; this.panel = panel;
    this.scene = new THREE.Scene();
    // The lights ride with the camera so the box is lit the same way whichever shelf the viewer faces:
    // a warm key from the upper left, a soft fill from the right so a cover turned away from the key
    // keeps its colours, a close point light for a sheen that slides over the laminate, and a pale
    // rim from behind that catches the spine and the trim as the box turns.
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
    const aim = new THREE.Object3D(); aim.position.set(0, 0, -0.4);
    const key = new THREE.DirectionalLight(0xfff1dc, 1.5); key.position.set(-0.45, 0.6, 0.5); key.target = aim;
    const fill = new THREE.DirectionalLight(0xfff6ea, 0.6); fill.position.set(0.75, 0.1, 0.4); fill.target = aim;
    const rim = new THREE.DirectionalLight(0xd4e2ff, 0.75); rim.position.set(0.8, 0.25, -1.3); rim.target = aim;
    const sheen = new THREE.PointLight(0xffffff, 0.09, 3, 2); sheen.position.set(-0.16, 0.2, -0.06);
    this.rig.add(aim, key, fill, rim, sheen, new THREE.HemisphereLight(0xffffff, 0x5a544e, 0.75));
    this.key = key;
    // a soft studio room for the laminate to reflect, so the sheen slides across the box as it turns
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const sheet = (w, h) => { const [c, ctx] = makeCanvas(w, h); return { c, ctx, tex: canvasTexture(c, { aniso }) }; };
    this.front = sheet(FACE_W, FACE_H); this.back = sheet(FACE_W, FACE_H); this.spine = sheet(SPINE_W, FACE_H);
    this.top = sheet(END_W, END_H); this.bottom = sheet(END_W, END_H);
    // printed card under a thin glossy laminate: a matte base with a clear coat that picks up the room
    const mat = (s, coat) => new THREE.MeshPhysicalMaterial({
      map: s.tex, roughness: 0.7, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.24, envMapIntensity: 0.38,
    });
    const spineMat = mat(this.spine, 0.7);
    // box material order: +x, -x (both long edges carry the spine art), +y, -y, +z (front), -z (back);
    // the slightly rounded edges catch the rim light as the box turns
    const geo = new RoundedBoxGeometry(TW, TH, TD, 2, 0.0026);
    this.mesh = new THREE.Mesh(geo, [spineMat, spineMat, mat(this.top, 0.3), mat(this.bottom, 0.2), mat(this.front, 0.8), mat(this.back, 0.6)]);
    this.mesh.visible = false;
    this.scene.add(this.mesh);

    this.slot = -1; this.film = null;
    this.t = 0; this.dir = 0;             // fly progress 0..1 and its direction
    this.drag = new THREE.Quaternion();   // user rotation in camera space
    this.vel = { x: 0, y: 0 }; this.held = false;
    this.spin = 0; this.spinDir = 1; this.idle = 0; this.sway = 0;
    this.rest = new THREE.Vector3(0, 0, -0.38);    // resting point in camera space
    this.fromPos = new THREE.Vector3(); this.fromQ = new THREE.Quaternion();
    this.done = null;
  }

  get active() { return this.slot >= 0; }
  get amount() { return ease(this.t); }

  paint(film) {
    const trim = trimColor(film), m = Math.round(FACE_W * 0.024);
    for (const [side, draw, seed] of [[this.front, drawFront, 11], [this.back, drawBack, 23]]) {
      side.ctx.fillStyle = trim; side.ctx.fillRect(0, 0, FACE_W, FACE_H);
      side.ctx.save(); side.ctx.translate(m, m); draw(side.ctx, film, FACE_W - m * 2, FACE_H - m * 2); side.ctx.restore();
      scuff(side.ctx, FACE_W, FACE_H, film.index * 31 + seed);
      side.tex.needsUpdate = true;
    }
    const s = this.spine, ms = Math.round(m * 0.5);
    s.ctx.fillStyle = trim; s.ctx.fillRect(0, 0, SPINE_W, FACE_H);
    s.ctx.save(); s.ctx.translate(ms, m); drawSpine(s.ctx, film, SPINE_W - ms * 2, FACE_H - m * 2); s.ctx.restore();
    scuff(s.ctx, SPINE_W, FACE_H, film.index * 31 + 5);
    s.tex.needsUpdate = true;
    drawEnd(this.top.ctx, film, END_W, END_H, false); this.top.tex.needsUpdate = true;
    drawEnd(this.bottom.ctx, film, END_W, END_H, true); this.bottom.tex.needsUpdate = true;
  }

  fillPanel(film) {
    const q = (id) => this.panel.querySelector(id);
    q('#pCode').textContent = `TAPE INFO · ${film.code}`;
    q('#pTitle').textContent = film.title;
    q('#pRented').textContent = `LAST RENTED ${film.rented}`;
    q('#pYear').textContent = `${film.year} · ${film.runtime}`;
    q('#pGenre').textContent = film.genres.join(' · ');
    q('#pDir').textContent = film.director;
    q('#pCast').textContent = film.cast.join(', ');
    q('#pTag').textContent = `“${film.tagline}”`;
  }

  // Where the tape rests in front of the lens. Landscape: centre-left, beside the panel. Portrait:
  // centred in the space between the on-screen display and the panel, as large as that space allows.
  relayout() {
    const cam = this.camera, host = this.panel.offsetParent;
    if (!host || !this.active) return;
    const W = host.clientWidth, H = host.clientHeight;
    let cx = W * 0.44, cy = H * 0.5, px = Math.min(H * 0.66, W * 0.62);
    if (W / H < 0.9) {
      const hostTop = host.getBoundingClientRect().top, osd = document.querySelector('.osd-tl').getBoundingClientRect().bottom - hostTop;
      const top = Math.max(H * 0.1, osd + H * 0.025), bottom = this.panel.getBoundingClientRect().top - hostTop - H * 0.02;
      cx = W / 2; cy = (top + bottom) / 2; px = Math.min((bottom - top) * 0.9, W * 1.25);
    }
    const halfH = Math.tan(cam.fov * Math.PI / 360), d = (TH * H) / (2 * halfH * px);
    this.rest.set((cx / W * 2 - 1) * halfH * cam.aspect * d, (1 - cy / H * 2) * halfH * d, -d);
  }

  open(slot, instant) {
    if (this.active) return Promise.resolve();
    this.slot = slot;
    this.film = FILMS[this.tapes.slots[slot].film];
    this.paint(this.film);
    this.fillPanel(this.film);
    this.tapes.matrixOf(slot, _from).decompose(_pos, _q, _scl);
    this.fromPos.copy(_pos); this.fromQ.copy(_q);
    this.tapes.setHover(-1);
    this.tapes.setHidden(slot);
    this.drag.identity(); this.vel.x = this.vel.y = 0; this.held = false;
    this.spin = -0.42; this.spinDir = 1; this.idle = 0; this.sway = 0;
    this.mesh.visible = true;
    this.panel.hidden = false;
    this.relayout();
    void this.panel.offsetWidth;
    this.panel.classList.add('on');
    return this.run(1, instant);
  }

  close(instant) {
    if (!this.active) return Promise.resolve();
    this.panel.classList.remove('on');
    return this.run(-1, instant).then(() => {
      this.tapes.setHidden(-1);
      this.mesh.visible = false;
      this.panel.hidden = true;
      this.slot = -1; this.film = null;
    });
  }

  run(dir, instant) {
    if (this.done) this.done();
    this.dir = dir;
    if (instant) { this.t = dir > 0 ? 1 : 0; this.dir = 0; this.done = null; this.pose(); return Promise.resolve(); }
    return new Promise((resolve) => { this.done = resolve; });
  }

  // Pointer drag in CSS pixels over `seconds`; the box follows the finger and remembers its speed.
  rotate(dx, dy, seconds) {
    const ax = dx * TURN, ay = dy * TURN, inv = 0.5 / Math.max(seconds, 0.008);
    this.held = true; this.idle = 0;
    this.vel.x = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, this.vel.x * 0.5 + ax * inv));
    this.vel.y = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, this.vel.y * 0.5 + ay * inv));
    if (Math.abs(dx) > 1) this.spinDir = Math.sign(dx);
    this.applySpin(ax, ay);
  }

  // Let go: a moving pointer flings the box, a resting one just leaves it where it is.
  release(still) {
    this.held = false;
    if (still) this.vel.x = this.vel.y = 0;
  }

  applySpin(ax, ay) {
    _dq.setFromAxisAngle(Y, ax); this.drag.premultiply(_dq);
    _dq.setFromAxisAngle(X, ay); this.drag.premultiply(_dq);
  }

  pose() {
    const e = ease(this.t), cam = this.camera;
    this.rig.position.copy(cam.position); this.rig.quaternion.copy(cam.quaternion);
    _target.copy(this.rest).applyMatrix4(cam.matrixWorld);
    // user rotation, then a lazy turn about the box's long axis with a little sway on the other two
    _tq.copy(cam.quaternion).multiply(this.drag);
    _eul.set(Math.sin(this.sway * 0.6) * 0.13, this.spin, Math.sin(this.sway * 0.43 + 1) * 0.07, 'XYZ');
    _tq.multiply(_dq.setFromEuler(_eul));
    const side = this.tapes.slots[this.slot].side;
    this.mesh.position.lerpVectors(this.fromPos, _target, e);
    this.mesh.position.x += -side * Math.sin(Math.PI * e) * 0.12;      // swing clear of the shelf lip
    this.mesh.quaternion.slerpQuaternions(this.fromQ, _tq, e);
    this.key.intensity = 0.5 + 1.0 * e;
  }

  update(dt, calm) {
    if (!this.active) return;
    if (this.dir) {
      this.t = Math.min(1, Math.max(0, this.t + (this.dir * dt) / FLY));
      if ((this.dir > 0 && this.t >= 1) || (this.dir < 0 && this.t <= 0)) {
        this.dir = 0;
        const done = this.done; this.done = null;
        if (done) done();
      }
    }
    if (!this.held) {
      const k = Math.exp(-dt * 2.6);
      this.vel.x *= k; this.vel.y *= k;
      const coasting = Math.abs(this.vel.x) + Math.abs(this.vel.y) > 0.03;
      if (coasting) this.applySpin(this.vel.x * dt, this.vel.y * dt);
      this.idle = coasting ? 0 : this.idle + dt;
      if (!calm && this.t >= 1) {
        const g = Math.min(1, this.idle / 0.9);       // ease back into the idle turn after a flick
        this.spin += dt * 0.45 * this.spinDir * g; this.sway += dt * g;
      }
    }
    if (this.active) this.pose();
  }
}
