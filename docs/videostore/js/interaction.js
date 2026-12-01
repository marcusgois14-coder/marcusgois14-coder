// Pointer, wheel, touch and key input. Mouse: move to look, hover to pull a tape, click to inspect.
// Touch: drag to walk/turn, first tap selects a tape, second tap inspects it.

import * as THREE from 'three';

const TAP_SLOP = 9;       // px a pointer may travel and still count as a tap
const FINGER = [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]];   // px around a touch

export class Interaction {
  constructor({ canvas, camera, walk, tapes, inspect, hud, app }) {
    Object.assign(this, { canvas, camera, walk, tapes, inspect, hud, app });
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.pointer = { x: 0, y: 0, over: false, dirty: false, type: 'mouse' };
    this.down = null;         // { id, x, y, lastX, lastY, moved, axis, vy, time }
    this.anchor = new THREE.Vector3();
    this.width = 1; this.height = 1;       // viewport size in CSS px, refreshed every frame

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', () => { this.down = null; this.inspect.release(true); });
    canvas.addEventListener('pointerleave', () => { this.pointer.over = false; this.pointer.dirty = true; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
      walk.wheel(e.deltaY * unit);
      hud.hideHint();
    }, { passive: false });
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // The canvas fills the viewport from (0,0), so client coordinates map straight to NDC.
  setRay(x, y) {
    this.ndc.set((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.ray;
  }

  pickAt(x, y) { return this.tapes.pick(this.setRay(x, y), this.walk.s); }

  // Fingers are blunt: a tap that lands just beside a tape still takes it.
  pickNear(x, y) {
    let hit = this.pickAt(x, y);
    for (let i = 0; i < FINGER.length && hit < 0; i++) hit = this.pickAt(x + FINGER[i][0], y + FINGER[i][1]);
    return hit;
  }

  onDown(e) {
    if (this.down) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, vy: 0, time: performance.now() };
    this.pointer.type = e.pointerType;
    if (this.inspect.active) this.canvas.classList.add('is-grabbing');
  }

  onMove(e) {
    const p = this.pointer;
    p.x = e.clientX; p.y = e.clientY; p.over = true; p.dirty = true; p.type = e.pointerType;
    const d = this.down;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.lastX, dy = e.clientY - d.lastY, now = performance.now();
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) d.moved = true;
      if (this.inspect.active) { if (d.moved) this.inspect.rotate(dx, dy, (now - d.time) / 1000); }
      else if (e.pointerType !== 'mouse' && d.moved) {
        // one gesture does one thing: a mostly vertical drag walks, a mostly horizontal one turns
        if (!d.axis) d.axis = Math.abs(e.clientX - d.x) > Math.abs(e.clientY - d.y) ? 'x' : 'y';
        if (d.axis === 'x') this.walk.drag(dx, 0); else this.walk.drag(0, dy);
        d.vy = d.axis === 'y' ? dy / Math.max(1, now - d.time) * 1000 : 0;
        this.hud.hideHint();
        if (this.tapes.hover >= 0) this.tapes.setHover(-1);
      }
      d.lastX = e.clientX; d.lastY = e.clientY; d.time = now;
    }
    if (e.pointerType === 'mouse' && !this.inspect.active) {
      this.walk.lookAt((e.clientX / this.width) * 2 - 1, (e.clientY / this.height) * 2 - 1);
    }
  }

  onUp(e) {
    const d = this.down;
    if (!d || d.id !== e.pointerId) return;
    this.down = null;
    this.canvas.classList.remove('is-grabbing');
    this.inspect.release(performance.now() - d.time > 110);
    if (d.moved) {
      if (!this.inspect.active && e.pointerType !== 'mouse' && performance.now() - d.time < 60) this.walk.fling(d.vy);
      return;
    }
    if (this.app.busy) return;
    if (this.inspect.active) {
      // a tap on the tape itself does nothing; anywhere else puts it back
      this.setRay(e.clientX, e.clientY);
      if (!this.ray.intersectObject(this.inspect.mesh, false).length) this.app.go('aisle');
      return;
    }
    const hit = e.pointerType === 'mouse' ? this.pickAt(e.clientX, e.clientY) : this.pickNear(e.clientX, e.clientY);
    if (hit < 0) { this.tapes.setHover(-1); return; }
    if (e.pointerType === 'mouse' || hit === this.tapes.hover) this.app.inspectSlot(hit);
    else { this.tapes.setHover(hit); this.hud.hideHint(); }
  }

  onKey(e) {
    if (e.key === 'Escape' && this.inspect.active) this.app.go('aisle');
    else if (e.key === 'ArrowUp' || e.key === 'w') this.walk.step(1.2);
    else if (e.key === 'ArrowDown' || e.key === 's') this.walk.step(-1.2);
  }

  // Once per frame: refresh mouse hover (the camera moves under a still cursor) and place the label.
  update(width, height) {
    this.width = width; this.height = height;
    const p = this.pointer, aisle = !this.inspect.active && !this.app.busy;
    if (aisle && p.type === 'mouse') {
      const moving = Math.abs(this.walk.speed) > 0.01 || Math.abs(this.walk.yaw - this.walk.yawT) > 0.002;
      if (p.dirty || moving) {
        p.dirty = false;
        this.tapes.setHover(p.over && !this.down ? this.pickAt(p.x, p.y) : -1);
      }
    }
    const h = aisle ? this.tapes.hover : -1;
    this.canvas.classList.toggle('is-tape', h >= 0);
    this.canvas.classList.toggle('is-grab', this.inspect.active);
    if (h < 0) { this.hud.setLabel(-1); return; }
    this.tapes.anchor(h, this.anchor).project(this.camera);
    this.hud.setLabel(this.tapes.slots[h].film, (this.anchor.x * 0.5 + 0.5) * width, (-this.anchor.y * 0.5 + 0.5) * height, width);
  }
}
