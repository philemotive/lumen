'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../static/js/70-typestats.js');
const day = r => Math.floor(r.ts / 864e5), D = 20000, rows = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
const run = (d, h, wpm, o = {}) => ({ ts: new Date(2026, 0, 1 + d, h).getTime(), mode: 'time', wpm, raw: wpm + 2, acc: 96, duration: 60, chars: [300], keystrokes: 320, errors: 10, ...o });
const build = (rs, o = {}) => T.build({ rs, every: rs, today: Math.max(...rs.map(day)), range: 0, dn: day, keys: {}, pairs: {}, rows, name: r => r.mode, ...o });

test('Totals, the best test and the mean of the last ten', () => {
  const rs = Array.from({ length: 12 }, (_, i) => run(i, 10, 60 + i)), o = build(rs);
  assert.deepEqual([o.sec, o.words, o.per, o.best.wpm], [720, 720, 32, 71]);
  assert.equal(o.line[11].wpm, 66.5);
  assert.equal(o.line[0].wpm, 60);
});

test('Habits compare a run with the usual speed of its own kind, so a slow mode is not a bad hour', () => {
  const rs = [];
  for (let i = 0; i < 5; i++) rs.push(run(i, 9, 80), run(i, 15, 60), run(i, 20, 30, { mode: 'code' }));
  const o = build(rs), at = h => o.hours.find(x => x.k === h).v;
  assert.deepEqual([at(9), at(15), at(20)], [10, -10, 0]);
});

test('The trend needs enough tests on both sides', () => {
  assert.equal(build([run(0, 9, 60), run(1, 9, 70)]).trend, null);
  const rs = [];
  for (let i = 0; i < 4; i++) rs.push(run(i, 9, 60), run(i + 8, 9, 70));
  assert.equal(Math.round(build(rs).trend.wpm), 10);
});

test('Keys, fingers, hands and letter pairs', () => {
  const o = build([run(0, 9, 60)], { keys: { f: [100, 10], j: [100, 2], q: [10, 5] }, pairs: { th: [50, 5000, 0], gv: [10, 3000, 5], 'a ': [99, 1, 0] } });
  const key = k => o.keys.flat().find(x => x.k === k);
  assert.equal(key('f').miss, 0.1);
  assert.equal(key('q').miss, null, 'ten presses say nothing');
  assert.deepEqual(o.fingers.map(f => f.k), ['left index', 'right index']);
  assert.equal(o.slow[0].k, 'gv');
  assert.equal(o.fast[0].k, 'th');
  assert.equal(Math.round(100 * o.missed[0].rate), 33);
  assert.ok(!o.slow.some(p => p.k === 'a '));
});

test('One test alone breaks nothing and claims nothing', () => {
  const o = build([run(0, 9, 60)]);
  assert.deepEqual([o.hours, o.warm, o.trend, o.spread.length], [[], [], null, 1]);
});
