// variety for the descent (brotato, balatro, isaac): the same questions, but no two floors play alike.
//   heroes       every run you are someone else (random, like brotato's characters): one rule for the whole run
//   floor rules  most floors roll a rule (brotato's waves, balatro's boss blinds): speedrun, gremlins, casino...
//   formats      two new ways to ask, both good for learning: fill the gap (generation) and fix the broken
//                command (erroneous examples: große & renkl 2007, booth et al. 2013)
//   happenings   small silly things that happen in a fight

/* ------------------------------------------------------------------ heroes */
const GM_RUNHEROES = {
  wizard: ['🧙', 'Shell Wizard', 'written answers hit +1. cards hit a little less'],
  gambler: ['🎲', 'Gambler', 'every hit rolls ×0.3 to ×2.5. now and then coins rain'],
  knight: ['🛡️', 'Root Knight', '+6 max health and every hit on you −1, but your hits −1'],
  rogue: ['🗡️', 'Fork Assassin', 'the first answer of every floor is a backstab: ×3. −4 max health'],
  vampire: ['🧛', 'Memory Leak', 'every right answer heals 1. −6 max health'],
  turtle: ['🐢', 'Zombie Process', 'monsters attack on their own much less often. your hits ×0.8'],
  berserk: ['🪓', 'kill -9', 'under half health your hits ×1.6'],
  scholar: ['🧠', 'Man Page', 'chains and situations hit ×1.5'],
  lucky: ['🐱', 'Lucky Cat', '+3 luck every floor, monsters dodge half as often'],
  clown: ['🤡', 'Undefined Behaviour', 'after every answer: 1 in 5 that something random happens'],
  crypto: ['🪙', 'Crypto Bro', 'coins ×2, but every miss hurts +1'],
  intern: ['🐣', 'The Intern', 'monsters have 20% less health, you have 5 less'],
};
function gmVarHero(R, late, chosen) {
  if (R.hero && GM_RUNHEROES[R.hero]) return R.hero;
  const k = chosen && GM_RUNHEROES[chosen] ? chosen : pick(Object.keys(GM_RUNHEROES));
  R.hero = k;
  const d = { knight: 6, rogue: -4, vampire: -6, intern: -5 }[k] || 0;
  if (d && !late) { R.max = Math.max(8, R.max + d); R.hp = Math.min(R.max, Math.max(1, R.hp + d)); }
  const H = GM_RUNHEROES[k];
  R.startMsg = 'you are ' + H[0] + ' ' + H[1] + ': ' + H[2] + (R.startMsg ? ' · ' + R.startMsg : '');
  return k;
}
const gmVarIs = k => { const R = typeof gmRunState === 'function' ? gmRunState() : null; return !!(R && R.hero === k); };

/* ------------------------------------------------------------------ floor rules */
// [icon, name, what it does, from floor, weight]
const GM_FLOOR_RULES = {
  blitz: ['⚡', 'Speedrun', 'answer before the bar runs out: ×2 damage', 2, 10],
  jackpot: ['🎰', 'Casino night', 'every right answer spins the slots: 🍒 coins, ❤️ health, 💥 damage, 7️⃣7️⃣7️⃣ jackpot', 2, 8],
  glass: ['💎', 'Glass floor', 'you hit twice as hard. so does it', 3, 6],
  greed: ['💰', 'Gold rush', 'coins ×3 on this floor, but the monster has 40% more health', 2, 6],
  horde: ['👥', 'Horde', 'three monsters, one after the other, each a little weaker', 3, 8],
  chaos: ['🌀', 'Chaos floor', 'something happens almost every turn', 2, 7],
  sniper: ['🎯', 'Pen only', 'written answers ×1.5, cards only a quarter', 4, 6],
  tiny: ['🐜', 'Honey, I shrunk the monster', 'half the health, but it attacks every second turn', 2, 6],
  giant: ['🦣', 'Big boy', 'double health, your hits ×1.5, and +5 luck for the next room', 4, 6],
  calm: ['🧘', 'Zen floor', 'it never attacks on its own, but every miss hurts +1', 2, 6],
  mirror: ['🪞', 'Mirror floor', 'mostly outputs and examples: what made this?', 3, 6],
};
function gmVarRule(R, f, boss, elite) {
  boss = f % 10 === 0; elite = !boss && f % 5 === 0;   // the floor decides, not the room
  if (f < 2 || boss) return null;
  if (Math.random() > (elite ? 0.5 : 0.72)) return null;
  const typeOn = typeof gmTypeOn !== 'function' || gmTypeOn();
  const can = Object.entries(GM_FLOOR_RULES).filter(([k, r]) => f >= r[3] && k !== R.lastRule && !(k === 'sniper' && !typeOn));
  let t = Math.random() * can.reduce((s, [, r]) => s + r[4], 0);
  for (const [k, r] of can) { t -= r[4]; if (t <= 0) return k; }
  return can.length ? can[0][0] : null;
}
// called at the end of gmRunFloor: the hero's lasting rule, then the floor's rule
function gmVarFloor(R, D, f, boss, elite) {
  if (!R.hero) gmVarHero(R, true);   // a run from before heroes: a hero, but no health change mid-run
  const e = D.enemy, hp = m => { e.max = e.hp = Math.max(3, Math.round(e.max * m)); };
  if (R.hero === 'turtle' && D.every) D.every += 2;
  if (R.hero === 'lucky') { D.luck = (D.luck || 0) + 3; D.dodge = (D.dodge || 0) / 2; }
  if (R.hero === 'intern') hp(0.8);
  // one rule for the whole floor: every room of it plays by it
  let k;
  if (R.ruleF === f) k = R.rule; else { k = gmVarRule(R, f, boss, elite); R.ruleF = f; R.rule = k; if (k) R.lastRule = k; }
  D.rule = k;
  if (!k) return null;
  if (k === 'greed') hp(1.4);
  if (k === 'tiny') { hp(0.5); D.every = 2; }
  if (k === 'giant') { hp(2); D.luck = (D.luck || 0) + 5; }
  if (k === 'calm') D.every = 0;
  if (k === 'mirror' && !D.traits.includes('cursed')) D.traits.push('cursed');
  if (k === 'horde') { D.waves = 3; D.wave = 1; hp(0.45); }
  // the first question of the floor was drawn before the rule: give it the rule too
  if (D.intent && (k === 'fix' || k === 'blitz')) gmVarIntent(D);
  const r = GM_FLOOR_RULES[k];
  return r[0] + ' ' + r[1].toUpperCase() + ': ' + r[2];
}

/* ------------------------------------------------------------------ the question itself */
// gap and fix only for real commands you can write (not vim keys, not lines of C)
// a gap: one word of the command is missing, you write only that word. a cue makes recall easier and so
// worth less (carpenter & delosh 2006): only for cards that still wobble (fading, renkl & atkinson), and it
// counts as "with help" for the memory
function gmVarGap(c) {
  const t = String(c.keys).split(' ');
  if (t.length < 2) return null;
  // the gap is the knowledge, never a name the task already says: a subcommand (git switch), a flag (-la),
  // or the program itself (cd projects: "__ projects")
  const desc = ' ' + String(c.desc || '').toLowerCase() + ' ';
  const said = x => x.length > 1 && desc.includes(x.toLowerCase().replace(/^["']|["']$/g, ''));
  const know = t.map((x, j) => j).filter(j => !said(t[j]));
  const sub = /^(git|tmux|docker|ip|systemctl|npm|kubectl)$/.test(t[0]) && know.includes(1) ? 1 : null;
  const flag = know.find(j => j > 0 && /^-/.test(t[j]));
  const i = sub != null ? sub : flag != null ? flag : know.find(j => j > 0) != null ? know.find(j => j > 0) : 0;
  return { t, i, show: t.map((x, j) => (j === i ? '_'.repeat(Math.max(3, x.length)) : x)).join(' ') };
}
function gmVarSetGap(it, c) { const g = gmVarGap(c); if (!g) return false; it.fmt = 'gap'; it.gap = g.show; it.gapT = g.t; it.gapI = g.i; it.cue = true; return true; }
// still wobbly: new or low level, tagged hard, or missed in this run
function gmVarWeak(c) {
  const C = gmState(), R = typeof gmRunState === 'function' ? gmRunState() : null;
  return gmBox(c) <= 1 || !!(C.hard || {})[c.id] || !!(R && (R.revenge || []).some(x => x.id === c.id));
}
function gmVarIntent(D) {
  const it = D.intent;
  if (!it) return;
  if (D.rule === 'blitz') {
    D.blitzT = Date.now();
    const c = it.k === 'chain' ? it.cs[it.step || 0] : it.c, n = String((c && c.keys) || '').length;
    D.blitzMs = (duelTyping(D) || it.forceType ? 8000 + n * 350 : 7000) + (it.k === 'output' || it.k === 'example' || it.k === 'chain' ? 4000 : 0);
  }
  // a card in its learning steps has its own plan (42-learn.js): no gaps or gremlins on top
  if (it.learn) return;
  if (it.k !== 'desc' || !it.c || !it.c.raw || it.c.deck === 'c' || (typeof gmRunTypable === 'function' && !gmRunTypable(it.c))) return;
}
function gmVarFmtEl(it, D) {
  const box = el('div', 'du-var');
  if (D && D.rule === 'blitz' && D.blitzT && !D.anim) {
    const left = Math.max(0, D.blitzMs - (Date.now() - D.blitzT)), bar = el('div', 'du-blitz' + (left < 2500 ? ' low' : '')), i = el('i');
    i.style.animationDuration = D.blitzMs + 'ms'; i.style.animationDelay = -(D.blitzMs - left) + 'ms';
    bar.appendChild(i); bar.appendChild(el('span', '', left > 0 ? '⚡ ×2 if you are fast' : '⚡ too slow: normal damage'));
    box.appendChild(bar);
  }
  if (it.fmt === 'gap') { const g = el('div', 'du-gap'); g.appendChild(el('small', '', '🕳️ write only the missing word')); g.appendChild(el('code', '', it.gap)); box.appendChild(g); }
  if (it.fmt === 'fix') { const g = el('div', 'du-fix'); g.appendChild(el('small', '', '🔧 a gremlin broke it. write it right')); g.appendChild(el('code', '', it.broken)); box.appendChild(g); }
  return box.childNodes.length ? box : null;
}

/* ------------------------------------------------------------------ hits and misses */
function gmVarSlots(D) {
  const sym = ['🍒', '🍒', '🍒', '🍋', '🍋', '❤️', '❤️', '💥', '💥', '7️⃣'], r = [pick(sym), pick(sym), pick(sym)], C = gmState();
  const n = s => r.filter(x => x === s).length;
  let dmg = 0; const got = [];
  if (n('7️⃣') === 3) { gmRunPay(25); D.me.hp = Math.min(D.me.max, D.me.hp + 3); got.push('JACKPOT +25 🪙 +3 ❤️'); }
  else {
    if (n('🍒') >= 2) { gmRunPay(4 * n('🍒')); got.push('+' + 4 * n('🍒') + ' 🪙'); }
    if (n('❤️')) { D.me.hp = Math.min(D.me.max, D.me.hp + n('❤️')); got.push('+' + n('❤️') + ' ❤️'); }
    if (n('💥')) { dmg = 2 * n('💥'); got.push('+' + dmg + ' 💥'); }
  }
  D.banner = '🎰 ' + r.join(' ') + ' → ' + (got.join(' ') || 'nothing. the house wins');
  return dmg;
}
// right answer: the hero and the floor change the damage (before the cap: no monster falls to one hit)
function gmVarHit(D, dmg, ctx) {
  const R = gmRunState(); if (!R) return dmg;
  const it = ctx.it || {}, typed = typeof duelTyping === 'function' && duelTyping(D), H = R.hero;
  if (H === 'wizard') { if (typed) dmg += 1; else dmg *= 0.8; }
  if (H === 'gambler') { const m = 0.3 + Math.random() * 2.2; dmg *= m; if (m > 2) D.banner = '🎲 ×' + m.toFixed(1) + '!'; if (Math.random() < 0.1) { gmRunPay(15); D.banner = '🎲 coins rain: +15 🪙'; } }
  if (H === 'knight') dmg -= 1;
  if (H === 'rogue' && D.run && D.run.first) { dmg *= 3; D.banner = '🗡️ BACKSTAB ×3'; }
  if (H === 'vampire') D.me.hp = Math.min(D.me.max, D.me.hp + 1);
  if (H === 'turtle') dmg *= 0.8;
  if (H === 'berserk' && D.me.hp <= D.me.max / 2) dmg *= 1.6;
  if (H === 'scholar' && (it.k === 'chain' || it.k === 'when')) dmg *= 1.5;
  const k = D.rule;
  if (k === 'blitz' && D.blitzT && Date.now() - D.blitzT <= D.blitzMs) { dmg *= 2; if (!D.banner) D.banner = '⚡ in time: ×2'; }
  if (k === 'glass') dmg *= 2;
  if (k === 'sniper') dmg *= typed ? 1.5 : 0.5;
  if (k === 'giant') dmg *= 1.5;
  if (it.fmt === 'fix') dmg += 1;
  if (k === 'jackpot') dmg += gmVarSlots(D);
  if (H === 'clown' && Math.random() < 0.2) gmVarHappen(D, true);
  return Math.max(1, dmg);
}
function gmVarHurt(D, dmg) {
  const R = gmRunState(); if (!R) return dmg;
  if (R.hero === 'knight') dmg -= 1;
  if (R.hero === 'crypto') dmg += 1;
  if (D.rule === 'glass') dmg *= 2;
  if (D.rule === 'calm') dmg += 1;
  if (R.hero === 'clown' && Math.random() < 0.2) gmVarHappen(D, true);
  return Math.max(1, Math.round(dmg));
}
const gmVarCoins = (R, D) => (R && R.hero === 'crypto' ? 2 : 1) * (D && D.rule === 'greed' ? 3 : 1);

/* ------------------------------------------------------------------ happenings */
const GM_HAPPEN = [
  ['🦆', D => { D.enemy.atk = Math.max(1, D.enemy.atk - 1); return 'a rubber duck. you explain the problem to it, ' + D.enemy.name + ' gets bored: ⚔ −1'; }],
  ['☕', D => { D.me.hp = Math.min(D.me.max, D.me.hp + 2); return 'coffee break: +2 ❤️'; }],
  ['🍕', D => { D.me.hp = Math.min(D.me.max, D.me.hp + 3); return 'the sysadmin ordered pizza: +3 ❤️'; }],
  ['🧯', D => { const n = Math.max(1, Math.round(D.enemy.max * 0.12)); D.enemy.hp = Math.max(1, D.enemy.hp - n); return D.enemy.name + ' trips over a network cable: −' + n; }],
  ['📉', D => { D.enemy.atk++; return D.enemy.name + ' read a stack overflow answer: ⚔ +1'; }],
  ['🐛', D => { const n = Math.max(1, Math.round(D.enemy.max * 0.1)); D.enemy.hp = Math.min(D.enemy.max, D.enemy.hp + n); return 'a bug crawls into ' + D.enemy.name + ': +' + n + ' health'; }],
  ['💾', D => { gmRunPay(10); return 'you find a floppy disk with coins on it: +10 🪙'; }],
  ['🐈', D => { D.combo = (D.combo || 0) + 1; return 'a cat walks over your keyboard. somehow it helps: combo +1'; }],
  ['🎵', D => { D.feverN = (D.feverN || 0) + 1; return 'a bard plays a sick riff: fever +1'; }],
  ['🔌', D => { if (D.me.hp > 2) { D.me.hp--; return 'you step on a plug. −1 ❤️'; } D.me.hp++; return 'you almost stepped on a plug. +1 ❤️ for the reflexes'; }],
  ['🍀', D => { D.luck = (D.luck || 0) + 2; return 'a four-leaf clover in the cable tray: +2 🍀'; }],
  ['🪤', D => { const n = Math.max(1, Math.round(D.enemy.max * 0.08)); D.enemy.hp = Math.max(1, D.enemy.hp - n); return D.enemy.name + ' steps into your trap: −' + n; }],
];
function gmVarHappen(D, force) {
  const [ico, fn] = pick(GM_HAPPEN), txt = fn(D);
  D.banner = ico + ' ' + txt;
  return true;
}
// every turn in a run (after the monster's own move): now and then something silly happens
function gmVarTurn(D) {
  if (!D.run || D.turn < 2 || D.enemy.hp <= 0) return;
  const p = D.rule === 'chaos' ? 0.55 : 0.06;
  if (!D.banner && Math.random() < p) gmVarHappen(D);
}

/* ------------------------------------------------------------------ the bar */
function gmVarBarEl(bar, R, D) {
  if (R.hero && GM_RUNHEROES[R.hero]) { const H = GM_RUNHEROES[R.hero], x = el('span', 'run-hero', H[0] + ' ' + H[1]); x.title = 'your hero this run: ' + H[2]; bar.appendChild(x); }
  if (D && D.rule && GM_FLOOR_RULES[D.rule]) { const r = GM_FLOOR_RULES[D.rule], x = el('span', 'run-rule', r[0] + ' ' + r[1]); x.title = 'this floor: ' + r[2]; bar.appendChild(x); }
}
