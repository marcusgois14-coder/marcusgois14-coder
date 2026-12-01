// The photographs and what we know about them. All coordinates are in each file's own pixels.

const storeys = (from, step, count) => Array.from({ length: count + 1 }, (_, k) => from + step * k);

export const HERO_LAND = {
  src: './img/hero-land.jpg',
  w: 2720,
  h: 1536,
  shaft: [1136, 1572],
  // roof top, then every slab line down to the podium
  lines: [80, 128, 186, ...storeys(230, 39.35, 23)],
  podium: { x0: 1079, x1: 1619, y0: 1135, y1: 1252 },
  water: 1290,
  // sky / shore / water colours that continue the photo past its edges on very wide screens
  runoff: 'rgb(1,76,149) 0%, rgb(14,106,176) 40%, rgb(24,96,161) 52%, rgb(28,62,112) 74%, rgb(18,26,44) 81%, rgb(20,52,104) 87%, rgb(14,62,128) 100%',
};

export const HERO_PORT = {
  src: './img/hero-port.jpg',
  w: 1536,
  h: 2720,
  shaft: [551, 988],
  lines: [563, 613, 680, 732, 779, 824, 867, 912, 954, 999, 1057, 1107, 1156, 1210, 1262, 1313, 1363, 1413, 1462, 1502, 1553, 1601, 1656, 1705, 1755, 1806],
  podium: { x0: 505, x1: 1030, y0: 1806, y1: 1935 },
  water: 1955,
  runoff: 'rgb(1,69,146) 0%, rgb(1,93,173) 30%, rgb(19,110,187) 45%, rgb(30,100,172) 60%, rgb(24,40,66) 70%, rgb(30,84,150) 76%, rgb(20,88,158) 90%, rgb(1,72,145) 100%',
};

export const FACADE = {
  src: './img/facade.jpg',
  w: 2400,
  h: 1355,
  x0: 589, // tower incl. balcony slabs
  x1: 1816,
  y0: 577, // the selected storey
  y1: 712,
  slab: 727, // underside of its floor slab (the lifted slice includes it)
  glass: [640, 1772],
  bay: 1157, // centre of the lit centre bay
};

export const PLAN = {
  src: './img/plan.jpg',
  w: 2720,
  h: 1536,
  model: { x0: 50, y0: 119, x1: 2679, y1: 1379 },
};

export const ROOMS = [
  { id: 'living', label: 'Living & Kitchen', short: 'Living', src: './img/living.jpg', w: 2720, h: 1536, focus: 0.5, at: [0.41, 0.44] },
  { id: 'bedroom', label: 'Primary Bedroom', short: 'Bedroom', src: './img/bedroom.jpg', w: 1536, h: 864, focus: 0.38, at: [0.146, 0.3] },
  { id: 'bath', label: 'Primary Bath', short: 'Bath', src: './img/bath.jpg', w: 1536, h: 864, focus: 0.52, at: [0.268, 0.255] },
];

const jobs = new WeakMap();

// Give an <img> its source once and resolve when it is decoded, so it never paints half-loaded.
export function load(img, src) {
  if (jobs.has(img)) return jobs.get(img);
  const job = new Promise((resolve, reject) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', () => reject(new Error(`Could not load ${src}`)), { once: true });
    img.src = src;
  })
    .then(() => (img.decode ? img.decode().catch(() => {}) : null))
    .then(() => img);
  jobs.set(img, job);
  job.catch(() => jobs.delete(img));
  return job;
}
