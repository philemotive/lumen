// the oracle room: the other way round. everywhere else you get the task and give the command; the oracle shows
// a command and asks what it does. recall in both directions makes the link stronger, and the wrong answers are
// look-alikes from the same family (reset or restore?), so it trains telling them apart.
// picking is recognition, weaker evidence than writing: a right pick counts as "right with help" (fsrs hard).
// no damage here: it is a place to think. 5 of 5: healed a little and the oracle pays
const GM_ORACLE_N = 5;
function gmOraclePick() {
  const cs = gmLevelPool(null).filter(c => c.desc && !c.trap && !c.vs && !c.stmt);
  if (cs.length < 12) return [];
  // the ones about to fade first, then a few at random
  cs.sort((a, b) => gmReady(b) - gmReady(a));
  return shuffle(cs.slice(0, 12)).slice(0, GM_ORACLE_N).map(c => c.id);
}
// a piece of a command: what does -z do in tar -xzf? (the parts that carry meaning, not "git" or "the file")
const gmPartOk = (c, p, i) => p && p[0] && p[1] && p[1].length >= 6 && !/^(the file|the folder|a file|the name|version control)$/i.test(p[1]) && !/^(<C-b>|C-b|tmux|git|sudo)$/.test(p[0]) && !/^the prefix/i.test(p[1]) && !(i === 0 && c.raw && !/^-/.test(p[0])) && !(namesOf(c) || []).map(String).includes(p[0]);
function gmOraclePartPick(not) {
  const out = [];
  const cs = shuffle(gmLevelPool(null).filter(c => !gmDiveQuiz(c) && !c.trap && !c.vs && !not.includes(c.id) && typeof cardParts === 'function'));
  for (const c of cs) {
    const ps = cardParts(c).map((p, i) => [p, i]).filter(([p, i]) => gmPartOk(c, p, i));
    if (!ps.length) continue;
    out.push('p|' + c.id + '|' + pick(ps)[1]);
    if (out.length >= 2) break;
  }
  return out;
}
function gmOraclePartOpts(c, i) {
  const C = gmState(), part = cardParts(c)[i], flag = /^-/.test(part[0]);
  const pool = [];
  for (const id of C.intro) { const o = gmCard(id); if (!o || o === c || o.deck !== c.deck || typeof cardParts !== 'function') continue; cardParts(o).forEach((p, j) => { if (gmPartOk(o, p, j) && p[1] !== part[1]) pool.push(p); }); }
  // own other parts first (the flags next to it), then the same kind (flag for a flag)
  const mine = cardParts(c).filter((p, j) => j !== i && gmPartOk(c, p, j) && p[1] !== part[1]);
  const same = shuffle(pool.filter(p => /^-/.test(p[0]) === flag)), other = shuffle(pool.filter(p => /^-/.test(p[0]) !== flag));
  const seen = new Set([part[1]]), wrong = [];
  for (const p of shuffle(mine).concat(same, other)) { if (seen.has(p[1])) continue; seen.add(p[1]); wrong.push(p[1]); if (wrong.length >= 2) break; }
  return shuffle([{ t: part[1], ok: true }].concat(wrong.map(t => ({ t, ok: false }))));
}
function gmOracleOptions(c) {
  const C = gmState(), first = String(c.keys).split(/\s+/)[0];
  const same = C.intro.map(id => gmCard(id)).filter(x => x && x !== c && x.deck === c.deck && x.desc && !x.trap && !x.vs && sent(x.desc) !== sent(c.desc));
  const fam = shuffle(same.filter(x => String(x.keys).split(/\s+/)[0] === first));
  const rest = shuffle(same.filter(x => !fam.includes(x)));
  const wrong = fam.concat(rest).slice(0, 2);
  return shuffle([c].concat(wrong)).map(o => ({ t: gmOracleMask(o), ok: o === c }));
}
// the names of a card (files, branches, words) would give the answer away by matching words: masked
function gmOracleMask(o) {
  let t = sent(o.desc);
  const ns = (typeof namesOf === 'function' ? namesOf(o) : []).map(String).filter(n => n.length >= 2).sort((a, b) => b.length - a.length);
  for (const n of ns) t = t.split(n).join('…');
  return t;
}
function gmOracleQ(q) { q = String(q); if (q.startsWith('p|')) { const k = q.lastIndexOf('|'), id = q.slice(2, k), i = +q.slice(k + 1); const c = gmCard(id); return { c, i, part: cardParts(c)[i] }; } return { c: gmCard(q) }; }
function gmOracleOpen(R, r) {
  if (!r.q || !r.q.length) { const ids = gmOraclePick(); const ps = ids.length ? gmOraclePartPick(ids) : []; r.q = shuffle(ids.slice(0, GM_ORACLE_N - ps.length).concat(ps)); }
  if (!r.q.length) { r.d = true; renderLevels(); return; }
  r.o = r.o || { i: 0, ok: 0 };
  const O = r.o;
  const old = document.querySelector('.or-ov'); if (old) old.remove();
  const ov = el('div', 'or-ov'), card = el('div', 'or');
  ov.appendChild(card);
  document.body.appendChild(ov);
  let closed = false, opts = [], busy = false;
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    const n = +e.key;
    if (n >= 1 && n <= opts.length && !busy) { e.preventDefault(); e.stopPropagation(); answer(n - 1); }
    else if (e.key === 'Enter' && O.i >= r.q.length) { e.preventDefault(); e.stopPropagation(); close(); }
  };
  document.addEventListener('keydown', key, true);
  function close() { if (closed) return; closed = true; document.removeEventListener('keydown', key, true); ov.remove(); gmSave(); renderLevels(); }
  function draw() {
    card.textContent = '';
    card.appendChild(el('div', 'or-eye', '🔮'));
    const dots = el('div', 'or-dots');
    r.q.forEach((_, j) => dots.appendChild(el('i', j < O.i ? (O.res && O.res[j] ? 'ok' : 'bad') : j === O.i ? 'now' : '')));
    card.appendChild(dots);
    if (O.i >= r.q.length) { finish(); return; }
    const q = gmOracleQ(r.q[O.i]), c = gmDiveCard(q.c);
    card.appendChild(el('small', 'or-k', c.quiz ? c.desc : q.part ? 'the oracle asks: in this command, what does the marked piece do?' : 'the oracle asks: what does this do?'));
    const shown = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
    const cmdEl = cmdWords(el('div', 'or-cmd'), shown, c.raw && !q.part ? namesOf(c) : []);
    if (q.part) { cmdEl.textContent = ''; const at = shown.indexOf(q.part[0]); if (at >= 0) { cmdEl.appendChild(document.createTextNode(shown.slice(0, at))); cmdEl.appendChild(el('mark', 'or-mark', q.part[0])); cmdEl.appendChild(document.createTextNode(shown.slice(at + q.part[0].length))); } else { cmdEl.textContent = shown; cmdEl.appendChild(el('mark', 'or-mark', ' ' + q.part[0])); } }
    card.appendChild(c.quiz ? el('pre', 'du-out', c.quiz.code) : cmdEl);
    card.appendChild(el('span', 'du-subj sj-' + c.deck, SUBJ_ICO[c.deck] + ' ' + SUBJ_NAME[c.deck]));
    opts = c.quiz ? gmDiveOptions(c).map(o => ({ t: o.keys, ok: o === c })) : q.part ? gmOraclePartOpts(c, q.i) : gmOracleOptions(c);
    const list = el('div', 'or-opts');
    opts.forEach((o, j) => {
      const b = el('button', 'or-o');
      b.appendChild(el('span', 'n', String(j + 1)));
      b.appendChild(el('span', 't', o.t));
      b.onclick = () => { if (!busy) answer(j); };
      list.appendChild(b);
    });
    card.appendChild(list);
  }
  function answer(j) {
    const c = gmOracleQ(r.q[O.i]).c, ok = !!opts[j].ok;
    busy = true;
    O.res = O.res || [];
    O.res[O.i] = ok;
    if (ok) O.ok++;
    if (typeof gmGrade === 'function') gmGrade(c.id, ok, true, false, false);
    if (ok) { gmRunPay(3); if (typeof gmRunXp === 'function') gmRunXp(R, 2); }
    else R.revenge = (R.revenge || []).filter(z => z.id !== c.id).concat({ id: c.id, at: R.floor, st: 1, mf: R.floor });
    const bs = card.querySelectorAll('.or-o');
    bs.forEach((b, k) => { if (opts[k].ok) b.classList.add('right'); else if (k === j) b.classList.add('wrong'); else b.classList.add('dim'); });
    if (typeof sfx === 'function') sfx(ok ? 'coin' : 'miss');
    gmSave();
    setTimeout(() => { busy = false; O.i++; if (!closed) draw(); }, ok ? 800 : 1900);
  }
  function finish() {
    r.d = true;
    if (!O.paid && typeof gmQuest === 'function') gmQuest('room', 1);
    const all = O.ok === r.q.length;
    if (all && !O.paid) { R.hp = Math.min(R.max, R.hp + 4); gmRunPay(10); if (typeof gmTrophy === 'function') gmTrophy('oracle5'); }
    O.paid = true;
    card.appendChild(el('h3', 'or-end', all ? '✨ the oracle is pleased' : O.ok + ' of ' + r.q.length + ' seen true'));
    card.appendChild(el('p', 'or-p', all ? '+4 ❤️ +10 🪙 · every answer counted for its card' : 'the ones you missed come back as revenge in the next fight'));
    const b = el('button', 'btn primary', 'leave ⏎');
    b.onclick = close;
    card.appendChild(b);
    if (typeof sfx === 'function') sfx(all ? 'win' : 'star');
    gmSave();
  }
  draw();
}
