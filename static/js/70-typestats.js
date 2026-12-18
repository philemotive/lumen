// The typing stats page: what js/60-viz.js draws from your results, keys, letter pairs, words and swaps.
// TypeStats.build() is pure and tested in tests/type-stats.test.cjs.
'use strict';
const TypeStats = (() => {
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const FINGERS = ['left little', 'left ring', 'left middle', 'left index', 'right index', 'right middle', 'right ring', 'right little'];
  const FINGER_OF = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7];
  // x: { rs: the filtered runs, every: all runs of the same filter, today, range, dn: run → day, keys, pairs, words, rows: the 3 letter rows of the keyboard, name: run → kind }
  function build(x) {
    const rs = x.rs.slice().sort((a, b) => a.ts - b.ts), out = { runs: rs };
    const sum = f => rs.reduce((n, r) => n + (f(r) || 0), 0);
    out.sec = sum(r => r.duration);
    out.words = Math.round(sum(r => r.chars?.[0]) / 5);
    const keys = sum(r => r.keystrokes), misses = sum(r => r.errors);
    out.per = misses ? Math.round(keys / misses) : null;
    out.wpm = avg(rs.map(r => r.wpm));
    out.acc = avg(rs.map(r => r.acc));
    out.best = rs.reduce((a, r) => (!a || r.wpm > a.wpm ? r : a), null);
    // against the time before: the same number of days, or the week before when everything is shown
    const span = x.range || 7, now = x.every.filter(r => x.dn(r) > x.today - span), before = x.every.filter(r => x.dn(r) > x.today - 2 * span && x.dn(r) <= x.today - span);
    out.trend = now.length >= 3 && before.length >= 3 ? { wpm: avg(now.map(r => r.wpm)) - avg(before.map(r => r.wpm)), acc: avg(now.map(r => r.acc)) - avg(before.map(r => r.acc)), span } : null;
    // test by test: the mean of the last ten
    out.line = rs.map((r, i) => ({ r, wpm: avg(rs.slice(Math.max(0, i - 9), i + 1).map(q => q.wpm)), acc: avg(rs.slice(Math.max(0, i - 9), i + 1).map(q => q.acc)) }));
    // a fair comparison: each run against your usual speed for that kind of test
    const kinds = {};
    for (const r of rs) (kinds[r.mode] ||= []).push(r.wpm);
    const usual = r => avg(kinds[r.mode]), diff = list => avg(list.map(r => r.wpm - usual(r)));
    const group = (key, min) => { const g = {}; for (const r of rs) if (kinds[r.mode].length >= 4) (g[key(r)] ||= []).push(r); return Object.entries(g).map(([k, list]) => ({ k: +k, n: list.length, v: diff(list), wpm: avg(list.map(r => r.wpm)), acc: avg(list.map(r => r.acc)) })).filter(q => q.n >= min).sort((a, b) => a.k - b.k); };
    out.hours = group(r => new Date(r.ts).getHours(), 3);
    out.weekdays = group(r => (new Date(r.ts).getDay() + 6) % 7, 3);
    // the first, second, third ... run of a day
    const nth = {}, place = new Map();
    for (const r of rs) { const d = x.dn(r); nth[d] = (nth[d] || 0) + 1; place.set(r, nth[d]); }
    out.warm = group(r => Math.min(12, place.get(r)), 3);
    // days: minutes, runs, means, and what the mistakes cost
    const days = {};
    for (const r of rs) { const d = days[x.dn(r)] ||= { d: x.dn(r), n: 0, sec: 0, wpm: [], acc: [], raw: [] }; d.n++; d.sec += r.duration; d.wpm.push(r.wpm); d.acc.push(r.acc); if (r.raw) d.raw.push(r.raw - r.wpm); }
    out.days = Object.values(days).sort((a, b) => a.d - b.d).map(d => ({ d: d.d, n: d.n, sec: d.sec, wpm: avg(d.wpm), best: Math.max(...d.wpm), acc: avg(d.acc), cost: avg(d.raw) || 0 }));
    // how the speeds are spread, in steps of five
    const lo = Math.floor(Math.min(...rs.map(r => r.wpm)) / 5) * 5, hi = Math.floor(Math.max(...rs.map(r => r.wpm)) / 5) * 5;
    out.spread = [];
    for (let v = lo; v <= hi && out.spread.length < 60; v += 5) out.spread.push({ from: v, n: rs.filter(r => r.wpm >= v && r.wpm < v + 5).length });
    // long and short tests
    const LEN = [[45, 'under 45 s'], [75, '45 to 75 s'], [150, '75 s to 2½ min'], [Infinity, 'longer']];
    out.length = LEN.map(([to, k], i) => { const l = rs.filter(r => r.duration < to && r.duration >= (i ? LEN[i - 1][0] : 0)); return { k, n: l.length, wpm: avg(l.map(r => r.wpm)), acc: avg(l.map(r => r.acc)) }; }).filter(q => q.n >= 2);
    const modes = {};
    for (const r of rs) { const m = modes[x.name(r)] ||= { sec: 0, n: 0, wpm: [] }; m.sec += r.duration; m.n++; m.wpm.push(r.wpm); }
    out.modes = Object.entries(modes).map(([k, m]) => ({ k, sec: m.sec, n: m.n, wpm: avg(m.wpm) })).sort((a, b) => b.sec - a.sec).slice(0, 7);

    // ---- hands. These four always look at everything you ever typed
    out.keys = x.rows.map(row => [...row].map(k => { const v = x.keys[k]; return { k, n: v ? v[0] : 0, miss: v && v[0] >= 30 ? v[1] / v[0] : null }; }));
    const f = FINGERS.map(k => ({ k, n: 0, miss: 0 }));
    x.rows.forEach(row => [...row].forEach((k, c) => { const v = x.keys[k]; if (v && FINGER_OF[c] != null) { f[FINGER_OF[c]].n += v[0]; f[FINGER_OF[c]].miss += v[1]; } }));
    out.fingers = f.filter(q => q.n >= 50);
    const hand = list => list.reduce((a, q) => ({ n: a.n + q.n, miss: a.miss + q.miss }), { n: 0, miss: 0 });
    out.hands = { left: hand(f.slice(0, 4)), right: hand(f.slice(4)) };
    const pairs = Object.entries(x.pairs).filter(([k, v]) => v[0] >= 8 && /^\S\S$/.test(k)).map(([k, v]) => ({ k, ms: v[1] / v[0], n: v[0], miss: v[2] || 0 }));
    out.slow = pairs.slice().sort((a, b) => b.ms - a.ms).slice(0, 10);
    out.fast = pairs.filter(p => p.n >= 20).sort((a, b) => a.ms - b.ms).slice(0, 10);
    out.missed = pairs.filter(p => p.miss >= 2).map(p => ({ ...p, rate: p.miss / (p.n + p.miss) })).sort((a, b) => b.rate - a.rate).slice(0, 10);
    out.pair = pairs.length ? pairs.reduce((s, p) => s + p.ms * p.n, 0) / pairs.reduce((s, p) => s + p.n, 0) : null;
    out.says = says(out, x);
    return out;
  }
  function says(o, x) {
    const list = [], n1 = v => Math.round(v * 10) / 10, WD = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
    if (o.trend && Math.abs(o.trend.wpm) >= 1) list.push(['You are ' + n1(Math.abs(o.trend.wpm)) + ' wpm ' + (o.trend.wpm > 0 ? 'faster' : 'slower') + ' than in the ' + o.trend.span + ' days before.', o.trend.wpm > 0 ? 'good' : 'look']);
    const h = o.hours.filter(q => q.n >= 5);
    if (h.length >= 2) { const b = h.reduce((a, q) => (q.v > a.v ? q : a)); if (b.v >= 1) list.push(['You type best around ' + b.k + ':00, ' + n1(b.v) + ' wpm above your usual speed.', 'good']); }
    const w = o.weekdays.filter(q => q.n >= 8);
    if (w.length >= 3) { const b = w.reduce((a, q) => (q.v > a.v ? q : a)); if (b.v >= 1.5) list.push([WD[b.k] + ' are your fast days (+' + n1(b.v) + ' wpm).', '']); }
    const first = o.warm.find(q => q.k === 1), later = o.warm.filter(q => q.k >= 3 && q.k <= 8);
    if (first?.n >= 5 && later.length >= 2) { const l = later.reduce((s, q) => s + q.v * q.n, 0) / later.reduce((s, q) => s + q.n, 0), d = l - first.v; if (d >= 1.5) list.push(['You need a warm-up: your first test of the day is ' + n1(d) + ' wpm slower than the later ones.', 'look']); else if (d <= -1.5) list.push(['You start strong: your first test of the day is ' + n1(-d) + ' wpm faster than the later ones.', 'good']); }
    const cost = o.runs.filter(r => r.raw).reduce((s, r) => s + r.raw - r.wpm, 0) / (o.runs.filter(r => r.raw).length || 1);
    if (cost >= 1) list.push(['Mistakes cost you ' + n1(cost) + ' wpm on average. Your fingers are faster than your result.', 'look']);
    const L = o.hands.left, R = o.hands.right;
    if (L.n > 500 && R.n > 500) { const a = L.miss / L.n, b = R.miss / R.n; if (Math.max(a, b) / Math.min(a, b) >= 1.15) list.push(['Your ' + (a > b ? 'left' : 'right') + ' hand misses more: ' + n1(100 * Math.max(a, b)) + '% against ' + n1(100 * Math.min(a, b)) + '%.', '']); }
    return list;
  }
  return { build, FINGERS };
})();
if (typeof module === 'object') module.exports = TypeStats;

/* ------------------------------------------------------------------ on the stats page */
function typeStatsEl(rs, every, unit, range) {
  const rows = (KB_ROWS[lsGet('layout', 'qwerty')] || KB_ROWS.qwerty).slice(1), wpm = v => Math.round(v) + ' ' + unit, p1 = v => r1(v) + '%';
  const o = TypeStats.build({ rs, every, today: todayNum(), range, dn, keys: DB.keys, pairs: DB.bigrams, rows, name: r => MODES[r.mode]?.label || r.mode });
  const host = el('div', 'vz'), WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const clock = ts => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), when = r => dayLabel(dn(r)) + ', ' + clock(r.ts) + ', ' + resultName(r);
  const time = s => (s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min');
  const T = o.trend, vs = T ? ' than the ' + T.span + ' days before' : '';
  Viz.tiles(host, [
    { label: 'Average speed', value: wpm(o.wpm), note: T ? r1(Math.abs(T.wpm)) + (T.wpm >= 0 ? ' faster' : ' slower') + vs : '', good: T ? T.wpm >= 0 : null, spark: o.line.map(q => q.wpm) },
    { label: 'Best', value: wpm(o.best.wpm), note: dayLabel(dn(o.best)) },
    { label: 'Accuracy', value: p1(o.acc), note: T ? r1(Math.abs(T.acc)) + (T.acc >= 0 ? ' points better' : ' points worse') + vs : '', good: T ? T.acc >= 0 : null, spark: o.line.map(q => q.acc) },
    { label: 'Keys per mistake', value: o.per ? String(o.per) : '–', note: 'the higher the better' },
    { label: 'Tests', value: Viz.num(rs.length), note: 'on ' + o.days.length + ' days', spark: o.days.map(d => d.n) },
    { label: 'Time typing', value: time(o.sec), note: '', spark: o.days.map(d => d.sec) },
    { label: 'Words', value: Viz.num(o.words), note: o.words > 3000 ? 'about ' + Math.round(o.words / 300) + ' book pages' : '' },
    { label: 'Between two keys', value: o.pair ? Math.round(o.pair) + ' ms' : '–', note: 'on average, all time' },
  ]);
  Viz.insights(host, o.says);

  let g = Viz.section(host, 'Your progress');
  const L = o.line.slice(-160), runTip = q => [when(q.r), [[r1(q.r.wpm) + ' ' + unit, 'this test', 'cq'], [r1(q.wpm) + ' ' + unit, 'mean of the last 10', 'c1'], [p1(q.r.acc), 'accuracy']]];
  const goal = unit === 'wpm' ? { v: goalWpm(), label: 'goal ' + goalWpm() } : null;
  const dayTable = { head: ['Day', 'Tests', 'Time', 'Average', 'Best', 'Accuracy'], rows: o.days.slice().reverse().map(d => [dayLabelLong(d.d), d.n, time(d.sec), r1(d.wpm), r1(d.best), p1(d.acc)]) };
  Viz.card(g, 'Speed, test by test', { wide: true, sub: 'Every dot is a test. The line is the mean of your last 10.', legend: [['cq dot', 'one test'], ['c1 ln', 'mean of the last 10']], table: dayTable },
    b => Viz.line(b, { label: 'Speed test by test', height: 260, showRef: true, ref: goal, series: [{ cls: 'cq', dots: true, line: false }, { cls: 'c1' }], pts: L.map(q => ({ x: dayLabel(dn(q.r)), y: [q.r.wpm, q.wpm], tip: runTip(q) })) }));
  Viz.card(g, 'Accuracy, test by test', { sub: 'The mean of your last 10. 97% is a good floor for getting faster.' },
    b => Viz.line(b, { label: 'Accuracy test by test', fmt: v => r1(v) + '%', showRef: true, max: 100, ref: { v: 97, label: '97%' }, series: [{ cls: 'cq', dots: true, line: false }, { cls: 'c1' }], pts: L.map(q => ({ x: dayLabel(dn(q.r)), y: [q.r.acc, q.acc], tip: [when(q.r), [[p1(q.r.acc), 'this test', 'cq'], [p1(q.acc), 'mean of the last 10', 'c1']]] })) }));
  Viz.card(g, 'Speed against accuracy', { sub: 'Up and to the right is where you want to be. Your best test is marked.' },
    b => Viz.scatter(b, { label: 'Speed against accuracy', height: 226, xname: unit, yname: 'accuracy', fy: v => r1(v) + '%', pts: o.runs.slice(-200).map(r => ({ x: r.wpm, y: r.acc, hot: r === o.best, tip: [when(r), [[r1(r.wpm) + ' ' + unit, 'speed'], [p1(r.acc), 'accuracy']]] })) }));
  Viz.card(g, 'How your speed is spread', { sub: 'Number of tests for each speed.', table: { head: [unit, 'Tests'], rows: o.spread.map(q => [q.from + '–' + (q.from + 4), q.n]) } },
    b => Viz.columns(b, { label: 'Spread of your speed', data: o.spread.map(q => ({ x: String(q.from), v: [q.n], tip: [q.from + ' to ' + (q.from + 4) + ' ' + unit, [[String(q.n), 'tests']]] })) }));
  Viz.card(g, 'What mistakes cost you', { sub: 'Speed you lose to mistakes, per day.' },
    b => Viz.columns(b, { label: 'Speed lost to mistakes per day', classes: ['c2'], none: 'No mistakes counted yet.', data: o.days.slice(-40).map(d => ({ x: dayLabel(d.d), v: [Math.max(0, d.cost)], tip: [dayLabelLong(d.d), [[r1(d.cost) + ' ' + unit, 'lost'], [r1(d.wpm + d.cost) + ' ' + unit, 'your fingers'], [r1(d.wpm) + ' ' + unit, 'your result']]] })) }));

  g = Viz.section(host, 'Your habits', 'Every run is compared with your usual speed for that kind of test, so a hard mode does not count against you.');
  const today = todayNum(), monday = today - (new Date().getDay() + 6) % 7, weeks = Math.min(16, Math.max(8, Math.ceil((today - o.days[0].d) / 7) + 1)), by = Object.fromEntries(o.days.map(d => [d.d, d]));
  Viz.card(g, 'Practice calendar', { sub: 'Minutes per day.', table: dayTable },
    b => Viz.heat(b, { label: 'Practice calendar', rows: WD, wide: 46, cell: 27, cols: Array.from({ length: weeks }, (_, i) => { const d = monday - 7 * (weeks - 1 - i); return i % 2 ? '' : dayLabel(d); }), get: (r, c) => { const d = monday - 7 * (weeks - 1 - c) + r; if (d > today) return null; const q = by[d]; return { v: q ? q.sec / 60 : 0, tip: [dayLabelLong(d), q ? [[time(q.sec), 'typing'], [String(q.n), 'tests'], [wpm(q.wpm), 'average']] : [['–', 'no test']]] }; } }));
  const delta = (title, sub, list, x, label) => Viz.card(g, title, { sub, legend: [['c1', 'faster than usual'], ['c2', 'slower']], table: { head: [label, 'Tests', 'Against usual', 'Average', 'Accuracy'], rows: list.map(q => [x(q.k), q.n, (q.v > 0 ? '+' : '') + r1(q.v), r1(q.wpm), p1(q.acc)]) } },
    b => Viz.deltas(b, { label: title, data: list.map(q => ({ x: x(q.k), v: q.v, tip: [x(q.k), [[(q.v > 0 ? '+' : '') + r1(q.v) + ' ' + unit, 'against your usual speed'], [p1(q.acc), 'accuracy'], [String(q.n), 'tests']]] })) }));
  delta('Time of the day', 'Hours with at least 3 tests.', o.hours, k => k + ':00', 'Hour');
  delta('Warm-up', 'Your first test of a day, the second, and so on.', o.warm, k => (k === 12 ? '12+' : k + '.'), 'Test of the day');
  delta('Days of the week', 'Days with at least 3 tests.', o.weekdays, k => WD[k], 'Day');
  Viz.card(g, 'Short and long tests', { sub: 'How well you hold your speed.' }, b => Viz.bars(b, o.length.map(q => ({ k: q.k, v: q.wpm, text: wpm(q.wpm), sub: q.n + ' tests, ' + p1(q.acc) + ' accuracy' }))));
  Viz.card(g, 'What you practise', { sub: 'Time per kind of test.' }, b => Viz.bars(b, o.modes.map(q => ({ k: q.k, v: q.sec, text: time(q.sec), sub: q.n + (q.n === 1 ? ' test, ' : ' tests, ') + wpm(q.wpm) }))));

  g = Viz.section(host, 'Your hands', 'From everything you ever typed, whatever the filter says.');
  Viz.card(g, 'Your keyboard', { sub: 'The stronger the orange, the more often you miss a key.', table: { head: ['Key', 'Presses', 'Missed'], rows: o.keys.flat().filter(k => k.miss != null).sort((a, b) => b.miss - a.miss).map(k => [k.k, Viz.num(k.n), p1(100 * k.miss)]) } }, b => {
    const kb = el('div', 'vz-keys'), all = o.keys.flat().filter(k => k.miss != null).map(k => k.miss), hi = Math.max(0.01, ...all), lo = Math.min(hi, ...all);
    for (const row of o.keys) { const line = el('div'); for (const k of row) { const x = el('span', k.miss == null ? 'none' : '', k.k); x.style.setProperty('--p', k.miss == null ? '0%' : Math.round(5 + 75 * (k.miss - lo) / (hi - lo || 1)) + '%'); if (k.miss != null) x.append(el('small', '', r1(100 * k.miss) + '%')); x.title = k.miss == null ? k.k + ': not enough presses yet' : k.k + ': missed ' + r1(100 * k.miss) + '% of ' + Viz.num(k.n) + ' presses'; line.append(x); } kb.append(line); }
    b.append(kb);
  });
  Viz.card(g, 'Your fingers', { sub: 'How often each finger misses, if you type with ten.' }, b => Viz.bars(b, o.fingers.map(f => ({ k: f.k, v: f.miss / f.n, text: p1(100 * f.miss / f.n), cls: 'c2' }))));
  const ms = v => Math.round(v) + ' ms', more = 'Keep typing. This fills in after a few tests.';
  Viz.card(g, 'Slowest letter pairs', { sub: 'Time between the two keys.' }, b => Viz.bars(b, o.slow.map(q => ({ k: q.k, v: q.ms, text: ms(q.ms), cls: 'c2' })), { mono: true, none: more }));
  Viz.card(g, 'Fastest letter pairs', { sub: 'Your fingers know these.' }, b => Viz.bars(b, o.fast.map(q => ({ k: q.k, v: q.ms, text: ms(q.ms) })), { mono: true, none: more, max: o.slow[0]?.ms }));
  Viz.card(g, 'Most missed letter pairs', { sub: 'The second letter goes wrong.' }, b => Viz.bars(b, o.missed.map(q => ({ k: q.k, v: q.rate, text: p1(100 * q.rate), cls: 'c2' })), { mono: true, none: more }));
  Viz.card(g, 'Letters you swap', { sub: 'What you hit instead of the right key.' }, b => Viz.bars(b, topSubs().slice(0, 10).map(q => ({ k: q.want + ' → ' + q.got, title: mixupWhy(q), v: q.n, text: q.n + '×', cls: 'c2' })), { mono: true, none: more }));
  Viz.card(g, 'Slowest words', { sub: 'Training has a drill for them.' }, b => Viz.bars(b, slowWords().slice(0, 10).map(q => ({ k: q.w, v: q.wpm, text: q.wpm ? Math.round(q.wpm) + ' wpm' : 'missed' })), { mono: true, none: more }));
  Viz.card(g, 'Words you misspell', { sub: 'How often the word goes wrong.' }, b => Viz.bars(b, mistakeWords().slice(0, 10).map(q => ({ k: q.w, v: q.bad / q.n, text: Math.round(100 * q.bad / q.n) + '%', sub: q.bad + ' of ' + q.n + ' times', cls: 'c2' })), { mono: true, none: more }));
  const vr = Object.entries(DB.vim).filter(([, v]) => v[0] >= 3 && v[1] < v[0]).map(([k, v]) => ({ k: k.slice(k.indexOf(':') + 1), v: 1 - v[1] / v[0], n: v[0], ok: v[1] })).sort((a, b) => b.v - a.v).slice(0, 10);
  if (vr.length) Viz.card(g, 'Commands to review', { wide: true, sub: 'From the command tests: wrong on the first try.' }, b => Viz.bars(b, vr.map(q => ({ k: q.k, v: q.v, text: Math.round(100 * q.v) + '%', sub: (q.n - q.ok) + ' of ' + q.n + ' times', cls: 'c2' })), { mono: true }));
  return host;
}
