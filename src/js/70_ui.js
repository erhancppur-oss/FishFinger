/* ============================================================
 * UI - DOM screens, HUD, shop, i18n, boot
 * ============================================================ */
const UI = {
  cardOpen: false, shopTab: 'bait', pickLv: 0, toastT: null,

  show(id) { ['menu', 'how', 'pause', 'settings', 'shop', 'won', 'bitten', 'chal', 'partySetup', 'partyEnd'].forEach(s => $(s).classList.toggle('hidden', s !== id)); },
  hideAll() { this.show(null); },
  hud(on) { $('hud').classList.toggle('hidden', !on); },

  toast(s) {
    const el = $('toast'); el.textContent = s; el.classList.add('show');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => el.classList.remove('show'), 1700);
  },

  applyLang() {
    document.documentElement.lang = LANG;
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
    for (const id of ['mLang', 'sLang']) {
      const s = $(id);
      if (!s.options.length) LANGS.forEach(([c, n]) => { const o = document.createElement('option'); o.value = c; o.textContent = n; s.appendChild(o); });
      s.value = LANG;
    }
    this.refreshToggles(); this.renderMenu();
  },
  setLang(l) { LANG = l; Save.d.lang = l; Save.save(); this.applyLang(); },

  refreshToggles() {
    document.querySelectorAll('[data-tog]').forEach(b => {
      const on = b.dataset.tog === 'mute' ? !Save.d.mute : Save.d.vib;
      b.classList.toggle('on', on); b.textContent = on ? T('on') : T('off');
    });
    const ic = Save.d.mute ? '🔇' : '🔊';
    $('mMute').textContent = ic;
  },
  toggle(k) {
    if (k === 'mute') { Save.d.mute = !Save.d.mute; Sfx.setMute(Save.d.mute); }
    else { Save.d.vib = !Save.d.vib; if (Save.d.vib) Haptics.play([0, 40], [0, 160]); }
    Save.save(); this.refreshToggles(); Sfx.click();
  },

  /* ---------------- menu ---------------- */
  renderMenu() {
    const i = this.pickLv, lv = LEVELS[i], locked = i > Save.d.unlocked;
    $('lvName').textContent = (i + 1) + '. ' + T('lv' + i + 'name');
    $('lvDesc').innerHTML = locked
      ? `<span class="lock">${T('locked', { lv: T('lv' + (i - 1) + 'name'), n: lv.unlockNeed })}</span>`
      : T('lv' + i + 'desc') + (Save.d.bestByLevel[i] ? ` · 🏆 ${fmt(Save.d.bestByLevel[i])}` : '');
    $('lvPrev').disabled = i === 0; $('lvNext').disabled = i === LEVELS.length - 1;
    $('bPlay').disabled = locked;
    $('lvDots').innerHTML = LEVELS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    $('mBest').textContent = fmt(Save.d.best); $('mCoins').textContent = fmt(Save.d.coins);
    this.updateBadge();
  },
  updateBadge() { const el = $('chDot'); if (el) el.classList.toggle('hidden', !Daily.claimable()); },
  pick(d) {
    this.pickLv = clamp(this.pickLv + d, 0, LEVELS.length - 1);
    Scene.setLevel(this.pickLv); Game.fish = [];
    Sfx.click(); this.renderMenu();
  },

  toMenu() {
    if (Party.active) Party.quit();
    $('partyHud').classList.add('hidden');
    Game.cfg = null; Game.stage = null; Scene.setLevel(this.pickLv);
    Game.mode = 'menu'; Game.holding = false; Game.shark = null; Game.shadow = null; Game.jellies = []; Game.eels = [];
    FX.reset(); Sfx.humStop(); Sfx.drumsStop(); Haptics.stop();
    this.cardOpen = false; this.hud(false); this.show('menu'); this.renderMenu();
    AdManager.banner(true);
  },

  play() {
    if (this.pickLv > Save.d.unlocked) return;
    Sfx.ensure(); Sfx.click();
    if (!Save.d.howSeen) { this.howThen = () => this.play(); this.showHow(true); return; }
    Save.d.level = this.pickLv; Save.save();
    Scene.setLevel(this.pickLv);
    Game.setup(this.pickLv, null);
    this.hideAll(); this.cardOpen = false;
    AdManager.banner(false);
    Game.mode = 'play'; Game.newRound();
    $('lvTag').textContent = T('lv' + this.pickLv + 'name');
  },

  /** Start one challenge stage. */
  playStage(i) {
    if (!this.stageOpen(i)) return;
    Sfx.ensure(); Sfx.click();
    if (!Save.d.howSeen) { this.howThen = () => this.playStage(i); this.showHow(true); return; }
    const st = STAGES[i];
    Scene.setLevel(st.base); Game.fish = [];
    Game.setup(st.base, i);
    this.hideAll(); this.cardOpen = false;
    AdManager.banner(false);
    Game.mode = 'play'; Game.newRound();
    $('lvTag').textContent = '★ ' + T('c_' + st.id);
    this.toast(T('c_' + st.id + '_d'));
  },
  stageOpen(i) { return i === 0 || (Save.d.stars[i - 1] || 0) > 0; },
  starStr(n, big) { let h = ''; for (let k = 0; k < 3; k++) h += k < n ? '★' : '<span class="off">★</span>'; return h; },

  /* ---------------- challenges screen ---------------- */
  chTab: 'daily',
  openChal(tab) { Sfx.click(); if (tab) this.chTab = tab; this.show('chal'); this.renderChal(); },
  renderChal() {
    document.querySelectorAll('[data-ctab]').forEach(b => b.classList.toggle('on', b.dataset.ctab === this.chTab));
    const list = $('chList'); list.innerHTML = '';
    if (this.chTab === 'daily') {
      const d = Daily.ensure();
      d.tasks.forEach((t, i) => {
        const row = document.createElement('div'); row.className = 'task';
        const pc = Math.round(t.prog / t.goal * 100);
        row.innerHTML = `<div class="tx">${Daily.text(t)}<div class="bar"><i style="width:${pc}%"></i></div><small>${fmt(t.prog)} / ${fmt(t.goal)}</small></div>`;
        const b = document.createElement('button');
        if (t.claimed) { b.textContent = '✓ ' + T('claimed'); b.className = 'done'; b.disabled = true; }
        else { b.innerHTML = `<i class="coin"></i>${Daily.reward(t)}`; b.disabled = t.prog < t.goal; if (!b.disabled) b.textContent = T('claim') + ' ' + Daily.reward(t); }
        b.onclick = () => { const n = Daily.claim(i); if (n) { Sfx.bank(n); Haptics.play([0, 30], [0, 160]); this.toast('+' + n); this.renderChal(); this.renderMenu(); } };
        row.appendChild(b); list.appendChild(row);
      });
      const bonus = document.createElement('div'); bonus.className = 'bonusRow';
      bonus.innerHTML = `<i style="font-style:normal;font-size:26px">🎁</i><span>${T('allDaily', { n: DAILY_BONUS })}</span>`;
      const bb = document.createElement('button'); bb.className = 'task'; bb.style.cssText = 'min-width:84px;padding:8px;border-radius:14px;border:2px solid #0b4a66;font-weight:900;background:var(--gold);color:var(--ink)';
      if (d.bonus) { bb.textContent = '✓'; bb.disabled = true; } else { bb.textContent = T('claim'); bb.disabled = !Daily.allDone(); if (bb.disabled) bb.style.opacity = '.45'; }
      bb.onclick = () => { const n = Daily.claimBonus(); if (n) { Sfx.fanfare(); this.toast('🎁 +' + n); this.renderChal(); this.renderMenu(); } };
      bonus.appendChild(bb); list.appendChild(bonus);
      const nd = document.createElement('p'); nd.style.cssText = 'text-align:center;font-size:13px;opacity:.7'; nd.textContent = T('newDay', { h: Daily.hoursLeft() }); list.appendChild(nd);
    } else {
      STAGES.forEach((st, i) => {
        const open = this.stageOpen(i), stars = Save.d.stars[i] || 0;
        const row = document.createElement('div'); row.className = 'task stage' + (open ? '' : ' locked');
        row.innerHTML = `<div class="num">${i + 1}</div><div class="tx">${T('c_' + st.id)} <span class="stars">${this.starStr(stars)}</span><br><small>${open ? T('c_' + st.id + '_d') : '🔒 ' + T('stageLocked')}</small><br><small style="color:#8a6a00">${T('lv' + st.base + 'name')} · ★${st.stars[0]} ★★${st.stars[1]} ★★★${st.stars[2]}</small></div>`;
        const b = document.createElement('button'); b.textContent = open ? '▶' : '🔒'; b.disabled = !open;
        b.onclick = () => this.playStage(i);
        row.appendChild(b); list.appendChild(row);
      });
    }
  },

  /* ---------------- party ---------------- */
  openParty() {
    Sfx.click(); this.show('partySetup');
    Save.d.partyLv = clamp(Save.d.partyLv || 0, 0, Save.d.unlocked);
    this.renderParty();
  },
  renderParty() {
    const d = Save.d;
    document.querySelectorAll('#ptPlayers button').forEach(b => b.classList.toggle('on', +b.dataset.v === d.partyPlayers));
    document.querySelectorAll('#ptRounds button').forEach(b => b.classList.toggle('on', +b.dataset.v === d.partyRounds));
    $('ptWorldName').textContent = T('lv' + d.partyLv + 'name');
    $('ptPrev').disabled = d.partyLv <= 0; $('ptNext').disabled = d.partyLv >= d.unlocked;
  },
  startParty() {
    Sfx.ensure(); Sfx.click(); Save.save();
    this.hideAll(); this.cardOpen = false; this.hud(false);
    AdManager.banner(false);
    $('partyHud').classList.remove('hidden');
    Party.start(Save.d.partyPlayers, Save.d.partyRounds, Save.d.partyLv);
  },
  showPartyEnd(rank) {
    this.cardOpen = true; AdManager.banner(true);
    $('partyHud').classList.add('hidden');
    const top = rank[0], tie = rank.length > 1 && rank[1].total === top.total;
    $('peTitle').textContent = tie ? T('pDraw') : T('pWins', { p: T('player', { n: top.i + 1 }) });
    $('peTitle').style.color = tie ? '#0c7f99' : shade(top.col, -.2);
    $('peList').innerHTML = rank.map((p, k) => `<div class="prow"><b>${k === 0 && !tie ? '👑' : (k + 1) + '.'}</b><i style="background:${p.col}"></i><span>${T('player', { n: p.i + 1 })}</span><b><i class="coin" style="width:16px;height:16px;border:none"></i>${fmt(p.total)}</b></div>`).join('');
    this.show('partyEnd');
  },
  leaveParty(next) {
    this.cardOpen = false; this.hideAll(); AdManager.banner(false);
    AdManager.roundEnd(Save.d.totalGamesPlayed, () => {
      if (next === 'menu') this.toMenu();
      else this.startParty();
    });
  },

  showHow(thenPlay) {
    this.howThenPlay = thenPlay; if (!thenPlay) this.howThen = null; this.show('how');
    document.querySelectorAll('[data-sil]').forEach(c => {
      c.width = 160; c.height = 92; const g = c.getContext('2d');
      g.clearRect(0, 0, 160, 92); g.fillStyle = 'rgba(0,0,0,.0)';
      drawSil(g, c.dataset.sil, 80, 46, 0, 150, 1.2, 1);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = c.dataset.sil === 'shark' ? '#1a0408' : '#03202e'; g.fillRect(0, 0, 160, 92);
      g.globalCompositeOperation = 'source-over';
    });
  },

  /* ---------------- HUD ---------------- */
  updateHud() {
    const g = Game;
    $('hBank').textContent = fmt(Save.d.coins);
    $('hPot').textContent = fmt(g.pot);
    const m = $('mult');
    const txt = 'x' + g.mult;
    if (m.textContent !== txt) { m.textContent = txt; m.className = g.mult > 1 ? 'm' + g.mult : ''; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); }
    const lv = g.lv, cur = MULT_TIERS[g.multLevel], nx = MULT_TIERS[g.multLevel + 1];
    const p = nx ? clamp((g.multTime * lv.tempo - cur.t) / (nx.t - cur.t), 0, 1) : 1;
    $('multBar').firstElementChild.style.width = (p * 100).toFixed(1) + '%';
  },

  /* ---------------- end cards ---------------- */
  showWon() {
    this.cardOpen = true; AdManager.banner(true);
    $('wAmount').textContent = fmt(Game.banked);
    $('wClose').classList.toggle('hidden', !Game.closeCall);
    $('wBest').classList.toggle('hidden', !Game.newBest);
    const stg = Game.stage != null;
    $('wStars').classList.toggle('hidden', !stg);
    if (stg) { $('wStars').innerHTML = this.starStr(Game.stageStars); for (let k = 0; k < Game.stageStars; k++) setTimeout(() => Sfx.star(k), 250 + k * 220); }
    $('wStarCoins').classList.toggle('hidden', !(stg && Game.newStarCoins > 0));
    if (stg && Game.newStarCoins > 0) $('wStarCoins').textContent = T('newStars', { n: Game.newStarCoins });
    $('wStreak').classList.toggle('hidden', !(Game.streakPct > 0));
    if (Game.streakPct > 0) $('wStreak').textContent = T('streak', { n: Save.d.streak, p: Game.streakPct });
    $('wTime').textContent = Game.holdTime.toFixed(1) + 's';
    $('wMult').textContent = 'x' + Game.maxMult;
    $('wDouble').disabled = Game.banked < 5;
    this.show('won');
    if (Game.unlockedNow != null) { this.toast(T('levelUnlocked', { n: T('lv' + Game.unlockedNow + 'name') })); Game.unlockedNow = null; }
  },
  showBitten() {
    this.cardOpen = true; AdManager.banner(true);
    $('bLost').textContent = fmt(Game.lost);
    $('bRevive').classList.toggle('hidden', Game.reviveUsed || Game.lost < 1);
    $('bStars').classList.toggle('hidden', Game.stage == null);
    if (Game.stage != null) $('bStars').innerHTML = this.starStr(0);
    this.show('bitten');
  },
  /** Leave an end card: count the round (bitten), maybe show interstitial, then go on. */
  leaveCard(next) {
    if (Game.state === ST.Bitten) Game.finishRound(false);
    this.cardOpen = false; this.hideAll();
    AdManager.banner(false);
    AdManager.roundEnd(Save.d.totalGamesPlayed, () => {
      if (next === 'menu') this.toMenu();
      else { Game.mode = 'play'; Game.newRound(); }
    });
  },

  /* ---------------- shop ---------------- */
  openShop() { Sfx.click(); this.show('shop'); this.renderShop(); this.shopAnim(); },
  renderShop() {
    $('shCoins').textContent = fmt(Save.d.coins);
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.shopTab));
    const cat = this.shopTab, list = $('shopList'); list.innerHTML = '';
    for (const it of COSMETICS[cat]) {
      const row = document.createElement('div'); row.className = 'item';
      const c = document.createElement('canvas'); c.width = 100; c.height = 100; this.drawItemIcon(c.getContext('2d'), cat, it);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = T('it_' + it.id);
      const b = document.createElement('button');
      const owned = Save.d.owned[cat].includes(it.id), using = Save.d.equip[cat] === it.id;
      if (using) { b.textContent = T('equipped'); b.className = 'using'; }
      else if (owned) { b.textContent = T('equip'); b.className = 'eq'; }
      else { b.innerHTML = `<i class="coin"></i>${fmt(it.price)}`; if (Save.d.coins < it.price) b.className = 'poor'; }
      b.onclick = () => this.shopAction(cat, it);
      row.append(c, nm, b); list.appendChild(row);
    }
  },
  shopAction(cat, it) {
    const d = Save.d;
    if (d.owned[cat].includes(it.id)) { d.equip[cat] = it.id; Sfx.click(); }
    else if (d.coins >= it.price) { d.coins -= it.price; d.owned[cat].push(it.id); d.equip[cat] = it.id; Sfx.bank(it.price); Haptics.play([0, 30], [0, 160]); }
    else { this.toast(T('notEnough')); return; }
    Save.save(); this.renderShop(); this.renderMenu();
  },
  drawItemIcon(g, cat, it) {
    const grd = g.createLinearGradient(0, 0, 100, 100); grd.addColorStop(0, '#3fc6c0'); grd.addColorStop(1, '#0a4257');
    g.fillStyle = grd; g.fillRect(0, 0, 100, 100);
    if (cat === 'water') { if (it.tint) { g.fillStyle = it.tint.replace(/[\d.]+\)$/, '0.6)'); g.fillRect(0, 0, 100, 100); } drawFishTop(g, 50, 50, -.4, 46, SPECIES.guppy, 1, 1); }
    else if (cat === 'finger') { g.save(); g.scale(1.3, 1.3); drawFingertip(g, 38, 38, it, 0, .9); g.restore(); }
    else {
      for (let i = 0; i < 9; i++) {
        const x = 50 + Math.cos(i * 2.4) * (12 + i * 3.4), y = 50 + Math.sin(i * 2.4) * (12 + i * 3.4), col = it.cols[i % it.cols.length];
        g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 3;
        g.save(); g.translate(x, y); g.rotate(i);
        if (it.shape === 'bubble') { g.strokeStyle = '#fff'; g.fillStyle = hexA(col, .5); g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); }
        else if (it.shape === 'heart') { g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-10, -1, -4, -8, 0, -2); g.bezierCurveTo(4, -8, 10, -1, 0, 6); g.fill(); }
        else if (it.shape === 'star') { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 7, r = k % 2 ? 2.5 : 7; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
        else if (it.shape === 'spark') { g.shadowColor = col; g.shadowBlur = 8; g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.stroke(); }
        else { g.beginPath(); g.moveTo(-6, -2); g.lineTo(5, -4); g.lineTo(6, 3); g.lineTo(-4, 4); g.fill(); }
        g.restore();
      }
    }
  },
  /** Live preview: water tint + fingertip + bait sparkles + a curious fish. */
  shopAnim() {
    const c = $('shopPreview');
    const step = () => {
      if ($('shop').classList.contains('hidden')) return;
      const r = c.getBoundingClientRect(); const w = Math.round(r.width), h = Math.round(r.height);
      if (c.width !== w * 2) { c.width = w * 2; c.height = h * 2; }
      const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
      const t = performance.now() / 1000;
      const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#3fc6c0'); grd.addColorStop(1, '#0a4257');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      const tint = cosmetic('water', Save.d.equip.water).tint; if (tint) { g.fillStyle = tint.replace(/[\d.]+\)$/, '0.55)'); g.fillRect(0, 0, w, h); }
      const fx = w / 2, fy = h / 2;
      for (let i = 0; i < 3; i++) { const a = t * .9 + i * 2.1, rr = 46 + Math.sin(t * 2 + i) * 8; drawFishTop(g, fx + Math.cos(a) * rr, fy + Math.sin(a) * rr * .7, a + Math.PI / 2, 30, SPECIES[['guppy', 'clown', 'tetra'][i]], t * 9 + i, 1); }
      const b = cosmetic('bait', Save.d.equip.bait);
      for (let i = 0; i < 10; i++) {
        const k = ((t * .7 + i / 10) % 1), a = i * 2.4, rr = 10 + k * 40;
        g.globalAlpha = 1 - k; g.fillStyle = b.cols[i % b.cols.length];
        g.beginPath(); g.arc(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr, b.shape === 'bubble' ? 4 : 2.6, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      g.strokeStyle = `rgba(255,255,255,${.6 - (t % 1.2) / 2})`; g.lineWidth = 2; g.beginPath(); g.arc(fx, fy, 24 + (t % 1.2) * 40, 0, 7); g.stroke();
      drawFingertip(g, fx, fy, cosmetic('finger', Save.d.equip.finger), t, .8);
      requestAnimationFrame(step);
    };
    step();
  },
};

/* ---------------- wiring ---------------- */
function bind(id, fn) { $(id).addEventListener('click', e => { e.stopPropagation(); Sfx.ensure(); fn(e); }); }
bind('bPlay', () => UI.play());
bind('lvPrev', () => UI.pick(-1));
bind('lvNext', () => UI.pick(1));
bind('bShop', () => UI.openShop());
bind('shBack', () => { Sfx.click(); UI.show('menu'); UI.renderMenu(); });
bind('mSet', () => { Sfx.click(); $('sPrivacy').classList.toggle('hidden', !AdManager.privacyRequired()); UI.show('settings'); });
bind('sBack', () => { Sfx.click(); UI.show('menu'); });
bind('sPrivacy', () => AdManager.showPrivacy());
bind('mHow', () => { Sfx.click(); UI.showHow(false); });
bind('howOk', () => { Save.d.howSeen = true; Save.save(); if (UI.howThenPlay && UI.howThen) UI.howThen(); else UI.show('menu'); });
bind('bChal', () => UI.openChal());
bind('chBack', () => { Sfx.click(); UI.show('menu'); UI.renderMenu(); });
document.querySelectorAll('[data-ctab]').forEach(b => b.addEventListener('click', () => { UI.chTab = b.dataset.ctab; Sfx.click(); UI.renderChal(); }));
bind('bParty', () => UI.openParty());
bind('ptBack', () => { Sfx.click(); UI.show('menu'); UI.renderMenu(); });
bind('ptStart', () => UI.startParty());
bind('ptPrev', () => { Save.d.partyLv = Math.max(0, Save.d.partyLv - 1); Sfx.click(); UI.renderParty(); });
bind('ptNext', () => { Save.d.partyLv = Math.min(Save.d.unlocked, Save.d.partyLv + 1); Sfx.click(); UI.renderParty(); });
document.querySelectorAll('#ptPlayers button').forEach(b => b.addEventListener('click', () => { Save.d.partyPlayers = +b.dataset.v; Sfx.click(); UI.renderParty(); }));
document.querySelectorAll('#ptRounds button').forEach(b => b.addEventListener('click', () => { Save.d.partyRounds = +b.dataset.v; Sfx.click(); UI.renderParty(); }));
bind('peAgain', () => UI.leaveParty('again'));
bind('peMenu', () => UI.leaveParty('menu'));
bind('bPPause', () => pauseGame());
bind('mMute', () => UI.toggle('mute'));
document.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => UI.toggle(b.dataset.tog)));
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { UI.shopTab = b.dataset.tab; Sfx.click(); UI.renderShop(); }));
$('mLang').addEventListener('change', e => UI.setLang(e.target.value));
$('sLang').addEventListener('change', e => UI.setLang(e.target.value));

bind('bPause', () => pauseGame());
bind('pResume', () => {
  Sfx.click(); UI.hideAll();
  if (Party.active) { Game.mode = 'party'; $('partyHud').classList.remove('hidden'); } else Game.mode = 'play';
});
bind('pMenu', () => { Sfx.click(); UI.toMenu(); });

bind('wDouble', () => {
  if (!AdManager.rewardedReady()) { UI.toast(T('adNotReady')); return; }
  $('wDouble').disabled = true;
  AdManager.showRewarded('double_gold', ok => {
    if (!ok) { $('wDouble').disabled = false; return; }
    Save.d.coins += Game.banked; Game.banked *= 2; Save.save();
    $('wAmount').textContent = fmt(Game.banked); UI.toast(T('doubled')); Sfx.bank(Game.banked); UI.updateHud();
  });
});
bind('wAgain', () => UI.leaveCard('again'));
bind('wMenu', () => UI.leaveCard('menu'));
bind('bRevive', () => {
  if (!AdManager.rewardedReady()) { UI.toast(T('adNotReady')); return; }
  AdManager.showRewarded('revive', ok => {
    if (!ok) return;
    UI.cardOpen = false; UI.hideAll(); AdManager.banner(false);
    Game.revive();
  });
});
bind('bAgain', () => UI.leaveCard('again'));
bind('bMenu', () => UI.leaveCard('menu'));

function pauseGame() {
  if (Game.mode === 'party' && !UI.cardOpen) {
    Party.releaseAll();                          // everyone holding banks
    Game.mode = 'pause'; Sfx.humStop(); Sfx.drumsStop(); Haptics.stop();
    $('partyHud').classList.add('hidden');
    UI.show('pause'); return;
  }
  if (Game.mode !== 'play' || UI.cardOpen) return;
  if (Game.holding) Game.up(Game.pointerId);     // lifting counts - never lose gold to a pause
  Game.mode = 'pause'; Sfx.humStop(); Sfx.drumsStop(); Haptics.stop();
  UI.show('pause');
}

/* Android back button: close overlays first; returns true if handled. */
window.__back = () => {
  if (['shop', 'settings', 'how', 'chal', 'partySetup'].some(id => !$(id).classList.contains('hidden'))) { UI.show('menu'); UI.renderMenu(); return true; }
  if (Party.active && UI.cardOpen) { UI.leaveParty('menu'); return true; }
  if ((Game.mode === 'play' || Game.mode === 'party') && !UI.cardOpen) { pauseGame(); return true; }
  if (Game.mode === 'pause') { UI.toMenu(); return true; }
  if (UI.cardOpen) { UI.leaveCard('menu'); return true; }
  return false;
};
window.__onPause = () => { pauseGame(); if (Sfx) Sfx.drumsStop(); };
window.__onResume = () => { };
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------- boot ---------------- */
(function boot() {
  resize();
  buildSilhouettes();
  UI.pickLv = clamp(Save.d.level || 0, 0, Save.d.unlocked);
  Scene.setLevel(UI.pickLv);
  UI.applyLang();
  UI.toMenu();
  // debug/store-shot hooks: #play, #lv=2
  const h = location.hash;
  const m = h.match(/lv=(\d)/); if (m) { Save.d.unlocked = Math.max(Save.d.unlocked, +m[1]); UI.pickLv = +m[1]; Scene.setLevel(UI.pickLv); UI.renderMenu(); }
  const ms = h.match(/stage=(\d+)/); if (ms) { Save.d.howSeen = true; for (let k = 0; k < +ms[1]; k++) Save.d.stars[k] = Math.max(1, Save.d.stars[k]); UI.playStage(+ms[1]); }
  const mp = h.match(/party=(\d)/); if (mp) { Save.d.partyPlayers = +mp[1]; UI.startParty(); }
  requestAnimationFrame(frame);
})();
