// Lumen: xp, levels, ranked ladders, unlocks, quests and the celebrations
'use strict';

/* ------------------------------------------------------------------ xp, levels, streak */
function xpOf(r) {
  if (typeof r.xp === 'number') return r.xp;
  const c = r.chars || [0, 0];
  if (r.mode === 'session') return 150;
  if (r.unit) return c[0] * 5 + Math.max(0, c[1] - c[0]) * 2;
  const mult = r.acc >= 98 ? 1.5 : r.acc >= 95 ? 1.2 : r.acc >= 90 ? 1 : 0.5;
  return Math.round((c[0] / 5) * mult) + (r.game ? 25 * (r.score || 0) : 0);
}
const totalXp = () => DB.results.reduce((s, r) => s + xpOf(r), 0);
const TITLES = [[1, 'hunt & peck'], [3, 'home row'], [6, 'touch typist'], [10, 'steady hands'], [15, 'keyboard warrior'],
  [20, 'speed demon'], [26, 'vim wizard'], [33, 'terminal monk'], [40, 'ghost in the shell'], [50, 'one with the keys']];
function levelInfo(xp) {
  let lvl = 1, need = 140;
  while (xp >= need) { xp -= need; lvl++; need = 80 + 60 * lvl * lvl; }
  let title = TITLES[0][1];
  for (const [min, name] of TITLES) if (lvl >= min) title = name;
  return { lvl, into: xp, need, title };
}
const todayNum = () => dayNum(dayKey(Date.now()));
const isBonus = r => r.unit === 'bonus';
// days with practice, plus the days a backup generator covered
function practiceDaySet() {
  const s = new Set(DB.results.map(dn));
  sagaFrozen().forEach(d => s.add(d));
  return s;
}
function streakDays() {
  const s = practiceDaySet(), t = todayNum();
  let n = 0;
  for (let d = s.has(t) ? t : t - 1; s.has(d); d--) n++;
  return n;
}
// practising several days in a row is worth more: +3% xp per day from the second day, up to +30%.
// today counts as soon as you start, so every result of a day gets the same boost.
function xpBoostPct() {
  const s = practiceDaySet(), t = todayNum();
  let n = 1;
  for (let d = t - 1; s.has(d); d--) n++;
  return Math.min(n - 1, 10) * 3;
}
function award(r) {
  const pct = xpBoostPct();
  r.xp = Math.round(xpOf(r) * (1 + pct / 100));
  if (pct) r.boost = pct;
  skillAward(r);
  if (typeof gmTypingReward === 'function') gmTypingReward(r);
  return r;
}
function bonus(mode, sub, xp) {
  const b = { ts: Date.now(), mode, sub, unit: 'bonus', wpm: 0, raw: 0, acc: 0, duration: 0, chars: [0, 0, 0, 0], xp };
  DB.results.push(b);
  postResult(b, {});
  return b;
}

/* ------------------------------------------------------------------ ranks: what you can actually do */
// the ladders start where you start (60 wpm prose) and end beyond the goal: 120 wpm prose, 100 wpm code.
// every tier below master has four divisions, IV to I, so there is always a next step close by.
const LADDER = {
  typing: [[0, 'iron'], [65, 'bronze'], [75, 'silver'], [85, 'gold'], [95, 'platinum'], [105, 'diamond'], [115, 'master'], [120, 'grandmaster'], [130, 'challenger']],
  code: [[0, 'iron'], [45, 'bronze'], [55, 'silver'], [65, 'gold'], [75, 'platinum'], [85, 'diamond'], [95, 'master'], [100, 'grandmaster'], [110, 'challenger']],
};
const RANKS = Object.assign({}, LADDER, {
  nvim: [[0, 'newcomer'], [10, 'apprentice'], [30, 'adept'], [55, 'expert'], [80, 'master'], [95, 'wizard']],
  linux: [[0, 'newcomer'], [10, 'user'], [30, 'operator'], [55, 'admin'], [80, 'architect'], [95, 'root']],
  git: [[0, 'newcomer'], [10, 'committer'], [30, 'brancher'], [55, 'rebaser'], [80, 'maintainer'], [95, 'plumber']],
  net: [[0, 'offline'], [10, 'pinger'], [30, 'resolver'], [55, 'port scout'], [80, 'tunneler'], [95, 'packet whisperer']],
  tmux: [[0, 'newcomer'], [10, 'detacher'], [30, 'splitter'], [55, 'session keeper'], [80, 'scripter'], [95, 'multiplexer']],
  c: [[0, 'newcomer'], [10, 'compiles'], [30, 'pointer wrangler'], [55, 'systems'], [80, 'kernel'], [95, 'K&R']],
});
const RANKED = ['typing', 'code', 'nvim', 'linux', 'tmux', 'net', 'git', 'c'];
const DIVS = ['IV', 'III', 'II', 'I'];
const TIER_COLOR = { iron: '#7d838c', bronze: '#c07a43', silver: '#b8c2cc', gold: '#e9bd4c', platinum: '#4fc1b0', diamond: '#6fa8ff', master: '#b26bff', grandmaster: '#ff4f5e', challenger: '#ffd86b' };
function typingRating() {
  const core = DB.results.filter(r => (r.mode === 'time' || (r.mode === 'words' && r.sub !== 'story')) && r.acc >= 90).slice(-10);
  return core.length ? mean(core.map(r => r.wpm)) : 0;
}
function codeRating() {
  const core = DB.results.filter(r => r.mode === 'code' && r.acc >= 90).slice(-10);
  return core.length ? mean(core.map(r => r.wpm)) : 0;
}
function knownCount(name) { return DECKS[name].cards.filter(c => srsOf(c) && srsOf(c)[0] >= 3).length; }
function rankOf(skill) {
  const ladder = !!LADDER[skill], total = ladder ? 0 : DECKS[skill].cards.length;
  const val = skill === 'typing' ? typingRating() : skill === 'code' ? codeRating() : (total ? (knownCount(skill) / total) * 100 : 0);
  const tiers = RANKS[skill];
  let i = 0;
  tiers.forEach((t, n) => { if (val >= t[0]) i = n; });
  const nx = tiers[i + 1], clamp01 = v => Math.max(0, Math.min(1, v));
  const r = { skill, i, tier: tiers[i][1], name: tiers[i][1], val, total, step: i, next: nx ? nx[1] : null, nextAt: nx ? nx[0] : null,
    pct: nx ? clamp01((val - tiers[i][0]) / (nx[0] - tiers[i][0])) : 1, color: TIER_COLOR[tiers[i][1]] || null };
  // divisions: iron to diamond. iron counts only the last 10 wpm below bronze, everything slower is just iron IV
  if (ladder) {
    r.step = i * 4;
    if (nx && i < tiers.length - 3) {
      const lo = i === 0 ? nx[0] - 10 : tiers[i][0], w = (nx[0] - lo) / 4;
      const d = Math.max(0, Math.min(3, Math.floor((val - lo) / w)));
      r.div = d;
      r.step = i * 4 + d;
      r.name = tiers[i][1] + ' ' + DIVS[d];
      if (d < 3) { r.next = tiers[i][1] + ' ' + DIVS[d + 1]; r.nextAt = Math.round((lo + (d + 1) * w) * 10) / 10; }
      else { r.next = nx[1] + (i + 1 < tiers.length - 3 ? ' IV' : ''); r.nextAt = nx[0]; }
      r.pct = clamp01((val - (lo + d * w)) / w);
    }
  }
  return r;
}
// a ranked emblem: a shield in the colour of the tier, with pips for the division
function rankEmblem(r, cls) {
  const c = r.color || 'var(--accent)', tierIdx = r.i;
  let s = '<svg class="' + (cls || 'emblem') + '" viewBox="0 0 64 64" aria-hidden="true">';
  s += '<path d="M32 4l22 9v17c0 15-10 25-22 30C20 55 10 45 10 30V13z" fill="' + c + '" fill-opacity=".14" stroke="' + c + '" stroke-width="2.5"/>';
  if (tierIdx >= 2) s += '<path d="M32 4l-6 -2M32 4l6 -2" stroke="' + c + '" stroke-width="2"/>';
  if (tierIdx >= 4) s += '<path d="M10 18l-6 -4M54 18l6 -4" stroke="' + c + '" stroke-width="2.5" stroke-linecap="round"/>';
  if (tierIdx >= 6) s += '<path d="M22 6l4 -5 6 4 6 -4 4 5" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round"/>';
  s += '<path d="M32 16l9 12-9 16-9-16z" fill="' + c + '" opacity="' + (0.35 + 0.08 * tierIdx) + '"/>';
  if (r.div != null) for (let k = 0; k <= r.div; k++) s += '<circle cx="' + (32 - r.div * 3 + k * 6) + '" cy="52" r="2" fill="' + c + '"/>';
  return s + '</svg>';
}

/* ------------------------------------------------------------------ unlocks: displays and carets */
// colour plates (the sixth field) come from Sanzo Wada's A Dictionary of Color Combinations and are found in the story.
// No. 166 is the default and everyone has it; the old displays still unlock with levels.
const THEMES = [
  ['lumen', 'lumen', 0, '#031426', '#89f4ea'],
  ['aurora', 'aurora', 0, '#0b0e14', '#8b9cff'], ['mist', 'mist', 0, '#f5f7fb', '#4f5bd5'],
  ['w166', 'No. 166', 0, '#112f2c', '#f48067', 1], ['w284', 'No. 284', 0, '#062d28', '#19c9ad', 1],
  ['w314', 'No. 314', 0, '#261326', '#f37f94', 1], ['w155', 'No. 155', 0, '#0b1733', '#ff6a3a', 1],
  ['w253', 'No. 253', 0, '#2a0c22', '#f68c50', 1], ['w344', 'No. 344', 0, '#141b2e', '#fdc57e', 1],
  ['w126', 'No. 126', 0, '#fbf5e8', '#1c4286', 1],
  ['vfd', 'fluorescent', 1, '#0a1315', '#5cf0d3'], ['amber', 'amber crt', 2, '#120d07', '#ffb347'],
  ['green', 'green crt', 3, '#07110a', '#5dfc8b'], ['neon', 'neon', 4, '#100c18', '#c59bff'],
  ['plasma', 'plasma', 6, '#140a08', '#ff7a4d'], ['oled', 'oled', 8, '#000000', '#ffffff'],
  ['paper', 'paper', 10, '#f3f1ea', '#2747d9'],
];
const CARETS = [['line', 'line', 1], ['block', 'block', 3], ['under', 'underline', 5]];
const lsGet = (k, d) => { try { const v = localStorage.getItem('lumen.' + k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem('lumen.' + k, v); } catch (e) { /* ignore */ } };
function unlocksAt(lvl) {
  return THEMES.filter(t => t[2] === lvl).map(t => ({ kind: 'theme', id: t[0], name: t[1] + ' display', bg: t[3], accent: t[4] }))
    .concat(CARETS.filter(c => c[2] === lvl).map(c => ({ kind: 'caret', id: c[0], name: c[1] + ' caret' })));
}
function nextUnlock(lvl) {
  for (let l = lvl + 1; l <= 60; l++) { const u = unlocksAt(l); if (u.length) return { lvl: l, items: u }; }
  return null;
}
// check: only use what the current level has unlocked (skipped before the data is loaded)
function applyLook(check) {
  if (lsGet('look2', '') !== '1') { lsSet('look2', '1'); lsSet('theme', 'w166'); }   // the new colours, once
  if (lsGet('look3', '') !== '1') { lsSet('look3', '1'); lsSet('theme', 'aurora'); }   // the modern look, once
  if (lsGet('look4', '') !== '1') { lsSet('look4', '1'); lsSet('theme', 'lumen'); }   // the Lumen look everywhere, once
  let theme = lsGet('theme', 'lumen'), caret = lsGet('caret', 'line');
  const t = THEMES.find(x => x[0] === theme), c = CARETS.find(x => x[0] === caret);
  const lvl = check ? unlockLvl() : 99;
  if (!t || t[2] > lvl || (check && t[5] && !hasPlate(t[0]))) theme = 'lumen';
  if (!c || c[2] > lvl) caret = 'line';
  document.body.dataset.theme = theme;
  document.body.classList.toggle('look-modern', theme === 'aurora' || theme === 'mist' || theme === 'lumen');
  document.body.classList.toggle('look-lumen', theme === 'lumen');
  if (typeof lumenSkin === 'function') lumenSkin();
  document.body.dataset.caret = caret;
}
function useUnlock(u) {
  lsSet(u.kind, u.id);
  applyLook(true);
  if ($('#settings') && !$('#settings').hidden) renderSettings();
}
function swatch(bg, accent) {
  const s = el('span', 'sw-theme');
  s.style.background = bg;
  s.style.setProperty('--sw-accent', accent);
  return s;
}
function renderSettings() {
  const box = $('#settings'), lvl = unlockLvl();
  box.innerHTML = '';
  const grid = el('div', 'themes'), grid2 = el('div', 'themes');
  // testing day: one day to try the new things (session again, story unlocked)
  box.appendChild(el('h4', '', 'testing mode'));
  const td = el('div', 'seg-ctl');
  const tdb = el('button', testDay() ? 'on' : '', testDay() ? 'on: approve and lock to once a day' : 'turn testing mode on');
  tdb.onclick = () => setTestDay(!testDay());
  td.appendChild(tdb);
  box.appendChild(td);
  box.appendChild(el('h4', '', 'colour plates (Sanzo Wada)'));
  box.appendChild(grid2);
  box.appendChild(el('h4', '', 'displays'));
  for (const [id, name, need, bg, accent, plate] of THEMES) {
    if (plate) {
      const got = hasPlate(id), b = el('button', 'theme-btn' + (document.body.dataset.theme === id ? ' on' : '') + (got ? '' : ' locked'));
      b.appendChild(swatch(bg, accent));
      b.appendChild(el('span', '', got ? name : 'story'));
      b.title = got ? name + ': ' + SAGA.plates[id].note : 'found in the story: act finales and caches';
      b.onclick = () => { if (!got) { toast(name + ' is found in the story: finish an act or get lucky with a cache'); return; } useUnlock({ kind: 'theme', id }); };
      grid2.appendChild(b);
      continue;
    }
    const locked = need > lvl;
    const b = el('button', 'theme-btn' + (document.body.dataset.theme === id ? ' on' : '') + (locked ? ' locked' : ''));
    b.appendChild(swatch(bg, accent));
    b.appendChild(el('span', '', locked ? 'level ' + need : name));
    b.title = locked ? name + ' unlocks at level ' + need : name;
    b.dataset.theme = id;
    b.onclick = () => { if (locked) { toast(name + ' unlocks at level ' + need + ' (you are level ' + lvl + ')'); return; } useUnlock({ kind: 'theme', id }); };
    grid.appendChild(b);
  }
  box.appendChild(grid);
  const seg = (title, items, cur, on) => {
    box.appendChild(el('h4', '', title));
    const ctl = el('div', 'seg-ctl');
    for (const [id, name, need] of items) {
      const locked = need && need > lvl;
      const b = el('button', cur === id ? 'on' : '', locked ? name + ' (level ' + need + ')' : name);
      b.onclick = () => { if (locked) { toast(name + ' unlocks at level ' + need); return; } on(id); renderSettings(); };
      ctl.appendChild(b);
    }
    box.appendChild(ctl);
  };
  seg('caret', CARETS, document.body.dataset.caret, id => useUnlock({ kind: 'caret', id }));
  seg('numbers while typing', [['after', 'only after the test'], ['always', 'while typing too']], lsGet('live', 'after'), id => { lsSet('live', id); if (view === 'test') goType(); });
  seg('sound', [['on', 'on'], ['off', 'off']], lsGet('sound', 'on'), id => { lsSet('sound', id); if (id === 'on') sfx('coin'); Belle.refresh(); });
  seg('background music', [['chill', 'chill'], ['classic', 'classic'], ['off', 'off']], Belle.current(), id => Belle.choose(id));
  if (Belle.current() === 'chill') seg('music volume', [['quiet', 'quiet'], ['normal', 'normal'], ['loud', 'loud']], Belle.volume(), id => Belle.setVolume(id));
  seg('keyboard layout in the stats', [['qwerty', 'qwerty'], ['qwertz', 'qwertz']], lsGet('layout', 'qwerty'), id => { lsSet('layout', id); if (view === 'stats') renderStats(); });
}
function toggleSettings(force) {
  const box = $('#settings'), open = force != null ? force : box.hidden;
  box.hidden = !open;
  if (open) renderSettings();
  if (open) {
    // under its button, wherever the header puts it
    const b = $('#settings-btn').getBoundingClientRect(), sh = $('.shell').getBoundingClientRect(), w = box.offsetWidth || 330;
    box.style.right = 'auto';
    box.style.left = Math.max(8, Math.min(b.right - sh.left - w, sh.width - w - 8)) + 'px';
    box.style.top = (b.bottom - sh.top + 10) + 'px';
  }
}

/* ------------------------------------------------------------------ daily quests */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// three quests a day: one for clean typing, one for the command decks, one in the arcade.
// targets come from your results before today, so they stay the same all day.
function questsToday() {
  const today = todayNum(), rnd = seeded(today * 7919 + 13);
  const real = DB.results.filter(r => !isBonus(r));
  const hist = real.filter(r => dn(r) < today), now = real.filter(r => dn(r) === today);
  const typing = rs => rs.filter(r => !r.unit && !r.game);
  const cardsDone = mode => now.filter(r => r.mode === mode && r.unit === 'cpm' && !r.per).reduce((s, r) => s + r.chars[1], 0);
  const top = (rs, f) => Math.max(0, ...rs.map(f));
  const choose = list => list[Math.floor(rnd() * list.length)];

  const A = [
    { id: 'clean3', text: 'finish 3 typing tests at 97% accuracy or better', target: 3, xp: 60, go: ['train', { kind: 'adaptive', count: 50, strict: false }],
      cur: () => typing(now).filter(r => r.acc >= 97 && r.chars && r.chars[0] >= 100).length },
    { id: 'words400', text: 'type 400 correct words', target: 400, xp: 70, go: ['time', { seconds: 60 }],
      cur: () => Math.floor(typing(now).reduce((s, r) => s + (r.chars ? r.chars[0] : 0), 0) / 5) },
    { id: 'perfect', text: 'finish a test of 25 or more words without a single mistake', target: 1, xp: 80, go: ['words', { count: 25 }],
      cur: () => (typing(now).some(r => r.acc === 100 && r.chars && r.chars[0] >= 110) ? 1 : 0) },
    { id: 'flow20', text: 'reach a flow of 20 clean words in read ahead', target: 20, xp: 60, go: ['ahead', { level: 'auto', count: 50 }],
      cur: () => top(now.filter(r => r.mode === 'ahead'), r => r.flow || 0) },
  ];
  const t60 = hist.filter(r => r.mode === 'time' && r.duration >= 60).slice(-10).map(r => r.wpm);
  if (t60.length >= 3) {
    const avg = Math.ceil(mean(t60));
    A.push({ id: 'beat', text: 'reach ' + avg + ' wpm in a 60 second test (your average)', target: avg, xp: 70, go: ['time', { seconds: 60, pace: 'avg' }],
      cur: () => Math.floor(top(now.filter(r => r.mode === 'time' && r.duration >= 60), r => r.wpm)) });
  }
  const B = [
    { id: 'nvim15', text: 'work through 15 nvim cards', target: 15, xp: 60, go: ['nvim', { set: 'path' }], cur: () => cardsDone('nvim') },
    { id: 'linux15', text: 'work through 15 linux cards', target: 15, xp: 60, go: ['linux', { set: 'path' }], cur: () => cardsDone('linux') },
    { id: 'new5', text: 'meet 5 commands you have not seen before', target: 5, xp: 70, cur: () => now.reduce((s, r) => s + (r.newCards || 0), 0),
      go: () => startDrill(['linux', 'nvim'].find(n => DECKS[n].cards.some(c => !srsOf(c))) || 'linux', { set: 'path', show: false }) },
    { id: 'lab1', text: 'finish a card in the lab', target: 1, xp: 70, go: () => showView('lab'), cur: () => (DB.hero ? labDoneToday() : 0) },
    { id: 'asg1', text: 'hand in the assignment of the day', target: 1, xp: 90, go: () => { labState().topic = 'asg'; showView('lab'); }, cur: () => (DB.hero ? asgDoneToday() : 0) },
  ];
  if (hist.filter(r => r.mode === 'nvim').length >= 3) {
    B.push({ id: 'grammar15', text: 'get 15 vim grammar combinations right on the first try', target: 15, xp: 70, go: ['nvim', { set: 'grammar' }],
      cur: () => now.filter(r => r.mode === 'nvim' && r.sub === 'grammar').reduce((s, r) => s + r.chars[0], 0) });
  }
  const bestAsc = top(hist.filter(r => r.mode === 'ascent'), r => r.score || 0);
  const bestChase = top(hist.filter(r => r.mode === 'nvim' && r.per), r => r.chars[0]);
  const bestMis = top(hist.filter(r => r.mode === 'linux' && r.per), r => r.chars[0]);
  const C = [
    { id: 'ascent', text: 'climb ' + Math.max(20, Math.round(bestAsc * 0.7)) + ' m in ascent', target: Math.max(20, Math.round(bestAsc * 0.7)), xp: 70, arcade: 'ascent',
      cur: () => top(now.filter(r => r.mode === 'ascent'), r => r.score || 0) },
    // one run a day, so the quest is to show up for it, not to hit a score
    { id: 'death', text: 'play today\u2019s sudden death run', target: 1, xp: 50, arcade: 'death', cur: () => (deathPlayed() ? 1 : 0) },
    { id: 'chase', text: 'hit ' + Math.max(8, Math.round(bestChase * 0.8)) + ' targets in cursor chase', target: Math.max(8, Math.round(bestChase * 0.8)), xp: 50, arcade: 'chase',
      cur: () => top(now.filter(r => r.mode === 'nvim' && r.per), r => r.chars[0]) },
    { id: 'city2', text: 'earn 2 new stars in the city', target: 2, xp: 70, go: () => showView('story'),
      cur: () => now.filter(r => r.mode === 'mission').length },
    { id: 'missions', text: 'complete ' + Math.max(4, Math.round(bestMis * 0.8)) + ' missions', target: Math.max(4, Math.round(bestMis * 0.8)), xp: 50, arcade: 'missions',
      cur: () => top(now.filter(r => r.mode === 'linux' && r.per), r => r.chars[0]) },
  ];
  return [choose(A), choose(B), choose(C)].map(q => {
    const cur = Math.min(q.target, q.cur());
    return Object.assign({}, q, { cur, done: cur >= q.target, claimed: DB.results.some(r => r.mode === 'quest' && r.sub === q.id && dn(r) === today) });
  });
}
function settleQuests() {
  const qs = questsToday(), today = todayNum(), got = [];
  for (const q of qs) {
    if (q.done && !q.claimed) { bonus('quest', q.id, q.xp); q.claimed = true; got.push(q); }
  }
  if (qs.every(q => q.claimed) && !DB.results.some(r => r.mode === 'quest' && r.sub === 'all3' && dn(r) === today)) {
    bonus('quest', 'all3', 100);
    got.push({ text: 'all three quests of the day', xp: 100 });
  }
  if (got.length) toast('quest done: ' + got.map(q => q.text + '  +' + q.xp + ' xp').join('   '));
  return got;
}

/* ------------------------------------------------------------------ level-up and rank-up moments */
let progSnap = null, celebrateT = 0;
function rankMax() { try { return JSON.parse(lsGet('rankmax2', '{}')) || {}; } catch (e) { return {}; } }
function progState() {
  return { lvl: levelInfo(totalXp()).lvl, ranks: Object.fromEntries(RANKED.map(s => [s, rankOf(s).step])), open: DB.hero ? DISTRICTS.filter(districtOpen).map(d => d.id) : [] };
}
function initProgress() {
  progSnap = progState();
  const best = rankMax();
  for (const s in progSnap.ranks) best[s] = Math.max(best[s] || 0, progSnap.ranks[s]);
  lsSet('rankmax2', JSON.stringify(best));
}
// call after anything that can give xp: pays out quests, then celebrates what changed
function settleProgress() {
  settleQuests();
  sagaSettle();
  const now = progState(), ev = [], best = rankMax();
  if (progSnap && now.lvl > progSnap.lvl) ev.push({ kind: 'level', lvl: now.lvl, from: progSnap.lvl });
  for (const s in now.ranks) {
    if (now.ranks[s] > (best[s] || 0)) { ev.push({ kind: 'rank', skill: s }); best[s] = now.ranks[s]; }
  }
  lsSet('rankmax2', JSON.stringify(best));
  // new districts: from stars or from a skill level
  if (progSnap && progSnap.open) for (const id of now.open) if (!progSnap.open.includes(id)) ev.push({ kind: 'district', d: DISTRICT[id] });
  // the xp bar of the skill in training just filled: a banner that does not get in the way
  if (skReadyNote) { const id = skReadyNote; skReadyNote = null; setTimeout(() => skillPop(id), 400); }
  progSnap = now;
  renderLevel();
  ev.unshift(...heroPending.splice(0));
  if (ev.length) celebrate(ev);
  return ev;
}
function celebrate(events) {
  const host = $('#celebrate');
  host.innerHTML = '';
  const box = el('div', 'cele-box');
  const lvlEv = events.find(e => e.kind === 'level');
  if (lvlEv || events.some(e => e.kind === 'skill' || e.kind === 'district')) sfx('level');
  if (lvlEv) {
    const info = levelInfo(totalXp());
    box.appendChild(el('div', 'kind', 'level up'));
    const num = el('span');
    segInto(num, String(lvlEv.lvl), '', true);
    box.appendChild(num);
    box.appendChild(el('h3', '', info.title));
    box.appendChild(el('p', '', (info.need - info.into) + ' xp to level ' + (info.lvl + 1)));
    const unlocks = [];
    for (let l = lvlEv.from + 1; l <= lvlEv.lvl; l++) unlocks.push(...unlocksAt(l));
    if (unlocks.length) {
      const list = el('div', 'unlocks');
      for (const u of unlocks) {
        const row = el('div', 'unlock');
        if (u.kind === 'theme') row.appendChild(swatch(u.bg, u.accent));
        const txt = el('span', '', 'unlocked: ');
        txt.appendChild(el('b', '', u.name));
        row.appendChild(txt);
        const use = el('button', 'btn small', 'use it');
        use.onclick = () => { useUnlock(u); use.textContent = 'in use'; };
        row.appendChild(use);
        list.appendChild(row);
      }
      box.appendChild(list);
    }
  }
  for (const e of events.filter(x => x.kind === 'rank')) {
    const r = rankOf(e.skill);
    const em = el('div', 'cele-emblem');
    em.style.setProperty('--tier', r.color || 'var(--accent)');
    if (r.color) { em.innerHTML = rankEmblem(r, 'emblem big'); box.appendChild(em); }
    box.appendChild(el('div', 'kind', 'new rank in ' + e.skill));
    box.appendChild(el('h3', '', r.name));
    box.appendChild(el('p', '', LADDER[e.skill]
      ? 'your last 10 ' + (e.skill === 'code' ? 'code tests' : 'tests') + ' average ' + r1(r.val) + ' wpm' + (r.next ? '. ' + r.next + ' starts at ' + r.nextAt + '.' : '.')
      : knownCount(e.skill) + ' of ' + r.total + ' commands known' + (r.next ? '. ' + r.next + ' starts at ' + Math.ceil((r.nextAt / 100) * r.total) + '.' : '.')));
  }
  for (const e of events.filter(x => x.kind === 'skill')) skillCele(box, e);
  for (const e of events.filter(x => x.kind === 'mission')) missionCele(box, e.res);
  for (const e of events.filter(x => x.kind === 'district')) districtCele(box, e.d);
  const ok = el('button', 'btn primary', 'continue');
  ok.id = 'cele-ok';
  ok.onclick = closeCelebrate;
  box.appendChild(el('div', '', ''));
  box.lastChild.style.marginTop = '18px';
  box.lastChild.appendChild(ok);
  host.appendChild(box);
  host.hidden = false;
  celebrateT = performance.now();
}
function closeCelebrate() { $('#celebrate').hidden = true; }

function renderLevel() {
  const info = levelInfo(totalXp());
  const t = $('#lvl-text');
  t.innerHTML = '';
  t.appendChild(el('b', '', 'lvl ' + info.lvl));
  t.appendChild(el('span', 'ttl', ' ' + info.title));
  $('#lvl-fill').setAttribute('stroke-dashoffset', (56.55 * (1 - info.into / info.need)).toFixed(2));
  $('#lvl').title = info.into + ' / ' + info.need + ' xp to level ' + (info.lvl + 1);
  if (DB.hero) skillChip();
  const s = streakDays(), chip = $('#streak-chip');
  chip.innerHTML = '';
  chip.appendChild(el('i', '', '●'));
  chip.appendChild(el('b', '', String(s)));
  chip.appendChild(document.createTextNode(s === 1 ? 'day' : 'days'));
  chip.title = s + (s === 1 ? ' day' : ' days') + ' in a row' + (xpBoostPct() ? ', all xp +' + xpBoostPct() + '% today' : '. from the second day on, a streak gives +3% xp per day, up to +30%');
}
function achievements() {
  const R = DB.results.filter(r => !isBonus(r)), typing = R.filter(r => !r.unit && !r.game);
  const best60 = Math.max(0, ...R.filter(r => r.mode === 'time' && r.duration >= 60).map(r => r.wpm));
  const days = [...new Set(R.map(dn))].sort((a, b) => a - b);
  let longest = 0, run = 0;
  days.forEach((d, i) => { run = i && d === days[i - 1] + 1 ? run + 1 : 1; longest = Math.max(longest, run); });
  const death = Math.max(0, ...R.filter(r => r.mode === 'death').map(r => r.score || 0));
  const asc = Math.max(0, ...R.filter(r => r.mode === 'ascent').map(r => r.score || 0));
  const sessions = DB.results.filter(r => r.mode === 'session').length;
  const quests = DB.results.filter(r => r.mode === 'quest' && r.sub !== 'all3').length;
  const list = [
    ['first steps', 'finish a test', R.length > 0],
    ['clean sheet', '100% accuracy on a test of 50+ words', typing.some(r => r.acc === 100 && r.chars && r.chars[0] >= 250)],
    ['week streak', 'practise 7 days in a row', longest >= 7],
    ['month streak', 'practise 30 days in a row', longest >= 30],
    ['regular', 'finish 10 daily sessions', sessions >= 10],
    ['quest hunter', 'complete 20 daily quests', quests >= 20],
    ['survivor', '5 points in sudden death', death >= 5],
    ['untouchable', '10 points in sudden death', death >= 10],
    ['climber', '50 m in ascent', asc >= 50],
    ['summit', '100 m in ascent', asc >= 100],
    ['vim fluent', '50 nvim commands known', knownCount('nvim') >= 50],
    ['shell fluent', '50 linux commands known', knownCount('linux') >= 50],
    ['C fluent', '50 lines of C known', knownCount('c') >= 50],
    ['first trial', 'level up a skill', totalLevel() > SKILLS.length],
    ['specialist', 'any skill at 20', Object.values(skillLevels()).some(v => v >= 20)],
    ['master', 'any skill at 50', Object.values(skillLevels()).some(v => v >= 50)],
    ['all-rounder', 'total level 100', totalLevel() >= 100],
    ['lab rat', 'finish 10 lab cards', Object.keys(labState().done).length >= 10],
    ['researcher', 'finish 40 lab cards', Object.keys(labState().done).length >= 40],
    ['homework', 'hand in your first assignment', Object.keys(labState().pdone).length >= 1],
    ['top of the class', 'hand in 20 assignments', Object.keys(labState().pdone).length >= 20],
    ['graduate', 'finish every assignment of one route', ROUTES.some(([r]) => PROJECTS.filter(p => p.r === r).every(p => labState().pdone[p.id]))],
  ];
  for (const w of [70, 80, 90, 100, 110, 120]) list.push([w + ' club', w + ' wpm in a 60s time test', best60 >= w]);
  const bestCode = Math.max(0, ...R.filter(r => r.mode === 'code' && r.acc >= 95).map(r => r.wpm));
  for (const w of [60, 80, 100]) list.push(['code ' + w, w + ' wpm on a code test at 95% or better', bestCode >= w]);
  const ownedN = DISTRICTS.filter(d => districtOpen(d) && districtOwned(d)).length;
  list.push(['landlord', 'own a district', ownedN >= 1], ['city lights', 'own 6 districts', ownedN >= 6], ['skyline', 'open all 12 districts', DISTRICTS.every(districtOpen)],
    ['tuned in', 'finish the first episode of the night shift', sagaState().ep >= 1], ['act one', 'win the first getaway of the story', sagaState().ep >= 7],
    ['dawn', 'finish season one of the night shift', sagaState().ep >= SAGA.eps.length], ['archivist', 'recover every lore log', sagaState().lore.length >= SAGA.lore.length],
    ['respect', '150 stars in the city', totalStars() >= 150], ['the city is yours', 'every star in the city', totalStars() >= MISSIONS.length * 3]);
  return list;
}
function levelCard() {
  const today = todayNum();
  const total = totalXp(), info = levelInfo(total);
  const todayXp = DB.results.filter(r => dn(r) === today).reduce((s, r) => s + xpOf(r), 0);
  const card = el('div', 'card level-card');
  const head = el('div', 'level-head');
  head.appendChild(el('span', 'n', 'level ' + info.lvl));
  head.appendChild(el('span', 't', info.title));
  head.appendChild(el('span', 'muted', info.into + ' / ' + info.need + ' xp to level ' + (info.lvl + 1) + ', today +' + todayXp + ' xp, total ' + total + ' xp'));
  card.appendChild(head);
  const track = el('div', 'track'), fill = el('div', 'fill');
  fill.style.width = Math.max(1, (info.into / info.need) * 100) + '%';
  track.appendChild(fill); card.appendChild(track);
  const achs = el('div', 'achs');
  for (const [name, how, got] of achievements()) {
    const a = el('span', 'ach' + (got ? ' on' : ''), (got ? '✓ ' : '') + name);
    a.title = how;
    achs.appendChild(a);
  }
  card.appendChild(achs);
  return card;
}
