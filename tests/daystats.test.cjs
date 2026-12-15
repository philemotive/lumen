'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DayStats = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js/68-daystats.js'), 'utf8') + '\nDayStats');
const run = (day, ts, wpm, o = {}) => Object.assign({ day, ts, mode: 'time', sub: '60s', wpm, acc: 97, duration: 60, keystrokes: 400, errors: 10, chars: [400, 0, 0, 0] }, o);

test('Today, all time and the climb of the record; bonuses, games and cards stay out', () => {
  const s = DayStats.build([run(1, 1, 70), run(1, 2, 65), run(2, 3, 80), run(2, 4, 75, { mode: 'train', sub: 'bursts' }),
    run(2, 5, 0, { unit: 'bonus' }), run(2, 6, 99, { game: true }), run(2, 7, 99, { unit: 'cpm' })], 2, r => r.day);
  assert.equal(s.today.tests, 2);
  assert.equal(s.today.per, 40);
  assert.equal(s.all.tests, 4);
  assert.equal(s.all.days, 2);
  assert.equal(s.all.words, 320);
  assert.deepEqual(Array.from(s.minutes, m => m.top), [70, 70, 80]);
  assert.equal(DayStats.build([run(1, 1, 70)], 2, r => r.day), null);
});

test('Keys run from most missed to cleanest, and rare keys are left open', () => {
  const [[a, b, c]] = DayStats.keySafety({ a: [100, 1], b: [100, 5], c: [10, 5] }, ['abc']);
  assert.deepEqual([a.safe, b.safe, c.safe], [1, 0, null]);
});
