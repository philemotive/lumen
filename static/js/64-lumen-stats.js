// Lumen stats: a short log of every answer, the sums over it, and the page that draws them (with js/60-viz.js).
// lumen.ans: the last KEEP answers, [minute, card id, 1 right | 2 with a hint | 0 wrong, tenths of a second or 0, how, typed, stars, bet, number in the dive]
//   how, only for wrong answers: 1 something else, 2 a typo, 3 gave up, 4 another real command
// lumen.dives: one line per dive. lumen.mornings: one per morning check. All of it starts on the day this file came
// (older dives only left their points and cards, older days their counted answers in climb.hist).
// build() is pure and tested in tests/lumen-stats.test.cjs.
'use strict';
const LumenStats = (() => {
  const KEEP = 4000, DIVES = 200, MIN = 60000, DAY = 864e5;
  const HOW = ['', 'another answer', 'a typo', 'gave up', 'a different command'];
  const trim = a => { while (a.length > 5 && !a[a.length - 1]) a.pop(); return a; };
  function note(S, x) {
    const right = x.right ? (x.helped ? 2 : 1) : 0;
    const a = [Math.floor(x.at / MIN), x.id, right, x.ms > 0 && x.ms < 18e4 ? Math.max(1, Math.round(x.ms / 100)) : 0, right ? 0 : x.how || 1, right ? '' : String(x.typed || '').slice(0, 60), x.stars || 0, x.bet ? 1 : 0, x.n || 0];
    (S.ans ||= []).push(trim(a));
    if (S.ans.length > KEEP) S.ans.splice(0, S.ans.length - KEEP);
  }
  function dive(S, d) {
    (S.dives ||= []).push(d);
    if (S.dives.length > DIVES) S.dives.splice(0, S.dives.length - DIVES);
  }
  const read = a => ({ at: a[0] * MIN, id: a[1], r: a[2], ms: (a[3] || 0) * 100, how: a[4] || 0, typed: a[5] || '', stars: a[6] || 0, bet: !!a[7], n: a[8] || 0 });
  const median = v => { if (!v.length) return null; const a = v.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const share = list => ({ n: list.length, ok: list.filter(a => a.r === 1).length });
  const localDay = at => Math.floor((at - new Date(at).getTimezoneOffset() * MIN) / DAY);

  // x: { now, range (days, 0 all), S: lumen, C: climb, cards: [{ id, deck, name }] (yours), total: { deck: n }, decks: [...] }
  function build(x) {
    const { S, C, now } = x, today = localDay(now), from = x.range ? today - x.range + 1 : -Infinity;
    const raw = (S.ans || []).map(read), ans = raw.filter(a => localDay(a.at) >= from);
    const out = { today, ans: share(ans), first: raw.length ? raw[0].at : null };

    // ---- days. The older days come from the counted answers; a day that has both takes the fuller one
    const byDay = {};
    for (const a of ans) { const d = byDay[localDay(a.at)] ||= { right: 0, wrong: 0, help: 0 }; if (a.r === 1) d.right++; else if (a.r) d.help++; else d.wrong++; }
    const hist = { ...(C.hist || {}) };
    if (C.today) hist[C.today.d] = C.today;
    const T = C.tlog?.lumen || { days: {} }, all = Object.keys(hist).concat(Object.keys(byDay), Object.keys(T.days)).map(Number).filter(d => d >= from && d <= today);
    const start = Math.max(Math.min(today - 6, ...all), today - 59);
    out.days = [];
    for (let d = start; d <= today; d++) {
      const h = hist[d] || {}, b = byDay[d] || { right: 0, wrong: 0, help: 0 }, old = (h.q || 0) > b.right + b.wrong + b.help;
      out.days.push({ d, right: old ? h.ok || 0 : b.right, wrong: old ? h.q - (h.ok || 0) : b.wrong + b.help, ms: T.days[d] || 0, fresh: h.newN || 0, grad: h.grad || 0 });
    }

    // ---- when and how fast
    out.week = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ n: 0, ok: 0 })));
    out.hours = Array.from({ length: 24 }, () => ({ n: 0, ok: 0 }));
    for (const a of ans) {
      const t = new Date(a.at), h = t.getHours(), w = out.week[(t.getDay() + 6) % 7][h];
      w.n++; out.hours[h].n++;
      if (a.r === 1) { w.ok++; out.hours[h].ok++; }
    }
    const EDGE = [2, 4, 6, 8, 10, 15, 20, 30, Infinity];
    out.speed = EDGE.map((e, i) => ({ to: e, from: i ? EDGE[i - 1] : 0, right: 0, wrong: 0 }));
    for (const a of ans) if (a.ms) out.speed[EDGE.findIndex(e => a.ms / 1000 <= e)][a.r === 1 ? 'right' : 'wrong']++;
    const timed = ans.filter(a => a.ms && a.r === 1).map(a => a.ms);
    out.median = median(timed);

    // ---- behaviour
    out.deep = [];
    for (const a of ans) if (a.n) { const i = Math.min(14, Math.floor((a.n - 1) / 10)), d = out.deep[i] ||= { n: 0, ok: 0 }; d.n++; if (a.r === 1) d.ok++; }
    out.deep = Array.from(out.deep, d => d || { n: 0, ok: 0 });
    out.after = { right: { n: 0, ok: 0 }, wrong: { n: 0, ok: 0 } };
    for (let i = 1; i < ans.length; i++) if (ans[i].at - ans[i - 1].at < 5 * MIN) { const g = out.after[ans[i - 1].r === 1 ? 'right' : 'wrong']; g.n++; if (ans[i].r === 1) g.ok++; }
    out.how = [0, 0, 0, 0, 0];
    for (const a of ans) if (!a.r) out.how[a.how || 1]++;
    out.hints = ans.filter(a => a.r === 2).length;
    const bets = ans.filter(a => a.bet);
    out.bets = { n: bets.length, ok: bets.filter(a => a.r === 1).length };
    let run = 0;
    out.streak = 0;
    for (const a of ans) { run = a.r === 1 ? run + 1 : 0; out.streak = Math.max(out.streak, run); }
    const mix = {};
    for (const a of ans) if (!a.r && a.how !== 3 && a.typed) { const k = a.id + '\n' + a.typed; mix[k] = (mix[k] || 0) + 1; }
    const name = Object.fromEntries(x.cards.map(c => [c.id, c.name]));
    out.mix = Object.entries(mix).map(([k, n]) => { const [id, typed] = k.split('\n'); return { want: name[id] || id, typed, n }; }).sort((a, b) => b.n - a.n).slice(0, 12);
    out.levels = Array.from({ length: 6 }, (_, i) => share(ans.filter(a => a.stars === i)));

    // ---- memory
    const BIN = [['still learning', 0], ['1 to 3 days', 1], ['3 to 7 days', 3], ['1 to 2 weeks', 7], ['2 to 4 weeks', 14], ['over a month', 28]];
    out.memory = BIN.map(([k]) => ({ k, n: 0 }));
    out.due = Array.from({ length: 14 }, (_, i) => ({ d: today + i, n: 0 }));
    out.subjects = x.decks.map(deck => ({ deck, own: 0, total: x.total[deck] || 0, solid: 0, right: 0, tries: 0, ms: median(ans.filter(a => a.ms && a.r === 1 && x.cards.find(c => c.id === a.id)?.deck === deck).map(a => a.ms)) }));
    const hard = [], slow = [];
    for (const c of x.cards) {
      const m = C.mem?.[c.id], v = C.cards?.[c.id], s = out.subjects.find(q => q.deck === c.deck);
      if (!s) continue;
      s.own++;
      if (v?.[3]) { s.right += v[2] || 0; s.tries += v[3]; if (v[3] >= 5 && v[2] < v[3]) hard.push({ k: c.name, v: 1 - v[2] / v[3], miss: v[3] - v[2], n: v[3] }); }
      if (C.fast?.[c.id]) slow.push({ k: c.name, v: C.fast[c.id] });
      if (!m) { out.memory[0].n++; out.due[0].n++; continue; }
      const days = m.lrn ? 0 : m.s;
      out.memory[BIN.reduce((b, [, lo], i) => (days >= lo ? i : b), 0)].n++;
      if (days >= 7) s.solid++;
      const i = m.lrn ? 0 : Math.max(0, localDay(m.t + m.s * DAY) - today);
      if (i < 14) out.due[i].n++;
    }
    out.hard = hard.sort((a, b) => b.v - a.v || b.miss - a.miss).slice(0, 10);
    out.slow = slow.sort((a, b) => b.v - a.v).slice(0, 10);
    out.cards = { own: x.cards.length, total: x.decks.reduce((n, d) => n + (x.total[d] || 0), 0), solid: out.subjects.reduce((n, q) => n + q.solid, 0) };

    // ---- dives and nights
    const kept = new Set((S.dives || []).map(d => d.at));
    out.dives = (S.scores || []).filter(d => d.at && !kept.has(d.at)).concat(S.dives || []).filter(d => localDay(d.at) >= from).sort((a, b) => a.at - b.at);
    out.mornings = (S.mornings || []).filter(d => localDay(d.at) >= from);
    out.nights = S.nights || { n: 0, kept: 0, of: 0 };
    out.time = out.days.reduce((n, d) => n + d.ms, 0);
    out.says = says(out, x.label || (d => d));
    return out;
  }

  // what the numbers say. Only with enough answers behind it
  function says(o, label) {
    const list = [], p = g => g.ok / g.n;
    const hours = o.hours.map((g, h) => ({ ...g, h })).filter(g => g.n >= 20);
    if (hours.length >= 2) {
      const best = hours.reduce((a, b) => (p(b) > p(a) ? b : a)), low = hours.reduce((a, b) => (p(b) < p(a) ? b : a));
      if (p(best) - p(low) >= 0.06) list.push(['You are sharpest around ' + best.h + ':00 (' + Math.round(100 * p(best)) + '% right) and weakest around ' + low.h + ':00 (' + Math.round(100 * p(low)) + '%).', 'good']);
    }
    const deep = o.deep.filter(g => g.n >= 15);
    if (deep.length >= 3) {
      const a = p(deep[0]), b = p(deep[deep.length - 1]);
      if (a - b >= 0.07) list.push(['You get tired in long dives: ' + Math.round(100 * a) + '% right at the start, ' + Math.round(100 * b) + '% at the end.', 'look']);
      else list.push(['You stay steady in long dives: ' + Math.round(100 * a) + '% right at the start, ' + Math.round(100 * b) + '% at the end.', 'good']);
    }
    const { right, wrong } = o.after;
    if (right.n >= 20 && wrong.n >= 12 && p(right) - p(wrong) >= 0.1) list.push(['A mistake pulls the next one along: after a miss you are right ' + Math.round(100 * p(wrong)) + '% of the time, otherwise ' + Math.round(100 * p(right)) + '%. Take a breath before you go on.', 'look']);
    const wrongs = o.how.reduce((a, b) => a + b, 0);
    if (wrongs >= 12 && o.how[2] / wrongs >= 0.25) list.push([Math.round(100 * o.how[2] / wrongs) + '% of your mistakes are typos. You knew the answer.', 'look']);
    const subj = o.subjects.filter(s => s.tries >= 25).map(s => ({ ...s, p: s.right / s.tries })).sort((a, b) => a.p - b.p);
    if (subj.length >= 2 && subj[subj.length - 1].p - subj[0].p >= 0.04) list.push([label(subj[subj.length - 1].deck) + ' is your strongest subject (' + Math.round(100 * subj[subj.length - 1].p) + '% right so far), ' + label(subj[0].deck) + ' needs the most work (' + Math.round(100 * subj[0].p) + '%).', '']);
    const peak = o.due.slice(1).reduce((a, b) => (b.n > a.n ? b : a), { n: 0 });
    if (peak.n >= 15) list.push([peak.n + ' cards come back on ' + new Date(peak.d * DAY).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }) + '. That is your biggest review day of the next two weeks.', '']);
    return list.slice(0, 6);
  }

  /* ---------------------------------------------------------------- the page */
  const dayName = d => new Date(d * DAY).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dayLong = d => new Date(d * DAY).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const mins = ms => { const m = Math.round(ms / MIN); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
  const sec = ms => (ms == null ? '–' : (ms / 1000).toFixed(1) + ' s');
  const P = (a, b) => (b ? Math.round(100 * a / b) + '%' : '–');
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const clock = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  function behaviour(g, o, soon) {
    Viz.card(g, 'When you play', { wide: true, sub: 'Answers per weekday and hour.' },
      b => Viz.heat(b, { label: 'Answers per weekday and hour', none: soon, rows: WD, cols: Array.from({ length: 24 }, (_, h) => h + 'h'), wide: 44, get: (r, c) => { const x = o.week[r][c]; return { v: x.n, tip: [WD[r] + ', ' + c + ':00', [[String(x.n), 'answers'], [P(x.ok, x.n), 'right']]] }; } }));
    const hours = o.hours.map((x, h) => ({ ...x, h })).filter(x => x.n >= 5);
    Viz.card(g, 'Best time of the day', { sub: 'Share right per hour, with at least 5 answers.', table: { head: ['Hour', 'Answers', 'Right'], rows: hours.map(x => [x.h + ':00', x.n, P(x.ok, x.n)]) } },
      b => Viz.columns(b, { label: 'Share right per hour', max: 100, fmt: v => Math.round(v) + '%', none: soon, data: hours.map(x => ({ x: x.h + 'h', v: [100 * x.ok / x.n], tip: [x.h + ':00 to ' + x.h + ':59', [[P(x.ok, x.n), 'right'], [String(x.n), 'answers']]] })) }));
    Viz.card(g, 'Do you get tired?', { sub: 'Share right from the first to the last answers of a dive.' },
      b => Viz.line(b, { label: 'Share right by place in the dive', max: 100, fmt: v => Math.round(v) + '%', none: soon, series: [{ cls: 'c1', dots: true }], pts: o.deep.map((x, i) => [x, i]).filter(([x]) => x.n >= 5).map(([x, i]) => { const t = i === 14 ? 'from 141' : (i * 10 + 1) + '–' + (i * 10 + 10); return { x: t, y: [100 * x.ok / x.n], tip: ['Answers ' + t, [[P(x.ok, x.n), 'right'], [String(x.n), 'answers']]] }; }) }));
    const sp = o.speed.map(x => ({ ...x, t: x.to === Infinity ? '30+' : x.from + '–' + x.to }));
    Viz.card(g, 'Time to answer', { sub: 'Seconds until Enter. Slow answers that are wrong show what does not sit yet.', legend: [['c1', 'right'], ['c2', 'wrong or with a hint']], table: { head: ['Seconds', 'Right', 'Wrong'], rows: sp.map(x => [x.t, x.right, x.wrong]) } },
      b => Viz.columns(b, { label: 'Time to answer', none: soon, data: sp.map(x => ({ x: x.t, v: [x.right, x.wrong], tip: [x.t + ' seconds', [[String(x.right), 'right', 'c1'], [String(x.wrong), 'wrong', 'c2'], [P(x.right, x.right + x.wrong), 'right']]] })) }));
    Viz.card(g, 'How you miss', { sub: 'What happened when an answer was wrong.' },
      b => Viz.parts(b, [{ k: 'Another answer', v: o.how[1], cls: 'c2' }, { k: 'A different command', v: o.how[4], cls: 'c2b' }, { k: 'Gave up', v: o.how[3], cls: 'cq' }, { k: 'Only a typo', v: o.how[2], cls: 'c1' }], { none: soon }));
    Viz.card(g, 'After a mistake', { sub: 'How often the next answer is right.' }, b => {
      const rows = [['after a right answer', o.after.right], ['after a wrong answer', o.after.wrong], ['with a bet', o.bets]].filter(([, x]) => x.n >= 5);
      Viz.bars(b, rows.map(([k, x], i) => ({ k, v: x.ok / x.n, text: P(x.ok, x.n), sub: x.n + ' answers', cls: i === 1 ? 'c2' : '' })), { max: 1, none: soon });
    });
    Viz.card(g, 'New against old cards', { sub: 'Share right by the stars a card has.' },
      b => Viz.bars(b, o.levels.map((x, i) => ({ k: i ? '★'.repeat(i) : 'new', v: x.n ? x.ok / x.n : 0, text: P(x.ok, x.n), sub: x.n + ' answers', n: x.n })).filter(x => x.n >= 3), { max: 1, none: soon }));
    Viz.card(g, 'What you mix up', { wide: true, sub: 'What you typed instead, and how often.' }, b => {
      if (!o.mix.length) return b.append(el('p', 'vz-empty', soon));
      const t = el('div', 'ls-mix');
      for (const m of o.mix) { const r = el('div'); r.append(el('code', 'no', m.typed), el('span', '', 'instead of'), el('code', '', m.want), el('b', '', m.n + '×')); t.append(r); }
      b.append(t);
    });
  }
  // o: build(). label: deck → name
  function page(host, o, label) {
    const soon = 'This is recorded since today. Play a little and it fills up.';
    const sum = o.days.reduce((a, d) => ({ r: a.r + d.right, w: a.w + d.wrong }), { r: 0, w: 0 }), wins = o.dives.filter(d => d.won).length;
    Viz.tiles(host, [
      { label: 'Answers', value: Viz.num(sum.r + sum.w), note: P(sum.r, sum.r + sum.w) + ' right', spark: o.days.map(d => d.right + d.wrong) },
      { label: 'Time in Lumen', value: mins(o.time), note: 'active time', spark: o.days.map(d => d.ms) },
      { label: 'Dives', value: String(o.dives.length), note: wins + (wins === 1 ? ' win' : ' wins'), spark: o.dives.map(d => d.points) },
      { label: 'Your cards', value: String(o.cards.own), note: 'of ' + o.cards.total },
      { label: 'They hold a week', value: String(o.cards.solid), note: P(o.cards.solid, o.cards.own) + ' of your cards' },
      { label: 'Longest streak', value: String(o.streak), note: 'right answers in a row' },
      { label: 'Time to answer', value: sec(o.median), note: 'in the middle, when right' },
      { label: 'Kept overnight', value: P(o.nights.kept, o.nights.of), note: o.nights.n + (o.nights.n === 1 ? ' morning check' : ' morning checks') },
    ]);
    Viz.insights(host, o.says);

    let g = Viz.section(host, 'Day by day');
    const days = o.days, X = d => dayName(d.d);
    Viz.card(g, 'Answers per day', { sub: 'Days before 16 December only show the answers that counted for your schedule.', legend: [['c1', 'right'], ['c2', 'wrong or with a hint']],
      table: { head: ['Day', 'Right', 'Wrong', 'Share right'], rows: days.slice().reverse().map(d => [dayLong(d.d), d.right, d.wrong, P(d.right, d.right + d.wrong)]) } },
    b => Viz.columns(b, { label: 'Answers per day', data: days.map(d => ({ x: X(d), v: [d.right, d.wrong], tip: [dayLong(d.d), [[String(d.right), 'right', 'c1'], [String(d.wrong), 'wrong', 'c2'], [P(d.right, d.right + d.wrong), 'right']]] })) }));
    Viz.card(g, 'Time per day', { sub: 'Minutes in Lumen while you were active.', table: { head: ['Day', 'Time'], rows: days.slice().reverse().map(d => [dayLong(d.d), mins(d.ms)]) } },
      b => Viz.columns(b, { label: 'Time per day', fmt: v => Math.round(v) + ' min', none: soon, data: days.map(d => ({ x: X(d), v: [d.ms / MIN], tip: [dayLong(d.d), [[mins(d.ms), 'played']]] })) }));
    Viz.card(g, 'New and learned cards', { sub: 'New: you saw it for the first time. Learned: three right answers, spread out.', legend: [['c1', 'new'], ['cq', 'learned']],
      table: { head: ['Day', 'New', 'Learned'], rows: days.slice().reverse().map(d => [dayLong(d.d), d.fresh, d.grad]) } },
    b => Viz.columns(b, { label: 'New and learned cards per day', classes: ['c1', 'cq'], quiet: true, data: days.map(d => ({ x: X(d), v: [d.fresh, d.grad], tip: [dayLong(d.d), [[String(d.fresh), 'new', 'c1'], [String(d.grad), 'learned', 'cq']]] })) }));
    Viz.card(g, 'Share of right answers', { sub: 'Per day, with at least 5 answers.' },
      b => { const q = days.filter(d => d.right + d.wrong >= 5); Viz.line(b, { label: 'Share of right answers per day', max: 100, fmt: v => Math.round(v) + '%', series: [{ cls: 'c1', dots: true, area: true }], pts: q.map(d => ({ x: X(d), y: [100 * d.right / (d.right + d.wrong)], tip: [dayLong(d.d), [[P(d.right, d.right + d.wrong), 'right'], [String(d.right + d.wrong), 'answers']]] })) }); });

    g = Viz.section(host, 'Your dives', 'Points, cards and how long you lasted.');
    const D = o.dives.slice(-40), when = d => dayLong(localDay(d.at)) + ', ' + clock(d.at);
    Viz.card(g, 'Points per dive', { wide: true, sub: '★ is a win: every card right in one dive.',
      table: { head: ['Dive', 'Points', 'Cards', 'No mistake', 'Floor', 'Length', 'End'], rows: D.slice().reverse().map(d => [when(d), Viz.num(d.points), d.cards, d.clean, d.floor, d.ms ? mins(d.ms) : '–', d.won ? 'won' : d.end || '–']) } },
    b => Viz.columns(b, { label: 'Points per dive', height: 220, data: D.map(d => ({ x: dayName(localDay(d.at)), v: [d.points], star: d.won, tip: [when(d), [[Viz.num(d.points), 'points'], [String(d.cards), 'cards'], [String(d.clean), 'without a mistake'], ['Floor ' + d.floor, d.won ? 'won' : '']].concat(d.ms ? [[mins(d.ms), 'long']] : [])] })) }));
    Viz.card(g, 'Cards without a mistake', { sub: 'Share of the cards in each dive that were right every time.' },
      b => { const q = D.filter(d => d.cards >= 5); Viz.line(b, { label: 'Cards without a mistake per dive', max: 100, fmt: v => Math.round(v) + '%', series: [{ cls: 'c1', dots: true }], pts: q.map(d => ({ x: dayName(localDay(d.at)), y: [100 * d.clean / d.cards], tip: [when(d), [[P(d.clean, d.cards), 'without a mistake'], [d.clean + ' of ' + d.cards, 'cards']]] })) }); });
    Viz.card(g, 'Kept overnight', { sub: 'Every morning check: how many cards from the evening were still there.' },
      b => Viz.columns(b, { label: 'Kept overnight', max: 100, fmt: v => Math.round(v) + '%', none: o.nights.n ? 'Your ' + o.nights.n + (o.nights.n === 1 ? ' check' : ' checks') + ' so far: ' + o.nights.kept + ' of ' + o.nights.of + ' cards stayed. Single mornings show up from the next one on.' : 'Use Before sleep in the evening and check the cards in the morning.', data: o.mornings.map(m => ({ x: dayName(localDay(m.at)), v: [100 * m.kept / m.of], tip: [dayLong(localDay(m.at)), [[m.kept + ' of ' + m.of, 'cards stayed']]] })) }));

    g = Viz.section(host, 'How you play', 'When you are good, when you get tired, and how mistakes happen.');
    if (o.ans.n < 10) {   // one note instead of a wall of empty charts
      g.append(el('p', 'vz-empty', 'Your time of day, your speed, when you get tired, how you miss and what you mix up: Lumen writes this down from now on. After your next dive the charts are here.'));
      g.firstChild.style.gridColumn = '1 / -1';
    } else behaviour(g, o, soon);

    g = Viz.section(host, 'Your memory', 'How long your cards hold, and what comes back when.');
    Viz.card(g, 'How long your cards hold', { sub: 'Until a card has a 10% chance to be forgotten.', table: { head: ['Holds', 'Cards'], rows: o.memory.map(x => [x.k, x.n]) } },
      b => Viz.bars(b, o.memory.map(x => ({ k: x.k, v: x.n, text: String(x.n) }))));
    Viz.card(g, 'Coming back', { sub: 'Cards due on each of the next 14 days. The first column is today.', table: { head: ['Day', 'Cards'], rows: o.due.map(x => [dayLong(x.d), x.n]) } },
      b => Viz.columns(b, { label: 'Cards due per day', data: o.due.map((x, i) => ({ x: i ? dayName(x.d) : 'Today', v: [x.n], tip: [i ? dayLong(x.d) : 'Today', [[String(x.n), 'cards due']]] })) }));
    Viz.card(g, 'Subjects', { wide: true, sub: 'The bar shows how many cards of a subject you own.' }, b => {
      const t = el('div', 'ls-subj');
      const head = el('div', 'h');
      for (const x of ['', '', 'Cards', 'Right', 'Hold a week', 'Time']) head.append(el('span', '', x));
      t.append(head);
      for (const s of o.subjects) {
        const r = el('div'), bar = el('i');
        bar.style.setProperty('--w', (s.total ? 100 * s.own / s.total : 0) + '%');
        r.append(el('b', '', label(s.deck)), bar, el('span', '', s.own + ' of ' + s.total), el('span', '', P(s.right, s.tries)), el('span', '', String(s.solid)), el('span', '', sec(s.ms)));
        t.append(r);
      }
      b.append(t);
    });
    Viz.card(g, 'Your hardest cards', { sub: 'Share of wrong answers, with at least 5 tries.' },
      b => Viz.bars(b, o.hard.map(x => ({ k: x.k, v: x.v, text: Math.round(100 * x.v) + '%', sub: x.miss + ' of ' + x.n + ' wrong' })), { mono: true, cls: 'c2', none: 'No card with enough tries yet.' }));
    Viz.card(g, 'Your slowest cards', { sub: 'Your best time for each card, from the question to Enter.' },
      b => Viz.bars(b, o.slow.map(x => ({ k: x.k, v: x.v, text: sec(x.v) })), { mono: true, none: soon }));
  }
  return { KEEP, HOW, note, dive, build, page, localDay };
})();
if (typeof module === 'object') module.exports = LumenStats;
