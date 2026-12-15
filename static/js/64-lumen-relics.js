// Lumen adaptations, part two: builds. Every adaptation carries tags; two of a tag give a set bonus,
// three double it. Every adaptation that fires pulses in the relic bar with a short label, so the
// build is visible in every fight. 65-lumen.js calls the hooks below through a guard, so the game
// still runs (with the old adaptations only) when this file is missing. Unknown ids in a save are
// ignored by the bar and the pick sheets.
'use strict';
const LumenRelics = (() => {
  // tag: [label, what the set bonus does at two (three doubles it)]
  const TAGS = {
    combo: ['Combo', 'Clean strikes at ×3 combo or more deal +1'],
    surge: ['Surge', 'Surges deal +1'],
    bet: ['Bet', 'Won bets pay +1 pearl'],
    lantern: ['Lantern', 'Strikes after a lantern hint deal +2'],
    subject: ['Specialist', 'Specialist and Polyglot bonuses +1'],
    pearl: ['Hoard', '+2 pearls for every room you clear'],
    guard: ['Guard', 'One more shield on every floor'],
  };
  // the pieces that were already in the game, tagged so they join the builds
  const OLD = {
    lure: ['guard'], organ: ['combo'], bloom: ['combo', 'guard'], echo: ['lantern'], diver: ['pearl'],
    remora: ['guard'], slack: ['surge'], scales: ['guard'], ink: ['guard'], shell: ['guard'],
    rhythm: ['surge'], fang: ['combo'], heart: ['guard'], moon: ['guard'],
  };
  // [name, icon, what it does, rarity, tags]
  const NEW = {
    pulse: ['Pulse coral', 'pulse', 'From a ×3 combo, clean strikes deal +1', 'common', ['combo']],
    chain: ['Chain siphonophore', 'chain', 'Every fifth strike of a combo pays 1 pearl and may bring a heart (rarely)', 'rare', ['combo']],
    jet: ['Squid jet', 'jet', 'Surges deal +2', 'common', ['surge']],
    riptide: ['Riptide fin', 'riptide', 'Two surges in a row: the second deals +3', 'rare', ['surge']],
    cowrie: ["Gambler's cowrie", 'cowrie', 'Won bets pay +1 pearl', 'common', ['bet', 'pearl']],
    dice: ['Nautilus dice', 'dice', 'Won bets deal +2 more', 'rare', ['bet']],
    hedge: ['Hermit hedge', 'shield', 'One lost bet per floor costs no heart', 'rare', ['bet', 'guard']],
    wick: ['Glow wick', 'wick', 'Strikes with a lantern hint deal +2', 'common', ['lantern']],
    lesson: ['Lamp eel', 'eel', 'After a lantern hint, your next clean strike deals +3', 'rare', ['lantern']],
    fin: ['Specialist fin', 'target', 'Answers in your attuned subject deal +2 (attuned when found)', 'rare', ['subject']],
    poly: ['Polyglot wrasse', 'globe', 'The first clean answer of each subject in a room deals +2', 'common', ['subject']],
    hoard: ["Dragon's hoard", 'hoard', 'Strikes deal +1 per 8 pearls you carry (up to +4)', 'epic', ['pearl']],
    kraken: ['Kraken heart', 'kraken', 'Clean strikes deal +1 per two in your combo (up to +5). Drawback: a wrong answer also costs 3 pearls', 'legendary', ['combo']],
    glass: ['Glass Cannon', 'glass', 'Damage +3. Drawback: one heart less', 'legendary', ['surge', 'bet']],
    codex: ['Abyssal codex', 'codex', 'The lantern is free and hinted strikes deal full damage. Drawback: a wrong answer also costs 3 pearls', 'legendary', ['lantern']],
  };
  const ICONS = {
    pulse: 'M2 12h4l2-5 3 10 3-8 2 3h6',
    chain: 'M9 15 15 9M7.5 11.5 5 14a3.5 3.5 0 0 0 5 5l2.5-2.5M16.5 12.5 19 10a3.5 3.5 0 0 0-5-5l-2.5 2.5',
    jet: 'M12 2c3 3 4 6 4 10l-4 3-4-3c0-4 1-7 4-10ZM9 17l-2 5M12 17v5M15 17l2 5',
    riptide: 'M3 12q4-7 9 0t9 0M3 18q4-7 9 0t9 0M14 4l4 2-4 2',
    cowrie: 'M12 3c5 0 7 5 7 9s-2 9-7 9-7-5-7-9 2-9 7-9ZM12 6v12M10 8h1M10 11h1M10 14h1M13 9h1M13 12h1M13 15h1',
    dice: 'M4 4h16v16H4ZM8.5 8.5h.1M15.5 15.5h.1M15.5 8.5h.1M8.5 15.5h.1M12 12h.1',
    wick: 'M12 3c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7ZM12 13v8M8 21h8',
    eel: 'M3 14q3-6 7-2t7-2 4 2M19 11.5h.1M3 14l-1 3',
    target: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
    globe: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    hoard: 'M4 19h16M6 19a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3M8 16a2.5 2.5 0 0 1 4-2 2.5 2.5 0 0 1 4 2M10 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    kraken: 'M7 10a5 5 0 0 1 10 0v3H7ZM8 13c0 4-3 4-4 7M11 13c0 4-1 5-2 8M13 13c0 4 1 5 2 8M16 13c0 4 3 4 4 7M10 9h.1M14 9h.1',
    glass: 'M5 9a7 7 0 0 1 14 0c0 2-1 3-2 3H7c-1 0-2-1-2-3ZM8 12l-1 9M12 12v8M16 12l1 9M10 5l1 3',
    codex: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3ZM5 17a3 3 0 0 1 3-3h11M12 7l1 2 2 .5-1.5 1.5.5 2-2-1-2 1 .5-2L9 9.5l2-.5Z',
  };
  const RAR = { legendary: { w: 0.6, price: 30 } };
  const DECKS = ['linux', 'nvim', 'tmux', 'net', 'git', 'c'];
  const NAMES = { linux: 'Linux', nvim: 'Neovim', tmux: 'tmux', net: 'Network', git: 'Git', c: 'C' };
  let api = null, RELICS = null;
  const log = [];

  function install(o) {
    api = o.api;
    RELICS = o.RELICS;
    for (const [k, d] of Object.entries(NEW)) RELICS[k] = d;
    for (const [k, t] of Object.entries(OLD)) if (RELICS[k]) RELICS[k][4] = t;
    o.RAR_W.legendary = RAR.legendary.w;
    o.RAR_PRICE.legendary = RAR.legendary.price;
    Object.assign(o.P, ICONS);
  }
  const R = () => api?.run();
  const rx = r => (r.rx ||= {});
  const tagsOf = k => RELICS?.[k]?.[4] || [];
  const owned = r => [...new Set((r?.relics || []).filter(k => RELICS[k]))];
  // 0, 1 (two of a tag) or 2 (three or more)
  function setLevel(tag, r = R()) {
    const n = owned(r).filter(k => tagsOf(k).includes(tag)).length;
    return n >= 3 ? 2 : n >= 2 ? 1 : 0;
  }
  const sets = (r = R()) => Object.keys(TAGS).map(t => [t, setLevel(t, r)]).filter(([, l]) => l);

  /* ---------------------------------------------------------------- feedback */
  let queue = [], timer = 0;
  // a relic fired: pulse its icon in the bar and float a short label
  function fire(k, label, tone = '') {
    if (R()?.hearts && /light/.test(label)) return;   // a heart is luck: the game says it when one comes
    log.push({ k, label });
    if (log.length > 40) log.shift();
    queue.push({ k, label, tone, at: Date.now() });
    if (!timer) timer = setTimeout(flush, 40);
  }
  const recent = [];
  function flush() {
    timer = 0;
    const items = queue.splice(0);
    const ui = api?.ui?.();
    if (!ui || typeof document === 'undefined' || !document.createElement) return;
    for (const it of items) recent.push(it);
    while (recent.length && Date.now() - recent[0].at > 1400) recent.shift();
    bar(ui.querySelector('.lm-relicbar'));
    let layer = document.querySelector('.rx-pops');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'rx-pops';
      layer.setAttribute('aria-live', 'polite');
      document.body.append(layer);
    }
    // float above the whole pilot plate in a fight, so the labels never cover its name or light bar
    const anchor = [...ui.querySelectorAll('.lm-relicbar')].map(b => (b.closest('.lm-pilot') || b).getBoundingClientRect()).find(r => r.width > 0);
    layer.style.left = anchor ? Math.max(8, anchor.left) + 'px' : '';
    layer.style.top = anchor ? Math.max(8, anchor.top - 8) + 'px' : '';
    layer.classList.toggle('free', !anchor);
    // a burst of triggers shows the newest few, not a tower of labels
    while (layer.children.length > 3) layer.firstChild.remove();
    items.slice(-3).forEach((it, i) => {
      const d = RELICS[it.k];
      const pop = document.createElement('div');
      pop.className = 'rx-pop r-' + (d ? d[3] : 'rare') + (it.tone ? ' ' + it.tone : '');
      pop.style.setProperty('--i', i);
      if (d) pop.append(api.ico(d[1]));
      const t = document.createElement('span');
      t.textContent = (d ? d[0] : it.k) + ' ' + it.label;
      pop.append(t);
      layer.append(pop);
      setTimeout(() => pop.remove(), 1700 + i * 120);
    });
  }
  // the bar is rebuilt on every paint: mark the icons, the set bonuses and the ones that just fired
  function bar(el) {
    if (!el || !RELICS) return;
    const r = R(), lv = Object.fromEntries(sets(r));
    for (const s of el.querySelectorAll('[data-relic]')) {
      const k = s.dataset.relic, tags = tagsOf(k);
      s.tabIndex = 0;
      const on = tags.filter(t => lv[t]);
      if (on.length) s.classList.add('rx-set');
      let title = RELICS[k][0] + ': ' + RELICS[k][2];
      if (k === 'fin' && r?.rx?.attune) title += ' · attuned to ' + NAMES[r.rx.attune];
      if (tags.length) title += '\n' + tags.map(t => TAGS[t][0] + (lv[t] ? ' · set bonus ' + (lv[t] === 2 ? 'II' : 'I') + ': ' + TAGS[t][1] + (lv[t] === 2 ? ' (doubled)' : '') : '')).join('\n');
      s.title = title;
      s.setAttribute('aria-label', title);
      if (recent.some(it => it.k === k && Date.now() - it.at < 1400)) {
        s.classList.remove('rx-fire');
        void s.offsetWidth;
        s.classList.add('rx-fire');
      }
    }
    if (!el.querySelector('.rx-sets') && Object.keys(lv).length) {
      const b = document.createElement('i');
      b.className = 'rx-sets';
      b.textContent = Object.entries(lv).map(([t, l]) => TAGS[t][0] + (l === 2 ? ' II' : '')).join(' · ');
      b.title = 'Set bonus: ' + Object.entries(lv).map(([t, l]) => TAGS[t][0] + ' · ' + TAGS[t][1] + (l === 2 ? ' (doubled)' : '')).join('; ');
      el.append(b);
    }
  }

  /* ---------------------------------------------------------------- hooks */
  function gain(k) {
    const r = R();
    if (!r) return;
    if (k === 'glass') {
      r.max = r.hearts ? Math.max(1, r.max - 1) : Math.max(4, r.max - 3);
      r.light = Math.min(r.light, r.max);
    }
    if (k === 'fin' && !rx(r).attune) {
      const pool = (r.foe?.subjects?.length ? r.foe.subjects : r.subjects?.length ? r.subjects : DECKS);
      rx(r).attune = pool[Math.floor(Math.random() * pool.length)];
    }
  }
  // a creature swims in
  function start(foe) {
    const r = R();
    if (!r || !foe) return;
    if (has('codex')) {
      foe.charge = foe.chargeMax = Math.max(1, foe.charge - 1);
      if (!r.hearts) fire('codex', 'strikes a turn sooner', 'bad');
    }
    if (has('ink') && !r.hearts) fire('ink', '+1 turn');
    if (has('siren')) fire('siren', '−20% health');
  }
  function lantern(r) {
    if (has('codex')) fire('codex', 'free hint');
    else if (has('echo') && !r.foe?.lanternUsed && r.light > 1) fire('echo', 'free hint');
  }
  const has = k => !!R()?.relics?.includes(k);
  const nOf = k => (R()?.relics || []).filter(x => x === k).length;
  // a correct answer: returns extra damage. ctx: { foe, c, helped, sure, surge, slow, charged, dmg }
  function strike(ctx) {
    const r = R();
    if (!r) return 0;
    const { foe, c, helped, sure, surge } = ctx, x = rx(r);
    let add = 0;
    const bump = (k, n, label) => {
      add += n;
      fire(k, label || '+' + n);
    };
    // the old ones, made visible
    if (!helped && nOf('organ')) fire('organ', '+' + nOf('organ'));
    if (foe.boss && has('crown')) fire('crown', '×1.3');
    if (surge && ctx.slow && has('slack')) fire('slack', 'surge');
    if (ctx.charged && has('fang')) fire('fang', 'Tidebreak');
    if (!helped && has('bloom') && foe.cleanN % 3 === 0) fire('bloom', '+1 light');
    if (surge && has('rhythm') && foe.rhythm && !foe.rxRhythm) {
      foe.rxRhythm = true;
      fire('rhythm', '+1 light');
    }
    // the new ones
    if (!helped && r.combo >= 3 && has('pulse')) bump('pulse', 1);
    if (!helped && r.combo > 0 && r.combo % 5 === 0 && has('chain')) {
      api.heal(1);
      api.pearls(1);
      fire('chain', '+1 light +1 pearl');
    }
    if (surge && has('jet')) bump('jet', 2);
    if (surge && x.lastSurge && has('riptide')) bump('riptide', 3);
    x.lastSurge = !!surge;
    if (sure && !helped && has('cowrie')) fire('cowrie', '+' + api.pearls(1) + ' pearl');
    if (sure && !helped && has('dice')) bump('dice', 2);
    if (helped && has('wick')) bump('wick', 2);
    if (helped && has('codex')) bump('codex', 1, 'full damage');
    if (helped && has('lesson')) foe.rxLesson = true;
    else if (!helped && foe.rxLesson) {
      delete foe.rxLesson;
      if (has('lesson')) bump('lesson', 3);
    }
    const sub = setLevel('subject', r);
    if (has('fin') && x.attune && c?.deck === x.attune) bump('fin', 2 + sub, NAMES[c.deck] + ' +' + (2 + sub));
    if (!helped && has('poly') && c?.deck) {
      foe.rxPoly ||= [];
      if (!foe.rxPoly.includes(c.deck)) {
        foe.rxPoly.push(c.deck);
        bump('poly', 2 + sub, 'new subject +' + (2 + sub));
      }
    }
    if (has('hoard')) {
      const n = Math.min(4, Math.floor(r.pearls / 8));
      if (n) bump('hoard', n);
    }
    if (!helped && has('kraken')) {
      const n = Math.min(5, Math.floor(r.combo / 2));
      if (n) bump('kraken', n);
    }
    // set bonuses
    const setBump = (tag, n, label) => {
      if (!n) return;
      add += n;
      fire(firstOf(tag), 'set bonus ' + (label || '+' + n), 'set');
    };
    if (!helped && r.combo >= 3) setBump('combo', setLevel('combo', r));
    if (surge) setBump('surge', setLevel('surge', r));
    if (helped) setBump('lantern', 2 * setLevel('lantern', r));
    if (sure && !helped && setLevel('bet', r)) {
      const p = api.pearls(setLevel('bet', r));
      fire(firstOf('bet'), 'set bonus +' + p + ' pearl', 'set');
    }
    // Glass Cannon's +3 damage is a stat now (64-lumen-items.js)
    if (has('glass') && !helped) fire('glass', '+3');
    return add;
  }
  const firstOf = tag => owned(R()).find(k => tagsOf(k).includes(tag));
  // a wrong answer: returns the change to the bite. ctx: { foe, sure, bite, scales, block }
  function bite(ctx) {
    const r = R();
    if (!r) return 0;
    rx(r).lastSurge = false;
    delete ctx.foe.rxLesson;
    if (ctx.scales) fire('scales', 'no bite');
    if (ctx.scales || ctx.block) return 0;
    let d = 0;
    if (has('kraken')) {
      d += 2;
      fire('kraken', '+2 bite', 'bad');
    }
    if (has('hoard')) {
      d += 1;
      fire('hoard', '+1 bite', 'bad');
    }
    if (ctx.sure && has('hedge')) {
      d -= 1;
      fire('hedge', '−1 bite');
    }
    const g = setLevel('guard', r);
    if (g && !ctx.foe.rxGuard) {
      ctx.foe.rxGuard = true;
      d -= g;
      fire(firstOf('guard'), 'set bonus −' + g + ' bite', 'set');
    }
    if (has('shell') && ctx.bite + d > 1) fire('shell', '−1 bite');
    return Math.max(1 - ctx.bite, d);
  }
  // a room is cleared
  function clear(ctx) {
    const r = R();
    if (!r) return 0;
    if (has('diver')) fire('diver', '+1 pearl');
    if (has('remora')) fire('remora', '+1 light');
    const lv = setLevel('pearl', r);
    if (lv) {
      const p = api.pearls(2 * lv);
      fire(firstOf('pearl'), 'set bonus +' + p + ' pearls', 'set');
    }
    return 0;
  }

  /* ---------------------------------------------------------------- choosing */
  // three different adaptations; one of them shares a tag with your build when one exists
  function offer(r = R()) {
    const o = [];
    for (let i = 0; i < 24 && o.length < 3; i++) {
      const k = api.rollRelic(i < 2 && Math.random() < 0.3 ? 'rare' : null);
      if (!o.includes(k) && RELICS[k]) o.push(k);
    }
    const mine = new Set(owned(r).flatMap(tagsOf));
    if (mine.size && !o.some(k => tagsOf(k).some(t => mine.has(t)))) {
      for (let i = 0; i < 24; i++) {
        const k = api.rollRelic(null);
        if (!o.includes(k) && tagsOf(k).some(t => mine.has(t))) {
          o[o.length - 1] = k;
          break;
        }
      }
    }
    return o;
  }
  const rerollCost = r => 4 + 3 * (r?.descend?.rerolls || 0) + Math.floor((r?.floor || 1) / 3);
  // spend pearls on three new choices; returns false when you cannot pay
  function reroll(r = R()) {
    if (!r?.descend) return false;
    const cost = rerollCost(r);
    if (r.pearls < cost) return false;
    r.pearls -= cost;
    r.descend.rerolls = (r.descend.rerolls || 0) + 1;
    r.descend.opts = offer(r);
    api.save();
    return true;
  }
  // what a choice adds to your build
  function synergy(k, r = R()) {
    const mine = owned(r).filter(x => x !== k);
    return tagsOf(k).map(t => {
      const with_ = mine.filter(x => tagsOf(x).includes(t));
      const before = with_.length >= 3 ? 2 : with_.length >= 2 ? 1 : 0;
      const after = with_.length + 1 >= 3 ? 2 : with_.length + 1 >= 2 ? 1 : 0;
      return { tag: t, with: with_, level: owned(r).includes(k) ? setLevel(t, r) : after, opens: !owned(r).includes(k) && after > before };
    });
  }
  // tags, set bonus and synergy on an adaptation card (wreck, hermit, guardian pick, pause)
  function decorate({ k, b }) {
    if (!RELICS?.[k] || !b || typeof document === 'undefined' || !document.createElement) return;
    const r = R(), mine = owned(r).includes(k);
    const tags = document.createElement('div');
    tags.className = 'rx-tags';
    for (const s of synergy(k, r)) {
      const t = document.createElement('em');
      t.className = 'rx-tag rx-' + s.tag + (s.level ? ' on' : '');
      t.textContent = TAGS[s.tag][0] + (s.level ? ' ' + (s.level === 2 ? 'II' : 'I') : '');
      t.title = TAGS[s.tag][1];
      tags.append(t);
    }
    if (tags.children.length) b.append(tags);
    const syn = synergy(k, r).filter(s => mine ? s.level : s.with.length);
    if (syn.length) {
      const p = document.createElement('small');
      p.className = 'rx-syn';
      p.textContent = mine
        ? 'Set bonus: ' + syn.map(s => TAGS[s.tag][1] + (s.level === 2 ? ' (doubled)' : '')).join('; ')
        : syn.map(s => (s.opens ? 'Opens set bonus ' + TAGS[s.tag][0] + (s.level === 2 ? ' II' : '') + ' · ' : 'Synergy · ') + s.with.map(x => RELICS[x][0]).join(', ')).join('; ');
      b.append(p);
      if (!mine && syn.some(s => s.opens)) b.classList.add('rx-opens');
    }
    if (k === 'fin' && mine && r?.rx?.attune) {
      const p = document.createElement('small');
      p.className = 'rx-syn';
      p.textContent = 'Attuned to ' + NAMES[r.rx.attune];
      b.append(p);
    }
    if (RELICS[k][3] === 'legendary') b.classList.add('rx-legend');
  }
  // the guardian pick: rerolls for pearls (R) and the keys 1–3
  function descend({ card, again }) {
    const r = R();
    if (!r?.descend || !card) return;
    const cost = rerollCost(r);
    const row = document.createElement('div');
    row.className = 'rx-pickbar';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lm-btn lm-ghost small rx-reroll';
    b.textContent = 'Reroll · ' + cost + ' pearls';
    const kbd = document.createElement('kbd');
    kbd.textContent = 'R';
    b.append(kbd);
    b.disabled = r.pearls < cost;
    b.title = r.pearls < cost ? 'You carry ' + r.pearls + ' pearls' : 'Three new adaptations for ' + cost + ' pearls';
    const go = () => {
      if (reroll(r)) {
        api.sfx?.('coin');
        again();
      }
    };
    b.onclick = go;
    const hint = document.createElement('span');
    hint.className = 'lm-hint';
    hint.textContent = '1–3 to choose';
    row.append(hint, b);
    card.append(row);
    card.addEventListener('keydown', e => {
      if (e.key.toLowerCase() === 'r' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        go();
      }
    });
  }
  // the pause sheet: the build at a glance
  function pause(card) {
    const r = R(), lv = sets(r);
    if (!card || !r || typeof document === 'undefined' || !document.createElement) return;
    const box = document.createElement('div');
    box.className = 'rx-buildsum';
    const h = document.createElement('b');
    h.textContent = lv.length ? 'Set bonuses' : 'No set bonus yet';
    box.append(h);
    const p = document.createElement('span');
    p.textContent = lv.length
      ? lv.map(([t, l]) => TAGS[t][0] + (l === 2 ? ' II' : '') + ': ' + TAGS[t][1] + (l === 2 ? ' (doubled)' : '')).join(' · ')
      : 'Two adaptations with the same tag give a set bonus, three double it.';
    box.append(p);
    card.append(box);
  }

  return { install, fire, bar, gain, start, lantern, strike, bite, clear, offer, reroll, rerollCost, synergy, decorate, descend, pause, setLevel, sets, TAGS, NEW, OLD, log };
})();
