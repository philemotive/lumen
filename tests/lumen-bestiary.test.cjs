'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const B = require('../static/js/64-lumen-bestiary.js');

const PLANS = ['fish', 'angler', 'eel', 'ray', 'jelly', 'squid', 'octopus', 'crab', 'shrimp', 'nautilus', 'seahorse', 'urchin', 'shark', 'whale'];
const TYPES = ['Shell', 'Modal', 'Pane', 'Packet', 'Branch', 'Pointer'];
const TRAITS = ['armored', 'swift', 'venom', 'regen'];

test('112 unique species ids that follow the art contract', () => {
  assert.equal(B.LIST.length, 112);
  assert.equal(new Set(B.LIST.map(s => s.id)).size, 112);
  for (const plan of PLANS) for (let v = 1; v <= 8; v++) assert.ok(B.get(plan + '-0' + v), plan + '-0' + v);
  for (const s of B.LIST) {
    assert.match(s.id, /^[a-z]+-0[1-8]$/);
    assert.ok(s.name.length > 2 && s.lore.length > 10, s.id);
    assert.ok(TYPES.includes(s.type), s.id);
    assert.ok(s.tier >= 1 && s.tier <= 7 && s.hp > 0.5 && s.bite >= 0 && s.catch > 0.4 && s.floors[0] >= 1);
    assert.ok(s.traits.length <= 2 && s.traits.every(t => TRAITS.includes(t)));
  }
  assert.equal(new Set(B.LIST.map(s => s.name)).size, 112, 'names are unique');
});

test('types are spread evenly and every plan leans to at most two', () => {
  const n = {};
  for (const s of B.LIST) n[s.type] = (n[s.type] || 0) + 1;
  for (const t of TYPES) assert.ok(n[t] >= 14 && n[t] <= 24, t + ' ' + n[t]);
  for (const plan of PLANS) assert.ok(new Set(B.LIST.filter(s => s.plan === plan).map(s => s.type)).size <= 2, plan);
});

test('every floor from 1 to 40 has a pool, and every type finds a skin', () => {
  for (let f = 1; f <= 40; f++) {
    const p = B.pool(f);
    assert.ok(p.length >= 28, 'floor ' + f);
    // every shape can swim up anywhere; the big late shapes are rarer than the first ones
    const w = v => p.filter(x => x.s.variant === v).reduce((a, x) => a + x.w, 0);
    assert.ok(w(1) > w(8), 'floor ' + f);
    for (const t of TYPES) assert.equal(B.pick(f, t, 0.5).type, t);
  }
});

test('every creature lives on every floor; deeper floors bring higher levels', () => {
  const ids = f => new Set(B.pool(f, false).map(x => x.s.id));
  assert.equal(ids(1).size, B.LIST.length);
  assert.equal(ids(25).size, B.LIST.length);
  // the floor sets the level, with a small spread around it; guardians stand above
  for (let f = 1; f < 30; f++) {
    assert.ok(B.levelFor(f + 1, 0.5) > B.levelFor(f, 0.5), 'level rises at floor ' + f);
    assert.ok(B.levelFor(f, 0.99) - B.levelFor(f, 0) <= 4, 'spread at floor ' + f);
    assert.ok(B.levelFor(f, 0.5, true) > B.levelFor(f, 0.5));
  }
  // strength follows the level: a higher level fights like a deeper floor
  for (let l = 2; l < 60; l++) assert.ok(B.depthOf(l + 1) > B.depthOf(l));
  // a species only adds flavour: its body never outweighs a few levels
  for (const s of B.LIST) {
    assert.ok(s.hp >= 0.8 && s.hp <= 1.35, s.id + ' hp ' + s.hp);
    assert.ok(s.bite <= 1, s.id + ' bite ' + s.bite);
  }
});

test('evolution lines are valid', () => {
  for (const s of B.LIST) {
    assert.ok(s.line.length >= 2 && s.line.length <= 3, s.id);
    assert.equal(s.line[s.pos], s.id);
    assert.equal(s.evo.length, s.line.length - 1);
    for (const id of s.line) {
      const o = B.get(id);
      assert.equal(o.plan, s.plan);
      assert.equal(o.type, s.type, 'a line keeps its type');
      assert.deepEqual(o.line, s.line);
    }
    assert.ok(s.line.every((id, i) => i === 0 || B.get(id).variant === B.get(s.line[i - 1]).variant + 1));
  }
  assert.equal(B.current('fish-01', 1).id, 'fish-01');
  assert.equal(B.current('fish-01', 5).id, 'fish-02');
  assert.equal(B.current('fish-01', 12).id, 'fish-03');
  assert.equal(B.current('fish-04', 7).id, 'fish-04');
  assert.equal(B.current('fish-04', 8).id, 'fish-05');
});

test('the 18 old shapes are variants 1-3 of their plans and keep their keys', () => {
  assert.deepEqual(B.ORIGINAL, ['jelly', 'ray', 'squid', 'fish', 'whale', 'eel']);
  assert.equal(B.key('squid-02'), '2:1');
  assert.equal(B.key('eel-03'), '5:2');
  assert.equal(B.key('eel-04'), 'eel-04');
  assert.equal(B.get('jelly-01').name, 'Jellit');
});

function wildFixture() {
  const ctx = vm.createContext({ Math, Date });
  for (const f of ['64-lumen-bestiary.js', '64-lumen-wild.js']) {
    const file = path.join(__dirname, '..', 'static', 'js', f);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  }
  return vm.runInContext('({ W: LumenWild, B: LumenBestiary })', ctx);
}

test('old crew mons migrate to the matching plan and evolve along the species line', () => {
  const { W } = wildFixture();
  const S = { crew: { mons: [{ id: 'a', sp: 2, lvl: 6, xp: 0, card: 'k' }, { id: 'b', sp: 5, lvl: 1, xp: 0 }], partner: 'a', seen: { '2:0': 1 }, caught: { '2:0': 1 }, n: 2 } };
  const C = W.crew(S);
  assert.equal(C.mons[0].species, 'squid-01');
  assert.equal(C.mons[1].species, 'eel-01');
  assert.equal(W.monName(C.mons[0]), 'Panequid');
  assert.equal(W.monName(C.mons[1]), 'Eelbit');
  assert.equal(W.dexStats(S).total, 112);
  assert.equal(W.TOTAL, 112);
});

test('catching a species keeps its line; a short line evolves once at Lv 8', () => {
  const { W } = wildFixture();
  const S = {};
  const m = W.add(S, { sp: 0, species: 'angler-05', lvl: 8, card: 'c' });
  assert.equal(m.species, 'angler-04');
  assert.equal(m.sp, 5, 'its type is Pointer');
  assert.equal(W.monName(m), 'Bone Beacon');
  const keep = W.add(S, { sp: 0, species: 'angler-04', lvl: 1 });
  assert.equal(W.monName(keep), 'Tallow Lurker');
  keep.xp = 0;
  const g = W.grow(S, keep, 400);
  assert.ok(g.evolved);
  assert.equal(W.monName(keep), 'Bone Beacon');
  assert.ok(W.crew(S).caught['angler-05'] && W.crew(S).caught['angler-04']);
  const hp = W.add(S, { sp: 0, species: 'jelly-02', lvl: 1 });
  assert.equal(hp.lvl, 5, 'a grown shape starts at its level');
  assert.ok(S.crew.caught['4:0'] === undefined && S.crew.caught['0:1']);
});
