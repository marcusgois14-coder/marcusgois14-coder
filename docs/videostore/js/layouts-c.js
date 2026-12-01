// Box-art layouts, set C: the moody ones (a staring eye, a hand from the grave, light through
// blinds, a door at the end of the hall, a landscape inside a profile) and the cartoon critters.

import { lum, contrast, legible, shade, drawTitle, small, vgrad, rgrad, figure, hills, bust, quad } from './artkit.js';

function capsule(ctx, x, y, angle, width, length) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(-width / 2, 0); ctx.lineTo(-width / 2, -length); ctx.arc(0, -length, width / 2, Math.PI, 0); ctx.lineTo(width / 2, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function hand(ctx, x, base, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.42, base - s * 1.7, s * 0.84, s * 1.9);
  ctx.beginPath(); ctx.ellipse(x, base - s * 2.0, s * 0.8, s * 0.82, 0, 0, 6.283); ctx.fill();
  [[-0.58, -0.34, 1.15], [-0.2, -0.1, 1.5], [0.18, 0.08, 1.58], [0.55, 0.3, 1.25]].forEach(([dx, a, len]) => capsule(ctx, x + dx * s, base - s * 2.45, a, s * 0.3, len * s));
  capsule(ctx, x - s * 0.7, base - s * 1.75, -1.05, s * 0.32, s * 1.0);
}

export const LAYOUTS_C = {
  // One enormous eye with somebody reflected in the pupil.
  eye(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, ink], [0.45, bg], [1, ink]]); ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.39, ew = w * 0.46, eh = w * 0.27, ir = eh * 0.98;
    ctx.strokeStyle = bg2; ctx.globalAlpha = 0.55; ctx.lineWidth = w * 0.012;
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(cx - ew * (1 + i * 0.09), cy); ctx.quadraticCurveTo(cx, cy - eh * (2.1 + i * 0.5), cx + ew * (1 + i * 0.09), cy); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - ew * 0.9, cy + eh * 0.5); ctx.quadraticCurveTo(cx, cy + eh * 2.0, cx + ew * 0.9, cy + eh * 0.5); ctx.stroke();
    ctx.globalAlpha = 1;
    const almond = () => { ctx.beginPath(); ctx.moveTo(cx - ew, cy); ctx.quadraticCurveTo(cx, cy - eh * 2, cx + ew, cy); ctx.quadraticCurveTo(cx, cy + eh * 2, cx - ew, cy); ctx.closePath(); };
    almond(); ctx.fillStyle = rgrad(ctx, cx, cy, 0, ew, [[0, '#ffffff'], [0.7, '#e9e2d2'], [1, '#948a82']]); ctx.fill();
    ctx.save(); almond(); ctx.clip();
    ctx.fillStyle = rgrad(ctx, cx, cy, ir * 0.2, ir, [[0, accent], [0.75, bg2], [1, ink]]); ctx.beginPath(); ctx.arc(cx, cy, ir, 0, 6.283); ctx.fill();
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.4; ctx.lineWidth = w * 0.006;
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283 + rng.range(0, 0.1); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * ir * 0.45, cy + Math.sin(a) * ir * 0.45); ctx.lineTo(cx + Math.cos(a) * ir * 0.96, cy + Math.sin(a) * ir * 0.96); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#050506'; ctx.beginPath(); ctx.arc(cx, cy, ir * 0.44, 0, 6.283); ctx.fill();
    figure(ctx, cx, cy + ir * 0.32, ir * 0.3, accent);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.beginPath(); ctx.ellipse(cx - ir * 0.42, cy - ir * 0.46, ir * 0.2, ir * 0.12, -0.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = vgrad(ctx, cy - eh, cy - eh * 0.1, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(cx - ew, cy - eh, ew * 2, eh);
    ctx.restore();
    almond(); ctx.strokeStyle = '#050506'; ctx.lineWidth = w * 0.022; ctx.stroke();
    ctx.lineWidth = w * 0.014; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9, x = cx - ew + ew * 2 * t, y = cy - eh * 4 * t * (1 - t);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - cx) * 0.16, y - w * 0.075); ctx.stroke();
    }
    drawTitle(ctx, f, w / 2, h * 0.63, w * 0.9, h * 0.24, { fill: legible(ink, title), shadow: shade(accent, -0.45) });
    small(ctx, f.tagline, w / 2, h * 0.055, h * 0.03, contrast(ink), 'center', w * 0.9);
  },

  // A hand coming up out of the ground against a fat moon; the title drips.
  hand(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, ink], [0.55, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    const mx = w * rng.range(0.38, 0.62), my = h * 0.5, mr = w * 0.34, dark = '#060507';
    ctx.globalAlpha = 0.45; ctx.fillStyle = rgrad(ctx, mx, my, mr * 0.6, mr * 2.3, [[0, accent], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.1)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(mx + mr * rng.range(-0.6, 0.6), my + mr * rng.range(-0.6, 0.6), mr * rng.range(0.07, 0.2), 0, 6.283); ctx.fill(); }
    const hx = w * rng.range(0.44, 0.56), base = h * 0.95, s = w * 0.19;
    hand(ctx, hx - w * 0.014, base, s, shade(accent, 0.35));
    hand(ctx, hx, base, s, dark);
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.86);
    for (let i = 0; i <= 14; i++) ctx.lineTo((i / 14) * w, h * (0.88 - 0.04 * Math.sin(i * 1.7) * rng.range(0.4, 1)) - (i % 2 ? h * 0.025 : 0));
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    const fg = legible(ink, title), fit = drawTitle(ctx, f, w / 2, h * 0.05, w * 0.9, h * 0.22, { fill: fg, shadow: 'rgba(0,0,0,.7)' });
    const bottom = h * 0.05 + (h * 0.22 + fit.lines * fit.size * 0.98) / 2 - fit.size * 0.2;
    ctx.fillStyle = fg;
    for (let i = 0; i < 7; i++) {
      const x = w * rng.range(0.14, 0.86), len = h * rng.range(0.015, 0.06), dw = w * rng.range(0.012, 0.022);
      ctx.fillRect(x - dw / 2, bottom, dw, len); ctx.beginPath(); ctx.arc(x, bottom + len, dw * 0.75, 0, 6.283); ctx.fill();
    }
  },

  // Noir: a face in a hat, striped by light through venetian blinds.
  blinds(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    const floor = h * 0.66;
    ctx.fillStyle = vgrad(ctx, 0, floor, [[0, bg2], [1, bg]]); ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.5; ctx.fillStyle = rgrad(ctx, w * 0.2, h * 0.2, 0, w * 0.9, [[0, accent], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, floor); ctx.globalAlpha = 1;
    bust(ctx, w * rng.range(0.44, 0.58), floor + h * 0.03, w * 0.52, rng, { coat: '#101014', hat: '#16161c', shades: false, lit: 'l', shirt: shade(accent, 0.5) });
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, floor); ctx.clip();
    ctx.translate(w / 2, floor / 2); ctx.rotate(rng.chance(0.5) ? -0.14 : 0.14);
    ctx.fillStyle = 'rgba(4,4,8,.62)';
    for (let i = -9; i <= 9; i++) ctx.fillRect(-w, i * h * 0.062, w * 2, h * 0.036);
    ctx.restore();
    ctx.fillStyle = ink; ctx.fillRect(0, floor, w, h - floor);
    ctx.fillStyle = lum(accent) > 0.2 ? accent : '#c5202b'; ctx.fillRect(w * 0.07, floor + h * 0.022, w * 0.86, h * 0.008);
    drawTitle(ctx, f, w / 2, floor + h * 0.04, w * 0.88, h * 0.17, { fill: legible(ink, title) });
    small(ctx, f.tagline, w / 2, h * 0.895, h * 0.027, contrast(ink), 'center', w * 0.9);
    small(ctx, f.cast.slice(0, 2).join('   '), w / 2, h * 0.045, h * 0.03, '#ffffff', 'center', w * 0.9);
  },

  // Double exposure: a head in profile filled with the landscape of the story.
  profile(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const flip = rng.chance(0.5), s = w * 0.84, oy = h * 0.085, top = oy + s * 1.13;
    ctx.save();
    if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    const P = (x, y) => [w * 0.09 + x * s, oy + y * s];
    ctx.beginPath(); ctx.moveTo(...P(0.56, 0));
    ctx.bezierCurveTo(...P(0.3, 0), ...P(0.16, 0.16), ...P(0.15, 0.36));
    ctx.lineTo(...P(0.03, 0.56)); ctx.lineTo(...P(0.13, 0.6)); ctx.lineTo(...P(0.1, 0.68)); ctx.lineTo(...P(0.15, 0.72)); ctx.lineTo(...P(0.12, 0.79));
    ctx.quadraticCurveTo(...P(0.14, 0.92), ...P(0.42, 0.93)); ctx.lineTo(...P(0.46, 1.13)); ctx.lineTo(...P(0.98, 1.13));
    ctx.bezierCurveTo(...P(0.86, 0.9), ...P(1.06, 0.62), ...P(1.0, 0.36)); ctx.bezierCurveTo(...P(0.95, 0.1), ...P(0.78, 0), ...P(0.56, 0));
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, oy, top, [[0, bg2], [0.55, accent], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = contrast(accent, '#fff3d0', '#fff3d0'); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(w * rng.range(0.4, 0.62), oy + s * 0.4, s * 0.13, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    hills(ctx, w, oy + s * 0.66, s * 0.08, shade(ink, 0.25), rng);
    hills(ctx, w, oy + s * 0.8, s * 0.07, ink, rng);
    const bx = w * rng.range(0.4, 0.62), by = oy + s * 0.76;                         // a small house on the ridge
    ctx.fillStyle = ink; ctx.fillRect(bx, by - s * 0.07, s * 0.1, s * 0.09); quad(ctx, [[bx - s * 0.015, by - s * 0.07], [bx + s * 0.05, by - s * 0.12], [bx + s * 0.115, by - s * 0.07]], ink);
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(bx + s * 0.058, by - s * 0.045, s * 0.022, s * 0.026);
    figure(ctx, bx - s * 0.16, by + s * 0.03, s * 0.045, ink);
    ctx.restore();
    const fg = legible(bg, title);
    drawTitle(ctx, f, w / 2, h * 0.655, w * 0.84, h * 0.19, { fill: fg, leading: 1.05 });
    ctx.fillStyle = legible(bg, accent); ctx.fillRect(w * 0.38, h * 0.862, w * 0.24, Math.max(1, h * 0.005));
    small(ctx, `A FILM BY ${f.director}`, w / 2, h * 0.895, h * 0.028, contrast(bg), 'center', w * 0.84);
    small(ctx, f.cast.join('  ·  '), w / 2, h * 0.045, h * 0.026, contrast(bg), 'center', w * 0.9);
  },

  // A big friendly animal (or robot) face. motif: dog | cat | bear | frog | robot
  critter(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    const kind = f.art.motif || rng.pick(['dog', 'cat', 'bear', 'frog']);
    const cx = w * rng.range(0.46, 0.54), cy = h * 0.57, r = w * 0.31, fur = accent, deep = shade(accent, -0.3), line = w * 0.022;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    for (let i = 0; i < 12; i += 2) { const a0 = (i / 12) * 6.283, a1 = ((i + 1) / 12) * 6.283; quad(ctx, [[cx, cy], [cx + Math.cos(a0) * h, cy + Math.sin(a0) * h], [cx + Math.cos(a1) * h, cy + Math.sin(a1) * h]], ctx.fillStyle); }
    ctx.strokeStyle = ink; ctx.lineWidth = line; ctx.lineJoin = 'round';
    const blob = (x, y, rx, ry, rot, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 6.283); ctx.fill(); ctx.stroke(); };
    blob(cx, cy + r * 1.75, r * 1.15, r * 1.0, 0, deep);
    if (kind === 'dog') for (const k of [-1, 1]) blob(cx + k * r * 0.98, cy - r * 0.05, r * 0.36, r * 0.74, k * 0.35, deep);
    if (kind === 'bear') for (const k of [-1, 1]) blob(cx + k * r * 0.72, cy - r * 0.78, r * 0.32, r * 0.32, 0, deep);
    if (kind === 'cat') for (const k of [-1, 1]) { ctx.fillStyle = deep; ctx.beginPath(); ctx.moveTo(cx + k * r * 0.95, cy - r * 0.3); ctx.lineTo(cx + k * r * 0.86, cy - r * 1.3); ctx.lineTo(cx + k * r * 0.25, cy - r * 0.86); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (kind === 'robot') { ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy - r * 1.45); ctx.stroke(); blob(cx, cy - r * 1.5, r * 0.12, r * 0.12, 0, '#ff5c5c'); }
    if (kind === 'robot') { ctx.fillStyle = fur; ctx.beginPath(); ctx.rect(cx - r, cy - r, r * 2, r * 1.9); ctx.fill(); ctx.stroke(); }
    else blob(cx, cy, r, r * 0.95, 0, fur);
    const ey = kind === 'frog' ? cy - r * 0.72 : cy - r * 0.2, ex = r * (kind === 'frog' ? 0.5 : 0.38), er = r * (kind === 'frog' ? 0.32 : 0.26);
    for (const k of [-1, 1]) {
      blob(cx + k * ex, ey, er, er, 0, '#ffffff');
      ctx.fillStyle = '#121212'; ctx.beginPath(); ctx.arc(cx + k * ex + er * 0.22, ey + er * 0.12, er * 0.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx + k * ex + er * 0.05, ey - er * 0.12, er * 0.17, 0, 6.283); ctx.fill();
    }
    if (kind === 'robot') { ctx.fillStyle = '#16161a'; ctx.fillRect(cx - r * 0.5, cy + r * 0.38, r, r * 0.22); ctx.fillStyle = '#ffe14a'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - r * 0.44 + i * r * 0.24, cy + r * 0.42, r * 0.15, r * 0.14); }
    else if (kind === 'frog') { ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r * 0.62, 0.3, 2.84); ctx.stroke(); }
    else {
      blob(cx, cy + r * 0.36, r * 0.46, r * 0.36, 0, '#fff4e0');
      blob(cx, cy + r * 0.2, r * 0.15, r * 0.1, 0, '#1a1414');
      ctx.beginPath(); ctx.arc(cx - r * 0.13, cy + r * 0.36, r * 0.13, 0.1, 2.9); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + r * 0.13, cy + r * 0.36, r * 0.13, 0.24, 3.04); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,120,140,.5)'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + k * r * 0.68, cy + r * 0.3, r * 0.13, 0, 6.283); ctx.fill(); }
    const tie = legible(accent, title);
    for (const k of [-1, 1]) quad(ctx, [[cx, cy + r * 1.05], [cx + k * r * 0.42, cy + r * 0.86], [cx + k * r * 0.42, cy + r * 1.26]], tie);
    drawTitle(ctx, f, w / 2, h * 0.035, w * 0.92, h * 0.25, { fill: legible(ink, title), stroke: ink });
    small(ctx, f.tagline, w / 2, h * 0.895, h * 0.03, contrast(bg2), 'center', w * 0.9);
  },

  // A corridor in one-point perspective and a door standing open at the far end.
  door(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    const vx = w * rng.range(0.44, 0.56), vy = h * 0.52, dw = w * 0.17, dh = h * 0.2;
    const x0 = vx - dw * 1.45, x1 = vx + dw * 1.45, y0 = vy - dh * 0.72, y1 = vy + dh * 0.5;
    const wall = lum(bg) < 0.12 ? bg2 : bg;
    quad(ctx, [[0, 0], [w, 0], [x1, y0], [x0, y0]], shade(wall, -0.72));
    quad(ctx, [[0, 0], [x0, y0], [x0, y1], [0, h]], shade(wall, -0.3));
    quad(ctx, [[w, 0], [x1, y0], [x1, y1], [w, h]], shade(wall, -0.5));
    quad(ctx, [[0, h], [w, h], [x1, y1], [x0, y1]], shade(wall, -0.62));
    ctx.fillStyle = shade(wall, -0.6); ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, w * 0.008);
    for (const t of [0.22, 0.45, 0.66, 0.84]) {
      for (const [ax, bx] of [[0, x0], [w, x1]]) { const x = ax + (bx - ax) * t; ctx.beginPath(); ctx.moveTo(x, y0 * t); ctx.lineTo(x, h + (y1 - h) * t); ctx.stroke(); }
    }
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(vx + i * (x1 - x0) / 8, y1); ctx.lineTo(vx + i * w * 0.34, h); ctx.stroke(); }
    const glow = lum(accent) > 0.35 ? accent : '#ffe9a0';
    ctx.globalAlpha = 0.6; ctx.fillStyle = rgrad(ctx, vx, y1 - dh * 0.5, 0, w * 0.6, [[0, glow], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    quad(ctx, [[vx - dw / 2, y1], [vx + dw / 2, y1], [vx + w * 0.42, h], [vx - w * 0.42, h]], vgrad(ctx, y1, h, [[0, glow], [1, 'rgba(0,0,0,0)']]));
    ctx.fillStyle = vgrad(ctx, y1 - dh, y1, [[0, '#ffffff'], [1, glow]]); ctx.fillRect(vx - dw / 2, y1 - dh, dw, dh);
    quad(ctx, [[vx + dw / 2, y1 - dh], [vx + dw * 0.86, y1 - dh * 1.04], [vx + dw * 0.86, y1 + dh * 0.05], [vx + dw / 2, y1]], shade(wall, -0.8));
    const fs = dh * 0.5;
    quad(ctx, [[vx - fs * 0.3, y1], [vx + fs * 0.3, y1], [vx + w * 0.2, h], [vx - w * 0.12, h]], 'rgba(0,0,0,.6)');
    figure(ctx, vx, y1 + 1, fs, '#050506');
    drawTitle(ctx, f, w / 2, h * 0.05, w * 0.88, h * 0.24, { fill: legible('#101010', title), shadow: 'rgba(0,0,0,.7)' });
    small(ctx, f.tagline, w / 2, h * 0.895, h * 0.028, '#f4f4ee', 'center', w * 0.9);
  },
};
