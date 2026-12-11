// more lab cards, same shape as lab.js. loaded after it and appended to TA_LAB.
(() => {
const C = (t, id, lvl, title, tasks, hints, how, drill) => ({ id: t + '-' + id, t, lvl, title, tasks, hints, how, drill });
const more = [
  /* ---------------------------------------------------------------- nvim */
  C('nvim', 'insert', 1, 'Many ways in', [
    'On a line of text, enter insert mode at the cursor, after the cursor, at the start of the line and at its end. Use a different key each time.',
    'Open a new line below and above the current one without moving there first.',
    'Count which of the six you used least, and use it five times on purpose.',
  ], [
    'There are lowercase and uppercase versions of the same idea.',
    'One pair is "insert" and "append", another pair opens lines.',
  ], '`i` before the cursor, `a` after it, `I` at the first non-blank, `A` at the end of the line, `o` opens a line below, `O` above.\n`A` and `o` are the two you will use most in code: "add to the end of this line" and "new line under this one", each a single key from normal mode.'),
  C('nvim', 'delete', 1, 'Delete with intent', [
    'Delete one character, one word, the rest of the line and the whole line, each with one command.',
    'Delete three lines at once.',
    'Change a word: delete it and land in insert mode in one command.',
    'Replace a single character without entering insert mode.',
  ], [
    'Delete is an operator: it waits for a motion that says how much.',
    'Doubling an operator applies it to the whole line.',
    'Change is delete plus insert.',
  ], '`x` deletes a character, `dw` a word, `D` (or `d$`) to the end of the line, `dd` the line, `3dd` three lines. `cw` changes a word, `C` the rest of the line, `cc` the whole line. `r` replaces one character and stays in normal mode.\nOperator plus motion is the grammar of vim: learn one new motion and every operator can use it.'),
  C('nvim', 'yank', 2, 'Copy and paste the vim way', [
    'Copy a line and paste it below, then above.',
    'Copy a word and paste it at the end of another line.',
    'Swap two lines with three keystrokes.',
    'Swap two characters that you typed in the wrong order.',
  ], [
    'Copy is called yank. It uses the same motions as delete.',
    'Paste comes in two flavours: after and before.',
    'Deleting also copies. Think about what `dd` followed by `p` does.',
  ], '`yy` yanks a line, `yw` a word, `p` pastes after (below for lines), `P` before. `ddp` swaps a line with the next, `xp` swaps two characters.\nEvery delete puts the text in the unnamed register, so "cut" is just delete. That is why `ddp` works.'),
  C('nvim', 'counts', 2, 'Numbers do the work', [
    'Increase a number under the cursor by 1, then by 10, then decrease it by 5.',
    'Write `item 1`, copy the line 9 times, and turn the numbers into 1 to 10 with a visual selection.',
    'Delete 4 words with one command.',
  ], [
    'There are keys that add to and subtract from the number under (or after) the cursor.',
    'In visual mode, a `g` in front of the add key makes it count up line by line.',
  ], '`ctrl-a` adds 1 to the next number on the line, `10 ctrl-a` adds 10, `5 ctrl-x` subtracts 5. Select lines with `V` and press `g ctrl-a` to make a sequence: each line one more than the last.\n`d4w` (or `4dw`) deletes four words. Counts work with almost every command.'),
  C('nvim', 'join', 2, 'Join, indent, case', [
    'Join three lines into one.',
    'Indent a block of 5 lines and unindent it again.',
    'Re-indent a badly indented function automatically.',
    'Switch a word to uppercase, then to lowercase, then toggle the case of one letter.',
  ], [
    'The join key is a capital letter.',
    'Indent is `>` used like an operator; doubling it works on the line.',
    'Case commands start with `g` and are operators too.',
  ], '`J` joins the next line (`3J` three lines). `>>` and `<<` indent a line, `>ip` a paragraph, `5>>` five lines. `=ip` or `gg=G` re-indents automatically.\n`gUiw` uppercases a word, `guiw` lowercases it, `~` toggles one character.'),
  C('nvim', 'scroll', 2, 'Move by screens', [
    'In a long file, scroll half a page down and up.',
    'Put the current line in the middle of the screen, then at the top, then at the bottom, without moving the cursor.',
    'Jump to the top, middle and bottom line visible on screen.',
  ], [
    'Half pages are ctrl with d and u.',
    'The keys that reposition the screen start with `z`.',
    'Top, middle and bottom of the screen are three capital letters.',
  ], '`ctrl-d` / `ctrl-u` move half a page, `ctrl-f` / `ctrl-b` a full page. `zz` centres the current line, `zt` puts it at the top, `zb` at the bottom. `H`, `M`, `L` jump to the high, middle and low line on screen.\n`zz` after a search or jump keeps your eyes in the same place.'),
  C('nvim', 'percent', 3, 'Brackets and blocks', [
    'Jump between a matching pair of `(` `)` and of `{` `}`.',
    'Delete everything from an opening brace to its closing brace, braces included.',
    'Jump to the start and end of the current paragraph.',
    'Jump to the previous and next unmatched `{` (the block you are in).',
  ], [
    'One key jumps to the partner of the bracket under or after the cursor.',
    'That key is also a motion for operators.',
    'Paragraphs are curly braces. Unmatched brackets start with `[` and `]`.',
  ], '`%` jumps between matching brackets, so `d%` deletes a whole bracketed group. `{` and `}` move by paragraphs (blank lines). `[{` jumps to the enclosing opening brace, `]}` to the closing one.\nIn C-like code, `[{` then `%` is "go to the start of this block, then its end".'),
  C('nvim', 'star', 3, 'Search the word under the cursor', [
    'Search forward and backward for the word under the cursor without typing it.',
    'Go to the next and the previous match.',
    'Turn off the highlight after the search.',
    'Count the matches of a word in the file.',
  ], [
    'A star does it forward, the hash sign backward.',
    '`:noh` is short for something.',
    'The substitute command can count without changing anything with the `n` flag.',
  ], '`*` searches the word under the cursor forward, `#` backward; `n` and `N` repeat. `:noh` (nohlsearch) clears the highlight until the next search.\n`:%s/word//gn` counts matches without substituting. `*` then `:%s//new/g` replaces the word you were on: an empty pattern reuses the last search.'),
  C('nvim', 'cmdline', 3, 'The command line is a shell', [
    'Read the output of `date` into the buffer below the cursor.',
    'Sort the lines of a paragraph with an external command.',
    'Run the current file through `wc -l` without changing it.',
    'Count the words of the file with a built-in.',
  ], [
    '`:r` reads, and an exclamation mark means "a shell command".',
    'A range followed by `!cmd` replaces those lines with the output of the command.',
    '`g ctrl-g` shows statistics.',
  ], '`:r !date` inserts the command\'s output. `!ip sort` (operator `!` with motion `ip`) filters a paragraph through `sort`; `:%!sort -u` filters the whole file. `:w !wc -l` sends the buffer to a command without writing the file.\n`g ctrl-g` shows lines, words and bytes. Filtering through Unix tools makes every tool you know a vim command.'),
  C('nvim', 'visual', 3, 'Visual modes', [
    'Select a few characters, a few whole lines, then a rectangular block.',
    'In a selection, jump the cursor to the other end and extend from there.',
    'Reselect the last selection after leaving visual mode.',
    'Select inside parentheses with a text object in visual mode.',
  ], [
    'Three modes: lowercase, uppercase and with ctrl.',
    'One key swaps the ends of the selection.',
    '`gv` does something with the last visual area.',
  ], '`v` selects characters, `V` lines, `ctrl-v` a block. `o` jumps to the other end of the selection. `gv` reselects the last selection, great after an indent: `>gv>`.\nText objects work in visual mode too: `vi(` selects inside parentheses, `vap` a paragraph. Once you know them, you need visual mode less and less.'),
  C('nvim', 'changelist', 4, 'Where was I', [
    'Make edits in three places, then jump back through them in order.',
    'Jump back through the places you jumped from (searches, `G`, `%`) and forward again.',
    'Go back to the exact spot where you last left insert mode.',
  ], [
    'There is a list of changes and a list of jumps.',
    'Changes use `g` with semicolon and comma.',
    'Jumps use ctrl-o and ctrl-i (or tab).',
  ], '`g;` goes to the previous change, `g,` to the next. `ctrl-o` jumps back through the jump list, `ctrl-i` forward. `gi` resumes insert mode where you last left it.\n`:changes` and `:jumps` show the lists. These make "go back to what I was doing" a habit instead of scrolling.'),
  C('nvim', 'quickfix', 4, 'Quickfix: jump through results', [
    'Search for a word in every file of a project with `:vimgrep` (or `:grep`).',
    'Open the quickfix list and jump through the results.',
    'Run a substitution on every result at once.',
  ], [
    '`:vimgrep /pattern/ **/*.c` searches recursively.',
    '`:copen` opens the list; `:cnext` and `:cprev` move.',
    '`:cdo` runs a command on each entry.',
  ], '`:vimgrep /todo/ **/*.js` fills the quickfix list; `:copen` shows it, `:cn` / `:cp` move through it (`]q` / `[q` in recent nvim). `:cdo s/old/new/ | update` changes every match and saves each file.\nCompilers fill the same list: `:make` puts errors in quickfix, so you jump from error to error.'),
  C('nvim', 'surround', 4, 'Around and inside', [
    'Change the text inside quotes, inside parentheses and inside an HTML tag.',
    'Delete a word including the space after it.',
    'Yank a whole function body including braces.',
    'Change everything inside the next pair of quotes on the line, with the cursor before them.',
  ], [
    '`i` means inside, `a` means around (including delimiters or spaces).',
    'The tag object is `t`.',
    'Text objects also search forward on the line for the next pair.',
  ], '`ci"` changes inside quotes, `ci(` (or `cib`) inside parentheses, `cit` inside a tag. `daw` deletes a word and its space, `ya{` yanks a block with braces.\nWith the cursor before a pair on the same line, `ci"` jumps to the next quotes. With a surround plugin (`ys`, `cs`, `ds`), adding and changing the delimiters themselves works the same way.'),
  C('nvim', 'normal', 5, 'Normal on many lines', [
    'Add a semicolon to the end of 10 lines with one command.',
    'Comment out every line that contains `printf` with `//`.',
    'Run your last macro on every line of a selection.',
  ], [
    '`:normal` runs normal mode keys on each line of a range.',
    'Combine it with `:g` for "every line that matches".',
    'For a macro in register q, the keys are `@q`.',
  ], '`:%norm A;` appends a semicolon to every line (`:\'<,\'>norm A;` for a selection). `:g/printf/norm I// ` comments matching lines. `:\'<,\'>norm @q` runs macro q on each selected line.\n`:normal` turns any edit you can do once into a batch operation, often faster than writing a macro.'),
  C('nvim', 'regex', 5, 'Vim regex power', [
    'Swap two words separated by a comma on every line: `last, first` becomes `first last`.',
    'Remove trailing whitespace from the whole file.',
    'Wrap every number on a line in brackets.',
    'Use "very magic" mode to write the first one with fewer backslashes.',
  ], [
    'Groups are `\\(` `\\)` and come back as `\\1`, `\\2`.',
    '`\\v` at the start of a pattern makes `()`, `+`, `?`, `{}` special without backslashes.',
    '`&` in the replacement is the whole match.',
  ], '`:%s/\\(\\w\\+\\), \\(\\w\\+\\)/\\2 \\1/` swaps, or with very magic `:%s/\\v(\\w+), (\\w+)/\\2 \\1/`. `:%s/\\s\\+$//e` strips trailing spaces (`e` hides "not found"). `:s/\\d\\+/[&]/g` brackets numbers.\nKeep `\\v` in mind: it makes vim patterns look like the regex you know from other tools.'),
  C('nvim', 'folds', 5, 'Fold the noise away', [
    'Fold a function, open it again, and toggle it.',
    'Close all folds in the file, then open all.',
    'Set the fold method to indentation and see what happens on a code file.',
  ], [
    'Fold commands start with `z`.',
    '`zM` and `zR` are the "all" versions.',
    '`:set foldmethod=indent`.',
  ], '`zf{motion}` creates a manual fold (`zfa{` folds a block), `zo` opens, `zc` closes, `za` toggles. `zM` closes all, `zR` opens all.\nWith `foldmethod=indent` (or `expr` with treesitter) folds follow the code structure. Fold a long file to its outline and you get a map of it.'),
  C('nvim', 'config', 6, 'Grow your config', [
    'Open your `init.lua` (`:e $MYVIMRC`) and add three options you would like (line numbers, relative numbers, a scroll margin...).',
    'Add a mapping on the leader key that saves the file.',
    'Add an autocommand that removes trailing whitespace on save.',
    'Reload and test without restarting.',
  ], [
    'Options in lua: `vim.opt.number = true`.',
    'Mappings: `vim.keymap.set(mode, keys, action)`. The leader is set with `vim.g.mapleader`.',
    'Autocommands: `vim.api.nvim_create_autocmd("BufWritePre", { ... })`.',
  ], '```\nvim.g.mapleader = " "\nvim.opt.number = true\nvim.opt.relativenumber = true\nvim.opt.scrolloff = 8\nvim.keymap.set("n", "<leader>w", "<cmd>w<cr>")\nvim.api.nvim_create_autocmd("BufWritePre", {\n  pattern = "*",\n  command = [[%s/\\s\\+$//e]],\n})\n```\n`:source %` reloads the file you are in. Add one thing at a time, only when you miss it.'),
  C('nvim', 'telescope', 6, 'Find anything', [
    'Open a file in a project by fuzzy name with your finder (telescope, fzf-lua or `:find` with `path+=**`).',
    'Live-grep the project for a word and open a result.',
    'Switch between open buffers through the finder.',
    'Map the three actions to leader keys if they are not yet.',
  ], [
    'Without plugins: `:set path+=**` then `:find part<Tab>`.',
    'Telescope commands are `find_files`, `live_grep`, `buffers`.',
    'Grep needs ripgrep installed.',
  ], 'With telescope: `<cmd>Telescope find_files<cr>`, `live_grep`, `buffers`, usually on `<leader>ff`, `<leader>fg`, `<leader>fb`. Without plugins, `:find` with `path+=**` and `:b part<Tab>` get you surprisingly far.\nFinding by name beats navigating a file tree once a project has more than a handful of files.'),

  /* ---------------------------------------------------------------- linux */
  C('linux', 'help', 1, 'Help yourself', [
    'Open the manual of `ls`, search inside it for "sort" and quit.',
    'Get the short help of a command with a flag instead of the manual.',
    'Find commands related to "copy" without knowing their names.',
    'Find out whether `cd` is a program or something else.',
  ], [
    'Inside `man`, searching works like in vim.',
    'Most tools accept a long option that prints a summary.',
    '`man -k` searches the manual descriptions; `type` tells what a name is.',
  ], '`man ls`, then `/sort` and `n` for next, `q` quits. `ls --help` (GNU) prints a summary; on macOS, `man` is the way. `man -k copy` (or `apropos copy`) searches descriptions.\n`type cd` says it is a shell builtin: it has to be, because a child process could not change your shell\'s directory. `tldr` (if installed) gives example-first summaries.'),
  C('linux', 'tab', 1, 'Let the shell type', [
    'Change into a deep folder by typing only the first 2-3 letters of each part and pressing tab.',
    'Repeat the last command without retyping it, and the one before that.',
    'Search your history for a command you ran earlier today and run it again.',
    'Reuse the last argument of the previous command in a new command.',
  ], [
    'Tab completes; tab twice shows options.',
    'The up arrow walks history; ctrl-r searches it.',
    '`!$` or alt-. inserts the last argument.',
  ], 'Tab completion for paths, commands and often options. ctrl-r starts a reverse search; type part of the command, ctrl-r again for older matches, enter runs it. `!!` is the whole last command (`sudo !!`), `!$` its last argument, alt-. inserts it interactively.\nThese four habits save more typing than any alias.'),
  C('linux', 'editline', 2, 'Edit the command line fast', [
    'Type a long command, jump to its start and end without arrow keys.',
    'Delete the word before the cursor, and everything before the cursor.',
    'Move word by word through the line.',
    'Open the current command in your editor, edit it there and run it.',
  ], [
    'These are emacs-style keys: ctrl-a, ctrl-e, ctrl-w, ctrl-u.',
    'Word moves use alt (or option) with b and f.',
    'ctrl-x ctrl-e opens `$EDITOR` (in zsh it may need `edit-command-line` bound).',
  ], 'ctrl-a start, ctrl-e end, ctrl-w delete word back, ctrl-u delete to start (ctrl-k to end), alt-b / alt-f word back / forward, ctrl-y pastes what you deleted.\nctrl-x ctrl-e opens the command in nvim: perfect for long pipelines. (`set -o vi` gives vi keys instead, if you prefer.)'),
  C('linux', 'links', 2, 'Links', [
    'Create a file, then a hard link and a symbolic link to it.',
    'Look at all three with `ls -li` and compare the inode numbers.',
    'Delete the original. Which link still works?',
    'Make a symlink to a folder and `cd` through it.',
  ], [
    '`ln` makes hard links, `ln -s` symbolic ones.',
    'A hard link is another name for the same inode; a symlink is a small file holding a path.',
  ], '`ln a.txt hard.txt`, `ln -s a.txt soft.txt`. `ls -li` shows the same inode for `a.txt` and `hard.txt`, a different one for the symlink (shown as `soft.txt -> a.txt`).\nDelete `a.txt`: the data lives on through `hard.txt` (the inode still has a name), but `soft.txt` now points nowhere (a dangling link). Symlinks can cross filesystems and point to folders; hard links can not.'),
  C('linux', 'sortuniq', 2, 'Sort, cut, uniq', [
    'Print the list of users from `/etc/passwd` (first field), sorted.',
    'Find which login shells are used and how often.',
    'Sort a list of numbers numerically, then in reverse.',
    'Sort lines by their second column.',
  ], [
    '`/etc/passwd` uses `:` as separator. `cut -d: -f1` takes field 1.',
    '`uniq -c` counts adjacent repeats, so sort first.',
    '`sort -n` is numeric, `-r` reverse, `-k2` by field 2, `-t` sets the separator.',
  ], '`cut -d: -f1 /etc/passwd | sort`; `cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn`. `sort -n`, `sort -rn`, `sort -t: -k3 -n /etc/passwd` sorts by user id.\nWithout `-n`, `10` sorts before `9`, because sort compares text by default.'),
  C('linux', 'headtail', 2, 'Heads and tails', [
    'Print the first 3 and the last 3 lines of a file.',
    'Print everything except the first line (a header).',
    'Print lines 10 to 20 of a file, two different ways.',
    'Follow a growing file live while you append to it from another terminal.',
  ], [
    '`tail -n +2` starts at line 2.',
    'Combine head and tail, or use `sed -n`.',
    '`tail -f` follows.',
  ], '`head -3 f`, `tail -3 f`, `tail -n +2 f` (skip header). Lines 10-20: `sed -n 10,20p f` or `head -20 f | tail -11`.\n`tail -f log` follows appends; `tail -F` keeps following even when the file is rotated. `less +F` does the same with scrollback (ctrl-c to stop following).'),
  C('linux', 'vars', 3, 'Variables and quotes', [
    'Set a shell variable, print it, and print it inside a sentence.',
    'Show the difference between single quotes, double quotes and no quotes with a variable that contains two spaces.',
    'Store the output of a command in a variable.',
    'Export a variable and show that a child shell sees it, and an unexported one it does not.',
  ], [
    'No spaces around `=`.',
    'Single quotes keep everything literal; double quotes expand `$var`.',
    '`$(command)` captures output; `sh -c \'echo $X\'` starts a child shell.',
  ], '`name="a  b"`; `echo "$name"` keeps two spaces, `echo $name` collapses them (word splitting), `echo \'$name\'` prints `$name`. `today=$(date +%F)`.\n`export X=1` puts it in the environment of child processes; a plain `Y=1` stays in your shell. Rule of thumb: always double-quote variables.'),
  C('linux', 'exit', 3, 'Exit codes and chains', [
    'Run a command that succeeds and one that fails, and print the exit code after each.',
    'Run a second command only if the first succeeded, then only if it failed.',
    'Use `grep -q` in an `if` to print a message when a word is in a file.',
    'Make a pipeline fail when its first command fails.',
  ], [
    '`$?` holds the exit code of the last command; 0 is success.',
    '`&&` and `||` chain on success and failure.',
    'In bash and zsh, `set -o pipefail` changes how pipelines report failure.',
  ], '`ls /; echo $?` gives 0, `ls /nope; echo $?` gives non-zero. `mkdir x && cd x` runs cd only on success, `cd x || echo "no x"` on failure.\n`if grep -q word file; then echo found; fi`: `if` tests the exit code, no brackets needed. By default a pipeline\'s status is that of its last command; `pipefail` reports the first failure.'),
  C('linux', 'sed', 3, 'sed basics', [
    'Replace the first `cat` on each line of a file with `dog`, then every `cat`.',
    'Delete all empty lines and all comment lines starting with `#`.',
    'Edit a file in place and keep a backup.',
    'Print only lines 5 to 10.',
  ], [
    '`s/old/new/` replaces once per line, `g` at the end replaces all.',
    '`/pattern/d` deletes matching lines.',
    '`-i` edits in place; on macOS it needs an argument (`-i.bak` or `-i \'\'`).',
  ], '`sed \'s/cat/dog/\' f`, `sed \'s/cat/dog/g\' f`. `sed \'/^$/d; /^#/d\' f` drops empty and comment lines. `sed -i.bak \'s/a/b/g\' f` edits in place and keeps `f.bak` (works on Linux and macOS).\n`sed -n \'5,10p\'` prints a range: `-n` turns off automatic printing, `p` prints selected lines.'),
  C('linux', 'here', 3, 'Here documents', [
    'Create a file with five lines of text in one command, without an editor.',
    'Do the same but let a variable expand inside the text.',
    'Do it again with a quoted marker so that `$HOME` stays literal.',
    'Feed several lines to a command (like `wc -l` or `sort`) without a file.',
  ], [
    '`cat > file <<EOF` ... `EOF`.',
    'Quoting the marker (`<<\'EOF\'`) turns off expansion.',
  ], '```\ncat > notes.txt <<EOF\nhello $USER\ntoday is $(date +%A)\nEOF\n```\nWith `<<\'EOF\'` the text is taken literally. `sort <<EOF ... EOF` feeds lines straight to a command; `<<<"text"` (a here string) passes one line.\nHere documents are how scripts write config files and multi-line messages.'),
  C('linux', 'tr', 4, 'Translate characters', [
    'Turn a sentence into upper case.',
    'Replace all spaces with newlines, so every word is on its own line.',
    'Delete all digits from a line.',
    'Squeeze repeated spaces into one.',
  ], [
    '`tr` reads stdin only; pipe or redirect into it.',
    '`-d` deletes, `-s` squeezes.',
    'Classes like `[:upper:]` and `[:digit:]` work.',
  ], '`tr a-z A-Z` (or `[:lower:] [:upper:]`), `tr \' \' \'\\n\'`, `tr -d \'0-9\'`, `tr -s \' \'`.\n`tr` works on single characters, not words: for word replacements use `sed`. `tr -cs \'[:alpha:]\' \'\\n\'` (complement + squeeze) is the classic "one word per line".'),
  C('linux', 'find2', 4, 'find that acts', [
    'Find all `.tmp` files under a test folder and delete them in one command.',
    'Find all `.sh` files and make them executable.',
    'Find files bigger than 1 MB changed in the last week and list them with sizes.',
    'Find all `.c` files and count the lines in all of them together.',
  ], [
    '`-delete` and `-exec` act on what find found.',
    '`-exec cmd {} +` batches many files into one command; `\\;` runs once per file.',
    'Tests can be combined: `-size +1M -mtime -7`.',
  ], '`find dir -name \'*.tmp\' -delete`, `find . -name \'*.sh\' -exec chmod +x {} +`, `find ~ -type f -size +1M -mtime -7 -exec ls -lh {} +`, `find . -name \'*.c\' -exec cat {} + | wc -l`.\nAlways run the find without the action first to see what it matches. Quote patterns (`\'*.tmp\'`) so the shell does not expand them before find sees them.'),
  C('linux', 'ownership', 4, 'Users, groups, sudo', [
    'Print your user name, your user id and all groups you are in.',
    'Find who owns `/etc/hosts` and with which permissions.',
    'Read a file only root can read, using sudo, and see what is logged.',
    'Change the group of a file you own to another group you are in.',
  ], [
    '`id` prints everything about you.',
    '`ls -l` shows owner and group.',
    '`chgrp` changes the group; `chown` the owner (that one needs root).',
  ], '`whoami`, `id`, `groups`. `ls -l /etc/hosts` shows owner root. `sudo cat /etc/sudoers` (careful: read only) asks for your password; sudo logs the command.\n`chgrp staff file` works for groups you belong to; giving files to other users needs `sudo chown user file`. Never run things as root that do not need it.'),
  C('linux', 'curlapi', 4, 'Talk to an API', [
    'Fetch JSON from a public API (for example a GitHub repository URL from `api.github.com`) with curl.',
    'Pretty-print it and pick out two fields with `jq`.',
    'Show only the response headers, and then only the status code.',
    'Save the response to a file and follow redirects.',
  ], [
    '`curl -s` hides the progress bar.',
    '`jq .` pretty-prints, `jq .name` picks a field.',
    '`-I` headers only, `-w \'%{http_code}\'` the status, `-L` follows redirects, `-o` saves.',
  ], '`curl -s https://api.github.com/repos/neovim/neovim | jq \'.stargazers_count, .language\'`. `curl -sI URL` shows headers; `curl -s -o /dev/null -w \'%{http_code}\\n\' URL` only the status. `curl -sL -o out.json URL`.\n`jq` is to JSON what awk is to columns: install it if you do not have it.'),
  C('linux', 'diff', 4, 'Compare files', [
    'Make two versions of a file and show the differences.',
    'Show them side by side.',
    'Compare two folders and list only which files differ.',
    'Compare two sorted lists and print what is only in the first, only in the second, and in both.',
  ], [
    '`diff -u` is the unified format git uses.',
    '`diff -y` is side by side; `diff -rq` compares folders briefly.',
    '`comm` needs sorted input.',
  ], '`diff -u a.txt b.txt`, `diff -y a.txt b.txt`, `diff -rq dir1 dir2`. `comm -23 a b` is only in a, `-13` only in b, `-12` in both.\n`diff <(sort a) <(sort b)` compares sorted versions without temp files: process substitution turns a command into a file name.'),
  C('linux', 'brace', 5, 'Expansions', [
    'Create files `log1.txt` to `log20.txt` in one command.',
    'Make a backup copy of a file with one short command, without typing the name twice.',
    'List all `.c` and `.h` files in one glob.',
    'Rename `report.txt` to `report.md` using a parameter expansion.',
  ], [
    'Brace sequences: `{1..20}`.',
    '`cp file{,.bak}` expands to two words.',
    '`${var%.txt}` removes a suffix.',
  ], '`touch log{1..20}.txt`, `cp config{,.bak}` (becomes `cp config config.bak`), `ls *.{c,h}`. `f=report.txt; mv "$f" "${f%.txt}.md"`.\nParameter expansion: `${f%.*}` removes the extension, `${f##*/}` the folder (like basename), `${f/old/new}` replaces. No external tool needed.'),
  C('linux', 'subst', 5, 'Process substitution', [
    'Compare the file lists of two folders without temp files.',
    'Feed the output of two commands to `paste` side by side.',
    'Read a command\'s output line by line in a `while` loop without a pipe (so variables survive).',
  ], [
    '`<(command)` is replaced by a file name that contains the output.',
    'A pipe into `while` runs the loop in a subshell.',
    '`done < <(command)`.',
  ], '`diff <(ls dir1) <(ls dir2)`, `paste <(cut -f1 a) <(cut -f2 b)`.\n```\ncount=0\nwhile read -r line; do count=$((count + 1)); done < <(ls)\necho $count\n```\nWith `ls | while ...` the loop runs in a subshell in bash, so `count` would be lost after it. (zsh runs the last part of a pipe in the current shell, bash does not.)'),
  C('linux', 'rsync', 5, 'rsync like a pro', [
    'Sync a folder to a backup folder, then change one file and sync again: only that one is copied.',
    'Do a dry run that shows what would change.',
    'Mirror exactly: files deleted in the source are deleted in the copy.',
    'Exclude a pattern like `node_modules`.',
  ], [
    '`-a` archive mode, `-v` verbose, `-n` dry run.',
    'A trailing slash on the source matters.',
    '`--delete` mirrors; `--exclude` skips.',
  ], '`rsync -av src/ backup/` copies the contents of src into backup; without the slash you get `backup/src/`. `rsync -avn ...` shows what would happen. `rsync -av --delete --exclude node_modules src/ backup/` mirrors.\nrsync only transfers what changed, locally or over ssh (`rsync -av src/ host:backup/`).'),
  C('linux', 'systemd', 6, 'Services and logs', [
    'List running services (systemd: `systemctl`; macOS: `launchctl list`).',
    'Show the status of one service and its recent log lines.',
    'Follow the system log live while you trigger something (plug a device, run `sudo true`).',
    'Find the log lines of the last boot that contain "error".',
  ], [
    'systemd: `systemctl status NAME`, logs with `journalctl -u NAME`.',
    'macOS: `log stream` and `log show --last 10m`.',
    '`journalctl -b -p err` shows errors since boot.',
  ], 'Linux: `systemctl list-units --type=service --state=running`, `systemctl status ssh`, `journalctl -u ssh -n 50`, `journalctl -f`, `journalctl -b -p err`.\nmacOS: `launchctl list`, `log stream --predicate \'eventMessage contains "sudo"\'`, `log show --last 1h | grep -i error`.\nWhen something breaks, the log usually already says why.'),

  /* ---------------------------------------------------------------- C */
  C('c', 'printf', 1, 'printf formats', [
    'Print an int, a double with 2 decimals, a char and a string in one printf.',
    'Print a number right-aligned in 8 columns, left-aligned, and with leading zeros.',
    'Print a percent sign and a tab.',
    'Print a `size_t` from `sizeof` and an address without warnings.',
  ], [
    'The conversions are `%d %f %c %s`; precision goes after a dot.',
    'A width number pads; `-` aligns left; `0` pads with zeros.',
    '`%zu` is for size_t, `%p` for pointers (cast to `void *`).',
  ], '`printf("%d %.2f %c %s\\n", 42, 3.14159, \'x\', "hi")`, `"%8d|%-8d|%08d"`, `"100%%\\t"`. `printf("%zu %p\\n", sizeof(int), (void *) &x)`.\nCompile with `-Wall`: it checks format strings against the arguments and warns on every mismatch, one of the most useful warnings C has.'),
  C('c', 'scanf', 2, 'Reading input safely', [
    'Read an int with `scanf` and check that it worked. Type letters and see what happens.',
    'Read a whole line with spaces using `fgets` and strip the newline.',
    'Read a line, then parse two numbers from it with `sscanf`.',
    'Read a number with `strtol` and detect trailing garbage like `12abc`.',
  ], [
    '`scanf` returns how many fields it filled.',
    '`fgets` keeps the `\\n`; `strcspn` finds it.',
    '`strtol` gives you an end pointer: where it stopped reading.',
  ], 'The robust pattern: read a line with `fgets(buf, sizeof buf, stdin)`, then parse it with `sscanf(buf, "%d %d", &a, &b) == 2` or `strtol(buf, &end, 10)` and check `*end == \'\\n\' || *end == \'\\0\'`.\nPlain `scanf("%d")` leaves bad input in the buffer, so the next read fails again: a classic infinite loop.'),
  C('c', 'switch', 2, 'switch and enums', [
    'Define an `enum color { RED, GREEN, BLUE };` and print the numeric values.',
    'Write a function that returns the name of a color with a `switch`.',
    'Leave out a `break` on purpose and watch the fall-through.',
    'Compile with `-Wall` after removing one case: what does the compiler say?',
  ], [
    'Enum constants are ints starting at 0.',
    'Without `break`, execution continues into the next case.',
    '`-Wswitch` (part of -Wall) warns about unhandled enum values when there is no default.',
  ], '```\nenum color { RED, GREEN, BLUE };\nconst char *name(enum color c) {\n    switch (c) {\n    case RED:   return "red";\n    case GREEN: return "green";\n    case BLUE:  return "blue";\n    }\n    return "?";\n}\n```\nReturning from each case avoids `break`. Leaving out `default` for an enum switch lets the compiler warn you when you add a new color and forget it.'),
  C('c', 'scope', 2, 'Scope and lifetime', [
    'Declare the same variable name in main and inside a block; print both.',
    'Write a function with a `static` local counter that remembers its value between calls.',
    'Write a function that returns a pointer to a local array. Compile with `-Wall` and read the warning.',
    'Make a global variable visible in only one file.',
  ], [
    'An inner declaration hides (shadows) the outer one inside its braces.',
    'A `static` local lives for the whole program but is only visible inside the function.',
    'Locals die when the function returns.',
  ], 'Variables live in the block where they are declared. `static int n = 0;` inside a function is initialised once and keeps its value: `n++` counts calls.\nReturning the address of a local is undefined behaviour: the memory is reused after return (`-Wall` warns "address of stack memory"). `static` at file level makes a global private to that file.'),
  C('c', 'recursion', 3, 'Recursion', [
    'Write `factorial(n)` recursively and iteratively.',
    'Write `fib(n)` recursively and time `fib(40)`. Then write it with a loop.',
    'Write a recursive function that prints a number\'s digits in order, using only `% 10` and `/ 10`.',
    'Call a recursive function without a base case and see what happens.',
  ], [
    'Every recursion needs a base case that stops it.',
    'Naive `fib` recomputes the same values again and again.',
    'For the digits: recurse first, then print.',
  ], '`long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }`. Naive `fib(40)` makes over 300 million calls; a loop with two variables does 40 steps.\n`void digits(int n) { if (n >= 10) digits(n / 10); putchar(\'0\' + n % 10); }` prints in order because the print happens on the way back. Missing a base case overflows the stack: a segfault.'),
  C('c', 'const', 3, 'const correctness', [
    'Write a function that takes `const char *` and try to modify the string inside. Read the error.',
    'Explain the difference between `const char *p`, `char *const p` and `const char *const p`, and try to change `p` and `*p` for each.',
    'Find a string literal assignment like `char *s = "hi"; s[0] = \'H\';` and run it.',
  ], [
    'Read declarations from right to left.',
    'String literals are read-only memory.',
  ], '`const char *p`: the chars are const, the pointer can move. `char *const p`: the pointer is fixed, the chars can change. `const char *const p`: neither.\nWriting to a string literal is undefined and usually crashes: write `const char *s = "hi";` so the compiler stops you, or `char s[] = "hi";` for a modifiable copy. `const` parameters document that a function only reads.'),
  C('c', 'twodim', 3, 'Strings in arrays', [
    'Store 5 names in an array of strings, two ways: `char names[5][20]` and `const char *names[5]`.',
    'Sort the names alphabetically with `qsort` and `strcmp`.',
    'Print the size of both arrays with `sizeof` and explain the difference.',
  ], [
    'A 2D char array holds copies; an array of pointers points at literals.',
    'The qsort compare function gets pointers to elements: for `char *` elements that is `char **`.',
  ], '`char names[5][20]` is 100 bytes of copies you can modify. `const char *names[5]` is 5 pointers (40 bytes on 64-bit) to read-only literals.\n```\nint cmp(const void *a, const void *b) {\n    return strcmp(*(const char *const *) a, *(const char *const *) b);\n}\nqsort(names, 5, sizeof names[0], cmp);\n```\nFor the 2D array the compare casts to `const char *` directly, since each element is the char row itself.'),
  C('c', 'ptrarith', 4, 'Pointer arithmetic', [
    'Walk an int array with a pointer from start to end, without `[]`.',
    'Print `p`, `p + 1` and the difference in bytes for an int pointer and a char pointer.',
    'Show that `a[i]` and `*(a + i)` and even `i[a]` are the same.',
    'Write `sum(const int *begin, const int *end)` that sums a range.',
  ], [
    '`p + 1` moves by one element, not one byte.',
    '`a[i]` is defined as `*(a + i)`.',
    'A one-past-the-end pointer is allowed for comparing, not for reading.',
  ], '`for (const int *p = a; p < a + n; p++) s += *p;`. An `int *` steps by `sizeof(int)`, a `char *` by 1. `a[i] == *(a + i) == i[a]` because addition commutes (do not write `i[a]` in real code).\nThe begin/end range style (`end` one past the last element) is how C++ iterators work too.'),
  C('c', 'funcptr', 5, 'Function pointers', [
    'Store the address of a function in a variable and call it through the variable.',
    'Build a table of operations: an array of function pointers for `+ - * /`, indexed by operator.',
    'Pass your own compare function to `qsort` to sort descending.',
    'Use `typedef` to make the function pointer type readable.',
  ], [
    'The type of a pointer to `int f(int, int)` is `int (*)(int, int)`.',
    'The name of a function is its address.',
    '`typedef int (*binop)(int, int);`',
  ], '```\ntypedef double (*binop)(double, double);\ndouble add(double a, double b) { return a + b; }\nbinop ops[] = { add, sub, mul, divide };\nprintf("%g\\n", ops[0](2, 3));\n```\nFunction pointers turn behaviour into data: dispatch tables, callbacks (qsort, signal handlers), plugin systems. A typedef keeps the declarations readable.'),
  C('c', 'valgrind', 5, 'Hunt memory bugs', [
    'Write a program that leaks memory (malloc without free), one that reads past the end of an array, and one that uses memory after free.',
    'Compile each with `-g -fsanitize=address` and run them. Read the reports.',
    'Find the exact line of each bug from the report and fix it.',
  ], [
    'AddressSanitizer is built into clang and gcc.',
    'The report shows the bad access, where the memory was allocated and where it was freed.',
    'On macOS, leak detection may need `ASAN_OPTIONS=detect_leaks=1` or the `leaks` tool.',
  ], '`cc -g -fsanitize=address,undefined bug.c && ./a.out` stops at the first invalid access and prints a stack trace with file and line numbers: heap-buffer-overflow, heap-use-after-free, and leak reports at exit.\nMake `-fsanitize=address,undefined -g` your default debug build: these bugs are silent without it and can corrupt data far from where they happen.'),
  C('c', 'header', 4, 'Headers and static', [
    'Split a program into `main.c`, `util.c` and `util.h`.',
    'Include the header twice in `main.c` without include guards and read the error; then add guards.',
    'Make a helper function in `util.c` `static` and try to call it from main.',
    'Build with one command, then with separate `-c` steps and a link step.',
  ], [
    'Headers declare, `.c` files define.',
    'Include guards: `#ifndef UTIL_H` / `#define UTIL_H` / `#endif`.',
    '`static` at file scope hides a function from other files.',
  ], '`cc -c util.c`, `cc -c main.c`, `cc -o app main.o util.o`: compile each file to an object, then link. The linker connects calls in main.o to definitions in util.o.\nWithout guards, a header with a struct or typedef included twice gives "redefinition" errors. `static` functions are private to their file, so their names never clash with other files.'),
  C('c', 'argv', 4, 'Command line arguments', [
    'Print `argc` and every `argv[i]` with its index.',
    'Write a program `sum` that adds all its numeric arguments: `./sum 1 2 3` prints 6.',
    'Print an error and exit 2 if an argument is not a number.',
    'Run it with an argument in quotes containing a space and see that it is one argument.',
  ], [
    '`argv[0]` is the program name.',
    '`strtol` with an end pointer checks for a valid number.',
    'The shell does the splitting and quoting before your program starts.',
  ], '`int main(int argc, char *argv[])`; loop `i` from 1 to `argc - 1`. `long v = strtol(argv[i], &end, 10); if (*end || end == argv[i]) { fprintf(stderr, "not a number: %s\\n", argv[i]); return 2; }`.\n`./sum "1 2"` gives one argument `1 2`: quoting is the shell\'s job, your program just sees the array.'),
  C('c', 'typedef', 4, 'typedef and struct tricks', [
    'Define a `typedef struct { double x, y; } Vec2;` and write `add`, `scale` and `length` functions.',
    'Initialise a struct with designated initialisers.',
    'Return a struct by value from a function.',
    'Print `sizeof` of a struct with a `char` and an `int` and explain the padding.',
  ], [
    'Designated initialisers: `{ .x = 1, .y = 2 }`.',
    'Small structs are fine to pass and return by value.',
    'The compiler aligns members to their size.',
  ], '```\ntypedef struct { double x, y; } Vec2;\nVec2 add(Vec2 a, Vec2 b) { return (Vec2){ a.x + b.x, a.y + b.y }; }\nVec2 v = { .x = 3, .y = 4 };\n```\n`(Vec2){...}` is a compound literal. `struct { char c; int i; }` is usually 8 bytes, not 5: three bytes of padding put `i` on a 4-byte boundary. Ordering members large to small reduces padding.'),
  C('c', 'bitflags', 5, 'Flags in bits', [
    'Define flags `READ = 1, WRITE = 2, EXEC = 4` with `#define` or an enum.',
    'Combine them into one `unsigned` permissions value, test, add and remove a flag.',
    'Print a permissions value as `rwx` letters.',
    'Write a function `has_all(perms, mask)`.',
  ], [
    'Combine with `|`, test with `&`, remove with `& ~`.',
    'Each flag must be a different power of two.',
  ], '```\nenum { READ = 1 << 0, WRITE = 1 << 1, EXEC = 1 << 2 };\nunsigned p = READ | WRITE;\nif (p & WRITE) ...\np &= ~WRITE;\nint has_all(unsigned p, unsigned m) { return (p & m) == m; }\n```\nThis is exactly how `open()` flags and Unix permissions work. `(p & m) == m` checks all bits, `p & m` checks any.'),
  C('c', 'stack', 5, 'A stack as a module', [
    'Write `stack.h` / `stack.c` with an opaque `Stack` type: `stack_new`, `stack_push`, `stack_pop`, `stack_free`.',
    'The struct definition stays in `stack.c`; main only sees `typedef struct Stack Stack;`.',
    'The stack grows with `realloc`.',
    'Test it with 1000 pushes and pops under AddressSanitizer.',
  ], [
    'An incomplete type in the header: users can hold pointers but not look inside.',
    'Return `NULL` or an error code when allocation fails.',
  ], 'Header: `typedef struct Stack Stack; Stack *stack_new(void); int stack_push(Stack *, int); int stack_pop(Stack *, int *out); void stack_free(Stack *);`. The `.c` defines `struct Stack { int *data; size_t len, cap; };`.\nOpaque types are C\'s encapsulation: callers can not depend on the fields, so you can change them freely. `FILE` works the same way.'),
  C('c', 'gdb', 6, 'Step through with a debugger', [
    'Compile a program with `-g -O0`.',
    'Start it in `lldb` (macOS) or `gdb`, set a breakpoint in a function and run.',
    'Step line by line, step into a call, print variables and the backtrace.',
    'Make it crash on purpose (null pointer) and find the line from the debugger.',
  ], [
    'lldb: `b func`, `r`, `n`, `s`, `p var`, `bt`. gdb uses almost the same letters.',
    'After a crash, `bt` shows where it happened.',
    '`watch var` stops when a variable changes.',
  ], '`cc -g -O0 prog.c -o prog && lldb ./prog`; `b main`, `r`, `n` (next line), `s` (step into), `p x`, `bt` (backtrace), `c` (continue), `watch set var x` (lldb) or `watch x` (gdb).\nA debugger answers "what is the value right now" without adding printf and recompiling. After a segfault, `bt` points to the exact line.'),
  C('c', 'undefined', 6, 'Undefined behaviour zoo', [
    'Write tiny programs for: signed overflow, reading an uninitialised variable, out-of-bounds index, `i = i++ + 1`.',
    'Compile each with `-O0` and `-O2` and compare the results.',
    'Run them with `-fsanitize=undefined,address` and read what it says.',
  ], [
    'Undefined means the compiler may assume it never happens.',
    'With optimisations, the compiler uses that assumption: results can change completely.',
    '`-Wall -Wextra` already warns about some of them.',
  ], 'Signed overflow, uninitialised reads, out-of-bounds access and unsequenced modification are undefined: the program has no meaning, and `-O2` often shows it (a loop with `i + 1 > i` becomes infinite or disappears).\nUBSan reports them at runtime. Rules to live by: use unsigned for bit tricks, initialise everything, check indexes, one modification per variable per expression.'),

  /* ---------------------------------------------------------------- git */
  C('git', 'log', 1, 'Read the history', [
    'Show the history as one line per commit with a graph.',
    'Show only the last 3 commits with the changed files.',
    'Show commits by one author or with a word in the message.',
    'Show what one commit changed.',
  ], [
    '`git log` has many flags: `--oneline`, `--graph`, `--stat`, `-n`.',
    '`--author` and `--grep` filter.',
    '`git show` displays a commit.',
  ], '`git log --oneline --graph --all`, `git log -3 --stat`, `git log --author=mia`, `git log --grep=fix`, `git show abc123`.\nMake an alias: `git config --global alias.lg "log --oneline --graph --all"`, then `git lg` shows the whole tree.'),
  C('git', 'restore', 1, 'Undo before commit', [
    'Change a file and throw the change away.',
    'Stage a file and unstage it again without losing the change.',
    'Delete a tracked file by accident and bring it back.',
  ], [
    'Modern git has `restore` for files.',
    '`--staged` acts on the index instead of the working tree.',
  ], '`git restore file` discards working tree changes (they are gone), `git restore --staged file` unstages and keeps the change, `git restore file` also brings back a deleted file.\nOlder docs use `git checkout -- file` and `git reset HEAD file` for the same things. `git status` always prints the right command for the situation.'),
  C('git', 'remote', 2, 'Remotes', [
    'Create a bare repository in a folder as a pretend server: `git init --bare ~/lab/server.git`.',
    'Add it as `origin` to a project, push `main` and set upstream.',
    'Clone it into a second folder, commit there and push.',
    'Fetch and pull the change in the first folder.',
  ], [
    '`git remote add origin PATH`.',
    '`git push -u origin main` sets upstream once.',
    '`fetch` downloads, `pull` downloads and merges.',
  ], 'A bare repo has no working tree: perfect as a local "server". `git remote add origin ~/lab/server.git`, `git push -u origin main`, `git clone ~/lab/server.git copy`, commit and `git push` in copy, `git pull` in the original.\nThis is exactly GitHub, minus the website: remotes are just other repositories.'),
  C('git', 'tags', 2, 'Tags and versions', [
    'Tag the current commit as `v0.1` with an annotated tag.',
    'List tags, show one, and check out the tagged state.',
    'See which commits came since the last tag.',
    'Push tags to a remote.',
  ], [
    'Annotated tags have a message: `-a` and `-m`.',
    '`git describe` names a commit relative to a tag.',
    'Tags are not pushed by default.',
  ], '`git tag -a v0.1 -m "first"`, `git tag`, `git show v0.1`, `git switch --detach v0.1`. `git log v0.1..HEAD --oneline` lists commits since. `git describe` prints `v0.1-3-gabc123` (3 commits after v0.1).\n`git push origin v0.1` or `--tags`. Tags mark releases so you can always get back to what you shipped.'),
  C('git', 'addp', 3, 'Commit parts of a file', [
    'Make two unrelated changes in one file.',
    'Stage only the first one interactively and commit it.',
    'Commit the second one separately.',
    'Check with `git log -p` that each commit contains one idea.',
  ], [
    '`git add -p` asks per hunk.',
    '`s` splits a hunk into smaller ones; `e` lets you edit it.',
  ], '`git add -p file` shows each change: `y` stage, `n` skip, `s` split, `q` quit. Then commit, then `git add file` and commit again.\nSmall commits with one idea each are easier to review, revert and bisect. `git diff --staged` shows exactly what will be committed.'),
  C('git', 'revert', 3, 'Undo a shared commit', [
    'Make three commits, then undo the middle one without rewriting history.',
    'Look at the new commit git made.',
    'Undo the last commit locally instead, keeping the changes in the working tree.',
  ], [
    '`revert` makes a new commit that does the opposite.',
    '`reset` moves the branch; `--soft` and `--mixed` keep changes.',
  ], '`git revert <sha>` adds a commit that undoes `<sha>`: safe on shared branches, history stays intact. `git reset HEAD~1` (mixed) removes the last commit but keeps its changes unstaged; `--soft` keeps them staged; `--hard` throws them away.\nRule: revert what others have, reset only what is still yours.'),
  C('git', 'cherry', 4, 'Cherry-pick', [
    'On a feature branch, make a fix commit among other commits.',
    'Bring only the fix to `main` without merging the rest.',
    'Cherry-pick two commits at once, and abort one that conflicts.',
  ], [
    '`git cherry-pick <sha>` replays one commit onto the current branch.',
    '`--abort` gives up during a conflict.',
  ], '`git switch main`, `git cherry-pick abc123`. A range: `git cherry-pick a1..b2` (from after a1 to b2). On conflict, fix and `git cherry-pick --continue`, or `--abort`.\nThe commit gets a new hash on main because its parent is different. Useful for hotfixes; overused it leads to duplicated commits.'),
  C('git', 'blame', 4, 'Who wrote this line', [
    'Show who last changed each line of a file.',
    'Limit it to a range of lines.',
    'Ignore whitespace-only changes in blame.',
    'Find the commit that introduced a specific string anywhere in history.',
  ], [
    '`git blame -L 10,20 file`.',
    '`-w` ignores whitespace.',
    '`git log -S` searches for added or removed text (the pickaxe).',
  ], '`git blame file`, `git blame -L 10,20 file`, `git blame -w`. `git log -S "max_retries" --oneline` finds commits where the count of that string changed: when it was added and when removed.\nBlame tells you the commit; `git show <sha>` tells you why (if the message is good, which is why your messages should be).'),
  C('git', 'worktree', 5, 'Two branches at once', [
    'Add a second working tree for another branch in a sibling folder.',
    'Work on a fix there while your main folder keeps its uncommitted changes.',
    'List and remove the worktree.',
  ], [
    '`git worktree add ../fix fix-branch`.',
    'Both folders share one repository.',
  ], '`git worktree add -b hotfix ../hotfix main` creates a folder on a new branch. Commit there; the main folder is untouched. `git worktree list`, `git worktree remove ../hotfix`.\nNo stashing, no second clone: one object database, many checkouts.'),
  C('git', 'hooks', 5, 'A hook that guards you', [
    'Write a `pre-commit` hook that refuses commits containing `TODO REMOVE`.',
    'Make it executable and test it.',
    'Write a `commit-msg` hook that rejects messages shorter than 10 characters.',
    'Bypass a hook once on purpose.',
  ], [
    'Hooks live in `.git/hooks/` and must be executable.',
    '`git diff --cached` shows what is about to be committed.',
    'A non-zero exit stops the commit; `--no-verify` skips hooks.',
  ], '```\n#!/bin/sh\n# .git/hooks/pre-commit\nif git diff --cached | grep -q \'TODO REMOVE\'; then\n  echo "commit blocked: remove TODO REMOVE" >&2\n  exit 1\nfi\n```\nThe `commit-msg` hook gets the message file as `$1`: `[ $(wc -c < "$1") -ge 10 ]`. `git commit --no-verify` skips both. Hooks are not shared by cloning; tools like pre-commit manage that.'),
  C('git', 'squash', 6, 'Squash and fixup', [
    'Make a commit, then a fix for it with `git commit --fixup`.',
    'Fold the fix into the original with an autosquash rebase.',
    'Squash three commits into one with a soft reset instead.',
  ], [
    '`--fixup <sha>` makes a commit named `fixup! ...`.',
    '`git rebase -i --autosquash` moves fixups to the right place (or `git -c sequence.editor=: rebase -i --autosquash` without an editor).',
    '`git reset --soft HEAD~3` then one commit.',
  ], '`git commit --fixup abc123`, then `git rebase -i --autosquash abc123~1` places and marks the fixup automatically. Alternative: `git reset --soft HEAD~3 && git commit` squashes the last three into one.\nOnly rewrite commits you have not pushed (or that only you use), and push with `--force-with-lease` if you must.'),
  C('git', 'config', 2, 'Configure git well', [
    'Set your name, email and default branch name globally.',
    'Set nvim as the editor and a nicer diff (for example `diff.colorMoved`).',
    'Add three aliases you will use.',
    'Look at where all settings come from.',
  ], [
    '`git config --global user.name ...`',
    '`init.defaultBranch`, `core.editor`.',
    '`git config --list --show-origin`.',
  ], '`git config --global user.name "Mia"`, `user.email`, `init.defaultBranch main`, `core.editor nvim`, `diff.colorMoved zebra`, `pull.rebase true` (if you prefer). Aliases: `alias.st status`, `alias.co switch`, `alias.lg "log --oneline --graph --all"`.\n`git config --list --show-origin` shows each setting and its file: system, global (`~/.gitconfig`), repo (`.git/config`).'),

  /* ---------------------------------------------------------------- accuracy */
  C('accuracy', 'posture', 1, 'Set up to be accurate', [
    'Check your posture: wrists floating, forearms level, screen at eye height.',
    'Put your fingers on the home row and find the bumps on F and J without looking.',
    'Type one 30 second test and say the letters quietly in your head as you type.',
  ], [
    'Many errors come from fingers drifting off the home row.',
    'Returning to F and J after every word keeps your map correct.',
  ], 'Accuracy starts with a stable base: the index fingers rest on the bumps of F and J, and every reach comes back home. Hands that float (not wrists planted) move more freely and reach more precisely.\nSaying letters in your head slows you a little and links each key to a sound, which helps with letters you mix up.', ['time', { seconds: 30, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'pairs', 2, 'Your confused pairs', [
    'Open stats and look at your most missed keys.',
    'Pick the two letters you mix up most often (like `e` and `r`, or `i` and `o`).',
    'Run training on those letters for 3 minutes.',
    'Then a 60 second test: did those errors drop?',
  ], [
    'Confused pairs are usually neighbours typed by the wrong finger.',
    'Say which finger types each letter before you start.',
  ], 'Most errors are not random: a few pairs cause most of them, typically neighbours on the same row or the same key on the other hand. Drilling exactly those letters slowly, with the right finger, fixes the wrong habit at its source.\nCheck the stats after a week; a pair that keeps showing up needs another slow round.', ['train', { kind: 'weak keys', count: 50, strict: true }]),
  C('accuracy', 'look', 2, 'Read one word ahead, type the current one', [
    'Type a 60 second test where you consciously look at the next word while typing the current one.',
    'Type the next test focusing only on the current word.',
    'Compare the error counts.',
  ], [
    'Errors often happen at word boundaries when the eyes jump.',
    'A steady half-word look-ahead is the sweet spot for most people.',
  ], 'Reading ahead prepares the next word, but looking too far ahead makes fingers type what the eyes see instead of what is current. Most typists are most accurate with a short look-ahead: the end of the current word and the start of the next.\nNotice where your errors fall: at the start of words (eyes too far ahead) or the end (rushing).', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'numbers', 3, 'Numbers row', [
    'Type a 60 second test with numbers on.',
    'Write down which number keys you hit wrong.',
    'Practise reaching the number row with the correct fingers: 1 and 2 left pinky and ring, 5 and 6 indexes.',
    'Repeat the test and compare.',
  ], [
    'The number row is the longest reach and the least practised.',
    'Many people use the wrong hand for 6.',
  ], 'The number row is a long reach and most people learned it last, often with wrong fingers. Using the same finger that types the letter below (4 above r, 7 above u) keeps the map simple.\nSlow, correct reaches build a reliable path; speed comes afterwards on its own.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: true, pace: 'off' }]),
  C('accuracy', 'caps', 3, 'Capitals without errors', [
    'Type a test with punctuation (capitals come with it).',
    'For every capital, use the shift on the opposite hand from the letter.',
    'Count capitals typed with the same hand\'s shift in the next test: aim for zero.',
  ], [
    'Opposite shift: A with right shift, L with left shift.',
    'Same-hand shift twists the hand and causes misses.',
  ], 'Holding shift with the same hand as the letter forces a twist that moves your fingers off home position. Opposite-hand shift keeps both hands in place: one holds, the other types.\nIt feels slow for a few days, then it becomes automatic and both accuracy and speed go up.', ['time', { seconds: 60, wordset: '200', punct: true, numbers: false, pace: 'off' }]),
  C('accuracy', 'code', 4, 'Accurate code', [
    'Do two code tests of the language you are learning.',
    'Note which symbols you missed.',
    'Run symbols training for those characters.',
    'Do one more code test, slower, aiming for 98%.',
  ], [
    'In code one wrong character is a bug, not a typo.',
    'Brackets and quotes come in pairs: type both deliberately.',
  ], 'Code punishes typos more than prose: a wrong bracket is a compile error. The hard characters are symbols on the shifted number row and around the right pinky: `{ } [ ] ( ) ; : \' "`.\nTyping code at a slightly lower speed with high accuracy is faster overall than fast typing plus hunting compiler errors.', ['code', { lang: 'c', snippets: 2 }]),
  C('accuracy', 'tired', 4, 'Accuracy when tired', [
    'At the end of a session, type a 60 second test and note accuracy.',
    'Take a 2 minute break: stand up, shake out your hands.',
    'Type another test and compare.',
  ], [
    'Fatigue shows up first as accuracy, then as speed.',
    'Short breaks do more than pushing through.',
  ], 'Tired fingers get sloppy before they get slow, so a dropping accuracy at the end of a session is a sign to stop or rest, not to push. Practising while exhausted trains sloppy habits.\nShort, focused sessions with breaks beat one long grind.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'streak', 5, 'Error-free streak', [
    'Type words mode with 25 words and try to finish with zero errors.',
    'If you make an error, restart immediately.',
    'Keep going until you have three clean runs in a row.',
  ], [
    'Slow down until zero errors is possible, then hold that speed.',
    'The pressure of "no mistake allowed" is part of the exercise.',
  ], 'A zero-error rule makes you find the speed at which you are actually in control. That speed is lower than your top speed, and practising there builds clean motor patterns.\nThree clean runs in a row prove it was not luck.', ['words', { count: 25, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('accuracy', 'symbols2', 5, 'Symbol sprint', [
    'Do symbols training for 5 minutes.',
    'Type a code test and count the symbol errors.',
    'Write 10 lines of real code in your editor without backspacing on symbols.',
  ], [
    'Learn the finger for each symbol, especially `{ } [ ] | \\`.',
    'Shifted symbols need the opposite shift too.',
  ], 'Symbols are where accuracy collapses for most programmers. Each one has a home finger: the right pinky owns `- = [ ] \\ ; \' /` and their shifted versions. Drilling them slowly with the right finger replaces hunting with reaching.', ['code', { lang: 'c', snippets: 2 }]),
  C('accuracy', 'blind', 6, 'Blind run', [
    'Cover your hands (a cloth or a box) and type three 60 second tests.',
    'Compare the accuracy with your normal tests.',
    'Note the keys where you hesitated: those are your blind spots.',
  ], [
    'If accuracy drops a lot, part of your typing still relies on looking.',
  ], 'Covering the hands removes the last bit of peeking. Whatever gets worse shows which keys you have not fully learned by touch. Train those, then repeat the blind run.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]),

  /* ---------------------------------------------------------------- speed */
  C('speed', 'warmup', 1, 'Warm up right', [
    'Before tests, type two easy 15 second runs at a relaxed pace.',
    'Then one 60 second test.',
    'Next day, do the 60 second test without warming up and compare.',
  ], [
    'Cold fingers are slower and make more mistakes.',
  ], 'A short warm-up gets blood into the fingers and your rhythm settled. Most people type their best 60 second tests after 2 to 5 minutes of easy typing, not as the first thing.\nMake it a ritual: two easy runs, then the real ones.', ['time', { seconds: 15, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'common', 2, 'The 100 most common words', [
    'Do three 30 second tests with the top 200 words.',
    'Notice words that do not yet flow: `which`, `through`, `people`...',
    'Type each of them ten times in a row in a text editor.',
  ], [
    'The top 100 words make up about half of normal text.',
  ], 'A small set of words makes up most of what you type. If those are automatic (typed as one motion, not letter by letter), your speed on real text jumps. Find the ones that still stutter and drill them as whole words.', ['time', { seconds: 30, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'relax', 3, 'Type relaxed', [
    'Type a 60 second test and notice tension in shoulders, wrists and fingers.',
    'Next test: press the keys as lightly as possible.',
    'Compare wpm and how your hands feel.',
  ], [
    'Bottoming out every key with force costs time.',
    'Tense muscles move slower.',
  ], 'Speed comes from small, light movements. Tension makes fingers stiff and slow and tires them fast. Pressing just hard enough to register the key, with loose shoulders, is usually faster after a few days.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'bigrams', 3, 'Fast letter pairs', [
    'Run training on your slowest letter pairs from stats.',
    'Type the pairs as one roll of the fingers, not two separate presses.',
    'Do a 60 second test and see if those pairs feel smoother.',
  ], [
    'Common pairs like `th`, `he`, `in`, `er` should feel like one motion.',
  ], 'Fast typists do not type letters, they type rolls: pairs and triples that flow as one movement. Pairs on alternating hands are naturally fast; same-finger pairs (like `ed`, `un`) are slow and need practice.\nDrilling your slowest pairs is the most targeted speed training there is.', ['ngram', { kind: 'weak', count: 50 }]),
  C('speed', 'shorttest', 3, '15 second sprints', [
    'Do five 15 second tests at maximum speed, ignoring a few errors.',
    'Note your best wpm.',
    'Then a 60 second test at 10 wpm below that.',
  ], [
    'Sprints show your ceiling; longer tests your sustainable speed.',
  ], 'Short sprints let you feel a speed you can not hold yet, and that feeling pulls your normal speed up. The gap between sprint and 60 second speed shows how much is still stamina and consistency.', ['time', { seconds: 15, wordset: '200', punct: false, numbers: false, pace: 'off' }]),
  C('speed', 'real', 4, 'Real text', [
    'Type a test with punctuation and capitals.',
    'Compare the wpm with a plain word test.',
    'Train punctuation until the gap is under 10 wpm.',
  ], [
    'Real text has commas, periods and capitals every few words.',
  ], 'Word lists without punctuation flatter your speed. Real writing (and code) is full of shift, commas and periods, and that is where speed drops. Closing that gap makes your everyday typing faster, not just your test score.', ['time', { seconds: 60, wordset: '200', punct: true, numbers: false, pace: 'off' }]),
  C('speed', 'plateau', 5, 'Break a plateau', [
    'Look at your speed graph over the last weeks: is it flat?',
    'For one session, type only at 10% above your average with the pacer, accepting more errors.',
    'Next session, go back to normal and compare.',
  ], [
    'A plateau usually means you practise at the same comfortable speed every time.',
  ], 'Plateaus happen when practice becomes routine. Pushing slightly above your comfortable speed (overspeed training) forces your fingers to find more efficient movements. Alternate overspeed sessions with accuracy sessions so the errors do not become habits.', ['time', { seconds: 60, wordset: '200', punct: false, numbers: false, pace: '+10%' }]),
  C('speed', 'codespeed', 5, 'Speed in code', [
    'Do three code tests.',
    'Find which constructs slow you most: brackets, operators, indentation, long names.',
    'Write a small program in your editor while timing yourself.',
  ], [
    'Code speed depends on symbols and on knowing the syntax by heart.',
  ], 'Code typing is slower than prose for everyone, mostly because of symbols and thinking. The parts you can train are symbol reaches and common patterns (`for (int i = 0; i < n; i++)`) typed as one motion. Knowing the language well is part of typing it fast.', ['code', { lang: 'c', snippets: 2 }]),
  C('speed', 'longtest', 6, 'Five minute test', [
    'Do one 300 second test (or the longest you have).',
    'Look at the speed graph: where did you slow down and why?',
    'Do it again next week and compare the second half.',
  ], [
    'Long tests show stamina and focus, not just finger speed.',
  ], 'Five minutes at a steady pace is a real-world measure. The second half shows whether you stay relaxed. Most people drop after 2 to 3 minutes from tension; consistent long tests train you to type loose.', ['time', { seconds: 120, wordset: '200', punct: false, numbers: false, pace: 'off' }]),

  /* ---------------------------------------------------------------- bash (shell scripting) */
  C('bash', 'first', 1, 'Your first script', [
    'Write `hello.sh` that prints "hello" and the current date.',
    'Run it with `sh hello.sh`, then make it executable and run it as `./hello.sh`.',
    'Add a comment line and the right first line.',
  ], [
    'The first line `#!/bin/sh` (the shebang) tells which program runs the file.',
    '`chmod +x` makes it executable.',
  ], '```\n#!/bin/sh\n# say hello\necho "hello"\ndate\n```\n`sh hello.sh` works without the execute bit; `./hello.sh` needs `chmod +x hello.sh` and the shebang. The `./` is needed because the current folder is not in `PATH`.'),
  C('bash', 'args', 1, 'Arguments', [
    'Write a script that prints its first and second argument, the number of arguments, and all of them.',
    'Give a default if the first argument is missing.',
    'Print the script\'s own name.',
  ], [
    '`$1`, `$2`, `$#`, `"$@"`, `$0`.',
    '`${1:-default}` gives a default.',
  ], '```\n#!/bin/sh\necho "first: ${1:-nobody}"\necho "second: $2"\necho "count: $#"\nfor a in "$@"; do echo "arg: $a"; done\necho "I am $0"\n```\n`"$@"` keeps each argument as one word even with spaces; `$*` joins them.'),
  C('bash', 'if', 2, 'Tests and if', [
    'Write a script that says whether its argument is a file, a folder or does not exist.',
    'Compare two numbers given as arguments.',
    'Check whether a string is empty.',
  ], [
    '`[ -f x ]` file, `[ -d x ]` folder, `[ -e x ]` exists.',
    'Numbers: `-eq -lt -gt`; strings: `=` and `-z`.',
    'Spaces inside the brackets are required.',
  ], '```\nif [ -d "$1" ]; then echo folder\nelif [ -f "$1" ]; then echo file\nelse echo "no such thing"; fi\n[ "$2" -gt "$3" ] && echo "$2 is bigger"\n[ -z "$4" ] && echo "no fourth argument"\n```\n`[` is a command (look: `which [`), which is why it needs spaces around it. In bash, `[[ ]]` is safer with strings and supports `&&` inside.'),
  C('bash', 'loops', 2, 'Loops', [
    'Loop over all `.txt` files in a folder and print each name with its line count.',
    'Count from 1 to 10 with a `for` loop and with a `while` loop.',
    'Read a file line by line and number the lines.',
  ], [
    '`for f in *.txt; do ...; done`.',
    '`while [ $i -le 10 ]; do ...; i=$((i + 1)); done`.',
    '`while IFS= read -r line; do ...; done < file`.',
  ], '```\nfor f in *.txt; do echo "$f: $(wc -l < "$f")"; done\nfor i in $(seq 1 10); do echo $i; done\ni=1; while [ $i -le 10 ]; do echo $i; i=$((i + 1)); done\nn=0; while IFS= read -r line; do n=$((n + 1)); echo "$n $line"; done < file\n```\n`IFS=` keeps leading spaces, `-r` keeps backslashes: always use both when reading lines.'),
  C('bash', 'functions', 3, 'Functions and return values', [
    'Write a function `greet NAME` and call it twice.',
    'Write a function that returns success or failure (like `is_number`) and use it in an `if`.',
    'Write a function that "returns" a string by printing it, and capture it.',
    'Use a `local` variable and show it does not leak.',
  ], [
    '`return` only gives an exit status 0..255.',
    'Strings come back through stdout: `x=$(fn)`.',
    '`local` is supported in bash, zsh and dash.',
  ], '```\ngreet() { echo "hi, $1"; }\nis_number() { case $1 in \'\'|*[!0-9]*) return 1 ;; esac; }\nupper() { printf \'%s\' "$1" | tr a-z A-Z; }\nif is_number "$x"; then echo number; fi\nname=$(upper mia)\nf() { local tmp=1; }\n```\nThink of shell functions as tiny commands: arguments in `$1...`, output on stdout, success as exit status.'),
  C('bash', 'case', 3, 'case for commands', [
    'Write a script `svc` that accepts `start`, `stop`, `status` and prints what it would do.',
    'Anything else prints a usage message and exits 1.',
    'Accept `-h` and `--help` too.',
  ], [
    '`case "$1" in start) ...;; stop) ...;; *) ...;; esac`.',
    'Patterns can be combined with `|`.',
  ], '```\ncase "$1" in\n  start)          echo starting ;;\n  stop)           echo stopping ;;\n  status)         echo running ;;\n  -h|--help)      echo "usage: svc start|stop|status" ;;\n  *)              echo "usage: svc start|stop|status" >&2; exit 1 ;;\nesac\n```\n`case` matches glob patterns (`*.txt`, `[0-9]*`), cleaner than a chain of `if`s for dispatching subcommands.'),
  C('bash', 'arith', 3, 'Arithmetic', [
    'Add, multiply and divide two numbers in the shell.',
    'Compute a percentage with one decimal (the shell only does integers).',
    'Increment a counter in a loop.',
  ], [
    '`$(( ))` does integer arithmetic.',
    'For decimals, use `awk` or `bc`.',
  ], '`echo $((7 + 3)) $((7 * 3)) $((7 / 3)) $((7 % 3))` gives `10 21 2 1`. Decimals: `awk \'BEGIN {printf "%.1f\\n", 7 / 3 * 100}\'` or `echo "scale=1; 700/3" | bc`. Counter: `n=$((n + 1))`.\nShell arithmetic is integers only; reach for awk the moment you need fractions.'),
  C('bash', 'arrays', 4, 'Arrays in bash', [
    'Create an array of three names, print the second, all of them, and the count.',
    'Append an element and loop over the array.',
    'Collect the output of `ls` into an array safely (names with spaces).',
  ], [
    'Bash arrays: `a=(x y z)`, `${a[1]}`, `"${a[@]}"`, `${#a[@]}`.',
    'zsh arrays start at index 1 by default.',
    '`mapfile -t arr < <(cmd)` in bash 4+.',
  ], '```\n#!/usr/bin/env bash\nnames=(mia leo "anna lena")\necho "${names[1]}" "${#names[@]}"\nnames+=(noah)\nfor n in "${names[@]}"; do echo "$n"; done\nfiles=(*)   # globbing is the safe way to list files\n```\nArrays are bash/zsh, not plain `sh`: use `#!/usr/bin/env bash` in scripts that need them. macOS ships bash 3.2, which lacks `mapfile`.'),
  C('bash', 'trap', 4, 'Cleanup with trap', [
    'Write a script that creates a temp file with `mktemp` and deletes it on exit.',
    'Make it also clean up when you press ctrl-c.',
    'Prove it: run, interrupt, and check the temp file is gone.',
  ], [
    '`trap \'commands\' EXIT` runs at any exit.',
    'INT is the ctrl-c signal.',
  ], '```\n#!/bin/sh\ntmp=$(mktemp)\ntrap \'rm -f "$tmp"; echo cleaned\' EXIT\ntrap \'exit 130\' INT\necho "working in $tmp"\nsleep 30\n```\nThe INT trap exits, which then fires the EXIT trap, so cleanup lives in one place. 130 is the conventional exit code after ctrl-c (128 + signal 2).'),
  C('bash', 'getopts', 5, 'Options with getopts', [
    'Write a script with `-v` (verbose), `-o FILE` (output) and `-h` (help).',
    'After the options, the remaining arguments are input files.',
    'Unknown options print usage and exit 2.',
  ], [
    '`while getopts "vo:h" opt; do case $opt in ...`.',
    'A colon after a letter means it takes a value in `$OPTARG`.',
    '`shift $((OPTIND - 1))` drops parsed options.',
  ], '```\nverbose=0 out=/dev/stdout\nwhile getopts "vo:h" opt; do\n  case $opt in\n    v) verbose=1 ;;\n    o) out=$OPTARG ;;\n    h) echo "usage: $0 [-v] [-o file] files..."; exit 0 ;;\n    *) echo "usage: $0 [-v] [-o file] files..." >&2; exit 2 ;;\n  esac\ndone\nshift $((OPTIND - 1))\n```\n`getopts` handles grouped flags (`-vo out`) for free. It only knows short options.'),
  C('bash', 'strict', 5, 'Strict mode and debugging', [
    'Add `set -euo pipefail` to a script and trigger each part: an unset variable, a failing command, a failing pipe.',
    'Run a script with tracing to see every command as it runs.',
    'Run `shellcheck` on one of your scripts (install it if needed) and fix the warnings.',
  ], [
    '`-e` exit on error, `-u` error on unset variables, `-o pipefail` fail on any pipe part.',
    '`bash -x script` or `set -x` traces.',
  ], '`set -euo pipefail` turns silent mistakes into immediate stops. `bash -x script.sh` prints each command with `+` before running it; `set -x` / `set +x` around a section traces just that part.\nshellcheck finds quoting bugs, unused variables and portability problems before they bite. Run it on every script you keep.'),
  C('bash', 'parallel', 6, 'Run things in parallel', [
    'Run three slow commands in the background and wait for all.',
    'Collect their exit codes and report which failed.',
    'Limit parallelism to 2 at a time with `xargs -P`.',
  ], [
    '`cmd &` starts a background job; `$!` is its PID.',
    '`wait PID` returns that job\'s exit code.',
  ], '```\npids=""\nfor u in a b c; do (sleep 1; [ "$u" != b ]) & pids="$pids $!"; done\nfor p in $pids; do wait "$p" || echo "job $p failed"; done\nprintf \'%s\\n\' 1 2 3 4 | xargs -P 2 -I{} sh -c \'sleep 1; echo done {}\'\n```\n`wait` with a PID gives you each job\'s exit status, so failures do not vanish in the background.'),
];
window.TA_LAB = (window.TA_LAB || []).concat(more);
window.TA_LAB_TOPICS = [
  ['nvim', 'nvim', 'vim'], ['linux', 'linux', 'shell'], ['bash', 'bash scripts', 'shell'], ['c', 'C', 'c'], ['git', 'git', null], ['accuracy', 'accuracy', 'accuracy'], ['speed', 'speed', 'speed'],
];
})();
