// the daily rhythm and the isaac / brotato feel of the descent.
//
// learning load (so day 2 never brings a pile of cards):
//   new cards    GM_NEW_DAY a day to start with, then 1 to 18 depending on how many answers are right (GM_PACE;
//                every source: runs, packs, the shop, "learn now"). a little every
//                day beats a lot once (the spacing effect works across days, cramming does not)
//   reviews      when gmDuePause() cards or more are due, new cards wait: first what you are about to forget
//   the pack     cards you already knew come back from the pack at most GM_BACK_DAY a day
// consistency:
//   the streak   a day counts with GM_DAY_GOAL answers. every 7 days a 🧊 freeze (at most 2): a missed day
//                then costs nothing (a streak that breaks on one bad day makes people quit)
//   the morning  the first run of the day starts with one item more
// the feel:
//   between floors   isaac's screen between floors: the way down, where you are, what waits
//   guardians        a VS screen before an elite or a boss
//   the build        brotato's stat sheet and isaac's item list: what your run is made of
const GM_NEW_DAY = 10, GM_BACK_DAY = 3, GM_DAY_GOAL = 12;
const gmDayNow = () => Math.floor((gmNow() - new Date(gmNow()).getTimezoneOffset() * 60000) / GM_DAY);
function gmDayRec() {
  const C = gmState(), d = gmDayNow();
  if (!C.today || C.today.d !== d) {
    // the day that ended goes into the history (the week in review on the welcome reads it)
    if (C.today && C.today.d != null && C.today.d < d) {
      C.hist = C.hist || {};
      const T = C.today; C.hist[T.d] = { q: T.q || 0, ok: T.ok || 0, grad: T.grad || 0, saved: T.saved || 0, newN: T.newN || 0, runs: T.runs || 0, by: T.by || {} };
      for (const k of Object.keys(C.hist)) if (+k < d - 60) delete C.hist[k];
    }
    C.today = { d, newN: 0, back: 0, q: 0, runs: 0 };
  }
  return C.today;
}
// how many new cards may still start today, and why not
// the pace follows your answers: the more you get right, the more new cards a day, and the other way round.
// GM_PACE: share of right answers among the last GM_FORM_N → new cards a day, straight lines in between.
// the day's own counter (q, ok) cannot tell: it leaves out right answers on cards that were not due yet,
// but counts every miss. so every answer goes into its own short log (C.form: 1 right, 0.5 with a hint, 0 wrong)
const GM_FORM_N = 60, GM_FORM_MIN = 20;
const GM_PACE = [[0.6, 1], [0.7, 3], [0.8, 6], [0.85, 8], [0.9, 11], [0.95, 15], [1, 18]];
function gmFormLog(v) { const C = gmState(); C.form = (C.form || []).concat(v).slice(-GM_FORM_N); }
// the share of right answers, or null while there are too few to tell
function gmFormRate() { const F = gmState().form || []; return F.length < GM_FORM_MIN ? null : F.reduce((a, b) => a + b, 0) / F.length; }
function gmDayMax() {
  const r = gmFormRate();
  if (r == null) return GM_NEW_DAY;
  if (r <= GM_PACE[0][0]) return GM_PACE[0][1];
  const i = GM_PACE.findIndex(p => r <= p[0]), [r0, n0] = GM_PACE[i - 1], [r1, n1] = GM_PACE[i];
  return Math.round(n0 + (n1 - n0) * (r - r0) / (r1 - r0));
}
// the other limits move along, or they would hold a good pace back (and let a bad one pile up)
const gmBetween = (lo, v, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const gmLearnMax = () => gmBetween(3, gmDayMax() * 0.6, 10);                // in their learning steps at once
const gmShakyMax = () => gmBetween(16, 24 + (gmDayMax() - 6) * 3, 60);      // not settled yet
const gmDuePause = () => gmBetween(18, 25 + (gmDayMax() - 6) * 2.5, 50);    // due cards that make new ones wait
function gmPaceWhy() {
  const r = gmFormRate();
  return r == null ? gmDayMax() + ' new cards a day to start with; your answers set the pace from here' :
    Math.round(r * 100) + '% of your last answers were right: ' + gmDayMax() + ' new card' + (gmDayMax() === 1 ? '' : 's') + ' a day';
}
function gmDayStartLeft() { return Math.max(0, gmDayMax() - gmDayRec().newN); }
function gmDayBlock() {
  const due = typeof gmDueCount === 'function' ? gmDueCount() : 0;
  if (due >= gmDuePause()) return { k: 'due', due };
  if (gmDayStartLeft() <= 0) return { k: 'day' };
  return null;
}
// room for new cards today (the slots of the gate come on top of this, see gmNewRoom)
function gmDayRoom() { const C = gmState(); return gmDayBlock() ? 0 : Math.max(0, gmDayStartLeft() - C.pending.length); }
// a card that starts today: counts only if it is really new (no history, not back from the pack)
function gmDayNoteNew(cs) {
  const C = gmState(), T = gmDayRec();
  for (const c of cs) {
    const id = c.id || c;
    if (!(C.cards[id] && C.cards[id][3]) && !(C.mem && C.mem[id])) {
      T.newN++;
      const card = c.deck ? c : gmCard(id);
      if (card) { T.by = T.by || {}; T.by[card.deck] = (T.by[card.deck] || 0) + 1; }
    }
  }
}
// new cards per subject over the last days (today included): the pace of each subject
function gmNewByDeck(days) {
  const C = gmState(), d = gmDayNow(), by = {};
  const add = o => { for (const k in o || {}) by[k] = (by[k] || 0) + o[k]; };
  for (const k in C.hist || {}) if (+k > d - (days || 14)) add(C.hist[k].by);
  add(gmDayRec().by);
  return by;
}
const gmDayBackLeft = () => Math.max(0, GM_BACK_DAY - gmDayRec().back);
function gmDayWhy(b) {
  if (!b) return '';
  if (b.k === 'due') return '📚 ' + b.due + ' cards are due: first those, then new ones (new cards wait under ' + gmDuePause() + ' due)';
  return '🌙 that was today\'s ' + gmDayMax() + ' new cards (' + gmPaceWhy() + '). the more you get right, the more come';
}

/* ------------------------------------------------------------------ the streak */
function gmDayAnswer(right) {
  const C = gmState(), T = gmDayRec();
  T.q++;
  if (right) T.ok = (T.ok || 0) + 1;
  if (T.q !== GM_DAY_GOAL) return;
  const S = C.dstreak = C.dstreak || { n: 0, last: null, freeze: 1, best: 0 };   // one freeze to start: one bad day is not the end
  const d = T.d, gap = S.last == null ? 1 : d - S.last;
  if (gap <= 0) return;
  if (gap === 1) S.n++;
  else if (gap - 1 <= S.freeze) { S.freeze -= gap - 1; S.n++; if (typeof toast === 'function') toast('🧊 ' + (gap - 1) + ' freeze' + (gap > 2 ? 's' : '') + ' used: your streak lives on'); }
  else S.n = 1;
  S.last = d;
  S.best = Math.max(S.best, S.n);
  if (S.n % 7 === 0 && S.freeze < 2) { S.freeze++; if (typeof toast === 'function') toast('🧊 ' + S.n + ' days in a row: +1 streak freeze'); }
  else if (typeof toast === 'function') toast('🔥 day ' + S.n + ' done: ' + GM_DAY_GOAL + ' answers today');
  C.coins += 5 * Math.min(10, S.n);
  // in a fight: the moment shows on the stage (no interruption)
  if (view !== 'ocean' && view !== 'lumen' && GM && GM.D && typeof gmStreakFx === 'function') gmStreakFx(S.n);
  if (typeof sfx === 'function') sfx('star');
}
function gmDayStreak() {
  const C = gmState(), S = C.dstreak || { n: 0, last: null, freeze: 1 }, d = gmDayNow();
  if (S.last == null) return { n: 0, freeze: S.freeze || 0, done: false };
  const gap = d - S.last;
  const alive = gap <= 1 || gap - 1 <= S.freeze;
  return { n: alive ? S.n : 0, freeze: S.freeze || 0, done: gap === 0 };
}
// the home of the descent: today at a glance
function gmDayEl(noStreak) {
  const T = gmDayRec(), st = gmDayStreak(), due = typeof gmDueCount === 'function' ? gmDueCount() : 0, b = gmDayBlock();
  const box = el('div', 'day-row');
  const f = (ico, big, small, cls, tip) => { const x = el('div', 'day-k' + (cls ? ' ' + cls : '')); x.appendChild(el('span', 'i', ico)); x.appendChild(el('b', '', big)); x.appendChild(el('small', '', small)); if (tip) x.title = tip; box.appendChild(x); };
  if (!noStreak) f('🔥', st.n + (st.n === 1 ? ' day' : ' days'), st.done ? 'today done' : Math.max(0, GM_DAY_GOAL - T.q) + ' answers to keep it', st.done ? 'ok' : 'todo', 'a day counts with ' + GM_DAY_GOAL + ' answers. every 7 days in a row: a 🧊 freeze, which saves the streak on a day you miss');
  if (st.freeze && !noStreak) f('🧊', '×' + st.freeze, 'freeze', '', 'a missed day uses one, and the streak lives on');
  f('📚', String(due), due ? 'due now' : 'nothing due', due >= gmDuePause() ? 'warn' : '', 'cards you are about to forget: they come first in every run');
  f('✨', T.newN + '/' + gmDayMax(), 'new today', b ? 'warn' : '', b ? gmDayWhy(b) : gmCadence());
  const lc = typeof gmLrnCounts === 'function' ? gmLrnCounts() : null;
  if (lc && (lc.learning || lc.sleep)) f('🎓', lc.learning + ' · ' + lc.sleep, 'learning · check tomorrow', '', 'learning: new cards in their 3 steps. check tomorrow: learned, waiting for the test after a night');
  return box;
}

/* ------------------------------------------------------------------ between floors (isaac) */
function gmFlowTransition(R, f, boss, elite, D) {
  if (!R || R.shownF === f || typeof GM_STRATA === 'undefined') return;
  R.shownF = f;
  const old = document.querySelector('.fl-ov'); if (old) { if (old._close) old._close(true); else old.remove(); }
  const st = gmStratum(f), ov = el('div', 'fl-ov sc-' + st.id), card = el('div', 'fl-card');
  card.appendChild(el('div', 'fl-k', st.ico + ' ' + st.name));
  // the way down: the five floors of this world, the next world peeking in
  const si = GM_STRATA.indexOf(st), lo = si * 5 + 1, track = el('div', 'fl-track');
  for (let x = lo; x < lo + 5; x++) {
    const n = el('div', 'fl-node' + (x < f ? ' done' : x === f ? ' now' : '') + (x % 10 === 0 ? ' boss' : x % 5 === 0 ? ' elite' : ''));
    n.appendChild(el('span', '', x === f ? '⛏️' : x % 10 === 0 ? '👑' : x % 5 === 0 ? '🔥' : x < f ? '✓' : String(x)));
    // your record, as a ghost on the way down
    const best = (gmState().runBest || {}).floor || 0;
    if (best && x === best && x !== f) { n.classList.add('rec'); n.appendChild(el('i', 'fl-ghost', '👻')); n.title = 'your record: floor ' + best; }
    track.appendChild(n);
  }
  const nx = GM_STRATA[Math.min(GM_STRATA.length - 1, si + 1)];
  if (nx !== st) { const n = el('div', 'fl-node next'); n.appendChild(el('span', '', nx.ico)); n.title = nx.name; track.appendChild(n); }
  card.appendChild(track);
  card.appendChild(el('h2', 'fl-h', 'FLOOR ' + f));
  { const due = typeof gmDueCount === 'function' ? gmDueCount() : 0; if (due && !(boss || elite)) card.appendChild(el('div', 'fl-due', '📚 ' + due + ' card' + (due > 1 ? 's' : '') + ' about to fade wait on this floor')); }
  { const best = (gmState().runBest || {}).floor || 0; if (best >= 3 && f === best + 1) card.appendChild(el('div', 'fl-new', '🏆 deeper than ever: past your record of floor ' + best)); else if (best > f && best - f <= 2) card.appendChild(el('div', 'fl-near', '👻 your record is ' + (best - f) + ' floor' + (best - f > 1 ? 's' : '') + ' away')); }
  // a guardian: the VS screen
  if ((boss || elite) && D) {
    const vs = el('div', 'fl-vs');
    const me = el('div', 'fl-side me'), h = typeof gmHero === 'function' ? gmHero() : { ico: '🧙', title: 'you' };
    me.appendChild(el('div', 'ico', h.ico)); me.appendChild(el('b', '', R.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[R.hero] ? GM_RUNHEROES[R.hero][1] : h.title));
    if (R.rlv > 1) me.appendChild(el('small', 'fl-rlv', '⭐ ' + R.rlv + (R.rlv >= 7 ? ' 👑' : '') + (R.rlv >= 10 ? ' 🪽' : '')));
    const foe = el('div', 'fl-side foe');
    foe.appendChild(el('div', 'ico', D.enemy.ico)); foe.appendChild(el('b', '', D.enemy.name));
    vs.appendChild(me); vs.appendChild(el('div', 'fl-x', 'VS')); vs.appendChild(foe);
    card.appendChild(el('div', 'fl-guard', boss ? '👑 the guardian of ' + st.name : '🔥 an elite'));
    card.appendChild(vs);
  }
  if (D && D.rule && typeof GM_FLOOR_RULES !== 'undefined' && GM_FLOOR_RULES[D.rule]) { const r = GM_FLOOR_RULES[D.rule]; const x = el('div', 'fl-rule'); x.appendChild(el('b', '', r[0] + ' ' + r[1])); x.appendChild(el('span', '', r[2])); card.appendChild(x); }
  card.appendChild(el('small', 'fl-skip', 'click or any key'));
  ov.appendChild(card);
  // closing always takes the key catcher with it (a leftover one would swallow every key)
  const close = now => { removeEventListener('keydown', key, true); if (now) { ov.remove(); return; } ov.classList.add('out'); setTimeout(() => ov.remove(), 350); };
  const key = e => { if (!ov.isConnected) { removeEventListener('keydown', key, true); return; } e.stopPropagation(); e.preventDefault(); close(); };
  ov._close = close;
  ov.onclick = () => close();
  addEventListener('keydown', key, true);
  setTimeout(() => { if (ov.isConnected) close(); }, boss || elite ? 3400 : 2000);
  document.body.appendChild(ov);
  if (typeof sfx === 'function') sfx(boss ? 'wave' : 'pop');
}

/* ------------------------------------------------------------------ the build (brotato's stats, isaac's items) */
function gmBuildEl() {
  const R = gmRunState(), D = GM && GM.D;
  if (!R) return null;
  const old = document.querySelector('.bd-ov'); if (old) old.remove();
  const n = k => R.relics.filter(r => r === k).length, P = k => (typeof gmPerkN === 'function' ? gmPerkN(R, k) : 0);
  const ov = el('div', 'gm-ov bd-ov'), card = el('div', 'gm-ov-card bd');
  card.appendChild(el('h2', '', '📊 your build'));
  if (R.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[R.hero]) { const H = GM_RUNHEROES[R.hero]; const x = el('div', 'bd-hero'); x.appendChild(el('span', 'ico', H[0])); const t = el('div'); t.appendChild(el('b', '', H[1])); t.appendChild(el('span', '', H[2])); x.appendChild(t); card.appendChild(x); }
  const grid = el('div', 'bd-grid');
  const stat = (ico, name, val, good) => { const x = el('div', 'bd-s' + (good === true ? ' up' : good === false ? ' down' : '')); x.appendChild(el('span', 'i', ico)); x.appendChild(el('span', 'n', name)); x.appendChild(el('b', '', val)); grid.appendChild(x); };
  const dmg = n('whet') + n('shroom') + P('sharp') - P('dull') + (R.hero === 'knight' ? -1 : 0) + (R.hero === 'wizard' ? 1 : 0);
  const cardMul = typeof gmRunCardMul === 'function' ? gmRunCardMul() : 0.5;
  stat('❤️', 'health', (D ? D.me.hp : R.hp) + ' / ' + R.max);
  stat('⚔️', 'damage', (dmg >= 0 ? '+' : '') + dmg, dmg > 0 ? true : dmg < 0 ? false : null);
  stat('✍️', 'written', '×' + (1 + 0.5 * P('scribe')).toFixed(1) + (R.hero === 'wizard' ? ' +1' : ''), P('scribe') ? true : null);
  stat('🃏', 'cards', '×' + (cardMul * (R.hero === 'wizard' ? 0.8 : 1)).toFixed(2), false);
  stat('💥', 'crit at combo', String(R.relics.includes('eagle') ? 2 : 3), R.relics.includes('eagle') ? true : null);
  stat('🍀', 'luck', String(D ? D.luck || 0 : 0), D && D.luck > 0 ? true : null);
  stat('💨', 'monster dodge', Math.round((D ? D.dodge || 0 : 0) * 100) + '%', null);
  stat('🪙', 'coins', '×' + ((R.relics.includes('midas') ? 1.5 : 1) * (typeof gmVarCoins === 'function' ? gmVarCoins(R, D) : 1)).toFixed(1), null);
  stat('⏱️', 'it strikes after', D ? (D.every ? gmChargeNeed(D) + ' misses' : 'never') : '–', D && !D.every ? true : null);
  stat('🔥', 'heat', String(R.heat || 0), null);
  card.appendChild(grid);
  const items = el('div', 'bd-items');
  items.appendChild(el('div', 'bd-h', 'items · ' + R.relics.length + (R.curses.length ? ' · curses · ' + R.curses.length : '')));
  const list = el('div', 'bd-list');
  const counts = {};
  for (const r of R.relics) counts[r] = (counts[r] || 0) + 1;
  for (const [r, k] of Object.entries(counts)) { const x = el('div', 'bd-item r-' + GM_RELICS[r][3]); x.appendChild(el('span', 'ico', GM_RELICS[r][0] + (k > 1 ? '×' + k : ''))); const t = el('div'); t.appendChild(el('b', '', GM_RELICS[r][1])); t.appendChild(el('span', '', typeof gmItemWhat === 'function' ? gmItemWhat(r) : GM_RELICS[r][2])); x.appendChild(t); list.appendChild(x); }
  for (const c of R.curses) { const x = el('div', 'bd-item r-curse'); x.appendChild(el('span', 'ico', GM_CURSES[c][0])); const t = el('div'); t.appendChild(el('b', '', GM_CURSES[c][1])); t.appendChild(el('span', '', GM_CURSES[c][2])); x.appendChild(t); list.appendChild(x); }
  if (!list.childNodes.length) list.appendChild(el('span', 'muted', 'nothing yet'));
  items.appendChild(list);
  card.appendChild(items);
  const b = el('button', 'btn primary', D ? 'back to the fight' : 'back');
  b.onclick = () => ov.remove();
  card.appendChild(b);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') ov.remove(); });
  document.body.appendChild(ov);
  setTimeout(() => b.focus(), 0);
  return ov;
}

/* ------------------------------------------------------------------ the trophy card (floor 10) */
// clear floor 10 and a new card waits on a pedestal, isaac style. the stake: the first time it is asked,
// get it right and it is yours. get it wrong and it is gone (back into the library, to be won again).
// only while a new slot is available
function gmTrophyOffer(R) {
  if (!R || R.trophyDone) return null;
  R.trophyDone = true;
  if (typeof gmShaky === 'function' && gmShaky() >= gmShakyMax()) return null;
  const b = gmDayBlock();
  if (b && b.k === 'due') return null;
  if (!gmNewRoom()) return null;
  const c = typeof gmNextNew === 'function' ? gmNextNew(1)[0] : null;
  return c || null;
}
// on the way down: guess it, read it, then it joins the run with the stake on it
function gmTrophyTake(R, c, then) {
  const go = () => { gmRunAddCards(R, [c]); R.stake = c.id; gmSave(); then(); };
  const fresh = typeof gmMem === 'function' && !gmMem(c.id) ? [c] : [];
  if (typeof gmPretest === 'function' && typeof gmIntroCards === 'function') gmPretest(fresh, () => gmIntroCards([c], go));
  else go();
}
// after the first graded answer about the staked card
function gmTrophyAfter(c, right) {
  const R = typeof gmRunState === 'function' ? gmRunState() : null;
  if (!R || !c || R.stake !== c.id) return;
  R.stake = null;
  const C = gmState(), D = GM && GM.D;
  if (right) {
    gmRunPay(25);
    if (D) D.banner = '🏆 TROPHY CARD WON: ' + c.keys + ' is yours. +25 🪙';
    if (typeof toast === 'function') toast('🏆 ' + c.keys + ' is yours');
    if (typeof sfx === 'function') sfx('star');
    return;
  }
  // lost: as if it never came (it can be won again)
  C.intro = C.intro.filter(id => id !== c.id);
  delete C.cards[c.id];
  if (C.mem) delete C.mem[c.id];
  if (C.introAt) delete C.introAt[c.id];
  if (typeof gmSeals === 'function') delete gmSeals()[c.id];
  R.revenge = (R.revenge || []).filter(x => x.id !== c.id);
  const T = gmDayRec(); T.newN = Math.max(0, T.newN - 1);
  if (D) { D.queue = (D.queue || []).filter(x => x.id !== c.id); D.banner = '💀 TROPHY LOST: ' + c.keys + ' goes back to the library. win it again on floor 10'; }
  if (typeof toast === 'function') toast('💀 ' + c.keys + ' lost. it waits for you on floor 10');
}

/* ------------------------------------------------------------------ the coin flip after a descent */
// after every descent, once: flip a coin. heads: a pack with at least one new card. tails: nothing.
// only while a new card is allowed (free slots, not too much due)
function gmFlipCan() {
  if (typeof gmShaky === 'function' && gmShaky() >= gmShakyMax()) return 'your slots for new cards are full: learn the ones in progress first';
  const b = gmDayBlock();
  if (b && b.k === 'due') return b.due + ' cards are due: first those';
  if (!gmNewRoom()) return 'finish pending cards or wait for a free learning slot';
  if (typeof gmNextNew !== 'function' || !gmNextNew(1).length) return 'no new card left to find';
  return null;
}
function gmFlipEl(g) {
  const box = el('div', 'flip' + (g.flip ? ' ' + g.flip : ''));
  const why = g.flip ? null : gmFlipCan();
  const coin = el('div', 'flip-coin' + (g.flip === 'spin' ? ' spin' : g.flip === 'heads' ? ' heads' : g.flip === 'tails' ? ' tails' : ''));
  coin.appendChild(el('span', 'h', '🃏')); coin.appendChild(el('span', 't', '💨'));
  box.appendChild(coin);
  const t = el('div', 'flip-t');
  if (!g.flip) {
    t.appendChild(el('b', '', '🪙 flip a coin'));
    t.appendChild(el('span', '', why || 'heads: a pack with at least one new card. tails: nothing'));
    const b = el('button', 'btn primary', 'flip');
    b.disabled = !!why;
    b.onclick = () => gmFlip(g);
    t.appendChild(b);
  } else if (g.flip === 'spin') t.appendChild(el('b', '', '…'));
  else if (g.flip === 'heads') { t.appendChild(el('b', '', 'HEADS!')); t.appendChild(el('span', '', 'a pack with a new card')); }
  else { t.appendChild(el('b', '', 'tails.')); t.appendChild(el('span', '', 'nothing this time. next descent')); }
  box.appendChild(t);
  return box;
}
function gmFlip(g) {
  if (g.flip || gmFlipCan()) return;
  g.flip = 'spin';
  if (typeof sfx === 'function') sfx('pop');
  renderLevels();
  setTimeout(() => {
    const heads = Math.random() < 0.5;
    g.flip = heads ? 'heads' : 'tails';
    renderLevels();
    if (!heads) { if (typeof sfx === 'function') sfx('lose'); return; }
    if (typeof sfx === 'function') sfx('win');
    // a bronze pack, and at least one new card in it
    const C = gmState(), items = packRoll('bronze');
    if (!items.some(x => x.isNew)) {
      const c = gmNextNew(1).filter(x => !C.pending.includes(x.id) && !C.intro.includes(x.id))[0];
      if (c) { if (!C.pending.includes(c.id)) C.pending.push(c.id); items.push({ c, isNew: true }); }
    }
    const nw = items.filter(x => x.isNew).map(x => x.c.id);
    C.flipNew = nw; 
    gmSave();
    setTimeout(() => poOpen('bronze', { cards: items, title: '🪙 heads · a pack with a new card' }), 500);
  }, 1300);
}
