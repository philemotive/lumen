'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const B = require('../static/js/64-lumen-encounter.js');

test('the intro says what kind of fight it is, then sends out the partner', () => {
  assert.deepEqual(B.intro({ name: 'Wild Jellit', wild: 'Jellit', partner: 'Raylet' }), ['A wild Jellit appeared!', 'Go, Raylet!']);
  assert.deepEqual(B.intro({ name: 'Tide Warden', boss: true }), ['Guardian Tide Warden blocks the way!']);
  assert.deepEqual(B.intro({ name: 'The Abyssal Eye', boss: true, partner: 'Eelbit' }), ['Guardian Abyssal Eye blocks the way!', 'Go, Eelbit!']);
  assert.deepEqual(B.intro({ name: 'Swift modal ray' }), ['Swift modal ray attacks from the dark!']);
  assert.deepEqual(B.intro({ name: 'Kindred modal ray', pack: { n: 1 }, note: 'Tell them apart!' }),
    ['Kindred modal ray attacks from the dark!', 'Tell them apart!']);
  assert.deepEqual(B.intro({ name: 'Kindred modal ray', pack: { n: 2 } }), ['Kindred modal ray swims in from the shoal!']);
  // a wild fight wins over every other kind
  assert.equal(B.intro({ name: 'x', wild: 'Pingfry', boss: true })[0], 'A wild Pingfry appeared!');
});

test('intro lines type one after another; a guardian waits for its VS, reduced motion does not type', () => {
  const lines = ['A wild Jellit appeared!', 'Go, Raylet!'];
  const t = B.timing(lines);
  assert.equal(t.at[0], 0);
  assert.ok(t.at[1] > lines[0].length * B.CHAR_MS, 'the second line waits until the first is typed');
  assert.ok(t.end > t.at[1] + lines[1].length * B.CHAR_MS);
  const vs = B.timing(lines, { vs: true });
  assert.equal(vs.at[0], B.VS_MS);
  assert.equal(vs.end - t.end, B.VS_MS);
  const still = B.timing(lines, { reduced: true });
  assert.ok(still.end < t.end);
  assert.ok(t.end < 4000, 'the intro stays short');
});

test('health bars go green, yellow, red', () => {
  assert.equal(B.tone(1), 'high');
  assert.equal(B.tone(0.51), 'high');
  assert.equal(B.tone(0.5), 'mid');
  assert.equal(B.tone(0.21), 'mid');
  assert.equal(B.tone(0.2), 'low');
  assert.equal(B.tone(0), 'low');
});

test('the net: one beat per wobble, then Gotcha or it breaks free', () => {
  assert.equal(B.netEnd('Jellit', true, 3), 'Gotcha! Jellit was caught!');
  assert.equal(B.netEnd('Jellit', false, 0), 'Oh no! It broke free!');
  for (const w of [1, 2, 5]) assert.match(B.netEnd('Jellit', false, w), /It broke free!$/);
  const three = B.netTimes(3), none = B.netTimes(0);
  assert.equal(three.beats.length, 3);
  assert.equal(none.beats.length, 0);
  assert.ok(three.shut < three.wob && three.beats[0] === three.wob);
  assert.ok(three.beats.every((t, i) => i === 0 || t - three.beats[i - 1] === B.NET.wobble));
  assert.ok(three.end > three.beats[2] && none.end > none.wob);
});

// A dive without a screen: the intro and the message box need a page, so keys and the
// question clock must behave exactly as before.
function fixture(seed = 7) {
  const noop = () => {}, timers = [];
  let time = Date.UTC(2026, 8, 1, 12);
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const hero = {};
  const ctx = vm.createContext({
    window: {}, document: { addEventListener: noop, body: { append: noop } },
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js',
    'js/64-lumen-bestiary.js', 'js/64-lumen-wild.js', 'js/64-lumen-encounter.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext('buildDecks(); ({ Lumen, LumenWild, C: gmState(), gmNextNew })', ctx);
  const press = (key, mods) => game.Lumen.key({ key, preventDefault: noop, ...mods });
  const type = s => { for (const ch of s) press(ch); };
  const advance = ms => {
    const end = time + ms;
    while (timers.length) {
      timers.sort((a, b) => a.at - b.at);
      if (timers[0].at > end) break;
      const t = timers.shift();
      time = t.at;
      t.fn();
    }
    time = end;
  };
  const state = game.Lumen._state;
  function dive(floor = 2) {
    const { C } = game, ids = Array.from(game.gmNextNew(6), c => c.id);
    C.intro = ids;
    C.lumen = { taught: Object.fromEntries(ids.map(id => [id, 1])), seen: {}, gear: [], run: {
      floor, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0, sonar: 0, nets: 3,
      map: { rooms: { '4,3': { x: 4, y: 3, t: 'start', v: true, d: true }, '5,3': { x: 5, y: 3, t: 'kelp', v: true, d: false } }, cur: '4,3', at: '4,3', pinged: [] },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0, learned: [] },
    } };
    press('Enter');
    return C.lumen.run;
  }
  return { ...game, press, type, advance, state, dive };
}

test('without a page there is no intro: the first key of a fresh fight is part of the answer', () => {
  const g = fixture();
  const R = g.dive(2);
  g.Lumen._fight('5,3', false, null, null, true);
  assert.equal(g.state().mode, 'fight');
  assert.ok(R.foe.wild, 'a wild creature');
  const { Q } = g.state();
  assert.equal(Q.phase, 'ask');
  g.type(Q.text.slice(0, 1));
  assert.equal(g.state().Q.typed, Q.text.slice(0, 1), 'the key was typed, not swallowed by an intro');
});

test('a net still resolves on its old clock without a page, and the catch joins the crew', () => {
  const g = fixture(3);
  const R = g.dive(2);
  let tries = 0;
  while (tries++ < 6) {
    g.Lumen._fight('5,3', false, null, null, true);
    R.foe.hp = 1;
    g.press('ArrowUp');
    g.type(g.state().Q.text);
    g.press('Enter');
    assert.equal(g.state().Q.phase, 'done');
    g.advance(4000);
    if (g.C.lumen.crew.mons.length) break;
    // torn: finish this creature off by fleeing so the next try starts fresh
    if (g.state().mode === 'fight') g.press('ArrowRight');
  }
  assert.equal(g.C.lumen.crew.mons.length, 1, 'caught after ' + tries + ' nets');
  assert.equal(g.state().mode, 'map');
  assert.equal(R.foe, null);
});

test('moves are named by position, never by the card', () => {
  const m = B.moveSet(0, ['git add', 'files', 'files', 'pipes']);
  assert.deepEqual(m.map(x => x.cat), ['files', 'git add', 'pipes']);
  assert.deepEqual(m.map(x => x.name), B.MOVES[0].slice(0, 3));
  assert.equal(B.moveSet(2, ['a', 'b', 'c', 'd', 'e']).length, 4);
  assert.deepEqual(B.moveSet(1, []), []);
  for (const n of B.MOVES.flat()) assert.ok(!/[`$|<>]/.test(n), n);
});

test('type effectiveness text follows who beats whom', () => {
  const BEATS = { 0: 2, 2: 1 };
  const beats = (a, b) => BEATS[a] === b;
  assert.equal(B.effectiveness(0, 2, beats), 'super');
  assert.equal(B.effectiveness(2, 0, beats), 'weak');
  assert.equal(B.effectiveness(0, 1, beats), null);
  assert.equal(B.effectiveness(null, 1, beats), null);
  assert.equal(B.EFFECT.super, "It's super effective!");
  assert.equal(B.EFFECT.weak, "It's not very effective...");
});

test('a critical hit is a fast clean unaided recall, well under the surge limit', () => {
  const limit = 1200 + 150 * 6;
  assert.equal(B.isCrit({ ms: limit * 0.5, len: 6 }), true);
  assert.equal(B.isCrit({ ms: limit * 0.9, len: 6 }), false);
  assert.equal(B.isCrit({ ms: 100, len: 6, helped: true }), false);
  assert.equal(B.isCrit({ ms: 100, len: 6, cue: true }), false);
  assert.equal(B.critDamage(5), 8);
  assert.equal(B.critDamage(2), 3);
});

test('faint, exp and foe move lines', () => {
  assert.equal(B.faintLine('Jellit', true), 'Wild Jellit fainted!');
  assert.equal(B.faintLine('Wild Jellit', true), 'Wild Jellit fainted!');
  assert.equal(B.faintLine('Shell jelly', false), 'Shell jelly fainted!');
  assert.deepEqual(B.expLines({ name: 'Panequid', got: 12, from: 7, to: 8, levels: 1 }), ['Panequid gained 12 EXP!', 'Panequid grew to Lv 8!']);
  assert.deepEqual(B.expLines({ name: 'Panequid', got: 3, levels: 0 }), ['Panequid gained 3 EXP!']);
  assert.equal(B.useLine('Shell jelly', B.foeMove(0, 0)), 'Shell jelly used Pipe Sting!');
  for (let sp = 0; sp < 6; sp++) for (let n = 0; n < 5; n++) assert.ok(B.foeMove(sp, n));
  assert.equal(B.ticker(10, 4, 0.5), 7);
  assert.equal(B.ticker(10, 4, 2), 4);
});

test('A rival battle opens like a trainer battle and sends out each creature', () => {
  const first = B.intro({ name: 'Hollow Angler', pack: { n: 1 }, partner: 'Modray', note: '"Hi"', rival: 'Diver Mara' });
  assert.deepEqual(first, ['Diver Mara wants to fight!', '"Hi"', 'Diver Mara sends out Hollow Angler!', 'Go, Modray!']);
  const next = B.intro({ name: 'Ash Lantern', pack: { n: 2 }, rival: 'Diver Mara' });
  assert.deepEqual(next, ['Diver Mara sends out Ash Lantern!']);
});
