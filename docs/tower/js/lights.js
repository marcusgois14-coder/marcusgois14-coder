// The selected storey as its own slice: a canvas copy of facade.jpg's storey (sky made transparent
// so the slab can lift away cleanly) and a warm "lights on" version derived from its pixels,
// revealed from the centre bay outward.
import { FACADE } from './media.js';
import { clamp, smoothstep } from './util.js';

export function createLights() {
  const F = FACADE;
  const W = F.x1 - F.x0;
  const H = F.slab - F.y0;
  const storeyH = F.y1 - F.y0;
  const base = document.getElementById('sliceBase');
  const lit = document.getElementById('sliceLit');
  const wrap = document.getElementById('sliceLitWrap');
  const glow = document.getElementById('sliceGlow');
  const BLOOM = 70; // warm haze spilling past the storey, in facade px
  const bay = F.bay - F.x0;
  wrap.style.transformOrigin = lit.style.transformOrigin = `${bay}px 0`;
  Object.assign(glow.style, {
    left: `${-BLOOM}px`,
    top: `${-BLOOM}px`,
    width: `${W + 2 * BLOOM}px`,
    height: `${storeyH + 2 * BLOOM}px`,
    transformOrigin: `${bay + BLOOM}px 50%`,
  });
  Object.assign(document.getElementById('slice').style, { width: `${W}px`, height: `${H}px` });
  let built = false;

  function build(img) {
    if (built) return;
    built = true;
    base.width = lit.width = W;
    base.height = lit.height = H;
    const bctx = base.getContext('2d', { willReadFrequently: true });
    bctx.drawImage(img, F.x0, F.y0, W, H, 0, 0, W, H);
    const src = bctx.getImageData(0, 0, W, H);
    const out = new ImageData(W, H);
    const d = src.data;
    const o = out.data;
    for (let y = 0; y < H; y++) {
      const fy = y / storeyH;
      const inStorey = y < storeyH ? 1 : 0;
      const ceiling = 1.24 - 0.52 * fy; // interiors read brighter under the ceiling
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const fx = F.x0 + x;
        const outside = fx < F.glass[0] || fx > F.glass[1];
        const a = outside ? Math.round(255 * (1 - smoothstep(80, 125, b - r))) : 255;
        d[i + 3] = a;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const glass =
          inStorey *
          smoothstep(4, 26, b - (r + g) / 2) *
          (1 - smoothstep(95, 130, lum)) * // pale slab edges are not glass
          smoothstep(F.glass[0], F.glass[0] + 32, fx) *
          (1 - smoothstep(F.glass[1] - 27, F.glass[1], fx));
        const L = Math.min(0.95, (0.26 + Math.max(0, (lum - 22) / 70)) * ceiling); // never blown out
        const m = glass * 0.96;
        o[i] = Math.min(255, r + (255 * L - r) * m);
        o[i + 1] = Math.min(255, g + (192 * L - g) * m);
        o[i + 2] = Math.min(255, b + (124 * L - b) * m);
        o[i + 3] = a;
      }
    }
    bctx.putImageData(src, 0, 0);
    lit.getContext('2d').putImageData(out, 0, 0);
  }

  // sweep: 0 (dark) .. 1 (every bay lit); amount fades the lights as a whole.
  function set(sweep, amount = 1) {
    const p = clamp(sweep * 1.16, 0.001, 1.16); // the soft ends of the reveal finish off the slab
    const on = sweep > 0.001 && amount > 0.001;
    wrap.style.visibility = on ? 'visible' : 'hidden';
    glow.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    wrap.style.transform = `scaleX(${p.toFixed(4)})`;
    lit.style.transform = `scaleX(${(1 / p).toFixed(4)})`;
    wrap.style.opacity = amount.toFixed(3);
    glow.style.opacity = (amount * smoothstep(0.1, 1, sweep) * 0.8).toFixed(3);
    glow.style.transform = `scaleX(${Math.max(0.05, Math.min(1, sweep)).toFixed(4)})`;
  }

  return { build, set, size: { w: W, h: H } };
}
