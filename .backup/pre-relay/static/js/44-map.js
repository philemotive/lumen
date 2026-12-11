// the floor as a map of rooms, the way isaac does it. you click where you want to go (any room next to one you
// have been in; arrows or wasd step from where you stand). the guardian room is always the farthest dead end:
// beat it and you go down. on the way: fight rooms (small fights: coins, bombs, hearts), a treasure room (a free
// item), the shop, sometimes the library (the bookworm asks the cards you are about to forget and guards an item)
// or a devil room (an epic item for 3 max health), and a hidden secret room: bomb a wall next to it to find it.
// you never have to clear everything: every detour is a risk to your health and a chance at something good.
const GM_MAP_W = 9, GM_MAP_H = 7;
const GM_ROOM = {
  start: ['🏁', 'start', 'where you came down'],
  fight: ['👹', 'monster room', 'a smaller fight: coins, sometimes a bomb or a heart'],
  boss: ['👑', 'guardian', 'the guardian of the floor. beat it to go down'],
  treasure: ['🎁', 'treasure room', 'a free item'],
  shop: ['🛒', 'shop', 'items, hearts and bombs for coins'],
  library: ['📚', 'library', 'the bookworm asks your due cards and guards an item'],
  devil: ['😈', 'devil room', 'an epic item for 3 max health'],
  duck: ['🦆', 'rubber duck', 'explain three commands out loud, then judge yourself: no damage'],
  oracle: ['🔮', 'oracle', 'commands shown, you say what they do: no damage, a reward for all right'],
  terminal: ['💻', 'terminal', 'a real job in several steps, written from memory: coins, run xp, an item if clean'],
  secret: ['❓', 'secret room', 'found it!'],
};
const gmMK = (x, y) => x + ',' + y;
// the run has its own coins, like the pennies in isaac: they start near zero every run, so the shop is a real
// choice. outside a run (and what is left when a run ends) it is silver
const gmPurse = () => { const R = typeof gmRunState === 'function' ? gmRunState() : null; return R ? (R.gold || 0) : gmState().coins; };
function gmRunPay(n) {
  n = Math.round(n || 0);
  if (!n) return;
  const C = gmState(), R = C.run;
  if (R) { R.gold = (R.gold || 0) + n; R.goldAll = (R.goldAll || 0) + n; } else C.coins += n;
}
const GM_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function gmMapGen(R) {
  const f = R.floor, rooms = {}, sx = 4, sy = 3;
  const nb = (x, y) => GM_DIRS.map(([dx, dy]) => rooms[gmMK(x + dx, y + dy)]).filter(Boolean);
  const free = (x, y) => x >= 0 && y >= 0 && x < GM_MAP_W && y < GM_MAP_H && !rooms[gmMK(x, y)];
  const add = (x, y, t) => (rooms[gmMK(x, y)] = { x, y, t: t || 'fight', v: false, d: false });
  add(sx, sy, 'start');
  const n = Math.min(10, 4 + Math.floor(f / 2));
  for (let tries = 0; Object.keys(rooms).length < n && tries < 400; tries++) {
    const r = pick(Object.values(rooms)), [dx, dy] = pick(GM_DIRS), x = r.x + dx, y = r.y + dy;
    if (free(x, y) && nb(x, y).length === 1) add(x, y);
  }
  // distances from the start
  const dist = {}, q = [rooms[gmMK(sx, sy)]]; dist[gmMK(sx, sy)] = 0;
  while (q.length) { const r = q.shift(); for (const o of nb(r.x, r.y)) { const k = gmMK(o.x, o.y); if (dist[k] == null) { dist[k] = dist[gmMK(r.x, r.y)] + 1; q.push(o); } } }
  // a dead end hung on a room: a special room is always a dead end
  const deadEnd = avoidStart => {
    const cands = [];
    for (const r of Object.values(rooms)) {
      if (r.t !== 'fight' || (avoidStart && dist[gmMK(r.x, r.y)] < 1)) continue;
      for (const [dx, dy] of GM_DIRS) { const x = r.x + dx, y = r.y + dy; if (free(x, y) && nb(x, y).length === 1) cands.push([x, y, r]); }
    }
    return cands.length ? pick(cands) : null;
  };
  // the guardian: the farthest room gets a dead end behind it
  const far = Object.values(rooms).filter(r => r.t === 'fight').sort((a, b) => dist[gmMK(b.x, b.y)] - dist[gmMK(a.x, a.y)]);
  let bossAt = null;
  for (const r of far) { for (const [dx, dy] of shuffle(GM_DIRS.slice())) { const x = r.x + dx, y = r.y + dy; if (free(x, y) && nb(x, y).length === 1) { bossAt = [x, y]; break; } } if (bossAt) break; }
  if (!bossAt) { const d = deadEnd(false); bossAt = d ? [d[0], d[1]] : [sx + 1, sy]; }
  add(bossAt[0], bossAt[1], 'boss');
  const special = ['treasure'];
  if (f >= 2) special.push('shop');
  if (Math.random() < 0.5) special.push('library');
  if (f >= 3 && Math.random() < 0.3) special.push('devil');
  if (f >= 2 && Math.random() < 0.35 && gmState().intro.length >= 12) special.push('oracle');
  else if (f >= 2 && Math.random() < 0.3 && gmState().intro.length >= 8) special.push('duck');
  let mission = null;
  if (f >= 2 && Math.random() < 0.45 && typeof gmTermMissions === 'function') { const ms = gmTermMissions().filter(id => !(R.termDone || []).includes(id)); if (ms.length) { mission = pick(ms); special.push('terminal'); } }
  for (const t of special) { const d = deadEnd(true); if (d) { const r = add(d[0], d[1], t); if (t === 'terminal') r.mission = mission; } }
  // the secret room: an empty spot next to as many rooms as possible (it stays hidden)
  let best = null, bn = 1;
  for (let x = 0; x < GM_MAP_W; x++) for (let y = 0; y < GM_MAP_H; y++) {
    if (!free(x, y)) continue;
    const k = nb(x, y).filter(r => r.t !== 'boss').length;
    if (k > bn || (k === bn && Math.random() < 0.3)) { best = [x, y]; bn = k; }
  }
  if (best) { const s = add(best[0], best[1], 'secret'); s.hidden = true; }
  rooms[gmMK(sx, sy)].v = rooms[gmMK(sx, sy)].d = true;
  return { f, rooms, at: gmMK(sx, sy) };
}
const gmMapRoom = (M, x, y) => M.rooms[gmMK(x, y)];
const gmMapNb = (M, r) => GM_DIRS.map(([dx, dy]) => gmMapRoom(M, r.x + dx, r.y + dy)).filter(o => o && !o.hidden);
// a room you can go to: next to a room you have been in (you cannot leave a fight room before it is won)
const gmMapCan = (M, r) => !!r && !r.hidden && (r.v || gmMapNb(M, r).some(o => o.v));
// you see the rooms you have been in, and the doors around them (special rooms show what they are)
const gmMapSeen = (M, r) => !!r && !r.hidden && (r.v || gmMapNb(M, r).some(o => o.v));

/* ------------------------------------------------------------------ entering the floor and rooms */
function gmMapFloor() {
  const C = gmState(), R = C.run;
  if (!R) return;
  gmRunFix(R);
  if (R.bombs == null) R.bombs = 1;
  if (!R.map || R.map.f !== R.floor) {
    R.map = gmMapGen(R);
    // where learning stood when this floor began: the floor screen shows what this floor added
    const rp = R.rep || { right: 0, wrong: 0, ups: [] };
    R.flRep = { f: R.floor, r: rp.right || 0, w: rp.wrong || 0, u: (rp.ups || []).length };
  }
  GM = null;
  gmScreen = 'runmap';
  if (typeof grooveStop === 'function') grooveStop();
  if (view !== 'levels') showView('levels');
  gmSave();
  renderLevels();
  if (typeof gmFlowTransition === 'function') gmFlowTransition(R, R.floor, false, false, null);
}
function gmMapGo(key) {
  const R = gmRunState(); if (!R || !R.map) return;
  const M = R.map, r = M.rooms[key];
  if (!gmMapCan(M, r)) return;
  if (typeof sfx === 'function') sfx('pop');
  // a fight room counts as entered only once it is won: no walking out of a fight
  if (!r.d && (r.t === 'fight' || r.t === 'library' || r.t === 'boss')) { gmSave(); gmRunFight(r.t === 'fight' ? 'room' : r.t === 'library' ? 'library' : 'main'); GM.mapKey = key; if (typeof gmFightResume === 'function') { gmFightResume(key); gmFightKeep(GM); renderLevels(); } return; }
  M.at = key;
  { const C0 = gmState(); C0.roomSeen = C0.roomSeen || {}; C0.roomSeen[r.t] = 1; }
  const first = !r.v;
  r.v = true;
  if (!r.d) {
    if (r.t === 'treasure') { r.d = true; const k = gmRunGain(R, gmRunItem(R, null)); gmSave(); renderLevels(); gmItemGet(k, '🎁 treasure room'); return; }
    if (r.t === 'secret') { r.d = true; gmMapSecret(R); return; }
  }
  if (r.t === 'shop') { gmSave(); renderLevels(); gmMapShop(R); return; }
  if (r.t === 'devil' && !r.d) { gmSave(); renderLevels(); gmMapDevil(R, r); return; }
  if (r.t === 'duck' && !r.d && typeof gmDuckOpen === 'function') { gmSave(); renderLevels(); gmDuckOpen(R, r); return; }
  if (r.t === 'oracle' && !r.d && typeof gmOracleOpen === 'function') { gmSave(); renderLevels(); gmOracleOpen(R, r); return; }
  if (r.t === 'terminal' && !r.d && typeof gmTermOpen === 'function') { R.termDone = (R.termDone || []).concat(r.mission ? [r.mission] : []); gmSave(); renderLevels(); gmTermOpen(R, r); return; }
  if (first) gmSave();
  renderLevels();
}
// a fight room is over: back to the map (or the run is over)
function gmMapFightEnd(g, won) {
  const R = gmRunState();
  if (!won || !R || !R.map) { gmRunEnd(g, won); return; }
  R.hp = Math.max(1, g.D.me.hp);
  R.wait = null;
  if (typeof gmPaceTell === 'function') gmPaceTell();
  const r = R.map.rooms[g.mapKey];
  if (r) { r.d = r.v = true; R.map.at = g.mapKey; }
  const C = gmState(), got = [];
  const coins = 3 + rand(4) + (g.D.loot || 0);
  gmRunPay(coins); got.push('+' + coins + ' 🪙');
  if (typeof gmXpAdd === 'function') gmXpAdd(2);
  if (typeof gmRunXp === 'function') gmRunXp(R, 2);
  if (Math.random() < 0.25) { R.bombs = (R.bombs || 0) + 1; got.push('+1 💣'); }
  if (Math.random() < 0.12 && R.hp < R.max) { R.hp = Math.min(R.max, R.hp + 1); got.push('+1 ❤️'); }
  if (g.roomKind === 'library') { if (Math.random() < 0.5) { const k = gmRunGain(R, gmRunItem(R, Math.random() < 0.3 ? 'big' : null)); setTimeout(() => gmItemGet(k, '📚 the bookworm drops'), 250); } else { gmRunPay(20); got.push('+20 🪙 from the bookworm'); } }
  if (typeof sfx === 'function') sfx('win');
  if (typeof grooveStop === 'function') grooveStop();
  GM = null;
  gmScreen = 'runmap';
  // now and then a lucky drop: a small chest with an item (a reward you cannot predict keeps rooms exciting)
  if (g.roomKind !== 'library' && Math.random() < 0.08) { const k = gmRunGain(R, gmRunItem(R, null)); got.push(GM_RELICS[k][0] + ' ' + GM_RELICS[k][1]); }
  if (typeof gmLootPop === 'function') gmLootPop('room cleared', got); else if (typeof toast === 'function') toast('room cleared: ' + got.join(' '));
}
function gmMapSecret(R) {
  const C = gmState(), x = Math.random();
  let txt;
  if (x < 0.004 && !gmRunHas(R, 'godseed')) { gmRunGain(R, 'godseed'); gmSave(); renderLevels(); gmItemGet('godseed', '❓ the secret room'); return; }
  if (x < 0.4) { const k = gmRunGain(R, gmRunItem(R, Math.random() < 0.4 ? 'big' : null)); gmSave(); renderLevels(); gmItemGet(k, '❓ the secret room'); return; }
  if (x < 0.85) { gmRunPay(30); R.hp = Math.min(R.max, R.hp + 2); txt = '+30 🪙 and +2 ❤️'; }
  else { R.bombs = (R.bombs || 0) + 2; gmRunPay(10); txt = '+2 💣 and +10 🪙'; }
  gmSave(); renderLevels();
  if (typeof toast === 'function') toast('❓ secret room: ' + txt);
  if (typeof sfx === 'function') sfx('star');
}
// a bomb on a wall: the secret room, or just rock
function gmMapBomb(x, y) {
  const R = gmRunState(); if (!R || !R.map || !(R.bombs > 0)) return;
  const M = R.map, r = gmMapRoom(M, x, y);
  if (r && !r.hidden) return;
  if (!GM_DIRS.some(([dx, dy]) => { const o = gmMapRoom(M, x + dx, y + dy); return o && o.v && !o.hidden; })) return;
  R.bombs--;
  M.bombed = (M.bombed || []).concat(gmMK(x, y));
  if (typeof sfx === 'function') sfx('wave');
  if (r && r.hidden) { r.hidden = false; M.bombMode = false; if (typeof toast === 'function') toast('💥 the wall breaks: a SECRET ROOM'); gmMapGo(gmMK(x, y)); return; }
  M.bombMode = R.bombs > 0 && M.bombMode;
  gmSave(); renderLevels();
  if (typeof toast === 'function') toast('💥 just rock');
}

/* ------------------------------------------------------------------ the shop and the devil */
const GM_SHOP_LINES = ['No refunds. No man pages either.', 'Everything here was found in /tmp. Do not ask.', 'Coins first, then we talk.', 'You look like someone who forgets --no-edit.', 'Fresh from the kernel. Slightly used.', 'A bomb opens walls. And wallets.', 'I accept coins. Not pull requests.']
const GM_MAP_PRICE = { common: 25, rare: 40, epic: 60, legendary: 80 };
function gmMapShop(R) {
  const M = R.map, C = gmState();
  if (!M.shop) { const its = []; for (let i = 0, t = 0; its.length < 2 && t < 30; t++) { const k = gmRunItem(R, null); if (its.some(x => x.id === k) && t < 29) continue; its.push({ k: 'item', id: k, price: GM_MAP_PRICE[GM_RELICS[k][3]] || 40 }); } its.push({ k: 'heart', price: 25 }, { k: 'bomb', price: 15 }); M.shop = its; }
  const old = document.querySelector('.ms-ov'); if (old) old.remove();
  const ov = el('div', 'gm-ov ms-ov'), card = el('div', 'gm-ov-card ms');
  const keep = el('div', 'ms-keep');
  keep.appendChild(el('span', 'ms-who', '🦉'));
  const say = el('div', 'ms-say');
  say.appendChild(el('b', '', 'the shop'));
  say.appendChild(el('span', '', M.shopLine || (M.shopLine = pick(GM_SHOP_LINES))));
  keep.appendChild(say);
  card.appendChild(keep);
  const purse = el('div', 'ms-purse');
  purse.appendChild(el('span', 'big', '🪙 ' + gmPurse()));
  purse.appendChild(el('span', '', '❤️ ' + R.hp + '/' + R.max));
  purse.appendChild(el('span', '', '💣 ' + (R.bombs || 0)));
  card.appendChild(purse);
  const row = el('div', 'ms-row');
  M.shop.forEach((it, i) => {
    const b = el('button', 'ms-item' + (it.sold ? ' sold' : '') + (it.k === 'item' ? ' r-' + GM_RELICS[it.id][3] : ''));
    b.appendChild(el('span', 'ico', it.k === 'item' ? GM_RELICS[it.id][0] : it.k === 'heart' ? '❤️' : '💣'));
    b.appendChild(el('b', '', it.k === 'item' ? GM_RELICS[it.id][1] : it.k === 'heart' ? '+3 health' : 'a bomb'));
    if (it.k === 'item') b.appendChild(el('small', '', typeof gmItemWhat === 'function' ? gmItemWhat(it.id) : GM_RELICS[it.id][2]));
    b.appendChild(el('span', 'pr' + (!it.sold && gmPurse() < it.price ? ' short' : ''), it.sold ? 'sold' : it.price + ' 🪙'));
    if (!it.sold && gmPurse() < it.price) b.title = (it.price - gmPurse()) + ' 🪙 short';
    b.disabled = !!it.sold || gmPurse() < it.price || (it.k === 'heart' && R.hp >= R.max);
    b.onclick = () => {
      if (gmPurse() < it.price || it.sold) return;
      R.gold -= it.price; it.sold = it.k === 'item';
      if (it.k === 'item') { gmRunGain(R, it.id); gmItemGet(it.id, '🛒 bought'); }
      else if (it.k === 'heart') { R.hp = Math.min(R.max, R.hp + 3); it.price += 15; }   // every heart on a floor is dearer than the last
      else R.bombs = (R.bombs || 0) + 1;
      if (typeof sfx === 'function') sfx('star');
      gmSave(); renderLevels(); if (it.k !== 'item') gmMapShop(R); else ov.remove();
    };
    row.appendChild(b);
  });
  card.appendChild(row);
  // brotato's reroll: new items for coins, a little dearer every time
  const rc = 5 + 3 * (M.rerolls || 0), rr = el('button', 'btn small ms-reroll', '🎲 reroll the items · ' + rc + ' 🪙');
  rr.disabled = gmPurse() < rc || !M.shop.some(it => it.k === 'item' && !it.sold);
  rr.onclick = () => {
    if (gmPurse() < rc) return;
    R.gold -= rc; M.rerolls = (M.rerolls || 0) + 1;
    const keep = M.shop.filter(it => it.k === 'item').map(it => it.id);
    M.shop = M.shop.map(it => { if (it.k !== 'item' || it.sold) return it; let k = gmRunItem(R, null), t = 0; while (keep.includes(k) && t++ < 20) k = gmRunItem(R, null); keep.push(k); return { k: 'item', id: k, price: GM_MAP_PRICE[GM_RELICS[k][3]] || 40 }; });
    if (typeof sfx === 'function') sfx('flip');
    gmSave(); renderLevels(); gmMapShop(R);
  };
  card.appendChild(rr);
  const x = el('button', 'btn', 'leave the shop');
  x.onclick = () => ov.remove();
  card.appendChild(x);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') ov.remove(); });
  document.body.appendChild(ov);
  setTimeout(() => x.focus(), 0);
}
function gmMapDevil(R, r) {
  if (!r.offer) r.offer = gmRunItem(R, 'epic');
  const k = r.offer;
  const old = document.querySelector('.ms-ov'); if (old) old.remove();
  const ov = el('div', 'gm-ov ms-ov devil'), card = el('div', 'gm-ov-card ms');
  card.appendChild(el('h2', '', '😈 a deal'));
  const it = el('div', 'ms-deal');
  it.appendChild(el('span', 'ico', GM_RELICS[k][0]));
  const t = el('div'); t.appendChild(el('b', '', GM_RELICS[k][1])); t.appendChild(el('span', '', typeof gmItemWhat === 'function' ? gmItemWhat(k) : GM_RELICS[k][2])); it.appendChild(t);
  card.appendChild(it);
  card.appendChild(el('p', 'muted', 'the price: 3 max health (you have ' + R.max + ')'));
  const row = el('div', 'gm-intro-row');
  const y = el('button', 'btn primary', 'take it (−3 max ❤️)'), n = el('button', 'btn', 'walk away');
  y.disabled = R.max <= 6;
  y.onclick = () => { r.d = true; R.max -= 3; R.hp = Math.min(R.hp, R.max); gmRunGain(R, k); gmSave(); ov.remove(); renderLevels(); gmItemGet(k, '😈 the deal is done'); };
  n.onclick = () => ov.remove();
  row.appendChild(y); row.appendChild(n); card.appendChild(row);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') ov.remove(); });
  document.body.appendChild(ov);
  setTimeout(() => n.focus(), 0);
}
// isaac's "item get": the item held up, its name, what it does
function gmItemGet(k, from) {
  if (!k || !GM_RELICS[k]) return;
  const old = document.querySelector('.ig-ov'); if (old) old.remove();
  const ov = el('div', 'ig-ov r-' + GM_RELICS[k][3]), card = el('div', 'ig');
  if (from) card.appendChild(el('small', 'ig-from', from));
  card.appendChild(el('div', 'ig-ico', GM_RELICS[k][0]));
  card.appendChild(el('b', 'ig-name', GM_RELICS[k][1]));
  card.appendChild(el('span', 'ig-what', typeof gmItemWhat === 'function' ? gmItemWhat(k) : GM_RELICS[k][2]));
  ov.appendChild(card);
  const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 300); };
  ov.onclick = close;
  setTimeout(() => { if (ov.isConnected) close(); }, 2200);
  document.body.appendChild(ov);
  if (typeof sfx === 'function') sfx('star');
}

/* ------------------------------------------------------------------ the map screen */
function gmMapScreenEl() {
  const R = gmRunState(), C = gmState(), M = R.map, st = typeof gmStratum === 'function' ? gmStratum(R.floor) : null;
  const wrap = el('div', 'gm-play mp' + (st ? ' strat st-' + st.id : ''));
  if (typeof scWorld === 'function' && st) { try { scWorld(wrap, { run: true, strat: st, spec: {} }); } catch (e) { /* the world is decoration */ } }
  const top = el('div', 'mp-top');
  const t = el('div', 'mp-title');
  t.appendChild(el('b', '', (st ? st.ico + ' ' + st.name : '') + ' · floor ' + R.floor));
  const bits = [];
  if (R.hero && typeof GM_RUNHEROES !== 'undefined' && GM_RUNHEROES[R.hero]) bits.push(GM_RUNHEROES[R.hero][0] + ' ' + GM_RUNHEROES[R.hero][1]);
  if (R.focus) bits.push('🎯 focus: ' + SUBJ_NAME[R.focus]);
  if (R.danger) bits.push('🌡️ danger ' + R.danger);
  { const rv = (R.revenge || []).length; if (rv) bits.push('↻ ' + rv + ' to fix'); }
  if (R.ruleF === R.floor && R.rule && typeof GM_FLOOR_RULES !== 'undefined' && GM_FLOOR_RULES[R.rule]) bits.push(GM_FLOOR_RULES[R.rule][0] + ' ' + GM_FLOOR_RULES[R.rule][1]);
  { const sh = typeof gmDepthShare === 'function' ? gmDepthShare(R.floor) : 1; bits.push(sh >= 1 ? '📈 every card of your deck' : '📈 the easiest ' + Math.round(sh * 100) + '% of your deck'); }
  if (bits.length) { const x = el('small', '', bits.join(' · ')); x.title = 'harder cards come deeper: floor 1 asks the easiest half of your deck, every floor about 7% more, from floor 8 everything. cards you are about to forget come anyway'; t.appendChild(x); }
  top.appendChild(t);
  const stats = el('div', 'mp-stats');
  if (typeof gmRunLvEl === 'function') stats.appendChild(gmRunLvEl(R));
  stats.appendChild(el('span', '', '❤️ ' + R.hp + '/' + R.max));
  { const pc = el('span', 'mp-purse', '🪙 ' + gmPurse()); pc.title = 'coins of this run: rooms, chests and the guardian pay them, the shop takes them. what is left at the end becomes silver'; stats.appendChild(pc); }
  stats.appendChild(el('span', '', '💣 ' + (R.bombs || 0)));
  stats.appendChild(el('span', '', '🎒 ' + R.relics.length));
  top.appendChild(stats);
  const bb = el('button', 'btn small', '📊 build'); bb.onclick = () => { if (typeof gmBuildEl === 'function') gmBuildEl(); };
  const bomb = el('button', 'btn small mp-bomb' + (M.bombMode ? ' on' : ''), M.bombMode ? '💣 pick a wall' : '💣 bomb a wall');
  bomb.disabled = !(R.bombs > 0);
  bomb.title = 'secret rooms hide behind walls, usually where several rooms meet. a bomb breaks a wall next to a room you have been in';
  bomb.onclick = () => { M.bombMode = !M.bombMode; renderLevels(); };
  const lv = el('button', 'btn small', '⏸ leave'); lv.title = 'back to the home. the run waits'; lv.onclick = () => gmQuit();
  top.appendChild(bb); top.appendChild(bomb); top.appendChild(lv);
  wrap.appendChild(top);
  // the grid
  const grid = el('div', 'mp-grid' + (M.bombMode ? ' bombing' : ''));
  // only as big as what you can see (and one ring of walls around it when bombing)
  let x0 = GM_MAP_W, x1 = 0, y0 = GM_MAP_H, y1 = 0;
  for (const r of Object.values(M.rooms)) if (gmMapSeen(M, r)) { x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x); y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y); }
  if (M.bombMode) { x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(GM_MAP_W - 1, x1 + 1); y1 = Math.min(GM_MAP_H - 1, y1 + 1); }
  grid.style.setProperty('--w', x1 - x0 + 1); grid.style.setProperty('--h', y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const r = gmMapRoom(M, x, y), key = gmMK(x, y);
    const nextToVisited = GM_DIRS.some(([dx, dy]) => { const o = gmMapRoom(M, x + dx, y + dy); return o && o.v && !o.hidden; });
    if (r && gmMapSeen(M, r)) {
      const here = M.at === key, can = gmMapCan(M, r) && !here;
      const b = el('button', 'mp-room t-' + r.t + (r.v ? ' v' : ' unseen') + (r.d ? ' d' : '') + (here ? ' here' : '') + (can ? ' can' : ''));
      const showType = r.v || r.t !== 'fight';
      b.appendChild(el('span', 'ico', here ? '⛏️' : showType ? (r.t === 'fight' && r.d ? '✓' : r.t === 'start' ? '🏁' : GM_ROOM[r.t][0]) : '?'));
      b.title = (r.v ? '' : '→ ') + (showType ? GM_ROOM[r.t][1] + ': ' + GM_ROOM[r.t][2] : 'an unknown room') + (r.d && r.t === 'fight' ? ' (cleared)' : '');
      b.style.gridColumn = x - x0 + 1; b.style.gridRow = y - y0 + 1;
      // a room you see for the first time flips in (once: the map remembers what it has shown)
      M.shown = M.shown || [];
      if (!M.shown.includes(key)) { M.shown.push(key); if (M.shown.length > 1) { b.classList.add('reveal'); b.style.animationDelay = (0.05 + 0.06 * (M.shown.length % 4)) + 's'; } }
      if ((r.t === 'terminal' || r.t === 'oracle' || r.t === 'duck') && !r.d && !(C.roomSeen || {})[r.t]) { b.classList.add('isnew'); b.appendChild(el('span', 'mp-new', 'NEW')); }
      // a door to each neighbour
      for (const [dx, dy, cls] of [[1, 0, 'e'], [0, 1, 's']]) { const o = gmMapRoom(M, x + dx, y + dy); if (o && !o.hidden && (r.v || o.v)) b.appendChild(el('i', 'door ' + cls)); }
      b.dataset.k = key;
      b.onmouseenter = () => gmMapCursor(key);
      if (!M.bombMode) b.onclick = () => gmMapGo(key); else b.disabled = true;
      grid.appendChild(b);
    } else if (M.bombMode && nextToVisited && !(M.bombed || []).includes(key)) {
      const w = el('button', 'mp-wall');
      w.title = 'bomb this wall';
      w.style.gridColumn = x - x0 + 1; w.style.gridRow = y - y0 + 1;
      w.onclick = () => gmMapBomb(x, y);
      grid.appendChild(w);
    } else if ((M.bombed || []).includes(key)) {
      const w = el('div', 'mp-rubble', '🪨'); w.style.gridColumn = x - x0 + 1; w.style.gridRow = y - y0 + 1; grid.appendChild(w);
    }
  }
  wrap.appendChild(grid);
  // the cursor: hjkl (or arrows, wasd, the mouse) move it, enter goes in
  wrap.appendChild(el('div', 'mp-info'));
  setTimeout(() => gmMapCursor(M.cur && M.rooms[M.cur] && gmMapSeen(M, M.rooms[M.cur]) ? M.cur : M.at, true), 0);
  // the legend
  const lg = el('div', 'mp-legend');
  for (const t of ['fight', 'boss', 'treasure', 'shop', 'library', 'devil', 'terminal', 'oracle', 'duck']) { const x = el('span', '', GM_ROOM[t][0] + ' ' + GM_ROOM[t][1]); x.title = GM_ROOM[t][2]; lg.appendChild(x); }
  wrap.appendChild(lg);
  if (R.lvPend > 0 && typeof gmLvPickSoon === 'function') setTimeout(() => gmLvPickSoon(), 450);
  // a break: after every 45 minutes of active learning today, once, on the map (never in a fight)
  { const T = typeof gmTimeRec === 'function' ? gmTimeRec() : null, d = typeof gmDayNow === 'function' ? gmDayNow() : 0, ms = T && T.days ? T.days[d] || 0 : 0, k = Math.floor(ms / (45 * 60000));
    if (k >= 1) { C.brk = C.brk && C.brk.d === d ? C.brk : { d, k: 0 };
      if (k > C.brk.k) { const bx = el('div', 'mp-break'); bx.appendChild(el('b', '', '☕ ' + Math.round(ms / 60000) + ' minutes of learning today')); bx.appendChild(el('span', '', 'a 5 to 10 minute break now helps it settle (and you come back sharper). the run waits')); const ok = el('button', 'btn small', 'got it'); ok.onclick = () => { C.brk.k = k; gmSave(); bx.remove(); }; bx.appendChild(ok); wrap.appendChild(bx); } } }
  wrap.appendChild(el('p', 'mp-help', M.bombMode ? 'click a wall next to a room you have been in. secret rooms like spots where several rooms meet' : 'hjkl (or arrows) move the cursor, 3l jumps three, enter goes in · or click a room · the 👑 guardian takes you down'));
  return wrap;
}
let gmMapCount = 0;
// the nearest room you can see from a room in a direction: straight ahead first, a little to the side if needed
function gmMapStep(M, from, d) {
  const f = M.rooms[from]; if (!f) return null;
  let best = null, bs = Infinity;
  for (const [k, r] of Object.entries(M.rooms)) {
    if (k === from || !gmMapSeen(M, r)) continue;
    const dx = r.x - f.x, dy = r.y - f.y, ahead = dx * d[0] + dy * d[1], side = Math.abs(d[0] ? dy : dx);
    if (ahead <= 0 || side > ahead) continue;
    const sc = ahead * 10 + side * 14;
    if (sc < bs) { bs = sc; best = k; }
  }
  return best;
}
// the cursor: a ring on the room, and a line under the map with what it is and whether you can go in
function gmMapCursor(key, quiet) {
  const R = gmRunState(); if (!R || !R.map) return;
  const M = R.map, r = M.rooms[key];
  if (!r) return;
  const moved = M.cur !== key;
  M.cur = key;
  document.querySelectorAll('.mp-room.cur').forEach(b => b.classList.remove('cur'));
  const b = document.querySelector('.mp-room[data-k="' + key + '"]');
  if (b) { b.classList.add('cur'); if (moved && !quiet) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
  const info = document.querySelector('.mp-info');
  if (info) {
    const known = r.v || r.t !== 'fight', can = gmMapCan(M, r), here = key === M.at;
    info.textContent = '';
    info.appendChild(el('b', '', here ? '⛏️ you are here' : known ? GM_ROOM[r.t][0] + ' ' + GM_ROOM[r.t][1] : '? an unknown room'));
    info.appendChild(el('span', '', here ? (r.t === 'shop' ? 'enter: the shop again' : 'move with hjkl') : known ? GM_ROOM[r.t][2] + (r.d && r.t === 'fight' ? ' (cleared)' : '') : 'a monster room, or something else'));
    info.appendChild(el('kbd', can && !here ? 'go' : 'no', here ? (r.t === 'shop' ? '⏎' : '·') : can ? '⏎ enter' : 'not reachable yet'));
    info.className = 'mp-info' + (can && !here ? ' ok' : '');
  }
  if (moved && !quiet && typeof sfx === 'function') { try { tone(660, 0, 0.04, 'triangle', 0.025); } catch (x) { /* optional */ } }
}
function gmMapNope() {
  const b = document.querySelector('.mp-room.cur');
  if (b) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
  if (typeof sfx === 'function') sfx('miss');
}
function gmMapKey(e, k) {
  const R = gmRunState(); if (!R || !R.map) return;
  if (document.querySelector('.ms-ov, .bd-ov, .fl-ov, .tm-ov, .lu-ov, .or-ov, .dk-ov')) return;
  const M = R.map;
  if (M.bombMode) { if (k === 'Escape' || k === 'b') { e.preventDefault(); M.bombMode = false; renderLevels(); } return; }
  // a count first, like nvim: 3l jumps three rooms
  if (/^[1-9]$/.test(k) || (k === '0' && gmMapCount)) { e.preventDefault(); gmMapCount = Math.min(9, gmMapCount * 10 + +k); return; }
  // hjkl (and arrows, wasd) move the cursor to the nearest room you can see in that direction
  const d = { ArrowRight: [1, 0], d: [1, 0], l: [1, 0], ArrowLeft: [-1, 0], a: [-1, 0], h: [-1, 0], ArrowDown: [0, 1], s: [0, 1], j: [0, 1], ArrowUp: [0, -1], w: [0, -1], k: [0, -1] }[k];
  if (d) { e.preventDefault(); let at = M.cur || M.at; for (let n = Math.max(1, gmMapCount); n > 0; n--) at = gmMapStep(M, at, d) || at; gmMapCount = 0; gmMapCursor(at); return; }
  gmMapCount = 0;
  if (k === 'Enter' || k === ' ') { e.preventDefault(); const key = M.cur || M.at, r = M.rooms[key]; if (key === M.at && r && !(r.t === 'shop' || (r.t === 'devil' && !r.d))) return; if (r && gmMapCan(M, r)) gmMapGo(key); else gmMapNope(); return; }
  if (k === 'b' && R.bombs > 0) { e.preventDefault(); M.bombMode = !M.bombMode; renderLevels(); return; }
  if (k === 'Escape') { e.preventDefault(); if (M.bombMode) { M.bombMode = false; renderLevels(); } else gmQuit(); }
}
