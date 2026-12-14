'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The fixture of tests/lumen.test.cjs, with the event rooms loaded.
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
    'js/64-lumen-events.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenEvents, gmDiveCard, C: gmState(), gmCard, gmNextNew, gmMem, gmLrnOf })
  `, ctx);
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
  // a dive on a given floor, standing on the start room next to one event room
  function dive(floor = 3, rooms = {}) {
    const { C } = game, ids = Array.from(game.gmNextNew(6), c => c.id);
    C.intro = ids;
    C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])), seen: {}, gear: [], run: {
      floor, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0, sonar: 0,
      map: { rooms: { s: { x: 4, y: 3, t: 'start', v: true, d: true }, ...rooms }, cur: 's', at: 's', pinged: [] },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0, learned: [] },
    } };
    return { R: C.lumen.run, ids };
  }
  const EV = game.Lumen._events();
  return { ...game, EV, advance, dive, hero, reload: () => fixture(JSON.parse(JSON.stringify(hero)), seed) };
}
test('event rooms appear only from their depth, and every one of them shows up', () => {
  const g = fixture();
  const { DEPTH, place } = g.LumenEvents;
  let s = 5;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const seen = {};
  for (let f = 1; f <= 12; f++) {
    for (let i = 0; i < 200; i++) {
      const got = place(f, rnd);
      assert.ok(got.length <= 3);
      for (const t of got) {
        assert.ok(f >= DEPTH[t][0], t + ' on floor ' + f);
        seen[t] = Math.min(seen[t] ?? 99, f);
      }
    }
  }
  for (const [t, [min]] of Object.entries(DEPTH)) assert.equal(seen[t], min, t);
  // the real map: placed in dead ends, with the classic rooms still there
  const { R } = g.dive(1);
  const found = {};
  for (const f of [1, 2, 8]) {
    R.floor = f;
    for (let i = 0; i < 60; i++) {
      const M = g.Lumen._genMap(R);
      const ts = Object.values(M.rooms).map(r => r.t);
      assert.ok(ts.includes('boss') && ts.includes('wreck'));
      for (const t of ts) if (DEPTH[t]) {
        assert.ok(f >= DEPTH[t][0], t + ' on floor ' + f);
        (found[f] ||= new Set()).add(t);
      }
    }
  }
  assert.deepEqual([...found[1]], ['castaway']);
  assert.deepEqual([...found[8]].sort(), ['altar', 'castaway', 'rapids', 'trial', 'vault']);
});

test('a trial grades every typed recall, wins a relic in time and survives a reload', () => {
  let g = fixture();
  const { R } = g.dive(3, { t: { x: 5, y: 3, t: 'trial', v: true, d: false } });
  const r = R.map.rooms.t;
  const T = g.EV.trialStart(r);
  assert.equal(T.ids.length, 5);
  assert.equal(T.need, 4);
  // first answer: a miss, recorded as a real grade (it comes back as an echo)
  let c = g.EV.trialCard(r);
  const res = g.EV.trialAnswer(r, 'definitely not it');
  assert.equal(res.ok, false);
  assert.ok(R.stats.miss.includes(c.id));
  assert.ok(R.echoes.some(x => x.id === c.id));
  assert.ok(g.gmMem(c.id) || g.gmLrnOf(c.id), 'the miss is graded');
  assert.equal(g.EV.trialAnswer(r, 'again'), null, 'one answer per card');
  g.EV.trialNext(r);
  // save and resume in the middle of the trial
  const saved = JSON.parse(JSON.stringify(g.hero));
  g = fixture(saved);
  const R2 = g.C.lumen.run, r2 = R2.map.rooms.t;
  assert.equal(r2.trial.i, 1);
  for (let i = 1; i < 5; i++) {
    c = g.EV.trialCard(r2);
    const want = g.EV.want(c);
    const out = g.EV.trialAnswer(r2, want);
    assert.equal(out.ok, true, want);
    assert.equal(out.inTime, true);
    g.EV.trialNext(r2);
  }
  assert.equal(r2.trial.ok, 4);
  const end = g.EV.trialFinish(r2);
  assert.equal(end.won, true);
  assert.ok(R2.relics.includes(end.relic));
  assert.equal(r2.d, true);
  assert.equal(R2.stats.cards, 5);
});

test('a slow trial costs light (double in hardcore)', () => {
  const g = fixture();
  const { R } = g.dive(5, { t: { x: 5, y: 3, t: 'trial', v: true, d: false } });
  R.hard = true;
  const r = R.map.rooms.t;
  g.EV.trialStart(r);
  for (let i = 0; i < 5; i++) {
    const c = g.EV.trialCard(r);
    g.advance(g.EV.trialLimit(g.EV.want(c), R.floor) + 1);
    const out = g.EV.trialAnswer(r, g.EV.want(c));
    assert.equal(out.ok, true);
    assert.equal(out.inTime, false);
    g.EV.trialNext(r);
  }
  assert.equal(r.trial.late, 5);
  const end = g.EV.trialFinish(r);
  assert.equal(end.won, false);
  assert.equal(end.lost, 6);
  assert.equal(R.light, 6);
});

test('an altar curse holds for this floor and the next, and pays its price', () => {
  const g = fixture();
  const { R } = g.dive(3, { a: { x: 5, y: 3, t: 'altar', v: true, d: false } });
  const r = R.map.rooms.a;
  const deal = g.EV.altarDeal(r);
  assert.equal(deal.length, 2);
  assert.ok(deal[0].relic && g.LumenEvents.ROOMS.altar);
  const res = g.EV.altarAccept(r, 0);
  assert.equal(res.relic, deal[0].relic);
  assert.ok(R.relics.includes(deal[0].relic));
  const extra = () => g.EV.lanternExtra(R) + g.EV.biteExtra(R);
  assert.equal(extra(), 1);
  R.floor = 4;
  assert.equal(extra(), 1);
  R.floor = 5;
  assert.equal(extra(), 0);
  assert.equal(g.EV.altarAccept(r, 1), null, 'one deal per altar');
  // the pearl deal on a fresh altar: a frail lamp for the rest of the dive
  const b = { t: 'altar' };
  R.map.rooms.b = b;
  const d2 = g.EV.altarDeal(b);
  const p0 = R.pearls, m0 = R.max;
  g.EV.altarAccept(b, 1);
  assert.equal(R.pearls - p0, d2[1].pearls);
  if (d2[1].curse === 'frail') assert.equal(R.max, m0 - 3);
});

test('a vault needs a key; shoals and the last creature drop one', () => {
  const g = fixture();
  const { R } = g.dive(4, {
    v: { x: 5, y: 3, t: 'vault', v: true, d: false },
    f: { x: 3, y: 3, t: 'fight', v: false, d: false },
  });
  const r = R.map.rooms.v;
  assert.equal(g.EV.vaultOpen(r), false);
  assert.equal(g.EV.onWin({ pack: { total: 2 }, traits: [] }), true);
  assert.equal(R.keys, 1);
  assert.equal(g.EV.onWin({ pack: { total: 2 }, traits: [] }), false, 'no more keys than vaults');
  const v = g.EV.vaultOpen(r);
  assert.equal(R.keys, 0);
  assert.equal(v.opts.length, 3);
  assert.equal(g.C.lumen.run.pearls, v.pearls);
  assert.ok(g.EV.vaultTake(r, v.opts[0]));
  assert.ok(R.relics.includes(v.opts[0]));
  assert.equal(r.d, true);
  // a second vault: the last creature of the floor always drops its key
  R.map.rooms.w = { x: 6, y: 3, t: 'vault' };
  R.map.rooms.f.d = true;
  assert.equal(g.EV.onWin({ traits: [] }), true);
  assert.equal(g.EV.onWin({ boss: true, traits: [] }), false);
});

test('the rapids sweep you a floor down for light; a castaway pays or bites', () => {
  const g = fixture();
  const { R } = g.dive(4, {
    x: { x: 5, y: 3, t: 'rapids', v: true, d: false },
    d: { x: 3, y: 3, t: 'castaway', v: true, d: false },
    e: { x: 4, y: 2, t: 'castaway', v: true, d: false },
  });
  // castaway first (the rapids replace the map)
  const D = g.EV.castawayStart(R.map.rooms.d);
  assert.equal(D.opts.length, 3);
  assert.equal(new Set(D.opts.map(o => o.t)).size, 3);
  const right = D.opts.findIndex(o => o.right);
  const ok = g.EV.castawayChoose(R.map.rooms.d, right);
  assert.equal(ok.right, true);
  assert.ok(ok.pearls > 0);
  const E = g.EV.castawayStart(R.map.rooms.e);
  const wrong = E.opts.findIndex(o => !o.right);
  const light = R.light;
  const bad = g.EV.castawayChoose(R.map.rooms.e, wrong);
  assert.equal(bad.right, false);
  assert.equal(R.light, light - 2);
  assert.ok(R.revenge.some(x => x.id === E.id), 'the right command comes back in a fight');
  const mem = g.gmMem(E.id);
  assert.ok(!mem || !mem.n, 'recognition never grades the card');
  // the rapids
  R.light = 3;
  assert.equal(g.EV.rapidsRide(R.map.rooms.x), false, 'too dim');
  R.light = 10;
  const cost = g.EV.rapidsCost(R);
  assert.equal(g.EV.rapidsRide(R.map.rooms.x), true);
  const R2 = g.C.lumen.run;
  assert.equal(R2.floor, 5);
  assert.equal(R2.light, Math.min(R2.max, 10 - cost + 2));
  assert.ok(!R2.map.rooms.x, 'a new floor');
});

test('old saves without event rooms keep working', () => {
  const g = fixture();
  const { R } = g.dive(3, { w: { x: 5, y: 3, t: 'wreck', v: false, d: false } });
  delete R.keys;
  delete R.curses;
  assert.equal(g.EV.lanternExtra(R), 0);
  assert.equal(g.EV.biteExtra(R), 0);
  assert.equal(g.EV.onWin({ traits: [] }), false);
  assert.equal(g.EV.legend(R.map).length, 0);
  assert.equal(g.EV.hud(R).length, 0);
});
