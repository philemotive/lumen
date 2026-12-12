// typeahead: the moment after a right move. the battle waits: you see the card big, what every
// piece means, what happens when you run it, what it is used for, what to keep in mind and the
// mistakes people make with it. then "next" (enter) and the fight goes on.
// 📌 marks a card: it comes up more often and the marked cards have their own list on the map.
// "I know it" turns this page off for that card (it can be turned on again on the card page).
'use strict';

// what to keep in mind: the gotchas that are not in the task text. keyed by the card's command
const GM_KEEP = {
  'rm notes.txt': 'There is no trash: rm deletes for good. Check with ls first when you use a pattern.',
  'rm -r build': 'rm -r takes everything inside, without asking. Add -i if you want to confirm each file; never run rm -rf with a variable that might be empty.',
  'cp notes.txt backup.txt': 'If backup.txt exists, cp overwrites it without asking. cp -i asks first.',
  'cp -r src backup': 'Without -r, cp refuses a directory ("omitting directory"). If backup already exists, you get backup/src.',
  'mv old.txt new.txt': 'mv overwrites new.txt if it exists. mv is also how you move: mv a.txt dir/.',
  'mkdir -p src/utils': '-p is safe in scripts: no error when the directory is already there.',
  'ln -s /opt/app/bin/app app': 'The order is like cp: first the target, then the name of the link.',
  'ls > files.txt': 'A single > empties the file first. To add to it, use >>.',
  'echo done >> log.txt': '>> appends. One > would wipe the file before writing.',
  'make > build.log 2>&1': 'The order matters: 2>&1 must come after > build.log, else errors still go to the screen.',
  'make && make install': '&& runs the second part only if the first succeeded (exit code 0). || is the opposite.',
  'sed -i \'s/foo/bar/g\' in.txt': 'Without -i sed only prints. With -i the file changes for good: try it without -i first. On macOS it is sed -i \'\'.',
  "sed 's/foo/bar/g' in.txt": 'Without g only the first foo of each line is replaced.',
  'find . -name "*.tmp" -delete': 'Run it without -delete first to see what would go. Quote the pattern, or the shell expands *.tmp before find sees it.',
  'find . -name "*.log"': 'Quote the pattern: without quotes the shell may expand *.log itself.',
  'grep -rn TODO src': 'grep -r searches inside files; find searches for file names.',
  'chmod 644 notes.txt': 'The digits are owner, group, others. 4 read, 2 write, 1 execute: 6 = read + write.',
  'chmod 600 id_rsa': 'ssh refuses keys that others can read, so 600 is required for private keys.',
  'chmod -R 755 public': 'Careful with -R: it gives files execute permission too.',
  'sudo chown -R www-data:www-data /var/www': 'user:group. A wrong path with -R and sudo changes a lot at once.',
  'kill 4242': 'kill sends SIGTERM: the process may clean up. Only if it ignores that, use kill -9.',
  'kill -9 4242': 'SIGKILL cannot be caught: no cleanup, files may be left half written. Try plain kill first.',
  'pkill node': 'pkill matches by name: it can hit more processes than you think. pgrep node shows them first.',
  'nohup ./server &': 'The output goes to nohup.out. For long jobs tmux is often the nicer way.',
  'sudo systemctl restart nginx': 'restart drops connections; reload re-reads the config without it, where the service supports it.',
  'tar -czf app.tar.gz app': 'f must come last in the group: the archive name follows right after it.',
  'tar -xzf app.tar.gz': 'It unpacks into the current directory. tar -tzf shows first what is inside.',
  'rsync -av src/ you@server:app/': 'The slash after src matters: src/ copies the contents, src copies the directory itself.',
  'rsync -av --delete src/ backup/': '--delete removes files in backup. Try with -n (dry run) first.',
  'ssh -p 2222 you@server': 'ssh uses -p (small), scp uses -P (big) for the port.',
  'scp app.tar.gz you@server:/tmp': 'Without the : after server, scp copies to a local file named you@server.',
  'curl -O https://example.com/file.zip': 'Big O keeps the remote name; small -o needs a name you give.',
  'export EDITOR=nvim': 'No spaces around =. Without export only this shell sees it, not the programs it starts.',
  'set -euo pipefail': 'Goes at the top of a bash script, right after the #! line.',
  'git add .': '. means the current directory and below, not the whole repo. git add -A takes everything.',
  'git commit -m "first commit"': 'Only what is staged goes into the commit. git status shows what that is.',
  'git commit -am "fix typo"': '-a only takes files git already tracks; new files still need git add.',
  'git commit --amend': 'Amend rewrites the last commit: do not amend what you already pushed.',
  'git reset --hard HEAD': 'Uncommitted changes are gone for good, git cannot bring them back.',
  'git reset --soft HEAD~1': 'The commit is gone, the changes stay staged: fix them and commit again.',
  'git revert HEAD': 'Safe on shared branches: history is not rewritten, a new commit undoes the old one.',
  'git clean -fd': 'Untracked files are deleted for good. git clean -n shows first what would go.',
  'git push --force-with-lease': 'Plain --force overwrites the work of others; --force-with-lease refuses if someone pushed.',
  'git rebase main': 'Rebase rewrites your commits. Do not rebase commits others already pulled.',
  'git rebase -i HEAD~3': 'In the editor: pick keeps, r rewords, s squashes into the one above, d drops.',
  'git stash': 'New untracked files stay unless you add -u.',
  'git stash pop': 'If pop hits a conflict, the stash is kept: fix it, then git stash drop.',
  'git branch -d feature': '-d refuses an unmerged branch; -D deletes anyway.',
  'git switch -c feature': 'The new branch starts at your current commit.',
  'git pull': 'pull = fetch + merge. git pull --rebase keeps a straight history.',
  'git fetch': 'Nothing in your files changes: look first with git log main..origin/main.',
  'git rm --cached .env': 'It is still in the old commits. A secret that was pushed must be changed anyway.',
  'git reflog': 'Lost a commit after a reset or rebase? It is almost always still in the reflog for weeks.',
  'git cherry-pick a1b2c3d': 'The copy gets a new hash. Conflicts are solved like in a merge, then git cherry-pick --continue.',
  'git merge feature': 'You merge into the branch you are on: switch to main first.',
  'gcc -Wall -Wextra -o app main.c': 'Without -o the program is called a.out.',
  'int *p = &x;': 'The * belongs to p: int *p, q; makes p a pointer and q a plain int.',
  '*p = 42;': 'Writing through a pointer that is NULL or freed crashes, or worse, silently breaks memory.',
  'free(a);': 'Free each block exactly once, and only what malloc gave you. Then set the pointer to NULL.',
  'int *a = malloc(n * sizeof *a);': 'malloc can return NULL: check it. The memory is not zeroed; calloc zeroes it.',
  'if (strcmp(a, b) == 0) {': 'a == b compares the addresses, not the text. strcmp returns 0 when they are equal.',
  'snprintf(buf, sizeof buf, "%d", n);': 'sizeof buf works only for a real array, not for a pointer.',
  'size_t len = sizeof a / sizeof a[0];': 'Only for an array in scope: passed to a function, a is a pointer and this breaks.',
  'printf("%zu\\n", n);': 'size_t needs %zu; %d is wrong on 64-bit systems.',
  'break;': 'Without break, a case falls through into the next one.',
  'dd': 'The line goes into the register: p pastes it again. dd + p = move a line.',
  'u': 'Undo goes back change by change; <C-r> redoes.',
  '.': 'The dot repeats the last change, not the last motion. cw + . is a fast rename.',
  'ciw': 'Works anywhere inside the word; cw only from the cursor on.',
  ':%s/old/new/g<CR>': 'Without % only the current line; without g only the first match per line. Add c to confirm each.',
  ':q!<CR>': 'All unsaved changes are gone. :wq saves first.',
  'x': 'Deletes into the register too: xp swaps two characters.',
  '"+yy': 'Needs a clipboard tool (pbcopy, xclip, wl-copy). :checkhealth tells you if it works.',
  'qa': 'Stop recording with q. Start the macro at the beginning of the line, end it on the next one: then 10@a works.',
  '<C-b>d': 'Detach is not quit: the session keeps running. tmux attach brings you back.',
  'tmux kill-server': 'Every session and every program in them is killed, without asking.',
  '<C-b>&': 'Kills every pane of the window and the programs in them.',
  'set -g prefix C-a': 'Then also unbind C-b and bind C-a send-prefix, or ctrl+a no longer reaches the shell.',
  'tmux source-file ~/.tmux.conf': 'Settings you removed from the file stay active until the server restarts.',
  '<C-b>[': 'q leaves copy mode. With mode-keys vi: v selects, y copies.',
  '<C-c>': 'Ctrl+C stops the program; Ctrl+Z only pauses it (fg brings it back).',
  '<C-z>': 'The program is paused, not gone: jobs lists it, fg resumes it.',
};

const gmMarks = () => { const C = gmState(); return C.marked || (C.marked = {}); };
const gmIsMarked = c => !!gmMarks()[(c.base || c).id];
const gmNoInfo = c => !!(gmState().noinfo || {})[(c.base || c).id];
function gmToggleMark(c) {
  const m = gmMarks(), id = (c.base || c).id;
  if (m[id]) delete m[id]; else m[id] = Date.now();
  gmSave();
  toast(m[id] ? '📌 marked: it comes more often, and it is in your marked list' : 'mark removed');
}
function gmSetNoInfo(c, on) {
  const C = gmState(), id = (c.base || c).id;
  C.noinfo = C.noinfo || {};
  if (on) C.noinfo[id] = 1; else delete C.noinfo[id];
  gmSave();
}

// the common mistakes with a card: its near misses (with why), and the look-alike it gets mixed up with
function gmMistakes(c) {
  const out = [];
  if (c.raw || /^[:/?]/.test(c.keys) || c.deck === 'tmux') for (const t of shuffle(gmTwists(c)).filter(t => !t.easy).slice(0, 2)) out.push({ keys: t.keys, why: t.why });
  // a real look-alike: the same program (or function, or git / tmux subcommand family), or two keys
  const head = k => String(k).split(/[\s(]/)[0] + (/^(git|tmux)\s/.test(k) ? ' ' + String(k).split(/\s+/)[1].replace(/-.*/, '') : '');
  const alike = (typeof lbAlike === 'function' ? lbAlike(c, 'keys', true) : []).find(x => x.deck === c.deck && x.desc !== c.desc && x.keys !== c.keys && (c.raw ? x.raw && head(x.keys) === head(c.keys) : !x.raw));
  return { twists: out, alike: alike || null };
}
// what you see when you run it: before / after for nvim, the terminal for a command, the screen for a key
function gmHappens(c) {
  if (c.b != null && c.a != null && c.a !== c.b && typeof exampleEl === 'function') return exampleEl(c);
  const shell = c.raw && (c.deck !== 'c' || /^(gcc|\.\/|gdb|make)/.test(c.keys));
  if (c.m && shell) {
    // the terminal: the command, then what it prints; "(no output)   x" becomes a quiet line and a note
    const t = el('pre', 'in-term'), m = String(c.m), silent = /^\(no output\)/.test(m), rest = m.replace(/^\(no output\)\s*/, '').trim();
    t.appendChild(el('span', 'ps', '$ '));
    t.appendChild(el('span', 'cmd', c.keys + '\n'));
    if (silent) t.appendChild(el('span', 'quiet', '(no output)'));
    else if (/^\(/.test(m)) t.appendChild(el('span', 'quiet', m.replace(/^\((.*)\)\s*/, '$1  ').trim()));
    else t.appendChild(document.createTextNode(m.split('\n').slice(0, 6).join('\n')));
    if (!silent || !rest) return t;
    const wrap = el('div', 'in-happen');
    wrap.appendChild(t);
    const n = el('div', 'in-screen'); n.appendChild(el('span', 'ico', '✓')); n.appendChild(el('span', '', rest)); wrap.appendChild(n);
    return wrap;
  }
  if (c.m) {
    const m = String(c.m).replace(/^\((.*)\)\s*/, '$1  ').trim();
    if (m) { const t = el('div', 'in-screen'); t.appendChild(el('span', 'ico', '👁')); t.appendChild(el('span', '', m)); return t; }
  }
  return null;
}
// the page itself. o: { praise, onNext, compact }
function gmInsightEl(c, o) {
  o = o || {};
  const box = el('div', 'in' + (o.compact ? ' compact' : ''));
  const head = el('div', 'in-head');
  if (o.praise) head.appendChild(el('div', 'in-praise', '✓ ' + o.praise));
  const shown = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
  const cmd = cmdWords(el('div', 'in-cmd gc-' + c.deck), shown, c.raw || /^[:/?]/.test(c.keys) ? namesOf(c) : []);
  head.appendChild(cmd);
  head.appendChild(namedEl('div', 'in-desc', c, sent(c.desc)));
  box.appendChild(head);
  if (c.quiz) {
    box.append(el('pre', 'du-out', c.quiz.code), el('p', '', c.w));
    return box;
  }
  const why = typeof nameEl === 'function' ? nameEl(c) : null;
  if (why) box.appendChild(why);
  const sec = (ico, title, cls) => { const s = el('section', 'in-sec ' + (cls || '')); s.appendChild(el('h4', '', ico + ' ' + title)); box.appendChild(s); return s; };
  const parts = typeof cardParts === 'function' ? cardParts(c) : (c.parts || []);
  if (parts.length) {
    const s = sec('🧩', 'piece by piece', 'parts');
    const pl = el('div', 'in-parts');
    for (const [p, m] of parts) { const x = el('div', 'in-part'); x.appendChild(el('code', '', p)); x.appendChild(el('span', '', m)); pl.appendChild(x); }
    s.appendChild(pl);
  }
  const hap = gmHappens(c);
  if (hap) sec('▶', 'what happens', 'happens').appendChild(hap);
  if (c.w) sec('🛠', 'in practice', 'practice').appendChild(el('p', '', sent(c.w)));
  const keep = GM_KEEP[c.keys] || null;
  const mis = gmMistakes(c);
  if (keep || mis.twists.length || mis.alike) {
    const s = sec('⚠️', 'keep in mind', 'keep');
    if (keep) s.appendChild(el('p', 'in-keep', keep));
    for (const t of mis.twists) { const r = el('div', 'in-mis'); r.appendChild(el('span', 'x', '✗')); r.appendChild(cmdWords(el('code'), c.deck === 'tmux' && !c.raw ? t.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space').trim() : t.keys)); r.appendChild(el('span', '', t.why)); s.appendChild(r); }
    if (mis.alike) { const r = el('div', 'in-mis alike'); r.appendChild(el('span', 'x', '≠')); r.appendChild(cmdWords(el('code'), mis.alike.keys)); r.appendChild(el('span', '', 'is a different one: ' + sent(mis.alike.desc).replace(/^./, ch => ch.toLowerCase()))); s.appendChild(r); }
  }
  const idea = typeof conceptOf === 'function' ? conceptOf(c) : null;
  if (idea && idea.rule && !o.noIdea) sec('💡', 'the idea', 'idea').appendChild(el('p', '', idea.rule));
  if (!o.compact && !c.vs && typeof gmIsHard === 'function' && gmIsHard(c)) box.appendChild(gmHardEl(c));
  return box;
}

// the list of marked cards, from the map
function gmMarkedEl() {
  const ov = el('div', 'gm-ov in-list-ov'), card = el('div', 'gm-ov-card in-list');
  const x = el('button', 'cp-x', '×');
  const close = () => { ov.remove(); renderLevels(); };
  x.onclick = close;
  card.appendChild(x);
  const ids = Object.keys(gmMarks()).sort((a, b) => gmMarks()[b] - gmMarks()[a]);
  card.appendChild(el('h2', '', '📌 your focus list'));
  card.appendChild(el('p', 'muted', ids.length ? 'The cards you want to think about. Tap one for its whole story: what it does, why it exists, when you use it, how it is built, what it is not, how to remember it, and how to try it now. 🙈 test yourself hides the commands: say it first, then tap. They also come up more often in your fights.' : 'Nothing here yet. In a fight, 📌 focus on a question puts its card here.'));
  const hide = lsGet('root.focusHide', '0') === '1';
  if (ids.length) { const t = el('button', 'btn small' + (hide ? ' primary' : ''), hide ? '🙈 test yourself: on' : '🙈 test yourself'); t.onclick = () => { lsSet('root.focusHide', hide ? '0' : '1'); ov.remove(); document.body.appendChild(gmMarkedEl()); }; card.appendChild(t); }
  const list = el('div', 'in-list-rows' + (hide ? ' hide' : ''));
  for (const id of ids) {
    // a versus pair (merge or rebase?): the commands show, the difference is what you test yourself on
    if (String(id).startsWith('vs:')) {
      const v = typeof GM_VS !== 'undefined' ? GM_VS.find(x => 'vs:' + x[0] === id) : null;
      if (!v) continue;
      const V = gmVsCard(v), r = el('div', 'in-list-row');
      const b = el('button', 'in-list-open vs');
      b.appendChild(el('span', 'sj', '⚖️'));
      b.appendChild(el('code', '', V.items.map(i => i[0]).join('  vs  ')));
      const d = el('span', 'd', V.rule || '');
      b.appendChild(d);
      b.onclick = () => { if (hide && !d.classList.contains('shown')) { d.classList.add('shown'); return; } const o2 = el('div', 'gm-ov in-one-ov'), cd = el('div', 'gm-ov-card in-one'), cx = el('button', 'cp-x', '×'); cx.onclick = () => o2.remove(); cd.appendChild(cx); cd.appendChild(gmVsInsightEl(V)); o2.appendChild(cd); o2.onclick = e => { if (e.target === o2) o2.remove(); }; document.body.appendChild(o2); };
      if (hide) b.title = 'what is the difference? say it first, then tap to see it (tap again: everything about it)';
      r.appendChild(b);
      const un = el('button', 'btn small', 'done ✓'); un.title = 'take it off your focus list';
      un.onclick = () => { delete gmMarks()[id]; gmSave(); ov.remove(); document.body.appendChild(gmMarkedEl()); };
      r.appendChild(un);
      list.appendChild(r);
      continue;
    }
    const c = gmCard(id);
    if (!c) continue;
    const r = el('div', 'in-list-row');
    const b = el('button', 'in-list-open');
    b.appendChild(el('span', 'sj sj-' + c.deck, SUBJ_ICO[c.deck]));
    const code = cmdWords(el('code'), c.keys, c.raw ? namesOf(c) : []);
    b.appendChild(code);
    b.appendChild(el('span', 'd', sent(c.desc)));
    b.onclick = () => { if (hide && !code.classList.contains('shown')) { code.classList.add('shown'); return; } if (typeof gmDossierOpen === 'function') gmDossierOpen(c); else gmInsightOpen(c); };
    if (hide) b.title = 'say the command first, then tap to see it (tap again: everything about it)';
    r.appendChild(b);
    const un = el('button', 'btn small', 'done ✓');
    un.title = 'take it off your focus list';
    un.onclick = () => { gmToggleMark(c); ov.remove(); document.body.appendChild(gmMarkedEl()); };
    r.appendChild(un);
    list.appendChild(r);
  }
  card.appendChild(list);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) close(); };
  return ov;
}
// one card's insight page on its own (from the marked list)
function gmInsightOpen(c) {
  const old = document.querySelector('.in-one-ov');
  if (old) old.remove();
  const ov = el('div', 'gm-ov in-one-ov'), card = el('div', 'gm-ov-card in-one');
  const x = el('button', 'cp-x', '×');
  x.onclick = () => ov.remove();
  card.appendChild(x);
  card.appendChild(gmInsightEl(c));
  const row = el('div', 'in-actions');
  const pg = el('button', 'btn', '📚 card page: try it in your terminal');
  pg.onclick = () => { ov.remove(); gmCardPage(c); };
  row.appendChild(pg);
  card.appendChild(row);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  document.body.appendChild(ov);
}

/* ------------------------------------------------------------------ new cards: read first, then train */
// before the training of new cards, one page per card: what it is about (the idea of its unit, the
// first time a unit comes up), what it does, every piece, what happens, when you need it, what to watch
// out for. enter / → turns the page, esc skips the rest. then onDone (the training) starts.
let GM_NC = null;
function gmIntroCards(cs, onDone) {
  cs = (cs || []).filter(Boolean);
  if (!cs.length || lsGet('root.intro', '1') === '0') { onDone(); return; }
  GM_NC = { cs, i: 0, onDone, units: new Set() };
  gmIntroRender();
}
function gmIntroRender() {
  const old = document.querySelector('.nc-ov');
  if (old) old.remove();
  if (!GM_NC) return;
  const N = GM_NC, c = N.cs[N.i];
  const ov = el('div', 'gm-ov nc-ov'), card = el('div', 'gm-ov-card nc');
  const head = el('div', 'nc-head');
  head.appendChild(el('span', 'nc-k', '✨ new card ' + (N.i + 1) + ' / ' + N.cs.length));
  head.appendChild(el('span', 'du-subj sj-' + c.deck, SUBJ_ICO[c.deck] + ' ' + SUBJ_NAME[c.deck]));
  const dots = el('span', 'nc-dots');
  N.cs.forEach((x, j) => dots.appendChild(el('i', j < N.i ? 'done' : j === N.i ? 'now' : '')));
  head.appendChild(dots);
  card.appendChild(head);
  // the idea of the unit, the first time it shows up in this batch
  const unit = DECKS[c.deck].units[c.unit], idea = typeof conceptOf === 'function' ? conceptOf(c) : null, uk = c.deck + ':' + c.unit;
  if (idea && idea.idea && !N.units.has(uk)) {
    N.units.add(uk);
    const u = el('section', 'nc-unit');
    u.appendChild(el('h4', '', '📘 about ' + (unit ? unit.name : 'this topic')));
    u.appendChild(el('p', '', idea.idea));
    if (idea.rule) u.appendChild(el('p', 'rule', '💡 ' + idea.rule));
    card.appendChild(u);
  }
  card.appendChild(gmInsightEl(c, { noIdea: true }));
  const bar = el('div', 'in-bar');
  const skip = el('button', 'in-know', 'skip the rest');
  skip.onclick = () => gmIntroDone();
  const page = el('button', 'btn small', '📚 try it in your terminal');
  page.onclick = () => gmCardPage(c);
  const last = N.i >= N.cs.length - 1;
  const nx = el('button', 'in-next', last ? 'start training ▶' : 'next card ▶');
  nx.onclick = () => gmIntroNext();
  bar.appendChild(skip);
  bar.appendChild(page);
  bar.appendChild(nx);
  bar.appendChild(el('span', 'in-keys', 'enter or → next · esc skip'));
  card.appendChild(bar);
  ov.appendChild(card);
  document.body.appendChild(ov);
  card.scrollTop = 0;
}
function gmIntroNext() { if (!GM_NC) return; if (GM_NC.i >= GM_NC.cs.length - 1) { gmIntroDone(); return; } GM_NC.i++; sfx('pop'); gmIntroRender(); }
function gmIntroDone() { const N = GM_NC; GM_NC = null; const old = document.querySelector('.nc-ov'); if (old) old.remove(); if (N) N.onDone(); }
// keys while the pages are open; true when the key was used
function gmIntroKey(e) {
  if (!GM_NC || document.querySelector('.cp-ov')) return false;
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); gmIntroNext(); return true; }
  if (e.key === 'ArrowLeft' && GM_NC.i > 0) { e.preventDefault(); GM_NC.i--; gmIntroRender(); return true; }
  if (e.key === 'Escape') { e.preventDefault(); gmIntroDone(); return true; }
  return true;
}

/* ------------------------------------------------------------------ 🔥 hard for me */
// the opposite of "I know it": a card you tag as hard comes up three times as often, always gets the
// learning pause (even with pauses off), shows more (your own note, how to try it for real) and has its
// own list. you write a hook in your own words (self-explanation sticks better than a given one).
// three right answers in a row without a hint and it is beaten: the tag goes, with a little party.
const GM_HARD_WIN = 3;
const gmHards = () => { const C = gmState(); return C.hard || (C.hard = {}); };
const gmIsHard = c => !!(c && gmHards()[(c.base || c).id]);
const gmNote = c => ((gmState().notes || {})[(c.base || c).id] || '');
function gmSetNote(c, text) { const C = gmState(); C.notes = C.notes || {}; const id = (c.base || c).id; if (text.trim()) C.notes[id] = text.slice(0, 400); else delete C.notes[id]; gmSave(); }
function gmToggleHard(c) {
  const h = gmHards(), id = (c.base || c).id;
  if (h[id]) delete h[id];
  else { h[id] = { at: Date.now(), n: 0 }; gmSetNoInfo(c, false); }
  gmSave();
  toast(h[id] ? '🔥 hard for you: it comes 3× as often, always with the full explanation. 3 right in a row beats it' : 'not hard any more');
}
// called from gmGrade: right without help counts towards beating it, a miss starts over
function gmHardGrade(id, right, assisted) {
  const h = gmHards()[id];
  if (!h) return;
  if (right && !assisted) h.n = (h.n || 0) + 1; else if (!right) h.n = 0;
  if (h.n >= GM_HARD_WIN) {
    delete gmHards()[id];
    const C = gmState();
    C.hardBeaten = (C.hardBeaten || 0) + 1;
    const c = gmCard(id);
    toast('💪 beaten: ' + (c ? c.keys : 'a hard card') + ' is not hard any more (' + C.hardBeaten + ' beaten so far)');
    try { sfx('star'); } catch (x) { /* optional */ }
  }
}
// the extra part of the learning pause for a hard card: your note, the way to beat it, try it for real
function gmHardEl(c) {
  const box = el('section', 'in-sec hard');
  box.appendChild(el('h4', '', '🔥 hard for you · beaten after ' + GM_HARD_WIN + ' right in a row'));
  const h = gmHards()[(c.base || c).id] || { n: 0 }, pr = el('div', 'hard-prog');
  for (let i = 0; i < GM_HARD_WIN; i++) pr.appendChild(el('i', i < (h.n || 0) ? 'on' : ''));
  box.appendChild(pr);
  box.appendChild(el('label', 'hard-l', '📝 in your own words: how will you remember it?'));
  const ta = el('textarea', 'hard-note');
  ta.value = gmNote(c);
  ta.placeholder = 'e.g. "-r = recursive = really everything inside"';
  ta.rows = 2;
  // the note has the keyboard: enter, m, k must not reach the fight
  ta.onkeydown = e => e.stopPropagation();
  ta.oninput = () => gmSetNote(c, ta.value);
  box.appendChild(ta);
  if (typeof gmCardPage === 'function') {
    const b = el('button', 'btn small', '🖥️ how to try it in a real terminal');
    b.onclick = () => gmCardPage(c);
    box.appendChild(b);
  }
  return box;
}
// your note, short, for the miss screen and the lists
function gmNoteEl(c) { const n = gmNote(c); if (!n) return null; const p = el('div', 'hard-note-show'); p.appendChild(el('small', '', '📝 your note')); p.appendChild(el('span', '', n)); return p; }
// the list of hard cards, from the map
function gmHardListEl() {
  const ov = el('div', 'gm-ov in-list-ov'), card = el('div', 'gm-ov-card in-list');
  const x = el('button', 'cp-x', '×');
  const close = () => { ov.remove(); renderLevels(); };
  x.onclick = close;
  card.appendChild(x);
  const H = gmHards(), ids = Object.keys(H).sort((a, b) => H[b].at - H[a].at), C = gmState();
  card.appendChild(el('h2', '', '🔥 hard for me'));
  card.appendChild(el('p', 'muted', ids.length ? 'They come 3× as often and always with the full explanation. Three right in a row without a hint beats one. ' + (C.hardBeaten ? '💪 ' + C.hardBeaten + ' beaten so far.' : '') : 'Nothing tagged. After a right or wrong move, 🔥 (key h) tags a card as hard for you.'));
  const list = el('div', 'in-list-rows');
  for (const id of ids) {
    const c = gmCard(id);
    if (!c) continue;
    const r = el('div', 'in-list-row');
    const b = el('button', 'in-list-open');
    b.appendChild(el('span', 'sj sj-' + c.deck, SUBJ_ICO[c.deck]));
    b.appendChild(cmdWords(el('code'), c.keys, c.raw ? namesOf(c) : []));
    b.appendChild(el('span', 'd', (gmNote(c) ? '📝 ' + gmNote(c) : sent(c.desc)) + ' · ' + (H[id].n || 0) + '/' + GM_HARD_WIN));
    b.onclick = () => gmInsightOpen(c);
    r.appendChild(b);
    const un = el('button', 'btn small', 'not hard');
    un.onclick = () => { gmToggleHard(c); ov.remove(); document.body.appendChild(gmHardListEl()); };
    r.appendChild(un);
    list.appendChild(r);
  }
  card.appendChild(list);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) close(); };
  return ov;
}
