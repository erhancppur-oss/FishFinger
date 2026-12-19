/* ============================================================
 * Party mode - 2 to 4 players on one phone (multi-touch).
 *  - Every player owns a zone of the screen and holds a finger in it.
 *  - The round starts when everyone is holding. Gold and multiplier grow per player.
 *  - Lift = bank your gold for this round (you are out until the next round).
 *  - The shark goes for the greediest finger: the target must lift in time or lose it all.
 *  - The last finger still in the water banks +25%.
 *  - After all rounds the most gold wins.
 * ============================================================ */
const PCOLS = ['#ff5a6a', '#3dbbff', '#ffd23a', '#5fe08a'];

const Party = {
  active: false, players: [], n: 2, rounds: 5, round: 0, phase: 'ready',
  t: 0, phaseT: 0, shadow: null, nextShadow: 0, shark: null, attack: null, target: null,
  jellies: [], nextJelly: 0, timeScale: 1, frenzy: 0, frenzyDone: false, beatT: 0, boltT: 0, nextBolt: 0,
  ztexts: [], nightC: null,
  get lv() { return Scene.lv; },

  /* ---------------- setup ---------------- */
  start(n, rounds, lvIndex) {
    this.n = n; this.rounds = rounds;
    Game.cfg = null; Scene.setLevel(lvIndex); Game.fish = [];
    this.players = [];
    for (let i = 0; i < n; i++) this.players.push({ i, col: PCOLS[i], total: 0, pointerId: null, holding: false, fx: 0, fy: 0, press: 0, fish: [], lastSpawn: 0 });
    this.layout();
    this.round = 0; this.active = true; this.ztexts = [];
    FX.reset(); Sfx.humStop(); Sfx.drumsStop();
    Game.mode = 'party';
    this.nextRound();
  },

  /** Zones: P1 always sits at the bottom (phone owner); top zones are rotated 180°. */
  layout() {
    const P = Math.PI, h2 = H / 2, w2 = W / 2;
    const Z = {
      2: [{ x: 0, y: h2, w: W, h: h2, rot: 0 }, { x: 0, y: 0, w: W, h: h2, rot: P }],
      3: [{ x: 0, y: h2, w: w2, h: h2, rot: 0 }, { x: w2, y: h2, w: w2, h: h2, rot: 0 }, { x: 0, y: 0, w: W, h: h2, rot: P }],
      4: [{ x: 0, y: h2, w: w2, h: h2, rot: 0 }, { x: w2, y: h2, w: w2, h: h2, rot: 0 }, { x: w2, y: 0, w: w2, h: h2, rot: P }, { x: 0, y: 0, w: w2, h: h2, rot: P }],
    }[this.n];
    this.players.forEach((p, i) => { p.z = Z[i]; if (!p.holding) { p.fx = Z[i].x + Z[i].w / 2; p.fy = Z[i].y + Z[i].h / 2; } });
  },

  nextRound() {
    this.round++; this.phase = 'ready';
    for (const p of this.players) {
      Object.assign(p, { state: 'wait', pot: 0, mult: 1, multLevel: 0, multTime: 0, holdT: 0, banked: 0, lost: 0, last: false, close: false });
      if (p.holding) p.state = 'ready';          // a finger still down from last round counts as ready
    }
    this.shadow = null; this.shark = null; this.attack = null; this.target = null; this.jellies = [];
    this.frenzy = 0; this.frenzyDone = false; FX.goldTo = 0; FX.redTo = 0; FX.murkTo = 0; FX.darkenTo = 0;
    this.nextJelly = rand(3, 5); this.nextBolt = rand(1.5, 3);
    this.checkAllReady();
  },

  zoneAt(x, y) { return this.players.findIndex(p => x >= p.z.x && x < p.z.x + p.z.w && y >= p.z.y && y < p.z.y + p.z.h); },
  byPointer(id) { return this.players.find(p => p.pointerId === id); },
  holders() { return this.players.filter(p => p.state === 'hold'); },

  /* ---------------- input ---------------- */
  down(x, y, id) {
    if (this.phase !== 'ready' && this.phase !== 'live') return;
    const i = this.zoneAt(x, y); if (i < 0) return;
    const p = this.players[i];
    if (p.pointerId != null) return;
    if (this.phase === 'live') return;            // out for this round
    p.pointerId = id; p.holding = true; p.fx = x; p.fy = y;
    FX.ripple(x, y, 120, 3, 1, hexRgb(p.col).join(','));
    FX.burst(x, y, 6, 'bubble', { smin: 20, smax: 60, rmin: 1.5, rmax: 4, rise: 30, lmin: .6, lmax: 1.1 });
    Sfx.blup(); Haptics.play([0, 18], [0, 120]);
    p.state = 'ready';
    this.checkAllReady();
  },

  move(x, y, id) {
    const p = this.byPointer(id); if (!p) return;
    const z = p.z;
    p.fx = clamp(x, z.x + 14, z.x + z.w - 14); p.fy = clamp(y, z.y + 14, z.y + z.h - 14);
  },

  up(id) {
    const p = this.byPointer(id); if (!p) return;
    p.pointerId = null; p.holding = false;
    FX.ripple(p.fx, p.fy, 60, 2, .6);
    if (this.phase === 'ready') { p.state = 'wait'; return; }
    if (this.phase === 'live' && p.state === 'hold') {
      let close = false;
      if (this.target === p && this.shark && this.shark.mode === 'attack') {
        close = this.attack.window - this.attack.t <= .25;
        this.shark.mode = 'miss';
        FeedbackManager.attackEnd();
      }
      this.bank(p, close);
    }
  },

  checkAllReady() {
    if (this.phase !== 'ready') return;
    if (this.players.every(p => p.state === 'ready')) this.go();
  },

  go() {
    this.phase = 'live';
    for (const p of this.players) p.state = 'hold';
    this.nextShadow = this.lv.firstShadow + rand(0, 1.2);
    Sfx.go(); Haptics.play([0, 40], [0, 200]);
    for (const p of this.players) this.ztext(p, T('pGo'), '#ffffff', 46, 1);
  },

  /* ---------------- outcomes ---------------- */
  bank(p, close) {
    const bonus = close ? Math.round(p.pot * .5) + 10 : 0;
    const othersHolding = this.players.some(q => q !== p && q.state === 'hold');
    p.last = !othersHolding && this.players.some(q => q !== p && q.state === 'banked');
    const lastBonus = p.last ? Math.round(p.pot * .25) : 0;
    p.banked = Math.floor(p.pot) + bonus + lastBonus; p.close = close;
    p.total += p.banked; p.state = 'banked';
    const hx = p.z.x + p.z.w / 2, hy = p.z.rot ? p.z.y + 40 : p.z.y + p.z.h - 40;
    FX.burst(p.fx, p.fy, clamp(Math.round(Math.sqrt(p.banked)), 4, 18), 'coin', { smin: 60, smax: 180, rmin: 6, rmax: 9, lmin: .9, lmax: 1.3, tx: hx, ty: hy, drag: 3 });
    Sfx.bank(p.banked); Haptics.play([0, 20, 60, 30], [0, 120, 0, 170]);
    if (close) { Sfx.closeCall(); FX.burst(p.fx, p.fy, 20, 'star', { cols: ['#fff6c4', '#ffd34d', '#ffffff'], smin: 100, smax: 260, rmin: 3, rmax: 6, lmin: .6, lmax: 1 }); this.ztext(p, T('closeCall'), '#ffd34d', 34, 1.4); }
    if (p.last) this.ztext(p, T('pLast'), '#7ff3ff', 26, 1.6);
    for (const f of p.fish) if (f.state !== 'flee') { f.state = 'leave'; f.lx = f.x + (f.x - p.fx) * 8; f.ly = f.y + (f.y - p.fy) * 8; }
    this.checkRoundEnd();
  },

  bite(p) {
    p.state = 'bitten'; p.lost = Math.floor(p.pot); p.pot = 0;
    p.holding = false; p.pointerId = null;
    FeedbackManager.attackEnd();
    FX.flash = .5; FX.flashCol = '255,255,255'; FX.shake = .6;
    FX.burst(p.fx, p.fy, 26, 'foam', { smin: 80, smax: 260, rmin: 3, rmax: 8, lmin: .5, lmax: 1, drag: 3 });
    FX.burst(p.fx, p.fy, 16, 'bubble', { smin: 60, smax: 200, rmin: 2, rmax: 6, rise: 60, lmin: .8, lmax: 1.4 });
    FX.ripple(p.fx, p.fy, 200, 5, 1.2);
    Sfx.snap(); Haptics.play([0, 450, 60, 160], [0, 255, 0, 200]);
    this.ztext(p, T('pBitten'), '#ff5a5a', 44, 1.6);
    this.checkRoundEnd();
  },

  checkRoundEnd() {
    if (this.phase !== 'live' || this.holders().length) return;
    this.phase = 'roundEnd'; this.phaseT = 2.8;
    if (this.shadow) { this.shadow = null; FeedbackManager.shadowEnd(); }
    this.frenzy = 0; FX.goldTo = 0;
  },

  finish() {
    this.phase = 'over';
    Save.d.totalGamesPlayed++; Save.save();
    Daily.ev('party');
    Sfx.fanfare(); Haptics.play([0, 40, 60, 40, 60, 120], [0, 150, 0, 180, 0, 255]);
    UI.showPartyEnd(this.players.slice().sort((a, b) => b.total - a.total));
  },

  /** Pause = everyone holding banks (same rule as solo: never lose gold to a pause). */
  releaseAll() { for (const p of this.players) if (p.pointerId != null) this.up(p.pointerId); },

  quit() {
    this.active = false; this.players = []; this.shark = null; this.shadow = null; this.jellies = [];
    FX.reset(); Sfx.humStop(); Sfx.drumsStop(); Haptics.stop();
  },

  ztext(p, s, col, size, life) { this.ztexts.push({ p, s, col, size, life, t: 0 }); },

  /* ---------------- shark ---------------- */
  spawnShadow() {
    const lv = this.lv, hs = this.holders(); if (!hs.length) return;
    const greedy = hs.slice().sort((a, b) => b.pot - a.pot)[0];
    const w = Object.assign({}, lv.weights);
    const maxHold = Math.max(...hs.map(p => p.holdT));
    w.shark += maxHold * lv.sharkRamp;
    let kind = weighted(w);
    if (maxHold > 20) kind = 'shark';
    if (lv.fakes && Math.random() < .35) kind = 'fake';
    const focus = Math.random() < .7 ? greedy : pick(hs);
    this.shadow = new Shadow(kind, focus.fx, focus.fy, lv); this.shadow.focus = focus;
    this.beatT = 0;
    if (kind !== 'fake') FeedbackManager.shadowStart(lv); else Sfx.whoosh(.12);
    if (kind === 'orca') Sfx.orca();
    if (lv.storm && kind !== 'fake') this.nextBolt = Math.min(this.nextBolt, rand(.5, 1.1));
  },

  startAttack(sh) {
    const hs = this.holders(); if (!hs.length) return;
    let p = sh.focus && sh.focus.state === 'hold' ? sh.focus : hs.slice().sort((a, b) => b.pot - a.pot)[0];
    const win = this.lv.attackWindow * clamp(1 - Math.max(0, p.holdT - 4) * .035, .45, 1);
    this.attack = { t: 0, window: win }; this.target = p;
    this.shark = { x: sh.x, y: sh.y, sx: sh.x, sy: sh.y, ang: sh.ang, len: sh.size * .85, ph: sh.ph, mode: 'attack', t: 0, alpha: 1, open: 0 };
    this.shadow = null;
    if (this.frenzy > 0) { this.frenzy = 0; FX.goldTo = 0; }
    for (const f of p.fish) f.state = 'flee';
    FeedbackManager.attackStart(win);
    FX.redTo = .45; FX.murkTo = .5;
    this.ztext(p, T('release'), '#ff5a5a', 46, win + .2);
  },

  updateShark(rdt) {
    const s = this.shark; if (!s) return;
    s.ph += rdt * 9;
    const tg = this.target;
    if (s.mode === 'attack' || s.mode === 'miss') {
      const a = this.attack;
      if (a.t < a.window) a.t += rdt;
      const p = clamp(a.t / a.window, 0, 1);
      const want = Math.atan2(tg.fy - s.y, tg.fx - s.x);
      if (p < .92) s.ang = angLerp(s.ang, want, clamp(rdt * 9, 0, 1));
      const len = s.len * (1 + p * .3);
      const ex = tg.fx - Math.cos(s.ang) * len * .46, ey = tg.fy - Math.sin(s.ang) * len * .46;
      const k = Math.pow(p, 1.9);
      s.x = lerp(s.sx, ex, k); s.y = lerp(s.sy, ey, k);
      s.curLen = len; s.open = clamp((p - .55) / .35, 0, 1);
      if (p >= 1) {
        if (s.mode === 'attack' && tg.state === 'hold') { this.bite(tg); s.mode = 'bite'; s.t = 0; }
        else if (s.mode === 'miss' || s.mode === 'attack') { s.mode = 'leave'; s.t = 0; FeedbackManager.sharkMiss(tg.fx, tg.fy); }
        this.nextShadow = rand(this.lv.shadowGap[0], this.lv.shadowGap[1]) * .8;
      }
    } else if (s.mode === 'bite') {
      s.t += rdt; s.open = Math.max(0, 1 - s.t * 10);
      if (s.t > .35) { s.mode = 'leave'; s.t = 0; }
    } else {
      s.t += rdt; s.open = Math.max(0, s.open - rdt * 6); s.ang += rdt * 1.2;
      s.x += Math.cos(s.ang) * 160 * rdt; s.y += Math.sin(s.ang) * 160 * rdt;
      s.alpha = Math.max(0, 1 - s.t / 1.3); s.curLen = (s.curLen || s.len) * (1 - rdt * .25);
      if (s.alpha <= 0) { this.shark = null; this.target = null; }
    }
  },

  /* ---------------- fish per player ---------------- */
  manageFish(p, rdt, dt, slow) {
    const lv = this.lv;
    const active = p.fish.filter(f => f.state !== 'flee' && f.state !== 'leave');
    const live = this.phase === 'live' && p.state === 'hold';
    let target = live ? 2 + Math.min(4, Math.floor(p.holdT * .4)) + (this.frenzy > 0 ? 3 : 0) : (p.holding ? 2 : 1);
    if (this.target === p && this.shark && this.shark.mode === 'attack') target = 0;
    p.lastSpawn -= rdt;
    if (active.length < target && p.lastSpawn <= 0) {
      const z = p.z, e = randi(0, 1);
      const x = e ? (Math.random() < .5 ? z.x - 30 : z.x + z.w + 30) : rand(z.x, z.x + z.w);
      const y = e ? rand(z.y, z.y + z.h) : (z.rot ? z.y - 30 : z.y + z.h + 30);
      const rare = live && p.holdT > 6 && !active.some(f => f.rare) && Math.random() < .12;
      const f = new Fish(rare ? (p.holdT > 11 ? 'gold' : lv.rare) : pick(lv.fish), x, y, rare);
      f.len *= .85; f.wx = rand(z.x + 20, z.x + z.w - 20); f.wy = rand(z.y + 20, z.y + z.h - 20);
      p.fish.push(f); p.lastSpawn = live ? (this.frenzy > 0 ? .2 : .45) : 1.4;
    }
    const hunted = this.target === p && this.shark && this.shark.mode === 'attack';
    const gi = { fx: p.fx, fy: p.fy, holding: p.holding && !hunted, tempo: lv.tempo, timeScale: 1, slow };
    for (const f of p.fish) {
      if (f.update(dt, gi) && live) {
        const v = Math.round(f.sp.val * p.mult * (this.frenzy > 0 ? 2 : 1));
        p.pot += v;
        const b = cosmetic('bait', Save.d.equip.bait);
        FX.burst(p.fx + rand(-8, 8), p.fy + rand(-8, 8), f.rare ? 8 : 3, 'flake', { cols: b.cols, smin: 20, smax: 70, rmin: 2, rmax: 4, lmin: .4, lmax: .8 });
        if (Math.random() < .5) Sfx.nibble(f.rare ? 1.3 : rand(.85, 1.15));
        if (f.rare) { Sfx.rare(); this.ztext(p, '+' + v, '#ffd34d', 24, 1); }
      }
      // keep wanderers in their own zone
      if (f.state === 'wander' && (f.wx < p.z.x || f.wx > p.z.x + p.z.w || f.wy < p.z.y || f.wy > p.z.y + p.z.h)) { f.wx = rand(p.z.x + 20, p.z.x + p.z.w - 20); f.wy = rand(p.z.y + 20, p.z.y + p.z.h - 20); }
    }
    p.fish = p.fish.filter(f => !f.dead);
  },

  /* ---------------- main update ---------------- */
  update(rdt) {
    this.t += rdt;
    const lv = this.lv, inAttack = this.shark && this.shark.mode === 'attack';
    this.timeScale = lerp(this.timeScale, inAttack ? .5 : 1, clamp(rdt * 10, 0, 1));
    const dt = rdt * this.timeScale;
    const slow = !!(this.shadow && this.shadow.kind === 'shark');

    if (this.phase === 'live') {
      for (const p of this.holders()) {
        p.holdT += rdt; p.multTime += rdt;
        let lvl = 0;
        for (let i = 0; i < MULT_TIERS.length; i++) if (p.multTime * lv.tempo >= MULT_TIERS[i].t) lvl = i;
        if (lvl > p.multLevel) { this.ztext(p, 'x' + MULT_TIERS[lvl].m, ['#fff', '#7ff3ff', '#ffb13c', '#ff6bd1'][lvl], 34, 1); Sfx.multUp(lvl); FX.ripple(p.fx, p.fy, 130, 3, .9, '255,240,170'); }
        p.multLevel = lvl; p.mult = MULT_TIERS[lvl].m;
        p.pot += p.mult * rdt * (this.frenzy > 0 ? 2 : 1);
      }
      // frenzy
      if (this.frenzy > 0) { this.frenzy -= rdt; if (this.frenzy <= 0) FX.goldTo = 0; }
      else if (!this.frenzyDone && !this.shark && !this.shadow && this.holders().some(p => p.holdT > 6) && Math.random() < rdt * .06) this.startFrenzy();
      // shadows
      if (!this.shadow && !this.shark) {
        if (this.frenzy <= 0) this.nextShadow -= rdt;
        if (this.nextShadow <= 0) this.spawnShadow();
      } else if (this.shadow) {
        const sh = this.shadow; sh.update(rdt);
        if (sh.kind !== 'fake') { this.beatT += rdt; if (this.beatT > (sh.kind === 'shark' ? .62 : 1.05)) { this.beatT = 0; FeedbackManager.shadowBeat(); } }
        if (sh.kind === 'shark' && sh.p >= sh.turnAt) { FeedbackManager.shadowEnd(); this.startAttack(sh); }
        else {
          if (sh.kind === 'dolphin' && !sh.gifted && sh.p > .5) {
            sh.gifted = true; Sfx.dolphin();
            for (const p of this.holders()) { const g = Math.round(rand(4, 8) * p.mult); p.pot += g; this.ztext(p, T('dolphinGift', { n: g }), '#bff4ff', 22, 1.4); FX.burst(p.fx, p.fy, 8, 'bubble', { cols: ['#bff4ff'], smin: 30, smax: 100, rmin: 3, rmax: 7, rise: 40, lmin: .8, lmax: 1.3 }); }
          }
          if (sh.kind === 'orca' && !sh.gifted && sh.p > .5) { sh.gifted = true; this.startFrenzy(); }
          if (sh.done) { if (sh.kind !== 'fake') FeedbackManager.shadowEnd(); this.shadow = null; this.nextShadow = rand(lv.shadowGap[0], lv.shadowGap[1]) * (this.n > 2 ? .85 : 1); }
        }
      }
      // jellies
      if (lv.jelly) {
        this.nextJelly -= rdt;
        if (this.nextJelly <= 0) { this.jellies.push(new Jelly()); this.nextJelly = rand(lv.jellyGap[0], lv.jellyGap[1]); }
        for (const j of this.jellies) for (const p of this.holders()) if (j.hits(p.fx, p.fy)) {
          j.hitCool = 2; p.multTime = 0; p.multLevel = 0; p.mult = 1;
          FX.burst(p.fx, p.fy, 8, 'zap', { smin: 40, smax: 120, rmin: 5, rmax: 9, lmin: .25, lmax: .45 });
          this.ztext(p, T('jellyHit'), '#ff9ad1', 18, 1.4); Sfx.zap(); Haptics.play([0, 25, 30, 25], [0, 200, 0, 200]);
        }
      }
      if (lv.storm) {
        this.nextBolt -= rdt;
        if (this.nextBolt <= 0) { this.boltT = .55; FeedbackManager.bolt(); this.nextBolt = rand(2.2, 4.5); }
      }
    } else if (this.phase === 'roundEnd') {
      this.phaseT -= rdt;
      if (this.phaseT <= 0) { if (this.round >= this.rounds) this.finish(); else this.nextRound(); }
    }

    for (const p of this.players) { p.press = lerp(p.press, p.holding ? 1 : 0, clamp(rdt * 14, 0, 1)); this.manageFish(p, rdt, dt, slow); }
    this.updateShark(rdt);
    for (const j of this.jellies) j.update(dt);
    this.jellies = this.jellies.filter(j => !j.done);
    if (lv.storm) { if (Math.random() < .8) FX.ripple(rand(0, W), rand(0, H), rand(10, 26), 1, rand(.4, .7), '220,235,245'); this.boltT = Math.max(0, this.boltT - rdt); }
    for (const z of this.ztexts) z.t += rdt;
    this.ztexts = this.ztexts.filter(z => z.t < z.life);
    FX.update(dt);
  },

  startFrenzy() {
    if (this.phase !== 'live' || !this.holders().length) return;
    this.frenzy = 4.2; this.frenzyDone = true; FX.goldTo = 1;
    Sfx.frenzy(); Haptics.play([0, 25, 40, 25, 40, 60], [0, 140, 0, 180, 0, 255]);
    for (const p of this.holders()) this.ztext(p, T('frenzy'), '#ffd34d', 28, 2);
  },

  /* ---------------- rendering ---------------- */
  draw() {
    const t = this.t, lv = this.lv;
    ctx.save();
    if (FX.shake > 0) ctx.translate(rand(-1, 1) * FX.shake * 12, rand(-1, 1) * FX.shake * 12);
    Scene.drawFloor(t);
    const h0 = this.players.find(p => p.holding);
    Scene.drawPlants(t, h0 ? h0.fx : 0, h0 ? h0.fy : 0, !!h0);
    if (this.shadow) this.shadow.draw(ctx, lv.storm ? 1 + this.boltT * 9 : 1);
    if (this.shark && this.shark.mode === 'attack') {
      const p = this.attack.t / this.attack.window;
      drawSil(ctx, 'shark', this.shark.x, this.shark.y, this.shark.ang, this.shark.curLen || this.shark.len, this.shark.ph, lv.shadowAlpha * (1 - clamp(p * 1.6, 0, 1)) + .1 * (1 - p));
    }
    Scene.drawWaterColumn(t);
    for (const p of this.players) for (const f of p.fish) f.drawShadow(ctx);
    for (const p of this.players) for (const f of p.fish) f.draw(ctx);
    if (this.shark) {
      const s = this.shark;
      let a = s.alpha;
      if (s.mode === 'attack' || s.mode === 'miss') a = clamp((this.attack.t / this.attack.window - .15) / .45, 0, 1);
      drawShark(ctx, s.x, s.y, s.ang, s.curLen || s.len, s.ph, s.open || 0, a);
    }
    for (const j of this.jellies) j.draw(ctx, t);
    if (lv.storm) Game.drawStorm.call(this, t);
    if (lv.night) this.drawNight(t);
    Scene.drawMotes(1 / 60, t);
    for (const p of this.players) if (p.press > .02) {
      const look = { skin: p.col, edge: shade(p.col, -.45), print: shade(p.col, -.25) };
      drawFingertip(ctx, p.fx, p.fy, look, t, .7 + .3 * p.press);
    }
    FX.drawRipples(ctx);
    FX.drawParts(ctx);
    Scene.drawSurface(t);
    ctx.restore();
    FX.drawOverlays(ctx, t);
    this.drawZones(t);
  },

  drawNight(t) {
    const sc = .5;
    if (!this.nightC || this.nightC.width !== Math.round(W * sc)) this.nightC = makeCanvas(W * sc, H * sc);
    const c = this.nightC, g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(0,4,14,0.84)'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-out';
    for (const p of this.players) {
      const r = p.press > .02 ? 130 : 70, k = p.press > .02 ? p.press : .5;
      const gr = g.createRadialGradient(p.fx * sc, p.fy * sc, 0, p.fx * sc, p.fy * sc, r * sc);
      gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(.55, `rgba(0,0,0,${k * .8})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(c, 0, 0, W, H);
  },

  /** Zone frames, per-player HUD and texts, each rotated to face its player. */
  drawZones(t) {
    const F = "'Trebuchet MS', 'Segoe UI', Roboto, Arial, sans-serif";
    const txt = (s, x, y, size, col, stroke = 5) => {
      ctx.font = `900 ${size}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = stroke; ctx.strokeStyle = 'rgba(4,30,48,.85)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = col; ctx.fillText(s, x, y);
    };
    // dividers
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
    if (this.n >= 3) { ctx.moveTo(W / 2, H / 2); ctx.lineTo(W / 2, H); }
    if (this.n === 4) { ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H / 2); }
    ctx.stroke(); ctx.restore();

    for (const p of this.players) {
      const z = p.z, w = z.w, h = z.h;
      // target glow
      if (this.target === p && this.shark && this.shark.mode === 'attack') {
        const pulse = .55 + .45 * Math.sin(t * 22);
        ctx.save(); ctx.strokeStyle = `rgba(255,40,60,${.85 * pulse})`; ctx.lineWidth = 10; ctx.strokeRect(z.x + 5, z.y + 5, w - 10, h - 10); ctx.restore();
      }
      ctx.save();
      ctx.translate(z.x + w / 2, z.y + h / 2); ctx.rotate(z.rot);
      const by = h / 2;                         // local bottom edge = player's side
      // colour strip on the player's edge
      ctx.fillStyle = hexA(p.col, .85); ctx.fillRect(-w / 2, by - 6, w, 6);
      // HUD chip
      const label = T('player', { n: p.i + 1 });
      ctx.fillStyle = 'rgba(4,30,48,.7)'; roundRect(ctx, -w / 2 + 8, by - 58, Math.min(w - 16, 230), 46, 14); ctx.fill();
      ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(-w / 2 + 30, by - 35, 13, 0, 7); ctx.fill();
      txt(String(p.i + 1), -w / 2 + 30, by - 35, 16, '#06243a', 0);
      ctx.textAlign = 'left';
      ctx.font = `900 13px ${F}`; ctx.fillStyle = '#9fe8f2'; ctx.fillText(T('pTotal').toUpperCase(), -w / 2 + 50, by - 45);
      ctx.font = `900 20px ${F}`; ctx.fillStyle = '#ffd34d'; ctx.fillText(fmt(p.total), -w / 2 + 50, by - 25);
      if (this.phase === 'live' && p.state === 'hold') {
        txt(fmt(p.pot), 0, by - 110, 40, '#ffd34d');
        const mcol = ['#2b6f8a', '#2fa59b', '#e8873c', '#ff4d8d'][p.multLevel];
        ctx.fillStyle = mcol; roundRect(ctx, -30, by - 82, 60, 26, 12); ctx.fill();
        txt('x' + p.mult, 0, by - 69, 18, '#fff', 3);
      }
      // round label
      txt(T('pRound', { n: this.round, m: this.rounds }), w / 2 - 70, by - 35, 15, '#bff4ff', 4);
      // phase messages
      if (this.phase === 'ready') {
        if (p.state === 'wait') {
          const k = (t % 1.4) / 1.4;
          ctx.strokeStyle = hexA(p.col, .9 * (1 - k)); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -10, 30 + k * 50, 0, 7); ctx.stroke();
          ctx.fillStyle = hexA(p.col, .9); ctx.beginPath(); ctx.arc(0, -10, 16, 0, 7); ctx.fill();
          txt(T('pReady'), 0, 60, 22, '#fff');
        } else txt('✓ ' + T('pWaiting'), 0, -h / 2 + 40, 15, '#bff4ff', 4);
      } else if (p.state === 'banked') {
        txt('+' + fmt(p.banked), 0, -20, 40, '#ffd34d');
        txt(T('pBanked'), 0, 20, 18, '#bff4ff', 4);
      } else if (p.state === 'bitten') {
        txt('-' + fmt(p.lost), 0, -20, 34, '#9aa9b0');
        txt(T('pBitten'), 0, 18, 20, '#ff5a5a', 4);
      }
      if (this.phase === 'roundEnd') txt(T('pRoundOver'), 0, -h / 2 + 40, 18, '#fff', 4);
      // floating texts for this player
      for (const zt of this.ztexts) if (zt.p === p) {
        const k = zt.t / zt.life, sc = k < .15 ? easeOut(k / .15) * 1.1 : 1.1 - Math.min(.1, k - .15);
        ctx.save(); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1; ctx.translate(0, -h * .18 - k * 30); ctx.scale(sc, sc);
        txt(zt.s, 0, 0, zt.size, zt.col); ctx.restore();
      }
      ctx.restore();
    }
  },
};

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
resizeHooks.push(() => { if (Party.active) Party.layout(); });
