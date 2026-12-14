# Lumen asks review

## tmux + net

### Reviewer A — clarity

I read all 432 questions (tmux 228, net 204) and changed 44 in place: 19 in tmux and 25 in net.
Every card still has 4 questions with the same angles and kinds. `node tools/check_asks.cjs tmux net`
prints no problems.

Patterns I found:

1. **Jargon or slang with no explanation** (net, 14 questions): VPN, TTL, PID, "bounces",
   "deploy script", "firewall rule", "health check", "dev server", "verbose", "who talks to whom",
   "lands where the browser lands", "DNS aside".
   - Before: `p('Since you turned on a VPN, half the internet is gone. You want to see where the default line points.', …)`
   - After: `p('Since you turned on a VPN (a private tunnel to another network), many sites do not load.', 'Type the netstat command that shows the routing table and the default route, as numbers.')`
2. **Context missing** (inside tmux or in the shell, Mac or not), 6 questions.
   - Before: `'Type the command that creates "logs" detached.'` (no place, and it uses the key term)
   - After: `'In the shell, type the command that creates "logs" but does not enter it.'`
3. **More than one right answer** (5 questions). `tmux split-window` with no flag already splits
   top and bottom, so the `-v` questions now ask for "the direction flag". The `host` questions
   said "a few readable lines", which `nslookup` also fits. They now say "short sentences like
   'has address'".
4. **Half leak or a wrong fact** (3 questions). "sends it with -X POST" gave away the flag, so it is
   now "as a POST request". `mode-keys vi` promised "v and y", but the default vi copy mode does
   not have those keys. Both questions now use h j k l, / and j k.
   - Before: `p('You want one line for your ssh login that always lands you in the session "work", …')`
   - After: `p('After every ssh login you want to be in the session "work". On the first day it does not exist yet.', 'In the shell, type one command that works on every day.')`

Open points for Reviewer B (answer uniqueness):

- **B-a.** On `setw -g mode-keys vi`, the form `set -g mode-keys vi` also works in tmux 2.x and
  later, and `alt` is empty. "window option" is the only cue that is not a leak. Should we ask for
  `alt` to be fixed anyway?
- **B-b.** On `hostname`, `uname -n` also prints the machine name. "One-word command" rules it out
  but tells the player how long the answer is. Is that hint acceptable?
- **B-c.** On `tmux new -s work`, the goal question ("creates it and takes you into it") also fits
  `tmux new -A -s work`. I left it as it is, because "fresh session" is in the other practice
  question. Should it be tightened?
- **B-d.** `nc -zv` against `nc -z`: I pin `v` with "prints the result". Is that enough, or should
  `nc -z` (which prints nothing) be named as the contrast?
- **B-e.** Most `t` pairs in tmux follow the same pattern ("Inside tmux, which keys…"). That is clear,
  but it may let players match by shape. Please check the balance between the contrast angle and
  the model angle.

### Reviewer B — learning value

- **B-a.** No pin needed. I tested the game: it already accepts `set -g mode-keys vi` here, and also
  `tmux source`, `splitw` and `neww` (gmCanon in static/js/31-confuse.js knows the tmux aliases and
  set/setw). Still missing: `bind-key r …` and `tmux setw synchronize-panes` without "on". A spelling
  hint like "window option" would teach syntax trivia, so do not add one.
- **B-b.** Acceptable. The player already knows the shape of the answer from the card. The model
  question now gives the reason (several ssh windows) as well as the hint.
- **B-c.** Tightened. `-A` also creates and enters, so the goal question now asks for "the shortest
  command". The new model question asks for the named session, not the reattach.
- **B-d.** Named the contrast: "nc -z tests a port but prints nothing". The model question had no pin
  for `v` at all ("checks if port 80 is open"). It now asks the command to "say what happened".
- **B-e.** Agree. 38 `t` questions were close copies of the task with
  "which command" in front. I rewrote the 26 worst as model questions: first the reason, then
  ask ("Leaving tmux does not stop a session: it waits for you. …"). For the key cards, 4 practice
  questions now show a status bar in a `c` box (`[work] 0:edit 1:server* 2:logs`) instead of the
  next "Inside tmux, …" sentence.

Changed: 45 questions (tmux 26, net 19). The checker prints no problems (57/57, 51/51).

1. **Theory = task reworded** (26): rewritten as reason → ask.
   - Before: `t('Which dig command finds the name that belongs to the address 1.1.1.1?')` (the task word for word)
   - After: `t('Logs often show only addresses. Which dig command asks DNS for the name behind the address 1.1.1.1?')`
2. **More than one right answer** (12, incl. new -s work and nc -zv above). `<C-b>p` "one time too many" also fit `<C-b>l`. `<C-b>{`
   with 2 panes also fits `<C-b>}`; it now uses 3 panes and names the cursor. `<C-b>&` now says
   the window has 2 panes, because with 1 pane `<C-b>x` also closes it. `<C-b>o` now says
   "without arrow keys". The POST card: `curl -d …` already sends POST, so its 4 questions now ask
   to "name the method POST". `display -p '#S'`: "#S" added, because `#{session_name}` also works.
   - Before: `p('Inside tmux, you pressed the key for the next window one time too many.', 'Which keys step back one window?')`
   - After: `c('[work] 0:edit 1:server 2:logs* 3:git-', '… * marks the current window, - the one you used last. Which keys step to "server", one window back, without its number?')`
3. **Wrong fact** (4). `capture-pane -p -S -100` does not print "the last 100 lines". It prints the
   visible pane plus 100 lines of scrollback. All 4 questions now say so.
4. **Same shape** (3): status-bar `c` screens for `<C-b>n`, `<C-b>1`, `<C-b>,` (plus `<C-b>p` in 2.);
   the model rewrites in 1. also vary the openers.

I kept all of A's clarity fixes (VPN gloss, place words, direction flag, "as a POST request").

## git

### Reviewer A — clarity

I read all 448 questions and changed 36 in place. Every card still has 4 questions with the same
angles and kinds. `node tools/check_asks.cjs git` prints no problems. I ran it on a copy of the
repo, because static/asks/c.js was half written at that moment and stopped the checker from loading.

Patterns I found:

1. **Git jargon with no explanation** (24 questions): upstream, index, working tree, plumbing,
   pickaxe, hunk, blob, dangling, autosquash, "replay", reword/squash/drop, "mixed reset", annotated.
   I now explain the word in a few words or say it without the word.
   - Before: `t('Which command pushes "main" to origin and makes origin/main its upstream for later pushes?')`
   - After: `t('Which command pushes "main" to origin and makes origin/main the branch it follows (its upstream) for later pushes?')`
   - Before: `'These are your last 3 commits. Before you push, squash them into one.'` → After: `'… join them into one commit.'`
2. **Real git output with unexplained words or a hint** (1): the `git pull` snippet said
   "can be fast-forwarded". I cut that part and added "On branch main".
3. **More than one right answer** (4): `git reset --hard` with no HEAD does the same as
   `git reset --hard HEAD`, so 2 questions now say "named HEAD". `git push origin main` also
   answers the plain `git push` questions, so 2 questions now ask for "the shortest" form.
4. **The key term on 3 of 4 questions** (1): "annotated" was in t1, p1 and p2. p2 now says
   "a tag that also stores your name and the date".
5. **Half leak and English** (6): "Use pretty=format." gave away the flag. "a friend repository"
   is now "the repository of a friend".

Open points for Reviewer B:

- **G-a.** `git reset --hard HEAD` (t1, t2) and `git push` (t2, p2) still have questions that
  `git reset --hard` or `git push origin main` also answer. Should `alt` be extended (if allowed for
  equal forms), or should every question say "naming HEAD" / "shortest"?
- **G-b.** `git clean -fd`: `git clean -f -d` is also right but is not in `alt`.
- **G-c.** The plumbing cards (cat-file, ls-tree, ls-files -s, update-ref, symbolic-ref) need
  blob, tree and ref. I explain each one in brackets, but the questions are still hard for
  beginners. Should those cards be in a later unit only?
- **G-d.** Many practice questions end with "Type the command." after an instruction that is already
  clear. That is not wrong, but it adds length. Should we keep it as a fixed pattern?

### Reviewer B — learning value

- **G-a.** Both. `git reset --hard` is exactly equal, so it belongs in `alt`. Until then, all 4
  questions say "naming HEAD" (I added it to t1 and t2). `git push origin main` is not always equal
  (it needs you to be on main), so "the shortest" stays and needs no alt.
- **G-b.** Ask for `alt` (tested: the game rejects `git clean -f -d`). It is an equal spelling that the
  card task does not rule out either. Do not pin flag spelling in the questions.
- **G-c.** No content change. They are already in the last unit, "under the hood", and the brackets
  make them fair. If players still miss them, gate the unit, not the questions.
- **G-d.** Keep it optional, not fixed. Leave it out when `q` already starts with "Type …"; add it
  when `q` is a plain goal ("Rename it to main."), so the form of the answer is clear.

Changed: 16 questions. The checker prints no problems (112/112).

1. **Theory = task reworded** (12). There were 32 close copies; I rewrote the weakest, mostly in
   "rewrite history" and "remotes".
   - Before: `t('Which command lists the commits that are on "feature" but not on "main"?')`
   - After: `t('2 dots between branch names mean: reachable from the right one, not from the left one. Which log command lists the commits of "feature" that "main" lacks?')`
2. **More than one right answer** (4).
   - `git reset --hard HEAD@{1}`: the `c` showed the hash 9d8c7b6, so `git reset --hard 9d8c7b6`
     was right too. It now says "by reflog position, not by hash".
   - `git pull`: the "behind by 3" screen also fits `git merge` and `git pull --rebase`. It now says
     "download and merge … no options".
   - `git stash` needed no pin: the game already accepts `git stash push` (tested).
3. **Wrong facts:** none found. `git push origin v1.0` needed no pin, because `--tags` is in `alt`.

"alt should include X": the full list (tested in the game) is at the end of the c section.

## linux

### Reviewer A — clarity

I read all 536 questions and changed 20 in place. Every card still has 4 questions with the same
angles and kinds. `node tools/check_asks.cjs linux` prints no problems, in the real repo too:
static/asks/c.js loads again. This deck was the cleanest so far. Most questions already name the
file, folder, host and number, and say "On Linux" where they need to.

Patterns I found:

1. **Admin and network jargon** (12 questions): execute bit, echo requests, job control, systemd,
   dev server, firewall, tunnel, strict mode, shebang, "git host", "cron table", "root shell".
   - Before: `p('You start a new bash script and want strict mode right after the shebang.', 'Type the set line.')`
   - After: `p('You start a new bash script. Right after the first line, #!/bin/bash, it should stop at any error, unset variable or failed pipe.', 'Type the set line.')`
   - Before: `'Tunnel it to your local port 8080 as "you".'` → After: `'Make your local port 8080 lead to it, logging in as "you".'`
2. **"verbose" as the only cue for -v** (3): rsync, rsync --delete and nc now say "with a list of
   files" or "prints the result".
3. **Idioms** (2): "takes ages" became "takes very long", and "reproduce a bug" became "make a bug happen again".
4. **Missing context** (1): the journalctl contrast question had no "On Linux".
5. **Unclear word** (2): "the host sent you" (host = person or machine?) became "came to you by email".

Open points for Reviewer B:

- **L-a.** These questions can have a second right answer that is not in `alt`: `which python3`
  (`command -v python3`, `type python3`), `wc -l app.log` (`grep -c '' app.log`),
  `sudo systemctl restart nginx` (`sudo service nginx restart`). The wording is tight but does not
  rule them out. Is that OK, or should we add "with which" / "with wc" as we do for awk and sed?
- **L-b.** Some questions name the tool or flag to stay unique ("Use -exec with {} +",
  "with the variable f", "with &&"). That is close to a half leak. Is it OK for multi-part
  answers where no other cue works?
- **L-c.** The shell key cards (`<C-a>`, `<C-e>`, `<C-u>`) say "In the shell", but inside tmux
  with the prefix C-a (tmux card `set -g prefix C-a`) Ctrl-a acts differently. Should we ignore that?

### Reviewer B — learning value

- **L-a.** It depends on how natural the other answer is. `grep -c '' app.log` is a trick nobody
  types, so ignore it. `command -v python3` is a real habit, and the card task has the same gap,
  so ask for `alt`. `sudo service nginx restart` is common and the card teaches systemctl, so 3
  questions now say "with systemctl" (a tool name in a multi-word answer is not a leak) and `alt`
  should take it too.
- **L-b.** OK, with a limit. Name one part of the answer only when a real second answer exists
  (xargs vs -exec, `;` vs `&&`), and in at most 2 of 4 questions. The others pin by effect. I
  replaced 2: "Use -exec with {} +" is now "find alone, no pipe, with one gzip call for all files",
  and "with &&" is now "enter it only if the folder was made".
- **L-c.** Ignore it. The prefix change is an option the player sets on purpose. "In the shell" is
  the right context, and tmux is a different deck.

Changed: 21 questions. The checker prints no problems (134/134).

1. **Theory = task reworded** (13): rewritten as "reason first, then ask". Most of these were in
   grep, ssh and processes.
   - Before: `t('Which command starts ./server in the background and keeps it running after you log out?')`
   - After: `t('Logging out sends a hang-up signal that ends your programs. Which command starts ./server in the background so it ignores that signal?')`
2. **More than one right answer** (8). (`kill -15 4242` and `kill -TERM 4242` are already accepted, so
   `kill 4242` needed no pin.)
   - `nc -zv server 443`: 3 questions had no cue for `-v`, so `nc -z` fit. They now say "prints the result".
   - Plus the systemctl (3), find (1) and mkdir (1) fixes from L-a and L-b.
3. **Wrong facts:** none found. The error messages for cp, rm, chmod and ssh match real output.

"alt should include X": the full list (tested in the game) is at the end of the c section.

## nvim

### Reviewer A — clarity

I read all 780 questions and changed 12 in place. Every card still has 4 questions with the same
angles and kinds. `node tools/check_asks.cjs nvim` prints no problems. All 780 questions name the
mode first, and the `o@visual` / `I@visual block` entries correctly say "Visual mode" /
"Visual block mode". I followed the cursor `|` by hand in about 25 snippets (w, e, b, ge, tx, dt),
cf,, xp, diw, daw, %, Ctrl-a, Ctrl-x …), and every result is right. This is the clearest deck so far.

Patterns I found:

1. **Vim jargon with no explanation** (10 questions): non-blank, text object, gutter, sign column,
   black hole register, yank register, buffer list, quickfix list, text width, abstract method.
   - Before: `'Which keys delete the junk line into the black hole register?'`
   - After: `'Which keys delete the junk line without touching any register, so your yank stays?'`
   - Before: `'… shows a 5 in the gutter, below the cursor.'` → After: `'… in the number column on the left, below the cursor.'`
2. **More than one right answer** (1): the `<C-o>` model question ("back to the place you were
   before your last jump") also fits ``` `` ```. It now says "step back through your earlier
   jumps, one jump per press".
3. **A register name as a half leak** (1): "from the yank register" on `"0p` now describes the
   register and does not name it.

Open points for Reviewer B:

- **N-a.** The LSP cards (K, grn, gra, grr, gri, grt, gO, `<C-s>`, ]d) all say "with a language
  server" and do not explain it. Beginners will not know it. Should one short gloss ("the tool
  that understands your code") go in each card's first question?
- **N-b.** `:InspectTree`, `:Inspect` and `q:` need treesitter, highlight groups and the
  command-line window. Those are expert cards. Is it OK that they stay hard?
- **N-c.** Count forms: `dj` and `2dd`, `3dd` and `d2j`, `42G` and `42gg`. The guide says nvim
  accepts equal sequences. Please confirm that the game really accepts these, because the
  questions do not rule them out.

### Reviewer B — learning value

- **N-a.** Yes. The first question of K, grn, gra, grr, gri, grt, gO and `<C-s>` now says "language
  server (a helper program that understands your code)". The other 3 questions can then use the
  plain term, because the gloss comes earlier on the same card.
- **N-b.** Yes. They are in the last units, and their practice questions name a real reason (wrong
  color, which node is this, edit an old command). Hard is fine when it is fair.
- **N-c.** Not accepted. Only GM_SAME in static/js/31-confuse.js counts as equal (D = d$, x = dl,
  cw = ce, cc = S, 42G = :42 …), and I tested `d2j`, `2dd` and `42gg`: all 3 are rejected. So I pinned:
  `3dd` "with a count and dd" (t0, c, p), `dj` "2 keys, with a motion" (t0), and `42G` "with a
  count and the last-line key" (t0, c, p). The guide's sentence "equal sequences are accepted"
  covers only GM_SAME.

Changed: 18 questions. The checker prints no problems (195/195).

1. **More than one right answer** (10).
   - Count forms: 7 questions, as in N-c.
   - Example twins (GM_EX_TWIN: w/W, b/B, e/E, ge/gE, 0/^, $/g_). In 3 snippets both keys gave
     the same result:
     - Before: `c('cats |run', '… Which word motion puts the cursor on the "s" of "cats"?')` (gE does the same)
     - After: `c('say cats.|run', '… The cursor | is on the "r". Which word motion puts the cursor on the dot?')`
     - The `w` and `b` practice questions had text with no dots, so W and B fit too. Their text now has dots.
2. **Gloss** (8): N-a.
3. **Theory = task reworded:** 45 first questions are close to the task, but I left them. For
   one-key cards the task is the bare effect ("move one word forward"), and the second question
   (contrast with the sibling) already carries the understanding. A reason in front would only add
   length.
4. **Wrong facts:** none found. I checked the visual cards (`o@visual`, `I@visual block`), the
   paste and undo cards and the search keys.

## c

### Reviewer A — clarity

I read all 396 questions and changed 3 in place. `node tools/check_asks.cjs nvim c` prints no
problems. I recomputed every number answer by hand: printf/snprintf return values, `%` with
negative numbers, loop counts, fgets limits, designated array sizes, unsigned wrap, mixed
signed/unsigned compares, `?:` types, macro precedence, bit masks, `&` against `==`, struct copies,
pointer differences and argc. I compiled the tricky ones with /usr/bin/cc -std=c11. All are right.
Almost every ask also says what to type ("a number", "one word", "the type name", "use the
acronym", "with the percent sign", "2 words"), so a reader without C experience knows the form.

Patterns I found:

1. **A misleading first sentence** (1): the `break;` contrast question began "With break after
   each case, only one case runs" and then described a switch with no break.
   - After: `t('Without break, every case after the matching one runs too. n = 0, then switch (2) { case 2: n += 4; case 3: n += 1; } What is n?')`
2. **A claim the reader cannot check, which may be false** (1): "GCC prints 2 1 and Clang prints 1 2"
   is now "One compiler may print 2 1, another 1 2", and the question now says "One word".
3. **An ask that fits a longer answer** (1): "Which expression moves the pointer it one node
   forward?" invites `it = it->next`. It now says "Which expression do you assign to it …".

Open points for Reviewer B:

- **C-a.** Leak rules force strange wording on some cards. On `int *p, q;` the type is "the type
  of 42" or `typeof(5)`. On `realloc` the variable is "named with the letter before b", and on `cb`
  it is "the first letters of call and back". These are correct but hard for B1 readers. Would a
  `c` snippet with `___` work better there?
- **C-b.** Answers with a space, like `int *` and `int *const`: does the game accept `int*` and
  `int* const`? If not, the question should show the expected spacing.
- **C-c.** Several cards test a naming convention (`cb`) or a word (`unspecified`, `undefined`,
  `preprocessing`, `linking`), not computation. Is 1 of 4 practice questions per card enough
  there, or should more be snippets?
- **C-d.** The `int main(void)` practice question says "C17" and the theory question says
  "C99 or later". Both are right. Is it confusing that the two questions name different standards?

### Reviewer B — learning value

- **C-a.** Keep them. A snippet with `___` does not help: the answer (`int`, `a`, `cb`) may not
  appear anywhere in `code`, so the snippet would need the same detour. `realloc` already has
  one. The detours are fair for these late cards. The real problem is the `cb` card (see C-c).
- **C-b.** Yes. Spaces around `*` are ignored, so `int*` and `int* const` are right. No change needed.
- **C-c.** For concept words (`undefined`, `unspecified`, `preprocessing`, `linking`), 1 snippet is
  enough. The snippet makes the player classify a real case, and that is the skill. `cb` is
  different: it tests a naming habit, not C. The card itself should change (for example, ask for
  the type `void (*)(int)`). Questions cannot fix it. Passed on to the user.
- **C-d.** Keep it. Both are true, and seeing 2 standards teaches "since C99", not one version.

Changed: 4 questions. The checker prints no problems (99/99).

1. **More than one right answer** (4). The game accepts more words for C answers than the card JSON
   shows: `unsigned`, `3`, `overflow`, `preprocessor`, `linker` and `double-free` are all right
   already. So the "2 words" and "one decimal" cues are only helpful, not needed. One gap was
   left: on `*p == 0`, `0 == *p` is also a correct == test, and the game rejects it. All 4
   questions now say "with *p first".
2. **Theory = task reworded:** none. All 99 cards use new snippets and other values (0 reuse the
   card's code). A's hand-checked numbers hold; I rechecked 12 cards (printf, snprintf, sizes,
   bit masks, pointer differences).
3. **Same shape:** every card is t, t, c, p. The content varies a lot, so I left it.

"alt should include X" (all decks, each tested in the game; everything else is already accepted):
- tmux: `bind-key r source-file ~/.tmux.conf`; `tmux setw synchronize-panes` (no "on" toggles it);
  `tmux set -w synchronize-panes on`.
- git: `git reset --hard` (for `git reset --hard HEAD`); `git clean -f -d`.
- linux: `command -v python3`; `sudo service nginx restart`; `set -eu -o pipefail`.
- net: `curl http://localhost:8080` (for `curl localhost:8080`).
- nvim: none. Count forms (`d2j`, `2dd`, `42gg`) are pinned in the questions instead. They are not
  the same keys, and the deck teaches the card's form on purpose.
- c: `0 == *p` (for `*p == 0`), or keep the "with *p first" pin.
- Card to rework: c `void (*cb)(int);` (answer `cb` tests a naming habit).
- Already accepted, contrary to earlier notes in this log: `set -g mode-keys vi`, `tmux source`,
  `splitw`, `neww`, `git stash push`, `kill -15 4242` / `kill -TERM 4242`.
