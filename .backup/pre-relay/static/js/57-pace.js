// the pace: how fast new cards come depends on how you answer, and the same card never comes the same way for long.
//
//   pace      your last 50 answers on cards you already learned: how many are right, how fast, how often you needed
//             help (a hint, "not sure", cards instead of writing, a long look at the explanation). five steps, from
//             "wait" to "a card on every floor". the more boring it gets, the more comes new; a shaky day slows it down
//   rest      a card you answered right again and again takes a break: rarer today, rarer the surer it is
//   fresh     the same knowledge, not the same line: other names (git restore todo.txt), or turned round (you see
//             the command, you say what it does)
//   honest    the memory model never believes more than two weeks until you proved it over a real gap
//   the fight waits   leaving a fight keeps your health and the monster's. running away gains nothing
'use strict';

/* ------------------------------------------------------------------ the pace of new cards */
// [new card every n floors (0: none), at most a day, at once in their learning steps, name]
const GM_PACE = [[0, 0, 0, 'first the old ones'], [4, 3, 2, 'slow'], [2, 5, 3, 'steady'], [2, 8, 4, 'fast'], [1, 10, 5, 'full speed']];
const GM_PACE_N = 50, GM_PACE_MIN = 15;
const gmPaceLogs = () => { const C = gmState(); C.beh = C.beh || []; return C.beh; };
// how long an answer should take: reading the task, then writing the command (or picking a card)
const gmPaceExpect = (c, it, wrote) => 3500 + Math.min(6000, String((it && it.text) || '').length * 35) + (wrote ? String(c.keys || '').length * 260 : 3500);
// one answer in a run. took 0: unknown (walked away)
function gmPaceLog(D, c, it, right, took, helped) {
  if (!c || it.k === 'vs' || it.k === 'chain') return;
  const wrote = duelTyping(D), L = gmPaceLogs();
  L.push({ i: c.id, r: right ? 1 : 0, f: took > 0 && took < 60000 ? (took <= gmPaceExpect(c, it, wrote) ? 1 : 0) : null, t: took > 0 && took < 60000 ? Math.round(took / 100) / 10 : null, h: helped ? 1 : 0, n: typeof gmLrnIs === 'function' && gmLrnIs(c.id) ? 1 : 0 });
  if (L.length > 140) L.splice(0, L.length - 140);
  // how often it was right in a row, and how often today
  const C = gmState(), S = C.sure3 = C.sure3 || {}, d = gmDayNow(), s = S[c.id] = S[c.id] || { r: 0, d, n: 0 };
  if (s.d !== d) { s.d = d; s.n = 0; }
  s.r = right && !helped ? s.r + 1 : 0;
  if (right) s.n++;
}
// a long look at the explanation after a right answer: you needed it
function gmPaceRead(ms) { const L = gmPaceLogs(), x = L[L.length - 1]; if (x && x.r && ms > 9000 && ms < 180000) x.h = 1; }
function gmPace() {
  const all = gmPaceLogs(), old = all.filter(x => !x.n).slice(-GM_PACE_N), nw = all.filter(x => x.n).slice(-12), C = gmState();
  const out = { n: old.length };
  if (old.length < GM_PACE_MIN) {
    // not enough watched yet: today's answers, or the last ones of the run
    const T = C.today || {}, W = C.run && C.run.win;
    out.acc = T.q >= 20 ? (T.ok || 0) / T.q : W && W.length >= 10 ? W.reduce((a, b) => a + b, 0) / W.length : 0.92;
    out.lv = out.acc >= 0.95 ? 3 : out.acc >= 0.88 ? 2 : 1;
    out.early = true;
  } else {
    const tm = old.filter(x => x.f != null);
    out.acc = old.reduce((a, x) => a + x.r, 0) / old.length;
    out.fast = tm.length ? tm.reduce((a, x) => a + x.f, 0) / tm.length : 0.5;
    out.help = old.reduce((a, x) => a + x.h, 0) / old.length;
    out.secs = tm.length ? tm.map(x => x.t).sort((a, b) => a - b)[Math.floor(tm.length / 2)] : null;
    let lv = out.acc >= 0.98 ? 4 : out.acc >= 0.95 ? 3 : out.acc >= 0.9 ? 2 : out.acc >= 0.82 ? 1 : 0;
    // sure and quick: one step more. slow, or a lot of help: one step less
    if (out.acc >= 0.92 && out.fast >= 0.7 && out.help <= 0.1) lv++;
    else if (out.fast < 0.4 || out.help > 0.3) lv--;
    // the new ones themselves do not go well: first those
    if (nw.length >= 6 && nw.reduce((a, x) => a + x.r, 0) / nw.length < 0.6) { lv--; out.newHard = true; }
    out.lv = Math.max(0, Math.min(4, lv));
  }
  const P = GM_PACE[out.lv];
  out.every = P[0]; out.day = Math.min(P[1], GM_NEW_DAY); out.once = P[2]; out.name = P[3];
  return out;
}
const gmPaceWhat = p => (p.every ? 'a new card after every ' + (p.every > 1 ? p.every + ' floors' : 'floor') + ', up to ' + p.day + ' today' : 'no new cards for now: first the ones you have');
function gmPaceWhy(p) {
  if (p.early) return 'still getting to know you (' + p.n + ' of ' + GM_PACE_MIN + ' answers watched)';
  return Math.round(p.acc * 100) + '% right · ' + Math.round(p.fast * 100) + '% quick' + (p.secs ? ' (' + p.secs + 's)' : '') + ' · help on ' + Math.round(p.help * 100) + '%' + (p.newHard ? ' · the new ones are still hard' : '');
}
function gmPaceEl() {
  const p = gmPace(), box = el('div', 'pace-box');
  box.appendChild(el('b', 'pace-k', '🌱 new cards: ' + p.name));
  const m = el('span', 'pace-m'); for (let i = 0; i < 5; i++) m.appendChild(el('i', i <= p.lv ? 'on' : '')); box.appendChild(m);
  box.appendChild(el('span', 'pace-w', gmPaceWhat(p)));
  box.appendChild(el('small', '', gmPaceWhy(p)));
  box.title = 'the pace follows your last ' + GM_PACE_N + ' answers on cards you already learned. 98% right: full speed. 95%: fast. 90%: steady. 82%: slow. under that: none. mostly quick and without help: one step more. slow or with a lot of help: one step less';
  return box;
}
// after a fight: did the pace change? then say it once
function gmPaceTell() {
  const C = gmState(), p = gmPace();
  if (p.early) return;
  if (C.paceLv != null && C.paceLv !== p.lv && typeof toast === 'function') toast((p.lv > C.paceLv ? '⬆️ you are sure and quick: ' : '⬇️ a little slower: ') + gmPaceWhat(p));
  C.paceLv = p.lv;
}

/* ------------------------------------------------------------------ rest, and the same card in a new dress */
// 1 normal, towards 0.05: it came a lot today, or you get it right every time
function gmRestW(c) {
  const s = (gmState().sure3 || {})[c.id];
  if (!s) return 1;
  if (typeof gmLrnIs === 'function' && gmLrnIs(c.id)) return 1;
  const today = s.d === gmDayNow() ? s.n : 0;
  return Math.max(0.03, Math.pow(0.5, today) * (s.r >= 12 ? 0.3 : s.r >= 6 ? 0.6 : 1));
}
// names that can be swapped for others without changing what the command does
const GM_ALT = {
  'notes.txt': ['todo.txt', 'draft.txt', 'ideas.txt', 'readme.txt'], 'log.txt': ['out.txt', 'done.txt', 'tasks.txt'], 'app.log': ['error.log', 'server.log', 'access.log'],
  'config.yml': ['settings.yml', 'server.yml', 'ci.yml'], 'projects': ['downloads', 'photos', 'code'], 'demo': ['test', 'backup', 'photos'], 'src/utils': ['app/lib', 'docs/img', 'test/data'],
  'work': ['blog', 'music', 'server'], 'logs': ['build', 'db', 'watch'], 'feature': ['login', 'dark-mode', 'bugfix'], 'example.org': ['example.com', 'example.net'], '1.1.1.1': ['8.8.8.8', '9.9.9.9'],
  '3': ['2', '4', '5'], 'ssh': ['git', 'tmux', 'docker'], 'Ada': ['Linus', 'Grace', 'Dennis'], 'tar': ['grep', 'find', 'ssh'],
};
const gmAltRe = n => new RegExp('(^|[^\\w.-])' + escRe(n) + '(?=$|[^\\w.-]|\\.(?:\\s|$))', 'g');
// a twin of the card with another name: only when the task says the name too (or you could not know it)
function gmTwin(c) {
  if (!c || !c.raw || c.deck === 'c' || c.vs || c.trap || (c.altKeys && c.altKeys.length)) return null;
  const desc = sent(c.desc);
  for (const n of shuffle(namesOf(c).map(String))) {
    const alt = GM_ALT[n];
    if (!alt || !gmAltRe(n).test(desc) || !gmAltRe(n).test(c.keys)) continue;
    const to = pick(alt), sw = s => String(s).replace(gmAltRe(n), (m, a) => a + to);
    const t = Object.create(c);
    t.base = c; t.keys = sw(c.keys); t.desc = sw(c.desc);
    if (c.w) t.w = sw(c.w);
    if (c.parts) t.parts = c.parts.map(p => [sw(p[0]), sw(p[1])]);
    return t.keys !== c.keys ? t : null;
  }
  return null;
}
// the card as its meaning, for "what does this do?": real is the card behind it
function gmMeanCard(c, right, i) {
  const m = Object.create(c);
  m.real = c; m.base = c; m.stmt = true; m.raw = true;
  m.keys = gmOracleMask(c); m.desc = c.keys;
  if (!right) { m.id = c.id + '#mean' + i; m.trap = true; m.why = 'that is ' + c.keys; }
  return m;
}
function gmFreshIntent(D) {
  const it = D.intent, c = it && it.c;
  if (!c || it.k !== 'desc' || it.learn || it.revenge || c.vs || c.trap || D.training) return;
  if ((D.freshLive && D.freshLive.has(c.id)) || (D.revengeLive && D.revengeLive.has(c.id)) || D.wanted === c.id) return;
  const C = gmState(), s = (C.sure3 || {})[c.id], v = C.cards[c.id] || [0, 0, 0, 0], sure = s ? s.r >= 2 : v[3] >= 6 && v[2] / v[3] >= 0.85;
  if (!sure) return;
  const always = !!(C.alwaysWrite || {})[c.id], x = Math.random();
  // turned round: you see the command and say what it does. a break for the fingers, and the other direction
  if (!always && x < 0.3 && typeof gmOracleMask === 'function') {
    const first = String(c.keys).split(/\s+/)[0], mine = gmOracleMask(c);
    const all = shuffle(gmLevelPool(null).filter(o => o !== c && o.deck === c.deck && !o.trap && o.desc));
    const seen = new Set([mine]), wrong = [];
    for (const o of all.filter(o => String(o.keys).split(/\s+/)[0] === first).concat(all)) { const t = gmOracleMask(o); if (seen.has(t) || wrong.includes(o)) continue; if (typeof gmSameCard === 'function' && gmSameCard(o, c)) continue; seen.add(t); wrong.push(o); if (wrong.length >= 2) break; }
    if (wrong.length >= 2) {
      const me = gmMeanCard(c, true, 0);
      D.intent = { k: 'back', c: me, real: c, text: c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys, opts: shuffle([me].concat(wrong.map((o, i) => gmMeanCard(o, false, i)))) };
      D.wbuf = []; D.wtext = '';
      return;
    }
  }
  // the same with another name
  if (it.forceType || D.write) { const t = x < 0.85 ? gmTwin(c) : null; if (t) { it.c = t; it.text = sent(t.desc); it.twin = true; } }
}
// the meaning picked right: it counts as an answer of today, but it is too weak to say how well the memory holds
function gmBackRight(c) {
  const C = gmState();
  C.qn = (C.qn || 0) + 1; C.lastQ = C.lastQ || {}; C.lastQ[c.id] = C.qn;
  if (typeof gmDayAnswer === 'function') gmDayAnswer(true);
  if (typeof gmXpAdd === 'function') gmXpAdd(1);
}

/* ------------------------------------------------------------------ an honest memory */
const GM_MEM_MAX = 14;   // days, until a right answer after a real gap proves more
const gmMemTop = m => Math.max(GM_MEM_MAX, (m.gap || 0) * 6);
// once: cards from before the memory model were guessed from their level ("150 days"). they come back, spread over
// two weeks (about four a day), so you see what really sits
function gmHonest() {
  const C = gmState();
  if (C.honest) return;
  C.honest = Date.now();
  const no = C.noask || {}, M = C.mem || {};
  const big = Object.keys(M).filter(id => M[id].s > GM_MEM_MAX && !M[id].lrn).sort((a, b) => (M[a].n || 0) - (M[b].n || 0));
  let k = 0;
  for (const id of big) {
    const m = M[id];
    m.s0 = m.s;
    if (gmNow() - m.t > 2 * GM_DAY) m.t = gmNow();
    m.s = no[id] ? GM_MEM_MAX : 2 + (k++ % (GM_MEM_MAX - 1));
  }
  gmSave();
}

/* ------------------------------------------------------------------ the fight waits for you */
function gmFightKeep(g) {
  const R = gmRunState(), D = g && g.D;
  if (!R || !D || !g.run || GM !== g || g.phase !== 'play') return;
  R.hp = Math.max(1, D.me.hp);
  if (g.mapKey) R.wait = { f: R.floor, k: g.mapKey, e: Object.assign({}, D.enemy, { hp: Math.max(1, D.enemy.hp) }), tr: D.traits.slice(), w: D.wave, c: D.charge || 0 };
}
function gmFightResume(key) {
  const R = gmRunState(), D = GM && GM.D;
  if (!R || !D || !R.wait || R.wait.f !== R.floor || R.wait.k !== key) return;
  if (R.wait.e) Object.assign(D.enemy, R.wait.e);
  if (R.wait.tr) D.traits = R.wait.tr.slice();
  D.wave = Math.min(D.waves, R.wait.w || 1); D.charge = R.wait.c || 0;
  D.banner = '⚔️ the fight goes on where you left it';
}
// leaving in the middle of a fight. true: the run just ended (you were already down)
function gmFightLeave() {
  const g = GM, D = g && g.D;
  if (!g || !g.run || !D || g.phase !== 'play') return false;
  if (D.me.hp <= 0) { D.info = D.missInfo = null; D.waitInfo = false; duelAfter(D, g); if (GM !== g || g.phase !== 'play') return true; }
  gmFightKeep(g);
  gmSave();
  return false;
}
// the monster charges with your misses: full, and the next blow is heavy. a streak of right answers cools it down
const gmChargeNeed = D => (!D.every ? 0 : D.enemy && GM && GM.spec && GM.spec.boss ? 2 : Math.max(2, Math.min(6, D.every - 1)));
