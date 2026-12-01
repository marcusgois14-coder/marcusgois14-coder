// Box-art layouts, set A: the graphic ones (sunbursts, grids, colour blocks, stripes, frames).
// A layout is (ctx, film, w, h, rng) and paints the whole cover rect; palette = [bg, bg2, accent, title, ink].

import { contrast, drawTitle, small, vgrad, halftone, skyline, figure } from './artkit.js';

export const LAYOUTS_A = {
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
