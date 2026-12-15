// time learned: only active time counts. the tab is visible and you typed or clicked in the last minute
// (an open tab while you are away counts nothing). today and all time, and the last 7 days, on both homes.
const GM_IDLE = 60000, GM_TICK = 5000;
let gmLastInput = 0, gmTimeDirty = 0;
for (const ev of ['keydown', 'pointerdown', 'wheel', 'touchstart']) addEventListener(ev, () => { gmLastInput = Date.now(); }, { passive: true, capture: true });
// the stats count from a starting point: time, answers and right answers since then (the card progress itself is
// never touched). GM_STATS_V: raise it to start the stats over once (done once on purpose: "from now on")
const GM_STATS_V = 1;
function gmStatsReset(C) {
  C = C || gmState();
  let right = 0, tries = 0;
  for (const id of C.intro) { const v = C.cards[id]; if (v) { right += v[2] || 0; tries += v[3] || 0; } }
  C.tlog = { total: 0, days: {} };
  C.sbase = { at: Date.now(), qn: C.qn || 0, right, tries };
  // The baseline is for cumulative statistics. Today's answers, introductions
  // and graduations also drive the live schedule and must survive a reset.
  C.statsV = GM_STATS_V;
}
// the floor record (deepest floor, best score) starts over once too: raise GM_RECORD_V to do it again
const GM_RECORD_V = 1;
function gmTimeRec() {
  const C = gmState();
  if (C.statsV !== GM_STATS_V) { gmStatsReset(C); if (typeof gmSave === 'function') gmSave(); }
  if (C.recordV !== GM_RECORD_V) { C.runBest = { floor: 0, score: 0 }; C.recordV = GM_RECORD_V; if (typeof gmSave === 'function') gmSave(); }
  if (!C.tlog) C.tlog = { total: 0, days: {} };
  return C.tlog;
}
// Lumen has its own clock inside the same log: the same active time, counted only while the Lumen page is open
function gmLumenTime() { const T = gmTimeRec(); return (T.lumen ||= { total: 0, days: {} }); }
function gmTimeTick(T, d) {
  T.total += GM_TICK;
  T.days[d] = (T.days[d] || 0) + GM_TICK;
  // keep 90 days of history
  for (const k of Object.keys(T.days)) if (+k < d - 90) delete T.days[k];
}
setInterval(() => {
  try {
    if (document.hidden || !DB || !DB.hero || Date.now() - gmLastInput > GM_IDLE) return;
    const T = gmTimeRec(), d = typeof gmDayNow === 'function' ? gmDayNow() : Math.floor(Date.now() / 864e5);
    gmTimeTick(T, d);
    if (view === 'lumen') gmTimeTick(gmLumenTime(), d);
    if (++gmTimeDirty >= 12) { gmTimeDirty = 0; if (typeof gmSave === 'function') gmSave(); }   // save about once a minute
  } catch (e) { /* time is a nice-to-have */ }
}, GM_TICK);
addEventListener('visibilitychange', () => { if (document.hidden && gmTimeDirty && typeof gmSave === 'function') { gmTimeDirty = 0; try { gmSave(); } catch (e) { /* ignore */ } } });

const gmFmtTime = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); };
function gmTimeEl() {
  const C = gmState(), T = gmTimeRec(), d = typeof gmDayNow === 'function' ? gmDayNow() : Math.floor(Date.now() / 864e5);
  const D = typeof gmDayRec === 'function' ? gmDayRec() : { q: 0, ok: 0, newN: 0, grad: 0 };
  const box = el('div', 'tl');
  const col = (title, rows, extra) => {
    const c = el('div', 'tl-col');
    c.appendChild(el('div', 'tl-h', title));
    for (const [ico, big, small, tip] of rows) { const r = el('div', 'tl-r'); r.appendChild(el('span', 'i', ico)); r.appendChild(el('b', '', big)); r.appendChild(el('small', '', small)); if (tip) r.title = tip; c.appendChild(r); }
    if (extra) c.appendChild(extra);
    box.appendChild(c);
  };
  // today
  const acc = D.q ? Math.round((D.ok || 0) / D.q * 100) + '%' : '–';
  col('today', [
    ['⏱️', gmFmtTime(T.days[d] || 0), 'learned', 'active time: the tab is open and you did something in the last minute'],
    ['✍️', String(D.q || 0), 'answers · ' + acc + ' right'],
    ['✨', String(D.newN || 0), 'new cards started'],
    ['🎓', String(D.grad || 0), 'cards learned (3 right, spread out)'],
    ['🛟', String(D.saved || 0), 'cards saved from fading', 'due cards you still had: each one now lasts much longer'],
  ]);
  // all time
  let right = 0, tries = 0, known = 0;
  for (const id of C.intro) { const v = C.cards[id]; if (!v) continue; right += v[2] || 0; tries += v[3] || 0; if ((v[0] || 0) >= 2) known++; }
  const B = C.sbase || { qn: 0, right: 0, tries: 0, at: Date.now() };
  right = Math.max(0, right - B.right); tries = Math.max(0, tries - B.tries);
  const answers = Math.max(0, (C.qn || 0) - B.qn);
  const st = C.dstreak || {};
  // the last 7 days
  const week = el('div', 'tl-week');
  const days = []; for (let i = 6; i >= 0; i--) days.push([d - i, T.days[d - i] || 0]);
  const max = Math.max(5 * 60000, ...days.map(x => x[1]));
  for (const [k, ms] of days) {
    const b = el('div', 'tl-bar' + (k === d ? ' now' : ''));
    const fill = el('i'); fill.style.height = Math.max(ms ? 6 : 2, Math.round(ms / max * 100)) + '%'; b.appendChild(fill);
    b.appendChild(el('small', '', new Date((k + 0.5) * 864e5).toLocaleDateString('en', { weekday: 'narrow' })));
    b.title = gmFmtTime(ms);
    week.appendChild(b);
  }
  col('since ' + new Date(B.at).toLocaleDateString('en', { day: 'numeric', month: 'short' }), [
    ['⏱️', gmFmtTime(T.total), 'learned', 'active time since this counter exists'],
    ['✍️', answers.toLocaleString('en'), 'answers' + (tries ? ' · ' + Math.min(100, Math.round(right / tries * 100)) + '% right' : ''), 'since ' + new Date(B.at).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })],
    ['🧠', String(known), 'cards that sit (memory of 5+ days) of ' + C.intro.length],
    ['🔥', String(st.best || 0), 'best streak' + (C.runBest && C.runBest.floor ? ' · deepest floor ' + C.runBest.floor : '')],
  ], week);
  return box;
}
