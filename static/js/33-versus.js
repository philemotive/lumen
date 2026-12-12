// typeahead: versus cards. the things that get mixed up, as their own cards: git reset vs git restore
// vs git revert, fetch vs pull, cp vs mv, kill vs kill -9, ciw vs cw ... a versus card unlocks when
// you own at least two of its commands. in a fight a monster then asks the theory: "which one only
// downloads?" (you play the command) or "what is the difference?" (you play the right statement).
// they level up like any card and come back when they are due.
'use strict';

// id, subject, [command, what it does], the difference in one line, what to keep in mind
const GM_VS = [
  ['reset-restore-revert', 'git', [['git reset', 'moves the branch to another commit (and maybe your index and files)'], ['git restore', 'restores files in the working tree or the index, no commit changes'], ['git revert', 'adds a new commit that undoes an old one']], 'restore = files, reset = where the branch points, revert = a new undo commit.', 'Already pushed? Use revert: it does not rewrite history.'],
  ['fetch-pull', 'git', [['git fetch', 'only downloads the new commits, your branch and files stay'], ['git pull', 'downloads and merges them into your branch']], 'pull = fetch + merge.', 'Unsure what is coming? fetch first, look with git log main..origin/main, then merge.'],
  ['merge-rebase', 'git', [['git merge', 'joins two branches with a merge commit, history stays as it was'], ['git rebase', 'replays your commits on top of the other branch, history is rewritten']], 'merge keeps history, rebase rewrites it into a straight line.', 'Never rebase commits that others already pulled.'],
  ['switch-checkout', 'git', [['git switch', 'only changes branches'], ['git checkout', 'the old all-in-one: changes branches and also overwrites files']], 'switch and restore split the two jobs of the old checkout.', 'git checkout file.txt silently throws away your changes to it.'],
  ['soft-mixed-hard', 'git', [['git reset --soft', 'moves the branch, the changes stay staged'], ['git reset --mixed', 'moves the branch, the changes stay in your files but unstaged'], ['git reset --hard', 'moves the branch and throws the changes away']], 'soft keeps staged, mixed keeps unstaged, hard keeps nothing.', '--mixed is the default when you write no flag.'],
  ['stash-pop-apply', 'git', [['git stash pop', 'applies the latest stash and removes it from the list'], ['git stash apply', 'applies the stash and keeps it in the list'], ['git stash drop', 'deletes a stash without applying it']], 'pop = apply + drop.', 'apply is safer when you might need the stash again on another branch.'],
  ['diff-staged', 'git', [['git diff', 'shows the changes you have NOT staged yet'], ['git diff --staged', 'shows the changes that ARE staged for the next commit']], 'plain diff = working tree vs index, --staged = index vs the last commit.', 'Empty git diff after git add? The changes moved to --staged.'],
  ['tilde-caret', 'git', [['HEAD~2', 'two commits back along the first parent'], ['HEAD^2', 'the second parent of a merge commit']], '~ counts generations back, ^ picks a parent.', 'HEAD~1 and HEAD^ are the same; HEAD~2 and HEAD^2 are not.'],
  ['branch-d-D', 'git', [['git branch -d', 'deletes a branch only if it is merged'], ['git branch -D', 'deletes a branch even if it is not merged']], 'small d is safe, big D forces.', 'git refuses -d with "not fully merged": that is the warning that work would be lost.'],
  ['cp-mv', 'linux', [['cp', 'copies: the original stays'], ['mv', 'moves or renames: the original is gone']], 'cp leaves two, mv leaves one.', 'Both overwrite the target without asking; -i asks first.'],
  ['rm-rmdir', 'linux', [['rm -r', 'removes a directory and everything in it'], ['rmdir', 'removes only an empty directory']], 'rmdir refuses anything with files in it, rm -r takes all.', 'rmdir is the safe one when you think a directory is empty.'],
  ['kill-9', 'linux', [['kill', 'sends SIGTERM: asks the process to stop, it may clean up'], ['kill -9', 'sends SIGKILL: stops it at once, no cleanup possible']], 'kill asks, kill -9 forces.', 'Always try plain kill first; -9 can leave half written files.'],
  ['ctrl-c-z', 'linux', [['<C-c>', 'interrupts: the program stops'], ['<C-z>', 'suspends: the program is paused, fg brings it back']], 'Ctrl+C ends it, Ctrl+Z pauses it.', 'A paused program still holds its files and ports: jobs shows it.'],
  ['redirect', 'linux', [['>', 'writes the output into a file, overwriting it'], ['>>', 'appends the output to the end of the file']], 'one > replaces, two >> add.', 'A typo of > for >> wipes a log file.'],
  ['and-or-semi', 'linux', [['&&', 'runs the next command only if this one succeeded'], ['||', 'runs the next command only if this one failed'], [';', 'runs the next command either way']], '&& = and then, || = or else, ; = then anyway.', 'make && make install: no install after a failed build.'],
  ['grep-find', 'linux', [['grep', 'searches INSIDE files for text'], ['find', 'searches for FILES by name, type, size or time']], 'grep looks in, find looks for.', 'Combine them: find . -name "*.py" | xargs grep TODO.'],
  ['du-df', 'linux', [['du', 'disk usage of files and directories'], ['df', 'free space of whole filesystems']], 'du = what is using space, df = how much is left.', 'Disk full? df tells you which disk, du -sh * tells you what.'],
  ['ssh-scp', 'linux', [['ssh', 'logs you in to the other machine'], ['scp', 'copies files to or from it']], 'ssh = be there, scp = send things there.', 'ssh -p 2222 but scp -P 2222: the port flag differs.'],
  ['chmod-chown', 'linux', [['chmod', 'changes who may read, write and run a file'], ['chown', 'changes who owns the file']], 'chmod = permissions, chown = owner.', 'chown usually needs sudo; chmod on your own files does not.'],
  ['detach-kill', 'tmux', [['<C-b>d', 'detaches: you leave, the session keeps running'], ['tmux kill-session', 'ends the session and everything running in it']], 'detach leaves it running, kill ends it.', 'Closing the terminal is like detach: tmux sessions survive.'],
  ['split-h-v', 'tmux', [['<C-b>%', 'splits into two panes side by side (split-window -h)'], ['<C-b>"', 'splits into two panes top and bottom (split-window -v)']], '% = left|right, " = top/bottom.', 'tmux -h means the line between them is vertical: think of the result, not the line.'],
  ['session-window-pane', 'tmux', [['session', 'a whole workspace, survives when you leave'], ['window', 'a tab inside a session'], ['pane', 'a split part of a window']], 'session > window > pane.', 'One session per project, one window per job, panes for things you watch together.'],
  ['kill-server-session', 'tmux', [['tmux kill-session', 'ends one session'], ['tmux kill-server', 'ends every session at once']], 'session = one, server = all.', 'kill-server is the reset button: nothing survives.'],
  ['addr-route', 'net', [['ipconfig getifaddr en0', 'shows the address of this Mac'], ['netstat -rn', 'shows where packets go: the routes and the default gateway']], 'the address = who am I, the routes = where do I send it.', 'No internet but an address? Check the default gateway next (route -n get default).'],
  ['ping-trace', 'net', [['ping', 'asks one host: are you there, how fast'], ['traceroute', 'shows every router on the way to the host']], 'ping tests the target, traceroute the way.', 'ping fails? traceroute tells you where it stops.'],
  ['dig-short', 'net', [['dig example.org', 'the full report: question, answer, TTL, which server'], ['dig +short example.org', 'only the answer, for scripts']], 'dig explains, +short just answers.', '@1.1.1.1 asks another server: compare when your DNS seems wrong.'],
  ['curl-i-I-v', 'net', [['curl -i', 'headers and body'], ['curl -I', 'only the headers (a HEAD request)'], ['curl -v', 'the whole conversation, request included']], 'small i includes, big I only heads, v tells everything.', 'Some servers answer a HEAD request differently: -i shows the real GET.'],
  ['ssh-L-R-D', 'net', [['ssh -L', 'a local port that leads to the server side'], ['ssh -R', 'a port on the server that leads back to you'], ['ssh -D', 'a SOCKS proxy: everything goes out through the server']], 'L brings their port to you, R brings your port to them, D is a whole proxy.', 'Tunnels live only while the ssh connection runs.'],
  ['listen-conn', 'net', [['lsof -iTCP -sTCP:LISTEN', 'ports this Mac waits on (listening), with the program'], ['netstat -an -p tcp', 'every TCP connection, the open ones and the listening ones']], 'LISTEN is waiting, ESTABLISHED is talking.', 'lsof -i :8080 tells you who holds one port.'],
  ['tcp-udp', 'net', [['TCP', 'a connection: ordered, checked, lost packets are sent again'], ['UDP', 'single messages: fast, no order, no resend']], 'TCP = a phone call, UDP = postcards.', 'DNS asks over UDP; web pages and ssh use TCP.'],
  ['ciw-cw', 'nvim', [['ciw', 'changes the whole word, from anywhere inside it'], ['cw', 'changes from the cursor to the end of the word']], 'ciw = the word, cw = from here.', 'Use ciw to rename: the cursor can be anywhere in the word.'],
  ['i-a', 'nvim', [['i', 'insert before the cursor'], ['a', 'insert after the cursor (append)']], 'i = in front, a = after.', 'A appends at the end of the line, I inserts at its start.'],
  ['w-e-b', 'nvim', [['w', 'to the start of the next word'], ['e', 'to the end of the word'], ['b', 'back to the start of the word']], 'w forward start, e forward end, b back.', 'dw takes the space after the word, de does not.'],
  ['f-t', 'nvim', [['fx', 'jumps ONTO the next x'], ['tx', 'jumps to just BEFORE the next x']], 'f lands on it, t stops in front.', 'dt) deletes up to the bracket and keeps it; df) takes the bracket too.'],
  ['p-P', 'nvim', [['p', 'puts after the cursor (below for lines)'], ['P', 'puts before the cursor (above for lines)']], 'small p after, big P before.', 'ddp swaps a line with the one below.'],
  ['q-wq', 'nvim', [[':q', 'quits, refuses with unsaved changes'], [':q!', 'quits and throws the changes away'], [':wq', 'saves, then quits']], ':q asks, :q! forces, :wq saves first.', 'ZZ is :wq without the command line; ZQ is :q!.'],
  ['eq-eqeq', 'c', [['=', 'stores the result of getchar() in c for the EOF check'], ['==', 'tests whether strcmp(a, b) returned zero']], 'An assignment produces the value stored. An equality test produces 0 or 1.', 'In (c = getchar()) != EOF the parentheses make the assignment happen before the comparison.'],
  ['amp-star', 'c', [['&x', 'the address of x'], ['*p', 'the value p points to']], '& takes the address, * follows it.', 'In a declaration int *p the * says "pointer"; in an expression *p reads through it.'],
  ['arrow-dot', 'c', [['p->x', 'a field through a pointer to a struct'], ['s.x', 'a field of the struct itself']], '-> for pointers, . for the struct.', 'p->x is the same as (*p).x.'],
  ['malloc-calloc', 'c', [['malloc', 'n bytes, the content is garbage'], ['calloc', 'count times size bytes, all set to zero']], 'calloc = malloc + zeroing.', 'Both can return NULL; both need one free.'],
  ['strlen-sizeof', 'c', [['strlen(s)', 'the characters before the \\0'], ['sizeof s', 'the bytes of the array (or of the pointer!)']], 'strlen counts text, sizeof measures memory.', 'For a char * parameter, sizeof gives the size of the pointer.'],
  ['break-continue', 'c', [['break', 'leaves a switch inside a for loop and resumes after the switch'], ['continue', 'jumps from a switch to the enclosing for loop’s update expression'], ['return', 'exits both the switch and its enclosing loop by leaving the function']], 'A switch can take a break. A continue targets the nearest loop.', 'In a switch nested inside a loop, break still runs the code after the switch.'],
];
const gmVsCard = v => ({ id: 'vs:' + v[0], deck: v[1], items: v[2], rule: v[3], keep: v[4] });
const gmVsAll = () => GM_VS.map(gmVsCard);
// unlocked: two of its commands are in your deck (or one, from chapter 3 on)
function gmVsUnlocked(v) {
  const C = gmState(), mine = new Set(C.intro.map(gmCard).filter(Boolean).map(c => c.keys));
  const hit = v.items.filter(([k]) => [...mine].some(m => m === k || m.startsWith(k + ' ') || m.split(' ')[0] === k || (k.length >= 3 && m.includes(k)))).length;
  return hit >= 2 || (hit >= 1 && (C.top || 1) >= 21);
}
const gmVsOpen = () => gmVsAll().filter(gmVsUnlocked);
// a versus attack: which one does this, or which statement is the difference
function gmVsIntent(D) {
  const C = gmState(), open = gmVsOpen().filter(v => !D.focus || v.deck === D.focus);
  if (!open.length) return null;
  const v = open[gmPickW(open, x => { const s = C.cards[x.id] || [0, 0, 0, 0]; return (s[1] <= C.plays ? 2.2 : 1) * Math.pow(0.6, s[0]) * (s[3] ? 1 : 2) + ((C.marked || {})[x.id] ? 2 : 0); })];
  if (!C.vsSeen) C.vsSeen = {};
  if (!C.vsSeen[v.id]) { C.vsSeen[v.id] = 1; D.banner = '⚖️ new versus card: ' + v.items.map(i => i[0]).join(' vs '); }
  const mk = (keys, desc, extra) => Object.assign({ id: v.id, deck: v.deck, keys, desc, raw: true, unit: 0, vs: v, stmt: false }, extra);
  if (Math.random() < 0.5) {
    // which one: the cards are the commands of the group
    const [k, does] = pick(v.items), right = mk(k, does);
    const opts = [right].concat(v.items.filter(x => x[0] !== k).map(([kk, dd]) => mk(kk, dd, { id: v.id + '#' + kk, trap: true, why: kk + ' ' + dd })));
    return { k: 'vs', c: right, vs: v, text: sent(does) + '. Which one is it?', ask: 'which', opts: shuffle(opts) };
  }
  // the difference: the right statement against statements with the meanings mixed up
  const st = items => items.map(([k, d]) => k + ': ' + d).join('  ·  ');
  const right = mk(st(v.items), v.rule.replace(/\.$/, ''), { stmt: true });
  const wrong = [];
  const rot = v.items.map((x, i) => [x[0], v.items[(i + 1) % v.items.length][1]]);
  wrong.push(mk(st(rot), 'the meanings are swapped', { id: v.id + '#a', stmt: true, trap: true, why: 'the meanings are the wrong way round' }));
  if (v.items.length > 2) { const rot2 = v.items.map((x, i) => [x[0], v.items[(i + 2) % v.items.length][1]]); wrong.push(mk(st(rot2), '', { id: v.id + '#b', stmt: true, trap: true, why: 'the meanings are mixed up' })); }
  else { const same = v.items.map(x => [x[0], v.items[0][1]]); wrong.push(mk(st(same), '', { id: v.id + '#b', stmt: true, trap: true, why: 'they are not the same' })); }
  return { k: 'vs', c: right, vs: v, text: 'What is the difference between ' + v.items.map(i => i[0]).join(' and ') + '?', ask: 'diff', opts: shuffle([right].concat(wrong)) };
}
function gmVsRecord(v, right) {
  const g = GM;
  if (!g || g.res[v.id]) return;
  g.res[v.id] = { right, assisted: false, vs: true };
  gmGrade(v.id, right, false);
  if (!right) { g.vsMissed = g.vsMissed || []; if (!g.vsMissed.includes(v)) g.vsMissed.push(v); }
}
// the versus card itself: all its commands side by side, the rule, the tip
function gmVsInsightEl(v, o) {
  o = o || {};
  const box = el('div', 'in vs-in');
  const head = el('div', 'in-head');
  if (o.praise) head.appendChild(el('div', 'in-praise', '✓ ' + o.praise));
  head.appendChild(el('div', 'vs-title', '⚖️ ' + v.items.map(i => i[0]).join('  vs  ')));
  box.appendChild(head);
  const grid = el('div', 'vs-grid n' + v.items.length);
  for (const [k, d] of v.items) { const c = el('div', 'vs-col'); c.appendChild(cmdWords(el('code'), k)); c.appendChild(el('span', '', d)); grid.appendChild(c); }
  box.appendChild(grid);
  const r = el('section', 'in-sec idea'); r.appendChild(el('h4', '', '💡 the difference in one line')); r.appendChild(el('p', '', v.rule)); box.appendChild(r);
  const k = el('section', 'in-sec keep'); k.appendChild(el('h4', '', '⚠️ keep in mind')); k.appendChild(el('p', 'in-keep', v.keep)); box.appendChild(k);
  return box;
}
// the versus collection: unlocked ones open, the others locked with what unlocks them
function gmVsListEl() {
  const C = gmState(), ov = el('div', 'gm-ov in-list-ov'), card = el('div', 'gm-ov-card in-list');
  const x = el('button', 'cp-x', '×');
  const close = () => { ov.remove(); renderLevels(); };
  x.onclick = close;
  card.appendChild(x);
  const all = gmVsAll(), open = all.filter(gmVsUnlocked);
  card.appendChild(el('h2', '', '⚖️ versus cards · ' + open.length + ' / ' + all.length));
  card.appendChild(el('p', 'muted', 'The things that get mixed up. A versus card unlocks when you own two of its commands; then monsters ask you the difference.'));
  const list = el('div', 'in-list-rows');
  for (const v of all) {
    const on = gmVsUnlocked(v), s = C.cards[v.id] || [0];
    const b = el('button', 'in-list-open vs-row' + (on ? '' : ' locked'));
    b.appendChild(el('span', 'sj sj-' + v.deck, SUBJ_ICO[v.deck]));
    b.appendChild(el('code', '', on ? v.items.map(i => i[0]).join(' vs ') : '? vs ?'));
    b.appendChild(el('span', 'd', on ? 'Lv ' + (s[0] + 1) + ' · ' + v.rule : 'locked: get two of its ' + SUBJ_NAME[v.deck] + ' commands'));
    b.disabled = !on;
    b.onclick = () => { const o2 = el('div', 'gm-ov in-one-ov'), c2 = el('div', 'gm-ov-card in-one'); const x2 = el('button', 'cp-x', '×'); x2.onclick = () => o2.remove(); c2.appendChild(x2); c2.appendChild(gmVsInsightEl(v)); o2.appendChild(c2); o2.onclick = e => { if (e.target === o2) o2.remove(); }; document.body.appendChild(o2); };
    list.appendChild(b);
  }
  card.appendChild(list);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) close(); };
  return ov;
}
