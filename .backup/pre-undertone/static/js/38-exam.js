// typeahead: THE PRACTICAL TEST. a generated exam from the real scenarios (world.js) of every subject:
// each part is a story from another subject (nvim, linux, git, c, tmux), and you write the commands
// yourself. only cards you know well are asked; the other steps of the story run as narration, with the
// command, so you see them in context. the test grows with you: its level comes from how many good
// cards you have and how many tests you passed. higher tiers mean more subjects, more steps, fewer
// hints, broken commands to fix, outputs to match, and at the top a clock.
// after every answer: the right one and why (corrective feedback); at the end a grade, the cards are
// graded like in a duel, and a cheat sheet to do it all in a real terminal.
'use strict';

// name, parts (subjects), steps asked per part, shaky cards too, share of twists, hints, seconds per task
const EX_TIERS = [null,
  { name: 'Apprentice', parts: 2, steps: 2, shaky: false, twist: 0, hints: 99, timer: 0 },
  { name: 'Junior', parts: 3, steps: 2, shaky: false, twist: 0.15, hints: 3, timer: 0 },
  { name: 'Admin', parts: 4, steps: 3, shaky: true, twist: 0.3, hints: 1, timer: 0 },
  { name: 'Engineer', parts: 5, steps: 3, shaky: true, twist: 0.45, hints: 0, timer: 0 },
  { name: 'Root', parts: 5, steps: 4, shaky: true, twist: 0.55, hints: 0, timer: 30 },
];
const EX_GOOD = 4;   // a good card: level 4 and up (the same level where a card hits harder)
let EX = null;

function exState() { const C = gmState(); C.exam = C.exam || { wins: 0, runs: 0, best: {} }; return C.exam; }
// a card that can be written in a sensible way (same rule as in the descent)
// lines of c are fine when they are short and plain (a declaration, a call, a return), never if / for / blocks
function exWritable(c) {
  if (!c || c.trap || c.vs) return false;
  const k = String(c.keys || '');
  if (c.deck === 'c' && !/^(gcc|\.\/|gdb|make)\b/.test(k)) return k.length <= 45 && !/[{}]|\b(if|for|while|else|switch|do)\b/.test(k);
  return typeof gmRunTypable === 'function' ? gmRunTypable(c) : true;
}
function exGoodCards() { return gmLevelPool(null).filter(c => gmBox(c) >= EX_GOOD && exWritable(c)); }
// the level of the test: one per 25 good cards, one per test passed; every 3 levels a new tier
function exLevel() {
  const g = exGoodCards().length, X = exState(), L = 1 + Math.floor(g / 25) + (X.wins || 0);
  return { good: g, L, tier: Math.min(5, 1 + Math.floor((L - 1) / 3)) };
}

/* ------------------------------------------------------------------ building a test */
function exBuild(tier) {
  const T = EX_TIERS[tier], C = gmState(), W = window.TA_WORLD || {}, known = new Set(C.intro);
  const ok = c => c && known.has(c.id) && exWritable(c) && (T.shaky || gmBox(c) >= EX_GOOD);
  const cand = [];
  for (const d of GM_DECKS) for (const sc of Object.values(W[d] || {})) {
    const steps = sc.steps.map(s => ({ s, c: (DECKS[d].cards || []).find(x => x.keys === s[1] || (x.altKeys || []).includes(s[1])) || null }));
    const ask = steps.filter(x => ok(x.c));
    if (ask.length >= 2) cand.push({ d, sc, steps, ask });
  }
  // one story per subject, the subjects in random order; good cards make a story more likely
  const byD = {};
  for (const x of shuffle(cand)) (byD[x.d] = byD[x.d] || []).push(x);
  const decks = shuffle(Object.keys(byD)), parts = [];
  for (let i = 0; parts.length < T.parts && i < 30 && decks.some(d => byD[d].length); i++) { const x = byD[decks[i % decks.length]].shift(); if (x) parts.push(x); }
  const tasks = [];
  parts.forEach((p, pi) => {
    // which steps are asked: random, but in story order; the good cards first at low tiers
    const pool = T.shaky ? shuffle(p.ask) : shuffle(p.ask).sort((a, b) => gmBox(b.c) - gmBox(a.c));
    const pickSet = new Set(pool.slice(0, T.steps));
    p.steps.forEach((x, si) => {
      if (!pickSet.has(x)) return;
      const t = { part: pi, si, c: x.c, want: x.s[0], see: x.s[2] || null, kind: 'do' };
      // twists: which command gives this output, or fix a colleague's broken command
      if (Math.random() < T.twist) {
        const out = typeof gmRealOutput === 'function' ? gmRealOutput(x.c) : null;
        const trap = typeof gmTrap === 'function' ? gmTrap(x.c, 1)[0] : null;
        if (out && Math.random() < 0.4) { t.kind = 'output'; t.out = out; }
        else if (trap) { t.kind = 'fix'; t.bad = trap.keys; t.why = trap.why || null; }
      }
      tasks.push(t);
    });
  });
  if (tasks.length < 3) return null;
  return { tier, parts, tasks };
}
function exStart() {
  const lv = exLevel();
  const t = exBuild(lv.tier) || (lv.tier > 1 ? exBuild(1) : null);
  if (!t) { toast('not enough good cards in the stories yet: level some cards up to 4 first (duels, the descent)'); return; }
  EX = Object.assign(t, { L: lv.L, i: 0, phase: 'intro', res: [], hints: EX_TIERS[t.tier].hints, typed: '', keys: [], hinted: false });
  exRender();
}

/* ------------------------------------------------------------------ answering */
const exShow = c => (c.raw ? c.keys : vimTokens(c.keys).map(tokenLabel).join(' '));
function exSubmit(skip) {
  if (!EX || EX.phase !== 'task') return;
  const t = EX.tasks[EX.i], c = t.c;
  const typed = c.raw ? EX.typed : EX.keys;
  if (!skip && (c.raw ? !String(typed).trim() : !typed.length)) return;
  const right = !skip && gmWrittenOk(c, typed);
  clearInterval(EX.tick);
  EX.res.push({ t, right, hinted: EX.hinted, typed: c.raw ? String(typed).trim() : typed.map(tokenLabel).join(' '), late: skip === 'time' });
  if (typeof gmGrade === 'function') gmGrade(c.id, right, EX.hinted, false, true);   // always written
  EX.phase = 'fb';
  try { sfx(right ? 'pop' : 'miss'); } catch (x) { /* optional */ }
  exRender();
}
function exNext() {
  if (!EX) return;
  EX.i++;
  EX.typed = ''; EX.keys = []; EX.hinted = false;
  if (EX.i >= EX.tasks.length) { exFinish(); return; }
  EX.phase = 'task';
  exRender();
}
function exFinish() {
  const X = exState(), C = gmState(), n = EX.res.length, r = EX.res.filter(x => x.right).length, pct = Math.round(r / n * 100);
  EX.phase = 'done';
  EX.pct = pct;
  EX.grade = pct >= 90 ? 'A' : pct >= 75 ? 'B' : pct >= 60 ? 'C' : pct >= 45 ? 'D' : 'F';
  EX.passed = pct >= 85;
  X.runs = (X.runs || 0) + 1;
  if (EX.passed) X.wins = (X.wins || 0) + 1;
  EX.newBest = pct > (X.best[EX.tier] || 0);
  X.best[EX.tier] = Math.max(X.best[EX.tier] || 0, pct);
  EX.coins = r * 4 * EX.tier;
  EX.insight = Math.floor(r / 3);
  C.coins += EX.coins;
  C.insight = (C.insight || 0) + EX.insight;
  gmSave();
  try { sfx(EX.passed ? 'win' : 'lose'); } catch (x) { /* optional */ }
  exRender();
}
function exStartTimer() {
  clearInterval(EX.tick);
  const T = EX_TIERS[EX.tier];
  if (!T.timer || EX.phase !== 'task') return;
  if (EX.timerFor !== EX.i) { EX.timerFor = EX.i; EX.t0 = Date.now(); }
  EX.tick = setInterval(() => {
    if (!EX || EX.phase !== 'task') { clearInterval(EX && EX.tick); return; }
    const left = T.timer - (Date.now() - EX.t0) / 1000, bar = document.querySelector('.ex-clock i');
    if (bar) bar.style.width = Math.max(0, left / T.timer * 100) + '%';
    if (left <= 0) exSubmit('time');
  }, 200);
}
function exClose() { if (EX) clearInterval(EX.tick); EX = null; const o = document.querySelector('.ex-ov'); if (o) o.remove(); if (typeof renderLevels === 'function') renderLevels(); }

/* ------------------------------------------------------------------ drawing */
function exRender() {
  let ov = document.querySelector('.ex-ov');
  if (!EX) { if (ov) ov.remove(); return; }
  if (!ov) {
    ov = el('div', 'gm-ov ex-ov');
    // the test has the keyboard: nothing reaches the app behind it
    ov.addEventListener('keydown', e => {
      e.stopPropagation();
      if (!EX) return;
      if (EX.phase === 'intro' && e.key === 'Enter') { e.preventDefault(); EX.phase = 'task'; exRender(); }
      else if (EX.phase === 'fb' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); exNext(); }
    });
    document.body.appendChild(ov);
  }
  ov.textContent = '';
  const card = el('div', 'ex-card');
  ov.appendChild(card);
  const T = EX_TIERS[EX.tier];
  const head = el('div', 'ex-head');
  head.appendChild(el('b', '', '🧪 practical test'));
  head.appendChild(el('span', 'ex-tier t' + EX.tier, 'Lv ' + EX.L + ' · ' + T.name));
  if (EX.phase === 'task' || EX.phase === 'fb') head.appendChild(el('span', 'ex-prog', 'task ' + (EX.i + 1) + ' / ' + EX.tasks.length));
  const x = el('button', 'btn small ex-x', '✕');
  x.title = 'close (the test is lost)';
  x.onclick = exClose;
  head.appendChild(x);
  card.appendChild(head);
  if (EX.phase === 'intro') exIntroEl(card, T);
  else if (EX.phase === 'done') exDoneEl(card);
  else exTaskEl(card, T);
  const f = card.querySelector('.ex-in, .ex-keys, .ex-go');
  if (f) setTimeout(() => f.focus(), 0);
}
function exIntroEl(card, T) {
  card.appendChild(el('h2', '', 'Your test: ' + EX.parts.length + ' stories, ' + EX.tasks.length + ' tasks'));
  const subj = el('div', 'ex-subjs');
  for (const p of EX.parts) subj.appendChild(el('span', 'du-subj sj-' + p.d, SUBJ_ICO[p.d] + ' ' + SUBJ_NAME[p.d] + ' · ' + p.sc.title));
  card.appendChild(subj);
  const rules = el('ul', 'ex-rules');
  const li = s => rules.appendChild(el('li', '', s));
  li('You write every command yourself (vim and tmux: press the keys). Enter hands it in.');
  li(T.hints >= 99 ? '💡 hints whenever you need them (a hinted task does not level its card)' : T.hints ? '💡 ' + T.hints + ' hint' + (T.hints > 1 ? 's' : '') + ' for the whole test' : '🙈 no hints at this tier');
  if (T.twist) li('🔧 some tasks give you a broken command to fix, or ' + (T.twist >= 0.3 ? 'an output to match' : 'a twist'));
  if (T.timer) li('⏱️ ' + T.timer + ' seconds per task');
  li('85% or more passes, and the next test gets harder. after every task you see the right answer and why.');
  card.appendChild(rules);
  const lv = exLevel(), X = exState();
  card.appendChild(el('p', 'muted small', lv.good + ' good cards · ' + (X.wins || 0) + ' tests passed' + (X.best[EX.tier] ? ' · best at this tier: ' + X.best[EX.tier] + '%' : '')));
  const go = el('button', 'btn primary big ex-go', 'start the test');
  go.onclick = () => { EX.phase = 'task'; exRender(); };
  card.appendChild(go);
}
function exTaskEl(card, T) {
  const t = EX.tasks[EX.i], p = EX.parts[t.part], c = t.c;
  // the story so far: steps before this one, asked ones with your result, the rest as narration
  const story = el('div', 'ex-story');
  story.appendChild(el('div', 'ex-st-h', SUBJ_ICO[p.d] + ' ' + p.sc.title));
  story.appendChild(el('p', 'ex-setting', p.sc.setting));
  const asked = new Map(EX.res.filter(r => r.t.part === t.part).map(r => [r.t.si, r]));
  p.steps.forEach((x, si) => {
    if (si >= t.si) return;
    const r = asked.get(si), line = el('div', 'ex-line' + (r ? (r.right ? ' ok' : ' bad') : ''));
    line.appendChild(el('span', 'w', x.s[0]));
    line.appendChild(el('code', '', x.c ? exShow(x.c) : x.s[1]));
    story.appendChild(line);
  });
  card.appendChild(story);
  const box = el('div', 'ex-task k-' + t.kind);
  if (t.kind === 'output') { box.appendChild(el('div', 'ex-q', 'Which command makes the terminal show exactly this?')); box.appendChild(el('pre', 'ex-out', t.out)); box.appendChild(el('div', 'ex-ctx', '(' + t.want + ')')); }
  else if (t.kind === 'fix') { box.appendChild(el('div', 'ex-q', t.want)); const b = el('div', 'ex-bad'); b.appendChild(el('small', '', 'a colleague typed this, and it is wrong:')); b.appendChild(el('code', '', c.raw ? t.bad : vimTokens(t.bad).map(tokenLabel).join(' '))); box.appendChild(b); box.appendChild(el('div', 'ex-ctx', 'write the right one')); }
  else box.appendChild(el('div', 'ex-q', t.want));
  if (EX.phase === 'task') {
    if (T.timer) { const ck = el('div', 'ex-clock'); ck.appendChild(el('i')); box.appendChild(ck); }
    if (c.raw) {
      const inp = el('input', 'ex-in');
      inp.value = EX.typed;
      for (const [a, v] of [['spellcheck', 'false'], ['autocomplete', 'off'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) inp.setAttribute(a, v);
      inp.placeholder = EX.hinted ? c.keys.split(' ')[0] + ' …' : '$';
      inp.oninput = () => { EX.typed = inp.value; };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); exSubmit(); } };
      box.appendChild(inp);
    } else {
      const kb = el('div', 'ex-keys');
      kb.tabIndex = 0;
      for (const tk of EX.keys) kb.appendChild(el('kbd', '', tokenLabel(tk)));
      if (!EX.keys.length) kb.appendChild(el('span', 'ph', EX.hinted ? 'starts with ' + tokenLabel(vimTokens(c.keys)[0]) : 'press the keys (' + (c.deck === 'tmux' ? 'ctrl+b, let go, then the key' : 'normal mode') + ')'));
      kb.onkeydown = e => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); exSubmit(); return; }
        if (e.key === 'Backspace') { e.preventDefault(); EX.keys.pop(); exRender(); return; }
        const tok = keyToken(e);
        if (!tok || tok === 'Dead' || e.key === 'Tab') return;
        e.preventDefault();
        if (EX.keys.length < 24) EX.keys.push(tok);
        exRender();
      };
      box.appendChild(kb);
      box.appendChild(el('div', 'ex-hint-s', 'backspace takes a key back · enter hands it in'));
    }
    const row = el('div', 'ex-row');
    const go = el('button', 'btn primary', 'hand in ⏎');
    go.onclick = () => exSubmit();
    row.appendChild(go);
    if (EX.hints > 0 && !EX.hinted) {
      const h = el('button', 'btn', '💡 hint' + (EX.hints < 99 ? ' (' + EX.hints + ' left)' : ''));
      h.title = 'shows how it starts. the card does not level up from this task';
      h.onclick = () => { EX.hints--; EX.hinted = true; exRender(); };
      row.appendChild(h);
    }
    const sk = el('button', 'btn', 'I do not know');
    sk.onclick = () => exSubmit(true);
    row.appendChild(sk);
    box.appendChild(row);
    card.appendChild(box);
    exStartTimer();
    return;
  }
  // feedback: right or wrong, the answer, why, and what you would see
  const r = EX.res[EX.res.length - 1], fb = el('div', 'ex-fb ' + (r.right ? 'ok' : 'bad'));
  fb.appendChild(el('b', '', r.right ? '✓ right' + (r.hinted ? ' (with a hint)' : '') : r.late ? '⏱️ time is up' : '✗ not quite'));
  if (!r.right && r.typed) { const y = el('div', 'ex-you'); y.appendChild(el('small', '', 'you wrote')); y.appendChild(el('code', '', r.typed)); fb.appendChild(y); }
  const a = el('div', 'ex-ans');
  a.appendChild(el('small', '', 'the answer'));
  a.appendChild(el('code', '', exShow(c)));
  fb.appendChild(a);
  if (c.desc) fb.appendChild(el('p', 'ex-why', '→ ' + c.desc + (t.kind === 'fix' && t.why ? ' · the broken one: ' + t.why : '')));
  if (t.see) { fb.appendChild(el('small', 'ex-see-l', 'what you would see')); fb.appendChild(el('pre', 'ex-out', t.see)); }
  box.appendChild(fb);
  const nx = el('button', 'btn primary ex-go', EX.i + 1 >= EX.tasks.length ? 'see the result ⏎' : 'next task ⏎');
  nx.onclick = exNext;
  box.appendChild(nx);
  card.appendChild(box);
}
function exDoneEl(card) {
  card.appendChild(el('div', 'ex-grade g' + EX.grade, EX.grade));
  card.appendChild(el('h2', '', EX.pct + '% · ' + (EX.passed ? 'passed! the next test is harder' : EX.pct >= 60 ? 'not bad. 85% passes' : 'that one was hard. the cards you missed come up more now')));
  if (EX.newBest) card.appendChild(el('div', 'run-unlock', '🏆 new best at ' + EX_TIERS[EX.tier].name + ': ' + EX.pct + '%'));
  // per subject
  const by = {};
  for (const r of EX.res) { const d = EX.parts[r.t.part].d, b = by[d] || (by[d] = [0, 0]); b[1]++; if (r.right) b[0]++; }
  const subj = el('div', 'ex-bars');
  for (const [d, [ok, n]] of Object.entries(by)) {
    const row = el('div', 'ex-bar');
    row.appendChild(el('span', 'l', SUBJ_ICO[d] + ' ' + SUBJ_NAME[d]));
    const b = el('span', 'b'), i = el('i');
    i.style.width = (ok / n * 100) + '%';
    b.appendChild(i);
    row.appendChild(b);
    row.appendChild(el('span', 'n', ok + '/' + n));
    subj.appendChild(row);
  }
  card.appendChild(subj);
  card.appendChild(el('p', 'muted small', '+' + EX.coins + ' 🪙 · +' + EX.insight + ' 🪞 insight · every card was graded like in a duel'));
  const miss = EX.res.filter(r => !r.right);
  if (miss.length) {
    const m = el('div', 'gm-q-mini');
    m.appendChild(document.createTextNode('to look at again: '));
    for (const r of miss.slice(0, 8)) { const b = el('button', 'btn small', exShow(r.t.c)); b.onclick = () => { exClose(); gmCardPage(r.t.c); }; m.appendChild(b); }
    card.appendChild(m);
  }
  // the cheat sheet: every story with every command, to do it for real
  const det = el('details', 'ex-real');
  det.appendChild(el('summary', '', '🖥️ do it for real: the stories with every command (try them in a real terminal)'));
  for (const p of EX.parts) {
    det.appendChild(el('div', 'ex-st-h', SUBJ_ICO[p.d] + ' ' + p.sc.title + ' · ' + p.sc.setting));
    det.appendChild(el('pre', 'ex-out', p.steps.map(x => (x.c ? exShow(x.c) : x.s[1]) + '   # ' + x.s[0]).join('\n')));
  }
  card.appendChild(det);
  const row = el('div', 'ex-row');
  const again = el('button', 'btn primary ex-go', '🧪 new test');
  again.onclick = () => { clearInterval(EX.tick); EX = null; exStart(); };
  row.appendChild(again);
  const cl = el('button', 'btn', 'close');
  cl.onclick = exClose;
  row.appendChild(cl);
  card.appendChild(row);
}
// the button on the map
function exMapBtn() {
  const lv = exLevel(), b = el('button', 'btn big ex-btn', '🧪 practical test · Lv ' + lv.L);
  b.title = EX_TIERS[lv.tier].name + ' tier · from ' + lv.good + ' good cards (level ' + EX_GOOD + '+) and ' + (exState().wins || 0) + ' tests passed. a test from real stories of every subject: you write the commands';
  b.disabled = lv.good < 3;
  if (b.disabled) b.title = 'level 3 cards up to ' + EX_GOOD + ' first (duels, the descent): the test only asks cards you know well';
  b.onclick = exStart;
  return b;
}
