// Why a command is called what it is called. A name you understand is a name you remember: mkdir is
// [m]a[k]e [dir]ectory, grep is [g]lobal [re]gular expression [p]rint. Letters in [brackets] are the ones
// the name is made of; they are shown in bold. nameHints(card) splits a card into its pieces (command,
// subcommand, flags, keys) and returns [piece, meaning] for every piece with a known origin.
'use strict';
(function () {
  // commands (shell, network, tools)
  const CMD = {
    pwd: '[p]rint [w]orking [d]irectory',
    ls: '[l]i[s]t the files',
    cd: '[c]hange [d]irectory',
    cat: 'con[cat]enate: joins files and prints them; with one file it just prints it',
    clear: 'clear the screen',
    man: 'the [man]ual page',
    mkdir: '[m]a[k]e [dir]ectory',
    touch: 'touch a file: update its time stamp, and create it if it is missing',
    cp: '[c]o[p]y',
    mv: '[m]o[v]e (renaming is moving to a new name)',
    rm: '[r]e[m]ove',
    exit: 'exit the shell',
    less: '"less is more": a better version of the old pager called more',
    head: 'the head of a file: its first lines',
    tail: 'the tail of a file: its last lines',
    grep: 'from the old editor command g/re/p: [g]lobal, [re]gular expression, [p]rint',
    wc: '[w]ord [c]ount (counts lines, words and bytes)',
    find: 'find files',
    history: 'the history of your commands',
    sort: 'sort lines',
    uniq: '[uniq]ue: drops repeated lines that sit next to each other',
    make: 'make: builds what is out of date',
    sudo: '[su]peruser [do]: run one command as root',
    chmod: '[ch]ange [mod]e: the permission bits',
    chown: '[ch]ange [own]er',
    whoami: 'who am I',
    which: 'which program runs for this name',
    ln: '[l]i[n]k',
    file: 'what kind of file is this',
    cut: 'cut out columns',
    awk: 'the initials of its three authors: [A]ho, [W]einberger, [K]ernighan',
    diff: 'the [diff]erence between two files',
    sed: '[s]tream [ed]itor',
    xargs: 'e[x]tended [arg]ument[s]: turns input lines into arguments',
    tee: 'like a T pipe fitting: the stream goes on and into a file',
    sleep: 'sleep for a while',
    echo: 'echo it back',
    export: 'export a variable to the programs you start',
    id: 'your [id]entity: user and group ids',
    passwd: 'change your [p]a[ss]/[w]or[d]',
    ps: '[p]rocess [s]tatus',
    top: 'the top processes, live',
    kill: 'send a signal; named after its usual use, ending a process',
    pkill: '[p]rocess kill: by name instead of number',
    jobs: 'the jobs of this shell',
    fg: '[f]ore[g]round: bring a job back to the front',
    bg: '[b]ack[g]round',
    nohup: '[no] [h]ang[up]: keeps running when the terminal closes (it ignores SIGHUP)',
    df: '[d]isk [f]ree',
    free: 'free memory',
    uname: '[U]nix [name]: the system and kernel',
    uptime: 'up time: how long the machine has been running',
    systemctl: '[system] [c]on[t]ro[l]: talks to systemd',
    journalctl: '[journal] [c]on[t]ro[l]: reads the systemd journal, the log',
    crontab: '[cron] [tab]le; cron comes from Chronos, Greek for time',
    ping: 'like the ping of a sonar: a signal that bounces back',
    curl: '[c]lient [URL]: talks to a URL',
    ssh: '[s]ecure [sh]ell',
    scp: '[s]ecure [c]o[p]y',
    rsync: '[r]emote [sync]: copies only what changed',
    ss: '[s]ocket [s]tatistics',
    lsof: '[l]i[s]t [o]pen [f]iles (network sockets are files too)',
    ip: '[i]nternet [p]rotocol: addresses, links, routes',
    dig: '[d]omain [i]nformation [g]roper',
    'ssh-keygen': '[ssh] [key] [gen]erator',
    'ssh-copy-id': 'copy your [id] (your public key) to a server',
    tar: '[t]ape [ar]chive: from the days of tape drives',
    zip: 'zip: packs and compresses',
    unzip: 'un-zip',
    gzip: '[G]NU [zip]',
    du: '[d]isk [u]sage',
    lsblk: '[l]i[s]t [bl]oc[k] devices (disks)',
    alias: 'another name for a command',
    source: 'read and run a file in this shell',
    time: 'time how long a command takes',
    watch: 'watch a command: run it again and again',
    tmux: '[t]erminal [mu]ltiple[x]er: many terminals in one',
    nc: '[n]et[c]at: cat for the network',
    jq: '[J]SON [q]uery',
    set: 'set shell options',
    hostname: 'the name of this host',
    ipconfig: '[IP] [config]uration',
    ifconfig: '[i]nter[f]ace [config]uration',
    netstat: '[net]work [stat]istics',
    networksetup: 'the network setup of macOS',
    host: 'look up a host',
    nslookup: '[n]ame [s]erver [lookup]: asks a DNS server',
    dscacheutil: '[d]irectory [s]ervice [cache] [util]ity (macOS)',
    wget: '[w]eb [get]',
    traceroute: 'trace the route: every hop on the way',
    mtr: '[m]y [tr]aceroute: traceroute and ping in one',
    arp: '[A]ddress [R]esolution [P]rotocol: which MAC address has this IP',
    tcpdump: 'dumps the packets ([TCP] and others) it sees',
    nmap: '[n]etwork [map]per',
    openssl: 'the [Open] [SSL] toolkit ([S]ecure [S]ockets [L]ayer, today TLS)',
    route: 'the routing table',
    iperf3: '[I]nternet [perf]ormance, version [3]',
    gcc: '[G]NU [C] [C]ompiler',
    gdb: '[G]NU [d]e[b]ugger',
    setw: '[set] a [w]indow option (tmux)',
    bind: '[bind] a key to a command (tmux)',
    '!!': 'bang bang: the last command again (! is "bang")',
    '<C-c>': 'Ctrl+C: [c]ancel the running program (it sends SIGINT)',
    '<C-r>': 'Ctrl+R: [r]everse search through your history',
    '<C-a>': 'Ctrl+A: to the start of the line ([a], the first letter)',
    '<C-e>': 'Ctrl+E: to the [e]nd of the line',
    '<C-u>': 'Ctrl+U: erase back to the start of the line',
    '<C-z>': 'Ctrl+Z: suspend the program (think zzz)',
    '<C-d>': 'Ctrl+D: end of input; on an empty line it closes the shell ([d]one)',
  };
  // subcommands and flags, per command: 'command token'
  const SUB = {
    'ls -l': '[l]ong format: permissions, owner, size, date', 'ls -a': '[a]ll, also the hidden dot files',
    'cd ..': '.. is the parent directory', 'cd ~': '~ is your home directory', 'cd -': '- is the directory you were in before',
    'rm -r': '[r]ecursive: the folder and everything in it', 'cp -r': '[r]ecursive: the folder and everything in it',
    'mkdir -p': '[p]arents: also makes the missing folders on the way',
    'head -n': '[n]umber of lines', 'tail -n': '[n]umber of lines', 'tail -f': '[f]ollow: keeps printing new lines',
    'grep -i': '[i]gnore case', 'grep -r': '[r]ecursive: every file in the folder', 'grep -n': 'line [n]umbers',
    'grep -v': 'in[v]ert: the lines that do NOT match', 'grep -c': '[c]ount the matching lines', 'grep -l': '[l]ist only the file names',
    'wc -l': '[l]ines',
    'find -name': 'by [name]', 'find -type': 'by [type]: d is directory, f is file', 'find -mtime': '[m]odification [time], in days',
    'find -size': 'by [size]', 'find -delete': 'delete what it found', 'find -exec': '[exec]ute a command on what it found',
    'uniq -c': '[c]ount how often each line came',
    'sort -n': '[n]umeric', 'sort -r': '[r]everse', 'sort -h': '[h]uman sizes like 2K and 1G',
    'cut -d': '[d]elimiter, the character between columns', 'cut -f': '[f]ield: which column',
    'sed -i': '[i]n place: changes the file itself',
    'chmod +x': '+e[x]ecutable: allowed to run', 'chmod -R': '[R]ecursive', 'chown -R': '[R]ecursive',
    'sudo -i': '[i]nteractive: a root login shell',
    'ps aux': '[a]ll users, [u]ser oriented format, also processes without a terminal (x)',
    'kill -9': 'signal 9 is SIGKILL: stop at once, no cleanup',
    'df -h': '[h]uman readable sizes', 'free -h': '[h]uman readable sizes', 'du -h': '[h]uman readable sizes',
    'du -s': '[s]ummary: one total per argument', 'du -a': '[a]ll files, not only folders',
    'uname -a': '[a]ll the information',
    'journalctl -u': 'the systemd [u]nit (service)', 'journalctl -f': '[f]ollow: new lines as they come',
    'crontab -e': '[e]dit your table',
    'ping -c': '[c]ount: how many pings',
    'curl -I': 'only the headers ([I]nfo, a HEAD request)', 'curl -O': 'save under the [O]riginal (remote) name',
    'curl -o': '[o]utput into this file', 'curl -i': '[i]nclude the headers', 'curl -v': '[v]erbose',
    'curl -L': 'follow the new [L]ocation (redirects)', 'curl -X': 'the request method (POST, PUT ...)',
    'curl -d': '[d]ata to send', 'curl -H': 'a [H]eader', 'curl -s': '[s]ilent', 'curl -w': '[w]rite out extra info',
    'ssh -p': '[p]ort', 'ssh -v': '[v]erbose', 'ssh -i': '[i]dentity: which key file', 'ssh -J': '[J]ump through this host first',
    'ssh -D': '[D]ynamic forwarding: a SOCKS proxy', 'ssh -L': '[L]ocal forwarding: a local port to the far side',
    'ssh -R': '[R]emote forwarding: a far port back to you',
    'rsync -a': '[a]rchive: keeps permissions, times and folders', 'rsync -v': '[v]erbose', 'rsync --delete': 'delete what is gone at the source',
    'ss -t': '[t]cp', 'ss -l': '[l]istening', 'ss -n': '[n]umeric, no name lookups', 'ss -p': '[p]rocesses',
    'lsof -i': '[i]nternet: network connections', 'lsof -n': '[n]o host names', 'lsof -P': 'no [P]ort names',
    'ssh-keygen -t': 'the key [t]ype',
    'tar -c': '[c]reate an archive', 'tar -x': 'e[x]tract', 'tar -t': '[t]able of contents: list it',
    'tar -z': 'g[z]ip compression', 'tar -f': 'the archive [f]ile', 'tar -v': '[v]erbose',
    'zip -r': '[r]ecursive',
    'watch -n': '[n]: every how many seconds',
    'tmux new': 'a [new] session', 'tmux new -s': '[s]ession name', 'tmux attach': '[attach] to a running session', 'tmux attach -t': '[t]arget session',
    'nc -z': '[z]ero I/O: only check if the port is open', 'nc -v': '[v]erbose', 'nc -l': '[l]isten',
    'dig +short': 'only the [short] answer', 'dig @': '@ the server to ask', 'dig -x': 'reverse lookup: address to name',
    'dig MX': '[M]ail e[X]changer records',
    'netstat -r': '[r]outes', 'netstat -n': '[n]umeric', 'netstat -a': '[a]ll sockets', 'netstat -p': '[p]rotocol',
    'ip a': '[a]ddress', 'set -e': '[e]xit on the first error', 'set -u': '[u]nset variables are errors',
    'set -o': 'an [o]ption by name; pipefail fails the pipe when any part fails',
    'awk -F': '[F]ield separator',
    'ipconfig getifaddr': '[get] the [i]nter[f]ace [addr]ess',
    'tcpdump -i': 'the [i]nterface', 'tcpdump -n': '[n]o name lookups', 'nmap -p': '[p]orts',
    'openssl s_client': 'an [SSL] [client]', 'route -n': '[n]umeric', 'iperf3 -c': '[c]lient mode',
    'dscacheutil -q': '[q]uery', 'dscacheutil -flushcache': 'flush (empty) the cache', 'arp -a': '[a]ll entries',
    'make install': 'the [install] target', 'make test': 'the [test] target',
    'gcc -Wall': '[W]arnings: [all] the common ones', 'gcc -Wextra': '[W]arnings: [extra] ones', 'gcc -o': 'the [o]utput file',
    'gcc -g': 'debu[g] info for the debugger', 'gcc -fsanitize': 'a [f]lag: [sanitize]rs catch memory bugs while it runs',
    // git: the subcommands, and their flags as 'git sub -x'
    'git init': '[init]ialize a new repository', 'git clone': '[clone]: a full copy of a repository',
    'git add': '[add] to the staging area (the next commit)', 'git commit': '[commit]: save a snapshot for good',
    'git commit -m': 'the [m]essage', 'git commit --amend': '[amend]: fix the last commit', 'git commit -a': '[a]ll changed files',
    'git status': 'the [status] of your files', 'git log': 'the [log] of commits', 'git log --oneline': 'one line per commit',
    'git diff': 'the [diff]erence', 'git branch': 'a [branch]: a line of work', 'git branch -d': '[d]elete', 'git branch -D': '[D]elete, even if not merged',
    'git switch': '[switch] to another branch', 'git switch -c': '[c]reate it first',
    'git merge': '[merge] another branch into this one', 'git rebase': '[re]-[base]: replay your commits on a new base',
    'git rebase -i': '[i]nteractive: edit the list of commits',
    'git fetch': '[fetch] from the remote, change nothing here', 'git pull': '[pull]: fetch and merge',
    'git push': '[push] your commits up', 'git push -u': 'set the [u]pstream: remember where to push',
    'git stash': '[stash]: put changes away for later', 'git reset': '[reset] the branch to another commit',
    'git reset --hard': '[hard]: the files too (changes are lost)', 'git reset --soft': '[soft]: keep the changes staged',
    'git restore': '[restore] a file', 'git revert': '[revert]: a new commit that undoes an old one',
    'git cherry-pick': '[cherry-pick]: take one commit, like picking one cherry',
    'git bisect': '[bisect]: cut in two, a binary search for the commit that broke it',
    'git blame': '[blame]: who changed each line, and when', 'git reflog': '[ref]erence [log]: where HEAD has been',
    'git tag': 'a [tag]: a fixed name for a commit', 'git remote': 'the [remote] repositories', 'git config': '[config]uration',
    'git show': '[show] one commit', 'git rm': '[r]e[m]ove', 'git mv': '[m]o[v]e', 'git clean': '[clean] up untracked files',
    'git clean -n': '[n]othing yet: a dry run', 'git clean -f': '[f]orce', 'git clean -d': '[d]irectories too',
    'git grep': '[grep] through the tracked files', 'git shortlog': 'a [short] [log] by author', 'git describe': '[describe] a commit by its nearest tag',
    'git archive': 'an [archive] (tar or zip) of a commit', 'git worktree': 'another [work]ing [tree] for a branch',
    'git submodule': 'a [sub]-[module]: a repository inside a repository', 'git gc': '[g]arbage [c]ollect',
    'git fsck': '[f]ile [s]ystem [c]hec[k]: check the object database', 'git cat-file': '[cat] an object [file] from .git',
    'git hash-object': '[hash] a file into an [object]', 'git ls-files': '[l]i[s]t the tracked [files]', 'git ls-tree': '[l]i[s]t a [tree] object',
    'git rev-parse': '[parse] a [rev]ision name into its hash', 'git rev-list': '[list] [rev]isions (commits)',
    'git merge-base': 'the common [base] of two branches', 'git show-ref': '[show] the [ref]erences',
    'git symbolic-ref': 'a [ref]erence that points to another one, like HEAD', 'git update-ref': '[update] a [ref]erence by hand',
    'git count-objects': '[count] the [objects] in .git',
    'git status -s': '[s]hort', 'git log -n': '[n]umber of commits', 'git log -p': 'with the [p]atch', 'git log --stat': '[stat]istics: files and lines',
    'git log --graph': 'draw the [graph]', 'git log --all': '[all] branches', 'git log --author': 'only this [author]', 'git log -S': 'the pickaxe: commits that change this [S]tring',
    'git log --since': 'only commits [since] then', 'git log --follow': '[follow] the file through renames', 'git log --pretty': 'a [pretty] format of your own',
    'git diff --staged': 'what is [staged]', 'git diff --cached': 'what is in the index ([cached])', 'git diff --name-only': 'only the file [name]s', 'git diff --stat': '[stat]istics',
    'git clone --depth': 'how many commits [deep]: 1 is only the last one', 'git config --global': '[global]: for all your repositories', 'git config --list': '[list] every setting',
    'git restore --staged': 'take it out of the [staged] area', 'git restore --source': 'from this [source] commit', 'git rm --cached': 'only from the index ([cached]), keep the file',
    'git commit --no-edit': 'keep the message, [no] [edit]', 'git commit --fixup': 'a [fixup] commit for later squashing',
    'git merge --continue': '[continue] after you fixed the conflicts', 'git merge --abort': '[abort]: back to before the merge',
    'git rebase --continue': '[continue] after a conflict', 'git rebase --abort': '[abort]: back to before', 'git rebase --autosquash': '[auto]matically [squash] the fixups',
    'git switch -': '- is the branch before', 'git branch -m': '[m]ove: rename', 'git branch -a': '[a]ll, the remote ones too', 'git branch -vv': '[v]ery [v]erbose: last commit and upstream',
    'git stash -u': '[u]ntracked files too', 'git stash push': '[push] onto the stash', 'git stash push -m': 'a [m]essage', 'git stash pop': '[pop] the top one off the stack',
    'git stash list': '[list] the stash', 'git stash apply': '[apply] but keep it on the stash', 'git remote -v': '[v]erbose: with urls', 'git remote add': '[add] a remote',
    'git push --force-with-lease': '[force], but only if your [lease] still holds: nobody pushed since your fetch', 'git push --tags': 'all the [tags]',
    'git pull --rebase': '[rebase] instead of a merge', 'git fetch --prune': '[prune]: cut off branches the remote deleted', 'git fetch -p': '[p]rune',
    'git tag -a': '[a]nnotated', 'git tag -m': 'the [m]essage', 'git add -p': '[p]atch: hunk by hunk', 'git add -A': '[A]ll changes',
    'git shortlog -s': '[s]ummary: counts only', 'git shortlog -n': 'sorted by [n]umber', 'git describe --tags': 'any [tags], not only annotated ones',
    'git cat-file -t': 'the [t]ype', 'git cat-file -p': '[p]retty print', 'git ls-files -s': '[s]tage info', 'git rev-list --count': '[count] them',
    'git count-objects -v': '[v]erbose', 'git count-objects -H': '[H]uman sizes', 'git archive -o': '[o]utput file', 'git submodule update': '[update] the submodules',
    'git submodule update --init': '[init]ialize them first', 'git worktree add': '[add] a worktree', 'git bisect start': '[start] the search',
    'git bisect bad': 'this commit is [bad]', 'git bisect good': 'this one was [good]', 'git bisect reset': '[reset]: back where you were',
    'tmux ls': '[l]i[s]t the sessions', 'tmux kill-session': '[kill] a [session]', 'tmux kill-session -t': 'the [t]arget', 'tmux kill-session -a': '[a]ll the others',
    'tmux kill-server': '[kill] the [server] and every session', 'tmux new -d': '[d]etached', 'tmux new -A': '[A]ttach if it exists', 'tmux new -c': 'the start dire[c]tory',
    'tmux switch': '[switch] the client to another session', 'tmux switch -t': 'the [t]arget', 'tmux rename-session': '[rename] a [session]', 'tmux rename-session -t': 'the [t]arget',
    'tmux split-window': '[split] the [window] (the pane)', 'tmux split-window -h': '[h]orizontally: side by side', 'tmux split-window -v': '[v]ertically: one above the other',
    'tmux new-window': 'a [new] [window]', 'tmux new-window -n': 'its [n]ame', 'tmux send-keys': '[send] [keys] to a pane', 'tmux send-keys -t': 'the [t]arget',
    'tmux select-pane': '[select] a [pane]', 'tmux select-pane -t': 'the [t]arget', 'tmux resize-pane': '[resize] the [pane]', 'tmux resize-pane -D': '[D]own',
    'tmux capture-pane': '[capture] what the [pane] shows', 'tmux capture-pane -p': '[p]rint it', 'tmux capture-pane -S': 'the [S]tart line',
    'tmux show-buffer': '[show] the paste [buffer]', 'tmux save-buffer': '[save] the [buffer] to a file', 'tmux source-file': '[source] a config [file]',
    'tmux list-panes': '[list] the [panes]', 'tmux display': '[display] a message', 'tmux display -p': '[p]rint it to the shell', 'tmux rename-window': '[rename] a [window]',
    'tmux rename-window -t': 'the [t]arget', 'tmux setw': '[set] a [w]indow option', 'set mouse': 'the [mouse]', 'set prefix': 'the [prefix] key',
    'tmux bind': '[bind] a key', 'setw -g': '[g]lobal: for every window', 'set -g': '[g]lobal: for every session',
    'bind source-file': '[source] a [file]: read its commands again', 'setw mode-keys': 'the keys of copy [mode]', 'tmux set': '[set] an option', 'tmux setw': '[set] a [w]indow option',
  };
  // tmux: Ctrl+B is the prefix, then one key
  const TMUX = {
    '<C-b>': 'the prefix: every tmux key starts with Ctrl+B (screen, the older tool, already had Ctrl+A)',
    c: '[c]reate a window', d: '[d]etach', n: '[n]ext window', p: '[p]revious window', w: 'list the [w]indows', s: 'list the [s]essions',
    x: 'close the pane (x as in a close button)', z: '[z]oom the pane', q: '[q]uery: show the pane numbers', l: '[l]ast window',
    o: '[o]ther pane', '[': '[ opens copy mode (scroll back)', ']': '] pastes', ',': 'rename the window', '$': 'rename the session',
    '&': 'kill the window', '!': 'break the pane out into its own window', ':': 'the command prompt, like : in vim',
    '?': '? lists the keys (help)', '%': 'split left and right (% looks like two halves side by side)',
    '"': 'split top and bottom', '<Space>': 'the next layout', '{': 'swap the pane with the previous one', '1': 'window number 1',
  };
  // vim keys
  const VOP = { d: '[d]elete', c: '[c]hange', y: '[y]ank (copy)', gU: '[U]ppercase', gu: 'lowercase', '>': 'shift right', '<': 'shift left',
    '=': 're-indent', gq: 'format (wrap) the text', gc: '[c]omment' };
  const VOBJ = { w: '[w]ord', W: '[W]ORD (with punctuation)', s: '[s]entence', p: '[p]aragraph', t: '[t]ag (HTML)', '(': 'the ( ) block',
    ')': 'the ( ) block', b: '( ) [b]lock', '{': 'the { } block', '}': 'the { } block', B: '{ } [B]lock', '[': 'the square bracket block', ']': 'the square bracket block',
    '"': 'the "quoted" text', "'": "the 'quoted' text", '`': 'the `quoted` text', '<': 'the < > block' };
  const VK = {
    i: '[i]nsert before the cursor', a: '[a]ppend after the cursor', I: '[I]nsert at the start of the line', A: '[A]ppend at the end of the line',
    o: '[o]pen a new line below', O: '[O]pen a new line above', h: 'left', j: 'down', k: 'up', l: 'right',
    w: 'next [w]ord', W: 'next [W]ORD', b: '[b]ack a word', e: '[e]nd of the word', ge: '[g]o back to the [e]nd of the last word',
    '0': 'column zero', '^': 'first character of the text (^ is "start" in a regex)', $: 'end of the line ($ is "end" in a regex)',
    gg: '[g]o to the top', G: '[G]o to the end (with a number: to that line)', x: 'cross out (x) the character', X: 'cross out the character before',
    p: '[p]ut after', P: '[P]ut before', u: '[u]ndo', U: '[U]ndo the whole line', '<C-r>': '[r]edo', '.': 'repeat the last change',
    r: '[r]eplace one character', R: '[R]eplace mode', J: '[J]oin the next line onto this one', D: '[D]elete to the end of the line',
    C: '[C]hange to the end of the line', s: '[s]ubstitute the character', S: '[S]ubstitute the line',
    f: '[f]ind a character on the line', F: '[F]ind backward', t: '[t]ill: to just before the character', T: '[T]ill backward',
    ';': 'repeat the find', ',': 'repeat the find backward', '/': 'search forward', '?': 'search backward', n: '[n]ext match', N: 'previous match',
    '*': 'search the word under the cursor', '#': 'search the word under the cursor backward', '%': 'jump to the matching bracket',
    '{': 'back a paragraph', '}': 'forward a paragraph', '<C-d>': 'half a page [d]own', '<C-u>': 'half a page [u]p',
    '<C-f>': 'a page [f]orward', '<C-b>': 'a page [b]ack', zz: 'z is the view: center this line', zt: 'z view: this line to the [t]op',
    zb: 'z view: this line to the [b]ottom', H: '[H]igh: top of the screen', M: '[M]iddle of the screen', L: '[L]ow: bottom of the screen',
    '<C-o>': 'jump back to an [o]lder position', gi: '[g]o back to where you last [i]nserted', '~': 'toggle the case',
    '>>': 'shift the line right', '<<': 'shift the line left', '==': 're-indent the line', '<C-a>': '[a]dd one to the number',
    '<C-x>': 'subtract one from the number', gn: '[g]o to the [n]ext match and select it', v: '[v]isual mode', V: '[V]isual line mode',
    '<C-v>': '[v]isual block mode', gv: '[g]o back to the last [v]isual selection', ZZ: 'save and close', ZQ: '[Q]uit without saving',
    q: 'record a macro', '@': 'play a macro', '@@': 'play the last macro again', '@:': 'repeat the last : command', m: '[m]ark this spot',
    "'": 'jump to the line of a mark', '`': 'jump to the exact spot of a mark', '``': 'jump back to where you were',
    K: 'look up the [K]eyword under the cursor', gd: '[g]o to the [d]efinition', gf: '[g]o to the [f]ile under the cursor',
    gx: '[g]o and open the link (e[x]ecute)', gcc: '[c]omment the line', gt: '[g]o to the next [t]ab', gT: '[g]o to the previous [T]ab',
    gO: '[g]o to the [O]utline', grn: 'LSP: re[n]ame', gra: 'LSP: code [a]ction', grr: 'LSP: [r]eferences', gri: 'LSP: [i]mplementation',
    grt: 'LSP: [t]ype definition', '<C-s>': 'LSP: [s]ignature help', ']d': 'next [d]iagnostic', '[d': 'previous [d]iagnostic',
    ']b': 'next [b]uffer', '[b': 'previous [b]uffer', ']q': 'next [q]uickfix entry', '[q': 'previous [q]uickfix entry',
    ']<Space>': 'a blank line below', '[<Space>': 'a blank line above', zc: 'z fold: [c]lose', zo: 'z fold: [o]pen',
    zM: 'z fold: close all ([M]ore folding)', zR: 'z fold: open all ([R]educe folding)', '&': 'repeat the last :s on this line',
    'q:': 'the window of your : commands', '<Esc>': 'escape back to normal mode', '"': 'a register (a named clipboard)',
  };
  const VREG = { '+': 'the system clipboard', '0': 'the last yank', _: 'the black hole: delete without copying' };
  const VEX = {
    w: '[w]rite (save)', q: '[q]uit', wq: '[w]rite and [q]uit', 'q!': '[q]uit, ! means: no matter what', wa: '[w]rite [a]ll', qa: '[q]uit [a]ll',
    e: '[e]dit a file', 'e!': '[e]dit again, ! drops your changes', bn: '[b]uffer [n]ext', bp: '[b]uffer [p]revious', bd: '[b]uffer [d]elete',
    ls: '[l]i[s]t the buffers', b: 'go to [b]uffer', 'b#': '[b]uffer: # is the one before', vs: '[v]ertical [s]plit', sp: '[sp]lit',
    only: '[only] this window', tabnew: 'a [new] [tab]', noh: '[no] [h]ighlight', s: '[s]ubstitute', g: '[g]lobal: on every matching line',
    v: 'the in[v]erse of :g: on every line that does NOT match', sort: '[sort] the lines', reg: 'the [reg]isters', norm: 'run [norm]al mode keys',
    cdo: '[do] it on every entry of the quickfi[c] list', earlier: 'go back in time', checkhealth: '[check] the [health] of nvim',
    terminal: 'a [terminal] inside nvim', Inspect: '[Inspect] the highlight under the cursor', InspectTree: '[Inspect] the syntax [tree]',
  };
  // C names
  const CW = {
    include: '#[include]: paste that file in here', define: '#[define]: a name the preprocessor replaces', ifndef: '#[if] [n]ot [def]ined',
    endif: '#[endif]: end of the #if', 'stdio.h': '[st]an[d]ard [i]nput/[o]utput [h]eader', 'stdlib.h': '[st]an[d]ard [lib]rary [h]eader',
    'string.h': 'the [string] functions [h]eader', int: '[int]eger', char: '[char]acter', double: '[double] precision floating point',
    long: 'a [long] integer', unsigned: 'no sign: never negative', const: '[const]ant: cannot change', void: 'nothing: no value',
    size_t: '[size] [t]ype: for sizes and counts', uint8_t: '[u]nsigned [int]eger, [8] bits, _[t] for type', static: 'stays: one copy, only in this file',
    struct: '[struct]ure: fields together', typedef: '[type] [def]inition: a new name for a type', enum: '[enum]eration: named numbers',
    sizeof: 'the [size] [of] a type, in bytes', main: 'where the program starts', printf: '[print] [f]ormatted',
    puts: '[put] a [s]tring, with a new line', snprintf: '[s]tring [print] [f]ormatted, at most [n] bytes', fprintf: '[f]ile [print] [f]ormatted',
    strlen: '[str]ing [len]gth', strcmp: '[str]ing [c]o[mp]are', strdup: '[str]ing [dup]licate', memset: '[mem]ory [set]: fill bytes',
    memcpy: '[mem]ory [c]o[py]', malloc: '[m]emory [alloc]ate', calloc: '[c]leared [alloc]ation: memory set to zero', realloc: '[re]-[alloc]ate: grow or shrink',
    free: '[free] the memory again', fopen: '[f]ile [open]', fclose: '[f]ile [close]', fgets: '[f]ile [get] [s]tring: one line',
    perror: '[p]rint the [error] of the last call', atoi: '[A]SCII [to] [i]nteger', qsort: '[q]uick [sort]', getchar: '[get] one [char]acter',
    EOF: '[E]nd [O]f [F]ile', NULL: 'the null pointer: points nowhere', argc: '[arg]ument [c]ount', argv: '[arg]ument [v]ector (array)',
    stderr: '[st]an[d]ard [err]or', FILE: 'a [FILE] handle', assert: '[assert]: stop if this is false', goto: '[go] [to] a label',
    '%d': '%[d]: a [d]ecimal integer', '%f': '%[f]: a [f]loating point number', '%s': '%[s]: a [s]tring', '%zu': '%[z][u]: a si[z]e_t, [u]nsigned',
    '->': 'the arrow: a field through a pointer', gcc: '[G]NU [C] [C]ompiler', gdb: '[G]NU [d]e[b]ugger',
  };

  function shell(keys) {
    const out = [], toks = keys.match(/'[^']*'|"[^"]*"|\S+/g) || [];
    let cmd = null, fresh = true;
    const add = (k, m) => { if (m && !out.some(x => x[0] === k)) out.push([k, m]); };
    const WRAP = new Set(['sudo', 'xargs', 'time', 'watch', 'nohup']);
    for (const t of toks) {
      if (/^(\||&&|\|\||;|&|>|>>|2>|2>&1)$/.test(t)) { fresh = true; cmd = null; continue; }
      if ((fresh || (cmd && WRAP.has(cmd))) && CMD[t]) { add(t, CMD[t]); cmd = t; fresh = false; continue; }
      if (fresh && t.startsWith('./')) { add('./', '. is this folder: ./app runs the program right here'); cmd = t; fresh = false; continue; }
      if (fresh) { if (!/^[A-Z_]+=/.test(t)) { cmd = t; fresh = false; } continue; }
      if (!cmd) continue;
      const ex = SUB[cmd + ' ' + t];
      if (ex) { add(t, ex); if (!t.startsWith('-')) cmd = cmd + ' ' + t; continue; }
      const flag = t.split('=')[0];
      if (flag !== t && SUB[cmd + ' ' + flag]) { add(flag, SUB[cmd + ' ' + flag]); continue; }
      if (/^-[A-Za-z]{2,}$/.test(t)) { for (const ch of t.slice(1)) add('-' + ch, SUB[cmd + ' -' + ch]); continue; }
      if (t[0] === '@') { add('@', SUB[cmd + ' @']); continue; }
      if (cmd === 'bind' && SUB['bind ' + t]) { add(t, SUB['bind ' + t]); continue; }
      if (cmd === 'chmod' && /^[0-7]{3}$/.test(t)) add(t, 'owner, group, others; each digit adds up 4 read, 2 write, 1 execute');
    }
    return out;
  }
  function tmux(keys) {
    const out = [];
    const m = keys.match(/^<C-b>(.*)$/);
    if (!m) return shell(keys);
    out.push(['C-b', TMUX['<C-b>']]);
    if (TMUX[m[1]]) out.push([m[1] === '<Space>' ? 'Space' : m[1], TMUX[m[1]]]);
    return out;
  }
  function vimEx(keys) {
    const out = [];
    let s = keys.replace(/<CR>$/, '').slice(1);
    if (s[0] === '%') { out.push(['%', 'every line of the file']); s = s.slice(1); }
    const name = (s.match(/^[A-Za-z]+[!#]?/) || [''])[0];
    if (VEX[name]) out.push([':' + name, VEX[name]]);
    else if (VEX[name.replace(/\d+$/, '')]) out.push([':' + name.replace(/\d+$/, ''), VEX[name.replace(/\d+$/, '')]]);
    const fl = name === 's' && s.match(/\/([gci]+)$/);
    if (fl) for (const ch of fl[1]) out.push([ch, { g: '[g]lobal: every match on the line, not only the first', c: '[c]onfirm each one', i: '[i]gnore case' }[ch]]);
    return out;
  }
  function vim(keys, ctx) {
    if (/^:/.test(keys)) return vimEx(keys);
    if (ctx === 'visual' && keys === 'o') return [['o', 'the [o]ther end of the selection']];
    const out = [], toks = keys.match(/<[^>]+>|./g) || [];
    let i = 0, op = false;
    const add = (k, m) => { if (m) out.push([k, m]); };
    const two = () => toks.slice(i, i + 2).join(''), three = () => toks.slice(i, i + 3).join('');
    while (i < toks.length) {
      const t = toks[i];
      if (/^[1-9]$/.test(t) || (t === '0' && /^\d/.test(toks[i - 1] || ''))) { let n = ''; while (/^\d$/.test(toks[i] || '')) n += toks[i++]; add(n, n + ' times'); continue; }
      if (t === '"' && toks[i + 1]) { const r = toks[i + 1]; add('"' + r, VREG[r] || 'register ' + r + ': your own named clipboard'); i += 2; continue; }
      if (/^[fFtTrqm'`@]$/.test(t) && toks[i + 1] && !VK[two()]) {
        add(t, VK[t]); const ch = toks[i + 1];
        add(ch, /[qm'`@]/.test(t) ? 'the name ' + ch : 'the character ' + ch); i += 2; continue;
      }
      if (op && (t === 'i' || t === 'a') && toks[i + 1]) {
        add(t, t === 'i' ? '[i]nner: without the edges' : '[a]round: with the edges'); add(toks[i + 1], VOBJ[toks[i + 1]]); i += 2; op = false; continue;
      }
      if (op && t === toks[i - 1] && !(two().length === 2 && VOP[two()])) { add(t, 'twice: the whole line'); i++; op = false; continue; }
      if (op && t === 'g' && toks[i + 1] === 'n') { add('gn', VK.gn); i += 2; op = false; continue; }
      const k3 = three(), k2 = two();
      if (VK[k3] && k3.length > 2) { add(k3, VK[k3]); i += 3; continue; }
      if (VOP[k2] && k2.length === 2) { add(k2, VOP[k2]); i += 2; op = true; continue; }
      if (VK[k2] && k2.length === 2 && !(VOP[t] && !op)) { add(k2, VK[k2]); i += 2; op = false; continue; }
      if (VOP[t] && !op) { add(t, VOP[t]); i++; op = true; continue; }
      add(t, VK[t]); i++; op = false;
    }
    return out;
  }
  function c(keys) {
    const out = [], seen = new Set();
    for (const t of keys.match(/#\w+|\b\w+\.h\b|%z?[duifs]|->|\b[A-Za-z_]\w*\b/g) || []) {
      const k = t.replace(/^#/, '');
      const m = CW[t] || CW[k];
      if (m && !seen.has(k)) { seen.add(k); out.push([t, m]); }
    }
    return out;
  }
  window.nameHints = function (card) {
    if (!card || !card.keys) return [];
    const k = String(card.keys).trim();
    try {
      if (card.deck === 'nvim') return vim(k, card.ctx);
      if (card.deck === 'tmux') return tmux(k);
      if (card.deck === 'c') return /^(gcc|gdb|\.\/)/.test(k) ? shell(k) : c(k);
      return shell(k);
    } catch (e) {
      return [];
    }
  };
  // [x] marks the letters of the name: they are shown bold
  function marked(text) {
    const box = document.createElement('span');
    String(text).split(/(\[[^\]]+\])/).forEach(part => {
      if (!part) return;
      if (part[0] === '[' && part.length > 2 && part[part.length - 1] === ']') {
        const b = document.createElement('b');
        b.textContent = part.slice(1, -1);
        box.appendChild(b);
      } else box.appendChild(document.createTextNode(part));
    });
    return box;
  }
  // the block: "why the name", one row per piece
  window.nameEl = function (card, cls) {
    const rows = window.nameHints(card);
    if (!rows.length) return null;
    const box = document.createElement('div');
    box.className = 'why-name' + (cls ? ' ' + cls : '');
    const h = document.createElement('div');
    h.className = 'why-name-h';
    h.textContent = 'Why the name';
    box.appendChild(h);
    for (const [k, m] of rows) {
      const row = document.createElement('div');
      const code = document.createElement('code');
      code.textContent = k;
      row.append(code, marked(m));
      box.appendChild(row);
    }
    return box;
  };
})();
