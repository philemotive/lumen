'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Use the shipped curriculum, including topic locks, excluded cards and C's
// projected quiz questions. The mission script itself runs in an empty realm.
function fixture() {
  const hero = {}, ctx = vm.createContext({
    window: {}, DB: { cards: [] }, SFX: {}, hero: () => hero, document: { addEventListener() {} },
  });
  function run(file, target) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), target, { filename });
  }
  for (const file of ['linux.js', 'vim.js', 'tmux.js', 'net.js', 'git.js', 'c.js', 'c-dive.js',
    'path.js', 'js/04-decks.js', 'js/23-levels.js', 'js/26-packs.js']) run(file, ctx);
  const decks = vm.runInContext('buildDecks(); ({ cards: GM_DECKS.flatMap(gmPath), decks: GM_DECKS, ' +
    'gmNextNew, gmLevelPool, gmDiveCard, state: gmState() })', ctx);
  const standalone = vm.createContext({});
  run('js/64-lumen-missions.js', standalone);
  return { ...decks, ...vm.runInContext('LumenMissions', standalone) };
}

test('A single starter card has a playable task, and the first six offer three mixed routes', () => {
  const { gmNextNew, routes, decks } = fixture();
  const hand = gmNextNew(6);
  assert.equal(routes().length, 0);
  assert.equal(routes(['u1:pwd', 'n:<Esc>', 'w:unknown']).length, 0);
  for (const card of hand) {
    const tasks = routes([card.id]);
    assert.ok(tasks.length && tasks.every(t => t.steps.length === 1 && t.steps[0].id === card.id), card.id);
  }
  const mixed = routes(hand).filter(t => t.decks.length > 1);
  assert.ok(mixed.length >= 3);
  assert.deepEqual(new Set(mixed.flatMap(t => t.decks)), new Set(decks));
  assert.ok(routes(gmNextNew(12)).length > routes(hand).length);
});

test('Every route can be opened with real cards and requires every step to be active', () => {
  const { routes, count, cards, decks, gmDiveCard, state, gmLevelPool } = fixture();
  const jobs = routes(cards), byId = new Map(cards.map(c => [c.id, c]));
  assert.equal(jobs.length, count, 'a stale card ID may have locked a route forever');
  assert.equal(new Set(jobs.map(j => j.id)).size, jobs.length);
  assert.deepEqual(routes(cards.map(gmDiveCard)), jobs);
  assert.deepEqual(routes(new Set(byId.keys())), jobs);
  for (const route of jobs) {
    assert.ok(route.id && route.title && route.goal && route.outcome);
    assert.ok(route.steps.length >= 1 && route.steps.length <= 5, route.id);
    assert.deepEqual(new Set(route.steps.map(s => s.deck)), new Set(route.decks));
    const ids = route.steps.map(s => s.id);
    assert.ok(routes(ids).some(t => t.id === route.id));
    for (const s of route.steps) {
      assert.equal(s.deck, byId.get(s.id).deck);
      assert.ok(s.prompt && s.context && s.hint && s.result, s.id);
      assert.ok(!routes(ids.filter(id => id !== s.id)).some(t => t.id === route.id), s.id);
    }
  }
  for (const deck of decks) {
    const steps = jobs.flatMap(t => t.steps).filter(s => s.deck === deck);
    assert.ok(new Set(steps.map(s => s.id)).size >= 8, deck);
    assert.ok(jobs.some(t => t.decks.length === 1 && t.decks[0] === deck && t.steps.length >= 2), deck);
  }
  state.intro = cards.map(c => c.id);
  state.noask = { 'n:i': 1 };
  assert.ok(routes(gmLevelPool(null)).every(t => t.steps.every(s => s.id !== 'n:i')));
});

test('A full playthrough accepts every supplied spelling after a save and never changes the scheduler', () => {
  const { state, routes, correct, cards } = fixture();
  const before = JSON.stringify(state), bank = routes(cards), saved = JSON.stringify(bank);
  for (const route of JSON.parse(saved)) {
    for (const s of route.steps) {
      for (const text of [s.answer, ...s.alt]) {
        assert.match(text, /^[ -~]{1,90}$/);
        assert.ok(correct(s, text), text);
        assert.ok(!correct(s, text + ' && echo done'), text);
        assert.ok(!correct(s, text + '\n'), text);
        if (text.length > 1) assert.ok(![s.context, s.prompt, s.hint].some(part => part.includes(text)), text);
      }
      assert.ok(!correct(s, '') && !correct(s, '   ') && !correct(s, null));
    }
  }
  bank[0].steps[0].answer = 'overwritten';
  bank[0].steps[0].alt.push('also overwritten');
  bank[0].decks.length = 0;
  assert.equal(JSON.stringify(routes(cards)), saved);
  assert.equal(JSON.stringify(state), before);
});

test('A recall can change the situation but preserves the original answer and prerequisites', () => {
  const { situation, cards } = fixture();
  const first = situation(cards, 'l:pwd', 'pwd');
  const second = situation(cards, 'l:pwd', 'pwd', 1);
  assert.notEqual(first.prompt, second.prompt);
  assert.equal(first.answer, second.answer);
  assert.equal(situation(['l:pwd'], 'l:pwd', 'pwd').prompt, second.prompt);
  assert.equal(situation(cards, 'g:git add notes.txt', 'git add draft.md'), null);
  assert.equal(situation([], 'l:pwd', 'pwd'), null);
});

test('Fresh arguments, quoted text, case, and the scope of a change matter', () => {
  const { routes, cards, correct } = fixture();
  const all = routes(cards).flatMap(r => r.steps);
  function check(answer, valid, invalid) {
    const s = all.find(x => x.answer === answer);
    assert.ok(s, answer);
    for (const text of valid) assert.ok(correct(s, text), text);
    for (const text of invalid) assert.ok(!correct(s, text), text);
  }
  check('git add cargo.csv', [' git  add -- cargo.csv '], ['git add .', 'git add draft.md', 'git add notes.txt', 'git add CARGO.csv']);
  check('git commit -m "Log cargo"', ["git commit -m 'Log cargo'"], ['git commit -m "Log  cargo"', 'git commit -m Log cargo']);
  check('git diff --staged', ['git diff --cached'], ['git diff', 'git diff HEAD']);
  check('tmux new -s sunset', ['tmux new-session -s sunset'], ['tmux new -s work', 'tmux new -d -s sunset']);
  check('C-b d', ['<C-b>d', 'ctrl+b d', 'Ctrl-B d', '^B d'], ['d', 'C-b D', 'C-a d', 'C-b x']);
  check('C-c', ['<C-c>', 'Ctrl+C'], ['C-r', 'C-b c']);
  check('i', [], ['I', 'a', 'i<CR>']);
  check(':w', [':write', ':w<CR>'], [':q!', ':wq', ':W']);
  check('/WARN', ['/WARN<CR>'], ['/foo', '/warn', '?WARN']);
  check('dig wind.test', ['dig wind.test A'], ['dig +short wind.test', 'dig example.org']);
  check('ifconfig en1', [], ['ifconfig en0', 'ipconfig getifaddr en1']);
  check('echo done >> notes.txt', ['echo done >>notes.txt', 'echo "done">>notes.txt'], ['echo done > notes.txt', 'echo "done >> notes.txt"']);
  check('5', [], ['6', '5;']);
  check('5.0', ['5'], ['5.5']);
  check('stdio.h', ['#include <stdio.h>'], ['stdlib.h', 'STDIO.H']);
});
