// Brand, palette, world layout, camera rail, copy and hotspots — the single place to tune the site.
export const BRAND = 'Norvane';

export const PALETTE = {
  fog: '#f1f3f6',
  clay: '#f1f2f3',      // ground and most structures
  clayHi: '#f8f9fa',    // kerbs, slabs
  clayLo: '#dfe2e6',    // walls in half tone
  line: '#d5d9de',      // lane markings
  red: '#e30613',
  redDeep: '#b80510',
  teal: '#2ed3a2',
  tealDeep: '#22b98d',
  trunk: '#8b5a44',
  card: '#d9a566',      // cardboard
  cardDeep: '#c18f52',
  steel: '#8e939a',
  steelLight: '#c9ccd1',
  roof: '#9a9da3',
  door: '#6c7077',
  doorDeep: '#5d6168',
  dark: '#32353a',      // tyres, chassis
  glass: '#3d434c',
  glassPale: '#dfe7ee',
  warm: '#ffd67d',      // lit windows
  hill: '#c3ead0',
  hillDeep: '#aee2c0',
  rock: '#e6e3e1',
  water: '#a9d6f2',
  person: '#555a61',
};

// World anchors (metres, Y up). The depot hall spans x[-66,0] z[-30,0]; its docks face +Z.
export const SITES = {
  depot: { x: 0, z: 0 },
  mountain: { x: 135, z: -370 },
  port: { x: 40, z: -830 },
  rail: { x: -330, z: -800 },
  hq: { x: -470, z: -400 },
};

/**
 * Camera rail. `u` runs 0..5 (one unit per stop); keys with `stop` are the named states and have zero
 * velocity. az = bearing of the camera around the target (deg, 0 = +X, 90 = +Z), el = elevation,
 * dist = distance, shadow = half-size of the sun's shadow box, fog = [near, far].
 */
export const RAIL = [
  { u: 0, stop: 'road', target: [-11, 2, 12.5], az: 45, el: 25, dist: 96, shadow: 75, fog: [150, 620] },
  { u: 0.5, target: [-14, 4, -8], az: 6, el: 52, dist: 118, shadow: 80, fog: [170, 640] },
  { u: 1, stop: 'warehouse', target: [-19, 3, -15.5], az: -45, el: 24, dist: 76, shadow: 65, fog: [130, 560] },
  { u: 1.55, target: [60, 6, -150], az: -72, el: 42, dist: 330, shadow: 190, fog: [380, 1150] },
  { u: 2, stop: 'mountain', target: [135, 16, -370], az: -90, el: 52, dist: 640, shadow: 290, fog: [640, 1700] },
  { u: 2.55, target: [110, 8, -640], az: -70, el: 44, dist: 520, shadow: 260, fog: [520, 1500] },
  { u: 3, stop: 'port', target: [40, 0, -830], az: -55, el: 36, dist: 400, shadow: 220, fog: [420, 1300] },
  { u: 3.5, target: [-150, 0, -860], az: -100, el: 40, dist: 330, shadow: 190, fog: [230, 620] },
  { u: 4, stop: 'rail', target: [-330, 0, -800], az: -135, el: 30, dist: 210, shadow: 130, fog: [260, 900] },
  { u: 4.5, target: [-430, 4, -610], az: -175, el: 38, dist: 260, shadow: 160, fog: [240, 700] },
  { u: 5, stop: 'hq', target: [-470, 10, -400], az: -215, el: 24, dist: 190, shadow: 130, fog: [260, 980] },
];

export const STATES = ['road', 'warehouse', 'mountain', 'port', 'rail', 'hq', 'truck'];

// Per-state card copy and the tab each state lights up.
export const SCENES = {
  road: {
    tab: 0,
    title: 'Norvane – your forwarding partner for transport & logistics',
    text: 'By road, air, sea or rail: we move your freight across Europe and beyond – with digital tools that keep you in the picture and people who pick up the phone.',
  },
  warehouse: {
    tab: 1,
    title: 'Warehousing that keeps your goods moving',
    text: '48,000 pallet bays, cross-docking and order picking under one roof – every carton scanned on the belt and visible in your portal within seconds.',
  },
  mountain: {
    tab: 2,
    title: 'Over the pass, straight to the gateway',
    text: 'Nightly linehauls link our hubs with seaports and airports. One consignment, one contact, live position all the way – whatever the gradient.',
  },
  port: {
    tab: 2,
    title: 'Air & sea freight without the layovers',
    text: 'Full containers, part loads and air cargo, cleared by our own customs team at the quay and on the apron – and on the road the same day.',
  },
  rail: {
    tab: 3,
    title: 'Rail freight for the long haul',
    text: 'Block trains and combined transport take the distance off the road and the carbon off your balance sheet, with trucking for the first and last mile.',
  },
  hq: {
    tab: 4,
    title: 'One team behind every shipment',
    text: 'From our headquarters 900 colleagues plan, track and solve around the clock – in your language, on your time zone, with a direct line.',
  },
};

export const TABS = [
  { label: 'Road', icon: 'truck', go: 'road' },
  { label: 'Warehouse', icon: 'boxes', go: 'warehouse' },
  { label: 'Air & Sea', icon: 'plane', go: 'port' },
  { label: 'Rail', icon: 'train', go: 'rail' },
  { label: 'Headquarters', icon: 'building', go: 'hq' },
];

// Hotspots: world position + popover copy, shown while their scene is near.
export const HOTSPOTS = [
  { scene: 'road', pos: [-2.2, 8.2, 0.6], title: 'Cross-docking', text: '24 h turnaround, 38 dock doors.' },
  { scene: 'road', pos: [-36, 4.6, 20], title: 'Fleet', text: '1,200 trucks – Euro 6 and battery-electric tractors.' },
  { scene: 'road', pos: [10.5, 5.4, 6.2], title: 'Driver desk', text: 'Open 6 am – 10 pm. Slots bookable online.' },
  { scene: 'warehouse', pos: [-40, 9.8, -9], title: 'High-bay storage', text: '48,000 pallet bays in three temperature zones.' },
  { scene: 'warehouse', pos: [-11, 3.6, -23.5], title: 'Sortation', text: '9,000 cartons per hour, scanned on the belt.' },
  { scene: 'warehouse', pos: [-34, 3.6, -27], title: 'Order picking', text: 'Same-day dispatch for orders before 4 pm.' },
  { scene: 'mountain', pos: [226, 36, -388], title: 'Alpine linehaul', text: 'Nightly departures over three passes.' },
  { scene: 'mountain', pos: [70, 30, -300], title: 'Live tracking', text: 'Position and ETA refreshed every 60 seconds.' },
  { scene: 'mountain', pos: [40, 44, -452], title: 'Driver care', text: 'Rest stops planned into every route.' },
  { scene: 'port', pos: [40, 22, -830], title: 'Sea freight', text: 'FCL and LCL, weekly sailings to 60 ports.' },
  { scene: 'port', pos: [110, 6, -760], title: 'Customs', text: 'In-house clearance, bonded warehouse on site.' },
  { scene: 'port', pos: [-40, 10, -700], title: 'Air cargo', text: 'Next-flight-out for urgent consignments.' },
  { scene: 'rail', pos: [-330, 20, -800], title: 'Terminal crane', text: '40 t lifts, truck to wagon in four minutes.' },
  { scene: 'rail', pos: [-370, 6, -770], title: 'Combined transport', text: '14 block trains a week.' },
  { scene: 'hq', pos: [-470, 44, -400], title: 'Control tower', text: 'Dispatch and customer care, 24/7.' },
  { scene: 'hq', pos: [-440, 6, -372], title: 'Careers', text: '900 colleagues, 60 apprentices a year.' },
];
