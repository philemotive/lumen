// What's new in Lumen. The newest entry opens once by itself after an update, so a change is never
// invisible. N in the lobby (or the button) shows it again. Add new versions at the top.
//   { v: version, title, items: [what you will notice in the game] }
const LUMEN_NEWS = [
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
