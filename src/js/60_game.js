/* ============================================================
 * Game - state machine
 *   Idle -> Feeding -> ShadowPassing -> (Feeding | SharkAttack)
 *   SharkAttack -> RoundWon (lifted in time) | Bitten (still holding)
 *   Bitten -> (revive ad) -> Idle (pot kept) | round over
 * ============================================================ */
const ST = { Idle: 'Idle', Feeding: 'Feeding', ShadowPassing: 'ShadowPassing', SharkAttack: 'SharkAttack', Bitten: 'Bitten', RoundWon: 'RoundWon', Dodged: 'Dodged' };

const Game = {
  mode: 'menu',            // menu | play | pause
  state: ST.Idle,
  t: 0, timeScale: 1,
  fx: 0, fy: 0, holding: false, pointerId: null, press: 0,
  holdTime: 0, multTime: 0, pot: 0, mult: 1, multLevel: 0, maxMult: 1,
  fish: [], shadow: null, nextShadow: 0, beatT: 0,
  jellies: [], nextJelly: 0, eels: [], nextEel: 0,
  shark: null, attack: null,
  revived: false, reviveUsed: false, closeCall: false, banked: 0, lost: 0, rareShown: false,
  endTimer: 0, lastSpawn: 0,
  inks: [], nextInk: 0, anglers: [], nextAngler: 0, pearls: [], nextPearl: 0,
  frenzy: 0, frenzyDone: false, boltT: 0, nextBolt: 0, dodgeT: 0, dodges: 0,
  stage: null, cfg: null, streakPct: 0,
  get lv() { return this.cfg || Scene.lv; },

  /** Effective rules: a world, optionally with challenge-stage modifiers on top. */
  setup(levelIndex, stageIndex) {
    this.stage = stageIndex == null ? null : stageIndex;
    const st = this.stage == null ? null : STAGES[this.stage];
    this.cfg = Object.assign({}, LEVELS[levelIndex], st ? st.mods : null);
    this.cfg.gold = st && st.gold ? st.gold : 1;
  },

  /* ---------------- round control ---------------- */
  newRound() {
    this.state = ST.Idle; this.pot = 0; this.holdTime = 0; this.multTime = 0; this.mult = 1; this.multLevel = 0; this.maxMult = 1;
    this.shadow = null; this.shark = null; this.attack = null; this.jellies = []; this.eels = [];
    this.inks = []; this.anglers = []; this.pearls = []; this.frenzy = 0; this.frenzyDone = false; this.boltT = 0; this.dodges = 0; this.dodgeT = 0;
    this.stageStars = 0; this.newStarCoins = 0; this.streakPct = 0;
    this.revived = false; this.reviveUsed = false; this.closeCall = false; this.banked = 0; this.lost = 0; this.rareShown = false;
    this.timeScale = 1; this.endTimer = 0;
    FX.reset(); Sfx.humStop(); Sfx.drumsStop();
    UI.hud(true); UI.updateHud();
  },

  scheduleShadow(first) {
    const lv = this.lv;
    this.nextShadow = first ? lv.firstShadow + rand(0, 1.2) : rand(lv.shadowGap[0], lv.shadowGap[1]);
  },

  /** Finger touches the water. */
  down(x, y, id) {
    if (this.mode !== 'play' || this.holding) return;
    if (this.state !== ST.Idle && this.state !== ST.Dodged) return;
    Sfx.ensure();
    this.holding = true; this.pointerId = id; this.fx = x; this.fy = y;
    FeedbackManager.touch(x, y);
    if (this.state === ST.Dodged) {           // iron finger: back in, pot kept
      FX.texts = FX.texts.filter(t => t.s !== T('touchAgain'));
      this.state = ST.Feeding; this.scheduleShadow(false); return;
    }
    if (!this.revived) {                     // fresh round
      this.pot = 0; this.holdTime = 0; this.multTime = 0; this.scheduleShadow(true);
      this.nextJelly = rand(2, 4); this.nextEel = rand(3.5, 6);
      this.nextInk = rand(3, 5); this.nextAngler = rand(2.5, 4); this.nextPearl = this.lv.rich ? rand(1.5, 2.5) : rand(3.5, 6); this.nextBolt = rand(1.2, 2.5);
    } else {
      this.scheduleShadow(false);
    }
    this.state = ST.Feeding;
  },

  move(x, y, id) {
    if (!this.holding || id !== this.pointerId) return;
    if (dist(x, y, this.fx, this.fy) > 14 && Math.random() < .25) FX.ripple(x, y, 40, 1.5, .6);
    this.fx = x; this.fy = y;
  },

  /** Finger leaves the water (onTapUp / onTapCancel). */
  up(id) {
    if (!this.holding || (id != null && id !== this.pointerId)) return;
    this.holding = false; this.pointerId = null;
    FX.ripple(this.fx, this.fy, 70, 2, .7);
    if (this.state === ST.Feeding || this.state === ST.ShadowPassing) {
      if (this.holdTime < 0.6 && !this.revived) {        // accidental tap - no round
        this.state = ST.Idle; this.pot = 0; this.holdTime = 0;
        if (this.shadow) { this.shadow = null; FeedbackManager.shadowEnd(); }
        UI.toast(T('holdMore'));
        return;
      }
      if (this.shadow) FeedbackManager.shadowEnd();
      this.win(false);
    } else if (this.state === ST.SharkAttack) {
      const remain = this.attack.window - this.attack.t;
      const close = remain <= 0.25;
      this.shark.mode = 'miss';
      FeedbackManager.attackEnd();
      FX.texts = FX.texts.filter(t => t.s !== T('release'));
      Daily.ev('dodge');
      if (this.lv.dodge) {                     // iron finger: dodge and dive back in
        this.dodges++;
        if (close) { const b = Math.round(this.pot * .25) + 10; this.pot += b; Save.d.closeCalls++; Daily.ev('close'); FeedbackManager.closeCall(this.fx, this.fy); }
        this.state = ST.Dodged; this.dodgeT = 1.8;
        FX.text(W / 2, H * .3, T('touchAgain'), '#7ff3ff', 38, 1.8);
        FX.text(this.fx, this.fy - 60, T('dodged', { n: this.dodges }), '#bff4ff', 22, 1.3);
        return;
      }
      this.closeCall = close;
      this.win(this.closeCall);
    }
  },

  win(close) {
    let bonus = 0;
    if (close) { bonus = Math.round(this.pot * .5) + 10; Save.d.closeCalls++; Daily.ev('close'); FeedbackManager.closeCall(this.fx, this.fy); }
    this.banked = Math.floor(this.pot) + bonus;
    // banking streak: +10% per round in a row (max +50%), normal worlds only
    this.streakPct = this.stage == null ? Math.min(Save.d.streak, 5) * 10 : 0;
    this.banked = Math.round(this.banked * (1 + this.streakPct / 100));
    if (this.frenzy > 0) { this.frenzy = 0; FeedbackManager.frenzyEnd(); }
    this.state = ST.RoundWon; this.endTimer = close ? 1.5 : 1.0;
    const r = $('hBank').getBoundingClientRect();
    FeedbackManager.bank(this.fx, this.fy, this.banked, r.left + r.width / 2, r.top + r.height / 2);
    FX.text(this.fx, this.fy - 50, '+' + fmt(this.banked), '#ffd34d', 30, 1.3);
    for (const f of this.fish) if (f.state !== 'flee') { f.state = 'leave'; f.lx = f.x + (f.x - this.fx) * 8; f.ly = f.y + (f.y - this.fy) * 8; }
    this.finishRound(true);
  },

  bite() {
    this.holding = false; this.pointerId = null;
    if (this.frenzy > 0) { this.frenzy = 0; FeedbackManager.frenzyEnd(); }
    this.lost = Math.floor(this.pot);
    this.state = ST.Bitten; this.endTimer = 1.1;
    this.shark.mode = 'bite'; this.shark.t = 0;
    FeedbackManager.bite(this.fx, this.fy);
  },

  /** Book-keeping once a round is really over. */
  finishRound(won) {
    const d = Save.d;
    d.totalGamesPlayed++;
    this.newBest = false;
    if (won) {
      d.coins += this.banked;
      d.streak++; d.bestStreak = Math.max(d.bestStreak, d.streak);
      Daily.ev('win'); Daily.ev('total', this.banked); Daily.ev('bank', this.banked); Daily.ev('hold', Math.floor(this.holdTime));
      if (this.stage == null) {
        this.newBest = this.banked > d.best;
        if (this.newBest) d.best = this.banked;
        const li = Scene.index;
        d.bestByLevel[li] = Math.max(d.bestByLevel[li] || 0, this.banked);
        const nx = li + 1;
        if (nx < LEVELS.length && d.unlocked < nx && this.banked >= LEVELS[nx].unlockNeed) {
          d.unlocked = nx; this.unlockedNow = nx;
        }
      }
    } else d.streak = 0;
    if (this.stage != null) {
      const score = won ? this.banked : 0, st = STAGES[this.stage];
      const stars = st.stars.filter(v => score >= v).length, old = d.stars[this.stage] || 0;
      this.stageStars = stars; this.newStarCoins = 0;
      if (stars > old) { this.newStarCoins = (stars - old) * STAR_REWARD; d.coins += this.newStarCoins; d.stars[this.stage] = stars; }
      if (stars > 0) Daily.ev('stage');
    }
    Save.save();
    UI.updateHud();
  },

  revive() {
    this.reviveUsed = true; this.revived = true;
    this.state = ST.Idle; this.shark = null; this.attack = null; this.shadow = null; this.timeScale = 1; this.anglers = []; this.inks = [];
    FX.cracks = null; FX.flash = 0;
    this.lost = 0;
    UI.toast(T('revived'));
  },

  startFrenzy() {
    if (this.state !== ST.Feeding && this.state !== ST.ShadowPassing) return;
    this.frenzy = 4.2; this.frenzyDone = true;
    FeedbackManager.frenzy(this.fx, this.fy); Daily.ev('frenzy');
  },

  /* ---------------- shark attack ---------------- */
  startAttack(sh) {
    const lv = this.lv;
    // greed: the longer you've held, the shorter the reaction window
    const win = lv.attackWindow * clamp(1 - Math.max(0, this.holdTime - 4) * 0.035, 0.45, 1);
    this.attack = { t: 0, window: win };
    this.state = ST.SharkAttack;
    this.shark = { x: sh.x, y: sh.y, sx: sh.x, sy: sh.y, ang: sh.ang, len: sh.size, ph: sh.ph, mode: 'attack', t: 0, alpha: 1, open: 0 };
    this.shadow = null;
    if (this.frenzy > 0) { this.frenzy = 0; FeedbackManager.frenzyEnd(); }
    for (const f of this.fish) f.state = 'flee';
    FX.burst(this.fx, this.fy, 12, 'silt', { smin: 10, smax: 40, rmin: 4, rmax: 10, lmin: 1, lmax: 2, jit: 120 });
    FeedbackManager.attackStart(win);
    FX.text(W / 2, H * .3, T('release'), '#ff5a5a', 46, win + .2);
  },

  updateShark(rdt) {
    const s = this.shark; if (!s) return;
    s.ph += rdt * 9;
    if (s.mode === 'attack' || s.mode === 'miss') {
      const a = this.attack;
      if (a.t < a.window) a.t += rdt;
      const p = clamp(a.t / a.window, 0, 1);
      // nose must reach the finger exactly at p = 1: slow approach then lunge
      const tx = this.fx, ty = this.fy;
      const want = Math.atan2(ty - s.y, tx - s.x);
      if (p < .92) s.ang = angLerp(s.ang, want, clamp(rdt * 9, 0, 1));
      const len = s.len * (1 + p * .3);
      const ex = tx - Math.cos(s.ang) * len * .46, ey = ty - Math.sin(s.ang) * len * .46;
      const k = Math.pow(p, 1.9);
      s.x = lerp(s.sx, ex, k); s.y = lerp(s.sy, ey, k);
      s.curLen = len; s.open = clamp((p - .55) / .35, 0, 1);
      if (p >= 1) {
        if (s.mode === 'attack' && this.holding) { this.bite(); return; }
        if (s.mode === 'miss') { s.mode = 'leave'; s.t = 0; FeedbackManager.sharkMiss(this.fx, this.fy); FX.text(this.fx, this.fy + 60, T('sharkMiss'), '#bff4ff', 20, 1.4); }
      }
    } else if (s.mode === 'bite') {
      s.t += rdt; s.open = Math.max(0, 1 - s.t * 10);
      if (s.t > .35) { s.mode = 'leave'; s.t = 0; }
    } else if (s.mode === 'leave') {
      s.t += rdt; s.open = Math.max(0, s.open - rdt * 6);
      s.ang += rdt * 1.2;
      s.x += Math.cos(s.ang) * 160 * rdt; s.y += Math.sin(s.ang) * 160 * rdt;
      s.alpha = Math.max(0, 1 - s.t / 1.3); s.curLen = (s.curLen || s.len) * (1 - rdt * .25);
      if (s.alpha <= 0) this.shark = null;
    }
  },

  /* ---------------- fish population ---------------- */
  spawnFish(key, rare) {
    const e = randi(0, 3), m = 40;
    const x = e === 0 ? -m : e === 1 ? W + m : rand(0, W);
    const y = e === 2 ? -m : e === 3 ? H + m : rand(H * .1, H * .95);
    const f = new Fish(key, x, y, rare);
    f.ang = Math.atan2(H / 2 - y, W / 2 - x);
    this.fish.push(f);
    return f;
  },

  manageFish(dt) {
    const lv = this.lv;
    const active = this.fish.filter(f => f.state !== 'flee' && f.state !== 'leave');
    let target = this.mode === 'menu' ? 7 : 4;
    if (this.holding && this.state !== ST.SharkAttack) target = 4 + Math.min(6, Math.floor(this.holdTime * .55)) + (this.frenzy > 0 ? 5 : 0);
    if (this.state === ST.SharkAttack || this.state === ST.Bitten) target = 0;
    this.lastSpawn -= dt;
    if (active.length < target && this.lastSpawn <= 0) { this.spawnFish(pick(lv.fish)); this.lastSpawn = this.holding ? (this.frenzy > 0 ? .12 : .35) : 1.2; }
    // rare fish after a while
    const rich = lv.rich;
    if (this.holding && this.state !== ST.SharkAttack && this.holdTime > (rich ? 1.5 : 5) && active.filter(f => f.rare).length < (rich ? 3 : 1) && Math.random() < dt * (rich ? .7 : .18)) {
      const key = this.holdTime > 11 && Math.random() < .5 ? 'gold' : lv.rare;
      this.spawnFish(key, true);
    }
    if (this.mode === 'menu' && !active.some(f => f.rare) && Math.random() < dt * .03) this.spawnFish(lv.rare, true);
    this.fish = this.fish.filter(f => !f.dead);
  },

  /* ---------------- main update ---------------- */
  update(rdt) {
    this.t += rdt;
    const inAttack = this.state === ST.SharkAttack;
    this.timeScale = lerp(this.timeScale, inAttack ? .35 : 1, clamp(rdt * 10, 0, 1));
    const dt = rdt * this.timeScale;
    const lv = this.lv;
    this.press = lerp(this.press, this.holding ? 1 : 0, clamp(rdt * 14, 0, 1));

    // fish
    this.manageFish(rdt);
    const gi = { fx: this.fx, fy: this.fy, holding: this.holding && !inAttack, tempo: lv.tempo, timeScale: 1, slow: this.state === ST.ShadowPassing && this.shadow && this.shadow.kind === 'shark' };
    for (const f of this.fish) {
      if (f.update(dt, gi) && this.holding && (this.state === ST.Feeding || this.state === ST.ShadowPassing)) {
        const v = Math.round(f.sp.val * this.mult * (lv.gold || 1) * (this.frenzy > 0 ? 2 : 1));
        this.pot += v;
        FeedbackManager.feed(this.fx + rand(-10, 10), this.fy + rand(-10, 10), f.rare);
        if (this.frenzy > 0 && Math.random() < .5) FX.text(this.fx + rand(-40, 40), this.fy - rand(30, 60), '+' + v, '#ffe27a', 16, .7);
        if (f.rare) {
          FX.text(this.fx, this.fy - 46, '+' + v, '#ffd34d', 24);
          if (!f.shown) { f.shown = true; Daily.ev('rare'); UI.toast(T(f.key === 'gold' ? 'golden' : 'rare')); }
        }
      }
    }

    if (this.mode === 'play') this.updateRound(rdt, dt);
    this.updateShark(rdt);
    if (lv.storm) {                            // rain on the surface
      if (Math.random() < .8) FX.ripple(rand(0, W), rand(0, H), rand(10, 26), 1, rand(.4, .7), '220,235,245');
      this.boltT = Math.max(0, this.boltT - rdt);
      if (this.mode === 'menu') { this.nextBolt -= rdt; if (this.nextBolt <= 0) { this.nextBolt = rand(5, 9); this.boltT = .5; FX.flash = .35; FX.flashCol = '235,245,255'; } }
    }
    FX.update(dt);
    if (this.mode === 'play') UI.updateHud();
  },

  updateRound(rdt, dt) {
    const lv = this.lv, st = this.state;
    if (st === ST.Feeding || st === ST.ShadowPassing) {
      this.holdTime += rdt; this.multTime += rdt;
      // multiplier tiers x1 -> x2 -> x5 -> x10
      let lvl = 0;
      for (let i = 0; i < MULT_TIERS.length; i++) if (this.multTime * lv.tempo >= MULT_TIERS[i].t) lvl = i;
      if (lvl > this.multLevel) { FeedbackManager.multUp(lvl, MULT_TIERS[lvl].m, this.fx, this.fy); if (lvl === MULT_TIERS.length - 1) Daily.ev('x10'); }
      this.multLevel = lvl; this.mult = MULT_TIERS[lvl].m; this.maxMult = Math.max(this.maxMult, this.mult);
      this.pot += 1 * this.mult * rdt * (lv.gold || 1) * (this.frenzy > 0 ? 2 : 1);

      // feeding frenzy: a few seconds of double gold, no shadows
      if (this.frenzy > 0) { this.frenzy -= rdt; if (this.frenzy <= 0) FeedbackManager.frenzyEnd(); }
      else if (!this.frenzyDone && st === ST.Feeding && this.holdTime > 6 && Math.random() < rdt * .06) this.startFrenzy();

      // pearls
      if (lv.pearl !== false && !this.pearls.length) {
        this.nextPearl -= rdt;
        if (this.nextPearl <= 0) { this.pearls.push(new Pearl(this.fx, this.fy)); Sfx.tick(); this.nextPearl = lv.rich ? rand(2, 3.5) : rand(6, 10); }
      }
      for (const pr of this.pearls) if (!pr.got && pr.hits(this.fx, this.fy)) {
        pr.got = true; pr.done = true;
        const n = Math.round((15 + this.pot * .1) * (lv.gold || 1)); this.pot += n;
        FeedbackManager.pearl(pr.x, pr.y, n); Daily.ev('pearl');
      }
      // ink clouds
      if (lv.ink) {
        this.nextInk -= rdt;
        if (this.nextInk <= 0) { this.inks.push(new Ink()); Sfx.ink(); UI.toast(T('inkWarn')); this.nextInk = rand(lv.inkGap[0], lv.inkGap[1]); }
      }
      // anglerfish
      if (lv.angler && !this.anglers.length) {
        this.nextAngler -= rdt;
        if (this.nextAngler <= 0) { this.anglers.push(new Angler(this.fx, this.fy)); UI.toast(T('anglerWarn')); this.nextAngler = rand(lv.anglerGap[0], lv.anglerGap[1]); }
      }
      for (const a of this.anglers) if (a.hits(this.fx, this.fy)) {
        a.snap(); const lost = Math.floor(this.pot * .3); this.pot -= lost; this.multTime = 0; this.multLevel = 0; this.mult = 1;
        FeedbackManager.anglerSnap(this.fx, this.fy, lost);
      }
      // lightning
      if (lv.storm) {
        this.nextBolt -= rdt;
        if (this.nextBolt <= 0) { this.boltT = .55; FeedbackManager.bolt(); this.nextBolt = rand(2.2, 4.5); }
      }

      // traps
      if (lv.jelly) {
        this.nextJelly -= rdt;
        if (this.nextJelly <= 0) { this.jellies.push(new Jelly()); this.nextJelly = rand(lv.jellyGap[0], lv.jellyGap[1]); }
      }
      if (lv.eel) {
        this.nextEel -= rdt;
        if (this.nextEel <= 0 && !this.eels.length) { this.eels.push(new Eel(this.fx, this.fy)); Sfx.crackle(); UI.toast(T('eelWarn')); this.nextEel = rand(lv.eelGap[0], lv.eelGap[1]); }
      }
      for (const j of this.jellies) if (j.hits(this.fx, this.fy)) {
        j.hitCool = 2; this.multTime = 0; this.multLevel = 0; this.mult = 1;
        FeedbackManager.jellySting(this.fx, this.fy);
      }
      for (const e of this.eels) if (e.hits(this.fx, this.fy)) {
        e.hit = true; const lost = Math.floor(this.pot * .4); this.pot -= lost; this.multTime = 0; this.multLevel = 0; this.mult = 1;
        FeedbackManager.eelShock(this.fx, this.fy, lost);
      }

      // shadows
      if (st === ST.Feeding) {
        if (this.frenzy <= 0) this.nextShadow -= rdt;
        if (this.nextShadow <= 0) {
          const w = Object.assign({}, lv.weights);
          w.shark += this.holdTime * lv.sharkRamp;
          let kind = weighted(w);
          if (this.holdTime > 20) kind = 'shark';            // nobody stays forever
          if (lv.fakes && Math.random() < (lv.fakeRate || .35)) kind = 'fake';
          this.shadow = new Shadow(kind, this.fx, this.fy, lv);
          this.state = ST.ShadowPassing; this.beatT = 0;
          if (kind !== 'fake') FeedbackManager.shadowStart(lv); else Sfx.whoosh(.12);
          if (kind === 'orca') Sfx.orca();
          if (lv.storm && kind !== 'fake') this.nextBolt = Math.min(this.nextBolt, rand(.5, 1.1));   // always a glimpse
        }
      } else {
        const sh = this.shadow;
        sh.update(rdt);
        if (sh.kind !== 'fake') {
          this.beatT += rdt;
          // audio tell: the heart races when it's a shark
          if (this.beatT > (sh.kind === 'shark' ? .62 : 1.05)) { this.beatT = 0; FeedbackManager.shadowBeat(); }
        }
        if (sh.kind === 'shark' && sh.p >= sh.turnAt) { this.startAttack(sh); return; }
        if (sh.kind === 'dolphin' && !sh.gifted && sh.p > .5) {
          sh.gifted = true;
          const g = Math.round(rand(4, 8) * this.mult);
          this.pot += g; FeedbackManager.dolphinGift(this.fx + rand(-40, 40), this.fy + rand(-40, 40), g);
        }
        if (sh.kind === 'ray' && !sh.told && sh.p > .55) { sh.told = true; FX.text(W / 2, H * .24, T('rayPass'), '#bff4ff', 20, 1.4); }
        if (sh.kind === 'orca' && !sh.gifted && sh.p > .5) { sh.gifted = true; FX.text(W / 2, H * .24, T('orcaPass'), '#ffffff', 22, 1.6); this.startFrenzy(); }
        if (sh.done) {
          if (sh.kind !== 'fake') FeedbackManager.shadowEnd();
          this.shadow = null; this.state = ST.Feeding; this.scheduleShadow(false);
        }
      }
    } else if (st === ST.Dodged) {
      this.dodgeT -= rdt;
      if (this.dodgeT <= 0) { FX.texts = FX.texts.filter(t => t.s !== T('touchAgain')); this.win(false); }
    }
    for (const a of this.anglers) a.update(rdt, this.fx, this.fy, this.holding);
    this.anglers = this.anglers.filter(a => !a.done);
    for (const i of this.inks) i.update(rdt);
    this.inks = this.inks.filter(i => !i.done);
    for (const pr of this.pearls) pr.update(rdt);
    this.pearls = this.pearls.filter(pr => !pr.done);
    for (const j of this.jellies) j.update(dt);
    this.jellies = this.jellies.filter(j => !j.done);
    for (const e of this.eels) e.update(rdt);
    this.eels = this.eels.filter(e => !e.done);

    if (st === ST.RoundWon || st === ST.Bitten) {
      this.endTimer -= rdt;
      if (this.endTimer <= 0 && !UI.cardOpen) {
        if (st === ST.RoundWon) UI.showWon(); else UI.showBitten();
      }
    }
  },

  /* ---------------- rendering ---------------- */
  draw() {
    const t = this.t, lv = this.lv;
    ctx.save();
    if (FX.shake > 0) ctx.translate(rand(-1, 1) * FX.shake * 14, rand(-1, 1) * FX.shake * 14);
    Scene.drawFloor(t);
    Scene.drawPlants(t, this.fx, this.fy, this.holding);
    if (this.shadow) this.shadow.draw(ctx, lv.storm ? 1 + this.boltT * 9 : 1);
    if (this.shark && this.shark.mode === 'attack') {
      // the silhouette fades as the real shark rises into view
      const p = this.attack.t / this.attack.window;
      drawSil(ctx, 'shark', this.shark.x, this.shark.y, this.shark.ang, this.shark.curLen || this.shark.len, this.shark.ph, lv.shadowAlpha * (1 - clamp(p * 1.6, 0, 1)) + .1 * (1 - p));
    }
    Scene.drawWaterColumn(t);
    const tint = cosmetic('water', Save.d.equip.water).tint;
    if (tint) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = tint.replace(/[\d.]+\)$/, '0.9)'); ctx.fillRect(0, 0, W, H); ctx.restore(); ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }

    for (const i of this.inks) i.draw(ctx, t);
    for (const pr of this.pearls) pr.draw(ctx, t);
    for (const f of this.fish) f.drawShadow(ctx);
    for (const f of this.fish) f.draw(ctx);

    if (this.shark) {
      const s = this.shark;
      let a = s.alpha;
      if (s.mode === 'attack' || s.mode === 'miss') a = clamp((this.attack.t / this.attack.window - .15) / .45, 0, 1);
      drawShark(ctx, s.x, s.y, s.ang, s.curLen || s.len, s.ph, s.open || 0, a);
    }
    for (const j of this.jellies) j.draw(ctx, t);
    for (const e of this.eels) e.draw(ctx, t);
    for (const a of this.anglers) a.draw(ctx, t);
    if (lv.storm) this.drawStorm(t);

    if (lv.night) this.drawNight(t);
    Scene.drawMotes(1 / 60, t);

    if (this.mode !== 'menu' && this.press > .02) drawFingertip(ctx, this.fx, this.fy, cosmetic('finger', Save.d.equip.finger), t, .7 + .3 * this.press);
    FX.drawRipples(ctx);
    FX.drawParts(ctx);
    Scene.drawSurface(t);
    ctx.restore();

    FX.drawOverlays(ctx, t);
    FX.drawTexts(ctx);
    if (this.mode === 'play' && (this.state === ST.Idle || this.state === ST.Dodged) && !UI.cardOpen) this.drawHint(t);
  },

  nightC: null,
  drawNight(t) {
    const sc = .5;
    if (!this.nightC || this.nightC.width !== Math.round(W * sc)) this.nightC = makeCanvas(W * sc, H * sc);
    const c = this.nightC, g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(0,4,14,0.86)'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, k) => { const gr = g.createRadialGradient(x * sc, y * sc, 0, x * sc, y * sc, r * sc); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(.55, `rgba(0,0,0,${k * .8})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); };
    if (this.press > .02) hole(this.fx, this.fy, 150 + Math.sin(t * 3) * 6, this.press);
    else hole(W / 2, H * .55, 120, .6);
    if (this.lv.id !== 'abyss') hole(W * .78, H * .12, 220, .35);   // moonlight patch (none in the abyss)
    for (const a of this.anglers) hole(a.lx, a.ly, 90, .9 * a.alpha);
    for (const pr of this.pearls) hole(pr.x, pr.y, 60, .7);
    ctx.drawImage(c, 0, 0, W, H);
  },

  /** Storm: darker sky tint + lightning bolt on the surface. */
  drawStorm(t) {
    ctx.fillStyle = `rgba(10,20,30,${.18 - this.boltT * .3})`; ctx.fillRect(0, 0, W, H);
    if (this.boltT > .3) {
      ctx.save(); ctx.strokeStyle = 'rgba(240,250,255,.9)'; ctx.lineWidth = 3; ctx.shadowColor = '#bff4ff'; ctx.shadowBlur = 20;
      let x = W * (.2 + ((t * 7919) % 1) * .6), y = 0; ctx.beginPath(); ctx.moveTo(x, y);
      while (y < H * .55) { x += rand(-40, 40); y += rand(30, 60); ctx.lineTo(x, y); }
      ctx.stroke(); ctx.restore();
    }
  },

  drawHint(t) {
    const dodge = this.state === ST.Dodged;
    const x = dodge ? this.fx : W / 2, y = dodge ? this.fy : H * .58, k = (t % 1.6) / 1.6;
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${.7 * (1 - k)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 30 + k * 60, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(t * 4) * 2, 0, 7); ctx.fill();
    ctx.font = "900 22px 'Trebuchet MS', 'Segoe UI', Roboto, Arial, sans-serif"; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,30,48,.8)'; ctx.lineJoin = 'round';
    const s = dodge ? T('touchAgain') + ' ' + Math.max(0, this.dodgeT).toFixed(1) : this.revived ? T('revived') : T('holdHint');
    ctx.strokeText(s, x, y + 110); ctx.fillStyle = '#fff'; ctx.fillText(s, x, y + 110);
    ctx.restore();
  },
};

/* ---------------- input: press-and-hold ---------------- */
const inParty = () => Game.mode === 'party';
cv.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.ensure(); if (inParty()) Party.down(e.clientX, e.clientY, e.pointerId); else Game.down(e.clientX, e.clientY, e.pointerId); });
cv.addEventListener('pointermove', e => { if (inParty()) Party.move(e.clientX, e.clientY, e.pointerId); else Game.move(e.clientX, e.clientY, e.pointerId); });
cv.addEventListener('pointerup', e => { if (inParty()) Party.up(e.pointerId); else Game.up(e.pointerId); });
cv.addEventListener('pointercancel', e => { if (inParty()) Party.up(e.pointerId); else Game.up(e.pointerId); });
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { if (inParty()) Party.up(e.pointerId); else Game.up(e.pointerId); } });
cv.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- main loop ---------------- */
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  try {
    if (Game.mode === 'party') { Party.update(rdt); Party.draw(); }
    else { if (Game.mode !== 'pause') Game.update(rdt); if (Game.mode === 'pause' && Party.active) Party.draw(); else Game.draw(); }
  } catch (e) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); console.error(e); }
}
