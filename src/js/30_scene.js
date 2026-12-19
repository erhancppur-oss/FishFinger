/* ============================================================
 * Scene: top-down view through the water surface onto the floor.
 * Floor is pre-rendered per level; caustics, plants, motes and the
 * surface glints are animated every frame.
 * ============================================================ */
const Scene = (() => {
  let lv = LEVELS[0], lvIndex = 0;
  let floor = null;               // pre-rendered floor canvas (device px)
  let caus = [];                  // caustic patterns
  let plants = [], anemones = [], neonRings = [], motes = [], rocks = [], vents = [];
  let seed = 1;
  const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const sr = (a, b) => a + srand() * (b - a);

  /* ---------- tileable Worley caustic texture ---------- */
  function causticTexture(size, pts, s0) {
    seed = s0;
    const c = makeCanvas(size, size), g = c.getContext('2d');
    const img = g.createImageData(size, size), d = img.data;
    const P = [];
    for (let i = 0; i < pts; i++) P.push([srand() * size, srand() * size]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let f1 = 1e9, f2 = 1e9;
      for (const p of P) {
        let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]);
        if (dx > size / 2) dx = size - dx;
        if (dy > size / 2) dy = size - dy;
        const dd = dx * dx + dy * dy;
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const e = Math.sqrt(f2) - Math.sqrt(f1);                 // distance to cell edge
      const v = Math.pow(clamp(1 - e / 13, 0, 1), 2.6) * .85;         // bright thin lines
      const i = (y * size + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 245; d[i + 3] = v * 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function initCaustics() {
    if (caus.length) return;
    caus = [causticTexture(180, 16, 7), causticTexture(180, 13, 99)].map(c => ({ c, pat: ctx.createPattern(c, 'repeat') }));
  }

  /* ---------- floor builders ---------- */
  function speckle(g, n, cols, rmin, rmax, alpha = 1) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = alpha * sr(0.4, 1);
      g.fillStyle = cols[Math.floor(srand() * cols.length)];
      g.beginPath(); g.arc(sr(0, W), sr(0, H), sr(rmin, rmax), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  function pebble(g, x, y, r, col) {
    const rot = sr(0, Math.PI);
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(r * .25, r * .3, r, r * .72, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r * 1.1);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, col); gr.addColorStop(1, shade(col, -0.45));
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * .72, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function rock(g, x, y, r, base) {
    const n = 9, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([Math.cos(a) * r * sr(.75, 1.1), Math.sin(a) * r * sr(.7, 1.05)]); }
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + r * .18, p[1] + r * .22) : g.moveTo(p[0] + r * .18, p[1] + r * .22)); g.fill();
    const gr = g.createRadialGradient(-r * .4, -r * .45, r * .1, 0, 0, r * 1.2);
    gr.addColorStop(0, shade(base, 0.35)); gr.addColorStop(0.5, base); gr.addColorStop(1, shade(base, -0.5));
    g.fillStyle = gr; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    // moss / algae speckles
    g.globalAlpha = .35;
    for (let i = 0; i < 18; i++) { g.fillStyle = srand() < .5 ? '#3f7a3a' : shade(base, .2); g.beginPath(); g.arc(sr(-r * .6, r * .6), sr(-r * .6, r * .6), sr(1, r * .12), 0, 7); g.fill(); }
    g.restore(); g.globalAlpha = 1;
  }

  function brainCoral(g, x, y, r, col) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(r * .2, r * .25, r, 0, 7); g.fill();
    const gr = g.createRadialGradient(-r * .3, -r * .3, 2, 0, 0, r);
    gr.addColorStop(0, shade(col, .4)); gr.addColorStop(1, shade(col, -.35));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = shade(col, -.45); g.lineWidth = Math.max(1, r * .06); g.globalAlpha = .7;
    for (let i = 0; i < r / 3; i++) {   // meandering grooves
      let a = sr(0, 7), rr = sr(0, r * .8), px = Math.cos(a) * rr, py = Math.sin(a) * rr, h = sr(0, 7);
      g.beginPath(); g.moveTo(px, py);
      for (let k = 0; k < 6; k++) { h += sr(-1.2, 1.2); px += Math.cos(h) * r * .12; py += Math.sin(h) * r * .12; if (px * px + py * py > r * r * .85) break; g.lineTo(px, py); }
      g.stroke();
    }
    g.restore(); g.globalAlpha = 1;
  }

  function branchCoral(g, x, y, r, col) {
    g.save(); g.translate(x, y); g.lineCap = 'round';
    const arms = Math.floor(sr(5, 8));
    const branch = (len, w, depth) => {
      g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
      g.save(); g.translate(len, 0);
      g.fillStyle = shade(col, .45); g.beginPath(); g.arc(0, 0, w * .62, 0, 7); g.fill();   // polyp tips
      if (depth > 0) { for (const s of [-1, 1]) { g.save(); g.rotate(s * sr(.35, .7)); branch(len * .62, w * .72, depth - 1); g.restore(); } }
      g.restore();
    };
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? col : 'rgba(0,0,0,.3)';
      g.save(); if (!pass) g.translate(r * .15, r * .2);
      seed += 0;
      const keep = seed;
      for (let i = 0; i < arms; i++) { g.save(); g.rotate(i / arms * Math.PI * 2 + sr(-.2, .2)); branch(r * .45, r * .16, 2); g.restore(); }
      g.restore();
      if (!pass) seed = keep;
    }
    g.restore();
  }

  function seaStar(g, x, y, r, col) {
    g.save(); g.translate(x, y); g.rotate(sr(0, 7));
    for (const pass of [0, 1]) {
      g.fillStyle = pass ? col : 'rgba(0,0,0,.3)';
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? r * .38 : r; g.lineTo(Math.cos(a) * rr + (pass ? 0 : 3), Math.sin(a) * rr + (pass ? 0 : 4)); }
      g.closePath(); g.fill();
    }
    g.fillStyle = shade(col, .35);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(Math.cos(a) * r * k * .22, Math.sin(a) * r * k * .22, r * .05, 0, 7); g.fill(); } }
    g.restore();
  }

  function shell(g, x, y, r) {
    g.save(); g.translate(x, y); g.rotate(sr(0, 7));
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 3, r, r * .8, 0, 0, 7); g.fill();
    const gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, '#fff3e4'); gr.addColorStop(1, '#e8b89a');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, r * .8); g.arc(0, 0, r, Math.PI * .8, Math.PI * .2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(160,90,60,.5)'; g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, r * .8); g.lineTo(Math.cos(-Math.PI / 2 + i * .32) * r, Math.sin(-Math.PI / 2 + i * .32) * r); g.stroke(); }
    g.restore();
  }

  function castleTop(g, x, y, s) {
    // aquarium ornament seen from above: square keep + 4 round towers with crenellations
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-s * .55 + 8, -s * .55 + 10, s * 1.1, s * 1.1);
    const stone = (px, py, w, h) => { const gr = g.createLinearGradient(px, py, px + w, py + h); gr.addColorStop(0, '#d8cdb8'); gr.addColorStop(1, '#8f846f'); g.fillStyle = gr; g.fillRect(px, py, w, h); };
    stone(-s * .5, -s * .5, s, s);
    g.fillStyle = '#6d6453'; g.fillRect(-s * .32, -s * .32, s * .64, s * .64);
    g.fillStyle = '#2a2a2a'; g.fillRect(-s * .22, -s * .22, s * .44, s * .44);
    for (const [tx, ty] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cx = tx * s * .5, cy = ty * s * .5, r = s * .2;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(cx + 5, cy + 6, r, 0, 7); g.fill();
      const gr = g.createRadialGradient(cx - r * .3, cy - r * .3, 1, cx, cy, r); gr.addColorStop(0, '#efe6d2'); gr.addColorStop(1, '#8f846f');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.fillStyle = '#5b5345'; g.beginPath(); g.arc(cx, cy, r * .55, 0, 7); g.fill();
      g.fillStyle = '#b03a2e'; g.beginPath(); g.moveTo(cx, cy - r * .5); g.lineTo(cx + r * .45, cy + r * .3); g.lineTo(cx - r * .45, cy + r * .3); g.fill();  // red roof cone
    }
    g.restore();
  }

  function buildFloor() {
    seed = 1234 + lvIndex * 77;
    floor = makeCanvas(W * DPR, H * DPR);
    const g = floor.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const p = lv.pal;
    // base sand/gravel colour with soft light pool in the middle
    const base = g.createRadialGradient(W * .5, H * .42, 10, W * .5, H * .5, Math.max(W, H) * .8);
    base.addColorStop(0, shade(p.sand[2], 0.05)); base.addColorStop(0.6, p.sand[0]); base.addColorStop(1, shade(p.sand[1], -0.3));
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    rocks = []; plants = []; anemones = []; neonRings = []; vents = [];

    if (lv.id === 'tank') {
      // colourful aquarium gravel
      speckle(g, W * H / 60, p.sand, .6, 1.5, .8);
      const cols = ['#e9d6a8', '#c9a66b', '#f2efe6', '#d98c5f', '#b9a184', '#f0c8a0', '#8c7a66', '#e0b48a'];
      sandRipples(g, 'rgba(120,90,40,.10)', 'rgba(255,255,255,.16)');
      for (let c = 0; c < 9; c++) {           // gravel patches, not a carpet
        const cx = sr(0, W), cy = sr(0, H), cr = sr(40, 90);
        for (let i = 0; i < cr * 1.3; i++) { const a = sr(0, 7), d = Math.pow(srand(), .7) * cr; pebble(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, sr(3.5, 7), cols[Math.floor(srand() * cols.length)]); }
      }
      castleTop(g, W * .74, H * .7, Math.min(W, H) * .2);
      rock(g, W * .18, H * .26, 34, '#7c8a92');
      rock(g, W * .26, H * .82, 26, '#8a7d70');
      shell(g, W * .55, H * .2, 10); shell(g, W * .14, H * .58, 8);
      for (let i = 0; i < 4; i++) plantCluster(sr(0, W), sr(0, H), 7, ['#3f9a3a', '#5cc04a', '#2f7a2f']);
      plantCluster(W * .06, H * .45, 9, ['#3f9a3a', '#5cc04a', '#2f7a2f']);
      plantCluster(W * .92, H * .3, 9, ['#4fae3d', '#76d25a', '#2f7a2f']);
    } else if (lv.id === 'reef') {
      speckle(g, W * H / 40, p.sand, .6, 1.6, .7);
      sandRipples(g, 'rgba(120,90,40,.12)', 'rgba(255,255,255,.2)');
      const cc = ['#ff7a8a', '#ffb347', '#c86bff', '#ff5ad1', '#5fd1a0', '#ffd23a'];
      for (let i = 0; i < 6; i++) brainCoral(g, sr(0, W), sr(0, H), sr(22, 42), pick2(cc));
      for (let i = 0; i < 7; i++) branchCoral(g, sr(0, W), sr(0, H), sr(40, 70), pick2(cc));
      for (let i = 0; i < 3; i++) seaStar(g, sr(0, W), sr(0, H), sr(12, 18), pick2(['#ff6a3a', '#ff3a6a', '#ffb03a']));
      for (let i = 0; i < 5; i++) shell(g, sr(0, W), sr(0, H), sr(6, 10));
      for (let i = 0; i < 6; i++) anemones.push({ x: sr(0, W), y: sr(0, H), r: sr(16, 28), col: pick2(['#ff9ad1', '#9affd8', '#ffd59a', '#c9a0ff']), ph: sr(0, 7) });
      for (let i = 0; i < 3; i++) plantCluster(sr(0, W), sr(0, H), 6, ['#3fb08a', '#5fd8a8', '#2a8a6a']);
    } else if (lv.id === 'night') {
      speckle(g, W * H / 45, p.sand, .6, 1.8, .8);
      sandRipples(g, 'rgba(0,0,0,.18)', 'rgba(160,200,255,.08)');
      for (let i = 0; i < 7; i++) rock(g, sr(0, W), sr(0, H), sr(24, 60), '#3a4560');
      for (let i = 0; i < 3; i++) seaStar(g, sr(0, W), sr(0, H), sr(10, 16), '#8a5a7a');
      for (let i = 0; i < 5; i++) plantCluster(sr(0, W), sr(0, H), 8, ['#1f4a4a', '#2a5f55', '#174040']);
    } else if (lv.id === 'wreck') {
      speckle(g, W * H / 45, p.sand, .6, 1.6, .8);
      sandRipples(g, 'rgba(60,50,30,.14)', 'rgba(255,255,255,.12)');
      shipHull(g, W * .56, H * .5, Math.min(W, H) * .9);
      anchor(g, W * .2, H * .78, 46);
      chest(g, W * .78, H * .2, 54);
      for (let i = 0; i < 4; i++) rock(g, sr(0, W), sr(0, H), sr(18, 34), '#6a7068');
      for (let i = 0; i < 4; i++) shell(g, sr(0, W), sr(0, H), sr(6, 9));
      for (let i = 0; i < 5; i++) plantCluster(sr(0, W), sr(0, H), 8, ['#2f7a4f', '#4f9a5a', '#1f5a3a']);
    } else if (lv.id === 'arctic') {
      speckle(g, W * H / 50, p.sand, .6, 1.6, .6);
      for (let i = 0; i < 7; i++) iceSlab(g, sr(0, W), sr(0, H), sr(40, 90));
      for (let i = 0; i < 6; i++) rock(g, sr(0, W), sr(0, H), sr(16, 30), '#8a9aa6');
      for (let i = 0; i < 3; i++) seaStar(g, sr(0, W), sr(0, H), sr(10, 15), '#ff7a4a');
      for (let i = 0; i < 3; i++) plantCluster(sr(0, W), sr(0, H), 6, ['#6a8a5a', '#8aa86a', '#4a6a40']);
    } else if (lv.id === 'abyss') {
      speckle(g, W * H / 40, p.sand, .6, 2, .9);
      for (let i = 0; i < 9; i++) rock(g, sr(0, W), sr(0, H), sr(24, 66), '#262b36');
      for (let i = 0; i < 3; i++) vents.push({ x: sr(W * .1, W * .9), y: sr(H * .15, H * .9), ph: sr(0, 7) });
      for (const v of vents) { g.fillStyle = '#14161c'; g.beginPath(); g.arc(v.x, v.y, 16, 0, 7); g.fill(); g.fillStyle = '#ff6a2a'; g.beginPath(); g.arc(v.x, v.y, 5, 0, 7); g.fill(); }
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(240,240,230,.5)'; g.beginPath(); g.ellipse(sr(0, W), sr(0, H), sr(3, 8), sr(1.5, 3), sr(0, 3), 0, 7); g.fill(); }  // bone-white tube worms
    } else if (lv.id === 'storm') {
      speckle(g, W * H / 45, p.sand, .6, 1.8, .8);
      sandRipples(g, 'rgba(0,0,0,.16)', 'rgba(255,255,255,.1)');
      for (let i = 0; i < 6; i++) rock(g, sr(0, W), sr(0, H), sr(22, 50), '#5a605c');
      for (let i = 0; i < 6; i++) plantCluster(sr(0, W), sr(0, H), 9, ['#3a5a40', '#4a6a48', '#2a4a30']);
    } else {
      // neon: dark gravel with glowing stones
      speckle(g, W * H / 50, p.sand, .6, 1.6, .8);
      for (let i = 0; i < W * H / 400; i++) pebble(g, sr(0, W), sr(0, H), sr(3, 6), pick2(['#4a3888', '#5a46a0', '#3b2a6e']));
      for (let i = 0; i < 40; i++) { g.save(); g.shadowColor = pick2(['#3dfcff', '#ff3dd4', '#d4ff3d']); g.shadowBlur = 10; pebble(g, sr(0, W), sr(0, H), sr(2.5, 4), g.shadowColor); g.restore(); }
      for (let i = 0; i < 4; i++) neonRings.push({ x: sr(0, W), y: sr(0, H), r: sr(26, 60), col: pick2(['#3dfcff', '#ff3dd4', '#d4ff3d', '#ffb13d']), ph: sr(0, 7), arc: sr(3.5, 6.28) });
      for (let i = 0; i < 4; i++) plantCluster(sr(0, W), sr(0, H), 7, ['#ff3dd4', '#3dfcff', '#9b3dff']);
    }
    // vignette = depth falls off at the edges
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,10,25,.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (lv.id === 'tank') {   // glass + silicone seams of the tank in the corners
      g.fillStyle = 'rgba(20,40,40,.55)'; g.fillRect(0, 0, 7, H); g.fillRect(W - 7, 0, 7, H);
      g.fillStyle = 'rgba(200,255,240,.25)'; g.fillRect(7, 0, 2, H); g.fillRect(W - 9, 0, 2, H);
    }
    // motes (plankton / suspended particles)
    motes = [];
    const nm = lv.night ? 90 : 60;
    for (let i = 0; i < nm; i++) motes.push({ x: rand(0, W), y: rand(0, H), z: rand(0.2, 1), ph: rand(0, 7), glow: lv.night && Math.random() < 0.55 });
  }

  function shipHull(g, x, y, L) {
    // the broken deck of a sunken sailing ship, seen from above, lying diagonally
    g.save(); g.translate(x, y); g.rotate(-.55);
    const w = L * .26;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(14, 18, L * .5, w, 0, 0, 7); g.fill();
    g.save(); g.beginPath(); g.ellipse(0, 0, L * .5, w, 0, 0, 7); g.clip();
    for (let i = -8; i <= 8; i++) {                  // deck planks
      const yy = i * w / 8;
      g.fillStyle = shade(i % 2 ? '#6b4a2e' : '#7a5636', sr(-.15, .1)); g.fillRect(-L * .5, yy, L, w / 8 - 1.5);
    }
    g.strokeStyle = 'rgba(30,18,8,.5)'; g.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) { const px = sr(-L * .5, L * .5), py = sr(-w, w); g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + w / 8 - 2); g.stroke(); }
    g.fillStyle = 'rgba(10,20,20,.85)'; g.beginPath(); g.ellipse(L * .18, w * .1, L * .09, w * .35, .3, 0, 7); g.fill();   // hole in the deck
    g.fillStyle = 'rgba(40,90,60,.35)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(sr(-L * .5, L * .5), sr(-w, w), sr(2, 8), 0, 7); g.fill(); }  // algae
    g.restore();
    g.strokeStyle = '#3f2a18'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, L * .5, w, 0, 0, 7); g.stroke();
    g.fillStyle = '#4a3420'; g.beginPath(); g.arc(-L * .12, 0, 9, 0, 7); g.fill();                // mast stump
    g.strokeStyle = '#5a4028'; g.lineWidth = 7; g.beginPath(); g.moveTo(-L * .12, 0); g.lineTo(-L * .62, w * 1.4); g.stroke();  // fallen mast
    g.restore();
  }
  function anchor(g, x, y, r) {
    g.save(); g.translate(x, y); g.rotate(.7); g.lineCap = 'round';
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? '#5a5a58' : 'rgba(0,0,0,.35)'; g.lineWidth = 7;
      const o = pass ? 0 : 5;
      g.beginPath(); g.moveTo(o, -r + o); g.lineTo(o, r * .7 + o); g.stroke();
      g.beginPath(); g.arc(o, r * .1 + o, r * .65, .35, Math.PI - .35); g.stroke();
      g.beginPath(); g.moveTo(-r * .35 + o, -r * .55 + o); g.lineTo(r * .35 + o, -r * .55 + o); g.stroke();
      g.beginPath(); g.arc(o, -r - 6 + o, 7, 0, 7); g.stroke();
    }
    g.fillStyle = 'rgba(160,80,40,.45)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(sr(-6, 6), sr(-r, r), sr(2, 4), 0, 7); g.fill(); }
    g.restore();
  }
  function chest(g, x, y, s) {
    g.save(); g.translate(x, y); g.rotate(.25);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-s / 2 + 7, -s * .35 + 9, s, s * .7);
    const gr = g.createLinearGradient(0, -s * .35, 0, s * .35); gr.addColorStop(0, '#9a6a3a'); gr.addColorStop(1, '#5a3a1e');
    g.fillStyle = gr; g.fillRect(-s / 2, -s * .35, s, s * .7);
    g.fillStyle = '#d9a83a'; g.fillRect(-s / 2, -s * .05, s, 6); g.fillRect(-s * .3, -s * .35, 5, s * .7); g.fillRect(s * .25, -s * .35, 5, s * .7);
    for (let i = 0; i < 9; i++) { g.fillStyle = srand() < .5 ? '#ffd34d' : '#fff1a0'; g.beginPath(); g.arc(sr(-s * .6, s * .6), sr(s * .38, s * .6), sr(3, 5), 0, 7); g.fill(); }   // spilled coins
    g.restore();
  }
  function iceSlab(g, x, y, r) {
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + sr(-.2, .2); pts.push([Math.cos(a) * r * sr(.7, 1.1), Math.sin(a) * r * sr(.7, 1.1)]); }
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(40,90,130,.25)'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + 8, p[1] + 10) : g.moveTo(p[0] + 8, p[1] + 10)); g.fill();
    const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(170,220,245,.85)');
    g.fillStyle = gr; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,190,230,.7)'; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(pts[0][0] * .5, pts[0][1] * .5); g.lineTo(pts[3][0] * .4, pts[3][1] * .4); g.lineTo(pts[5][0] * .6, pts[5][1] * .6); g.stroke();
    g.restore();
  }

  function pick2(a) { return a[Math.floor(srand() * a.length)]; }

  function sandRipples(g, dark, light) {
    for (let y = -20; y < H + 20; y += sr(14, 22)) {
      const amp = sr(3, 7), f = sr(.012, .022), off = sr(0, 7);
      for (const [col, dy] of [[dark, 1.5], [light, -1]]) {
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, y + dy + Math.sin(x * f + off) * amp);
        g.stroke();
      }
    }
  }

  function plantCluster(x, y, n, cols) {
    for (let i = 0; i < n; i++) plants.push({ x: x + sr(-14, 14), y: y + sr(-14, 14), a: sr(0, Math.PI * 2), len: sr(40, 95), w: sr(5, 9), col: cols[Math.floor(srand() * cols.length)], ph: sr(0, 7) });
  }

  /* ---------- per-frame drawing ---------- */
  function drawFloor(t) {
    ctx.drawImage(floor, 0, 0, W, H);
    // animated caustics on the floor: two layers moving in different directions
    const k = lv.id === 'abyss' ? 0.03 : lv.night ? 0.06 : lv.id === 'neon' ? 0.08 : lv.id === 'storm' ? 0.06 : lv.id === 'arctic' ? 0.18 : 0.15;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const c = caus[i], sc = i ? 2.9 : 2.2;
      const ox = (i ? -1 : 1) * t * (i ? 11 : 15), oy = t * (i ? 7 : -9);
      ctx.globalAlpha = k * (0.75 + 0.25 * Math.sin(t * .7 + i * 2));
      ctx.setTransform(DPR * sc, 0, 0, DPR * sc, ox * DPR, oy * DPR);
      ctx.fillStyle = c.pat;
      ctx.fillRect(-ox / sc - 2, -oy / sc - 2, W / sc + 4, H / sc + 4);
    }
    ctx.restore();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function drawPlants(t, fx, fy, holding) {
    // sea-grass blades lying in the current; they bend away from the finger ripple
    ctx.lineCap = 'round';
    for (const p of plants) {
      let sway = Math.sin(t * 1.1 + p.ph) * 0.35 + Math.sin(t * 2.3 + p.ph * 2) * 0.1;
      if (holding) { const d = dist(p.x, p.y, fx, fy); if (d < 160) sway += (1 - d / 160) * Math.sin(t * 6 + p.ph) * .3; }
      const a = p.a + sway, mx = p.x + Math.cos(p.a + sway * .4) * p.len * .55, my = p.y + Math.sin(p.a + sway * .4) * p.len * .55;
      const ex = p.x + Math.cos(a) * p.len, ey = p.y + Math.sin(a) * p.len;
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.moveTo(p.x + 4, p.y + 6); ctx.quadraticCurveTo(mx + 4, my + 6, ex + 4, ey + 6); ctx.stroke();
      ctx.strokeStyle = p.col; ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = p.w * .3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    }
    for (const a of anemones) {
      const n = 16;
      for (let i = 0; i < n; i++) {
        const ang = i / n * Math.PI * 2 + Math.sin(t * 1.4 + a.ph + i) * .12;
        const len = a.r * (0.9 + 0.15 * Math.sin(t * 2 + i + a.ph));
        ctx.strokeStyle = a.col; ctx.lineWidth = 4.5; ctx.globalAlpha = .9;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + Math.cos(ang) * len, a.y + Math.sin(ang) * len); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(a.x + Math.cos(ang) * len, a.y + Math.sin(ang) * len, 2.4, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = shade(a.col, -.3); ctx.beginPath(); ctx.arc(a.x, a.y, a.r * .28, 0, 7); ctx.fill();
    }
    for (const v of vents) {                         // hydrothermal vents: shimmering warm bubbles
      const pulse = .6 + .4 * Math.sin(t * 3 + v.ph);
      const gr = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, 40);
      gr.addColorStop(0, `rgba(255,140,60,${.5 * pulse})`); gr.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(v.x, v.y, 40, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) { const k = (t * .6 + i / 4 + v.ph) % 1; ctx.fillStyle = `rgba(255,220,180,${.5 * (1 - k)})`; ctx.beginPath(); ctx.arc(v.x + Math.sin(t * 2 + i) * 8 * k, v.y - k * 30, 2 + k * 3, 0, 7); ctx.fill(); }
    }
    for (const r of neonRings) {
      const pulse = .55 + .45 * Math.sin(t * 2.2 + r.ph);
      ctx.save(); ctx.shadowColor = r.col; ctx.shadowBlur = 18 * pulse; ctx.strokeStyle = r.col; ctx.lineWidth = 4; ctx.globalAlpha = .5 + .5 * pulse;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, r.ph, r.ph + r.arc); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
  }

  /** Water column between floor and surface: depth tint + god-ray shimmer. */
  function drawWaterColumn(t) {
    const p = lv.pal;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, hexA(p.top, .34)); g.addColorStop(.55, hexA(p.mid, .42)); g.addColorStop(1, hexA(p.bot, .55));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawMotes(dt, t) {
    for (const m of motes) {
      m.x += Math.sin(t * .3 + m.ph) * 6 * dt * m.z + 4 * dt * m.z;
      m.y += Math.cos(t * .25 + m.ph) * 5 * dt * m.z - 2 * dt;
      if (m.x > W + 5) m.x = -5; if (m.y < -5) m.y = H + 5; if (m.y > H + 5) m.y = -5;
      if (m.glow) {
        const tw = .5 + .5 * Math.sin(t * 3 + m.ph * 3);
        ctx.fillStyle = `rgba(120,255,240,${.35 + .55 * tw})`;
        ctx.beginPath(); ctx.arc(m.x, m.y, 1.2 + m.z * 1.4, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,255,255,${.12 + m.z * .22})`;
        ctx.beginPath(); ctx.arc(m.x, m.y, .6 + m.z * 1.2, 0, 7); ctx.fill();
      }
    }
  }

  /** Surface glints: faint moving highlights of the wavy surface (on top of everything). */
  function drawSurface(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = lv.night ? 0.03 : lv.storm ? 0.12 : 0.07;
    const c = caus[1], sc = 5.5, ox = t * 6, oy = t * 4;
    ctx.setTransform(DPR * sc, 0, 0, DPR * sc, ox * DPR, oy * DPR);
    ctx.fillStyle = c.pat; ctx.fillRect(-ox / sc - 2, -oy / sc - 2, W / sc + 4, H / sc + 4);
    ctx.restore();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  return {
    get lv() { return lv; }, get index() { return lvIndex; },
    setLevel(i) { lvIndex = i; lv = LEVELS[i]; initCaustics(); if (W) buildFloor(); },
    rebuild() { initCaustics(); buildFloor(); },
    drawFloor, drawPlants, drawWaterColumn, drawMotes, drawSurface,
  };
})();

/* ---------- colour helpers ---------- */
function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function hexA(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
function shade(h, k) {
  const [r, g, b] = hexRgb(h);
  const f = v => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
resizeHooks.push(() => Scene.rebuild());
