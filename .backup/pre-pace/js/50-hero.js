// the hero of a run levels up (brotato): every run starts at ⭐ 1 and grows with what you do for your memory.
//   run xp       a written answer 3, a picked card 1, a revenge card fixed +3, a card in its learning steps +2,
//                writing a missed card once (cover, copy, compare) 2, a room cleared 2. so the hero grows
//                fastest when you learn the way that works best: from memory, and fixing your mistakes
//   level up     in a fight only a short flash (the fight never waits). back on the map: pick 1 of 3 upgrades
//   the look     your figure on the stage puts on its gear: an aura from ⭐ 3, a ring of stars from ⭐ 5,
//                a crown from ⭐ 7, wings from ⭐ 10. a new run starts plain again
const GM_LVUP = {
  vital: ['💪', 'Vitality', '+5 max health'],
  sharp: ['⚔️', 'Sharp mind', '+1 damage on every right answer'],
  skin: ['🪨', 'Thick skin', 'monsters hit you 1 less'],
  calm: ['🧘', 'Calm', 'monsters attack on their own 1 turn later'],
  scribe: ['✍️', 'Scribe', 'written answers +50% damage'],
  prey: ['🎯', 'Hunter', 'monsters have 10% less health'],
  mend: ['💖', 'Second breath', 'heal to full health now'],
  purse: ['💰', 'Pocket money', '+20 🪙 now'],
  bombs: ['💣', 'Demolition', '+2 bombs now'],
};
const gmRunLvNeed = lv => 25 + 15 * (lv - 1);   // xp from level lv to lv + 1
function gmRunLv(R) { if (!R) return { lv: 1, into: 0, need: gmRunLvNeed(1) }; if (!R.rlv) { R.rlv = 1; R.rxp = 0; } return { lv: R.rlv, into: R.rxp, need: gmRunLvNeed(R.rlv) }; }
function gmRunXp(R, n) {
  if (!R || !n) return;
  gmRunLv(R);
  R.rxp += n;
  let up = 0;
  while (R.rxp >= gmRunLvNeed(R.rlv)) { R.rxp -= gmRunLvNeed(R.rlv); R.rlv++; R.lvPend = (R.lvPend || 0) + 1; up++; }
  if (!up) return;
  if (typeof gmTrophy === 'function') gmTrophy('rlv', R.rlv);
  const inFight = typeof gmScreen !== 'undefined' && gmScreen === 'play' && GM && GM.D;
  if (inFight) gmHeroLvFx(R.rlv);
  else gmLvPickSoon();
}
// a flash over the hero: the fight goes on
function gmHeroLvFx(lv) {
  const fx = el('div', 'hl-fx');
  fx.appendChild(el('b', '', '⭐ LEVEL ' + lv));
  fx.appendChild(el('small', '', 'pick an upgrade on the map'));
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 1900);
  if (typeof sfx === 'function') sfx('level');
}
// the pick waits until nothing else is on screen (the floor transition, an item, the loot)
function gmLvPickSoon(tries) {
  tries = tries || 0;
  const R = typeof gmRunState === 'function' ? gmRunState() : null;
  if (!R || !(R.lvPend > 0) || document.querySelector('.lu-ov')) return;
  if (gmScreen !== 'runmap' || document.querySelector('.fl-ov, .ig-ov, .lp, .ms-ov, .pt-ov, .hk-ov, .wb-ov, .evo-ov, .tm-ov, .or-ov, .dk-ov')) { if (tries < 60) setTimeout(() => gmLvPickSoon(tries + 1), 400); return; }
  gmLvPick(R);
}
function gmLvPick(R) {
  const keys = shuffle(Object.keys(GM_LVUP).filter(k => !(k === 'mend' && R.hp >= R.max) && !(k === 'vital' && R.max >= GM_HP_CAP) && !(GM_PERK_MAX[k] && gmPerkN(R, k) >= GM_PERK_MAX[k]))).slice(0, 3);
  const ov = el('div', 'lu-ov'), card = el('div', 'lu');
  card.appendChild(el('small', 'lu-k', '⭐ level ' + (R.rlv - R.lvPend + 1) + (R.lvPend > 1 ? ' · ' + R.lvPend + ' picks waiting' : '')));
  card.appendChild(el('h2', '', 'Your hero grows'));
  const row = el('div', 'lu-row');
  let done = false;
  const take = k => {
    if (done) return; done = true;
    document.removeEventListener('keydown', key, true);
    gmLvApply(R, k);
    R.lvPend = Math.max(0, (R.lvPend || 1) - 1);
    gmSave();
    ov.classList.add('out');
    setTimeout(() => { ov.remove(); if (typeof renderLevels === 'function') renderLevels(); if (R.lvPend > 0) gmLvPickSoon(); }, 220);
    if (typeof sfx === 'function') sfx('star');
  };
  keys.forEach((k, i) => {
    const [ico, name, what] = GM_LVUP[k], b = el('button', 'lu-c');
    b.style.animationDelay = i * 0.07 + 's';
    b.appendChild(el('span', 'lu-n', String(i + 1)));
    b.appendChild(el('span', 'lu-ico', ico));
    b.appendChild(el('b', '', name));
    b.appendChild(el('span', 'lu-what', what));
    const have = typeof gmPerkN === 'function' ? gmPerkN(R, k) : 0;
    if (have) b.appendChild(el('small', 'lu-have', 'you have ' + have));
    b.onclick = () => take(k);
    row.appendChild(b);
  });
  card.appendChild(row);
  card.appendChild(el('small', 'lu-keys', '1 2 3 picks'));
  const key = e => { if (['1', '2', '3'].includes(e.key) && keys[+e.key - 1]) { e.preventDefault(); e.stopPropagation(); take(keys[+e.key - 1]); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); take(keys[0]); } else e.stopPropagation(); };
  document.addEventListener('keydown', key, true);
  ov.appendChild(card);
  document.body.appendChild(ov);
  if (typeof sfx === 'function') sfx('level');
}
function gmLvApply(R, k) {
  if (k === 'mend') { R.hp = R.max; return; }
  if (k === 'purse') { if (typeof gmRunPay === 'function') gmRunPay(20); return; }
  if (k === 'bombs') { R.bombs = (R.bombs || 0) + 2; return; }
  R.perks = R.perks || [];
  R.perks.push(k);
  if (k === 'vital') { R.max += 5; R.hp += 5; if (typeof gmRunCap === 'function') gmRunCap(R); }
}
// the gear on the stage: what your hero has grown into this run
function gmHeroGear(hero) {
  const R = typeof gmRunState === 'function' ? gmRunState() : null;
  if (!R || !GM || !GM.run) return;
  const lv = gmRunLv(R).lv;
  hero.classList.add('rl');
  if (lv >= 3) hero.classList.add('rl-aura');
  if (lv >= 5) { const ring = el('div', 'rl-ring'); for (let i = 0; i < Math.min(8, lv - 2); i++) { const s = el('i', '', '✦'); s.style.setProperty('--a', (i * 360 / Math.min(8, lv - 2)) + 'deg'); ring.appendChild(s); } hero.appendChild(ring); }
  if (lv >= 7) hero.appendChild(el('div', 'rl-crown', '👑'));
  if (lv >= 10) { hero.appendChild(el('div', 'rl-wing l', '🪽')); hero.appendChild(el('div', 'rl-wing r', '🪽')); }
  const tag = hero.querySelector('.bs-tag small');
  if (tag) tag.textContent += ' · ⭐ ' + lv;
}
// on the map: the hero's level and its bar
function gmRunLvEl(R) {
  const L = gmRunLv(R), x = el('span', 'mp-rlv');
  x.appendChild(document.createTextNode('⭐ ' + L.lv));
  const bar = el('i'), f = el('b'); f.style.width = Math.round(L.into / L.need * 100) + '%'; bar.appendChild(f); x.appendChild(bar);
  x.title = 'your hero this run: ' + L.into + ' / ' + L.need + ' xp to ⭐ ' + (L.lv + 1) + '. a written answer 3, a picked card 1, a fixed mistake more. every level: pick an upgrade';
  return x;
}
