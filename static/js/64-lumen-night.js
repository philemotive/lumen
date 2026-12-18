// BEFORE SLEEP: a short last round in the evening, and the same cards once more after the night.
// Why it is built like this:
//   evening, sleep, morning   two sessions with a night between them needed half the practice and lasted longer
//                             (Mazza et al. 2016, Psychological Science)
//   recall, not reading       every card is answered from memory; a miss shows the answer and comes back after a few others
//   once right is enough      more right answers in one evening add little; meeting the card again on another day adds a lot
//                             (Rawson, Vaughn, Walsh, Dunlosky 2018: successive relearning)
//   calm                      no hearts, points, clock or music, and warm dark colours: the round must not wake you up
// What it does not claim: that the last minutes before bed beat every other hour. Studies disagree about that.
// The rules are pure and tested (tests/lumen-night.test.cjs); mount() shows the screens. State: lumen.night, lumen.nights.
'use strict';
const LumenNight = (() => {
  const CARDS = 10, MIN = 3, FRESH = 3, GAP = 3, TRIES = 3;
  const HOUR = 36e5, DAYTIME = 18 * HOUR, WAIT = 4 * HOUR, KEEP = 72 * HOUR;
  const shuffle = (a, r) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // the subjects take turns, as far as they can
  function mix(list) {
    const rest = list.slice(), out = [];
    while (rest.length) {
      const i = rest.findIndex(c => c.deck !== out[out.length - 1]?.deck);
      out.push(rest.splice(Math.max(0, i), 1)[0]);
    }
    return out;
  }
  // what a night can do most for: missed today, then learned today, then shaky, then due, then the least stable.
  // cands: [{ id, deck, key, missed, young, ready, s }], fresh: cards never seen, at most FRESH of them
  function pick(cands, fresh = [], r = Math.random) {
    const level = c => (c.missed ? 0 : c.young ? 1 : c.s < 1 ? 2 : c.ready >= 1 ? 3 : 4);
    const seen = new Set(), one = c => !seen.has(c.key) && seen.add(c.key);   // two cards with the same answer give each other away
    const first = fresh.filter(one).slice(0, FRESH);
    const rest = shuffle(cands, r).sort((a, b) => level(a) - level(b) || (level(a) === 4 ? a.s - b.s : 0)).filter(one).slice(0, CARDS - first.length);
    return { ids: first.concat(mix(shuffle(rest, r))).map(c => c.id), fresh: first.map(c => c.id) };
  }
  // ---- a round. phase: teach (copy a new card), ask, show (the answer), again (type it, not counted), over
  function start(kind, ids, fresh = []) {
    const x = { kind, ids: ids.slice(), queue: ids.map(id => ({ id })), teach: new Set(fresh), first: {}, tries: {}, done: [], left: [], phase: '' };
    return step(x);
  }
  function step(x) {
    const q = x.queue[0];
    x.phase = !q ? 'over' : x.teach.has(q.id) ? 'teach' : 'ask';
    return x;
  }
  // back into the round, a few cards later. Too few left: cards that were already right fill the gap
  function later(x) {
    const q = x.queue.shift();
    const spare = x.done.filter(id => id !== q.id && !x.queue.some(o => o.id === id));
    while (x.queue.length < GAP - 1 && spare.length) x.queue.push({ id: spare.shift(), fill: true });
    x.queue.splice(Math.min(GAP, x.queue.length), 0, q);
    return step(x);
  }
  function answer(x, ok) {
    const q = x.queue[0];
    if (!q) return x;
    if (x.phase === 'teach') {
      if (!ok) return x;
      x.teach.delete(q.id);
      return later(x);
    }
    if (x.phase === 'again') {
      if (!ok) return x;
      if (q.fill) { x.queue.shift(); return step(x); }
      if (x.tries[q.id] < TRIES) return later(x);
      x.left.push(x.queue.shift().id);   // enough for tonight: the next meeting does more than a fourth try
      return step(x);
    }
    if (x.phase !== 'ask') return x;
    if (!q.fill) {
      x.tries[q.id] = (x.tries[q.id] || 0) + 1;
      if (!(q.id in x.first)) x.first[q.id] = ok;
    }
    if (!ok) { x.phase = 'show'; return x; }
    x.queue.shift();
    if (!q.fill) x.done.push(q.id);
    return step(x);
  }
  const read = x => { if (x.phase === 'show') x.phase = 'again'; return x; };
  const met = x => x.ids.filter(id => id in x.first);
  // ---- the books. night: the last evening { at, ids }, nights: all mornings { n, kept, of }
  function closeEvening(S, x, now) {
    const ids = met(x);
    if (ids.length) S.night = { at: now, ids };
    return ids;
  }
  function closeMorning(S, x) {
    const ids = met(x), kept = ids.filter(id => x.first[id]).length;
    if (!ids.length) return null;
    const N = (S.nights ||= { n: 0, kept: 0, of: 0 }), rest = (S.night?.ids || []).filter(id => !ids.includes(id));
    if (!S.night?.seen) N.n++;   // a check in two parts is still one night
    N.kept += kept;
    N.of += ids.length;
    (S.mornings ||= []).push({ at: Date.now(), kept, of: ids.length });   // the stats page
    if (rest.length) Object.assign(S.night, { ids: rest, seen: true }); else S.night = null;
    return { kept, of: ids.length };
  }
  // the cards of the morning check, or null: no evening, no night yet, or too long ago
  function waiting(S, now) {
    const N = S.night;
    if (!N?.ids?.length || now - N.at < WAIT) return null;
    return now - N.at > KEEP ? null : N.ids;
  }
  const evening = h => h >= 20 || h < 4;

  /* ---------------------------------------------------------------- the screens */
  function mount(h) {
    const { el, btn, micro, sheet, closeSheet } = h;
    const S = () => h.state();
    const todayMiss = id => Date.now() - (S().slips?.[id] || 0) < DAYTIME;
    function plan() {
      const last = S().log, lately = last && Date.now() - last.at < DAYTIME ? last.stats.miss || [] : [];
      const all = h.pool(), info = c => {
        const m = h.mem(c.id);
        return { id: c.id, deck: c.deck, key: h.key(c), missed: todayMiss(c.id) || lately.includes(c.id),
          young: !!m && (!!m.lrn || (m.sp === 0 && Date.now() - m.t < DAYTIME)), ready: h.ready(c), s: m ? m.s : 9 };
      };
      return pick(all.filter(c => !h.unseen(c)).map(info), h.fresh(FRESH).map(info));
    }
    const ready = () => (waiting(S(), Date.now()) || []).filter(id => h.card(id));
    function openEvening() {
      const p = plan();
      if (p.ids.length < MIN) return h.say('Play a dive first. Then there is something to take to sleep.');
      sheet('night', (card, close) => {
        card.append(micro('Before sleep'), el('h2', '', 'The last round for today'),
          el('p', '', p.ids.length + ' cards, about ' + Math.max(3, Math.round(p.ids.length * 0.5)) + ' minutes. First what you missed today, then what is still new or shaky.' +
            (p.fresh.length ? ' ' + p.fresh.length + (p.fresh.length === 1 ? ' of them is' : ' of them are') + ' completely new.' : '')),
          el('p', '', 'Answer from memory and take your time. There are no hearts, no points and no clock. In the morning you get the same cards once more.'));
        const row = el('div', 'lm-row');
        row.append(btn('Begin', () => play(start('evening', p.ids, p.fresh)), 'lm-primary', 'moon', 'Enter'), btn('Not now', close, 'lm-ghost', null, 'Esc'));
        card.append(row);
      });
      h.overlay().enter = () => play(start('evening', p.ids, p.fresh));
    }
    function openMorning() {
      const ids = ready();
      if (ids.length) play(start('morning', shuffle(ids, Math.random)));
    }
    function play(x) {
      let typed = '', bad = false, lock = false, q = null, closed = false;
      const end = () => { closed = true; finish(x); };
      const begin = () => { if (closed) return; typed = ''; bad = false; lock = false; if (x.phase === 'over') return end(); q = h.question(x.queue[0].id, x.phase === 'teach'); draw(); };
      const draw = () => {
        sheet('night' + (x.kind === 'morning' ? ' morning' : ''), card => {
          const n = x.done.length + x.left.length;
          card.append(micro((x.kind === 'morning' ? 'Morning check' : 'Before sleep') + '  ·  ' + Math.min(n + 1, x.ids.length) + ' of ' + x.ids.length));
          const pips = el('div', 'lm-ev-pips');
          x.ids.forEach((_, i) => pips.append(el('i', i < n ? 'done' : i === n ? 'now' : '')));
          const box = el('div', 'lm-ev-q');
          box.append(h.signEl(q.c));
          h.askEl(box, q);
          const line = el('div', 'lm-ev-typed' + (bad ? ' bad' : ''));
          line.append(el('span', 'tx', typed), el('i', 'caret'));
          card.append(pips, box);
          const info = (...t) => card.append(el('p', 'lm-quiz-info', ...t));
          const answerEl = text => { const p = el('p', 'lm-night-answer', text); p.append(el('code', '', q.want)); card.append(p); if (q.why) card.append(el('p', 'lm-night-why', q.why)); };
          if (x.phase === 'teach') { answerEl('New. The answer is '); card.append(line); info(bad ? 'Not quite the same. Copy it once more.' : 'Read it, then copy it once. It comes back in a moment.'); }
          else if (x.phase === 'show') { answerEl(typed.trim() ? 'Not quite. It is ' : 'It is '); info('Say it to yourself, then press Enter.'); }
          else {
            card.append(line);
            info(x.phase === 'again' ? (bad ? 'Not yet. Press Enter on an empty line to see it again.' : 'Now type it from memory.') : 'From memory. Enter answers. An empty line shows the answer.');
          }
          card.append(btn('Stop here', end, 'lm-ghost small', null, '⇧ Esc'));
        });
        Object.assign(h.overlay(), { typing: true, locked: true, key: onKey });
      };
      const refresh = () => { const t = h.overlay()?.ov.querySelector('.lm-ev-typed .tx'); if (t) t.textContent = typed; };
      function onKey(e, chord) {
        const k = e.key;
        if (k === 'Tab') return false;
        e.preventDefault();
        if (k === 'Escape' && e.shiftKey) { end(); return true; }
        if (lock) return true;
        if (x.phase === 'show') { if (k === 'Enter' || k === ' ') { read(x); typed = ''; bad = false; draw(); } return true; }
        if (k === 'Enter') {
          const empty = !typed.trim(), ok = !empty && h.correct(q, typed), was = x.phase, fill = x.queue[0].fill;
          if (was === 'teach' && empty) return true;
          if (was === 'again' && empty) { x.phase = 'show'; draw(); return true; }
          if (was === 'ask' && !fill) h.grade(q.c, ok);
          if (was === 'teach' && ok) h.taught(q.c);
          answer(x, ok);
          h.save();
          if (!ok) { bad = true; if (was !== 'ask') typed = ''; draw(); return true; }
          lock = true;
          h.overlay().ov.querySelector('.lm-ev-typed')?.classList.add('ok');
          h.later(begin, 650);
          return true;
        }
        const add = s => { if (typed.length + s.length <= 90) typed += s; };
        if (k === 'Backspace') typed = e.ctrlKey || e.altKey ? typed.replace(/\S+\s*$|\s+$/, '') : typed.slice(0, -1);
        else if (k === 'Escape') add('Esc');
        else if (chord) add('C-' + k.toLowerCase() + ' ');
        else if (k === ' ' && /C-[a-z] $/.test(typed)) add('Space');
        else if (k.length === 1) add(k);
        refresh();
        return true;
      }
      begin();
    }
    function finish(x) {
      if (!met(x).length) return closeSheet();
      if (x.kind === 'morning') return endMorning(x);
      const ids = closeEvening(S(), x, Date.now()), open = ids.filter(id => !x.done.includes(id)).length;
      h.save();
      sheet('night', card => {
        card.append(micro('Before sleep'), el('h2', '', ids.length + (ids.length === 1 ? ' card goes' : ' cards go') + ' to sleep with you'),
          el('p', '', open ? open + (open === 1 ? ' of them is' : ' of them are') + ' not safe yet. That is fine, the morning helps.' : 'You had every one of them from memory.'), listEl(ids, id => x.first[id]),
          el('p', '', 'You are done for today. Put the screen away now and sleep. Tomorrow a short check with these cards waits here.'),
          btn('Good night', lightsOut, 'lm-primary', 'moon', 'Enter'));
      });
      h.overlay().enter = lightsOut;
    }
    function lightsOut() {
      sheet('night off', (card, close) => {
        card.append(h.ico('moon'), el('p', '', 'Good night.'), btn('Back to Lumen', close, 'lm-ghost small', null, 'Esc'));
      });
    }
    function endMorning(x) {
      const ids = met(x), r = closeMorning(S(), x), N = S().nights;
      h.save();
      sheet('night morning', (card, close) => {
        card.append(micro('Morning check'), el('h2', '', r.kept + ' of ' + r.of + ' stayed overnight'),
          el('p', '', r.kept === r.of ? 'All of them held. They come back later, when it is time.' : (r.of - r.kept === 1 ? 'The other one you' : 'The others you') + ' just learned again. Meeting a card again after a night makes it last longer.'), listEl(ids, id => x.first[id]));
        if (N.n > 1) card.append(el('p', 'lm-night-why', 'After ' + N.n + ' nights: ' + Math.round(100 * N.kept / N.of) + '% stayed.'));
        card.append(btn('Done', close, 'lm-primary', null, 'Enter'));
        h.overlay().enter = close;
      });
    }
    function listEl(ids, good) {
      const box = el('div', 'lm-night-list');
      for (const id of ids) {
        const c = h.card(id);
        if (!c) continue;
        const row = el('div', good(id) ? 'ok' : '');
        row.append(el('code', '', h.key(c)), el('span', '', h.task(c)));
        box.append(row);
      }
      return box;
    }
    return { openEvening, openMorning, ready, plan, evening: () => evening(new Date().getHours()) };
  }
  return { CARDS, MIN, FRESH, GAP, TRIES, pick, start, answer, read, closeEvening, closeMorning, waiting, evening, mount };
})();
if (typeof module === 'object') module.exports = LumenNight;
