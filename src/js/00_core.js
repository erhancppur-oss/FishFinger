'use strict';
/* ============================================================
 * Fish Finger - core: canvas, math helpers, save data
 * ============================================================ */
const $ = id => document.getElementById(id);
const cv = $('game');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const resizeHooks = [];

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  resizeHooks.forEach(f => f());
}
window.addEventListener('resize', resize);

const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const angLerp = (a, b, t) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; };
const fmt = n => Math.floor(n).toLocaleString('en-US').replace(/,/g, ' ');

/** Weighted random choice: weights is {key: weight}. */
function weighted(weights) {
  let sum = 0;
  for (const k in weights) sum += weights[k];
  let r = Math.random() * sum;
  for (const k in weights) { r -= weights[k]; if (r <= 0) return k; }
  return Object.keys(weights)[0];
}

/** Offscreen canvas helper. */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

/* ---------------- persistent save ---------------- */
const SAVE_KEY = 'fishfinger_save_v1';
const Save = {
  d: {
    coins: 0, best: 0, totalGamesPlayed: 0, unlocked: 0, level: 0,
    lang: null, mute: false, vib: true, howSeen: false,
    owned: { bait: ['flakes'], water: ['classic'], finger: ['bare'] },
    equip: { bait: 'flakes', water: 'classic', finger: 'bare' },
    bestByLevel: [0, 0, 0, 0, 0, 0, 0, 0], closeCalls: 0,
    streak: 0, bestStreak: 0,
    stars: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    daily: null, partyPlayers: 2, partyRounds: 5, partyLv: 0,
  },
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        for (const k in o) this.d[k] = o[k];
      }
      // older saves had fewer levels / stages
      while (this.d.bestByLevel.length < 8) this.d.bestByLevel.push(0);
      if (!Array.isArray(this.d.stars)) this.d.stars = [];
      while (this.d.stars.length < 12) this.d.stars.push(0);
    } catch (e) { /* first run or private mode */ }
  },
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch (e) { } },
};
Save.load();
