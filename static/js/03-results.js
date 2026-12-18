// Lumen: charts, the result screen and the stats page
'use strict';

/* ------------------------------------------------------------------ charts */
function niceTicks(lo, hi, n) {
  const raw = (hi - lo || 1) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw - 1e-9) || 10 * mag;
  const out = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

// pts: [{x, ...}] sorted by x. series: [{get, cls, marks?}]. opt: {xfmt, yfmt, tip, max}
function lineChart(host, pts, series, opt) {
  host.innerHTML = '';
  const W = Math.max(300, host.clientWidth || 900), H = host.clientHeight || 220;
  const m = { l: 46, r: 16, t: 10, b: 24 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H });
  host.appendChild(svg);
  const lines = series.filter(s => !s.marks);
  const vals = [];
  for (const p of pts) for (const s of lines) { const v = s.get(p); if (v != null && isFinite(v)) vals.push(v); }
  if (!vals.length) {
    svg.appendChild(S('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'empty' }, 'no data yet'));
    return;
  }
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  if (opt.max != null) hi = Math.min(hi, opt.max);
  let tk = niceTicks(lo, hi, 4);
  if (opt.max != null) tk = tk.filter(v => v <= opt.max + 1e-9);
  const y0 = Math.min(tk[0], lo), y1 = Math.max(tk[tk.length - 1], hi);
  const x0 = pts[0].x, x1 = pts[pts.length - 1].x;
  const sx = x => (x1 === x0 ? m.l + pw / 2 : m.l + ((x - x0) / (x1 - x0)) * pw);
  const sy = v => m.t + ph - ((v - y0) / (y1 - y0)) * ph;

  for (const v of tk) {
    svg.appendChild(S('line', { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), class: 'grid' }));
    svg.appendChild(S('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'axis' }, opt.yfmt ? opt.yfmt(v) : v));
  }
  const nx = Math.max(1, Math.min(6, Math.round(x1 - x0) + 1, Math.floor(pw / 90)));
  const seen = new Set();
  for (let i = 0; i < nx; i++) {
    const x = nx === 1 ? x0 : Math.round(x0 + (i * (x1 - x0)) / (nx - 1));
    if (seen.has(x)) continue;
    seen.add(x);
    const anchor = nx > 1 && i === nx - 1 ? 'end' : nx > 1 && i === 0 ? 'start' : 'middle';
    svg.appendChild(S('text', { x: sx(x), y: H - 6, 'text-anchor': anchor, class: 'axis' }, opt.xfmt(x)));
  }
  for (const s of series) {
    if (s.marks) {
      for (const p of pts) {
        const v = s.get(p);
        if (v > 0) svg.appendChild(S('circle', { cx: sx(p.x), cy: m.t + ph - 5, r: Math.min(5, 2 + v * 0.7), class: 'dot ' + s.cls }));
      }
      continue;
    }
    const good = pts.filter(p => s.get(p) != null);
    if (good.length > 1) {
      svg.appendChild(S('path', { d: good.map((p, i) => (i ? 'L' : 'M') + sx(p.x).toFixed(1) + ' ' + sy(s.get(p)).toFixed(1)).join(''), class: 'ln ' + s.cls }));
    }
    if (good.length <= 45 && !s.flat) {
      for (const p of good) svg.appendChild(S('circle', { cx: sx(p.x), cy: sy(s.get(p)), r: good.length === 1 ? 4 : 2.8, class: 'dot ' + s.cls }));
    }
  }
  const guide = S('line', { y1: m.t, y2: m.t + ph, class: 'guide' });
  svg.appendChild(guide);
  const tip = $('#tip');
  svg.addEventListener('mousemove', e => {
    const rect = svg.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(sx(p.x) - mx) < Math.abs(sx(best.x) - mx)) best = p;
    guide.setAttribute('x1', sx(best.x)); guide.setAttribute('x2', sx(best.x));
    guide.style.opacity = 1;
    tip.textContent = opt.tip(best);
    tip.classList.add('on');
    const tw = tip.offsetWidth;
    tip.style.left = (e.clientX + 16 + tw > window.innerWidth ? e.clientX - tw - 12 : e.clientX + 16) + 'px';
    tip.style.top = Math.max(8, e.clientY - 20) + 'px';
  });
  svg.addEventListener('mouseleave', () => { guide.style.opacity = 0; tip.classList.remove('on'); });
}

/* ------------------------------------------------------------------ result view */
let lastResult = null;
function renderExtra(extra) {
  const box = $('#r-extra');
  box.innerHTML = '';
  if (!extra) return;
  if (extra.trial) trialEl(box, extra.trial);
  if (extra.lesson) { lessonEl(box, extra.lesson); return; }
  const cmdRow = c => {
    const d = el('div', 'x-row');
    d.appendChild(keysEl(c));
    d.appendChild(el('span', 'x-desc', c.desc));
    box.appendChild(d);
  };
  if (extra.ascent) {
    const a = extra.ascent;
    if (a.offered) box.appendChild(el('div', 'x-lbl', 'You took ' + a.cmds + ' of ' + a.offered + (a.offered === 1 ? ' spring.' : ' springs.') + (a.skipped.length ? ' These you passed:' : '')));
    a.skipped.forEach(cmdRow);
    return;
  }
  if (extra.vim) {
    if (extra.vim.length) box.appendChild(el('div', 'x-lbl', 'review these:'));
    extra.vim.forEach(cmdRow);
    return;
  }
  const row = (label, items) => {
    const d = el('div', 'x-row');
    d.appendChild(el('span', 'x-lbl', label));
    for (const [text, note] of items) {
      const chip = el('span', 'chip', text);
      if (note) chip.appendChild(el('small', '', note));
      d.appendChild(chip);
    }
    box.appendChild(d);
    return d;
  };
  if (extra.missed.length) row('missed words', extra.missed.map(w => [w]));
  if (extra.slow.length) row('slowest words', extra.slow.map(s => [s.w, s.wpm + ' wpm']));
  if (extra.missed.length || extra.slow.length) {
    const b = el('button', 'btn small primary', 'practise these words');
    b.onclick = () => startDrill('train', { kind: 'last test' });
    box.lastChild.appendChild(b);
  }
}
const unitOf = r => (r.mode === 'ascent' ? 'm' : r.per ? r.per + '/min' : r.unit ? 'cmd/min' : 'wpm');
function resultName(r) {
  if (r.mode === 'ascent') return 'ascent';
  if (r.mode === 'death') return 'sudden death';
  if (r.per) return r.mode === 'nvim' ? 'cursor chase' : 'missions';
  return (MODES[r.mode] ? MODES[r.mode].label || r.mode : r.mode) + ' ' + (r.sub || '');
}
function showResult(r, samples, cmp, extra) {
  lastResult = { r, samples };
  if (EP && !r.sagaed) { r.sagaed = 1; if (sagaResult(r)) return; }
  const asc = r.mode === 'ascent', u = unitOf(r);
  if (MISSION && !r.job) { r.job = 1; missionResult(r); }
  let trial = null;
  if (TRIAL && !r.trialed) { r.trialed = 1; trial = trialResult(r); if (trial) { extra = Object.assign({}, extra || {}, { trial }); if (!extra.missed) Object.assign(extra, { missed: [], slow: [] }); } }
  const cards = r.unit === 'cpm' && !r.per;   // learning: what you knew counts, not how fast
  $('#r-wpm-lbl').textContent = asc ? 'height' : r.game ? 'points' : r.per ? r.per + ' per minute' : cards ? 'right first try' : r.unit ? 'commands per minute' : 'wpm';
  $('#r-acc-lbl').textContent = r.game ? 'clean words' : 'accuracy';
  $('#r-chars-lbl').textContent = asc ? 'jumps, with a command' : r.per ? r.per + ' done' : r.unit ? 'right first try' : 'characters';
  $('#r-chart-card').hidden = !!r.unit || r.mode === 'defense';
  renderExtra(extra);
  // the two big numbers light up on the display
  segInto($('#r-wpm'), String(r.game || asc ? r.score : cards ? Math.round((r.chars[0] / Math.max(1, r.chars[1])) * 100) : r.unit ? r1(r.wpm) : Math.round(r.wpm)), asc ? 'm' : cards ? '%' : '', true);
  segInto($('#r-acc'), String(r.game ? r.words : Math.round(r.acc)), r.game ? '' : '%', true);
  $('#r-wpm').title = r.wpm + ' ' + u;
  $('#r-acc').title = r.acc + '%';
  $('#r-mode').textContent = resultName(r);
  $('#r-raw').textContent = r.unit && !asc ? '-' : Math.round(r.raw);
  $('#r-time').textContent = fmtDur(r.duration);
  $('#r-chars').textContent = asc ? r.chars[0] + ', ' + r.cmds : r.per ? r.chars[0] : r.unit ? r.chars[0] + ' / ' + r.chars[1] : r.chars.join(' / ');
  const badge = $('#r-badge');
  badge.innerHTML = '';
  const say = t => badge.appendChild(document.createTextNode(t));
  if (r.mode === 'chase') {
    badge.appendChild(el('span', r.win ? 'pb' : 'lost', r.win ? 'got away' : 'caught'));
    say(r.win ? 'You stayed ahead at ' + Math.round(r.wpm) + ' wpm against their ' + r.chaseWpm + '. ' + r.swerves + (r.swerves === 1 ? ' swerve.' : ' swerves.')
      : 'They caught you. You need ' + r.chaseWpm + ' wpm, steady, and fewer swerves.');
  } else if (r.game) {
    const prev = Math.max(0, ...DB.results.filter(x => x.mode === 'death' && x !== r).map(x => x.score || 0));
    if (cmp.n && r.score > prev) badge.appendChild(el('span', 'pb', 'new high score'));
    say(Math.round(r.wpm) + ' wpm. ' + (cmp.n ? 'Previous best: ' + prev + (prev === 1 ? ' point. ' : ' points. ') : '') + 'Next run tomorrow.');
  } else if (cards) {
    const right = r.chars[0], n = r.chars[1];
    badge.appendChild(el('span', right === n ? 'pb' : 'up', right + ' of ' + n + ' right on the first try'));
    say(right === n ? ' Everything from memory.' : ' What you missed comes back at the end of the round and tomorrow.');
  } else if (!cmp.n) {
    say(asc ? 'First climb. This is your height to beat.' : 'First result with these settings. This is your baseline.');
  } else if (r.wpm > cmp.best) {
    badge.appendChild(el('span', 'pb', 'new best'));
    badge.appendChild(el('span', 'up', '+' + r1(r.wpm - cmp.best) + ' ' + u + ' over your previous best of ' + r1(cmp.best)));
  } else {
    const d = r1(r.wpm - cmp.avg);
    badge.appendChild(el('span', d >= 0 ? 'up' : 'down', (d >= 0 ? '+' : '') + d + ' ' + u));
    say(' against your recent average of ' + r1(cmp.avg) + ', best ' + r1(cmp.best) + '.');
  }
  if (r.kpt) say(' ' + r.kpt + ' keys per target.');
  if (r.flow != null) say(' Longest flow: ' + r.flow + ' clean words in a row.');
  if (r.newCards) say(' ' + r.newCards + (r.newCards === 1 ? ' new command.' : ' new commands.'));
  // xp is never a mystery: the chip says what was earned and what the streak added
  badge.appendChild(el('span', 'xp', '+' + xpOf(r) + ' xp' + (r.boost ? ' (streak +' + r.boost + '%)' : '')));
  if (r.packNote) badge.appendChild(el('span', 'up', r.packNote));
  skillChips(r, badge);
  if (SESSION) {
    SESSION.idx++;
    while (SESSION.plan[SESSION.idx] && SESSION.plan[SESSION.idx].mode === 'death' && deathPlayed()) SESSION.idx++;
  }
  const nxt = SESSION && SESSION.plan[SESSION.idx];
  $('#r-next').innerHTML = (MISSION ? 'try the job again' : TRIAL ? 'try the trial again' : SESSION ? (nxt ? 'next: ' + nxt.name : 'finish session')
    : r.mode === 'death' ? 'continue' : asc || r.per ? 'play again' : DECKS[r.mode] ? 'next round' : 'next test') + ' <kbd>tab</kbd>';
  showView('result');
  drawResultChart();
  settleProgress();   // quests, level-ups and new ranks
}
function drawResultChart() {
  if (!lastResult || lastResult.r.unit) return;
  lineChart($('#r-chart'), lastResult.samples, [
    { get: p => p.raw, cls: 's2' },
    { get: p => p.wpm, cls: 's1' },
    { get: p => p.err, cls: 's3', marks: true },
  ], {
    xfmt: x => x + 's',
    tip: p => 'second ' + p.x + '\nwpm   ' + p.wpm + '\nraw   ' + p.raw + '\nerrors ' + p.err,
  });
}

/* ------------------------------------------------------------------ stats view */
function goalCard() {
  const goal = goalWpm();
  const core = DB.results.filter(r => r.mode === 'time' || r.mode === 'words').slice(-10);
  const card = el('div', 'card goal');
  if (!core.length) {
    card.appendChild(el('div', 'muted', 'Finish a time or words test to see your progress toward your goal.'));
    return card;
  }
  const now = mean(core.map(r => r.wpm)), acc = mean(core.map(r => r.acc));
  const head = el('div', 'goal-head');
  head.appendChild(el('span', 'muted', 'now'));
  head.appendChild(el('b', '', r1(now) + ' wpm'));
  head.appendChild(el('span', 'muted', 'over your last ' + core.length + ' time and words tests. your goal:'));
  const inp = el('input');
  inp.type = 'number'; inp.min = 20; inp.max = 300; inp.value = goal;
  inp.setAttribute('aria-label', 'goal in words per minute');
  inp.onchange = () => {
    lsSet('goal', Math.max(20, Math.min(300, Math.round(+inp.value) || 120)));
    renderStats();
  };
  head.appendChild(inp);
  head.appendChild(el('span', 'muted', 'wpm'));
  card.appendChild(head);
  const track = el('div', 'track'), fill = el('div', 'fill');
  fill.style.width = Math.max(2, Math.min(100, (now / goal) * 100)) + '%';
  track.appendChild(fill); card.appendChild(track);
  let tip;
  if (now >= goal) tip = 'Goal reached. Raise it?';
  else if (acc < 95) tip = 'Accuracy is the brake right now (' + r1(acc) + '%). The coach on the home page says what to do about it.';
  else if (acc >= 98.5) tip = 'Accuracy is very high (' + r1(acc) + '%), so there is room to push speed. The coach on the home page has the drill.';
  else tip = 'Accuracy is where it should be (' + r1(acc) + '%). The home page shows what the coach would work on next.';
  card.appendChild(el('p', '', tip));
  return card;
}
// the rows of the keyboard (70-typestats.js shows how often you miss each key)
const KB_ROWS = {
  qwerty: ['1234567890', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'],
  qwertz: ['1234567890', 'qwertzuiop', 'asdfghjkl', 'yxcvbnm,.-'],
};
const sf = { mode: 'all', range: 30 };

function renderStats() {
  const fm = $('#f-mode'), fr = $('#f-range');
  fm.innerHTML = ''; fr.innerHTML = '';
  for (const m of ['all'].concat(Object.keys(MODES))) {
    const b = el('button', 'cfg-btn' + (sf.mode === m ? ' on' : ''), m === 'all' ? 'all modes' : MODES[m].label || m);
    b.onclick = () => { sf.mode = m; renderStats(); };
    fm.appendChild(b);
  }
  for (const [label, days] of [['7 days', 7], ['30 days', 30], ['90 days', 90], ['all time', 0]]) {
    const b = el('button', 'cfg-btn' + (sf.range === days ? ' on' : ''), label);
    b.onclick = () => { sf.range = days; renderStats(); };
    fr.appendChild(b);
  }
  const body = $('#stats-body');
  body.innerHTML = '';
  if (!DB.results.length) {
    body.appendChild(el('div', 'empty-state', 'No tests yet. Finish one and your progress shows up here.'));
    return;
  }
  const today = dayNum(dayKey(Date.now()));
  const unit = DECKS[sf.mode] ? 'cmd/min' : sf.mode === 'ascent' ? 'm' : 'wpm';
  const byMode = DB.results.filter(r => (sf.mode === 'all' ? !r.unit && !r.game : r.mode === sf.mode));
  const rs = byMode.filter(r => !sf.range || dn(r) > today - sf.range);
  if (!DECKS[sf.mode] && sf.mode !== 'ascent') body.appendChild(goalCard());
  if (!rs.length) {
    body.appendChild(el('div', 'empty-state', 'No results for this filter yet.'));
    body.appendChild(levelCard());
    return;
  }
  body.appendChild(typeStatsEl(rs, byMode, unit, sf.range));   // 70-typestats.js
  const stack = el('div', 'stack');
  body.appendChild(stack);

  // recent tests
  const recCard = el('div', 'card');
  recCard.appendChild(el('h3', '', 'recent tests'));
  const wrap2 = el('div', 'scroll');
  const t2 = el('table');
  t2.innerHTML = '<thead><tr><th>when</th><th class="l">test</th><th>' + unit + '</th><th>raw</th><th>accuracy</th><th>time</th><th></th></tr></thead>';
  const tb2 = el('tbody');
  for (const r of rs.slice(-40).reverse()) {
    const tr = el('tr');
    const d = new Date(r.ts);
    tr.appendChild(el('td', '', dayLabel(dn(r)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())));
    tr.appendChild(el('td', 'l', resultName(r)));
    [r.wpm.toFixed(1), (r.raw || 0).toFixed(1), r.acc.toFixed(1) + '%', fmtDur(r.duration)].forEach(v => tr.appendChild(el('td', '', v)));
    const td = el('td');
    const x = el('button', 'x', '×');
    x.title = 'delete this result';
    x.onclick = () => deleteResult(r);
    td.appendChild(x); tr.appendChild(td);
    tb2.appendChild(tr);
  }
  t2.appendChild(tb2); wrap2.appendChild(t2); recCard.appendChild(wrap2);
  stack.appendChild(recCard);
  stack.appendChild(levelCard());
}

function deleteResult(r) {
  if (r.id == null) { toast('this result is not saved yet'); return; }
  fetch('/api/results/' + r.id, { method: 'DELETE' })
    .then(res => { if (!res.ok) throw new Error(res.status); })
    .then(() => { DB.results = DB.results.filter(x => x !== r); renderStats(); renderLevel(); })
    .catch(() => toast('could not delete - is server.py still running?'));
}
