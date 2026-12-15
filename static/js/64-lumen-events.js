// Lumen events: rooms on the floor map that are decisions, not fights.
//   trial    a timed gauntlet of typed recalls (graded like a fight). most in time: a relic. else: light.
//   altar    accept a curse (this floor and the next, or the whole dive) for an epic relic or pearls.
//   vault    a locked chest; elites, shoals and the last creature of a floor drop its key.
//   rapids   a one-way current to the next floor. costs light, skips the guardian and its rewards.
//   castaway    a stranded diver: pick which of three of your commands fixes their problem.
// The main game mounts it with a host of its own helpers; every state change lives on the map room
// (r.trial, r.deal, r.vault, r.castaway) or the run (R.keys, R.curses), so a reload resumes where it was.
'use strict';
const LumenEvents = (() => {
  // name, icon, what it is (the map's room info)
  const ROOMS = {
    trial: ['Trial', 'hourglass', 'A timed gauntlet: recall five commands before the sand runs out. Win a relic, fail and lose light'],
    altar: ['Altar', 'altar', 'Accept a curse for an epic relic or a pile of pearls, or walk away'],
    vault: ['Vault', 'lock', 'A locked chest of relics. Elites, shoals and the last creature of a floor drop keys'],
    rapids: ['Rapids', 'rapids', 'A one-way current to the next floor. Costs light, skips the guardian and its rewards'],
    castaway: ['Castaway', 'scroll', 'A stranded diver needs the right command. Help them for pearls and light'],
  };
  const ICONS = {
    hourglass: 'M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9',
    altar: 'M4 20h16M6 20v-7h12v7M3 13h18M12 3c-2 2.5-2 4.5 0 6 2-1.5 2-3.5 0-6Z',
    lock: 'M6 11h12v10H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
    key: 'M3 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11 12h10M18 12v3M21 12v2',
    rapids: 'M3 6q3-3 6 0t6 0 6 0M3 11q3-3 6 0t6 0 6 0M12 14v8M8.5 18.5 12 22l3.5-3.5',
    scroll: 'M7 4h11a2 2 0 0 1 0 4H7ZM7 4a2 2 0 0 0 0 4v10a2 2 0 0 0 2 2h10V8M10 12h6M10 16h4',
    curse: 'M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14ZM9 11h.2M15 11h.2M10 20v-2M14 20v-2',
  };
  // the first floor a room can appear on, and its chance per floor
  const DEPTH = { castaway: [1, 0.6], trial: [2, 0.55], vault: [3, 0.5], altar: [3, 0.45], rapids: [4, 0.35] };
  const MAX_PER_FLOOR = 3;
  const CURSES = {
    gloom: ['Gloom', 'The lantern costs 1 more pearl', 'floor'],
    teeth: ['Sharp teeth', 'A wrong answer also costs 3 pearls', 'floor'],
    frail: ['Frail lamp', 'One heart less for the rest of the dive', 'dive'],
  };
  const TRIAL_N = 5;
  const types = () => Object.keys(ROOMS);
  const owns = (t) => !!ROOMS[t];
  // which event rooms a new floor gets (the map places them in dead ends, after the classic rooms)
  function place(floor, rnd = Math.random) {
    const out = [];
    for (const [t, [min, p]] of Object.entries(DEPTH)) if (floor >= min && rnd() < p) out.push(t);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out.slice(0, MAX_PER_FLOOR);
  }
  const trialLimit = (text, floor) => Math.round((9000 + 320 * text.length) * Math.max(0.7, 1 - 0.02 * (floor - 1)));
  const curseOn = (R, k) => (R?.curses || []).some((c) => c.k === k && (c.to == null || c.to >= R.floor));

  function mount(h) {
    Object.assign(h.ROOM, ROOMS);
    Object.assign(h.P, ICONS);
    // a familiar card (shown and typed once already), weighted like the side rooms pick them
    function familiar(n, filter = () => true) {
      const all = h.pool().filter((c) => !h.needsTeach(c) && filter(c));
      const out = [];
      while (out.length < n && all.length) {
        const i = gmPickW(all, gmCardWeight);
        out.push(all.splice(i, 1)[0]);
      }
      return out;
    }
    const cardOf = (id) => {
      const c = h.pool().find((x) => x.id === id);
      return c ? h.dive(c) : null;
    };

    /* ------------------------------------------------------------ logic (no DOM) */
    function trialStart(r) {
      if (r.trial) {
        // drop cards that were paused since the save
        r.trial.ids = r.trial.ids.filter((id, i) => i < r.trial.i || cardOf(id));
        return r.trial;
      }
      const ids = familiar(TRIAL_N).map((c) => c.id);
      r.trial = { ids, i: 0, ok: 0, late: 0, miss: 0, t0: 0, need: Math.max(1, ids.length - 1) };
      h.save();
      return r.trial;
    }
    function trialCard(r) {
      const T = r.trial;
      if (!T || T.i >= T.ids.length) return null;
      const c = cardOf(T.ids[T.i]);
      if (!c) {
        T.ids.splice(T.i, 1);
        T.need = Math.max(1, Math.min(T.need, T.ids.length - 1));
        return trialCard(r);
      }
      if (!T.t0) {
        T.t0 = Date.now();
        h.remember(c);
        h.save();
      }
      return c;
    }
    // a typed answer: graded like a fight. Time only decides the trial, never the grade
    function trialAnswer(r, typed) {
      const T = r.trial, R = h.run(), c = trialCard(r);
      if (!c || T.shown) return null;
      const want = h.txt(c);
      const ok = !!typed.trim() && h.correct(c, typed);
      const inTime = Date.now() - T.t0 <= trialLimit(want, R.floor);
      R.stats.cards++;
      h.met?.(c, ok);
      h.grade(c, ok, false, false);
      if (ok) {
        R.stats.clean++;
        if (inTime) T.ok++;
        else T.late++;
      } else {
        R.stats.missed++;
        T.miss++;
        h.noteMiss(c);
      }
      T.shown = { ok, inTime, want, typed };
      h.save();
      return T.shown;
    }
    function trialNext(r) {
      const T = r.trial;
      if (!T?.shown) return;
      T.shown = null;
      T.i++;
      T.t0 = 0;
      h.save();
    }
    // the end of the sand: returns { won, relic, lost, dead }
    function trialFinish(r) {
      const T = r.trial, R = h.run();
      r.d = true;
      h.quest('room', 1);
      if (T.ids.length && T.ok >= T.need) {
        const relic = h.rollRelic(Math.random() < 0.25 ? 'epic' : 'rare');
        h.getRelic(relic, 'Trial');
        const key = giveKey(R, true);
        h.save();
        return { won: true, relic, key };
      }
      const lost = R.hearts ? 1 : (2 + Math.floor(R.floor / 5)) * (R.hard ? 2 : 1);
      const dead = T.ids.length ? h.hurt(lost) : false;
      h.save();
      return { won: false, lost: T.ids.length ? lost : 0, dead };
    }

    function altarDeal(r) {
      if (r.deal) return r.deal;
      const R = h.run();
      const pairs = [];
      const floorCurse = Math.random() < 0.5 ? 'gloom' : 'teeth';
      pairs.push({ curse: floorCurse, relic: h.rollRelic('epic') });
      pairs.push({ curse: R.max > (R.hearts ? 3 : 8) ? 'frail' : floorCurse === 'gloom' ? 'teeth' : 'gloom', pearls: 12 + 2 * R.floor });
      r.deal = pairs;
      h.save();
      return pairs;
    }
    function altarAccept(r, i) {
      const R = h.run(), d = altarDeal(r)[i];
      if (!d || r.d) return null;
      r.d = true;
      const [, , span] = CURSES[d.curse];
      if (d.curse === 'frail') {
        R.max = R.hearts ? R.max - 1 : Math.max(4, R.max - 3);
        R.light = Math.min(R.light, R.max);
      }
      R.curses = (R.curses || []).concat({ k: d.curse, to: span === 'dive' ? null : R.floor + 1 });
      let got = 0;
      if (d.relic) h.getRelic(d.relic, 'Altar');
      else got = h.pearls(d.pearls);
      h.quest('room', 1);
      h.save();
      return { curse: d.curse, relic: d.relic || null, pearls: got };
    }

    // keys: from elites, shoals, a won trial and the last creature of a floor, while a vault waits
    function closedVaults(R) {
      return Object.values(R.map?.rooms || {}).filter((x) => x.t === 'vault' && !x.d).length;
    }
    function giveKey(R, sure) {
      if ((R.keys || 0) >= closedVaults(R)) return false;
      if (!sure) return false;
      R.keys = (R.keys || 0) + 1;
      return true;
    }
    function onWin(foe) {
      const R = h.run();
      if (!R || foe.boss || !closedVaults(R)) return false;
      const last = !Object.values(R.map.rooms).some((x) => (x.t === 'fight' || x.t === 'shoal') && !x.d);
      const p = foe.pack ? 1 : foe.traits?.length ? 0.6 : 0.25;
      const got = giveKey(R, last || Math.random() < p);
      if (got) h.later(() => h.flashText('A key  ·  a vault on this floor can open', 'gold'), 1100);
      return got;
    }
    function vaultOpen(r) {
      const R = h.run();
      if (r.d) return false;
      if (!r.vault) {
        if (!(R.keys > 0)) return false;
        R.keys--;
        const o = [h.rollRelic('epic')];
        for (let i = 0; i < 12 && o.length < 3; i++) {
          const k = h.rollRelic(o.length === 1 ? 'rare' : null);
          if (!o.includes(k)) o.push(k);
        }
        r.vault = { opts: o, pearls: h.pearls(4 + R.floor) };
        h.save();
      }
      return r.vault;
    }
    function vaultTake(r, k) {
      if (!r.vault || r.d || !r.vault.opts.includes(k)) return false;
      r.d = true;
      h.getRelic(k, 'Vault');
      h.quest('room', 1);
      h.save();
      return true;
    }

    const rapidsCost = (R) => R.hearts ? 1 : (3 + Math.floor(R.floor / 4)) * (R.hard ? 2 : 1);
    function rapidsRide(r) {
      const R = h.run(), cost = rapidsCost(R);
      if (r.d || R.light <= cost) return false;
      r.d = true;
      R.light -= cost;
      R.stats.rapids = (R.stats.rapids || 0) + 1;
      h.save();
      h.downstream();
      return true;
    }

    // a stranded diver: a situation from your own cards, three of your commands to pick from
    function castawayStart(r) {
      // the options keep their text, so a card paused since the save still reads the same
      if (r.castaway) return r.castaway;
      const all = h.pool();
      const [c] = familiar(1);
      if (!c) return (r.castaway = null);
      const dc = h.dive(c), want = h.txt(dc);
      const scene = h.asksOf(dc).filter((a) => a.k === 'p' && !a.a && !a.code);
      const ask = scene.length ? scene[Math.floor(Math.random() * scene.length)] : null;
      const seenText = new Set([want]);
      const others = all.filter((x) => {
        if (x.id === c.id) return false;
        const t = h.txt(h.dive(x));
        if (seenText.has(t) || h.correct(dc, t) || h.correct(h.dive(x), want)) return false;
        seenText.add(t);
        return true;
      });
      others.sort((a, b) => Number(b.deck === c.deck) - Number(a.deck === c.deck) || Math.random() - 0.5);
      if (others.length < 2) return (r.castaway = null);
      const opts = [{ id: c.id, t: want, right: true }, ...others.slice(0, 2).map((x) => ({ id: x.id, t: h.txt(h.dive(x)) }))];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
      }
      r.castaway = { id: c.id, deck: c.deck, s: ask?.s || null, q: ask ? ask.q : h.sent(dc.desc), opts };
      h.save();
      return r.castaway;
    }
    // recognition, like the air pocket: it never touches the card's grade. A wrong pick sends the
    // command back into the next fight so you recall it for real
    function castawayChoose(r, i) {
      const R = h.run(), D = r.castaway, o = D?.opts[i];
      if (!o || r.d) return null;
      r.d = true;
      D.done = { i, right: !!o.right };
      h.quest('room', 1);
      let res;
      if (o.right) {
        const p = h.pearls(3 + Math.floor(R.floor / 2));
        const l = h.heal(2, 0.15);
        res = { right: true, pearls: p, light: l };
      } else {
        const lost = Math.min(Math.max(0, R.light - 1), R.hearts ? 1 : R.hard ? 3 : 2);
        R.light -= lost;
        R.revenge = (R.revenge || []).filter((x) => x.id !== D.id).concat({ id: D.id, at: (R.picks || 0) + 2 });
        res = { right: false, lost, want: D.opts.find((x) => x.right)?.t };
      }
      h.save();
      return res;
    }

    // hooks for the rules
    const lanternExtra = (R) => (curseOn(R, 'gloom') ? 1 : 0);
    const biteExtra = (R) => (curseOn(R, 'teeth') ? 1 : 0);
    const cls = (r, R) => (r.t === 'vault' && !r.d && (R.keys || 0) > 0 ? ' keyed' : '') + (owns(r.t) && !r.d ? ' ev-open' : '');
    const legend = (M) => types().filter((t) => Object.values(M.rooms).some((r) => r.t === t && !r.hidden));

    /* ------------------------------------------------------------ the sheets */
    const { el, ico, btn, micro } = h;
    function hud(R) {
      const out = [];
      if (R.keys > 0) {
        const s = el('span', 'lm-stat lm-ev-keys');
        s.append(ico('key'), el('b', '', String(R.keys)), el('small', '', R.keys === 1 ? 'key' : 'keys'));
        s.title = 'Vault keys: open a vault on the map';
        out.push(s);
      }
      for (const c of R.curses || []) {
        if (c.to != null && c.to < R.floor) continue;
        const [name, what] = CURSES[c.k] || [];
        if (!name) continue;
        const s = el('span', 'lm-stat lm-ev-curse');
        s.append(ico('curse'), el('small', '', name));
        s.title = name + ': ' + what + (c.to != null ? ' (until floor ' + c.to + ' ends)' : '');
        s.setAttribute('aria-label', s.title);
        out.push(s);
      }
      return out;
    }
    function open(r, key) {
      ({ trial: openTrial, altar: openAltar, vault: openVault, rapids: openRapids, castaway: openCastaway })[r.t]?.(r, key);
    }
    function head(t, extra) {
      const m = micro(ROOMS[t][0] + '  ·  floor ' + h.run().floor + (extra ? '  ·  ' + extra : ''));
      m.prepend(ico(ROOMS[t][1]));
      return m;
    }

    function openTrial(r) {
      const R = h.run();
      const T = trialStart(r);
      if (T.ids.length < 3 && !T.i) {
        r.trial = null;
        h.sheet('ev ev-trial', (card, close) => {
          card.append(head('trial'), el('h2', '', 'The sand is still'), el('p', '', 'The trial needs three commands you have met before. Come back after a few fights.'), btn('Leave', close, 'lm-ghost', null, 'Esc'));
        });
        return;
      }
      if (!T.started) {
        h.sheet('ev ev-trial', (card, close) => {
          const lost = R.hearts ? 1 : (2 + Math.floor(R.floor / 5)) * (R.hard ? 2 : 1);
          card.append(head('trial'), el('h2', '', 'The trial of sand'),
            el('p', '', T.ids.length + ' recalls, typed from memory, each before its sand runs out. ' + T.need + ' in time wins a relic. Fewer costs ' + lost + (R.hearts ? ' heart' : ' light') + '. Every answer is graded like a fight.'));
          const list = el('div', 'lm-choices');
          list.append(btn('Turn the hourglass', () => { T.started = true; h.save(); showTrial(r); }, 'lm-choice', 'hourglass', '1'),
            btn('Not now', close, 'lm-choice', 'back', '2'));
          card.append(list);
        });
        return;
      }
      showTrial(r);
    }
    function showTrial(r) {
      const R = h.run(), T = r.trial;
      if (T.i >= T.ids.length || !trialCard(r)) return endTrial(r);
      const c = trialCard(r), want = h.txt(c), limit = trialLimit(want, R.floor);
      let typed = '';
      const build = (card) => {
        card.append(head('trial', (T.i + 1) + ' of ' + T.ids.length + '  ·  ' + h.topicOf(c)));
        const pips = el('div', 'lm-ev-pips');
        T.ids.forEach((_, i) => pips.append(el('i', i < T.i ? 'done' : i === T.i ? 'now' : '')));
        pips.append(el('b', '', T.ok + ' in time  ·  need ' + T.need));
        card.append(pips);
        const box = el('div', 'lm-ev-q');
        box.append(h.signEl(c));
        h.questionEl(box, c);
        card.append(box);
        const bar = el('div', 'lm-ev-bar');
        const sand = el('i');
        const left = Math.max(0, limit - (Date.now() - T.t0));
        sand.style.animationDuration = limit + 'ms';
        sand.style.animationDelay = -(limit - left) + 'ms';
        bar.append(sand);
        if (!left) bar.classList.add('late');
        bar.setAttribute('role', 'timer');
        bar.setAttribute('aria-label', Math.ceil(left / 1000) + ' seconds of sand');
        card.append(bar);
        const line = el('div', 'lm-ev-typed');
        line.append(el('span', 'tx', typed), el('i', 'caret'));
        card.append(line);
        if (T.shown) {
          const s = T.shown;
          line.classList.add(s.ok ? 'ok' : 'bad');
          const res = el('p', 'lm-ev-result ' + (s.ok ? 'ok' : 'bad'));
          if (s.ok) res.append(s.inTime ? 'In time' : 'Right, but the sand ran out');
          else {
            res.append(s.typed.trim() ? 'Not quite. It was ' : 'It was ');
            res.append(el('code', '', s.want));
          }
          card.append(res, el('p', 'lm-quiz-info', 'Enter for the next one'));
        } else card.append(el('p', 'lm-quiz-info', 'Type from memory  ·  Enter answers (an empty line reveals it, a miss)  ·  Shift+Esc leaves, the sand keeps running'));
        if (!left || T.shown) return;
        h.later(() => {
          if (h.overlay()?.ov.contains(bar)) {
            bar.classList.add('late');
            h.sfx('miss');
          }
        }, left);
      };
      const refresh = () => {
        const tx = h.overlay()?.ov.querySelector('.lm-ev-typed .tx');
        if (tx) tx.textContent = typed;
      };
      const repaint = () => {
        h.sheet('ev ev-trial', build);
        const o = h.overlay();
        o.key = handler;
        o.typing = true;
        o.locked = true;
      };
      function handler(e, chord) {
        const k = e.key;
        if (k === 'Escape' && (e.shiftKey || (!T.shown && !typed && !want.startsWith('Esc')) || T.shown)) {
          e.preventDefault();
          h.closeSheet();
          return true;
        }
        if (T.shown) {
          if (k === 'Enter' || k === ' ') {
            e.preventDefault();
            trialNext(r);
            if (T.i >= T.ids.length) endTrial(r);
            else showTrial(r);
          }
          return true;
        }
        if (k === 'Enter') {
          e.preventDefault();
          const s = trialAnswer(r, typed);
          if (s) h.sfx(s.ok ? (s.inTime ? 'coin' : 'pop') : 'miss');
          repaint();
          return true;
        }
        const add = (s) => {
          if (typed.length + s.length > 90) return;
          typed += s;
          refresh();
        };
        if (k === 'Backspace') {
          e.preventDefault();
          typed = e.ctrlKey || e.altKey ? typed.replace(/\S+\s*$|\s+$/, '') : typed.slice(0, -1);
          refresh();
          return true;
        }
        if (k === 'Escape') {
          e.preventDefault();
          add('Esc');
          return true;
        }
        if (chord) {
          e.preventDefault();
          add('C-' + k.toLowerCase() + ' ');
          return true;
        }
        if (k === ' ' && /C-[a-z] $/.test(typed)) {
          e.preventDefault();
          add('Space');
          return true;
        }
        if (k.length === 1) {
          e.preventDefault();
          add(k);
          return true;
        }
        return k !== 'Tab';
      }
      repaint();
    }
    function endTrial(r) {
      const res = trialFinish(r), T = r.trial;
      if (res.dead) {
        h.closeSheet(() => {});
        h.flashText('The hourglass drinks the last of your light', 'bad');
        h.later(h.die, 1400);
        return;
      }
      h.sheet('ev ev-trial ' + (res.won ? 'won' : 'lost'), (card, close) => {
        card.append(head('trial', T.ok + ' of ' + T.ids.length + ' in time'));
        if (res.won) {
          card.append(el('h2', '', 'The sand bows to you'), el('p', '', 'A relic rises from the hourglass.' + (res.key ? ' And a key: a vault on this floor can open.' : '')));
          card.append(h.relicEl(res.relic));
        } else card.append(el('h2', '', 'The sand ran out'), el('p', '', res.lost ? 'The hourglass drinks ' + res.lost + (h.run()?.hearts ? ' heart' : ' light') + '. Your misses come back as echoes.' : 'Nothing was left to ask.'));
        card.append(btn('Back to the map', close, 'lm-ghost', null, 'Esc'));
        if (h.overlay()) h.overlay().enter = close;
      });
      if (res.won) h.ring('#ffe39a');
      else if (res.lost) h.flashText('Trial lost  ·  −' + res.lost + (h.run()?.hearts ? ' heart' : ' light'), 'bad');
    }

    function openAltar(r) {
      const R = h.run(), deal = altarDeal(r);
      h.sheet('ev ev-altar', (card, close) => {
        card.append(head('altar'), el('h2', '', 'A cold altar'), el('p', '', 'Something below offers a trade. Curses on a floor last until the next floor ends.'));
        const row = el('div', 'lm-relics lm-ev-deals');
        deal.forEach((d, i) => {
          const [cn, cw, span] = CURSES[d.curse];
          const b = el('button', 'lm-relic lm-ev-deal lm-choice');
          b.type = 'button';
          const curse = el('div', 'lm-ev-cursed');
          curse.append(ico('curse'), el('b', '', cn), el('span', '', cw + (span === 'floor' ? ' (this floor and the next)' : '')));
          const gift = el('div', 'lm-ev-gift');
          if (d.relic) {
            const [name, icon, what] = h.RELICS[d.relic];
            gift.append(ico(icon), el('b', '', name), el('span', '', what), el('small', '', 'epic'));
          } else gift.append(ico('pearl'), el('b', '', '+' + d.pearls * (R.hard ? 2 : 1) + ' pearls'), el('span', '', 'Spend them at the hermit or bank them'));
          b.append(el('kbd', '', String(i + 1)), curse, gift);
          b.onclick = () => {
            const res = altarAccept(r, i);
            if (!res) return;
            h.flashText('Cursed  ·  ' + CURSES[res.curse][0] + (res.pearls ? '  ·  +' + res.pearls + ' pearls' : ''), 'bad');
            h.sfx('lose');
            close();
          };
          row.append(b);
        });
        card.append(row, btn('Walk away', close, 'lm-ghost', null, 'Esc'));
      });
    }

    function openVault(r) {
      const R = h.run();
      if (!r.vault && !(R.keys > 0)) {
        h.sheet('ev ev-vault', (card, close) => {
          card.append(head('vault'), el('h2', '', 'Locked'), el('p', '', 'A chest bound in coral. Break an elite creature or a shoal, or clear the last creature of this floor, to find its key.'), btn('Back', close, 'lm-ghost', null, 'Esc'));
        });
        return;
      }
      const v = vaultOpen(r);
      h.sfx('star');
      h.sheet('ev ev-vault', (card) => {
        card.append(head('vault', '+' + v.pearls + ' pearls inside'), el('h2', '', 'The lock gives'), el('p', '', 'Take one. The vault closes on the others.'));
        const row = el('div', 'lm-relics');
        for (const k of v.opts) row.append(h.relicEl(k, () => { if (vaultTake(r, k)) h.closeSheet(); }));
        card.append(row);
      });
      h.overlay().locked = true;
    }

    function openRapids(r) {
      const R = h.run(), cost = rapidsCost(R), can = R.light > cost;
      h.sheet('ev ev-rapids', (card, close) => {
        card.append(head('rapids'), el('h2', '', 'The current pulls down'),
          el('p', '', 'Ride it straight to floor ' + (R.floor + 1) + '. You skip the guardian, its pearls, the pack and the adaptation, and the rest of this floor. It tears ' + cost + ' light from your lamp.'));
        const list = el('div', 'lm-choices');
        const ride = btn(can ? 'Ride the current  ·  −' + cost + ' light' : 'Too dim to ride (needs more than ' + cost + ' light)', () => {
          if (rapidsRide(r)) h.flashText('Swept down  ·  floor ' + h.run().floor, 'big');
        }, 'lm-choice', 'rapids', '1');
        ride.disabled = !can;
        list.append(ride, btn('Stay on this floor', close, 'lm-choice', 'back', '2'));
        card.append(list);
      });
    }

    function openCastaway(r) {
      const D = castawayStart(r);
      if (!D) {
        r.d = true;
        h.save();
        h.flashText('The castaway has already swum off');
        return;
      }
      h.sheet('ev ev-castaway', (card, close) => {
        card.append(head('castaway', TOPIC_OF(D.deck)), el('h2', '', 'A stranded diver'));
        const log = el('blockquote', 'lm-ev-log');
        if (D.s) log.append(el('p', 'lm-scene', D.s));
        log.append(el('p', '', D.q));
        card.append(log, el('p', '', 'Which of your commands do they need?'));
        const list = el('div', 'lm-choices');
        D.opts.forEach((o, i) => {
          const b = btn(o.t, () => {
            if (list.dataset.done) return;
            list.dataset.done = '1';
            const res = castawayChoose(r, i);
            for (const [n, x] of [...list.children].entries()) x.classList.add(D.opts[n].right ? 'right' : 'dim');
            if (!res) return;
            if (res.right) {
              h.sfx('coin');
              h.flashText('The diver surfaces  ·  +' + res.pearls + ' pearls' + (res.light ? ', +' + res.light + (h.run()?.hearts ? ' heart' : ' light') : ''), 'gold');
            } else {
              b.classList.add('wrong');
              h.sfx('miss');
              h.flashText('Wrong fix  ·  −' + res.lost + (h.run()?.hearts ? ' heart' : ' light') + '  ·  it comes back in a fight', 'bad');
            }
            h.later(() => { if (h.overlay()?.ov.contains(list)) close(); }, res.right ? 900 : 1900);
          }, 'lm-choice lm-ev-cmd', null, String(i + 1));
          list.append(b);
        });
        card.append(list, el('p', 'lm-quiz-info', 'Right: pearls and +2 light  ·  Wrong: −2 light  ·  No grade either way'), btn('Swim past', close, 'lm-ghost small', null, 'Esc'));
      });
    }
    const TOPIC_OF = (d) => h.TOPIC[d] || d;

    return {
      open, owns, place: (R) => place(R.floor), cls, legend, hud, onWin, lanternExtra, biteExtra,
      trialStart, trialCard, trialAnswer, trialNext, trialFinish, altarDeal, altarAccept,
      vaultOpen, vaultTake, rapidsRide, rapidsCost, castawayStart, castawayChoose, trialLimit, want: (c) => h.txt(c),
    };
  }
  return { ROOMS, ICONS, DEPTH, CURSES, place, mount, owns, curseOn, trialLimit };
})();
