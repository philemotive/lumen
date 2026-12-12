// typeahead: the coaching report page
'use strict';

/* ------------------------------------------------------------------ the coaching report */
// one page that explains, in depth, what to work on and why. every priority has five parts:
// what the data shows, what is going on, why it matters, the training plan, and how to tell it works.
const DEEP = {
  calibrate: {
    diag: 'Without a baseline every recommendation is a guess. Three 60 second tests are enough to estimate your speed, your accuracy and where you lose time, and they make every later number comparable.',
    plan: ['Three 60 second tests on the 200 most common words, on three different days if possible.', 'Type as you normally do: no warm-up tricks, no restarts after a mistake.'],
    measure: 'After the third test this report switches from general advice to your own numbers.',
  },
  accuracy: {
    diag: 'You are typing faster than your fingers can place keys reliably. Each error is not one wrong key but three actions (the wrong key, backspace, the right key) plus a break in rhythm while you notice it. Speed built on top of a high error rate does not hold: under pressure the errors multiply.',
    plan: ['Two to three blocks a day of 50 words with stop on error: the text only moves on with the right key.', 'Slow down by about 10%. The target is 97% and above, speed is allowed to drop for now.', 'Then one normal test with the same care, without the safety net.'],
    measure: 'Accuracy over your last 10 tests above 97%. Your speed may dip for a few days and then climb past where it was.',
  },
  safe: {
    diag: 'At this accuracy you are working comfortably inside your ability. Speed grows when you practise slightly above what feels comfortable, accepting a few more errors there, and then return to clean typing so the new speed settles.',
    plan: ['One minute with the pacer at 10% above your average, errors allowed.', 'Then a calm 60 second test, clean.', 'Repeat the pair two or three times per session.'],
    measure: 'Your average rises while accuracy stays at 97% or above.',
  },
  plateau: {
    diag: 'A plateau is the normal result of practising the same way at the same effort: the movements become automatic and stop improving. It ends when the practice changes, not when it gets longer.',
    plan: ['Bursts: every word three times, the third as fast as you can.', 'One pacer run at 10% above your average, errors allowed.', 'Your slowest letter pairs on their own, then inside words.'],
    measure: 'The daily average of the next practice days moves up by 2 wpm or more.',
  },
  consistency: {
    diag: 'Large swings between tests usually mean you sprint through easy words and stall on harder ones. The stalls cost more than the sprints win, and they are tiring.',
    plan: ['Read ahead on auto: eyes one word ahead of the fingers.', 'Type a touch below your sprint speed, so the hard words do not stop you.'],
    measure: 'The spread of your last 10 results gets smaller while the average holds.',
  },
  pairs: {
    diag: 'A word is only as fast as its slowest transition. A few letter pairs take far longer than your typical pair; they set the ceiling for every word that contains them. Usually the cause is an awkward reach: the same finger twice, or a jump across rows.',
    plan: ['The n-gram drill on your weak pairs, slowly, until each feels like one motion.', 'Then the adaptive training, which puts the same pairs into real words.'],
    measure: 'These pairs move down the list of slowest pairs on the stats page.',
  },
  keys: {
    diag: 'A key you miss at least twice as often as the others is a key your finger has not really found yet. It is not a speed problem but a location problem.',
    plan: ['The weak keys drill, slowly, looking at the screen and not at the keyboard.', 'Ten minutes, then back to normal tests.'],
    measure: 'The error rate of these keys on the keyboard map comes down to the level of the others.',
  },
  words: {
    diag: 'Your most common words should be your fastest, typed as one movement rather than letter by letter. When they are slow, you pay in every sentence.',
    plan: ['The slow words drill: each word repeated until it flows.', 'Bursts on the same words: the third repetition as fast as you can.'],
    measure: 'These words reach your average speed in the words table on the stats page.',
  },
  vocab: {
    diag: 'The 200 most common words are automatic for you. Real text is full of rarer words, and those now decide your speed.',
    plan: ['Switch time and words tests to the top 1000.', 'Keep one test a day on the 200 to track your speed on the same scale.'],
    measure: 'Your speed on the top 1000 closes in on your speed on the top 200.',
  },
  punct: {
    diag: 'Capitals, commas and full stops break the rhythm of fast typists in real writing: shift has to be pressed and released at exactly the right moment.',
    plan: ['Turn on punctuation in one 60 second test a day.'],
    measure: 'The gap between tests with and without punctuation gets smaller.',
  },
  habit: {
    diag: 'Skill is built between sessions, not in them: each session reactivates what the last one laid down. Long gaps let it fade before it is consolidated.',
    plan: ['Practise every day, even when it is only the 10 minute session.', 'Keep sessions short enough that you look forward to the next one.'],
    measure: 'Six or seven of the last seven days with practice.',
  },
  mixups: {
    diag: 'These are not random errors. The same few swaps make up a large part of all your wrong letters, which means a specific movement is wrong: a finger landing one key off, the wrong finger taking a key, or a finger already moving to the next letter.',
    plan: ['"My mistakes": a drill of exactly these letters and words, with stop on error.', 'Very slowly at first: the goal is the right movement, not speed.', 'Two short blocks a day for a week.'],
    measure: 'The count of these swaps per test goes down. The report recounts them every day.',
  },
  misspelled: {
    diag: 'A word you misspell again and again has a wrong pattern stored in your fingers, and every wrong repetition makes it stronger. It is not carelessness; it is a learned movement.',
    plan: ['Type each word slowly and right five times in a row.', 'Then "my mistakes" at normal speed.', 'Correct repetitions overwrite the old pattern; speed comes after.'],
    measure: 'These words drop off the list of words you get wrong.',
  },
  grammar: {
    diag: 'Vim commands are sentences: an operator (d, c, y) plus what it works on (iw, i(, $). Once you build them yourself you stop memorising single commands.',
    plan: ['One round of the vim grammar drill per day.', 'In real editing, say the sentence to yourself: change inside word, delete around paragraph.'],
    measure: 'Grammar rounds with 90% right on the first try.',
  },
  target: {
    diag: 'Today’s target sits 3 wpm above your recent speed. That is the zone where speed grows: just past comfortable, still under control.',
    plan: ['Chase it in a getaway at your own speed: every wrong key is a swerve, so keep your words clean.'],
    measure: 'The target is set a little higher whenever your recent speed rises.',
  },
  'hero-ko': {
    diag: 'Your hero lost hp to tests under 97% accuracy and to mistakes in things you already know. That is the game telling you the same as the accuracy numbers.',
    plan: ['Clean tests: every test at 98% or better heals.'],
    measure: 'Hp back above zero, and the hunt opens again.',
  },
};
const DECK_DEEP = {
  start: n => ({ diag: 'The ' + n + ' path starts with the basics and builds up. What you already know is sorted out after one or two clean answers, so the start is quick.', plan: ['One round of 10 cards a day on the learning path.'], measure: 'The first unit marked as known on the learn page.' }),
  due: n => ({ diag: 'Spaced repetition works best when a card is reviewed just before you would forget it. Overdue ' + n + ' cards are the ones slipping away right now, and each day makes them more expensive to recover.', plan: ['Clear the reviews before learning new commands.', 'Rounds of 20 until the backlog is gone.'], measure: 'Fewer than 10 cards due at the start of a day.' }),
  leech: n => ({ diag: 'Some ' + n + ' commands keep slipping. Repeating a card you keep missing rarely fixes it: the command has no anchor in real work yet.', plan: ['Read its use case and parts on the learn page.', 'Use each of them once in real work today.', 'Then the weak cards round.'], measure: 'They stop being underlined on the learn page.' }),
  load: n => ({ diag: 'Too many new ' + n + ' commands at once. New material sticks when most of a round is things you almost know.', plan: ['Rounds of 10, weak cards first, before new ones.'], measure: '80% or more right on the first try in your rounds.' }),
  pace: n => ({ diag: 'The ' + n + ' path is easy for you at this pace.', plan: ['Rounds of 30 cards.'], measure: 'Still 85% or more right on the first try.' }),
  unit: n => ({ diag: 'Units are learned in a block first, then mixed with everything else in your reviews. The mix is harder and holds better.', plan: ['Finish the current unit.', 'Use one of its commands in real work the same day.'], measure: 'The unit bar on the learn page fills up.' }),
  missed: n => ({ diag: 'These ' + n + ' commands are your real gaps, measured from your answers. A command you miss again and again usually has a twin you mix it up with.', plan: ['Look at each on the learn page: its parts and the commands it is easily mixed up with.', 'Use one of them in real work today.'], measure: 'They move off this list.' }),
};
function deepOf(f) {
  if (DEEP[f.id]) return DEEP[f.id];
  const m = /^(nvim|linux|c)-(\w+)$/.exec(f.id);
  if (m && DECK_DEEP[m[2]]) return DECK_DEEP[m[2]](m[1]);
  return { diag: f.why, plan: [f.how], measure: 'The finding disappears from this report.' };
}
const PRINCIPLES = [
  ['Accuracy before speed', 'Speed is the result of reliable movements, not the other way round. Errors cost three keystrokes and the rhythm; typists who push speed on top of errors stall, typists who are clean first keep improving.'],
  ['Deliberate practice', 'Improvement comes from working on specific weaknesses, at the edge of what you can do, with immediate feedback. Repeating what you already do well feels productive and changes little. That is why your drills are built from your own errors and slow spots.'],
  ['Spacing', 'Memory is strengthened by reviewing just before you would forget. Short daily sessions beat long rare ones, and the card schedule (1, 3, 7, 16 days and more) follows the same idea.'],
  ['Retrieval', 'Pulling a command out of memory strengthens it more than reading it again. That is why the decks always ask, and only show the answer when you need it.'],
  ['Blocks, then mixing', 'A new skill is learned best in a focused block. Once it exists, mixing it with everything else makes practice harder and the result more durable.'],
  ['Plateaus are normal', 'Progress comes in steps. A flat week is a signal to change the practice (bursts, pacer, new words), not a sign that you have reached your limit.'],
];
function coachSummary(d, list) {
  const goal = goalWpm(), top = list.find(x => x.sev === 'fix' || x.sev === 'grow');
  if (!d.n) return 'There is not enough data yet for a full report. Three 60 second tests and the coach can read your typing.';
  let s = 'Over your last ' + d.last.length + ' tests you type ' + r1(d.wpm) + ' wpm at ' + r1(d.acc) + '% accuracy.';
  if (d.slope != null) s += d.slope > 0.05 ? ' You are gaining about ' + r1(d.slope * 7) + ' wpm a week' + (d.wpm < goal ? ', which puts ' + goal + ' wpm about ' + Math.max(1, Math.round((goal - d.wpm) / d.slope / 7)) + ' weeks away.' : '.') : ' Your speed has been flat over the last practice days.';
  if (top) s += ' The biggest lever right now: ' + (top.head || top.what).replace(/\.$/, '').toLowerCase() + '.';
  return s;
}
function renderCoach() {
  const body = $('#coach-body');
  body.innerHTML = '';
  const { d, list } = insights();
  const pri = list.filter(x => x.sev === 'fix' || x.sev === 'grow').slice(0, 3), rest = list.filter(x => !pri.includes(x));

  const head = el('div', 'coach-head');
  head.appendChild(el('div', 'home-date', 'Coaching report, ' + new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })));
  head.appendChild(el('h1', '', pri.length ? 'Three things stand between you and ' + goalWpm() + ' wpm.' : 'Nothing urgent. Keep the rhythm.'));
  if (pri.length < 3 && pri.length) head.lastChild.textContent = (pri.length === 1 ? 'One thing stands' : 'Two things stand') + ' between you and ' + goalWpm() + ' wpm.';
  head.appendChild(el('p', 'lead', coachSummary(d, list)));
  body.appendChild(head);

  // key numbers
  const kpis = el('div', 'kpis');
  const kpi = (label, value, note, cls) => {
    const k = el('div', 'kpi' + (cls ? ' ' + cls : ''));
    k.appendChild(el('span', 'k', label));
    k.appendChild(el('b', '', value));
    k.appendChild(el('small', '', note));
    kpis.appendChild(k);
  };
  kpi('speed', d.n ? r1(d.wpm) + ' wpm' : '-', 'average of your last 10 time and words tests');
  kpi('accuracy', d.n ? r1(d.acc) + '%' : '-', 'target 97% or higher', d.n && d.acc < 97 ? 'bad' : '');
  kpi('cost of errors', d.n ? r1(Math.max(0, d.raw - d.wpm)) + ' wpm' : '-', 'how much faster you would be without mistakes');
  kpi('consistency', d.last.length >= 5 ? '±' + r1(d.sd) + ' wpm' : '-', 'spread from test to test');
  kpi('practice', d.active7 + ' of 7 days', 'days with practice this week', d.active7 <= 3 && d.since >= 6 ? 'bad' : '');
  kpi('commands', knownCount('nvim') + ' + ' + knownCount('linux') + ' + ' + knownCount('tmux') + ' + ' + knownCount('git') + ' + ' + knownCount('c'), 'nvim, linux, tmux, git and C lines you know');
  kpi('code speed', codeRating() ? r1(codeRating()) + ' wpm' : '-', 'last 10 code tests, goal 100 wpm', codeRating() && codeRating() < 60 ? 'bad' : '');
  kpi('total level', String(totalLevel()), 'all eight skills together, of ' + SKILLS.length * 99);
  kpis.classList.add('k4');
  body.appendChild(kpis);

  // the priorities, in depth
  if (pri.length) {
    body.appendChild(el('h2', '', 'Your priorities'));
    body.appendChild(el('p', 'sub', 'In order of impact. Each one: what the data shows, what is going on, why it matters, what to do, and how you will know it works.'));
    pri.forEach((f, i) => {
      const deep = deepOf(f), card = el('article', 'prio');
      const top = el('div', 'prio-top');
      top.appendChild(el('span', 'n', String(i + 1)));
      const t = el('div');
      t.appendChild(el('h3', '', f.head || f.what));
      t.appendChild(el('span', 'tag ' + f.sev, f.area + (f.sev === 'fix' ? ': fix first' : ': next step')));
      top.appendChild(t);
      card.appendChild(top);
      const grid = el('div', 'prio-grid');
      const part = (label, content) => {
        const p = el('div', 'part');
        p.appendChild(el('h4', '', label));
        if (Array.isArray(content)) { const ol = el('ol'); content.forEach(c => ol.appendChild(el('li', '', c))); p.appendChild(ol); }
        else p.appendChild(el('p', '', content));
        grid.appendChild(p);
      };
      part('What the data shows', f.what);
      part('What is going on', deep.diag);
      part('Why it matters', f.why);
      part('Your training plan', deep.plan);
      part('How you know it works', deep.measure);
      card.appendChild(grid);
      if (f.act) { const b = el('button', 'btn primary', f.act[0]); b.onclick = f.act[1]; card.appendChild(b); }
      body.appendChild(card);
    });
  }

  // the numbers behind it
  body.appendChild(el('h2', '', 'The numbers behind it'));
  const two = el('div', 'two');
  const chartBox = (title, legend) => {
    const card = el('div', 'chart-card');
    const t = el('div', 'chart-title', title);
    if (legend) { const l = el('span', 'legend'); l.innerHTML = legend; t.appendChild(l); }
    card.appendChild(t);
    const c = el('div', 'chart');
    card.appendChild(c);
    two.appendChild(card);
    return c;
  };
  const days = d.days.slice(-21).map(x => ({ x: x.x, avg: r1(x.avg), acc: r1(x.acc), n: x.n }));
  const c1 = chartBox('speed per day', '<i class="sw s1"></i>daily average <i class="sw ref"></i>goal');
  const c2 = chartBox('accuracy per day', '<i class="sw s1"></i>daily average <i class="sw ref"></i>97%');
  body.appendChild(two);
  const tip = p => dayLabelLong(p.x) + '\naverage  ' + p.avg + ' wpm\naccuracy ' + p.acc + '%\ntests    ' + p.n;
  if (days.length) {
    lineChart(c1, days, [{ get: () => goalWpm(), cls: 'ref', flat: true }, { get: p => p.avg, cls: 's1' }], { xfmt: dayLabel, tip });
    lineChart(c2, days, [{ get: () => 97, cls: 'ref', flat: true }, { get: p => p.acc, cls: 's1' }], { xfmt: dayLabel, yfmt: v => v + '%', tip, max: 100 });
  } else { c1.appendChild(el('div', 'empty-state', 'No tests yet.')); c2.appendChild(el('div', 'empty-state', 'No tests yet.')); }
  const two2 = el('div', 'two');
  const listCard = (title, rows, empty) => {
    const card = el('div', 'card');
    card.appendChild(el('h3', '', title));
    if (!rows.length) card.appendChild(el('p', 'muted', empty));
    const max = Math.max(1, ...rows.map(r => r[1]));
    for (const [label, v, note] of rows) {
      const r = el('div', 'bar-row wide');
      r.appendChild(el('span', 'k', label));
      const tr = el('div', 'track'), f = el('div', 'fill');
      f.style.width = (v / max) * 100 + '%';
      tr.appendChild(f);
      r.appendChild(tr);
      r.appendChild(el('span', 'v', note));
      card.appendChild(r);
    }
    two2.appendChild(card);
  };
  listCard('where your wrong letters come from', topSubs().slice(0, 6).map(s => [s.got + ' for ' + s.want, s.n, s.n + 'x']), 'Not enough mistakes recorded yet.');
  listCard('words you get wrong most', mistakeWords().slice(0, 6).map(x => [x.w, x.bad, x.bad + ' of ' + x.n]), 'No word goes wrong repeatedly.');
  body.appendChild(two2);

  // what you have achieved
  body.appendChild(el('h2', '', 'How far you have come'));
  const typed = d.typing.reduce((s, r) => s + (r.chars ? r.chars[0] : 0), 0);
  const secs = d.real.reduce((s, r) => s + (r.duration || 0), 0);
  const first = d.days.slice(0, 3), lastd = d.days.slice(-3);
  const gain = first.length && lastd.length && d.days.length >= 6 ? mean(lastd.map(x => x.avg)) - mean(first.map(x => x.avg)) : null;
  const ach = el('div', 'kpis');
  const a = (label, value, note) => { const k = el('div', 'kpi'); k.appendChild(el('span', 'k', label)); k.appendChild(el('b', '', value)); k.appendChild(el('small', '', note)); ach.appendChild(k); };
  a('since the start', gain == null ? '-' : (gain >= 0 ? '+' : '') + r1(gain) + ' wpm', 'first three practice days against the last three');
  a('time practised', Math.round(secs / 60) + ' min', 'in ' + d.real.length + ' finished rounds');
  a('words typed', String(Math.round(typed / 5)), 'correct words in typing tests');
  a('best streak', bestStreak() + (bestStreak() === 1 ? ' day' : ' days'), 'days in a row with practice');
  a('total skill level', String(totalLevel()), 'of ' + SKILLS.length * SK_MAX + ', every level earned by its rules');
  a('city', totalStars() + ' stars', DISTRICTS.filter(districtOpen).length + ' of ' + DISTRICTS.length + ' districts open');
  body.appendChild(ach);

  if (rest.length) {
    body.appendChild(el('h2', '', 'Also on the radar'));
    const box = el('div', 'findings');
    rest.forEach(f => box.appendChild(findingEl(f, false)));
    body.appendChild(box);
  }

  body.appendChild(el('h2', '', 'Why the training works this way'));
  const pr = el('div', 'principles');
  for (const [t, p] of PRINCIPLES) {
    const c = el('div', 'principle');
    c.appendChild(el('h4', '', t));
    c.appendChild(el('p', '', p));
    pr.appendChild(c);
  }
  body.appendChild(pr);
}
function bestStreak() {
  const days = [...new Set(DB.results.filter(r => !isBonus(r)).map(dn))].sort((a, b) => a - b);
  let best = 0, run = 0;
  days.forEach((x, i) => { run = i && x === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}
