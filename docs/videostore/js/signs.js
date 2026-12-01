// Sign art: hanging genre boards (one lettering style per genre) and the small store signs, packed
// into a single canvas atlas. signAtlas() returns { texture, rect: { name: [u0, v0, u1, v1] } }.

import { SECTIONS } from './catalog.js';
import { makeCanvas, canvasTexture } from './textures.js';
import { makeRng } from './config.js';

const F = {
  chunky: '"Bowlby One", "Arial Black", Impact, sans-serif',
  race: '"Racing Sans One", "Arial Black", Impact, sans-serif',
  creep: '"Creepster", "Chiller", Impact, fantasy',
  orbit: '"Orbitron", "Arial Black", sans-serif',
  serif: '"Playfair Display", Georgia, "Times New Roman", serif',
  chewy: '"Chewy", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif',
  bungee: '"Bungee", "Arial Black", Impact, sans-serif',
  anton: '"Anton", "Haettenschweiler", "Arial Narrow", Impact, sans-serif',
  marker: '"Permanent Marker", "Comic Sans MS", "Brush Script MT", cursive',
  osd: '"VT323", "Courier New", monospace',
};

// Set the largest font (weight + family) that fits text into maxW x maxH; returns the size.
function fit(ctx, text, weight, family, maxW, maxH) {
  ctx.font = `${weight} 100px ${family}`;
  const size = Math.min((maxW / ctx.measureText(text).width) * 100, maxH);
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  return size;
}

const GENRE_SIGN = {
  comedy(ctx, w, h) {
    ctx.fillStyle = '#f4c81c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(214,150,10,.55)';
    for (let y = 6; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 12; x < w; x += 12) { ctx.beginPath(); ctx.arc(x, y, 2 + 2.2 * (y / h), 0, 6.283); ctx.fill(); }
    const s = fit(ctx, 'COMEDY', '400', F.chunky, w * 0.82, h * 0.74);
    ctx.fillStyle = '#6e0d12'; ctx.fillText('COMEDY', w / 2 + s * 0.05, h * 0.54 + s * 0.06);
    ctx.fillStyle = '#d3171f'; ctx.fillText('COMEDY', w / 2, h * 0.54);
    ctx.strokeStyle = '#d3171f'; ctx.lineWidth = 5; ctx.strokeRect(5, 5, w - 10, h - 10);
  },
  action(ctx, w, h) {
    const bg = ctx.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0b0b0d'); bg.addColorStop(0.6, '#2a0f08'); bg.addColorStop(1, '#0b0b0d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,120,30,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = h * (0.15 + i * 0.09); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w * (0.1 + (i % 3) * 0.05), y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w, y); ctx.lineTo(w * (0.9 - (i % 4) * 0.04), y); ctx.stroke(); }
    ctx.save(); ctx.transform(1, 0, -0.18, 1, h * 0.09, 0);
    const s = fit(ctx, 'ACTION', '400', F.race, w * 0.78, h * 0.8);
    ctx.fillStyle = '#000'; ctx.fillText('ACTION', w / 2 + s * 0.05, h * 0.55 + s * 0.06);
    const g = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.9); g.addColorStop(0, '#ffe36b'); g.addColorStop(0.45, '#ff8a1c'); g.addColorStop(0.55, '#e3311a'); g.addColorStop(1, '#7a0f0a');
    ctx.fillStyle = g; ctx.fillText('ACTION', w / 2, h * 0.55);
    ctx.strokeStyle = 'rgba(255,240,200,.85)'; ctx.lineWidth = 1.5; ctx.strokeText('ACTION', w / 2, h * 0.55);
    ctx.restore();
  },
  horror(ctx, w, h) {
    ctx.fillStyle = '#0c0714'; ctx.fillRect(0, 0, w, h);
    const rng = makeRng(666);
    ctx.fillStyle = 'rgba(150,20,30,.5)';
    for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(rng() * w, rng() * h, rng.range(1, 7), 0, 6.283); ctx.fill(); }
    fit(ctx, 'HORROR', '400', F.creep, w * 0.8, h * 0.86);
    ctx.shadowColor = '#7dff2a'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#9dff3a'; ctx.fillText('HORROR', w / 2, h * 0.52);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 9; i++) { const x = w * rng.range(0.14, 0.86), l = h * rng.range(0.08, 0.26); ctx.fillRect(x, h * 0.7, 3, l); ctx.beginPath(); ctx.arc(x + 1.5, h * 0.7 + l, 3, 0, 6.283); ctx.fill(); }
  },
  scifi(ctx, w, h) {
    const bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#070b2a'); bg.addColorStop(1, '#16206b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(92,242,255,.28)'; ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += h / 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    fit(ctx, 'SCI-FI', '800', F.orbit, w * 0.78, h * 0.62);
    ctx.fillStyle = '#ff2fa0'; ctx.fillText('SCI-FI', w / 2 + 4, h * 0.53 + 3);
    ctx.shadowColor = '#5cf2ff'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#c8fbff'; ctx.fillText('SCI-FI', w / 2, h * 0.53);
    ctx.shadowBlur = 0;
  },
  drama(ctx, w, h) {
    const bg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); bg.addColorStop(0, '#8a2440'); bg.addColorStop(1, '#3d0c1b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d9b867'; ctx.lineWidth = 3; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 1; ctx.strokeRect(14, 14, w - 28, h - 28);
    fit(ctx, 'Drama', 'italic 800', F.serif, w * 0.6, h * 0.66);
    ctx.fillStyle = '#2a0810'; ctx.fillText('Drama', w / 2 + 3, h * 0.5 + 3);
    const g = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.8); g.addColorStop(0, '#fff0c0'); g.addColorStop(0.5, '#e0bd62'); g.addColorStop(1, '#a87a22');
    ctx.fillStyle = g; ctx.fillText('Drama', w / 2, h * 0.5);
  },
  family(ctx, w, h) {
    ctx.fillStyle = '#2aa6b5'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(w * (0.06 + i * 0.11), h * (i % 2 ? 0.18 : 0.84), h * 0.13, 0, 6.283); ctx.fill(); }
    const size = fit(ctx, 'FAMILY', '400', F.chewy, w * 0.74, h * 0.8);
    const colors = ['#ff5c5c', '#ffb62e', '#fff06a', '#8be05c', '#ff8ad1', '#ffffff'];
    const total = ctx.measureText('FAMILY').width; let x = w / 2 - total / 2;
    ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    [...'FAMILY'].forEach((ch, i) => {
      const y = h * 0.53 + (i % 2 ? -1 : 1) * size * 0.045;
      ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#123b52'; ctx.strokeText(ch, x, y);
      ctx.fillStyle = colors[i]; ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width;
    });
  },
  new(ctx, w, h) {
    ctx.fillStyle = '#c5202b'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd23a';
    const cx = w * 0.12, cy = h * 0.5; ctx.beginPath();
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283, r = i % 2 ? h * 0.44 : h * 0.3; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    fit(ctx, 'NEW', '400', F.bungee, h * 0.5, h * 0.26); ctx.fillStyle = '#c5202b'; ctx.fillText('NEW', cx, cy);
    const s = fit(ctx, 'NEW RELEASES', '400', F.bungee, w * 0.7, h * 0.56);
    ctx.fillStyle = '#5c0b12'; ctx.fillText('NEW RELEASES', w * 0.61 + s * 0.06, h * 0.52 + s * 0.07);
    ctx.fillStyle = '#fff6dc'; ctx.fillText('NEW RELEASES', w * 0.61, h * 0.52);
  },
  thriller(ctx, w, h) {
    ctx.fillStyle = '#0d1512'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(0, h * 0.82, w, h * 0.18); ctx.clip();
    for (let x = -h; x < w; x += 28) { ctx.fillStyle = '#f2c81e'; ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 14, h); ctx.lineTo(x + 14 + h * 0.18, h * 0.82); ctx.lineTo(x + h * 0.18, h * 0.82); ctx.fill(); }
    ctx.restore();
    const text = 'T H R I L L E R';
    fit(ctx, text, '400', F.anton, w * 0.84, h * 0.56);
    ctx.fillStyle = '#e23b3b'; ctx.fillText(text, w / 2 + 4, h * 0.44);
    ctx.fillStyle = '#f4f4ee'; ctx.fillText(text, w / 2, h * 0.44);
  },
};

const SMALL = {
  nights: [272, 96, (ctx, w, h) => {
    ctx.fillStyle = '#1d3fae'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f4ee'; ctx.lineWidth = 3; ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.03);
    fit(ctx, '2 NIGHTS · $2.99', '400', F.marker, w * 0.84, h * 0.6); ctx.fillStyle = '#f4f4ee'; ctx.fillText('2 NIGHTS · $2.99', 0, 2);
    ctx.restore();
  }],
  member: [272, 80, (ctx, w, h) => {
    ctx.fillStyle = '#efefe6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d3fae'; ctx.fillRect(0, 0, w, 9); ctx.fillRect(0, h - 9, w, 9);
    fit(ctx, 'MEMBERSHIP REQUIRED', '400', F.anton, w * 0.88, h * 0.4); ctx.fillStyle = '#1d3fae'; ctx.fillText('MEMBERSHIP REQUIRED', w / 2, h * 0.42);
    fit(ctx, 'LATE FEE VIDEO · ASK AT THE COUNTER', '400', F.osd, w * 0.8, h * 0.2); ctx.fillStyle = '#333'; ctx.fillText('LATE FEE VIDEO · ASK AT THE COUNTER', w / 2, h * 0.72);
  }],
  rewind: [224, 144, (ctx, w, h) => {
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4c81c'; ctx.fillRect(6, 6, w - 12, h - 12);
    fit(ctx, 'BE KIND,', '400', F.chunky, w * 0.78, h * 0.3); ctx.fillStyle = '#111'; ctx.fillText('BE KIND,', w / 2, h * 0.3);
    fit(ctx, 'REWIND', '400', F.chunky, w * 0.78, h * 0.36); ctx.fillStyle = '#c5202b'; ctx.fillText('REWIND', w / 2, h * 0.63);
    fit(ctx, '<<  $1 FEE IF YOU DON’T', '400', F.osd, w * 0.76, h * 0.13); ctx.fillStyle = '#111'; ctx.fillText('<<  $1 FEE IF YOU DON’T', w / 2, h * 0.86);
  }],
  staff: [272, 80, (ctx, w, h) => {
    ctx.fillStyle = '#101012'; ctx.fillRect(0, 0, w, h);
    fit(ctx, 'STAFF PICKS', '400', F.bungee, w * 0.84, h * 0.56); ctx.fillStyle = '#ff5fa2'; ctx.fillText('STAFF PICKS', w / 2 + 3, h * 0.52 + 3);
    ctx.fillStyle = '#fff06a'; ctx.fillText('STAFF PICKS', w / 2, h * 0.52);
  }],
  returns: [448, 112, (ctx, w, h) => {
    ctx.fillStyle = '#efefe6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c5202b'; ctx.fillRect(0, 0, w, 12); ctx.fillRect(0, h - 12, w, 12);
    fit(ctx, 'RETURNS', '400', F.bungee, w * 0.62, h * 0.58); ctx.fillStyle = '#16161a'; ctx.fillText('RETURNS', w * 0.42, h * 0.52);
    ctx.fillStyle = '#c5202b'; ctx.beginPath(); ctx.moveTo(w * 0.8, h * 0.3); ctx.lineTo(w * 0.92, h * 0.3); ctx.lineTo(w * 0.86, h * 0.74); ctx.closePath(); ctx.fill();
  }],
  brand: [448, 176, (ctx, w, h) => {
    ctx.fillStyle = '#121218'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.045);
    const s = fit(ctx, 'LATE FEE', '400', F.chunky, w * 0.8, h * 0.52);
    ctx.fillStyle = '#c5202b'; ctx.fillText('LATE FEE', s * 0.05, -h * 0.13 + s * 0.06);
    ctx.fillStyle = '#f4c81c'; ctx.fillText('LATE FEE', 0, -h * 0.13);
    fit(ctx, 'V I D E O', '400', F.anton, w * 0.5, h * 0.26); ctx.fillStyle = '#5cf2ff'; ctx.fillText('V I D E O', 0, h * 0.27);
    ctx.restore();
  }],
  slot: [192, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f4c81c'; ctx.fillRect(0, 0, w, h);
    fit(ctx, 'TAPE DROP · PUSH', '400', F.anton, w * 0.86, h * 0.6); ctx.fillStyle = '#111'; ctx.fillText('TAPE DROP · PUSH', w / 2, h * 0.54);
  }],
  vent: [128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3a3936'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#16100f'; ctx.fillRect(8, 8, w - 16, h - 16);
    for (let y = 12; y < h - 14; y += 11) {
      const g = ctx.createLinearGradient(0, y, 0, y + 8); g.addColorStop(0, '#d8696b'); g.addColorStop(1, '#8a2f33');
      ctx.fillStyle = g; ctx.fillRect(11, y, w - 22, 7);
    }
  }],
  talkNew: [96, 96, (ctx, w, h) => talker(ctx, w, h, '#ffe23a', '#c5202b', 'NEW!', 'JUST IN')],
  talkStaff: [96, 96, (ctx, w, h) => talker(ctx, w, h, '#ff5fa2', '#16161a', 'STAFF', 'PICK')],
  talkDeal: [96, 96, (ctx, w, h) => talker(ctx, w, h, '#7bea5c', '#16161a', '2 FOR 1', 'TUESDAYS')],
  board: [128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#f3f2ec'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e9a13a'; ctx.fillRect(w * 0.12, h * 0.42, w * 0.76, h * 0.5);
    ctx.fillStyle = '#16161a'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.6, w * 0.17, 0, 6.283); ctx.fill();
    ctx.fillRect(w * 0.26, h * 0.7, w * 0.48, h * 0.22);
    ctx.fillStyle = '#c5202b'; ctx.fillRect(w * 0.12, h * 0.84, w * 0.76, h * 0.08);
    fit(ctx, 'COMING SOON', '400', F.marker, w * 0.78, h * 0.12); ctx.fillStyle = '#1d3fae'; ctx.fillText('COMING SOON', w / 2, h * 0.12);
    fit(ctx, 'reserve your copy', '400', F.marker, w * 0.7, h * 0.07); ctx.fillStyle = '#333'; ctx.fillText('reserve your copy', w / 2, h * 0.26);
  }],
};

function talker(ctx, w, h, bg, ink, a, b) {
  ctx.fillStyle = bg; ctx.beginPath();
  for (let i = 0; i < 24; i++) { const an = (i / 24) * 6.283, r = (i % 2 ? 0.48 : 0.4) * w; ctx.lineTo(w / 2 + Math.cos(an) * r, h / 2 + Math.sin(an) * r); }
  ctx.closePath(); ctx.fill();
  fit(ctx, a, '400', F.anton, w * 0.56, h * 0.3); ctx.fillStyle = ink; ctx.fillText(a, w / 2, h * 0.42);
  fit(ctx, b, '400', F.anton, w * 0.5, h * 0.16); ctx.fillText(b, w / 2, h * 0.66);
}

// Packing order (tallest first) so everything fits under the genre boards in a 1024 square.
const SMALL_ORDER = ['board', 'brand', 'rewind', 'vent', 'returns', 'nights', 'member', 'talkNew', 'talkStaff', 'talkDeal', 'staff', 'slot'];

export const GENRE_SIGN_ASPECT = 480 / 144;

export function signAtlas(aniso) {
  const W = 1024, H = 1024, [canvas, ctx] = makeCanvas(W, H);
  const rect = {};
  let x = 0, y = 0, rowH = 0;
  const place = (name, w, h, draw) => {
    if (x + w > W) { x = 0; y += rowH + 4; rowH = 0; }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); draw(ctx, w, h); ctx.restore();
    rect[name] = [(x + 0.5) / W, 1 - (y + h - 0.5) / H, (x + w - 0.5) / W, 1 - (y + 0.5) / H];
    x += w + 4; rowH = Math.max(rowH, h);
  };
  for (const s of SECTIONS) place(s.id, 480, 144, GENRE_SIGN[s.id]);
  for (const name of SMALL_ORDER) place(name, ...SMALL[name]);
  return { texture: canvasTexture(canvas, { aniso }), rect };
}
