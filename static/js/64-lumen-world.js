// The reef you walk. Every floor of the dive (its room graph from genMap) becomes a tile world seen
// from above: each room is a chamber of sand inside rock, neighbours are joined by short passages,
// kelp beds are fields of tall kelp, and every chamber keeps its thing in the middle (a creature,
// the guardian's gate, the hermit, a wreck...). The diver walks tile by tile; stepping through tall
// kelp can start a wild encounter. Only a seed and the diver's tile are saved: the tiles are rebuilt
// from the room graph. The rules live here and are pure; draw() paints a frame on a 2D canvas.
// 65-lumen.js decides what a step means for the dive (fights, rooms, reach).
'use strict';
const LumenWorld = (() => {
  // one cell of the room grid is a block of BW × BH tiles; the chamber sits around its middle
  const BW = 9, BH = 7, MIDX = 4, MIDY = 3;
  const ROCK = 0, SAND = 1, PATH = 2, KELP = 3, CORAL = 4, FEATURE = 5;
  const WALK = new Set([SAND, PATH, KELP]);
  // a wild encounter needs a few quiet steps first, then each kelp step rolls
  const GAP = 3, ODDS_BED = 0.16, ODDS_PATCH = 0.12;
  const DIR = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  const mk = (x, y) => x + ',' + y;

  // a small deterministic hash: the same seed always grows the same reef
  function hash(seed, a, b, c = 0) {
    let h = (seed ^ Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x7f4a, 0xc2b2ae35) ^ Math.imul(c + 0x165667, 0x27d4eb2f)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x45d9f3b) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // the tile world of one floor
  function build(map, seed, floor = 1) {
    seed = (seed >>> 0) || 1;
    let mw = 9, mh = 7;
    const live = Object.entries(map.rooms).filter(([, r]) => !r.hidden);
    for (const [, r] of live) {
      mw = Math.max(mw, r.x + 1);
      mh = Math.max(mh, r.y + 1);
    }
    const w = mw * BW, h = mh * BH, t = new Uint8Array(w * h);
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? t[y * w + x] : ROCK);
    const rooms = {};
    for (const [key, r] of live) {
      const big = r.t === 'start' || r.t === 'boss' || r.t === 'kelp' || r.t === 'shoal';
      const cw = big || hash(seed, r.x, r.y, 1) < 0.62 ? 7 : 5;
      const ch = big || hash(seed, r.x, r.y, 2) < 0.62 ? 5 : 3;
      const cx = r.x * BW + MIDX, cy = r.y * BH + MIDY;
      const c = { key, t: r.t, cx, cy, x0: cx - (cw - 1) / 2, x1: cx + (cw - 1) / 2, y0: cy - (ch - 1) / 2, y1: cy + (ch - 1) / 2 };
      for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) set(x, y, SAND);
      rooms[key] = c;
    }
    // passages: east and south of every chamber, straight through the middle row or column
    for (const c of Object.values(rooms)) {
      const [rx, ry] = c.key.split(',').map(Number);
      const e = rooms[mk(rx + 1, ry)], s = rooms[mk(rx, ry + 1)];
      if (e) for (let x = c.x1 + 1; x < e.x0; x++) set(x, c.cy, PATH);
      if (s) for (let y = c.y1 + 1; y < s.y0; y++) set(c.cx, y, PATH);
    }
    for (const c of Object.values(rooms)) {
      const [rx, ry] = c.key.split(',').map(Number);
      const corners = [[c.x0, c.y0], [c.x1, c.y0], [c.x0, c.y1], [c.x1, c.y1]];
      if (c.t === 'kelp') {
        // a bed: tall kelp nearly everywhere, a few sandy clearings
        for (let y = c.y0; y <= c.y1; y++)
          for (let x = c.x0; x <= c.x1; x++) if (hash(seed, x, y, 3) > 0.1) set(x, y, KELP);
        continue;
      }
      set(c.cx, c.cy, FEATURE);
      // the corners grow coral or crumble into the rock: never on the way anywhere
      if (c.x1 - c.x0 >= 6 && c.y1 - c.y0 >= 4)
        corners.forEach(([x, y], i) => {
          const p = hash(seed, rx, ry, 10 + i);
          if (p < 0.34) set(x, y, CORAL);
          else if (p < 0.52 && c.t !== 'start') set(x, y, ROCK);
        });
    }
    // deeper floors grow kelp between places: patches in chambers, tufts across passages
    const patches = Math.max(0, Math.min(6, floor - 1));
    const hosts = Object.values(rooms).filter(c => c.t !== 'kelp' && c.t !== 'start' && c.t !== 'boss')
      .sort((a, b) => hash(seed, a.cx, a.cy, 20) - hash(seed, b.cx, b.cy, 20));
    for (const c of hosts.slice(0, patches)) {
      const left = hash(seed, c.cx, c.cy, 21) < 0.5, top = hash(seed, c.cx, c.cy, 22) < 0.5;
      const x0 = left ? c.x0 : c.x1 - 1, y0 = top ? c.y0 : c.y1 - 1;
      for (let y = y0; y <= y0 + 1; y++)
        for (let x = x0; x <= x0 + 1; x++) if (get(x, y) === SAND && (Math.abs(x - c.cx) > 1 || Math.abs(y - c.cy) > 1 || c.y1 - c.y0 < 4)) set(x, y, KELP);
    }
    if (floor >= 3)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) if (t[y * w + x] === PATH && hash(seed, x, y, 30) < 0.3 + Math.min(0.25, floor * 0.02)) set(x, y, KELP);
    return { w, h, t, rooms, seed, floor };
  }

  const tile = (W, x, y) => (x >= 0 && y >= 0 && x < W.w && y < W.h ? W.t[y * W.w + x] : ROCK);
  const walkable = (W, x, y) => WALK.has(tile(W, x, y));
  const blockOf = (x, y) => mk(Math.floor(x / BW), Math.floor(y / BH));
  // the room a tile belongs to: the block it lies in, if there is a chamber there
  function roomAt(W, x, y) {
    if (x < 0 || y < 0 || x >= W.w || y >= W.h) return null;
    const k = blockOf(x, y);
    return W.rooms[k] ? k : null;
  }
  // where a new floor puts you: just below the rope you came down
  function spawn(W, map) {
    const c = W.rooms[map.at] || Object.values(W.rooms).find(r => r.t === 'start') || Object.values(W.rooms)[0];
    if (!c) return { px: 0, py: 0, f: 'd' };
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1]])
      if (walkable(W, c.cx + dx, c.cy + dy)) return { px: c.cx + dx, py: c.cy + dy, f: 'd' };
    return { px: c.cx, py: c.cy, f: 'd' };
  }
  // the walkable tile of a room nearest to (x, y): to put the diver back where the dive says they are
  function nearest(W, key, x, y) {
    let best = null, bd = Infinity;
    for (let ty = 0; ty < W.h; ty++) {
      for (let tx = 0; tx < W.w; tx++) {
        if (!walkable(W, tx, ty) || roomAt(W, tx, ty) !== key) continue;
        const d = Math.abs(tx - x) + Math.abs(ty - y);
        if (d < bd) { bd = d; best = { px: tx, py: ty }; }
      }
    }
    return best;
  }
  // the tile in front of you
  const ahead = (x, y, f) => [x + (DIR[f] || DIR.d)[0], y + (DIR[f] || DIR.d)[1]];
  const facing = (dx, dy) => (dx > 0 ? 'r' : dx < 0 ? 'l' : dy < 0 ? 'u' : 'd');
  // can you take this step at all (rock, coral and features stop you; rooms are the game's call)
  function canStep(W, x, y, f) {
    const [nx, ny] = ahead(x, y, f);
    return walkable(W, nx, ny);
  }
  // a kelp step: does something rustle out of it? `steps` counts the steps since the last encounter
  function encounter(W, x, y, steps, r = Math.random()) {
    if (tile(W, x, y) !== KELP || steps < GAP) return false;
    const c = W.rooms[roomAt(W, x, y)];
    return r < (c && c.t === 'kelp' ? ODDS_BED : ODDS_PATCH);
  }
  // which bed a kelp tile draws from: its own bed, or the nearest bed with creatures left
  function bedFor(W, map, key) {
    const own = map.rooms[key];
    if (own && own.t === 'kelp') return own.left == null || own.left > 0 ? key : null;
    if (!own) return null;
    let best = null, bd = Infinity;
    for (const [k, r] of Object.entries(map.rooms)) {
      if (r.t !== 'kelp' || r.hidden || (r.left != null && r.left <= 0)) continue;
      const d = Math.abs(r.x - own.x) + Math.abs(r.y - own.y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  // a short walk to a clicked tile (breadth first); ok(x, y) says which tiles you may cross
  function path(W, from, to, ok = () => true, limit = 2500) {
    const [fx, fy] = from, [tx, ty] = to;
    if (fx === tx && fy === ty) return [];
    const prev = new Map([[fy * W.w + fx, -1]]), q = [[fx, fy]];
    for (let i = 0; i < q.length && i < limit; i++) {
      const [x, y] = q[i];
      for (const f of ['u', 'd', 'l', 'r']) {
        const nx = x + DIR[f][0], ny = y + DIR[f][1], id = ny * W.w + nx;
        if (prev.has(id) || !walkable(W, nx, ny) || !ok(nx, ny)) continue;
        prev.set(id, { id: y * W.w + x, f });
        if (nx === tx && ny === ty) {
          const out = [];
          for (let p = prev.get(id); p !== -1; p = prev.get(p.id)) {
            out.unshift(p.f);
            if (p.id === fy * W.w + fx) break;
          }
          return out;
        }
        q.push([nx, ny]);
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------ the painter (browser only) */
  const P2 = {};
  const path2 = d => (P2[d] ||= new Path2D(d));
  const lerp = (a, b, k) => a + (b - a) * k;
  function rgba(hex, a) {
    const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0;
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  // the zone tints the sand and the rock a little: sunlit shallows are warm, the trench is cold
  function palette(hue) {
    const h = (36 + hue * 0.12 + 360) % 360, r = (215 + hue * 0.4 + 360) % 360;
    return {
      sand: 'hsl(' + h + ',46%,64%)', sand2: 'hsl(' + h + ',44%,62%)', sand3: 'hsl(' + h + ',50%,72%)',
      path: 'hsl(' + h + ',26%,50%)', rock: 'hsl(' + r + ',18%,16%)', rock2: 'hsl(' + r + ',14%,27%)',
      rock3: 'hsl(' + r + ',12%,40%)', deep: 'hsl(' + r + ',45%,7%)', water: 'hsl(' + ((195 + hue + 360) % 360) + ',70%,30%)',
    };
  }
  // the little ones in the reef
  function fish(ctx, x, y, s, color, t, dir = 1, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.globalAlpha *= alpha;
    const wag = Math.sin(t * 7) * 0.25;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.5, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0);
    ctx.lineTo(-s * 0.8, -s * (0.28 + wag * 0.3));
    ctx.lineTo(-s * 0.8, s * (0.28 - wag * 0.3));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.ellipse(s * 0.05, -s * 0.1, s * 0.28, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s * 0.26, -s * 0.06, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#071622';
    ctx.beginPath();
    ctx.arc(s * 0.29, -s * 0.06, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function shadow(ctx, x, y, w, a = 0.28) {
    ctx.fillStyle = 'rgba(4,14,24,' + a + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // a 24×24 icon path, centred and scaled
  function glyph(ctx, d, x, y, size, stroke, width = 1.8, fill) {
    ctx.save();
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 24, size / 24);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path2(d));
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(path2(d));
    ctx.restore();
  }
  // the diver: a little glowing manta, wings beating faster while it swims
  function manta(ctx, x, y, T, f, color, t, moving, still) {
    const ang = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 }[f] ?? Math.PI / 2;
    const flap = still ? 0 : Math.sin(t * (moving ? 16 : 4)) * (moving ? 0.22 : 0.1);
    shadow(ctx, x, y + T * 0.32, T * 0.34, 0.32);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const s = T * 0.56;
    ctx.shadowColor = color;
    ctx.shadowBlur = T * 0.35;
    const g = ctx.createLinearGradient(-s, 0, s, 0);
    g.addColorStop(0, '#0d2f45');
    g.addColorStop(0.55, rgba(color, 0.95));
    g.addColorStop(1, '#e9fffb');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s * 0.85, 0);
    ctx.quadraticCurveTo(s * 0.35, -s * 0.25, 0, -s * (0.95 + flap));
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.35, -s * 0.55, -s * 0.12);
    ctx.lineTo(-s * 0.55, s * 0.12);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.35, 0, s * (0.95 + flap));
    ctx.quadraticCurveTo(s * 0.35, s * 0.25, s * 0.85, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(4,22,36,.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // the tail
    ctx.strokeStyle = rgba(color, 0.85);
    ctx.lineWidth = Math.max(1.5, T * 0.04);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    ctx.quadraticCurveTo(-s * 0.95, Math.sin(t * 5) * s * 0.18, -s * 1.3, Math.sin(t * 5 + 1) * s * 0.1);
    ctx.stroke();
    // head fins and eyes
    ctx.fillStyle = '#062033';
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 0.62, sy * s * 0.13, s * 0.07, s * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 0.64, sy * s * 0.14, s * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // the lamp on its back
    const lg = ctx.createRadialGradient(x, y, 0, x, y, T * 0.3);
    lg.addColorStop(0, 'rgba(255,255,240,.95)');
    lg.addColorStop(0.25, rgba(color, 0.5));
    lg.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(x, y, T * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  function kelpTile(ctx, x, y, T, t, seed, tx, ty, spent, still, over) {
    // three blades per tile, rooted at the bottom; sway with the current
    for (let i = 0; i < 4; i++) {
      const hh = hash(seed, tx, ty, 40 + i);
      const bx = x + T * (0.14 + i * 0.24 + (hh - 0.5) * 0.12), by = y + T * (0.95 - (i % 2) * 0.12);
      const len = T * (spent ? 0.7 : 1.05 + hh * 0.35) * (over ? 0.55 : 1);
      const sway = still ? 0 : Math.sin(t * 1.6 + tx * 0.7 + ty * 1.3 + i) * T * 0.16;
      ctx.strokeStyle = spent ? (i % 2 ? '#7d8a4c' : '#6b7a42') : (i % 2 ? '#2fae6a' : '#1f8f59');
      ctx.lineWidth = T * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway * 0.4, by - len * 0.55, bx + sway, by - len);
      ctx.stroke();
      ctx.strokeStyle = spent ? 'rgba(220,220,160,.25)' : 'rgba(170,255,190,.35)';
      ctx.lineWidth = T * 0.035;
      ctx.beginPath();
      ctx.moveTo(bx - T * 0.02, by - T * 0.05);
      ctx.quadraticCurveTo(bx + sway * 0.4 - T * 0.02, by - len * 0.55, bx + sway - T * 0.02, by - len + T * 0.06);
      ctx.stroke();
    }
  }
  function coral(ctx, x, y, T, kind, t, still) {
    const cx = x + T / 2, cy = y + T * 0.62;
    shadow(ctx, cx, y + T * 0.86, T * 0.36, 0.25);
    if (kind < 0.33) {
      ctx.strokeStyle = '#ff7f8f';
      ctx.lineWidth = T * 0.1;
      ctx.lineCap = 'round';
      const sw = still ? 0 : Math.sin(t * 1.2 + x) * T * 0.03;
      for (const [a, l] of [[-0.6, 0.45], [0, 0.6], [0.55, 0.42]]) {
        ctx.beginPath();
        ctx.moveTo(cx, y + T * 0.86);
        ctx.quadraticCurveTo(cx + a * T * 0.2, cy - T * 0.1, cx + a * T * 0.42 + sw, y + T * (0.86 - l - 0.25));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd1d6';
      for (const a of [-0.6, 0, 0.55]) {
        ctx.beginPath();
        ctx.arc(cx + a * T * 0.42 + sw, y + T * (0.12 + Math.abs(a) * 0.2), T * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind < 0.66) {
      const g = ctx.createRadialGradient(cx - T * 0.1, cy - T * 0.12, T * 0.05, cx, cy, T * 0.38);
      g.addColorStop(0, '#ffc87a');
      g.addColorStop(1, '#c46a3c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, T * 0.38, T * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,50,20,.45)';
      ctx.lineWidth = T * 0.03;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - T * 0.3, cy + i * T * 0.08);
        ctx.quadraticCurveTo(cx, cy + i * T * 0.08 - T * 0.08, cx + T * 0.3, cy + i * T * 0.08);
        ctx.stroke();
      }
    } else {
      for (const [dx, hgt, col] of [[-0.2, 0.55, '#8f6bff'], [0.05, 0.75, '#b391ff'], [0.25, 0.45, '#7b5be0']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(cx + dx * T - T * 0.08, y + T * (0.86 - hgt), T * 0.16, T * hgt, T * 0.06);
        ctx.fill();
        ctx.fillStyle = '#2b1a52';
        ctx.beginPath();
        ctx.ellipse(cx + dx * T, y + T * (0.88 - hgt), T * 0.06, T * 0.03, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  function plinth(ctx, cx, cy, T, col) {
    shadow(ctx, cx, cy + T * 0.3, T * 0.42, 0.3);
    ctx.fillStyle = '#3d4b57';
    ctx.beginPath();
    ctx.ellipse(cx, cy + T * 0.22, T * 0.36, T * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a6b78';
    ctx.beginPath();
    ctx.ellipse(cx, cy + T * 0.16, T * 0.3, T * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (col) {
      const g = ctx.createRadialGradient(cx, cy - T * 0.15, 0, cx, cy - T * 0.15, T * 0.55);
      g.addColorStop(0, rgba(col, 0.45));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - T * 0.15, T * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // the thing in the middle of a chamber, by what the room is and what is left of it
  function feature(ctx, v, c, r, x, y, T, t) {
    const cx = x + T / 2, cy = y + T / 2, still = v.still, bob = still ? 0 : Math.sin(t * 2 + c.cx) * T * 0.06;
    const known = v.known(r), done = r.d, ty = r.t;
    if (ty === 'start') {
      // the rope you came down, with its buoy
      ctx.strokeStyle = '#c9a66b';
      ctx.lineWidth = T * 0.07;
      ctx.beginPath();
      ctx.moveTo(cx, y - T * 3);
      ctx.quadraticCurveTo(cx + (still ? 0 : Math.sin(t) * T * 0.15), cy - T, cx, cy);
      ctx.stroke();
      shadow(ctx, cx, cy + T * 0.3, T * 0.35);
      ctx.fillStyle = '#e0533f';
      ctx.beginPath();
      ctx.arc(cx, cy + bob * 0.5, T * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4efe1';
      ctx.fillRect(cx - T * 0.24, cy - T * 0.05 + bob * 0.5, T * 0.48, T * 0.1);
      return;
    }
    if ((ty === 'fight' || ty === 'echo' || ty === 'shoal') && done) {
      // a cleared chamber: the creature's spot, a few shells and a pearl glint
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + T * 0.15, T * 0.34, T * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, col] of [[-0.16, '#f2d8c4'], [0.14, '#e8c3e0'], [0, '#fff8ea']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx + dx * T, cy + T * 0.12 + (dx ? 0 : -T * 0.06), T * (dx ? 0.07 : 0.06), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (ty === 'fight') {
      if (!known) {
        // a shadow circling in the dark: something lives here
        const a = t * 1.3 + c.cx;
        shadow(ctx, cx, cy + T * 0.3, T * 0.3, 0.2);
        fish(ctx, cx + Math.cos(a) * T * 0.12, cy + bob, T * 0.7, 'rgba(10,25,40,.85)', t, Math.sin(a) > 0 ? 1 : -1);
        if (v.alertKey === c.key) return;
        ctx.fillStyle = 'rgba(220,240,255,.85)';
        ctx.font = '700 ' + Math.round(T * 0.34) + 'px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', cx, cy - T * 0.32 + bob);
        return;
      }
      shadow(ctx, cx, cy + T * 0.3, T * 0.3);
      fish(ctx, cx, cy + bob, T * 0.72, v.creatureColor(c), t, Math.sin(t * 0.7 + c.cx) > 0 ? 1 : -1);
      return;
    }
    if (ty === 'shoal') {
      shadow(ctx, cx, cy + T * 0.32, T * 0.4, 0.22);
      for (let i = 0; i < 3; i++) {
        const a = (still ? 0 : t * 1.4) + i * 2.09;
        fish(ctx, cx + Math.cos(a) * T * 0.28, cy + Math.sin(a) * T * 0.16 + bob, T * 0.42, ['#ff9b6e', '#ffd36e', '#7cf2de'][i], t + i, Math.sin(a) < 0 ? 1 : -1);
      }
      return;
    }
    if (ty === 'echo') {
      fish(ctx, cx, cy + bob, T * 0.72, '#c9b8ff', t, 1, 0.45 + 0.25 * Math.sin(t * 3));
      return;
    }
    if (ty === 'boss') {
      // the guardian's gate: two pillars, an arch, a dark current inside
      for (const sx of [-1, 1]) {
        ctx.fillStyle = '#56606d';
        ctx.fillRect(cx + sx * T * 0.42 - T * 0.11, cy - T * 0.55, T * 0.22, T * 0.95);
        ctx.fillStyle = '#7b8794';
        ctx.fillRect(cx + sx * T * 0.42 - T * 0.11, cy - T * 0.55, T * 0.22, T * 0.08);
      }
      ctx.fillStyle = '#6b7682';
      ctx.beginPath();
      ctx.ellipse(cx, cy - T * 0.55, T * 0.56, T * 0.2, 0, Math.PI, 0);
      ctx.fill();
      const g = ctx.createRadialGradient(cx, cy - T * 0.05, 0, cx, cy - T * 0.05, T * 0.38);
      g.addColorStop(0, done ? 'rgba(255,220,120,.8)' : 'rgba(255,211,110,.55)');
      g.addColorStop(0.5, 'rgba(60,20,80,.8)');
      g.addColorStop(1, 'rgba(10,5,20,.9)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - T * 0.31, cy - T * 0.5, T * 0.62, T * 0.88);
      ctx.save();
      ctx.shadowColor = '#ffd36e';
      ctx.shadowBlur = T * 0.3;
      glyph(ctx, v.icon('crown'), cx, cy - T * 0.08 + bob * 0.6, T * 0.46, '#ffd36e', 2);
      ctx.restore();
      return;
    }
    if (ty === 'shop') {
      // the hermit: a crab under a big spiral shell, a pearl on a stall
      shadow(ctx, cx, cy + T * 0.32, T * 0.4);
      ctx.strokeStyle = '#d4553f';
      ctx.lineWidth = T * 0.05;
      for (const sx of [-1, 1])
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + sx * T * 0.12, cy + T * 0.12);
          ctx.lineTo(cx + sx * T * (0.32 + i * 0.03), cy + T * (0.06 + i * 0.1) + (still ? 0 : Math.sin(t * 6 + i) * T * 0.02));
          ctx.stroke();
        }
      ctx.fillStyle = '#e8644a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + T * 0.1, T * 0.2, T * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      glyph(ctx, v.icon('shell'), cx, cy - T * 0.14 + bob * 0.3, T * 0.62, '#7a4a2a', 1.6, '#f3c98b');
      ctx.fillStyle = '#fff';
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + sx * T * 0.08, cy + T * 0.02, T * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (ty === 'wreck') {
      // a broken hull lying on its side
      shadow(ctx, cx, cy + T * 0.3, T * 0.48, 0.3);
      ctx.save();
      ctx.translate(cx, cy + T * 0.1);
      ctx.rotate(-0.25);
      ctx.fillStyle = done ? '#4f3a2a' : '#7a5636';
      ctx.beginPath();
      ctx.moveTo(-T * 0.48, -T * 0.08);
      ctx.lineTo(T * 0.42, -T * 0.16);
      ctx.quadraticCurveTo(T * 0.4, T * 0.2, T * 0.1, T * 0.24);
      ctx.lineTo(-T * 0.36, T * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,18,10,.6)';
      ctx.lineWidth = T * 0.03;
      for (const yy of [0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(-T * 0.4, yy * T);
        ctx.lineTo(T * 0.36, yy * T - T * 0.04);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5c4027';
      ctx.lineWidth = T * 0.06;
      ctx.beginPath();
      ctx.moveTo(-T * 0.05, -T * 0.1);
      ctx.lineTo(T * 0.12, -T * 0.62);
      ctx.stroke();
      ctx.restore();
      if (!done) {
        ctx.fillStyle = 'rgba(255,240,180,' + (0.5 + 0.4 * Math.sin(t * 3)) + ')';
        ctx.beginPath();
        ctx.arc(cx + T * 0.18, cy + T * 0.05, T * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (ty === 'pocket') {
      // a dome of trapped air
      const R = T * (done ? 0.22 : 0.4) * (1 + (still ? 0 : Math.sin(t * 2) * 0.03));
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(0.6, 'rgba(160,230,255,.18)');
      g.addColorStop(1, 'rgba(200,245,255,.5)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,252,255,.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return;
    }
    if (ty === 'discover' || ty === 'secret') {
      const col = ty === 'secret' ? '#c9b8ff' : '#ffd36e';
      plinth(ctx, cx, cy, T, done ? null : col);
      ctx.save();
      ctx.translate(cx, cy - T * 0.18 + bob);
      if (!still) ctx.rotate(Math.sin(t) * 0.25);
      glyph(ctx, v.icon(ty === 'secret' ? 'spark' : 'spark'), 0, 0, T * 0.5, done ? '#7d8a96' : col, 1.6, done ? null : rgba(col, 0.35));
      ctx.restore();
      return;
    }
    // event rooms and anything new: a stone plinth with the room's sign glowing above it
    const col = done ? '#7d8a96' : (v.eventColor(r) || '#7cf2de');
    plinth(ctx, cx, cy, T, done ? null : col);
    glyph(ctx, v.icon(v.roomIcon(ty)), cx, cy - T * 0.18 + bob, T * 0.48, col, 1.8);
  }

  // one frame. v carries the world, the floor's rooms and how to read them, the camera and the clock
  function draw(ctx, v) {
    const { W, map, T, t, cw, ch, still } = v, pal = v.pal || palette(v.hue || 0);
    const camx = v.cam.x * T + T / 2 - cw / 2, camy = v.cam.y * T + T / 2 - ch / 2;
    ctx.fillStyle = pal.deep;
    ctx.fillRect(0, 0, cw, ch);
    const tx0 = Math.max(-2, Math.floor(camx / T) - 1), ty0 = Math.max(-2, Math.floor(camy / T) - 2);
    const tx1 = Math.ceil((camx + cw) / T) + 1, ty1 = Math.ceil((camy + ch) / T) + 2;
    const fogOf = {};
    const fog = key => {
      if (key == null) return 2;
      if (fogOf[key] != null) return fogOf[key];
      const r = map.rooms[key];
      return (fogOf[key] = !r || !v.seen(r) ? 2 : !v.reach(r) ? 1 : 0);
    };
    const sx = x => Math.round(x * T - camx), sy = y => Math.round(y * T - camy);
    const open = (x, y) => tile(W, x, y) !== ROCK;
    // the ground
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        const k = tile(W, x, y), px = sx(x), py = sy(y), hh = hash(W.seed, x, y, 7);
        if (k === ROCK) {
          const edge = open(x + 1, y) || open(x - 1, y) || open(x, y + 1) || open(x, y - 1) ||
            open(x + 1, y + 1) || open(x - 1, y - 1) || open(x + 1, y - 1) || open(x - 1, y + 1);
          if (!edge) {
            if (hh < 0.18) {
              ctx.fillStyle = pal.rock;
              ctx.beginPath();
              ctx.arc(px + T * (0.3 + hh * 2), py + T * (0.4 + hh), T * (0.12 + hh * 0.4), 0, Math.PI * 2);
              ctx.fill();
            }
            continue;
          }
          // a rock wall: lumpy boulders lit from above, and a cliff face where the floor lies below
          ctx.fillStyle = pal.rock;
          ctx.fillRect(px, py, T + 1, T + 1);
          for (let i = 0; i < 2; i++) {
            const a = hash(W.seed, x, y, 100 + i), b = hash(W.seed, x, y, 110 + i), rr = T * (0.3 + a * 0.16);
            const bx = px + T * (0.3 + i * 0.42 + (b - 0.5) * 0.2), by = py + T * (0.36 + (1 - i) * 0.12 + (a - 0.5) * 0.2);
            ctx.fillStyle = 'rgba(0,0,0,.25)';
            ctx.beginPath();
            ctx.ellipse(bx + 2, by + 3, rr, rr * 0.8, b, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = pal.rock2;
            ctx.beginPath();
            ctx.ellipse(bx, by, rr, rr * 0.8, b, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = pal.rock3;
            ctx.beginPath();
            ctx.ellipse(bx - rr * 0.3, by - rr * 0.35, rr * 0.4, rr * 0.2, -0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          if (open(x, y + 1)) {
            ctx.fillStyle = pal.rock2;
            ctx.fillRect(px, py + T * 0.55, T + 1, T * 0.2);
            ctx.fillStyle = pal.rock;
            ctx.fillRect(px, py + T * 0.75, T + 1, T * 0.25 + 1);
            ctx.strokeStyle = 'rgba(0,0,0,.28)';
            ctx.lineWidth = 1;
            for (let i = 1; i < 4; i++) {
              const lx = px + T * (i / 4 + (hash(W.seed, x, y, 120 + i) - 0.5) * 0.1);
              ctx.beginPath();
              ctx.moveTo(lx, py + T * 0.6);
              ctx.lineTo(lx + 2, py + T * 0.98);
              ctx.stroke();
            }
            ctx.fillStyle = pal.rock3;
            ctx.fillRect(px, py + T * 0.53, T + 1, 2);
          }
          continue;
        }
        ctx.fillStyle = k === PATH ? pal.path : hh < 0.3 ? pal.sand2 : pal.sand;
        ctx.fillRect(px, py, T + 1, T + 1);
        // sand grains and ripples
        ctx.fillStyle = 'rgba(255,240,210,.14)';
        for (let i = 0; i < 3; i++) {
          const a = hash(W.seed, x, y, 50 + i), b = hash(W.seed, x, y, 60 + i);
          ctx.fillRect(px + a * T, py + b * T, 2, 2);
        }
        if (k === PATH) {
          ctx.fillStyle = 'rgba(30,40,50,.25)';
          for (let i = 0; i < 4; i++) {
            const a = hash(W.seed, x, y, 70 + i), b = hash(W.seed, x, y, 80 + i);
            ctx.beginPath();
            ctx.ellipse(px + a * T, py + b * T, T * 0.07, T * 0.05, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = 'rgba(255,245,220,.13)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + T * 0.1, py + T * (0.3 + hh * 0.4));
          ctx.quadraticCurveTo(px + T * 0.5, py + T * (0.2 + hh * 0.4), px + T * 0.9, py + T * (0.3 + hh * 0.4));
          ctx.stroke();
        }
        if (k === KELP) {
          ctx.fillStyle = 'rgba(20,90,50,.35)';
          ctx.fillRect(px, py, T + 1, T + 1);
        }
        // the light dancing on the floor
        if (!still) {
          const c = Math.sin(t * 1.3 + x * 0.9 + Math.sin(y * 0.7 + t * 0.8) * 2) * 0.5 + 0.5;
          ctx.fillStyle = 'rgba(210,255,250,' + (c * c * 0.09).toFixed(3) + ')';
          ctx.beginPath();
          ctx.ellipse(px + T * 0.5, py + T * 0.5, T * 0.46, T * 0.22, (x + y) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // a cliff shadow under rock to the north
        if (!open(x, y - 1)) {
          ctx.fillStyle = 'rgba(5,15,25,.22)';
          ctx.fillRect(px, py, T + 1, T * 0.4);
          ctx.fillRect(px, py, T + 1, T * 0.2);
          ctx.fillRect(px, py, T + 1, T * 0.08);
        }
        if (!open(x - 1, y)) {
          ctx.fillStyle = 'rgba(5,15,25,.18)';
          ctx.fillRect(px, py, T * 0.12, T + 1);
        }
        // shells, pebbles and starfish on open sand
        if (k === SAND && fog(roomAt(W, x, y)) < 2) {
          if (hh > 0.93) {
            ctx.fillStyle = '#ff9b6e';
            const cx = px + T * 0.6, cy = py + T * 0.62, s = T * 0.13;
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? s * 0.45 : s;
              ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
            }
            ctx.fill();
          } else if (hh > 0.86) {
            ctx.fillStyle = '#f6e7d6';
            ctx.beginPath();
            ctx.ellipse(px + T * 0.35, py + T * 0.7, T * 0.08, T * 0.06, 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (hh > 0.8) {
            ctx.strokeStyle = '#4fae7a';
            ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) {
              ctx.beginPath();
              ctx.moveTo(px + T * 0.5 + i * 3, py + T * 0.8);
              ctx.quadraticCurveTo(px + T * 0.5 + i * 5, py + T * 0.62, px + T * 0.5 + i * 7 + (still ? 0 : Math.sin(t * 2 + x) * 2), py + T * 0.55);
              ctx.stroke();
            }
          }
        }
      }
    }
    // things that stand up: sorted by row so that nearer things cover farther ones
    const things = [];
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        const k = tile(W, x, y);
        if (k === KELP || k === CORAL || k === FEATURE) things.push({ y, z: k === KELP ? 1 : 0, x, k });
      }
    }
    const P = v.player;
    things.push({ y: P.y, z: 0.5, k: 'me' });
    if (v.partner) things.push({ y: v.partner.y, z: 0.4, k: 'pal' });
    things.sort((a, b) => Math.ceil(a.y) - Math.ceil(b.y) || a.z - b.z);
    for (const o of things) {
      if (o.k === 'me') {
        manta(ctx, sx(P.x) + T / 2, sy(P.y) + T / 2 + (still ? 0 : Math.sin(t * 2.4) * T * 0.05), T, P.f, v.color, t, P.moving, still);
        continue;
      }
      if (o.k === 'pal') {
        const q = v.partner, px = sx(q.x) + T / 2, py = sy(q.y) + T / 2 + (still ? 0 : Math.sin(t * 2.4 + 1.4) * T * 0.07);
        shadow(ctx, px, sy(q.y) + T * 0.85, T * 0.26, 0.25);
        ctx.save();
        ctx.shadowColor = q.color;
        ctx.shadowBlur = T * 0.25;
        ctx.translate(px, py);
        if (q.f === 'l') ctx.scale(-1, 1);
        glyph(ctx, q.art, 0, 0, T * 0.74, q.color, 2, rgba(q.color, 0.3));
        ctx.restore();
        continue;
      }
      const px = sx(o.x), py = sy(o.y), key = roomAt(W, o.x, o.y), fg = fog(key);
      if (fg === 2) continue;
      if (o.k === KELP) {
        const r = map.rooms[key];
        const bed = map.rooms[bedFor(W, map, key)];
        const spent = r?.t === 'kelp' ? r.left != null && r.left <= 0 : !bed;
        const under = Math.round(P.x) === o.x && Math.round(P.y) === o.y;
        kelpTile(ctx, px, py, T, t, W.seed, o.x, o.y, spent, still, under);
      } else if (o.k === CORAL) coral(ctx, px, py, T, hash(W.seed, o.x, o.y, 9), t, still);
      else {
        const c = W.rooms[key];
        if (c) {
          // the thing in the middle stands a little taller than a tile
          ctx.save();
          ctx.translate(px + T / 2, py + T * 0.8);
          ctx.scale(1.4, 1.4);
          ctx.translate(-px - T / 2, -py - T * 0.8);
          feature(ctx, v, c, map.rooms[key], px, py, T, t);
          ctx.restore();
        }
      }
    }
    // fog: rooms you have not found are dark, rooms out of reach are dim
    for (const c of Object.values(W.rooms)) {
      const fg = fog(c.key);
      if (!fg) continue;
      const [rx, ry] = c.key.split(',').map(Number);
      const bx = sx(rx * BW), by = sy(ry * BH);
      if (bx > cw || by > ch || bx + BW * T < 0 || by + BH * T < 0) continue;
      ctx.fillStyle = fg === 2 ? 'rgba(2,8,16,.94)' : 'rgba(3,12,24,.5)';
      for (let y = ry * BH; y < ry * BH + BH; y++)
        for (let x = rx * BW; x < rx * BW + BW; x++) if (open(x, y)) ctx.fillRect(sx(x), sy(y), T, T);
      if (fg === 2) {
        // drifting murk at the edges
        for (let i = 0; i < 4; i++) {
          const a = hash(W.seed, rx, ry, 90 + i);
          const fx = bx + T * (1 + a * (BW - 2)), fy = by + T * (1 + hash(W.seed, rx, ry, 95 + i) * (BH - 2));
          const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, T * 2.2);
          g.addColorStop(0, 'rgba(2,8,16,.55)');
          g.addColorStop(1, 'rgba(2,8,16,0)');
          ctx.fillStyle = g;
          ctx.fillRect(fx - T * 2.2, fy - T * 2.2, T * 4.4, T * 4.4);
        }
      } else {
        ctx.fillStyle = 'rgba(200,230,255,.55)';
        ctx.font = '600 ' + Math.round(T * 0.3) + 'px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('out of reach', sx(c.cx) + T / 2, sy(c.y0) + T * 0.2);
      }
    }
    // shafts of light from the surface
    if (v.rays !== false) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const base = ((i * 0.29 + (still ? 0 : t * 0.012 * (i % 2 ? 1 : -1))) % 1 + 1) % 1 * (cw + 400) - 200;
        const wdt = 60 + i * 30;
        const g = ctx.createLinearGradient(0, 0, 0, ch);
        g.addColorStop(0, 'rgba(180,240,255,' + (0.07 * (v.lightK ?? 1)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(180,240,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(base, 0);
        ctx.lineTo(base + wdt, 0);
        ctx.lineTo(base + wdt - ch * 0.35, ch);
        ctx.lineTo(base - ch * 0.35 - wdt * 0.6, ch);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // bubbles
    for (const b of v.bubbles || []) {
      ctx.strokeStyle = 'rgba(220,250,255,' + b.a + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x - camx, b.y - camy, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // the deep is dark: your lamp makes a circle of light
    if (v.dark > 0) {
      const px = sx(P.x) + T / 2, py = sy(P.y) + T / 2, R = T * (4.2 - v.dark * 1.2);
      const g = ctx.createRadialGradient(px, py, R * 0.45, px, py, R * 2.2);
      g.addColorStop(0, 'rgba(1,6,14,0)');
      g.addColorStop(1, 'rgba(1,6,14,' + Math.min(0.62, v.dark).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
    }
    // a name over what you are close to
    for (const lab of v.labels || []) {
      const px = sx(lab.x) + T / 2, py = sy(lab.y) - T * 0.55;
      ctx.font = '700 ' + Math.max(11, Math.round(T * 0.27)) + 'px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      const w = ctx.measureText(lab.text).width + 14;
      ctx.fillStyle = 'rgba(3,16,30,.82)';
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - T * 0.3, w, T * 0.42, 6);
      ctx.fill();
      ctx.strokeStyle = rgba(lab.color || '#7cf2de', 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#e6fbff';
      ctx.fillText(lab.text, px, py - T * 0.01);
    }
    // a creature spots you
    if (v.alert) {
      const px = sx(v.alert.x) + T / 2, py = sy(v.alert.y) - T * 0.75 - (still ? 0 : Math.abs(Math.sin(t * 9)) * T * 0.08);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#0b1a28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - T * 0.22, py - T * 0.3, T * 0.44, T * 0.5, 7);
      ctx.moveTo(px - T * 0.06, py + T * 0.2);
      ctx.lineTo(px, py + T * 0.34);
      ctx.lineTo(px + T * 0.06, py + T * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8413a';
      ctx.font = '900 ' + Math.round(T * 0.42) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', px, py + T * 0.12);
    }
    if (v.flash > 0) {
      ctx.fillStyle = 'rgba(235,255,245,' + v.flash.toFixed(3) + ')';
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  return { BW, BH, ROCK, SAND, PATH, KELP, CORAL, FEATURE, GAP, ODDS_BED, ODDS_PATCH, DIR,
    hash, build, tile, walkable, roomAt, spawn, nearest, ahead, facing, canStep, encounter, bedFor, path, palette, draw };
})();
if (typeof module === 'object') module.exports = LumenWorld;
