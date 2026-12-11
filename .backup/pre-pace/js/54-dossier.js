// the dossier of a card: everything about it, as answers to the questions you ask when a command is new.
// it opens from your focus list (📌), where you go to think about a card: what, why, when, how, what you see and
// how to read it, the same tool for other jobs, what it is not, how to remember it, every word and abbreviation,
// and how to try it now in your own terminal. built from what the game knows about every card (concepts, use
// cases, pieces, outputs, mistakes, look-alikes, versus rules, memory hooks) and the glossary (55-glossary.js)
// abbreviations in a text: the long form in brackets, the first time each one appears in the dossier
function gmAbbrText(text, seen) {
  if (!text || typeof GM_ABBR === 'undefined') return text || '';
  let t = String(text);
  for (const [k, v] of Object.entries(GM_ABBR)) {
    if (v[2] === 'cmd' || !v[0] || seen.has(k)) continue;
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // already in brackets: (MX) becomes (MX = Mail eXchanger)
    const inBr = new RegExp('\\((' + esc + ')\\)');
    if (inBr.test(t)) { t = t.replace(inBr, '($1 = ' + v[0] + ')'); seen.add(k); continue; }
    const re = new RegExp('(^|[^\\w./-])(' + esc + ')(?![\\w-])(?!\\s*\\()');
    if (re.test(t)) { t = t.replace(re, '$1$2 (' + v[0] + ')'); seen.add(k); }
  }
  return t;
}
// every glossary word a card uses: from the command and the output (all of them), from the texts (the long ones)
function gmAbbrOf(c, prose) {
  if (typeof GM_ABBR === 'undefined') return [];
  const code = [c.keys, c.m || ''].join('\n'), out = [];
  const dns = /^(dig|host|nslookup)\b/.test(c.keys);
  for (const [k, v] of Object.entries(GM_ABBR)) {
    if ((k === 'A' || k === 'IN') && !dns) continue;
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const inCode = new RegExp('(^|[^\\w-])' + esc + '(?![\\w-])').test(code);
    const inProse = v[2] !== 'cmd' && new RegExp('(^|[^\\w./-])' + esc + '(?![\\w-])').test(prose);
    if (inCode || inProse) out.push([k, v[0], v[1]]);
  }
  return out;
}
// the same tool for other jobs: dig, dig +short, dig MX, dig -x … side by side
const gmToolHead = k => { const w = String(k).trim().split(/\s+/); return /^(git|tmux|sudo|brew|networksetup|docker)$/.test(w[0]) && w[1] ? w[0] + ' ' + w[1].replace(/^-.*/, '') : w[0]; };
function gmSiblings(c) {
  if (!c.raw || !DECKS[c.deck]) return [];
  const h = gmToolHead(c.keys);
  return DECKS[c.deck].cards.filter(x => !x.own && x !== c && x.raw && gmToolHead(x.keys) === h && x.keys !== c.keys).slice(0, 8);
}
function gmDossierEl(c) {
  const box = el('div', 'dos'), seen = new Set(), A = t => gmAbbrText(t, seen);
  const head = el('div', 'dos-h');
  head.appendChild(el('span', 'du-subj sj-' + c.deck, (SUBJ_ICO[c.deck] || '') + ' ' + (SUBJ_NAME[c.deck] || c.deck)));
  const shown = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
  head.appendChild(cmdWords(el('div', 'dos-cmd'), shown, c.raw ? namesOf(c) : []));
  box.appendChild(head);
  const sec = (ico, q, cls) => { const s = el('section', 'dos-s ' + (cls || '')); s.appendChild(el('h4', '', ico + ' ' + q)); box.appendChild(s); return s; };
  const p = (s, t, cls) => { if (t) s.appendChild(el('p', cls || '', A(t))); };
  const idea = typeof conceptOf === 'function' ? conceptOf(c) : null;
  // what
  p(sec('🎯', 'what it does', 'what'), sent(c.desc));
  // why: the idea behind its topic
  if (idea && (idea.idea || idea.rule)) { const s = sec('🌍', 'why it exists: the background', 'why'); p(s, idea.idea); if (idea.rule) p(s, '💡 ' + idea.rule, 'dos-rule'); }
  // when
  if (c.w) p(sec('🕐', 'when you use it', 'when'), sent(c.w));
  // in real life: a real moment at work, what you look for, what you do next (56-reallife.js)
  { const rl = typeof gmRealEl === 'function' ? gmRealEl(c, A) : null; if (rl) sec('🏢', 'in real life: when you need it and what you do with it', 'life').appendChild(rl); }
  // how: piece by piece, every short name with its long form
  const parts = typeof cardParts === 'function' ? cardParts(c) : (c.parts || []);
  if (parts && parts.length) {
    const s = sec('🔧', 'how: piece by piece', 'how');
    const g = el('div', 'dos-parts');
    for (const [k, t] of parts) {
      const r = el('div'); r.appendChild(el('code', '', k));
      const ab = typeof GM_ABBR !== 'undefined' ? GM_ABBR[k] || GM_ABBR[String(k).replace(/^-+/, '')] : null;
      const long = ab && ab[0] && !String(t).toLowerCase().includes(ab[0].toLowerCase()) ? '(' + ab[0] + ') ' : '';
      r.appendChild(el('span', '', long + A(t)));
      g.appendChild(r);
    }
    s.appendChild(g);
  }
  // what you see, and how to read it
  const hap = typeof gmHappens === 'function' ? gmHappens(c) : null;
  if (hap) sec('▶', 'what you see', 'see').appendChild(hap);
  const rd = typeof gmReadOf === 'function' ? gmReadOf(c) : null;
  if (rd) {
    const s = sec('🔍', 'reading the output, piece by piece', 'read');
    const g = el('div', 'dos-parts read');
    for (const [k, t] of rd) { const r = el('div'); r.appendChild(el('code', '', k)); r.appendChild(el('span', '', A(t))); g.appendChild(r); }
    s.appendChild(g);
  }
  // the same tool, other jobs: what is the difference, when do I take which
  const sib = gmSiblings(c);
  if (sib.length) {
    const s = sec('🔀', 'the same tool, other jobs: what is the difference', 'sib');
    s.appendChild(el('p', 'dos-sub', 'the part that differs from ' + c.keys + ' is marked. ✓ = in your deck'));
    const mine = new Set(String(c.keys).split(/\s+/)), C = gmState();
    const t = el('div', 'dos-sib');
    { const r = el('div', 'me'); const k = el('code'); k.textContent = c.keys; r.appendChild(k); r.appendChild(el('span', 'w', A(sent(c.desc)))); r.appendChild(el('span', 'u', c.w ? A(sent(c.w)) : '')); t.appendChild(r); }
    for (const x of sib) {
      const r = el('div'), k = el('code');
      for (const [i, tok] of String(x.keys).split(/\s+/).entries()) { if (i) k.appendChild(document.createTextNode(' ')); k.appendChild(mine.has(tok) ? document.createTextNode(tok) : el('mark', '', tok)); }
      if (C.intro.includes(x.id)) k.appendChild(el('i', 'own', ' ✓'));
      r.appendChild(k);
      r.appendChild(el('span', 'w', A(sent(x.desc))));
      r.appendChild(el('span', 'u', x.w ? A(sent(x.w)) : ''));
      t.appendChild(r);
    }
    s.appendChild(t);
  }
  // what it is not: the mistakes, the look-alikes, the versus rules
  const keep = typeof GM_KEEP !== 'undefined' ? GM_KEEP[c.keys] : null;
  const mis = typeof gmMistakes === 'function' ? gmMistakes(c) : { twists: [], alike: null };
  const vs = typeof GM_VS !== 'undefined' ? GM_VS.filter(v => v[2].some(i => i[0] === c.keys || (c.keys.startsWith(i[0] + ' ') && i[0].includes(' ')))) : [];
  if (keep || mis.twists.length || mis.alike || vs.length) {
    const s = sec('🚫', 'what it is not: watch out', 'not');
    if (keep) p(s, keep, 'dos-keep');
    for (const t of mis.twists.slice(0, 3)) { const r = el('div', 'dos-mis'); r.appendChild(el('span', 'x', '✗')); r.appendChild(el('code', '', t.keys)); r.appendChild(el('span', '', A(t.why || (t.desc ? 'does something else: ' + sent(t.desc) : 'one piece is wrong')))); s.appendChild(r); }
    if (mis.alike) { const r = el('div', 'dos-mis'); r.appendChild(el('span', 'x', '≠')); r.appendChild(el('code', '', mis.alike.keys)); r.appendChild(el('span', '', A('a different command: ' + sent(mis.alike.desc)))); s.appendChild(r); }
    for (const v of vs) {
      const r = el('div', 'dos-vs');
      r.appendChild(el('b', '', '⚖️ ' + v[2].map(i => i[0]).join(' vs ')));
      for (const [k, t] of v[2]) { const x = el('div', k === c.keys || c.keys.startsWith(k + ' ') ? 'me' : ''); x.appendChild(el('code', '', k)); x.appendChild(el('span', '', A(t))); r.appendChild(x); }
      if (v[3]) p(r, '💡 ' + v[3], 'dos-rule');
      if (v[4]) p(r, v[4], 'dos-keep');
      s.appendChild(r);
    }
  }
  // remember it
  const mn = typeof GM_MNEMO !== 'undefined' ? GM_MNEMO[c.keys] : null;
  if (mn && (mn.hook || mn.think)) { const s = sec('🧠', 'remember it', 'mem'); if (mn.hook) p(s, mn.hook); if (mn.think) p(s, '🤔 ask yourself: ' + mn.think, 'dos-q'); }
  // every word and abbreviation of this card
  const prose = [c.desc, c.w, idea && idea.idea, idea && idea.rule, keep].concat(parts.map(x => x[1])).filter(Boolean).join('\n');
  const ab = gmAbbrOf(c, prose);
  if (ab.length) {
    const s = sec('🔤', 'words and abbreviations', 'abbr');
    const g = el('div', 'dos-abbr');
    for (const [k, long, what] of ab) { const r = el('div'); r.appendChild(el('code', '', k)); const t = el('span'); if (long) t.appendChild(el('b', '', long)); t.appendChild(document.createTextNode((long ? ': ' : '') + what)); r.appendChild(t); g.appendChild(r); }
    s.appendChild(g);
  }
  // try it now
  const tr = typeof tryRecipe === 'function' ? tryRecipe(c) : null;
  if (tr && tr.steps && tr.steps.length && c.deck !== 'nvim') {
    const s = sec('🧪', 'try it now in your terminal', 'try');
    const ol = el('ol', 'dos-try');
    for (const [cmd, note] of tr.steps) { const li = el('li'); li.appendChild(el('code', '', cmd)); if (note) li.appendChild(el('pre', '', note)); ol.appendChild(li); }
    s.appendChild(ol);
    if (tr.note) p(s, tr.note, 'dos-keep');
  }
  // your own words: explaining it yourself is what makes it stick
  if (typeof gmSetNote === 'function') {
    const s = sec('✍️', 'in your own words', 'note');
    const ta = el('textarea', 'dos-note');
    ta.value = typeof gmNote === 'function' ? gmNote(c) : '';
    ta.placeholder = 'what does it do, and when would you use it? one or two sentences, your words. it shows up when the card is hard for you';
    ta.maxLength = 400;
    const st = el('small', 'dos-saved', '');
    ta.oninput = () => { clearTimeout(ta._t); ta._t = setTimeout(() => { gmSetNote(c, ta.value); st.textContent = '✓ saved'; }, 500); };
    ta.onkeydown = e => e.stopPropagation();
    s.appendChild(ta); s.appendChild(st);
  }
  return box;
}
function gmDossierOpen(c) {
  const old = document.querySelector('.dos-ov'); if (old) old.remove();
  const ov = el('div', 'gm-ov dos-ov'), card = el('div', 'gm-ov-card dos-card');
  const x = el('button', 'cp-x', '×');
  const close = () => { document.removeEventListener('keydown', key, true); ov.remove(); };
  x.onclick = close;
  card.appendChild(x);
  card.appendChild(gmDossierEl(c));
  const row = el('div', 'in-actions');
  const pg = el('button', 'btn', '📚 the card page');
  pg.onclick = () => { close(); gmCardPage(c); };
  row.appendChild(pg);
  card.appendChild(row);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) close(); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  document.body.appendChild(ov);
}
