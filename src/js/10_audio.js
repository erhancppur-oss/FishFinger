/* ============================================================
 * Procedural audio (Web Audio API) - no sound files needed.
 * Every sound is synthesized: underwater ambience, "blup", nibble
 * crunches, deep hum, heartbeat, accelerating drums, the SNAP.
 * ============================================================ */
const Sfx = (() => {
  let ac = null, master = null, comp = null, noiseBuf = null;
  let amb = null, hum = null, drumTimer = null;

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4;
      master = ac.createGain();
      master.gain.value = Save.d.mute ? 0 : 0.9;
      master.connect(comp); comp.connect(ac.destination);
      // 2 s of white noise shared by all noisy sounds
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      startAmbient();
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }

  function setMute(m) { if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.05); }

  /** Simple oscillator voice with pitch slide and exponential decay. */
  function tone(freq, dur, opt = {}) {
    if (!ac) return;
    const t = ac.currentTime + (opt.delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t + (opt.slide || dur));
    const v = opt.vol == null ? 0.3 : opt.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opt.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opt.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; node.connect(f); node = f; }
    node.connect(g); g.connect(opt.out || master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Filtered noise burst. */
  function noise(dur, opt = {}) {
    if (!ac) return;
    const t = ac.currentTime + (opt.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    s.playbackRate.value = opt.rate || 1;
    const f = ac.createBiquadFilter();
    f.type = opt.filter || 'bandpass'; f.frequency.setValueAtTime(opt.freq || 1000, t); f.Q.value = opt.q || 1;
    if (opt.to) f.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
    const g = ac.createGain(), v = opt.vol == null ? 0.3 : opt.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opt.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(opt.out || master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  /* ---- continuous underwater ambience: brown-ish rumble + random bubbles ---- */
  function startAmbient() {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.35;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 0.7;
    const g = ac.createGain(); g.gain.value = 0.16;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 0.09; lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    s.connect(f); f.connect(g); g.connect(master); s.start();
    amb = { g, f };
    (function bubbleLoop() {
      if (!document.hidden && Math.random() < 0.7) bubble(rand(0.3, 1));
      setTimeout(bubbleLoop, rand(500, 2200));
    })();
  }

  function bubble(size = 1) {
    // rising sine chirp = a bubble detaching
    const f0 = rand(380, 700) / size;
    tone(f0, 0.09, { to: f0 * 2.4, vol: 0.05 * size, slide: 0.08 });
  }

  /* ---- deep hum while a shadow passes (fades in / out) ---- */
  function humStart(dark = 1) {
    if (!ac || hum) return;
    const t = ac.currentTime;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator();
    o1.type = 'sawtooth'; o1.frequency.value = 43; o2.type = 'sine'; o2.frequency.value = 64.5;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * dark, t + 0.9);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
    o1.start(); o2.start();
    hum = { o1, o2, g, f };
  }
  function humStop() {
    if (!hum) return;
    const h = hum; hum = null;
    const t = ac.currentTime;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t);
    h.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    h.o1.stop(t + 0.9); h.o2.stop(t + 0.9);
  }
  function humBend(up) { if (hum) { hum.f.frequency.setTargetAtTime(up ? 420 : 180, ac.currentTime, 0.1); hum.o1.frequency.setTargetAtTime(up ? 55 : 43, ac.currentTime, 0.2); } }

  /* ---- heartbeat: lub-dub ---- */
  function heartbeat(vol = 0.5) {
    tone(62, 0.16, { to: 40, vol, lp: 200 });
    tone(55, 0.14, { to: 36, vol: vol * 0.75, lp: 200, delay: 0.17 });
  }

  /* ---- accelerating drum roll for the shark attack ---- */
  function drumsStart(windowSec) {
    drumsStop();
    const t0 = performance.now();
    let n = 0;
    const hit = () => {
      const el = (performance.now() - t0) / 1000, p = clamp(el / windowSec, 0, 1);
      tone(110 + p * 50, 0.12, { to: 60, vol: 0.35 + p * 0.25, lp: 900 });
      noise(0.05, { freq: 2500, q: 0.8, vol: 0.08 + p * 0.1 });
      if (n++ % 2 === 0) heartbeat(0.25 + p * 0.3);
      drumTimer = setTimeout(hit, lerp(170, 55, p));
    };
    hit();
  }
  function drumsStop() { if (drumTimer) { clearTimeout(drumTimer); drumTimer = null; } }

  return {
    ensure, setMute, bubble, humStart, humStop, humBend, heartbeat, drumsStart, drumsStop,
    /** Finger touches water: plop + ring. */
    blup() {
      tone(520, 0.16, { to: 180, vol: 0.32, slide: 0.12 });
      tone(900, 0.08, { to: 1800, vol: 0.06, delay: 0.05 });
      noise(0.12, { filter: 'lowpass', freq: 900, vol: 0.12 });
    },
    /** Fish nibbling: tiny crunchy clicks. */
    nibble(pitch = 1) {
      for (let i = 0; i < 2; i++) noise(0.03, { freq: rand(2800, 4200) * pitch, q: 6, vol: 0.12, delay: i * rand(0.03, 0.06) });
      tone(1400 * pitch, 0.03, { vol: 0.04, type: 'triangle' });
    },
    coin(p = 1) {
      tone(1318 * p, 0.12, { vol: 0.09, type: 'triangle' });
      tone(1976 * p, 0.18, { vol: 0.07, type: 'triangle', delay: 0.05 });
    },
    rare() { [988, 1319, 1661, 1976].forEach((f, i) => tone(f, 0.25, { vol: 0.08, type: 'triangle', delay: i * 0.06 })); },
    multUp(level) { const base = [0, 523, 659, 784, 1046][level] || 523; tone(base, 0.18, { vol: 0.12, type: 'square', lp: 2400 }); tone(base * 1.5, 0.25, { vol: 0.1, type: 'square', lp: 2400, delay: 0.08 }); },
    /** Shark realised it's a miss - gulp of water. */
    gulp() { tone(160, 0.3, { to: 70, vol: 0.35, lp: 500 }); noise(0.35, { filter: 'lowpass', freq: 700, to: 200, vol: 0.25 }); },
    /** The SNAP: jaw clap + glass crack + foam. */
    snap() {
      noise(0.08, { filter: 'highpass', freq: 1800, vol: 0.6 });
      tone(180, 0.25, { to: 45, vol: 0.7, lp: 700 });
      tone(90, 0.5, { to: 30, vol: 0.5, lp: 300, delay: 0.02 });
      for (let i = 0; i < 9; i++) noise(0.04, { filter: 'highpass', freq: rand(3000, 7000), vol: rand(0.12, 0.3), delay: 0.04 + i * rand(0.012, 0.03) });
      noise(0.9, { filter: 'bandpass', freq: 1200, to: 300, q: 0.6, vol: 0.25, delay: 0.08 });
    },
    closeCall() {
      noise(0.4, { filter: 'bandpass', freq: 600, to: 3000, q: 1.2, vol: 0.2 });
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, { vol: 0.1, type: 'triangle', delay: 0.15 + i * 0.07 }));
    },
    bank(amount) {
      const n = clamp(Math.round(Math.log2(1 + amount)), 3, 10);
      for (let i = 0; i < n; i++) tone(rand(1500, 2300), 0.1, { vol: 0.06, type: 'triangle', delay: i * 0.045 });
      tone(523, 0.3, { vol: 0.12, type: 'triangle', delay: n * 0.045 });
      tone(784, 0.4, { vol: 0.12, type: 'triangle', delay: n * 0.045 + 0.08 });
    },
    dolphin() { for (let i = 0; i < 3; i++) tone(rand(2200, 3000), 0.12, { to: rand(3800, 5200), vol: 0.06, delay: i * 0.14 }); },
    zap() { for (let i = 0; i < 6; i++) tone(rand(90, 140), 0.05, { type: 'square', vol: 0.12, lp: 3000, delay: i * 0.04 }); noise(0.3, { filter: 'highpass', freq: 4000, vol: 0.12 }); },
    crackle() { for (let i = 0; i < 5; i++) noise(0.025, { filter: 'highpass', freq: rand(5000, 8000), vol: 0.06, delay: i * rand(0.03, 0.12) }); },
    shock() { tone(70, 0.5, { type: 'sawtooth', vol: 0.3, lp: 1600 }); for (let i = 0; i < 12; i++) noise(0.03, { filter: 'highpass', freq: 5000, vol: 0.2, delay: i * 0.035 }); },
    whoosh(vol = 0.2) { noise(0.5, { filter: 'bandpass', freq: 300, to: 1400, q: 0.8, vol }); },
    click() { tone(880, 0.05, { vol: 0.08, type: 'triangle' }); },
    /** Feeding frenzy: rising sparkly arpeggio over a bubbly swell. */
    frenzy() {
      noise(0.7, { filter: 'bandpass', freq: 500, to: 2600, q: 0.9, vol: 0.16 });
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.22, { vol: 0.09, type: 'triangle', delay: i * 0.055 }));
      for (let i = 0; i < 6; i++) bubble(rand(0.4, 0.9));
    },
    pearl() { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.35, { vol: 0.08, type: 'sine', delay: i * 0.07 })); tone(3136, 0.5, { vol: 0.04, delay: 0.2 }); },
    /** Distant thunder: crack + long low rumble. */
    thunder() {
      noise(0.12, { filter: 'highpass', freq: 2500, vol: 0.25 });
      noise(2.2, { filter: 'lowpass', freq: 380, to: 60, vol: 0.5, delay: 0.05, rate: 0.6 });
      tone(48, 1.6, { to: 30, vol: 0.3, lp: 160, delay: 0.08 });
    },
    ink() { noise(0.45, { filter: 'lowpass', freq: 600, to: 120, vol: 0.3 }); tone(140, 0.3, { to: 60, vol: 0.2, lp: 400 }); },
    /** Orca call: long gliding whistle. */
    orca() { tone(900, 0.9, { to: 1500, vol: 0.06, slide: 0.5, attack: 0.1 }); tone(1500, 0.6, { to: 700, vol: 0.05, delay: 0.55, attack: 0.08 }); },
    anglerSnap() { noise(0.06, { filter: 'highpass', freq: 2000, vol: 0.4 }); tone(150, 0.2, { to: 50, vol: 0.4, lp: 600 }); },
    go() { tone(659, 0.12, { vol: 0.14, type: 'square', lp: 2500 }); tone(988, 0.3, { vol: 0.14, type: 'square', lp: 2500, delay: 0.1 }); },
    tick() { tone(1200, 0.04, { vol: 0.07, type: 'triangle' }); },
    fanfare() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, { vol: 0.11, type: 'triangle', delay: i * 0.11 })); },
    star(i = 0) { tone(880 * Math.pow(1.26, i), 0.3, { vol: 0.12, type: 'triangle' }); tone(1760 * Math.pow(1.26, i), 0.2, { vol: 0.05, delay: 0.05 }); },
  };
})();
