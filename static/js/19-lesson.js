// typeahead: lessons. learn a command the way language apps teach a word, but for nvim, the shell and C:
// the idea first (theory), then understand it (what does it do? which one did this?), take it apart
// (fill the gap), recall it (type it from the task), use it in a real situation (apply), and finally
// type it fast (speed round). mistakes come back at the end of the lesson until they are right.
// every card collects four marks: understood, recalled, applied, fluent.
'use strict';

let L = null;
const MAST = { know: 1, recall: 2, apply: 4, fluent: 8 };
const MAST_NAMES = [['know', 'understood'], ['recall', 'recalled'], ['apply', 'applied'], ['fluent', 'fluent']];
const mastOf = id => (DB.hero && DB.hero.mast && DB.hero.mast[id]) || 0;
function addMast(id, key) {
  const h = hero();
  if (!h.mast || typeof h.mast !== 'object') h.mast = {};
  const had = h.mast[id] || 0;
  h.mast[id] = had | MAST[key];
  return !(had & MAST[key]);
}
const mastCount = id => [1, 2, 4, 8].filter(b => mastOf(id) & b).length;
const conceptOf = c => ((window.TA_CONCEPTS || {})[c.deck] || {})[DECKS[c.deck].units[c.unit] ? DECKS[c.deck].units[c.unit].name : ''] || null;

/* ------------------------------------------------------------------ adapting to you */
// how the last lessons in this deck went decides today's mix. a hard stretch means fewer new
// cards and more fixing (consolidate); a strong one means a little more new ground (stretch).
// the size comes from the session: short (10 minutes), normal, long (30 minutes).
const LESSON_SIZE = { short: { fix: 1, fresh: 2, mix: 0 }, normal: { fix: 2, fresh: 3, mix: 1 }, long: { fix: 3, fresh: 4, mix: 2 } };
function lessonProfile(deckName, size, diff) {
  const deck = DECKS[deckName], base = Object.assign({}, LESSON_SIZE[size] || LESSON_SIZE.normal);
  // easy: fewer new cards at once; hard: one more, and one more from earlier
  if (diff === 'easy') { base.fresh = Math.max(1, base.fresh - 1); base.mix = 0; }
  if (diff === 'hard') { base.fresh++; base.mix++; }
  const last = DB.results.filter(r => r.mode === deckName && r.sub === 'lesson').slice(-3);
  const acc = last.length ? mean(last.map(r => r.acc)) : null;
  const tr = troubleCards(deck).length;
  // the cards learned in the last week: are they holding?
  const t = todayNum(), recent = deck.cards.filter(c => { const v = srsOf(c); return v && v[0] <= 2 && v[1] <= t + 3; });
  const shaky = recent.filter(c => (srsOf(c)[3] || 0) > 0).length;
  let mode = 'steady', why = '';
  if ((acc != null && acc < 65) || tr >= 8 || shaky >= 4) {
    mode = 'consolidate';
    base.fresh = Math.max(1, base.fresh - 1); base.fix++;
    why = acc != null && acc < 65 ? 'your last lessons were ' + Math.round(acc) + '% right' : tr >= 8 ? tr + ' cards keep slipping' : shaky + ' recent cards are not holding yet';
  } else if (acc != null && acc >= 88 && tr <= 2 && last.length >= 2) {
    mode = 'stretch';
    base.fresh++;
    why = 'your last lessons were ' + Math.round(acc) + '% right';
  }
  return Object.assign(base, { mode, why, acc });
}
// a day number and the deck give a fixed random order for the day: a reload changes nothing,
// tomorrow is different
const dayRng = (deckName, salt) => seeded(planDay() * 977 + [...deckName].reduce((s, ch) => s + ch.charCodeAt(0), 0) * 31 + (salt || 0));

/* ------------------------------------------------------------------ what a lesson teaches */
// auto: the cards you get wrong most, then new ones, plus older cards mixed in (interleaving).
// new: only new ones. fix: only the ones you get wrong. unit (a number): that unit.
function lessonPick(deckName, o) {
  // nvim and linux together (and C on the C route): a short lesson from each, then a big task
  if (deckName === 'mixed') {
    const decks = mixedDecks();
    const out = { fix: [], fresh: [], mix: [], rewind: [], can: [], prof: { mode: 'steady' }, kind: o.kind || 'auto', unit: null, missions: [], mixed: true };
    if (o.kind === 'mission') {
      const m = missionFor(o.mission);
      if (m) out.missions.push(m);
      return out;
    }
    for (const d of decks) {
      const p = lessonPick(d, { kind: o.kind === 'pick' ? 'auto' : o.kind, size: 'short', diff: o.diff });
      for (const k of ['fix', 'fresh', 'mix', 'rewind', 'can']) out[k] = out[k].concat(p[k]);
    }
    const cp = activeCheckpoints()[0];
    const m = cp || missionFor(null);
    if (m) out.missions.push(m);
    return out;
  }
  const today = todayNum(), rng = dayRng(deckName, 1);
  const kind = o.kind === 'pick' && !(Array.isArray(o.ids) && o.ids.length) ? 'auto' : o.kind || 'auto';
  // your pick and a unit you chose come as they are; everything else without the dull bits (04-decks.js)
  const deck = kind === 'pick' ? DECKS[deckName] : lsDeck(DECKS[deckName], typeof o.unit === 'number');
  const prof = lessonProfile(deckName, o.size, o.diff);
  const gate = activeCheckpoint(deckName);
  // a task is waiting: new cards from later units wait for it
  const ladderHeld = (x, lv) => ((srsOf(x) || [0])[0] >= lv + 1);
  const freshAll = deck.cards.filter(c => !srsOf(c) && !c.own && (!gate || c.unit <= gate.unit) && (typeof gmLadderOk !== 'function' || gmLadderOk(c, ladderHeld)));
  const seen = deck.cards.filter(c => srsOf(c));
  let fix = [], fresh = [], mix = [], rewind = [], can = [];
  const box = c => (srsOf(c) || [0])[0];
  const daily = arr => arr.map(c => [rng(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (kind === 'pick' && Array.isArray(o.ids) && o.ids.length) {
    // your own choice: every card gets the role that fits where it stands
    const trSet = new Set(troubleCards(deck).map(x => x.c.id));
    for (const id of o.ids) {
      const c = deck.cards.find(x => x.id === id);
      if (!c) continue;
      if (!srsOf(c)) fresh.push(c); else if (trSet.has(c.id)) fix.push(c); else if (box(c) >= 3) can.push(c); else rewind.push(c);
    }
    return { fix, fresh, mix, rewind, can, prof, kind, unit: null };
  }
  if (kind === 'rewind') {
    // what you learned lately, before it settles: level 1 and 2, the ones due soonest first
    rewind = seen.filter(c => box(c) <= 2).sort((a, b) => srsOf(a)[1] - srsOf(b)[1]).slice(0, 10);
    rewind = daily(rewind).slice(0, prof.fix + 3);
    if (!rewind.length) rewind = daily(seen).slice(0, 4);
    return { fix, fresh, mix, rewind, can, prof, kind, unit: null };
  }
  if (kind === 'can') {
    // what you know: a confident run, use it on examples and in pairs. weakest marks first
    can = seen.filter(c => box(c) >= 3).sort((a, b) => mastCount(a.id) - mastCount(b.id));
    can = daily(can.slice(0, 15)).slice(0, 6);
    if (!can.length) can = daily(seen).slice(0, 4);
    return { fix, fresh, mix, rewind, can, prof, kind, unit: null };
  }
  if (typeof o.unit === 'number' && deck.units[o.unit]) {
    const u = deck.units[o.unit].cards;
    fresh = gate && o.unit > gate.unit ? [] : u.filter(c => !srsOf(c)).slice(0, prof.fresh);
    fix = u.filter(c => srsOf(c)).sort((a, b) => mastCount(a.id) - mastCount(b.id) || (isLeech(b) ? 1 : 0) - (isLeech(a) ? 1 : 0)).slice(0, fresh.length ? prof.fix : prof.fix + 3);
  } else {
    const tr = troubleCards(deck).map(x => x.c);
    // the worst card always; the others rotate through the trouble list, so not the same pair every day
    if (kind !== 'new') {
      const n = kind === 'fix' ? prof.fix + 3 : prof.fix;
      fix = tr.slice(0, 1).concat(tr.slice(1, 8).map(c => [rng(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1])).slice(0, n);
    }
    if (kind === 'fix' && fix.length < 3) fix = fix.concat(seen.filter(c => srsOf(c)[1] <= today && !fix.includes(c)).slice(0, 5 - fix.length));
    if (kind !== 'fix') fresh = freshAll.slice(0, kind === 'new' ? Math.max(o.diff === 'easy' ? 2 : 3, prof.fresh) : prof.fresh);
  }
  // the task goes into the lesson: a lesson for new cards becomes the task, a mixed one ends with it
  if (gate && kind === 'new' && !fresh.length) return { fix: [], fresh: [], mix: [], rewind: [], can: [], prof, kind, unit: null, gate, missions: [gate] };
  // nothing new and nothing wrong: practise what is least solid
  if (!fix.length && !fresh.length) fix = seen.slice().sort((a, b) => mastCount(a.id) - mastCount(b.id) || srsOf(a)[1] - srsOf(b)[1]).slice(0, 4);
  if (!fix.length && !fresh.length) fresh = freshAll.slice(0, 3);
  // interleaving: older cards from earlier units, due ones and ones that are not applied yet first
  const old = seen.filter(c => !fix.includes(c) && (srsOf(c)[1] <= today + 3 || !(mastOf(c.id) & MAST.apply)));
  if (old.length && (fresh.length || fix.length)) mix = old.map(c => [rng(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, prof.mix);
  return { fix, fresh, mix, rewind, can, prof, kind, gate, missions: gate && kind === 'auto' && typeof o.unit !== 'number' ? [gate] : [],
    unit: typeof o.unit === 'number' && deck.units[o.unit] ? deck.units[o.unit].name : null };
}
// the decks of a mixed lesson: nvim and linux, git once you started it, C on the C route
function mixedDecks() {
  const started = d => DECKS[d].cards.filter(c => srsOf(c)).length >= 3;
  return ['nvim', 'linux'].concat(started('tmux') ? ['tmux'] : [], started('net') ? ['net'] : [], started('git') ? ['git'] : [], DB.hero && labState().route === 'c' && started('c') ? ['c'] : []);
}
const pickCardsAll = p => p.fix.concat(p.fresh, p.rewind || [], p.can || [], p.mix);
// the lesson kinds you can choose: on the learn page and in practice
const LESSON_KINDS = [['auto', 'mixed', 'a bit of everything: the shaky ones, new ones, one from earlier'], ['new', 'new', 'only new cards, found by yourself'],
  ['rewind', 'rewind', 'what you learned lately, before it settles'], ['fix', 'shaky', 'the cards you get wrong most'], ['can', 'i can do', 'what you know: use it, no teaching']];

const cardOf = cur => cur.inst || cur.ex.card;

/* ------------------------------------------------------------------ big tasks (missions) */
// a real job in several steps across decks. pick one that fits what you know: most steps known,
// not done lately. you get the goal of each step, not the command.
const MISSIONS_ALL = () => window.TA_MISSIONS || [];
// a step with a dull or an ignored card: the app does it (you do not type it)
const stepCard = st => { if (!st[1] || !DECKS[st[1]]) return null; const c = DECKS[st[1]].cards.find(x => x.keys === st[2]); return c && lsOk(c) ? c : null; };
function missionKnown(m) {
  const steps = m.steps.filter(st => stepCard(st));
  return steps.length ? steps.filter(st => srsOf(stepCard(st))).length / steps.length : 0;
}
const missionDone = id => (DB.hero && DB.hero.tasks && DB.hero.tasks[id]) || null;
/* ------------------------------------------------------------------ checkpoints: theory, then you have to use it */
// when you have learned the commands of a unit, its real situation becomes a task you must do
// yourself (the goal of each step, not the command). until you pass it (70% of the steps without the
// shape or the answer), new cards from later units of that deck wait. then the next unit opens.
const CP_PASS = 0.7;
function checkpoints(deckName) {
  const W = (window.TA_WORLD || {})[deckName] || {};
  return DECKS[deckName].units.map((u, ui) => {
    const sc = W[u.name];
    if (!sc || sc.steps.length < 3) return null;
    const steps = sc.steps.map(st => [st[0], deckName, st[1]]), cards = steps.map(stepCard).filter(Boolean);
    const id = 'cp:' + deckName + ':' + ui, d = missionDone(id);
    return { id, deck: deckName, unit: ui, unitName: u.name, title: sc.title, story: sc.setting, steps, cards, checkpoint: true,
      ready: cards.length >= 3 && cards.every(c => srsOf(c)), passed: !!d && (d.pass != null ? !!d.pass : d.ok / Math.max(1, d.n) >= CP_PASS), last: d };
  }).filter(Boolean);
}
// the task that blocks this deck right now: the first unit that is learned but not applied yet
const activeCheckpoint = deckName => (DECKS[deckName] ? checkpoints(deckName).find(cp => cp.ready && !cp.passed) || null : null);
const activeCheckpoints = () => CMD_DECKS.map(activeCheckpoint).filter(Boolean);

function missionFor(id) {
  if (id && id.startsWith('cp:')) return checkpoints(id.split(':')[1]).find(cp => cp.id === id) || null;
  if (id) return MISSIONS_ALL().find(m => m.id === id) || null;
  const rng = dayRng('missions', 3), t = todayNum();
  const ok = MISSIONS_ALL().map(m => ({ m, k: missionKnown(m), d: missionDone(m.id), r: rng() }))
    .filter(x => x.k >= 0.5 && (!x.d || x.d.day < t - 2));
  ok.sort((a, b) => (b.k - a.k) * 2 + (b.r - a.r));
  return ok.length ? ok[0].m : null;
}

/* ------------------------------------------------------------------ building blocks and the real world */
// the pieces of a command with their keys and what they mean: the theory of the card
function blocksOf(c) {
  const out = [];
  if (c.raw && c.deck !== 'c') {
    const prog = c.keys.split(' ')[0];
    if (PROGMEAN[prog] && !(c.parts || []).some(p => p[0] === prog)) out.push([prog, PROGMEAN[prog]]);
  }
  for (const p of c.parts || []) out.push(p);
  return out.length ? out : [[c.keys, c.desc]];
}
const sayAs = c => blocksOf(c).map(b => b[1].replace(/ \(.*\)$/, '')).join(' + ');
// a real situation in which the card is used: its own unit first, then any scenario of the deck
function worldOf(c) {
  const W = (window.TA_WORLD || {})[c.deck] || {}, own = DECKS[c.deck].units[c.unit];
  const order = (own && W[own.name] ? [W[own.name]] : []).concat(Object.values(W));
  for (const sc of order) { const i = sc.steps.findIndex(st => st[1] === c.keys); if (i >= 0) return { sc, i }; }
  return null;
}
// the idea of a unit: the rule in one line; the explanation folds out (open for the harder units)
function ideaEl(c, idea) {
  const box = el('details', 'ls-idea');
  if (c.unit >= 2) box.open = true;
  const sum = el('summary');
  sum.appendChild(el('span', 'lbl', 'the idea \u00b7 ' + DECKS[c.deck].units[c.unit].name));
  sum.appendChild(el('span', 'rule', idea.rule));
  box.appendChild(sum);
  box.appendChild(el('p', '', idea.idea));
  return box;
}
const cmdCard = (deck, k) => (DECKS[deck].raw ? { raw: true, keys: k, tokens: rawTokens(k) } : { raw: false, keys: k, tokens: vimTokens(k) });

/* ------------------------------------------------------------------ exercises */
const hasExample = c => (c.b != null && c.a != null && c.a !== c.b) || (!!c.m && !/^\(no output\)\s*$/.test(c.m));
// show: the answer is on screen (old intro). free: nothing you do here counts against you
const teachKind = k => k === 'intro' || k === 'refresh';
const freeKind = k => teachKind(k) || k === 'discover' || k === 'theory';
function gapOf(c) {
  if (!c.parts || c.parts.length < 2) return null;
  const opts = c.parts.filter(p => p[0] && p[0] !== c.keys && c.keys.split(p[0]).length === 2 && p[0].trim().length > 0);
  if (!opts.length) return null;
  // the most informative piece: a flag or an object beats the program name
  const pc = opts.find(p => /^-/.test(p[0])) || opts[opts.length - 1];
  return { piece: pc[0], means: pc[1] };
}
// an easy mix-up for this card (from the confusion list), preferably one you have seen
function pairOf(c) {
  const rel = (DECKS[c.deck].rel[c.id] || []).filter(x => x.keys !== c.keys && x.desc !== c.desc && (c.raw || x.ctx === c.ctx));
  return rel.find(x => srsOf(x)) || rel[0] || null;
}
// can you work out a new command from pieces you already know? then guess first (pretesting)
function guessable(c) {
  if (!c.parts || c.parts.length < 2) return false;
  const known = DECKS[c.deck].cards.filter(x => srsOf(x) && x.id !== c.id);
  return c.parts.every(p => known.some(x => x.keys.includes(p[0]) || (x.parts || []).some(q => q[0] === p[0])));
}
// the steps for one card. what you already master is skipped, what is weak gets more,
// and the kind of question rotates by day, so a card is not asked the same way every time
function seqFor(c, role, rng, diff) {
  const m = mastOf(c.id), gap = gapOf(c), ex = hasExample(c), pair = pairOf(c), canApply = ex || !!c.w;
  const any = arr => { const a = arr.filter(Boolean); return a[Math.floor(rng() * a.length)]; };
  // hard: no choosing from a list, except telling two look-alikes apart
  const understand = () => (diff === 'hard' ? (pair ? 'pair' : 'recall') : any([ex && 'which', 'meaning', pair && 'pair']));
  const world = !!worldOf(c);
  const use = () => any([world && 'world', world && 'world', canApply && 'apply', gap && 'gap']) || 'recall';
  const seq = [];
  const out = [];
  if (role === 'fresh') {
    // a new card: you try it yourself first (the hints lead you there), then understand it,
    // take it apart, and use it. more doing than repeating
    // theory, then your turn, then practice, then the real world, then once more from memory
    out.push({ kind: 'theory' }, { kind: 'discover' });
    if (diff === 'hard') {
      // hard: straight to doing. recall it, use it for real, and once more at the end
      seq.push('recall', world ? 'world' : canApply ? 'apply' : 'recall');
      if (pair) seq.push('pair');
      seq.push('recall');
    } else {
      seq.push(any([ex && 'which', 'meaning', pair && 'pair']));
      if (diff === 'easy' && ex && pair) seq.push('meaning');
      if (gap) seq.push('gap');
      seq.push(world ? 'world' : canApply ? 'apply' : 'recall');
      seq.push('recall');
    }
  } else if (role === 'fix') {
    const st = DB.vim[c.id] || [0, 0], slipping = isLeech(c) || (st[0] >= 3 && st[1] / st[0] < 0.5);
    if (slipping) out.push({ kind: 'discover', refresh: true, hint0: 1 });   // keeps slipping: lead you to it again
    if (diff === 'easy' || (diff !== 'hard' && (!(m & MAST.know) || pair || rng() < 0.5))) seq.push(understand());
    seq.push('recall');
    seq.push(!(m & MAST.apply) ? use() : any(['recall', use()]));
  } else if (role === 'rewind') {
    if (!(m & MAST.know) || rng() < 0.4) seq.push(understand());
    seq.push(use(), 'recall');
  } else if (role === 'can') {
    // you know it: no teaching, just use it, and tell it apart from its look-alike
    seq.push(use());
    if (pair && rng() < 0.6) seq.push('pair'); else if (gap && rng() < 0.5) seq.push('gap');
  } else seq.push(m & MAST.recall && canApply ? use() : 'recall');
  return out.concat(seq.map(kind => ({ kind }))).map(x => Object.assign(x, { card: c, role }));
}
// spread the steps of each card over the lesson: card i starts in round i, so the same card
// never comes twice in a row and a new card is asked again a little later (spacing)
function weave(seqs) {
  const out = [];
  const rounds = Math.max(0, ...seqs.map((s, i) => s.length + i));
  for (let r = 0; r < rounds; r++) seqs.forEach((s, i) => { const e = s[r - i]; if (e) out.push(e); });
  return out;
}
function newLesson(o) {
  const deckName = DECKS[o.deck] || o.deck === 'mixed' ? o.deck : 'nvim';
  const diff = lessonDiff(o, deckName);
  o = Object.assign({}, o, { diff });
  const p = lessonPick(deckName, o), rng = dayRng(deckName, 2);
  const sq = role => c => seqFor(c, role, rng, diff);
  const seqs = p.fix.map(sq('fix')).concat(p.rewind.map(sq('rewind')), p.fresh.map(sq('fresh')), p.can.map(sq('can')), p.mix.map(sq('mix')));
  const queue = weave(seqs).concat((p.missions || []).map(m => ({ kind: 'mission', mission: m, card: m.steps.map(stepCard).find(Boolean), role: 'mission' })));
  // speed round: what is not fluent yet comes first; fluent cards only now and then
  const speed = pickCardsAll(p).filter(c => !(mastOf(c.id) & MAST.fluent) || rng() < 0.3).map(c => ({ kind: 'speed', card: c, role: 'speed' }));
  L = {
    o, deck: deckName, diff, pick: p, queue, speed: shuffle(speed), idx: 0, started: false, t0: 0, ideas: new Set(), comboXp: 0, comboUp: 0,
    stats: {}, srs: {}, rec: {}, gained: {}, answered: 0, right: 0, combo: 0, best: 0, typedCards: 0, finished: false, cur: null, found: 0, tried: 0, tally: {},
  };
  if (!queue.length) { L = null; $('#lesson').innerHTML = '<p class="muted">' + (o.kind === 'mission' ? 'No big task fits yet: learn a few more commands first (each task needs you to know about half of its steps).' : 'Nothing to learn here right now. Every card in this deck is done for today.') + '</p>'; return; }
  startEx();
}
const lessonTotal = () => L.queue.length + L.speed.length;
function startEx() {
  clearTimeout(L.hesT);
  const ex = L.idx < L.queue.length ? L.queue[L.idx] : L.speed[L.idx - L.queue.length];
  if (!ex) { finishLesson(); return; }
  const c = ex.card;
  const inst = (ex.kind === 'recall' || ex.kind === 'speed') && c.raw ? vary(c) : c;
  L.cur = { ex, inst, typed: [], errors: 0, failed: false, t0: performance.now(), done: false, choice: null, opts: null, hint: ex.hint0 || 0 };
  if (ex.kind === 'mission') { L.cur.step = -1; L.cur.okSteps = []; missionNext(L.cur); }
  if (mcKind(ex.kind)) L.cur.opts = mcOptions(c, ex.kind);
  // the idea of a unit is shown with its first new card in this lesson, not with every one
  if (['intro', 'discover', 'theory'].includes(ex.kind) && conceptOf(c) && !L.ideas.has(c.deck + ':' + c.unit)) { L.cur.idea = true; L.ideas.add(c.deck + ':' + c.unit); }
  renderLesson();
  armLessonHes();
}

/* ------------------------------------------------------------------ multiple choice */
function mcOptions(c, kind) {
  if (kind === 'pair') {
    const x = pairOf(c);
    return shuffle([c, x]).map(y => ({ id: y.id, text: y.keys, right: y.id === c.id }));
  }
  const deck = DECKS[c.deck], field = kind === 'meaning' || kind === 'guess' ? 'desc' : 'keys';
  const ok = x => x.id !== c.id && x[field] && x[field] !== c[field] && (kind !== 'which' || x.ctx === c.ctx || c.raw);
  const pool = [];
  const add = arr => { for (const x of arr) if (ok(x) && !pool.some(p => p[field] === x[field])) pool.push(x); };
  add(shuffle((deck.rel[c.id] || []).slice()).slice(0, 2));
  add(shuffle(deck.units[c.unit].cards.slice()));
  add(shuffle(deck.cards.filter(x => srsOf(x))));
  add(shuffle(deck.cards.slice()));
  const opts = shuffle(pool.slice(0, 3).concat([c]));
  return opts.map(x => ({ id: x.id, text: x[field], right: x.id === c.id }));
}
function lessonChoose(i) {
  const cur = L.cur;
  if (!cur || cur.done || !cur.opts || !cur.opts[i]) return;
  if (!L.started) { L.started = true; L.t0 = performance.now(); document.body.classList.add('running'); }
  cur.choice = i;
  settle(cur.opts[i].right);
}

/* ------------------------------------------------------------------ typing an answer */
function targetsOf(cur) {
  const ex = cur.ex;
  if (ex.kind === 'gap') {
    const g = gapOf(ex.card);
    return [ex.card.raw ? [...g.piece].map(t => (t === ' ' ? '<Space>' : t)) : vimTokens(g.piece)];
  }
  return [cur.inst.tokens].concat(cur.inst.alts || []);
}
const typedKind = k => ['intro', 'refresh', 'discover', 'recall', 'apply', 'gap', 'speed', 'world', 'mission'].includes(k);
// a mission: move to the next step you type (the app does the others), or finish
function missionNext(cur) {
  const steps = cur.ex.mission.steps;
  cur.step++;
  while (cur.step < steps.length && !stepCard(steps[cur.step])) cur.step++;
  if (cur.step >= steps.length) return false;
  cur.inst = stepCard(steps[cur.step]);
  Object.assign(cur, { typed: [], errors: 0, failed: false, hint: 0, wrong: null, diff: null, reveal: false, t0: performance.now() });
  return true;
}
function missionStepDone(cur) {
  const c = cur.inst, ok = !cur.failed && cur.hint < DIFF_FAILHINT[L.diff || 'medium'], ms = performance.now() - cur.t0;
  cur.okSteps.push(ok);
  const s = L.stats[c.id] || (L.stats[c.id] = [0, 0, 0]);
  s[0]++; if (ok) s[1]++; s[2] += Math.min(Math.round(ms), 20000);
  const t = L.tally[c.deck] || (L.tally[c.deck] = { right: 0, answered: 0 });
  t.answered++; L.answered++; L.typedCards++;
  if (ok) { t.right++; L.right++; L.combo++; L.best = Math.max(L.best, L.combo); comboHit(); cur.hitAnim = true; if (addMast(c.id, 'apply')) (L.gained[c.id] = L.gained[c.id] || []).push('apply'); sfx('hit'); } else L.combo = 0;
  if (!missionNext(cur)) {
    const h = hero();
    if (!h.tasks || typeof h.tasks !== 'object') h.tasks = {};
    const okN = cur.okSteps.filter(Boolean).length, old = h.tasks[cur.ex.mission.id];
    // a checkpoint stays passed once you beat it, even if a later try goes worse
    const pass = okN / Math.max(1, cur.okSteps.length) >= cpPass(L.diff) || !!(old && old.pass);
    h.tasks[cur.ex.mission.id] = { day: todayNum(), ok: okN, n: cur.okSteps.length, pass, diff: L.diff };
    cur.step = cur.ex.mission.steps.length;
    settle(true);
    return;
  }
  renderLesson();
}
const mcKind = k => ['meaning', 'which', 'guess', 'pair'].includes(k);
function lessonKey(e) {
  if (!L || L.finished) return;
  const cur = L.cur;
  if (!cur) return;
  // feedback is up: enter (or space) goes on
  if (cur.done) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextEx(); }
    return;
  }
  if (cur.ex.kind === 'theory') {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cur.done = true; nextEx(); }
    return;
  }
  if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); lessonHint(); return; }
  if (cur.opts) {
    const n = +e.key;
    if (n >= 1 && n <= cur.opts.length) { e.preventDefault(); lessonChoose(n - 1); }
    return;
  }
  if (!typedKind(cur.ex.kind)) return;
  let tok = keyToken(e);
  if (!tok || tok === '<BS>') return;
  const targets = targetsOf(cur), pos = cur.typed.length;
  const live = targets.filter(t => t.slice(0, pos).every((x, n) => x === cur.typed[n]));
  if (tok.startsWith('<C-') && !live.some(t => (t[pos] || '').startsWith('<C-'))) return;   // leave browser shortcuts alone
  e.preventDefault();
  if (!L.started) { L.started = true; L.t0 = performance.now(); document.body.classList.add('running'); cur.t0 = performance.now(); }
  if (tok === 'Dead') { const d = live.find(t => DEAD_OK.includes(t[pos])); if (d) tok = d[pos]; }
  const hit = live.filter(t => t[pos] === tok);
  if (!hit.length) {
    cur.errors++;
    // a wrong key never shows the answer. it says what you pressed, and after a couple of tries
    // it offers the first hint. for the schedule: one slip on a long shell or C line is a typo;
    // a second one, or any wrong key in vim, means you did not know it yet
    const lim = L.diff === 'easy' ? (cardOf(cur).raw ? 3 : 2) : L.diff === 'hard' ? 1 : (cardOf(cur).raw ? 2 : 1);
    if (!freeKind(cur.ex.kind) && cur.errors >= lim) cur.failed = true;
    if (cur.errors >= (L.diff === 'easy' ? 1 : 2) && cur.hint < 1) cur.hint = 1;
    cur.wrong = wrongSays(cur, tok);
    cur.diff = diffHint(cardOf(cur), cur.typed, tok, live[0] && live[0][pos], live[0]) || cur.diff;
    renderLesson();
    const k = $('#ls-answer');
    if (k) { k.classList.remove('shake'); void k.offsetWidth; k.classList.add('shake'); }
    return;
  }
  cur.typed.push(tok);
  cur.wrong = null;
  if (hit.some(t => t.length === cur.typed.length)) {
    if (cur.ex.kind === 'mission') { missionStepDone(cur); return; }
    settle(freeKind(cur.ex.kind) ? true : !cur.failed); return;
  }
  renderLesson();
}
// no clock while learning: take your time. help comes in steps, when you ask for it (shift+enter):
// 1 a nudge (what the pieces mean, an example, when you use it), 2 the shape (the first piece,
// the rest as blanks), 3 the answer. a nudge is free; the shape or the answer count as not known yet.
function armLessonHes() { clearTimeout(L.hesT); }
function lessonHint() {
  const cur = L && L.cur;
  if (!cur || cur.done || cur.opts || !typedKind(cur.ex.kind) || teachKind(cur.ex.kind)) return;
  cur.hint = Math.min(3, cur.hint + 1);
  if (cur.hint >= DIFF_FAILHINT[L.diff || 'medium'] && !freeKind(cur.ex.kind)) cur.failed = true;
  if (cur.hint >= 3) cur.reveal = true;
  renderLesson();
}
const lessonReveal = lessonHint;
// level 1: steer, never the keys
function nudgeOf(c) {
  const keyIn = t => !!t && (t.includes(c.keys) || (c.parts || []).some(p => p[0].length > 1 && t.includes(p[0])));
  const out = [];
  const bl = blocksOf(c).filter(b => b[0] !== c.keys);
  if (bl.length >= 2) out.push('It is built from ' + bl.length + ' pieces: ' + bl.map(b => b[1].replace(/ \(.*\)$/, '')).join(', then ') + '.');
  else if (bl.length === 1 && c.raw && c.deck !== 'c') out.push('The program you need: ' + bl[0][1] + '.');
  if (c.w && !keyIn(c.w)) out.push('You use it when: ' + c.w);
  const idea = conceptOf(c);
  if (idea && !keyIn(idea.rule)) out.push(idea.rule);
  return out.length ? out.join(' ') : 'Think about what the words of the task would be in short.';
}
// level 2: the first piece, the rest as blanks
function lsShapeOf(cur) {
  const t = targetsOf(cur)[0], c = cardOf(cur);
  if (c.raw || cur.ex.kind === 'gap') {
    const str = t.filter(x => x !== '<CR>').map(tokenChar).join('');
    const sp = str.indexOf(' '), head = /^git \S/.test(str) ? str.slice(0, 5) : sp > 0 ? str.slice(0, sp) : str.slice(0, 1);
    return head + str.slice(head.length).replace(/[^ ]/g, '_');
  }
  return t.map((x, i) => (i === 0 ? tokenLabel(x) : '_')).join(' ');
}
// what the wrong key would do, if it is a command of its own
function wrongSays(cur, tok) {
  const c = cardOf(cur);
  if (c.raw || tok === 'Dead') return { text: 'not quite' };
  const seq = cur.typed.concat(tok);
  const hit = DECKS[c.deck].cards.find(x => !x.raw && x.id !== c.id && x.tokens.length === seq.length && x.tokens.every((t, n) => t === seq[n]));
  return { text: hit ? 'that would ' + hit.desc.replace(/^(\w)/, m => m.toLowerCase()) : 'not that one', keys: seq };
}
// how fast a fluent answer is: a moment to recall plus your own typing speed
function speedTarget(c) {
  if (!c.raw) return 800 + 260 * c.tokens.length;
  const wpm = Math.max(30, typingRating() || 50);
  return Math.round(1300 + (c.keys.length * 60000) / (wpm * 5) * 1.3);
}

/* ------------------------------------------------------------------ after an answer */
function settle(right) {
  const cur = L.cur, ex = cur.ex, c = ex.card, ms = performance.now() - cur.t0;
  clearTimeout(L.hesT);
  cur.done = true;
  cur.right = right;
  cur.ms = ms;
  const first = right && !ex.retry;
  const gain = key => { if (first && addMast(c.id, key)) (L.gained[c.id] = L.gained[c.id] || []).push(key); };
  if (ex.kind === 'discover') { L.tried++; if (cur.hint === 0 && !cur.errors) L.found++; if (cur.hint <= 1) gain('know'); }
  if (!freeKind(ex.kind) && ex.kind !== 'guess' && ex.kind !== 'mission') {
    if (!L.tally) L.tally = {};
    const t = L.tally[c.deck] || (L.tally[c.deck] = { right: 0, answered: 0 });
    t.answered++; if (first) t.right++;
    L.answered++;
    if (first) { L.right++; L.combo++; L.best = Math.max(L.best, L.combo); comboHit(); } else L.combo = 0;
  }
  if (['recall', 'apply', 'speed'].includes(ex.kind) && !c.synthetic) {
    const s = L.stats[c.id] || (L.stats[c.id] = [0, 0, 0]);
    s[0]++; if (first) s[1]++; s[2] += Math.min(Math.round(ms), 20000);
    L.typedCards++;
  }
  if (mcKind(ex.kind)) gain('know');
  if (ex.kind === 'recall') { gain('recall'); if (!ex.retry && L.rec[c.id] == null) L.rec[c.id] = { ok: right, ms }; }
  if (ex.kind === 'apply' || ex.kind === 'gap' || ex.kind === 'world') gain('apply');
  if (ex.kind === 'speed') { cur.target = speedTarget(cur.inst); if (right && ms <= cur.target) gain('fluent'); }
  // not yet: it comes back at the end of the lesson (twice at most)
  // a guess is free: wrong is fine, the card is taught right after
  if (!right && !freeKind(ex.kind) && ex.kind !== 'speed' && ex.kind !== 'guess' && ex.kind !== 'mission' && (ex.tries || 0) < 2) L.queue.push(Object.assign({}, ex, { retry: true, tries: (ex.tries || 0) + 1 }));
  // a little sound for a right answer; a not-yet stays quiet, no buzzer while learning
  if (right) sfx('hit');
  renderLesson();

}
// skip an exercise: now, or (forever) its card everywhere in lessons and drills
function lsSkip(forever) {
  if (!L || !L.cur) return;
  const ex = L.cur.ex, c = ex.kind === 'mission' ? null : (ex.card || null);
  if (forever && c) {
    lsIgn()[c.id] = Date.now(); saveHero();
    const keep = (arr, from) => arr.filter((e, i) => i <= from || e.kind === 'mission' || e.card !== c);
    const q = L.queue.length;
    if (L.idx < q) L.queue = keep(L.queue, L.idx); else L.speed = keep(L.speed, L.idx - q);
    toast('🚫 ' + c.keys.slice(0, 40) + ' is never asked again in lessons and drills');
  }
  L.cur.done = true;
  L.idx++;
  startEx();
}
function nextEx() {
  if (!L || !L.cur || !L.cur.done) return;
  L.idx++;
  startEx();
}

// what today's lesson is and why: shown at the start of the lesson and in the session focus
function lessonPlanText(p) {
  const pr = p.prof || {}, bits = [];
  if (p.fix.length) bits.push(p.fix.length + ' to fix');
  if (p.rewind && p.rewind.length) bits.push(p.rewind.length + ' to rewind');
  if (p.fresh.length) bits.push(p.fresh.length + ' new');
  if (p.can && p.can.length) bits.push(p.can.length + ' you can do');
  if (p.mix.length) bits.push(p.mix.length + ' from earlier');
  if (p.missions && p.missions.length) bits.push((p.missions[0].checkpoint ? 'the task of ' + p.missions[0].unitName + ': ' : 'a big task: ') + p.missions[0].title.toLowerCase());
  if (p.gate && !p.mixed) bits.push('new cards wait until you pass it');
  const head = pr.mode === 'consolidate' ? 'Consolidate today, ' + pr.why + ': fewer new cards, more fixing.' : pr.mode === 'stretch' ? 'Stretch today, ' + pr.why + ': one new card more.' : '';
  const what = p.kind === 'mission' ? '' : p.mixed ? mixedDecks().map(x => SUBJ_NAME[x]).join(', ') + ' together: ' : p.kind === 'pick' ? 'Your pick: ' : p.unit ? 'Unit ' + p.unit + ': ' : 'Today: ';
  return sent((head && ['auto', 'new', 'fix'].includes(p.kind) && !p.mixed ? head + ' ' : '') + what + bits.join(', ') + '.');
}

/* ------------------------------------------------------------------ the end */
function finishLesson() {
  L.finished = true;
  clearTimeout(L.hesT);
  document.body.classList.remove('running');
  const today = todayNum(), dur = Math.max(1, (performance.now() - (L.t0 || performance.now())) / 1000);
  // the schedule: a new card comes back tomorrow; a learned one moves by its first recall
  for (const c of L.pick.fresh) L.srs[c.id] = [1, today + 1, 0, 0];
  for (const c of L.pick.fix.concat(L.pick.mix, L.pick.rewind, L.pick.can)) {
    const r = L.rec[c.id], old = DB.srs[c.id];
    if (!r) continue;
    if (r.ok && old && old[1] > today) continue;   // right, but not due yet: it stays where it is
    L.srs[c.id] = grade(old, r.ok, r.ms <= speedTarget(c) * 1.4);
  }
  // one result per deck: a mixed lesson counts for nvim and for linux
  const decks = DECKS[L.deck] ? [L.deck] : Object.keys(L.tally).filter(d => DECKS[d]);
  if (!decks.length) decks.push('nvim');
  const ofDeck = (obj, d) => Object.fromEntries(Object.entries(obj).filter(([id]) => DECKS[d].cards.some(c => c.id === id)));
  let result = null, most = -1;
  for (const d of decks) {
    const t = DECKS[L.deck] ? { right: L.right, answered: L.answered } : L.tally[d];
    const r = {
      ts: Date.now(), mode: d, sub: 'lesson', unit: 'cpm', lesson: 1,
      wpm: r2((t.answered * (L.typedCards / Math.max(1, L.answered))) / (dur / 60)), raw: 0, acc: r2((t.right / Math.max(1, t.answered)) * 100), duration: r1(dur),
      chars: [t.right, t.answered, 0, 0], newCards: L.pick.fresh.filter(c => c.deck === d).length,
    };
    if (L.pick.mixed) r.mixed = 1;
    r.diff = L.diff;
    r.combo = L.best;
    award(r);
    // difficulty and combo: hard pays more, a clean streak pays extra (once per lesson)
    r.xp = Math.round(r.xp * (DIFF_XP[L.diff] || 1)) + (result ? 0 : L.comboXp || 0);
    if (!result) result = r;
    DB.results.push(r);
    const st = decks.length > 1 ? ofDeck(L.stats, d) : L.stats, sr = decks.length > 1 ? ofDeck(L.srs, d) : L.srs;
    mergeCounts(DB.vim, st);
    Object.assign(DB.srs, sr);
    postResult(r, { vim: st, srs: sr });
    if (t.answered > most) { most = t.answered; result = r; }
  }
  const xpAll = DB.results.slice(-decks.length).reduce((s, r) => s + (r.xp || 0), 0);
  // the result screen shows the whole lesson
  result = Object.assign({}, result, { chars: [L.right, L.answered, 0, 0], acc: r2((L.right / Math.max(1, L.answered)) * 100), newCards: L.pick.fresh.length, xp: xpAll });
  const same = DB.results.filter(r => r.mode === result.mode && r.sub === 'lesson');
  const cmp = { n: same.length, best: Math.max(0, ...same.map(r => r.wpm)), avg: mean(same.slice(-10).map(r => r.wpm)) };
  saveHero();
  const cards = pickCardsAll(L.pick).concat(...(L.pick.missions || []).map(m => m.steps.map(stepCard).filter(Boolean))).filter((c, i, a) => a.indexOf(c) === i);
  const summary = { cards: cards.map(c => ({ id: c.id, keys: c.keys, desc: c.desc, fresh: L.pick.fresh.includes(c), gained: L.gained[c.id] || [], world: worldOf(c) ? worldOf(c).sc.title : null, w: c.w || '' })), best: L.best, found: L.found, tried: L.tried, diff: L.diff, comboXp: L.comboXp || 0, missions: (L.pick.missions || []).map(m => ({ title: m.title, done: missionDone(m.id) })) };
  showResult(result, [], cmp, { lesson: summary });
}

/* ------------------------------------------------------------------ drawing */
const EX_LABEL = { mission: 'boss task', theory: 'new: how it works', world: 'in the real world', discover: 'your turn', guess: 'guess first', pair: 'tell them apart', refresh: 'refresh', intro: 'new command', meaning: 'understand', which: 'understand', gap: 'take it apart', recall: 'recall', apply: 'use it', speed: 'last round' };
function exampleEl(c, hideKeys) {
  const box = el('div', 'ls-example');
  const snip = (label, text, target, cls) => {
    const col = el('div', 'ls-col' + (cls ? ' ' + cls : ''));
    col.appendChild(el('span', 'ls-cap', label));
    const pre = el('pre', 'ls-snip');
    drawSnippet(pre, text, target);
    col.appendChild(pre);
    return col;
  };
  const mv = c.b != null && c.a != null ? motionOf(c) : null;
  if (mv) {
    // a cursor movement: the same text, so one picture with the cursor and the goal outlined
    box.appendChild(snip('move the cursor ' + mv.arrow + ' to the outlined spot', c.b, mv.to, 'motion'));
    if (!hideKeys) { box.appendChild(el('span', 'ls-arrow', '\u2192 ' + c.keys + ' \u2192')); box.appendChild(snip('after', c.a, null, 'goal')); }
  } else if (c.b != null && c.a != null && c.a !== c.b) {
    box.appendChild(snip('now', c.b));
    box.appendChild(el('span', 'ls-arrow', hideKeys ? '\u2192 ? \u2192' : '\u2192 ' + c.keys + ' \u2192'));
    box.appendChild(snip('goal', c.a, null, 'goal'));
  } else if (c.m) {
    const t = el('pre', 'ls-term');
    t.appendChild(el('span', 'ps', c.deck === 'c' ? '' : '$ '));
    t.appendChild(el('span', hideKeys ? 'hid' : 'cmd', hideKeys ? '▁▁▁' : c.keys));
    t.appendChild(document.createTextNode('\n' + c.m));
    box.appendChild(t);
  }
  return box;
}
function partsEl(c, hide) {
  if (!c.parts) return null;
  const box = el('div', 'ls-parts');
  for (const [k, t] of c.parts) {
    const s = el('span');
    s.appendChild(el('code', '', hide === k ? '?' : k));
    s.appendChild(document.createTextNode(' ' + t));
    box.appendChild(s);
  }
  return box;
}
function answerEl(cur) {
  const box = el('div', 'ls-answer');
  box.id = 'ls-answer';
  const ex = cur.ex, show = teachKind(ex.kind) || cur.reveal;
  const target = targetsOf(cur)[0];
  const typed = cur.typed;
  if (ex.kind === 'gap') {
    const g = gapOf(ex.card), [pre, post] = ex.card.keys.split(g.piece);
    box.appendChild(el('span', 'ctx', pre));
    const slot = el('span', 'slot');
    slot.appendChild(el('span', 'typed', typed.map(tokenChar).join('')));
    if (show) slot.appendChild(el('span', 'ghost', target.slice(typed.length).map(tokenChar).join('')));
    slot.appendChild(el('i', 'caret'));
    box.appendChild(slot);
    box.appendChild(el('span', 'ctx', post));
    return box;
  }
  const ac = cardOf(cur);
  if (ex.kind !== 'gap' && ac.raw) {
    box.classList.add('raw');
    box.appendChild(el('span', 'ps', ac.deck === 'c' ? '' : '$ '));
    box.appendChild(el('span', 'typed', typed.filter(t => t !== '<CR>').map(tokenChar).join('')));
    if (show) box.appendChild(el('span', 'ghost', target.slice(typed.length).filter(t => t !== '<CR>').map(tokenChar).join('')));
    box.appendChild(el('i', 'caret'));
    if (!typed.length && !show) box.appendChild(el('span', 'ph', ac.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(ac.keys) ? 'type the line of C' : 'type the command'));
    if (show) box.appendChild(el('span', 'enter', '↵'));
    return box;
  }
  box.classList.add('keys');
  target.forEach((t, i) => {
    const on = i < typed.length;
    if (!on && !show) return;
    box.appendChild(el('kbd', 'key' + (on ? ' on' : ' ghost'), tokenLabel(on ? typed[i] : t)));
  });
  box.appendChild(el('i', 'caret'));
  if (!typed.length && !show) box.appendChild(el('span', 'ph', 'press the keys'));
  return box;
}
// one line under the task that says exactly what to do and how to answer
function answerForm(c) {
  if (!c.raw && c.deck === 'tmux') return 'Press the keys: ctrl+b, let go, then the key. No enter at the end.';
  if (!c.raw && c.deck === 'linux') return 'Press the keys (ctrl and the letter together). No enter at the end.';
  if (!c.raw) return /<CR>$/.test(c.keys) ? 'Press the keys in nvim, normal mode. This one ends with enter.' : 'Press the keys in nvim, normal mode. No enter at the end.';
  if (c.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(c.keys)) return 'Type the line of C exactly, then press enter.';
  if (c.deck === 'tmux' && !/^tmux /.test(c.keys)) return 'Type the line for ~/.tmux.conf (or the tmux prompt), then press enter.';
  return 'Type the ' + (c.deck === 'git' && /^git /.test(c.keys) ? 'git ' : c.deck === 'tmux' ? 'tmux ' : '') + 'command, then press enter.';
}
const HOW = {
  theory: 'Read it, then press enter for your turn.', guess: 'Pick what you think it does: press a number or click.', meaning: 'Pick what it does: press a number or click.',
  which: 'Pick the command that did this: press a number or click.', pair: 'Pick the one that fits the task: press 1 or 2 or click.', gap: 'Type only the missing piece; the rest is there already. Then it checks by itself.',
};
function howEl(cur) {
  const ex = cur.ex, k = ex.kind, c = cardOf(cur);
  if (cur.done || teachKind(k)) return null;
  const pre = { discover: 'Try it yourself. ', mission: 'Your step. ', world: 'Your step in the story. ', apply: 'Do it. ', recall: 'From memory. ', speed: 'From memory. ' }[k] || '';
  const t = HOW[k] || pre + answerForm(c) + (k === 'discover' ? ' Wrong keys cost nothing here.' : '');
  const box = el('div', 'ls-how');
  box.appendChild(el('span', 'ico'));
  box.appendChild(el('span', 't', t));
  return box;
}
// easy: big tasks name the tool (the program, for git also the subcommand)
function toolEl(c) {
  if (L.diff !== 'easy' || !c.raw || (c.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(c.keys))) return null;
  const w = c.keys.split(' '), tool = w[0] === 'git' ? w.slice(0, 2).join(' ') : w[0] === 'sudo' ? w.slice(0, 2).join(' ') : w[0];
  const box = el('div', 'ls-data tool');
  box.appendChild(el('span', 'lbl', 'tool'));
  box.appendChild(el('code', '', tool));
  return box;
}
function renderLesson() {
  const root = $('#lesson');
  if (!root || !L) return;
  root.innerHTML = '';
  const cur = L.cur, ex = cur.ex, c = ex.kind === 'mission' ? cardOf(cur) : ex.card, total = lessonTotal();
  // the bar: how far, which part, a streak of right answers
  const top = el('div', 'ls-top');
  const bar = el('div', 'ls-bar');
  const fill = el('i');
  fill.style.width = Math.round((L.idx / total) * 100) + '%';
  bar.appendChild(fill);
  top.appendChild(bar);
  top.appendChild(el('span', 'ls-kind k-' + ex.kind + (ex.retry ? ' retry' : ''), ex.retry ? 'once more' : EX_LABEL[ex.kind]));
  top.appendChild(el('span', 'ls-lv lv-' + L.diff, L.diff));
  top.appendChild(comboEl());
  root.appendChild(top);
  // stuck or not worth it: skip it, or never ask it again
  if (!cur.done) {
    const sk = el('div', 'ls-skip');
    const s = el('button', 'btn small', ex.kind === 'mission' ? '⏭ skip this task' : '⏭ skip'); s.title = 'skip it now (it comes again another time)'; s.onclick = () => lsSkip(false);
    sk.appendChild(s);
    if (ex.kind !== 'mission' && ex.card) { const n = el('button', 'btn small', '🚫 don\'t ask again'); n.title = 'never ask this card again in lessons and drills'; n.onclick = () => lsSkip(true); sk.appendChild(n); }
    const bk = lsBackEl(() => renderLesson()); if (bk) sk.appendChild(bk);
    root.appendChild(sk);
  }
  if (L.idx < 2) root.appendChild(el('div', 'ls-plan', lessonPlanText(L.pick)));

  const body = el('div', 'ls-body');
  const ask = (t, sub) => { body.appendChild(namedEl('div', 'ls-ask', c, t)); if (sub) body.appendChild(el('div', 'ls-sub', sub)); };
  const ctxNote = !c.raw && c.ctx && c.ctx !== 'normal' ? CTX_HELP[c.ctx] : '';
  if (teachKind(ex.kind)) {
    const idea = conceptOf(c);
    if (idea && (cur.idea || ex.kind === 'refresh')) body.appendChild(ideaEl(c, idea));
    ask(c.desc, (ctxNote ? sent(ctxNote) + '. ' : '') + (c.w ? sent(c.w) : ''));
    body.appendChild(exampleEl(c, false));
    const pe = partsEl(c);
    if (pe) body.appendChild(pe);
    const why = typeof nameEl === 'function' ? nameEl(c) : null;
    if (why) body.appendChild(why);
    body.appendChild(el('div', 'ls-sub', ex.kind === 'refresh' ? 'This one keeps slipping, so here it is again, slowly. Read the parts, then type it once.' : 'Type it once to learn it.'));
    body.appendChild(answerEl(cur));
  } else if (ex.kind === 'discover') {
    const idea = conceptOf(c);
    if (idea && ex.refresh) body.appendChild(ideaEl(c, idea));
    ask(c.desc, (ctxNote ? sent(ctxNote) + '. ' : '') + (ex.refresh ? 'This one keeps slipping. Try it again; the hint shows its pieces.' : 'Your turn: do it yourself on the example. Wrong keys cost nothing here; shift + enter shows the pieces again.'));
    if (hasExample(c)) body.appendChild(exampleEl(c, true));
    body.appendChild(answerEl(cur));
  } else if (ex.kind === 'mission') {
    // a big task: the steps so far, yours, and what comes after
    const m = ex.mission;
    body.appendChild(bossEl(cur));
    body.appendChild(el('div', 'ls-sub', m.story + ' Each step gives you the goal and the names to use, not the command.'));
    const tr = el('div', 'ls-world');
    m.steps.forEach((st, j) => {
      if (j > cur.step && !cur.done) return;
      const sc = stepCard(st), row = el('div', 'wstep' + (j === cur.step && !cur.done ? ' me' : ''));
      const say = el('div', 'say');
      say.appendChild(el('span', 'tag ' + (st[1] || 'app'), st[1] ? (st[1] === 'c' ? 'C' : st[1]) : 'the app does'));
      if (j === cur.step && !cur.done) say.appendChild(el('span', 'me-tag', 'your step'));
      say.appendChild(document.createTextNode(' ' + st[0]));
      row.appendChild(say);
      if (j === cur.step && !cur.done) { const de = sc ? dataEl(sc, st[0]) : null; if (de) row.appendChild(de); const tl = sc ? toolEl(sc) : null; if (tl) row.appendChild(tl); row.appendChild(answerEl(cur)); }
      else {
        const cmd = el('div', 'cmd');
        if (!sc || sc.raw) cmd.appendChild(el('code', '', (st[1] === 'linux' ? '$ ' : '') + st[2]));
        else cmd.appendChild(keysEl(sc));
        const k = m.steps.slice(0, j + 1).filter(stepCard).length - 1;
        if (sc && j < cur.step && cur.okSteps[k] === false) cmd.appendChild(el('small', 'muted', '  with help'));
        row.appendChild(cmd);
      }
      tr.appendChild(row);
    });
    if (!cur.done) {
      const left = m.steps.slice(cur.step + 1).filter(stepCard).length;
      if (left) tr.appendChild(el('div', 'wmore', left + ' more ' + (left === 1 ? 'step' : 'steps') + ' after this one'));
    }
    body.appendChild(tr);
  } else if (ex.kind === 'theory') {
    // how it works: the idea of the unit, the pieces, an example with the keys, where you use it
    const idea = conceptOf(c);
    if (idea && cur.idea) body.appendChild(ideaEl(c, idea));
    ask(c.desc, ctxNote ? sent(ctxNote) + '.' : '');
    const bl = el('div', 'ls-blocks');
    for (const [k, t] of blocksOf(c)) {
      const b = el('div', 'blk');
      b.appendChild(el('code', '', k));
      b.appendChild(el('span', '', t));
      bl.appendChild(b);
    }
    body.appendChild(bl);
    if (blocksOf(c).length > 1) body.appendChild(el('div', 'ls-sub', 'Say it as: ' + sayAs(c) + '.'));
    if (hasExample(c)) body.appendChild(exampleEl(c, false));
    if (c.w) body.appendChild(el('div', 'ls-sub', 'You use it when: ' + c.w));
    const go = el('button', 'btn primary', 'got it, my turn');
    go.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
    go.onclick = () => { cur.done = true; nextEx(); };
    body.appendChild(go);
  } else if (ex.kind === 'world') {
    // a real situation: the steps before are done, yours is blank, the rest shows after
    const w = worldOf(c);
    ask('In the real world: ' + w.sc.title, w.sc.setting);
    const tr = el('div', 'ls-world');
    w.sc.steps.forEach((st, j) => {
      if (j > w.i && !cur.done) return;
      const row = el('div', 'wstep' + (j === w.i ? ' me' : j > w.i ? ' after' : ''));
      const say = el('div', 'say');
      if (j === w.i && !cur.done) say.appendChild(el('span', 'me-tag', 'your step'));
      say.appendChild(document.createTextNode(st[0]));
      row.appendChild(say);
      if (j === w.i && !cur.done) { const de = dataEl(c, st[0]); if (de) row.appendChild(de); const tl = toolEl(c); if (tl) row.appendChild(tl); row.appendChild(answerEl(cur)); }
      else {
        const cmd = el('div', 'cmd');
        if (DECKS[c.deck].raw) cmd.appendChild(el('code', '', (c.deck === 'c' ? '' : '$ ') + st[1]));
        else cmd.appendChild(keysEl(cmdCard(c.deck, st[1])));
        row.appendChild(cmd);
      }
      if (st[2] && (j < w.i || cur.done)) row.appendChild(el('pre', 'out', st[2]));
      tr.appendChild(row);
    });
    if (!cur.done && w.i < w.sc.steps.length - 1) tr.appendChild(el('div', 'wmore', (w.sc.steps.length - 1 - w.i) + ' more steps after yours'));
    body.appendChild(tr);
  } else if (ex.kind === 'guess') {
    ask('New command. What do you think it does?', 'You know its pieces. Work it out: a wrong guess costs nothing.');
    const k = el('div', 'ls-big');
    k.appendChild(keysEl(c));
    body.appendChild(k);
  } else if (ex.kind === 'pair') {
    ask('Which one: ' + c.desc + '?', 'These two are easy to mix up.' + (ctxNote ? ' ' + sent(ctxNote) + '.' : ''));
  } else if (ex.kind === 'meaning') {
    ask('What does this do?');
    const k = el('div', 'ls-big');
    k.appendChild(keysEl(c));
    body.appendChild(k);
  } else if (ex.kind === 'which') {
    ask('Which command did this?', 'Look at the example, then pick the command.');
    body.appendChild(exampleEl(c, true));
  } else if (ex.kind === 'gap') {
    const g = gapOf(c);
    ask('Fill the gap: ' + c.desc, 'The missing piece means: ' + g.means + '.');
    body.appendChild(answerEl(cur));
  } else if (ex.kind === 'recall' || ex.kind === 'speed') {
    ask(cur.inst.desc, ctxNote ? sent(ctxNote) + '.' : ex.kind === 'speed' ? 'Once more from memory. Take your time.' : '');
    body.appendChild(answerEl(cur));
  } else if (ex.kind === 'apply') {
    if (c.b != null && c.a != null && c.a !== c.b) {
      ask('Make the left look like the right. One command.', ctxNote ? sent(ctxNote) + '.' : '');
      body.appendChild(exampleEl(c, true));
    } else {
      ask(c.w ? 'The situation: ' + sent(c.w) : 'You need this:', (c.w ? 'Your task: ' + sent(cur.inst ? cur.inst.desc : c.desc) + '. ' : '') + 'Type the command that does it.' + (hasExample(c) ? ' This is what you want to see:' : ''));
      const de = dataEl(c, c.w);
      if (de) body.appendChild(de);
      if (hasExample(c)) body.appendChild(exampleEl(c, true));
    }
    body.appendChild(answerEl(cur));
  }
  // what exactly to do here, in one line, right where you answer
  const how = howEl(cur);
  if (how) body.appendChild(how);
  // the choices
  if (cur.opts) {
    const box = el('div', 'ls-opts' + (ex.kind === 'which' ? ' mono' : ''));
    cur.opts.forEach((o, i) => {
      const b = el('button', 'ls-opt' + (cur.done ? (o.right ? ' right' : cur.choice === i ? ' wrong' : ' dim') : ''));
      b.appendChild(el('kbd', '', String(i + 1)));
      b.appendChild(el('span', '', o.text));
      b.onclick = () => lessonChoose(i);
      box.appendChild(b);
    });
    body.appendChild(box);
  }
  // what the wrong key did, and the help you asked for
  if (cur.wrong && !cur.done) {
    const w = el('div', 'ls-wrong');
    if (cur.wrong.keys) { cur.wrong.keys.forEach(t => w.appendChild(el('kbd', 'key small', tokenLabel(t)))); w.appendChild(document.createTextNode(' ')); }
    w.appendChild(document.createTextNode(cur.wrong.text + '. Try again' + (cur.hint < 1 ? '.' : ', with the hint below.')));
    body.appendChild(w);
  }
  if (cur.diff && !cur.done) body.appendChild(diffEl(cur.diff));
  if (!cur.done && cur.hint >= 1 && typedKind(ex.kind) && !teachKind(ex.kind)) {
    const h = el('div', 'ls-hint');
    h.appendChild(el('span', 'lbl', cur.hint >= 3 ? 'the answer is in the box' : 'hint ' + cur.hint + ' of 3'));
    const pieces = () => {
      const bl = el('div', 'ls-blocks small');
      for (const [k, t] of blocksOf(c)) { const b = el('div', 'blk'); b.appendChild(el('code', '', k)); b.appendChild(el('span', '', t)); bl.appendChild(b); }
      return bl;
    };
    if (ex.kind === 'discover') {
      // right after the theory: the pieces with their keys. put them together
      h.appendChild(el('p', '', 'The pieces, put them together' + (blocksOf(c).length > 1 ? ' (' + sayAs(c) + ')' : '') + ':'));
      h.appendChild(pieces());
    } else {
      h.appendChild(el('p', '', nudgeOf(c)));
      // an example helps more than words, if it is not on screen already
      if (!['apply', 'which', 'world'].includes(ex.kind) && hasExample(c)) h.appendChild(exampleEl(c, true));
      if (cur.hint >= 2) { h.appendChild(el('p', '', 'The pieces:')); h.appendChild(pieces()); }
    }
    if (cur.hint >= 2) h.appendChild(el('p', 'shape', cur.hint >= 3 ? 'Type it now; it comes back later.' : 'The shape: ' + lsShapeOf(cur)));
    body.appendChild(h);
  }
  if (!cur.done && typedKind(ex.kind) && !teachKind(ex.kind) && cur.hint < 3) {
    const h = el('button', 'ls-reveal', cur.hint === 0 ? (ex.kind === 'discover' ? 'show me the pieces' : 'need a hint?') : cur.hint === 1 ? (ex.kind === 'discover' ? 'show me the shape' : 'show me the pieces') : 'show me the answer');
    h.insertAdjacentHTML('beforeend', ' <kbd>shift</kbd> + <kbd>enter</kbd>');
    h.onclick = lessonHint;
    body.appendChild(h);
  }
  root.appendChild(body);
  if (cur.done) root.appendChild(feedbackEl(cur));
}
// the banner after an answer: right or not yet, and why
function feedbackEl(cur) {
  const ex = cur.ex, c = ex.card, right = !!cur.right;
  if (ex.kind === 'mission') {
    const box = el('div', 'ls-feed ok'), okN = cur.okSteps.filter(Boolean).length;
    const head = el('div', 'ls-fhead');
    const cp = ex.mission.checkpoint, pass = okN / Math.max(1, cur.okSteps.length) >= cpPass(L.diff);
    head.appendChild(el('b', '', cp ? (pass ? 'boss defeated: checkpoint passed' : 'the boss escaped: not passed yet') : okN === cur.okSteps.length ? 'boss defeated, all by yourself' : 'boss defeated'));
    head.appendChild(el('span', 'ms', okN + ' of ' + cur.okSteps.length + ' steps without the shape or the answer'));
    box.appendChild(head);
    box.appendChild(el('p', 'w', cp ? (pass ? 'You used ' + ex.mission.unitName + ' for real. New cards in ' + SUBJ_NAME[ex.mission.deck] + ' are open again.'
      : 'You need ' + Math.ceil(cpPass(L.diff) * cur.okSteps.length) + ' of ' + cur.okSteps.length + ' steps on your own. Practise the steps that needed help, then try again: the task stays at the top until you pass it.')
      : 'This is what real work looks like: small commands, one after the other, across the shell and the editor.'));
    if (cp && !pass) box.className = 'ls-feed bad';
    const go = el('button', 'btn primary', L.idx + 1 >= lessonTotal() ? 'finish' : 'continue');
    go.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
    go.onclick = nextEx;
    box.appendChild(go);
    return box;
  }
  const box = el('div', 'ls-feed ' + (right ? 'ok' : 'bad'));
  const head = el('div', 'ls-fhead');
  const yay = ['right', 'nice', 'exactly', 'clean', 'yes'][L.idx % 5];
  head.appendChild(el('b', '', ex.kind === 'discover' ? (cur.hint === 0 && !cur.errors ? 'you found it yourself' : cur.hint <= 1 ? 'found it' + (cur.hint ? ', with a nudge' : '') : 'now you know it') : ex.kind === 'intro' ? 'learned' : ex.kind === 'refresh' ? 'refreshed' : ex.kind === 'guess' ? (right ? 'worked it out' : 'not quite: here is how it works') : right ? yay : 'not yet'));
  const gained = (L.gained[c.id] || []).filter(k => mcKind(ex.kind) ? k === 'know' : ex.kind === 'recall' ? k === 'recall' : ex.kind === 'speed' ? k === 'fluent' : k === 'apply');
  if (cur.right && gained.length) head.appendChild(el('span', 'gain', '+ ' + MAST_NAMES.find(m => m[0] === gained[0])[1]));
  box.appendChild(head);
  if (ex.kind !== 'speed' || !right) {
    const row = el('div', 'ls-fbody');
    const k = el('span', 'k');
    k.appendChild(keysEl(c));
    row.appendChild(k);
    row.appendChild(el('span', 'd', c.desc));
    box.appendChild(row);
    const pe = partsEl(c);
    if (pe && !teachKind(ex.kind)) box.appendChild(pe);
    if (ex.kind === 'discover' && c.w) box.appendChild(el('p', 'w', 'You use it when: ' + c.w));
    if (ex.kind === 'world') box.appendChild(el('p', 'w', 'That is how it shows up for real: ' + worldOf(c).sc.title.toLowerCase() + '.'));
    // tell them apart: what the other one does
    if (ex.kind === 'pair') { const x = pairOf(c); if (x) box.appendChild(el('p', 'w', 'The other one, ' + x.keys + ', does this: ' + x.desc + '.')); }
    if (!right && c.w) box.appendChild(el('p', 'w', 'Use it for: ' + c.w));
    // a wrong pick: what the one you chose does
    if (!right && cur.opts && cur.choice != null && ex.kind !== 'pair') {
      const o = cur.opts[cur.choice], other = DECKS[c.deck].cards.find(x => x.id === o.id);
      if (other) box.appendChild(el('p', 'w', 'You picked ' + other.keys + ': ' + other.desc + '.'));
    }
    const idea = conceptOf(c);
    if (idea && (mcKind(ex.kind) || !right)) box.appendChild(el('p', 'rule', idea.rule));
  }
  const go = el('button', 'btn primary', L.idx + 1 >= lessonTotal() ? 'finish' : 'continue');
  go.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
  go.onclick = nextEx;
  box.appendChild(go);
  return box;
}
// on the result screen: what each card got
function lessonEl(box, s) {
  const wrap = el('div', 'ls-sum');
  for (const m of s.missions || []) if (m.done) wrap.appendChild(el('div', 'ls-mdone', 'Big task: ' + m.title + ', ' + m.done.ok + ' of ' + m.done.n + ' steps on your own.'));
  if (s.diff) {
    const g = el('div', 'ls-game');
    const chip = (b, t) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', t)); g.appendChild(x); };
    chip(s.diff, 'difficulty' + (DIFF_XP[s.diff] > 1 ? ' · x' + DIFF_XP[s.diff] + ' xp' : ''));
    chip('x' + comboMult(s.best) + ' · ' + s.best, 'best combo');
    if (s.comboXp) chip('+' + s.comboXp + ' xp', 'combo bonus');
    if (s.tried) chip(s.found + ' / ' + s.tried, 'new ones found yourself');
    wrap.appendChild(g);
  }
  wrap.appendChild(el('div', 'x-lbl', 'what you can do now'));
  for (const c of s.cards) {
    const row = el('div', 'ls-srow');
    row.appendChild(el('code', 'chip', c.keys));
    const d = el('span', 'd', c.desc + (c.fresh ? ' (new)' : ''));
    if (c.world || c.w) d.appendChild(el('small', 'real', c.world ? 'in practice: ' + c.world.toLowerCase() : 'in practice: ' + c.w));
    row.appendChild(d);
    const pips = el('span', 'ls-pips');
    const m = mastOf(c.id);
    for (const [k, name] of MAST_NAMES) {
      const p = el('i', (m & MAST[k] ? 'on' : '') + (c.gained.includes(k) ? ' new' : ''), name);
      pips.appendChild(p);
    }
    row.appendChild(pips);
    wrap.appendChild(row);
  }
  wrap.appendChild(el('p', 'muted', 'Understood: you knew what it does. Recalled: you typed it from the task. Applied: you used it on an example. Fluent: it came without having to think about it (noted quietly, never a failure). New cards come back tomorrow.'));
  box.appendChild(wrap);
}
// a unit on the learn page: how much of it you understand, recall, apply and type fluently
function unitMastery(u) {
  const n = u.cards.length || 1;
  return MAST_NAMES.map(([k, name]) => [name, u.cards.filter(c => mastOf(c.id) & MAST[k]).length / n]);
}

/* ------------------------------------------------------------------ choose your lesson (learn page) */
// pick what to learn: new, rewind, shaky, i can do, or mixed. a suggestion is ticked; click cards
// to change it. new cards show what they do, not the keys, so you can still find them yourself.
const PICKS = {};
function pickCandidates(name, tab) {
  const deck = DECKS[name], t = todayNum(), box = c => (srsOf(c) || [0])[0];
  if (tab === 'new') return deck.cards.filter(c => !srsOf(c) && !c.own).slice(0, 12);
  if (tab === 'rewind') return deck.cards.filter(c => srsOf(c) && box(c) <= 2).sort((a, b) => srsOf(a)[1] - srsOf(b)[1]).slice(0, 16);
  if (tab === 'fix') return troubleCards(deck).map(x => x.c).slice(0, 16);
  if (tab === 'can') return deck.cards.filter(c => box(c) >= 3).sort((a, b) => mastCount(a.id) - mastCount(b.id)).slice(0, 24);
  return pickCardsAll(lessonPick(name, { kind: 'auto', size: 'normal' }));
}
function lessonPicker(name) {
  const st = PICKS[name] || (PICKS[name] = { tab: 'auto', sel: null, own: false });
  const wrap = el('div', 'pick-lesson');
  const tabs = el('div', 'pick-tabs');
  tabs.appendChild(el('span', 'lbl', 'or choose:'));
  for (const [id, label] of LESSON_KINDS) {
    const b = el('button', 'chip-btn' + (st.tab === id ? ' on' : ''), label);
    b.onclick = () => { st.tab = id; st.sel = null; st.own = false; renderLearn(); };
    tabs.appendChild(b);
  }
  wrap.appendChild(tabs);
  const kind = LESSON_KINDS.find(k => k[0] === st.tab);
  const cands = pickCandidates(name, st.tab);
  if (!st.sel) st.sel = new Set(pickCardsAll(lessonPick(name, { kind: st.tab, size: 'normal' })).map(c => c.id).filter(id => cands.some(c => c.id === id)).slice(0, 8));
  wrap.appendChild(el('div', 'pick-what', sent(kind[2]) + '. ' + (cands.length ? 'Ticked: a suggestion. Click to change, up to 8.' : 'Nothing here yet.')));
  if (cands.length) {
    const chips = el('div', 'chips2');
    for (const c of cands) {
      const on = st.sel.has(c.id), fresh = !srsOf(c);
      const chip = el('button', 'cchip pick ' + cardStatus(c) + (on ? ' on' : ''), fresh ? c.desc : c.keys);
      chip.title = fresh ? 'new: you will find the keys yourself' : c.desc;
      chip.onclick = () => {
        if (on) st.sel.delete(c.id); else if (st.sel.size < 8) st.sel.add(c.id); else { toast('at most 8 cards in one lesson'); return; }
        st.own = true;
        renderLearn();
      };
      chips.appendChild(chip);
    }
    wrap.appendChild(chips);
    const go = el('button', 'btn small primary', 'start lesson with ' + st.sel.size + (st.sel.size === 1 ? ' card' : ' cards'));
    go.disabled = !st.sel.size;
    go.onclick = () => startDrill('lesson', st.own || st.tab === 'auto'
      ? { deck: name, kind: 'pick', ids: [...st.sel], unit: null, size: 'normal' }
      : { deck: name, kind: st.tab, unit: null, size: 'normal', ids: null });
    wrap.appendChild(go);
  }
  return wrap;
}

/* ------------------------------------------------------------------ learn page: together, and big tasks */
function mixedCard() {
  const card = el('div', 'card learn-card');
  const h = el('h3', '', mixedDecks().map(x => SUBJ_NAME[x]).join(' + ') + ' together');
  card.appendChild(h);
  const nl = el('div', 'next-lesson');
  const t = el('div');
  t.appendChild(el('b', '', 'Mixed lesson'));
  t.appendChild(el('span', '', 'A short lesson from each deck (git once you started it, C on the C route), then one boss task that uses them together.'));
  nl.appendChild(t);
  const b = el('button', 'btn primary', 'start mixed lesson');
  b.onclick = () => startDrill('lesson', { deck: 'mixed', kind: 'auto', unit: null, size: 'normal', ids: null });
  nl.appendChild(b);
  card.appendChild(nl);
  card.appendChild(el('div', 'learn-sum', 'Big tasks: a real job in several steps. You get the goal of each step, not the command. They open when you know about half of their steps.'));
  const list = el('div', 'missions');
  for (const m of MISSIONS_ALL()) {
    const k = missionKnown(m), d = missionDone(m.id), open = k >= 0.5;
    const row = el('div', 'mrow' + (open ? '' : ' locked'));
    const info = el('div');
    info.appendChild(el('b', '', m.title));
    info.appendChild(el('span', '', m.story));
    row.appendChild(info);
    const decks = [...new Set(m.steps.map(st => st[1]).filter(Boolean))];
    row.appendChild(el('span', 'mdecks', decks.map(x => (x === 'c' ? 'C' : x)).join(' + ')));
    row.appendChild(el('span', 'mknown', Math.round(k * 100) + '% known' + (d ? ' · done ' + d.ok + '/' + d.n : '')));
    const go = el('button', 'btn small' + (open ? ' primary' : ''), open ? (d ? 'again' : 'start') : 'learn more first');
    go.disabled = !open;
    go.onclick = () => startDrill('lesson', { deck: 'mixed', kind: 'mission', mission: m.id, unit: null, size: 'normal', ids: null });
    row.appendChild(go);
    list.appendChild(row);
  }
  card.appendChild(list);
  return card;
}

/* ------------------------------------------------------------------ the data of a task */
// a task that expects exact names and values has to give them: the directory demo, the file notes.txt,
// line 42, the pattern foo. taken from the card (what the keys contain that its task also names),
// never the command itself.
const OPS = new Set(['|', '||', '&&', '>', '>>', '2>', '2>&1', '&', ';', '{}', '+', 'do', 'done', 'then']);
const CMD_AFTER = new Set(['|', '||', '&&', 'sudo', 'xargs', 'watch', 'time', 'nohup', 'exec']);
const SUBCMD = new Set(['install', 'restart', 'status', 'start', 'stop', 'enable', 'disable', 'reload', 'new', 'attach', 'test', 'commit', 'push', 'pull', 'add', 'run']);
const C_WORDS = new Set(['int', 'char', 'double', 'float', 'long', 'short', 'unsigned', 'signed', 'void', 'const', 'static', 'struct', 'typedef', 'enum', 'return', 'if', 'else', 'while', 'for', 'do', 'switch', 'case', 'break', 'continue', 'default', 'goto', 'sizeof', 'size_t', 'include', 'define', 'ifndef', 'endif', 'NULL', 'EOF']);
function dataOf(c) {
  const desc = ' ' + String(c.desc).toLowerCase() + ' ';
  const has = w => !!w && new RegExp('(^|[^\\w.])' + escRe(String(w).toLowerCase()) + '($|[^\\w])').test(desc);
  const out = [];
  const add = w => { if (w && !out.includes(w)) out.push(w); };
  const k = c.keys;
  if (!c.raw) {
    // nvim: counts, the character after f t r m q @ ' ` ", and the words of a : / ? command
    for (const m of k.matchAll(/\d+/g)) if (has(m[0])) add(m[0]);
    const ex = /^[:/?]/.test(k);
    if (!ex) k.replace(/[fFtTrmq@'`"]([^<\s\d:])/g, (x, ch) => { if (has(ch)) add(ch); return x; });
    // a : command: its words, but not the name of the command itself
    if (ex) k.slice(1).replace(/<CR>$/, '').split(/[^\w.]+/).forEach((t, i) => { if ((i > 0 || k[0] !== ':') && t.length >= 2 && has(t)) add(t); });
    return out;
  }
  const shell = c.deck !== 'c' || /^(gcc|\.\/|gdb|make)/.test(k);
  if (!shell) {
    // C: names and values the task talks about, string and character literals, numbers
    for (const m of k.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|([A-Za-z_]\w*(?:\.\w+)?)|(\d+(?:\.\d+)?)/g)) {
      const str = m[1] != null ? m[1] : m[2];
      if (str != null) { if (!/^%/.test(str)) add(str); continue; }
      if (m[3] && !C_WORDS.has(m[3])) { if (has(m[3])) add(m[3]); else if (m[3].includes('.')) for (const t of m[3].split('.')) if (has(t)) add(t); }
      if (m[4] && has(m[4])) add(m[4]);
    }
    return out;
  }
  if (/^git /.test(k)) return gitData(k, has, add, out);
  // the shell: the names, files, users, hosts, ports and numbers; not the programs and not the options
  const words = k.split(/\s+/);
  let quoted = false;
  words.forEach((w, i) => {
    const prev = words[i - 1] || '';
    // inside a quoted program (sed, awk): only the plain words the task names
    const q = (w.match(/'/g) || []).length;
    if (quoted || /^'/.test(w)) {
      if (q % 2) quoted = !quoted;
      for (const t of w.split(/[^\w.]+/)) if (t.length >= 2 && has(t) && !['print', 'BEGIN', 'END', 'printf'].includes(t)) add(t);
      return;
    }
    if (i === 0 || OPS.has(w) || /^-/.test(w)) return;
    if (SUBCMD.has(w) || w === words[0]) return;   // restart, install, new, the program again: part of the command
    if (CMD_AFTER.has(prev) && !has(w.replace(/^\.\//, '')) && !has(w)) return;   // a program after a pipe or sudo is part of the answer
    const bare = w.replace(/^["(]+|[");,]+$/g, '').replace(/^:/, '');
    if (!bare) return;
    const fileLike = (/[.\/@~*]/.test(bare) || /^\d+$/.test(bare)) && !/^\.\.?$/.test(bare) && bare !== '*' && !/^[+$]/.test(bare);
    if (fileLike || has(bare) || /^-[osupt]$/.test(prev)) { add(bare); return; }
    for (const t of bare.split(/[^\w.-]+/)) if (t.length >= 2 && has(t)) add(t);
  });
  return out;
}
// git: the names after the command (files, branches, remotes, tags, hashes, urls, messages).
// not the subcommands, not the options, and not the ref syntax (HEAD~1, HEAD@{1}): that is what you learn
const GIT_SUB2 = new Set(['pop', 'apply', 'list', 'start', 'bad', 'good', 'reset', 'add', 'update', 'drop', 'show']);
function gitData(k, has, add, out) {
  const toks = k.match(/"[^"]*"|'[^']*'|\S+/g) || [];
  let i = 2;
  if (['stash', 'bisect', 'remote', 'worktree', 'submodule'].includes(toks[1]) && GIT_SUB2.has(toks[2])) i = 3;
  const config = toks[1] === 'config';
  for (; i < toks.length; i++) {
    let t = toks[i];
    if (/^--?\w[\w-]*=/.test(t)) t = t.slice(t.indexOf('=') + 1);   // --author="Ada": the value
    else if (/^-/.test(t)) continue;
    const bare = t.replace(/^["']|["']$/g, '');
    if (!bare || bare === '.' || bare === '-') continue;
    if (/^HEAD|@\{|^%/.test(bare) && !has(bare)) continue;
    if (config && !has(bare)) continue;   // setting names and values: knowledge, unless the task names them
    add(bare);
  }
  return out;
}
// names (files, sessions, branches, values) in a task or a command get their own look, so you see
// at once what is a name you choose and what is the command itself
function namesOf(c) {
  if (!c) return [];
  try { return dataOf(c.desc ? c : (c.base || c)).map(String).filter(Boolean); } catch (e) { return []; }
}
function markNames(text, names) {
  const frag = document.createDocumentFragment(), s = String(text == null ? '' : text);
  const ns = [...new Set(names)].sort((a, b) => b.length - a.length);
  if (!ns.length) { frag.appendChild(document.createTextNode(s)); return frag; }
  const re = new RegExp('(^|[^\\w.])(' + ns.map(escRe).join('|') + ')(?=$|[^\\w])', 'gi');
  let last = 0, m;
  while ((m = re.exec(s))) {
    const at = m.index + m[1].length;
    if (at > last) frag.appendChild(document.createTextNode(s.slice(last, at)));
    frag.appendChild(el('span', 'nm', m[2]));
    last = at + m[2].length;
    re.lastIndex = last;
  }
  frag.appendChild(document.createTextNode(s.slice(last)));
  return frag;
}
function namedEl(tag, cls, c, text) { const n = el(tag, cls); n.appendChild(markNames(text, namesOf(c))); return n; }
// the chips under a task: what to use. skips what the task text already says
function dataEl(c, text) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  const d = dataOf(c).filter(w => !new RegExp('(^|[^\\w.])' + escRe(w.toLowerCase()) + '($|[^\\w])').test(t));
  if (!d.length) return null;
  const box = el('div', 'ls-data');
  box.appendChild(el('span', 'lbl', 'use'));
  for (const w of d) box.appendChild(el('code', '', w));
  return box;
}
