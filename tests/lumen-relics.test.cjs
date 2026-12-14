'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Same fixture as lumen.test.cjs, with 64-lumen-relics.js loaded (or left out to prove the hooks are safe).
function fixture(hero = {}, seed = 7, withRelics = true) {
  const noop = () => {}, timers = [];
  let time = Date.UTC(2026, 8, 1, 12);
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', ...(withRelics ? ['js/64-lumen-relics.js'] : []), 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenRelics: typeof LumenRelics === 'undefined' ? null : LumenRelics, LumenTraining, LumenCoach, gmDiveCard, C: gmState(), gmCard, gmDayRec, gmDayMax, gmCardFix, gmReady, gmNextNew, gmOpenCards,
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


// One correct answer with these adaptations. Time stands still in the fixture, so every clean answer is a surge.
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
const extra = (relics, setup, sure) => strike(relics, setup, sure).dmg - strike([], setup, sure).dmg;
// call a hook straight on a resumed run
function hooked(relics, setup = () => {}) {
  const g = fixture(), id = g.gmNextNew(1)[0].id, run = g.resume([id]);
  run.relics.push(...relics);
  setup(run);
  return { g, run, R: g.LumenRelics, foe: run.foe };
}

test('New adaptations join the game with tags, and every old one keeps its definition', () => {
  const g = fixture(), R = g.LumenRelics;
  assert.ok(Object.keys(R.NEW).length >= 12 && Object.keys(R.NEW).length <= 16);
  const legend = Object.values(R.NEW).filter(d => d[3] === 'legendary');
  assert.ok(legend.length >= 2 && legend.length <= 3);
  for (const d of legend) assert.match(d[2], /Drawback/);
  for (const [k, d] of Object.entries(R.NEW)) {
    assert.ok(d[4].length, k);
    for (const t of d[4]) assert.ok(R.TAGS[t], k + ' ' + t);
  }
  // every tag can reach a set bonus
  for (const t of Object.keys(R.TAGS)) {
    const n = Object.values(R.NEW).filter(d => d[4].includes(t)).length + Object.values(R.OLD).filter(x => x.includes(t)).length;
    assert.ok(n >= 2, t);
  }
});

test('Pulse coral, Squid jet, Riptide fin, Nautilus dice and Kraken heart add their damage on a real strike', () => {
  assert.equal(extra(['pulse'], run => { run.combo = 4; }), 1);
  assert.equal(extra(['pulse'], run => { run.combo = 0; }), 0);
  assert.equal(extra(['jet']), 2);
  assert.equal(extra(['riptide'], run => { run.rx = { lastSurge: true }; }), 3);
  assert.equal(extra(['riptide']), 0);
  assert.equal(extra(['dice'], () => {}, true), 2);
  assert.equal(extra(['dice']), 0);
  assert.equal(extra(['kraken'], run => { run.combo = 5; }), 3);
});

test('Chain siphonophore heals and pays on every fifth strike, the cowrie pays on a won bet', () => {
  const a = strike(['chain'], run => { run.combo = 4; run.light = 8; });
  const b = strike([], run => { run.combo = 4; run.light = 8; });
  assert.equal(a.run.light - b.run.light, 1);
  assert.equal(a.run.pearls - b.run.pearls, 1);
  const c = strike(['cowrie'], () => {}, true), d = strike([], () => {}, true);
  assert.equal(c.run.pearls - d.run.pearls, 1);
  assert.ok(c.g.LumenRelics.log.some(x => x.k === 'cowrie'));
});

test('Specialist fin hits its attuned subject, Polyglot wrasse the first answer of each subject', () => {
  const { R, foe, run } = hooked(['fin', 'poly'], run => { run.rx = { attune: 'linux' }; });
  const base = { foe, helped: false, sure: false, surge: false, dmg: 3 };
  // both carry the Specialist tag: the set bonus adds +1 to each
  assert.equal(R.strike({ ...base, c: { deck: 'linux' } }), 6);
  assert.equal(R.strike({ ...base, c: { deck: 'linux' } }), 3);
  assert.equal(R.strike({ ...base, c: { deck: 'git' } }), 3);
  assert.ok(R.log.some(x => x.k === 'fin' && /Linux \+3/.test(x.label)));
  const solo = hooked(['fin'], run => { run.rx = { attune: 'linux' }; });
  assert.equal(solo.R.strike({ ...base, foe: solo.foe, c: { deck: 'linux' } }), 2);
  // found during a dive: attuned to a subject at once
  const g = fixture(), run2 = g.resume([g.gmNextNew(1)[0].id]);
  g.LumenRelics.gain('fin');
  assert.ok(['linux', 'nvim', 'tmux', 'net', 'git', 'c'].includes(run2.rx.attune));
});

test('Lantern build: Glow wick, Lamp eel and the Abyssal codex', () => {
  const { R, foe, run } = hooked(['wick', 'lesson']);
  const s = (helped) => R.strike({ foe, c: { deck: 'git' }, helped, sure: false, surge: false, dmg: 2 });
  // wick +2 alone; two lantern relics open the lantern set bonus (+2 on hinted strikes)
  assert.equal(s(true), 4);
  assert.equal(s(false), 3);
  assert.equal(s(false), 0);
  const x = hooked(['codex']);
  assert.equal(x.R.strike({ foe: x.foe, c: { deck: 'git' }, helped: true, dmg: 2 }), 1);
  const swim = { charge: 3, chargeMax: 3 };
  x.R.start(swim);
  assert.equal(swim.charge, 2);
  assert.equal(swim.chargeMax, 2);
});

test('Legendary drawbacks: Glass Cannon costs max light, Kraken heart and the hoard bite harder', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  const max = run.max;
  run.relics.push('glass');
  g.LumenRelics.gain('glass');
  assert.equal(run.max, max - 3);
  assert.equal(g.LumenRelics.strike({ foe: run.foe, c: {}, helped: false, dmg: 10 }), 0, 'the +3 is a stat now');
  const h = hooked(['kraken', 'hoard'], run => { run.pearls = 20; });
  assert.equal(h.R.bite({ foe: h.foe, sure: false, bite: 1 }), 3);
  assert.equal(h.R.strike({ foe: h.foe, c: {}, helped: true, dmg: 2 }), 2);
  const e = hooked(['hedge']);
  assert.equal(e.R.bite({ foe: e.foe, sure: true, bite: 2 }), -1);
  assert.equal(e.R.bite({ foe: e.foe, sure: true, bite: 1 }), 0, 'never below one light');
});

test('A real miss with the Kraken heart bites two harder', () => {
  const miss = relics => {
    const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
    run.relics.push(...relics);
    run.light = 12;
    g.type('zzzz');
    g.press('Enter');
    return run.light;
  };
  assert.equal(miss([]) - miss(['kraken']), 2);
});

test('Set bonus: two of a tag add the bonus, three double it, and the bonus fires a label', () => {
  const combo = relics => extra(relics, run => { run.combo = 4; }) - extra(relics.filter(k => k !== 'organ' && k !== 'pulse' && k !== 'chain'), run => { run.combo = 4; });
  // organ (+1) and pulse (+1) alone: +2; together the combo set adds +1
  assert.equal(combo(['organ', 'pulse']), 3);
  // chain heals instead of hitting: the third combo piece doubles the set bonus to +2
  assert.equal(combo(['organ', 'pulse', 'chain']), 4);
  const h = hooked(['organ', 'pulse']);
  assert.equal(h.R.setLevel('combo'), 1);
  assert.equal(h.R.sets().map(x => x[0]).join(), 'combo');
  // guard: the first bite in each room takes 1 less
  const gd = hooked(['scales', 'shell']);
  assert.equal(gd.R.bite({ foe: gd.foe, sure: false, bite: 3 }), -1);
  assert.equal(gd.R.bite({ foe: gd.foe, sure: false, bite: 3 }), 0);
  // pearls: +2 for every room
  const p = hooked(['diver', 'cowrie']);
  const before = p.run.pearls;
  p.R.clear({ foe: p.foe });
  assert.equal(p.run.pearls - before, 2);
  assert.ok(p.R.log.some(x => /set bonus/.test(x.label)));
  // synergy shown before you pick
  const s = h.R.synergy('fang');
  assert.equal(s[0].tag, 'combo');
  assert.equal(s[0].level, 2);
  assert.equal(s[0].opens, true);
  assert.equal(s[0].with.length, 2);
});

test('After a guardian: three different choices, sharing a tag with your build, rerolls for pearls', () => {
  const h = hooked(['organ', 'pulse']);
  for (let i = 0; i < 20; i++) {
    const o = h.R.offer();
    assert.equal(o.length, 3);
    assert.equal(new Set(o).size, 3);
    assert.ok(o.some(k => (h.R.NEW[k]?.[4] || h.R.OLD[k] || []).includes('combo')), o.join());
  }
  h.run.descend = { got: 9, opts: ['jet', 'dice', 'wick'] };
  h.run.pearls = 12;
  const cost = h.R.rerollCost(h.run);
  assert.equal(h.R.reroll(), true);
  assert.equal(h.run.pearls, 12 - cost);
  assert.equal(h.run.descend.rerolls, 1);
  assert.equal(h.run.descend.opts.length, 3);
  assert.ok(h.R.rerollCost(h.run) > cost);
  h.run.pearls = 0;
  assert.equal(h.R.reroll(), false);
  assert.equal(h.run.descend.rerolls, 1);
});

test('Save and resume keep the build; unknown adaptations from old saves are ignored', () => {
  const g = fixture(), run = g.resume([g.gmNextNew(1)[0].id]);
  run.relics.push('jet', 'retired-relic');
  run.rx = { attune: 'git', lastSurge: false };
  const r2 = g.reload();
  const again = r2.C.lumen.run;
  assert.deepEqual(again.relics, ['jet', 'retired-relic']);
  assert.equal(again.rx.attune, 'git');
  r2.press('Enter');
  const { Q } = r2.state();
  r2.type(Q.text);
  r2.press('Enter');
  assert.equal(Q.phase, 'done');
  r2.advance(1500);
  assert.equal(r2.LumenRelics.setLevel('surge'), 0);
  assert.ok(r2.LumenRelics.offer().every(k => k !== 'retired-relic'));
});

test('Without the relic module the game still plays, with new relic ids in the save', () => {
  const g = fixture({}, 7, false);
  assert.equal(g.LumenRelics, null);
  const run = g.resume([g.gmNextNew(1)[0].id]);
  run.relics.push('jet', 'kraken');
  const { Q } = g.state();
  g.type(Q.text);
  g.press('Enter');
  assert.equal(Q.phase, 'done');
  g.advance(1500);
  g.type('zzzz');
  g.press('Enter');
  assert.ok(run.light > 0);
});
