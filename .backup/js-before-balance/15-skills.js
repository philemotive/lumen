// typeahead: skills (one at a time, levels 1 to 50, rules and trials), the base and the ranked panel
'use strict';

/* ------------------------------------------------------------------ skills */
// you train one skill at a time: only the active skill gains xp, and only from results that meet
// its rules. the rules get stricter with every level (cleaner, faster, longer), so a level is not
// something you grind but something you earn. when the xp bar is full the skill waits for its trial:
// one test set a little ahead of where you are. pass it and you are a level up.
const SKILLS = [
  { id: 'speed', name: 'Speed', color: '#5cf0d3', icon: 'M13 2L4 14h6l-1 8 9-12h-6z',
    what: 'Prose typing: time, words, read ahead, training, n-grams, chases, getaways and sudden death.',
    drills: [['60 second test', 'time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }], ['bursts', 'train', { kind: 'bursts', count: 50, strict: false }], ['pacer +10%', 'time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: '+10%' }]],
    titles: ['quick hands', 'speedster', 'blur', 'lightning', 'faster than thought'] },
  { id: 'accuracy', name: 'Accuracy', color: '#7ab8ff', icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z',
    what: 'The same tests and code, but only clean ones count, and the bar for clean goes up with every level.',
    drills: [['my mistakes, strict', 'train', { kind: 'mistakes', count: 50, strict: true }], ['50 words', 'words', { count: 50, wordset: '200', punct: false, numbers: false, pace: 'off' }], ['weak keys, strict', 'train', { kind: 'weak keys', count: 50, strict: true }]],
    titles: ['steady', 'sharpshooter', 'surgeon', 'flawless', 'the unerring'] },
  { id: 'symbols', name: 'Symbols', color: '#ff7ad9', icon: 'M9 4L7 20M17 4l-2 16M4 9h16M3 15h16',
    what: 'Tests with punctuation (from level 12 also numbers) and code. Shift, brackets and digits, until they stop being special.',
    drills: [['punctuation', 'words', { count: 50, wordset: '1k', punct: true, numbers: false, pace: 'off' }], ['punctuation and numbers', 'words', { count: 50, wordset: '1k', punct: true, numbers: true, pace: 'off' }], ['a code snippet', 'code', { lang: 'mixed', snippets: 1 }]],
    titles: ['shift worker', 'bracket bender', 'glyph runner', 'symbolist', 'keeper of the top row'] },
  { id: 'code', name: 'Code', color: '#ffb347', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    what: 'The programming mode, in any language.',
    drills: [['python', 'code', { lang: 'python', snippets: 1 }], ['javascript', 'code', { lang: 'javascript', snippets: 1 }], ['two mixed snippets', 'code', { lang: 'mixed', snippets: 2 }]],
    titles: ['scripter', 'engineer', 'hacker', 'architect', 'compiler in human form'] },
  { id: 'c', name: 'C', color: '#ff8a5c', icon: 'M17 7.5a6.5 6.5 0 1 0 0 9',
    what: 'The C deck, and C snippets in the programming mode.',
    drills: [['the C path', 'c', { set: 'path', count: 10, show: false }], ['review C', 'c', { set: 'review', count: 20, show: false }], ['a C snippet', 'code', { lang: 'c', snippets: 1 }]],
    titles: ['compiles', 'pointer wrangler', 'systems programmer', 'kernel hacker', 'K&R'] },
  { id: 'shell', name: 'Shell', color: '#5ddc7a', icon: 'M4 7l5 5-5 5M11 17h9',
    what: 'The linux deck, and missions in the arcade.',
    drills: [['the linux path', 'linux', { set: 'path', count: 20, show: false }], ['review linux', 'linux', { set: 'review', count: 20, show: false }], ['missions', 'arcade:missions']],
    titles: ['operator', 'admin', 'sysop', 'root', 'the one who reads man pages'] },
  { id: 'vim', name: 'Vim', color: '#c58bff', icon: 'M4 5h5l3 9 3-9h5L14 19h-4z',
    what: 'The nvim deck, the vim grammar, and cursor chase in the arcade.',
    drills: [['the nvim path', 'nvim', { set: 'path', count: 20, show: false }], ['vim grammar', 'nvim', { set: 'grammar', count: 10, show: false }], ['cursor chase', 'arcade:chase']],
    titles: ['modal', 'text surgeon', 'vim adept', 'vim wizard', 'one with the buffer'] },
];
const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const SK_MAX = 50;
// level 1 takes about five minutes of practice that counts; every level after needs a bit more
const skNeed = L => Math.round(400 + 60 * (L - 1) + 3 * (L - 1) * (L - 1));
// the value of a stepped table at level L: [[from level, value], ...]
function band(L, list) { let v = list[0][1]; for (const [l, x] of list) if (L >= l) v = x; return v; }
function runDrill(d) { if (typeof d[1] === 'string' && d[1].startsWith('arcade:')) startArcade(d[1].slice(7)); else startDrill(d[1], d[2]); }

function skState() {
  const h = DB.hero;
  if (!h) return { active: 'speed', s: Object.fromEntries(SKILLS.map(s => [s.id, { lvl: 1, xp: 0, par: 0 }])) };
  if (!h.sk || typeof h.sk !== 'object') h.sk = { active: 'speed', s: {} };
  if (!h.sk.s || typeof h.sk.s !== 'object') h.sk.s = {};
  for (const s of SKILLS) {
    const x = h.sk.s[s.id];
    if (!x || typeof x !== 'object' || typeof x.lvl !== 'number') h.sk.s[s.id] = { lvl: 1, xp: 0, par: 0 };
  }
  if (!SKILL[h.sk.active]) h.sk.active = 'speed';
  return h.sk;
}
const skOf = id => skState().s[id];
const activeSkill = () => skState().active;
const skillLevels = () => Object.fromEntries(SKILLS.map(s => [s.id, skOf(s.id).lvl]));
const totalLevel = () => SKILLS.reduce((t, s) => t + skOf(s.id).lvl, 0);
const skReady = id => skOf(id).lvl < SK_MAX && skOf(id).xp >= skNeed(skOf(id).lvl);
function skTitle(id) { const L = skOf(id).lvl, t = SKILL[id].titles; return L >= 10 ? t[Math.min(t.length, Math.floor(L / 10)) - 1] : ''; }
function setActive(id) {
  const st = skState();
  st.active = id;
  if (!skOf(id).par) skOf(id).par = skParNow(id);
  saveHero();
}
// par: the speed a level is measured against. it is frozen when a level starts and only goes up
function skParNow(id) {
  const code = id === 'code' || id === 'c';
  const v = code ? codeRating() || typingRating() * 0.6 : typingRating();
  return Math.max(code ? 20 : 30, Math.round(v || 0));
}
const skPar = id => skOf(id).par || skParNow(id);

/* --- what counts: the rules of each level --- */
const TYPING_MODES = ['time', 'words', 'ahead', 'train', 'ngram', 'death', 'chase', 'defense'];
const isShown = r => /shown/.test(r.sub || '');
const firstRate = r => (r.chars ? r.chars[0] / Math.max(1, r.chars[1]) : 0);
const isCSnip = r => r.mode === 'code' && /^c( |$)/.test(r.sub || '');
const hasPunct = r => /punct/.test(r.sub || ''), hasNum = r => /num/.test(r.sub || '');
const ACC = {
  speed: [[1, 88], [5, 90], [10, 92], [15, 94], [20, 95], [30, 96], [40, 97]],
  accuracy: [[1, 94], [4, 95], [8, 96], [12, 97], [18, 98], [26, 98.5], [34, 99], [42, 99.5]],
  symbols: [[1, 90], [5, 92], [10, 94], [20, 96], [30, 97], [40, 98]],
  code: [[1, 88], [5, 90], [10, 93], [15, 95], [25, 96], [35, 97], [45, 98]],
};
const DECK_RATE = [[1, 50], [4, 60], [8, 70], [14, 80], [22, 85], [32, 90], [42, 95]];
const DECK_MODE = { c: 'c', shell: 'linux', vim: 'nvim' };
// can this result train this skill at all?
function skFeeds(id, r) {
  if (isBonus(r) || r.mode === 'session') return false;
  if (id === 'speed') return TYPING_MODES.includes(r.mode);
  if (id === 'accuracy') return TYPING_MODES.includes(r.mode) || r.mode === 'code';
  if (id === 'symbols') return r.mode === 'code' || (TYPING_MODES.includes(r.mode) && (hasPunct(r) || hasNum(r)));
  if (id === 'code') return r.mode === 'code';
  if (id === 'c') return r.mode === 'c' || isCSnip(r);
  return r.mode === DECK_MODE[id];
}
const fmtD = d => (d ? (d > 0 ? ' + ' : ' − ') + Math.abs(d) : '');
function skRules(id, L) {
  const par = skPar(id), R = [];
  const add = (text, ok, have, when) => R.push({ text, have, ok: r => (when && !when(r)) || ok(r) });
  const prose = r => r.mode !== 'code';
  if (id === 'speed') {
    const sec = band(L, [[1, 10], [8, 30], [20, 45], [30, 60]]);
    add('tests of ' + sec + ' seconds or longer', r => r.duration >= sec, r => Math.round(r.duration) + ' s');
    const a = band(L, ACC.speed);
    add(a + '% accuracy or better', r => r.acc >= a, r => r1(r.acc) + '%');
    const d = band(L, [[1, null], [4, -10], [10, -6], [15, -3], [20, 0], [30, 2], [40, 4]]);
    if (d != null) { const w = Math.max(10, par + d); add(w + ' wpm or faster (par ' + par + fmtD(d) + ')', r => r.wpm >= w, r => Math.round(r.wpm) + ' wpm'); }
  } else if (id === 'accuracy') {
    const a = band(L, ACC.accuracy);
    add(a + '% accuracy or better', r => r.acc >= a, r => r1(r.acc) + '%');
    const n = band(L, [[1, 15], [10, 30], [20, 50], [30, 80]]);
    add(n + ' correct words or more', r => r.chars[0] / 5 >= n, r => Math.round(r.chars[0] / 5) + ' words');
    const d = band(L, [[1, null], [10, 15], [20, 10], [30, 6]]);
    if (d != null) { const w = Math.max(10, par - d); add('prose at ' + w + ' wpm or faster, so crawling does not count', r => r.wpm >= w, r => Math.round(r.wpm) + ' wpm', prose); }
  } else if (id === 'symbols') {
    if (L >= 12) add('prose tests with punctuation and numbers on', r => hasPunct(r) && hasNum(r), () => 'numbers were off', prose);
    else add('prose tests with punctuation on', r => hasPunct(r), () => 'punctuation was off', prose);
    const a = band(L, ACC.symbols);
    add(a + '% accuracy or better', r => r.acc >= a, r => r1(r.acc) + '%');
    const f = band(L, [[1, 0], [8, 0.7], [20, 0.8], [30, 0.9]]);
    if (f) { const w = Math.round(par * f); add('prose at ' + w + ' wpm or faster (' + Math.round(f * 100) + '% of par ' + par + ')', r => r.wpm >= w, r => Math.round(r.wpm) + ' wpm', prose); }
  } else if (id === 'code') {
    const a = band(L, ACC.code);
    add(a + '% accuracy or better', r => r.acc >= a, r => r1(r.acc) + '%');
    const d = band(L, [[1, null], [6, -8], [12, -4], [20, 0], [30, 2]]);
    if (d != null) { const w = Math.max(10, par + d); add(w + ' wpm or faster (code par ' + par + fmtD(d) + ')', r => r.wpm >= w, r => Math.round(r.wpm) + ' wpm'); }
    if (L >= 15) add('two snippets or more per test', r => /×/.test(r.sub || ''), () => 'one snippet');
  } else {
    const deck = r => r.unit === 'cpm' && !r.per;
    add('answers hidden (show answer off)', r => !isShown(r), () => 'answers were shown', deck);
    const fr = band(L, DECK_RATE);
    add(fr + '% right on the first try', r => firstRate(r) * 100 >= fr, r => Math.round(firstRate(r) * 100) + '%', deck);
    const n = band(L, [[1, 1], [6, 8], [15, 12], [25, 18], [35, 24]]);
    if (n > 1) add('rounds of ' + n + ' cards or more', r => r.chars[1] >= n, r => r.chars[1] + ' cards', deck);
    const cpm = band(L, [[1, 0], [18, 3], [28, 4], [38, 5]]);
    if (cpm) add(cpm + ' cards a minute or more', r => r.wpm >= cpm, r => r1(r.wpm) + ' a minute', deck);
    if (id === 'vim') {
      const k = band(L, [[1, 0], [10, 6], [20, 4.5], [30, 3.5]]);
      if (k) add('cursor chase: ' + k + ' keys per target or fewer', r => (r.kpt || 99) <= k, r => (r.kpt || '-') + ' keys per target', r => !!r.per);
    }
    if (id === 'shell') {
      const m = band(L, [[1, 0], [10, 4], [20, 6], [30, 8]]);
      if (m) add('missions: ' + m + ' or more per run', r => r.chars[0] >= m, r => r.chars[0] + ' missions', r => !!r.per);
    }
    if (id === 'c') { const a = band(L, ACC.code); add('C snippets at ' + a + '% accuracy or better', r => r.acc >= a, r => r1(r.acc) + '%', r => r.mode === 'code'); }
  }
  return R;
}
// what changes at the next level: rules that are new or stricter
function skChanges(id, L) {
  const now = new Set(skRules(id, L).map(q => q.text));
  return skRules(id, L + 1).map(q => q.text).filter(t => !now.has(t));
}

/* --- how much a result is worth --- */
function skXpRaw(id, r) {
  if (r.unit === 'cpm') {
    if (r.per) return r.mode === 'nvim' ? r.chars[0] * 5 : r.chars[0] * 14;
    return r.chars[0] * 14 + Math.max(0, r.chars[1] - r.chars[0]) * 4;
  }
  return Math.round(((r.chars ? r.chars[0] : 0) / 5) * (r.mode === 'code' ? 1.8 : 1.3));
}
function skMult(id, r) {
  let m = 1;
  const why = [];
  const flawless = r.unit === 'cpm' ? !r.per && firstRate(r) >= 1 && r.chars[1] >= 5 : r.acc >= 99.5 && r.chars[0] >= 100;
  if (flawless) { m *= 1.25; why.push('flawless +25%'); }
  const b = bldBoost(id);
  if (b.pct) { m *= 1 + b.pct / 100; why.push(b.name + ' +' + b.pct + '%'); }
  return { m, why };
}
// called by award(): the active skill takes what this result is worth, if it meets the rules
let skReadyNote = null;
function skillAward(r) {
  if (!DB.hero || isBonus(r)) return r;
  const id = activeSkill(), x = skOf(id), need = skNeed(x.lvl);
  if (!x.par) x.par = skParNow(id);
  const ev = { id, lvl: x.lvl, xp: 0 };
  if (!skFeeds(id, r)) ev.off = 1;
  else if (x.lvl >= SK_MAX) ev.max = 1;
  else {
    const fails = skRules(id, x.lvl).filter(q => !q.ok(r));
    if (fails.length) ev.fails = fails.map(q => [q.text, q.have(r)]);
    else if (x.xp >= need) ev.full = 1;
    else {
      const { m, why } = skMult(id, r);
      const raw = Math.round(skXpRaw(id, r) * m);
      ev.xp = Math.min(need - x.xp, raw);
      if (raw > ev.xp) ev.cut = raw - ev.xp;
      if (why.length) ev.why = why;
      x.xp += ev.xp;
      if (x.xp >= need) { ev.ready = 1; skReadyNote = id; }
    }
  }
  r.sk = ev;
  r.mat = gainMaterials(id, ev.xp);
  saveHero();
  return r;
}
// xp from outside the rules (lab cards): real work counts, up to a full bar
function skGrant(id, xp) {
  const x = skOf(id), need = skNeed(x.lvl);
  if (x.lvl >= SK_MAX || x.xp >= need) return 0;
  const got = Math.min(need - x.xp, Math.round(xp));
  x.xp += got;
  if (x.xp >= need) skReadyNote = id;
  saveHero();
  return got;
}

/* --- the trial at the end of every level --- */
// returns { text, mode, o | arcade, check(r) -> [[ok, wanted, had], ...] }
function trialFor(id, L) {
  const par = skPar(id), mile = (L + 1) % 5 === 0, t = { id, L, mile };
  const acc = (r, a) => [r.acc >= a, a + '% accuracy', r1(r.acc) + '%'];
  const wpm = (r, w) => [r.wpm >= w, w + ' wpm', Math.round(r.wpm) + ' wpm'];
  if (id === 'speed') {
    if (L < 3) return Object.assign(t, { text: 'One 30 second test at 90% accuracy or better.', mode: 'time', o: { seconds: 30, wordset: '200', punct: false, numbers: false, pace: 'off' }, check: r => [acc(r, 90)] });
    const sec = mile ? 120 : L >= 8 ? 60 : 30, w = Math.max(15, par + band(L, [[3, -2], [8, 0], [15, 1], [25, 2], [35, 3]])), a = Math.min(98, band(L, ACC.speed) + 1);
    return Object.assign(t, { text: sec + ' seconds' + (mile ? ' with the 1000 most common words' : '') + ' at ' + w + ' wpm or faster and ' + a + '% accuracy.',
      mode: 'time', o: { seconds: sec, wordset: mile ? '1k' : '200', punct: false, numbers: false, pace: 'off' }, check: r => [wpm(r, w), acc(r, a)] });
  }
  if (id === 'accuracy') {
    if (L < 3) return Object.assign(t, { text: '25 words at 95% accuracy or better.', mode: 'words', o: { count: 25, wordset: '200', punct: false, numbers: false, pace: 'off' }, check: r => [acc(r, 95)] });
    const n = band(L, [[3, 25], [8, 50], [20, 100]]), a = mile && L >= 29 ? 100 : Math.min(100, band(L, ACC.accuracy) + (mile ? 1 : 0.5)), punct = mile && L < 29, w = L >= 10 ? Math.max(15, par - 12) : 0;
    return Object.assign(t, { text: n + ' words' + (punct ? ' with punctuation' : '') + ' at ' + a + '% accuracy' + (w ? ' and ' + w + ' wpm or faster' : '') + '.',
      mode: 'words', o: { count: n, wordset: L >= 15 ? '1k' : '200', punct, numbers: false, pace: 'off' }, check: r => [acc(r, a)].concat(w ? [wpm(r, w)] : []) });
  }
  if (id === 'symbols') {
    const a = Math.min(99, band(L, ACC.symbols) + 1);
    if (mile && L >= 9) return Object.assign(t, { text: 'Two code snippets in mixed languages at ' + a + '% accuracy.', mode: 'code', o: { lang: 'mixed', snippets: 2 }, check: r => [acc(r, a)] });
    const n = band(L, [[1, 25], [10, 50], [25, 100]]), numbers = L >= 5, w = L >= 8 ? Math.round(par * 0.7) : 0;
    return Object.assign(t, { text: n + ' words with punctuation' + (numbers ? ' and numbers' : '') + ' at ' + a + '% accuracy' + (w ? ' and ' + w + ' wpm or faster' : '') + '.',
      mode: 'words', o: { count: n, wordset: '1k', punct: true, numbers, pace: 'off' }, check: r => [acc(r, a)].concat(w ? [wpm(r, w)] : []) });
  }
  if (id === 'code') {
    const langs = ['python', 'javascript', 'c', 'typescript', 'go', 'rust'], lang = mile ? 'mixed' : langs[L % langs.length];
    const n = band(L, [[1, 1], [10, 2], [25, 3]]), a = Math.min(99, band(L, ACC.code) + 1), d = band(L, [[1, null], [5, -4], [12, 0], [25, 2]]), w = d == null ? 0 : Math.max(10, par + d);
    return Object.assign(t, { text: (n > 1 ? n + ' ' + lang + ' snippets' : 'One ' + lang + ' snippet') + ' at ' + a + '% accuracy' + (w ? ' and ' + w + ' wpm or faster' : '') + '.',
      mode: 'code', o: { lang, snippets: n }, check: r => [acc(r, a)].concat(w ? [wpm(r, w)] : []) });
  }
  // the decks
  const mode = DECK_MODE[id], deck = DECKS[mode], seen = deck.cards.filter(c => srsOf(c)).length, name = { c: 'C', linux: 'linux', nvim: 'nvim' }[mode];
  const hidden = r => [!isShown(r), 'answers hidden', 'answers shown'];
  const rate = (r, fr) => [firstRate(r) * 100 >= fr, fr + '% right first try', Math.round(firstRate(r) * 100) + '%'];
  if (L < 3) return Object.assign(t, { text: 'One round of 10 ' + name + ' cards on the learning path, answers hidden.', mode, o: { set: 'path', count: 10, show: false }, check: r => [hidden(r)] });
  const fr = Math.min(100, band(L, DECK_RATE) + 5);
  if (mile && L >= 9) {
    if (id === 'vim') return Object.assign(t, { text: '10 vim grammar combinations, ' + fr + '% right on the first try.', mode, o: { set: 'grammar', count: 10, show: false }, check: r => [hidden(r), rate(r, fr)] });
    if (id === 'shell') { const m = 3 + Math.floor(L / 5); return Object.assign(t, { text: m + ' missions or more in one run.', mode, arcade: 'missions', check: r => [[r.chars[0] >= m, m + ' missions', r.chars[0] + ' missions']] }); }
    const a = Math.min(99, band(L, ACC.code) + 1);
    return Object.assign(t, { text: 'Two C snippets at ' + a + '% accuracy.', mode: 'code', o: { lang: 'c', snippets: 2 }, check: r => [acc(r, a)] });
  }
  const n = band(L, [[1, 10], [12, 20], [25, 30]]), set = seen >= n ? 'review' : 'path';
  return Object.assign(t, { text: n + ' ' + name + ' cards (' + (set === 'review' ? 'what you know' : 'the learning path') + '), ' + fr + '% right on the first try.',
    mode, o: { set, count: n, show: false }, check: r => [hidden(r), rate(r, fr)] });
}
let TRIAL = null;
function showTrialBrief(id) {
  const x = skOf(id), s = SKILL[id];
  if (!skReady(id)) { toast('the trial opens when the xp bar is full'); return; }
  const t = trialFor(id, x.lvl), box = $('#brief');
  briefGo = () => startTrial(id);
  box.innerHTML = '';
  const card = el('div', 'brief-box trial-box');
  card.style.setProperty('--dc', s.color);
  const top = el('div', 'brief-top');
  top.appendChild(skillIcon(id, 'sk-ic big'));
  const who = el('div');
  who.appendChild(el('b', '', 'Trial: ' + s.name + ' ' + (x.lvl + 1)));
  who.appendChild(el('small', '', t.mile ? 'a milestone trial, a little harder than the others' : 'one run, as often as you need'));
  top.appendChild(who);
  card.appendChild(top);
  card.appendChild(el('p', 'talk', 'The bar is full. Show that level ' + x.lvl + ' is behind you: one run, set just ahead of where you are. Fail and nothing is lost; try again whenever you like.'));
  const goal = el('div', 'brief-goal');
  goal.appendChild(el('span', 'k', 'the trial'));
  goal.appendChild(el('span', '', t.text));
  card.appendChild(goal);
  const acts = el('div', 'acts');
  const go = el('button', 'btn primary', 'start the trial');
  go.id = 'brief-go';
  go.onclick = () => startTrial(id);
  const no = el('button', 'btn quiet', 'not now');
  no.onclick = closeBrief;
  acts.appendChild(go);
  acts.appendChild(no);
  acts.appendChild(el('span', 'muted', 'enter starts, escape closes'));
  card.appendChild(acts);
  box.appendChild(card);
  box.hidden = false;
}
function startTrial(id) {
  closeBrief();
  if (!skReady(id)) return;
  const t = trialFor(id, skOf(id).lvl);
  if (SESSION) endSession(false);
  MISSION = null;
  leaveArcade();
  TRIAL = { t, backup: JSON.stringify(cfg) };
  if (t.arcade) { cfg.mode = ARCADE[t.arcade][0]; cfg[cfg.mode].set = 'game'; } else { cfg.mode = t.mode; Object.assign(cfg[t.mode], t.o); }
  renderConfig();
  goType();
}
function endTrial() {
  if (!TRIAL) return;
  try { cfg = JSON.parse(TRIAL.backup); } catch (e) { /* keep */ }
  TRIAL = null;
  renderConfig();
  renderMissionBar();
}
// called from showResult: was it the trial, and did it pass?
function trialResult(r) {
  if (!TRIAL || r.mode !== TRIAL.t.mode || (TRIAL.t.arcade && !r.per)) return null;
  const t = TRIAL.t, checks = t.check(r), pass = checks.every(c => c[0]);
  if (pass) { skLevelUp(t.id); endTrial(); }
  return { t, checks, pass };
}
function skLevelUp(id) {
  const x = skOf(id), from = x.lvl;
  x.lvl = Math.min(SK_MAX, x.lvl + 1);
  x.xp = 0;
  x.par = Math.max(x.par || 0, skParNow(id));
  x.at = Date.now();
  saveHero();
  bonus('trial', id + ' ' + x.lvl, 30 + 6 * x.lvl);
  heroPending.push({ kind: 'skill', id, lvl: x.lvl, from });
}

/* --- icons and the skills page --- */
function skillIcon(id, cls) {
  const s = S('svg', { viewBox: '0 0 24 24', class: cls || 'sk-ic', 'aria-hidden': 'true' });
  s.style.color = SKILL[id].color;
  s.appendChild(S('path', { d: SKILL[id].icon }));
  return s;
}
// what a skill opens along the way: titles, buildings, districts
function skMiles(id) {
  const out = [];
  SKILL[id].titles.forEach((t, i) => out.push([10 * (i + 1), 'title: ' + t]));
  for (const b of BUILDINGS) if (b.skill && b.skill.includes(id)) b.req.forEach((l, i) => out.push([l, i ? b.name + ' level ' + (i + 1) : 'the ' + b.name.toLowerCase() + ' can be built']));
  for (const d of DISTRICTS) if (d.skill && d.skill[0] === id) out.push([d.skill[1], d.name + ' opens (with ' + d.need + ' stars)']);
  return out.sort((a, b) => a[0] - b[0]);
}
function xpTrack(id) {
  const x = skOf(id), need = skNeed(x.lvl), tr = el('div', 'track'), f = el('div', 'fill');
  f.style.width = (x.lvl >= SK_MAX ? 100 : Math.max(1, (x.xp / need) * 100)) + '%';
  tr.appendChild(f);
  return tr;
}
let skillSel = null;
function renderSkills() {
  const body = $('#skills-body'), act = activeSkill();
  const sel = SKILL[skillSel] ? skillSel : act;
  body.innerHTML = '';
  const head = el('div', 'skills-head');
  const l = el('div');
  l.appendChild(el('div', 'home-date', 'Skills'));
  l.appendChild(el('h1', '', 'One skill at a time.'));
  l.appendChild(el('p', '', 'Only the skill you train gains xp, and only from results that meet its rules. The rules get stricter every level: cleaner, faster, longer. When the bar is full, a trial set just ahead of you decides the level. The first levels take minutes; the last ones take real work.'));
  head.appendChild(l);
  const tot = el('div', 'vfd skills-total');
  tot.appendChild(el('span', 'lbl', 'total level'));
  const n = el('span');
  segInto(n, String(totalLevel()), '');
  tot.appendChild(n);
  tot.appendChild(el('span', 'of', 'of ' + SKILLS.length * SK_MAX + '. ' + SKILL[act].name + ' is in training.'));
  head.appendChild(tot);
  body.appendChild(head);

  const grid = el('div', 'skill-grid');
  for (const s of SKILLS) {
    const x = skOf(s.id), ready = skReady(s.id);
    const t = el('button', 'skill' + (sel === s.id ? ' sel' : '') + (act === s.id ? ' on-focus' : '') + (x.lvl >= SK_MAX ? ' max' : '') + (ready ? ' ready' : ''));
    t.dataset.skill = s.id;
    t.style.setProperty('--sk', s.color);
    t.appendChild(skillIcon(s.id));
    const nm = el('div', 'nm');
    nm.appendChild(el('b', '', s.name));
    nm.appendChild(el('small', '', x.lvl >= SK_MAX ? 'mastered' : ready ? 'trial ready' : x.xp + ' / ' + skNeed(x.lvl) + ' xp'));
    t.appendChild(nm);
    t.appendChild(el('span', 'lv', String(x.lvl)));
    t.appendChild(xpTrack(s.id));
    if (act === s.id) t.appendChild(el('span', 'fx', 'training'));
    t.onclick = () => { skillSel = s.id; renderSkills(); };
    grid.appendChild(t);
  }
  body.appendChild(grid);
  body.appendChild(skillPanel(sel));
  body.appendChild(el('h2', 'ranked-h', 'Ranked'));
  body.appendChild(rankedPanel());
}
function skillPanel(id) {
  const s = SKILL[id], x = skOf(id), act = activeSkill() === id, ready = skReady(id), need = skNeed(x.lvl);
  const d = el('div', 'skill-detail sk-active');
  d.style.setProperty('--sk', s.color);
  const top = el('div', 'sd-top');
  top.appendChild(skillIcon(id, 'sk-ic big'));
  const tt = el('div');
  const h = el('h2', '', s.name + ' ' + x.lvl);
  if (skTitle(id)) h.appendChild(el('small', '', skTitle(id)));
  tt.appendChild(h);
  tt.appendChild(el('p', '', s.what));
  top.appendChild(tt);
  if (!act) {
    const b = el('button', 'btn primary', 'train ' + s.name.toLowerCase() + ' instead');
    b.id = 'activate-btn';
    b.onclick = () => { setActive(id); renderSkills(); renderLevel(); };
    top.appendChild(b);
  } else top.appendChild(el('span', 'sk-badge', 'in training'));
  d.appendChild(top);

  const bar = el('div', 'sk-bar');
  const bl = el('div', 'sk-bar-l');
  bl.appendChild(el('b', '', x.lvl >= SK_MAX ? 'Mastered.' : ready ? 'The bar is full.' : x.xp + ' / ' + need + ' xp'));
  bl.appendChild(document.createTextNode(x.lvl >= SK_MAX ? ' Level 50 is the top.' : ready ? ' Take the trial to reach level ' + (x.lvl + 1) + '. New xp waits until then.' : ' to the trial for level ' + (x.lvl + 1) + '.'));
  bar.appendChild(bl);
  if (ready) {
    const tb = el('button', 'btn primary', 'take the trial');
    tb.id = 'trial-btn';
    tb.onclick = () => showTrialBrief(id);
    bar.appendChild(tb);
  }
  d.appendChild(bar);
  d.appendChild(xpTrack(id));

  const cols = el('div', 'sk-cols');
  const c1 = el('div', 'sk-col');
  c1.appendChild(el('h3', '', 'What counts at level ' + x.lvl));
  const ul = el('ul', 'sk-rules');
  for (const q of skRules(id, x.lvl)) ul.appendChild(el('li', '', q.text));
  if (!ul.children.length) ul.appendChild(el('li', '', 'anything: level 1 just wants you to show up'));
  c1.appendChild(ul);
  const b = bldBoost(id);
  c1.appendChild(el('p', 'muted', (DECK_MODE[id] ? '14 xp per card right on the first try, 4 otherwise.' : id === 'code' ? '1.8 xp per correct word.' : '1.3 xp per correct word.') + ' Flawless runs +25%.' + (b.pct ? ' ' + b.name + ' +' + b.pct + '%.' : '')));
  cols.appendChild(c1);
  const c2 = el('div', 'sk-col');
  if (x.lvl < SK_MAX) {
    const t = trialFor(id, x.lvl);
    c2.appendChild(el('h3', '', 'The trial for level ' + (x.lvl + 1)));
    c2.appendChild(el('p', 'sk-trial' + (t.mile ? ' mile' : ''), t.text));
    const ch = skChanges(id, x.lvl);
    c2.appendChild(el('h3', '', 'New at level ' + (x.lvl + 1)));
    const ul2 = el('ul', 'sk-rules next');
    for (const c of ch) ul2.appendChild(el('li', '', c));
    if (!ch.length) ul2.appendChild(el('li', 'same', 'the same rules, a longer bar'));
    c2.appendChild(ul2);
  }
  cols.appendChild(c2);
  d.appendChild(cols);

  const go = el('div', 'acts');
  go.appendChild(el('span', 'muted', 'train:'));
  for (const dr of s.drills) { const bt = el('button', 'btn small', dr[0]); bt.onclick = () => runDrill(dr); go.appendChild(bt); }
  d.appendChild(go);

  const ms = el('div', 'miles');
  for (const [lvl, text] of skMiles(id)) {
    const m = el('div', 'mile' + (x.lvl >= lvl ? ' got' : ''));
    m.appendChild(el('span', 'ml', String(lvl)));
    m.appendChild(el('span', '', text));
    ms.appendChild(m);
  }
  d.appendChild(ms);
  return d;
}
// what the coach would train: from the top findings
function suggestSkill() {
  const map = { accuracy: 'accuracy', safe: 'speed', plateau: 'speed', consistency: 'speed', pairs: 'speed', keys: 'accuracy', words: 'speed', vocab: 'speed', punct: 'symbols',
    mixups: 'accuracy', misspelled: 'accuracy', grammar: 'vim', code: 'code' };
  for (const f of insights().list) {
    if (f.sev !== 'fix' && f.sev !== 'grow') continue;
    const m = map[f.id] || (/^nvim-/.test(f.id) ? 'vim' : /^linux-/.test(f.id) ? 'shell' : /^c-/.test(f.id) ? 'c' : null);
    if (m) return m;
  }
  return 'accuracy';
}
// the corner banner: the bar just filled up
let skillPopT = 0;
function skillPop(id) {
  let host = $('#skill-pop');
  if (!host) { host = el('div'); host.id = 'skill-pop'; document.body.appendChild(host); }
  host.innerHTML = '';
  const s = SKILL[id], w = el('div', 'skill-cele');
  w.style.setProperty('--sk', s.color);
  w.appendChild(skillIcon(id, 'sk-ic big'));
  w.appendChild(el('div', 'kind', 'xp bar full'));
  w.appendChild(el('h3', '', s.name + ': trial ready'));
  w.appendChild(el('p', '', 'Pass it for level ' + (skOf(id).lvl + 1) + '. Click here.'));
  host.appendChild(w);
  host.onclick = () => { host.classList.remove('on'); showTrialBrief(id); };
  host.classList.add('on');
  sfx('level');
  clearTimeout(skillPopT);
  skillPopT = setTimeout(() => host.classList.remove('on'), 6500);
}
function skillCele(box, e) {
  const s = SKILL[e.id], w = el('div', 'skill-cele');
  w.style.setProperty('--sk', s.color);
  w.appendChild(skillIcon(e.id, 'sk-ic big'));
  w.appendChild(el('div', 'kind', 'trial passed'));
  w.appendChild(el('h3', '', s.name + ' ' + e.lvl));
  const got = skMiles(e.id).filter(([l]) => l > e.from && l <= e.lvl).map(m => m[1]);
  if (got.length) w.appendChild(el('p', 'owned', 'Unlocked: ' + got.join(', ') + '.'));
  const ch = skChanges(e.id, e.from);
  if (ch.length && e.lvl < SK_MAX) w.appendChild(el('p', '', 'From now on: ' + ch.join('; ') + '.'));
  else w.appendChild(el('p', '', e.lvl >= SK_MAX ? 'Fifty. There is nothing left to prove here.' : skNeed(e.lvl) + ' xp to the next trial.'));
  box.appendChild(w);
}
// the chip in the top bar: the skill in training
function skillChip() {
  const id = activeSkill(), x = skOf(id), s = SKILL[id], chip = $('#skill-chip');
  chip.innerHTML = '';
  chip.style.setProperty('--sk', s.color);
  chip.classList.toggle('ready', skReady(id));
  chip.appendChild(skillIcon(id, 'sk-ic tiny'));
  chip.appendChild(el('b', '', s.name + ' ' + x.lvl));
  const b = el('span', 'mini-xp'), f = el('i');
  f.style.width = (x.lvl >= SK_MAX ? 100 : (x.xp / skNeed(x.lvl)) * 100) + '%';
  b.appendChild(f);
  chip.appendChild(b);
  chip.title = s.name + ' level ' + x.lvl + (skReady(id) ? ': trial ready' : ': ' + x.xp + ' of ' + skNeed(x.lvl) + ' xp') + '. Click for skills.';
}

/* ------------------------------------------------------------------ base: build it block by block */
// the skill you train drops materials: one piece for every 10 xp. buildings cost materials (the hall
// also gold) and need skill levels; each level makes its skills train 5% faster.
const MATS = [
  { id: 'wood', name: 'wood', from: ['speed'], color: '#c08a52' },
  { id: 'stone', name: 'stone', from: ['accuracy'], color: '#9aa4b2' },
  { id: 'glass', name: 'glass', from: ['symbols'], color: '#8fe9ff' },
  { id: 'iron', name: 'iron', from: ['code', 'c'], color: '#d8dee6' },
  { id: 'crystal', name: 'crystal', from: ['vim', 'shell', 'c'], color: '#c58bff' },
];
const MAT_PER = 10;   // xp per piece
function giveMat(id, n) {
  const h = DB.hero;
  if (!h || !n) return;
  h.mat[id] = (h.mat[id] || 0) + n;
}
function gainMaterials(skill, xp) {
  const got = {};
  if (!DB.hero || !xp) return got;
  const ms = MATS.filter(m => m.from.includes(skill));
  for (const m of ms) {
    const n = Math.floor(xp / MAT_PER / ms.length + Math.random());
    if (n > 0) { got[m.id] = n; giveMat(m.id, n); }
  }
  return got;
}
const matOf = id => (id === 'gold' ? (DB.hero ? DB.hero.gold : 0) : ((DB.hero && DB.hero.mat) || {})[id] || 0);
const SKILL_REQ = [2, 5, 10, 18, 28];
const BUILDINGS = [
  { id: 'library', name: 'Library', skill: ['shell', 'vim'], req: SKILL_REQ, cost: { crystal: 30, wood: 20 }, color: '#c58bff',
    text: 'Shelves of man pages. +5% vim, shell and C xp per level.' },
  { id: 'track', name: 'Track', skill: ['speed'], req: SKILL_REQ, cost: { wood: 40, stone: 10 }, color: '#5cf0d3',
    text: 'A ring to run laps on. +5% speed xp per level.' },
  { id: 'dojo', name: 'Dojo', skill: ['accuracy'], req: SKILL_REQ, cost: { stone: 40, wood: 10 }, color: '#7ab8ff',
    text: 'Quiet, clean, exact. +5% accuracy xp per level.' },
  { id: 'press', name: 'Press', skill: ['symbols'], req: SKILL_REQ, cost: { glass: 30, stone: 15 }, color: '#ff7ad9',
    text: 'Movable type, every glyph in its drawer. +5% symbols xp per level.' },
  { id: 'foundry', name: 'Foundry', skill: ['code', 'c'], req: SKILL_REQ, cost: { iron: 40, stone: 20 }, color: '#ffb347',
    text: 'Where code is cast. +5% code and C xp per level.' },
  { id: 'hall', name: 'Hall', skill: null, req: [12, 25, 45, 70, 100], cost: { wood: 30, stone: 30, gold: 40 }, color: '#ffd34d',
    text: 'Where the city comes to you. +10% gold and materials from city jobs per level. Needs total level, not one skill.' },
];
const BLD = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
function baseOf() {
  const h = hero();
  h.base = h.base && typeof h.base === 'object' ? h.base : {};
  h.mat = h.mat && typeof h.mat === 'object' ? h.mat : {};
  return h.base;
}
const bldLevel = id => (DB.hero && DB.hero.base ? DB.hero.base[id] || 0 : 0);
function bldBoost(skill) {
  let best = null;
  for (const b of BUILDINGS) if (b.skill && b.skill.includes(skill) && bldLevel(b.id) && (!best || bldLevel(b.id) > bldLevel(best.id))) best = b;
  return best ? { name: best.name, pct: 5 * bldLevel(best.id) } : { pct: 0 };
}
const hallMult = () => 1 + 0.1 * bldLevel('hall');
const bldCost = (b, lvl) => Object.fromEntries(Object.entries(b.cost).map(([k, v]) => [k, Math.round(v * Math.pow(2.2, lvl - 1))]));
function bldSkillLevel(b) {
  if (!b.skill) return totalLevel();
  return Math.max(...b.skill.map(s => skOf(s).lvl));
}
// can the next level be built? returns the reason it cannot, or ''
function bldBlock(b) {
  const next = bldLevel(b.id) + 1;
  if (next > 5) return 'finished';
  const need = b.req[next - 1], have = bldSkillLevel(b);
  if (have < need) return (b.skill ? b.skill.map(s => SKILL[s].name).join(' or ') + ' ' + need : 'total level ' + need) + ' needed (you have ' + have + ')';
  const cost = bldCost(b, next);
  const miss = Object.entries(cost).filter(([k, v]) => matOf(k) < v).map(([k, v]) => (v - matOf(k)) + ' ' + k);
  return miss.length ? 'missing ' + miss.join(', ') : '';
}
function build(id) {
  const b = BLD[id];
  if (bldBlock(b)) return false;
  const h = hero(), next = bldLevel(id) + 1;
  for (const [k, v] of Object.entries(bldCost(b, next))) { if (k === 'gold') h.gold -= v; else h.mat[k] -= v; }
  baseOf()[id] = next;
  saveHero();
  sfx('level');
  toast(b.name + (next === 1 ? ' built' : ' upgraded to level ' + next));
  return true;
}

/* --- voxels: isometric cubes in svg, shared with the city map --- */
const VOX = 26;
let VB = null;   // the bounds of everything drawn, for the viewBox
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
const isoPts = pts => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
// cubes: [x, y, z, colour, class]. cubes hidden on all three visible sides are skipped
function voxels(list, ox, oy, size) {
  size = size || VOX;
  const has = new Set(list.map(c => c[0] + ',' + c[1] + ',' + c[2]));
  list = list.filter(([x, y, z]) => !(has.has((x + 1) + ',' + y + ',' + z) && has.has(x + ',' + (y + 1) + ',' + z) && has.has(x + ',' + y + ',' + (z + 1))));
  // painter's order: back to front, bottom to top
  list.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]);
  const cw = size * 0.866, ch = size * 0.5;
  let out = '';
  for (const [x, y, z, col, cls] of list) {
    const sx = ox + (x - y) * cw, sy = oy + (x + y) * ch - z * size;
    const top = [[sx, sy - ch], [sx + cw, sy], [sx, sy + ch], [sx - cw, sy]];
    const left = [[sx - cw, sy], [sx, sy + ch], [sx, sy + ch + size], [sx - cw, sy + size]];
    const right = [[sx, sy + ch], [sx + cw, sy], [sx + cw, sy + size], [sx, sy + ch + size]];
    if (VB) for (const p of top.concat(left, right)) { VB[0] = Math.min(VB[0], p[0]); VB[1] = Math.min(VB[1], p[1]); VB[2] = Math.max(VB[2], p[0]); VB[3] = Math.max(VB[3], p[1]); }
    out += '<g' + (cls ? ' class="' + cls + '"' : '') + '><polygon points="' + isoPts(left) + '" fill="' + shade(col, 0.62) + '"/><polygon points="' + isoPts(right) + '" fill="' + shade(col, 0.8) + '"/><polygon points="' + isoPts(top) + '" fill="' + col + '"/></g>';
  }
  return out;
}
// what each building looks like at each level: a list of cubes on a 4 x 4 plot
function shapeOf(id, L) {
  const b = BLD[id], c = b.color, out = [];
  const add = (x, y, z, col, cls) => out.push([x, y, z, col || c, cls]);
  const wall = '#3b4452', roof = shade(c, 0.9), glow = c;
  const box = (x0, y0, w, d, h, col) => { for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + d; y++) for (let z = 1; z <= h; z++) add(x, y, z, col); };
  if (id === 'track') {
    for (let i = 0; i < 4; i++) for (const [x, y] of [[i, 0], [i, 3], [0, i], [3, i]]) add(x, y, 1, i % 2 ? '#2a3140' : '#384152');
    for (let z = 2; z <= 1 + L; z++) add(3, 3, z, glow, z === 1 + L ? 'vox-glow' : '');
    return out;
  }
  const h = Math.min(5, 1 + L);
  box(0, 0, 3, 3, h - 1, wall);
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) add(x, y, h, roof);
  if (id === 'library') for (let z = h + 1; z <= h + Math.ceil(L / 2); z++) add(1, 1, z, glow, 'vox-glow');
  if (id === 'foundry') { for (let z = 1; z <= L; z++) add(3, 1, z, '#555d6b'); add(3, 1, L + 1, glow, 'vox-glow'); }
  if (id === 'press') { for (let i = 0; i < L; i++) add(i % 4, 3, 1 + Math.floor(i / 4), ['#ff7ad9', '#8fe9ff', '#ffd34d', '#7ab8ff', '#5ddc7a'][i]); }
  if (id === 'dojo' && L >= 2) for (let x = 0; x < 3; x++) add(x, 3, 1, '#7ab8ff');
  if (id === 'hall') { for (let z = h + 1; z <= h + L; z++) add(2, 0, z, '#8a7a4a'); add(2, 0, h + L + 1, glow, 'vox-glow'); }
  return out;
}
let baseSel = 'library';
const PLOT_AT = { library: [0, 0], track: [5, 0], dojo: [10, 0], press: [0, 5], foundry: [5, 5], hall: [10, 5] };
function matChip(k, v, short) {
  const m = MATS.find(x => x.id === k), x = el('span', 'mat' + (k === 'gold' ? ' gold' : '') + (short ? ' short' : ''));
  if (m) { x.style.setProperty('--mc', m.color); x.appendChild(el('i')); }
  x.appendChild(el('b', '', String(v)));
  x.appendChild(document.createTextNode(' ' + k));
  if (m) x.title = m.name + ' comes from ' + m.from.map(s => SKILL[s].name).join(', ') + ' xp (one piece for every ' + MAT_PER + ' xp) and from city jobs';
  return x;
}
function renderBase() {
  const body = $('#base-body');
  body.innerHTML = '';
  if (!BLD[baseSel]) baseSel = 'library';
  baseOf();
  const head = el('div', 'skills-head');
  const l = el('div');
  l.appendChild(el('div', 'home-date', 'Base'));
  l.appendChild(el('h1', '', 'Build it block by block.'));
  l.appendChild(el('p', '', 'The skill you train drops materials: speed gives wood, accuracy stone, symbols glass, code iron, the decks crystal. City jobs drop them too. Buildings make skills train faster; each level needs a higher skill.'));
  head.appendChild(l);
  const built = BUILDINGS.reduce((s, b) => s + bldLevel(b.id), 0);
  const tot = el('div', 'vfd skills-total');
  tot.appendChild(el('span', 'lbl', 'base level'));
  const n = el('span');
  segInto(n, String(built), '');
  tot.appendChild(n);
  tot.appendChild(el('span', 'of', 'of ' + BUILDINGS.length * 5 + ' building levels'));
  head.appendChild(tot);
  body.appendChild(head);

  const mats = el('div', 'mats');
  for (const m of MATS) mats.appendChild(matChip(m.id, matOf(m.id)));
  mats.appendChild(matChip('gold', hero().gold));
  body.appendChild(mats);

  const wrap = el('div', 'base-wrap');
  VB = [1e9, 1e9, -1e9, -1e9];
  let svg = '';
  const ground = [];
  for (let x = -1; x < 15; x++) for (let y = -1; y < 10; y++) ground.push([x, y, 0, (x + y) % 2 ? '#24402c' : '#284832']);
  for (const [x, y, t] of [[4, 4, 2], [9, 4, 3], [14, 2, 2], [14, 7, 3], [-1, 6, 2], [7, -1, 2], [4, 9, 2]]) {
    ground.push([x, y, 1, '#5a3d24']);
    for (let z = 2; z < 2 + t; z++) ground.push([x, y, z, z % 2 ? '#2f7a45' : '#3a8f52']);
  }
  svg += voxels(ground, 0, 0);
  let labels = '';
  for (const b of BUILDINGS) {
    const [px, py] = PLOT_AT[b.id], L = bldLevel(b.id), sel = baseSel === b.id;
    const cubes = L ? shapeOf(b.id, L) : [];
    // an empty plot: four posts, gold when you could build here right now
    if (!L) for (const [x, y] of [[0, 0], [3, 0], [0, 3], [3, 3]]) cubes.push([x, y, 1, bldBlock(b) ? '#3a4350' : '#e9bd4c', bldBlock(b) ? '' : 'vox-glow']);
    const cw = VOX * 0.866, ch = VOX * 0.5, cx = (px - py) * cw, cy = (px + py + 3) * ch;
    svg += '<g class="plot' + (sel ? ' sel' : '') + (L ? ' built' : '') + '" data-b="' + b.id + '" tabindex="0">';
    svg += '<polygon class="pad" points="' + isoPts([[cx, cy - 4 * ch], [cx + 4 * cw, cy], [cx, cy + 4 * ch], [cx - 4 * cw, cy]]) + '"/>';
    svg += voxels(cubes.map(q => [q[0] + px, q[1] + py, q[2], q[3], q[4]]), 0, 0);
    labels += '<text x="' + cx.toFixed(0) + '" y="' + (cy + 4 * ch + 22).toFixed(0) + '" class="plot-name' + (sel ? ' sel' : '') + '">' + b.name + (L ? ' ' + L : '') + '</text>';
    svg += '</g>';
  }
  svg += labels;
  const pad = 24, vb = [VB[0] - pad, VB[1] - pad - 20, VB[2] - VB[0] + 2 * pad, VB[3] - VB[1] + 2 * pad + 30].map(v => v.toFixed(0));
  VB = null;
  wrap.innerHTML = '<svg viewBox="' + vb.join(' ') + '" class="base-map" role="img" aria-label="your base">' + svg + '</svg>';
  wrap.querySelectorAll('.plot').forEach(p => {
    const go = () => { baseSel = p.dataset.b; renderBase(); };
    p.addEventListener('click', go);
    p.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
  const side = el('div', 'base-side');
  const b = BLD[baseSel], L = bldLevel(b.id), why = bldBlock(b);
  side.style.setProperty('--sk', b.color);
  side.appendChild(el('h2', '', b.name + (L ? ', level ' + L : '')));
  side.appendChild(el('p', '', b.text));
  if (L < 5) {
    const next = L + 1, cost = bldCost(b, next);
    const req = el('div', 'req');
    req.appendChild(el('div', '', 'Level ' + next + ' needs ' + (b.skill ? b.skill.map(s => SKILL[s].name).join(' or ') : 'total level') + ' ' + b.req[next - 1] + ' and:'));
    const cl = el('div', 'mats small');
    for (const [k, v] of Object.entries(cost)) cl.appendChild(matChip(k, matOf(k) + ' / ' + v, matOf(k) < v));
    req.appendChild(cl);
    side.appendChild(req);
    const btn = el('button', 'btn' + (why ? '' : ' primary'), L ? 'upgrade to level ' + next : 'build');
    btn.id = 'build-btn';
    btn.disabled = !!why;
    btn.onclick = () => { if (build(b.id)) renderBase(); };
    side.appendChild(btn);
    if (why) side.appendChild(el('p', 'muted', sent(why) + '.'));
  } else side.appendChild(el('p', 'muted', 'Finished. Nothing left to build here.'));
  wrap.appendChild(side);
  body.appendChild(wrap);
}

/* ------------------------------------------------------------------ coach: code speed */
DEEP.code = {
  diag: 'Code is a different skill from prose. Symbols sit off the home row, the shift key comes every few characters, and brackets come in pairs. Prose speed carries over only partly: most people type code at 60 to 70% of their prose speed.',
  plan: ['One C snippet a day at a speed that stays above 97%.', 'Learn the symbol rows on their own: the C deck types real lines, one at a time.', 'Twice a week, two snippets in a language you use at work.'],
  measure: 'Your code rank on the skills page, from the last 10 code tests.',
};
function codeFinding(add, drill) {
  const R = DB.results.filter(r => r.mode === 'code');
  const now = codeRating();
  if (R.length < 3) {
    add({ id: 'code', area: 'code', sev: 'grow', pri: 40, head: 'Your code speed is not measured yet.',
      what: 'Fewer than three code tests so far.', why: 'Your goal is 100 wpm in code. Code needs its own practice: symbols, brackets and shift.',
      how: 'Three C snippets this week, at 97% or better.', act: drill('type C', 'code', { lang: 'c', snippets: 1 }) });
  } else if (now < 100) {
    const prose = typingRating();
    add({ id: 'code', area: 'code', sev: now < prose * 0.7 ? 'fix' : 'grow', pri: now < prose * 0.7 ? 66 : 44,
      head: 'Code at ' + r1(now) + ' wpm, ' + r1(100 - now) + ' short of 100.',
      what: 'Your last ' + Math.min(10, R.length) + ' code tests average ' + r1(now) + ' wpm' + (prose ? ', ' + Math.round((now / prose) * 100) + '% of your prose speed.' : '.'),
      why: 'Code speed is what you will use every day at work. The gap to prose is mostly symbols and shift, and that gap closes fast with practice.',
      how: 'One C snippet a day, clean. Then the C deck for the symbols you hesitate on.', act: drill('type C', 'code', { lang: 'c', snippets: 1 }) });
  }
}

/* ------------------------------------------------------------------ result: what the skill made of it */
function skillChips(r, host) {
  const e = r.sk;
  if (e && SKILL[e.id]) {
    const s = SKILL[e.id];
    const c = el('span', 'sxp' + (e.xp ? '' : ' none'));
    c.style.setProperty('--sk', s.color);
    c.appendChild(skillIcon(s.id, 'sk-ic tiny'));
    if (e.xp) {
      c.appendChild(document.createTextNode('+' + e.xp + ' ' + s.name.toLowerCase() + ' xp' + (e.why ? ' (' + e.why.join(', ') + ')' : '')));
      c.title = s.name + ' ' + e.lvl + ': ' + skOf(e.id).xp + ' of ' + skNeed(e.lvl) + ' xp';
    } else if (e.fails) {
      c.appendChild(document.createTextNode('no ' + s.name.toLowerCase() + ' xp: ' + e.fails.map(f => f[0] + ' (you: ' + f[1] + ')').join(', ')));
    } else if (e.full) c.appendChild(document.createTextNode(s.name + ' bar is full: take the trial'));
    else if (e.off) c.appendChild(document.createTextNode('this does not train ' + s.name.toLowerCase() + ', your skill in training'));
    host.appendChild(c);
    if (e.ready || (e.full && skReady(e.id))) {
      const b = el('button', 'btn small primary', 'take the ' + s.name.toLowerCase() + ' trial');
      b.onclick = () => showTrialBrief(e.id);
      host.appendChild(b);
    }
  }
  const m = r.mat || {};
  const got = MATS.filter(x => m[x.id]).map(x => '+' + m[x.id] + ' ' + x.name);
  if (got.length) host.appendChild(el('span', 'sxp mats-got', got.join(', ')));
}
// the trial outcome under the result
function trialEl(box, t) {
  const s = SKILL[t.t.id], w = el('div', 'trial-res' + (t.pass ? ' pass' : ''));
  w.style.setProperty('--sk', s.color);
  w.appendChild(el('b', '', t.pass ? 'Trial passed: ' + s.name + ' ' + (t.t.L + 1) : 'Trial not passed yet'));
  const ul = el('ul');
  for (const [ok, want, had] of t.checks) ul.appendChild(el('li', ok ? 'ok' : 'no', (ok ? '✓ ' : '✗ ') + want + ': you had ' + had));
  w.appendChild(ul);
  if (!t.pass) w.appendChild(el('p', 'muted', 'Tab tries again. Nothing is lost, the bar stays full.'));
  box.appendChild(w);
}

/* ------------------------------------------------------------------ ranked: the two ladders */
function rankedPanel() {
  const box = el('div', 'ranked');
  for (const k of ['typing', 'code']) {
    const r = rankOf(k), card = el('div', 'ranked-card');
    card.style.setProperty('--tier', r.color);
    const em = el('div', 'em');
    em.innerHTML = rankEmblem(r, 'emblem big');
    card.appendChild(em);
    const t = el('div', 'tx');
    t.appendChild(el('span', 'k', k === 'typing' ? 'prose ladder, goal 120 wpm' : 'code ladder, goal 100 wpm'));
    t.appendChild(el('b', '', r.name));
    t.appendChild(el('small', '', (r.val ? r1(r.val) + ' wpm over your last 10 ' + (k === 'code' ? 'code tests' : 'tests') : 'no tests yet') + (r.next ? '. ' + r.next + ' at ' + r.nextAt + ' wpm.' : '.')));
    const tr = el('div', 'track'), f = el('div', 'fill');
    f.style.width = Math.max(2, r.pct * 100) + '%';
    tr.appendChild(f);
    t.appendChild(tr);
    card.appendChild(t);
    box.appendChild(card);
  }
  return box;
}
