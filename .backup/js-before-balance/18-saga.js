// typeahead: the night shift. a story in episodes that only moves when you practise.
// one episode a day (two on the first day). the episode is typed: the transmission is the test.
// the signal charges from real practice today; at 100% the next episode decrypts.
// clean transmissions (96%+) find lore logs. act finales are getaways that unlock colour plates.
// a daily cache with a random reward, and backup generators that save a missed day of the streak.
'use strict';

const SAGA = window.TA_SAGA || { eps: [], lore: [], plates: {}, allyLines: {} };
let EP = null;       // the running episode: { kind: 'ep' | 'boss' | 'patrol', ep, words, target, backup }
let sagaUI = null;   // what the story page shows: { stage, ep, res }
let sagaTimer = 0;
const SAGA_CLEAN = 96, SAGA_MIN = 88, GEN_MAX = 3;
const NULL_CHAR = { name: 'NULL', role: 'the collector', color: '#f5f2ea' };

function sagaState() {
  const h = hero();
  const s = h.saga && typeof h.saga === 'object' ? h.saga : (h.saga = {});
  if (typeof s.ep !== 'number') s.ep = 0;
  for (const k of ['log', 'flags', 'ally', 'cache', 'patrol']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  for (const k of ['lore', 'plates', 'frozen']) if (!Array.isArray(s[k])) s[k] = [];
  if (!s.plates.includes('w166')) s.plates.push('w166');
  if (typeof s.gens !== 'number') s.gens = 0;
  if (typeof s.name !== 'string') s.name = '';
  return s;
}
const sagaFrozen = () => (DB.hero && DB.hero.saga && Array.isArray(DB.hero.saga.frozen) ? DB.hero.saga.frozen : []);
const hasPlate = id => id === 'w166' || !!(DB.hero && DB.hero.saga && Array.isArray(DB.hero.saga.plates) && DB.hero.saga.plates.includes(id));
const sagaChar = who => (who === 'null' ? NULL_CHAR : CHARS[who]);
function sagaPortrait(who, cls) {
  if (who !== 'null') return portrait(who, cls);
  // NULL: a blank face, a cursor for a mouth
  return '<svg class="' + (cls || 'portrait') + '" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="currentColor" opacity=".08"/>'
    + '<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><rect x="30" y="28" width="40" height="40" rx="4"/><path d="M40 44 h4 M56 44 h4"/><path d="M26 96 q24 -24 48 0"/></g>'
    + '<rect class="null-cursor" x="46" y="54" width="8" height="4" fill="currentColor"/></svg>';
}

/* ------------------------------------------------------------------ what the day allows */
// the signal: what you practised today, up to 100
function sagaCharge() {
  const t = todayNum(), today = DB.results.filter(r => dn(r) === t), real = today.filter(r => !isBonus(r));
  const parts = [], add = (label, v) => { if (v > 0) parts.push([label, v]); };
  add('daily session', today.some(r => r.mode === 'session') ? 100 : 0);
  add('typing tests', real.filter(r => !r.saga && !r.unit && !r.game && r.sub !== 'story' && r.chars && r.chars[0] >= 100).reduce((s, r) => s + (r.acc >= 95 ? 25 : 10), 0));
  add('deck rounds', real.filter(r => !r.saga && DECKS[r.mode] && r.unit === 'cpm' && !r.per).length * 30);
  add('arcade', real.filter(r => r.game || r.per || r.mode === 'ascent' || r.mode === 'defense' || (r.mode === 'chase' && !r.saga)).length * 15);
  add('city jobs', today.filter(r => r.mode === 'mission').length * 20);
  if (DB.hero) { add('lab cards', labDoneToday() * 30); add('assignments', asgDoneToday() * 60); }
  return { total: Math.min(100, parts.reduce((s, p) => s + p[1], 0)), parts };
}
const doneOn = (s, day) => Object.values(s.log).filter(x => x && x.day === day).length;
const pendingChoice = s => (s.ep > 0 && s.log[s.ep] && s.log[s.ep].choice == null ? SAGA.eps[s.ep - 1] : null);
function sagaNext() {
  const s = sagaState(), t = todayNum(), eps = SAGA.eps;
  if (s.ep >= eps.length) return { kind: 'patrol', done: !!s.patrol[t] };
  const ep = eps[s.ep], first = s.ep === 0 || (s.log[1] && s.log[1].day === t);
  if (!testDay() && doneOn(s, t) >= (first ? 2 : 1)) return { kind: 'wait', ep };
  const charge = sagaCharge(), free = s.ep === 0;
  const started = !!(s.run && s.run.n === ep.n && s.run.step > 0);
  return { kind: 'ep', ep, free, charge, started, ready: free || started || testDay() || charge.total >= 100 };
}
function untilMidnight() {
  const now = new Date(), m = new Date(now);
  m.setHours(24, 0, 0, 0);
  const min = Math.max(1, Math.round((m - now) / 60000));
  return min >= 60 ? Math.floor(min / 60) + 'h ' + pad(min % 60) + 'm' : min + ' min';
}
const actName = n => ['', 'Act I: Blackout', 'Act II: The Heights', 'Act III: The Foundry', 'Act IV: The Glass Gardens'][n] || '';
const bossTarget = ep => Math.max(30, Math.round(missionBase() * ep.boss.f));
function fadingCount() {
  const t = todayNum();
  let n = 0;
  for (const name in DECKS) n += DECKS[name].cards.filter(c => srsOf(c) && srsOf(c)[1] <= t).length;
  return n;
}
function topAlly(s) {
  let best = 'mara', v = -1;
  for (const k in s.ally) if (s.ally[k] > v) { v = s.ally[k]; best = k; }
  return best;
}

/* ------------------------------------------------------------------ text: tokens and flags */
const TOKENS = {
  name: s => s.name || 'operator',
  wpm: () => { const w = Math.round(typingRating()); return w ? w + ' words a minute' : 'slower than you will one day'; },
  target: () => (EP && EP.target ? EP.target : sagaUI && sagaUI.ep && sagaUI.ep.boss ? bossTarget(sagaUI.ep) : 60) + ' words a minute',
  weak: () => { const w = weakKeys()[0]; return w ? 'the ' + w.k + ' key' : 'the keys you look at'; },
  fading: () => { const n = fadingCount(); return n ? n + (n === 1 ? ' of your memories is' : ' of your memories are') + ' fading right now. Visit them.' : 'none of your memories are fading right now. Keep it that way.'; },
  asg: () => { const n = DB.hero ? Object.keys(labState().pdone).length : 0; return n ? n + (n === 1 ? ' assignment' : ' assignments') + ' handed in. Not bad.' : 'no assignments handed in yet. Fix that.'; },
  allytop: s => SAGA.allyLines[topAlly(s)] || SAGA.allyLines.mara,
};
function sagaText(str) {
  const s = sagaState();
  return String(str)
    .replace(/\[\[(\w+)\|([^|\]]*)\|([^\]]*)\]\]/g, (m, f, a, b) => (s.flags[f] ? a : b))
    .replace(/\{(\w+)\}/g, (m, k, off, all) => {
      if (!TOKENS[k]) return m;
      const v = TOKENS[k](s), before = all.slice(0, off).trimEnd();
      return !before || /[".!?]$/.test(before) ? v.charAt(0).toUpperCase() + v.slice(1) : v;
    });
}

/* ------------------------------------------------------------------ the streak: backup generators */
// a generator covers a missed day so the streak survives. one per 7 days in a row, at most three.
function sagaInit() {
  if (!DB.hero) return;
  const s = sagaState(), t = todayNum();
  if (s.checked === t) return;
  s.checked = t;
  const days = practiceDaySet();
  let last = -1;
  days.forEach(d => { if (d < t && d > last) last = d; });
  const gap = last > 0 ? t - 1 - last : 0;
  if (gap > 0 && gap <= s.gens) {
    for (let d = last + 1; d < t; d++) s.frozen.push(d);
    s.gens -= gap;
    setTimeout(() => toast((gap === 1 ? 'a backup generator' : gap + ' backup generators') + ' kept your streak alive while you were away'), 1800);
  }
  saveHero();
}
function sagaSettle() {
  if (!DB.hero) return;
  const s = sagaState(), streak = streakDays();
  if (!streak) return;
  const t = todayNum(), end = practiceDaySet().has(t) ? t : t - 1, run = end - streak + 1;
  if (s.genRun !== run) { s.genRun = run; s.genMs = 0; }
  let got = 0;
  while (Math.floor(streak / 7) > s.genMs) { s.genMs++; if (s.gens < GEN_MAX) { s.gens++; got++; } }
  if (got) { saveHero(); setTimeout(() => toast(streak + ' days in a row: you earned a backup generator. it saves your streak on a day you miss'), 900); }
}

/* ------------------------------------------------------------------ the tasks of an episode */
// an episode is two or three short tasks: the transmission (or the getaway), then a recall of
// the learned cards you miss most, then something new. the plan is made when the episode starts
// and saved, so a reload continues where you left off.
const TASK_DECKS = () => ['nvim', 'linux'].concat(DB.hero && labState().route === 'c' ? ['c'] : []);
const seenIn = d => DECKS[d].cards.filter(c => srsOf(c)).length;
const freshIn = d => DECKS[d].cards.filter(c => !srsOf(c)).length;
function epDeck(ep) {
  const decks = TASK_DECKS(), by = { sed: 'linux', brace: 'linux', mara: 'linux', vix: 'nvim', kern: 'c' };
  let d = by[ep.who] || ['nvim', 'linux'][ep.n % 2];
  if (!decks.includes(d)) d = 'linux';
  return d;
}
function epPlan(ep) {
  const steps = [ep.boss ? { kind: 'boss' } : { kind: 'text' }];
  const decks = TASK_DECKS(), d0 = epDeck(ep);
  // recall: the deck of the episode, or the deck you know best if you have not started that one
  const rd = seenIn(d0) >= 3 ? d0 : decks.slice().sort((a, b) => seenIn(b) - seenIn(a))[0];
  if (seenIn(rd) >= 3) {
    const count = Math.min(seenIn(rd), 5);
    steps.push({ kind: 'recall', deck: rd, set: troubleCards(DECKS[rd]).length >= 3 ? 'trouble' : 'review', count });
  }
  // learn: new cards. the episode deck first, then whatever deck still has new cards
  if (!ep.boss || steps.length < 2) {
    const ld = freshIn(d0) ? d0 : decks.find(d => freshIn(d));
    if (ld) steps.push({ kind: 'learn', deck: ld, set: 'new', count: Math.min(3, freshIn(ld)) });
    else steps.push({ kind: 'learn', deck: null });
  }
  return steps;
}
function epRun(ep) {
  const s = sagaState();
  if (!s.run || s.run.n !== ep.n || !Array.isArray(s.run.steps)) s.run = { n: ep.n, step: 0, steps: epPlan(ep), done: [] };
  return s.run;
}
const taskName = st => (st.kind === 'text' ? 'the transmission' : st.kind === 'boss' ? 'the getaway' : st.kind === 'recall' ? 'recall: ' + st.deck : st.deck ? 'learn: ' + st.deck : 'your mistakes');
const pickLine = (arr, n) => arr[n % arr.length];
function taskWho(ep, st) { return st.deck ? SAGA.tasks.who[st.deck] : 'mara'; }
function taskLine(ep, st) {
  const T = SAGA.tasks;
  let line;
  if (st.kind === 'recall') line = pickLine(T.recall[st.deck], ep.n);
  else if (!st.deck) line = pickLine(T.learn.mistakes, ep.n);
  else line = pickLine(T.learn[st.deck], ep.n);
  const next = st.deck ? DECKS[st.deck].cards.filter(c => !srsOf(c)).sort((a, b) => a.ord - b.ord)[0] : null;
  return sagaText(line.replace(/\{n\}/g, st.count || '').replace(/\{unit\}/g, next ? DECKS[st.deck].units[next.unit].name : 'the next unit'));
}
function taskDone(ep, st, d) {
  const T = SAGA.tasks.done;
  if (st.kind === 'recall') return pickLine(T.recall, ep.n).replace('{got}', d.got).replace(/\{n\}/g, d.n);
  if (st.kind === 'learn' && st.deck) return pickLine(T.learn, ep.n).replace(/\{n\}/g, d.fresh != null ? d.fresh : d.n);
  return 'Mistakes drill: ' + Math.round(d.acc) + '% clean.';
}

/* ------------------------------------------------------------------ running an episode */
function sagaPlay() {
  const nx = sagaNext();
  if (nx.kind === 'patrol') { if (!nx.done) sagaRun('patrol'); return; }
  if (nx.kind !== 'ep' || !nx.ready) return;
  if (pendingChoice(sagaState())) { showView('saga'); return; }
  const s = sagaState();
  sagaUI = s.run && s.run.n === nx.ep.n && s.run.step > 0 ? { stage: 'task', ep: nx.ep } : { stage: 'intro', ep: nx.ep, line: 0 };
  showView('saga');
}
function sagaRun(kind) {
  showNotice(() => {
    const s = sagaState(), ep = SAGA.eps[s.ep];
    if (SESSION) endSession(false);
    if (TRIAL) endTrial();
    MISSION = null;
    leaveArcade();
    const backup = JSON.stringify(cfg);
    if (kind === 'patrol') {
      EP = { kind, backup };
      cfg.mode = 'train';
      Object.assign(cfg.train, { kind: 'adaptive', count: 40, strict: false });
    } else {
      const run = epRun(ep), st = run.steps[run.step] || run.steps[0];
      if (st.kind === 'boss') {
        EP = { kind: 'boss', ep, st, target: bossTarget(ep), backup };
        cfg.mode = 'chase';
        Object.assign(cfg.chase, { wpm: EP.target, secs: ep.boss.secs, wordset: '200', punct: false, numbers: false });
      } else if (st.kind === 'text') {
        EP = { kind: 'ep', ep, st, words: ep.text.split(/\s+/), backup };
        cfg.mode = 'words';
        Object.assign(cfg.words, { count: EP.words.length, punct: true });
      } else if (st.deck) {
        // the crew teaches a lesson: recall fixes your worst cards, learn brings new ones
        EP = { kind: 'task', ep, st, backup };
        cfg.mode = 'lesson';
        Object.assign(cfg.lesson, { deck: st.deck, kind: st.kind === 'recall' ? 'fix' : 'new', unit: null, size: 'normal' });
      } else {
        EP = { kind: 'task', ep, st, backup };
        cfg.mode = 'train';
        Object.assign(cfg.train, { kind: mistakeDrill(25) ? 'mistakes' : 'adaptive', count: 25, strict: true });
      }
    }
    renderConfig();
    goType();
  });
}
function endEp() {
  if (!EP) return;
  try { cfg = JSON.parse(EP.backup); } catch (e) { /* keep */ }
  EP = null;
  renderConfig();
}
function epName() {
  if (!EP) return '';
  if (EP.kind === 'patrol') return 'patrol: what is fading';
  const run = sagaState().run, k = run ? run.step + 1 + ' of ' + run.steps.length + ', ' : '';
  return 'episode ' + EP.ep.n + ': ' + EP.ep.title.toLowerCase() + ' (' + k + taskName(EP.st) + (EP.kind === 'boss' ? ', stay above ' + EP.target + ' wpm' : '') + ')';
}
function epHint() {
  if (!EP) return '';
  if (EP.kind === 'patrol') return 'NULL found these: words built from your slowest letter pairs. Type them warm again.';
  if (EP.kind === 'boss') return 'A getaway: your speed is the engine. Stay above ' + EP.target + ' wpm until the time is up; every wrong key is a swerve.';
  if (EP.kind === 'task') return EP.st.deck ? 'A lesson: 1-4 picks an answer, enter goes on. Mistakes come back at the end.' : 'Stop on error: every wrong key has to be fixed before you go on.';
  return 'Type the transmission. ' + SAGA_CLEAN + '% or better and you find a lore log; below ' + SAGA_MIN + '% it stays corrupted and you try again.';
}
// called from showResult. true: the story page takes over from the result screen
function sagaResult(r) {
  if (!EP) return false;
  const s = sagaState(), t = todayNum();
  if (EP.kind === 'patrol') {
    if (r.mode !== 'train') return false;
    s.patrol[t] = { wpm: r.wpm, acc: r.acc };
    const res = { r, xp: 120, gold: 20, lore: r.acc >= SAGA_CLEAN ? giveLore(s) : null };
    hero().gold += res.gold;
    bonus('saga', 'patrol', res.xp);
    saveHero();
    sagaUI = { stage: 'patrolled', res };
  } else if (EP.kind === 'boss') {
    if (r.mode !== 'chase') return false;
    r.saga = 1;
    if (!r.win) sagaUI = { stage: 'lost', ep: EP.ep, res: { r, target: EP.target } };
    else sagaStepDone({ wpm: r.wpm, acc: r.acc });
  } else if (EP.kind === 'task') {
    if (r.mode !== cfg.mode && !(cfg.mode === 'lesson' && r.sub === 'lesson')) return false;
    r.saga = 1;
    sagaStepDone(r.unit === 'cpm' ? { got: r.chars[0], n: r.chars[1], fresh: r.newCards || 0, acc: r.acc } : { acc: r.acc, wpm: r.wpm });
  } else {
    if (r.mode !== 'words') return false;
    if (r.acc < SAGA_MIN) sagaUI = { stage: 'corrupt', ep: EP.ep, res: { r } };
    else sagaStepDone({ wpm: r.wpm, acc: r.acc });
  }
  endEp();
  showView('saga');
  settleProgress();
  return true;
}
// one task done: on to the next, or the episode is complete
function sagaStepDone(d) {
  const s = sagaState(), ep = EP.ep, run = epRun(ep), st = run.steps[run.step];
  run.done[run.step] = d;
  run.step++;
  saveHero();
  if (run.step < run.steps.length) { sagaUI = { stage: 'task', ep, last: st.kind === 'text' || st.kind === 'boss' ? null : taskDone(ep, st, d) }; return; }
  sagaComplete(run);
}
function sagaComplete(run) {
  const s = sagaState(), ep = EP.ep, r = run.done[0], tasks = run.steps.length - 1;
  const clean = !!ep.boss || r.acc >= SAGA_CLEAN;
  const recalled = run.steps.map((st, i) => (st.kind === 'recall' ? run.done[i] : null)).filter(Boolean)[0];
  const res = { r, clean, recalled, tasks, xp: (ep.boss ? 250 : 100 + 5 * ep.n) + 40 * tasks, gold: (ep.boss ? 60 : 15 + ep.n) + 5 * tasks, lore: null, plate: null };
  res.last = run.step > 1 ? taskDone(ep, run.steps[run.steps.length - 1], run.done[run.done.length - 1]) : null;
  s.run = null;
  s.log[ep.n] = { day: todayNum(), acc: r.acc, wpm: r.wpm, clean };
  s.ep = Math.max(s.ep, ep.n);
  if (clean) res.lore = giveLore(s);
  if (ep.boss && ep.boss.plate && !s.plates.includes(ep.boss.plate)) { s.plates.push(ep.boss.plate); res.plate = ep.boss.plate; }
  hero().gold += res.gold;
  bonus('saga', 'ep' + ep.n, res.xp);
  saveHero();
  sagaUI = { stage: 'choice', ep, res };
}
function giveLore(s) {
  const i = SAGA.lore.findIndex((l, k) => !s.lore.includes(k));
  if (i < 0) return null;
  s.lore.push(i);
  return i;
}
function sagaChoose(ep, i) {
  const s = sagaState(), o = ep.choice.opts[i], log = s.log[ep.n];
  if (!log || log.choice != null) return;
  log.choice = i;
  if (o.flag) s.flags[o.flag] = 1;
  if (o.ally) s.ally[o.ally] = (s.ally[o.ally] || 0) + 1;
  saveHero();
  sfx('star', i);
  sagaUI = Object.assign({}, sagaUI, { stage: 'after', ep, said: sagaText(o.say), chose: o.t });
  renderSaga();
}

/* ------------------------------------------------------------------ the daily cache */
// once a day, after the episode or the patrol. the roll is fixed for the day, so a reload changes nothing.
// every 7th day of a streak the cache is at least rare.
const CACHE_PLATES = ['w284', 'w126'];
const TIER_NAME = { common: 'common', rare: 'rare', epic: 'epic', legendary: 'legendary' };
function cacheReady() {
  if (!DB.hero) return false;
  const s = sagaState(), t = todayNum();
  return (!s.cache[t] || (testDay() && s.cache[t] && !s.cache[t].test)) && (doneOn(s, t) > 0 || !!s.patrol[t]);
}
function openCache() {
  const s = sagaState(), t = todayNum();
  if (!cacheReady()) return null;
  const rnd = seeded(t * 977 + s.ep * 31 + 7), x = rnd(), streak = streakDays();
  let tier = x < 0.03 ? 'legendary' : x < 0.15 ? 'epic' : x < 0.42 ? 'rare' : 'common';
  if (streak && streak % 7 === 0 && tier === 'common') tier = 'rare';
  const mat = MATS[Math.floor(rnd() * MATS.length)].id;
  const out = { tier, gold: 0, xp: 0, mats: {}, lore: null, plate: null, gen: 0 };
  const freePlate = CACHE_PLATES.find(p => !s.plates.includes(p));
  if (tier === 'common') { out.gold = 20 + Math.floor(rnd() * 20); out.mats[mat] = 5 + Math.floor(rnd() * 6); }
  if (tier === 'rare') { out.gold = 50 + Math.floor(rnd() * 30); out.mats[mat] = 10 + Math.floor(rnd() * 9); if (rnd() < 0.5) out.lore = giveLore(s); }
  if (tier === 'epic') { out.gold = 90 + Math.floor(rnd() * 40); out.xp = 120; out.lore = giveLore(s); if (freePlate) out.plate = freePlate; else out.gen = 1; }
  if (tier === 'legendary') { out.gold = 200; out.xp = 300; out.lore = giveLore(s); if (freePlate) out.plate = freePlate; out.gen = 1; }
  if (out.plate) s.plates.push(out.plate);
  if (out.gen) s.gens = Math.min(GEN_MAX, s.gens + 1);
  hero().gold += out.gold;
  for (const k in out.mats) giveMat(k, out.mats[k]);
  if (out.xp) bonus('saga', 'cache', out.xp);
  if (testDay()) out.test = 1;
  s.cache[t] = out;
  saveHero();
  settleProgress();
  return out;
}

/* ------------------------------------------------------------------ keys on the story page */
function sagaKey(e) {
  if (view !== 'saga') return false;
  if (e.key === 'Enter' || e.key === 'Tab') {
    const b = $('#saga-body .saga-go');
    e.preventDefault();
    if (b && !b.disabled) b.click();
    return true;
  }
  if (/^[12]$/.test(e.key)) {
    const b = $('#saga-body .saga-opt[data-i="' + (+e.key - 1) + '"]');
    if (b) { e.preventDefault(); b.click(); return true; }
  }
  return false;
}

/* ------------------------------------------------------------------ the skyline: one window per episode */
function skylineSvg(lit, total, cls) {
  const rnd = seeded(4242), W = 520, H = 150;
  let s = '<svg class="' + (cls || 'skyline') + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
  s += '<defs><linearGradient id="sky-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky-top)"/><stop offset="1" stop-color="var(--sky-bot)"/></linearGradient></defs>';
  s += '<rect width="' + W + '" height="' + H + '" fill="url(#sky-g)"/>';
  s += '<circle cx="' + (W - 70) + '" cy="34" r="16" fill="var(--sky-moon)"/>';
  // back row, no windows
  for (let x = 0; x < W;) { const w = 26 + rnd() * 30, h = 40 + rnd() * 50; s += '<rect x="' + x.toFixed(1) + '" y="' + (H - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="var(--sky-far)"/>'; x += w + 2; }
  // front row: windows light up, one per episode done
  const wins = [];
  for (let x = 6; x < W - 10;) {
    const w = 34 + rnd() * 36, h = 54 + rnd() * 70, y = H - h;
    s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="var(--sky-near)"/>';
    for (let wy = y + 10; wy < H - 12; wy += 14) for (let wx = x + 7; wx < x + w - 9; wx += 11) wins.push([wx, wy]);
    x += w + 6;
  }
  const order = wins.map((p, i) => [p, rnd(), i]).sort((a, b) => a[1] - b[1]);
  const on = Math.round((Math.min(lit, total) / Math.max(1, total)) * order.length);
  order.forEach(([p], k) => { s += '<rect x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" width="5" height="7" rx="1" class="' + (k < on ? 'win on' : 'win') + '"/>'; });
  return s + '</svg>';
}

/* ------------------------------------------------------------------ home: the banner */
function sagaBanner() {
  const s = sagaState(), nx = sagaNext(), eps = SAGA.eps, box = el('section', 'saga-banner');
  const pend = pendingChoice(s);
  box.insertAdjacentHTML('beforeend', skylineSvg(s.ep, eps.length, 'skyline bg'));
  const main = el('div', 'sb-main');
  const kick = el('div', 'sb-kick');
  kick.appendChild(el('span', 'tag', 'the night shift'));
  const head = el('h2'), line = el('p'), cta = el('div', 'sb-cta');
  const go = (label, fn, primary) => { const b = el('button', 'btn ' + (primary ? 'primary big' : ''), label); b.onclick = fn; cta.appendChild(b); return b; };
  if (pend) {
    kick.appendChild(document.createTextNode('episode ' + pend.n + ' of ' + eps.length));
    head.textContent = pend.title;
    line.textContent = 'You decrypted it. Now make the call: the story waits for your answer.';
    go('finish episode ' + pend.n, () => showView('saga'), true);
  } else if (nx.kind === 'patrol') {
    kick.appendChild(document.createTextNode('season one complete'));
    head.textContent = nx.done ? 'Patrol done. The city sleeps.' : 'NULL’s patrol';
    line.textContent = nx.done ? 'NULL will send the next one tonight, in ' + untilMidnight() + '.' : sagaText('NULL reports in: {fading}');
    if (!nx.done) go('start the patrol', () => sagaRun('patrol'), true);
  } else if (nx.kind === 'wait') {
    kick.appendChild(document.createTextNode('next: episode ' + nx.ep.n + ' of ' + eps.length));
    head.textContent = 'Decrypts in ' + untilMidnight();
    const prev = eps[s.ep - 1];
    line.textContent = prev ? prev.next : '';
  } else {
    kick.appendChild(document.createTextNode(actName(nx.ep.act) + ' · episode ' + nx.ep.n + ' of ' + eps.length));
    head.textContent = nx.ep.title;
    if (nx.ready) {
      line.textContent = nx.free ? 'The first episode is on the house. After that, the signal only charges when you practise.' : 'The signal is at 100%. The episode is ready to decrypt.';
      if (nx.started) line.textContent = 'You are in the middle of it: task ' + (s.run.step + 1) + ' of ' + s.run.steps.length + ' is waiting.';
      go((nx.started ? 'continue episode ' : nx.ep.boss ? 'face the finale ' : 'play episode ') + nx.ep.n, sagaPlay, true);
    } else {
      line.textContent = 'Signal at ' + nx.charge.total + '%. Practise anything (a test, a deck round, a lab card, the assignment) and the episode decrypts at 100%.';
      if (!SESSION && !sessionDoneToday()) go('charge it: today’s session', startSession, true);
      else go('charge it: practise', () => goType(), true);
    }
  }
  if (cacheReady()) go('open today’s cache', () => { showView('saga'); sagaCacheReveal(); }, !cta.children.length);
  main.appendChild(kick);
  main.appendChild(head);
  main.appendChild(line);
  main.appendChild(cta);
  box.appendChild(main);
  box.appendChild(sagaMeters(nx));
  return box;
}
// the row of small meters: signal, generators, fading memories, lore
function sagaMeters(nx) {
  const s = sagaState(), row = el('div', 'sb-meters');
  const m = (label, cls) => { const d = el('div', 'sb-m ' + (cls || '')); d.appendChild(el('span', 'lbl', label)); row.appendChild(d); return d; };
  const ch = nx && nx.charge ? nx.charge : sagaCharge();
  const sig = m('signal');
  const bars = el('div', 'sig-bars');
  for (let i = 1; i <= 5; i++) bars.appendChild(el('i', ch.total >= i * 20 ? 'on' : ''));
  sig.appendChild(bars);
  sig.appendChild(el('b', '', ch.total + '%'));
  sig.title = ch.parts.length ? ch.parts.map(p => p[0] + ' +' + p[1]).join(', ') : 'nothing practised yet today';
  const gen = m('generators');
  const gb = el('div', 'gens');
  for (let i = 0; i < GEN_MAX; i++) gb.appendChild(el('i', i < s.gens ? 'on' : ''));
  gen.appendChild(gb);
  gen.title = 'A backup generator saves your streak on a day you miss. You earn one for every 7 days in a row, at most ' + GEN_MAX + '.';
  const fade = fadingCount(), fm = m('fading', fade ? 'warn' : '');
  fm.appendChild(el('b', '', fade ? String(fade) : '0'));
  fm.appendChild(el('small', '', fade ? 'memories NULL is circling' : 'nothing is fading'));
  if (fade) {
    fm.classList.add('click');
    fm.title = 'Cards that are due. Review them before NULL takes them.';
    fm.onclick = () => {
      const t = todayNum(), deck = Object.keys(DECKS).sort((a, b) => DECKS[b].cards.filter(c => srsOf(c) && srsOf(c)[1] <= t).length - DECKS[a].cards.filter(c => srsOf(c) && srsOf(c)[1] <= t).length)[0];
      startDrill(deck, { set: 'review', show: false });
    };
  }
  const lo = m('lore');
  lo.appendChild(el('b', '', s.lore.length + '/' + SAGA.lore.length));
  lo.appendChild(el('small', '', 'logs found'));
  lo.classList.add('click');
  lo.onclick = () => { sagaUI = null; showView('saga'); setTimeout(() => { const c = $('#saga-codex'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }, 50); };
  return row;
}

// the tasks of an episode as a row of steps
function taskTrack(run) {
  const row = el('div', 'st-track');
  run.steps.forEach((st, i) => {
    const d = el('span', i < run.step ? 'done' : i === run.step ? 'now' : '');
    d.appendChild(el('b', '', String(i + 1)));
    d.appendChild(document.createTextNode(taskName(st)));
    row.appendChild(d);
  });
  return row;
}

/* ------------------------------------------------------------------ the story page */
function renderSaga() {
  clearInterval(sagaTimer);
  const body = $('#saga-body'), s = sagaState(), eps = SAGA.eps;
  body.innerHTML = '';
  if (testDay()) body.appendChild(testDayBar());
  const head = el('div', 'saga-head');
  const ht = el('div');
  ht.appendChild(el('div', 'home-date', 'the night shift · season one'));
  ht.appendChild(el('h1', '', 'What you practise stays. What you skip, NULL deletes.'));
  ht.appendChild(el('p', 'sub', 'A story in ' + eps.length + ' episodes, one a day. You don’t read it, you type it, and it only moves on when you have practised today. Your real numbers are part of it.'));
  head.appendChild(ht);
  head.insertAdjacentHTML('beforeend', skylineSvg(s.ep, eps.length, 'skyline side'));
  body.appendChild(head);

  body.appendChild(sagaStage());
  body.appendChild(sagaMeters(sagaNext()));

  const grid = el('div', 'saga-grid');
  grid.appendChild(sagaEpisodes());
  const side = el('div');
  side.appendChild(sagaAllies());
  side.appendChild(sagaPlates());
  side.appendChild(sagaRules());
  grid.appendChild(side);
  body.appendChild(grid);
  body.appendChild(sagaCodex());
}
// the big panel: whatever happens right now
function sagaStage() {
  const s = sagaState(), nx = sagaNext(), box = el('div', 'saga-stage');
  const ui = sagaUI;
  const pend = pendingChoice(s);
  const btn = (label, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), label); b.onclick = fn; return b; };
  const scene = (who, title, kicker) => {
    const ch = sagaChar(who);
    box.style.setProperty('--who', ch.color);
    const top = el('div', 'st-top');
    const pic = el('div', 'st-pic' + (who === 'null' ? ' null' : ''));
    pic.innerHTML = sagaPortrait(who, 'portrait');
    top.appendChild(pic);
    const t = el('div');
    t.appendChild(el('div', 'st-kick', kicker));
    t.appendChild(el('h2', '', title));
    t.appendChild(el('div', 'st-who', ch.name + ', ' + ch.role));
    top.appendChild(t);
    box.appendChild(top);
  };
  const actions = el('div', 'st-actions');

  // intro: the scene types itself out, line by line
  if (ui && ui.stage === 'intro') {
    const ep = ui.ep;
    scene(ep.who, ep.title, actName(ep.act) + ' · episode ' + ep.n);
    const lines = el('div', 'st-lines');
    box.appendChild(lines);
    const all = ep.intro.map(sagaText);
    const go = btn(ep.boss ? 'start the getaway' : 'decrypt the transmission', () => sagaRun('ep'), 'primary saga-go');
    go.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
    const skip = btn('show all', () => { clearInterval(sagaTimer); lines.innerHTML = ''; all.forEach(l => lines.appendChild(el('p', '', l))); skip.remove(); }, 'quiet');
    actions.appendChild(go);
    actions.appendChild(skip);
    box.appendChild(taskTrack(epRun(ep)));
    if (ep.boss) box.appendChild(el('div', 'st-boss', 'Finale: a getaway at ' + bossTarget(ep) + ' wpm for ' + ep.boss.secs + ' seconds (' + Math.round(ep.boss.f * 100) + '% of your typing rating). Lose, and you go again; win, and you take home colour plate ' + SAGA.plates[ep.boss.plate].name + '.'));
    box.appendChild(actions);
    typeLines(lines, all, skip);
    return box;
  }
  // between tasks: who needs you next, and for what
  if (ui && ui.stage === 'task') {
    const ep = ui.ep, run = epRun(ep), st = run.steps[run.step];
    if (!st) { sagaUI = null; return sagaStage(); }
    scene(taskWho(ep, st), ep.title, 'episode ' + ep.n + ' · task ' + (run.step + 1) + ' of ' + run.steps.length);
    box.appendChild(taskTrack(run));
    if (ui.last) box.appendChild(el('div', 'st-result', ui.last));
    else if (run.done[0] && run.step === 1) box.appendChild(el('div', 'st-result', ep.boss ? 'You got away at ' + Math.round(run.done[0].wpm) + ' wpm. But it isn’t over yet.' : 'Transmission decoded: ' + Math.round(run.done[0].wpm) + ' wpm, ' + Math.round(run.done[0].acc) + '% integrity. But it isn’t over yet.'));
    box.appendChild(el('p', 'st-say', taskLine(ep, st)));
    box.appendChild(el('p', 'muted', st.kind === 'recall' ? 'A lesson on your worst cards in ' + st.deck + ': what does it do, which one did this, type it from memory, use it on an example, then a speed round. Mistakes come back until they are right.'
      : st.deck ? 'A lesson with new cards in ' + st.deck + ': the idea first, then understand, take apart, recall, use it, and type it fast. They come back tomorrow.' : 'Your mistakes: stop on error, slow is fine.'));
    const b = btn(st.kind === 'recall' ? 'start the lesson: fix ' + st.count : st.deck ? 'start the lesson: ' + st.count + ' new' : 'start the drill', () => sagaRun('ep'), 'primary saga-go');
    b.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
    actions.appendChild(b);
    box.appendChild(actions);
    return box;
  }
  if (ui && ui.stage === 'corrupt') {
    scene(ui.ep.who, 'Transmission corrupted', 'episode ' + ui.ep.n);
    box.appendChild(el('p', 'st-say', Math.round(ui.res.r.acc) + '% integrity. Below ' + SAGA_MIN + '% the message doesn’t decode. Slow down a little: clean is fast.'));
    const b = btn('try again', () => sagaRun('ep'), 'primary saga-go');
    actions.appendChild(b);
    box.appendChild(actions);
    return box;
  }
  if (ui && ui.stage === 'lost') {
    scene(ui.ep.who, 'Caught', 'episode ' + ui.ep.n + ' · finale');
    box.appendChild(el('p', 'st-say', ui.ep.boss.lose));
    box.appendChild(el('p', 'muted', 'You averaged ' + Math.round(ui.res.r.wpm) + ' wpm against ' + ui.res.target + ', with ' + (ui.res.r.swerves || 0) + ' swerves. Steady beats bursts; a swerve costs more than a slow word.'));
    actions.appendChild(btn('again', () => sagaRun('ep'), 'primary saga-go'));
    box.appendChild(actions);
    return box;
  }
  if (ui && ui.stage === 'patrolled') {
    scene('null', 'Patrol done', 'NULL’s report');
    box.appendChild(el('p', 'st-say', '"Warm again," NULL writes. "' + Math.round(ui.res.r.wpm) + ' words a minute, ' + Math.round(ui.res.r.acc) + '% clean. I will keep them."'));
    box.appendChild(rewardRow(ui.res));
    if (cacheReady()) actions.appendChild(btn('open today’s cache', sagaCacheReveal, 'primary saga-go'));
    box.appendChild(actions);
    return box;
  }
  // the choice: right after the transmission, or later if you left before choosing
  const cep = ui && (ui.stage === 'choice' || ui.stage === 'after') ? ui.ep : pend;
  if (cep && (pend || (ui && ui.stage === 'after'))) {
    scene(cep.who, cep.title, 'episode ' + cep.n + ' · decrypted');
    if (ui && ui.res && ui.ep === cep) {
      const r = ui.res.r;
      box.appendChild(el('div', 'st-result', (cep.boss ? 'You got away at ' + Math.round(r.wpm) + ' wpm.' : Math.round(r.wpm) + ' wpm, ' + Math.round(r.acc) + '% integrity' + (ui.res.clean ? ': a clean transmission.' : '.'))
        + (ui.res.recalled ? ' Recall: ' + ui.res.recalled.got + ' of ' + ui.res.recalled.n + ' right on the first try.' : '') + (ui.res.last ? ' ' + ui.res.last : '')));
      box.appendChild(rewardRow(ui.res));
    }
    if (ui && ui.stage === 'after') {
      box.appendChild(el('p', 'st-chose', ui.chose));
      box.appendChild(el('p', 'st-say', ui.said));
      box.appendChild(el('div', 'st-next', 'Next time: ' + cep.next));
      if (cacheReady()) actions.appendChild(btn('open today’s cache', sagaCacheReveal, 'primary saga-go'));
      else {
        const n2 = sagaNext();
        if (n2.kind === 'ep' && n2.ready) actions.appendChild(btn('next episode', sagaPlay, 'primary saga-go'));
        else actions.appendChild(btn('back home', () => showView('home'), 'saga-go'));
      }
      box.appendChild(actions);
      return box;
    }
    box.appendChild(el('p', 'st-q', sagaText(cep.choice.q)));
    if (cep.n === 1 && !s.name) {
      const f = el('div', 'st-name');
      const inp = el('input');
      inp.placeholder = 'your callsign';
      inp.maxLength = 16;
      inp.id = 'saga-name';
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
      inp.onchange = () => { s.name = inp.value.trim().replace(/[^\w .-]/g, '').slice(0, 16); saveHero(); };
      f.appendChild(inp);
      f.appendChild(el('span', 'muted', 'optional; the crew will use it'));
      box.appendChild(f);
    }
    const opts = el('div', 'st-opts');
    cep.choice.opts.forEach((o, i) => {
      const b = el('button', 'saga-opt');
      b.dataset.i = i;
      b.appendChild(el('kbd', '', String(i + 1)));
      b.appendChild(el('span', '', o.t));
      if (o.ally) { const ch = sagaChar(o.ally); const tag = el('small', '', ch.name); tag.style.color = ch.color; b.appendChild(tag); }
      b.onclick = () => { const inp = $('#saga-name'); if (inp && inp.value.trim()) { s.name = inp.value.trim().replace(/[^\w .-]/g, '').slice(0, 16); } sagaChoose(cep, i); };
      opts.appendChild(b);
    });
    box.appendChild(opts);
    return box;
  }
  // nothing running: what is next
  if (nx.kind === 'patrol') {
    scene('null', nx.done ? 'The city sleeps' : 'NULL’s patrol', 'season one complete');
    box.appendChild(el('p', 'st-say', nx.done ? 'Patrol done for today. The next one comes in ' + untilMidnight() + '.' : sagaText('"operator" NULL writes. "{fading}" Then: "and here are the words your hands still hesitate on."')));
    if (!nx.done) actions.appendChild(btn('start the patrol', () => sagaRun('patrol'), 'primary saga-go'));
    else if (cacheReady()) actions.appendChild(btn('open today’s cache', sagaCacheReveal, 'primary saga-go'));
    box.appendChild(actions);
    return box;
  }
  if (nx.kind === 'wait') {
    const prev = SAGA.eps[s.ep - 1];
    scene(nx.ep.who, 'Episode ' + nx.ep.n + ' decrypts in ' + untilMidnight(), actName(nx.ep.act));
    if (prev) box.appendChild(el('div', 'st-next', 'Last time: ' + prev.next));
    box.appendChild(el('p', 'muted', 'One episode a night. Come back tomorrow, charge the signal, and find out. Until then: everything you practise now still counts for your skills, your cards and the city.'));
    if (cacheReady()) actions.appendChild(btn('open today’s cache', sagaCacheReveal, 'primary saga-go'));
    box.appendChild(actions);
    return box;
  }
  const ep = nx.ep;
  scene(ep.who, ep.title, actName(ep.act) + ' · episode ' + ep.n);
  if (s.ep > 0) box.appendChild(el('div', 'st-next', 'Last time: ' + SAGA.eps[s.ep - 1].next));
  if (nx.ready) {
    box.appendChild(el('p', 'st-say', nx.free ? 'The first episode is on the house.' : 'Signal at 100%. The transmission is ready.'));
    const b = btn(nx.started ? 'continue episode ' + ep.n : ep.boss ? 'face the finale' : 'play episode ' + ep.n, sagaPlay, 'primary saga-go');
    b.insertAdjacentHTML('beforeend', ' <kbd>enter</kbd>');
    actions.appendChild(b);
  } else {
    box.appendChild(el('p', 'st-say', 'The signal is at ' + nx.charge.total + '%. It charges from what you practise today:'));
    const ul = el('div', 'st-charge');
    for (const [label, v, how] of [['daily session', 100, 'the whole thing'], ['typing test', 25, 'at 95% or better, 10 below'], ['deck round', 30, 'nvim, linux or C'], ['lab card', 30, ''], ['assignment', 60, ''], ['city job', 20, ''], ['arcade game', 15, '']]) {
      const got = nx.charge.parts.find(p => p[0].startsWith(label.split(' ')[0]));
      const row = el('div', got ? 'got' : '');
      row.appendChild(el('b', '', '+' + v));
      row.appendChild(el('span', '', label + (how ? ' (' + how + ')' : '')));
      if (got) row.appendChild(el('i', '', '+' + got[1] + ' today'));
      ul.appendChild(row);
    }
    box.appendChild(ul);
    if (!SESSION && !sessionDoneToday()) actions.appendChild(btn('today’s session', startSession, 'primary saga-go'));
    else actions.appendChild(btn('practise', () => goType(), 'primary saga-go'));
    actions.appendChild(btn('the lab', () => showView('lab')));
  }
  if (cacheReady()) actions.appendChild(btn('open today’s cache', sagaCacheReveal));
  box.appendChild(actions);
  return box;
}
function typeLines(host, lines, skip) {
  let li = 0, ci = 0, p = null;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) { lines.forEach(l => host.appendChild(el('p', '', l))); if (skip) skip.remove(); return; }
  sagaTimer = setInterval(() => {
    if (!host.isConnected) { clearInterval(sagaTimer); return; }
    if (li >= lines.length) { clearInterval(sagaTimer); if (skip) skip.remove(); return; }
    if (!p) { p = el('p', 'typing'); host.appendChild(p); }
    ci += 2;
    p.textContent = lines[li].slice(0, ci);
    if (ci >= lines[li].length) { p.classList.remove('typing'); p = null; li++; ci = 0; }
  }, 18);
}
function rewardRow(res) {
  const row = el('div', 'st-rewards');
  const chip = (t, cls) => row.appendChild(el('span', 'rw ' + (cls || ''), t));
  if (res.xp) chip('+' + res.xp + ' xp');
  if (res.gold) chip('+' + res.gold + ' gold', 'gold');
  if (res.lore != null) chip('lore log found: ' + SAGA.lore[res.lore][0], 'lore');
  else if (res.clean === false) chip('no lore log: it takes ' + SAGA_CLEAN + '%', 'dim');
  if (res.plate) chip('colour plate ' + SAGA.plates[res.plate].name + ' unlocked', 'plate');
  return row;
}
// the cache opens with a little drama
function sagaCacheReveal() {
  const out = openCache();
  if (!out) return;
  const host = $('#celebrate');
  host.innerHTML = '';
  const box = el('div', 'cele-box cache-box tier-' + out.tier);
  box.appendChild(el('div', 'cache-crate'));
  box.appendChild(el('div', 'kind', TIER_NAME[out.tier] + ' cache'));
  const list = el('div', 'cache-list');
  const item = (t, cls) => list.appendChild(el('div', 'ci ' + (cls || ''), t));
  if (out.gold) item('+' + out.gold + ' gold', 'gold');
  for (const k in out.mats) item('+' + out.mats[k] + ' ' + k);
  if (out.xp) item('+' + out.xp + ' xp');
  if (out.lore != null) item('lore log: ' + SAGA.lore[out.lore][0], 'lore');
  if (out.plate) item('colour plate ' + SAGA.plates[out.plate].name + ': ' + SAGA.plates[out.plate].note, 'plate');
  if (out.gen) item('a backup generator', 'gen');
  box.appendChild(list);
  box.appendChild(el('p', 'muted', 'One cache a day. Every 7th day of a streak it is at least rare.'));
  const ok = el('button', 'btn primary', 'nice');
  ok.onclick = () => { closeCelebrate(); if (view === 'saga') renderSaga(); else if (view === 'home') renderHome(); };
  box.appendChild(ok);
  host.appendChild(box);
  host.hidden = false;
  celebrateT = performance.now();
  sfx(out.tier === 'common' ? 'coin' : out.tier === 'rare' ? 'win' : 'level');
  if (view === 'saga') renderSaga();
}

/* ------------------------------------------------------------------ side panels */
function sagaEpisodes() {
  const s = sagaState(), sec = el('section', 'saga-eps');
  sec.appendChild(el('h2', '', 'Episodes'));
  for (let act = 1; act <= 4; act++) {
    sec.appendChild(el('div', 'act-name', actName(act)));
    const row = el('div', 'ep-row');
    for (const ep of SAGA.eps.filter(e => e.act === act)) {
      const log = s.log[ep.n], cur = ep.n === s.ep + 1;
      const t = el('div', 'ep-tile' + (log ? ' done' : '') + (cur ? ' cur' : '') + (ep.boss ? ' boss' : '') + (log && log.clean ? ' clean' : ''));
      t.appendChild(el('b', '', String(ep.n)));
      t.appendChild(el('span', '', log || cur ? ep.title : '???'));
      if (log) t.appendChild(el('small', '', ep.boss ? 'got away' : Math.round(log.acc) + '%'));
      else if (ep.boss) t.appendChild(el('small', '', 'finale'));
      t.title = log ? ep.title + ': ' + Math.round(log.wpm) + ' wpm, ' + Math.round(log.acc) + '%' + (log.clean ? ', clean' : '') : cur ? 'next up' : 'not decrypted yet';
      row.appendChild(t);
    }
    sec.appendChild(row);
  }
  return sec;
}
function sagaAllies() {
  const s = sagaState(), sec = el('section', 'saga-allies');
  sec.appendChild(el('h2', '', 'The crew'));
  sec.appendChild(el('p', 'sub', 'Your choices earn trust. Whoever trusts you most has the last word before the patch.'));
  const met = new Set(['mara']);
  SAGA.eps.slice(0, s.ep + 1).forEach(e => met.add(e.who));
  const grid = el('div', 'allies');
  for (const who of ['mara', 'sed', 'rook', 'vix', 'brace', 'kern', 'iris', 'null']) {
    const ch = sagaChar(who), known = met.has(who), d = el('div', 'ally' + (known ? '' : ' unknown'));
    d.style.setProperty('--who', ch.color);
    d.innerHTML = known ? sagaPortrait(who, 'portrait mini') : '<span class="q">?</span>';
    d.appendChild(el('b', '', known ? ch.name : '???'));
    const pips = el('span', 'pips');
    for (let i = 0; i < 5; i++) pips.appendChild(el('i', i < Math.min(5, s.ally[who] || 0) ? 'on' : ''));
    if (known) d.appendChild(pips);
    grid.appendChild(d);
  }
  sec.appendChild(grid);
  return sec;
}
function sagaPlates() {
  const sec = el('section', 'saga-plates');
  sec.appendChild(el('h2', '', 'Colour plates'));
  sec.appendChild(el('p', 'sub', 'Palettes from Sanzo Wada’s A Dictionary of Color Combinations (1933). Act finales and lucky caches recover them. Click one to wear it.'));
  const grid = el('div', 'themes');
  for (const t of THEMES.filter(x => x[5])) {
    const [id, name, , bg, accent] = t, got = hasPlate(id);
    const b = el('button', 'theme-btn' + (document.body.dataset.theme === id ? ' on' : '') + (got ? '' : ' locked'));
    b.appendChild(swatch(bg, accent));
    b.appendChild(el('span', '', got ? name : '???'));
    b.title = got ? name + ': ' + SAGA.plates[id].note : 'not found yet';
    b.onclick = () => { if (!got) { toast('this plate is still out there: finish an act or get lucky with a cache'); return; } useUnlock({ kind: 'theme', id }); renderSaga(); };
    grid.appendChild(b);
  }
  sec.appendChild(grid);
  return sec;
}
function sagaRules() {
  const sec = el('section', 'saga-rules');
  sec.appendChild(el('h2', '', 'How the night shift works'));
  const ul = el('ul');
  for (const t of ['One episode a night (two on your first). The next one decrypts at midnight.',
    'The signal charges only from real practice today. At 100% the episode opens.',
    'You type the transmission. ' + SAGA_CLEAN + '%+ finds a lore log: a true story from computing or learning.',
    'Every act ends in a getaway at your own speed. Win it for a colour plate.',
    'Once a day, a cache: gold, materials, sometimes a log, a plate or a generator.',
    'A backup generator saves your streak on a missed day. One per 7 days in a row, at most ' + GEN_MAX + '.',
    '“Fading” are your due cards. Review them and NULL leaves them alone.']) ul.appendChild(el('li', '', t));
  sec.appendChild(ul);
  return sec;
}
function sagaCodex() {
  const s = sagaState(), sec = el('section', 'saga-codex');
  sec.id = 'saga-codex';
  sec.appendChild(el('h2', '', 'Codex'));
  sec.appendChild(el('p', 'sub', s.lore.length + ' of ' + SAGA.lore.length + ' logs recovered. Clean transmissions and caches find them, in order.'));
  const grid = el('div', 'codex');
  SAGA.lore.forEach(([title, text], i) => {
    const got = s.lore.includes(i), d = el('div', 'log' + (got ? '' : ' missing'));
    d.appendChild(el('small', '', 'log ' + pad(i + 1)));
    d.appendChild(el('b', '', got ? title : 'missing'));
    d.appendChild(el('p', '', got ? text : 'Not recovered yet.'));
    grid.appendChild(d);
  });
  sec.appendChild(grid);
  return sec;
}
