'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'static', 'js/67-recap.js'), 'utf8');
const Recap = vm.runInNewContext(src + '\nRecap');
let ts = 0;
const run = (day, mode, sub, wpm, acc, o = {}) => Object.assign({ day, ts: ++ts, mode, sub, wpm, acc, duration: 60, keystrokes: 400, errors: 8, chars: [400, 0, 0, 0] }, o);
const build = (rs, day, x) => Recap.build(rs, day, r => r.day, x);
const ids = list => Array.from(list, i => i.id);

test('A record, gains and the slow pairs of a good day', () => {
  const r = build([run(1, 'time', '60s', 79, 95), run(2, 'time', '60s', 80, 95), run(2, 'time', '60s', 81, 96), run(2, 'ngram', 'weak spots', 58, 98),
    run(3, 'time', '60s', 80, 97.5), run(3, 'time', '60s', 86, 97.5), run(3, 'ngram', 'weak spots', 54, 98)], 3, { pairs: ['ab', 'cd', 'ef'] });
  assert.equal(r.well[0].id, 'record');
  assert.equal(r.best, 86);
  assert.deepEqual(ids(r.better).sort(), ['acc', 'time']);
  assert.equal(r.focus[0].id, 'pairs');
  assert.equal(r.target.wpm, 84);
});

test('A weaker day is not praised for speed it lost, and accuracy leads the focus', () => {
  const r = build([run(1, 'time', '60s', 85, 98), run(2, 'time', '60s', 84, 98), run(2, 'time', '60s', 86, 98), run(3, 'time', '60s', 75, 93)], 3);
  assert.equal(r.better.length, 0);
  assert.deepEqual(ids(r.well), ['work']);
  assert.equal(r.focus[0].id, 'accuracy');
});

test('Faster but much less clean is not an improvement', () => {
  const r = build([run(1, 'train', 'bursts', 60, 98), run(2, 'train', 'bursts', 70, 94)], 2);
  assert.equal(r.better.length, 0);
});

test('First day, empty day and other modes', () => {
  const r = build([run(1, 'time', '60s', 60, 96)], 1);
  assert.equal(r.compared, false);
  assert.equal(r.well.length, 1);
  assert.equal(build([], 1), null);
  assert.equal(build([run(1, 'session', 'daily 30', 0, 0, { unit: 'bonus' }), run(1, 'nvim', 'x', 90, 90, { unit: 'cpm' })], 1), null);
});

test('The last session day is found within a week', () => {
  const s = day => ({ day, mode: 'session' }), last = (rs, t) => Recap.lastDay(rs, t, r => r.day);
  assert.equal(last([s(3), s(5), s(6)], 6), 5);
  assert.equal(last([s(1)], 20), null);
});
