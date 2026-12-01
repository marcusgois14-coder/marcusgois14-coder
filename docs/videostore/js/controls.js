// First-person walk: distance along the aisle with eased inertia, head look, and a slight handheld bob.
// Pure model + camera pose; DOM events are wired in interaction.js.

import { CFG, ZONES } from './config.js';

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const PORTRAIT = { fov: 68, yaw: -12, pitch: -1, side: 0.24, maxYaw: 62 };

export class Walk {
  constructor(camera) {
    this.camera = camera;
    this.s = CFG.walkMin; this.target = CFG.walkMin;
    this.yaw = 0; this.pitch = 0; this.yawT = 0; this.pitchT = 0;
    this.maxYaw = 40 * DEG; this.maxPitch = 12 * DEG;
    this.portrait = false; this.restYaw = 0; this.restPitch = 0;
    this.side = 0; this.sideT = 0;  // sideways offset from the centre line of the aisle
    this.speed = 0; this.phase = 0;
    this.frozen = false;          // true while a tape is being inspected
    this.arrive = null;           // resolver for a pending flyTo
    this.setAspect(camera.aspect);
  }

  // Wide lens in landscape. A portrait screen is too narrow to hold both shelf runs, so there the
  // viewer stands right of centre and looks along the right-hand shelves, with the far end of the
  // aisle, its ceiling lights and hanging signs kept in the left fifth of the frame; a drag turns a
  // long way round to face either side.
  setAspect(aspect) {
    const cam = this.camera, portrait = aspect < 0.85;
    cam.aspect = aspect;
    cam.fov = aspect >= 1.2 ? 62 : portrait ? PORTRAIT.fov : 72;
    cam.updateProjectionMatrix();
    if (portrait === this.portrait) return;
    this.portrait = portrait;
    this.maxYaw = (portrait ? PORTRAIT.maxYaw : 40) * DEG;
    this.sideT = portrait ? PORTRAIT.side : 0;
    this.restYaw = portrait ? PORTRAIT.yaw * DEG : 0;
    this.restPitch = portrait ? PORTRAIT.pitch * DEG : 0;
    this.yawT = this.restYaw; this.pitchT = this.restPitch;
    this.side = this.sideT; this.snapLook();
  }

  // Head direction in degrees (test hook / scripted views).
  look(yawDeg, pitchDeg) {
    if (typeof yawDeg === 'number') this.yawT = clamp(yawDeg * DEG, -this.maxYaw, this.maxYaw);
    if (typeof pitchDeg === 'number') this.pitchT = clamp(pitchDeg * DEG, -30 * DEG, 30 * DEG);
  }

  wheel(deltaY) {
    if (this.frozen) return;
    this.target = clamp(this.target + clamp(deltaY, -260, 260) * 0.0042, CFG.walkMin, CFG.walkMax);
  }

  // Mouse: pointer position in [-1, 1] steers the head.
  lookAt(nx, ny) {
    if (this.frozen) return;
    this.yawT = clamp(this.restYaw - nx * this.maxYaw, -this.maxYaw, this.maxYaw);
    this.pitchT = this.restPitch - ny * this.maxPitch;
  }

  // Touch: horizontal drag turns, vertical drag walks (swipe up = forward).
  drag(dx, dy) {
    if (this.frozen) return;
    this.yawT = clamp(this.yawT + dx * 0.0046, -this.maxYaw, this.maxYaw);
    this.target = clamp(this.target - dy * 0.012, CFG.walkMin, CFG.walkMax);
  }

  fling(vy) {
    if (this.frozen) return;
    this.target = clamp(this.target - clamp(vy, -2600, 2600) * 0.0032, CFG.walkMin, CFG.walkMax);
  }

  step(metres) { if (!this.frozen) this.target = clamp(this.target + metres, CFG.walkMin, CFG.walkMax); }

  get zone() {
    const s = this.s + 0.8;
    for (let i = ZONES.length - 1; i >= 0; i--) if (s >= ZONES[i].s0) return i;
    return 0;
  }

  zoneStart(i) { return i <= 0 ? CFG.walkMin : Math.min(CFG.walkMax, ZONES[i].s0 - 0.4); }

  // Walk (or cut) to a position; resolves when the camera has settled there.
  flyTo(s, instant) {
    this.target = clamp(s, CFG.walkMin, CFG.walkMax);
    if (this.arrive) { this.arrive(); this.arrive = null; }
    if (instant) { this.s = this.target; this.speed = 0; return Promise.resolve(); }
    return new Promise((resolve) => { this.arrive = resolve; });
  }

  snapLook() { this.yaw = this.yawT; this.pitch = this.pitchT; }

  update(dt, time, calm) {
    const prev = this.s;
    this.s += (this.target - this.s) * (1 - Math.exp(-dt * 3.6));
    if (Math.abs(this.target - this.s) < 0.002) this.s = this.target;
    const v = (this.s - prev) / Math.max(dt, 1e-4);
    this.speed += (v - this.speed) * (1 - Math.exp(-dt * 8));
    if (this.arrive && Math.abs(this.target - this.s) < 0.03) { this.arrive(); this.arrive = null; }

    const look = 1 - Math.exp(-dt * 5.5);
    this.yaw += (this.yawT - this.yaw) * look;
    this.pitch += (this.pitchT - this.pitch) * look;

    this.phase += Math.abs(this.s - prev) * (Math.PI * 2 / 1.5);
    const gait = calm ? 0 : Math.min(1, Math.abs(this.speed) / 1.4);
    const idle = calm ? 0 : 1;
    const cam = this.camera;
    this.side += (this.sideT - this.side) * look;
    cam.position.set(
      this.side + Math.cos(this.phase) * 0.012 * gait + Math.sin(time * 0.53) * 0.004 * idle,
      CFG.eye + Math.abs(Math.sin(this.phase)) * 0.022 * gait + Math.sin(time * 0.81 + 1.3) * 0.004 * idle,
      -this.s,
    );
    cam.rotation.set(
      this.pitch + Math.sin(time * 0.67) * 0.0035 * idle,
      this.yaw + Math.sin(time * 0.43 + 0.7) * 0.004 * idle,
      Math.sin(this.phase) * 0.004 * gait + Math.sin(time * 0.37) * 0.0025 * idle,
      'YXZ',
    );
  }
}
