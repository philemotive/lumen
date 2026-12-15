'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const GR = { piece: 0, layers: 1 };
const Belle = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js/69-belle.js'), 'utf8') + '\nBelle', { GR, lsGet: (_, v) => v });

test('Every floor gets another piece, also across dives, and all five come up', () => {
  const S = {}, seen = new Set();
  let last = null;
  for (let dive = 0; dive < 40; dive++) {
    const R = { floor: 1 };
    for (; R.floor < 6; R.floor++) {
      Belle.floor(R, S);
      assert.notEqual(GR.piece, last);
      const id = last = GR.piece;
      seen.add(id);
      assert.equal(GR.layers, 1);           // a small beat only
      for (let w = 1; w <= 8; w++) { Belle.won(R); Belle.floor(R, S); assert.equal(GR.piece, id); assert.equal(GR.layers, Math.min(6, 1 + w)); }
    }
  }
  assert.equal(seen.size, 5);
});

test('The pieces are complete: four chords, six layers, tunes inside the bar', () => {
  for (const P of Belle.PIECES) {
    assert.equal(P.chords.length, 4);
    assert.equal(P.layers.length, 6);
    assert.equal(P.roll[1].length, P.bar / 2);
    for (const tune of P.tunes) { assert.equal(tune.length, 4); for (const bar of tune) for (const [st] of bar) assert.ok(st < P.bar); }
    for (const part of P.layers.flat()) if (Array.isArray(part[4])) for (const [st] of part[4]) assert.ok(st < P.bar);
  }
});
