'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(extraFiles = []) {
  const hero = {};
  const noop = () => {};
  const ctx = vm.createContext({
    window: { TA_VIM: {}, TA_LINUX: {} }, document: { addEventListener: noop },
    DB: { cards: [] }, hero: () => hero, saveHero: noop, SFX: {}, TideLab: { voices: Array(6).fill([]) },
    performance, setTimeout: noop, grooveStart: noop, grooveSet: noop, sfx: noop,
    gmDayNow: () => 1, gmQuest: noop, shuffle: a => a.slice(), sent: s => s, lsGet: (_, fallback) => fallback,
  });
  for (const file of ['c.js', 'c-dive.js', ...extraFiles, 'world.js', 'js/04-decks.js', 'js/23-levels.js', 'js/26-packs.js',
    'js/35-run.js', 'js/42-learn.js', 'js/57-pace.js', 'js/58-relay.js',
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-intents.js', 'js/64-lumen-relics.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  return vm.runInContext(`
    buildDecks();
    GM = {run: true};
    ({ gmCard, gmDiveCard, gmDiveOptions, gmWrittenOk, gmPath, gmOpenCards, gmLevelPool, escRe,
       duelIntent, duelChain, duelFillHand, gmRunIntent, Lumen, state: gmState() })
  `, ctx);
}

test('Each playable C source card has a short answer, a hint and two distinct wrong choices', () => {
  const { gmPath, gmDiveCard, gmDiveOptions, gmWrittenOk } = fixture();
  for (const c of gmPath('c')) {
    const q = gmDiveCard(c);
    if (/^(gcc |\.\/|gdb )/.test(c.keys)) {
      assert.equal(q, c);
      continue;
    }
    assert.ok(q.quiz?.code && q.quiz.hint && q.w, c.keys);
    assert.ok(q.keys.length <= 46 && /^[ -~]+$/.test(q.keys), c.keys);
    assert.equal(q.id, c.id);
    assert.equal(q.base, c);
    assert.ok(q.desc);
    assert.notEqual(q.keys, c.keys);
    for (const answer of [q.keys, ...q.altKeys]) assert.ok(gmWrittenOk(q, answer), answer);
    if (c.cat === 'loops') {
      for (const line of [c.keys, ...c.altKeys]) assert.ok(!gmWrittenOk(q, line), line);
    }
    const choices = gmDiveOptions(q);
    assert.equal(new Set(choices.map(o => o.keys)).size, 3);
    for (const o of choices) assert.equal(gmWrittenOk(q, o.keys), o === q, c.keys);
  }
});

test('Early C notes explain a use and a pitfall without spelling out any accepted answer', () => {
  const { gmPath, gmDiveCard, escRe } = fixture();
  for (const c of gmPath('c')) {
    const q = gmDiveCard(c);
    if (!q.quiz) continue;
    const { use, watch } = q.quiz.notes;
    assert.ok(use && watch && use !== watch, c.keys);
    for (const answer of [q.keys, ...q.altKeys]) {
      const literal = new RegExp('(^|\\W)' + escRe(answer) + '(?=\\W|$)', 'i');
      assert.doesNotMatch(use + '\n' + watch, literal, c.keys);
    }
  }
});

function resumeCard(id, attempts, files) {
  const { Lumen, state } = fixture(files);
  state.intro = [id];
  if (attempts) state.cards[id] = [0, 1, 0, attempts];
  state.lumen = { taught: { [id]: 1 }, run: {
    floor: 1, relics: [], picks: 4, stats: {}, foe: { q: { id, phase: 'ask' } },
  } };
  Lumen.key({ key: 'Enter', preventDefault() {} });
  return Lumen;
}

test('Study notes use the saved attempt count across subjects, including unsuccessful attempts', () => {
  const id = 'c:for (;;) {';
  for (const n of [0, 1, 2, 3]) {
    const { Q } = resumeCard(id, n)._state();
    assert.equal(Q.phase, 'ask');
    assert.equal(!!Q.notes, n < 3);
  }
  const git = ['git.js', 'path.js'];
  const { Q } = resumeCard('g:git fetch', 2, git)._state();
  assert.equal(Q.notes.compare, 'git pull');
  assert.equal(resumeCard('g:git fetch', 3, git)._state().Q.notes, null);
});

test('Option and AltGr can type symbols while Ctrl+letter still enters a chord', () => {
  const game = resumeCard('c:for (;;) {', 1);
  const press = (key, modifiers) => game.key({ key, ...modifiers, preventDefault() {} });
  press('{', { altKey: true });
  press('|', { altKey: true, ctrlKey: true });
  press('b', { ctrlKey: true });
  assert.equal(game._state().Q.typed, '{|C-b ');
});

test('Descent asks about the C expression even for a familiar loop, with no syntax chain or reverse prompt', () => {
  const { state, gmCard, duelIntent, duelChain, duelFillHand, gmRunIntent } = fixture();
  const c = gmCard('c:for (int i = 0; i < n; i++) {');
  state.intro = [c.id, 'c:while ((c = getchar()) != EOF) {'];
  state.cards[c.id] = [3, 0, 10, 10];
  const D = { focus: 'c', traits: [], maxL: Infinity };
  assert.equal(duelChain(D), null);
  D.intent = duelIntent(c, { ch: 5 }, D);
  gmRunIntent(D);
  duelFillHand(D, {});
  assert.equal(D.intent.k, 'desc');
  assert.match(D.intent.c.quiz.code, /sizeof s/);
  assert.equal(D.intent.c.keys, '4');
  assert.equal(D.hand.filter(x => !x.trap).length, 1);
  assert.ok(D.hand.includes(D.intent.c));
  assert.equal(gmCard(c.id).keys, 'for (int i = 0; i < n; i++) {');
});

test('C answers distinguish characters from strings, preserve case and allow pointer spacing', () => {
  const { gmCard, gmDiveCard, gmWrittenOk } = fixture();
  const quiz = line => gmDiveCard(gmCard('c:' + line));
  assert.ok(gmWrittenOk(quiz("case 'q':"), "'q'"));
  assert.ok(!gmWrittenOk(quiz("case 'q':"), '"q"'));
  assert.ok(!gmWrittenOk(quiz('for (;;) {'), 'eof'));
  assert.ok(gmWrittenOk(quiz('swap(&x, &y);'), 'int*'));
  assert.ok(gmWrittenOk(quiz('return a + b;'), 'UB'));
  assert.ok(gmWrittenOk(quiz('#include <stdio.h>'), '#include <stdio.h>'));
  for (const c of [{ deck: 'linux', keys: 'for (;;) {' }, { deck: 'c', own: 1, keys: 'for (;;) {' }])
    assert.equal(gmDiveCard(c), c);
});

test('Lumen resumes a saved loop and credits the short answer to the original card', () => {
  const { Lumen, state, gmCard } = fixture();
  const id = 'c:for (;;) {';
  state.intro = [id];
  state.lumen = { taught: { [id]: 1 }, run: {
    floor: 1, relics: [], picks: 9, combo: 0, best: 0, pearls: 0,
    foe: { q: { id, phase: 'ask' }, traits: [], charge: 3, chargeMax: 3, cleanN: 0 },
    stats: { cards: 0, clean: 0, surge: 0 },
  } };
  const key = key => Lumen.key({ key, preventDefault() {} });
  key('Enter');
  const { Q, run } = Lumen._state();
  assert.equal(Q.phase, 'ask');
  assert.equal(Q.text, 'EOF');
  assert.match(Q.c.quiz.code, /getchar\(\)/);
  assert.doesNotMatch(Q.c.quiz.hint, /EOF/);
  assert.equal(run.picks, 9);
  for (const ch of 'EOF') key(ch);
  key('Enter');
  assert.equal(Q.phase, 'done');
  assert.equal(run.stats.clean, 1);
  assert.equal(state.mem[id].lrn.ok, 1);
  assert.equal(state.mem['c:EOF'], undefined);
  assert.equal(gmCard(id).keys, 'for (;;) {');
});

test('An ignored loop cannot hold up the next C section, but active prerequisites still count', () => {
  const { gmOpenCards, gmLevelPool, state } = fixture();
  const skipped = 'c:for (int i = n - 1; i >= 0; i--) {';
  state.intro = gmOpenCards('c').map(c => c.id);
  for (const id of state.intro) state.cards[id] = [2, 1, 3, 3];
  state.cards[skipped] = [0, 1, 0, 1];
  assert.equal(gmOpenCards('c').length, 0);
  state.noask = { [skipped]: 1 };
  assert.ok(!gmLevelPool(null).some(c => c.id === skipped));
  assert.ok(gmOpenCards('c').some(c => c.cat === 'pointers'));
});

test('Resuming a skipped prompt teaches the next eligible C answer without grading either card', () => {
  const { Lumen, state } = fixture();
  const skipped = 'c:for (;;) {', next = 'c:while ((c = getchar()) != EOF) {';
  state.intro = [skipped, next];
  state.noask = { [skipped]: 1 };
  state.lumen = { run: { floor: 1, relics: [], picks: 3, stats: {}, foe: { q: { id: skipped, phase: 'ask' } } } };
  const press = key => Lumen.key({ key, preventDefault() {} });
  press('Enter');
  const { Q, run } = Lumen._state();
  assert.equal(Q.phase, 'teach');
  assert.ok(Q.notes.use && Q.notes.watch);
  assert.equal(run.foe.q.id, next);
  assert.equal(run.picks, 4);
  assert.equal(Q.text, 'int');
  for (const ch of 'int') press(ch);
  assert.equal(state.lumen.taught[next], 1);
  assert.equal(state.mem[skipped], undefined);
  assert.equal(state.mem[next], undefined);
});
