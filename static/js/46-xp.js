// your figure: it starts as an atom and evolves (and grows) with your xp. xp comes from learning and playing:
// a right answer 1 (written 3), a card that levels up 5, a card learned 25, a floor cleared 10 (elite 20, boss 40).
// every level needs a bit more than the one before, so the early levels come quickly and the late ones mean something
// 99 levels, a new form every level: from an atom through life, people, machines and myths into the cosmos
const GM_EVO = [
  ['⚛️', 'Atom'], ['💧', 'Droplet'], ['🫧', 'Bubble'], ['🧪', 'Molecule'], ['🧬', 'DNA'], ['🦠', 'Microbe'], ['🧫', 'Colony'], ['🪸', 'Coral'], ['🪼', 'Jellyfish'], ['🐚', 'Shell'],
  ['🦐', 'Shrimp'], ['🦀', 'Crab'], ['🐌', 'Snail'], ['🪱', 'Worm'], ['🐛', 'Caterpillar'], ['🐜', 'Ant'], ['🐝', 'Bee'], ['🦋', 'Butterfly'], ['🐞', 'Ladybug'], ['🕷️', 'Spider'],
  ['🦂', 'Scorpion'], ['🐟', 'Fish'], ['🐠', 'Reef fish'], ['🐡', 'Blowfish'], ['🦑', 'Squid'], ['🐙', 'Octopus'], ['🦈', 'Shark'], ['🐸', 'Frog'], ['🦎', 'Lizard'], ['🐍', 'Snake'],
  ['🐢', 'Turtle'], ['🐊', 'Crocodile'], ['🦖', 'T-Rex'], ['🦕', 'Sauropod'], ['🐣', 'Hatchling'], ['🐦', 'Bird'], ['🦜', 'Parrot'], ['🦉', 'Owl'], ['🦅', 'Eagle'], ['🦇', 'Bat'],
  ['🐁', 'Mouse'], ['🐇', 'Rabbit'], ['🦔', 'Hedgehog'], ['🦊', 'Fox'], ['🐺', 'Wolf'], ['🐗', 'Boar'], ['🐻', 'Bear'], ['🐼', 'Panda'], ['🦁', 'Lion'], ['🐅', 'Tiger'],
  ['🐘', 'Elephant'], ['🦍', 'Gorilla'], ['🐒', 'Monkey'], ['🧍', 'Human'], ['🏃', 'Runner'], ['🧗', 'Climber'], ['🧑‍🌾', 'Farmer'], ['🧑‍🔧', 'Mechanic'], ['🧑‍🔬', 'Scientist'], ['🧑‍💻', 'Hacker'],
  ['🧑‍🚀', 'Astronaut'], ['🥷', 'Ninja'], ['🧝', 'Elf'], ['🧙', 'Wizard'], ['🧛', 'Vampire'], ['🧞', 'Genie'], ['🧜', 'Merfolk'], ['🦸', 'Hero'], ['🦹', 'Mastermind'], ['🤖', 'Robot'],
  ['🦾', 'Cyborg'], ['👾', 'Glitch'], ['👽', 'Alien'], ['🛸', 'Mothership'], ['🐲', 'Dragon whelp'], ['🐉', 'Dragon'], ['🦄', 'Unicorn'], ['🔥', 'Flame spirit'], ['⚡', 'Storm'], ['🌪️', 'Tornado'],
  ['🌋', 'Volcano'], ['🏔️', 'Mountain'], ['🌊', 'Ocean'], ['🌳', 'World tree'], ['🌙', 'Moon'], ['🪐', 'Planet'], ['🌍', 'World'], ['☀️', 'Star'], ['🌟', 'Supernova'], ['💫', 'Nebula'],
  ['☄️', 'Comet'], ['🌠', 'Shooting star'], ['🌌', 'Galaxy'], ['🕳️', 'Black hole'], ['♾️', 'Infinity'], ['🔮', 'Oracle'], ['👁️', 'All-seeing eye'], ['💎', 'Diamond mind'], ['👑', 'root'],
];
const GM_MAX_LV = GM_EVO.length;   // 99
// the runescape curve, scaled to this game: every level about 10% more than the one before, plus a little
// base, so the first levels come in minutes and level 92 is about half the way to 99
const GM_XP_AT = [0, 0];   // GM_XP_AT[L]: total xp to reach level L
for (let l = 1; l < GM_MAX_LV; l++) GM_XP_AT[l + 1] = GM_XP_AT[l] + 30 + Math.floor(Math.floor(l + 300 * Math.pow(2, l / 7)) / 4 / 120);
function gmXpLevel(xp) {
  let lv = 1;
  while (lv < GM_MAX_LV && xp >= GM_XP_AT[lv + 1]) lv++;
  if (lv >= GM_MAX_LV) return { lv, into: 0, need: 0, max: true };
  return { lv, into: xp - GM_XP_AT[lv], need: GM_XP_AT[lv + 1] - GM_XP_AT[lv] };
}
const gmEvoOf = lv => { const e = GM_EVO[Math.max(1, Math.min(GM_MAX_LV, lv)) - 1]; return [lv, e[0], e[1]]; };
const gmEvoNext = lv => (lv < GM_MAX_LV ? gmEvoOf(lv + 1) : null);
// the size of the figure: small as an atom, big at the end
const gmEvoScale = lv => 0.5 + 0.8 * Math.min(1, (lv - 1) / (GM_MAX_LV - 1));
function gmXp() { const C = gmState(); if (C.hxp == null) C.hxp = 0; return C.hxp; }
function gmXpAdd(n, why) {
  if (!n || !DB || !DB.hero) return;
  const C = gmState(), before = gmXpLevel(gmXp()).lv;
  C.hxp = gmXp() + n;
  const after = gmXpLevel(C.hxp).lv;
  if (after > before) gmXpLevelUp(before, after);
}
// every level a new form. in a fight only a short note (no interruption), outside a fight the big moment
function gmXpLevelUp(from, to) {
  if (view === 'ocean') return;
  if (view === 'lumen') { if (typeof sfx === 'function') sfx('level'); if (typeof toast === 'function') toast('level ' + to + '!'); return; }
  const e0 = gmEvoOf(from), e1 = gmEvoOf(to);
  if (typeof sfx === 'function') sfx('level');
  if (gmScreen === 'relay') return;  // Relay displays levels inline.
  const inFight = gmScreen === 'play' && GM && GM.phase === 'play';
  if (inFight) { if (typeof gmEvoFx === 'function') gmEvoFx(e0, e1, to); else if (typeof toast === 'function') toast(e0[1] + ' → ' + e1[1] + '  level ' + to + ': ' + e1[2]); return; }
  const old = document.querySelector('.evo-ov'); if (old) old.remove();
  const ov = el('div', 'evo-ov' + (to >= GM_MAX_LV ? ' max' : '')), card = el('div', 'evo');
  card.appendChild(el('small', 'evo-k', to >= GM_MAX_LV ? 'level 99 · the end of the road' : 'level ' + to + ' · you evolved'));
  const row = el('div', 'evo-row');
  row.appendChild(el('span', 'evo-a', e0[1])); row.appendChild(el('span', 'evo-arrow', '→')); row.appendChild(el('span', 'evo-b', e1[1]));
  card.appendChild(row);
  card.appendChild(el('b', 'evo-name', e1[2]));
  const nx = gmEvoNext(to);
  if (nx) card.appendChild(el('span', 'evo-next', 'next: ' + nx[1] + ' ' + nx[2]));
  ov.appendChild(card);
  ov.onclick = () => ov.remove();
  setTimeout(() => { if (ov.isConnected) ov.remove(); }, 2800);
  document.body.appendChild(ov);
}
// your figure on the home: icon (its size grows), level, xp bar, the next form
function gmXpEl() {
  const xp = gmXp(), L = gmXpLevel(xp), e = gmEvoOf(L.lv), nx = gmEvoNext(L.lv);
  const box = el('div', 'xpf');
  const fig = el('div', 'xpf-fig', e[1]);
  fig.style.fontSize = Math.round(64 * gmEvoScale(L.lv)) + 'px';
  box.appendChild(fig);
  const t = el('div', 'xpf-t');
  const h = el('div', 'xpf-h'); h.appendChild(el('b', '', e[2])); h.appendChild(el('span', 'lv', 'Lv ' + L.lv)); t.appendChild(h);
  const bar = el('div', 'xpf-bar'), fill = el('i'); fill.style.width = (L.max ? 100 : Math.round(L.into / L.need * 100)) + '%'; bar.appendChild(fill); t.appendChild(bar);
  t.appendChild(el('small', '', L.max ? 'level 99: every form found. ' + xp.toLocaleString('en') + ' xp' : L.into.toLocaleString('en') + ' / ' + L.need.toLocaleString('en') + ' xp to level ' + (L.lv + 1) + (nx ? ' · next: ' + nx[1] + ' ' + nx[2] : '') + ' · ' + xp.toLocaleString('en') + ' xp in all'));
  box.title = 'xp: a right answer 1 (written 3), a card that levels up 5, a card learned 25, a floor cleared 10 (elite 20, boss 40)';
  box.appendChild(t);
  return box;
}
