// What's new in Lumen. The newest entry opens once by itself after an update, so a change is never
// invisible. N in the lobby (or the button) shows it again. Add new versions at the top.
//   { v: version, title, items: [what you will notice in the game] }
const LUMEN_NEWS = [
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
