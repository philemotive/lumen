// typeahead: the save. gold, city stars, the base, skills and the lab live in DB.hero
// and are written to the server as a whole (POST /api/hero). the name is historical.
'use strict';

let heroSaveT = 0;
function hero() { return DB.hero; }
function saveHero() {
  clearTimeout(heroSaveT);
  heroSaveT = setTimeout(() => postJson('/api/hero', { hero: DB.hero }).catch(() => toast('could not save your progress - is server.py still running?')), 150);
}
function heroLevel() { return levelInfo(totalXp()).lvl; }
function unlockLvl() { return Math.max(heroLevel(), (DB.hero && DB.hero.peak) || 0); }
// the level before the slower curve: nothing you had unlocked is taken away
function oldLevel(xp) { let l = 1, n = 200; while (xp >= n) { xp -= n; l++; n = 100 + 100 * l; } return l; }

// things that happened during a result and want a moment on screen afterwards
let heroPending = [];

function initHero() {
  const h = DB.hero && typeof DB.hero === 'object' ? DB.hero : {};
  DB.hero = h;
  if (typeof h.gold !== 'number') h.gold = 0;
  h.mat = h.mat && typeof h.mat === 'object' ? h.mat : {};
  if (!h.curve2) { h.peak = oldLevel(totalXp()); h.curve2 = 1; }
  // the character, its gear and the hunt are gone. what they left behind is folded in:
  // essence (from fights) becomes glass, everything else is dropped
  if (!h.v14) {
    h.v14 = 1;
    if (h.mat.essence) { h.mat.glass = (h.mat.glass || 0) + h.mat.essence; delete h.mat.essence; }
    for (const k of ['eq', 'bag', 'kills', 'best', 'potions', 'tier', 'seq', 'potDay', 'potToday', 'sigilDay', 'up', 'sigil', 'hp', 'target', 'focus', 'runs', 'maxRar']) delete h[k];
    if (h.base) for (const k of ['forge', 'market', 'barracks', 'shrine']) delete h.base[k];
  }
  skState();
  const today = todayNum();
  // districts you own pay rent every night
  if (h.day && h.day < today) {
    const inc = turfIncome();
    if (inc) { h.gold += inc; setTimeout(() => toast('your districts paid ' + inc + ' gold overnight'), 1500); }
  }
  if (h.day !== today) h.day = today;
  saveHero();
  sagaInit();
}

function hideTip() { $('#tip').classList.remove('on', 'rich'); }
