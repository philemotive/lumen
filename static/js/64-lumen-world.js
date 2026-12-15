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
      if (c.t === 'calm') {
        // quiet water: nothing in the middle, a little coral garden beside the way
        for (const [x, y] of [[c.cx - 2, c.cy - 1], [c.cx + 2, c.cy + 1], [c.cx + 2, c.cy - 1], [c.cx - 2, c.cy + 1]])
          if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1 && hash(seed, x, y, 24) < 0.6) set(x, y, CORAL);
      } else if (c.t !== 'treasure') set(c.cx, c.cy, FEATURE);   // the treasure room's middle is a pedestal you walk onto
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
    const hosts = Object.values(rooms).filter(c => c.t !== 'kelp' && c.t !== 'start' && c.t !== 'boss' && c.t !== 'calm')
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
  // props (signs, the clinic, trainers, gate boulders) stand on tiles and block them; pickups do not
  const solid = p => p.k === 'sign' || p.k === 'clinic' || p.k === 'npc' || (p.k === 'loot' && !p.gone) || (p.k === 'gate' && !p.open);
  const propAt = (W, x, y) => (W.props || []).find(p => p.x === x && p.y === y && !(p.k === 'item' && p.got) && !p.gone && !(p.k === 'gate' && p.open)) || null;
  const walkable = (W, x, y) => WALK.has(tile(W, x, y)) && !(W.props || []).some(p => p.x === x && p.y === y && solid(p));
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
  /* ------------------------------------------------------------------ props (pure, seeded, saved by the game) */
  // free sand in a chamber that never closes a way: off the middle row and column; `strict` keeps to the outer rows
  function spots(W, c, strict) {   // exported: the game places pickups here
    const out = [];
    if (strict && c.y1 - c.y0 < 4) return out;
    for (let y = c.y0; y <= c.y1; y++)
      for (let x = c.x0; x <= c.x1; x++) {
        if (x === c.cx || y === c.cy || tile(W, x, y) !== SAND) continue;
        if (strict && y !== c.y0 && y !== c.y1) continue;
        out.push([x, y]);
      }
    return out;
  }
  // what stands in this floor: signs, a clinic, a trainer, pickups and (if the diver knows a command) a gate on a dead end
  function genProps(W, map, floor, o = {}) {
    const props = [], used = new Set(), cs = Object.values(W.rooms);
    const take = (c, strict, salt) => {
      const s = spots(W, c, strict).filter(([x, y]) => !used.has(mk(x, y)));
      if (!s.length) return null;
      const [x, y] = s[Math.floor(hash(W.seed, c.cx, c.cy, salt) * s.length)];
      used.add(mk(x, y));
      return [x, y];
    };
    const order = cs.slice().sort((a, b) => hash(W.seed, a.cx, a.cy, 40) - hash(W.seed, b.cx, b.cy, 40));
    const start = cs.find(c => c.t === 'start');
    const plain = order.filter(c => c.t !== 'start' && c.t !== 'boss' && c.t !== 'kelp');
    let n = 0;
    const add = (k, c, xy, extra) => xy && props.push({ id: k[0] + (n++), k, x: xy[0], y: xy[1], room: c.key, ...extra });
    if (start) add('sign', start, take(start, true, 41), { n: 0 });
    if (floor >= 2 && plain[0]) add('sign', plain[0], take(plain[0], true, 42), { n: 1 });
    if (start && floor >= 2 && floor % 3 === 2) add('clinic', start, take(start, true, 43));
    if (floor >= 2 && o.trainers !== false) {   // the dive has its five divers in the rooms already
      const foe = new Set(['fight', 'echo', 'shoal']);
      const t = plain.filter(c => c.y1 - c.y0 >= 4).sort((a, b) => foe.has(a.t) - foe.has(b.t))[0];
      const xy = t && take(t, true, 44);
      if (xy) add('npc', t, xy, { f: xy[1] === t.y0 ? 'd' : 'u', n: Math.floor(hash(W.seed, floor, 7, 45) * 6), beaten: false });
    }
    for (const c of order.filter(c => c.t !== 'boss' && c.t !== 'kelp').slice(0, 3)) {
      if (props.filter(p => p.k === 'item').length >= 2 + (floor > 3 ? 1 : 0)) break;
      const r = hash(W.seed, c.cx, c.cy, 46);
      add('item', c, take(c, false, 47), { kind: r < 0.5 ? 'shell' : r < 0.75 ? 'net' : 'potion', got: false });
    }
    // treasure in the quiet rooms: a chest, an old jar, a giant clam. each one holds a question (65-lumen.js)
    if (o.loot) {
      const kinds = ['chest', 'urn', 'clam'], first = Math.floor(hash(W.seed, floor, 9, 61) * 3);
      let left = o.loot;
      for (const c of order.filter(c => c.t === 'calm')) {
        const xy = left > 0 && (take(c, true, 60) || take(c, false, 61));   // never on the way through the room
        if (xy) add('loot', c, xy, { kind: kinds[(first + left--) % 3] });
      }
    }
    // the way to the guardian is shut until every diver is beaten
    if (o.seal) {
      const b = cs.find(c => c.t === 'boss');
      if (b) for (let y = Math.max(0, b.y0 - 1); y <= b.y1 + 1; y++) for (let x = b.x0 - 1; x <= b.x1 + 1; x++) {
        const inside = x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
        if (!inside && WALK.has(tile(W, x, y))) add('gate', b, [x, y], { gate: b.key, seal: true, open: false });
      }
    }
    if (o.known && floor >= 2 && hash(W.seed, floor, 3, 50) < 0.8) {
      const live = Object.entries(map.rooms).filter(([, r]) => !r.hidden);
      const nb = (r) => live.filter(([, q]) => Math.abs(q.x - r.x) + Math.abs(q.y - r.y) === 1);
      const leaves = live.filter(([k, r]) => r.t !== 'boss' && r.t !== 'start' && r.t !== 'fight' && !r.v && !r.d && nb(r).length === 1 && W.rooms[k])
        .sort((a, b) => hash(W.seed, a[1].x, a[1].y, 51) - hash(W.seed, b[1].x, b[1].y, 51));
      for (const [k, r] of leaves) {
        const pk = mk(nb(r)[0][1].x, nb(r)[0][1].y), lc = W.rooms[k], pc = W.rooms[pk];
        if (!pc) continue;
        const ts = [];
        if (pc.cy === lc.cy) for (let x = Math.min(lc.x1, pc.x1) + 1; x < Math.max(lc.x0, pc.x0); x++) ts.push([x, lc.cy]);
        else for (let y = Math.min(lc.y1, pc.y1) + 1; y < Math.max(lc.y0, pc.y0); y++) ts.push([lc.cx, y]);
        const g = ts[Math.floor(ts.length / 2)];
        if (g && tile(W, g[0], g[1]) === PATH) { add('gate', lc, g, { gate: k, open: false }); break; }
      }
    }
    return props;
  }
  // rooms still shut behind a boulder
  const shut = props => (props || []).filter(p => p.k === 'gate' && !p.open).map(p => p.gate);
  // does this diver see (px, py)? along its facing, in its own chamber, nothing in between
  function sees(W, p, px, py, range = 5) {
    if (p.k !== 'npc' || p.beaten) return false;
    const [dx, dy] = DIR[p.f] || DIR.d;
    for (let i = 1; i <= range; i++) {
      const x = p.x + dx * i, y = p.y + dy * i;
      if (x === px && y === py) return roomAt(W, x, y) === roomAt(W, p.x, p.y);
      if (!walkable(W, x, y)) return false;
    }
    return false;
  }
  // the light of the day: [r, g, b, alpha] for an hour (0..24), smooth: dawn, day, dusk, night. subtle
  const TOD = [[0, 10, 20, 70, .14], [5, 20, 30, 80, .12], [6.5, 255, 160, 110, .07], [8.5, 255, 220, 160, 0],
    [16.5, 255, 220, 160, 0], [18.5, 255, 130, 70, .08], [20, 40, 30, 90, .12], [24, 10, 20, 70, .14]];
  function tint(h) {
    h = ((h % 24) + 24) % 24;
    for (let i = 1; i < TOD.length; i++) {
      if (h <= TOD[i][0]) {
        const a = TOD[i - 1], b = TOD[i], k = (h - a[0]) / (b[0] - a[0]);
        return [1, 2, 3, 4].map(j => a[j] + (b[j] - a[j]) * k);
      }
    }
    return [10, 20, 70, .14];
  }
  const partOfDay = h => (h < 5 || h >= 20 ? 'night' : h < 8.5 ? 'dawn' : h < 17 ? 'day' : 'dusk');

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
  // ---- the Blender atlas (64-lumen-bestiary.js, static/bestiary): sprites when it loaded, the canvas drawings otherwise
  const BS = typeof LumenBestiary === 'object' ? LumenBestiary : null;
  const atlas = () => (BS && BS.hasAtlas() ? BS : null);
  // a sprite frame drawn around a point (the sprite carries its own soft shadow)
  function blit(ctx, f, cx, cy, size, alpha = 1) {
    if (!f) return false;
    if (alpha !== 1) ctx.globalAlpha *= alpha;
    ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    if (alpha !== 1) ctx.globalAlpha /= alpha;
    return true;
  }
  const PROP_OF = { start: 'rope', shop: 'hermit', wreck: 'wreck', pocket: 'pocket', discover: 'discover', secret: 'discover' };
  const PROP_K = { sign: 'sign', gate: 'gate', clinic: 'clinic' };
  // a prop of the atlas, standing on a tile (they may be taller than the tile)
  function atlasProp(ctx, name, x, y, T) {
    const f = BS.prop(name);
    if (!f) return false;
    const s = T * 1.9;
    return blit(ctx, f, x + T / 2, y + T * 0.5 - s * 0.18, s);
  }
  const frameOf = (t, moving, n = 4, rate = 8) => (moving ? Math.floor(t * rate) % n : 0);
  // film grain: one small noise tile, shifted a little every few frames
  let grain = null;
  function grainTile() {
    if (grain || typeof document !== 'object') return grain;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d'), d = g.createImageData(96, 96);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = n;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return (grain = c);
  }
  let dark = null;
  const darkLayer = (cw, ch) => {
    if (typeof document !== 'object') return null;
    if (!dark) dark = document.createElement('canvas');
    if (dark.width !== cw || dark.height !== ch) { dark.width = cw; dark.height = ch; }
    return dark;
  };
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
  // a human diver, seen from above at a slant like a handheld RPG: wetsuit, mask, fins, a tank on
  // the back and a headlamp (the light is still yours). f: u/d/l/r, a walk cycle while moving
  const LOOKS = [
    { suit: '#1f4f7a', skin: '#f1c6a2', hair: '#3a2a1e' },
    { suit: '#5b2f3c', skin: '#c98d62', hair: '#1c1410' },
    { suit: '#2f5a3a', skin: '#e9b48c', hair: '#c8642f' },
    { suit: '#4a3a6e', skin: '#8a5a3c', hair: '#0f0c0a' },
  ];
  function diver(ctx, x, y, T, f, color, t, moving, still, look = LOOKS[0]) {
    const u = T / 32, side = f === 'l' || f === 'r';
    const ph = still || !moving ? 0 : Math.sin(t * 15);
    const lift = -Math.abs(ph) * u;
    shadow(ctx, x, y + 12 * u, 8.5 * u, 0.34);
    ctx.save();
    ctx.translate(x, y + lift);
    if (f === 'l') ctx.scale(-1, 1);
    const blob = (cx, cy, rx, ry, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const box = (bx, by, w, h, r, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, r);
      ctx.fill();
    };
    const suit = look.suit, dark = 'rgba(4,14,24,.55)', fin = '#ffcf3f';
    ctx.lineWidth = Math.max(1, 1.1 * u);
    ctx.strokeStyle = 'rgba(4,14,24,.8)';
    if (side) {
      // legs one behind the other, fins pointing forward
      for (const [k, shade] of [[-1, 0.75], [1, 1]]) {
        const lx = k * ph * 2.2 * u;
        box(lx - 2 * u, 4 * u, 4 * u, 7.5 * u, 1.5 * u, shade < 1 ? '#0d2236' : suit);
        blob(lx + 2.2 * u, 11.6 * u, 3.6 * u, 1.6 * u, shade < 1 ? '#c9a22f' : fin);
      }
      box(-9 * u, -4 * u, 4.5 * u, 10 * u, 2 * u, '#c9d3da');
      box(-8.4 * u, -5.4 * u, 3.2 * u, 2 * u, 1 * u, '#8b979f');
      box(-4.6 * u, -3.5 * u, 9.2 * u, 10 * u, 3.5 * u, suit);
      box(-4.6 * u, 1 * u, 9.2 * u, 1.6 * u, 0.6 * u, color);
      box(-1.6 * u + ph * 2 * u, -2 * u, 3.4 * u, 7.5 * u, 1.6 * u, '#173a5a');
      blob(0.1 * u + ph * 2 * u, 5.8 * u, 1.6 * u, 1.6 * u, look.skin);
      // head: face to the right, hair behind
      blob(0.5 * u, -9 * u, 7 * u, 7 * u, look.skin);
      ctx.fillStyle = look.hair;
      ctx.beginPath();
      ctx.arc(0.5 * u, -9 * u, 7.1 * u, Math.PI * 0.55, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
      box(1.6 * u, -11.6 * u, 6.2 * u, 4.6 * u, 1.8 * u, '#1d3b4f');
      box(2.4 * u, -10.9 * u, 4.8 * u, 3.2 * u, 1.3 * u, 'rgba(127,230,255,.9)');
      blob(5 * u, -9.4 * u, 0.8 * u, 0.9 * u, '#0b1a26');
      ctx.strokeStyle = '#ff6b5a';
      ctx.lineWidth = 1.4 * u;
      ctx.beginPath();
      ctx.moveTo(-3 * u, -8 * u);
      ctx.quadraticCurveTo(-6.5 * u, -12 * u, -4.5 * u, -16 * u);
      ctx.stroke();
    } else {
      const back = f === 'u';
      for (const k of [-1, 1]) {
        const lo = k * ph * 1.6 * u;
        box(k * 3 * u - 2 * u, 4 * u + lo * 0.4, 4 * u, 7 * u + lo, 1.6 * u, suit);
        blob(k * 3.4 * u, 11.4 * u + lo, 2.8 * u, 2 * u, fin);
      }
      if (!back) {
        blob(-6.2 * u, -3.6 * u, 1.6 * u, 1.6 * u, '#c9d3da');
        blob(6.2 * u, -3.6 * u, 1.6 * u, 1.6 * u, '#c9d3da');
      }
      box(-6 * u, -3.5 * u, 12 * u, 10 * u, 4 * u, suit);
      box(-6 * u, 1 * u, 12 * u, 1.6 * u, 0.6 * u, color);
      box(-6 * u, 4.6 * u, 12 * u, 1.3 * u, 0.6 * u, dark);
      for (const k of [-1, 1]) {
        const sw = -k * ph * 1.4 * u;
        box(k * 7.2 * u - 1.7 * u, -2.5 * u + sw, 3.4 * u, 7.2 * u, 1.6 * u, '#173a5a');
        blob(k * 7.2 * u, 5 * u + sw, 1.6 * u, 1.6 * u, look.skin);
      }
      if (back) {
        box(-3.6 * u, -4.5 * u, 7.2 * u, 10.5 * u, 2.6 * u, '#c9d3da');
        box(-3.6 * u, -1.5 * u, 7.2 * u, 1.2 * u, 0.5 * u, '#8b979f');
        box(-3.6 * u, 2.5 * u, 7.2 * u, 1.2 * u, 0.5 * u, '#8b979f');
        blob(0, -9 * u, 7.3 * u, 7.1 * u, look.hair);
        box(-7.3 * u, -10 * u, 14.6 * u, 1.6 * u, 0.8 * u, '#1d3b4f');
      } else {
        blob(0, -9 * u, 7.3 * u, 7.1 * u, look.skin);
        ctx.fillStyle = look.hair;
        ctx.beginPath();
        ctx.ellipse(0, -10.5 * u, 7.5 * u, 6 * u, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        box(-6.2 * u, -11.6 * u, 12.4 * u, 5.6 * u, 2.4 * u, '#1d3b4f');
        box(-5.2 * u, -10.8 * u, 10.4 * u, 4 * u, 1.8 * u, 'rgba(127,230,255,.9)');
        blob(-2.4 * u, -8.8 * u, 0.9 * u, 1 * u, '#0b1a26');
        blob(2.4 * u, -8.8 * u, 0.9 * u, 1 * u, '#0b1a26');
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillRect(-4.4 * u, -10.3 * u, 2.2 * u, 0.9 * u);
        ctx.strokeStyle = '#ff6b5a';
        ctx.lineWidth = 1.4 * u;
        ctx.beginPath();
        ctx.moveTo(6.2 * u, -8 * u);
        ctx.quadraticCurveTo(8.6 * u, -11 * u, 7.4 * u, -15.5 * u);
        ctx.stroke();
        blob(0, -6 * u, 1.6 * u, 0.7 * u, '#a5654a');
      }
    }
    ctx.restore();
    // the headlamp
    const hx = x + (f === 'r' ? 2 * u : f === 'l' ? -2 * u : 0), hy = y + lift - 15.2 * u;
    const lg = ctx.createRadialGradient(hx, hy, 0, hx, hy, T * 0.34);
    lg.addColorStop(0, 'rgba(255,255,240,.95)');
    lg.addColorStop(0.18, rgba(color, 0.55));
    lg.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(hx, hy, T * 0.34, 0, Math.PI * 2);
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
  // the guardian's lair: a stone dais with a turning ring of runes, two braziers and the guardian
  // itself, the same 3D animal as in the fight, hovering over it. Beaten, the dais stays lit and empty.
  // [radius, x, y] per animal, as a share of the portrait: the meshes have different origins
  const LAIR = [[0.2, 0.02, 0], [0.42, -0.14, 0], [0.27, 0, -0.08], [0.33, -0.05, 0], [0.25, -0.05, -0.02], [0.33, 0.04, -0.06]];
  function lair(ctx, v, cx, cy, T, t, done, still) {
    const gold = '#ffd36e', g = v.guardian || { id: 0, color: gold };
    const dy = cy + T * 0.35;
    // the dais
    shadow(ctx, cx, dy + T * 0.12, T * 1.25, 0.4);
    ctx.fillStyle = '#3d4552';
    ctx.beginPath();
    ctx.ellipse(cx, dy + T * 0.08, T * 1.15, T * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b6573';
    ctx.beginPath();
    ctx.ellipse(cx, dy, T * 1.15, T * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a303b';
    ctx.beginPath();
    ctx.ellipse(cx, dy, T * 0.9, T * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    // runes turning on the rim
    const spin = still ? 0 : t * 0.35;
    ctx.save();
    ctx.shadowColor = gold;
    ctx.shadowBlur = T * 0.25;
    ctx.fillStyle = rgba(gold, done ? 0.35 : 0.55 + 0.3 * Math.sin(t * 2));
    for (let i = 0; i < 14; i++) {
      const a = spin + (i / 14) * Math.PI * 2;
      const rx = cx + Math.cos(a) * T * 1.02, ry = dy + Math.sin(a) * T * 0.4;
      ctx.fillRect(rx - T * 0.035, ry - T * 0.035, T * 0.07, T * 0.07);
    }
    ctx.restore();
    // braziers on both sides
    for (const sx of [-1, 1]) {
      const bx = cx + sx * T * 1.45, by = dy - T * 0.1;
      shadow(ctx, bx, by + T * 0.32, T * 0.22, 0.3);
      ctx.fillStyle = '#4a525e';
      ctx.fillRect(bx - T * 0.09, by - T * 0.25, T * 0.18, T * 0.55);
      ctx.fillStyle = '#6d7785';
      ctx.fillRect(bx - T * 0.16, by - T * 0.3, T * 0.32, T * 0.08);
      const fl = still ? 1 : 0.8 + 0.2 * Math.sin(t * 9 + sx * 3);
      const fg = ctx.createRadialGradient(bx, by - T * 0.42, 0, bx, by - T * 0.42, T * 0.42 * fl);
      fg.addColorStop(0, 'rgba(255,250,220,.95)');
      fg.addColorStop(0.3, rgba(gold, 0.75));
      fg.addColorStop(1, rgba(gold, 0));
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by - T * 0.42, T * 0.42 * fl, 0, Math.PI * 2);
      ctx.fill();
    }
    if (done) {
      // the way down, open now
      const lg = ctx.createRadialGradient(cx, dy, 0, cx, dy, T * 0.8);
      lg.addColorStop(0, 'rgba(255,240,190,.8)');
      lg.addColorStop(1, 'rgba(255,211,110,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(cx, dy, T * 0.8, T * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // the guardian
    const hover = still ? 0 : Math.sin(t * 1.6) * T * 0.08;
    const gx = cx, gy = cy - T * 0.55 + hover, px = T * 3.2;
    const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, T * 1.5);
    halo.addColorStop(0, rgba(g.color, 0.32));
    halo.addColorStop(1, rgba(g.color, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(gx, gy, T * 1.5, 0, Math.PI * 2);
    ctx.fill();
    const L = LAIR[g.id] || LAIR[0];
    const img = v.portrait?.(g.id, px * (v.dpr || 1), { t, tint: g.color, boss: true, power: 0.15, turn: Math.sin(t * 0.4) * 0.3, radius: L[0], dx: L[1], dy: L[2] });
    if (img) ctx.drawImage(img, gx - px / 2, gy - px / 2, px, px);
    else if (typeof TideOcean === 'object' && TideOcean.animal) {
      ctx.save();
      if (g.id === 1) {
        ctx.translate(gx, gy);
        ctx.rotate(Math.PI / 2);
        TideOcean.animal(ctx, g.id, 0, 0, T * 0.009, t, 0.2, false);
      } else TideOcean.animal(ctx, g.id, gx, gy, T * 0.011, t, 0.2, false);
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = gold;
    ctx.shadowBlur = T * 0.3;
    glyph(ctx, v.icon('crown'), gx, gy - T * 1.25, T * 0.5, gold, 2);
    ctx.restore();
  }
  // a creature on the map: its rendered sprite when the art has one, otherwise the same 3D animal
  // as in the fight, drawn small. dark: unseen, a silhouette; ghost: an echo, pale and see-through
  function creature(ctx, v, id, cx, cy, T, t, c, { dark = false, ghost = false, dir } = {}) {
    const still = v.still, A = atlas();
    dir = dir || (Math.sin(t * 0.7 + (c?.cx || 0)) > 0 ? 'r' : 'l');
    const glowCol = v.creatureColor ? v.creatureColor(c) : '#7cf2de';
    // a cold pool of light under it, so it stands out of the floor
    if (!dark) {
      const g = ctx.createRadialGradient(cx, cy + T * 0.2, 0, cx, cy + T * 0.2, T * 0.8);
      g.addColorStop(0, rgba(glowCol, ghost ? 0.06 : 0.08));
      g.addColorStop(1, rgba(glowCol, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - T, cy - T * 0.6, T * 2, T * 1.6);
    }
    ctx.save();
    if (dark) ctx.filter = 'brightness(0.12) saturate(0)';
    else if (ghost) {
      ctx.filter = 'grayscale(0.7) brightness(1.4)';
      ctx.globalAlpha *= 0.42 + (still ? 0 : 0.18 * Math.sin(t * 3));
    }
    let drawn = false;
    const f = A && id && A.mapFrame(id, still ? 'd' : dir, still ? 0 : Math.floor(t * 5) % 4);
    if (f) drawn = blit(ctx, f, cx, cy, T * 1.35);
    else if (v.portrait && BS) {
      const sh = id && BS.get(id), o = sh && BS.originalShape(id);
      const ix = o ? o[0] : sh ? BS.typeIx(sh) : 0, L = LAIR[ix] || LAIR[0], px = T * 1.7;
      const img = v.portrait(ix, px * (v.dpr || 1), { t: t + (c?.cx || 0), tint: glowCol, power: 0.1, turn: dir === 'r' ? 0.5 : -0.5, radius: L[0] * (o ? 0.85 + 0.12 * o[1] : 1), dx: L[1], dy: L[2] });
      if (img) {
        ctx.drawImage(img, cx - px / 2, cy - px / 2, px, px);
        drawn = true;
      }
    }
    ctx.restore();
    if (dark || !drawn) {
      // two eyes catching the headlamp
      const blink = still ? 1 : Math.sin(t * 0.9 + (c?.cx || 0)) > -0.92 ? 1 : 0.1;
      ctx.fillStyle = 'rgba(190,240,255,' + (0.55 * blink).toFixed(2) + ')';
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + k * T * 0.07, cy - T * 0.05, T * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  function feature(ctx, v, c, r, x, y, T, t) {
    let cx = x + T / 2;
    const cy = y + T / 2, still = v.still, bob = still ? 0 : Math.sin(t * 2 + c.cx) * T * 0.06;
    const known = v.known(r), done = r.d, ty = r.t;
    const A = atlas();
    if (A && PROP_OF[ty] && atlasProp(ctx, PROP_OF[ty], x, y, T)) return;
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
    // creatures are never drawn by hand: a rendered sprite, or the real 3D animal (see creature())
    if ((ty === 'fight' || ty === 'echo' || ty === 'shoal') && done) return;
    if (ty === 'fight') {
      const id = v.speciesOf?.(c, r);
      // the room's rival diver stands beside its lead creature
      const A2 = atlas(), df = A2 && A2.diverFrame('trainer', 'd', 0);
      if (df) {
        ctx.save();
        if (!known) ctx.filter = 'brightness(0.15) saturate(0)';
        blit(ctx, df, cx - T * 0.62, cy - T * 0.12, T * 1.7);
        ctx.restore();
        cx += T * 0.42;
      }
      if (!known) {
        // something lives in the dark here: a silhouette with two cold points of light
        creature(ctx, v, id, cx, cy + bob, T, t, c, { dark: true });
        return;
      }
      creature(ctx, v, id, cx, cy + bob, T, t, c);
      return;
    }
    if (ty === 'shoal') {
      for (let i = 0; i < 3; i++) {
        const a = (still ? 0 : t * 1.1) + i * 2.09;
        creature(ctx, v, 'fish-02', cx + Math.cos(a) * T * 0.34, cy + Math.sin(a) * T * 0.18 + bob, T * 0.62, t + i, c, { dir: Math.sin(a) < 0 ? 'r' : 'l' });
      }
      return;
    }
    if (ty === 'echo') {
      creature(ctx, v, v.speciesOf?.(c, r), cx, cy + bob, T, t, c, { ghost: true });
      return;
    }
    if (ty === 'boss') {
      lair(ctx, v, cx, cy, T, t, done, still);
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

  // a prop: sign, coral clinic, gate boulder, pickup, trainer diver
  // an item (the sprite of the atlas, or its icon glyph while the sprites are missing), floating at cx, cy
  function itemArt(ctx, v, id, cx, cy, size, t, still) {
    const it = v.itemOf?.(id);
    if (!it) return;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.8);
    g.addColorStop(0, rgba(it.color, 0.5));
    g.addColorStop(1, rgba(it.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.8, 0, Math.PI * 2);
    ctx.fill();
    if (!(it.frame && blit(ctx, it.frame, cx, cy, size * 1.25))) glyph(ctx, it.path, cx, cy, size, it.color, 1.8, rgba(it.color, 0.28));
    if (!still) {
      const a = Math.sin(t * 3.4 + cx * 0.1) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      ctx.fillRect(cx + size * 0.4, cy - size * 0.45 + a * 3, 3, 3);
      ctx.fillRect(cx - size * 0.5, cy - size * 0.1 - a * 3, 2, 2);
    }
  }
  // pedestals (an item floating over a stone plinth), the hole down to the next floor, washed-up pickups
  function pickupArt(ctx, p, x, y, T, t, still, v) {
    const cx = x + T / 2, bob = still ? 0 : Math.sin(t * 2 + p.x * 0.7) * T * 0.05;
    if (p.k === 'pedestal') {
      const it = v.itemOf?.(p.item);
      const pf = v.pedestalFrame?.();
      if (!(pf && blit(ctx, pf, cx, y + T * 0.5, T * 1.3))) plinth(ctx, cx, y + T * 0.6, T, it?.color);
      itemArt(ctx, v, p.item, cx, y + T * 0.22 + bob, T * 0.6, t, still);
      if (p.price) {
        ctx.font = 'bold ' + Math.round(T * 0.26) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8,16,24,.75)';
        ctx.fillRect(cx - T * 0.28, y + T * 0.84, T * 0.56, T * 0.26);
        ctx.fillStyle = '#ffd36e';
        ctx.fillText(p.price, cx, y + T * 1.04);
      }
    } else if (p.k === 'hole') {
      const r = T * 0.36;
      const g = ctx.createRadialGradient(cx, y + T * 0.55, 0, cx, y + T * 0.55, r);
      g.addColorStop(0, '#02070c');
      g.addColorStop(0.7, '#0a2a3a');
      g.addColorStop(1, 'rgba(124,242,222,.25)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, y + T * 0.58, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(159,252,239,' + (still ? 0.6 : 0.35 + Math.sin(t * 3) * 0.25).toFixed(2) + ')';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const col = p.kind === 'orb' ? '#9ffcef' : p.kind === 'net' ? '#ffd36e' : '#ffe3f1';
      shadow(ctx, cx, y + T * 0.82, T * 0.16, 0.25);
      if (p.kind === 'pearl') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, y + T * 0.55 + bob, T * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillRect(cx - T * 0.05, y + T * 0.49 + bob, T * 0.05, T * 0.05);
      } else glyph(ctx, v.dropOf?.(p.kind) || v.icon('pearl'), cx, y + T * 0.55 + bob, T * 0.4, col, 1.6, rgba(col, 0.3));
    }
  }
  // the gate to the guardian while divers are left: heavy bars with a warm light behind them
  function bars(ctx, cx, cy, T, t, still) {
    const top = cy - T * 0.42, bot = cy + T * 0.42, k = still ? 0.7 : 0.6 + 0.4 * Math.sin(t * 1.6);
    ctx.save();
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, 'rgba(255,190,90,.06)');
    g.addColorStop(1, 'rgba(255,170,70,' + (0.34 * k).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(cx - T * 0.46, top, T * 0.92, bot - top);
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * T * 0.18;
      for (const [w, col, dx] of [[0.1, '#120c08', 0.012], [0.075, '#6d5233', 0], [0.022, '#e9c07a', -0.016]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = T * w;
        ctx.beginPath();
        ctx.moveTo(x + T * dx, top);
        ctx.lineTo(x + T * dx, bot);
        ctx.stroke();
      }
    }
    for (const y of [cy - T * 0.16, cy + T * 0.16]) {
      for (const [w, col, dy] of [[0.1, '#120c08', 0.014], [0.07, '#7a5c39', 0], [0.02, '#f0cc8c', -0.016]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = T * w;
        ctx.beginPath();
        ctx.moveTo(cx - T * 0.44, y + T * dy);
        ctx.lineTo(cx + T * 0.44, y + T * dy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // a small gold sparkle: there is something in it
  function glint(ctx, cx, cy, T, t, still) {
    const k = still ? 0.7 : 0.5 + 0.5 * Math.sin(t * 3 + cx * 0.05), g = ctx.createRadialGradient(cx, cy + T * 0.25, 0, cx, cy + T * 0.25, T * 0.95);
    g.addColorStop(0, 'rgba(255,211,110,' + (0.22 + 0.16 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,211,110,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(cx - T, cy - T * 0.75, T * 2, T * 2);
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.35 + 0.6 * k).toFixed(3) + ')';
    ctx.lineWidth = T * 0.03;
    const r = T * (0.07 + 0.07 * k), x = cx + T * 0.24, y = cy + T * 0.02;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    ctx.restore();
  }
  // the jar and the clam (and the chest, until its picture has loaded)
  function lootArt(ctx, kind, x, y, T, t, still) {
    const cx = x + T / 2, cy = y + T * 0.5;
    shadow(ctx, cx, y + T * 0.86, T * 0.36, 0.35);
    if (kind === 'urn') {
      const g = ctx.createLinearGradient(cx - T * 0.3, 0, cx + T * 0.3, 0);
      g.addColorStop(0, '#6d3d2a'); g.addColorStop(0.35, '#d08a5c'); g.addColorStop(1, '#5a2f22');
      ctx.strokeStyle = '#8a5138';
      ctx.lineWidth = T * 0.06;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * T * 0.2, cy - T * 0.16, T * 0.1, T * 0.15, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - T * 0.11, cy - T * 0.4);
      ctx.bezierCurveTo(cx - T * 0.08, cy - T * 0.2, cx - T * 0.36, cy - T * 0.16, cx - T * 0.29, cy + T * 0.08);
      ctx.bezierCurveTo(cx - T * 0.24, cy + T * 0.26, cx - T * 0.12, cy + T * 0.3, cx - T * 0.1, cy + T * 0.38);
      ctx.lineTo(cx + T * 0.1, cy + T * 0.38);
      ctx.bezierCurveTo(cx + T * 0.12, cy + T * 0.3, cx + T * 0.24, cy + T * 0.26, cx + T * 0.29, cy + T * 0.08);
      ctx.bezierCurveTo(cx + T * 0.36, cy - T * 0.16, cx + T * 0.08, cy - T * 0.2, cx + T * 0.11, cy - T * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0a070';
      ctx.beginPath(); ctx.ellipse(cx, cy - T * 0.4, T * 0.14, T * 0.045, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1510';
      ctx.beginPath(); ctx.ellipse(cx, cy - T * 0.4, T * 0.09, T * 0.025, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,28,18,.75)';
      ctx.lineWidth = T * 0.025;
      for (const yy of [-0.06, 0.02]) { ctx.beginPath(); ctx.ellipse(cx, cy + yy * T, T * 0.3, T * 0.06, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
    } else if (kind === 'clam') {
      const fan = (dir, col, rim) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx - T * 0.4, cy + T * 0.12);
        for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(cx - T * 0.4 + T * 0.16 * (i + 0.5), cy + T * 0.12 + dir * T * (0.3 + 0.16 * Math.sin(Math.PI * (i + 0.5) / 5)), cx - T * 0.4 + T * 0.16 * (i + 1), cy + T * 0.12 + (i === 4 ? 0 : dir * T * (0.12 + 0.16 * Math.sin(Math.PI * (i + 1) / 5))));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rim;
        ctx.lineWidth = T * 0.02;
        ctx.stroke();
      };
      fan(-1, '#8f6bb0', '#d9bff0');
      ctx.fillStyle = '#3a1f46';
      ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.1, T * 0.34, T * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      const p = ctx.createRadialGradient(cx - T * 0.04, cy + T * 0.01, 0, cx, cy + T * 0.06, T * 0.12);
      p.addColorStop(0, '#fff'); p.addColorStop(1, '#b9c9e6');
      ctx.fillStyle = p;
      ctx.beginPath(); ctx.arc(cx, cy + T * 0.05, T * 0.11, 0, Math.PI * 2); ctx.fill();
      fan(0.55, '#a985c9', '#e6d2f7');
    } else {
      ctx.fillStyle = '#7a4f2c';
      ctx.fillRect(cx - T * 0.34, cy - T * 0.02, T * 0.68, T * 0.34);
      ctx.fillStyle = '#99683b';
      ctx.beginPath(); ctx.roundRect(cx - T * 0.36, cy - T * 0.28, T * 0.72, T * 0.28, T * 0.12); ctx.fill();
      ctx.fillStyle = '#ffd36e';
      ctx.fillRect(cx - T * 0.06, cy - T * 0.07, T * 0.12, T * 0.16);
    }
    glint(ctx, cx, y + T * 0.2, T, t, still);
  }
  function propArt(ctx, p, x, y, T, t, still, v) {
    if (p.k === 'loot') return lootArt(ctx, p.kind, x, y, T, t, still);
    const bob = still ? 0 : Math.sin(t * 2.2 + p.x) * T * 0.04;
    if (p.k === 'sign') {
      shadow(ctx, x + T / 2, y + T * 0.9, T * 0.3, 0.3);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x + T * 0.46, y + T * 0.45, T * 0.08, T * 0.45);
      ctx.fillStyle = '#c9985e';
      ctx.beginPath();
      ctx.roundRect(x + T * 0.16, y + T * 0.14, T * 0.68, T * 0.38, 4);
      ctx.fill();
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#6b4a2f';
      for (let i = 0; i < 2; i++) ctx.fillRect(x + T * 0.26, y + T * (0.24 + i * 0.12), T * (0.48 - i * 0.14), 2);
    } else if (p.k === 'gate') {
      shadow(ctx, x + T / 2, y + T * 0.88, T * 0.46, 0.35);
      for (const [dx, dy, r, c] of [[0.34, 0.62, 0.3, '#5d6b7a'], [0.66, 0.6, 0.27, '#6c7b8a'], [0.5, 0.36, 0.3, '#7d8c9b']]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(x + T * dx, y + T * dy, T * r, T * r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,211,110,' + (still ? 0.7 : 0.45 + Math.sin(t * 3) * 0.3).toFixed(2) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + T * 0.36, y + T * 0.34);
      ctx.lineTo(x + T * 0.5, y + T * 0.52);
      ctx.lineTo(x + T * 0.64, y + T * 0.34);
      ctx.stroke();
    } else if (p.k === 'clinic') {
      shadow(ctx, x + T / 2, y + T * 0.9, T * 0.42, 0.3);
      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + T * 0.2, y + T * 0.9);
      ctx.quadraticCurveTo(x + T * 0.12, y + T * 0.2, x + T * 0.5, y + T * 0.16);
      ctx.quadraticCurveTo(x + T * 0.88, y + T * 0.2, x + T * 0.8, y + T * 0.9);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + T * 0.44, y + T * 0.34, T * 0.12, T * 0.34);
      ctx.fillRect(x + T * 0.33, y + T * 0.45, T * 0.34, T * 0.12);
      ctx.save();
      ctx.shadowColor = '#ff8fa3';
      ctx.shadowBlur = still ? 8 : 6 + Math.sin(t * 2) * 5;
      ctx.fillStyle = 'rgba(255,143,163,.35)';
      ctx.fillRect(x + T * 0.44, y + T * 0.34, T * 0.12, T * 0.34);
      ctx.restore();
    } else if (p.k === 'item') {
      const cx = x + T / 2, cy = y + T * 0.55 + bob;
      shadow(ctx, cx, y + T * 0.82, T * 0.2, 0.25);
      if (p.kind === 'shell') {
        ctx.fillStyle = '#ffe3f1';
        ctx.beginPath();
        ctx.moveTo(cx - T * 0.2, cy + T * 0.12);
        ctx.quadraticCurveTo(cx, cy - T * 0.3, cx + T * 0.2, cy + T * 0.12);
        ctx.fill();
        ctx.strokeStyle = '#d98ab0';
        ctx.lineWidth = 1.2;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx, cy + T * 0.12); ctx.lineTo(cx + i * T * 0.1, cy - T * 0.1); ctx.stroke(); }
      } else if (p.kind === 'net') {
        ctx.strokeStyle = '#ffd36e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, T * 0.2, 0, Math.PI * 2);
        ctx.moveTo(cx - T * 0.2, cy); ctx.lineTo(cx + T * 0.2, cy);
        ctx.moveTo(cx, cy - T * 0.2); ctx.lineTo(cx, cy + T * 0.2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#7cf2de';
        ctx.beginPath();
        ctx.roundRect(cx - T * 0.1, cy - T * 0.05, T * 0.2, T * 0.22, 4);
        ctx.fill();
        ctx.fillRect(cx - T * 0.04, cy - T * 0.2, T * 0.08, T * 0.16);
      }
      if (!still) {
        const a = (Math.sin(t * 4 + p.x * 2) * 0.5 + 0.5);
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        ctx.fillRect(cx + T * 0.14, cy - T * 0.26, 3, 3);
        ctx.fillRect(cx - T * 0.2, cy - T * 0.1, 2, 2);
      }
    } else if (p.k === 'pedestal' || p.k === 'hole' || p.k === 'drop') {
      pickupArt(ctx, p, x, y, T, t, still, v);
    } else if (p.k === 'npc') {
      diver(ctx, x + T / 2, y + T / 2 + bob, T, p.f || 'd', p.beaten ? '#9aa7b3' : '#ff9b6e', t, !!p.moving, still, LOOKS[1 + (p.n || 0) % (LOOKS.length - 1)]);
    }
  }

  /* ---------------------------------------------------------------- colour and fog */
  // the colour of the water: cool turquoise above, deep blue below, warm where the lamp falls, and the light of the
  // surface wandering over the sand. v.hue turns it a little from zone to zone
  function grade(ctx, v, lx, ly, camx, camy) {
    const { cw, ch, T, t, still } = v, hue = (v.hue || 0) * 0.5, R = (v.sight || 8) * T;
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const sea = ctx.createLinearGradient(0, 0, 0, ch);
    sea.addColorStop(0, 'hsla(' + (172 + hue) + ',70%,64%,.55)');
    sea.addColorStop(1, 'hsla(' + (218 + hue) + ',70%,58%,.5)');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = 'soft-light';
    const lamp = ctx.createRadialGradient(lx, ly, 0, lx, ly, R);
    lamp.addColorStop(0, 'rgba(255,214,140,1)');
    lamp.addColorStop(0.45, 'rgba(255,190,120,.62)');
    lamp.addColorStop(1, 'rgba(255,200,150,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, R * 0.8);
    glow.addColorStop(0, 'rgba(150,104,52,.34)');
    glow.addColorStop(0.5, 'rgba(120,84,48,.15)');
    glow.addColorStop(1, 'rgba(90,70,50,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
    for (let i = 0; i < 16; i++) {
      // each patch belongs to a place in the world and drifts around it
      const gx = ((i * 5.37 * T - camx) % (cw + T * 4) + cw + T * 4) % (cw + T * 4) - T * 2, gy = ((i * 3.71 * T - camy) % (ch + T * 4) + ch + T * 4) % (ch + T * 4) - T * 2;
      const d = Math.hypot(gx - lx, gy - ly);
      if (d > R) continue;
      const k = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7), r = T * (0.9 + 0.5 * k);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, 'hsla(' + (176 + hue) + ',80%,70%,' + (0.1 * k * (1 - d / R)).toFixed(3) + ')');
      g.addColorStop(1, 'hsla(' + (176 + hue) + ',80%,70%,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  // the further away, the softer: the finished picture is laid over itself from smaller and smaller copies, each one
  // starting further out, so it melts away from the diver without an edge. then the distance sinks into the blue.
  // [size of the copy, its blur, where it begins and where it is full, in sights from the diver]
  const SOFT = [[1 / 3, 1.4, 0.5, 0.95], [1 / 6, 2.1, 0.85, 1.35], [1 / 14, 2.6, 1.25, 2]];
  const softCv = [];
  function distance(ctx, v, lx, ly) {
    if (typeof document !== 'object') return;
    const { cw, ch, T, sight } = v, R = sight * T, hue = 210 + (v.hue || 0) * 0.5;
    SOFT.forEach(([k, blur, from, full], i) => {
      const c = (softCv[i] ||= document.createElement('canvas')), w = Math.ceil(cw * k), h = Math.ceil(ch * k);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d');
      g.globalCompositeOperation = 'copy';
      g.filter = 'blur(' + blur + 'px)';
      // each copy is made from the one before it: cheap, and softer than one big step
      g.drawImage(i ? softCv[i - 1] : ctx.canvas, 0, 0, w, h);
      g.filter = 'none';
      softMask.push([c, g, w, h, k, from, full]);
    });
    for (const [c, g, w, h, k, from, full] of softMask) {
      g.globalCompositeOperation = 'destination-in';
      const m = g.createRadialGradient(lx * k, ly * k, R * from * k, lx * k, ly * k, R * full * k);
      m.addColorStop(0, 'rgba(0,0,0,0)');
      m.addColorStop(0.5, 'rgba(0,0,0,.55)');
      m.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = m;
      g.fillRect(0, 0, w, h);
      ctx.drawImage(c, 0, 0, cw, ch);
    }
    softMask.length = 0;
    const far = Math.max(cw, ch) * 0.72, deep = v.allSeen ? 0.5 : 1, d = ctx.createRadialGradient(lx, ly, R * 0.75, lx, ly, Math.max(R * 1.5, far));
    d.addColorStop(0, 'hsla(' + hue + ',55%,9%,0)');
    d.addColorStop(0.35, 'hsla(' + hue + ',55%,9%,' + 0.34 * deep + ')');
    d.addColorStop(1, 'hsla(' + (hue + 8) + ',60%,6%,' + 0.82 * deep + ')');
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, cw, ch);
  }
  const softMask = [];

  // the kelp in its bright green, coloured once per picture: a filter on every plant in every frame is what made
  // beds stutter. cut a pixel inside, so the next picture of the sheet does not bleed over
  const litCache = new Map();
  function litKelp(f) {
    const key = f.sx + ':' + f.sy;
    let c = litCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = f.sw - 2;
      c.height = f.sh - 2;
      const g = c.getContext('2d');
      g.filter = 'brightness(2.1) saturate(1.5)';
      g.drawImage(f.img, f.sx + 1, f.sy + 1, f.sw - 2, f.sh - 2, 0, 0, c.width, c.height);
      litCache.set(key, c);
    }
    return c;
  }

  function draw(ctx, v) {
    const { W, map, T, t, cw, ch, still } = v, pal = v.pal || palette(v.hue || 0);
    const camx = v.cam.x * T + T / 2 - cw / 2, camy = v.cam.y * T + T / 2 - ch / 2;
    ctx.fillStyle = pal.deep;
    ctx.fillRect(0, 0, cw, ch);
    const tx0 = Math.max(-2, Math.floor(camx / T) - 1), ty0 = Math.max(-2, Math.floor(camy / T) - 2);
    const tx1 = Math.ceil((camx + cw) / T) + 1, ty1 = Math.ceil((camy + ch) / T) + 2;
    // FOG OF WAR: near(x, y) is 1 around the diver and falls to 0 with the distance: creatures and things only show
    // near you. the ground goes on, but softer and darker the further away it is (distance, above)
    const sight = v.sight || 99;
    const near = (x, y) => Math.max(0, Math.min(1, (sight + 0.8 - Math.hypot(x - v.player.x, y - v.player.y)) / 2.4));
    // whole device pixels, and the ground and the diver from the same rounded camera: nothing wobbles while it glides
    const D = v.dpr || 1, rx0 = Math.round(camx * D), ry0 = Math.round(camy * D);
    const sx = x => (Math.round(x * T * D) - rx0) / D, sy = y => (Math.round(y * T * D) - ry0) / D;
    const open = (x, y) => tile(W, x, y) !== ROCK;
    const A = atlas();
    // the ground
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        const k = tile(W, x, y), px = sx(x), py = sy(y), hh = hash(W.seed, x, y, 7);
        if (k === ROCK) {
          const edge = open(x + 1, y) || open(x - 1, y) || open(x, y + 1) || open(x, y - 1) ||
            open(x + 1, y + 1) || open(x - 1, y - 1) || open(x + 1, y - 1) || open(x - 1, y + 1);
          if (A && edge) {
            const f = open(x, y + 1) ? A.tile('rockface_' + Math.floor(hh * 2)) : A.tile('rock_' + Math.floor(hh * 4));
            if (f) {
              ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, px, py, T + 1, T + 1);
              continue;
            }
          }
          if (!edge) {
            if (hh < 0.18 && !v.sight) {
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
        const gf = A && A.tile(k === PATH ? 'path_' + Math.floor(hh * 2) : 'silt_' + Math.floor(hh * 4));
        if (gf) ctx.drawImage(gf.img, gf.sx, gf.sy, gf.sw, gf.sh, px, py, T + 1, T + 1);
        else {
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
        }
        // the light dancing on the floor
        if (!still && !gf) {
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
        if (gf && k === SAND && hh > 0.9) {
          const dec = A.tile(hh > 0.985 ? 'bones_0' : hh > 0.95 ? 'tubeworm_0' : 'pebbles_0');
          if (dec) ctx.drawImage(dec.img, dec.sx + 1, dec.sy + 1, dec.sw - 2, dec.sh - 2, px, py, T, T);
        }
        // shells, pebbles and starfish on open sand
        if (!gf && k === SAND) {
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
    for (const p of v.props || []) if (!(p.k === 'item' && p.got) && !p.gone && !(p.k === 'gate' && p.open)) things.push({ y: p.y, z: 0.3, k: 'prop', p });
    things.push({ y: P.y, z: 0.5, k: 'me' });
    if (v.partner) things.push({ y: v.partner.y, z: 0.4, k: 'pal' });
    things.sort((a, b) => Math.ceil(a.y) - Math.ceil(b.y) || a.z - b.z);
    for (const o of things) {
      if (o.k === 'me' && v.held) {
        // Isaac's pickup pose: the item lifted above the head
        const hx = sx(P.x) + T / 2, hy = sy(P.y) + T * 0.38 - T * 0.5 - Math.min(1, v.held.age * 4) * T * 0.35;
        if (!(A && blit(ctx, A.diverFrame('player', 'd', 0), sx(P.x) + T / 2, sy(P.y) + T * 0.38, T * 1.9))) diver(ctx, sx(P.x) + T / 2, sy(P.y) + T / 2, T, 'd', v.color, t, false, true);
        itemArt(ctx, v, v.held.id, hx, hy - T * 0.15, T * 1.2, t, still);
        continue;
      }
      if (o.k === 'me') {
        if (A && blit(ctx, A.diverFrame('player', P.f || 'd', frameOf(t, P.moving && !still)), sx(P.x) + T / 2, sy(P.y) + T * 0.38, T * 1.9)) continue;
        diver(ctx, sx(P.x) + T / 2, sy(P.y) + T / 2, T, P.f, v.color, t, P.moving, still);
        continue;
      }
      if (o.k === 'prop') {
        const a = near(o.p.x, o.p.y);
        if (a > 0) {
          const q = o.p;
          ctx.globalAlpha = a;
          const art = q.k === 'loot' && q.kind === 'chest' ? 'chest' : PROP_K[q.k];
          if (A && art && atlasProp(ctx, art, sx(q.x), sy(q.y), T)) {
            if (q.k === 'loot') glint(ctx, sx(q.x) + T / 2, sy(q.y) + T * 0.2, T, t, still);
            if (q.seal) bars(ctx, sx(q.x) + T / 2, sy(q.y) + T * 0.5, T, t, still);
            ctx.globalAlpha = 1;
            continue;
          }
          propArt(ctx, q, sx(q.x), sy(q.y), T, t, still, v);
        }
        ctx.globalAlpha = 1;
        continue;
      }
      if (o.k === 'pal') {
        const q = v.partner, px = sx(q.x) + T / 2, py = sy(q.y) + T / 2 + (still ? 0 : Math.sin(t * 2.4 + 1.4) * T * 0.07);
        if (q.id && (atlas() || v.portrait)) {
          // your partner swims behind you as itself, not as a sign
          creature(ctx, Object.assign({}, v, { creatureColor: () => q.color }), q.id, px, py, T * 0.85, t, null, { dir: q.f === 'l' ? 'l' : 'r' });
          continue;
        }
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
      const px = sx(o.x), py = sy(o.y), key = roomAt(W, o.x, o.y);
      if (o.k === KELP) {
        const r = map.rooms[key];
        const bed = map.rooms[bedFor(W, map, key)];
        const spent = r?.t === 'kelp' ? r.left != null && r.left <= 0 : !bed;
        const under = Math.round(P.x) === o.x && Math.round(P.y) === o.y;
        // as many variants as the art holds, each plant a little different so a bed never reads as a grid
        const kn = ['kelp_5', 'kelp_4', 'kelp_3'].find(n => A && A.tile(n)) ? +(['kelp_5', 'kelp_4', 'kelp_3'].find(n => A.tile(n)).slice(5)) + 1 : 3;
        const h1 = hash(W.seed, o.x, o.y, 3), h2 = hash(W.seed, o.x, o.y, 11), h3 = hash(W.seed, o.x, o.y, 17);
        const kf = A && A.tile(spent ? 'kelp_spent' : 'kelp_' + Math.floor(h1 * kn));
        if (kf) {
          // tall kelp sways with the current and hides the diver standing in it
          const sw = still ? 0 : Math.sin(t * (1.1 + h2 * 0.6) + o.x * 0.8 + o.y * 0.5) * T * 0.05;
          // two plants a tile, big and scattered, so a bed reads as one tall thicket
          for (let k = 0; k < (spent ? 1 : 2); k++) {
            const a1 = hash(W.seed, o.x, o.y, 21 + k), a2 = hash(W.seed, o.x, o.y, 31 + k), a3 = hash(W.seed, o.x, o.y, 41 + k);
            const f = k ? A.tile('kelp_' + Math.floor(a1 * kn)) || kf : kf;
            const sc = (spent ? 1 : 1.45) + a2 * 0.55, ox = (a3 - 0.5) * T * 0.9, oy = (a1 - 0.5) * T * 0.6;
            const s2 = still ? 0 : Math.sin(t * (1.1 + a2 * 0.6) + o.x * 0.8 + o.y * 0.5 + k) * T * 0.06;
            ctx.save();
            if (under) ctx.globalAlpha = 0.55;
            ctx.translate(px + T / 2 + ox + s2, py + T * 0.95 + oy);
            if (a3 > 0.5) ctx.scale(-1, 1);
            const lit = litKelp(f);
            ctx.drawImage(lit, 0, 0, lit.width, lit.height, -T * 0.5 * sc, -T * sc, T * sc, T * sc);
            ctx.restore();
          }
        } else kelpTile(ctx, px, py, T, t, W.seed, o.x, o.y, spent, still, under);
      } else if (o.k === CORAL && A && A.tile('coral_' + Math.floor(hash(W.seed, o.x, o.y, 9) * 3))) {
        const cf = A.tile('coral_' + Math.floor(hash(W.seed, o.x, o.y, 9) * 3));
        ctx.drawImage(cf.img, cf.sx + 1, cf.sy + 1, cf.sw - 2, cf.sh - 2, px - T * 0.1, py - T * 0.35, T * 1.2, T * 1.35);
      } else if (o.k === CORAL) coral(ctx, px, py, T, hash(W.seed, o.x, o.y, 9), t, still);
      else {
        const c = W.rooms[key], a = near(o.x, o.y);
        if (c && a > 0) {
          // the thing in the middle stands a little taller than a tile
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(px + T / 2, py + T * 0.8);
          ctx.scale(1.4, 1.4);
          ctx.translate(-px - T / 2, -py - T * 0.8);
          feature(ctx, v, c, map.rooms[key], px, py, T, t);
          ctx.restore();
        }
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
        g.addColorStop(0, 'rgba(180,240,255,' + (0.07 * (v.lightK ?? 1) * Math.max(0, 1 - (v.dark || 0) * 1.4)).toFixed(3) + ')');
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
    grade(ctx, v, sx(P.x) + T / 2, sy(P.y) + T / 2, camx, camy);
    // the deep is dark: a near-black layer with light cut out around the headlamp, the creatures and the glowing things
    if (v.dark != null) {
      const dl = darkLayer(cw, ch), g = dl?.getContext('2d');
      if (g) {
        const base = Math.min(0.6, 0.22 + (v.dark || 0) * 0.35);
        const inKelp = tile(W, Math.round(P.x), Math.round(P.y)) === KELP;
        const flick = still ? 1 : 1 + Math.sin(t * 9.1) * 0.018 + Math.sin(t * 23.7) * 0.012;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, cw, ch);
        g.fillStyle = 'rgba(1,4,9,' + (base + (inKelp ? 0.06 : 0)).toFixed(3) + ')';
        g.fillRect(0, 0, cw, ch);
        g.globalCompositeOperation = 'destination-out';
        const cut = (x, y, r, a) => {
          if (x < -r || y < -r || x > cw + r || y > ch + r) return;
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(3) + ')');
          gr.addColorStop(0.4, 'rgba(0,0,0,' + (a * 0.7).toFixed(3) + ')');
          gr.addColorStop(0.75, 'rgba(0,0,0,' + (a * 0.22).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        };
        const dir = DIR[P.f] || DIR.d;
        const lampR = T * (6.6 - (v.dark || 0) * 1.5) * (inKelp ? 0.8 : 1) * flick;
        const lx = sx(P.x) + T / 2, ly = sy(P.y) + T / 2;
        cut(lx + dir[0] * T * 0.7, ly + dir[1] * T * 0.5, lampR, 1);
        cut(lx, ly, T * 2, 0.75);
        const glows = [];
        for (const c of Object.values(W.rooms)) {
          const r = map.rooms[c.key];
          if (!r || near(c.cx, c.cy) <= 0) continue;
          const live = (r.t === 'fight' || r.t === 'echo' || r.t === 'shoal') && !r.d;
          const lit = live || r.t === 'start' || r.t === 'pocket' || r.t === 'discover' || r.t === 'shop' || r.t === 'boss';
          if (!lit) continue;
          const col = live ? (r.t === 'echo' ? '#c9b8ff' : v.creatureColor ? v.creatureColor(c) : '#7cf2de') : r.t === 'boss' ? '#ffd36e' : r.t === 'start' ? '#ff9b7a' : '#9fe8ff';
          const pulse = still ? 1 : 0.85 + Math.sin(t * 2.1 + c.cx * 1.7) * 0.15;
          const gx = sx(c.cx) + T / 2, gy = sy(c.cy) + T / 2;
          cut(gx, gy, T * (live ? 1.9 : 1.5) * pulse, live ? 0.45 : 0.42);
          glows.push([gx, gy, T * (live ? 1.3 : 1) * pulse, col, live ? 0.07 : 0.1]);
        }
        for (const o of things) {
          if (o.k === CORAL) cut(sx(o.x) + T / 2, sy(o.y) + T / 2, T * 1.1, 0.22);
          else if (o.k === 'prop' && (o.p.k === 'clinic' || o.p.k === 'gate' || o.p.k === 'item') && !(o.p.k === 'item' && o.p.got)) cut(sx(o.p.x) + T / 2, sy(o.p.y) + T / 2, T * 1.3, 0.4);
        }
        ctx.drawImage(dl, 0, 0, cw, ch);
        // a little colour where the light of a creature falls
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const [gx, gy, r, col, a] of glows) {
          const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
          gr.addColorStop(0, rgba(col, a));
          gr.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = gr;
          ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
        }
        ctx.restore();
      }
      if (!still) {
        // marine snow
        ctx.fillStyle = 'rgba(190,225,235,.5)';
        for (let i = 0; i < 38; i++) {
          const sp = 5 + (i % 5) * 3, x = ((i * 97.13 % cw) + Math.sin(t * 0.3 + i) * 14 + t * sp * (i % 2 ? 0.5 : -0.4) + cw * 4) % cw;
          const y = ((i * 53.7 % ch) + t * sp + ch * 4) % ch, r = 0.5 + (i % 3) * 0.45;
          ctx.globalAlpha = 0.1 + (i % 4) * 0.06;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (v.sight) distance(ctx, v, sx(P.x) + T / 2, sy(P.y) + T / 2);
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
    // sand puffs behind the diver's fins
    for (const q of v.puffs || []) {
      const k = q.k;
      ctx.fillStyle = 'rgba(240,226,190,' + (0.32 * (1 - k)).toFixed(3) + ')';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(sx(q.x) + T * (0.3 + i * 0.2), sy(q.y) + T * (0.78 - k * 0.2 - (i % 2) * 0.06), T * (0.06 + k * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the time of day tints the water
    if (v.tod && v.tod[3] > 0.004) {
      ctx.fillStyle = 'rgba(' + v.tod.slice(0, 3).map(Math.round).join(',') + ',' + v.tod[3].toFixed(3) + ')';
      ctx.fillRect(0, 0, cw, ch);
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
    const gt = !still && grainTile();
    if (gt) {
      ctx.save();
      ctx.globalAlpha = 0.03;
      ctx.globalCompositeOperation = 'overlay';
      const ox = (Math.floor(t * 14) * 37) % 96, oy = (Math.floor(t * 14) * 61) % 96;
      ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(gt, 'repeat');
      ctx.fillRect(0, 0, cw + 96, ch + 96);
      ctx.restore();
    }
    if (v.flash > 0) {
      ctx.fillStyle = 'rgba(235,255,245,' + v.flash.toFixed(3) + ')';
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  return { FRAME: LAIR, BW, BH, ROCK, SAND, PATH, KELP, CORAL, FEATURE, GAP, ODDS_BED, ODDS_PATCH, DIR,
    hash, build, tile, walkable, solid, propAt, spots, genProps, shut, sees, tint, partOfDay, roomAt, spawn, nearest, ahead, facing, canStep, encounter, bedFor, path, palette, draw };
})();
if (typeof module === 'object') module.exports = LumenWorld;
