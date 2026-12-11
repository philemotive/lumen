// typeahead: difficulty and the game layer. you choose how much help you get (easy, medium, hard),
// per subject and for the daily session. on top of the learning: a combo for clean answers, big
// tasks as boss fights, a chest at the end of a session, a medal for every day of the week and a
// daily xp goal. all of it rewards doing the work cleanly, none of it adds a clock.
'use strict';

/* ------------------------------------------------------------------ difficulty */
const LEVELS = [
  ['easy', 'easy', 'More help: choices first, the shape of the answer is free, smaller lessons. Big tasks name the tool.'],
  ['medium', 'medium', 'The normal way: try first, a nudge is free, the shape or the answer count as not known yet.'],
  ['hard', 'hard', 'No choosing, only doing. Every hint and every wrong key counts. Bigger lessons, x1.5 xp.'],
];
const DIFF_XP = { easy: 1, medium: 1.2, hard: 1.5 };
const DIFF_PASS = { easy: 0.6, medium: 0.7, hard: 0.85 };
// from which hint on a step counts as "not on your own": easy 3 (only the answer), medium 2 (the shape), hard 1 (any hint)
const DIFF_FAILHINT = { easy: 3, medium: 2, hard: 1 };
const DAY_GOAL = { easy: 150, medium: 250, hard: 400 };
const diffKey = s => 'diff.' + (DECKS[s] || s === 'typing' ? s : 'today');
function diffOf(s) {
  const v = lsGet(diffKey(s), 'medium');
  return DIFF_XP[v] ? v : 'medium';
}
const setDiff = (s, v) => lsSet(diffKey(s), v);
// the difficulty of a lesson: chosen when it starts. the daily session uses the one of today
function lessonDiff(o, deckName) {
  if (o && DIFF_XP[o.diff]) return o.diff;
  if (typeof SESSION !== 'undefined' && SESSION && !SESSION.subject) return diffOf('today');
  return diffOf(DECKS[deckName] ? deckName : 'today');
}
const cpPass = diff => DIFF_PASS[diff] || DIFF_PASS.medium;
// the segmented control: easy | medium | hard, with what it changes
function diffPicker(s, onChange) {
  const box = el('div', 'diff-pick');
  const cur = diffOf(s);
  const seg = el('div', 'seg-ctl diff-seg');
  for (const [id, name] of LEVELS) {
    const b = el('button', 'lv-' + id + (id === cur ? ' on' : ''), name);
    b.onclick = () => { setDiff(s, id); if (onChange) onChange(id); };
    seg.appendChild(b);
  }
  box.appendChild(el('span', 'lbl', 'difficulty'));
  box.appendChild(seg);
  box.appendChild(el('small', 'diff-says', LEVELS.find(l => l[0] === cur)[2]));
  return box;
}

/* ------------------------------------------------------------------ combo */
// clean answers in a row (right the first time, no shape, no answer) build a multiplier
const comboMult = n => (n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : 1);
const COMBO_STEPS = [0, 3, 6, 10];
function comboHit() {
  const before = comboMult(L.combo - 1);
  const m = comboMult(L.combo);
  L.comboXp = (L.comboXp || 0) + m * 2;
  if (m > before) L.comboUp = m;
}
function comboEl() {
  const n = L.combo || 0, m = comboMult(n);
  const box = el('span', 'ls-combo' + (m > 1 ? ' hot m' + m : '') + (L.comboUp ? ' up' : ''));
  box.title = 'clean answers in a row: ' + n + '. 3, 6 and 10 in a row raise the multiplier';
  box.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c.6 2.3 3.8 3.8 3.8 7.4A3.8 3.8 0 0 1 8 12.2a3.8 3.8 0 0 1-3.8-3.8c0-1.6.8-2.6 1.6-3.4.2 1.2.8 1.9 1.6 2.2C7 5.4 7.4 3 8 1z"/></svg>');
  box.appendChild(el('b', '', 'x' + m));
  const nxt = COMBO_STEPS.find(s => s > n);
  const pips = el('span', 'pips');
  if (nxt) {
    const from = COMBO_STEPS[COMBO_STEPS.indexOf(nxt) - 1];
    for (let i = from; i < nxt; i++) pips.appendChild(el('i', i < n ? 'on' : ''));
  } else pips.appendChild(el('em', '', 'max'));
  box.appendChild(pips);
  L.comboUp = 0;
  return box;
}

/* ------------------------------------------------------------------ boss fights: big tasks and checkpoints */
// every step you do on your own is a hit. a step with the shape or the answer is blocked.
// a checkpoint is beaten with enough hits (the line on the bar).
function bossEl(cur) {
  const m = cur.ex.mission, total = m.steps.filter(stepCard).length;
  const hits = cur.okSteps.filter(Boolean).length, blocked = cur.okSteps.length - hits;
  const need = m.checkpoint ? Math.ceil(cpPass(L.diff) * total) : null;
  const box = el('div', 'boss' + (m.checkpoint ? ' cp' : '') + (cur.hitAnim ? ' hit' : '') + (cur.done ? (need == null || hits >= need ? ' won' : ' lost') : ''));
  const head = el('div', 'boss-head');
  head.insertAdjacentHTML('beforeend', '<svg class="boss-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 4 5-1-1 5 3 3-4 2v5l-6-2-6 2v-5l-4-2 3-3-1-5 5 1z"/><circle cx="9.5" cy="11" r="1.3"/><circle cx="14.5" cy="11" r="1.3"/></svg>');
  const t = el('div', 'boss-t');
  t.appendChild(el('span', 'boss-tag', (m.checkpoint ? 'checkpoint · ' + SUBJ_NAME[m.deck] : 'boss task') + ' · ' + L.diff));
  t.appendChild(el('b', '', m.title));
  head.appendChild(t);
  head.appendChild(el('span', 'boss-hpn', cur.done ? (need == null || hits >= need ? 'defeated' : 'escaped') : (total - hits) + ' hp'));
  box.appendChild(head);
  const bar = el('div', 'boss-hp');
  for (let i = 0; i < total; i++) bar.appendChild(el('i', i < hits ? 'gone' : i < hits + blocked ? '' : 'left'));
  if (need != null) { const ln = el('b', 'boss-line'); ln.style.left = ((need / total) * 100) + '%'; ln.title = need + ' hits beat it'; bar.appendChild(ln); }
  box.appendChild(bar);
  box.appendChild(el('div', 'boss-sub', hits + (hits === 1 ? ' hit' : ' hits') + (blocked ? ' · ' + blocked + ' blocked (with help)' : '') + (need != null ? ' · beat it with ' + need + ' of ' + total + ' steps on your own' : ' · every step on your own is a hit')));
  if (cur.hitAnim) { box.appendChild(el('span', 'boss-dmg', '-1')); cur.hitAnim = false; }
  return box;
}

/* ------------------------------------------------------------------ the week and the day */
const dayResults = d => DB.results.filter(r => dn(r) === d);
// a medal for a day: bronze for practising, silver for a session at 75% or better, gold at 90% or better
function medalOf(d) {
  const rs = dayResults(d), real = rs.filter(r => !isBonus(r));
  if (!real.length) return null;
  const sess = rs.some(r => isBonus(r) && (r.mode === 'session' || r.mode === 'subject'));
  const ls = real.filter(r => r.sub === 'lesson' || r.unit === 'cpm');
  const acc = ls.length ? mean(ls.map(r => r.acc)) : mean(real.map(r => r.acc || 0));
  if (sess && acc >= 90) return 'gold';
  if (sess && acc >= 75) return 'silver';
  return 'bronze';
}
const xpOfDay = d => dayResults(d).reduce((s, r) => s + xpOf(r), 0);
function medalSvg(kind) {
  const col = { gold: '#f5c451', silver: '#c9d3df', bronze: '#d08a52' }[kind] || 'var(--line2)';
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h4l1 5-3 1zM17 2h-4l-1 5 3 1z" fill="' + col + '" opacity=".55"/><circle cx="12" cy="14.5" r="6.5" fill="' + col + '" fill-opacity="' + (kind ? '.22' : '0') + '" stroke="' + col + '" stroke-width="1.8"/>'
    + (kind ? '<path d="M12 11l1.1 2.3 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="' + col + '"/>' : '') + '</svg>';
}
// on today: the last seven days with their medals, and the xp goal of today as a ring
function weekEl() {
  const t = todayNum(), box = el('div', 'week');
  const days = el('div', 'week-days');
  for (let d = t - 6; d <= t; d++) {
    const m = medalOf(d), cell = el('div', 'wd' + (d === t ? ' today' : '') + (m ? ' ' + m : ''));
    const date = new Date((d + 0.5) * 86400000);
    cell.title = date.toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }) + ': ' + (m ? m + ' medal' : 'no practice');
    cell.insertAdjacentHTML('beforeend', medalSvg(m));
    cell.appendChild(el('span', '', date.toLocaleDateString('en', { weekday: 'narrow', timeZone: 'UTC' })));
    days.appendChild(cell);
  }
  box.appendChild(days);
  const goal = DAY_GOAL[diffOf('today')], xp = xpOfDay(t), pct = Math.min(1, xp / goal);
  const ring = el('div', 'goal-ring' + (pct >= 1 ? ' full' : ''));
  ring.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" stroke-dasharray="97.4" stroke-dashoffset="' + (97.4 * (1 - pct)).toFixed(1) + '"/></svg>';
  const lab = el('div', 'goal-t');
  lab.appendChild(el('b', '', xp + ' / ' + goal + ' xp'));
  lab.appendChild(el('span', '', pct >= 1 ? 'goal of the day reached' : 'goal of the day (' + diffOf('today') + ')'));
  ring.appendChild(lab);
  box.appendChild(ring);
  box.appendChild(el('small', 'week-help', 'Bronze: practised. Silver: a session at 75% right. Gold: a session at 90% right.'));
  return box;
}

/* ------------------------------------------------------------------ the chest at the end of a session */
// once per session kind and day: a little extra xp, more on hard and for a clean run, and the medal of the day
function openChest(subj) {
  const t = todayNum(), sub = subj || 'daily';
  if (DB.results.some(r => r.mode === 'chest' && r.sub === sub && dn(r) === t)) return;
  const diff = subj ? diffOf(subj) : diffOf('today');
  const rs = dayResults(t).filter(r => !isBonus(r) && r.sub === 'lesson');
  const acc = rs.length ? mean(rs.map(r => r.acc)) : 80, best = Math.max(0, ...rs.map(r => r.combo || 0));
  const roll = seeded(t * 131 + sub.length * 17)();
  const loot = Math.round((30 + roll * 40 + (acc >= 90 ? 30 : acc >= 75 ? 15 : 0) + Math.min(30, best * 2)) * DIFF_XP[diff]);
  bonus('chest', sub, loot);
  const ov = el('div', 'chest-ov');
  const card = el('div', 'chest-card');
  card.insertAdjacentHTML('beforeend', '<svg class="chest" viewBox="0 0 64 56" aria-hidden="true"><rect class="c-body" x="6" y="24" width="52" height="28" rx="5"/><path class="c-lid" d="M6 26v-8a10 10 0 0 1 10-10h32a10 10 0 0 1 10 10v8z"/><rect class="c-lock" x="28" y="22" width="8" height="10" rx="2"/><g class="c-rays"><path d="M32 2v-6M14 8l-4-4M50 8l4-4"/></g></svg>');
  card.appendChild(el('div', 'chest-k', (subj ? SUBJ_NAME[subj] + ' session' : 'daily session') + ' complete'));
  card.appendChild(el('h2', '', '+' + loot + ' xp from the chest'));
  const facts = el('div', 'chest-facts');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
  f(Math.round(acc) + '%', 'right in today’s lessons');
  f('x' + comboMult(best) + ' · ' + best, 'best combo today');
  f(String(streakDays()), streakDays() === 1 ? 'day in a row' : 'days in a row');
  f(diff, 'difficulty' + (DIFF_XP[diff] > 1 ? ' · x' + DIFF_XP[diff] + ' xp' : ''));
  card.appendChild(facts);
  const m = medalOf(t), med = el('div', 'chest-medal ' + (m || ''));
  med.insertAdjacentHTML('beforeend', medalSvg(m));
  med.appendChild(el('span', '', m ? 'Today: ' + m + ' medal.' + (m !== 'gold' ? ' ' + (m === 'bronze' ? 'A session at 75% right makes it silver.' : '90% right makes it gold.') : ' A perfect day.') : ''));
  card.appendChild(med);
  const b = el('button', 'btn primary', 'collect');
  b.onclick = () => { ov.remove(); renderLevel(); if (view === 'home') renderHome(); };
  card.appendChild(b);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) b.click(); };
  document.body.appendChild(ov);
  setTimeout(() => ov.classList.add('open'), 20);
  setTimeout(() => { try { b.focus(); } catch (e) { /* ignore */ } }, 60);
}
