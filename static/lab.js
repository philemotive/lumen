// lab cards: tasks for your real terminal, editor and keyboard, a step past what you know.
// { id, t: topic, lvl: 1-6, title, tasks: [...], hints: [...] (never the solution), how: the right way,
//   drill: optional [mode, options] to open a matching drill }.  `backticks` become code.
(() => {
const C = (t, id, lvl, title, tasks, hints, how, drill) => ({ id: t + '-' + id, t, lvl, title, tasks, hints, how, drill });
window.TA_LAB = [
  /* ---------------------------------------------------------------- nvim */
  C('nvim', 'getout', 1, 'Get in, get out', [
    'Open a new file with `nvim scratch.txt`.',
    'Write three lines of anything in insert mode.',
    'Save the file without leaving nvim. Then leave.',
    'Open it again, change a line, and leave without saving the change.',
  ], [
    'Everything that starts with a colon is a command for the whole file: write, quit, and so on.',
    'If nvim refuses to quit, it is protecting unsaved changes. There is a way to tell it you mean it.',
  ], '`i` enters insert mode, `<Esc>` leaves it. `:w` writes the file, `:q` quits, `:wq` (or `ZZ`) does both. `:q!` quits and throws away changes, `:e!` reloads the file from disk without quitting.\nThe habit to build: `<Esc>` is the way home. Whenever you are unsure what mode you are in, press it.'),
  C('nvim', 'hjkl', 1, 'Hands off the arrows', [
    'Open any file with 50 or more lines.',
    'For five minutes, move only with `h j k l`. No arrow keys, no mouse.',
    'Use counts: get to a line 7 below in one move, then back up 3.',
    'Jump to the first line and the last line of the file.',
  ], [
    'A number in front of a motion repeats it.',
    'The jumps to the top and bottom are two keys: one doubled, one capital.',
    '`:set relativenumber` shows how far every line is from the cursor.',
  ], '`7j` moves 7 lines down, `3k` 3 up. `gg` goes to the first line, `G` to the last, `42G` (or `:42`) to line 42.\nWith `:set number relativenumber` every line shows its distance, so a jump is a glance and two keys. Put it in your config once you like it.'),
  C('nvim', 'words', 2, 'Word hopping', [
    'On a line of code like `result = parse(config.path, 3)`, move word by word with `w` and back with `b`.',
    'Now try the capital versions `W` and `B` on the same line. Count how many stops each one makes.',
    'Jump to the first non-blank character of an indented line, and to its end.',
    'Land on the end of a word instead of its start.',
  ], [
    'Lowercase word motions stop at punctuation, uppercase ones only at spaces.',
    'The start of the line has two keys: one goes to column 0, one skips the indentation.',
  ], '`w` / `b` move by words where punctuation counts as its own word, `W` / `B` by WORDS separated only by whitespace: on `config.path,` `w` stops three times, `W` once. `e` goes to the end of a word.\n`0` goes to column 0, `^` to the first non-blank character, `$` to the end of the line. In code, `^` is almost always the one you want.'),
  C('nvim', 'dot', 2, 'The dot command', [
    'Make a file with six lines that each start with `var` (for example `var a = 1;`).',
    'Change the first `var` to `let` with a single change command.',
    'Change the other five without typing `let` again.',
    'Count your keys. Then do it again in fewer.',
  ], [
    'One key repeats the last change, whatever it was.',
    'Move to the next place first, then repeat. Searching is a fast way to move.',
    'A change that starts at the cursor and covers one word is `c` plus a motion.',
  ], 'On the first `var`: `cwlet<Esc>`. Then `j0.` on each line, or better: search for `var` with `/var<CR>` and use `n.` for each of the rest: next match, repeat.\nThe pro version: `/var<CR>` then `cgnlet<Esc>`, then just `.` `.` `.`: `gn` selects the next match, so the dot command moves and changes at once.\nThe lesson: make your change repeatable, then let `.` do the work.'),
  C('nvim', 'find', 3, 'Find on the line', [
    'On `call(alpha, beta, gamma)`, put the cursor on the `c` and jump to the first comma with one motion.',
    'Jump to the next comma without typing the comma again.',
    'Delete from the cursor up to (but not including) the next comma.',
    'Change everything up to the closing parenthesis.',
  ], [
    'One key finds a character, another stops just before it.',
    'There is a key that repeats the last find, and one that repeats it backwards.',
    'Finds are motions, so they work after `d` and `c`.',
  ], '`f,` jumps onto the next comma, `t,` stops just before it. `;` repeats the find, `,` repeats it backwards. `F` and `T` search to the left.\n`dt,` deletes up to the comma, `ct)` changes everything up to the closing parenthesis. This is the everyday precision tool: no counting characters.'),
  C('nvim', 'search', 3, 'Search and replace', [
    'In a file of code, search for a variable name and step through every match, forwards and back.',
    'Put the cursor on another word and search for it without typing it.',
    'Replace `foo` with `bar` on the current line only, every occurrence.',
    'Replace it in the whole file, but confirm each one.',
  ], [
    'After a search, two keys move to the next and previous match.',
    'One key searches for the word under the cursor.',
    'The substitute command takes a range in front: nothing is the current line, one symbol is the whole file.',
  ], '`/name<CR>` searches, `n` / `N` go to the next / previous match, `*` searches for the word under the cursor (`#` backwards).\n`:s/foo/bar/g` replaces on the current line (`g` = every match, not just the first). `:%s/foo/bar/gc` does the whole file and asks each time: `y` yes, `n` no, `a` all, `q` quit.\nTip: search first with `/foo`, then `:%s//bar/g` reuses the last search pattern.'),
  C('nvim', 'undo', 3, 'Time travel', [
    'Make five separate edits in a file.',
    'Undo three of them, then redo one.',
    'Go back to how the file was one minute ago with a single command.',
    'Then come forward again.',
  ], [
    'Undo is a single letter; redo needs control.',
    'nvim can undo by time, not only by step. The commands sound like the words for earlier and later.',
  ], '`u` undoes, `<C-r>` redoes. `:earlier 1m` jumps to the state of one minute ago, `:later 1m` comes back (also `10s`, `1h`, or `:earlier 1f` for the last save).\nEvery `<Esc>` ends an undo step, so leaving insert mode often keeps undo fine-grained.'),
  C('nvim', 'objects', 4, 'Text objects', [
    'In `print("hello world")`, with the cursor anywhere on `world`, replace the text inside the quotes in one command.',
    'Delete the parentheses together with what is inside.',
    'In a function with a `{ }` body, copy everything inside the braces.',
    'Change one whole word including the space after it, from the middle of the word.',
  ], [
    'Text objects come after an operator: `i` means inside, `a` means around.',
    'The object is named by its delimiter: a quote, a bracket, `w` for word.',
  ], '`ci"` changes inside the quotes, `da(` deletes the parentheses and their content, `yi{` yanks the inside of the braces, `daw` deletes a word and its trailing space. `cit` changes inside an HTML tag.\nThey work from anywhere inside the object, and for quotes even from before them on the same line. Operator + object is the core of the vim language: learn the objects and every operator works with them.', ['nvim', { set: 'grammar', count: 10, show: false }]),
  C('nvim', 'block', 4, 'Visual block', [
    'Add `// ` in front of five lines at once.',
    'Add a `;` at the end of five lines of different lengths at once.',
    'Indent a whole paragraph by one level with one command, without selecting it first.',
  ], [
    'Block selection uses control plus the visual key. Insert in a block with a capital letter.',
    'To reach the end of uneven lines in a block, use the end-of-line motion inside the block.',
    'The indent operator takes a text object, like any other operator.',
  ], 'Comment: `<C-v>` then `4j` to select the column, `I// <Esc>`: the text appears on every line when you press escape.\nAppend: `<C-v>4j$A;<Esc>`: `$` makes the block reach every line end.\nIndent: `>ip` indents the inner paragraph (`<ip` outdents, `=ip` reindents). In nvim 0.10+, `gcc` comments a line and `gcip` a paragraph.'),
  C('nvim', 'buffers', 4, 'Splits and buffers', [
    'Open two files and show them side by side in one nvim.',
    'Move the cursor between the two windows, then close one window.',
    'List the open buffers and switch to another one by number.',
    'Close a buffer without leaving nvim.',
  ], [
    'Vertical split has a two-letter command. It takes a file name.',
    'Window commands start with control-w.',
    'Buffers are the open files; windows are only views on them.',
  ], '`:vs other.txt` splits vertically (`:sp` horizontally). `<C-w>h` / `<C-w>l` move left / right, `<C-w>w` cycles, `:q` or `<C-w>c` closes a window, `:only` keeps just the current one.\n`:ls` lists buffers, `:b2` switches to buffer 2 (`:b part-of-name` works too), `:bn` / `:bp` next and previous, `:bd` closes the buffer.\nA window closing never closes the file: the buffer stays until you `:bd` it.'),
  C('nvim', 'macro', 5, 'Your first macro', [
    'Make a list of ten words, one per line.',
    'Turn the first line into `"word",` and record what you do as a macro.',
    'Run the macro on the next line, then on all the rest at once.',
  ], [
    'Recording starts with `q` and a register letter, and ends with `q`.',
    'A macro is reliable when it starts from a known position and ends where the next run should start.',
    'Macros take a count, like motions.',
  ], '`qa` starts recording into register `a`. Then `0i"<Esc>A",<Esc>j` and `q` to stop: start of line, insert a quote, append `",`, move down. That last `j` makes it chainable.\n`@a` runs it once, `@@` repeats the last macro, `8@a` runs it eight times. For a selection: `:\'<,\'>normal @a` runs it on every selected line.\nRule of thumb: begin with `0` or `^`, end with a motion to the next target.'),
  C('nvim', 'registers', 5, 'Registers', [
    'Yank a line into a named register, then add a second line to the same register.',
    'Paste the register somewhere else.',
    'Yank a line, then delete another line, then paste the line you yanked (not the one you deleted).',
    'Copy a line to the system clipboard and paste it in another program.',
  ], [
    'Named registers are letters with a quote in front. A capital letter appends.',
    'There is a register that only holds the last yank, never deletes.',
    'Look at all registers with one command.',
  ], '`"ayy` yanks into `a`, `"Ayy` appends to it, `"ap` pastes it. `"0p` pastes the last yank even after deletes, because deletes go to `"1` and the unnamed register. `"+y` / `"+p` use the system clipboard. `:reg` shows everything.\nIn insert mode, `<C-r>a` inserts register `a`.'),
  C('nvim', 'marks', 5, 'Marks and jumps', [
    'Set a mark on a line, go far away, and come back to the exact line.',
    'Come back to the exact character instead.',
    'Jump back to where you were before your last big jump, and forward again.',
    'List your marks.',
  ], [
    'A mark is `m` plus a letter. There are two ways back: one goes to the line, one to the column.',
    'nvim keeps a jump list with its own back and forward keys.',
  ], '`ma` sets mark `a`. `\'a` jumps to its line, `` `a `` to the exact position. `\'\'` returns to where you jumped from. `<C-o>` walks back through the jump list, `<C-i>` forward. `:marks` lists them.\nCapital marks (`mA`) work across files: a bookmark for your config or notes.'),
  C('nvim', 'global', 5, 'Global commands', [
    'In a file with some lines containing TODO, delete all of those lines with one command.',
    'Undo, then keep only the lines that contain `error`.',
    'Append ` // checked` to every line that starts with `func`.',
  ], [
    'There is an ex command that runs another command on every line that matches a pattern.',
    'It has an inverted twin for the lines that do not match.',
    'Normal-mode keys can be run from the command line.',
  ], '`:g/TODO/d` deletes every matching line. `:v/error/d` (or `:g!/error/d`) deletes the lines that do not match, keeping only the errors. `:g/^func/normal A // checked` runs normal-mode keys on each match.\n`:g` is "for every line matching": combine it with `d`, `m0` (reverse a file: `:g/^/m0`), `normal` and `s`.'),
  C('nvim', 'lsp', 6, 'Let the language server work', [
    'Open a project file where your language server is running (check with `:checkhealth vim.lsp`).',
    'Jump to the definition of a function under the cursor and back.',
    'List all references to it.',
    'Rename the symbol across the project, then look at the diagnostics and jump between them.',
  ], [
    'nvim 0.11 ships default keymaps for the language server that start with `gr`.',
    'Hover documentation is a single capital letter.',
    'Diagnostics have bracket motions, like many next / previous pairs.',
  ], 'Definition: `<C-]>` (with LSP attached it uses the server; `gd` is a simpler built-in jump). Back with `<C-o>`.\nIn nvim 0.11+: `grr` references, `grn` rename, `gra` code action, `gri` implementation, `gO` document symbols, `K` hover. `]d` / `[d` jump to the next / previous diagnostic, `<C-w>d` shows it in a float.\nIf nothing happens, no server is attached: `:checkhealth vim.lsp` tells you why.'),
  C('nvim', 'subst', 6, 'Substitute like a pro', [
    'In lines like `width = 10`, swap both sides to `10 = width` for the whole file with one command.',
    'Wrap every number in a selection with brackets, using the matched text in the replacement.',
    'Do a replacement only inside a visual selection.',
  ], [
    'Very magic mode (`\\v`) lets you write groups without backslashes.',
    'Groups are reused in the replacement by number; the whole match has its own symbol.',
    'A selection gives the command line a range automatically.',
  ], 'Swap: `:%s/\\v(\\w+)\\s*\\=\\s*(\\w+)/\\2 = \\1/`. `\\v` makes `( )` and `+` special without escapes, `\\1` and `\\2` are the groups.\nWrap: select, then `:\'<,\'>s/\\v\\d+/[&]/g`: `&` is the whole match.\nAny `:s` after a visual selection gets `\'<,\'>` as its range. Add `c` to confirm, and `:s` with an empty pattern reuses your last search.'),

  /* ---------------------------------------------------------------- linux */
  C('linux', 'where', 1, 'Where am I', [
    'Print the directory you are in.',
    'List everything in your home directory, including hidden files, with sizes and dates.',
    'Go into a subdirectory, then back to where you just were with a two-character argument.',
    'Go home from anywhere with the shortest command you can.',
  ], [
    'Three letters print the working directory.',
    'Two flags for the listing: one for long format, one for all files.',
    '`cd` has a special argument that means "the last directory".',
  ], '`pwd` prints where you are. `ls -la` lists all files (`-a`, hidden ones start with a dot) in long format (`-l`): permissions, owner, size, date. `ls -lah` adds human-readable sizes.\n`cd -` goes back to the previous directory, `cd` alone or `cd ~` goes home, `cd ..` goes up one level.'),
  C('linux', 'playground', 1, 'Make a playground', [
    'Create `~/play/a`, `~/play/b` and `~/play/c` with one command.',
    'Create three empty files in `a`, copy one to `b` and move another to `c`.',
    'Copy the whole directory `a` to `a-backup`.',
    'Delete `~/play` with everything in it. Check it is gone.',
  ], [
    'mkdir has a flag that creates parent directories as needed. The shell can expand `{x,y,z}` into three words.',
    'Copying a directory needs a recursive flag; so does deleting one.',
  ], '`mkdir -p ~/play/{a,b,c}`: `-p` creates parents, braces expand to three paths. `touch ~/play/a/{one,two,three}.txt` makes the files. `cp ~/play/a/one.txt ~/play/b/` copies, `mv ~/play/a/two.txt ~/play/c/` moves. `cp -r ~/play/a ~/play/a-backup` copies a directory.\n`rm -r ~/play` deletes recursively. There is no bin: check with `ls` before you press enter on any `rm -r`.'),
  C('linux', 'read', 2, 'Read without opening', [
    'Show the first 15 lines of a long file, then the last 15.',
    'Open a big file in a pager, search for a word in it, jump to the end, and quit.',
    'Follow a file as it grows (try `ping localhost > ping.log` in another terminal, then watch `ping.log`).',
  ], [
    'Two commands named after the two ends of a file. Both take a line count.',
    'The pager uses the same search key as vim.',
    'One of the two "end" commands has a flag that keeps watching.',
  ], '`head -n 15 file` and `tail -n 15 file`. `less file` pages through it: `/word` searches, `n` next match, `G` end, `g` start, `q` quits.\n`tail -f ping.log` follows the file live; `<C-c>` stops it. This is how you watch logs while you test something.'),
  C('linux', 'count', 2, 'Count things', [
    'Count the lines of a file.',
    'Count how many files are in a directory.',
    'Count how many lines in a file contain the word "error" (make a small file if you need one).',
  ], [
    'One command counts lines, words and bytes. A flag picks just lines.',
    'The output of one command can become the input of another.',
    'The search command has a flag that counts instead of printing.',
  ], '`wc -l file` counts lines. `ls | wc -l` counts entries in a directory: the pipe hands `ls`\'s output to `wc`. `grep -c error file` counts matching lines (`grep -ci` ignores case).\nCounting is how you check your assumptions: "how many?" before "delete them all".'),
  C('linux', 'find', 2, 'Find files', [
    'Find every `.md` file below your home directory (or a project).',
    'Find only directories named `node_modules` or `.git`.',
    'Find files changed in the last 24 hours.',
    'Find files bigger than 50 MB.',
  ], [
    'find takes a starting directory, then tests like `-name` and `-type`.',
    'Time and size tests take a number with + or - in front.',
  ], '`find ~ -name "*.md"` (quote the pattern so the shell does not expand it). `find . -type d -name node_modules`. `find . -mtime -1` = modified less than a day ago. `find ~ -size +50M`.\nAdd `2>/dev/null` to hide "permission denied" noise. On macOS, `mdfind name` uses Spotlight and is much faster for whole-disk searches.'),
  C('linux', 'pipes', 3, 'Pipes', [
    'Find every command in your history that used `ssh` or `git`.',
    'Find the processes that belong to your terminal or browser.',
    'Take a text file and print its ten most common words with counts.',
  ], [
    'Every list can be filtered with grep.',
    'Counting duplicates needs sorted input first.',
    'There is a command that turns spaces into newlines, so every word gets its own line.',
  ], '`history | grep ssh`. `ps aux | grep -i firefox`.\nTop words: `tr -cs "[:alpha:]" "\\n" < file.txt | tr A-Z a-z | sort | uniq -c | sort -rn | head`: split into one word per line, lowercase, sort, count runs, sort by count descending, top ten.\nThis is the unix idea: small tools, each doing one thing, joined by pipes.'),
  C('linux', 'redirect', 3, 'Where output goes', [
    'Run `ls /tmp /does-not-exist`. Send the normal output to `out.txt` and the error to `err.txt`.',
    'Run it again and append both outputs to one file `all.txt`.',
    'Run a command and throw all its output away.',
  ], [
    'Output has two streams with numbers: 1 is normal, 2 is errors.',
    'One arrow overwrites, two append.',
    'To join the streams, you point stream 2 at wherever stream 1 goes. The order matters.',
  ], '`ls /tmp /nope > out.txt 2> err.txt`: `>` sends stdout, `2>` sends stderr.\n`ls /tmp /nope >> all.txt 2>&1`: append stdout, then send stderr to the same place. Written the other way around (`2>&1 >> all.txt`) stderr still goes to the screen.\n`cmd > /dev/null 2>&1` silences everything. In zsh and bash `&> file` is a short form for both.'),
  C('linux', 'perms', 3, 'Permissions', [
    'Write a script `hello.sh` that prints a line, and try to run it as `./hello.sh`.',
    'Make it executable and run it.',
    'Read the permission string of the file in `ls -l` and say what each part means.',
    'Make a file readable and writable only by you.',
  ], [
    'A script needs a first line that says which program runs it.',
    'chmod can add a permission with a letter, or set all of them with digits.',
    'The digits are sums: read 4, write 2, execute 1, for owner, group and others.',
  ], 'First line `#!/bin/sh` (or `#!/usr/bin/env bash`), then `echo hello`. `chmod +x hello.sh` makes it executable, `./hello.sh` runs it.\n`-rwxr-xr-x`: file type, then owner rwx, group r-x, others r-x. `chmod 600 secret.txt` = owner read+write (4+2), nobody else. `chmod 755` = owner everything, the rest read and execute.'),
  C('linux', 'procs', 4, 'Processes and jobs', [
    'Start `sleep 300` in the background.',
    'List your background jobs, bring it to the front, then suspend it.',
    'Let it keep running in the background again, then stop it for good.',
    'Find its process id with a command that searches by name.',
  ], [
    'A trailing `&` starts something in the background.',
    'Control-z suspends; two short commands move a job to the front or the back.',
    'Jobs have their own numbers with a percent sign.',
  ], '`sleep 300 &` starts it in the background. `jobs` lists jobs, `fg` brings the last one forward, `<C-z>` suspends it, `bg` lets it continue in the background. `kill %1` ends job 1.\n`pgrep -l sleep` finds process ids by name, `kill <pid>` asks a process to stop (`kill -9` forces it). `top` (or `htop`) shows what is using your machine.'),
  C('linux', 'env', 4, 'Your shell, your rules', [
    'Print your PATH and say where `python3` comes from.',
    'Set a variable for one command only, and one for the rest of the session.',
    'Add an alias to your shell config, reload the config, and use it.',
  ], [
    'Variables are read with a dollar sign. One command tells you which file runs for a name.',
    'A variable written right before a command only applies to that command.',
    'Your config is a dot file in your home directory, named after your shell. There is a command to re-read it.',
  ], '`echo $PATH` shows the search path, `which python3` (or `type python3`) shows which file runs.\n`DEBUG=1 ./script.sh` sets `DEBUG` for that command only. `export EDITOR=nvim` sets it for the session and its children.\nOn a Mac with zsh: add `alias ll="ls -lah"` to `~/.zshrc`, then `source ~/.zshrc`. Put the `export` lines there too to make them permanent.'),
  C('linux', 'text', 4, 'Text surgery', [
    'Make a small CSV with a header and five rows of `name,city,age`.',
    'Print only the second column.',
    'Print the names of everyone older than 30.',
    'Replace one city name with another everywhere in the file, in place.',
  ], [
    'cut splits on a delimiter you choose.',
    'awk splits lines into fields and can test them.',
    'sed edits in place with a flag. On macOS that flag needs an argument.',
  ], '`cut -d, -f2 people.csv` prints column 2. `awk -F, \'NR>1 && $3>30 {print $1}\' people.csv`: field separator comma, skip the header, test the third field.\n`sed -i \'\' \'s/Basel/Bern/g\' people.csv` on macOS (BSD sed needs the empty backup suffix), `sed -i \'s/Basel/Bern/g\'` on Linux. Run it without `-i` first to see what it would do.'),
  C('linux', 'archives', 5, 'Pack, unpack, measure', [
    'Pack a directory into a `.tar.gz`.',
    'List what is inside without unpacking it.',
    'Unpack it into a different directory.',
    'Find out how much space a directory uses, and how full your disk is.',
  ], [
    'tar flags: c create, x extract, t list, z gzip, f file. The file name comes right after f.',
    'There is a flag to change the directory tar extracts into.',
    'Disk usage and disk free are two commands; both like a human-readable flag.',
  ], '`tar -czf app.tar.gz app/` creates, `tar -tzf app.tar.gz` lists, `mkdir out && tar -xzf app.tar.gz -C out` extracts into `out`.\n`du -sh app/` is the size of a directory, `du -sh * | sort -h` sizes everything here, smallest first. `df -h` shows free space per disk.'),
  C('linux', 'loops', 5, 'Loops and xargs', [
    'Make five `.txt` files, then rename them all to `.md` with one loop.',
    'Find every `.log` file below a directory and delete them in one line, safely for names with spaces.',
    'Run a command once for every line of a file.',
  ], [
    'The shell has a for loop over a glob. There is a way to strip a suffix from a variable.',
    'find can print names separated by a NUL byte; xargs can read them.',
    'A while loop with read takes one line at a time.',
  ], 'Rename: `for f in *.txt; do mv "$f" "${f%.txt}.md"; done`: `${f%.txt}` removes the suffix. Always quote `"$f"`.\nDelete: `find . -name "*.log" -print0 | xargs -0 rm` (or simply `find . -name "*.log" -delete`).\nPer line: `while IFS= read -r line; do echo "got $line"; done < list.txt`.'),
  C('linux', 'remote', 5, 'Keys and remote machines', [
    'Create an ed25519 SSH key if you do not have one, and find the public half.',
    'Add a host alias to `~/.ssh/config` so `ssh myserver` works (any server you have; on a Mac you can enable Remote Login and use localhost).',
    'Copy a file to the remote side and a directory back, keeping only what changed.',
  ], [
    'The key generator takes a type flag. The public key ends in .pub.',
    'The config file has blocks that start with `Host`.',
    'One copy tool is simple, the other only sends differences.',
  ], '`ssh-keygen -t ed25519`, then `cat ~/.ssh/id_ed25519.pub`. `ssh-copy-id user@host` installs it on the server.\n`~/.ssh/config`:\n`Host myserver` / `HostName 203.0.113.5` / `User you` / `IdentityFile ~/.ssh/id_ed25519`.\n`scp notes.txt myserver:/tmp/` copies a file, `rsync -av myserver:app/ ./app/` syncs only differences (mind the trailing slashes: `app/` means the contents).'),
  C('linux', 'script', 6, 'A script that does not lie', [
    'Write a script that takes a directory as its first argument and prints how many files are in it.',
    'Without an argument it prints a usage line to stderr and exits with code 1.',
    'Make it stop on the first error and on unset variables.',
    'Check its exit code after a good and a bad run.',
  ], [
    'Arguments are $1, $2, and their count is $#.',
    'There is a set line that turns on strict mode for bash.',
    'The exit code of the last command is in a special variable.',
  ], '```#!/usr/bin/env bash\nset -euo pipefail\nif [ $# -ne 1 ]; then echo "usage: $0 <dir>" >&2; exit 1; fi\nfind "$1" -maxdepth 1 -type f | wc -l```\n`set -e` stops on errors, `-u` on unset variables, `-o pipefail` makes a pipe fail if any part fails. `echo $?` shows the last exit code (0 = success). `bash -n script.sh` checks syntax; `shellcheck` (brew install shellcheck) catches the rest.'),
  C('linux', 'tmux', 6, 'Sessions that survive', [
    'Start a named tmux session.',
    'Split it into two panes, run something in each, and move between them.',
    'Detach, list sessions, and attach again: everything is still running.',
  ], [
    'Every tmux key starts with a prefix, control-b by default.',
    'Splits are on two symbol keys that look like the split they make.',
    'Detaching is the prefix plus one letter.',
  ], '`tmux new -s work` starts a session. `<C-b> %` splits side by side, `<C-b> "` top and bottom, `<C-b>` plus an arrow moves between panes. `<C-b> d` detaches; `tmux ls` lists sessions; `tmux attach -t work` comes back.\nOn a server this means a lost connection never kills your work.'),

  /* ---------------------------------------------------------------- C */
  C('c', 'hello', 1, 'Hello, compiler', [
    'Write `hello.c` that prints a greeting and returns 0.',
    'Compile it with warnings on and run it.',
    'Remove a semicolon on purpose, compile again and read the first line of the error.',
  ], [
    'printf lives in a standard header you include at the top.',
    'The compiler takes `-o` for the output name. Two flags turn on most warnings.',
    'The error message starts with file:line:column.',
  ], '```#include <stdio.h>\n\nint main(void) {\n    printf("hello\\n");\n    return 0;\n}```\n`cc -Wall -Wextra -o hello hello.c && ./hello`. The error looks like `hello.c:4:21: error: expected \';\'`: file, line, column. Always fix the first error first; the rest are often follow-ups.'),
  C('c', 'sizes', 1, 'How big is a type', [
    'Print the size in bytes of `char`, `int`, `long`, `double` and a pointer.',
    'Print the largest `int` your machine has.',
  ], [
    'sizeof gives a value of type size_t. printf has a length modifier for it.',
    'The limits of integer types are in a header named after limits.',
  ], '`printf("%zu\\n", sizeof(int));` (`%zu` for size_t). On a 64-bit Mac: char 1, int 4, long 8, double 8, pointer 8.\n`#include <limits.h>` then `printf("%d\\n", INT_MAX);` prints 2147483647. Sizes are not the same on every machine, which is why `sizeof` exists.'),
  C('c', 'decide', 2, 'Decisions', [
    'Read a number with scanf and print whether it is even or odd, and whether it is negative.',
    'Make the program say "not a number" if the input is not a number.',
  ], [
    'The remainder operator answers even or odd.',
    'scanf returns how many values it read.',
  ], '```int n;\nif (scanf("%d", &n) != 1) { puts("not a number"); return 1; }\nprintf("%s, %s\\n", n % 2 == 0 ? "even" : "odd", n < 0 ? "negative" : "not negative");```\nAlways check what scanf returns; ignoring it is the most common beginner bug in C input. Note `-3 % 2` is `-1`, so test `== 0` rather than `== 1`.'),
  C('c', 'loops', 2, 'Loops', [
    'Print the numbers 1 to 30, but Fizz for multiples of 3, Buzz for 5 and FizzBuzz for both.',
    'Print a 9 by 9 multiplication table with aligned columns.',
  ], [
    'Check the case that covers both first.',
    'Two loops, one inside the other. printf can pad a number to a width.',
  ], '```for (int i = 1; i <= 30; i++) {\n    if (i % 15 == 0) puts("FizzBuzz");\n    else if (i % 3 == 0) puts("Fizz");\n    else if (i % 5 == 0) puts("Buzz");\n    else printf("%d\\n", i);\n}```\nTable: `for (int r = 1; r <= 9; r++) { for (int c = 1; c <= 9; c++) printf("%4d", r * c); putchar(\'\\n\'); }`: `%4d` pads to four columns.'),
  C('c', 'funcs', 3, 'Functions', [
    'Write `int max(int a, int b)` and use it from main.',
    'Put main first and max below it. Make it compile without warnings.',
    'Write a recursive factorial and print 1! to 12!. What happens at 13!?',
  ], [
    'A function used before its definition needs a declaration above.',
    'An int has a maximum. Look at the size of 13!.',
  ], 'Declare `int max(int a, int b);` above main (a prototype), define it below. Factorial: `long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }`.\n13! = 6 227 020 800 does not fit in a 32-bit int (max about 2.1 billion), so with `int` it overflows silently. Use `long` (64-bit) or `unsigned long long`. C will not warn you about overflow at run time: `-fsanitize=undefined` will.'),
  C('c', 'strings', 3, 'Arrays and strings', [
    'Write your own `my_strlen` without using string.h.',
    'Reverse a string in place, for example "typeahead".',
    'Explain why `char s[5] = "hello";` is a bug.',
  ], [
    'A C string ends with a zero byte.',
    'Two indices, one from each end, walking towards each other.',
  ], '`size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }`\nReverse: `for (size_t i = 0, j = my_strlen(s) - 1; i < j; i++, j--) { char t = s[i]; s[i] = s[j]; s[j] = t; }`: works on `char s[] = "typeahead";` (an array), not on a string literal pointer, which may be read-only.\n"hello" needs 6 bytes: five letters plus the terminating `\\0`. With 5, there is no terminator and every string function reads past the end.'),
  C('c', 'pointers', 4, 'Pointers', [
    'Write `void swap(int *a, int *b)` and prove it works from main.',
    'Print the address of a variable and of each element of an int array. What is the step between them?',
    'Walk the array with a pointer instead of an index.',
  ], [
    'To change a caller\'s variable, pass its address.',
    'printf prints addresses with %p (cast to void *).',
    'Adding 1 to an int pointer moves by sizeof(int) bytes.',
  ], '```void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }\n...\nswap(&x, &y);```\n`printf("%p\\n", (void *)&arr[i]);` shows addresses 4 bytes apart for int. Walking: `for (int *p = arr; p < arr + n; p++) printf("%d\\n", *p);`. `arr[i]` is literally `*(arr + i)`.'),
  C('c', 'structs', 4, 'Structs', [
    'Define `struct point { double x, y; };` and an array of three points.',
    'Write a function that moves a point by dx, dy, taking a pointer to it.',
    'Write one that returns the distance between two points.',
  ], [
    'Through a pointer, members are reached with an arrow.',
    'sqrt needs math.h and, on some systems, linking with `-lm`.',
  ], '```void move(struct point *p, double dx, double dy) { p->x += dx; p->y += dy; }\ndouble dist(struct point a, struct point b) { return sqrt((a.x-b.x)*(a.x-b.x) + (a.y-b.y)*(a.y-b.y)); }```\n`p->x` is `(*p).x`. Pass a pointer when you want to change it (or the struct is big), a value when you only read a small one. Compile with `cc ... -lm` on Linux.'),
  C('c', 'malloc', 5, 'malloc, realloc, free', [
    'Read integers from stdin until end of input into an array that grows as needed.',
    'Print their sum and free the memory.',
    'Compile with address sanitizer and make it report nothing. Then add a deliberate off-by-one and watch it catch you.',
  ], [
    'Start small and double the capacity when it is full.',
    'realloc can fail and return NULL; do not lose your old pointer.',
    'The sanitizer is a compiler flag, best combined with -g.',
  ], '```size_t n = 0, cap = 4; int *a = malloc(cap * sizeof *a), x;\nwhile (scanf("%d", &x) == 1) {\n    if (n == cap) { int *t = realloc(a, (cap *= 2) * sizeof *a); if (!t) { free(a); return 1; } a = t; }\n    a[n++] = x;\n}\n... free(a);```\n`cc -g -fsanitize=address prog.c` catches overflows and use-after-free at run time. End input with `<C-d>`.'),
  C('c', 'make', 5, 'A Makefile', [
    'Split a program into `main.c`, `util.c` and `util.h`.',
    'Write a Makefile with `CC`, `CFLAGS`, an `all` target and a `clean` target.',
    'Change only `util.c` and check that make rebuilds just what is needed.',
  ], [
    'A rule is target: dependencies, then a tab-indented command.',
    'Object files depend on their .c and on the headers they include.',
    'Special variables stand for the target and the first dependency.',
  ], '```CC = cc\nCFLAGS = -Wall -Wextra -g\n\nall: app\napp: main.o util.o\n\t$(CC) $(CFLAGS) -o $@ $^\n%.o: %.c util.h\n\t$(CC) $(CFLAGS) -c $<\nclean:\n\trm -f app *.o\n.PHONY: all clean```\n`$@` is the target, `$^` all dependencies, `$<` the first one. The indent must be a real tab.'),
  C('c', 'files', 5, 'Your own wc', [
    'Write a program that counts lines, words and characters of a file given as argument.',
    'Print a useful error if the file does not exist.',
    'Compare your numbers with `wc`.',
  ], [
    'Read one character at a time until the special end value.',
    'A word starts when a non-space follows a space.',
    'There is a function that prints the system error message for you.',
  ], '```FILE *f = fopen(argv[1], "r");\nif (!f) { perror(argv[1]); return 1; }\nint c, in = 0; long l = 0, w = 0, ch = 0;\nwhile ((c = fgetc(f)) != EOF) {\n    ch++; if (c == \'\\n\') l++;\n    if (isspace(c)) in = 0; else if (!in) { in = 1; w++; }\n}\nfclose(f);```\n`c` must be an `int`, not a `char`, or EOF cannot be told apart from a real byte. `perror` prints "file: No such file or directory".'),
  C('c', 'list', 6, 'A linked list', [
    'Write a singly linked list of ints with push (at the front), pop, print and free_all.',
    'Push ten numbers, pop three, print, free.',
    'Run it under address sanitizer with no reports.',
  ], [
    'push needs to change the caller\'s head pointer, so it takes a pointer to it.',
    'When freeing, save the next pointer before you free the node.',
  ], '```struct node { int v; struct node *next; };\nvoid push(struct node **h, int v) { struct node *n = malloc(sizeof *n); n->v = v; n->next = *h; *h = n; }\nint pop(struct node **h) { struct node *n = *h; int v = n->v; *h = n->next; free(n); return v; }\nvoid free_all(struct node *h) { while (h) { struct node *nx = h->next; free(h); h = nx; } }```\nThe double pointer is the classic trick: it lets a function replace the caller\'s head.'),
  C('c', 'debug', 6, 'Use a debugger', [
    'Write a program that crashes with a null pointer dereference inside a function.',
    'Run it in `lldb` (Mac) or `gdb` (Linux), let it crash and get a backtrace.',
    'Set a breakpoint on the function, step line by line and print a variable.',
  ], [
    'Compile with debug information first.',
    'The commands are short words: run, breakpoint, next, step, print, backtrace.',
  ], 'Compile with `cc -g -O0 prog.c -o prog`. `lldb ./prog`, then `run`: it stops at the crash; `bt` prints the backtrace.\n`b myfunc` (gdb: `break myfunc`), `run`, `n` next line, `s` step into, `p var` prints, `c` continues, `q` quits. A backtrace answers "how did I get here?" faster than any printf.'),

  /* ---------------------------------------------------------------- git */
  C('git', 'first', 1, 'Your first repository', [
    'Make a new directory, turn it into a git repository and add a README.',
    'Commit it with a message.',
    'Change the README, check the status, and commit again.',
    'Look at the history in one line per commit.',
  ], [
    'Two steps per commit: choose what goes in, then record it.',
    'log has a flag for a compact view.',
  ], '`git init`, `echo "# play" > README.md`, `git add README.md`, `git commit -m "add readme"`. `git status` shows what changed and what is staged. `git log --oneline` shows one line per commit.\nSet your name once: `git config --global user.name "..."` and `user.email`.'),
  C('git', 'diff', 1, 'What did I change', [
    'Change two files, stage one of them.',
    'Show the changes that are not staged, then the staged ones.',
    'Throw away the change in the unstaged file.',
    'Unstage the other one without losing the change.',
  ], [
    'diff has a flag for what is already staged.',
    'The modern command for both "throw away" and "unstage" is the same, with a flag for the second.',
  ], '`git diff` shows unstaged changes, `git diff --staged` the staged ones. `git restore file` discards changes in the working tree (careful: gone for good). `git restore --staged file` unstages and keeps the edit.\nRead the diff before every commit; it is the cheapest code review there is.'),
  C('git', 'branch', 2, 'Branches', [
    'Create a branch called `feature` and switch to it in one command.',
    'Commit something there.',
    'Go back to main, look at the log of all branches as a graph, and merge `feature`.',
    'Delete the merged branch.',
  ], [
    'switch has a flag that creates the branch.',
    'log can show every branch with a graph.',
  ], '`git switch -c feature`, commit, `git switch main`, `git log --oneline --graph --all`, `git merge feature`, `git branch -d feature`.\nIf main had no new commits, the merge is a fast-forward: main just moves to where feature was.'),
  C('git', 'ignore', 2, 'Ignore and untrack', [
    'Create a `build/` directory and a `.env` file and make git ignore both.',
    'Commit a file by accident, then stop tracking it while keeping it on disk.',
  ], [
    'Ignore rules live in a dot file at the top of the repository.',
    'git rm has a flag that removes from the index only.',
  ], '`.gitignore` with lines `build/` and `.env`, then commit the `.gitignore`. Ignoring only affects untracked files: for an already committed file, `git rm --cached secret.txt`, add it to `.gitignore`, commit.\nIf a secret was ever pushed, rotate it: it is in the history.'),
  C('git', 'conflict', 3, 'A conflict on purpose', [
    'On two branches, change the same line of the same file differently.',
    'Merge one into the other and look at the conflict markers.',
    'Resolve it, finish the merge.',
  ], [
    'The markers show both versions between `<<<<<<<`, `=======` and `>>>>>>>`.',
    'After editing, mark the file as resolved the same way you stage anything.',
  ], 'After `git merge other`, the file contains both sides between the markers. Edit to the result you want and delete the markers, then `git add file` and `git commit`.\n`git merge --abort` goes back to before the merge if you want to start over. `git diff` during a conflict shows only the conflicting parts.'),
  C('git', 'amend', 3, 'Fix the last commit', [
    'Make a commit with a typo in the message, and fix the message.',
    'Make a commit and forget a file. Add it to the same commit.',
    'Undo the last commit but keep its changes staged.',
  ], [
    'commit has a flag that replaces the last commit.',
    'reset moves the branch; a flag decides what happens to your changes.',
  ], '`git commit --amend -m "better message"` replaces the message. `git add forgotten.txt && git commit --amend --no-edit` adds the file. `git reset --soft HEAD~1` removes the commit and keeps everything staged (`--mixed` unstages, `--hard` throws it away).\nOnly rewrite commits you have not pushed, or others will have to deal with the rewritten history.'),
  C('git', 'stash', 4, 'Put it aside', [
    'With uncommitted changes, switch branches without committing.',
    'Give the stash a name, list stashes, and get the changes back.',
    'Stash only one file.',
  ], [
    'stash push takes a message flag.',
    'Getting it back has two versions: one keeps the stash, one removes it.',
    'Like many git commands, stash takes paths after `--`.',
  ], '`git stash push -m "half done"`, `git stash list`, `git stash pop` (applies and drops) or `git stash apply` (keeps it). `git stash push -m "just this" -- path/file.c` stashes one file.\nStashes are easy to forget: if one is older than a day, it probably wants to be a branch.'),
  C('git', 'rebase', 4, 'Clean up before you share', [
    'Make four small commits on a branch, with messages like "wip".',
    'Squash them into one good commit with an interactive rebase.',
    'Rebase the branch onto the newest main.',
  ], [
    'Interactive rebase opens your editor with one line per commit.',
    'Words at the start of each line say what to do with that commit.',
  ], '`git rebase -i HEAD~4`: in the editor, keep `pick` on the first line and change the others to `squash` (or `fixup` to drop their messages). Save and quit, write the final message.\n`git switch feature && git rebase main` replays your commits on top of main. If a conflict comes: fix, `git add`, `git rebase --continue` (or `--abort`). Do it before you push, not after.'),
  C('git', 'bisect', 5, 'Find the commit that broke it', [
    'Make a repo with ten commits where one of them introduces a "bug" (for example a line in a file).',
    'Use git bisect by hand to find it.',
    'Then let git find it automatically with a test command.',
  ], [
    'Bisect needs one bad and one good commit to start.',
    'It can run a command for you: exit code 0 means good.',
  ], '`git bisect start`, `git bisect bad` (current), `git bisect good <old-sha>`. Git checks out the middle; test, then say `git bisect good` or `bad` until it names the commit. `git bisect reset` returns.\nAutomatic: `git bisect run sh -c "! grep -q BUG file.txt"`. Ten commits take four steps; a thousand take ten.'),
  C('git', 'reflog', 5, 'Nothing is lost', [
    'Make a commit on a branch, then delete the branch with force.',
    'Find the lost commit and bring the branch back.',
    'Do a `reset --hard` to an old commit and undo it.',
  ], [
    'Git keeps a log of where HEAD has been.',
    'A branch can be created at any commit id.',
  ], '`git reflog` lists every position HEAD had, with ids. `git branch rescued <sha>` brings the branch back; `git reset --hard HEAD@{1}` undoes the last reset.\nCommits that are not on any branch survive for weeks until garbage collection, so a mistake is almost never final.'),
  C('git', 'archaeology', 6, 'Code archaeology', [
    'Find the commit where a certain string first appeared or disappeared.',
    'See who last changed lines 10 to 20 of a file, and why.',
    'Follow the full history of a file through a rename.',
  ], [
    'log has a "pickaxe" option that searches the changes, not the messages.',
    'blame takes a line range.',
    'log has a flag that follows renames, combined with the patches.',
  ], '`git log -S "max_retries" --oneline` finds commits that added or removed that string (`-G` takes a regex). `git blame -L 10,20 file.c` shows the last change per line; `git show <sha>` explains why.\n`git log -p --follow -- file.c` shows every change of the file, across renames.'),

  /* ---------------------------------------------------------------- accuracy */
  C('accuracy', 'eyes', 1, 'Eyes on the screen', [
    'Put a cloth or a sheet of paper over your hands.',
    'Do three 25-word tests at whatever speed keeps you at 95% or better.',
    'Write down the keys you wanted to look at. Those are your next drill.',
  ], [
    'Find the bumps on F and J with your index fingers before every test.',
    'Slow down until looking is not tempting any more.',
  ], 'Looking at the keys breaks reading and rhythm, and it keeps your fingers from learning where keys are. Covering them for a few days hurts speed briefly and builds the map in your hands for good.\nThe keys you wanted to look at go into "weak keys" in training: that drill is built from your misses.', ['words', { count: 25, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'slow', 2, 'Slow is smooth', [
    'Run "my mistakes" with stop on error, 50 words.',
    'Then a 60 second test where you aim for 97% and accept whatever speed that is.',
    'Repeat the test once. Compare the speed: it usually goes up when you stop rushing.',
  ], [
    'Aim for an even rhythm, not for bursts.',
    'Errors cost more time than slow keys: each one is three keystrokes.',
  ], 'A wrong key costs the key, a backspace and the right key, plus the moment you notice. At 95% that is about 15% of your time spent fixing. Typing 10% slower but clean is usually faster overall, and it trains the right movements instead of the wrong ones.', ['train', { kind: 'mistakes', count: 50, strict: true }]),
  C('accuracy', 'enemy', 2, 'Know your enemy', [
    'Open the stats page and find your three most missed keys and your most common swaps on the coach page.',
    'For each, decide which finger should press it.',
    'Type ten words containing each one slowly, watching only the screen.',
  ], [
    'Most swaps are neighbours, the same finger or the other hand.',
    'Say the finger to yourself as you press the key.',
  ], 'Mistakes are not random. Swaps between neighbouring keys mean a finger drifts; the same key on the other hand means the hands are not sure who goes; letter pairs in the wrong order mean one hand is faster than the other. Naming the right finger and repeating it slowly rewires the habit; "my mistakes" in training does exactly this from your data.', ['train', { kind: 'weak keys', count: 50, strict: true }]),
  C('accuracy', 'budget', 3, 'Backspace budget', [
    'Do three 50-word tests and allow yourself at most three corrections each.',
    'When you go over budget, stop and start again.',
    'Notice where you were when the mistakes happened: start, middle or end?',
  ], [
    'Mistakes cluster: right after a mistake, the next one is likelier.',
    'After an error, take half a beat before the next word.',
  ], 'Errors come in clusters: a mistake makes you tense, and tension makes the next one likelier. The budget makes each mistake expensive enough to notice, and the half-beat pause after an error breaks the chain. Most people find their errors at the start (cold hands) and the end (rushing to finish).', ['words', { count: 50, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'rhythm', 3, 'Type to a beat', [
    'Open a metronome (any app, or a website).',
    'Set it to your speed in letters per minute: wpm times 5. Start 20% slower.',
    'Do a 60 second test typing one letter per click. Then one at your real speed.',
  ], [
    'Hard words get the same time as easy ones. That is the point.',
    'If the beat is too fast for clean typing, slow it down.',
  ], 'Fast typists do not type faster everywhere: they type more evenly. Hesitating on hard words and rushing easy ones is where mistakes come from. A beat forces even timing, and the even rhythm stays after the metronome is gone.'),
  C('accuracy', 'punct', 4, 'Punctuation without fear', [
    'Do three 50-word tests with punctuation, aiming for 97%.',
    'For every capital, press shift with the hand that is not typing the letter.',
    'Note which symbol costs you the most and give it ten slow repetitions.',
  ], [
    'Left-hand letters take the right shift, right-hand letters the left.',
    'Slow down before the symbol, not after it.',
  ], 'Opposite-hand shift keeps one hand on its letter while the other holds shift, so neither has to stretch. Most punctuation errors come from rushing into the symbol; a tiny slowdown just before it costs almost nothing and saves the backspaces.', ['words', { count: 50, wordset: '1k', punct: true, numbers: false, pace: 'off' }]),
  C('accuracy', 'zero', 5, 'Zero day', [
    'Five 25-word tests at 100%.',
    'Any mistake: restart that test.',
    'Count how many tries you needed.',
  ], [
    'Speed is not the goal today. Every key is.',
    'Read the whole word before you start typing it.',
  ], 'Perfect runs train attention: knowing a word fully before the fingers start. When you can do five in a row, your usual accuracy rises, because the habit of reading first becomes automatic. Track the number of tries over a few weeks; it should fall.'),
  C('accuracy', 'pressure', 6, 'Clean under pressure', [
    'Play today\'s sudden death run.',
    'Then 100 words of "my mistakes" with stop on error, at 98% or better.',
    'Then one 60 second test at your normal speed, aiming for 98%.',
  ], [
    'Pressure makes you rush. Notice the rush and answer it with rhythm.',
    'Breathe out before you start.',
  ], 'Accuracy that only shows up when nothing is at stake is not accuracy yet. The sequence goes from maximum pressure (one life) to deliberate practice (strict) to the real thing, so you learn to keep the clean rhythm when it counts.'),

  /* ---------------------------------------------------------------- speed */
  C('speed', 'base', 1, 'Know your number', [
    'Do three 60 second tests at your normal pace.',
    'Write down the average and set a goal 10 wpm above it on the stats page.',
    'Pick one thing from the coach on the home page to work on this week.',
  ], [
    'One test says little. Three say something.',
  ], 'Your speed changes from test to test by 5 wpm or more, so a single number lies. The average of three is your baseline, and a goal ten above it is reachable in a few weeks of daily practice. The coach tells you what is in the way.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'bursts', 2, 'Bursts', [
    'Run bursts in training, 50 words.',
    'Make every third repetition of a word flat out.',
    'Then a 60 second test and compare with your baseline.',
  ], [
    'The first time you read, the second time you type, the third time you fly.',
  ], 'Speed is a feeling before it is a number. Short bursts let your fingers feel speeds above your comfort zone without the cost of a whole test, and that feeling carries into normal typing.', ['train', { kind: 'bursts', count: 50, strict: false }]),
  C('speed', 'ahead', 2, 'Read ahead', [
    'Run read ahead in "guide" for 50 words, then "fade", then "hidden".',
    'Keep your eyes on the next word while your fingers finish this one.',
    'Notice where you stall: that is where your eyes caught up with your fingers.',
  ], [
    'You never need to remember more than one word.',
  ], 'Slow typists read a word, type it, then read the next. Fast typists read the next word while typing the current one, so there is no gap. Read ahead mode trains exactly that by blurring the word you are typing.', ['ahead', { level: 'auto', count: 50, wordset: '200' }]),
  C('speed', 'chunks', 3, 'Words as one move', [
    'Do 50 trigrams from the top 100, then 50 tetragrams.',
    'Type "the", "and", "ing", "tion" as one motion each, not letter by letter.',
    'Then a 60 second test.',
  ], [
    'Think of a common word as one gesture, like a piano chord.',
  ], 'The most common words and letter groups make up most of what you type. When each one is a single motion instead of separate keys, you save the tiny pause between letters many thousand times a day.', ['ngram', { kind: 'trigrams', top: 100, count: 50 }]),
  C('speed', 'overspeed', 3, 'Overspeed, then settle', [
    'Do a 15 second test as fast as you possibly can. Ignore errors.',
    'Immediately do a 60 second test at a speed you can keep clean.',
    'Repeat twice. Your controlled speed is usually higher after the overspeed.',
  ], [
    'The overspeed run is not about the number. It is about the feeling.',
  ], 'This is how runners train: short runs above race pace make race pace feel easier. Your hands get used to a higher tempo, and the controlled run borrows some of it. Never overspeed for long; it trains errors if you do.'),
  C('speed', 'pacer', 4, 'Chase the pacer', [
    'Three 60 second tests with the pacer at +10%.',
    'Then one with the pacer at your best.',
    'Keep accuracy above 95%; drop back to "avg" if it falls below.',
  ], [
    'Look at the text, not at the pacer. Feel it in the corner of your eye.',
  ], 'A visible target 10% above your average pulls you to a speed you would not choose on your own, but one you can almost hold. That is the edge where improvement happens.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: '+10%' }]),
  C('speed', 'vocab', 5, 'A bigger vocabulary', [
    'Three 50-word tests with the top 1000 words.',
    'Note the words that made you stop.',
    'Run "slow words" in training until they flow.',
  ], [
    'Rarer words are where most speed is lost once common ones are automatic.',
  ], 'With the top 200 words you mostly type the same 50 words again and again. Real text uses many more, and every unfamiliar word costs a pause. Practising the top 1000 widens what your fingers know as patterns.', ['words', { count: 50, wordset: '1k', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'stamina', 6, 'Keep it up', [
    'Three 120 second tests in a row.',
    'Aim to stay within 5 wpm of your 60 second speed.',
    'Look at the speed graph after each: where does it drop?',
  ], [
    'Relax your shoulders and hands every few lines.',
  ], 'Real typing lasts longer than a minute. Speed that falls off after 40 seconds comes from tension: tight hands tire fast. Long tests show where your speed fades and train you to type relaxed, which is also faster.', ['time', { seconds: 120, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
];
window.TA_LAB_TOPICS = [
  ['nvim', 'nvim', 'vim'], ['linux', 'linux', 'shell'], ['c', 'C', 'c'], ['git', 'git', null], ['accuracy', 'accuracy', 'accuracy'], ['speed', 'speed', 'speed'],
];
})();
