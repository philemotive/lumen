'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../static/js/64-lumen-gyms.js');
const W = require('../static/js/64-lumen-wild.js');

const cands = (n, known = n, due = 0) => Array.from({ length: n }, (_, i) => ({ id: 'c' + i, known: i < known, ready: i < due ? 1.5 : 0.3 }));

test('six gyms, one per subject, each with a leader', () => {
  assert.deepEqual(G.GYMS.map(g => g.deck), W.LINES.map(l => l.deck));
  assert.ok(G.GYMS.every(g => g.leader && g.place && g.line));
});

test('an exam needs eight studied cards and never asks unknown ones', () => {
  assert.equal(G.eligible(cands(20, 7)), false);
  assert.equal(G.eligible(cands(20, 8)), true);
  const ids = G.pick(cands(30, 12, 3));
  assert.equal(ids.length, 8);
  assert.ok(ids.every(id => +id.slice(1) < 12));
  assert.ok(['c0', 'c1', 'c2'].every(id => ids.includes(id)), 'due cards come first');
});

test('one miss passes, two fail, a miss is retyped before moving on', () => {
  const x = G.start('git', ['a', 'b', 'c']);
  G.answer(x, true);
  G.answer(x, false);
  assert.equal(x.phase, 'show');
  G.answer(x, true);
  assert.equal(x.i, 1, 'a retype before the answer is accepted again does not advance');
  x.phase = 'retype';
  G.answer(x, false);
  assert.equal(x.i, 1);
  G.answer(x, true);
  assert.equal(x.i, 2);
  assert.equal(G.verdict(x), null);
  G.answer(x, true);
  assert.equal(G.verdict(x), 'pass');
  const y = G.start('git', ['a', 'b', 'c']);
  G.answer(y, false);
  y.phase = 'ask';
  G.answer(y, false);
  assert.equal(G.verdict(y), 'fail');
});

test('badges are kept with a date and tarnish when many cards are due', () => {
  const S = {};
  G.award(S, 'nvim', 1000);
  assert.equal(G.badgeCount(S), 1);
  assert.equal(G.badges(S).nvim.at, 1000);
  assert.equal(G.tarnished(S, 'nvim', G.TARNISH_DUE), true);
  assert.equal(G.tarnished(S, 'nvim', 1), false);
  assert.equal(G.tarnished(S, 'git', 99), false);
});

test('starters: the subjects you know best, else the first three', () => {
  assert.deepEqual(G.starters({ 4: 9, 1: 5, 5: 2, 0: 1 }).map(s => s.sp), [4, 1, 5]);
  assert.deepEqual(G.starters({}).map(s => s.sp), [0, 1, 2]);
  assert.deepEqual(G.starters({ 3: 4 }).map(s => s.sp), [3, 0, 1]);
});

test('party of six, box, dex counting and moving', () => {
  const S = {};
  for (let i = 0; i < 8; i++) W.add(S, { sp: i % 6, stage: 0, lvl: 1, card: 'k' + i, at: i + 1 });
  assert.equal(W.party(S).length, 6);
  assert.equal(W.box(S).length, 2);
  const last = W.crew(S).mons[7].id;
  assert.ok(W.moveMon(S, last, -7));
  assert.equal(W.party(S)[0].id, last);
  assert.equal(W.moveMon(S, last, -1), false);
  W.see(S, 0, 2);
  const d = W.dexStats(S, id => id === 'k0');
  assert.equal(d.caught, 6);
  assert.equal(d.seen, 7);
  assert.equal(d.total, 18);
  assert.equal(d.pct, 33);
  assert.equal(d.mastered, 1);
  assert.equal(W.dexLine(d), 'Seen 7 · Caught 6 · 33%');
  assert.equal(W.dexNo(5, 2), '018');
});
