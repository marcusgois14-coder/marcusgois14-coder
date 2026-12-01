// Procedural VHS box art, drawn on 2D canvases. No images are loaded; every cover is shapes + type.
//
// Module boundary:
//   COVER_FONTS                      font shorthand strings to preload before drawing
//   drawFront(ctx, film, w, h)       front cover into the rect (0,0,w,h) of ctx (key art, footer, stickers)
//   drawSpine(ctx, film, w, h)       spine (title reads top-to-bottom, inventory label near the foot)
//   drawBack(ctx, film, w, h)        back cover (stills, synopsis, review, billing block, barcode, stickers)
//   drawEnd(ctx, film, w, h, open)   top flap, or the open end with the cassette inside
//   drawPoster(ctx, film, w, h)      framed wall poster built from the same key art
//   spineColor(film) / trimColor(film)   base colour of the spine / the slipcase's coloured edge
//   scuff(ctx, w, h, seed)           shelf wear for the close-up canvases
// The key art itself lives in layouts-*.js, chosen by film.art.layout and coloured by
// film.art.palette = [bg, bg2, accent, title, ink]. All drawing is resolution independent: the same
// code fills a 144px atlas cell and a 640px close-up.

import { makeRng, fontOf, face, sans, lum, contrast, saturation, fitLines, small, clipRect, wrap, muteText } from './artkit.js';
import { sectionById, filmsOf } from './catalog.js';
import { LAYOUTS_A } from './layouts-a.js';
import { LAYOUTS_B } from './layouts-b.js';
import { LAYOUTS_C } from './layouts-c.js';

export { COVER_FONTS } from './artkit.js';

const LAYOUTS = { ...LAYOUTS_A, ...LAYOUTS_B, ...LAYOUTS_C };
const TOP_TITLED = new Set(['road', 'critter', 'cartoon', 'night', 'grid', 'hand', 'door', 'bigtype']);
const STUDIOS = ['MOONWAFFLE PICTURES', 'KABLAMCO', 'TURNIP STAR', 'REWINDIA', 'GOOD DOG FILMS', 'LATE FEE HOME VIDEO'];
const OUTLETS = ['THE REWIND GAZETTE', 'COUCH POTATO WEEKLY', 'MIDNIGHT AISLE REVIEW', 'TRACKING MONTHLY', 'THE POPCORN LEDGER', 'LATE RETURNS QUARTERLY'];
const RAVES = ['Two thumbs, both sticky.', 'Worth every late fee.', 'I rewound it twice.', 'A triumph of the top shelf.', 'Rent it before your neighbour does.',
  'Ninety-odd minutes well misspent.', 'Do not adjust your tracking.', 'The best thing on tape this week.', 'I forgot to return it on purpose.'];
const CLOSERS = ['Nothing goes to plan, and that is the plan.', 'By sunrise, somebody owes somebody an apology.', 'The clock is running and so is everyone else.',
  'What happens next is why this tape is never on the shelf.', 'Some stories you rent. This one you keep past the due date.'];

function dist(a, b) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return Math.hypot((x >> 16) - (y >> 16), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255));
}

function badge(ctx, film, x, y, r) {
  // Studio-style roundel shared by every cover.
  const [, , accent, , ink] = film.art.palette;
  ctx.fillStyle = contrast(ink, '#ffffff', '#111111');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.moveTo(x - r * 0.45, y - r * 0.5); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x - r * 0.45, y + r * 0.5); ctx.closePath(); ctx.fill();
}

function ageBox(ctx, film, cx, cy, bw, bh, fg) {
  ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1, bh * 0.09);
  ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
  small(ctx, film.age, cx, cy + bh * 0.04, bh * 0.56, fg, 'center', bw * 0.84);
}

// Three footer treatments so a row of face-outs does not end in one continuous black strip.
function footer(ctx, film, w, h) {
  const [bg, , accent, , ink] = film.art.palette;
  const fh = h * 0.07, cy = h - fh / 2, style = film.index % 3;
  if (style === 1) {
    const fg = '#ffffff';
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(w * 0.05, h - fh * 0.86, w * 0.2, fh * 0.66); ctx.fillRect(w * 0.79, h - fh * 0.86, w * 0.16, fh * 0.66);
    small(ctx, 'VHS', w * 0.15, cy - fh * 0.02, fh * 0.52, fg);
    ageBox(ctx, film, w * 0.87, cy - fh * 0.03, w * 0.13, fh * 0.52, fg);
    return;
  }
  const bar = style === 0 ? ink : (lum(accent) > 0.12 ? accent : bg), fg = contrast(bar);
  ctx.fillStyle = bar; ctx.fillRect(0, h - fh, w, fh);
  badge(ctx, film, w * 0.09, cy, fh * 0.33);
  small(ctx, 'VHS', w * 0.78, cy, fh * 0.6, fg);
  ageBox(ctx, film, w * 0.915, cy, w * 0.1, fh * 0.6, fg);
  small(ctx, style === 0 ? film.director : STUDIOS[film.index % STUDIOS.length], w * 0.44, cy, fh * 0.36, fg, 'center', w * 0.48);
}

// Rental-counter stickers slapped over the art.
function sticker(ctx, film, w, h) {
  const kind = film.art.sticker;
  if (!kind) return;
  const low = TOP_TITLED.has(film.art.layout);        // keep clear of the title
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'pick') {
    const r = w * 0.19;
    ctx.translate(w * (low ? 0.8 : 0.78), h * (low ? 0.78 : 0.14)); ctx.rotate(0.2);
    for (const [dx, col] of [[r * 0.07, 'rgba(0,0,0,.4)'], [0, '#d7ff3d']]) {
      ctx.fillStyle = col; ctx.beginPath();
      for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283, rr = i % 2 ? r : r * 0.86; ctx.lineTo(dx + Math.cos(a) * rr, dx + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#15151a'; ctx.font = face('bowlby', r * 0.4);
    ctx.fillText('STAFF', 0, -r * 0.2); ctx.fillText('PICK', 0, r * 0.24);
    ctx.fillStyle = '#c5202b'; ctx.font = face('marker', r * 0.26); ctx.fillText('★', 0, r * 0.62);
  } else if (kind === 'two') {
    const sw = w * 0.5, sh = h * 0.085;
    ctx.translate(w * 0.31, h * (low ? 0.8 : 0.135)); ctx.rotate(-0.13);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-sw / 2 + sw * 0.03, -sh / 2 + sw * 0.03, sw, sh);
    ctx.fillStyle = '#1f47b8'; ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
    ctx.fillStyle = '#ffffff'; ctx.font = face('marker', sh * 0.5); ctx.fillText('2 NIGHTS', 0, -sh * 0.14, sw * 0.9);
    ctx.fillStyle = '#ffe14a'; ctx.font = face('marker', sh * 0.34); ctx.fillText('$2.99', 0, sh * 0.28);
  } else {
    const sw = w * 0.42, sh = h * 0.07;
    ctx.translate(w * 0.7, h * 0.855); ctx.rotate(-0.09);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-sw / 2 + sw * 0.03, -sh / 2 + sw * 0.03, sw, sh);
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
    ctx.fillStyle = '#c5202b'; ctx.fillRect(-sw / 2, -sh / 2, sw, sh * 0.16);
    ctx.fillStyle = '#15151a'; ctx.font = sans(sh * 0.36);
    ctx.fillText('BE KIND', 0, -sh * 0.08, sw * 0.9); ctx.fillText('REWIND', 0, sh * 0.28, sw * 0.9);
  }
  ctx.restore();
}

// Darkened corners and a faint sheen so the flat artwork reads as a printed sleeve.
function printFinish(ctx, w, h) {
  const v = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.18, w * 0.5, h * 0.5, h * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.3)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  const s = ctx.createLinearGradient(0, 0, w, h * 0.6);
  s.addColorStop(0, 'rgba(255,255,255,.1)'); s.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = s; ctx.fillRect(0, 0, w, h);
}

// `take` reseeds the layout, which gives a different "shot" of the same film (used for the back-cover stills).
function keyArt(ctx, film, w, h, take = 0) {
  const rng = makeRng(1000 + film.index * 7919 + take * 104729);
  ctx.save();
  (LAYOUTS[film.art.layout] || LAYOUTS.blocks)(ctx, film, w, h, rng);
  ctx.restore();
}

export function drawFront(ctx, film, w, h) {
  clipRect(ctx, 0, 0, w, h, () => {
    keyArt(ctx, film, w, h);
    printFinish(ctx, w, h);
    footer(ctx, film, w, h);
    sticker(ctx, film, w, h);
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

// The slipcase's coloured cardboard edge: the liveliest colour of the palette, never a murky one.
export function trimColor(film) {
  const [bg, bg2, accent, title] = film.art.palette;
  const ok = (c) => saturation(c) > 0.5 && lum(c) > 0.18 && lum(c) < 0.8 && dist(c, bg) > 110;
  return [accent, title, bg2].find(ok) || ['#d4202c', '#f2c21c', '#1f47b8'].find((c) => dist(c, bg) > 150) || '#d4202c';
}

export function drawSpine(ctx, film, w, h) {
  const [bg, , accent, title, ink] = film.art.palette;
  const base = spineColor(film), style = film.index % 4;
  const pick = (on) => contrast(on, lum(title) > 0.5 ? title : '#ffffff', lum(title) < 0.5 ? title : '#141414');
  clipRect(ctx, 0, 0, w, h, () => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    let band = base, t0 = 0.15, t1 = 0.8;
    if (style === 1) {
      // thumbnail of the key art at the head of the spine
      clipRect(ctx, 0, 0, w, w * 1.25, () => { ctx.translate(-w * 1.1, -w * 1.5); keyArt(ctx, film, w * 3.2, w * 3.2 * 1.79); });
      ctx.fillStyle = accent; ctx.fillRect(0, w * 1.25, w, h * 0.01);
      t0 = (w * 1.25) / h + 0.02;
    } else {
      if (style === 2) { band = base === bg ? ink : bg; ctx.fillStyle = band; ctx.fillRect(0, h * 0.13, w, h * 0.68); }
      if (style === 3) { ctx.fillStyle = accent; ctx.fillRect(0, 0, w * 0.2, h); }
      ctx.fillStyle = accent; ctx.fillRect(0, h * 0.118, w, h * 0.01); ctx.fillRect(0, h * 0.812, w, h * 0.01);
      badge(ctx, film, w / 2, h * 0.06, w * 0.3);
    }
    ctx.save(); ctx.translate(w * (style === 3 ? 0.6 : 0.5), h * (t0 + t1) / 2); ctx.rotate(Math.PI / 2);
    const fontFn = (px) => fontOf(film, px);
    const fit = fitLines(ctx, film.title, fontFn, h * (t1 - t0) * 0.94, w * (style === 3 ? 0.6 : 0.74), 1);
    ctx.font = fontFn(fit.size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = pick(band);
    ctx.fillText(fit.lines[0], 0, w * 0.03);
    ctx.restore();
    // the shop's inventory label with a genre dot, at the same height on every tape
    ctx.fillStyle = '#f3f0e4'; ctx.fillRect(w * 0.12, h * 0.835, w * 0.76, h * 0.058);
    ctx.fillStyle = sectionById(film.section).band;
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.864, w * 0.12, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; ctx.font = `400 ${w * 0.3}px "VT323", "Courier New", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(film.code.slice(0, 3), w * 0.63, h * 0.866, w * 0.42);
    ctx.fillStyle = contrast(base); ctx.globalAlpha = 0.9;
    ctx.fillRect(w * 0.18, h * 0.915, w * 0.64, h * 0.062);
    ctx.globalAlpha = 1;
    small(ctx, 'VHS', w / 2, h * 0.948, w * 0.3, base, 'center', w * 0.56);
  });
}

export function drawEnd(ctx, film, w, h, open) {
  const trim = trimColor(film);
  ctx.fillStyle = trim; ctx.fillRect(0, 0, w, h);
  if (!open) { small(ctx, film.title, w / 2, h * 0.52, h * 0.44, contrast(trim), 'center', w * 0.86); return; }
  const m = h * 0.13;
  ctx.fillStyle = '#060607'; ctx.fillRect(m, m, w - m * 2, h - m * 2);
  ctx.fillStyle = '#1d1d21'; ctx.fillRect(m * 1.5, m * 2, w - m * 3, h - m * 4);
  ctx.fillStyle = '#e9e6da'; ctx.fillRect(w * 0.18, h * 0.34, w * 0.64, h * 0.32);
  small(ctx, film.title, w / 2, h * 0.51, h * 0.2, '#1a1a1a', 'center', w * 0.58);
}

function barcode(ctx, rng, x, y, bw, bh, text) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, bw, bh);
  ctx.fillStyle = '#111111';
  for (let px = x + bw * 0.06; px < x + bw * 0.94;) { const t = bw * rng.pick([0.012, 0.02, 0.032]); ctx.fillRect(px, y + bh * 0.1, t, bh * 0.62); px += t + bw * rng.pick([0.012, 0.02]); }
  ctx.font = `400 ${bh * 0.17}px "Courier New", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + bw / 2, y + bh * 0.86);
}

export function drawBack(ctx, film, w, h) {
  const [bg, bg2, accent, title, ink] = film.art.palette;
  const light = film.index % 3 === 1;                                   // a third of the sleeves have pale backs
  const paper = light ? '#ece6d4' : (lum(ink) < 0.16 ? ink : '#131316');
  const fg = light ? '#1a1a1c' : '#f1efe6', dim = light ? 'rgba(20,20,24,.74)' : 'rgba(241,239,230,.76)';
  const hot = [accent, bg2, bg, title].find((c) => saturation(c) > 0.45 && Math.abs(lum(c) - lum(paper)) > 0.28) || (light ? '#b3261e' : '#ffd23a');
  const rng = makeRng(77 + film.index * 131);
  const mx = w * 0.07, cw = w - mx * 2, serif = 'Georgia, "Times New Roman", serif';
  clipRect(ctx, 0, 0, w, h, () => {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hot; ctx.fillRect(0, 0, w, h * 0.082);
    const tf = fitLines(ctx, film.title, (px) => fontOf(film, px), cw, h * 0.05, 1);
    ctx.font = fontOf(film, tf.size); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = contrast(hot);
    ctx.fillText(tf.lines[0], mx, h * 0.044);

    // three stills: other "shots" of the key art, the small ones colour-graded
    const sy = h * 0.105, gap = h * 0.011, bigW = cw * 0.6, bigH = h * 0.2, smW = cw - bigW - gap, smH = (bigH - gap) / 2;
    const still = (x, y, sw, sh, zoom, fx, fy, take, grade) => {
      clipRect(ctx, x, y, sw, sh, () => {
        const aw = sw * zoom, ah = aw * 1.79;
        ctx.translate(-(aw - sw) * fx, -(ah - sh) * fy);
        muteText(true); keyArt(ctx, film, aw, ah, take); muteText(false);
      });
      if (grade) { ctx.globalAlpha = 0.22; ctx.fillStyle = grade; ctx.fillRect(x, y, sw, sh); ctx.globalAlpha = 1; }
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1, w * 0.005); ctx.strokeRect(x, y, sw, sh);
    };
    still(mx, sy, bigW, bigH, 1.3, 0.5, 0.36, 1, null);
    still(mx + bigW + gap, sy, smW, smH, 2.1, rng.range(0.15, 0.85), 0.3, 2, accent);
    still(mx + bigW + gap, sy + smH + gap, smW, smH, 2.8, rng.range(0.2, 0.8), 0.4, 3, bg2);

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    let y = sy + bigH + h * 0.03;
    ctx.fillStyle = hot; ctx.font = fontOf(film, h * 0.034);
    y += wrap(ctx, film.tagline.toUpperCase(), mx, y, cw, h * 0.04, 3) * h * 0.04 + h * 0.014;
    ctx.fillStyle = fg; ctx.font = `400 ${h * 0.0245}px ${serif}`;
    y += wrap(ctx, `${film.synopsis} ${CLOSERS[film.index % CLOSERS.length]}`, mx, y, cw, h * 0.0325, 7) * h * 0.0325 + h * 0.012;
    const mates = filmsOf(film.section).filter((x) => x !== film), m0 = mates[film.index % mates.length], m1 = mates[(film.index + 3) % mates.length];
    ctx.fillStyle = dim; ctx.font = `italic 400 ${h * 0.0205}px ${serif}`;
    y += wrap(ctx, `Stay tuned after the feature for previews of ${m0.title} and ${m1.title}.`, mx, y, cw, h * 0.028, 2) * h * 0.028 + h * 0.022;

    // press quote
    ctx.fillStyle = hot; ctx.fillRect(mx, y, w * 0.012, h * 0.062);
    ctx.fillStyle = fg; ctx.font = `italic 700 ${h * 0.026}px ${serif}`;
    ctx.fillText(`“${RAVES[(film.index * 5 + 2) % RAVES.length]}”`, mx + w * 0.035, y, cw - w * 0.035);
    ctx.fillStyle = dim; ctx.font = sans(h * 0.019);
    ctx.fillText(`★★★★  ${OUTLETS[(film.index * 3 + 1) % OUTLETS.length]}`, mx + w * 0.035, y + h * 0.037);
    // billing block, sitting on the foot of the sleeve
    y = Math.max(y + h * 0.084, h * 0.722);
    ctx.fillStyle = dim; ctx.fillRect(mx, y, cw, Math.max(1, h * 0.0016));
    ctx.font = sans(h * 0.0205); ctx.textAlign = 'center';
    const bill = `${STUDIOS[film.index % STUDIOS.length]} PRESENTS  A ${film.director} FILM  ${film.cast.join('  ')}  “${film.title}”  MUSIC BY ${film.crew[0]}  EDITED BY ${film.crew[1]}  WRITTEN AND DIRECTED BY ${film.director}`;
    wrap(ctx, bill.toUpperCase(), w / 2, y + h * 0.014, cw, h * 0.0255, y > h * 0.76 ? 2 : 4);

    // foot: small print, barcode, age box, format boxes; the shop's property label is stuck over the corner
    const by = h * 0.872, bh = h * 0.084;
    small(ctx, `${film.year} · ${film.runtime} · COLOUR · FOR HOME RENTAL ONLY · NOT FOR RESALE`, mx, by - h * 0.016, h * 0.0145, fg, 'left', cw);
    barcode(ctx, rng, mx, by, w * 0.28, bh, film.code.replace('-', ' '));
    ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1, w * 0.006); ctx.strokeRect(w * 0.385, by, w * 0.13, bh);
    small(ctx, film.age, w * 0.45, by + bh * 0.4, bh * 0.42, fg, 'center', w * 0.11);
    small(ctx, 'AGE GUIDE', w * 0.45, by + bh * 0.82, bh * 0.15, fg, 'center', w * 0.11);
    ctx.fillStyle = fg; ctx.fillRect(w * 0.545, by, w * 0.13, bh * 0.46);
    small(ctx, 'VHS', w * 0.61, by + bh * 0.25, bh * 0.36, paper);
    ctx.strokeRect(w * 0.545, by + bh * 0.54, w * 0.13, bh * 0.46);
    small(ctx, 'HI-FI STEREO', w * 0.61, by + bh * 0.78, bh * 0.16, fg, 'center', w * 0.11);
    ctx.save(); ctx.translate(w * 0.825, by + bh * 0.4); ctx.rotate(-0.07);
    const lw = w * 0.29, lh = bh * 1.12;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-lw / 2 + lw * 0.02, -lh / 2 + lw * 0.02, lw, lh);
    ctx.fillStyle = '#f6f1d8'; ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
    ctx.fillStyle = '#c5202b'; ctx.fillRect(-lw / 2, -lh / 2, lw, lh * 0.28);
    small(ctx, 'LATE FEE VIDEO', 0, -lh * 0.35, lh * 0.2, '#ffffff', 'center', lw * 0.9);
    ctx.font = `400 ${lh * 0.3}px "VT323", "Courier New", monospace`; ctx.fillStyle = '#1b1b1b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(film.code, 0, 0);
    ctx.font = face('marker', lh * 0.19); ctx.fillStyle = '#1f47b8';
    ctx.fillText(`due ${film.rented.slice(0, 6).toLowerCase()}`, 0, lh * 0.3, lw * 0.9);
    ctx.restore();
  });
}

// Shelf wear for the close-up: rubbed edges, dinged corners, one faint crease.
export function scuff(ctx, w, h, seed) {
  const rng = makeRng(seed);
  ctx.save();
  ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const e = rng.int(0, 3), a = rng(), len = rng.range(0.01, 0.07), inset = rng.range(0.001, 0.007) * w;
    ctx.globalAlpha = rng.range(0.08, 0.3); ctx.lineWidth = w * rng.range(0.002, 0.006);
    ctx.beginPath();
    if (e < 2) { const yy = e ? h - inset : inset; ctx.moveTo(a * w, yy); ctx.lineTo((a + len) * w, yy); }
    else { const xx = e === 2 ? inset : w - inset; ctx.moveTo(xx, a * h); ctx.lineTo(xx, (a + len) * h); }
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    ctx.globalAlpha = rng.range(0.1, 0.32);
    ctx.beginPath(); ctx.arc(cx, cy, w * rng.range(0.015, 0.035), 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 0.06; ctx.lineWidth = w * 0.004;
  const cy = h * rng.range(0.25, 0.75);
  ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy + h * rng.range(-0.04, 0.04)); ctx.stroke();
  ctx.restore();
}
