// typeahead: the puzzles of root. each one simulates the real thing instead of asking about it:
//   dungeon  a little file system with fog: pick a command (ls, cd, cat, chmod +x, rm, ./), tap its target
//   git      a real commit graph: play git cards until it looks like the goal
//   pipe     a text file and a goal output: build the pipe, run it, watch the data flow
//   ptr      memory boxes and arrows: run lines of C until the memory matches the goal
// every puzzle: make(spec, g), render(stage, g), goal(box, g), stars(g), hint(g), heal(g), more(g),
// related() (the deck cards it is about), lostText(g), key(g, k, num), tut (how it works)
'use strict';

const PZ = {};
const pzCards = (deck, units) => DECKS[deck].cards.filter(c => units.includes(DECKS[deck].units[c.unit].name));
const pzWin = g => {
  sfx('win');
  setTimeout(() => {
    if (GM !== g || g.phase !== 'play') return;
    // a raid: on to the next puzzle, the stars of each stage count
    if (g.raid && g.raid.i < g.raid.stages.length - 1) {
      g.raid.stars.push(PZ[g.mech].stars(g));
      g.raid.i++;
      g.mech = g.raid.stages[g.raid.i];
      PZ[g.mech].make(g.spec, g);
      g.raidBanner = true;
      renderLevels();
      return;
    }
    gmEnd(true);
  }, 700);
};

/* ------------------------------------------------------------------ sequence puzzles (git, pointers) */
// a hand of cards, each used once; a state that changes; a goal state. moves are limited, undo gives
// the card back but not the move. the hint searches the way from where you are
function seqMake(g, start, target, sol, decoys, extra) {
  const hand = shuffle(sol.concat(decoys)).map(cmd => ({ cmd, used: false }));
  g.P = { start, cur: start, target, hand, hist: [], par: sol.length, sol, moves: sol.length + extra, used: 0, log: [], err: null, glow: -1, solved: false };
}
function seqPlay(g, i, M) {
  const P = g.P, h = P.hand[i];
  if (!h || h.used || g.phase !== 'play' || P.solved || g.tut || P.moves <= 0) return;
  const r = M.apply(M.clone(P.cur), h.cmd);
  P.used++;
  P.glow = -1;
  if (r.err) {
    P.err = r.err;
    P.log.push({ cmd: h.cmd, out: r.err, err: true });
    if (g.shield) { g.shield = false; P.used--; P.log[P.log.length - 1].out += '  (the shield took it)'; } else P.moves--;
    sfx('miss');
    gmFlow(false);
    P.shake = true;
  } else {
    P.err = null;
    P.hist.push({ state: P.cur, i });
    h.used = true;
    P.cur = r.s;
    P.moves--;
    P.log.push({ cmd: h.cmd, out: r.msg || '' });
    P.fresh = r.fresh || null;
    sfx('pop');
    gmFlow(true);
    if (M.sig(P.cur) === M.sig(P.target)) { P.solved = true; renderLevels(); pzWin(g); return; }
  }
  if (P.moves <= 0) { renderLevels(); setTimeout(() => { if (GM === g && !P.solved) gmEnd(false); }, 500); return; }
  renderLevels();
  P.shake = false;
}
function seqUndo(g) {
  const P = g.P;
  if (!P.hist.length || g.phase !== 'play' || P.solved) return;
  const last = P.hist.pop();
  P.cur = last.state;
  P.hand[last.i].used = false;
  P.log.push({ cmd: 'undo', out: '' });
  P.err = null;
  P.fresh = null;
  renderLevels();
}
// the next card on a way to the goal from here (depth-first over the unused cards), or -1
function seqSearch(P, M) {
  const goal = M.sig(P.target), seen = new Set();
  const free = P.hand.map((h, i) => (h.used ? -1 : i)).filter(i => i >= 0);
  let budget = 40000;
  const go = (s, mask, depth) => {
    if (M.sig(s) === goal) return true;
    if (depth > 15 || --budget < 0) return false;
    const key = M.sig(s) + '|' + mask;
    if (seen.has(key)) return false;
    seen.add(key);
    for (const i of free) {
      if (mask & (1 << i)) continue;
      const r = M.apply(M.clone(s), P.hand[i].cmd);
      if (r.err || M.sig(r.s) === M.sig(s)) continue;
      if (go(r.s, mask | (1 << i), depth + 1)) return true;
    }
    return false;
  };
  for (const i of free) {
    const r = M.apply(M.clone(P.cur), P.hand[i].cmd);
    if (r.err) continue;
    seen.clear();
    if (M.sig(r.s) === goal || go(r.s, 1 << i, 1)) return i;
  }
  return -1;
}
function seqHint(g, M) {
  const P = g.P;
  // still on the way of the generated solution? then its next card (fast, even for long puzzles)
  let st = P.start;
  for (let j = 0; j < P.sol.length; j++) {
    if (M.sig(st) === M.sig(P.cur)) { const i = P.hand.findIndex(h => !h.used && h.cmd === P.sol[j]); if (i >= 0) { P.glow = i; return true; } }
    const r = M.apply(M.clone(st), P.sol[j]);
    if (r.err) break;
    st = r.s;
  }
  const i = seqSearch(P, M);
  if (i >= 0) { P.glow = i; return true; }
  if (P.hist.length) { P.glow = 'undo'; return true; }
  return false;
}
function seqStars(g) { const P = g.P; return P.used <= P.par ? 3 : P.used <= P.par + 1 ? 2 : 1; }
function seqGoal(box, g) {
  const P = g.P;
  box.appendChild(el('span', 'gm-moves' + (P.moves <= 1 ? ' low' : ''), P.moves + (P.moves === 1 ? ' move' : ' moves')));
  box.appendChild(el('span', 'gm-pts', 'par ' + P.par));
}
function seqHandEl(g, M, caption) {
  const P = g.P, row = el('div', 'pz-hand');
  P.hand.forEach((h, i) => {
    const b = el('button', 'pz-card' + (h.used ? ' used' : '') + (P.glow === i ? ' glow' : ''));
    b.appendChild(el('span', 'n', String(i + 1)));
    b.appendChild(el('code', '', h.cmd));
    const cap = caption ? caption(h.cmd) : '';
    if (cap) b.appendChild(el('small', '', cap));
    b.disabled = h.used || P.solved;
    b.onclick = () => seqPlay(g, i, M);
    row.appendChild(b);
  });
  const u = el('button', 'pz-undo' + (P.glow === 'undo' ? ' glow' : ''), '↶ undo');
  u.disabled = !P.hist.length || P.solved;
  u.onclick = () => seqUndo(g);
  row.appendChild(u);
  return row;
}
function seqLogEl(P, prompt) {
  const t = el('pre', 'gm-term pz-log');
  for (const l of P.log.slice(-4)) {
    t.appendChild(el('span', l.err ? 'err' : 'cmd', (prompt || '$ ') + l.cmd + '\n'));
    if (l.out) t.appendChild(el('span', l.err ? 'err' : 'out', l.out + '\n'));
  }
  t.appendChild(el('span', 'cur', (prompt || '$ ') + '▁'));
  return t;
}
const seqKey = (M) => (g, k, num) => {
  if (num >= 1) { seqPlay(g, num - 1, M); return true; }
  if (k === 'u' || k === 'Backspace') { seqUndo(g); return true; }
  return false;
};

// a generated solution often has steps whose effect is undone later: drop every card that is not
// needed (it becomes a decoy), so par is honest and every card in the solution matters
function seqRun(start, cmds, M) { let s = start; for (const c of cmds) { const r = M.apply(M.clone(s), c); if (r.err) return null; s = r.s; } return s; }
function seqPrune(start, sol, M) {
  const goal = M.sig(seqRun(start, sol, M));
  let cur = sol.slice();
  for (let i = cur.length - 1; i >= 0; i--) { const t = cur.slice(0, i).concat(cur.slice(i + 1)); const r = seqRun(start, t, M); if (r && M.sig(r) === goal) cur = t; }
  return cur;
}

/* ================================================================== git: the commit graph */
const GIT = {
  clone: r => ({ c: Object.assign({}, r.c), b: Object.assign({}, r.b), head: r.head, n: r.n }),
  commit(r, kind, parents) {
    r.n++;
    const id = 'C' + r.n;
    r.c[id] = { id, p: parents || (r.b[r.head] ? [r.b[r.head]] : []), k: kind || 'c' };
    r.b[r.head] = id;
    return id;
  },
  anc(r, a, b) { const st = [b], seen = new Set(); while (st.length) { const x = st.pop(); if (x === a) return true; if (seen.has(x)) continue; seen.add(x); st.push(...r.c[x].p); } return false; },
  reach(r, from) { const out = new Set(), st = [from]; while (st.length) { const x = st.pop(); if (!x || out.has(x)) continue; out.add(x); st.push(...r.c[x].p); } return out; },
  apply(r, cmd) {
    const tip = r.b[r.head];
    let m;
    if (cmd === 'git commit') { const id = GIT.commit(r); return { s: r, fresh: id, msg: '[' + r.head + ' ' + id + '] work' }; }
    if (cmd === 'git revert HEAD') { const id = GIT.commit(r, 'r'); return { s: r, fresh: id, msg: '[' + r.head + ' ' + id + '] Revert' }; }
    if ((m = /^git switch -c (\S+)$/.exec(cmd))) { if (r.b[m[1]] !== undefined) return { err: "fatal: a branch named '" + m[1] + "' already exists" }; r.b[m[1]] = tip; r.head = m[1]; return { s: r, msg: "Switched to a new branch '" + m[1] + "'" }; }
    if ((m = /^git branch -d (\S+)$/.exec(cmd))) { if (r.b[m[1]] === undefined) return { err: "error: branch '" + m[1] + "' not found" }; if (m[1] === r.head) return { err: "error: cannot delete branch '" + m[1] + "': you are on it" }; if (!GIT.anc(r, r.b[m[1]], tip)) return { err: "error: the branch '" + m[1] + "' is not fully merged" }; delete r.b[m[1]]; return { s: r, msg: 'Deleted branch ' + m[1] }; }
    if ((m = /^git branch (\S+)$/.exec(cmd))) { if (r.b[m[1]] !== undefined) return { err: "fatal: a branch named '" + m[1] + "' already exists" }; r.b[m[1]] = tip; return { s: r, msg: '' }; }
    if ((m = /^git switch (\S+)$/.exec(cmd))) { if (r.b[m[1]] === undefined) return { err: "fatal: invalid reference: " + m[1] }; if (m[1] === r.head) return { err: "Already on '" + m[1] + "'" }; r.head = m[1]; return { s: r, msg: "Switched to branch '" + m[1] + "'" }; }
    if ((m = /^git merge (\S+)$/.exec(cmd))) {
      const o = r.b[m[1]];
      if (o === undefined) return { err: 'merge: ' + m[1] + ' - not something we can merge' };
      if (m[1] === r.head || GIT.anc(r, o, tip)) return { err: 'Already up to date.' };
      if (GIT.anc(r, tip, o)) { r.b[r.head] = o; return { s: r, msg: 'Fast-forward' }; }
      const id = GIT.commit(r, 'c', [tip, o]);
      return { s: r, fresh: id, msg: "Merge made by the 'ort' strategy." };
    }
    if ((m = /^git rebase (\S+)$/.exec(cmd))) {
      const o = r.b[m[1]];
      if (o === undefined) return { err: 'fatal: invalid upstream ' + m[1] };
      if (m[1] === r.head || GIT.anc(r, tip, o) && tip === o) return { err: 'Current branch ' + r.head + ' is up to date.' };
      if (GIT.anc(r, tip, o)) { r.b[r.head] = o; return { s: r, msg: 'Fast-forwarded ' + r.head + ' to ' + m[1] + '.' }; }
      if (GIT.anc(r, o, tip)) return { err: 'Current branch ' + r.head + ' is up to date.' };
      const base = GIT.reach(r, o), mine = [...GIT.reach(r, tip)].filter(x => !base.has(x) && r.c[x].p.length < 2).sort((a, b) => +a.slice(1) - +b.slice(1));
      let prev = o, last = null;
      for (const x of mine) { r.n++; last = 'C' + r.n; r.c[last] = { id: last, p: [prev], k: r.c[x].k }; prev = last; }
      r.b[r.head] = prev;
      return { s: r, fresh: last, msg: 'Successfully rebased and updated refs/heads/' + r.head + '.' };
    }
    if (cmd === 'git reset --hard HEAD~1') { const p = r.c[tip].p[0]; if (!p) return { err: "fatal: ambiguous argument 'HEAD~1'" }; r.b[r.head] = p; return { s: r, msg: 'HEAD is now at ' + p }; }
    if ((m = /^git cherry-pick (\S+)$/.exec(cmd))) {
      const o = r.b[m[1]];
      if (o === undefined) return { err: 'fatal: bad revision ' + m[1] };
      if (GIT.anc(r, o, tip)) return { err: 'The previous cherry-pick is now empty.' };
      const id = GIT.commit(r, r.c[o].k);
      return { s: r, fresh: id, msg: '[' + r.head + ' ' + id + '] picked from ' + m[1] };
    }
    return { err: 'git: not a command here' };
  },
  sig(r) {
    const memo = {};
    const s = id => memo[id] || (memo[id] = r.c[id].k + '(' + r.c[id].p.map(s).join(',') + ')');
    return Object.keys(r.b).sort().map(b => b + '=' + s(r.b[b])).join(';') + '|' + r.head;
  },
  start() { const r = { c: {}, b: { main: null }, head: 'main', n: 0 }; GIT.commit(r); GIT.commit(r); return r; },
};
const GIT_OPS = [
  ['git commit', 'git switch -c feature', 'git switch main', 'git merge feature'],
  ['git switch -c fix', 'git switch feature', 'git merge fix', 'git rebase main', 'git reset --hard HEAD~1', 'git branch fix'],
  ['git revert HEAD', 'git cherry-pick feature', 'git cherry-pick fix', 'git rebase feature', 'git branch -d feature', 'git merge main', 'git switch fix', 'git switch -c hotfix', 'git merge hotfix', 'git switch hotfix', 'git rebase fix'],
];
const GIT_SAY = {
  'git commit': 'a new commit on your branch', 'git revert HEAD': 'a commit that undoes the last one', 'git switch main': 'go to main', 'git switch feature': 'go to feature', 'git switch fix': 'go to fix',
  'git switch -c feature': 'new branch feature, and go there', 'git switch -c fix': 'new branch fix, and go there', 'git branch fix': 'new branch fix, stay here',
  'git merge feature': 'bring feature into this branch', 'git merge fix': 'bring fix into this branch', 'git merge main': 'bring main into this branch',
  'git rebase main': 'replay your commits on top of main', 'git rebase feature': 'replay your commits on top of feature', 'git reset --hard HEAD~1': 'throw away the last commit',
  'git cherry-pick feature': 'copy the last commit of feature here', 'git cherry-pick fix': 'copy the last commit of fix here', 'git branch -d feature': 'delete the branch feature (merged)',
  'git switch -c hotfix': 'new branch hotfix, and go there', 'git merge hotfix': 'bring hotfix into this branch', 'git switch hotfix': 'go to hotfix', 'git rebase fix': 'replay your commits on top of fix',
};
PZ.git = {
  tut: ['The big graph is yours; the small one is the goal. Same shape, same branch names, and the * marks where HEAD is.', 'Tap a card to run it. Each card works once; ↶ undo gives it back, but a move is gone.'],
  make(spec, g) {
    const tier = Math.min(2, (spec.ch >= 5 ? 2 : spec.ch >= 3 ? 1 : 0) + (spec.hard ? 1 : 0));
    const ops = GIT_OPS.slice(0, tier + 1).flat();
    const k = Math.min(14, 3 + Math.floor(spec.ch / 2) + (spec.hard ? 1 : 0));
    let best = null;
    for (let tries = 0; tries < 300 && !best; tries++) {
      let r = GIT.start();
      const sol = [], sigs = new Set([GIT.sig(r)]);
      for (let s = 0; s < k; s++) {
        const cand = shuffle(ops.slice());
        let ok = false;
        for (const op of cand) {
          const x = GIT.apply(GIT.clone(r), op);
          if (x.err || sigs.has(GIT.sig(x.s))) continue;
          r = x.s; sol.push(op); sigs.add(GIT.sig(r)); ok = true; break;
        }
        if (!ok) break;
      }
      // a real puzzle: branches are involved, and it is not solved by fewer cards in any order
      if (sol.length !== k) continue;
      const lean = seqPrune(GIT.start(), sol, GIT);
      if (lean.length >= Math.max(2, Math.ceil(k * 0.6)) && lean.some(o => /switch|branch/.test(o)) && (k <= 3 || lean.some(o => /merge|rebase|cherry|reset|revert/.test(o)))) best = { r, sol: lean, cut: sol.filter((o, i) => lean.indexOf(o) < 0) };
    }
    if (!best) best = { r: GIT.apply(GIT.clone(GIT.start()), 'git commit').s, sol: ['git commit'] };
    const nd = Math.min(5, 1 + Math.floor(spec.ch / 3));
    const decoys = [...new Set((best.cut || []).concat(shuffle(ops.filter(o => !best.sol.includes(o)))))].filter(o => !best.sol.includes(o)).slice(0, nd);
    seqMake(g, GIT.start(), best.r, best.sol, decoys, spec.ch <= 1 ? 3 : best.sol.length > 8 ? 3 : 2);
  },
  render(stage, g) {
    const P = g.P;
    if ((gmState().seen.git || 0) <= 1 || P.solved) stage.appendChild(pzCoach(P.solved ? 'Same shape as the goal. Solved.' : P.err ? 'git says: `' + P.err + '`. That card did nothing; try another, or ↶ undo.' : 'Make your graph look like the goal on the right: same branches, same shape, HEAD (*) in the same place. Tap a card to run it.', P.err ? 'warn' : P.solved ? 'ok' : ''));
    const row = el('div', 'pz-git');
    const mine = el('div', 'pz-panel' + (P.shake ? ' shake' : '') + (P.solved ? ' solved' : ''));
    mine.appendChild(el('div', 'pz-cap', 'your repository'));
    mine.insertAdjacentHTML('beforeend', gitSvg(P.cur, { fresh: P.fresh, w: 520 }));
    row.appendChild(mine);
    const goal = el('div', 'pz-panel goal');
    goal.appendChild(el('div', 'pz-cap', 'goal'));
    goal.insertAdjacentHTML('beforeend', gitSvg(P.target, { small: true, w: 300 }));
    row.appendChild(goal);
    stage.appendChild(row);
    stage.appendChild(seqHandEl(g, GIT, (gmState().seen.git || 0) <= 3 ? c => GIT_SAY[c] || '' : null));
    stage.appendChild(seqLogEl(P));
  },
  goal: seqGoal, stars: seqStars, hint: g => seqHint(g, GIT), key: seqKey(GIT),
  heal(g) { g.P.moves += 2; return true; },
  more(g) { g.P.moves += 3; },
  related: () => pzCards('git', ['branches', 'rewrite history', 'undo before it hurts']).slice(0, 6),
  lostText: () => 'The graph did not match the goal in time. Look at the shape: where do the branches point, where is HEAD?',
};
// the graph as svg: commits by generation from left to right, one lane per branch, labels at the tips
function gitSvg(r, o) {
  o = o || {};
  const live = new Set();
  for (const b of Object.keys(r.b)) GIT.reach(r, r.b[b]).forEach(x => live.add(x));
  const ids = [...live].sort((a, b) => +a.slice(1) - +b.slice(1));
  const gen = {};
  for (const id of ids) gen[id] = r.c[id].p.length ? Math.max(...r.c[id].p.map(p => gen[p] + 1)) : 0;
  const order = ['main', 'feature', 'fix', 'hotfix'].filter(b => r.b[b] !== undefined).concat(Object.keys(r.b).filter(b => !['main', 'feature', 'fix', 'hotfix'].includes(b)));
  const lane = {};
  order.forEach((b, li) => { let x = r.b[b]; while (x && lane[x] == null) { lane[x] = li; x = r.c[x].p[0]; } });
  for (const id of ids) if (lane[id] == null) lane[id] = 0;
  const sx = o.small ? 40 : 62, sy = o.small ? 36 : 52, R = o.small ? 9 : 14, x0 = o.small ? 22 : 34, y0 = o.small ? 22 : 30;
  const maxG = Math.max(0, ...ids.map(i => gen[i])), lanes = Math.max(1, order.length);
  const W = x0 * 2 + maxG * sx + (o.small ? 60 : 90), H = y0 * 2 + (lanes - 1) * sy + 10;
  const pos = id => [x0 + gen[id] * sx, y0 + lane[id] * sy];
  const col = ['var(--accent)', '#fb923c', '#f472b6', '#34d399'];
  let s = '<svg class="pz-gsvg' + (o.small ? ' small' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" width="' + Math.min(o.w || W, W) + '" aria-label="commit graph">';
  for (const id of ids) for (const p of r.c[id].p) {
    if (!live.has(p)) continue;
    const [x1, y1] = pos(p), [x2, y2] = pos(id);
    s += '<path d="M' + x1 + ' ' + y1 + ' C' + (x1 + sx / 2) + ' ' + y1 + ' ' + (x2 - sx / 2) + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="' + col[lane[id] % 4] + '" />';
  }
  for (const id of ids) {
    const [x, y] = pos(id), c = r.c[id];
    s += '<g class="cm' + (o.fresh === id ? ' fresh' : '') + '" transform="translate(' + x + ' ' + y + ')"><circle r="' + R + '" fill="' + (c.k === 'r' ? '#64748b' : col[lane[id] % 4]) + '" />'
      + (o.small ? '' : '<text y="4">' + (c.k === 'r' ? '↺' : c.p.length > 1 ? 'M' : id) + '</text>') + '</g>';
  }
  const at = {};
  for (const b of order) {
    const id = r.b[b];
    if (!id) continue;
    const [x, y] = pos(id), k = at[id] = (at[id] || 0) + 1;
    const label = b + (r.head === b ? ' *' : '');
    const lw = label.length * (o.small ? 6.2 : 7.4) + 12;
    s += '<g class="br' + (r.head === b ? ' head' : '') + '" transform="translate(' + (x + R + 6) + ' ' + (y - (o.small ? 8 : 11) + (k - 1) * (o.small ? 16 : 22)) + ')"><rect width="' + lw + '" height="' + (o.small ? 15 : 20) + '" rx="' + (o.small ? 7 : 10) + '" /><text x="6" y="' + (o.small ? 11 : 14) + '">' + label + '</text></g>';
  }
  return s + '</svg>';
}

/* ================================================================== pointers: memory and arrows */
const PTR = {
  clone: s => ({ x: s.x, y: s.y, a: s.a.slice(), p: s.p && Object.assign({}, s.p), q: s.q && Object.assign({}, s.q) }),
  sig: s => [s.x, s.y, s.a.join(','), PTR.at(s.p), PTR.at(s.q)].join('|'),
  at: p => (!p ? 'NULL' : p.v === 'a' ? 'a[' + p.i + ']' : p.v),
  read(s, p) { if (!p) return { err: 'Segmentation fault: dereferencing a NULL pointer' }; if (p.v === 'a') { if (p.i < 0 || p.i > 3) return { err: 'out of bounds: a has 4 elements, a[' + p.i + '] is outside' }; return { v: s.a[p.i] }; } return { v: s[p.v] }; },
  write(s, p, v) { if (!p) return 'Segmentation fault: dereferencing a NULL pointer'; if (p.v === 'a') { if (p.i < 0 || p.i > 3) return 'out of bounds: a has 4 elements, a[' + p.i + '] is outside'; s.a[p.i] = v; return null; } s[p.v] = v; return null; },
  ref(t) { const m = /^a\[(\d)\]$/.exec(t); return m ? { v: 'a', i: +m[1] } : t === 'a' ? { v: 'a', i: 0 } : { v: t }; },
  val(s, t) { if (/^-?\d+$/.test(t)) return { v: +t }; if (t === 'x' || t === 'y') return { v: s[t] }; const m = /^a\[(\d)\]$/.exec(t); if (m) return { v: s.a[+m[1]] }; if (/^\*[pq]$/.test(t)) return PTR.read(s, s[t[1]]); return { err: 'cannot read ' + t }; },
  apply(s, cmd) {
    let m;
    const ok = () => ({ s });
    if ((m = /^([pq]) = &(x|y|a\[\d\]);$/.exec(cmd))) { s[m[1]] = PTR.ref(m[2]); return ok(); }
    if ((m = /^([pq]) = a;$/.exec(cmd))) { s[m[1]] = { v: 'a', i: 0 }; return ok(); }
    if ((m = /^([pq]) = ([pq]);$/.exec(cmd))) { s[m[1]] = s[m[2]] && Object.assign({}, s[m[2]]); return ok(); }
    if ((m = /^([pq])(\+\+|--);$/.exec(cmd))) { const p = s[m[1]]; if (!p) return { err: 'Segmentation fault: ' + m[1] + ' is NULL' }; if (p.v !== 'a') return { err: 'undefined: ' + m[1] + ' points to ' + p.v + ', not into an array' }; p.i += m[2] === '++' ? 1 : -1; return ok(); }
    if ((m = /^\*([pq]) = (-?\d+|x|y);$/.exec(cmd))) { const v = PTR.val(s, m[2]); const e = PTR.write(s, s[m[1]], v.v); return e ? { err: e } : ok(); }
    if ((m = /^\*([pq]) \+= (\d+);$/.exec(cmd))) { const r = PTR.read(s, s[m[1]]); if (r.err) return r; PTR.write(s, s[m[1]], r.v + +m[2]); return ok(); }
    if ((m = /^\(\*([pq])\)\+\+;$/.exec(cmd))) { const r = PTR.read(s, s[m[1]]); if (r.err) return r; PTR.write(s, s[m[1]], r.v + 1); return ok(); }
    if ((m = /^\*\(([pq]) \+ (\d)\) = (-?\d+);$/.exec(cmd))) { const p = s[m[1]]; if (!p) return { err: 'Segmentation fault: ' + m[1] + ' is NULL' }; if (p.v !== 'a') return { err: 'undefined: ' + m[1] + ' does not point into an array' }; const e = PTR.write(s, { v: 'a', i: p.i + +m[2] }, +m[3]); return e ? { err: e } : ok(); }
    if ((m = /^(x|y|a\[\d\]) = (-?\d+|x|y|a\[\d\]|\*[pq]);$/.exec(cmd))) { const v = PTR.val(s, m[2]); if (v.err) return v; const am = /^a\[(\d)\]$/.exec(m[1]); if (am) s.a[+am[1]] = v.v; else s[m[1]] = v.v; return ok(); }
    return { err: 'not a line this lab knows' };
  },
  start: () => ({ x: 1, y: 2, a: [0, 0, 0, 0], p: null, q: null }),
};
const PTR_SAY = cmd => {
  let m;
  if ((m = /^([pq]) = &(.+);$/.exec(cmd))) return m[1] + ' points to ' + m[2];
  if ((m = /^([pq]) = a;$/.exec(cmd))) return m[1] + ' points to a[0]';
  if ((m = /^([pq]) = ([pq]);$/.exec(cmd))) return m[1] + ' points where ' + m[2] + ' points';
  if ((m = /^([pq])\+\+;$/.exec(cmd))) return m[1] + ' moves to the next element';
  if ((m = /^([pq])--;$/.exec(cmd))) return m[1] + ' moves one element back';
  if ((m = /^\*([pq]) = (.+);$/.exec(cmd))) return 'write ' + m[2] + ' where ' + m[1] + ' points';
  if ((m = /^\*([pq]) \+= (\d+);$/.exec(cmd))) return 'add ' + m[2] + ' where ' + m[1] + ' points';
  if ((m = /^\(\*([pq])\)\+\+;$/.exec(cmd))) return 'add 1 where ' + m[1] + ' points';
  if ((m = /^\*\(([pq]) \+ (\d)\) = (.+);$/.exec(cmd))) return 'write ' + m[3] + ', ' + m[2] + ' after where ' + m[1] + ' points';
  if ((m = /^(.+) = \*([pq]);$/.exec(cmd))) return m[1] + ' gets the value ' + m[2] + ' points to';
  if ((m = /^(.+) = (.+);$/.exec(cmd))) return m[1] + ' gets ' + m[2];
  return '';
};
function ptrCands(s, tier) {
  const n = () => String(2 + Math.floor(Math.random() * 8)), k = () => Math.floor(Math.random() * 4);
  const c = ['x = ' + n() + ';', 'y = ' + n() + ';', 'p = &x;', 'p = &y;', '*p = ' + n() + ';', 'x = *p;', 'y = *p;', 'x = y;', 'q = p;', '*q = ' + n() + ';'];
  if (tier >= 1) c.push('p = a;', 'p++;', 'a[' + k() + '] = ' + n() + ';', 'p = &a[' + k() + '];', 'a[' + k() + '] = x;', 'x = a[' + k() + '];', '*p += ' + n() + ';');
  if (tier >= 2) c.push('(*p)++;', '*(p + ' + (1 + Math.floor(Math.random() * 2)) + ') = ' + n() + ';', 'q = &a[' + k() + '];', 'p--;', 'y = *q;');
  return c;
}
PZ.ptr = {
  tut: ['Boxes are variables, arrows are pointers. The faint numbers and the dashed arrows are the goal.', 'Run lines of C by tapping them. A pointer that is NULL or points outside the array crashes: that costs a move.'],
  make(spec, g) {
    const tier = Math.min(2, (spec.ch >= 6 ? 2 : spec.ch >= 4 ? 1 : 0) + (spec.hard ? 1 : 0));
    const k = Math.min(12, 2 + Math.floor(spec.ch / 2) + (spec.hard ? 1 : 0));
    let best = null;
    for (let t = 0; t < 400 && !best; t++) {
      let s = PTR.start();
      const sol = [], sigs = new Set([PTR.sig(s)]);
      for (let i = 0; i < k; i++) {
        const cand = shuffle(ptrCands(s, tier)).filter(cmd => !sol.includes(cmd));
        let ok = false;
        for (const cmd of cand) { const r = PTR.apply(PTR.clone(s), cmd); if (r.err || sigs.has(PTR.sig(r.s))) continue; s = r.s; sol.push(cmd); sigs.add(PTR.sig(s)); ok = true; break; }
        if (!ok) break;
      }
      // the goal must be about values too, not only arrows, and every line must matter
      const st = PTR.start();
      if (sol.length !== k) continue;
      const lean = seqPrune(PTR.start(), sol, PTR);
      if (lean.length >= Math.max(2, Math.ceil(k * 0.7)) && (s.x !== st.x || s.y !== st.y || s.a.some(v => v)) && lean.some(c => c.includes('*'))) best = { s, sol: lean };
    }
    if (!best) best = { s: PTR.apply(PTR.start(), 'x = 5;').s, sol: ['x = 5;'] };
    const decoys = [];
    for (const c of shuffle(ptrCands(PTR.start(), tier))) { if (decoys.length >= Math.min(3, 1 + Math.floor(spec.ch / 3))) break; if (!best.sol.includes(c) && !decoys.includes(c)) decoys.push(c); }
    seqMake(g, PTR.start(), best.s, best.sol, decoys, 2);
  },
  render(stage, g) {
    const P = g.P;
    const off = P.solved ? 0 : ptrOff(P.cur, P.target);
    if ((gmState().seen.ptr || 0) <= 1 || P.solved) stage.appendChild(pzCoach(P.solved ? 'Every box matches the goal. Solved.' : P.err ? P.err + '. Nothing changed; try another line.' : 'Run lines of C until every box is green. ' + off + (off === 1 ? ' box differs' : ' boxes differ') + ' from the goal (the small number under it, the dashed arrows).', P.err ? 'warn' : P.solved ? 'ok' : ''));
    stage.appendChild(ptrMem(P.cur, P.target, P.shake, P.solved));
    stage.appendChild(seqHandEl(g, PTR, (gmState().seen.ptr || 0) <= 3 || g.spec.ch <= 3 ? PTR_SAY : null));
    stage.appendChild(seqLogEl(P, '> '));
  },
  goal(box, g) { seqGoal(box, g); const off = ptrOff(g.P.cur, g.P.target); box.appendChild(el('span', 'gm-pts' + (off ? '' : ' ok'), off ? off + ' off' : 'match')); }, stars: seqStars, hint: g => seqHint(g, PTR), key: seqKey(PTR),
  heal(g) { g.P.moves += 2; return true; },
  more(g) { g.P.moves += 3; },
  related: () => pzCards('c', ['pointers', 'arrays & strings']).slice(0, 6),
  lostText: () => 'The memory did not match the goal in time. Follow the arrows: where does each pointer point, and what does * do there?',
};
const ptrOff = (s, t) => [s.x !== t.x, s.y !== t.y].concat(s.a.map((v, i) => v !== t.a[i]), [PTR.at(s.p) !== PTR.at(t.p), PTR.at(s.q) !== PTR.at(t.q)]).filter(Boolean).length;
// the memory: x, y, the array a, and the pointers p and q with their arrows (the goal dashed)
function ptrMem(s, t, shake, solved) {
  const box = el('div', 'pz-mem' + (shake ? ' shake' : '') + (solved ? ' solved' : ''));
  const W = 560, H = 230;
  const slots = { x: [40, 30], y: [120, 30], a0: [250, 30], a1: [316, 30], a2: [382, 30], a3: [448, 30], p: [130, 160], q: [330, 160] };
  const cell = (key, label, val, goal, cls) => {
    const [x, y] = slots[key];
    const c = el('div', 'pz-cell ' + (cls || '') + (goal != null && String(goal) === String(val) ? ' match' : goal != null ? ' off' : ''));
    c.style.left = x + 'px';
    c.style.top = y + 'px';
    c.appendChild(el('span', 'nm', label));
    c.appendChild(el('b', '', String(val)));
    if (goal != null) c.appendChild(el('small', 'gl', 'goal ' + goal));
    box.appendChild(c);
  };
  cell('x', 'x', s.x, t.x);
  cell('y', 'y', s.y, t.y);
  for (let i = 0; i < 4; i++) cell('a' + i, 'a[' + i + ']', s.a[i], t.a[i], 'arr');
  const pv = p => (p ? '→' : 'NULL');
  cell('p', 'p', pv(s.p), null, 'ptr' + (PTR.at(s.p) === PTR.at(t.p) ? ' match' : ' off'));
  cell('q', 'q', pv(s.q), null, 'ptr' + (PTR.at(s.q) === PTR.at(t.q) ? ' match' : ' off'));
  const target = p => { if (!p) return null; const k = p.v === 'a' ? 'a' + p.i : p.v; return slots[k] ? [slots[k][0] + 28, slots[k][1] + 58] : [slots.a3[0] + 28 + (p.i - 3) * 66, slots.a3[1] + 58]; };
  let svg = '<svg class="pz-arrows" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>';
  const arrow = (from, p, cls) => { const tt = target(p); if (!tt) return; const [x1, y1] = [slots[from][0] + 28, slots[from][1]]; svg += '<path class="' + cls + '" d="M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + (y1 - 40) + ' ' + tt[0] + ' ' + (tt[1] + 40) + ' ' + tt[0] + ' ' + tt[1] + '" marker-end="url(#ah)"/>'; };
  arrow('p', t.p, 'goal');
  arrow('q', t.q, 'goal');
  arrow('p', s.p, 'cur p');
  arrow('q', s.q, 'cur q');
  box.insertAdjacentHTML('afterbegin', svg + '</svg>');
  box.style.height = H + 'px';
  return box;
}

/* ================================================================== pipe: data that really flows */
const PIPE_FILES = {
  'app.log': ['INFO start', 'ERROR disk full', 'WARN slow query', 'ERROR timeout', 'INFO request', 'ERROR disk full', 'DEBUG cache hit', 'INFO stop'],
  'names.txt': ['bob', 'ada', 'eve', 'bob', 'zoe', 'ada', 'bob', 'max'],
  'scores.csv': ['ada,92', 'bob,75', 'eve,88', 'zoe,61', 'max,99', 'kim,75'],
  'access.log': ['10.0.0.2 GET /', '10.0.0.5 GET /login', '10.0.0.2 POST /login', '10.0.0.9 GET /', '10.0.0.2 GET /admin', '10.0.0.5 GET /'],
};
const PIPE_WORDS = { 'app.log': ['ERROR', 'INFO', 'disk'], 'names.txt': ['bob', 'ada'], 'scores.csv': ['75', 'a'], 'access.log': ['GET', 'login', '10.0.0.2'] };
const PIPE_SAY = st => {
  let m;
  if ((m = /^grep -v (.+)$/.exec(st))) return 'drop lines with ' + m[1];
  if ((m = /^grep -c (.+)$/.exec(st))) return 'count lines with ' + m[1];
  if ((m = /^grep (.+)$/.exec(st))) return 'keep lines with ' + m[1];
  if ((m = /^head -n (\d)$/.exec(st))) return 'first ' + m[1] + ' lines';
  if ((m = /^tail -n (\d)$/.exec(st))) return 'last ' + m[1] + ' lines';
  if ((m = /^cut -d(?:'(.)'|(.)) -f(\d)$/.exec(st))) return 'field ' + m[3] + ', split at ' + ((m[1] || m[2]) === ',' ? 'commas' : 'spaces');
  return { sort: 'sort a to z', 'sort -r': 'sort z to a', 'sort -n': 'sort by number', 'sort -rn': 'sort by number, biggest first', uniq: 'drop repeated neighbours',
    'uniq -c': 'count repeated neighbours', 'wc -l': 'count the lines', 'tr a-z A-Z': 'make it upper case' }[st] || '';
};
function pipeRun(st, L) {
  let m;
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0), num = s => parseFloat(String(s).trim().split(/[\s,]/)[0]) || 0;
  if ((m = /^grep -v (.+)$/.exec(st))) return L.filter(l => !l.includes(m[1]));
  if ((m = /^grep -c (.+)$/.exec(st))) return [String(L.filter(l => l.includes(m[1])).length)];
  if ((m = /^grep (.+)$/.exec(st))) return L.filter(l => l.includes(m[1]));
  if (st === 'sort') return L.slice().sort(cmp);
  if (st === 'sort -r') return L.slice().sort(cmp).reverse();
  if (st === 'sort -n') return L.slice().sort((a, b) => num(a) - num(b) || cmp(a, b));
  if (st === 'sort -rn') return L.slice().sort((a, b) => num(b) - num(a) || cmp(b, a));
  if (st === 'uniq') return L.filter((l, i) => l !== L[i - 1]);
  if (st === 'uniq -c') { const out = []; L.forEach((l, i) => { if (l === L[i - 1]) out[out.length - 1][0]++; else out.push([1, l]); }); return out.map(([n, l]) => String(n).padStart(7) + ' ' + l); }
  if (st === 'wc -l') return [String(L.length)];
  if ((m = /^head -n (\d)$/.exec(st))) return L.slice(0, +m[1]);
  if ((m = /^tail -n (\d)$/.exec(st))) return L.slice(-m[1]);
  if ((m = /^cut -d(?:'(.)'|(.)) -f(\d)$/.exec(st))) return L.map(l => l.split(m[1] || m[2])[+m[3] - 1] || '');
  if (st === 'tr a-z A-Z') return L.map(l => l.toUpperCase());
  return L;
}
function pipeStages(file) {
  const w = PIPE_WORDS[file], S = [];
  for (const x of w) S.push('grep ' + x, 'grep -v ' + x, 'grep -c ' + x);
  S.push('sort', 'sort -r', 'uniq', 'uniq -c', 'wc -l', 'head -n 2', 'head -n 3', 'tail -n 2', 'sort -rn', 'sort -n', 'tr a-z A-Z');
  if (file === 'scores.csv') S.push('cut -d, -f1', 'cut -d, -f2');
  if (file === 'access.log' || file === 'app.log') S.push("cut -d' ' -f1", "cut -d' ' -f2");
  return S;
}
const PIPE_TERM = st => /^grep -c|^wc -l$/.test(st);
function pipePuzzle(ch, round, hard) {
  const len = Math.min(5, 1 + Math.floor((ch + round + (hard ? 2 : 0)) / 3));
  for (let t = 0; t < 400; t++) {
    const file = pick(Object.keys(PIPE_FILES));
    let L = PIPE_FILES[file];
    const sol = [];
    for (let i = 0; i < len; i++) {
      const cand = shuffle(pipeStages(file)).filter(st => !sol.includes(st) && !(PIPE_TERM(st) && i < len - 1));
      let ok = false;
      for (const st of cand) {
        // number sorts only on numbers, counting only where something repeats
        if (/^sort -r?n$/.test(st) && !L.every(l => /^\s*\d+(\s|,|$)/.test(l))) continue;
        const o = pipeRun(st, L);
        if (st === 'uniq -c' && !o.some(l => !/^\s*1 /.test(l))) continue;
        if (!o.length || o.join('\n') === L.join('\n') || (o.length === 1 && o[0] === '')) continue;
        L = o; sol.push(st); ok = true; break;
      }
      if (!ok) break;
    }
    if (sol.length !== len || L.length > 8 || L.some(l => l === '') || (L.length === 1 && L[0] === '0')) continue;
    // every block must matter, and no two sorts in a row
    if (sol.some((st, i) => i && /^sort/.test(st) && /^sort/.test(sol[i - 1]))) continue;
    const runAll = list => list.reduce((acc, st) => pipeRun(st, acc), PIPE_FILES[file]).join('\n');
    if (sol.some((st, i) => runAll(sol.slice(0, i).concat(sol.slice(i + 1))) === L.join('\n'))) continue;
    const decoys = shuffle(pipeStages(file).filter(st => !sol.includes(st))).slice(0, Math.min(5, 2 + Math.floor(ch / 3)));
    return { file, input: PIPE_FILES[file], target: L, sol, bank: shuffle(sol.concat(decoys)) };
  }
  return { file: 'names.txt', input: PIPE_FILES['names.txt'], target: pipeRun('sort', PIPE_FILES['names.txt']), sol: ['sort'], bank: ['sort', 'uniq', 'wc -l'] };
}
PZ.pipe = {
  tut: ['Left: the file. Right: what you have to get. Tap blocks to put them into the pipe, tap a placed block to take it out.', 'Press run: the lines flow through each block, and you see what each one did. A run that misses costs a heart.'],
  make(spec, g) {
    g.P = { round: 0, rounds: Math.min(6, 2 + Math.floor(spec.ch / 4) + (spec.hard ? 1 : 0)), hearts: 3, max: 3, placed: [], trace: null, ok: null, glow: -1 };
    g.P.pz = pipePuzzle(spec.ch, 0, spec.hard);
  },
  render(stage, g) {
    const P = g.P, Z = P.pz, say = (gmState().seen.pipe || 0) <= 3 || g.spec.ch <= 2;
    stage.appendChild(el('div', 'pz-round', 'pipe ' + (P.round + 1) + ' of ' + P.rounds));
    if ((gmState().seen.pipe || 0) <= 1 || P.ok) stage.appendChild(pzCoach(P.ok ? 'Exactly the goal output. On to the next pipe.' : P.ok === false ? 'Not the goal yet. Under each block you see what came out of it: find the block where it goes wrong.' : P.placed.length ? 'Add more blocks or press ▶ run. Tap a block in the pipe to take it out.' : 'Turn the file on the left into the goal output on the right: tap blocks to put them into the pipe, then ▶ run.', P.ok === false ? 'warn' : P.ok ? 'ok' : ''));
    const io = el('div', 'pz-io');
    const fin = el('div', 'pz-file');
    fin.appendChild(el('div', 'pz-cap', Z.file));
    fin.appendChild(el('pre', '', Z.input.join('\n')));
    io.appendChild(fin);
    io.appendChild(el('div', 'pz-arrow', '➜'));
    const fout = el('div', 'pz-file goal' + (P.ok ? ' solved' : ''));
    fout.appendChild(el('div', 'pz-cap', 'goal output'));
    fout.appendChild(el('pre', '', Z.target.join('\n')));
    io.appendChild(fout);
    stage.appendChild(io);
    // the pipe: cat file | your blocks
    const pipe = el('div', 'pz-pipe' + (P.trace ? ' ran' : '') + (P.ok === false ? ' miss' : '') + (P.ok ? ' solved' : ''));
    const seg = (label, out, i, removable) => {
      const s = el(removable ? 'button' : 'div', 'pz-seg');
      s.style.setProperty('--d', (i * 0.35) + 's');
      s.appendChild(el('code', '', label));
      if (out) s.appendChild(el('pre', 'pz-flow', out.slice(0, 4).join('\n') + (out.length > 4 ? '\n…' : '') || '(nothing)'));
      if (removable) { s.onclick = () => pipeTake(g, i - 1); s.disabled = !!P.ok; }
      return s;
    };
    pipe.appendChild(seg('cat ' + Z.file, P.trace ? Z.input : null, 0, false));
    P.placed.forEach((bi, k) => { pipe.appendChild(el('span', 'pz-bar', '|')); pipe.appendChild(seg(Z.bank[bi], P.trace ? P.trace[k] : null, k + 1, true)); });
    pipe.appendChild(el('span', 'pz-bar ghost', '|'));
    pipe.appendChild(el('span', 'pz-slot', 'tap a block'));
    stage.appendChild(pipe);
    const bank = el('div', 'pz-bank');
    Z.bank.forEach((st, i) => {
      const used = P.placed.includes(i);
      const b = el('button', 'pz-block' + (used ? ' used' : '') + (P.glow === i ? ' glow' : ''));
      b.appendChild(el('code', '', st));
      if (say) b.appendChild(el('small', '', PIPE_SAY(st)));
      b.disabled = used || !!P.ok;
      b.onclick = () => pipePut(g, i);
      bank.appendChild(b);
    });
    stage.appendChild(bank);
    const row = el('div', 'gm-intro-row');
    const run = el('button', 'btn primary big', P.ok ? 'next pipe' : '▶ run');
    run.disabled = !P.ok && !P.placed.length;
    run.onclick = () => (P.ok ? pipeNext(g) : pipeGo(g));
    row.appendChild(run);
    stage.appendChild(row);
  },
  goal(box, g) {
    const h = el('span', 'gm-hearts');
    for (let i = 0; i < Math.max(g.P.max, g.P.hearts); i++) h.appendChild(el('i', i < g.P.hearts ? 'on' : '', '♥'));
    box.appendChild(h);
  },
  stars: g => (g.P.hearts >= g.P.max ? 3 : g.P.hearts >= g.P.max - 1 ? 2 : 1),
  hint(g) {
    const P = g.P, Z = P.pz;
    let k = 0;
    while (k < P.placed.length && Z.bank[P.placed[k]] === Z.sol[k]) k++;
    P.placed = P.placed.slice(0, k);
    if (k >= Z.sol.length) return false;
    const i = Z.bank.findIndex((st, j) => st === Z.sol[k] && !P.placed.includes(j));
    if (i < 0) return false;
    P.placed.push(i);
    P.trace = null; P.ok = null;
    return true;
  },
  heal(g) { g.P.hearts++; g.P.max = Math.max(g.P.max, g.P.hearts); return true; },
  more(g) { g.P.hearts = 1; g.P.trace = null; g.P.ok = null; },
  key(g, k, num) { if (num >= 1) { pipePut(g, num - 1); return true; } if (k === 'Enter' || k === ' ') { if (g.P.ok) pipeNext(g); else pipeGo(g); return true; } if (k === 'Backspace') { pipeTake(g, g.P.placed.length - 1); return true; } return false; },
  related: () => pzCards('linux', ['pipes & redirection', 'viewing & text', 'search & find']).slice(0, 6),
  lostText: () => 'The pipe did not give the goal output. Read each block: what does it keep, drop, count or sort?',
};
function pipePut(g, i) { const P = g.P; if (P.ok || P.placed.includes(i) || g.phase !== 'play' || g.tut) return; P.placed.push(i); P.trace = null; P.ok = null; sfx('pop'); renderLevels(); }
function pipeTake(g, k) { const P = g.P; if (P.ok || k < 0) return; P.placed.splice(k, 1); P.trace = null; P.ok = null; renderLevels(); }
function pipeGo(g) {
  const P = g.P, Z = P.pz;
  if (!P.placed.length || P.ok || g.phase !== 'play' || g.tut || P.hearts <= 0) return;
  let L = Z.input;
  P.trace = P.placed.map(bi => (L = pipeRun(Z.bank[bi], L)));
  P.ok = L.join('\n') === Z.target.join('\n');
  if (P.ok) { sfx('combo'); gmFlow(true); gmFlow(true); }
  else {
    sfx('miss');
    gmFlow(false);
    if (g.shield) g.shield = false; else P.hearts--;
    if (P.hearts <= 0) { renderLevels(); setTimeout(() => { if (GM === g) gmEnd(false); }, 900); return; }
  }
  renderLevels();
}
function pipeNext(g) {
  const P = g.P;
  if (!P.ok || P.done) return;
  P.round++;
  if (P.round >= P.rounds) { P.done = true; pzWin(g); return; }
  P.pz = pipePuzzle(g.spec.ch, P.round, g.spec.hard);
  P.placed = []; P.trace = null; P.ok = null; P.glow = -1;
  renderLevels();
}

/* ================================================================== dungeon: the shell with fog */
const DUN_DIRS = ['projects', 'src', 'logs', 'backup', 'tmp', 'config', 'docs', 'build', 'old', 'data', 'scripts', 'assets', 'archive', 'lib'];
const DUN_FILES = ['notes.txt', 'todo.md', 'readme.md', 'app.log', 'config.yml', 'data.csv', 'old.tar.gz', 'test.sh', 'build.sh'];
const DUN_VERBS = { 'ls': 'look around', 'ls -a': 'look, hidden too', 'cd': 'go into a folder (or .. back)', 'cat': 'read a file', 'chmod +x': 'allow running or entering', 'rm': 'delete a file', './': 'run a script' };
function dunNode(name, dir, o) { return Object.assign({ name, dir, kids: [], hidden: name[0] === '.', lock: false, exec: false, goal: false, text: '', seen: false, parent: null }, o || {}); }
function dunAdd(p, n) { n.parent = p; p.kids.push(n); return n; }
const dunDepth = n => { let d = 0; for (let x = n; x.parent; x = x.parent) d++; return d; };
PZ.dungeon = {
  tut: ['Tap a command, then tap what it should work on: a door, a file, or ⬆ .. to go back. ls and ls -a run right away.', 'The line at the top always says what you can do now, and what an error means. Find the script and run it.'],
  make(spec, g) {
    // it grows with the chapters: deeper (up to 8 rooms down), more side rooms, hidden and locked doors,
    // a script that may not run, a lock file, and from chapter 6 keys to collect in other rooms first
    const ch = spec.ch, depth = Math.min(8, 1 + Math.ceil(ch / 2) + (spec.hard ? 1 : 0));
    const names = shuffle(DUN_DIRS.concat(['cache', 'bin', 'etc', 'var', 'home', 'srv', 'opt', 'media', 'tests', 'vendor', 'notes', 'images']));
    const files = () => shuffle(DUN_FILES.slice());
    const root = dunNode('~', true);
    const nKeys = ch >= 12 ? 3 : ch >= 6 ? 2 : 0;
    const goalName = nKeys ? 'vault.sh' : pick(['deploy.sh', 'treasure.sh', 'launch.sh', 'fix.sh']);
    let cur = root, n = 0;
    const path = [], sides = [];
    const feats = { hidden: ch >= 2 || spec.hard, noexec: ch >= 3, lock: ch >= 4, blocker: ch >= 5 };
    const pickAt = k => shuffle(Array.from({ length: depth }, (_, i) => i + 1)).slice(0, k);
    const hidAt = feats.hidden ? pickAt(ch >= 9 ? 2 : 1) : [], lockAt = feats.lock ? pickAt(ch >= 10 ? 2 : 1) : [];
    const nm = () => names[n++ % names.length] + (n > names.length ? n : '');
    for (let d = 1; d <= depth; d++) {
      const side = 1 + Math.floor(Math.random() * 2) + (ch >= 8 ? 1 : 0);
      for (let s2 = 0; s2 < side; s2++) {
        const sd = dunAdd(cur, dunNode(nm(), true));
        sides.push(sd);
        for (const f of files().slice(0, 1 + Math.floor(Math.random() * 2))) dunAdd(sd, dunNode(f, false, { text: 'nothing about the script in here' }));
        if (ch >= 7 && Math.random() < 0.4) { const deep = dunAdd(sd, dunNode(nm(), true)); sides.push(deep); dunAdd(deep, dunNode(pick(DUN_FILES), false, { text: 'a dead end' })); }
      }
      const nx = dunAdd(cur, dunNode((hidAt.includes(d) ? '.' : '') + nm(), true, { lock: lockAt.includes(d) }));
      cur.kids = shuffle(cur.kids);
      path.push(nx);
      cur = nx;
    }
    for (const f of files().slice(0, 2)) if (f !== goalName) dunAdd(cur, dunNode(f, false, { text: 'not the one' }));
    const goal = dunAdd(cur, dunNode(goalName, false, { goal: true, exec: !feats.noexec }));
    if (feats.blocker) dunAdd(cur, dunNode('.lock', false, { blocker: true, text: 'locked by an old run' }));
    // keys: in side rooms, deeper ones first
    const keyRooms = shuffle(sides.slice()).sort((a, b) => dunDepth(b) - dunDepth(a)).slice(0, nKeys);
    keyRooms.forEach((r, i) => dunAdd(r, dunNode('key' + (i + 1) + '.txt', false, { key: i + 1, text: 'key ' + (i + 1) + ' of ' + nKeys + ': ' + Math.random().toString(36).slice(2, 8) })));
    dunAdd(root, dunNode('notes.txt', false, { text: 'the script is in ' + path.map(p => p.name).join('/') + '/' }));
    if (ch >= 3) root.kids.find(k => k.name === 'notes.txt').text = 'the script starts with ' + goalName[0] + ', somewhere under ' + path[0].name + '/' + (nKeys ? '. it needs ' + nKeys + ' keys, they are in other rooms.' : '');
    root.kids = shuffle(root.kids);
    for (const p of path) p.lock0 = p.lock;
    goal.exec0 = goal.exec;
    root.visited = true;
    // par: a tour through every room you must reach (the keys, then the script): look in each room,
    // go in, unlock, come back out of the side rooms, read the keys, then the script
    const S = new Set();
    for (const t of keyRooms.concat([goal.parent])) for (let x = t; x && x !== root; x = x.parent) S.add(x);
    const locks = [...S].filter(x => x.lock).length;
    const par = S.size + locks + (S.size - depth) + (S.size + 1) + nKeys + (feats.noexec ? 1 : 0) + (feats.blocker ? 1 : 0) + 1;
    g.P = { root, cwd: root, goal, path, par, nKeys, keys: new Set(), moves: par + 5 + (ch <= 2 ? 2 : 0) + (spec.hard ? 0 : 1), used: 0, verb: null, log: [], glow: null, mapAll: false, solved: false,
      verbs: ['ls', 'cd', 'cat', './'].concat(feats.hidden ? ['ls -a'] : [], feats.noexec || feats.lock ? ['chmod +x'] : [], feats.blocker ? ['rm'] : []) };
  },
  render(stage, g) {
    const P = g.P, cwd = P.cwd;
    // the quest: what you are after, and what you found out on the way
    const q = el('div', 'dn-quest');
    q.appendChild(el('span', 'dn-q-ico', '🎯'));
    const qt = el('div', 'dn-q-t');
    const qh = el('div', 'dn-q-h');
    qh.appendChild(document.createTextNode('Run '));
    qh.appendChild(el('code', '', P.goal.name));
    qt.appendChild(qh);
    const list = el('div', 'dn-q-list');
    for (const [done, text] of dunQuest(P)) { const it = el('span', done ? 'ok' : ''); it.appendChild(el('i', '', done ? '✓' : '○')); it.appendChild(document.createTextNode(' ' + text)); list.appendChild(it); }
    qt.appendChild(list);
    q.appendChild(qt);
    stage.appendChild(q);
    // no advice: the shell answers, as a real one would. what an error means only if you ask (?)
    if (P.last && P.last.err) {
      const er = el('div', 'dn-err');
      er.appendChild(el('code', '', P.log[P.log.length - 1].out));
      const q = el('button', 'dn-why', P.explain ? '×' : '?');
      q.title = 'what does this mean?';
      q.onclick = () => { P.explain = !P.explain; renderLevels(); };
      er.appendChild(q);
      if (P.explain) er.appendChild(el('div', 'dn-why-t', dunCoach(P).replace(/`/g, '')));
      stage.appendChild(er);
    }
    const room = el('div', 'dn-room' + (P.verb ? ' picking' : '') + (cwd.looked ? '' : ' dark') + (P.shake ? ' shake' : '') + (P.solved ? ' solved' : ''));
    const head = el('div', 'dn-head');
    head.appendChild(el('span', 'dn-here', 'you are in'));
    head.appendChild(el('span', 'dn-path', dunPath(cwd)));
    room.appendChild(head);
    if (P.pop) { room.appendChild(el('div', 'dn-pop', P.pop)); P.pop = null; }
    const grid = el('div', 'dn-grid');
    const preview = el('div', 'dn-preview');
    const setPrev = full => { preview.innerHTML = ''; preview.appendChild(el('span', 'ps', '$ ')); preview.appendChild(el('span', full ? 'full' : 'part', full || (P.verb ? (P.verb === './' ? './' : P.verb + ' ') : ''))); preview.appendChild(el('i', 'caret')); };
    setPrev(null);
    const can = n => {
      if (!P.verb) return false;
      if (n === '..') return P.verb === 'cd';
      return { cd: n.dir, cat: !n.dir, 'chmod +x': true, rm: !n.dir, './': !n.dir }[P.verb] || false;
    };
    const tile = (n, label, ico, cls, tag) => {
      const b = el('button', 'dn-item ' + (cls || '') + (can(n) ? ' can' : '') + (P.glow === n ? ' glow' : ''));
      b.appendChild(el('span', 'ico', ico));
      b.appendChild(el('span', 'nm', label));
      if (tag) b.appendChild(el('span', 'tag', tag));
      b.disabled = !can(n) || P.solved;
      b.onclick = () => dunDo(g, P.verb, n);
      b.onmouseenter = () => { if (can(n)) setPrev(dunCmd(P.verb, n)); };
      b.onmouseleave = () => setPrev(null);
      grid.appendChild(b);
    };
    if (cwd.parent) tile('..', '..', '⬆️', 'up', 'back');
    if (!cwd.looked) room.appendChild(el('div', 'dn-dark', '🕯️'));
    for (const k of cwd.kids) {
      if (!k.seen) continue;
      const ico = k.dir ? (k.lockSeen && k.lock ? '🔒' : '🚪') : k.key ? '🗝️' : /\.sh$/.test(k.name) ? '⚙️' : '📄';
      const tag = k.dir ? (k.lockSeen && k.lock ? 'locked' : k.visited ? 'visited' : '') : k.read ? 'read' : '';
      tile(k, k.name + (k.dir ? '/' : ''), ico, (k.hidden ? 'hid ' : '') + (k.dir ? 'dir' : 'file') + (k.goal ? ' goal' : '') + (k.goal && P.mapAll ? ' treasure' : ''), tag);
    }
    room.appendChild(grid);
    stage.appendChild(room);
    // the commands: pick one (step 1), then a target in the room (step 2)
    const fresh = (gmState().seen.dungeon || 0) <= 2;
    if (fresh) {
      const vh = el('div', 'dn-steps');
      vh.appendChild(el('span', 'st' + (P.verb ? '' : ' on'), '1 pick a command'));
      vh.appendChild(el('span', 'arr', '→'));
      vh.appendChild(el('span', 'st' + (P.verb ? ' on' : ''), '2 tap its target'));
      stage.appendChild(vh);
    }
    stage.appendChild(preview);
    const verbs = el('div', 'pz-hand dn-verbs');
    P.verbs.forEach((v, i) => {
      const b = el('button', 'pz-card verb' + (P.verb === v ? ' on' : '') + (P.glow === v ? ' glow' : ''));
      b.appendChild(el('span', 'n', String(i + 1)));
      b.appendChild(el('code', '', v));
      if (fresh) b.appendChild(el('small', '', DUN_VERBS[v]));
      b.disabled = P.solved;
      b.onclick = () => dunVerb(g, v);
      verbs.appendChild(b);
    });
    stage.appendChild(verbs);
    const low = el('div', 'dn-low');
    low.appendChild(dunMapEl(P));
    low.appendChild(seqLogEl(P));
    stage.appendChild(low);
  },
  goal(box, g) {
    const P = g.P;
    box.appendChild(el('span', 'gm-moves' + (P.moves <= 2 ? ' low' : ''), P.moves + (P.moves === 1 ? ' move left' : ' moves left')));
    box.appendChild(el('span', 'gm-pts', 'par ' + P.par));
  },
  stars: g => (g.P.used <= g.P.par ? 3 : g.P.used <= g.P.par + 2 ? 2 : 1),
  hint(g) {
    const P = g.P, next = dunNextStep(P);
    if (!next) return false;
    P.verb = next.target ? next.verb : null;
    P.glow = next.target || next.verb;
    P.mapAll = true;
    return true;
  },
  heal(g) { g.P.moves += 3; return true; },
  more(g) { g.P.moves += 4; },
  key(g, k, num) { const P = g.P; if (num >= 1 && P.verbs[num - 1]) { dunVerb(g, P.verbs[num - 1]); return true; } if (k === 'Escape' && P.verb) { P.verb = null; renderLevels(); return true; } return false; },
  related: () => pzCards('linux', ['files & navigation', 'permissions & users']).slice(0, 6),
  lostText: () => 'Out of moves before the script ran. Look first (ls, ls -a for hidden), then go in; a script needs chmod +x to run.',
};
// a line that says what you can do now: `code` in it is drawn as code
function pzCoach(text, cls) {
  const box = el('div', 'pz-coach' + (cls ? ' ' + cls : ''));
  box.appendChild(el('span', 'ico', cls === 'warn' ? '⚠️' : cls === 'ok' ? '🎉' : '👉'));
  const t = el('span', 't');
  String(text).split(/`([^`]+)`/).forEach((part, i) => t.appendChild(i % 2 ? el('code', '', part) : document.createTextNode(part)));
  box.appendChild(t);
  return box;
}
const dunPath = n => { const a = []; for (let x = n; x; x = x.parent) a.unshift(x.name); return a.join('/').replace(/^~\/?/, '~/'); };
const dunCmd = (verb, n) => (verb === './' ? './' + n.name : verb + ' ' + (n === '..' ? '..' : n.name));
// the quest list grows with what you find: the script, a locked door on the way, a script that may
// not run yet, a lock file. each one ticks off when done
function dunQuest(P) {
  const out = [[P.goal.seen, 'find it']];
  if (P.nKeys) out.push([P.keys.size >= P.nKeys, 'keys ' + P.keys.size + '/' + P.nKeys]);
  for (const p of P.path) if (p.lock0 && p.lockSeen) out.push([!p.lock, 'get into ' + p.name + '/']);
  if (P.deniedRun) out.push([P.goal.exec, 'get permission to run it']);
  if (P.blockSeen) out.push([!P.goal.parent.kids.some(k => k.blocker), 'get rid of what blocks it']);
  out.push([P.solved, 'run it']);
  return out;
}
// what you can do now, in plain words; after an error, what the error means
function dunCoach(P) {
  const has = v => P.verbs.includes(v);
  if (P.solved) return 'You found it and ran it. Well done.';
  if (P.verb) return { cd: 'Now tap a door 🚪 to go in, or ⬆ `..` to go back.', cat: 'Now tap a file 📄 to read it.', 'chmod +x': 'Now tap what should be allowed: a script 📜 to make it runnable, or a locked door 🔒 to open it.',
    rm: 'Now tap the file to delete.', './': 'Now tap the script to run it.' }[P.verb] + ' Tap `' + P.verb + '` again to cancel.';
  const L = P.last;
  if (L && L.err === 'locked') return 'Permission denied: the door `' + L.name + '/` is locked 🔒. `chmod +x` on it lets you in.';
  if (L && L.err === 'noexec') return 'Permission denied: `' + L.name + '` may not run yet 📜. `chmod +x` on it makes it runnable.';
  if (L && L.err === 'blocked') return 'An old `.lock` file blocks the script. It is hidden: `ls -a` shows it, `rm` deletes it.';
  if (L && L.err === 'notscript') return 'Only scripts (files ending in .sh) run with `./`.';
  if (L && L.err === 'nokeys') return 'The vault opens only with all keys read: the key files are in other rooms, cat reads one.';
  if (L && L.err === 'rmgoal') return 'That is the script you came for: keep it, run it.';
  const cwd = P.cwd;
  if (!cwd.looked) return 'It is dark here 🕯️. Tap `ls`: it shows what is in this folder.';
  if (P.goal.parent === cwd && P.goal.seen) return 'There it is: `' + P.goal.name + '`. Run it: tap `./`, then the script.';
  const parts = [];
  const note = cwd.kids.find(k => !k.dir && k.seen && !k.read && /notes|readme|todo/.test(k.name));
  if (note) parts.push('A note 📄: `cat` reads it, it may tell you the way.');
  const doors = cwd.kids.filter(k => k.dir && k.seen && !k.visited);
  parts.push(doors.length ? 'Doors 🚪 lead deeper: tap `cd`, then a door.' : 'No new doors here.');
  if (cwd.parent) parts.push('Wrong way? `cd`, then ⬆ `..` goes back.');
  if (has('ls -a') && !cwd.allSeen) parts.push('Hidden things start with a dot: `ls -a` shows them.');
  return parts.join(' ');
}
// the rooms you have seen, as a small tree; where you are is marked
function dunMapEl(P) {
  const box = el('div', 'dn-map');
  box.appendChild(el('div', 'pz-cap', 'map'));
  const walk = (n, depth) => {
    const r = el('div', 'dn-m' + (n === P.cwd ? ' here' : '') + (n.visited ? ' been' : ''));
    r.style.paddingLeft = depth * 14 + 'px';
    r.appendChild(el('span', '', (n === P.cwd ? '📍 ' : n.lockSeen && n.lock ? '🔒 ' : '') + n.name + '/'));
    box.appendChild(r);
    for (const k of n.kids) if (k.dir && k.seen) walk(k, depth + 1);
  };
  walk(P.root, 0);
  return box;
}
function dunVerb(g, v) {
  const P = g.P;
  if (g.phase !== 'play' || P.solved || g.tut || P.moves <= 0) return;
  P.last = null;
  if (v === 'ls' || v === 'ls -a') { dunDo(g, v, null); return; }
  P.verb = P.verb === v ? null : v;
  P.glow = P.glow === v ? null : P.glow;
  renderLevels();
}
function dunDo(g, verb, n) {
  const P = g.P, cwd = P.cwd;
  if (!verb || g.phase !== 'play' || P.solved || P.moves <= 0) return;
  const cmd = n ? dunCmd(verb, n) : verb;
  let out = '', err = null;
  if (verb === 'ls' || verb === 'ls -a') {
    cwd.looked = true;
    const shown = cwd.kids.filter(k => verb === 'ls -a' || !k.hidden);
    const before = cwd.kids.filter(k => k.seen).length;
    for (const k of shown) k.seen = true;
    if (verb === 'ls -a') cwd.allSeen = true;
    out = shown.map(k => k.name + (k.dir ? '/' : '')).join('  ') || '(empty)';
    const fresh = cwd.kids.filter(k => k.seen).length - before;
    P.pop = fresh ? '👀 ' + fresh + ' new ' + (fresh === 1 ? 'thing' : 'things') : '👀 nothing new';
  } else if (verb === 'cd') {
    if (n === '..') { if (cwd.parent) { P.cwd = cwd.parent; P.pop = '⬆ back to ' + P.cwd.name + '/'; } }
    else if (n.lock) { err = 'locked'; n.lockSeen = true; out = 'cd: ' + n.name + ': Permission denied'; }
    else { P.cwd = n; n.visited = true; P.pop = '🚪 into ' + n.name + '/'; }
  } else if (verb === 'cat') { out = n.text || '(empty)'; n.read = true; P.pop = '📄 ' + n.name; if (n.key && !P.keys.has(n.key)) { P.keys.add(n.key); P.pop = '🗝️ key ' + n.key + ' of ' + P.nKeys; sfx('star'); } }
  else if (verb === 'chmod +x') { if (n.dir) { n.lock = false; P.pop = '🔓 ' + n.name + '/ is open'; } else { n.exec = true; P.pop = '⚙️ ' + n.name + ' can run now'; } }
  else if (verb === 'rm') {
    if (n.goal) { err = 'rmgoal'; out = 'rm: better not, that is the script you came for'; }
    else { cwd.kids = cwd.kids.filter(k => k !== n); P.pop = '🗑 ' + n.name + ' deleted'; }
  } else if (verb === './') {
    if (!/\.sh$/.test(n.name)) { err = 'notscript'; out = 'bash: ./' + n.name + ': cannot execute: not a script'; }
    else if (!n.exec) { err = 'noexec'; if (n.goal) P.deniedRun = true; out = 'bash: ./' + n.name + ': Permission denied'; }
    else if (n.goal && P.keys.size < P.nKeys) { err = 'nokeys'; out = n.name + ': needs ' + P.nKeys + ' keys, you have read ' + P.keys.size; }
    else if (n.goal && cwd.kids.some(k => k.blocker)) { err = 'blocked'; P.blockSeen = true; out = n.name + ': locked by .lock (an old run is still registered)'; }
    else if (n.goal) { out = '🎉 ' + n.name + ': done.'; P.solved = true; }
    else out = n.name + ': nothing interesting happens';
  }
  P.used++;
  P.moves--;
  P.verb = null;
  P.glow = null;
  P.last = err ? { err, name: n && n.name } : null;
  P.explain = false;
  P.log.push({ cmd, out, err: !!err });
  P.shake = !!err;
  sfx(err ? 'miss' : 'pop');
  gmFlow(!err);
  if (P.solved) { renderLevels(); pzWin(g); return; }
  if (P.moves <= 0) { renderLevels(); setTimeout(() => { if (GM === g && !P.solved) gmEnd(false); }, 600); return; }
  renderLevels();
  P.shake = false;
}
// the next step on the shortest way from here: used by the hint
function dunNextStep(P) {
  const cwd = P.cwd;
  // keys first: the way to the nearest unread key
  const keyNode = (function find(n) { for (const k of n.kids) { if (k.key && !P.keys.has(k.key)) return k; if (k.dir) { const r = find(k); if (r) return r; } } return null; })(P.root);
  if (keyNode) {
    const way = [];
    for (let x = keyNode.parent; x; x = x.parent) way.unshift(x);
    if (keyNode.parent === cwd) return keyNode.seen ? { verb: 'cat', target: keyNode } : { verb: 'ls' };
    const idx = way.indexOf(cwd);
    if (idx < 0) return { verb: 'cd', target: '..' };
    const nx = way[idx + 1];
    if (!nx.seen) return { verb: nx.hidden ? 'ls -a' : 'ls' };
    if (nx.lock) return { verb: 'chmod +x', target: nx };
    return { verb: 'cd', target: nx };
  }
  const goalDir = P.goal.parent;
  const onPath = [P.root].concat(P.path);
  const idx = onPath.indexOf(cwd);
  if (idx < 0) return { verb: 'cd', target: '..' };
  if (cwd === goalDir) {
    const bl = cwd.kids.find(k => k.blocker);
    if (bl && !bl.seen) return { verb: 'ls -a' };
    if (!P.goal.seen) return { verb: 'ls' };
    if (bl) return { verb: 'rm', target: bl };
    if (!P.goal.exec) return { verb: 'chmod +x', target: P.goal };
    return { verb: './', target: P.goal };
  }
  const nx = onPath[idx + 1];
  if (!nx.seen) return { verb: nx.hidden ? 'ls -a' : 'ls' };
  if (nx.lock) return { verb: 'chmod +x', target: nx };
  return { verb: 'cd', target: nx };
}
