# Lumen questions guide

Today every card has one fixed question, its `task`. Players learn "this sentence → this answer"
instead of the idea. Each card now gets **exactly 4 new questions** with the same answer, each from
a different angle (see 2.). After a miss the game shows "The card: <task>", and the lantern hint
shows the task too, so a question may be harder or more indirect than the task, but it must be fair.

Card data (keys, answer, alt, task, use, code) is in the deck JSON. The player always types the
card's exact `answer` (or an `alt`). For C the answer is a value, type, function or macro about a
snippet, not the `keys`; the C "task" the player knows is the card's `quizPrompt` + `code`.

## Data format (fixed, do not change)

```js
// static/asks/<deck>.js
(() => {
const t = q => ({ k: 't', q });              // theory: no situation, no code
const p = (s, q) => ({ k: 'p', s, q });      // practice: s = short real situation, q = the ask
const c = (code, q) => ({ k: 'c', code, q }); // practice: code/screen/output in a box + the ask
(window.TA_ASKS ||= {}).<deck> = {
  '<card keys exactly as in the JSON "keys">': [t('…'), t('…'), p('…', '…'), c('…', '…')],
};
})();
```

- The object key is the card's `keys`, byte for byte (also for C, where `keys` and `answer`
  differ, e.g. key `return 0;` has the answer `EXIT_FAILURE`).
- The game shows `s` as a small paragraph above `q`, and `code` in a monospace box under `q`.
  It is **plain text**: no Markdown, backticks show up literally.
- `t` counts as theory. Every `p` and every `c` counts as practice, so a `c` must be a real task.
- Check your deck: `node tools/check_asks.cjs <deck>`. It must print no problems for your cards.
  It drops any question that leaks the answer (5.), so a "dropped" line means: rewrite.

## 1. Clarity rules

Write for a beginner who reads English at B1 level and has never worked in an office.

1. **Length.** Aim for `q` ≤ 120 characters, `s` 1–2 sentences ≤ 160, `code` ≤ 6 lines.
   Hard limits (checker): `q` 170, `s` 260, `code` 400. No sentence longer than 20 words.
2. **One ask.** Exactly one question or instruction per `q`. At most one `?`. No "or explain why".
3. **Say what to type.** Name the kind of answer: "Type the command", "Which keys…",
   "What number…", "Which type…", "Which macro…". Never just "How?".
4. **Plain words.** *folder*, *delete*, *show*, *start*, *stop*. No idioms or slang
   ("nuke", "spin up", "blow away", "sanity check").
5. **Jargon.** A technical word is fine if it is in the card's `task`/`use`, in an earlier card of the
   deck, or explained in 5 words or fewer ("SIGKILL, the signal that cannot be ignored").
   But **at least 2 of the 4 questions must not use the card's key term** (detach, stage, zoom,
   unstage, fall-through…): describe the effect instead, so the term is not the only cue.
6. **No culture or office background.** No holidays, sports, brands as jokes, standup, sprint,
   ticket, on-call, boss. Use "you", "a friend", "a teacher", "your own project", "a server you rent".
7. **Simple grammar.** Present tense, active voice, "you". No double negatives, no "Which is NOT…".
   Numbers as digits.
8. **Name the context.**
   - nvim: start with the mode: "Normal mode." / "Insert mode." / "Visual mode." (the card's `ctx`).
   - tmux: say if you are *inside tmux* (prefix keys) or *in the shell* (`tmux …` commands).
   - linux/net: say "on a Mac" or "on Linux" when the answer works on only one of them.
   - C: say the standard or sizes if the answer depends on them ("in C99 or later", "32-bit int").
9. **No unclear "it" / "this".** Every "it" points to a word in the same or previous sentence.
10. **Names.** Write every name the answer contains: file, folder, branch, session, host, port,
    number. Names with a dot or slash stay plain (app.log, src/utils, 1.1.1.1). Names that look like
    normal words go in double quotes: the session "work", the branch "feature", the folder "demo".

## 2. The four angles

Each card gets one question per angle. Kinds: angles A and B are usually `t`, C and D are `p`/`c`.
Result: 1–2 `t` and 2–3 `p`/`c` (checker: ≥ 1 `t`, ≥ 2 `p`/`c`).

| Angle | Kind | It asks | Example (linux `kill -9 4242`) |
|---|---|---|---|
| A. Model | `t` | what the answer does or why, in other words (source: `use`) | "Which command ends process 4242 at once, with no chance to save its work?" |
| B. Contrast | `t` or `p` | the nearest sibling does X; what does Y? | "Plain kill only asks process 4242 to stop. Which command forces it to stop?" |
| C. Symptom | `p`/`c` | what you see → what you type | s: "Process 4242 hangs. A normal kill did nothing." q: "Stop it for sure. Type the command." |
| D. Goal | `p`/`c` | what you need now, in another place than C | s: "A test server, process 4242, holds port 3000 and ignores every request to quit." q: "End it now. Type the command." |

### Theory (`t`): understanding, not the sentence again

- Ask about the **effect** (what changes on screen, in the file, in the repo) or the **reason**
  (when is this the right tool). Not the name, not history, not trivia.
- **Contrast** is the strongest theory question. Pick the sibling card a player confuses this
  one with (`dd`/`D`, `kill`/`kill -9`, `git stash`/`git stash -u`, `dig`/`dig +short`), state what
  the sibling does, then ask for the difference. Naming the sibling's command is fine.
- The question must be answerable from understanding the card (task + use), in one step.
  No trick, no second card needed.
- Do not reword the `task` by swapping one word. If it matches the task by shape, rewrite.

### Practice (`p`, `c`): a real moment

- Pattern: **where you are → what happened → what you need now**. `s` = place + what happened;
  `q` = the ask. Every fact the answer needs is in `s`, `q` or `code`.
- **Symptom (C)** starts from what you see: an output, a message, a wrong result. The player must
  diagnose. Do not name the goal in the card's words. **Goal (D)** says what you want, in the
  player's words. C and D use different places and reasons.
- Everyday places: a home project, a course, a small website, a Raspberry Pi, weak wifi, a log file
  that grew too big, a typo. No outside knowledge ("after the Jenkins job failed").
- Give a **reason** that points to the flag or key: "A normal kill did nothing" points to `-9`.
- `c`: show a small screen, output or snippet (≤ 6 lines), then ask. nvim: mark the cursor with `|`
  and say so. Real tool output often prints the fix (git hints, "did you mean"): cut those lines.

## 3. Exactly one answer

The question must lead to **this answer**, not a sibling card or another valid command.

- **Pin the flags.** The `ls -la` question asks for *hidden files* **and** *details* (owner, size,
  date). An `ls` question asks only for names.
- **Pin the scope and amount.** `dd` = the whole line; `D` = cursor to end of line; `3dd` = 3 lines.
  Say "3 pings", "the last 50 lines", "only the IP addresses".
- **Name every name** (rule 10). `mkdir demo` → the question says "demo"; `lsof -i :3000` → port 3000.
- **`alt` is fixed.** Writers cannot change it. Forms in `alt` are accepted. If another correct form
  is not in `alt`, tighten the question ("with one key", "use restore", "the short form"). nvim
  already accepts equal key sequences (`d$` for `D`, `dl` for `x`) – but never write them (5.).
- **C:** one value only. State the assumptions (sizes, "if the write succeeds", the standard) and the
  form ("a number", "a type", "the macro name").
- **Test:** would someone who knows the deck name a second right answer? Then rewrite.

## 4. Never leak the answer

The game **drops** a question if `q`, `s` or `code` contains the answer or any accepted form as a
whole token: the text before and after it is a non-letter/digit/underscore or the edge.
Case: nvim and tmux key cards (`<C-b>…`) match exact case; all other cards ignore case.

- Short answers ban that word everywhere: `ls`, `top`, `clear`, `exit`, `history`, `id`, `jobs`,
  `hostname`, `tmux` as a whole answer; nvim `a`, `i`, `I`, `x`, `w`; C `a`, `A`, `0`, `int`.
  So write "one character", never "a character" on the nvim `a` card; "you" instead of "I".
- Multi-word answers leak only as a whole (`git add` is fine on `git add .`, but not `git add -A`,
  which is in `alt`). Still avoid half leaks: "use the -c flag of ping" gives `ping -c 3 …` away.
- Names inside the answer are required (`demo`, `4242`, notes.txt). The command and flags are not.
- C: the `code` shows `___` where the answer goes, and the answer must not appear anywhere else.
- Run the checker. A "dropped" line is a leak (or a broken shape): rewrite, do not argue.

## 5. Subject cheat sheet

**linux** – Theory: what the command changes (files, processes, permissions) and contrast with the
flag-less sibling (`rm`/`rm -r`, `tail`/`tail -f`, `chmod 644`/`600`). Practice: a home folder, a log that
grows, a full disk, a stuck process. Pitfalls: single-word answers (`ls`, `top`, `clear`, `exit`,
`history`, `id`, `jobs`, `fg`) are banned as words (case-insensitive: "History" leaks too).

**nvim** – Theory: what the motion/operator covers (word vs WORD, inner vs around, cursor to end vs
whole line), contrast with the sibling key. Practice: a `c` with 1–3 text lines, cursor `|`, and the
wanted result ("so the line reads …"). Always the mode first. Pitfalls: single letters and symbols
(`a`, `i`, `x`, `0`, `.`, `;`, `%`) leak as standalone tokens, even in `code` (no variable `x` on the
`x` card); never write an ex command (`:w`) or an equal sequence (`d$`) on its card.

**tmux** – Theory: session vs window vs pane, what keeps running after you leave, prefix keys vs
`tmux` shell commands. Practice: a server over ssh, a long build, a lost connection, a crowded
screen. Say "inside tmux" or "in the shell". Pitfalls: never spell the key ("Ctrl-b then d"); the
session names "work", "logs", "api" and window numbers must be in the question.

**net** – Theory: which layer a tool tests (link, IP, DNS, port, HTTP) and why: an address needs no
DNS, a name does. Practice: weak wifi, a site that will not load, a port in use, a local server.
Pitfalls: say "on a Mac" for `ipconfig`, `networksetup`, `dscacheutil`; `hostname` is a banned
word on its card; hosts, ports and counts (example.org, 8080, 3) must be in the question.

**git** – Theory: where changes live (working tree, staging area, commit, remote) and what a
command moves between them; safe vs destructive siblings (`--soft`/`--hard`, `-d`/`-D`, `revert`/`reset`).
Practice: your own project, a wrong commit, a forgotten file, a friend's repo. Pitfalls: do not paste
real git hints (they print the fix); name branch, file, commit and tag ("feature", notes.txt, a1b2c3d, v1.0).

**c** – Theory (`t`, no code): the rule behind the card in words (promotion, return value,
fall-through, who owns memory). Practice: a **new** snippet (`c`) or a bug story (`p`) with the same
answer – never the card's own `code` again. Pitfalls: case-insensitive, and numbers, types, names
and operators leak (`0`, `1`, `int`, `a`, `<`): on an `int` card write the snippet without "int".

## 6. Examples

### Good

1. linux `mkdir demo` — `p('You want to try a small test project in an empty folder.', 'Create the folder "demo" here. Type the command.')`
   — goal angle, names "demo".
2. linux `ls -la` — `p('A tutorial says your project has a hidden file .env, but you cannot see it.', 'List all files here, hidden ones too, with owner, size and date.')`
   — symptom; "hidden" + "details" pins `-la`.
3. linux `kill -9 4242` — `t('Plain kill only asks process 4242 to stop. Which command forces it to stop at once?')`
   — contrast with the sibling.
4. nvim `dd` — `c('one\ntw|o\nthree', 'Normal mode. The cursor | is on the middle line. Which keys delete the whole line?')`
   — mode, cursor, scope rule out `D`.
5. nvim `D` — `p('Normal mode. Your cursor is just before an old comment at the end of a line.', 'With one key, delete from the cursor to the end of the line.')`
6. tmux `<C-b>d` — `p('Inside tmux on a server, a long backup is running. You want to log out.', 'Which keys leave the session and keep the backup running?')`
   — no "detach", reason given.
7. net `dig +short example.org` — `t('A full DNS lookup prints a long report. Which command prints only the IP addresses of example.org?')`
8. git `git stash -u` — `t('Plain stash leaves new, never-added files behind. Which command stashes your changes and takes those files along?')`
9. C `printf("hello\n");` (answer `6`) — `c('int n = printf("%d\\n", 12345);', 'The write succeeds. What number is stored in n?')`
   — new snippet, same rule (printf returns the characters written).
10. C `break;` (answer `5`) — `c('int n = 0;\nswitch (2) { case 2: n += 2; case 3: n += 3; }', 'There is no break. What is n after the switch?')`

### Bad

1. git `git status -s` — `t('What does git status -s show?')` — leaks the answer.
2. linux `ls -la` — `p('You are in a new folder.', 'Which command shows the files?')` — `ls` is also right.
3. linux `mkdir demo` — `p('You start a new project.', 'Make a folder for it.')` — the name "demo" is missing.
4. nvim `a` — `t('Normal mode. Which key starts typing after the cursor, to add a word?')` — "a" leaks; dropped.
5. C `printf("hello\n");` — `c('int n = printf("hello\\n");', 'What is n?')` — the card's own code again: shape match.
6. tmux `<C-b>d` — `p('Standup in 5 min and you are on-call; free the tty without nuking the job.', 'Detach?')`
   — office jargon, slang, and only the key term as cue.

## Discussion

### Reviewer A

- **A1. Theory vs practice mix.** The target is 1 theory + 2 practice + 1 free. Should the free slot
  lean to practice for linux/net/git (real tasks) and to `c` snippets for C and nvim? Or keep it free?
- **A2. How long may a scenario be?** I set 160 characters for `s` and 120 for `q`. Is that too strict
  for C, where the `code` already carries a lot? Should `code` have its own limit (I said 6 lines)?
- **A3. Jargon that is the topic itself.** Words like SIGTERM, DNS, register, buffer, prefix are the
  thing being learned. Is "in the card's task/use or an earlier card" a good enough test, or do we
  need a short glossary the writers can rely on?
- **A4. How to show names.** Plain text vs backticks vs quotes for `demo`, `app.log`, `work`.
  Does the game render any formatting? If not, should names be quoted to avoid confusion
  with normal words (e.g. a session called `work`, a folder called `demo`)?
- **A5. Uniqueness vs. alt.** When a question is unique but a correct form is missing from `alt`
  (e.g. `d$` for `D`), should writers add "with one key", or should we extend `alt` instead?

### Reviewer B

- **A1. Disagree in part.** A free slot gets filled with a third paraphrase. Give it a job: the
  **contrast** angle (vs the sibling card), as `t` or `p`. Contrast is what breaks shape matching.
  Also: the checker counts every `c` as practice, so "a bare `c` is theory" must go.
- **A2. Agree, with hard limits.** Keep 120/160/6 lines as targets; the checker enforces 170/260/400.
  A long `code` is fine if `q` stays short.
- **A3. Agree, plus one rule.** No glossary (the miss screen teaches the term). But if every question
  says "detach", the player learns "detach → `<C-b>d`" again. So ≥ 2 of 4 must describe the effect.
- **A4. Decided by the code:** plain text. Quote only names that read like words ("work", "demo").
- **A5. Decided:** `alt` is fixed, tighten. Note: nvim already accepts equal sequences (`d$` for `D`),
  and the leak check drops a question that writes them.
- **B1. Theory = a model, not a definition.** Ask what changes and when it is the right tool; the
  best one names the sibling and asks for the difference.
- **B2. Practice = symptom first.** One practice question starts from what you see (output, wrong
  result) so the player diagnoses; the other states a goal in another place.
- **B3. C variants need new code.** Same answer, new snippet: this tests the rule, not the picture.
  Example 9 and 10 of draft 1 reused the card's own code; replaced.

### Agreed

1. 4 questions per card, one per angle: A model (`t`), B contrast (`t`/`p`), C symptom (`p`/`c`),
   D goal (`p`/`c`).
2. Every `c` is practice; theory is `t` only. Hard limits are the checker's; draft-1 sizes are targets.
3. Jargon test stays; ≥ 2 of 4 questions work without the card's key term. No glossary.
4. Plain text; names that look like words in double quotes; no backticks.
5. `alt` is fixed: tighten the question; never write the answer, an `alt`, or an equal nvim sequence.
6. C variants use new code; the card's own `code` and `quizPrompt` are never reused.
7. Leak case: nvim and tmux key cards exact case; all other cards ignore case. Run the checker per deck.
