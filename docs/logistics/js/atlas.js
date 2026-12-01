// One shared canvas texture for the whole world: a white block (every un-textured vertex samples it)
// plus brand wordmarks and painted lettering. Decals reference entries by name: atlas.rect.mark etc.
import * as THREE from 'three';
import { PALETTE, BRAND } from './config.js';

const W = 2048, H = 1024, PAD = 8;

// name, text, size (px box), foreground, background, font weight, italic skew
const ENTRIES = [
  { name: 'mark', text: BRAND, w: 1024, h: 256, fg: '#ffffff', bg: PALETTE.red, weight: 800, skew: -0.16 },
  { name: 'markInv', text: BRAND, w: 1024, h: 256, fg: PALETTE.red, bg: '#ffffff', weight: 800, skew: -0.16 },
  { name: 'customs', text: 'CUSTOMS', w: 1024, h: 256, fg: PALETTE.red, bg: '#ffffff', weight: 700, skew: 0, spacing: 14 },
  { name: 'markTall', text: BRAND, w: 640, h: 256, fg: '#ffffff', bg: PALETTE.red, weight: 800, skew: -0.16 },
];

function drawText(ctx, e, x, y) {
  ctx.fillStyle = e.bg;
  ctx.fillRect(x - PAD, y - PAD, e.w + PAD * 2, e.h + PAD * 2);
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
    drawText(ctx, e, x, y);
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
