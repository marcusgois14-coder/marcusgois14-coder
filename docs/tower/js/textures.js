// Procedural textures for the skyline: everything is drawn at runtime, nothing is downloaded.
import * as THREE from 'three';
import { mulberry32, clamp, hexToRgb } from './util.js';

// Blue-hour palette (sRGB hex) shared by the sky shader, the water mirror and the painted facades.
export const PAL = {
  // [height above the waterline in "apparent metres" at the tower plane, colour]
  sky: [
    [0, '#1c80e6'],
    [22, '#1085f5'],
    [70, '#0d86f7'],
    [118, '#0b70e8'],
    [160, '#0a58d0'],
    [250, '#083fa6'],
  ],
  cloudDark: '#0a4fba',
  cloudMid: '#237ce4',
  cloudLight: '#74bcfb',
  warm: '#ffd08a',
  warmDeep: '#ffab4e',
  cream: '#fff1d2',
};

export function canvasTexture(canvas, { repeat = false, mip = true, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.generateMipmaps = mip;
  tex.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  if (repeat) tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// --- Clouds -----------------------------------------------------------------------------------
// The cloud layer covers the sky plane: SKY_W x SKY_H apparent metres, origin at the waterline.
export const SKY_W = 620;
export const SKY_Y0 = -6;
export const SKY_H = 256;

// x, y (apparent metres), rx, ry, coverage, brightness bias
const CLOUDS = [
  [-96, 101, 46, 13, 0.92, -0.2],
  [-80, 77, 36, 8, 1.0, 0.02],
  [-58, 70, 14, 5, 1.0, 0.3],
  [-120, 84, 22, 7, 0.8, -0.1],
  [-90, 50, 16, 4, 0.7, 0.1],
  [-70, 24, 13, 2.8, 0.6, 0.12],
  [-132, 56, 18, 4.5, 0.6, -0.04],
  [-30, 122, 18, 4.5, 0.55, -0.05],
  [112, 101, 42, 12, 0.92, -0.08],
  [95, 91, 18, 6, 1.0, 0.26],
  [89, 62, 27, 8, 1.0, 0.2],
  [60, 73, 11, 4, 0.85, 0.2],
  [118, 44, 18, 5, 0.8, 0.16],
  [48, 31, 12, 2.6, 0.55, 0.14],
  [50, 126, 20, 5, 0.6, -0.1],
  [-186, 90, 40, 11, 0.9, -0.06],
  [-212, 46, 26, 6, 0.8, 0.1],
  [190, 74, 34, 9, 0.9, 0.08],
  [222, 122, 36, 11, 0.9, -0.08],
  [16, 158, 52, 11, 0.7, -0.22],
  [-70, 180, 60, 13, 0.7, -0.26],
  [150, 30, 22, 3.2, 0.55, 0.12],
  [-164, 22, 24, 3.2, 0.55, 0.1],
];

export function makeCloudTexture() {
  const W = 1536;
  const H = 640;
  const rnd = mulberry32(11);
  const lat = new Float32Array(65536);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = xi & 255;
    const x1 = (xi + 1) & 255;
    const y0 = (yi & 255) << 8;
    const y1 = ((yi + 1) & 255) << 8;
    const a = lat[y0 + x0];
    const b = lat[y0 + x1];
    const c = lat[y1 + x0];
    const d = lat[y1 + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const fbm = (x, y, oct) => {
    let s = 0;
    let a = 0.5;
    let f = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      s += a * noise(x * f + o * 17.3, y * f + o * 9.1);
      n += a;
      f *= 2.03;
      a *= 0.52;
    }
    return s / n;
  };
  const cover = (x, y, out) => {
    let m = 0;
    let bias = 0;
    for (let i = 0; i < CLOUDS.length; i++) {
      const c = CLOUDS[i];
      const dx = (x - c[0]) / c[2];
      const dy = (y - c[1]) / c[3];
      const q = dx * dx + dy * dy;
      if (q > 7) continue;
      const g = c[4] * Math.exp(-q * 0.7);
      m += g;
      bias += g * c[5];
    }
    out.bias = m > 1e-4 ? bias / m : 0;
    return Math.min(m, 1);
  };
  // Billowy density: warped fbm thresholded by the local coverage, with wide soft edges.
  const density = (x, y, out) => {
    const m = cover(x, y, out);
    if (m < 0.04) return 0;
    const wx = fbm(x / 60 + 7.7, y / 30 + 2.1, 3) - 0.5;
    const wy = fbm(x / 60 + 1.3, y / 30 + 8.4, 3) - 0.5;
    const n = fbm(x / 30 + wx * 1.6, y / 13 + wy * 1.6, 6);
    return clamp((n - (0.96 - m * 0.8)) * 2.6);
  };

  const dark = hexToRgb(PAL.cloudDark);
  const mid = hexToRgb(PAL.cloudMid);
  const light = hexToRgb(PAL.cloudLight);
  const data = new Uint8Array(W * H * 4);
  const o1 = { bias: 0 };
  const o2 = { bias: 0 };
  for (let j = 0; j < H; j++) {
    const y = SKY_Y0 + ((j + 0.5) / H) * SKY_H;
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * SKY_W;
      const k = (j * W + i) * 4;
      const d = density(x, y, o1);
      let r = mid[0];
      let g = mid[1];
      let b = mid[2];
      if (d > 0.002) {
        // Light arrives from the lower right (afterglow below the horizon).
        const d2 = density(x + 4.2, y - 3.4, o2);
        const patch = fbm(x / 16 + 40.5, y / 8 + 11.2, 3) - 0.5;
        const s = clamp(0.42 + (d - d2) * (0.75 + patch * 1.5) + patch * 0.3 + o1.bias);
        if (s < 0.5) {
          const t = s * 2;
          r = dark[0] + (mid[0] - dark[0]) * t;
          g = dark[1] + (mid[1] - dark[1]) * t;
          b = dark[2] + (mid[2] - dark[2]) * t;
        } else {
          const t = (s - 0.5) * 2;
          r = mid[0] + (light[0] - mid[0]) * t;
          g = mid[1] + (light[1] - mid[1]) * t;
          b = mid[2] + (light[2] - mid[2]) * t;
        }
      }
      data[k] = r;
      data[k + 1] = g;
      data[k + 2] = b;
      data[k + 3] = Math.pow(d, 1.15) * 232;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// --- Neighbouring towers ----------------------------------------------------------------------
// Painted elevations: balcony bands or a punched grid, piers, curtains, a few warm rooms,
// then a wash of atmospheric haze so they sit behind the hero.
export function makeFacadeTexture({
  floors = 26,
  bays = 12,
  style = 'balcony',
  wall = '#8e9cc8',
  glass = '#2a4078',
  seed = 1,
  lit = 0.07,
  haze = 0.22,
  core = 0,
  piers = 3,
  dark = 0,
}) {
  const W = 512;
  const H = 1024;
  const [c, g] = makeCanvas(W, H);
  const rnd = mulberry32(seed);
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  const fh = H / floors;
  const bw = W / bays;
  const lights = [];
  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    for (let b = 0; b < bays; b++) {
      const x = b * bw;
      const isCore = core && Math.abs(b + 0.5 - bays / 2) < core;
      const r = rnd();
      let fill = glass;
      let alpha = 0.78 + rnd() * 0.22;
      if (r < lit) {
        fill = rnd() < 0.65 ? PAL.warm : rnd() < 0.5 ? PAL.cream : PAL.warmDeep;
        alpha = 0.75 + rnd() * 0.25;
        lights.push([x + bw / 2, y + fh * 0.4]);
      } else if (r < lit * 2.2) {
        fill = '#6f84bd';
        alpha = 0.8;
      } else if (r < lit * 3) {
        fill = '#1c2e62';
      }
      g.globalAlpha = alpha;
      g.fillStyle = fill;
      if (style === 'grid') {
        g.fillRect(x + bw * 0.17, y + fh * 0.2, bw * 0.66, fh * 0.6);
        g.globalAlpha = 0.22;
        g.fillStyle = '#16264f';
        g.fillRect(x + bw * 0.17, y + fh * 0.2, bw * 0.66, fh * 0.14);
      } else if (isCore) {
        g.fillRect(x + bw * 0.32, y + fh * 0.22, bw * 0.36, fh * 0.42);
      } else {
        // glazing strip above a solid balcony front
        g.fillRect(x + bw * 0.05, y + fh * 0.08, bw * 0.9, fh * 0.5);
        g.globalAlpha = 0.34;
        g.fillStyle = '#16264f';
        g.fillRect(x, y + fh * 0.06, bw, fh * 0.1);
        g.globalAlpha = 0.5;
        g.fillStyle = '#d6def6';
        g.fillRect(x, y + fh * 0.6, bw, Math.max(1.5, fh * 0.07));
      }
    }
  }
  g.globalAlpha = 1;
  // structural piers and a darker recess give the slab some relief
  for (let b = 0; b <= bays; b += piers) {
    g.fillStyle = wall;
    g.fillRect(b * bw - bw * 0.11, 0, bw * 0.22, H);
    g.fillStyle = 'rgba(20,34,80,0.22)';
    g.fillRect(b * bw + bw * 0.11, 0, bw * 0.07, H);
  }
  if (dark) {
    g.fillStyle = `rgba(16,30,74,${dark})`;
    g.fillRect(W * 0.44, 0, W * 0.12, H);
  }
  // warm rooms bleed a little light
  g.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of lights) {
    const gl = g.createRadialGradient(lx, ly, 0, lx, ly, bw * 1.3);
    gl.addColorStop(0, 'rgba(255,190,110,0.32)');
    gl.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = gl;
    g.fillRect(lx - bw * 1.3, ly - bw * 1.3, bw * 2.6, bw * 2.6);
  }
  g.globalCompositeOperation = 'source-over';
  // grain
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(10,20,60,0.06)';
    g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 1 + rnd() * 2);
  }
  // light falls off down the facade, haze builds up towards the ground
  const fall = g.createLinearGradient(0, 0, 0, H);
  fall.addColorStop(0, 'rgba(255,255,255,0.05)');
  fall.addColorStop(0.5, 'rgba(255,255,255,0)');
  fall.addColorStop(1, 'rgba(12,30,90,0.16)');
  g.fillStyle = fall;
  g.fillRect(0, 0, W, H);
  const form = g.createLinearGradient(0, 0, W, 0);
  form.addColorStop(0, 'rgba(255,255,255,0.07)');
  form.addColorStop(0.45, 'rgba(255,255,255,0)');
  form.addColorStop(1, 'rgba(8,20,70,0.2)');
  g.fillStyle = form;
  g.fillRect(0, 0, W, H);
  const hz = g.createLinearGradient(0, 0, 0, H);
  hz.addColorStop(0, `rgba(16,112,232,${haze * 0.8})`);
  hz.addColorStop(1, `rgba(22,122,236,${Math.min(0.9, haze * 1.4)})`);
  g.fillStyle = hz;
  g.fillRect(0, 0, W, H);
  return canvasTexture(c, { aniso: 8 });
}

// Low waterfront houses: dusk-grey walls, a pale parapet and a few warm openings.
export function makeHouseTexture(seed) {
  const [c, g] = makeCanvas(128, 64);
  const rnd = mulberry32(seed);
  g.fillStyle = '#5a6ea8';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#8093c8';
  g.fillRect(0, 0, 128, 6);
  const cols = 5 + Math.floor(rnd() * 4);
  const rows = 1 + Math.floor(rnd() * 2);
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const lit = rnd() < 0.4;
      g.fillStyle = lit ? (rnd() < 0.6 ? PAL.warm : PAL.warmDeep) : '#273b76';
      const w = 128 / cols;
      const h = 52 / rows;
      g.fillRect(i * w + w * 0.24, 11 + r * h + h * 0.18, w * 0.52, h * 0.56);
    }
  }
  return canvasTexture(c, { mip: true, aniso: 2 });
}

// --- Hero tower details ------------------------------------------------------------------------
// Glass balustrade: faint body, brighter handrail at the top edge.
export function makeRailingTexture() {
  const [c, g] = makeCanvas(4, 64);
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(214,236,255,0.95)');
  grad.addColorStop(0.09, 'rgba(190,226,255,0.85)');
  grad.addColorStop(0.12, 'rgba(120,196,255,0.36)');
  grad.addColorStop(1, 'rgba(96,170,250,0.2)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  return canvasTexture(c, { mip: false });
}

// Double-height lobby glowing behind the palms: back-lit stone wall, piers and a canopy line.
export function makeLobbyTexture() {
  const [c, g] = makeCanvas(1024, 192);
  const rnd = mulberry32(5);
  const base = g.createLinearGradient(0, 0, 0, 192);
  base.addColorStop(0, '#c98a44');
  base.addColorStop(0.3, '#f2c27c');
  base.addColorStop(0.72, '#f7d49a');
  base.addColorStop(1, '#d99a52');
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 192);
  const bays = 13;
  const bw = 1024 / bays;
  for (let i = 0; i < bays; i++) {
    const x = i * bw;
    const centre = Math.abs(i - (bays - 1) / 2);
    // warm pools of light between piers, strongest at the entrance
    const pool = g.createRadialGradient(x + bw / 2, 120, 4, x + bw / 2, 120, bw * 0.75);
    pool.addColorStop(0, `rgba(255,244,214,${centre < 1.5 ? 0.9 : 0.3 + rnd() * 0.4})`);
    pool.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = pool;
    g.fillRect(x, 0, bw, 192);
    if (rnd() < 0.45 && centre > 1) {
      g.fillStyle = 'rgba(196,128,62,0.42)';
      g.fillRect(x + bw * 0.18, 70, bw * 0.64, 122);
    }
    g.fillStyle = 'rgba(120,74,34,0.78)';
    g.fillRect(x - 3, 0, 6, 192);
  }
  g.fillStyle = 'rgba(120,74,34,0.78)';
  g.fillRect(1021, 0, 3, 192);
  g.fillStyle = 'rgba(110,66,30,0.55)';
  g.fillRect(0, 58, 1024, 4);
  const top = g.createLinearGradient(0, 0, 0, 40);
  top.addColorStop(0, 'rgba(110,60,20,0.5)');
  top.addColorStop(1, 'rgba(110,60,20,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, 1024, 40);
  return canvasTexture(c);
}

export function makeGlowTexture() {
  const [c, g] = makeCanvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return canvasTexture(c, { mip: false });
}

// Front elevation of the lit skyline, mirrored by the water shader.
// draw(g, toX, toY) paints in apparent metres via the two mapping functions.
export function makeMirrorTexture(halfSpan, height, draw) {
  const [c, g] = makeCanvas(1024, 256);
  const toX = (x) => (x / (2 * halfSpan) + 0.5) * 1024;
  const toY = (y) => 256 - (y / height) * 256;
  const sky = g.createLinearGradient(0, toY(0), 0, toY(height));
  for (const [h, col] of PAL.sky) if (h <= height) sky.addColorStop(h / height, col);
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 256);
  draw(g, toX, toY);
  // cheap blur: bounce through a smaller canvas
  const [s, sg] = makeCanvas(256, 128);
  sg.drawImage(c, 0, 0, 256, 128);
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.65;
  g.drawImage(s, 0, 0, 1024, 256);
  g.globalAlpha = 1;
  const tex = canvasTexture(c, { mip: false });
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
