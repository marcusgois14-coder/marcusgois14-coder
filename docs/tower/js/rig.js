// Camera "shots": position + look-at target + half-FOV tangent + vertical lens shift.
// The lens shift keeps verticals parallel in the wide skyline view (architectural shift lens)
// while the camera itself stays low over the water.
import * as THREE from 'three';
import { lerp } from './util.js';

export function makeShot() {
  return { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), tanF: 0.2, shift: 0 };
}

export function copyShot(dst, src) {
  dst.pos.copy(src.pos);
  dst.tgt.copy(src.tgt);
  dst.tanF = src.tanF;
  dst.shift = src.shift;
  return dst;
}

// Zoom is interpolated geometrically so a push-in reads as a constant-speed move.
export function lerpShot(dst, a, b, k) {
  dst.pos.lerpVectors(a.pos, b.pos, k);
  dst.tgt.lerpVectors(a.tgt, b.tgt, k);
  dst.tanF = a.tanF * Math.pow(b.tanF / a.tanF, k);
  dst.shift = lerp(a.shift, b.shift, k);
  return dst;
}

export function applyShot(camera, shot) {
  camera.position.copy(shot.pos);
  camera.lookAt(shot.tgt);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(shot.tanF));
  camera.updateProjectionMatrix();
  if (shot.shift !== 0) {
    // Points at eye level land at ndc.y = -shift.
    camera.projectionMatrix.elements[9] = shot.shift;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateMatrixWorld();
}
