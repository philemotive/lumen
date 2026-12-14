// The bestiary: 112 creatures of the deep (14 body plans x 8 variants).
// Art owns the look (tools/bestiary), this table owns names, stats, types, lore and where they live.
// Species ids are `<plan>-<nn>`, see docs/bestiary-contract.md. Species of one plan form evolution
// lines by variant: 1-2-3, 4-5 and 6-7-8. Deeper zones draw from deeper tiers, so the deep is harder.
'use strict';
const LumenBestiary = (() => {
  const PLANS = ['fish', 'angler', 'eel', 'ray', 'jelly', 'squid', 'octopus', 'crab', 'shrimp', 'nautilus', 'seahorse', 'urchin', 'shark', 'whale'];
  const TYPES = ['Shell', 'Modal', 'Pane', 'Packet', 'Branch', 'Pointer']; // same order as LumenWild.LINES
  // the six original animals: shape index -> body plan (jelly, ray, squid, shoal, whale, eel)
  const ORIGINAL = ['jelly', 'ray', 'squid', 'fish', 'whale', 'eel'];
  const T = Object.fromEntries(TYPES.map((t, i) => [t, i]));
  // type of the three lines (1-2-3, 4-5, 6-7-8) of each plan: two types at most
  const LEAN = {
    fish: ['Packet', 'Modal', 'Packet'], angler: ['Shell', 'Pointer', 'Pointer'], eel: ['Pointer', 'Shell', 'Pointer'],
    ray: ['Modal', 'Packet', 'Modal'], jelly: ['Shell', 'Pane', 'Shell'], squid: ['Pane', 'Branch', 'Pane'],
    octopus: ['Branch', 'Pane', 'Branch'], crab: ['Shell', 'Pane', 'Pane'], shrimp: ['Packet', 'Modal', 'Packet'],
    nautilus: ['Modal', 'Branch', 'Branch'], seahorse: ['Pane', 'Modal', 'Modal'], urchin: ['Pointer', 'Shell', 'Shell'],
    shark: ['Pointer', 'Packet', 'Packet'], whale: ['Branch', 'Shell', 'Branch'],
  };
  // [hp, bite, charge, traits, catch] flavour of a body plan on top of its tier
  const FLAVOR = {
    fish: [-0.05, 0, 0, ['swift', 'regen'], 0.12], angler: [0.05, 1, 0, ['venom', 'armored'], -0.05], eel: [0, 0, -1, ['swift', 'venom'], -0.05],
    ray: [0, 0, -1, ['swift', 'armored'], 0], jelly: [-0.05, 0, 0, ['venom', 'regen'], 0.05], squid: [0, 0, 0, ['venom', 'swift'], 0],
    octopus: [0.05, 0, 0, ['regen', 'venom'], -0.03], crab: [0.15, 0, 1, ['armored', 'regen'], -0.05], shrimp: [-0.12, 0, -1, ['swift', 'armored'], 0.1],
    nautilus: [0.1, 0, 1, ['armored', 'regen'], -0.03], seahorse: [-0.1, 0, 0, ['regen', 'swift'], 0.06], urchin: [0.1, 1, 1, ['armored', 'venom'], -0.05],
    shark: [0.15, 1, -1, ['swift', 'venom'], -0.12], whale: [0.28, 0, 1, ['armored', 'regen'], -0.1],
  };
  // name | lore, variants 1..8 of each plan. The six original lines keep their first three names.
  const DATA = {
    fish: ['Pingfry|Darts off and always comes back. Mostly.', 'Shoalnet|A school that passes messages fin to fin.', 'Routerfin|Knows every current in the sea and the fastest one home.',
      'Glass Minnow|Nearly invisible, it flashes only when it has something to say.', 'Lantern Chub|Carries a small cold light and follows it into the dark.',
      'Ash Lantern|A drifting ember of a fish. It lights the way for things that eat you.', 'Hollow Sprat|Hunts in silence, one hush at a time.', 'Void Mackerel|Last of its school. The rest went quiet long ago.'],
    angler: ['Dimlure|Dangles a faint light and waits for something curious.', 'Needle Angler|Thin, patient and always a little hungry.', 'Hollow Angler|Its lure burns on after the fish itself has gone dark.',
      'Tallow Lurker|Smells of old wax and sits very still.', 'Bone Beacon|Its lure is a bone and nothing that follows it returns.',
      'Grim Glimmer|A single cold star over a mouth full of ladders.', 'Pale Siren Fish|Hums while it fishes. Few remember the tune.', 'Abyssal Beacon|The deep itself learned to lure.'],
    eel: ['Eelbit|Always points at something. Rarely at the right thing.', 'Pointeel|Follows its own tail through memory.', 'Mallocoil|Coils around whole regions of the deep and frees them when done.',
      'Slate Moray|Lives in a crack and knows every crack beyond it.', 'Flicker Gulper|Swallows light by the mouthful and gives none back.',
      'Dread Whipper|A black whip of muscle that cracks without sound.', 'Null Ribbon|Thin as a thought and just as hard to follow.', 'Dark Leviathan Eel|It has no end. Divers swear it has no start either.'],
    ray: ['Raylet|Swims in one mode at a time and blinks when it switches.', 'Modray|Glides without touching anything with its fins.', 'Vimanta|Moves faster than the eye. Nobody has seen it leave insert mode.',
      'Silt Skate|Rests under sand and wakes at the first footstep.', 'Gloam Manta|A slow shadow that crosses the lamp and takes some of its light.',
      'Ember Ray|Its belly glows like a coal under ash.', 'Tide Wraith|Folds into the current and comes out where you are not looking.', 'Voidwing|A wingspan of night with two pale eyes on top.'],
    jelly: ['Jellit', 'Pipejelly', 'Kernelaria'],
    squid: ['Squiblet', 'Panequid', 'Splitkraken'],
    octopus: ['Pebble Octopus|Hides in a shell it did not make.', 'Mirror Octopus|Copies the pattern of whatever stands closest.', 'Cinder Octopus|Eight arms, each with its own opinion.',
      'Veil Octopus|Drifts behind a thin curtain of its own skin.', 'Lantern Octopus|Its suckers glow one at a time, like a counted prayer.',
      'Grave Octopus|Keeps small bright things in its arms and never lets go.', 'Ink Sovereign|Writes the dark with its own ink.', 'Hollow Dumbo|Fins like ears, eyes like drowned windows.'],
    crab: ['Sand Scuttler|Carries a pebble for luck and for throwing.', 'Hermit Brute|Always looking for a larger shell and a smaller neighbour.', 'Plate Crab|Wears the reef as armor.',
      'Barnacle King|Crowned in shells that were never his.', 'Iron Spider Crab|Walks the trench floor on legs like scaffolding.',
      'Slag Carapace|Its shell is still warm from the vent that made it.', 'Tomb Claw|One claw is a tool, the other an argument.', 'Abyss Colossus|A moving wall of old plate and older anger.'],
    shrimp: ['Glint Shrimp|A flick of color and then nothing at all.', 'Snap Prawn|Its claw cracks like a whip and stuns what is near.', 'Mantis Shrimp|Punches faster than water can move out of the way.',
      'Cold Krill|Swarms in clouds that look like weather.', 'Vent Prawn|Grazes the hot stone where nothing else dares.',
      'Pale Lancer|A spear of a shrimp, quick and cruel.', 'Glass Spectre|You see through it, and it sees through you.', 'Night Cleaver|One strike, then the dark closes behind it.'],
    nautilus: ['Chambered Pup|Counts its rooms and has not finished yet.', 'Spiral Drifter|Rises and sinks by thinking about it.', 'Pearl Nautilus|Every chamber holds a memory sealed with nacre.',
      'Brass Shell|Plated, patient and a little rusty.', 'Tidal Archivist|Stores whole currents in its coils.',
      'Mourning Nautilus|A fossil that never stopped swimming.', 'Gilded Horror|Gold on the outside, hunger on the inside.', 'Eon Spiral|It was old before the first reef grew.'],
    seahorse: ['Reed Horse|Holds on to a stem and refuses to let go of a thought.', 'Ribbon Horse|Dressed in streamers that sway on their own.', 'Dapple Horse|Spotted like light under water.',
      'Thorn Horse|Spiked everywhere a predator might look.', 'Coil Rider|Spirals its tail around whatever stays still.',
      'Ember Mare|A faint heat rises off its flank.', 'Wraith Horse|Appears at the edge of the lamp and goes when you turn.', 'Ghostmane|A mane of drifting threads and a very old stare.'],
    urchin: ['Pin Urchin|Small and full of opinions.', 'Spine Ball|Rolls with the current, points at everything.', 'Slate Urchin|Grey needles that snap and stay in.',
      'Venom Burr|Every spine a quiet warning.', 'Crown Urchin|Wears its spines like a court.',
      'Hollow Needler|Hunts with a thousand tiny reasons.', 'Black Bloom|Opens at depth into something that is not a flower.', 'Pointed End|The deep sea\'s last full stop.'],
    shark: ['Gulper Pup|Small, restless and not yet sure what it is for.', 'Lantern Shark|Glows along its belly so the prey below does not see it.', 'Cookie Cutter|Takes round bites out of things far larger.',
      'Frill Shark|An old design no one has improved.', 'Goblin Shark|Its jaw leaves its face to meet you.',
      'Ghost Shark|Pale, silent and always one second ahead.', 'Midnight Shark|A shape in the dark that blots out the stars.', 'Gravemaw|It circles the hadal floor and keeps count.'],
    whale: ['Forkcalf', 'Branchback', 'Mergewhale',
      'Drift Calf|Sings a note too low to hear and too deep to forget.', 'Old Humpback|Its back carries scars of every reef it crossed.',
      'Hush Whale|Has not spoken for a century.', 'Fathom Giant|Larger than the wreck it sleeps beside.', 'Last Song|The final voice of the deep. Nothing answers it.'],
  };
  const OLD = {
    jelly: ['Drifts with the current and stings anything that types too fast.', 'Every tentacle carries output into the next one.', 'Glows at the bottom of the trench and keeps every process running.'],
    squid: ['Splits in two when startled, then forgets which half it is.', 'Each arm watches a different window.', 'Holds whole sessions in its arms, even after you swim away.'],
    whale: ['Leaves a copy of itself behind wherever it plays.', 'Its back carries the history of every reef it has crossed.', 'Sings the old songs back together, conflict by conflict.'],
  };
  const NEW_JELLY = ['Moon Pulse|A pale bell that opens and closes like a slow breath.', 'Glass Bell|You see its heart beat, and it sees yours.', 'Ghost Medusa|Trails stinging veils through still water.',
    'Ember Comb|Rows of lights flicker along its body like a distant town.', 'Black Mantle|A cloak of nothing that stings like everything.'];
  const NEW_SQUID = ['Dusk Squid|Flashes a pattern and hopes you read it wrong.', 'Hook Squid|Each arm ends in a claw and a bad idea.', 'Vampire Squid|Turns itself inside out to hide.',
    'Lantern Colossus|Eyes the size of plates, lit from within.', 'Maw Kraken|The reason the deep has stories.'];
  const rar = v => (v <= 3 ? 'common' : v <= 5 ? 'uncommon' : v <= 7 ? 'rare' : 'epic');
  const RARITY_W = { common: 1, uncommon: 0.85, rare: 0.7, epic: 0.5 };
  const EVO = { 3: [5, 12], 2: [8] };
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const LIST = [], BY = {};
  for (const plan of PLANS) {
    let rows = DATA[plan];
    if (plan === 'jelly') rows = ['Jellit', 'Pipejelly', 'Kernelaria'].map((n, i) => n + '|' + OLD.jelly[i]).concat(NEW_JELLY);
    else if (plan === 'squid') rows = ['Squiblet', 'Panequid', 'Splitkraken'].map((n, i) => n + '|' + OLD.squid[i]).concat(NEW_SQUID);
    else if (plan === 'whale') rows = ['Forkcalf', 'Branchback', 'Mergewhale'].map((n, i) => n + '|' + OLD.whale[i]).concat(rows.slice(3));
    const fl = FLAVOR[plan];
    rows.forEach((row, i) => {
      const variant = i + 1, [name, lore] = row.split('|');
      const lineIx = variant <= 3 ? 0 : variant <= 5 ? 1 : 2;
      const line = lineIx === 0 ? [1, 2, 3] : lineIx === 1 ? [4, 5] : [6, 7, 8];
      const ids = line.map(n => plan + '-0' + n);
      const tier = Math.min(7, variant), r = hash(plan + variant);
      const nT = variant <= 2 ? 0 : variant <= 5 ? 1 : 2;
      const sp = {
        id: plan + '-0' + variant, plan, variant, name, lore, type: LEAN[plan][lineIx], tier,
        // strength comes from the creature's level (levelFor); a species only adds its body's flavour
        hp: +(1 + fl[0] + (r - 0.5) * 0.06).toFixed(2),
        bite: fl[1],
        charge: fl[2],
        traits: fl[3].slice(0, nT),
        catch: +clamp(1.1 + fl[4] - 0.06 * (variant - 1), 0.5, 1.25).toFixed(2),
        rarity: rar(variant), floors: [Math.max(1, (tier - 2) * 3 + 1), 99],
        line: ids, pos: line.indexOf(variant), evo: EVO[line.length],
      };
      LIST.push(sp);
      BY[sp.id] = sp;
    });
  }
  const get = id => BY[id] || null;
  const idsOf = () => LIST.map(s => s.id);
  const typeIx = sp => T[sp.type];
  const lineOf = id => (BY[id] ? BY[id].line.map(i => BY[i]) : []);
  const baseOf = id => BY[id]?.line[0] || null;
  // the position in the line for a given level (a line of two evolves once, at level 8)
  const posAt = (id, lvl) => { const s = BY[id]; if (!s) return 0; return s.evo.filter(l => lvl >= l).length; };
  const current = (baseId, lvl) => { const s = BY[baseId]; return s ? BY[s.line[Math.min(s.line.length - 1, posAt(baseId, lvl))]] : null; };
  // the shape of an old crew mon becomes variants 1-3 of the matching plan
  const fromOld = sp => ORIGINAL[sp] ? ORIGINAL[sp] + '-01' : null;
  // an original-plan species of variant 1-3 is one of the 18 shapes with a 3D model
  const originalShape = id => { const s = BY[id]; if (!s) return null; const i = ORIGINAL.indexOf(s.plan); return i >= 0 && s.variant <= 3 ? [i, s.variant - 1] : null; };
  // the key under which seen/caught is kept: old keys for the first 18 shapes, the id for the rest
  const key = id => { const o = originalShape(id); return o ? o[0] + ':' + o[1] : id; };

  // a zone is 3 floors; a floor draws from tiers up to its zone tier + 1
  const zoneTier = floor => Math.min(7, Math.floor((Math.max(1, floor) - 1) / 3) + 1);
  // every creature lives on every floor; the big late shapes are just rarer. The floor sets the level
  function weightOf(s) {
    return RARITY_W[s.rarity];
  }
  // a creature's level: about 1.5 a floor, each one rolls a little around it; guardians stand above
  const levelFor = (floor, r = Math.random(), boss = false) => Math.max(1, Math.round(1 + Math.max(1, floor) * 1.5 + (r - 0.5) * 4 + (boss ? 4 : 0)));
  // the depth a level fights like: the fight formulas scale with it, so strength follows the level
  const depthOf = lvl => Math.max(1, (lvl - 1) / 1.5);
  // the finished creatures: hand-made Blender heroes. Until the rest are made to the same standard,
  // a game with the art loaded only sends these and the six original animals (variants 1-3).
  const HEROES = ['fish-02', 'seahorse-02', 'crab-03', 'shrimp-03', 'nautilus-04', 'octopus-05', 'angler-06', 'squid-06', 'shark-07', 'eel-08'];
  const isHero = id => HEROES.includes(id) && hasPortrait(id);
  // a hero with a map sprite, of this type when one exists
  function pickHero(type, r = Math.random()) {
    const all = HEROES.filter(id => atlas.man?.species?.[id]?.map).map(id => BY[id]);
    if (!all.length) return null;
    const same = all.filter(s => s.type === type);
    const p = same.length ? same : all;
    return p[Math.floor(r * p.length) % p.length];
  }
  const ready = s => !!originalShape(s.id) || (HEROES.includes(s.id) && hasPortrait(s.id));
  function pool(floor, onlyReady = atlas.state === 'ready') {
    const z = zoneTier(floor);
    const all = LIST.map(s => ({ s, w: weightOf(s, z) })).filter(x => x.w > 0);
    if (!onlyReady) return all;
    // while the heroes are few, they swim up more often
    const some = LIST.filter(ready).map(sp => {
      const w = weightOf(sp, z);
      return { s: sp, w: isHero(sp.id) ? w * 3 : w };
    }).filter(x => x.w > 0);
    return some.length ? some : all;
  }
  // r in [0,1): a creature for this floor; the type follows the card's subject when the pool has one
  function pick(floor, type, r = Math.random()) {
    let p = pool(floor);
    const want = p.filter(x => x.s.type === type);
    if (type && want.length) p = want;
    let t = r * p.reduce((a, x) => a + x.w, 0);
    for (const x of p) if ((t -= x.w) < 0) return x.s;
    return p[p.length - 1].s;
  }
  // average strength of what a floor holds, for tests and tuning
  function strength(floor) {
    const p = pool(floor), W = p.reduce((a, x) => a + x.w, 0);
    const avg = f => p.reduce((a, x) => a + x.w * f(x.s), 0) / W;
    return { hp: avg(s => s.hp), bite: avg(s => s.bite), charge: avg(s => s.charge), tier: avg(s => s.tier) };
  }
  // atlas helpers (art output, all optional)
  const atlas = { man: null, sheets: {}, state: 'idle' };
  function load(base = 'bestiary/') {
    if (atlas.state !== 'idle' || typeof fetch !== 'function' || typeof Image === 'undefined') return;
    atlas.state = 'loading';
    fetch(base + 'manifest.json').then(r => (r.ok ? r.json() : Promise.reject())).then(m => {
      atlas.man = m;
      atlas.base = base;
      atlas.state = 'ready';
    }).catch(() => { atlas.state = 'none'; });
  }
  // cb runs once when the sheet has loaded, so a canvas that asked too early can draw itself again
  function sheet(name, cb) {
    if (!atlas.man || !name) return null;
    let s = atlas.sheets[name];
    if (!s) {
      const img = new Image();
      s = atlas.sheets[name] = { img, ok: false, cbs: [] };
      img.onload = () => { s.ok = true; for (const f of s.cbs.splice(0)) f(); };
      img.onerror = () => { s.bad = true; };
      img.src = atlas.base + name;
    }
    if (!s.ok && cb && !s.bad) s.cbs.push(cb);
    return s.ok ? s.img : null;
  }
  // a map sprite frame: { img, sx, sy, sw, sh } for species id, direction d/l/r/u and frame 0-3
  function mapFrame(id, dir = 'd', frame = 0) {
    const m = atlas.man, e = m?.species?.[id]?.map;
    if (!e) return null;
    const img = sheet(e.sheet), c = m.map.cell, row = Math.max(0, m.map.dirs.indexOf(dir));
    return img ? { img, sx: e.x + (frame % m.map.frames) * c, sy: e.y + row * c, sw: c, sh: c } : null;
  }
  function diverFrame(who, dir = 'd', frame = 0) {
    const m = atlas.man, e = m?.divers?.[who];
    if (!e) return null;
    const img = sheet(e.sheet), c = m.map.cell, row = Math.max(0, m.map.dirs.indexOf(dir));
    return img ? { img, sx: e.x + (frame % m.map.frames) * c, sy: e.y + row * c, sw: c, sh: c } : null;
  }
  function portraitFrame(id, frame = 0, cb) {
    const m = atlas.man, e = m?.species?.[id]?.portrait;
    if (!e) return null;
    const img = sheet(e.sheet, cb), c = e.cell || m.portrait.cell, n = e.frames || m.portrait.frames;
    const i = frame % n, cols = e.cols || n;
    return img ? { img, sx: e.x + (i % cols) * c, sy: e.y + Math.floor(i / cols) * c, sw: c, sh: c } : null;
  }
  function tileFrame(kind, name) {
    const m = atlas.man, g = m?.[kind];
    const at = g?.names?.[name];
    if (!at) return null;
    const img = sheet(g.sheet);
    return img ? { img, sx: at[0], sy: at[1], sw: g.cell, sh: g.cell } : null;
  }
  const tile = n => tileFrame('tiles', n), prop = n => tileFrame('props', n);
  // an item sprite (and 'pedestal') from items.webp, once the art is in the manifest under `items`
  const ITEM_ART = { bloomburst: 'bloom', squidjet: 'jet' };   // the art names the actives like the doc does
  const item = n => tileFrame('items', ITEM_ART[n] || n), hasItems = () => !!atlas.man?.items;
  const hasAtlas = () => atlas.state === 'ready';
  const hasPortrait = id => !!atlas.man?.species?.[id]?.portrait;
  const portraitFrames = id => atlas.man?.species?.[id]?.portrait?.frames || atlas.man?.portrait?.frames || 8;

  return { PLANS, TYPES, ORIGINAL, LIST, BY, get, idsOf, typeIx, lineOf, baseOf, posAt, current, fromOld, originalShape, key, zoneTier, weightOf, pool,
    pick, strength, EVO, load, mapFrame, diverFrame, portraitFrame, tile, prop, item, hasItems, hasAtlas, hasPortrait, portraitFrames, HEROES, ready, isHero, pickHero, levelFor, depthOf, atlas, hash };
})();
if (typeof module === 'object') module.exports = LumenBestiary;
