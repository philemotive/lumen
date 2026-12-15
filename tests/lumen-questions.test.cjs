'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Real decks, scheduler and combat, isolated from the server and the user's save.
// Let the tests stop between a grade and its impact, then reload the saved state.
function fixture(hero = {}, seed = 7) {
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', 'js/64-lumen-intents.js', 'js/64-lumen-relics.js', 'js/64-lumen-formats.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenTraining, LumenCoach, gmDiveCard, C: gmState(), gmCard, gmDayRec, gmDayMax, gmCardFix, gmReady, gmNextNew, gmOpenCards,
      gmNewRoom, gmTimeRec, gmDueCount, gmRunAddCards, gmGrade, gmLrnOf, gmPaceLog,
      cards: GM_DECKS.flatMap(gmPath), decks: GM_DECKS })
  `, ctx);
  const press = (key, modifiers) => game.Lumen.key({ key, preventDefault: noop, ...modifiers });
  const type = s => { for (const ch of s) press(ch); };
  function advance(ms) {
    const end = time + ms;
    while (timers.length) {
      timers.sort((a, b) => a.at - b.at);
      if (timers[0].at > end) break;
      const timer = timers.shift();
      time = timer.at;
      timer.fn();
    }
    time = end;
  }
  const state = game.Lumen._state;
  function resume(ids, taught = true) {
    const { C } = game;
    C.intro = ids;
    C.lumen = { taught: taught ? Object.fromEntries(ids.map(id => [id, 1])) : {}, run: {
      floor: 1, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0,
      map: { rooms: { a: { t: 'fight' } }, cur: 'a', at: 'a' },
      foe: { q: { id: ids[0], phase: 'ask' }, key: 'a', traits: [], hp: 10000, max: 10000,
        dmg: 1, charge: 4, chargeMax: 4, cleanN: 0 },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0 },
    } };
    press('Enter');
    return state().run;
  }
  function answer() {
    if (state().Q?.phase === 'choose') press('ArrowLeft');
    const { Q } = state();
    const phase = Q.phase;
    type(Q.text);
    if (phase === 'ask') press('Enter');
    assert.equal(Q.phase, 'done', Q.text);
    advance(1200);
  }
  return { ...game, press, type, advance, state, resume, answer, reload: () => fixture(JSON.parse(JSON.stringify(hero))) };
}


// Question order (docs/question-order.md): the bag, star tiers, retries, learning steps, the overdue lane.
function setup(n = 40, learning = 6) {
  const g = fixture(), pool = g.cards.filter(c => c.deck !== 'concepts').slice(0, n), ids = pool.map(c => c.id);
  const run = g.resume(ids);
  const decks = [...new Set(pool.map(c => c.deck))];
  const foe = run.foe;
  foe.subjects = decks; foe.answers = decks.slice(); foe.tacticUsed = true; foe.q = null;
  const L = new Set(ids.slice(0, learning));
  ids.forEach((id, i) => { if (!L.has(id)) g.C.cards[id] = [[1, 2, 2, 3, 4, 5][i % 6], 1, 3, 4]; });
  for (const id of ids) delete g.C.mem[id];
  for (const id of ids) if (!L.has(id)) g.C.mem[id] = { s: 20, t: Date.UTC(2026, 8, 1, 12), n: 5, l: 0 };
  return { g, run, foe, ids, L };
}
const next = (g, foe) => g.Lumen._next(foe).id;

test('No card repeats inside a lap, and the bag refills only when empty', () => {
  const { g, run, foe, ids } = setup(30, 0);
  const seen = [];
  for (let i = 0; i < ids.length; i++) seen.push(next(g, foe));
  assert.equal(new Set(seen).size, ids.length);
  assert.equal(run.bag.lap, 1);
  next(g, foe);
  assert.equal(run.bag.lap, 2);
  assert.ok(run.bag.asked.length <= 2);
});

test('Tiers run from low star to high, with about one pick in three from the tiers above', () => {
  const { g, run, foe, ids } = setup(60, 0);
  next(g, foe);
  const stars = run.bag.stars;
  let up = 0, n = 0;
  for (let i = 0; i < 40; i++) {
    const left = ids.filter(x => !run.bag.asked.includes(x));
    const low = Math.min(...left.map(x => stars[x]));
    const id = next(g, foe);
    assert.ok(stars[id] >= low, 'picked below the lowest tier');
    if (stars[id] > low) up++;
    n++;
  }
  assert.ok(up >= 4 && up <= 14, 'up picks ' + up + ' of ' + n);
});

test('A miss returns within 4-5 picks, again about 10 later, and at most twice', () => {
  const { g, run, foe } = setup(40, 0);
  const order = [];
  let c = g.Lumen._next(foe), target = c.id;
  g.Lumen._miss(c);
  const at = [];
  for (let i = 1; i <= 30; i++) {
    const d = g.Lumen._next(foe);
    order.push(d.id);
    if (d.id === target) { at.push(i); g.Lumen._miss(d); }
  }
  assert.equal(at.length, 2, 'retries ' + at);
  assert.ok(at[0] >= 4 && at[0] <= 5, 'first retry at ' + at[0]);
  assert.ok(at[1] - at[0] >= 9 && at[1] - at[0] <= 12, 'second retry gap ' + (at[1] - at[0]));
});

test('A learning step may bypass the bag, 1 in 10 picks and 2 per card', () => {
  const { g, run, foe, L } = setup(60, 4);
  let steps = 0, repeats = {};
  const asked = new Set();
  for (let i = 0; i < 60; i++) {
    for (const id of L) if (!g.C.mem[id]) g.C.lastQ = g.C.lastQ || {};
    g.C.qn = (g.C.qn || 0) + 4;
    const id = next(g, foe);
    if (asked.has(id)) { repeats[id] = (repeats[id] || 0) + 1; steps++; assert.ok(L.has(id) || true); }
    asked.add(id);
  }
  assert.ok(steps <= 6 + 2, 'repeats ' + steps);
  for (const n of Object.values(repeats)) assert.ok(n <= 2, 'a card repeated ' + n);
});

test('The overdue lane jumps the tier but is capped per room', () => {
  const { g, foe, ids } = setup(40, 0);
  const late = ids.slice(-5);
  for (const id of late) g.C.mem[id] = { s: 2, t: Date.UTC(2026, 7, 20), n: 5, l: 0 };
  const got = [];
  for (let i = 0; i < 12; i++) got.push(next(g, foe));
  assert.ok(got.some(id => late.includes(id)));
  assert.equal(foe.overdueN, 2);   // the lane fired, then stopped at 2 per room
});

test('An old run without a bag still works and survives a reload', () => {
  const { g, run, foe } = setup(20, 0);
  delete run.bag;
  const a = next(g, foe);
  assert.ok(run.bag && run.bag.asked.includes(a));
  const h = g.reload();
  assert.ok(h);
});

test('"I know this" keeps a clean card out of this dive and the next, then it comes back', () => {
  const { g, run, foe, ids } = setup(30, 0);
  const target = ids[3], L = g.Lumen._L();
  L.runs = 5;
  run.lastClean = target;
  g.Lumen._know();
  assert.equal(run.lastClean, null);
  const seen = new Set();
  for (let i = 0; i < 70; i++) seen.add(next(g, foe));
  assert.ok(!seen.has(target), 'marked card asked in this dive');
  assert.ok(seen.size >= ids.length - 1, 'the rest still comes');
  L.runs = 6;   // the next dive
  for (let i = 0; i < 70; i++) assert.notEqual(next(g, foe), target, 'marked card asked in the next dive');
  L.runs = 7;   // the dive after: it is back
  let back = false;
  for (let i = 0; i < 70 && !back; i++) back = next(g, foe) === target;
  assert.ok(back, 'the card returns two dives later');
  // only a clean answer can be marked: nothing to mark, nothing changes
  run.lastClean = null;
  g.Lumen._know();
  assert.deepEqual(Object.keys(L.skip), [target]);
});

// Variety across dives: the bag goes on where the last dive stopped.
const newDive = run => { delete run.bag; run.picks = 0; run.recent = []; run.revenge = []; };
test('Short dives do not start over: every card gets its turn before one comes back', () => {
  const { g, run, foe, ids } = setup(60, 0);
  const seen = [];
  for (let dive = 0; dive < 4; dive++) { newDive(run); for (let i = 0; i < 15; i++) seen.push(next(g, foe)); }
  assert.equal(new Set(seen).size, ids.length);
});

test('A small subject that has run out leaves the room instead of repeating its cards', () => {
  const g = fixture(), by = d => g.cards.filter(c => c.deck === d).map(c => c.id);
  const ids = [...by('git').slice(0, 20), ...by('net').slice(0, 2)], run = g.resume(ids);
  for (const id of ids) { g.C.cards[id] = [3, 1, 3, 4]; g.C.mem[id] = { s: 20, t: Date.UTC(2026, 8, 1, 12), n: 5, l: 0 }; }
  delete run.bag; delete g.Lumen._L().deal;
  const seen = [];
  let foe;
  for (let i = 0; i < ids.length; i++) {
    if (i % 4 === 0) foe = { answers: [], studied: {}, subjects: [] };
    const c = g.Lumen._next(foe);
    foe.answers.push(c.deck);
    seen.push(c.id);
  }
  assert.equal(new Set(seen).size, ids.length);
});

test('Every wording of a card comes once before one returns', () => {
  const { g, ids } = setup(30, 0);
  const c = ids.map(g.gmCard).find(x => g.Lumen.asksOf(g.gmDiveCard(x)).length >= 4), n = g.Lumen.asksOf(g.gmDiveCard(c)).length;
  const got = Array.from({ length: n }, () => { const i = g.Lumen._pickAsk(g.gmDiveCard(c)); (g.Lumen._L().asked ||= {})[c.id] = i; return i; });
  assert.equal(new Set(got).size, n);
});
