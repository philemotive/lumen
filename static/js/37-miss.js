// typeahead: learning from a miss. the fight waits and shows: your card next to the right one, what
// each does, the exact difference piece by piece, the question to ask yourself next time, and a hook
// to remember it (often an analogy). hand-written hooks for the classic mix-ups, the rest is built
// from the parts of the cards, the versus cards and the idea of the unit.
'use strict';

// keyed by the right command: think = the question to ask yourself, hook = how to remember it
const GM_MNEMO = {
  // git
  'git diff': { think: 'Is the change still only in my file, not added yet?', hook: 'git diff is the draft on your desk; --staged is what is already in the envelope. Plain diff shows the desk.' },
  'git diff --staged': { think: 'Did I already git add it? Then it is in the envelope: --staged.', hook: 'Staging is packing the envelope. git diff --staged looks into the envelope before you seal it with commit. Plain git diff only sees the desk.' },
  'git add .': { think: 'Everything here and below, or one file?', hook: 'The dot means "here": the current directory and everything under it.' },
  'git add notes.txt': { think: 'Do I want one file or everything?', hook: 'Name the file and only that one goes into the envelope.' },
  'git commit -m "first commit"': { think: 'Is everything I want already added?', hook: '-m = message. commit only takes what is in the envelope (staged).' },
  'git commit -am "fix typo"': { think: 'Do I want to add the changed files in the same step?', hook: '-a = all changed tracked files go into the envelope first, then -m seals it. New files still need git add.' },
  'git reset --soft HEAD~1': { think: 'Do I want the commit gone but the changes kept, ready to commit?', hook: 'soft = a soft landing: the commit is undone, everything stays packed in the envelope.' },
  'git reset --hard HEAD': { think: 'Do I really want to lose every uncommitted change?', hook: 'hard = hard delete. soft keeps it packed, mixed keeps it on the desk, hard throws it in the bin.' },
  'git restore notes.txt': { think: 'Is it about a file, or about the history?', hook: 'restore = files back to how they were. reset moves the branch, revert writes an undo commit.' },
  'git restore --staged notes.txt': { think: 'Do I want it out of the envelope but keep my edits?', hook: 'restore --staged takes the letter out of the envelope; the paper on your desk stays as it is.' },
  'git revert HEAD': { think: 'Is the commit already pushed and shared?', hook: 'revert = a correction printed in the next issue of the newspaper: the old article stays, a new one undoes it.' },
  'git fetch': { think: 'Do I only want to look, or also merge?', hook: 'fetch = check the mailbox and bring the letters in. pull = bring them in AND open them onto your desk (merge).' },
  'git pull': { think: 'Do I want the new commits merged into my branch right now?', hook: 'pull = fetch + merge.' },
  'git merge feature': { think: 'Keep the history as it happened, or a straight line?', hook: 'merge = two roads join at a crossing (merge commit). rebase = you move your road so it starts at the end of the other one.' },
  'git rebase main': { think: 'Do I want my commits replayed on top of main?', hook: 'rebase = re-base: your commits get a new base, as if you had started today.' },
  'git stash': { think: 'Do I need a clean desk for a moment?', hook: 'stash = shove the papers into a drawer to clear the desk.' },
  'git stash pop': { think: 'Take it out of the drawer for good, or only copy it out?', hook: 'pop = take it out of the drawer (it is gone from there). apply = photocopy it out (it stays in the drawer).' },
  'git stash apply stash@{1}': { think: 'Do I want to keep the stash for later?', hook: 'apply leaves the stash in the drawer; pop takes it out.' },
  'git branch -d feature': { think: 'Is the branch merged? Then the safe small -d works.', hook: 'small d = delete politely (only if merged). big D = Delete, no questions.' },
  'git branch -D feature': { think: 'Do I want to throw away unmerged work?', hook: 'big D = big Delete: even if it is not merged.' },
  'git switch -c feature': { think: 'Does the branch exist already?', hook: '-c = create: make it, then switch to it.' },
  'git push -u origin main': { think: 'Is this the first push of this branch?', hook: '-u = upstream: remember where it goes, so next time plain git push is enough.' },
  'git rm --cached .env': { think: 'Stop tracking it, or delete it from the disk too?', hook: '--cached = only in git\'s cache (the index). The file on your disk stays.' },
  'git log --oneline': { think: 'Do I want a short list or the details?', hook: 'oneline = one line per commit, like a table of contents.' },
  'git show HEAD': { think: 'One commit with its changes, or the list?', hook: 'show = open one commit. log = the list of all.' },
  'git reflog': { think: 'Did I lose something after a reset or rebase?', hook: 'reflog = the black box of HEAD: every place it has been, even the ones log does not show.' },
  // linux
  'cp notes.txt backup.txt': { think: 'Should the original stay?', hook: 'cp = copy machine: you keep the original. mv = moving van: the original is gone.' },
  'mv old.txt new.txt': { think: 'Rename or keep both?', hook: 'mv = move. Renaming is moving to a new name in the same place.' },
  'rm -r build': { think: 'Is it a directory with things inside?', hook: '-r = recursive: go into every folder inside and delete it too.' },
  'cp -r src backup': { think: 'A whole directory?', hook: 'Without -r cp refuses folders. -r = recursive: everything inside too.' },
  'ls > files.txt': { think: 'Replace the file or add to it?', hook: 'One > is a new page (overwrite). Two >> add a line at the bottom.' },
  'echo done >> log.txt': { think: 'Keep what is in the file?', hook: '>> = append: two arrows, two pages: the old one stays.' },
  'make && make install': { think: 'Only if the first one worked?', hook: '&& = "and then, if it worked". || = "or else, if it failed". ; = "then anyway".' },
  'grep -v debug app.log': { think: 'The lines WITH the word, or WITHOUT it?', hook: '-v = invert, think "v for veto": veto every line that matches.' },
  'grep -i error app.log': { think: 'Does upper or lower case matter?', hook: '-i = ignore case: Error, ERROR and error are the same.' },
  'grep -c error app.log': { think: 'Do I want the lines or just how many?', hook: '-c = count.' },
  'head -n 20 app.log': { think: 'Beginning or end of the file?', hook: 'head = the head is on top: the first lines. tail = the tail is at the end.' },
  'tail -n 50 app.log': { think: 'Beginning or end?', hook: 'tail = the end of the file, where the newest log lines are.' },
  'tail -f app.log': { think: 'Do I want to keep watching new lines?', hook: '-f = follow: tail keeps the file open and prints what arrives.' },
  'chmod 644 notes.txt': { think: 'Who may write, who may only read?', hook: '4 read, 2 write, 1 execute. 6 = 4+2 = read and write for you; 4 = read only for the others.' },
  'chmod 600 id_rsa': { think: 'Should anyone else see it at all?', hook: '600 = only you (6 = read + write), the others 0 = nothing. Private keys need this.' },
  'chmod +x deploy.sh': { think: 'Do I want to run it as a program?', hook: '+x = add execute.' },
  'kill 4242': { think: 'Ask nicely first?', hook: 'kill = knock on the door (SIGTERM). kill -9 = break the door in (SIGKILL): no time to clean up.' },
  'kill -9 4242': { think: 'Did the polite kill not work?', hook: '-9 = the last resort: the process cannot clean up or save.' },
  'pkill node': { think: 'Do I know the number or the name?', hook: 'kill takes a PID number, pkill a process name.' },
  'find . -name "*.log"': { think: 'Am I looking for FILES or for text INSIDE files?', hook: 'find looks for files (the shelf), grep looks inside them (the pages).' },
  'grep error app.log': { think: 'Text inside the file, or the file itself?', hook: 'grep reads the pages, find searches the shelf.' },
  'ssh -p 2222 you@server': { think: 'ssh or scp?', hook: 'ssh -p (small, like "port"), scp -P (big, because scp -p already means "preserve").' },
  'tar -czf app.tar.gz app': { think: 'Create, extract or list?', hook: 'c = create, x = extract (eXtract), t = table of contents. z = zip it with gzip, f = the file name comes next.' },
  'tar -xzf app.tar.gz': { think: 'Make an archive, or unpack one?', hook: 'x = eXtract. c would create a new one.' },
  'df -h': { think: 'Free space on the disk, or how big my folders are?', hook: 'df = disk free (the whole disk). du = disk usage (what you put on it).' },
  'du -sh .': { think: 'How big is this folder?', hook: 'du = disk usage of files and folders. df = free space of the whole disk.' },
  // tmux
  '<C-b>d': { think: 'Leave it running, or end it?', hook: 'd = detach: you leave the room, the lights stay on. kill-session turns the lights off.' },
  '<C-b>%': { think: 'Side by side, or one above the other?', hook: '% looks like two things side by side with a line between them: left | right.' },
  '<C-b>"': { think: 'Top and bottom?', hook: '" is two marks on top of each other: one pane above the other.' },
  '<C-b>c': { think: 'A new window or a new pane?', hook: 'c = create a window (a new tab). % and " split the one you are in.' },
  '<C-b>[': { think: 'Do I want to scroll back?', hook: '[ = open the book (copy mode) to read back. q closes it.' },
  'tmux kill-session -t work': { think: 'One session or all of them?', hook: 'kill-session = one room, kill-server = the whole building.' },
  'tmux attach -t work': { think: 'Go back into an existing one, or create a new one?', hook: 'attach = go back in. new = build a new one.' },
  // nvim
  'i': { think: 'Before or after the cursor?', hook: 'i = insert in front (like inserting a coin), a = append after.' },
  'a': { think: 'After the cursor?', hook: 'a = append: after.' },
  'o': { think: 'New line below or above?', hook: 'small o opens below, big O opens above (the big one is higher).' },
  'p': { think: 'After or before the cursor?', hook: 'small p after, big P before (big comes first).' },
  'dd': { think: 'The whole line?', hook: 'Double the operator = the whole line: dd, yy, cc.' },
  'D': { think: 'From the cursor to the end only?', hook: 'Big D = d$: from here to the end of the line.' },
  'dw': { think: 'From the cursor to the next word, or the whole word?', hook: 'dw = delete to the next word start. diw = delete in word: the whole word, wherever you are in it.' },
  'ciw': { think: 'Is the cursor somewhere in the middle of the word?', hook: 'ciw = change in word: the whole word, from anywhere inside it. cw only from the cursor on.' },
  'cw': { think: 'Only from the cursor to the end of the word?', hook: 'cw = change to word end, starting where you are.' },
  'diw': { think: 'The whole word, wherever the cursor is in it?', hook: 'i = inside: the word itself, no space. a = around: with the space.' },
  'daw': { think: 'With the space around it?', hook: 'a = around: the word and the space next to it, so no double space is left.' },
  'dt)': { think: 'Keep the bracket or delete it too?', hook: 't = till: stop just before it. f = find: land on it (and take it).' },
  'fx': { think: 'Land on it, or stop before it?', hook: 'f = find: land on the character. t = till: stop in front.' },
  'w': { think: 'Start of the next word, or end of this one?', hook: 'w = word (start), e = end, b = back.' },
  'e': { think: 'End of the word?', hook: 'e = end.' },
  'b': { think: 'Back?', hook: 'b = back to the start of the word.' },
  'u': { think: 'Undo or redo?', hook: 'u = undo, ctrl+r = redo (r for redo).' },
  ':q!<CR>': { think: 'Throw away the changes?', hook: '! = "I mean it": quit even with unsaved changes.' },
  ':wq<CR>': { think: 'Save first?', hook: 'w = write, q = quit: in that order.' },
  'gg': { think: 'Top or bottom of the file?', hook: 'gg = go to the top (go go, up). G = the bottom.' },
  'G': { think: 'Bottom of the file?', hook: 'big G = the big end of the file.' },
  // network
  'ipconfig getifaddr en0': { think: 'My address, or where packets go?', hook: 'getifaddr = get interface address: who am I. netstat -rn = the road map: which way out.' },
  'netstat -rn': { think: 'Where do packets go, which is the gateway?', hook: '-r = routes, the road map; the default line is the exit to the internet.' },
  'ifconfig en0': { think: 'Everything about the interface, or only the address?', hook: 'ifconfig = the whole passport of the interface; ipconfig getifaddr = just the name on it.' },
  'arp -a': { think: 'Which devices nearby, or the way out?', hook: 'arp = the neighbours list: who lives in your wifi.' },
  'ping -c 3 1.1.1.1': { think: 'Test the connection without DNS?', hook: 'An address needs no phone book: if this works but the name does not, DNS is the problem.' },
  'traceroute example.org': { think: 'Is the target there, or where on the way does it stop?', hook: 'ping knocks on the door, traceroute walks the street and names every corner.' },
  'dig +short example.org': { think: 'The full report or only the address?', hook: '+short = just the answer, for scripts.' },
  'lsof -iTCP -sTCP:LISTEN -n -P': { think: 'Ports that wait, or connections that talk?', hook: 'LISTEN = the open doors. netstat -an shows the doors and the conversations.' },
  'curl -i https://example.org': { think: 'Headers and body, only headers, or everything?', hook: 'small i = include the headers. big I = only the headers. v = verbose: the whole conversation.' },
  'curl -v https://example.org': { think: 'Do I want to see the whole conversation?', hook: 'v = verbose: > is what you send, < what you get.' },
  'ssh -R 9000:localhost:3000 you@server': { think: 'Should the port open on the server or on my machine?', hook: 'L = local door, R = remote door, D = a whole proxy.' },
  'nc -zv example.org 80': { think: 'Only check, or send data?', hook: '-z = zero data: just knock. -v = tell me the answer.' },
  // C
  'int count = 0;': { think: 'Assign or compare?', hook: 'One = sets a value. Two == ask a question.' },
  '} else if (x == 0) {': { think: 'Am I asking or setting?', hook: '== asks "is it?". = would set x to 0 and the if would never run.' },
  'int *p = &x;': { think: 'The address of x, or what a pointer points to?', hook: '& = "address of" (the house number). * = "go to the house" (the value).' },
  'swap(&x, &y);': { think: 'Does the function need the variables or their addresses?', hook: 'To change x inside a function, give it the house number: &x.' },
  'pp->x = 5;': { think: 'Do I have the struct or a pointer to it?', hook: '-> = the arrow points through a pointer. . = the struct itself.' },
  'p.x = 5;': { think: 'Is p the struct itself?', hook: 'A dot for the struct you hold, an arrow for one you point at.' },
  'int *a = malloc(n * sizeof *a);': { think: 'Do I need it zeroed?', hook: 'malloc = raw memory (garbage inside). calloc = clean memory (all zero).' },
  'printf("%d %f\\n", count, ratio);': { think: 'Which type is each value?', hook: '%d = digits (int), %f = floating point (double), %s = string, %c = char.' },
  'size_t n = strlen(s);': { think: 'Characters of the text, or bytes of memory?', hook: 'strlen counts letters until the \\0. sizeof measures memory.' },
  'break;': { think: 'Leave the loop or skip one round?', hook: 'break = break out. continue = continue with the next round.' },
  'for (int i = 0; i < n; i++) {': { think: 'Stop before n or at n?', hook: 'Arrays start at 0: 0 to n-1 is n items. < n is right, <= n is one too many.' },
};

// the pieces that differ between the right card and yours, with what each means
function gmMissDiff(want, played) {
  if (!want.raw || !played || played.vs || want.vs) return [];
  const pw = (typeof cardParts === 'function' ? cardParts(want) : want.parts || []).map(p => [String(p[0]), p[1]]);
  const wTok = new Set(String(want.keys).split(/\s+/)), pTok = new Set(String(played.keys).split(/\s+/));
  const out = [];
  for (const [piece, mean] of pw) {
    const first = piece.split(' ')[0];
    if (wTok.has(first) && !pTok.has(first)) out.push({ side: 'want', piece, mean });
  }
  // what yours has that the right one has not
  const base = played.base || null, pp = base ? [] : (typeof cardParts === 'function' ? cardParts(played) : played.parts || []);
  for (const t of pTok) if (!wTok.has(t)) {
    const m = pp.find(p => String(p[0]).split(' ')[0] === t);
    const tab = typeof FLAGS === 'object' ? FLAGS[String(played.keys).split(/\s+/)[0]] || {} : {};
    out.push({ side: 'yours', piece: t, mean: m ? m[1] : (typeof PROGMEAN === 'object' && PROGMEAN[t]) || tab[t] || null });
  }
  return out.slice(0, 5);
}
// the versus card both cards belong to, if any
function gmMissVs(want, played) {
  if (typeof GM_VS !== 'object' || !played) return null;
  const k = (x) => String(x.keys);
  for (const v of GM_VS) {
    const items = v[2].map(i => i[0]);
    const hit = x => items.some(i => k(x) === i || k(x).startsWith(i + ' ') || (i.length >= 3 && k(x).includes(i)));
    if (hit(want) && hit(played) && v[1] === want.deck) return { rule: v[3], keep: v[4] };
  }
  return null;
}
function gmMissEl(D) {
  const M = D.missInfo, want = M.want, played = M.played;
  const box = el('div', 'du-info-pause miss');
  const head = el('div', 'in-head');
  head.appendChild(el('div', 'in-praise miss', '✗ not quite' + (M.sure ? ' · you were sure' : '')));
  box.appendChild(head);
  const note = typeof gmNoteEl === 'function' && !want.vs ? gmNoteEl(want) : null;
  if (note) box.appendChild(note);
  // side by side
  const vs = el('div', 'miss-vs');
  const col = (c, cls, label) => {
    const x = el('div', 'miss-col ' + cls);
    x.appendChild(el('small', '', label));
    const shown = c.deck === 'tmux' && !c.raw ? String(c.keys).replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
    x.appendChild(cmdWords(el('code'), shown, c.raw && !c.vs && !c.written ? namesOf(c) : []));
    const does = c.quiz ? (c === want ? c.desc : c.quiz.code) : c.written ? 'what you wrote: not a command that does this' : c.trap && c.why ? c.why : c.desc ? sent(c.desc) : 'one piece of it is wrong';
    x.appendChild(el('span', '', does));
    return x;
  };
  vs.appendChild(col(played, 'yours', 'yours'));
  vs.appendChild(col(want, 'want', 'the right one'));
  box.appendChild(vs);
  const sec = (ico, title, cls) => { const s = el('section', 'in-sec ' + (cls || '')); s.appendChild(el('h4', '', ico + ' ' + title)); box.appendChild(s); return s; };
  // the difference: the versus rule, else piece by piece
  const vsr = !want.quiz && gmMissVs(want, played), diff = want.quiz ? [] : gmMissDiff(want, played);
  if (vsr || diff.length) {
    const s = sec('🔍', 'the difference', 'diff');
    if (vsr) s.appendChild(el('p', 'miss-rule', vsr.rule));
    for (const d of diff) {
      const r = el('div', 'miss-piece ' + d.side);
      r.appendChild(el('span', 'tag', d.side === 'want' ? 'needed' : 'yours had'));
      r.appendChild(el('code', '', d.piece));
      if (d.mean) r.appendChild(el('span', '', d.mean));
      s.appendChild(r);
    }
  }
  const mn = want.quiz ? { hook: want.quiz.hint } : GM_MNEMO[want.keys];
  const idea = !want.quiz && typeof conceptOf === 'function' ? conceptOf(want) : null;
  const think = mn ? mn.think : null;
  if (think) sec('🤔', 'ask yourself next time', 'think').appendChild(el('p', '', think));
  const hook = mn ? mn.hook : vsr ? vsr.keep : idea && idea.rule ? idea.rule : null;
  if (hook) sec('🧠', 'remember it', 'hook').appendChild(el('p', '', hook));
  if (want.w) sec('🛠', want.quiz ? 'why' : 'when you need the right one', 'practice').appendChild(el('p', '', sent(want.w)));
  // cover, copy, compare: look at the right one, then write it with the answer covered. producing it yourself right
  // after the feedback is what fixes the error (errorful learning works when the correction is produced, not only read)
  if (want.raw && !want.vs && !want.stmt && !want.trap && typeof gmWrittenOk === 'function') {
    const fx = el('section', 'in-sec fixit');
    fx.appendChild(el('h4', '', '✍️ write it once, from memory'));
    const row = el('div', 'fixit-row');
    const inp = el('input', 'fixit-in');
    for (const [k, v] of [['spellcheck', 'false'], ['autocomplete', 'off'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) inp.setAttribute(k, v);
    inp.placeholder = 'start typing: the answer above hides · enter with nothing skips';
    const st = el('span', 'fixit-st', '');
    const D = GM && GM.D;
    inp.oninput = () => { box.classList.toggle('covered', inp.value.length > 0); st.textContent = ''; row.classList.remove('bad'); };
    inp.onkeydown = e => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); e.stopPropagation();
      const v = inp.value.trim();
      if (!v) { duelInfoNext(); return; }
      if (gmWrittenOk(want, v)) {
        row.classList.add('good'); box.classList.remove('covered'); inp.disabled = true;
        st.textContent = '✓ fixed · +1 🍀 +2 xp';
        if (D) D.luck = Math.min(20, (D.luck || 0) + 1);
        if (typeof gmXpAdd === 'function') gmXpAdd(2);
        if (typeof gmRunXp === 'function' && GM && GM.run) gmRunXp(gmRunState(), 2);
        if (typeof sfx === 'function') sfx('coin');
        setTimeout(() => { if (GM && GM.D === D && D.waitInfo) duelInfoNext(); }, 650);
      } else {
        row.classList.add('bad'); box.classList.remove('covered');
        st.textContent = 'not yet: compare it with the right one, then try again';
        if (typeof sfx === 'function') sfx('miss');
      }
    };
    row.appendChild(inp);
    row.appendChild(st);
    fx.appendChild(row);
    // it goes right after the side by side, so it is the first thing to do
    vs.after(fx);
    setTimeout(() => { if (inp.isConnected) inp.focus({ preventScroll: true }); }, 60);
  }
  const bar = el('div', 'in-bar');
  const real = want.vs ? null : want;
  if (real) {
    const mk = el('button', 'in-mark' + (gmIsMarked(real) ? ' on' : ''), gmIsMarked(real) ? '📌 on focus list' : '📌 add to focus list');
    mk.onclick = () => { gmToggleMark(real); renderLevels(); };
    bar.appendChild(mk);
    if (typeof gmIsHard === 'function') {
      const hd = el('button', 'in-hard' + (gmIsHard(real) ? ' on' : ''), gmIsHard(real) ? '🔥 hard for me' : '🔥 this is hard for me');
      hd.title = 'key h. comes 3× as often, always with the full explanation and your own note. 3 right in a row beats it';
      hd.onclick = () => { gmToggleHard(real); renderLevels(); };
      bar.appendChild(hd);
      if (gmIsHard(real)) box.appendChild(gmHardEl(real));
    }
  }
  const nx = el('button', 'in-next', 'got it ▶');
  nx.onclick = duelInfoNext;
  bar.appendChild(nx);
  bar.appendChild(el('span', 'in-keys', 'enter: go on · m: mark it · h: hard for me'));
  box.appendChild(bar);
  return box;
}
