// Lumen: the findings and the daily session plan
'use strict';

/* ------------------------------------------------------------------ coach: what your data says */
function coachData() {
  const today = todayNum();
  const real = DB.results.filter(r => !isBonus(r));
  const typing = real.filter(r => !r.unit && !r.game);
  const core = typing.filter(r => r.mode === 'time' || r.mode === 'words');
  const last = core.slice(-10);
  const d = { today, real, typing, core, last, n: core.length };
  d.wpm = last.length ? mean(last.map(r => r.wpm)) : 0;
  d.raw = last.length ? mean(last.map(r => r.raw || r.wpm)) : 0;
  d.acc = last.length ? mean(last.map(r => r.acc)) : 0;
  d.sd = last.length >= 5 ? Math.sqrt(mean(last.map(r => Math.pow(r.wpm - d.wpm, 2)))) : 0;
  const byDay = new Map();
  for (const r of core) {
    if (!byDay.has(dn(r))) byDay.set(dn(r), []);
    byDay.get(dn(r)).push(r);
  }
  d.days = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([x, rs]) => ({ x, n: rs.length, avg: mean(rs.map(r => r.wpm)), acc: mean(rs.map(r => r.acc)), rs }));
  d.active7 = new Set(real.filter(r => dn(r) > today - 7).map(dn)).size;
  d.since = real.length ? today - Math.min(...real.map(dn)) : 0;   // days since your first result
  // trend: least-squares slope over the last 14 practice days, in wpm per day
  d.slope = null;
  const pts = d.days.slice(-14);
  if (pts.length >= 5) {
    const mx = mean(pts.map(p => p.x)), my = mean(pts.map(p => p.avg));
    const den = pts.reduce((s, p) => s + Math.pow(p.x - mx, 2), 0);
    if (den > 0) d.slope = pts.reduce((s, p) => s + (p.x - mx) * (p.avg - my), 0) / den;
  }
  // warm-up: how much slower the first two tests of a day are than the rest
  const warm = d.days.slice(-10).filter(x => x.n >= 5).map(x => mean(x.rs.slice(2).map(r => r.wpm)) - mean(x.rs.slice(0, 2).map(r => r.wpm)));
  d.warm = warm.length >= 2 ? mean(warm) : null;
  return d;
}
function goalWpm() { return Math.max(20, Math.min(300, +lsGet('goal', 120) || 120)); }

// every finding says what was seen, why it matters and what to do about it
function insights() {
  const d = coachData(), out = [];
  const add = o => out.push(o);
  const drill = (label, mode, o) => [label, () => startDrill(mode, o)];
  const t60 = { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' };

  if (d.n < 3) {
    add({ id: 'calibrate', area: 'typing', sev: 'grow', pri: 100, head: 'First, a baseline.',
      what: 'The coach needs ' + (3 - d.n) + ' more 60 second ' + (3 - d.n === 1 ? 'test' : 'tests') + ' to read your typing.',
      why: 'Three tests are enough to see your speed, your accuracy and where you lose time. Until then the advice here is general.',
      how: 'Type the way you normally type. No warm-up tricks, no second attempts.', act: drill('60 second test', 'time', t60) });
  } else {
    const cost = Math.max(0, d.raw - d.wpm);
    if (d.acc < 95) {
      add({ id: 'accuracy', area: 'typing', sev: 'fix', pri: 95 + (95 - d.acc), head: 'Accuracy is the brake today.',
        what: r1(d.acc) + '% accuracy over your last ' + d.last.length + ' tests. The target is 97%.',
        why: 'Every mistake costs three keystrokes (wrong key, backspace, right key) and breaks your rhythm. Your fingers move at ' + Math.round(d.raw) + ' wpm but only ' + Math.round(d.wpm) + ' count: errors cost you about ' + r1(cost) + ' wpm.',
        how: 'Slow down by about 10% and type clean. Start with stop on error, then keep the same care in a normal test.',
        act: drill('accuracy drill', 'train', { kind: 'adaptive', count: 50, strict: true }) });
    } else if (d.acc < 97) {
      add({ id: 'accuracy', area: 'typing', sev: 'grow', pri: 70, head: 'Two points of accuracy to go.',
        what: r1(d.acc) + '% accuracy over your last ' + d.last.length + ' tests. The target is 97%.',
        why: 'Fast typists are clean first. Right now mistakes cost you about ' + r1(cost) + ' wpm, and they cost more the faster you get.',
        how: 'Keep your speed where it is and take the errors out. A clean run of 50 words is the drill.',
        act: drill('clean run', 'words', { count: 50, wordset: '200', punct: false, numbers: false, pace: 'off' }) });
    } else if (d.acc >= 98.5 && d.n >= 10) {
      add({ id: 'safe', area: 'typing', sev: 'grow', pri: 60, head: 'You are typing it safe.',
        what: r1(d.acc) + '% accuracy. That is cleaner than you need to be.',
        why: 'At this accuracy you are staying inside your comfortable speed. Speed grows in short stretches a little above comfort, where a few errors are the price.',
        how: 'Chase the pacer at 10% above your average for a minute, then go back to clean typing.',
        act: drill('pacer +10%', 'time', Object.assign({}, t60, { pace: '+10%' })) });
    } else {
      add({ id: 'acc-ok', area: 'typing', sev: 'keep', pri: 10,
        what: 'Accuracy is where it should be: ' + r1(d.acc) + '%.',
        why: 'Between 97 and 98.5% you are both fast and clean. Hold it there while the speed grows.', how: 'Nothing to change.' });
    }
    if (d.days.length >= 6) {
      const a = mean(d.days.slice(-3).map(x => x.avg)), b = mean(d.days.slice(-6, -3).map(x => x.avg));
      if (a - b < 1 && d.acc >= 95) {
        add({ id: 'plateau', area: 'typing', sev: 'grow', pri: 80, head: 'Your speed has stopped moving.',
          what: 'The last three practice days average ' + r1(a) + ' wpm, the three before ' + r1(b) + '.',
          why: 'Repeating the same test at the same effort keeps you where you are. Plateaus are normal; they end when the practice changes, not when it gets longer.',
          how: 'Alternate two blocks: one chasing the pacer at +10% where errors are allowed, one calm and clean. Add bursts for your most common words.',
          act: drill('bursts', 'train', { kind: 'bursts', count: 50, strict: false }) });
      } else if (a - b >= 2) {
        add({ id: 'rising', area: 'typing', sev: 'keep', pri: 20,
          what: 'You are getting faster: ' + r1(b) + ' to ' + r1(a) + ' wpm over your last six practice days.',
          why: 'The current mix works.', how: 'Change nothing. More volume would not help; staying regular does.' });
      }
    }
    if (d.last.length >= 8 && d.sd / Math.max(1, d.wpm) > 0.09) {
      add({ id: 'consistency', area: 'typing', sev: 'grow', pri: 55, head: 'Your speed swings from test to test.',
        what: 'Your results vary by about ' + r1(d.sd) + ' wpm around ' + Math.round(d.wpm) + '.',
        why: 'Big swings usually come from sprinting through easy words and stalling on the next hard one. An even rhythm is faster on average and far less tiring.',
        how: 'Practise looking one word ahead, and type a touch below your sprint speed so hard words do not stop you.',
        act: drill('read ahead', 'ahead', { level: 'auto', count: 50, wordset: '200' }) });
    }
    const bg = Object.entries(DB.bigrams).filter(([k, v]) => v[0] >= 8).map(([k, v]) => ({ k, ms: v[1] / v[0] })).sort((a, b) => a.ms - b.ms);
    if (bg.length >= 30) {
      const med = bg[Math.floor(bg.length / 2)].ms, slow = bg.slice(-4).reverse();
      if (slow[0].ms > med * 1.6) {
        add({ id: 'pairs', area: 'typing', sev: 'grow', pri: 65, head: 'A few letter pairs hold you back.',
          what: 'Slowest pairs: ' + slow.map(s => s.k).join(', ') + '. They take about ' + Math.round(slow[0].ms) + ' ms, your typical pair ' + Math.round(med) + ' ms.',
          why: 'A word is only as fast as its slowest transition. These few pairs set the ceiling for every word that contains them.',
          how: 'Drill them alone until each feels like one motion, then inside real words.',
          act: drill('pair drill', 'ngram', { kind: 'weak', top: 100, count: 50 }) });
      }
    }
    const tot = Object.values(DB.keys).reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
    const wk = tot[0] > 500 ? weakKeys().filter(k => k.rate > Math.max(0.04, (tot[1] / tot[0]) * 2)).slice(0, 3) : [];
    if (wk.length) {
      add({ id: 'keys', area: 'typing', sev: 'grow', pri: 50,
        what: 'You miss ' + wk.map(k => k.k).join(', ') + ' at least twice as often as your other keys.',
        why: 'A key you miss this often is one your finger has not really found yet. It slows every word it appears in.',
        how: 'Type words full of these letters, slowly, until the reach is automatic.',
        act: drill('weak keys', 'train', { kind: 'weak keys', count: 50, strict: false }) });
    }
    const sw = slowWords().filter(s => s.wpm > 0 && s.wpm < d.wpm).slice(0, 4);
    if (sw.length >= 3) {
      add({ id: 'words', area: 'typing', sev: 'grow', pri: 45,
        what: 'These common words run slower than your average: ' + sw.map(s => s.w).join(', ') + '.',
        why: 'Frequent words should be your fastest, typed as one movement. When they are not, you pay for it in every sentence.',
        how: 'Repeat each until it runs without thought.',
        act: drill('slow words', 'train', { kind: 'slow words', count: 50, strict: false }) });
    }
    if (d.wpm >= 80 && d.core.filter(r => /1k/.test(r.sub || '')).length < 5) {
      add({ id: 'vocab', area: 'typing', sev: 'grow', pri: 40,
        what: 'You only practise the 200 most common words.',
        why: 'At ' + Math.round(d.wpm) + ' wpm those are automatic. Real text is full of rarer words, and they now decide your speed.',
        how: 'Switch the word list to the top 1000.',
        act: drill('top 1000 words', 'words', { count: 50, wordset: '1k', punct: false, numbers: false, pace: 'off' }) });
    }
    if (d.wpm >= 95 && d.core.filter(r => /punct/.test(r.sub || '')).length < 5) {
      add({ id: 'punct', area: 'typing', sev: 'grow', pri: 38,
        what: 'You have not practised punctuation yet.',
        why: 'Capitals, commas and full stops are where fast typists lose their rhythm in real writing.',
        how: 'Turn on punctuation for your 60 second tests.',
        act: drill('with punctuation', 'time', { seconds: 60, wordset: '1k', punct: true, numbers: false, pace: 'off' }) });
    }
    if (d.warm != null && d.warm >= 3) {
      add({ id: 'warm', area: 'typing', sev: 'info', pri: 18,
        what: 'You need about two tests to warm up: after them you are ' + r1(d.warm) + ' wpm faster.',
        why: 'Cold fingers and attention need a few minutes. The first results of a day say little about your level.',
        how: 'Do not judge yourself by the first tests. The daily session starts with a warm-up that does not count.' });
    }
  }

  if (d.since >= 6 && d.active7 <= 3) {
    add({ id: 'habit', area: 'habit', sev: 'fix', pri: 85, head: 'Regular beats long.',
      what: 'You practised on ' + d.active7 + ' of the last 7 days.',
      why: 'Skill is built between sessions, not in them. Fifteen minutes every day beats two hours once a week, because each session reactivates what the last one laid down.',
      how: 'On busy days take the 10 minute session. A short session keeps the streak and the learning.',
      act: ['10 minute session', () => { lsSet('session.min', 10); startSession(); }] });
  } else if (d.since >= 6 && d.active7 >= 6) {
    add({ id: 'habit', area: 'habit', sev: 'keep', pri: 15,
      what: 'You practised on ' + d.active7 + ' of the last 7 days.',
      why: 'This regularity is what gets you to your goal.', how: 'Keep the sessions short enough that you look forward to the next one.' });
  }

  codeFinding(add, drill);
  for (const name of CMD_DECKS) {
    const deck = DECKS[name];
    const seen = deck.cards.filter(c => srsOf(c)), due = seen.filter(c => srsOf(c)[1] <= d.today), fresh = deck.cards.filter(c => !srsOf(c));
    const known = seen.filter(c => srsOf(c)[0] >= 3).length;
    const rounds = d.real.filter(r => r.mode === name && r.unit === 'cpm' && !r.per && r.sub !== 'grammar' && !/shown/.test(r.sub || '')).slice(-5);
    const asked = rounds.reduce((s, r) => s + r.chars[1], 0);
    const ft = rounds.length >= 3 && asked ? rounds.reduce((s, r) => s + r.chars[0], 0) / asked : null;
    const leeches = deck.cards.filter(isLeech);
    if (!seen.length) {
      add({ id: name + '-start', area: name, sev: 'grow', pri: 58,
        what: 'You have not started the ' + name + ' path.',
        why: name === 'c' ? 'It starts with hello world and builds up to pointers, structs, memory and the build. You type real lines of C, so the syntax goes into your fingers while you learn what it means.'
          : name === 'nvim' ? 'It starts with the commands you need to survive and builds up to the ones that make editing fast. What you already know is sorted out after one or two clean answers.'
          : name === 'net' ? 'It starts at zero: is the machine online, what is an IP address, what does DNS do. Then ports, HTTP with curl, ssh tunnels and finally reading real packets. Every card has a real situation.'
          : name === 'tmux' ? 'Sessions that survive a dropped connection, windows, panes, copy mode, your config and scripts that build your workspace. Keys are real keys: ctrl+b, then the key.'
          : name === 'git' ? 'It starts with init, add and commit and goes all the way to rebase, the reflog and the objects inside .git. Every command comes with a real situation where you need it.'
          : 'It starts with ls and cd and builds up to pipes, permissions and remote work. What you already know is sorted out after one or two clean answers.',
        how: 'One round of 10 cards takes about two minutes.', act: drill('start ' + name, name, { set: 'path', count: 10, show: false }) });
      continue;
    }
    if (due.length >= 20) {
      add({ id: name + '-due', area: name, sev: 'fix', pri: 78, head: due.length + ' ' + name + ' cards are waiting.',
        what: due.length + ' ' + name + ' cards are due for review.',
        why: 'A review works best just before you would forget. Overdue cards are the ones slipping away right now, and every day makes them more expensive to get back.',
        how: 'Clear the reviews before adding new commands. The learning path does this by itself: new cards only appear when the backlog is small.',
        act: drill('review ' + name, name, { set: 'path', count: 20, show: false }) });
    } else if (due.length) {
      add({ id: name + '-due', area: name, sev: 'grow', pri: 52,
        what: due.length + ' ' + name + (due.length === 1 ? ' card is' : ' cards are') + ' due today.',
        why: 'Short daily reviews keep what you learned. Skipping them means learning it again.',
        how: 'One round is enough.', act: drill('review ' + name, name, { set: 'path', count: Math.min(30, Math.max(10, Math.ceil(due.length / 10) * 10)), show: false }) });
    }
    // the commands you actually miss, counted from your answers
    const missed = deck.cards.map(c => ({ c, st: DB.vim[c.id] })).filter(x => x.st && x.st[0] - x.st[1] >= 2 && !isLeech(x.c))
      .sort((a, b) => (b.st[0] - b.st[1]) - (a.st[0] - a.st[1])).slice(0, 4);
    if (missed.length >= 2) {
      add({ id: name + '-missed', area: name, sev: 'grow', pri: 60,
        what: 'The ' + name + ' commands you get wrong most: ' + missed.map(x => x.c.keys + ' (' + (x.st[0] - x.st[1]) + ' of ' + x.st[0] + ')').join(', ') + '.',
        why: 'These are measured from your answers, not guessed. A command you miss again and again usually has a twin you mix it up with.',
        how: 'Open each on the learn page: read its parts and the commands it is easily mixed up with. Then use one of them in real work today.',
        act: drill('weak cards', name, { set: 'weak', count: 10, show: false }) });
    }
    if (leeches.length) {
      add({ id: name + '-leech', area: name, sev: 'fix', pri: 62,
        what: 'These ' + name + ' commands keep slipping: ' + leeches.slice(0, 4).map(c => c.keys).join('   '),
        why: 'Repeating a card you keep missing does not fix it. A command sticks once you have needed it for real.',
        how: 'Read the use case on the learn page and use each of them in real work today. Then run the weak cards.',
        act: drill('weak cards', name, { set: 'weak', count: 10, show: false }) });
    }
    if (ft != null && ft < 0.65) {
      add({ id: name + '-load', area: name, sev: 'grow', pri: 57,
        what: 'Only ' + Math.round(ft * 100) + '% of your recent ' + name + ' answers were right on the first try.',
        why: 'That is the sign of too much new material at once. New commands stick when most of a round is things you almost know.',
        how: 'Take rounds of 10 and repeat the weak cards before moving on.',
        act: drill('weak cards', name, { set: 'weak', count: 10, show: false }) });
    } else if (ft != null && ft > 0.92 && fresh.length) {
      add({ id: name + '-pace', area: name, sev: 'keep', pri: 30,
        what: Math.round(ft * 100) + '% of your recent ' + name + ' answers were right on the first try.',
        why: 'The path is easy for you at this pace. You can take in new commands faster.', how: 'Use rounds of 30 cards.',
        act: drill('round of 30', name, { set: 'path', count: 30, show: false }) });
    }
    if (fresh.length) {
      const u = deck.units[fresh[0].unit], left = u.cards.filter(c => !srsOf(c)).length;
      add({ id: name + '-unit', area: name, sev: 'info', pri: 25,
        what: known + ' of ' + deck.cards.length + ' ' + name + ' commands known. ' + left + ' new ' + (left === 1 ? 'one' : 'ones') + ' left in "' + u.name + '".',
        why: 'Units are learned in a block first, then mixed with everything else in your reviews. That mix is what makes them hold.',
        how: 'Finish the unit, then use one of its commands in real work the same day.',
        act: drill('continue ' + name, name, { set: 'path', show: false }) });
    }
    if (name === 'nvim' && known >= 25 && d.real.filter(r => r.sub === 'grammar').length < 3) {
      add({ id: 'grammar', area: 'nvim', sev: 'grow', pri: 48, head: 'Time to learn the vim grammar.',
        what: 'You know ' + known + ' nvim commands. That is enough to start combining them.',
        why: 'Vim commands are sentences: an operator (d, c, y) plus what it works on (iw, i(, $). Once you build them yourself you stop memorising single commands, and ten operators times twenty objects are yours for free.',
        how: 'The grammar drill asks for combinations you have never practised as a pair.',
        act: drill('vim grammar', 'nvim', { set: 'grammar', count: 20, show: false }) });
    }
  }
  // your real typing mistakes: which letters you swap and which words go wrong
  const subs = topSubs(), subTotal = Object.values(DB.subs || {}).reduce((s, v) => s + v[0], 0);
  if (subs.length && subs[0].n >= 4) {
    const top3 = subs.slice(0, 3), share = top3.reduce((s, x) => s + x.n, 0) / Math.max(1, subTotal);
    add({ id: 'mixups', area: 'typing', sev: share >= 0.25 && top3[0].n >= 8 ? 'fix' : 'grow', pri: 64 + Math.min(26, top3[0].n), head: 'The same few swaps make most of your mistakes.',
      what: 'You typed ' + top3.map(x => x.got + ' instead of ' + x.want + ' (' + x.n + ' times)').join(', ') + '.',
      why: 'These ' + top3.length + ' swaps are ' + Math.round(share * 100) + '% of all your wrong letters. ' + mixupWhy(top3[0]),
      how: 'Type words with these letters slowly until the right finger goes there by itself, then at normal speed. "My mistakes" is built from exactly these.',
      act: drill('my mistakes', 'train', { kind: 'mistakes', count: 50, strict: true }) });
  }
  const mw = mistakeWords().slice(0, 5);
  if (mw.length >= 3) {
    add({ id: 'misspelled', area: 'typing', sev: 'grow', pri: 66,
      what: 'Words you get wrong most: ' + mw.map(x => x.w + ' (' + x.bad + ' of ' + x.n + ')').join(', ') + '.',
      why: 'A word you misspell again and again has a wrong pattern stored in your fingers, and every wrong repetition makes it stronger.',
      how: 'Type each one slowly and right a few times. Correct repetitions overwrite the old pattern; speed comes after.',
      act: drill('my mistakes', 'train', { kind: 'mistakes', count: 50, strict: true }) });
  }
  if (false && DB.hero && skReady(activeSkill())) {   // no trials any more: a full bar is a level up
    const id = activeSkill();
    add({ id: 'trial', area: 'skills', sev: 'info', pri: 35,
      what: SKILL[id].name + ' is waiting for its trial: the xp bar is full.',
      why: 'New ' + SKILL[id].name.toLowerCase() + ' xp is held back until you pass it. The trial is set just ahead of where you are, so it is the next real step.',
      how: trialFor(id, skOf(id).lvl).text, act: ['take the trial', () => showTrialBrief(id)] });
  }
  out.sort((a, b) => b.pri - a.pri);
  return { d, list: out };
}

/* ------------------------------------------------------------------ daily session: built from the findings */
const sessionMin = () => { const m = +lsGet('session.min', 20); return [10, 20, 30].includes(m) ? m : 20; };
// the theme of the day: the main typing block. weighted by what the coach found, never the same
// as yesterday, so the session changes from day to day but your biggest problem still comes most often.
const THEMES_OF_DAY = ['accuracy', 'speed', 'pairs', 'flow', 'symbols'];
function themeWeights(list) {
  const has = id => list.some(x => x.id === id && (x.sev === 'fix' || x.sev === 'grow'));
  return {
    accuracy: has('accuracy') ? 6 : 1.5,
    speed: has('accuracy') ? 0.5 : has('plateau') || has('safe') ? 5 : 2,
    pairs: has('pairs') ? 5 : weakBigrams().length >= 5 ? 1.5 : 0,
    flow: has('consistency') ? 4 : 1.5,
    symbols: has('punct') ? 3 : 1.5,
  };
}
function themeFor(day, list, avoid) {
  const w = themeWeights(list), rng = seeded(day * 131 + 7);
  const opts = THEMES_OF_DAY.filter(t => w[t] > 0 && t !== avoid);
  let x = rng() * opts.reduce((s, t) => s + w[t], 0);
  for (const t of opts) { x -= w[t]; if (x <= 0) return t; }
  return opts[0];
}
const todayTheme = list => themeFor(planDay(), list, themeFor(planDay() - 1, list));
const THEME_NAME = { accuracy: 'accuracy', speed: 'speed', pairs: 'letter pairs', flow: 'rhythm and flow', symbols: 'symbols and punctuation' };

function buildPlan(min, list) {
  // the daily session is typing only, with one goal: 120 wpm as soon as possible. commands are learned in
  // the descent and on their own pages. rounds of three blocks (clean, fast, flow) between a warm-up and a
  // measured run; how much speed and how much care is decided by your accuracy in the last measured runs:
  //   under 95.5%   clean first: every error costs the time of several letters (fixing it breaks the rhythm)
  //   95.5-97.5%    both
  //   over 97.5%    push: overspeed sprints and the chase of your best
  const wpm = Math.max(30, typingRating() || 60);
  const words = n => Math.round((n / wpm) * 60 + 10);
  const t60 = { seconds: 60, wordset: '200', punct: false, numbers: false };
  const P = [];
  // opt 0 is always in the plan. the higher the number, the earlier a step is dropped when time is short
  const add = (opt, mode, o, name, why, est) => P.push({ mode, o, name, why, est: Math.round(est), opt });
  const bench = DB.results.filter(r => r.mode === 'time' && r.wpm && r.acc).sort((a, b) => a.ts - b.ts).slice(-6);
  const acc = bench.length ? bench.reduce((a, r) => a + r.acc, 0) / bench.length : 96;
  const best = bench.length ? Math.max(...bench.map(r => r.wpm)) : wpm;
  const phase = acc < 95.5 ? 'clean' : acc > 97.5 ? 'push' : 'both';
  const at = Math.round(acc) + '% accuracy lately';

  // the warm-up: about two and a half minutes of easy words at your own speed (the fingers need 2 to 3 minutes)
  const warm = Math.max(40, Math.min(200, Math.round((150 / 1.3 - 10) * wpm / 60 / 5) * 5));
  add(0, 'train', { kind: 'adaptive', count: warm, strict: true }, 'warm-up', 'Two or three minutes, slow and clean, with stop on error. Loose hands, no rush: the first minutes of a day are the slowest, so nothing here counts.', words(warm) * 1.3);
  // as many rounds as the time holds (more than fit are made here; the extra ones are dropped below)
  // longer sessions get longer blocks (fewer stops), not only more of them
  const K = min >= 30 ? 2 : min >= 20 ? 1.6 : 1, n = x => Math.round(x * K / 5) * 5;
  const rounds = Math.max(2, Math.ceil(min / 3.5));
  for (let r = 0; r < rounds; r++) {
    const o = r;   // the first round always stays; later rounds go first when time is short
    // 1. clean: the errors, the slow pairs, the exact key
    if (r === 0 && mistakeDrill(25)) add(0, 'train', { kind: 'mistakes', count: n(40), strict: true }, 'my mistakes', 'The words you get wrong most and the letters you swap, with stop on error. ' + (phase === 'clean' ? at + ': this is what holds your speed back.' : 'Keep them from coming back.'), words(n(40)) * 1.3);
    else if (r % 2 === 1) add(o, 'ngram', { kind: 'weak', top: 100, count: n(60) }, 'slow pairs', 'Your slowest letter pairs, on their own, until each is one motion. Let the fingers overlap: press the next key while the last one is still going up.', words(n(50)));
    else if (r % 4 === 2 && mistakeDrill(25)) add(o, 'train', { kind: 'mistakes', count: n(40), strict: true }, 'my mistakes', 'Once more, the words you get wrong most: this time every one of them clean.', words(n(40)) * 1.3);
    else add(o, 'train', { kind: 'adaptive', count: n(50), strict: true }, 'accuracy', 'Nothing moves until you hit the right key. Speed follows accuracy.', words(n(50)) * 1.3);
    // 2. fast (while accuracy is the brake: mostly clean, with a sprint for contrast)
    if (phase === 'clean') {
      if (r % 3 === 1) add(o, 'train', { kind: 'bursts', count: n(45), strict: false }, 'sprints', 'Every word three times, the third one fastest, but only as fast as it stays right.', words(n(45)));
      else if (r % 3 === 2) add(o, 'time', Object.assign({ pace: 'avg' }, t60), 'steady minute', 'One minute, the same speed from the first word to the last, 98% right. No rushing at the start.', 68);
      else add(o, 'words', { count: n(75), wordset: '200', punct: false, numbers: false, pace: 'off' }, 'clean run', at + ': aim for 98%, however slow. Your clean runs are your fastest runs.', words(n(75)));
    } else if (r % 2 === 0) add(o, 'train', { kind: 'bursts', count: n(75), strict: false }, 'sprints', 'Every word three times, the third one as fast as you can. Mistakes are fine here: you teach the fingers a speed they do not know yet.', words(n(75)));
    else add(o, 'time', Object.assign({ pace: phase === 'push' ? 'best' : '+10%' }, t60), 'push', phase === 'push' ? 'Chase your best (' + Math.round(best) + ' wpm). Stay relaxed; tense hands are slow hands.' : 'Chase the grey caret at 10% above your average. Mistakes are allowed here.', 68);
    // 3. flow: reading ahead, slow words, real text
    if (r % 4 === 0) add(o + 1, 'ahead', { level: 'auto', count: n(60), wordset: '200' }, 'read ahead', 'Eyes one word in front of the fingers: this evens out the rhythm. Fast typists are even typists.', words(n(60)));
    else if (r % 4 === 1 && slowWords().length >= 4) add(o + 1, 'train', { kind: 'slow words', count: n(60), strict: false }, 'slow words', 'The words that cost you the most time, until each one is a single movement.', words(n(60)));
    else if (r % 4 === 2) add(o + 1, 'words', { count: n(60), wordset: '1k', punct: true, numbers: false, pace: 'off' }, 'real text', 'Rarer words, capitals and punctuation: 120 wpm has to hold here too.', words(n(60)) * 1.25);
    else add(o + 1, 'words', { count: n(60), wordset: '1k', punct: false, numbers: false, pace: 'off' }, 'wider words', 'The thousand most common words: what you have not drilled yet.', words(n(60)) * 1.1);
  }
  // the measured run: what the coach tracks, after everything else
  add(0, 'time', Object.assign({ pace: 'avg' }, t60), 'benchmark', 'Sixty seconds, everything together. This is the number on your road to 120 (now about ' + Math.round(wpm) + ').', 68);
  if (!deathPlayed()) add(99, 'death', {}, 'sudden death', 'One life. Fifteen clean words are one point.', 50);

  // fit the time: drop the most optional steps first. 8 seconds per step for the result screen
  const total = () => P.reduce((s, x) => s + x.est + 8, 0);
  while (total() > min * 60 * 1.05) {
    const worst = Math.max(...P.map(x => x.opt));
    if (worst <= 0) break;
    P.splice(P.map(x => x.opt).lastIndexOf(worst), 1);
  }
  return P;
}
const planSeconds = P => P.reduce((s, x) => s + x.est + 8, 0);

/* ------------------------------------------------------------------ session: what to focus on in a step */
// one concrete thing to watch, from your own data. computed when it is shown, so it follows the last step.
function stepFocus(step) {
  if (!step) return '';
  const q = s => '“' + s + '”', list = (a, n) => a.slice(0, n).map(q).join(', ');
  const recent = DB.results.filter(r => (r.mode === 'time' || r.mode === 'words') && r.sub !== 'story').slice(-10);
  const acc = recent.length ? Math.round(mean(recent.map(r => r.acc))) : 0, wpm = Math.round(typingRating() || 0);
  const keys = weakKeys().filter(k => /^[a-z]$/.test(k.k)), sym = weakKeys().filter(k => /^[^a-z0-9 ]$/i.test(k.k));
  const pairs = weakBigrams().filter(b => /^[a-z]{2}$/.test(b.k)), subs = topSubs(), mw = mistakeWords();
  if (step.mode === 'lesson') {
    const p = lessonPick(step.o.deck, step.o);
    const fx = p.fix.map(c => q(c.desc)), nw = p.fresh.map(c => q(c.desc));
    return (fx.length ? 'Fix: ' + fx.slice(0, 2).join(', ') + '. ' : '') + (nw.length ? 'New: ' + nw.join(', ') + '. ' : '') + 'Say to yourself what each part means before you type it.';
  }
  if (DECKS[step.mode]) {
    const deck = DECKS[step.mode], o = step.o;
    if (o.set === 'trouble') {
      const worst = troubleCards(deck).slice(0, 3).map(x => { const st = DB.vim[x.c.id] || [0, 0]; return q(x.c.desc) + ' (missed ' + Math.max(0, st[0] - st[1]) + '×)'; });
      return worst.length ? 'Your most-missed: ' + worst.join(', ') + '. Think before the first key: a wrong start costs more than a slow one.' : 'Answer from memory before you look at anything.';
    }
    if (o.set === 'new') {
      const next = deck.cards.filter(c => !srsOf(c)).sort((a, b) => a.ord - b.ord).slice(0, o.count);
      return next.length ? 'New from ' + deck.units[next[0].unit].name + ': ' + next.slice(0, 3).map(c => q(c.desc)).join(', ') + (next.length > 3 ? ' and ' + (next.length - 3) + ' more' : '') + '. Read the hint and say what each one does while you type it.' : '';
    }
    if (o.set === 'grammar') return 'Build it from two parts: the operator (what to do), then the object (on what).';
    return 'Recall before you type. If you have to guess, guess: a miss comes back tomorrow, which is what you want.';
  }
  switch (step.mode) {
    case 'train':
      if (step.o.kind === 'mistakes') return (subs[0] ? 'You type ' + q(subs[0].got) + ' instead of ' + q(subs[0].want) + ' (' + subs[0].n + '×). ' : '') + (mw.length ? 'Watch ' + list(mw.map(x => x.w), 3) + '.' : 'Slow down on the letters you swap.');
      if (step.o.kind === 'slow words') return 'Your slowest words: ' + list(slowWords().map(x => x.w), 3) + '. Make each one a single motion.';
      if (step.o.kind === 'bursts') return 'Third repetition fastest. Target ' + Math.round(wpm * 1.15) + ' wpm on it.';
      if (step.name === 'warm-up') return 'Loose hands, zero errors. ' + (keys[0] ? 'Feel for ' + q(keys[0].k) + ', your most-missed key.' : '');
      if (step.name === 'accuracy block') return 'Accuracy first: your last tests average ' + acc + '%. ' + (keys.length ? 'Extra care on ' + list(keys.map(k => k.k), 3) + '.' : '');
      return pairs.length ? 'Your slowest pairs: ' + list(pairs.map(b => b.k), 3) + '. Roll them as one motion.' : 'Steady rhythm over bursts.';
    case 'ngram': return pairs.length ? 'Your slowest pairs: ' + list(pairs.map(b => b.k), 4) + '.' : 'Even rhythm on every pair.';
    case 'words': return step.o.punct ? 'Capitals and punctuation: shift with the other hand.' : 'Aim for 97% without the safety net. Your average is ' + acc + '%.';
    case 'ahead': return 'Eyes one word ahead. Do not stop at the space.';
    case 'code': return 'Brackets and symbols: clean first, speed later.' + (sym[0] ? ' Your most-missed symbol: ' + q(sym[0].k) + '.' : '');
    case 'time': return step.o.pace === '+10%' ? 'Chase ' + Math.round(wpm * 1.1) + ' wpm. Mistakes are allowed here, hesitation is not.' : 'Your number: ' + wpm + ' wpm at ' + acc + '%. Beat ' + (wpm + 1) + ' wpm and stay above 96%.';
    case 'ascent': return 'A command on a spring takes you two rows: those are the jumps that matter.';
    case 'death': return 'One mistake ends the run. Pick a speed you can hold.';
  }
  return '';
}
