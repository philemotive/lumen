// typeahead: lean back. learning without typing, for the couch or the bed: a mouse, a touchpad or
// four keys are enough. built on what learning research says works best:
//   guess first (pretesting)       a guess before the answer makes the answer stick, even a wrong one
//   recall before recognising      think of the answer before the choices appear (the testing effect)
//   say how sure you are           sure but wrong is a surprise you remember (hypercorrection);
//                                  a lucky guess does not count as known (metacognition, calibration)
//   build, do not only pick        tap the pieces of a command in order: producing beats recognising
//   take it apart, explain it      what does this piece do? (elaboration, self-explanation)
//   run it in your head            what will you see? (mental simulation)
//   spacing and mixing             a card comes back a few questions later, mixed with others
//   sleep on it                    tonight's misses are checked again tomorrow (consolidation)
'use strict';

let LB = null;
const LB_SEL = { deck: 'all', focus: 'auto', size: 'normal', ids: null };
const LB_SIZE = { short: 5, normal: 8, long: 12 };
const LB_FREE = new Set(['concept', 'predict', 'teach']);
const LB_KIND = { concept: 'the idea', predict: 'guess first', teach: 'new', meaning: 'what does it do?', which: 'which one?', piece: 'take it apart',
  output: 'run it in your head', bug: 'spot the mistake', build: 'build it', pair: 'tell them apart' };
const LB_CONF = [['sure', 'sure'], ['think', 'think so'], ['guess', 'guessed']];
const lbOpt = k => lsGet('lean.' + k, k === 'conf' ? '1' : '0') === '1';
const lbSetOpt = (k, on) => lsSet('lean.' + k, on ? '1' : '0');

/* ------------------------------------------------------------------ the challenge: always at your level */
// a level that follows you through the round: right answers push it up, misses pull it down, so
// you end up at the share of right answers the difficulty aims for (a weighted up-down staircase).
// easy aims at about 85% right, medium at 72%, hard at 55%: hard is meant to feel hard.
// the level decides how many choices there are, how alike the wrong ones look, whether the choices
// stay hidden until you have the answer, how many pieces do not belong, and whether a command shown
// as "one piece wrong" might be right after all. it is kept per difficulty and subject.
const LB_TARGET = { easy: 0.85, medium: 0.72, hard: 0.55 };
const LB_RANGE = { easy: [0, 2.2], medium: [0.5, 3.6], hard: [2, 5] };
const LB_START = { easy: 0.6, medium: 1.6, hard: 3.2 };
const lbLvlKey = (diff, sel) => 'lean.lvl.' + diff + '.' + sel;
function lbLvlOf(diff, sel) {
  const v = parseFloat(lsGet(lbLvlKey(diff, sel), ''));
  const [lo, hi] = LB_RANGE[diff];
  return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : LB_START[diff];
}
function lbFx(lvl) {
  return {
    n: lvl < 1 ? 3 : lvl < 2.5 ? 4 : lvl < 4 ? 5 : 6,
    close: lvl >= 2,                 // the wrong choices are the closest look-alikes
    think: lvl >= 1.5,               // known cards: choices hidden until you have the answer
    thinkAll: lvl >= 3,              // every card
    extra: Math.round(1 + lvl * 1.2), // pieces that do not belong
    none: lvl >= 2.5,                // "spot the mistake" may have none
    produce: lvl >= 3,               // fewer picks of a meaning, more naming and building
  };
}
// how much two commands look alike: look-alikes from the confusion list, the same program, shared
// pieces, the same length; for meanings also shared words
function lbSim(c, x, field) {
  let s = 0;
  if ((DECKS[c.deck].rel[c.id] || []).includes(x)) s += 5;
  if (x.unit === c.unit) s += 1.5;
  if (srsOf(x)) s += 1;
  const a = tilesOf(c), b = tilesOf(x);
  if (a[0] === b[0]) s += 2;
  s += a.filter(t => b.includes(t)).length * 1.5 - Math.abs(a.length - b.length) * 0.5;
  if (field === 'desc') {
    const wa = new Set(String(c.desc).toLowerCase().split(/\W+/).filter(w => w.length > 3));
    s += String(x.desc).toLowerCase().split(/\W+/).filter(w => wa.has(w)).length * 2;
  }
  return s;
}
const lbAlike = (c, field, close) => DECKS[c.deck].cards.filter(x => x.id !== c.id)
  .map(x => ({ x, s: lbSim(c, x, field) + Math.random() * (close ? 1 : 6) })).sort((a, b) => b.s - a.s).map(o => o.x);

/* ------------------------------------------------------------------ pieces of a command */
// a shell or C line is made of words (a quoted string stays one); an nvim command of keys
const wordsOf = k => k.match(/"[^"]*"|'[^']*'|\S+/g) || [];
const tilesOf = c => (c.raw ? wordsOf(c.keys) : vimTokens(c.keys).filter(t => t !== '<CR>'));
const tileText = (c, t) => (c.raw ? t : tokenLabel(t));
const sameTiles = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isData = (c, w) => dataOf(c).includes(w.replace(/^["']|["']$/g, ''));
function lbAnswers(c) {
  return [tilesOf(c)].concat((c.altKeys || []).map(a => tilesOf({ raw: c.raw, keys: a })));
}
// the command drawn as code: words for the shell, keys for nvim
function cmdEl(c, keys) {
  const k = keys == null ? c.keys : keys;
  if (c.raw) {
    const box = el('code', 'lb-cmd raw');
    if (c.deck !== 'c' || /^(gcc|\.\/|gdb|make)/.test(k)) box.appendChild(el('span', 'ps', '$ '));
    if (typeof cmdWords === 'function') cmdWords(box, k, namesOf(c)); else box.appendChild(document.createTextNode(k));
    return box;
  }
  const box = el('span', 'lb-cmd keys');
  for (const t of vimTokens(k)) box.appendChild(el('kbd', '', tokenLabel(t)));
  return box;
}

// a version of the command with one piece wrong: a real look-alike first, else one word swapped
// for a word another command of the same program has in that place. never a data value (that
// would be too easy: the task names it) and never a valid way to write it
function bugOf(c) {
  const deck = DECKS[c.deck], mine = tilesOf(c);
  // a shell line needs three words: in "git init" only the second one could be wrong, too easy
  if (mine.length < (c.raw ? 3 : 2) || mine.length > 9) return null;
  const ok = new Set(lbAnswers(c).map(t => t.join('\u0001')));
  const oneOff = x => {
    if (x.id === c.id || x.desc === c.desc) return -1;
    const t = tilesOf(x);
    if (t.length !== mine.length || ok.has(t.join('\u0001'))) return -1;
    const d = t.map((w, i) => (w !== mine[i] ? i : -1)).filter(i => i >= 0);
    return d.length === 1 && !(c.raw && isData(c, mine[d[0]])) ? d[0] : -1;
  };
  for (const x of (deck.rel[c.id] || []).concat(shuffle(deck.cards.slice()))) {
    const i = oneOff(x);
    if (i >= 0) return { tiles: tilesOf(x), at: i, other: x };
  }
  if (!c.raw) return null;
  const first = mine[0];
  for (const i of shuffle(mine.map((_, i) => i).filter(i => i > 0 && !isData(c, mine[i])))) {
    const cands = shuffle(deck.cards.filter(x => x.id !== c.id && wordsOf(x.keys)[0] === first)
      .map(x => wordsOf(x.keys)[i]).filter(w => w && w !== mine[i] && !/^["']/.test(w) && !isData(c, w)));
    for (const w of cands) {
      const t = mine.slice();
      t[i] = w;
      if (!ok.has(t.join('\u0001'))) return { tiles: t, at: i, other: deck.cards.find(x => x.keys === t.join(' ')) || null };
    }
  }
  return null;
}
// the tiles to build a command from: its own pieces and a few that do not belong
function buildOf(c, n, close) {
  const mine = tilesOf(c);
  if (mine.length < 2 || mine.length > 7) return null;
  n = n || 2;
  const extra = [];
  const pool = lbAlike(c, 'keys', close);
  for (const x of pool) {
    for (const t of shuffle(tilesOf(x))) if (!mine.includes(t) && !extra.includes(t) && !(c.raw && isData(x, t))) { extra.push(t); break; }
    if (extra.length >= n) break;
  }
  return shuffle(mine.concat(extra).map((t, i) => ({ t, i })));
}
// what does this piece do? the most telling piece and its meaning, against meanings of other pieces
function pieceOf(c, n, close) {
  const g = gapOf(c);
  if (!g) return null;
  const seen = new Set([g.means]);
  const wrong = [];
  for (const x of lbAlike(c, 'keys', close)) {
    for (const p of x.parts || []) if (p[0] !== g.piece && !seen.has(p[1]) && p[1]) { seen.add(p[1]); wrong.push(p[1]); }
    if (wrong.length >= 8) break;
  }
  if (wrong.length < n - 1) return null;
  return { piece: g.piece, opts: shuffle([{ text: g.means, right: true }].concat((close ? wrong : shuffle(wrong)).slice(0, n - 1).map(t => ({ text: t, right: false })))) };
}
// what will you see? the output of the command against outputs of others
const outOf = c => (c.m && !/^\(no output\)\s*$/.test(c.m) ? c.m : null);
function outputOpts(c, n) {
  if (!c.raw || !outOf(c)) return null;
  const deck = DECKS[c.deck], seen = new Set([outOf(c)]), wrong = [];
  for (const x of lbAlike(c, 'keys', true)) {
    const m = outOf(x);
    if (m && !seen.has(m)) { seen.add(m); wrong.push({ text: m, right: false, card: x }); }
    if (wrong.length >= n - 1) break;
  }
  if (wrong.length < 2) return null;
  return shuffle([{ text: outOf(c), right: true, card: c }].concat(wrong));
}
// a known mix-up between two commands (diffs.js): the picture of the difference
function diffBetween(a, b) {
  const D = window.TA_DIFFS;
  if (!D || !a || !b) return null;
  const ta = tilesOf(a), tb = tilesOf(b);
  if (ta.length !== tb.length) return null;
  const d = ta.map((w, i) => [w, tb[i]]).filter(p => p[0] !== p[1]);
  if (d.length !== 1) return null;
  const [x, y] = d[0];
  const hit = D.find(e => (e.k[0] === x && e.k[1] === y) || (e.k[0] === y && e.k[1] === x));
  return hit ? { text: hit.text, show: hit.show || null } : null;
}

/* ------------------------------------------------------------------ what a round teaches */
// the same picking as the lessons (what slips, what is due, what is new, the checkpoints), plus the
// cards you missed or guessed last night: they open the round as the morning check
function lbReplay() {
  try { const r = JSON.parse(lsGet('lean.replay', 'null')); return r && Array.isArray(r.ids) ? r : null; } catch (e) { return null; }
}
const lbCardById = id => { for (const d of CMD_DECKS) { const c = DECKS[d].cards.find(x => x.id === id); if (c) return c; } return null; };
function lbDecks(sel) {
  if (sel !== 'all') return [sel];
  const started = CMD_DECKS.filter(d => DECKS[d].cards.some(c => srsOf(c)));
  return started.length ? started : ['nvim', 'linux'];
}
function lbPick(sel, focus, size) {
  const decks = lbDecks(sel), diff = diffOf(sel === 'all' ? 'today' : sel), max = LB_SIZE[size] || 8;
  // a pick from somewhere else (the levels: what to learn after a lost level): exactly those cards
  if (LB_SEL.ids && LB_SEL.ids.length) {
    const cs = LB_SEL.ids.map(lbCardById).filter(Boolean), ds = [...new Set(cs.map(c => c.deck))];
    const spare = shuffle(ds.flatMap(d => DECKS[d].cards.filter(c => srsOf(c) && !cs.includes(c)))).slice(0, 8);
    return { morning: [], fresh: cs.filter(c => !srsOf(c)), review: cs.filter(c => srsOf(c)), spare, gates: [], diff, decks: ds, pick: true };
  }
  const kind = focus === 'review' ? 'rewind' : focus === 'new' ? 'new' : 'auto';
  const fresh = [], review = [], morning = [], gates = [];
  const rp = lbReplay();
  if (rp && rp.day < todayNum()) for (const id of rp.ids) { const c = lbCardById(id); if (c && srsOf(c) && decks.includes(c.deck)) morning.push(c); }
  for (const d of decks) {
    const p = lessonPick(d, { kind, size: decks.length > 1 ? 'short' : size === 'long' ? 'long' : 'normal', diff });
    if (p.gate) gates.push(p.gate);
    for (const c of p.fresh) if (!fresh.includes(c)) fresh.push(c);
    for (const c of p.fix.concat(p.rewind || [], p.can || [], p.mix)) if (!review.includes(c) && !morning.includes(c)) review.push(c);
  }
  // the dive's memory knows these cards: never taught as new again, and what it says is due comes first
  if (typeof gmMem === 'function') {
    for (let i = fresh.length - 1; i >= 0; i--) if (gmMem(fresh[i].id)) review.push(...fresh.splice(i, 1));
    if (focus !== 'new' && typeof gmReady === 'function') {
      const due = decks.flatMap(d => DECKS[d].cards.filter(c => gmMem(c.id) && !morning.includes(c) && gmReady(c) >= 1)).sort((a, b) => gmReady(a) - gmReady(b));
      for (const c of due) {
        const i = review.indexOf(c);
        if (i >= 0) review.splice(i, 1);
        review.unshift(c);
      }
    }
  }
  const nNew = focus === 'review' ? 0 : Math.min(fresh.length, focus === 'new' ? max : Math.max(1, Math.round(max * (diff === 'easy' ? 0.3 : 0.4))));
  const m = morning.slice(0, 4), f = fresh.slice(0, nNew);
  const r = review.slice(0, Math.max(0, max - m.length - f.length));
  // at least five different cards, so two questions about one card never come close together:
  // more of the path if new ones are allowed (up to a checkpoint), else what is there
  if (focus !== 'review' && m.length + f.length + r.length < 5) {
    for (const d of decks) {
      const gate = activeCheckpoint(d);
      for (const c of DECKS[d].cards) {
        if (m.length + f.length + r.length >= 5) break;
        if (!srsOf(c) && !c.own && (!gate || c.unit <= gate.unit) && !f.includes(c)) f.push(c);
      }
    }
  }
  // known cards outside the round: they fill in when the same card would come twice too close
  const used = new Set(m.concat(f, r));
  const spare = shuffle(decks.flatMap(d => DECKS[d].cards.filter(c => srsOf(c) && !used.has(c))).sort((a, b) => srsOf(a)[1] - srsOf(b)[1]).slice(0, 12)).slice(0, 8);
  return { morning: m, fresh: f, review: r, spare, gates, diff, decks };
}
// the questions for one card. new: the idea, a guess, the card, then take it apart and build it.
// known: think first, then one more angle. the angle rotates, so a card is not asked the same way twice
function lbSeq(c, role, diff, ideas) {
  const any = arr => { const a = arr.filter(Boolean); return a.length ? a[Math.floor(Math.random() * a.length)] : null; };
  const n = diff === 'easy' ? 3 : 4;
  const canBuild = !!buildOf(c, 2), canBug = !!bugOf(c), canPiece = !!pieceOf(c, n), canOut = !!outputOpts(c, n), pair = pairOf(c);
  const out = [];
  if (role === 'fresh') {
    if (conceptOf(c) && !ideas.has(c.deck + ':' + c.unit)) { ideas.add(c.deck + ':' + c.unit); out.push('concept'); }
    out.push('predict', 'teach');
    out.push(any([canPiece && 'piece', 'meaning']));
    out.push(canBuild ? 'build' : 'which');
    if (diff !== 'easy') out.push(any([canOut && 'output', canBug && 'bug', pair && 'pair']) || 'which');
  } else if (role === 'morning') {
    out.push(canBuild && diff !== 'easy' ? 'build' : 'which');
  } else {
    out.push(diff === 'easy' ? any(['which', 'meaning']) : any(['which', canBuild && 'build']));
    out.push(any([canBug && 'bug', canOut && 'output', canPiece && 'piece', pair && 'pair', diff !== 'hard' && 'meaning']) || 'which');
  }
  const exs = out.filter(Boolean).map(kind => ({ kind, card: c, role }));
  // the idea, the guess and the card stay together: the answer to a guess comes right after it
  const lead = exs.filter(e => ['concept', 'predict', 'teach'].includes(e.kind));
  return lead.length ? [lead].concat(exs.slice(lead.length)) : exs;
}
// never the same card twice in a row: between two questions about one card come at least LB_GAP
// others (the answer you just saw should not still be on your mind). the card with the most left
// goes first, so the end of the round does not pile up; if nothing else is left, a known card fills in
const LB_GAP = 3;
const exId = e => (Array.isArray(e) ? e[0] : e).card.id;
const lbFiller = c => ({ kind: Math.random() < 0.5 && buildOf(c, 2) ? 'build' : 'which', card: c, role: 'review', filler: true });
function lbSpread(seqs, spare) {
  const qs = seqs.map(x => x.slice()), out = [], last = {};
  const since = e => (last[exId(e)] == null ? Infinity : out.length - last[exId(e)]);
  while (qs.some(q => q.length)) {
    let best = -1, bs = -Infinity;
    qs.forEach((q, i) => {
      if (!q.length) return;
      const sc = (since(q[0]) > LB_GAP ? 1000 : since(q[0]) * 10) + q.length * 3 - i * 0.1;
      if (sc > bs) { bs = sc; best = i; }
    });
    const e = qs[best][0];
    if (since(e) <= LB_GAP && out.length) {
      // a known card from outside the round, else one more question about a card of the round
      const recent = new Set(out.slice(-LB_GAP).map(x => x.card.id).concat(exId(e)));
      const pool = [...new Set(out.map(x => x.card))].filter(c => !recent.has(c.id));
      const fc = spare.length ? spare.shift() : pool.length ? pick(pool) : null;
      if (fc) { const f = lbFiller(fc); last[exId(f)] = out.length; out.push(f); continue; }
    }
    qs[best].shift();
    for (const x of Array.isArray(e) ? e : [e]) out.push(x);
    last[exId(e)] = out.length - 1;
  }
  return out;
}
// a question that comes back (a miss, a guess): at least LB_GAP questions later, never next to its card
function lbInsert(ex) {
  const q = LB.q, id = ex.card.id;
  const clash = j => { for (let t = Math.max(LB.idx, j - LB_GAP); t < Math.min(q.length, j + LB_GAP); t++) if (q[t].card.id === id) return true; return false; };
  let j = LB.idx + 1 + LB_GAP;
  while (j <= q.length && clash(j)) j++;
  if (j > q.length) {
    for (let guard = 0; clash(q.length) && guard <= LB_GAP; guard++) {
      const recent = new Set(q.slice(-LB_GAP).map(x => x.card.id).concat(id));
      const pool = [...new Set(q.map(x => x.card))].filter(c => !recent.has(c.id));
      const fc = LB.spare.length ? LB.spare.shift() : pool.length ? pick(pool) : null;
      if (!fc) break;
      q.push(lbFiller(fc));
    }
    j = q.length;
  }
  q.splice(j, 0, ex);
}
function lbStart() {
  const p = lbPick(LB_SEL.deck, LB_SEL.focus, LB_SEL.size), ideas = new Set();
  LB_SEL.ids = null;
  const seqs = p.morning.map(c => lbSeq(c, 'morning', p.diff, ideas)).concat(p.review.map(c => lbSeq(c, 'review', p.diff, ideas)), p.fresh.map(c => lbSeq(c, 'fresh', p.diff, ideas)));
  // the morning check comes first, as it is; the rest is spread out (spacing) and mixed
  const spare = p.spare.slice();
  const q = [].concat(...seqs.slice(0, p.morning.length), lbSpread(seqs.slice(p.morning.length), spare));
  if (!q.length) { toast(LB_SEL.focus === 'review' ? 'nothing to review yet: try mixed or new' : 'nothing to learn here right now'); return; }
  LB = { p, q, idx: 0, diff: p.diff, conf: lbOpt('conf'), t0: Date.now(), right: 0, answered: 0, first: {}, cal: { sure: [0, 0], think: [0, 0], guess: [0, 0] },
    surprises: [], missed: new Set(), done: false, xp: 0, tally: {}, taught: new Set(), spare,
    sel: LB_SEL.deck, lvl: lbLvlOf(p.diff, LB_SEL.deck), lvl0: lbLvlOf(p.diff, LB_SEL.deck) };
  lbBegin();
}
function lbBegin() {
  const ex = LB.q[LB.idx];
  if (!ex) { lbFinish(); return; }
  const c = ex.card, fx = lbFx(LB.lvl), n = fx.n;
  // the level changes the question: high up you name and build more than you pick a meaning
  if (fx.produce && (ex.kind === 'meaning' || ex.kind === 'pair')) ex.kind = 'which';
  else if (LB.lvl >= 4 && ex.kind === 'which' && buildOf(c, 2) && Math.random() < 0.5) ex.kind = 'build';
  else if (LB.lvl < 1 && ex.kind === 'bug') ex.kind = 'which';
  if (ex.kind === 'pair' && !pairOf(c)) ex.kind = 'which';
  if (ex.kind === 'piece' && !pieceOf(c, n, fx.close)) ex.kind = 'meaning';
  if (ex.kind === 'output' && !outputOpts(c, n)) ex.kind = 'which';
  if (ex.kind === 'bug' && !bugOf(c)) ex.kind = 'which';
  if (ex.kind === 'build' && !buildOf(c, 2)) ex.kind = 'which';
  const cur = { ex, phase: 'answer', choice: null, conf: null, hints: 0, elim: new Set(), built: [], right: null };
  if (ex.kind === 'predict') cur.opts = lbMc(c, 'meaning', Math.min(4, n), false);
  if (ex.kind === 'meaning') cur.opts = lbMc(c, 'meaning', n, fx.close);
  if (ex.kind === 'which') cur.opts = lbMc(c, 'which', n, fx.close);
  if (ex.kind === 'pair') { const x = pairOf(c); cur.opts = shuffle([c, x]).map(y => ({ text: y.keys, right: y.id === c.id, card: y, code: true })); }
  if (ex.kind === 'piece') { const pc = pieceOf(c, n, fx.close); cur.piece = pc.piece; cur.opts = pc.opts; }
  if (ex.kind === 'output') cur.opts = outputOpts(c, n);
  if (ex.kind === 'bug') {
    cur.bug = bugOf(c);
    // high up, the command may be right as it is: you have to be sure, not just find the odd one
    cur.none = fx.none;
    if (fx.none && Math.random() < 0.3) cur.bug = { tiles: tilesOf(c), at: -1, other: null };
  }
  if (ex.kind === 'build') cur.tiles = buildOf(c, fx.extra, fx.close);
  // a card you met before: think of the answer before the choices show
  const known = ex.role !== 'fresh' || ex.retry;
  cur.think = (ex.kind === 'which' || ex.kind === 'meaning') && (fx.thinkAll || (fx.think && known));
  if (cur.think) cur.phase = 'think';
  if (LB_FREE.has(ex.kind) && ex.kind !== 'predict') cur.phase = 'read';
  if (ex.kind === 'teach') LB.taught.add(c.id);
  LB.cur = cur;
  renderLean();
}
// the wrong choices: the closest look-alikes when the level is high, a looser mix below
function lbMc(c, kind, n, close) {
  const field = kind === 'meaning' ? 'desc' : 'keys', ok = new Set([c.keys].concat(c.altKeys || [])), seen = new Set([c[field]]), wrong = [];
  for (const x of lbAlike(c, field, close)) {
    if (!x[field] || ok.has(x.keys) || x.desc === c.desc || seen.has(x[field]) || (!c.raw && kind !== 'meaning' && x.ctx !== c.ctx)) continue;
    seen.add(x[field]);
    wrong.push(x);
    if (wrong.length >= n - 1) break;
  }
  return shuffle([c].concat(wrong)).map(y => ({ text: y[field], right: y.id === c.id, card: y, code: field === 'keys' }));
}

/* ------------------------------------------------------------------ answering */
const lbGraded = k => !LB_FREE.has(k);
function lbChoose(i) {
  const cur = LB.cur;
  if (!cur || cur.phase !== 'answer' || !cur.opts || !cur.opts[i] || cur.elim.has(i)) return;
  cur.choice = i;
  lbAfter(!!cur.opts[i].right);
}
function lbTap(i) {
  const cur = LB.cur;
  if (!cur || cur.phase !== 'answer') return;
  if (cur.ex.kind === 'bug') { cur.choice = i; lbAfter(i === cur.bug.at); return; }
  if (cur.ex.kind !== 'build' || !cur.tiles[i] || cur.built.includes(i)) return;
  cur.built.push(i);
  const need = tilesOf(cur.ex.card).length;
  if (cur.built.length >= need) {
    const got = cur.built.map(j => cur.tiles[j].t);
    lbAfter(lbAnswers(cur.ex.card).some(a => sameTiles(a, got)));
  } else renderLean();
}
function lbUntap(pos) {
  const cur = LB.cur;
  if (!cur || cur.phase !== 'answer' || cur.ex.kind !== 'build') return;
  cur.built.splice(pos == null ? cur.built.length - 1 : pos, pos == null ? 1 : cur.built.length);
  renderLean();
}
// a hint takes away, it never gives: one wrong choice disappears, or the first piece is placed,
// or (spot the mistake) what the pieces should say. a hint caps how sure you can be
function lbHint() {
  const cur = LB.cur;
  if (!cur || cur.phase !== 'answer' || LB.diff === 'hard' || !lbGraded(cur.ex.kind)) return;
  const max = LB.diff === 'easy' ? 2 : 1;
  if (cur.hints >= max) return;
  if (cur.opts) {
    const wrong = cur.opts.map((o, i) => i).filter(i => !cur.opts[i].right && !cur.elim.has(i));
    if (wrong.length <= 1) return;
    cur.elim.add(pick(wrong));
  } else if (cur.ex.kind === 'build') {
    const want = tilesOf(cur.ex.card);
    // undo anything wrong so far, then place the next right piece
    let ok = 0;
    while (ok < cur.built.length && cur.tiles[cur.built[ok]].t === want[ok]) ok++;
    cur.built = cur.built.slice(0, ok);
    const j = cur.tiles.findIndex((x, k) => x.t === want[ok] && !cur.built.includes(k));
    if (j < 0) return;
    cur.hints++;
    lbTap(j);
    return;
  } else if (cur.ex.kind === 'bug') cur.say = true;
  cur.hints++;
  renderLean();
}
function lbAfter(right) {
  const cur = LB.cur, ex = cur.ex;
  cur.right = right;
  if (ex.kind === 'predict') { cur.phase = 'done'; renderLean(); return; }
  // how sure were you? asked before you see if it was right
  if (LB.conf) { cur.phase = 'conf'; renderLean(); return; }
  lbSettle();
}
function lbSure(k) {
  const cur = LB.cur;
  if (!cur || cur.phase !== 'conf') return;
  cur.conf = cur.hints && k === 'sure' ? 'think' : k;
  lbSettle();
}
function lbSettle() {
  const cur = LB.cur, ex = cur.ex, c = ex.card, right = cur.right;
  cur.phase = 'done';
  LB.answered++;
  if (right) LB.right++;
  const t = LB.tally[c.deck] || (LB.tally[c.deck] = [0, 0]);
  t[1]++; if (right) t[0]++;
  if (cur.conf) { LB.cal[cur.conf][1]++; if (right) LB.cal[cur.conf][0]++; }
  // the first answer about a card decides its schedule; a guess or a hint does not count as known
  if (!LB.first[c.id]) LB.first[c.id] = { right, sure: right && cur.conf !== 'guess' && !cur.hints, role: ex.role };
  if (!right || cur.conf === 'guess') LB.missed.add(c.id);
  if (!right && cur.conf === 'sure') { cur.surprise = true; if (!LB.surprises.includes(c)) LB.surprises.push(c); }
  if (right && !ex.retry) addMast(c.id, 'know');
  // not yet, or only a guess: it comes back at the end of the round, from the other side
  if ((!right || cur.conf === 'guess') && !ex.retry) lbInsert({ kind: ex.kind === 'which' ? (buildOf(c, 2) ? 'build' : 'meaning') : 'which', card: c, role: ex.role, retry: true });
  // the level: up after a clean right answer, down after a miss. a guess or a hint moves nothing
  const aim = LB_TARGET[LB.diff], [lo, hi] = LB_RANGE[LB.diff];
  if (!right) LB.lvl -= aim * 0.6;
  else if (cur.conf !== 'guess' && !cur.hints) LB.lvl += (1 - aim) * 0.6;
  LB.lvl = Math.min(hi, Math.max(lo, LB.lvl));
  if (right) sfx('hit');
  renderLean();
}
function lbNext() {
  if (!LB || !LB.cur) return;
  const p = LB.cur.phase;
  if (p === 'think') { LB.cur.phase = 'answer'; renderLean(); return; }
  if (p !== 'read' && p !== 'done') return;
  LB.idx++;
  lbBegin();
}
// one memory for the whole app: every first answer here also goes to the schedule the dive and the
// levels use (23-levels.js). A pick from choices is weaker evidence than a typed recall (grade 2, not 3),
// sure and wrong is a false memory. A sure, right recall of a due card also grows the subject's level
// in the dive, half of what a typed one gives.
function lbSync() {
  if (typeof gmGrade !== 'function' || typeof gmMem !== 'function') return;
  for (const [id, f] of Object.entries(LB.first)) {
    const c = lbCardById(id);
    if (!c) continue;
    const m0 = gmMem(id), wasDue = !!m0 && typeof gmReady === 'function' && gmReady(c) >= 1, s0 = m0?.s || 0;
    const falseMemory = !f.right && LB.surprises.includes(c);
    gmGrade(id, !!f.right, !f.sure, falseMemory, false);
    if (f.right && f.sure && wasDue && typeof Lumen === 'object' && Lumen.skillFrom) Lumen.skillFrom(c, Math.max(0, (gmMem(id)?.s || 0) - s0));
  }
}
function lbFinish() {
  LB.done = true;
  lsSet(lbLvlKey(LB.diff, LB.sel), LB.lvl.toFixed(2));
  const today = todayNum(), srs = {};
  for (const c of LB.p.fresh) if (!srsOf(c) && LB.taught.has(c.id)) srs[c.id] = [1, today + 1, 0, 0];
  lbSync();
  for (const [id, f] of Object.entries(LB.first)) {
    if (f.role === 'fresh') continue;
    const c = lbCardById(id), old = c && srsOf(c);
    if (!old) continue;
    if (!f.right) srs[id] = grade(old, false, false);
    else if (!f.sure) srs[id] = [old[0], today + 1, old[2] || 0, old[3] || 0];   // a lucky guess: tomorrow again
    else if (old[1] <= today) srs[id] = grade(old, true, false);
  }
  Object.assign(DB.srs, srs);
  // tonight's misses and guesses: the check of tomorrow morning
  // a second round the same night adds to the list; what you now knew for sure leaves it
  const rp = lbReplay(), keep = rp && rp.day === today ? rp.ids.filter(id => !(LB.first[id] && LB.first[id].sure)) : [];
  lsSet('lean.replay', JSON.stringify({ day: today, ids: [...new Set([...LB.missed].concat(keep))].slice(0, 8) }));
  // one result per deck, like the lessons: the answers about its cards
  const dur = Math.max(1, (Date.now() - LB.t0) / 1000), ds = Object.keys(LB.tally);
  let xp = 0;
  ds.forEach((d, i) => {
    const [right, answered] = LB.tally[d], share = answered / Math.max(1, LB.answered);
    const r = { ts: Date.now() + i, mode: d, sub: 'lean', unit: 'cpm', lean: 1, wpm: r2(answered / (dur / 60)), raw: 0, acc: r2((right / Math.max(1, answered)) * 100),
      duration: r1(dur * share), chars: [right, answered, 0, 0], newCards: LB.p.fresh.filter(c => c.deck === d).length, diff: LB.diff, cal: LB.cal };
    award(r);
    r.xp = Math.round(r.xp * (DIFF_XP[LB.diff] || 1));
    xp += r.xp;
    DB.results.push(r);
    const sr = Object.fromEntries(Object.entries(srs).filter(([id]) => DECKS[d].cards.some(c => c.id === id)));
    postResult(r, { vim: {}, srs: sr });
  });
  // new cards of a deck without an answer (you ended early) still keep their schedule
  const left = Object.fromEntries(Object.entries(srs).filter(([id]) => { const c = lbCardById(id); return c && !ds.includes(c.deck); }));
  if (Object.keys(left).length) postJson('/api/srs', { srs: left }).catch(() => {});
  LB.xp = xp;
  saveHero();
  renderLevel();
  renderLean();
}
function lbQuit() {
  if (LB && !LB.done && LB.answered >= 3) { lbFinish(); return; }
  LB = null;
  renderLean();
}

/* ------------------------------------------------------------------ keys: 1-4, space, h, escape */
function leanKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const k = e.key, stop = () => { e.preventDefault(); return true; };
  if (!LB || LB.done) {
    if (k === 'Enter') { if (LB && LB.done) { LB = null; renderLean(); } else lbStart(); return stop(); }
    if (k === 'Escape' && LB) { LB = null; renderLean(); return stop(); }
    return false;
  }
  const cur = LB.cur;
  if (k === 'Escape') { lbQuit(); return stop(); }
  if (k === 'Tab') return stop();
  if (k === ' ' || k === 'Enter' || k === 'ArrowRight') { lbNext(); return stop(); }
  if (k === 'h' || k === 'H') { lbHint(); return stop(); }
  if (k === '0' && cur.phase === 'answer' && cur.ex.kind === 'bug' && cur.none) { lbTap(-1); return stop(); }
  const num = /^[1-9]$/.test(k) ? +k - 1 : -1;
  if (num < 0) { if (k === 'Backspace') { lbUntap(); return stop(); } return false; }
  if (cur.phase === 'conf') { if (LB_CONF[num]) lbSure(LB_CONF[num][0]); return stop(); }
  if (cur.phase !== 'answer') return stop();
  if (cur.opts) lbChoose(num); else lbTap(num);
  return stop();
}

/* ------------------------------------------------------------------ drawing */
function openLean(deck, ids) {
  if (deck) LB_SEL.deck = deck;
  LB_SEL.ids = ids && ids.length ? ids.slice() : null;
  if (LB && LB.done) LB = null;
  showView('lean');
}
function renderLean() {
  const root = $('#lean-body');
  if (!root) return;
  root.innerHTML = '';
  $('#view-lean').classList.toggle('lb-night', lbOpt('night'));
  if (!LB) { root.appendChild(lbStartEl()); return; }
  if (LB.done) { root.appendChild(lbEndEl()); return; }
  root.appendChild(lbRunEl());
}
function lbSeg(opts, val, set) {
  const s = el('div', 'seg-ctl');
  for (const [v, label] of opts) { const b = el('button', v === val ? 'on' : '', label); b.onclick = () => { set(v); renderLean(); }; s.appendChild(b); }
  return s;
}
function lbToggle(k, label, sub) {
  const b = el('button', 'lb-tg' + (lbOpt(k) ? ' on' : ''));
  b.appendChild(el('i'));
  const t = el('span');
  t.appendChild(el('b', '', label));
  t.appendChild(el('small', '', sub));
  b.appendChild(t);
  b.onclick = () => { lbSetOpt(k, !lbOpt(k)); renderLean(); };
  return b;
}
const LB_WHY = [
  ['guess first', 'Before a new command is shown, you guess what it does. Even a wrong guess makes the answer stick better (pretesting).'],
  ['think, then look', 'For cards you know, the choices stay hidden until you have the answer in your head. Recalling beats recognising.'],
  ['how sure?', 'After each answer you say how sure you were. Sure but wrong is a surprise your memory keeps; a lucky guess does not count as known.'],
  ['build it', 'Tap the pieces of a command in the right order. Producing an answer trains memory more than picking one.'],
  ['take it apart', 'What does this flag do? What will you see? Explaining and predicting make the knowledge usable.'],
  ['sleep on it', 'What you missed tonight opens tomorrow’s round as a short check. Sleep consolidates, the check tells you if it held.'],
];
function lbStartEl() {
  const box = el('div', 'lb-start');
  const head = el('section', 'card lb-hero');
  head.appendChild(el('div', 'home-date', 'lean back'));
  head.appendChild(el('h1', '', 'Learn without typing.'));
  head.appendChild(el('p', '', 'For the couch or the bed: read, think, tap. A mouse or a touchpad is enough; on the keyboard 1 to 4, space and h. No timer, nothing to type.'));
  const rp = lbReplay(), mc = rp && rp.day < todayNum() ? rp.ids.map(lbCardById).filter(c => c && srsOf(c)).length : 0;
  if (LB_SEL.ids) head.appendChild(el('div', 'lb-morning', 'Your pick: ' + LB_SEL.ids.length + (LB_SEL.ids.length === 1 ? ' card' : ' cards') + ' from the level you lost. Start, learn them, then go back and beat it.'));
  if (mc && !LB_SEL.ids) head.appendChild(el('div', 'lb-morning', 'Morning check: ' + mc + (mc === 1 ? ' card' : ' cards') + ' from your last round open this one. Did they hold overnight?'));
  const rows = el('div', 'lb-pick');
  const row = (label, ctl) => { const r = el('div', 'lb-row'); r.appendChild(el('span', 'lbl', label)); r.appendChild(ctl); rows.appendChild(r); };
  row('subject', lbSeg([['all', 'all'], ...CMD_DECKS.map(d => [d, SUBJ_NAME[d]])], LB_SEL.deck, v => { LB_SEL.deck = v; }));
  row('focus', lbSeg([['auto', 'mixed'], ['review', 'only review'], ['new', 'new things']], LB_SEL.focus, v => { LB_SEL.focus = v; }));
  row('length', lbSeg([['short', '~5 min'], ['normal', '~10 min'], ['long', '~15 min']], LB_SEL.size, v => { LB_SEL.size = v; }));
  head.appendChild(rows);
  head.appendChild(diffPicker(LB_SEL.deck === 'all' ? 'today' : LB_SEL.deck, () => renderLean()));
  const dv = diffOf(LB_SEL.deck === 'all' ? 'today' : LB_SEL.deck), lv = el('div', 'lb-aim');
  lv.appendChild(lbLvlEl(lbLvlOf(dv, LB_SEL.deck), dv));
  lv.appendChild(el('span', '', dv + ' aims at about ' + Math.round(LB_TARGET[dv] * 100) + '% right. The questions get harder while you are right and easier when you miss: more choices, closer look-alikes, choices hidden until you have the answer, more pieces that do not belong. Your level is kept.'));
  head.appendChild(lv);
  const tg = el('div', 'lb-tgs');
  tg.appendChild(lbToggle('conf', 'ask how sure', 'one tap after each answer'));
  tg.appendChild(lbToggle('night', 'night light', 'warmer and darker, for the bed'));
  head.appendChild(tg);
  const go = el('div', 'subj-go');
  const b = el('button', 'btn primary big', 'start');
  b.onclick = lbStart;
  go.appendChild(b);
  const p = lbPick(LB_SEL.deck, LB_SEL.focus, LB_SEL.size);
  go.appendChild(el('span', 'muted', [p.morning.length && p.morning.length + ' to check', p.review.length && p.review.length + ' to review', p.fresh.length && p.fresh.length + ' new'].filter(Boolean).join(' · ') || 'nothing waiting here'));
  head.appendChild(go);
  if (p.gates.length && LB_SEL.focus !== 'review') head.appendChild(el('p', 'lb-note', 'New cards of ' + p.gates.map(g => SUBJ_NAME[g.deck]).join(' and ') + ' wait for a checkpoint. That one needs the keyboard; until then this round reviews.'));
  box.appendChild(head);
  const why = el('section', 'card lb-why');
  why.appendChild(el('h2', '', 'why it works'));
  const g = el('div', 'lb-why-grid');
  for (const [t, s] of LB_WHY) { const x = el('div'); x.appendChild(el('b', '', t)); x.appendChild(el('span', '', s)); g.appendChild(x); }
  why.appendChild(g);
  box.appendChild(why);
  return box;
}
// the challenge as five pips: how hard the questions are right now
function lbLvlEl(lvl, diff) {
  const box = el('span', 'lb-lvl d-' + diff);
  box.title = 'challenge ' + lvl.toFixed(1) + ' of 5: harder while you are right, easier when you miss. ' + diff + ' aims at about ' + Math.round(LB_TARGET[diff] * 100) + '% right';
  box.appendChild(el('span', 'lbl', 'challenge'));
  for (let i = 0; i < 5; i++) { const p = el('i'); p.style.setProperty('--f', Math.max(0, Math.min(1, lvl - i)).toFixed(2)); box.appendChild(p); }
  return box;
}
function lbRunEl() {
  const cur = LB.cur, ex = cur.ex, c = ex.card;
  const wrap = el('div', 'lb-run');
  const top = el('div', 'lb-top');
  const bar = el('div', 'lb-bar'), fill = el('i');
  fill.style.width = Math.round((LB.idx / LB.q.length) * 100) + '%';
  bar.appendChild(fill);
  top.appendChild(bar);
  const meta = el('div', 'lb-meta');
  meta.appendChild(el('span', 'tag ' + c.deck, SUBJ_NAME[c.deck]));
  meta.appendChild(el('span', 'lb-kind k-' + ex.kind, ex.role === 'morning' && !ex.retry ? 'morning check' : ex.retry ? 'once more' : LB_KIND[ex.kind]));
  meta.appendChild(lbLvlEl(LB.lvl, LB.diff));
  meta.appendChild(el('span', 'lb-count', (LB.idx + 1) + ' / ' + LB.q.length));
  const night = el('button', 'lb-icon' + (lbOpt('night') ? ' on' : ''), lbOpt('night') ? '☾' : '☼');
  night.title = 'night light';
  night.onclick = () => { lbSetOpt('night', !lbOpt('night')); renderLean(); };
  meta.appendChild(night);
  const x = el('button', 'lb-icon', '×');
  x.title = 'end the round (esc)';
  x.onclick = lbQuit;
  meta.appendChild(x);
  top.appendChild(meta);
  wrap.appendChild(top);
  const card = el('section', 'card lb-card');
  lbBody(card, cur);
  wrap.appendChild(card);
  wrap.appendChild(lbFootEl(cur));
  return wrap;
}
// the question: one line that says exactly what to do, then the thing itself
function lbAsk(card, text) { card.appendChild(el('div', 'lb-ask', text)); }
function lbTask(card, c) {
  const t = namedEl('div', 'lb-task', c, sent(c.desc));
  card.appendChild(t);
  const d = dataEl(c, c.desc);
  if (d) card.appendChild(d);
  if (!c.raw && c.b != null && c.a != null && c.a !== c.b) card.appendChild(exampleEl(c, true));
}
function lbBody(card, cur) {
  const ex = cur.ex, c = ex.card, k = ex.kind;
  if (k === 'concept') {
    const idea = conceptOf(c);
    card.appendChild(el('div', 'lb-lbl', 'unit · ' + DECKS[c.deck].units[c.unit].name));
    card.appendChild(el('h2', 'lb-rule', idea.rule));
    card.appendChild(el('p', 'lb-read', idea.idea));
    return;
  }
  if (k === 'teach') { lbTeach(card, c, ex); return; }
  if (k === 'predict') {
    lbAsk(card, 'New command. You have not learned it yet: what do you think it does? Guessing is the point, wrong costs nothing.');
    card.appendChild(cmdEl(c));
  }
  if (k === 'meaning') { lbAsk(card, 'What does this do?'); card.appendChild(cmdEl(c)); }
  if (k === 'which') { lbAsk(card, cur.think && cur.phase === 'think' ? 'Which command does this? Say it in your head first.' : 'Which command does this?'); lbTask(card, c); }
  if (k === 'pair') { lbAsk(card, 'Two look-alikes. Which one does this?'); lbTask(card, c); }
  if (k === 'piece') {
    lbAsk(card, 'Take it apart: what does the marked piece do here?');
    const i = c.keys.indexOf(cur.piece), code = el('code', 'lb-cmd raw');
    if (c.raw && (c.deck !== 'c' || /^(gcc|\.\/|gdb|make)/.test(c.keys))) code.appendChild(el('span', 'ps', '$ '));
    code.appendChild(document.createTextNode(c.keys.slice(0, i)));
    code.appendChild(el('mark', '', cur.piece));
    code.appendChild(document.createTextNode(c.keys.slice(i + cur.piece.length)));
    card.appendChild(code);
  }
  if (k === 'output') { lbAsk(card, 'Run it in your head. What do you see?'); card.appendChild(cmdEl(c)); }
  if (k === 'bug') lbBug(card, cur);
  if (k === 'build') lbBuild(card, cur);
  if (cur.opts) lbOpts(card, cur);
  if (cur.phase === 'conf') lbConfEl(card);
  if (cur.phase === 'done') lbFeedback(card, cur);
}
function lbOpts(card, cur) {
  const ex = cur.ex, list = el('div', 'lb-opts' + (ex.kind === 'output' ? ' out' : '') + (cur.phase === 'think' ? ' hidden' : ''));
  if (cur.phase === 'think') {
    const b = el('button', 'lb-reveal');
    b.appendChild(el('b', '', 'I have it in my head'));
    b.appendChild(el('span', '', 'show the choices · space'));
    b.onclick = lbNext;
    card.appendChild(b);
    return;
  }
  cur.opts.forEach((o, i) => {
    const done = cur.phase === 'done' || (ex.kind === 'predict' && cur.choice != null);
    const cls = ['lb-opt'];
    if (cur.elim.has(i)) cls.push('gone');
    if (cur.choice === i) cls.push('picked');
    if (done && o.right) cls.push('right');
    if (done && cur.choice === i && !o.right) cls.push('wrong');
    const b = el('button', cls.join(' '));
    b.appendChild(el('span', 'n', String(i + 1)));
    if (ex.kind === 'output') { const pre = el('pre', '', o.text.split('\n').slice(0, 7).join('\n')); b.appendChild(pre); }
    else if (o.code && o.card) b.appendChild(cmdEl(o.card));
    else b.appendChild(el('span', 't', sent(o.text)));
    b.disabled = cur.phase !== 'answer' || cur.elim.has(i);
    b.onclick = () => lbChoose(i);
    list.appendChild(b);
  });
  card.appendChild(list);
}
function lbBug(card, cur) {
  const c = cur.ex.card, bug = cur.bug;
  lbAsk(card, cur.none ? 'The task, and a command for it. Maybe one piece is wrong, maybe none. Tap the wrong piece, or "nothing is wrong".' : 'The task, and a command for it with one piece wrong. Tap the wrong piece.');
  lbTask(card, c);
  if (cur.say) card.appendChild(el('div', 'lb-hint', 'The pieces should mean: ' + sayAs(c) + '.'));
  const row = el('div', 'lb-tiles bug' + (c.raw ? ' raw' : ''));
  if (c.raw && (c.deck !== 'c' || /^(gcc|\.\/|gdb|make)/.test(c.keys))) row.appendChild(el('span', 'ps', '$'));
  bug.tiles.forEach((t, i) => {
    const cls = ['lb-tile'];
    if (cur.phase === 'done' && i === bug.at) cls.push('wrong');
    if (cur.choice === i && i !== bug.at) cls.push('missed');
    const b = el('button', cls.join(' '), tileText(c, t));
    b.disabled = cur.phase !== 'answer';
    b.onclick = () => lbTap(i);
    row.appendChild(b);
  });
  card.appendChild(row);
  if (cur.none) {
    const cls = ['lb-tile', 'lb-none'];
    if (cur.phase === 'done' && bug.at === -1) cls.push('right');
    if (cur.choice === -1 && bug.at !== -1) cls.push('missed');
    const b = el('button', cls.join(' '));
    b.appendChild(el('span', 'n', '0'));
    b.appendChild(document.createTextNode('nothing is wrong'));
    b.disabled = cur.phase !== 'answer';
    b.onclick = () => lbTap(-1);
    card.appendChild(b);
  }
}
function lbBuild(card, cur) {
  const c = cur.ex.card, need = tilesOf(c).length;
  lbAsk(card, 'Build the command: tap the pieces in order (' + need + ' pieces; some do not belong). Tap a placed piece to take it back.');
  lbTask(card, c);
  const slot = el('div', 'lb-slot' + (c.raw ? ' raw' : ''));
  for (let p = 0; p < need; p++) {
    const j = cur.built[p];
    if (j == null) { slot.appendChild(el('span', 'lb-hole')); continue; }
    const b = el('button', 'lb-tile placed', tileText(c, cur.tiles[j].t));
    b.disabled = cur.phase !== 'answer';
    b.onclick = () => lbUntap(p);
    slot.appendChild(b);
  }
  card.appendChild(slot);
  const bank = el('div', 'lb-tiles');
  cur.tiles.forEach((x, i) => {
    const used = cur.built.includes(i);
    const b = el('button', 'lb-tile' + (used ? ' used' : ''));
    b.appendChild(el('span', 'n', i < 9 ? String(i + 1) : ''));
    b.appendChild(document.createTextNode(tileText(c, x.t)));
    b.disabled = used || cur.phase !== 'answer';
    b.onclick = () => lbTap(i);
    bank.appendChild(b);
  });
  card.appendChild(bank);
}
function lbConfEl(card) {
  const box = el('div', 'lb-conf');
  box.appendChild(el('span', 'q', 'How sure were you?'));
  LB_CONF.forEach(([k, label], i) => {
    if (k === 'sure' && LB.cur.hints) return;
    const b = el('button', 'lb-cf c-' + k);
    b.appendChild(el('span', 'n', String(i + 1)));
    b.appendChild(document.createTextNode(label));
    b.onclick = () => lbSure(k);
    box.appendChild(b);
  });
  card.appendChild(box);
}
// after an answer: right or not yet, what it does, what your choice would have done, the picture
function lbFeedback(card, cur) {
  const ex = cur.ex, c = ex.card, right = cur.right;
  const box = el('div', 'lb-fb ' + (right ? 'ok' : 'no') + (cur.surprise ? ' surprise' : ''));
  let head;
  if (ex.kind === 'predict') head = right ? 'Good guess. Now see why.' : 'Not quite, and that is fine: the guess makes the answer stick. Here it comes.';
  else if (cur.surprise) head = 'Surprise: you were sure. Look closely, this is the one your memory will keep.';
  else if (right && cur.conf === 'guess') head = 'Right, but a guess. It comes back at the end, from the other side.';
  else if (right) head = cur.conf === 'sure' ? 'Right, and you knew it.' : 'Right.';
  else head = 'Not yet. It comes back at the end of the round.';
  box.appendChild(el('div', 'lb-fb-h', head));
  if (ex.kind !== 'predict') {
    const line = el('div', 'lb-fb-ans');
    line.appendChild(cmdEl(c));
    line.appendChild(el('span', '', sent(c.desc)));
    box.appendChild(line);
    const pk = cur.opts && cur.choice != null ? cur.opts[cur.choice] : null;
    const other = !right ? (pk && pk.card && pk.card.id !== c.id ? pk.card : ex.kind === 'bug' ? cur.bug.other : null) : null;
    if (other) {
      const o = el('div', 'lb-fb-other');
      o.appendChild(el('span', 'lbl', 'yours'));
      o.appendChild(cmdEl(other));
      o.appendChild(el('span', '', sent(other.desc)));
      box.appendChild(o);
      const d = diffBetween(c, other);
      if (d) box.appendChild(diffEl(d));
    }
    if (ex.kind === 'bug' && cur.bug.at === -1) box.appendChild(el('div', 'lb-hint', right ? 'Nothing was wrong: the command does the task as it is.' : 'It was right as it is: every piece fits the task.'));
    else if (ex.kind === 'bug' && !right) box.appendChild(el('div', 'lb-hint', 'The wrong piece was ' + tileText(c, cur.bug.tiles[cur.bug.at]) + '; right is ' + tileText(c, tilesOf(c)[cur.bug.at]) + '.'));
    if (!right || ex.kind === 'piece' || cur.conf === 'guess') {
      const parts = blocksOf(c);
      if (parts.length > 1) {
        const pl = el('div', 'lb-parts');
        for (const [kk, t] of parts) { const s = el('span'); s.appendChild(el('code', '', kk)); s.appendChild(document.createTextNode(' ' + t)); pl.appendChild(s); }
        box.appendChild(pl);
      }
    }
  }
  card.appendChild(box);
}
// a new card: big and calm. the command, what it does, its pieces, an example, when you need it,
// and the look-alike not to mix it up with
function lbTeach(card, c) {
  card.classList.add('teach');
  card.appendChild(el('div', 'lb-lbl', 'new · ' + DECKS[c.deck].units[c.unit].name));
  card.appendChild(cmdEl(c));
  card.appendChild(el('h2', 'lb-desc', sent(c.desc)));
  const parts = blocksOf(c);
  if (parts.length > 1) {
    const pl = el('div', 'lb-parts');
    for (const [k, t] of parts) { const s = el('span'); s.appendChild(el('code', '', k)); s.appendChild(document.createTextNode(' ' + t)); pl.appendChild(s); }
    card.appendChild(pl);
  }
  if (hasExample(c)) card.appendChild(exampleEl(c));
  if (c.w) { const w = el('div', 'lb-when'); w.appendChild(el('span', 'lbl', 'when you need it')); w.appendChild(el('span', '', sent(c.w))); card.appendChild(w); }
  const x = pairOf(c);
  if (x) {
    const p = el('div', 'lb-pair');
    p.appendChild(el('span', 'lbl', 'do not mix it up with'));
    p.appendChild(cmdEl(x));
    p.appendChild(el('span', '', sent(x.desc)));
    card.appendChild(p);
  }
}
function lbFootEl(cur) {
  const f = el('div', 'lb-foot');
  const ph = cur.phase, k = cur.ex.kind;
  const keys = [];
  if (ph === 'read' || ph === 'done') {
    const b = el('button', 'btn primary', LB.idx + 1 >= LB.q.length && ph === 'done' ? 'finish' : 'continue');
    b.onclick = lbNext;
    f.appendChild(b);
    keys.push(['space', 'continue']);
  }
  if (ph === 'think') keys.push(['space', 'show the choices']);
  if (ph === 'answer') {
    keys.push([k === 'pair' ? '1 2' : k === 'build' || k === 'bug' ? '1-9' : '1-' + cur.opts.length, k === 'build' ? 'place a piece' : k === 'bug' ? 'tap the wrong piece' : 'choose']);
    if (k === 'bug' && cur.none) keys.push(['0', 'nothing is wrong']);
    if (k === 'build') keys.push(['⌫', 'take back']);
    const max = LB.diff === 'easy' ? 2 : 1;
    if (lbGraded(k) && LB.diff !== 'hard' && cur.hints < max) {
      const h = el('button', 'btn small ghost', 'hint');
      h.onclick = lbHint;
      f.appendChild(h);
      keys.push(['h', 'hint']);
    }
  }
  if (ph === 'conf') keys.push(['1 2 3', 'sure · think so · guessed']);
  keys.push(['esc', 'end']);
  const kl = el('div', 'lb-keys');
  for (const [kk, t] of keys) { const s = el('span'); s.appendChild(el('kbd', '', kk)); s.appendChild(document.createTextNode(' ' + t)); kl.appendChild(s); }
  f.appendChild(kl);
  return f;
}
// the end: how it went, how well you knew what you knew, and what to take to sleep
function lbEndEl() {
  const box = el('section', 'card lb-end');
  const acc = Math.round((LB.right / Math.max(1, LB.answered)) * 100);
  box.appendChild(el('div', 'home-date', 'lean back · done'));
  box.appendChild(el('h1', '', LB.answered ? LB.right + ' of ' + LB.answered + ' right' : 'Read and done'));
  const facts = el('div', 'subj-facts');
  const fact = (b, s) => { const f = el('div', 'fact'); f.appendChild(el('b', '', b)); f.appendChild(el('span', '', s)); facts.appendChild(f); };
  fact(String(LB.taught.size), LB.taught.size === 1 ? 'new card' : 'new cards');
  fact(String(Object.values(LB.first).filter(f => f.role !== 'fresh').length), 'reviewed');
  fact(acc + '%', 'right');
  fact('+' + LB.xp, 'xp');
  const dl = LB.lvl - LB.lvl0;
  fact(LB.lvl.toFixed(1) + (Math.abs(dl) >= 0.1 ? (dl > 0 ? ' ↑' : ' ↓') : ''), 'challenge, of 5 · aim ' + Math.round(LB_TARGET[LB.diff] * 100) + '% right');
  box.appendChild(facts);
  const cal = LB.cal, n = cal.sure[1] + cal.think[1] + cal.guess[1];
  if (LB.conf && n >= 3) {
    const cb = el('div', 'lb-cal');
    cb.appendChild(el('h3', '', 'how well you knew what you knew'));
    for (const [k, label] of LB_CONF) {
      const [r, t] = cal[k];
      const row = el('div', 'lb-cal-row c-' + k);
      row.appendChild(el('span', 'lbl', label));
      const b = el('div', 'lb-cal-bar'), i = el('i');
      i.style.width = (t ? Math.round((r / t) * 100) : 0) + '%';
      b.appendChild(i);
      row.appendChild(b);
      row.appendChild(el('span', 'v', t ? r + ' of ' + t + ' right' : '-'));
      cb.appendChild(row);
    }
    const sa = cal.sure[1] ? cal.sure[0] / cal.sure[1] : null, ga = cal.guess[1] ? cal.guess[0] / cal.guess[1] : null;
    const say = sa != null && sa < 0.7 && cal.sure[1] >= 3 ? 'When you felt sure you were often wrong. Slow down on the look-alikes: the pictures of the differences help.'
      : ga != null && ga >= 0.8 && cal.guess[1] >= 3 ? 'Your guesses were mostly right: you know more than you think. Trust it a little more.'
      : sa != null && sa >= 0.85 ? 'When you were sure, you were right. Your sense of what you know is good: that is what makes learning efficient.'
      : 'Keep saying how sure you are: over time it shows you where your knowledge is solid and where it only feels solid.';
    cb.appendChild(el('p', 'muted', say));
    box.appendChild(cb);
  }
  // the ones to take along: surprises first, then misses and guesses, then the new ones
  const take = LB.surprises.concat([...LB.missed].map(lbCardById).filter(Boolean), LB.p.fresh.filter(c => LB.taught.has(c.id))).filter((c, i, a) => a.indexOf(c) === i).slice(0, 3);
  if (take.length) {
    const night = new Date().getHours() >= 20 || new Date().getHours() < 4;
    const t = el('div', 'lb-take');
    t.appendChild(el('h3', '', night ? 'before you sleep' : 'take these with you'));
    t.appendChild(el('p', 'muted', (night ? 'Read them once more, then close your eyes and replay each one: the command, what it does, when you would use it. Sleep does the rest. ' : 'Replay them in your head once or twice today. ')
      + (LB.missed.size ? 'Your next round opens with a short check of the ones you missed.' : '')));
    for (const c of take) {
      const r = el('div', 'lb-take-row');
      r.appendChild(cmdEl(c));
      r.appendChild(el('span', '', sent(c.desc)));
      t.appendChild(r);
    }
    box.appendChild(t);
  }
  const go = el('div', 'subj-go');
  const again = el('button', 'btn primary', 'another round');
  again.onclick = () => { LB = null; lbStart(); };
  go.appendChild(again);
  const back = el('button', 'btn', 'back');
  back.onclick = () => { LB = null; renderLean(); };
  go.appendChild(back);
  box.appendChild(go);
  return box;
}
