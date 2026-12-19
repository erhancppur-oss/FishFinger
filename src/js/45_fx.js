/* ============================================================
 * Visual effects + Haptics + FeedbackManager
 * ============================================================ */
const FX = {
  ripples: [], parts: [], texts: [], cracks: null,
  darken: 0, darkenTo: 0,       // shadow passing: screen dims
  red: 0, redTo: 0,             // attack: red edge glow
  murk: 0, murkTo: 0,           // attack: water turns turbid
  gold: 0, goldTo: 0,           // feeding frenzy: golden edge glow
  flash: 0, flashCol: '255,255,255',
  shake: 0,

  ripple(x, y, max = 120, w = 3, life = 1.1, col = '255,255,255') { this.ripples.push({ x, y, r: 4, max, w, life, t: 0, col }); },

  /** Particle kinds: bubble, sparkle, flake, star, heart, spark, foam, coin, silt */
  burst(x, y, n, kind, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = opt.ang != null ? opt.ang + rand(-opt.spread, opt.spread) : rand(0, Math.PI * 2);
      const sp = rand(opt.smin || 20, opt.smax || 90);
      this.parts.push({
        kind, x: x + rand(-(opt.jit || 0), opt.jit || 0), y: y + rand(-(opt.jit || 0), opt.jit || 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: rand(opt.lmin || .5, opt.lmax || 1.1),
        r: rand(opt.rmin || 2, opt.rmax || 5), col: opt.cols ? pick(opt.cols) : '#fff', rot: rand(0, 7), vr: rand(-4, 4),
        drag: opt.drag == null ? 2 : opt.drag, rise: opt.rise || 0, tx: opt.tx, ty: opt.ty,
      });
    }
  },

  text(x, y, s, col = '#ffd34d', size = 24, life = 1.1) { this.texts.push({ x, y, s, col, size, t: 0, life }); },

  /** Glass crack pattern from the bite point. */
  crack(x, y) {
    const lines = [];
    const n = randi(9, 13);
    for (let i = 0; i < n; i++) {
      let a = i / n * Math.PI * 2 + rand(-.2, .2), px = x, py = y;
      const pts = [[px, py]], L = rand(.5, 1) * Math.max(W, H) * .6;
      let len = 0;
      while (len < L) { const st = rand(18, 42); a += rand(-.35, .35); px += Math.cos(a) * st; py += Math.sin(a) * st; len += st; pts.push([px, py]); if (Math.random() < .14) lines.push(branch(px, py, a + rand(-1, 1) * .9, L * .25)); }
      lines.push(pts);
    }
    function branch(bx, by, a, L) { const pts = [[bx, by]]; let l = 0; while (l < L) { const st = rand(12, 26); a += rand(-.4, .4); bx += Math.cos(a) * st; by += Math.sin(a) * st; l += st; pts.push([bx, by]); } return pts; }
    // concentric shatter rings
    const rings = [];
    for (let k = 1; k <= 3; k++) {
      const r = k * rand(26, 40), pts = [];
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; pts.push([x + Math.cos(a) * r * rand(.85, 1.15), y + Math.sin(a) * r * rand(.85, 1.15)]); }
      rings.push(pts);
    }
    this.cracks = { x, y, lines, rings, t: 0 };
  },

  reset() { this.ripples = []; this.parts = []; this.texts = []; this.cracks = null; this.gold = this.goldTo = this.darken = this.darkenTo = this.red = this.redTo = this.murk = this.murkTo = this.flash = this.shake = 0; },

  update(dt) {
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter(r => r.t < r.life);
    for (const p of this.parts) {
      p.t += dt;
      if (p.tx != null && p.t > p.life * .35) {          // homing (coins flying to the bank)
        const k = clamp((p.t - p.life * .35) / (p.life * .65), 0, 1);
        p.x = lerp(p.x, p.tx, k * .25); p.y = lerp(p.y, p.ty, k * .25);
      } else {
        p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt);
        p.vy -= p.rise * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter(p => p.t < p.life);
    for (const t of this.texts) t.t += dt;
    this.texts = this.texts.filter(t => t.t < t.life);
    const ap = (v, to, k) => v + (to - v) * clamp(k * dt, 0, 1);
    this.darken = ap(this.darken, this.darkenTo, 2.5);
    this.red = ap(this.red, this.redTo, 8);
    this.murk = ap(this.murk, this.murkTo, 3);
    this.gold = ap(this.gold, this.goldTo, 4);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.cracks) this.cracks.t += dt;
  },

  /** Water-surface layer: ripples with a refraction-like double ring + light glint. */
  drawRipples(g) {
    for (const r of this.ripples) {
      const k = r.t / r.life, rad = r.r + (r.max - r.r) * easeOut(k), a = (1 - k);
      g.lineWidth = r.w * (1 - k * .6);
      g.strokeStyle = `rgba(${r.col},${.55 * a})`; g.beginPath(); g.arc(r.x, r.y, rad, 0, 7); g.stroke();
      g.strokeStyle = `rgba(0,30,50,${.22 * a})`; g.beginPath(); g.arc(r.x + 1.5, r.y + 2, rad + r.w * 1.4, 0, 7); g.stroke();
      g.strokeStyle = `rgba(140,255,255,${.25 * a})`; g.lineWidth = 1; g.beginPath(); g.arc(r.x - 1, r.y - 1, Math.max(.5, rad - r.w * 1.2), 0, 7); g.stroke();
    }
  },

  drawParts(g) {
    for (const p of this.parts) {
      const k = p.t / p.life, a = 1 - k * k;
      g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.rot);
      switch (p.kind) {
        case 'bubble': {
          const r = p.r * (1 + k * .3);
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.2; g.fillStyle = p.col === '#fff' ? 'rgba(200,250,255,.18)' : hexA(p.col, .35);
          g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(-r * .35, -r * .35, r * .25, 0, 7); g.fill(); break;
        }
        case 'foam': g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(0, 0, p.r * (1 + k), 0, 7); g.fill(); break;
        case 'flake': g.fillStyle = p.col; g.beginPath(); g.moveTo(-p.r, -p.r * .4); g.lineTo(p.r * .8, -p.r * .6); g.lineTo(p.r, p.r * .5); g.lineTo(-p.r * .6, p.r * .6); g.fill(); break;
        case 'sparkle': case 'star': {
          g.fillStyle = p.col; g.globalCompositeOperation = 'lighter';
          const r = p.r * (p.kind === 'star' ? 1.4 : 1);
          g.beginPath(); for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2, rr = i % 2 ? r * .3 : r; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.fill(); break;
        }
        case 'heart': g.fillStyle = p.col; g.beginPath(); g.moveTo(0, p.r); g.bezierCurveTo(-p.r * 1.6, -p.r * .2, -p.r * .6, -p.r * 1.3, 0, -p.r * .4); g.bezierCurveTo(p.r * .6, -p.r * 1.3, p.r * 1.6, -p.r * .2, 0, p.r); g.fill(); break;
        case 'spark': g.strokeStyle = p.col; g.lineWidth = 2; g.shadowColor = p.col; g.shadowBlur = 8; g.beginPath(); g.moveTo(-p.r, 0); g.lineTo(p.r, 0); g.stroke(); break;
        case 'coin': {
          const sq = Math.abs(Math.cos(p.t * 9));
          const gr = g.createRadialGradient(-p.r * .3, -p.r * .3, 1, 0, 0, p.r);
          gr.addColorStop(0, '#fff6c4'); gr.addColorStop(.4, '#ffd34d'); gr.addColorStop(1, '#c47e00');
          g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, p.r * Math.max(.2, sq), p.r, 0, 0, 7); g.fill(); break;
        }
        case 'silt': g.fillStyle = `rgba(150,130,90,.5)`; g.beginPath(); g.arc(0, 0, p.r * (1 + k * 2), 0, 7); g.fill(); break;
        case 'zap': g.strokeStyle = '#bff9ff'; g.lineWidth = 2; g.shadowColor = '#7ff3ff'; g.shadowBlur = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(p.r * 2, p.r * .5); g.lineTo(p.r * 1.2, p.r * 1.6); g.lineTo(p.r * 3, p.r * 2.4); g.stroke(); break;
      }
      g.restore();
    }
  },

  drawTexts(g) {
    for (const t of this.texts) {
      const k = t.t / t.life, sc = k < .15 ? easeOut(k / .15) * 1.15 : 1.15 - Math.min(.15, (k - .15));
      g.save(); g.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
      g.translate(t.x, t.y - k * 40); g.scale(sc, sc);
      g.font = `900 ${t.size}px 'Trebuchet MS', 'Segoe UI', Roboto, Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = 'rgba(4,30,48,.85)'; g.lineJoin = 'round'; g.strokeText(t.s, 0, 0);
      g.fillStyle = t.col; g.fillText(t.s, 0, 0);
      g.restore();
    }
  },

  /** Full-screen mood overlays (dim, murk, red vignette, flash, crack). */
  drawOverlays(g, t) {
    if (this.darken > .01) { g.fillStyle = `rgba(0,8,20,${this.darken})`; g.fillRect(0, 0, W, H); }
    if (this.murk > .01) {
      g.fillStyle = `rgba(60,70,50,${this.murk * .22})`; g.fillRect(0, 0, W, H);
    }
    if (this.red > .01) {
      const pulse = .75 + .25 * Math.sin(t * 22);
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .28, W / 2, H / 2, Math.max(W, H) * .72);
      v.addColorStop(0, 'rgba(255,0,30,0)'); v.addColorStop(1, `rgba(255,20,40,${.75 * this.red * pulse})`);
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    if (this.gold > .01) {
      const pulse = .7 + .3 * Math.sin(t * 9);
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
      v.addColorStop(0, 'rgba(255,210,60,0)'); v.addColorStop(1, `rgba(255,200,40,${.55 * this.gold * pulse})`);
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    if (this.cracks) this.drawCrack(g);
    if (this.flash > .01) { g.fillStyle = `rgba(${this.flashCol},${this.flash * .8})`; g.fillRect(0, 0, W, H); }
  },

  drawCrack(g) {
    const c = this.cracks, k = clamp(c.t / .12, 0, 1);
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? 'rgba(255,255,255,.92)' : 'rgba(0,10,20,.45)';
      g.lineWidth = pass ? 1.6 : 3.2;
      for (const ln of c.lines) {
        const n = Math.max(2, Math.floor(ln.length * k));
        g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(ln[i][0] + (pass ? 0 : 1), ln[i][1] + (pass ? 0 : 1.5)) : g.moveTo(ln[i][0], ln[i][1]); g.stroke();
      }
      for (const rg of c.rings) { g.beginPath(); rg.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    }
    // white impact star
    const gr = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, 50);
    gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c.x, c.y, 50, 0, 7); g.fill();
    // glare on the shards
    g.globalAlpha = .12; g.fillStyle = '#fff';
    for (let i = 0; i < c.rings[2].length - 1; i += 3) { const p = c.rings[2][i], q = c.rings[1][i]; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.fill(); }
    g.restore();
  },
};

/** Fingertip seen from below the surface (cosmetic). */
function drawFingertip(g, x, y, look, t, press = 1) {
  const r = 26 * press;
  g.save(); g.translate(x, y); g.globalAlpha = .88;
  // soft shadow on the water + light refraction halo
  const halo = g.createRadialGradient(0, 0, r * .6, 0, 0, r * 2.4);
  halo.addColorStop(0, 'rgba(255,255,255,.22)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(0, 0, r * 2.4, 0, 7); g.fill();
  // chromatic refraction rings
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255,90,200,.25)'; g.beginPath(); g.arc(1, 0, r * 1.35, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(90,255,255,.3)'; g.beginPath(); g.arc(-1, 0, r * 1.3, 0, 7); g.stroke();
  // pad
  const gr = g.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r);
  gr.addColorStop(0, shade(look.skin, .35)); gr.addColorStop(.7, look.skin); gr.addColorStop(1, look.edge);
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * .86, r, 0, 0, 7); g.fill();
  // fingerprint whorl
  g.strokeStyle = look.print; g.lineWidth = 1.3; g.globalAlpha = .8;
  for (let k = 1; k <= 6; k++) { g.beginPath(); g.ellipse(0, r * .08, r * .13 * k, r * .15 * k, 0, Math.PI * (.15 + k * .03), Math.PI * (2.0 - k * .02)); g.stroke(); }
  g.globalAlpha = 1;
  if (look.nail) { g.fillStyle = look.nail; g.beginPath(); g.ellipse(0, -r * .78, r * .5, r * .22, 0, Math.PI, 0); g.fill(); }
  if (look.ring) {
    const rg = g.createLinearGradient(-r, 0, r, 0); rg.addColorStop(0, '#b8860b'); rg.addColorStop(.5, '#fff1a8'); rg.addColorStop(1, '#b8860b');
    g.strokeStyle = rg; g.lineWidth = 6; g.beginPath(); g.ellipse(0, r * .95, r * .78, r * .22, 0, 0, Math.PI); g.stroke();
    g.fillStyle = '#bff4ff'; g.beginPath(); g.arc(0, r * 1.17, 4, 0, 7); g.fill();
  }
  if (look.stitch) { g.strokeStyle = look.stitch; g.setLineDash([4, 4]); g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, r * .78, r * .9, 0, 0, 7); g.stroke(); g.setLineDash([]); }
  if (look.robot) {
    g.strokeStyle = '#5d6a78'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * .8, -r * .2); g.lineTo(r * .8, -r * .2); g.stroke();
    g.fillStyle = `rgba(80,255,255,${.6 + .4 * Math.sin(t * 6)})`; g.beginPath(); g.arc(0, r * .35, 4, 0, 7); g.fill();
  }
  // wet specular highlight
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-r * .3, -r * .4, r * .25, r * .12, -.5, 0, 7); g.fill();
  g.restore();
}

/* ---------------- Haptics ---------------- */
const Haptics = {
  /** pattern = [off, on, off, on, ...] ms; amps 0-255 per entry. */
  play(pattern, amps) {
    if (!Save.d.vib) return;
    try {
      if (window.Android && Android.vibratePattern) { Android.vibratePattern(pattern.join(','), (amps || pattern.map((v, i) => i % 2 ? 180 : 0)).join(',')); return; }
      if (navigator.vibrate) navigator.vibrate(pattern.slice(1));   // browser: [on, off, on...]
    } catch (e) { }
  },
  stop() { try { if (window.Android && Android.cancelVibrate) Android.cancelVibrate(); else if (navigator.vibrate) navigator.vibrate(0); } catch (e) { } },
};

/* ============================================================
 * FeedbackManager - one place that fires the visual + audio + haptic
 * response for every game moment (GDD feedback matrix).
 * ============================================================ */
const FeedbackManager = {
  bait() { return cosmetic('bait', Save.d.equip.bait); },

  /** Touch: water ring + light refraction | "blup" | one light tick */
  touch(x, y) {
    FX.ripple(x, y, 140, 3.5, 1.2); FX.ripple(x, y, 90, 2, .8);
    FX.burst(x, y, 8, 'bubble', { smin: 20, smax: 70, rmin: 1.5, rmax: 4, rise: 30, lmin: .6, lmax: 1.2 });
    Sfx.blup();
    Haptics.play([0, 18], [0, 120]);
  },

  /** Fish nibble: scale glitter + bubbles | crunch | tiny low-intensity clicks */
  feed(x, y, rare) {
    const b = this.bait();
    const kind = b.shape === 'bubble' ? 'bubble' : b.shape === 'star' ? 'star' : b.shape === 'heart' ? 'heart' : b.shape === 'spark' ? 'spark' : 'flake';
    FX.burst(x, y, rare ? 10 : 4, kind, { cols: b.cols, smin: 20, smax: 80, rmin: 2, rmax: 4.5, lmin: .4, lmax: .9 });
    FX.burst(x, y, rare ? 8 : 3, 'sparkle', { cols: ['#ffffff', '#fff6c4', '#bff4ff'], smin: 10, smax: 50, rmin: 2, rmax: 4, lmin: .3, lmax: .6 });
    if (Math.random() < .5) FX.burst(x, y, 1, 'bubble', { smin: 5, smax: 20, rmin: 1.5, rmax: 3, rise: 40, lmin: .8, lmax: 1.2 });
    FX.ripple(x, y, 26, 1.2, .5);
    Sfx.nibble(rare ? 1.3 : rand(.85, 1.15));
    if (rare) Sfx.rare();
    Haptics.play([0, 8, 40, 8], [0, 60, 0, 45]);
  },

  /** Shadow passing: screen dims | deep hum | slow 2-beat heartbeat */
  shadowStart(lv) {
    FX.darkenTo = lv.night ? .12 : .22;
    Sfx.humStart(lv.night ? .7 : 1);
    Sfx.heartbeat(.45);
    Haptics.play([0, 40, 140, 60], [0, 120, 0, 90]);
  },
  shadowBeat() { Sfx.heartbeat(.35); Haptics.play([0, 35, 140, 50], [0, 100, 0, 70]); },
  shadowEnd() { FX.darkenTo = 0; Sfx.humStop(); },

  /** Shark attack: red edge glow + slow-motion | accelerating drums | fast heartbeat */
  attackStart(windowSec) {
    FX.redTo = 1; FX.murkTo = 1; FX.darkenTo = .15; FX.shake = .25;
    Sfx.humBend(true); Sfx.drumsStart(windowSec); Sfx.whoosh(.25);
    const p = [0]; const a = [0];
    let t = 0; let gap = 150;
    while (t < windowSec * 1000) { p.push(35, gap); a.push(255, 0); t += 35 + gap; gap = Math.max(45, gap * .78); }
    Haptics.play(p, a);
  },
  attackEnd() { FX.redTo = 0; FX.murkTo = 0; FX.darkenTo = 0; Sfx.drumsStop(); Sfx.humStop(); Haptics.stop(); },

  /** Bite: glass crack + foam burst | SNAP | long strong vibration */
  bite(x, y) {
    this.attackEnd();
    FX.texts = [];
    FX.crack(x, y); FX.flash = 1; FX.flashCol = '255,255,255'; FX.shake = 1;
    FX.burst(x, y, 36, 'foam', { smin: 80, smax: 320, rmin: 3, rmax: 9, lmin: .5, lmax: 1.1, drag: 3 });
    FX.burst(x, y, 24, 'bubble', { smin: 60, smax: 260, rmin: 2, rmax: 7, rise: 60, lmin: .8, lmax: 1.6 });
    FX.ripple(x, y, 260, 6, 1.4); FX.ripple(x, y, 180, 4, 1);
    Sfx.snap();
    Haptics.play([0, 600, 60, 220], [0, 255, 0, 200]);
  },

  /** Released in time / banked */
  bank(x, y, amount, toX, toY) {
    const n = clamp(Math.round(Math.sqrt(amount)), 4, 26);
    FX.burst(x, y, n, 'coin', { smin: 60, smax: 200, rmin: 6, rmax: 9, lmin: .9, lmax: 1.3, tx: toX, ty: toY, drag: 3 });
    FX.ripple(x, y, 120, 3, 1);
    Sfx.bank(amount);
    Haptics.play([0, 20, 60, 20, 60, 30], [0, 120, 0, 140, 0, 170]);
  },

  closeCall(x, y) {
    FX.flash = .6; FX.flashCol = '255,230,120';
    FX.burst(x, y, 30, 'star', { cols: ['#fff6c4', '#ffd34d', '#ffffff'], smin: 120, smax: 330, rmin: 3, rmax: 7, lmin: .6, lmax: 1.1 });
    FX.text(W / 2, H * .38, T('closeCall'), '#ffd34d', 44, 1.6);
    Sfx.closeCall();
    Haptics.play([0, 30, 50, 30, 50, 80], [0, 200, 0, 200, 0, 255]);
  },

  sharkMiss(x, y) {
    FX.burst(x, y, 20, 'bubble', { smin: 50, smax: 200, rmin: 2, rmax: 6, rise: 50, lmin: .7, lmax: 1.3 });
    FX.ripple(x, y, 200, 5, 1.2);
    Sfx.gulp();
  },

  dolphinGift(x, y, amount) {
    FX.burst(x, y, 14, 'bubble', { cols: ['#bff4ff', '#fff6c4'], smin: 30, smax: 120, rmin: 4, rmax: 9, rise: 40, lmin: 1, lmax: 1.6 });
    FX.burst(x, y, 6, 'coin', { smin: 30, smax: 90, rmin: 6, rmax: 8, lmin: .9, lmax: 1.3 });
    FX.text(x, y - 40, T('dolphinGift', { n: amount }), '#bff4ff', 22, 1.5);
    Sfx.dolphin();
    Haptics.play([0, 15, 60, 15, 60, 15], [0, 90, 0, 90, 0, 90]);
  },

  rayPass() { },

  jellySting(x, y) {
    FX.flash = .45; FX.flashCol = '255,150,230';
    FX.burst(x, y, 10, 'zap', { smin: 40, smax: 120, rmin: 5, rmax: 9, lmin: .25, lmax: .45 });
    FX.text(x, y - 50, T('jellyHit'), '#ff9ad1', 20, 1.5);
    Sfx.zap();
    Haptics.play([0, 25, 30, 25, 30, 25, 30, 25], [0, 200, 0, 200, 0, 200, 0, 200]);
  },

  eelShock(x, y, lost) {
    FX.flash = .7; FX.flashCol = '220,255,120'; FX.shake = .5;
    FX.burst(x, y, 16, 'zap', { smin: 60, smax: 200, rmin: 6, rmax: 11, lmin: .25, lmax: .5 });
    FX.text(x, y - 50, T('eelHit', { n: lost }), '#e9ff7a', 22, 1.5);
    Sfx.shock();
    Haptics.play([0, 300], [0, 255]);
  },

  frenzy(x, y) {
    FX.goldTo = 1; FX.flash = .35; FX.flashCol = '255,230,140';
    FX.burst(x, y, 26, 'star', { cols: ['#fff6c4', '#ffd34d', '#ffffff'], smin: 80, smax: 260, rmin: 3, rmax: 6, lmin: .6, lmax: 1.1 });
    FX.text(W / 2, H * .34, T('frenzy'), '#ffd34d', 40, 2.2);
    Sfx.frenzy();
    Haptics.play([0, 25, 40, 25, 40, 25, 40, 60], [0, 140, 0, 170, 0, 200, 0, 255]);
  },
  frenzyEnd() { FX.goldTo = 0; },

  pearl(x, y, n) {
    FX.burst(x, y, 18, 'sparkle', { cols: ['#ffffff', '#f2e8ff', '#bff4ff'], smin: 40, smax: 160, rmin: 2, rmax: 5, lmin: .5, lmax: 1 });
    FX.burst(x, y, 5, 'coin', { smin: 30, smax: 90, rmin: 6, rmax: 8, lmin: .8, lmax: 1.2 });
    FX.ripple(x, y, 90, 2.5, .8, '240,230,255');
    FX.text(x, y - 40, T('pearlGot', { n }), '#f2e8ff', 24, 1.4);
    Sfx.pearl();
    Haptics.play([0, 20, 50, 30], [0, 120, 0, 180]);
  },

  anglerSnap(x, y, lost) {
    FX.flash = .5; FX.flashCol = '120,255,230'; FX.shake = .4;
    FX.burst(x, y, 14, 'bubble', { smin: 40, smax: 160, rmin: 2, rmax: 5, rise: 40, lmin: .6, lmax: 1.1 });
    FX.text(x, y - 50, T('anglerHit', { n: lost }), '#7ff3e0', 22, 1.5);
    Sfx.anglerSnap();
    Haptics.play([0, 120, 40, 60], [0, 230, 0, 150]);
  },

  bolt() {
    FX.flash = .6; FX.flashCol = '235,245,255';
    Sfx.thunder();
    Haptics.play([0, 30, 80, 140], [0, 120, 0, 90]);
  },

  multUp(level, m, x, y) {
    FX.text(x, y - 70, 'x' + m, ['#fff', '#7ff3ff', '#ffb13c', '#ff6bd1'][level] || '#fff', 34, 1.1);
    FX.ripple(x, y, 170, 4, 1, '255,240,170');
    Sfx.multUp(level);
    Haptics.play([0, 30, 40, 50], [0, 150, 0, 200]);
  },
};
