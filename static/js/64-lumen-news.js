// What's new in Lumen. The newest entry opens once by itself after an update, so a change is never
// invisible. N in the lobby (or the button) shows it again. Add new versions at the top.
//   { v: version, title, items: [what you will notice in the game] }
const LUMEN_NEWS = [
  {
    v: '3.3', title: 'Your stats and real questions',
    items: [
      'Every question is now something that could happen to you: you pressed the wrong key, pushed too early, deleted too much. Code always stands in its own block.',
      'Press T on the start page: your answers, your dives, your memory and how you play, in 20 charts and lists. Hover a chart for the details, or press Table to see its numbers.',
      'From now on Lumen writes down how fast you answer, at what time of day, and how a mistake happened. So it can tell you when you are sharp and when you get tired.',
      'The typing stats are new too (More, then stats): warm-up, best time of the day, fingers, swapped letters and more.',
    ],
  },
  {
    v: '3.2', title: 'No more shields',
    items: [
      'A wrong answer costs a heart. Always. Shields are gone, and so is everything that skipped a question, forgave a mistake or brought you back after the last heart.',
      'Miss a chest, an urn or a clam and it shows you the correct command. Read it, press OK, then it is gone.',
    ],
  },
  {
    v: '3.1', title: 'Before sleep',
    items: [
      'A short last round for the evening: 10 cards, first what you missed today, then what is new or shaky. No hearts, no points, no clock, warm dark colours.',
      'In the morning the same cards wait for one more check, and you see how many stayed overnight. Evening, sleep, morning: that pair is what makes them last.',
      'A win brings a pack: choose one of three subjects, at least one card in it is new. The start page shows how many new cards are left today.',
      'The start page shows your highscores and the time you played. A dive ends right there, and Last dive opens the whole summary.',
    ],
  },
  {
    v: '3.0', title: 'Five hearts',
    items: [
      'A dive has five hearts at most. The rule is simple: a right answer hits the creature, a wrong answer lets it hit you and takes one heart. Nothing else in a fight costs a heart. There is no clock and there are no surprise attacks.',
      'Only a shield can take a hit for you. Some items give you one on every floor. You see your shields next to your hearts.',
      'New hearts are rare: a guardian leaves one now and then, the hermit sells one for many pearls, and with luck you find one in an orb, a potion, an air pocket or the clinic.',
      'Hints cost pearls, not hearts.',
      'A dive is one go. If you leave Lumen, reload or close the app, it ends where you were. Your pearls and your record are kept.',
      'You win when you have answered every one of your cards right, from memory, in one dive. The top left shows how many are done.',
      'Questions come by the stars of the card: first every one-star card in random order, then two stars, and so on. Misses and new cards still come back in between, or they would not stick.',
      'Every floor has five rival divers, a guardian and its own song. The song begins with the base and plays on through map and fights; every diver you beat adds a sound, and the guardian gets all of it.',
    ],
  },
  {
    v: '2.1', title: 'Items on pedestals',
    items: [
      'Loot is an item now, like in The Binding of Isaac. Items lie on pedestals; walk onto one and your diver holds it up, a jingle plays and a banner shows its name and a one-line tagline. What it does you learn by playing, and in the item log (Items in the lobby).',
      'A treasure room (a gold door on a dead end) on every floor holds one item. The guardian drops one on its dais when it falls, the hermit sells two (walk onto one, Enter buys), and the secret grotto holds a rarer one. Each item shows up once per dive; quality sets how often.',
      'A stat column shows Damage, Light, Tempo, Luck and Guard, in the fight box and on the map, with an arrow when one changes.',
      'Bloom is now your active item (↓). Find others: Squid Jet (skips a question without a miss), Flare, Anchor Drop, Pearl Bomb, Kelp Wrap. A new active swaps with the old one, which stays on the pedestal. Clean answers charge it.',
      'No more sheets between floors: after the guardian, pearls, light orbs and nets lie around the reef, and a hole in its room leads down. Card packs wait in the lobby (Card packs).',
    ],
  },
  {
    v: '1.13', title: 'Gyms, trainers and the tide dex',
    items: [
      'Six gyms, one per subject (G in the lobby): 8 recalls of cards you have studied, no lantern, one miss allowed. Win a badge; the badge case in the lobby dims a badge when that subject piles up due cards.',
      'The tide dex (X): all 18 shapes, seen, caught and mastered, with a page for each. Your crew is now a party of 6 plus a box (↑/↓ choose, Shift+↑/↓ reorder, P sets the partner).',
      'New save, new friend: choose your first partner from three starters. A professor explains types, nets and gyms before your first dive.',
      'Trainer divers stand in the chambers from floor 2. If one sees you, it walks up and challenges you: 3 recalls, and you cannot net or flee.',
      'Coral clinic (start chamber on floors 2, 5, 8 …): heal by recalling the cards you missed this dive. Command gates: a boulder that crumbles when you recall a command you know. Signposts, shells, nets and potions lie on the floor.',
      'Battles: pick one of your partner\'s moves (cards you know), critical hits on very fast clean recalls, "super effective" and "not very effective", the foe names its move before it bites, HP bars drain, the foe faints, your partner gains EXP and grows a level.',
      'Evolution scene, jingles for level up, catch, evolve and badge, a floor banner when you descend, footsteps in the sand, and light that follows the time of day.',
    ],
  },
  {
    v: '1.12', title: 'Walk the reef, battle the deep',
    items: [
      'Walk the reef: every floor is now a world seen from above. Walk your diver tile by tile with hjkl, WASD or the arrows (or click a tile), through chambers of sand and rock joined by passages. Your partner swims one tile behind.',
      'Each chamber keeps its thing in the middle: a creature, the guardian\'s gate, the hermit, a wreck, an air pocket, an event. Walk up to it and press Enter (or walk into it). A creature that sees you shows a "!" and the fight starts.',
      'Tall kelp is the tall grass: every step through it can rustle a wild creature out. Beds are full of it, and deeper floors grow tufts in the passages too. Enter inside a bed still searches it.',
      'Rooms you have not found are dark, rooms out of reach are dimmed. Tab (or the button) shows the old sonar chart, P pings from there.',
      'A new battle screen: the creature\'s box top right (name, Lv, type, status and an HP bar that turns yellow, then red), your partner\'s box bottom left with its Lv, type and EXP, and your light as the HP: 25/36.',
      'A message box at the bottom types the fight out: "A wild Jellit appeared!", "Go, Raylet!", "It\'s super effective!". The question appears once the intro is done (any key skips it), and its timer only starts then.',
      'Guardians open with a VS slash and their name, like a trainer battle.',
      'Your moves sit in a menu box bottom right: Strike, Bet, Lantern, Bloom, and in a wild fight Net and Swim away. Same keys as before.',
      'A real catch: the net arcs over, the creature vanishes into it, the net drops and wobbles, then "Gotcha!" with a burst of stars, or it breaks free.',
    ],
  },
  {
    v: '1.11', title: 'Into the kelp',
    items: [
      'Kelp beds on the map (green, swaying). Crossing one can start a wild encounter, Enter inside a bed searches it. Each bed holds 3 encounters.',
      'Catch wild creatures: weaken one, press ↑ to ready a net, then answer clean. The weaker it is (and the faster you are) the better the net holds. → swims away for 1 light.',
      'Your crew (C): every catch is kept between dives. Your partner swims beside you in every fight and adds damage on its own subject.',
      'Weak spots: Shell → Pane → Modal → Branch → Packet → Pointer → Shell. A partner against the type it beats hits +1.',
      'Partners level up with your clean answers and change shape at Lv 5 and Lv 12. The tide log tracks all 18 shapes.',
      'Every dive starts with 3 nets. The hermit sells more.',
    ],
  },
  {
    v: '1.9', title: 'The deep fights back',
    items: [
      'Creatures show their next move over their head: Bite, Guard, Wind-up, Mend or Hex, plus one signature move per species. Fast, clean answers counter them.',
      'New question formats in fights: Fix it (repair a broken command), Fill the gap, What made this (output to command) and Speed rounds against guardians.',
      'New map rooms: Trials, Altars with curses, locked Vaults (keys drop from elites), Rapids shortcuts and Castaways who need your help.',
      'Relic builds: 15 new adaptations with set bonuses. Your relics show in the fight and flash when they fire. After a guardian you pick 1 of 3.',
      'Bounties (B): 3 goals per zone with rewards, a live dive score with your best, and lamp colours to unlock.',
      'Names in a question stand out in their own colour: files like new.txt, branches like "feature", paths, hosts and ports.',
    ],
  },
  {
    v: '1.8', title: 'Sharper dives',
    items: [
      'Known cards come back in new words: a situation, an error message or a piece of code. Never the same wording twice in a row.',
      'Hardcore (H in the lobby, from floor 4): a wrong answer on a card you know ends the dive. "I don\'t know" only costs light.',
      'From floor 7, fast answers hold a creature off only once. Then it strikes.',
      'The map marks every visited room with a check and counts the rooms you have left.',
    ],
  },
];
