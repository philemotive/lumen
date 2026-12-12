// Lumen: the one game. An endless dive through Isaac-style floors of caves, with the Undertone water and
// the Descent sound. Your light is your health, and your knowledge is your light.
//
//   the veil     every command is a current of orbs. how many of them are dark depends on how well you
//                know the card: a card in its first learning step shows the first letter of every word
//                (cued recall), later steps and settled cards are fully dark (free recall), and from the
//                midnight zone on a well known card does not even show its length (pure dark).
//   the strike   type it, then Enter fires the volley. right: every orb flies into the creature. wrong:
//                you see the difference letter by letter, the creature bites, and you type it once with
//                the letters lit (corrective feedback, never a dead end). Enter with nothing typed shows it.
//   flares       Tab lights the next dark orb. it helps, it costs damage, and the card counts as helped.
//   intent       every creature shows when it strikes. clean recall dazzles it and buys a turn.
//   spacing      the cards come from your spaced schedule (due and learning cards first), a miss comes back
//                a few commands later in the same dive, and a new species (a new card) waits in its own
//                room: read it, type it twice, meet it again two rooms later.
//   endless      every floor is deeper and darker. creatures get tougher, strike sooner, gain traits; the
//                zones change their colour and their music every three floors, forever.
'use strict';
const Lumen = (() => {
  const VO = TideLab.voices; // [deck, species, instrument, color]
  const DECK_V = { linux: 0, nvim: 1, tmux: 2, net: 3, git: 4, c: 5 };
  const TOPIC = { linux: 'Linux', nvim: 'Neovim', tmux: 'tmux', net: 'Network', git: 'Git', c: 'C' };
  const FOES = ['Shell jelly', 'Modal ray', 'Pane squid', 'Packet shoal', 'Branch whale', 'Pointer eel'];
  // name, hue for the water, groove style, the guardian and its animal
  const ZONES = [
    ['Sunlit Shallows', 0, 'surf', 'The Tide Warden', 0],
    ['Twilight Reef', 12, 'lofi', 'The Reef Tyrant', 5],
    ['Midnight Zone', 34, 'ambient', 'The Midnight Maw', 2],
    ['Abyssal Plain', 56, 'dark', 'The Abyssal Eye', 0],
    ['Hadal Trench', 80, 'chip', 'The Hadal Leviathan', 4],
    ['Ember Vents', -150, 'funk', 'The Vent Colossus', 5],
    ['Glow Gardens', -30, 'forest', 'The Bloom Queen', 2],
  ];
  const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
  const zoneOf = (f) => {
    const i = Math.floor((Math.max(1, f) - 1) / 3);
    const z = ZONES[i % ZONES.length];
    return { name: z[0] + ROMAN[Math.min(9, Math.floor(i / ZONES.length))], hue: z[1], style: z[2], boss: z[3], bossV: z[4], i, seed: i % 7 };
  };
  const depthOf = (R) => 40 + (R.floor - 1) * 160 + Math.min(150, (R.cleared || 0) * 14);
  const darkOf = (f) => Math.min(0.86, 0.06 + (f - 1) * 0.065);
  // the pieces of the build: [name, icon, what it does, rarity]
  const RELICS = {
    lure: ['Lantern lure', 'lamp', '+3 max light, and fills it', 'common'],
    organ: ['Electric organ', 'bolt', 'Clean strikes deal +1 damage', 'common'],
    bloom: ['Glow bloom', 'leaf', 'Every third clean strike heals 1 light', 'common'],
    echo: ['Echo shell', 'sonar', 'Your first flare in each room costs no damage', 'common'],
    diver: ['Pearl diver', 'pearl', '+1 pearl for every creature you clear', 'common'],
    remora: ['Remora', 'heart', '+1 light after every room you clear', 'common'],
    slack: ['Slack tide', 'clock', 'A surge needs 25% less speed', 'common'],
    scales: ['Mirror scales', 'shield', 'The first wrong answer in each room does not bite', 'rare'],
    ink: ['Ink sac', 'drop', 'Creatures need one more turn before they strike', 'rare'],
    shell: ['Pressure shell', 'shell', 'Bites take 1 less light (never less than 1)', 'rare'],
    rhythm: ['Tidal rhythm', 'wave', 'Your first surge in each room heals 1 light', 'rare'],
    fang: ['Angler fang', 'fang', 'Your combo adds damage every 2 strikes instead of 3 (up to +4)', 'rare'],
    crown: ['Coral crown', 'crown', 'Guardians take 30% more damage', 'rare'],
    eye: ['Deep eye', 'eye', 'Every floor shows its whole map, secret room included', 'rare'],
    heart: ['Abyssal heart', 'heart', '+1 max light every floor you descend', 'epic'],
    siren: ['Siren song', 'wave', 'Creatures have 20% less health', 'epic'],
    moon: ['Moon jelly', 'moon', 'Once: when your light goes out, it comes back at half', 'epic'],
  };
  const STACK = new Set(['lure', 'organ']);
  const RAR_W = { common: 10, rare: 5, epic: 1.6 };
  const RAR_PRICE = { common: 9, rare: 14, epic: 22 };
  // what you keep between dives, bought with banked pearls
  const GEAR = [
    ['suit', 'Reinforced suit', '+3 max light on every dive', 40],
    ['kit', 'Sonar kit', 'Start every dive with 2 sonar pings', 30],
    ['lamp', 'Spare lamp', 'Start every dive with a random adaptation', 60],
    ['chart', 'Chart table', 'See every room of a floor from the start (not the secret)', 50],
    ['moon', 'Moon charm', 'Your first blackout in a dive is survived with half light', 120],
  ];
  const TRAITS = {
    armored: ['Armored', 'shield', 'Every strike deals 1 less'],
    swift: ['Swift', 'bolt', 'Strikes one turn sooner'],
    venom: ['Venomous', 'drop', 'Bites take 1 more light'],
    regen: ['Regrowing', 'leaf', 'Heals 2 after a helped or missed command'],
    abyssal: ['Abyssal', 'eye', 'Its commands are pure dark: no length shown'],
  };
  const ROOM = {
    start: ['start', 'down', 'Where you came down'],
    fight: ['Creature', 'fin', 'A creature of the deep. Clear it for pearls'],
    boss: ['Guardian', 'crown', 'The guardian of this floor. Beat it to dive deeper'],
    wreck: ['Wreck', 'anchor', 'A sunken wreck: take one of two adaptations'],
    shop: ['Hermit', 'shell', 'The hermit crab trades adaptations and light for pearls'],
    pocket: ['Air pocket', 'bubble', 'Breathe: say what three commands do, refill light'],
    discover: ['New species', 'spark', 'A new command to learn. Read it, type it twice'],
    secret: ['Grotto', 'q', 'A hidden grotto'],
    echo: ['Echo', 'ghost', 'A command you missed, back as a ghost. Recall it clean: +2 light'],
  };
  const P = {
    fin: 'M2 12Q7 4 14 8L21 4 19 12 21 20 14 16Q7 20 2 12ZM7.5 11h.2',
    ghost: 'M5 20V10a7 7 0 0 1 14 0v10l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2ZM9.5 10.5h.2M14.5 10.5h.2',
    star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7Z',
    crown: 'M3 18 4.5 7 9 11.5 12 5 15 11.5 19.5 7 21 18Z',
    anchor: 'M12 6v15M8 9h8M5 14a7 7 0 0 0 14 0M12 6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2',
    shell: 'M3 15Q12-1 21 15ZM12 4.5V15M7.5 7.5 9.5 15M16.5 7.5 14.5 15M3 15Q12 21 21 15',
    bubble: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8.5 10q1-3 4-3.2',
    spark: 'M12 2 14 10 22 12 14 14 12 22 10 14 2 12 10 10Z',
    q: 'M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 2.2M12 17.5v.3',
    down: 'M12 4v14M6 12l6 6 6-6',
    lamp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z',
    bolt: 'M13 2 4 14h7l-1 8 9-12h-7Z',
    leaf: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15ZM5 19 13 11',
    sonar: 'M12 12 20 4M19 11a7 7 0 1 1-6-6M22 10a10 10 0 1 1-8-8M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
    pearl: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12Q7 8 11 7',
    heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z',
    clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
    shield: 'M12 3 20 6v6c0 5-4 8-8 9-4-1-8-4-8-9V6Z',
    drop: 'M12 3C8 9 6 12 6 15a6 6 0 0 0 12 0c0-3-2-6-6-12Z',
    wave: 'M2 10q2.5-4 5 0t5 0 5 0 5 0M2 16q2.5-4 5 0t5 0 5 0 5 0',
    fang: 'M4 5h16l-3 6-2-3-3 11-3-11-2 3Z',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    moon: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10Z',
    back: 'M20 12H4M11 5 4 12 11 19',
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4 19 12 7 20Z',
    x: 'M5 5 19 19M19 5 5 19',
    gear: 'M12 2 20 7 12 12 4 7ZM4 12 12 17 20 12M4 17 12 22 20 17',
    book: 'M12 6Q7 3 2 5V18Q7 16 12 19Q17 16 22 18V5Q17 3 12 6V19',
    sound: 'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
    mute: 'M3 9H7L12 4V20L7 15H3ZM16 9 22 15M22 9 16 15',
    check: 'M4 12 10 18 20 6',
    arrow: 'M4 12H20M13 5 20 12 13 19',
  };
  const ico = (k, cls = '') => {
    const svg = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'lm-ico ' + cls });
    svg.append(S('path', { d: P[k] || P.q }));
    return svg;
  };
  function btn(label, fn, cls = '', glyph, keyHint) {
    const b = el('button', 'lm-btn ' + cls);
    b.type = 'button';
    if (glyph) b.append(ico(glyph));
    if (label) b.append(el('span', '', label));
    if (keyHint) b.append(el('kbd', '', keyHint));
    b.onclick = (e) => {
      e.stopPropagation();
      fn();
    };
    return b;
  }
  const micro = (s, cls = '') => el('div', 'lm-micro ' + cls, s);

  /* ------------------------------------------------------------------ state */
  let root, ui, stage, canvas, mode = 'lobby', Q = null, busy = false, overlay = null, learnedNote = null, overAt = 0;
  // one-time tips, in the moment they matter (instead of a manual up front)
  function tip(id, text) {
    const S = L();
    if (S.seen['tip_' + id] || !ui) return;
    S.seen['tip_' + id] = 1;
    save();
    setTimeout(() => {
      if (!ui) return;
      ui.querySelector('.lm-tip')?.remove();
      const t = el('div', 'lm-tip');
      t.append(ico('lamp'), el('span', '', text));
      ui.append(t);
      setTimeout(() => t.classList.add('out'), 5200);
      setTimeout(() => t.remove(), 6000);
    }, 500);
  }
  const L = () => {
    const C = gmState();
    const s = (C.lumen ||= { bank: 0, gear: [], best: 0, bestFloor: 0, runs: 0, log: null, seen: {} });
    s.gear ||= [];
    s.seen ||= {};
    return s;
  };
  const run = () => L().run || null;
  const save = () => gmSave();
  const has = (k) => !!run()?.relics.includes(k);
  const nOf = (k) => (run()?.relics || []).filter((x) => x === k).length;
  const gear = (k) => L().gear.includes(k);

  /* ------------------------------------------------------------------ cards */
  const txt = (c) => relayKeys(c).replace(/<C-(.)>/g, 'C-$1 ').replace(/<Space>/g, 'Space').replace(/<Esc>/g, 'Esc').trim();
  function valid(c) {
    if (!c) return false;
    const t = txt(c);
    return t.length > 0 && t.length <= 46 && !/[\n\t]/.test(t) && !(gmState().noask || {})[c.id] && !GM_NOT_A_QUESTION.has(c.keys);
  }
  const pool = () => gmLevelPool(null).filter(valid);
  const norm = (s) => String(s).trim().replace(/\s+/g, ' ');
  function correct(c, typed) {
    const keys = [c.keys].concat(c.altKeys || []);
    if (keys.some((k) => norm(txt(Object.assign({}, c, { keys: k }))) === norm(typed))) return true;
    if (c.raw) {
      try {
        return gmWrittenOk(c, typed);
      } catch {
        return false;
      }
    }
    return false;
  }
  // a card you have never answered is taught first (shown, typed once), never asked blind
  const unseen = (c) => !gmMem(c.id) && !gmLrnOf(c.id);
  // the mastery of a card, 0..5, for the bestiary and the creature it becomes
  const stars = (c) => (unseen(c) ? 0 : gmLrnOf(c.id) ? 1 : Math.min(5, 1 + gmBox(c)));
  const STAR_NAME = ['New', 'Young', 'Grown', 'Elder', 'Ancient', 'Mythic'];
  // the next card. order: a miss from this dive whose time has come, then everything due or in its
  // learning steps (strictly before anything else), then the rest as practice
  function nextCard(foe) {
    const R = run(),
      all = pool();
    if (!all.length) return null;
    const recent = new Set(R.recent || []);
    const back = (R.revenge || []).find((x) => x.at <= R.picks && all.some((c) => c.id === x.id) && !recent.has(x.id));
    if (back) {
      R.revenge = R.revenge.filter((x) => x !== back);
      const c = gmCard(back.id);
      if (c) R.backId = c.id;
      return c;
    }
    let cand = all.filter((c) => !recent.has(c.id));
    if (cand.length < 2) cand = all;
    const due = cand.filter((c) => gmReady(c) >= 1);
    if (due.length) cand = due;
    const deck = foe?.deck;
    const i = gmPickW(cand, (c) => gmCardWeight(c) * (deck && c.deck === deck ? 2.4 : 1) + 0.0001);
    return cand[i];
  }
  function remember(c) {
    const R = run();
    R.recent = (R.recent || []).concat(c.id).slice(-5);
    R.picks = (R.picks || 0) + 1;
  }
  // a graded answer. "sure" is the wager (Shift+Enter): sure and right is the strongest evidence,
  // sure and wrong is a false memory (hypercorrection: it resets the card and sticks once corrected)
  function grade(c, right, helped, sure) {
    const C = gmState(),
      R = run();
    const before = stars(c);
    if (right && gmReady(c) < 1 && !gmLrnOf(c.id)) {
      // not due yet: practice. it counts for spacing, not for the memory or the daily goal
      C.qn = (C.qn || 0) + 1;
      C.lastQ = C.lastQ || {};
      C.lastQ[c.id] = C.qn;
      save();
      return;
    }
    const box0 = gmBox(c),
      fading = right && gmMem(c.id) && !gmLrnOf(c.id) && gmReady(c) >= 1;
    gmPaceLog(c, {}, right, helped);
    gmGrade(c.id, right, helped, !!sure && !helped, true);
    gmFinishUp(c.id);
    if (right) {
      gmQuest('right', 1);
      if (!helped) gmQuest('written', 1);
      if (gmBox(c) > box0) gmQuest('lvup', 1);
      // a card that was about to fade, recalled in time
      if (fading && !helped) {
        const T = gmDayRec();
        T.saved = (T.saved || 0) + 1;
        gmQuest('saved', 1);
        if (R) R.stats.saved = (R.stats.saved || 0) + 1;
      }
      if (Q && Q.back) gmQuest('fixed', 1);
    }
    // the bestiary: a species that grew this dive
    if (R && stars(c) > before) (R.stats.evolved ||= []).push([c.id, before, stars(c)]);
    save();
  }
  function newSpecies() {
    const C = gmState();
    if (gmDayBlock()) return null;
    const waiting = C.pending.map(gmCard).find((c) => valid(c) && !C.intro.includes(c.id));
    if (waiting) return waiting;
    if (gmNewRoom() <= 0) return null;
    return gmNextNew(4).find(valid) || null;
  }

  /* ------------------------------------------------------------------ sound: the descent's */
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const rootHz = () => {
    const R = run();
    const tr = [0, 3, -2, 5, -5, 2, -3][(R ? zoneOf(R.floor).i : 0) % 7];
    return 330 * Math.pow(2, tr / 12);
  };
  const snd = {
    key(i) {
      try {
        tone(rootHz() * 2 * Math.pow(2, SCALE[i % 8] / 12), 0, 0.05, 'triangle', 0.018);
      } catch {}
    },
    flare() {
      try {
        tone(1800, 2600, 0.18, 'sine', 0.045);
        tone(2600, 1300, 0.25, 'triangle', 0.025, 0.05);
      } catch {}
    },
    ladder(n, combo) {
      try {
        const r = rootHz(),
          k = Math.min(10, n);
        for (let i = 0; i < k; i++) tone(r * Math.pow(2, SCALE[Math.min(SCALE.length - 1, i + Math.min(3, combo))] / 12), 0, 0.09, 'square', 0.03, 0.42 + i * 0.035);
        const end = 0.45 + k * 0.035;
        [0, 4, 7, 12].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.35, 'triangle', 0.05, end + i * 0.04));
        setTimeout(() => noise(0.2, 0.06, 4000), end * 1000);
      } catch {}
    },
    bite() {
      try {
        sfx('hit');
        tone(110, 45, 0.4, 'sawtooth', 0.05);
      } catch {}
    },
    wrong() {
      try {
        tone(220, 110, 0.25, 'square', 0.045);
        tone(160, 80, 0.3, 'sawtooth', 0.03, 0.08);
      } catch {}
    },
    start() {
      try {
        tone(140, 45, 0.35, 'sine', 0.2);
        noise(0.15, 0.08, 1200);
        tone(rootHz() / 2, rootHz(), 0.4, 'sawtooth', 0.035, 0.05);
      } catch {}
    },
    jingle(won) {
      try {
        const r = rootHz(),
          notes = won ? [0, 4, 7, 12, 7, 12, 16] : [7, 4, 0, -5];
        notes.forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, won && i === notes.length - 1 ? 0.6 : 0.16, 'square', 0.05, i * (won ? 0.1 : 0.16)));
      } catch {}
    },
    announce(lv) {
      try {
        const r = rootHz();
        [0, 4, 7, 12, 16, 19].slice(0, 2 + Math.min(4, lv)).forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.16, 'square', 0.04, i * 0.045));
        noise(0.12, 0.05, 7000);
      } catch {}
    },
    relic(rar) {
      try {
        const steps = rar === 'epic' ? [0, 4, 7, 11, 14, 19, 24] : rar === 'rare' ? [0, 4, 7, 12, 16] : [0, 7, 12];
        steps.forEach((s, i) => tone(392 * Math.pow(2, s / 12), 0, 0.2, rar === 'epic' ? 'sawtooth' : 'triangle', 0.045, i * 0.06));
        if (rar === 'epic') noise(0.5, 0.05, 6000);
      } catch {}
    },
    dive() {
      try {
        tone(600, 70, 1.3, 'sine', 0.09);
        noise(0.9, 0.05, 500);
        sfx('wave');
      } catch {}
    },
    move() {
      try {
        tone(660, 0, 0.04, 'triangle', 0.025);
      } catch {}
    },
  };
  const ANNOUNCE = [[2, 'Double'], [3, 'Triple'], [4, 'Quadra'], [5, 'Penta'], [6, 'Rampage'], [8, 'Unstoppable'], [10, 'Dominating'], [12, 'Godlike'], [15, 'Legendary']];
  function music(boss) {
    const R = run();
    if (!R) return;
    const z = zoneOf(R.floor);
    grooveStart(z.style, !!boss, { tr: [0, 3, -2, 5, -5, 2, -3][z.i % 7], bpm: Math.min(18, z.i * 2) });
    grooveSet(mode === 'fight' ? 1 + Math.min(4, R.combo || 0) : 1);
  }

  /* ------------------------------------------------------------------ the run */
  function start() {
    const S = L();
    if (pool().length < 3) {
      // a brand new deck: the first species are waiting in their rooms. a few starters so a dive can begin
      const C = gmState();
      const first = gmNextNew(6).filter(valid).slice(0, Math.max(0, 4 - pool().length));
      if (first.length) gmRunAddCards(null, first);
      if (pool().length < 3) {
        toast('Lumen needs at least 3 commands in your deck. Learn a few in a subject first.');
        return;
      }
    }
    const max = 12 + (gear('suit') ? 3 : 0);
    S.run = { floor: 1, light: max, max, pearls: 0, sonar: gear('kit') ? 2 : 0, relics: [], combo: 0, best: 0, picks: 0, recent: [], revenge: [], cleared: 0, seed: Date.now() % 100000,
      stats: { clean: 0, helped: 0, missed: 0, surge: 0, rooms: 0, kills: 0, learned: [], miss: [], cards: 0 }, charm: gear('moon') };
    if (gear('lamp')) gain(rollRelic(null));
    S.run.echoes = (S.haunt || []).map((id) => ({ id, f: 0 }));
    S.haunt = [];
    S.runs++;
    gmDayRec().runs++;
    newFloor(true);
  }
  function newFloor(first) {
    const R = run();
    R.map = genMap(R);
    R.cleared = 0;
    R.foe = null;
    Q = null;
    if (!first) R.light = Math.min(R.max, R.light + 2);
    mode = 'map';
    save();
    paint();
    music(false);
    const z = zoneOf(R.floor);
    if (first || (R.floor - 1) % 3 === 0) showBanner(z.name, 'Floor ' + R.floor + '  ·  ' + depthOf(R).toLocaleString('en') + ' m');
  }
  function rollRelic(tier) {
    const R = run();
    const keys = Object.keys(RELICS).filter((k) => (STACK.has(k) || !R.relics.includes(k)) && (!tier || RELICS[k][3] === tier));
    if (!keys.length) return 'lure';
    return keys[gmPickW(keys, (k) => RAR_W[RELICS[k][3]] * (tier === 'good' ? 1 : 1))];
  }
  function gain(k) {
    const R = run();
    R.relics.push(k);
    if (k === 'lure') {
      R.max += 3;
      R.light = Math.min(R.max, R.light + 3);
    }
    return k;
  }
  function pearls(n) {
    const R = run();
    n = Math.round(n);
    R.pearls += n;
    return n;
  }
  function heal(n) {
    const R = run();
    const before = R.light;
    R.light = Math.min(R.max, R.light + n);
    return R.light - before;
  }
  // a bite: returns true when the dive is over
  function hurt(n) {
    const R = run();
    if (has('shell')) n = Math.max(1, n - 1);
    R.light -= n;
    stage?.hurt(Math.min(1.4, 0.5 + n * 0.18));
    snd.bite();
    if (R.light > 0) return false;
    if (has('moon')) {
      R.relics.splice(R.relics.indexOf('moon'), 1);
      R.light = Math.ceil(R.max / 2);
      flashText('Moon jelly · light restored');
      sfx('level');
      return false;
    }
    if (R.charm) {
      R.charm = false;
      R.light = Math.ceil(R.max / 2);
      flashText('Moon charm · light restored');
      sfx('level');
      return false;
    }
    R.light = 0;
    return true;
  }

  /* ------------------------------------------------------------------ the map (isaac) */
  const MW = 9,
    MH = 7,
    mk = (x, y) => x + ',' + y,
    DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function genMap(R) {
    const f = R.floor,
      rooms = {},
      sx = 4,
      sy = 3;
    const nb = (x, y) => DIRS.map(([dx, dy]) => rooms[mk(x + dx, y + dy)]).filter(Boolean);
    const free = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && !rooms[mk(x, y)];
    const add = (x, y, t) => (rooms[mk(x, y)] = { x, y, t: t || 'fight', v: false, d: false });
    add(sx, sy, 'start');
    const n = Math.min(11, 4 + Math.floor((f + 1) / 2));
    for (let tries = 0; Object.keys(rooms).length < n && tries < 500; tries++) {
      const r = pick(Object.values(rooms)),
        [dx, dy] = pick(DIRS),
        x = r.x + dx,
        y = r.y + dy;
      if (free(x, y) && nb(x, y).length === 1) add(x, y);
    }
    const dist = { [mk(sx, sy)]: 0 },
      q = [rooms[mk(sx, sy)]];
    while (q.length) {
      const r = q.shift();
      for (const o of nb(r.x, r.y)) {
        const k = mk(o.x, o.y);
        if (dist[k] == null) {
          dist[k] = dist[mk(r.x, r.y)] + 1;
          q.push(o);
        }
      }
    }
    const deadEnd = () => {
      const c = [];
      for (const r of Object.values(rooms)) {
        if (r.t !== 'fight' && r.t !== 'start') continue;
        for (const [dx, dy] of DIRS) {
          const x = r.x + dx,
            y = r.y + dy;
          if (free(x, y) && nb(x, y).length === 1) c.push([x, y]);
        }
      }
      return c.length ? pick(c) : null;
    };
    // the guardian: a dead end behind the farthest room
    const far = Object.values(rooms).filter((r) => r.t === 'fight').sort((a, b) => dist[mk(b.x, b.y)] - dist[mk(a.x, a.y)]);
    let bossAt = null;
    for (const r of far) {
      for (const [dx, dy] of shuffle(DIRS.slice())) {
        const x = r.x + dx,
          y = r.y + dy;
        if (free(x, y) && nb(x, y).length === 1) {
          bossAt = [x, y];
          break;
        }
      }
      if (bossAt) break;
    }
    if (!bossAt) bossAt = deadEnd() || [sx + 1, sy];
    add(bossAt[0], bossAt[1], 'boss');
    const special = ['wreck'];
    // echoes of earlier misses (this dive, or haunting from the last one) return as ghost rooms
    const echoes = (R.echoes || []).filter((x) => x.f < f && gmCard(x.id)).slice(0, 2);
    for (const x of echoes) special.push('echo:' + x.id);
    if (f >= 2 || Math.random() < 0.5) special.push('shop');
    if (Math.random() < 0.55) special.push('pocket');
    const sp = newSpecies();
    if (sp) special.push('discover');
    for (const t0 of special) {
      const d = deadEnd();
      if (!d) continue;
      const [t, id] = t0.split(':');
      const r = add(d[0], d[1], t);
      if (t === 'discover') r.card = sp.id;
      if (t === 'echo') {
        r.card = id;
        R.echoes = R.echoes.filter((x) => x.id !== id);
      }
    }
    // the grotto: an empty spot touching as many rooms as possible
    let best = null,
      bn = 1;
    for (let x = 0; x < MW; x++)
      for (let y = 0; y < MH; y++) {
        if (!free(x, y)) continue;
        const k = nb(x, y).filter((r) => r.t !== 'boss').length;
        if (k > bn || (k === bn && Math.random() < 0.3)) {
          best = [x, y];
          bn = k;
        }
      }
    if (best) add(best[0], best[1], 'secret').hidden = true;
    rooms[mk(sx, sy)].v = rooms[mk(sx, sy)].d = true;
    return { rooms, at: mk(sx, sy), cur: mk(sx, sy), ping: false, pinged: [] };
  }
  const room = (M, k) => M.rooms[k];
  const nbOf = (M, r) => DIRS.map(([dx, dy]) => M.rooms[mk(r.x + dx, r.y + dy)]).filter((o) => o && !o.hidden);
  const reach = (M, r) => !!r && !r.hidden && (r.v || nbOf(M, r).some((o) => o.v));
  const seen = (M, r) => !!r && (!r.hidden || has('eye')) && (r.v || nbOf(M, r).some((o) => o.v) || has('eye') || gear('chart'));
  function goRoom(key) {
    const R = run(),
      M = R.map,
      r = M.rooms[key];
    if (!r || busy) return;
    if (!reach(M, r)) {
      nope();
      return;
    }
    snd.move();
    if (key === M.at && r.t !== 'shop' && (r.d || r.t === 'start')) return;
    if (!r.d && (r.t === 'fight' || r.t === 'boss' || r.t === 'echo')) {
      M.cur = key;
      fight(key, r.t === 'boss', r.t === 'echo' ? r.card : null);
      return;
    }
    M.at = M.cur = key;
    const first = !r.v;
    r.v = true;
    if (r.t === 'wreck' && !r.d) openWreck(r);
    else if (r.t === 'shop') openShop(r);
    else if (r.t === 'pocket' && !r.d) openPocket(r);
    else if (r.t === 'discover' && !r.d) openDiscover(r);
    else if (r.t === 'secret' && !r.d) openSecret(r);
    if (first) save();
    paint();
  }
  function ping(x, y) {
    const R = run(),
      M = R.map;
    if (!(R.sonar > 0)) return;
    const r = M.rooms[mk(x, y)];
    if (r && !r.hidden) return;
    if (!DIRS.some(([dx, dy]) => { const o = M.rooms[mk(x + dx, y + dy)]; return o && o.v && !o.hidden; })) return;
    R.sonar--;
    M.pinged.push(mk(x, y));
    M.ping = false;
    tone(1200, 300, 0.6, 'sine', 0.06);
    tone(1200, 300, 0.6, 'sine', 0.03, 0.35);
    if (r && r.hidden) {
      r.hidden = false;
      flashText('The sonar echoes back: a hidden grotto');
      sfx('star');
      save();
      goRoom(mk(x, y));
      return;
    }
    flashText('Only rock');
    save();
    paint();
  }
  function nope() {
    const b = $('.lm-room.cur', ui);
    if (b) {
      b.classList.remove('nope');
      void b.offsetWidth;
      b.classList.add('nope');
    }
    sfx('miss');
  }
  function step(M, from, d) {
    const f = M.rooms[from];
    if (!f) return null;
    let best = null,
      bs = Infinity;
    for (const [k, r] of Object.entries(M.rooms)) {
      if (k === from || !seen(M, r)) continue;
      const dx = r.x - f.x,
        dy = r.y - f.y,
        ahead = dx * d[0] + dy * d[1],
        side = Math.abs(d[0] ? dy : dx);
      if (ahead <= 0 || side > ahead) continue;
      const sc = ahead * 10 + side * 14;
      if (sc < bs) {
        bs = sc;
        best = k;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------------ fights */
  const isTaught = (c) => !!L().taught?.[c.id];
  const needsTeach = (c) => unseen(c) && !isTaught(c);
  function fight(key, boss, echoId) {
    const R = run(),
      f = R.floor,
      z = zoneOf(f);
    const first = (echoId && gmCard(echoId)) || nextCard(null);
    if (!first) return;
    const echo = !!echoId && !!gmCard(echoId);
    const deck = boss ? null : first.deck;
    const v = boss ? z.bossV : DECK_V[first.deck] ?? 0;
    const late = Math.max(0, f - 10);
    // the creature is the card: a card you know well grows into an elder of its species
    const st = boss ? 0 : stars(first);
    let hp = boss ? 12 + 2.6 * f + late * 1.5 : (5 + f + late * 0.5) * (0.85 + Math.random() * 0.3) * (0.9 + st * 0.05);
    if (echo) hp *= 0.7;
    if (has('siren')) hp *= 0.8;
    hp = Math.max(3, Math.round(hp));
    const roll = Math.random();
    const nT = echo ? 0 : boss ? 1 + (f >= 6 ? 1 : 0) + (f >= 15 ? 1 : 0) : f <= 2 ? 0 : f <= 5 ? (roll < 0.4 ? 1 : 0) : f <= 9 ? (roll < 0.7 ? 1 : 0) : 2;
    const traits = shuffle(Object.keys(TRAITS).slice()).slice(0, nT);
    let charge = boss ? (f >= 10 ? 2 : 3) : f <= 3 ? 4 : f <= 9 ? 3 : 2;
    if (traits.includes('swift')) charge = Math.max(1, charge - 1);
    if (has('ink')) charge++;
    const dmg = 1 + Math.floor((f - 1) / 4) + Math.floor(late / 3) + (boss ? 1 : 0);
    const name = boss ? z.boss : echo ? 'Echo of a ' + FOES[v].toLowerCase() : (traits.length ? TRAITS[traits[0]][0] + ' ' : st >= 3 ? STAR_NAME[st] + ' ' : '') + FOES[v].toLowerCase();
    R.foe = { key, boss, echo: echo ? echoId : null, v, deck, name: sent(name), hp, max: hp, charge, chargeMax: charge, dmg, traits, color: boss ? '#ffd36e' : echo ? '#c9b8ff' : VO[v][3], q: { id: first.id, fresh: true }, scalesUsed: false, cleanN: 0, surged: false, rhythm: false };
    mode = 'fight';
    save();
    snd.start();
    music(boss);
    ask(first, false);
    if (boss) showBanner(R.foe.name, 'Guardian of floor ' + f);
    else if (echo) showBanner('An echo returns', 'You missed this one');
    tip('first', 'Read the task, type the command from memory, Enter strikes. Nothing on screen gives the answer away.');
  }
  // a question. resumed: the same card again after a reload or a pause (no free skips)
  function ask(c, resumed) {
    const R = run(),
      foe = R.foe;
    c = c || (foe.q && gmCard(foe.q.id)) || nextCard(foe);
    if (!c) return;
    const fresh = !resumed || (foe.q && foe.q.fresh);
    const phase = needsTeach(c) ? 'teach' : foe.q && foe.q.id === c.id && foe.q.phase === 'retype' ? 'retype' : 'ask';
    Q = { c, text: txt(c), phase, typed: '', lantern: false, sure: false, tShown: performance.now(), t0: 0, pos: 0, hintAt: null, back: R.backId === c.id, emptyAt: 0 };
    R.backId = null;
    foe.q = { id: c.id, phase };
    if (fresh) remember(c);
    busy = false;
    save();
    paint();
    if (phase === 'teach') tip('teach', 'A command you have not answered yet. Type it once while it is shown; next time it comes from memory.');
    if (foe.charge <= 1) tip('charge', 'The creature strikes after this answer. A clean recall dazzles it and buys a turn.');
  }
  // the difference: an alignment, so one missing letter does not paint the rest red
  function diffOf(typed, text) {
    const a = typed,
      b = text,
      n = a.length,
      m = b.length;
    const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    const out = [];
    let i = n,
      j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
        out.push(a[i - 1] === b[j - 1] ? { ch: b[j - 1], st: 'ok' } : { ch: b[j - 1], st: 'bad' });
        i--;
        j--;
      } else if (j > 0 && D[i][j] === D[i][j - 1] + 1) {
        out.push({ ch: b[j - 1], st: 'want' });
        j--;
      } else i--;
    }
    return out.reverse();
  }
  // the lantern (Tab): what the parts of the command MEAN, never a letter of it. costs 1 light
  function lantern() {
    const R = run();
    if (!Q || Q.phase !== 'ask' || Q.lantern) return;
    Q.lantern = true;
    if (R.light > 1) R.light -= 1;
    snd.flare();
    stage?.sparkAt(0, '#ffd36e');
    save();
    paint();
  }
  function lanternLines(c) {
    const out = [];
    for (const [k, what] of c.parts || []) if (what) out.push(sent(what));
    if (!out.length && c.w) out.push(sent(c.w));
    return out.slice(0, 4);
  }
  function submit(sure) {
    const R = run(),
      foe = R.foe;
    if (!Q || Q.phase !== 'ask' || busy) return;
    const typed = Q.typed;
    const c = Q.c;
    if (!typed.trim()) {
      // a stray Enter does not cost a card: twice to see the answer
      if (performance.now() - Q.emptyAt < 2200) return reveal();
      Q.emptyAt = performance.now();
      flashText('Enter again to see the answer');
      return;
    }
    const ok = correct(c, typed);
    R.stats.cards++;
    Q.sure = !!sure;
    if (sure) R.stats.bets = (R.stats.bets || 0) + 1;
    if (ok) {
      const helped = Q.lantern;
      // a surge: recalled AND typed fast, measured from the moment the task appeared
      const ms = performance.now() - Q.tShown;
      const surge = !helped && ms <= (1200 + 150 * typed.length) * (has('slack') ? 1.25 : 1);
      let dmg = helped ? 2 : 3;
      if (sure && !helped) {
        dmg += 2;
        R.stats.betsWon = (R.stats.betsWon || 0) + 1;
      }
      if (!helped) {
        R.combo++;
        R.best = Math.max(R.best, R.combo);
        dmg += Math.min(4, Math.floor(R.combo / (has('fang') ? 2 : 3))) + nOf('organ');
        if (surge) dmg++;
        R.stats.clean++;
        foe.cleanN++;
        // clean recall dazzles the creature on the first floors; deeper only a surge does
        if (R.floor <= 3 || surge) foe.charge = Math.min(foe.chargeMax + 1, foe.charge + 1);
      } else R.stats.helped++;
      if (foe.traits.includes('armored')) dmg = Math.max(1, dmg - 1);
      if (foe.boss && has('crown')) dmg = Math.round(dmg * 1.3);
      grade(c, true, helped, sure);
      Q.phase = 'done';
      foe.q = null;
      busy = true;
      let healed = 0;
      if (!helped && has('bloom') && foe.cleanN % 3 === 0) healed += heal(1);
      if (surge) {
        R.stats.surge++;
        if (!foe.surged) {
          foe.surged = true;
          pearls(1);
        }
        if (has('rhythm') && !foe.rhythm) {
          foe.rhythm = true;
          healed += heal(1);
        }
      }
      // an echo laid to rest: the missed command, recalled clean
      if (foe.echo === c.id && !helped) {
        healed += heal(2);
        R.echoes = (R.echoes || []).filter((x) => x.id !== c.id);
        setTimeout(() => flashText('Echo laid to rest  ·  +2 light', 'gold'), 300);
      }
      save();
      paint();
      const t = stage ? stage.release(sure ? 1.4 : helped ? 0.8 : 1.15, helped ? '#ffd36e' : foe.color, sure) : 500;
      snd.ladder(typed.length, R.combo);
      if (sure && !helped) setTimeout(() => flashText('Bet won  +2', 'gold'), 250);
      const ann = !helped && [...ANNOUNCE].reverse().find(([n]) => R.combo === n);
      if (ann) {
        setTimeout(() => {
          flashText(ann[1] + '!', 'big');
          snd.announce(Math.min(6, R.combo));
        }, 350);
        gmQuest('combo', R.combo);
      }
      if (surge) setTimeout(() => flashText('Surge'), 120);
      if (healed) setTimeout(() => flashText('+' + healed + ' light'), 600);
      grooveSet(1 + Math.min(4, R.combo));
      setTimeout(() => afterStrike(dmg), t);
    } else {
      R.combo = 0;
      grooveSet(1);
      R.stats.missed++;
      grade(c, false, false, sure);
      noteMiss(c);
      Q.diff = diffOf(typed, Q.text);
      Q.phase = 'wrong';
      foe.q = { id: c.id, phase: 'retype' };
      stage?.shatter();
      snd.wrong();
      let dead = false;
      const bite = (foe.dmg + (foe.traits.includes('venom') ? 1 : 0)) * (sure ? 2 : 1);
      if (!(has('scales') && !foe.scalesUsed)) dead = hurt(bite);
      else {
        foe.scalesUsed = true;
        flashText('Mirror scales · no bite');
      }
      if (sure) setTimeout(() => flashText('Bet lost  ·  double bite. This one will stick now.', 'bad'), 200);
      if (foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
      save();
      paint();
      tip('miss', 'Read it, then press Enter and recall it once more from memory to strike back.');
      if (dead) {
        busy = true;
        setTimeout(() => die(), 1300);
      }
    }
  }
  // Enter twice on an empty line: show it. honest: no bite, but it is a miss, and deeper it costs light
  function reveal() {
    const R = run(),
      foe = R.foe,
      c = Q.c;
    R.combo = 0;
    grooveSet(1);
    R.stats.missed++;
    R.stats.cards++;
    grade(c, false, false, false);
    noteMiss(c);
    if (R.floor >= 3 && R.light > 1) R.light -= 1;
    if (foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
    Q.diff = [...Q.text].map((ch) => ({ ch, st: 'want' }));
    Q.phase = 'wrong';
    Q.revealed = true;
    foe.q = { id: c.id, phase: 'retype' };
    stage?.shatter();
    sfx('pop');
    save();
    paint();
  }
  function noteMiss(c) {
    const R = run();
    R.revenge = (R.revenge || []).filter((x) => x.id !== c.id).concat({ id: c.id, at: (R.picks || 0) + 3 + rand(2) });
    if (!R.stats.miss.includes(c.id)) R.stats.miss.push(c.id);
    // it comes back as an echo on a deeper floor
    R.echoes = (R.echoes || []).filter((x) => x.id !== c.id).concat({ id: c.id, f: R.floor });
  }
  // after a strike: the creature takes the damage, then maybe strikes back
  function afterStrike(dmg, noTurn) {
    const R = run(),
      foe = R.foe;
    if (!foe) return;
    foe.hp = Math.max(0, foe.hp - dmg);
    flashDamage(dmg);
    if (foe.hp <= 0) return win();
    // a guardian at half health: enraged, it strikes sooner
    if (foe.boss && !foe.enraged && foe.hp <= foe.max / 2) {
      foe.enraged = true;
      foe.chargeMax = Math.max(1, foe.chargeMax - 1);
      foe.charge = Math.min(foe.charge, foe.chargeMax);
      setTimeout(() => {
        flashText('Enraged', 'big');
        stage?.hurt(0.4);
        try {
          tone(90, 40, 0.9, 'sawtooth', 0.07);
          noise(0.6, 0.06, 300);
        } catch {}
      }, 150);
    }
    if (Q && Q.lantern && foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
    if (noTurn) {
      save();
      setTimeout(() => ask(), 520);
      return;
    }
    tick();
  }
  // one turn passes: the creature's charge counts down, and at zero it strikes
  function tick() {
    const R = run(),
      foe = R.foe;
    foe.charge--;
    let dead = false;
    if (foe.charge <= 0) {
      foe.charge = foe.chargeMax;
      const n = foe.dmg + (foe.traits.includes('venom') ? 1 : 0);
      dead = hurt(n);
      flashText(foe.name + ' strikes  −' + n + ' light', 'bad');
    }
    save();
    if (dead) {
      setTimeout(die, 900);
      return;
    }
    setTimeout(() => ask(), 560);
  }
  // after a miss: read it (phase wrong), then recall it again from memory (phase retype). letters show
  // only as you type them right; a wrong key shows that one letter. it strikes for 1
  function startRetype() {
    if (!Q || Q.phase !== 'wrong') return;
    Q.phase = 'retype';
    Q.pos = 0;
    Q.hintAt = null;
    paint();
  }
  function retypeKey(ch) {
    const want = Q.text[Q.pos];
    if (ch === want) {
      Q.pos++;
      Q.hintAt = null;
      snd.key(Q.pos);
      stage?.mote('#9ab8c8');
      if (Q.pos >= Q.text.length) return finishCopy(Q.phase === 'teach');
      paint();
    } else {
      sfx('miss');
      Q.hintAt = Q.pos;
      paint();
      const live = $('.lm-line', ui);
      if (live) {
        live.classList.remove('shake');
        void live.offsetWidth;
        live.classList.add('shake');
      }
    }
  }
  // a retype or a first study done: a small strike. a study takes no turn (learning is never punished)
  function finishCopy(study) {
    const R = run(),
      c = Q.c;
    Q.phase = 'done';
    busy = true;
    R.foe.q = null;
    if (study) {
      L().taught = L().taught || {};
      L().taught[c.id] = 1;
      const C = gmState();
      C.lastQ = C.lastQ || {};
      C.lastQ[c.id] = C.qn || 0;
      R.stats.taught = (R.stats.taught || []).concat(c.id);
    }
    save();
    paint();
    const t = stage ? stage.release(0.55, '#9ab8c8') : 400;
    setTimeout(() => afterStrike(1, study), t);
  }
  function win() {
    const R = run(),
      foe = R.foe,
      M = R.map,
      r = M.rooms[foe.key];
    Q = null;
    busy = true;
    if (r) {
      r.d = r.v = true;
      M.at = M.cur = foe.key;
    }
    R.stats.kills++;
    R.stats.rooms++;
    R.cleared++;
    const got = pearls((foe.boss ? 6 + R.floor : 2 + Math.floor(R.floor / 3) + (foe.traits.length ? 1 : 0)) + (has('diver') ? 1 : 0));
    if (has('remora')) heal(1);
    stage?.ring(1.6, foe.color);
    gmXpAdd(foe.boss ? 8 : 2);
    const boss = foe.boss;
    R.foe = null;
    if (boss) R.descend = { got };
    save();
    if (boss) {
      snd.jingle(true);
      sfx('level');
      gmQuest('elite', 1);
      gmQuest('floor', 1);
      setTimeout(() => {
        busy = false;
        if (view === 'lumen' && run()?.descend) openDescend(got);
      }, 900);
    } else {
      sfx('win');
      setTimeout(() => {
        busy = false;
        mode = 'map';
        paint();
        music(false);
        flashText('+' + got + ' pearls');
      }, 800);
    }
  }
  function die() {
    const R = run(),
      S = L();
    busy = false;
    grooveStop();
    snd.jingle(false);
    sfx('lose');
    const depth = depthOf(R);
    const rec = depth > (S.best || 0) && (S.best || 0) > 0;
    // misses that were never laid to rest haunt the next dive
    const open = Object.values(R.map?.rooms || {}).filter((r) => r.t === 'echo' && !r.d).map((r) => r.card);
    S.haunt = [...new Set((R.echoes || []).map((x) => x.id).concat(open))].slice(0, 3);
    S.best = Math.max(S.best || 0, depth);
    S.bestFloor = Math.max(S.bestFloor || 0, R.floor);
    S.bank = (S.bank || 0) + R.pearls;
    gmState().coins += R.pearls * 5;
    gmXpAdd(R.floor * 4);
    S.log = { at: Date.now(), floor: R.floor, depth, zone: zoneOf(R.floor).name, pearls: R.pearls, rec, stats: R.stats, best: R.best, relics: R.relics.slice() };
    S.hist = (S.hist || []).concat({ at: Date.now(), depth, floor: R.floor }).slice(-30);
    S.run = null;
    R.foe = null;
    Q = null;
    mode = 'over';
    overAt = performance.now();
    save();
    paint();
  }
  function learned(c) {
    const R = run();
    if (!c) return;
    if (R) (R.stats.grad ||= []).push(c.id);
    learnedNote = c;
    setTimeout(() => {
      flashText('Learned  ·  ' + txt(c) + '  ·  back tomorrow', 'gold');
      sfx('star');
    }, 700);
  }

  /* ------------------------------------------------------------------ rooms that are not fights */
  function sheet(cls, build, onClose) {
    closeSheet();
    const ov = el('div', 'lm-sheet lm-s-' + cls);
    const card = el('div', 'lm-card');
    ov.append(card);
    overlay = { ov, onClose };
    build(card, () => closeSheet(onClose));
    ui.append(ov);
    requestAnimationFrame(() => ov.classList.add('in'));
    return card;
  }
  function closeSheet(after) {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.ov.remove();
    if (typeof after === 'function') after();
    else paint();
  }
  function relicEl(k, onPick, price) {
    const [name, icon, what, rar] = RELICS[k];
    const b = el(onPick ? 'button' : 'div', 'lm-relic r-' + rar);
    b.append(ico(icon), el('b', '', name), el('span', '', what), el('small', '', price != null ? price + ' pearls' : rar));
    if (onPick) {
      b.type = 'button';
      b.onclick = onPick;
    }
    return b;
  }
  function getRelic(k, from) {
    gain(k);
    snd.relic(RELICS[k][3]);
    stage?.ring(1.2, '#ffe39a', true);
    flashText(from + ' · ' + RELICS[k][0], 'gold');
  }
  function openWreck(r) {
    if (!r.offer) {
      const a0 = rollRelic(null);
      let b0 = rollRelic(null);
      for (let i = 0; i < 12 && b0 === a0; i++) b0 = rollRelic(null);
      r.offer = [a0, b0];
      save();
    }
    const [a, b] = r.offer;
    sheet('wreck', (card, close) => {
      card.append(micro('Wreck  ·  floor ' + run().floor), el('h2', '', 'Take one'), el('p', '', 'The other sinks into the dark.'));
      const row = el('div', 'lm-relics');
      for (const k of a === b ? [a] : [a, b])
        row.append(
          relicEl(k, () => {
            r.d = true;
            getRelic(k, 'Wreck');
            save();
            close();
          })
        );
      card.append(row);
    });
  }
  function openSecret(r) {
    r.d = true;
    const R = run();
    if (Math.random() < 0.6) {
      const k = rollRelic(Math.random() < 0.35 ? 'epic' : 'rare');
      getRelic(k, 'Grotto');
    } else {
      const p = pearls(8 + R.floor);
      heal(3);
      flashText('Grotto · +' + p + ' pearls, +3 light', 'gold');
      sfx('star');
    }
    save();
  }
  function openShop(r) {
    const R = run(),
      M = R.map;
    if (!r.stock) {
      const a = rollRelic(null);
      let b = rollRelic(null);
      for (let i = 0; i < 12 && b === a; i++) b = rollRelic(null);
      r.stock = [{ k: 'relic', id: a }, { k: 'relic', id: b }, { k: 'light', price: 6 }, { k: 'sonar', price: 5 }].map((x) => (x.k === 'relic' ? Object.assign(x, { price: RAR_PRICE[RELICS[x.id][3]] + Math.floor(R.floor / 3) }) : x));
    }
    const build = (card, close) => {
      card.append(micro('Hermit crab  ·  you have ' + R.pearls + ' pearls'), el('h2', '', 'Trade'), el('p', '', pick(['Shiny things for shiny things.', 'No refunds below the thermocline.', 'Found it in a wreck. Works fine. Mostly.', 'Pearls first, then we talk.'])));
      const row = el('div', 'lm-relics');
      r.stock.forEach((it) => {
        const can = !it.sold && R.pearls >= it.price && !(it.k === 'light' && R.light >= R.max);
        let b;
        if (it.k === 'relic') b = relicEl(it.id, () => buy(it), it.sold ? null : it.price);
        else {
          b = el('button', 'lm-relic r-common');
          b.type = 'button';
          b.append(ico(it.k === 'light' ? 'lamp' : 'sonar'), el('b', '', it.k === 'light' ? '+4 light' : 'Sonar ping'), el('span', '', it.k === 'light' ? 'Refill your lamp' : 'Find a hidden grotto: ping a wall next to a room you visited'), el('small', '', it.price + ' pearls'));
          b.onclick = () => buy(it);
        }
        if (it.sold) b.classList.add('sold');
        b.disabled = !can;
        row.append(b);
      });
      card.append(row, btn('Leave', close, 'lm-ghost', null, 'Esc'));
    };
    const buy = (it) => {
      if (it.sold || R.pearls < it.price) return;
      R.pearls -= it.price;
      if (it.k === 'relic') {
        it.sold = true;
        getRelic(it.id, 'Bought');
      } else if (it.k === 'light') {
        heal(4);
        it.price += 4;
        sfx('coin');
      } else {
        R.sonar++;
        sfx('coin');
      }
      save();
      sheet('shop', build);
    };
    sheet('shop', build);
  }
  // the air pocket: the other direction. see the command, say what it does (meaning, not spelling)
  function openPocket(r) {
    const R = run();
    r.d = true;
    save();
    const known = pool().filter((c) => gmMem(c.id));
    const src = shuffle((known.length >= 4 ? known : pool()).slice()).slice(0, 3);
    let i = 0,
      right = 0;
    const build = (card, close) => {
      const c = src[i];
      card.append(micro('Air pocket  ·  ' + (i + 1) + ' of ' + src.length + '  ·  +2 light for each'), el('h2', '', 'What does it do?'));
      card.append(el('code', 'lm-big-code', txt(c)));
      const others = shuffle(pool().filter((x) => x.id !== c.id && x.deck === c.deck && x.desc !== c.desc)).slice(0, 2);
      const opts = shuffle([c].concat(others.length >= 2 ? others : shuffle(pool().filter((x) => x.id !== c.id)).slice(0, 2)));
      const list = el('div', 'lm-choices');
      opts.forEach((o, n) => {
        const b = btn(sent(o.desc), () => choose(o === c, b, list, c), 'lm-choice', null, String(n + 1));
        b.dataset.right = o === c ? '1' : '0';
        list.append(b);
      });
      card.append(list);
    };
    const choose = (ok, b, list, c) => {
      if (list.dataset.done) return;
      list.dataset.done = '1';
      for (const x of list.children) x.classList.add(x.dataset.right === '1' ? 'right' : 'dim');
      if (ok) {
        right++;
        heal(2);
        sfx('coin');
      } else {
        b.classList.add('wrong');
        sfx('miss');
      }
      setTimeout(() => {
        i++;
        if (i >= src.length) {
          r.d = true;
          if (right === src.length) pearls(2);
          gmQuest('room', 1);
          save();
          closeSheet();
          flashText('Breathed in  ·  ' + right + ' of ' + src.length + (right === src.length ? '  ·  +2 pearls' : ''));
          return;
        }
        sheet('pocket', build);
        overlay.locked = true;
      }, ok ? 650 : 1500);
    };
    sheet('pocket', build);
    overlay.locked = true;
  }
  // a new species: read it, type it twice with the letters lit
  function openDiscover(r) {
    const c = gmCard(r.card);
    if (!c || gmState().intro.includes(c.id) || !valid(c)) {
      r.d = true;
      flashText('The species swam away');
      save();
      return;
    }
    const text = txt(c);
    let lap = 0,
      pos = 0;
    const build = (card, close) => {
      const v = DECK_V[c.deck] ?? 0;
      card.style.setProperty('--ink', VO[v][3]);
      const head = micro('New species  ·  ' + TOPIC[c.deck]);
      head.prepend(ico('spark'));
      card.append(head, el('h2', '', sent(c.desc)));
      const code = el('div', 'lm-learn-code');
      [...text].forEach((ch, i) => code.append(el('span', lap > 0 || i < pos ? (i < pos ? 'ok' : '') : i < pos ? 'ok' : '', ch === ' ' ? ' ' : ch)));
      card.append(code);
      if (c.w) card.append(el('p', 'lm-why', sent(c.w)));
      if (c.parts && c.parts.length) {
        const parts = el('div', 'lm-parts');
        for (const [k, what] of c.parts.slice(0, 4)) {
          const row = el('div');
          row.append(el('code', '', k), el('span', '', what));
          parts.append(row);
        }
        card.append(parts);
      }
      card.append(el('div', 'lm-hint', lap === 0 ? 'Type it once to get a feel for it' : 'Once more, a little faster'), el('div', 'lm-laps', (lap + 1) + ' / 2'));
    };
    const refresh = () => {
      const code = $('.lm-learn-code', overlay.ov);
      if (!code) return;
      [...code.children].forEach((s, i) => s.classList.toggle('ok', i < pos));
    };
    function handler(e) {
      if (e.key.length !== 1) return false;
      e.preventDefault();
      if (e.key === text[pos]) {
        pos++;
        snd.key(pos);
        refresh();
        if (pos < text.length) return true;
        lap++;
        pos = 0;
        if (lap >= 2) {
          r.d = true;
          gmRunAddCards(null, [c]);
          L().taught = L().taught || {};
          L().taught[c.id] = 1;
          // back after a few questions: the first recall comes a little later, not right away
          const C = gmState();
          C.lastQ = C.lastQ || {};
          C.lastQ[c.id] = C.qn || 0;
          run().stats.learned.push(c.id);
          gmQuest('room', 1);
          pearls(1);
          save();
          closeSheet();
          snd.relic('rare');
          flashText('New species  ·  ' + text + '  ·  you will meet it again soon', 'gold');
          return true;
        }
        sfx('pop');
        sheet('discover', build);
        overlay.key = handler;
      } else {
        sfx('miss');
        const code = $('.lm-learn-code', overlay.ov);
        code?.classList.remove('shake');
        void code?.offsetWidth;
        code?.classList.add('shake');
      }
      return true;
    }
    sheet('discover', build);
    overlay.key = handler;
  }
  function openDescend(got) {
    const R = run();
    R.descend ||= { got };
    if (!R.descend.opts) {
      const o = [];
      for (let i = 0; i < 12 && o.length < 3; i++) {
        const k = rollRelic(i < 2 && Math.random() < 0.3 ? 'rare' : null);
        if (!o.includes(k)) o.push(k);
      }
      R.descend.opts = o;
      save();
    }
    const opts = R.descend.opts;
    sheet('descend', (card, close) => {
      const nz = zoneOf(R.floor + 1);
      card.append(micro('Guardian down  ·  +' + got + ' pearls'), el('h2', '', 'The current pulls you down'), el('p', '', 'Floor ' + (R.floor + 1) + '  ·  ' + nz.name + '. Choose an adaptation for the deep.'));
      const row = el('div', 'lm-relics');
      for (const k of opts)
        row.append(
          relicEl(k, () => {
            getRelic(k, 'Adapted');
            descend();
          })
        );
      card.append(row);
    });
    overlay.locked = true;
  }
  function descend() {
    const R = run();
    overlay = null;
    $('.lm-sheet', ui)?.remove();
    R.descend = null;
    R.floor++;
    // the guardian's light becomes yours
    R.max += 1;
    R.light += 1;
    if (has('heart')) {
      R.max += nOf('heart');
      R.light += nOf('heart');
    }
    stage?.dive();
    snd.dive();
    newFloor(false);
  }

  /* ------------------------------------------------------------------ painting */
  let flashT = 0;
  function flashText(s, cls = '') {
    const f = el('div', 'lm-flash ' + cls, s);
    (ui || document.body).append(f);
    setTimeout(() => f.remove(), cls === 'big' ? 1300 : 2100);
  }
  function flashDamage(n) {
    const f = el('div', 'lm-dmg', '−' + n);
    ui.append(f);
    setTimeout(() => f.remove(), 1000);
  }
  function showBanner(title, sub) {
    const b = el('div', 'lm-banner');
    b.append(el('small', '', sub), el('b', '', title));
    ui.append(b);
    ui.classList.add('banner-on');
    setTimeout(() => {
      b.classList.add('out');
      ui.classList.remove('banner-on');
    }, 2200);
    setTimeout(() => b.remove(), 3000);
  }
  function lightBar(R) {
    const box = el('div', 'lm-light');
    box.title = R.light + ' of ' + R.max + ' light';
    const bar = el('div', 'lm-light-bar');
    const fill = el('i');
    fill.style.width = Math.max(0, (100 * R.light) / R.max) + '%';
    bar.append(fill);
    box.append(ico('lamp'), bar, el('b', '', R.light + '/' + R.max));
    if (R.light <= Math.max(2, R.max * 0.25)) box.classList.add('low');
    return box;
  }
  function hud() {
    const R = run(),
      z = zoneOf(R.floor);
    const top = el('header', 'lm-hud');
    const left = el('div', 'lm-hud-l');
    left.append(btn('', () => openPause(), 'lm-round', 'pause'));
    const where = el('div', 'lm-where');
    where.append(el('b', '', z.name), el('span', '', 'Floor ' + R.floor + '  ·  ' + depthOf(R).toLocaleString('en') + ' m'));
    left.append(where);
    const mid = el('div', 'lm-hud-m');
    mid.append(lightBar(R));
    const right = el('div', 'lm-hud-r');
    const pe = el('span', 'lm-stat');
    pe.append(ico('pearl'), el('b', '', String(R.pearls)), el('small', '', 'pearls'));
    pe.title = 'pearls: the hermit trades them, the rest goes into your bank when the dive ends';
    const so = el('span', 'lm-stat');
    so.append(ico('sonar'), el('b', '', String(R.sonar || 0)), el('small', '', 'pings'));
    so.title = 'sonar pings: find hidden grottos (P on the map)';
    const band = el('span', 'lm-band');
    band.title = 'the band: every clean strike in a row brings in a player';
    for (let i = 0; i < 5; i++) band.append(el('i', i < 1 + Math.min(4, R.combo) ? 'on' : ''));
    band.append(el('b', '', R.combo ? 'combo ×' + R.combo : ''));
    right.append(band, pe, so);
    const rel = el('div', 'lm-relicbar');
    const counts = {};
    for (const k of R.relics) counts[k] = (counts[k] || 0) + 1;
    for (const [k, n] of Object.entries(counts)) {
      const s = el('span', 'r-' + RELICS[k][3]);
      s.append(ico(RELICS[k][1]));
      if (n > 1) s.append(el('b', '', String(n)));
      s.title = RELICS[k][0] + ': ' + RELICS[k][2];
      rel.append(s);
    }
    top.append(left, mid, right);
    const wrap = el('div', 'lm-hudwrap');
    wrap.append(top, rel);
    return wrap;
  }
  function mapView(main) {
    const R = run(),
      M = R.map;
    const box = el('div', 'lm-mapwrap');
    const head = el('div', 'lm-maphead');
    head.append(micro('Sonar chart'), el('h2', '', zoneOf(R.floor).name));
    box.append(head);
    const grid = el('div', 'lm-map' + (M.ping ? ' pinging' : ''));
    let x0 = MW, x1 = 0, y0 = MH, y1 = 0;
    for (const r of Object.values(M.rooms))
      if (seen(M, r)) {
        x0 = Math.min(x0, r.x);
        x1 = Math.max(x1, r.x);
        y0 = Math.min(y0, r.y);
        y1 = Math.max(y1, r.y);
      }
    if (M.ping) {
      x0 = Math.max(0, x0 - 1);
      y0 = Math.max(0, y0 - 1);
      x1 = Math.min(MW - 1, x1 + 1);
      y1 = Math.min(MH - 1, y1 + 1);
    }
    grid.style.setProperty('--w', x1 - x0 + 1);
    grid.style.setProperty('--h', y1 - y0 + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const key = mk(x, y),
          r = M.rooms[key];
        const near = DIRS.some(([dx, dy]) => { const o = M.rooms[mk(x + dx, y + dy)]; return o && o.v && !o.hidden; });
        if (r && seen(M, r)) {
          const here = M.at === key,
            can = reach(M, r) && !here;
          const known = r.v || r.t !== 'fight' || gear('chart') || has('eye');
          const b = el('button', 'lm-room t-' + r.t + (r.v ? ' v' : '') + (r.d ? ' d' : '') + (here ? ' here' : '') + (can ? ' can' : '') + (key === M.cur ? ' cur' : ''));
          b.type = 'button';
          b.style.gridColumn = x - x0 + 1;
          b.style.gridRow = y - y0 + 1;
          if (here) b.append(el('i', 'lm-me'));
          else if (r.d && r.t === 'fight') b.append(ico('check'));
          else if (known) b.append(ico(ROOM[r.t][1]));
          else b.append(el('span', 'lm-qm', '?'));
          for (const [dx, dy, cls] of [[1, 0, 'e'], [0, 1, 's']]) {
            const o = M.rooms[mk(x + dx, y + dy)];
            if (o && !o.hidden && (r.v || o.v) && seen(M, o)) b.append(el('i', 'door ' + cls));
          }
          M.shown ||= [];
          if (!M.shown.includes(key)) {
            M.shown.push(key);
            if (M.shown.length > 1) b.classList.add('reveal');
          }
          b.title = known ? ROOM[r.t][0] + ': ' + ROOM[r.t][2] : 'Unknown room';
          b.onmouseenter = () => cursor(key);
          b.onclick = () => (M.ping ? null : goRoom(key));
          b.dataset.k = key;
          grid.append(b);
        } else if (M.ping && near && !M.pinged.includes(key)) {
          const w = el('button', 'lm-wall');
          w.type = 'button';
          w.style.gridColumn = x - x0 + 1;
          w.style.gridRow = y - y0 + 1;
          w.title = 'Ping this wall';
          w.onclick = () => ping(x, y);
          grid.append(w);
        }
      }
    box.append(grid);
    const info = el('div', 'lm-mapinfo');
    box.append(info);
    const tools = el('div', 'lm-row');
    const pingB = btn(M.ping ? 'Pick a wall' : 'Sonar ping', () => {
      if (!(R.sonar > 0)) return;
      M.ping = !M.ping;
      paint();
    }, 'lm-ghost' + (M.ping ? ' on' : ''), 'sonar', 'P');
    pingB.disabled = !(R.sonar > 0);
    tools.append(pingB);
    box.append(tools);
    const legend = el('div', 'lm-legend');
    for (const t of ['fight', 'boss', 'echo', 'wreck', 'shop', 'pocket', 'discover']) {
      const s = el('span', 't-' + t);
      s.append(ico(ROOM[t][1]), el('span', '', ROOM[t][0]));
      legend.append(s);
    }
    box.append(legend, el('p', 'lm-keys', M.ping ? 'Click a wall next to a room you visited. Grottos hide where rooms meet.' : 'hjkl / arrows move  ·  Enter goes in  ·  the crown leads down'));
    main.append(box);
    setTimeout(() => cursor(M.cur && M.rooms[M.cur] ? M.cur : M.at, true), 0);
  }
  function cursor(key, quiet) {
    const R = run();
    if (!R || !R.map) return;
    const M = R.map,
      r = M.rooms[key];
    if (!r) return;
    const moved = M.cur !== key;
    M.cur = key;
    ui.querySelectorAll('.lm-room.cur').forEach((b) => b.classList.remove('cur'));
    const b = $('.lm-room[data-k="' + key + '"]', ui);
    b?.classList.add('cur');
    const info = $('.lm-mapinfo', ui);
    if (info) {
      const known = r.v || r.t !== 'fight' || gear('chart') || has('eye'),
        can = reach(M, r),
        here = key === M.at;
      info.replaceChildren();
      const t = el('b', '', here ? 'You are here' : known ? ROOM[r.t][0] : 'Unknown room');
      info.append(t, el('span', '', here ? (r.t === 'shop' ? 'Enter to trade again' : 'Move with hjkl or the arrows') : known ? ROOM[r.t][2] + (r.d && r.t === 'fight' ? ' · cleared' : '') : 'A creature, or something else'));
      info.append(el('kbd', can && !here ? 'go' : '', here ? '·' : can ? 'Enter' : 'out of reach'));
      info.classList.toggle('ok', can && !here);
    }
    if (moved && !quiet) snd.move();
  }
  // the fight: one column. the task on top, the charge orb in the middle (canvas), your answer below.
  // the creature's health and next strike sit right above the creature. nothing shows the answer
  function starsEl(n) {
    const box = el('span', 'lm-stars');
    for (let i = 0; i < 5; i++) box.append(el('i', i < n ? 'on' : ''));
    return box;
  }
  function fightView(main) {
    const R = run(),
      foe = R.foe;
    if (!Q) return;
    const c = Q.c,
      v = DECK_V[c.deck] ?? 0;
    main.classList.add('lm-fightpage');
    const q = el('div', 'lm-q');
    q.style.setProperty('--ink', VO[v][3]);
    const st = stars(c);
    const label = Q.phase === 'teach' ? 'New to you  ·  study it' : Q.phase === 'wrong' || Q.phase === 'retype' ? 'Missed  ·  once more' : st <= 1 ? 'Recall  ·  still learning' : 'Recall  ·  ' + STAR_NAME[st];
    const tag = micro(TOPIC[c.deck] + '   ·   ' + label, 'lm-tag');
    tag.prepend(ico('fin'));
    if (Q.phase !== 'teach') tag.append(starsEl(st));
    if (Q.back) tag.append(el('span', 'lm-new', 'back again'));
    q.append(tag, el('h2', '', sent(c.desc)));
    if (Q.lantern && Q.phase === 'ask') {
      const lan = el('div', 'lm-lantern');
      lan.append(ico('lamp'));
      const ul = el('div');
      for (const l of lanternLines(c)) ul.append(el('span', '', l));
      lan.append(ul);
      q.append(lan);
    }
    main.append(q);
    // the creature's plate
    const fp = el('div', 'lm-plate' + (foe.boss ? ' boss' : '') + (foe.echo ? ' echo' : ''));
    fp.style.setProperty('--ink', foe.color);
    fp.append(el('b', '', foe.name));
    const hp = el('div', 'lm-hp');
    hp.style.setProperty('--ticks', Math.min(40, foe.max));
    const hi = el('i');
    hi.style.width = (100 * foe.hp) / foe.max + '%';
    hp.append(hi);
    const hpRow = el('div', 'lm-hprow');
    hpRow.append(hp, el('small', '', foe.hp + ''));
    fp.append(hpRow);
    const pips = el('div', 'lm-pips' + (foe.charge <= 1 ? ' soon' : ''));
    pips.title = R.floor <= 3 ? 'turns until it strikes. a clean recall delays it' : 'turns until it strikes. down here only a surge (fast and clean) delays it';
    for (let i = 0; i < foe.chargeMax + (foe.charge > foe.chargeMax ? 1 : 0); i++) pips.append(el('i', i < foe.charge ? (foe.charge <= 1 ? 'on last' : 'on') : ''));
    const venom = foe.traits.includes('venom') ? 1 : 0;
    pips.append(el('b', '', '−' + (foe.dmg + venom)));
    fp.append(pips);
    if (foe.traits.length) {
      const tr = el('div', 'lm-traits');
      for (const t of foe.traits) {
        const x = el('span');
        x.append(ico(TRAITS[t][1]), el('span', '', TRAITS[t][0]));
        x.title = TRAITS[t][2];
        tr.append(x);
      }
      fp.append(tr);
    }
    main.append(fp);
    // your answer
    const line = el('div', 'lm-line ' + Q.phase);
    const words = el('div', 'lm-words');
    if (Q.phase === 'ask') {
      words.append(el('span', 'typed', Q.typed), el('b', 'caret'));
      if (!Q.typed) line.classList.add('empty');
    } else if (Q.phase === 'teach') {
      words.append(el('span', 'ok', Q.text.slice(0, Q.pos)), el('b', 'next', Q.text[Q.pos] === ' ' ? ' ' : Q.text[Q.pos] || ''), el('span', 'ghost', Q.text.slice(Q.pos + 1)));
    } else if (Q.phase === 'retype') {
      words.append(el('span', 'ok', Q.text.slice(0, Q.pos)));
      if (Q.hintAt === Q.pos) words.append(el('b', 'hint', Q.text[Q.pos] === ' ' ? '␣' : Q.text[Q.pos]));
      words.append(el('b', 'caret'));
      if (!Q.pos && Q.hintAt == null) line.classList.add('empty', 'memory');
    } else if (Q.phase === 'wrong') {
      if (Q.typed) line.append(el('div', 'lm-tried', Q.typed));
      for (const d of Q.diff || []) words.append(el('span', 'd-' + d.st, d.ch === ' ' ? ' ' : d.ch));
    } else if (Q.phase === 'done') {
      words.append(el('span', 'ok', Q.typed || Q.text));
    }
    line.append(words);
    main.append(line);
    if (Q.phase === 'wrong' || Q.phase === 'teach') {
      const ex = el('div', 'lm-explain');
      if (c.w) ex.append(el('p', '', sent(c.w)));
      if (c.parts && c.parts.length) {
        const parts = el('div', 'lm-parts');
        for (const [k, what] of c.parts.slice(0, 3)) {
          const row = el('div');
          row.append(el('code', '', k), el('span', '', what));
          parts.append(row);
        }
        ex.append(parts);
      }
      if (ex.children.length) main.append(ex);
    }
    const keys = el('div', 'lm-keys');
    if (Q.phase === 'ask') keys.append(kb('Enter', Q.typed ? 'strike' : 'twice: show me'), kb('⇧ Enter', 'bet: sure  +2 · bite ×2'), kb('Tab', Q.lantern ? 'lantern lit' : 'lantern  −1 light'), kb('Ctrl / Esc', 'keys of chords'));
    else if (Q.phase === 'wrong') keys.append(kb('Enter', 'recall it once more  ·  strikes back for 1'));
    else if (Q.phase === 'retype') keys.append(kb('type', 'from memory  ·  a wrong key shows that letter'));
    else if (Q.phase === 'teach') keys.append(kb('type', 'the command as shown  ·  no turn passes'));
    main.append(keys);
    main.append(miniMap());
  }
  // the floor, small, in the corner: you always know where you are
  function miniMap() {
    const R = run(),
      M = R.map,
      box = el('div', 'lm-mini');
    let x0 = MW, x1 = 0, y0 = MH, y1 = 0;
    for (const r of Object.values(M.rooms))
      if (seen(M, r)) {
        x0 = Math.min(x0, r.x);
        x1 = Math.max(x1, r.x);
        y0 = Math.min(y0, r.y);
        y1 = Math.max(y1, r.y);
      }
    box.style.setProperty('--w', x1 - x0 + 1);
    box.style.setProperty('--h', y1 - y0 + 1);
    const fk = R.foe?.key;
    for (const [k, r] of Object.entries(M.rooms)) {
      if (!seen(M, r)) continue;
      const d = el('i', 't-' + r.t + (r.v ? ' v' : '') + (r.d ? ' d' : '') + (k === fk ? ' here' : k === M.at && !fk ? ' here' : ''));
      d.style.gridColumn = r.x - x0 + 1;
      d.style.gridRow = r.y - y0 + 1;
      box.append(d);
    }
    return box;
  }
  const kb = (k, s) => {
    const x = el('span');
    x.append(el('kbd', '', k), el('span', '', s));
    return x;
  };
  function lobby(main) {
    const S = L(),
      R = run();
    const x = el('div', 'lm-intro');
    x.append(micro('An endless dive   ·   ' + (S.best ? 'record ' + S.best.toLocaleString('en') + ' m' : 'no record yet'), 'lm-place'));
    x.append(el('h1', 'lm-title', 'Lumen'));
    x.append(el('p', 'lm-copy', 'The deep is dark. Your knowledge is your light. Recall a command and it flies into the creature as light. Forget it and the dark comes closer.'));
    const row = el('div', 'lm-row');
    row.append(btn(R ? 'Continue  ·  ' + depthOf(R).toLocaleString('en') + ' m' : 'Dive', () => (R ? resume() : start()), 'lm-primary', 'down', 'Enter'));
    row.append(btn('How it works', () => openHelp(), 'lm-ghost', 'book'));
    row.append(btn('Bestiary', () => openCodex(), 'lm-ghost', 'star'));
    row.append(btn('Gear', () => openGear(), 'lm-ghost', 'gear'));
    x.append(row);
    main.append(x);
    // what your deck brings to the dive
    const deck = el('div', 'lm-deck');
    const all = pool();
    const due = all.filter((c) => gmReady(c) >= 1).length,
      lrn = all.filter((c) => gmLrnOf(c.id)).length;
    const nn = newSpecies();
    const stats = el('div', 'lm-deckstats');
    const stat = (n, s) => {
      const d = el('div');
      d.append(el('b', '', String(n)), el('span', '', s));
      stats.append(d);
    };
    stat(due, 'due to recall');
    stat(lrn, 'still learning');
    stat(all.length, 'in your deck');
    stat((S.bank || 0) + '', 'pearls banked');
    // the last dives, as depth bars: the record line is the one to beat
    if ((S.hist || []).length) {
      const h = el('div', 'lm-hist');
      h.title = 'your last dives';
      const top = Math.max(...S.hist.map((x) => x.depth), 1);
      for (const x of S.hist.slice(-14)) {
        const b = el('i', x.depth >= S.best ? 'rec' : '');
        b.style.height = Math.max(8, (100 * x.depth) / top) + '%';
        b.title = x.depth.toLocaleString('en') + ' m  ·  floor ' + x.floor;
        h.append(b);
      }
      stats.append(h);
    }
    deck.append(stats);
    const subj = el('div', 'lm-subjects');
    for (const [d, i] of Object.entries(DECK_V)) {
      const n = all.filter((c) => c.deck === d).length,
        dd = all.filter((c) => c.deck === d && gmReady(c) >= 1).length;
      const s = el('div', 'lm-subj');
      s.style.setProperty('--ink', VO[i][3]);
      s.append(el('b', '', TOPIC[d]), el('span', '', n + ' cards' + (dd ? '  ·  ' + dd + ' due' : '')));
      subj.append(s);
    }
    deck.append(subj);
    deck.append(el('p', 'lm-note', nn ? (R ? 'A new species waits on one of the next floors.' : 'A new species is waiting somewhere on the first floor.') : (gmDayWhy(gmDayBlock()) || 'No new species right now: the dive is all recall today.').replace(/^[^a-zA-Z]+/, '')));
    main.append(deck);
    if (S.log) main.append(logEl(S.log, true));
  }
  function logEl(g, small) {
    const box = el('div', 'lm-log' + (small ? ' small' : ''));
    const miss = (g.stats.miss || []).map(gmCard).filter(Boolean);
    box.append(micro('Last dive  ·  ' + g.zone + '  ·  ' + g.depth.toLocaleString('en') + ' m'));
    if (miss.length) {
      const list = el('div', 'lm-misslist');
      for (const c of miss.slice(0, small ? 4 : 12)) {
        const row = el('div');
        row.append(el('code', '', txt(c)), el('span', '', sent(c.desc)));
        list.append(row);
      }
      box.append(el('b', '', small ? 'Worth another look' : 'The ones the dark took'), list);
    } else box.append(el('b', '', 'Not a single miss.'));
    return box;
  }
  function over(main) {
    const S = L(),
      g = S.log;
    if (!g) return lobby(main);
    const x = el('div', 'lm-over');
    x.append(micro(g.rec ? 'New record' : 'Your light went out', g.rec ? 'gold' : ''));
    x.append(el('h1', 'lm-depth', g.depth.toLocaleString('en') + ' m'));
    x.append(el('p', 'lm-copy', g.zone + '  ·  floor ' + g.floor + '  ·  record ' + S.best.toLocaleString('en') + ' m'));
    const st = el('div', 'lm-deckstats');
    const stat = (n, s) => {
      const d = el('div');
      d.append(el('b', '', String(n)), el('span', '', s));
      st.append(d);
    };
    stat(g.stats.clean, 'from memory');
    stat(g.stats.helped, 'with the lantern');
    stat(g.stats.missed, 'missed');
    stat(g.best, 'best combo');
    stat(g.stats.surge, 'surges');
    if (g.stats.bets) stat((g.stats.betsWon || 0) + '/' + g.stats.bets, 'bets won');
    if (g.stats.saved) stat(g.stats.saved, 'saved from fading');
    stat('+' + g.pearls, 'pearls banked');
    x.append(st);
    const names = (ids) => [...new Set(ids || [])].map(gmCard).filter(Boolean).map(txt).join('  ·  ');
    const evo = {};
    for (const [id, a, b] of g.stats.evolved || []) evo[id] = [evo[id]?.[0] ?? a, b];
    const ev = Object.entries(evo).filter(([, [a, b]]) => b > a);
    if (ev.length) {
      const box = el('div', 'lm-evolved');
      box.append(micro(ev.length + (ev.length === 1 ? ' species grew' : ' species grew'), 'gold'));
      for (const [id, [a, b]] of ev.slice(0, 8)) {
        const c = gmCard(id);
        if (!c) continue;
        const r = el('div');
        r.append(el('code', '', txt(c)), starsEl(b), el('small', '', STAR_NAME[a] + ' → ' + STAR_NAME[b]));
        box.append(r);
      }
      x.append(box);
    }
    if (S.haunt && S.haunt.length) x.append(el('p', 'lm-haunt', S.haunt.length + ' echo' + (S.haunt.length > 1 ? 'es' : '') + ' will haunt your next dive. Lay them to rest.'));
    if (g.stats.learned && g.stats.learned.length) x.append(el('p', 'lm-learned', 'New species: ' + names(g.stats.learned)));
    if (g.stats.grad && g.stats.grad.length) x.append(el('p', 'lm-learned', 'Learned (three recalls, back tomorrow): ' + names(g.stats.grad)));
    const row = el('div', 'lm-row');
    row.append(btn('Dive again', start, 'lm-primary', 'down', 'Enter'), btn('Gear', openGear, 'lm-ghost', 'gear'), btn('Dashboard', () => showView('home'), 'lm-ghost', 'back'));
    x.append(row);
    main.append(x, logEl(g, false));
  }
  function openHelp() {
    sheet('help', (card, close) => {
      card.append(micro('Field guide'), el('h2', '', 'How Lumen works'));
      const steps = el('div', 'lm-steps');
      for (const [n, h, p] of [
        ['01', 'Light is life', 'Your lamp is your health. Every bite dims it and the water gets darker. Each floor is deeper than the last, forever.'],
        ['02', 'Recall, no hints', 'A creature shows a task. Type the command from memory: every key charges the orb, Enter fires it. Nothing on screen shows letters or length.'],
        ['03', 'Bet on yourself', 'Shift+Enter means sure: +2 damage, but a miss bites twice. Being sure and wrong is the mistake you remember best.'],
        ['04', 'Mistakes teach', 'A miss shows the answer and what was off. Then recall it once more from memory to strike back. It returns later as an echo.'],
        ['05', 'Read the creature', 'The dots over it count the turns until it strikes. On the first three floors a clean recall delays it, deeper only a surge (fast and clean). Tab lights the lantern: what the parts mean, for 1 light.'],
        ['06', 'Grow your species', 'Every command is a species in your bestiary. Clean recalls make it grow, the same spaced memory as the rest of typeahead. Due cards come first.'],
      ]) {
        const s = el('div');
        s.append(el('small', '', n), el('h3', '', h), el('p', '', p));
        steps.append(s);
      }
      card.append(steps, btn('Got it', close, 'lm-primary', 'check', 'Enter'));
      overlay.enter = close;
    });
  }
  // the bestiary: every command in your deck is a species. its stars are your memory of it
  function openCodex() {
    let deck = Object.keys(DECK_V).find((d) => pool().some((c) => c.deck === d)) || 'linux';
    const build = (card) => {
      const all = pool();
      const total = all.reduce((a, c) => a + stars(c), 0);
      card.append(micro('Bestiary  ·  ' + total + ' of ' + all.length * 5 + ' stars'), el('h2', '', 'Your species'));
      card.append(el('p', '', 'Every command is a species. Recall it clean and it grows: young, grown, elder, ancient, mythic. The stars are your spaced memory of it.'));
      const tabs = el('div', 'lm-tabs');
      for (const [d, i] of Object.entries(DECK_V)) {
        const cs = all.filter((c) => c.deck === d);
        if (!cs.length) continue;
        const b = btn(TOPIC[d] + '  ' + cs.reduce((a, c) => a + stars(c), 0) + '★', () => {
          deck = d;
          sheet('codex', build);
        }, d === deck ? 'lm-ghost on small' : 'lm-ghost small');
        b.style.setProperty('--ink', VO[i][3]);
        tabs.append(b);
      }
      card.append(tabs);
      const grid = el('div', 'lm-codex');
      const cs = all.filter((c) => c.deck === deck).sort((a, b) => stars(b) - stars(a));
      for (const c of cs) {
        const n = stars(c),
          row = el('div', 's' + n);
        row.style.setProperty('--ink', VO[DECK_V[c.deck] ?? 0][3]);
        row.append(el('code', '', txt(c)), el('span', '', sent(c.desc)), starsEl(n), el('small', '', STAR_NAME[n] + (gmReady(c) >= 1 && n ? '  ·  due' : '')));
        grid.append(row);
      }
      card.append(grid);
    };
    sheet('codex', build);
  }
  function openGear() {
    const S = L();
    const build = (card, close) => {
      card.append(micro((S.bank || 0) + ' pearls banked'), el('h2', '', 'Gear'), el('p', '', 'Kept for every dive. Pearls left at the end of a dive land here.'));
      const list = el('div', 'lm-gear');
      for (const [id, name, what, cost] of GEAR) {
        const own = S.gear.includes(id);
        const row = el('div', 'lm-gearrow' + (own ? ' own' : ''));
        const info = el('div');
        info.append(el('b', '', name), el('span', '', what));
        const b = btn(own ? 'Owned' : cost + ' pearls', () => {
          if (own || (S.bank || 0) < cost) return;
          S.bank -= cost;
          S.gear.push(id);
          snd.relic('rare');
          save();
          sheet('gear', build);
        }, own ? 'lm-ghost' : 'lm-primary', own ? 'check' : 'pearl');
        b.disabled = own || (S.bank || 0) < cost;
        row.append(info, b);
        list.append(row);
      }
      card.append(list, btn('Close', close, 'lm-ghost', null, 'Esc'));
    };
    sheet('gear', build);
  }
  function openPause() {
    if (busy) return;
    sheet('pause', function build(card, close) {
      const R = run();
      card.append(micro('Paused  ·  the dive is saved'), el('h2', '', zoneOf(R.floor).name));
      const rl = el('div', 'lm-relics compact');
      for (const k of [...new Set(R.relics)]) rl.append(relicEl(k));
      if (R.relics.length) card.append(rl);
      const row = el('div', 'lm-row');
      row.append(btn('Continue', close, 'lm-primary', 'play', 'Esc'), btn('Leave the dive', () => { closeSheet(() => {}); toLobby(); }, 'lm-ghost', 'back'));
      const sound = btn(lsGet('root.music', 'on') === 'off' ? 'Music off' : 'Music on', () => {
        lsSet('root.music', lsGet('root.music', 'on') === 'off' ? 'on' : 'off');
        if (lsGet('root.music', 'on') === 'off') grooveStop();
        else music(R.foe?.boss);
        sheet('pause', build);
      }, 'lm-ghost', lsGet('root.music', 'on') === 'off' ? 'mute' : 'sound');
      row.append(sound);
      card.append(row);
    });
  }
  function toLobby() {
    grooveStop();
    Q = null;
    mode = 'lobby';
    paint();
  }
  function resume() {
    const R = run();
    if (!R) return start();
    if (R.descend) {
      mode = 'map';
      paint();
      music(false);
      openDescend(R.descend.got);
      return;
    }
    if (R.foe) {
      mode = 'fight';
      music(R.foe.boss);
      ask(null, true);
      return;
    }
    mode = 'map';
    paint();
    music(false);
  }

  function scene() {
    const R = run();
    if (mode === 'lobby' || mode === 'over' || !R) {
      return { hue: 0, seed: 0, dark: mode === 'over' ? 0.55 : 0.12, light: mode === 'over' ? 0.15 : 1, color: VO[1][3], pilot: 1, foe: mode === 'lobby' ? { v: 0, color: VO[0][3], boss: false } : null, orb: null };
    }
    const z = zoneOf(R.floor);
    const foe = mode === 'fight' && R.foe ? { v: R.foe.v, color: R.foe.color, boss: R.foe.boss, charge: R.foe.charge / Math.max(1, R.foe.chargeMax) } : null;
    let orb = null;
    if (mode === 'fight' && Q) {
      const v = DECK_V[Q.c.deck] ?? 0;
      orb = { n: Q.phase === 'ask' ? Q.typed.length : Q.pos, phase: Q.phase === 'teach' ? 'retype' : Q.phase, color: VO[v][3], combo: R.combo, sure: false };
    }
    return { hue: z.hue, seed: z.seed, dark: darkOf(R.floor), light: R.light / R.max, color: VO[1][3], pilot: 1, foe, orb };
  }
  function paint() {
    if (!ui) return;
    const main = el('div', 'lm-page');
    root.dataset.mode = mode;
    const keep = overlay ? overlay.ov : null;
    ui.replaceChildren();
    if (run() && (mode === 'map' || mode === 'fight')) ui.append(hud());
    else {
      const top = el('header', 'lm-top');
      const brand = el('div', 'lm-brand');
      brand.append(ico('lamp'), el('span', '', 'typeahead'));
      top.append(brand, btn('Dashboard', () => showView('home'), 'lm-ghost small', 'back'));
      ui.append(top);
    }
    ui.append(main);
    ({ lobby, over, map: mapView, fight: fightView })[mode](main);
    if (keep) ui.append(keep);
  }

  /* ------------------------------------------------------------------ keys */
  function key(e) {
    if (e.metaKey) return;
    if (e.key === 'Tab' && mode !== 'fight') e.preventDefault();
    // in a fight, Ctrl+letter is a chord the answer may need (C-b, C-r ...)
    if ((e.ctrlKey || e.altKey) && e.key !== 'Backspace' && !(mode === 'fight' && !overlay && e.ctrlKey && /^[a-z]$/i.test(e.key))) return;
    if (overlay) {
      if (overlay.key && overlay.key(e)) return;
      if (e.key === 'Escape' && !overlay.locked) {
        e.preventDefault();
        closeSheet();
        return;
      }
      if (e.key === 'Enter' && overlay.enter) {
        e.preventDefault();
        overlay.enter();
        return;
      }
      const n = /^[1-9]$/.test(e.key) ? +e.key : 0;
      if (n) {
        const opts = overlay.ov.querySelectorAll('.lm-choice, .lm-relic:not([disabled])');
        if (opts[n - 1]) {
          e.preventDefault();
          opts[n - 1].click();
        }
      }
      return;
    }
    if (mode === 'lobby' || mode === 'over') {
      // after a death, a frantic Enter must not skip the review
      if (mode === 'over' && performance.now() - overAt < 1500) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        run() && mode === 'lobby' ? resume() : start();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        showView('home');
      }
      return;
    }
    if (mode === 'map') return mapKey(e);
    if (mode === 'fight') return fightKey(e);
  }
  function mapKey(e) {
    const R = run(),
      M = R.map,
      k = e.key;
    if (M.ping) {
      if (k === 'Escape' || k === 'p') {
        e.preventDefault();
        M.ping = false;
        paint();
      } else if (/^[1-9]$/.test(k)) {
        const w = ui.querySelectorAll('.lm-wall')[+k - 1];
        if (w) {
          e.preventDefault();
          w.click();
        }
      }
      return;
    }
    const d = { ArrowRight: [1, 0], d: [1, 0], l: [1, 0], ArrowLeft: [-1, 0], a: [-1, 0], h: [-1, 0], ArrowDown: [0, 1], s: [0, 1], j: [0, 1], ArrowUp: [0, -1], w: [0, -1], k: [0, -1] }[k];
    if (d) {
      e.preventDefault();
      cursor(step(M, M.cur || M.at, d) || M.cur || M.at);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      goRoom(M.cur || M.at);
      return;
    }
    if (k === 'p' && R.sonar > 0) {
      e.preventDefault();
      M.ping = true;
      paint();
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      openPause();
    }
  }
  function fightKey(e) {
    const k = e.key;
    if (!Q || busy) {
      if (k.length === 1 || k === 'Tab' || k === 'Enter') e.preventDefault();
      return;
    }
    const color = VO[DECK_V[Q.c.deck] ?? 0][3];
    // Shift+Esc always pauses; Esc pauses unless you are in the middle of an answer (then it is the key)
    const escIsKey = (Q.phase === 'retype' || Q.phase === 'teach') && Q.text.slice(Q.pos).startsWith('Esc');
    if (k === 'Escape' && (e.shiftKey || (!escIsKey && (Q.phase !== 'ask' || !Q.typed)))) {
      e.preventDefault();
      openPause();
      return;
    }
    if (Q.phase === 'wrong') {
      if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        startRetype();
      } else if (k.length === 1) {
        e.preventDefault();
        startRetype();
        retypeKey(k);
      }
      return;
    }
    if (Q.phase === 'retype' || Q.phase === 'teach') {
      const rest = Q.text.slice(Q.pos);
      // the space bar after a chord, and Esc, are keys of the answer too
      const word = k === ' ' && rest.startsWith('Space') ? 'Space' : k === 'Escape' && rest.startsWith('Esc') ? 'Esc' : null;
      if (word) {
        e.preventDefault();
        for (const ch of word) if (Q.phase !== 'done') retypeKey(ch);
        return;
      }
      if (e.ctrlKey && /^[a-z]$/i.test(k)) {
        e.preventDefault();
        for (const ch of 'C-' + k.toLowerCase() + ' ') if (Q.phase !== 'done') retypeKey(ch);
      } else if (k.length === 1) {
        e.preventDefault();
        retypeKey(k);
      } else if (k === 'Tab' || k === 'Enter') e.preventDefault();
      return;
    }
    if (Q.phase !== 'ask') return;
    const add = (str) => {
      if (Q.typed.length >= 90) return;
      if (!Q.t0) Q.t0 = performance.now();
      Q.typed += str;
      snd.key(Q.typed.length);
      stage?.mote(color);
      paint();
    };
    if (k === 'Enter') {
      e.preventDefault();
      submit(e.shiftKey);
      return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      lantern();
      return;
    }
    if (k === 'Backspace') {
      e.preventDefault();
      if (!Q.typed) return;
      if (e.ctrlKey || e.altKey) Q.typed = Q.typed.replace(/\S+\s*$|\s+$/, '');
      else Q.typed = Q.typed.slice(0, -1);
      stage?.unmote();
      paint();
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      add('Esc');
      return;
    }
    if (e.ctrlKey && /^[a-z]$/i.test(k)) {
      e.preventDefault();
      add('C-' + k.toLowerCase() + ' ');
      return;
    }
    // tmux prefix, then the space bar: that is the key <Space>
    if (k === ' ' && /C-[a-z] $/.test(Q.typed)) {
      e.preventDefault();
      add('Space');
      return;
    }
    if (k.length === 1) {
      e.preventDefault();
      add(k);
    }
  }

  /* ------------------------------------------------------------------ mount */
  // a heartbeat when the light runs low
  let pulse = null;
  function heartbeat() {
    const R = run();
    if (mode !== 'fight' || !R || document.hidden || R.light / R.max > 0.26) return;
    try {
      tone(62, 38, 0.16, 'sine', 0.16);
      tone(58, 36, 0.18, 'sine', 0.12, 0.2);
    } catch {}
  }
  function enter() {
    clearInterval(pulse);
    pulse = setInterval(heartbeat, 1150);
    root = $('#view-lumen');
    if (!canvas) {
      canvas = el('canvas', 'lm-water');
      canvas.setAttribute('aria-hidden', 'true');
      ui = el('div', 'lm-ui');
      root.replaceChildren(canvas, ui);
    }
    stage?.stop();
    stage = LumenScene.mount(canvas, scene);
    overlay = null;
    busy = false;
    mode = 'lobby';
    paint();

  }
  function leave() {
    clearInterval(pulse);
    grooveStop();
    stage?.stop();
    stage = null;
    overlay = null;
    busy = false;
    Q = null;
  }
  return { enter, leave, key, learned, start, _state: () => ({ mode, Q, run: run() }) };
})();
