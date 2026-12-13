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
