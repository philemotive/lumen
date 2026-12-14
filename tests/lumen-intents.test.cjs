'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The intents module alone, with a seeded Math.random.
function intents(seed = 3) {
  const ctx = vm.createContext({});
  vm.runInContext('let s = ' + seed + '; Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;', ctx);
  const file = path.join(__dirname, '..', 'static', 'js', '64-lumen-intents.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  return vm.runInContext('LumenIntents', ctx);
}
const creature = (v, floor = 1, extra = {}) => ({ v, dmg: 1 + Math.floor((floor - 1) / 4), traits: [], hp: 20, max: 20, ...extra });
// play n turns with a given answer, return what landed
function play(IX, foe, floor, n, answer = {}) {
  const log = [];
  for (let i = 0; i < n; i++) {
    const k = foe.intent.k;
    IX.strike(foe, { ms: 500, len: 6, ...answer }, 3);
    log.push({ k, ...IX.turn(foe, { floor }) });
  }
  return log;
}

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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', 'js/64-lumen-intents.js', 'js/65-lumen.js']) {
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


test('Each species shows its own signature early, and deeper floors attack more often', () => {
  const IX = intents();
  IX.SIG.forEach((sig, v) => {
    const foe = creature(v);
    IX.init(foe, { floor: 1 });
    const seen = play(IX, foe, 1, 4, { helped: true }).map(x => x.k);
    assert.ok(seen.includes(sig), sig + ' in ' + seen);
  });
  const attacks = floor => {
    const foe = creature(0, floor);
    IX.init(foe, { floor });
    return play(IX, foe, floor, 24, { helped: true }).filter(x => IX.K[x.k][2]).length;
  };
  assert.equal(attacks(1), 6);
  assert.ok(attacks(5) > attacks(1));
  assert.ok(attacks(12) > attacks(5));
  const swift = creature(1, 1, { traits: ['swift'] });
  IX.init(swift, { floor: 1, ink: false });
  assert.equal(swift.ix.gap, 2);
  const ink = creature(1, 1);
  IX.init(ink, { floor: 1, ink: true });
  assert.equal(ink.ix.gap, 4);
});

test('A perfect player is still bitten deeper, but surges, bets and Bloom counter intents', () => {
  const IX = intents();
  // a surge dodges one point of a bite, a slow clean answer does not, hardcore never
  let foe = creature(0, 6, { intent: { k: 'bite', n: 2 } });
  foe.ix = { gap: 2, since: 0, cd: 0, sig: 'pipe', shown: true };
  assert.equal(IX.strike(foe, { surge: true }, 3).say, 'Dodged');
  assert.equal(IX.turn(foe, { floor: 6 }).bite, 1);
  foe.intent = { k: 'bite', n: 2 };
  IX.strike(foe, {}, 3);
  assert.equal(IX.turn(foe, { floor: 6 }).bite, 2);
  foe.intent = { k: 'bite', n: 2 };
  IX.strike(foe, { surge: true, hard: true }, 3);
  assert.equal(IX.turn(foe, { floor: 6 }).bite, 2);
  foe.intent = { k: 'bite', n: 2 };
  IX.strike(foe, { bloom: true }, 3);
  assert.equal(IX.turn(foe, { floor: 6 }).bite, 0);
  // wind-up: unbroken it doubles the next bite, a won bet breaks it
  foe.intent = { k: 'windup' };
  IX.strike(foe, {}, 3);
  IX.turn(foe, { floor: 6 });
  assert.deepEqual([foe.intent.k, foe.intent.n, foe.intent.big], ['bite', 4, true]);
  foe.intent = { k: 'windup' };
  assert.equal(IX.strike(foe, { sure: true }, 3).say, 'Broken!');
  const r = IX.turn(foe, { floor: 6 });
  assert.ok(r.good);
  assert.equal(foe.intent.k, 'lurk');
  assert.ok(foe.intent.reel);
  // guard halves the strike unless a surge pierces it
  foe.intent = { k: 'guard' };
  assert.equal(IX.strike(foe, {}, 6).dmg, 3);
  foe.intent = { k: 'guard' };
  assert.equal(IX.strike(foe, { surge: true }, 6).dmg, 6);
  // a guided answer counters nothing
  foe.intent = { k: 'windup' };
  IX.strike(foe, { helped: true, sure: true, surge: true }, 2);
  assert.equal(foe.intent.st, null);
});

test('Signature moves: pipe, lock, split pane, timeout, revert and pointer drain', () => {
  const IX = intents();
  const foe = creature(0, 4, { ix: { gap: 2, since: 0, cd: 3, sig: 'pipe', shown: true } });
  const go = (intent, answer, dmg = 3) => {
    foe.intent = intent;
    const hit = IX.strike(foe, { ms: 500, len: 6, ...answer }, dmg);
    return { hit, ...IX.turn(foe, { floor: 4 }) };
  };
  assert.equal(go({ k: 'pipe', n: 1 }, { helped: true }).bite, 2);
  assert.equal(go({ k: 'pipe', n: 1 }, {}).bite, 1);
  assert.equal(go({ k: 'pipe', n: 1 }, { surge: true }).bite, 0);
  go({ k: 'lock', hex: 'lock' }, {});
  assert.ok(IX.sealed(foe) && IX.noBet(foe));
  go({ k: 'lurk' }, {});
  assert.ok(!IX.sealed(foe) && !IX.noBet(foe), 'a hex lasts one question');
  go({ k: 'lock', hex: 'lock' }, { surge: true });
  assert.ok(!IX.sealed(foe));
  go({ k: 'split', n: 3 }, {});
  assert.equal(foe.shield, 3);
  assert.equal(go({ k: 'lurk' }, {}, 2).hit.dmg, 0);
  assert.equal(foe.shield, 1);
  const shattered = go({ k: 'lurk' }, { sure: true }, 5);
  assert.equal(shattered.hit.dmg, 5);
  assert.equal(foe.shield, 0);
  assert.equal(go({ k: 'timeout', n: 2 }, { ms: 99000 }).bite, 2);
  assert.equal(go({ k: 'timeout', n: 2 }, { ms: 2000 }).bite, 0);
  foe.intent = { k: 'revert' };
  IX.strike(foe, {}, 3);
  foe.intent.dealt = 3;
  assert.equal(IX.turn(foe, { floor: 4 }).heal, 3);
  foe.intent = { k: 'revert' };
  IX.strike(foe, { sure: true }, 3);
  foe.intent.dealt = 3;
  assert.equal(IX.turn(foe, { floor: 4 }).heal, 0);
  const drain = go({ k: 'leech', n: 2 }, {});
  assert.deepEqual([drain.bite, drain.heal], [2, 2]);
  assert.equal(go({ k: 'leech', n: 2 }, { surge: true }).bite, 0);
});

test('A new fight shows an intent, lands it after your answer and keeps it across a reload', () => {
  const g = fixture(), ids = Array.from(g.gmNextNew(6), c => c.id);
  const run = g.resume(ids);
  // a fresh room on the map: the fight starts with an intent
  run.foe = null;
  run.map = { rooms: { a: { t: 'start', v: true, d: true, x: 0, y: 0 }, b: { t: 'fight', v: true, x: 1, y: 0 } }, cur: 'b', at: 'a' };
  const h = g.reload();
  h.press('Enter');
  h.press('Enter');
  const foe = h.state().run.foe;
  assert.equal(h.state().mode, 'fight');
  assert.ok(foe.intent && foe.ix, 'the creature telegraphs its move');
  assert.equal(foe.ix.sig, ['pipe', 'lock', 'split', 'timeout', 'revert', 'leech'][foe.v]);
  // a known bite: answered instantly (a surge) it is dodged by one
  foe.hp = foe.max = 10000;
  foe.intent = { k: 'bite', n: 2 };
  foe.ix.since = 0;
  const light = h.state().run.light;
  h.answer();
  assert.equal(h.state().run.light, light - 1);
  assert.notEqual(h.state().run.foe.intent, null);
  // save and resume: the same intent and rhythm come back
  const saved = JSON.stringify([h.state().run.foe.intent, h.state().run.foe.ix]);
  const back = h.reload();
  back.press('Enter');
  assert.equal(JSON.stringify([back.state().run.foe.intent, back.state().run.foe.ix]), saved);
  back.answer();
});

test('An old save without intents keeps the charge countdown', () => {
  const g = fixture(), ids = Array.from(g.gmNextNew(6), c => c.id);
  const run = g.resume(ids);
  assert.equal(run.foe.intent, undefined);
  for (let i = 0; i < 6; i++) g.answer();
  assert.equal(run.foe.intent, undefined);
  assert.equal(run.light, 12, 'a clean shallow player still delays the old charge');
});
