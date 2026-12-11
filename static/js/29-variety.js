// typeahead: why no two levels of root feel the same.
//   biomes      every chapter has a biome: its own particles, colours, music style and monsters,
//               and each monster an element with its own attack look and sound
//   rules       each duel has a rule of its own (swarm, treasure goblin, subject day, glass cannon,
//               boon, mirror, chain gang, healer, blind, rush), never the same twice in a row
//   objectives  stars come from goals that change per level (no miss, a combo, few turns, ...)
//   the VS      before a duel: the level's name, the monster, the rule and the goals
//   typing      a typing test at 100% accuracy pays a pack (faster: better packs), a perfect lesson a bronze
'use strict';

const GM_BIOMES = [
  { id: 'terminal', fx: 'matrix', style: 'lofi', el: 'shock', places: ['Shell Alley', 'Cron Yard', 'Socket Street', 'Prompt Plaza'],
    foes: [['Segfault Slime', '🦠'], ['Zombie Process', '🧟'], ['Cron Goblin', '👺']] },
  { id: 'forest', fx: 'leaves', style: 'forest', el: 'poison', places: ['Inode Grove', 'Root Hollow', 'Symlink Thicket', 'Tree Walk'],
    foes: [['Inode Imp', '🧚'], ['Bit Rot Beetle', '🪲'], ['Symlink Spider', '🕷️']] },
  { id: 'coast', fx: 'bubbles', style: 'surf', el: 'ice', places: ['Commit Cove', 'Merge Bay', 'Stash Pier', 'Tag Lighthouse'],
    foes: [['Merge Crab', '🦀'], ['Stash Squid', '🦑'], ['Memory Leak Kraken', '🐙']] },
  { id: 'plains', fx: 'sparks', style: 'funk', el: 'shock', places: ['Grep Fields', 'Pipe Mesa', 'Awk Ranch', 'Sort Meadow'],
    foes: [['Pipe Viper', '🐍'], ['Grep Gremlin', '👹'], ['Packet Storm', '🌩️']] },
  { id: 'canyon', fx: 'embers', style: 'western', el: 'fire', places: ['Rebase Gulch', 'Branch Ravine', 'Detached Ridge', 'Cherry Mesa'],
    foes: [['Rebase Raptor', '🦖'], ['Detached Vulture', '🦅'], ['Dependency Hound', '🐺']] },
  { id: 'peaks', fx: 'snow', style: 'chip', el: 'ice', places: ['Pointer Pass', 'Malloc Ridge', 'Segfault Summit', 'Stack Glacier'],
    foes: [['Null Pointer Ghost', '👻'], ['Heap Mammoth', '🦣'], ['Race Condition Wraith', '🌀']] },
  { id: 'fortress', fx: 'rain', style: 'dark', el: 'fire', places: ['Chmod Keep', 'Sudo Gate', 'Permission Hall', 'Root Tower'],
    foes: [['Rogue Daemon', '😈'], ['Sudo Golem', '🗿'], ['Fork Bomb', '💣']] },
  { id: 'void', fx: 'stars', style: 'ambient', el: 'void', places: ['Kernel Void', 'Null Expanse', 'Heap Abyss', 'Signal Rift'],
    foes: [['Kernel Specter', '👾'], ['The Void Eye', '👁️'], ['Infinite Loop Serpent', '🐉']] },
];
const GM_ELEMENTS = { fire: ['🔥', 'fire'], ice: ['❄️', 'ice'], poison: ['☠️', 'poison'], shock: ['⚡', 'shock'], void: ['🌀', 'void'] };
const GM_MODS = {
  swarm: ['🐜', 'swarm', 'Five small monsters, one after the other.'],
  goblin: ['💰', 'treasure goblin', 'It drops coins with every hit and runs away after 12 turns. Catch it!'],
  focus: ['🎯', 'subject day', 'Only cards of one subject today.'],
  glass: ['💎', 'glass cannon', 'You have only 4 health, but your cards hit twice as hard.'],
  draft: ['🃏', 'boon', 'Pick one of three boons before the fight.'],
  mirror: ['🪞', 'mirror', 'It only shows you outputs, pictures and situations.'],
  chains: ['⛓️', 'chain gang', 'Most attacks are chains: two cards in order.'],
  healer: ['💚', 'healer', 'It heals a little every turn, and a lot after each of your misses.'],
  blind: ['🌫️', 'blind', 'No card shows its text, not even new ones.'],
  rush: ['⚡', 'rush', 'Little health, but it gets stronger every few turns.'],
};
const GM_OBJ = {
  nomiss: n => 'no wrong card', combo: n => 'reach a combo of ' + n, turns: n => 'win within ' + n + ' turns', hp: n => 'keep ' + n + ' health',
  chain: n => 'finish a chain attack', subjects: n => 'right cards of ' + n + ' subjects', catch: n => 'catch the goblin before it runs',
};
const GM_BOONS = [
  ['❤️', '+3 health', 'You start with 13 health.', (D, g) => { D.me.hp += 3; D.me.max += 3; }],
  ['🛡️', 'guard', 'Your first wrong card is free.', (D, g) => { g.shield = true; }],
  ['🔥', 'hot start', 'Your combo starts at 2.', (D, g) => { D.combo = 2; }],
  ['⚔️', 'sharp', 'Every right card hits 1 harder.', (D, g) => { D.sharp = 1; }],
  ['🪙', 'pay day', '+25 coins.', (D, g) => { gmState().coins += 25; }],
  ['🍀', 'lucky', 'Critical hits from a combo of 2.', (D, g) => { D.critAt = 2; }],
];

/* ------------------------------------------------------------------ what a level is like */
const gmBiome = ch => GM_BIOMES[(ch - 1) % GM_BIOMES.length];
// the rules of a chapter: a shuffled list, one per fight, so none comes twice in a chapter
function gmModFor(L) {
  const sp = gmSpec(L);
  if ((sp.kind !== 'duel' && sp.kind !== 'elite') || L <= 2) return null;
  const allowed = Object.keys(GM_MODS).filter(m => !((['glass', 'rush', 'focus', 'mirror'].includes(m) && sp.ch < 2) || (m === 'chains' && sp.ch < 3)));
  const rng = seeded(sp.ch * 1013 + 7), perm = allowed.map(m => [rng(), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const slots = [2, 3, 5, 6, 7, 9], used = [];
  for (const pos of slots) {
    const Lp = (sp.ch - 1) * 10 + pos, spp = gmSpec(Lp);
    let m = null;
    if (Lp > 2 && (spp.kind === 'duel' || spp.kind === 'elite')) m = perm.find(x => !used.includes(x) && !(spp.elite && ['goblin', 'swarm'].includes(x))) || null;
    if (m) used.push(m);
    if (pos === sp.pos) return m;
  }
  return null;
}
function gmLevelInfo(L) {
  const sp = gmSpec(L), bio = gmBiome(sp.ch), rng = seeded(L * 4241 + 5);
  const mod = gmModFor(L);
  const foe = sp.boss ? GM_BOSSES[(sp.ch - 1) % GM_BOSSES.length] : mod === 'goblin' ? ['Treasure Goblin', '🧌'] : bio.foes[(L * 7) % bio.foes.length];
  const el = sp.boss ? 'void' : bio.el;
  // the goals: two of them, chosen for the rule (a goblin must be caught, glass wants no miss ...)
  const pool = ['nomiss', 'combo', 'turns', 'hp', 'subjects'].concat(sp.ch >= 3 ? ['chain'] : []);
  const pref = { goblin: 'catch', glass: 'nomiss', swarm: 'turns', chains: 'chain', focus: 'combo', healer: 'combo' }[mod];
  const obj = [];
  if (pref) obj.push(pref);
  for (const k of pool.map(x => [rng(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])) { if (obj.length >= 2) break; if (!obj.includes(k) && !(k === 'subjects' && mod === 'focus') && !(k === 'hp' && mod === 'glass')) obj.push(k); }
  // turns: about the hits it needs (its health over a card's damage), and a little room
  const hp1 = Math.round(Math.min(18, 5 + Math.floor(sp.ch / 2) + (sp.elite ? 3 : 0) + (sp.boss ? 6 : 0)) * 1.8) * (mod === 'swarm' ? 0.25 : mod === 'rush' ? 0.6 : 1);
  const waves = mod === 'swarm' ? 5 : sp.boss || mod === 'goblin' ? 1 : Math.min(3, 1 + Math.floor(sp.ch / 6) + (sp.elite && sp.ch >= 5 ? 1 : 0));
  const N = { combo: Math.min(10, 3 + Math.floor(sp.ch / 3) + (sp.elite ? 1 : 0)), turns: Math.ceil((hp1 * waves) / (mod === 'glass' ? 3.6 : 1.9)) + 3, hp: 7, subjects: Math.min(3, GM_DECKS.length), chain: 1, nomiss: 0, catch: 0 };
  const traits = sp.kind === 'pack' ? [] : (() => { const n = sp.boss ? Math.min(3, 1 + Math.floor(sp.ch / 4)) : sp.elite ? (sp.ch >= 3 ? 2 : 1) : sp.ch >= 2 && rng() < 0.4 ? 1 : 0; return Object.keys(GM_TRAITS).map(t => [rng(), t]).sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(t => !(mod === 'blind' && t === 'fog') && !(mod === 'healer' && t === 'regen')).slice(0, n); })();
  const place = bio.places[Math.floor(rng() * bio.places.length)];
  return { sp, bio, mod, foe, el, obj: obj.map(k => ({ k, n: N[k] })), traits, name: place + (sp.boss ? ' · boss' : mod ? ' · ' + GM_MODS[mod][1] : '') };
}

/* ------------------------------------------------------------------ goals: live and at the end */
function gmObjState(g, o) {
  const D = g.D, S = D.stats;
  if (o.k === 'nomiss') return { ok: S.miss === 0, live: S.miss === 0, txt: S.miss ? '✗' : '✓' };
  if (o.k === 'combo') return { ok: D.best >= o.n, live: D.best >= o.n, txt: Math.min(D.best, o.n) + '/' + o.n };
  if (o.k === 'turns') return { ok: D.turn <= o.n, live: D.turn <= o.n, txt: D.turn + '/' + o.n };
  if (o.k === 'hp') return { ok: D.me.hp >= o.n, live: D.me.hp >= o.n, txt: D.me.hp + '≥' + o.n };
  if (o.k === 'chain') return { ok: S.chains >= 1, live: S.chains >= 1, txt: S.chains ? '✓' : '0/1' };
  if (o.k === 'subjects') return { ok: S.subj.size >= o.n, live: S.subj.size >= o.n, txt: S.subj.size + '/' + o.n };
  if (o.k === 'catch') return { ok: !g.escaped, live: !g.escaped, txt: g.escaped ? '✗' : D.mod !== 'goblin' || !D.limit ? '✓' : Math.max(0, D.limit - D.turn + 1) + (D.limit - D.turn + 1 === 1 ? ' turn left' : ' turns left') };
  return { ok: false, live: false, txt: '' };
}
function gmObjEl(g) {
  const box = el('div', 'gm-objs');
  box.appendChild(el('span', 'st on', '★'));
  for (const o of g.info.obj) {
    const st = gmObjState(g, o);
    const s = el('span', 'gm-obj' + (st.live ? ' ok' : ''));
    s.appendChild(el('i', '', '★'));
    s.appendChild(document.createTextNode(GM_OBJ[o.k](o.n) + ' · ' + st.txt));
    box.appendChild(s);
  }
  return box;
}

/* ------------------------------------------------------------------ sounds: elements and rising hits */
function gmElSound(e) {
  try {
    if (e === 'fire') { noise(0.35, 0.12, 400); tone(220, 70, 0.32, 'sawtooth', 0.05); }
    else if (e === 'ice') { tone(1800, 2600, 0.2, 'sine', 0.05); tone(2600, 1200, 0.3, 'triangle', 0.03, 0.06); }
    else if (e === 'poison') { tone(140, 90, 0.4, 'square', 0.035); tone(110, 70, 0.4, 'square', 0.03, 0.1); }
    else if (e === 'shock') { tone(1200, 90, 0.12, 'square', 0.06); tone(900, 60, 0.12, 'square', 0.05, 0.08); noise(0.08, 0.08, 3000); }
    else { tone(320, 50, 0.7, 'sine', 0.09); tone(160, 40, 0.7, 'triangle', 0.05, 0.05); }
  } catch (x) { /* sound is optional */ }
}
/* ------------------------------------------------------------------ the sound of a level */
// every level its own version of the music (style, key, tempo, lead, drums) and its own hit sound:
// the biome gives the mood, the level the details
const GM_WAVES = ['triangle', 'sine', 'square', 'sawtooth'];
const GM_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];   // a pentatonic ladder for hits and jingles
function gmLevelSound(L) {
  const sp = gmSpec(L), bio = gmBiome(sp.ch), rng = seeded(L * 6151 + 29), styles = Object.keys(GR_STYLES);
  // neighbours always differ: the key, the lead and the hit sound step on with the level number
  const style = L % 2 ? bio.style : styles[(styles.indexOf(bio.style) + 1 + Math.floor(rng() * (styles.length - 1))) % styles.length];
  const tr = [0, 3, -2, 5, -5, 2, -3][L % 7];
  return { style, boss: sp.boss, mod: { tr, bpm: Math.round((rng() - 0.5) * 16), lead: GM_WAVES[L % 4], drums: ['four', 'lofi', 'half', 'funk', 'soft', null][(L * 3) % 6], arp: [null, [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 2, 0]][L % 4] },
    hit: { wave: GM_WAVES[(L + 1) % 4], root: 330 * Math.pow(2, tr / 12) * (L % 3 ? 1 : 1.5) } };
}
const pick2x = (a, rng) => a[Math.floor(rng() * a.length)];
const gmSnd = () => (GM && GM.snd) || { hit: { wave: 'triangle', root: 392 }, mod: { tr: 0 } };
// a right card: up the scale with every card of the combo
function gmHitSound(combo) {
  try {
    const h = gmSnd().hit, step = GM_SCALE[Math.min(combo - 1, GM_SCALE.length - 1)], f = h.root * Math.pow(2, step / 12);
    tone(f, 0, 0.13, h.wave, h.wave === 'square' || h.wave === 'sawtooth' ? 0.045 : 0.09);
    tone(f * 1.5, 0, 0.1, 'sine', 0.04, 0.03);
    if (combo >= 3) tone(f * 2, 0, 0.08, 'sine', 0.03, 0.06);
  } catch (x) { /* sound is optional */ }
}
// a chain: a whole chord
function gmChainSound() { try { const r = gmSnd().hit.root; [0, 4, 7, 12].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.4, 'triangle', 0.06, i * 0.05)); noise(0.2, 0.05, 5000); } catch (x) { /* optional */ } }
// a trap played: glass breaks
function gmTrapSound() { try { noise(0.25, 0.14, 4500); tone(2400, 300, 0.25, 'square', 0.035); tone(1800, 200, 0.3, 'sawtooth', 0.025, 0.04); } catch (x) { /* optional */ } }
// the cards come up: a soft sweep
function gmRevealSound() { try { noise(0.18, 0.03, 2500); tone(500, 900, 0.18, 'sine', 0.03); } catch (x) { /* optional */ } }
// the fight starts: a drum hit and a rising note
function gmStartSound() { try { tone(140, 45, 0.35, 'sine', 0.2); noise(0.15, 0.08, 1200); const r = gmSnd().hit.root; tone(r / 2, r, 0.4, 'sawtooth', 0.035, 0.05); } catch (x) { /* optional */ } }
// a win: a little tune in the key of the level; a loss: going down
function gmJingle(won) {
  try {
    const r = gmSnd().hit.root, w = gmSnd().hit.wave === 'sawtooth' ? 'square' : gmSnd().hit.wave;
    const notes = won ? [0, 4, 7, 12, 7, 12, 16] : [7, 4, 0, -5];
    notes.forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, won && i === notes.length - 1 ? 0.6 : 0.16, w, 0.06, i * (won ? 0.11 : 0.16)));
  } catch (x) { /* optional */ }
}

/* ------------------------------------------------------------------ the VS screen */
function gmVsEl(L) {
  const info = gmLevelInfo(L), sp = info.sp, C = gmState();
  const ov = el('div', 'gm-ov gm-vs-ov bio-' + info.bio.fx);
  ov.style.setProperty('--hue', gmHue(sp.ch));
  const card = el('div', 'gm-vs');
  card.appendChild(el('div', 'gm-vs-k' + (sp.hard || sp.boss ? ' spike' : ''), (sp.boss ? 'boss · ' : sp.legendary ? 'legendary · ' : sp.elite ? 'elite · ' : '') + 'level ' + L + ' · chapter ' + sp.ch));
  card.appendChild(el('h2', 'gm-vs-name', info.name));
  const row = el('div', 'gm-vs-row');
  const me = el('div', 'gm-vs-side me');
  const fan = el('div', 'gm-vs-fan');
  for (const c of gmDueFirst(3, null, L)) fan.appendChild(gmCardFace(c, { tag: 'div', cls: 'mini' }));
  me.appendChild(fan);
  me.appendChild(el('b', '', 'you'));
  me.appendChild(el('span', '', gmLevelPool(L).length + ' cards'));
  row.appendChild(me);
  row.appendChild(el('div', 'gm-vs-vs', 'VS'));
  const foe = el('div', 'gm-vs-side foe el-' + info.el);
  foe.appendChild(el('div', 'gm-vs-ico', info.foe[1]));
  foe.appendChild(el('b', '', info.foe[0]));
  foe.appendChild(el('span', '', GM_ELEMENTS[info.el][0] + ' ' + GM_ELEMENTS[info.el][1] + (info.traits.length ? ' · ' + info.traits.map(t => GM_TRAITS[t][0] + ' ' + GM_TRAITS[t][1]).join(' · ') : '')));
  row.appendChild(foe);
  card.appendChild(row);
  if (info.mod) { const m = el('div', 'gm-vs-mod'); m.appendChild(el('span', 'ico', GM_MODS[info.mod][0])); const t = el('div'); t.appendChild(el('b', '', GM_MODS[info.mod][1])); t.appendChild(el('span', '', GM_MODS[info.mod][2])); m.appendChild(t); card.appendChild(m); }
  const goals = el('div', 'gm-vs-goals');
  goals.appendChild(el('span', '', '★ win'));
  for (const o of info.obj) goals.appendChild(el('span', '', '★ ' + GM_OBJ[o.k](o.n)));
  card.appendChild(goals);
  if (C.stars[L]) card.appendChild(el('div', 'gm-vs-best', 'your best: ' + '★'.repeat(C.stars[L])));
  if (C.streak >= 1) card.appendChild(el('div', 'gm-intro-streak', '🔥 win streak ' + C.streak + ': you start with ' + (C.streak >= 3 ? 'a shield and a free hint' : 'a shield')));
  const btns = el('div', 'gm-intro-row');
  const b = el('button', 'btn primary big gm-fight', sp.boss ? 'fight the boss' : 'fight');
  b.onclick = gmStart;
  const x = el('button', 'btn', 'back');
  x.onclick = gmQuit;
  btns.appendChild(b);
  btns.appendChild(x);
  card.appendChild(btns);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) x.click(); };
  return ov;
}
// the boon: three choices before the fight
function gmDraftEl(stage, g) {
  stage.appendChild(el('div', 'gm-draft-h', 'Pick a boon for this fight'));
  const row = el('div', 'gm-draft');
  g.draft.forEach(i => {
    const [ico, name, what] = GM_BOONS[i];
    const b = el('button', 'gm-boon');
    b.appendChild(el('span', 'ico', ico));
    b.appendChild(el('b', '', name));
    b.appendChild(el('span', '', what));
    b.onclick = () => { GM_BOONS[i][3](g.D, g); g.draft = null; g.boon = name; sfx('star'); renderLevels(); };
    row.appendChild(b);
  });
  stage.appendChild(row);
}
// confetti for a win
function gmConfetti(box) {
  const c = el('div', 'gm-confetti');
  const cols = ['#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#c084fc', '#fb923c'];
  for (let i = 0; i < 40; i++) {
    const p = el('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = cols[i % cols.length];
    p.style.animationDelay = Math.random() * 0.6 + 's';
    p.style.animationDuration = 1.4 + Math.random() * 1.2 + 's';
    p.style.setProperty('--r', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    c.appendChild(p);
  }
  box.appendChild(c);
}

/* ------------------------------------------------------------------ typing pays packs */
// a typing test at 100% accuracy (at least about ten words): a pack, better the faster you were.
// a perfect lesson of commands: a bronze pack
function gmPackForWpm(wpm) {
  const r = Math.random();
  if (wpm >= 100) return r < 0.25 ? 'icon' : r < 0.8 ? 'gold' : 'silver';
  if (wpm >= 80) return r < 0.08 ? 'icon' : r < 0.5 ? 'gold' : 'silver';
  if (wpm >= 60) return r < 0.25 ? 'gold' : r < 0.8 ? 'silver' : 'bronze';
  if (wpm >= 40) return r < 0.4 ? 'silver' : 'bronze';
  return 'bronze';
}
function gmTypingReward(r) {
  if (!DB.hero || !r || r.game || isBonus(r)) return;
  const C = gmState();
  let t = null, why = '';
  const test = !r.unit && r.mode !== 'session' && (r.chars || [0])[0] >= 50;
  if (test && r.acc >= 100) { t = gmPackForWpm(r.wpm); why = '100% at ' + Math.round(r.wpm) + ' wpm'; }
  else if (test) {
    if (!(r.acc >= 95)) { r.packNote = '95% accuracy earns a pack step'; return; }
    C.typingSteps = (C.typingSteps || 0) + 1;
    if (C.typingSteps < 3) {
      r.packNote = 'Bronze pack · ' + C.typingSteps + '/3 accurate tests';
      gmSave();
      return;
    }
    C.typingSteps = 0;
    t = 'bronze'; why = '3 accurate tests';
  }
  else if (r.sub === 'lesson' && r.acc >= 100 && (r.chars || [0, 0])[1] >= 8) { t = 'bronze'; why = 'a perfect lesson'; }
  if (!t) return;
  C.packs[t] = (C.packs[t] || 0) + 1;
  if (!Array.isArray(C.gifts)) C.gifts = [];
  C.gifts.push({ t, why });
  r.packNote = '+1 ' + PACKS[t].name + ' · ' + why;
  saveHero();
  setTimeout(() => { toast('🎁 ' + why + ': ' + PACKS[t].name + '! Open it in levels.'); sfx(t === 'bronze' ? 'coin' : 'win'); }, 900);
}
function gmGiftsEl() {
  const C = gmState();
  if (!Array.isArray(C.gifts) || !C.gifts.length) return null;
  const box = el('div', 'gm-gifts');
  box.appendChild(el('b', '', '🎁 from your typing'));
  C.gifts.slice(-6).forEach(gf => {
    const b = el('button', 'po-pack mini p-' + gf.t);
    b.appendChild(el('span', 'po-shine'));
    b.appendChild(el('span', 'po-logo', 'root'));
    b.appendChild(el('b', '', PACKS[gf.t].name));
    b.appendChild(el('span', 'po-n', gf.why));
    b.disabled = !(C.packs[gf.t] > 0);
    b.onclick = () => { poOpen(gf.t); };
    box.appendChild(b);
  });
  return box;
}
