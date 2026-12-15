# How Lumen picks its questions

Agreed after a debate between a learning-science view and a player view (simulation: 117 cards,
10 still being learned, 85 % right, 20 runs × 60 questions).

| rule | distinct cards / 60 | asks of the 10 learning cards |
|---|---|---|
| before (due-only gate) | 31 | 38 of 60 (the "same 10 cards" loop) |
| this design | ≈ 47 | ≈ 2 per card, enough to finish learning them |

## The problem it fixes
`nextCard` kept only the due cards whenever any card was due (`if (due.length) cand = due`), and young
cards count as due again every 8–15 questions. A handful of cards took over the run; not-due cards had
almost no weight. Repeats of not-due cards earn nothing in FSRS, so the loop was wasted effort.

## The rule
1. **One bag for all dives.** Every card of the pool goes into the bag. A card that was asked leaves the
   bag. When the bag is empty, it refills (a new "lap", shown in the HUD). The bag goes on in the next dive
   (`L().deal`); before, each dive began with a full bag and the lowest stars, so short dives asked the
   same cards again and the rest never came. After a refill the last third of the pool (at most 40) rests.
2. **Star tiers from low to high.** Stars are snapshotted when the run starts (they change as you play).
   A pick comes from the lowest star tier that still has cards in the bag; 1 pick in 3 comes from any
   tier above it (never lower). The HUD can show "Level 1 cleared".
3. **Inside a tier** the existing preferences only order the cards: due first, subject of the fight,
   kin, weights. They never empty a tier or override the bag.
4. **Exceptions that bypass the bag (learning needs these):**
   - **Miss retry:** a missed card comes back after 4 picks, a second time about 10 picks later; at most
     2 retries per card per run.
   - **Learning step:** a card still being learned (42-learn.js) may come back when its step is ready, at
     most 1 such pick in 10, at most 2 steps per card per run. Retries and steps share these slots.
   - **Overdue lane:** a card that is truly overdue in FSRS (days since review ≥ stability) may jump its
     tier: at most 1 pick in 3 and 2 per room, and not if it was asked a short while ago.
   - Forced moves (echoes, revenge, chains, tactics, gyms) keep their own logic.
5. **Spent subjects leave the room.** A room asks every subject once, but not one that has no unasked card
   left in the bag. Before, such a subject (C, network) repeated its cards while others had unasked ones.
6. **All wordings in turn.** Every wording of a card comes once before one returns (`L().worded`).
7. **A thin pool grows.** If the bag pool is under about 25 cards, new cards are introduced sooner.
8. **Grading is unchanged.** FSRS decides what is learned. A right answer to a not-due card gives no
   FSRS credit (only due recalls grow stability), so variety never inflates mastery.

## Learning principles behind it
- Sampling without replacement → coverage and interleaving, no fluency illusion from one small set.
- Soft-ordered tiers (1 in 5 up) → weak cards first without blocked practice.
- Miss retries and learning steps → expanding retrieval; a new card needs its spaced recalls to stick.
- Overdue lane → spaced repetition still rescues what is about to be forgotten.

Debate notes: `scientist.md`, `player.md`, `scientist-2.md`, `player-2.md` (scratchpad `qlogic/`).
