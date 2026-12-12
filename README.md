# typeahead

A local trainer for fast typing, fast code, nvim, the Linux shell and C. One Python file, no installs,
nothing loaded from the internet, your data stays on your machine.

## Start

```
python3 server.py
```

Opens http://localhost:7878. Stop with Ctrl+C. Options: `--port 9000`, `--no-browser`.
Needs Python 3.8 or newer.

**Updating:** replace every file, but keep the `data` folder. It holds all your results
(`data/typing-data.json`). Copy that file to back up.

Turn off the Vimium C extension for localhost before you use the nvim and linux parts.

## Lumen

The app opens on Lumen, the levels: an endless dive. The nav has five places: **Levels** (Lumen, the start), **Learn** (a second row with nvim, linux, tmux, network, git, C, typing, all paths and lean back), **Coach** (your day's plan), **Today** (the dashboard) and **More** (story, lab, skills, city, base, arcade, report, stats, info). Add `?today` to the address to open the dashboard first.

- **Light is life.** Your lamp is your health. Every bite dims it and the water gets darker. Each floor is deeper than the last, forever. The zones change their colour and music every three floors.
- **Recall.** A creature shows a task. Type your answer from memory. Each key charges the orb between you and the creature, and Enter fires it as a comet. On a miss, you see the answer and what was off. Press Enter to try again from memory. A wrong key shows just that letter.
- **Study notes** show a practical use and a common pitfall, related command or example while a card is new. They disappear after three graded attempts. Copying an answer during study or correction does not count.
- **Reset input** clears the current entry and puts the keyboard back in the game. You keep the same question, progress, timer and any lantern hint. In a discovery room, only the current lap starts over.
- **Bet on yourself.** Shift+Enter means "sure": +2 damage, but a miss bites twice and resets the card. Being sure and wrong is the mistake you remember best.
- **The lantern** (Tab, 1 light) shows what the parts of the command mean, never a letter. The card then counts as helped.
- **C questions** give you the code. Read the snippet and type just the answer, such as a value, a type, or a library function. For example, a loop that reads input asks which macro signals end of input. The original lines are still available in C practice and your collection. Both Lumen and the Descent use the same questions and keep your existing card progress.
- **Chords are real keys.** Ctrl+b, Ctrl+r, Esc: press them (or type `C-b`, `Esc`). Esc on an empty line pauses, Shift+Esc always pauses.
- **Read the creature.** The dots over it count the turns until it strikes. On the first three floors a clean recall delays it, deeper only a surge (recalled and typed fast). Guardians enrage at half health.
- **The map** is a floor of rooms in the style of Isaac (hjkl or arrows, Enter). Creatures, the guardian (crown), wrecks, the hermit crab, air pockets, new species, echoes and a hidden grotto that a sonar ping finds (P, then the number of the wall).
- **Echoes.** A command you miss returns a few turns later, then as a ghost room on a deeper floor. Recall it clean for +2 light. Echoes you never laid to rest haunt your next dive.
- **Bestiary.** Every command is a species that grows with your memory of it: new, young, grown, elder, ancient, mythic. A command you have never answered is first shown and typed once, then asked from memory.
- **Why the name.** Every new card, every miss and every card in My cards shows why the command is called what it is called, piece by piece: mkdir is *ma*ke *dir*ectory, -p is *p*arents, grep is *g*lobal *re*gular expression *p*rint, ciw is *c*hange *i*nner *w*ord. The letters of the name are highlighted. The list is in `static/names.js`.
- **My cards** shows your collection as trading cards: the creature of the subject, the task, memory in days, its weakness (the command it is mixed up with) and a number in the set. **Stars (1 to 5) are the card's own**: how hard and how rare the command is, the same for everyone (`git status` one star, `ssh -R` five; `cardStars` in `static/js/26-packs.js`). One star is common, two uncommon (silver), three rare (gold), four epic (foil over the art), five legendary (full art). **The finish grows with the copies** you pull: gloss (1), foil name (2), reverse holo (4), aura (7), prism (12). Click a card to see it up close; ← → walk through the set.
- **A pack after every floor.** Three cards from your own collection, before you choose the adaptation. One star comes far more often than two, two more than three, and a star only joins the packs once every card of the star below is in your collection. Cards you have no copy of yet come four times as often.
- **Learning first.** Every answer goes into the same spaced repetition schedule as the rest of typeahead and is saved at once. Due and learning cards always come first, the current card survives a reload, new species respect the daily limit.
- **The ladder.** A command is learned from the ground up: the base first (`dig example.org`), then one variant at a time (`dig +short`, `dig MX`, `dig @1.1.1.1` ...). A variant opens only when the base and the variant before it hold for five days or more. A combination (`ps aux | grep nginx`) waits for the base of every command in it. In linux and network a new command of a topic waits until the command before it sits (dig, then host, then nslookup). In git and tmux the words come freely (`git log`, `tmux new`) and their flags climb (`git log --oneline`, then `-n 5`, then `--stat`; `tmux new -s`, then `-d`, then `-A`); tmux keys and config lines run free. In nvim the : commands climb (`:s`, then `:%s`, then with flags), in C the compiler lines. git and tmux have extra cards for the most used flags (status -s, log -n, diff --name-only, clone --depth 1, reset HEAD~1, clean -n, branch -a / -vv, stash -u / push -m, fetch --prune, tag -a, log --stat; tmux attach, new -A, new -c, switch, rename-session, kill-session -a, split-window -v). Lessons on the subject pages follow the same ladder. Once, network cards you owned but were not ready for went back into the packs with their progress; they return in order. The rules are in `static/js/26-packs.js` (`GM_LADDER`).
- **Pace per subject.** New cards take turns: the next one comes from the subject that got the fewest new cards in the last 14 days, so every subject grows at the same pace. Network grows at half pace (one new network card for every two of each other subject). Change it in `GM_SUBJ_PACE` in `static/js/26-packs.js` (for example `net: 1` once network feels easy).
- **New species.** 6 a day, plus 1 for every 25 right answers that day while 90% or more are right (up to 15), so a long, clean session earns more. They come in a discovery room on the map, and when a floor has none left, one swims up after a won fight (at most one every 12 answers). They wait while 25 or more cards are due or 6 are still in their learning steps. The end of a dive shows the species that grew, your bets and the commands the dark took.
- **Bloom** (the down arrow): ten clean answers charge it; then the next three answers strike twice as hard and each clean one dazzles. A miss ends it.
- **Guardians** announce a signature move two turns ahead: Tidal crush (two clean answers stagger it), Ink veil (lantern sealed, clean answers pay a pearl), Mimic (your own miss comes back; recall it clean to parry). On every third floor the guardian can be a real workflow in phases (ship a feature, resolve a merge, a tmux session, read the logs ...): each step recalled clean breaks a segment.
- **Shoals** (from floor 4): two or three creatures back to back. Kindred shoals ask look-alike commands of one family, haunted ones lead with your misses. Broken clean: an adaptation.
- **Skills 1–99** per subject. XP is the growth of your memory (FSRS stability) on unaided recalls of due cards, so cramming earns nothing. Levels show on the subject tiles; a level up rings at the end of a room.
- **Rest.** After 6 hours away your rest fills (up to 8). Each clean recall of a due card spends one for a pearl.
- **The week.** One gentle current changes the dive (mixed shoal, undertow, phosphor tide, low tide). The tidepool fills three slots: dive on 3 days, attempt 30 due cards, save 8 fading or missed ones. On Monday it opens: one gift per slot.
- **Divers** (←/→ in the lobby): Pilot, Archivist (overdue cards hit harder), Echo-walker (misses become strength), Free-diver (no lantern, bigger bets). They wake through learning, not through grinding.
- **Luminous species:** a rare glow on a clean recall of a due card you know well.
- **Build and gear.** Adaptations bend the rules; pick one after every guardian. Pearls left at the end of a dive buy gear for every dive.

Undertone, Relay, the Descent and the classic levels are still in the code, but the navigation leads only to Lumen.

## What is where

Every page is a place of its own, like Lumen: its own water and colour (Neovim in the Glow Gardens, Linux at the Ember Vents, the story in the Moon Pool ...) and a main screen with its title on top. The nav is the same everywhere, in Lumen too.

| page | what it is for |
| --- | --- |
| home | The coach: what your results say, why it matters and what to do, with a button for the matching drill. Your road to 120 wpm, today's session (10, 20 or 30 minutes, once a day), ranks, three daily quests, the skill in training, your lab card, tonight's city contracts and your streak. |
| nvim, linux, tmux, git, C, typing | One page per subject: a coach that says where you are, a difficulty switch (easy, medium, hard) and a session built for today with one click; then lessons and the path, quick practice, boss tasks and the lab. git goes from the first commit through branches, remotes, rebase and the reflog to the objects inside .git. |
| lean back | Learning without typing, for the couch or the bed: mouse, touchpad or four keys. Guess first, think before the choices show, say how sure you are, build commands from pieces, spot the mistake, run it in your head. Ends with how well you knew what you knew and the cards to take to sleep; the misses open the next round as a morning check. |
| levels | Lumen, the endless dive: recall commands as light, an Isaac-style map per floor, spaced reviews across six subjects. |
| practice | time, words, programming, n-grams, read ahead, training, and the nvim, linux, git and C card decks. |
| skills | Seven skills from 1 to 50 (speed, accuracy, symbols, code, C, shell, vim). You train one at a time; only results that meet the rules of its level count, and the rules get stricter every level. A full xp bar is the level up, right away. Plus the ranked ladders: prose toward 120 wpm, code toward 100. |
| learn | The typing path in four stages, the nvim, linux and C paths with every command and its state, details per command (example, parts, commands it is easily mixed up with), and a form to add your own commands. |
| story | The night shift: a story in 28 episodes, one a night, that you type instead of read. An episode only opens once you have practised today (the signal). Each one is the transmission plus two tasks: a recall of the cards you miss most and three new commands. Clean transmissions find lore logs, choices earn the crew's trust, each act ends in a getaway at your own speed. A daily cache, backup generators for the streak, and colour plates from Sanzo Wada's A Dictionary of Color Combinations as themes. |
| lab | The assignment of the day: school style practical work for the C or the linux route (61 in all), picked from what you learned, with hints, a model solution and "how did it go" to set the level. Plus 169 shorter cards (nvim, linux, bash, C, git, accuracy, speed): done, or ask for a hint; then read how it is done right and take the next card. |
| coach | The coaching report: key numbers, your three priorities in depth (what the data shows, what is going on, why it matters, the training plan, how you know it works), your trends against the goal, where your mistakes come from, how far you have come, and the principles behind the training. |
| world | City, base and arcade, with their own row under the top bar. |
| city | Night shift: twelve districts and about a hundred jobs on an isometric map whose buildings rise with your stars. Districts open with stars and skill levels; three contracts a day pay extra; jobs with three stars leave the board. |
| base | Buildings made of blocks, built from the materials your skill in training and the city drop. They make skills train faster. |
| arcade | Ascent (climb away from the lava: a word is one row, a learned command on a spring is two), sudden death (one run a day), cursor chase (vim motions), missions (a small shell). |
| stats | Speed and accuracy per day, keyboard heat map, slow pairs, missed keys, slow words, commands to review, level and achievements. |
| info | Every rule in detail: how cards are scheduled, how xp is counted, what unlocks when. |

Today also shows the difficulty of the daily session, a medal for each of the last seven days and the xp goal of the day. In lessons clean answers build a combo, big tasks and checkpoints are boss fights, and every session ends with a chest.

The round button at the top right opens the appearance menu: the default look lumen (the water and glass of the Lumen dive on every page), aurora (dark), mist (light), colour plates (Sanzo Wada, found in the story), displays and carets (unlock with levels).

## Keys

- `Tab`: new test, next session step, new round or game
- `Esc`: restart a typing test
- `Enter` on a result: continue
- `Ctrl+Backspace` (Option+Backspace on a Mac): delete the word
- `+` / `-` after a card: "I know this well" / "show it again tomorrow"

The nvim decks cannot ask for `Ctrl-W` window commands, because the browser closes the tab on Ctrl+W.

## Own texts

Text files in the `custom` folder become the language "custom" in programming mode.

## Code

Undertone uses `59-instruments.js` for puzzle state, `60-ocean.js` for Canvas animation, `61-music.js` for live audio and offline rendering, `63-drift.js` for the swim and `62-undertone.js` for screens and progress. Run the puzzle and reward tests with `node --test tests/undertone.test.cjs`. Node is optional for playing.

The app is plain scripts in `static/js`, loaded in order, sharing one scope: `01-core` (helpers, state), `02-typing` (the test engine),
`03-results`, `04-decks` (cards and spaced repetition), `05-games`, `06-learn`, `07-progress` (xp, ranks, quests), `08-coach` (findings,
session plan), `09-home`, `10-save` (the save: gold, city, base, skills, lab), `11-ascent`, `13-report`, `14-story` (the city), `19-lesson` (lessons: theory, your turn, practice, the real world, big tasks), `20-subjects` (one page per subject: coach, one-click session, learn, practise), `21-play` (difficulty, combo, boss fights, chest, week and goal), `22-lean` (lean back: learning without typing), `23-levels` (root, the level climb: map, cards, packs, duels, boosters, slot machine), `24-puzzles` (shell dungeon, branch puzzle, pipeline, pointer lab), `25-groove` (the band: music that grows with your streak), `26-packs` (packs and walkouts, finishes, power, collection, skills, rank), `27-cardinfo` (the card page: how to try a card in a real terminal), `28-daily` (daily reward, quests, quick duel), `29-variety` (biomes, rules, goals, the VS screen, packs from typing),
`15-skills` (skills, trials, base), `16-lab`, `18-saga` (the night shift), `17-main` (views, keys, boot). The data files (`data.js`, `vim.js`, `linux.js`, `tmux.js`, `git.js`, `c.js`, `path.js`,
`lab.js`, `lab2.js`, `projects.js`, `saga.js`, `concepts.js`, `world.js`, `diffs.js`, `missions.js`) stay separate.
