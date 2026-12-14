# Lumen: Pokémon feel, built around learning

## 1. Brainwork: what makes Pokémon feel like Pokémon, and how it maps to learning

| Pokémon pillar | Why it works | Learning twin in Lumen |
|---|---|---|
| **A world you walk** (routes, towns, tall grass) | Space = progress you can see; curiosity pulls you forward | Each subject is a **region**; a floor is a **route**; the deeper you go, the harder the cards |
| **Random encounters in grass** | Low-stakes, frequent, surprising | **Due cards are the wild creatures.** FSRS decides what lives in the kelp: due cards spawn more often, new cards are rare "shiny" sightings |
| **Catching** | Ownership; "gotta catch 'em all" | Catch = an unaided, clean recall of the card the creature carries. A caught creature *is* a card you own |
| **Pokédex** | Completion drive, seen vs caught | Tide log = card coverage per subject: seen (asked once), caught (recalled clean), mastered (stable in FSRS) |
| **Team of 6, partner follows you** | Attachment, strategy | Crew of 6; each creature's **moves are cards you know**; it levels when you recall its cards |
| **Types and weaknesses** | Simple rock-paper-scissors depth | Subject types (Shell/Modal/Pane/Packet/Branch/Pointer); type advantage = bonus for using a partner whose subject you know well |
| **Evolution** | Visible growth | A creature evolves when its card reaches a stability threshold (real memory, not grinding) |
| **Gyms and badges** | Clear milestones, a boss test | **Gym per subject**: a mastery exam (8–10 recalls, no lantern). Badge = proof you know the subject. 6 badges → the Elite tide |
| **Trainers** | Small scripted fights, "!" on sight | NPC divers who ask **scenario questions** ("my log fills up the disk, what do I type?") |
| **Pokémon Center** | Safe place, heal, save | **Coral clinic**: heal by doing a short review of missed cards (healing is learning, not free) |
| **Poké Mart, items** | Economy, choices | Hermit shop: nets, potions (= one lantern hint), repels (= skip encounters), lures (= call due cards) |
| **HMs / field moves** | Knowledge opens the world | **Command gates**: a rock blocks a passage, "type the command that removes it" (e.g. `rm -r`). Knowledge literally opens paths |
| **Rival** | Personal story, recurring fights | A rival diver who uses *your* weakest cards against you |
| **Day/night, weather** | The world feels alive | Currents and tides; deeper floors are darker; a sunrise when the daily goal is met |
| **Music and jingles** | Emotional punctuation | Short jingles: encounter, catch, level up, evolve, badge |
| **Shinies** | Rare thrill | Luminous creatures (already exist): due card at high stability recalled fast |

### Learning rules that must never break
1. Never show the answer, its length or its first letter before the player commits (existing rule).
2. A catch, a badge or an evolution must always come from an **unaided** recall. Lantern or helped answers never count.
3. FSRS stays the scheduler: encounters *sample* from due/learning cards; the game never invents fake progress.
4. Misses are honest: a miss shows the answer and asks for a recall from memory (existing loop).
5. Speed counts only after the prompt is visible (the timer starts after the intro).

### Where it lives (code map)
- World: `static/js/64-lumen-world.js` (tiles, drawing, encounters), `static/lumen-world.css`, `mapView`/`mapKey` in `static/js/65-lumen.js`
- Battle: `static/js/64-lumen-encounter.js` (lines, timing), `static/lumen-battle.css`, `fight`/`fightView`/`throwNet`/`caught` in `65-lumen.js`
- Crew and dex: `static/js/64-lumen-wild.js`, `static/lumen-wild.css`, crew sheet and lobby in `65-lumen.js`
- Scheduler: `grade()` and card choice (~line 350) in `65-lumen.js`, FSRS in `gmReady` and friends

## 2. The list (110 possible changes)

Effort: S = under an hour, M = a few hours, L = a day or more. ★ = picked for this version.

### A. World and exploration
1. ★ Due cards drive the kelp: wild species in a bed are weighted by the subjects with the most due cards (S)
2. ★ Trainer NPC divers standing in chambers: line of sight, "!", walk up, short dialogue, then a 3-question scenario fight (M)
3. ★ Coral clinic: a healing chamber where you restore light by re-recalling missed cards of this run (M)
4. ★ Command gates: a boulder or a net blocks a passage; typing a known command clears it (M)
5. ★ Signposts with tips (a command explained, never the answer for a pending card) (S)
6. ★ Item pickups on the floor (sparkling shell: pearls, nets, potions) (S)
7. ★ Dialogue box in the world (Pokémon text box at the bottom, typed letter by letter) used by NPCs, signs, pickups (M)
8. ★ Floor transition: walk onto the rope, screen fades with "Floor 4 · Kelp Forest" banner (S)
9. Mini-map overlay in the corner of the world (S)
10. Running shoes: hold Shift to move faster (S)
11. ★ Day/tide cycle: lighting shifts with real time of day (S)
12. Weather: currents push you one tile in some passages (M)
13. Hidden items found by pressing Enter facing a rock (S)
14. Surf: deep water tiles you cross only with a Packet-type partner (M)
15. Cut: dense kelp walls you clear only with a Pane-type partner (M)
16. Region select at the start: pick a subject region (Linux Reef, Vim Trench, ...) (L)
17. Towns between zones: a safe floor with shop, clinic, NPCs every 3 floors (L)
18. ★ Footstep sound and sand puffs when walking, kelp rustle sound in grass (S)
19. Bubbles rising from the diver while walking (S)
20. Fishing spots: press Enter at a vent to fish out a creature (M)
21. Ledges you can jump down one way (S)
22. Doors that light up when a chamber is cleared (S)
23. Exclamation emotes over NPCs that have something new (S)
24. Camera shake on encounters (S)
25. Fog of war per tile instead of per room (M)
26. Secret passages revealed by sonar ping in the world view (M)
27. Wandering creatures visible in the kelp (shadows that move) (M)
28. A "repel" item: no wild encounters for 30 steps (S)
29. Lure: guaranteed encounter with a due card (S)
30. Save statue: shows the run summary so far (S)

### B. Battle
31. ★ Moves menu: the partner's moves are cards you recalled clean; pick a move = get asked that card's family (M)
32. ★ Type effectiveness shown in the message box: "It's super effective!", "It's not very effective..." on every strike, with a type chart in help (S)
33. ★ Critical hits: a very fast clean recall = "A critical hit!" with extra damage (S)
34. ★ HP bars drain smoothly, with a number tick and a low-HP alarm beep (S)
35. ★ Faint animation: foe sinks and fades, "Wild X fainted!" (S)
36. ★ EXP gain screen after battle: bar fills, "Panequid grew to Lv 8!" with stats panel (M)
37. Status effects: Confused (letters shuffled in prompt? no: answer-safe variant: prompt flickers), Poisoned (lose 1 light per turn) (M)
38. Switch partner mid-battle (S)
39. Run away: "Got away safely!" with odds based on level (S)
40. Double battles for shoals (M)
41. Trainer battle music separate from wild music (S)
42. Wild creature cry: a short synth sound per species (S)
43. Battle backgrounds per zone (sand, trench, vent) (M)
44. Move animations per type (bubbles, ink, sparks) (M)
45. Stat stages: Bet win raises Attack one stage (S)
46. Items in battle (BAG): potion, net types (S)
47. Different nets: Quick net (better on turn 1), Dusk net (better deep), Lumen net (S)
48. Catch combo: catching the same species in a row raises shiny odds (S)
49. ★ The foe "uses" a move with a name ("Shell jelly used Pipe Sting!") before its bite (S)
50. Battle intro slide-in of both platforms (S)
51. Partner speech bubble after a miss ("Panequid is worried...") (S)
52. Boss phases with a HP bar color change and new music (M)
53. Ability per species (passive) (M)
54. Turn order indicator (S)
55. Damage numbers floating (S)

### C. Creatures, crew, dex
56. ★ Pokédex screen (Tide dex): grid of all shapes with silhouettes, seen/caught/mastered, entry page with lore and the cards it carries (M)
57. ★ Dex number and completion %, "Seen 12 · Caught 5" (S)
58. ★ Evolution scene: classic white flash, silhouette flicker, "What? Jellit is evolving!" (M)
59. ★ Party of 6 in the crew sheet with HP/level bars and drag order (M)
60. Nicknames for creatures (S)
61. Natures: a small flavour line per catch (S)
62. Creature memory: each creature remembers the card it was caught with; recalling that card levels it double (S)
63. More species: 2 extra lines (e.g. Regex seahorse, Docker crab) as unlockable shapes when those decks exist (M)
64. Shiny variants with a palette swap (S)
65. Creature box storage beyond 6 (S)
66. Release with a goodbye animation (S)
67. Friendship: partners you use often get a heart meter, +1 damage at max (S)
68. Egg: hatches after N clean recalls (M)
69. Trading with a ghost NPC (swap duplicates) (M)
70. Legendary creature: appears once all 6 badges are won (M)

### D. Progression and learning loop
71. ★ Gyms: one per subject, a mastery exam (8 recalls, no lantern, 1 miss allowed) → badge (L)
72. ★ Badge case in the lobby (6 badges, earned date, retest when the subject decays) (M)
73. Elite tide: mixed exam after 6 badges (M)
74. Rival diver: appears every few floors, uses your weakest cards; the rival's team grows (M)
75. Trainer card: your profile with badges, dex %, play time, best depth (S)
76. Daily "Mystery gift": the daily goal met gives a rare net or an egg (S)
77. Card-backed moves list per creature (see 31) shown in summary screen (S)
78. Review mode as "Safari Zone": a timed due-card session, catch rate shown (M)
79. Mastery-based evolution (stability threshold) instead of only level (M)
80. Weak subject = weak type warning before entering a gym (S)
81. Spaced quests: "Come back tomorrow, the tide will bring Jellit back" (S)
82. Achievements as ribbons on creatures (S)
83. Streak flame on the trainer card (S)
84. Learning journal entries written by the professor (S)
85. ★ Professor NPC at floor 1 who explains the type chart and the rules once (S)

### E. Presentation, audio, UI
86. Pixel-style font option for the world and dialog boxes (S)
87. Title screen with "Press Enter" and a swimming starter trio (M)
88. ★ Starter choice for a fresh save: pick one of three first partners (M)
89. ★ Level up jingle, catch jingle, evolve jingle, badge fanfare (synth) (S)
90. Screen transitions: battle swirl variants per encounter type (S)
91. Overworld menu on Start (X): Dex, Crew, Bag, Trainer card, Save, Options (M)
92. Text speed option (slow/normal/fast/instant) (S)
93. Battle speed option (S)
94. Controller support (gamepad) (M)
95. Touch d-pad on small screens (S)
96. Credits roll after the Elite tide (S)
97. Lobby redesign as the "Lumen town" (L)
98. Photo mode with frames (S)
99. Colourblind-safe type colours (S)
100. Accessibility: every animation off with reduced motion (existing, extend) (S)

### F. Economy and items
101. Bag screen with categories (Nets, Healing, Key items) (M)
102. Potion = one lantern hint, Super potion = one retype skip (S)
103. Key items: Sonar (existing pings), Old rod (fishing) (S)
104. Sell duplicates to the hermit (S)
105. Price scaling per floor (S)

### G. Fixes and polish carried over
106. ★ Crew sheet XP bar draws empty (`--p` registered as a percentage) (S)
107. ★ Player box covers the diver at about 1000×700 (S)
108. ★ VS band covers the player box during guardian intro (S)
109. Tactic choice screen in the battle layout (S)
110. Non-wild foes: Lv from card stability instead of floor (S)

## 3. This version: 27 picked changes, split into 3 dev tracks

Each track owns its files so the agents never edit the same code.

**Track 1: World** (owns `64-lumen-world.js`, `lumen-world.css`, `mapView`/`mapKey`/`goRoom`/`kelp` in `65-lumen.js`)
1, 2, 3, 4, 5, 6, 7, 8, 11, 18 (10 items)

**Track 2: Battle** (owns `64-lumen-encounter.js`, `lumen-battle.css`, `fight`/`fightView`/`throwNet`/`caught`/strike code in `65-lumen.js`)
31, 32, 33, 34, 35, 36, 49, 107, 108 (9 items)

**Track 3: Creatures, progression, presentation** (owns `64-lumen-wild.js`, `lumen-wild.css`, new `64-lumen-gyms.js`, lobby and crew sheet in `65-lumen.js`)
56, 57, 58, 59, 71, 72, 85, 88, 89, 106 (10 items)

Kept for later (big or risky for one session): 16, 17, 63, 74, 76, 86, 87, 91, 97 and the rest.
