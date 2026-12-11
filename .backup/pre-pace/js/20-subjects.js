// typeahead: one page per subject (nvim, linux, C, typing). everything for a subject in one place:
// a coach that says where you are and builds a session with one click (fix, review, new, a big task),
// then learn (lessons and units), practise, and the big tasks that use it.
'use strict';

const SUBJECTS = ['nvim', 'linux', 'tmux', 'net', 'git', 'c', 'typing'];
const SUBJ_NAME = { nvim: 'nvim', linux: 'linux', tmux: 'tmux', net: 'network', git: 'git', c: 'C', typing: 'typing' };
let SUBJ = 'nvim';
// which subject a practice mode belongs to (for the nav while you type)
const subjOfMode = m => (DECKS[m] ? m : m === 'lesson' ? (DECKS[cfg.lesson.deck] ? cfg.lesson.deck : 'nvim') : 'typing');

/* ------------------------------------------------------------------ the coach of a deck */
function deckCoach(name) {
  const deck = DECKS[name], t = todayNum(), box = c => (srsOf(c) || [0])[0];
  const seen = deck.cards.filter(c => srsOf(c)), fresh = deck.cards.filter(c => !srsOf(c) && !c.own);
  const known = seen.filter(c => box(c) >= 3).length, mastered = seen.filter(c => box(c) >= 5).length;
  const tr = troubleCards(deck), due = seen.filter(c => srsOf(c)[1] <= t);
  const last = DB.results.filter(r => r.mode === name && r.sub === 'lesson').slice(-3);
  const acc = last.length ? Math.round(mean(last.map(r => r.acc))) : null;
  const prof = lessonProfile(name, 'normal');
  const nextUnit = fresh.length ? deck.units[fresh[0].unit] : null;
  const marks = MAST_NAMES.map(([k, nm]) => [nm, seen.length ? Math.round((seen.filter(c => mastOf(c.id) & MAST[k]).length / seen.length) * 100) : 0]);
  let verdict;
  if (!seen.length) verdict = 'You are just starting. The session teaches your first commands: the idea, then you try them yourself.';
  else if (prof.mode === 'consolidate') verdict = 'Consolidate: ' + prof.why + '. Today the session fixes those first and brings fewer new cards.';
  else if (due.length >= 10) verdict = due.length + ' cards are due. Review first, then a little new ground.';
  else if (prof.mode === 'stretch') verdict = 'You are solid (' + prof.why + '). Today a little more new ground.';
  else verdict = tr.length ? 'Steady. Fix the few shaky ones, then learn what is next.' : 'Nothing is slipping. Time for new ground and a real task.';
  return { seen, fresh, known, mastered, tr, due, acc, last, prof, nextUnit, marks, verdict };
}

/* ------------------------------------------------------------------ a session for one subject */
// what the coach would do with 15 to 25 minutes on this subject. one click starts it.
function subjectPlan(name) {
  if (name === 'typing') return buildPlan(20, insights().list).filter(s => !['lesson'].concat(CMD_DECKS).includes(s.mode));
  const P = [], add = (mode, o, nm, why, est) => P.push({ mode, o, name: nm, why, est, opt: 0 });
  const k = deckCoach(name), dv = diffOf(name);
  const lo = (kind, size) => ({ deck: name, kind, unit: null, size: dv === 'easy' && size === 'normal' ? 'short' : dv === 'hard' && size === 'short' ? 'normal' : size, ids: null, mission: null, diff: dv });
  if (k.tr.length >= 2) add('lesson', lo('fix', 'short'), 'fix: your shaky cards', 'The cards you miss most, taught again and used on examples.', 180);
  else if (k.seen.length >= 3) add('lesson', lo('rewind', 'short'), 'rewind', 'What you learned lately, before it settles.', 150);
  if (k.due.length >= 5) add(name, { set: 'review', count: Math.min(15, k.due.length), show: false }, 'review: what is due', k.due.length + ' cards are due. A quick recall, so nothing fades.', Math.min(15, k.due.length) * 10);
  const gate = activeCheckpoint(name);
  // a checkpoint first: theory is only done when you have used it
  if (gate) add('lesson', { deck: 'mixed', kind: 'mission', mission: gate.id, unit: null, size: 'normal', ids: null, diff: dv }, 'boss: ' + gate.title.toLowerCase(), 'The checkpoint of ' + gate.unitName + ': do the real thing yourself. New cards wait until you beat it.', 150);
  else if (k.fresh.length) add('lesson', lo('new', k.prof.mode === 'consolidate' ? 'short' : 'normal'), 'new: ' + k.nextUnit.name, 'The next cards on the path: the idea, your turn, practice, the real world.', 220);
  const m = gate ? null : deckMissions(name).filter(x => x.k >= 0.5).sort((a, b) => (a.d ? a.d.day : 0) - (b.d ? b.d.day : 0) || b.k - a.k)[0];
  if (m) add('lesson', { deck: 'mixed', kind: 'mission', mission: m.m.id, unit: null, size: 'normal', ids: null, diff: dv }, 'boss task: ' + m.m.title.toLowerCase(), m.m.story, 150);
  if (name === 'nvim' && knownCount('nvim') >= 25) add('nvim', { set: 'grammar', count: 10, show: false }, 'vim grammar', 'Operators and objects in combinations you have not drilled.', 70);
  return P;
}
const deckMissions = name => MISSIONS_ALL().filter(m => m.steps.some(st => st[1] === name)).map(m => ({ m, k: missionKnown(m), d: missionDone(m.id) }));
function startSubjectSession(name) {
  const plan = subjectPlan(name);
  if (!plan.length) { toast('nothing to do here right now'); return; }
  showNotice(() => {
    if (SESSION) endSession(false);
    leaveArcade();
    MISSION = null;
    if (TRIAL) endTrial();
    SESSION = { idx: 0, backup: JSON.stringify(cfg), min: 0, plan, subject: name };
    goType();
  });
}

/* ------------------------------------------------------------------ the page */
function renderSubject(name) {
  const body = $('#subject-body');
  body.innerHTML = '';
  SUBJ = name;
  const at = name === 'typing' ? null : activeTasksEl([name]);
  if (at) body.appendChild(at);
  body.appendChild(name === 'typing' ? typingCoachEl() : deckCoachEl(name));
  if (name === 'typing') {
    body.appendChild(sectionHead('practise', 'Pick a drill, or open free practice for every mode and setting.'));
    body.appendChild(typingPractiseEl());
    body.appendChild(sectionHead('your path', 'The stages from where you are to 120 wpm, and what each one is about.'));
    body.appendChild(typingPlan(insights().list.find(x => x.area === 'typing' && x.sev !== 'keep')));
    return;
  }
  body.appendChild(sectionHead('learn', 'Lessons and the path, unit by unit. A lesson teaches each card the whole way: the idea, your turn, practice, the real world.'));
  body.appendChild(deckPath(name, insights().list.find(x => x.area === name && x.sev !== 'keep')));
  body.appendChild(sectionHead('practise', 'Quick rounds when you just want to drill.'));
  body.appendChild(deckPractiseEl(name));
  const ms = deckMissions(name);
  if (ms.length) {
    body.appendChild(sectionHead('boss tasks', 'Real jobs in several steps that use ' + SUBJ_NAME[name] + '. You get the goal and the names, not the command. Every step on your own is a hit.'));
    body.appendChild(missionList(ms.map(x => x.m)));
  }
  if (name === 'git' || name === 'tmux' || name === 'net') body.appendChild(gitDailyEl(name));
  if (name !== 'nvim') {
    const lab = el('div', 'card subj-lab');
    lab.appendChild(el('b', '', 'Lab'));
    lab.appendChild(el('span', '', 'Practical assignments and topic cards for the ' + SUBJ_NAME[name] + ' route: write real programs and scripts.'));
    const b = el('button', 'btn small', 'open the lab');
    b.onclick = () => { if (DB.hero && name === 'git') { labState().topic = 'git'; saveHero(); } showView('lab'); };
    lab.appendChild(b);
    body.appendChild(lab);
  }
}
// git joins the daily session once you have started it, or right away if you switch it on here
function gitDailyEl(name) {
  name = name || 'git';
  const on = lsGet(name + '.on', '') === '1' || DECKS[name].cards.filter(c => srsOf(c)).length >= 3;
  const box = el('div', 'card subj-lab');
  box.appendChild(el('b', '', name + ' in the daily session'));
  box.appendChild(el('span', '', on ? 'On: the daily session on today brings a ' + name + ' lesson when ' + name + ' needs it most.' : 'Off for now. It switches on by itself after your first ' + name + ' lesson, or now with one click.'));
  const b = el('button', 'btn small' + (on ? '' : ' primary'), on ? 'on' : 'add ' + name + ' to my daily session');
  b.disabled = on;
  b.onclick = () => { lsSet(name + '.on', '1'); renderSubject(name); };
  box.appendChild(b);
  return box;
}
const sectionHead = (t, sub) => { const h = el('div', 'subj-sec'); h.appendChild(el('h2', '', t)); h.appendChild(el('p', '', sub)); return h; };
function planListEl(plan) {
  const ol = el('ol', 'subj-plan');
  for (const s of plan) {
    const li = el('li');
    li.appendChild(el('b', '', s.name));
    li.appendChild(el('span', '', s.why));
    ol.appendChild(li);
  }
  return ol;
}
function deckCoachEl(name) {
  const k = deckCoach(name), card = el('section', 'card subj-coach');
  const top = el('div', 'subj-top');
  const t = el('div');
  t.appendChild(el('div', 'home-date', 'your ' + SUBJ_NAME[name] + ' coach'));
  t.appendChild(el('h1', '', k.verdict));
  top.appendChild(t);
  card.appendChild(top);
  // where you are
  const facts = el('div', 'subj-facts');
  const fact = (big, small) => { const f = el('div', 'fact'); f.appendChild(el('b', '', big)); f.appendChild(el('span', '', small)); facts.appendChild(f); };
  fact(k.known + '/' + DECKS[name].cards.length, 'known (' + k.mastered + ' mastered)');
  fact(String(k.tr.length), 'keep slipping');
  fact(String(k.due.length), 'due today');
  fact(k.acc != null ? k.acc + '%' : '-', 'last lessons right');
  fact(k.nextUnit ? k.nextUnit.name : 'all seen', 'next on the path');
  card.appendChild(facts);
  if (k.seen.length) {
    const ms = el('div', 'subj-marks');
    for (const [nm, pct] of k.marks) {
      const m = el('div', 'mk');
      m.appendChild(el('span', '', nm));
      const bar = el('i');
      const f = el('em');
      f.style.width = pct + '%';
      bar.appendChild(f);
      m.appendChild(bar);
      m.appendChild(el('small', '', pct + '%'));
      ms.appendChild(m);
    }
    card.appendChild(ms);
  }
  if (k.tr.length) card.appendChild(el('p', 'subj-worst', 'Slipping most: ' + k.tr.slice(0, 3).map(x => '“' + x.c.desc + '”').join(', ') + '.'));
  card.appendChild(diffPicker(name, () => renderSubject(name)));
  // the session, one click
  const plan = subjectPlan(name), go = el('div', 'subj-go');
  const b = el('button', 'btn primary big', 'start my ' + SUBJ_NAME[name] + ' session');
  b.onclick = () => startSubjectSession(name);
  go.appendChild(b);
  go.appendChild(el('span', 'muted', plan.length + (plan.length === 1 ? ' step' : ' steps') + ', about ' + Math.max(5, Math.round(planSeconds(plan) / 60)) + ' minutes. Built for today: what slips first, then what is due, then something new.'));
  card.appendChild(go);
  card.appendChild(planListEl(plan));
  return card;
}
function deckPractiseEl(name) {
  const row = el('div', 'card subj-practise');
  const btn = (label, sub, fn) => { const b = el('button', 'tile-btn'); b.appendChild(el('b', '', label)); b.appendChild(el('span', '', sub)); b.onclick = fn; row.appendChild(b); };
  btn('review', 'what you know, the weaker more often', () => startDrill(name, { set: 'review', count: 20, show: false }));
  btn('shaky cards', 'only the ones you miss', () => startDrill(name, { set: 'weak', count: 10, show: false }));
  btn('learning path', 'due cards, then new ones', () => startDrill(name, { set: 'path', count: 20, show: false }));
  btn('lean back', 'no typing: read, think, tap', () => openLean(name));
  if (name === 'nvim') btn('vim grammar', 'operator + object, built by you', () => startDrill('nvim', { set: 'grammar', count: 10, show: false }));
  if (name === 'nvim') btn('cursor chase', 'real motions in a small file', () => startArcade('chase'));
  if (name === 'linux') btn('missions', 'a small shell with tasks', () => startArcade('missions'));
  if (name === 'git') btn('boss tasks', 'real git jobs across shell and nvim', () => { const m = deckMissions('git').filter(x => x.k >= 0.5)[0]; if (m) startDrill('lesson', { deck: 'mixed', kind: 'mission', mission: m.m.id, unit: null, size: 'normal', ids: null }); else toast('learn a few git commands first: each task needs about half of its steps'); });
  if (name === 'c') btn('C snippet', 'type real C code', () => startDrill('code', { lang: 'c', snippets: 1 }));
  return row;
}
function missionList(ms) {
  const list = el('div', 'missions card');
  for (const m of ms) {
    const k = missionKnown(m), d = missionDone(m.id), open = k >= 0.5;
    const row = el('div', 'mrow' + (open ? '' : ' locked'));
    const info = el('div');
    info.appendChild(el('b', '', m.title));
    info.appendChild(el('span', '', m.story));
    row.appendChild(info);
    const decks = [...new Set(m.steps.map(st => st[1]).filter(Boolean))];
    row.appendChild(el('span', 'mdecks', decks.map(x => SUBJ_NAME[x]).join(' + ')));
    row.appendChild(el('span', 'mknown', Math.round(k * 100) + '% known' + (d ? ' · done ' + d.ok + '/' + d.n : '')));
    const go = el('button', 'btn small' + (open ? ' primary' : ''), open ? (d ? 'again' : 'start') : 'learn more first');
    go.disabled = !open;
    go.onclick = () => startDrill('lesson', { deck: 'mixed', kind: 'mission', mission: m.id, unit: null, size: 'normal', ids: null });
    row.appendChild(go);
    list.appendChild(row);
  }
  return list;
}

/* ------------------------------------------------------------------ typing */
function typingCoachEl() {
  const core = DB.results.filter(r => (r.mode === 'time' || r.mode === 'words') && r.sub !== 'story').slice(-10);
  const wpm = Math.round(typingRating() || 0), acc = core.length ? Math.round(mean(core.map(r => r.acc))) : 0;
  const list = insights().list.filter(x => x.area === 'typing' && x.sev !== 'keep');
  const card = el('section', 'card subj-coach');
  const t = el('div');
  t.appendChild(el('div', 'home-date', 'your typing coach'));
  t.appendChild(el('h1', '', list[0] ? list[0].head || list[0].what : 'Steady. Keep the daily minutes.'));
  card.appendChild(t);
  const facts = el('div', 'subj-facts');
  const fact = (big, small) => { const f = el('div', 'fact'); f.appendChild(el('b', '', big)); f.appendChild(el('span', '', small)); facts.appendChild(f); };
  fact(wpm ? wpm + ' wpm' : '-', 'your rating');
  fact(acc ? acc + '%' : '-', 'accuracy, last tests');
  const wk = weakKeys().filter(x => /^[a-z]$/.test(x.k)).slice(0, 3).map(x => x.k).join(' ');
  fact(wk || '-', 'keys you miss most');
  const pr = weakBigrams().filter(b => /^[a-z]{2}$/.test(b.k)).slice(0, 3).map(b => b.k).join(' ');
  fact(pr || '-', 'slowest pairs');
  fact(THEME_NAME[todayTheme(insights().list)], 'theme of the day');
  card.appendChild(facts);
  if (list[0]) card.appendChild(coachBox(list[0]));
  const plan = subjectPlan('typing'), go = el('div', 'subj-go');
  const b = el('button', 'btn primary big', 'start my typing session');
  b.onclick = () => startSubjectSession('typing');
  go.appendChild(b);
  go.appendChild(el('span', 'muted', plan.length + (plan.length === 1 ? ' step' : ' steps') + ', about ' + Math.max(5, Math.round(planSeconds(plan) / 60)) + ' minutes: your mistakes first, then the theme of the day, then the benchmark.'));
  card.appendChild(go);
  card.appendChild(planListEl(plan));
  return card;
}
function typingPractiseEl() {
  const row = el('div', 'card subj-practise');
  const btn = (label, sub, fn) => { const b = el('button', 'tile-btn'); b.appendChild(el('b', '', label)); b.appendChild(el('span', '', sub)); b.onclick = fn; row.appendChild(b); };
  btn('60 s test', 'the number the coach tracks', () => startDrill('time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }));
  btn('my mistakes', 'the words you get wrong, stop on error', () => startDrill('train', { kind: 'mistakes', count: 25, strict: true }));
  btn('weak keys', 'words full of the keys you miss', () => startDrill('train', { kind: 'weak keys', count: 50, strict: true }));
  btn('slow pairs', 'your slowest letter pairs', () => startDrill('ngram', { kind: 'weak', top: 100, count: 50 }));
  btn('read ahead', 'eyes one word in front', () => startDrill('ahead', { level: 'auto', count: 50, wordset: '200' }));
  btn('code', 'symbols and brackets', () => startDrill('code', { lang: 'c', snippets: 2 }));
  btn('games', 'ascent, sudden death, getaways', () => showView('arcade'));
  btn('free practice', 'every mode and setting', () => { MISSION = null; showView('test'); newTest(); focusInput(); });
  return row;
}

/* ------------------------------------------------------------------ today: the subjects at a glance */
function subjectTiles() {
  const row = el('div', 'subj-tiles');
  for (const name of SUBJECTS) {
    const tile = el('button', 'subj-tile');
    tile.appendChild(el('b', '', SUBJ_NAME[name]));
    if (name === 'typing') {
      const wpm = Math.round(typingRating() || 0);
      tile.appendChild(el('span', '', (wpm ? wpm + ' wpm' : 'no tests yet') + ' · theme: ' + THEME_NAME[todayTheme(insights().list)]));
    } else {
      const k = deckCoach(name);
      tile.appendChild(el('span', '', k.known + ' known · ' + k.tr.length + ' slipping · ' + k.due.length + ' due'));
      tile.appendChild(el('small', '', k.nextUnit ? 'next: ' + k.nextUnit.name : 'every card seen'));
    }
    tile.onclick = () => showView(name);
    row.appendChild(tile);
  }
  return row;
}

/* ------------------------------------------------------------------ active tasks: what you have to do */
// like a to-do list in real life: the checkpoint of each deck (it blocks new cards until you pass it)
// and, for the lab route, today's assignment. on today and on each subject page, at the top.
function activeTasksEl(decks) {
  const items = [];
  for (const d of decks) {
    const cp = activeCheckpoint(d);
    if (cp) items.push({ cp });
  }
  if (DB.hero) {
    const route = labState().route;
    if (decks.includes(route) && !asgDoneToday()) items.push({ asg: route });
  }
  if (!items.length) return null;
  const box = el('section', 'active-tasks');
  box.appendChild(el('div', 'at-head', 'active tasks'));
  for (const it of items) {
    const row = el('div', 'at-row' + (it.cp ? ' block' : ''));
    const info = el('div');
    if (it.cp) {
      const cp = it.cp, after = checkpoints(cp.deck).filter(c => c.unit > cp.unit && c.ready && !c.passed).length;
      const fresh = DECKS[cp.deck].cards.find(c => !srsOf(c) && !c.own), freshUnit = fresh ? DECKS[cp.deck].units[fresh.unit].name : null;
      info.appendChild(el('span', 'tag ' + cp.deck, SUBJ_NAME[cp.deck] + ' · checkpoint'));
      info.appendChild(el('b', '', cp.title));
      info.appendChild(el('span', '', cp.story + ' You learned ' + cp.unitName + '; now use it. ' + (after ? 'Then ' + after + ' more ' + (after === 1 ? 'task' : 'tasks') + ' of units you already learned, before new cards open.' : freshUnit ? 'Passing it opens new cards: ' + freshUnit + '.' : 'Passing it finishes the path.')
        + (cp.last ? ' Last try: ' + cp.last.ok + ' of ' + cp.last.n + ' on your own.' : '')));
      const b = el('button', 'btn primary', cp.last ? 'try again' : 'do the task');
      b.onclick = () => startDrill('lesson', { deck: 'mixed', kind: 'mission', mission: cp.id, unit: null, size: 'normal', ids: null });
      row.appendChild(info);
      row.appendChild(b);
    } else {
      info.appendChild(el('span', 'tag ' + it.asg, SUBJ_NAME[it.asg] + ' · lab'));
      info.appendChild(el('b', '', 'Assignment of the day'));
      info.appendChild(el('span', '', 'A practical task: write a real ' + (it.asg === 'c' ? 'program' : 'script') + ' with what you learned.'));
      const b = el('button', 'btn', 'open it');
      b.onclick = () => showView('lab');
      row.appendChild(info);
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  return box;
}
