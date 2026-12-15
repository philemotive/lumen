'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const Belle = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js/69-belle.js'), 'utf8') + '\nBelle', { lsGet: (_, v) => v });

test('The songs are complete: four chords, six sounds, every note inside the bar', () => {
  assert.equal(Belle.SONGS.length, 5);
  for (const S of Belle.SONGS) {
    assert.equal(S.chords.length, 4);
    assert.equal(S.layers.length, Belle.SOUNDS);
    for (const tune of S.tunes) { assert.equal(tune.length, 4); for (const bar of tune) for (const [st] of bar) assert.ok(st < S.bar); }
    for (const part of S.layers.flat()) if (Array.isArray(part[4])) for (const [st] of part[4]) assert.ok(st < S.bar);
  }
});

test('Never the same song twice in a row, and all of them come up', () => {
  const seen = new Set();
  let last = null;
  for (let i = 0; i < 300; i++) { const id = Belle.another(last); assert.notEqual(id, last); seen.add(last = id); }
  assert.equal(seen.size, 5);
});
