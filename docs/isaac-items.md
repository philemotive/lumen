# Items, the Isaac way

Since version 3.2 everything that softens a wrong answer is out of the game: guard and shields, `shell`,
`scales`, `ink`, `moon`, `ballast`, `oracle`, `squidjet`, `flare` and `anchor`. This page is the first plan.

Loot stops being a menu. Items lie on pedestals in the world; you walk onto one, your diver holds it up,
and a banner shows its name and a one-line tagline. What it does you learn by playing (and in the item log).
Every item changes how the next fights feel; stats are visible in a small stat column like Isaac's.

## Where items come from
- **Treasure room** (one per floor, a new room type `treasure` on a dead end, gold-rimmed door on the
  map): one item on a stone pedestal. Pool: treasure.
- **Guardian**: when the guardian falls, an item pedestal rises on its dais. Pool: boss. (Replaces the
  "pick 1 of 3 adaptations" sheet.)
- **Hermit shop**: 2 items on small pedestals with a pearl price (15–25 by quality), plus a light refill and
  nets. Pool: shop.
- **Secret grotto**: one item, pool: secret (rarer, stranger items).
- **Floor cleared**: no more pack sheet in the way. Drops on the floor instead: pearls, a light orb
  (+1 light) or a net, like Isaac's pickups. (The card pack moves to the lobby: open it there.)
- Each item appears once per run. Quality 0–4 (Isaac's quality) sets how often it shows up.

## Stats (shown in a small column at the left of the HUD, with an arrow when one changes)
- **Damage**: added to every clean strike.
- **Light**: max light (Isaac hearts).
- **Tempo**: the surge window (how fast counts as fast), in %.
- **Luck**: net hold and critical chance.
- **Guard**: light taken off each bite (min 1 bite).

## Active items (one slot, the old Bloom slot, ↓ to use)
A charge bar fills with clean answers (Isaac charges per room; here per clean answer, since a room is a
few questions). Picking up a new active swaps it with the old one, which stays on the pedestal.
Bloom is the starting active item.

## The items (id · name · tagline · effect · pool · quality · look)
Existing adaptation ids are kept so old saves keep their build.

Passive
1. `organ` · Electric Organ · "Zap!" · damage +1 · treasure · 2 · a glowing eel organ in a jar
2. `lure` · Lantern Lure · "Light up!" · max light +3 and full heal · treasure · 2 · an angler lure on a stalk
3. `shell` · Pressure Shell · "Tougher skin" · guard +1 · treasure · 2 · a thick nautilus shell plate
4. `slack` · Slack Tide · "Take your time" · tempo +25 % · treasure · 1 · a cracked hourglass with sand
5. `remora` · Remora · "Hitchhiker" · +1 light after every room · treasure · 1 · a small grey remora fish
6. `diver` · Pearl Diver · "Greedy" · +1 pearl per creature · shop · 1 · an open oyster with a pearl
7. `bloom` · Glow Bloom · "Photosynthesis!" · every 3rd clean strike heals 1 · treasure · 1 · a glowing coral flower
8. `scales` · Mirror Scales · "Not today" · first miss in each room does not bite · treasure · 2 · a fan of silver scales
9. `ink` · Ink Sac · "Smoke screen" · creatures need one more turn before striking · treasure · 3 · a black ink sac
10. `fang` · Angler Fang · "Bite back" · every 2 clean strikes trigger Tidebreak · boss · 3 · a long glass fang
11. `crown` · Coral Crown · "Royalty" · guardians take 30 % more damage · boss · 3 · a crown of red coral
12. `eye` · Deep Eye · "I see you" · whole map revealed, secret grotto included · secret · 2 · a glowing eye in a socket of rock
13. `heart` · Abyssal Heart · "It beats" · max light +1 every floor · boss · 4 · a dark pulsing heart
14. `siren` · Siren Song · "Lullaby" · creatures 20 % less health · boss · 4 · a conch shell with music lines
15. `moon` · Moon Jelly · "One more chance" · once: when light hits 0, back at half · secret · 4 · a pale moon jellyfish in a bubble
16. `rhythm` · Tidal Rhythm · "Ride the wave" · first surge in each room heals 1 · treasure · 2 · a spiral wave pendant
17. `lens` · Cracked Lens · "Bigger, slower" · damage +2, tempo −15 % · treasure · 2 · a cracked diving-mask lens
18. `clover` · Sea Clover · "Lucky!" · luck +2 (nets hold better, crits more often) · treasure · 1 · a four-leaf seaweed
19. `magnet` · Lodestone · "Come here" · pearls and light orbs drop more often, +1 pearl per room · shop · 1 · a magnetic rock with iron filings
20. `twin` · Twin Fry · "Double trouble" · a second tiny partner joins: +1 damage on its subject · treasure · 3 · two baby fish in a bubble
21. `glass` · Glass Cannon · "Handle with care" · damage +3, max light −3 · secret · 3 · a fragile glass harpoon
22. `ballast` · Iron Ballast · "Heavy" · guard +2, tempo −20 % · shop · 2 · a rusted diving weight
23. `combo` · Barnacle Chain · "Keep it going" · combo ≥ 3 adds +1 damage, ≥ 6 adds +2 · treasure · 2 · a chain of barnacle-covered links
24. `oracle` · Oracle Pearl · "Foresight" · creature intents show one turn earlier, the first bet each room is free · secret · 3 · a pearl with a swirling eye inside
25. `leech` · Sea Leech · "Thirsty" · every critical hit heals 1 · treasure · 2 · a fat glossy leech
26. `compass` · Brass Compass · "This way" · the guardian and treasure room are marked on every floor · shop · 1 · an old brass compass
27. `abyss` · Abyss Mark · "It hungers" · damage +1 per floor below 10 (max +4), bites +1 · boss · 3 · a black stone with a glowing rune

Active (charge = clean answers needed)
28. `bloom` (start) · Glow Bloom burst · "Bloom!" · next 3 clean strikes hit ×2 and delay the creature · 10
29. `jet` · Squid Jet · "Whoosh" · skip the current question without a miss (no grade) · 4
30. `flare` · Flare · "Blinding!" · the creature loses its next strike · 6
31. `anchor` · Anchor Drop · "Stop right there" · creature charge +2 · 5
32. `pearlbomb` · Pearl Bomb · "Boom" · deal 6 damage (more on deeper floors) · 6
33. `kelpwrap` · Kelp Wrap · "Gotcha" · next net throw holds at least 75 % · 3 (wild fights only)

## Visual
- Each item is a small Blender-rendered object (128 px, transparent, slight 3/4 top view, the dark wet look
  of the bestiary, with its own glow) in `static/bestiary/items.webp`, listed in the manifest under
  `items: { id: [x, y] }`, cell 128.
- On the map: a stone pedestal tile with the item floating and bobbing above it, a soft glow and slow
  sparkle. Walking onto it: the diver lifts the item above the head for ~1 s (Isaac's pickup pose),
  a jingle, and the banner: item name big, tagline small, centered at the top of the stage.
- In fights the stat column and the active item with its charge bar sit in the player box.
- An item log (the "collection" page): every item found, silhouettes for the rest.

## Learning rules still hold
Items never show an answer, never skip a grade as a pass (Squid Jet skips without grading at all),
and never turn a helped answer into a clean one.
