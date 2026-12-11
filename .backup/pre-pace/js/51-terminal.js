// the terminal room: a real job in several steps (missions.js), on the map of the descent. learning: transfer.
// a card from memory is one thing, knowing which command comes next in a real task is the skill you need at
// work. every step is written from memory and counts as a review of its card. a step whose card you do not have
// yet runs by itself and shows you the command, so you meet it in its context before it is yours
//   a step right   +4 🪙 and run xp. wrong: −1 ❤️ and the right command (it comes back as a revenge card)
//   all right      an item on top
const GM_TERM_MIN = 0.6;   // at least this share of the steps you type must be cards you have

function gmTermCardOf(step) {
  const [, deck, keys] = step;
  if (!deck) return null;
  if (!gmTermCardOf.cache) { gmTermCardOf.cache = {}; for (const c of gmPool()) gmTermCardOf.cache[c.deck + '|' + c.keys] = c; }
  return gmTermCardOf.cache[deck + '|' + keys] || null;
}
// the missions that fit your deck now (enough of their steps are cards you have)
function gmTermMissions() {
  const C = gmState(), own = new Set(C.intro), out = [];
  for (const m of window.TA_MISSIONS || []) {
    const st = m.steps.filter(s => s[1]), have = st.filter(s => { const c = gmTermCardOf(s); return c && own.has(c.id); }).length;
    if (st.length && have / st.length >= GM_TERM_MIN && have >= 3) out.push(m.id);
  }
  return out;
}
const gmTermById = id => (window.TA_MISSIONS || []).find(m => m.id === id);

function gmTermOk(c, step, typed) {
  typed = String(typed || '').trim();
  if (!typed) return false;
  if (c && c.raw) return gmWrittenOk(c, typed);
  // keys (nvim, tmux): written as text. :wq and :wq<CR> both count, spaces do not matter
  const norm = s => String(s).replace(/<CR>$/i, '').replace(/\s+/g, '');
  return norm(typed) === norm(step[2]) || (c && (c.altKeys || []).some(k => norm(k) === norm(typed)));
}

function gmTermOpen(R, r) {
  const m = gmTermById(r.mission);
  if (!m) { r.d = true; renderLevels(); return; }
  const C = gmState(), own = new Set(C.intro);
  r.tm = r.tm || { i: 0, res: [] };
  const T = r.tm;
  const old = document.querySelector('.tm-ov'); if (old) old.remove();
  const ov = el('div', 'tm-ov'), win = el('div', 'tm');
  const bar = el('div', 'tm-bar');
  bar.appendChild(el('i', 'r')); bar.appendChild(el('i', 'y')); bar.appendChild(el('i', 'g'));
  bar.appendChild(el('span', '', '💻 ' + m.title));
  const x = el('button', 'tm-x', '×'); x.title = 'leave (the room waits, your progress too)'; x.onclick = () => close();
  bar.appendChild(x);
  win.appendChild(bar);
  const body = el('div', 'tm-body');
  win.appendChild(body);
  ov.appendChild(win);
  document.body.appendChild(ov);
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  let closed = false, k2 = null;
  function close() { if (closed) return; closed = true; document.removeEventListener('keydown', key, true); if (k2) document.removeEventListener('keydown', k2, true); ov.remove(); gmSave(); renderLevels(); }
  const line = (cls, txt) => { const d = el('div', 'tm-l ' + cls); d.textContent = txt; body.appendChild(d); return d; };
  const shown = step => { const c = gmTermCardOf(step), k = String(step[2]); return c && c.deck === 'tmux' && !c.raw ? k.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : k.replace(/<CR>/g, ' ⏎').replace(/<Esc>/g, ' Esc'); };
  const ps = step => (step[1] === 'nvim' ? 'nvim › ' : step[1] === 'tmux' ? 'tmux › ' : '$ ');
  function draw() {
    body.textContent = '';
    line('story', m.story);
    m.steps.forEach((s, j) => {
      if (j > T.i) return;
      const res = T.res[j];
      if (j < T.i) {
        line('tm-goal done', '# ' + s[0]);
        const d = line('cmd ' + (res === 'ok' ? 'ok' : res === 'auto' ? 'auto' : res === 'new' ? 'new' : 'bad'), ps(s) + shown(s));
        if (res === 'bad') d.appendChild(el('span', 'tm-tag', '✗ that was it'));
        if (res === 'new') d.appendChild(el('span', 'tm-tag new', '✨ new to you'));
        if (res === 'ok') d.appendChild(el('span', 'tm-tag ok', '✓'));
      }
    });
    if (T.i >= m.steps.length) { finish(); return; }
    const s = m.steps[T.i], c = gmTermCardOf(s);
    line('tm-goal now', '# ' + s[0]);
    // the app does it (opening a file), or a card you do not have yet: shown, not asked
    if (!s[1] || !c || !own.has(c.id)) {
      T.res[T.i] = s[1] ? 'new' : 'auto';
      const d = line('cmd typing', ps(s) + shown(s));
      d.style.setProperty('--n', String(shown(s)).length + 2);
      setTimeout(() => { if (closed) return; T.i++; draw(); }, s[1] ? 1500 : 800);
      return;
    }
    const row = el('div', 'tm-in-row');
    row.appendChild(el('span', 'tm-ps', s[1] === 'nvim' ? 'nvim ›' : s[1] === 'tmux' ? 'tmux ›' : '$'));
    const inp = el('input', 'tm-in');
    for (const [k, v] of [['spellcheck', 'false'], ['autocomplete', 'off'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) inp.setAttribute(k, v);
    inp.placeholder = s[1] === 'nvim' ? 'the keys, like dd or :wq' : s[1] === 'tmux' ? 'the keys, like C-b d' : 'the command';
    inp.onkeydown = e => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); e.stopPropagation();
      if (!inp.value.trim()) return;
      const ok = gmTermOk(c, s, inp.value);
      T.res[T.i] = ok ? 'ok' : 'bad';
      if (typeof gmGrade === 'function') gmGrade(c.id, ok, false, false, true);
      if (ok) { gmRunPay(4); if (typeof gmRunXp === 'function') gmRunXp(R, 3); if (typeof sfx === 'function') sfx('coin'); }
      else {
        R.hp = Math.max(1, R.hp - 1);
        R.revenge = (R.revenge || []).filter(z => z.id !== c.id).concat({ id: c.id, at: R.floor, st: 1, mf: R.floor });
        if (typeof sfx === 'function') sfx('miss');
      }
      T.i++;
      gmSave();
      draw();
    };
    row.appendChild(inp);
    body.appendChild(row);
    body.scrollTop = body.scrollHeight;
    setTimeout(() => inp.focus(), 30);
  }
  function finish() {
    const typed = T.res.filter(v => v === 'ok' || v === 'bad').length, right = T.res.filter(v => v === 'ok').length;
    r.d = true;
    if (!T.paid && typeof gmQuest === 'function') gmQuest('room', 1);
    const sum = el('div', 'tm-sum');
    sum.appendChild(el('b', '', right === typed ? '✓ job done. clean.' : '✓ job done · ' + right + ' of ' + typed + ' from memory'));
    const got = [];
    if (right === typed && typed >= 3 && !T.paid && typeof gmTrophy === 'function') gmTrophy('termClean');
    if (right === typed && typed >= 3 && !T.paid) { const k = gmRunGain(R, gmRunItem(R, null)); got.push(GM_RELICS[k][0] + ' ' + GM_RELICS[k][1]); T.item = k; }
    T.paid = true;
    sum.appendChild(el('span', '', got.length ? 'flawless: ' + got.join(' ') : 'every step you wrote counted as a review of its card'));
    const go = el('button', 'btn primary', 'back to the map ⏎');
    go.onclick = () => { close(); if (T.item) setTimeout(() => gmItemGet(T.item, '💻 the job paid'), 200); };
    sum.appendChild(go);
    body.appendChild(sum);
    body.scrollTop = body.scrollHeight;
    k2 = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go.click(); } };
    document.addEventListener('keydown', k2, true);
    if (typeof sfx === 'function') sfx(right === typed ? 'win' : 'star');
    gmSave();
  }
  draw();
}
