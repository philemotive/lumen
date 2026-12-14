// Kelp beds, wild creatures and your crew.
// Tall kelp on the map hides wild creatures. Crossing a bed can start an encounter,
// Enter inside one searches it. Weaken a wild creature, throw a net (↑) and recall
// one command clean to bind it. Caught creatures join your crew for good: the partner
// swims beside you in every fight, grows with your clean answers and changes shape
// at levels 5 and 12. Pure rules live here; 65-lumen.js wires them into the dive.
'use strict';
const LumenWild = (() => {
  // the bestiary (64-lumen-bestiary.js): 112 species. Without it the 18 old shapes work as before.
  const BS = typeof LumenBestiary === 'object' ? LumenBestiary : null;
  // one line of three shapes per species, in the order of the creature voices:
  // linux, nvim, tmux, net, git, c
  const LINES = [
    { type: 'Shell', names: ['Jellit', 'Pipejelly', 'Kernelaria'], deck: 'linux',
      lore: ['Drifts with the current and stings anything that types too fast.', 'Every tentacle carries output into the next one.', 'Glows at the bottom of the trench and keeps every process running.'] },
    { type: 'Modal', names: ['Raylet', 'Modray', 'Vimanta'], deck: 'nvim',
      lore: ['Swims in one mode at a time and blinks when it switches.', 'Glides without touching anything with its fins.', 'Moves faster than the eye. Nobody has seen it leave insert mode.'] },
    { type: 'Pane', names: ['Squiblet', 'Panequid', 'Splitkraken'], deck: 'tmux',
      lore: ['Splits in two when startled, then forgets which half it is.', 'Each arm watches a different window.', 'Holds whole sessions in its arms, even after you swim away.'] },
    { type: 'Packet', names: ['Pingfry', 'Shoalnet', 'Routerfin'], deck: 'net',
      lore: ['Darts off and always comes back. Mostly.', 'A school that passes messages fin to fin.', 'Knows every current in the sea and the fastest one home.'] },
    { type: 'Branch', names: ['Forkcalf', 'Branchback', 'Mergewhale'], deck: 'git',
      lore: ['Leaves a copy of itself behind wherever it plays.', 'Its back carries the history of every reef it has crossed.', 'Sings the old songs back together, conflict by conflict.'] },
    { type: 'Pointer', names: ['Eelbit', 'Pointeel', 'Mallocoil'], deck: 'c',
      lore: ['Always points at something. Rarely at the right thing.', 'Follows its own tail through memory.', 'Coils around whole regions of the deep and frees them when done.'] },
  ];
  // each type finds the weak spot of the next one: Shell → Pane → Modal → Branch → Packet → Pointer → Shell
  // a small mark per line: jelly, ray, squid, school, whale, eel
  const ART = [
    'M5 11a7 7 0 0 1 14 0ZM7 11q0 5-2 9M10 11q1 5-1 10M14 11q-1 5 1 10M17 11q0 5 2 9',
    'M2 11Q12 2 22 11Q15 12.5 12 21Q9 12.5 2 11ZM9 9.5h.1M15 9.5h.1',
    'M12 2Q18 6 17 12H7Q6 6 12 2ZM8 12q-1 5-3 8M10.5 12q0 5-1 9M13.5 12q0 5 1 9M16 12q1 5 3 8M10 8h.1M14 8h.1',
    'M2 9Q6 5 10 9Q6 13 2 9ZM10 9l3-2.5v5ZM11 16Q15 12 19 16Q15 20 11 16ZM19 16l3-2.5v5ZM5 17h.1M14 5h.1',
    'M2 13Q3 6 12 7Q19 7.5 20 12L23 9 22 14 23 18 19 15Q15 20 7 19Q2 18 2 13ZM7 11h.1M3 14h9',
    'M2 10Q5 6 8 10T14 10T20 9Q23 11 20 13Q17 16 14 14T8 14T2 14ZM4.5 11h.1',
  ];
  const BEATS = { 0: 2, 2: 1, 1: 4, 4: 3, 3: 5, 5: 0 };
  const EVOLVE = [5, 12];
  const NETS = 3, NET_PRICE = 4, BED_LEFT = 3;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const stageOf = lvl => (lvl >= EVOLVE[1] ? 2 : lvl >= EVOLVE[0] ? 1 : 0);
  const nameOf = (sp, stage, species) => (BS && species && BS.get(species)?.name) || LINES[sp].names[Math.min(2, stage)];
  // a crew mon keeps the base of its line (m.species); the shape it wears follows its level
  const specOf = m => (BS && m.species ? BS.current(m.species, m.lvl) : null);
  const posOf = m => (BS && m.species ? BS.posAt(m.species, m.lvl) : stageOf(m.lvl));
  const evoOf = m => (BS && m.species && BS.get(m.species) ? BS.get(m.species).evo : EVOLVE);
  const nameAt = (m, pos) => { const b = BS && m.species ? BS.lineOf(m.species)[pos] : null; return b ? b.name : nameOf(m.sp, pos); };
  const keyAt = (m, pos) => { const b = BS && m.species ? BS.lineOf(m.species)[pos] : null; return b ? BS.key(b.id) : m.sp + ':' + pos; };
  const beats = (a, b) => a != null && b != null && BEATS[a] === b;
  const weakTo = sp => +Object.keys(BEATS).find(k => BEATS[k] === sp);
  // xp to the next level grows slowly: a partner levels every room or two early on
  const need = lvl => 4 + 2 * lvl;

  // the wild shape you meet: deeper water, older creatures
  function wildStage(floor, r = Math.random()) {
    if (floor >= 12 && r < 0.25) return 2;
    if (floor >= 6 && r < 0.4) return 1;
    return 0;
  }
  // a wild level always fits its shape: a young one you catch is still young
const wildLevel = (floor, stage, ev = EVOLVE) => Math.max(ev[stage - 1] || 1, Math.min((ev[stage] || 31) - 1, 1 + Math.floor(floor / 2) + stage * 2));
  // a weak creature, a fast answer and a rare shape all change the odds
  function chance({ hp, max, surge, lum, stage = 0 }) {
    const worn = 1 - clamp(hp / Math.max(1, max), 0, 1);
    const p = 0.25 + 0.65 * worn + (surge ? 0.15 : 0) - (lum ? 0.15 : 0) - 0.1 * stage;
    return clamp(p, 0.1, 0.95);
  }
  // how many wobbles the net shows: a catch always wobbles three times
  const wobbles = (ok, p, r = Math.random()) => (ok ? 3 : r < p ? 2 : r < 0.5 + p / 2 ? 1 : 0);
  // stepping into a bed, or searching one you stand in
  function rustle(bed, searching, r = Math.random()) {
    if (bed.left == null) bed.left = BED_LEFT;
    if (bed.left <= 0) return false;
    const hit = r < (searching ? 0.85 : bed.crossed ? 0.4 : 0.65);
    bed.crossed = true;
    if (hit) {
      bed.left--;
      if (!bed.left) bed.d = true;
    }
    return hit;
  }

  // ------------------------------------------------------------------ the crew, kept between dives
  function crew(S) {
    S.crew ||= { mons: [], partner: null, seen: {}, caught: {}, n: 0 };
    // old crew mons {sp, lvl} become variants 1-3 of the matching body plan
    if (BS) for (const m of S.crew.mons) if (!m.species) m.species = BS.fromOld(m.sp) || undefined;
    return S.crew;
  }
  const partner = S => {
    const C = S.crew;
    return C && C.mons.find(m => m.id === C.partner) || null;
  };
  function see(S, sp, stage, species) {
    crew(S).seen[BS && species && BS.get(species) ? BS.key(species) : sp + ':' + stage] = 1;
  }
  function add(S, { sp, stage = 0, lvl = 1, card, lum = false, floor = 1, at = Date.now(), species }) {
    const C = crew(S);
    // a species id names the shape; the mon keeps the base of its line and a level inside that shape
    let base;
    if (BS) {
      const s = BS.get(species) || BS.get(BS.fromOld(sp));
      if (s) { base = s.line[0]; stage = s.pos; if (species) sp = BS.typeIx(s); }
    }
    const ev = base ? BS.get(base).evo : EVOLVE;
    const m = { id: 'm' + (++C.n) + '-' + (at % 100000), sp, lvl: Math.max(lvl, ev[stage - 1] || 1), xp: 0, card: card || null, lum: !!lum, floor, at, wins: 0 };
    if (base) m.species = base;
    C.mons.push(m);
    for (let s = 0; s <= posOf(m); s++) C.seen[keyAt(m, s)] = C.caught[keyAt(m, s)] = 1;
    if (!C.partner) C.partner = m.id;
    return m;
  }
  function setPartner(S, id) {
    const C = crew(S);
    if (C.mons.some(m => m.id === id)) C.partner = id;
  }
  function release(S, id) {
    const C = crew(S);
    C.mons = C.mons.filter(m => m.id !== id);
    if (C.partner === id) C.partner = C.mons[0]?.id || null;
  }
  // xp in, levels and a new shape out
  function grow(S, m, n) {
    if (!m || n <= 0) return { levels: 0, evolved: false };
    const before = posOf(m);
    let levels = 0;
    m.xp += n;
    while (m.lvl < 50 && m.xp >= need(m.lvl)) {
      m.xp -= need(m.lvl);
      m.lvl++;
      levels++;
    }
    const after = posOf(m);
    if (after > before) {
      const C = crew(S);
      C.seen[keyAt(m, after)] = C.caught[keyAt(m, after)] = 1;
      (C.evolve ||= []).push({ id: m.id, from: before, to: after });
    }
    return { levels, evolved: after > before };
  }
  const finalShape = m => (BS && m.species ? posOf(m) >= 1 && posOf(m) === BS.get(m.species).line.length - 1 : stageOf(m.lvl) >= 2);
  // what the partner adds to a clean strike: its own subject, a weak spot, its shape
  function assist(m, { deck, foeSp, helped }) {
    if (!m || helped) return { dmg: 0, own: false, edge: false };
    const own = LINES[m.sp].deck === deck;
    const edge = beats(m.sp, foeSp);
    return { dmg: (own ? 1 : 0) + (edge ? 1 : 0) + (finalShape(m) ? 1 : 0), own, edge };
  }
  const xpFor = (m, { deck, helped }) => (helped || !m ? 0 : LINES[m.sp].deck === deck ? 2 : 1);

  // ------------------------------------------------------------------ views (helpers come from 65-lumen.js)
  function typeChip(h, sp) {
    const t = h.el('span', 'lm-type', LINES[sp].type);
    t.style.setProperty('--ink', h.color(sp));
    return t;
  }
  function monName(m) {
    return nameOf(m.sp, posOf(m), specOf(m)?.id);
  }
  function monCard(h, m, { big = false, partnerId, onPick } = {}) {
    const st = posOf(m), line = LINES[m.sp], sps = BS && m.species ? BS.lineOf(m.species) : null, cur = sps?.[st];
    const b = h.el(onPick ? 'button' : 'div', 'lm-mon' + (big ? ' big' : '') + (m.id === partnerId ? ' partner' : '') + (m.lum ? ' lum' : ''));
    if (onPick) {
      b.type = 'button';
      b.onclick = onPick;
      b.classList.add('lm-choice');
    }
    b.style.setProperty('--ink', h.color(m.sp));
    const art = h.el('div', 'lm-mon-art');
    art.append(h.shape?.(m.sp, st, big ? 76 : 52, false, cur?.id) || h.art(ART[m.sp]));
    art.dataset.stage = st;
    const top = h.el('div', 'lm-mon-top');
    top.append(h.el('b', '', monName(m) + (m.lum ? ' ✦' : '')), h.el('em', '', 'Lv ' + m.lvl));
    const bar = h.el('i', 'lm-mon-xp');
    bar.style.setProperty('--xp', (m.xp / need(m.lvl)).toFixed(3));
    b.append(art, top, typeChip(h, m.sp), bar);
    if (m.id === partnerId) b.append(h.el('span', 'lm-mon-flag', 'Partner'));
    if (big) {
      b.append(h.el('p', '', cur ? cur.lore : line.lore[Math.min(2, st)]));
      // the whole line: where it came from, what it is now, what it can still become
      const evo = h.el('div', 'lm-evoline');
      const ev = evoOf(m);
      for (let s = 0; s < (sps ? sps.length : 3); s++) {
        if (s) {
          const step = h.el('span', 'lm-evoline-step' + (st >= s ? ' done' : ''));
          step.append(h.el('i', '', '→'), h.el('small', '', 'Lv ' + ev[s - 1]));
          evo.append(step);
        }
        const k = keyAt(m, s);
        const known = s <= st || !!h.S.crew?.seen?.[k] || !!h.S.crew?.caught?.[k];
        const cell = h.el('div', 'lm-evoline-cell' + (s === st ? ' now' : '') + (known ? '' : ' unknown'));
        cell.append(h.shape?.(m.sp, s, 64, !known, sps?.[s]?.id) || h.art(ART[m.sp]), h.el('b', '', known ? nameAt(m, s) : '???'));
        cell.title = s === st ? 'Now' : s < st ? 'Its earlier shape' : known ? 'Changes into this at Lv ' + EVOLVE[s - 1] : 'Not met yet';
        evo.append(cell);
      }
      b.append(evo);
      const facts = h.el('div', 'lm-mon-facts');
      const next = ev.find(l => l > m.lvl);
      const fact = (k, v) => {
        const row = h.el('div');
        row.append(h.el('span', '', k), h.el('b', '', v));
        facts.append(row);
      };
      fact('Strong against', LINES[BEATS[m.sp]].type + ' creatures · +1 damage');
      fact('Own subject', h.topic(line.deck) + ' answers · +1 damage, double xp');
      if (finalShape(m)) fact('Final shape', '+1 damage on every clean strike');
      else if (next) fact('Changes shape', 'at Lv ' + next + ' into ' + (h.S.crew?.seen?.[keyAt(m, st + 1)] ? nameAt(m, st + 1) : '???'));
      fact('Next level', (need(m.lvl) - m.xp) + ' xp · clean answers in fights');
      if (m.card && h.cardText(m.card)) {
        const row = h.el('div', 'lm-mon-cmd');
        row.append(h.el('span', '', 'Caught with'), h.el('code', '', h.cardText(m.card)));
        facts.append(row);
      }
      b.append(facts);
    }
    return b;
  }
  const crewSeen = (S, sp, st) => !!S.crew?.seen?.[sp + ':' + st];
  // the tide log: every shape of every line, caught, seen or still a shadow
  function logEl(h) {
    const C = crew(h.S);
    const box = h.el('div', 'lm-tidelog');
    if (BS) {
      for (const plan of BS.PLANS) {
        const row = h.el('div', 'lm-tidelog-row');
        const cs = BS.LIST.filter(x => x.plan === plan);
        row.append(h.el('b', 'lm-tidelog-plan', plan));
        for (const x of cs) {
          const k = BS.key(x.id), cell = h.el('span', C.caught[k] ? 'caught' : C.seen[k] ? 'seen' : 'unknown', C.caught[k] || C.seen[k] ? x.name : '???');
          cell.title = C.caught[k] ? 'Caught' : C.seen[k] ? 'Seen, not caught yet' : 'Not met yet';
          row.append(cell);
        }
        box.append(row);
      }
      return box;
    }
    LINES.forEach((line, sp) => {
      const row = h.el('div', 'lm-tidelog-row');
      row.style.setProperty('--ink', h.color(sp));
      row.append(typeChip(h, sp));
      for (let st = 0; st < 3; st++) {
        const k = sp + ':' + st;
        const cell = h.el('span', C.caught[k] ? 'caught' : C.seen[k] ? 'seen' : 'unknown', C.caught[k] || C.seen[k] ? line.names[st] : '???');
        cell.title = C.caught[k] ? 'Caught' : C.seen[k] ? 'Seen, not caught yet' : 'Not met yet';
        row.append(cell);
      }
      box.append(row);
    });
    return box;
  }
  const logCount = S => Object.keys(crew(S).caught).length;

  // ------------------------------------------------------------------ party of six, box, dex
  const PARTY = 6, TOTAL = BS ? BS.LIST.length : LINES.length * 3;
  const party = S => crew(S).mons.slice(0, PARTY);
  const box = S => crew(S).mons.slice(PARTY);
  // swap a creature with its neighbour: the first six are the party, the rest wait in the box
  function moveMon(S, id, delta) {
    const a = crew(S).mons, i = a.findIndex(m => m.id === id), j = clamp(i + delta, 0, a.length - 1);
    if (i < 0 || i === j) return false;
    [a[i], a[j]] = [a[j], a[i]];
    return true;
  }
  // seen, caught and mastered shapes; isMastered(cardId) tells whether a card is stable in FSRS
  function dexStats(S, isMastered) {
    const C = crew(S), mastered = {};
    if (isMastered) for (const m of C.mons) if (m.card && isMastered(m.card)) for (let s = 0; s <= posOf(m); s++) mastered[keyAt(m, s)] = 1;
    const seen = Object.keys(C.seen).length, caught = Object.keys(C.caught).length;
    return { seen: Math.max(seen, caught), caught, mastered: Object.keys(mastered).length, total: TOTAL, pct: Math.round(100 * caught / TOTAL), marks: mastered };
  }
  const dexLine = d => 'Seen ' + d.seen + ' · Caught ' + d.caught + ' · ' + d.pct + '%';
  const dexNo = (sp, st) => String(sp * 3 + st + 1).padStart(3, '0');
  const dexNoOf = id => String(BS.LIST.findIndex(x => x.id === id) + 1).padStart(3, '0');
  // dexState(S, sp, st, marks) for the old shapes, dexState(S, speciesId, marks) for the bestiary
  const dexState = (S, sp, st, marks = {}) => {
    const k = typeof sp === 'string' ? BS.key(sp) : sp + ':' + st, C = crew(S);
    if (typeof sp === 'string') marks = st || {};
    return marks[k] ? 'mastered' : C.caught[k] ? 'caught' : C.seen[k] ? 'seen' : 'unknown';
  };
  // the dex grid and an entry page; h comes from 65-lumen.js, onOpen(sp, st) shows the entry
  function dexGrid(h, marks, onOpen) {
    const grid = h.el('div', 'lm-dex');
    if (BS) {
      for (const x of BS.LIST) {
        const state = dexState(h.S, x.id, marks), sp = BS.typeIx(x);
        const c = h.el('button', 'lm-dex-cell ' + state + ' lm-choice');
        c.type = 'button';
        c.style.setProperty('--ink', h.color(sp));
        const art = h.el('div', 'lm-mon-art');
        art.dataset.stage = x.pos;
        art.append(h.shape?.(sp, x.pos, 44, state === 'unknown', x.id) || h.art(ART[sp]));
        c.append(h.el('span', 'no', '#' + dexNoOf(x.id)), art, h.el('b', '', state === 'unknown' ? '???' : x.name));
        c.onclick = () => onOpen(x.id);
        grid.append(c);
      }
      return grid;
    }
    LINES.forEach((line, sp) => {
      for (let st = 0; st < 3; st++) {
        const state = dexState(h.S, sp, st, marks);
        const c = h.el('button', 'lm-dex-cell ' + state + ' lm-choice');
        c.type = 'button';
        c.style.setProperty('--ink', h.color(sp));
        const art = h.el('div', 'lm-mon-art');
        art.dataset.stage = st;
        art.append(h.art(ART[sp]));
        c.append(h.el('span', 'no', '#' + dexNo(sp, st)), art, h.el('b', '', state === 'unknown' ? '???' : line.names[st]));
        c.onclick = () => onOpen(sp, st);
        grid.append(c);
      }
    });
    return grid;
  }
  function dexEntryId(h, id, marks) {
    const x = BS.get(id), sp = BS.typeIx(x), line = LINES[sp], state = dexState(h.S, id, marks), known = state !== 'unknown';
    const box = h.el('div', 'lm-dex-entry ' + state);
    box.style.setProperty('--ink', h.color(sp));
    const art = h.el('div', 'lm-mon-art');
    art.dataset.stage = x.pos;
    art.append(h.shape?.(sp, x.pos, 120, !known, id) || h.art(ART[sp]));
    box.append(art, h.el('div', 'no', '#' + dexNoOf(id) + '  ·  ' + (known ? x.type : '???') + '  ·  ' + state));
    box.append(h.el('h3', '', known ? x.name : '???'));
    box.append(h.el('p', '', known ? x.lore : 'Not met yet. It lives from floor ' + x.floors[0] + ' down, among ' + h.topic(line.deck) + ' commands.'));
    const facts = h.el('div', 'lm-mon-facts');
    const fact = (k, v) => { const r = h.el('div'); r.append(h.el('span', '', k), h.el('b', '', v)); facts.append(r); };
    fact('Stands for', h.topic(line.deck) + ' commands');
    fact('Depth', 'tier ' + x.tier + (known ? '  ·  ' + x.rarity : ''));
    if (x.pos > 0) fact('Grows from', BS.get(x.line[x.pos - 1]).name + ' at Lv ' + x.evo[x.pos - 1]);
    if (x.pos < x.line.length - 1) fact('Changes into', (h.S.crew?.seen?.[BS.key(x.line[x.pos + 1])] ? BS.get(x.line[x.pos + 1]).name : '???') + ' at Lv ' + x.evo[x.pos]);
    if (known) fact('Strong against', LINES[BEATS[sp]].type);
    for (const m of crew(h.S).mons.filter(m => m.species === x.line[0] && m.card && posOf(m) >= x.pos).slice(0, 3)) if (h.cardText(m.card)) fact('Caught with', h.cardText(m.card));
    box.append(facts);
    return box;
  }
  function dexEntry(h, sp, st, marks) {
    if (BS && typeof sp === 'string') return dexEntryId(h, sp, st);
    const line = LINES[sp], state = dexState(h.S, sp, st, marks), known = state !== 'unknown';
    const box = h.el('div', 'lm-dex-entry ' + state);
    box.style.setProperty('--ink', h.color(sp));
    const art = h.el('div', 'lm-mon-art');
    art.dataset.stage = st;
    art.append(h.art(ART[sp]));
    const mine = crew(h.S).mons.filter(m => m.sp === sp && m.card && posOf(m) >= st);
    box.append(art, h.el('div', 'no', '#' + dexNo(sp, st) + '  ·  ' + (known ? line.type : '???') + '  ·  ' + state));
    box.append(h.el('h3', '', known ? line.names[st] : '???'));
    box.append(h.el('p', '', known ? line.lore[st] : 'Not met yet. Find it in the kelp of ' + h.topic(line.deck) + ' floors.'));
    const facts = h.el('div', 'lm-mon-facts');
    const fact = (k, v) => { const r = h.el('div'); r.append(h.el('span', '', k), h.el('b', '', v)); facts.append(r); };
    fact('Stands for', h.topic(line.deck) + ' commands');
    fact('Shape', st === 0 ? 'young' : st === 1 ? 'grown, from Lv ' + EVOLVE[0] : 'final, from Lv ' + EVOLVE[1]);
    if (known) fact('Strong against', LINES[BEATS[sp]].type);
    for (const m of mine.slice(0, 3)) if (h.cardText(m.card)) fact('Caught with', h.cardText(m.card));
    box.append(facts);
    return box;
  }

  return { LINES, BEATS, EVOLVE, NETS, NET_PRICE, BED_LEFT, stageOf, nameOf, beats, weakTo, need, wildStage, wildLevel,
    chance, wobbles, rustle, crew, partner, see, add, setPartner, release, grow, assist, xpFor, monName, monCard, logEl,
    logCount, typeChip, ART, PARTY, TOTAL, party, box, moveMon, dexStats, dexLine, dexNo, dexNoOf, dexState, dexGrid, dexEntry,
    specOf, posOf, evoOf, nameAt, keyAt, finalShape, BS };
})();
if (typeof module === 'object') module.exports = LumenWild;
