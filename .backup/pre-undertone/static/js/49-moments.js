// the moments: progress you can see while you play, without stopping the fight.
//   a card levels up     a mini card slides in from the side, its level ticks up, the new pip pops in
//   a card is learned    the same card in gold: 🎓 learned (3 right, spread out)
//   your figure evolves  in a fight: the old form shrinks, the new one bursts out with rays (outside a fight the
//                        big overlay of 46-xp.js)
// all of them are pointer-events: none and go by themselves: the fight never waits for them
const GM_DECK_HUE = { linux: 150, nvim: 120, tmux: 190, net: 320, git: 25, c: 220 };

function gmMomentSlot() {
  let wrap = document.getElementById('mo-stack');
  if (!wrap) { wrap = el('div', 'mo-stack'); wrap.id = 'mo-stack'; document.body.appendChild(wrap); }
  return wrap;
}
// kind: 'up' (a level up) or 'learned'
function gmCardLvFx(c, from, to, kind) {
  if (!c || !c.keys) return;
  const wrap = gmMomentSlot();
  while (wrap.children.length >= 3) wrap.firstChild.remove();
  const m = el('div', 'mo-card' + (kind === 'learned' ? ' learned' : kind === 'stuck' ? ' stuck' : ''));
  m.style.setProperty('--h', GM_DECK_HUE[c.deck] != null ? GM_DECK_HUE[c.deck] : 200);
  const top = el('div', 'mo-top');
  top.appendChild(el('span', '', (typeof SUBJ_ICO !== 'undefined' ? SUBJ_ICO[c.deck] || '' : '') + ' ' + (typeof SUBJ_NAME !== 'undefined' ? SUBJ_NAME[c.deck] || c.deck : c.deck)));
  top.appendChild(el('b', '', kind === 'learned' ? '🎓 LEARNED' : kind === 'stuck' ? '🌙 IT STUCK' : '▲ LEVEL UP'));
  m.appendChild(top);
  const shown = c.deck === 'tmux' && !c.raw ? c.keys.replace(/<C-(.)>/g, 'C-$1 ').replace('<Space>', 'Space') : c.keys;
  m.appendChild(el('code', 'mo-keys', shown.length > 34 ? shown.slice(0, 33) + '…' : shown));
  if (kind === 'learned') m.appendChild(el('small', 'mo-sub', 'it comes back tomorrow, after a night'));
  else if (kind === 'stuck') m.appendChild(el('small', 'mo-sub', 'still right after a night: your sleep did its job · +5 xp'));
  else {
    const lv = el('div', 'mo-lv');
    const n = el('span', 'mo-n');
    n.appendChild(el('i', 'a', 'Lv ' + from));
    n.appendChild(el('i', 'b', 'Lv ' + to));
    lv.appendChild(n);
    const pips = el('span', 'mo-pips');
    // card level = box + 1: six pips, the box count is lit
    for (let i = 0; i < 6; i++) pips.appendChild(el('i', i < to - 2 ? 'on' : i === to - 2 ? 'on new' : ''));
    lv.appendChild(pips);
    m.appendChild(lv);
    const days = typeof GM_S_LV !== 'undefined' ? GM_S_LV[Math.max(0, Math.min(GM_S_LV.length - 1, to - 2))] : null;
    if (days) m.appendChild(el('small', 'mo-sub', 'your memory holds it ' + days + '+ day' + (days > 1 ? 's' : '')));
  }
  m.appendChild(el('span', 'mo-shine'));
  wrap.appendChild(m);
  setTimeout(() => { m.classList.add('out'); setTimeout(() => m.remove(), 400); }, 2300);
  if (typeof sfx === 'function') setTimeout(() => sfx(kind === 'up' ? 'level' : 'star'), 150);
}

// the figure evolves in a fight: a burst in the middle of the screen, over in two seconds
function gmEvoFx(e0, e1, lv) {
  const old = document.querySelector('.mo-evo'); if (old) old.remove();
  const fx = el('div', 'mo-evo');
  if (typeof gmTierHue === 'function') fx.style.setProperty('--hue', gmTierHue(lv));
  fx.appendChild(el('div', 'mo-rays'));
  fx.appendChild(el('div', 'mo-old', e0[1]));
  fx.appendChild(el('div', 'mo-new', e1[1]));
  const t = el('div', 'mo-evo-t');
  t.appendChild(el('small', '', 'level ' + lv + ' · evolved'));
  t.appendChild(el('b', '', e1[2]));
  fx.appendChild(t);
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 2400);
}

// the last hit: a white flash and K.O. (a guardian gets the big one). over the result screen, no waiting
function gmKoFx(big, enemy) {
  const fx = el('div', 'ko-fx' + (big ? ' big' : ''));
  fx.appendChild(el('div', 'ko-flash'));
  const t = el('div', 'ko-t');
  t.appendChild(el('b', '', big ? 'K.O.!' : 'K.O.'));
  if (big && enemy) t.appendChild(el('small', '', enemy.ico + ' ' + enemy.name + ' falls'));
  fx.appendChild(t);
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), big ? 1500 : 900);
}
