'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Use the real readiness clock and a throwaway save.
function fixture() {
  const hero = {}, ctx = vm.createContext({ hero: () => hero });
  for (const file of ['23-levels.js', '42-learn.js', '64-lumen-tactics.js']) {
    const filename = path.join(__dirname, '..', 'static', 'js', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  return vm.runInContext(`
    gmNow = () => 10 * GM_DAY;
    ({ C: gmState(), clock: gmNow(), day: GM_DAY, ...LumenTactics,
      schedule: { ready: gmReady, memory: gmMem, needsTeach: c => !!c.untaught } })
  `, ctx);
}
const linux = { id: 'l:pwd', deck: 'linux' };
const nvim = { id: 'n:i', deck: 'nvim' };
const git = { id: 'g:git status', deck: 'git' };
const reload = value => JSON.parse(JSON.stringify(value));
const neutral = { block: false, light: 0, pearls: 0 };

test('Hunt prioritizes a missed recall, Brace offers a different due subject, and neither grades', () => {
  const { C, clock, day, offer, schedule } = fixture();
  C.qn = 8;
  C.lastQ = { [linux.id]: 5, [git.id]: 7 };
  C.mem = {
    [linux.id]: { t: clock, l: 1, lrn: { ok: 0, miss: true } },
    [nvim.id]: { t: clock - 3 * day, s: 1 },
    [git.id]: { t: clock, l: 2, lrn: { ok: 0, miss: true } },
  };
  const foe = { answers: ['c'] }, before = JSON.stringify({ C, foe });
  const targets = offer(foe, [git, nvim, linux], schedule);
  assert.deepEqual({ ...targets.hunt }, { ...linux, reason: 'Missed' });
  assert.deepEqual({ ...targets.brace }, { ...nvim, reason: 'Overdue' });
  assert.equal(JSON.stringify({ C, foe }), before);
  assert.equal(offer(foe, [git, nvim], schedule).hunt.id, nvim.id);
});

test('No first-turn or teaching interruption, and no practice in place of a scheduled card', () => {
  const { C, clock, offer, schedule } = fixture();
  C.mem = { [git.id]: { t: clock, s: 5 } };
  assert.equal(offer({ answers: [] }, [linux, git], schedule), null);
  const foe = { answers: ['c'] };
  assert.equal(offer(foe, [{ ...linux, untaught: true }, git], schedule), null);
  assert.equal(offer(foe, [], schedule), null);
  assert.equal(offer(foe, [git], schedule).hunt.reason, 'Practice');
});

test('A single legal starter card supports both tactics without reading or copying answer content', () => {
  const { offer, schedule } = fixture();
  const card = { ...linux, get keys() { assert.fail('Read the answer'); }, get desc() { assert.fail('Read the prompt'); } };
  const targets = offer({ answers: ['c'] }, [card], schedule);
  for (const target of [targets.brace, targets.hunt]) {
    assert.deepEqual({ ...target }, { ...linux, reason: 'First recall' });
  }
});

test('A saved choice can be committed once per shoal and a paused card cannot be chosen', () => {
  const { offer, choose, resolve, schedule } = fixture();
  const foe = { answers: ['c'], pack: { n: 1, total: 3 } }, all = [linux, nvim];
  foe.choice = offer(foe, all, schedule);
  assert.equal(offer(foe, all, schedule), null);
  const paused = reload(foe);
  assert.equal(choose(paused, 'hunt', [nvim]), null);
  assert.ok(!paused.choice && !paused.tacticUsed && !paused.pack.tacticUsed);

  const resumed = reload(foe);
  assert.equal(choose(resumed, 'invalid', all), null);
  assert.equal(choose(resumed, 'brace', all), nvim);
  assert.ok(!resumed.choice);
  assert.equal(choose(resumed, 'hunt', all), null);
  resolve(resumed, nvim.id, 'clean');
  assert.equal(offer(resumed, all, schedule), null);
  const next = { answers: ['c', 'nvim'], pack: { ...resumed.pack, n: 2 } };
  assert.equal(offer(next, all, schedule), null);
});

test('Brace blocks the selected wrong-answer bite once, with no shield on a reveal or later correction', () => {
  const { offer, choose, resolve, schedule } = fixture();
  const foe = { answers: ['git'] };
  foe.choice = offer(foe, [linux], schedule);
  choose(foe, 'brace', [linux]);
  const resumed = reload(foe);
  for (const result of ['helped', 'clean', 'reveal']) {
    const copy = reload(foe);
    assert.deepEqual({ ...resolve(copy, linux.id, result) }, neutral);
    assert.equal(copy.tactic, undefined);
  }
  assert.deepEqual({ ...resolve(resumed, nvim.id, 'wrong') }, neutral);
  assert.deepEqual({ ...resolve(resumed, linux.id, 'wrong') }, { ...neutral, block: true });
  assert.deepEqual({ ...resolve(reload(resumed), linux.id, 'wrong') }, neutral);
});

test('Only clean Hunts earn up to two light, or a pearl at full light, with no second payout', () => {
  const { offer, choose, resolve, schedule } = fixture();
  const foe = { answers: ['git'] };
  foe.choice = offer(foe, [linux], schedule);
  choose(foe, 'hunt', [linux]);
  for (const result of ['helped', 'wrong', 'reveal']) {
    const copy = reload(foe);
    assert.deepEqual({ ...resolve(copy, linux.id, result) }, neutral);
    assert.deepEqual({ ...resolve(copy, linux.id, 'clean') }, neutral);
  }
  for (const [light, healed, pearls] of [[4, 2, 0], [11, 1, 0], [12, 0, 1]]) {
    const resumed = reload(foe), run = Object.freeze({ light, max: 12 });
    assert.deepEqual({ ...resolve(resumed, linux.id, 'clean', run) }, { block: false, light: healed, pearls });
    assert.deepEqual({ ...resolve(reload(resumed), linux.id, 'clean', run) }, neutral);
  }
});
