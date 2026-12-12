// learning a new card, the way the research says it sticks, without feeling like the same question three times.
//
//   criterion   a new card is "learning" until you recall it right 3 times (karpicke & roediger 2008:
//               recall to a criterion; rawson & dunlosky 2011: 3 correct recalls in the first session).
//               a miss takes one step back
//   spacing     the gaps grow: about 3, then 5, then 12 questions (expanding retrieval; pyc & rawson 2009:
//               a harder, later recall that still succeeds is worth more). across floors, not in a row
//   variety     every step asks it another way: 1 the task from memory, 2 what it prints / what it does /
//               a broken version to fix, 3 the final check, written (varied retrieval practice)
//   sleep       only then does FSRS take over, and it plans the card for tomorrow. a card counts as settled
//               (it frees a slot for new cards) only after it was still right after a night
//               (successive relearning: the first test after sleep is the one that shows it stuck)
const GM_LRN_NEED = 3;
const GM_LRN_GAP = [3, 5, 12];   // questions until the next step, by the steps already done (after a miss: 3)

const gmLrnOf = id => { const C = gmState(); const m = C.mem && C.mem[id]; return m && m.lrn ? m : null; };
const gmLrnIs = id => !!gmLrnOf(id);
// called by gmGrade for every graded answer. handles new cards and cards in learning; null: FSRS as usual
function gmLrnGrade(id, g, assisted) {
  const C = gmState(); C.mem = C.mem || {};
  let m = C.mem[id];
  const v = C.cards[id];
  // a card never answered before (only read): it starts learning
  if (!m && (!v || !v[3])) m = C.mem[id] = { s: 0.1, d: 5, t: gmNow(), n: 0, l: 0, lrn: { ok: 0, miss: false } };
  if (!m || !m.lrn) return null;
  const L = m.lrn;
  m.n++; m.t = gmNow();
  if (g === 1) { L.ok = Math.max(0, L.ok - 1); L.miss = true; m.l++; }
  else if (!assisted) { L.ok++; L.miss = false; }
  else L.miss = false;   // right with a cue (the gap after a miss): the scaffold did its job, next time from memory
  if (L.ok >= GM_LRN_NEED) {
    // learned: FSRS takes over, planned for tomorrow (a little sooner if it was hard)
    delete m.lrn;
    m.s = m.l ? 0.8 : 1.3;
    m.d = Math.min(10, fsrsD0(3) + m.l * 0.7);
    m.sp = 0;
    gmLrnDone(id);
  }
  return m;
}
function gmLrnDone(id) {
  if (typeof gmXpAdd === 'function') gmXpAdd(25);
  if (typeof gmDayRec === 'function') { const T = gmDayRec(); T.grad = (T.grad || 0) + 1; }
  const c = gmCard(id), D = view !== 'ocean' && view !== 'lumen' && GM && GM.D;
  if (D) { D.luck = (D.luck || 0) + 2; D.banner = '🎓 LEARNED: ' + (c ? c.keys : '') + ' · tomorrow it comes back once more, to check it stuck'; }
  if (view !== 'ocean' && view !== 'lumen' && gmScreen !== 'relay' && typeof gmRunPay === 'function') gmRunPay(10); else gmState().coins += 10;
  if (view === 'lumen' && typeof Lumen !== 'undefined') Lumen.learned(c);
  if (view === 'ocean' || view === 'lumen' || gmScreen === 'relay') return;  // The result shows the graduation.
  if (c && typeof gmCardLvFx === 'function') gmCardLvFx(c, 0, 0, 'learned');
  else if (typeof toast === 'function') toast('🎓 ' + (c ? c.keys : 'a card') + ' learned: +10 🪙 +2 🍀. see you tomorrow');
  if (typeof sfx === 'function') sfx('star');
}
// how much a learning card wants to come now (see gmReady): 0 inside its gap, 1 at the end of it, then more
function gmLrnReady(m, last, qn) {
  if (last == null) return 2.5;
  const gap = m.lrn.miss ? 3 : GM_LRN_GAP[Math.min(GM_LRN_GAP.length - 1, m.lrn.ok)];
  const d = qn - last;
  if (d < Math.min(3, gap)) return 0;
  return Math.min(4, d / gap);
}
// in a run: a learning card whose gap is over comes before anything else
function gmLrnDue(D) {
  const C = gmState(), qn = C.qn || 0, cur = D.intent && D.intent.c;
  let best = null, bw = 1;
  for (const c of gmLevelPool(null)) {
    const m = gmLrnOf(c.id);
    if (!m || c.id === cur?.id) continue;
    const r = gmLrnReady(m, (C.lastQ || {})[c.id], qn);
    if (r >= bw) { best = c; bw = r; }
  }
  return best;
}
// every step asks another way
function gmLrnIntent(D) {
  const it = D.intent;
  if (!it || it.k === 'chain' || it.k === 'vs' || !it.c) return;
  const m = gmLrnOf(it.c.id);
  if (!m) return;
  const c = it.c, ok = m.lrn.ok, typeOn = typeof gmTypeOn !== 'function' || gmTypeOn();
  const typable = typeof gmRunTypable === 'function' && gmRunTypable(c);
  const reset = () => { for (const k of ['fmt', 'gap', 'gapT', 'gapI', 'cue', 'broken']) delete it[k]; };
  let how;
  if (ok === 1 && !m.lrn.miss) {
    const out = typeof gmRealOutput === 'function' ? gmRealOutput(c) : null;
    const exOk = c.b != null && c.a != null && c.a !== c.b && typeof gmExampleOk === 'function' && gmExampleOk(c) && !(typeof GM_NO_EXAMPLE !== 'undefined' && GM_NO_EXAMPLE.has(c.keys));
    const tw = c.raw && c.deck !== 'c' && typeof gmTwists === 'function' ? gmTwists(c).filter(x => x.kind !== 'confuse' && x.keys && x.keys.length > 1) : [];
    const ways = [];
    if (out) ways.push('output');
    if (exOk) ways.push('example');
    // no 'fix the broken command' any more: it showed too much of the answer
    const w = ways.length ? pick(ways) : 'desc';
    reset();
    if (w === 'output') { it.k = 'output'; it.text = out; how = 'what made this?'; }
    else if (w === 'example') { it.k = 'example'; it.text = ''; how = 'what did this to the text?'; }
    else if (w === 'fix') { it.k = 'desc'; it.text = sent(c.desc); const t = pick(tw); it.fmt = 'fix'; it.broken = t.keys; how = 'a gremlin broke it: fix it'; }
    else { it.k = 'desc'; it.text = sent(c.desc); how = 'from memory'; }
  } else {
    reset(); it.k = 'desc'; it.text = sent(c.desc);
    how = ok >= GM_LRN_NEED - 1 ? 'the final check' + (typable && typeOn ? ', written' : '') : m.lrn.miss ? 'once more, from memory' : 'from memory';
  }
  it.learn = { ok, need: GM_LRN_NEED };
  // the final check is written where writing makes sense (unless typing is switched off)
  it.forceType = ok >= GM_LRN_NEED - 1 && typable && typeOn ? true : typeof gmRunForceType === 'function' ? gmRunForceType(D, it) : false;
  if (it.forceType) { D.wbuf = []; D.wtext = ''; }
  D.banner = '✨ LEARNING ' + (c.quiz ? c.cat : c.keys.slice(0, 24)) + ' · step ' + (ok + 1) + ' of ' + GM_LRN_NEED + ': ' + how;
}
function gmLrnEl(it) {
  if (!it || !it.learn) return null;
  const box = el('div', 'du-learn');
  box.appendChild(el('span', 'k', '✨ learning'));
  const p = el('span', 'pips');
  for (let i = 0; i < it.learn.need; i++) p.appendChild(el('i', i < it.learn.ok ? 'on' : i === it.learn.ok ? 'now' : ''));
  box.appendChild(p);
  box.appendChild(el('small', '', it.learn.ok >= it.learn.need - 1 ? 'right now and it is learned' : (it.learn.need - it.learn.ok) + ' right answers, spread out, and it is learned'));
  box.title = 'a new card needs ' + it.learn.need + ' right answers, each a little later and asked another way. a miss is one step back. then it comes back tomorrow, after a night: still right there and it sits';
  return box;
}
// for the gate: cards still learning, and cards learned that wait for their check after a night
function gmLrnCounts() {
  const C = gmState(), out = { learning: 0, sleep: 0 };
  for (const id of C.intro) {
    const m = C.mem && C.mem[id];
    if (!m) continue;
    if (m.lrn) out.learning++;
    else if (m.sp != null && m.sp < 1 && m.s < 3) out.sleep++;
  }
  return out;
}
