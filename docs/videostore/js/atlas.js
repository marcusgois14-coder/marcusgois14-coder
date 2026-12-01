// Texture atlases built from the catalogue: one for the shelf tapes (front + spine per film) and one
// for the framed wall posters. Rects are [u0, v0, du, dv] with v0 at the bottom of the cell.

import { FILMS, SECTIONS, filmsOf } from './catalog.js';
import { drawFront, drawSpine, drawPoster } from './coverart.js';
import { makeCanvas, canvasTexture } from './textures.js';

// With these cell sizes a 2048 atlas holds up to 84 films (6 rows of fronts + 2 rows of spines);
// shrink the cells if the catalogue grows beyond that.
const FRONT_W = 144, FRONT_H = 256, SPINE_W = 36, SIZE = 2048;

export function tapeAtlas(aniso) {
  const [canvas, ctx] = makeCanvas(SIZE, SIZE);
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, SIZE, SIZE);
  const cols = Math.floor(SIZE / FRONT_W), spineCols = Math.floor(SIZE / SPINE_W);
  const frontRows = Math.ceil(FILMS.length / cols);
  const spineY = frontRows * FRONT_H;
  const rectOf = (x, y, w, h) => [(x + 0.5) / SIZE, 1 - (y + h - 0.5) / SIZE, (w - 1) / SIZE, (h - 1) / SIZE];
  const front = [], spine = [];
  FILMS.forEach((film, i) => {
    const fx = (i % cols) * FRONT_W, fy = Math.floor(i / cols) * FRONT_H;
    ctx.save(); ctx.translate(fx, fy); drawFront(ctx, film, FRONT_W, FRONT_H); ctx.restore();
    front.push(rectOf(fx, fy, FRONT_W, FRONT_H));
    const sx = (i % spineCols) * SPINE_W, sy = spineY + Math.floor(i / spineCols) * FRONT_H;
    ctx.save(); ctx.translate(sx, sy); drawSpine(ctx, film, SPINE_W, FRONT_H); ctx.restore();
    spine.push(rectOf(sx, sy, SPINE_W, FRONT_H));
  });
  // white block for the untextured box edges (bottom-right corner, clear of the last spine row)
  ctx.fillStyle = '#fff'; ctx.fillRect(SIZE - 64, SIZE - 64, 64, 64);
  return { texture: canvasTexture(canvas, { aniso }), front, spine, white: [(SIZE - 32) / SIZE, 32 / SIZE] };
}

const POSTER_W = 192, POSTER_H = 288;
export const POSTER_ASPECT = POSTER_W / POSTER_H;

// Up to four posters per section; returns rects keyed by section id.
export function posterAtlas(aniso) {
  const W = 2048, H = 1024, [canvas, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H);
  const cols = Math.floor(W / POSTER_W), max = cols * Math.floor(H / POSTER_H);
  const per = Math.min(4, Math.floor(max / SECTIONS.length));
  const bySection = {};
  let n = 0;
  for (const s of SECTIONS) {
    const films = filmsOf(s.id);
    bySection[s.id] = [];
    for (let k = 0; k < per && n < max; k++, n++) {
      const film = films[Math.floor(((k + 0.5) / per) * films.length)];
      const x = (n % cols) * POSTER_W, y = Math.floor(n / cols) * POSTER_H;
      ctx.save(); ctx.translate(x, y); drawPoster(ctx, film, POSTER_W, POSTER_H); ctx.restore();
      bySection[s.id].push([(x + 0.5) / W, 1 - (y + POSTER_H - 0.5) / H, (x + POSTER_W - 0.5) / W, 1 - (y + 0.5) / H]);
    }
  }
  return { texture: canvasTexture(canvas, { aniso }), bySection };
}
