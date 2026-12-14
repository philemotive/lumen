// Creature intents: every turn a creature shows its next move above it (Slay the Spire style).
// Your answer to the current question can counter it: a surge (recalled and typed fast), a won bet,
// a clean answer or a Bloom strike. Each species has one signature move themed on its subject.
// Guardians keep their own charge and signature moves; legacy() only dresses them as an intent.
// State lives on the saved foe: foe.intent, foe.ix (rhythm), foe.shield, foe.hex. A foe without
// foe.intent (an old save, or a guardian) keeps the old charge countdown.
'use strict';
const LumenIntents = (() => {
  // [name, icon, attacks, how to counter it]
  const K = {
    lurk: ['Circling', 'eye', false, 'Gathers itself · no move'],
    bite: ['Bite', 'fang', true, 'A surge dodges 1'],
    guard: ['Guard', 'shield', false, 'Halves your strike · a surge pierces it'],
    windup: ['Wind-up', 'bolt', false, 'Next bite ×2 · a surge or a won bet breaks it'],
    mend: ['Mend', 'leaf', false, 'Heals · a surge stops it'],
    hex: ['Hex', 'moon', false, 'Curses your next question · a won bet breaks it'],
    // signatures, one per species (FOES order: linux, nvim, tmux, net, git, c)
    pipe: ['Pipe sting', 'drop', true, 'Stings twice · a clean answer blocks one, a surge both'],
    lock: ['Insert lock', 'x', false, 'Seals lantern and bet next question · a surge escapes it'],
    split: ['Split pane', 'shield', false, 'Grows a shield pane · a won bet shatters it'],
    timeout: ['Timeout', 'clock', true, 'Bites unless you answer in time'],
    revert: ['Revert', 'reset', false, 'Undoes your strike · a won bet commits it'],
    leech: ['Pointer drain', 'fang', true, 'Drains light into itself · a surge nulls it'],
  };
  const SIG = ['pipe', 'lock', 'split', 'timeout', 'revert', 'leech'];
  const HEX = { seal: 'Lantern sealed', nobet: 'No bet', lock: 'Lantern sealed · no bet' };
  const GOOD = new Set(['dodged', 'broken', 'countered', 'blocked', 'dazzled']);
  const STAMP = { dodged: 'Dodged', broken: 'Broken!', countered: 'Countered', blocked: 'Blocked one', dazzled: 'Dazzled', guarded: 'Guarded' };

  const timeoutMs = len => 3000 + 400 * Math.max(1, len || 8);
  const base = foe => (foe.dmg || 1) + (foe.traits?.includes('venom') ? 1 : 0);
  function weighted(opts) {
    const total = opts.reduce((s, o) => s + o[1], 0);
    let r = Math.random() * total;
    for (const o of opts) if ((r -= o[1]) < 0) return o[0];
    return opts[opts.length - 1][0];
  }
  function make(k, foe, f) {
    const n0 = base(foe), it = { k };
    if (k === 'bite') it.n = n0 + (f >= 3 && Math.random() < Math.min(0.5, 0.15 * (f - 2)) ? 1 : 0);
    else if (k === 'pipe' || k === 'leech') it.n = n0;
    else if (k === 'timeout') it.n = n0 + 1;
    else if (k === 'mend' || k === 'split') it.n = 2 + Math.floor(f / 3);
    else if (k === 'hex') it.hex = Math.random() < 0.5 ? 'seal' : 'nobet';
    else if (k === 'lock') it.hex = 'lock';
    return it;
  }
  // the next move: a steady rhythm of quiet turns and attacks, deeper floors attack more often
  function choose(foe, f, prev) {
    const I = foe.ix, sig = I.sig;
    I.cd = Math.max(0, (I.cd || 0) - 1);
    if (prev?.k === 'windup') {
      if (prev.st === 'broken' || prev.st === 'dazzled') {
        I.since = I.gap;
        return { k: 'lurk', reel: true };
      }
      I.since = 0;
      const it = make('bite', foe, f);
      it.n *= 2;
      it.big = true;
      return it;
    }
    const sigFirst = !I.shown ? 100 : I.cd ? 0 : 2;
    let k;
    if (I.since >= I.gap) {
      I.since = 0;
      k = weighted([['bite', 3], [sig, K[sig][2] ? sigFirst : 0]]);
    } else {
      I.since++;
      k = weighted([
        ['lurk', Math.max(0.4, 4 - f * 0.6)],
        ['guard', f >= 2 ? 1.5 : 0.4],
        ['mend', foe.hp < foe.max * 0.85 ? 1.2 : 0],
        ['hex', f >= 3 ? 1.2 : 0],
        ['windup', I.since === I.gap && f >= 2 ? 2 + f * 0.2 : 0],
        [sig, K[sig][2] ? 0 : sigFirst],
      ]);
    }
    if (k === sig) {
      I.shown = true;
      I.cd = 3;
    }
    return make(k, foe, f);
  }
  // a new fight: the rhythm matches the old charge (a bite every 4, 3 or 2 turns)
  function init(foe, ctx) {
    const f = ctx.floor || 1;
    let gap = f <= 3 ? 3 : f <= 9 ? 2 : 1;
    if (foe.traits?.includes('swift')) gap--;
    if (ctx.ink) gap++;
    foe.ix = { gap: Math.max(1, gap), since: 0, cd: 0, sig: SIG[foe.v] || 'pipe', shown: false };
    foe.shield = 0;
    foe.hex = null;
    foe.intent = choose(foe, f, null);
    return foe.intent;
  }
  // your clean or guided strike meets the shown intent: returns the strike's damage and a flash
  function strike(foe, a, dmg) {
    const it = foe.intent;
    if (!it) return { dmg, say: null };
    const clean = !a.helped, surge = clean && !!a.surge, won = clean && !!a.sure;
    let st = null;
    if (clean && a.bloom) st = 'dazzled';
    else if (it.k === 'bite') st = surge && !a.hard ? 'dodged' : null;
    else if (it.k === 'guard') st = surge ? 'broken' : 'guarded';
    else if (it.k === 'windup') st = surge || won ? 'broken' : null;
    else if (it.k === 'mend' || it.k === 'leech') st = surge ? 'countered' : null;
    else if (it.k === 'hex' || it.k === 'revert') st = won ? (it.k === 'hex' ? 'broken' : 'countered') : null;
    else if (it.k === 'lock') st = surge ? 'broken' : null;
    else if (it.k === 'pipe') st = surge ? 'countered' : clean ? 'blocked' : null;
    else if (it.k === 'timeout') st = clean && a.ms <= timeoutMs(a.len) ? 'countered' : null;
    it.st = st;
    if (st === 'guarded') dmg = Math.max(1, Math.floor(dmg / 2));
    let say = st && STAMP[st] !== 'Guarded' ? STAMP[st] : st === 'guarded' ? 'Guarded  ·  strike halved' : null;
    if (foe.shield > 0) {
      if (won) {
        foe.shield = 0;
        say = 'Pane shattered!';
      } else {
        const soak = Math.min(foe.shield, dmg);
        foe.shield -= soak;
        dmg -= soak;
        if (soak && !say) say = 'Shield pane  ·  −' + soak;
      }
    }
    return { dmg, say };
  }
  // the turn ends: the intent lands (or not), then the creature shows its next one
  function turn(foe, ctx) {
    const it = foe.intent, f = ctx.floor || 1, st = it?.st;
    const out = { bite: 0, heal: 0, say: null, good: false, verb: 'bites' };
    foe.hex = null;
    if (!it) {
      foe.intent = choose(foe, f, null);
      return out;
    }
    const off = st === 'dazzled' || st === 'countered' || st === 'broken';
    const name = K[it.k][0];
    if (it.k === 'bite') {
      out.bite = Math.max(0, it.n - (st === 'dodged' ? 1 : 0));
      if (st === 'dazzled') out.bite = 0;
      if (it.big) out.verb = 'lands its wind-up';
    } else if (it.k === 'pipe') {
      out.bite = st === 'countered' || st === 'dazzled' ? 0 : st === 'blocked' ? it.n : 2 * it.n;
      out.verb = 'stings';
    } else if (it.k === 'timeout') {
      out.bite = off ? 0 : it.n;
      out.verb = 'times you out';
    } else if (it.k === 'leech') {
      out.bite = off ? 0 : it.n;
      out.heal = out.bite;
      out.verb = 'drains';
    } else if (!off && it.k === 'mend') {
      out.heal = it.n;
      out.say = 'Mends  +' + it.n;
    } else if (!off && it.k === 'split') {
      foe.shield = (foe.shield || 0) + it.n;
      out.say = 'Split pane  ·  shield ' + foe.shield;
    } else if (!off && (it.k === 'hex' || it.k === 'lock')) {
      foe.hex = it.hex;
      out.say = name + '  ·  ' + HEX[it.hex];
    } else if (!off && it.k === 'revert') {
      out.heal = it.dealt || 0;
      out.say = 'Reverted  ·  +' + out.heal;
    }
    if (st && GOOD.has(st) && (off || st === 'dodged' || st === 'blocked')) {
      out.good = true;
      out.say = STAMP[st] + '  ·  ' + name + (st === 'dodged' && out.bite ? ' grazes' : '');
    }
    foe.intent = choose(foe, f, it);
    return out;
  }
  const sealed = foe => foe?.hex === 'seal' || foe?.hex === 'lock';
  const noBet = foe => foe?.hex === 'nobet' || foe?.hex === 'lock';
  const attacks = foe => !!foe?.intent && !!K[foe.intent.k]?.[2];
  const warn = foe => attacks(foe) || foe?.intent?.k === 'windup';
  // the scene's tension: 0 when it is about to strike, 1 when calm
  const tension = foe => attacks(foe) ? 0 : foe?.intent?.k === 'windup' ? 0.3 : 1;

  // what the badge shows: [name, icon, number, how to counter, danger]
  function face(foe, h) {
    const it = foe.intent, [name, icon, atk, tell] = K[it.k];
    const cost = n => h.cost ? h.cost(n) : n;
    let num = '', how = tell;
    if (it.k === 'bite') {
      num = String(cost(it.n));
      if (h.hard) how = 'Only Bloom stops it';
      if (it.big) how = 'The wound-up bite · ' + how.toLowerCase();
    } else if (it.k === 'pipe') num = cost(it.n) + '|' + cost(it.n);
    else if (it.k === 'leech') num = String(cost(it.n));
    else if (it.k === 'timeout') {
      num = String(cost(it.n));
      how = 'Answer within ' + Math.round(timeoutMs(h.len) / 1000) + 's or it bites';
    } else if (it.k === 'windup') num = '×2';
    else if (it.k === 'mend' || it.k === 'split') num = '+' + it.n;
    else if (it.k === 'hex' || it.k === 'lock') how = HEX[it.hex] + ' next question · ' + tell.split(' · ')[1];
    return { name: it.reel ? 'Reeling' : name, icon, num, how: it.reel ? 'Broken · it recovers this turn' : how, danger: atk || it.k === 'windup' };
  }
  // guardians: the old countdown and signature move, shown the same way
  function legacy(foe, cost, moves) {
    const turns = foe.charge;
    if (foe.move) return { name: moves[foe.move][0], icon: foe.move === 'crush' ? 'wave' : foe.move === 'veil' ? 'drop' : 'ghost',
      num: cost, how: moves[foe.move][1], danger: true, turns };
    return { name: turns <= 1 ? 'Strike' : 'Charging', icon: turns <= 1 ? 'fang' : 'eye', num: cost, how: turns <= 1 ? 'Strikes after your answer' : 'Strikes in ' + turns + ' turns', danger: turns <= 1, turns };
  }
  // the badge above the creature: icon + number (+ a stamp when your answer countered it)
  function badge(foe, h) {
    const F = foe.intent ? face(foe, h) : h.legacy;
    if (!F) return null;
    const st = foe.intent?.st;
    const b = h.el('div', 'lx-badge' + (F.danger ? ' danger' : '') + (st && GOOD.has(st) ? ' countered' : '') + (foe.intent?.big ? ' big' : ''));
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', 'Next move: ' + F.name + (F.num ? ' ' + F.num : '') + ' · ' + F.how);
    b.title = F.how;
    const top = h.el('div', 'lx-face');
    top.append(h.ico(F.icon));
    if (F.num) top.append(h.el('b', '', F.num));
    if (F.turns > 1) top.append(h.el('small', 'lx-turns', 'in ' + F.turns));
    b.append(top, h.el('span', 'lx-name', F.name));
    if (foe.intent?.k === 'timeout' && !st) {
      const fuse = h.el('i', 'lx-fuse');
      fuse.style.setProperty('--lx-t', timeoutMs(h.len) + 'ms');
      fuse.style.setProperty('--lx-d', -Math.max(0, h.elapsed || 0) + 'ms');
      b.append(fuse);
    }
    if (st && STAMP[st]) b.append(h.el('em', 'lx-stamp' + (GOOD.has(st) ? '' : ' meh'), STAMP[st]));
    return b;
  }
  // the plate row: what it will do and how to answer it, plus a standing shield or hex
  function plate(foe, h) {
    const row = h.el('div', 'lx-row');
    const F = face(foe, h);
    const head = h.el('b', '', F.name + (F.num ? ' ' + F.num : ''));
    head.prepend(h.ico(F.icon));
    row.append(head, h.el('small', '', F.how));
    if (foe.shield > 0 || foe.hex) {
      const chips = h.el('div', 'lx-chips');
      if (foe.shield > 0) chips.append(h.el('span', 'lx-chip shield', 'Shield ' + foe.shield));
      if (foe.hex) chips.append(h.el('span', 'lx-chip hex', HEX[foe.hex]));
      row.append(chips);
    }
    return row;
  }
  // keep the badge over the swimming creature; it stays in the plate when there is no stage
  function follow(node, stage) {
    if (!stage?.target || typeof requestAnimationFrame !== 'function') return;
    const place = () => {
      if (!node.isConnected) return;
      const t = stage.target();
      if (t) {
        node.classList.add('float');
        node.style.left = t.x + '%';
        node.style.top = t.y + '%';
      } else node.classList.remove('float');
      requestAnimationFrame(place);
    };
    requestAnimationFrame(place);
  }
  return { K, SIG, init, choose, strike, turn, sealed, noBet, warn, tension, timeoutMs, badge, plate, legacy, follow };
})();
