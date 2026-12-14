'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { check } = require('../tools/check_asks.cjs');

// Every card can be asked in at least four other ways, and no wording gives away its answer.
test('every Lumen card has at least four clean question variants', () => {
  const { problems } = check();
  assert.deepEqual(problems.slice(0, 20), []);
});
