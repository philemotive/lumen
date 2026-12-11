// typeahead: the economy of the card game.
//   🪙 silver: what fights give (the old coins).  🟡 gold: rare, only for flawless levels, deep runs and
//   trophies; the premium packs cost gold.  ✨ shards: from duplicate cards and unlocked cards; the forge
//   turns them into cards or gold.
// THE SHOP restocks after every level: three packs, a special offer, the card of the level, a booster.
// SEALED CARDS: a new card from a pack is sealed 🔒. answer it right three times (in training and in
// fights) to break the seal: then it opens like a pack, gets its full power and can get foil and holo.
'use strict';

const GM_SEAL = 3;
const GM_SHARD = { common: 5, rare: 15, epic: 40, legendary: 100 };

/* ------------------------------------------------------------------ gold, shards */
const gmGold = () => gmState().gold || 0;
const gmShards = () => gmState().shards || 0;
function gmAddGold(n, why) { const C = gmState(); C.gold = (C.gold || 0) + n; if (why) toast('+' + n + ' 🟡 gold · ' + why); }
function gmAddShards(n) { const C = gmState(); C.shards = (C.shards || 0) + n; }

/* ------------------------------------------------------------------ sealed cards */
// seals are gone: the learning steps (42-learn.js: 3 right answers, spread out, asked other ways) do the same
// job, and better. the functions stay so old calls do nothing; old seals are cleared
const gmSeals = () => { const C = gmState(); if (C.seal && Object.keys(C.seal).length) C.seal = {}; return C.seal || (C.seal = {}); };
const gmSealed = c => false;
function gmSealNew(ids) { /* no more seals */ }
function gmSealHit(c) {
  const S = gmSeals(), id = c.id;
  if (S[id] == null) return null;
  S[id]++;
  if (S[id] >= GM_SEAL) {
    delete S[id];
    gmAddShards(10);
    if (GM) { GM.unlocked = GM.unlocked || []; if (!GM.unlocked.includes(c)) GM.unlocked.push(c); }
    return { keys: c.keys, done: true };
  }
  return { keys: c.keys, n: S[id] };
}
// after a level: the cards you broke open come out like a pack
function gmShowUnlocks(g) {
  if (!g || !g.unlocked || !g.unlocked.length) return;
  const cs = g.unlocked.slice();
  g.unlocked = [];
  setTimeout(() => { if (!PO) poOpen('gold', { cards: cs.map(c => ({ c, isNew: true })), title: '🔓 seal broken · ' + cs.length + (cs.length === 1 ? ' card' : ' cards') + ' unlocked' }); }, 1200);
}

/* ------------------------------------------------------------------ the shop */
const GM_SHOP_GOLD = { gold: 4, icon: 10 };
function gmShopFresh() {
  const C = gmState();
  const items = [];
  const off = () => pick([0, 0, 0.2, 0.3]);
  // the packs: bronze and silver for silver, gold for gold
  for (const t of ['bronze', 'silver']) { const d = off(); items.push({ id: t, kind: 'pack', type: t, cur: 'silver', price: Math.round(PACKS[t].price * (1 - d)), was: d ? PACKS[t].price : 0 }); }
  items.push({ id: 'gold', kind: 'pack', type: 'gold', cur: 'gold', price: GM_SHOP_GOLD.gold, was: 0 });
  // the special offer of this level
  const deck = pick(GM_DECKS.filter(d => gmOpenCards(d).length).concat(GM_DECKS).slice(0, Math.max(1, GM_DECKS.filter(d => gmOpenCards(d).length).length)));
  const special = pick([
    { id: 'bundle', kind: 'bundle', type: 'silver', n: 2, cur: 'silver', price: 2200, was: 3000, label: '2 silver packs' },
    { id: 'subj', kind: 'subject', deck, n: 3, cur: 'silver', price: 1400, was: 0, label: SUBJ_ICO[deck] + ' ' + SUBJ_NAME[deck] + ' pack: 3 new cards' },
    { id: 'icon', kind: 'pack', type: 'icon', cur: 'gold', price: 8, was: GM_SHOP_GOLD.icon },
    { id: 'gold2', kind: 'pack', type: 'gold', cur: 'gold', price: 2, was: GM_SHOP_GOLD.gold },
    { id: 'goldsilver', kind: 'pack', type: 'gold', cur: 'silver', price: 5500, was: 0, label: 'gold pack for silver' },
  ]);
  special.offer = true;
  items.push(special);
  // the card of the level: the next one on a path, still unknown, sealed when you buy it
  const nx = gmNextNew(6).filter(c => !C.pending.includes(c.id));
  if (nx.length) { const c = pick(nx), r = gmRarity(c); items.push({ id: 'card', kind: 'card', cid: c.id, cur: 'silver', price: { common: 350, rare: 600, epic: 900, legendary: 1300 }[r], was: 0 }); }
  C.shop = { at: C.plays, items, sold: {} };
  return C.shop;
}
function gmShop() { const C = gmState(); if (!C.shop || C.shop.at !== C.plays) gmShopFresh(); C.shop.items = C.shop.items.filter(it => it.kind !== 'boost'); return C.shop; }
const gmCanPay = it => (it.cur === 'gold' ? gmGold() : it.cur === 'shards' ? gmShards() : gmState().coins) >= it.price;
function gmPay(it) {
  const C = gmState();
  if (!gmCanPay(it)) return false;
  if (it.cur === 'gold') C.gold -= it.price; else if (it.cur === 'shards') C.shards -= it.price; else C.coins -= it.price;
  return true;
}
// new cards straight from the shop: into the queue for training, sealed, and opened like a pack
function gmGiveNew(cs, title) {
  const C = gmState();
  for (const c of cs) if (!C.pending.includes(c.id) && !C.intro.includes(c.id)) C.pending.push(c.id);
  gmSave();
  poOpen('gold', { cards: cs.map(c => ({ c, isNew: true })), title });
}
function gmShopBuy(i) {
  const C = gmState(), S = gmShop(), it = S.items[i];
  if (!it || S.sold[i] || !gmPay(it)) return;
  S.sold[i] = true;
  sfx('coin');
  document.querySelector('.shop-ov') && document.querySelector('.shop-ov').remove();
  if (it.kind === 'pack') { C.packs[it.type] = (C.packs[it.type] || 0) + 1; gmSave(); poOpen(it.type); return; }
  if (it.kind === 'bundle') { C.packs[it.type] = (C.packs[it.type] || 0) + it.n; gmSave(); poOpen(it.type); return; }
  if (it.kind === 'subject') { const cs = gmNextNewDeck(it.deck, it.n); if (cs.length) gmGiveNew(cs, SUBJ_NAME[it.deck] + ' pack'); else { C.coins += it.price; toast(gmNoNewWhy(it.deck) + ': refunded'); } return; }
  if (it.kind === 'card') { const c = gmCard(it.cid); if (c && typeof gmNewRoom === 'function' && gmNewRoom() <= 0 && !C.intro.includes(c.id)) { if (it.cur === 'gold') C.gold += it.price; else if (it.cur === 'shards') C.shards += it.price; else C.coins += it.price; S.sold[i] = false; gmSave(); toast('no room for new cards right now: refunded'); return; } if (c) gmGiveNew([c], 'card of the level'); return; }
  if (it.kind === 'boost') { C.boost[it.b] = (C.boost[it.b] || 0) + 1; gmSave(); toast('+1 ' + GM_BOOST[it.b][0] + ' ' + GM_BOOST[it.b][1]); gmShopOpen(); return; }
  if (it.kind === 'forge') { gmForge(it); return; }
}
// the forge: shards into cards or gold
const GM_FORGE = [
  { id: 'f-card', label: '1 new card of a subject you choose', price: 120 },
  { id: 'f-gold', label: '1 🟡 gold coin', price: 150 },
  { id: 'f-pack', label: 'a silver pack', price: 260 },
];
function gmForge(f, deck) {
  const C = gmState();
  if (gmShards() < f.price) return;
  if (f.id === 'f-card') {
    const cs = gmNextNewDeck(deck, 1);
    if (!cs.length) { toast(gmNoNewWhy(deck)); return; }
    C.shards -= f.price;
    document.querySelector('.shop-ov') && document.querySelector('.shop-ov').remove();
    gmGiveNew(cs, '⚒️ forged');
    return;
  }
  C.shards -= f.price;
  if (f.id === 'f-gold') { C.gold = (C.gold || 0) + 1; toast('⚒️ +1 🟡 gold'); }
  if (f.id === 'f-pack') { C.packs.silver = (C.packs.silver || 0) + 1; toast('⚒️ +1 silver pack'); }
  sfx('coin');
  gmSave();
  gmShopOpen();
}
// the next new cards of one subject only
function gmNextNewDeck(deck, n) {
  return gmOpenCards(deck).slice(0, Math.min(n, typeof gmNewRoom === 'function' ? gmNewRoom() : n));
}
// why there is no new card of a subject right now
function gmNoNewWhy(deck) {
  const C = gmState(), have = new Set(C.intro.concat(C.pending));
  const st = gmSecState(deck);
  if (st.done) return 'you have every ' + SUBJ_NAME[deck] + ' card';
  if (typeof gmNewRoom === 'function' && gmNewRoom() <= 0) return 'no room for new cards: settle one of your cards in progress first (learned: 3 right answers, then right again after a night)';
  const prev = GM_TIER[RAR[st.sec - 1]];
  return SUBJ_NAME[deck] + ' ' + GM_TIER[RAR[st.sec]] + ' opens when every ' + prev + ' card sits (learned, Lv 2): ' + (st.before - st.todo.length) + '/' + st.before;
}
const gmPrice = it => (it.cur === 'gold' ? it.price + ' 🟡' : it.cur === 'shards' ? it.price + ' ✨' : it.price.toLocaleString('en') + ' 🪙');
function gmShopItemEl(it, i, sold) {
  const C = gmState(), box = el('div', 'shop-item' + (it.offer ? ' offer' : '') + (sold ? ' sold' : '') + ' k-' + it.kind);
  if (it.was) box.appendChild(el('span', 'shop-ribbon', '-' + Math.round((1 - it.price / it.was) * 100) + '%'));
  else if (it.offer) box.appendChild(el('span', 'shop-ribbon hot', '🔥 offer'));
  const art = el('div', 'shop-art');
  if (it.kind === 'pack' || it.kind === 'bundle') {
    const p = el('div', 'po-pack mini p-' + it.type);
    p.appendChild(el('span', 'po-shine'));
    p.appendChild(el('span', 'po-logo', 'root'));
    p.appendChild(el('b', '', PACKS[it.type].name));
    if (it.kind === 'bundle') p.appendChild(el('span', 'po-n', '× ' + it.n));
    art.appendChild(p);
  } else if (it.kind === 'subject') {
    const p = el('div', 'po-pack mini p-gold shop-subj gc-' + it.deck);
    p.appendChild(el('span', 'po-shine'));
    p.appendChild(el('span', 'po-logo', SUBJ_ICO[it.deck]));
    p.appendChild(el('b', '', SUBJ_NAME[it.deck]));
    art.appendChild(p);
  } else if (it.kind === 'card') {
    const c = gmCard(it.cid);
    const back = el('div', 'gc-back shop-card r-' + gmRarity(c));
    back.appendChild(el('span', 'sj', SUBJ_ICO[c.deck]));
    back.appendChild(el('b', '', GM_TIER[gmRarity(c)]));
    back.appendChild(el('small', '', SUBJ_NAME[c.deck] + ' · ' + DECKS[c.deck].units[c.unit].name));
    art.appendChild(back);
  } else if (it.kind === 'boost') art.appendChild(el('div', 'shop-boost', GM_BOOST[it.b][0]));
  box.appendChild(art);
  box.appendChild(el('b', 'shop-name', it.label || (it.kind === 'card' ? 'card of the level' : it.kind === 'boost' ? GM_BOOST[it.b][1] + ' booster' : PACKS[it.type].name)));
  const pr = el('div', 'shop-price');
  if (it.was) pr.appendChild(el('s', '', gmPrice({ cur: it.cur, price: it.was })));
  pr.appendChild(el('b', '', gmPrice(it)));
  box.appendChild(pr);
  const buy = el('button', 'btn ' + (gmCanPay(it) && !sold ? 'primary' : ''), sold ? 'sold out' : gmCanPay(it) ? 'buy' : 'not enough');
  buy.disabled = sold || !gmCanPay(it);
  buy.onclick = () => gmShopBuy(i);
  box.appendChild(buy);
  return box;
}
function gmShopOpen() {
  const old = document.querySelector('.shop-ov');
  if (old) old.remove();
  const C = gmState(), S = gmShop();
  const ov = el('div', 'gm-ov shop-ov'), card = el('div', 'gm-ov-card shop');
  const x = el('button', 'cp-x', '×');
  x.onclick = () => { ov.remove(); renderLevels(); };
  card.appendChild(x);
  const head = el('div', 'shop-head');
  head.appendChild(el('h2', '', '🛒 the shop'));
  const bal = el('div', 'shop-bal');
  bal.appendChild(el('span', 'silver', '🪙 ' + C.coins.toLocaleString('en')));
  bal.appendChild(el('span', 'gold', '🟡 ' + gmGold()));
  bal.appendChild(el('span', 'shards', '✨ ' + gmShards()));
  head.appendChild(bal);
  card.appendChild(head);
  card.appendChild(el('p', 'shop-sub', 'New stock after every level you play. 🟡 gold: a level without a single mistake gives 1 (a boss 2); every 5 floors of the descent 1.'));
  const grid = el('div', 'shop-grid');
  S.items.forEach((it, i) => grid.appendChild(gmShopItemEl(it, i, !!S.sold[i])));
  card.appendChild(grid);
  // the forge
  const fg = el('section', 'shop-forge');
  fg.appendChild(el('h3', '', '⚒️ the forge · ✨ ' + gmShards() + ' shards'));
  fg.appendChild(el('p', 'muted', 'Shards come from duplicate cards (more for rarer ones).'));
  const row = el('div', 'shop-forge-row');
  for (const f of GM_FORGE) {
    const b = el('div', 'shop-forge-item');
    b.appendChild(el('b', '', f.label));
    b.appendChild(el('span', '', f.price + ' ✨'));
    if (f.id === 'f-card') {
      const ds = el('div', 'shop-decks');
      for (const d of GM_DECKS) { const db = el('button', 'btn small', SUBJ_ICO[d]); db.title = SUBJ_NAME[d]; db.disabled = gmShards() < f.price || !gmNextNewDeck(d, 1).length; db.onclick = () => gmForge(f, d); ds.appendChild(db); }
      b.appendChild(ds);
    } else { const bb = el('button', 'btn small', 'forge'); bb.disabled = gmShards() < f.price; bb.onclick = () => gmForge(f); b.appendChild(bb); }
    row.appendChild(b);
  }
  fg.appendChild(row);
  card.appendChild(fg);
  ov.appendChild(card);
  ov.onclick = e => { if (e.target === ov) x.click(); };
  document.body.appendChild(ov);
}
