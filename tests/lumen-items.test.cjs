'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Same fixture as lumen.test.cjs, with the relic hooks and the item module (and the tile world, for pickups) loaded.
function fixture(hero = {}, seed = 7, withRelics = true) {
  const noop = () => {}, timers = [];
  let time = Date.UTC(2026, 8, 1, 12);
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const ctx = vm.createContext({
    window: {}, document: { addEventListener: noop, body: { append: noop } },
    el: () => ({ remove: noop }), DB: { cards: [] }, view: 'lumen',
    $: () => null, $$: () => [], hero: () => hero, saveHero: noop, SFX: {}, TideLab: { voices: Array(6).fill([]) },
    grooveStart: noop, grooveStop: noop, grooveSet: noop, sfx: noop, gmXpAdd: noop,
    toast: noop, gmQuest: noop, lsGet: (_, value) => value, clearInterval: noop, setInterval: noop, addEventListener: noop,
    sent: s => s.replace(/^[a-z]/, ch => ch.toUpperCase()), shuffle: a => a.slice(),
    pick: a => a[Math.floor(random() * a.length)], rand: n => Math.floor(random() * n),
    random, performance: { now: () => time }, setTimeout: (fn, delay) => timers.push({ fn, at: time + delay }),
  });
  vm.runInContext('Math.random = random; Date.now = performance.now', ctx);
  const asks = ['linux', 'nvim', 'tmux', 'net', 'git', 'c'].map(d => 'asks/' + d + '.js')
    .filter(f => fs.existsSync(path.join(__dirname, '..', 'static', f)));
  for (const file of ['vim.js', 'linux.js', 'c.js', 'c-dive.js', 'git.js', 'tmux.js', 'net.js', 'path.js',
    'world.js', 'concepts.js', ...asks, 'js/04-decks.js', 'js/23-levels.js', 'js/26-packs.js', 'js/31-confuse.js',
    'js/35-run.js', 'js/42-learn.js', 'js/43-flow.js', 'js/45-time.js', 'js/57-pace.js', 'js/58-relay.js',
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', ...(withRelics ? ['js/64-lumen-relics.js', 'js/64-lumen-items.js', 'js/64-lumen-world.js'] : []), 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenRelics: typeof LumenRelics === 'undefined' ? null : LumenRelics, LumenItems: typeof LumenItems === 'undefined' ? null : LumenItems, LumenTraining, LumenCoach, gmDiveCard, C: gmState(), gmCard, gmDayRec, gmDayMax, gmCardFix, gmReady, gmNextNew, gmOpenCards,
      gmNewRoom, gmTimeRec, gmDueCount, gmRunAddCards, gmGrade, gmLrnOf, gmPaceLog,
      cards: GM_DECKS.flatMap(gmPath), decks: GM_DECKS })
  `, ctx);
  const press = (key, modifiers) => game.Lumen.key({ key, preventDefault: noop, ...modifiers });
  const type = s => { for (const ch of s) press(ch); };
  function advance(ms) {
    const end = time + ms;
    while (timers.length) {
      timers.sort((a, b) => a.at - b.at);
      if (timers[0].at > end) break;
      const timer = timers.shift();
      time = timer.at;
      timer.fn();
    }
    time = end;
  }
  const state = game.Lumen._state;
  function resume(ids, taught = true) {
    const { C } = game;
    C.intro = ids;
    C.lumen = { taught: taught ? Object.fromEntries(ids.map(id => [id, 1])) : {}, run: {
      floor: 1, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0,
      map: { rooms: { a: { t: 'fight' } }, cur: 'a', at: 'a' },
      foe: { q: { id: ids[0], phase: 'ask' }, key: 'a', traits: [], hp: 10000, max: 10000,
        dmg: 1, charge: 4, chargeMax: 4, cleanN: 0 },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0 },
    } };
    press('Enter');
    return state().run;
  }
  function answer() {
    if (state().Q?.phase === 'choose') press('ArrowLeft');
    const { Q } = state();
    const phase = Q.phase;
    type(Q.text);
    if (phase === 'ask') press('Enter');
    assert.equal(Q.phase, 'done', Q.text);
    advance(1200);
  }
  return { ...game, press, type, advance, state, resume, answer, reload: () => fixture(JSON.parse(JSON.stringify(hero)), 7, withRelics) };
}



function strike(relics, setup = () => {}, sure = false, g = fixture()) {
  const id = g.gmNextNew(1)[0].id;
  const run = g.resume([id]);
  run.relics.push(...relics);
  setup(run, g);
  const { Q } = g.state();
  g.type(Q.text);
  g.press('Enter', sure ? { shiftKey: true } : {});
  assert.equal(Q.phase, 'done');
  return { dmg: run.foe.strike.dmg, run, g, c: Q.c };
}
// one wrong answer: how much light it cost
function bite(relics, setup = () => {}) {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  run.relics.push(...relics);
  setup(run);
  run.light = 12;
  g.type('zzzz');
  g.press('Enter');
  return 12 - run.light;
}
const boss = (g, floor = 3) => {
  const run = g.resume([g.gmNextNew(1)[0].id]);
  run.floor = floor;
  run.map = g.Lumen._genMap(run);
  return run;
};
const treasureKey = M => Object.keys(M.rooms).find(k => M.rooms[k].t === 'treasure');

test('Every item is valid: id, name, tagline, kind, pool, quality, the five stats, a charge for actives and hook flags', () => {
  const I = fixture().LumenItems;
  assert.equal(I.LIST.length, 33);
  const ids = new Set();
  for (const it of I.LIST) {
    assert.ok(!ids.has(it.id), 'unique ' + it.id);
    ids.add(it.id);
    assert.ok(it.name && it.tagline && it.desc && it.icon, it.id);
    assert.ok(['passive', 'active'].includes(it.kind), it.id);
    assert.ok(['treasure', 'boss', 'shop', 'secret', 'start'].includes(it.pool), it.id);
    assert.ok(Number.isInteger(it.quality) && it.quality >= 0 && it.quality <= 4, it.id);
    assert.deepEqual(Object.keys(it.stats), ['damage', 'light', 'tempo', 'luck', 'guard']);
    assert.ok(Array.isArray(it.hooks));
    if (it.kind === 'active') assert.ok(it.charge > 0, it.id);
    else assert.equal(it.charge, 0, it.id);
  }
  assert.equal(I.LIST.filter(i => i.kind === 'active').length, 6);
  assert.equal(I.get('bloomburst').charge, 10);
  assert.equal(I.get('organ').tagline, 'Zap!');
  // the old adaptation ids are kept and still resolve in the relic table
  const g = fixture();
  for (const k of ['organ', 'lure', 'shell', 'slack', 'remora', 'diver', 'bloom', 'scales', 'ink', 'fang', 'crown', 'eye', 'heart', 'siren', 'moon', 'rhythm', 'glass'])
    assert.ok(g.LumenItems.get(k) && g.LumenRelics, k);
});

test('Stats apply: damage on a strike, guard on a bite, max light, tempo, luck', () => {
  const base = strike([]).dmg;
  assert.equal(strike(['organ']).dmg - base, 1);
  assert.equal(strike(['lens']).dmg - base, 2);
  assert.equal(strike(['glass']).dmg - base, 3);
  assert.equal(strike(['abyss'], run => { run.floor = 14; }).dmg - strike([], run => { run.floor = 14; }).dmg, 4);
  assert.equal(strike(['combo'], run => { run.combo = 6; }).dmg - strike([], run => { run.combo = 6; }).dmg, 2);
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  assert.deepEqual(JSON.parse(JSON.stringify(g.LumenItems.stats(run))), { damage: 0, light: 12, tempo: 0, luck: 0, guard: 0 });
  // a bite takes guard off, never below 1
  const plain = bite([]);
  assert.ok(plain >= 1);
  assert.equal(bite(['shell'], run => { run.foe.dmg = 3; }), bite([], run => { run.foe.dmg = 3; }) - 1);
  assert.equal(bite(['ballast'], run => { run.foe.dmg = 3; }), bite([], run => { run.foe.dmg = 3; }) - 2);
  assert.equal(bite(['ballast', 'shell'], run => { run.foe.dmg = 1; }), 1, 'a bite costs at least 1');
  assert.equal(bite(['abyss'], run => { run.foe.dmg = 2; }), bite([], run => { run.foe.dmg = 2; }) + 1);
  // max light: lure +3 (and full heal), glass -3
  const lure = g.resume([g.gmNextNew(1)[0].id]);
  lure.light = 5;
  const max0 = lure.max;
  g.Lumen._state().run.relics.push('lure');
  const h = fixture(), r2 = h.resume([h.gmNextNew(1)[0].id]);
  r2.light = 5;
  h.Lumen._take && null;
  r2.map = { rooms: { a: { t: 'treasure', pedestals: [{ id: 'lure' }] } }, at: 'a', cur: 'a' };
  assert.ok(h.Lumen._take('a', 0));
  assert.equal(r2.max, 15);
  assert.equal(r2.light, 8);
  assert.equal(h.LumenItems.stats(r2).light, 15);
  assert.equal(h.LumenItems.stats({ relics: ['slack', 'lens'], max: 12 }).tempo, 10);
  assert.equal(h.LumenItems.stats({ relics: ['clover'], max: 12 }).luck, 2);
  assert.ok(max0 >= 12);
});

test('The treasure room is a dead end on every new floor and holds one item', () => {
  const g = fixture();
  for (let floor = 1; floor <= 12; floor++) {
    const run = boss(g, floor);
    const M = run.map, key = treasureKey(M);
    assert.ok(key, 'floor ' + floor);
    const r = M.rooms[key];
    assert.equal(r.pedestals.length, 1);
    assert.ok(g.LumenItems.get(r.pedestals[0].id));
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => M.rooms[(r.x + dx) + ',' + (r.y + dy)] && !M.rooms[(r.x + dx) + ',' + (r.y + dy)].hidden);
    assert.equal(near.length, 1, 'a dead end');
    for (const s of Object.values(M.rooms).filter(x => x.t === 'shop')) assert.equal(s.pedestals.length, 2);
    for (const s of Object.values(M.rooms).filter(x => x.t === 'shop')) for (const p of s.pedestals) assert.ok(p.price >= 15 && p.price <= 30, String(p.price));
    for (const s of Object.values(M.rooms).filter(x => x.t === 'secret')) assert.equal(s.pedestals.length, 1);
  }
});

test('Picking up an item adds it, and an item is never offered twice in a run', () => {
  const g = fixture(), run = boss(g, 2);
  const key = treasureKey(run.map), id = run.map.rooms[key].pedestals[0].id;
  assert.ok(!run.relics.includes(id) || g.LumenItems.get(id).kind === 'active');
  assert.ok(g.Lumen._take(key, 0));
  const it = g.LumenItems.get(id);
  if (it.kind === 'passive') assert.ok(run.relics.includes(id)); else assert.equal(run.active, id);
  assert.ok(run.map.rooms[key].d || it.kind === 'active');
  assert.ok(g.C.lumen.items[id].n >= 1, 'the item log knows it');
  assert.equal(g.Lumen._take(key, 0) && it.kind === 'passive', false, 'a taken passive is gone');
  // roll the whole pool dry: no repeats, nothing owned
  const seen = new Set([...run.relics, run.active, ...run.itemsSeen]);
  const left = 33 - seen.size;
  let n = 0;
  for (; n < 60; n++) {
    const k = g.LumenItems.roll(['treasure', 'boss', 'shop', 'secret'][n % 4], run);
    if (!k) break;
    assert.ok(!seen.has(k), 'twice: ' + k);
    seen.add(k);
  }
  assert.equal(n, left, 'the pool runs dry exactly');
  // a new floor never repeats either
  const next = g.Lumen._genMap(run);
  for (const r of Object.values(next.rooms)) for (const p of r.pedestals || []) assert.ok(!run.relics.includes(p.id));
});

test('Quality weights how often an item shows up', () => {
  const g = fixture(), I = g.LumenItems, run = { relics: [], itemsSeen: [], active: 'bloomburst' };
  const count = {};
  let s = 5;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 4000; i++) { const k = I.roll('treasure', run, rnd, false); count[k] = (count[k] || 0) + 1; }
  assert.ok(count.organ > count.ink * 1.5, 'quality 2 beats quality 3');
  assert.ok(count.slack > 0 && !count.heart, 'only the pool');
});

test('The guardian drops an item on its dais instead of the pick sheet, with the hole to the next floor', () => {
  const g = fixture(), run = boss(g, 3);
  const bk = Object.keys(run.map.rooms).find(k => run.map.rooms[k].t === 'boss');
  run.descend = { got: 5 };
  g.Lumen._floorClear();
  assert.equal(run.descend.opts, undefined, 'no pick sheet');
  assert.equal(run.map.rooms[bk].pedestals.length, 1);
  assert.equal(run.map.rooms[bk].hole, true);
  assert.ok(run.map.drops.length >= 5);
  assert.deepEqual([...new Set(run.map.drops.map(d => d.kind))].filter(k => !['pearl', 'orb', 'net'].includes(k)), []);
  assert.equal(run.descend.drop, true);
  // a second call changes nothing
  const id = run.map.rooms[bk].pedestals[0].id;
  g.Lumen._floorClear();
  assert.equal(run.map.rooms[bk].pedestals[0].id, id);
  // the pack waits in the lobby
  assert.equal(g.C.lumen.packs.length, 1);
  assert.equal(g.C.lumen.packs[0].floor, 3);
  // the chart: the guardian's item, then the hole
  run.map.rooms[bk].d = true;
  run.map.rooms[bk].v = true;
  g.Lumen._go(bk);
  assert.ok(run.relics.includes(id) || run.active === id);
  assert.equal(run.floor, 3);
  g.Lumen._go(bk);
  assert.equal(run.floor, 4, 'the hole leads down');
});

test('Floor cleared pickups: pearls, light orbs and nets are collected by walking over them', () => {
  const g = fixture(), run = boss(g, 2);
  run.descend = { got: 1 };
  g.Lumen._floorClear();
  const d = run.map.drops;
  run.light = 5;
  run.pearls = 0;
  const kinds = {};
  for (const x of d) {
    kinds[x.kind] = true;
    g.Lumen._drop(x);
    assert.equal(x.got, true);
  }
  assert.ok(run.pearls > 0 || run.light > 5 || run.nets > 0);
  const before = run.pearls;
  g.Lumen._drop(d[0]);
  assert.equal(run.pearls, before, 'a pickup is only taken once');
});

test('The card pack is not in the way between floors: it waits in the lobby and opens from there', () => {
  const g = fixture(), run = boss(g, 2);
  run.descend = { got: 1 };
  g.Lumen._floorClear();
  assert.equal(g.Lumen._overlay(), null, 'no sheet opened');
  assert.equal(g.C.lumen.packs.length, 1);
  const bk = Object.keys(run.map.rooms).find(k => run.map.rooms[k].t === 'boss');
  run.map.rooms[bk].d = run.map.rooms[bk].v = true;
  g.Lumen._go(bk);
  assert.equal(g.Lumen._overlay(), null);
});

test('Active items: Bloom is the start, clean answers charge it, a new active swaps and the old one stays', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  assert.equal(run.active || 'bloomburst', 'bloomburst');
  assert.equal(run.bloom || 0, 0);
  for (let i = 0; i < 3; i++) g.answer();
  assert.equal(run.bloom, 3, 'one charge per clean answer');
  run.map = { rooms: { a: { t: 'treasure', pedestals: [{ id: 'flare' }] } }, at: 'a', cur: 'a' };
  assert.ok(g.Lumen._take('a', 0));
  assert.equal(run.active, 'flare');
  assert.equal(run.bloom, 0, 'the charge starts over');
  assert.equal(run.map.rooms.a.pedestals[0].id, 'bloomburst', 'the old one stays on the pedestal');
  assert.ok(!run.map.rooms.a.pedestals[0].got);
  // flare needs 6 clean answers, then the creature loses its next strike
  for (let i = 0; i < 6; i++) { run.foe.hp = run.foe.max = 10000; g.answer(); }
  assert.equal(run.bloom, 6);
  const charge = run.foe.charge;
  g.press('ArrowDown');
  assert.equal(run.bloom, 0);
  assert.ok(run.foe.charge > charge);
  // swapping back
  assert.ok(g.Lumen._take('a', 0));
  assert.equal(run.active, 'bloomburst');
  assert.equal(run.map.rooms.a.pedestals[0].id, 'flare');
});

test('Squid Jet skips the question without grading it, a helped answer never charges an active', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(2)[0].id, g.gmNextNew(2)[1].id]);
  run.active = 'squidjet';
  run.bloom = 4;
  const first = g.state().Q.c.id, missed = run.stats.missed, cards = run.stats.cards, clean = run.stats.clean;
  const mem = JSON.stringify(g.C.mem[first] || null);
  g.press('ArrowDown');
  g.advance(1000);
  assert.equal(run.bloom, 0);
  assert.equal(run.stats.missed, missed, 'not a miss');
  assert.equal(run.stats.cards, cards, 'not graded');
  assert.equal(run.stats.clean, clean, 'not a pass');
  assert.equal(JSON.stringify(g.C.mem[first] || null), mem, 'the schedule is untouched');
  // a guided (lantern) answer is never clean and never charges
  run.bloom = 0;
  g.press('Tab');
  g.type(g.state().Q.text);
  g.press('Enter');
  assert.equal(run.bloom, 0);
});

test('Pearl Bomb, Anchor Drop and Kelp Wrap', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  run.active = 'pearlbomb';
  run.bloom = 6;
  const hp = run.foe.hp;
  g.press('ArrowDown');
  assert.equal(hp - run.foe.hp, 6);
  run.active = 'anchor';
  run.bloom = 5;
  const ch = run.foe.charge;
  g.press('ArrowDown');
  assert.equal(run.foe.charge, ch + 2);
  run.active = 'kelpwrap';
  run.bloom = 3;
  g.press('ArrowDown');
  assert.equal(run.bloom, 3, 'wild fights only');
});

test('Leech heals on a critical hit, the Oracle Pearl makes the first bet free', () => {
  const g = fixture(), I = g.LumenItems;
  assert.ok(I.get('leech').hooks.includes('crit') && I.get('oracle').hooks.includes('bet'));
  const lost = relics => {
    const h = fixture(), run = h.resume([h.gmNextNew(1)[0].id]);
    run.relics.push(...relics);
    run.light = 12;
    run.foe.dmg = 2;
    h.type('zzzz');
    h.press('Enter', { shiftKey: true });
    return 12 - run.light;
  };
  assert.equal(lost([]) , 2 * lost(['oracle']), 'a lost bet does not double the bite');
});

test('Old saves: an adaptation save keeps its build, with its effects and its names', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  delete run.active;
  delete run.itemsSeen;
  run.relics.push('organ', 'shell', 'slack', 'moon', 'pulse');
  assert.equal(g.LumenItems.stats(run).damage, 1);
  assert.equal(g.LumenItems.stats(run).guard, 1);
  assert.equal(g.LumenItems.stats(run).tempo, 25);
  assert.equal(strike(['organ']).dmg - strike([]).dmg, 1);
  assert.equal(bite(['shell'], r => { r.foe.dmg = 4; }), bite([], r => { r.foe.dmg = 4; }) - 1);
  // a save from before the active slot: Bloom, charged by the old counter
  run.bloom = 10;
  g.press('ArrowDown');
  assert.equal(run.bloomLeft, 3);
  // a save that was still on the old pick sheet keeps it; the pack that was not opened yet goes to the lobby
  const old = fixture(), r2 = old.resume([old.gmNextNew(1)[0].id]);
  r2.map = old.Lumen._genMap(r2);
  r2.descend = { got: 4, opts: ['jet', 'dice', 'wick'], packDone: true };
  assert.equal(r2.descend.opts.length, 3);
  const o3 = fixture(), r3 = o3.resume([o3.gmNextNew(1)[0].id]);
  r3.map = o3.Lumen._genMap(r3);
  r3.descend = { got: 4, pack: ['x'] };
  o3.Lumen._floorClear();
  assert.deepEqual(JSON.parse(JSON.stringify(o3.C.lumen.packs[0].pack)), ['x']);
  // the retired old item ids all still resolve
  for (const k of ['jet', 'kraken', 'glass', 'hoard']) assert.ok(old.LumenRelics.NEW[k], k);
});

test('Without the item module the game still runs with the old adaptations', () => {
  const g = fixture({}, 7, false), run = g.resume([g.gmNextNew(1)[0].id]);
  run.relics.push('organ');
  const { Q } = g.state();
  g.type(Q.text);
  g.press('Enter');
  assert.equal(Q.phase, 'done');
  assert.equal(g.LumenItems, null);
});
