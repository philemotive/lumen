# Bestiary contract (art pipeline ↔ game)

Both agents build against this file. Change it only together (via the lead).

## Species ids
- 14 body plans, in this order: `fish, angler, eel, ray, jelly, squid, octopus, crab, shrimp, nautilus, seahorse, urchin, shark, whale`
- 8 variants each, numbered 1–8: id = `<plan>-<nn>`, e.g. `angler-03`. 112 species in total.
- Variant number = rough depth tier: 1–2 shallow, 3–4 mid, 5–6 deep, 7–8 abyss. Higher variants are bigger, darker, more armored, more glow.
- The 6 original animals map to plans: jelly→`jelly`, ray→`ray`, squid→`squid`, shoal→`fish`, whale→`whale`, eel→`eel`.
- Art owns the look of each id (`tools/bestiary/species.json`). Game owns names, stats, types, lore, floors (`static/js/64-lumen-bestiary.js`). Neither renames ids.

## Rendered output (art writes, game reads): `static/bestiary/`
`manifest.json`:
```json
{
  "version": 1,
  "map":      { "cell": 96, "dirs": ["d", "l", "r", "u"], "frames": 4 },
  "portrait": { "cell": 384, "frames": 8 },
  "species": {
    "angler-03": { "map": { "sheet": "map-0.webp", "x": 0, "y": 0 }, "portrait": { "sheet": "portrait-0.webp", "x": 0, "y": 0 } }
  },
  "divers": {
    "player":  { "sheet": "divers.webp", "x": 0, "y": 0 },
    "trainer": { "sheet": "divers.webp", "x": 384, "y": 0 }
  },
  "tiles":  { "sheet": "tiles.webp", "cell": 64, "names": { "silt_0": [0, 0] } },
  "props":  { "sheet": "props.webp", "cell": 128, "names": { "wreck": [0, 0] } }
}
```
- Map sprite block for one species: 4 columns (swim frames) × 4 rows (directions d, l, r, u), each `map.cell` px, transparent background, camera top-down at about 55° tilt, soft contact shadow baked in. x/y = top-left of the block in the sheet.
- Portrait block: one row of 8 idle frames, `portrait.cell` px each, 3/4 view, transparent background, looping.
- Divers: same layout as a map block (4 walk frames × 4 directions), human diver in a dark wetsuit with mask, tank, fins and a headlamp.
- Tile names (64 px, seamless, top-down): `silt_0..3`, `path_0..1`, `rock_0..3` (wall tops), `rockface_0..1` (wall front edge), `kelp_0..2` (tall kelp, the "grass"), `kelp_spent`, `coral_0..2`, `tubeworm_0`, `bones_0`, `vent_0`, `pebbles_0`.
- Prop names (128 px, may stand taller than a tile): `wreck`, `hermit`, `pocket`, `rope`, `clinic`, `sign`, `gate`, `chest`, `dais`, `discover`.
- Sheets: WebP, max 4096 × 4096 px each, as many sheets as needed. Total size target under 12 MB.
- Look: dark abyss. Wet, slightly glossy materials, subsurface skin, bioluminescent emission spots and lures, no outlines, no cartoon colors. Lit as if by a single headlamp from above plus each creature's own glow; the game adds its own darkness on top, so sprites stay readable mid-grey, not black.

## Missing assets
The game must keep working when `manifest.json`, a species or a name is missing: fall back to the current canvas drawing or the 3D model of the matching original animal.
