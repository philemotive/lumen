// typeahead: packs, the collection, skills and rank of root.
//   packs       bronze, silver, gold, icon. opened like a trading card pack: swipe the top off, the cards
//               come as a stack and you turn them one by one (epic and legendary wait face down, glowing),
//               rarer cards shine in holo, the best card comes last. new cards wait to be trained before they join your deck (that is
//               the learning step), at most six at a time. copies of cards you own make them shine.
//   finishes    base, foil ✦, holo ◈, icon ★: copies unlock them, but only when you know the card well
//               enough (its level). you can only show off with what you know
//   power       rarity + finish + a crown: the damage a card does in a duel when you play it right
//   collection  every card of linux, git and C, the ones you have not found as silhouettes
//   skills      linux, git and C from 1 to 99 (from card levels and copies), rank from your stars
'use strict';

// packs differ in how many cards they hold and how many of them are new (the rest are copies: a free
// repetition and shards). which new cards can come is the section rule, see gmOpenCards
const PACKS = {
  bronze: { name: 'bronze pack', n: 3, price: 600, fresh: 0.3 },
  silver: { name: 'silver pack', n: 4, price: 1500, fresh: 0.4 },
  gold: { name: 'gold pack', n: 5, price: 4000, fresh: 0.5 },
  icon: { name: 'icon pack', n: 5, price: 12000, fresh: 0.8 },
};
const RAR = ['common', 'rare', 'epic', 'legendary'];
const FINISH = [['base', ''], ['foil', '✦'], ['holo', '◈'], ['icon', '★'], ['prism', '✸']];
const FIN_NEED = [[0, 0], [2, 1], [5, 3], [10, 5], [20, 6]];   // copies, card level (box) for each finish
const SUBJ_ICO = { linux: '🐧', nvim: '📝', tmux: '🪟', net: '🌐', git: '🌿', c: '©️' };
// special editions, like the special cards of a football pack: a rare pull, its own look, +1 power
const GM_SKINS = { neon: ['NEON', 'neon edition'], crt: ['CRT', 'terminal edition'], gilded: ['GILDED', 'gilded edition'], galaxy: ['GALAXY', 'galaxy edition'] };
const SKIN_ODDS = { bronze: 0.02, silver: 0.04, gold: 0.08, icon: 0.16 };
// a picture for each unit: the art in the middle of a card
const GM_ART = {
  linux: ['📁', '👀', '🔎', '🧪', '🔐', '⚙️', '🌐', '📦', '✨', '🛠️', '🧭', '🗄️', '📡'],
  nvim: ['🚪', '🦘', '✂️', '🎯', '🧱', '🏃', '📝', '🧩', '🔍', '👁️', '🔁', '📜', '🧙', '🪄', '🗂️', '⚡', '🎛️', '🧠'],
  git: ['🌱', '↩️', '🌿', '☁️', '📜', '✂️', '🛟', '🔬', '⚡'],
  tmux: ['🛋️', '🪟', '🔲', '📜', '⚙️', '🤖'],
  net: ['📶', '📖', '🚪', '🌍', '🔐', '🔬'],
  c: ['👋', '🔢', '➗', '🔁', '🧩', '📚', '🎯', '🏗️', '🧠', '🧰', '📄', '💡'],
};
const gmArt = c => { const a = GM_ART[c.deck] || ['🃏']; return a[c.unit % a.length]; };
const PENDING_MAX = 6;    // trained at a time
const PENDING_CAP = 30;   // new cards that may wait; when full, packs give copies
const GM_RANKS = [[0, 'Iron', '#8b8b8b'], [30, 'Bronze', '#cd7f32'], [80, 'Silver', '#c0c7d0'], [160, 'Gold', '#f5c451'], [280, 'Platinum', '#5eead4'],
  [450, 'Diamond', '#7dd3fc'], [700, 'Master', '#c084fc'], [1000, 'Grandmaster', '#fb7185'], [1500, 'Challenger', '#fde68a']];

let PO = null;          // the pack being opened
let gmClubTab = 'mine', gmClubQ = '';

/* ------------------------------------------------------------------ power and finishes */
function gmPower(c) {
  const C = gmState();
  if (typeof gmSealed === 'function' && gmSealed(c)) return 1;   // a sealed card hits weak until you open it
  return { common: 1, rare: 2, epic: 2, legendary: 3 }[gmRarity(c)] + (gmBox(c) >= 4 ? 1 : 0);
}
// a finish goes up when there are enough copies and you know the card well enough
function gmFinishUp(id) {
  const C = gmState(), c = gmCard(id);
  if (!c || (typeof gmSealed === 'function' && gmSealed(c))) return 0;
  let f = C.finish[id] || 0, up = 0;
  while (f < 4 && (C.copies[id] || 0) >= FIN_NEED[f + 1][0] && gmBox(c) >= FIN_NEED[f + 1][1]) { f++; up = f; }
  if (up) C.finish[id] = f;
  return up;
}
function gmFinishNext(c) {
  const C = gmState(), f = C.finish[c.id] || 0;
  if (f >= 4) return null;
  const [cp, bx] = FIN_NEED[f + 1];
  return { name: FINISH[f + 1][0], sym: FINISH[f + 1][1], copies: C.copies[c.id] || 0, need: cp, lv: bx + 1, lvOk: gmBox(c) >= bx };
}

/* ------------------------------------------------------------------ what is in a pack */
// the next cards of the path, one per subject in turn
// how heavy a command looks: its flags (each letter of -tlnp counts), pipes and chains, extra words
function gmCx(c) {
  if (!c.raw) return Math.max(0, vimTokens(c.keys).length - 2);
  const w = String(c.keys).match(/"[^"]*"|'[^']*'|\S+/g) || [];
  let n = 0, prog = w[0];
  for (const t of w) {
    if (/^(\||&&|\|\||;)$/.test(t)) { n += 2; continue; }
    const tab = typeof FLAGS === 'object' ? FLAGS[prog] || {} : {};
    if (/^--\w/.test(t) || tab[t] || /^-[a-z]{4,}$/.test(t)) n++;   // --all, -name, -delete: one flag
    else if (/^-[a-zA-Z]+$/.test(t)) n += t.length - 1;               // -tlnp: four
  }
  return n + Math.max(0, w.length - 4) * 0.5;
}
// the furthest unit of a subject you have cards of
const gmMaxUnit = deck => { const C = gmState(); let m = -1; for (const id of C.intro.concat(C.pending)) { const c = gmCard(id); if (c && c.deck === deck) m = Math.max(m, c.unit); } return m; };
// the cards of a subject in the order they are taught (unit by unit)
const GM_NOT_A_QUESTION = new Set(['}', '};', '} else {', 'do {', '#endif', '// todo: check input', '/* clamp to range */', '#define UTIL_H', 'int x, y;', 'a = NULL;']);
const gmPath = deck => DECKS[deck].units.flatMap(u => u.cards).filter(x => !x.own && !GM_NOT_A_QUESTION.has(x.keys));
// which new cards can be unlocked now, per subject: the sections basic, solid, advanced, pro come in
// order. new cards only from the first section you do not have complete, and the next section opens
// only when every card before it sits: trained, its seal broken, and card level 3 (right in two
// different levels without help). in path order (unit by unit)
const gmSecOf = c => RAR.indexOf(gmRarity(c));
// box 1 = card level 2: with FSRS that is a memory that holds a day or more (it survived a night).
// (box 2 would be 5+ days: the gate then stayed shut for days and no new card came)
const GM_FIX_LV = 1;
// settled: learned (not in the learning steps), seal open, Lv 2, and a card learned the new way also right once after a night
const gmCardFix = c => { const C = gmState(), m = C.mem && C.mem[c.id]; return C.intro.includes(c.id) && !C.pending.includes(c.id) && !(typeof gmSealed === 'function' && gmSealed(c)) && gmBox(c) >= GM_FIX_LV && !(m && m.lrn) && !(m && m.sp != null && m.sp < 1 && m.s < 3); };
// the section a subject is in, and how many cards before it still have to sit
function gmSecState(deck) {
  const C = gmState(), have = new Set(C.intro.concat(C.pending)), path = gmPath(deck);
  const miss = path.filter(x => !have.has(x.id));
  if (!miss.length) return { done: true };
  // Skipped cards cannot be reviewed, so they cannot be prerequisites either.
  const sec = Math.min(...miss.map(gmSecOf)), before = path.filter(x => gmSecOf(x) < sec), todo = before.filter(x => !C.noask?.[x.id] && !gmCardFix(x));
  return { sec, before: before.length, todo, open: !todo.length };
}
function gmOpenCards(deck) {
  const st = gmSecState(deck), C = gmState(), have = new Set(C.intro.concat(C.pending));
  if (st.done || !st.open) return [];
  return gmPath(deck).filter(x => gmSecOf(x) === st.sec && !have.has(x.id) && gmLadderOk(x));
}
/* ------------------------------------------------------------------ the ladder: base first, then one variant at a time */
// a command is learned from the ground up: dig first, then dig +short, then dig MX ... each variant opens only
// when the one before it holds (GM_LADDER_LV: right after five days and more). a combination (ps aux | grep nginx)
// waits for the base of every command in it. in linux and network a new command of a topic waits until the base
// of the command before it in that topic sits: dig, then host, then nslookup, not four DNS tools at once.
// in git and tmux the words come freely (git log, tmux new) and their flags climb (git log --oneline, then -n 5,
// then --stat ...; tmux new -s, then -d, then -A); the keys (<C-b>c) run free. in nvim only the : commands climb
// (:s, then :%s, then :%s with flags), in C the compiler lines (gcc, then gcc with sanitizers)
const GM_LADDER = { linux: 'topic', net: 'topic', nvim: 'family', c: 'family', git: 'family', tmux: 'family' };
// a word after the subcommand that is a step of its own: git stash pop, git bisect good, git remote add
const GM_SUBSUB = new Set(['pop', 'list', 'apply', 'push', 'drop', 'start', 'bad', 'good', 'reset', 'add', 'update', 'remove']);
const GM_LADDER_LV = 2;
const GM_WRAP = new Set(['sudo', 'time', 'watch', 'nohup', 'xargs', 'exec']);
// the commands a card uses; the first one is its family
function gmCmds(c) {
  const k = String(c.keys || '').trim();
  if (c.deck === 'nvim') { const m = k.match(/^:%?([A-Za-z]+)/); return m ? [':' + m[1]] : []; }
  if (c.deck === 'c') { const m = k.match(/^(gcc|gdb)\b/); return m ? [m[1]] : []; }
  if (c.deck === 'git' || c.deck === 'tmux') {
    const m = k.match(/^(git|tmux)\s+([a-z][\w-]*)(?:\s+([a-z]+))?/);
    if (m) return [m[1] + ' ' + m[2] + (m[3] && GM_SUBSUB.has(m[3]) ? ' ' + m[3] : '')];
    return [];   // config lines (set -g mouse, set -g prefix) are different settings, not deeper flags
  }
  if (k.startsWith('<')) return [];
  const out = [];
  let fresh = true;
  for (const t of k.match(/'[^']*'|"[^"]*"|\S+/g) || []) {
    if (/^(\||&&|\|\||;|&)$/.test(t)) { fresh = true; continue; }
    if (!fresh) continue;
    if (GM_WRAP.has(t) || /^[A-Z_]+=/.test(t) || /^-/.test(t) || /^\d+$/.test(t)) continue;
    if (/^[A-Za-z!][\w.!-]*$/.test(t)) out.push(t);
    fresh = false;
  }
  return [...new Set(out)];
}
// per subject, once: for every card the cards that have to hold before it opens
const gmLadderIx = {};
function gmLadder(deck) {
  if (gmLadderIx[deck]) return gmLadderIx[deck];
  const mode = GM_LADDER[deck], ix = new Map(), first = {}, last = {}, topic = {};
  for (const c of mode ? gmPath(deck) : []) {
    const cmds = gmCmds(c), fam = cmds[0], need = { lv: [], fix: [] };
    if (fam) {
      if (last[fam]) need.lv.push(last[fam]);
      if (first[fam] && first[fam] !== last[fam]) need.lv.push(first[fam]);   // and always the base itself
      for (const k of cmds.slice(1)) if (first[k]) need.fix.push(first[k]);
      if (!first[fam] && mode === 'topic' && topic[c.unit]) need.fix.push(first[topic[c.unit]]);
      if (!first[fam]) { first[fam] = c; if (mode === 'topic') topic[c.unit] = fam; }
      last[fam] = c;
    }
    if (need.lv.length || need.fix.length) ix.set(c.id, need);
  }
  return (gmLadderIx[deck] = ix);
}
// held: how a card counts as known. by default the level system (settled, and Lv for the variant before)
function gmLadderOk(c, held) {
  const need = gmLadder(c.deck).get(c.id);
  if (!need) return true;
  const C = gmState(), skip = x => C.noask && C.noask[x.id];
  held = held || ((x, lv) => gmCardFix(x) && gmBox(x) >= lv);
  return need.lv.every(x => skip(x) || held(x, GM_LADDER_LV)) && need.fix.every(x => skip(x) || held(x, GM_FIX_LV));
}
// once: cards you own but are not ready for go back into the packs (network only), keeping what you knew.
// a card you already know (settled) stays; so does the base of every command
function gmLadderTrim(C) {
  C.ladderFix = { at: Date.now(), ids: [] };   // first: gmCardFix reads the state, which would run this again
  const out = [];
  for (const d of ['net']) for (const c of gmPath(d)) {
    if (!C.intro.includes(c.id) && !C.pending.includes(c.id)) continue;
    if (gmCardFix(c) || gmLadderOk(c)) continue;
    out.push(c.id);
  }
  C.ladderFix.ids = out;
  if (!out.length) return;
  const gone = new Set(out);
  C.vault = C.vault || {};
  for (const id of out) { if (C.cards[id]) C.vault[id] = C.cards[id]; delete C.cards[id]; if (C.introAt) delete C.introAt[id]; if (C.seal) delete C.seal[id]; }
  C.intro = C.intro.filter(id => !gone.has(id));
  C.pending = C.pending.filter(id => !gone.has(id));
  for (const L in C.learned) C.learned[L] = C.learned[L].filter(id => !gone.has(id));
  if (typeof toast === 'function') setTimeout(() => toast(out.length + ' network cards went back: they come again one by one, once the basics sit'), 1500);
}

// once, for saves from before the rule: a card of a section whose section before is not complete is
// taken back (it comes again in order). what was taken back is kept in C.tierFix
function gmTierFix(C) {
  const have = new Set(C.intro.concat(C.pending)), out = [];
  for (const d of GM_DECKS) {
    const path = gmPath(d), miss = path.filter(x => !have.has(x.id));
    if (!miss.length) continue;
    const sec = Math.min(...miss.map(gmSecOf));
    for (const x of path) if (have.has(x.id) && gmSecOf(x) > sec) out.push(x.id);
  }
  C.tierFix = { at: Date.now(), removed: out.map(id => [id, C.cards[id] || null]) };
  if (!out.length) return;
  const gone = new Set(out);
  C.intro = C.intro.filter(id => !gone.has(id));
  C.pending = C.pending.filter(id => !gone.has(id));
  for (const id of out) { delete C.cards[id]; if (C.introAt) delete C.introAt[id]; if (C.seal) delete C.seal[id]; }
  for (const L in C.learned) C.learned[L] = C.learned[L].filter(id => !gone.has(id));
  if (typeof toast === 'function') setTimeout(() => toast(out.length + ' cards from later sections went back: they come again in order'), 1500);
}
// how fast each subject grows: 1 is the normal pace, network (new to you) at half pace.
// a subject not listed here grows at the normal pace
const GM_SUBJ_PACE = { net: 0.5 };
const gmPace = d => GM_SUBJ_PACE[d] ?? 1;
// a subject picked by pace: a subject at half pace comes half as often
function gmPickPaced(decks) {
  const sum = decks.reduce((a, d) => a + gmPace(d), 0);
  let r = Math.random() * sum;
  for (const d of decks) { r -= gmPace(d); if (r <= 0) return d; }
  return decks[decks.length - 1];
}
function gmNextNew(k) {
  // every subject at the same pace: the next new card comes from the subject that got the fewest new cards
  // in the last two weeks, measured against its pace (GM_SUBJ_PACE). no catching up for a subject you own
  // few cards of: a new subject grows as fast as the others, not faster
  const C = gmState(), out = [], cnt = typeof gmNewByDeck === 'function' ? gmNewByDeck(14) : {};
  for (const d of GM_DECKS) cnt[d] = cnt[d] || 0;
  // never a whole pack of one subject: a subject you are behind in (a new one, like network) catches
  // up over several packs, 2 or 3 new cards of it at a time (3 only in big packs), so a training is never 8 of the same
  const per = {}, cap = Math.min(3, Math.max(2, Math.floor(k / 3)));
  for (let g = 0; out.length < k && g < 40; g++) {
    let open = GM_DECKS.filter(d => gmOpenCards(d).some(x => !out.includes(x)));
    if (open.some(d => (per[d] || 0) < cap)) open = open.filter(d => (per[d] || 0) < cap);
    if (!open.length) break;
    const deck = open.sort((a, b) => cnt[a] / gmPace(a) - cnt[b] / gmPace(b) || GM_DECKS.indexOf(a) - GM_DECKS.indexOf(b))[0];
    const c = gmOpenCards(deck).find(x => !out.includes(x));
    out.push(c);
    cnt[deck]++;
    per[deck] = (per[deck] || 0) + 1;
  }
  return out;
}
function packRoll(type) {
  // a pack: new cards only from the next step of each subject (gmOpenCards), the rest copies of cards
  // you have (a free repetition, and shards). new ones come sealed and are trained first
  const P = PACKS[type], C = gmState(), out = [], used = new Set();
  if (typeof gmTrophy === 'function') setTimeout(() => gmTrophy('packs'), 4000);
  const have = new Set(C.intro.concat(C.pending)), room = () => C.pending.length < PENDING_CAP && gmNewRoom() > 0;
  const mine = gmPool().filter(c => have.has(c.id) && !C.pending.includes(c.id));
  for (let i = 0; i < P.n; i++) {
    const fresh = GM_DECKS.flatMap(d => gmOpenCards(d)).filter(c => !used.has(c.id));
    const cop = mine.filter(c => !used.has(c.id));
    let c = null, isNew = false;
    if (fresh.length && room() && (i === 0 || Math.random() < P.fresh || !cop.length)) {
      // every subject alike, then inside the section every missing card the same chance
      const decks = [...new Set(fresh.map(x => x.deck))], d = gmPickPaced(decks);
      c = pick(fresh.filter(x => x.deck === d));
      isNew = true;
    } else if (cop.length) c = cop[gmPickW(cop, gmCardWeight)];
    else c = pick(mine.length ? mine : C.pending.map(gmCard).filter(Boolean));
    if (!c) continue;
    used.add(c.id);
    out.push({ c, isNew });
    if (isNew) { if (!C.pending.includes(c.id)) C.pending.push(c.id); }
  }
  for (const x of out) if (!x.isNew) {
    x.copyBefore = C.copies[x.c.id] || 0; C.copies[x.c.id] = x.copyBefore + 1;
    if (typeof gmAddShards === 'function') { x.shards = 8; gmAddShards(x.shards); }
    x.finUp = gmFinishUp(x.c.id);
    if (x.finUp) setTimeout(() => { toast(FINISH[x.finUp][1] + ' ' + x.c.keys + ' is ' + FINISH[x.finUp][0] + ' now'); sfx('star'); }, 2500);
  }
  // the new cards last
  out.sort((a, b) => (a.isNew ? 1 : 0) - (b.isNew ? 1 : 0));
  return out;
}

/* ------------------------------------------------------------------ opening a pack */
// The trainer and Undertone share inventory, drops, quest credit and gift tracking.
function gmUnpack(type) {
  const C = gmState();
  if (!(C.packs[type] > 0)) { toast('no ' + PACKS[type].name + ' left'); return; }
  const items = packRoll(type);
  if (!items.length) { toast('Pack kept. Train a card first.'); return; }
  C.packs[type]--;
  const i = (C.gifts || []).findIndex(g => g.t === type);
  if (i >= 0) C.gifts.splice(i, 1);
  if (typeof gmQuest === 'function') gmQuest('pack', 1);
  gmSave();
  return items;
}
// o.cards: given cards (a chapter pack of a level), o.onDone: what comes after, o.title
function poOpen(type, o) {
  o = o || {};
  const items = o.cards || gmUnpack(type);
  if (!items) return;
  if (!items.length) { toast('Pack kept. Train a card first.'); return; }
  if (o.cards) gmSave();
  PO = { type, items, step: 'pack', w: 0, onDone: o.onDone || null, title: o.title || PACKS[type].name, given: !!o.cards, hue: o.hue };
  PO.best = 0;
  poRender();
}
// like a trading card pack: tear the top off (drag across it, or tap), the cards come out as a stack,
// and they turn by themselves; a tap brings the next one. the best card is always the last
SFX.tear = () => noise(0.25, 0.07, 2600);
SFX.flip = () => { noise(0.09, 0.06, 3200); tone(500, 900, 0.08, 'triangle', 0.03); };
SFX.shine = () => [784, 988, 1319].forEach((f, i) => tone(f, 0, 0.3, 'sine', 0.04, i * 0.06));
function poTear() {
  if (!PO || PO.step !== 'pack') return;
  PO.step = 'tear';
  sfx('tear');
  poRender();
  setTimeout(() => { if (!PO || PO.step !== 'tear') return; PO.step = 'walk'; PO.i = 0; PO.flip = false; sfx(PO.best >= 2 ? 'level' : 'pop'); poRender(); poAutoFlip(); }, 900);
}
const poRare = x => RAR.indexOf(gmRarity(x.c)) >= 2;
// every card turns by itself after a moment (an epic or legendary one a little later, with a soft glow)
function poAutoFlip() {
  clearTimeout(PO && PO.wt);
  if (!PO || PO.step !== 'walk' || PO.flip) return;
  const x = PO.items[PO.i], i = PO.i;
  PO.wt = setTimeout(() => { if (PO && PO.step === 'walk' && PO.i === i && !PO.flip) poFlip(); }, poRare(x) ? 700 : 380);
}
function poFlip() {
  if (!PO || PO.flip) return;
  clearTimeout(PO.wt);
  const x = PO.items[PO.i];
  PO.flip = true;
  sfx('flip');
  const ri = RAR.indexOf(gmRarity(x.c));
  if (ri >= 3) setTimeout(() => sfx('win'), 260); else if (ri >= 2) setTimeout(() => sfx('shine'), 260); else if (x.isNew) setTimeout(() => sfx('star', ri), 220);
  poRender();
}
function poNextCard() {
  if (!PO || PO.step !== 'walk') return;
  clearTimeout(PO.wt);
  const ov = document.querySelector('.po .po-top-card');
  if (ov) ov.classList.add('out');
  const i = PO.i;
  PO.flip = false;
  PO.i++;
  if (PO.i >= PO.items.length) { PO.step = 'reveal'; poRender(); return; }
  setTimeout(() => { if (PO && PO.step === 'walk' && PO.i === i + 1) { poRender(); poAutoFlip(); } }, ov ? 230 : 0);
  if (!ov) { poRender(); poAutoFlip(); }
}
function poTap() {
  if (!PO) return;
  if (PO.step === 'pack') poTear();
  else if (PO.step === 'walk') { if (!PO.flip) poFlip(); else poNextCard(); }
}
function poClose(next) {
  const done = PO && PO.onDone;
  clearTimeout(PO && PO.wt);
  PO = null;
  const ov = document.querySelector('.po');
  if (ov) ov.remove();
  if (next === 'train') gmTrainPending();
  else if (done) done();
  else renderLevels();
}
function poRender() {
  const old = document.querySelector('.po');
  if (old) old.remove();
  if (!PO) return;
  const best = PO.items[PO.items.length - 1], br = RAR[PO.best];
  const ov = el('div', 'po st-' + PO.step + ' b-' + br + ' p-' + PO.type);
  if (PO.hue != null) ov.style.setProperty('--hue', PO.hue);
  if (PO.step === 'pack' || PO.step === 'tear') {
    const pk = el('button', 'po-pack big');
    const strip = el('span', 'po-strip');
    strip.appendChild(el('i', 'po-cut'));
    pk.appendChild(strip);
    pk.appendChild(el('span', 'po-shine'));
    pk.appendChild(el('span', 'po-logo', 'root'));
    pk.appendChild(el('b', '', PO.title));
    pk.appendChild(el('span', 'po-n', PO.items.length + ' cards'));
    pk.onclick = poTap;
    // drag across the top to tear it open (a tap does it too)
    let x0 = null;
    pk.onpointerdown = e => { x0 = e.clientX; };
    pk.onpointermove = e => { if (x0 != null && Math.abs(e.clientX - x0) > 70) { x0 = null; poTear(); } };
    pk.onpointerleave = () => { x0 = null; };
    ov.appendChild(pk);
    if (PO.step === 'pack') ov.appendChild(el('div', 'po-tip', 'tap to open'));
  } else if (PO.step === 'walk') {
    const x = PO.items[PO.i], ri = RAR.indexOf(gmRarity(x.c)), left = PO.items.length - PO.i - 1;
    ov.classList.add('r-' + RAR[ri]);
    const st = el('div', 'po-walk2');
    st.onclick = poTap;
    st.appendChild(el('div', 'po-count', 'card ' + (PO.i + 1) + ' of ' + PO.items.length));
    const pile = el('div', 'po-pile');
    for (let k = Math.min(left, 4); k >= 1; k--) { const b = el('div', 'po-under'); b.style.setProperty('--k', k); pile.appendChild(b); }
    const top = el('div', 'po-top-card' + (PO.flip ? ' on' : '') + (!PO.flip && ri >= 2 ? ' wait r-' + RAR[ri] : ''));
    const inner = el('div', 'po-flipper');
    const back = el('div', 'po-cback');
    back.appendChild(el('span', 'po-logo', 'root'));
    inner.appendChild(back);
    const front = el('div', 'po-front');
    const face = gmCardFace(x.c, { tag: 'div', ability: x.isNew, cls: 'po-hero2' });
    front.appendChild(face);
    inner.appendChild(front);
    top.appendChild(inner);
    pile.appendChild(top);
    st.appendChild(pile);
    const info = el('div', 'po-info');
    if (PO.flip) {
      info.appendChild(el('span', 'po-rar', SUBJ_ICO[x.c.deck] + ' ' + SUBJ_NAME[x.c.deck] + ' · ' + GM_TIER[gmRarity(x.c)]));
      if (x.isNew) info.appendChild(el('span', 'po-badge new', 'new!'));
      else info.appendChild(el('span', 'po-badge', 'copy · +' + (x.shards || 0) + ' ✨'));
      st.appendChild(info);
      st.appendChild(el('div', 'po-tip2', left ? 'tap for the next card' : 'tap to see the whole pack'));
    } else {
      st.appendChild(info);
      st.appendChild(el('div', 'po-tip2', ' '));
    }
    ov.appendChild(st);
    const skip = el('button', 'po-skip', 'skip ›');
    skip.onclick = e => { e.stopPropagation(); clearTimeout(PO.wt); PO.step = 'reveal'; poRender(); };
    ov.appendChild(skip);
  } else {
    const box = el('div', 'po-all');
    box.appendChild(el('div', 'po-head', PO.title));
    const row = el('div', 'po-row');
    PO.items.forEach((x, i) => {
      const w = el('div', 'po-item');
      w.style.animationDelay = i * 0.12 + 's';
      w.title = 'tap for the card page';
      w.onclick = e => { if (e.target.closest('button')) return; gmCardPage(x.c); };
      const card = gmCardFace(x.c, { tag: 'div', ability: x.isNew });
      w.appendChild(card);
      if (x.isNew) w.appendChild(el('span', 'po-badge new', 'new'));
      else w.appendChild(el('span', 'po-badge', 'copy · +' + (x.shards || 0) + ' ✨'));
      if (x.isNew && PO.given) {
        const more = el('div', 'pk-more');
        for (const [k, t] of blocksOf(x.c).slice(0, 3)) { const s = el('span'); s.appendChild(el('code', '', k)); s.appendChild(document.createTextNode(' ' + t)); more.appendChild(s); }
        if (outOf(x.c)) more.appendChild(el('pre', '', outOf(x.c).split('\n').slice(0, 3).join('\n')));
        w.appendChild(more);
      }
      row.appendChild(w);
    });
    box.appendChild(row);
    box.appendChild(el('div', 'po-tap-tip', 'tap a card to see how it works and how to try it'));
    const C = gmState(), btns = el('div', 'gm-intro-row');
    const nNew = PO.items.filter(x => x.isNew).length;
    if (PO.given) { const b = el('button', 'btn primary big', 'to the training duel'); b.onclick = () => poClose(PO.onDone ? undefined : (gmState().pending.length ? 'train' : undefined)); btns.appendChild(b); }
    else {
      if (nNew) { const b = el('button', 'btn primary big', 'train the new cards (' + C.pending.length + ')'); b.onclick = () => poClose('train'); btns.appendChild(b); }
      if (C.packs[PO.type] > 0) { const t = PO.type, b = el('button', 'btn big', 'open another (' + C.packs[t] + ')'); b.onclick = () => { poClose('none'); poOpen(t); }; btns.appendChild(b); }
      const d = el('button', 'btn', 'done'); d.onclick = () => poClose(); btns.appendChild(d);
    }
    box.appendChild(btns);
    ov.appendChild(box);
  }
  ov.addEventListener('click', e => { if (e.target === ov && (PO.step === 'pack' || PO.step === 'walk')) poTap(); });
  document.body.appendChild(ov);
}

/* ------------------------------------------------------------------ the shelf: your packs and the shop */
function gmShelf() {
  const C = gmState();
  const old = document.querySelector('.gm-shelf-ov');
  if (old) old.remove();
  const ov = el('div', 'gm-ov gm-shelf-ov'), card = el('div', 'gm-shelf');
  card.appendChild(el('h2', '', 'packs'));
  const prog = el('div', 'gm-pprog');
  prog.appendChild(el('span', '', 'next bronze pack'));
  const bar = el('i');
  for (let i = 0; i < 3; i++) bar.appendChild(el('b', i < C.packProg ? 'on' : ''));
  prog.appendChild(bar);
  prog.appendChild(el('small', '', 'Classic or quick win +1, three stars +2, quest claim +1.'));
  card.appendChild(prog);
  card.appendChild(el('p', 'muted small', relayPackStatus()));
  if (C.pending.length) {
    const p = el('div', 'gm-pend');
    p.appendChild(el('span', '', '🃏 ' + C.pending.length + ' new ' + (C.pending.length === 1 ? 'card waits' : 'cards wait') + ' to be trained. Until then they are not in your deck' + (C.pending.length >= PENDING_CAP ? ', and packs give only copies until you train them.' : '.')));
    const b = el('button', 'btn primary', 'train now');
    b.onclick = () => { ov.remove(); gmTrainPending(); };
    p.appendChild(b);
    card.appendChild(p);
  }
  const grid = el('div', 'gm-packs');
  for (const [k, P] of Object.entries(PACKS)) {
    const it = el('div', 'gm-pk p-' + k);
    const art = el('button', 'po-pack mini');
    art.appendChild(el('span', 'po-shine'));
    art.appendChild(el('span', 'po-logo', 'root'));
    art.appendChild(el('b', '', P.name));
    art.appendChild(el('span', 'po-n', P.n + ' cards'));
    art.disabled = !(C.packs[k] > 0);
    art.onclick = () => { ov.remove(); poOpen(k); };
    it.appendChild(art);
    it.appendChild(el('div', 'gm-pk-own', '×' + (C.packs[k] || 0)));
    it.appendChild(el('div', 'gm-pk-odds', P.n + ' cards · ' + Math.round(P.fresh * 100) + '% new after the first, while space lasts'));
    const buy = el('button', 'btn small', 'buy · ' + P.price + ' 🪙');
    buy.disabled = C.coins < P.price;
    buy.onclick = () => { if (C.coins < P.price) return; C.coins -= P.price; C.packs[k] = (C.packs[k] || 0) + 1; gmSave(); sfx('coin'); gmShelf(); };
    it.appendChild(buy);
    grid.appendChild(it);
  }
  card.appendChild(grid);
  const x = el('button', 'btn', 'close');
  x.onclick = () => { ov.remove(); renderLevels(); };
  card.appendChild(x);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) x.click(); };
  document.body.appendChild(ov);
}
// the new cards from packs: a training duel brings them into your deck
function gmTrainPending(read) {
  const block = gmDayBlock();
  if (block) { toast(gmDayWhy(block)); renderLevels(); return; }
  const C = gmState(), ids = C.pending.slice(0, Math.min(PENDING_MAX, gmDayStartLeft())), cs = ids.map(gmCard).filter(Boolean);
  if (!cs.length) { renderLevels(); return; }
  if (read !== true) { gmIntroCards(cs, () => gmTrainPending(true)); return; }
  gmDayNoteNew(cs);
  C.pending = C.pending.filter(id => !ids.includes(id));
  for (const c of cs) { if (!C.intro.includes(c.id)) { C.intro.push(c.id); C.cards[c.id] = gmFromVault(c.id) || [0, C.plays + 1, 0, 0]; } if (C.introAt[c.id] == null) C.introAt[c.id] = C.top; }
  if (typeof gmSealNew === 'function') gmSealNew(cs.map(c => c.id));
  gmSave();
  const spec = Object.assign({}, gmSpec(Math.max(1, C.top)), { kind: 'duel', boss: false, elite: false, hard: false, legendary: false });
  GM = { L: spec.L, spec, kind: 'duel', mech: 'duel', phase: 'play', res: {}, missed: [], crowns: 0, shield: false, continued: 0, free: true, flow: 0, freeHint: 0 };
  const old = gmDueFirst(6).filter(c => !cs.includes(c)).slice(0, 2);
  const queue = gmSpaced(shuffle(cs.slice()).concat(shuffle(cs.concat(old))), 3);
  GM.D = duelMake(spec, { cards: cs.concat(old), name: 'Training Dummy', ico: '🎯', hp: queue.length, atk: 1, training: true });
  GM.D.queue = queue;
  GM.D.intent = null;
  GM.D.hand = [];
  duelNext(GM.D, spec);
  gmScreen = 'play';
  if (view !== 'levels') showView('levels');
  grooveStart(null, false, null, true);
  grooveSet(1);
  renderLevels();
}

/* ------------------------------------------------------------------ skills (1-99) and rank */
function gmSkill(deck) {
  const C = gmState(), cs = DECKS[deck].cards.filter(c => !c.own);
  const max = cs.length * (25 + 36 * 25) + cs.length * 50;
  let xp = 0;
  for (const c of cs) if (C.intro.includes(c.id)) { const b = gmBox(c); xp += 25 + b * b * 25 + Math.min(10, C.copies[c.id] || 0) * 5; }
  return Math.max(1, Math.min(99, Math.floor(1 + 98 * Math.pow(xp / max, 0.55))));
}
function gmRank() {
  const st = Object.values(gmState().stars).reduce((s, v) => s + v, 0);
  let r = GM_RANKS[0], next = null;
  for (let i = 0; i < GM_RANKS.length; i++) if (st >= GM_RANKS[i][0]) { r = GM_RANKS[i]; next = GM_RANKS[i + 1] || null; }
  return { name: r[1], col: r[2], stars: st, next };
}
// a skill that went up since the last look: a moment on screen
function gmSkillCheck() {
  const C = gmState();
  for (const d of GM_DECKS) {
    const lv = gmSkill(d);
    if (C.skill[d] && lv > C.skill[d]) { toast(SUBJ_ICO[d] + ' ' + SUBJ_NAME[d] + ' level ' + lv + '!'); sfx('level'); }
    C.skill[d] = lv;
  }
}

/* ------------------------------------------------------------------ the collection */
function gmClubEl() {
  const C = gmState(), box = el('div', 'gm-club');
  const top = el('div', 'gm-top');
  const x = el('button', 'gm-x', '×');
  x.onclick = () => { gmScreen = 'map'; renderLevels(); };
  top.appendChild(x);
  const t = el('div', 'gm-top-t');
  t.appendChild(el('b', '', 'collection'));
  const own = C.intro.length;
  t.appendChild(el('span', '', own + ' of ' + gmPool().length + ' cards · ' + Object.values(C.finish).filter(f => f > 0).length + ' with a finish · ' + gmCrowned() + ' crowned'));
  top.appendChild(t);
  const tabs = el('div', 'seg-ctl gm-club-tabs');
  { const b = el('button', gmClubTab === 'mine' ? 'on' : '', '🗂 all mine · ' + own); b.title = 'every card you have, all subjects'; b.onclick = () => { gmClubTab = 'mine'; renderLevels(); }; tabs.appendChild(b); }
  for (const d of GM_DECKS) {
    const n = DECKS[d].cards.filter(c => !c.own), o = n.filter(c => C.intro.includes(c.id)).length;
    const b = el('button', gmClubTab === d ? 'on' : '', SUBJ_ICO[d] + ' ' + SUBJ_NAME[d] + ' ' + o + '/' + n.length + ' · lv ' + gmSkill(d));
    b.onclick = () => { gmClubTab = d; renderLevels(); };
    tabs.appendChild(b);
  }
  top.appendChild(tabs);
  box.appendChild(top);
  box.appendChild(el('p', 'gm-club-tip', 'Tap a card for its page: how it works, how to try it in your terminal, where it is used. Cards you have not found show only their subject and section.'));
  // no need to open 100 cards one by one: they stop being "new" (it changes nothing about how they are asked)
  { const unseen = C.intro.filter(id => !C.viewed[id]);
    if (unseen.length) { const b = el('button', 'btn small gm-know-all', '✓ I know them all (' + unseen.length + ' new)'); b.title = 'mark every card of your deck as looked at: the new tags go away. how and when cards are asked stays the same'; b.onclick = () => { for (const id of unseen) C.viewed[id] = 1; gmSave(); toast('✓ ' + unseen.length + ' cards marked as looked at'); renderLevels(); }; box.appendChild(b); } }
  // cards waiting for their training: always on top, with one button
  if (C.pending.length) {
    const pb = el('div', 'gm-club-pend');
    pb.appendChild(el('b', '', '🃏 ' + C.pending.length + ' new card' + (C.pending.length > 1 ? 's' : '') + ' waiting for training'));
    pb.appendChild(el('span', '', 'read each one, then a short training duel: after that they come in your runs'));
    const go = el('button', 'btn primary', 'train them now ⏎'); go.onclick = () => gmTrainPending(); pb.appendChild(go);
    box.appendChild(pb);
  }
  // show what every card does, also the ones you know (the text fades on known cards otherwise)
  const textOn = lsGet('root.clubText', '0') === '1';
  { const row = el('div', 'gm-club-tools');
    const tg = el('button', 'btn small' + (textOn ? ' on' : ''), textOn ? '📖 texts: shown' : '📖 show texts'); tg.title = 'show what each card does, also on cards you know'; tg.onclick = () => { lsSet('root.clubText', textOn ? '0' : '1'); renderLevels(); }; row.appendChild(tg);
    if (gmClubTab === 'mine') { const q = el('input', 'gm-club-q'); q.placeholder = '🔍 find a card: command or what it does'; q.value = gmClubQ; q.oninput = () => { gmClubQ = q.value; gmClubFill(box, textOn); }; q.onkeydown = e => e.stopPropagation(); row.appendChild(q); }
    box.appendChild(row); }
  if (gmClubTab === 'mine') { const area = el('div', 'gm-club-mine'); box.appendChild(area); gmClubFill(box, textOn); return box; }
  // where this subject stands: the section you are in, and what the next one needs
  const st = gmSecState(gmClubTab), bar = el('div', 'gm-sec-bar');
  if (st.done) bar.appendChild(el('span', '', '✅ you have every ' + SUBJ_NAME[gmClubTab] + ' card'));
  else if (st.open) bar.appendChild(el('span', '', '🔓 new cards now come from ' + GM_TIER[RAR[st.sec]] + (st.sec ? ' (every ' + GM_TIER[RAR[st.sec - 1]] + ' card sits)' : '')));
  else {
    bar.appendChild(el('span', '', '🔒 ' + GM_TIER[RAR[st.sec]] + ' opens when every ' + GM_TIER[RAR[st.sec - 1]] + ' card sits: learned and Lv 2 · ' + (st.before - st.todo.length) + '/' + st.before));
    const m = el('i'), f = el('b');
    f.style.width = ((st.before - st.todo.length) / Math.max(1, st.before)) * 100 + '%';
    m.appendChild(f);
    bar.appendChild(m);
    bar.appendChild(el('small', '', 'still to go: ' + st.todo.slice(0, 8).map(c => c.keys + ' (Lv ' + (gmBox(c) + 1) + (C.pending.includes(c.id) ? ', train me' : typeof gmSealed === 'function' && gmSealed(c) ? ', sealed' : '') + ')').join(' · ') + (st.todo.length > 8 ? ' …' : '')));
  }
  box.appendChild(bar);
  const deck = DECKS[gmClubTab];
  deck.units.forEach((u, ui) => {
    const cs = u.cards.filter(c => !c.own);
    if (!cs.length) return;
    const sec = el('div', 'gm-club-u');
    const have = cs.filter(c => C.intro.includes(c.id) || C.pending.includes(c.id)).length, own = cs.filter(c => C.intro.includes(c.id)).length;
    const h = el('h3', have ? '' : 'locked', (have ? GM_ART[gmClubTab][ui % GM_ART[gmClubTab].length] + ' ' + u.name : '? ? ?') + ' · ' + own + '/' + cs.length);
    // a set: every card of a unit pays a gold pack, once
    if (!C.sets) C.sets = {};
    const sk = gmClubTab + ':' + ui;
    if (own === cs.length && !C.sets[sk]) { const b = el('button', 'btn small primary gm-set-btn', '🎁 set complete: claim a gold pack'); b.onclick = () => { C.sets[sk] = 1; C.packs.gold++; gmSave(); sfx('win'); poOpen('gold'); }; h.appendChild(b); }
    else if (C.sets[sk]) h.appendChild(el('span', 'gm-set-done', '✓ set'));
    else if (have) h.appendChild(el('span', 'gm-set-todo', (cs.length - own) + ' to the set'));
    sec.appendChild(h);
    const grid = el('div', 'gm-club-grid');
    for (const c of cs) {
      if (C.intro.includes(c.id)) { const f = gmCardFace(c, { cls: 'mini' + (C.viewed[c.id] ? '' : ' unseen'), ability: textOn }); if (!C.viewed[c.id]) f.appendChild(el('span', 'gm-new-tag', 'new')); f.onclick = () => gmCardPage(c); grid.appendChild(f); }
      else if (C.pending.includes(c.id)) { const f = gmCardFace(c, { cls: 'mini pend', ability: true }); f.appendChild(el('span', 'gm-pend-tag', 'train me')); f.onclick = () => gmTrainPending(); grid.appendChild(f); }
      else { const nxt = gmOpenCards(c.deck).includes(c), s = el('div', 'gc-sil r-' + gmRarity(c) + (nxt ? ' next' : ' locked')); s.appendChild(el('i', '', SUBJ_ICO[c.deck])); s.appendChild(el('span', '', nxt ? '?' : '🔒')); s.appendChild(el('small', '', GM_TIER[gmRarity(c)] + ' · ' + (nxt ? 'can come now' : 'later'))); s.title = 'not found yet: open packs'; grid.appendChild(s); }
    }
    sec.appendChild(grid);
    box.appendChild(sec);
  });
  return box;
}
// "all mine": every card you have, by subject, filtered by the search
function gmClubFill(box, textOn) {
  const C = gmState(), area = box.querySelector('.gm-club-mine');
  if (!area) return;
  area.textContent = '';
  const q = gmClubQ.trim().toLowerCase();
  let shown = 0;
  for (const d of GM_DECKS) {
    const cs = C.intro.map(id => gmCard(id)).filter(c => c && c.deck === d && (!q || String(c.keys).toLowerCase().includes(q) || sent(c.desc || '').toLowerCase().includes(q)));
    if (!cs.length) continue;
    shown += cs.length;
    const sec = el('div', 'gm-club-u');
    sec.appendChild(el('h3', '', SUBJ_ICO[d] + ' ' + SUBJ_NAME[d] + ' · ' + cs.length));
    const grid = el('div', 'gm-club-grid');
    for (const c of cs) { const f = gmCardFace(c, { cls: 'mini' + (C.viewed[c.id] ? '' : ' unseen'), ability: textOn || !!q }); if (!C.viewed[c.id]) f.appendChild(el('span', 'gm-new-tag', 'new')); f.onclick = () => gmCardPage(c); grid.appendChild(f); }
    sec.appendChild(grid);
    area.appendChild(sec);
  }
  if (!shown) area.appendChild(el('p', 'gm-club-tip', q ? 'no card of yours matches "' + gmClubQ + '"' : 'no cards yet: the descent brings new ones, one at a time'));
}
function gmCardDetail(c) {
  const C = gmState(), ov = el('div', 'gm-ov'), card = el('div', 'gm-detail');
  const left = el('div', 'gm-detail-l');
  left.appendChild(gmCardFace(c, { tag: 'div', ability: true, cls: 'big' }));
  card.appendChild(left);
  const r = el('div', 'gm-detail-r');
  r.appendChild(el('h2', '', c.keys));
  r.appendChild(el('p', '', sent(c.desc)));
  const facts = el('div', 'gm-intro-facts');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
  f('Lv ' + (gmBox(c) + 1), 'card level');
  f('⚔ ' + gmPower(c), 'power');
  f(String(C.copies[c.id] || 0), 'copies');
  r.appendChild(facts);
  const nx = gmFinishNext(c);
  if (nx) r.appendChild(el('div', 'po-prog big', 'next: ' + nx.sym + ' ' + nx.name + ' · ' + Math.min(nx.copies, nx.need) + '/' + nx.need + ' copies (from packs) · ' + (nx.lvOk ? 'level ok' : 'needs card level ' + nx.lv + ': play it right in duels')));
  const more = el('div', 'pk-more');
  for (const [k, t] of blocksOf(c)) { const s = el('span'); s.appendChild(el('code', '', k)); s.appendChild(document.createTextNode(' ' + t)); more.appendChild(s); }
  if (outOf(c)) more.appendChild(el('pre', '', outOf(c).split('\n').slice(0, 5).join('\n')));
  if (c.w) more.appendChild(el('em', '', sent(c.w)));
  r.appendChild(more);
  const b = el('button', 'btn', 'close');
  b.onclick = () => ov.remove();
  r.appendChild(b);
  card.appendChild(r);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  document.body.appendChild(ov);
}

/* ------------------------------------------------------------------ cards that move with the pointer */
let gcTilt = null;
document.addEventListener('pointermove', e => {
  const card = e.target && e.target.closest ? e.target.closest('.gc') : null;
  if (gcTilt && gcTilt !== card) { gcTilt.classList.remove('tilt'); gcTilt = null; }
  if (!card || card.disabled || card.closest('.po')) return;
  const r = card.getBoundingClientRect();
  if (!r.width) return;
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  card.style.setProperty('--rx', ((0.5 - y) * 16).toFixed(1) + 'deg');
  card.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg');
  card.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
  card.style.setProperty('--my', (y * 100).toFixed(0) + '%');
  card.classList.add('tilt');
  gcTilt = card;
});

/* ------------------------------------------------------------------ the gate for new cards */
// learning needs room: no more than gmShakyMax() cards in progress at once (not settled yet, or still
// waiting to be trained). a new card only comes when one of them settles (Lv 2, seal open: the same rule
// as the sections). like the new-cards-per-day limit of spaced repetition apps: new cards are the
// scarce thing, repetition of what you have is the plenty
// two limits: at most gmLearnMax() in their learning steps (or waiting to be trained) at the same time. cards that
// are through their steps and only wait for the check after a night do not block the next one (up to gmShakyMax()
// unsettled in all; both follow your pace, 43-flow.js). so a day can bring many cards, but never a pile of half learned ones
const GM_NEW_PER_LEVEL = 2;
function gmLearningNow(C) { C = C || gmState(); const no = C.noask || {}; return C.pending.length + C.intro.filter(id => !no[id] && gmCard(id) && ((C.mem && C.mem[id] && C.mem[id].lrn) || (!(C.mem && C.mem[id]) && !(C.cards[id] && C.cards[id][3])))).length; }
function gmShaky(C) { C = C || gmState(); const no = C.noask || {}; return C.intro.filter(id => !no[id]).map(gmCard).filter(c => c && !gmCardFix(c)).length + C.pending.length; }
// room for new cards: free slots of the gate, and today's limit (43-flow.js: a few a day, and none while many are due)
const gmNewRoom = () => Math.max(0, Math.min(gmShakyMax() - gmShaky(), gmLearnMax() - gmLearningNow(), typeof gmDayRoom === 'function' ? gmDayRoom() : 99));
// a card that comes back from the vault keeps what you knew; it is due right away
function gmFromVault(id) {
  const C = gmState(), v = C.vault && C.vault[id];
  if (!v) return null;
  delete C.vault[id];
  return [v[0] || 0, C.plays + 1, v[2] || 0, v[3] || 0];
}
// once: half of the deck goes back into the packs. the cards you know well (Lv 5+) stay, and so do the
// basics: what goes back is the latest on each path first. the cards waiting for training go back too.
// they come again in order, through the gate, and keep their level
function gmHalveDeck(C) {
  if (C.halved) return;
  if (!C.intro.length) { C.halved = { ids: [], pending: [], before: 0 }; return; }
  const cand = [];
  for (const d of GM_DECKS) { const path = gmPath(d); path.forEach((x, i) => { if (C.intro.includes(x.id) && ((C.cards[x.id] || [0])[0]) < 4) cand.push({ id: x.id, pos: i / Math.max(1, path.length - 1), box: (C.cards[x.id] || [0])[0] }); }); }
  cand.sort((a, b) => b.pos - a.pos || a.box - b.box);
  const out = cand.slice(0, Math.floor(C.intro.length / 2)).map(x => x.id), pend = C.pending.slice();
  C.halved = { at: Date.now(), ids: out, pending: pend, before: C.intro.length };
  if (!out.length && !pend.length) return;
  C.vault = C.vault || {};
  const gone = new Set(out);
  for (const id of out) { if (C.cards[id]) C.vault[id] = C.cards[id]; delete C.cards[id]; if (C.introAt) delete C.introAt[id]; if (C.seal) delete C.seal[id]; }
  C.intro = C.intro.filter(id => !gone.has(id));
  C.pending = [];
  for (const L in C.learned) C.learned[L] = C.learned[L].filter(id => !gone.has(id));
  if (typeof toast === 'function') setTimeout(() => toast('📦 ' + out.length + ' cards and ' + pend.length + ' waiting ones went back into the packs. they return one by one, with their level'), 1500);
}
// undo: everything comes back as it was
function gmUnhalve() {
  const C = gmState(), H = C.halved;
  if (!H || H.undone) return;
  for (const id of H.ids) if (!C.intro.includes(id)) { C.intro.push(id); C.cards[id] = (C.vault || {})[id] || [0, C.plays + 1, 0, 0]; if (C.vault) delete C.vault[id]; if (C.introAt && C.introAt[id] == null) C.introAt[id] = C.top; }
  for (const id of H.pending || []) if (!C.intro.includes(id) && !C.pending.includes(id)) C.pending.push(id);
  H.undone = true;
  gmSave();
  toast('↩ all cards are back');
  renderLevels();
}
// on the map: how much room there is for new cards
function gmGateEl() {
  const C = gmState(), shaky = gmShaky(C), room = gmNewRoom(), box = el('div', 'gate' + (room ? '' : ' full'));
  const dayB = typeof gmDayBlock === 'function' ? gmDayBlock() : null;
  const slots = el('span', 'gate-slots');
  for (let i = 0; i < gmDayMax(); i++) slots.appendChild(el('i', i < gmDayRec().newN ? 'busy' : ''));
  box.appendChild(slots);
  box.appendChild(el('span', 'gate-t', room ? '🌱 room for ' + room + ' new card' + (room > 1 ? 's' : '') + ' now · ' + gmDayRec().newN + ' of ' + gmDayMax() + ' started today · ' + gmLearningNow() + ' in their learning steps' : dayB ? gmDayWhy(dayB) : (gmShaky() >= gmShakyMax() ? '🔒 ' + shaky + ' cards still have to settle (right once more after a night)' : '🔒 ' + gmLearningNow() + ' cards are in their learning steps: finish one (3 right answers) and the next new card comes')));
  box.appendChild(el('small', '', gmCadence()));
  const H = C.halved;
  if (H && !H.undone && H.ids && H.ids.length) {
    const back = H.ids.filter(id => C.intro.includes(id)).length;
    box.appendChild(el('span', 'gate-v', '📦 ' + back + ' of ' + H.ids.length + ' packed cards are back'));
    const u = el('button', 'btn small', '↩ undo');
    u.title = 'bring all packed cards back at once (not recommended)';
    u.onclick = () => { if (confirm('Bring all ' + H.ids.length + ' packed cards (and ' + (H.pending || []).length + ' waiting ones) back at once?')) gmUnhalve(); };
    box.appendChild(u);
  }
  return box;
}

// once per session: every card that already earned a better finish (copies and level) gets it
let GM_FIN_SYNCED = false;
function gmFinishSync() {
  if (GM_FIN_SYNCED) return;
  GM_FIN_SYNCED = true;
  const C = gmState();
  let n = 0;
  for (const id of C.intro) if (gmFinishUp(id)) n++;
  if (n) { gmSave(); setTimeout(() => toast('✨ ' + n + ' card' + (n > 1 ? 's' : '') + ' got a new finish (foil, holo, icon, prism) from copies and level'), 1200); }
}

/* ------------------------------------------------------------------ how rare a card is: 1 to 5 stars, the same for everyone */
// the stars say how hard and how rare a command is, never how well you know it: git status is one star,
// ssh -R five. the score: the section (basic .. pro) weighs most, then what is in the command (flags, pipes,
// length, odd characters). inside each subject the scores are ranked: about 35% one star, 28% two, 20% three,
// 12% four, 5% five. STAR_FIX settles the obvious ones by hand
const STAR_CUT = [0.35, 0.63, 0.83, 0.95];
const STAR_FIX = {
  // everybody knows these
  'pwd': 1, 'ls': 1, 'cd projects': 1, 'cd ..': 1, 'cat config.yml': 1, 'clear': 1, 'mkdir demo': 1, 'touch notes.txt': 1, 'exit': 1,
  'cp notes.txt backup.txt': 1, 'mv old.txt new.txt': 1, 'rm notes.txt': 1, 'hostname': 1, 'ping -c 3 example.org': 1,
  'git init': 1, 'git status': 1, 'git add .': 1, 'git add notes.txt': 1, 'git commit -m "first commit"': 1, 'git push': 1, 'git pull': 1,
  'git branch': 1, 'git diff': 1, 'git log --oneline': 1, 'git clone https://github.com/you/app.git': 1,
  'i': 1, '<Esc>': 1, ':w<CR>': 1, ':q<CR>': 1, ':wq<CR>': 1, 'h': 1, 'j': 1, 'k': 1, 'l': 1, 'u': 1, 'x': 1, 'dd': 1, 'yy': 1, 'p': 1,
  ':checkhealth<CR>': 2, ':terminal<CR>': 2, ':Inspect<CR>': 3, 'tmux new-window -n logs': 2, 'tmux rename-window -t 1 api': 2, 'tmux list-panes': 2, 'tmux kill-server': 2,
  'tmux': 1, '<C-b>d': 1, '<C-b>c': 1, 'tmux ls': 1, '#include <stdio.h>': 1, 'int main(void) {': 1, 'return 0;': 1, 'printf("hello\\n");': 1,
  // few people know these, and they bite
  'git update-ref refs/heads/test HEAD': 5, 'git symbolic-ref HEAD': 5, 'git hash-object notes.txt': 5, 'git cat-file -p HEAD': 5,
  'git bisect start': 5, 'git rebase -i --autosquash main': 5, 'ssh -R 9000:localhost:3000 you@server': 5, 'ssh -D 1080 you@server': 5,
  'sudo tcpdump -i en0 port 53': 5, 'openssl s_client -connect example.org:443': 5, "awk -F, '{sum += $3} END {print sum}' data.csv": 5,
  "grep -rl TODO src | xargs sed -i 's/TODO/DONE/g'": 5, ':cdo s/old/new/g<CR>': 5, 'gcc -g -fsanitize=address -o app main.c': 5,
  'void (*cb)(int);': 5, 'set -euo pipefail': 5, 'find . -name "*.log" -exec gzip {} +': 5, 'tmux setw synchronize-panes on': 5,
};
let starIx = null;
function starScore(c) {
  const k = String(c.keys || ''), units = DECKS[c.deck] ? DECKS[c.deck].units.length : 1;
  const sec = Math.max(0, RAR.indexOf(gmRarity(c))), pos = (c.unit || 0) / Math.max(1, units - 1);
  const flags = (k.match(/(^|\s)--?[A-Za-z]/g) || []).length, pipes = (k.match(/\||&&|;\s/g) || []).length;
  const odd = (k.match(/[{}$%\\@`*]/g) || []).length;
  return sec * 1.5 + pos * 0.5 + flags * 0.7 + pipes * 0.9 + Math.min(2, k.length / 25) * 0.6 + Math.min(3, odd) * 0.2;
}
function cardStars(c) {
  if (!c) return 1;
  if (STAR_FIX[c.keys]) return STAR_FIX[c.keys];
  if (!starIx) {
    starIx = new Map();
    for (const d of Object.keys(DECKS)) {
      const sc = DECKS[d].cards.filter(x => !x.own).map(x => [x, starScore(x)]).sort((a, b) => a[1] - b[1]);
      sc.forEach(([x], i) => starIx.set(x.id, 1 + STAR_CUT.filter(t => (i + 0.5) / sc.length > t).length));
    }
  }
  return starIx.get(c.id) || 2;
}
