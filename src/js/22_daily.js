/* ============================================================
 * Daily tasks - 3 new goals every day, chosen with the date as seed.
 * Progress events come from the game (Daily.ev). Rewards are claimed
 * on the Challenges screen; finishing all three opens a bonus chest.
 * ============================================================ */
const Daily = {
  today() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); },

  ensure() {
    const day = this.today(), sd = Save.d;
    if (sd.daily && sd.daily.day === day) return sd.daily;
    let seed = day * 2654435761 % 2147483647 || 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const pool = DAILY_POOL.slice(), tasks = [];
    while (tasks.length < 3 && pool.length) {
      const def = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const gi = Math.floor(rnd() * def.goals.length);
      tasks.push({ id: def.id, goal: def.goals[gi], tier: gi, prog: 0, claimed: false });
    }
    sd.daily = { day, tasks, bonus: false };
    Save.save();
    return sd.daily;
  },

  /** Progress event: count types add up, "max" types keep the best single value. */
  ev(id, val = 1) {
    const d = this.ensure();
    let changed = false;
    for (const t of d.tasks) {
      if (t.id !== id || t.prog >= t.goal) continue;
      const def = DAILY_POOL.find(p => p.id === id);
      const before = t.prog;
      t.prog = def.max ? Math.max(t.prog, val) : t.prog + val;
      t.prog = Math.min(t.prog, t.goal);
      if (t.prog !== before) changed = true;
      if (before < t.goal && t.prog >= t.goal) {
        UI.toast('✅ ' + T('taskDone'));
        Sfx.star(2);
      }
    }
    if (changed) { Save.save(); UI.updateBadge && UI.updateBadge(); }
  },

  reward(t) { return DAILY_REWARD[Math.min(t.tier, DAILY_REWARD.length - 1)]; },
  claimable() { const d = this.ensure(); return d.tasks.some(t => t.prog >= t.goal && !t.claimed) || (this.allDone() && !d.bonus); },
  allDone() { return this.ensure().tasks.every(t => t.claimed); },

  claim(i) {
    const d = this.ensure(), t = d.tasks[i];
    if (!t || t.claimed || t.prog < t.goal) return 0;
    t.claimed = true;
    const n = this.reward(t);
    Save.d.coins += n; Save.save();
    return n;
  },
  claimBonus() {
    const d = this.ensure();
    if (d.bonus || !this.allDone()) return 0;
    d.bonus = true; Save.d.coins += DAILY_BONUS; Save.save();
    return DAILY_BONUS;
  },

  /** Hours until the tasks refresh. */
  hoursLeft() { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return Math.max(1, Math.ceil((m - n) / 3600000)); },
  text(t) { return T('d_' + t.id, { n: t.goal }); },
};
