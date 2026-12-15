// typeahead: root, the level climb. a game from level 1 to forever with linux, git and C (reading C,
// never writing it). no keyboard needed, and no quiz screens: knowledge is the game mechanic.
//
//   cards      every command is a collectible card with a rarity and a card level. new commands come
//              in card packs. the ability text shows only while a card is new: once you have played it
//              right it fades, after a miss it comes back (faded scaffolding, framed as card levels)
//   duels      a monster announces its attack as a problem; you play the card that solves it.
//              damage, combos, criticals, elites and bosses with a second phase
//   puzzles    simulated, not asked (24-puzzles): a shell dungeon with fog (verb + target), a commit
//              graph to shape with git cards, a pipeline where the data really flows, a pointer lab
//   rewards    stars, coins, a win streak, boosters, a slot machine, crowns for mastered cards
//   learning   the game keeps its own schedule counted in levels (1, 2, 4, 8 ... levels later, sooner
//              after a miss), mistakes show what was right, and a lost level says what to learn.
// its progress lives apart from the decks, the lessons and the xp (hero().climb).
'use strict';

const GM_DECKS = ['linux', 'nvim', 'tmux', 'net', 'git', 'c'];
const GM_GAP = [1, 2, 4, 8, 16, 32, 64];
const GM_BOOST = { hint: ['💡', 'hint', 'shows the right card or the next step'], shield: ['🛡️', 'shield', 'your next mistake is free'], heal: ['❤️', 'heal', '+3 health in a duel, more moves or a run in a puzzle'] };
const GM_PRICE = { hint: 400, shield: 500, heal: 700 };   // rare on purpose: think before you buy
const GM_SYMS = [['coin', '🪙', 28], ['hint', '💡', 13], ['shield', '🛡️', 11], ['heal', '❤️', 11], ['pack', '🎁', 9], ['star', '⭐', 6], ['crown', '👑', 5]];
const GM_CHAPTERS = ['Terminal Town', 'File Forest', 'Commit Coast', 'Pipe Plains', 'Branch Canyon', 'Pointer Peaks', 'Permission Fortress', 'Remote Islands',
  'Memory Mines', 'Rebase Rapids', 'Process Jungle', 'Signal Swamp', 'Header Harbor', 'Stash Steppe', 'Kernel Core', 'Daemon Desert', 'Reflog Ruins',
  'Malloc Marsh', 'Socket Sea', 'Bisect Bay', 'Cron Cliffs', 'Struct Summit', 'Hook Highlands', 'Root Realm'];
const GM_ENEMIES = [['Segfault Slime', '🦠'], ['Zombie Process', '🧟'], ['Fork Bomb', '💣'], ['Null Pointer Ghost', '👻'], ['Bit Rot Beetle', '🪲'], ['Memory Leak Kraken', '🐙'],
  ['Race Condition Wraith', '🌀'], ['Rogue Daemon', '😈'], ['Dependency Hound', '🐺'], ['Infinite Loop Serpent', '🐍'], ['Cron Goblin', '👺'], ['Packet Storm', '🌩️']];
const GM_BOSSES = [['Kernel Panic Golem', '🗿'], ['Merge Conflict Hydra', '🐉'], ['The Root Kit', '🦹'], ['Heap Corruption Titan', '👹'], ['Detached HEAD Lich', '💀']];
const GM_MECH = { pack: ['card pack', '🎴', 'Open the pack, read your new cards, then try them in a training duel.'],
  duel: ['duel', '⚔️', 'The monster announces its attack as a problem. Play the card that solves it. Right cards hit, wrong ones let it hit you.'],
  elite: ['elite duel', '🔥', 'A stronger monster: more cards in your hand that look alike, harder problems, harder hits.'],
  boss: ['boss', '👑', 'A boss with two phases. At half health it gets angry: problems shown as output or situations, harder hits.'],
  dungeon: ['shell dungeon', '🗝️', 'Find the script and run it. Pick a command, then tap what it should work on. Rooms stay dark until you look around.'],
  git: ['branch puzzle', '🌿', 'Play git cards until your commit graph looks like the goal. Each card once, undo if you get lost.'],
  pipe: ['pipeline', '🧪', 'Build a pipe that turns the file into the goal output. Run it: the data really flows.'],
  ptr: ['pointer lab', '🎯', 'Run lines of C until the memory matches the goal. Careful: a NULL pointer crashes.'],
  raid: ['raid', '🏰', 'Several puzzles in a row, one after the other. Each stage has its own moves; your stars are those of your weakest stage.'] };

let GM = null;          // the level being played
let gmMapFrom = 0;      // how far down the map is shown
let gmScreen = 'map';   // map | intro | play | study

/* ------------------------------------------------------------------ the save: apart from everything else */
// cards whose command was corrected keep your progress: the old id moves to the new one, once
const GM_ID_MOVES = { 'w:dig -x 93.184.215.14': 'w:dig -x 1.1.1.1' }, GM_ID_MOVES_V = 1;
function gmMoveIds(C) {
  const mv = (v, d) => {
    if (d > 3 || !v || typeof v !== 'object') return v;
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { if (typeof v[i] === 'string' && GM_ID_MOVES[v[i]]) v[i] = GM_ID_MOVES[v[i]]; else if (v[i] && typeof v[i] === 'object') { if (typeof v[i].id === 'string' && GM_ID_MOVES[v[i].id]) v[i].id = GM_ID_MOVES[v[i].id]; mv(v[i], d + 1); } } return v; }
    for (const k of Object.keys(v)) { if (GM_ID_MOVES[k] && !(GM_ID_MOVES[k] in v)) { v[GM_ID_MOVES[k]] = v[k]; delete v[k]; } }
    for (const k of Object.keys(v)) mv(v[k], d + 1);
    return v;
  };
  try { mv(C, 0); } catch (e) { /* never block the game on this */ }
  C.idMv = GM_ID_MOVES_V;
}
function gmState() {
  const h = hero();
  // version 3: a fresh start for root (cards, packs, coins, levels). lessons and typing are not touched
  if (!h.climb || typeof h.climb !== 'object' || h.climb.ver !== 3) h.climb = { ver: 3, v2: 1, boost: { hint: 1, shield: 1, heal: 1 }, packs: { bronze: 1, silver: 0, gold: 0, icon: 0 } };
  const C = h.climb;
  if (C.idMv !== GM_ID_MOVES_V) gmMoveIds(C);
  if (typeof C.top !== 'number') C.top = 1;
  if (!C.stars || typeof C.stars !== 'object') C.stars = {};
  if (typeof C.coins !== 'number') C.coins = 100;
  if (!C.cards || typeof C.cards !== 'object') C.cards = {};
  if (!Array.isArray(C.intro)) C.intro = [];
  if (!C.learned || typeof C.learned !== 'object') C.learned = {};
  if (!C.tut || typeof C.tut !== 'object') C.tut = {};
  if (!C.seen || typeof C.seen !== 'object') C.seen = {};
  // the first version had other boosters: what you had is kept as hints and heals
  if (!C.v2) { const b = C.boost || {}; C.boost = { hint: Math.max(3, (b.fifty || 0) + (b.peek || 0)), shield: b.shield != null ? b.shield : 2, heal: Math.max(2, b.moves || 0) }; C.v2 = 1; }
  for (const k of ['streak', 'spins', 'plays', 'wins', 'jackpots', 'bestStreak', 'packProg']) if (typeof C[k] !== 'number') C[k] = 0;
  if (!C.packs || typeof C.packs !== 'object') C.packs = { bronze: 1, silver: 1, gold: 0, icon: 0 };
  for (const k of ['copies', 'finish', 'skill', 'skin', 'sets']) if (!C[k] || typeof C[k] !== 'object') C[k] = {};
  if (!Array.isArray(C.pending)) C.pending = [];
  if (!C.tierFix && typeof gmTierFix === 'function') gmTierFix(C);
  if (!C.halved && typeof gmHalveDeck === 'function') gmHalveDeck(C);
  if (!C.ladderFix && typeof gmLadderTrim === 'function') gmLadderTrim(C);
  // cards you have not opened the page of yet wear a NEW badge (the ones from before this count as seen)
  if (!C.viewed || typeof C.viewed !== 'object') { C.viewed = {}; for (const id of C.intro) C.viewed[id] = 1; }
  // the level each card came in: an early level only uses the cards you had by then
  if (!C.introAt || typeof C.introAt !== 'object') {
    C.introAt = {};
    for (const [L, ids] of Object.entries(C.learned)) for (const id of ids) if (C.introAt[id] == null || +L < C.introAt[id]) C.introAt[id] = +L;
    for (const id of C.intro) if (C.introAt[id] == null) C.introAt[id] = C.top;
  }
  return C;
}
const gmSave = () => saveHero();
const gmCard = id => { for (const d of GM_DECKS) { const c = DECKS[d].cards.find(x => x.id === id); if (c) return c; } return null; };
// Project a collectible into a question only when a dive presents it. The original
// id still owns the schedule, unlocks and rewards, including on a resumed turn.
const gmDiveQuiz = c => c?.deck === 'c' && c.own == null && window.TA_C_DIVE?.[c.keys];
function gmDiveCard(c) {
  const quiz = gmDiveQuiz(c);
  if (!quiz) return c;
  return { ...c, base: c, quiz, keys: quiz.answer, altKeys: quiz.alt, desc: quiz.prompt,
    tokens: rawTokens(quiz.answer), alts: quiz.alt.map(rawTokens), w: quiz.why, m: '', parts: null };
}
function gmDiveOptions(c) {
  const traps = c.quiz.wrong.map((keys, i) => ({ ...c, id: c.id + '#choice' + i,
    trap: true, keys, desc: '', why: c.w }));
  return shuffle([c, ...traps]);
}
const gmPool = () => GM_DECKS.flatMap(d => DECKS[d].cards.filter(c => !c.own && !(typeof GM_NOT_A_QUESTION === 'object' && GM_NOT_A_QUESTION.has(c.keys))));
const gmCrowned = () => Object.values(gmState().cards).filter(v => v[0] >= 4).length;
const gmChapter = L => Math.ceil(L / 10);
const gmChapterName = ch => GM_CHAPTERS[(ch - 1) % GM_CHAPTERS.length] + (ch > GM_CHAPTERS.length ? ' ' + ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.min(8, Math.floor((ch - 1) / GM_CHAPTERS.length) - 1)] : '');
const gmHue = ch => (ch * 47 + 220) % 360;

/* ------------------------------------------------------------------ what a level is */
// ten levels a chapter: three packs (one per subject), duels, the puzzles, a hard level at 7 and the
// boss at 10. every 25th level is legendary. everything grows with the chapter
function gmSpec(L) {
  // only cards for now: packs, duels (with traits and waves), elites, the boss. three packs a chapter,
  // rotating over linux, nvim, git and C; level 7 is a hard elite, 10 the boss, every 25th legendary
  const ch = gmChapter(L), pos = ((L - 1) % 10) + 1;
  const kind = [null, 'pack', 'duel', 'duel', 'pack', 'duel', 'elite', 'elite', 'pack', 'duel', 'boss'][pos];
  const legendary = L % 25 === 0 && pos !== 10;
  const k = legendary ? 'elite' : kind;
  const hard = pos === 7 || legendary, boss = pos === 10;
  const slot = pos === 1 ? 0 : pos === 4 ? 1 : 2;
  const deck = GM_DECKS[((ch - 1) * 3 + slot) % GM_DECKS.length];
  const chal = Math.min(5, Math.max(0.3, 0.4 + (ch - 1) * 0.3 + (hard ? 1 : 0) + (boss ? 0.6 : 0) + (legendary ? 0.6 : 0) - (pos <= 2 ? 0.3 : 0)));
  return { L, ch, pos, kind: k, raid: null, deck, hard, boss, legendary, elite: k === 'elite', chal, newN: Math.min(10, GM_DECKS.length * (L === 1 ? 2 : 1) + Math.floor((ch - 1) / 3)) };
}

/* ------------------------------------------------------------------ the game's own schedule */
// a card the game has taught: [box, due (in levels played), right, seen]. box 4 and up wears a crown
const gmLevelPool = L => { const C = gmState(), no = C.noask || {}; return C.intro.filter(id => !no[id] && (L == null || (C.introAt[id] != null ? C.introAt[id] : 0) <= L)).map(gmCard).filter(c => c && !GM_NOT_A_QUESTION.has(c.keys)); };
// how much each subject should come up: the same for all (not by the number of cards), and more for
// the ones you are weaker in (a lower average card level), so all of them grow together
function gmSubjWeights(maxL) {
  const by = {};
  for (const c of gmLevelPool(maxL)) { const b = by[c.deck] || (by[c.deck] = { n: 0, box: 0 }); b.n++; b.box += gmBox(c); }
  const str = {};
  for (const d in by) str[d] = by[d].box / by[d].n;
  const ds = Object.keys(str), avg = ds.length ? ds.reduce((a, d) => a + str[d], 0) / ds.length : 0, w = {};
  for (const d of ds) w[d] = Math.max(0.5, Math.min(2.2, 1 + (avg - str[d]) / 2.5));
  return w;
}
// how much a card should come up: due and new ones more, every level you have on it less
// the memory model: FSRS (free spaced repetition scheduler, the open algorithm that beat anki's SM-2 on
// millions of real reviews). every card has a stability S (in days: how long the memory holds) and a
// difficulty D. the chance you still know it after t days is R = (1 + 19/81 * t/S)^-0.5, so R is 90% at
// t = S. a card is due when R falls to 90%. an answer changes S: a right answer when you had almost
// forgotten it (low R) makes the memory much more stable, right again a few minutes later adds almost
// nothing (spacing effect and desirable difficulty in one formula). real time and sleep count, not
// the number of questions. inside a session, cards still being learned (S under a day) come back after
// a few questions (learning steps), never within 8 questions of the last time
const FSRS_W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const GM_QMIN = 8, GM_DAY = 864e5;
let gmNow = () => Date.now();
const fsrsR = (t, S) => Math.pow(1 + (19 / 81) * Math.max(0, t) / Math.max(0.01, S), -0.5);
const fsrsD0 = g => Math.min(10, Math.max(1, FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1));
// the card level from the stability: Lv 1 under a day ... Lv 7 a hundred days and more
const GM_S_LV = [1, 5, 10, 21, 45, 100];
const gmBoxOfS = S => { let b = 0; while (b < GM_S_LV.length && S >= GM_S_LV[b]) b++; return b; };
// the memory of a card; old saves: from the card level you had (as if half of its time had passed)
function gmMem(id) {
  const C = gmState(); C.mem = C.mem || {};
  let m = C.mem[id];
  if (!m) {
    const v = C.cards[id];
    if (!v || !v[3]) return null;
    const S = [0.5, 3, 7, 10, 12, 14, 14][Math.min(6, v[0])];
    m = C.mem[id] = { s: S, d: 5, t: gmNow() - S * 0.5 * GM_DAY, n: v[3], l: 0 };
  }
  return m;
}
// a review: g 1 again (wrong), 2 hard (right with help, or picked from cards), 3 good (written), 4 easy (written and sure)
function gmMemReview(id, g) {
  const C = gmState(); C.mem = C.mem || {};
  const now = gmNow(), m = gmMem(id), W = FSRS_W;
  if (!m) { C.mem[id] = { s: W[g - 1], d: fsrsD0(g), t: now, n: 1, l: g === 1 ? 1 : 0 }; return C.mem[id]; }
  const t = (now - m.t) / GM_DAY, R = fsrsR(t, m.s);
  if (g === 1) m.s = Math.min(m.s, W[11] * Math.pow(m.d, -W[12]) * (Math.pow(m.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
  else m.s = m.s * (Math.exp(W[8]) * (11 - m.d) * Math.pow(m.s, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1) + 1);
  // right after a real gap: proof. without it the model never believes more than two weeks (57-pace.js)
  if (g >= 2 && t > (m.gap || 0)) m.gap = t;
  m.s = Math.max(0.05, Math.min(typeof gmMemTop === 'function' ? gmMemTop(m) : 36500, m.s));
  m.d = Math.min(10, Math.max(1, W[7] * fsrsD0(4) + (1 - W[7]) * (m.d - W[6] * (g - 3))));
  // right again after a night (or later): the proof that it stuck (counts only for cards learned the new way)
  if (m.sp != null && g >= 2 && t >= 0.5) {
    m.sp++;
    // the first check after a night: show it. this is the moment a card really sticks (consolidation in sleep)
    if (m.sp === 1 && typeof gmCardLvFx === 'function') { const c = gmCard(id); if (c && view !== 'ocean' && view !== 'lumen' && gmScreen !== 'relay') setTimeout(() => gmCardLvFx(c, 0, 0, 'stuck'), 250); if (typeof gmXpAdd === 'function') gmXpAdd(5); if (typeof gmTrophy === 'function') setTimeout(() => gmTrophy('stuck'), 0); }
  }
  m.t = now; m.n++; if (g === 1) m.l++;
  return m;
}
// how much a card wants to come now: above 1 it is due (the more overdue, the more)
function gmReady(c) {
  const C = gmState(), id = c.id, last = (C.lastQ || {})[id], qn = C.qn || 0;
  const m = gmMem(id), now = gmNow();
  const days = m ? (now - m.t) / GM_DAY : 0;
  // Question gaps space practice within a session. A real interval also
  // counts, even if a small deck has not supplied eight more questions.
  if (m?.lrn) return gmLrnReady(m, days >= 0.5 ? null : last, qn);
  // A hint leaves the original interval intact. Give the clue time to fade
  // before treating another answer as independent recall.
  const elapsed = m && days >= Math.max(0.5, m.s);
  const justHelped = m?.lastCue && now - m.lastCue < GM_DAY / 2;
  if ((!elapsed || justHelped) && last != null && qn - last < GM_QMIN) return 0;
  if (!m) return 2.5;   // never asked
  if (elapsed) return 1 + Math.max(0, Math.min(2, (0.9 - fsrsR(days, m.s)) * 10));
  // A graduate with a prior miss starts at 0.8 days. Its first delayed
  // check must not turn back into a same-session learning step.
  if (m.sp === 0 && m.s >= 0.8) return 0;
  // still being learned: learning steps in questions (8 after a miss, 15 after a right one)
  // right three times in a row today: more of it today adds nothing, sleep does the rest. it rests until tomorrow
  if (m.s < 1) { const q3 = (C.sure3 || {})[id]; if (q3 && q3.r >= 3 && q3.n >= 3 && q3.d === gmDayNow()) return 0.1; }
  if (m.s < 1) return last == null ? 1.5 : (qn - last) / (m.l && m.s < 0.6 ? 8 : 15);
  return Math.pow((1 - fsrsR(days, m.s)) / 0.1, 3);
}
// how many cards are due right now (for the bar and the home)
const gmDueCount = () => gmLevelPool(null).filter(c => gmReady(c) >= 1).length;
function gmCardWeight(c) {
  const C = gmState(), r = gmReady(c);
  const w = r <= 0 ? 0.0005 : r >= 1 ? Math.min(3, r) : 0.02 + 0.6 * r * r * r;
  return w * ((C.marked || {})[c.id] ? 2.5 : 1) * ((C.hard || {})[c.id] ? 3 : 1) * ((C.known || {})[c.id] ? 0.2 : 1);
}
const gmPickW = (arr, wf) => { const ws = arr.map(wf), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return i; } return arr.length - 1; };
// the cards for a fight: subject by weight, then a card of it by weight, until there are enough
function gmDueFirst(k, onlyDecks, maxL) {
  const groups = {};
  for (const c of gmLevelPool(maxL)) if (!onlyDecks || onlyDecks.includes(c.deck)) (groups[c.deck] = groups[c.deck] || []).push(c);
  const sw = gmSubjWeights(maxL), out = [];
  while (out.length < k) {
    const ds = Object.keys(groups).filter(d => groups[d].length);
    if (!ds.length) break;
    const d = ds[gmPickW(ds, x => sw[x] || 1)], g = groups[d];
    out.push(g.splice(gmPickW(g, gmCardWeight), 1)[0]);
  }
  return out;
}
function gmGrade(id, right, assisted, sure, written) {
  if (typeof gmHardGrade === 'function') gmHardGrade(id, right, assisted);
  // how good was the evidence? wrong 1, right with help or picked from cards 2, written 3, written and sure 4
  if (written == null) written = !!(GM && GM.D && typeof duelTyping === 'function' && duelTyping(GM.D));
  const g = !right ? 1 : assisted || !written ? 2 : sure ? 4 : 3;
  if (typeof gmDayAnswer === 'function') gmDayAnswer(right);
  if (typeof gmFormLog === 'function' && !(right && assisted)) gmFormLog(right ? 1 : 0);
  { const C0 = gmState(); C0.qn = (C0.qn || 0) + 1; C0.lastQ = C0.lastQ || {}; C0.lastQ[id] = C0.qn; }
  const C = gmState(), v = C.cards[id] || [0, C.plays + 1, 0, 0];
  const was = v[0];
  gmMem(id);
  // a new card learns first (42-learn.js): 3 right recalls, spread out, asked in other ways. then FSRS
  const m = (typeof gmLrnGrade === 'function' && gmLrnGrade(id, g, !!assisted)) || gmMemReview(id, g);
  delete m.lastCue;
  v[3]++;
  if (right) v[2]++;
  // the card level shows the memory: Lv 1 under a day ... Lv 7 a hundred days and more
  v[0] = right ? Math.max(was, gmBoxOfS(m.s)) : gmBoxOfS(m.s);   // a right answer never costs a level
  // sure and wrong: a false memory, back to the start
  if (!right && sure) { v[0] = 0; m.s = Math.min(m.s, 0.3); }
  v[1] = C.plays + Math.max(1, Math.round(m.s));
  C.cards[id] = v;
  // xp for your figure (46-xp.js): right 1, written 3, a card level up 5
  if (typeof gmXpAdd === 'function') gmXpAdd((right ? (written && !assisted ? 3 : 1) : 0) + (v[0] > was ? 5 : 0));
  return was < 4 && v[0] >= 4;
}
// the first real answer about a card in a level counts. not real: an answer while the card showed its
// text (a first look in training: the next answer from memory counts), with a hint, or "not sure"
function gmRecord(c, right, assisted, saw, conf) {
  const g = GM;
  if (!c || !g) return;
  if (!right && !g.missed.includes(c)) g.missed.push(c);
  if (saw) return;
  // only the first answer of a level counts, except while a card is still being learned: every step counts
  if (g.res[c.id] && !(typeof gmLrnIs === 'function' && gmLrnIs(c.id))) return;
  const help = !!assisted || conf === 'unsure';
  g.res[c.id] = { right, assisted: help, conf };
  if (gmGrade(c.id, right, help, conf === 'sure')) g.crowns++;
  if (g.run && typeof gmTrophyAfter === 'function') gmTrophyAfter(c, right);
  if (right && !help && typeof gmSealHit === 'function') { const su = gmSealHit(c); if (su) g.sealUp = su; }
  const up = gmFinishUp(c.id);
  if (up) { toast(FINISH[up][1] + ' ' + c.keys + ' is ' + FINISH[up][0] + ' now'); sfx('star'); }
}
function gmNewCards(spec) {
  const C = gmState();
  if (C.learned[spec.L]) return C.learned[spec.L].map(gmCard).filter(Boolean);
  // a chapter pack holds a card of every subject (the next ones on each path), so from the first
  // level on your deck has all of them; when every path is done, the weakest cards come back
  // the gate: at most 2 new cards, and only as many as there is room for (see gmNewRoom)
  const room = typeof gmNewRoom === 'function' ? Math.min(GM_NEW_PER_LEVEL, gmNewRoom()) : spec.newN;
  let cs = room > 0 ? gmNextNew(Math.min(spec.newN, room)) : [];
  // no room (or nothing new): a review pack with your weakest cards
  if (!cs.length) cs = C.intro.map(gmCard).filter(Boolean).sort((a, b) => (C.cards[a.id] || [0])[0] - (C.cards[b.id] || [0])[0]).slice(0, 4);
  return cs;
}

/* ------------------------------------------------------------------ cards */
// the section of a card in its subject, by how far in it is: basic, solid, advanced, pro
function gmRarity(c) {
  const n = DECKS[c.deck].units.length, f = c.unit / Math.max(1, n - 1);
  return f < 0.3 ? 'common' : f < 0.6 ? 'rare' : f < 0.85 ? 'epic' : 'legendary';
}
const GM_TIER = { common: 'basic', rare: 'solid', epic: 'advanced', legendary: 'pro' };
const gmBox = c => (gmState().cards[(c.base || c).id] || [0])[0];
// a card: subject, rarity, the command, its ability (only while it is new) and its level
// a command as words that never break inside: a line break on a card is always a space
function cmdWords(box, text, names) {
  // where the names are in the whole command (a message with a space is one name), then word by word
  const s = String(text), on = new Array(s.length).fill(false), ns = [...new Set((names || []).map(String).filter(Boolean))].sort((x, y) => y.length - x.length);
  if (ns.length) { const re = new RegExp('(^|[^\\w.])(' + ns.map(escRe).join('|') + ')(?=$|[^\\w])', 'g'); let m; while ((m = re.exec(s))) { const at = m.index + m[1].length; for (let j = at; j < at + m[2].length; j++) on[j] = true; re.lastIndex = at + m[2].length; } }
  let pos = 0;
  s.split(' ').forEach((t, i) => {
    if (i) box.appendChild(document.createTextNode(' '));
    const w = el('span', 'tk' + (t.length > 18 ? ' long' : ''));
    let j = 0;
    while (j < t.length) { const f = on[pos + j]; let e = j; while (e < t.length && on[pos + e] === f) e++; const part = t.slice(j, e); w.appendChild(f ? el('span', 'nm', part) : document.createTextNode(part)); j = e; }
    box.appendChild(w);
    pos += t.length + 1;
  });
  return box;
}
function gmCardFace(c, o) {
  o = o || {};
  const box = gmBox(c), r = gmRarity(c), showAb = !o.noAbility && (o.ability || (box === 0 && !o.duel)) && !(c.trap && !c.desc);
  // in a fight no level, power, seal or crown: nothing that tells the answer. the finish (foil, holo,
  // icon, prism) and the edition do show: a trap carries the same finish as its real card, so the look
  // never gives the answer away
  const plain = !!o.duel, C0 = gmState(), bid = (c.base || c).id, deco = !c.vs && !c.stmt && !c.written;
  const fin = deco ? (C0.finish[bid] || 0) : 0, skin = deco ? ((C0.skin || {})[bid] || '') : '';
  const card = el(o.tag || 'button', 'gc gc-' + c.deck + (c.vs ? ' gc-vs' : '') + (c.stmt ? ' gc-st' : '') + ' r-' + r + ' f-' + fin + (skin ? ' s-' + skin : '') + (o.cls ? ' ' + o.cls : ''));
  card.appendChild(el('span', 'gc-art', gmArt(c)));
  if (fin) card.appendChild(el('span', 'gc-foil'));
  card.appendChild(el('span', 'gc-glare'));
  if (skin) card.appendChild(el('span', 'gc-ed', GM_SKINS[skin][0]));
  const top = el('div', 'gc-top');
  top.appendChild(el('span', 'gc-sub', SUBJ_NAME[c.deck]));
  top.appendChild(el('span', 'gc-tier', GM_TIER[r]));
  top.appendChild(el('span', 'gc-gem', ''));
  card.appendChild(top);
  // tmux keys as tmux writes them: C-b d
  const shown = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
  if (c.stmt) { const st = el('div', 'gc-stmt'); for (const line of String(c.keys).split('  ·  ')) { const [k, ...d] = line.split(': '); const r = el('div'); r.appendChild(el('code', '', k)); r.appendChild(el('span', '', d.join(': '))); st.appendChild(r); } card.appendChild(st); }
  else card.appendChild(cmdWords(el('div', 'gc-cmd' + (shown.length > 22 ? ' long' : shown.length > 14 ? ' mid' : '')), shown, c.raw || /^[:/?]/.test(c.keys) ? namesOf(c) : []));
  if (plain) { if (showAb) card.appendChild(el('div', 'gc-ab', sent(c.desc))); if (o.n != null) card.appendChild(el('span', 'gc-n', String(o.n))); return card; }
  card.appendChild(el('div', 'gc-ab' + (showAb ? '' : ' faded'), showAb ? sent(c.desc) : o.noAbility ? 'hidden in the fog' : 'you know this one'));
  const lv = el('div', 'gc-lv');
  lv.appendChild(el('span', '', 'Lv ' + (box + 1)));
  const pips = el('span', 'gc-pips');
  for (let i = 0; i < 6; i++) pips.appendChild(el('i', i < box ? 'on' : ''));
  lv.appendChild(pips);
  card.appendChild(lv);
  card.appendChild(el('span', 'gc-pow', '⚔' + gmPower(c)));
  if (fin) card.appendChild(el('span', 'gc-fin', FINISH[fin][1]));
  if (box >= 4) card.appendChild(el('span', 'gc-crown', '👑'));
  if (!c.trap && (gmState().marked || {})[(c.base || c).id]) card.appendChild(el('span', 'gc-mark', '📌'));
  if (!c.trap && typeof gmSealed === 'function' && gmSealed(c)) { card.classList.add('sealed'); card.appendChild(el('span', 'gc-seal', '🔒 ' + (gmSeals()[c.id] || 0) + '/' + GM_SEAL)); }
  if (o.n != null) card.appendChild(el('span', 'gc-n', String(o.n)));
  return card;
}

/* ------------------------------------------------------------------ duels */
// traits make monsters different, like relics: each one changes how the duel plays
const GM_TRAITS = {
  armored: ['🛡️', 'armored', 'takes damage only from your second right card in a row'],
  thorns: ['🌵', 'thorns', 'a wrong card hurts you twice as much'],
  fog: ['🌫️', 'fog', 'no card shows its text, not even new ones'],
  mimic: ['🎭', 'mimic', 'your hand is full of look-alikes'],
  regen: ['💚', 'regenerates', 'heals 1 every turn'],
  cursed: ['🕯️', 'cursed', 'problems come as situations, outputs and pictures'],
};
function duelTraits(spec, o) {
  if (o.training || o.traits === false) return [];
  const n = spec.boss ? Math.min(3, 1 + Math.floor(spec.ch / 4)) : spec.elite ? (spec.ch >= 3 ? 2 : 1) : spec.ch >= 2 && Math.random() < 0.45 ? 1 : 0;
  return shuffle(Object.keys(GM_TRAITS)).slice(0, n);
}
function duelMake(spec, o) {
  o = o || {};
  const info = o.info || null, mod = info ? info.mod : null, maxL = o.maxL != null ? o.maxL : Infinity;
  let pool = o.cards || gmDueFirst(Math.min(14, 6 + Math.floor(spec.ch / 2)), null, maxL);
  // subject day: the subject you have most cards of in this level
  let focus = null;
  if (mod === 'focus') { const by = {}; for (const c of gmLevelPool(maxL)) by[c.deck] = (by[c.deck] || 0) + 1; focus = Object.keys(by).sort((a, b) => by[b] - by[a])[0]; if (by[focus] >= 4) pool = gmDueFirst(14, [focus], maxL); else focus = null; }
  const ros = info ? info.foe : spec.boss ? GM_BOSSES[(spec.ch - 1) % GM_BOSSES.length] : GM_ENEMIES[(spec.L * 7 + spec.ch) % GM_ENEMIES.length];
  // your cards hit with their power (rarity, finish, edition, crown): monsters have plenty of health
  let hp = o.hp || Math.round(Math.min(18, 5 + Math.floor(spec.ch / 2) + (spec.elite ? 3 : 0) + (spec.boss ? 6 : 0)) * 1.8);
  if (mod === 'swarm') hp = Math.max(3, Math.round(hp / 4));
  if (mod === 'rush') hp = Math.round(hp * 0.6);
  if (mod === 'goblin') hp = Math.round(hp * 0.9);
  const traits = (info ? info.traits : o.traitList || duelTraits(spec, o)).concat(mod === 'blind' ? ['fog'] : [], mod === 'mirror' ? ['cursed'] : []);
  const D = { pool, queue: shuffle(pool.slice()), traits,
    enemy: { name: o.name || ros[0], ico: o.ico || ros[1], hp, max: hp, atk: o.atk || 2 + Math.floor(spec.ch / 4) + (spec.elite ? 1 : 0) + (spec.boss ? 1 : 0) },
    me: { hp: mod === 'glass' ? 4 : 10, max: mod === 'glass' ? 4 : 10 }, wave: 1, waves: mod === 'swarm' ? 5 : o.training || spec.boss || o.waves === 1 || mod === 'goblin' ? 1 : Math.min(3, 1 + Math.floor(spec.ch / 6) + (spec.elite && spec.ch >= 5 ? 1 : 0)),
    mod, focus, maxL, el: info ? info.el : 'shock', limit: mod === 'goblin' ? 12 : 0, loot: 0, stats: { miss: 0, chains: 0, subj: new Set() },
    hand: [], handN: Math.min(8, (o.training ? 4 : 5) + Math.floor(spec.ch / 4) + (spec.elite || spec.boss ? 1 : 0) + (traits.includes('mimic') ? 1 : 0)),
    combo: 0, best: 0, phase: 1, fx: null, note: null, turn: 0, training: !!o.training, taught: new Set(), conf: null, od: 0, odArmed: false, sureRun: 0, write: gmTypeOn(), wbuf: [], wtext: '' };
  if (mod === 'swarm') D.enemy.atk = Math.max(1, D.enemy.atk - 1);
  if (pool.length) duelNext(D, spec);
  if (!o.training && typeof gmTaunt === 'function') gmTaunt(D, spec.boss ? 'boss' : 'start');
  return D;
}
const duelHas = (D, t) => D.traits.includes(t);
// training: a new card shows its text the first time (a first look), after that it is from memory
const duelTeach = (D, c) => D.training && !c.trap && gmBox(c) === 0 && !D.taught.has(c.id);
// two steps of a real scenario, both cards in your deck: "first this, then that"
function duelChain(D) {
  const asked = GM && GM.run && typeof gmRunWasAsked === 'function' ? gmRunWasAsked : () => false;
  const W = window.TA_WORLD || {}, known = new Set(gmLevelPool(D.maxL === Infinity ? null : D.maxL).filter(c => (!D.focus || c.deck === D.focus) && !asked(c.id)).map(c => c.id)), out = [];
  for (const d of GM_DECKS) for (const sc of Object.values(W[d] || {})) for (let i = 0; i + 1 < sc.steps.length; i++) {
    const a = DECKS[d].cards.find(c => c.keys === sc.steps[i][1]), b = DECKS[d].cards.find(c => c.keys === sc.steps[i + 1][1]);
    if (GM?.run && (gmDiveQuiz(a) || gmDiveQuiz(b))) continue;
    if (a && b && a !== b && known.has(a.id) && known.has(b.id)) out.push({ sc, a, b, sa: sc.steps[i][0], sb: sc.steps[i + 1][0] });
  }
  return out.length ? pick(out) : null;
}
// what the monster wants: the task, the situation, what you would see, a before and after, or a chain
function duelIntent(c, spec, D) {
  if (GM?.run) {
    const question = gmDiveCard(c);
    if (question.quiz) return { k: 'desc', c: question, text: question.desc };
  }
  const cursed = duelHas(D, 'cursed') || D.phase >= 2;
  // a card that has to come now (new, trophy, revenge, wanted, or in its learning steps) is never pushed aside by a chain or a versus
  const must = !!c && ((D.freshLive && D.freshLive.has(c.id)) || (D.revengeLive && D.revengeLive.has(c.id)) || c.id === D.wanted || (typeof gmLrnIs === 'function' && gmLrnIs(c.id)));
  // a versus question: the difference between things that get mixed up
  if (!must && !D.training && typeof gmVsIntent === 'function' && D.turn > 1 && Math.random() < (spec.boss ? 0.25 : 0.16)) { const vs = gmVsIntent(D); if (vs && !(GM && GM.run && typeof gmRunWasAsked === 'function' && gmRunWasAsked('vs:' + vs.vs.id))) return vs; }
  if (!must && !D.training && (spec.ch >= 3 || D.mod === 'chains') && Math.random() < (D.mod === 'chains' ? 0.7 : spec.boss ? 0.3 : 0.2)) {
    const ch = duelChain(D);
    // each step says exactly what to do (the task of the card); the story line is only context
    if (ch) return { k: 'chain', c: ch.a, cs: [ch.a, ch.b], step: 0, text: ch.sc.title, says: [sent(ch.a.desc), sent(ch.b.desc)], hints: [ch.sa, ch.sb] };
  }
  // the task, said exactly, is the question. variety only where it is a real question too: real terminal
  // output of a shell command, or a before / after that shows what an nvim command does
  const v = ['desc'];
  if (gmRealOutput(c) && (spec.ch >= 2 || cursed) && !D.training) v.push('output');
  if (c.b != null && c.a != null && c.a !== c.b && !GM_NO_EXAMPLE.has(c.keys) && typeof gmExampleOk === 'function' && gmExampleOk(c) && (spec.ch >= 2 || cursed) && !D.training) v.push('example');
  // a card you already had in this run is asked another way, where there is one
  const R0 = GM && GM.run && typeof gmRunState === 'function' ? gmRunState() : null, again = !!(R0 && R0.askN && R0.askN[c.id] > 1);
  const k = (cursed || again) && v.length > 1 ? pick(v.slice(1)) : pick(v);
  return k === 'when' ? { k, text: sent(c.w) } : k === 'output' ? { k, text: gmRealOutput(c) } : k === 'example' ? { k, text: '' } : { k, text: sent(c.desc) };
}
// output that you would really see in a terminal: not for lines of C, not "(no output)", not notes
// like "count == 0" or "a -> b"
const GM_NO_EXAMPLE = new Set(['i', 'a', 'I', 'A', '<Esc>', 'gi', 'v', 'V', '<C-v>', 'gv']);
// outputs that more than one card of a subject prints (pwd and cd -, exit and ctrl+d): never asked as
// "which command shows this?", because two answers would be right
let GM_OUT_TWICE = null;
function gmOutShared(c) {
  if (!GM_OUT_TWICE) {
    GM_OUT_TWICE = new Set();
    const seen = {};
    for (const d of GM_DECKS) for (const x of DECKS[d].cards || []) { const m = typeof gmOutMask === 'function' ? gmOutMask(x) : outOf(x); if (!m) continue; const key = d + '|' + m; if (seen[key] && seen[key] !== x.keys) GM_OUT_TWICE.add(key); else seen[key] = x.keys; }
  }
  const m = typeof gmOutMask === 'function' ? gmOutMask(c) : outOf(c);
  return !!m && GM_OUT_TWICE.has(c.deck + '|' + m);
}
// checked by hand, one by one: outputs that do not point to exactly one command, or that hide a file, host,
// url, commit or path of the command (you could not write it from the output). a bare value (an ip, a
// number, a hash, a name), the contents of a file (cat, head and less print the same), an option you
// cannot see in the output (ping -c, tail -f, tar -tzf), the same message from another command (git merge
// and git pull, commit -m and cherry-pick), or no output of the command at all (chmod prints nothing)
const GM_OUT_NOASK = new Set(["ls", "cat config.yml", "tail -f app.log", "grep error app.log", "grep -i error app.log", "grep -v debug app.log", "find . -name \"*.log\"", "find . -type d -name node_modules", "find . -mtime -1", "find . -size +100M", "history", "history | grep ssh", "sort names.txt", "sudo !!", "chmod +x deploy.sh", "chmod 644 notes.txt", "chmod 600 id_rsa", "chmod -R 755 public", "sudo chown -R www-data:www-data /var/www", "whoami", "which python3", "cut -d, -f2 data.csv", "awk '{print $1}' app.log", "sed 's/foo/bar/g' in.txt", "grep -rn TODO src", "find . -name \"*.py\" | xargs wc -l", "make test || echo failed", "sleep 60 &", "echo $PATH", "sudo -i", "fg", "uptime", "journalctl -u nginx -f", "ping -c 4 example.com", "scp app.tar.gz you@server:/tmp", "rsync -av src/ you@server:app/", "lsof -i :3000", "ip a", "dig example.com", "tar -tzf app.tar.gz", "zip -r site.zip site", "du -sh .", "du -sh * | sort -h", "mkdir demo && cd demo", "for f in *.txt; do echo $f; done", "awk -F, '{sum += $3} END {print sum}' data.csv", "rsync -av --delete src/ backup/", "du -ah . | sort -rh | head -n 20", "curl -s localhost:8080/api | jq .", "tmux show-buffer", "tmux capture-pane -p -S -100", "tmux display -p '#S'", "hostname", "ipconfig getifaddr en0", "ping -c 3 1.1.1.1", "ping -c 3 example.org", "curl ifconfig.me", "networksetup -getdnsservers Wi-Fi", "cat /etc/hosts", "dig example.org", "dig +short example.org", "lsof -iTCP -sTCP:LISTEN -n -P", "lsof -i :8080", "curl localhost:8080", "curl https://example.org", "curl -L http://example.org", "curl -o page.html https://example.org", "curl -X POST -d 'name=ada' https://example.org/form", "curl -H 'Accept: application/json' https://api.example.org", "curl -s -o /dev/null -w '%{http_code}' https://example.org", "ssh you@server uptime", "scp you@server:/var/log/app.log .", "sudo tcpdump -i en0 port 53", "sudo tcpdump -n host 1.1.1.1", "nmap -p 1-1000 192.168.1.10", "git commit -m \"first commit\"", "git commit -am \"fix typo\"", "git commit --amend --no-edit", "git cherry-pick a1b2c3d", "git merge --continue", "git diff", "git diff --staged", "git diff main..feature", "git rm --cached .env", "git reset --hard HEAD", "git reset --hard HEAD@{1}", "git switch main", "git switch -", "git merge feature", "git pull", "git pull --rebase", "git branch -d feature", "git branch -D feature", "git stash apply stash@{1}", "git show HEAD", "git log -p notes.txt", "git log --author=\"Ada\"", "git log -S \"foo\"", "git log main..feature", "git log --since=\"2 weeks\"", "git log --follow notes.txt", "git grep TODO", "git rebase -i HEAD~3", "git rebase -i --autosquash main", "git bisect reset", "git symbolic-ref HEAD", "git rev-parse HEAD", "git cat-file -t HEAD", "git hash-object notes.txt", "git rev-list --count HEAD", "git merge-base main feature", "git gc", "sort names.txt | uniq -c", "diff a.txt b.txt", "sort access.log | uniq -c | sort -rn | head", "nohup ./server &", "curl -I https://example.com", "curl -i https://example.org", "ssh-copy-id you@server", "time make", "wget https://example.org/file.zip", "traceroute example.org", "sudo mtr example.org", "openssl s_client -connect example.org:443", "iperf3 -c server", "git clone https://github.com/you/app.git", "git revert HEAD", "git blame main.c", "git commit --fixup a1b2c3d", "git bisect good v1.0", "git worktree add ../hotfix hotfix", "git cat-file -p HEAD", "git ls-tree HEAD", "dig @1.1.1.1 example.org"]);
// any output that is only one bare value is never a question either (also for cards added later)
const gmBareOut = m => /^\s*(\d{1,3}(\.\d{1,3}){3}|[\d.,]+\s*[KMGTkmg%]?i?B?|[0-9a-f]{7,40}(\.\.\.)?|[~.]?\/[\w.\/-]*|[\w.@-]+)\s*$/.test(m);
function gmRealOutput(c) {
  const m = outOf(c);
  if (!m || !c.raw) return null;
  if (gmOutShared(c) || GM_OUT_NOASK.has(c.keys) || gmBareOut(m)) return null;
  if (c.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(c.keys)) return null;
  if (/^\(|->| == |^\$ /.test(m) || m.length < 3) return null;
  return m;
}
function duelNext(D, spec) {
  const inRun = GM && GM.run && typeof gmRunDraw === 'function';
  let c;
  // the descent: never a question you already answered in this run (until you answered them all)
  if (inRun) c = gmRunDraw(D);
  else {
    if (!D.queue.length) D.queue = shuffle(D.pool.slice());
    c = D.queue.shift();
    if (D.intent && c === D.intent.c && D.queue.length) { D.queue.push(c); c = D.queue.shift(); }
  }
  D.turn++;
  if (inRun && typeof gmRunTurn === 'function') gmRunTurn(D);
  if (inRun && typeof gmVarTurn === 'function') gmVarTurn(D);
  const heal = (duelHas(D, 'regen') ? 1 : 0) + (D.mod === 'healer' ? 1 + (D.missedLast ? 3 : 0) : 0);
  D.missedLast = false;
  if (heal && D.turn > 1 && D.enemy.hp < D.enemy.max) { D.enemy.hp = Math.min(D.enemy.max, D.enemy.hp + heal); D.regen = heal; } else D.regen = 0;
  if (D.mod === 'rush' && D.turn > 1 && D.turn % 3 === 1) { D.enemy.atk++; D.banner = D.enemy.name + ' gets stronger: ⚔ ' + D.enemy.atk; }
  const it = duelIntent(c, spec, D);
  D.intent = Object.assign({ c }, it);
  if (it.k === 'chain') D.intent.c = it.cs[0];
  if (it.k === 'vs') D.queue.unshift(c);   // the card from the queue waits for the next attack
  // the descent: now and then no cards, you have to write it (only where writing makes sense)
  if (inRun && typeof gmRunForceType === 'function' && gmRunForceType(D, D.intent)) { D.intent.forceType = true; D.wbuf = []; D.wtext = ''; }
  if (inRun && typeof gmRunIntent === 'function') gmRunIntent(D);
  { const AW = gmState().alwaysWrite || {}, it = D.intent, ids = it.k === 'chain' ? it.cs.map(x => x.id) : it.k === 'vs' ? (it.ask === 'which' ? [it.c.id] : []) : it.k === 'back' ? [] : [it.c.id];
    if (!D.training && ids.some(id => AW[id])) { it.forceType = true; it.always = true; D.wbuf = []; D.wtext = ''; } }
  D.hinted = false;
  duelFillHand(D, spec);
  duelThink(D);
  D.askAt = Date.now();
}
// think first: the hand stays face down for a moment, then the cards come up one by one.
// a tap (or a key) shows them right away. the time is yours to set (0 to 4 seconds)
// the base time is for a plain task; outputs, examples, situations and chains get more, long texts more
// again, and a card you know well a little less. -1 is "until I tap": no timer at all
const GM_THINK = [-1, 0, 3, 5, 8, 12];
const gmThinkMs = () => { const v = parseFloat(lsGet('root.think3', '-1')); return isFinite(v) && GM_THINK.includes(v) ? (v < 0 ? -1000 : v * 1000) : -1000; };
const gmThinkLabel = () => { const v = gmThinkMs(); return v < 0 ? '⏳ ∞' : '⏳ ' + v / 1000 + 's'; };
function duelThinkFor(D) {
  const base = gmThinkMs();
  if (base <= 0) return base;
  const it = D.intent || {}, c = it.c;
  const f = { desc: 1, when: 1.3, output: 1.5, example: 1.5, chain: 1.6, vs: 1.5 }[it.k] || 1;
  const len = String(it.text || '').length + (it.k === 'chain' ? it.says.join(' ').length : 0);
  let ms = base * f + Math.min(3000, Math.max(0, len - 60) * 30);
  if (c && gmBox(c) >= 4) ms *= 0.8;
  return Math.round(D.training ? Math.min(2500, ms) : ms);
}
function duelThink(D) {
  clearTimeout(D.thinkT);
  D.conf = null;
  const ms = duelTyping(D) ? 0 : duelThinkFor(D);
  if (!ms) { D.think = false; return; }
  D.think = true;
  D.thinkMs = ms;
  if (ms > 0) D.thinkT = setTimeout(() => duelReveal(D), ms);
}
function duelReveal(D, conf) {
  if (!D || !D.think) return;
  clearTimeout(D.thinkT);
  D.think = false;
  D.conf = conf || null;
  D.revealed = true;
  gmRevealSound();
  if (GM && GM.D === D) renderLevels();
}
// the hand: cards stay, the played ones go, the answers are always in it, look-alikes fill it up
// the hand, new for every attack: the answer, fakes of it, and at least three other cards of the same
// subject (so the subject alone never gives it away); then look-alikes and the rest of your deck
function duelFillHand(D, spec) {
  if (D.intent.c.quiz) { D.hand = gmDiveOptions(D.intent.c); D.played = null; return; }
  if (D.intent.k === 'back') { D.hand = D.intent.opts.slice(); D.played = null; return; }
  if (D.intent.k === 'vs') {
    // "which one": the group members plus other cards of the subject, so it is never a coin flip
    const h = D.intent.opts.slice();
    if (D.intent.ask === 'which') {
      const have = new Set(h.map(x => x.keys));
      const same = x => typeof gmCanon === 'function' && h.some(o => gmCanon(o.keys, x.deck) === gmCanon(x.keys, x.deck));
      for (const x of shuffle(gmLevelPool(D.maxL === Infinity ? null : D.maxL).filter(x => x.deck === D.intent.vs.deck && !have.has(x.keys)))) { if (h.length >= 5) break; if (same(x)) continue; h.push(x); have.add(x.keys); }
    }
    D.hand = shuffle(h); D.played = null; return;
  }
  const need = D.intent.k === 'chain' ? D.intent.cs : [D.intent.c], main = need[need.length - 1];
  D.played = null;
  const lp = gmLevelPool(D.maxL === Infinity ? null : D.maxL).filter(c => !D.focus || c.deck === D.focus), known = new Set(lp.map(c => c.id));
  const close = lbFx(spec.chal).close || duelHas(D, 'mimic') || !!D.close;
  // fakes: from two in the first chapter up to four or five; the mimic fills the hand with them
  const nTrap = D.training ? 0 : Math.min(D.handN - 2, 2 + (spec.ch >= 2 ? 1 : 0) + (spec.elite || spec.boss || spec.ch >= 5 ? 1 : 0) + (duelHas(D, 'mimic') ? 1 : 0) + (D.extraTraps || 0));
  // nothing in the hand may be right as well: no equivalent command, no trap that is secretly right; an
  // output question shows no other card with the same output (names masked) and only traps that are
  // surely wrong (a wrong name, broken syntax), never "the other flag" that might print the same
  const canonOk = typeof gmCanon === 'function', isOut = D.intent.k === 'output', isEx = D.intent.k === 'example';
  const needCanon = new Set(canonOk ? need.map(c => gmCanon(c.keys, c.deck)) : []);
  const mainOut = isOut && typeof gmOutMask === 'function' ? gmOutMask(main) : null;
  const clash = x => (canonOk && needCanon.has(gmCanon(x.keys, x.deck))) || (mainOut && !x.trap && x !== main && gmOutMask(x) === mainOut) || (isEx && typeof gmExampleClash === 'function' && gmExampleClash(main, x)) || (isEx && typeof gmExTwin === 'function' && need.some(c => gmExTwin(c.keys, x.keys))) || (isEx && x !== main && x.a != null && x.a === main.a && x.b === main.b);
  let traps = nTrap ? gmTrap(main, nTrap) : [];
  const outText = isOut && typeof outOf === 'function' ? String(outOf(main) || '') : '';
  const nameSeen = t => { if (!isOut || !t.desc || t.tkind) return true; const tt = String(t.keys).split(' '); return String(main.keys).split(' ').filter(w => !tt.includes(w)).every(w => outText.includes(w.replace(/["']/g, ''))); };
  traps = traps.filter(t => !clash(t) && !(isOut && t.tkind === 'confuse') && nameSeen(t));
  const hand = need.slice(), keysIn = new Set(need.flatMap(c => [c.keys].concat(c.altKeys || [], typeof gmSameKeys === 'function' ? gmSameKeys(c.keys) : [])).concat(traps.map(t => t.keys)));
  const add = x => { if (x && hand.length + traps.length < D.handN && !hand.includes(x) && !keysIn.has(x.keys) && !clash(x)) { hand.push(x); keysIn.add(x.keys); } };
  const same = () => hand.filter(x => x.deck === main.deck && !need.includes(x)).length + traps.length;
  const alike = lbAlike(main, 'keys', close).filter(x => !GM_NOT_A_QUESTION.has(x.keys));
  for (const x of alike.filter(x => known.has(x.id))) { if (same() >= 3) break; add(x); }
  // too few of your own: other real commands of the subject (not in your deck yet) fill up to three
  if (!D.training) for (const x of alike.filter(x => !known.has(x.id) && x.unit <= gmMaxUnit(x.deck) + 1 && gmCx(x) <= 3)) { if (same() >= 3) break; add(x); }
  // still too few: any real command of the subject, the simple ones first
  if (same() < 3) for (const x of alike.filter(x => !known.has(x.id)).sort((p, q) => gmCx(p) - gmCx(q))) { if (same() >= 3) break; add(x); }
  for (const x of need.flatMap(c => lbAlike(c, 'keys', close).filter(y => known.has(y.id))).concat(shuffle(lp))) add(x);
  D.hand = shuffle(hand.concat(traps));
}
// a trap: the answer with another file name, branch, number or name (the task names the right one),
// or with one piece swapped (a flag, a subcommand). it looks right until you read it exactly
const GM_SWAP = { file: ['notes', 'todo', 'readme', 'app', 'main', 'config', 'data', 'test', 'old', 'backup', 'build', 'log'], word: ['main', 'feature', 'fix', 'work', 'logs', 'api', 'demo', 'src', 'projects', 'origin', 'ada', 'bob', 'server', 'backup', 'dev'] };
function gmTrap(c, n) {
  const out = [], seen = new Set([c.keys].concat(c.altKeys || []));
  const make = (keys, desc) => { if (seen.has(keys)) return null; seen.add(keys); const f = Object.create(c); f.id = c.id + '#trap' + out.length; f.keys = keys; f.desc = desc; f.trap = true; f.base = c; out.push(f); return f; };
  if (c.raw) {
    for (const w of shuffle(dataOf(c))) {
      if (out.length >= n) break;
      let alt;
      const m = /^(.*?)(\.[a-z0-9]+)$/i.exec(w);
      const inK = x => new RegExp('(^|[^\\w])' + escRe(x) + '($|[^\\w])').test(c.keys);   // not a name the command already has
      if (m && /[a-z]/i.test(m[1])) alt = pick(GM_SWAP.file.filter(x => x !== m[1] && !inK(x + m[2]) && !inK(x))) + m[2];
      else if (/^\d+$/.test(w)) alt = String(Math.max(1, +w + pick([-2, -1, 1, 2, 10])));
      else if (/^[a-z][\w-]*$/i.test(w) && w.length <= 14) alt = pick(GM_SWAP.word.filter(x => x !== w && !inK(x)));
      // whole words only: the a in malloc is not the variable a
      const re = new RegExp('(^|[^\\w.])' + escRe(w) + '(?=$|[^\\w])', 'g');
      if (!alt || !re.test(c.keys)) continue;
      re.lastIndex = 0;
      const dre = new RegExp('(^|[^\\w.])' + escRe(w) + '(?=$|[^\\w])', 'g');
      const desc = dre.test(String(c.desc)) ? String(c.desc).replace(new RegExp('(^|[^\\w.])' + escRe(w) + '(?=$|[^\\w])', 'g'), '$1' + alt) : null;
      if (desc) { const f = make(c.keys.replace(re, '$1' + alt), desc); if (f) f.why = 'wrong name: ' + alt + ' instead of ' + w; }
    }
    if (out.length < n) { const b = bugOf(c); if (b && !b.other) make(b.tiles.join(' '), null); }
  }
  // the mix-ups people really make first (the other flag, the missing flag, the sibling command),
  // then at most one wrong name and one syntax slip (git add.); typos only when nothing else is left
  const tw = shuffle(gmTwists(c)), by = kd => tw.filter(t => t.kind === kd).map(t => { const f = make(t.keys, null); if (f) { f.why = t.why; f.tkind = kd; } return f; }).filter(Boolean);
  const named = out.filter(f => f.desc), conf = by('confuse'), syn = by('syntax'), typo = by('typo');
  // no plain typos: when there are not enough real mix-ups, real cards of the subject fill the hand
  const order = conf.slice(0, Math.max(1, n - 1)).concat(named.slice(0, 1), syn.slice(0, 1), conf.slice(Math.max(1, n - 1)), named.slice(1, 2));
  return shuffle(order.slice(0, n));
}
// every key string a real card has: a twist must not be another card (that is a look-alike, not a trap)
let GM_ALLKEYS = null;
const gmIsCardKeys = (deck, k) => { if (!GM_ALLKEYS) { GM_ALLKEYS = new Set(); for (const [n, d] of Object.entries(DECKS)) for (const c of d.cards || []) { GM_ALLKEYS.add(n + ' ' + c.keys); for (const a of c.altKeys || []) GM_ALLKEYS.add(n + ' ' + a); } } return GM_ALLKEYS.has(deck + ' ' + k); };
function gmTwists(c) {
  const out = [], k = String(c.keys), add = (keys, why, kind) => { kind = kind === true ? 'typo' : kind || 'syntax'; if (keys && keys !== k && !(c.altKeys || []).includes(keys) && !gmIsCardKeys(c.deck, keys) && !out.some(o => o.keys === keys) && !(typeof gmCanon === 'function' && gmCanon(keys, c.deck) === gmCanon(k, c.deck))) out.push({ keys, why, kind, easy: kind === 'typo' }); };
  if (!c.raw) {
    const t = vimTokens(k);
    if (c.deck === 'tmux' && t[0] === '<C-b>' && t.length > 1) {
      add(t.slice(1).join(''), 'without the prefix ctrl+b first, tmux never sees the key: it goes to the program in the pane', 'confuse');
      add('<C-a>' + t.slice(1).join(''), 'ctrl+a is not the prefix unless your config says so; the default prefix is ctrl+b', 'confuse');
      const last = t[t.length - 1];
      if (/^[a-z]$/.test(last)) add(t.slice(0, -1).join('') + last.toUpperCase(), 'upper case ' + last.toUpperCase() + ' is another binding: keys are case sensitive', 'confuse');
      if (/^[A-Z]$/.test(last)) add(t.slice(0, -1).join('') + last.toLowerCase(), 'lower case ' + last.toLowerCase() + ' is another binding: keys are case sensitive', 'confuse');
      if (/^[a-z]$/i.test(last)) add('<C-b><C-' + last.toLowerCase() + '>', 'let go of ctrl after the prefix: ctrl+' + last + ' is another key');
      return out;
    }
    const ctrl = t.findIndex(x => /^<C-.>$/.test(x));
    if (ctrl >= 0) add(t.map((x, i) => i === ctrl ? x[3] : x).join(''), 'ctrl is missing: ' + t[ctrl][3] + ' alone is another command', 'confuse');
    if (t.length === 2 && t[0] !== t[1] && /^[dcy><=]$/.test(t[0]) && t[1].length === 1) add(t[1] + t[0], 'the order is swapped: the operator comes first, then the motion');
    t.forEach((x, i) => { if (/^[a-z]$/i.test(x) && x.toLowerCase() !== x.toUpperCase()) add(t.map((y, j) => j === i ? (y === y.toLowerCase() ? y.toUpperCase() : y.toLowerCase()) : y).join(''), (x === x.toLowerCase() ? x.toUpperCase() : x.toLowerCase()) + ' is not ' + x + ': keys are case sensitive', 'typo'); });
    if (/<CR>$/.test(k)) add(k.replace(/<CR>$/, ''), 'without enter the command line just waits');
    if (/^:/.test(k)) add(k.replace(/^:/, ''), 'without : it is not a command line, these are normal mode keys');
    if (typeof gmConfusions === 'function') for (const x of gmConfusions(c)) add(x.keys, x.why, 'confuse');
    return out;
  }
  const w = k.match(/"[^"]*"?|'[^']*'?|\S+/g) || [], j = a => a.join(' ');
  const C = c.deck === 'c';
  // glued: no space before a short or symbol word (C does not care about spaces)
  // (not before | && ; > and friends: the shell needs no space there, so that would not be a mistake)
  const OPW = /^(\||\|\||&&|&|;|\d?>>?(&\d)?|<)$/;
  w.forEach((x, i) => { if (!C && i > 0 && !OPW.test(x) && !OPW.test(w[i - 1]) && !/^-[a-zA-Z]$/.test(w[i - 1]) && (/^[^\w"']/.test(x) || x.length === 1)) add(j(w.slice(0, i - 1).concat(w[i - 1] + x, w.slice(i + 1))), 'no space before ' + x + ': the shell reads ' + w[i - 1] + x + ' as one word'); });
  // dashes
  w.forEach((x, i) => {
    if (/^--[a-z]/.test(x)) add(j(w.map((y, q) => q === i ? y.slice(1) : y)), 'one dash: ' + x.slice(1) + ' means the single letters -' + [...x.slice(2, 5)].join(' -') + '…, not ' + x);
    // (no "--x" twist: gnu tools and git accept a unique abbreviation of a long option, mkdir --p is --parents)
    else if (/^-[a-zA-Z]{2,}$/.test(x) && c.deck !== 'c') add(j(w.map((y, q) => q === i ? '- ' + y.slice(1) : y)), 'a lone - is not a flag: the letters after the space are an argument');
  });
  // a typo in the command or subcommand
  const sub = /^(git|tmux)$/.test(w[0]) ? 1 : 0, s = w[sub];
  // upper case only for a git / tmux subcommand: a mac disk ignores case, so LS or DIFF would really run
  if (s && /^[a-z]{2,}$/.test(s) && !C) { if (sub) add(j(w.map((y, q) => q === sub ? y.toUpperCase() : y)), w[0] + ' is case sensitive: ' + s.toUpperCase() + ' is not ' + s, true); if (s.length >= 3) { const d = 1 + Math.floor(Math.random() * (s.length - 1)); add(j(w.map((y, q) => q === sub ? s.slice(0, d) + s.slice(d + 1) : y)), 'a letter is missing: ' + s.slice(0, d) + s.slice(d + 1) + ' is not ' + s, 'typo'); } }
  if (s && /^[a-z-]{2,}$/.test(s)) { const p = s.length === 2 ? 0 : 1 + Math.floor(Math.random() * (s.length - 2)); add(j(w.map((y, q) => q === sub ? s.slice(0, p) + s[p + 1] + s[p] + s.slice(p + 2) : y)), 'a typo: ' + (sub ? w[0] + ' has no ' : 'there is no command ') + s.slice(0, p) + s[p + 1] + s[p] + s.slice(p + 2), 'typo'); }
  // operators that look alike
  const ops = [[' >> ', ' > ', 'one > overwrites the file, >> appends'], [' > ', ' >> ', '>> appends, a single > overwrites'], [' && ', ' & ', 'a single & runs the first part in the background, it does not wait'],
    [' | ', ' || ', '|| runs the second part only if the first fails, it is no pipe'], ['2>&1', '2>1', 'without & it writes to a file named 1'], ['HEAD~', 'HEAD^', 'HEAD^3 is the third parent of a merge, not three commits back'],
    ['HEAD~', 'HEAD-', 'git does not know HEAD-: going back is HEAD~ and a number'], [' == ', ' = ', 'one = assigns, == compares'], [' = ', ' == ', '== compares, it does not assign'],
    ['->', '.', 'through a pointer it is ->, a dot is for a struct itself'], ['%d', '%s', '%s wants a string, the value is a number'], ['&&', '&', 'a single & is the bitwise and'], ['*.', '.', 'without * it matches only a file literally named like that'], ['~/', '/', 'without ~ it is the root of the disk, not your home'], [' ..', ' .', 'one dot is the folder you are in, two dots go up'], [' ~', ' -', '- goes back to the last folder, ~ is your home'],
    [' -- ', ' - ', 'a lone - is not the end of the options, that takes --'], ['@{u}', '@{U}', 'the upstream is @{u}, lower case'],
    ['.h>', '>', 'a header file ends in .h'], ['// ', '/ ', 'a comment starts with two slashes'], ['/* ', '/ ', 'a block comment starts with /*'], [' */', ' /', 'the comment is never closed: it ends with */'], ['\\n', '/n', 'a new line is backslash n, /n is just two characters'], ['++', '+', 'one + is no increment']];
  // C rules for lines of C, shell rules for commands
  const COPS = new Set([' == ', ' = ', '->', '%d', '&&', '.h>', '// ', '/* ', ' */', '\\n', '++']);
  for (const [a, b, why] of ops) {
    if (!k.includes(a) || C !== COPS.has(a) || a === 'HEAD~') continue;
    add(k.replace(a, b), why, a === 'HEAD' ? 'typo' : /^[ ~@.]|->|%d|==|= |&&|2>&1|HEAD/.test(a) ? 'confuse' : 'syntax');
  }
  // HEAD~n: the n-th parent (^n) is something else, but only from 2 on (HEAD^1 is HEAD~1)
  const hm = /HEAD~(\d+)/.exec(k);
  if (hm && +hm[1] >= 2) add(k.replace(hm[0], 'HEAD^' + hm[1]), 'HEAD^' + hm[1] + ' is parent number ' + hm[1] + ' of a merge, not ' + hm[1] + ' commits back', 'confuse');
  if (hm) add(k.replace(hm[0], 'HEAD-' + hm[1]), 'git does not know HEAD-' + hm[1] + ': going back is HEAD~' + hm[1], 'confuse');
  if (c.deck === 'c' && /;$/.test(k)) add(k.replace(/;$/, ''), 'the statement needs a ; at the end');
  // an unclosed quote
  const q = /(["'])[^"']*\1/.exec(k);
  if (q) add(k.slice(0, q.index + q[0].length - 1) + k.slice(q.index + q[0].length), C ? 'the string is never closed: the compiler stops here' : 'the quote is never closed: the shell waits for more');
  // the last two names swapped
  // two names in one part of the command (not across a pipe, not a redirection, not the program itself)
  const nm = w.map((x, i) => i > sub && !/^[-"'<>|&;]/.test(x) && !/[<>]/.test(x) && !OPW.test(w[i - 1] || '') ? i : -1).filter(i => i >= 0);
  const symmetric = /^(diff|cmp|comm|dig)$/.test(w[0]) || (w[0] === 'git' && /^(diff|merge-base)$/.test(w[1] || ''));
  if (nm.length >= 2 && !C && !symmetric) { const a = nm[nm.length - 2], b = nm[nm.length - 1]; if (b === a + 1 && w[a] !== w[b]) add(j(w.map((y, i) => i === a ? w[b] : i === b ? w[a] : y)), 'the order is swapped: ' + w[b] + ' and ' + w[a] + ' are the wrong way round', 'confuse'); }
  // the real mix-ups: the other flag, the missing flag, the sibling subcommand or program
  if (typeof gmConfusions === 'function') for (const x of gmConfusions(c)) add(x.keys, x.why, 'confuse');
  return out;
}
// type mode: no cards, you type the command (or press the keys) yourself. made for a laptop with a
// keyboard. on for every level once switched on (map or the top bar). versus questions stay cards,
// they are a choice between two ideas, nothing to type
// writing is the default (recall beats recognition): cards only when you switch it off
const gmTypeOn = () => lsGet('root.write2', '1') === '1';
// typing: everything with a command as the answer; only "what is the difference" (sentences) stays cards
const duelTyping = D => !!(D && D.intent && !D.intent.cardsOnce && D.intent.k !== 'back' && !(D.intent.k === 'vs' && D.intent.ask !== 'which') && (D.write || D.intent.forceType));
const duelWant = D => D.intent.k === 'chain' ? D.intent.cs[D.intent.step] : D.intent.c;
function duelSetWrite(D, on) {
  lsSet('root.write2', on ? '1' : '0');
  if (!D) return;
  D.write = on;
  D.wbuf = [];
  D.wtext = '';
  if (duelTyping(D)) { clearTimeout(D.thinkT); D.think = false; } else duelThink(D);
  renderLevels();
}
function gmWrittenOk(c, typed) {
  const ok = [c.keys].concat(c.altKeys || []);
  if (c.quiz) {
    // Keep case and quote marks significant in C. For example, 'q' and "q" differ.
    const normalize = s => s.trim().replace(/\s+/g, ' ').replace(/\s*(==|\+\+|[()*.,\[\]])\s*/g, '$1');
    const answer = normalize(typed);
    return ok.some(k => normalize(k) === answer);
  }
  if (typeof gmSameKeys === 'function') for (const k of [c.keys].concat(c.altKeys || [])) for (const s of gmSameKeys(k)) if (!ok.includes(s)) ok.push(s);
  if (!c.raw) { const a = typed.join(''); return ok.some(k => k === a || k === a + '<CR>'); }
  // the same command in another spelling: checkout -b for switch -c, -al for -la, and so on
  if (typeof gmCanon === 'function' && c.deck !== 'c' && ok.some(k => gmCanon(k, c.deck) === gmCanon(String(typed).replace(/^\$\s+/, ''), c.deck))) return true;
  const shell = s => s.trim().replace(/^\$\s+/, '').replace(/\s+/g, ' ').replace(/"/g, "'");
  const loose = s => shell(s).replace(/\s*([^\w\s'])\s*/g, '$1');
  const n = c.deck === 'c' ? loose : shell, a = n(typed);
  return ok.some(k => n(k) === a || (/^tmux /.test(k) && n(k.slice(5)) === a));
}
function duelWriteSubmit(D, sure) {
  const want = duelWant(D);
  let typed = want.raw ? D.wtext : D.wbuf;
  if (want.raw ? !typed.trim() : !typed.length) return;
  // a gap: you wrote only the missing word, the rest of the command is put around it (the whole command counts too)
  { const it = D.intent; if (it && it.fmt === 'gap' && it.gapT && want.raw && !gmWrittenOk(want, typed)) typed = it.gapT.map((x, i) => (i === it.gapI ? typed.trim() : x)).join(' '); }
  // the descent: shift+enter is a bet on yourself (hypercorrection: errors you were sure of stick best once corrected)
  // no bets any more: shift+enter is just enter
  D.wbuf = [];
  D.wtext = '';
  const exRight = D.intent.k === 'example' && !want.raw && typeof gmVimSim === 'function' && want.a != null && gmVimSim(typed, want.b) === want.a;
  if (gmWrittenOk(want, typed) || exRight) { D.hand = D.hand.filter(x => !x.written); if (!D.hand.includes(want)) D.hand.push(want); duelPlay(D.hand.indexOf(want)); return; }
  const f = Object.create(want);
  f.id = want.id + '#written';
  f.keys = want.raw ? typed.trim() : typed.join('');
  f.desc = null;
  f.written = true;
  D.hand.push(f);
  duelPlay(D.hand.length - 1);
}
function duelWriteKey(D, e) {
  const tok = keyToken(e);
  if (e.key === 'Enter') { e.preventDefault(); duelWriteSubmit(D, e.shiftKey); return; }
  if (e.key === 'Backspace') { e.preventDefault(); D.wbuf.pop(); renderLevels(); return; }
  if (!tok || tok === 'Dead' || e.key === 'Tab') return;
  e.preventDefault();
  if (D.wbuf.length < 24) D.wbuf.push(tok);
  renderLevels();
}
function duelWriteEl(D) {
  const want = duelWant(D), box = el('div', 'du-write' + (want.raw ? '' : ' keys'));
  const how = want.quiz ? 'type the answer' : want.raw ? (want.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(want.keys) ? 'write the line of C' : 'write the command') : want.deck === 'tmux' ? 'press the keys (ctrl+b, let go, then the key)' : want.deck === 'linux' ? 'press the keys' : 'press the keys in normal mode';
  box.appendChild(el('div', 'du-write-l', '⌨️ ' + how + ' · enter plays it' + (D.intent.forceType ? ' · full damage' : '')));
  // training, a card you have never had: you get to see it and type it once (copying builds the memory)
  if (duelTeach(D, want)) {
    const ft = el('div', 'du-write-teach');
    ft.appendChild(el('span', 'l', '✨ new card · type it once:'));
    const kk = el('code', '');
    cmdWords(kk, want.raw ? want.keys : vimTokens(want.keys).map(tokenLabel).join(' '));
    ft.appendChild(kk);
    box.appendChild(ft);
  }
  if (want.raw) {
    const inp = el('input', 'du-write-in');
    inp.value = D.wtext || '';
    inp.disabled = !!D.anim;
    for (const [a, v] of [['spellcheck', 'false'], ['autocomplete', 'off'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) inp.setAttribute(a, v);
    inp.placeholder = want.quiz ? 'your answer' : D.intent && D.intent.fmt === 'gap' ? 'only the missing word ⏎' : D.hinted ? want.keys.split(' ')[0] + ' …' : '$';
    if (want.quiz && D.hinted) box.appendChild(el('div', 'du-write-s', want.quiz.hint));
    inp.oninput = () => { D.wtext = inp.value; };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); duelWriteSubmit(D, e.shiftKey); } else if (e.key === 'Escape') { e.preventDefault(); inp.value = D.wtext = ''; } };
    box.appendChild(inp);
    if (!D.anim) setTimeout(() => { if (inp.isConnected) { inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); } }, 0);
  } else {
    const kb = el('div', 'du-write-keys');
    kb.tabIndex = 0;
    for (const t of D.wbuf) kb.appendChild(el('kbd', '', tokenLabel(t)));
    if (!D.wbuf.length) kb.appendChild(el('span', 'ph', D.hinted ? 'starts with ' + tokenLabel(vimTokens(want.keys)[0]) : 'press the keys'));
    kb.appendChild(el('i', 'caret'));
    box.appendChild(kb);
    box.appendChild(el('div', 'du-write-s', 'backspace takes a key back'));
  }
  const row = el('div', 'du-write-row');
  const pact = k => !!(GM && GM.run && typeof gmRunPactOn === 'function' && gmRunPactOn(k));
  if (D.intent.forceType && D.intent.always) row.appendChild(el('span', 'du-write-s', '⌨️ you write this one always'));
  else if (D.intent.forceType && pact('nocards')) row.appendChild(el('span', 'du-write-s', '✍️ pact: pen only, no cards'));
  else if (D.intent.forceType) {
    const cb = el('button', 'du-write-hint du-to-cards', '🃏 show cards · ½ damage');
    cb.title = 'pick from cards for this question: it hits only half as hard';
    cb.onclick = e => { e.stopPropagation(); D.intent.forceType = false; D.intent.toCards = true; D.wbuf = []; D.wtext = ''; duelThink(D); renderLevels(); };
    row.appendChild(cb);
  } else {
    const cb = el('button', 'du-write-hint', '🃏 cards for this one');
    cb.title = 'only this question with cards. to pick from cards everywhere, switch typing off in the top bar';
    cb.onclick = e => { e.stopPropagation(); D.intent.cardsOnce = true; D.wbuf = []; D.wtext = ''; duelThink(D); renderLevels(); };
    row.appendChild(cb);
  }
  box.appendChild(row);
  return box;
}
function duelPlay(i) {
  const g = GM, D = g && g.D;
  if (!D || g.phase !== 'play' || D.anim || g.tut || D.waitInfo) return;
  let c = D.hand[i], it = D.intent, want = it.k === 'chain' ? it.cs[it.step] : it.c;
  if (!c) return;
  if (g.run && typeof gmRunAsk === 'function') gmRunAsk(it.k === 'vs' ? 'vs:' + it.vs.id : want.id);
  const right = c === want || (typeof gmSameCard === 'function' && gmSameCard(c, want));
  // "what does this do?": from here on the real cards behind the meanings
  if (it.k === 'back') { want = it.real; c = c.real || c; }
  const before = gmBox(want), saw = duelTeach(D, want), conf = D.conf;
  g.sealUp = null;
  if (typeof gmPlaySound === 'function') gmPlaySound();
  // after a right move: the learning pause with everything about the card (unless you said you know
  // it, or turned the pauses off); in training only after the first look at a new card
  // the pause is for what needs it (feedback helps most after a miss and after a right answer you were unsure
  // of: butler, karpicke & roediger 2008). a quick, clean right answer keeps the fight going with a short ✓.
  // it stops for a card still being learned, a card you barely had (slow), a hard card, the first look
  const took = D.askAt ? Date.now() - D.askAt : 0;
  // a card that was about to fade (due), answered right: saved (the moment spacing is worth most)
  const wasDue = !it.vs && !D.training && !(typeof gmLrnIs === 'function' && gmLrnIs(want.id)) && gmMem(want.id) && gmReady(want) >= 1;
  const slowAt = duelTyping(D) ? 7000 + String(want.keys || '').length * 320 : 9000;
  const deep = before === 0 || (typeof gmLrnIs === 'function' && !it.vs && gmLrnIs(want.id)) || took > slowAt || saw || lsGet('root.insight', 'smart') === 'all';
  const pause = right && !(it.k === 'chain' && it.step === 0) && ((gmInsightOn() && deep) || (typeof gmIsHard === 'function' && gmIsHard(want))) && !gmNoInfo(want) && (!D.training || saw);
  D.info = pause ? want : null;
  D.good = right && !pause ? want : null;
  D.goodAt = Date.now();
  // fluency: how fast it came. a personal best per card (only for answers without a pause in between)
  D.goodSaved = right && wasDue;
  if (D.goodSaved && typeof gmDayRec === 'function') { const T = gmDayRec(); T.saved = (T.saved || 0) + 1; if (typeof gmQuest === 'function') gmQuest('saved', 1); if (typeof gmTrophy === 'function') gmTrophy('saved'); }
  D.goodMs = right && took > 0 && took < 60000 ? took : 0; D.goodBest = false;
  if (right && D.goodMs && !it.vs && !D.training && duelTyping(D)) {
    const CB = gmState().fast = gmState().fast || {}, id = (want.base || want).id, old = CB[id];
    if (!old || D.goodMs < old) { CB[id] = D.goodMs; D.goodBest = !!old && old - D.goodMs > 300; if (D.goodBest && typeof gmTrophy === 'function') gmTrophy('fast'); }
  }
  D.goodPraise = pick(D.combo >= 4 ? GM_PRAISE_HOT : GM_PRAISE);
  if (right) D.stats.subj.add(want.deck); else { D.stats.miss++; D.missedLast = true; }
  if (it.k === 'vs') { gmVsRecord(it.vs, right); if (right && typeof gmTrophy === 'function') gmTrophy('vs'); } else if (it.k === 'back' && right) gmBackRight(want); else gmRecord(want, right, D.hinted || !!it.cue, saw, conf);
  if (g.run && !D.training && typeof gmPaceLog === 'function') gmPaceLog(want, it, right, D.hinted || !!it.cue || !!it.toCards || !!it.cardsOnce || conf === 'unsure');
  if (right && saw) D.taught.add(want.id);
  if (conf) D.stats[conf + (right ? 'R' : 'W')] = (D.stats[conf + (right ? 'R' : 'W')] || 0) + 1;
  gmFlow(right);
  D.lvUp = right && gmBox(want) > before ? { keys: want.keys, lv: gmBox(want) + 1 } : null;
  D.lvUpShown = D.lvUp ? D.lvUp.lv : 0;
  if (D.lvUp && !D.training && typeof gmQuest === 'function') gmQuest('lvup', 1);
  if (right && !D.training && duelTyping(D) && !it.vs && typeof gmQuest === 'function') gmQuest('written', 1);
  if (D.lvUp && !D.training && !it.vs && typeof gmCardLvFx === 'function' && D.lvUp.lv > 1) gmCardLvFx(want, D.lvUp.lv - 1, D.lvUp.lv, 'up');
  // the first card of a chain: half way, the monster waits for the second
  if (right && it.k === 'chain' && it.step === 0) {
    it.step = 1;
    D.combo++;
    gmHitSound(D.combo);
    D.best = Math.max(D.best, D.combo);
    if (typeof gmQuest === 'function') { gmQuest('right', 1); gmQuest('combo', D.combo); }
    D.hand = D.hand.filter(x => x !== c);
    D.fx = { kind: 'half', i };
    sfx('pop');
    renderLevels();
    setTimeout(() => { if (GM === g) { D.fx = null; renderLevels(); } }, 450);
    return;
  }
  if (right) {
    D.combo++;
    D.best = Math.max(D.best, D.combo);
    if (typeof gmQuest === 'function') { gmQuest('right', 1); gmQuest('combo', D.combo); }
    const critAt = D.critAt || 3, crit = D.combo >= critAt;
    let dmg = gmPower(want) + (D.sharp || 0) + (it.k === 'chain' ? gmPower(it.cs[0]) + 2 : 0) + (D.combo >= critAt ? 1 : 0) + (D.combo >= 6 ? 1 : 0);
    if (D.mod === 'glass') dmg *= 2;
    // the descent: written is full damage, cards only half; elsewhere typing doubles
    if (g.run) { if (it.toCards || (!duelTyping(D) && it.k !== 'vs' && it.k !== 'back' && typeof gmRunTypable === 'function' && gmRunTypable(want))) dmg *= typeof gmRunCardMul === 'function' ? gmRunCardMul() : 0.5; if (duelTyping(D)) D.stats.written = (D.stats.written || 0) + 1; }
    else if (duelTyping(D)) { dmg *= 2; D.stats.written = (D.stats.written || 0) + 1; }
    if (conf === 'sure') dmg++;
    if (D.odArmed && !D.training) { dmg *= 3; D.odArmed = false; D.odHit = true; D.stats.od = (D.stats.od || 0) + 1; if (typeof gmTrophy === 'function') gmTrophy('od'); }
    if (D.training) dmg = 1;
    if (D.relics && typeof gmRelicHit === 'function') dmg = gmRelicHit(D, dmg, { conf, it });
    if (it.k === 'chain') { D.stats.chains++; gmChainSound(); }
    const blocked = duelHas(D, 'armored') && D.combo < 2;
    if (blocked) dmg = 0;
    D.enemy.hp = Math.max(0, D.enemy.hp - dmg);
    if (D.mod === 'goblin' && dmg) D.loot += dmg * 3;
    if (g.run && typeof gmRunScore === 'function') gmRunScore(D, want, dmg, { conf, it });
    D.fx = { kind: 'hit', i, dmg, crit, blocked: blocked || !!D.dodged, dodged: !!D.dodged, chain: it.k === 'chain', sure: conf === 'sure', od: !!D.odHit };
    D.dodged = false;
    if (D.odHit) { D.odHit = false; gmOdSound(); }
    const ann = gmAnnounceFor(D, it);
    if (ann) { D.announce = ann; setTimeout(() => gmAnnounceSound(ann[1]), 120); }
    if (conf === 'sure') { D.fx.mark = true; gmHitmarkSound(); }
    if (D.enemy.hp > 0 && D.enemy.hp <= D.enemy.max * 0.25 && !D.saidLow) { D.saidLow = true; gmTaunt(D, 'low'); }
    // overdrive charges with every right card, a sure one twice as fast
    if (!D.training) D.od = Math.min(D.odMax || GM_OD, D.od + (conf === 'sure' ? 2 : 1));
    D.sureRun = conf === 'sure' ? D.sureRun + 1 : D.sureRun;
    if (typeof gmTrophy === 'function') { gmTrophy('combo', D.combo); gmTrophy('sureRun', D.sureRun); if (it.k === 'chain') gmTrophy('chain'); if (duelTyping(D)) gmTrophy('written'); }
    D.note = null;
    gmHitSound(D.combo);
    if (crit || it.k === 'chain') sfx('combo');
  } else {
    const free = D.relics && typeof gmRelicMiss === 'function' && gmRelicMiss(D);
    if (D.keepCombo) D.keepCombo = false; else D.combo = 0;
    D.sureRun = 0;
    if (D.odArmed) { D.odArmed = false; D.banner = '⚡ overdrive fizzled'; }
    D.od = Math.max(0, D.od - 1);
    let dmg = (conf === 'unsure' ? Math.ceil(D.enemy.atk / 2) : D.enemy.atk) * (duelHas(D, 'thorns') ? 2 : 1);
    if (g.run && typeof gmRunHurt === 'function') dmg = gmRunHurt(D, dmg, c);
    if (free) { D.fx = { kind: 'block', i }; D.banner = '🪽 second wind: that one was free'; }
    else if (g.shield) { g.shield = false; D.fx = { kind: 'block', i }; }
    else { D.me.hp = Math.max(0, D.me.hp - dmg); D.fx = { kind: 'hurt', i, dmg }; gmElSound(D.el); }
    if (g.run && typeof gmFightKeep === 'function') { gmFightKeep(g); gmSave(); }
    if (c.trap) gmTrapSound();
    sfx('miss');
    D.note = { played: c, want, text: it, sure: conf === 'sure' };
    // a miss teaches: the fight waits with the difference, a question to ask and a hook to remember
    D.missInfo = (gmInsightOn() || (typeof gmIsHard === 'function' && gmIsHard(want))) && typeof gmMissEl === 'function' ? { want, played: c, sure: conf === 'sure' } : null;
    if (it.k !== 'vs' && !g.run) D.queue.splice(Math.min(2, D.queue.length), 0, want);   // it comes back soon
    gmTaunt(D, 'miss', c);
  }
  D.played = c;
  D.anim = true;
  renderLevels();
  setTimeout(() => {
    if (GM !== g) return;
    D.anim = false;
    D.fx = null;
    duelAfter(D, g);
  }, right ? 620 : 950);
}
// the heat of a combo: one element on the page (a fixed element inside the stage would be cut to the stage)
function gmHeatSet(h) {
  let x = document.getElementById('du-heat');
  if (!h) { if (x) x.remove(); return; }
  if (!x) { x = el('div', 'du-heat'); x.id = 'du-heat'; document.body.appendChild(x); }
  x.className = 'du-heat h' + h;
}
// the learning pause: the fight waits for "next"
const gmInsightOn = () => lsGet('root.insight', '1') !== '0';
function duelInfoNext() {
  const g = GM, D = g && g.D;
  if (!D || !D.waitInfo) return;

  D.waitInfo = false;
  D.info = null;
  D.missInfo = null;
  duelAfter(D, g);
}
function duelKnowIt() {
  const D = GM && GM.D;
  if (!D || !D.info) return;
  gmSetNoInfo(D.info, true);
  toast('✓ no more info for ' + D.info.keys + ' (the card page can turn it on again)');
  duelInfoNext();
}
function duelAfter(D, g) {
  if (D.info || D.missInfo) { D.waitInfo = true; D.waitAt = Date.now(); renderLevels(); return; }
  {
    if (D.enemy.hp <= 0 && D.wave < D.waves) {
      // the next wave: another monster, a little health back for you
      D.wave++;
      const ros = GM_ENEMIES[(g.spec.L * 7 + g.spec.ch + D.wave * 5) % GM_ENEMIES.length];
      D.enemy = { name: ros[0], ico: ros[1], hp: D.enemy.max, max: D.enemy.max, atk: D.enemy.atk };
      D.me.hp = Math.min(D.me.max, D.me.hp + 3);
      D.banner = 'wave ' + D.wave + ' of ' + D.waves + ': ' + ros[0];
      gmLoot(D, g);
      sfx('wave');
      duelNext(D, g.spec);
      renderLevels();
      return;
    }
    if (D.enemy.hp <= 0 && g.run) { const C0 = gmState(); C0.kills = C0.kills || {}; const nm = String(D.enemy.name).replace(/^👻 |^⭐ champion | \(nemesis.*\)$/g, ''); C0.kills[nm] = (C0.kills[nm] || 0) + 1; }
    if (D.enemy.hp <= 0) { if (g.run && typeof gmKoFx === 'function') gmKoFx(g.roomKind !== 'room' && g.roomKind !== 'library', D.enemy); gmEnd(true); return; }
    if (D.me.hp <= 0 && g.run && gmHas(D, 'phoenix') && gmRunState() && !gmRunState().phoenix) { gmRunState().phoenix = true; D.me.hp = Math.ceil(D.me.max / 2); D.banner = '🔥 PHOENIX: you rise again'; gmRelicSound('epic'); }
    if (D.me.hp <= 0 && g.run && typeof gmRunDefy === 'function') gmRunDefy(D);
    if (D.me.hp <= 0) { gmEnd(false); return; }
    if (D.mod === 'goblin' && D.turn >= D.limit) { g.escaped = true; D.banner = 'the goblin got away with its gold'; gmEnd(true); return; }
    // bosses: angry at two thirds, furious at one third
    if (g.spec.boss && D.phase < 3 && D.enemy.hp <= D.enemy.max * (D.phase === 1 ? 2 / 3 : 1 / 3)) {
      D.phase++;
      D.handN = Math.min(8, D.handN + 1);
      D.enemy.atk++;
      D.banner = 'phase ' + D.phase + ': ' + D.enemy.name + (D.phase === 2 ? ' is angry' : ' is furious');
      gmTaunt(D, 'angry');
      sfx('wave');
    }
    duelNext(D, g.spec);
    renderLevels();
  }
}
// the reward for a right move: the card, what it does, every piece and flag, when you use it
const GM_PRAISE = ['nice', 'exactly', 'clean', 'got it', 'sharp', 'spot on', 'that is it'];
const GM_PRAISE_HOT = ['on fire', 'unstoppable', 'flawless', 'machine', 'cold blooded', 'in the zone'];
function duelInfoEl(D) {
  const c = D.info, wrap = el('div', 'du-info-pause');
  wrap.appendChild(c.vs ? gmVsInsightEl(c.vs, { praise: pick(GM_PRAISE) }) : gmInsightEl(c, { praise: pick(GM_PRAISE) + (D.lvUp ? ' · ▲ Lv ' + D.lvUp.lv : '') }));
  const bar = el('div', 'in-bar');
  const mk = el('button', 'in-mark' + (gmIsMarked(c) ? ' on' : ''), gmIsMarked(c) ? '📌 on focus list' : '📌 focus');
  mk.title = 'marked cards come up more often and have their own list on the map (key m)';
  mk.onclick = () => { gmToggleMark(c); renderLevels(); };
  const hard = !c.vs && gmIsHard(c);
  const hd = el('button', 'in-hard' + (hard ? ' on' : ''), hard ? '🔥 hard for me' : '🔥 this is hard for me');
  hd.title = 'key h. comes 3× as often, always with the full explanation and your own note. 3 right in a row beats it';
  hd.onclick = () => { gmToggleHard(c); renderLevels(); };
  const kn = el('button', 'in-know', '✓ I know it, skip this next time');
  kn.title = 'no more learning pause for this card (key k). the card page can turn it on again';
  kn.onclick = duelKnowIt;
  const nx = el('button', 'in-next', 'next ▶');
  nx.title = 'enter or space';
  nx.onclick = duelInfoNext;
  bar.appendChild(mk);
  if (!c.vs) bar.appendChild(hd);
  if (!hard) bar.appendChild(kn);
  bar.appendChild(nx);
  bar.appendChild(el('span', 'in-keys', 'enter: next · m: mark · h: hard for me' + (hard ? '' : ' · k: I know it')));
  wrap.appendChild(bar);
  setTimeout(() => { if (nx.isConnected && nx.getBoundingClientRect && nx.getBoundingClientRect().bottom > (window.innerHeight || 0)) wrap.scrollIntoView && wrap.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 30);
  return wrap;
}
function duelGoodEl(c, lv, praise, ms, best, saved) {
  const box = el('div', 'du-good quick'), head = el('div', 'du-good-h');
  head.appendChild(el('b', '', '✓ ' + (praise || pick(GM_PRAISE))));
  if (lv) head.appendChild(el('span', 'du-good-lv', '▲ Lv ' + lv));
  if (saved) head.appendChild(el('span', 'du-good-sv', '🛟 saved'));
  if (ms) head.appendChild(el('span', 'du-good-ms' + (best ? ' best' : ''), (best ? '⚡ new best ' : '') + (ms / 1000).toFixed(1) + 's'));
  head.appendChild(cmdWords(el('code'), c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys, c.raw ? namesOf(c) : []));
  head.appendChild(namedEl('span', 'd', c, sent(c.desc)));
  box.appendChild(head);
  return box;
}
// overdrive: right cards charge it, then you choose when to fire it: the next right card hits x3
const GM_OD = 6;
function duelOdEl(D) {
  const M = D.odMax || GM_OD, full = D.od >= M;
  const b = el('button', 'du-od' + (full ? ' full' : '') + (D.odArmed ? ' armed' : ''));
  const bar = el('i');
  bar.style.setProperty('--f', (D.od / M) * 100 + '%');
  b.appendChild(bar);
  b.appendChild(el('span', '', D.odArmed ? '⚡ ARMED: next right card ×3' : full ? '⚡ OVERDRIVE ready (u)' : '⚡ ' + D.od + '/' + M));
  b.title = 'right cards charge overdrive (a sure one counts twice). when it is full, fire it: your next right card hits three times as hard. a miss wastes it';
  b.disabled = !full || D.odArmed;
  b.onclick = e => { e.stopPropagation(); duelOdFire(D); };
  return b;
}
function duelOdFire(D) {
  if (!D || D.od < (D.odMax || GM_OD) || D.odArmed || D.training) return;
  D.od = 0;
  D.odArmed = true;
  D.banner = '⚡ OVERDRIVE: your next right card hits ×3';
  gmOdSound(true);
  renderLevels();
}
// loot: a monster you beat drops coins, now and then a chest with a booster
function gmLoot(D, g) {
  const C = gmState(), n = 4 + g.spec.ch * 2 + Math.floor(Math.random() * 6);
  C.coins += n;
  let txt = '+' + n + ' 🪙';
  if (false) { const k = pick(['hint', 'shield', 'heal']); C.boost[k] = (C.boost[k] || 0) + 1; txt += '  🎁 chest: +1 ' + GM_BOOST[k][0] + ' ' + GM_BOOST[k][1]; sfx('star'); }
  D.drop = txt;
  gmSave();
}
function duelStars(g) { const r = g.D.me.hp / g.D.me.max; return r >= 0.8 ? 3 : r >= 0.5 ? 2 : 1; }
function duelEl(stage, g) {
  if (g.draft) { gmDraftEl(stage, g); return; }
  const D = g.D, e = D.enemy, it = D.intent;
  if (g.info && !D.training) stage.appendChild(gmObjEl(g));
  const arena = el('div', 'du el-' + D.el + (D.fx ? ' fx-' + D.fx.kind : '') + (D.fx && D.fx.od ? ' fx-od' : '') + (D.odArmed ? ' od-armed' : '') + (D.phase >= 2 ? ' angry' : '') + (D.phase >= 3 ? ' furious' : '') + (g.spec.boss ? ' boss' : '') + (D.fever ? ' fever' : '') + (it.revenge ? ' revenge' : '') + (D.wanted && it.c && it.c.id === D.wanted && !D.wantedDone ? ' wanted' : '') + (D.waitInfo && (D.info || D.missInfo) ? ' waiting' : ''));
  // the heat: the longer the streak of right answers, the more the screen burns at its edges
  { const ht = D.combo >= 10 ? 3 : D.combo >= 6 ? 2 : D.combo >= 3 ? 1 : 0; gmHeatSet(D.training ? 0 : D.fever ? Math.max(2, ht) : ht); }
  if (D.announce) { const a = el('div', 'du-announce lv' + D.announce[1], D.announce[0]); arena.appendChild(a); D.announce = null; }
  if (D.banner) { arena.appendChild(el('div', 'du-banner' + (arena.querySelector('.du-announce') ? ' low' : ''), D.banner)); setTimeout(() => { D.banner = null; }, 1600); }
  const foe = el('div', 'du-foe');
  foe.appendChild(el('div', 'du-ico', e.ico));
  if (D.fx && D.fx.mark) foe.appendChild(el('div', 'du-hitmark', '✕'));
  if (D.taunt) { foe.appendChild(el('div', 'du-taunt', D.taunt)); const t0 = D.taunt; setTimeout(() => { if (D.taunt === t0) D.taunt = null; }, 2600); }
  if (D.fx && D.fx.kind === 'hit') foe.appendChild(el('div', 'du-dmg' + (D.fx.crit ? ' crit' : ''), D.fx.blocked ? (D.fx.dodged ? '💨 dodged' : '🛡️ blocked') : '-' + D.fx.dmg + (D.fx.od ? ' ⚡ OVERDRIVE' : D.fx.chain ? ' CHAIN' : D.fx.crit ? ' CRIT' : D.fx.sure ? ' 💡' : '')));
  if (D.lvUp && D.fx && typeof gmCardLvFx !== 'function') foe.appendChild(el('div', 'du-lvup', '▲ ' + D.lvUp.keys + ' Lv ' + D.lvUp.lv));
  if (g.sealUp && D.fx) foe.appendChild(el('div', 'du-seal' + (g.sealUp.done ? ' done' : ''), g.sealUp.done ? '🔓 ' + g.sealUp.keys + ' UNLOCKED!' : '🔒 ' + g.sealUp.keys + ' · seal ' + g.sealUp.n + '/' + GM_SEAL));
  if (D.regen) foe.appendChild(el('div', 'du-regen', '+' + D.regen + ' 💚'));
  if (D.mod === 'goblin') foe.appendChild(el('div', 'du-loot', '💰 ' + D.loot + ' · runs in ' + Math.max(0, D.limit - D.turn + 1)));
  const info = el('div', 'du-info');
  info.appendChild(el('b', '', e.name));
  if (D.traits.length) {
    const tr = el('div', 'du-traits');
    for (const t of D.traits) { const [ico, name, what] = GM_TRAITS[t]; const s = el('span', 'du-trait', ico + ' ' + name); s.title = what; tr.appendChild(s); }
    info.appendChild(tr);
  }
  const hp = el('div', 'du-hp'), hpi = el('i');
  hpi.style.width = (e.hp / e.max) * 100 + '%';
  hp.appendChild(hpi);
  gmGhostHp(D, hp, (e.hp / e.max) * 100);
  hp.appendChild(el('span', '', e.hp + ' / ' + e.max));
  info.appendChild(hp);
  foe.appendChild(info);
  if (e.hp <= 0) foe.classList.add('dead');
  arena.appendChild(typeof gmStageEl === 'function' ? gmStageEl(D, g, foe) : foe);
  // the intent: what it is about to do, as the problem your card must solve
  const box = el('div', 'du-intent k-' + it.k);
  const sd = (it.k === 'chain' ? it.cs[0] : it.c).deck;
  box.appendChild(el('span', 'du-atk', '⚔ ' + e.atk * (duelHas(D, 'thorns') ? 2 : 1)));
  // 📌 onto your focus list: think about it later (the list on the home, with a test-yourself mode)
  { const pc = it.k === 'chain' ? it.cs[it.step] : it.c;
    if (pc && pc.id && !pc.trap && !pc.vs && !D.training) {
      const on = gmIsMarked(pc), pb = el('button', 'du-pin' + (on ? ' on' : ''), on ? '📌 on your focus list' : '📌 focus');
      pb.title = on ? 'on your focus list: tap to take it off' : 'put this card on your focus list, to think about it after the fight';
      pb.onclick = ev => { ev.stopPropagation(); gmToggleMark(pc); if (typeof toast === 'function') toast(gmIsMarked(pc) ? '📌 on your focus list: ' + pc.keys.slice(0, 30) : 'off your focus list'); renderLevels(); };
      box.appendChild(pb);
    } }
  box.appendChild(el('span', 'du-subj sj-' + sd, SUBJ_ICO[sd] + ' ' + SUBJ_NAME[sd]));
  box.appendChild(el('span', 'du-who', e.ico + ' ' + e.name));
  box.appendChild(el('span', 'du-lbl', { desc: it.c.quiz ? 'read the C code' : 'attacks! stop it with the card that does this:', when: 'the situation', output: 'it shows you this. which card made it?', back: 'it runs this. what does it do?', example: 'it did this to your text. which card?', chain: 'chain attack! two cards, in this order:', vs: it.ask === 'diff' ? '⚖️ versus: play the right difference' : '⚖️ versus: which one is it?' }[it.k]));
  if (it.c.quiz) box.appendChild(el('pre', 'du-out', it.c.quiz.code));
  if (it.k === 'output') box.appendChild(el('pre', 'du-out', it.text.split('\n').slice(0, 5).join('\n')));
  else if (it.k === 'example') box.appendChild(exampleEl(it.c, true));
  else if (it.k === 'chain') {
    box.appendChild(el('div', 'du-chain-t', it.text));
    it.says.forEach((s, j) => { const r = el('div', 'du-chain' + (j < it.step ? ' done' : j === it.step ? ' now' : '')); r.appendChild(el('b', '', j < it.step ? '✓' : String(j + 1))); const t = el('span'); t.appendChild(namedEl('span', 'task', it.cs[j], s)); if (it.hints && it.hints[j]) t.appendChild(el('small', 'hint', it.hints[j])); r.appendChild(t); box.appendChild(r); });
  } else if (it.k === 'back') box.appendChild(cmdWords(el('div', 'du-say du-back'), it.text, []));
  else box.appendChild(it.k === 'desc' ? namedEl('div', 'du-say', it.c, it.text) : el('div', 'du-say', it.text));
  if (typeof gmLrnEl === 'function') { const le = gmLrnEl(it); if (le) box.appendChild(le); }
  // a card about to fade: the stakes, before you answer (the answer itself stays hidden)
  if (!D.training && it.c && it.k !== 'vs' && it.k !== 'chain' && !it.learn && !(typeof gmLrnIs === 'function' && gmLrnIs(it.c.id)) && gmMem(it.c.id) && gmReady(it.c) >= 1) { const fd = el('span', 'du-fading', '👻 fading · save it'); fd.title = 'your memory of this card is about to slip. right now: it lasts much longer'; box.appendChild(fd); }
  if (g.run && typeof gmVarFmtEl === 'function') { const vx = gmVarFmtEl(it, D); if (vx) box.appendChild(vx); }
  // a situation says why; the task under it says exactly what, so the question has one answer
  if (it.k === 'when') { const tk = el('div', 'du-task'); tk.appendChild(el('span', 'lbl', 'your task')); tk.appendChild(namedEl('span', '', it.c, sent(it.c.desc))); box.appendChild(tk); }
  // no "use: xyz" chips: they gave away what you should know (ifconfig.me, .gitignore, main..feature). every
  // name you need is in the task itself
  if (typeof gmQuestionTools === 'function' && !D.training && !D.anim && g.phase === 'play') { const qt = gmQuestionTools(D, g); if (qt) box.appendChild(qt); }
  arena.appendChild(box);
  if (D.good && !D.note) {
    const age = Date.now() - (D.goodAt || 0);
    if (age < 2600) { const ge = duelGoodEl(D.good, D.lvUpShown, D.goodPraise, D.goodMs, D.goodBest, D.goodSaved); ge.style.animationDelay = -age + 'ms'; box.appendChild(ge); }
  }
  if (D.note && !(D.waitInfo && D.missInfo)) {
    const n = el('div', 'du-note');
    n.appendChild(el('span', 'x', D.fx && D.fx.kind === 'block' ? '🛡️' : '💥'));
    const t = el('span');
    if (D.note.sure) t.appendChild(el('b', 'du-sure-miss', 'You were sure. Read it twice: this is the one to fix. '));
    t.appendChild(document.createTextNode('It was '));
    t.appendChild(cmdWords(el('code'), D.note.want.keys, D.note.want.raw && !D.note.want.vs ? namesOf(D.note.want) : []));
    t.appendChild(document.createTextNode(': '));
    t.appendChild(markNames(sent(D.note.want.desc), namesOf(D.note.want)));
    t.appendChild(document.createTextNode('. Yours, '));
    t.appendChild(cmdWords(el('code'), D.note.played.keys, D.note.played.raw && !D.note.played.written && !D.note.played.vs ? namesOf(D.note.played) : []));
    const p = D.note.played;
    t.appendChild(document.createTextNode(p.written ? ': not it.' : p.trap && p.why ? ': a trap. ' + p.why + '.' : p.trap && !p.desc ? ': a trap, one piece of it is wrong.' : ', does: ' + sent(p.desc) + (p.trap ? ' (a trap: read the names exactly)' : '') + '.'));
    n.appendChild(t);
    const df = D.note.want.vs ? null : diffBetween(D.note.want, D.note.played);
    if (df) n.appendChild(diffEl(df));
    arena.appendChild(n);
  }
  const me = el('div', 'du-me');
  const orb = el('div', 'orb hp' + (D.me.hp <= D.me.max * 0.3 ? ' low' : ''));
  const of = el('i');
  of.style.setProperty('--f', (D.me.hp / D.me.max) * 100 + '%');
  orb.appendChild(of);
  orb.appendChild(el('b', '', String(D.me.hp)));
  orb.appendChild(el('small', '', '/ ' + D.me.max));
  me.appendChild(orb);
  me.appendChild(el('span', 'du-me-l', '❤️'));
  const mh = el('div', 'du-hp me'), mhi = el('i');
  mhi.style.width = (D.me.hp / D.me.max) * 100 + '%';
  mh.appendChild(mhi);
  mh.appendChild(el('span', '', D.me.hp + ' / ' + D.me.max));
  me.appendChild(mh);
  if (g.shield) me.appendChild(el('span', 'du-shield', '🛡️'));
  if (D.combo >= 2) me.appendChild(el('span', 'du-combo', '🔥 ' + D.combo + (D.combo >= 3 ? ' · crit' : '')));
  if (!D.training) me.appendChild(duelOdEl(D));
  if (D.drop) { me.appendChild(el('span', 'du-drop', D.drop)); D.drop = null; }
  if (D.fx && D.fx.kind === 'hurt') me.appendChild(el('span', 'du-hurt', '-' + D.fx.dmg));
  arena.appendChild(me);
  if (D.waitInfo && (D.info || D.missInfo)) { arena.appendChild(D.missInfo ? gmMissEl(D) : duelInfoEl(D)); stage.appendChild(arena); return; }
  if (duelTyping(D)) { arena.appendChild(duelWriteEl(D)); stage.appendChild(arena); return; }
  arena.appendChild(el('div', 'du-turn' + (D.anim ? ' wait' : ''), D.anim ? '…' : D.think ? 'what is the command? say it in your head, then look' : D.conf === 'sure' ? '💡 you said you have it: find it' : D.conf === 'unsure' ? '🤔 not sure: this one will not level up' : it.k === 'chain' ? 'your turn · card ' + (it.step + 1) + ' of 2' : 'your turn · play the card that answers the attack'));
  if (D.think && !D.anim) {
    const wait = el('div', 'du-hand du-thinking n' + D.hand.length);
    D.hand.forEach((c, i) => { const b = el('span', 'gc-back r-' + gmRarity(c)); b.appendChild(el('span', '', '?')); wait.appendChild(b); });
    const ring = el('span', 'du-think-ring');
    if (D.thinkMs > 0) ring.style.setProperty('--t', D.thinkMs + 'ms'); else ring.classList.add('open');
    ring.appendChild(el('b', '', 'think'));
    ring.appendChild(el('small', '', D.thinkMs > 0 ? Math.round(D.thinkMs / 1000) + 's' : 'take your time'));
    wait.appendChild(ring);
    arena.appendChild(wait);
    // say it in your head first, then look (no bets)
    const bet = el('div', 'du-bet');
    const y = el('button', 'du-bet-y');
    y.appendChild(el('b', '', 'show the cards'));
    y.appendChild(el('small', '', 'enter'));
    y.onclick = () => duelReveal(D);
    bet.appendChild(y);
    arena.appendChild(bet);
    stage.appendChild(arena);
    return;
  }
  const hand = el('div', 'du-hand n' + D.hand.length + (D.revealed ? ' dealt' : ''));
  D.revealed = false;
  const fog = duelHas(D, 'fog');
  D.hand.forEach((c, i) => {
    const cls = [];
    if (D.fx && D.fx.i === i) cls.push(D.fx.kind === 'hit' || D.fx.kind === 'half' ? 'played' : 'fizzle');
    const want = it.k === 'chain' ? it.cs[it.step] : it.c;
    if (D.hinted && c === want) cls.push('glow');
    if (D.note && D.fx && D.fx.kind !== 'hit' && c === D.note.want) cls.push('was');
    const card = gmCardFace(c, { cls: cls.join(' '), n: i + 1, noAbility: fog, duel: true, ability: duelTeach(D, c) });
    card.style.setProperty('--i', i - (D.hand.length - 1) / 2);
    card.style.setProperty('--k', i);
    card.disabled = !!D.anim;
    card.onclick = () => duelPlay(i);
    hand.appendChild(card);
  });
  arena.appendChild(hand);
  stage.appendChild(arena);
}

/* ------------------------------------------------------------------ card packs */
function packEl(stage, g) {
  const P = g.pack;
  if (!P.open) {
    P.open = true;
    setTimeout(() => poOpen('gold', { cards: P.cards.map(c => ({ c, isNew: true })), title: 'chapter pack · ' + [...new Set(P.cards.map(c => SUBJ_NAME[c.deck]))].join(' · '), onDone: packTrain, hue: gmHue(g.spec.ch) }), 30);
  }
  if (P.open) {
    stage.appendChild(el('div', 'pk-head', 'Your chapter pack: ' + P.cards.length + ' new cards.'));
    const again = el('button', 'btn primary big', 'open it');
    again.onclick = () => poOpen('gold', { cards: P.cards.map(c => ({ c, isNew: true })), title: 'chapter pack · ' + [...new Set(P.cards.map(c => SUBJ_NAME[c.deck]))].join(' · '), onDone: packTrain, hue: gmHue(g.spec.ch) });
    stage.appendChild(again);
    return;
  }
  if (!P.open) {
    const b = el('button', 'pk');
    b.appendChild(el('span', 'pk-glow'));
    b.appendChild(el('span', 'pk-ico', '🎴'));
    b.appendChild(el('b', '', P.cards.length + ' new cards'));
    b.appendChild(el('span', 'pk-tap', 'tap to open'));
    b.onclick = () => { P.open = true; sfx('level'); renderLevels(); };
    stage.appendChild(b);
    return;
  }
  stage.appendChild(el('div', 'pk-head', P.flipped.size < P.cards.length ? 'Tap each card to turn it.' : 'Read them once more. They are in your deck now.'));
  const row = el('div', 'pk-row');
  P.cards.forEach((c, i) => {
    if (!P.flipped.has(i)) {
      const back = el('button', 'gc-back r-' + gmRarity(c));
      back.style.animationDelay = i * 0.08 + 's';
      back.appendChild(el('span', '', '?'));
      back.onclick = () => { P.flipped.add(i); sfx(gmRarity(c) === 'common' ? 'pop' : 'star'); renderLevels(); };
      row.appendChild(back);
      return;
    }
    row.appendChild(gmCardMore(c));
  });
  stage.appendChild(row);
  if (P.flipped.size >= P.cards.length) {
    const b = el('button', 'btn primary big', 'to the training duel');
    b.onclick = packTrain;
    stage.appendChild(b);
  }
}
// a card with its back side: the pieces, an example, when you need it
function gmCardMore(c) {
  const wrap = el('div', 'pk-card');
  wrap.appendChild(gmCardFace(c, { tag: 'div', ability: true, cls: 'flip' }));
  const more = el('div', 'pk-more');
  const parts = typeof cardParts === 'function' && cardParts(c).length ? cardParts(c) : blocksOf(c);
  if (parts.length > 1) for (const [k, t] of parts.slice(0, 6)) { const s = el('span'); s.appendChild(el('code', '', k)); s.appendChild(document.createTextNode(' ' + t)); more.appendChild(s); }
  if (outOf(c)) more.appendChild(el('pre', '', outOf(c).split('\n').slice(0, 3).join('\n')));
  if (c.w) more.appendChild(el('em', '', sent(c.w)));
  wrap.appendChild(more);
  return wrap;
}
// the new cards join your deck, then a short duel against a training dummy: each new card comes
// twice (its text shows the first time and fades once you played it right)
// keeps the same card at least gap places apart, where it can
function gmSpaced(list, gap) {
  const out = [], rest = list.slice();
  while (rest.length) { let i = rest.findIndex(x => !out.slice(-gap).includes(x)); if (i < 0) i = 0; out.push(rest.splice(i, 1)[0]); }
  return out;
}
function packTrain() {
  const g = GM, C = gmState(), cs = g.pack.cards;
  // first read about the new cards, then train them
  if (!g.introShown && typeof gmIntroCards === 'function') { g.introShown = true; gmIntroCards(cs.filter(c => !(C.cards[c.id] && C.cards[c.id][3])), packTrain); return; }
  if (typeof gmDayNoteNew === 'function') gmDayNoteNew(cs.filter(c => !C.intro.includes(c.id)));
  for (const c of cs) { if (!C.intro.includes(c.id)) { C.intro.push(c.id); C.cards[c.id] = (typeof gmFromVault === 'function' && gmFromVault(c.id)) || [0, C.plays + 1, 0, 0]; } if (C.introAt[c.id] == null || C.introAt[c.id] > g.L) C.introAt[c.id] = g.L; }
  C.learned[g.L] = cs.map(c => c.id);
  if (typeof gmSealNew === 'function') gmSealNew(cs.map(c => c.id).filter(id => !(C.cards[id] && C.cards[id][3])));
  gmSave();
  const old = gmDueFirst(8, null, g.L).filter(c => !cs.includes(c)).slice(0, Math.min(3, 1 + Math.floor(g.spec.ch / 3)));
  // first a look at each new card, then all again from memory, never right after its first look
  const queue = gmSpaced(shuffle(cs.slice()).concat(shuffle(cs.concat(old))), 3);
  // one hit per right answer: the dummy lasts the whole queue, the round from memory included
  g.D = duelMake(g.spec, { cards: cs.concat(old), name: 'Training Dummy', ico: '🎯', hp: queue.length, atk: 1, training: true, maxL: g.L });
  g.D.queue = queue;
  g.D.intent = null;
  g.D.hand = [];
  duelNext(g.D, g.spec);
  g.mech = 'duel';
  renderLevels();
}

/* ------------------------------------------------------------------ playing a level */
function gmOpen(L) {
  const C = gmState();
  if (L > C.top) return;
  GM = { L, spec: gmSpec(L) };
  gmScreen = 'intro';
  renderLevels();
}
function gmStart() {
  const C = gmState(), spec = GM.spec;
  const g = { L: spec.L, spec, kind: spec.kind, mech: spec.kind, phase: 'play', res: {}, missed: [], crowns: 0, shield: false, continued: 0 };
  g.start = C.streak >= 3 ? ['shield', 'hint'] : C.streak >= 1 ? ['shield'] : [];
  if (g.start.includes('shield')) g.shield = true;
  g.freeHint = g.start.includes('hint') ? 1 : 0;
  GM = g;
  if (spec.kind === 'pack') { g.pack = { cards: gmNewCards(spec), open: false, flipped: new Set() }; if (!g.pack.cards.length) { g.mech = 'duel'; g.D = duelMake(spec, { maxL: spec.L }); } }
  else if (spec.kind === 'duel' || spec.kind === 'elite' || spec.kind === 'boss') {
    g.mech = 'duel';
    g.info = gmLevelInfo(spec.L);
    g.D = duelMake(spec, { info: g.info, maxL: spec.L });
    if (g.info.mod === 'draft') { const rng = seeded(spec.L * 31 + C.plays); g.draft = GM_BOONS.map((b, i) => [rng(), i]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]); }
  }
  else if (spec.kind === 'raid') { g.raid = { stages: spec.raid, i: 0, stars: [] }; g.mech = spec.raid[0]; PZ[g.mech].make(spec, g); for (const k of spec.raid) C.seen[k] = (C.seen[k] || 0) + 1; }
  else { PZ[spec.kind].make(spec, g); C.seen[spec.kind] = (C.seen[spec.kind] || 0) + 1; }
  // a duel needs cards: before the first pack there are none, so it teaches them first
  if (g.mech === 'duel' && !g.D.pool.length) { g.mech = 'pack'; g.pack = { cards: gmNewCards(spec), open: false, flipped: new Set() }; }
  const base = spec.kind === 'elite' || spec.kind === 'boss' ? 'duel' : spec.kind;
  if (!C.tut[base] && base !== 'pack') g.tut = base;
  g.flow = 0;
  g.snd = gmLevelSound(spec.L);
  GR.piece = Belle.another(GR.piece);
  grooveStart(g.snd.style, spec.boss, g.snd.mod, true);
  grooveSet(1);
  gmStartSound();
  gmScreen = 'play';
  renderLevels();
}
// the flow: right moves in a row bring the band in (25-groove), a mistake sends it home.
// the whole band playing pays a little bonus, once a level
function gmFlow(ok) {
  const g = GM;
  if (!g) return;
  g.flow = ok ? (g.flow || 0) + 1 : 0;
  const lv = 1 + Math.min(4, g.flow);
  grooveSet(lv);
  if (lv >= 5 && !g.fullBand) { g.fullBand = true; gmState().coins += 15; g.bandMsg = true; sfx('star'); }
}
const gmBandLevel = g => (g && g.flow != null ? 1 + Math.min(4, g.flow) : 0);
function gmTutDone() { const C = gmState(); C.tut[GM.tut] = 1; GM.tut = null; gmSave(); renderLevels(); }
function gmStarsOf(g) { if (g.info && g.mech === 'duel' && g.D && !g.D.training) return 1 + g.info.obj.filter(o => gmObjState(g, o).ok).length; if (g.raid) return Math.min(PZ[g.mech].stars(g), ...g.raid.stars); return g.mech === 'duel' ? duelStars(g) : PZ[g.mech].stars(g); }
function gmEnd(won) {
  const g = GM, C = gmState(), spec = g.spec;
  if (g.phase === 'won' || g.phase === 'lost') return;
  g.phase = won ? 'won' : 'lost';
  grooveStop();
  if (typeof gmShowUnlocks === 'function') gmShowUnlocks(g);
  C.plays++;
  if (won && g.mech === 'duel' && typeof gmQuest === 'function') { gmQuest(g.quick ? 'quick' : 'win', 1); if (g.spec.elite || g.spec.boss) gmQuest('elite', 1); if (g.D && g.D.me.hp >= g.D.me.max) gmQuest('flawless', 1); }
  // a room of the map (44-map.js): back to the map, or the run is over
  if (g.run && g.roomKind && g.roomKind !== 'main' && typeof gmMapFightEnd === 'function') { gmMapFightEnd(g, won); gmSave(); renderLevels(); return; }
  if (g.run) { gmRunEnd(g, won); gmSave(); renderLevels(); return; }
  if (g.quick) { gmQuickEnd(g, won); gmSave(); renderLevels(); return; }
  if (g.free) { if (won) { g.coins = 10; C.coins += 10; sfx('win'); } else sfx('lose'); gmSave(); renderLevels(); return; }
  if (won) {
    const first = !C.stars[g.L];
    g.stars = gmStarsOf(g);
    C.stars[g.L] = Math.max(C.stars[g.L] || 0, g.stars);
    if (g.L === C.top) C.top++;
    const best = g.D ? g.D.best : 0;
    const base = 10 + g.stars * 6 + spec.ch + (spec.hard ? 20 : 0) + (spec.boss ? 50 : 0) + (spec.legendary ? 100 : 0) + Math.min(20, best) + (g.D && g.D.stats.written ? 3 * g.D.stats.written : 0);
    g.coins = (first ? base : Math.round(base * 0.4)) + (g.D && g.D.loot ? g.D.loot : 0);
    C.coins += g.coins;
    C.streak++;
    // spins: sure for a boss, a hard level and every fifth win in a row; three stars only sometimes
    g.spins = (first && (spec.boss || spec.hard) ? 1 : 0) + (C.streak % 5 === 0 ? 1 : 0) + (first && g.stars === 3 && Math.random() < 0.25 ? 1 : 0);
    g.streakSpin = C.streak % 5 === 0;
    C.spins += g.spins;
    // packs: a win fills the bar (three stars twice), three make a bronze pack; spikes give better ones
    g.packs = [];
    C.packProg += g.stars === 3 ? 2 : 1;
    while (C.packProg >= 3) { C.packProg -= 3; C.packs.bronze++; g.packs.push('bronze'); }
    if (first && (spec.hard || spec.kind === 'raid') && !spec.legendary) { C.packs.silver++; g.packs.push('silver'); }
    if (first && spec.boss) { C.packs.gold++; g.packs.push('gold'); }
    if (first && spec.legendary) { C.packs.icon++; g.packs.push('icon'); }
    C.wins++;
    C.bestStreak = Math.max(C.bestStreak, C.streak);
    // flawless: not a single miss, real gold
    if (g.D && !g.D.training && g.D.stats.miss === 0 && typeof gmAddGold === 'function') { g.gold = spec.boss ? 2 : 1; gmAddGold(g.gold); }
    sfx('win');
    gmJingle(true);
    if (typeof gmTrophy === 'function') setTimeout(() => { gmTrophy('wins'); if (spec.boss) gmTrophy('boss'); if (g.D && !g.D.training && g.D.stats.miss === 0) gmTrophy('perfect'); gmTrophy('streak', C.streak); }, 900);
  } else { C.streak = 0; sfx('lose'); gmJingle(false); }
  gmSave();
  renderLevels();
}
// lost, but not over: more health or moves (or one more run), for a heal or coins
function gmContinue() {
  const g = GM, C = gmState(), cost = 250 + g.continued * 200;
  if (C.boost.heal > 0) C.boost.heal--;
  else if (C.coins >= cost) C.coins -= cost;
  else { toast('not enough coins: ' + cost + ' needed'); return; }
  g.continued++;
  C.streak = 0;
  C.plays--;
  g.phase = 'play';
  g.flow = 0;
  grooveStart();
  grooveSet(1);
  if (g.mech === 'duel') { g.D.me.hp = Math.min(g.D.me.max, 4); duelNext(g.D, g.spec); }
  else PZ[g.mech].more(g);
  gmSave();
  renderLevels();
}
function gmStudyCards() {
  const g = GM;
  let cs = g.missed.slice();
  if (!cs.length && g.mech !== 'duel' && g.mech !== 'pack') cs = PZ[g.mech].related();
  if (!cs.length) cs = Object.keys(g.res).map(gmCard).filter(Boolean);
  return cs.slice(0, 6);
}
function gmStudy(won) {
  const cards = gmStudyCards();
  if (!cards.length) { if (won === true) gmNextLevel(); else gmRetry(); return; }
  GM.study = { cards, order: null, i: 0, phase: 'card', opts: null, choice: null, ok: 0, won: won === true };
  gmScreen = 'study';
  renderLevels();
}
// first every card once, then the check in another order: the answer has to come from memory,
// not from the card you saw a second ago. one option is a near miss of the answer
function gmStudyOpts(c) {
  const o = lbMc(c, 'which', 4, true), tr = gmTrap(c, 1)[0], w = o.findIndex(x => !x.right);
  if (tr && w >= 0 && o.length >= 3) o[w] = { text: tr.keys, right: false, card: tr, code: true };
  return o;
}
function gmStudyNext() {
  const s = GM.study;
  if (s.phase === 'card') {
    s.i++;
    if (s.i < s.cards.length) { renderLevels(); return; }
    s.order = shuffle(s.cards.slice());
    if (s.order.length > 1 && s.order[0] === s.cards[s.cards.length - 1]) s.order.push(s.order.shift());
    s.i = 0; s.phase = 'check'; s.opts = gmStudyOpts(s.order[0]); s.choice = null;
  } else if (s.phase === 'checked') {
    s.i++;
    if (s.i >= s.order.length) s.phase = 'done';
    else { s.phase = 'check'; s.opts = gmStudyOpts(s.order[s.i]); s.choice = null; }
  }
  renderLevels();
}
function gmStudyChoose(i) {
  const s = GM.study;
  if (s.phase !== 'check') return;
  s.choice = i;
  s.phase = 'checked';
  if (s.opts[i].right) { s.ok++; sfx('hit'); if (s.won) { gmState().coins += 5; gmSave(); } }
  else { const c = s.order[s.i]; s.order.push(c); }   // wrong: it comes again at the end
  renderLevels();
}
function gmBoost(k) {
  const C = gmState(), g = GM;
  if (!g || g.phase !== 'play' || g.tut) return;
  const free = k === 'hint' && g.freeHint > 0;
  if (!free && !(C.boost[k] > 0)) { toast('no ' + GM_BOOST[k][1] + ' left: win levels, spin the slot machine or buy one on the map'); return; }
  let ok = false;
  if (k === 'shield' && !g.shield) { g.shield = true; ok = true; }
  if (k === 'heal') { if (g.mech === 'duel') { g.D.me.hp += 3; g.D.me.max = Math.max(g.D.me.max, g.D.me.hp); ok = true; } else if (g.mech !== 'pack') ok = PZ[g.mech].heal(g); }
  if (k === 'hint') { if (g.mech === 'duel') { if (!g.D.hinted) { g.D.hinted = true; ok = true; } } else if (g.mech !== 'pack') ok = PZ[g.mech].hint(g); }
  if (!ok) return;
  if (free) g.freeHint--; else C.boost[k]--;
  gmSave();
  sfx('pop');
  renderLevels();
}

/* ------------------------------------------------------------------ the slot machine */
function gmRoll() {
  const tot = GM_SYMS.reduce((s, x) => s + x[2], 0);
  let r = Math.random() * tot;
  for (const s of GM_SYMS) { r -= s[2]; if (r < 0) return s; }
  return GM_SYMS[0];
}
function gmPayout(res) {
  const C = gmState(), ids = res.map(s => s[0]);
  const same = ids[0] === ids[1] || ids[0] === ids[2] ? ids[0] : ids[1] === ids[2] ? ids[1] : null;
  const three = same && ids.every(x => x === same);
  if (three && same === 'crown') { C.coins += 500; C.packs.gold++; C.coins += 200; C.jackpots++; return { big: 'JACKPOT', text: '+500 coins, a gold pack and one of every booster' }; }
  if (three && same === 'pack') { C.packs.gold++; return { big: 'PACK PARTY', text: '+1 gold pack' }; }
  if (same === 'pack') { C.packs.bronze++; return { text: '+1 bronze pack' }; }
  if (three && same === 'star') { C.spins += 3; return { big: 'TRIPLE STAR', text: '+3 spins' }; }
  if (three && same === 'coin') { C.coins += 150; return { big: 'COIN RAIN', text: '+150 coins' }; }
  if (three) { C.coins += 60; return { big: 'TRIPLE', text: '+60 coins' }; }
  if (same === 'coin') { C.coins += 50; return { text: '+50 coins' }; }
  if (same === 'star') { C.spins += 1; return { text: '+1 spin' }; }
  if (same === 'crown') { C.coins += 100; return { text: '+100 coins' }; }
  if (same) { C.coins += 25; return { text: '+25 coins' }; }
  C.coins += 10;
  return { text: '+10 coins' };
}
function gmSlot() {
  const C = gmState();
  if (document.querySelector('.gm-slot-ov')) return;
  const ov = el('div', 'gm-slot-ov');
  const card = el('div', 'gm-slot');
  card.appendChild(el('div', 'gm-slot-k', 'lucky terminal'));
  const reels = el('div', 'gm-reels'), strips = [];
  for (let r = 0; r < 3; r++) {
    const reel = el('div', 'gm-reel'), strip = el('div', 'gm-strip');
    strip.appendChild(el('span', '', pick(GM_SYMS)[1]));
    reel.appendChild(strip);
    reels.appendChild(reel);
    strips.push(strip);
  }
  card.appendChild(reels);
  const out = el('div', 'gm-slot-out', C.spins ? 'spins: ' + C.spins : 'no spins left: win a level');
  card.appendChild(out);
  const row = el('div', 'gm-slot-row');
  const go = el('button', 'btn primary big', 'spin'), close = el('button', 'btn', 'close');
  row.appendChild(go);
  row.appendChild(close);
  card.appendChild(row);
  ov.appendChild(card);
  let busy = false;
  go.disabled = !C.spins;
  go.onclick = () => {
    if (busy || !C.spins) return;
    busy = true;
    C.spins--;
    out.textContent = '';
    out.className = 'gm-slot-out';
    const res = [gmRoll(), gmRoll(), gmRoll()];
    strips.forEach((st, r) => {
      st.innerHTML = '';
      st.style.transition = 'none';
      st.style.transform = 'translateY(0)';
      const n = 14 + r * 6;
      for (let i = 0; i < n; i++) st.appendChild(el('span', '', pick(GM_SYMS)[1]));
      st.appendChild(el('span', '', res[r][1]));
      void st.offsetHeight;
      st.style.transition = 'transform ' + (0.9 + r * 0.45) + 's cubic-bezier(.15,.85,.25,1)';
      st.style.transform = 'translateY(-' + n * 72 + 'px)';
    });
    setTimeout(() => {
      const p = gmPayout(res);
      out.innerHTML = '';
      if (p.big) { out.appendChild(el('b', '', p.big)); out.classList.add('big'); }
      out.appendChild(el('span', '', p.text + (C.spins ? ' · spins left: ' + C.spins : '')));
      sfx(p.big ? 'win' : 'coin');
      busy = false;
      go.disabled = !C.spins;
      gmSave();
    }, 2000);
  };
  close.onclick = () => { if (!busy) { ov.remove(); renderLevels(); } };
  ov.onclick = e => { if (e.target === ov && !busy) close.click(); };
  document.body.appendChild(ov);
  setTimeout(() => ov.classList.add('open'), 20);
}

/* ------------------------------------------------------------------ keys (optional: everything is clickable) */
function levelsKey(e) {
  if (typeof gmIntroKey === 'function' && gmIntroKey(e)) return;
  if (GM && gmScreen === 'play' && GM.phase === 'play' && GM.mech === 'duel' && GM.D && GM.D.waitInfo && !e.metaKey && !e.ctrlKey) {
    const k = e.key;
    if (k === 'Enter' || k === ' ') { e.preventDefault(); duelInfoNext(); }
    else if (k === 'm') { e.preventDefault(); const mc = GM.D.info || (GM.D.missInfo && !GM.D.missInfo.want.vs ? GM.D.missInfo.want : null); if (mc) { gmToggleMark(mc); renderLevels(); } }
    else if (k === 'k' && GM.D.info && !gmIsHard(GM.D.info)) { e.preventDefault(); duelKnowIt(); }
    else if (k === 'h') { e.preventDefault(); const hc = GM.D.info || (GM.D.missInfo && !GM.D.missInfo.want.vs ? GM.D.missInfo.want : null); if (hc && !hc.vs) { gmToggleHard(hc); renderLevels(); } }
    else if (k === 'Escape') { e.preventDefault(); gmQuit(); }
    return;
  }
  if (GM && gmScreen === 'play' && GM.phase === 'play' && !GM.tut && !PO && GM.mech === 'duel' && GM.D && duelTyping(GM.D) && !GM.D.anim && !GM.D.waitInfo && !duelWant(GM.D).raw && !e.metaKey) { duelWriteKey(GM.D, e); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, num = /^[0-9]$/.test(k) ? +k : -1, stop = () => e.preventDefault();
  if (PO) { if (k === ' ' || k === 'Enter') { stop(); if (PO.step === 'reveal') poClose(); else poTap(); } return; }
  if (gmScreen === 'relay') { relayKey(e); return; }
  if (gmScreen === 'runmap') { if (typeof gmMapKey === 'function') gmMapKey(e, k); return; }
  if (gmScreen === 'map') { if (k === 'Enter' && e.target === document.body && !$('.gm-ov')) { stop(); relayStart(); } return; }
  if (gmScreen === 'intro') { if (k === 'Enter' || k === ' ') { stop(); gmStart(); } else if (k === 'Escape') { stop(); gmQuit(); } return; }
  if (gmScreen === 'study') {
    const s = GM.study;
    if (s.phase === 'check' && num >= 1) { stop(); gmStudyChoose(num - 1); }
    else if (k === 'Enter' || k === ' ') { stop(); if (s.phase === 'done') { if (s.won) gmNextLevel(); else gmRetry(); } else if (s.phase !== 'check') gmStudyNext(); }
    return;
  }
  const g = GM;
  if (!g) return;
  if (k === 'Escape') { stop(); gmQuit(); return; }
  if (g.tut && (k === 'Enter' || k === ' ')) { stop(); gmTutDone(); return; }
  if (g.run && g.phase === 'won' && g.runRooms) { if (k === 'Enter' || k === ' ') { stop(); gmRunDescend(); } return; }
  if (g.run && g.phase === 'lost' && (k === 'Enter' || k === ' ')) { stop(); gmRunStart(); return; }
  if (g.phase === 'won' && (k === 'Enter' || k === ' ')) { stop(); gmNextLevel(); return; }
  if (g.phase !== 'play' || g.tut) return;
  if (g.mech === 'duel' && g.D && duelTyping(g.D) && !g.D.anim) { if (k === 'Escape' && !g.D.wbuf.length && duelWant(g.D).raw) { stop(); gmQuit(); return; } if (!duelWant(g.D).raw) duelWriteKey(g.D, e); else { const inp = $('#levels-body .du-write-in'); if (inp) inp.focus(); } return; }
  if (g.mech === 'duel' && g.D && k === 'u' && !duelTyping(g.D)) { stop(); duelOdFire(g.D); return; }
  if (g.mech === 'duel' && g.D && g.D.think) { if (num >= 1 || k === ' ' || k === 'Enter' || k === 'n' || k === '?') { stop(); duelReveal(g.D); } return; }
  if (g.mech === 'duel' && num >= 1) { stop(); duelPlay(num - 1); return; }
  if (g.mech !== 'duel' && g.mech !== 'pack' && PZ[g.mech].key && PZ[g.mech].key(g, k, num)) stop();
}
function gmQuit() {
  if (typeof gmFightLeave === 'function' && gmFightLeave()) return;
  grooveStop(); GM = null; gmScreen = 'map'; renderLevels(); }
function gmRetry() { const L = GM.L; GM = { L, spec: gmSpec(L) }; gmStart(); }
function gmNextLevel() { const C = gmState(); gmOpen(Math.min(C.top, GM.L + 1)); }

/* ------------------------------------------------------------------ drawing */
// a new screen (or opening the page) starts at the top; a redraw of the same screen keeps its place
let gmLastScreen = null, gmLastPhase = null;
function renderLevels() {
  if (!(gmScreen === 'play' && GM && GM.D && GM.phase === 'play')) gmHeatSet(0);
  const root = $('#levels-body');
  if (!root || !DB.hero) return;
  const shown = root.offsetParent !== null || root.getClientRects().length > 0;
  if (gmScreen !== gmLastScreen || !shown) { gmLastScreen = shown ? gmScreen : null; if (shown) try { window.scrollTo(0, 0); } catch (e) { /* ignore */ } }
  root.innerHTML = '';
  gmState();
  if (typeof gmHonest === 'function') gmHonest();
  // a fight that just ended shows its result from the top
  { const ph = gmScreen + (GM ? GM.phase || '' : ''), vw = root.parentElement; if (ph !== gmLastPhase) { gmLastPhase = ph; if (vw) vw.scrollTop = 0; } }
  // a fight takes the whole screen: no app around it, only the game
  document.body.classList.toggle('gm-fs', gmScreen === 'play' && !!GM && GM.mech === 'duel' && view === 'levels');
  if (GM && GM.spec && root.parentElement) root.parentElement.style.setProperty('--gm-hue', gmHue(GM.spec.ch));
  if (gmScreen === 'relay' && gmState().relay) relayRender(root);
  else if (gmScreen === 'play' && GM && GM.phase) root.appendChild(gmPlayEl());
  else if (gmScreen === 'study' && GM && GM.study) root.appendChild(gmStudyEl());
  else if (gmScreen === 'intro' && GM) { root.appendChild(gmMapEl()); root.appendChild(GM.spec.kind === 'pack' ? gmIntroEl() : gmVsEl(GM.L)); }
  else if (gmScreen === 'club') root.appendChild(gmClubEl());
  else if (gmScreen === 'runmap' && typeof gmMapScreenEl === 'function' && typeof gmRunState === 'function' && gmRunState()) root.appendChild(gmMapScreenEl());
  else { gmScreen = 'map'; gmSkillCheck(); root.appendChild(gmMapEl()); }
}
function gmHudEl() {
  const C = gmState(), ch = gmChapter(C.top), hud = el('section', 'gm-hud');
  hud.style.setProperty('--hue', gmHue(ch));
  const left = el('div', 'gm-hud-l');
  left.appendChild(el('div', 'gm-brand', 'root · the level climb'));
  left.appendChild(el('h1', '', 'Level ' + C.top));
  left.appendChild(el('div', 'gm-sub', 'Chapter ' + ch + ' · ' + gmChapterName(ch) + ' · ' + C.intro.length + ' cards in your deck'));
  hud.appendChild(left);
  const right = el('div', 'gm-hud-r');
  const stat = (ico, val, label, cls) => { const s = el('div', 'gm-stat' + (cls ? ' ' + cls : '')); s.appendChild(el('span', 'i', ico)); s.appendChild(el('b', '', String(val))); s.appendChild(el('small', '', label)); right.appendChild(s); return s; };
  stat('🪙', C.coins, 'silver');
  stat('🟡', C.gold || 0, 'gold');
  if (C.shards) stat('✨', C.shards, 'shards');
  if (typeof gmShopOpen === 'function') { const fresh = !C.shopSeen || C.shopSeen !== C.plays; const sh = stat('🛒', 'shop', fresh ? 'new stock!' : 'restocks every level', fresh ? 'glow' : ''); sh.onclick = () => { C.shopSeen = C.plays; gmShopOpen(); }; sh.classList.add('click'); }
  stat('👑', gmCrowned() + '/' + gmPool().length, 'crowns');
  stat('🔥', C.streak, 'win streak', C.streak >= 3 ? 'hot' : '');
  if (typeof gmTrophiesEl === 'function') { const got = Object.keys(C.troph || {}).length, tr = stat('🏆', got + '/' + GM_TROPHIES.length, 'trophies'); tr.onclick = () => document.body.appendChild(gmTrophiesEl()); tr.classList.add('click'); }
  const sp = stat('🎰', C.spins, C.spins ? 'spin now' : 'spins', C.spins ? 'glow' : '');
  sp.onclick = gmSlot;
  sp.classList.add('click');
  const np = Object.values(C.packs).reduce((a, b) => a + b, 0);
  const pk = stat('🎁', np, np ? 'open packs' : 'packs', np ? 'glow' : '');
  pk.onclick = gmShelf;
  pk.classList.add('click');
  const unseen = C.intro.filter(id => !C.viewed[id]).length;
  const cl = stat('📚', C.intro.length, unseen ? unseen + ' new to look at' : 'collection', unseen ? 'glow' : '');
  cl.onclick = () => { gmScreen = 'club'; renderLevels(); };
  cl.classList.add('click');
  hud.appendChild(right);
  // rank (from stars) and the three skills (1-99)
  const rk = gmRank(), prof = el('div', 'gm-prof');
  const em = el('span', 'gm-rank');
  em.style.setProperty('--rc', rk.col);
  em.appendChild(el('i', '', '◆'));
  em.appendChild(el('b', '', rk.name));
  em.appendChild(el('small', '', rk.stars + ' ★' + (rk.next ? ' · ' + rk.next[1] + ' at ' + rk.next[0] : '')));
  prof.appendChild(em);
  for (const d of GM_DECKS) { const s = el('span', 'gm-skill'); s.appendChild(el('i', '', SUBJ_ICO[d])); s.appendChild(el('b', '', String(gmSkill(d)))); s.appendChild(el('small', '', SUBJ_NAME[d])); prof.appendChild(s); }
  if (C.pending.length) { const b = el('button', 'btn small primary gm-pend-btn', '🃏 train ' + C.pending.length + ' new'); b.onclick = gmTrainPending; prof.appendChild(b); }
  hud.appendChild(prof);
  const bo = el('div', 'gm-bag');
  bo.appendChild(el('span', 'gm-bag-l', 'boosters · tap to buy'));
  for (const [k, [ico, name, what]] of Object.entries(GM_BOOST)) {
    const b = el('button', 'gm-bag-i');
    b.title = name + ': ' + what + '. Buy one for ' + GM_PRICE[k] + ' coins';
    b.appendChild(el('span', '', ico));
    b.appendChild(el('b', '', String(C.boost[k] || 0)));
    b.appendChild(el('small', '', GM_PRICE[k] + ' 🪙'));
    b.disabled = C.coins < GM_PRICE[k];
    b.onclick = () => { if (C.coins < GM_PRICE[k]) return; C.coins -= GM_PRICE[k]; C.boost[k] = (C.boost[k] || 0) + 1; gmSave(); sfx('coin'); toast('+1 ' + name); renderLevels(); };
    bo.appendChild(b);
  }
  return hud;
}
// the map: a winding path upwards, chapters with their own colour, your level pulsing
function gmMapEl() {
  if (typeof gmTimeRec === 'function') { try { gmTimeRec(); } catch (e) { /* stats are a nice-to-have */ } }   // one-time resets before anything shows a record
  const C = gmState();
  let box = el('div', 'gm-map-wrap');
  if (typeof gmFinishSync === 'function') gmFinishSync();
  box.appendChild(relayLobby());
  if (typeof gmLobbyEl === 'function') box.appendChild(gmLobbyEl());
  else box.appendChild(gmHudEl());
  if (typeof gmRunMapEl === 'function') box.appendChild(gmRunMapEl());
  // new cards bought or won that wait for their training: right here, not hidden in a menu
  if (C.pending.length) {
    const pb = el('div', 'run-pend'), t = el('div');
    t.appendChild(el('b', '', '🃏 ' + C.pending.length + ' new card' + (C.pending.length > 1 ? 's' : '') + ' to train'));
    t.appendChild(el('small', '', 'read them, a short training duel, then they are in your deck'));
    pb.appendChild(t);
    const go = el('button', 'btn primary', 'train now'); go.onclick = () => gmTrainPending(); pb.appendChild(go);
    box.appendChild(pb);
  }
  if (typeof gmNewsEl === 'function') { const nw = gmNewsEl(); if (nw) box.appendChild(nw); }
  if (typeof gmDayEl === 'function') box.appendChild(gmDayEl(typeof gmLobbyEl === 'function'));
  if (typeof gmMemMapEl === 'function') { const mm = gmMemMapEl(); if (mm) box.appendChild(mm); }
  if (typeof gmTimeEl === 'function') box.appendChild(gmTimeEl());
  if (typeof gmGateEl === 'function') box.appendChild(gmGateEl());
  { const ln = typeof gmLearnNowEl === 'function' ? gmLearnNowEl() : null; if (ln) box.appendChild(ln); }

  if (typeof gmRunMetaEl === 'function') box.appendChild(gmRunMetaEl());
  if (typeof gmRunHubEl === 'function') box.appendChild(gmRunHubEl());
  const row = el('div', 'gm-play-row');
  const quick = el('button', 'btn big gm-quick-btn', '⚡ quick duel');
  quick.title = 'a short duel from your deck: coins, pack progress, quests';
  quick.onclick = gmQuick;
  quick.disabled = C.intro.length < 4;
  row.appendChild(quick);
  if (typeof exMapBtn === 'function') row.appendChild(exMapBtn());
  const cards = el('button', 'btn big gm-cards-btn', '📚 cards');
  cards.onclick = () => { gmScreen = 'club'; renderLevels(); };
  row.appendChild(cards);
  const nHard = Object.keys(C.hard || {}).length;
  if (nHard || C.hardBeaten) { const hb = el('button', 'btn big gm-hard-btn', '🔥 hard' + (nHard ? ' (' + nHard + ')' : '')); hb.title = 'the cards you tagged as hard for you, with your notes'; hb.onclick = () => document.body.appendChild(gmHardListEl()); row.appendChild(hb); }
  const nMark = Object.keys(C.marked || {}).filter(id => gmCard(id) || (String(id).startsWith('vs:') && typeof GM_VS !== 'undefined' && GM_VS.some(x => 'vs:' + x[0] === id))).length;
  const mk = el('button', 'btn big gm-marked-btn', '📌 focus list' + (nMark ? ' (' + nMark + ')' : ''));
  mk.title = 'the cards you put on your focus list: test yourself on them, or read everything about them';
  mk.onclick = () => document.body.appendChild(gmMarkedEl());
  row.appendChild(mk);
  const tb = el('button', 'btn big gm-type-btn' + (gmTypeOn() ? ' on' : ''), gmTypeOn() ? '⌨️ typing: on' : '🃏 cards (typing off)');
  tb.title = 'typing is on by default: you write the commands yourself (recall sticks better than picking). switch it off to pick from cards everywhere';
  tb.onclick = () => { duelSetWrite(null, !gmTypeOn()); renderLevels(); };
  row.appendChild(tb);
  if (typeof gmVsListEl === 'function') { const nv = gmVsOpen().length, vb = el('button', 'btn big gm-vs-btn', '⚖️ versus' + (nv ? ' (' + nv + ')' : '')); vb.title = 'the things that get mixed up: git reset vs restore, fetch vs pull ...'; vb.onclick = () => document.body.appendChild(gmVsListEl()); row.appendChild(vb); }
  box.appendChild(row);
  // the old dashboard (crowns, trophies, spins, rank, skills): folded away, one click to open
  if (typeof gmLobbyEl === 'function') {
    const more = el('details', 'gm-fold');
    more.open = lsGet('root.more', '0') === '1';
    more.ontoggle = () => lsSet('root.more', more.open ? '1' : '0');
    more.appendChild(el('summary', '', '🏆 trophies, bestiary, crowns, spins, rank and skills'));
    more.appendChild(gmHudEl());
    if (typeof gmBestiaryEl === 'function') more.appendChild(gmBestiaryEl());
    box.appendChild(more);
  }
  const gifts = typeof gmGiftsEl === 'function' ? gmGiftsEl() : null;
  if (gifts) box.appendChild(gifts);
  if (typeof gmDailyEl === 'function') box.appendChild(gmDailyEl());
  // the classic levels: still there, folded away (open or closed is remembered)
  const cl = el('details', 'gm-classic');
  cl.open = lsGet('root.classic', '0') === '1';
  cl.ontoggle = () => lsSet('root.classic', cl.open ? '1' : '0');
  cl.appendChild(el('summary', '', '🗺️ classic levels · level ' + C.top + ' (the old path with duels, puzzles and chapter packs)'));
  const play = el('button', 'btn primary big gm-play-btn', 'play level ' + C.top);
  play.onclick = () => gmOpen(C.top);
  cl.appendChild(play);
  box.appendChild(cl);
  const outer = box;
  box = cl;
  const lo = Math.max(1, C.top - 24 - gmMapFrom), hi = C.top + 12;
  const map = el('div', 'gm-map');
  const W = 420, rowH = 86, bannerH = 64, items = [];
  let y = 30;
  for (let L = hi; L >= lo; L--) {
    items.push({ L, y, x: W / 2 + Math.sin(L * 0.9) * 120 });
    y += rowH;
    if ((L - 1) % 10 === 0) { items.push({ banner: gmChapter(L), y }); y += bannerH; }
  }
  map.style.height = y + 'px';
  const pts = items.filter(it => it.L).map(it => it.x + ',' + (it.y + 28)).join(' ');
  map.insertAdjacentHTML('beforeend', '<svg class="gm-path" width="' + W + '" height="' + y + '" viewBox="0 0 ' + W + ' ' + y + '" aria-hidden="true"><polyline points="' + pts + '"/></svg>');
  for (const it of items) {
    if (it.banner) {
      const b = el('div', 'gm-banner');
      b.style.top = it.y + 'px';
      b.style.setProperty('--hue', gmHue(it.banner));
      b.appendChild(el('b', '', 'Chapter ' + it.banner));
      b.appendChild(el('span', '', gmChapterName(it.banner)));
      map.appendChild(b);
      continue;
    }
    const sp = gmSpec(it.L), st = C.stars[it.L] || 0, open = it.L <= C.top;
    const cls = ['gm-node', 'k-' + sp.kind];
    if (sp.boss) cls.push('boss');
    if (sp.hard) cls.push('hard');
    if (sp.legendary) cls.push('legend');
    if (!open) cls.push('locked');
    if (it.L === C.top) cls.push('cur');
    if (st) cls.push('done');
    const n = el('button', cls.join(' '));
    n.style.left = (it.x - 28) + 'px';
    n.style.top = it.y + 'px';
    n.style.setProperty('--hue', gmHue(sp.ch));
    n.appendChild(el('span', 'num', String(it.L)));
    const md = it.L <= C.top + 3 && typeof gmModFor === 'function' ? gmLevelInfo(it.L).mod : null;
    n.appendChild(el('span', 'ico', sp.legendary ? '💀' : md ? GM_MODS[md][0] : GM_MECH[sp.kind][1]));
    const stars = el('span', 'stars');
    for (let i = 0; i < 3; i++) stars.appendChild(el('i', i < st ? 'on' : ''));
    if (open) n.appendChild(stars);
    n.title = 'Level ' + it.L + ': ' + GM_MECH[sp.kind][0] + (sp.legendary ? ' (legendary)' : sp.hard && !sp.elite ? ' (hard)' : '');
    n.disabled = !open;
    n.onclick = () => gmOpen(it.L);
    map.appendChild(n);
  }
  box.appendChild(map);
  if (lo > 1) { const more = el('button', 'btn small gm-more', 'show earlier levels'); more.onclick = () => { gmMapFrom += 30; renderLevels(); }; box.appendChild(more); }
  return outer;
}
function gmIntroEl() {
  const sp = GM.spec, C = gmState(), m = GM_MECH[sp.kind];
  const ov = el('div', 'gm-ov');
  const card = el('div', 'gm-intro');
  card.style.setProperty('--hue', gmHue(sp.ch));
  const tag = sp.boss ? 'boss level' : sp.legendary ? 'legendary level' : sp.hard ? 'hard level' : 'level';
  card.appendChild(el('div', 'gm-intro-k' + (sp.hard || sp.boss ? ' spike' : ''), tag));
  card.appendChild(el('div', 'gm-intro-ico', m[1]));
  card.appendChild(el('h2', '', 'Level ' + sp.L));
  card.appendChild(el('div', 'gm-intro-kind', m[0]));
  card.appendChild(el('p', '', m[2]));
  const facts = el('div', 'gm-intro-facts');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
  if (sp.kind === 'pack') { const cs = gmNewCards(sp), C0 = gmState(), nNew = cs.filter(c => !C0.intro.includes(c.id)).length; f(String(nNew || cs.length), nNew ? 'new cards: ' + [...new Set(cs.map(c => SUBJ_NAME[c.deck]))].join(', ') : 'review pack: your weakest cards (no room for new ones yet)'); }
  if (sp.kind === 'boss') { const b = GM_BOSSES[(sp.ch - 1) % GM_BOSSES.length]; f(b[1], b[0]); }
  if (sp.raid) f(sp.raid.map(k => GM_MECH[k][1]).join(' '), sp.raid.length + ' stages');
  f('chapter ' + sp.ch, gmChapterName(sp.ch));
  if (C.stars[sp.L]) f('★'.repeat(C.stars[sp.L]), 'your best');
  card.appendChild(facts);
  if (C.streak >= 1) card.appendChild(el('div', 'gm-intro-streak', '🔥 win streak ' + C.streak + ': you start with ' + (C.streak >= 3 ? 'a shield and a free hint' : 'a shield')));
  const row = el('div', 'gm-intro-row');
  const b = el('button', 'btn primary big', 'play');
  b.onclick = gmStart;
  const x = el('button', 'btn', 'back');
  x.onclick = gmQuit;
  row.appendChild(b);
  row.appendChild(x);
  card.appendChild(row);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) x.click(); };
  return ov;
}
function gmPlayEl() {
  const g = GM, sp = g.spec;
  const st = g.run && g.strat;
  const wrap = el('div', 'gm-play m-' + g.mech + (st ? ' strat st-' + st.id : ' bio-' + gmBiome(sp.ch).fx) + (sp.hard ? ' hard' : '') + (sp.boss ? ' boss' : ''));
  wrap.style.setProperty('--hue', st ? st.hue : gmHue(sp.ch));
  if (typeof scWorld === 'function' && g.mech === 'duel') { try { scWorld(wrap, g); } catch (e) { console.error('world', e); } }
  if (g.phase === 'won' || g.phase === 'lost') { wrap.appendChild(gmEndEl()); return wrap; }
  const top = el('div', 'gm-top');
  const x = el('button', 'gm-x', '×');
  x.title = 'back to the map (esc)';
  x.onclick = gmQuit;
  top.appendChild(x);
  const t = el('div', 'gm-top-t');
  const RR = g.run && typeof gmRunState === 'function' ? gmRunState() : null, rst = RR && typeof gmStratum === 'function' ? gmStratum(RR.floor) : null;
  if (RR) {
    t.appendChild(el('b', '', (rst ? rst.ico + ' ' : '') + 'Floor ' + RR.floor));
    t.appendChild(el('span', '', g.roomKind === 'library' ? '📚 library' : g.roomKind === 'room' ? '👹 monster room' : g.spec && g.spec.boss ? '👑 guardian' : '⚔️ guardian'));
  } else if (g.D && g.D.training) t.appendChild(el('b', '', '🎯 Training'));
  else t.appendChild(el('b', '', 'Level ' + g.L));
  if (!RR && g.D && g.D.training) t.appendChild(el('span', '', 'your new cards, each one twice'));
  else if (!RR) t.appendChild(el('span', '', GM_MECH[sp.kind][1] + ' ' + GM_MECH[sp.kind][0] + (g.raid ? ' · stage ' + (g.raid.i + 1) + ' of ' + g.raid.stages.length + ': ' + GM_MECH[g.mech][0] : '') + (g.D && g.D.waves > 1 ? ' · wave ' + g.D.wave + ' of ' + g.D.waves : '') + (g.mech === 'duel' && sp.kind === 'pack' ? ' · training' : '')));
  top.appendChild(t);
  // today's goal, small: the ring fills with every answer, full means the streak is safe
  if (typeof gmRingEl === 'function' && typeof gmDayRec === 'function') {
    const T = gmDayRec(), q = Math.min(T.q || 0, GM_DAY_GOAL), done = q >= GM_DAY_GOAL;
    const rw = el('div', 'gm-day-mini' + (done ? ' done' : ''));
    const rg = gmRingEl(q / GM_DAY_GOAL, 'mini' + (done ? ' done' : ''));
    rg.appendChild(el('span', 'n', done ? '🔥' : String(GM_DAY_GOAL - q)));
    rw.appendChild(rg);
    rw.title = done ? 'today\'s goal done: the streak is safe' : (GM_DAY_GOAL - q) + ' more answers today keep your streak';
    top.appendChild(rw);
  }
  const help = el('button', 'gm-help', '?');
  help.title = 'how this level works';
  help.onclick = () => { GM.tut = g.mech === 'pack' ? 'pack' : g.mech === 'duel' ? 'duel' : g.mech; renderLevels(); };
  top.appendChild(help);
  if (g.mech !== 'pack') top.appendChild(grBandEl(gmBandLevel(g)));
  if (g.mech === 'duel' && !duelTyping(g.D)) { const th = el('button', 'gm-think-btn', gmThinkLabel()); th.title = 'how long your cards stay face down, so you think first. harder questions get more. ∞: until you tap (tap to change)'; th.onclick = e => { e.stopPropagation(); const v = GM_THINK, cur = gmThinkMs(); lsSet('root.think3', String(v[(v.indexOf(cur < 0 ? -1 : cur / 1000) + 1) % v.length])); if (g.D && g.D.think) duelThink(g.D); renderLevels(); }; top.appendChild(th); }
  if (g.mech === 'duel') {
    const mode = lsGet('root.insight', '1'), lbl = { '1': '📖 pauses: smart', all: '📖 pauses: always', '0': '📖 pauses: off' }[mode] || '📖 pauses: smart';
    const ib = el('button', 'gm-think-btn' + (mode !== '0' ? ' on-soft' : ''), lbl);
    ib.title = 'what happens after a right answer. smart: the fight runs on with a short ✓, and stops to explain only a card you are still learning, a slow answer or a hard card (a miss always explains). always: every right answer stops. off: never';
    ib.onclick = e => { e.stopPropagation(); lsSet('root.insight', mode === '1' ? 'all' : mode === 'all' ? '0' : '1'); renderLevels(); };
    top.appendChild(ib);
  }
  if (g.mech === 'duel' && g.D) { const wb = el('button', 'gm-think-btn gm-write-btn' + (g.D.write ? ' on' : ''), g.D.write ? '⌨️ typing: on' : '🃏 cards'); wb.title = 'typing is on by default: you write the command (or press the keys). switch off to pick from cards everywhere. only versus "what is the difference" is always cards'; wb.onclick = e => { e.stopPropagation(); duelSetWrite(g.D, !g.D.write); }; top.appendChild(wb); }
  const goal = el('div', 'gm-goal');
  if (g.mech !== 'duel' && g.mech !== 'pack') PZ[g.mech].goal(goal, g);
  if (g.shield && g.mech !== 'duel') goal.appendChild(el('span', 'gm-shield', '🛡️'));
  top.appendChild(goal);
  wrap.appendChild(top);
  if (g.run && typeof gmRunBarEl === 'function') wrap.appendChild(gmRunBarEl());
  const stage = el('section', 'gm-stage');
  if (g.mech === 'pack') packEl(stage, g);
  else if (g.mech === 'duel') duelEl(stage, g);
  else PZ[g.mech].render(stage, g);
  if (g.bandMsg) { stage.appendChild(el('div', 'gr-full', '🎺 full band! +15 🪙')); g.bandMsg = false; }
  if (g.raidBanner) { stage.appendChild(el('div', 'gr-full raid', '🏰 stage ' + (g.raid.i + 1) + ' of ' + g.raid.stages.length + ': ' + GM_MECH[g.mech][0])); g.raidBanner = false; }
  wrap.appendChild(stage);
  // no boosters any more (hints, shields, hearts you add yourself)
  if (g.tut) {
    const m = GM_MECH[g.tut], ov = el('div', 'gm-ov');
    const card = el('div', 'gm-intro tut');
    card.appendChild(el('div', 'gm-intro-ico', m[1]));
    card.appendChild(el('div', 'gm-intro-k', 'new: ' + m[0]));
    card.appendChild(el('p', '', m[2]));
    const lines = PZ[g.tut] && PZ[g.tut].tut ? PZ[g.tut].tut : g.tut === 'duel' ? ['Your hand holds command cards. New cards show what they do; cards you know show only the command.', 'Three right in a row: critical hits. A wrong card shows you which one it was.'] : [];
    for (const line of lines) card.appendChild(el('div', 'gm-tut-line', line));
    const b = el('button', 'btn primary big', 'got it');
    b.onclick = gmTutDone;
    card.appendChild(b);
    ov.appendChild(card);
    wrap.appendChild(ov);
  }
  return wrap;
}
function gmBoostBar(g) {
  const C = gmState(), bar = el('div', 'gm-boosts');
  for (const [k, [ico, name, what]] of Object.entries(GM_BOOST)) {
    const n = (C.boost[k] || 0) + (k === 'hint' ? g.freeHint || 0 : 0);
    const b = el('button', 'gm-boost' + (n ? '' : ' empty'));
    b.title = name + ': ' + what;
    b.appendChild(el('span', 'i', ico));
    b.appendChild(el('span', 'l', name));
    b.appendChild(el('b', '', String(n)));
    b.disabled = g.phase !== 'play' || !n || (k === 'shield' && g.shield) || (k === 'hint' && g.mech === 'duel' && g.D.hinted);
    b.onclick = () => gmBoost(k);
    bar.appendChild(b);
  }
  return bar;
}
function gmEndEl() {
  const g = GM, C = gmState(), sp = g.spec, box = el('div', 'gm-end ' + g.phase);
  if (g.run) return gmRunEndEl(g, box);
  if (g.quick) return gmQuickEndEl(g, box);
  if (g.free) {
    box.appendChild(el('div', 'gm-end-k', g.phase === 'won' ? 'training done' : 'training over'));
    box.appendChild(el('h2', '', g.phase === 'won' ? 'In your deck' : 'They are in your deck anyway'));
    const row = el('div', 'pk-row');
    for (const c of g.D.pool.slice(0, 6)) { const f = gmCardFace(c, { cls: 'mini' }); f.onclick = () => gmCardPage(c); row.appendChild(f); }
    box.appendChild(el('p', 'muted', 'Tap a card for its page: how to try it in your terminal.'));
    box.appendChild(row);
    const r2 = el('div', 'gm-intro-row');
    if (C.pending.length) { const b = el('button', 'btn primary', 'train ' + C.pending.length + ' more'); b.onclick = gmTrainPending; r2.appendChild(b); }
    const m = el('button', C.pending.length ? 'btn' : 'btn primary big', 'map');
    m.onclick = gmQuit;
    r2.appendChild(m);
    box.appendChild(r2);
    return box;
  }
  if (g.phase === 'won') {
    box.appendChild(el('div', 'gm-end-k', sp.boss ? 'boss defeated' : sp.legendary ? 'legendary!' : sp.hard ? 'hard level beaten' : g.mech === 'duel' ? 'victory' : 'solved'));
    box.appendChild(el('h2', '', 'Level ' + g.L));
    const st = el('div', 'gm-bigstars');
    for (let i = 0; i < 3; i++) { const s = el('i', i < g.stars ? 'on' : '', '★'); s.style.animationDelay = (0.15 + i * 0.25) + 's'; st.appendChild(s); }
    box.appendChild(st);
    gmConfetti(box);
    if (g.info && g.D && !g.D.training) {
      const gl = el('div', 'gm-end-goals');
      gl.appendChild(el('span', 'ok', '★ win'));
      for (const o of g.info.obj) { const ok = gmObjState(g, o).ok; gl.appendChild(el('span', ok ? 'ok' : 'no', (ok ? '★ ' : '☆ ') + GM_OBJ[o.k](o.n))); }
      box.appendChild(gl);
    }
    if (g.escaped) box.appendChild(el('p', '', 'The goblin got away, but you kept its dropped gold.'));
    const facts = el('div', 'gm-intro-facts');
    const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
    f('+' + g.coins + ' 🪙', 'silver');
    if (g.gold) f('+' + g.gold + ' 🟡', 'gold · flawless!');
    if (g.spins) f('+' + g.spins + ' 🎰', g.streakSpin ? 'streak of ' + C.streak + '!' : g.spins === 1 ? 'spin' : 'spins');
    if (g.D && g.D.best >= 3) f('🔥 ' + g.D.best, 'best combo');
    if (g.crowns) f('+' + g.crowns + ' 👑', 'cards mastered');
    const up = Object.values(g.res).filter(r => r.right && !r.assisted).length;
    const st2 = g.D && g.D.stats, sr = st2 ? (st2.sureR || 0) : 0, sw = st2 ? (st2.sureW || 0) : 0;
    if (sr + sw) f(sr + ' / ' + (sr + sw), 'right when you were sure');
    if (up) f('▲ ' + up, up === 1 ? 'card levelled up' : 'cards levelled up');
    f('🔥 ' + C.streak, 'win streak');
    box.appendChild(facts);
    if (g.packs && g.packs.length) {
      const pr = el('div', 'gm-end-packs');
      for (const t of g.packs) { const b = el('button', 'po-pack mini p-' + t); b.appendChild(el('span', 'po-shine')); b.appendChild(el('span', 'po-logo', 'root')); b.appendChild(el('b', '', PACKS[t].name)); b.appendChild(el('span', 'po-n', 'open now')); b.onclick = () => poOpen(t); pr.appendChild(b); }
      box.appendChild(pr);
    } else {
      const pp = el('div', 'gm-pprog small');
      pp.appendChild(el('span', '', 'next pack'));
      const bar = el('i');
      for (let i = 0; i < 3; i++) bar.appendChild(el('b', i < C.packProg ? 'on' : ''));
      pp.appendChild(bar);
      box.appendChild(pp);
    }
    if (g.missed.length && g.mech === 'duel') {
      const learn = el('div', 'gm-learn');
      learn.appendChild(el('h3', '', '📌 missed in this level'));
      for (const c of g.missed.slice(0, 6)) { const r = el('div', 'lb-take-row'); r.appendChild(cmdEl(c)); r.appendChild(el('span', '', sent(c.desc))); learn.appendChild(r); }
      const fx = el('button', 'btn primary', '🧠 fix them now (+5 🪙 each right)');
      fx.onclick = () => gmStudy(true);
      learn.appendChild(fx);
      box.appendChild(learn);
    }
    if (gmChapter(g.L + 1) > gmChapter(g.L) && g.L + 1 === C.top) box.appendChild(el('div', 'gm-unlock', 'New chapter: ' + gmChapterName(gmChapter(g.L + 1))));
    const row = el('div', 'gm-intro-row');
    if (C.spins) { const spin = el('button', 'btn big gm-spin', '🎰 spin (' + C.spins + ')'); spin.onclick = gmSlot; row.appendChild(spin); }
    const nx = el('button', 'btn primary big', 'next level');
    nx.onclick = gmNextLevel;
    row.appendChild(nx);
    if (typeof gmShopOpen === 'function') { const sb = el('button', 'btn big gm-shop-btn', '🛒 shop · new stock'); sb.onclick = () => { C.shopSeen = C.plays; gmShopOpen(); }; row.appendChild(sb); }
    const map = el('button', 'btn', 'map');
    map.onclick = gmQuit;
    row.appendChild(map);
    box.appendChild(row);
    return box;
  }
  box.appendChild(el('div', 'gm-end-k', g.mech === 'duel' ? 'knocked out' : 'out of moves'));
  box.appendChild(el('h2', '', 'Level ' + g.L + ' failed'));
  box.appendChild(el('p', '', g.mech === 'duel' ? 'The ' + g.D.enemy.name + ' had ' + g.D.enemy.hp + ' health left.' : PZ[g.mech].lostText(g)));
  const cs = gmStudyCards();
  const learn = el('div', 'gm-learn');
  learn.appendChild(el('h3', '', 'what to learn'));
  if (g.mech !== 'duel') learn.appendChild(el('p', 'muted', GM_MECH[g.mech][2]));
  for (const c of cs) { const r = el('div', 'lb-take-row'); r.appendChild(cmdEl(c)); r.appendChild(el('span', '', sent(c.desc))); learn.appendChild(r); }
  const lr = el('div', 'gm-intro-row');
  if (cs.length) {
    const st = el('button', 'btn primary', 'learn them now');
    st.onclick = () => gmStudy(false);
    lr.appendChild(st);
    const decks = [...new Set(cs.map(c => c.deck))];
    const lb = el('button', 'btn', 'open in lean back');
    lb.onclick = () => { GM = null; gmScreen = 'map'; openLean(decks.length === 1 ? decks[0] : 'all', cs.map(c => c.id)); };
    lr.appendChild(lb);
    for (const d of decks) { const sb = el('button', 'btn small', SUBJ_NAME[d] + ' page'); sb.onclick = () => { GM = null; gmScreen = 'map'; showView(d); }; lr.appendChild(sb); }
  }
  learn.appendChild(lr);
  box.appendChild(learn);
  const row = el('div', 'gm-intro-row');
  const cost = 250 + g.continued * 200;
  const cont = el('button', 'btn gm-cont', C.boost.heal > 0 ? '❤️ keep going (heal)' : '🪙 keep going (' + cost + ' coins)');
  cont.onclick = gmContinue;
  cont.disabled = !(C.boost.heal > 0) && C.coins < cost;
  row.appendChild(cont);
  const again = el('button', 'btn', 'try again');
  again.onclick = gmRetry;
  row.appendChild(again);
  const map = el('button', 'btn', 'map');
  map.onclick = gmQuit;
  row.appendChild(map);
  box.appendChild(row);
  return box;
}
function gmStudyEl() {
  const s = GM.study, box = el('div', 'gm-play');
  box.style.setProperty('--hue', gmHue(GM.spec.ch));
  const top = el('div', 'gm-top');
  const x = el('button', 'gm-x', '×');
  x.onclick = gmQuit;
  top.appendChild(x);
  const t = el('div', 'gm-top-t');
  t.appendChild(el('b', '', 'Learn for level ' + GM.L));
  t.appendChild(el('span', '', s.phase === 'done' ? 'ready' : s.phase === 'card' ? 'look: card ' + (s.i + 1) + ' of ' + s.cards.length : 'check ' + (s.i + 1) + ' of ' + s.order.length));
  top.appendChild(t);
  box.appendChild(top);
  const stage = el('section', 'gm-stage');
  if (s.phase === 'done') {
    stage.appendChild(el('h2', '', s.ok + ' of ' + s.order.length + ' right in the check'));
    stage.appendChild(el('p', 'gm-ask', s.won ? 'Fixed. They come back in the next levels: that is when they stick. +' + s.ok * 5 + ' 🪙' : 'They are fresh now. Go and beat it.'));
    const b = el('button', 'btn primary big', s.won ? 'next level' : 'try level ' + GM.L + ' again');
    b.onclick = s.won ? gmNextLevel : gmRetry;
    stage.appendChild(b);
  } else if (s.phase === 'card') {
    const w = gmCardMore(s.cards[s.i]);
    w.classList.add('solo');
    stage.appendChild(w);
    const b = el('button', 'btn primary big', s.i + 1 < s.cards.length ? 'next card' : 'now check me');
    b.onclick = gmStudyNext;
    stage.appendChild(b);
  } else {
    const c = s.order[s.i];
    stage.appendChild(el('div', 'gm-ask', 'Which card does this?'));
    stage.appendChild(el('div', 'gm-task', sent(c.desc)));
    const list = el('div', 'gm-opts');
    s.opts.forEach((o, i) => {
      const cls = ['gm-opt'];
      if (s.phase === 'checked' && o.right) cls.push('right');
      if (s.phase === 'checked' && s.choice === i && !o.right) cls.push('wrong');
      const b = el('button', cls.join(' '));
      b.appendChild(el('span', 'n', String(i + 1)));
      b.appendChild(cmdEl(o.card));
      b.disabled = s.phase === 'checked';
      b.onclick = () => gmStudyChoose(i);
      list.appendChild(b);
    });
    stage.appendChild(list);
    if (s.phase === 'checked') { const b = el('button', 'btn primary', s.i + 1 >= s.cards.length ? 'done' : 'next card'); b.onclick = gmStudyNext; stage.appendChild(b); }
  }
  box.appendChild(stage);
  return box;
}
