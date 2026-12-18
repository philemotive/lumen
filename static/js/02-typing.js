// Lumen: the typing test: settings bar, text generators, the engine, timing and the live numbers
'use strict';

/* ------------------------------------------------------------------ config bar */
function renderConfig() {
  const modes = $('#cfg-modes'), opts = $('#cfg-opts');
  modes.innerHTML = ''; opts.innerHTML = '';
  // arcade games have no settings: the bar gives way to the name of the game
  const arcade = isArcade(), game = !!DECKS[cfg.mode] && cfg[cfg.mode].set === 'game';
  $('#config').hidden = arcade;
  $('#arcade-bar').hidden = !arcade;
  $('#arcade-back').hidden = !!SESSION;
  $('#arcade-back').textContent = EP ? 'back to the story' : MISSION ? 'back to the city' : 'back to arcade';
  $('#arcade-name').textContent = arcade ? arcadeName() : '';
  $('#arcade-hint').textContent = !arcade ? '' : EP ? epHint() : cfg.mode === 'nvim' ? 'Reach the marked character with vim motions. 60 seconds.'
    : cfg.mode === 'linux' ? 'Solve as many tasks as you can in 90 seconds.' : sent(MODES[cfg.mode].hint);
  for (const m in MODES) {
    if (MODES[m].arcade) continue;
    if (m === 'nvim') modes.appendChild(el('span', 'cfg-sep'));   // typing modes | command decks
    const b = el('button', 'cfg-btn' + (cfg.mode === m ? ' on' : ''), MODES[m].label || m);
    b.dataset.mode = m;
    b.onclick = () => { cfg.mode = m; applyCfg(); };
    modes.appendChild(b);
  }
  const o = cfg[cfg.mode];
  let first = true;
  for (const opt of MODES[cfg.mode].opts) {
    if (opt.hide && opt.hide(o)) continue;
    if (!first && !(opt.toggle && opts.lastChild && opts.lastChild.dataset.toggle)) opts.appendChild(el('span', 'cfg-sep'));
    first = false;
    if (opt.toggle) {
      const b = el('button', 'cfg-btn' + (o[opt.k] ? ' on' : ''), opt.label);
      b.dataset.toggle = '1';
      b.onclick = () => { o[opt.k] = !o[opt.k]; applyCfg(); };
      opts.appendChild(b);
      continue;
    }
    const vals = typeof opt.vals === 'function' ? opt.vals() : opt.vals;
    for (const v of vals) {
      const b = el('button', 'cfg-btn' + (o[opt.k] === v ? ' on' : ''), opt.fmt ? opt.fmt(v) : String(v));
      b.onclick = () => { o[opt.k] = v; applyCfg(); };
      opts.appendChild(b);
    }
  }
  $('#cfg-hint').textContent = sent(MODES[cfg.mode].hint);
  $('.keys').innerHTML = game ? '<kbd>tab</kbd> new game' : DECKS[cfg.mode] ? '<kbd>shift</kbd> + <kbd>enter</kbd> show the answer &nbsp;&nbsp; <kbd>tab</kbd> new round'
    : cfg.mode === 'lesson' ? '<kbd>1</kbd>-<kbd>4</kbd> choose &nbsp;&nbsp; <kbd>enter</kbd> continue &nbsp;&nbsp; <kbd>shift</kbd> + <kbd>enter</kbd> show the answer &nbsp;&nbsp; <kbd>tab</kbd> new lesson'
    : cfg.mode === 'death' ? 'no backspace, <kbd>tab</kbd> ends the run'
    : cfg.mode === 'ascent' ? '<kbd>backspace</kbd> clears what you typed &nbsp;&nbsp; <kbd>tab</kbd> new run'
    : KEYS_HTML;
}
function applyCfg() {
  if (SESSION) { SESSION = null; renderSessionBar(); }   // changing settings by hand leaves the session
  MISSION = null;
  EP = null;
  cfg.lesson.unit = null; cfg.lesson.size = 'normal'; cfg.lesson.ids = null; cfg.lesson.mission = null;   // a unit lesson from the learn page ends when you pick by hand
  if (TRIAL) { TRIAL = null; renderMissionBar(); }
  if (!MODES[cfg.mode].arcade) cfg.lastMode = cfg.mode;
  saveCfg();
  renderConfig();
  newTest();
  focusInput();
}

/* ------------------------------------------------------------------ text generators */
function genWords(n, o, gen) {
  const list = D.words.slice(0, o.wordset === '1k' ? 1000 : 200);
  const out = [];
  for (let i = 0; i < n; i++) {
    let w;
    do { w = pick(list); } while (w === gen.last);
    gen.last = w;
    if (o.numbers && Math.random() < 0.1) w = String(rand(Math.pow(10, 1 + rand(4))));
    if (o.punct) {
      if (gen.cap) { w = w[0].toUpperCase() + w.slice(1); gen.cap = false; }
      const r = Math.random();
      if (r < 0.10) { w += pick(['.', '.', '.', '?', '!']); gen.cap = true; }
      else if (r < 0.22) w += ',';
      else if (r < 0.25) w += pick([';', ':']);
      else if (r < 0.28) w = '"' + w + '"';
      else if (r < 0.30) w = '(' + w + ')';
    }
    out.push(w);
  }
  return out;
}

function weakBigrams() {
  return Object.entries(DB.bigrams)
    .filter(([k, v]) => k.length === 2 && v[0] >= 4)
    .map(([k, v]) => {
      const ms = v[1] / v[0], er = v[2] / (v[0] + v[2]);
      return { k, ms, er, n: v[0], score: ms * (1 + 2 * er) };
    })
    .sort((a, b) => b.score - a.score);
}

function genNgrams(o) {
  let pools;
  if (o.kind === 'weak') {
    const weak = weakBigrams().slice(0, 10);
    if (weak.length >= 5) {
      pools = weak.map(w => {
        const words = shuffle(D.words.filter(x => x.includes(w.k))).slice(0, 6);
        return [w.k, w.k].concat(words);
      });
    } else {
      toast('not enough data about your typing yet - using common bigrams for now');
    }
  }
  if (!pools) {
    const n = { bigrams: 2, trigrams: 3, tetragrams: 4 }[o.kind] || 2;
    pools = D.ngrams[n].slice(0, o.kind === 'weak' ? 50 : o.top).map(g => [g]);
  }
  const out = [];
  let last = '';
  for (let i = 0; i < o.count; i++) {
    let w, guard = 0;
    do { w = pick(pick(pools)); } while (w === last && ++guard < 20);
    last = w;
    out.push(w);
  }
  return out;
}

function slowWords() {
  return Object.entries(DB.words)
    .filter(([w, v]) => v[0] >= 2 || v[2] >= 2)
    .map(([w, v]) => {
      const wpm = v[0] ? ((w.length - 1) / 5) / (v[1] / v[0] / 60000) : 0;
      const er = Math.min(1, v[2] / Math.max(v[0], v[2], 1));
      return { w, wpm, er, score: wpm * (1 - 0.5 * er) };
    })
    .sort((a, b) => a.score - b.score);
}
function weakKeys() {
  return Object.entries(DB.keys)
    .filter(([k, v]) => k.length === 1 && isLetter(k) && v[0] >= 30 && v[1] > 0)
    .map(([k, v]) => ({ k, rate: v[1] / v[0] }))
    .sort((a, b) => b.rate - a.rate);
}
function fillFrom(list, n) {
  const out = [];
  let last = '';
  while (out.length < n) {
    const w = pick(list);
    if (w === last && list.length > 1) continue;
    out.push(w); last = w;
  }
  return out;
}
// words that contain your slow letter pairs / missed keys, plus your slowest words
function weakPool() {
  const bg = weakBigrams().slice(0, 8).map(b => b.k);
  const ks = weakKeys().slice(0, 2).map(k => k.k);
  const slow = slowWords().slice(0, 8).map(s => s.w);
  if (bg.length < 3 && !slow.length) return null;
  const hits = D.words.filter(w => w.length > 2 && (bg.some(b => w.includes(b)) || ks.some(k => w.split(k).length > 2)));
  return [...new Set(slow.concat(hits))];
}
function genTrain(o) {
  const n = o.count;
  const triple = words => {
    const out = [];
    for (let i = 0; out.length < n; i++) { const w = words[i % words.length]; out.push(w, w, w); }
    return out.slice(0, n);
  };
  const pool = weakPool();
  if (o.kind === 'mistakes') {
    const m = mistakeDrill(n);
    if (m) return m;
    if (!o.quiet) toast('no repeated mistakes recorded yet - your weak spots for now');
  }
  if (o.kind === 'last test') {
    if (lastPractice.length) return triple(shuffle(lastPractice));
    toast('finish a normal test first - its missed and slowest words then show up here');
    return fillFrom(D.words.slice(0, 200), n);
  }
  if (o.kind === 'slow words') {
    const s = slowWords().slice(0, 12).map(x => x.w);
    if (s.length >= 4) return fillFrom(s, n);
  } else if (o.kind === 'weak keys') {
    const ks = weakKeys().slice(0, 3).map(k => k.k);
    const cnt = w => [...w].filter(c => ks.includes(c)).length;
    const words = D.words.filter(w => w.length > 2 && cnt(w))
      .sort((a, b) => cnt(b) / b.length - cnt(a) / a.length).slice(0, 50);
    if (words.length >= 8) return fillFrom(words, n);
  } else if (o.kind === 'bursts') {
    return triple(shuffle(pool && pool.length >= 8 ? pool : D.words.slice(0, 200).filter(w => w.length > 2)));
  } else if (pool && pool.length >= 8) {
    const easy = D.words.slice(0, 200), out = [];
    let last = '';
    while (out.length < n) {
      const w = Math.random() < 0.7 ? pick(pool) : pick(easy);
      if (w !== last) { out.push(w); last = w; }
    }
    return out;
  }
  if (!o.quiet) toast('not enough data about your typing yet - normal words for now');
  return fillFrom(D.words.slice(0, 200), n);
}

function genCode(o) {
  let pool;
  if (o.lang === 'custom') pool = customChunks;
  else if (o.lang === 'mixed') pool = [].concat(...Object.values(D.code));
  else pool = D.code[o.lang];
  if (!pool || !pool.length) pool = D.code.python;
  return shuffle(pool).slice(0, o.snippets).join('\n');
}

function chunkCustom(files) {
  const out = [];
  for (const f of files) {
    const lines = String(f.text).replace(/\r/g, '').replace(/\t/g, '    ').split('\n')
      .map(l => l.replace(/\s+$/, ''));
    let cur = [];
    const flush = () => {
      if (cur.length >= 4) {
        const ind = Math.min(...cur.map(l => l.match(/^ */)[0].length));
        out.push(cur.map(l => l.slice(ind)).join('\n'));
      }
      cur = [];
    };
    for (const l of lines) {
      if (!l.length) continue;
      if (l.length > 64 || /[^\x20-\x7e]/.test(l)) { flush(); continue; }
      cur.push(l);
      if (cur.length >= 10) flush();
    }
    flush();
  }
  return out;
}

/* ------------------------------------------------------------------ test setup + rendering */
const textEl = $('#text'), viewport = $('#viewport'), stage = $('#stage'), input = $('#input');
let caret = null;

function addChar(c, parent, wi) {
  const s = el('span', 'ch');
  if (c === '\n') { s.textContent = '↵'; s.classList.add('nl'); }
  else { s.textContent = c; if (c === ' ') s.classList.add('sp'); }
  parent.appendChild(s);
  T.chars.push(c); T.typed.push(null); T.spans.push(s); T.wordOf.push(wi);
  return s;
}
function appendWords(words) {
  for (const w of words) {
    if (T.wordEls.length) addChar(' ', T.wordEls[T.wordEls.length - 1], T.wordEls.length - 1);
    const we = el('span', 'word');
    textEl.appendChild(we);
    T.wordEls.push(we);
    for (const c of w) addChar(c, we, T.wordEls.length - 1);
  }
}
function renderCode(text) {
  const lines = text.split('\n');
  lines.forEach((line, li) => {
    const le = el('div', 'line');
    textEl.appendChild(le);
    const indent = line.match(/^ */)[0].length;
    for (let i = 0; i < line.length; i++) {
      const s = addChar(line[i], le, li);
      if (i < indent) { T.typed[T.typed.length - 1] = AUTO; s.classList.add('auto'); }
    }
    if (li < lines.length - 1) addChar('\n', le, li);
  });
  T.lines = lines.length;
}

function stopTimers() {
  clearInterval(tickTimer);
  tickTimer = 0;
  document.body.classList.remove('running');
}

function subLabel(mode, o) {
  if (mode === 'death') return 'daily';
  if (EP && EP.kind === 'ep' && mode === 'words') return 'story';
  if (mode === 'chase') return o.wpm + ' wpm';
  const extra = (o.wordset === '1k' ? ' · 1k' : '') + (o.punct ? ' · punct' : '') + (o.numbers ? ' · num' : '');
  if (mode === 'time') return o.seconds + 's' + extra;
  if (mode === 'words') return o.count + extra;
  if (mode === 'code') return o.lang + (o.snippets > 1 ? ' ×' + o.snippets : '');
  if (mode === 'ngram') return o.kind === 'weak' ? 'weak spots' : o.kind + ' top ' + o.top;
  if (mode === 'train') return o.kind + (o.strict ? ' · strict' : '');
  return o.level + extra;
}

function newTest() {
  stopTimers();
  stopGame();
  ascStop();
  $('#game').hidden = true;
  $('#ascent').hidden = true;
  $('#lesson').hidden = true;
  if (typeof L !== 'undefined' && L) { clearTimeout(L.hesT); L = null; }
  chaseStop();
  $('#chase').hidden = cfg.mode !== 'chase';
  const mode = cfg.mode, o = Object.assign({}, cfg[mode]);
  const isVim = !!DECKS[mode];
  stage.hidden = isVim;
  $('#vim').hidden = !isVim;
  // words, wpm and accuracy while you type pull the eyes off the text: by default they only come after the test
  $('#live').hidden = isVim || mode === 'ascent' || lsGet('live', 'after') !== 'always';
  $('#cfg-hint').textContent = sent(MODES[mode].hint);
  if (V) { clearTimeout(V.hes); clearTimeout(V.timer); }
  V = null;
  $('#locked').hidden = true;
  if (mode === 'death' && deathPlayed()) {
    T = null; stage.hidden = true; $('#locked').hidden = false; $('#live').hidden = true;
    renderDeathLock();
    return;
  }
  if (mode === 'lesson') {
    T = null; stage.hidden = true; $('#live').hidden = true;
    $('#lesson').hidden = false;
    newLesson(o);
    return;
  }
  if (mode === 'ascent') {
    T = null; stage.hidden = true;
    $('#ascent').hidden = false;
    newAscent();
    return;
  }
  if (isVim) {
    T = null;
    $('#live').classList.remove('on');
    if (o.set === 'game') { $('#vim').hidden = true; $('#game').hidden = false; newGame(mode); } else newVim(o, mode);
    return;
  }
  T = {
    mode, o, isCode: mode === 'code', limit: mode === 'time' ? o.seconds : 0,
    chars: [], typed: [], spans: [], wordOf: [], wordEls: [], extras: new Map(), lines: 0,
    pos: 0, started: false, finished: false, t0: 0,
    keystrokes: 0, correctKeys: 0, errors: 0, secKeys: 0, secErrs: 0, samples: [],
    lastOkPos: -2, lastOkT: 0, bigrams: {}, keys: {}, masked: [],
    gen: { cap: true, last: '' }, total: 0,
    death: mode === 'death', tAt: [], wordErr: new Set(), chase: mode === 'chase', subs: {},
    ra: { auto: o.level === 'auto', stage: Math.max(0, RA_STAGES.indexOf(o.level)), clean: 0, flow: 0, best: 0, done: 0 }, strict: mode === 'train' && !!o.strict, pace: 0, pacer: null,
  };
  textEl.innerHTML = '';
  textEl.className = '';
  caret = el('div');
  caret.id = 'caret';
  textEl.appendChild(caret);

  if (mode === 'code') {
    textEl.classList.add('code');
    renderCode(genCode(o));
  } else if (mode === 'time' || mode === 'death' || mode === 'chase') {
    appendWords(genWords(120, o, T.gen));
  } else if (mode === 'ngram') {
    appendWords(genNgrams(o));
  } else if (mode === 'train') {
    appendWords(genTrain(o));
  } else if (EP && EP.words && mode === 'words') {
    appendWords(EP.words);
  } else {
    appendWords(genWords(o.count, o, T.gen));
  }
  T.total = T.wordEls.length;
  T.LH = T.isCode ? 32 : 46;
  T.CH = T.isCode ? 24 : 32;
  viewport.style.height = (T.isCode ? Math.min(T.lines, 11) * 32 : 138) + 'px';
  caret.style.height = T.CH + 'px';
  caret.style.setProperty('--ch', T.CH + 'px');
  if (o.pace && o.pace !== 'off') {
    T.pace = paceTarget(mode, o);
    if (T.pace) {
      T.pacer = el('div');
      T.pacer.id = 'pacer';
      T.pacer.style.height = T.CH + 'px';
      textEl.appendChild(T.pacer);
      $('#cfg-hint').textContent += ' The grey caret runs at ' + Math.round(T.pace) + ' wpm.';
    } else $('#cfg-hint').textContent += ' The pacer appears once you have a result with these settings.';
  }
  skipAuto();
  textEl.style.transform = 'translateY(0px)';
  place();
  placePacer(0);
  $('#live-flow').textContent = '';
  $('#live').classList.remove('on');
  if (T.chase) chaseSetup(o);
  updateLive(0);
}

function skipAuto() {
  while (T.pos < T.chars.length && T.typed[T.pos] === AUTO) T.pos++;
}

function place() {
  if (!T.spans.length) return;
  const atEnd = T.pos >= T.spans.length;
  const s = T.spans[atEnd ? T.spans.length - 1 : T.pos];
  const lineTop = s.parentElement.offsetTop;
  const x = s.offsetLeft + (atEnd ? s.offsetWidth : 0);
  caret.style.transform = 'translate(' + (x - 1) + 'px,' + (lineTop + (T.LH - T.CH) / 2) + 'px)';
  if (!atEnd && s.offsetWidth) caret.style.setProperty('--cw', s.offsetWidth + 'px');   // for the block and underline carets
  const vpH = parseFloat(viewport.style.height) || 138;
  const maxScroll = Math.max(0, textEl.offsetHeight - vpH);
  const scroll = Math.min(maxScroll, Math.max(0, lineTop - T.LH * (T.isCode ? 4 : 1)));
  textEl.style.transform = 'translateY(' + -scroll + 'px)';
}

// read ahead: the next word is highlighted so your eyes move on early; depending on the
// stage the word you are typing is left alone (guide), blurred once you have started it
// (fade) or blurred from its first letter (hidden). "auto" moves between the stages:
// 8 clean words in a row go one stage up, a mistake goes one stage down.
const RA_STAGES = ['guide', 'fade', 'hidden'];
function updateMask() {
  if (T.mode !== 'ahead') return;
  for (const w of T.masked) w.classList.remove('rmask', 'rnext');
  T.masked = [];
  const ra = T.ra, len = T.chars.length;
  const cw = T.pos >= len ? T.total : T.wordOf[T.pos];
  while (ra.done < cw) {                       // score the words that were just completed
    if (T.wordErr.has(ra.done)) {
      ra.flow = 0; ra.clean = 0;
      if (ra.auto && ra.stage > 0) ra.stage--;
    } else {
      ra.flow++; ra.clean++;
      ra.best = Math.max(ra.best, ra.flow);
      if (ra.auto && ra.clean >= 8 && ra.stage < 2) { ra.stage++; ra.clean = 0; }
    }
    ra.done++;
  }
  if (cw < ra.done) ra.done = cw;
  $('#live-flow').textContent = T.started ? 'flow ' + ra.flow + ', ' + RA_STAGES[ra.stage] : '';
  if (!T.started || T.pos >= len) return;
  const cur = T.wordEls[cw], nxt = T.wordEls[cw + 1];
  if (nxt) { nxt.classList.add('rnext'); T.masked.push(nxt); }
  const atWordStart = T.pos === 0 || T.chars[T.pos - 1] === ' ';
  if (ra.stage === 2 || (ra.stage === 1 && !atWordStart)) { cur.classList.add('rmask'); T.masked.push(cur); }
}

/* ------------------------------------------------------------------ typing engine */
function countCorrect() {
  let c = 0;
  for (let i = 0; i < T.pos; i++) if (T.typed[i] === T.chars[i]) c++;
  return c;
}
function flash(span) {
  span.classList.add('flash');
  setTimeout(() => span.classList.remove('flash'), 160);
}
function clearAt(p) {
  T.typed[p] = null;
  T.spans[p].classList.remove('ok', 'bad', 'missed');
}
function noteKey(target, isErr) {
  if (target === ' ' || target === '\n') return;
  const k = target.toLowerCase();
  const v = T.keys[k] || (T.keys[k] = [0, 0]);
  v[0]++;
  if (isErr) v[1]++;
}
function noteBigram(pos, now, isErr) {
  if (pos < 1) return;
  const a = T.chars[pos - 1], b = T.chars[pos];
  if (!isLetter(a) || !isLetter(b)) return;
  const v = T.bigrams[a + b] || (T.bigrams[a + b] = [0, 0, 0]);
  if (isErr) {
    if (T.typed[pos - 1] === a) v[2]++;
  } else if (T.lastOkPos === pos - 1) {
    const dt = now - T.lastOkT;
    if (dt > 0 && dt < 2000) { v[0]++; v[1] += dt; }
  }
}

function startTest(now) {
  T.started = true;
  T.t0 = now;
  if (T.death) { try { localStorage.setItem('lumen.death', dayKey(Date.now())); } catch (e) { /* ignore */ } }
  document.body.classList.add('running');
  $('#live').classList.add('on');
  tickTimer = setInterval(tick, 100);
}

function handleChar(c) {
  if (view !== 'test' || !T || T.finished) return;
  const target = T.chars[T.pos];
  if (target === undefined) return;
  if (!T.isCode) {
    if (c === '\n') return;
    // a space at the very start of a word does nothing
    if (c === ' ' && target !== ' ' && (T.pos === 0 || T.chars[T.pos - 1] === ' ')) return;
  }
  const now = performance.now();
  if (!T.started) {
    if (c === ' ' || c === '\n') return;
    startTest(now);
  }
  T.keystrokes++; T.secKeys++;
  const span = T.spans[T.pos], okKey = c === target;

  if (c === target) {
    T.typed[T.pos] = c;
    T.tAt[T.pos] = now;
    span.classList.add('ok');
    T.correctKeys++;
    noteKey(target, false);
    noteBigram(T.pos, now, false);
    T.lastOkPos = T.pos; T.lastOkT = now;
    T.pos++;
    skipAuto();
  } else {
    T.errors++; T.secErrs++;
    T.lastOkPos = -2;
    if (T.death) { span.classList.add('bad'); place(); finish(now); return; }   // one life
    if (T.mode === 'ahead') T.wordEls[T.wordOf[T.pos]].classList.add('peek');
    if (!T.isCode) T.wordErr.add(T.wordOf[T.pos]);
    if (T.strict) {
      noteKey(target, true);
      noteBigram(T.pos, now, true);
      flash(span);                              // stop on error: nothing moves until the right key
    } else if (T.isCode && (target === '\n' || c === '\n')) {
      flash(span);                              // line ends need enter, and only enter
    } else if (!T.isCode && c === ' ') {
      // space pressed early: skip the rest of the word
      while (T.pos < T.chars.length && T.chars[T.pos] !== ' ') {
        T.typed[T.pos] = SKIP;
        T.spans[T.pos].classList.add('bad', 'missed');
        T.pos++;
      }
      if (T.pos < T.chars.length) { T.typed[T.pos] = ' '; T.spans[T.pos].classList.add('ok'); T.pos++; }
    } else if (!T.isCode && target === ' ') {
      // extra letters at the end of a word
      const ex = T.extras.get(T.pos) || '';
      if (ex.length < 8) {
        T.extras.set(T.pos, ex + c);
        span.parentElement.insertBefore(el('span', 'ch extra', c), span);
      } else flash(span);
    } else {
      noteKey(target, true);
      noteBigram(T.pos, now, true);
      // what you typed instead of what: the coach builds on these
      if (c !== '\n' && target !== '\n' && c.trim() && target.trim()) { const k = target + c; T.subs[k] = [((T.subs[k] || [0])[0]) + 1]; }
      T.typed[T.pos] = c;
      span.classList.add('bad');
      T.pos++;
      skipAuto();
    }
  }

  if (T.chase && !okKey) chaseSwerve();
  if ((T.mode === 'time' || T.death || T.chase) && T.chars.length - T.pos < 200) appendWords(genWords(60, T.o, T.gen));
  updateMask();
  place();
  if (T.pos >= T.chars.length) finish(now);
}

function backOne() {
  const ex = T.extras.get(T.pos);
  if (ex) {
    const span = T.spans[T.pos];
    span.parentElement.removeChild(span.previousSibling);
    if (ex.length > 1) T.extras.set(T.pos, ex.slice(0, -1)); else T.extras.delete(T.pos);
    return true;
  }
  let p = T.pos - 1;
  while (p >= 0 && T.typed[p] === AUTO) p--;
  if (p < 0) return false;
  clearAt(p);
  T.pos = p;
  while (T.pos > 0 && T.typed[T.pos - 1] === SKIP) { T.pos--; clearAt(T.pos); }
  return true;
}
function handleBackspace(wholeWord) {
  if (view !== 'test' || !T || T.finished || !T.started || T.death) return;
  T.lastOkPos = -2;
  if (!wholeWord) backOne();
  else {
    do { if (!backOne()) break; } while (T.extras.get(T.pos) || (T.pos > 0 && !/\s/.test(T.chars[T.pos - 1])));
  }
  updateMask();
  place();
}

/* ------------------------------------------------------------------ timing, live numbers, finish */
function pushSample(sec, span) {
  T.samples.push({ x: sec, wpm: r1(countCorrect() / 5 / (sec / 60)), raw: r1(T.secKeys / 5 / (span / 60)), err: T.secErrs });
  T.secKeys = 0; T.secErrs = 0;
}
function tick() {
  if (!T || !T.started || T.finished) return;
  const now = performance.now();
  const elapsed = (now - T.t0) / 1000;
  while (elapsed >= T.samples.length + 1 && !(T.limit && T.samples.length >= T.limit)) pushSample(T.samples.length + 1, 1);
  updateLive(elapsed);
  placePacer(elapsed);
  if (T.limit && elapsed >= T.limit) finish(now);
}
function updateLive(elapsed) {
  let count;
  if (T.mode === 'time') count = Math.max(0, Math.ceil(T.limit - elapsed));
  else if (T.death) { const w = T.wordOf[Math.min(T.pos, T.chars.length - 1)] || 0; count = Math.floor(w / 15) + (w >= 15 && w < 30 ? ' point, ' : ' points, ') + w + ' words'; }
  else if (T.isCode) count = Math.floor((T.pos / Math.max(1, T.chars.length)) * 100) + '%';
  else count = (T.pos >= T.chars.length ? T.total : T.wordOf[T.pos]) + '/' + T.total;
  $('#live-count').textContent = count;
  $('#live-wpm').textContent = elapsed >= 1 ? Math.round(countCorrect() / 5 / (elapsed / 60)) + ' wpm' : '';
  $('#live-acc').textContent = T.keystrokes ? Math.round((T.correctKeys / T.keystrokes) * 100) + '%' : '';
}

// per-word timing of the finished test: feeds "slow words" and the practise button
function wordReport() {
  const out = { stats: {}, slow: [], missed: [] };
  if (!['time', 'words', 'ahead', 'train'].includes(T.mode)) return out;
  const first = [], last = [];
  for (let i = 0; i < T.chars.length; i++) {
    if (T.chars[i] === ' ') continue;
    const wi = T.wordOf[i];
    if (first[wi] === undefined) first[wi] = i;
    last[wi] = i;
  }
  const timed = {};
  for (let wi = 0; wi < first.length; wi++) {
    if (first[wi] === undefined || T.typed[last[wi]] === null) continue;   // not reached or unfinished
    const word = T.chars.slice(first[wi], last[wi] + 1).join('').toLowerCase();
    if (!/^[a-z]{3,}$/.test(word)) continue;
    let clean = true;
    for (let i = first[wi]; i <= last[wi]; i++) if (T.typed[i] !== T.chars[i]) clean = false;
    const v = out.stats[word] || (out.stats[word] = [0, 0, 0]);
    if (!clean || T.wordErr.has(wi)) { v[2]++; if (!out.missed.includes(word)) out.missed.push(word); }
    if (clean) {
      const dur = T.tAt[last[wi]] - T.tAt[first[wi]];
      if (dur > 0 && dur < 8000) { v[0]++; v[1] += Math.round(dur); (timed[word] = timed[word] || []).push(dur); }
    }
  }
  out.slow = Object.entries(timed)
    .map(([w, a]) => ({ w, wpm: Math.round(((w.length - 1) / 5) / (mean(a) / 60000)) }))
    .sort((a, b) => a.wpm - b.wpm).slice(0, 5);
  out.missed = out.missed.slice(0, 8);
  return out;
}
function postResult(result, extra) {
  if (EP) result.saga = 1;   // story tasks do not charge the signal
  fetch('/api/results', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ result }, extra)),
  }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { result.id = j.id; })
    .catch(() => toast('could not save this result - is server.py still running?'));
}
function paceTarget(mode, o) {
  const sub = subLabel(mode, o);
  const same = DB.results.filter(r => r.mode === mode && r.sub === sub).map(r => r.wpm);
  if (!same.length) return 0;
  const avg = mean(same.slice(-10));
  return o.pace === 'best' ? Math.max(...same) : o.pace === '+10%' ? avg * 1.1 : avg;
}
function placePacer(elapsed) {
  if (!T || !T.pacer) return;
  const f = (elapsed * T.pace * 5) / 60;
  const i = Math.min(Math.floor(f), T.spans.length - 1);
  const s = T.spans[i];
  const x = s.offsetLeft + Math.min(1, f - i) * s.offsetWidth;
  T.pacer.style.transform = 'translate(' + x + 'px,' + (s.parentElement.offsetTop + (T.LH - T.CH) / 2) + 'px)';
}

function finish(now) {
  if (T.finished) return;
  T.finished = true;
  stopTimers();
  const dur = T.limit ? T.limit : Math.max(0.2, (now - T.t0) / 1000);
  const tail = dur - T.samples.length;
  if (tail > 0.3) pushSample(r1(dur), tail);

  let correct = 0, incorrect = 0, missed = 0, extra = 0;
  for (let i = 0; i < T.chars.length; i++) {
    const t = T.typed[i];
    if (t === null || t === AUTO) continue;
    if (t === SKIP) missed++;
    else if (t === T.chars[i]) correct++;
    else incorrect++;
  }
  T.extras.forEach(v => { extra += v.length; });
  const min = dur / 60;
  const result = {
    ts: Date.now(), mode: T.mode, sub: subLabel(T.mode, T.o),
    wpm: r2(correct / 5 / min), raw: r2((correct + incorrect + extra) / 5 / min),
    acc: r2(T.keystrokes ? (T.correctKeys / T.keystrokes) * 100 : 0),
    duration: r1(dur), chars: [correct, incorrect, extra, missed],
    keystrokes: T.keystrokes, errors: T.errors,
  };
  if (T.mode === 'ahead') result.flow = T.ra.best;
  if (T.death) {
    result.game = true;
    result.words = T.wordOf[Math.min(T.pos, T.chars.length - 1)] || 0;
    result.score = Math.floor(result.words / 15);
  }
  const samples = T.samples;
  if (!T.death && (T.keystrokes < 5 || dur < 1)) { toast('test too short - not saved'); newTest(); return; }

  const same = DB.results.filter(r => r.mode === result.mode && r.sub === result.sub);
  const cmp = { n: same.length, best: Math.max(0, ...same.map(r => r.wpm)), avg: mean(same.slice(-10).map(r => r.wpm)) };
  const bigrams = {}, keys = T.keys;
  const rep = wordReport();
  const practice = [...new Set(rep.missed.concat(rep.slow.map(s => s.w)))];
  if (practice.length) lastPractice = practice;
  for (const k in T.bigrams) bigrams[k] = [T.bigrams[k][0], Math.round(T.bigrams[k][1]), T.bigrams[k][2]];
  if (T.chase && C) {
    Object.assign(result, { win: C.win, swerves: C.swerves, gap: Math.round(C.gap), chaseWpm: C.wpm });
    result.xp = Math.round((correct / 5) * (result.acc >= 98 ? 1.5 : result.acc >= 95 ? 1.2 : 1)) + (C.win ? 20 : 0);
  }
  // mistakes in words you have typed right many times before: you know them, so they count
  result.knownMiss = rep.missed.filter(w => DB.words[w] && DB.words[w][0] >= 8).length;

  award(result);
  DB.results.push(result);
  mergeCounts(DB.bigrams, bigrams);
  mergeCounts(DB.keys, keys);
  mergeCounts(DB.words, rep.stats);
  mergeCounts(DB.subs, T.subs);
  postResult(result, { bigrams, keys, words: rep.stats, subs: T.subs });

  showResult(result, samples, cmp, rep);
}
function mergeCounts(store, add) {
  for (const k in add) {
    const cur = store[k] || (store[k] = add[k].map(() => 0));
    add[k].forEach((v, i) => { cur[i] += v; });
  }
}
