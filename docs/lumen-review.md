# Lumen review

The biggest progression bug was invisible during play. A player could land 60 clean hits across the six starter subjects and receive zero graded recalls. Each early success moved the next review farther away. The corrected run records 18 graded recalls, graduates all six cards, then waits for their delayed checks.

## What the reviewers challenged

Two UI reviewers, two UX reviewers, three game developers and three learning reviewers compared findings across combat, saved state and the curriculum.

| Question | Evidence | Decision |
| --- | --- | --- |
| Should a hit advance a card? | The starter loop repeated each card before the scheduler's eight-question cooldown could expire. | Count the first real attempt. Early successes deal damage and advance the question clock without moving the card's deadline. A miss still counts. |
| Can a lantern answer unlock the next variant? | An assisted delayed answer could satisfy the prerequisite. Some clues repeated a visible note or included the solution. | Filter redundant clues, keep the hint attached on resume, disable bets and leave the delayed review open. |
| Is the whole course playable? | Five commands exceeded the old 46-character cutoff. Some were prerequisites for later commands. | Use the input limit for both selection and typing. Test all 648 cards, including short C answers and mode-specific Neovim mappings. |
| Does reloading change the outcome? | The grade could be saved before its damage. Initializing time tracking could also erase the day's counters. | Store unfinished strikes, consume them once and keep daily progress independent of the time baseline. |
| Is a visible room usable? | Deep eye exposed the secret room but removed its sonar target. A narrow screen also let a tip cover enemy health. | Keep an adjacent grotto selectable in sonar mode. Place the answer, tip and explanation in reading order. |
| What makes another dive worthwhile? | A damage combo can keep growing after every review is finished. | Show the daily goal, next review time when caught up, diver unlock progress, weekly choices, room rewards and which mistakes were recalled later. |

## Combat feedback

The [October 2026 PC and console rankings](https://newzoo.com/articles/october-2026-pc-console-rankings) and [Steam's live player counts on SteamDB](https://steamdb.info/charts/) informed the selection of games. The design question was how a player can recognize an achievement before, during and after a short encounter. The charts measure play and cannot establish why people play.

| What the player sees | Example | How it works in Lumen |
|---|---|---|
| An attainable next move | [Path of Exile 2 combo finishers](https://pathofexile2.com/community/post/683/comment/1831) require a specific amount of combo. | The diver's diamonds show how close Tidebreak is. The last clean answer offers one pearl for a normal strike or two for a winning bet. No time limit applies. |
| A distinct moment of impact | Rocket League pairs scoring with [player anthems](https://www.rocketleague.com/news/player-anthems--a-closer-look?lang=en) and repeats the MVP's [goal explosion on the podium](https://www.rocketleague.com/news/rocket-league-s24-patch-notes-v276/). | The rising notes resolve as the manta connects. The reef lights up, the rival recoils and the pearl counter changes. The room recap includes the entire payout. |
| Evidence of a previous win | [Fortnite's Victory Crown](https://www.fortnite.com/news/whats-new-in-fortnite-battle-royale-chapter-3-season-1-flipped) carries a visible achievement into the next match. | A flawless clear brings that creature into the next encounter as a swimming companion. A guardian can follow you down a floor. |

Room health can stop falling when the remaining questions still need an answer. Tidebreak always pays its pearl on contact, even in that case. Copying, guided answers and corrections cannot trigger it. Early independent practice can build a combo, with the same limits on daily credit and skill XP as before. In a six-answer room with a fresh combo and no Angler fang, six clean answers add two pearls, or four with two winning bets. The effect on store purchases over many dives still needs playtesting.

## Learning through play

The combat choice happens after Lumen applies subject coverage, cooldowns and scheduled reviews. A required rematch or guardian step still takes priority. With a single eligible card, Brace and Hunt share that target. The save keeps the offered cards and the chosen tactic. A wrong answer while braced still records the miss. A guided Hunt earns no bonus.

The [mission bank](../static/js/64-lumen-missions.js) contains 41 simulated tasks with 108 steps. A task may change a command’s arguments. For example, a player who studied `git add notes.txt` must select the approved file `cargo.csv` while keeping a draft out of the commit. The game checks a set of accepted spellings and displays a scripted result. Hunts and personal rechecks can borrow a situation only when its answer matches the studied command.

The [personal check](../static/js/64-lumen-coach.js) prioritizes unresolved mistakes, hints and difficult cards. It separates attempts with other skills, avoiding prompts with the same answer. A single skill gets one practice turn. The report distinguishes first attempts, later recoveries and skills to revisit. These results belong to practice. The shared scheduler still requires its own delayed review.

The first successful multi-step mission without help or clean second pass each day opens an optional guardian shortcut. The player trades the chance to explore and collect more gear for an earlier eight-answer battle. The tests cover the saved choice, reward limits and starting the fight. Whether players retain more on a later day still needs playtesting.

## Learning rationale

Repeated retrieval improved delayed vocabulary recall in [Karpicke and Roediger (2008)](https://pubmed.ncbi.nlm.nih.gov/18276894/). Lumen uses a guided introduction followed by attempts from memory. In a discovery, the second lap hides the answer and supplies the next letter after a mistake. Both laps are ungraded.

[Rawson and Dunlosky (2011)](https://pubmed.ncbi.nlm.nih.gov/21707204/) studied an initial criterion of three correct recalls followed by spaced relearning of concepts. Lumen retains three independent recalls and checks the card later. The exact question gaps, daily limits and skill rewards are game design choices. To evaluate them with players, measure unaided answers on a later day and success on a similar task with different arguments.

## Reproduce the checks

Run the fast suite with `node --test tests/*.test.cjs`. For the two longer curriculum simulations, run `LUMEN_SWEEP=1 node --test tests/*.test.cjs`. [The tests](../tests/lumen.test.cjs) use a virtual clock and in-memory saves.

| Simulated answers | Days until all 648 settled | Graded attempts | Misses | Peak due at day start |
| --- | ---: | ---: | ---: | ---: |
| All correct | 98 | 3,313 | 0 | 21 |
| Seeded 15% miss probability | 111 | 4,651 | 741 | 35 |

Each simulated day clears the due queue, starts eligible cards and allows up to 40 practice rounds. Filler turns advance the question clock. These runs test whether prerequisites can be reached. They bypass maps and combat and cannot estimate a learner's completion date. The 35-card peak makes a backlog after missed days worth testing with players.

Separate Chromium checks used a simulated save service, desktop and phone-sized viewports, and both motion settings. They covered the first dive through floor five, a workflow guardian, sonar, discoveries, interrupted quizzes, packs, adaptations, weekly rewards and defeat. Some transitions were accelerated. Real save files, physical phone keyboards, other browsers and long-term retention were outside these checks.
