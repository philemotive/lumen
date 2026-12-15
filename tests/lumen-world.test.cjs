'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const LW = require('../static/js/64-lumen-world.js');

// The fixture of tests/lumen-wild.test.cjs, with the walkable reef loaded too: real floors from genMap.
function fixture(hero = {}, seed = 11) {
  const noop = () => {}, timers = [];
  let time = Date.UTC(2026, 8, 1, 12);
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const ctx = vm.createContext({
    window: {}, document: { addEventListener: noop, body: { append: noop } },
    el: () => ({ remove: noop }), DB: { cards: [] }, view: 'lumen',
    hero: () => hero, saveHero: noop, SFX: {}, TideLab: { voices: Array(6).fill([]) },
    grooveStart: noop, grooveStop: noop, grooveSet: noop, sfx: noop, gmXpAdd: noop,
    toast: noop, gmQuest: noop, lsGet: (_, value) => value, clearInterval: noop, setInterval: noop, addEventListener: noop,
    sent: s => s.replace(/^[a-z]/, ch => ch.toUpperCase()), shuffle: a => a.slice(),
    pick: a => a[Math.floor(random() * a.length)], rand: n => Math.floor(random() * n),
    random, performance: { now: () => time }, setTimeout: (fn, delay) => timers.push({ fn, at: time + delay }),
  });
  vm.runInContext('Math.random = random; Date.now = performance.now', ctx);
  const asks = ['linux', 'nvim', 'tmux', 'net', 'git', 'c'].map(d => 'asks/' + d + '.js')
    .filter(f => fs.existsSync(path.join(__dirname, '..', 'static', f)));
  for (const file of ['vim.js', 'linux.js', 'c.js', 'c-dive.js', 'git.js', 'tmux.js', 'net.js', 'path.js',
    'world.js', 'concepts.js', ...asks, 'js/04-decks.js', 'js/23-levels.js', 'js/26-packs.js', 'js/31-confuse.js',
    'js/35-run.js', 'js/42-learn.js', 'js/43-flow.js', 'js/45-time.js', 'js/57-pace.js', 'js/58-relay.js',
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js',
    'js/64-lumen-bestiary.js', 'js/64-lumen-wild.js', 'js/64-lumen-world.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, C: gmState(), gmNextNew })
  `, ctx);
  const press = (key, mods) => game.Lumen.key({ key, preventDefault: noop, ...mods });
  const state = game.Lumen._state;
  function dive(floor = 2, rooms) {
    const { C } = game, ids = Array.from(game.gmNextNew(6), c => c.id);
    C.intro = ids;
    C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])), seen: {}, gear: [], run: {
      floor, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0, sonar: 0, nets: 3,
      map: { rooms: rooms || { '4,3': { x: 4, y: 3, t: 'start', v: true, d: true }, '5,3': { x: 5, y: 3, t: 'kelp', v: false, d: false } }, cur: '4,3', at: '4,3', pinged: [] },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0, learned: [] },
    } };
    press('Enter'); // lobby → the map
    assert.equal(state().mode, 'map');
    return C.lumen.run;
  }
  return { ...game, press, state, dive };
}

// every walkable tile you can reach from (x, y), crossing only tiles ok() allows
function flood(W, x, y, ok = () => true) {
  const seen = new Set([y * W.w + x]), q = [[x, y]];
  for (let i = 0; i < q.length; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, id = ny * W.w + nx;
      if (seen.has(id) || !LW.walkable(W, nx, ny) || !ok(nx, ny)) continue;
      seen.add(id);
      q.push([nx, ny]);
    }
  }
  return seen;
}
const small = () => ({
  rooms: {
    '4,3': { x: 4, y: 3, t: 'start', v: true, d: true },
    '5,3': { x: 5, y: 3, t: 'kelp', v: false, d: false },
    '4,2': { x: 4, y: 2, t: 'fight', v: false, d: false },
    '6,3': { x: 6, y: 3, t: 'boss', v: false, d: false },
    '3,3': { x: 3, y: 3, t: 'shop', v: false, d: false },
    '3,2': { x: 3, y: 2, t: 'secret', v: false, d: false, hidden: true },
  },
  at: '4,3', cur: '4,3',
});

test('a floor grows the same reef from the same seed, and another reef from another', () => {
  const map = small();
  const a = LW.build(map, 1234, 5), b = LW.build(map, 1234, 5), c = LW.build(map, 99, 5);
  assert.deepEqual([...a.t], [...b.t]);
  assert.deepEqual(a.rooms, b.rooms);
  assert.notDeepEqual([...a.t], [...c.t]);
  assert.equal(a.w, 9 * LW.BW);
  assert.equal(a.h, 7 * LW.BH);
  // only the seed and the diver are saved: the world itself is rebuilt
  const g = fixture();
  const R = g.dive(3);
  assert.ok(R.map.world && Number.isInteger(R.map.world.seed), 'an old save gets a reef seed on load');
  assert.deepEqual(Object.keys(R.map.world), ['seed']);
});

test('every room of a real floor can be walked to, and every thing in a chamber can be reached', () => {
  const g = fixture();
  const R = g.dive(1);
  for (const f of [1, 4, 9, 15]) {
    R.floor = f;
    for (let i = 0; i < 25; i++) {
      const M = g.Lumen._genMap(R);
      const W = LW.build(M, 1000 + i, f);
      const s = LW.spawn(W, M);
      assert.ok(LW.walkable(W, s.px, s.py), 'the diver starts on open ground');
      assert.equal(LW.roomAt(W, s.px, s.py), M.at, 'the diver starts in the start room');
      const all = flood(W, s.px, s.py);
      for (const [key, r] of Object.entries(M.rooms)) {
        const c = W.rooms[key];
        if (r.hidden) {
          assert.equal(c, undefined, 'a hidden grotto has no tiles until it is found');
          continue;
        }
        assert.ok(c, 'room ' + key + ' has a chamber');
        let inside = 0;
        for (const id of all) if (LW.roomAt(W, id % W.w, Math.floor(id / W.w)) === key) inside++;
        assert.ok(inside > 0, 'room ' + key + ' (' + r.t + ') can be walked to on floor ' + f);
        if (r.t !== 'kelp') {
          if (c.t !== 'calm') assert.equal(LW.tile(W, c.cx, c.cy), LW.FEATURE, 'its thing stands in the middle');
          assert.ok(['u', 'd', 'l', 'r'].some(d => {
            const [x, y] = LW.ahead(c.cx, c.cy, d);
            return all.has(y * W.w + x);
          }), 'you can walk up to the thing in ' + key);
        } else {
          let kelp = 0;
          for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) kelp += LW.tile(W, x, y) === LW.KELP;
          assert.ok(kelp >= 20, 'a kelp bed is mostly tall kelp');
        }
      }
      // rooms only touch where the room graph says they do: a walk never skips a room
      for (let id = 0; id < W.w * W.h; id++) {
        const x = id % W.w, y = Math.floor(id / W.w);
        if (!LW.walkable(W, x, y)) continue;
        const k = LW.roomAt(W, x, y);
        assert.ok(k && !M.rooms[k].hidden);
        for (const d of ['r', 'd']) {
          const [nx, ny] = LW.ahead(x, y, d), n = LW.roomAt(W, nx, ny);
          if (!LW.walkable(W, nx, ny) || n === k) continue;
          const a = M.rooms[k], b = M.rooms[n];
          assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1, 'only neighbours share a door');
        }
      }
    }
  }
});

test('a found grotto opens a door into its chamber', () => {
  const map = small();
  let W = LW.build(map, 7, 2);
  const s = LW.spawn(W, map);
  assert.equal(LW.roomAt(W, 3 * LW.BW + 4, 2 * LW.BH + 3), null);
  map.rooms['3,2'].hidden = false;
  W = LW.build(map, 7, 2);
  const all = flood(W, s.px, s.py);
  const g = W.rooms['3,2'];
  assert.ok(g);
  assert.ok(['u', 'd', 'l', 'r'].some(d => {
    const [x, y] = LW.ahead(g.cx, g.cy, d);
    return all.has(y * W.w + x);
  }));
});

test('rock, coral and the things in the middle stop you; roomAt reads the block you stand in', () => {
  const map = small(), W = LW.build(map, 4242, 1);
  const st = W.rooms['4,3'];
  assert.equal(LW.walkable(W, st.cx, st.cy), false, 'the rope stops you');
  assert.equal(LW.walkable(W, st.x0 - 1, st.cy - 1), false, 'the chamber wall stops you');
  assert.equal(LW.walkable(W, -1, 0), false);
  assert.equal(LW.walkable(W, W.w, W.h), false);
  assert.equal(LW.tile(W, -5, -5), LW.ROCK);
  assert.equal(LW.canStep(W, st.cx, st.cy + 1, 'u'), false, 'you bump into the rope');
  assert.equal(LW.canStep(W, st.cx, st.cy + 1, 'd'), LW.walkable(W, st.cx, st.cy + 2));
  for (let id = 0; id < W.w * W.h; id++) {
    const x = id % W.w, y = Math.floor(id / W.w), t = LW.tile(W, x, y);
    if (t === LW.CORAL || t === LW.FEATURE || t === LW.ROCK) assert.equal(LW.walkable(W, x, y), false);
  }
  assert.equal(LW.roomAt(W, st.cx, st.cy), '4,3');
  assert.equal(LW.roomAt(W, 4 * LW.BW, 3 * LW.BH), '4,3', 'the whole block belongs to its room');
  assert.equal(LW.roomAt(W, 5 * LW.BW + 8, 3 * LW.BH + 6), '5,3');
  assert.equal(LW.roomAt(W, 0, 0), null, 'empty rock belongs to no room');
  assert.equal(LW.roomAt(W, -1, 3), null);
  // the passage east from the start lies in the start block, then in the kelp bed's block
  const kb = W.rooms['5,3'];
  for (let x = st.x1 + 1; x < kb.x0; x++) {
    assert.ok(LW.walkable(W, x, st.cy), 'the passage is open at ' + x);
    assert.equal(LW.roomAt(W, x, st.cy), x < 5 * LW.BW ? '4,3' : '5,3');
  }
  // a walk to a clicked tile goes around the rope
  const p = LW.path(W, [st.cx - 1, st.cy], [st.cx + 1, st.cy]);
  assert.ok(p && p.length >= 4 && p.length <= 6, JSON.stringify(p));
  let [x, y] = [st.cx - 1, st.cy];
  for (const d of p) {
    [x, y] = LW.ahead(x, y, d);
    assert.ok(LW.walkable(W, x, y));
  }
  assert.deepEqual([x, y], [st.cx + 1, st.cy]);
  assert.equal(LW.path(W, [st.cx - 1, st.cy], [kb.cx, kb.cy], (tx, ty) => LW.roomAt(W, tx, ty) !== '5,3'), null, 'a closed room stays closed');
});

test('tall kelp: about one step in six rustles, never right after the last encounter, never on sand', () => {
  const map = small(), W = LW.build(map, 77, 1);
  const kb = W.rooms['5,3'];
  let kx = null, ky = null, sx = null, sy = null;
  for (let y = kb.y0; y <= kb.y1; y++)
    for (let x = kb.x0; x <= kb.x1; x++) if (LW.tile(W, x, y) === LW.KELP && kx == null) [kx, ky] = [x, y];
  const st = W.rooms['4,3'];
  [sx, sy] = [st.cx, st.cy + 1];
  assert.ok(kx != null);
  const N = 20000;
  let hits = 0;
  for (let i = 0; i < N; i++) hits += LW.encounter(W, kx, ky, 10, (i + 0.5) / N);
  assert.ok(hits / N >= 0.12 && hits / N <= 0.18, 'bed odds ' + hits / N);
  for (let s = 0; s < LW.GAP; s++) assert.equal(LW.encounter(W, kx, ky, s, 0), false, 'a few quiet steps first');
  assert.equal(LW.encounter(W, kx, ky, LW.GAP, 0), true);
  assert.equal(LW.encounter(W, sx, sy, 10, 0), false, 'sand never rustles');
  // with Math.random: a long walk through a bed meets something, but not every step
  let met = 0, steps = 0;
  for (let i = 0; i < 3000; i++) {
    steps++;
    if (LW.encounter(W, kx, ky, steps)) {
      met++;
      steps = 0;
    }
  }
  assert.ok(met > 200 && met < 800, 'met ' + met);
});

test('kelp between places draws on the nearest bed that still has creatures', () => {
  const map = small();
  map.rooms['2,3'] = { x: 2, y: 3, t: 'kelp', v: false, d: false };
  const W = LW.build(map, 5, 9);
  assert.equal(LW.bedFor(W, map, '5,3'), '5,3', 'a bed draws on itself');
  assert.equal(LW.bedFor(W, map, '4,2'), '5,3', 'the nearest bed');
  assert.equal(LW.bedFor(W, map, '3,3'), '2,3');
  map.rooms['5,3'].left = 0;
  assert.equal(LW.bedFor(W, map, '5,3'), null, 'an empty bed stays quiet');
  assert.equal(LW.bedFor(W, map, '4,2'), '2,3', 'then the next bed');
  map.rooms['2,3'].left = 0;
  assert.equal(LW.bedFor(W, map, '4,2'), null);
  // deeper floors grow kelp between places, shallow ones keep their passages clear
  const deep = LW.build(small(), 5, 9), shallow = LW.build(small(), 5, 1);
  const kelpOutsideBeds = W2 => [...W2.t.keys()].filter(i => W2.t[i] === LW.KELP && W2.rooms[LW.roomAt(W2, i % W2.w, Math.floor(i / W2.w))].t !== 'kelp').length;
  assert.equal(kelpOutsideBeds(shallow), 0);
  assert.ok(kelpOutsideBeds(deep) > 0);
});

test('without a page the dive keeps the sonar chart: Enter still visits the chosen room', () => {
  const g = fixture();
  const R = g.dive(2);
  assert.ok(R.map.world, 'the reef seed is there for later');
  g.press('Tab');
  assert.equal(R.map.view, undefined, 'Tab does not flip views without a canvas');
  R.map.cur = '5,3';
  g.press('Enter');
  assert.equal(R.map.at, '5,3');
  assert.equal(R.map.rooms['5,3'].v, true);
});

// ---- props: pickups, signs, clinic, trainers, gates; time of day
function propFloor(floor, known = true, seed = 7) {
  const rooms = {};
  const add = (x, y, t) => (rooms[x + ',' + y] = { x, y, t, v: false, d: false });
  add(4, 3, 'start'); add(5, 3, 'fight'); add(6, 3, 'pocket'); add(4, 4, 'wreck'); add(4, 2, 'fight'); add(3, 3, 'boss');
  rooms['4,3'].v = true;
  const map = { rooms };
  const W = LW.build(map, seed, floor);
  return { map, W, props: LW.genProps(W, map, floor, { known }) };
}

test('props: deterministic, never on the middle row or column, never on rock', () => {
  for (const floor of [1, 2, 5, 8]) {
    const a = propFloor(floor), b = propFloor(floor);
    assert.deepEqual(a.props, b.props);
    for (const p of a.props.filter(q => q.k !== 'gate')) {
      const c = a.W.rooms[p.room];
      assert.notEqual(p.x, c.cx);
      assert.notEqual(p.y, c.cy);
      assert.equal(LW.tile(a.W, p.x, p.y), LW.SAND);
    }
  }
});

test('props: a sign from floor 1, trainers and a clinic only deeper, items always', () => {
  const f1 = propFloor(1).props, f2 = propFloor(2).props, f5 = propFloor(5).props;
  assert.ok(f1.some(p => p.k === 'sign'));
  assert.ok(!f1.some(p => p.k === 'npc' || p.k === 'clinic' || p.k === 'gate'));
  assert.equal(f2.filter(p => p.k === 'npc').length <= 1, true);
  assert.ok(f2.some(p => p.k === 'clinic'));
  assert.ok(!f5.some(p => p.k === 'clinic') || f5.filter(p => p.k === 'clinic').length === 1);
  assert.ok(f2.filter(p => p.k === 'item').length >= 1);
});

test('props: solid ones block walking, items do not, a gate opens', () => {
  const { W, props } = propFloor(2);
  W.props = props;
  for (const p of props) {
    assert.equal(LW.walkable(W, p.x, p.y), !LW.solid(p), p.k);
  }
  const g = props.find(p => p.k === 'gate');
  if (g) {
    assert.deepEqual(LW.shut(props), [g.gate]);
    assert.equal(LW.walkable(W, g.x, g.y), false);
    g.open = true;
    assert.equal(LW.walkable(W, g.x, g.y), true);
    assert.deepEqual(LW.shut(props), []);
    assert.equal(LW.propAt(W, g.x, g.y), null);
  }
});

test('gates: never without a known command, never on the guardian', () => {
  for (let seed = 1; seed < 30; seed++) {
    const none = propFloor(3, false, seed).props;
    assert.ok(!none.some(p => p.k === 'gate'));
    const { map, props } = propFloor(3, true, seed);
    for (const g of props.filter(p => p.k === 'gate')) assert.notEqual(map.rooms[g.gate].t, 'boss');
  }
});

test('trainer sight: along its facing, same chamber, until blocked', () => {
  const { W, props } = propFloor(2);
  W.props = props;
  const t = props.find(p => p.k === 'npc');
  if (!t) return;
  const [dx, dy] = LW.DIR[t.f];
  assert.equal(LW.sees(W, t, t.x + dx * 2, t.y + dy * 2), true);
  assert.equal(LW.sees(W, t, t.x - dx * 2, t.y - dy * 2), false);
  t.beaten = true;
  assert.equal(LW.sees(W, t, t.x + dx * 2, t.y + dy * 2), false);
});

test('time of day: bright at noon, a warm tint at dusk, dark blue at night, smooth', () => {
  assert.equal(LW.tint(12)[3], 0);
  assert.ok(LW.tint(18.5)[3] > 0 && LW.tint(18.5)[0] > 200);
  assert.ok(LW.tint(2)[2] > LW.tint(2)[0] && LW.tint(2)[3] > 0.1);
  assert.ok(Math.abs(LW.tint(23.99)[3] - LW.tint(0)[3]) < 0.01);
  assert.deepEqual(['night', 'dawn', 'day', 'dusk'], [2, 6, 12, 18].map(LW.partOfDay));
});

test('the dive: the guardian is sealed until it opens, and treasure stands beside the way in quiet rooms', () => {
  for (let i = 0; i < 40; i++) {
    const g = fixture(), f = 1 + i % 6, R = { floor: f, relics: [], stats: { miss: [] }, echoes: [] };
    const M = g.Lumen._genMap(R), W = LW.build(M, 500 + i, f);
    W.props = LW.genProps(W, M, f, { known: true, trainers: false, loot: 3, seal: true });
    const boss = Object.keys(M.rooms).find(k => M.rooms[k].t === 'boss'), loot = W.props.filter(p => p.k === 'loot');
    assert.equal(loot.length, 3);
    for (const p of loot) assert.equal(M.rooms[p.room].t, 'calm');
    const flood = () => {
      const s = LW.spawn(W, M), seen = new Set([s.px + ',' + s.py]), q = [[s.px, s.py]], rooms = new Set();
      while (q.length) {
        const [x, y] = q.pop();
        rooms.add(LW.roomAt(W, x, y));
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (LW.walkable(W, x + dx, y + dy) && !seen.has((x + dx) + ',' + (y + dy))) { seen.add((x + dx) + ',' + (y + dy)); q.push([x + dx, y + dy]); }
      }
      // a room counts when you stand in its chamber, not only in its passage
      return [...Object.keys(W.rooms)].filter(k => { const c = W.rooms[k]; for (const s of seen) { const [x, y] = s.split(',').map(Number); if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) return true; } return false; });
    };
    const shut = flood();
    assert.ok(!shut.includes(boss), 'sealed');
    for (const k of Object.keys(W.rooms)) if (M.rooms[k].t === 'fight') assert.ok(shut.includes(k), 'every diver can be reached');
    for (const p of W.props) if (p.seal) p.open = true;
    assert.ok(flood().includes(boss), 'open');
  }
});
