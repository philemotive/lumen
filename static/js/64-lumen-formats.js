// Lumen question formats: the same card, asked in a shape you can see from across the room.
// Everything is generated from the card data, nothing is written by hand.
//
//   fix    FIX IT       a broken version of the answer as a red terminal line (a typo in the command word,
//                       a wrong flag letter, a sibling command's flag, swapped arguments, a missing
//                       character). Type the whole correct answer. Erroneous examples: Große & Renkl 2007.
//   gap    FILL THE GAP the task and the answer with one meaningful token blanked (a flag, a subcommand,
//                       an argument, a key). Type the whole answer. The blank never shows its length.
//   out    WHAT MADE THIS   (off) the card's real output (linux, net, git, tmux) or the nvim before → after.
//                       Type the command. No part of the answer is on screen, so it grades as a recall.
//   speed  SPEED ROUND  elites and guardians: three known cards under a timer bar. Each clean answer in
//                       time chains +1, +2, +3 damage. Too slow or a miss breaks the chain (no extra cost).
//
// fix, gap and out are switched off. fix and gap show the answer; an output alone is not a fair question: more than
// one command can have made it (git branch -d and -D print the same line). Their code stays for reference.
// Honesty for the scheduler: fix and gap show most of the answer, so they are cues. They only appear on
// known cards that are not due (practice, where a right answer moves no schedule), deal one less damage
// and cannot be bet on. If a saved cue question is resumed after the card fell due, it grades as guided.
// A miss is a real miss in every format: you could not produce the command even with it on screen.
// Grading is always the card's own answer (correct() in 65-lumen.js).
'use strict';
const LumenFormats = (() => {
  let api = null;
  const LABEL = { fix: 'Fix it', gap: 'Fill the gap', out: 'What made this', speed: 'Speed round' };
  const CUE = new Set(['fix', 'gap']);
  const OFF = new Set(['fix', 'gap', 'out']);
  const OPS = /^(\||\|\||&&|;|>|>>|<|2>&1|&|\\)$/;
  const MULTI = new Set(['git', 'tmux']);
  const norm = s => String(s).trim().replace(/\s+/g, ' ');

  // the card api from 65-lumen.js: txt, correct, solutionPattern, sent, cards, known
  function use(a) { api = a; cache = null; }

  // split on spaces outside quotes
  function tokens(s) {
    const out = [];
    let cur = '', q = null;
    for (const ch of String(s)) {
      if (q) {
        cur += ch;
        if (ch === q) q = null;
      } else if (ch === '"' || ch === "'") {
        q = ch;
        cur += ch;
      } else if (ch === ' ') {
        if (cur) out.push(cur);
        cur = '';
      } else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* ---------------------------------------------------------------- every answer, to never show one broken */
  let cache = null;
  function index() {
    const cards = api.cards();
    if (cache && cache.n === cards.length) return cache;
    const said = new Set(), byHead = new Map(), flags = new Map(), outs = new Map(), scenes = new Map();
    for (const x of cards) {
      for (const s of spellings(x)) {
        said.add(s);
        const head = tokens(s)[0] || '';
        if (!byHead.has(head)) byHead.set(head, new Set());
        byHead.get(head).add(x);
        if (head === 'tmux') {
          const rest = tokens(s)[1] || '';
          if (!byHead.has(rest)) byHead.set(rest, new Set());
          byHead.get(rest).add(x);
        }
      }
      const t = tokens(api.txt(x));
      const head = headOf(t);
      for (const tok of t) if (/^-{1,2}[A-Za-z]/.test(tok)) {
        const key = x.deck + ' ' + head;
        if (!flags.has(key)) flags.set(key, new Set());
        flags.get(key).add(tok);
        if (!flags.has(x.deck)) flags.set(x.deck, new Set());
        flags.get(x.deck).add(tok);
      }
      if (x.m) outs.set(norm(x.m), (outs.get(norm(x.m)) || 0) + 1);
      if (x.b && x.a) {
        const k = x.ctx + '\n' + x.b + '\n' + x.a;
        scenes.set(k, (scenes.get(k) || 0) + 1);
      }
    }
    return (cache = { n: cards.length, said, byHead, flags, outs, scenes });
  }
  function spellings(x) {
    return [x.keys, ...(x.altKeys || [])].filter(Boolean).map(k => norm(api.txt({ ...x, keys: k })));
  }
  // the program and, for git and tmux, its subcommand: what sibling flags are grouped by
  function headOf(t) {
    const i = t[0] === 'sudo' ? 1 : 0;
    return MULTI.has(t[i]) && t[i + 1] ? t[i] + ' ' + t[i + 1] : t[i] || '';
  }
  // A broken line must be wrong for this card and must not be any card's right answer.
  function isAnswer(line) {
    const I = index(), n = norm(line);
    if (I.said.has(n)) return true;
    const t = tokens(n), heads = new Set([t[0], t[1]]);
    for (const h of heads) for (const x of I.byHead.get(h) || []) if (api.correct(x, n)) return true;
    return false;
  }

  /* ---------------------------------------------------------------- eligibility */
  const typed = c => !c.quiz && (c.raw || (c.deck === 'nvim' && /^:[a-z%]/i.test(api.txt(c))));
  function canFix(c) {
    const t = api.txt(c);
    return typed(c) && t.length >= 4 && t.length <= 70;
  }
  function canGap(c) {
    if (c.quiz || api.solutionPattern(c).test(c.desc)) return false;
    return tokens(api.txt(c)).length >= 2;
  }
  function outOf(c) {
    if (c.quiz) return null;
    const I = index(), leak = api.solutionPattern(c);
    if (c.deck === 'nvim') {
      if (!c.b || !c.a || c.b === c.a || I.scenes.get(c.ctx + '\n' + c.b + '\n' + c.a) > 1) return null;
      if (c.b.split('\n').length > 7 || c.a.split('\n').length > 7) return null;
      return { b: c.b, a: c.a, ctx: c.ctx };
    }
    const m = c.m && String(c.m);
    if (!m || /^\(/.test(m.trim()) || m.length > 420 || m.split('\n').length > 8) return null;
    if (I.outs.get(norm(m)) > 1 || leak.test(m)) return null;
    return { m };
  }
  function eligible(c) {
    const out = [];
    if (canFix(c) && fixes(c).length) out.push('fix');
    if (canGap(c) && gaps(c).length) out.push('gap');
    if (outOf(c)) out.push('out');
    return out;
  }

  /* ---------------------------------------------------------------- fix it */
  const swapIn = (w, i) => w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
  function wordTypos(w) {
    const out = [];
    for (let i = 1; i < w.length - 1; i++) if (w[i] !== w[i + 1]) out.push(swapIn(w, i));
    for (let i = 1; i < w.length; i++) if (w[i] !== w[i - 1]) out.push(w.slice(0, i) + w.slice(i + 1));
    return out;
  }
  // every broken version of the answer, with what kind of mistake it is and what the terminal says
  function fixes(c) {
    const text = api.txt(c), t = tokens(text), out = [];
    const add = (line, kind, err) => {
      if (norm(line) === norm(text) || api.correct(c, line) || isAnswer(line)) return;
      if (!out.some(o => o.line === line)) out.push({ line, kind, err: err || '' });
    };
    const put = (i, tok) => t.map((x, j) => (j === i ? tok : x)).join(' ');
    if (c.deck === 'nvim') {
      const m = /^:([a-z]{2,})(.*)$/i.exec(text);
      if (m) for (const w of wordTypos(m[1])) add(':' + w + m[2], 'word', 'E492: Not an editor command: ' + w + m[2]);
      for (let i = 1; i < text.length; i++) if (/[/%!]/.test(text[i])) add(text.slice(0, i) + text.slice(i + 1), 'drop');
      return out;
    }
    const ci = t[0] === 'sudo' ? 1 : 0, cmd = t[ci];
    // a typo in the command word, and for git and tmux in the subcommand
    if (/^[a-z][a-z0-9]{2,}$/.test(cmd || '')) for (const w of wordTypos(cmd)) add(put(ci, w), 'word', 'zsh: command not found: ' + w);
    const sub = t[ci + 1];
    if (MULTI.has(cmd) && /^[a-z][a-z-]{2,}$/.test(sub || '')) for (const w of wordTypos(sub)) {
      add(put(ci + 1, w), 'word', cmd === 'git' ? "git: '" + w + "' is not a git command. See 'git --help'." : 'unknown command: ' + w);
    }
    // a wrong flag letter, or the flag of a sibling command
    const I = index(), head = headOf(t);
    const near = [...(I.flags.get(c.deck + ' ' + head) || [])], far = [...(I.flags.get(c.deck) || [])];
    t.forEach((tok, i) => {
      if (/^-[A-Za-z]+$/.test(tok)) {
        const mine = new Set(tok.slice(1).toLowerCase());
        const letters = [...new Set([...near, ...far].filter(f => /^-[A-Za-z]+$/.test(f)).join('').replace(/-/g, ''))]
          .filter(ch => !mine.has(ch.toLowerCase()));
        for (let j = 1; j < tok.length; j++) for (const ch of letters) add(put(i, tok.slice(0, j) + ch + tok.slice(j + 1)), 'flag');
      } else if (/^--[a-z][a-z-]+$/.test(tok)) {
        for (const f of [...near, ...far]) if (/^--[a-z]/.test(f) && !t.includes(f)) add(put(i, f), 'flag');
      }
    });
    // two arguments in the wrong order (only in the first command of a pipeline)
    const end = t.findIndex(x => OPS.test(x)), seg = end < 0 ? t.length : end;
    const from = ci + (MULTI.has(cmd) ? 2 : 1);
    const args = [];
    for (let i = from; i < seg; i++) if (!/^-/.test(t[i])) args.push(i);
    for (let a = 0; a < args.length; a++) for (let b = a + 1; b < args.length; b++) {
      const [i, j] = [args[a], args[b]];
      if (t[i] === t[j]) continue;
      add(t.map((x, k) => (k === i ? t[j] : k === j ? t[i] : x)).join(' '), 'swap');
    }
    // a missing character: a quote, a slash, a dot, a colon, a pipe...
    for (let i = 1; i < text.length; i++) {
      if (!/['"/.:=|@~]/.test(text[i])) continue;
      const line = text.slice(0, i) + text.slice(i + 1);
      if (tokens(line).length === t.length) add(line, 'drop');
    }
    return out;
  }
  const HINT = { flag: 'One flag is wrong.', swap: 'Two arguments are in the wrong order.', drop: 'A character is missing.', word: '' };
  function makeFix(c, rng = Math.random) {
    const all = fixes(c);
    if (!all.length) return null;
    // pick the kind of mistake first, so typos do not crowd out the rest
    const kinds = [...new Set(all.map(o => o.kind))];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const options = all.filter(o => o.kind === kind);
    const o = options[Math.floor(rng() * options.length)];
    return { k: 'fix', id: c.id, line: o.line, kind: o.kind, err: o.err, hint: HINT[o.kind] };
  }

  /* ---------------------------------------------------------------- fill the gap */
  function gaps(c) {
    const text = api.txt(c), t = tokens(text);
    if (t.length < 2) return [];
    const desc = ' ' + String(c.desc || '').toLowerCase() + ' ';
    const said = x => desc.includes(x.toLowerCase().replace(/^["']|["']$/g, ''));
    const once = x => t.filter(y => y === x).length === 1;
    const chord = /^C-.$/.test(t[0]);
    const leak = api.solutionPattern(c);
    const out = [];
    t.forEach((x, i) => {
      if (OPS.test(x) || !once(x) || said(x)) return;
      if (x.length < 2 && !(chord && i === t.length - 1)) return;
      if (/^C-.$/.test(x)) return;
      const show = t.map((y, j) => (j === i ? '___' : y)).join(' ');
      if (leak.test(show)) return;
      // what is worth remembering first: a flag, the subcommand, an argument, then the program
      const rank = /^-/.test(x) ? 0 : i === 1 && MULTI.has(t[0]) ? 1 : chord ? 1 : i > 0 ? 2 : 3;
      out.push({ i, show, rank });
    });
    return out.sort((a, b) => a.rank - b.rank);
  }
  function makeGap(c, rng = Math.random) {
    const all = gaps(c);
    if (!all.length) return null;
    const best = all.filter(g => g.rank === all[0].rank);
    const g = best[Math.floor(rng() * best.length)];
    return { k: 'gap', id: c.id, show: g.show, i: g.i };
  }

  /* ---------------------------------------------------------------- output → command */
  function makeOut(c) {
    const o = outOf(c);
    return o ? { k: 'out', id: c.id, ...o } : null;
  }
  function make(kind, c, rng) {
    return kind === 'fix' ? canFix(c) && makeFix(c, rng) || null : kind === 'gap' ? canGap(c) && makeGap(c, rng) || null
      : kind === 'out' ? makeOut(c) : null;
  }

  /* ---------------------------------------------------------------- when a format appears */
  const SPEED_MS = n => 3000 + 200 * n;
  function choose(Q, foe, R, rng) {
    const c = Q.c, known = api.known(c);
    if (!known) return null;
    // a speed round runs for three known cards in a row
    if (foe.speed?.left > 0) return { k: 'speed', id: c.id, n: 4 - foe.speed.left, ms: SPEED_MS(Q.text.length) };
    if ((foe.pack || foe.boss) && !foe.chain && !foe.speedDone && R.floor >= 2 && R.fmtLast !== 'speed' && rng() < 0.3) {
      foe.speedDone = true;
      foe.speed = { left: 3, chain: 0 };
      return { k: 'speed', id: c.id, n: 1, ms: SPEED_MS(Q.text.length) };
    }
    // fix and gap show the answer on screen (with a typo or a blank): the player wants every question
    // from memory, so they are never chosen
    const w = { plain: 5 };
    const kinds = eligible(c).filter(k => !OFF.has(k));
    for (const k of kinds) w[k] = k === 'gap' ? 1.5 : 2;
    // creatures have their tastes: echoes and mimics show your miss broken, kindred shoals the sibling's
    // flag, the packet shoal and the branch whale (net, git) and the ink veil the output
    if (w.fix && (foe.echo === c.id || foe.mimicId === c.id || foe.kin)) w.fix += 3;
    if (w.out && (foe.v === 3 || foe.v === 4 || foe.move === 'veil')) w.out += 2;
    if (w.fix && foe.boss) w.fix += 1;
    if (R.fmtLast && R.fmtLast !== 'plain') delete w[R.fmtLast];
    let roll = rng() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, n] of Object.entries(w)) {
      roll -= n;
      if (roll <= 0) return k === 'plain' ? null : make(k, c, rng);
    }
    return null;
  }

  // ask(): give the question its format, or keep the saved one on a resume
  function attach(Q, { foe, R, fresh, saved, rng = Math.random }) {
    if (!api || !Q?.c || Q.phase !== 'ask' || Q.situation) return;
    const c = Q.c;
    let f = null;
    if (!fresh) f = saved?.f && saved.f.id === c.id && LABEL[saved.f.k] && !OFF.has(saved.f.k) ? saved.f : null;
    else {
      f = choose(Q, foe, R, rng);
      R.fmtLast = f ? f.k : 'plain';
    }
    if (!f) return;
    Q.fmt = f;
    if (f.k === 'speed') return;
    Q.ask = null;
    Q.v = 0;
    Q.text = api.txt(c);
    const task = api.sent(c.desc);
    const rest = (Q.clues || []).filter(s => s !== task);
    Q.clues = f.k === 'out' && !api.solutionPattern(c).test(c.desc) ? [task, ...rest].slice(0, 4) : rest;
  }
  const cue = Q => !!Q?.fmt && CUE.has(Q.fmt.k);

  // submit(): what the format changes about this answer
  function resolve(Q, foe, ok, ms) {
    const f = Q?.fmt;
    if (!f) return {};
    if (f.k !== 'speed') return { cue: CUE.has(f.k) };
    const sp = foe.speed || { left: 1, chain: 0 };
    let bonus = 0, label = '';
    if (ok && !Q.lantern && ms <= f.ms) {
      sp.chain++;
      bonus = sp.chain;
      label = 'Speed chain ×' + sp.chain + '  +' + bonus;
    } else {
      sp.left = 0;
      label = ok ? 'Too slow · the chain breaks' : '';
    }
    sp.left--;
    foe.speed = sp.left > 0 ? sp : null;
    return { bonus, label };
  }

  /* ---------------------------------------------------------------- what it looks like */
  const h = (tag, cls, text) => el(tag, cls, text);
  function chip(f) {
    const b = h('span', 'lmf-chip lmf-' + f.k, LABEL[f.k]);
    if (f.k === 'speed') b.append(h('small', '', ' ' + f.n + '/3'));
    return b;
  }
  // nvim before / after: § is the cursor, ¦ the insert cursor, «...» a selection
  function scene(s) {
    const pre = h('pre', 'lmf-buf');
    let sel = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '«') { sel = true; continue; }
      if (ch === '»') { sel = false; continue; }
      if (ch === '¦') { pre.append(h('i', 'lmf-bar')); continue; }
      if (ch === '§') {
        const next = s[i + 1] && s[i + 1] !== '\n' ? s[++i] : ' ';
        pre.append(h('b', 'lmf-cur', next));
        continue;
      }
      pre.append(sel ? h('mark', '', ch) : document.createTextNode(ch));
    }
    return pre;
  }
  // fightView(): draws the question. Returns true when it replaced the normal question.
  function view(box, Q, c) {
    const f = Q?.fmt;
    if (!f || !api || !['ask', 'wrong', 'done'].includes(Q.phase)) return false;
    box.classList.add('lmf', 'lmf-is-' + f.k);
    if (f.k === 'speed') {
      box.append(chip(f));
      if (Q.phase === 'ask') {
        const bar = h('div', 'lmf-timer');
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', 'Speed round: ' + Math.round(f.ms / 1000) + ' seconds for a chain hit');
        const fill = h('i');
        fill.style.animationDuration = f.ms + 'ms';
        fill.style.animationDelay = -Math.max(0, performance.now() - Q.tShown) + 'ms';
        bar.append(fill, h('small', '', Math.round(f.ms / 1000) + ' s'));
        box.append(bar);
      }
      return false;
    }
    box.append(chip(f));
    if (f.k === 'fix') {
      box.append(h('h2', '', api.sent(c.desc)));
      const term = h('div', 'lmf-term');
      term.append(h('code', 'lmf-bad', (c.deck === 'nvim' ? '' : '$ ') + f.line));
      if (f.err) term.append(h('code', 'lmf-err', f.err));
      box.append(term, h('p', 'lmf-hint', (f.hint ? f.hint + ' ' : '') + 'Type the whole command, fixed.'));
    } else if (f.k === 'gap') {
      box.append(h('h2', '', api.sent(c.desc)));
      const line = h('code', 'lmf-gapline');
      f.show.split('___').forEach((part, i) => {
        if (i) line.append(h('span', 'lmf-blank', '   '));
        line.append(part);
      });
      box.append(line, h('p', 'lmf-hint', 'Type the whole command with the gap filled.'));
    } else if (f.k === 'out') {
      if (f.m != null) {
        box.append(h('h2', '', 'Which command printed this?'));
        box.append(h('pre', 'lm-snippet lmf-output', f.m));
      } else {
        box.append(h('h2', '', 'Which keys turn the first into the second?' + (f.ctx && f.ctx !== 'normal' ? ' (' + f.ctx + ' mode)' : '')));
        const ba = h('div', 'lmf-ba');
        ba.append(scene(f.b), h('span', 'lmf-arrow', '→'), scene(f.a));
        box.append(ba);
      }
      if (Q.phase === 'wrong') box.append(h('p', 'lm-card-task', 'The card: ' + api.sent(c.desc)));
    }
    return true;
  }

  return { use, attach, resolve, cue, view, eligible, make, fixes, gaps, tokens, isAnswer, LABEL };
})();
