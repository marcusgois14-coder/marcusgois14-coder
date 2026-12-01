// Procedural surface textures (pegboard, carpet, ceiling tile, concrete). All canvas-drawn.

import * as THREE from 'three';
import { CFG, makeRng } from './config.js';

// CPU-backed 2D canvases: they are drawn once and uploaded as textures, which is much faster than
// reading an accelerated canvas back from the GPU.
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

export function canvasTexture(canvas, { repeat = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function speckle(ctx, w, h, rng, count, colors, minR, maxR, alpha) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * rng.range(0.4, 1);
    ctx.fillStyle = rng.pick(colors);
    const r = rng.range(minR, maxR);
    ctx.fillRect(rng() * w, rng() * h, r, r);
  }
  ctx.globalAlpha = 1;
}

// Tiles every PEG_W metres along the run and exactly once over PEG_H metres of height, so the
// soft shadows under each shelf can be baked in at the right rows.
export const PEG_W = 0.6096, PEG_H = 2.1336;

export function pegboardTexture(aniso) {
  const W = 256, H = 896, cols = 16, rows = 56;   // 1.5-inch hole pitch
  const [c, ctx] = makeCanvas(W, H);
  const rng = makeRng(11);
  ctx.fillStyle = '#7b7a60'; ctx.fillRect(0, 0, W, H);
  speckle(ctx, W, H, rng, 5000, ['#6c6b53', '#88876c', '#74735a'], 1, 3, 0.35);
  const px = W / cols, py = H / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * px, y = (j + 0.5) * py;
      ctx.fillStyle = '#2b2a22'; ctx.beginPath(); ctx.arc(x, y, px * 0.17, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(200,198,170,.45)'; ctx.beginPath(); ctx.arc(x + 0.7, y + 1.0, px * 0.17, 0.2, 1.9); ctx.fill();
    }
  }
  const yOf = (m) => H * (1 - m / PEG_H);
  const shade = (top, bottom, a0) => {
    const g = ctx.createLinearGradient(0, yOf(top), 0, yOf(bottom));
    g.addColorStop(0, `rgba(8,8,6,${a0})`); g.addColorStop(1, 'rgba(8,8,6,0)');
    ctx.fillStyle = g; ctx.fillRect(0, yOf(top), W, yOf(bottom) - yOf(top));
  };
  for (const y of [...CFG.shelfY.slice(1), CFG.unitTop]) shade(y - 0.01, y - 0.2, 0.72);
  for (const y of CFG.shelfY) shade(y + 0.012, y + 0.05, 0.4);
  return canvasTexture(c, { repeat: true, aniso });
}

export const CARPET_SIZE = 1.5;

export function carpetTexture(aniso) {
  const S = 512, [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(23);
  ctx.fillStyle = '#3f414c'; ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, rng, 26000, ['#30323b', '#4a4c59', '#555866', '#282a32'], 1, 2.5, 0.8);
  const flecks = ['#86adbf', '#a48fcc', '#bdb17a', '#c47a93', '#70bdb2', '#c6ccd6', '#989fb0'];
  for (let i = 0; i < 3400; i++) {
    ctx.strokeStyle = rng.pick(flecks); ctx.globalAlpha = rng.range(0.45, 0.95); ctx.lineWidth = rng.range(1.2, 2.6);
    const x = rng() * S, y = rng() * S, a = rng() * 6.283, l = rng.range(2, 7);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvasTexture(c, { repeat: true, aniso });
}

export function ceilingTexture(aniso) {
  const S = 256, [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(37);
  ctx.fillStyle = '#6b6862'; ctx.fillRect(0, 0, S, S);
  speckle(ctx, S, S, rng, 5200, ['#514e49', '#5c5953', '#7d7a72', '#45423e'], 1, 3, 0.75);
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = '#55524c'; ctx.globalAlpha = rng.range(0.3, 0.7); ctx.lineWidth = 1;
    const x = rng() * S, y = rng() * S, a = rng() * 6.283, l = rng.range(2, 6);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // T-bar grid: dark rail with a faint highlight
  ctx.fillStyle = '#26251f'; ctx.fillRect(0, 0, S, 5); ctx.fillRect(0, 0, 5, S);
  ctx.fillStyle = 'rgba(190,186,170,.35)'; ctx.fillRect(0, 5, S, 1); ctx.fillRect(5, 0, 1, S);
  return canvasTexture(c, { repeat: true, aniso });
}

export const CONCRETE_SIZE = 1.6;

export function concreteTexture(aniso) {
  const S = 512, [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(53);
  ctx.fillStyle = '#8e8d86'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rng() * S, y = rng() * S, r = rng.range(30, 130);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng.chance(0.5);
    g.addColorStop(0, dark ? 'rgba(70,70,66,.16)' : 'rgba(176,174,165,.16)'); g.addColorStop(1, 'rgba(120,120,112,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, S, S, rng, 9000, ['#77766f', '#a09f97', '#6a6963'], 1, 2.5, 0.5);
  speckle(ctx, S, S, rng, 260, ['#4b4a45', '#55544e'], 2, 5, 0.8);
  // formwork seams and tie holes
  ctx.fillStyle = 'rgba(50,50,46,.4)'; ctx.fillRect(0, 0, S, 2); ctx.fillRect(0, S / 2, S, 2);
  for (const [x, y] of [[S * 0.2, S * 0.25], [S * 0.8, S * 0.25], [S * 0.2, S * 0.75], [S * 0.8, S * 0.75]]) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, 9);
    g.addColorStop(0, '#2c2b28'); g.addColorStop(0.6, '#4f4e49'); g.addColorStop(1, 'rgba(120,120,112,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
  }
  return canvasTexture(c, { repeat: true, aniso });
}
