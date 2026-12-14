'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const B = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', '64-lumen-bounties.js'), 'utf8') + '\nLumenBounties');

// The real game with the bounty module, isolated from the server and the user's save (see lumen.test.cjs).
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js',
    'js/64-lumen-bounties.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext('buildDecks(); ({ Lumen, C: gmState(), gmNextNew })', ctx);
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
  // An old save: a run without any bounty data.
  function resume(ids) {
    const { C } = game;
    C.intro = ids;
    C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])), run: {
      floor: 1, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0, seed: 42,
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
    type(Q.text);
    press('Enter');
    advance(1200);
  }
  return { ...game, press, type, advance, state, resume, answer, hero };
}

const host = (S = {}) => {
  const paid = { pearls: 0, light: 0, relics: 0, flashes: [] };
  return { S, paid, state: () => S, pearls: n => (paid.pearls += n, n), heal: n => (paid.light += n),
    relic: () => (paid.relics++, 'Lure'), flash: s => paid.flashes.push(s), save() {} };
};
const runAt = (floor, extra = {}) => ({ floor, seed: 5, diver: 'pilot', echoes: [], stats: { clean: 0, surge: 0, rooms: 0 }, ...extra });

test('Each zone rolls three distinct bounties, stable for the same dive and new every three floors', () => {
  const h = host(), R = runAt(1);
  const first = B.ensure(R, h).list.map(b => b.id);
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3);
  assert.deepEqual(B.roll(runAt(1), h).map(b => b.id), first);
  R.floor = 3;
  assert.deepEqual(B.ensure(R, h).list.map(b => b.id), first, 'same zone keeps its goals');
  R.floor = 4;
  assert.equal(B.ensure(R, h).zone, 1);
  // Never two subject goals or two floor goals, and the free-diver never gets the lantern goal.
  for (let seed = 0; seed < 200; seed++) {
    const x = host();
    x.subjects = () => [{ deck: 'git', name: 'Git', lv: 1 }, { deck: 'nvim', name: 'Neovim', lv: 4 }];
    x.due = () => 5;
    x.learning = () => 2;
    const list = B.roll(runAt(1, { seed, diver: 'free', echoes: [{ id: 'x' }] }), x);
    assert.equal(list.length, 3);
    assert.ok(list.filter(b => b.id === 'subject' || b.id === 'weak').length <= 1);
    assert.ok(list.filter(b => B.DEFS[b.id][3] === 'floor').length <= 1);
    assert.ok(!list.some(b => b.id === 'nolantern'));
    for (const b of list) if (b.deck) assert.equal(b.deck, 'git', 'subject goals target the weakest subject');
  }
});

test('Progress counts unaided recall only, and completion pays once with a celebration', () => {
  const S = {}, h = host(S), R = runAt(1);
  B.ensure(R, h);
  R.bounty.list = [{ id: 'recover', n: 0, goal: 2, reward: 'light' }, { id: 'weak', n: 0, goal: 3, reward: 'pearls', deck: 'git', name: 'Git' },
    { id: 'surges', n: 0, goal: 2, reward: 'pearls' }];
  B.note(R, 'recall', { deck: 'git', back: true, helped: true }, h);
  assert.equal(R.bounty.list[0].n, 0, 'a lantern-guided answer does not count');
  B.note(R, 'recall', { deck: 'git', back: true, surge: true, room: 'a' }, h);
  B.note(R, 'recall', { deck: 'nvim', surge: true, room: 'b' }, h);
  assert.equal(R.bounty.list[2].n, 1, 'surges reset in a new room');
  const got = B.note(R, 'recall', { deck: 'git', back: true, room: 'b' }, h);
  assert.deepEqual([...got.map(b => b.id)], ['recover']);
  assert.equal(h.paid.light, 2);
  assert.ok(R.bounty.list[0].done);
  B.note(R, 'recall', { deck: 'git', back: true }, h);
  assert.equal(h.paid.light, 2, 'paid once');
  B.note(R, 'recall', { deck: 'git' }, h);
  assert.equal(h.paid.pearls, 3);
  assert.equal(R.bounty.won, 2);
  assert.equal(S.bounties.n, 2);
  assert.ok(h.paid.flashes.some(s => /Bounty/.test(s)));
});

test('Floor goals: a lantern or a miss spoils only the current floor', () => {
  const h = host(), R = runAt(1);
  B.ensure(R, h);
  R.bounty.list = [{ id: 'nolantern', n: 0, goal: 1, reward: 'relic' }, { id: 'subject', n: 0, goal: 2, reward: 'relic', deck: 'git', name: 'Git' },
    { id: 'betboss', n: 0, goal: 1, reward: 'relic' }];
  B.note(R, 'lantern', {}, h);
  B.note(R, 'recall', { deck: 'git' }, h);
  B.note(R, 'miss', { deck: 'git' }, h);
  B.note(R, 'recall', { deck: 'git' }, h);
  B.note(R, 'win', { boss: true, room: 'g1' }, h);
  assert.equal(h.paid.relics, 0);
  B.note(R, 'recall', { deck: 'git', sure: true, boss: true, room: 'g2' }, h);
  B.note(R, 'recall', { deck: 'git' }, h);
  const got = B.note(R, 'win', { boss: true, room: 'g2' }, h);
  assert.deepEqual([...got.map(b => b.id)].sort(), ['betboss', 'nolantern', 'subject']);
  assert.equal(h.paid.relics, 3);
});

test('The dive score adds depth, clean recalls, surges, recoveries, flawless rooms and bounties; hardcore ×1.5', () => {
  const R = runAt(3, { stats: { clean: 20, surge: 4, rooms: 5, recovered: { a: 1, b: 1 } }, bounty: { won: 1, flawless: 2 } });
  const s = B.score(R);
  assert.equal(s.total, 2 * 150 + 5 * 20 + 20 * 10 + 4 * 5 + 2 * 15 + 2 * 40 + 150);
  assert.equal(B.score({ ...R, hard: true }).total, Math.round(s.total * 1.5));
  const S = {};
  const one = B.finish(R, S);
  assert.ok(one.newBest);
  assert.equal(S.bounties.best.pilot, s.total);
  const two = B.finish({ ...R, stats: { clean: 1 } }, S);
  assert.ok(!two.newBest);
  assert.equal(two.prev, s.total);
  assert.equal(B.finish({ ...R, diver: 'echo' }, S).newBest, true, 'a best per diver');
  // Passing the best during a dive is announced once.
  const h = host(S), live = runAt(9, { stats: { clean: 40, surge: 0, rooms: 9 } });
  B.note(live, 'recall', {}, h);
  B.note(live, 'recall', {}, h);
  assert.equal(h.paid.flashes.filter(x => x === 'New best score').length, 1);
});

test('Lifetime bounties unlock lamp colours; a locked lamp cannot be chosen', () => {
  const S = {};
  assert.equal(B.lamps(S).filter(l => l.open).length, 1);
  assert.equal(B.setLamp(S, 'amber'), false);
  assert.equal(B.lamp(S), null);
  const h = host(S), R = runAt(1);
  B.ensure(R, h);
  R.bounty.list = [{ id: 'streak', n: 0, goal: 1, reward: 'light' }];
  B.note(R, 'recall', { combo: 1 }, h);
  assert.equal(S.bounties.n, 1);
  assert.ok(B.setLamp(S, 'amber'));
  assert.equal(B.lamp(S), '#ffc66b');
  assert.equal(B.setLamp(S, 'coral'), false);
  S.bounties.n = 25;
  assert.ok(B.lamps(S).every(l => l.open));
});

test('In the game: an old save gains bounties, clean recalls count and the score survives a reload and a death', () => {
  const g = fixture(), ids = Array.from(g.gmNextNew(6), c => c.id);
  const run = g.resume(ids);
  assert.equal(run.bounty, undefined, 'old run without bounty data');
  g.answer();
  assert.equal(run.bounty.list.length, 3, 'created on the first event');
  run.combo = 0;
  run.bounty.list = [{ id: 'streak', n: 0, goal: 3, reward: 'light' }, { id: 'learning', n: 0, goal: 99, reward: 'pearls' },
    { id: 'recover', n: 0, goal: 2, reward: 'light' }];
  for (let i = 0; i < 4; i++) g.answer();
  const R = g.state().run;
  assert.ok(R.stats.clean >= 3);
  assert.ok(R.bounty.list[0].done, 'a streak of three');
  assert.equal(g.C.lumen.bounties.n, 1);
  assert.ok(B.score(R).total >= 30);
  // reload from the saved state
  const saved = JSON.parse(JSON.stringify(g.hero));
  const g2 = fixture(saved);
  g2.press('Enter');
  const R2 = g2.state().run;
  assert.deepEqual(R2.bounty.list.map(b => [b.id, b.n, !!b.done]), R.bounty.list.map(b => [b.id, b.n, !!b.done]));
  // the light goes out: the score is logged with its breakdown and becomes the best
  g2.C.lumen.run.fatal = { id: ids[0], typed: 'x' };
  g2.Lumen.start();
  const log = g2.C.lumen.log;
  assert.ok(log.score.total > 0);
  assert.ok(log.score.newBest);
  assert.equal(g2.C.lumen.bounties.best.pilot, log.score.total);
});
