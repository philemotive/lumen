// BOUNTIES: three optional goals per zone (three floors), a live dive score and lamp colours that
// unlock with lifetime bounties. Every goal pays for learning behaviour: unaided recall, recovering
// misses, covering the weakest subject, reviewing what is due. None pays for skipping new cards.
// State: run.bounty (per dive, absent in old saves: created lazily), state.bounties (lifetime).
'use strict';
const LumenBounties = (() => {
  const zoneOf = floor => Math.floor((Math.max(1, floor || 1) - 1) / 3);
  // Score: what a good dive is made of. Misses and new cards cost nothing here.
  const PTS = { floor: 150, room: 20, clean: 10, surge: 5, recovered: 15, flawless: 40, bounty: 150 };
  const HARD = 1.5;
  const LAMPS = [
    ['diver', 'Diver’s own', null, 0],
    ['amber', 'Amber', '#ffc66b', 1],
    ['coral', 'Coral', '#ff8a8a', 3],
    ['violet', 'Violet', '#b49bff', 6],
    ['abyss', 'Abyss blue', '#5fa8ff', 10],
    ['pearl', 'Pearl', '#f4f1e8', 15],
    ['aurora', 'Aurora', '#8dffb0', 25],
  ];

  // [title(b), goal(zone, ctx), reward, scope, eligible(ctx)]. scope 'floor' resets after each guardian.
  const DEFS = {
    nolantern: [() => 'Clear a floor without the lantern', () => 1, 'relic', 'floor', x => x.diver !== 'free'],
    surges: [b => b.goal + ' surges in one room', z => 4 + Math.min(1, z), 'pearls', 'room'],
    betboss: [() => 'Beat a guardian after a won bet', () => 1, 'relic'],
    echoes: [b => 'Lay ' + b.goal + (b.goal > 1 ? ' echoes' : ' echo') + ' to rest', (z, x) => Math.min(2, x.echoes), 'light', null, x => x.echoes > 0],
    recover: [b => 'Recall ' + b.goal + ' missed cards again', () => 2, 'light'],
    flawless: [b => b.goal + ' flawless rooms', () => 2, 'pearls'],
    subject: [b => 'No miss in ' + b.name + ' for a whole floor', () => 3, 'relic', 'floor', x => !!x.weak],
    weak: [b => 'Recall ' + b.goal + ' ' + b.name + ' cards unaided', z => 5 + z, 'pearls', null, x => !!x.weak],
    due: [b => 'Recall ' + b.goal + ' due reviews unaided', z => 6 + 2 * Math.min(2, z), 'light', null, x => x.due >= 3],
    learning: [b => 'Recall ' + b.goal + ' learning cards unaided', () => 3, 'pearls', null, x => x.learning > 0],
    streak: [b => 'A streak of ' + b.goal + ' clean recalls', z => 8 + 2 * Math.min(2, z), 'light'],
  };
  const SUBJECT = new Set(['subject', 'weak']);

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  }
  function life(S) {
    const B = (S.bounties ||= {});
    B.n ||= 0;
    B.best ||= {};
    return B;
  }
  function ctxOf(R, h) {
    const subs = (h.subjects?.() || []).slice().sort((a, b) => a.lv - b.lv || a.deck.localeCompare(b.deck));
    return { diver: R.diver || 'pilot', echoes: (R.echoes || []).length, weak: subs[0] || null,
      due: h.due?.() || 0, learning: h.learning?.() || 0 };
  }
  function roll(R, h = {}) {
    const z = zoneOf(R.floor), x = ctxOf(R, h), rand = rng((R.seed || 0) * 31 + z * 7919 + 13);
    const ids = Object.keys(DEFS).filter(k => !DEFS[k][4] || DEFS[k][4](x));
    const list = [];
    while (list.length < 3 && ids.length) {
      const k = ids.splice(Math.floor(rand() * ids.length), 1)[0];
      if (SUBJECT.has(k) && list.some(b => SUBJECT.has(b.id))) continue;
      if (DEFS[k][3] === 'floor' && list.some(b => DEFS[b.id][3] === 'floor')) continue;
      const b = { id: k, n: 0, goal: DEFS[k][1](z, x), reward: DEFS[k][2], done: false };
      if (SUBJECT.has(k)) Object.assign(b, { deck: x.weak.deck, name: x.weak.name });
      list.push(b);
    }
    return list;
  }
  // Old saves: no bounty data yet. Start counting from now.
  function ensure(R, h) {
    R.bounty ||= { zone: -1, list: [], won: 0, flawless: 0, names: [] };
    if (R.bounty.zone !== zoneOf(R.floor)) {
      R.bounty.zone = zoneOf(R.floor);
      R.bounty.list = roll(R, h);
      R.bounty.fresh = true;
    }
    return R.bounty;
  }
  const title = b => DEFS[b.id]?.[0](b) || b.id;
  const rewardOf = (b, zone) => b.reward === 'pearls' ? 3 + 2 * zone : b.reward === 'light' ? 2 : 1;
  const rewardText = (b, zone) => b.reward === 'relic' ? 'an adaptation' : b.reward === 'light' ? '+' + rewardOf(b, zone) + ' light' : '+' + rewardOf(b, zone) + ' pearls';

  // One gameplay event. Returns the bounties completed by it, already paid.
  function note(R, ev, d = {}, h = {}) {
    const B = ensure(R, h), got = [];
    const add = (b, n = 1) => { b.n = Math.min(b.goal, b.n + n); if (b.n >= b.goal) got.push(b); };
    if (ev === 'win' && d.flawless) B.flawless++;
    for (const b of B.list) {
      if (b.done) continue;
      const clean = ev === 'recall' && !d.helped;
      switch (b.id) {
        case 'nolantern':
          if (ev === 'lantern') b.bad = true;
          if (ev === 'win' && d.boss) { if (!b.bad) add(b); b.bad = false; }
          break;
        case 'surges':
          if (clean && d.surge) {
            if (b.room !== d.room) { b.room = d.room; b.n = 0; }
            add(b);
          } else if (ev === 'win' && !d.pack) { b.room = null; b.n = 0; }
          break;
        case 'betboss':
          if (clean && d.sure && d.boss) b.armed = d.room;
          if (ev === 'win' && d.boss && b.armed === d.room) add(b);
          break;
        case 'echoes': if (ev === 'echo') add(b); break;
        case 'recover': if (clean && d.back) add(b); break;
        case 'flawless': if (ev === 'win' && d.flawless) add(b); break;
        case 'subject':
          if (ev === 'miss' && d.deck === b.deck) b.bad = true;
          if (clean && d.deck === b.deck && !b.bad) b.n = Math.min(b.goal, b.n + 1);
          if (ev === 'win' && d.boss) {
            if (!b.bad && b.n >= b.goal) got.push(b);
            else b.n = 0;
            b.bad = false;
          }
          break;
        case 'weak': if (clean && d.deck === b.deck) add(b); break;
        case 'due': if (clean && d.due) add(b); break;
        case 'learning': if (clean && d.lrn) add(b); break;
        case 'streak': if (clean) b.n = Math.max(b.n, Math.min(b.goal, d.combo || 0)); if (b.n >= b.goal) got.push(b); break;
      }
    }
    for (const b of got) pay(R, b, h);
    beat(R, h);
    return got;
  }
  function pay(R, b, h) {
    const S = h.state?.() || {}, L = life(S), z = R.bounty.zone, before = L.n;
    b.done = true;
    b.n = b.goal;
    R.bounty.won++;
    R.bounty.names.push(title(b));
    L.n++;
    let gift = rewardText(b, z);
    if (b.reward === 'pearls') gift = '+' + (h.pearls ? h.pearls(rewardOf(b, z)) : rewardOf(b, z)) + ' pearls';
    else if (b.reward === 'light') h.heal?.(rewardOf(b, z));
    else if (b.reward === 'relic' && h.relic) gift = h.relic();
    const lamp = LAMPS.find(l => l[3] > before && l[3] <= L.n);
    celebrate(b, gift, lamp, h);
  }
  function celebrate(b, gift, lamp, h) {
    h.fx?.();
    const ui = h.ui?.();
    if (ui && h.el) {
      const t = h.el('div', 'lmb-done');
      t.setAttribute('role', 'status');
      const head = h.el('small', '', 'Bounty complete');
      t.append(head, h.el('b', '', title(b)), h.el('span', '', gift));
      if (lamp) t.append(h.el('em', '', 'New lamp: ' + lamp[1] + ' · B in the lobby'));
      ui.append(t);
      setTimeout(() => t.remove(), lamp ? 4200 : 3200);
    } else h.flash?.('Bounty  ·  ' + title(b) + '  ·  ' + gift, 'gold');
  }

  function score(R) {
    const st = R.stats || {}, B = R.bounty || {};
    const rec = Object.keys(st.recovered || {}).length;
    const parts = [
      ['depth', 'Depth · floor ' + R.floor, (R.floor - 1) * PTS.floor + (st.rooms || 0) * PTS.room],
      ['clean', (st.clean || 0) + ' clean recalls', (st.clean || 0) * PTS.clean],
      ['surge', (st.surge || 0) + ' surges', (st.surge || 0) * PTS.surge],
      ['recovered', rec + ' misses recovered', rec * PTS.recovered],
      ['flawless', (B.flawless || 0) + ' flawless rooms', (B.flawless || 0) * PTS.flawless],
      ['bounty', (B.won || 0) + ' bounties', (B.won || 0) * PTS.bounty],
    ];
    const base = parts.reduce((a, p) => a + p[2], 0);
    const total = Math.round(base * (R.hard ? HARD : 1));
    return { total, base, hard: !!R.hard, parts };
  }
  // The moment you pass your personal best during a dive.
  function beat(R, h) {
    const S = h.state?.();
    if (!S || !R.bounty || R.bounty.beat) return;
    const best = life(S).best[R.diver || 'pilot'] || 0;
    if (best > 0 && score(R).total > best) {
      R.bounty.beat = true;
      h.flash?.('New best score', 'big');
    }
  }
  // At the end of a dive: the breakdown for the death screen and the personal best per diver.
  function finish(R, S) {
    const L = life(S), dv = R.diver || 'pilot', sc = score(R), prev = L.best[dv] || 0;
    const newBest = sc.total > prev;
    if (newBest) L.best[dv] = sc.total;
    return { ...sc, prev, newBest, diver: dv, names: (R.bounty?.names || []).slice() };
  }

  const lamps = S => { const n = life(S).n; return LAMPS.map(([id, name, color, need]) => ({ id, name, color, need, open: n >= need })); };
  function lamp(S) {
    const l = lamps(S).find(x => x.id === life(S).lamp);
    return l?.open ? l.color : null;
  }
  function setLamp(S, id) {
    const l = lamps(S).find(x => x.id === id);
    if (!l?.open) return false;
    life(S).lamp = id;
    return true;
  }
  function paintRoot(root, S) {
    const c = lamp(S);
    if (!root?.style) return;
    if (c) root.style.setProperty('--lmb-lamp', c);
    else root.style.removeProperty('--lmb-lamp');
    root.toggleAttribute?.('data-lamp', !!c);
  }

  /* ---------------------------------------------------------------- views */
  function row(b, h, zone) {
    const r = h.el('div', 'lmb-row' + (b.done ? ' done' : b.bad ? ' bad' : ''));
    const bar = h.el('i', 'lmb-bar');
    bar.style.setProperty('--p', (b.n / b.goal).toFixed(3));
    const txt = h.el('span', '', title(b));
    if (b.bad && !b.done) txt.title = 'Missed on this floor · the next floor counts again';
    r.append(h.ico(b.done ? 'check' : 'crown'), txt, bar, h.el('small', '', b.done ? 'done' : b.n + '/' + b.goal), h.el('em', '', rewardText(b, zone)));
    return r;
  }
  // The map: three goals with live progress.
  function panel(R, h) {
    const B = ensure(R, h);
    const box = h.el('div', 'lmb-panel' + (B.fresh ? ' fresh' : ''));
    B.fresh = false;
    box.setAttribute('aria-label', 'Bounties for this zone');
    const head = h.el('div', 'lmb-head');
    head.append(h.el('b', '', 'Bounties · floors ' + (B.zone * 3 + 1) + '–' + (B.zone * 3 + 3)), h.el('small', '', B.list.filter(b => b.done).length + '/' + B.list.length + ' done · B'));
    box.append(head);
    for (const b of B.list) box.append(row(b, h, B.zone));
    return box;
  }
  // The fight: one pip per bounty.
  function pips(R, h) {
    const B = ensure(R, h), box = h.el('div', 'lmb-pips');
    for (const b of B.list) {
      const p = h.el('i', b.done ? 'done' : '');
      p.style.setProperty('--p', (b.n / b.goal).toFixed(3));
      p.title = title(b) + ' · ' + (b.done ? 'done' : b.n + '/' + b.goal);
      box.append(p);
    }
    box.setAttribute('aria-label', 'Bounties ' + B.list.filter(b => b.done).length + ' of ' + B.list.length);
    return box;
  }
  function scoreEl(R, h) {
    const s = score(R), best = life(h.state?.() || {}).best[R.diver || 'pilot'] || 0;
    const chip = h.el('span', 'lm-stat lmb-score' + (R.bounty?.beat ? ' best' : ''));
    chip.append(h.ico('star'), h.el('b', '', s.total.toLocaleString('en')), h.el('small', '', 'score'));
    chip.title = 'Dive score' + (s.hard ? ' (hardcore ×1.5)' : '') + (best ? ' · best ' + best.toLocaleString('en') : '') +
      '. Depth, clean recalls, surges, recovered misses, flawless rooms and bounties.';
    return chip;
  }
  // The death screen: the breakdown and the best.
  function overEl(sc, h) {
    const box = h.el('div', 'lmb-over' + (sc.newBest ? ' best' : ''));
    const head = h.el('div', 'lmb-head');
    head.append(h.el('b', '', sc.total.toLocaleString('en')), h.el('span', '', sc.newBest ? (sc.prev ? 'New best score' : 'First score') : 'score · best ' + sc.prev.toLocaleString('en')));
    box.append(head);
    const list = h.el('div', 'lmb-parts');
    for (const [, label, pts] of sc.parts) if (pts) {
      const r = h.el('div');
      r.append(h.el('span', '', label), h.el('b', '', '+' + pts));
      list.append(r);
    }
    if (sc.hard) {
      const r = h.el('div');
      r.append(h.el('span', '', 'Hardcore'), h.el('b', '', '×1.5'));
      list.append(r);
    }
    box.append(list);
    if (sc.names?.length) box.append(h.el('p', '', 'Bounties: ' + sc.names.join('  ·  ')));
    return box;
  }
  // The board (B): current bounties, lifetime progress, lamp colours.
  function board(card, close, R, h, reopen) {
    const S = h.state(), L = life(S);
    card.append(h.micro(L.n + ' bounties completed in all'), h.el('h2', '', 'Bounties'));
    if (R) {
      const B = ensure(R, h), list = h.el('div', 'lmb-panel');
      for (const b of B.list) list.append(row(b, h, B.zone));
      card.append(list);
    } else card.append(h.el('p', '', 'Each zone of three floors offers three goals. Recall unaided, recover misses and cover your weakest subject to complete them.'));
    const best = Object.entries(L.best);
    if (best.length) card.append(h.el('p', 'lmb-bests', 'Best score  ·  ' + best.map(([d, n]) => (h.diverName?.(d) || d) + ' ' + n.toLocaleString('en')).join('  ·  ')));
    card.append(h.micro('Lamp colour  ·  lights your diver and its trail'));
    const grid = h.el('div', 'lmb-lamps');
    const cur = L.lamp && lamp(S) ? L.lamp : 'diver';
    for (const l of lamps(S)) {
      const b = h.el('button', 'lm-choice lmb-lamp' + (l.id === cur ? ' on' : '') + (l.open ? '' : ' locked'));
      b.type = 'button';
      b.style.setProperty('--c', l.color || 'var(--ice)');
      b.append(h.el('i'), h.el('b', '', l.name), h.el('small', '', l.open ? (l.id === cur ? 'in use' : 'choose') : l.need + ' bounties'));
      b.disabled = !l.open;
      b.setAttribute('aria-pressed', String(l.id === cur));
      b.onclick = () => { setLamp(S, l.id); h.save?.(); reopen?.(); };
      grid.append(b);
    }
    card.append(grid, h.btn('Close', close, 'lm-ghost', null, 'Esc'));
  }

  return { DEFS, LAMPS, PTS, zoneOf, roll, ensure, note, title, score, finish, life, lamps, lamp, setLamp, paintRoot, panel, pips, scoreEl, overEl, board };
})();
