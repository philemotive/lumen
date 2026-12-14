'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '..', 'static', name), 'utf8');
const coach = vm.runInNewContext(source('js/64-lumen-coach.js') + '\nLumenCoach');
const cards = (...ids) => ids.map(id => ({ id, keys: id }));
const ids = s => Array.from(s.items, i => i.card.id);
const taught = pool => ({ lumen: { taught: Object.fromEntries(pool.map(c => [c.id, 1])) } });

test('Unresolved misses lead. Recovered cards, stale echoes and paused cards stay out of the way', () => {
  const pool = cards('paused', 'recovered', 'old', 'cue', 'learning', 'last', 'current');
  const C = taught(pool);
  C.noask = { paused: true };
  C.mem = {
    learning: { n: 1, l: 1, lrn: { ok: 0, miss: true } },
    old: { n: 7, l: 2, t: 12 }, cue: { n: 3, l: 0, lastCue: 8 },
    recovered: { n: 4, l: 2, lrn: { ok: 1, miss: true } },
  };
  C.sure3 = { old: { r: 1 } };
  C.lumen.log = { at: 10, stats: { miss: ['old', 'last', 'current'], recovered: { current: true } } };
  C.lumen.run = {
    stats: { miss: ['current', 'paused', 'recovered'], recovered: { recovered: true } },
    echoes: [{ id: 'old' }, { id: 'recovered' }],
  };
  const s = coach.start(pool, C);
  assert.deepEqual(ids(s), ['current', 'last', 'learning', 'cue']);
  assert.deepEqual(Array.from(s.items, i => i.missed), [true, true, true, false]);
  assert.match(s.items[3].reason, /hint/);
});

test('A small deck with no mistakes can practise studied cards without silently introducing new ones', () => {
  const pool = cards('new', 'studied', 'paused');
  assert.equal(coach.start([], {}), null);
  assert.equal(coach.start(pool, {}), null);
  const C = { noask: { paused: true }, lumen: { taught: { studied: 1, paused: 1 } } };
  const s = coach.start(pool, C);
  assert.deepEqual(ids(s), ['studied']);
  assert.equal(s.total, 1);
  assert.equal(coach.current(s).missed, false);
  assert.equal(coach.answer(s, true), 'clean');
  assert.equal(coach.current(s), null);
  assert.deepEqual({ ...coach.summary(s) }, { total: 1, first: 1, checked: 0, recalled: 0, recovered: 0, remaining: 0 });
});

test('Marked difficulties, error frequency and due dates matter more than raw lifetime misses', () => {
  const pool = cards('beaten', 'rare', 'frequent', 'due', 'hard', 'warm');
  const C = {
    cards: { rare: [2, 1, 92, 100], frequent: [1, 1, 3, 5], beaten: [3, 1, 6, 12] },
    mem: { due: { n: 4 }, hard: { n: 10 }, warm: { n: 4 } },
    hard: { hard: { n: 0 } }, sure3: { beaten: { r: 3 } },
  };
  const s = coach.start(pool, C, c => c.id === 'due' ? 1.5 : 0);
  assert.deepEqual(ids(s), ['hard', 'frequent', 'rare', 'due']);
  assert.match(s.items[1].reason, /2 misses in 5/);
});

test('Different ids with the same accepted answer cannot count as intervening prompts', () => {
  const pool = [
    { id: 'a', keys: 'one', altKeys: ['other spelling'] },
    { id: 'b', keys: 'other   spelling' },
    { id: 'c', keys: 'one' },
    { id: 'a', keys: 'other projection' },
    { id: 'd', keys: 'two' },
  ];
  assert.deepEqual(ids(coach.start(pool, taught(pool))), ['a', 'd']);
});

test('Shared Vim equivalences cannot leak the next check', () => {
  const withAliases = vm.runInNewContext(source('js/31-confuse.js') + '\n' + source('js/64-lumen-coach.js') + '\nLumenCoach');
  const pool = cards('D', 'd$', 'x').map(c => ({ ...c, deck: 'nvim' }));
  assert.deepEqual(ids(withAliases.start(pool, taught(pool))), ['D', 'x']);
});

test('Even if every answer is wrong, each available check has spacing and the round always ends', () => {
  for (let count = 1; count <= 8; count++) {
    const pool = cards(...'abcdefgh'.slice(0, count)), s = coach.start(pool, taught(pool));
    const n = Math.min(count, 4), first = new Map();
    assert.equal(s.total, n === 1 ? 1 : 2 * n);
    for (let i = 0; i < s.total; i++) {
      const { card, recheck } = coach.current(s);
      assert.equal(recheck, i >= n);
      if (recheck) assert.ok(i - first.get(card.id) - 1 >= Math.min(2, n - 1));
      else first.set(card.id, i);
      assert.equal(coach.answer(s, false), 'miss');
    }
    assert.equal(first.size, n);
    assert.equal(coach.current(s), null);
    assert.equal(coach.answer(s, true), null);
    assert.equal(s.index, s.total);
    assert.equal(coach.summary(s).remaining, n);
  }
});

test('Only unaided checks count. The recap distinguishes recovered answers from ones already known', () => {
  const pool = cards('a', 'b', 'c', 'd'), s = coach.start(pool, taught(pool));
  const first = { a: 'miss', b: 'clean', c: 'helped', d: 'clean' };
  const check = { a: 'clean', b: 'miss', c: 'helped', d: 'clean' };
  for (let i = 0; i < s.total; i++) {
    const { card, recheck } = coach.current(s);
    const result = (recheck ? check : first)[card.id];
    if (i === 4) assert.equal(coach.summary(s).recalled, 0);
    if (i === 7) assert.equal(card.id, 'a');
    assert.equal(coach.answer(s, result !== 'miss', result === 'helped'), result);
  }
  for (const i of s.items) {
    assert.equal(i.first, first[i.card.id]);
    assert.equal(i.check, check[i.card.id]);
  }
  assert.deepEqual({ ...coach.summary(s) }, { total: 4, first: 2, checked: 4, recalled: 2, recovered: 1, remaining: 2 });
});

test('Playing real C and shell cards preserves the entire save, including a paused dive and legacy grades', () => {
  const hero = {}, ctx = vm.createContext({
    window: { TA_VIM: {} }, hero: () => hero, SFX: {}, document: { addEventListener() {} },
    DB: { cards: [] }, view: 'lumen',
  });
  for (const file of ['linux.js', 'c.js', 'c-dive.js', 'js/04-decks.js', 'js/23-levels.js',
    'js/26-packs.js', 'js/42-learn.js', 'js/43-flow.js', 'js/57-pace.js']) {
    vm.runInContext(source(file), ctx, { filename: file });
  }
  const game = vm.runInContext('buildDecks(); ({ C: gmState(), gmGrade, gmLevelPool, gmDiveCard, gmReady })', ctx);
  const { C } = game, id = 'c:for (;;) {';
  C.intro = [id, 'l:ls', 'l:pwd', 'l:cd ..'];
  game.gmGrade(id, false, false, false, true);
  game.gmGrade('l:ls', true, false, false, true);
  C.cards['l:pwd'] = [2, 1, 3, 4];
  C.lumen = { bank: 42, taught: { 'l:cd ..': 1 }, run: { light: 1, pearls: 5, stats: { miss: [id] } } };
  const pool = game.gmLevelPool(null).map(game.gmDiveCard);
  const before = JSON.stringify(hero);
  const s = coach.start(pool, C, game.gmReady);
  assert.equal(s.total, 8);
  const { card } = coach.current(s);
  assert.equal(card.id, id);
  assert.equal(card.keys, card.quiz.answer);
  assert.notEqual(card.keys, card.base.keys);
  for (let i = 0; i < s.total; i++) coach.answer(s, i >= 4);
  assert.equal(coach.summary(s).recovered, 4);
  assert.equal(JSON.stringify(hero), before);
});
