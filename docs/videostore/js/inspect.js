// Inspect state: the chosen tape leaves its slot as a high-resolution box, flies to the viewer,
// spins slowly and can be dragged around; the info panel is filled from the catalogue.

import * as THREE from 'three';
import { CFG } from './config.js';
import { FILMS, sectionById } from './catalog.js';
import { drawFront, drawSpine, drawBack, spineColor } from './coverart.js';
import { makeCanvas, canvasTexture } from './textures.js';

const { w: TW, h: TH, d: TD } = CFG.tape;
const FACE_W = 512, FACE_H = 918, SPINE_W = 128, FLY = 0.8;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const _from = new THREE.Matrix4(), _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _scl = new THREE.Vector3();
const _target = new THREE.Vector3(), _tq = new THREE.Quaternion(), _spin = new THREE.Quaternion(), _dq = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Inspect {
  constructor({ camera, tapes, aniso, panel }) {
    this.camera = camera; this.tapes = tapes; this.panel = panel;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x30323a, 1.5));
    const key = new THREE.DirectionalLight(0xfff4e0, 2.4);
    key.position.set(-0.6, 0.9, 1.2);
    this.scene.add(key);
    this.light = key;

    const face = () => { const [c, ctx] = makeCanvas(FACE_W, FACE_H); return { c, ctx, tex: canvasTexture(c, { aniso }) }; };
    this.front = face(); this.back = face();
    const [sc, sctx] = makeCanvas(SPINE_W, FACE_H);
    this.spine = { c: sc, ctx: sctx, tex: canvasTexture(sc, { aniso }) };
    const mat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0 });
    this.edge = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });
    // BoxGeometry material order: +x, -x (both long edges carry the spine art), +y, -y, +z (front), -z (back)
    const spineMat = mat(this.spine.tex);
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(TW, TH, TD), [spineMat, spineMat, this.edge, this.edge, mat(this.front.tex), mat(this.back.tex)]);
    this.mesh.visible = false;
    this.scene.add(this.mesh);

    this.slot = -1; this.film = null;
    this.t = 0; this.dir = 0;           // fly progress 0..1 and its direction
    this.drag = new THREE.Quaternion(); // user rotation in camera space
    this.vel = { x: 0, y: 0 }; this.spin = 0; this.held = false;
    this.done = null;
  }

  get active() { return this.slot >= 0; }
  get amount() { return ease(this.t); }

  paint(film) {
    const trim = film.art.palette[2], m = Math.round(FACE_W * 0.022);
    for (const [side, draw] of [[this.front, drawFront], [this.back, drawBack]]) {
      side.ctx.fillStyle = trim; side.ctx.fillRect(0, 0, FACE_W, FACE_H);
      side.ctx.save(); side.ctx.translate(m, m); draw(side.ctx, film, FACE_W - m * 2, FACE_H - m * 2); side.ctx.restore();
      side.tex.needsUpdate = true;
    }
    const s = this.spine;
    s.ctx.fillStyle = trim; s.ctx.fillRect(0, 0, SPINE_W, FACE_H);
    s.ctx.save(); s.ctx.translate(0, m); drawSpine(s.ctx, film, SPINE_W, FACE_H - m * 2); s.ctx.restore();
    s.tex.needsUpdate = true;
    this.edge.color.set(spineColor(film));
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
    q('#pTag').textContent = `“${film.tagline}” — shelved in ${sectionById(film.section).label.toLowerCase()}`;
  }

  open(slot, instant) {
    if (this.active) return Promise.resolve();
    this.slot = slot;
    this.film = FILMS[this.tapes.slots[slot].film];
    this.paint(this.film);
    this.fillPanel(this.film);
    this.tapes.matrixOf(slot, _from).decompose(_pos, _q, _scl);
    this.fromPos = _pos.clone(); this.fromQ = _q.clone();
    this.tapes.setHover(-1);
    this.tapes.setHidden(slot);
    this.drag.identity(); this.vel.x = this.vel.y = 0; this.spin = 0; this.held = false;
    this.mesh.visible = true;
    this.panel.hidden = false;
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

  // Pointer drag in CSS pixels.
  rotate(dx, dy) {
    this.held = true;
    this.vel.x = dx * 0.011; this.vel.y = dy * 0.011;
    this.applySpin(this.vel.x, this.vel.y);
  }

  release() { this.held = false; }

  applySpin(ax, ay) {
    _dq.setFromAxisAngle(Y, ax); this.drag.premultiply(_dq);
    _dq.setFromAxisAngle(X, ay); this.drag.premultiply(_dq);
  }

  // Where the tape rests in front of the lens: centre-left in landscape, upper middle in portrait.
  restPoint(out) {
    const cam = this.camera, portrait = cam.aspect < 0.9;
    const d = portrait ? 0.33 : 0.31;
    const halfH = Math.tan(cam.fov * Math.PI / 360) * d, halfW = halfH * cam.aspect;
    return out.set(portrait ? 0 : -0.13 * halfW, portrait ? 0.3 * halfH : 0.02 * halfH, -d).applyMatrix4(cam.matrixWorld);
  }

  pose() {
    const e = ease(this.t);
    this.restPoint(_target);
    _spin.setFromAxisAngle(Y, this.spin);
    _tq.copy(this.camera.quaternion).multiply(this.drag).multiply(_spin);
    const side = this.tapes.slots[this.slot].side;
    this.mesh.position.lerpVectors(this.fromPos, _target, e);
    this.mesh.position.x += -side * Math.sin(Math.PI * e) * 0.12;      // swing clear of the shelf lip
    this.mesh.quaternion.slerpQuaternions(this.fromQ, _tq, e);
    this.light.intensity = 0.9 + 1.5 * e;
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
      const k = Math.exp(-dt * 3.2);
      this.vel.x *= k; this.vel.y *= k;
      if (Math.abs(this.vel.x) + Math.abs(this.vel.y) > 1e-4) this.applySpin(this.vel.x * dt * 60, this.vel.y * dt * 60);
      else if (!calm && this.t >= 1) this.spin += dt * 0.42;
    }
    if (this.active) this.pose();
  }
}
