// the lobby: the first thing you see in root. one hero (your figure), one goal for today (the ring), one big
// button (the descent). everything else folds away under it.
//
//   the figure      your level is the one that counts: it grows with what you learn and play. the next form is a
//                   dark silhouette until you reach it (the pokédex trick: a gap you want to close)
//   the ring        today's goal (GM_DAY_GOAL answers) fills like duolingo's: full, the streak is safe
//   the welcome     the first time you open root on a day: where your streak stands and what waits
const GM_TIER_HUE = [190, 160, 130, 95, 45, 25, 330, 280, 250, 210];
const gmTierHue = lv => GM_TIER_HUE[Math.min(GM_TIER_HUE.length - 1, Math.floor((lv - 1) / 10))];

function gmRingEl(frac, cls) {
  const r = 34, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  const w = el('div', 'lo-ring' + (cls ? ' ' + cls : ''));
  w.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 80 80" aria-hidden="true"><circle class="bg" cx="40" cy="40" r="' + r + '"/><circle class="fg" cx="40" cy="40" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - f)).toFixed(1) + '" style="--c:' + c.toFixed(1) + '"/></svg>');
  return w;
}

function gmLobbyEl() {
  const C = gmState();
  const xp = typeof gmXp === 'function' ? gmXp() : 0, L = gmXpLevel(xp), e = gmEvoOf(L.lv), nx = gmEvoNext(L.lv);
  const box = el('section', 'lo');
  box.style.setProperty('--hue', gmTierHue(L.lv));
  // the figure
  const fig = el('div', 'lo-fig');
  fig.appendChild(el('div', 'lo-aura'));
  const ico = el('div', 'lo-ico', e[1]);
  ico.style.setProperty('--s', gmEvoScale(L.lv).toFixed(2));
  fig.appendChild(ico);
  fig.appendChild(el('div', 'lo-floor'));
  fig.title = 'your figure: it evolves with every level (99 forms). xp: a right answer 1, written 3, a card that levels up 5, a card learned 25, a floor 10 (elite 20, boss 40)';
  box.appendChild(fig);
  // name, level, xp
  const mid = el('div', 'lo-mid');
  mid.appendChild(el('small', 'lo-k', 'root · your figure'));
  const h = el('div', 'lo-name');
  h.appendChild(el('b', '', e[2]));
  h.appendChild(el('span', 'lo-lv', 'Lv ' + L.lv));
  mid.appendChild(h);
  const bar = el('div', 'lo-bar'), fill = el('i');
  const pct = L.max ? 100 : Math.round(L.into / L.need * 100);
  fill.style.setProperty('--w', pct + '%');
  bar.appendChild(fill);
  mid.appendChild(bar);
  const sub = el('div', 'lo-sub');
  sub.appendChild(el('span', '', L.max ? 'every form found · ' + xp.toLocaleString('en') + ' xp' : (L.need - L.into).toLocaleString('en') + ' xp to Lv ' + (L.lv + 1)));
  if (nx) { const n = el('span', 'lo-next'); n.appendChild(document.createTextNode('next form ')); n.appendChild(el('i', 'lo-sil', nx[1])); n.title = 'Lv ' + nx[0] + ': a secret until you get there'; sub.appendChild(n); }
  mid.appendChild(sub);
  // the wallet
  const wal = el('div', 'lo-wal');
  const pill = (ico, v, tip, on) => { const p = el(on ? 'button' : 'span', 'lo-pill' + (on ? ' click' : '')); p.appendChild(el('i', '', ico)); p.appendChild(el('b', '', typeof v === 'number' ? v.toLocaleString('en') : v)); p.title = tip; if (on) p.onclick = on; wal.appendChild(p); return p; };
  pill('🪙', C.coins, 'silver: for packs and the shop. runs pay it at the end');
  if (C.gold) pill('🟡', C.gold, 'gold: rare, from deep floors and flawless play');
  if (C.shards) pill('✨', C.shards, 'shards: from doubles in packs');
  if (typeof gmShopOpen === 'function') pill('🛒', 'shop', 'the card shop', () => { C.shopSeen = C.plays; gmShopOpen(); });
  const np = Object.values(C.packs || {}).reduce((a, b) => a + b, 0);
  if (np) pill('🎁', np + ' to open', 'your packs', gmShelf).classList.add('glow');
  mid.appendChild(wal);
  box.appendChild(mid);
  // today: the ring
  const T = gmDayRec(), st = gmDayStreak(), q = Math.min(T.q || 0, GM_DAY_GOAL);
  const day = el('div', 'lo-day' + (st.done ? ' done' : ''));
  const ring = gmRingEl(q / GM_DAY_GOAL, st.done ? 'done' : '');
  const inner = el('div', 'lo-ring-in');
  inner.appendChild(el('span', 'f', st.done ? '🔥' : st.n ? '🔥' : '🌱'));
  inner.appendChild(el('b', '', String(st.n)));
  ring.appendChild(inner);
  day.appendChild(ring);
  const dt = el('div', 'lo-day-t');
  dt.appendChild(el('b', '', st.done ? 'streak safe' : (GM_DAY_GOAL - q) + ' to go'));
  dt.appendChild(el('small', '', st.done ? (st.n === 1 ? '1 day' : st.n + ' days') + ' in a row' + (st.freeze ? ' · 🧊×' + st.freeze : '') : q + '/' + GM_DAY_GOAL + ' answers today' + (st.n ? ' · keeps your ' + st.n + '-day streak' : '')));
  day.appendChild(dt);
  day.title = 'a day counts with ' + GM_DAY_GOAL + ' answers (any mode). every 7 days in a row: a 🧊 freeze that saves the streak on a day you miss';
  box.appendChild(day);
  return box;
}

// the first visit of the day: a short welcome. what your streak does, what waits, one button
function gmWelcome() {
  const C = gmState(), d = gmDayNow();
  if (C.welcomed === d || !C.intro || C.intro.length < 6) return;
  const first = C.welcomed == null;
  C.welcomed = d;
  gmSave();
  if (first) return;   // nothing to welcome back from yet
  const st = gmDayStreak(), due = typeof gmDueCount === 'function' ? gmDueCount() : 0, room = typeof gmDayRoom === 'function' ? gmDayRoom() : 0;
  const lc = typeof gmLrnCounts === 'function' ? gmLrnCounts() : { sleep: 0 };
  const ov = el('div', 'wb-ov'), card = el('div', 'wb');
  const xp = gmXp(), L = gmXpLevel(xp), e = gmEvoOf(L.lv);
  card.style.setProperty('--hue', gmTierHue(L.lv));
  card.appendChild(el('div', 'wb-ico', e[1]));
  card.appendChild(el('small', 'wb-k', new Date(gmNow()).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })));
  card.appendChild(el('h2', '', st.n ? '🔥 ' + st.n + '-day streak' : 'A new day.'));
  card.appendChild(el('p', 'wb-p', st.n ? GM_DAY_GOAL + ' answers today make it ' + (st.n + 1) + '.' + (st.freeze ? ' 🧊 ×' + st.freeze + ' freeze in your pocket.' : '') : 'Start a streak: ' + GM_DAY_GOAL + ' answers today.'));
  const list = el('div', 'wb-list');
  const row = (ico, b, s) => { const r = el('div', 'wb-r'); r.appendChild(el('span', 'i', ico)); const t = el('div'); t.appendChild(el('b', '', b)); t.appendChild(el('small', '', s)); r.appendChild(t); list.appendChild(r); };
  if (lc.sleep) row('🌙', lc.sleep + ' card' + (lc.sleep > 1 ? 's' : '') + ' slept on it', 'learned yesterday: the check after a night shows if it stuck');
  if (due) row('📚', due + ' card' + (due > 1 ? 's' : '') + ' to refresh', 'right before you forget them: the moment it counts most');
  if (room) row('✨', room + ' new card' + (room > 1 ? 's' : '') + ' waiting', 'a little every day: they come in the run, one at a time');
  if (!lc.sleep && !due && !room) row('🧘', 'nothing urgent', 'a calm day: dive for the record');
  // the time of day: new cards in the evening ride on the night's sleep, the morning is for the check
  { const h = new Date(gmNow()).getHours();
    if (h >= 19 && room) row('🌙', 'a good time for new cards', 'what you learn in the evening gets consolidated in the night. tomorrow\'s check shows it');
    else if (h < 11 && lc.sleep) row('🌅', 'the morning check', 'yesterday\'s cards right after the night: the best test that they stuck'); }
  card.appendChild(list);
  { const wk = gmWeekEl(); if (wk) card.appendChild(wk); }
  const go = el('button', 'btn primary big wb-go', (C.run ? '⛏️ continue the descent' : '⛏️ into the descent') + ' ⏎');
  const close = () => { document.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => ov.remove(), 220); };
  const key = ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); close(); C.run ? gmRunContinue() : gmRunStart(); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); } };
  go.onclick = () => { close(); C.run ? gmRunContinue() : gmRunStart(); };
  card.appendChild(go);
  const later = el('button', 'wb-later', 'look around first');
  later.onclick = close;
  card.appendChild(later);
  ov.appendChild(card);
  ov.onclick = ev => { if (ev.target === ov) close(); };
  document.addEventListener('keydown', key, true);
  document.body.appendChild(ov);
  if (typeof sfx === 'function') sfx('star');
}

// the end of a run: what it did for your figure. the bar fills from where you started to where you are,
// a new form is shown big, and the next goal is one line (a goal you can see is a goal you chase)
function gmXpRecapEl(done) {
  if (!done || done.xp0 == null || typeof gmXp !== 'function') return el('span');
  const now = gmXp(), gain = Math.max(0, now - done.xp0);
  const L0 = gmXpLevel(done.xp0), L1 = gmXpLevel(now), e0 = gmEvoOf(L0.lv), e1 = gmEvoOf(L1.lv);
  const box = el('div', 'xr');
  box.style.setProperty('--hue', gmTierHue(L1.lv));
  const fig = el('div', 'xr-fig');
  if (L1.lv > L0.lv) { fig.appendChild(el('span', 'xr-old', e0[1])); fig.appendChild(el('span', 'xr-arrow', '→')); }
  fig.appendChild(el('span', 'xr-ico', e1[1]));
  box.appendChild(fig);
  const t = el('div', 'xr-t');
  const h = el('div', 'xr-h');
  h.appendChild(el('b', 'xr-gain', '+' + gain.toLocaleString('en') + ' xp'));
  h.appendChild(el('span', '', L1.lv > L0.lv ? 'evolved: ' + e1[2] + ' · Lv ' + L1.lv : e1[2] + ' · Lv ' + L1.lv));
  t.appendChild(h);
  const bar = el('div', 'xr-bar'), fill = el('i');
  const p0 = L1.lv > L0.lv ? 0 : (L0.max ? 100 : L0.into / L0.need * 100), p1 = L1.max ? 100 : L1.into / L1.need * 100;
  fill.style.setProperty('--a', p0.toFixed(1) + '%'); fill.style.setProperty('--b', p1.toFixed(1) + '%');
  bar.appendChild(fill);
  t.appendChild(bar);
  // the next goal
  const goals = [];
  if (done.rlv > 1) goals.push('your hero reached ⭐ ' + done.rlv);
  if (!L1.max) goals.push('Lv ' + (L1.lv + 1) + ' in ' + (L1.need - L1.into) + ' xp (about ' + Math.max(1, Math.ceil((L1.need - L1.into) / 3)) + ' written answers)');
  const best = (gmState().runBest || {}).floor || 0;
  if (done.floor > (done.best0 || 0)) goals.push('🏆 new record: floor ' + done.floor + (done.best0 ? ' (was ' + done.best0 + ')' : ''));
  else if (best) goals.push('your record is floor ' + best + (done.floor < best ? ': ' + (best - done.floor) + ' more next time' : ''));
  t.appendChild(el('small', 'xr-goal', goals.join(' · ')));
  box.appendChild(t);
  if (L1.lv > L0.lv && typeof sfx === 'function') setTimeout(() => sfx('level'), 700);
  return box;
}

// today's goal reached in a fight: a flame that rises over the stage for a moment
function gmStreakFx(n) {
  const fx = el('div', 'sk-fx');
  fx.appendChild(el('div', 'sk-ico', '🔥'));
  fx.appendChild(el('b', '', n === 1 ? 'streak started' : n + ' days in a row'));
  fx.appendChild(el('small', '', 'today\'s goal done · the streak is safe'));
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 2600);
}

// loot: what a room gave, popping in one by one (each with its own little sound), then it goes by itself
function gmLootPop(title, got) {
  const old = document.querySelector('.lp'); if (old) old.remove();
  const box = el('div', 'lp');
  box.appendChild(el('small', 'lp-k', '✓ ' + title));
  const row = el('div', 'lp-row');
  got.forEach((g, i) => {
    const it = el('span', 'lp-it' + (/[🎁⭐]|^[^+]/u.test(g) && !/^\+/.test(g) ? ' rare' : ''), g);
    it.style.animationDelay = (0.12 + i * 0.16) + 's';
    row.appendChild(it);
    setTimeout(() => { if (typeof sfx === 'function') sfx(i === got.length - 1 && !/^\+/.test(g) ? 'star' : 'coin'); }, 120 + i * 160);
  });
  box.appendChild(row);
  box.onclick = () => box.remove();
  document.body.appendChild(box);
  setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 300); }, 1500 + got.length * 160);
}

// who are you this run? three heroes to pick from (brotato's character select), or the dice. each one shows your
// deepest floor with it, so there is always one more hero to take deeper
function gmHeroPick(done) {
  const C = gmState(), keys = shuffle(Object.keys(GM_RUNHEROES)).slice(0, 3), best = C.heroBest || {};
  const old = document.querySelector('.hk-ov'); if (old) old.remove();
  const ov = el('div', 'hk-ov'), card = el('div', 'hk');
  card.appendChild(el('small', 'hk-k', '⛏️ a new descent'));
  card.appendChild(el('h2', '', 'Who goes down this time?'));
  const row = el('div', 'hk-row');
  let closed = false;
  const go = k => { if (closed) return; closed = true; document.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => ov.remove(), 200); if (typeof sfx === 'function') sfx('star'); done(k); };
  keys.forEach((k, i) => {
    const H = GM_RUNHEROES[k], b = el('button', 'hk-hero');
    b.style.animationDelay = (i * 0.08) + 's';
    b.appendChild(el('span', 'hk-n', String(i + 1)));
    b.appendChild(el('div', 'hk-ico', H[0]));
    b.appendChild(el('b', '', H[1]));
    b.appendChild(el('span', 'hk-what', H[2]));
    b.appendChild(el('small', 'hk-best', best[k] ? '⛏️ best: floor ' + best[k] : '✨ never played'));
    b.onclick = () => go(k);
    row.appendChild(b);
  });
  card.appendChild(row);
  // the focus of the run: mixed, or one subject (its cards three times as often). the weakest of the last run is marked
  const decks = GM_DECKS.filter(d => C.intro.some(id => { const c = gmCard(id); return c && c.deck === d; }));
  if (decks.length >= 2) {
    const fr = el('div', 'hk-focus'), weak = C.lastRun && C.lastRun.weak;
    fr.appendChild(el('span', 'hk-fl', '🎯 focus'));
    const chip = (d, label) => {
      const b = el('button', 'hk-fc' + ((C.runFocus || null) === d ? ' on' : '') + (d && d === weak ? ' weak' : ''), label);
      if (d && d === weak) b.title = 'your weakest subject in the last run';
      b.onclick = e => { e.stopPropagation(); C.runFocus = d; fr.querySelectorAll('.hk-fc').forEach(x => x.classList.remove('on')); b.classList.add('on'); gmSave(); };
      fr.appendChild(b);
    };
    chip(null, 'mixed');
    for (const d of decks) chip(d, SUBJ_ICO[d] + ' ' + SUBJ_NAME[d] + (d === weak ? ' · weakest' : ''));
    card.appendChild(fr);
  }
  const dice = el('button', 'hk-dice', '🎲 surprise me (r)');
  dice.onclick = () => go(null);
  card.appendChild(dice);
  card.appendChild(el('small', 'hk-keys', '1 2 3 picks · enter takes the first · esc goes back'));
  const key = e => {
    if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); go(keys[+e.key - 1]); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(keys[0]); }
    else if (e.key === 'r') { e.preventDefault(); e.stopPropagation(); go(null); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closed = true; document.removeEventListener('keydown', key, true); ov.remove(); }
  };
  document.addEventListener('keydown', key, true);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) { closed = true; document.removeEventListener('keydown', key, true); ov.remove(); } };
  document.body.appendChild(ov);
}

// your memory as a mosaic: one stone per card, by subject, coloured by its level. a card you are about to forget
// glows, a card still in its learning steps sparkles. click a stone: the card page
function gmMemMapEl() {
  const C = gmState(), cards = C.intro.map(id => gmCard(id)).filter(c => c && !c.trap);
  if (cards.length < 6) return null;
  const box = el('section', 'mm');
  const head = el('div', 'mm-h');
  head.appendChild(el('b', '', '🧠 your memory'));
  const byLv = [0, 0, 0, 0, 0, 0, 0];
  for (const c of cards) byLv[Math.min(6, gmBox(c))]++;
  const strong = byLv[3] + byLv[4] + byLv[5] + byLv[6];
  head.appendChild(el('small', '', cards.length + ' cards · ' + strong + ' strong (memory 10+ days) · ' + (byLv[0] + byLv[1]) + ' still young'));
  box.appendChild(head);
  const grid = el('div', 'mm-g');
  for (const d of GM_DECKS) {
    const cs = cards.filter(c => c.deck === d).sort((a, b) => gmBox(b) - gmBox(a));
    if (!cs.length) continue;
    const row = el('div', 'mm-row');
    row.appendChild(el('span', 'mm-d', SUBJ_ICO[d] + ' ' + SUBJ_NAME[d]));
    const st = el('div', 'mm-st');
    for (const c of cs) {
      const lv = gmBox(c), b = el('button', 'mm-s l' + Math.min(6, lv));
      if (typeof gmLrnIs === 'function' && gmLrnIs(c.id)) b.classList.add('learn');
      else if (gmReady(c) >= 1) b.classList.add('due');
      b.title = c.keys + ' · Lv ' + (lv + 1) + (b.classList.contains('learn') ? ' · learning' : b.classList.contains('due') ? ' · due: about to fade' : '');
      b.onclick = () => gmCardPage(c);
      st.appendChild(b);
    }
    row.appendChild(st);
    const strongN = cs.filter(c => gmBox(c) >= 3).length, pc = Math.round(strongN / cs.length * 100);
    // a subject crosses 80% strong for the first time: a medal moment (long-term memory, not a quick win)
    if (pc >= 80 && cs.length >= 8) { C.subjMedal = C.subjMedal || {}; if (!C.subjMedal[d]) { C.subjMedal[d] = Date.now(); C.coins += 300; gmSave(); if (typeof gmTrophyPop === 'function') setTimeout(() => gmTrophyPop('🏅', SUBJ_NAME[d] + ' mastered', '80% of your ' + SUBJ_NAME[d] + ' cards hold for 10+ days', { coins: 300 }), 600); } }
    const pe = el('span', 'mm-pc' + (pc >= 80 ? ' gold' : pc >= 50 ? ' mid' : ''), (pc >= 80 ? '🏅 ' : '') + pc + '%');
    pe.title = strongN + ' of ' + cs.length + ' ' + SUBJ_NAME[d] + ' cards are strong (memory of 10+ days)' + (pc < 80 ? '. 🏅 at 80%' : '');
    row.appendChild(pe);
    grid.appendChild(row);
  }
  box.appendChild(grid);
  const lg = el('div', 'mm-lg');
  lg.appendChild(el('span', '', 'young'));
  for (let i = 0; i <= 6; i++) lg.appendChild(el('i', 'mm-s l' + i));
  lg.appendChild(el('span', '', 'months'));
  lg.appendChild(el('i', 'mm-s l2 due'));
  lg.appendChild(el('span', '', 'due'));
  box.appendChild(lg);
  return box;
}

// the run by subject: where you are strong, where it still hurts (knowing what you do not know is half of it)
function gmSubjEl(subj) {
  const ks = Object.keys(subj || {}).filter(k => subj[k][1] >= 2);
  if (ks.length < 2) return null;
  const box = el('div', 'rsj');
  box.appendChild(el('b', 'rsj-h', '🎯 this run by subject'));
  ks.sort((a, b) => subj[a][0] / subj[a][1] - subj[b][0] / subj[b][1]);
  for (const k of ks) {
    const [r, n] = subj[k], p = Math.round(r / n * 100);
    const row = el('div', 'rsj-r' + (p < 75 ? ' weak' : p >= 95 ? ' strong' : ''));
    row.appendChild(el('span', 'rsj-n', (SUBJ_ICO[k] || '') + ' ' + (SUBJ_NAME[k] || k)));
    const bar = el('i'), f = el('b'); f.style.setProperty('--w', p + '%'); bar.appendChild(f); row.appendChild(bar);
    row.appendChild(el('span', 'rsj-p', p + '% · ' + r + '/' + n));
    box.appendChild(row);
  }
  const w = ks[0], wp = Math.round(subj[w][0] / subj[w][1] * 100);
  if (wp < 80) box.appendChild(el('small', 'rsj-tip', '→ ' + SUBJ_NAME[w] + ' needs you most. its missed cards come first next run, and the coach puts it into today\'s mini project'));
  return box;
}

// the last 7 days, summed (the days that ended, plus today so far)
function gmWeek() {
  const C = gmState(), d = gmDayNow(), H = C.hist || {}, T = gmDayRec(), tl = (C.tlog && C.tlog.days) || {};
  const w = { q: 0, ok: 0, grad: 0, saved: 0, days: 0, ms: 0 };
  for (let k = d - 6; k <= d; k++) {
    const x = k === d ? T : H[k];
    w.ms += tl[k] || 0;
    if (!x) continue;
    w.q += x.q || 0; w.ok += x.ok || 0; w.grad += x.grad || 0; w.saved += x.saved || 0;
    if ((x.q || 0) > 0) w.days++;
  }
  return w;
}
function gmWeekEl() {
  const w = gmWeek();
  if (!w.q) return null;
  const box = el('div', 'wk');
  box.appendChild(el('small', 'wk-k', 'your last 7 days'));
  const row = el('div', 'wk-row');
  const f = (big, small) => { const x = el('div', 'wk-f'); x.appendChild(el('b', '', big)); x.appendChild(el('small', '', small)); row.appendChild(x); };
  f(w.days + '/7', 'days');
  if (w.ms) f(typeof gmFmtTime === 'function' ? gmFmtTime(w.ms) : Math.round(w.ms / 60000) + ' min', 'learned');
  f(w.q.toLocaleString('en'), 'answers · ' + Math.round(w.ok / w.q * 100) + '%');
  if (w.grad) f(String(w.grad), 'cards learned');
  if (w.saved) f(String(w.saved), '🛟 saved');
  box.appendChild(row);
  return box;
}

// the bestiary: every monster of the nine worlds. beaten ones show (with how often), the rest are shadows
function gmBestiaryEl() {
  const C = gmState(), K = C.kills || {};
  const box = el('div', 'bt');
  let seen = 0, all = 0;
  for (const st of GM_STRATA) {
    const row = el('div', 'bt-w');
    const any = st.foes.some(f => K[f[0]]) || K[st.boss[0]];
    row.appendChild(el('span', 'bt-wn', any ? st.ico + ' ' + st.name : '❔ ???'));
    const list = el('div', 'bt-l');
    for (const [name, ico, boss] of st.foes.map(f => [f[0], f[1], false]).concat([[st.boss[0], st.boss[1], true]])) {
      all++;
      const n = K[name] || 0;
      if (n) seen++;
      const m = el('div', 'bt-m' + (n ? '' : ' bt-un') + (boss ? ' bt-boss' : ''));
      m.appendChild(el('span', 'i', ico));
      m.appendChild(el('b', '', n ? name : '???'));
      m.appendChild(el('small', '', n ? '× ' + n : boss ? 'guardian' : ''));
      list.appendChild(m);
    }
    row.appendChild(list);
    box.appendChild(row);
  }
  box.insertBefore(el('div', 'bt-h', '📖 bestiary · ' + seen + ' / ' + all + ' beaten'), box.firstChild);
  return box;
}

// what is new (once): so a new room or a new rule is never a surprise you have to work out
const GM_NEWS_V = 'descent-2';
function gmNewsEl() {
  const C = gmState();
  if (C.newsSeen === GM_NEWS_V) return null;
  const box = el('section', 'nw');
  const h = el('div', 'nw-h');
  h.appendChild(el('b', '', '✨ new in the descent'));
  const x = el('button', 'btn small', 'got it');
  x.onclick = () => { C.newsSeen = GM_NEWS_V; gmSave(); box.remove(); };
  h.appendChild(x);
  box.appendChild(h);
  const list = el('div', 'nw-l');
  for (const [ico, t, s] of [
    ['🦸', 'pick your hero', 'three heroes before every run, and a 🎯 focus on one subject'],
    ['⭐', 'your hero levels up', 'learning gives run xp: pick 1 of 3 upgrades, the figure puts on gear'],
    ['💻', 'terminal rooms', 'a real job, step by step, written from memory'],
    ['🔮', 'oracle & 🦆 duck', 'what does it do? explain it out loud. no damage'],
    ['✍️', 'write it once', 'after a miss: the answer hides, you write it from memory'],
    ['↻', 'revenge in two steps', 'a miss comes back on the same floor, then once more later'],
    ['👻', 'fading cards', 'see which card is about to slip, and 🛟 save it'],
    ['🪙', 'run coins & reroll', 'the shop is a real choice now'],
  ]) { const r = el('div', 'nw-r'); r.appendChild(el('span', 'i', ico)); const t2 = el('div'); t2.appendChild(el('b', '', t)); t2.appendChild(el('small', '', s)); r.appendChild(t2); list.appendChild(r); }
  box.appendChild(list);
  box.appendChild(el('small', 'nw-f', 'everything in detail: info, the descent part'));
  return box;
}
