// typeahead: the numbers under the recap, only once the daily session is done: today run by run, every
// 60 second test with the climb of your record, your keyboard lit by how safe each key is, and the totals.
'use strict';

const DayStats = (() => {
  const isRun = r => !r.unit && !r.game && r.wpm > 0 && r.acc > 0 && r.duration > 0;
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  function totals(rs) {
    const sum = f => rs.reduce((s, r) => s + (f(r) || 0), 0);
    const keys = sum(r => r.keystrokes), misses = sum(r => r.errors);
    return { tests: rs.length, sec: sum(r => r.duration), words: Math.round(sum(r => r.chars && r.chars[0]) / 5), keys, misses, per: misses ? Math.round(keys / misses) : 0 };
  }
  function build(results, day, dayOf) {
    const all = results.filter(isRun).sort((a, b) => a.ts - b.ts), now = all.filter(r => dayOf(r) === day);
    if (!now.length) return null;
    // the record so far, test by test: it only ever goes up
    let top = 0;
    const minutes = all.filter(r => r.mode === 'time' && r.sub === '60s').map(r => { const rec = r.wpm > top; top = Math.max(top, r.wpm); return { wpm: r.wpm, acc: r.acc, day: dayOf(r), today: dayOf(r) === day, top, rec }; });
    return { runs: now, mean: avg(now.map(r => r.wpm)), today: totals(now), all: Object.assign(totals(all), { days: new Set(all.map(dayOf)).size }), minutes, best: top };
  }
  // keys: { letter: [hits, misses] }. safe 1 = your cleanest key, 0 = the one you miss most, null = too few presses
  function keySafety(keys, rows, min = 30) {
    const rate = {};
    for (const c of rows.join('')) { const v = keys[c]; if (v && v[0] >= min) rate[c] = v[1] / v[0]; }
    const vals = Object.values(rate), lo = Math.min(...vals), hi = Math.max(...vals);
    return rows.map(row => [...row].map(k => ({ k, rate: k in rate ? rate[k] : null, safe: k in rate ? (hi > lo ? 1 - (rate[k] - lo) / (hi - lo) : 1) : null })));
  }
  return { build, keySafety };
})();

/* ------------------------------------------------------------------ on the Today page */
function dayStatsEl() {
  if (!sessionDoneReal()) return null;
  const s = DayStats.build(DB.results, todayNum(), dn);
  if (!s) return null;
  const num = v => Math.round(v).toLocaleString('en');
  const span = sec => { const m = Math.round(sec / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  const clock = ts => new Date(ts).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false });
  const runName = r => (r.mode === 'code' ? 'code' : r.sub === 'story' ? 'story' : Recap.nameOf(r));
  const box = el('section', 'ds');
  box.setAttribute('aria-label', 'Your numbers');

  // the same tooltip for mouse and keyboard
  const tip = $('#tip');
  const hint = (node, text) => {
    const show = () => {
      tip.textContent = text;
      tip.classList.remove('rich');
      tip.classList.add('on');
      const b = node.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px';
      tip.style.top = Math.max(8, b.top - tip.offsetHeight - 8) + 'px';
    };
    node.tabIndex = 0;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', text);
    node.onmouseenter = node.onfocus = show;
    node.onmouseleave = node.onblur = hideTip;
  };
  const card = (cls, title, sub) => { const c = el('div', 'ds-card ' + cls); c.appendChild(el('h3', '', title)); if (sub) c.appendChild(el('p', 'ds-sub', sub)); box.appendChild(c); return c; };
  const figures = (host, list) => {
    const f = el('div', 'ds-figs');
    for (const [label, value, note] of list) { const x = el('div'); x.appendChild(el('span', '', label)); x.appendChild(el('b', '', value)); if (note) x.appendChild(el('small', '', note)); f.appendChild(x); }
    host.appendChild(f);
  };

  /* today, run by run */
  const top = Math.max(...s.runs.map(r => r.wpm)), cap = top * 1.12, pos = v => (v / cap) * 100 + '%';
  const c1 = card('ds-runs', 'Today, run by run', 'Speed of each run in wpm, in the order you typed them.');
  const plot = el('div', 'ds-bars');
  const line = el('div', 'ds-avg');
  line.style.bottom = pos(s.mean);
  let marked = false;
  for (const r of s.runs) {
    const slot = el('div', 'ds-slot'), bar = el('i', r.wpm === top ? 'ds-peak' : '');
    bar.style.height = pos(r.wpm);
    if (r.wpm === top && !marked) { marked = true; bar.appendChild(el('b', '', String(Math.round(r.wpm)))); }
    slot.appendChild(bar);
    hint(slot, clock(r.ts) + ' · ' + runName(r) + ' · ' + Math.round(r.wpm) + ' wpm · ' + r1(r.acc) + '% accuracy');
    plot.appendChild(slot);
  }
  plot.appendChild(line);
  c1.appendChild(plot);
  const foot = el('div', 'ds-foot');
  foot.appendChild(el('span', '', clock(s.runs[0].ts)));
  foot.appendChild(el('span', 'avg', 'average ' + Math.round(s.mean) + ' wpm'));
  foot.appendChild(el('span', '', clock(s.runs[s.runs.length - 1].ts)));
  c1.appendChild(foot);
  const xp = DB.results.filter(r => dn(r) === todayNum()).reduce((a, r) => a + xpOf(r), 0);
  figures(c1, [['Runs', num(s.today.tests)], ['Words', num(s.today.words)], ['Keys per mistake', s.today.per ? num(s.today.per) : 'no mistakes', s.all.per ? 'all time ' + num(s.all.per) : ''], ['XP today', num(xp)]]);

  /* the keyboard */
  const c2 = card('ds-keys', 'Your keyboard, all time', 'The greener a key, the more reliably you hit it.');
  const rows = DayStats.keySafety(DB.keys, (KB_ROWS[lsGet('layout', 'qwerty')] || KB_ROWS.qwerty).slice(1).map(row => row.replace(/[^a-z]/g, ''))), kb = el('div', 'ds-kb');
  const weak = rows.flat().filter(k => k.rate != null).sort((a, b) => b.rate - a.rate).slice(0, 3);
  for (const row of rows) {
    const line = el('div');
    for (const k of row) {
      const x = el('span', (k.safe == null ? 'off' : '') + (weak.includes(k) ? ' weak' : ''), k.k);
      if (k.safe != null) x.style.setProperty('--safe', Math.round(6 + k.safe * 46) + '%');
      hint(x, k.safe == null ? k.k + ': not enough presses yet' : k.k + ': ' + r1(k.rate * 100) + '% missed, ' + num(DB.keys[k.k][0]) + ' presses');
      line.appendChild(x);
    }
    kb.appendChild(line);
  }
  c2.appendChild(kb);
  if (weak.length) c2.appendChild(el('p', 'ds-note', 'Outlined: the keys you miss most, ' + weak.map(k => k.k + ' (' + r1(k.rate * 100) + '%)').join(', ') + '.'));

  /* every 60 second test */
  if (s.minutes.length >= 2) {
    const gap = goalWpm() - s.best, M = s.minutes;
    const c3 = card('ds-climb', 'Every 60 second test', 'Your record stands at ' + r1(s.best) + ' wpm. ' + (gap > 0 ? Math.ceil(gap) + ' more to your goal of ' + goalWpm() + '.' : 'Goal of ' + goalWpm() + ' reached.'));
    const lo = Math.floor((Math.min(...M.map(m => m.wpm)) - 2) / 10) * 10, hi = Math.ceil((s.best + 2) / 10) * 10;
    const X = i => ((i + 0.5) / M.length) * 100, Y = v => 100 - ((v - lo) / (hi - lo)) * 100;
    const area = el('div', 'ds-plot');
    for (let v = lo; v <= hi; v += 10) { const g = el('div', 'ds-grid'); g.style.top = Y(v) + '%'; g.appendChild(el('span', '', String(v))); area.appendChild(g); }
    const svg = S('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    svg.appendChild(S('path', { d: M.map((m, i) => (i ? 'H' + X(i) + 'V' : 'M' + X(i) + ' ') + Y(m.top)).join(''), 'vector-effect': 'non-scaling-stroke' }));
    area.appendChild(svg);
    M.forEach((m, i) => {
      const d = el('span', 'ds-dot' + (m.today ? ' today' : ''));
      d.style.left = X(i) + '%';
      d.style.top = Y(m.wpm) + '%';
      hint(d, dayLabel(m.day) + ' · ' + r1(m.wpm) + ' wpm · ' + r1(m.acc) + '% accuracy' + (m.rec ? ' · a record that day' : ''));
      area.appendChild(d);
    });
    c3.appendChild(area);
    const lg = el('div', 'ds-legend');
    for (const [cls, t] of [['dot today', 'today'], ['dot', 'earlier'], ['line', 'record so far']]) { const x = el('span'); x.appendChild(el('i', cls)); x.appendChild(document.createTextNode(t)); lg.appendChild(x); }
    c3.appendChild(lg);
  }

  /* the totals */
  const c4 = card('ds-total', 'Everything so far'), pages = Math.round(s.all.words / 300);
  c4.appendChild(el('p', 'ds-hero', num(s.all.words)));
  c4.appendChild(el('p', 'ds-sub', 'words typed' + (pages >= 2 ? ', about a book of ' + num(pages) + ' pages' : '') + '.'));
  figures(c4, [['Typing runs', num(s.all.tests)], ['Time typing', span(s.all.sec)], ['Keys pressed', num(s.all.keys)], ['Typing days', num(s.all.days)]]);

  /* the same numbers as a table */
  const det = el('details', 'ds-table'), table = el('table');
  det.appendChild(el('summary', '', 'Today’s runs as a table'));
  const tr = (tag, cells) => { const r = el('tr'); cells.forEach(c => r.appendChild(el(tag, '', c))); table.appendChild(r); };
  tr('th', ['time', 'run', 'wpm', 'accuracy', 'mistakes']);
  for (const r of s.runs) tr('td', [clock(r.ts), runName(r), String(r1(r.wpm)), r1(r.acc) + '%', String(r.errors || 0)]);
  det.appendChild(table);
  box.appendChild(det);
  return box;
}
