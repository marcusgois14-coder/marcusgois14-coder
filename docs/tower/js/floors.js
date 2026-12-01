// Tower geometry constants shared by the 3D model, picking and the UI, plus the sales data per floor.

export const T = {
  STOREY: 3.3,
  LOBBY_Y: 1.2, // top of the quay the tower stands on
  LOBBY_TOP: 10.5,
  POD_TOP: 17.1,
  FIRST_RES: 3,
  LAST_RES: 31,
  CROWN_FLOOR: 32,
  RES_TOP: 17.1 + 29 * 3.3, // 112.8
  CROWN_TOP: 122.9,
  ROOF_TOP: 123.5,
  SLAB_W: 52,
  BODY_W: 44,
  CROWN_W: 46,
  POD_W: 60,
  DEPTH: 24,
  BALC: 2.6,
  FLOORS: 32,
};

// Vertical extent and half-width of a storey, used for picking and for the highlight band.
export function floorSpan(f) {
  if (f === 1) return { y0: T.LOBBY_Y, y1: T.LOBBY_TOP, halfW: T.POD_W / 2 };
  if (f === 2) return { y0: T.LOBBY_TOP, y1: T.POD_TOP, halfW: T.POD_W / 2 };
  if (f >= T.CROWN_FLOOR) return { y0: T.RES_TOP, y1: T.ROOF_TOP, halfW: T.SLAB_W / 2 + 1 };
  const y0 = T.POD_TOP + (f - T.FIRST_RES) * T.STOREY;
  return { y0, y1: y0 + T.STOREY, halfW: T.SLAB_W / 2 };
}

// Storey under a point of the front elevation (x across, y up), or 0 when outside the tower.
export function floorAt(x, y) {
  if (y < T.LOBBY_Y || y > T.ROOF_TOP) return 0;
  let f;
  if (y < T.LOBBY_TOP) f = 1;
  else if (y < T.POD_TOP) f = 2;
  else if (y >= T.RES_TOP) f = T.CROWN_FLOOR;
  else f = T.FIRST_RES + Math.floor((y - T.POD_TOP) / T.STOREY);
  return Math.abs(x) <= floorSpan(f).halfW + 0.6 ? f : 0;
}

const PLANS = {
  A: { name: 'Residence A', beds: 2, baths: 2, sqft: 1450 },
  B: { name: 'Residence B', beds: 2, baths: 2.5, sqft: 1720 },
  C: { name: 'Residence C', beds: 3, baths: 3, sqft: 2050 },
  BAY: { name: 'Bay Residence', beds: 1, baths: 1.5, sqft: 980 },
  SKY: { name: 'Sky Residence', beds: 3, baths: 3, sqft: 2480 },
  CORNER: { name: 'Corner Penthouse', beds: 3, baths: 3.5, sqft: 3200 },
  GRAND: { name: 'Grand Penthouse', beds: 4, baths: 4.5, sqft: 4850 },
};

// floor -> [plan, price in $M, status]
const TABLE = {
  32: ['GRAND', 8.9, 'available'],
  31: ['CORNER', 5.5, 'available'],
  30: ['SKY', 3.45, 'reserved'],
  29: ['SKY', 3.2, 'available'],
  28: ['C', 2.6, 'available'],
  27: ['B', 2.18, 'sold'],
  26: ['A', 1.98, 'available'],
  25: ['C', 2.48, 'available'],
  24: ['A', 1.85, 'available'],
  23: ['B', 2.05, 'reserved'],
  22: ['C', 2.36, 'available'],
  21: ['A', 1.72, 'available'],
  20: ['B', 1.96, 'available'],
  19: ['A', 1.56, 'available'],
  18: ['C', 2.22, 'sold'],
  17: ['B', 1.88, 'available'],
  16: ['A', 1.62, 'available'],
  15: ['A', 1.94, 'available'],
  14: ['C', 2.1, 'available'],
  13: ['B', 1.79, 'reserved'],
  12: ['A', 1.49, 'available'],
  11: ['B', 1.7, 'available'],
  10: ['A', 1.44, 'sold'],
  9: ['A', 1.4, 'available'],
  8: ['BAY', 1.28, 'available'],
  7: ['BAY', 1.22, 'available'],
  6: ['BAY', 1.16, 'reserved'],
  5: ['BAY', 1.1, 'available'],
  4: ['BAY', 1.04, 'available'],
  3: ['BAY', 0.98, 'sold'],
};

const AMENITIES = {
  2: { name: 'Amenity Deck', meta: 'Pool Terrace · Spa · Fitness Studio' },
  1: { name: 'The Bay Club', meta: 'Lobby · Lounge · Waterfront Café' },
};

const money = (m) => (m >= 1 ? `$${+m.toFixed(2)}M` : `$${Math.round(m * 1000)}K`);
const bathsLabel = (b) => `${b} Bath`;

export function floorInfo(f) {
  if (AMENITIES[f]) {
    const a = AMENITIES[f];
    return {
      floor: f,
      name: a.name,
      meta: a.meta,
      status: 'amenity',
      badge: 'RESIDENTS’ AMENITIES',
      enterable: false,
    };
  }
  const row = TABLE[f];
  if (!row) return null;
  const plan = PLANS[row[0]];
  const price = money(row[1]);
  const status = row[2];
  const badge =
    status === 'available' ? `AVAILABLE · FROM ${price}` : status === 'reserved' ? `RESERVED · ${price}` : 'SOLD';
  return {
    floor: f,
    name: plan.name,
    beds: plan.beds,
    baths: plan.baths,
    sqft: plan.sqft,
    sqftLabel: plan.sqft.toLocaleString('en-US'),
    meta: `${plan.beds} Bed · ${bathsLabel(plan.baths)} · ${plan.sqft.toLocaleString('en-US')} SF`,
    price,
    status,
    statusLabel: status.toUpperCase(),
    badge,
    enterable: true,
  };
}

export const DEFAULT_FLOOR = 19;
