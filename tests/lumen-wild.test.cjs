'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const W = require('../static/js/64-lumen-wild.js');

// The fixture of tests/lumen.test.cjs, with kelp beds and the crew loaded.
function fixture(hero = {}, seed = 5) {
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
    'js/64-lumen-bestiary.js', 'js/64-lumen-wild.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenWild, C: gmState(), gmNextNew })
  `, ctx);
  const press = (key, mods) => game.Lumen.key({ key, preventDefault: noop, ...mods });
  const type = s => { for (const ch of s) press(ch); };
  const advance = ms => {
    const end = time + ms;
    while (timers.length) {
      timers.sort((a, b) => a.at - b.at);
      if (timers[0].at > end) break;
      const t = timers.shift();
      time = t.at;
      t.fn();
    }
    time = end;
  };
  const state = game.Lumen._state;
  // a dive on the map, standing next to a kelp bed
  function dive(floor = 2) {
    const { C } = game, ids = Array.from(game.gmNextNew(6), c => c.id);
    C.intro = ids;
    C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])), seen: {}, gear: [], run: {
      floor, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0, sonar: 0, nets: 3,
      map: { rooms: { '4,3': { x: 4, y: 3, t: 'start', v: true, d: true }, '5,3': { x: 5, y: 3, t: 'kelp', v: false, d: false } }, cur: '4,3', at: '4,3', pinged: [] },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0, learned: [] },
    } };
    press('Enter'); // lobby → the map
    assert.equal(state().mode, 'map');
    return C.lumen.run;
  }
  // walk into the bed (and search it) until a creature comes out
  function encounter(R) {
    R.map.cur = '5,3';
    for (let i = 0; i < 12 && state().mode !== 'fight'; i++) {
      R.map.cur = '5,3';
      press('Enter');
      advance(1000);
    }
    assert.equal(state().mode, 'fight');
    return state().run.foe;
  }
  function answer(net) {
    const { Q } = state();
    if (net) press('ArrowUp');
    type(Q.text);
    press('Enter');
  }
  return { ...game, W: game.LumenWild, press, type, advance, state, dive, encounter, answer, hero };
}

test('shapes, levels and evolution: Lv 5 and Lv 12 change the shape once each', () => {
  const S = {};
  const m = W.add(S, { sp: 3 });
  assert.equal(W.crew(S).partner, m.id, 'the first catch is the partner');
  assert.equal(W.monName(m), 'Pingfry');
  let total = 0;
  for (let l = 1; l < 5; l++) total += W.need(l);
  const g = W.grow(S, m, total);
  assert.equal(m.lvl, 5);
  assert.equal(g.evolved, true);
  assert.equal(W.monName(m), 'Shoalnet');
  assert.deepEqual(W.crew(S).evolve, [{ id: m.id, from: 0, to: 1 }]);
  assert.equal(W.grow(S, m, 1).evolved, false);
  W.grow(S, m, 500);
  assert.equal(W.stageOf(m.lvl), 2);
  assert.equal(W.monName(m), 'Routerfin');
  assert.equal(W.crew(S).evolve.length, 2);
  assert.ok(W.crew(S).caught['3:2'], 'a new shape fills the tide log');
  // a wild elder keeps its shape: it starts at the level of that shape
  const big = W.add(S, { sp: 0, stage: 2, lvl: 3 });
  assert.equal(big.lvl, 12);
  assert.equal(W.monName(big), 'Kernelaria');
  W.release(S, m.id);
  assert.equal(W.crew(S).partner, big.id, 'releasing the partner hands over to the next');
});

test('weak spots form one circle, and a partner only helps unaided answers', () => {
  const seen = new Set();
  let sp = 0;
  for (let i = 0; i < 6; i++) {
    seen.add(sp);
    assert.equal(W.weakTo(W.BEATS[sp]), sp);
    sp = W.BEATS[sp];
  }
  assert.equal(sp, 0);
  assert.equal(seen.size, 6);
  const m = { sp: 0, lvl: 1 }; // Shell: linux, strong against Pane (tmux)
  assert.deepEqual(W.assist(m, { deck: 'linux', foeSp: 2 }), { dmg: 2, own: true, edge: true });
  assert.equal(W.assist(m, { deck: 'git', foeSp: 4 }).dmg, 0);
  assert.equal(W.assist(m, { deck: 'linux', foeSp: 2, helped: true }).dmg, 0);
  assert.equal(W.assist({ sp: 0, lvl: 12 }, { deck: 'git', foeSp: null }).dmg, 1, 'the final shape always adds 1');
  assert.equal(W.xpFor(m, { deck: 'linux' }), 2);
  assert.equal(W.xpFor(m, { deck: 'git' }), 1);
});

test('the net holds better on a weak, fast catch, and a bed runs dry', () => {
  const full = W.chance({ hp: 10, max: 10 }), half = W.chance({ hp: 5, max: 10 }), low = W.chance({ hp: 1, max: 10 });
  assert.ok(full < half && half < low, [full, half, low].join());
  assert.ok(W.chance({ hp: 5, max: 10, surge: true }) > half);
  assert.ok(W.chance({ hp: 5, max: 10, stage: 2 }) < half);
  assert.ok(low <= 0.95 && full >= 0.1);
  assert.equal(W.wobbles(true, 0.2), 3);
  const bed = {};
  let hits = 0;
  for (let i = 0; i < 20; i++) hits += W.rustle(bed, true, 0) ? 1 : 0;
  assert.equal(hits, W.BED_LEFT);
  assert.equal(bed.d, true);
  assert.equal(W.rustle({}, false, 0.99), false);
});

test('every floor gets kelp beds, and the guardian stays reachable', () => {
  const g = fixture();
  const R = g.dive(1);
  for (const f of [1, 3, 9]) {
    R.floor = f;
    for (let i = 0; i < 40; i++) {
      const M = g.Lumen._genMap(R);
      const rooms = Object.values(M.rooms);
      const kelp = rooms.filter(r => r.t === 'kelp').length;
      assert.ok(kelp >= 1 && kelp <= 3, 'kelp ' + kelp);
      assert.ok(rooms.some(r => r.t === 'boss'));
      assert.ok(rooms.some(r => r.t === 'fight'), 'creature rooms remain');
    }
  }
});

test('a wild creature from the kelp: net it with a clean recall and it joins the crew', () => {
  const g = fixture();
  const R = g.dive(2);
  const foe = g.encounter(R);
  assert.ok(foe.wild, 'a wild encounter');
  assert.match(foe.name, /^Wild /);
  assert.equal(R.map.rooms['5,3'].v, true);
  assert.ok(foe.wild.species, 'a wild creature wears a species');
  assert.ok(g.C.lumen.crew.seen[g.LumenWild.BS.key(foe.wild.species)], 'seen in the tide log');
  // a weak creature: the net holds most of the time
  let tries = 0;
  while (g.state().mode === 'fight' && tries++ < 6) {
    g.state().run.foe.hp = 1;
    g.answer(true);
    assert.equal(g.state().Q.phase, 'done');
    g.advance(4000);
  }
  const C = g.C.lumen.crew;
  assert.equal(C.mons.length, 1, 'caught after ' + tries + ' nets');
  assert.equal(R.nets, 3 - tries);
  assert.equal(C.partner, C.mons[0].id);
  assert.equal(C.mons[0].sp, foe.wild.sp);
  assert.equal(g.state().mode, 'map');
  assert.equal(R.foe, null);
  assert.equal(R.stats.caught, 1);
  assert.equal(R.map.rooms['5,3'].d === true, R.map.rooms['5,3'].left === 0, 'the bed is only done when empty');
});

test('a wrong answer tears the net, swimming away costs one light, and the partner learns with you', () => {
  const g = fixture();
  const R = g.dive(2);
  const S = g.C.lumen;
  const m = g.W.add(S, { sp: 0 });
  g.encounter(R);
  g.press('ArrowUp');
  g.type('definitely wrong');
  g.press('Enter');
  assert.equal(g.state().Q.phase, 'wrong');
  assert.equal(R.nets, 2, 'the net is gone');
  assert.equal(S.crew.mons.length, 1);
  g.advance(1500);
  // recall it again and get a fresh question
  g.press('Enter');
  g.type(g.state().Q.text);
  g.advance(3000);
  const xp0 = m.xp + 100 * m.lvl;
  for (let i = 0; i < 5 && g.state().mode === 'fight'; i++) {
    if (g.state().Q?.phase === 'choose') g.press('ArrowLeft');
    g.answer(false);
    g.advance(3000);
    if (g.state().mode !== 'fight') break;
  }
  assert.ok(m.xp + 100 * m.lvl > xp0, 'the partner gained xp');
  if (g.state().mode === 'fight') {
    if (g.state().Q?.phase === 'choose') g.press('ArrowLeft');
    const light = R.light;
    g.press('ArrowRight');
    assert.equal(g.state().mode, 'map');
    assert.equal(R.light, light - 1);
  }
  // the map is never stuck: the bed is visited and you stand in it
  assert.equal(R.map.at, '5,3');
});

test('swimming away from a wild creature costs one light and leaves the bed', () => {
  const g = fixture(undefined, 9);
  const R = g.dive(3);
  g.encounter(R);
  const light = R.light;
  g.press('ArrowRight');
  assert.equal(g.state().mode, 'map');
  assert.equal(R.light, light - 1);
  assert.equal(R.foe, null);
  assert.equal(R.stats.cards, 0, 'no answer, no grade');
  // a beaten wild creature never clears the bed: it stays open to search
  assert.notEqual(R.map.rooms['5,3'].d, true);
});
