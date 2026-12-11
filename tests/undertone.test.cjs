'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function moduleIn(file, exportName, globals = {}) {
  const filename = path.join(__dirname, '..', 'static', 'js', file);
  return vm.runInNewContext(fs.readFileSync(filename, 'utf8') + '\n' + exportName, globals, { filename });
}

const lab = moduleIn('59-instruments.js', 'TideLab');

test('All 42 instruments have a solution that fits in a 16-step bar', () => {
  assert.equal(lab.regions.length, 7);
  assert.equal(lab.voices.length, 6);
  for (const [j, region] of lab.regions.entries()) {
    for (const [v, [deck]] of lab.voices.entries()) {
      const s = lab.seed(j, v);
      let done = false;
      for (let i = 0; i < 20 && !done; i++) {
        const guide = lab.guide(j, v, s);
        const result = lab.move(j, v, s, guide.next);
        assert.ok(result.ok, region.name + ' ' + deck + ' ' + guide.next + ' ' + result.msg);
        assert.match(s.bar, /^[01]{16}$/);
        done = result.done;
      }
      assert.ok(done, region.name + ' ' + deck);
    }
  }
});

test('C loops need valid bounds, a positive step and matching parentheses', () => {
  const header = 'int i=0; i<16; i+=4';
  const goal = '1000100010001000';
  for (const s of [header, 'for (' + header + ') { hit(i); }', 'int i=0;i<=15;i+=4'])
    assert.equal(lab.loop(s).bar, goal);
  for (const s of [
    'for (' + header,
    header + ')',
    header.replace('4', '0'),
    header.replace('16', '17'),
    header + '; extra',
  ])
    assert.equal(lab.loop(s), null);
});

test('Moving and undoing edits restores the original note sequence and cursor', () => {
  const s = lab.seed(0, 1),
    original = s.line;
  const act = (key) => lab.move(0, 1, s, key);
  assert.ok(act('w').ok);
  const pos = s.pos;
  assert.ok(act('dw').ok);
  assert.equal(s.line, s.target);
  act('u');
  assert.equal(s.pos, pos);
  assert.equal(s.line, original);
  assert.ok(!act(':w').ok);
});

test('Commands change only the simulated state and require the right context', () => {
  const folder = lab.seed(0, 0);
  assert.ok(!lab.move(0, 0, folder, 'cat dawn.seq').ok);
  assert.ok(!lab.move(0, 0, folder, 'ls && pwd').ok);
  assert.ok(lab.move(0, 0, folder, 'cd lagoon/').ok);
  assert.ok(lab.move(0, 0, folder, 'cat dawn.seq').done);
  const branch = lab.seed(4, 4);
  assert.ok(!lab.move(4, 4, branch, 'git switch main').ok);
  assert.ok(lab.move(4, 4, branch, 'git add .').ok);
  assert.ok(lab.move(4, 4, branch, 'git commit -m "waves"').ok);
  assert.ok(lab.move(4, 4, branch, 'git checkout main').ok);
  assert.ok(lab.move(4, 4, branch, 'git merge ' + branch.side).done);
});

function swimFixture(blocked = false) {
  const cards = lab.voices.map(([deck], i) => ({ id: i, deck, keys: 'go ' + i }));
  const state = { intro: cards.slice(0, 5).map((c) => c.id), pending: [5] };
  const o = { pearls: 0 };
  const calls = { grades: [], packs: [], starts: [] };
  const drift = moduleIn('63-drift.js', 'TideDrift', {
    TideLab: lab,
    relayKeys: (c) => c.keys,
    gmState: () => state,
    gmCard: (id) => cards[id],
    gmLevelPool: () => state.intro.map((i) => cards[i]),
    gmPath: (deck) => cards.filter((c) => c.deck === deck),
    gmDayBlock: () => blocked,
    gmReady: () => 1,
    gmPickW: () => 0,
    gmCardWeight: () => 1,
    gmRunAddCards: (_, added) => {
      assert.equal(added.length, 1);
      calls.starts.push(added[0].id);
      state.intro.push(added[0].id);
    },
  });
  const press = (ch) =>
    drift.type(
      o,
      ch,
      140,
      (c, ok) => calls.grades.push([c.id, ok]),
      (p) => calls.packs.push(p)
    );
  assert.ok(drift.start(o));
  function gate() {
    for (const ch of drift.target(o.drift)) press(ch);
  }
  for (let i = 0; i < 6; i++) gate();
  assert.equal(calls.grades.length, 0);
  return { o, drift, calls, gate, press };
}

test('A Drift takes one waiting card. Four clean returns earn one bronze, even after a reveal and a miss', () => {
  const { drift, o, calls, gate, press } = swimFixture();
  assert.deepEqual(calls.starts, [5]);
  drift.assist(o.drift);
  gate();
  press('x');
  for (let i = 0; i < 5; i++) gate();
  assert.equal(o.drift.clean, 4);
  assert.deepEqual(calls.grades, [
    [1, false],
    [2, true],
    [3, true],
    [4, true],
    [5, true],
  ]);
  assert.ok(drift.done(o.drift));
  press('g');
  assert.deepEqual(calls.packs, ['bronze']);
  assert.equal(o.pearls, 1);
});

test('When introductions pause, missing subjects get ungraded previews. Three recalls earn only a pearl', () => {
  const { drift, o, calls, gate } = swimFixture(true);
  for (let i = 0; i < 6; i++) {
    if (i < 3) drift.assist(o.drift);
    gate();
  }
  assert.deepEqual(calls.starts, []);
  assert.equal(o.drift.clean, 3);
  assert.deepEqual(calls.grades, [
    [3, true],
    [4, true],
  ]);
  assert.deepEqual(calls.packs, []);
  assert.equal(o.pearls, 1);
});
