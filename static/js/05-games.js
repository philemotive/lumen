// typeahead: cursor chase and missions
'use strict';

/* ------------------------------------------------------------------ minigames */
let G = null;
function stopGame() { if (G) { clearInterval(G.timer); G = null; } }
function newGame(mode) {
  stopGame();
  G = { mode, started: false, over: false, t0: 0, limit: mode === 'nvim' ? 60 : 90, score: 0, keys: 0, timer: 0 };
  if (mode === 'nvim') vgBuffer(); else lgInit();
  renderGame();
}
function gameLeft() { return G.started ? Math.max(0, Math.ceil(G.limit - (performance.now() - G.t0) / 1000)) : G.limit; }
function gameKey(e) {
  if (!G || G.over) return;
  const tok = keyToken(e);
  if (!tok) return;
  if (tok.startsWith('<C-') && !(G.mode === 'linux' && (tok === '<C-c>' || tok === '<C-u>'))) return;
  e.preventDefault();
  if (!G.started) {
    if (tok.length > 1 && tok !== 'Dead') return;          // start with a real key
    G.started = true;
    G.t0 = performance.now();
    document.body.classList.add('running');
    G.timer = setInterval(() => { if (!G) return; if (gameLeft() <= 0) finishGame(); else renderGameTop(); }, 250);
  }
  G.keys++;
  if (G.mode === 'nvim') vgKey(tok); else lgKey(tok);
  if (G && !G.over) renderGame();
}
function finishGame() {
  const g = G;
  g.over = true;
  clearInterval(g.timer);
  document.body.classList.remove('running');
  const nv = g.mode === 'nvim';
  const result = {
    ts: Date.now(), mode: g.mode, sub: 'game', unit: 'cpm', per: nv ? 'targets' : 'missions',
    wpm: r2(g.score / (g.limit / 60)), raw: 0, acc: 100, duration: g.limit, chars: [g.score, g.score, 0, 0],
    keystrokes: g.keys, errors: 0, xp: g.score * (nv ? 2 : 6),
  };
  if (nv && g.score) result.kpt = r1(g.keys / g.score);
  const same = DB.results.filter(r => r.mode === result.mode && r.sub === 'game');
  const cmp = { n: same.length, best: Math.max(0, ...same.map(r => r.wpm)), avg: mean(same.slice(-10).map(r => r.wpm)) };
  award(result);
  DB.results.push(result);
  postResult(result, {});
  showResult(result, [], cmp, { vim: [] });
}
function renderGameTop() {
  const top = $('#game-top');
  top.textContent = G.score + (G.mode === 'nvim' ? ' targets' : ' missions');
  top.appendChild(el('small', '', gameLeft() + 's left'));
}
function renderGame() {
  renderGameTop();
  if (G.mode === 'nvim') vgRender(); else lgRender();
}

/* --- nvim: cursor chase ------------------------------------------------------ */
function vgBuffer() {
  const pool = [].concat(...Object.values(D.code)).filter(x => x.split('\n').length >= 6);
  G.lines = pick(pool).split('\n').slice(0, 9);
  G.cur = { r: 0, c: 0 };
  G.want = 0; G.count = ''; G.pend = null; G.lastF = null; G.onBuf = 0;
  vgTarget();
}
function vgTarget() {
  const spots = [];
  G.lines.forEach((l, r) => { for (let c = 0; c < l.length; c++) if (l[c] !== ' ' && !(r === G.cur.r && Math.abs(c - G.cur.c) < 2)) spots.push({ r, c }); });
  G.tgt = pick(spots);
}
function vgKey(tok) {
  const cls = ch => (ch === undefined || ch === ' ' || ch === '\n' ? 0 : /\w/.test(ch) ? 1 : 2);
  const L = () => G.lines[G.cur.r], maxc = () => Math.max(0, L().length - 1);
  const firstNb = () => Math.max(0, L().search(/\S/));
  const text = G.lines.join('\n');
  const toIdx = () => G.lines.slice(0, G.cur.r).reduce((n, l) => n + l.length + 1, 0) + G.cur.c;
  const fromIdx = i => { let r = 0; while (i > G.lines[r].length) { i -= G.lines[r].length + 1; r++; } G.cur = { r, c: Math.min(i, Math.max(0, G.lines[r].length - 1)) }; };
  const ch = tok === '<Space>' ? ' ' : tok === 'Dead' ? '^' : tok;   // ^ is a dead key on some layouts
  if (G.pend && 'fFtT'.includes(G.pend)) {
    if (ch.length === 1) { G.lastF = { type: G.pend, ch }; vgFind(G.pend, ch); }
    G.pend = null; G.count = '';
  } else if (G.pend === 'g') {
    if (ch === 'g') { G.cur.r = G.count ? Math.min(G.lines.length - 1, +G.count - 1) : 0; G.cur.c = firstNb(); G.want = G.cur.c; }
    G.pend = null; G.count = '';
  } else if (/^[1-9]$/.test(ch) || (ch === '0' && G.count)) {
    G.count = (G.count + ch).slice(0, 2);
  } else {
    const n = G.count ? +G.count : 1, last = G.lines.length - 1;
    let moved = true;
    if (ch === 'h') { G.cur.c = Math.max(0, G.cur.c - n); G.want = G.cur.c; }
    else if (ch === 'l') { G.cur.c = Math.min(maxc(), G.cur.c + n); G.want = G.cur.c; }
    else if (ch === 'j' || ch === 'k') { G.cur.r = Math.max(0, Math.min(last, G.cur.r + (ch === 'j' ? n : -n))); G.cur.c = Math.min(maxc(), G.want); }
    else if (ch === '0') { G.cur.c = 0; G.want = 0; }
    else if (ch === '^') { G.cur.c = firstNb(); G.want = G.cur.c; }
    else if (ch === '$') { G.cur.c = maxc(); G.want = 1e9; }
    else if (ch === 'G') { G.cur.r = G.count ? Math.min(last, n - 1) : last; G.cur.c = firstNb(); G.want = G.cur.c; }
    else if (ch === 'w' || ch === 'b' || ch === 'e') {
      let i = toIdx();
      const N = text.length;
      for (let k = 0; k < n; k++) {
        if (ch === 'w') {
          const c0 = cls(text[i]);
          if (c0) while (i < N && cls(text[i]) === c0) i++;
          while (i < N && cls(text[i]) === 0) i++;
          if (i >= N) i = N - 1;
        } else if (ch === 'e') {
          if (i < N - 1) i++;
          while (i < N - 1 && cls(text[i]) === 0) i++;
          const c0 = cls(text[i]);
          while (i < N - 1 && cls(text[i + 1]) === c0) i++;
        } else {
          if (i > 0) i--;
          while (i > 0 && cls(text[i]) === 0) i--;
          const c0 = cls(text[i]);
          while (i > 0 && cls(text[i - 1]) === c0) i--;
        }
      }
      fromIdx(i);
      G.want = G.cur.c;
    }
    else if (ch === 'g' || 'fFtT'.includes(ch)) { G.pend = ch; moved = false; }
    else if (ch === ';' && G.lastF) vgFind(G.lastF.type, G.lastF.ch, true);
    else moved = false;
    if (moved || !G.pend) { if (!G.pend) G.count = ''; }
  }
  if (G.cur.r === G.tgt.r && G.cur.c === G.tgt.c) {
    G.score++;
    if (++G.onBuf >= 5) vgBuffer(); else vgTarget();
  }
}
function vgFind(type, ch, again) {
  const l = G.lines[G.cur.r], c = G.cur.c;
  let i = -1;
  if (type === 'f') i = l.indexOf(ch, c + 1);
  else if (type === 't') { i = l.indexOf(ch, c + (again ? 2 : 1)); if (i > 0) i--; else i = -1; }
  else if (type === 'F') i = c > 0 ? l.lastIndexOf(ch, c - 1) : -1;
  else { i = c > (again ? 1 : 0) ? l.lastIndexOf(ch, c - (again ? 2 : 1)) : -1; if (i >= 0) i++; }
  if (i >= 0 && i < l.length) { G.cur.c = i; G.want = i; }
}
function vgRender() {
  const task = $('#game-task');
  task.textContent = 'move the cursor onto the ';
  task.appendChild(el('span', 'hl', 'marked'));
  task.appendChild(document.createTextNode(' character'));
  task.appendChild(el('small', '', G.count || G.pend ? 'typed: ' + G.count + (G.pend || '') : 'fewer keys = better motions'));
  const scr = $('#game-screen');
  scr.innerHTML = '';
  G.lines.forEach((l, r) => {
    const line = l.length ? l : ' ';
    for (let c = 0; c < line.length; c++) {
      const isC = r === G.cur.r && c === G.cur.c, isT = r === G.tgt.r && c === G.tgt.c;
      if (isC || isT) scr.appendChild(el('span', isC ? 'cur' : 'tgt', line[c]));
      else scr.appendChild(document.createTextNode(line[c]));
    }
    scr.appendChild(document.createTextNode('\n'));
  });
  $('#game-help').textContent = 'h j k l   w b e   0 ^ $   gg G   f t F T + character   ;   counts like 3j';
}

/* --- linux: missions in a small simulated file system ------------------------- */
const dirN = kids => ({ d: true, kids });
const fileN = () => ({ d: false });
function lgInit() {
  G.fs = dirN({ home: dirN({ you: dirN({
    projects: dirN({
      app: dirN({ src: dirN({ 'main.py': fileN(), 'utils.py': fileN() }), build: dirN({ 'out.bin': fileN() }), 'README.md': fileN(), 'old.txt': fileN(), 'config.yml': fileN() }),
      site: dirN({ 'index.html': fileN(), 'style.css': fileN() }),
      'notes.txt': fileN(),
    }),
    downloads: dirN({ 'data.zip': fileN(), 'tmp.log': fileN(), 'photo.png': fileN() }),
    'todo.txt': fileN(),
  }) }) });
  G.cwd = ['home', 'you'];
  G.prev = null; G.out = []; G.line = ''; G.last = null; G.mType = -1;
  lgMission();
}
const lgNode = path => path.reduce((n, p) => (n && n.d ? n.kids[p] : undefined), G.fs);
function lgResolve(str) {
  let parts;
  if (str.startsWith('/')) parts = [];
  else if (str === '~' || str.startsWith('~/')) { parts = ['home', 'you']; str = str.slice(1); }
  else parts = G.cwd.slice();
  for (const p of str.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') parts.pop(); else parts.push(p);
  }
  return parts;
}
const lgShow = path => { const s = '/' + path.join('/'); return s.startsWith('/home/you') ? '~' + s.slice(9) : s; };
function lgRun(line) {
  const out = t => G.out.push({ t });
  const args = line.trim().split(/\s+/).filter(Boolean);
  if (!args.length) return;
  const cmd = args.shift();
  const flags = args.filter(a => /^-./.test(a)), ps = args.filter(a => !/^-./.test(a));
  const rec = flags.some(f => /[rR]/.test(f));
  G.last = { cmd, ok: false, arg: '' };
  const done = arg => { G.last.ok = true; G.last.arg = arg || ''; };
  const parentOf = path => lgNode(path.slice(0, -1));
  const clone = n => (n.d ? dirN(Object.fromEntries(Object.entries(n.kids).map(([k, v]) => [k, clone(v)]))) : fileN());
  if (cmd === 'pwd') { out('/' + G.cwd.join('/')); done(); }
  else if (cmd === 'clear') { G.out = []; done(); }
  else if (cmd === 'ls') {
    const path = ps[0] ? lgResolve(ps[0]) : G.cwd, n = lgNode(path);
    if (!n) return out('ls: ' + ps[0] + ': No such file or directory');
    const all = flags.some(f => f.includes('a'));
    out(n.d ? Object.keys(n.kids).filter(k => all || !k.startsWith('.')).sort().map(k => k + (n.kids[k].d ? '/' : '')).join('  ') || '(empty)' : ps[0]);
    done(path.join('/'));
  } else if (cmd === 'cd') {
    let path;
    if (!ps[0]) path = ['home', 'you'];
    else if (ps[0] === '-') { if (!G.prev) return out('cd: no previous directory'); path = G.prev; }
    else path = lgResolve(ps[0]);
    const n = lgNode(path);
    if (!n) return out('cd: no such file or directory: ' + ps[0]);
    if (!n.d) return out('cd: not a directory: ' + ps[0]);
    G.prev = G.cwd; G.cwd = path; done();
  } else if (cmd === 'mkdir' || cmd === 'touch') {
    if (!ps.length) return out(cmd + ': missing name');
    for (const p of ps) {
      const path = lgResolve(p);
      if (cmd === 'mkdir' && flags.some(f => f.includes('p'))) {
        let n = G.fs;
        for (const part of path) { if (!n.kids[part]) n.kids[part] = dirN({}); n = n.kids[part]; if (!n.d) return out('mkdir: ' + p + ': Not a directory'); }
        continue;
      }
      const par = parentOf(path), name = path[path.length - 1];
      if (!par || !par.d || !name) return out(cmd + ': ' + p + ': No such file or directory');
      if (par.kids[name]) { if (cmd === 'mkdir') return out('mkdir: ' + p + ': File exists'); continue; }
      par.kids[name] = cmd === 'mkdir' ? dirN({}) : fileN();
    }
    done();
  } else if (cmd === 'rm') {
    if (!ps.length) return out('rm: missing name');
    for (const p of ps) {
      const path = lgResolve(p), n = lgNode(path);
      if (!n || !path.length) return out('rm: ' + p + ': No such file or directory');
      if (n.d && !rec) return out('rm: ' + p + ': is a directory (use rm -r)');
      if (path.every((x, i) => G.cwd[i] === x)) return out('rm: ' + p + ': you are inside this directory');
      delete parentOf(path).kids[path[path.length - 1]];
    }
    done();
  } else if (cmd === 'mv' || cmd === 'cp') {
    if (ps.length !== 2) return out(cmd + ': needs a source and a destination');
    const from = lgResolve(ps[0]), n = lgNode(from);
    if (!n || !from.length) return out(cmd + ': ' + ps[0] + ': No such file or directory');
    if (cmd === 'cp' && n.d && !rec) return out('cp: ' + ps[0] + ' is a directory (use cp -r)');
    if (cmd === 'mv' && from.every((x, i) => G.cwd[i] === x)) return out('mv: ' + ps[0] + ': you are inside this directory');
    let to = lgResolve(ps[1]);
    const dest = lgNode(to);
    if (dest && dest.d) to = to.concat(from[from.length - 1]);
    const par = parentOf(to);
    if (!par || !par.d || !to.length) return out(cmd + ': ' + ps[1] + ': No such file or directory');
    if (to.join('/') === from.join('/')) return out(cmd + ': source and destination are the same');
    par.kids[to[to.length - 1]] = cmd === 'cp' ? clone(n) : n;
    if (cmd === 'mv') delete parentOf(from).kids[from[from.length - 1]];
    done();
  } else if (cmd === 'cat') {
    if (!ps[0]) return out('cat: missing file name');
    const path = lgResolve(ps[0]), n = lgNode(path);
    if (!n) return out('cat: ' + ps[0] + ': No such file or directory');
    if (n.d) return out('cat: ' + ps[0] + ': Is a directory');
    out('(the contents of ' + path[path.length - 1] + ')');
    done(path.join('/'));
  } else out(cmd + ': not available here. this game knows: pwd ls cd mkdir touch rm mv cp cat clear');
}
function lgMission() {
  const kids = () => lgNode(G.cwd).kids;
  const names = d => Object.keys(kids()).filter(k => kids()[k].d === d);
  const here = n => G.cwd.concat(n);
  const fresh = list => list.filter(x => !kids()[x]);
  const M = [
    () => { const n = pick(names(true)); if (!n) return null; const w = here(n).join('/'); return { parts: ['go into the directory ', [n]], hint: 'cd ' + n, ok: () => G.cwd.join('/') === w }; },
    () => { if (G.cwd.length <= 2) return null; const w = G.cwd.slice(0, -1).join('/'); return { parts: ['go ', ['up'], ' one directory'], hint: 'cd ..', ok: () => G.cwd.join('/') === w }; },
    () => (G.cwd.length <= 3 ? null : { parts: ['go back to your ', ['home'], ' directory'], hint: 'cd ~', ok: () => G.cwd.join('/') === 'home/you' }),
    () => { const n = pick(fresh(['demo', 'docs', 'tests', 'assets', 'scripts', 'backup'])); if (!n) return null; const p = here(n); return { parts: ['create a directory named ', [n]], hint: 'mkdir ' + n, ok: () => { const x = lgNode(p); return !!x && x.d; } }; },
    () => { const n = pick(fresh(['ideas.txt', 'notes.md', 'setup.sh', 'draft.txt', 'test.py'])); if (!n) return null; const p = here(n); return { parts: ['create an empty file named ', [n]], hint: 'touch ' + n, ok: () => { const x = lgNode(p); return !!x && !x.d; } }; },
    () => { const n = pick(names(false)); if (!n) return null; const p = here(n); return { parts: ['delete the file ', [n]], hint: 'rm ' + n, ok: () => !lgNode(p) }; },
    () => { const n = pick(names(true)); if (!n) return null; const p = here(n); return { parts: ['delete the directory ', [n], ' and everything in it'], hint: 'rm -r ' + n, ok: () => !lgNode(p) }; },
    () => { const n = pick(names(false)), to = pick(fresh(['final.txt', 'archive.md', 'renamed.txt', 'keep.txt'])); if (!n || !to) return null; const a = here(n), b = here(to); return { parts: ['rename ', [n], ' to ', [to]], hint: 'mv ' + n + ' ' + to, ok: () => !lgNode(a) && !!lgNode(b) }; },
    () => { const n = pick(names(false)); if (!n || kids()[n + '.bak']) return null; const a = here(n), b = here(n + '.bak'); return { parts: ['copy ', [n], ' to ', [n + '.bak']], hint: 'cp ' + n + ' ' + n + '.bak', ok: () => !!lgNode(a) && !!lgNode(b) }; },
    () => { const n = pick(names(false)); if (!n) return null; const w = here(n).join('/'); return { parts: ['print the file ', [n]], hint: 'cat ' + n, ok: () => !!G.last && G.last.cmd === 'cat' && G.last.ok && G.last.arg === w }; },
    () => ({ parts: ['show ', ['where you are'], ' (the full path)'], hint: 'pwd', ok: () => !!G.last && G.last.cmd === 'pwd' }),
    () => ({ parts: ['list the files in ', ['this'], ' directory'], hint: 'ls', ok: () => !!G.last && G.last.cmd === 'ls' && G.last.ok && G.last.arg === G.cwd.join('/') }),
  ];
  for (let guard = 0; guard < 60; guard++) {
    const i = rand(M.length);
    if (i === G.mType) continue;
    const m = M[i]();
    if (m) { G.m = m; G.mType = i; G.tries = 0; G.last = null; G.mAt = G.cwd.join('/'); return; }
  }
  G.m = M[10](); G.mType = 10; G.tries = 0; G.last = null; G.mAt = G.cwd.join('/');
}
function lgKey(tok) {
  if (tok === '<CR>') {
    const line = G.line;
    G.out.push({ p: lgShow(G.cwd), t: line });
    G.line = '';
    if (!line.trim()) return;
    lgRun(line);
    if (G.m.ok()) { G.score++; G.out.push({ t: 'mission done', ok: true }); lgMission(); }
    else if (G.cwd.join('/') !== G.mAt || ++G.tries >= 5) { lgMission(); G.out.push({ t: 'new task for where you are now' }); }
    G.out = G.out.slice(-5);
  } else if (tok === '<BS>') G.line = G.line.slice(0, -1);
  else if (tok === '<C-c>' || tok === '<C-u>') G.line = '';
  else if (tok === '<Space>') G.line += ' ';
  else if (tok.length === 1 && G.line.length < 60) G.line += tok;
}
function lgRender() {
  const task = $('#game-task');
  task.innerHTML = '';
  for (const part of G.m.parts) task.appendChild(typeof part === 'string' ? document.createTextNode(part) : el('span', 'hl', part[0]));
  task.appendChild(el('small', '', G.tries >= 2 ? 'answer: ' + G.m.hint : 'type the command and press enter'));
  const scr = $('#game-screen');
  scr.innerHTML = '';
  const add = (t, cls) => scr.appendChild(cls ? el('span', cls, t) : document.createTextNode(t));
  // what is here: the current directory, two levels deep
  add(lgShow(G.cwd) + '\n', 'dir');
  const list = (node, indent, deep) => {
    const keys = Object.keys(node.kids).sort((a, b) => node.kids[b].d - node.kids[a].d || a.localeCompare(b));
    keys.forEach((k, i) => {
      add(indent + (i === keys.length - 1 ? '`-- ' : '|-- '), 'dim');
      add(k + (node.kids[k].d ? '/' : '') + '\n', node.kids[k].d ? 'dir' : '');
      if (node.kids[k].d && deep) list(node.kids[k], indent + (i === keys.length - 1 ? '    ' : '|   '), false);
    });
    if (!keys.length) add(indent + '(empty)\n', 'dim');
  };
  list(lgNode(G.cwd), '', true);
  add('\n');
  for (const o of G.out) {
    if (o.p != null) { add(o.p + ' $ ', 'dim'); add(o.t + '\n', 'dim'); }
    else add(o.t + '\n', o.ok ? 'okl' : '');
  }
  add(lgShow(G.cwd) + ' $ ', 'prompt');
  add(G.line, 'typed');
  add(' ', 'cur');
  $('#game-help').textContent = 'pwd  ls  cd  mkdir  touch  rm  mv  cp  cat  clear      ctrl-c clears the line';
}
