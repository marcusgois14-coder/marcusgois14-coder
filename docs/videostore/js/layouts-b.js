// Box-art layouts, set B: the "star vehicle" covers (floating heads, buddy pairs, fireballs, open
// roads, outer space) plus the loud all-type and snapshot covers. Same contract as set A.

import { lum, contrast, legible, shade, drawTitle, small, vgrad, rgrad, halftone, skyline, figure, stars, burst, hills, bust, stripTitle, quad, fitLines, fontOf, wrap, sans } from './artkit.js';

export const LAYOUTS_B = {
  // Floating heads over a strip of city: the classic rental-shelf star cover.
  heads(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    const n = +f.art.motif || rng.int(2, 3), floor = h * 0.66;
    ctx.fillStyle = vgrad(ctx, 0, floor, [[0, ink], [0.45, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.globalAlpha = 0.17;
    for (let i = 0; i < 10; i++) {
      const a = -3.0 + i * 0.3;
      ctx.beginPath(); ctx.moveTo(w / 2, floor); ctx.lineTo(w / 2 + Math.cos(a) * h, floor + Math.sin(a) * h); ctx.lineTo(w / 2 + Math.cos(a + 0.14) * h, floor + Math.sin(a + 0.14) * h); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const hot = lum(accent) > 0.2 ? accent : bg2, fire = n === 1 || f.section === 'action' || f.section === 'thriller';
    if (fire) {
      // the city burning on the horizon behind the stars
      ctx.fillStyle = rgrad(ctx, w / 2, floor, 0, w * 0.8, [[0, shade(hot, 0.55)], [0.22, hot], [1, 'rgba(0,0,0,0)']]);
      ctx.fillRect(0, floor - w * 0.8, w, w * 0.8);
    }
    const spots = n === 1 ? [[0.5, 0.5]] : n === 2 ? [[0.29, 0.36], [0.7, 0.43]] : [[0.2, 0.28], [0.8, 0.28], [0.5, 0.39]];
    spots.forEach(([x, s], i) => bust(ctx, w * x, floor + h * 0.03, w * s, rng, {
      coat: i % 2 ? shade(bg, -0.6) : ink, lit: x > 0.5 ? 'r' : 'l', shades: f.section === 'action' ? rng.chance(0.6) : undefined, rim: hot,
    }));
    ctx.fillStyle = vgrad(ctx, floor - h * 0.1, floor, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.75)']]); ctx.fillRect(0, floor - h * 0.1, w, h * 0.1);
    skyline(ctx, w, floor + 1, h * 0.05, ink, rng);
    if (fire) for (const [x, k] of [[0.1, 1], [0.17, 0.8], [0.88, 0.9]]) figure(ctx, w * x, floor + 1, h * 0.032 * k, ink);
    ctx.fillStyle = ink; ctx.fillRect(0, floor, w, h - floor);
    ctx.fillStyle = accent; ctx.fillRect(0, floor, w, h * 0.008);
    drawTitle(ctx, f, w / 2, floor + h * 0.025, w * 0.9, h * 0.19, { fill: legible(ink, title), shadow: lum(accent) > 0.25 && accent !== title ? shade(accent, -0.35) : undefined });
    small(ctx, f.cast.join('   '), w / 2, h * 0.045, h * 0.029, contrast(ink), 'center', w * 0.92);
    small(ctx, f.tagline, w / 2, h * 0.895, h * 0.027, contrast(ink), 'center', w * 0.9);
  },

  // Two leads back to back across a diagonal split, title on taped strips.
  buddy(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    quad(ctx, [[w * 0.66, 0], [w, 0], [w, h], [w * 0.26, h]], bg2);
    halftone(ctx, w, h * 0.72, ink, 0.13, w * 0.055);
    bust(ctx, w * 0.29, h * 0.66, w * 0.39, rng, { coat: ink, lit: 'l', rim: bg2 });
    bust(ctx, w * 0.71, h * 0.68, w * 0.43, rng, { coat: lum(accent) < 0.75 ? accent : shade(bg2, -0.5), lit: 'r', shades: rng.chance(0.5), rim: bg });
    stripTitle(ctx, f, w / 2, h * 0.63, w * 0.96, h * 0.25, [[ink, legible(ink, title)], [accent, contrast(accent)]], rng.chance(0.5) ? -0.07 : 0.06);
    small(ctx, f.tagline, w / 2, h * 0.05, h * 0.03, contrast(bg), 'center', w * 0.9);
    small(ctx, `${f.cast[0]}  &  ${f.cast[1]}`, w / 2, h * 0.9, h * 0.028, contrast(bg2), 'center', w * 0.9);
  },

  // Fireball over the skyline with somebody walking away from it.
  blast(ctx, f, w, h, rng) {
    const [bg, bg2, , title, ink] = f.art.palette;
    const cx = w * rng.range(0.38, 0.62), cy = h * 0.4, floor = h * 0.66;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, ink], [0.6, bg], [1, ink]]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rgrad(ctx, cx, cy, 0, w * 0.78, [[0, '#fffbe0'], [0.18, '#ffe36a'], [0.45, '#ff8a1f'], [0.75, 'rgba(200,40,20,.5)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bg2; ctx.globalAlpha = 0.85; burst(ctx, cx, cy, w * 0.27, w * 0.52, 11, rng);
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd84a'; burst(ctx, cx, cy, w * 0.17, w * 0.35, 9, rng);
    ctx.fillStyle = '#fffbe0'; burst(ctx, cx, cy, w * 0.08, w * 0.18, 8, rng);
    ctx.fillStyle = ink;
    for (let i = 0; i < 16; i++) {
      const a = rng.range(0, 6.283), r = w * rng.range(0.25, 0.62), s = w * rng.range(0.012, 0.04);
      ctx.save(); ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9); ctx.rotate(a * 3); ctx.fillRect(-s, -s * 0.4, s * 2, s * 0.8); ctx.restore();
    }
    skyline(ctx, w, floor + 1, h * 0.13, ink, rng);
    ctx.fillStyle = ink; ctx.fillRect(0, floor, w, h - floor);
    figure(ctx, w * rng.range(0.3, 0.7), floor + h * 0.012, w * 0.2, '#0a0a0c');
    const hot = lum(title) > 0.4 ? title : '#ffd23a';
    ctx.save(); ctx.transform(1, 0, -0.14, 1, h * 0.108, 0);
    drawTitle(ctx, f, w / 2, floor + h * 0.03, w * 0.86, h * 0.19, { fill: vgrad(ctx, floor + h * 0.03, floor + h * 0.22, [[0, '#ffffff'], [0.5, hot], [1, '#ff7a1f']]), stroke: '#0a0a0c' });
    ctx.restore();
    small(ctx, f.tagline, w / 2, h * 0.05, h * 0.03, '#ffffff', 'center', w * 0.9);
    small(ctx, f.cast[0], w / 2, h * 0.9, h * 0.028, '#ffffff', 'center', w * 0.9);
  },

  // A road running to the horizon at dusk, tail-lights ahead.
  road(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    const hz = h * 0.55, vx = w * rng.range(0.42, 0.58), tar = '#101014';
    ctx.fillStyle = vgrad(ctx, 0, hz, [[0, ink], [0.55, bg], [1, bg2]]); ctx.fillRect(0, 0, w, hz);
    if (lum(bg) < 0.35) stars(ctx, w, hz * 0.55, rng, 40);
    ctx.globalAlpha = 0.55; ctx.fillStyle = rgrad(ctx, vx, hz, 0, w * 0.6, [[0, accent], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, hz); ctx.globalAlpha = 1;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(vx, hz - w * 0.03, w * 0.19, 0, 6.283); ctx.fill();
    hills(ctx, w, hz - h * 0.004, h * 0.03, ink, rng);
    ctx.fillStyle = vgrad(ctx, hz, h, [[0, shade(ink, 0.16)], [1, ink]]); ctx.fillRect(0, hz, w, h - hz);
    quad(ctx, [[vx - w * 0.012, hz], [vx + w * 0.012, hz], [w * 1.08, h], [-w * 0.08, h]], tar);
    ctx.fillStyle = legible(tar, title);
    for (let i = 0; i < 7; i++) {
      const t0 = Math.pow(i / 7, 2.1), t1 = Math.pow((i + 0.45) / 7, 2.1), y0 = hz + (h - hz) * t0, y1 = hz + (h - hz) * t1;
      quad(ctx, [[vx - w * 0.03 * t0, y0], [vx + w * 0.03 * t0, y0], [vx + w * 0.03 * t1, y1], [vx - w * 0.03 * t1, y1]], ctx.fillStyle);
    }
    const side = rng.chance(0.5) ? -1 : 1;
    ctx.fillStyle = ink;
    for (const t of [0.1, 0.2, 0.38, 0.7]) {
      const x = vx + side * w * (0.05 + 0.72 * t), y = hz + (h - hz) * t * 0.55, ph = h * 0.62 * t;
      ctx.fillRect(x - w * 0.012 * t, y - ph, w * 0.024 * t + 1, ph); ctx.fillRect(x - w * 0.11 * t, y - ph * 0.9, w * 0.22 * t, h * 0.012 * t + 1);
    }
    const cx = vx - side * w * 0.04, cy = h * 0.8, cw = w * 0.2;                      // car seen from behind
    ctx.fillStyle = '#060608'; ctx.fillRect(cx - cw, cy - cw * 0.36, cw * 2, cw * 0.62);
    quad(ctx, [[cx - cw * 0.72, cy - cw * 0.36], [cx - cw * 0.5, cy - cw * 0.86], [cx + cw * 0.5, cy - cw * 0.86], [cx + cw * 0.72, cy - cw * 0.36]], '#060608');
    quad(ctx, [[cx - cw * 0.56, cy - cw * 0.42], [cx - cw * 0.42, cy - cw * 0.76], [cx + cw * 0.42, cy - cw * 0.76], [cx + cw * 0.56, cy - cw * 0.42]], shade(bg2, -0.45));
    for (const k of [-1, 1]) {
      ctx.fillStyle = rgrad(ctx, cx + k * cw * 0.72, cy - cw * 0.12, 0, cw * 0.6, [[0, 'rgba(255,60,40,.9)'], [1, 'rgba(255,40,30,0)']]); ctx.fillRect(cx + k * cw * 0.72 - cw * 0.6, cy - cw * 0.72, cw * 1.2, cw * 1.2);
      ctx.fillStyle = '#ffd0c0'; ctx.fillRect(cx + k * cw * 0.72 - cw * 0.16, cy - cw * 0.19, cw * 0.32, cw * 0.14);
    }
    drawTitle(ctx, f, w / 2, h * 0.05, w * 0.9, h * 0.24, { fill: legible(ink, title), shadow: 'rgba(0,0,0,.6)' });
    small(ctx, f.tagline, w / 2, h * 0.9, h * 0.028, '#f4f4ee', 'center', w * 0.9);
  },

  // Ringed planet, a rocket on its way, or a lone figure on the horizon.
  cosmos(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, ink], [0.7, bg], [1, bg2]]); ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.3; ctx.fillStyle = rgrad(ctx, w * rng(), h * rng.range(0.1, 0.5), 0, w * 0.7, [[0, accent], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    stars(ctx, w, h * 0.8, rng, 90);
    const px = w * rng.range(0.34, 0.6), py = h * 0.4, pr = w * 0.29, tilt = rng.range(-0.5, -0.2);
    const ring = (a0, a1) => { ctx.strokeStyle = accent; ctx.lineWidth = w * 0.035; ctx.beginPath(); ctx.ellipse(px, py, pr * 1.75, pr * 0.42, tilt, a0, a1); ctx.stroke(); };
    ring(3.1416, 6.2832);
    ctx.fillStyle = rgrad(ctx, px - pr * 0.4, py - pr * 0.4, pr * 0.1, pr * 1.4, [[0, shade(bg2, 0.5)], [0.5, bg2], [1, ink]]);
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 6.283); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, 6.283); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.14)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px - pr, py - pr * 0.8 + i * pr * 0.45 + rng.range(0, pr * 0.1), pr * 2, pr * rng.range(0.06, 0.16));
    ctx.restore();
    ring(0, 3.1416);
    if (f.art.motif === 'rocket' || rng.chance(0.5)) {
      const rx = w * 0.76, ry = h * 0.19, s = w * 0.11;
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(0.75);
      quad(ctx, [[-s * 0.3, s * 0.9], [s * 0.3, s * 0.9], [s * 0.08, s * 5.2], [-s * 0.08, s * 5.2]], vgrad(ctx, s, s * 5, [[0, '#fff3b0'], [0.3, accent], [1, 'rgba(0,0,0,0)']]));
      quad(ctx, [[-s * 0.9, s], [-s * 0.3, 0], [-s * 0.3, s]], accent); quad(ctx, [[s * 0.9, s], [s * 0.3, 0], [s * 0.3, s]], accent);
      ctx.fillStyle = '#f4f4ee'; ctx.beginPath(); ctx.moveTo(0, -s * 1.6); ctx.quadraticCurveTo(s * 0.7, -s * 0.4, s * 0.4, s); ctx.lineTo(-s * 0.4, s); ctx.quadraticCurveTo(-s * 0.7, -s * 0.4, 0, -s * 1.6); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.22, 0, 6.283); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = shade(accent, 0.3); ctx.beginPath(); ctx.arc(w * 0.8, h * 0.17, w * 0.06, 0, 6.283); ctx.fill();
    }
    ctx.fillStyle = '#050508'; ctx.beginPath(); ctx.arc(w / 2, h * 1.42, h * 0.74, 0, 6.283); ctx.fill();
    figure(ctx, w * rng.range(0.2, 0.8), h * 0.695, w * 0.07, '#050508');
    drawTitle(ctx, f, w / 2, h * 0.71, w * 0.9, h * 0.17, { fill: legible('#050508', title), shadow: shade(accent, -0.3) });
    small(ctx, f.tagline, w / 2, h * 0.05, h * 0.03, '#ffffff', 'center', w * 0.9);
    small(ctx, f.cast.slice(0, 2).join('  ·  '), w / 2, h * 0.9, h * 0.026, '#ffffff', 'center', w * 0.9);
  },

  // All type: every line of the title blown up to the full width on its own colour band.
  bigtype(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const fontFn = (px) => fontOf(f, px), bands = [ink, accent, bg2].filter((c) => c !== bg);
    const fit = fitLines(ctx, f.title, fontFn, w * 0.9, h * 0.6, 4, 1), n = fit.lines.length, top = h * 0.115, bh = (h * 0.62) / n;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit.lines.forEach((line, i) => {
      const band = bands[(i + f.index) % bands.length];
      ctx.fillStyle = band; ctx.fillRect(0, top + i * bh, w, bh + 1);
      ctx.font = fontFn(100);
      const size = Math.min(bh * 0.84, (w * 0.9 / ctx.measureText(line).width) * 100);
      ctx.font = fontFn(size); ctx.fillStyle = legible(band, title);
      ctx.fillText(line, w / 2, top + (i + 0.5) * bh + size * 0.04);
    });
    const fg = contrast(bg);
    small(ctx, `A ${f.director} PICTURE`, w / 2, h * 0.06, h * 0.03, fg, 'center', w * 0.9);
    ctx.fillStyle = fg; ctx.font = sans(h * 0.03); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    wrap(ctx, f.tagline.toUpperCase(), w * 0.07, h * 0.775, w * 0.52, h * 0.037, 3);
    const sx = w * 0.78, sy = h * 0.83, sr = w * 0.15;
    ctx.fillStyle = bands[(n + f.index) % bands.length]; burst(ctx, sx, sy, sr * 0.82, sr, 12, { range: () => 1 });
    small(ctx, String(f.year), sx, sy + sr * 0.04, sr * 0.6, contrast(bands[(n + f.index) % bands.length]));
  },

  // Holiday snaps taped to the cover.
  polaroids(ctx, f, w, h, rng) {
    const [bg, bg2, accent, title, ink] = f.art.palette;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    halftone(ctx, w, h, bg2, 0.4, w * 0.07);
    [[0.3, 0.2, -0.14], [0.71, 0.29, 0.1], [0.4, 0.47, -0.03]].forEach(([x, y, rot], i) => {
      const pw = w * 0.47, ph = pw * 1.14, iw = pw * 0.86, ih = pw * 0.8, ix = -iw / 2, iy = -ph / 2 + pw * 0.07;
      ctx.save(); ctx.translate(w * x, h * y); ctx.rotate(rot + rng.range(-0.05, 0.05));
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-pw / 2 + pw * 0.04, -ph / 2 + pw * 0.05, pw, ph);
      ctx.fillStyle = '#f6f3ea'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
      ctx.fillStyle = vgrad(ctx, iy, iy + ih, [[0, [bg2, accent, bg][i]], [1, [accent, bg, bg2][i]]]); ctx.fillRect(ix, iy, iw, ih);
      if (i === 1) {
        ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(ix + iw * 0.7, iy + ih * 0.35, iw * 0.14, 0, 6.283); ctx.fill();
        ctx.save(); ctx.translate(ix, iy); hills(ctx, iw, ih * 0.72, ih * 0.14, ink, rng); ctx.restore();
      } else bust(ctx, ix + iw * rng.range(0.4, 0.6), iy + ih * 1.04, iw * 0.52, rng, { coat: ink });
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,170,.8)'; ctx.fillRect(-pw * 0.16, -ph / 2 - pw * 0.05, pw * 0.32, pw * 0.1);
      ctx.restore();
    });
    const fg = legible(bg, title);
    drawTitle(ctx, f, w / 2, h * 0.655, w * 0.9, h * 0.2, { fill: fg, stroke: contrast(fg) });
    small(ctx, f.tagline, w / 2, h * 0.89, h * 0.028, contrast(bg), 'center', w * 0.9);
  },
};
