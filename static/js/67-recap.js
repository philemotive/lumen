// typeahead: the recap of the day. once the daily session is done, the Today page opens with what went
// well, where you are getting better and what to focus on tomorrow. the next morning, until the new
// session is done, the focus stays as one line on top of the page.
// everything is computed from the saved results, so nothing extra is stored and past days work too.
'use strict';

const Recap = (() => {
  const DRILLS = ['time', 'words', 'train', 'ngram', 'ahead'];
  const BACK = 3;      // compare with the last three practice days that had the same drill ...
  const WINDOW = 30;   // ... but nothing older than this many days
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const one = v => Math.round(v * 10) / 10;
  const isTyping = r => !r.unit && !r.game && DRILLS.includes(r.mode) && r.sub !== 'story' && r.wpm > 0 && r.acc > 0;
  const isTest = r => r.mode === 'time' || r.mode === 'words';
  const keyOf = r => r.mode + '|' + (r.sub || '');

  // the names the session plan uses
  function nameOf(r) {
    const s = r.sub || '';
    if (r.mode === 'time') return s.replace(/^(\d+)s/, '$1 second test');
    if (r.mode === 'words') return (/punct/.test(s) ? 'real text' : /1k/.test(s) ? 'wider words' : 'clean run') + ' (' + parseInt(s, 10) + ' words)';
    if (r.mode === 'ngram') return /weak/.test(s) ? 'slow pairs' : 'letter groups';
    if (r.mode === 'ahead') return 'read ahead';
    if (/^adaptive/.test(s)) return 'accuracy drill';
    if (/^mistakes/.test(s)) return 'my mistakes';
    if (/^bursts/.test(s)) return 'sprints';
    return s.split(' · ')[0] || 'drill';
  }

  // results of the last practice days before `day` that match
  function before(typing, day, dayOf, match) {
    const past = typing.filter(r => dayOf(r) < day && dayOf(r) >= day - WINDOW && match(r));
    const days = [...new Set(past.map(dayOf))].sort((a, b) => b - a).slice(0, BACK);
    return past.filter(r => days.includes(dayOf(r)));
  }

  // x: { pairs: ['ab'], words: ['word'], swap: { want, got }, streak }
  function build(results, day, dayOf, x = {}) {
    const typing = results.filter(isTyping), now = typing.filter(r => dayOf(r) === day);
    if (!now.length) return null;
    const tests = now.filter(isTest), minute = now.filter(r => r.mode === 'time' && r.sub === '60s');
    const acc = avg((tests.length ? tests : now).map(r => r.acc));
    const min = Math.max(1, Math.round(now.reduce((s, r) => s + (r.duration || 0), 0) / 60));
    const words = Math.round(now.reduce((s, r) => s + ((r.chars && r.chars[0]) || 0), 0) / 5);
    const best = minute.length ? Math.max(...minute.map(r => r.wpm)) : 0;

    /* getting better: the same drill, today against the last days */
    const groups = new Map();
    for (const r of now) { if (!groups.has(keyOf(r))) groups.set(keyOf(r), []); groups.get(keyOf(r)).push(r); }
    const drills = [...groups].map(([k, rs]) => {
      const old = before(typing, day, dayOf, r => keyOf(r) === k);
      return { mode: rs[0].mode, name: nameOf(rs[0]), wpm: avg(rs.map(r => r.wpm)), acc: avg(rs.map(r => r.acc)),
        old: old.length ? { wpm: avg(old.map(r => r.wpm)), acc: avg(old.map(r => r.acc)) } : null };
    });
    const better = [];
    const oldTests = before(typing, day, dayOf, isTest);
    if (tests.length && oldTests.length) {
      const was = avg(oldTests.map(r => r.acc));
      if (acc - was >= 0.3) better.push({ id: 'acc', name: 'accuracy in tests', from: one(was) + '%', to: one(acc) + '%', gain: '+' + one(acc - was), score: (acc - was) * 5 });
    }
    for (const g of drills.filter(g => g.old)) {
      const dw = g.wpm - g.old.wpm, da = g.acc - g.old.acc;
      // faster only counts when it was not bought with mistakes, cleaner only when it did not cost the speed
      if (dw >= 1.5 && da > -1) better.push({ id: g.mode, name: g.name, from: Math.round(g.old.wpm), to: Math.round(g.wpm) + ' wpm', gain: '+' + Math.max(1, Math.round(g.wpm) - Math.round(g.old.wpm)), score: (dw / g.old.wpm) * 100 });
      else if (da >= 0.5 && dw > -1.5) better.push({ id: g.mode, name: g.name, from: one(g.old.acc) + '%', to: one(g.acc) + '%', gain: '+' + one(da), score: da * 3 });
    }
    better.sort((a, b) => b.score - a.score);

    /* what went well today */
    const well = [];
    const add = (id, score, head, text) => well.push({ id, score, head, text });
    const oldMinutes = typing.filter(r => dayOf(r) < day && r.mode === 'time' && r.sub === '60s').map(r => r.wpm);
    const oldBest = oldMinutes.length ? Math.max(...oldMinutes) : 0;
    if (oldMinutes.length >= 3 && best > oldBest) add('record', 100, 'New personal best: ' + one(best) + ' wpm', 'Your fastest 60 seconds so far. The old best was ' + one(oldBest) + '.');
    if (tests.length && acc >= 97) add('clean', 80, one(acc) + '% accuracy in your tests', 'On target. Clean typing is what lets the speed grow.');
    const order = tests.slice().sort((a, b) => a.ts - b.ts), half = Math.floor(order.length / 2);
    if (half >= 2) {
      const a = avg(order.slice(0, half).map(r => r.wpm)), b = avg(order.slice(-half).map(r => r.wpm));
      if (b - a >= 3) add('finish', 60, 'You finished stronger than you started', 'Your tests went from ' + Math.round(a) + ' to ' + Math.round(b) + ' wpm during the day.');
    }
    const cleanest = now.filter(r => (r.keystrokes || 0) >= 200).sort((a, b) => b.acc - a.acc)[0];
    if (cleanest && cleanest.acc >= 98) add('run', 40, 'Cleanest run: ' + one(cleanest.acc) + '%', 'In “' + nameOf(cleanest) + '”, with ' + (cleanest.errors || 0) + (cleanest.errors === 1 ? ' mistake' : ' mistakes') + ' in ' + cleanest.keystrokes + ' keys.');
    add('work', 30, min + (min === 1 ? ' minute' : ' minutes') + ' of focused typing', 'About ' + words.toLocaleString('en') + ' words' + (x.streak >= 2 ? ', and ' + x.streak + ' days in a row' : '') + '.');
    well.sort((a, b) => b.score - a.score);

    /* the focus of the next day */
    const focus = [];
    const aim = (id, score, head, why, how) => focus.push({ id, score, head, why, how });
    if (tests.length && acc < 97) aim('accuracy', 100, 'Accuracy first', one(acc) + '% in your tests today. The target is 97%.', 'Type about 10% slower in the clean runs. The speed comes back on its own.');
    const pair = drills.find(g => g.name === 'slow pairs'), pairs = (x.pairs || []).slice(0, 4);
    if (pairs.length >= 3) {
      aim('pairs', 60 + (pair && pair.old && pair.wpm < pair.old.wpm ? 20 : 0), 'Your slow letter pairs: ' + pairs.join(', '),
        pair ? 'The pair drill ran at ' + Math.round(pair.wpm) + ' wpm' + (pair.old && Math.round(pair.old.wpm) > Math.round(pair.wpm) ? ', after ' + Math.round(pair.old.wpm) + ' on the days before' : '') + (minute.length ? '. Your minute is at ' + Math.round(avg(minute.map(r => r.wpm))) : '') + '.' : 'They take you the longest of all pairs.',
        'Roll each pair as one motion: the second finger moves while the first key is still going up.');
    }
    const loose = drills.filter(g => g.acc < 96.5 && !(g.mode === 'time' || g.mode === 'words')).sort((a, b) => a.acc - b.acc)[0];
    if (loose) aim('loose', 55 + (96.5 - loose.acc) * 10, 'Cleaner in “' + loose.name + '”', one(loose.acc) + '% accuracy, your least clean drill today.',
      loose.mode === 'ahead' ? 'Keep your eyes one word ahead, but let the fingers finish the word they are on.' : 'Start slower than feels natural and speed up only after ten clean words.');
    const slower = drills.filter(g => g.old && g.name !== 'slow pairs' && g !== loose && g.old.wpm - g.wpm >= 2 && g.acc - g.old.acc < 0.5).sort((a, b) => (a.wpm - a.old.wpm) - (b.wpm - b.old.wpm))[0];
    if (slower) aim('slower', 50, 'Bring “' + slower.name + '” back up', Math.round(slower.wpm) + ' wpm today, ' + Math.round(slower.old.wpm) + ' on the days before.', 'One slower day is normal. Aim for an even rhythm, not for a sprint.');
    if (tests.length && acc >= 97.5) aim('push', 45, 'You have room to push', one(acc) + '% in your tests is clean enough to go faster.', 'In the sprints and the push minute, go a little above comfort. A few mistakes are fine there.');
    const ws = (x.words || []).slice(0, 3);
    if (ws.length) aim('words', 40, 'Words to watch: ' + ws.join(', '), 'You get these wrong most often.' + (x.swap ? ' Your most common slip: ' + x.swap.got + ' instead of ' + x.swap.want + '.' : ''), 'Type them slowly and right in “my mistakes”.');
    if (!focus.length) aim('steady', 0, 'The same again', 'Nothing stands out as a problem.', 'Keep the rhythm. Regular practice does the rest.');
    focus.sort((a, b) => b.score - a.score);

    const has = id => well.some(w => w.id === id);
    const title = has('record') ? 'Your fastest minute yet.' : better.length >= 2 ? 'You are getting better.' : has('clean') ? 'A clean day.' : 'Done for today. Well practised.';
    return { day, title, min, acc, best, well: well.slice(0, 3), better: better.slice(0, 4), compared: drills.some(g => g.old), focus: focus.slice(0, 3),
      target: minute.length ? { wpm: Math.round(avg(minute.map(r => r.wpm))) + 1, acc: 97 } : null };
  }

  // the last day with a finished daily session, at most a week back
  function lastDay(results, today, dayOf) {
    const days = results.filter(r => r.mode === 'session' && dayOf(r) < today && dayOf(r) >= today - 7).map(dayOf);
    return days.length ? Math.max(...days) : null;
  }
  return { build, lastDay, nameOf };
})();

/* ------------------------------------------------------------------ on the Today page */
function recapOf(day) {
  const swap = topSubs()[0];
  return Recap.build(DB.results, day, dn, {
    pairs: weakBigrams().filter(b => /^[a-z]{2}$/.test(b.k) && b.n >= 8).map(b => b.k),
    words: mistakeWords().map(w => w.w), swap, streak: day === todayNum() ? streakDays() : 0,
  });
}
const recapWeekday = day => new Date(day * 864e5).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' });
// the full recap once today's session is done, yesterday's focus before that, or nothing
function recapEl() {
  const today = todayNum();
  if (sessionDoneReal()) { const r = recapOf(today); return r && recapPanel(r); }
  const last = Recap.lastDay(DB.results, today, dn), r = last == null ? null : recapOf(last);
  return r && recapStrip(r);
}
function recapTarget(t) { return '60 seconds at ' + t.wpm + ' wpm, with ' + t.acc + '% accuracy'; }
function recapStrip(r) {
  const box = el('section', 'recap-strip'), f = r.focus[0];
  box.appendChild(el('span', 'recap-k', 'Focus from ' + recapWeekday(r.day)));
  box.appendChild(el('b', '', f.head));
  box.appendChild(el('span', '', f.how + (r.target ? ' Today’s target: ' + recapTarget(r.target) + '.' : '')));
  return box;
}
function recapPanel(r) {
  const box = el('section', 'recap');
  box.setAttribute('aria-label', 'Recap of today');
  const head = el('div', 'recap-head'), left = el('div');
  left.appendChild(el('div', 'recap-k', recapWeekday(r.day) + '’s recap'));
  left.appendChild(el('h2', 'recap-title', r.title));
  head.appendChild(left);
  const facts = el('div', 'recap-facts');
  const fact = (v, unit, label) => { const x = el('div'), b = el('b', '', v); b.appendChild(el('small', '', unit)); x.appendChild(b); x.appendChild(el('span', '', label)); facts.appendChild(x); };
  if (r.best) fact(String(Math.round(r.best)), ' wpm', 'best minute');
  fact(String(Math.round(r.acc * 10) / 10), '%', 'accuracy');
  fact(String(r.min), ' min', 'typing');
  head.appendChild(facts);
  box.appendChild(head);

  const cols = el('div', 'recap-cols');
  const col = title => { const c = el('div', 'recap-col'); c.appendChild(el('h3', '', title)); cols.appendChild(c); return c; };
  const well = col('What went well');
  for (const w of r.well) { const p = el('div', 'recap-item'); p.appendChild(el('b', '', w.head)); p.appendChild(el('span', '', w.text)); well.appendChild(p); }

  const better = col('Getting better');
  for (const b of r.better) {
    const row = el('div', 'recap-gain');
    row.appendChild(el('span', 'nm', b.name));
    row.appendChild(el('i', '', b.gain));
    const v = el('span', 'v', b.from + ' → ');
    v.appendChild(el('b', '', String(b.to)));
    row.appendChild(v);
    better.appendChild(row);
  }
  better.appendChild(el('p', 'recap-note', r.better.length ? 'Compared with the last days you did the same drill, up to three.'
    : r.compared ? 'Level with your last days. Progress shows over weeks, and today was part of it.' : 'Nothing to compare yet. From the next session on, your progress shows here.'));

  const focus = col('Focus for tomorrow');
  r.focus.forEach((f, i) => {
    const p = el('div', 'recap-item' + (i ? '' : ' first'));
    p.appendChild(el('b', '', f.head));
    p.appendChild(el('span', '', i ? f.how : f.why + ' ' + f.how));
    focus.appendChild(p);
  });
  if (r.target) { const t = el('p', 'recap-target', 'Target: '); t.appendChild(el('b', '', recapTarget(r.target))); focus.appendChild(t); }
  box.appendChild(cols);
  return box;
}
