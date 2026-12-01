// One shared canvas texture for the whole world: a white block (every un-textured vertex samples it)
// plus brand wordmarks and painted lettering. Decals reference entries by name: atlas.rect.mark etc.
import * as THREE from 'three';
import { PALETTE, BRAND } from './config.js';
import { rng } from './util.js';

const W = 2048, H = 1024, PAD = 8;

// Glazed office facade: 44 x 16 panes of 16 px, lit in runs so whole stretches of a floor glow.
export const FACADE = { cols: 44, rows: 16 };
function paintFacade(ctx, x, y, w, h) {
  const rnd = rng(2027), cw = w / FACADE.cols, rh = h / FACADE.rows;
  const lit = ['#ffd67d', '#ffe3a0', '#ffc95f', '#ffedc0', '#ffd67d'], dark = ['#2c3138', '#353b44', '#262a31'];
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(x, y, w, h);
  for (let r = 0; r < FACADE.rows; r++) {
    const bias = 0.25 + rnd() * 0.65;
    let on = rnd() < bias;
    for (let c = 0; c < FACADE.cols; c++) {
      if (rnd() < 0.22) on = rnd() < bias;
      ctx.fillStyle = on ? lit[Math.floor(rnd() * lit.length)] : dark[Math.floor(rnd() * dark.length)];
      ctx.fillRect(x + c * cw + 1.5, y + r * rh + 3.5, cw - 3, rh - 5);
    }
  }
}
// Double-height lobby glazing: tall warm panes, brighter towards the floor.
function paintLobby(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#ffcf6e'); grad.addColorStop(1, '#fff0c8');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(x, y, w, 14);
  for (let c = 0; c <= 10; c++) ctx.fillRect(x + (c * w) / 10 - 2, y, 4, h);
  ctx.fillRect(x, y + h * 0.5, w, 4);
}

// name, text (or paint), size (px box), foreground, background, font weight, italic skew
const ENTRIES = [
  { name: 'mark', text: BRAND, w: 1024, h: 256, fg: '#ffffff', bg: PALETTE.red, weight: 800, skew: -0.16 },
  { name: 'facade', paint: paintFacade, w: 704, h: 256, bg: '#1b1e23' },
  { name: 'markInv', text: BRAND, w: 1024, h: 256, fg: PALETTE.red, bg: '#ffffff', weight: 800, skew: -0.16 },
  { name: 'customs', text: 'CUSTOMS', w: 1024, h: 256, fg: PALETTE.red, bg: '#ffffff', weight: 700, skew: 0, spacing: 14 },
  { name: 'markTall', text: BRAND, w: 640, h: 256, fg: '#ffffff', bg: PALETTE.red, weight: 800, skew: -0.16 },
  { name: 'lobby', paint: paintLobby, w: 320, h: 256, bg: '#1b1e23' },
];

function drawText(ctx, e, x, y) {
  ctx.save();
  ctx.translate(x + e.w / 2, y + e.h / 2);
  ctx.transform(1, 0, e.skew, 1, 0, 0);
  ctx.fillStyle = e.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = (e.spacing || 0) + 'px';
  let size = e.h * 0.8;
  const font = (s) => `${e.weight} ${s}px Outfit, "Sora", "Helvetica Neue", Arial, sans-serif`;
  ctx.font = font(size);
  const maxW = e.w * 0.9;
  const m = ctx.measureText(e.text);
  if (m.width > maxW) { size *= maxW / m.width; ctx.font = font(size); }
  const mm = ctx.measureText(e.text);
  const asc = mm.actualBoundingBoxAscent || size * 0.72, desc = mm.actualBoundingBoxDescent || 0;
  ctx.fillText(e.text, 0, (asc - desc) / 2);
  ctx.restore();
}

/** Build the atlas. Call after document.fonts.ready so the wordmark uses the web font. */
export function createAtlas(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const rect = {};
  // shelf packing; the first 256x256 block stays white for un-textured geometry
  let x = 256 + PAD, y = PAD, rowH = 0;
  for (const e of ENTRIES) {
    if (x + e.w + PAD > W) { x = PAD; y += rowH + PAD * 2; rowH = 0; }
    ctx.fillStyle = e.bg;
    ctx.fillRect(x - PAD, y - PAD, e.w + PAD * 2, e.h + PAD * 2);
    if (e.paint) e.paint(ctx, x, y, e.w, e.h); else drawText(ctx, e, x, y);
    const inset = 1.5;
    rect[e.name] = [(x + inset) / W, 1 - (y + e.h - inset) / H, (x + e.w - inset) / W, 1 - (y + inset) / H];
    x += e.w + PAD * 2; rowH = Math.max(rowH, e.h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, rect, white: [64 / W, 1 - 64 / H] };
}
