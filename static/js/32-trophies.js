// typeahead: trophies of the level game. each one is a goal you can see (with how far you are), a pop
// when you get it, and a reward. counters live in the game state (C.cnt), unlocked ones in C.troph.
'use strict';

// overdrive: charging up and the big hit
function gmOdSound(fire) {
  try {
    const r = gmSnd().hit.root;
    if (fire) { tone(r / 2, r * 2, 0.5, 'sawtooth', 0.05); noise(0.3, 0.06, 6000); [0, 7, 12].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.25, 'square', 0.035, 0.15 + i * 0.06)); }
    else { tone(90, 40, 0.5, 'sine', 0.25); noise(0.4, 0.14, 800); [0, 4, 7, 12, 16].forEach((s, i) => tone(r * 2 * Math.pow(2, s / 12), 0, 0.2, 'triangle', 0.05, i * 0.04)); }
  } catch (x) { /* sound is optional */ }
}

// [id, icon, name, how, value of you (C) -> number, goal, reward: coins or a pack]
const GM_TROPHIES = [
  ['win1', '⚔️', 'First blood', 'win a level', C => C.cnt.wins || 0, 1, { coins: 50 }],
  ['win25', '🗡️', 'Veteran', 'win 25 levels', C => C.cnt.wins || 0, 25, { pack: 'silver' }],
  ['win100', '🏰', 'Warlord', 'win 100 levels', C => C.cnt.wins || 0, 100, { pack: 'gold' }],
  ['boss1', '👑', 'Kingslayer', 'beat a boss', C => C.cnt.boss || 0, 1, { coins: 200 }],
  ['boss5', '🐉', 'Dragon hunter', 'beat 5 bosses', C => C.cnt.boss || 0, 5, { pack: 'gold' }],
  ['perfect', '💎', 'Flawless', 'win a level without a single miss', C => C.cnt.perfect || 0, 1, { coins: 150 }],
  ['perfect10', '🌟', 'Untouchable', 'win 10 levels without a miss', C => C.cnt.perfect || 0, 10, { pack: 'gold' }],
  ['combo5', '🔥', 'On fire', 'a combo of 5', C => C.cnt.combo || 0, 5, { coins: 80 }],
  ['combo10', '☄️', 'Unstoppable', 'a combo of 10', C => C.cnt.combo || 0, 10, { pack: 'silver' }],
  ['fast10', '⚡', 'Muscle memory', 'beat your best time on 10 cards', C => C.cnt.fast || 0, 10, { coins: 200 }],
  ['saved25', '🛟', 'Lifeguard', 'save 25 fading cards', C => C.cnt.saved || 0, 25, { pack: 'silver' }],
  ['fixed10', '↻', 'Second chance', 'fix 10 cards for good (revenge, twice)', C => C.cnt.fixed || 0, 10, { coins: 200 }],
  ['stuck10', '🌙', 'Sleep on it', '10 new cards still right after a night', C => C.cnt.stuck || 0, 10, { pack: 'silver' }],
  ['term1', '💻', 'On call', 'a terminal job without a mistake', C => C.cnt.termClean || 0, 1, { coins: 150 }],
  ['oracle1', '🔮', 'Seer', '5 of 5 at the oracle', C => C.cnt.oracle5 || 0, 1, { coins: 150 }],
  ['duck1', '🦆', 'Rubber duck debugging', 'impress the duck: explain all three', C => C.cnt.duck3 || 0, 1, { coins: 100 }],
  ['rlv10', '⭐', 'Ascended', 'a hero of ⭐ 10 in one run', C => C.cnt.rlv || 0, 10, { pack: 'gold' }],
  ['od1', '⚡', 'Overdrive', 'land an overdrive hit', C => C.cnt.od || 0, 1, { coins: 60 }],
  ['od25', '🌩️', 'Storm caller', 'land 25 overdrive hits', C => C.cnt.od || 0, 25, { pack: 'silver' }],
  ['chain10', '⛓️', 'Chain master', 'finish 10 chain attacks', C => C.cnt.chain || 0, 10, { coins: 150 }],
  ['run5', '⛏️', 'Miner', 'reach floor 5 in the descent', C => C.cnt.runFloor || 0, 5, { coins: 150 }],
  ['run10', '🕳️', 'Deep diver', 'reach floor 10 in the descent', C => C.cnt.runFloor || 0, 10, { pack: 'gold' }],
  ['run25', '🌋', 'Core', 'reach floor 25 in the descent', C => C.cnt.runFloor || 0, 25, { pack: 'icon' }],
  ['vs10', '⚖️', 'Know the difference', '10 versus questions right', C => C.cnt.vs || 0, 10, { coins: 150 }],
  ['vs50', '🧠', 'Big brain', '50 versus questions right', C => C.cnt.vs || 0, 50, { pack: 'gold' }],
  ['write10', '✍️', 'Scribe', '10 right answers typed in type mode', C => C.cnt.written || 0, 10, { coins: 150 }],
  ['write100', '📜', 'Terminal native', '100 right answers typed in type mode', C => C.cnt.written || 0, 100, { pack: 'gold' }],
  ['streak5', '🔥', 'Hot streak', 'win 5 levels in a row', C => C.cnt.streak || 0, 5, { coins: 150 }],
  ['streak15', '🌋', 'Volcano', 'win 15 levels in a row', C => C.cnt.streak || 0, 15, { pack: 'gold' }],
  ['deck25', '🃏', 'Collector', '25 cards in your deck', C => C.intro.length, 25, { coins: 100 }],
  ['deck100', '📚', 'Librarian', '100 cards in your deck', C => C.intro.length, 100, { pack: 'gold' }],
  ['crown1', '👑', 'Crowned', 'master a card (card level 5)', C => gmCrowned(), 1, { coins: 100 }],
  ['crown25', '🏆', 'Royal court', 'master 25 cards', C => gmCrowned(), 25, { pack: 'icon' }],
  ['packs10', '🎁', 'Pack rat', 'open 10 packs', C => C.cnt.packs || 0, 10, { coins: 200 }],
  ['all10', '🌈', 'All-rounder', 'skill 10 in every subject', C => Math.min(...GM_DECKS.map(d => gmSkill(d))), 10, { pack: 'gold' }],
  ['lv25', '🗺️', 'Explorer', 'reach level 25', C => C.top || 1, 25, { pack: 'silver' }],
  ['lv50', '🧭', 'Pathfinder', 'reach level 50', C => C.top || 1, 50, { pack: 'gold' }],
  ['lv100', '🚀', 'Legend', 'reach level 100', C => C.top || 1, 100, { pack: 'icon' }],
];
const gmTrState = () => { const C = gmState(); C.cnt = C.cnt || {}; C.troph = C.troph || {}; return C; };
// count an event (n: add, or for a best value: the new value), then look for new trophies
const GM_BEST = new Set(['combo', 'sureRun', 'streak', 'runFloor', 'rlv']);
function gmTrophy(ev, n) {
  const C = gmTrState();
  if (ev) { if (GM_BEST.has(ev)) C.cnt[ev] = Math.max(C.cnt[ev] || 0, n || 0); else C.cnt[ev] = (C.cnt[ev] || 0) + (n == null ? 1 : n); }
  for (const [id, ico, name, how, val, goal, rew] of GM_TROPHIES) {
    if (C.troph[id]) continue;
    let v = 0;
    try { v = val(C); } catch (x) { continue; }
    if (v < goal) continue;
    C.troph[id] = Date.now();
    if (rew.coins) C.coins += rew.coins;
    if (rew.pack) C.packs[rew.pack] = (C.packs[rew.pack] || 0) + 1;
    gmTrophyPop(ico, name, how, rew);
    gmSave();
  }
}
// the pop: big, gold, a moment, then it goes
let gmTrophyQ = [];
function gmTrophyPop(ico, name, how, rew) {
  gmTrophyQ.push([ico, name, how, rew]);
  if (gmTrophyQ.length === 1) gmTrophyShow();
}
function gmTrophyShow() {
  const t = gmTrophyQ[0];
  if (!t) return;
  const [ico, name, how, rew] = t, p = el('div', 'gm-troph-pop');
  p.appendChild(el('span', 'ico', ico));
  const tx = el('div', 'tx');
  tx.appendChild(el('small', '', '🏆 trophy unlocked'));
  tx.appendChild(el('b', '', name));
  tx.appendChild(el('span', '', how + ' · ' + (rew.coins ? '+' + rew.coins + ' 🪙' : '+1 ' + PACKS[rew.pack].name)));
  p.appendChild(tx);
  document.body.appendChild(p);
  try { sfx('star'); gmJingle(true); } catch (x) { /* optional */ }
  setTimeout(() => { p.classList.add('out'); setTimeout(() => { p.remove(); gmTrophyQ.shift(); gmTrophyShow(); }, 450); }, 3200);
}
// the list: got ones in gold, the others with how far you are
function gmTrophiesEl() {
  const C = gmTrState(), ov = el('div', 'gm-ov in-list-ov'), card = el('div', 'gm-ov-card gm-troph-list');
  const x = el('button', 'cp-x', '×');
  const close = () => { ov.remove(); renderLevels(); };
  x.onclick = close;
  card.appendChild(x);
  const got = GM_TROPHIES.filter(t => C.troph[t[0]]).length;
  card.appendChild(el('h2', '', '🏆 trophies · ' + got + ' / ' + GM_TROPHIES.length));
  const grid = el('div', 'gm-troph-grid');
  for (const [id, ico, name, how, val, goal, rew] of GM_TROPHIES) {
    let v = 0;
    try { v = val(C); } catch (e) { v = 0; }
    const has = !!C.troph[id], t = el('div', 'gm-troph' + (has ? ' got' : ''));
    t.appendChild(el('span', 'ico', has ? ico : '🔒'));
    t.appendChild(el('b', '', name));
    t.appendChild(el('small', '', how));
    const bar = el('i', 'bar'), fill = el('i');
    fill.style.width = Math.min(100, (v / goal) * 100) + '%';
    bar.appendChild(fill);
    t.appendChild(bar);
    t.appendChild(el('small', 'rew', has ? '✓ done' : Math.min(v, goal) + ' / ' + goal + ' · ' + (rew.coins ? rew.coins + ' 🪙' : PACKS[rew.pack].name)));
    grid.appendChild(t);
  }
  card.appendChild(grid);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) close(); };
  return ov;
}
