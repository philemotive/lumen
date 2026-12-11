// the arena: a living scene behind the fight, one per world (ice, water, earth, wood, fire, storm, toxic, void, core).
// drawn on a canvas that lives on between renders, so snow keeps falling while the page is rebuilt.
// layers: bg (still, far) → back (moving, far) → fg (still, near) → front (moving, near) → bursts.

const SC = { cv: null, ctx: null, ov: null, octx: null, w: 0, h: 0, dpr: 1, id: null, bg: null, fg: null, P: null, raf: 0, last: 0, t: 0, flash: 0, bursts: [], mood: { angry: 0, boss: false }, drawn: false, plateKey: null, ovDirty: false };
const SC_MAP = { terminal: 'core', forest: 'wood', coast: 'water', plains: 'earth', canyon: 'fire', peaks: 'ice', fortress: 'storm', void: 'void' };

/* ------------------------------------------------------------------ helpers */
const scRng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const scHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const scGust = t => Math.pow(0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1.3), 3);
const scMesa = v => Math.max(0, Math.min(1, (v + 0.15) * 2.4));
function scLin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
const scSoftC = {};
function scSoft(rgb) {
  if (scSoftC[rgb]) return scSoftC[rgb];
  const o = document.createElement('canvas'); o.width = o.height = 64;
  const c = o.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.3, `rgba(${rgb},.5)`); g.addColorStop(0.65, `rgba(${rgb},.12)`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return (scSoftC[rgb] = o);
}
const scBandC = {};
function scBand(rgb) {
  if (scBandC[rgb]) return scBandC[rgb];
  const o = document.createElement('canvas'); o.width = 4; o.height = 128;
  const c = o.getContext('2d');
  c.fillStyle = scLin(c, 0, 0, 0, 128, [[0, `rgba(${rgb},0)`], [0.7, `rgba(${rgb},1)`], [1, `rgba(${rgb},0)`]]); c.fillRect(0, 0, 4, 128);
  return (scBandC[rgb] = o);
}
function scBlob(c, rgb, x, y, r, a) { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(scSoft(rgb), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }
function scEll(c, rgb, x, y, rx, ry, a) { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(scSoft(rgb), x - rx, y - ry, 2 * rx, 2 * ry); c.globalAlpha = 1; }
function scWave(r, n = 4) { const k = []; for (let i = 0; i < n; i++) k.push([r() * 6.283, (0.6 + r()) * Math.pow(2, i), 1 / Math.pow(1.8, i)]); return x => k.reduce((s, [p, f, a]) => s + a * Math.sin(x * f + p), 0) / 1.6; }
function scLand(c, w, h, yOf, fill) { c.beginPath(); c.moveTo(-5, h + 5); for (let x = -5; x <= w + 5; x += 3) c.lineTo(x, yOf(x)); c.lineTo(w + 5, h + 5); c.closePath(); c.fillStyle = fill; c.fill(); }
function scLine(c, w, yOf, step = 4) { c.beginPath(); for (let x = 0; x <= w; x += step) x ? c.lineTo(x, yOf(x)) : c.moveTo(x, yOf(x)); c.stroke(); }
function scStar(c, x, y, r, a, rgb = '255,255,255') {
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.strokeStyle = `rgb(${rgb})`; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
  c.drawImage(scSoft(rgb), x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4); c.restore();
}
function scHaze(c, src, t, y0, y1, w) {
  if (!src) return; const d = SC.dpr;
  for (let y = y0; y < y1; y += 3) c.drawImage(src, 0, y * d, src.width, 3 * d, Math.sin(t * 4 + y * 0.35) * 0.7, y, w, 3);
}
// grass, plants and vines that move in the wind
function scGrassGen(r, w, h, y0, n, cols, tufts) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let x = r() * w, y = y0 + r() * (h - y0 - 2);
    if (tufts) { x = [0.03, 0.22, 0.45, 0.68, 0.93][i % 5] * w + (r() - 0.5) * 30; y = y0 + 10 + (i % 5) * 5 + r() * 10; }
    const near = Math.max(0, (y - y0) / (h - y0));
    out.push({ x, y, h: (7 + r() * 14) * (0.7 + near * 0.9), w: 0.9 + r() * 1.2 + near, col: cols[(r() * cols.length) | 0], ph: r() * 6, fl: null });
  }
  return out.sort((a, b) => a.y - b.y);
}
function scGrass(c, list, t, wind) {
  for (const b of list) {
    const sw = Math.sin(t * 1.9 - b.x * 0.014 + b.ph) * 0.14 + wind * (0.55 + 0.45 * Math.sin(t * 2.6 - b.x * 0.03)) * 0.55;
    const dx = sw * b.h, tx = b.x + dx, ty = b.y - b.h * (1 - Math.abs(sw) * 0.18);
    c.fillStyle = b.col; c.beginPath(); c.moveTo(b.x - b.w, b.y);
    c.quadraticCurveTo(b.x + dx * 0.25, b.y - b.h * 0.6, tx, ty);
    c.quadraticCurveTo(b.x + dx * 0.25 + b.w * 0.6, b.y - b.h * 0.6, b.x + b.w, b.y); c.closePath(); c.fill();
    if (b.fl) { c.fillStyle = b.fl; c.beginPath(); c.arc(tx, ty, 2.1, 0, 6.283); c.fill(); }
  }
}
function scVine(c, x0, n, seg, t, ph, col, leaf, wind) {
  let x = x0, y = -4; const pts = [];
  c.strokeStyle = col; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y);
  for (let i = 0; i < n; i++) { const a = Math.PI / 2 + Math.sin(t * 1.1 + ph - i * 0.3) * 0.035 * i + wind * 0.03 * i; x += Math.cos(a) * seg; y += Math.sin(a) * seg; c.lineTo(x, y); pts.push([x, y, a]); }
  c.stroke(); c.fillStyle = leaf;
  pts.forEach(([px, py, a], i) => { if (i < 1) return; const s = i % 2 ? 1 : -1, L = 7 * (1 - i / (n + 6)); c.save(); c.translate(px, py); c.rotate(a + s * 1.1 + Math.sin(t * 2 + i + ph) * 0.12); c.beginPath(); c.ellipse(L * 0.6, 0, L * 0.65, L * 0.26, 0, 0, 6.283); c.fill(); c.restore(); });
}
function scLeaf(w, h, r, any) { return { x: r() * w, y: any ? r() * h : -10, rot: r() * 6, spin: (r() - 0.5) * 4, ph: r() * 9, s: 3 + r() * 2.5, col: ['#84cc16', '#a3e635', '#eab308', '#f97316', '#65a30d'][(r() * 5) | 0] }; }
function scLeafStep(c, l, t, dt, w, h, wind) {
  l.x += (wind * 0.5 + Math.sin(t * 1.6 + l.ph) * 22) * dt; l.y += (16 + Math.sin(t * 2.1 + l.ph) * 12) * dt; l.rot += l.spin * dt;
  if (l.y > h + 10 || l.x > w + 20) Object.assign(l, scLeaf(w, h, Math.random, false), { x: Math.random() * w * 1.1 - w * 0.2 });
  c.save(); c.translate(l.x, l.y); c.rotate(l.rot); c.scale(1, Math.max(0.15, Math.abs(Math.cos(t * 2.6 + l.ph))));
  c.fillStyle = l.col; c.beginPath(); c.ellipse(0, 0, l.s, l.s * 0.45, 0, 0, 6.283); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-l.s, 0); c.lineTo(l.s, 0); c.stroke(); c.restore();
}
// shapes
function scShard(c, x, yb, ww, hh, r) {
  const tx = x + (r() - 0.5) * ww * 0.5, ty = yb - hh;
  c.beginPath(); c.moveTo(x - ww / 2, yb); c.lineTo(tx - ww * 0.14, ty + hh * 0.2); c.lineTo(tx, ty); c.lineTo(tx + ww * 0.1, ty + hh * 0.14); c.lineTo(x + ww / 2, yb); c.closePath();
  c.fillStyle = scLin(c, x - ww / 2, 0, x + ww / 2, 0, [[0, 'rgba(230,248,255,.95)'], [0.48, 'rgba(150,210,240,.92)'], [0.5, 'rgba(70,140,190,.92)'], [1, 'rgba(32,82,130,.95)']]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, yb); c.stroke();
}
function scCoral(c, x, y, len, a, d, r, rgb) {
  if (d <= 0 || len < 3) return;
  const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  c.strokeStyle = `rgba(${rgb},${0.3 + d * 0.1})`; c.lineWidth = d * 1.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
  scCoral(c, x2, y2, len * 0.7, a - 0.5 + (r() - 0.5) * 0.3, d - 1, r, rgb); scCoral(c, x2, y2, len * 0.7, a + 0.5 + (r() - 0.5) * 0.3, d - 1, r, rgb);
}
function scKelp(c, k, t) {
  let x = k.x, y = k.y; const pts = [[x, y]];
  for (let i = 1; i <= k.n; i++) { const a = -Math.PI / 2 + Math.sin(t * 0.9 + k.ph - i * 0.32) * 0.04 * i + 0.012 * i * Math.sin(k.ph); x += Math.cos(a) * k.seg; y += Math.sin(a) * k.seg; pts.push([x, y]); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = k.back ? 'rgba(18,85,66,.75)' : '#1d7346'; c.lineWidth = k.back ? 2 : 3;
  c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
  c.fillStyle = k.back ? 'rgba(24,104,78,.75)' : '#2a9459';
  for (let i = 2; i < pts.length; i++) {
    const [px, py] = pts[i], [qx, qy] = pts[i - 1], ang = Math.atan2(py - qy, px - qx), s = i % 2 ? 1 : -1, L = (k.back ? 7 : 11) * (1 - i / (pts.length + 4));
    c.save(); c.translate(px, py); c.rotate(ang + s * 0.9 + Math.sin(t * 1.5 + i + k.ph) * 0.18); c.beginPath(); c.ellipse(L * 0.55, 0, L * 0.6, L * 0.22, 0, 0, 6.283); c.fill(); c.restore();
  }
}
function scFish(c, x, y, dir, s, ph) {
  c.beginPath(); c.ellipse(x, y, s * 1.6, s * 0.6, 0, 0, 6.283); c.fill();
  const tx = x - dir * s * 1.4, wag = Math.sin(ph) * s * 0.35;
  c.beginPath(); c.moveTo(tx, y); c.lineTo(tx - dir * s, y - s * 0.6 + wag); c.lineTo(tx - dir * s, y + s * 0.6 + wag); c.closePath(); c.fill();
}
function scCactus(c, x, yb, hh) {
  c.fillStyle = '#4a230d';
  const rr = (x0, y0, ww, h2) => { c.beginPath(); if (c.roundRect) c.roundRect(x0, y0, ww, h2, ww / 2); else c.rect(x0, y0, ww, h2); c.fill(); };
  rr(x - 5, yb - hh, 10, hh); rr(x - 17, yb - hh * 0.66, 7, hh * 0.32); rr(x - 17, yb - hh * 0.4, 15, 6); rr(x + 10, yb - hh * 0.8, 7, hh * 0.36); rr(x + 2, yb - hh * 0.5, 15, 6);
}
let scWeedS = null;
function scWeed(c, x, y, r, a) {
  if (!scWeedS) { const o = document.createElement('canvas'); o.width = o.height = 64; const q = o.getContext('2d'); q.strokeStyle = 'rgba(120,70,25,.9)'; q.lineWidth = 1.2; for (let i = 0; i < 28; i++) { q.beginPath(); q.arc(32 + (Math.random() - 0.5) * 16, 32 + (Math.random() - 0.5) * 16, 5 + Math.random() * 13, Math.random() * 6, Math.random() * 6 + 2); q.stroke(); } scWeedS = o; }
  c.save(); c.translate(x, y); c.rotate(a); c.drawImage(scWeedS, -r, -r, 2 * r, 2 * r); c.restore();
}
function scForest(c, w, base, s, col, r, step, near) {
  c.fillStyle = col;
  for (let x = -20; x < w + 30; x += step * (0.6 + r() * 0.8)) {
    if (near && x > w * 0.17 && x < w * 0.8) continue;
    const hh = (60 + r() * 70) * s;
    if (r() < 0.55) {
      for (let k = 0; k < 4; k++) { const ty = base - hh + k * hh * 0.2, bw = hh * (0.14 + k * 0.07); c.beginPath(); c.moveTo(x, ty - hh * 0.08); c.lineTo(x - bw, ty + hh * 0.26); c.lineTo(x + bw, ty + hh * 0.26); c.closePath(); c.fill(); }
      c.fillRect(x - 2 * s, base - hh * 0.15, 4 * s, hh * 0.15 + 4);
    } else {
      c.fillRect(x - 2.5 * s, base - hh * 0.5, 5 * s, hh * 0.5 + 4);
      for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + (r() - 0.5) * hh * 0.45, base - hh * 0.64 + (r() - 0.5) * hh * 0.35, hh * (0.15 + r() * 0.12), 0, 6.283); c.fill(); }
    }
  }
}
function scDeadTree(c, x, y, len, a, d, r, col) {
  if (d <= 0) return;
  const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = d * 1.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * len * 0.6, (y + y2) / 2, x2, y2); c.stroke();
  const n = d > 3 ? 2 : 1 + (r() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) scDeadTree(c, x2, y2, len * (0.55 + r() * 0.2), a + (r() - 0.5) * 1.5, d - 1, r, col);
}
function scBolt(x, y0, y1) {
  const segs = [];
  const run = (x, y, ang, len, main, depth) => {
    const seg = [[x, y]]; seg.main = main; let n = 0;
    while (y < y1 && n < 40) {
      ang = Math.PI / 2 + (Math.random() - 0.5) * 1.1 + (ang - Math.PI / 2) * 0.3;
      const l = len * (0.6 + Math.random() * 0.8); x += Math.cos(ang) * l; y += Math.sin(ang) * l; seg.push([x, y]); n++;
      if (depth < 2 && Math.random() < 0.2) run(x, y, ang + (Math.random() < 0.5 ? -0.7 : 0.7), len * 0.7, false, depth + 1);
      if (!main && n > 5 + Math.random() * 6) break;
    }
    segs.push(seg);
  };
  run(x, y0, Math.PI / 2, 14, true, 0);
  return segs;
}
function scClouds(w, h) {
  const k = w + 'x' + h;
  if (SC.cloud && SC.cloud.k === k) return SC.cloud.c;
  const o = document.createElement('canvas'); o.width = w; o.height = Math.round(h * 0.5); const c = o.getContext('2d'), r = scRng(77);
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h * 0.28, rr = 30 + r() * 60, col = r() < 0.5 ? '42,50,68' : '28,34,48'; for (const dx of [-w, 0, w]) scEll(c, col, x + dx, y, rr * 1.6, rr * 0.7, 0.55); }
  SC.cloud = { k, c: o };
  return o;
}
function scGear(c, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, rr = (i >> 1) % 2 ? r : r * 1.2; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
function scIsland(s, seed) {
  const r = scRng(seed), d = SC.dpr, o = document.createElement('canvas'); o.width = s * 5 * d; o.height = s * 5 * d;
  const c = o.getContext('2d'); c.scale(d, d);
  const cx = s * 2.5, cy = s * 1.6;
  c.fillStyle = scLin(c, 0, cy, 0, cy + s * 2.2, [[0, '#3b2566'], [1, '#0c0618']]);
  c.beginPath(); c.moveTo(cx - s * 1.6, cy); for (let i = 0; i <= 10; i++) { const k = i / 10; c.lineTo(cx - s * 1.6 + k * s * 3.2, cy + Math.sin(k * Math.PI) * s * (1.1 + r() * 0.9)); } c.closePath(); c.fill();
  c.fillStyle = '#6d48b0'; c.fillRect(cx - s * 1.6, cy - 1.5, s * 3.2, 2.5);
  for (let i = 0; i < 3; i++) { const x = cx - s + r() * s * 2, hh = s * (0.5 + r() * 0.9); c.fillStyle = scLin(c, x - 3, 0, x + 3, 0, [[0, '#f5e8ff'], [1, '#a35ce6']]); c.beginPath(); c.moveTo(x - 3, cy); c.lineTo(x, cy - hh); c.lineTo(x + 3, cy); c.fill(); }
  return o;
}
function scDisk(c, x, y, t, front) {
  for (let a = 0; a < 6.283; a += 0.09) {
    const s = Math.sin(a); if (front ? s < 0 : s >= 0) continue;
    const b = (0.3 + 0.7 * (0.5 + 0.5 * Math.cos(a))) * (0.85 + 0.15 * Math.sin(a * 7 - t * 3));
    const p = q => [x + Math.cos(q) * 62, y + Math.sin(q) * 13];
    const [x1, y1] = p(a), [x2, y2] = p(a + 0.1);
    c.strokeStyle = `rgba(190,110,255,${b * 0.35})`; c.lineWidth = 8; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = `rgba(255,215,170,${b})`; c.lineWidth = 2.2; c.stroke();
  }
}

/* ------------------------------------------------------------------ the worlds */
const SC_CORE_SKY = [[0, '#03010d'], [0.5, '#170a3a'], [0.85, '#4a0f5e'], [1, '#8a1a6e']];
const SC_SCENES = {
  ice: { acc: '#7dd3fc', burst: { cols: ['255,255,255', '186,230,253', '125,211,252'], g: 160, shape: 'shard' },
    init(P, w, h, r) {
      const G = h - 52;
      P.flakes = Array.from({ length: Math.round(w / 4.5) }, () => ({ x: r() * w, y: r() * h, z: 0.35 + r() * 1.05, ph: r() * 9 }));
      P.glints = Array.from({ length: 18 }, () => ({ x: r() * w, y: G + 8 + r() * 40, ph: r() * 9, s: 0.6 + r() }));
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, h, [[0, '#02040c'], [0.42, '#0a2140'], [0.75, '#155a7a'], [1, '#2b86a8']]); c.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; const s = r() < 0.1 ? 1.6 : 0.9; c.fillRect(r() * w, r() * G * 0.7, s, s); }
      scBlob(c, '200,235,255', w * 0.8, 42, 95, 0.35); c.fillStyle = '#eef7ff'; c.beginPath(); c.arc(w * 0.8, 42, 17, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(150,180,210,.35)'; c.beginPath(); c.arc(w * 0.8 - 5, 38, 4, 0, 6.283); c.arc(w * 0.8 + 6, 47, 2.5, 0, 6.283); c.fill();
    },
    fg(c, w, h, r) {
      const G = h - 52, f1 = scWave(r), f2 = scWave(r), f3 = scWave(r);
      scLand(c, w, h, x => G - 46 - 80 * (1 - Math.abs(f1(x * 0.005))), scLin(c, 0, G - 130, 0, G, [[0, '#e1f1ff'], [0.16, '#9dbfdd'], [0.45, '#40688e'], [1, '#1d3b5c']]));
      c.fillStyle = scLin(c, 0, G - 60, 0, G, [[0, 'rgba(170,215,255,0)'], [1, 'rgba(170,215,255,.3)']]); c.fillRect(0, G - 60, w, 60);
      scLand(c, w, h, x => G - 10 - 36 * (1 - Math.abs(f2(x * 0.009))), scLin(c, 0, G - 50, 0, G, [[0, '#c4e3f7'], [0.3, '#6596bb'], [1, '#24476a']]));
      for (let i = 0; i < 12; i++) { const x = (i % 2 ? r() * 0.3 : 0.7 + r() * 0.3) * w; scShard(c, x, G + 6, 10 + r() * 20, 30 + r() * 85, r); }
      scLand(c, w, h, x => G + 4 * f3(x * 0.02), scLin(c, 0, G - 6, 0, h, [[0, '#f4faff'], [0.35, '#c8e2f6'], [1, '#7aa6cc']]));
      c.strokeStyle = 'rgba(90,140,190,.35)'; c.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) { const x = r() * w, y = G + 12 + r() * 34, l = 40 + r() * 90; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 6, x + l, y); c.stroke(); }
    },
    back(c, P, t, dt, w, h) {
      c.globalCompositeOperation = 'lighter';
      for (const [rgb, yy, k] of [['80,255,180', 0.2, 0], ['140,110,255', 0.3, 2.1]]) {
        const sp = scBand(rgb);
        for (let x = -4; x < w + 4; x += 2) {
          const y = h * yy + Math.sin(x * 0.006 + t * 0.22 + k) * 22 + Math.sin(x * 0.017 - t * 0.37 + k) * 6;
          const a = Math.pow(0.5 + 0.5 * Math.sin(x * 0.009 + t * 0.45 + k), 2) * (0.82 + 0.18 * Math.sin(x * 0.05 - t * 1.4));
          if (a < 0.02) continue;
          c.globalAlpha = a * 0.3; c.drawImage(sp, x - 1, y - 80 - a * 18, 4, 100 + a * 18);
        }
      }
      c.globalAlpha = 1;
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52, wind = 18 + 80 * scGust(t), dot = scSoft('255,255,255');
      for (const g of P.glints) { const a = Math.pow(Math.max(0, Math.sin(t * 1.3 * g.s + g.ph)), 12); if (a > 0.03) scStar(c, g.x, g.y, 3 + 4 * a, a); }
      for (let i = 0; i < 3; i++) { const x = ((t * (8 + i * 5) + i * w * 0.45) % (w * 1.6)) - w * 0.3; scEll(c, '215,238,255', x, G + 4 + i * 8, 200, 22, 0.16); }
      for (const f of P.flakes) {
        f.x += (wind * f.z * 0.8 + Math.sin(t * 1.4 + f.ph) * 12 * f.z) * dt; f.y += (14 + 26 * f.z) * dt;
        if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w * 1.2 - w * 0.2; }
        if (f.x > w + 8) f.x -= w + 16;
        const s = f.z * 2.3; c.globalAlpha = 0.3 + f.z * 0.5; c.drawImage(dot, f.x - s * 2, f.y - s * 2, s * 4, s * 4);
      }
      c.globalAlpha = 1;
    } },

  water: { acc: '#22d3ee', burst: { cols: ['200,250,255', '125,211,252', '255,255,255'], g: -90, shape: 'bubble' },
    init(P, w, h, r) {
      const G = h - 52, bub = any => ({ x: r() * w, y: any ? r() * h : h + 5, r: 1.2 + r() * 3.6, sp: 22 + r() * 40, ph: r() * 9 });
      P.newBub = bub;
      P.kelp = Array.from({ length: 12 }, (_, i) => { const back = i < 5; return { x: back ? r() * w : (i % 2 ? r() * 0.22 : 0.78 + r() * 0.22) * w, y: G + (back ? -2 : 12 + r() * 28), n: back ? 10 + ((r() * 5) | 0) : 13 + ((r() * 6) | 0), seg: back ? 7 : 9, ph: r() * 9, back }; }).sort((a, b) => a.y - b.y);
      P.bub = Array.from({ length: 46 }, () => bub(true));
      P.snow = Array.from({ length: 60 }, () => ({ x: r() * w, y: r() * h, z: 0.4 + r() * 0.8, ph: r() * 9 }));
      P.vents = [w * (0.2 + r() * 0.1), w * (0.5 + r() * 0.1), w * (0.75 + r() * 0.1)];
      P.fish = null; P.fishT = 2;
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, h, [[0, '#0f86a3'], [0.3, '#0a5f80'], [0.65, '#073d5a'], [1, '#04263a']]); c.fillRect(0, 0, w, h);
      scEll(c, '170,245,255', w * 0.5, -10, w * 0.7, 80, 0.5);
      c.fillStyle = 'rgba(4,38,58,.5)';
      for (let i = 0; i < 7; i++) {
        const x = (0.06 + i * 0.145 + (r() - 0.5) * 0.04) * w, cw = 11 + r() * 8, ch = 50 + r() * 70;
        c.fillRect(x, G - ch, cw, ch);
        if (r() < 0.55) c.fillRect(x - 4, G - ch - 6, cw + 8, 6); else { c.beginPath(); c.moveTo(x, G - ch); c.lineTo(x + cw * 0.4, G - ch - 10); c.lineTo(x + cw, G - ch + 4); c.fill(); }
      }
      const f = scWave(r); scLand(c, w, h, x => G - 14 - 24 * (0.5 + 0.5 * f(x * 0.008)), 'rgba(5,40,58,.85)');
    },
    fg(c, w, h, r) {
      const G = h - 52, f = scWave(r);
      scLand(c, w, h, x => G + 5 * f(x * 0.012), scLin(c, 0, G - 6, 0, h, [[0, '#3d8a8f'], [0.25, '#24606a'], [1, '#0d3440']]));
      c.strokeStyle = 'rgba(160,230,230,.13)'; c.lineWidth = 1;
      for (let i = 0; i < 26; i++) { const x = r() * w, y = G + 8 + r() * 40, l = 12 + r() * 30; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 2.5, x + l, y); c.stroke(); }
      for (let i = 0; i < 6; i++) { const x = r() * w, y = G + 8 + r() * 20, rx = 10 + r() * 22, ry = 5 + r() * 8; c.fillStyle = scLin(c, 0, y - ry, 0, y, [[0, '#2f6670'], [1, '#0b2a33']]); c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.fill(); }
      for (const [x0, col] of [[w * 0.035, '255,120,150'], [w * 0.96, '255,170,90'], [w * 0.885, '210,130,255']]) scCoral(c, x0, G + 14, 26 + r() * 14, -Math.PI / 2, 4, r, col);
    },
    back(c, P, t, dt, w, h) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = w * (0.04 + i * 0.18) + Math.sin(t * 0.23 + i * 1.7) * 26, a = Math.max(0, 0.08 + 0.05 * Math.sin(t * 0.5 + i * 2.3));
        c.beginPath(); c.moveTo(x - 12, -5); c.lineTo(x + 14, -5); c.lineTo(x + 110, h); c.lineTo(x - 10, h); c.closePath();
        c.fillStyle = scLin(c, 0, 0, 0, h, [[0, `rgba(190,245,255,${a})`], [0.85, 'rgba(190,245,255,0)']]); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      P.fishT -= dt;
      if (!P.fish && P.fishT <= 0) { const dir = Math.random() < 0.5 ? 1 : -1; P.fish = { dir, x: dir > 0 ? -80 : w + 80, y: h * (0.2 + Math.random() * 0.25), n: Array.from({ length: 10 }, () => [Math.random() * 64 - 32, Math.random() * 26 - 13, Math.random() * 9]) }; }
      if (P.fish) {
        const F = P.fish; F.x += F.dir * 34 * dt; c.fillStyle = 'rgba(3,32,50,.6)';
        for (const [dx, dy, ph] of F.n) scFish(c, F.x + dx + Math.sin(t * 1.3 + ph) * 3, F.y + dy + Math.sin(t * 2 + ph) * 3, F.dir, 4.5, t * 10 + ph);
        if (F.x < -140 || F.x > w + 140) { P.fish = null; P.fishT = 7 + Math.random() * 8; }
      }
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52;
      c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(170,250,255,.08)'; c.lineWidth = 1.6;
      for (let i = 0; i < 22; i++) { const x = ((i * 97.3) % w) + Math.sin(t * 0.8 + i) * 10, y = G + 6 + ((i * 31.7) % 44), rx = Math.abs(9 + 5 * Math.sin(t * 1.3 + i * 2)), ry = Math.abs(2.5 + Math.sin(t + i)) + 0.5; c.beginPath(); c.ellipse(x, y, rx, ry, Math.sin(t * 0.3 + i) * 0.4, 0, 6.283); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
      for (const k of P.kelp) scKelp(c, k, t);
      for (const b of P.bub) {
        b.y -= b.sp * dt; b.x += Math.sin(t * 2.2 + b.ph) * 12 * dt;
        if (b.y < -8) { Object.assign(b, P.newBub(false)); if (Math.random() < 0.6) { b.x = P.vents[(Math.random() * 3) | 0] + (Math.random() - 0.5) * 8; b.y = G + 4; } }
        c.strokeStyle = 'rgba(210,250,255,.55)'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(b.x - b.r * 0.45, b.y - b.r * 0.5, 1.2, 1.2);
      }
      for (const s of P.snow) { s.y += 6 * s.z * dt; s.x += Math.sin(t * 0.5 + s.ph) * 4 * dt; if (s.y > h) { s.y = -2; s.x = Math.random() * w; } c.fillStyle = `rgba(220,250,255,${0.3 * s.z})`; c.fillRect(s.x, s.y, 1.2, 1.2); }
    } },

  earth: { acc: '#f59e0b', burst: { cols: ['250,204,140', '217,160,90', '180,120,60'], g: 220, shape: 'dot' },
    init(P, w, h, r) {
      const G = h - 52;
      P.sand = Array.from({ length: 90 }, () => ({ x: r() * w, y: G - 30 + r() * 80, z: 0.4 + r() * 0.9, ph: r() * 9 }));
      P.motes = Array.from({ length: 34 }, () => ({ x: r() * w, y: r() * (G - 20), ph: r() * 9 }));
      P.grass = scGrassGen(r, w, h, G + 6, 40, ['#a16207', '#ca8a04', '#854d0e', '#b45309'], true);
      P.weed = null; P.weedT = 3;
      P.birds = [0, 2.2].map(p => ({ p, cx: w * (0.25 + r() * 0.15), cy: h * (0.18 + r() * 0.08), rx: 40 + r() * 30 }));
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, G, [[0, '#5b1a0b'], [0.35, '#b4410f'], [0.72, '#f2902b'], [1, '#ffd98a']]); c.fillRect(0, 0, w, h);
      const sx = w * 0.62, sy = G - 72;
      scBlob(c, '255,214,140', sx, sy, 170, 0.6); scBlob(c, '255,240,200', sx, sy, 60, 0.9);
      c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(sx, sy, 24, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(255,200,150,.22)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(r() * w, 18 + r() * 60, 60 + r() * 90, 2.5 + r() * 3, 0, 0, 6.283); c.fill(); }
      const f1 = scWave(r); scLand(c, w, h, x => G - 24 - 62 * scMesa(f1(x * 0.004)), 'rgba(150,62,28,.5)');
    },
    fg(c, w, h, r) {
      const G = h - 52, f2 = scWave(r), f3 = scWave(r), f4 = scWave(r);
      const yOf = x => G - 6 - 96 * scMesa(f2(x * 0.0055) - 0.25);
      c.save(); c.beginPath(); c.moveTo(-5, h); for (let x = -5; x <= w + 5; x += 3) c.lineTo(x, yOf(x)); c.lineTo(w + 5, h); c.closePath();
      c.fillStyle = scLin(c, 0, G - 110, 0, G, [[0, '#a8461c'], [0.5, '#7c2d12'], [1, '#4a1a0a']]); c.fill(); c.clip();
      for (let y = G - 110; y < G; y += 6 + r() * 6) { c.fillStyle = r() < 0.5 ? 'rgba(255,170,110,.10)' : 'rgba(40,10,0,.16)'; c.fillRect(0, y, w, 2 + r() * 3); }
      c.restore();
      c.strokeStyle = 'rgba(255,190,120,.35)'; c.lineWidth = 1; scLine(c, w, yOf, 3);
      scLand(c, w, h, x => G - 4 + 8 * f3(x * 0.007), scLin(c, 0, G - 14, 0, h, [[0, '#e5a04a'], [1, '#9a5a1c']]));
      const y5 = x => G + 18 + 10 * f4(x * 0.006);
      scLand(c, w, h, y5, scLin(c, 0, G + 6, 0, h, [[0, '#f6c46f'], [0.5, '#d89040'], [1, '#a2601f']]));
      c.strokeStyle = 'rgba(255,236,190,.55)'; c.lineWidth = 1.5; scLine(c, w, y5);
      c.strokeStyle = 'rgba(150,90,30,.25)'; c.lineWidth = 1;
      for (let i = 0; i < 30; i++) { const x = r() * w, y = G + 24 + r() * 28, l = 10 + r() * 22; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 2, x + l, y + 1); c.stroke(); }
      scCactus(c, w * 0.035, G + 2, 46); scCactus(c, w * 0.935, G - 1, 34);
    },
    back(c, P, t, dt, w, h) {
      c.strokeStyle = 'rgba(60,20,10,.7)'; c.lineWidth = 1.4;
      for (const b of P.birds) {
        const a = t * 0.35 + b.p, x = b.cx + Math.cos(a) * b.rx, y = b.cy + Math.sin(a) * b.rx * 0.3, f = Math.sin(t * 5 + b.p * 3) * 0.6 + 0.4, s = 7;
        c.beginPath(); c.moveTo(x - s, y - s * 0.3 * f); c.quadraticCurveTo(x - s * 0.4, y - s * 0.5 * f, x, y); c.quadraticCurveTo(x + s * 0.4, y - s * 0.5 * f, x + s, y - s * 0.3 * f); c.stroke();
      }
      c.globalCompositeOperation = 'lighter';
      for (const m of P.motes) { m.x += (Math.sin(t * 0.3 + m.ph) * 6 + 4) * dt; m.y += Math.cos(t * 0.4 + m.ph) * 3 * dt; if (m.x > w) m.x = 0; scBlob(c, '255,220,160', m.x, m.y, 2.6, 0.5 + 0.4 * Math.sin(t * 2 + m.ph)); }
      c.globalCompositeOperation = 'source-over';
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52, gust = scGust(t), wind = 120 + 260 * gust;
      scHaze(c, SC.fg, t, G - 64, G - 6, w);
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = `rgba(255,215,150,${0.05 + 0.08 * gust})`; c.lineWidth = 10 - k * 2.5; c.beginPath();
        for (let x = -10, i = 0; x <= w + 10; x += 8, i++) { const y = G + 4 + k * 12 + Math.sin(x * 0.012 - t * (2.2 + k * 0.5) + k) * 6 + Math.sin(x * 0.031 - t * 3.1) * 2; i ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      for (const s of P.sand) {
        s.x += wind * s.z * dt; s.y += Math.sin(t * 3 + s.ph) * 8 * dt;
        if (s.x > w + 10) { s.x = -10; s.y = G - 30 + Math.random() * 80; }
        const l = 2 + wind * s.z * 0.025; c.strokeStyle = `rgba(250,215,160,${0.25 + s.z * 0.3})`; c.lineWidth = s.z * 1.3; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - l, s.y + 0.4); c.stroke();
      }
      P.weedT -= dt;
      if (!P.weed && P.weedT <= 0) P.weed = { x: -40, r: 11 + Math.random() * 6, a: 0, vy: 0, y: 0 };
      if (P.weed) {
        const W = P.weed, v = 90 + 170 * gust; W.x += v * dt; W.a += v * dt / W.r; W.vy += 420 * dt; W.y += W.vy * dt;
        if (W.y > 0) { W.y = 0; W.vy = -(70 + Math.random() * 90); }
        scEll(c, '80,40,10', W.x, G + 17, W.r, 3, 0.5); scWeed(c, W.x, G + 16 - W.r + W.y, W.r, W.a);
        if (W.x > w + 40) { P.weed = null; P.weedT = 7 + Math.random() * 9; }
      }
      scGrass(c, P.grass, t, 0.25 + gust * 0.7);
    } },

  wood: { acc: '#84cc16', burst: { cols: ['132,204,22', '163,230,53', '234,179,8'], g: 60, shape: 'leaf' },
    init(P, w, h, r) {
      const G = h - 52;
      P.grass = scGrassGen(r, w, h, G + 2, Math.round(w / 4), ['#3f7d20', '#4d8f27', '#2f6b1a', '#5aa02c', '#6bb33a'], false);
      P.grass.forEach(b => { if (r() < 0.06) b.fl = ['#fde047', '#f9a8d4', '#ffffff', '#c4b5fd'][(r() * 4) | 0]; });
      P.leaves = Array.from({ length: 24 }, () => scLeaf(w, h, r, true));
      P.flies = Array.from({ length: 16 }, () => ({ x: r() * w, y: G - 80 + r() * 90, ph: r() * 9, s: 0.5 + r() }));
      P.vines = [[w * 0.015, 9, 0.3], [w * 0.06, 6, 1.7], [w * 0.95, 8, 2.9], [w * 0.985, 11, 4.1]];
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, G, [[0, '#1d4a3a'], [0.45, '#4f7d55'], [0.8, '#b7c99a'], [1, '#e3e8c0']]); c.fillRect(0, 0, w, h);
      scBlob(c, '255,245,200', w * 0.8, 28, 180, 0.65);
      scForest(c, w, G - 28, 0.55, 'rgba(70,112,86,.55)', r, 40);
      c.fillStyle = scLin(c, 0, G - 70, 0, G, [[0, 'rgba(220,235,200,0)'], [1, 'rgba(220,235,200,.4)']]); c.fillRect(0, G - 70, w, 70);
      scForest(c, w, G - 10, 0.8, 'rgba(38,80,52,.85)', r, 34);
    },
    fg(c, w, h, r) {
      const G = h - 52, f = scWave(r);
      c.fillStyle = scLin(c, 0, G - 50, 0, G, [[0, 'rgba(200,225,180,0)'], [1, 'rgba(200,225,180,.25)']]); c.fillRect(0, G - 50, w, 50);
      scForest(c, w, G + 4, 1.05, '#163a24', r, 26, true);
      scLand(c, w, h, x => G + 3 * f(x * 0.02), scLin(c, 0, G, 0, h, [[0, '#3c6e2a'], [0.4, '#24501d'], [1, '#12301a']]));
      for (let i = 0; i < 6; i++) { const x = r() * w, y = G + 10 + r() * 30, s = 3 + r() * 4; c.fillStyle = '#e7e5e4'; c.fillRect(x - 1, y - s, 2, s); c.fillStyle = '#dc2626'; c.beginPath(); c.ellipse(x, y - s, s * 0.9, s * 0.6, 0, Math.PI, 0); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 1, y - s - 2, 1.2, 1.2); }
    },
    back(c, P, t, dt, w, h) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = w * (0.4 + i * 0.13) + Math.sin(t * 0.2 + i) * 14, a = Math.max(0, 0.07 + 0.045 * Math.sin(t * 0.45 + i * 1.9));
        c.beginPath(); c.moveTo(x, -5); c.lineTo(x + 26, -5); c.lineTo(x - 60, h); c.lineTo(x - 150, h); c.closePath();
        c.fillStyle = scLin(c, 0, 0, 0, h, [[0, `rgba(255,248,200,${a})`], [0.9, 'rgba(255,248,200,0)']]); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },
    front(c, P, t, dt, w, h) {
      const gust = scGust(t), wind = 0.2 + 0.8 * gust;
      c.globalCompositeOperation = 'lighter';
      for (const f of P.flies) {
        f.x += Math.sin(t * 0.7 * f.s + f.ph) * 14 * dt; f.y += Math.cos(t * 0.9 * f.s + f.ph * 2) * 9 * dt;
        const a = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 * f.s + f.ph), 3); scBlob(c, '220,255,120', f.x, f.y, 8, a * 0.9);
        c.fillStyle = `rgba(250,255,200,${a})`; c.fillRect(f.x - 0.8, f.y - 0.8, 1.6, 1.6);
      }
      c.globalCompositeOperation = 'source-over';
      scGrass(c, P.grass, t, wind);
      for (const l of P.leaves) scLeafStep(c, l, t, dt, w, h, 30 + 90 * gust);
      for (const [x, n, ph] of P.vines) scVine(c, x, n, 9, t, ph, '#1f4d24', '#3f8a2e', wind);
    } },

  fire: { acc: '#f97316', flashCol: '255,150,60', burst: { cols: ['255,220,120', '255,140,40', '255,80,30'], g: 120, shape: 'ember' },
    init(P, w, h, r) {
      const G = h - 52;
      P.newEmb = any => ({ x: r() * w, y: any ? r() * h : G + r() * 52, sp: 25 + r() * 55, ph: r() * 9, r: 0.8 + r() * 1.4, life: any ? r() * 3 : 0, max: 2.5 + r() * 3 });
      P.emb = Array.from({ length: 80 }, () => P.newEmb(true));
      P.ash = Array.from({ length: 36 }, () => ({ x: r() * w, y: r() * h, ph: r() * 9, s: 0.6 + r() }));
      P.smoke = Array.from({ length: 14 }, (_, i) => ({ k: i / 14 }));
      P.cracks = [];
      for (let i = 0; i < 9; i++) { let x = r() * w, y = G + 8 + r() * 38; const pts = [[x, y]]; for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 40 + 14; y += (r() - 0.5) * 10; pts.push([x, Math.max(G + 5, Math.min(h - 2, y))]); } P.cracks.push({ pts, ph: r() * 9 }); }
      P.cx = w * 0.5; P.cy = G - 128; P.bombs = []; P.erupt = 3;
    },
    bg(c, w, h, r, P) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, G, [[0, '#0b0605'], [0.45, '#2b0b07'], [0.78, '#6d1d0c'], [1, '#c2410c']]); c.fillRect(0, 0, w, h);
      scEll(c, '255,110,40', w * 0.5, G, w * 0.65, 70, 0.5);
      const f = scWave(r), yo = x => G - 20 - 50 * (1 - Math.abs(f(x * 0.006)));
      scLand(c, w, h, yo, '#1a0b07');
      c.strokeStyle = 'rgba(255,120,50,.35)'; c.lineWidth = 1.2; scLine(c, w, yo, 3);
      const cx = P.cx, top = P.cy, bw = w * 0.32;
      c.beginPath(); c.moveTo(cx - bw, G + 2); c.quadraticCurveTo(cx - bw * 0.35, G - 40, cx - 22, top); c.lineTo(cx + 22, top); c.quadraticCurveTo(cx + bw * 0.35, G - 40, cx + bw, G + 2); c.closePath();
      c.fillStyle = scLin(c, 0, top, 0, G, [[0, '#2a110b'], [1, '#120806']]); c.fill();
      c.lineCap = 'round';
      for (const s of [-1, 1, 0.35]) {
        c.beginPath(); let x = cx + s * 10, y = top + 2; c.moveTo(x, y);
        while (y < G - 6) { y += 8; x += s * (3 + r() * 6) + (r() - 0.5) * 4; c.lineTo(x, y); }
        c.strokeStyle = 'rgba(255,90,20,.3)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = 'rgba(255,150,50,.85)'; c.lineWidth = 1.8; c.stroke();
      }
    },
    fg(c, w, h, r, P) {
      const G = h - 52, f = scWave(r);
      scLand(c, w, h, x => G + 3 * f(x * 0.015), scLin(c, 0, G, 0, h, [[0, '#2a1a14'], [0.5, '#170e0b'], [1, '#0b0605']]));
      for (let i = 0; i < 8; i++) {
        const x = r() * w, y = G + 4 + r() * 18, s = 6 + r() * 14;
        c.fillStyle = '#0e0806'; c.beginPath(); c.moveTo(x - s, y + 3); c.lineTo(x - s * 0.4, y - s * 0.8); c.lineTo(x + s * 0.5, y - s * 0.6); c.lineTo(x + s, y + 3); c.fill();
        c.strokeStyle = 'rgba(255,120,50,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - s * 0.4, y - s * 0.8); c.lineTo(x + s * 0.5, y - s * 0.6); c.stroke();
      }
      c.strokeStyle = 'rgba(110,25,8,.95)'; c.lineWidth = 2.6; c.lineJoin = 'round';
      for (const k of P.cracks) { c.beginPath(); k.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
    },
    back(c, P, t, dt, w, h) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 1.7) * Math.sin(t * 0.6 + 1);
      c.globalCompositeOperation = 'lighter'; scBlob(c, '255,120,30', P.cx, P.cy, 80, 0.4 * pulse + 0.25); c.globalCompositeOperation = 'source-over';
      for (const s of P.smoke) {
        const k = (s.k + t * 0.05) % 1, x = P.cx + k * 90 + Math.sin(k * 6 + t * 0.3) * 10, y = P.cy - 6 - k * 120, rr = 12 + k * 46;
        scBlob(c, '36,26,24', x, y, rr, 0.8 * (1 - k));
        c.globalCompositeOperation = 'lighter'; scBlob(c, '255,100,30', x, y + rr * 0.3, rr * 0.7, 0.16 * (1 - k) * pulse); c.globalCompositeOperation = 'source-over';
      }
      P.erupt -= dt;
      if (P.erupt <= 0) { P.erupt = 5 + Math.random() * 6; for (let i = 0; i < 11; i++) P.bombs.push({ x: P.cx + (Math.random() - 0.5) * 20, y: P.cy, vx: (Math.random() - 0.5) * 120, vy: -90 - Math.random() * 120, life: 0 }); SC.flash = Math.max(SC.flash, 0.18); }
      c.globalCompositeOperation = 'lighter';
      P.bombs = P.bombs.filter(b => { b.vy += 160 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life += dt; scBlob(c, '255,140,40', b.x, b.y, 8, 0.9); scBlob(c, '255,235,160', b.x, b.y, 2.6, 1); return b.y < h - 52 && b.life < 4; });
      c.globalCompositeOperation = 'source-over';
    },
    front(c, P, t, dt, w, h) {
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
      for (const k of P.cracks) {
        const a = 0.35 + 0.3 * Math.sin(t * 1.8 + k.ph); c.beginPath(); k.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.strokeStyle = `rgba(255,80,20,${a * 0.35})`; c.lineWidth = 8; c.stroke(); c.strokeStyle = `rgba(255,190,80,${a})`; c.lineWidth = 1.5; c.stroke();
      }
      for (const e of P.emb) {
        e.life += dt; e.y -= e.sp * dt; e.x += (Math.sin(t * 2 + e.ph) * 18 + 10) * dt;
        const k = e.life / e.max; if (k >= 1 || e.y < -10) { Object.assign(e, P.newEmb(false)); continue; }
        const fl = 0.6 + 0.4 * Math.sin(t * 13 + e.ph * 5), col = k < 0.4 ? '255,220,120' : k < 0.75 ? '255,140,40' : '230,60,20';
        scBlob(c, col, e.x, e.y, e.r * 3.4, (1 - k) * fl * 0.85);
      }
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = 'rgba(160,150,145,.5)';
      for (const a of P.ash) { a.y += 12 * a.s * dt; a.x += Math.sin(t + a.ph) * 8 * dt; if (a.y > h) { a.y = -4; a.x = Math.random() * w; } c.fillRect(a.x, a.y, 1.4 * a.s, 1.4 * a.s); }
      scHaze(c, SC.fg, t, h - 82, h - 30, w);
    } },

  storm: { acc: '#facc15', flashCol: '215,228,255', burst: { cols: ['255,240,150', '255,200,60', '200,230,255'], g: 260, shape: 'spark' },
    init(P, w, h, r) {
      const G = h - 52;
      P.rain = Array.from({ length: Math.round(w / 3) }, () => ({ x: r() * w, y: r() * h, z: 0.4 + r() * 0.8 }));
      P.spl = []; P.bolt = null; P.boltT = 2; P.cloudX = 0; P.blds = []; P.win = []; P.chim = [];
      let x = -10;
      while (x < w + 10) {
        const bw = 26 + r() * 50, bh = 40 + r() * 90;
        if (!(x > w * 0.24 && x < w * 0.68) || r() < 0.3) {
          P.blds.push([x, bw, bh]);
          for (let wy = G - bh + 8; wy < G - 10; wy += 11) for (let wx = x + 5; wx < x + bw - 6; wx += 9) if (r() < 0.3) P.win.push({ x: wx, y: wy, ph: r() * 9, f: r() < 0.15 });
          if (r() < 0.45) P.chim.push({ x: x + bw * 0.3 + r() * bw * 0.4, y: G - bh - 26, ph: r() * 9 });
        }
        x += bw + 4 + r() * 18;
      }
      P.gear = { x: w * 0.86, y: G - 96 };
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, G, [[0, '#04060b'], [0.5, '#121a2b'], [1, '#2a3446']]); c.fillRect(0, 0, w, h);
      const f = scWave(r); scLand(c, w, h, x => G - 30 - 44 * (1 - Math.abs(f(x * 0.005))), '#0d1422');
    },
    fg(c, w, h, r, P) {
      const G = h - 52;
      c.fillStyle = '#0a0f18'; c.fillRect(P.gear.x - 4, P.gear.y, 8, G - P.gear.y);
      for (const [x, bw, bh] of P.blds) { c.fillStyle = scLin(c, x, 0, x + bw, 0, [[0, '#141c2b'], [1, '#080c14']]); c.fillRect(x, G - bh, bw, bh + 2); c.fillStyle = '#0a0f18'; c.fillRect(x - 2, G - bh - 3, bw + 4, 4); }
      for (const ch of P.chim) { c.fillStyle = '#090d16'; c.fillRect(ch.x - 4, ch.y, 8, 30); c.fillRect(ch.x - 6, ch.y - 3, 12, 4); }
      c.fillStyle = scLin(c, 0, G, 0, h, [[0, '#2b3546'], [0.3, '#1a2231'], [1, '#0a0f18']]); c.fillRect(0, G, w, h - G);
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1;
      for (let x = 0; x < w + 60; x += 64) { c.beginPath(); c.moveTo(x, G); c.lineTo(x - 34, h); c.stroke(); }
      c.beginPath(); c.moveTo(0, G + 20); c.lineTo(w, G + 20); c.stroke();
      c.fillStyle = 'rgba(160,180,210,.25)'; for (let x = 8; x < w; x += 32) { c.fillRect(x, G + 4, 1.5, 1.5); c.fillRect(x - 10, G + 24, 1.5, 1.5); }
      for (const wn of P.win) { c.fillStyle = 'rgba(251,191,36,.07)'; c.fillRect(wn.x, G + 2 + (G - wn.y) * 0.35, 4, 7); }
    },
    back(c, P, t, dt, w, h) {
      P.boltT -= dt;
      if (P.boltT <= 0) { P.boltT = 3.5 + Math.random() * 6; P.bolt = { pts: scBolt(w * (0.12 + Math.random() * 0.76), 0, h - 80), age: 0 }; SC.flash = 0.6; }
      const cl = scClouds(w, h); P.cloudX = (P.cloudX + dt * 10) % w;
      c.drawImage(cl, -P.cloudX, 0, w, h * 0.5); c.drawImage(cl, w - P.cloudX, 0, w, h * 0.5);
      if (SC.flash > 0.05) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, SC.flash * 1.4); c.drawImage(cl, -P.cloudX, 0, w, h * 0.5); c.drawImage(cl, w - P.cloudX, 0, w, h * 0.5); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (P.bolt) {
        const B = P.bolt; B.age += dt; const vis = [1, 0.15, 1, 0.5, 0.9, 0.3, 0][Math.min(6, (B.age / 0.06) | 0)];
        if (B.age > 0.42) P.bolt = null;
        else if (vis) {
          c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
          for (const seg of B.pts) { c.beginPath(); seg.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = `rgba(150,180,255,${0.35 * vis})`; c.lineWidth = seg.main ? 10 : 4; c.stroke(); c.strokeStyle = `rgba(255,255,255,${vis})`; c.lineWidth = seg.main ? 1.8 : 0.8; c.stroke(); }
          c.globalCompositeOperation = 'source-over';
        }
      }
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52, wind = 0.3 + 0.25 * scGust(t);
      c.globalCompositeOperation = 'lighter';
      for (const wn of P.win) { const a = wn.f ? (Math.sin(t * 9 + wn.ph) > 0.3 ? 0.9 : 0.2) : 0.7 + 0.15 * Math.sin(t * 0.7 + wn.ph); c.fillStyle = `rgba(253,200,80,${a})`; c.fillRect(wn.x, wn.y, 4, 6); }
      c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(P.gear.x, P.gear.y); c.rotate(t * 0.35); scGear(c, 22, '#1a2332'); c.fillStyle = '#0a0f18'; c.beginPath(); c.arc(0, 0, 7, 0, 6.283); c.fill(); c.restore();
      for (const ch of P.chim) for (let i = 0; i < 5; i++) { const k = (t * 0.12 + i / 5 + ch.ph) % 1; scBlob(c, '70,76,92', ch.x + k * 34, ch.y - 4 - k * 60, 5 + k * 18, 0.5 * (1 - k)); }
      c.strokeStyle = 'rgba(170,190,220,.32)'; c.lineWidth = 1; c.beginPath();
      for (const d of P.rain) {
        const vy = 520 * d.z + 200, vx = vy * wind; d.x += vx * dt; d.y += vy * dt;
        if (d.y > G + 4 + d.z * 44) { if (d.z > 0.7 && P.spl.length < 60) P.spl.push({ x: d.x, y: d.y, a: 0 }); d.y = -10 - Math.random() * 40; d.x = Math.random() * (w + 120) - 120; }
        c.moveTo(d.x, d.y); c.lineTo(d.x - vx * 0.025, d.y - vy * 0.025);
      }
      c.stroke();
      c.strokeStyle = 'rgba(190,210,235,.55)';
      P.spl = P.spl.filter(s => { s.a += dt; const k = s.a / 0.3; if (k >= 1) return false; c.globalAlpha = 1 - k; c.beginPath(); c.ellipse(s.x, s.y, 1 + k * 7, 0.5 + k * 2, 0, Math.PI, 0); c.stroke(); return true; });
      c.globalAlpha = 1;
      if (SC.flash > 0.05) { c.globalCompositeOperation = 'lighter'; c.fillStyle = scLin(c, 0, G, 0, h, [[0, `rgba(200,215,255,${SC.flash * 0.35})`], [1, 'rgba(200,215,255,0)']]); c.fillRect(0, G, w, h - G); c.globalCompositeOperation = 'source-over'; }
    } },

  toxic: { acc: '#a3e635', burst: { cols: ['190,242,100', '163,230,53', '192,132,252'], g: 140, shape: 'goo' },
    init(P, w, h, r) {
      const G = h - 52;
      P.pool = { x: w * 0.5, y: G + 24, rx: w * 0.2, ry: 11 }; P.pb = [];
      P.spores = Array.from({ length: 60 }, () => ({ x: r() * w, y: r() * h, ph: r() * 9, s: 0.5 + r(), col: r() < 0.7 ? '190,242,100' : '216,140,255' }));
      P.mush = [[w * 0.05, G + 4, 38], [w * 0.13, G + 12, 22], [w * 0.89, G + 2, 44], [w * 0.96, G + 14, 24], [w * 0.32, G, 15]].map(([x, y, s]) => ({ x, y, s, ph: r() * 9, hue: r() < 0.5 ? '168,85,247' : '45,212,191' }));
      P.vines = [[w * 0.28, 7, 0.4], [w * 0.62, 9, 2.2], [w * 0.74, 5, 3.3]];
    },
    bg(c, w, h, r) {
      const G = h - 52;
      c.fillStyle = scLin(c, 0, 0, 0, G, [[0, '#08040f'], [0.45, '#22103a'], [0.8, '#2b3a14'], [1, '#4d6b16']]); c.fillRect(0, 0, w, h);
      scEll(c, '163,230,53', w * 0.5, G, w * 0.75, 60, 0.32);
      scBlob(c, '200,255,160', w * 0.2, 46, 70, 0.3); c.fillStyle = 'rgba(225,255,200,.85)'; c.beginPath(); c.arc(w * 0.2, 46, 15, 0, 6.283); c.fill();
      for (let i = 0; i < 8; i++) scDeadTree(c, r() * w, G + 2, 36 + r() * 50, -Math.PI / 2 + (r() - 0.5) * 0.25, 5, r, i < 4 ? 'rgba(32,18,48,.65)' : '#140b20');
    },
    fg(c, w, h, r, P) {
      const G = h - 52, f = scWave(r), p = P.pool;
      scLand(c, w, h, x => G + 3 * f(x * 0.018), scLin(c, 0, G, 0, h, [[0, '#26301a'], [0.5, '#151b0c'], [1, '#080a04']]));
      c.save(); c.translate(p.x, p.y); c.scale(1, p.ry / p.rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, p.rx); g.addColorStop(0, 'rgba(217,249,157,.95)'); g.addColorStop(0.55, '#65a30d'); g.addColorStop(0.92, '#2e4a0a'); g.addColorStop(1, '#1a2e05');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, p.rx, 0, 6.283); c.fill(); c.restore();
      for (const m of P.mush) {
        c.fillStyle = '#a8a29e'; c.fillRect(m.x - m.s * 0.11, m.y - m.s * 0.9, m.s * 0.22, m.s * 0.9);
        c.fillStyle = `rgb(${m.hue})`; c.beginPath(); c.ellipse(m.x, m.y - m.s * 0.9, m.s * 0.62, m.s * 0.44, 0, Math.PI, 0); c.fill();
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(m.x - m.s * 0.62, m.y - m.s * 0.9, m.s * 1.24, 2);
        c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(m.x + (r() - 0.5) * m.s * 0.7, m.y - m.s * (1.02 + r() * 0.18), m.s * 0.05 + 0.8, 0, 6.283); c.fill(); }
      }
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52, p = P.pool;
      c.globalCompositeOperation = 'lighter';
      for (const m of P.mush) scBlob(c, m.hue, m.x, m.y - m.s * 0.8, m.s * 1.4, 0.22 + 0.12 * Math.sin(t * 1.4 + m.ph));
      scEll(c, '190,242,100', p.x, p.y, p.rx * 1.2, p.ry * 3.2, 0.2 + 0.07 * Math.sin(t * 2));
      c.strokeStyle = 'rgba(230,255,190,.4)'; c.lineWidth = 1;
      for (let i = 0; i < 3; i++) { const k = (t * 0.3 + i / 3) % 1; c.globalAlpha = 1 - k; c.beginPath(); c.ellipse(p.x + Math.sin(t * 0.5 + i) * p.rx * 0.2, p.y, p.rx * (0.3 + k * 0.6), p.ry * (0.3 + k * 0.6), 0, 0, 6.283); c.stroke(); }
      c.globalAlpha = 1;
      for (const s of P.spores) { s.y -= 8 * s.s * dt; s.x += Math.sin(t * 0.6 * s.s + s.ph) * 10 * dt; if (s.y < -6) { s.y = h + 4; s.x = Math.random() * w; } scBlob(c, s.col, s.x, s.y, 3 + s.s * 2, 0.35 + 0.35 * Math.sin(t * 1.7 + s.ph)); }
      c.globalCompositeOperation = 'source-over';
      if (Math.random() < dt * 2.4 && P.pb.length < 8) { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * 0.8; P.pb.push({ x: p.x + Math.cos(a) * p.rx * k, y: p.y + Math.sin(a) * p.ry * k, age: 0, max: 0.8 + Math.random() * 1.2, r: 2 + Math.random() * 4 }); }
      P.pb = P.pb.filter(b => {
        b.age += dt; const k = b.age / b.max;
        if (k < 1) { const rr = b.r * k; c.fillStyle = 'rgba(190,242,100,.6)'; c.beginPath(); c.arc(b.x, b.y, rr, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(b.x - rr * 0.4, b.y - rr * 0.7, 1.2, 1.2); return true; }
        const q = (b.age - b.max) / 0.3; if (q > 1) return false;
        c.strokeStyle = `rgba(217,249,157,${1 - q})`; c.beginPath(); c.ellipse(b.x, b.y, b.r * (1 + q * 2), b.r * 0.4 * (1 + q * 2), 0, 0, 6.283); c.stroke(); return true;
      });
      for (let i = 0; i < 4; i++) { const span = w * 1.6, x = (((t * (6 + i * 3) * (i % 2 ? 1 : -1) + i * w * 0.37) % span) + span) % span - w * 0.3; scEll(c, '150,200,110', x, G + 2 + i * 7, 190, 18, 0.11); }
      for (const [x, n, ph] of P.vines) scVine(c, x, n, 9, t, ph, '#1d1030', '#3b2a55', 0.2);
    } },

  void: { acc: '#a855f7', burst: { cols: ['216,180,254', '168,85,247', '255,255,255'], g: 0, shape: 'star' },
    init(P, w, h, r) {
      const G = h - 52;
      P.tw = Array.from({ length: 50 }, () => ({ x: r() * w, y: r() * (G - 20), ph: r() * 9, s: 0.5 + r() * 1.5 }));
      P.isl = [[w * 0.2, h * 0.34, 22], [w * 0.43, h * 0.15, 12], [w * 0.6, h * 0.44, 16]].map(([x, y, s]) => ({ x, y, s, ph: r() * 9, seed: (r() * 1e6) | 0, sp: null }));
      P.deb = Array.from({ length: 16 }, () => ({ x: r() * w, y: r() * (G - 10), a: r() * 6, s: 1.5 + r() * 3, v: (r() - 0.5) * 1.2, ph: r() * 9 }));
      P.runes = Array.from({ length: 9 }, (_, i) => ({ x: w * (0.08 + i * 0.105), ch: 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'[(r() * 12) | 0], ph: r() * 9 }));
      P.mo = Array.from({ length: 28 }, () => ({ x: w * (0.05 + r() * 0.9), y: G - r() * 60, ph: r() * 9 }));
      P.shoot = null; P.shootT = 2; P.bh = { x: w * 0.78, y: h * 0.27 };
    },
    bg(c, w, h, r) {
      c.fillStyle = '#04020c'; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      const cols = ['110,50,200', '40,70,200', '200,50,150', '60,30,140'];
      for (let i = 0; i < 50; i++) { const k = r(); scBlob(c, cols[(r() * 4) | 0], k * w + (r() - 0.5) * 160, h * (0.8 - k * 0.65) + (r() - 0.5) * 90, 50 + r() * 110, 0.05 + r() * 0.09); }
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 260; i++) { const s = r() < 0.08 ? 1.5 : 0.8; c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; c.fillRect(r() * w, r() * h, s, s); }
    },
    fg(c, w, h, r) {
      const G = h - 52, face = G + 22;
      c.fillStyle = scLin(c, 0, G, 0, face, [[0, '#40227a'], [1, '#1d1036']]);
      c.beginPath(); c.moveTo(w * 0.005, face); c.lineTo(w * 0.035, G); c.lineTo(w * 0.965, G); c.lineTo(w * 0.995, face); c.closePath(); c.fill();
      c.fillStyle = scLin(c, 0, face, 0, h, [[0, '#1a0d30'], [1, '#07030f']]);
      c.beginPath(); c.moveTo(w * 0.005, face); c.lineTo(w * 0.995, face);
      for (let x = w * 0.995; x >= w * 0.005; x -= 12) c.lineTo(x, h - 12 + r() * 14 - (1 - Math.abs(x - w / 2) / (w / 2)) * -6 - Math.pow(Math.abs(x - w / 2) / (w / 2), 3) * 26);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const x = w * (0.1 + r() * 0.8); c.beginPath(); c.moveTo(x, G + 2); c.lineTo(x + (r() - 0.5) * 30, G + 10 + r() * 10); c.stroke(); }
    },
    back(c, P, t, dt, w, h) {
      for (const s of P.tw) { const a = Math.pow(0.5 + 0.5 * Math.sin(t * s.s * 1.3 + s.ph), 4); if (a > 0.05) scStar(c, s.x, s.y, 1.5 + s.s * 2.2 * a, a, '230,220,255'); }
      const B = P.bh;
      c.globalCompositeOperation = 'lighter'; scBlob(c, '170,90,255', B.x, B.y, 100, 0.3); scDisk(c, B.x, B.y, t, false); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000'; c.beginPath(); c.arc(B.x, B.y, 15, 0, 6.283); c.fill();
      c.strokeStyle = 'rgba(255,225,255,.85)'; c.lineWidth = 1.4; c.beginPath(); c.arc(B.x, B.y, 16, 0, 6.283); c.stroke();
      c.globalCompositeOperation = 'lighter'; scDisk(c, B.x, B.y, t, true); c.globalCompositeOperation = 'source-over';
      for (const d of P.deb) { d.a += d.v * dt; d.x += Math.sin(t * 0.2 + d.ph) * 3 * dt; c.save(); c.translate(d.x, d.y + Math.sin(t * 0.5 + d.ph) * 4); c.rotate(d.a); c.fillStyle = '#2a1a48'; c.fillRect(-d.s, -d.s * 0.6, d.s * 2, d.s * 1.2); c.fillStyle = 'rgba(200,160,255,.5)'; c.fillRect(-d.s, -d.s * 0.6, d.s * 2, 0.8); c.restore(); }
      for (const I of P.isl) {
        if (!I.sp || I.dpr !== SC.dpr) { I.sp = scIsland(I.s, I.seed); I.dpr = SC.dpr; }
        const y = I.y + Math.sin(t * 0.6 + I.ph) * 5;
        c.globalCompositeOperation = 'lighter'; scBlob(c, '190,120,255', I.x, y - I.s * 0.2, I.s * 1.6, 0.18 + 0.06 * Math.sin(t + I.ph)); c.globalCompositeOperation = 'source-over';
        c.drawImage(I.sp, I.x - I.s * 2.5, y - I.s * 1.6, I.s * 5, I.s * 5);
      }
      P.shootT -= dt;
      if (!P.shoot && P.shootT <= 0) P.shoot = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.3, age: 0 };
      if (P.shoot) {
        const S = P.shoot; S.age += dt; const k = S.age / 0.8, x = S.x + k * 220, y = S.y + k * 70;
        if (k >= 1) { P.shoot = null; P.shootT = 4 + Math.random() * 6; }
        else { c.globalCompositeOperation = 'lighter'; c.strokeStyle = scLin(c, x - 70, y - 22, x, y, [[0, 'rgba(255,255,255,0)'], [1, `rgba(255,255,255,${1 - k})`]]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 70, y - 22); c.lineTo(x, y); c.stroke(); scBlob(c, '255,255,255', x, y, 4, 1 - k); c.globalCompositeOperation = 'source-over'; }
      }
    },
    front(c, P, t, dt, w, h) {
      const G = h - 52; c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(216,180,254,${0.5 + 0.25 * Math.sin(t * 1.5)})`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w * 0.035, G); c.lineTo(w * 0.965, G); c.stroke();
      c.font = '14px serif'; c.textAlign = 'center';
      for (const u of P.runes) { const a = 0.2 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.2 + u.ph), 3); c.fillStyle = `rgba(210,160,255,${a})`; c.fillText(u.ch, u.x, G + 38); scBlob(c, '170,90,255', u.x, G + 33, 12, a * 0.45); }
      for (const m of P.mo) { m.y -= 9 * dt; m.x += Math.sin(t + m.ph) * 4 * dt; const k = (G - m.y) / 70; if (k > 1) { m.y = G; m.x = w * (0.05 + Math.random() * 0.9); } scBlob(c, '200,150,255', m.x, m.y, 2.5, (1 - k) * 0.8); }
      c.globalCompositeOperation = 'source-over';
    } },

  core: { acc: '#ec4899', burst: { cols: ['236,72,153', '34,211,238', '255,255,255'], g: 0, shape: 'pixel' },
    init(P, w, h, r) {
      const Hz = h - 92; P.hz = Hz;
      P.cols = Array.from({ length: Math.round(w / 14) }, (_, i) => ({ x: i * 14 + 4, y: r() * Hz, sp: 30 + r() * 70, n: 4 + ((r() * 10) | 0), seed: (r() * 1000) | 0 }));
      P.towers = []; let x = -5;
      while (x < w) { const bw = 16 + r() * 34, bh = 20 + r() * 80; if (!(x > w * 0.36 && x < w * 0.62)) P.towers.push([x, bw, bh, r() < 0.4]); x += bw + 2 + r() * 10; }
      P.led = [];
      for (const [x0, bw, bh] of P.towers) for (let y = Hz - bh + 5; y < Hz - 4; y += 7) for (let lx = x0 + 3; lx < x0 + bw - 3; lx += 6) if (r() < 0.22) P.led.push({ x: lx, y, ph: r() * 9, c: r() < 0.6 ? '34,211,238' : r() < 0.5 ? '236,72,153' : '250,204,21' });
      P.pk = Array.from({ length: 10 }, () => ({ lane: ((r() * 13) | 0) - 6, k: r(), sp: 0.15 + r() * 0.25 }));
    },
    bg(c, w, h, r, P) {
      const Hz = P.hz;
      c.fillStyle = scLin(c, 0, 0, 0, Hz, SC_CORE_SKY); c.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) { c.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.5})`; c.fillRect(r() * w, r() * Hz * 0.6, 1, 1); }
    },
    fg(c, w, h, r, P) {
      const Hz = P.hz;
      for (const [x, bw, bh, ant] of P.towers) {
        c.fillStyle = scLin(c, 0, Hz - bh, 0, Hz, [[0, '#1a0f3a'], [1, '#0a0618']]); c.fillRect(x, Hz - bh, bw, bh);
        c.fillStyle = 'rgba(236,72,153,.55)'; c.fillRect(x, Hz - bh, bw, 1);
        if (ant) { c.fillStyle = '#1a0f3a'; c.fillRect(x + bw / 2 - 0.5, Hz - bh - 12, 1, 12); }
      }
      c.fillStyle = scLin(c, 0, Hz, 0, h, [[0, '#1a0530'], [1, '#05010c']]); c.fillRect(0, Hz, w, h - Hz);
    },
    back(c, P, t, dt, w, h) {
      const Hz = P.hz;
      c.font = '11px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
      for (const col of P.cols) {
        col.y += col.sp * dt;
        if (col.y - col.n * 12 > Hz) { col.y = -Math.random() * 60; col.n = 4 + ((Math.random() * 10) | 0); }
        for (let j = 0; j < col.n; j++) { const y = col.y - j * 12; if (y < 0 || y > Hz) continue; c.fillStyle = j === 0 ? 'rgba(220,255,255,.55)' : `rgba(34,211,238,${0.26 * (1 - j / col.n)})`; c.fillText(String.fromCharCode(0x30a0 + ((col.seed + j * 7 + Math.floor(t * 3 + j)) % 96)), col.x, y); }
      }
      const R = 62 * (1 + 0.025 * Math.sin(t * 2));
      c.globalCompositeOperation = 'lighter'; scBlob(c, '255,70,150', w / 2, Hz - 20, 180, 0.4); c.globalCompositeOperation = 'source-over';
      c.save(); c.beginPath(); c.rect(0, 0, w, Hz); c.clip();
      c.fillStyle = scLin(c, 0, Hz - R, 0, Hz, [[0, '#ffe66d'], [0.5, '#ff8a5c'], [1, '#ff2d95']]); c.beginPath(); c.arc(w / 2, Hz, R, 0, 6.283); c.fill();
      c.fillStyle = scLin(c, 0, 0, 0, Hz, SC_CORE_SKY);
      for (let i = 0; i < 6; i++) { const k = (i + (t * 0.4) % 1) / 6, y = Hz - R + R * (0.35 + k * 0.65); c.fillRect(w / 2 - R - 2, y, 2 * R + 4, 1 + k * 5); }
      c.restore();
    },
    front(c, P, t, dt, w, h) {
      const Hz = P.hz, vx = w / 2, D = h - Hz;
      c.globalCompositeOperation = 'lighter';
      for (const l of P.led) { const on = Math.sin(t * 2 + l.ph * 3) > 0.55; c.fillStyle = `rgba(${l.c},${on ? 0.95 : 0.3})`; c.fillRect(l.x, l.y, 2, 2); }
      c.lineWidth = 1;
      for (let i = -16; i <= 16; i++) { c.strokeStyle = 'rgba(255,60,190,.4)'; c.beginPath(); c.moveTo(vx + i * 12, Hz); c.lineTo(vx + i * 95, h); c.stroke(); }
      const off = (t * 0.55) % 1;
      for (let k = 0; k < 10; k++) { const f = (k + off) / 10, y = Hz + D * f * f; c.strokeStyle = `rgba(255,60,190,${0.12 + 0.6 * f})`; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.fillStyle = 'rgba(255,90,200,.9)'; c.fillRect(0, Hz, w, 1.5);
      for (const p of P.pk) { p.k += p.sp * dt; if (p.k > 1) { p.k = 0; p.lane = ((Math.random() * 13) | 0) - 6; } const f = p.k * p.k; scBlob(c, '34,211,238', vx + p.lane * (12 + 83 * f), Hz + D * f, 4 + f * 10, 0.9); }
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = 'rgba(0,0,0,.09)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    } },
};

/* ------------------------------------------------------------------ engine */
function scSceneId(g) {
  if (g.run && g.strat && SC_SCENES[g.strat.id]) return g.strat.id;
  const b = typeof gmBiome === 'function' && g.spec ? gmBiome(g.spec.ch) : null;
  return (b && SC_MAP[b.id]) || 'core';
}
function scResize() {
  if (!SC.cv) return;
  const r = SC.cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width), h = Math.round(r.height);
  if (w === SC.w && h === SC.h && dpr === SC.dpr && SC.cv.width === Math.round(w * dpr)) return;
  SC.w = w; SC.h = h; SC.dpr = dpr;
  for (const cv of [SC.cv, SC.ov]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  SC.bg = null; SC.drawn = false;
}
function scBuild() {
  const S = SC_SCENES[SC.id], w = SC.w, h = SC.h, d = SC.dpr, seed = scHash(SC.id);
  SC.P = {}; S.init(SC.P, w, h, scRng(seed + 3));
  const mk = (paint, k) => { if (!paint) return null; const o = document.createElement('canvas'); o.width = Math.round(w * d); o.height = Math.round(h * d); const c = o.getContext('2d'); c.scale(d, d); paint(c, w, h, scRng(seed + k), SC.P); return o; };
  SC.bg = mk(S.bg, 7); SC.fg = mk(S.fg, 11); SC.bursts = [];
}
function scLoop(now) {
  const stage = !!(SC.cv && SC.cv.isConnected && SC.cv.offsetParent !== null);
  const world = !!(SCW.on && SCW.wrap && SCW.wrap.isConnected && SCW.wrap.offsetParent !== null);
  if (!stage && !world) { SC.raf = 0; scWorldOff(); return; }
  SC.raf = requestAnimationFrame(scLoop);
  const dt = Math.min(0.05, Math.max(0, (now - SC.last) / 1000)); SC.last = now;
  if (document.hidden) return;
  if (stage && !SC.w) scResize();
  if (!SC.w) { if (!world) return; SC.w = 760; SC.h = 300; SC.dpr = 1; }
  if (!SC.bg) scBuild();
  if (SC.reduced && SC.drawn && (!world || SCW.drawn)) return;
  SC.t += dt;
  try {
    if (stage && SC.cv.width === Math.round(SC.w * SC.dpr)) scFrame(dt); else SC.flash = Math.max(0, SC.flash - dt * 2.4);
    if (world) scWorldFrame(dt); else scWorldOff();
  } catch (e) { console.error('scene', e); cancelAnimationFrame(SC.raf); SC.raf = 0; }
}
function scFrame(dt) {
  const c = SC.ctx, S = SC_SCENES[SC.id], w = SC.w, h = SC.h, t = SC.t, P = SC.P;
  c.setTransform(SC.dpr, 0, 0, SC.dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.drawImage(SC.bg, 0, 0, w, h);
  if (S.back) { c.save(); S.back(c, P, t, dt, w, h); c.restore(); }
  if (SC.fg) c.drawImage(SC.fg, 0, 0, w, h);
  if (S.front) { c.save(); S.front(c, P, t, dt, w, h); c.restore(); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  // the mood: a boss darkens the edges, an angry monster makes them pulse red
  if (SC.mood.boss || SC.mood.angry) {
    const g = c.createRadialGradient(w / 2, h * 0.55, h * 0.3, w / 2, h * 0.55, w * 0.7);
    const red = SC.mood.angry ? (0.12 + 0.08 * Math.sin(t * (SC.mood.angry > 1 ? 7 : 4))) * SC.mood.angry : 0;
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, SC.mood.angry ? `rgba(180,10,30,${Math.min(0.5, 0.18 + red)})` : 'rgba(0,0,0,.45)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  if (SC.flash > 0) { c.fillStyle = `rgba(${S.flashCol || '255,255,255'},${SC.flash * 0.3})`; c.fillRect(0, 0, w, h); SC.flash = Math.max(0, SC.flash - dt * 2.4); }
  // the layer above the fighters: hit particles and a touch of the flash
  const o = SC.octx;
  if (SC.bursts.length || SC.flash > 0.02 || SC.ovDirty) {
    o.setTransform(SC.dpr, 0, 0, SC.dpr, 0, 0); o.clearRect(0, 0, w, h);
    scBursts(o, dt);
    if (SC.flash > 0.02) { o.fillStyle = `rgba(${S.flashCol || '255,255,255'},${SC.flash * 0.12})`; o.fillRect(0, 0, w, h); }
    SC.ovDirty = SC.bursts.length > 0 || SC.flash > 0.02;
  }
  SC.drawn = true;
}
function scBurst(x, y, big, small) {
  const S = SC_SCENES[SC.id]; if (!S || !SC.w) return;
  const B = S.burst, n = big ? 48 : small ? 14 : 28;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = (60 + Math.random() * 190) * (big ? 1.4 : small ? 0.7 : 1);
    SC.bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, age: 0, max: 0.5 + Math.random() * 0.7, col: B.cols[(Math.random() * B.cols.length) | 0], s: 1.5 + Math.random() * 3, rot: Math.random() * 6, g: B.g, shape: B.shape });
  }
  SC.ovDirty = true;
}
function scBursts(c, dt) {
  SC.bursts = SC.bursts.filter(p => {
    p.age += dt; if (p.age >= p.max) return false;
    p.vx *= 1 - 2.2 * dt; p.vy = p.vy * (1 - 2.2 * dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 7;
    const a = 1 - p.age / p.max;
    c.globalAlpha = a;
    if (p.shape === 'ember' || p.shape === 'spark' || p.shape === 'star') {
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(${p.col},${a})`; c.lineWidth = p.s * 0.6; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke();
      c.drawImage(scSoft(p.col), p.x - p.s * 2.5, p.y - p.s * 2.5, p.s * 5, p.s * 5);
      c.globalCompositeOperation = 'source-over';
    } else if (p.shape === 'bubble') {
      c.strokeStyle = `rgb(${p.col})`; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, p.s, 0, 6.283); c.stroke();
    } else if (p.shape === 'leaf') {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.rot * 1.3)) + 0.2); c.fillStyle = `rgb(${p.col})`; c.beginPath(); c.ellipse(0, 0, p.s * 1.3, p.s * 0.55, 0, 0, 6.283); c.fill(); c.restore();
    } else if (p.shape === 'shard') {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = `rgb(${p.col})`; c.beginPath(); c.moveTo(0, -p.s * 1.6); c.lineTo(p.s * 0.5, 0); c.lineTo(0, p.s * 1.6); c.lineTo(-p.s * 0.5, 0); c.closePath(); c.fill(); c.restore();
    } else if (p.shape === 'pixel') {
      c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgb(${p.col})`; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); c.globalCompositeOperation = 'source-over';
    } else { c.fillStyle = `rgb(${p.col})`; c.beginPath(); c.arc(p.x, p.y, p.s * (p.shape === 'goo' ? 0.9 : 0.6), 0, 6.283); c.fill(); }
    c.globalAlpha = 1;
    return true;
  });
}
function scBurstAt(sel, big, small) {
  if (!SC.cv || !SC.cv.isConnected) return;
  const e = SC.cv.parentNode.querySelector(sel); if (!e) return;
  const a = SC.cv.getBoundingClientRect(), b = e.getBoundingClientRect();
  scBurst(b.left + b.width / 2 - a.left, b.top + b.height / 2 - a.top, big, small);
}
// called from gmStageEl on every render: moves the living canvases into the new stage
function scAttach(bs, g, D) {
  const id = scSceneId(g);
  if (!SC_SCENES[id]) return;
  if (!SC.cv) {
    SC.cv = document.createElement('canvas'); SC.cv.className = 'bs-cv'; SC.ctx = SC.cv.getContext('2d');
    SC.ov = document.createElement('canvas'); SC.ov.className = 'bs-ov'; SC.octx = SC.ov.getContext('2d');
    if (window.ResizeObserver) new ResizeObserver(() => { scResize(); if (!SC.raf && SC.cv.isConnected) { SC.last = performance.now(); SC.raf = requestAnimationFrame(scLoop); } }).observe(SC.cv);
    SC.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  bs.classList.add('has-scene', 'sc-' + id);
  bs.insertBefore(SC.ov, bs.firstChild); bs.insertBefore(SC.cv, bs.firstChild);
  if (SC.id !== id) { SC.id = id; SC.bg = null; SC.drawn = false; }
  SC.mood = { angry: D.phase >= 3 ? 2 : D.phase >= 2 ? 1 : 0, boss: !!(g.spec && g.spec.boss) };
  SC.drawn = false;
  // the place, on a glass plate (slides in only when the place changes)
  const st = typeof GM_STRATA !== 'undefined' ? GM_STRATA.find(s => s.id === id) : null;
  const R = g.run && typeof gmRunState === 'function' ? gmRunState() : null;
  const key = id + '|' + (R ? R.floor : g.L);
  const plate = el('div', 'bs-plate' + (SC.plateKey !== key ? ' enter' : ''));
  SC.plateKey = key;
  plate.appendChild(el('b', '', g.run && st ? st.ico + ' ' + st.name : (g.info && g.info.name ? g.info.name.split(' · ')[0] : '')));
  if (g.run && g.info && g.info.name) plate.appendChild(el('small', '', g.info.name.replace(' · boss', '') + (R ? ' · floor ' + R.floor : '')));
  if (g.run && typeof GM_FLOOR_RULES !== 'undefined') {
    const bits = [];
    if (R && R.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[R.hero]) bits.push(GM_RUNHEROES[R.hero][0] + ' ' + GM_RUNHEROES[R.hero][1]);
    if (D.rule && GM_FLOOR_RULES[D.rule]) bits.push(GM_FLOOR_RULES[D.rule][0] + ' ' + GM_FLOOR_RULES[D.rule][1]);
    if (bits.length) { const x = el('small', 'pl-rule', bits.join(' · ')); x.title = [R && R.hero && GM_RUNHEROES[R.hero] ? 'you: ' + GM_RUNHEROES[R.hero][2] : '', D.rule ? 'this floor: ' + GM_FLOOR_RULES[D.rule][2] : ''].filter(Boolean).join('\n'); plate.appendChild(x); }
  }
  bs.appendChild(plate);
  // brotato's stat sheet and isaac's item list
  if (g.run && typeof gmBuildEl === 'function') { const bb = el('button', 'bs-build', '📊 build'); bb.title = 'your hero, your stats, your items'; bb.onclick = e => { e.stopPropagation(); gmBuildEl(); }; bs.appendChild(bb); }
  // the monster falls: a big burst of the world, once
  if (D.enemy && D.enemy.hp <= 0 && !D._kfx) { D._kfx = 1; setTimeout(() => { scBurstAt('.bs-foe .du-ico', true); setTimeout(() => scBurstAt('.bs-foe .du-ico', true), 160); SC.flash = Math.max(SC.flash, 0.25); }, 420); }
  // hits throw the world's particles: snow, bubbles, sand, leaves, embers, sparks, goo, stars, pixels
  if (D.fx && !D.fx._sc && (D.fx.kind === 'hit' || D.fx.kind === 'hurt')) {
    D.fx._sc = 1;
    const hit = D.fx.kind === 'hit', big = !!(D.fx.crit || D.fx.od);
    setTimeout(() => scBurstAt(hit ? '.bs-foe .du-ico' : '.bs-hero-ico', hit && big, !hit), hit ? 340 : 230);
  }
  if (!SC.raf) { SC.last = performance.now(); SC.raf = requestAnimationFrame(scLoop); }
}

/* ------------------------------------------------------------------ the whole screen */
// the same world behind the whole page: a soft, dark, blurred copy of the stage, with the world's weather
// falling, drifting and rising across everything. the cards and boxes stay on top, readable
const SCW = { bg: null, fx: null, fctx: null, key: null, P: null, w: 0, h: 0, d: 1, on: false, wrap: null, drawn: false };
const SC_WX = { ice: ['snow'], water: ['rays', 'bubble', 'msnow'], earth: ['streak', 'mote'], wood: ['leaf', 'fly'], fire: ['ember', 'ash'], storm: ['rain'], toxic: ['mist', 'spore'], void: ['star', 'shoot', 'vmote'], core: ['code'] };
const scN = (W, H, per) => Math.max(8, Math.min(700, Math.round(W * H / per)));
const SC_WXK = {
  snow: { init(P, W, H) { P.snow = Array.from({ length: scN(W, H, 6500) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 1.2, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) {
      const wind = 18 + 90 * scGust(t), dot = scSoft('255,255,255');
      for (const f of P.snow) {
        f.x += (wind * f.z * 0.8 + Math.sin(t * 1.4 + f.ph) * 14 * f.z) * dt; f.y += (16 + 32 * f.z) * dt;
        if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W * 1.2 - W * 0.2; }
        if (f.x > W + 10) f.x -= W + 20;
        const s = f.z * 2.5; c.globalAlpha = 0.22 + f.z * 0.45; c.drawImage(dot, f.x - s * 2, f.y - s * 2, s * 4, s * 4);
      }
      c.globalAlpha = 1;
    } },
  rays: { init() {}, draw(c, P, t, dt, W, H) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = W * (0.08 + i * 0.22) + Math.sin(t * 0.2 + i * 1.7) * 50, a = Math.max(0, 0.05 + 0.035 * Math.sin(t * 0.45 + i * 2.3));
        c.beginPath(); c.moveTo(x - 30, -5); c.lineTo(x + 30, -5); c.lineTo(x + 260, H); c.lineTo(x + 20, H); c.closePath();
        c.fillStyle = scLin(c, 0, 0, 0, H, [[0, `rgba(190,245,255,${a})`], [0.9, 'rgba(190,245,255,0)']]); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    } },
  bubble: { init(P, W, H) { P.bub = Array.from({ length: scN(W, H, 15000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 5, sp: 25 + Math.random() * 55, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) {
      c.lineWidth = 1;
      for (const b of P.bub) {
        b.y -= b.sp * dt; b.x += Math.sin(t * 2 + b.ph) * 14 * dt;
        if (b.y < -10) { b.y = H + 10; b.x = Math.random() * W; }
        c.strokeStyle = 'rgba(210,250,255,.45)'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(b.x - b.r * 0.45, b.y - b.r * 0.5, 1.4, 1.4);
      }
    } },
  msnow: { init(P, W, H) { P.ms = Array.from({ length: scN(W, H, 9000) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.4 + Math.random() * 0.8, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) { for (const s of P.ms) { s.y += 7 * s.z * dt; s.x += Math.sin(t * 0.5 + s.ph) * 5 * dt; if (s.y > H) { s.y = -2; s.x = Math.random() * W; } c.fillStyle = `rgba(220,250,255,${0.28 * s.z})`; c.fillRect(s.x, s.y, 1.4, 1.4); } } },
  streak: { init(P, W, H) { P.sd = Array.from({ length: scN(W, H, 7000) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 1, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) {
      const g = scGust(t), wind = 140 + 320 * g;
      for (const s of P.sd) {
        s.x += wind * s.z * dt; s.y += Math.sin(t * 2.5 + s.ph) * 10 * dt;
        if (s.x > W + 20) { s.x = -20; s.y = Math.random() * H; }
        const l = 3 + wind * s.z * 0.035; c.strokeStyle = `rgba(250,215,160,${(0.12 + s.z * 0.22) * (0.6 + g * 0.6)})`; c.lineWidth = s.z * 1.4;
        c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - l, s.y + 0.5); c.stroke();
      }
    } },
  mote: { init(P, W, H) { P.mo = Array.from({ length: scN(W, H, 26000) }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) { c.globalCompositeOperation = 'lighter'; for (const m of P.mo) { m.x += (Math.sin(t * 0.3 + m.ph) * 8 + 6) * dt; m.y += Math.cos(t * 0.4 + m.ph) * 5 * dt; if (m.x > W + 5) m.x = -5; scBlob(c, '255,215,150', m.x, m.y, 3, 0.35 + 0.3 * Math.sin(t * 2 + m.ph)); } c.globalCompositeOperation = 'source-over'; } },
  leaf: { init(P, W, H) { P.lv = Array.from({ length: scN(W, H, 22000) }, () => Object.assign(scLeaf(W, H, Math.random, true), { s: 4 + Math.random() * 4 })); },
    draw(c, P, t, dt, W, H) { const g = scGust(t); for (const l of P.lv) scLeafStep(c, l, t, dt, W, H, 40 + 140 * g); } },
  fly: { init(P, W, H) { P.fl = Array.from({ length: scN(W, H, 38000) }, () => ({ x: Math.random() * W, y: H * (0.3 + Math.random() * 0.7), ph: Math.random() * 9, s: 0.5 + Math.random() })); },
    draw(c, P, t, dt, W, H) {
      c.globalCompositeOperation = 'lighter';
      for (const f of P.fl) { f.x += Math.sin(t * 0.6 * f.s + f.ph) * 18 * dt; f.y += Math.cos(t * 0.8 * f.s + f.ph * 2) * 12 * dt; const a = Math.pow(0.5 + 0.5 * Math.sin(t * 2 * f.s + f.ph), 3); scBlob(c, '220,255,120', f.x, f.y, 10, a * 0.85); }
      c.globalCompositeOperation = 'source-over';
    } },
  ember: { init(P, W, H) { const mk = any => ({ x: Math.random() * W, y: any ? Math.random() * H : H + 5, sp: 30 + Math.random() * 70, ph: Math.random() * 9, r: 0.8 + Math.random() * 1.8, life: any ? Math.random() * 4 : 0, max: 3.5 + Math.random() * 5 }); P.mkE = mk; P.em = Array.from({ length: scN(W, H, 7000) }, () => mk(true)); },
    draw(c, P, t, dt, W, H) {
      c.globalCompositeOperation = 'lighter';
      for (const e of P.em) {
        e.life += dt; e.y -= e.sp * dt; e.x += (Math.sin(t * 2 + e.ph) * 22 + 12) * dt;
        const k = e.life / e.max; if (k >= 1 || e.y < -10) { Object.assign(e, P.mkE(false)); continue; }
        const fl = 0.6 + 0.4 * Math.sin(t * 13 + e.ph * 5);
        scBlob(c, k < 0.4 ? '255,220,120' : k < 0.75 ? '255,140,40' : '230,60,20', e.x, e.y, e.r * 3.6, (1 - k) * fl * 0.8);
      }
      c.globalCompositeOperation = 'source-over';
      const g = c.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(1, `rgba(255,90,20,${0.1 + 0.04 * Math.sin(t * 1.5)})`); c.fillStyle = g; c.fillRect(0, H * 0.7, W, H * 0.3);
    } },
  ash: { init(P, W, H) { P.as = Array.from({ length: scN(W, H, 20000) }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 9, s: 0.6 + Math.random() })); },
    draw(c, P, t, dt, W, H) { c.fillStyle = 'rgba(170,160,155,.45)'; for (const a of P.as) { a.y += 14 * a.s * dt; a.x += Math.sin(t + a.ph) * 10 * dt; if (a.y > H) { a.y = -4; a.x = Math.random() * W; } c.fillRect(a.x, a.y, 1.6 * a.s, 1.6 * a.s); } } },
  rain: { init(P, W, H) { P.rn = Array.from({ length: scN(W, H, 3200) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.35 + Math.random() * 0.85 })); },
    draw(c, P, t, dt, W, H) {
      const wind = 0.3 + 0.25 * scGust(t);
      c.strokeStyle = 'rgba(170,190,220,.26)'; c.lineWidth = 1; c.beginPath();
      for (const d of P.rn) {
        const vy = 600 * d.z + 260, vx = vy * wind; d.x += vx * dt; d.y += vy * dt;
        if (d.y > H + 20) { d.y = -20 - Math.random() * 60; d.x = Math.random() * (W + 200) - 200; }
        c.moveTo(d.x, d.y); c.lineTo(d.x - vx * 0.03, d.y - vy * 0.03);
      }
      c.stroke();
    } },
  spore: { init(P, W, H) { P.sp = Array.from({ length: scN(W, H, 11000) }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 9, s: 0.5 + Math.random(), col: Math.random() < 0.7 ? '190,242,100' : '216,140,255' })); },
    draw(c, P, t, dt, W, H) { c.globalCompositeOperation = 'lighter'; for (const s of P.sp) { s.y -= 10 * s.s * dt; s.x += Math.sin(t * 0.6 * s.s + s.ph) * 12 * dt; if (s.y < -8) { s.y = H + 6; s.x = Math.random() * W; } scBlob(c, s.col, s.x, s.y, 3.5 + s.s * 2.5, 0.3 + 0.3 * Math.sin(t * 1.7 + s.ph)); } c.globalCompositeOperation = 'source-over'; } },
  mist: { init() {}, draw(c, P, t, dt, W, H) { for (let i = 0; i < 5; i++) { const span = W * 1.6, x = (((t * (8 + i * 4) * (i % 2 ? 1 : -1) + i * W * 0.37) % span) + span) % span - W * 0.3; scEll(c, '140,200,100', x, H * (0.72 + i * 0.06), W * 0.35, 60, 0.09); } } },
  star: { init(P, W, H) { P.st = Array.from({ length: scN(W, H, 9000) }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 9, s: 0.4 + Math.random() * 1.6 })); },
    draw(c, P, t, dt, W, H) { for (const s of P.st) { const a = 0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(t * s.s * 1.2 + s.ph), 4); if (s.s > 1.6 && a > 0.4) scStar(c, s.x, s.y, 2 + s.s * 2 * a, a, '230,220,255'); else { c.fillStyle = `rgba(235,225,255,${a})`; c.fillRect(s.x, s.y, s.s * 0.9, s.s * 0.9); } } } },
  shoot: { init(P) { P.sh = null; P.shT = 1.5; },
    draw(c, P, t, dt, W, H) {
      P.shT -= dt;
      if (!P.sh && P.shT <= 0) P.sh = { x: Math.random() * W * 0.8, y: Math.random() * H * 0.4, age: 0 };
      if (!P.sh) return;
      const S = P.sh; S.age += dt; const k = S.age / 0.9, x = S.x + k * 380, y = S.y + k * 130;
      if (k >= 1) { P.sh = null; P.shT = 3 + Math.random() * 5; return; }
      c.globalCompositeOperation = 'lighter'; c.strokeStyle = scLin(c, x - 120, y - 40, x, y, [[0, 'rgba(255,255,255,0)'], [1, `rgba(255,255,255,${1 - k})`]]); c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(x - 120, y - 40); c.lineTo(x, y); c.stroke(); scBlob(c, '255,255,255', x, y, 5, 1 - k); c.globalCompositeOperation = 'source-over';
    } },
  vmote: { init(P, W, H) { P.vm = Array.from({ length: scN(W, H, 30000) }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 9 })); },
    draw(c, P, t, dt, W, H) { c.globalCompositeOperation = 'lighter'; for (const m of P.vm) { m.y -= 6 * dt; m.x += Math.sin(t * 0.5 + m.ph) * 6 * dt; if (m.y < -5) { m.y = H + 5; m.x = Math.random() * W; } scBlob(c, '190,130,255', m.x, m.y, 4, 0.35 + 0.25 * Math.sin(t + m.ph)); } c.globalCompositeOperation = 'source-over'; } },
  code: { init(P, W, H) { P.cd = Array.from({ length: Math.round(W / 22) }, (_, i) => ({ x: i * 22 + 8, y: Math.random() * H, sp: 40 + Math.random() * 90, n: 6 + ((Math.random() * 14) | 0), seed: (Math.random() * 1000) | 0 })); },
    draw(c, P, t, dt, W, H) {
      c.font = '13px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
      for (const col of P.cd) {
        col.y += col.sp * dt;
        if (col.y - col.n * 16 > H) { col.y = -Math.random() * 120; col.n = 6 + ((Math.random() * 14) | 0); }
        for (let j = 0; j < col.n; j++) { const y = col.y - j * 16; if (y < -16 || y > H + 16) continue; c.fillStyle = j === 0 ? 'rgba(220,255,255,.45)' : `rgba(236,72,153,${0.2 * (1 - j / col.n)})`; c.fillText(String.fromCharCode(0x30a0 + ((col.seed + j * 7 + Math.floor(t * 3 + j)) % 96)), col.x, y); }
      }
    } },
};
function scWorld(wrap, g) {
  const id = scSceneId(g);
  if (!SC_SCENES[id]) return;
  wrap.classList.add('has-world', 'sc-' + id);
  if (!SCW.bg) {
    SCW.bg = document.createElement('canvas'); SCW.bg.className = 'sc-world-bg';
    SCW.fx = document.createElement('canvas'); SCW.fx.className = 'sc-world-fx'; SCW.fctx = SCW.fx.getContext('2d');
    addEventListener('resize', () => { SCW.key = null; });
  }
  if (!SCW.bg.isConnected) { document.body.prepend(SCW.fx); document.body.prepend(SCW.bg); SCW.key = null; }
  SCW.on = true; SCW.wrap = wrap; SCW.drawn = false;
  if (SC.id !== id) { SC.id = id; SC.bg = null; SC.drawn = false; }
  if (!SC.reduced && window.matchMedia) SC.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!SC.raf) { SC.last = performance.now(); SC.raf = requestAnimationFrame(scLoop); }
}
function scWorldOff() {
  if (!SCW.on && !(SCW.bg && SCW.bg.isConnected)) return;
  SCW.on = false; SCW.wrap = null;
  if (SCW.bg) { SCW.bg.remove(); SCW.fx.remove(); }
}
function scWorldBuild() {
  const W = innerWidth, H = innerHeight, d = Math.min(1.5, window.devicePixelRatio || 1);
  SCW.bg.width = Math.round(W * 0.5); SCW.bg.height = Math.round(H * 0.5);  // it is blurred anyway: half size is plenty
  SCW.fx.width = Math.round(W * d); SCW.fx.height = Math.round(H * d);
  const c = SCW.bg.getContext('2d'); c.setTransform(0.5, 0, 0, 0.5, 0, 0);
  const s = Math.max(W / SC.w, H / SC.h) * 1.04, dw = SC.w * s, dh = SC.h * s, x = (W - dw) / 2, y = H - dh;
  c.drawImage(SC.bg, x, y, dw, dh); if (SC.fg) c.drawImage(SC.fg, x, y, dw, dh);
  c.fillStyle = scLin(c, 0, 0, 0, H, [[0, 'rgba(4,5,10,.3)'], [0.45, 'rgba(4,5,10,.44)'], [1, 'rgba(4,5,10,.5)']]); c.fillRect(0, 0, W, H);
  SCW.w = W; SCW.h = H; SCW.d = d; SCW.P = {};
  for (const k of SC_WX[SC.id] || []) SC_WXK[k].init(SCW.P, W, H);
  SCW.key = SC.id + '|' + W + 'x' + H;
}
function scWorldFrame(dt) {
  if (SCW.key !== SC.id + '|' + innerWidth + 'x' + innerHeight) scWorldBuild();
  const c = SCW.fctx, W = SCW.w, H = SCW.h, S = SC_SCENES[SC.id];
  c.setTransform(SCW.d, 0, 0, SCW.d, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
  c.save(); for (const k of SC_WX[SC.id] || []) SC_WXK[k].draw(c, SCW.P, SC.t, dt, W, H); c.restore();
  if (SC.flash > 0.02) { c.fillStyle = `rgba(${S.flashCol || '255,255,255'},${SC.flash * 0.16})`; c.fillRect(0, 0, W, H); }
  SCW.drawn = true;
}
