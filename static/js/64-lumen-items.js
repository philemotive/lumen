// Lumen items, the Isaac way (docs/isaac-items.md). Loot lies on pedestals in the world; every item has a
// quality (how often it shows up), a pool (where it shows up), stat changes (damage, light, tempo, luck,
// guard) and hook flags for the effects that are not a plain stat. Passive items live in run.relics (the old
// adaptation ids are kept, so an old save keeps its build); the one active item lives in run.active.
// 65-lumen.js calls the functions below through a guard, so the game still runs without this file.
'use strict';
const LumenItems = (() => {
  // id: [name, tagline, kind, pool, quality, stats, charge, hooks, icon, what it does]
  // stats: d damage, l max light, t tempo (%), k luck, g guard
  const T = [
    ['organ', 'Electric Organ', 'Zap!', 'passive', 'treasure', 2, { d: 1 }, 0, [], 'bolt', 'Clean strikes deal +1 damage'],
    ['lure', 'Lantern Lure', 'Light up!', 'passive', 'treasure', 2, { l: 3 }, 0, ['heal'], 'lamp', 'Gives you a heart'],
    ['shell', 'Pressure Shell', 'Tougher skin', 'passive', 'treasure', 2, { g: 1 }, 0, [], 'shell', 'One shield on every floor: it takes a hit for you'],
    ['slack', 'Slack Tide', 'Take your time', 'passive', 'treasure', 1, { t: 25 }, 0, [], 'clock', 'A surge needs 25% less speed'],
    ['remora', 'Remora', 'Hitchhiker', 'passive', 'treasure', 1, {}, 0, ['clear'], 'heart', 'Each room you clear may bring a heart (rarely)'],
    ['diver', 'Pearl Diver', 'Greedy', 'passive', 'shop', 1, {}, 0, ['clear'], 'pearl', '+1 pearl for every creature you clear'],
    ['bloom', 'Glow Bloom', 'Photosynthesis!', 'passive', 'treasure', 1, {}, 0, ['strike'], 'leaf', 'Every third clean strike may bring a heart (rarely)'],
    ['scales', 'Mirror Scales', 'Not today', 'passive', 'treasure', 2, {}, 0, ['bite'], 'shield', 'One shield on every floor: it takes a hit for you'],
    ['ink', 'Ink Sac', 'Smoke screen', 'passive', 'treasure', 3, {}, 0, ['start'], 'drop', 'Two wrong answers against every guardian are free'],
    ['fang', 'Angler Fang', 'Bite back', 'passive', 'boss', 3, {}, 0, ['strike'], 'fang', 'Every 2 clean strikes trigger Tidebreak and raise combo damage (up to +4)'],
    ['crown', 'Coral Crown', 'Royalty', 'passive', 'boss', 3, {}, 0, ['strike'], 'crown', 'Guardians take 30% more damage'],
    ['eye', 'Deep Eye', 'I see you', 'passive', 'secret', 2, {}, 0, ['map'], 'eye', 'Every floor shows its whole map, secret room included'],
    ['heart', 'Abyssal Heart', 'It beats', 'passive', 'boss', 4, {}, 0, ['floor'], 'heart', 'The guardian leaves you its heart twice as often'],
    ['siren', 'Siren Song', 'Lullaby', 'passive', 'boss', 4, {}, 0, ['start'], 'wave', 'Creatures have 20% less health'],
    ['moon', 'Moon Jelly', 'One more chance', 'passive', 'secret', 4, {}, 0, ['bite'], 'moon', 'Once: losing your last heart leaves you one'],
    ['rhythm', 'Tidal Rhythm', 'Ride the wave', 'passive', 'treasure', 2, {}, 0, ['strike'], 'wave', 'Your first surge in each room may bring a heart (rarely)'],
    ['lens', 'Cracked Lens', 'Bigger, slower', 'passive', 'treasure', 2, { d: 2, t: -15 }, 0, [], 'eye', 'Damage +2, tempo −15%'],
    ['clover', 'Sea Clover', 'Lucky!', 'passive', 'treasure', 1, { k: 2 }, 0, ['net', 'crit'], 'leaf', 'Luck +2: nets hold better, critical hits come more often'],
    ['magnet', 'Lodestone', 'Come here', 'passive', 'shop', 1, {}, 0, ['clear', 'drops'], 'pearl', 'Pearls and orbs drop more often, +1 pearl per room'],
    ['twin', 'Twin Fry', 'Double trouble', 'passive', 'treasure', 3, {}, 0, ['strike'], 'school', 'A tiny partner joins: +1 damage on its subject'],
    ['glass', 'Glass Cannon', 'Handle with care', 'passive', 'secret', 3, { d: 3, l: -3 }, 0, ['heal'], 'glass', 'Damage +3, one heart less'],
    ['ballast', 'Iron Ballast', 'Heavy', 'passive', 'shop', 2, { g: 2, t: -20 }, 0, [], 'anchor', 'Two shields on every floor, tempo −20%'],
    ['combo', 'Barnacle Chain', 'Keep it going', 'passive', 'treasure', 2, {}, 0, ['strike'], 'chain', 'From a ×3 combo strikes deal +1, from ×6 +2'],
    ['oracle', 'Oracle Pearl', 'Foresight', 'passive', 'secret', 3, {}, 0, ['bet'], 'eye', 'The first bet in each room is free: a lost bet costs no heart'],
    ['leech', 'Sea Leech', 'Thirsty', 'passive', 'treasure', 2, {}, 0, ['crit'], 'drop', 'Every critical hit may bring a heart (rarely)'],
    ['compass', 'Brass Compass', 'This way', 'passive', 'shop', 1, {}, 0, ['map'], 'sonar', 'The guardian and the treasure room are marked on every floor'],
    ['abyss', 'Abyss Mark', 'It hungers', 'passive', 'boss', 3, {}, 0, ['strike', 'bite', 'floor'], 'moon', 'Damage +1 per floor below 10 (up to +4)'],
    // actives: charged by clean answers
    ['bloomburst', 'Glow Bloom burst', 'Bloom!', 'active', 'start', 1, {}, 10, ['use'], 'leaf', 'Your next 3 clean strikes hit twice as hard'],
    ['squidjet', 'Squid Jet', 'Whoosh', 'active', 'shop', 2, {}, 4, ['use'], 'jet', 'Skip the current question without a miss. It is not graded'],
    ['flare', 'Flare', 'Blinding!', 'active', 'treasure', 2, {}, 6, ['use'], 'bolt', 'One shield: it takes the next hit for you'],
    ['anchor', 'Anchor Drop', 'Stop right there', 'active', 'shop', 2, {}, 5, ['use'], 'anchor', 'One shield: it takes the next hit for you'],
    ['pearlbomb', 'Pearl Bomb', 'Boom', 'active', 'boss', 3, {}, 6, ['use'], 'pearl', 'Deals 6 damage, more on deeper floors'],
    ['kelpwrap', 'Kelp Wrap', 'Gotcha', 'active', 'treasure', 2, {}, 3, ['use', 'net'], 'kelp', 'Your next net throw holds at least 75% (wild fights only)'],
  ];
  const ITEMS = {};
  const LIST = [];
  for (const [id, name, tagline, kind, pool, quality, s, charge, hooks, icon, desc] of T) {
    const it = { id, name, tagline, kind, pool, quality, stats: { damage: s.d || 0, light: s.l || 0, tempo: s.t || 0, luck: s.k || 0, guard: s.g || 0 },
      charge, hooks, icon, desc };
    ITEMS[id] = it;
    LIST.push(it);
  }
  const POOLS = ['treasure', 'boss', 'shop', 'secret'];
  const START_ACTIVE = 'bloomburst';
  // how often a quality shows up (Isaac's quality 0-4)
  const WEIGHT = [2, 9, 7, 3.5, 1.4];
  const get = id => ITEMS[id] || null;
  const isActive = id => ITEMS[id]?.kind === 'active';
  // the rarity word the old adaptation cards and the relic bar use
  const rarityOf = it => (it.quality >= 4 ? 'legendary' : it.quality === 3 ? 'epic' : it.quality === 2 ? 'rare' : 'common');
  const PRICE = [15, 15, 17, 21, 25];
  const priceOf = (it, floor = 1) => PRICE[it.quality] + Math.min(4, Math.floor((floor - 1) / 4));

  let api = null;
  function install(o) {
    api = o.api || null;
    const { RELICS, P } = o;
    if (!RELICS) return;
    for (const it of LIST) {
      if (it.kind !== 'passive') continue;
      if (RELICS[it.id]) {
        // keep the old entry and its tags; the doc's name and wording win where the old one said something else
        RELICS[it.id][0] = it.name;
        RELICS[it.id][2] = it.desc;
      } else RELICS[it.id] = [it.name, it.icon, it.desc, rarityOf(it)];
    }
    if (P && !P.jet) P.jet = 'M12 2c3 3 4 6 4 10l-4 3-4-3c0-4 1-7 4-10ZM9 17l-2 5M12 17v5M15 17l2 5';
  }

  /* ---------------------------------------------------------------- the stat model */
  const mine = r => (r?.relics || []);
  const count = (r, id) => mine(r).filter(k => k === id).length;
  // damage, light (the max you have), tempo (% of the surge window), luck, guard: from the items you carry
  function stats(r) {
    const s = { damage: 0, light: r?.max || 0, tempo: 0, luck: 0, guard: 0 };
    if (!r) return s;
    for (const k of mine(r)) {
      const it = ITEMS[k];
      if (!it) continue;
      s.damage += it.stats.damage;
      s.tempo += it.stats.tempo;
      s.luck += it.stats.luck;
      s.guard += it.stats.guard;
    }
    if (mine(r).includes('abyss')) s.damage += Math.max(0, Math.min(4, (r.floor || 1) - 10));
    return s;
  }
  const tempoMul = r => Math.max(0.4, 1 + stats(r).tempo / 100);
  const guardOf = r => stats(r).guard;
  const luckOf = r => stats(r).luck;
  const bitePlus = r => (mine(r).includes('abyss') ? 1 : 0);
  const BASE_DAMAGE = 3;

  /* ---------------------------------------------------------------- where items come from */
  // every item at most once per run: owned, held (active) or already shown on a pedestal
  function taken(r) {
    return new Set([...mine(r), r?.active || START_ACTIVE, ...(r?.itemsSeen || [])]);
  }
  function roll(pool, r, rnd = Math.random, mark = true) {
    const out = taken(r);
    const all = LIST.filter(it => it.pool !== 'start' && !out.has(it.id));
    let c = all.filter(it => it.pool === pool);
    if (!c.length) c = all;
    if (!c.length) return null;
    // a shop leans to passives, the boss pool to the strong ones: quality is the weight
    let t = rnd() * c.reduce((a, it) => a + WEIGHT[it.quality], 0), pick = c[c.length - 1];
    for (const it of c) if ((t -= WEIGHT[it.quality]) < 0) { pick = it; break; }
    if (mark && r) (r.itemsSeen ||= []).push(pick.id);
    return pick.id;
  }

  /* ---------------------------------------------------------------- hooks (called by 65-lumen.js) */
  const fire = (k, label, tone) => typeof LumenRelics !== 'undefined' && LumenRelics.fire?.(k, label, tone);
  // extra damage on a clean strike, on top of the stats: ctx { r, c, helped }
  function strike(ctx) {
    const { r, c, helped } = ctx;
    if (!r || helped) return 0;
    let add = 0;
    if (mine(r).includes('combo') && r.combo >= 3) {
      const n = r.combo >= 6 ? 2 : 1;
      add += n;
      fire('combo', '+' + n);
    }
    if (mine(r).includes('twin') && c?.deck && r.rx?.twin === c.deck) {
      add += 1;
      fire('twin', '+1');
    }
    return add;
  }
  // an item was just picked up
  function gain(k, r) {
    if (k === 'twin' && r) {
      const pool = r.foe?.subjects?.length ? r.foe.subjects : r.subjects?.length ? r.subjects : ['linux', 'nvim', 'tmux', 'net', 'git', 'c'];
      (r.rx ||= {}).twin = pool[Math.floor(Math.random() * pool.length)];
    }
  }
  const net = r => (mine(r).includes('clover') ? 0.04 * luckOf(r) : 0);

  return { ITEMS, LIST, POOLS, START_ACTIVE, WEIGHT, BASE_DAMAGE, get, isActive, rarityOf, priceOf, install, stats, tempoMul, guardOf, luckOf, bitePlus,
    taken, roll, strike, gain, net, count };
})();
if (typeof module === 'object') module.exports = LumenItems;
