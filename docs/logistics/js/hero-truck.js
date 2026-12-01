// Hero semi-truck for the showcase section: cab-over tractor and a curtain-side trailer, split into a
// few meshes by finish (paint + decals, chrome, glass, rubber, lamps) so the studio environment can
// give each its own sheen. Front = +X, wheels on y = 0, king-pin over x = 0.
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo } from './util.js';

const RED = P.red, DEEP = P.redDeep;

function wheel(tyre, chrome, x, z, w, r = 0.53) {
  const side = Math.sign(z) || 1;
  tyre.cyl(r, w, x, r, z, '#ffffff', 'z', 22);
  chrome.cyl(r * 0.62, 0.06, x, r, z + side * (w / 2 + 0.01), '#ffffff', 'z', 18);
  chrome.cyl(r * 0.5, 0.1, x, r, z + side * (w / 2 - 0.04), '#b9bec6', 'z', 18, 1);
  chrome.cyl(r * 0.2, 0.2, x, r, z + side * (w / 2 + 0.02), '#ffffff', 'z', 10, 0.7);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; chrome.box(0.05, 0.05, 0.05, x + Math.cos(a) * r * 0.36, r + Math.sin(a) * r * 0.36, z + side * (w / 2 + 0.04), '#ffffff'); }
}

function tractor(body, chrome, glass, tyre, lamp) {
  body.box(6.3, 0.3, 0.9, 1.75, 0.82, 0, '#2b2e33');                           // chassis
  body.rbox(2.5, 2.2, 2.5, 0.24, 3.65, 2.05, 0, RED);                          // lower cab
  body.rbox(2.42, 1.2, 2.46, 0.3, 3.6, 3.45, 0, RED);                          // upper cab / high roof
  body.rbox(1.5, 0.5, 2.3, 0.2, 3.2, 4.18, 0, RED);                            // roof spoiler
  body.rbox(0.6, 0.56, 2.52, 0.14, 4.72, 0.72, 0, RED);                        // bumper
  body.box(0.1, 0.2, 2.1, 5.0, 0.5, 0, '#2b2e33');
  body.box(0.07, 1.02, 1.86, 4.905, 1.62, 0, '#23262b');                       // grille
  for (const y of [1.3, 1.62, 1.94]) chrome.box(0.05, 0.07, 1.7, 4.95, y, 0, '#ffffff');
  chrome.box(0.05, 0.3, 0.5, 4.96, 2.16, 0, '#ffffff');
  glass.box(0.07, 1.06, 2.2, 4.9, 2.92, 0, '#ffffff');                         // windscreen
  body.box(0.3, 0.14, 2.36, 4.98, 3.56, 0, '#23262b');                         // sun visor
  for (const s of [1, -1]) {
    glass.box(1.05, 0.82, 0.06, 4.2, 2.95, s * 1.235, '#ffffff');              // side windows
    body.box(0.06, 2.3, 0.5, 2.36, 2.6, s * 1.3, DEEP);                        // cab side fins
    body.box(0.08, 0.1, 0.42, 4.75, 3.1, s * 1.46, '#23262b');                 // mirror arms
    body.rbox(0.16, 0.62, 0.3, 0.05, 4.82, 2.82, s * 1.66, RED);
    chrome.box(0.02, 0.5, 0.22, 4.73, 2.82, s * 1.66, '#ffffff');
    lamp.box(0.07, 0.2, 0.5, 5.02, 0.86, s * 0.86, '#fff6de');                 // headlights
    lamp.box(0.07, 0.07, 0.3, 5.03, 0.6, s * 0.9, '#ffb347');
    lamp.box(0.06, 0.06, 0.16, 4.5, 4.08, s * 0.9, '#ffb347');                 // roof markers
    body.box(1.9, 0.62, 0.1, 1.85, 0.86, s * 1.2, RED);                        // side skirts
    chrome.cyl(0.33, 1.3, 1.9, 0.76, s * 0.98, '#ffffff', 'x', 14);            // tanks
    body.box(0.5, 0.06, 0.4, 4.3, 0.55, s * 1.12, '#2b2e33');                  // steps
    body.box(0.5, 0.06, 0.4, 4.3, 0.95, s * 1.12, '#2b2e33');
    body.rbox(1.7, 0.14, 0.7, 0.06, 0, 1.22, s * 0.93, RED);                   // rear mudguards
    wheel(tyre, chrome, 0, s * 0.94, 0.66);
    wheel(tyre, chrome, 3.75, s * 1.06, 0.36);
  }
  chrome.cyl(0.09, 2.6, 2.2, 2.9, 1.0, '#ffffff', 'y', 10);                    // exhaust stack
  body.cyl(0.56, 0.14, 0.15, 1.05, 0, '#2b2e33', 'y', 16);                     // fifth wheel
}

function trailer(body, chrome, tyre, lamp, rect) {
  const x0 = -12.25, x1 = 1.35, len = x1 - x0, cx = (x0 + x1) / 2, y0 = 1.2, y1 = 4.02, hw = 1.275;
  body.box(len, y1 - y0, hw * 2, cx, (y0 + y1) / 2, 0, RED);                   // curtain body
  body.box(len + 0.04, 0.12, hw * 2 + 0.04, cx, y1 + 0.02, 0, '#e9ebee');      // roof edge
  body.box(0.1, y1 - y0 + 0.1, hw * 2 + 0.06, x1, (y0 + y1) / 2, 0, DEEP);     // bulkhead and rear frame
  body.box(0.1, y1 - y0 + 0.1, hw * 2 + 0.06, x0, (y0 + y1) / 2, 0, DEEP);
  chrome.box(len + 0.06, 0.16, hw * 2 + 0.08, cx, y0 - 0.02, 0, '#ffffff');    // side rave
  for (const s of [1, -1]) {
    for (let x = x0 + 0.55; x < x1 - 0.2; x += 0.62) {                         // curtain straps and buckles
      body.box(0.05, y1 - y0 - 0.16, 0.02, x, (y0 + y1) / 2, s * (hw + 0.012), DEEP);
      chrome.box(0.09, 0.14, 0.04, x, y0 + 0.16, s * (hw + 0.03), '#ffffff');
    }
    body.decal(8.4, 2.1, rect.mark, cx - 0.2, (y0 + y1) / 2 + 0.08, s * (hw + 0.03), s > 0 ? 0 : Math.PI);
    chrome.box(4.4, 0.09, 0.05, -4.2, 0.78, s * 1.22, '#ffffff');              // underrun rails
    chrome.box(4.4, 0.09, 0.05, -4.2, 0.5, s * 1.22, '#ffffff');
    for (const x of [-6.3, -4.2, -2.1]) body.box(0.07, 0.5, 0.05, x, 0.66, s * 1.2, '#2b2e33');
    body.box(0.14, 0.95, 0.14, -0.9, 0.56, s * 0.72, '#2b2e33');               // landing legs
    for (const x of [-8.05, -9.4, -10.75]) { wheel(tyre, chrome, x, s * 0.96, 0.4); body.rbox(1.2, 0.08, 0.5, 0.03, x, 1.12, s * 0.98, '#2b2e33'); }
    lamp.box(0.06, 0.16, 0.42, x0 - 0.08, 0.98, s * 0.92, '#ff5a4d');          // tail lights
    lamp.box(0.2, 0.06, 0.03, -3, 1.06, s * (hw + 0.05), '#ffb347');           // side markers
    lamp.box(0.2, 0.06, 0.03, -7, 1.06, s * (hw + 0.05), '#ffb347');
    chrome.box(0.05, y1 - y0 - 0.3, 0.05, x0 - 0.07, (y0 + y1) / 2, s * 0.45, '#ffffff'); // door bars
  }
  body.box(len - 1.2, 0.3, 1.0, cx - 0.2, 1.0, 0, '#2b2e33');                  // chassis beam
  body.box(0.16, 0.2, 2.44, x0 + 0.1, 0.62, 0, '#2b2e33');                     // rear underrun
  body.box(1.6, 0.6, 0.7, -2.6, 0.8, 0, '#2b2e33');                            // pallet box
}

/** Returns a Group holding the rig; `atlas` supplies the wordmark texture and rect. */
export function buildHeroTruck(atlas) {
  const body = new Geo(), chrome = new Geo(), glass = new Geo(), tyre = new Geo(), lamp = new Geo();
  tractor(body, chrome, glass, tyre, lamp);
  trailer(body, chrome, tyre, lamp, atlas.rect);
  const rig = new THREE.Group();
  const add = (geo, material) => rig.add(new THREE.Mesh(geo.build(), material));
  add(body, new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas.texture, roughness: 0.42, metalness: 0.08 }));
  add(chrome, new THREE.MeshStandardMaterial({ vertexColors: true, color: '#e6e9ee', roughness: 0.16, metalness: 1 }));
  add(glass, new THREE.MeshStandardMaterial({ color: '#171b21', roughness: 0.06, metalness: 0.7 }));
  add(tyre, new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.92, metalness: 0 }));
  add(lamp, new THREE.MeshBasicMaterial({ vertexColors: true }));
  return rig;
}
