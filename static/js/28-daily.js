// typeahead: the short loop of root. made for "just one quick game":
//   daily reward   a calendar of seven days; come back tomorrow and it goes on (day 7: a gold pack)
//   quests         three small goals a day (win duels, a combo, open packs ...): coins and pack progress,
//                  all three a silver pack
//   quick duel     two minutes from your deck, any time: coins, pack progress, quests, and "one more"
'use strict';

const GM_LOGIN = [['🪙', '100 coins', C => { C.coins += 100; }], ['🎁', 'bronze pack', C => { C.packs.bronze++; return 'bronze'; }], ['🪙', '200 coins', C => { C.coins += 200; }],
  ['🎁', 'silver pack', C => { C.packs.silver++; return 'silver'; }], ['🪙', '250 coins', C => { C.coins += 250; }], ['🎁', '300 coins + bronze', C => { C.coins += 300; C.packs.bronze++; return 'bronze'; }],
  ['🏆', 'gold pack', C => { C.packs.gold++; return 'gold'; }]];
// the quests point at what makes memory last: saving fading cards, fixing mistakes, writing from memory
const GM_QUESTS = [['saved', 'save 3 fading cards 🛟', 3], ['fixed', 'fix 2 commands you missed, in the same dive ↻', 2], ['written', 'write 20 answers from memory', 20], ['lvup', 'level up 3 cards', 3],
  ['floor', 'clear 3 floors in Lumen', 3], ['room', 'finish an air pocket or a new species room', 1], ['combo', 'reach a combo of 8', 8], ['elite', 'beat a guardian in Lumen', 1], ['right', 'play 40 right cards', 40]];

/* ------------------------------------------------------------------ quests */
function gmQuests() {
  const C = gmState(), t = todayNum();
  // quests of an older kind (from before the descent quests): new ones, if nothing was claimed yet
  if (C.q && C.q.day === t && C.q.list.some(q => !GM_QUESTS.some(g => g[0] === q.kind)) && !C.q.list.some(q => q.claimed)) C.q = null;
  if (!C.q || C.q.day !== t) {
    const rng = seeded(t * 7 + 3), pool = GM_QUESTS.map(q => [rng(), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const out = [];
    for (const q of pool) { if (out.length >= 3) break; if (!out.some(o => o.kind === q[0])) out.push({ kind: q[0], name: q[1], target: q[2], cur: 0, claimed: false }); }
    C.q = { day: t, list: out, bonus: false };
  }
  return C.q;
}
// progress: counts add up, a combo counts its best
function gmQuest(kind, v) {
  if (!DB.hero) return;
  const Q = gmQuests();
  let done = false;
  for (const q of Q.list) {
    if (q.kind !== kind || q.cur >= q.target) continue;
    q.cur = kind === 'combo' ? Math.max(q.cur, v) : q.cur + v;
    if (q.cur >= q.target) { q.cur = q.target; done = true; toast('✅ quest done: ' + q.name); }
  }
  if (done) sfx('star');
}
function gmClaimQuest(i) {
  const C = gmState(), Q = gmQuests(), q = Q.list[i];
  if (!q || q.claimed || q.cur < q.target) return;
  q.claimed = true;
  C.coins += 80;
  C.packProg++;
  while (C.packProg >= 3) { C.packProg -= 3; C.packs.bronze++; toast('+1 bronze pack'); }
  sfx('coin');
  if (Q.list.every(x => x.claimed) && !Q.bonus) { Q.bonus = true; C.packs.silver++; sfx('win'); toast('all quests: +1 silver pack'); }
  gmSave();
  renderLevels();
}

/* ------------------------------------------------------------------ the daily reward */
function gmLogin() {
  const C = gmState(), t = todayNum();
  if (!C.login) C.login = { last: 0, streak: 0, day: 0 };
  return { L: C.login, ready: C.login.last !== t, next: C.login.last === t - 1 ? C.login.streak % 7 : C.login.last === t ? (C.login.streak - 1) % 7 : 0 };
}
function gmClaimLogin() {
  const C = gmState(), t = todayNum(), info = gmLogin();
  if (!info.ready) return;
  const L = info.L;
  L.streak = L.last === t - 1 ? L.streak + 1 : 1;
  L.last = t;
  const r = GM_LOGIN[(L.streak - 1) % 7];
  const pack = r[2](C);
  gmSave();
  sfx('win');
  if (pack) poOpen(pack); else renderLevels();
}

/* ------------------------------------------------------------------ the quick duel */
function gmQuick() {
  const C = gmState();
  if (C.intro.length < 4) { toast('open your first packs: a quick duel needs a few cards'); return; }
  const top = Math.max(1, C.top - 1), base = gmSpec(top);
  const spec = Object.assign({}, base, { kind: 'duel', boss: false, elite: Math.random() < 0.2, hard: false, legendary: false, L: 1000 + Math.floor(Math.random() * 999) });
  GM = { L: top, spec, kind: 'duel', mech: 'duel', phase: 'play', res: {}, missed: [], crowns: 0, shield: false, continued: 0, quick: true, flow: 0, freeHint: 0 };
  // a quick duel borrows the rule and the monster of a duel level near you
  const duels = [2, 3, 5, 9].map(p => (base.ch - 1) * 10 + p);
  GM.info = gmLevelInfo(pick(duels));
  if (GM.info.mod === 'draft' || GM.info.mod === 'swarm') GM.info = Object.assign({}, GM.info, { mod: null });
  GM.D = duelMake(spec, { hp: Math.round(14 + spec.ch * 1.5), waves: 1, info: GM.info });
  gmScreen = 'play';
  if (view !== 'levels') showView('levels');
  GM.snd = gmLevelSound(1000 + Math.floor(Math.random() * 5000));
  GR.piece = Belle.another(GR.piece);
  grooveStart(GM.snd.style, false, GM.snd.mod, true);
  grooveSet(1);
  gmStartSound();
  renderLevels();
}
function gmQuickEnd(g, won) {
  const C = gmState();
  g.coins = won ? 15 + Math.min(15, g.D.best * 2) + (g.spec.elite ? 15 : 0) : 5;
  C.coins += g.coins;
  g.packs = [];
  if (won) { C.packProg++; while (C.packProg >= 3) { C.packProg -= 3; C.packs.bronze++; g.packs.push('bronze'); } }
  C.quickWins = (C.quickWins || 0) + (won ? 1 : 0);
  sfx(won ? 'win' : 'lose');
}
function gmQuickEndEl(g, box) {
  const C = gmState(), won = g.phase === 'won';
  box.appendChild(el('div', 'gm-end-k', won ? 'quick duel won' : 'quick duel lost'));
  box.appendChild(el('h2', '', won ? g.D.enemy.name + ' down' : 'Next one is yours'));
  const facts = el('div', 'gm-intro-facts');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
  f('+' + g.coins + ' 🪙', 'coins');
  if (g.D.best >= 3) f('🔥 ' + g.D.best, 'best combo');
  const up = Object.values(g.res).filter(r => r.right && !r.assisted).length;
  if (up) f('▲ ' + up, 'cards levelled up');
  box.appendChild(facts);
  if (g.packs.length) { const pr = el('div', 'gm-end-packs'); for (const t of g.packs) { const b = el('button', 'po-pack mini p-' + t); b.appendChild(el('span', 'po-shine')); b.appendChild(el('span', 'po-logo', 'root')); b.appendChild(el('b', '', PACKS[t].name)); b.appendChild(el('span', 'po-n', 'open now')); b.onclick = () => poOpen(t); pr.appendChild(b); } box.appendChild(pr); }
  else { const pp = el('div', 'gm-pprog small'); pp.appendChild(el('span', '', 'next pack')); const bar = el('i'); for (let i = 0; i < 3; i++) bar.appendChild(el('b', i < C.packProg ? 'on' : '')); pp.appendChild(bar); box.appendChild(pp); }
  const Q = gmQuests().list.filter(q => !q.claimed);
  if (Q.length) box.appendChild(el('div', 'gm-q-mini', Q.map(q => (q.cur >= q.target ? '✅ ' : '◻️ ') + q.name + ' ' + q.cur + '/' + q.target).join('   ')));
  const row = el('div', 'gm-intro-row');
  const again = el('button', 'btn primary big gm-again', '⚡ one more');
  again.onclick = gmQuick;
  row.appendChild(again);
  const m = el('button', 'btn', 'map');
  m.onclick = gmQuit;
  row.appendChild(m);
  box.appendChild(row);
  if (!won && g.missed.length) { const lr = el('div', 'gm-q-mini'); lr.appendChild(document.createTextNode('missed: ')); for (const c of g.missed.slice(0, 4)) { const b = el('button', 'btn small', c.keys); b.onclick = () => gmCardPage(c); lr.appendChild(b); } box.appendChild(lr); }
  return box;
}

/* ------------------------------------------------------------------ the panel on the map */
function gmDailyEl() {
  const C = gmState(), box = el('section', 'gm-daily');
  const lg = gmLogin();
  const cal = el('div', 'gm-cal');
  const cur = lg.ready ? lg.next : (lg.L.streak - 1) % 7;
  GM_LOGIN.forEach(([ico, name], i) => {
    const d = el('div', 'gm-day' + (i < cur || (!lg.ready && i === cur) ? ' got' : '') + (lg.ready && i === cur ? ' now' : ''));
    d.appendChild(el('small', '', 'day ' + (i + 1)));
    d.appendChild(el('b', '', ico));
    d.appendChild(el('span', '', name));
    cal.appendChild(d);
  });
  const lh = el('div', 'gm-daily-h');
  lh.appendChild(el('b', '', 'daily reward'));
  if (lg.ready) { const b = el('button', 'btn primary small gm-claim', 'claim day ' + (cur + 1)); b.onclick = gmClaimLogin; lh.appendChild(b); }
  else lh.appendChild(el('span', 'muted', 'come back tomorrow · ' + lg.L.streak + (lg.L.streak === 1 ? ' day' : ' days') + ' in a row'));
  box.appendChild(lh);
  box.appendChild(cal);
  const Q = gmQuests();
  const qh = el('div', 'gm-daily-h');
  qh.appendChild(el('b', '', 'quests of today'));
  qh.appendChild(el('span', 'muted', Q.bonus ? 'all done ✓' : 'all three: a silver pack'));
  box.appendChild(qh);
  const ql = el('div', 'gm-quests');
  Q.list.forEach((q, i) => {
    const r = el('div', 'gm-q' + (q.claimed ? ' claimed' : q.cur >= q.target ? ' done' : ''));
    r.appendChild(el('span', 'nm', q.name));
    const bar = el('div', 'gm-q-bar'), fill = el('i');
    fill.style.width = (q.cur / q.target) * 100 + '%';
    bar.appendChild(fill);
    r.appendChild(bar);
    r.appendChild(el('span', 'v', q.cur + '/' + q.target));
    if (q.claimed) r.appendChild(el('span', 'ok', '✓'));
    else if (q.cur >= q.target) { const b = el('button', 'btn small primary', '+80 🪙'); b.onclick = () => gmClaimQuest(i); r.appendChild(b); }
    else r.appendChild(el('span', 'rw', '80 🪙'));
    ql.appendChild(r);
  });
  box.appendChild(ql);
  return box;
}
