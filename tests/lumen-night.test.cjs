'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const N = require('../static/js/64-lumen-night.js');
const card = (id, o = {}) => ({ id, key: id, deck: id[0], missed: false, young: false, ready: 0, s: 5, ...o });
const H = 36e5;
// plays a round; say(id, try) decides right or wrong. Returns the questions in order
function play(x, say) {
  const asked = [], n = {};
  for (let i = 0; i < 200 && x.phase !== 'over'; i++) {
    const { id, fill } = x.queue[0];
    if (x.phase === 'ask') { asked.push(id + (fill ? '*' : '')); n[id] = (n[id] || 0) + 1; N.answer(x, fill || say(id, n[id])); }
    else if (x.phase === 'show') N.read(x);
    else N.answer(x, true);
  }
  assert.equal(x.phase, 'over');
  return asked;
}

test('The evening takes what was missed today first, then what is new, then shaky and due cards', () => {
  const c = [...Array(12).keys()].map(i => card('a' + i, { s: 20 + i })).concat(
    card('m1', { missed: true }), card('m2', { missed: true }), card('y1', { young: true }), card('s1', { s: 0.4 }), card('d1', { ready: 2 }));
  const { ids } = N.pick(c);
  assert.equal(ids.length, N.CARDS);
  for (const id of ['m1', 'm2', 'y1', 's1', 'd1', 'a0', 'a1', 'a2', 'a3', 'a4']) assert.ok(ids.includes(id), id);
});

test('At most three new cards, and never two cards with the same answer', () => {
  const p = N.pick([card('a1', { key: 'same' }), card('a2', { key: 'same' }), card('b1')], ['n1', 'n2', 'n3', 'n4'].map(x => card(x)));
  assert.deepEqual(p.fresh, ['n1', 'n2', 'n3']);
  assert.equal(p.ids.length, 5);
});

test('Once right from memory is enough; a miss comes back after other cards', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'], asked = play(N.start('evening', ids), (id, n) => id !== 'a' || n > 1);
  assert.deepEqual(asked, ['a', 'b', 'c', 'd', 'a', 'e', 'f']);
  const last = play(N.start('evening', ids), (id, n) => id !== 'f' || n > 1);
  assert.equal(last.filter(q => q === 'f').length, 2);
  assert.ok(last.lastIndexOf('f') - last.indexOf('f') > 2, 'cards that were right fill the gap: ' + last);
});

test('Three misses are enough for one evening, and the first answer decides what was known', () => {
  const x = N.start('evening', ['a', 'b', 'c', 'd']), asked = play(x, (id, n) => id === 'c' ? false : id !== 'b' || n > 1);
  assert.equal(asked.filter(q => q === 'c').length, N.TRIES);
  assert.deepEqual(x.left, ['c']);
  assert.deepEqual(x.first, { a: true, b: false, c: false, d: true });
});

test('A new card is copied once and asked from memory a little later', () => {
  const x = N.start('evening', ['n', 'a', 'b', 'c'], ['n']);
  assert.equal(x.phase, 'teach');
  assert.deepEqual(play(x, () => true), ['a', 'b', 'c', 'n']);
});

test('The morning check waits for a real night, counts what stayed, and is done once', () => {
  const S = {}, x = N.start('evening', ['a', 'b', 'c', 'd']);
  play(x, () => true);
  N.closeEvening(S, x, 1000 * H);
  assert.equal(N.waiting(S, 1001 * H), null);
  assert.deepEqual(N.waiting(S, 1008 * H), ['a', 'b', 'c', 'd']);
  assert.equal(N.waiting(S, 1080 * H), null);
  const m = N.start('morning', S.night.ids);
  play(m, (id, n) => id !== 'b' || n > 1);
  assert.deepEqual(N.closeMorning(S, m), { kept: 3, of: 4 });
  assert.equal(N.waiting(S, 1008 * H), null);
  assert.deepEqual(S.nights, { n: 1, kept: 3, of: 4 });
});

test('A check that was stopped keeps the other cards, and is still one night', () => {
  const S = { night: { at: 0, ids: ['a', 'b', 'c'] } }, x = N.start('morning', ['a', 'b', 'c']);
  N.answer(x, true);
  N.closeMorning(S, x);
  assert.deepEqual(N.waiting(S, 8 * H), ['b', 'c']);
  play(Object.assign(x, N.start('morning', ['b', 'c'])), () => true);
  N.closeMorning(S, x);
  assert.deepEqual(S.nights, { n: 1, kept: 3, of: 3 });
});
