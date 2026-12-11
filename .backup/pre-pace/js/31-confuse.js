// typeahead: the fakes people really fall for. not typos: the flag that means something else, the flag
// you forgot, the subcommand or program that sounds right, the nvim operator or motion next to the
// right one. each fake says why it is wrong, so a miss teaches the difference.
'use strict';

// words that get mixed up, with what each one does. a fake swaps one for another of its group
const GM_CONFUSE = [
  // git
  { g: ['reset', 'restore', 'revert', 'checkout'], m: { reset: 'moves the branch (and maybe your files) to another commit', restore: 'restores files in the working tree or the index', revert: 'adds a new commit that undoes one', checkout: 'the old all-in-one command: switch branches or restore files' }, in: /^git (reset|restore|revert|checkout) / },
  { g: ['switch', 'checkout', 'branch'], m: { switch: 'changes to a branch', checkout: 'the old command, also overwrites files', branch: 'only lists or creates branches, it does not switch' }, in: /^git / },
  { g: ['fetch', 'pull'], m: { fetch: 'only downloads, your files stay', pull: 'downloads and merges into your branch' }, in: /^git / },
  { g: ['merge', 'rebase'], m: { merge: 'joins with a merge commit, history stays', rebase: 'replays your commits on top, history is rewritten' }, in: /^git / },
  { g: ['pop', 'apply', 'drop'], m: { pop: 'applies the stash and removes it', apply: 'applies the stash and keeps it', drop: 'deletes the stash without applying it' }, in: /^git stash/ },
  { g: ['push', 'pull'], m: { push: 'uploads your commits', pull: 'downloads and merges commits' }, in: /^git / },
  { g: ['log', 'show', 'reflog'], m: { log: 'lists the commits of the branch', show: 'shows one commit with its diff', reflog: 'lists where HEAD has been' }, in: /^git / },
  { g: ['diff', 'status'], m: { diff: 'shows the changed lines', status: 'shows which files changed' }, in: /^git / },
  { g: ['--soft', '--mixed', '--hard'], m: { '--soft': 'keeps the changes staged', '--mixed': 'keeps the changes, unstaged', '--hard': 'throws the changes away' }, in: /^git reset/ },
  { g: ['-d', '-D'], m: { '-d': 'deletes only a merged branch', '-D': 'deletes even an unmerged branch' }, in: /^git branch/ },
  { g: ['--force-with-lease', '--force'], m: { '--force-with-lease': 'force, but only if nobody pushed in between', '--force': 'overwrites the remote, even the work of others' }, in: /^git push/ },
  { g: ['HEAD~1', 'HEAD^2'], m: { 'HEAD~1': 'one commit back', 'HEAD^2': 'the second parent of a merge' }, in: /HEAD~1\b/ },
  { g: ['HEAD~3', 'HEAD^3'], m: { 'HEAD~3': 'three commits back', 'HEAD^3': 'the third parent of a merge' }, in: /HEAD~3/ },
  { g: ['--staged', '--stat'], m: { '--staged': 'the staged changes', '--stat': 'only a summary per file' }, in: /^git diff/ },
  { g: ['-am', '-m'], m: { '-am': 'stages tracked changes, then commits', '-m': 'commits only what is already staged' }, in: /^git commit/ },
  // tmux
  { g: ['kill-session', 'kill-server', 'kill-window', 'kill-pane'], m: { 'kill-session': 'ends one session', 'kill-server': 'ends every session', 'kill-window': 'closes one window', 'kill-pane': 'closes one pane' }, in: /kill-/ },
  { g: ['attach', 'new'], m: { attach: 'goes back into an existing session', new: 'creates a new session' }, in: /^tmux (attach|new)/ },
  { g: ['select-pane', 'select-window'], m: { 'select-pane': 'picks a pane', 'select-window': 'picks a window' }, in: /select-/ },
  { g: ['split-window', 'new-window'], m: { 'split-window': 'splits the pane in this window', 'new-window': 'opens a whole new window' }, in: /-window/ },
  { g: ['-h', '-v'], m: { '-h': 'side by side (left and right)', '-v': 'stacked (top and bottom)' }, in: /^tmux split-window/ },
  { g: ['set', 'setw'], m: { set: 'a session or server option', setw: 'a window option' }, in: /^(tmux )?setw? / },
  { g: ['-s', '-t'], m: { '-s': 'names a new session', '-t': 'targets an existing one' }, in: /^tmux (new|attach|kill-session)/ },
  { g: ['source-file', 'show-buffer'], m: { 'source-file': 'reads a config file', 'show-buffer': 'prints the paste buffer' }, in: /^tmux source-file/ },
  // the shell
  { g: ['cp', 'mv'], m: { cp: 'copies: the original stays', mv: 'moves or renames: the original is gone' }, in: /^(cp|mv) / },
  { g: ['rm', 'rmdir'], m: { rm: 'removes files (with -r directories)', rmdir: 'removes only empty directories' }, in: /^rm / },
  { g: ['cat', 'less'], m: { cat: 'prints the whole file at once', less: 'pages through it, q quits' }, in: /^(cat|less) / },
  { g: ['pwd', 'cd', 'ls'], m: { pwd: 'prints where you are', cd: 'changes where you are', ls: 'lists what is here' }, in: /^(pwd|cd|ls)$/ },
  { g: ['mkdir', 'touch'], m: { mkdir: 'creates a directory', touch: 'creates an empty file' }, in: /^(mkdir|touch) / },
  { g: ['head', 'tail'], m: { head: 'the first lines', tail: 'the last lines' }, in: /^(head|tail) / },
  { g: ['chmod', 'chown'], m: { chmod: 'changes the permissions', chown: 'changes the owner' }, in: /^(sudo )?(chmod|chown) / },
  { g: ['kill', 'pkill'], m: { kill: 'takes a process id', pkill: 'takes a process name' }, in: /^(kill|pkill) / },
  { g: ['du', 'df'], m: { du: 'disk usage of files and directories', df: 'free space of whole filesystems' }, in: /^(du|df) / },
  { g: ['grep', 'find'], m: { grep: 'searches inside files', find: 'searches for files by name, type, size' }, in: /^(grep|find) / },
  { g: ['ssh', 'scp'], m: { ssh: 'logs in to the machine', scp: 'copies files to or from it' }, in: /^(ssh|scp) / },
  { g: ['-p', '-P'], m: { '-p': 'the port for ssh', '-P': 'the port for scp' }, in: /^(ssh|scp) .*-[pP] / },
  { g: ['-O', '-o'], m: { '-O': 'saves under the remote name', '-o': 'saves under a name you give' }, in: /^curl / },
  { g: ['-I', '-i'], m: { '-I': 'only the headers', '-i': 'the headers and the body' }, in: /^curl / },
  { g: ['-czf', '-xzf', '-tzf'], m: { '-czf': 'creates an archive', '-xzf': 'extracts an archive', '-tzf': 'lists an archive' }, in: /^tar / },
  { g: ['644', '755', '600', '777'], m: { 644: 'owner rw, others read', 755: 'owner rwx, others read and execute', 600: 'only the owner reads and writes', 777: 'everyone can do everything (never do that)' }, in: /^chmod / },
  { g: ['-9', '-15', '-1'], m: { '-9': 'SIGKILL: force, no cleanup', '-15': 'SIGTERM: ask nicely', '-1': 'SIGHUP: reload or hang up' }, in: /^kill / },
  { g: ['>', '>>'], m: { '>': 'overwrites the file', '>>': 'appends to the file' }, in: / >>? / },
  { g: ['&&', '||', ';'], m: { '&&': 'runs the next part only if this one worked', '||': 'runs the next part only if this one failed', ';': 'runs the next part either way' }, in: / (&&|\|\|) / },
  { g: ['-f', '-n'], m: { '-f': 'follows new lines', '-n': 'a number of lines' }, in: /^tail / },
  { g: ['-i', '-v', '-c', '-l'], m: { '-i': 'ignores case', '-v': 'inverts: lines that do NOT match', '-c': 'counts the lines', '-l': 'lists only file names' }, in: /^grep -[ivcl] / },
  { g: ['-mtime', '-size', '-name'], m: { '-mtime': 'by modification time', '-size': 'by size', '-name': 'by name' }, in: /^find .* -(mtime|size|name) / },
  { g: ['-r', '-f'], m: { '-r': 'recursive: directories too', '-f': 'force: no questions' }, in: /^rm -[rf] / },
  { g: ['-p', '-v'], m: { '-p': 'parents: create the missing ones', '-v': 'verbose: only prints what it does' }, in: /^mkdir -p/ },
  { g: ['-s', '-f'], m: { '-s': 'a symbolic link', '-f': 'force: replaces, but makes a hard link' }, in: /^ln -s/ },
  // C
  { g: ['printf', 'puts', 'fprintf'], m: { printf: 'prints with a format', puts: 'prints a string and a newline, no format', fprintf: 'prints to a stream you name first' }, in: /^(printf|puts)\(/, c: true },
  { g: ['malloc', 'calloc', 'realloc'], m: { malloc: 'n bytes, not zeroed', calloc: 'count and size, zeroed', realloc: 'resizes an existing block' }, in: /alloc\(/, c: true },
  { g: ['%d', '%s', '%zu', '%f', '%c'], m: { '%d': 'an int', '%s': 'a string', '%zu': 'a size_t', '%f': 'a double', '%c': 'a char' }, in: /%(d|s|zu|f|c)/, c: true },
  { g: ['strcmp', 'strcpy'], m: { strcmp: 'compares two strings', strcpy: 'copies a string (unsafe)' }, in: /strcmp|strcpy/, c: true },
  { g: ['strlen', 'sizeof'], m: { strlen: 'the characters before the \\0', sizeof: 'the bytes of the type or array' }, in: /strlen|sizeof/, c: true },
  { g: ['==', '='], m: { '==': 'compares', '=': 'assigns' }, in: /==/, c: true },
  { g: ['&', '*'], m: { '&': 'takes the address', '*': 'goes through the pointer' }, in: /[&*][a-z]/, c: true },
  { g: ['->', '.'], m: { '->': 'a field through a pointer', '.': 'a field of the struct itself' }, in: /->|\.\w+ =/, c: true },
  { g: ['break', 'continue', 'return'], m: { break: 'leaves the loop or switch', continue: 'skips to the next round', return: 'leaves the whole function' }, in: /^(break|continue|return);/, c: true },
  { g: ['<stdio.h>', '<stdlib.h>', '<string.h>'], m: { '<stdio.h>': 'printf, fopen, input / output', '<stdlib.h>': 'malloc, free, exit', '<string.h>': 'strlen, strcmp, memcpy' }, in: /^#include </, c: true },
  { g: ['&&', '||'], m: { '&&': 'both must be true', '||': 'one is enough' }, in: /if \(.*(&&|\|\|)/, c: true },
  { g: ['<', '<='], m: { '<': 'stops before n', '<=': 'runs once more, one past the end' }, in: /for \(.*<=? n/, c: true },
  { g: ['i++', 'i--'], m: { 'i++': 'counts up', 'i--': 'counts down' }, in: /i(\+\+|--)\)/, c: true },
];
// nvim: the keys next to the right one
const GM_VIM_SWAP = { d: ['c', 'y'], c: ['d', 'y'], y: ['d', 'c'], i: ['a'], a: ['i'], w: ['e', 'b', 'W'], e: ['w', 'b'], b: ['w', 'e'], W: ['w'], f: ['t', 'F'], t: ['f', 'T'], F: ['f', 'T'], T: ['t', 'F'], j: ['k'], k: ['j'], p: ['P'], P: ['p'], o: ['O'], O: ['o'], 0: ['^', '$'], '^': ['0', '$'], $: ['0', '^'], n: ['N'], N: ['n'], u: ['U'], G: ['gg'], '{': ['}'], '}': ['{'], '(': ['['], '[': ['('], '"': ["'"], "'": ['"'], '>': ['<'], '<': ['>'], x: ['X'], X: ['x'], H: ['L', 'M'], L: ['H', 'M'], M: ['H', 'L'] };
const GM_VIM_MEAN = { d: 'delete', c: 'change (delete, then insert)', y: 'yank (copy)', i: 'inside', a: 'around: with the space or the brackets', w: 'to the start of the next word', e: 'to the end of the word', b: 'back to the start of the word', W: 'a WORD: up to whitespace', f: 'onto the character', t: 'up to just before the character', F: 'back onto the character', T: 'back up to just after the character', j: 'down', k: 'up', p: 'after the cursor', P: 'before the cursor', o: 'a new line below', O: 'a new line above', 0: 'the first column', '^': 'the first non-blank character', $: 'the end of the line', n: 'the next match', N: 'the previous match', u: 'undo', U: 'undo the whole line', G: 'the last line', gg: 'the first line', '{': 'the paragraph above', '}': 'the paragraph below', '(': 'parentheses', '[': 'square brackets', '"': 'double quotes', "'": 'single quotes', '>': 'indent', '<': 'unindent', x: 'the character under the cursor', X: 'the character before the cursor', H: 'the top of the screen', L: 'the bottom of the screen', M: 'the middle of the screen' };
const GM_VIM_EX = [[':wq', ':qw', 'there is no :qw: write first, then quit'], [':q!', ':!q', ':! runs a shell command: here the program q'], [':%s', ':s', 'without % only the current line'], ['/g<CR>', '/<CR>', 'without g only the first match of each line'], [':w<CR>', ':q<CR>', ':q quits, it does not save'], [':q<CR>', ':w<CR>', ':w saves, it does not quit'], [':bn', ':bp', ':bp goes to the previous buffer'], [':vs', ':sp', ':sp splits horizontally (one above the other)'], [':sp', ':vs', ':vs splits vertically (side by side)'], [':g/', ':v/', ':v works on the lines that do NOT match'], [':v/', ':g/', ':g works on the lines that DO match']];

// flags that do the same as another one: never a fake for each other
const GM_FLAG_SAME = { cp: [['-r', '-R', '-a']], rm: [['-r', '-R']], grep: [['-r', '-R']], chmod: [['-R']], chown: [['-R']], scp: [['-r']], ls: [['-la', '-al']], df: [['-h', '-H']], free: [['-h', '-H']], du: [['-sh', '-hs']], kill: [['-9', '-KILL']], 'git diff': [['--staged', '--cached']] };
const gmSameFlag = (prog, a, b) => (GM_FLAG_SAME[prog] || []).some(g => g.includes(a) && g.includes(b));
// C groups are only for lines of C, shell groups only for commands
const gmIsCCode = c => c.deck === 'c' && !/^(gcc|\.\/|gdb|make)/.test(c.keys);
const GM_C_GROUPS = new Set(['printf', 'malloc', '%d', 'strcmp', 'strlen', '==', '&', '->', 'break', '<stdio.h>', '<', 'i++']);
// nvim: what can stand where. an operator (d c y), a motion after it, or a text object (i / a + object)
const GM_VIM_OP = { d: ['c', 'y'], c: ['d', 'y'], y: ['d', 'c'] };
const GM_VIM_MOTION = { w: ['e', 'b'], e: ['w', 'b'], b: ['w', 'e'], W: ['w'], j: ['k'], k: ['j'], $: ['0', '^'], 0: ['$', '^'], '^': ['0', '$'], G: ['gg'], gg: ['G'], '}': ['{'], '{': ['}'] };
const GM_VIM_FT = { f: ['t', 'F'], t: ['f', 'T'], F: ['f', 'T'], T: ['t', 'F'] };
const GM_VIM_OBJ = { w: ['W', 's', 'p'], W: ['w'], s: ['w', 'p'], p: ['s', 'w'], '(': ['[', '{'], ')': ['[', '{'], b: ['[', '{'], '[': ['(', '{'], ']': ['(', '{'], '{': ['(', '['], '}': ['(', '['], B: ['(', '['], '"': ["'", '`'], "'": ['"', '`'], t: ['(', '"'] };
const GM_VIM_SINGLE = { p: ['P'], P: ['p'], o: ['O'], O: ['o'], n: ['N'], N: ['n'], x: ['X'], X: ['x'], H: ['L', 'M'], L: ['H', 'M'], M: ['H', 'L'], j: ['k'], k: ['j'], w: ['e', 'b'], e: ['w', 'b'], b: ['w', 'e'], u: ['U'], '*': ['#'], '#': ['*'], ';': [','], ',': [';'], '{': ['}'], '}': ['{'] };
const GM_VIM_OBJMEAN = { w: 'a word', W: 'a WORD (up to the spaces)', s: 'a sentence', p: 'a paragraph', '(': 'parentheses', ')': 'parentheses', b: 'parentheses', '[': 'square brackets', ']': 'square brackets', '{': 'curly braces', '}': 'curly braces', B: 'curly braces', '"': 'double quotes', "'": 'single quotes', '`': 'backticks', t: 'an HTML tag' };
function gmVimConfusions(c, add) {
  const k = String(c.keys);
  for (const [a, b, why] of GM_VIM_EX) if (k.includes(a)) add(k.replace(a, b), why);
  if (/^[:/?]/.test(k)) return;
  const t = vimTokens(k), M = x => GM_VIM_MEAN[x] || x, say = (y, x) => y + ' = ' + M(y) + '; you need ' + x + ' = ' + M(x);
  const op = t[0], put = (i, y) => t.map((z, j) => j === i ? y : z).join('');
  if (t.length === 1) { for (const y of GM_VIM_SINGLE[t[0]] || []) add(y, say(y, t[0])); return; }
  if (!GM_VIM_OP[op] || t[1] === op) return;   // dd, yy, cc, g.., z.., registers, marks: no made-up variants
  // operator + text object: d i w, c a (
  if ((t[1] === 'i' || t[1] === 'a') && t.length === 3) {
    for (const y of GM_VIM_OP[op]) add(put(0, y), say(y, op));
    add(put(1, t[1] === 'i' ? 'a' : 'i'), say(t[1] === 'i' ? 'a' : 'i', t[1]));
    for (const y of GM_VIM_OBJ[t[2]] || []) add(put(2, y), t[1] + y + ' works on ' + (GM_VIM_OBJMEAN[y] || 'another object') + ', not on ' + (GM_VIM_OBJMEAN[t[2]] || t[2]));
    return;
  }
  // operator + f / t + a character: d t )
  if (GM_VIM_FT[t[1]] && t.length === 3) {
    for (const y of GM_VIM_OP[op]) add(put(0, y), say(y, op));
    for (const y of GM_VIM_FT[t[1]]) add(put(1, y), say(y, t[1]));
    return;
  }
  // operator + motion: d w, d G, d j
  const rest = t.slice(1).join('');
  if (GM_VIM_MOTION[rest]) {
    for (const y of GM_VIM_OP[op]) add(y + rest, say(y, op));
    for (const y of GM_VIM_MOTION[rest]) add(op + y, say(y, rest));
  }
}
// the confusion fakes of a card: [{ keys, why, kind: 'confuse' }]
function gmConfusions(c) {
  const out = [], k = String(c.keys);
  const add = (keys, why) => { if (keys && keys !== k && !(c.altKeys || []).includes(keys) && !out.some(o => o.keys === keys)) out.push({ keys, why, kind: 'confuse' }); };
  if (!c.raw) { gmVimConfusions(c, add); return out; }
  const isC = gmIsCCode(c);
  // a word of a confusion group swapped for another of its group
  for (const grp of GM_CONFUSE) {
    if (!grp.in.test(k) || isC !== !!grp.c) continue;
    for (const a of grp.g) {
      const re = new RegExp('(^|[\\s(])' + escRe(a) + '(?=$|[\\s(;,)]|\\b)'), m = re.exec(k);
      if (!m) continue;
      const after = k[m.index + m[1].length + a.length];
      if (after && /[\w-]/.test(after) && /[\w]$/.test(a)) continue;
      for (const b of grp.g) if (b !== a) add(k.slice(0, m.index + m[1].length) + b + k.slice(m.index + m[1].length + a.length), b + ' ' + grp.m[b] + '; ' + a + ' ' + grp.m[a]);
      break;
    }
  }
  if (isC || typeof FLAGS !== 'object') return out;
  // flags: each part of a pipe with the flags of its own program; swapped for another flag or left out
  const words = k.match(/"[^"]*"|'[^']*'|\S+/g) || [];
  let start = 0;
  for (let i = 0; i <= words.length; i++) {
    if (i < words.length && !/^(\||&&|\|\||;)$/.test(words[i])) continue;
    const seg = [start, i];
    start = i + 1;
    let p = seg[0];
    if (words[p] === 'sudo') p++;
    const prog = words[p] === 'git' ? 'git ' + words[p + 1] : words[p];
    const tab = FLAGS[prog] || FLAGS[words[p]];
    if (!tab) continue;
    const single = words[p] === 'tmux' ? ['-s', '-t', '-d', '-n'].filter(f => tab[f]) : Object.keys(tab).filter(f => /^(-\w|--[\w-]+)$/.test(f));
    for (let j = p + 1; j < seg[1]; j++) {
      const w = words[j], set = x => words.map((y, q) => q === j ? x : y).filter(y => y !== '').join(' ');
      if (/^-[a-zA-Z]{2,3}$/.test(w) && [...w.slice(1)].every(ch => tab['-' + ch])) {
        for (const ch of w.slice(1)) {
          if (prog === 'tar' && ch === 'z' && /[xt]/.test(w)) continue;   // tar finds out about gzip by itself when it reads
          add(set(w.replace(ch, '')), 'without ' + ch + ': ' + tab['-' + ch].split(':')[0] + ' is missing');
        }
        continue;
      }
      if (!tab[w] || !/^(-\w|--[\w-]+)$/.test(w)) continue;
      for (const f of shuffle(single.filter(f => f !== w && !words.includes(f) && !gmSameFlag(prog, f, w))).slice(0, 2)) add(set(f), f + ' means ' + tab[f].split(':')[0] + ', not ' + tab[w].split(':')[0]);
      add(set(''), 'without ' + w + ': ' + tab[w].split(':')[0] + ' is missing');
    }
  }
  return out;
}
// cards that do the same thing: never in one hand, and if they meet anyway, both count as right
const GM_SAME = [[':bn<CR>', ']b'], [':bp<CR>', '[b'], ['<C-b>%', 'tmux split-window -h'], ['<C-b>"', 'tmux split-window -v'], ['ZZ', ':wq<CR>', ':x<CR>'], ['ZQ', ':q!<CR>'], ['cd ~', 'cd'], ['git switch -', 'git checkout -'], ['D', 'd$'], ['C', 'c$'], ['x', 'dl'],
  ['cw', 'ce'], ['cc', 'S'], ['X', 'dh'], ['s', 'cl'], ['exit', 'logout'], ['42G', ':42<CR>', ':42'], ['gg', '1G', ':1<CR>', ':1'], ['G', ':$<CR>', ':$']];
// keys that give the same before / after in a small example, though they are not the same command:
// never together in a hand when the question is an example
const GM_EX_TWIN = [['w', 'W'], ['b', 'B'], ['e', 'E'], ['$', 'g_'], ['@:', '&'], ['0', '^']];
const gmExTwin = (a, b) => GM_EX_TWIN.some(p => (p[0] === a && p[1] === b) || (p[1] === a && p[0] === b));
// programs whose single letter flags can be combined in any order (tar: f stays last, it takes the name)
const GM_FLAGSORT = new Set(['ls', 'rm', 'cp', 'mv', 'grep', 'du', 'df', 'mkdir', 'ln', 'wc', 'ps', 'ss', 'netstat', 'uniq', 'cat', 'chmod', 'chown', 'rsync', 'tar', 'zip', 'unzip', 'free', 'uname', 'tail', 'head', 'sort', 'less', 'diff', 'scp']);
// the canonical form of a command: two answers with the same form do the same thing. used for written
// answers (every equivalent counts as right), for the hand (no card or trap that is secretly right too)
// and for the twists (a "mistake" that is no mistake is never made)
// other spellings of the same option or subcommand
const GM_SYN = {
  rm: { '--recursive': '-r', '-R': '-r', '--force': '-f' }, cp: { '-R': '-r', '--recursive': '-r' }, mkdir: { '--parents': '-p' },
  tail: { '--follow': '-f', '--lines': '-n' }, head: { '--lines': '-n' }, ls: { '--all': '-a' }, wc: { '--lines': '-l' },
  grep: { '--ignore-case': '-i', '--invert-match': '-v', '--count': '-c', '--line-number': '-n', '--files-with-matches': '-l', '--recursive': '-r' },
  curl: { '--head': '-I', '--include': '-i', '--verbose': '-v', '--location': '-L', '--silent': '-s', '--output': '-o' },
  df: { '--human-readable': '-h' }, du: { '--human-readable': '-h' }, free: { '--human': '-h' }, uniq: { '--count': '-c' }, sort: { '--reverse': '-r', '--numeric-sort': '-n' },
  'git diff': { '--cached': '--staged' }, 'git switch': { '--create': '-c' }, 'git commit': { '--message': '-m', '--all': '-a' },
  'git branch': { '--delete': '-d', '--move': '-m' }, 'git push': { '--set-upstream': '-u' }, 'git rebase': { '--interactive': '-i' }, 'git add': { '--patch': '-p' },
};
// tmux: the long names and the short aliases of a command are the same command
const GM_TMUX_ALIAS = { 'new-session': 'new', 'attach-session': 'attach', a: 'attach', at: 'attach', 'kill-session': 'kill-session', 'new-window': 'new-window', neww: 'new-window', 'split-window': 'split-window', splitw: 'split-window', 'select-pane': 'select-pane', selectp: 'select-pane', 'select-window': 'select-window', selectw: 'select-window', 'rename-window': 'rename-window', renamew: 'rename-window', 'resize-pane': 'resize-pane', resizep: 'resize-pane', 'source-file': 'source-file', source: 'source-file', 'set-option': 'set', 'set-window-option': 'set', setw: 'set', 'list-sessions': 'ls', 'send-keys': 'send-keys', send: 'send-keys', 'display-message': 'display', 'capture-pane': 'capture-pane', capturep: 'capture-pane' };
function gmCanon(keys, deck) {
  let k = String(keys == null ? '' : keys).trim().replace(/\s+/g, ' ').replace(/"/g, "'");
  // a value glued to a short flag is the same as with a space: -n20, -c4, -t1, -m'msg'
  k = k.replace(/(^| )-([a-zA-Z])(\d+|'[^']*')(?= |$)/g, '$1-$2 $3');
  // head -20 / tail -50: the old spelling of -n 20
  k = k.replace(/^(head|tail) -(\d+)(?= |$)/, '$1 -n $2');
  // tmux: aliases, and set / setw (tmux works out the kind of option by itself)
  { const t = k.split(' '), i = t[0] === 'tmux' ? 1 : /^(set|setw|set-option|set-window-option|bind|source-file)$/.test(t[0]) ? 0 : -1; if (i >= 0 && GM_TMUX_ALIAS[t[i]]) { t[i] = GM_TMUX_ALIAS[t[i]]; if (t[i] === 'set') { const wi = t.indexOf('-w'); if (wi > i) t.splice(wi, 1); } k = t.join(' '); } }
  // kill: no signal is SIGTERM (15); -9 is SIGKILL. -15, -TERM, -s TERM, -SIGTERM are all the same
  k = k.replace(/^kill (?:-15|-TERM|-SIGTERM|-s TERM|-s SIGTERM) /, 'kill ').replace(/^kill (?:-KILL|-SIGKILL|-s KILL|-s SIGKILL|-s 9) /, 'kill -9 ');
  // more spellings of the same thing
  k = k.replace(/^git stash push$/, 'git stash').replace(/^git show HEAD$/, 'git show').replace(/^git config -l$/, 'git config --list').replace(/^ip (addr|address)( show)?$/, 'ip a').replace(/ --format='/, " --pretty=format:'");
  if (/^dig /.test(k)) k = 'dig ' + k.split(' ').slice(1).sort().join(' ');
  if (/^git clean -[a-z]+/.test(k)) k = k.replace(/^git clean -([a-z]+)/, (_, f) => 'git clean -' + [...f].sort().join(''));
  // long and short spellings of an option
  { const t = k.split(' '), key = t[0] === 'git' ? 'git ' + (t[1] || '') : t[0], syn = GM_SYN[key]; if (syn) k = t.map((x, i) => (i > 0 && syn[x]) || x).join(' '); }
  if (deck === 'linux' && k === '<C-d>') k = 'exit';
  const g = GM_SAME.find(x => x.includes(k));
  if (g) return g[0];
  let m;
  if ((m = /^git checkout -b (\S+)( \S+)?$/.exec(k))) k = 'git switch -c ' + m[1] + (m[2] || '');
  else if ((m = /^git checkout -- (.+)$/.exec(k))) k = 'git restore ' + m[1];
  else if ((m = /^git reset (?:HEAD )?(?:-- )?(\S*[./]\S*)$/.exec(k)) && !/^HEAD|~|\^/.test(m[1])) k = 'git restore --staged ' + m[1];
  else if ((m = /^git checkout (\S+\.\w+)$/.exec(k))) k = 'git restore ' + m[1];
  else if ((m = /^git checkout ([A-Za-z][\w\/-]*)$/.exec(k))) k = 'git switch ' + m[1];
  const w = k.split(' ');
  if (GM_FLAGSORT.has(w[0])) {
    const fl = [], rest = [];
    for (let i = 1; i < w.length; i++) { if (/^-[a-zA-Z]+$/.test(w[i])) fl.push(...w[i].slice(1)); else rest.push(w[i]); }
    // tar: f takes the next word as the file name, so -fcz is not -czf. only then is the order free
    if (w[0] === 'tar' && w.some(x => /^-[a-zA-Z]*f[a-zA-Z]+$/.test(x))) return k;
    if (fl.length) {
      let letters = [...new Set(fl)];
      const last = w[0] === 'tar' && letters.includes('f') ? 'f' : '';
      letters = letters.filter(x => x !== last).sort().concat(last ? [last] : []);
      k = [w[0], '-' + letters.join('')].concat(rest).join(' ');
    }
  }
  return k;
}
const gmSameAnswer = (a, b, deck) => gmCanon(a, deck) === gmCanon(b, deck);
// output with the names of the command masked: two cards with the same masked output are one question
function gmOutMask(c) {
  const o = typeof outOf === 'function' ? outOf(c) : null;
  if (!o) return null;
  let m = String(o).trim();
  for (const a of String(c.keys).split(/\s+/).slice(1).filter(x => /^[\w.\/~@-]{2,}$/.test(x) && !/^-/.test(x))) m = m.split(a).join('<X>');
  return m;
}
const gmSameKeys = k => (GM_SAME.find(g => g.includes(k)) || [k]);
const gmSameCard = (a, b) => !!a && !!b && !a.trap && !b.trap && a.deck === b.deck && a !== b && gmSameKeys(b.keys).includes(a.keys);
