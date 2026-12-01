// Procedural VHS box art, drawn on 2D canvases. No images are loaded; every cover is shapes + type.
//
// Module boundary:
//   COVER_FONTS                      font shorthand strings to preload before drawing
//   drawFront(ctx, film, w, h)       front cover into the rect (0,0,w,h) of ctx
//   drawSpine(ctx, film, w, h)       spine (title reads top-to-bottom)
//   spineColor(film)                 base colour of the spine (also the box edge colour)
//   drawBack(ctx, film, w, h)        back cover (synopsis, stills, credits, barcode, rental sticker)
//   drawPoster(ctx, film, w, h)      framed wall poster built from the same key art
// Layouts are chosen by film.art.layout and coloured by film.art.palette = [bg, bg2, accent, title, ink].
// All drawing is resolution independent: the same code fills a 144px atlas cell and a 512px close-up.

import { makeRng } from './config.js';

const SANS = '"Anton", "Haettenschweiler", "Arial Narrow", Impact, sans-serif';
const TITLE_FONT = {
  new: ['400', '"Bungee", "Arial Black", Impact, sans-serif'],
  family: ['400', '"Chewy", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif'],
  comedy: ['400', '"Bowlby One", "Arial Black", Impact, sans-serif'],
  action: ['400', '"Racing Sans One", "Arial Black", Impact, sans-serif'],
  horror: ['400', '"Creepster", "Chiller", Impact, fantasy'],
  scifi: ['800', '"Orbitron", "Arial Black", sans-serif'],
  drama: ['italic 800', '"Playfair Display", Georgia, "Times New Roman", serif'],
  thriller: ['400', SANS],
};

export const COVER_FONTS = [
  ...Object.values(TITLE_FONT).map(([wt, fam]) => `${wt} 32px ${fam.split(',')[0]}`),
  '400 32px "Permanent Marker"', '400 32px "VT323"',
];

const fontOf = (film, px) => { const [wt, fam] = TITLE_FONT[film.section] || TITLE_FONT.thriller; return `${wt} ${px}px ${fam}`; };
const sans = (px) => `400 ${px}px ${SANS}`;

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const contrast = (bg, a = '#ffffff', b = '#141414') => (lum(bg) > 0.55 ? b : a);

// Break `text` into at most maxLines lines and pick the biggest font that fits the box.
function fitLines(ctx, text, fontFn, maxW, maxH, maxLines = 4, leading = 0.98) {
  const words = text.toUpperCase().split(' ');
  let best = { size: 0, lines: [text.toUpperCase()] };
  ctx.font = fontFn(100);
  const widths = words.map((w) => ctx.measureText(w).width);
  const space = ctx.measureText(' ').width;
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
    const target = total / n;
    const lines = []; let cur = [], curW = 0;
    words.forEach((w, i) => {
      const add = widths[i] + (cur.length ? space : 0);
      if (cur.length && curW + add > target * 1.12 && lines.length < n - 1) { lines.push(cur); cur = [w]; curW = widths[i]; }
      else { cur.push(w); curW += add; }
    });
    lines.push(cur);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l.join(' ')).width));
    const size = Math.min((maxW / widest) * 100, maxH / (lines.length * leading));
    if (size > best.size) best = { size, lines: lines.map((l) => l.join(' ')) };
  }
  return best;
}

function drawTitle(ctx, film, cx, top, maxW, maxH, opt = {}) {
  const fontFn = opt.fontFn || ((px) => fontOf(film, px));
  const lead = opt.leading || 0.98;
  const fit = fitLines(ctx, film.title, fontFn, maxW, maxH, opt.maxLines || 4, lead);
  const size = fit.size;
  ctx.font = fontFn(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const blockH = fit.lines.length * size * lead;
  let y = top + (maxH - blockH) / 2 + size * lead * 0.5;
  for (const line of fit.lines) {
    if (opt.shadow) { ctx.fillStyle = opt.shadow; ctx.fillText(line, cx + size * 0.06, y + size * 0.07); }
    if (opt.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.14; ctx.strokeStyle = opt.stroke; ctx.strokeText(line, cx, y); }
    ctx.fillStyle = opt.fill || film.art.palette[3];
    ctx.fillText(line, cx, y);
    y += size * lead;
  }
  return { size, lines: fit.lines.length };
}

function small(ctx, text, x, y, px, color, align = 'center', maxW) {
  ctx.font = sans(px); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), x, y, maxW);
}

const vgrad = (ctx, y0, y1, stops) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};

function halftone(ctx, w, h, color, alpha, step) {
  ctx.save(); ctx.fillStyle = color;
  for (let y = 0, row = 0; y < h; y += step, row++) {
    for (let x = (row % 2) * step * 0.5; x < w; x += step) {
      const r = step * 0.42 * (y / h);
      if (r < 0.3) continue;
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  }
  ctx.restore();
}

function skyline(ctx, w, y, h, color, rng, minW = 0.05, maxW = 0.13) {
  ctx.fillStyle = color;
  let x = -w * 0.02;
  while (x < w) {
    const bw = w * rng.range(minW, maxW), bh = h * rng.range(0.3, 1);
    ctx.fillRect(x, y - bh, bw + 1, bh + 1);
    if (rng.chance(0.3)) ctx.fillRect(x + bw * 0.4, y - bh - h * 0.18, bw * 0.12, h * 0.2);
    x += bw;
  }
}

function figure(ctx, cx, base, s, color) {
  // A person built from blocks: head, shoulders, tapering body.
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx, base - s * 1.52, s * 0.2, 0, 6.283); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.5, base - s * 1.22); ctx.lineTo(cx + s * 0.5, base - s * 1.22);
  ctx.lineTo(cx + s * 0.62, base - s * 0.45); ctx.lineTo(cx + s * 0.34, base - s * 0.45);
  ctx.lineTo(cx + s * 0.3, base); ctx.lineTo(cx - s * 0.3, base);
  ctx.lineTo(cx - s * 0.34, base - s * 0.45); ctx.lineTo(cx - s * 0.62, base - s * 0.45);
  ctx.closePath(); ctx.fill();
}

function badge(ctx, film, x, y, r) {
  // Studio-style roundel + "VHS" mark shared by every cover.
  const [, , accent, , ink] = film.art.palette;
  ctx.fillStyle = contrast(ink, '#ffffff', '#111111');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.moveTo(x - r * 0.45, y - r * 0.5); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x - r * 0.45, y + r * 0.5); ctx.closePath(); ctx.fill();
}

function footer(ctx, film, w, h) {
  const [, , , , ink] = film.art.palette;
  const fh = h * 0.07;
  ctx.fillStyle = ink; ctx.fillRect(0, h - fh, w, fh);
  const fg = contrast(ink);
  badge(ctx, film, w * 0.09, h - fh / 2, fh * 0.33);
  small(ctx, 'VHS', w * 0.8, h - fh / 2, fh * 0.62, fg, 'center');
  ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.strokeRect(w * 0.885, h - fh * 0.8, w * 0.075, fh * 0.6);
  small(ctx, film.genres[0].length > 6 ? 'PG' : 'R', w * 0.9225, h - fh / 2, fh * 0.4, fg);
  small(ctx, `${film.director}`, w * 0.45, h - fh / 2, fh * 0.36, fg, 'center', w * 0.5);
}

// ---------- key-art layouts ----------

const LAYOUTS = {
  sunburst(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const cx = w * rng.range(0.4, 0.6), cy = h * 0.4;
    ctx.fillStyle = bg2; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 16; i += 2) {
      const a0 = (i / 16) * 6.283 + 0.2, a1 = ((i + 1) / 16) * 6.283 + 0.2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * h, cy + Math.sin(a0) * h); ctx.lineTo(cx + Math.cos(a1) * h, cy + Math.sin(a1) * h);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, w * 0.27, 0, 6.283); ctx.fill();
    figure(ctx, cx, h * 0.66, w * 0.3, ink);
    ctx.save(); ctx.translate(w / 2, h * 0.76); ctx.rotate(-0.07);
    ctx.fillStyle = ink; ctx.fillRect(-w * 0.6, -h * 0.13, w * 1.2, h * 0.26);
    drawTitle(ctx, f, 0, -h * 0.115, w * 0.86, h * 0.23, { fill: title === ink ? bg2 : title });
    ctx.restore();
    small(ctx, f.tagline, w / 2, h * 0.055, h * 0.03, contrast(bg), 'center', w * 0.9);
  },

  grid(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h * 0.6, [[0, ink], [1, bg]]); ctx.fillRect(0, 0, w, h);
    const hy = h * 0.6, sx = w * 0.5, sr = w * 0.3;
    ctx.fillStyle = vgrad(ctx, hy - sr * 2, hy, [[0, accent], [1, bg2]]);
    ctx.beginPath(); ctx.arc(sx, hy - sr * 0.55, sr, 0, 6.283); ctx.fill();
    ctx.fillStyle = bg;
    for (let i = 0; i < 5; i++) ctx.fillRect(sx - sr, hy - sr * 0.55 + sr * (0.12 + i * 0.19), sr * 2, sr * (0.03 + i * 0.022));
    ctx.fillStyle = ink; ctx.fillRect(0, hy, w, h - hy);
    ctx.strokeStyle = bg2; ctx.lineWidth = Math.max(1, w * 0.008); ctx.globalAlpha = 0.9;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(sx + i * w * 0.035, hy); ctx.lineTo(sx + i * w * 0.32, h); ctx.stroke(); }
    for (let i = 0; i < 7; i++) { const y = hy + (h - hy) * Math.pow(i / 7, 1.9); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (rng.chance(0.6)) skyline(ctx, w, hy, h * 0.1, ink, rng);
    drawTitle(ctx, f, w / 2, h * 0.05, w * 0.88, h * 0.24, { fill: title, shadow: bg2 });
    small(ctx, f.tagline, w / 2, h * 0.885, h * 0.03, contrast(ink), 'center', w * 0.9);
  },

  blocks(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bg2; ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(w * rng.range(0.3, 0.7), h * 0.3, w * 0.3, 0, 6.283); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(-w * 0.1, h * 0.56); ctx.lineTo(w * 0.35, h * 0.22); ctx.lineTo(w * 0.62, h * 0.44); ctx.lineTo(w * 0.8, h * 0.3); ctx.lineTo(w * 1.1, h * 0.56); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(w / 2, h * 0.6); ctx.rotate(rng.range(-0.06, 0.06));
    ctx.fillStyle = contrast(title, '#f4f4ee', '#111111'); ctx.fillRect(-w * 0.46, -h * 0.12, w * 0.92, h * 0.24);
    drawTitle(ctx, f, 0, -h * 0.105, w * 0.84, h * 0.21, { fill: title });
    ctx.restore();
    small(ctx, f.cast.join('   '), w / 2, h * 0.06, h * 0.028, contrast(bg), 'center', w * 0.9);
    small(ctx, f.tagline, w / 2, h * 0.84, h * 0.03, contrast(bg2), 'center', w * 0.9);
  },

  silhouette(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    halftone(ctx, w, h * 0.7, accent, 0.5, w * 0.06);
    const two = rng.chance(0.5);
    if (two) { figure(ctx, w * 0.3, h * 0.74, w * 0.3, ink); figure(ctx, w * 0.68, h * 0.74, w * 0.36, ink); }
    else figure(ctx, w * 0.5, h * 0.76, w * 0.46, ink);
    ctx.fillStyle = accent; ctx.fillRect(0, h * 0.6, w, h * 0.012);
    drawTitle(ctx, f, w / 2, h * 0.62, w * 0.9, h * 0.27, { fill: title, stroke: title === ink ? contrast(title) : ink });
    small(ctx, f.cast[0] + '  ·  ' + f.cast[1], w / 2, h * 0.05, h * 0.032, contrast(bg), 'center', w * 0.9);
  },

  night(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h * 0.8, [[0, ink], [0.55, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) { ctx.globalAlpha = rng.range(0.2, 0.9); const r = w * rng.range(0.003, 0.009); ctx.fillRect(rng() * w, rng() * h * 0.6, r, r); }
    ctx.globalAlpha = 1;
    const mx = w * rng.range(0.25, 0.75), my = h * 0.5, mr = w * 0.2;
    const glow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 2.6);
    glow.addColorStop(0, accent); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.45; ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
    // lone house / tower against the moon
    ctx.fillStyle = ink;
    const hx = w * rng.range(0.3, 0.6);
    ctx.fillRect(hx, h * 0.62, w * 0.24, h * 0.2);
    ctx.beginPath(); ctx.moveTo(hx - w * 0.03, h * 0.62); ctx.lineTo(hx + w * 0.12, h * 0.53); ctx.lineTo(hx + w * 0.27, h * 0.62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(hx + w * 0.14, h * 0.66, w * 0.045, h * 0.035);
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(0, h * 0.8); ctx.quadraticCurveTo(w * 0.3, h * 0.7, w * 0.6, h * 0.79); ctx.quadraticCurveTo(w * 0.85, h * 0.84, w, h * 0.76); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    drawTitle(ctx, f, w / 2, h * 0.06, w * 0.88, h * 0.28, { fill: title, shadow: 'rgba(0,0,0,.7)' });
    small(ctx, f.tagline, w / 2, h * 0.875, h * 0.03, title, 'center', w * 0.9);
  },

  stripes(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(rng.chance(0.5) ? -0.5 : 0.5);
    ctx.fillStyle = bg2;
    for (let i = -8; i < 8; i += 2) ctx.fillRect(-h, i * h * 0.075, h * 2, h * 0.075);
    ctx.restore();
    const bx = w * rng.range(0.28, 0.72), by = h * 0.26, br = w * 0.26;
    ctx.fillStyle = accent; ctx.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r = i % 2 ? br : br * 0.8; ctx.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    small(ctx, String(f.year), bx, by, br * 0.6, contrast(accent));
    ctx.save(); ctx.translate(w / 2, h * 0.62); ctx.rotate(-0.1);
    ctx.fillStyle = ink === title ? contrast(ink) : ink; ctx.fillRect(-w * 0.7, -h * 0.15, w * 1.4, h * 0.3);
    drawTitle(ctx, f, 0, -h * 0.135, w * 0.86, h * 0.27, { fill: title });
    ctx.restore();
    small(ctx, f.tagline, w / 2, h * 0.875, h * 0.03, contrast(bg), 'center', w * 0.9);
  },

  frame(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = bg2; ctx.lineWidth = w * 0.02; ctx.strokeRect(w * 0.06, h * 0.035, w * 0.88, h * 0.875);
    ctx.lineWidth = Math.max(1, w * 0.006); ctx.strokeRect(w * 0.09, h * 0.052, w * 0.82, h * 0.841);
    // oval vignette with a little landscape inside
    ctx.save();
    ctx.beginPath(); ctx.ellipse(w / 2, h * 0.33, w * 0.3, h * 0.2, 0, 0, 6.283); ctx.clip();
    ctx.fillStyle = vgrad(ctx, h * 0.13, h * 0.53, [[0, bg2], [0.6, accent], [1, bg]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = contrast(bg, '#f6ecd2', '#16120e'); ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(w * rng.range(0.38, 0.62), h * 0.3, w * 0.09, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(0, h * 0.46); ctx.quadraticCurveTo(w * 0.4, h * 0.36, w, h * 0.44); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    figure(ctx, w * rng.range(0.4, 0.6), h * 0.5, w * 0.09, ink);
    ctx.restore();
    drawTitle(ctx, f, w / 2, h * 0.56, w * 0.74, h * 0.23, { fill: title, leading: 1.05 });
    ctx.fillStyle = bg2; ctx.fillRect(w * 0.35, h * 0.815, w * 0.3, Math.max(1, h * 0.004));
    small(ctx, 'A FILM BY ' + f.director, w / 2, h * 0.85, h * 0.03, contrast(bg), 'center', w * 0.74);
    small(ctx, f.cast.join(' · '), w / 2, h * 0.09, h * 0.026, contrast(bg), 'center', w * 0.74);
  },

  cartoon(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, bg], [1, '#ffffff']]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 3; i++) { const x = w * rng.range(0.1, 0.9), y = h * rng.range(0.3, 0.5); ctx.beginPath(); ctx.ellipse(x, y, w * 0.16, h * 0.028, 0, 0, 6.283); ctx.ellipse(x + w * 0.07, y - h * 0.02, w * 0.1, h * 0.03, 0, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg2;
    ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.quadraticCurveTo(w * 0.3, h * 0.58, w * 0.62, h * 0.7); ctx.quadraticCurveTo(w * 0.85, h * 0.77, w, h * 0.66); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    // googly-eyed hero
    const cx = w * rng.range(0.4, 0.6), cy = h * 0.6, r = w * 0.25;
    ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.08, r * 1.08, r * 1.02, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.94, 0, 0, 6.283); ctx.fill();
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx + sgn * r * 0.36, cy - r * 0.2, r * 0.27, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#111111'; ctx.beginPath(); ctx.arc(cx + sgn * r * 0.4, cy - r * 0.15, r * 0.12, 0, 6.283); ctx.fill();
    }
    ctx.strokeStyle = '#111111'; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.22, r * 0.36, 0.25, 2.9); ctx.stroke();
    drawTitle(ctx, f, w / 2, h * 0.04, w * 0.9, h * 0.27, { fill: title, stroke: ink });
    small(ctx, f.tagline, w / 2, h * 0.875, h * 0.032, contrast(bg2), 'center', w * 0.9);
  },
};

// Darkened corners and a faint sheen so the flat artwork reads as a printed sleeve.
function printFinish(ctx, w, h) {
  const v = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.18, w * 0.5, h * 0.5, h * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  const s = ctx.createLinearGradient(0, 0, w, h * 0.6);
  s.addColorStop(0, 'rgba(255,255,255,.1)'); s.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = s; ctx.fillRect(0, 0, w, h);
}

function keyArt(ctx, film, w, h) {
  const rng = makeRng(1000 + film.index * 7919);
  (LAYOUTS[film.art.layout] || LAYOUTS.blocks)(ctx, film, w, h, rng);
}

function clipRect(ctx, x, y, w, h, fn) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); fn(); ctx.restore();
}

export function drawFront(ctx, film, w, h) {
  clipRect(ctx, 0, 0, w, h, () => {
    keyArt(ctx, film, w, h);
    printFinish(ctx, w, h);
    footer(ctx, film, w, h);
  });
}

export function drawPoster(ctx, film, w, h) {
  clipRect(ctx, 0, 0, w, h, () => {
    ctx.fillStyle = '#16161a'; ctx.fillRect(0, 0, w, h);
    const m = w * 0.045;
    ctx.fillStyle = '#f1efe6'; ctx.fillRect(m, m, w - m * 2, h - m * 2);
    clipRect(ctx, m * 1.6, m * 1.6, w - m * 3.2, h - m * 3.2, () => keyArt(ctx, film, w - m * 3.2, h - m * 3.2));
  });
}

// Base colour of the spine; the shelf tapes reuse it for their plain top/bottom/side edges.
export function spineColor(film) {
  const [bg, bg2, , , ink] = film.art.palette;
  return [ink, ink, bg, ink, ink, bg2][film.index % 6];
}

export function drawSpine(ctx, film, w, h) {
  const [, , accent, title] = film.art.palette;
  const base = spineColor(film);
  clipRect(ctx, 0, 0, w, h, () => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.fillRect(0, h * 0.115, w, h * 0.012); ctx.fillRect(0, h * 0.87, w, h * 0.012);
    badge(ctx, film, w / 2, h * 0.06, w * 0.3);
    const fg = contrast(base, lum(title) > 0.5 ? title : '#ffffff', lum(title) < 0.5 ? title : '#141414');
    ctx.save(); ctx.translate(w / 2, h * 0.5); ctx.rotate(Math.PI / 2);
    const fontFn = (px) => fontOf(film, px);
    const fit = fitLines(ctx, film.title, fontFn, h * 0.7, w * 0.74, 1);
    ctx.font = fontFn(fit.size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fg;
    ctx.fillText(fit.lines[0], 0, w * 0.03);
    ctx.restore();
    ctx.fillStyle = contrast(base); ctx.globalAlpha = 0.9;
    ctx.fillRect(w * 0.18, h * 0.9, w * 0.64, h * 0.075);
    ctx.globalAlpha = 1;
    small(ctx, 'VHS', w / 2, h * 0.938, w * 0.3, base, 'center', w * 0.56);
  });
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines = 99) {
  const words = text.split(' '); let line = '', n = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + n * lineH); n++; line = word;
      if (n >= maxLines) return n;
    } else line = test;
  }
  ctx.fillText(line, x, y + n * lineH);
  return n + 1;
}

export function drawBack(ctx, film, w, h) {
  const [bg, bg2, accent, , ink] = film.art.palette;
  const paper = lum(ink) < 0.3 ? ink : '#141416';
  const fg = '#f1efe6';
  const rng = makeRng(77 + film.index * 131);
  clipRect(ctx, 0, 0, w, h, () => {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, w, h * 0.012);
    // two "stills": crops of the key art at different zooms
    const sw = w * 0.4, sh = h * 0.15;
    [[w * 0.07, h * 0.045, 1.5], [w * 0.53, h * 0.045, 2.3]].forEach(([x, y, zoom]) => {
      clipRect(ctx, x, y, sw, sh, () => {
        ctx.translate(-sw * rng.range(0.1, 0.5) * (zoom - 1), -sh * zoom * rng.range(0.5, 1.2));
        keyArt(ctx, film, sw * zoom, sw * zoom * 1.81);
      });
      ctx.strokeStyle = fg; ctx.lineWidth = w * 0.006; ctx.strokeRect(x, y, sw, sh);
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = lum(accent) > 0.25 ? accent : fg; ctx.font = fontOf(film, h * 0.034);
    let y = h * 0.225;
    y += wrap(ctx, film.tagline.toUpperCase(), w * 0.07, y, w * 0.86, h * 0.038, 3) * h * 0.038 + h * 0.014;
    ctx.fillStyle = fg; ctx.font = `400 ${h * 0.0235}px Georgia, "Times New Roman", serif`;
    y += wrap(ctx, film.synopsis, w * 0.07, y, w * 0.86, h * 0.031, 9) * h * 0.031 + h * 0.02;
    ctx.fillStyle = bg2 === paper ? bg : bg2; ctx.fillRect(w * 0.07, y, w * 0.86, h * 0.004);
    y += h * 0.022;
    ctx.fillStyle = fg; ctx.globalAlpha = 0.85; ctx.font = sans(h * 0.022);
    const credits = `LATE FEE HOME VIDEO PRESENTS A ${film.director.toUpperCase()} FILM   ${film.cast.join('   ').toUpperCase()}   "${film.title.toUpperCase()}"   RUNNING TIME ${film.runtime}   COLOUR   HI-FI STEREO   © ${film.year}`;
    wrap(ctx, credits, w * 0.07, y, w * 0.86, h * 0.027, 5);
    ctx.globalAlpha = 1;
    // barcode
    const bx = w * 0.07, byy = h * 0.86, bw = w * 0.3, bh = h * 0.085;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, byy, bw, bh);
    ctx.fillStyle = '#111111';
    for (let x = bx + bw * 0.06; x < bx + bw * 0.94;) { const t = bw * rng.pick([0.012, 0.02, 0.032]); ctx.fillRect(x, byy + bh * 0.1, t, bh * 0.66); x += t + bw * rng.pick([0.012, 0.02]); }
    ctx.font = `400 ${bh * 0.16}px "Courier New", monospace`; ctx.textAlign = 'center';
    ctx.fillText(film.code.replace('-', ' '), bx + bw / 2, byy + bh * 0.8);
    // rating box
    ctx.strokeStyle = fg; ctx.lineWidth = w * 0.007; ctx.strokeRect(w * 0.42, byy, w * 0.14, bh);
    small(ctx, film.genres[0].length > 6 ? 'PG' : 'R', w * 0.49, byy + bh * 0.42, bh * 0.46, fg);
    small(ctx, 'RATED', w * 0.49, byy + bh * 0.82, bh * 0.16, fg);
    // rental sticker
    ctx.save(); ctx.translate(w * 0.78, byy + bh * 0.42); ctx.rotate(-0.06);
    ctx.fillStyle = '#f6f1d8'; ctx.fillRect(-w * 0.17, -bh * 0.62, w * 0.34, bh * 1.24);
    ctx.fillStyle = '#c5202b'; ctx.fillRect(-w * 0.17, -bh * 0.62, w * 0.34, bh * 0.3);
    small(ctx, 'LATE FEE VIDEO', 0, -bh * 0.46, bh * 0.2, '#ffffff', 'center', w * 0.3);
    ctx.font = `400 ${bh * 0.3}px "VT323", "Courier New", monospace`; ctx.fillStyle = '#1b1b1b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(film.code, 0, -bh * 0.06);
    small(ctx, 'BE KIND · REWIND', 0, bh * 0.36, bh * 0.17, '#1b1b1b', 'center', w * 0.3);
    ctx.restore();
  });
}
