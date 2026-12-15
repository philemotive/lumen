// typeahead: THE DESCENT. a roguelike run with your deck, in the spirit of isaac: floor after floor down,
// one life, your health carries over. you choose nothing: after every floor a room is rolled for you
// (treasure, devil deal, angel, pill, chest, curse, trap, campfire, and once in a blue moon the godseed).
// items stack and bend the rules, curses stick to you. monsters take several hits (a single hit can only
// take a part of their health), damage rolls, monsters dodge and crit. every right card scores chips x mult.
// a question you answered in this run does not come back until you answered every other one; then they
// all come back, shuffled. a run is saved: you can stop and come back to it.
'use strict';

// id: [icon, name, what it does, rarity]
const GM_RELICS = {
  whet: ['🗡️', 'Whetstone', '+1 damage on every right card', 'common'],
  heart: ['❤️', 'Big heart', '+6 max health and heal 6', 'common'],
  aegis: ['🛡️', 'Aegis', 'start every floor with a shield', 'common'],
  regen: ['🌿', 'Regrowth', 'heal 1 after every 5 right cards', 'common'],
  midas: ['💰', 'Midas touch', '+50% coins, +2 chips per card', 'common'],
  spikes: ['🌵', 'Spikes', 'a miss still deals 1 damage to the foe', 'common'],
  battery: ['🔋', 'Battery', 'overdrive is full at 4 instead of 6', 'rare'],
  eagle: ['🦅', 'Eagle eye', 'crits from a combo of 2', 'rare'],
  vamp: ['🦇', 'Vampire fang', 'every third written answer heals 1', 'rare'],
  brain: ['🧠', 'Big brain', 'written answers: +2 damage and +1 mult', 'rare'],
  opener: ['🎯', 'Opener', 'your first right card in a fight hits ×3', 'rare'],
  second: ['🪽', 'Second wind', 'the first miss of every floor costs nothing', 'rare'],
  chainz: ['⛓️', 'Chainmail', 'chain and versus attacks hit twice as hard', 'rare'],
  lucky: ['🍀', 'Four-leaf clover', '1 in 4 right cards crits for +3', 'rare'],
  shroom: ['🍄', 'Magic mushroom', '+4 max health, heal 4, +1 damage', 'rare'],
  foot: ['🐾', 'Lucky paw', 'bad rooms come half as often, pills are kinder', 'rare'],
  reaper: ['💀', 'Reaper', 'any right card finishes a foe under 25% health', 'epic'],
  mult: ['✖️', 'Multiplier', '+2 mult on every card', 'epic'],
  glass: ['🔮', 'Glass cannon', 'double damage, but your max health is halved', 'epic'],
  phoenix: ['🔥', 'Phoenix feather', 'once per run: when you would die, rise with half health', 'epic'],
  hourglass: ['⏳', 'Hourglass', 'combo does not reset on your first miss in a fight', 'epic'],
  dice: ['🎲', 'Chaos die', 'every floor: one of your items may turn into another', 'epic'],
  pact: ['🩸', 'Blood pact', '+1 damage for every curse you carry', 'epic'],
  godseed: ['🌱', 'GODSEED', 'double damage, hits up to half a foe, heal on every right card, no dodges, misses hurt half, all curses gone', 'legendary'],
};
const GM_STACK = new Set(['whet', 'heart', 'mult', 'shroom']);
// curses stay for the whole run (a floor curse only for its floor)
const GM_CURSES = {
  dark: ['🌑', 'Curse of darkness', 'no card shows its text'],
  mask: ['🎭', 'Curse of masks', 'your hand is full of look-alikes'],
  wall: ['🧱', 'Curse of the wall', 'monsters have 40% more health'],
  bleed: ['🩸', 'Curse of bleeding', 'every miss costs 1 more'],
  slow: ['🐌', 'Curse of slowness', 'overdrive needs 2 more'],
  broken: ['💔', 'Curse of the broken heart', 'no healing between floors, campfires heal half'],
  chaos: ['🌀', 'Curse of chaos', 'your damage swings wildly'],
  thorn: ['🥀', 'Curse of thorns', 'misses hurt twice as much'],
};
// perks: after every boss three of them, each one good or bad. they stack and stay for the run
const GM_PERKS = {
  vital: ['💪', 'Vitality', '+5 max health', true], sharp: ['⚔️', 'Sharp mind', '+1 damage', true], skin: ['🪨', 'Thick skin', 'monsters hit you 1 less', true],
  calm: ['🧘', 'Calm', 'monsters charge up one miss later', true], scribe: ['✍️', 'Scribe', 'written answers +50% damage', true], prey: ['🎯', 'Hunter', 'monsters have 10% less health', true],
  frail: ['🦴', 'Frail', '−4 max health', false], dull: ['🪵', 'Dull', '−1 damage', false], soft: ['🩹', 'Thin skin', 'monsters hit you 1 harder', false],
  rush: ['⏱️', 'Hunted', 'monsters charge up one miss sooner', false], clumsy: ['🧤', 'Clumsy hands', 'cards deal 30% less', false], tough: ['🐗', 'Tough crowd', 'monsters have 15% more health', false],
};
// a perk stops stacking at some point (three times "calm" and the monsters never attacked at all)
const GM_PERK_MAX = { calm: 1, skin: 2, prey: 3, scribe: 2, sharp: 5 };
const gmPerkN = (R, k) => Math.min(GM_PERK_MAX[k] || 99, R && R.perks ? R.perks.filter(x => x === k).length : 0);
function gmRunPerk(R) {
  const good = Math.random() < (gmRunHas(R, 'foot') ? 0.6 : 0.5), k = pick(Object.keys(GM_PERKS).filter(x => GM_PERKS[x][3] === good));
  R.perks.push(k);
  if (k === 'vital') { R.max += 5; R.hp += 5; gmRunCap(R); }
  if (k === 'frail') { R.max = Math.max(6, R.max - 4); R.hp = Math.max(1, Math.min(R.hp, R.max)); }
  const [ico, name, what] = GM_PERKS[k];
  return { k: 'perk', title: '👑 boss perk', ico, name, what, rar: good ? 'rare' : 'bad', good };
}
const GM_CURSE_TRAIT = { dark: 'fog', mask: 'mimic', thorn: 'thorns' };
const GM_ROOMS = {
  treasure: ['🎁', 'Treasure room'], devil: ['😈', 'Devil deal'], angel: ['👼', 'Angel room'], pill: ['💊', 'A pill on the floor'],
  chest: ['📦', 'A chest'], curse: ['🕸️', 'Curse room'], trap: ['🪤', 'Spike trap'], fire: ['🏕️', 'Campfire'], slot: ['🎰', 'Slot machine'], god: ['🌱', '???'],
};
const gmHas = (D, r) => !!(D && D.relics && D.relics.includes(r));
const gmRunHas = (R, r) => !!(R && R.relics && R.relics.includes(r));
const gmRunState = () => { const C = gmState(); return C.run || null; };
// the strata: every 5 floors the dungeon changes. its own look, weather, monsters, element and music
const GM_STRATA = [
  { id: 'ice', ico: '❄️', name: 'Frozen Caves', fx: 'snow', el: 'ice', hue: 200, style: 'chip', places: ['Icicle Hall', 'Frost Tunnel', 'Glacier Vault', 'Frozen Pipe'],
    foes: [['Frost Bit', '🥶'], ['Ice Daemon', '🧊'], ['Snow Zombie Process', '⛄']], boss: ['The Frozen Kernel', '🏔️'] },
  { id: 'water', ico: '🌊', name: 'Sunken Halls', fx: 'bubbles', el: 'ice', hue: 188, style: 'surf', places: ['Drowned Repo', 'Stream Pool', 'Buffer Lagoon', 'Leaky Pipe'],
    foes: [['Stash Squid', '🦑'], ['Merge Crab', '🦀'], ['Pipe Eel', '🐍']], boss: ['Memory Leak Kraken', '🐙'] },
  { id: 'earth', ico: '🪨', name: 'Deep Earth', fx: 'dust', el: 'shock', hue: 32, style: 'western', places: ['Bedrock Shaft', 'Inode Mine', 'Sediment Stack', 'Fossil Archive'],
    foes: [['Rock Golem', '🗿'], ['Bit Rot Mole', '🦔'], ['Core Dump Worm', '🪱']], boss: ['Kernel Panic Golem', '⛰️'] },
  { id: 'wood', ico: '🌳', name: 'Root Forest', fx: 'leaves', el: 'poison', hue: 115, style: 'forest', places: ['Tree Walk', 'Root Hollow', 'Branch Thicket', 'Symlink Grove'],
    foes: [['Symlink Spider', '🕷️'], ['Bit Rot Beetle', '🪲'], ['Branch Ent', '🌲']], boss: ['The Orphan Branch', '🌳'] },
  { id: 'fire', ico: '🔥', name: 'Magma Core', fx: 'embers', el: 'fire', hue: 12, style: 'western', places: ['Lava Loop', 'Fork Furnace', 'Ember Heap', 'Burnt CPU'],
    foes: [['Fork Bomb', '💣'], ['Rebase Raptor', '🦖'], ['Overclock Imp', '😈']], boss: ['Heap Corruption Titan', '👹'] },
  { id: 'storm', ico: '⚡', name: 'Storm Forge', fx: 'storm', el: 'shock', hue: 50, style: 'funk', places: ['Packet Storm', 'Signal Tower', 'Thunder Socket', 'Iron Forge'],
    foes: [['Packet Storm', '🌩️'], ['Race Condition Wraith', '🌀'], ['Sudo Golem', '🤖']], boss: ['The Root Kit', '🦹'] },
  { id: 'toxic', ico: '☠️', name: 'Toxic Abyss', fx: 'spores', el: 'poison', hue: 85, style: 'dark', places: ['Spore Swamp', 'Dangling Pointer Bog', 'Venom Cache', 'Rotten Heap'],
    foes: [['Segfault Slime', '🦠'], ['Zombie Process', '🧟'], ['Undefined Behaviour', '🍄']], boss: ['Merge Conflict Hydra', '🐉'] },
  { id: 'void', ico: '🌌', name: 'The Void', fx: 'stars', el: 'void', hue: 270, style: 'ambient', places: ['Null Expanse', 'Heap Abyss', 'Signal Rift', 'Kernel Void'],
    foes: [['Kernel Specter', '👾'], ['The Void Eye', '👁️'], ['Infinite Loop Serpent', '🐉']], boss: ['Detached HEAD Lich', '💀'] },
  { id: 'core', ico: '🌀', name: 'The Machine Heart', fx: 'matrix', el: 'void', hue: 320, style: 'dark', places: ['/dev/null', 'Ring 0', 'The Scheduler', 'PID 1'],
    foes: [['Kernel Specter', '👾'], ['Rogue Daemon', '😈'], ['Fork Bomb', '💣']], boss: ['init itself', '☀️'] },
];
const gmStratum = f => GM_STRATA[Math.min(GM_STRATA.length - 1, Math.floor((Math.max(1, f) - 1) / 5))];
const gmWPick = w => { const ks = Object.keys(w).filter(k => w[k] > 0); return ks[gmPickW(ks, k => w[k])]; };
// old saves: the fields the new run needs
// max health has a ceiling (isaac stops at 12 hearts): an item that would go over it heals instead
const GM_HP_CAP = 36;
function gmRunCap(R) { if (R.max > GM_HP_CAP) R.max = GM_HP_CAP; if (R.hp > R.max) R.hp = R.max; }
function gmRunFix(R) {
  if (R.gold == null) R.gold = 15 + 8 * ((R.floor || 1) - 1);   // a run from before the purse
  if (R.danger == null) R.danger = 0;
  if (R.xp0 == null && typeof gmXp === 'function') R.xp0 = gmXp();   // where the figure stood when the run began
  if (R.best0 == null) { const B = gmState().runBest; R.best0 = B ? B.floor || 0 : 0; }
  gmRunCap(R);
  if (!Array.isArray(R.relics)) R.relics = [];
  R.relics = R.relics.filter(k => GM_RELICS[k]);
  if (!Array.isArray(R.curses)) R.curses = [];
  if (!Array.isArray(R.perks)) R.perks = [];
  if (!Array.isArray(R.forms)) R.forms = [];
  if (!Array.isArray(R.asked)) R.asked = [];
  if (typeof R.cycles !== 'number') R.cycles = 0;
  return R;
}

/* ------------------------------------------------------------------ questions: no repeats in a run */
// a versus question rests 40 questions, a card 15: then a chain or a versus may ask it again (once they came only
// once in a whole run, and a long run was nothing but "write the command")
function gmRunWasAsked(id) { const R = gmRunState(), C = gmState(); if (!R) return false; const vs = String(id).startsWith('vs:'), at = vs ? (R.askAt || {})[id] : (C.lastQ || {})[id]; return at != null && (C.qn || 0) - at < (vs ? 40 : 15); }
function gmRunAsk(id) { const R = gmRunState(); if (!R || !id) return; R.askAt = R.askAt || {}; R.askAt[id] = gmState().qn || 0; }
// cards nobody asked in this run yet; when there are none left the round starts over, shuffled
// the order is not plain random: due, new and weak cards come first (successive relearning), and how
// strongly depends on how you are doing. the aim is about 85% right (the eighty five percent rule):
// above 90% the weak cards come even more, under 75% the ones you know come back to give you air
// harder cards come deeper. how hard a card is: its section (basic, solid, advanced, pro) and how hard it is for
// you (the difficulty FSRS learned from your answers, and your "hard" tag). what counts is the rank in your own
// deck: floor 1 asks the easiest half, every floor opens about 7% more, from floor 8 on everything. so a few hard
// cards come deep down, and the more you have, the earlier the first of them start.
// never held back: cards in their learning steps, and a card you are about to forget (a hard card would
// otherwise never be reviewed if you often die early). the library asks everything
const GM_TIER_N = { common: 0, rare: 1, epic: 2, legendary: 3 };
function gmCardHard(c) {
  const m = typeof gmMem === 'function' ? gmMem(c.id) : null;
  const tier = (GM_TIER_N[gmRarity(c)] || 0) / 3, mine = m ? (m.d - 1) / 9 : 0.5;
  return tier * 0.65 + mine * 0.35 + ((gmState().hard || {})[c.id] ? 0.15 : 0);
}
const gmDepthShare = f => Math.min(1, 0.5 + (Math.max(1, f) - 1) * 0.07);
function gmDepthAllowed(R, all) {
  if (!R || (GM && GM.roomKind === 'library')) return null;
  const share = gmDepthShare(R.floor);
  if (share >= 1) return null;
  const ranked = all.slice().sort((a, b) => gmCardHard(a) - gmCardHard(b));
  const ok = new Set(ranked.slice(0, Math.ceil(ranked.length * share)).map(c => c.id));
  for (const c of all) if ((typeof gmLrnIs === 'function' && gmLrnIs(c.id)) || gmReady(c) >= 1.6 || (R.revenge || []).some(x => x.id === c.id)) ok.add(c.id);
  return ok;
}
function gmRunFresh(R, not) {
  if (not?.quiz) not = not.base;
  // the spacing decides (gmCardWeight): a card you just had is out, a card you know well comes rarely
  const all = gmLevelPool(null), C = gmState(), depth = gmDepthAllowed(R, all);
  // the whole deck takes turns: a card you had this run waits (a quarter of the deck), and every time it was asked
  // it gets rarer, so the same few due cards do not come again and again. learning and revenge cards have their own way
  const N = R.askN || {}, wait = Math.max(GM_QMIN, Math.min(30, Math.floor(all.length / 4)));
  let fresh = all.filter(c => c !== not && (C.qn || 0) - ((C.lastQ || {})[c.id] ?? -99) >= wait);
  if (fresh.length < 5) fresh = all.filter(c => c !== not && (C.qn || 0) - ((C.lastQ || {})[c.id] ?? -99) >= GM_QMIN);
  if (!fresh.length) fresh = all.filter(c => c !== not);
  const acc = gmRunAcc(R), k = acc == null ? 1 : acc > 0.85 ? 1.15 : acc < 0.72 ? 0.15 : acc < 0.8 ? 0.5 : 1;
  // weighted order without replacement: a random key per card, scaled by its weight (Efraimidis-Spirakis)
  // a card too hard for this floor almost never comes (not never: a little of everything keeps the deck alive)
  return fresh.map(c => [c, Math.pow(Math.random(), 1 / Math.max(0.0001, Math.pow(Math.max(0.05, gmCardWeight(c)), k) * Math.pow(0.4, Math.min(5, N[c.id] || 0)) * (typeof gmRestW === 'function' ? gmRestW(c) : 1) * (depth && !depth.has(c.id) ? 0.02 : 1) * (R.focus && c.deck === R.focus ? 3 : 1)))]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
// how you are doing: the last 20 answers of the run
const gmRunAcc = R => (R && R.win && R.win.length >= 6 ? R.win.reduce((a, b) => a + b, 0) / R.win.length : null);
function gmRunMark(R, right) { R.win = (R.win || []).concat(right ? 1 : 0).slice(-20); }
// called from duelNext in a run: the next question, never one you already answered
function gmRunDraw(D) {
  const c = gmRunDrawCard(D), R = gmRunState();
  if (R && c && c.id) { R.askN = R.askN || {}; R.askN[c.id] = (R.askN[c.id] || 0) + 1; }
  return c;
}
function gmRunDrawCard(D) {
  const R = gmRunState();
  if (!R) { if (!D.queue.length) D.queue = shuffle(D.pool.slice()); return D.queue.shift(); }
  gmRunFix(R);
  // a card you are learning whose gap is over comes first
  { const lc = typeof gmLrnDue === 'function' ? gmLrnDue(D) : null; if (lc) { D.queue = D.queue.filter(x => x !== lc); return lc; } }
  // a card from the queue only when its spacing allows it (revenge, new and wanted cards always)
  const C = gmState(), qn = C.qn || 0, live = c => (D.revengeLive && D.revengeLive.has(c.id)) || (D.freshLive && D.freshLive.has(c.id)) || c.id === D.wanted;
  D.queue = D.queue.filter(c => live(c) || qn - ((C.lastQ || {})[c.id] ?? -99) >= GM_QMIN);
  // small refills, so the order follows what you just answered
  if (!D.queue.length) D.queue = gmRunFresh(R, D.intent && D.intent.c).slice(0, 3);
  return D.queue.shift();
}

/* ------------------------------------------------------------------ items and curses */
function gmRunItem(R, tier) {
  const r = Math.random();
  const want = tier === 'epic' ? 'epic' : tier === 'big' ? (r < 0.4 ? 'epic' : 'rare') : r < 0.13 ? 'epic' : r < 0.48 ? 'rare' : 'common';
  const ok = k => k !== 'godseed' && gmRunUnlocked(k) && (GM_STACK.has(k) || !R.relics.includes(k));
  let cand = Object.keys(GM_RELICS).filter(k => ok(k) && GM_RELICS[k][3] === want);
  if (!cand.length) cand = Object.keys(GM_RELICS).filter(ok);
  return pick(cand);
}
// take an item: some do something right away
function gmRunGain(R, k) {
  R.relics.push(k);
  // at the ceiling a health item only heals a little
  const capped = R.max >= GM_HP_CAP;
  if (k === 'heart') { R.max += 6; R.hp = Math.min(R.max, R.hp + (capped ? 2 : 6)); }
  if (k === 'shroom') { R.max += 4; R.hp = Math.min(R.max, R.hp + (capped ? 1 : 4)); }
  if (k === 'glass') { R.max = Math.max(6, Math.round(R.max / 2)); R.hp = Math.min(R.hp, R.max); }
  if (k === 'godseed') { R.curses = []; R.max += 10; R.hp = R.max; const C = gmState(); C.godseeds = (C.godseeds || 0) + 1; }
  gmRunCap(R);
  return k;
}
function gmRunCurse(R) {
  if (gmRunHas(R, 'godseed')) return null;
  const free = Object.keys(GM_CURSES).filter(k => !R.curses.includes(k));
  if (!free.length) return null;
  const k = pick(free);
  R.curses.push(k);
  { const C = gmState(); C.cursesSeen = C.cursesSeen || {}; C.cursesSeen[k] = 1; }
  return k;
}
// the dungeon never takes your health, only your misses do: traps and bad luck cost coins
const gmHurtRun = (R, n) => { const c = Math.min(R.gold || 0, n * 6); R.gold = (R.gold || 0) - c; return c; };
const gmCursedRun = (R, k) => R.curses.includes(k) || (R.fc && R.fc.f === R.floor && R.fc.k === k);

/* ------------------------------------------------------------------ rooms: rolled for you, no choice */
// a room: { k, ico, title, name, what, rar } where rar is common / rare / epic / legendary / bad / curse
function gmRoom(R, k, big) {
  const [rIco, title] = GM_ROOMS[k];
  const item = (it, extra) => ({ k, title, ico: GM_RELICS[it][0], name: GM_RELICS[it][1], what: gmItemWhat(it) + (extra ? ' · ' + extra : ''), rar: GM_RELICS[it][3], good: true });
  const plain = (ico, name, what, rar, good) => ({ k, title, ico, name, what, rar, good });
  const curseOut = (c, extra) => plain(GM_CURSES[c][0], GM_CURSES[c][1], GM_CURSES[c][2] + (extra ? ' · ' + extra : ''), 'curse', false);
  const luck = gmRunHas(R, 'foot');
  if (k === 'god') {
    if (gmRunHas(R, 'godseed')) { R.hp = R.max; const a = gmRunGain(R, gmRunItem(R, 'epic')); return item(a, 'the seed grew a second fruit, full health'); }
    gmRunGain(R, 'godseed');
    return Object.assign(item('godseed'), { title: '🌱 the godseed' });
  }
  if (k === 'treasure') return item(gmRunGain(R, gmRunItem(R, big ? 'big' : null)));
  if (k === 'devil') {
    const it = gmRunGain(R, gmRunItem(R, 'epic'));
    if (R.max > 9) { R.max -= 3; R.hp = Math.min(R.hp, R.max); return item(it, 'paid with 3 max health'); }
    const n = gmHurtRun(R, 5);
    return item(it, 'paid with ' + n + ' 🪙');
  }
  if (k === 'angel') {
    if (Math.random() < 0.3) { R.hp = R.max; const c = R.curses.length ? R.curses.splice(rand(R.curses.length), 1)[0] : null; return plain('✨', 'Holy light', 'full health' + (c ? ', ' + GM_CURSES[c][1] + ' lifted' : ''), 'rare', true); }
    return item(gmRunGain(R, gmRunItem(R, 'big')), 'a gift, free');
  }
  if (k === 'pill') {
    const good = Math.random() < (luck ? 0.72 : 0.5);
    if (good) {
      const p = pick(['full', 'up', 'purity', 'sharp', 'gold']);
      if (p === 'full') { R.hp = R.max; return plain('💊', 'Full health', 'healed to ' + R.max, 'common', true); }
      if (p === 'up') { R.max += 3; R.hp += 3; gmRunCap(R); return plain('💊', 'Health up', '+3 max health', 'common', true); }
      if (p === 'purity' && R.curses.length) { const c = R.curses.splice(rand(R.curses.length), 1)[0]; return plain('💊', 'Purity', GM_CURSES[c][1] + ' is gone', 'rare', true); }
      if (p === 'sharp') { gmRunGain(R, 'whet'); return plain('💊', 'Sharp', 'a free whetstone: +1 damage', 'common', true); }
      const n = 30 + rand(30);
      gmRunPay(n);
      return plain('💊', 'Gold rush', '+' + n + ' 🪙', 'common', true);
    }
    const p = pick(['hurt', 'down', 'amnesia', 'curse', 'trip']);
    if (p === 'hurt') { const n = gmHurtRun(R, 3); return plain('💊', 'Bad trip', 'you wake up without ' + n + ' 🪙', 'bad', false); }
    if (p === 'down' && R.max > 8) { R.max -= 3; R.hp = Math.min(R.hp, R.max); return plain('💊', 'Health down', '−3 max health', 'bad', false); }
    const lose = R.relics.filter(x => x !== 'godseed');
    if (p === 'amnesia' && lose.length) { const x = pick(lose); R.relics.splice(R.relics.indexOf(x), 1); return plain('💊', 'Amnesia', 'you forgot ' + GM_RELICS[x][0] + ' ' + GM_RELICS[x][1], 'bad', false); }
    if (p === 'curse') { const c = gmRunCurse(R); if (c) return curseOut(c, 'from a pill'); }
    R.nextHp = 2;
    return plain('💊', 'Paranoia', 'the next monster has double health', 'bad', false);
  }
  if (k === 'chest') {
    if (Math.random() < (luck ? 0.18 : 0.35)) {
      const n = gmHurtRun(R, 3);
      const c = Math.random() < 0.5 ? gmRunCurse(R) : null;
      return plain('👄', 'Mimic!', 'the chest ate your purse: −' + n + ' 🪙' + (c ? ' and left ' + GM_CURSES[c][0] + ' ' + GM_CURSES[c][1] : ''), 'bad', false);
    }
    const n = 10 + rand(16);
    gmRunPay(n);
    return item(gmRunGain(R, gmRunItem(R, null)), '+' + n + ' 🪙');
  }
  if (k === 'curse') {
    const c = gmRunCurse(R);
    const it = Math.random() < 0.4 ? gmRunGain(R, gmRunItem(R, 'big')) : null;
    if (!c) { const n = gmHurtRun(R, 3); return it ? item(it, 'it cost ' + n + ' 🪙') : plain('🕸️', 'Cursed ground', '−' + n + ' 🪙', 'bad', false); }
    return curseOut(c, it ? 'but you got ' + GM_RELICS[it][0] + ' ' + GM_RELICS[it][1] : '');
  }
  if (k === 'slot') return gmRoomSlot(R);
  if (k === 'trap') { const n = gmHurtRun(R, 2 + rand(2 + Math.floor(R.floor / 5))); return plain(rIco, 'Spikes', 'your purse got caught: −' + n + ' 🪙', 'bad', false); }
  // campfire
  const n = Math.ceil(R.max * (gmCursedRun(R, 'broken') ? 0.15 : 0.3));
  R.hp = Math.min(R.max, R.hp + n);
  return plain(rIco, 'Rest', '+' + n + ' health', 'common', true);
}
// what comes after a floor: one room, a boss always drops an item first; the godseed is 1 in about 80
function gmRunRoll(R, spec, earned) {
  const out = [], big = spec.boss || spec.elite, low = R.hp < R.max * 0.4, e = earned || 0;
  // luck you earned by writing (and betting right) makes good rooms likelier and bad ones rarer
  const luck = (gmRunHas(R, 'foot') ? 0.5 : 1) * Math.max(0.3, 1 - e * 0.035), good = 1 + e * 0.05;
  if (spec.boss) { for (let i = 0; i < 3; i++) out.push(gmRunPerk(R)); out.push(gmRoom(R, 'treasure', true)); }
  if (Math.random() < 0.012 * (1 + e * 0.08)) { out.push(gmRoom(R, 'god')); return out; }
  const mapped = !!R.map;   // the floor map has a treasure room already: the room after it rarely brings another item
  const w = { treasure: 28 * good * (mapped ? 0.2 : 1), pill: 16, chest: 12 * good * (mapped ? 0.5 : 1), curse: (9 + Math.min(10, R.floor * 0.5)) * luck, trap: (8 + Math.min(8, R.floor * 0.4)) * luck,
    devil: 5 + (big ? 10 : 0), angel: (3 + (spec.boss ? 6 : 0)) * good, fire: 6 + (low ? 14 : 0), slot: 9 * good };
  out.push(gmRoom(R, gmWPick(w), big));
  if (gmForm(R, 'gamb')) out.push(gmRoom(R, gmWPick(w), big));
  return out.concat(gmRunForms(R));
}

/* ------------------------------------------------------------------ starting, floors, the end */
function gmRunStart(chosen) {
  const C = gmState();
  if (C.intro.length < 6) { toast('get a few more cards first: the descent needs at least 6'); return; }
  // first pick who you are (48-lobby.js): three heroes, or the dice
  if (typeof chosen !== 'string' && chosen !== null) { if (typeof gmHeroPick === 'function') { gmHeroPick(k => gmRunStart(k)); return; } chosen = null; }
  const R = C.run = { floor: 1, hp: 20, max: 20, relics: [], curses: [], asked: [], cycles: 0, score: 0, seed: Date.now() % 100000, kills: 0, phoenix: false, gold: 5 };
  // the pact you chose (hades' heat) and the mirror you bought with what you learned
  const mir = C.mirror || {};
  R.pact = Object.assign({}, C.runPact || {});
  R.heat = gmHeat(R.pact);
  R.max = R.hp = 20 + 3 * (mir.vigor || 0) - (R.pact.frail ? 6 : 0);
  R.defy = mir.defy || 0;
  R.revenge = [];
  // the focus you chose in the hero pick: its cards come about twice as often (cards you know well stay rare: spacing first)
  R.focus = C.runFocus && GM_DECKS.includes(C.runFocus) ? C.runFocus : null;
  // like a new character: you start with something random, and once in a while with the seed itself
  if (Math.random() < 0.005) { gmRunGain(R, 'godseed'); R.startMsg = '🌱 you were born with the GODSEED'; }
  else { const k = gmRunGain(R, gmRunItem(R, null)); R.startMsg = 'you start with ' + GM_RELICS[k][0] + ' ' + GM_RELICS[k][1]; }
  if (typeof gmVarHero === 'function') gmVarHero(R, false, chosen);
  // the first run of the day: one item more (come back tomorrow)
  if (typeof gmDayRec === 'function') { const T = gmDayRec(); if (!T.runs) { const k = gmRunGain(R, gmRunItem(R, null)); R.startMsg = (R.startMsg ? R.startMsg + ' · ' : '') + '🌅 first run today: +' + GM_RELICS[k][0] + ' ' + GM_RELICS[k][1]; } T.runs++; }
  const back = gmRunReturn();
  if (back) R.startMsg = (R.startMsg ? R.startMsg + ' · ' : '') + '📦 ' + back + ' card' + (back > 1 ? 's' : '') + ' you knew came back from the pack';
  gmSave();
  gmRunLibrary(R, 1, gmRunFloor);
}
// a floor is a map of rooms now (44-map.js): this is one fight in it. kind 'main': the guardian room (the floor's
// big fight, elite or boss on floors 5 and 10); 'room': a smaller fight; 'library': the bookworm and your due cards
function gmRunFloor() {
  if (typeof gmMapFloor === 'function') { gmMapFloor(); return; }
  gmRunFight('main');
}
function gmRunFight(kind) {
  kind = kind || 'main';
  const room = kind !== 'main';
  const C = gmState(), R = C.run;
  if (!R) return;
  gmRunFix(R);
  const f = R.floor, boss = !room && f % 10 === 0, elite = !room && !boss && f % 5 === 0, god = gmRunHas(R, 'godseed');
  let msg = R.startMsg || null;
  R.startMsg = null;
  // the chaos die: once a floor, maybe one of your items turns into another
  if (gmRunHas(R, 'dice') && R.diceAt !== f) {
    R.diceAt = f;
    const can = R.relics.map((k, i) => [k, i]).filter(([k]) => k !== 'dice' && k !== 'godseed');
    if (can.length && Math.random() < 0.5) { const [from, i] = pick(can), to = gmRunItem(R, Math.random() < 0.3 ? 'big' : null); R.relics.splice(i, 1); gmRunGain(R, to); msg = '🎲 ' + GM_RELICS[from][0] + ' became ' + GM_RELICS[to][0] + ' ' + GM_RELICS[to][1]; }
  }
  // a floor curse: deeper floors are cursed more often (only for this floor)
  if (!R.fc || R.fc.f !== f) {
    R.fc = null;
    const free = Object.keys(GM_CURSES).filter(k => !R.curses.includes(k));
    if (!god && free.length && Math.random() < Math.min(0.4, 0.06 + f * 0.015)) R.fc = { f, k: pick(free) };
  }
  const cursed = R.curses.concat(R.fc && R.fc.f === f ? [R.fc.k] : []);
  // the depth decides how hard the questions are (not the level map: the descent stands on its own)
  const ch = Math.max(1, Math.min(10, 1 + Math.floor(f / 3)));
  const base = gmSpec(Math.max(2, (ch - 1) * 10 + 2));
  const spec = Object.assign({}, base, { kind: boss ? 'boss' : elite ? 'elite' : 'duel', boss, elite, hard: elite, legendary: false, ch, chal: Math.min(5, 0.6 + f * 0.22), L: 5000 + f });
  GM = { L: C.top, spec, kind: 'duel', mech: 'duel', phase: 'play', res: {}, missed: [], crowns: 0, shield: false, continued: 0, run: true, flow: 0, freeHint: 0 };
  GM.info = gmLevelInfo((ch - 1) * 10 + pick([2, 3, 5, 9]));
  if (GM.info.mod === 'draft' || GM.info.mod === 'swarm' || GM.info.mod === 'goblin') GM.info = Object.assign({}, GM.info, { mod: null });
  // the stratum of this floor: its monsters, element and place
  const st = gmStratum(f);
  GM.strat = st;
  GM.info = Object.assign({}, GM.info, { el: st.el, foe: boss || elite ? st.boss : st.foes[Math.floor(Math.random() * st.foes.length)], bio: Object.assign({}, GM.info.bio, { fx: st.fx, style: st.style }), name: pick(st.places) + (boss ? ' · boss' : '') });
  if (f > 1 && (f - 1) % 5 === 0 && !msg) msg = st.ico + ' FLOOR ' + f + ': you reach ' + st.name.toUpperCase();
  // monsters are tough: health rolls, curses and pills make it worse
  // champions (isaac style): a stronger version of the monster, more often the deeper you go
  const champ = !boss && Math.random() < Math.min(0.35, 0.05 + f * 0.012);
  let hp = (10 + f * 3 + Math.max(0, f - 10) * 1.5 + (elite ? 12 : 0) + (boss ? 30 + f * 2 : 0)) * (0.85 + Math.random() * 0.4);
  if (champ) hp *= 1.4;
  hp *= Math.pow(0.9, gmPerkN(R, 'prey')) * Math.pow(1.15, gmPerkN(R, 'tough'));
  if (cursed.includes('wall')) hp *= 1.4;
  if (R.nextHp && !room) hp *= R.nextHp;
  hp = Math.round(hp);
  if (room) hp = Math.max(4, Math.round(hp * (kind === 'library' ? 0.3 : 0.45)));
  // misses hurt, and more every floor
  const atk = 2 + Math.floor(f / 4) + Math.floor(Math.max(0, f - 6) / 3) + (elite ? 1 : 0) + (boss ? 3 : 0) + (champ ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0) + Math.ceil((R.danger || 0) * 0.5);
  GM.D = duelMake(spec, { hp, waves: 1, info: GM.info, atk, name: boss ? null : undefined, cards: gmRunFresh(R).slice(0, 10) });
  const D = GM.D;
  if (champ) D.enemy.name = '⭐ champion ' + D.enemy.name;
  if (R.cycled) { R.cycled = false; msg = '🔁 every question answered: they all come back, shuffled'; }
  // traits: more of them the deeper you go, plus the ones your curses bring
  const nT = boss ? 2 + (f >= 20 ? 1 : 0) : elite ? 2 : f >= 3 && Math.random() < Math.min(0.75, 0.3 + f * 0.025) ? 1 + (Math.random() < f * 0.015 ? 1 : 0) : 0;
  D.traits = [...new Set(shuffle(Object.keys(GM_TRAITS)).slice(0, nT).concat(cursed.map(c => GM_CURSE_TRAIT[c]).filter(Boolean)))];
  if (room) D.traits = D.traits.slice(0, kind === 'library' ? 0 : 1);
  if (D.traits.includes('mimic')) D.handN = Math.min(8, D.handN + 1);
  D.relics = R.relics.slice();
  D.cursed = cursed;
  D.me.max = R.max;
  D.me.hp = R.hp;
  D.hpMark = null; D.healed = 0;
  D.odMax = (gmHas(D, 'battery') ? 4 : GM_OD) + (cursed.includes('slow') ? 2 : 0);
  if (gmHas(D, 'eagle')) D.critAt = 2;
  // the shield and the second wind hold once a floor (a room is only four questions: once a fight was nearly every miss)
  const guardF = R.guardF !== f; R.guardF = f;
  if (gmHas(D, 'aegis') && guardF) GM.shield = true;
  D.capFrac = boss ? 0.15 : elite ? 0.25 : f >= 10 ? 0.25 : 0.34;
  // the monster attacks on its own every few turns (faster deeper down), and grows impatient
  D.every = boss ? 2 : Math.max(2, 5 - Math.floor(f / 7) + gmPerkN(R, 'calm') - gmPerkN(R, 'rush'));
  D.impatient = boss ? 5 : 8;
  // the wrong answers look more and more like the right one
  D.close = f >= 4;
  const acc = gmRunAcc(R);
  D.extraTraps = Math.max(0, (f >= 12 ? 2 : f >= 5 ? 1 : 0) + (acc == null ? 0 : acc > 0.9 ? 1 : acc < 0.72 ? -1 : 0));
  D.luck = 0;
  D.handN = Math.min(8, D.handN + D.extraTraps);
  duelFillHand(D, spec);
  D.dodge = god ? 0 : Math.min(0.18, 0.05 + f * 0.006);
  D.run = { first: true, missFree: gmHas(D, 'second') && guardF, keepCombo: gmHas(D, 'hourglass'), rights: 0 };
  D.feverN = 0;
  const tw = room ? null : gmRunTwists(R, D, spec, f);
  if (tw) msg = tw;
  const mir = C.mirror || {};
  D.luck = 2 * (mir.lucky || 0);
  // a room is short: from floor 4 the monster strikes early (the first floors stay gentle, like isaac's basement)
  if (room) D.every = f >= 4 ? Math.max(2, D.every - 1) : D.every + 1;
  if (kind === 'library') { D.every = 0; D.enemy.name = 'the Bookworm'; D.enemy.ico = '🐛'; D.enemy.atk = Math.max(1, D.enemy.atk - 2); msg = '📚 THE LIBRARY: the bookworm guards an item. it asks the cards you are about to forget'; }
  if (gmRunPactOn('swift')) D.every = Math.max(2, D.every - 1);
  if (gmRunPactOn('dark') && !D.traits.includes('fog')) D.traits.push('fog');
  if (gmRunPactOn('tough')) D.enemy.max = D.enemy.hp = Math.round(D.enemy.hp * 1.25);
  // the cards you just read in the library: early on this floor, from memory
  if (R.fresh && R.fresh.length) { const fr = R.fresh.map(gmCard).filter(Boolean); D.freshLive = new Set(fr.map(c => c.id)); fr.forEach((c, i) => { D.queue = D.queue.filter(x => x !== c); D.queue.splice(Math.min(2 + i * 2, D.queue.length), 0, c); }); R.fresh = null; }
  // revenge: what you missed comes back a few floors later, until you get it right
  const due = (R.revenge || []).filter(x => x.at <= f).slice(0, 2).map(x => gmCard(x.id)).filter(Boolean);
  if (due.length) { D.revengeLive = new Set(due.map(c => c.id)); due.forEach((c, i) => { D.queue = D.queue.filter(x => x !== c); D.queue.splice(Math.min(2 + i * 2, D.queue.length), 0, c); }); }
  // a message on the ground, from your own past mistakes (or from someone very unhelpful)
  if (Math.random() < 0.45) D.msg = gmRunMessage(C);
  // spirit ashes: at elites and bosses the cards you mastered fight with you
  if (boss || elite) { const m = gmLevelPool(null).filter(c => gmBox(c) >= 4).length; if (m >= 3) { D.spirit = Math.min(5, 1 + Math.floor(m / 8)); D.spiritN = m; } }
  if (typeof gmVarFloor === 'function') { const rm = gmVarFloor(R, D, f, boss, elite); if (rm) msg = msg ? msg + '  ·  ' + rm : rm; }
  D.banner = msg || (R.fc && R.fc.f === f ? GM_CURSES[R.fc.k][0] + ' FLOOR ' + f + ': ' + GM_CURSES[R.fc.k][1] : boss ? '👑 FLOOR ' + f + ': BOSS' : elite ? '🔥 FLOOR ' + f + ': ELITE' : '⛏️ FLOOR ' + f);
  gmScreen = 'play';
  if (view !== 'levels') showView('levels');
  GM.snd = gmLevelSound(7000 + f * 37 + (R.seed % 50));
  if (GM.strat && typeof GR_STYLES !== 'undefined' && GR_STYLES[GM.strat.style]) GM.snd.style = GM.strat.style;
  GR.piece = Belle.another(GR.piece);
  grooveStart(GM.snd.style, boss, GM.snd.mod, true);
  grooveSet(1);
  GM.roomKind = kind;
  gmStartSound();
  renderLevels();
  // the floor itself was shown on the map; a guardian gets its VS screen
  if (!room && (boss || elite) && typeof gmFlowTransition === 'function') { R.shownF = null; gmFlowTransition(R, f, boss, elite, GM.D); }
}
function gmRunEnd(g, won) {
  const C = gmState(), R = C.run;
  if (!R) return;
  gmRunFix(R);
  R.hp = Math.max(0, g.D.me.hp);
  R.wait = null;
  const st = C.runStats = C.runStats || {};
  const twist = [];
  if (won) {
    if (g.spec.boss) st.bosses = (st.bosses || 0) + 1;
    gmRunLearnItems(R);
    gmRunUnlockCheck(R, g, { won: true });
    // the nemesis is down: you get one of the items it took from you
    if (GM.nemesis && C.nemesis) {
      const back = (C.nemesis.items || []).filter(k => GM_RELICS[k] && k !== 'godseed' && gmRunUnlocked(k) && (GM_STACK.has(k) || !R.relics.includes(k)));
      const it = back.length ? gmRunGain(R, pick(back)) : null;
      R.score += 1000;
      const runes = C.nemesis.runes || 0;
      C.coins += runes;
      twist.push({ k: 'nemesis', title: '👻 nemesis slain', ico: it ? GM_RELICS[it][0] : '🪦', name: 'Revenge', what: (it ? 'you got your ' + GM_RELICS[it][1] + ' back' : 'it had nothing left') + (runes ? ' and your ' + runes + ' 🪙' : '') + ' · +1000 score', rar: 'epic', good: true });
      C.nemesis = null;
    }
    // the thief: caught, or gone with your item
    if (GM.thief && R.stolen) {
      const k = R.stolen;
      R.stolen = null; R.stolenAt = null;
      if (g.escaped) twist.push({ k: 'thief', title: '🦝 the thief', ico: GM_RELICS[k][0], name: 'Gone', what: 'it got away with your ' + GM_RELICS[k][1] + '. rude', rar: 'bad', good: false });
      else { R.relics.push(k); gmRunPay(30); twist.push({ k: 'thief', title: '🦝 the thief', ico: GM_RELICS[k][0], name: 'Caught!', what: 'your ' + GM_RELICS[k][1] + ' is back, and +30 🪙 from its pockets', rar: 'rare', good: true }); }
    }
    if (g.D.loot) gmRunPay(g.D.loot);
    if (gmForm(R, 'vamp')) R.hp = Math.min(R.max, R.hp + 4);
    R.kills++;
    // the dungeon adapts: a floor without trouble makes it more dangerous, a hard one gives you air
    { const a = gmRunAcc(R), hpf = R.hp / R.max; if (R.danger == null) R.danger = 0;
      if (R.floor >= 3 && (a == null || a >= 0.88) && hpf >= 0.6) R.danger = Math.min(12, R.danger + 1); else if (hpf < 0.35 || (a != null && a < 0.75)) R.danger = Math.max(0, R.danger - 1); }
    if (typeof gmQuest === 'function') gmQuest('floor', 1);
    if (typeof gmXpAdd === 'function') gmXpAdd(g.spec.boss ? 40 : g.spec.elite ? 20 : 10);
    R.floor++;
    if (!gmCursedRun(R, 'broken')) R.hp = Math.min(R.max, R.hp + 2);
    R.nextHp = null;
    const bonus = 50 * (R.floor - 1) * (g.spec.boss ? 3 : g.spec.elite ? 2 : 1);
    R.score += bonus;
    g.runBonus = bonus;
    g.coins = Math.round((8 + R.floor * 2) * (R.relics.includes('midas') ? 1.5 : 1) * (typeof gmVarCoins === 'function' ? gmVarCoins(R, g.D) : 1));
    gmRunPay(g.coins);
    g.luck = g.D.luck || 0;
    g.runRooms = twist.concat(gmRunRoll(R, g.spec, g.luck));
    // floor 10 cleared: a trophy card on a pedestal (43-flow.js)
    if (R.floor - 1 === 10 && typeof gmTrophyOffer === 'function') { const tc = gmTrophyOffer(R); if (tc) { g.trophy = tc.id; g.runRooms.unshift({ k: 'trophy', title: '📜 trophy card', ico: '📜', name: tc.keys, what: 'a new card. the first time it comes: right and it is yours, wrong and it is gone', rar: 'legendary', good: true }); } }
    for (const k of g.unlocked || []) g.runRooms.push({ k: 'unlock', title: '🔓 unlocked', ico: GM_RELICS[k][0], name: GM_RELICS[k][1], what: 'now in the pool. you did: ' + GM_UNLOCKS[k], rar: 'epic', good: true });
    g.unlocked = [];
    // a monster can drop the seed too, very rarely
    if (!gmRunHas(R, 'godseed') && !g.runRooms.some(r => r.k === 'god') && Math.random() < 0.004) g.runRooms.push(gmRoom(R, 'god'));
    g.runShown = 0;
    if ((R.floor - 1) % 5 === 0 && typeof gmAddGold === 'function') { gmAddGold(1); g.gold = 1; }
    sfx('win');
    gmJingle(true);
    setTimeout(() => gmRunReveal(g), 900);
  } else {
    // the run is over: the record, the coins and packs of the depth
    const floor = R.floor, score = R.score;
    gmRunLearnItems(R);
    gmRunUnlockCheck(R, g, { dead: true });
    g.epitaph = gmEpitaph(g.D, floor);
    // whatever killed you becomes your nemesis (or gets stronger, if it already was)
    const n = g.D.note, want = n && n.want;
    const lv = GM.nemesis && C.nemesis ? (C.nemesis.lv || 1) + 1 : 1;
    C.nemesis = { floor, lv, name: String(g.D.enemy.name).replace(/^👻 |^⭐ champion | \(nemesis.*\)$/g, ''), ico: g.D.enemy.ico, id: want && !want.vs && !want.trap ? want.id : null, keys: want ? want.keys : null, items: R.relics.filter(k => k !== 'godseed'), runes: g.runes };
    g.nemesisNew = C.nemesis;
    C.runBest = C.runBest || { floor: 0, score: 0 };
    g.newFloor = floor > C.runBest.floor;
    g.newScore = score > C.runBest.score;
    C.runBest.floor = Math.max(C.runBest.floor, floor);
    C.runBest.score = Math.max(C.runBest.score, score);
    C.lastRun = { floor, hero: R.hero || null, rlv: R.rlv || 1, at: Date.now() };
    { const S = R.subj || {}, ks = Object.keys(S).filter(k => S[k][1] >= 3); if (ks.length >= 2) { ks.sort((a, b) => S[a][0] / S[a][1] - S[b][0] / S[b][1]); if (S[ks[0]][0] / S[ks[0]][1] < 0.85) C.lastRun.weak = ks[0]; } }
    if (R.hero) { C.heroBest = C.heroBest || {}; C.heroBest[R.hero] = Math.max(C.heroBest[R.hero] || 0, floor); }
    C.runs = (C.runs || 0) + 1;
    // like souls: half of what you earned stays with your nemesis until you take it back
    const earned = Math.round(score / 20 * (1 + (R.heat || 0) * 0.1)) + floor * 5;
    g.runes = Math.floor(earned / 2);
    g.pennies = R.gold || 0;
    g.coins = earned - g.runes + g.pennies;
    C.coins += g.coins;
    // insight: the mirror's currency, earned only by learning
    const rp = R.rep || { ups: [], written: 0 };
    g.insight = rp.ups.length + Math.floor(rp.written / 10) + (rp.fixed || 0) + 3 * Math.floor((floor - 1) / 10);
    C.insight = (C.insight || 0) + g.insight;
    g.heat = R.heat || 0;
    C.runHeat = C.runHeat || {};
    g.newHeat = floor > (C.runHeat[g.heat] || 0);
    C.runHeat[g.heat] = Math.max(C.runHeat[g.heat] || 0, floor);
    g.packs = [];
    if (floor >= 5) g.packs.push('silver');
    if (floor >= 10) g.packs.push('gold');
    if (floor >= 20) g.packs.push('icon');
    if (g.heat >= 5 && floor >= 5) g.packs.push('silver');
    if (g.heat >= 10 && floor >= 8) g.packs.push('gold');
    for (const p of g.packs) C.packs[p] = (C.packs[p] || 0) + 1;
    g.rep = R.rep || null;
    if (g.rep) g.rep.newCards = R.learnedNew || 0;
    C.runLog = (C.runLog || []).concat({ at: Date.now(), floor, score, heat: R.heat || 0, killer: String(g.D.enemy.name || ''), ep: g.epitaph ? g.epitaph.line : '', items: R.relics.length, god: R.relics.includes('godseed'), hero: R.hero || null, rlv: R.rlv || 1, focus: R.focus || null }).slice(-20);
    g.runDone = { floor, score, subj: R.subj || {}, rlv: R.rlv || 1, xp0: R.xp0, best0: R.best0, relics: R.relics.slice(), curses: R.curses.slice(), perks: (R.perks || []).slice(), forms: (R.forms || []).slice() };
    C.run = null;
    if (typeof gmTrophy === 'function') { gmTrophy('runFloor', floor); }
    sfx('lose');
    gmJingle(false);
  }
}
// the rooms turn over one by one
function gmRunReveal(g) {
  if (GM !== g || !g.runRooms || g.runShown >= g.runRooms.length) return;
  const r = g.runRooms[g.runShown++];
  if (r.rar === 'legendary') { gmRelicSound('epic'); setTimeout(() => gmRelicSound('epic'), 350); }
  else if (r.good) gmRelicSound(r.rar === 'bad' || r.rar === 'curse' ? 'common' : r.rar);
  else { sfx('miss'); if (typeof gmTrapSound === 'function') gmTrapSound(); }
  renderLevels();
  if (g.runShown < g.runRooms.length) setTimeout(() => gmRunReveal(g), 900);
}
// on to the next floor (enter, or the button): shows everything first if you are faster than the cards
function gmRunDescend() {
  const g = GM;
  if (!g || !g.runRooms) return;
  if (g.runShown < g.runRooms.length) { g.runShown = g.runRooms.length; renderLevels(); return; }
  g.runRooms = null;
  gmSave();
  // the trophy card: guess it, read it, then down
  const tc = g.trophy && gmCard(g.trophy), R = gmRunState();
  if (tc && typeof gmTrophyTake === 'function') { R.newAt = R.floor; g.trophy = null; gmTrophyTake(R, tc, gmRunFloor); return; }
  // A fixed interval, independent of response time.
  if (R && R.floor - (R.newAt || 1) >= GM_FLOOR_INTERVAL && !gmDayBlock() && (gmNewRoom() > 0 || gmState().pending.length)) { R.newAt = R.floor; gmRunLibrary(R, 1, gmRunFloor); return; }
  gmRunFloor();
}
// a run in the background: the map shows it to continue
function gmRunContinue() { if (gmRunState()) gmRunFloor(); }

/* ------------------------------------------------------------------ relics and luck in a fight */
// called from duelPlay for a right card: returns the new damage and adds chips / mult
function gmRelicHit(D, dmg, ctx) {
  if (!D.relics) return dmg;
  const R = D.run, n = k => D.relics.filter(r => r === k).length, cursed = D.cursed || [];
  R.rights++;
  if (D.combo >= 4 && D.combo % 4 === 0 && D.charge) D.charge--;   // a streak cools it down
  const RR = gmRunState();
  dmg += n('whet') + n('shroom') + gmPerkN(RR, 'sharp') - gmPerkN(RR, 'dull');
  if (gmPerkN(RR, 'scribe') && typeof duelTyping === 'function' && duelTyping(D)) dmg *= 1 + 0.5 * gmPerkN(RR, 'scribe');
  if (gmHas(D, 'pact')) dmg += cursed.length;
  const wrote = typeof duelTyping === 'function' && duelTyping(D);
  if (gmHas(D, 'brain') && wrote) dmg += 2;
  if (gmHas(D, 'opener') && R.first) dmg *= 3;
  if (gmHas(D, 'chainz') && (ctx.it.k === 'chain' || ctx.it.k === 'vs')) dmg *= 2;
  if (gmHas(D, 'lucky') && Math.random() < 0.25) { dmg += 3; D.luckyHit = true; }
  if (gmHas(D, 'glass')) dmg *= 2;
  if (D.fever) dmg *= 1.5;
  if (typeof gmVarHit === 'function') dmg = gmVarHit(D, dmg, ctx);
  if (ctx.conf === 'sure' && typeof duelTyping === 'function' && duelTyping(D)) dmg *= 2;
  if (gmForm(RR, 'prof') && typeof duelTyping === 'function' && duelTyping(D)) dmg += 1;
  // the roll: every hit is a little different, under the chaos curse a lot
  const roll = cursed.includes('chaos') ? 0.3 + Math.random() * 1.5 : 0.65 + Math.random() * 0.7;
  dmg = Math.max(1, Math.round(dmg * roll));
  if (gmHas(D, 'godseed')) dmg *= 2;
  // no foe falls to one hit: a hit takes at most a third (elite a quarter, boss a fifth)
  const cap = Math.max(1, Math.ceil(D.enemy.max * (gmHas(D, 'godseed') ? 0.5 : D.capFrac || 0.34)));
  if (dmg > cap) dmg = cap;
  if (gmHas(D, 'reaper') && D.enemy.hp - dmg > 0 && D.enemy.hp - dmg <= D.enemy.max * 0.25) { dmg = D.enemy.hp; D.reaped = true; }
  if (gmHas(D, 'vamp') && wrote) { D.vampN = (D.vampN || 0) + 1; if (D.vampN % 3 === 0) D.me.hp = Math.min(D.me.max, D.me.hp + 1); }
  if (gmHas(D, 'regen') && R.rights % 5 === 0) D.me.hp = Math.min(D.me.max, D.me.hp + 1);
  if (gmHas(D, 'godseed')) D.me.hp = Math.min(D.me.max, D.me.hp + 1);
  if (!D.reaped && D.dodge && Math.random() < D.dodge) { dmg = 0; D.dodged = true; }
  D.reaped = false;
  R.first = false;
  return dmg;
}
// a miss: returns true if it costs nothing; spikes hurt the foe anyway; the hourglass keeps the combo
function gmRelicMiss(D) {
  if (!D.relics) return false;
  if (gmHas(D, 'spikes')) D.enemy.hp = Math.max(1, D.enemy.hp - 1);
  if (D.run.keepCombo) { D.run.keepCombo = false; D.keepCombo = true; }
  if (D.run.missFree) { D.run.missFree = false; return true; }
  return false;
}
// how much a miss hurts in a run: monsters crit, the seed protects
function gmRunHurt(D, dmg, played) {
  const R = gmRunState();
  const C = gmState();
  if (played && played.why) { C.runMsgs = (C.runMsgs || []).filter(m => m !== played.why).concat(played.why).slice(-40); }
  if (D.fever) D.fever = false;
  D.feverN = 0;
  if (R) {
    gmRunMark(R, false);
    const rep = R.rep = R.rep || { right: 0, wrong: 0, written: 0, sureR: 0, sureW: 0, ups: [], miss: [] };
    rep.wrong++;
    const w = D.intent && D.intent.k !== 'vs' ? (D.intent.k === 'chain' ? D.intent.cs[D.intent.step] : D.intent.c) : null;
    if (w && w.id && !rep.miss.includes(w.id)) rep.miss.push(w.id);
    if (w && w.deck) { R.subj = R.subj || {}; const q = R.subj[w.deck] = R.subj[w.deck] || [0, 0]; q[1]++; }
    // revenge in two steps (successive relearning): first again soon, in the next fight of this floor, then a
    // check a few floors later. a card still in its learning steps has its own plan (42-learn.js)
    if (w && w.id && !(typeof gmLrnIs === 'function' && gmLrnIs(w.id))) { R.revenge = (R.revenge || []).filter(x => x.id !== w.id).concat({ id: w.id, at: R.floor, st: 1, mf: R.floor }); }
    D.luck = Math.max(0, (D.luck || 0) - 2);
    // a bet lost: double pain, and the miss screen gets your full attention
    if (D.conf === 'sure' && typeof duelTyping === 'function' && duelTyping(D)) { rep.sureW++; dmg *= 2; D.banner = '💥 you were sure. this is the one to remember'; }
  }
  if (D.wanted && D.intent && D.intent.c && D.intent.c.id === D.wanted && !D.wantedDone) { D.wantedDone = true; dmg *= 2; D.banner = '💀 the wanted card got you: double damage. now you know it'; }
  dmg = Math.max(1, dmg + gmPerkN(R, 'soft') - gmPerkN(R, 'skin'));
  // the first floors are the basement: mistakes hurt less while you warm up
  if (R && R.floor <= 3) dmg = Math.max(1, Math.round(dmg * 0.6));
  if (typeof gmVarHurt === 'function') dmg = gmVarHurt(D, dmg);
  if (gmHas(D, 'godseed')) return Math.max(1, Math.ceil(dmg / 2));
  // no single mistake ends a run from full health: a hit takes at most 35% of it
  // it charged up with your misses: this blow is heavy
  { D.charge = (D.charge || 0) + 1; const need = gmChargeNeed(D); if (need && D.charge > need) { D.charge = 0; dmg += Math.max(1, Math.round(D.enemy.atk * 0.5)); D.banner = '⚔️ ' + D.enemy.name + ' was charged up: a heavy blow'; } }
  if ((D.cursed || []).includes('bleed')) dmg++;
  const top = Math.max(4, Math.ceil(D.me.max * 0.35));
  if (Math.random() < 0.15) { D.banner = '💥 ' + D.enemy.name + ' crits: double damage'; return Math.min(top, dmg * 2); }
  return Math.min(top, dmg);
}
// every turn of a fight in a run: the bleeding curse, and now and then something happens
// the deep is exhausting: from floor 6 a fight gives back only so much health, less the deeper you are
const gmHealMax = f => (f < 6 ? 99 : Math.max(3, 8 - Math.floor(f / 4)));
function gmRunTurn(D) {
  const R = gmRunState(), lim = R ? gmHealMax(R.floor) : 99;
  if (R && D.hpMark != null && D.me.hp > D.hpMark) {
    const got = D.me.hp - D.hpMark, ok = Math.min(got, Math.max(0, lim - (D.healed || 0)) + (D.healFree || 0));
    D.me.hp = D.hpMark + ok; D.healed = (D.healed || 0) + ok;
  }
  gmRunTurnDo(D);
  D.hpMark = D.me.hp; D.healFree = 0;
  if (GM && GM.D === D && typeof gmFightKeep === 'function') { gmFightKeep(GM); gmSave(); }
}
function gmRunTurnDo(D) {
  if (!D.run || D.turn < 2) return;
  const e = D.enemy, R0 = gmRunState() || { floor: 1 };
  if (D.spirit && D.turn % 3 === 0 && e.hp > 1) { const n = Math.min(e.hp - 1, D.spirit); e.hp -= n; D.banner = '👻 the spirits of your ' + D.spiritN + ' mastered cards strike: −' + n; }
  if (D.turn % (D.impatient || 8) === 0) { e.atk++; D.banner = '😤 ' + e.name + ' grows impatient: ⚔ ' + e.atk; return; }
  if (Math.random() >= 0.08) return;
  const ev = pick(['rock', 'rock', 'lick', 'rage', 'dark', 'heart', 'coin']);
  if (ev === 'rock' && e.hp > 2) { e.hp -= 2; D.banner = '🪨 a rock falls on ' + e.name + ': −2'; }
  else if (ev === 'lick' && e.hp < e.max) { const n = Math.ceil(e.max * 0.2); e.hp = Math.min(e.max, e.hp + n); D.banner = '💚 ' + e.name + ' licks its wounds: +' + n; }
  else if (ev === 'rage') { e.atk++; D.banner = '😤 ' + e.name + ' gets angry: ⚔ ' + e.atk; }
  else if (ev === 'dark' && !D.traits.includes('fog')) { D.traits.push('fog'); D.banner = '🌑 the lights go out: no card shows its text'; }
  else if (ev === 'heart') { D.me.hp = Math.min(D.me.max, D.me.hp + 2); D.banner = '❤️ a heart on the floor: +2'; }
  else if (ev === 'coin') { gmRunPay(5); D.banner = '🪙 a coin on the floor: +5'; }
}
// now and then no cards: you write the answer. only where writing makes sense: a real shell / git /
// tmux command of a few words, a few vim keys, a compile or debug line in C (not lines of code)
function gmRunTypable(c) {
  if (!c || c.trap || c.vs) return false;
  const k = String(c.keys || '');
  if (c.deck === 'c') return /^(gcc|\.\/|gdb|make)\b/.test(k) && k.split(' ').length <= 5;
  if (c.raw) return k.length <= 34 && k.split(' ').length <= 6 && !/[{};]|\b(if|for|while|else|switch|return)\b/.test(k);
  const t = typeof vimTokens === 'function' ? vimTokens(k) : [];
  return t.length > 0 && t.length <= 4 && !t.some(x => /^<C-[wtnq]>$/i.test(x));
}
function gmRunForceType(D, it) {
  const R = gmRunState();
  if (!R || !it) return false;
  // typing switched off: cards (the "always write" cards still come written)
  if (typeof gmTypeOn === 'function' && !gmTypeOn()) return false;
  // a chain is written step by step; "which one" has a command as its answer; the rest as before
  if (it.k === 'chain') return it.cs.every(gmRunTypable);
  if (it.k === 'vs') return it.ask === 'which' && gmRunTypable(Object.assign({}, it.c, { vs: null, trap: false }));
  return ['desc', 'output', 'example'].includes(it.k) && gmRunTypable(it.c);
}
// cards instead of writing: half damage (clumsy hands make it less)
const gmRunCardMul = () => 0.5 * Math.pow(0.7, gmPerkN(gmRunState(), 'clumsy'));
// the score of a right card: chips (power x 10 and more) times mult (combo and more), balatro style
function gmRunScore(D, card, dmg, ctx) {
  if (!GM || !GM.run) return;
  const R = gmRunState();
  if (!R) return;
  // the hero of the run grows with how you learn (50-hero.js)
  if (card && card.deck && !(ctx && ctx.it && ctx.it.k === 'vs')) { R.subj = R.subj || {}; const q = R.subj[card.deck] = R.subj[card.deck] || [0, 0]; q[0]++; q[1]++; }
  if (typeof gmRunXp === 'function') gmRunXp(R, (typeof duelTyping === 'function' && duelTyping(D) ? 3 : 1) + (ctx && ctx.it && ctx.it.revenge ? 3 : 0) + (ctx && ctx.it && ctx.it.learn ? 2 : 0));
  const chips = dmg * 10 + gmPower(card) * 5 + (gmHas(D, 'midas') ? 2 : 0);
  let mult = 1 + Math.floor(D.combo / 2) + (ctx.conf === 'sure' ? 1 : 0) + (gmHas(D, 'mult') ? 2 * D.relics.filter(r => r === 'mult').length : 0) + (gmHas(D, 'brain') && typeof duelTyping === 'function' && duelTyping(D) && ctx.conf !== 'sure' ? 1 : 0) + (ctx.it.k === 'chain' || ctx.it.k === 'vs' ? 2 : 0) + (gmHas(D, 'godseed') ? 5 : 0);
  if (D.fever) mult += 3;
  if (gmForm(R, 'prof') && typeof duelTyping === 'function' && duelTyping(D)) mult += 2;
  // what the run learns about you: accuracy, calibration, levels gained, and luck earned by writing
  const typed = typeof duelTyping === 'function' && duelTyping(D), sure = ctx.conf === 'sure' && typed;
  gmRunMark(R, true);
  const rep = R.rep = R.rep || { right: 0, wrong: 0, written: 0, sureR: 0, sureW: 0, ups: [], miss: [] };
  rep.right++;
  if (typed) rep.written++;
  if (sure) rep.sureR++;
  if (D.lvUp && card.id && !rep.ups.includes(card.id)) rep.ups.push(card.id);
  D.luck = Math.min(20, (D.luck || 0) + (typed ? 1 : 0) + (sure ? 1 : 0));
  // wanted: the bounty
  if (D.wanted && card.id === D.wanted && !D.wantedDone) { D.luck = Math.min(20, D.luck + 2); D.wantedDone = true; D.me.hp = Math.min(D.me.max, D.me.hp + 4); D.healFree = (D.healFree || 0) + 4; gmRunPay(25); R.score += 500; D.banner = '💀 BOUNTY COLLECTED: +4 ❤️ +25 🪙 +500'; }
  // fever: five right in a row and the floor burns
  D.feverN = (D.feverN || 0) + 1;
  if (!D.fever && D.feverN >= 5) { D.fever = true; D.banner = '🔥 FEVER! ×1.5 damage, +3 mult. one miss ends it'; gmRelicSound('rare'); }
  if (D.feverN >= 15) gmRunUnlock('hourglass', GM);
  if (ctx.it && ctx.it.revenge) {
    const e = (R.revenge || []).find(x => x.id === card.id);
    R.revenge = (R.revenge || []).filter(x => x.id !== card.id);
    if (e && e.st === 1) {
      // fixed for now: one more check a few floors later, then it counts as fixed
      R.revenge.push({ id: card.id, at: R.floor + 2 + rand(2), st: 2, mf: e.mf });
      D.me.hp = Math.min(D.me.max, D.me.hp + 1); D.healFree = (D.healFree || 0) + 1;
      D.luck = Math.min(20, D.luck + 1);
      D.banner = '↻ GOT IT BACK: +1 ❤️ +1 🍀 · one more check in a few floors';
    } else {
      D.me.hp = Math.min(D.me.max, D.me.hp + 3); D.healFree = (D.healFree || 0) + 3;
      D.luck = Math.min(20, D.luck + 2);
      rep.fixed = (rep.fixed || 0) + 1;
      if (typeof gmQuest === 'function') gmQuest('fixed', 1);
      if (typeof gmTrophy === 'function') gmTrophy('fixed');
      D.banner = '✓ FIXED FOR GOOD: right again after ' + Math.max(1, R.floor - (e && e.mf || R.floor)) + ' floors · +3 ❤️ +2 🍀';
    }
    mult += 2;
  }
  const gain = Math.round(chips * mult * (1 + (R.heat || 0) * 0.1));
  R.score += gain;
  D.scoreFx = { chips, mult, gain };
  gmScoreSound(mult);
}

/* ------------------------------------------------------------------ sounds of the run */
function gmScoreSound(mult) { try { const r = gmSnd().hit.root; for (let i = 0; i < Math.min(6, mult); i++) tone(r * 2 * Math.pow(2, GM_SCALE[i] / 12), 0, 0.06, 'square', 0.025, 0.18 + i * 0.05); } catch (x) { /* optional */ } }
function gmRelicSound(rar) { try { const steps = rar === 'epic' ? [0, 4, 7, 11, 14, 19, 24] : rar === 'rare' ? [0, 4, 7, 12, 16] : [0, 7, 12]; steps.forEach((s, i) => tone(392 * Math.pow(2, s / 12), 0, 0.2, rar === 'epic' ? 'sawtooth' : 'triangle', 0.045, i * 0.06)); if (rar === 'epic') noise(0.5, 0.05, 6000); } catch (x) { /* optional */ } }

/* ------------------------------------------------------------------ drawing */
function gmRunChips(R, box, big) {
  const counts = {};
  for (const r of R.relics) counts[r] = (counts[r] || 0) + 1;
  for (const [r, n] of Object.entries(counts)) { const x = el('span', 'run-relic r-' + GM_RELICS[r][3], GM_RELICS[r][0] + (n > 1 ? '×' + n : '')); x.title = GM_RELICS[r][1] + ': ' + gmItemWhat(r); box.appendChild(x); }
  for (const f of R.forms || []) { const x = el('span', 'run-relic r-legendary', GM_FORMS[f][0]); x.title = GM_FORMS[f][1] + ': ' + GM_FORMS[f][2]; box.appendChild(x); }
  const pc = {};
  for (const p of R.perks || []) pc[p] = (pc[p] || 0) + 1;
  for (const [p, n] of Object.entries(pc)) { const x = el('span', 'run-relic ' + (GM_PERKS[p][3] ? 'r-perk' : 'r-curse'), GM_PERKS[p][0] + (n > 1 ? '×' + n : '')); x.title = GM_PERKS[p][1] + ': ' + GM_PERKS[p][2]; box.appendChild(x); }
  for (const c of R.curses || []) { const x = el('span', 'run-relic r-curse', GM_CURSES[c][0]); x.title = GM_CURSES[c][1] + ': ' + GM_CURSES[c][2]; box.appendChild(x); }
  if (!big && R.fc && R.fc.f === R.floor) { const x = el('span', 'run-relic r-curse floor', GM_CURSES[R.fc.k][0]); x.title = 'this floor only: ' + GM_CURSES[R.fc.k][1] + ': ' + GM_CURSES[R.fc.k][2]; box.appendChild(x); }
}
function gmRunBarEl() {
  const R = gmRunState(), D = GM && GM.D, bar = el('div', 'run-bar');
  if (!R || !D) return bar;
  const st = gmStratum(R.floor), fl = el('span', 'run-floor', st.ico + ' ' + R.floor);
  fl.title = st.name + ' (floors ' + (GM_STRATA.indexOf(st) * 5 + 1) + (st === GM_STRATA[GM_STRATA.length - 1] ? '+' : '–' + (GM_STRATA.indexOf(st) * 5 + 5)) + ')';
  bar.appendChild(fl);
  if (typeof gmVarBarEl === 'function') gmVarBarEl(bar, R, D);
  const sc = el('span', 'run-score');
  sc.appendChild(el('small', '', 'score'));
  sc.appendChild(el('b', '', R.score.toLocaleString('en')));
  bar.appendChild(sc);
  if (D.scoreFx) { const fx = el('span', 'run-gain'); fx.appendChild(el('i', 'chips', String(D.scoreFx.chips))); fx.appendChild(el('i', 'x', '×')); fx.appendChild(el('i', 'mult', String(D.scoreFx.mult))); fx.appendChild(el('b', '', '+' + D.scoreFx.gain.toLocaleString('en'))); bar.appendChild(fx); D.scoreFx = null; }
  const rl = el('span', 'run-relics');
  { const bc = el('button', 'run-relic run-bag', '🎒 ' + R.relics.length); bc.title = 'your items and perks'; bc.onclick = () => gmBuildEl(); rl.appendChild(bc); }
  gmRunChips({ relics: [], curses: R.curses, fc: R.fc, floor: R.floor }, rl);
  bar.appendChild(rl);
  { const need = gmChargeNeed(D); if (need && D.enemy.hp > 0) { const ch = D.charge || 0, t = el('span', 'run-intent run-charge' + (ch >= need ? ' now' : '')); t.appendChild(document.createTextNode('⚔ ')); for (let i = 0; i < need; i++) t.appendChild(el('i', i < ch ? 'on' : '')); if (ch >= need) t.appendChild(document.createTextNode(' charged!')); t.title = 'every miss charges ' + D.enemy.name + '. full: the next miss hits much harder. four right in a row cool it down. right answers never cost health'; bar.appendChild(t); } }
  if (R.heat) bar.appendChild(el('span', 'run-heat', '🔥 heat ' + R.heat));
  if (R.defy) bar.appendChild(el('span', 'run-defy', '🕊️'.repeat(R.defy)));
  if (D.fever) bar.appendChild(el('span', 'run-fever', '🔥 FEVER ×' + D.feverN));
  else if (D.feverN >= 2) bar.appendChild(el('span', 'run-streak', '🔥 ' + D.feverN + '/5'));
  const acc = gmRunAcc(R);
  if (acc != null) { const a = el('span', 'run-aim' + (acc >= 0.8 && acc <= 0.9 ? ' sweet' : ''), '🎯 ' + Math.round(acc * 100) + '%'); a.title = 'right answers of your last 20. the sweet spot for learning is about 85%: above it the questions get harder, below it easier'; bar.appendChild(a); }
  if (D.luck) { const l = el('span', 'run-luck', '🍀 ' + D.luck); l.title = 'luck earned on this floor: +1 per written answer, +2 for the wanted card, −2 per miss. it makes the next room better'; bar.appendChild(l); }
  const due = gmDueCount();
  const lf = el('span', 'run-left' + (due ? '' : ' ahead'), due ? '📚 ' + due + ' due' : '📚 all done · ahead');
  lf.title = due ? 'cards you are about to forget (under 90%): they come first. this is where learning happens' : 'nothing is due: you are practising ahead. it still helps a little, but the big gain is tomorrow, after sleep, when cards are due again';
  bar.appendChild(lf);
  if (D.msg) bar.appendChild(el('div', 'run-msg', D.msg));
  const best = gmState().runBest;
  if (best) bar.appendChild(el('span', 'run-best', 'best ⛏️ ' + best.floor + ' · ' + best.score.toLocaleString('en')));
  return bar;
}
function gmRoomCardEl(r, i, shown) {
  const b = el('div', 'run-pick run-room ' + (shown ? 'r-' + r.rar + ' open' + (r.reels ? ' reels' : '') : 'hidden'));
  b.style.setProperty('--k', i);
  if (!shown) { b.appendChild(el('span', 'ico', '❔')); b.appendChild(el('b', '', '…')); return b; }
  b.appendChild(el('span', 'rar', r.title));
  b.appendChild(el('span', 'ico', r.ico));
  b.appendChild(el('b', '', r.name));
  b.appendChild(el('span', 'what', r.what));
  return b;
}
function gmRunEndEl(g, box) {
  const C = gmState(), R = gmRunState();
  if (g.phase === 'won' && g.runRooms && R) {
    box.classList.add('run-won');
    box.appendChild(el('div', 'gm-end-k', g.spec.boss ? 'boss down' : g.spec.elite ? 'elite down' : 'floor cleared'));
    box.appendChild(el('h2', '', '⛏️ Floor ' + (R.floor - 1) + ' cleared'));
    // what this floor did for your memory, one line
    { const rp = R.rep || { right: 0, wrong: 0, ups: [] }, F = R.flRep && R.flRep.f === R.floor - 1 ? R.flRep : null;
      if (F) {
        const r = (rp.right || 0) - F.r, w = (rp.wrong || 0) - F.w, u = (rp.ups || []).length - F.u, chk = (R.revenge || []).length;
        const ln = el('div', 'fl-learn');
        ln.appendChild(el('span', 'fl-l-k', '📖 floor ' + (R.floor - 1)));
        { const x = el('span'); x.appendChild(el('b', '', String(r))); x.appendChild(document.createTextNode(' of ' + (r + w) + ' right')); ln.appendChild(x); }
        if (u) ln.appendChild(el('span', 'fl-up', '▲ ' + u + ' card' + (u > 1 ? 's' : '') + ' stronger'));
        if (chk) ln.appendChild(el('span', 'chk', '↻ ' + chk + ' to check later'));
        if (r + w && !w) ln.appendChild(el('span', 'clean', '✨ flawless'));
        box.appendChild(ln);
      } }
    const facts = el('div', 'gm-intro-facts');
    const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
    f(R.score.toLocaleString('en'), 'score (+' + g.runBonus + ' floor bonus)');
    const all = g.runShown >= g.runRooms.length;
    f(all ? '❤️ ' + R.hp + '/' + R.max : '❤️ ?', 'health, carried on');
    f('+' + g.coins + ' 🪙', 'coins · purse ' + (R.gold || 0) + ' 🪙');
    f('🍀 ' + (g.luck || 0), 'luck you earned: better rooms');
    box.appendChild(facts);
    box.appendChild(el('p', 'run-choose', all ? (g.runRooms.some(r => r.rar === 'legendary') ? '🌱 THE GODSEED 🌱' : 'The dungeon decided.') : 'A door opens…'));
    const row = el('div', 'run-picks');
    g.runRooms.forEach((r, i) => row.appendChild(gmRoomCardEl(r, i, i < g.runShown)));
    box.appendChild(row);
    if (g.runRooms.some((r, i) => i < g.runShown && r.rar === 'legendary')) gmConfetti(box);
    const nx = el('div', 'gm-intro-row');
    const go = el('button', 'btn primary big gm-again', all ? '⛏️ descend to floor ' + R.floor + (R.floor % 10 === 0 ? ' 👑 BOSS' : R.floor % 5 === 0 ? ' 🔥 elite' : '') : 'show');
    go.onclick = gmRunDescend;
    nx.appendChild(go);
    box.appendChild(nx);
    const rl = el('div', 'run-relics big');
    if (all) gmRunChips(R, rl, true);
    box.appendChild(rl);
    box.appendChild(el('p', 'muted small', 'enter: ' + (all ? 'descend' : 'show')));
    return box;
  }
  const done = g.runDone || { floor: 0, score: 0, relics: [], curses: [] };
  box.classList.add('run-over');
  box.appendChild(el('div', 'gm-end-k', 'the descent is over'));
  box.appendChild(el('h2', '', 'Floor ' + done.floor));
  const sc = el('div', 'run-final');
  sc.appendChild(el('small', '', 'score'));
  sc.appendChild(el('b', '', done.score.toLocaleString('en')));
  box.appendChild(sc);
  if (g.newFloor || g.newScore) { box.appendChild(el('div', 'run-record', '🏆 NEW RECORD' + (g.newFloor ? ': floor ' + done.floor : '') + (g.newScore ? (g.newFloor ? ' & ' : ': ') + 'score' : ''))); gmConfetti(box); }
  else if (C.runBest) box.appendChild(el('div', 'run-best big', 'record: floor ' + C.runBest.floor + ' · ' + C.runBest.score.toLocaleString('en') + (C.runBest.floor - done.floor <= 2 ? ' · so close!' : '')));
  if (g.epitaph) {
    const tomb = el('div', 'run-tomb');
    tomb.appendChild(el('div', 'rip', 'R.I.P.'));
    tomb.appendChild(el('p', 'line', g.epitaph.line));
    if (g.epitaph.right) { const r = el('div', 'right'); r.appendChild(el('small', '', 'the answer was')); r.appendChild(el('code', '', g.epitaph.right)); tomb.appendChild(r); }
    box.appendChild(tomb);
  }
  if (typeof gmXpRecapEl === 'function') box.appendChild(gmXpRecapEl(done));
  if (typeof gmSubjEl === 'function') { const se = gmSubjEl(done.subj); if (se) box.appendChild(se); }
  if (g.rep) box.appendChild(gmRunReportEl(g.rep));
  if (g.insight) box.appendChild(el('div', 'run-unlock', '🪞 +' + g.insight + ' insight for the mirror of mastery (from cards you levelled, answers you wrote, mistakes you fixed)'));
  if (g.heat) box.appendChild(el('p', 'run-nemesis', '🔥 heat ' + g.heat + (g.newHeat ? ' · new record at this heat!' : ' · record at this heat: floor ' + (C.runHeat[g.heat] || 0))));
  if (g.nemesisNew) box.appendChild(el('p', 'run-nemesis', (g.runes ? '💰 ' + g.runes + ' 🪙 dropped. ' : '') + '👻 ' + g.nemesisNew.name + ' remembers you. it waits on floor ' + Math.max(2, g.nemesisNew.floor % 10 === 0 ? g.nemesisNew.floor - 1 : g.nemesisNew.floor) + (g.nemesisNew.keys ? ' with the same question' : '') + ', and it keeps ' + (g.nemesisNew.items.length ? 'your items' : 'a grudge') + '.'));
  for (const k of g.unlocked || []) box.appendChild(el('div', 'run-unlock', '🔓 new item in the pool: ' + GM_RELICS[k][0] + ' ' + GM_RELICS[k][1] + ' · ' + GM_UNLOCKS[k]));
  const rl = el('div', 'run-relics big');
  gmRunChips({ relics: done.relics, curses: done.curses || [], perks: done.perks || [], forms: done.forms || [] }, rl, true);
  box.appendChild(rl);
  const facts = el('div', 'gm-intro-facts');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); facts.appendChild(x); };
  f('+' + g.coins + ' silver', g.pennies ? 'silver (with ' + g.pennies + ' 🪙 left in your purse)' : 'silver for the shop and packs');
  if (g.packs && g.packs.length) f('🎁 ' + g.packs.join(' + '), 'packs for the depth');
  else f('floor 5', 'gives a silver pack');
  box.appendChild(facts);
  if (g.missed.length) { const lr = el('div', 'gm-q-mini'); lr.appendChild(document.createTextNode('what got you: ')); for (const c of g.missed.slice(0, 4)) { if (!c.keys || c.vs) continue; const b = el('button', 'btn small', c.keys); b.onclick = () => gmCardPage(c); lr.appendChild(b); } box.appendChild(lr); }
  if (typeof gmFlipEl === 'function') box.appendChild(gmFlipEl(g));
  const row = el('div', 'gm-intro-row');
  const again = el('button', 'btn primary big gm-again', '⛏️ descend again');
  again.onclick = gmRunStart;
  row.appendChild(again);
  if (typeof gmShopOpen === 'function') { const sb = el('button', 'btn big gm-shop-btn', '🛒 shop · new stock'); sb.onclick = () => { C.shopSeen = C.plays; gmShopOpen(); }; row.appendChild(sb); }
  const m = el('button', 'btn', 'map');
  m.onclick = gmQuit;
  row.appendChild(m);
  box.appendChild(row);
  return box;
}
// the big button on the map: start, or continue the run you left
function gmRunMapEl() {
  const C = gmState(), R = gmRunState(), best = C.runBest;
  if (R) gmRunFix(R);
  const b = el('button', 'run-cta' + (R ? ' live' : ''));
  b.appendChild(el('span', 'ico', '⛏️'));
  const t = el('span', 'tx');
  t.appendChild(el('b', '', R ? 'THE DESCENT · continue' : 'THE DESCENT'));
  { const due = typeof gmDueCount === 'function' ? gmDueCount() : 0; t.appendChild(el('span', 'run-due', due ? '📚 ' + due + ' cards due now' : '📚 nothing due right now · come back tomorrow for the big gain')); }
  t.appendChild(el('small', '', R ? (R.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[R.hero] ? GM_RUNHEROES[R.hero][0] + ' ' + GM_RUNHEROES[R.hero][1] + (R.rlv > 1 ? ' ⭐ ' + R.rlv : '') + ' · ' : '') + 'floor ' + R.floor + ' · ❤️ ' + R.hp + '/' + R.max + ' · ' + R.relics.length + ' items' + (R.curses.length ? ' · ' + R.curses.length + ' curses' : '') + ' · ' + R.score.toLocaleString('en') + ' points' : (C.lastRun && C.lastRun.floor ? 'last run: floor ' + C.lastRun.floor + (C.lastRun.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[C.lastRun.hero] ? ' with ' + GM_RUNHEROES[C.lastRun.hero][0] + ' ' + GM_RUNHEROES[C.lastRun.hero][1] : '') + (C.lastRun.rlv > 1 ? ' · ⭐ ' + C.lastRun.rlv : '') + ' · ' : '') + (best && best.floor ? 'record: floor ' + best.floor + '. beat it.' : 'how deep can you go? random items, curses, one life.')));
  b.appendChild(t);
  b.onclick = R ? gmRunContinue : gmRunStart;
  return b;
}

// under the descent: every pack you can open right now
function gmRunPacksEl() {
  const C = gmState(), box = el('div', 'run-packs');
  const have = Object.entries(PACKS).filter(([k]) => C.packs[k] > 0);
  box.appendChild(el('span', 'run-packs-l', have.length ? '🎁 packs to open' : '🎁 no packs to open · the descent gives silver from floor 5, gold from 10, icon from 20'));
  for (const [k, P] of have) {
    const b = el('button', 'run-pack p-' + k);
    b.appendChild(el('b', '', P.name));
    b.appendChild(el('span', 'n', '×' + C.packs[k]));
    b.appendChild(el('small', '', P.n + ' cards · open'));
    b.onclick = () => poOpen(k);
    box.appendChild(b);
  }
  return box;
}

/* ================================================================== twists: the descent gets feelings
   research, short: what keeps people in isaac, hades, balatro and slay the spire is loss you can win
   back (the thief), a past that remembers you (the nemesis), discovery (??? items, unlocks for odd
   feats, transformations), flow (fever) and pure luck you can watch (the slot machine). and what makes
   a lesson stick is meeting the mistake again (the nemesis asks what killed you), working on the weak
   spot (the wanted card) and writing instead of picking. */

// unlocks: some items are not in the pool until you did something (good, or gloriously bad)
const GM_UNLOCKS = {
  phoenix: 'die on floor 1 or 2. it happens to the best of us',
  reaper: 'kill 3 bosses in the descent (over all runs)',
  dice: 'carry 3 curses at the same time',
  pact: 'die with 4 or more curses',
  glass: 'clear a floor with 3 health or less',
  hourglass: '15 right in a row in one fight',
  mult: 'reach floor 15',
};
const gmRunUnlocked = k => !GM_UNLOCKS[k] || !!(gmState().runUnlock || {})[k];
function gmRunUnlock(k, g) {
  const C = gmState();
  C.runUnlock = C.runUnlock || {};
  if (C.runUnlock[k] || !GM_UNLOCKS[k]) return;
  C.runUnlock[k] = 1;
  if (g) (g.unlocked = g.unlocked || []).push(k);
  toast('🔓 new item in the pool: ' + GM_RELICS[k][0] + ' ' + GM_RELICS[k][1]);
  gmRelicSound('epic');
}
function gmRunUnlockCheck(R, g, o) {
  const C = gmState(), st = C.runStats = C.runStats || {};
  if (o.dead && R.floor <= 2) gmRunUnlock('phoenix', g);
  if ((st.bosses || 0) >= 3) gmRunUnlock('reaper', g);
  if (R.curses.length >= 3) gmRunUnlock('dice', g);
  if (o.dead && R.curses.length >= 4) gmRunUnlock('pact', g);
  if (o.won && R.hp <= 3) gmRunUnlock('glass', g);
  if (R.floor >= 15) gmRunUnlock('mult', g);
}

// ??? items: you find out what an item does by carrying it through a floor
const gmKnown = k => k === 'godseed' || !!(gmState().runKnown || {})[k];
const gmItemWhat = k => (gmKnown(k) ? GM_RELICS[k][2] : '??? · you find out on the way down');
function gmRunLearnItems(R) { const C = gmState(); C.runKnown = C.runKnown || {}; for (const k of R.relics) C.runKnown[k] = 1; }

// transformations: three items of one family and you become something else
const GM_FORMS = {
  vamp: ['🧛', 'Vampire lord', 'every floor you clear heals 4', ['vamp', 'pact', 'heart', 'regen', 'phoenix']],
  prof: ['🎓', 'Professor', 'written answers: +1 damage and +2 mult', ['brain', 'eagle', 'opener', 'battery', 'hourglass', 'mult']],
  gamb: ['🎰', 'Gambler', 'two rooms after every floor instead of one', ['lucky', 'foot', 'dice', 'midas', 'spikes']],
};
const gmForm = (R, k) => !!(R && R.forms && R.forms.includes(k));
function gmRunForms(R) {
  R.forms = R.forms || [];
  const out = [];
  for (const [k, [ico, name, what, set]] of Object.entries(GM_FORMS)) {
    if (R.forms.includes(k) || set.filter(x => R.relics.includes(x)).length < 3) continue;
    R.forms.push(k);
    { const C = gmState(); C.formsSeen = C.formsSeen || {}; C.formsSeen[k] = 1; }
    out.push({ k: 'form', title: '✨ TRANSFORMATION', ico, name, what, rar: 'legendary', good: true });
  }
  return out;
}

// the slot machine: three reels, sticky enough for near misses
function gmRoomSlot(R) {
  const sym = { '🍒': 35, '❤️': 25, '💎': 18, '💀': 14, '7️⃣': 8 }, spin = () => gmWPick(sym);
  const a = spin(), b = Math.random() < 0.22 ? a : spin(), c = Math.random() < 0.2 ? (Math.random() < 0.5 ? a : b) : spin();
  const reels = a + b + c, out = (name, what, rar, good) => ({ k: 'slot', title: '🎰 slot machine', ico: reels, name, what, rar, good, reels: true });
  if (a === b && b === c) {
    if (a === '7️⃣') { const it = gmRunGain(R, gmRunItem(R, 'epic')); gmRunPay(77); return out('JACKPOT', GM_RELICS[it][0] + ' ' + GM_RELICS[it][1] + ' and +77 🪙', 'legendary', true); }
    if (a === '💎') { const it = gmRunGain(R, gmRunItem(R, 'big')); return out('Diamonds', 'you win ' + GM_RELICS[it][0] + ' ' + GM_RELICS[it][1], 'epic', true); }
    if (a === '❤️') { R.max += 2; R.hp = R.max; gmRunCap(R); return out('Hearts', 'full health and +2 max', 'rare', true); }
    if (a === '🍒') { gmRunPay(40); return out('Cherries', '+40 🪙', 'common', true); }
    const n = gmHurtRun(R, 5), k = gmRunCurse(R);
    return out('THE HOUSE WINS', '−' + n + ' 🪙' + (k ? ' and ' + GM_CURSES[k][0] + ' ' + GM_CURSES[k][1] : ''), 'curse', false);
  }
  if (a === b || b === c || a === c) {
    const two = a === b || a === c ? a : b;
    if (two === '💀') { const n = gmHurtRun(R, 2); return out('Two skulls', 'the machine bites: −' + n + ' 🪙', 'bad', false); }
    gmRunPay(15);
    return out('So close', '+15 🪙. one more and it would have been something', 'common', true);
  }
  return out('Nothing', pick(['the machine laughs at you', 'insert coin to continue (you cannot)', 'better luck next floor', '404: luck not found']), 'bad', false);
}

// the wanted card: the one you miss most. get it right for a bounty, miss it and it hurts more
function gmRunWantedCard(R) {
  const C = gmState(), asked = new Set(Object.keys(R.askN || {}).filter(id => R.askN[id] > 3));
  const pool = gmLevelPool(null).filter(c => !asked.has(c.id)).map(c => { const v = C.cards[c.id] || [0, 0, 0, 0]; return [c, v[3] - v[2] + ((C.hard || {})[c.id] ? 5 : 0)]; }).filter(x => x[1] > 0);
  if (!pool.length) return null;
  pool.sort((x, y) => y[1] - x[1]);
  return pick(pool.slice(0, 5))[0];
}

// funny tombstones that still teach: the right answer is always on the stone
function gmEpitaph(D, floor) {
  const n = D && D.note, want = n && n.want, played = n && n.played, mon = D ? D.enemy.name : 'something';
  const k = want && want.keys ? want.keys : null, p = played && played.keys && played !== want ? played.keys : null;
  const lines = [
    () => 'Killed by ' + mon + ' on floor ' + floor + '.',
    () => 'Segmentation fault (core dumped) on floor ' + floor + '.',
    () => 'exit code 1. ' + mon + ' sends its regards.',
    () => mon + ' has been added to your known_hosts.',
    () => 'Should have read the man page.',
    () => 'Process terminated by ' + mon + '. No core dump, just regret.',
  ];
  if (p) lines.push(() => 'Played ' + p + '. Confidently. Incorrectly.', () => 'Last words: "' + p + '". The shell disagreed.');
  if (n && n.sure) lines.push(() => 'Cause of death: being very sure.');
  return { line: pick(lines)(), right: k, deck: want && want.deck };
}

// set up the twists of a floor: nemesis, thief, wanted. returns a banner or null
function gmRunTwists(R, D, spec, f) {
  const C = gmState();
  // the nemesis: what killed you last time waits on the same floor, with the same question
  const nem = C.nemesis, nf = nem ? Math.max(2, nem.floor % 10 === 0 ? nem.floor - 1 : nem.floor) : 0;
  if (nem && f === nf && !spec.boss) {
    const lv = nem.lv || 1;
    D.enemy.name = '👻 ' + nem.name + (lv > 1 ? ' (nemesis Lv ' + lv + ')' : ' (nemesis)');
    D.enemy.ico = nem.ico || D.enemy.ico;
    D.enemy.max = D.enemy.hp = Math.round(D.enemy.hp * (1.25 + 0.15 * lv));
    D.enemy.atk += lv;
    GM.nemesis = true;
    const card = nem.id && typeof gmCard === 'function' ? gmCard(nem.id) : null;
    if (card) { D.queue = [card].concat(D.queue.filter(c => c !== card)); D.turn = 0; duelNext(D, spec); }
    D.taunt = pick(['You again? Last time it was ' + (nem.keys || 'easy') + '.', 'I kept your items warm. Come and get them.', 'Remember me? I remember you.', 'Same floor, same question. Same ending?']);
    return '👻 FLOOR ' + f + ': YOUR NEMESIS IS BACK';
  }
  // the thief: grabs an item and runs. catch it in time or it is gone
  const loot = R.relics.filter(k => k !== 'godseed');
  if (R.stolen && R.stolenAt !== f) { R.relics.push(R.stolen); R.stolen = null; }
  if (!spec.boss && !spec.elite && f >= 3 && (R.stolenAt === f || (loot.length && Math.random() < 0.09))) {
    if (R.stolenAt !== f) { const k = pick(loot); R.relics.splice(R.relics.indexOf(k), 1); R.stolen = k; R.stolenAt = f; }
    D.relics = R.relics.slice();
    D.mod = 'goblin';
    D.limit = 10 + Math.floor(f / 6);
    D.enemy.name = 'Thief (has your ' + GM_RELICS[R.stolen][1] + ')';
    D.enemy.ico = '🦝';
    D.enemy.max = D.enemy.hp = Math.max(6, Math.round(D.enemy.hp * 0.75));
    GM.thief = R.stolen;
    D.taunt = pick(['Finders keepers!', 'Nice ' + GM_RELICS[R.stolen][1] + '. Mine now.', 'Catch me if you can, root.']);
    return '🦝 A THIEF TOOK YOUR ' + GM_RELICS[R.stolen][0] + ' ' + GM_RELICS[R.stolen][1].toUpperCase() + '. CATCH IT!';
  }
  // wanted: your most missed card, now with a price on its head
  if (Math.random() < 0.6) {
    const w = gmRunWantedCard(R);
    if (w) { D.wanted = w.id; D.queue = D.queue.filter(c => c !== w); D.queue.splice(Math.min(1, D.queue.length), 0, w); }
  }
  return null;
}
// a new question: say it when it is the wanted one
const R0f = e => { const R = gmRunState(); return R && e && e.mf ? R.floor - e.mf : 2; };
function gmRunIntent(D) {
  if (typeof gmLrnIntent === 'function') gmLrnIntent(D);
  if (typeof gmVarIntent === 'function') gmVarIntent(D);
  if (typeof gmFreshIntent === 'function') gmFreshIntent(D);
  if (D.freshLive && D.intent && D.intent.c && D.freshLive.has(D.intent.c.id)) { D.freshLive.delete(D.intent.c.id); D.banner = gmRunState() && gmRunState().stake === D.intent.c.id ? '📜 TROPHY CARD: right and it is yours, wrong and it is gone' : '✨ NEW CARD: you just read it. now from memory (💡 if you need a start)'; return; }
  if (D.revengeLive && D.intent && D.intent.c && D.revengeLive.has(D.intent.c.id)) {
    const e = (gmRunState().revenge || []).find(x => x.id === D.intent.c.id);
    D.revengeLive.delete(D.intent.c.id); D.intent.revenge = true;
    D.banner = e && e.why === 'new' ? '↻ AGAIN: the new card from a few floors ago. right: +3 ❤️ +2 🍀' : e && e.st === 1 ? '↻ REVENGE: you missed this one a moment ago. once more, from memory' : '↻ THE CHECK: you missed this ' + Math.max(1, R0f(e)) + ' floor' + (R0f(e) > 1 ? 's' : '') + ' ago. still there? +3 ❤️ +2 🍀';
    return;
  }
  if (D.wanted && D.intent && D.intent.c && D.intent.c.id === D.wanted && !D.wantedDone) D.banner = '💀 WANTED: your most missed card. right: +4 ❤️ +25 🪙 · wrong: it hurts double';
}

// what you learned in this run: competence you can see, not just coins
function gmRunReportEl(rep) {
  const box = el('div', 'run-report'), n = rep.right + rep.wrong;
  box.appendChild(el('div', 'run-report-h', '📖 what this run taught you'));
  const g = el('div', 'run-report-g');
  const f = (b, s) => { const x = el('div'); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', s)); g.appendChild(x); };
  f(n ? Math.round(rep.right / n * 100) + '%' : '–', rep.right + ' of ' + n + ' right');
  f(String(rep.written), 'written from memory');
  f(String(rep.ups.length), rep.ups.length === 1 ? 'card levelled up' : 'cards levelled up');
  if (rep.newCards) f('✨ ' + rep.newCards, rep.newCards === 1 ? 'new card learned' : 'new cards learned');
  // no more bets: no calibration line
  box.appendChild(g);
  const row = (label, ids) => {
    const cs = ids.map(id => gmCard(id)).filter(Boolean).slice(0, 6);
    if (!cs.length) return;
    const r = el('div', 'gm-q-mini');
    r.appendChild(document.createTextNode(label));
    for (const c of cs) { const b = el('button', 'btn small', c.keys); b.onclick = () => gmCardPage(c); r.appendChild(b); }
    box.appendChild(r);
  };
  row('▲ stronger now: ', rep.ups);
  row('↻ next time they come first: ', rep.miss);
  return box;
}

/* ================================================================== hades, elden ring and friends */
// the pact (hades' pact of punishment): you choose how hard. items stay random, the heat is yours.
// more heat, more score and better packs. research: autonomy and competence predict how much a game is
// enjoyed and played again (ryan, rigby, przybylski)
const GM_PACT = {
  nocards: ['✍️', 'Pen only', 'no card button: what can be written must be written', 3],
  frail: ['🩸', 'Thin blood', 'start with 6 less max health', 2],
  swift: ['⏱️', 'Swift foes', 'monsters charge up one miss sooner', 2],
  dark: ['🌑', 'Lights out', 'no card ever shows its text', 2],
  tough: ['🐗', 'Thick hides', 'monsters have 25% more health', 1],
};
const gmHeat = p => Object.keys(GM_PACT).reduce((a, k) => a + (p && p[k] ? GM_PACT[k][3] : 0), 0);
function gmRunPactOn(k) { const R = gmRunState(); return !!(R && R.pact && R.pact[k]); }
// the mirror of mastery (hades' mirror of night): paid only with insight, which only learning earns
const GM_MIRROR = {
  vigor: ['❤️', 'Vigor', '+3 max health at the start', [10, 20, 40]],
  lucky: ['🍀', 'Fortune', 'every floor starts with +2 luck', [15, 35]],
  defy: ['🕊️', 'Death defiance', 'when you would die, rise with 40% health (once per rank and run)', [30, 80]],
};
function gmRunDefy(D) {
  const R = gmRunState();
  if (!R || !R.defy || D.me.hp > 0) return false;
  R.defy--;
  D.me.hp = Math.ceil(D.me.max * 0.4);
  D.banner = '🕊️ DEATH DEFIANCE: not today';
  gmRelicSound('epic');
  return true;
}
// ground messages: the rule behind a mistake you made once, or elden ring nonsense
function gmRunMessage(C) {
  const mine = C.runMsgs || [], rate = () => ' · ✓ ' + (3 + rand(97));
  if (mine.length && Math.random() < 0.75) return '📜 a message from your past: "' + pick(mine) + '"' + rate();
  return '📜 ' + pick(['"try finger, but hole"', '"be wary of rm -rf ahead"', '"liar ahead"', '"amazing chest ahead"', '"praise the man page"', '"time for git push --force"', '"visions of a clean working tree..."', '"didn\'t expect a merge conflict..."', '"seek /dev/null"', '"if only I had read the error message..."']) + rate();
}
// on the map, when no run is going: choose the pact, buy from the mirror
function gmRunMetaEl() {
  const C = gmState(), box = el('div', 'run-meta');
  if (gmRunState()) { const R = gmRunState(); if (R.heat) box.appendChild(el('span', 'run-packs-l', '🔥 this run burns at heat ' + R.heat)); return box; }
  C.runPact = C.runPact || {};
  const pr = el('div', 'run-pact');
  const heat = gmHeat(C.runPact);
  pr.appendChild(el('span', 'run-packs-l', '🔥 pact · heat ' + heat + (heat ? ' · +' + heat * 10 + '% score' + (heat >= 10 ? ', +gold pack' : heat >= 5 ? ', +silver pack' : '') : ' · choose how hard') + ((C.runHeat || {})[heat] ? ' · record ⛏️ ' + C.runHeat[heat] : '')));
  for (const [k, [ico, name, what, h]] of Object.entries(GM_PACT)) {
    const b = el('button', 'run-pact-b' + (C.runPact[k] ? ' on' : ''), ico + ' ' + name + ' +' + h);
    b.title = what;
    b.onclick = () => { C.runPact[k] = !C.runPact[k]; gmSave(); sfx('pop'); renderLevels(); };
    pr.appendChild(b);
  }
  box.appendChild(pr);
  const C2 = C.mirror = C.mirror || {}, mr = el('div', 'run-pact');
  mr.appendChild(el('span', 'run-packs-l', '🪞 mirror of mastery · ' + (C.insight || 0) + ' insight (earned only by learning)'));
  for (const [k, [ico, name, what, costs]] of Object.entries(GM_MIRROR)) {
    const r = C2[k] || 0, max = r >= costs.length, cost = costs[r];
    const b = el('button', 'run-pact-b mirror' + (r ? ' on' : ''), ico + ' ' + name + ' ' + r + '/' + costs.length + (max ? '' : ' · ' + cost));
    b.title = what + (max ? ' (maxed)' : '. costs ' + cost + ' insight');
    b.disabled = max || (C.insight || 0) < cost;
    b.onclick = () => { if (max || (C.insight || 0) < cost) return; C.insight -= cost; C2[k] = r + 1; gmSave(); gmRelicSound('rare'); renderLevels(); };
    mr.appendChild(b);
  }
  box.appendChild(mr);
  return box;
}

/* ------------------------------------------------------------------ the library: new cards in the run */
// the descent is a whole game on its own, so new cards come here too: one per run, at the start, and
// only into free room (the gate: at most 6 cards in progress). a card waiting from a pack goes first. you read the card, it comes early on the next floor (written from memory), and 2 floors
// later once more (spacing: the second recall after a gap is the one that makes it stick)
function gmRunLibrary(R, n, then) {
  const C = gmState();
  let block = typeof gmDayBlock === 'function' ? gmDayBlock() : null;
  // A card won with the coin flip has priority within the same daily budget.
  const won = (C.flipNew || []).filter(id => C.pending.includes(id));
  if (won.length && !block) C.flipNew = won.slice(1);
  // a card waiting from a pack goes first, but only while today still has room (and not while much is due)
  let cs = block ? [] : (won.length ? [won[0]] : C.pending.slice(0, n)).map(gmCard).filter(Boolean);
  const room = typeof gmNewRoom === 'function' ? gmNewRoom() : 0;
  if (cs.length < n && room > 0 && typeof gmNextNew === 'function') cs = cs.concat(gmNextNew(Math.min(n - cs.length, room)));
  // say why when no new card comes, so it never just silently stops
  if (!cs.length && block && typeof gmDayWhy === 'function') R.startMsg = (R.startMsg ? R.startMsg + ' · ' : '') + gmDayWhy(block);
  else if (!cs.length && typeof gmShaky === 'function') { const lc = typeof gmLrnCounts === 'function' ? gmLrnCounts() : { learning: 0, sleep: 0 }; R.startMsg = (R.startMsg ? R.startMsg + ' · ' : '') + (room <= 0 ? '🔒 no new card this run: ' + [lc.learning ? lc.learning + ' still learning (they come in this run)' : '', lc.sleep ? lc.sleep + ' wait for their check after a night (tomorrow)' : '', gmShaky() - lc.learning - lc.sleep > 0 ? '' : ''].filter(Boolean).join(', ') : '📚 no new card left to learn right now'); }
  if (!cs.length || typeof gmIntroCards !== 'function') { then(); return; }
  // pretesting first: guess, then see it (only for cards you have never answered)
  const fresh = cs.filter(c => !(typeof gmMem === 'function' && gmMem(c.id)));
  gmPretest(fresh, () => gmIntroCards(cs, () => { gmRunAddCards(R, cs); then(); }));
}
// the pretesting effect (kornell, hays & bjork 2009; richland, kornell & kao 2009): trying to answer
// before you are shown the answer makes it stick better, even when the guess is wrong. so a new card
// first asks: how would you do this? then shows the answer next to your guess. a wrong guess costs nothing
function gmPretest(cs, done) {
  if (!cs.length) { done(); return; }
  const c = gmDiveCard(cs[0]), rest = cs.slice(1);
  const old = document.querySelector('.pt-ov'); if (old) old.remove();
  const ov = el('div', 'gm-ov pt-ov'), card = el('div', 'gm-ov-card pt');
  if (typeof GM_DECK_HUE !== 'undefined') card.style.setProperty('--h', GM_DECK_HUE[c.deck] != null ? GM_DECK_HUE[c.deck] : 200);
  ov.addEventListener('keydown', e => e.stopPropagation());
  card.appendChild(el('span', 'pt-rib', '✨ NEW CARD'));
  card.appendChild(el('div', 'pt-k', 'guess first' + (cs.length > 1 ? ' · 1 of ' + cs.length : '')));
  card.appendChild(el('span', 'du-subj sj-' + c.deck, SUBJ_ICO[c.deck] + ' ' + SUBJ_NAME[c.deck]));
  card.appendChild(el('h3', '', sent(c.desc)));
  if (c.quiz) card.appendChild(el('pre', 'du-out', c.quiz.code));
  else card.appendChild(el('p', 'muted small', 'How would you do this? Guess. Being wrong is fine: trying first makes the answer stick better.'));
  const inp = el('input', 'ex-in');
  for (const [a, v] of [['spellcheck', 'false'], ['autocomplete', 'off'], ['autocapitalize', 'off']]) inp.setAttribute(a, v);
  inp.placeholder = c.quiz ? 'your answer' : c.raw ? '$ your guess' : 'your guess (the keys, like dw or :wq)';
  card.appendChild(inp);
  const row = el('div', 'ex-row'), go = el('button', 'btn primary', 'show me ⏎'), skip = el('button', 'btn', 'no idea');
  const reveal = () => {
    const g = inp.value.trim(), ok = g && (c.raw ? gmWrittenOk(c, g) : g.replace(/\s+/g, '') === String(c.keys).replace(/<CR>$/, ''));
    card.textContent = '';
    card.classList.add('shown');
    if (ok) card.classList.add('hit');
    card.appendChild(el('span', 'pt-rib', ok ? '🎯 GUESSED IT' : '✨ NEW CARD'));
    card.appendChild(el('div', 'pt-k', ok ? 'you already knew it, or worked it out: it sticks even better' : g ? 'your guess → the answer' : 'the answer'));
    if (typeof sfx === 'function') sfx(ok ? 'star' : 'pop');
    if (g && !ok) { const y = el('div', 'ex-you'); y.appendChild(el('small', '', 'you')); y.appendChild(el('code', '', g)); card.appendChild(y); }
    const a = el('div', 'ex-ans'); a.appendChild(el('small', '', 'answer')); a.appendChild(el('code', '', c.raw ? c.keys : vimTokens(c.keys).map(tokenLabel).join(' '))); card.appendChild(a);
    card.appendChild(el('p', 'ex-why', c.quiz ? c.w : '→ ' + sent(c.desc)));
    const nx = el('button', 'btn primary', 'read the card ⏎');
    nx.onclick = () => { ov.remove(); gmPretest(rest, done); };
    card.appendChild(nx);
    setTimeout(() => nx.focus(), 0);
  };
  go.onclick = reveal; skip.onclick = () => { inp.value = ''; reveal(); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); reveal(); } };
  row.appendChild(go); row.appendChild(skip);
  card.appendChild(row);
  ov.appendChild(card);
  document.body.appendChild(ov);
  setTimeout(() => inp.focus(), 0);
}
function gmRunAddCards(R, cs) {
  const C = gmState();
  if (typeof gmDayNoteNew === 'function') gmDayNoteNew(cs);
  for (const c of cs) {
    C.pending = C.pending.filter(id => id !== c.id);
    if (!C.intro.includes(c.id)) { C.intro.push(c.id); C.cards[c.id] = (typeof gmFromVault === 'function' && gmFromVault(c.id)) || [0, C.plays + 1, 0, 0]; }
    if (C.introAt && C.introAt[c.id] == null) C.introAt[c.id] = C.top;
  }
  if (typeof gmSealNew === 'function') gmSealNew(cs.filter(c => !(C.cards[c.id] && C.cards[c.id][3])).map(c => c.id));
  if (!R) return;  // Relay manages its own order and saves the completed wave setup.
  R.fresh = cs.map(c => c.id);
  // no fixed "again in 2 floors" any more: the learning steps bring it back (42-learn.js)
  R.revenge = (R.revenge || []).filter(x => !R.fresh.includes(x.id));
  R.learnedNew = (R.learnedNew || 0) + cs.length;
  gmSave();
}

// cards you already knew (Lv 3 and up) come back from the pack when there is too little to repeat:
// a small deck of cards you know well would bring every one of them in every run. they are no new
// cards (no slot, not the one new card of the run): they keep their level and are due at once
function gmRunReturn() {
  const C = gmState(), V = C.vault || {};
  const due = gmLevelPool(null).filter(c => gmReady(c) >= 1).length;
  if (due >= 12) return 0;
  const ids = [];
  for (const d of GM_DECKS) for (const x of gmPath(d)) if (V[x.id] && V[x.id][0] >= 2 && !C.intro.includes(x.id)) ids.push(x.id);
  // at most a few a day: a small deck would otherwise bring the whole pack back in one evening
  const take = ids.slice(0, Math.min(6, typeof gmDayBackLeft === 'function' ? gmDayBackLeft() : 6));
  if (typeof gmDayRec === 'function') gmDayRec().back += take.length;
  for (const id of take) { C.intro.push(id); C.cards[id] = gmFromVault(id); if (C.introAt && C.introAt[id] == null) C.introAt[id] = C.top; }
  return take.length;
}

/* ------------------------------------------------------------------ the home of the descent */
// the journal of your runs and the collection (isaac style): what you found, what is still out there,
// what is locked and how to open it. goals that last longer than one run
function gmRunHubEl() {
  const C = gmState(), box = el('div', 'run-hub');
  const log = (C.runLog || []).slice().reverse();
  const j = el('details', 'run-journal');
  j.open = lsGet('root.journal', '1') === '1';
  j.ontoggle = () => lsSet('root.journal', j.open ? '1' : '0');
  const best = C.runBest || { floor: 0, score: 0 };
  j.appendChild(el('summary', '', '📜 run journal · ' + (C.runs || 0) + ' runs · ' + (best.floor ? 'record floor ' + best.floor + ' · ' + (best.score || 0).toLocaleString('en') + ' points' : 'no record yet since the reset')));
  if (!log.length) j.appendChild(el('p', 'muted small', 'no run finished yet. how deep can you go?'));
  for (const r of log.slice(0, 6)) {
    const row = el('div', 'run-log');
    row.appendChild(el('b', '', '⛏️ ' + r.floor));
    if (r.hero && GM_RUNHEROES[r.hero]) { const h = el('span', 'hr', GM_RUNHEROES[r.hero][0] + (r.rlv > 1 ? ' ⭐' + r.rlv : '')); h.title = GM_RUNHEROES[r.hero][1] + (r.focus ? ' · focus ' + SUBJ_NAME[r.focus] : ''); row.appendChild(h); }
    row.appendChild(el('span', 'sc', (r.score || 0).toLocaleString('en')));
    if (r.heat) row.appendChild(el('span', 'ht', '🔥' + r.heat));
    if (r.god) row.appendChild(el('span', 'gs', '🌱'));
    row.appendChild(el('span', 'ep', (r.killer ? r.killer + ' · ' : '') + (r.ep || '')));
    row.appendChild(el('small', '', new Date(r.at).toLocaleDateString()));
    j.appendChild(row);
  }
  box.appendChild(j);
  const col = el('details', 'run-coll');
  col.open = lsGet('root.coll', '0') === '1';
  col.ontoggle = () => lsSet('root.coll', col.open ? '1' : '0');
  const ks = Object.keys(GM_RELICS), known = ks.filter(k => gmKnown(k) && (k !== 'godseed' || C.godseeds)).length;
  col.appendChild(el('summary', '', '🗃️ collection · items ' + known + '/' + ks.length + ' · curses ' + Object.keys(C.cursesSeen || {}).length + '/' + Object.keys(GM_CURSES).length + ' · transformations ' + Object.keys(C.formsSeen || {}).length + '/' + Object.keys(GM_FORMS).length + (C.godseeds ? ' · 🌱 ×' + C.godseeds : '')));
  const grid = el('div', 'run-coll-grid');
  for (const k of ks) {
    const [ico, name, what, rar] = GM_RELICS[k], locked = !gmRunUnlocked(k), found = gmKnown(k) && (k !== 'godseed' || C.godseeds);
    const x = el('span', 'run-relic r-' + (found ? rar : 'unknown') + (locked ? ' locked' : ''), locked ? '🔒' : found ? ico : '❔');
    x.title = locked ? 'locked: ' + GM_UNLOCKS[k] : found ? name + ': ' + what : 'not found yet (' + rar + ')';
    grid.appendChild(x);
  }
  for (const [k, [ico, name, what]] of Object.entries(GM_CURSES)) { const s = !!(C.cursesSeen || {})[k], x = el('span', 'run-relic r-curse' + (s ? '' : ' unknown'), s ? ico : '❔'); x.title = s ? name + ': ' + what : 'a curse you have not met yet'; grid.appendChild(x); }
  for (const [k, [ico, name, what, set]] of Object.entries(GM_FORMS)) { const s = !!(C.formsSeen || {})[k], x = el('span', 'run-relic r-legendary' + (s ? '' : ' unknown'), s ? ico : '❔'); x.title = s ? name + ': ' + what : 'a transformation: three of ' + set.map(r => GM_RELICS[r][0]).join(' '); grid.appendChild(x); }
  col.appendChild(grid);
  box.appendChild(col);
  return box;
}

// nothing due and room free: practising ahead helps little, a new card helps a lot. an offer, never a must
function gmLearnNowEl() {
  const C = gmState();
  if (gmRunState() || typeof gmDueCount !== 'function' || gmDueCount() > 0 || typeof gmNewRoom !== 'function' || gmNewRoom() <= 0) return null;
  const next = C.pending.length ? [gmCard(C.pending[0])].filter(Boolean) : (typeof gmNextNew === 'function' ? gmNextNew(1) : []);
  if (!next.length) return null;
  const box = el('div', 'learn-now');
  box.appendChild(el('span', '', '🌱 nothing is due right now. practising ahead helps a little, a new card helps a lot (' + gmNewRoom() + ' slot' + (gmNewRoom() > 1 ? 's' : '') + ' free)'));
  const b = el('button', 'btn small primary', 'learn a new card now');
  b.onclick = () => {
    const cs = next, fresh = cs.filter(c => !gmMem(c.id));
    gmPretest(fresh, () => gmIntroCards(cs, () => {
      if (typeof gmDayNoteNew === 'function') gmDayNoteNew(cs);
      for (const c of cs) { C.pending = C.pending.filter(id => id !== c.id); if (!C.intro.includes(c.id)) { C.intro.push(c.id); C.cards[c.id] = (typeof gmFromVault === 'function' && gmFromVault(c.id)) || [0, C.plays + 1, 0, 0]; } if (C.introAt && C.introAt[c.id] == null) C.introAt[c.id] = C.top; }
      if (typeof gmSealNew === 'function') gmSealNew(cs.filter(c => !(C.cards[c.id] && C.cards[c.id][3])).map(c => c.id));
      gmSave(); toast('🌱 ' + cs.map(c => c.keys).join(', ') + ' joined your deck: it comes early in the next run'); renderLevels();
    }));
  };
  box.appendChild(b);
  return box;
}
