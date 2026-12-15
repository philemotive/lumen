// typeahead: views, keyboard input, boot
'use strict';

/* ------------------------------------------------------------------ views + input */
const VIEWS = ['ocean', 'lumen', 'home', 'test', 'result', 'stats', 'learn', 'lab', 'coach', 'plan', 'story', 'arcade', 'info', 'skills', 'base', 'saga', 'subject', 'lean', 'levels'];
// the nav: Levels (Lumen, the start), Learn (every subject), Coach, Today, More. Learn and More open a second row
const LEARN = ['nvim', 'linux', 'tmux', 'net', 'git', 'c', 'typing', 'learn', 'lean'];
const MORE = ['saga', 'lab', 'skills', 'story', 'base', 'arcade', 'coach', 'stats', 'info'];
const WORLD = MORE;
const SUBNAV_NAME = { nvim: 'nvim', linux: 'linux', tmux: 'tmux', net: 'network', git: 'git', c: 'C', typing: 'typing', learn: 'all paths', lean: 'lean back',
  saga: 'story', lab: 'lab', skills: 'skills', story: 'city', base: 'base', arcade: 'arcade', coach: 'report', stats: 'stats', info: 'info' };
function renderSubnav(group, on) {
  const box = $('#subnav');
  box.innerHTML = '';
  box.hidden = !group;
  if (!group) return;
  for (const k of group === 'learn' ? LEARN : MORE) {
    const b = el('button', 'nav-btn sub' + (k === on ? ' on' : ''), SUBNAV_NAME[k]);
    b.dataset.view = k;
    box.appendChild(b);
  }
}
function showView(v) {
  if (v === 'world' || v === 'more') v = MORE.includes(lsGet('more', '')) ? lsGet('more', '') : 'saga';
  if (v === 'learnhub') v = LEARN.includes(lsGet('learn', '')) ? lsGet('learn', '') : 'nvim';
  if (SUBJECTS.includes(v)) { SUBJ = v; v = 'subject'; }
  // one game: the old game screens (Undertone, Relay, the Descent, classic levels) all lead to Lumen
  if (v === 'levels' || v === 'ocean') v = 'lumen';
  if (view === 'lumen' && v !== 'lumen' && !Lumen.mayLeave()) return;   // leaving ends the dive: asked first
  // leaving a sudden death run ends it (and saves it)
  if (v !== 'test' && view === 'test' && T && T.death && T.started && !T.finished) { finish(performance.now()); return; }
  if (view === 'ocean') Tide.leave();
  if (view === 'lumen' && v !== 'lumen') Lumen.leave();
  document.body.classList.toggle('in-ocean',v === 'ocean');
  document.body.classList.toggle('in-lumen', v === 'lumen');
  view = v;
  if (v !== 'test') {
    stopTimers();
    if (T) T.finished = true;
    if (V) { V.finished = true; clearTimeout(V.hes); clearTimeout(V.timer); }
    stopGame();
    ascStop();
    chaseStop();
    input.blur();
  }
  if (MISSION && !['test', 'result'].includes(v)) endMission();
  if (TRIAL && !['test', 'result'].includes(v)) endTrial();
  if (EP && !['test', 'result'].includes(v)) endEp();
  if (v !== 'saga' && sagaUI && sagaUI.stage === 'intro') sagaUI = null;
  if (!SESSION && !['test', 'result', 'arcade'].includes(v)) leaveArcade();
  for (const name of VIEWS) $('#view-' + name).hidden = name !== v;
  // the nav follows what you do: a subject session or a card round lights up its subject
  const nav = v === 'test' || v === 'result' ? (EP ? 'saga' : MISSION ? 'story' : TRIAL ? 'skills' : isArcade() && !SESSION ? 'arcade'
    : SESSION ? (SESSION.subject || 'home') : subjOfMode(cfg.mode)) : v === 'subject' ? SUBJ : v;
  document.querySelectorAll('#nav .nav-btn[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === nav));
  $('#nav-learn').classList.toggle('on', LEARN.includes(nav));
  $('#nav-world').classList.toggle('on', MORE.includes(nav));
  const group = v === 'test' || v === 'result' ? null : LEARN.includes(nav) ? 'learn' : MORE.includes(nav) ? 'more' : null;
  renderSubnav(group, nav);
  if (MORE.includes(nav)) lsSet('more', nav);
  if (LEARN.includes(nav)) lsSet('learn', nav);
  $('#tip').classList.remove('on');
  toggleSettings(false);
  if (v === 'home') renderHome();
  if (v === 'stats') renderStats();
  if (v === 'learn') renderLearn();
  if (v === 'arcade') renderArcade();
  if (v === 'lab') renderLab();
  if (v === 'coach') renderCoach();
  if (v === 'plan' && typeof renderPlan === 'function') renderPlan();
  if (v === 'story') renderCity();
  if (v === 'skills') renderSkills();
  if (v === 'base') renderBase();
  if (v === 'saga') renderSaga();
  if (v === 'subject') renderSubject(SUBJ);
  if (v === 'lean') renderLean();
  if (v === 'levels') { if (typeof gmLastScreen !== 'undefined') gmLastScreen = null; renderLevels(); }
  if (v !== 'levels' && typeof grooveStop === 'function') grooveStop();
  Belle.follow(v);   // the music while you type; the dive starts its own
  if (v !== 'levels') document.body.classList.remove('gm-fs');
  if (v === 'ocean') Tide.enter();
  if (v === 'lumen') Lumen.enter();
  if (typeof skinView === 'function') skinView(v, nav);
  hideTip();
  renderSessionBar();
  renderMissionBar();
  if (v !== 'test' && v !== 'result') window.scrollTo(0, 0);
}
function goType() {
  if (SESSION) {
    const plan = SESSION.plan;
    while (plan[SESSION.idx] && plan[SESSION.idx].mode === 'death' && deathPlayed()) SESSION.idx++;   // already played today
    const step = plan[SESSION.idx];
    if (!step) { const subj = SESSION.subject; endSession(true); showView(subj || 'home'); return; }
    cfg.mode = step.mode;
    Object.assign(cfg[step.mode], step.o);
    renderConfig();
  }
  showView('test');
  newTest();
  focusInput();
}
function focusInput() {
  if (view !== 'test') return;
  if (DECKS[cfg.mode] || cfg.mode === 'ascent') input.blur(); else input.focus({ preventScroll: true });
}

let composing = false;
function drain() {
  const v = input.value;
  if (!v) return;
  input.value = '';
  for (const c of v) handleChar(c === ' ' ? ' ' : c);
}
input.addEventListener('input', e => { if (e.isComposing || composing) return; drain(); });
input.addEventListener('compositionstart', () => { composing = true; });
input.addEventListener('compositionend', () => { composing = false; setTimeout(drain, 0); });
input.addEventListener('paste', e => e.preventDefault());
input.addEventListener('focus', () => stage.classList.remove('blurred'));
input.addEventListener('blur', () => { if (view === 'test') stage.classList.add('blurred'); });
stage.addEventListener('mousedown', e => { e.preventDefault(); focusInput(); });

document.addEventListener('keydown', e => {
  if (!$('#brief').hidden) {
    if (e.key === 'Enter') { e.preventDefault(); if (briefGo) briefGo(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeBrief(); }
    return;
  }
  if (!$('#celebrate').hidden) {
    // enter, escape or tab close it. letters and space are ignored, so the last keys of a test cannot dismiss it
    if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); if (performance.now() - celebrateT > 500) closeCelebrate(); }
    return;
  }
  if (!$('#notice').hidden) {
    if (e.key === 'Enter') { e.preventDefault(); closeNotice(true); } else if (e.key === 'Escape') { e.preventDefault(); closeNotice(false); }
    return;
  }
  if (e.target !== input && e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;   // typing in a form field
  if (!$('#settings').hidden && e.key === 'Escape') { e.preventDefault(); toggleSettings(false); return; }
  if (view === 'ocean') { Tide.key(e); return; }
  if (view === 'lumen') { Lumen.key(e); return; }
  if (sagaKey(e)) return;
  if (view === 'lean') { leanKey(e); return; }
  if (view === 'levels') { levelsKey(e); return; }
  const dying = view === 'test' && T && T.death && T.started && !T.finished;   // leaving a death run ends it
  if (e.key === 'Tab') { e.preventDefault(); if (dying) finish(performance.now()); else goType(); return; }
  if (view === 'result' && e.key === 'Enter') { e.preventDefault(); goType(); return; }
  if (view !== 'test') return;
  if (cfg.mode === 'lesson') { lessonKey(e); return; }
  if (cfg.mode === 'ascent') { ascKey(e); return; }
  if (DECKS[cfg.mode]) { if (G) gameKey(e); else vimKey(e); return; }
  if (e.key === 'Escape') { e.preventDefault(); if (dying) finish(performance.now()); else goType(); return; }
  if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(e.ctrlKey || e.altKey || e.metaKey); return; }
  if (e.key === 'Enter') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault(); handleChar('\n'); return;
  }
  if (document.activeElement !== input && e.key.length === 1 && !e.ctrlKey && !e.metaKey) focusInput();
});

// the second row is drawn again on every view: one handler for all of its buttons
$('#subnav').onclick = e => {
  const b = e.target.closest && e.target.closest('.nav-btn[data-view]');
  if (!b) return;
  if (b.dataset.view === 'saga') sagaUI = null;
  showView(b.dataset.view);
};
document.querySelectorAll('#nav .nav-btn[data-view]').forEach(b => {
  b.onclick = () => {
    if (b.dataset.view === 'saga') sagaUI = null;
    if (b.dataset.view !== 'test') { showView(b.dataset.view); return; }
    MISSION = null;
    if (TRIAL) endTrial();
    if (!SESSION) leaveArcade();
    goType();
  };
});
$('#logo').onclick = e => { e.preventDefault(); showView('lumen'); };
$('#r-next').onclick = goType;
$('#r-stats').onclick = () => showView('stats');
$('#r-home').onclick = () => showView('home');
$('#session-quit').onclick = () => { const subj = SESSION && SESSION.subject; endSession(false); showView(subj || 'home'); };
$('#arcade-back').onclick = () => showView(EP ? 'saga' : MISSION ? 'story' : TRIAL ? 'skills' : 'arcade');
$('#notice-ok').onclick = () => closeNotice(true);
$('#notice').onclick = e => { if (e.target.id === 'notice') closeNotice(false); };
$('#celebrate').onclick = e => { if (e.target.id === 'celebrate') closeCelebrate(); };
$('#settings-btn').onclick = () => toggleSettings();
$('#lvl').onclick = () => showView('stats');
$('#streak-chip').onclick = () => showView('home');
$('#skill-chip').onclick = () => showView('skills');
$('#mission-quit').onclick = () => showView(TRIAL ? 'skills' : 'story');
$('#brief').onclick = e => { if (e.target.id === 'brief') closeBrief(); };
document.addEventListener('mousedown', e => {
  if (!$('#settings').hidden && !(e.target.closest && e.target.closest('#settings, #settings-btn'))) toggleSettings(false);
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (view === 'stats') renderStats();
    else if (view === 'result') drawResultChart();
    else if (view === 'test' && T) place();
  }, 150);
});

// for the automated tests: open the page with ?test to read the current answer
if (/[?&]test\b/.test(location.search)) {
  window.__ta = {
    typing: () => (T && !T.finished ? { pos: T.pos, rest: T.chars.slice(T.pos, T.pos + 300).join('') } : null),
    save: () => ({ gold: hero().gold, pops: hero().pops || 0, sk: JSON.parse(JSON.stringify(skState())), lab: JSON.parse(JSON.stringify(labState())) }),
    chase: () => (C ? { gap: C.gap, you: C.you, over: C.over, win: C.win, swerves: C.swerves, t: C.t } : null),
    job: () => (MISSION ? { id: MISSION.m.id, base: MISSION.base, mode: MISSION.mode } : null),
    stars: () => Object.assign({}, story().stars),
    setStars: s => { story().stars = s; saveHero(); },
    setBase: n => { baseOverride = n; },
    peek: () => (V && !V.finished && V.queue[V.idx]
      ? { tokens: V.queue[V.idx].tokens.slice(V.i), locked: V.locked, isNew: V.queue[V.idx].isNew, retry: V.queue[V.idx].retry, idx: V.idx, n: V.queue.length, id: V.queue[V.idx].card.id }
      : null),
    asc: () => (A ? { row: A.row, started: A.started, over: A.over, lava: A.lava, shields: A.shields, cmds: A.cmds, pool: A.pool.cmds.length,
      cands: A.rows[A.row + 1].map(p => ({ spring: p.spring, seq: p.seqs[0] })) } : null),
    state: () => ({ view, mode: cfg.mode, set: DECKS[cfg.mode] ? cfg[cfg.mode].set : null,
      session: SESSION ? { idx: SESSION.idx, steps: SESSION.plan.map(s => s.mode + (s.o.set === 'grammar' ? ':grammar' : '')) } : null,
      xp: totalXp(), lvl: levelInfo(totalXp()).lvl, boost: xpBoostPct() }),
    insights: () => insights().list.map(x => x.id + ':' + x.sev),
    quests: () => questsToday().map(q => ({ id: q.id, cur: q.cur, target: q.target, done: q.done, claimed: q.claimed })),
    plan: min => buildPlan(min, insights().list).map(s => s.name),
    skills: () => ({ lv: skillLevels(), total: totalLevel(), active: activeSkill(), xp: skOf(activeSkill()).xp, need: skNeed(skOf(activeSkill()).lvl), ready: skReady(activeSkill()) }),
    fillSkill: id => { const x = skOf(id); x.xp = skNeed(x.lvl); saveHero(); },
    trial: () => (TRIAL ? { id: TRIAL.t.id, L: TRIAL.t.L, mode: TRIAL.t.mode } : null),
    districts: () => DISTRICTS.map(d => ({ id: d.id, open: districtOpen(d), stars: starsIn(d) })),
    base: () => ({ base: Object.assign({}, baseOf()), mat: Object.assign({}, hero().mat), gold: hero().gold }),
    giveMats: m => { const h = hero(); baseOf(); for (const k in m) h.mat[k] = (h.mat[k] || 0) + m[k]; saveHero(); },
    saga: () => { const s = sagaState(), n = sagaNext(); return { ep: s.ep, kind: n.kind, ready: !!n.ready, charge: n.charge ? n.charge.total : null, lore: s.lore.length, plates: s.plates.slice(), gens: s.gens, flags: Object.assign({}, s.flags), ally: Object.assign({}, s.ally), ui: sagaUI ? sagaUI.stage : null, running: EP ? EP.kind : null, cache: cacheReady(), name: s.name, frozen: s.frozen.slice() }; },
    sagaSet: o => { Object.assign(sagaState(), o); saveHero(); },
    rank: s => { const r = rankOf(s); return { name: r.name, step: r.step, next: r.next, nextAt: r.nextAt }; },
  };
}

/* ------------------------------------------------------------------ boot */
applyLook(false);
async function boot() {
  try {
    const [data, custom] = await Promise.all([
      fetch('/api/data').then(r => r.json()),
      fetch('/api/custom').then(r => r.json()).catch(() => []),
    ]);
    DB = {
      results: Array.isArray(data.results) ? data.results.filter(r => r && typeof r.wpm === 'number' && typeof r.ts === 'number') : [],
      bigrams: data.bigrams || {}, keys: data.keys || {}, words: data.words || {}, vim: data.vim || {}, srs: data.srs || {}, cards: Array.isArray(data.cards) ? data.cards : [],
      subs: data.subs || {}, hero: data.hero || null,
    };
    customChunks = chunkCustom(Array.isArray(custom) ? custom : []);
  } catch (e) {
    toast('could not reach server.py: results will not be saved');
  }
  buildDecks();
  initHero();
  if (typeof skCatchUp === 'function') skCatchUp();
  loadCfg();
  initProgress();
  applyLook(true);
  renderConfig();
  renderLevel();
  $('#info-body').innerHTML = window.TA_INFO || '';
  // Lumen (the levels) is the start; ?today opens the dashboard instead
  showView(/[?&](today|home)\b/.test(location.search) ? 'home' : 'lumen');
  // the caret is placed by measuring letters, so measure again once the fonts are in
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (view === 'test' && T && !T.finished) place(); });
}
boot();
