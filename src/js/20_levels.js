/* ============================================================
 * Level config + cosmetic shop data (cosmetics only - no pay-to-win)
 * ============================================================ */

/** Multiplier tiers: seconds of continuous holding (divided by level tempo). */
const MULT_TIERS = [
  { t: 0, m: 1 }, { t: 3, m: 2 }, { t: 7, m: 5 }, { t: 12, m: 10 },
];

const LEVELS = [
  {
    id: 'tank', unlockNeed: 0,
    pal: { top: '#2fd0e0', mid: '#1291b5', bot: '#0a4a70', fog: 'rgba(170,240,235,', sand: ['#d9c79e', '#bfa97b', '#e8dcb8'], glow: '#c9fff6' },
    tempo: 1.0, attackWindow: 1.0,
    shadowGap: [3.2, 6.0], firstShadow: 3.0,
    weights: { ray: 34, dolphin: 26, shark: 40 }, sharkRamp: 5,     // shark weight grows by sharkRamp per held second
    shadowAlpha: 0.42, jelly: false, eel: false, fakes: false, night: false,
    fish: ['guppy', 'tetra', 'guppy', 'platy'], rare: 'angel',
  },
  {
    id: 'reef', unlockNeed: 150,
    pal: { top: '#4fe0e6', mid: '#139fb8', bot: '#0b4d73', fog: 'rgba(180,250,255,', sand: ['#f1e2b8', '#dcc893', '#fff1cc'], glow: '#e8ffff' },
    tempo: 1.1, attackWindow: 0.95,
    shadowGap: [3.0, 5.5], firstShadow: 2.8,
    weights: { ray: 32, dolphin: 26, shark: 42 }, sharkRamp: 5.5,
    shadowAlpha: 0.38, jelly: true, jellyGap: [4.5, 8], eel: false, fakes: false, night: false,
    fish: ['clown', 'tang', 'chromis', 'clown'], rare: 'angel',
  },
  {
    id: 'night', unlockNeed: 300,
    pal: { top: '#0f3a63', mid: '#082546', bot: '#030d1f', fog: 'rgba(120,170,230,', sand: ['#4a5670', '#36405a', '#5c6884'], glow: '#9fd0ff' },
    tempo: 1.15, attackWindow: 0.95,
    shadowGap: [3.0, 5.5], firstShadow: 2.6,
    weights: { ray: 32, dolphin: 24, shark: 44 }, sharkRamp: 6,
    shadowAlpha: 0.2, jelly: false, eel: false, fakes: false, night: true,
    fish: ['lantern', 'tetra', 'lantern', 'hatchet'], rare: 'gold',
  },
  {
    id: 'neon', unlockNeed: 400,
    pal: { top: '#5a2bb8', mid: '#2a1477', bot: '#100634', fog: 'rgba(220,160,255,', sand: ['#3b2a6e', '#2b1d55', '#55408f'], glow: '#ffb3ff' },
    tempo: 1.35, attackWindow: 0.85,
    shadowGap: [2.2, 4.2], firstShadow: 2.2,
    weights: { ray: 28, dolphin: 22, shark: 50 }, sharkRamp: 7,
    shadowAlpha: 0.4, jelly: false, eel: true, eelGap: [5, 9], fakes: true, night: false,
    fish: ['neonfish', 'tetra', 'neonfish', 'guppy'], rare: 'gold',
  },
  {
    // sunken ship: octopus ink clouds hide the shadows, jellies drift through the hull
    id: 'wreck', unlockNeed: 450,
    pal: { top: '#2fa7a0', mid: '#13697a', bot: '#082f45', fog: 'rgba(150,220,200,', sand: ['#b8a37a', '#96825c', '#cdbb92'], glow: '#bfffe8' },
    tempo: 1.2, attackWindow: 0.9,
    shadowGap: [2.8, 5.0], firstShadow: 2.6,
    weights: { ray: 28, dolphin: 24, shark: 48 }, sharkRamp: 6.5,
    shadowAlpha: 0.36, jelly: true, jellyGap: [6, 10], eel: false, fakes: false, night: false,
    ink: true, inkGap: [6, 11],
    fish: ['sergeant', 'tang', 'sergeant', 'chromis'], rare: 'angel',
  },
  {
    // arctic ice: orcas look terrifying but are friends - they scare fish into a frenzy
    id: 'arctic', unlockNeed: 550,
    pal: { top: '#9fe6ff', mid: '#3aa6d6', bot: '#0d4a7a', fog: 'rgba(220,245,255,', sand: ['#c9dde8', '#9fb8c8', '#eef6fb'], glow: '#ffffff' },
    tempo: 1.25, attackWindow: 0.85,
    shadowGap: [2.6, 4.8], firstShadow: 2.4,
    weights: { ray: 16, dolphin: 14, orca: 26, shark: 44 }, sharkRamp: 7,
    shadowAlpha: 0.36, jelly: false, eel: false, fakes: false, night: false,
    fish: ['icefish', 'capelin', 'icefish', 'capelin'], rare: 'gold',
  },
  {
    // the abyss: pitch black, anglerfish lures creep towards your finger
    id: 'abyss', unlockNeed: 650,
    pal: { top: '#123049', mid: '#071a2c', bot: '#01060f', fog: 'rgba(90,140,200,', sand: ['#2e3440', '#20252f', '#3c4352'], glow: '#7fd0ff' },
    tempo: 1.3, attackWindow: 0.85,
    shadowGap: [2.6, 4.6], firstShadow: 2.4,
    weights: { ray: 26, dolphin: 20, shark: 54 }, sharkRamp: 7,
    shadowAlpha: 0.22, jelly: false, eel: false, fakes: false, night: true,
    angler: true, anglerGap: [4.5, 8],
    fish: ['lantern', 'dragonet', 'hatchet', 'lantern'], rare: 'gold',
  },
  {
    // storm: rain on the surface, shadows only readable in lightning flashes - the final test
    id: 'storm', unlockNeed: 800,
    pal: { top: '#4f7f8f', mid: '#24485a', bot: '#0b1d2a', fog: 'rgba(170,200,210,', sand: ['#8a8f8c', '#6c726f', '#a3a8a4'], glow: '#e8f6ff' },
    tempo: 1.45, attackWindow: 0.8,
    shadowGap: [2.0, 3.8], firstShadow: 2.0,
    weights: { ray: 24, dolphin: 18, orca: 10, shark: 48 }, sharkRamp: 8,
    shadowAlpha: 0.13, jelly: true, jellyGap: [7, 11], eel: true, eelGap: [8, 12], fakes: true, night: false,
    storm: true,
    fish: ['sardine', 'sardine', 'capelin', 'sardine'], rare: 'gold',
  },
];

/* ============================================================
 * Challenge stages: one round with special rules on top of a world.
 * score = banked gold; stars at the three thresholds.
 * ============================================================ */
const STAGES = [
  { id: 'blind', base: 2, mods: { shadowAlpha: 0.0 }, stars: [120, 300, 600] },
  { id: 'sharkstorm', base: 0, mods: { weights: { ray: 0, dolphin: 0, shark: 100 }, shadowGap: [1.4, 2.6] }, gold: 2, stars: [150, 400, 800] },
  { id: 'iron', base: 1, mods: { dodge: true, jelly: false }, stars: [300, 800, 1600] },
  { id: 'jellyfield', base: 1, mods: { jellyGap: [1.1, 2.2] }, gold: 1.5, stars: [150, 400, 800] },
  { id: 'turbo', base: 0, mods: { tempo: 1.9, attackWindow: 0.72 }, stars: [200, 500, 1000] },
  { id: 'fakeout', base: 3, mods: { fakeRate: 0.6, eel: false }, stars: [200, 500, 1000] },
  { id: 'powergrid', base: 3, mods: { eelGap: [2.2, 3.6], fakes: false }, stars: [200, 500, 1000] },
  { id: 'goldrush', base: 0, mods: { rich: true }, stars: [300, 800, 1600] },
  { id: 'inkbomb', base: 4, mods: { inkGap: [2.4, 4.2] }, stars: [200, 500, 1000] },
  { id: 'orcaparade', base: 5, mods: { weights: { ray: 4, dolphin: 4, orca: 58, shark: 34 } }, stars: [250, 600, 1200] },
  { id: 'lightsout', base: 6, mods: { anglerGap: [2.4, 4.2], shadowAlpha: 0.12 }, stars: [200, 500, 1000] },
  { id: 'eyestorm', base: 7, mods: { tempo: 1.7, attackWindow: 0.72 }, gold: 1.5, stars: [300, 800, 1600] },
];
const STAR_REWARD = 50;

/* ============================================================
 * Daily tasks: 3 a day, picked from the pool with the date as seed.
 * ============================================================ */
const DAILY_POOL = [
  { id: 'bank', goals: [200, 400, 700], max: true },
  { id: 'close', goals: [1, 2, 3] },
  { id: 'hold', goals: [10, 14, 18], max: true },
  { id: 'x10', goals: [1, 2] },
  { id: 'dolphin', goals: [2, 4] },
  { id: 'rare', goals: [2, 4] },
  { id: 'pearl', goals: [3, 6] },
  { id: 'frenzy', goals: [1, 2] },
  { id: 'win', goals: [4, 7, 10] },
  { id: 'dodge', goals: [3, 5] },
  { id: 'total', goals: [800, 1500, 3000] },
  { id: 'party', goals: [1] },
  { id: 'stage', goals: [1, 2] },
];
const DAILY_REWARD = [60, 110, 160];
const DAILY_BONUS = 200;

/* Fish species palettes: body top, belly, fin, accent; size; value per nibble */
const SPECIES = {
  guppy:    { c: ['#ff8c3a', '#ffe0b0', '#3a7bff', '#ffd23a'], len: 30, val: 1, stripe: 0 },
  tetra:    { c: ['#2c6fff', '#f0f6ff', '#ff3d4f', '#5ff2ff'], len: 26, val: 1, stripe: 1 },
  platy:    { c: ['#ff5a3a', '#ffc9a0', '#ff8c3a', '#222'], len: 30, val: 1, stripe: 0 },
  clown:    { c: ['#ff7a1a', '#ffb070', '#ff7a1a', '#ffffff'], len: 32, val: 1, stripe: 2 },
  tang:     { c: ['#1f5dff', '#4f8bff', '#ffd400', '#0b1d55'], len: 36, val: 1, stripe: 0 },
  chromis:  { c: ['#4fe0a0', '#c9ffe6', '#2fb08a', '#ffffff'], len: 26, val: 1, stripe: 0 },
  lantern:  { c: ['#30405e', '#8aa0c8', '#203050', '#8ff0ff'], len: 30, val: 1, stripe: 3 },
  hatchet:  { c: ['#9fb4cc', '#e8f2ff', '#5f7590', '#bff9ff'], len: 26, val: 1, stripe: 3 },
  neonfish: { c: ['#ff3dd4', '#ffd0f5', '#3dfcff', '#ffffff'], len: 28, val: 1, stripe: 1 },
  angel:    { c: ['#ffd23a', '#fff6c4', '#1f5dff', '#1b1b1b'], len: 40, val: 6, stripe: 4, tall: true },
  gold:     { c: ['#ffcc33', '#fff2b0', '#ff9a1a', '#ffffff'], len: 42, val: 18, stripe: 0, shiny: true },
  sergeant: { c: ['#e6d64a', '#fffbd0', '#9a9a5a', '#222'], len: 32, val: 1, stripe: 4 },
  icefish:  { c: ['#cfe8f5', '#ffffff', '#9fd0e8', '#5fb0d8'], len: 30, val: 1, stripe: 0 },
  capelin:  { c: ['#6f8fa8', '#e8f2fa', '#4f6f88', '#ffffff'], len: 26, val: 1, stripe: 1 },
  sardine:  { c: ['#5a7f9a', '#e8f0f5', '#3f5f78', '#bfe0ff'], len: 26, val: 1, stripe: 1 },
  dragonet: { c: ['#3a2460', '#7a5aa8', '#4a2a78', '#ff5af0'], len: 30, val: 1, stripe: 3 },
};

/* Cosmetics: look only. */
const COSMETICS = {
  bait: [
    { id: 'flakes', price: 0, cols: ['#e8b070', '#c98540', '#ffe0a0'], shape: 'flake' },
    { id: 'gold', price: 400, cols: ['#ffd34d', '#ffb000', '#fff6c4'], shape: 'flake' },
    { id: 'bubbles', price: 700, cols: ['#ff6b6b', '#ffd93d', '#6bff95', '#6bc5ff', '#c56bff'], shape: 'bubble' },
    { id: 'stars', price: 1200, cols: ['#fff6c4', '#bff4ff', '#ffffff'], shape: 'star' },
    { id: 'hearts', price: 1600, cols: ['#ff5a8a', '#ff9ab8', '#ffd0df'], shape: 'heart' },
    { id: 'neon', price: 2500, cols: ['#3dfcff', '#ff3dd4', '#d4ff3d'], shape: 'spark' },
  ],
  water: [
    { id: 'classic', price: 0, tint: null },
    { id: 'tropical', price: 500, tint: 'rgba(40,255,230,0.20)' },
    { id: 'emerald', price: 900, tint: 'rgba(40,200,90,0.24)' },
    { id: 'sunset', price: 1400, tint: 'rgba(255,120,60,0.22)' },
    { id: 'lavender', price: 1800, tint: 'rgba(170,110,255,0.24)' },
    { id: 'arctic', price: 2200, tint: 'rgba(200,240,255,0.30)' },
  ],
  finger: [
    { id: 'bare', price: 0, skin: '#f2c4a0', edge: '#c98d6a', print: '#d7a07c' },
    { id: 'blue', price: 300, skin: '#4f8bff', edge: '#2346a8', print: '#3a6be0' },
    { id: 'yellow', price: 600, skin: '#ffd23a', edge: '#b58a00', print: '#e8b800' },
    { id: 'ring', price: 1000, skin: '#f2c4a0', edge: '#c98d6a', print: '#d7a07c', ring: true },
    { id: 'coral', price: 1300, skin: '#f2c4a0', edge: '#c98d6a', print: '#d7a07c', nail: '#ff5a6a' },
    { id: 'diver', price: 2000, skin: '#26292f', edge: '#0d0f12', print: '#3a3f48', stitch: '#ffb000' },
    { id: 'robot', price: 3000, skin: '#b9c6d2', edge: '#5d6a78', print: '#8a98a8', robot: true },
  ],
};
const cosmetic = (cat, id) => COSMETICS[cat].find(c => c.id === id) || COSMETICS[cat][0];
