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
  return { ...game, press, type, advance, state, resume, answer, reload: () => fixture(JSON.parse(JSON.stringify(hero))) };
}

test('A perfect six-card start graduates all subjects and checks them again after a real interval', () => {
  const g = fixture(), ids = Array.from(g.gmNextNew(6), c => c.id);
  const run = g.resume(ids, false);
  for (let room = 0; room < 10; room++) {
    run.foe.answers = [];
    run.foe.studied = {};
    for (let turn = 0; turn < 12 && run.foe.answers.length < 6; turn++) g.answer();
    assert.equal(new Set(run.foe.answers).size, 6);
  }
  assert.equal(run.stats.taught.length, 6);
  assert.equal(run.stats.clean, 60);
  assert.equal(g.gmDayRec().q, 18);
  assert.equal(g.gmDayRec().grad, 6);
  assert.equal(g.C.lumen.week.due, 12);
  assert.equal(g.gmNewRoom(), 6);
  for (const id of ids) {
    assert.equal(g.C.mem[id].sp, 0);
    assert.ok(!g.gmCardFix(g.gmCard(id)));
  }
  g.advance(2 * 86400000);
  for (const id of ids) assert.ok(g.gmReady(g.gmCard(id)) >= 1);
  for (let i = 0; i < 12; i++) g.answer();
  assert.equal(g.gmDayRec().saved, 6);
  for (const id of ids) assert.ok(g.gmCardFix(g.gmCard(id)), id);
});

test('All shipped questions can be unlocked in curriculum order and answered in Lumen', () => {
  const g = fixture(), { C } = g;
  assert.ok(g.cards.length >= 648);
  for (const deck of g.decks) {
    let offered;
    while ((offered = g.gmOpenCards(deck)).length) {
      for (const c of offered) {
        C.intro.push(c.id);
        C.cards[c.id] = [2, 1, 3, 3];
      }
    }
  }
  assert.equal(C.intro.length, g.cards.length);
  C.cards = {};
  C.mem = {};
  const ids = g.cards.map(c => c.id);
  g.resume([ids[0]]);
  C.lumen.taught = Object.fromEntries(ids.map(id => [id, 1]));
  for (const [i, c] of g.cards.entries()) {
    const q = g.state().Q;
    assert.equal(q?.c.id, c.id);
    assert.equal(q.phase, 'ask');
    const notes = Object.values(q.notes || {}).filter(Boolean).map(s => s.toLowerCase());
    assert.ok(!q.clues.some(s => notes.includes(s.toLowerCase())), c.id);
    g.type(q.text);
    g.press('Enter');
    assert.equal(q.phase, 'done', c.id);
    C.intro = [ids[i + 1] || ids[0]];
    g.advance(1200);
  }
});

test('A known card is asked in other words, never the same wording twice in a row', () => {
  const g = fixture(), id = g.gmNextNew(6)[0].id;
  g.resume([id]);
  const card = g.gmDiveCard(g.gmCard(id)), asks = g.Lumen.asksOf(card);
  assert.ok(asks.length >= 4, id);
  const shown = [];
  for (let i = 0; i < 16; i++) {
    const { Q } = g.state();
    assert.equal(Q.c.id, id);
    shown.push(Q.v);
    if (Q.v) assert.equal(Q.ask, asks[Q.v - 1]);
    g.answer();
  }
  assert.equal(shown[0], 0, 'the first recall uses the card task');
  for (let i = 1; i < shown.length; i++) assert.notEqual(shown[i], shown[i - 1]);
  assert.ok(new Set(shown).size >= 4, shown.join());
});

test('Starting the time tracker preserves the daily schedule and streak totals', () => {
  const g = fixture(), day = g.gmDayRec();
  Object.assign(day, { q: 18, ok: 18, grad: 6, newN: 6 });
  const before = { ...day };
  g.gmTimeRec();
  assert.deepEqual({ ...g.gmDayRec() }, before);
  assert.equal(g.gmNewRoom(), 0);
});

test('A graduate after a miss waits for its delayed check even in a small deck', () => {
  const g = fixture(), id = 'l:pwd';
  g.resume([id]);
  g.type('ls');
  g.press('Enter');
  g.press('Enter');
  g.answer();
  for (let i = 0; i < 50 && !g.gmDayRec().grad; i++) g.answer();
  assert.equal(g.gmDayRec().grad, 1);
  const card = g.gmCard(id);
  assert.equal(g.C.mem[id].s, 0.8);
  const last = g.C.lastQ[id];
  for (let i = 0; i < 20; i++) g.answer();
  assert.equal(g.C.lastQ[id], last);
  assert.ok(g.gmReady(card) < 1);
  g.advance(86400000);
  assert.ok(g.gmReady(card) >= 1);
  g.answer();
  assert.equal(g.C.mem[id].sp, 1);
  assert.equal(g.gmDayRec().saved, 1);
});

test('A scheduled question wins over a shoal theme after subject coverage', () => {
  const g = fixture(), ids = g.cards.filter(c => c.deck === 'linux').slice(0, 3).map(c => c.id);
  ids.push('n:i');
  const run = g.resume(ids);
  run.foe.kin = ['linux', null];
  run.foe.answers = ['linux', 'nvim'];
  for (const id of ids.slice(1, 3)) {
    g.C.mem[id] = { s: 7, t: Date.UTC(2026, 8, 1, 12), n: 5, l: 0 };
  }
  g.C.mem['n:i'] = { s: 2, t: Date.UTC(2026, 7, 28), n: 5, l: 0 };
  g.answer();
  assert.equal(run.foe.choice.brace.id, 'n:i');
  assert.equal(run.foe.choice.hunt.id, 'n:i');
  g.press('ArrowRight');
  assert.equal(g.state().Q.c.id, 'n:i');
});

test('A saved tactic keeps its targets, blocks a bite once and never shields the grade', () => {
  const g = fixture(), run = g.resume(['w:hostname', 'l:pwd', 'n:i']);
  g.answer();
  assert.equal(g.state().Q.phase, 'choose');
  assert.notEqual(run.foe.choice.brace.id, run.foe.choice.hunt.id);
  const h = g.reload();
  h.press('Enter');
  const saved = h.state().run;
  assert.equal(h.state().Q.phase, 'choose');
  assert.equal(JSON.stringify(saved.foe.choice), JSON.stringify(run.foe.choice));
  assert.equal(h.gmDayRec().q, 1);
  h.press('ArrowLeft');
  const id = run.foe.choice.brace.id;
  assert.equal(h.state().Q.c.id, id);
  h.C.lumen.training = { checked: { [id]: 1 } };
  saved.stats.recovered = { [id]: true };
  h.type('oops');
  h.press('Enter', { shiftKey: true });
  assert.equal(h.state().Q.phase, 'wrong');
  assert.equal(saved.light, 12);
  assert.equal(saved.stats.bets, undefined);
  assert.equal(saved.stats.missed, 1);
  assert.equal(saved.combo, 0);
  assert.equal(saved.stats.recovered[id], undefined);
  assert.equal(h.C.lumen.training.checked[id], undefined);
  assert.equal(saved.foe.tactic, undefined);
  assert.equal(h.gmDayRec().q, 2);
  h.press('Enter');
  h.answer();
  assert.equal(h.gmDayRec().q, 2);
  assert.equal(h.state().Q.phase, 'ask');
});

test('Hunt puts a due skill in context, keeps a valid alternative and pays only once', () => {
  const g = fixture(), id = 'l:pwd';
  g.C.mem = { [id]: { s: 2, d: 5, l: 0, t: Date.UTC(2026, 7, 28), n: 5 } };
  const run = g.resume(['w:hostname', id]);
  run.light = 5;
  run.foe.surged = true;
  g.answer();
  g.press('ArrowRight');
  const { Q } = g.state();
  assert.equal(Q.situation.id, id);
  assert.equal(Q.situation.answer, 'pwd');
  assert.notEqual(Q.c.desc, Q.situation.prompt);
  const h = g.reload();
  h.press('Enter');
  assert.equal(h.state().Q.situation.prompt, Q.situation.prompt);
  h.type('pwd -P');
  h.press('Enter');
  assert.equal(h.state().Q.phase, 'done');
  assert.equal(h.state().run.light, 7);
  assert.equal(h.state().run.foe.tactic, undefined);
  const after = h.reload();
  after.press('Enter');
  after.advance(1200);
  assert.equal(after.state().run.light, 7);
  assert.equal(after.gmDayRec().q, 2);
});

test('A recall check resumes between attempts and gives no grades or changes to a saved fight', () => {
  const g = fixture(), ids = ['w:hostname', 'l:pwd', 'n:i', 't:tmux'];
  const run = g.resume(ids);
  run.stats.miss = ['n:i'];
  const schedule = g => JSON.stringify([g.C.mem, g.C.lastQ, g.C.qn, g.gmDayRec().q,
    g.C.intro, g.C.lumen.run.foe, g.C.lumen.run.light, g.C.lumen.run.picks]);
  const before = schedule(g);
  const plan = g => g.LumenTraining.plan(ids.map(id => g.gmDiveCard(g.gmCard(id))), g.C, 7, g.gmReady);
  const practice = plan(g);
  assert.ok(practice.relevant(practice.routes[0]));
  const round = { coach: practice.coach, history: [] };
  assert.equal(g.LumenCoach.current(round.coach).card.id, 'n:i');
  round.history.push(g.LumenCoach.answer(round.coach, false));
  g.LumenTraining.checkpoint(g.C.lumen, round);
  const h = g.reload(), S = h.C.lumen, resumed = plan(h).resume;
  assert.equal(resumed.coach.index, 1);
  assert.equal(resumed.coach.total, 8);
  assert.notEqual(h.LumenCoach.current(resumed.coach).card.id, 'n:i');
  while (resumed.history.length < resumed.coach.total) {
    resumed.history.push(h.LumenCoach.answer(resumed.coach, true));
  }
  const prize = h.LumenTraining.finish(S, resumed, 7);
  assert.equal(prize.clean, 4);
  assert.equal(h.LumenCoach.summary(resumed.coach).recovered, 1);
  assert.equal(S.training.checked['n:i'], 7);
  assert.equal(S.training.draft, undefined);
  assert.equal(S.run.map.shortcut, true);
  assert.equal(S.run.sonar, 1);
  assert.equal(h.LumenTraining.finish(S, resumed, 7), undefined);
  assert.equal(schedule(h), before);
  assert.equal(S.run.stats.recovered, undefined);
});

test('A multi-step mission banks one optional guardian shortcut, and preserves the full fight', () => {
  const g = fixture(), { C, LumenTraining: training } = g;
  const cards = g.gmNextNew(6).map(g.gmDiveCard);
  const job = training.plan(cards, C, 33, g.gmReady).routes.find(job => job.id === 'terminals');
  const S = C.lumen ||= {};
  const solve = mark => training.finish(S, { job, history: [mark, 'clean'] }, 33);
  assert.equal(solve('helped').won, false);
  assert.equal(solve('miss').shortcut, false);
  assert.equal(S.training.banked, undefined);
  assert.equal(solve('clean').shortcut, true);
  assert.equal(solve('clean').earned, false);
  assert.equal(S.training.banked, 1);
  assert.equal(C.intro.length, 0);
  g.press('Enter');
  const R = g.state().run;
  assert.equal(R.sonar, 1);
  assert.equal(R.map.shortcut, true);
  assert.equal(S.training.shortcut, undefined);
  const start = R.map.at;
  g.press('g');
  assert.equal(R.map.at, start);
  assert.equal(R.map.rooms[R.map.cur].t, 'boss');
  assert.equal(R.stats.rooms, 0);
  g.press('Enter');
  assert.equal(R.foe.boss, true);
  assert.equal(R.foe.answers.length, 0);
  assert.equal(g.gmDayRec().q, 0);
});

test('A lantern with no additional clue costs no light or recall credit', () => {
  const g = fixture(), run = g.resume(['n::w<CR>']);
  assert.equal(g.state().Q.clues.length, 0);
  g.press('Tab');
  assert.equal(run.light, 12);
  assert.equal(g.state().Q.lantern, false);
  g.answer();
  assert.equal(run.stats.clean, 1);
  assert.equal(run.stats.helped, 0);
});

test('An early repeat does not reset a learning gap, add XP or unlock more introductions', () => {
  const g = fixture(), id = 'l:pwd';
  g.resume([id]);
  g.answer();
  assert.equal(g.C.mem[id].lrn.ok, 1);
  for (let i = 0; i < 5; i++) g.answer();
  assert.equal(g.C.lastQ[id], 1);
  assert.equal(g.gmDayRec().q, 1);
  assert.equal(g.C.lumen.week.due, 0);
  assert.equal(g.C.lumen.sxp, undefined);
  g.answer();
  assert.equal(g.C.mem[id].lrn.ok, 2);
  assert.equal(g.C.lumen.week.due, 1);
  assert.ok(g.C.lumen.sxp.linux > 0);
  Object.assign(g.gmDayRec(), { q: 25, ok: 25, helped: 25 });
  assert.equal(g.gmDayMax(), 6);
  g.gmDayRec().helped = 0;
  assert.equal(g.gmDayMax(), 7);
});

test('Lantern status, retry marker and free Echo shell hint survive reload. Aided reviews never prove mastery', () => {
  const g = fixture(), id = 'l:pwd';
  const run = g.resume([id]);
  run.relics = ['echo'];
  run.foe.q.back = true;
  g.C.cards[id] = [1, 0, 3, 3];
  g.C.mem[id] = { s: 1.3, t: Date.UTC(2026, 7, 29), d: 5, n: 3, l: 0, sp: 0 };
  g.press('Tab');
  assert.equal(run.light, 12);
  assert.equal(run.foe.lanternUsed, true);
  const h = g.reload();
  h.press('Enter');
  const { Q } = h.state();
  assert.equal(Q.lantern, true);
  assert.equal(Q.back, true);
  h.type('pwd');
  h.press('Enter', { shiftKey: true });
  assert.equal(h.state().run.stats.helped, 1);
  assert.equal(h.state().run.stats.bets, undefined);
  assert.equal(h.gmDayRec().helped, 1);
  assert.equal(h.C.lumen.week.saves, 0);
  assert.equal(h.C.mem[id].s, 1.3);
  assert.equal(h.C.mem[id].sp, 0);
  assert.ok(!h.gmCardFix(h.gmCard(id)));
  assert.equal(h.gmReady(h.gmCard(id)), 0);
  h.advance(1200);
  h.press('Tab');
  assert.equal(h.state().run.light, 11);
  h.advance(86400000);
  assert.ok(h.gmReady(h.gmCard(id)) >= 1);
});

test('Tidebreak pays on contact once even across a reload and the room damage cap', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.foe.surged = true; // isolate Tidebreak from the first fast-answer pearl
  run.foe.hp = 6;
  g.answer();
  g.answer();
  assert.equal(run.pearls, 0);
  assert.equal(run.foe.hp, 4);
  g.type('pwd');
  g.press('Enter');
  assert.equal(run.foe.strike.tide, 1);
  assert.equal(run.pearls, 0);
  const grades = g.gmDayRec().q;
  g.Lumen.leave();
  g.advance(1200);
  assert.equal(run.pearls, 0);
  const h = g.reload();
  h.press('Enter');
  const resumed = h.state().run;
  assert.equal(resumed.foe.hp, 3);
  assert.equal(resumed.pearls, 1);
  assert.equal(resumed.stats.tidebreaks, 1);
  assert.equal(h.gmDayRec().q, grades);
  const again = h.reload();
  again.press('Enter');
  again.advance(1200);
  assert.equal(again.state().run.pearls, 1);
  assert.equal(again.state().run.stats.tidebreaks, 1);
});

test('Angler fang shortens Tidebreak to two clean answers. A winning bet pays two pearls', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.relics.push('fang');
  run.foe.surged = true;
  g.answer();
  assert.equal(run.pearls, 0);
  g.type('pwd');
  g.press('Enter', { shiftKey: true });
  assert.equal(run.foe.strike.tide, 2);
  g.advance(1100);
  assert.equal(run.pearls, 2);
  assert.equal(run.stats.betsWon, 1);
  g.answer();
  assert.equal(run.stats.tidebreaks, 1);
  g.answer();
  assert.equal(run.pearls, 3);
  assert.equal(run.stats.tidebreaks, 2);
});

test('Study and Lantern preserve a primed combo. A miss clears it and a correction cannot trigger it', () => {
  const g = fixture(), run = g.resume(['l:pwd'], false);
  run.combo = 2;
  assert.equal(g.state().Q.phase, 'teach');
  g.answer();
  assert.equal(run.combo, 2);
  g.press('Tab');
  assert.equal(g.state().Q.lantern, true);
  g.answer();
  assert.equal(run.combo, 2);
  assert.equal(run.pearls, 0);
  g.type('oops');
  g.press('Enter', { shiftKey: true });
  assert.equal(run.combo, 0);
  g.press('Enter');
  g.answer();
  assert.equal(run.combo, 0);
  assert.equal(run.pearls, 0);
  assert.equal(run.stats.tidebreaks || 0, 0);
});

test('A room recap counts every pearl since entry and persists without paying again', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.pearls = 7;
  run.foe.entry = { clean: 0, missed: 0, helped: 0, pearls: 7, breaks: 0 };
  run.foe.name = 'Jellyfish';
  run.foe.v = 0;
  run.foe.hp = 6;
  for (let i = 0; i < 6; i++) g.answer();
  const last = run.lastRoom;
  assert.equal(last.name, 'Jellyfish');
  assert.equal(last.clean, 6);
  assert.equal(last.flawless, true);
  assert.equal(last.breaks, 2);
  assert.equal(run.companion, 0, 'the first species is a valid companion');
  assert.equal(last.total, 5); // room, first surge and two Tidebreaks
  assert.equal(run.pearls, 12);
  const h = g.reload();
  h.press('Enter');
  assert.equal(h.state().mode, 'map');
  assert.equal(h.state().run.lastRoom.total, 5);
  assert.equal(h.state().run.companion, 0);
  assert.equal(h.state().run.pearls, 12);
});

test('A guided clear retires the previous companion without awarding a flawless clear', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.companion = 4;
  run.foe.entry = { clean: 0, missed: 0, helped: 0, pearls: 0, breaks: 0 };
  run.foe.hp = 1;
  run.foe.v = 1;
  run.foe.answers = Array(5).fill('linux');
  g.press('Tab');
  g.answer();
  assert.equal(run.lastRoom.flawless, false);
  assert.equal(run.lastRoom.breaks, 0);
  assert.equal(run.companion, null);
});

test('An interrupted strike lands once after reload. Leaving cancels the original timer', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  g.type('pwd');
  g.press('Enter');
  const { hp, strike } = run.foe;
  assert.ok(strike.dmg > 0);
  g.Lumen.leave();
  g.advance(3000);
  assert.equal(run.foe.hp, hp);
  const h = g.reload();
  h.press('Enter');
  assert.equal(h.state().run.foe.hp, hp - strike.dmg);
  assert.equal(h.state().run.foe.strike, undefined);
  h.advance(2000);
  assert.equal(h.state().run.foe.hp, hp - strike.dmg);
  assert.equal(h.gmDayRec().q, 1);
  assert.equal(h.state().Q.phase, 'ask');
});

test('Lethal mistakes stay lethal on reload, and the pearl payout is banked only once', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.light = 1;
  run.pearls = 7;
  g.type('ls');
  g.press('Enter');
  assert.equal(run.light, 0);
  const h = g.reload();
  h.press('Enter');
  h.advance(2000);
  assert.equal(h.state().mode, 'over');
  assert.equal(h.state().run, null);
  assert.equal(h.C.lumen.bank, 7);
  assert.equal(h.C.lumen.hist.length, 1);
});

test('A held Enter cannot reveal an answer and a correction is never a second grade', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  g.press('Enter');
  g.press('Enter', { repeat: true });
  assert.equal(g.state().Q.phase, 'ask');
  g.press('Enter');
  assert.equal(g.state().Q.phase, 'wrong');
  g.press('Enter');
  g.answer();
  assert.equal(run.stats.missed, 1);
  assert.equal(g.gmDayRec().q, 1);
  assert.equal(g.C.mem['l:pwd'].lrn.ok, 0);
  assert.equal(run.stats.clean, 0);
});

test('A reload between shoal waves preserves the room totals, streak and companion eligibility', () => {
  const g = fixture(), run = g.resume(['l:pwd']);
  run.pearls = 11;
  run.combo = 2;
  run.foe.entry = { clean: 0, missed: 0, helped: 0, pearls: 11, breaks: 0 };
  run.foe.pack = { affix: 'kindred', kin: ['linux', null], n: 1, total: 2, clean: true };
  run.foe.hp = 1;
  g.type('pwd');
  g.press('Enter');
  g.advance(500);
  assert.equal(run.pearls, 14); // first surge, Tidebreak, wave
  assert.equal(run.foe.pack.n, 2);
  const h = g.reload();
  h.press('Enter');
  const resumed = h.state().run;
  assert.equal(resumed.foe.entry.pearls, 11);
  assert.equal(resumed.combo, 3);
  resumed.foe.hp = 5;
  for (let i = 0; i < 5; i++) h.answer();
  assert.equal(resumed.lastRoom.total, resumed.pearls - 11);
  assert.equal(resumed.lastRoom.clean, 6);
  assert.equal(resumed.lastRoom.breaks, 2);
  assert.equal(resumed.companion, 0);
});

test('Clean echoes pay once, and a clean shoal commits its reward before animation', () => {
  const g = fixture(), id = 'l:pwd', run = g.resume([id]);
  run.light = 3;
  run.foe.echo = id;
  run.echoes = [{ id, f: 0 }];
  g.answer();
  g.answer();
  assert.equal(run.light, 5);
  assert.equal(g.C.lumen.echoesRested, 1);
  assert.equal(run.echoes.length, 0);
  run.foe.hp = 1;
  run.foe.pack = { n: 2, total: 2, clean: true };
  run.foe.answers = Array(6).fill('linux');
  g.type('pwd');
  g.press('Enter');
  g.advance(510);
  assert.equal(run.foe, null);
  assert.equal(run.relics.length, 1);
  assert.equal(run.lastRoom.relic, run.relics[0]);
  const h = g.reload();
  h.press('Enter');
  assert.equal(h.state().mode, 'map');
  assert.equal(h.state().run.relics.length, 1);
});

test('No hidden shortcut past the daily cap, even with an empty active deck', () => {
  const g = fixture();
  g.gmDayRec().newN = 6;
  g.press('Enter');
  assert.equal(g.state().run, null);
  assert.equal(g.gmDayRec().newN, 6);
  assert.equal(g.C.intro.length, 0);
});

test('Vim mode, equivalent navigation, real Space and Esc keys work without accepting the wrong mapping', () => {
  for (const [id, keys, result] of [
    ['n:42G', [':', '4', '2'], 'done'], ['n:]<Space>', [']', ' '], 'done'],
    ['i:<Esc>', ['Escape'], 'done'], ['n:]b', [':', 'b', 'n'], 'wrong'],
    ['n:ZZ', [':', 'w', 'q'], 'wrong'],
  ]) {
    const g = fixture();
    g.resume([id]);
    for (const key of keys) g.press(key);
    g.press('Enter');
    assert.equal(g.state().Q?.phase, result, id);
  }
});

// Optional multi-month stress test of the shared scheduler. It deliberately
// bypasses maps and combat. One daily session clears the due queue, then uses
// open slots and up to 40 rounds of practice. Filler turns only advance qn.
if (process.env.LUMEN_SWEEP === '1') {
  for (const missRate of [0, 0.15]) {
    test('The full curriculum can settle at a simulated miss rate of ' + missRate, t => {
      const g = fixture(), { C } = g;
      let seed = 34, graded = 0, misses = 0, peak = 0, days = 0, settled = 0;
      const practice = cards => {
        for (const c of cards) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const right = seed / 2 ** 32 >= missRate;
          if (!right) misses++;
          g.gmPaceLog(c, {}, right, false);
          g.gmGrade(c.id, right, false, false, true);
          graded++;
        }
      };
      g.gmTimeRec();
      while (days < 240 && settled < g.cards.length) {
        days++;
        peak = Math.max(peak, g.gmDueCount());
        practice(C.intro.map(g.gmCard).filter(c => g.gmReady(c) >= 1));
        for (let i = 0; i < 40; i++) {
          const room = g.gmNewRoom(), fresh = room ? g.gmNextNew(room) : [];
          if (fresh.length) {
            g.gmRunAddCards(null, fresh);
            practice(fresh);
          }
          const learning = C.intro.filter(g.gmLrnOf).map(g.gmCard);
          if (!learning.length && !fresh.length) break;
          const ready = learning.filter(c => g.gmReady(c) >= 1);
          if (ready.length) practice(ready);
          else C.qn++;
        }
        settled = C.intro.filter(id => g.gmCardFix(g.gmCard(id))).length;
        g.advance(86400000);
      }
      t.diagnostic(JSON.stringify({ days, graded, misses, peak, settled }));
      assert.equal(settled, g.cards.length);
    });
  }
}

test('Hardcore: a wrong answer on a known card ends the dive, honest misses and slips do not', () => {
  const known = { s: 7, t: Date.UTC(2026, 8, 1, 12), d: 5, n: 5, l: 0, sp: 0 };
  const hardRun = (id, mem) => {
    const g = fixture();
    g.C.mem ||= {};
    g.C.mem[id] = { ...mem };
    const run = g.resume([id]);
    run.hard = true;
    return { g, run };
  };

  // A known card, typed wrong: the correction shows, then the dive ends and the card leads the next dive.
  {
    const { g } = hardRun('l:pwd', known);
    assert.notEqual(g.state().Q.v, 0, 'known cards come in new words in hardcore');
    g.type('ls');
    g.press('Enter');
    assert.equal(g.state().Q.fatal, true);
    assert.equal(g.state().Q.phase, 'wrong');
    g.press('Enter');
    assert.equal(g.state().Q.phase, 'wrong', 'no retry after a fatal miss');
    g.advance(3300);
    assert.equal(g.state().mode, 'over');
    assert.equal(g.C.lumen.log.fatal.id, 'l:pwd');
    assert.equal(g.C.lumen.haunt[0], 'l:pwd');
  }
  // A reload before the end does not save the dive.
  {
    const { g } = hardRun('l:pwd', known);
    g.type('ls');
    g.press('Enter');
    const h = g.reload();
    h.press('Enter');
    assert.equal(h.state().mode, 'over');
  }
  // "I don't know" (Enter twice) costs two light, never the dive.
  {
    const { g, run } = hardRun('l:pwd', known);
    g.press('Enter');
    g.press('Enter');
    assert.equal(g.state().Q.phase, 'wrong');
    assert.equal(run.light, 10);
    assert.ok(g.state().run);
  }
  // A one-letter slip on a longer answer bites double but is not fatal.
  {
    const { g, run } = hardRun('l:ls -la', known);
    const bite = run.foe.dmg * 2;
    g.type('ls -lx');
    g.press('Enter');
    assert.ok(!g.state().Q.fatal);
    assert.equal(run.light, 12 - bite);
  }
  // A card still in its learning steps is safe to get wrong.
  {
    const { g, run } = hardRun('l:pwd', { ...known, lrn: { ok: 1, at: Date.UTC(2026, 8, 1, 11) } });
    g.type('ls');
    g.press('Enter');
    assert.ok(!g.state().Q.fatal);
    assert.ok(g.state().run);
    assert.ok(run.light < 12);
  }
});

test('From floor 7 fast clean answers delay a creature only once per strike', () => {
  for (const [floor, bitten] of [[5, false], [8, true]]) {
    const g = fixture(), ids = Array.from(g.gmNextNew(6), c => c.id);
    const run = g.resume(ids);
    run.floor = floor;
    Object.assign(run.foe, { charge: 3, chargeMax: 3 });
    for (let i = 0; i < 8; i++) g.answer();
    assert.equal(run.light < 12, bitten, 'floor ' + floor);
  }
});

test('A rival diver sends out its whole party, one creature after another, and the room clears after the last', () => {
  const g = fixture(), run = g.resume(['l:pwd', 'l:ls', 'l:cd ..', 'l:mkdir demo']);
  run.foe.entry = { clean: 0, missed: 0, helped: 0, pearls: 0, breaks: 0 };
  run.foe.pack = { affix: 'rival', rival: 'Diver Mara', lines: ['Hi', 'Bye'], n: 1, total: 3, clean: false };   // no reward sheet in the stub DOM
  const key = run.foe.key, seen = [];
  for (let wave = 1; wave <= 3; wave++) {
    assert.equal(run.foe.pack.n, wave);
    assert.equal(run.foe.pack.affix, 'rival');
    assert.ok(!/^(Kindred|Haunted) /.test(run.foe.name), run.foe.name);
    seen.push(run.foe.name);
    run.foe.hp = 1;
    g.answer();
    g.advance(2000);
    if (wave < 3) g.press('Enter');
  }
  // the last creature holds on until the room has asked its minimum, then the rival is beaten
  // (a thin test pool teaches a new card after the room; its sheet needs a real DOM)
  const step = () => { try { g.advance(2000); } catch (e) { if (!/setAttribute/.test(e.message)) throw e; } };
  for (let i = 0; i < 10 && run.foe; i++) { g.answer(); step(); }
  assert.equal(run.foe, null);
  assert.equal(run.map.rooms[key]?.d, true);
});
