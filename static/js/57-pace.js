// A fixed schedule for introductions. Recall quality still determines review intervals.
'use strict';
const GM_FLOOR_INTERVAL = 2;
const gmCadence = () => 'One card per Relay wave or every ' + GM_FLOOR_INTERVAL + ' Descent floors, up to ' + gmDayMax() + ' new today (more after a long, clean session).';
function gmPaceLog(c, it, right, helped) {
  if (!c || it.k === 'vs' || it.k === 'chain') return;
  // how often it was right in a row, and how often today
  const C = gmState(), S = C.sure3 = C.sure3 || {}, d = gmDayNow(), s = S[c.id] = S[c.id] || { r: 0, d, n: 0 };
  if (s.d !== d) { s.d = d; s.n = 0; }
  s.r = right && !helped ? s.r + 1 : 0;
  if (right) s.n++;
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
  if (!c || c.quiz || it.k !== 'desc' || it.learn || it.revenge || c.vs || c.trap || D.training) return;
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
