// typeahead: home, arcade, sudden death and the daily session
'use strict';

/* ------------------------------------------------------------------ home */
function findingEl(f, numbered) {
  const row = el('div', 'finding');
  if (numbered) row.appendChild(el('div', 'no'));
  const what = el('div', 'what', f.what);
  what.appendChild(el('span', 'tag ' + f.sev, f.area + (f.sev === 'fix' ? ': fix first' : f.sev === 'grow' ? ': next step' : f.sev === 'keep' ? ': keep' : '')));
  row.appendChild(what);
  const why = el('div', 'why');
  why.appendChild(el('b', '', 'Why it matters. '));
  why.appendChild(document.createTextNode(f.why));
  row.appendChild(why);
  const how = el('div', 'how');
  how.appendChild(el('b', '', 'What to do. '));
  how.appendChild(document.createTextNode(f.how));
  row.appendChild(how);
  if (f.act) {
    const b = el('button', 'btn small act' + (numbered ? ' primary' : ''), f.act[0]);
    b.onclick = f.act[1];
    row.appendChild(b);
  }
  return row;
}
function sparkEl(values) {
  const svg = S('svg', { class: 'spark', viewBox: '0 0 300 34', preserveAspectRatio: 'none' });
  if (values.length < 2) return svg;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const x = i => (i / (values.length - 1)) * 296 + 2, y = v => 30 - ((v - lo) / span) * 26;
  svg.appendChild(S('path', { d: values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(''), 'vector-effect': 'non-scaling-stroke' }));
  return svg;
}
// the road from where you are to your goal, with the four stages of the learn page as milestones
function roadCard(d) {
  const goal = goalWpm(), now = d.wpm;
  const card = el('div', 'vfd road');
  const top = el('div', 'road-top');
  const num = el('span');
  segInto(num, d.n ? String(Math.round(now)) : '--', 'wpm');
  top.appendChild(num);
  const meta = el('div', 'meta');
  if (!d.n) meta.textContent = 'no tests yet';
  else {
    const line = (label, value) => { const p = el('div', '', label + ' '); p.appendChild(el('b', '', value)); meta.appendChild(p); };
    line('goal', goal + ' wpm');
    line('accuracy', r1(d.acc) + '%');
    if (now >= goal) line('status', 'goal reached');
    else if (d.slope != null && d.slope > 0.05) line('at this pace', 'about ' + Math.max(1, Math.round((goal - now) / d.slope / 7)) + ' weeks to go');
    else if (d.slope != null) line('trend', 'flat');
  }
  top.appendChild(meta);
  card.appendChild(top);
  const lo = Math.min(40, Math.floor((d.n ? Math.min(now, d.days[0].avg) : 40) / 10) * 10);
  const pos = v => Math.max(0, Math.min(100, ((v - lo) / Math.max(1, goal - lo)) * 100));
  const track = el('div', 'road-track');
  track.appendChild(el('div', 'rail'));
  const done = el('div', 'done');
  done.style.width = (d.n ? pos(now) : 0) + '%';
  track.appendChild(done);
  for (const v of [70, 90, 105].filter(v => v > lo + 4 && v < goal - 6).concat([goal])) {
    const t = el('div', 'tick' + (v === goal ? ' goal' : ''));
    t.style.left = pos(v) + '%';
    t.appendChild(el('span', '', String(v)));
    track.appendChild(t);
  }
  if (d.n) { const me = el('div', 'me'); me.style.left = pos(now) + '%'; track.appendChild(me); }
  card.appendChild(track);
  card.appendChild(sparkEl(d.days.slice(-14).map(x => x.avg)));
  card.title = 'your average over the last 10 time and words tests, and the daily average of your last 14 practice days';
  return card;
}
function renderHome() {
  const body = $('#home-body');
  body.innerHTML = '';
  const { d, list } = insights();
  const focus = list.filter(x => x.sev === 'fix' || x.sev === 'grow').slice(0, 3);
  const rest = list.filter(x => !focus.includes(x));
  const top = focus[0] || list[0];
  const min = sessionMin(), plan = buildPlan(min, list);
  // the green recap: today's once the session is done, before that the focus of the last one
  const recap = recapEl();
  if (recap) body.appendChild(recap);
  const stats = dayStatsEl();   // the numbers: only once the session is done
  if (stats) body.appendChild(stats);
  if (testDay()) body.appendChild(testDayBar());
  const at = activeTasksEl(CMD_DECKS);
  if (at) body.appendChild(at);

  const hero = el('div', 'home-hero');
  const left = el('div');
  left.appendChild(el('div', 'home-date', new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })));
  left.appendChild(el('h1', '', top ? top.head || top.what : 'Ready when you are.'));
  left.appendChild(el('p', '', top ? 'Today’s ' + min + ' minute session is built around that: ' + plan.length + ' steps, about ' + Math.round(planSeconds(plan) / 60) + ' minutes of work.'
    : 'Start a session and the coach has something to work with.'));
  const cta = el('div', 'home-cta');
  const start = el('button', 'btn primary big', SESSION ? 'continue the session' : sessionDoneToday() ? 'done for today' : 'start today’s session');
  start.id = 'session-start';
  start.disabled = !SESSION && sessionDoneToday();
  start.onclick = () => (SESSION ? goType() : startSession());
  cta.appendChild(start);
  const ctl = el('div', 'seg-ctl');
  for (const m of [10, 20, 30]) {
    const b = el('button', m === min ? 'on' : '', m + ' min');
    b.onclick = () => { lsSet('session.min', m); renderHome(); };
    ctl.appendChild(b);
  }
  cta.appendChild(ctl);
  const play = el('button', 'btn', 'Dive into Lumen ↗');
  play.onclick = () => showView('lumen');
  cta.appendChild(play);
  left.appendChild(cta);
  left.appendChild(diffPicker('today', () => renderHome()));
  left.appendChild(weekEl());
  hero.appendChild(left);
  hero.appendChild(roadCard(d));
  // today's session first: it is the one thing to do; the story waits right below it
  body.appendChild(hero);
  body.appendChild(sagaBanner());
  if (typeof gmTimeEl === 'function' && DB.hero) { try { body.appendChild(gmTimeEl()); } catch (e) { /* the levels may not be set up yet */ } }
  // the subjects at a glance: each opens its page with its own coach and one-click session
  const sh = el('div', 'subj-sec');
  sh.appendChild(el('h2', '', 'your subjects'));
  sh.appendChild(el('p', '', 'Each has its own coach: where you are, and a session built for today with one click.'));
  body.appendChild(sh);
  const tiles = subjectTiles();
  const mx = el('button', 'subj-tile mixed');
  mx.appendChild(el('b', '', 'together'));
  mx.appendChild(el('span', '', mixedDecks().map(x => SUBJ_NAME[x]).join(' + ') + ': a short lesson from each, then a boss task'));
  mx.onclick = () => startDrill('lesson', { deck: 'mixed', kind: 'auto', unit: null, size: 'normal', ids: null, mission: null });
  tiles.appendChild(mx);
  const lb = el('button', 'subj-tile lean');
  lb.appendChild(el('b', '', 'lean back'));
  lb.appendChild(el('span', '', 'no typing: read, think, tap. For the couch or the bed'));
  lb.onclick = () => openLean('all');
  tiles.appendChild(lb);
  body.appendChild(tiles);
  // every other place, one click from here: inside a place the way back is the Dashboard button
  if (typeof sectHub === 'function') {
    const hh = el('div', 'subj-sec');
    hh.appendChild(el('h2', '', 'everything else'));
    hh.appendChild(el('p', '', 'Each place has its own water and its own light, so you always see where you are.'));
    body.appendChild(hh);
    body.appendChild(sectHub());
  }

  const grid = el('div', 'home-grid');
  const main = el('div'), side = el('div', 'side');
  grid.appendChild(main);
  grid.appendChild(side);
  body.appendChild(grid);

  if (focus.length) {
    main.appendChild(el('h2', '', 'Today’s focus'));
    main.appendChild(el('p', 'sub', 'The findings that will move you most, in order. Each one says what the coach saw, why it matters and what to do.'));
    const box = el('div', 'focus');
    focus.forEach(f => box.appendChild(findingEl(f, true)));
    main.appendChild(box);
  }
  main.appendChild(el('h2', '', 'Today’s session'));
  const est = Math.round(planSeconds(plan) / 60);
  main.appendChild(el('p', 'sub', plan.length + ' steps, about ' + est + ' minutes. Built from the findings above; tab moves on after each step.'));
  const ol = el('ol', 'plan');
  for (const s of plan) {
    const li = el('li');
    li.appendChild(el('b', '', s.name));
    li.appendChild(el('span', '', s.why));
    li.appendChild(el('i', '', s.est >= 90 ? Math.round(s.est / 60) + ' min' : s.est + ' s'));
    ol.appendChild(li);
  }
  main.appendChild(ol);
  if (rest.length) {
    // folded: three things to work on beat twenty-five; the rest is there when you want it
    const more = el('details', 'home-more');
    if (lsGet('home.more', '') === '1') more.open = true;
    more.ontoggle = () => lsSet('home.more', more.open ? '1' : '');
    const sum = el('summary');
    sum.appendChild(el('h2', '', 'Everything else the coach sees'));
    sum.appendChild(el('span', 'home-more-n', rest.length + (rest.length === 1 ? ' finding' : ' findings')));
    more.appendChild(sum);
    more.appendChild(el('p', 'sub', 'Smaller findings and what is going well. Today’s focus above comes first.'));
    const box = el('div', 'findings');
    rest.forEach(f => box.appendChild(findingEl(f, false)));
    more.appendChild(box);
    main.appendChild(more);
  }

  // side column: ranks, quests, streak, next unlock
  const sec = (title, sub) => { const s = el('section'); s.appendChild(el('h2', '', title)); if (sub) s.appendChild(el('p', 'sub', sub)); side.appendChild(s); return s; };
  const ranks = sec('Ranks', 'What you can do right now, not how much you played.');
  const rbox = el('div', 'ranks');
  for (const skill of RANKED) {
    const r = rankOf(skill), row = el('div', 'rank');
    if (r.color) row.style.setProperty('--tier', r.color);
    row.appendChild(el('span', 'nm', skill === 'c' ? 'C' : skill));
    const tier = el('div', 'tier', ''), tn = el('span', 'tn', r.name);
    if (r.color) tn.insertAdjacentHTML('afterbegin', rankEmblem(r));
    tier.appendChild(tn);
    tier.appendChild(el('small', '', LADDER[skill]
      ? (r.val ? r1(r.val) + ' wpm' : 'no tests yet') + (r.next ? ', ' + r.next + ' at ' + r.nextAt : '')
      : knownCount(skill) + ' of ' + r.total + ' known' + (r.next ? ', ' + r.next + ' at ' + Math.ceil((r.nextAt / 100) * r.total) : '')));
    row.appendChild(tier);
    const track = el('div', 'track'), fill = el('div', 'fill');
    fill.style.width = Math.max(2, r.pct * 100) + '%';
    track.appendChild(fill);
    row.appendChild(track);
    rbox.appendChild(row);
  }
  ranks.appendChild(rbox);

  const qs = questsToday(), quests = sec('Today’s quests', 'Three a day. All three done: 100 xp on top.');
  const qbox = el('div', 'quests');
  for (const q of qs) {
    const row = el('div', 'quest' + (q.done ? ' done' : ''));
    row.dataset.quest = q.id;
    row.appendChild(el('span', 'box', q.done ? '✓' : ''));
    const text = el('span', 'q', q.text);
    text.onclick = () => (q.arcade ? startArcade(q.arcade) : typeof q.go === 'function' ? q.go() : startDrill(q.go[0], q.go[1]));
    row.appendChild(text);
    row.appendChild(el('span', 'xp', '+' + q.xp + ' xp'));
    if (!q.done && q.target > 1) {
      const track = el('div', 'track'), fill = el('div', 'fill');
      fill.style.width = (q.cur / q.target) * 100 + '%';
      track.appendChild(fill);
      track.title = q.cur + ' of ' + q.target;
      row.appendChild(track);
    }
    qbox.appendChild(row);
  }
  quests.appendChild(qbox);

  // the skill in training
  const sid = activeSkill(), sx = skOf(sid), ssec = sec('In training', 'One skill at a time. Only results that meet its rules count.');
  const sl0 = el('div', 'home-skill');
  sl0.style.setProperty('--sk', SKILL[sid].color);
  sl0.appendChild(skillIcon(sid));
  const st0 = el('div');
  st0.appendChild(el('b', '', SKILL[sid].name + ' ' + sx.lvl));
  st0.appendChild(el('span', '', sx.xp + ' / ' + skNeed(sx.lvl) + ' xp to level ' + (sx.lvl + 1)));
  sl0.appendChild(st0);
  ssec.appendChild(sl0);
  ssec.appendChild(xpTrack(sid));
  const sb = el('button', 'btn small', 'see the rules');
  sb.style.marginTop = '10px';
  sb.onclick = () => showView('skills');
  ssec.appendChild(sb);
  // the lab card and the city contracts
  const lsec = sec('Lab', 'Today\'s assignment, and a card when you want a break from tests.');
  lsec.appendChild(asgTeaser());
  const lt = labTeaser();
  lt.classList.add('second');
  lsec.appendChild(lt);
  const ct = contractsToday(), csec = sec('Tonight in the city');
  const cl = el('div', 'target-line');
  cl.appendChild(el('b', '', ct.done.length + ' of ' + ct.ids.length + ' contracts.'));
  cl.appendChild(document.createTextNode(' ' + totalStars() + ' stars, ' + DISTRICTS.filter(districtOpen).length + ' of ' + DISTRICTS.length + ' districts open.'));
  csec.appendChild(cl);
  const cb = el('button', 'btn small', 'to the city');
  cb.style.marginTop = '10px';
  cb.onclick = () => showView('story');
  csec.appendChild(cb);
  const s = streakDays(), streak = sec('Streak');
  const cal = el('div', 'cal'), dayset = new Set(DB.results.map(dn)), frozen = new Set(sagaFrozen());
  for (let x = d.today - 13; x <= d.today; x++) {
    const c = el('i', (dayset.has(x) ? 'on' : frozen.has(x) ? 'frozen' : '') + (x === d.today ? ' today' : ''));
    c.title = dayLabel(x) + (frozen.has(x) ? ': saved by a backup generator' : '');
    cal.appendChild(c);
  }
  streak.appendChild(cal);
  const sl = el('div', 'streak-line');
  sl.appendChild(el('b', '', s + (s === 1 ? ' day' : ' days')));
  sl.appendChild(document.createTextNode(' in a row. ' + (xpBoostPct() ? 'All xp +' + xpBoostPct() + '% today.' : 'From the second day on, a streak adds 3% xp per day, up to 30%.')
    + (s && !dayset.has(d.today) ? ' Practise today to keep it.' : '') + ' Backup generators: ' + sagaState().gens + ' of ' + GEN_MAX + '.'));
  streak.appendChild(sl);

  const info = levelInfo(totalXp()), nu = info.lvl >= unlockLvl() ? nextUnlock(info.lvl) : null;
  if (nu) {
    const un = sec('Next unlock');
    const row = el('div', 'unlock'), u = nu.items[0];
    if (u.kind === 'theme') row.appendChild(swatch(u.bg, u.accent));
    let need = info.need - info.into;
    for (let l = info.lvl + 1; l < nu.lvl; l++) need += 80 + 60 * l * l;
    const t = el('span', '', '');
    t.appendChild(el('b', '', nu.items.map(i => i.name).join(' and ')));
    t.appendChild(document.createTextNode(' at level ' + nu.lvl + ', ' + need + ' xp to go.'));
    row.appendChild(t);
    un.appendChild(row);
  }
}

/* ------------------------------------------------------------------ arcade */
const ARCADE = { ascent: ['ascent', 'ascent'], death: ['death', 'sudden death'], chase: ['nvim', 'cursor chase'], missions: ['linux', 'missions'] };
function isArcade() { return !!EP || !!MODES[cfg.mode].arcade || (!!DECKS[cfg.mode] && cfg[cfg.mode].set === 'game'); }
function arcadeName() { return EP ? epName() : MISSION ? 'job: ' + MISSION.m.title.toLowerCase() : TRIAL ? 'trial: ' + SKILL[TRIAL.t.id].name.toLowerCase() : cfg.mode === 'chase' ? 'getaway' : cfg.mode === 'death' ? 'sudden death' : cfg.mode === 'ascent' ? 'ascent' : cfg.mode === 'nvim' ? 'cursor chase' : 'missions'; }
function startArcade(kind) {
  MISSION = null;
  if (TRIAL) endTrial();
  if (SESSION) endSession(false);
  leaveArcade();
  cfg.mode = ARCADE[kind][0];
  if (DECKS[cfg.mode]) cfg[cfg.mode].set = 'game';
  renderConfig();
  goType();
}
// back to normal practice: the mode you used last, and the card decks on their path
function leaveArcade() {
  let changed = false;
  if (MODES[cfg.mode].arcade) { cfg.mode = MODES[cfg.lastMode] && !MODES[cfg.lastMode].arcade ? cfg.lastMode : 'time'; changed = true; }
  for (const name in DECKS) if (cfg[name].set === 'game') { cfg[name].set = 'path'; changed = true; }
  if (changed) renderConfig();
}
function renderArcade() {
  const body = $('#arcade-body');
  body.innerHTML = '';
  const head = el('div', 'arcade-head');
  head.appendChild(el('h1', '', 'Arcade'));
  head.appendChild(el('p', '', 'Games built from what you practise. They give xp, count for the daily quests, and put a little pressure on what you have learned.'));
  body.appendChild(head);
  const R = DB.results, top = (rs, f) => Math.max(0, ...rs.map(f));
  const grid = el('div', 'games');
  const tile = (kind, title, text, foot, hero) => {
    const b = el('button', 'game-tile' + (hero ? ' hero' : ''));
    b.dataset.game = kind;
    b.appendChild(el('h3', '', title));
    b.appendChild(el('p', '', text));
    const f = el('div', 'foot');
    const l = el('span', '', foot[0] + ' ');
    l.appendChild(el('b', '', foot[1]));
    f.appendChild(l);
    f.appendChild(el('span', 'go', 'play'));
    b.appendChild(f);
    b.onclick = () => startArcade(kind);
    grid.appendChild(b);
    return b;
  };
  const known = Object.keys(DECKS).reduce((s, n) => s + DECKS[n].cards.filter(c => srsOf(c)).length, 0);
  const asc = tile('ascent', 'Ascent', 'Climb as high as you can before the lava catches you. Each platform carries something to type: a word takes you one platform up, a command you have met in the nvim or linux decks takes you two. '
    + (known ? known + ' of your commands are in play.' : 'Learn some commands first and the double jumps appear.'),
    ['your best', top(R.filter(r => r.mode === 'ascent'), r => r.score || 0) + ' m'], true);
  const art = S('svg', { class: 'art', viewBox: '0 0 200 260', preserveAspectRatio: 'xMaxYMid slice', 'aria-hidden': 'true' });
  [[36, 206, 86], [108, 164, 78], [28, 122, 82], [112, 80, 74], [44, 38, 80]].forEach(([x, y, w], i) => {
    art.appendChild(S('rect', { x, y, width: w, height: 16, rx: 6, fill: 'none', stroke: i === 2 ? 'var(--accent)' : 'var(--line2)', 'stroke-width': 2 }));
  });
  art.appendChild(S('rect', { x: 58, y: 100, width: 20, height: 20, rx: 5, fill: 'var(--accent)' }));
  art.appendChild(S('path', { d: 'M0 240 q25 -12 50 0 t50 0 t50 0 t50 0 v30 h-200 z', fill: 'var(--err)', opacity: '.8' }));
  asc.appendChild(art);
  const run = deathRun();
  tile('death', 'Sudden death', 'One life, one run a day. The first wrong key ends it; every 15 clean words are a point.',
    run ? ['today', run.score + (run.score === 1 ? ' point' : ' points')] : ['high score', top(R.filter(r => r.mode === 'death'), r => r.score || 0) + ' points']);
  tile('chase', 'Cursor chase', 'Reach the marked character with real vim motions, as often as you can in 60 seconds.',
    ['your best', top(R.filter(r => r.mode === 'nvim' && r.per), r => r.chars[0]) + ' targets']);
  tile('missions', 'Missions', 'A small file system and a terminal. Solve one task after another with real shell commands.',
    ['your best', top(R.filter(r => r.mode === 'linux' && r.per), r => r.chars[0]) + ' missions']);
  body.appendChild(grid);
}

/* ------------------------------------------------------------------ sudden death (one run per day) */
function deathRun() { return DB.results.find(r => r.mode === 'death' && dn(r) === todayNum()) || null; }
function deathPlayed() {
  if (deathRun()) return true;
  try { return localStorage.getItem('typeahead.death') === dayKey(Date.now()); } catch (e) { return false; }
}
function renderDeathLock() {
  const box = $('#locked');
  box.innerHTML = '';
  const run = deathRun();
  const all = DB.results.filter(r => r.mode === 'death');
  const best = Math.max(0, ...all.map(r => r.score || 0));
  if (run) {
    box.appendChild(el('div', 'big', run.score + (run.score === 1 ? ' point' : ' points')));
    box.appendChild(el('div', 'sub', run.words + ' words without a mistake at ' + Math.round(run.wpm) + ' wpm'));
  } else {
    box.appendChild(el('div', 'big', '0 points'));
    box.appendChild(el('div', 'sub', 'Today’s run was abandoned.'));
  }
  if (all.length) {
    const runs = el('div', 'runs');
    const last = all.slice(-10), max = Math.max(1, ...last.map(r => r.score || 0));
    for (const r of last) {
      const col = el('div', 'run');
      col.appendChild(document.createTextNode(r.score || 0));
      const bar = el('i');
      bar.style.height = ((r.score || 0) / max) * 44 + 'px';
      col.appendChild(bar);
      col.title = dayLabel(dn(r)) + ': ' + (r.score || 0) + ' points, ' + (r.words || 0) + ' words';
      runs.appendChild(col);
    }
    box.appendChild(runs);
    box.appendChild(el('div', '', 'Your last runs. High score: ' + best));
  }
  box.appendChild(el('div', 'muted', 'One run per day. The next one unlocks at midnight.'));
}

/* ------------------------------------------------------------------ daily session */
// the plan is built by buildPlan() from what the coach found, for 10, 20 or 30 minutes
let SESSION = null;
buildDecks();
function sessionDoneReal() {
  return DB.results.some(r => r.mode === 'session' && dn(r) === todayNum());
}
// on a testing day the session can be run again (the bonus is still paid once)
function sessionDoneToday() { return !testDay() && sessionDoneReal(); }

/* ------------------------------------------------------------------ testing mode */
// after an update: try everything new before you rely on it. the daily session can be run again
// and again, each run shows the plan of the next day (theme, lesson rotation), and the story is
// unlocked. it stays on until you approve; then the daily limits are back. what you do still counts.
const testDay = () => lsGet('testmode', 'on') === 'on';
const planOffset = () => (testDay() ? +lsGet('testday.off', 0) || 0 : 0);
const planDay = () => todayNum() + planOffset();
function setTestDay(on) {
  lsSet('testmode', on ? 'on' : 'off');
  lsSet('testday.off', 0);
  toast(on ? 'testing mode on: session and story are unlocked until you approve' : 'approved: the session and the story are once a day again');
  if (view === 'home') renderHome();
  if (view === 'saga') renderSaga();
  renderSettings();
}
function nextTestPlan(step) {
  lsSet('testday.off', Math.max(0, planOffset() + step));
  if (view === 'saga') renderSaga(); else renderHome();
}
function testDayBar() {
  const bar = el('div', 'testday-bar');
  const t = el('div');
  t.appendChild(el('b', '', 'Testing mode'));
  t.appendChild(el('span', '', 'Until you approve: the daily session can be run again and again, and the story is unlocked (no daily limit, no signal needed). '
    + (planOffset() ? 'The plan shown is the one for day +' + planOffset() + ' (theme, lessons and question types change per day). ' : 'Each finished session moves the plan to the next day. ')
    + 'Everything you do still counts for real: cards, xp, story episodes.'));
  bar.appendChild(t);
  const b = (label, fn, cls) => { const x = el('button', 'btn small ' + (cls || ''), label); x.onclick = fn; bar.appendChild(x); };
  if (planOffset()) b('← day', () => nextTestPlan(-1));
  b('next day’s plan →', () => nextTestPlan(1));
  b('approve: back to once a day', () => setTestDay(false), 'primary');
  return bar;
}
function renderSessionBar() {
  const bar = $('#session-bar');
  bar.hidden = !SESSION;
  if (!SESSION) return;
  const t = $('#session-text'), dots = $('#session-dots'), plan = SESSION.plan, step = plan[SESSION.idx];
  t.innerHTML = '';
  dots.innerHTML = '';
  plan.forEach((s, i) => {
    const d = el('i', i < SESSION.idx ? 'done' : i === SESSION.idx ? 'now' : '');
    d.title = s.name;
    dots.appendChild(d);
  });
  if (!step) { t.appendChild(el('b', '', 'session complete')); t.appendChild(document.createTextNode('Nice work. Tab closes it.')); return; }
  const next = plan[SESSION.idx + 1];
  { const sk = el('button', 'btn small ss-skip', '⏭ skip step'); sk.title = 'skip this step of the session and go to the next'; sk.onclick = e => { e.stopPropagation(); SESSION.idx++; goType(); }; dots.appendChild(sk); }
  t.appendChild(el('b', '', (view === 'result' ? 'up next: ' : 'step ' + (SESSION.idx + 1) + ' of ' + plan.length + ': ') + step.name));
  t.appendChild(document.createTextNode(step.why));
  // the one thing to watch in this step, from your own data
  const f = stepFocus(step);
  if (f) { const d = el('div', 'ss-focus'); d.appendChild(el('span', 'lbl', 'focus')); d.appendChild(document.createTextNode(f)); t.appendChild(d); }
  if (view !== 'result' && next) t.appendChild(el('small', 'ss-then', 'then: ' + next.name));
  else if (view === 'result' && next) t.appendChild(el('small', 'ss-then', 'after that: ' + next.name));
}
function startSession() {
  if (sessionDoneToday() && !SESSION) { toast('today\u2019s session is done. it opens again tomorrow; everything else is free practice'); return; }
  showNotice(() => {
    if (SESSION) endSession(false);
    leaveArcade();
    const min = sessionMin();
    MISSION = null;
    if (TRIAL) endTrial();
    SESSION = { idx: 0, backup: JSON.stringify(cfg), min, plan: buildPlan(min, insights().list) };
    goType();
  });
}
function endSession(completed) {
  if (!SESSION) return;
  const min = SESSION.min, subj = SESSION.subject;
  try { cfg = JSON.parse(SESSION.backup); } catch (e) { /* keep current */ }
  SESSION = null;
  // a subject session (from the nvim, linux, C or typing page): its own small bonus, not the daily one
  if (completed && subj) {
    const xp = 60;
    bonus('subject', subj, xp);
    toast(SUBJ_NAME[subj] + ' session done: +' + xp + ' xp. Everything you learned comes back when it is due');
    openChest(subj);
    settleProgress();
  } else if (completed) {
    if (testDay()) lsSet('testday.off', planOffset() + 1);   // the next run shows the next day's plan
    if (!sessionDoneReal()) {
      const xp = { 10: 80, 20: 150, 30: 220 }[min] || 150;
      bonus('session', 'daily ' + min, xp);
      hero().gold += 10;
      saveHero();
      toast('session done: +' + xp + ' xp and 10 gold. see you tomorrow');
    } else toast('session done. the bonus was already collected today');
    openChest(null);
    settleProgress();
  }
  renderLevel();
  renderConfig();
  renderSessionBar();
}
