/* ============================================================
 * Creatures, all seen from above.
 *  - Fish: small schooling fish that swim to the finger and nibble
 *  - Shadow: big silhouette passing in the deep (ray / dolphin / shark / fake)
 *  - Jelly: drifting jellyfish trap (reef)
 *  - Eel: electric eel trap with a warning line (neon)
 * ============================================================ */

/* ---------------- small fish ---------------- */
function drawFishTop(g, x, y, ang, len, sp, phase, alpha = 1, scared = 0) {
  const c = sp.c;
  g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alpha;
  // spine with a travelling wave: tail swings more than head
  const N = 6, spine = [];
  const amp = len * (0.09 + scared * 0.05);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);                       // 0 = nose, 1 = tail base
    const sx = len * (0.5 - u * 0.82);
    const sy = Math.sin(phase - u * 2.4) * amp * Math.pow(u, 1.6);
    spine.push([sx, sy]);
  }
  const prof = sp.tall ? [0.02, 0.1, 0.11, 0.08, 0.05, 0.03] : [0.02, 0.15, 0.17, 0.13, 0.08, 0.035];
  const L = [], R = [];
  for (let i = 0; i < N; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const w = prof[i] * len;
    L.push([spine[i][0] + nx * w, spine[i][1] + ny * w]); R.push([spine[i][0] - nx * w, spine[i][1] - ny * w]);
  }
  const tb = spine[N - 1], tp = spine[N - 2];
  const tAng = Math.atan2(tb[1] - tp[1], tb[0] - tp[0]);

  // tail fin (fan)
  g.save(); g.translate(tb[0], tb[1]); g.rotate(tAng + Math.sin(phase - 2.6) * 0.35);
  g.fillStyle = hexA(c[2], 0.78);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .2, -len * .2, len * .3, -len * .17); g.quadraticCurveTo(len * .2, 0, len * .3, len * .17); g.quadraticCurveTo(len * .2, len * .2, 0, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .7;
  for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .27, k * len * .06); g.stroke(); }
  g.restore();

  // pectoral fins
  const pf = Math.sin(phase * 1.7) * 0.4;
  g.fillStyle = hexA(c[2], 0.55);
  for (const s of [-1, 1]) {
    g.save(); g.translate(spine[1][0] - len * .04, spine[1][1] + s * prof[1] * len * .9); g.rotate(s * (0.9 + pf));
    g.beginPath(); g.ellipse(-len * .07, 0, len * .1, len * .04, 0, 0, 7); g.fill(); g.restore();
  }

  // body
  const bw = prof[2] * len;
  const grd = g.createLinearGradient(0, -bw, 0, bw);
  grd.addColorStop(0, c[1]); grd.addColorStop(0.32, c[0]); grd.addColorStop(0.5, shade(c[0], -0.22)); grd.addColorStop(0.68, c[0]); grd.addColorStop(1, c[1]);
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(spine[0][0] + len * .03, spine[0][1]);
  for (let i = 1; i < N; i++) g.quadraticCurveTo(L[i - 1][0], L[i - 1][1], (L[i - 1][0] + L[i][0]) / 2, (L[i - 1][1] + L[i][1]) / 2);
  g.lineTo(R[N - 1][0], R[N - 1][1]);
  for (let i = N - 1; i > 0; i--) g.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i - 1][0]) / 2, (R[i][1] + R[i - 1][1]) / 2);
  g.closePath(); g.fill();

  // markings
  if (sp.stripe === 2 || sp.stripe === 4) {          // clownfish bands / angelfish bars
    const bands = sp.stripe === 2 ? [1, 3] : [1, 2, 3];
    for (const i of bands) {
      g.strokeStyle = sp.stripe === 2 ? '#222' : 'rgba(20,20,20,.75)'; g.lineWidth = len * (sp.stripe === 2 ? .1 : .05);
      g.beginPath(); g.moveTo(L[i][0], L[i][1]); g.lineTo(R[i][0], R[i][1]); g.stroke();
      if (sp.stripe === 2) { g.strokeStyle = '#fff'; g.lineWidth = len * .065; g.stroke(); }
    }
  } else if (sp.stripe === 1) {                       // neon line along the back
    g.save(); g.shadowColor = c[3]; g.shadowBlur = 6; g.strokeStyle = c[3]; g.lineWidth = len * .045;
    g.beginPath(); g.moveTo(spine[1][0], spine[1][1]); for (let i = 2; i < N - 1; i++) g.lineTo(spine[i][0], spine[i][1]); g.stroke(); g.restore();
  } else if (sp.stripe === 3) {                       // photophores
    g.save(); g.fillStyle = c[3]; g.shadowColor = c[3]; g.shadowBlur = 8;
    for (let i = 1; i < N - 1; i++) for (const P of [L, R]) { g.beginPath(); g.arc(lerp(spine[i][0], P[i][0], .7), lerp(spine[i][1], P[i][1], .7), len * .025, 0, 7); g.fill(); }
    g.restore();
  }
  if (sp.shiny) {                                     // moving sheen on golden fish
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.35 + 0.25 * Math.sin(phase * .5));
    g.fillStyle = '#fff6c4'; g.beginPath(); g.ellipse(spine[2][0], spine[2][1] - bw * .2, len * .16, bw * .35, 0, 0, 7); g.fill(); g.restore();
  }
  // back highlight
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = len * .03;
  g.beginPath(); g.moveTo(spine[0][0], spine[0][1]); g.lineTo(spine[2][0], spine[2][1]); g.stroke();
  // eyes bulging at the sides of the head
  for (const s of [-1, 1]) {
    const ex = spine[0][0] - len * .08, ey = spine[0][1] + s * len * .085;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, len * .045, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(ex + len * .008, ey + s * len * .01, len * .028, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + len * .015, ey - len * .008, len * .009, 0, 7); g.fill();
  }
  g.restore();
}

class Fish {
  constructor(spKey, x, y, rare = false) {
    this.key = spKey; this.sp = SPECIES[spKey]; this.rare = rare;
    this.x = x; this.y = y;
    this.ang = rand(0, Math.PI * 2); this.speed = rand(30, 50);
    this.len = this.sp.len * rand(1.25, 1.55) * clamp(W / 400, .9, 1.5);
    this.phase = rand(0, 7); this.depth = rand(.55, 1);
    this.state = 'wander'; this.t = 0; this.cool = 0;
    this.wx = rand(W * .1, W * .9); this.wy = rand(H * .15, H * .9);
    this.orbit = rand(0, Math.PI * 2); this.alpha = 0; this.dead = false; this.scared = 0;
  }
  /** Returns true when the fish nibbles this frame. */
  update(dt, g) {
    let tx = this.wx, ty = this.wy, sp = 40, turn = 2.5, nib = false;
    this.alpha = Math.min(1, this.alpha + dt * 2);
    this.scared = Math.max(0, this.scared - dt);
    if (this.state === 'flee') {
      tx = this.x + (this.x - g.fx) * 4; ty = this.y + (this.y - g.fy) * 4; sp = 300; turn = 8; this.scared = 1;
      if (this.x < -60 || this.x > W + 60 || this.y < -60 || this.y > H + 60) this.dead = true;
    } else if (this.state === 'leave') {
      tx = this.lx; ty = this.ly; sp = 90;
      if (this.x < -60 || this.x > W + 60 || this.y < -60 || this.y > H + 60) this.dead = true;
    } else if (g.holding) {
      this.orbit += dt * .6;
      const r = this.state === 'back' ? 60 : 16;
      tx = g.fx + Math.cos(this.orbit) * r; ty = g.fy + Math.sin(this.orbit) * r;
      const d = dist(this.x, this.y, g.fx, g.fy);
      if (this.state === 'nibble') {
        sp = 18; turn = 10; this.t -= dt;
        tx = g.fx; ty = g.fy;
        if (this.t <= 0) { nib = true; this.state = 'back'; this.t = rand(.7, 1.5) / g.tempo; }
      } else if (this.state === 'back') {
        sp = 70; this.t -= dt; if (this.t <= 0) this.state = 'seek';
      } else {
        this.state = 'seek'; sp = (this.rare ? 85 : rand(95, 120)) * g.tempo * g.timeScale; turn = 4;
        if (d < this.len * .55 + 10) { this.state = 'nibble'; this.t = rand(.12, .3); }
      }
      if (g.slow) sp *= .45;
    } else {
      if (this.state !== 'wander') this.state = 'wander';
      if (dist(this.x, this.y, this.wx, this.wy) < 30) { this.wx = rand(W * .08, W * .92); this.wy = rand(H * .12, H * .92); }
    }
    const want = Math.atan2(ty - this.y, tx - this.x);
    this.ang = angLerp(this.ang, want, clamp(turn * dt, 0, 1));
    this.speed = lerp(this.speed, sp, clamp(dt * 3, 0, 1));
    this.x += Math.cos(this.ang) * this.speed * dt;
    this.y += Math.sin(this.ang) * this.speed * dt;
    this.phase += dt * (5 + this.speed * .09);
    return nib;
  }
  drawShadow(g) {
    g.fillStyle = `rgba(0,0,0,${.18 * this.alpha})`;
    g.beginPath(); g.ellipse(this.x + 9 * this.depth, this.y + 13 * this.depth, this.len * .45, this.len * .13, this.ang, 0, 7); g.fill();
  }
  draw(g) { drawFishTop(g, this.x, this.y, this.ang, this.len, this.sp, this.phase, this.alpha, this.scared); }
}

/* ---------------- big silhouettes in the deep ---------------- */
const SIL = {};
const SIL_FRAMES = 10, SIL_SIZE = 360;

/** Draws a silhouette facing +x, total length 1 (scaled by s), animation phase ph. */
function silhouettePath(g, kind, s, ph) {
  g.beginPath();
  if (kind === 'ray') {
    const flap = 0.82 + 0.18 * Math.sin(ph);           // wing tips curl up/down = narrower from above
    g.moveTo(s * .3, 0);
    g.quadraticCurveTo(s * .18, -s * .12, -s * .02, -s * .5 * flap);
    g.quadraticCurveTo(-s * .1, -s * .25, -s * .22, -s * .06);
    g.lineTo(-s * .22, s * .06);
    g.quadraticCurveTo(-s * .1, s * .25, -s * .02, s * .5 * flap);
    g.quadraticCurveTo(s * .18, s * .12, s * .3, 0);
    g.fill();
    // whip tail
    g.lineWidth = s * .018; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * .2, 0);
    g.quadraticCurveTo(-s * .45, Math.sin(ph * .7) * s * .06, -s * .7, Math.sin(ph * .7 + 1) * s * .08); g.stroke();
    return;
  }
  const sw = Math.sin(ph);                              // body undulation
  if (kind === 'shark') {
    // torpedo body + swept-back pointed pectorals + THIN vertical tail (seen edge-on from above)
    g.moveTo(s * .5, 0);
    g.quadraticCurveTo(s * .42, -s * .075, s * .2, -s * .085);
    g.quadraticCurveTo(-s * .1, -s * .07, -s * .32, -s * .02 + sw * s * .03);
    g.lineTo(-s * .32, s * .02 + sw * s * .03);
    g.quadraticCurveTo(-s * .1, s * .07, s * .2, s * .085);
    g.quadraticCurveTo(s * .42, s * .075, s * .5, 0); g.fill();
    for (const k of [-1, 1]) {
      g.beginPath(); g.moveTo(s * .2, k * s * .07); g.lineTo(s * .02, k * s * .27); g.lineTo(s * .06, k * s * .07); g.fill();
    }
    g.lineWidth = s * .03; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * .3, sw * s * .03); g.lineTo(-s * .5, sw * s * .1); g.stroke();   // caudal fin is a sweeping line
    return;
  }
  if (kind === 'orca') {
    // bulky rounded body, blunt head, big paddle flippers, wide flukes
    const fl = 0.85 + 0.15 * Math.sin(ph);
    g.moveTo(s * .5, 0);
    g.quadraticCurveTo(s * .48, -s * .1, s * .3, -s * .13);
    g.quadraticCurveTo(-s * .1, -s * .13, -s * .32, -s * .035);
    g.lineTo(-s * .32, s * .035);
    g.quadraticCurveTo(-s * .1, s * .13, s * .3, s * .13);
    g.quadraticCurveTo(s * .48, s * .1, s * .5, 0); g.fill();
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(s * .2, k * s * .2, s * .1, s * .055, k * .5, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(-s * .3, 0);
    g.quadraticCurveTo(-s * .38, -s * .2 * fl, -s * .5, -s * .23 * fl); g.quadraticCurveTo(-s * .43, 0, -s * .5, s * .23 * fl);
    g.quadraticCurveTo(-s * .38, s * .2 * fl, -s * .3, 0); g.fill();
    return;
  }
  if (kind === 'dolphin') {
    // chubby body, short beak, rounded flippers, WIDE horizontal flukes
    const fl = 0.85 + 0.15 * Math.sin(ph);                // flukes beat up/down
    g.moveTo(s * .5, 0);
    g.lineTo(s * .42, -s * .02);
    g.quadraticCurveTo(s * .34, -s * .1, s * .14, -s * .105);
    g.quadraticCurveTo(-s * .14, -s * .09, -s * .33, -s * .025);
    g.lineTo(-s * .33, s * .025);
    g.quadraticCurveTo(-s * .14, s * .09, s * .14, s * .105);
    g.quadraticCurveTo(s * .34, s * .1, s * .42, s * .02);
    g.closePath(); g.fill();
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(s * .17, k * s * .14, s * .07, s * .03, k * .6, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(-s * .31, 0);
    g.quadraticCurveTo(-s * .38, -s * .16 * fl, -s * .48, -s * .19 * fl); g.quadraticCurveTo(-s * .42, 0, -s * .48, s * .19 * fl);
    g.quadraticCurveTo(-s * .38, s * .16 * fl, -s * .31, 0); g.fill();
  }
}

function buildSilhouettes() {
  const blur = typeof ctx.filter === 'string';
  for (const kind of ['ray', 'dolphin', 'shark', 'orca']) {
    SIL[kind] = [];
    for (let f = 0; f < SIL_FRAMES; f++) {
      const c = makeCanvas(SIL_SIZE, SIL_SIZE), g = c.getContext('2d');
      g.translate(SIL_SIZE / 2, SIL_SIZE / 2);
      if (blur) g.filter = 'blur(9px)';
      else { g.shadowColor = '#000'; g.shadowBlur = 18; }
      g.fillStyle = '#000'; g.strokeStyle = '#000';
      silhouettePath(g, kind, SIL_SIZE * .82, f / SIL_FRAMES * Math.PI * 2);
      SIL[kind].push(c);
    }
  }
}

class Shadow {
  /** kind: ray | dolphin | shark | fake ; passes near (fx, fy). */
  constructor(kind, fx, fy, lv) {
    this.kind = kind; this.draw_kind = kind === 'fake' ? pick(['shark', 'ray', 'dolphin']) : kind;
    const a = rand(0, Math.PI * 2), R = Math.hypot(W, H) * .65;
    const miss = rand(-1, 1) * (kind === 'shark' ? 70 : 130);
    const px = fx + Math.cos(a + Math.PI / 2) * miss, py = fy + Math.sin(a + Math.PI / 2) * miss;
    this.x0 = px - Math.cos(a) * R; this.y0 = py - Math.sin(a) * R;
    this.x1 = px + Math.cos(a) * R; this.y1 = py + Math.sin(a) * R;
    this.x = this.x0; this.y = this.y0; this.ang = a;
    this.dur = kind === 'fake' ? rand(.8, 1.1) : rand(2.8, 3.6) / lv.tempo;
    this.t = 0; this.size = (kind === 'ray' ? rand(230, 290) : kind === 'dolphin' ? rand(250, 300) : kind === 'orca' ? rand(320, 370) : kind === 'fake' ? rand(160, 220) : rand(270, 320)) * Math.min(1.25, Math.max(.8, W / 420));
    this.alpha = lv.shadowAlpha * (kind === 'fake' ? .8 : 1);
    this.ph = rand(0, 7); this.done = false; this.turnAt = rand(.42, .55);  // shark turns at ~half the pass
    this.gifted = false;
  }
  get p() { return this.t / this.dur; }
  update(dt) {
    this.t += dt;
    const p = clamp(this.p, 0, 1);
    this.x = lerp(this.x0, this.x1, p); this.y = lerp(this.y0, this.y1, p);
    this.ph += dt * (this.kind === 'ray' ? 2.6 : 4.5);
    if (this.t >= this.dur) this.done = true;
  }
  fade() { const p = this.p; return clamp(Math.min(p / .18, (1 - p) / .18), 0, 1); }
  draw(g, boost = 1) { drawSil(g, this.draw_kind, this.x, this.y, this.ang, this.size, this.ph, Math.min(.85, this.alpha * boost) * this.fade()); }
}

function drawSil(g, kind, x, y, ang, size, ph, alpha) {
  if (alpha <= 0.005) return;
  const frames = SIL[kind];
  const f = Math.floor(((ph / (Math.PI * 2)) % 1 + 1) % 1 * SIL_FRAMES);
  const sc = size / (SIL_SIZE * .82);
  g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(ang); g.scale(sc, sc);
  g.drawImage(frames[f], -SIL_SIZE / 2, -SIL_SIZE / 2);
  g.restore();
}

/* ---------------- the shark (attack) ---------------- */
/**
 * Detailed top-down shark: counter-shaded body, dorsal fin, gills, eyes.
 * open = 0..1 jaw opening (head lifts, showing the dark mouth and white teeth - no gore).
 */
function drawShark(g, x, y, ang, len, ph, open, alpha) {
  g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alpha;
  const s = len, sw = Math.sin(ph) * .035;
  // soft shadow on the floor
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(-s * .02 + 18, 26, s * .52, s * .12, 0, 0, 7); g.fill();
  // pectoral fins
  for (const k of [-1, 1]) {
    const gr = g.createLinearGradient(s * .2, 0, s * .0, k * s * .28);
    gr.addColorStop(0, '#5f7787'); gr.addColorStop(1, '#3c5262');
    g.fillStyle = gr; g.beginPath(); g.moveTo(s * .22, k * s * .06); g.quadraticCurveTo(s * .1, k * s * .2, s * .0, k * s * .29); g.quadraticCurveTo(s * .07, k * s * .14, s * .05, k * s * .06); g.fill();
  }
  // tail
  g.strokeStyle = '#3f5666'; g.lineCap = 'round'; g.lineWidth = s * .035;
  g.beginPath(); g.moveTo(-s * .3, sw * s); g.quadraticCurveTo(-s * .42, sw * s * 2.2, -s * .54, sw * s * 3.6); g.stroke();
  // body
  const bw = s * .09;
  const gr = g.createLinearGradient(0, -bw, 0, bw);
  gr.addColorStop(0, '#c9d4dc'); gr.addColorStop(.2, '#6f8797'); gr.addColorStop(.5, '#4a6272'); gr.addColorStop(.8, '#6f8797'); gr.addColorStop(1, '#c9d4dc');
  g.fillStyle = gr;
  const headW = bw * (1 + open * .35);
  g.beginPath(); g.moveTo(s * .5 + open * s * .02, 0);
  g.quadraticCurveTo(s * .45, -headW, s * .22, -bw);
  g.quadraticCurveTo(-s * .08, -bw * .85, -s * .31, sw * s - bw * .2);
  g.lineTo(-s * .31, sw * s + bw * .2);
  g.quadraticCurveTo(-s * .08, bw * .85, s * .22, bw);
  g.quadraticCurveTo(s * .45, headW, s * .5 + open * s * .02, 0); g.fill();
  // dorsal fin from above: a dark narrow blade on the back
  g.fillStyle = '#2f4351';
  g.beginPath(); g.moveTo(s * .12, 0); g.quadraticCurveTo(s * .02, -s * .012, -s * .1, sw * s * .5); g.quadraticCurveTo(s * .02, s * .012, s * .12, 0); g.fill();
  // gill slits
  g.strokeStyle = 'rgba(30,45,55,.6)'; g.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(s * (.31 - i * .025), k * bw * .55); g.lineTo(s * (.3 - i * .025), k * bw * .95); g.stroke(); }
  // eyes
  for (const k of [-1, 1]) {
    g.fillStyle = '#0b1218'; g.beginPath(); g.ellipse(s * .4, k * bw * .72, s * .014, s * .01, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(s * .403, k * bw * .72 - 1, 1.2, 0, 7); g.fill();
  }
  // open jaw: head rises, mouth seen from the front-top (dark, with white teeth)
  if (open > 0.02) {
    // crescent gape across the snout: dark inside, rows of white teeth on both jaws
    const mx = s * .4, mw = headW * .92, mh = s * .045 * open;
    g.fillStyle = '#16212b';
    g.beginPath(); g.moveTo(mx, -mw); g.quadraticCurveTo(mx + mh * 2.2, 0, mx, mw); g.quadraticCurveTo(mx + mh * .4, 0, mx, -mw); g.fill();
    g.fillStyle = '#f4f7f8';
    const n = 8;
    for (let i = 1; i < n; i++) {
      const u = i / n, y = lerp(-mw, mw, u), bulge = 1 - Math.pow(2 * u - 1, 2);
      const xo = mx + mh * 2.2 * bulge * .5, xi = mx + mh * .4 * bulge * .5;
      g.beginPath(); g.moveTo(xo, y - 3); g.lineTo(xo - mh * .5, y); g.lineTo(xo, y + 3); g.fill();
      g.beginPath(); g.moveTo(xi, y - 3); g.lineTo(xi + mh * .5, y); g.lineTo(xi, y + 3); g.fill();
    }
  }
  // wet highlight
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(s * .44, -bw * .3); g.quadraticCurveTo(s * .25, -bw * .55, s * .02, -bw * .45); g.stroke();
  g.restore();
}

/* ---------------- jellyfish ---------------- */
class Jelly {
  constructor() {
    const fromLeft = Math.random() < .5;
    this.x = fromLeft ? -50 : W + 50; this.y = rand(H * .25, H * .85);
    this.vx = (fromLeft ? 1 : -1) * rand(22, 34); this.vy = rand(-10, 10);
    this.r = rand(24, 32); this.ph = rand(0, 7); this.done = false; this.hitCool = 0;
    this.col = pick(['#ff9ad1', '#c9a0ff', '#9adfff']);
  }
  update(dt) {
    this.ph += dt * 2.4;
    const pulse = Math.max(0, Math.sin(this.ph));
    this.x += this.vx * dt * (0.5 + pulse); this.y += this.vy * dt;
    this.hitCool = Math.max(0, this.hitCool - dt);
    if (this.x < -80 || this.x > W + 80) this.done = true;
  }
  hits(px, py) { return this.hitCool <= 0 && dist(px, py, this.x, this.y) < this.r * 1.25 + 8; }
  draw(g, t) {
    const pr = this.r * (0.92 + 0.1 * Math.sin(this.ph));
    const back = Math.atan2(-this.vy, -this.vx);
    // trailing tentacles
    g.save(); g.strokeStyle = hexA(this.col, .45); g.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const a = back + (i - 3.5) * .12;
      g.beginPath(); g.moveTo(this.x + Math.cos(a) * pr * .6, this.y + Math.sin(a) * pr * .6);
      for (let k = 1; k <= 6; k++) {
        const d = pr * .6 + k * pr * .28;
        g.lineTo(this.x + Math.cos(a) * d + Math.sin(this.ph * 1.3 + k + i) * 4, this.y + Math.sin(a) * d + Math.cos(this.ph + k) * 4);
      }
      g.stroke();
    }
    // bell
    g.shadowColor = this.col; g.shadowBlur = 16;
    const gr = g.createRadialGradient(this.x - pr * .2, this.y - pr * .2, 2, this.x, this.y, pr);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.6, hexA(this.col, .35)); gr.addColorStop(1, hexA(this.col, .6));
    g.fillStyle = gr; g.beginPath(); g.arc(this.x, this.y, pr, 0, 7); g.fill();
    g.shadowBlur = 0;
    // four gonad rings (moon-jelly clover)
    g.strokeStyle = hexA(this.col, .9); g.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + this.ph * .1; g.beginPath(); g.arc(this.x + Math.cos(a) * pr * .32, this.y + Math.sin(a) * pr * .32, pr * .2, 0, 7); g.stroke(); }
    // frilly rim
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, rr = pr * (1 + .04 * Math.sin(i * 3 + this.ph * 3)); g.lineTo(this.x + Math.cos(a) * rr, this.y + Math.sin(a) * rr); }
    g.stroke(); g.restore();
  }
}

/* ---------------- electric eel ---------------- */
class Eel {
  constructor(fx, fy) {
    // the line passes close to the finger so the player has to move
    const a = rand(-0.5, 0.5) + (Math.random() < .5 ? 0 : Math.PI);
    const off = rand(-30, 30);
    this.cx = fx - Math.sin(a) * off; this.cy = fy + Math.cos(a) * off;
    this.ang = a; this.warn = 1.25; this.t = 0; this.len = 220; this.speed = 480;
    this.R = Math.hypot(W, H) * .65; this.s = -this.R * .72; this.done = false; this.hit = false;
    this.segs = [];
  }
  update(dt) {
    this.t += dt;
    if (this.t > this.warn) this.s += this.speed * dt;
    if (this.s > this.R + this.len) this.done = true;
    this.segs = [];
    if (this.t > this.warn) {
      const ca = Math.cos(this.ang), sa = Math.sin(this.ang);
      for (let i = 0; i < 16; i++) {
        const d = this.s - i * this.len / 15;
        const w = Math.sin(this.t * 14 - i * .7) * 10 * (i / 15 + .3);
        this.segs.push([this.cx + ca * d - sa * w, this.cy + sa * d + ca * w]);
      }
    }
  }
  hits(px, py) { if (this.hit) return false; for (const s of this.segs) if (dist(px, py, s[0], s[1]) < 24) return true; return false; }
  draw(g, t) {
    const ca = Math.cos(this.ang), sa = Math.sin(this.ang);
    if (this.s < this.R * .15) {   // dotted crackling warning line
      const a = .35 + .35 * Math.sin(this.t * 22);
      g.save(); g.setLineDash([10, 12]); g.lineDashOffset = -this.t * 80;
      g.strokeStyle = `rgba(230,255,90,${a})`; g.lineWidth = 3; g.shadowColor = '#e6ff5a'; g.shadowBlur = 12;
      g.beginPath(); g.moveTo(this.cx - ca * this.R, this.cy - sa * this.R); g.lineTo(this.cx + ca * this.R, this.cy + sa * this.R); g.stroke(); g.restore();
    }
    if (!this.segs.length) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = '#d4ff3d'; g.shadowBlur = 20;
    for (const [w, col] of [[20, '#2c3a1a'], [14, '#5f7a2a'], [5, '#e9ff7a']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      this.segs.forEach((s, i) => i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1])); g.stroke();
    }
    // electric arcs
    g.strokeStyle = '#bff9ff'; g.lineWidth = 1.5; g.shadowColor = '#7ff3ff';
    for (let k = 0; k < 4; k++) {
      const s = this.segs[Math.floor(rand(0, this.segs.length))];
      g.beginPath(); g.moveTo(s[0], s[1]);
      let x = s[0], y = s[1];
      for (let j = 0; j < 4; j++) { x += rand(-14, 14); y += rand(-14, 14); g.lineTo(x, y); }
      g.stroke();
    }
    const h = this.segs[0];
    g.shadowBlur = 0; g.fillStyle = '#111';
    g.beginPath(); g.arc(h[0] - sa * 5, h[1] + ca * 5, 2.2, 0, 7); g.arc(h[0] + sa * 5, h[1] - ca * 5, 2.2, 0, 7); g.fill();
    g.restore();
  }
}

/* ---------------- octopus ink cloud (wreck) ---------------- */
class Ink {
  constructor() {
    this.x = rand(W * .15, W * .85); this.y = rand(H * .22, H * .78);
    this.t = 0; this.life = rand(3.4, 4.4); this.R = Math.max(W, H) * rand(.36, .48); this.done = false;
    this.blobs = Array.from({ length: 10 }, () => ({ a: rand(0, 7), d: rand(0, .55), r: rand(.32, .58), ph: rand(0, 7) }));
  }
  update(dt) { this.t += dt; if (this.t > this.life) this.done = true; }
  draw(g, t) {
    const k = this.t / this.life, grow = easeOut(clamp(this.t / .7, 0, 1)), a = k < .7 ? 1 : (1 - k) / .3;
    g.save();
    for (const b of this.blobs) {
      const x = this.x + Math.cos(b.a + t * .15) * b.d * this.R * grow, y = this.y + Math.sin(b.a + t * .15) * b.d * this.R * grow;
      const r = b.r * this.R * grow * (1 + .06 * Math.sin(t * 1.7 + b.ph));
      const gr = g.createRadialGradient(x, y, r * .1, x, y, r);
      gr.addColorStop(0, `rgba(14,8,24,${.94 * a})`); gr.addColorStop(.6, `rgba(20,12,34,${.7 * a})`); gr.addColorStop(1, 'rgba(20,12,34,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.restore();
  }
}

/* ---------------- anglerfish (abyss): its lure creeps towards the finger ---------------- */
class Angler {
  constructor(fx, fy) {
    const a = rand(0, Math.PI * 2), R = Math.hypot(W, H) * .55;
    this.x = W / 2 + Math.cos(a) * R; this.y = H / 2 + Math.sin(a) * R;
    this.ang = Math.atan2(fy - this.y, fx - this.x);
    this.len = 120 * clamp(W / 420, .85, 1.3); this.t = 0; this.life = rand(8, 10);
    this.mode = 'hunt'; this.mt = 0; this.alpha = 1; this.open = 0; this.done = false; this.ph = rand(0, 7);
  }
  get lx() { return this.x + Math.cos(this.ang) * this.len * .78 + Math.cos(this.ang + 1.57) * Math.sin(this.ph * .8) * 6; }
  get ly() { return this.y + Math.sin(this.ang) * this.len * .78 + Math.sin(this.ang + 1.57) * Math.sin(this.ph * .8) * 6; }
  update(dt, fx, fy, holding) {
    this.t += dt; this.ph += dt * 3;
    if (this.mode === 'hunt') {
      const want = holding ? Math.atan2(fy - this.ly, fx - this.lx) : this.ang + Math.sin(this.t) * .3;
      this.ang = angLerp(this.ang, want, clamp(dt * 1.3, 0, 1));
      const sp = 34 + this.t * 3.5;
      this.x += Math.cos(this.ang) * sp * dt; this.y += Math.sin(this.ang) * sp * dt;
      if (this.t > this.life) { this.mode = 'leave'; this.mt = 0; }
    } else if (this.mode === 'snap') {
      this.mt += dt; this.open = this.mt < .12 ? this.mt / .12 : Math.max(0, 1 - (this.mt - .12) * 4);
      if (this.mt > .45) { this.mode = 'leave'; this.mt = 0; }
    } else {
      this.mt += dt; this.ang += dt * 1.4;
      this.x += Math.cos(this.ang) * 110 * dt; this.y += Math.sin(this.ang) * 110 * dt;
      this.alpha = Math.max(0, 1 - this.mt / 1.4); if (this.alpha <= 0) this.done = true;
    }
  }
  hits(fx, fy) { return this.mode === 'hunt' && dist(fx, fy, this.lx, this.ly) < 28; }
  snap() { this.mode = 'snap'; this.mt = 0; }
  draw(g, t) {
    const s = this.len;
    g.save(); g.globalAlpha = this.alpha;
    g.translate(this.x, this.y); g.rotate(this.ang);
    // body: dark, rimmed by faint blue light
    const gr = g.createRadialGradient(-s * .05, 0, 2, 0, 0, s * .45);
    gr.addColorStop(0, '#2a3446'); gr.addColorStop(1, '#0a0f18');
    g.fillStyle = gr; g.strokeStyle = 'rgba(120,200,255,.35)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, 0, s * .4, s * .3 * (1 + this.open * .15), 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-s * .36, 0); g.lineTo(-s * .62, -s * .16 + Math.sin(this.ph) * 4); g.lineTo(-s * .62, s * .16 + Math.sin(this.ph) * 4); g.closePath(); g.fill(); g.stroke();
    // wide mouth with needle teeth (white, no gore)
    const mw = s * .26, mo = s * .05 + this.open * s * .1;
    g.fillStyle = '#05070c'; g.beginPath(); g.ellipse(s * .33, 0, mo, mw, 0, 0, 7); g.fill();
    g.fillStyle = '#e8f2f6';
    for (let i = -3; i <= 3; i++) { const y = i * mw / 3.6; g.beginPath(); g.moveTo(s * .33 + mo * .9, y - 2.5); g.lineTo(s * .33 + mo * .2, y); g.lineTo(s * .33 + mo * .9, y + 2.5); g.fill(); }
    // eyes
    g.fillStyle = '#cfe8ff'; for (const k of [-1, 1]) { g.beginPath(); g.arc(s * .18, k * s * .14, 3, 0, 7); g.fill(); }
    g.restore();
    // stalk + glowing lure (world coordinates)
    const bx = this.x + Math.cos(this.ang) * s * .2, by = this.y + Math.sin(this.ang) * s * .2;
    g.save(); g.globalAlpha = this.alpha;
    g.strokeStyle = 'rgba(160,210,255,.45)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(this.ang - .9) * s * .5, by + Math.sin(this.ang - .9) * s * .5, this.lx, this.ly); g.stroke();
    const pul = .75 + .25 * Math.sin(t * 5 + this.ph);
    const lg = g.createRadialGradient(this.lx, this.ly, 1, this.lx, this.ly, 34 * pul);
    lg.addColorStop(0, 'rgba(240,255,255,1)'); lg.addColorStop(.25, 'rgba(120,255,230,.85)'); lg.addColorStop(1, 'rgba(60,200,255,0)');
    g.fillStyle = lg; g.beginPath(); g.arc(this.lx, this.ly, 34 * pul, 0, 7); g.fill();
    g.restore();
  }
}

/* ---------------- pearl oyster: slide the finger onto it for bonus gold ---------------- */
class Pearl {
  constructor(fx, fy) {
    const a = rand(0, Math.PI * 2), d = rand(95, 160);
    this.x = clamp(fx + Math.cos(a) * d, 40, W - 40); this.y = clamp(fy + Math.sin(a) * d, H * .16, H - 60);
    this.t = 0; this.life = 4.6; this.done = false; this.rot = rand(-.6, .6);
  }
  update(dt) { this.t += dt; if (this.t > this.life) this.done = true; }
  hits(fx, fy) { return dist(fx, fy, this.x, this.y) < 38; }
  draw(g, t) {
    const pop = easeOut(clamp(this.t / .35, 0, 1)), left = this.life - this.t;
    if (left < 1.2 && Math.sin(t * 22) < 0) return;              // blinks before it closes
    g.save(); g.translate(this.x, this.y); g.rotate(this.rot); g.scale(pop, pop);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 6, 24, 18, 0, 0, 7); g.fill();
    const shell = (dy, flip) => {
      const gr = g.createLinearGradient(0, -20, 0, 20); gr.addColorStop(0, '#d9c3e8'); gr.addColorStop(1, '#7a6290');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, dy, 23, 13, 0, flip ? 0 : Math.PI, flip ? Math.PI : 0); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, dy); g.lineTo(i * 9, dy + (flip ? 12 : -12)); g.stroke(); }
    };
    shell(-3, false); shell(3, true);
    g.fillStyle = '#f4e8f8'; g.beginPath(); g.ellipse(0, 0, 18, 5, 0, 0, 7); g.fill();
    const pg = g.createRadialGradient(-3, -3, 1, 0, 0, 9); pg.addColorStop(0, '#ffffff'); pg.addColorStop(.6, '#f2f0ff'); pg.addColorStop(1, '#b9b0d8');
    g.fillStyle = pg; g.beginPath(); g.arc(0, 0, 8.5, 0, 7); g.fill();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 + .5 * Math.sin(t * 6);
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const an = i / 8 * 7 + t, r = i % 2 ? 3 : 15; g.lineTo(Math.cos(an) * r, Math.sin(an) * r - 4); } g.fill();
    g.restore();
  }
}
