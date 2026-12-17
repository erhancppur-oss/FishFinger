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
    pal: { top: '#3fc6c0', mid: '#13808e', bot: '#0a4257', fog: 'rgba(170,240,235,', sand: ['#d9c79e', '#bfa97b', '#e8dcb8'], glow: '#c9fff6' },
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
];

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
