'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Real decks, scheduler and combat, isolated from the server and the user's save.
// Let the tests stop between a grade and its impact, then reload the saved state.
function fixture(hero = {}, seed = 7) {
  const noop = () => {}, timers = [];
  let time = Date.UTC(2026, 8, 1, 12);
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const ctx = vm.createContext({
    Belle: { on: () => true, SOUNDS: 6, another: l => (l == null ? 0 : (l + 1) % 5), play: (id, n) => { ctx.song = { id, n }; }, stop: () => { ctx.song = null; }, chord: () => null, beat: () => 0 },
    $: () => null, window: {}, document: { addEventListener: noop, body: { append: noop } },
    el: () => ({ remove: noop }), DB: { cards: [] }, view: 'lumen',
    hero: () => hero, saveHero: noop, SFX: {}, TideLab: { voices: Array(6).fill([]) },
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', 'js/64-lumen-intents.js', 'js/64-lumen-relics.js', 'js/64-lumen-formats.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenTraining, LumenCoach, gmDiveCard, C: gmState(), gmCard, gmDayRec, gmDayMax, gmCardFix, gmReady, gmNextNew, gmOpenCards,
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
  return { ...game, song: () => ctx.song, press, type, advance, state, resume, answer, reload: () => fixture(JSON.parse(JSON.stringify(hero))) };
}



// Five hearts: every attack that lands takes one, a right answer in time dodges it (R.hearts, new dives only).
function dive(n = 60) {
  const g = fixture(), pool = g.cards.filter(c => c.deck !== 'concepts'), step = Math.floor(pool.length / n);
  const ids = pool.filter((c, i) => i % step === 0).slice(0, n).map(c => c.id);
  g.C.intro = ids;
  g.C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])) };
  g.C.mem ||= {};
  for (const id of ids) { g.C.cards[id] = [3, 1, 5, 6]; g.C.mem[id] = { s: 20, d: 5, t: Date.UTC(2026, 8, 1, 12), n: 6, l: 0 }; }
  g.gmDayRec().newN = 99;   // no new cards in between
  g.Lumen.start();
  g.advance(3000);
  return { g, ids, run: () => g.state().run };
}
const rooms = (R, t) => Object.entries(R.map.rooms).filter(([, r]) => r.t === t && !r.d).map(([k]) => k);
// one answer: right or wrong, after ms
function say(g, right, ms) {
  const { Q } = g.state();
  if (!Q || g.state().mode !== 'fight') return;
  g.advance(ms);
  if (Q.phase === 'teach') { g.type(Q.text); return g.advance(2500); }
  if (right) { g.type(Q.text); g.press('Enter'); return g.advance(2500); }
  g.type('zz');
  g.press('Enter');
  g.advance(1500);
  if (g.state().mode !== 'fight' || g.state().Q !== Q) return;
  g.press('Enter');
  g.type(Q.text);
  g.advance(2500);
}
const party = R => ({ affix: 'rival', rival: 'Bo', lines: ['a', 'b'], total: R.floor >= 7 ? 4 : 3, n: 1, clean: true });
function enterFight(g, R, boss = false, diver = false) {
  g.Lumen._fight(rooms(R, boss ? 'boss' : 'fight')[0], boss, null, diver ? party(R) : null);
  g.advance(300);
  return R.foe;
}
test('A new dive has five hearts, and never more', () => {
  const { g, run } = dive();
  assert.equal(run().light, 5);
  assert.equal(run().max, 5);
  g.Lumen._drop({ kind: 'orb' });
  assert.equal(run().light, 5);
  run().light = 3;
  g.Lumen._drop({ kind: 'orb' });
  assert.equal(run().light, 4);   // one heart, not the whole bar
});

test('A wrong answer takes one heart, a right one hits the creature, however long it takes', () => {
  const { g, run } = dive(), R = run(), foe = enterFight(g, R);
  foe.traits = [];
  foe.hp = foe.max = 500;
  let hp = foe.hp;
  for (let i = 0; i < 30; i++) {
    say(g, true, i % 3 ? 2000 : 120000);
    assert.equal(R.light, 5, 'no heart lost on a right answer');
    assert.ok(foe.hp < hp, 'it was hit');
    hp = foe.hp;
  }
  say(g, false, 1500);
  assert.equal(R.light, 4);
  say(g, true, 90000);
  assert.equal(R.light, 4);
  say(g, false, 1500);
  assert.equal(R.light, 3);
});

test('The same for a guardian; new cards count too', () => {
  {
    const { g, run } = dive(), R = run(), foe = enterFight(g, R, true);
    foe.hp = foe.max = 500;
    for (let i = 0; i < 20; i++) say(g, true, 30000);
    assert.equal(R.light, 5);
    say(g, false, 1500);
    assert.equal(R.light, 4);
  }
  {
    const { g, run } = dive(), R = run();
    enterFight(g, R);
    const id = g.state().Q.c.id;
    g.C.mem[id].n = 1;
    say(g, false, 1500);
    assert.equal(R.light, 4, 'a card you have hardly seen');
    R.foe.hp = R.foe.max = 500;
    for (let i = 0; i < 12 && g.state().Q.c.id !== id; i++) say(g, true, 1500);
    assert.equal(g.state().Q.c.id, id);
    say(g, false, 1500);
    assert.equal(R.light, 3, 'the same card wrong again');
  }
});

test('Nothing you carry softens a wrong answer, and nothing brings you back', () => {
  const items = require('../static/js/64-lumen-items.js').LIST, gone = ['shell', 'scales', 'ink', 'moon', 'ballast', 'oracle', 'hedge', 'flare', 'anchor', 'squidjet'];
  for (const it of items) assert.ok(!/shield|takes a hit|one more chance|is free|are free|skip/i.test(it.desc), it.id + ': ' + it.desc);
  const all = [...new Set([...items.map(i => i.id), ...Object.keys(require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'static/js/64-lumen-relics.js'), 'utf8').replace("'use strict';", '') + ';LumenRelics').NEW), ...gone])];
  for (const k of all) {
    const { g, run } = dive(), R = run(), foe = enterFight(g, R, true);
    foe.hp = foe.max = 5000;
    R.relics.push(k, k, k);
    Object.assign(R, { suit: true, cover: 3, charm: true, light: 2 });   // leftovers of an old save
    say(g, false, 1500);
    assert.equal(R.light, 1, k + ' took the hit');
    say(g, false, 1500);
    g.advance(4000);
    assert.equal(run(), null, k + ' saved you');
  }
});

test('The last heart ends the dive', () => {
  const { g, run } = dive(), R = run(), foe = enterFight(g, R);
  R.light = 1;
  say(g, false, 1500);
  g.advance(4000);
  assert.equal(g.state().mode, 'lobby');
  assert.equal(run(), null);
  assert.equal(g.C.lumen.log.hearts, true);
});

test('Leaving ends a dive and banks the pearls', () => {
  const { g, run } = dive();
  run().pearls = 12;
  g.Lumen.leave();
  assert.equal(run(), null);
  assert.equal(g.C.lumen.bank, 12);
  assert.equal(g.C.lumen.log.left, true);
});

test('Every floor has five divers and one guardian', () => {
  const { g, run } = dive();
  for (let f = 1; f <= 12; f++) for (let k = 0; k < 25; k++) {
    const R = Object.assign(run(), { floor: f }), all = Object.values(g.Lumen._genMap(R).rooms);
    assert.equal(all.filter(r => r.t === 'fight').length, 5, 'floor ' + f);
    assert.equal(all.filter(r => r.t === 'boss').length, 1);
  }
});

test('Between the divers there is quiet water, and the other rooms still find a place', t => {
  const { g, run } = dive();
  let doors = 0, quiet = 0, shops = 0, floors = 0;
  for (let f = 1; f <= 12; f++) for (let k = 0; k < 25; k++) {
    const M = g.Lumen._genMap(Object.assign(run(), { floor: f })), all = Object.values(M.rooms), at = (x, y) => M.rooms[x + ',' + y];
    floors++;
    quiet += all.filter(r => r.t === 'calm').length;
    shops += all.some(r => r.t === 'shop');
    assert.ok(all.filter(r => r.t === 'calm').length >= 4, 'quiet rooms');
    for (const r of all) if (r.t === 'fight') for (const [dx, dy] of [[1, 0], [0, 1]]) if (at(r.x + dx, r.y + dy)?.t === 'fight') doors++;
  }
  t.diagnostic('quiet rooms per floor ' + (quiet / floors).toFixed(1) + ', divers next door per floor ' + (doors / floors).toFixed(2) + ', floors with a hermit ' + Math.round(100 * shops / floors) + '%');
  assert.ok(doors / floors < 0.05);
});

test('One song per floor: the base, one more sound per beaten diver, the same in the fight, all of it for the guardian', () => {
  const { g, run } = dive(100), R = run(), id = g.song().id;
  const win = () => { for (let i = 0; i < 200 && R.foe; i++) { R.light = 5; R.foe.hp = Math.min(R.foe.hp, 1); say(g, true, 1500); } g.advance(6000); };
  assert.equal(g.song().n, 1);
  for (let n = 1; n <= 5; n++) {
    enterFight(g, R, false, true);
    assert.deepEqual({ ...g.song() }, { id, n });       // in the fight: as on the map
    win();
    assert.equal(g.state().mode, 'map');
    assert.deepEqual({ ...g.song() }, { id, n: n + 1 });   // the new sound
  }
  enterFight(g, R, true);
  assert.deepEqual({ ...g.song() }, { id, n: 6 });
  win();
  R.descend = { got: 0 };
  g.Lumen._dive();
  g.advance(4000);
  assert.equal(R.floor, 2);
  assert.notEqual(g.song().id, id);
  assert.equal(g.song().n, 1);
});

test('The guardian gets the whole song even when divers were left out', () => {
  const { g, run } = dive();
  enterFight(g, run(), true);
  assert.equal(g.song().n, 6);
});

test('Every card right in one dive wins; a hint or a miss does not count', () => {
  const { g, run, ids } = dive(12), R = run();
  let foe = enterFight(g, R), asked = [], first = true;
  for (let i = 0; i < 60 && run(); i++) {
    if (!R.foe) { g.advance(6000); if (!run()) break; foe = enterFight(g, R); }
    R.light = 5; R.foe.hp = R.foe.max = 500;
    const { Q } = g.state();
    if (Q.phase !== 'ask') break;
    asked.push(Q.c.id);
    if (first) { say(g, false, 1500); first = false; assert.ok(!R.done[asked[0]], 'a miss is not done'); continue; }
    say(g, true, 1500);
  }
  assert.equal(run(), null);
  assert.equal(g.C.lumen.log.won, true);
  assert.equal(g.C.lumen.log.cards.done, ids.length);
  assert.equal(g.C.lumen.wins, 1);
  assert.ok(asked.length <= ids.length + 4, 'no detours: ' + asked.length);
});

// Balance: whole dives with the real fights. Five divers with their parties and the guardian per floor.
if (process.env.LUMEN_BALANCE) test('How far players come', t => {
  for (const [name, acc, slow] of [['70%', .7, .12], ['80%', .8, .08], ['87%', .87, .06], ['93%', .93, .04], ['98%', .98, .02]]) {
    const floors = [], per = [];
    let wins = 0;
    for (let k = 0; k < 24; k++) {
      const { g, run } = dive(+process.env.LUMEN_BALANCE > 1 ? +process.env.LUMEN_BALANCE : 120);
      let q = 0, s = 7919 * (k + 1);
      const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
      for (let i = 0; i < k; i++) g.Lumen._next({ answers: [], studied: {} });
      let R = run(), last = 1;
      while (run() && R.floor < 25) {
        for (let n = 0; n < 6 && run(); n++) {
          const boss = n === 5;
          if (!rooms(R, boss ? 'boss' : 'fight').length) continue;
          enterFight(g, R, boss, true && !boss);
          for (let i = 0; i < 120 && run() && g.state().mode === 'fight'; i++) { q++; say(g, rnd() < acc, rnd() < slow ? 60000 : 3000 + rnd() * 5000); if (!R.foe) break; }
          g.advance(6000);
        }
        if (!run()) break;
        last = R.floor;
        R.descend = { got: 0 };
        g.Lumen._dive();
        g.advance(4000);
        if (R.floor === last) break;
      }
      floors.push(R.floor);
      if (g.C.lumen.log?.won) wins++;
      per.push(q);
    }
    floors.sort((a, b) => a - b);
    per.sort((a, b) => a - b);
    t.diagnostic(name + ' right: floors ' + floors.join(' ') + '  median ' + floors[12] + '  questions ' + per[12] + '  wins ' + wins + ' of 24');
  }
});
