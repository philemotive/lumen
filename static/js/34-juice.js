// typeahead: the feel of a fight. an announcer for streaks (first blood, double, triple ... godlike),
// a hitmarker when you were sure and right, monsters that talk back (and laugh at your mistakes),
// a white flash and a lagging health bar on every hit.
'use strict';

const GM_ANNOUNCE = [[2, 'DOUBLE!'], [3, 'TRIPLE!'], [4, 'QUADRA!'], [5, 'PENTA!'], [6, 'RAMPAGE!'], [8, 'UNSTOPPABLE!'], [10, 'DOMINATING!'], [12, 'GODLIKE!'], [15, 'LEGENDARY!']];
function gmAnnounceFor(D, it) {
  if (D.fx && D.fx.od) return ['OVERDRIVE!', 5];
  if (it && it.k === 'chain') return ['CHAIN COMBO!', 4];
  if (it && it.k === 'vs') return ['BIG BRAIN!', 3];
  if (!D.firstBlood) { D.firstBlood = true; return ['FIRST BLOOD!', 2]; }
  let hit = null;
  for (const [n, t] of GM_ANNOUNCE) if (D.combo === n) hit = [t, Math.min(6, n)];
  if (!hit && D.combo > 15 && D.combo % 5 === 0) hit = ['LEGENDARY x' + D.combo + '!', 6];
  return hit;
}
function gmAnnounceSound(lv) {
  try { const r = gmSnd().hit.root; const steps = [0, 4, 7, 12, 16, 19].slice(0, 2 + Math.min(4, lv)); steps.forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.16, 'square', 0.04, i * 0.045)); noise(0.12, 0.05, 7000); } catch (x) { /* optional */ }
}
// the hitmarker: a short metallic tick
function gmHitmarkSound() { try { tone(3200, 2400, 0.05, 'square', 0.04); tone(4200, 3000, 0.04, 'square', 0.03, 0.02); } catch (x) { /* optional */ } }

// what the monsters say: at the start, when you miss (often about the exact trap), when they are low
const GM_TAUNT = {
  start: ['You call that a terminal?', 'I eat flags for breakfast.', 'Let us see if you read the man page.', 'Your history is full of typos.', 'Another one who googles everything.', 'I have seen your .bashrc. Brave.', 'Come on, show me your muscle memory.', 'No undo in here, human.'],
  miss: ['Ha! Read it again.', 'Close. Not close enough.', 'Did you even look at the flags?', 'That was a trap. Obviously.', 'Stack Overflow cannot save you now.', 'Wrong card, wrong life choices.', 'Your fingers were faster than your brain.', 'Oops. That one does something else.'],
  low: ['Wait... let us talk about this.', 'Okay, okay, you know your stuff.', 'Not the -9! Anything but -9!', 'I should have stayed in /dev/null.', 'This is not how my process ends...'],
  angry: ['NOW I AM ANGRY.', 'Enough! Feel my segfault!', 'You will pay for every keystroke!', 'I fork myself and come back stronger!'],
  boss: ['Kneel before root.', 'I have been running since 1970.', 'My uptime is longer than your life.', 'sudo make me a sandwich? No. sudo make you lose.'],
};
function gmTaunt(D, kind, extra) {
  const pool = GM_TAUNT[kind] || GM_TAUNT.start;
  let t = pick(pool);
  // on a trap, now and then the monster says exactly what was wrong
  if (kind === 'miss' && extra && extra.why && Math.random() < 0.5) t = 'Ha! ' + extra.why.replace(/^./, ch => ch.toUpperCase()) + '.';
  D.taunt = t;
}
// a lagging bar: the part you just took off stays white for a moment, then drains
function gmGhostHp(D, bar, pct) {
  const g = el('b', 'du-ghost');
  g.style.width = (D.ghostPct != null ? D.ghostPct : pct) + '%';
  bar.insertBefore(g, bar.firstChild);
  setTimeout(() => { g.style.width = pct + '%'; }, 30);
  D.ghostPct = pct;
}

/* ------------------------------------------------------------------ sounds that do not repeat */
// in the level game the plain effects get variants: picked at random, tuned to the key of the level,
// a little detuned each time. so a miss, a coin or a win never sounds exactly the same twice
const GM_SFX_VAR = {
  miss: [
    k => { tone(160 * k, 110 * k, 0.12, 'square', 0.035); },
    k => { tone(240 * k, 120 * k, 0.28, 'sawtooth', 0.03); tone(180 * k, 90 * k, 0.3, 'sawtooth', 0.025, 0.12); },
    k => { noise(0.12, 0.1, 200); tone(90 * k, 50 * k, 0.25, 'sine', 0.12); },
    k => { tone(420 * k, 400 * k, 0.05, 'square', 0.03); tone(300 * k, 280 * k, 0.05, 'square', 0.03, 0.07); tone(200 * k, 150 * k, 0.12, 'square', 0.03, 0.14); },
    k => { tone(600 * k, 150 * k, 0.35, 'triangle', 0.04); },
  ],
  pop: [
    k => { noise(0.07, 0.09, 1800); tone(900 * k, 1400 * k, 0.06, 'triangle', 0.05); },
    k => { tone(700 * k, 1800 * k, 0.08, 'sine', 0.05); },
    k => { noise(0.05, 0.1, 3000); tone(1200 * k, 900 * k, 0.05, 'square', 0.025); },
  ],
  coin: [
    k => { tone(988 * k, 0, 0.07, 'square', 0.03); tone(1319 * k, 0, 0.18, 'square', 0.03, 0.07); },
    k => { [0, 4, 7].forEach((s, i) => tone(1046 * k * Math.pow(2, s / 12), 0, 0.08, 'triangle', 0.04, i * 0.04)); },
    k => { tone(1568 * k, 0, 0.05, 'sine', 0.05); tone(2093 * k, 0, 0.15, 'sine', 0.04, 0.05); noise(0.05, 0.03, 8000); },
  ],
  wave: [
    k => { tone(330 * k, 660 * k, 0.25, 'sawtooth', 0.025); },
    k => { tone(110 * k, 55 * k, 0.6, 'sine', 0.15); noise(0.4, 0.06, 500); },
    k => { [0, 3, 7, 10].forEach((s, i) => tone(220 * k * Math.pow(2, s / 12), 0, 0.18, 'square', 0.03, i * 0.08)); },
  ],
  win: [
    k => { [523, 659, 784, 1047].forEach((f, i) => tone(f * k, 0, 0.22, 'triangle', 0.06, i * 0.09)); },
    k => { [392, 392, 392, 523].forEach((f, i) => tone(f * k, 0, i === 3 ? 0.5 : 0.1, 'square', 0.04, i * 0.12)); },
    k => { [0, 2, 4, 5, 7, 9, 11, 12].forEach((s, i) => tone(523 * k * Math.pow(2, s / 12), 0, 0.07, 'square', 0.03, i * 0.04)); tone(1047 * k, 0, 0.5, 'triangle', 0.05, 0.36); },
    k => { [[523, 659], [587, 740], [659, 831], [784, 988]].forEach(([a, b], i) => { tone(a * k, 0, 0.18, 'sawtooth', 0.025, i * 0.12); tone(b * k, 0, 0.18, 'triangle', 0.03, i * 0.12); }); },
  ],
  lose: [
    k => { [392, 330, 262].forEach((f, i) => tone(f * k, f * 0.97 * k, 0.3, 'sawtooth', 0.04, i * 0.16)); },
    k => { tone(300 * k, 60 * k, 1.1, 'sawtooth', 0.04); noise(0.6, 0.05, 300); },
    k => { [440, 415, 392, 370].forEach((f, i) => tone(f * k, 0, 0.35, 'triangle', 0.05, i * 0.3)); },
  ],
  star: [
    k => { tone(880 * k, 0, 0.25, 'triangle', 0.06); },
    k => { tone(1175 * k, 1760 * k, 0.2, 'sine', 0.05); tone(1760 * k, 0, 0.3, 'sine', 0.03, 0.12); },
  ],
};
if (typeof sfx === 'function' && !window.__gmSfxWrapped) {
  window.__gmSfxWrapped = true;
  const plain = sfx;
  sfx = function (name, arg) {
    try {
      if (typeof view !== 'undefined' && view === 'levels' && GM_SFX_VAR[name]) {
        const tr = (GM && GM.snd && GM.snd.mod ? GM.snd.mod.tr : 0) || 0;
        const k = Math.pow(2, tr / 12) * (1 + (Math.random() - 0.5) * 0.04);
        pick(GM_SFX_VAR[name])(k);
        return;
      }
    } catch (e) { /* fall back to the plain sound */ }
    plain(name, arg);
  };
}
// a card leaves the hand: a whoosh, never the same pitch
function gmPlaySound() { try { noise(0.14, 0.05, 1500 + Math.random() * 3000); tone(300 + Math.random() * 300, 900 + Math.random() * 600, 0.1, 'sine', 0.02); } catch (x) { /* optional */ } }

/* ------------------------------------------------------------------ the battle stage */
// a JRPG scene on top of the card game: your hero on the left, the monster on the right, a landscape
// in the colour of the chapter. your card is a spell: it flies over and hits; a miss and the monster
// jumps at you. your hero's class comes from your strongest subject.
const GM_HEROES = { net: ['🛰️', 'Packet Hunter'], linux: ['🧙', 'Shell Mage'], git: ['🥷', 'Branch Ninja'], nvim: ['🤺', 'Vim Duelist'], tmux: ['🧝', 'Pane Ranger'], c: ['🦾', 'Pointer Knight'] };
const GM_SPELL = { net: '📡', linux: '🔥', git: '🌿', nvim: '✴️', tmux: '🌀', c: '⚙️' };
function gmHero() {
  let best = 'linux', bv = -1;
  for (const d of GM_DECKS) { const v = gmSkill(d); if (v > bv) { bv = v; best = d; } }
  let [ico, title] = GM_HEROES[best];
  let lv = Math.max(1, Math.round(GM_DECKS.reduce((a, d) => a + gmSkill(d), 0) / GM_DECKS.length)), scale = 1;
  // your figure (46-xp.js): an atom at level 1 that evolves and grows with your xp
  if (typeof gmXpLevel === 'function') { lv = gmXpLevel(gmXp()).lv; const e = gmEvoOf(lv); ico = e[1]; title = e[2]; scale = gmEvoScale(lv); }
  return { ico, title, lv, deck: best, scale };
}
function gmStageEl(D, g, foe) {
  const bs = el('div', 'bs' + (g.spec.boss ? ' boss' : '') + (D.phase >= 2 ? ' angry' : ''));
  bs.appendChild(el('div', 'bs-sky'));
  bs.appendChild(el('div', 'bs-hills'));
  bs.appendChild(el('div', 'bs-hills far'));
  bs.appendChild(el('div', 'bs-ground'));
  const h = gmHero(), hero = el('div', 'bs-hero');
  { const hi = el('div', 'bs-hero-ico', h.ico); if (h.scale) hi.style.fontSize = 'calc(' + h.scale.toFixed(2) + ' * clamp(72px, 11vh, 110px))'; hero.appendChild(hi); }
  const tag = el('div', 'bs-tag');
  tag.appendChild(el('b', '', h.title));
  tag.appendChild(el('small', '', 'Lv ' + h.lv));
  hero.appendChild(tag);
  if (g.shield) hero.appendChild(el('div', 'bs-shield', '🛡️'));
  if (D.fx && D.fx.kind === 'hurt') { hero.appendChild(el('div', 'bs-claw', '✶')); hero.appendChild(el('div', 'bs-hdmg', '-' + D.fx.dmg)); }
  if (D.fx && D.fx.kind === 'block') hero.appendChild(el('div', 'bs-hdmg block', '🛡️ blocked'));
  if (typeof gmHeroGear === 'function') { try { gmHeroGear(hero); } catch (e) { /* gear is decoration */ } }
  bs.appendChild(hero);
  foe.classList.add('bs-foe');
  bs.appendChild(foe);
  // the spell: the subject of the card you played, bigger for crits and overdrive
  if (D.fx && (D.fx.kind === 'hit' || D.fx.kind === 'half')) {
    const it = D.intent, card = it && (it.k === 'chain' ? it.cs[Math.max(0, it.step - (D.fx.kind === 'half' ? 1 : 0))] : it.c);
    const sp = el('div', 'bs-shot' + (D.fx.crit ? ' crit' : '') + (D.fx.od ? ' od' : ''), D.fx.od ? '⚡' : it && it.k === 'vs' ? '🧠' : GM_SPELL[card ? card.deck : 'linux'] || '✦');
    bs.appendChild(sp);
    if (D.fx.kind === 'hit') bs.appendChild(el('div', 'bs-boom' + (D.fx.crit || D.fx.od ? ' big' : ''), D.fx.od ? '💥' : '✸'));
  }
  // the living world behind the fight (40-scene.js)
  if (typeof scAttach === 'function') { try { scAttach(bs, g, D); } catch (e) { console.error('scene', e); } }
  return bs;
}
