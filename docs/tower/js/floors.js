// Sales data per floor, and the stack of floor bands each hero photograph defines.

const PLANS = {
  A: { name: 'Residence A', beds: 2, baths: 2, sqft: 1450 },
  B: { name: 'Residence B', beds: 2, baths: 2.5, sqft: 1720 },
  C: { name: 'Residence C', beds: 3, baths: 3, sqft: 2050 },
  BAY: { name: 'Bay Residence', beds: 1, baths: 1.5, sqft: 980 },
  SKY: { name: 'Sky Residence', beds: 3, baths: 3, sqft: 2480 },
  PH: { name: 'Penthouse', beds: 3, baths: 3.5, sqft: 3900 },
  CORNER: { name: 'Corner Penthouse', beds: 4, baths: 4.5, sqft: 5200 },
};

// typical storeys, floor -> [plan, price in $M, status]
const TABLE = {
  25: ['SKY', 3.2, 'available'],
  24: ['SKY', 3.05, 'sold'],
  23: ['C', 2.6, 'available'],
  22: ['B', 2.18, 'sold'],
  21: ['A', 1.98, 'available'],
  20: ['C', 2.48, 'reserved'],
  19: ['A', 1.56, 'available'],
  18: ['C', 2.22, 'sold'],
  17: ['B', 1.88, 'available'],
  16: ['A', 1.62, 'reserved'],
  15: ['A', 1.94, 'available'],
  14: ['C', 2.1, 'available'],
  13: ['B', 1.79, 'reserved'],
  12: ['A', 1.49, 'available'],
  11: ['B', 1.7, 'available'],
  10: ['A', 1.44, 'sold'],
  9: ['A', 1.4, 'available'],
  8: ['BAY', 1.28, 'available'],
  7: ['BAY', 1.22, 'sold'],
  6: ['BAY', 1.16, 'reserved'],
  5: ['BAY', 1.1, 'available'],
  4: ['BAY', 1.04, 'available'],
  3: ['BAY', 0.98, 'sold'],
};
const PENTHOUSE = ['PH', 4.2, 'reserved'];
const CORNER = ['CORNER', 5.5, 'available'];

const money = (m) => (m >= 1 ? `$${+m.toFixed(2)}M` : `$${Math.round(m * 1000)}K`);

function residence(floor, [planKey, price, status]) {
  const plan = PLANS[planKey];
  const p = money(price);
  const sqftLabel = plan.sqft.toLocaleString('en-US');
  return {
    floor,
    label: String(floor),
    word: 'Floor',
    name: plan.name,
    beds: plan.beds,
    baths: plan.baths,
    sqftLabel,
    meta: `${plan.beds} Bed · ${plan.baths} Bath · ${sqftLabel} SF`,
    price: p,
    status,
    statusLabel: status.toUpperCase(),
    badge: status === 'available' ? `Available · From ${p}` : status === 'reserved' ? `Reserved · ${p}` : 'Sold',
    enterable: true,
  };
}

const amenity = (floor, label, name, meta) => ({
  floor,
  label,
  word: label.includes('–') ? 'Floors' : 'Floor',
  name,
  meta,
  status: 'amenity',
  badge: 'Residents only',
  enterable: false,
});

// Bands from the roof down: Sky Lounge, Corner Penthouse, Penthouse, the typical storeys, podium.
// Floors are numbered from the ground, so the top numbers depend on the photograph.
export function buildStack(meta) {
  const L = meta.lines;
  const typical = L.length - 4;
  const top = 3 + typical; // the Penthouse floor
  const bands = [];
  const add = (y0, y1, info, x = meta.shaft) => bands.push({ floor: info.floor, y0, y1, x0: x[0], x1: x[1], info });
  add(L[0], L[1], amenity(top + 2, String(top + 2), 'Sky Lounge', 'Rooftop pool · Lounge · Bar'));
  add(L[1], L[2], residence(top + 1, CORNER));
  add(L[2], L[3], residence(top, PENTHOUSE));
  for (let i = 0; i < typical; i++) {
    const floor = top - 1 - i;
    add(L[3 + i], L[4 + i], residence(floor, TABLE[floor]));
  }
  const pod = meta.podium;
  add(pod.y0, pod.y1, amenity(1, '1–2', 'Residents’ Amenities', 'Lobby · Spa · Fitness · Bay Club'), [pod.x0, pod.x1]);
  return bands;
}

export const DEFAULT_FLOOR = 19;
