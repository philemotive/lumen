'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const X = require('../static/js/64-lumen-stats.js');
const DAY = 864e5, NOW = new Date(2026, 11, 16, 20, 0).getTime(), at = (days, h, m = 0) => new Date(2026, 11, 16 - days, h, m).getTime();
const cards = [{ id: 'a', deck: 'git', name: 'git status' }, { id: 'b', deck: 'git', name: 'git add .' }, { id: 'c', deck: 'net', name: 'hostname' }];
const build = (S, C = {}, range = 30) => X.build({ now: NOW, range, S, C: { mem: {}, cards: {}, ...C }, cards, total: { git: 112, net: 51 }, decks: ['git', 'net'] });
const log = (S, when, right, o = {}) => X.note(S, { at: when, id: 'a', right, ms: 3000, ...o });

test('An answer is logged short, and the log never grows without end', () => {
  const S = {};
  log(S, NOW, true, { n: 3 });
  log(S, NOW, false, { how: 2, typed: 'git statsu' });
  log(S, NOW, true, { helped: true, ms: 1e9 });
  assert.equal(S.ans[0][2], 1);
  assert.deepEqual([S.ans[1][2], S.ans[1][4], S.ans[1][5]], [0, 2, 'git statsu']);
  assert.deepEqual([S.ans[2][2], S.ans[2][3]], [2, 0], 'a hint is not a right answer from memory, a forgotten window is no time');
  for (let i = 0; i < X.KEEP + 50; i++) log(S, NOW, true);
  assert.equal(S.ans.length, X.KEEP);
});

test('Days: the log counts every answer, older days fall back to the counted ones, a hint is not right', () => {
  const S = {};
  for (let i = 0; i < 6; i++) log(S, at(0, 10, i), i > 1);
  log(S, at(0, 11), true, { helped: true });
  const today = X.localDay(NOW), o = build(S, { hist: { [today - 2]: { q: 20, ok: 15, newN: 3, grad: 1 } }, today: { d: today, q: 4, ok: 2, newN: 5 }, tlog: { lumen: { days: { [today]: 600000 } } } });
  const d = o.days[o.days.length - 1], old = o.days[o.days.length - 3];
  assert.deepEqual([d.right, d.wrong, d.fresh, d.ms], [4, 3, 5, 600000]);
  assert.deepEqual([old.right, old.wrong, old.fresh, old.grad], [15, 5, 3, 1]);
  assert.equal(o.days.length, 7);
});

test('The range cuts the answers, the dives and the days', () => {
  const S = { dives: [{ at: at(10, 9), points: 5, cards: 5, clean: 5, floor: 1 }, { at: at(1, 9), points: 9, cards: 5, clean: 5, floor: 1 }] };
  log(S, at(10, 9), true);
  log(S, at(1, 9), false);
  assert.deepEqual([build(S, {}, 7).ans.n, build(S, {}, 30).ans.n, build(S, {}, 0).ans.n], [1, 2, 2]);
  assert.deepEqual([build(S, {}, 7).dives.length, build(S, {}, 0).dives.length], [1, 2]);
});

test('Behaviour: hours, tiredness, the answer after a mistake, how it went wrong, what gets mixed up', () => {
  const S = {}, seq = [1, 0, 1, 1, 0, 0, 1];
  seq.forEach((r, i) => log(S, at(0, 9, i), !!r, { n: i + 1, how: i === 4 ? 2 : 4, typed: 'git add .' }));
  log(S, at(0, 21), false, { n: 25, how: 3, typed: 'x' });
  const o = build(S);
  assert.deepEqual(o.hours[9], { n: 7, ok: 4 });
  assert.deepEqual([o.deep[0].n, o.deep[1].n, o.deep[2].n], [7, 0, 1]);
  assert.deepEqual([o.after.right, o.after.wrong], [{ n: 3, ok: 1 }, { n: 3, ok: 2 }]);   // the one at 21:00 is hours later: no pair
  assert.deepEqual(o.how, [0, 0, 1, 1, 2]);
  assert.equal(o.streak, 2);
  assert.deepEqual(o.mix, [{ want: 'git status', typed: 'git add .', n: 3 }], 'giving up is no mix-up');
});

test('Memory: how long cards hold, what is due when, subjects and hard cards', () => {
  const C = { mem: { a: { s: 10, t: NOW - 7 * DAY }, b: { s: 0.1, t: NOW, lrn: { ok: 1 } } }, cards: { a: [3, 0, 6, 10], b: [0, 0, 1, 2] }, fast: { a: 2500 } };
  const o = build({}, C);
  assert.deepEqual(o.memory.map(x => x.n), [2, 0, 0, 1, 0, 0]);
  assert.deepEqual([o.due[0].n, o.due[3].n], [2, 1]);
  assert.deepEqual([o.subjects[0].own, o.subjects[0].solid, o.subjects[0].right, o.subjects[0].tries], [2, 1, 7, 12]);
  assert.deepEqual(o.hard.map(x => [x.k, x.miss, x.n]), [['git status', 4, 10]]);
  assert.deepEqual([o.cards.own, o.cards.total, o.cards.solid], [3, 163, 1]);
});

test('A dive that is only in the highscores shows up once, next to the ones with details', () => {
  const S = { scores: [{ at: at(2, 9), points: 50, cards: 9, clean: 8, floor: 1 }, { at: at(1, 9), points: 70, cards: 9, clean: 8, floor: 1 }] };
  X.dive(S, { at: at(1, 9), points: 70, cards: 9, clean: 8, floor: 1, ms: 5 });
  const o = build(S);
  assert.deepEqual(o.dives.map(d => [d.points, d.ms]), [[50, undefined], [70, 5]]);
});

test('Nothing is claimed without enough answers, and nothing breaks without any', () => {
  const o = build({});
  assert.deepEqual([o.says, o.mix, o.dives], [[], [], []]);
  assert.equal(o.median, null);
  const S = {};
  for (let i = 0; i < 25; i++) { log(S, at(0, 9, i), true, { n: i + 1 }); log(S, at(0, 22, i), i % 3 > 0, { n: i + 1 }); }
  assert.ok(build(S).says.some(([t]) => /sharpest around 9:00 \(100% right\) and weakest around 22:00/.test(t)));
});
