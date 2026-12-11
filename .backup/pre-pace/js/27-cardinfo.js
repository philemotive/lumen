// typeahead: the page of a card. what it does, and above all how to try it yourself in a real terminal:
// the setup it needs (a running job for fg, a branch for git merge, a program around a line of C),
// the command, what you should see, and how to check it worked. a few commands have hand-written
// recipes (jobs, processes, servers, conflicts, remotes); every other one gets a recipe built from
// the card: files it names are created first, a git card gets a little repository with what it needs,
// a line of C gets a whole program. then the real situation it is used in, its look-alike, its unit.
'use strict';

const TRY_PLAY = 'mkdir -p ~/play && cd ~/play';
const TRY_FILES = {
  'notes.txt': "printf 'buy milk\\ncall ada\\nfix the bug\\n' > notes.txt", 'names.txt': "printf 'bob\\nada\\neve\\nbob\\nzoe\\nada\\nbob\\n' > names.txt",
  'app.log': "printf 'INFO start\\nERROR disk full\\nWARN slow\\nERROR timeout\\nINFO stop\\n' > app.log", 'access.log': "printf '10.0.0.2 GET /\\n10.0.0.5 GET /login\\n10.0.0.2 POST /login\\n' > access.log",
  'data.csv': "printf 'id,name,amount\\n1,ada,30\\n2,bob,12\\n3,eve,8\\n' > data.csv", 'config.yml': "printf 'port: 8080\\ndebug: true\\n' > config.yml",
  'big.log': 'seq 1 100000 > big.log', 'old.txt': 'echo old > old.txt', 'deploy.sh': "printf '#!/bin/sh\\necho deployed\\n' > deploy.sh", 'id_rsa': 'echo secret > id_rsa',
  'main.c': "printf '#include <stdio.h>\\nint main(void) { puts(\"hi\"); return 0; }\\n' > main.c", 'main.py': "echo 'print(\"hi\")' > main.py",
};
// hand-written recipes: [pattern, steps, note]. a step: [what to type (or a key), what you see / why]
const TRY_RECIPES = [
  [/^(fg|<C-z>)$/, [['sleep 300', 'it runs in the foreground: the terminal waits for it'], ['Ctrl+Z', 'pauses it: [1]+  Stopped  sleep 300'], ['jobs', '[1]+  Stopped  sleep 300'], ['fg', 'sleep runs again in the foreground; Ctrl+C ends it']],
    '"fg: no current job" means this shell has no paused or background job yet. fg only knows the jobs of the terminal you are in: start one first (Ctrl+Z on a running command, or a command with & at the end).'],
  [/^jobs$/, [['sleep 300 &', 'starts in the background: [1] 12345'], ['sleep 600 &', 'a second job: [2] 12346'], ['jobs', '[1]-  Running  sleep 300 &\n[2]+  Running  sleep 600 &'], ['fg %1', 'brings job 1 to the front; Ctrl+C ends it'], ['kill %2', 'ends job 2']],
    'Jobs belong to one terminal: another terminal will not see them.'],
  [/^nohup /, [["printf '#!/bin/sh\\nwhile true; do date; sleep 5; done\\n' > server", 'a tiny "server" that prints the time'], ['chmod +x server', ''], ['nohup ./server &', '[1] 4242 and "appending output to nohup.out"'], ['tail -f nohup.out', 'the time every 5 seconds (Ctrl+C stops watching, not the server)'], ['kill %1', 'stops the server']],
    'nohup keeps a program running after you close the terminal; & puts it in the background.'],
  [/^kill (-9 )?\d+$/, [['sleep 300 &', '[1] 4242 (your number is different)'], ['ps aux | grep sleep', 'the second column is the PID'], ['kill PID', 'put the PID from ps here; politely asks it to stop'], ['jobs', '[1]+  Terminated  sleep 300']],
    'kill -9 forces it (the program cannot clean up). Try the plain kill first.'],
  [/^pkill /, [['sleep 300 &', ''], ['pgrep sleep', 'the PIDs of every sleep'], ['pkill sleep', 'ends them all by name'], ['pgrep sleep', 'nothing left']], 'pkill works by name: careful, it hits every process with that name.'],
  [/^ps aux/, [['sleep 300 &', 'something to find'], ['ps aux | grep sleep', 'your sleep, with its PID in the second column (grep itself shows up too)'], ['kill %1', 'clean up']], 'No nginx on your machine? Look for something that runs: ps aux | grep bash.'],
  [/^top$/, [['top', 'live list of processes, the busiest first'], ['q', 'quits']], 'On a Mac the columns differ a little. htop is a nicer version if installed.'],
  [/^(lsof -i|ss -tlnp)/, [['python3 -m http.server 3000 &', 'a small web server on port 3000'], ['lsof -i :3000', 'python is listening on 3000 (ss -tlnp lists all listening ports on Linux)'], ['kill %1', 'stops the server']], 'Use this when "address already in use" stops your app: find who holds the port.'],
  [/^curl -s localhost:8080/, [["echo '{\"ok\": true, \"users\": 3}' > api", 'a file that looks like an API answer'], ['python3 -m http.server 8080 &', 'serves the folder'], ['curl -s localhost:8080/api | jq .', 'the JSON, pretty and coloured'], ['kill %1', 'stops the server']], 'jq has to be installed (brew install jq, apt install jq).'],
  [/^(systemctl|sudo systemctl|journalctl)/, [['systemctl status ssh', 'a service that exists on most Linux servers; q leaves'], ['journalctl -u ssh -n 20', 'its last 20 log lines']], 'systemd is on Linux servers and most Linux desktops, not on macOS. Try it on a server or in a Linux VM.'],
  [/^crontab/, [['crontab -l', 'your scheduled jobs (maybe none)'], ['crontab -e', 'opens the editor; a line "*/5 * * * * date >> ~/play/cron.log" runs every 5 minutes']], 'Remove the line again when you are done.'],
  [/^(ssh|scp|ssh-copy-id|rsync -av src\/ you@)/, [['ssh you@server', 'replace you@server with a machine you can log in to (a VPS, a Raspberry Pi)']], 'No server? rsync and scp also work between two folders on your machine: rsync -av src/ backup/.'],
  [/^ssh-keygen/, [['ssh-keygen -t ed25519 -f ~/play/testkey', 'makes a key pair in the play folder (not your real one)'], ['ls ~/play/testkey*', 'testkey (private, keep it secret) and testkey.pub (the one you share)']], 'Without -f it writes to ~/.ssh: fine for real use, careful not to overwrite an existing key.'],
  [/^ssh -L/, [['ssh -L 8080:localhost:80 you@server', 'now http://localhost:8080 on your machine is port 80 on the server']], 'Needs a server you can log in to.'],
  [/^<C-c>$/, [['sleep 300', 'the terminal waits'], ['Ctrl+C', 'stops it right away']], ''],
  [/^<C-d>$/, [['cat', 'cat waits for input'], ['hello', 'cat repeats each line'], ['Ctrl+D', 'end of input: cat stops']], 'On an empty prompt Ctrl+D closes the shell.'],
  [/^<C-r>$/, [['echo hello world', 'something in the history'], ['Ctrl+R', '(reverse-i-search)'], ['hel', 'finds the echo; Enter runs it, Ctrl+R again goes further back']], ''],
  [/^<C-[aeu]>$/, [['echo one two three', 'type it, but do not press Enter'], ['Ctrl+A / Ctrl+E / Ctrl+U', 'start of line / end of line / delete everything before the cursor']], ''],
  [/^!!$/, [['ls', ''], ['!!', 'runs ls again (the shell shows it first)']], ''],
  [/^sudo !!$/, [['ls /root', 'Permission denied'], ['sudo !!', 'the same command with sudo']], ''],
  [/^echo \$\?$/, [['ls nothere', 'an error'], ['echo $?', 'not 0: something went wrong'], ['ls', ''], ['echo $?', '0: everything fine']], ''],
  [/^time make$/, [["printf 'all:\\n\\tsleep 1\\n' > Makefile", 'a Makefile with one job (the indent is a tab)'], ['time make', 'real 0m1.0s: how long it took']], ''],
  [/^watch /, [['watch -n 2 df -h', 'redraws every 2 seconds; Ctrl+C leaves']], 'macOS: brew install watch.'],
  [/^for f in/, [['touch a.txt b.txt c.txt', ''], ['for f in *.txt; do echo $f; done', 'a.txt b.txt c.txt, one per line']], ''],
  [/^tmux/, [['tmux new -s work', 'a session called work'], ['Ctrl+B then D', 'detaches: it keeps running'], ['tmux attach -t work', 'back in']], 'tmux has to be installed.'],
  [/^set -euo pipefail$/, [["printf '#!/bin/bash\\nset -euo pipefail\\nls nothere\\necho never printed\\n' > t.sh", 'a script that fails in the middle'], ['bash t.sh', 'stops at the error: "never printed" does not appear']], 'Without the set line the script would go on after the error.'],
  [/^(passwd|sudo -i|sudo chown)/, [['whoami', 'who you are now'], ['id', 'your groups']], 'This one changes real things (your password, root, file owners): read it, try it only on a test machine.'],
  [/^alias /, [["alias ll='ls -la'", ''], ['ll', 'the same as ls -la'], ['alias', 'all your aliases']], 'An alias lasts until the terminal closes; put it in ~/.bashrc or ~/.zshrc to keep it.'],
  [/^source /, [["echo \"alias hi='echo hi'\" >> ~/.bashrc", 'a change to your shell settings'], ['source ~/.bashrc', 'loads it into this terminal'], ['hi', 'hi']], 'On a Mac with zsh it is ~/.zshrc.'],
  // git, the tricky ones
  [/^git merge --(continue|abort)$/, [['git switch -c feature', ''], ['echo feature > notes.txt && git commit -am "feature"', ''], ['git switch main', ''], ['echo main > notes.txt && git commit -am "main"', 'both changed the same line'], ['git merge feature', 'CONFLICT (content): Merge conflict in notes.txt'],
    ['git merge --abort', 'back to before the merge (or fix notes.txt, git add notes.txt, then git merge --continue)']], ''],
  [/^git rebase --(continue|abort)$/, [['git switch -c feature', ''], ['echo feature > notes.txt && git commit -am "feature"', ''], ['git switch main', ''], ['echo main > notes.txt && git commit -am "main"', ''], ['git switch feature && git rebase main', 'CONFLICT: the rebase stops'],
    ['git rebase --abort', 'everything as before (or fix the file, git add it, then git rebase --continue)']], ''],
  [/^git bisect/, [['for i in 1 2 3 4 5; do echo $i > n.txt; git add n.txt; git commit -qm "step $i"; done', 'five commits'], ['git tag v1.0 HEAD~4', 'an old good version'], ['git bisect start', ''], ['git bisect bad', 'the current one is bad'], ['git bisect good v1.0', 'git jumps to the middle'], ['cat n.txt', 'look, then say git bisect good or git bisect bad'], ['git bisect reset', 'back to where you were']], ''],
  [/^git (remote|push|fetch|pull)/, [['git init --bare ../remote.git', 'a "server" repository right next to yours'], ['git remote add origin ../remote.git', 'use this instead of the GitHub address'], ['git push -u origin main', 'your commits are on the remote now'], ['git remote -v', 'origin  ../remote.git']], 'To see fetch and pull do something, clone ../remote.git into a second folder, commit there and push.'],
  [/^git clone/, [['git init --bare ../remote.git', ''], ['git clone ../remote.git copy', 'a copy in the folder copy']], 'Any public repository works too: git clone https://github.com/git/git.git (big).'],
];
// how to check that it worked, by command
function tryCheck(c) {
  const k = c.keys, w = k.split(' ');
  if (c.deck === 'git') {
    if (/^git (add|restore|rm|mv|stash)/.test(k)) return 'git status';
    if (/^git (commit|reset|revert|cherry-pick|merge|rebase|switch|branch|tag)/.test(k)) return 'git log --oneline --graph --all';
    return null;
  }
  const f = w[w.length - 1];
  return { mkdir: 'ls -d ' + f, touch: 'ls -l ' + f, cp: 'ls -l', mv: 'ls', rm: 'ls', chmod: 'ls -l ' + f, cd: 'pwd', ln: 'ls -l ' + f, gzip: 'ls -l', tar: 'ls -l', zip: 'ls -l', unzip: 'ls' }[w[0]] || null;
}
// the files a shell line works on, created first (but not the ones it makes itself)
function tryFiles(c) {
  const k = c.keys, w = k.split(/\s+/), out = [];
  const makes = /^(touch|mkdir|echo .*>|tar -c|zip|gzip|curl -O|wget|ssh-keygen|git init|git clone)/.test(k);
  w.forEach((t, i) => {
    const prev = w[i - 1] || '';
    if (/^-|^https?:|@|^\$|^['"{]/.test(t) || ['>', '>>', '-o', '-czf'].includes(prev)) return;
    const bare = t.replace(/[;)'"]+$/, '');
    if (TRY_FILES[bare] && !makes) out.push(TRY_FILES[bare]);
    else if (/\.(txt|log|csv|md|yml|json|sh|gz|zip|py)$/.test(bare) && !makes && !/\*/.test(bare) && i > 0) {
      if (/\.tar\.gz$/.test(bare)) out.push('mkdir -p app && echo hi > app/a.txt && tar -czf ' + bare + ' app');
      else if (/\.zip$/.test(bare)) out.push('mkdir -p data && echo hi > data/a.txt && zip -r ' + bare + ' data');
      else if (/\.gz$/.test(bare)) out.push('seq 1 1000 > ' + bare.replace(/\.gz$/, '') + ' && gzip ' + bare.replace(/\.gz$/, ''));
      else out.push("printf 'line one\\nline two\\n' > " + bare);
    }
  });
  if (/\b(src|backup|public|site|app|projects)\/?(\s|$)/.test(k) && !/^mkdir/.test(k)) for (const d of ['src', 'backup', 'public', 'site', 'app', 'projects']) if (new RegExp('\\b' + d + '\\/?(\\s|$)').test(k)) out.push('mkdir -p ' + d + ' && echo hi > ' + d + '/a.txt');
  return [...new Set(out)];
}
// a little repository with what the card needs: commits, a branch, a remote, a tag, a change
function tryGitSetup(c) {
  const k = c.keys, s = [['mkdir -p ~/play/repo && cd ~/play/repo', 'a fresh folder for this repository']];
  if (/^git (init|clone)|^git config --global/.test(k)) return s;
  s.push(['git init -b main', 'a repository whose first branch is main'], ['echo hello > notes.txt', ''], ['git add notes.txt && git commit -m "first commit"', 'one commit to work with']);
  if (/HEAD~[23]|rebase -i|--fixup|bisect|log -p|shortlog|blame|--since|reflog|HEAD@\{1\}|rev-list/.test(k)) s.push(['echo two >> notes.txt && git commit -am "second"', ''], ['echo three >> notes.txt && git commit -am "third"', 'three commits now']);
  const br = (k.match(/\b(feature|hotfix|fix)\b/) || [])[1];
  if (br && !new RegExp('switch -c ' + br + '$|branch -m').test(k)) s.push(['git switch -c ' + br, ''], ['echo ' + br + ' >> notes.txt && git commit -am "' + br + ' work"', 'a commit on ' + br], ['git switch main', 'back on main']);
  if (/^git (add|diff|restore|stash|commit -am|commit --amend|add -p|clean)/.test(k) && !/--staged notes|restore --staged/.test(k)) s.push(['echo more >> notes.txt', 'a change that is not committed yet']);
  if (/--staged/.test(k)) s.push(['echo more >> notes.txt && git add notes.txt', 'a staged change']);
  if (/stash pop|stash list|stash apply/.test(k)) s.push(['echo wip >> notes.txt && git stash', 'something stashed']);
  if (/v1\.0|describe/.test(k) && !/^git tag v1\.0$/.test(k)) s.push(['git tag v1.0', 'a tag']);
  if (/\.env/.test(k)) s.push(['echo SECRET=1 > .env && git add .env', 'a file that should not be in git']);
  if (/old\.txt/.test(k)) s.push(['echo old > old.txt && git add old.txt && git commit -m "old"', '']);
  if (/main\.c/.test(k)) s.push(['echo "int main(void) { return 0; }" > main.c && git add main.c && git commit -m "main"', '']);
  if (/TODO|"foo"/.test(k)) s.push(['echo "TODO: foo" >> notes.txt && git commit -am "todo"', '']);
  if (/hotfix/.test(k) && /worktree/.test(k)) s.push(['git branch hotfix', '']);
  if (/--author="Ada"/.test(k)) s.push(['git config user.name "Ada"', 'commits are by Ada from now on']);
  if (/rescue/.test(k)) s.push(['git reset --hard HEAD~1', 'a commit "lost"'], ['git reflog', 'its hash is still here']);
  if (/a1b2c3d/.test(k) && !/rescue/.test(k)) s.push(['git switch -c other', ''], ['echo picked >> notes.txt && git commit -am "a commit to use"', ''], ['git switch main', ''], ['git log --oneline other', 'the first word of the top line is its HASH']);
  return s;
}
// a line of C as a whole program you can compile and run
function tryC(c) {
  const k = c.keys.trim();
  if (/^(gcc|\.\/|gdb|make|valgrind)/.test(k)) return null;
  const top = [], body = [], tail = [];
  const has = n => new RegExp('\\b' + n + '\\b').test(k);
  const declares = n => new RegExp('\\b(int|char|double|float|long|size_t|unsigned|const)\\b[^=;(]*\\b' + n + '\\b').test(k);
  let inc = ['#include <stdio.h>', '#include <stdlib.h>', '#include <string.h>'];
  if (/^#include/.test(k)) inc = [k].concat(inc.filter(x => x !== k));
  if (/^#(define|ifndef|endif|pragma)/.test(k)) top.push(k);
  else if (/^(struct|typedef|enum)\b.*\{$/.test(k)) top.push(k, '    int x;', '    int y;', '};');
  else if (/^\w[\w\s\*]*\([^;]*\)\s*\{$/.test(k) && !/^int main/.test(k)) { top.push(k, '    return 0;', '}'); }
  else if (/^int main/.test(k)) { top.push(k, '    printf("hello\\n");', '    return 0;', '}'); }
  else if (!/^#include/.test(k)) {
    const vars = [['nums', 'int nums[5] = {1, 2, 3, 4, 5};'], ['a', 'int a[5] = {1, 2, 3, 4, 5};'], ['x', 'int x = 5;'], ['y', 'int y = 7;'], ['n', 'int n = 3;'], ['i', 'int i = 0;'], ['p', 'int *p = &x;'],
      ['s', 'char s[32] = "hello";'], ['name', 'char name[32] = "ada";'], ['buf', 'char buf[64];'], ['count', 'int count = 0;'], ['total', 'int total = 0;'], ['fp', 'FILE *fp = fopen("notes.txt", "r");'], ['argc', '']];
    for (const [v, d] of vars) if (d && has(v) && !declares(v)) { if (v === 'p' && !has('x')) body.push('int x = 5;'); body.push(d); }
    body.push(k);
    if (/\{$/.test(k)) { const v = (k.match(/\b(i|n|x)\b/) || [])[1]; body.push('    printf("' + (v || 'inside') + (v ? ' = %d' : '') + '\\n"' + (v ? ', ' + v : '') + ');', '}'); }
    else {
      const set = (k.match(/^(?:\w+\s+\**)?(\w+)(?:\[[^\]]*\])?\s*[+\-*/]?=/) || [])[1];
      if (set && /^(int|char|double|float|long|size_t)\b/.test(k) && /\[/.test(k)) body.push('printf("' + set + '[0] = %d\\n", ' + set + '[0]);');
      else if (set && !/\*|char|FILE|double|float/.test(k.split('=')[0])) body.push('printf("' + set + ' = %d\\n", ' + set + ');');
      else if (/^\*p\s*=/.test(k)) body.push('printf("x = %d\\n", x);');
      else if (/^int \*(\w+)\s*=\s*&/.test(k)) { const pv = k.match(/^int \*(\w+)/)[1]; body.push('printf("' + pv + ' points to a value of %d\\n", *' + pv + ');'); }
    }
  }
  const prog = (/^int main/.test(k) ? inc.concat(top) : inc.concat(top, ['int main(void) {'], body.map(l => '    ' + l), ['    return 0;', '}'])).join('\n');
  return [['cat > main.c << \'EOF\'\n' + prog + '\nEOF', 'a small program around the line (a sketch: change it and run it again)'], ['gcc -Wall main.c -o main && ./main', 'compile and run']];
}
// the whole recipe of a card
function tryRecipe(c) {
  const k = c.keys;
  for (const [re, steps, note] of TRY_RECIPES) if (re.test(k)) {
    // a git recipe needs a repository with one commit first
    const pre = /^git (?!clone)/.test(k) ? [['mkdir -p ~/play/repo && cd ~/play/repo', 'a fresh folder for this repository'], ['git init -b main', 'a repository whose first branch is main'], ['echo hello > notes.txt && git add notes.txt && git commit -m "first commit"', 'one commit to work with']] : [[TRY_PLAY, 'a play folder, so nothing real is touched']];
    return { steps: pre.concat(steps), note };
  }
  if (c.deck === 'tmux') {
    // tmux: a session to play in; keys are pressed inside it, commands typed in it (or in the config)
    const keyed = !c.raw, conf = !/^tmux( |$)/.test(c.keys) && c.raw;
    const steps = [['tmux new -s play', 'a session to try it in (if you are already in tmux, skip this)']];
    if (/<C-b>[ox{zq!x]|split|select-pane|resize-pane|synchronize/.test(c.keys)) steps.push(['Ctrl+b then %', 'split first, so there is more than one pane']);
    if (/<C-b>[npl1w&,]/.test(c.keys)) steps.push(['Ctrl+b then c', 'a second window first, so there is somewhere to go']);
    if (/<C-b>\]|show-buffer|save-buffer/.test(c.keys)) steps.push(['Ctrl+b then [', 'copy mode: move to a line, press Space, move, press Enter: that copies it']);
    if (/attach|kill-session -t work|send-keys -t work/.test(c.keys)) steps.push(['tmux new -d -s work', 'a session called work, in the background']);
    if (keyed) steps.push([c.keys.replace(/^<C-b>/, 'Ctrl+b then ').replace('<Space>', 'Space'), (c.m || '') + '  (ctrl+b together, let go, then the key)']);
    else if (conf) steps.push(["echo '" + c.keys + "' >> ~/.tmux.conf", 'add the line to your config'], ['tmux source-file ~/.tmux.conf', 'apply it: ' + (c.m || '')]);
    else steps.push([c.keys, c.m || '']);
    steps.push(['tmux kill-session -t play', 'clean up when you are done (from outside tmux, or detach first with Ctrl+b then d)']);
    return { steps, note: 'Inside tmux, a command can also go after Ctrl+b then : without the word tmux, e.g. :split-window -h.' + (conf ? ' Lines for ~/.tmux.conf can be typed at that prompt too, to try them before you keep them.' : '') };
  }
  if (c.deck === 'nvim') {
    // nvim: a file with the text of the example, the cursor where it starts, the keys, what it becomes
    const before = c.b != null ? String(c.b).replace(/[§¦«»]/g, '') : 'one two three\nfour five six';
    const steps = [[TRY_PLAY, 'a play folder'], ["printf '" + before.replace(/'/g, "'\\''").replace(/\n/g, '\\n') + "\\n' > try.txt", 'a file with the text of the example'], ['nvim try.txt', 'open it (normal mode: you are not typing text yet)']];
    if (c.b != null && /[§¦]/.test(c.b)) steps.push(['move the cursor', 'put it where the example starts: on the character marked below'], ['(before)', String(c.b).replace(/§/g, '▮').replace(/¦/g, '|')]);
    steps.push([c.keys.replace(/<CR>$/, ' then Enter').replace(/<C-(.)>/g, 'Ctrl+$1').replace(/<Esc>/g, 'Esc'), c.a != null ? String(c.a).replace(/[§¦«»]/g, '') : sent(c.desc)]);
    if (/^[iaoIAOcsS]|^c[iawe$]/.test(c.keys) && !/<Esc>/.test(c.keys)) steps.push(['Esc', 'back to normal mode']);
    steps.push(['u', 'undo it, and try again: until your fingers know it'], [':q!', 'quit without saving']);
    return { steps, note: 'Keys are pressed one after the other in normal mode, not typed into the text. Not sure where you are? Esc first.' };
  }
  if (c.deck === 'c') {
    const prog = tryC(c);
    if (prog) return { steps: [[TRY_PLAY, '']].concat(prog), note: 'gcc comes with Xcode command line tools on a Mac (xcode-select --install) and with build-essential on Linux.' };
    return { steps: [[TRY_PLAY, ''], [TRY_FILES['main.c'], 'a small program'], [k, c.m ? '' : 'try it on the program']], note: '' };
  }
  if (c.deck === 'git') {
    const s = tryGitSetup(c);
    s.push([k.replace('git@github.com:you/app.git', '../remote.git').replace(/a1b2c3d/g, 'HASH'), (c.m && !/^\(no output\)/.test(c.m) ? c.m.split('\n').slice(0, 3).join('\n') : '') + (/a1b2c3d/.test(k) ? '  (HASH: one from git log --oneline)' : '')]);
    const ck = tryCheck(c);
    if (ck && ck !== k) s.push([ck, 'see what changed']);
    return { steps: s, note: /^git push --force|reset --hard|clean -fd|branch -D/.test(k) ? 'This one throws work away: in the play repository that is fine, in a real one think twice.' : '' };
  }
  const steps = [[TRY_PLAY, 'a play folder, so nothing real is touched']];
  for (const f of tryFiles(c)) steps.push([f, 'a file to work with']);
  if (/^cd projects/.test(k)) steps.push(['mkdir -p projects', '']);
  if (/^cd \.\./.test(k)) steps.push(['mkdir -p a/b && cd a/b', 'go somewhere deeper first']);
  steps.push([k, c.m && !/^\(no output\)/.test(c.m) ? c.m.split('\n').slice(0, 4).join('\n') : '']);
  const ck = tryCheck(c);
  if (ck) steps.push([ck, 'check it worked']);
  return { steps, note: /^rm -rf|rm -r|sudo/.test(k) ? 'Careful with this one outside the play folder.' : '' };
}

/* ------------------------------------------------------------------ the page */
function gmCardPage(c) {
  const C = gmState();
  C.viewed = C.viewed || {};
  if (!C.viewed[c.id]) { C.viewed[c.id] = 1; gmSave(); }
  const old = document.querySelector('.cp-ov');
  if (old) old.remove();
  const ov = el('div', 'gm-ov cp-ov'), page = el('div', 'cp');
  const close = () => { ov.remove(); if (gmScreen === 'club' && view === 'levels') renderLevels(); };
  const x = el('button', 'cp-x', '×');
  x.onclick = close;
  page.appendChild(x);
  // the head: the card, and the facts
  const head = el('div', 'cp-head');
  head.appendChild(gmCardFace(c, { tag: 'div', ability: true, cls: 'big' }));
  const hr = el('div', 'cp-hr');
  hr.appendChild(el('div', 'cp-k', SUBJ_ICO[c.deck] + ' ' + SUBJ_NAME[c.deck] + ' · ' + DECKS[c.deck].units[c.unit].name + ' · ' + GM_TIER[gmRarity(c)]));
  hr.appendChild(el('h2', '', c.keys));
  hr.appendChild(el('p', 'cp-desc', sent(c.desc)));
  const facts = el('div', 'gm-intro-facts');
  const f = (b, s) => { const d = el('div'); d.appendChild(el('b', '', b)); d.appendChild(el('span', '', s)); facts.appendChild(d); };
  f('Lv ' + (gmBox(c) + 1), 'card level');
  f('⚔ ' + gmPower(c), 'power');
  f(String(C.copies[c.id] || 0), 'copies');
  hr.appendChild(facts);
  // your memory of it right now (fsrs): the chance you still have it, how long it holds, when it comes back
  { const m = C.mem && C.mem[c.id];
    if (m && m.s) {
      const t = (gmNow() - m.t) / GM_DAY, R = fsrsR(t, m.s), left = m.s - t;
      const fmt = d => d < 1 ? Math.max(1, Math.round(d * 24)) + ' h' : d < 60 ? Math.round(d) + ' day' + (Math.round(d) === 1 ? '' : 's') : Math.round(d / 30) + ' months';
      const mem = el('div', 'cp-mem' + (m.lrn ? ' learn' : R < 0.9 ? ' due' : ''));
      const bar = el('i'), fill = el('b'); fill.style.width = Math.round(R * 100) + '%'; bar.appendChild(fill);
      mem.appendChild(el('span', 'k', '🧠 your memory'));
      mem.appendChild(bar);
      mem.appendChild(el('span', 'v', m.lrn ? 'learning: step ' + ((m.lrn.ok || 0) + 1) + ' of 3' : Math.round(R * 100) + '% recall chance now · holds about ' + fmt(m.s) + ' · ' + (left > 0 ? 'next check in ' + fmt(left) : 'due now: about to fade')));
      mem.title = 'from your answers (fsrs): stability ' + m.s.toFixed(1) + ' days, difficulty ' + (m.d || 0).toFixed(1) + ' of 10, ' + (m.n || 0) + ' reviews, ' + (m.l || 0) + ' lapses';
      hr.appendChild(mem);
    } }
  // your marks for this card: more often, and the learning pause on or off
  if (typeof gmIsMarked === 'function') {
    const tg = el('div', 'cp-toggles');
    const mk = el('button', 'btn small' + (gmIsMarked(c) ? ' on' : ''), gmIsMarked(c) ? '📌 marked' : '📌 mark');
    mk.onclick = () => { gmToggleMark(c); gmCardPage(c); };
    const ni = el('button', 'btn small', gmNoInfo(c) ? 'ℹ️ learning pause: off (turn on)' : 'ℹ️ learning pause: on (I know it)');
    ni.onclick = () => { gmSetNoInfo(c, !gmNoInfo(c)); gmCardPage(c); };
    tg.appendChild(mk);
    if (typeof gmIsHard === 'function') { const hd = el('button', 'btn small' + (gmIsHard(c) ? ' on' : ''), gmIsHard(c) ? '🔥 hard for me' : '🔥 hard for me?'); hd.onclick = () => { gmToggleHard(c); gmCardPage(c); }; tg.appendChild(hd); }
    tg.appendChild(ni);
    // your say from the question buttons: never ask, always write, i know it
    if (typeof gmQIs === 'function') for (const [k, on, off] of [['noask', '🚫 never asked (ask again)', '🚫 never ask this'], ['alwaysWrite', '⌨️ always written (back to normal)', '⌨️ always write this'], ['known', '✓ known, comes rarely (undo)', '✓ I know this']]) {
      const x = el('button', 'btn small' + (gmQIs(k, c.id) ? ' on' : ''), gmQIs(k, c.id) ? on : off);
      x.onclick = () => { gmQFlag(k, c.id, !gmQIs(k, c.id)); gmCardPage(c); };
      tg.appendChild(x);
    }
    hr.appendChild(tg);
  }
  const nx = gmFinishNext(c);
  if (nx) hr.appendChild(el('div', 'po-prog big', 'next: ' + nx.sym + ' ' + nx.name + ' · ' + Math.min(nx.copies, nx.need) + '/' + nx.need + ' copies · ' + (nx.lvOk ? 'level ok' : 'needs card level ' + nx.lv)));
  head.appendChild(hr);
  page.appendChild(head);
  const sec = (title, ico) => { const s = el('section', 'cp-sec'); s.appendChild(el('h3', '', ico + ' ' + title)); page.appendChild(s); return s; };
  // what it is made of, and what it shows
  const parts = cardParts(c).length ? cardParts(c) : blocksOf(c);
  if (parts.length > 1 || outOf(c) || (c.b != null && c.a != null)) {
    const s = sec('how it works', '🧩');
    if (parts.length > 1) { const pl = el('div', 'cp-parts'); for (const [k, t] of parts) { const r = el('div'); r.appendChild(el('code', '', k)); r.appendChild(el('span', '', t)); pl.appendChild(r); } s.appendChild(pl); }
    if (outOf(c)) { const t = el('pre', 'cp-term'); t.appendChild(el('span', 'cmd', (c.deck === 'c' && !/^(gcc|\.\/)/.test(c.keys) ? '' : '$ ') + c.keys + '\n')); t.appendChild(document.createTextNode(outOf(c))); s.appendChild(t); }
    if (c.w) s.appendChild(el('p', 'cp-when', sent(c.w)));
  } else if (c.w) { const s = sec('how it works', '🧩'); s.appendChild(el('p', 'cp-when', sent(c.w))); }
  // try it yourself
  const R = tryRecipe(c), ts = sec('try it yourself', '🧪');
  ts.appendChild(el('p', 'cp-sub', 'In a real terminal, step by step. Copy a line with the button, run it, compare with what you see.'));
  const ol = el('ol', 'cp-steps');
  R.steps.forEach(([cmd, see], si) => {
    const li = el('li');
    const row = el('div', 'cp-cmd');
    // inside nvim you press keys: no copy button, a key cap instead
    const isKey = /^(Ctrl\+|q$|Enter$|Esc$|move the cursor|\(before\))/.test(cmd) || (c.deck === 'nvim' && si >= 3);
    row.appendChild(el(isKey ? 'kbd' : 'code', '', cmd));
    if (!isKey) {
      const cp = el('button', 'cp-copy', 'copy');
      cp.onclick = () => { try { navigator.clipboard.writeText(cmd); cp.textContent = 'copied'; setTimeout(() => { cp.textContent = 'copy'; }, 1200); } catch (e) { /* no clipboard */ } };
      row.appendChild(cp);
    }
    li.appendChild(row);
    if (see) li.appendChild(el('pre', 'cp-see', see));
    ol.appendChild(li);
  });
  ts.appendChild(ol);
  if (R.note) ts.appendChild(el('p', 'cp-note', 'ⓘ ' + R.note));
  // the real situation it is used in
  const wo = worldOf(c);
  if (wo) {
    const s = sec('in a real situation', '🌍');
    s.appendChild(el('p', 'cp-sub', wo.sc.title + ': ' + wo.sc.setting));
    const t = el('pre', 'cp-term');
    for (const st of wo.sc.steps.slice(Math.max(0, wo.i - 3), wo.i + 2)) {
      const me = st[1] === c.keys;
      t.appendChild(el('span', 'say' + (me ? ' me' : ''), '# ' + st[0] + '\n'));
      t.appendChild(el('span', me ? 'cmd me' : 'cmd', '$ ' + st[1] + '\n'));
      if (st[2]) t.appendChild(document.createTextNode(st[2].split('\n').slice(0, 3).join('\n') + '\n'));
    }
    s.appendChild(t);
  }
  // the look-alike
  const pr = pairOf(c);
  if (pr) {
    const s = sec('do not mix it up with', '⚖️');
    const r = el('div', 'cp-pair');
    r.appendChild(el('code', '', pr.keys));
    r.appendChild(el('span', '', sent(pr.desc)));
    s.appendChild(r);
    const d = diffBetween(c, pr);
    if (d) s.appendChild(diffEl(d));
  }
  // the rest of its unit
  const us = sec('its unit: ' + DECKS[c.deck].units[c.unit].name, '🗂️');
  const grid = el('div', 'cp-unit');
  for (const o of DECKS[c.deck].units[c.unit].cards.filter(x => !x.own)) {
    const own = C.intro.includes(o.id);
    const b = el('button', 'cp-u' + (own ? '' : ' locked') + (o === c ? ' me' : ''));
    b.appendChild(el('code', '', own ? o.keys : '? ? ?'));
    b.disabled = !own || o === c;
    b.onclick = () => gmCardPage(o);
    grid.appendChild(b);
  }
  us.appendChild(grid);
  ov.appendChild(page);
  ov.onclick = e => { if (e.target === ov) close(); };
  document.body.appendChild(ov);
}

/* ------------------------------------------------------------------ what every flag stands for */
// the flags of the common commands, so a card can say what each piece means even where its own
// parts list is short. key: the program (or git subcommand), then the flag
const FLAGS = {
  ls: { '-l': 'long format: permissions, owner, size, date', '-a': 'all: also hidden dotfiles', '-h': 'human-readable sizes (K, M, G)', '-R': 'recursive: subdirectories too', '-t': 'sorted by time, newest first', '-S': 'sorted by size' },
  cp: { '-r': 'recursive: a directory and everything in it', '-a': 'archive: recursive, keeps permissions and times', '-i': 'interactive: ask before overwriting', '-v': 'verbose: print each file' },
  mv: { '-i': 'interactive: ask before overwriting', '-v': 'verbose: print each file' },
  rm: { '-r': 'recursive: a directory and everything in it', '-f': 'force: no questions, no error if missing', '-i': 'interactive: ask for each file' },
  mkdir: { '-p': 'parents: create missing parent directories, no error if it exists' },
  ln: { '-s': 'symbolic: a link that points to a path' },
  head: { '-n': 'number of lines' }, tail: { '-n': 'number of lines', '-f': 'follow: keep printing new lines' },
  wc: { '-l': 'lines', '-w': 'words', '-c': 'bytes' },
  sort: { '-r': 'reverse', '-n': 'numeric', '-h': 'human-readable numbers (2K, 1G)', '-u': 'unique', '-k': 'sort by this column' },
  uniq: { '-c': 'count: prefix each line with how often it occurs' },
  cut: { '-d': 'delimiter: the character between the columns', '-f': 'fields: which columns' },
  grep: { '-i': 'ignore case', '-r': 'recursive: all files below a directory', '-n': 'line numbers', '-v': 'invert: lines that do NOT match', '-c': 'count matching lines', '-l': 'list only file names', '-E': 'extended regex', '-w': 'whole words only', '-rn': 'recursive with line numbers', '-rl': 'recursive, only file names' },
  find: { '-name': 'match the file name (a pattern in quotes)', '-type': 'f = files, d = directories', '-mtime': 'modified days ago (-1: in the last 24 hours)', '-size': 'file size (+100M: more than 100 MB)', '-delete': 'delete every match', '-exec': 'run a command on the matches ({} is the match)' },
  sed: { '-i': 'in place: change the file itself', '-n': 'print only what you ask for' },
  awk: { '-F': 'field separator' },
  chmod: { '-R': 'recursive: everything inside too', '+x': 'add execute permission' },
  chown: { '-R': 'recursive: everything inside too' },
  sudo: { '-i': 'interactive login shell as root' },
  ps: { 'aux': 'a: all users, u: with owner and usage, x: also without a terminal' },
  kill: { '-9': 'SIGKILL: force, the process cannot clean up', '-15': 'SIGTERM: ask to terminate (the default)' },
  df: { '-h': 'human-readable sizes' }, free: { '-h': 'human-readable sizes' }, du: { '-s': 'summary: one total per argument', '-h': 'human-readable sizes', '-a': 'all: files too, not only directories', '-sh': 'one total, human-readable', '-ah': 'every file and directory, human-readable' },
  uname: { '-a': 'all system information' },
  ping: { '-c': 'count: how many pings, then stop' },
  dig: { '+short': 'only the answer', '-x': 'reverse: from an address to a name' },
  netstat: { '-r': 'the routing table', '-n': 'numbers, no names', '-a': 'all, listening ones too', '-p': 'only this protocol', '-rn': 'routing table, numbers', '-an': 'everything, numbers' },
  ifconfig: {}, arp: { '-a': 'all entries' }, route: { '-n': 'numbers, no names' },
  networksetup: { '-getdnsservers': 'which DNS servers are set', '-listallhardwareports': 'every port with its device name' },
  tcpdump: { '-i': 'the interface to listen on', '-n': 'numbers, no name lookups' },
  nmap: { '-p': 'the ports to scan' },
  curl: { '-I': 'only the response headers', '-i': 'the response headers and the body', '-v': 'verbose: the whole conversation', '-O': 'save under the remote file name', '-s': 'silent: no progress bar', '-L': 'follow redirects', '-o': 'save to this file', '-X': 'the HTTP method', '-d': 'data: the request body', '-H': 'an extra request header', '-w': 'write out: print a value after the transfer' },
  ssh: { '-p': 'port', '-L': 'local port forward: local:host:remote port', '-R': 'remote forward: open a port on the server', '-D': 'dynamic forward: a SOCKS proxy', '-J': 'jump through another host first', '-i': 'the key file to use', '-v': 'verbose: debug output' },
  'ssh-keygen': { '-t': 'type of key (ed25519, rsa)' },
  scp: { '-r': 'recursive: a whole directory', '-P': 'port' },
  rsync: { '-a': 'archive: recursive, keeps permissions and times', '-v': 'verbose', '-av': 'archive mode, verbose', '--delete': 'delete what is gone from the source' },
  ss: { '-t': 'TCP', '-l': 'listening sockets', '-n': 'numbers, not names', '-p': 'with the process', '-tlnp': 'TCP, listening, numeric, with process' },
  lsof: { '-i': 'network connections (:3000 = that port)', '-iTCP': 'only TCP sockets', '-sTCP:LISTEN': 'only the ones that listen', '-n': 'no host names', '-P': 'no port names' },
  nc: { '-z': 'zero I/O: only check if it is open', '-v': 'verbose', '-zv': 'just check the port, and say so' },
  tar: { '-c': 'create an archive', '-x': 'extract', '-t': 'list the contents', '-z': 'gzip compression', '-f': 'the archive file name follows', '-v': 'verbose', '-czf': 'create, gzip, file', '-xzf': 'extract, gzip, file', '-tzf': 'list, gzip, file' },
  zip: { '-r': 'recursive: a whole directory' },
  journalctl: { '-u': 'the unit (service)', '-f': 'follow new lines' },
  crontab: { '-e': 'edit', '-l': 'list' },
  watch: { '-n': 'interval in seconds' },
  xargs: { '-0': 'items are separated by NUL' },
  set: { '-e': 'exit at the first error', '-u': 'unset variables are an error', '-o': 'an option by name follows (pipefail: a failed pipe counts)', '-euo': 'exit on error, unset is an error, then -o pipefail' },
  gcc: { '-Wall': 'turn on the common warnings', '-Wextra': 'even more warnings', '-o': 'the name of the output file', '-g': 'debug information for gdb', '-fsanitize=address': 'AddressSanitizer: catch memory bugs at run time', '-c': 'compile only, no linking', '-O2': 'optimise' },
  tmux: { '-s': 'session name', '-t': 'target (session, window or pane)', '-d': 'detached: do not attach', '-n': 'window name', '-h': 'horizontal: side by side', '-v': 'vertical: top and bottom', '-p': 'print to stdout', '-S': 'start line', '-D': 'down', '-U': 'up', '-L': 'left', '-R': 'right', '-Z': 'zoom' },
  'git add': { '-p': 'patch: hunk by hunk', '-A': 'all changes, the whole repo', '.': 'the current directory and below' },
  'git commit': { '-m': 'the message follows', '-a': 'stage every tracked change first', '-am': 'stage tracked changes and give the message', '--amend': 'replace the last commit', '--no-edit': 'keep the old message', '--fixup': 'a fix for that commit, squashed later' },
  'git log': { '--oneline': 'one line per commit: short hash and subject', '--graph': 'draw the branch lines', '--all': 'every branch, not only this one', '-p': 'patch: show the diff of each commit', '-S': 'pickaxe: commits that add or remove this text', '--author': 'only this author', '--since': 'only after this date', '--follow': 'across renames', '--pretty': 'a custom format' },
  'git diff': { '--staged': 'staged changes (also --cached)', '--stat': 'only files and line counts' },
  'git switch': { '-c': 'create the branch first', '-': 'the branch before' },
  'git branch': { '-d': 'delete (only if merged)', '-D': 'delete, even if not merged', '-m': 'move: rename', '-a': 'also remote branches', '-v': 'with the last commit' },
  'git push': { '-u': 'set upstream: remember where it goes', '--force-with-lease': 'force, but only if nobody pushed in between', '--tags': 'all tags too' },
  'git pull': { '--rebase': 'rebase instead of merge' },
  'git reset': { '--soft': 'keep the changes staged', '--hard': 'throw the changes away', '--mixed': 'keep the changes, unstaged (the default)' },
  'git restore': { '--staged': 'from the index: unstage', '--source': 'from this commit' },
  'git rebase': { '-i': 'interactive: edit the list of commits', '--continue': 'go on after fixing a conflict', '--abort': 'cancel and go back', '--autosquash': 'move fixup commits to their target' },
  'git merge': { '--continue': 'finish after fixing the conflicts', '--abort': 'cancel and go back', '--no-ff': 'always make a merge commit' },
  'git clean': { '-f': 'force: really delete', '-d': 'directories too', '-fd': 'force, directories too', '-n': 'dry run: only show' },
  'git rm': { '--cached': 'only from the index, keep the file' },
  'git remote': { '-v': 'verbose: with the urls' },
  'git config': { '--global': 'for your user, every repository', '--list': 'all settings' },
  'git stash': { '-u': 'untracked files too' },
  'git shortlog': { '-s': 'summary: only counts', '-n': 'sorted by number', '-sn': 'counts, most first' },
  'git ls-files': { '-s': 'stage: with mode and hash' },
  'git cat-file': { '-t': 'type of the object', '-p': 'pretty-print the content' },
  'git rev-list': { '--count': 'only the number' },
  'git describe': { '--tags': 'any tag, not only annotated ones' },
  'git archive': { '-o': 'output file' },
  'git count-objects': { '-v': 'verbose', '-H': 'human-readable', '-vH': 'verbose, human-readable' },
  'git submodule': { '--init': 'initialise them first' },
};
// the parts of a card plus the flags its own list does not explain
function cardParts(c) {
  const own = (typeof blocksOf === 'function' ? blocksOf(c) : c.parts || []).filter(p => p && p[0] && p[1] && p[1] !== c.desc), have = new Set(own.flatMap(p => String(p[0]).split(' ')));
  if (!c.raw) return own;
  const out = own.slice();
  for (const seg of String(c.keys).split(/\s*(?:\|\||&&|\||;)\s*/)) {
    const w = seg.trim().split(/\s+/).filter(Boolean);
    let i = w[0] === 'sudo' ? 1 : 0;
    const prog = w[i] === 'git' && w[i + 1] ? 'git ' + w[i + 1] : w[i];
    const tab = FLAGS[prog] || FLAGS[w[i]];
    if (!tab) continue;
    for (const t of w.slice(i + 1)) {
      const f = t.replace(/=.*$/, '');
      if (!/^-|^\+|^aux$/.test(f) || have.has(f) || have.has(t)) continue;
      if (/^-[a-zA-Z]{2,}$/.test(f) && [...f.slice(1)].every(ch => have.has(ch) || have.has('-' + ch))) continue;   // its letters are explained one by one
      const m = tab[f] || (/^-[a-zA-Z]{2,}$/.test(f) && [...f.slice(1)].every(ch => tab['-' + ch]) ? [...f.slice(1)].map(ch => '-' + ch + ' ' + tab['-' + ch].split(':')[0]).join(', ') : null);
      if (m) { out.push([f, m]); have.add(f); }
    }
  }
  // in the order they stand in the command
  const at = p => { const i = String(c.keys).indexOf(String(p[0]).split(' ')[0]); return i < 0 ? 1e9 : i; };
  return out.map((p, i) => [p, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(x => x[0]);
}
