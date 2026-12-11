// typeahead: the learn page, the start notice and the seven-segment display
'use strict';

/* ------------------------------------------------------------------ learn page */
let learnSel = null;
function postJson(url, body, method) {
  return fetch(url, { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
}
function setSrs(card, val) {
  DB.srs[card.id] = val;
  postJson('/api/srs', { srs: { [card.id]: val } }).catch(() => toast('could not save - is server.py still running?'));
}
function startDrill(mode, o) {
  MISSION = null;
  if (TRIAL) endTrial();
  if (MODES[mode].arcade) { startArcade(mode); return; }
  if (SESSION) endSession(false);
  leaveArcade();
  cfg.mode = mode;
  cfg.lastMode = mode;
  // a card round hides the answer unless the caller asks for it: recall is the point
  if (DECKS[mode]) o = Object.assign({ show: false }, o);
  Object.assign(cfg[mode], o);
  saveCfg();
  renderConfig();
  goType();
}
const STAGES = [
  { max: 70, name: 'clean foundation', range: 'up to 70 wpm',
    text: 'accuracy decides everything here. stay above 96% and let the speed follow; never look at the keys.',
    drills: [['accuracy drill', 'train', { kind: 'adaptive', count: 50, strict: true }], ['60s test', 'time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]] },
  { max: 90, name: 'weak spots and flow', range: '70 - 90 wpm',
    text: 'your slow letter pairs and slow words cost more than your fast ones win. fix those, learn to read ahead, and widen your vocabulary to the top 1000 words.',
    drills: [['weak spots', 'train', { kind: 'adaptive', count: 100, strict: false }], ['read ahead', 'ahead', { level: 'auto', count: 50 }], ['top 1k words', 'words', { count: 50, wordset: '1k', punct: false, numbers: false }]] },
  { max: 105, name: 'raw speed', range: '90 - 105 wpm',
    text: 'alternate: one block calm and clean, one block chasing the pacer 10% above your average. bursts and letter groups make common patterns automatic.',
    drills: [['bursts', 'train', { kind: 'bursts', count: 50, strict: false }], ['pacer +10%', 'time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: '+10%' }], ['4-letter groups', 'ngram', { kind: 'tetragrams', top: 100, count: 50 }]] },
  { max: 999, name: 'polish', range: '105 - 120+ wpm',
    text: 'at this speed you need 98% accuracy. what is left are the rare things: punctuation, numbers, uncommon words - and not breaking under pressure.',
    drills: [['punctuation', 'time', { seconds: 60, wordset: '1k', punct: true, numbers: false, pace: 'off' }], ['numbers too', 'words', { count: 100, wordset: '1k', punct: true, numbers: true }], ['sudden death', 'death', {}]] },
];
function typingPlan(tip) {
  const core = DB.results.filter(r => r.mode === 'time' || r.mode === 'words').slice(-10);
  const now = core.length ? mean(core.map(r => r.wpm)) : 0, acc = core.length ? mean(core.map(r => r.acc)) : 0;
  const card = el('div', 'card learn-card');
  card.appendChild(el('h3', '', 'typing path'));
  card.appendChild(el('div', 'learn-sum', core.length ? 'You are at ' + r1(now) + ' wpm with ' + r1(acc) + '% accuracy over your last ' + core.length + ' time and words tests. Your stage is highlighted.' : 'Finish a time or words test and your stage is highlighted here.'));
  if (tip) card.appendChild(coachBox(tip));
  const active = STAGES.findIndex(s => now < s.max);
  STAGES.forEach((s, i) => {
    const row = el('div', 'stage' + (i === active && core.length ? ' on' : ''));
    const nm = el('div', 'nm', s.name);
    nm.appendChild(el('small', '', s.range));
    row.appendChild(nm);
    row.appendChild(el('div', '', sent(s.text)));
    const drills = el('div', 'drills');
    for (const [label, mode, o] of s.drills) {
      const b = el('button', 'btn small' + (i === active && core.length ? ' primary' : ''), label);
      b.onclick = () => startDrill(mode, o);
      drills.appendChild(b);
    }
    row.appendChild(drills);
    card.appendChild(row);
  });
  return card;
}
// what the coach says about this part of your practice, right where you practise it
function coachBox(f) {
  const box = el('div', 'findings coach-box');
  box.appendChild(findingEl(f, false));
  return box;
}
function deckPath(name, tip) {
  const deck = DECKS[name], today = todayNum();
  const card = el('div', 'card learn-card');
  const h = el('h3', '', name + ' path ');
  if (name === 'nvim') {
    const gr = el('button', 'btn small', 'vim grammar drill');
    gr.onclick = () => startDrill('nvim', { set: 'grammar', show: false });
    h.appendChild(gr);
  }
  if (name !== 'git' && name !== 'tmux' && name !== 'net') {
    const play = el('button', 'btn small', name === 'nvim' ? 'play cursor chase' : name === 'c' ? 'type a C snippet' : 'play missions');
    play.onclick = () => (name === 'c' ? startDrill('code', { lang: 'c', snippets: 1 }) : startArcade(name === 'nvim' ? 'chase' : 'missions'));
    h.appendChild(play);
  }
  card.appendChild(h);
  const count = st => deck.cards.filter(c => cardStatus(c) === st).length, leeches = deck.cards.filter(isLeech).length;
  card.appendChild(el('div', 'learn-sum', count('mastered') + ' mastered, ' + count('known') + ' known, ' + count('learning') + ' learning, ' + count('new') + ' new. '
    + deck.cards.filter(c => srsOf(c) && srsOf(c)[1] <= today).length + ' due today' + (leeches ? ', ' + leeches + ' keep slipping (underlined)' : '') + '. Click a command for details.'));
  if (tip) card.appendChild(coachBox(tip));
  // the next lesson, like the next node on a language app path
  const firstNew = deck.cards.find(c => !srsOf(c));
  const nl = el('div', 'next-lesson');
  const nlt = el('div');
  nlt.appendChild(el('b', '', firstNew ? 'Next lesson: ' + deck.units[firstNew.unit].name : 'Every card seen: lessons now fix your weakest'));
  nlt.appendChild(el('span', '', 'The idea, then understand it, take it apart, recall it, use it on an example, and type it fast. Your worst cards come first.'));
  nl.appendChild(nlt);
  const nb = el('button', 'btn primary', 'start lesson');
  nb.onclick = () => startDrill('lesson', { deck: name, kind: 'auto', unit: null, size: 'normal' });
  nl.appendChild(nb);
  card.appendChild(nl);
  card.appendChild(lessonPicker(name));
  deck.units.forEach((u, ui) => {
    const box = el('div', 'unit' + (firstNew && ui > firstNew.unit ? ' later' : ''));
    const head = el('div', 'unit-head');
    const nm = el('span', 'nm', (ui + 1) + '. ' + u.name);
    if (firstNew && ui === firstNew.unit) nm.appendChild(el('small', '', 'you are here'));
    head.appendChild(nm);
    const track = el('div', 'track');
    for (const st of ['mastered', 'known', 'learning', 'new']) {
      const n = u.cards.filter(c => cardStatus(c) === st).length;
      if (!n) continue;
      const seg = el('i', 'st-' + st);
      seg.style.width = (n / u.cards.length) * 100 + '%';
      seg.title = n + ' ' + st;
      track.appendChild(seg);
    }
    head.appendChild(track);
    head.appendChild(el('span', 'cnt', u.cards.filter(c => srsOf(c) && srsOf(c)[0] >= 3).length + '/' + u.cards.length + ' known'));
    const ms = el('span', 'mast-bars');
    for (const [nm2, f] of unitMastery(u)) {
      const b = el('i');
      b.title = Math.round(f * 100) + '% ' + nm2;
      const fl = el('em');
      fl.style.height = Math.round(f * 100) + '%';
      b.appendChild(fl);
      ms.appendChild(b);
    }
    ms.title = 'understood, recalled, applied, fluent';
    head.appendChild(ms);
    const cp = checkpoints(name).find(x => x.unit === ui);
    if (cp) {
      const st = el('button', 'cp-mark ' + (cp.passed ? 'passed' : cp.ready ? 'ready' : ''), cp.passed ? '\u2713 task' : cp.ready ? 'task ready' : 'task');
      st.title = cp.title + ': ' + (cp.passed ? 'passed' : cp.ready ? 'you learned the unit, now use it. New cards after this unit wait for it' : 'opens when you have learned the commands of this unit');
      st.onclick = () => { if (cp.ready || cp.passed) startDrill('lesson', { deck: 'mixed', kind: 'mission', mission: cp.id, unit: null, size: 'normal', ids: null }); else toast('learn the commands of ' + cp.unitName + ' first'); };
      head.appendChild(st);
    } else head.appendChild(el('span'));
    const ls = el('button', 'btn small primary', 'lesson');
    ls.onclick = () => startDrill('lesson', { deck: name, kind: 'auto', unit: ui, size: 'normal' });
    head.appendChild(ls);
    const go = el('button', 'btn small', 'practise');
    go.onclick = () => startDrill(name, { set: u.name, show: false });
    head.appendChild(go);
    box.appendChild(head);
    const chips = el('div', 'chips2');
    for (const c of u.cards) {
      const leech = isLeech(c);
      const chip = el('button', 'cchip ' + cardStatus(c) + (leech ? ' leech' : '') + (learnSel === c.id ? ' sel' : ''), c.keys);
      chip.title = c.desc + (leech ? ' (keeps slipping)' : '');
      chip.onclick = () => { learnSel = learnSel === c.id ? null : c.id; renderLearn(); };
      chips.appendChild(chip);
    }
    box.appendChild(chips);
    const sel = u.cards.find(c => c.id === learnSel);
    if (sel) box.appendChild(cardDetail(sel, name));
    card.appendChild(box);
  });
  // your own commands
  const form = el('div', 'own-form');
  const mk = ph => { const i = el('input'); i.placeholder = ph; i.spellcheck = false; i.autocomplete = 'off'; i.setAttribute('aria-label', ph); form.appendChild(i); return i; };
  const k = mk(name === 'nvim' ? 'keys, e.g. ysiw)' : 'command, e.g. docker ps -a'), d = mk('what it does'), w = mk('when you use it (optional)');
  const add = el('button', 'btn small primary', 'add my own');
  add.onclick = () => {
    const body = { deck: name, k: k.value.trim(), d: d.value.trim(), w: w.value.trim() };
    if (!body.k || !body.d) { toast('fill in the ' + (name === 'nvim' ? 'keys' : 'command') + ' and what it does'); return; }
    if (body.k.length > 70 || /[^\x20-\x7e]/.test(body.k)) { toast('at most 70 plain characters'); return; }
    postJson('/api/cards', body).then(j => {
      DB.cards.push(Object.assign({ id: j.id }, body));
      buildDecks();
      renderLearn();
      toast('added to "my own". it shows up on your learning path');
    }).catch(() => toast('could not save - is server.py still running?'));
  };
  form.appendChild(add);
  card.appendChild(form);
  return card;
}
function cardDetail(c, deckName) {
  const box = el('div', 'cdetail');
  const top = el('div', 'x-row');
  top.appendChild(keysEl(c));
  box.appendChild(top);
  box.appendChild(el('div', 'd', c.desc));
  if (c.parts) {
    const parts = el('div', 'parts');
    for (const [key, text] of c.parts) {
      const s = el('span');
      s.appendChild(el('code', '', key));
      s.appendChild(document.createTextNode(' ' + text));
      parts.appendChild(s);
    }
    box.appendChild(parts);
  }
  if (c.b != null) { const pre = el('pre'); drawSnippet(pre, c.b + (c.a != null && c.a !== c.b ? '\n\n' + c.a.split('\n').map((l, i) => (i ? '   ' : '-> ') + l).join('\n') : '')); box.appendChild(pre); }
  if (c.m) box.appendChild(el('pre', '', c.m));
  if (c.w) box.appendChild(el('div', '', 'Use it for: ' + c.w));
  const rel = DECKS[deckName].rel[c.id] || [];
  if (rel.length) {
    const r = el('div', 'rel');
    r.appendChild(el('span', 'muted', 'easy to mix up with'));
    for (const s of rel.slice(0, 4)) {
      const b = el('button', 'cchip ' + cardStatus(s), s.keys);
      b.title = s.desc;
      b.onclick = () => { learnSel = s.id; renderLearn(); };
      r.appendChild(b);
    }
    box.appendChild(r);
  }
  const v = srsOf(c), st = DB.vim[c.id];
  box.appendChild(el('div', 'muted', cardStatus(c) + (v ? ', level ' + v[0] + ' of 7, ' + (v[1] <= todayNum() ? 'due now' : 'back in ' + (v[1] - todayNum()) + (v[1] - todayNum() === 1 ? ' day' : ' days')) : '')
    + (st && st[0] ? ', asked ' + st[0] + (st[0] === 1 ? ' time, ' : ' times, ') + Math.round((st[1] / st[0]) * 100) + '% right on the first try' : ', not asked yet')
    + (isLeech(c) ? '. This one keeps slipping: use it in real work today, that is what makes it stick.' : '')));
  const acts = el('div', 'acts');
  const btn = (label, fn) => { const b = el('button', 'btn small', label); b.onclick = fn; acts.appendChild(b); };
  btn('i know this', () => { setSrs(c, [5, todayNum() + SRS_DAYS[5], 2, 0]); renderLearn(); });
  btn('practise it tomorrow', () => { setSrs(c, [1, todayNum() + 1, 0, 0]); renderLearn(); });
  btn('reset to new', () => { setSrs(c, [0, 0, 0, 0]); renderLearn(); });
  if (c.own != null) btn('delete', () => {
    postJson('/api/cards/' + c.own, null, 'DELETE').then(() => {
      DB.cards = DB.cards.filter(x => x.id !== c.own);
      learnSel = null;
      buildDecks();
      renderLearn();
    }).catch(() => toast('could not delete - is server.py still running?'));
  });
  box.appendChild(acts);
  return box;
}
function renderLearn() {
  const body = $('#learn-body');
  const y = window.scrollY;
  body.innerHTML = '';
  const tips = insights().list.filter(x => x.sev !== 'keep');
  body.appendChild(typingPlan(tips.find(x => x.area === 'typing')));
  body.appendChild(mixedCard());
  for (const name in DECKS) body.appendChild(deckPath(name, tips.find(x => x.area === name)));
  window.scrollTo(0, y);
}

/* ------------------------------------------------------------------ start notice */
let noticeCb = null;
function showNotice(cb) { noticeCb = cb; $('#notice').hidden = false; }
function closeNotice(run) {
  $('#notice').hidden = true;
  const cb = noticeCb;
  noticeCb = null;
  if (run && cb) cb();
}

/* ------------------------------------------------------------------ seven-segment display */
const SEG_MAP = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
function segSvg(text) {
  const t = 2, W = 10, H = 18, g = 0.4, L = 8 - 2 * g;
  const hz = (x, y) => [[x + t / 2, y], [x + L - t / 2, y], [x + L, y + t / 2], [x + L - t / 2, y + t], [x + t / 2, y + t], [x, y + t / 2]];
  const vt = (x, y) => [[x + t / 2, y], [x + t, y + t / 2], [x + t, y + L - t / 2], [x + t / 2, y + L], [x, y + L - t / 2], [x, y + t / 2]];
  const SEGS = { a: hz(1 + g, 0), g: hz(1 + g, 8), d: hz(1 + g, 16), f: vt(0, 1 + g), b: vt(8, 1 + g), e: vt(0, 9 + g), c: vt(8, 9 + g) };
  const svg = S('svg', { 'aria-hidden': 'true' }), grp = S('g', { transform: 'skewX(-6)' });
  svg.appendChild(grp);
  let x = 0;
  for (const ch of String(text)) {
    if (ch === '.') { grp.appendChild(S('rect', { x: x - 2.4, y: 16, width: 2, height: 2, class: 'on' })); x += 1.4; continue; }
    const lit = SEG_MAP[ch] || '';
    for (const name in SEGS) {
      grp.appendChild(S('polygon', { points: SEGS[name].map(p => (p[0] + x).toFixed(2) + ',' + p[1].toFixed(2)).join(' '), class: lit.includes(name) ? 'on' : 'off' }));
    }
    x += W + 3.4;
  }
  const w = Math.max(W, x - 3.4) + 4;
  svg.setAttribute('viewBox', '-3 -1 ' + w + ' ' + (H + 2));
  svg.style.aspectRatio = w + ' / ' + (H + 2);
  return svg;
}
// a number on the display. the plain text stays in the page for screen readers and copy
function segInto(host, value, suffix, ignite) {
  host.innerHTML = '';
  host.classList.add('seg-host');
  host.appendChild(el('span', 'sr', value + (suffix || '')));
  host.appendChild(segSvg(value));
  host.dataset.suffix = suffix || '';
  if (ignite) { host.classList.remove('ignite'); void host.offsetWidth; host.classList.add('ignite'); }
}
