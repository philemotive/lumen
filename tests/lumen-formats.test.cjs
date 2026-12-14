'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The real decks and combat, with the formats module, isolated from the user's save.
function fixture(hero = {}, seed = 11) {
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
    'js/64-lumen-tactics.js', 'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js',
    'js/64-lumen-formats.js', 'js/65-lumen.js']) {
    const filename = path.join(__dirname, '..', 'static', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
  }
  const game = vm.runInContext(`
    buildDecks();
    ({ Lumen, LumenFormats, C: gmState(), gmCard, gmDiveCard, gmMem,
      txt: c => relayKeys(c).replace(/<C-(.)>/g, 'C-$1 ').replace(/<Space>/g, 'Space').replace(/<Esc>/g, 'Esc').trim(),
      cards: GM_DECKS.flatMap(gmPath).map(gmDiveCard) })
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
  // a fight on a card answered before, not due: every format is open to it
  function resume(id, q = { id, phase: 'ask' }, foe = {}) {
    const { C } = game;
    C.intro = [id];
    (C.mem ||= {})[id] = { s: 30, t: time - 86400000, n: 3, l: 0 };
    C.lumen = { taught: { [id]: 1 }, run: {
      floor: 1, relics: [], picks: 0, combo: 0, best: 0, light: 12, max: 12, pearls: 0, cleared: 0,
      map: { rooms: { a: { t: 'fight' } }, cur: 'a', at: 'a' },
      foe: { q, key: 'a', traits: [], hp: 10000, max: 10000, dmg: 1, charge: 4, chargeMax: 4, cleanN: 0, ...foe },
      stats: { cards: 0, clean: 0, helped: 0, missed: 0, surge: 0, miss: [], kills: 0, rooms: 0 },
    } };
    press('Enter');
    return state().run;
  }
  return { ...game, press, type, advance, state, resume, time: () => time };
}

const g = fixture();
const F = g.LumenFormats;
const answers = new Set(g.cards.flatMap(c => [c.keys, ...(c.altKeys || [])].map(k => g.txt({ ...c, keys: k }).trim().replace(/\s+/g, ' '))));
const rng = (seed => () => (seed = (Math.imul(seed, 48271) + 7) >>> 0) / 2 ** 32)(3);

test('Every card generates a valid question in each format it is eligible for', () => {
  const counts = { fix: 0, gap: 0, out: 0 };
  for (const c of g.cards) {
    const text = g.txt(c);
    for (const kind of F.eligible(c)) {
      counts[kind]++;
      for (let i = 0; i < 3; i++) {
        const f = F.make(kind, c, rng);
        assert.ok(f && f.k === kind && f.id === c.id, kind + ' ' + c.id);
        if (kind === 'fix') {
          assert.ok(f.line.trim() && f.line !== text, c.id);
          assert.ok(!answers.has(f.line.replace(/\s+/g, ' ')), 'broken line is an answer: ' + f.line);
          assert.ok(!F.isAnswer(f.line), 'broken line is accepted: ' + f.line);
          assert.ok(!g.Lumen.correct?.(c, f.line));
        }
        if (kind === 'gap') {
          assert.equal(f.show.split('___').length, 2, f.show);
          const hidden = F.tokens(text)[f.i];
          assert.ok(hidden && hidden.trim().length, 'blank is empty: ' + c.id);
          assert.ok(!answers.has(f.show) && !f.show.includes(text) && f.show !== text, 'gap leaks: ' + f.show);
          assert.ok(!f.show.split(' ').some(t => t === hidden && F.tokens(text).filter(x => x === hidden).length < 2), f.show);
        }
        if (kind === 'out') {
          const shown = [f.m, f.b, f.a].filter(Boolean).join('\n');
          assert.ok(shown.trim(), c.id);
          const esc = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (f.m) assert.ok(!new RegExp('(^|\\W)' + esc + '(?=\\W|$)').test(f.m), 'output leaks: ' + c.id);
        }
      }
    }
  }
  // every format has real reach across the decks
  assert.ok(counts.fix > 250 && counts.gap > 250 && counts.out > 200, JSON.stringify(counts));
});

test('A fix it question renders as a broken line, keeps its format on resume and grades the real answer', () => {
  const g = fixture();
  const c = g.cards.find(x => x.id && F.eligible(x).includes('fix') && x.deck === 'git');
  const f = F.make('fix', c, rng);
  const run = g.resume(c.id, { id: c.id, phase: 'ask', shown: g.time(), f });
  const { Q } = g.state();
  assert.equal(Q.fmt.k, 'fix');
  assert.equal(Q.fmt.line, f.line);
  assert.equal(Q.ask, null);
  assert.deepEqual(run.foe.q.f, f);
  // typing the broken line is a miss
  g.type(f.line);
  g.press('Enter');
  assert.equal(Q.phase, 'wrong');
  assert.equal(run.stats.missed, 1);
});

test('A fill the gap answer is graded on the full answer and hits one less, without a bet', () => {
  const g = fixture();
  const c = g.cards.find(x => F.eligible(x).includes('gap') && x.deck === 'linux');
  const f = F.make('gap', c, rng);
  const run = g.resume(c.id, { id: c.id, phase: 'ask', shown: g.time(), f });
  const { Q } = g.state();
  assert.equal(Q.fmt.k, 'gap');
  assert.ok(F.cue(Q));
  g.type(Q.text);
  g.press('Enter', { shiftKey: true });
  assert.equal(Q.phase, 'done');
  assert.equal(Q.sure, false);
  assert.equal(run.stats.clean, 1);
  assert.ok(run.foe.strike.dmg >= 1 && run.foe.strike.dmg <= 3, String(run.foe.strike.dmg));
});

test('Output to command shows no part of the answer and counts as a recall', () => {
  const g = fixture();
  const c = g.cards.find(x => F.eligible(x).includes('out') && x.deck === 'nvim');
  const f = F.make('out', c);
  assert.ok(f.b && f.a);
  const run = g.resume(c.id, { id: c.id, phase: 'ask', shown: g.time(), f });
  const { Q } = g.state();
  assert.equal(Q.fmt.k, 'out');
  assert.ok(!F.cue(Q));
  assert.ok(Q.clues[0].toLowerCase().startsWith(c.desc.slice(0, 10).toLowerCase()));
  g.type(Q.text);
  g.press('Enter');
  assert.equal(Q.phase, 'done');
  assert.equal(run.stats.clean, 1);
});

test('A speed round chains damage on clean answers in time and breaks when too slow', () => {
  const g = fixture();
  const c = g.cards.find(x => x.deck === 'linux' && g.txt(x).length > 3);
  const ms = 3000 + 200 * g.txt(c).length;
  const run = g.resume(c.id, { id: c.id, phase: 'ask', shown: g.time(), f: { k: 'speed', id: c.id, n: 1, ms } }, { speed: { left: 3, chain: 0 }, pack: { n: 1, total: 2 } });
  const { Q } = g.state();
  assert.equal(Q.fmt.k, 'speed');
  const r1 = F.resolve(Q, run.foe, true, 500);
  assert.equal(r1.bonus, 1);
  assert.equal(run.foe.speed.left, 2);
  const r2 = F.resolve({ ...Q, fmt: { ...Q.fmt, n: 2 } }, run.foe, true, 500);
  assert.equal(r2.bonus, 2);
  const r3 = F.resolve({ ...Q, fmt: { ...Q.fmt, n: 3 } }, run.foe, true, ms + 1);
  assert.equal(r3.bonus, 0);
  assert.equal(run.foe.speed, null);
});

test('Fresh questions on known cards get formats, never the same one twice in a row', () => {
  const g = fixture();
  const c = g.cards.find(x => F.eligible(x).length === 3);
  const run = g.resume(c.id, { id: c.id, fresh: true });
  const Q = g.state().Q, seen = [];
  for (let i = 0; i < 80; i++) {
    run.foe.speedDone = true;
    g.LumenFormats.attach(Object.assign(Q, { fmt: undefined, phase: 'ask', practice: true, due: false }), { foe: run.foe, R: run, fresh: true, saved: null });
    seen.push(run.fmtLast);
    assert.equal(Q.fmt?.k || 'plain', run.fmtLast);
  }
  for (let i = 1; i < seen.length; i++) if (seen[i] !== 'plain') assert.notEqual(seen[i], seen[i - 1]);
  for (const k of ['fix', 'gap', 'out', 'plain']) assert.ok(seen.includes(k), k + ' ' + seen.join(','));
});

test('Cue formats never appear on a due card, and a resumed cue on a due card grades as guided', () => {
  const g = fixture();
  const c = g.cards.find(x => F.eligible(x).includes('gap') && x.deck === 'git');
  const run = g.resume(c.id, { id: c.id, fresh: true });
  const Q = g.state().Q;
  for (let i = 0; i < 40; i++) {
    run.fmtLast = 'plain';
    g.LumenFormats.attach(Object.assign(Q, { fmt: undefined, phase: 'ask', practice: false, due: true }), { foe: run.foe, R: run, fresh: true, saved: null });
    assert.ok(!g.LumenFormats.cue(Q), Q.fmt?.k);
  }
  // a cue question saved yesterday, resumed now that the card is due: graded as guided, schedule untouched
  const g2 = fixture(), f = g2.LumenFormats.make('gap', c, rng);
  const run2 = g2.resume(c.id, { id: c.id, phase: 'ask', shown: g2.time(), f });
  g2.C.mem[c.id].t = g2.time() - 400 * 86400000;
  const before = JSON.stringify(g2.C.mem[c.id]);
  g2.type(g2.state().Q.text);
  g2.press('Enter');
  assert.equal(g2.state().Q.phase, 'done');
  assert.equal(run2.stats.clean, 1);
  assert.ok(JSON.stringify(g2.C.mem[c.id]) === before || g2.C.mem[c.id].s <= 30, 'a cue never raises stability');
});
