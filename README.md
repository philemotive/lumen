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

## Undertone

The game opens in Opal Shallows. **Start dive** begins a simulated Linux session. Type `ls`, press Enter and follow the recording into the lagoon. **Guide** lets you try example commands. **Reset** restarts the current puzzle. Every tool runs in a small simulation with a limited vocabulary. Commands never reach your terminal, network, files or compiler.

Choose any of the six subjects along the bottom. Find the bells with Linux, edit the melody with Neovim, split the chord into tmux panes, trace an echo with networking, merge the bass line with Git and program the drum loop in C. The music holds at 92 BPM. Take as long as you like on each move.

- **Atlas** connects seven reefs. Restore four voices at one site to open a route. Buy the dive bell to reach the three sites below 300 m.
- **Upgrades** cost pearls. Each newly restored voice and its optional card echo give one pearl each. Sonar suggests commands. Use **Hide tips** in Upgrades when you are ready for unaided recall. The loop pedal unlocks beat editing. Lantern school rewards every third subsequent echo with bronze. Harmonics add new sounds, halos and playable swimmers.
- **Studio** lets you mute individual tracks, edit a pattern with the loop pedal, and export the mix as a stereo WAV.
- **Drift** is a repeatable typing swim. Follow six commands out and recall them on the way back. A miss reveals the rest of the command. Reveal lets you practice without grading. Finish for a pearl and recall at least four without help for bronze.
- **Packs** uses the same inventory as Levels. All six voices on a reef earn silver. All six echoes earn gold. Restoring all 42 voices earns an icon pack. These campaign rewards pay once. Open packs whenever you like. The screen shows when only copies are available.
- Each new Drift or first visit to an echo can introduce one eligible card. Waiting cards have priority. Preview cards keep all six subjects playable while new cards are paused. Guided answers and previews stay out of memory grading. A due card can be reviewed by recalling it in Drift or an echo, or by writing the matching command unaided during a dive.

**Trainer** returns to the usual routines, Relay and Descent. To start on the trainer every time, bookmark [the trainer](http://localhost:7878/?trainer). The ocean, your swimmers and any unfinished Drift are saved alongside the other games.

## What is where

| page | what it is for |
| --- | --- |
| home | The coach: what your results say, why it matters and what to do, with a button for the matching drill. Your road to 120 wpm, today's session (10, 20 or 30 minutes, once a day), ranks, three daily quests, the skill in training, your lab card, tonight's city contracts and your streak. |
| nvim, linux, tmux, git, C, typing | One page per subject: a coach that says where you are, a difficulty switch (easy, medium, hard) and a session built for today with one click; then lessons and the path, quick practice, boss tasks and the lab. git goes from the first commit through branches, remotes, rebase and the reflog to the objects inside .git. |
| lean back | Learning without typing, for the couch or the bed: mouse, touchpad or four keys. Guess first, think before the choices show, say how sure you are, build commands from pieces, spot the mistake, run it in your head. Ends with how well you knew what you knew and the cards to take to sleep; the misses open the next round as a morning check. |
| levels | Relay, Descent and classic levels share a collection, daily quests, packs and spaced reviews across six subjects. |
| practice | time, words, programming, n-grams, read ahead, training, and the nvim, linux, git and C card decks. |
| skills | Seven skills from 1 to 50 (speed, accuracy, symbols, code, C, shell, vim). You train one at a time; only results that meet the rules of its level count, and the rules get stricter every level. A full xp bar opens a trial that decides the level. Plus the ranked ladders: prose toward 120 wpm, code toward 100. |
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

The round button at the top right opens the appearance menu: the default display aurora (dark) and mist (light), colour plates (Sanzo Wada, found in the story), displays and carets (unlock with levels).

## Relay

Choose **Levels → Start run**. Each of three waves gives you six turns, one each for Linux, Neovim, tmux, networking, Git and C. Type a command and press Enter, or choose with 1–4. Press Enter to advance and Esc to save and leave. Relay and Descent have separate run saves.

A written hit deals 3 damage and a pick deals 2. A miss costs 1 HP and a foe still standing at the end of a wave costs 2. Spend a combo of three to repair 1 HP or keep it for score. Choose a mod between waves. Guided first looks are ungraded. Misses return in the next wave. There is no answer timer. The optional Auto setting advances correct reviews after 1.5 seconds. New cards and misses always wait.

### When packs and cards arrive

- Survive all three Relay waves for silver. Land all 18 hits for gold instead.
- Typing tests with 50+ correct characters at 95% up to but excluding 100% earn a step. Three steps give bronze. Perfect tests instead pay immediately with better pack odds at 40, 60, 80 and 100 wpm. Perfect command lessons of eight or more answers per subject give bronze.
- Descent pays at run end. Reaching floors 5, 10 and 20 gives cumulative silver, gold and icon packs. Heat 5 adds silver at floor 5 and heat 10 adds gold at floor 8. The end-of-run coin flip offers a 50% chance of an additional bronze pack when a new card is available.
- Classic wins, quick wins and claimed quests fill a separate three-step bronze meter. Three-star wins count twice. Hard, boss and legendary first clears pay silver, gold and icon respectively. All three quests give an extra silver. The login calendar awards bronze on days 2 and 6, silver on day 4 and gold on day 7. Trophies, sets, spins and purchases also give packs.
- A standard pack guarantees one new pull if a section is open and there is room. Each further pull rolls 30% (bronze), 40% (silver), 50% (gold) or 80% (icon) while room lasts. Otherwise you get copies and shards. Check the shelf before opening.
- Cards wait for training. Relay introduces one per wave, plus starters for missing subjects. Descent introduces one on entry and every two floors. The daily budget is six starts, with six learning slots including pending cards and at most 24 unsettled cards. At 25 due, review first. Speed and hints never change the cadence. Three unaided recalls graduate a card to spaced review.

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
