// the rubber duck room: explain it out loud. self-explanation (chi et al.): saying in your own words what a
// command does and when you would use it builds the links that make a card usable, not only recallable.
// no typing: you talk to the duck, then the card shows its own answer and you judge yourself honestly.
// a self-judgement is weaker evidence than a written answer: "nailed it" counts as right with help,
// "no idea" brings the card back as revenge. three cards, the young ones and the ones you missed in this run first
const GM_DUCK_N = 3;
function gmDuckPick(R) {
  const miss = new Set((R.rep && R.rep.miss) || []);
  const cs = gmLevelPool(null).filter(c => c.w && !c.trap && !c.vs && !c.stmt);
  if (cs.length < 8) return [];
  const score = c => (miss.has(c.id) ? 3 : 0) + (gmBox(c) <= 2 ? 2 : 0) + Math.random() * 2;
  return cs.sort((a, b) => score(b) - score(a)).slice(0, GM_DUCK_N).map(c => c.id);
}
function gmDuckOpen(R, r) {
  if (!r.q || !r.q.length) r.q = gmDuckPick(R);
  if (!r.q.length) { r.d = true; renderLevels(); return; }
  r.k = r.k || { i: 0, nailed: 0 };
  const K = r.k;
  const old = document.querySelector('.dk-ov'); if (old) old.remove();
  const ov = el('div', 'dk-ov'), card = el('div', 'dk');
  ov.appendChild(card);
  document.body.appendChild(ov);
  let closed = false, shown = false, rate = null;
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (K.i >= r.q.length) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } return; }
    if (!shown && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); reveal(); return; }
    if (shown && rate && ['1', '2', '3'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); rate(+e.key); }
  };
  document.addEventListener('keydown', key, true);
  function close() { if (closed) return; closed = true; document.removeEventListener('keydown', key, true); ov.remove(); gmSave(); renderLevels(); }
  function draw() {
    card.textContent = ''; shown = false; rate = null;
    const duck = el('div', 'dk-duck', '🦆');
    card.appendChild(duck);
    if (K.i >= r.q.length) { finish(); return; }
    const c = gmDiveCard(gmCard(r.q[K.i]));
    card.appendChild(el('small', 'dk-k', 'card ' + (K.i + 1) + ' of ' + r.q.length + ' · explain it to the duck, out loud'));
    const shownK = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
    card.appendChild(c.quiz ? el('pre', 'du-out', c.quiz.code) : cmdWords(el('div', 'dk-cmd'), shownK, c.raw ? namesOf(c) : []));
    const qs = el('ol', 'dk-qs');
    qs.appendChild(el('li', '', c.quiz ? c.desc : 'What does it do, exactly?'));
    qs.appendChild(el('li', '', c.quiz ? 'Which rule in C explains your answer?' : 'When would you reach for it at work?'));
    card.appendChild(qs);
    const b = el('button', 'btn primary dk-go', 'I said it · show me ⏎');
    b.onclick = reveal;
    card.appendChild(b);
  }
  function reveal() {
    if (shown) return;
    shown = true;
    const c = gmDiveCard(gmCard(r.q[K.i]));
    card.querySelector('.dk-go').remove();
    const ans = el('div', 'dk-ans');
    const a1 = el('div'); a1.appendChild(el('small', '', c.quiz ? 'answer' : 'what it does')); a1.appendChild(el('p', '', c.quiz ? c.keys : sent(c.desc))); ans.appendChild(a1);
    const a2 = el('div'); a2.appendChild(el('small', '', c.quiz ? 'why' : 'when you use it')); a2.appendChild(el('p', '', sent(c.w))); ans.appendChild(a2);
    card.appendChild(ans);
    const row = el('div', 'dk-rate');
    const opts = [['🎯', 'nailed it', 'both, in my words'], ['🤏', 'partly', 'one of the two'], ['🫥', 'no idea', 'it comes back soon']];
    rate = n => {
      rate = null;
      if (n === 1) { K.nailed++; if (typeof gmGrade === 'function') gmGrade(c.id, true, true, false, false); gmRunPay(3); if (typeof gmRunXp === 'function') gmRunXp(R, 2); }
      else if (n === 3) { if (typeof gmGrade === 'function') gmGrade(c.id, false, false, false, false); R.revenge = (R.revenge || []).filter(z => z.id !== c.id).concat({ id: c.id, at: R.floor, st: 1, mf: R.floor }); }
      if (typeof sfx === 'function') sfx(n === 1 ? 'coin' : n === 2 ? 'pop' : 'miss');
      K.i++; gmSave();
      setTimeout(() => { if (!closed) draw(); }, 250);
    };
    opts.forEach(([ico, t, s], j) => { const b = el('button', 'dk-r r' + (j + 1)); b.appendChild(el('span', 'n', String(j + 1))); b.appendChild(el('b', '', ico + ' ' + t)); b.appendChild(el('small', '', s)); b.onclick = () => rate && rate(j + 1); row.appendChild(b); });
    card.appendChild(row);
  }
  function finish() {
    r.d = true;
    if (!K.paid && typeof gmQuest === 'function') gmQuest('room', 1);
    const all = K.nailed === r.q.length;
    if (all && !K.paid) { R.hp = Math.min(R.max, R.hp + 3); if (typeof gmTrophy === 'function') gmTrophy('duck3'); }
    K.paid = true;
    card.appendChild(el('h3', 'dk-end', all ? 'the duck is impressed' : 'quack. good talk'));
    card.appendChild(el('p', 'dk-p', all ? '+3 ❤️ · explaining it makes it yours' : 'the ones you could not explain come back as revenge in the next fight'));
    const b = el('button', 'btn primary', 'leave ⏎');
    b.onclick = close;
    card.appendChild(b);
    gmSave();
  }
  draw();
}
