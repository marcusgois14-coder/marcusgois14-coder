// Drawing kit shared by the box-art layouts: type fitting, gradients, halftone and the simple
// shape-built props (figures, busts, skylines) that every layout composes. Canvas 2D only.

import { makeRng } from './config.js';

export { makeRng };

export const SANS = '"Anton", "Haettenschweiler", "Arial Narrow", Impact, sans-serif';
const F = {
  bungee: ['400', '"Bungee", "Arial Black", Impact, sans-serif'],
  chewy: ['400', '"Chewy", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif'],
  bowlby: ['400', '"Bowlby One", "Arial Black", Impact, sans-serif'],
  racing: ['400', '"Racing Sans One", "Arial Black", Impact, sans-serif'],
  creep: ['400', '"Creepster", "Chiller", Impact, fantasy'],
  orbit: ['800', '"Orbitron", "Arial Black", sans-serif'],
  playI: ['italic 800', '"Playfair Display", Georgia, "Times New Roman", serif'],
  play: ['800', '"Playfair Display", Georgia, "Times New Roman", serif'],
  anton: ['400', SANS],
  slab: ['400', '"Alfa Slab One", Rockwell, "Arial Black", serif'],
  right: ['400', '"Righteous", "Arial Rounded MT Bold", "Arial Black", sans-serif'],
  ops: ['400', '"Black Ops One", "Stencil", Impact, sans-serif'],
  elite: ['400', '"Special Elite", "Courier New", monospace'],
  marker: ['400', '"Permanent Marker", "Comic Sans MS", cursive'],
};
// Each section owns a few title faces; neighbouring films on a shelf cycle through them.
const SECTION_FONTS = {
  new: ['bungee', 'anton', 'slab', 'right'],
  family: ['chewy', 'bowlby', 'right'],
  comedy: ['bowlby', 'chewy', 'slab', 'bungee'],
  action: ['racing', 'ops', 'anton'],
  horror: ['creep', 'elite', 'anton'],
  scifi: ['orbit', 'right', 'ops'],
  drama: ['playI', 'play', 'elite'],
  thriller: ['anton', 'elite', 'slab'],
};

export const COVER_FONTS = [...Object.values(F).map(([wt, fam]) => `${wt} 32px ${fam.split(',')[0]}`), '400 32px "VT323"'];
export const face = (key, px) => `${F[key][0]} ${px}px ${F[key][1]}`;
export const fontOf = (film, px) => {
  const list = SECTION_FONTS[film.section] || SECTION_FONTS.thriller;
  return face(F[film.art.font] ? film.art.font : list[film.index % list.length], px);
};
export const sans = (px) => `400 ${px}px ${SANS}`;

export function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
export const contrast = (bg, a = '#ffffff', b = '#141414') => (lum(bg) > 0.55 ? b : a);

// Break `text` into at most maxLines lines and pick the biggest font that fits the box.
export function fitLines(ctx, text, fontFn, maxW, maxH, maxLines = 4, leading = 0.98) {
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

// The back-cover stills reuse the key art without its lettering.
let mute = false;
export const muteText = (on) => { mute = on; };

export function drawTitle(ctx, film, cx, top, maxW, maxH, opt = {}) {
  if (mute) return { size: 0, lines: 0 };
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

export function small(ctx, text, x, y, px, color, align = 'center', maxW) {
  if (mute) return;
  ctx.font = sans(px); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), x, y, maxW);
}

export const vgrad = (ctx, y0, y1, stops) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};

export function halftone(ctx, w, h, color, alpha, step) {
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

export function skyline(ctx, w, y, h, color, rng, minW = 0.05, maxW = 0.13) {
  ctx.fillStyle = color;
  let x = -w * 0.02;
  while (x < w) {
    const bw = w * rng.range(minW, maxW), bh = h * rng.range(0.3, 1);
    ctx.fillRect(x, y - bh, bw + 1, bh + 1);
    if (rng.chance(0.3)) ctx.fillRect(x + bw * 0.4, y - bh - h * 0.18, bw * 0.12, h * 0.2);
    x += bw;
  }
}

export function figure(ctx, cx, base, s, color) {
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

export function clipRect(ctx, x, y, w, h, fn) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); fn(); ctx.restore();
}

export function wrap(ctx, text, x, y, maxW, lineH, maxLines = 99) {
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

// ---------- colour ----------

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, k = Math.abs(amt);
  const ch = (v) => Math.round(v + (t - v) * k);
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

export function saturation(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx ? (mx - mn) / mx : 0;
}

export function rgrad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

// ---------- props ----------

export function stars(ctx, w, h, rng, n, color = '#ffffff') {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = rng.range(0.25, 0.95);
    const r = w * rng.range(0.003, 0.009);
    ctx.fillRect(rng() * w, rng() * h, r, r);
  }
  ctx.globalAlpha = 1;
}

// Spiky comic burst centred on (cx, cy).
export function burst(ctx, cx, cy, r0, r1, n, rng) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * 6.283, r = i % 2 ? r0 * rng.range(0.85, 1.1) : r1 * rng.range(0.75, 1.15);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
}

export function hills(ctx, w, y, amp, color, rng) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, y + amp);
  const a = rng.range(0, 6.283), b = rng.range(1.2, 2.6);
  for (let i = 0; i <= 12; i++) ctx.lineTo((i / 12) * w, y - amp * (0.5 + 0.5 * Math.sin(a + (i / 12) * b * 3.1416)) * (0.6 + 0.4 * Math.sin(a * 2 + i)));
  ctx.lineTo(w, y + amp * 4); ctx.lineTo(0, y + amp * 4); ctx.closePath(); ctx.fill();
}

const SKIN = ['#f3c9a5', '#e2aa7c', '#c98a5c', '#9c6439', '#6f4428', '#f7dcc4'];
const HAIR = ['#1b1512', '#3a2416', '#6b3d1c', '#c98a2b', '#ecd98a', '#b23a1e', '#dcdcd8', '#20242e'];

// Poster-style head and shoulders built from flat shapes with one hard shadow.
// s = head height, base = bottom edge of the shoulders. o: { coat, shirt, lit: 'l'|'r', shades, hat, style, rim }
export function bust(ctx, cx, base, s, rng, o = {}) {
  const skin = o.skin || rng.pick(SKIN), hair = o.hair || rng.pick(HAIR), coat = o.coat || '#1d1d22';
  const style = o.style ?? rng.int(0, 4), sd = o.lit === 'r' ? -1 : 1;
  const shades = o.shades ?? rng.chance(0.3), tash = rng.chance(0.25), grin = rng.chance(0.5);
  const hw = s * 0.36, hh = s * 0.47, hy = base - s * 1.08;
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.moveTo(cx - s * 1.0, base);
  ctx.quadraticCurveTo(cx - s * 0.92, base - s * 0.52, cx - s * 0.3, base - s * 0.6); ctx.lineTo(cx + s * 0.3, base - s * 0.6);
  ctx.quadraticCurveTo(cx + s * 0.92, base - s * 0.52, cx + s * 1.0, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = o.shirt || '#f1efe6';
  ctx.beginPath(); ctx.moveTo(cx - s * 0.22, base - s * 0.6); ctx.lineTo(cx, base - s * 0.16); ctx.lineTo(cx + s * 0.22, base - s * 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(skin, -0.22); ctx.fillRect(cx - s * 0.15, base - s * 0.8, s * 0.3, s * 0.3);
  ctx.fillStyle = hair;
  if (style === 1) { ctx.beginPath(); ctx.ellipse(cx, hy + s * 0.14, hw * 1.32, hh * 1.38, 0, 0, 6.283); ctx.fill(); }      // long
  if (style === 2) { ctx.beginPath(); ctx.ellipse(cx, hy - s * 0.1, hw * 1.55, hh * 1.2, 0, 0, 6.283); ctx.fill(); }        // big perm
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(cx - hw, hy + s * 0.03, s * 0.06, s * 0.1, 0, 0, 6.283); ctx.ellipse(cx + hw, hy + s * 0.03, s * 0.06, s * 0.1, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, hy, hw, hh, 0, 0, 6.283); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, hy, hw, hh, 0, 0, 6.283); ctx.clip();
  ctx.fillStyle = 'rgba(20,8,30,.26)';
  ctx.beginPath(); ctx.moveTo(cx + sd * hw * 0.2, hy - s); ctx.quadraticCurveTo(cx + sd * hw * 0.55, hy, cx + sd * hw * 0.1, hy + s);
  ctx.lineTo(cx + sd * hw * 2, hy + s); ctx.lineTo(cx + sd * hw * 2, hy - s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = hair;
  if (style !== 3) {                                                                                                          // 3 = bald
    ctx.beginPath(); ctx.ellipse(cx, hy - hh * 0.86, hw * 1.12, hh * (style === 4 ? 0.62 : 0.46), 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx - sd * hw * 0.7, hy - hh * 0.5, hw * 0.5, hh * 0.42, sd * 0.5, 0, 6.283); ctx.fill();   // side sweep
  }
  ctx.restore();
  if (style === 4) { ctx.beginPath(); ctx.ellipse(cx, hy - hh * 0.98, hw * 0.9, hh * 0.3, 0, 0, 6.283); ctx.fill(); }       // quiff
  const ey = hy - hh * 0.06, ex = hw * 0.44;
  if (shades) {
    ctx.fillStyle = '#0c0c10';
    ctx.beginPath(); ctx.ellipse(cx - ex, ey, hw * 0.34, hh * 0.17, 0, 0, 6.283); ctx.ellipse(cx + ex, ey, hw * 0.34, hh * 0.17, 0, 0, 6.283); ctx.fill();
    ctx.fillRect(cx - hw * 1.02, ey - hh * 0.07, hw * 2.04, hh * 0.07);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(cx - ex - hw * 0.18, ey - hh * 0.1, hw * 0.2, hh * 0.05); ctx.fillRect(cx + ex - hw * 0.18, ey - hh * 0.1, hw * 0.2, hh * 0.05);
  } else {
    for (const k of [-1, 1]) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx + k * ex, ey, hw * 0.2, hh * 0.1, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#15110f'; ctx.beginPath(); ctx.arc(cx + k * ex + sd * hw * 0.04, ey, hh * 0.085, 0, 6.283); ctx.fill();
      ctx.fillStyle = shade(hair, -0.3); ctx.fillRect(cx + k * ex - hw * 0.27, ey - hh * 0.27, hw * 0.54, hh * 0.075);
    }
  }
  ctx.fillStyle = shade(skin, -0.3); ctx.fillRect(cx - hw * 0.07 + sd * hw * 0.08, hy + hh * 0.08, hw * 0.14, hh * 0.24);       // nose shadow
  const my = hy + hh * 0.55;
  if (tash) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(cx, my - hh * 0.1, hw * 0.42, hh * 0.09, 0, 0, 6.283); ctx.fill(); }
  if (grin) {
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx - hw * 0.4, my - hh * 0.03); ctx.quadraticCurveTo(cx, my + hh * 0.26, cx + hw * 0.4, my - hh * 0.03); ctx.closePath(); ctx.fill();
  } else { ctx.fillStyle = shade(skin, -0.5); ctx.fillRect(cx - hw * 0.3, my, hw * 0.6, hh * 0.06); }
  if (o.hat) {                                                                                                                // fedora
    ctx.fillStyle = o.hat;
    ctx.beginPath(); ctx.ellipse(cx, hy - hh * 0.62, hw * 1.75, hh * 0.2, sd * -0.06, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - hw * 1.02, hy - hh * 0.62); ctx.quadraticCurveTo(cx - hw * 0.95, hy - hh * 1.6, cx - hw * 0.2, hy - hh * 1.42);
    ctx.quadraticCurveTo(cx + hw * 0.2, hy - hh * 1.3, cx + hw * 0.5, hy - hh * 1.5); ctx.quadraticCurveTo(cx + hw * 1.0, hy - hh * 1.4, cx + hw * 1.02, hy - hh * 0.62); ctx.closePath(); ctx.fill();
  }
  if (o.rim) {
    // coloured rim light down the lit edge of the head and shoulder
    ctx.save(); ctx.strokeStyle = o.rim; ctx.lineWidth = Math.max(1, s * 0.03); ctx.lineCap = 'round';
    const a0 = sd > 0 ? Math.PI * 0.62 : -Math.PI * 0.38;
    ctx.beginPath(); ctx.ellipse(cx, hy, hw * 0.985, hh * 0.985, 0, a0, a0 + Math.PI * 0.76); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - sd * s * 0.3, base - s * 0.6); ctx.quadraticCurveTo(cx - sd * s * 0.92, base - s * 0.52, cx - sd * s * 1.0, base); ctx.stroke();
    ctx.restore();
  }
}

// Title set as taped-on strips, one per line, alternating two colours.
export function stripTitle(ctx, film, cx, top, maxW, maxH, colors, tilt = -0.07) {
  if (mute) return;
  const fontFn = (px) => fontOf(film, px);
  const fit = fitLines(ctx, film.title, fontFn, maxW * 0.92, maxH * 0.86, 3, 1.22);
  const size = fit.size, lh = size * 1.22, blockH = fit.lines.length * lh;
  ctx.save(); ctx.translate(cx, top + maxH / 2); ctx.rotate(tilt);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fit.lines.forEach((line, i) => {
    ctx.font = fontFn(size);
    const [bar, ink] = colors[i % colors.length], tw = ctx.measureText(line).width, y = -blockH / 2 + lh * (i + 0.5);
    const off = (i % 2 ? 1 : -1) * size * 0.12;
    ctx.fillStyle = bar; ctx.fillRect(off - tw / 2 - size * 0.22, y - lh * 0.48, tw + size * 0.44, lh * 0.96);
    ctx.fillStyle = ink; ctx.fillText(line, off, y + size * 0.04);
  });
  ctx.restore();
}

// `pref` if it reads against `bg`, otherwise plain light or dark.
export const legible = (bg, pref) => (Math.abs(lum(pref) - lum(bg)) > 0.32 ? pref : contrast(bg));

export function quad(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
}
