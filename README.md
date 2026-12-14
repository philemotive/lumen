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
- **Recall.** Type the answer from memory and press Enter to strike. A room takes at least six answers, or eight against a guardian, including every active subject. After a miss, compare your answer with the correction. Press Enter and try again from memory. A wrong key shows just that letter. To reveal an answer, press Enter twice on an empty line. This counts as a miss and costs one light from floor 3 if you have more than one left.
- **Many ways to ask.** Once you have answered a card, it comes back in other words: a theory question (what it does, or how it differs from a similar command), a real situation (an error message, a screen, a task at work) or a piece of code to read. Every card has at least four of these besides its own task, and the same wording never comes twice in a row, so you recall the skill, not the sentence. After a miss, the card's own task is shown, and the lantern offers it as the first clue. The questions are in `static/asks/<subject>.js`. The rules for writing them are in [docs/lumen-questions-guide.md](docs/lumen-questions-guide.md). The review log is in [docs/lumen-asks-review.md](docs/lumen-asks-review.md). Check them with `node tools/check_asks.cjs`.
- **Question formats.** A card you have answered before can also come as **What made this** (a real output, or the nvim buffer before → after; type the command) and, against guardians and shoals, a **Speed round** (three known cards under a timer bar; each clean answer in time chains +1, +2, +3 damage). No part of the answer is ever on screen: every question is answered from memory (the old Fix it and Fill the gap formats, which showed the answer with a typo or a blank, are switched off). The same format never comes twice in a row. Grading always uses the card's own answer. Everything is generated from the card data in `static/js/64-lumen-formats.js`.
- **Hardcore** (H in the lobby, opens after you reach floor 4). A wrong answer on a card you already know ends the dive. The correction shows, and that card leads your next dive as an echo. New and learning cards stay safe to try, but their bite is doubled. An honest "I don't know" (Enter twice) costs two light, and the lantern still works, so it pays to stop guessing. A one-letter slip on a longer answer bites double but does not end the dive. Creatures bite one harder and only Bloom holds them off. Known cards always come in new words. Pearls count double, and hardcore keeps its own record floor.
- **Study notes** show a practical use and a common pitfall, related command or example while a card is new. They disappear after three graded attempts. Copying an answer during study or correction does not count.
- **Reset input** clears the current entry and puts the keyboard back in the game. You keep the same question, progress, timer and any lantern hint. In a discovery room, only the current lap starts over.
- **Bet on yourself.** Shift+Enter normally adds two damage. A miss doubles the bite and resets the card's level. Only wins on graded recalls count towards the Free-diver.
- **Brace or Hunt.** Once per eligible room you can choose a subject and a tactic before seeing the prompt. Press ← to Brace and give up your bet to block the bite from a wrong answer. Press → to Hunt a weak or due skill. An unaided answer restores up to two light, or earns a pearl at full light. A miss counts in either case.
- **Missions.** Press M in the lobby or on the map, then Enter for the first suggestion. Filter by subject to find a task. Your cards unlock 41 simulated jobs, from finding the right terminal to committing a single approved file. Press ↓ for help. After a mistake, read the correction and try the step again. Esc saves your place. No command runs on your machine.
- **Personal practice.** A recall check draws up to four skills from your history, starting with missed commands. When at least two skills are available, the second round asks for them again after other prompts. A familiar command can appear in a different situation. Practice costs no light and leaves your grades and review times alone.
- **Guardian shortcut.** Solve a multi-step mission unaided or get every second-round answer right. Once a day this opens a direct route to the guardian. Press G to select the crown and Enter to start the full fight, or explore first. A clean one-step mission can also earn the daily sonar ping.
- **Tidebreak.** Every third clean recall sends a golden manta across the reef and earns a pearl. When the meter says Ready, use Enter to strike or Shift+Enter to bet for two pearls. Angler fang shortens the interval to two clean recalls. Study and guided answers preserve the meter. A miss resets it.
- **Flawless clears.** Finish a room without a miss or a lantern hint. The creature will swim with you for the next fight and send light into your Tidebreak. Companions are cosmetic. The sonar chart shows your last opponent and the total pearls earned in the room.
- **The lantern** offers an extra clue with Tab, usually for one light. Echo shell pays for the first hint in each room. You keep your last light. A hint disables betting for that question and leaves independent recall for a later turn.
- **C questions** give you the code. Read the snippet and type just the answer, such as a value, a type, or a library function. For example, a loop that reads input asks which macro signals end of input. The original lines are still available in C practice and your collection. Both Lumen and the Descent use the same questions and keep your existing card progress.
- **Chords are real keys.** Press Ctrl+b, Ctrl+r or Esc, or type the spelling shown during study. Shift+Esc pauses a question. Esc on an empty line also pauses unless the question asks for Esc.
- **Read the creature.** A badge over each creature shows its next move, which lands after your answer: Bite N (a surge dodges 1, not in hardcore), Guard (halves your strike; a surge pierces it), Wind-up (next bite ×2; a surge or a won bet breaks it), Mend (a surge stops it) or Hex (lantern sealed or no bet next question; a won bet breaks it). Each species has a signature: Shell jelly Pipe sting (two stings; a clean answer blocks one, a surge both), Modal ray Insert lock (no lantern and no bet next question; a surge escapes), Pane squid Split pane (a shield that soaks strikes; a won bet shatters it), Packet shoal Timeout (answer in time or it bites), Branch whale Revert (undoes your strike unless you won a bet), Pointer eel Pointer drain (steals light; a surge nulls it). A clean Bloom strike dazzles any move. Deeper creatures attack more often and harder. Guardians keep their countdown and signature moves, shown on the same badge, and enrage at half health. Logic in `static/js/64-lumen-intents.js`.
- **Look around the reef.** Drag the water to orbit the fight. Tap either creature for a close-up and tap open water to reset. The camera button cycles through three views. These movements are disabled when your system requests reduced motion.
- **Battle controls.** Use the shortcuts or click Strike, Bet, Lantern or Bloom below your answer. Select Study notes to collapse or reopen the guide.
- **The map** has creatures, a guardian marked by a crown, wrecks, the hermit crab, air pockets, new species, echoes, event rooms and a hidden grotto. Move with hjkl or the arrows and press Enter to visit a room. Press P to use sonar, then pick a wall with 1–9 or Tab and Enter. Deep eye shows the grotto. You still need to ping it from an adjacent visited room.
- **Event rooms** (each with its own colour and icon on the map; the legend lists the ones on the floor):
  - **Castaway** (any floor): a stranded diver describes a problem. Pick which of three of your commands fixes it (1–3). Right: pearls and +2 light. Wrong: −2 light and the command returns in your next fight. No grade either way.
  - **Trial** (from floor 2): five typed recalls, each before its sand runs out. Four in time win a relic, fewer cost light (double in hardcore). Every answer is graded like a fight; the timer decides only the reward.
  - **Altar** (from floor 3): accept a curse for an epic relic or pearls, or walk away. Gloom (lantern +1) and Sharp teeth (bites +1) last this floor and the next; Frail lamp (−3 max light) lasts the dive.
  - **Vault** (from floor 3): a locked chest of three relics (one epic) and pearls. Elites, shoals, a won trial and the last creature of the floor drop its key; keys show in the HUD and a vault glows gold when you hold one.
  - **Rapids** (from floor 4): a one-way current to the next floor. Costs light and skips the guardian, its pearls, the pack and the adaptation.
- **Echoes.** A command you miss returns a few turns later, then as a ghost room on a deeper floor. Recall it clean for +2 light. Echoes you never laid to rest haunt your next dive.
- **Bestiary.** Every command is a species that grows with your memory of it: new, young, grown, elder, ancient, mythic. A command you have never answered is first shown and typed once, then asked from memory.
- **Why the name.** Every new card, every miss and every card in My cards shows why the command is called what it is called, piece by piece: mkdir is *ma*ke *dir*ectory, -p is *p*arents, grep is *g*lobal *re*gular expression *p*rint, ciw is *c*hange *i*nner *w*ord. The letters of the name are highlighted. The list is in `static/names.js`.
- **My cards** shows your collection as trading cards: the creature of the subject, the task, memory in days, its weakness (the command it is mixed up with) and a number in the set. **Stars (1 to 5) are the card's own**: how hard and how rare the command is, the same for everyone (`git status` one star, `ssh -R` five; `cardStars` in `static/js/26-packs.js`). One star is common, two uncommon (silver), three rare (gold), four epic (foil over the art), five legendary (full art). **The finish grows with the copies** you pull: gloss (1), foil name (2), reverse holo (4), aura (7), prism (12). Click a card to see it up close; ← → walk through the set.
- **A pack after every floor.** Pull up to three cards from your own collection before choosing an adaptation. Each rarity joins the packs once you own a copy of every card of the previous rarity. Cards with no copies get four times the weight.
- **Learning first.** Copy a new answer once. The first independent recall starts a three-step sequence. A miss takes one step back. Three spaced recalls without hints schedule a delayed review. The daily goal is 12 graded answers, including misses. Early correct repeats still deal damage. Study, corrections and early correct repeats earn no daily credit. When all your active cards are waiting for review and the daily limit is reached, Lumen shows the next review time.
- **The ladder.** A command is learned from the ground up: the base first (`dig example.org`), then one variant at a time (`dig +short`, `dig MX`, `dig @1.1.1.1` ...). A variant opens only when the base and the variant before it hold for five days or more. A combination (`ps aux | grep nginx`) waits for the base of every command in it. In linux and network a new command of a topic waits until the command before it sits (dig, then host, then nslookup). In git and tmux the words come freely (`git log`, `tmux new`) and their flags climb (`git log --oneline`, then `-n 5`, then `--stat`; `tmux new -s`, then `-d`, then `-A`); tmux keys and config lines run free. In nvim the : commands climb (`:s`, then `:%s`, then with flags), in C the compiler lines. git and tmux have extra cards for the most used flags (status -s, log -n, diff --name-only, clone --depth 1, reset HEAD~1, clean -n, branch -a / -vv, stash -u / push -m, fetch --prune, tag -a, log --stat; tmux attach, new -A, new -c, switch, rename-session, kill-session -a, split-window -v). Lessons on the subject pages follow the same ladder. Once, network cards you owned but were not ready for went back into the packs with their progress; they return in order. The rules are in `static/js/26-packs.js` (`GM_LADDER`).
- **Pace per subject.** New cards take turns: the next one comes from the subject that got the fewest new cards in the last 14 days, so every subject grows at the same pace. Network grows at half pace (one new network card for every two of each other subject). Change it in `GM_SUBJ_PACE` in `static/js/26-packs.js` (for example `net: 1` once network feels easy).
- **New species.** Start up to six per day. Each 25 correct graded answers without lantern help earns one more while unaided accuracy is at least 90%, up to 15 per day. New introductions wait at 25 due, six in training or 24 unsettled cards. In a discovery, copy once and try again with the answer hidden. Both laps are ungraded. Look for discoveries on the map or after a fight.
- **Bloom** charges after ten clean answers. Press the down arrow to double your next three clean strikes and delay the creature. A miss ends Bloom.
- **Guardians** telegraph a signature move. Two clean answers stagger Tidal crush. Ink veil seals the lantern and pays a pearl for each clean answer. Mimic brings back a miss for you to parry. Every third floor can feature a workflow such as resolving a merge, with one segment per step recalled cleanly.
- **Shoals** (from floor 4): two or three creatures back to back. Kindred shoals ask look-alike commands of one family, haunted ones lead with your misses. Broken clean: an adaptation.
- **Skills 1–99** per subject. Unaided recalls of due cards give skill XP, with a bonus for growth in memory stability. Check the map or pack for the room's pearls, new skill levels and shoal reward.
- **Rest.** After 6 hours away your rest fills (up to 8). Each clean recall of a due card spends one for a pearl.
- **The week.** Each week brings a current that changes the dive. Fill the three tidepool slots by diving on three days, attempting 30 scheduled reviews and recovering eight fading or missed cards. On Monday, pick one gift. Each slot adds a choice.
- **Divers** (←/→ in the lobby): Pilot, Archivist (overdue cards hit harder), Echo-walker (misses become strength), Free-diver (no lantern, bigger bets). They wake through learning, not through grinding.
- **Luminous species:** a rare glow on a clean recall of a due card you know well.
- **Bounties and dive score.** Every zone (three floors) offers three optional goals, shown on the map with live progress (pips during a fight, B for the board): clear a floor without the lantern, surges in one room, a guardian beaten after a won bet, echoes laid to rest, missed cards recalled again, flawless rooms, no miss in your weakest subject for a floor, due reviews or learning cards recalled unaided. Each one pays pearls, light or an adaptation. The live score in the HUD adds depth, clean recalls, surges, recovered misses, flawless rooms and bounties (hardcore ×1.5); the end screen shows the breakdown and your best per diver. Lifetime bounties unlock lamp colours for your diver and its trail (B in the lobby). Logic in `static/js/64-lumen-bounties.js`.
- **Kelp beds and your crew.** Green kelp beds on the map hide wild creatures: crossing a bed can start an encounter, Enter inside one searches it (3 encounters per bed). Weaken a wild creature, press ↑ to ready a net, then answer clean: the weaker it is and the faster you answer, the better the net holds. → swims away for 1 light. Caught creatures stay in your crew between dives (C). The partner swims beside you in every fight, adds +1 on its own subject and +1 against the type it beats (Shell → Pane → Modal → Branch → Packet → Pointer → Shell), levels up with clean answers and changes shape at Lv 5 and Lv 12. The tide log tracks all 18 shapes. Every dive starts with 3 nets; the hermit sells more. Logic in `static/js/64-lumen-wild.js`.
- **Walk the reef.** The floor map is a top-down world you walk tile by tile (hjkl, WASD, arrows or a click), Pokémon style: every room of the floor is a chamber of sand inside rock, neighbours are joined by passages, and your partner follows one tile behind. The thing in the middle of a chamber (creature, guardian gate, hermit, wreck, air pocket, event) opens with Enter or by walking into it; a creature spots you with a "!" and the fight starts. Tall kelp works like tall grass: each step in it can start a wild encounter (beds, and tufts in passages on deeper floors). Rooms you have not found are dark, rooms out of reach are blocked. Tab switches to the sonar chart (P pings from there). The tiles are rebuilt from the room graph and a saved seed. Logic and drawing in `static/js/64-lumen-world.js`, styles in `static/lumen-world.css`.
- **Gyms, trainers and the dex.** Six gyms, one per subject (G in the lobby): an exam of 8 recalls from cards you studied, no lantern, at most one miss, graded by the real scheduler; a pass gives a badge, and the badge case dims a badge when that subject has many due cards (`static/js/64-lumen-gyms.js`). The tide dex (X) shows all 18 shapes as seen, caught or mastered. The crew is a party of 6 plus a box. A fresh save picks one of three starters, and a professor explains the rules once. On the floors: trainer divers (from floor 2, 3 recalls, no nets), the coral clinic (heal by recalling this dive's misses), command gates (recall a known command to break the boulder), signposts and pickups. In battle: a moves menu built from cards you know, critical hits for very fast clean recalls, type messages, foe move names, faint and EXP screens (`static/js/64-lumen-encounter.js`). The plan and the list of ideas: `docs/pokemon-feel-plan.md`.
- **Build and gear.** Adaptations bend the rules; pick one after every guardian. Pearls left at the end of a dive buy gear for every dive.
- **Builds and set bonuses.** Every adaptation carries tags (Combo, Surge, Bet, Lantern, Specialist, Hoard, Guard). Two of a tag give a set bonus, three double it. The relic bar shows your build during fights: each adaptation pulses with a short label when it fires ("Squid jet +2", "Specialist fin Linux +2"). After a guardian, pick one of three (1–3) with rarity, tags and synergy with what you own; R rerolls for pearls. Legendary adaptations are strong but have a drawback. Pause shows your set bonuses. The definitions are in `static/js/64-lumen-relics.js`.

Undertone, Relay, the Descent and the classic levels are still in the code, but the navigation leads only to Lumen.

See the [Lumen review](docs/lumen-review.md) for the learning evidence, progression simulations and test commands.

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

Lumen uses WebGL 2 for the six swimming species and the reef, with Canvas for the surrounding water, light and combat effects. The game loads the meshes from `static/lumen.bin` on your machine. It switches to Canvas animals when WebGL is unavailable and follows the system setting for reduced motion. Neither Blender nor a network connection is needed to play.

The editable rest poses live in [creatures.blend](art/lumen/creatures.blend). Swimming, lighting and the final burst of light run in `static/js/64-lumen-models.js`. The camera and poses in `64-lumen-battle.js` share a perspective projection with the seafloor in `64-lumen-reef.js` and the light effects in `64-lumen-scene.js`.

Edit the meshes in Blender's Edit Mode. Keep the part IDs, the Light UV map and the Phase attribute. Object positions only arrange the studio. To export your changes to the game, save the file and run this command from the repository root with Blender 4.5.

```
blender -b art/lumen/creatures.blend --python-exit-code 1 -P tools/lumen_meshes.py -- --from-scene
```

To regenerate the original models from the procedural source, run `blender -b --factory-startup --python-exit-code 1 -P tools/lumen_meshes.py`. Add `-- /absolute/path/to/another.blend` to also save a fresh studio file.

Undertone uses `59-instruments.js` for puzzle state, `60-ocean.js` for Canvas animation, `61-music.js` for live audio and offline rendering, `63-drift.js` for the swim and `62-undertone.js` for screens and progress. Run the puzzle and reward tests with `node --test tests/undertone.test.cjs`. Node is optional for playing.

The app is plain scripts in `static/js`, loaded in order, sharing one scope: `01-core` (helpers, state), `02-typing` (the test engine),
`03-results`, `04-decks` (cards and spaced repetition), `05-games`, `06-learn`, `07-progress` (xp, ranks, quests), `08-coach` (findings,
session plan), `09-home`, `10-save` (the save: gold, city, base, skills, lab), `11-ascent`, `13-report`, `14-story` (the city), `19-lesson` (lessons: theory, your turn, practice, the real world, big tasks), `20-subjects` (one page per subject: coach, one-click session, learn, practise), `21-play` (difficulty, combo, boss fights, chest, week and goal), `22-lean` (lean back: learning without typing), `23-levels` (root, the level climb: map, cards, packs, duels, boosters, slot machine), `24-puzzles` (shell dungeon, branch puzzle, pipeline, pointer lab), `25-groove` (the band: music that grows with your streak), `26-packs` (packs and walkouts, finishes, power, collection, skills, rank), `27-cardinfo` (the card page: how to try a card in a real terminal), `28-daily` (daily reward, quests, quick duel), `29-variety` (biomes, rules, goals, the VS screen, packs from typing),
`15-skills` (skills, trials, base), `16-lab`, `18-saga` (the night shift), `17-main` (views, keys, boot). The data files (`data.js`, `vim.js`, `linux.js`, `tmux.js`, `git.js`, `c.js`, `path.js`,
`lab.js`, `lab2.js`, `projects.js`, `saga.js`, `concepts.js`, `world.js`, `diffs.js`, `missions.js`) stay separate.
