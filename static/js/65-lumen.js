// Lumen: the one game. An endless dive through Isaac-style floors of caves, with the Undertone water and
// the Descent sound. Your light is your health, and your knowledge is your light.
//
//   recall     no letter and no length of an answer is ever shown before Enter. every key charges one orb;
//              Enter fires it. a miss shows the answer, then you recall it once more from memory.
//   learning   due and learning cards first, every grade saved at once, misses come back (in-run, echo
//              rooms, haunting the next dive), never-answered cards are shown and typed once first.
//   choices    the bet (Shift+Enter), the lantern (Tab: meanings only), bloom (the down arrow).
//   the long game   skills 1-99 per subject (xp = growth of FSRS stability on due recalls), rest for coming
//              back after a gap, a weekly tidepool and current, divers that wake through learning, the bestiary.
//   endless    deeper is darker and harder; guardians announce signature moves, zone guardians are real
//              workflows in phases, elite shoals of look-alike commands from floor 4.
'use strict';
const Lumen = (() => {
  const VO = TideLab.voices; // [deck, species, instrument, color]
  const DECK_V = { linux: 0, nvim: 1, tmux: 2, net: 3, git: 4, c: 5 };
  const TOPIC = { linux: 'Linux', nvim: 'Neovim', tmux: 'tmux', net: 'Network', git: 'Git', c: 'C' };
  // creature intents (static/js/64-lumen-intents.js); without it every creature keeps the old charge
  const IX = typeof LumenIntents === 'object' ? LumenIntents : null;
  // kelp beds, wild creatures and the crew (64-lumen-wild.js)
  const WD = typeof LumenWild === 'object' ? LumenWild : null;
  // the walkable reef: each floor as a tile world (64-lumen-world.js); without it the sonar chart is the map
  const LW = typeof LumenWorld === 'object' ? LumenWorld : null;
  // the battle message box, the intro lines and the net's timeline (64-lumen-encounter.js)
  const PB = typeof LumenEncounter === 'object' ? LumenEncounter : null;
  // the bestiary (64-lumen-bestiary.js): 112 species with stats by depth, and the Blender atlas when it exists
  const BS = typeof LumenBestiary === 'object' ? LumenBestiary : null;
  if (BS && typeof document === 'object') BS.load('bestiary/');
  const FOES =['Shell jelly', 'Modal ray', 'Pane squid', 'Packet shoal', 'Branch whale', 'Pointer eel'];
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
    lure: ['Lantern lure', 'lamp', 'Gives you a heart', 'common'],
    organ: ['Electric organ', 'bolt', 'Clean strikes deal +1 damage', 'common'],
    bloom: ['Glow bloom', 'leaf', 'Every third clean strike may bring a heart (rarely)', 'common'],
    echo: ['Echo shell', 'sonar', 'The first lantern hint in each room is free', 'common'],
    diver: ['Pearl diver', 'pearl', '+1 pearl for every creature you clear', 'common'],
    remora: ['Remora', 'heart', 'Each room you clear may bring a heart (rarely)', 'common'],
    slack: ['Slack tide', 'clock', 'A surge needs 25% less speed', 'common'],
    scales: ['Mirror scales', 'shield', 'One shield on every floor', 'rare'],
    ink: ['Ink sac', 'drop', 'Creatures need one more turn before they strike', 'rare'],
    shell: ['Pressure shell', 'shell', 'One shield on every floor', 'rare'],
    rhythm: ['Tidal rhythm', 'wave', 'Your first surge in each room may bring a heart (rarely)', 'rare'],
    fang: ['Angler fang', 'fang', 'Every 2 clean strikes trigger Tidebreak and raise combo damage (up to +4)', 'rare'],
    crown: ['Coral crown', 'crown', 'Guardians take 30% more damage', 'rare'],
    eye: ['Deep eye', 'eye', 'Every floor shows its whole map, secret room included', 'rare'],
    heart: ['Abyssal heart', 'heart', 'The guardian leaves you its heart twice as often', 'epic'],
    siren: ['Siren song', 'wave', 'Creatures have 20% less health', 'epic'],
    moon: ['Moon jelly', 'moon', 'Once: losing your last heart leaves you one', 'epic'],
  };
  const STACK = new Set(['lure', 'organ']);
  const RAR_W = { common: 10, rare: 5, epic: 1.6 };
  const RAR_PRICE = { common: 9, rare: 14, epic: 22 };
  // what you keep between dives, bought with banked pearls
  const GEAR = [
    ['suit', 'Reinforced suit', 'One shield at the start of every dive', 40],
    ['kit', 'Sonar kit', 'Start every dive with 2 sonar pings', 30],
    ['lamp', 'Spare lamp', 'Start every dive with a random adaptation', 60],
    ['chart', 'Chart table', 'See every room of a floor from the start (not the secret)', 50],
    ['moon', 'Moon charm', 'Once per dive: losing your last heart leaves you one', 120],
  ];
  const TRAITS = {
    armored: ['Armored', 'shield', 'Every strike deals 1 less'],
    swift: ['Swift', 'bolt', 'A wrong answer also costs 1 pearl'],
    venom: ['Venomous', 'drop', 'A wrong answer also costs 2 pearls'],
    regen: ['Regrowing', 'leaf', 'Heals 2 after a helped or missed command'],
  };
  const ROOM = {
    start: ['start', 'down', 'Where you came down'],
    fight: ['Creature', 'fin', 'A creature of the deep. Clear it for pearls'],
    boss: ['Guardian', 'crown', 'The guardian of this floor. Beat it to dive deeper'],
    treasure: ['Treasure', 'spark', 'A pedestal with one item. Walk onto it to take it'],
    wreck: ['Wreck', 'anchor', 'A sunken wreck: take one of two adaptations'],
    shop: ['Hermit', 'shell', 'The hermit crab trades items, a heart and nets for pearls'],
    pocket: ['Air pocket', 'bubble', 'Choose the correct answers. With luck one holds a heart'],
    discover: ['New species', 'spark', 'Copy a new answer, then try it from memory'],
    secret: ['Grotto', 'q', 'A hidden grotto'],
    echo: ['Echo', 'ghost', 'A command you missed, back as a ghost. Recall it clean, with luck for a heart'],
    shoal: ['Shoal', 'school', 'An elite pack: creatures back to back. Break it clean for a reward'],
    calm: ['Quiet water', 'bubble', 'Nothing to do here. Swim on and let it sink in'],
    kelp: ['Kelp bed', 'kelp', 'Tall kelp. Wild creatures hide in it: weaken one and net it for your crew'],
  };
  const P = {
    kelp: 'M6 21C4 15 8 11 6 4M12 21c-1.5-6 2.5-9 .5-17M18 21c-2-5 2-8 0-14',
    net: 'M4 5Q12 1 20 5L18 19Q12 22 6 19ZM5 10Q12 7 19 10M5.6 15Q12 12.5 18.4 15M9 3.6 9.5 20.6M15 3.6 14.5 20.6',
    fin: 'M2 12Q7 4 14 8L21 4 19 12 21 20 14 16Q7 20 2 12ZM7.5 11h.2',
    school: 'M2 9Q6 5 10 9Q6 13 2 9ZM10 9l3-2.5v5ZM11 16Q15 12 19 16Q15 20 11 16ZM19 16l3-2.5v5ZM5 17h.1M14 5h.1',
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
    reset: 'M3 11a9 9 0 1 1 2.4 7M3 4v7h7',
    play: 'M7 4 19 12 7 20Z',
    x: 'M5 5 19 19M19 5 5 19',
    gear: 'M12 2 20 7 12 12 4 7ZM4 12 12 17 20 12M4 17 12 22 20 17',
    book: 'M12 6Q7 3 2 5V18Q7 16 12 19Q17 16 22 18V5Q17 3 12 6V19',
    sound: 'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
    mute: 'M3 9H7L12 4V20L7 15H3ZM16 9 22 15M22 9 16 15',
    check: 'M4 12 10 18 20 6',
    arrow: 'M4 12H20M13 5 20 12 13 19',
    left: 'M15 5 8 12 15 19',
    right: 'M9 5 16 12 9 19',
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
  let root, ui, stage, canvas, mode = 'lobby', Q = null, busy = false, overlay = null, overAt = -1e4, ended = false;   // ended: a dive just ended, the start page says how
  let training, returnMode;
  let notesOpen = true;
  // the battle intro (lines typing out before the first question) and the message box lines
  let intro = null, talk = [], netFx = null;
  // Leaving the stage invalidates pending transitions. The save owns
  // unfinished strikes, so an old animation can never advance a new fight.
  let session = 0;
  function later(fn, ms) {
    const active = session;
    setTimeout(() => { if (session === active) fn(); }, ms);
  }
  // one-time tips, in the moment they matter (instead of a manual up front)
  function tip(id, text) {
    const S = L();
    if (S.seen['tip_' + id] || !ui) return;
    // the question is still hidden behind the intro: the tip waits for it
    if (intro && mode === 'fight') return void intro.tips.push([id, text]);
    const prompt = Q, phase = Q?.phase;
    later(() => {
      const line = ui?.querySelector('.lm-line');
      if (!line || overlay || Q !== prompt || Q?.phase !== phase) return;
      S.seen['tip_' + id] = 1;
      save();
      ui.querySelector('.lm-tip')?.remove();
      const t = el('div', 'lm-tip');
      t.append(ico('lamp'), el('span', '', text));
      line.after(t);
      setTimeout(() => t.classList.add('out'), 5200);
      setTimeout(() => t.remove(), 6000);
    }, 500);
  }
  // RECORDS start again when the rules change so much that old dives cannot be compared. Raise the number to do that.
  // 1: five hearts, one dive without a break, new questions. Learning, levels, pearls, crew and unlocks always stay.
  const RECORDS = 1;
  function freshRecords(s) {
    if ((s.bestFloor || 0) >= HARD_FLOOR) s.hardFree = true;   // hardcore was earned
    Object.assign(s, { best: 0, bestFloor: 0, hist: [], scores: [], records: RECORDS });
    delete s.hardBest;
    delete s.wins;
    if (s.bounties) s.bounties.best = {};
  }
  const L = () => {
    const C = gmState();
    const s = (C.lumen ||= { bank: 0, gear: [], best: 0, bestFloor: 0, runs: 0, log: null, seen: {} });
    if (s.records !== RECORDS) freshRecords(s);
    s.gear ||= [];
    s.seen ||= {};
    return s;
  };
  const run = () => L().run || null;
  const save = () => gmSave();
  const has = (k) => !!run()?.relics.includes(k);
  const nOf = (k) => (run()?.relics || []).filter((x) => x === k).length;
  const gear = (k) => L().gear.includes(k);
  // builds, set bonuses and relic feedback live in 64-lumen-relics.js; the game runs without it
  const RX = (hook, ctx) => (typeof LumenRelics !== 'undefined' && LumenRelics[hook]?.(ctx)) || 0;
  if (typeof LumenRelics !== 'undefined') LumenRelics.install({ RELICS, RAR_W, RAR_PRICE, P, api: { run, heal, pearls, rollRelic, save, ico, sfx: (k) => sfx(k), ui: () => ui } });
  // ITEMS (64-lumen-items.js, optional): the stat model, the pools and the active slot. Without the file
  // the old adaptations still work through the same hooks.
  const IM = typeof LumenItems === 'object' ? LumenItems : null;
  if (IM) IM.install({ RELICS, P, api: {} });
  const IT = (hook, ctx) => (IM && IM[hook]?.(ctx)) || 0;
  const ST = () => IM ? IM.stats(run()) : { damage: nOf('organ'), light: run()?.max || 0, tempo: has('slack') ? 25 : 0, luck: 0, guard: has('shell') ? 1 : 0 };
  const ACTIVE0 = 'bloomburst';
  const activeOf = R => IM?.get(R?.active || ACTIVE0) || { id: ACTIVE0, name: 'Glow Bloom burst', tagline: 'Bloom!', charge: 10, icon: 'leaf', desc: 'Your next 3 clean strikes hit twice as hard and delay the creature' };
  // every item found, over all dives (the item log)
  const found = k => { const f = (L().items ||= {}); if (k && !f[k]) f[k] = { n: 0, floor: run()?.floor || 1 }; if (k) f[k].n++; return f; };

  /* ------------------------------------------------------------------ cards */
  const txt = (c) => relayKeys(c).replace(/<C-(.)>/g, 'C-$1 ').replace(/<Space>/g, 'Space').replace(/<Esc>/g, 'Esc').trim();
  const MAX_ANSWER = 90;
  function valid(c) {
    if (!c) return false;
    const t = txt(gmDiveCard(c));
    return t.length > 0 && t.length <= MAX_ANSWER && !/[\n\t]/.test(t) && !(gmState().noask || {})[c.id] && !GM_NOT_A_QUESTION.has(c.keys);
  }
  // "I know this": a card marked after a clean answer stays out of this dive and the next one.
  // The schedule is untouched (the clean answer was already graded); it only leaves the question pool.
  const skipped = (c) => (L().skip?.[c.id] ?? -1) >= (L().runs || 0);
  const pool = () => {
    const all = gmLevelPool(null).filter(valid), keep = all.filter((c) => !skipped(c));
    return keep.length >= 6 ? keep : all;   // never mark the whole deck away
  };
  function knowIt() {
    const R = run(), id = R?.lastClean, S = L();
    if (!id) return;
    S.skip ||= {};
    for (const k of Object.keys(S.skip)) if (S.skip[k] < (S.runs || 0)) delete S.skip[k];   // spent marks
    S.skip[id] = (S.runs || 0) + 1;
    R.lastClean = null;
    flashText('Marked as known  ·  out for this dive and the next');
    save();
    paint();
  }
  const norm = (s) => String(s).trim().replace(/\s+/g, ' ');
  // These prompts specifically request the mapping.
  const MAPPING_ONLY = new Set([']b', '[b', 'ZZ', 'ZQ']);
  function spellings(c) {
    const keys = [c.keys, ...(c.altKeys || [])];
    if (c.deck === 'nvim' && c.ctx === 'normal' && typeof gmSameKeys === 'function' &&
        !MAPPING_ONLY.has(c.keys)) keys.push(...gmSameKeys(c.keys));
    return [...new Set(keys.map(keys => txt({ ...c, keys })))];
  }
  function correct(c, typed) {
    if (spellings(c).some(k => norm(k) === norm(typed))) return true;
    if (c.raw) {
      try {
        return gmWrittenOk(c, typed);
      } catch {
        return false;
      }
    }
    return false;
  }
  // When the player typed a different real command, explain that distinction
  // while the mistake is still on screen. Values in C need their own snippet.
  function confusedWith(c, typed) {
    if (!typed?.trim() || c.deck === 'c') return '';
    const text = norm(typed);
    const other = DECKS[c.deck].cards.find(x => x.id !== c.id && !x.own &&
      (c.deck !== 'nvim' || c.ctx === x.ctx) && spellings(x).some(k => norm(k) === text));
    return other ? 'You used ' + text + ' — ' + other.desc : '';
  }
  // a card you have never answered is taught first (shown, typed once), never asked blind
  const unseen = (c) => !gmMem(c.id) && !gmLrnOf(c.id);
  function solutionPattern(c) {
    const answers = [...new Set([...spellings(c), c.keys, ...(c.altKeys || [])])].filter(Boolean).map(escRe);
    return new RegExp('(^|\\W)(' + answers.join('|') + ')(?=\\W|$)', c.raw ? 'i' : '');
  }
  // Use graded attempts, including misses. Copying a new card costs no attempt.
  function learningNotes(c) {
    if ((gmMem(c.id)?.n || 0) >= 3) return null;
    if (c.quiz) return c.quiz.notes;

    // A use case or a related command can itself contain the answer.
    const solution = solutionPattern(c);
    const safe = s => s && !solution.test(s);
    const deck = DECKS[c.deck], unit = deck.units[c.unit]?.name;
    const story = window.TA_WORLD?.[c.deck]?.[unit];
    const rule = window.TA_CONCEPTS?.[c.deck]?.[unit]?.rule;
    const use = [c.w, story?.steps.find(step => step[1] === c.keys)?.[0], story?.setting].find(safe);
    const other = deck.rel[c.id]?.find(x => safe(txt(x)) && safe(x.desc));
    if (other) return { use, compare: txt(other), difference: other.desc };
    if (safe(rule)) return { use, rule };
    if (safe(c.m) && c.m.length <= 110) return { use, example: c.m };
    return use ? { use } : null;
  }
  // The same answer, asked in other words. static/asks/<deck>.js holds at least four questions per card:
  // theory (t), a real situation (p) and code or a screen to read (c). Index 0 is always the card's own
  // task, so a known card never comes back as the one sentence that gives away its answer.
  // Two cards with the same keys in different modes (o, I in visual mode) are told apart as 'keys@mode'.
  const ASK_KINDS = new Set(['t', 'p', 'c']);
  function asksOf(c) {
    const table = window.TA_ASKS?.[c.deck] || {}, keys = (c.base || c).keys;
    const list = (c.ctx && table[keys + '@' + c.ctx]) || table[keys];
    if (!Array.isArray(list)) return [];
    const answer = solutionPattern(c);
    return list.filter(a => {
      if (!a || !ASK_KINDS.has(a.k) || typeof a.q !== 'string' || !a.q.trim()) return false;
      if (a.a != null && (typeof a.a !== 'string' || !a.a.trim())) return false;
      const own = a.a ? solutionPattern(askAnswer(c, a)) : null;
      return ![a.q, a.s, a.code].some(t => t && (answer.test(t) || own?.test(t)));
    });
  }
  // An exam task can ask for the same skill on other material: mkdir reports instead of mkdir demo.
  // The card keeps its schedule; only what counts as right for this question changes.
  const askAnswer = (c, a) => (a?.a ? { ...c, keys: a.a, altKeys: a.alt || [] } : c);
  // A card asked in a new way only once it has been answered at least once. Never the same wording twice
  // in a row for a card, and all of them before one comes back. Returns an index: 0 is the card's own task, n is asksOf(c)[n - 1].
  function pickAsk(c) {
    const asks = asksOf(c);
    if (!asks.length || !gmMem(c.id)?.n) return 0;
    const last = L().asked?.[c.id] ?? 0;
    const options = [...Array(asks.length + 1).keys()].filter(i => i !== last && !(i === 0 && isHard()));
    // every wording of a card comes once before one returns
    const W = (L().worded ||= {}), used = W[c.id] || [];
    let open = options.filter(i => !used.includes(i));
    if (!open.length) { W[c.id] = []; open = options; }
    const i = open[Math.floor(Math.random() * open.length)];
    (W[c.id] ||= []).push(i);
    return i;
  }
  const askAt = (c, i) => (i > 0 ? asksOf(c)[i - 1] || null : null);
  // Question formats (output → command, speed round; fix it and fill the gap are off) live in 64-lumen-formats.js.
  // Every hook is optional: without the module the questions are asked as before.
  const LF = () => (typeof LumenFormats === 'undefined' ? null : LumenFormats);
  LF()?.use({ txt, correct, solutionPattern, sent: s => sent(s), known: c => !!gmMem(c.id)?.n,
    cards: () => CMD_DECKS.flatMap(d => DECKS[d]?.cards || []).map(gmDiveCard).filter(Boolean) });
  // the mastery of a card, 0..5, for the bestiary and the creature it becomes
  const stars = (c) => (unseen(c) ? 0 : gmLrnOf(c.id) ? 1 : Math.min(5, 1 + gmBox(c)));
  const STAR_NAME = ['New', 'Young', 'Grown', 'Elder', 'Ancient', 'Mythic'];
  // One question per active subject before repeats. The log travels with the
  // room across saves and shoal waves. Studying and correcting are not extra turns.
  const roomGoal = boss => boss ? 8 : 6;
  const subjectsOf = cards => [...new Set(cards.map(c => c.deck))];
  function roomLeft(foe) {
    if (foe.wild) return Math.max(0, (foe.trainer ? 3 : 2) - foe.answers.length);
    const missing = foe.subjects.filter(d => !foe.answers.includes(d));
    return Math.max(missing.length, roomGoal(foe.boss) - foe.answers.length);
  }
  // The question bag (docs/question-order.md): a card that was asked leaves the bag, the bag refills when empty.
  // The bag outlives a dive (L().deal): a new dive goes on where the last one stopped, so every card gets its turn.
  // The order is the difficulty of the card (cardStars, 1 to 5, the stars of My cards): as long as one-star cards
  // are left, only those come, in random order, then two stars, and so on.
  // Only miss retries and learning steps may bypass the bag, each with a cap.
  const TACTICS_ON = false;
  const BAG_STEP_GAP = 10, BAG_STEP_MAX = 2, BAG_RETRY_MAX = 2;
  // the long log of the bag: how many questions so far, and when each card was asked last
  function dealOf(R) {
    const S = L();
    if (!S.deal) {
      S.deal = { no: 0, lap: 1, from: 1, at: {} };
      for (const id of R?.bag?.asked || []) S.deal.at[id] = ++S.deal.no;   // a dive from before the log
    }
    return S.deal;
  }
  // how many questions ago a card was asked. outside retries and learning steps a card rests for a third of the pool
  const restOf = (c) => { const D = dealOf(run()); return D.at[c.id] ? D.no - D.at[c.id] + 1 : Infinity; };
  const bagRest = (full) => Math.min(40, Math.floor(full.length / 3));
  // subjects with no unasked card left on this star when the room began: the room does without them instead of repeating their cards
  function spentOf(R, foe, full) {
    if (foe.spent) return foe.spent;
    const B = bagOf(R), left = full.filter((c) => !B.asked.includes(c.id)), star = (c) => cardStars(c.base || c);
    const low = Math.min(...left.map(star)), open = new Set(left.filter((c) => star(c) === low).map((c) => c.deck));
    return (foe.spent = open.size ? subjectsOf(full).filter((d) => !open.has(d)) : []);
  }
  function bagOf(R, full) {
    const D = dealOf(R);
    const B = R.bag && typeof R.bag === 'object' ? R.bag
      : (R.bag = { lap: D.lap, asked: Object.keys(D.at).filter((id) => D.at[id] >= D.from) });
    B.lap ||= 1; B.asked ||= [];
    if (B.by !== 'difficulty') { B.by = 'difficulty'; B.stars = {}; }   // an older bag was sorted by memory
    B.steps ||= {}; B.retries ||= {};
    B.slot ??= -99; B.n ||= 0;
    for (const c of full || []) if (B.stars[c.id] == null) B.stars[c.id] = cardStars(c.base || c);
    return B;
  }
  // the tier the run is in now: the lowest star among the cards still in the bag
  function bagInfo(R) {
    if (!R || !R.bag || !R.bag.stars) return null;
    const B = R.bag, left = pool().filter((c) => !B.asked.includes(c.id));
    const t = left.length ? Math.min(...left.map((c) => cardStars(c.base || c))) : 0;
    return { lap: B.lap || 1, tier: Math.max(1, t), left: left.length };
  }
  function nextCard(foe, all = pool()) {
    const R = run();
    if (!all.length) return null;
    if (foe) delete foe.pickNow;
    const full = all;
    // A telegraphed Mimic reserves its actual target, even on a one-turn
    // charge. Subject coverage still gates the last hit.
    if (foe.move === 'mimic' && !foe.mimicAsked) {
      const target = all.find(c => c.id === foe.mimicId);
      if (target) {
        foe.mimicAsked = true;
        return target;
      }
      foe.move = null;
    }
    // A move picked from the moves menu: the next question comes from that card family. The scheduler still
    // chooses among those cards (due first, FSRS weights below); with none left the pick is simply dropped.
    let picked = null;
    if (foe.pick) {
      const pk = foe.pick;
      delete foe.pick;
      const gone = R.bag?.asked || [];   // a move family is a choice of subject, not a way around the bag
      const fam = all.filter(c => c.deck === pk.deck && c.cat === pk.cat && !needsTeach(c) && !gone.includes(c.id));
      if (fam.length) { all = fam; picked = pk; foe.pickNow = pk; }
    }
    // After studying a new subject, give the player a chance to recall it
    // before introducing another new card from that same subject.
    const spent = spentOf(R, foe, full);
    const missing = picked ? [] : all.filter(c => !foe.answers.includes(c.deck) && !spent.includes(c.deck));
    if (missing.length) all = missing;
    if (foe.studied && !picked) {
      const ready = all.filter(c => !foe.studied[c.deck] || !needsTeach(c));
      if (ready.length) all = ready;
    }
    const recent = new Set(R.recent || []);
    const back = (R.revenge || []).find((x) => x.at <= R.picks && all.some((c) => c.id === x.id));   // a retry is due after its own gap, not after the recent list
    if (back) {
      R.revenge = R.revenge.filter((x) => x !== back);
      if (R.bag) R.bag.slot = R.picks || 0;   // retries share the bypass slots with learning steps
      const c = gmCard(back.id);
      if (c) R.backId = c.id;
      return c;
    }
    // a workflow guardian: the step of this phase, then something else, then the step again
    if (foe && foe.chain && foe.phase < foe.chain.length) {
      const step = gmCard(foe.chain[foe.phase]);
      if (step && all.includes(step) && foe.lastStep !== true) {
        foe.lastStep = true;
        return step;
      }
      foe.lastStep = false;
    }
    let cand = all.filter((c) => !recent.has(c.id));
    if (!cand.length) cand = all;
    // The bag. Preferences (due, subject, kin) only order cards inside a tier; they never empty the pool.
    const B = bagOf(R, full), picks = R.picks || 0;
    // a learning step that is ready may come back: 1 bypass in 10 picks, 2 steps per card per run
    if (!picked && picks - B.slot >= BAG_STEP_GAP) {
      const step = cand.filter((c) => gmLrnOf(c.id) && gmReady(c) >= 1 && (B.steps[c.id] || 0) < BAG_STEP_MAX)
        .sort((a, b) => gmReady(b) - gmReady(a))[0];
      if (step) { B.slot = picks; B.steps[step.id] = (B.steps[step.id] || 0) + 1; return step; }
    }
    let fresh = all.filter((c) => !B.asked.includes(c.id) && !recent.has(c.id));
    if (!fresh.length) fresh = all.filter((c) => !B.asked.includes(c.id));   // the last unasked card may sit in the recent list
    if (!fresh.length && !picked && !full.some((c) => !B.asked.includes(c.id))) {
      // the bag is empty: a new lap. in this dive only the cards you have not got right yet
      B.asked = full.filter((c) => R.done?.[c.id]).map((c) => c.id); B.lap++; B.n = 0;
      if (B.asked.length === full.length) B.asked = [];
      B.stars = {}; bagOf(R, full);
      const D = dealOf(R);
      D.lap = B.lap; D.from = D.no + 1;
      fresh = all.filter((c) => !B.asked.includes(c.id));
    }
    // nothing new left here, or only harder cards than elsewhere: go where the lowest star is, unless the room
    // still needs an answer from this subject
    if (!picked && !missing.length) {
      const open = full.filter((c) => !B.asked.includes(c.id) && (fresh.includes(c) || !needsTeach(c)));
      const lowOf = (list) => Math.min(9, ...list.map((c) => B.stars[c.id] ?? 1));
      if (lowOf(open) < lowOf(fresh)) fresh = open;
    }
    // right after a refill the cards of the last rounds rest a little longer
    const rested = fresh.filter((c) => restOf(c) > bagRest(full));
    if (rested.length) fresh = rested;
    if (fresh.length) {
      const star = (c) => B.stars[c.id] ?? 0, low = Math.min(...fresh.map(star));
      cand = fresh.filter((c) => star(c) === low);
    }
    // Theme preferences should never crowd out a scheduled question (due leads inside the tier, never gates the pool).
    const due = cand.filter((c) => gmReady(c) >= 1 && !gmLrnOf(c.id));
    if (due.length) cand = due;
    // a kindred shoal: commands that look alike, from one family
    if (foe && foe.kin) {
      const kin = cand.filter((c) => c.deck === foe.kin[0] && (!foe.kin[1] || c.cat === foe.kin[1]));
      if (kin.length >= 2) cand = kin;
    }
    // the mixed current: never the same subject twice in a row
    if (cur('mixed') && R.lastDeck) {
      const other = cand.filter((c) => c.deck !== R.lastDeck);
      if (other.length) cand = other;
    }
    // Fork only where the scheduler would otherwise make a weighted pick.
    // A choice isn't an attempt, and can't replace a forced encounter.
    // "Choose your next recall" (brace or hunt) is switched off: the player found it no fun.
    if (TACTICS_ON && foe === R.foe && foe.subjects.length > 1 && !foe.tacticUsed && !picked) {
      const choice = LumenTactics.offer(foe, cand, { needsTeach, ready: gmReady, memory: gmMem });
      if (choice) {
        foe.choice = choice;
        return null;
      }
    }
    const deck = foe?.deck;
    // inside a tier: due cards lead, but a card that is not due still has a fair chance
    const C0 = gmState();
    const i = gmPickW(cand, (c) => (gmReady(c) >= 1 ? 3 : 1) * ((C0.marked || {})[c.id] ? 2.5 : 1) * ((C0.hard || {})[c.id] ? 3 : 1)
      * ((C0.known || {})[c.id] ? 0.2 : 1) * (deck && c.deck === deck ? 2.4 : 1));
    return cand[i];
  }
  function remember(c) {
    const R = run();
    R.lastDeck = c.deck;
    R.recent = (R.recent || []).concat(c.id).slice(-5);
    R.picks = (R.picks || 0) + 1;
    const D = dealOf(R);
    D.at[c.id] = ++D.no;
    if (R.bag?.asked && !R.bag.asked.includes(c.id)) R.bag.asked.push(c.id);
  }
  // a graded answer. "sure" is the wager (Shift+Enter): sure and right is the strongest evidence,
  // sure and wrong is a false memory (hypercorrection: it resets the card and sticks once corrected)
  function grade(c, right, helped, sure) {
    if (!right) {   // today's misses: they lead the round before sleep (64-lumen-night.js)
      const M = (L().slips ||= {}), now = Date.now();
      for (const k of Object.keys(M)) if (now - M[k] > 864e5) delete M[k];
      M[c.id] = now;
    }
    if (!right && run()) run().lastClean = null;   // "I know this" only follows a clean answer
    const C = gmState(),
      R = run();
    const before = stars(c);
    const memory = gmMem(c.id);
    const wasDue = !!memory && gmReady(c) >= 1;
    const s0 = memory?.s || 0;
    // the week: every due card you attempt counts, right or wrong (an honest miss is never worse than a dodge)
    const week = diveDay();
    if (wasDue) week.due++;
    // A copy has no memory yet. Its first real answer always starts learning.
    // Early repetitions advance the question clock without postponing the
    // scheduled question or awarding another step. A miss still counts.
    if (right && helped) gmFormLog(0.5);   // the pace of new cards (43-flow.js). the other graded answers are logged in gmGrade
    if (right && memory && !wasDue) {
      if (!helped) gmFormLog(1);
      C.qn = (C.qn || 0) + 1;
      return;
    }
    const box0 = gmBox(c), fading = right && wasDue && !memory.lrn;
    gmPaceLog(c, {}, right, helped);
    if (right && helped) {
      const T = gmDayRec();
      T.helped = (T.helped || 0) + 1;
      // Recognizing the answer with a hint is not delayed-recall evidence.
      // Keep the scheduled review open without raising stability or unlocking a variant.
      if (fading) {
        gmDayAnswer(true);
        memory.lastCue = gmNow();
        C.qn = (C.qn || 0) + 1;
        (C.lastQ ||= {})[c.id] = C.qn;
        return;
      }
    }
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
        week.saves++;
      }
      if (Q?.back && !helped) {
        gmQuest('fixed', 1);
        if (!fading) week.saves++;
      }
      if (sure && !helped) L().betsWon = (L().betsWon || 0) + 1;
      if (!helped && wasDue) {
        // skill xp: the growth of the memory, plus a little for showing up
        const gain = Math.max(0, Math.min(30, (gmMem(c.id)?.s || 0) - s0));
        addSkillXp(c, 5 + Math.round(gain * 6));
        // rest: a clean due recall after time away pays a pearl
        if (R && R.rested > 0) {
          R.rested--;
          R.stats.rested = (R.stats.rested || 0) + 1;
          R.pearls++;
          if (fading) heal(1);
          later(() => flashText('Rested  ·  +1 pearl', 'gold'), 520);
        }
        rollLuminous(c);
      }
    }
    // the bestiary: a species that grew this dive
    if (R && stars(c) > before) (R.stats.evolved ||= []).push([c.id, before, stars(c)]);
  }
  // new species do not wait for a dead end on the map: when there is room, one swims up after a cleared
  // fight, at most one every newEvery() answers (sooner at a good pace), and only while this floor has no open discovery left
  const newEvery = () => Math.max(5, Math.min(20, Math.round(100 / gmDayMax())));
  function swimUp() {
    const R = run();
    if (!R || overlay || mode !== 'map' || view !== 'lumen') return false;
    if (Object.values(R.map?.rooms || {}).some(r => r.t === 'discover' && !r.d)) return false;
    const every = pool().length < 25 ? Math.ceil(newEvery() / 2) : newEvery();   // a thin pool grows sooner
    if ((R.picks || 0) - (R.newPick ?? -99) < every) return false;
    const sp = newSpecies();
    if (!sp) return false;
    R.newPick = R.picks || 0;
    openDiscover({ card: sp.id });
    return true;
  }
  function newSpecies() {
    const C = gmState();
    if (gmDayBlock()) return null;
    const waiting = C.pending.map(gmCard).find((c) => valid(c) && !C.intro.includes(c.id));
    if (waiting) return waiting;
    if (gmNewRoom() <= 0) return null;
    return gmNextNew(4).find(valid) || null;
  }

  /* ------------------------------------------------------------------ the long game */
  // SKILLS (runescape): one skill per subject, 1-99. the xp is the growth of your memory (FSRS stability)
  // on an honest, unaided, due recall: cramming earns nothing, a recall after a long gap earns the most
  const XP_AT = (() => {
    const t = [0, 0];
    let pts = 0;
    for (let l = 1; l < 99; l++) {
      pts += Math.floor(l + 300 * Math.pow(2, l / 7));
      t.push(Math.floor(pts / 4 / 60));
    }
    return t;
  })();
  const lvOf = (xp) => {
    let l = 1;
    while (l < 99 && xp >= XP_AT[l + 1]) l++;
    return l;
  };
  const skillXp = (d) => (L().sxp ||= {})[d] || 0;
  const skillLv = (d) => lvOf(skillXp(d));
  const totalLv = () => Object.keys(DECK_V).reduce((a, d) => a + skillLv(d), 0);
  function addSkillXp(c, n) {
    const S = L(),
      R = run(),
      d = c.deck;
    if (!n) return;
    S.sxp ||= {};
    const before = skillLv(d);
    S.sxp[d] = (S.sxp[d] || 0) + n;
    const after = skillLv(d);
    if (R) {
      R.stats.xp ||= {};
      R.stats.xp[d] = (R.stats.xp[d] || 0) + n;
      if (after > before) (R.lvups ||= []).push([d, after]);
    }
    // the drop rises from the orb after the volley
    later(() => xpDrop('+' + n + ' ' + TOPIC[d]), 380);
  }
  function xpDrop(text) {
    if (!ui) return;
    const x = el('div', 'lm-xpdrop', text);
    ui.append(x);
    setTimeout(() => x.remove(), 1300);
  }
  // Keep the payout on the map or the pack, including after a reload.
  function roomSummary(R) {
    const recap = el('div', 'lm-recap');
    recap.setAttribute('role', 'status');
    const last = R.lastRoom;
    if (last) {
      const gains = ['+' + (last.total ?? last.pearls) + ' pearls'];
      if (RELICS[last.relic]) gains.push(RELICS[last.relic][0]);
      for (const [d, level] of Object.entries(last.levels)) gains.push(TOPIC[d] + ' ↑ ' + level);
      recap.append(el('b', '', gains.join('  ·  ')));
    }
    recap.append(dailyGoal());
    const next = nextReview(pool());
    if (next) recap.append(el('span', '', next));
    return recap;
  }
  // Show a return time only when all active cards are waiting on a real
  // interval. Learning steps and recent clues can also depend on question count.
  function nextReview(cards) {
    if (!cards.length || gmDayStartLeft()) return '';
    let at = Infinity;
    for (const card of cards) {
      const m = gmMem(card.id);
      if (!m || m.lrn || m.lastCue || (m.s < 1 && !(m.sp === 0 && m.s >= 0.8))) return '';
      at = Math.min(at, m.t + m.s * GM_DAY);
    }
    if (!Number.isFinite(at) || at <= gmNow()) return '';
    return 'Caught up · next review ' + new Date(Math.ceil(at / 60000) * 60000).toLocaleString('en', {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  }
  function dailyGoal() {
    const n = gmDayRec().q || 0, done = n >= GM_DAY_GOAL;
    const goal = el('div', 'lm-goal' + (done ? ' done' : ''));
    goal.append(el('span', '', done ? 'Daily goal met' : 'Today'), el('i'),
      el('span', '', (done ? n : n + '/' + GM_DAY_GOAL) + ' graded answers'));
    goal.style.setProperty('--progress', Math.min(1, n / GM_DAY_GOAL));
    goal.title = 'First recalls, mistakes and scheduled reviews count. Study, corrections and early repeats do not add credit.';
    return goal;
  }

  // REST (wow): time away fills a reserve. clean recalls of DUE cards spend it for a pearl each. a gap under
  // six hours adds nothing, more than a day adds nothing more: it pays for spacing, never for cramming
  function restedNow() {
    const S = L();
    if (!S.lastEnd) return 0;
    const h = (Date.now() - S.lastEnd) / 3.6e6;
    if (h < 6) return 0;
    const due = pool().filter(c => !unseen(c) && gmReady(c) >= 1).length;
    return Math.min(8, Math.floor(Math.min(24, h) / 3), Math.max(0, due));
  }

  // THE WEEK (wow): a tidepool with three slots, and one gentle current that changes the dive
  const weekNo = () => Math.floor((gmDayNow() + 3) / 7);
  const CURRENTS = {
    mixed: ['Mixed shoal', 'Switch subjects between turns whenever the schedule allows.'],
    undertow: ['Undertow', 'Misses come back sooner. Echoes laid to rest heal +3.'],
    phosphor: ['Phosphor tide', 'A won bet deals +3 instead of +2. A lost bet still costs a heart.'],
    overdue: ['Low tide', 'Overdue cards you recall clean strike twice as hard.'],
  };
  const currentId = () => Object.keys(CURRENTS)[weekNo() % 4];
  const cur = (k) => run()?.current === k;
  function weekRec() {
    const S = L(),
      wk = weekNo();
    if (!S.week || S.week.wk !== wk) {
      const old = S.week;
      if (old && !old.claimed) {
        const n = slotsOf(old);
        if (n) S.vaultOpen = { n, wk: old.wk };
      }
      S.week = { wk, days: [], due: 0, saves: 0, claimed: false };
    }
    return S.week;
  }
  const slotsOf = (w) => (w.days.length >= 3 ? 1 : 0) + (w.due >= 30 ? 1 : 0) + (w.saves >= 8 ? 1 : 0);
  function diveDay() {
    const week = weekRec(), today = gmDayNow();
    if (!week.days.includes(today)) week.days.push(today);
    return week;
  }

  // DIVERS (brotato): who you dive as. each one pays a different kind of recall, and wakes through learning
  const DIVERS = {
    pilot: ['Pilot', 'Plays it straight. The way the deep was meant.', '#7cf2de', () => true, ''],
    archivist: ['Archivist', 'Overdue cards hit +2. One heart less.', '#ffd36e', () => pool().filter((c) => stars(c) >= 3).length >= 15, '15 species at 3★'],
    echo: ['Echo-walker', 'A recall after a miss strikes for 2. One heart less.', '#c9b8ff', () => (L().echoesRested || 0) >= 8, 'lay 8 echoes to rest'],
    free: ['Free-diver', 'No lantern. A won bet deals +4.', '#ffb791', () => (L().betsWon || 0) >= 25, 'win 25 bets on graded recalls'],
  };
  const diver = () => run()?.diver || 'pilot';
  const isDiver = (k) => diver() === k;

  // WORKFLOWS (wow phases): a zone guardian is a real task in steps. a chain only appears when every step is
  // a card in your deck. any of the spellings per step counts
  const CHAINS = [
    ['Commit a feature', [['git switch -c feature', 'git checkout -b feature'], ['git add .', 'git add -A', 'git add notes.txt'], ['git commit -m "first commit"', 'git commit -am "fix typo"']]],
    ['Resolve a merge', [['git merge feature'], ['git status', 'git diff'], ['git add notes.txt', 'git add .'], ['git merge --continue']]],
    ['A tmux session', [['tmux new -s work', 'tmux new-session -s work'], ['<C-b>%', '<C-b>"'], ['<C-b>d'], ['tmux attach -t work', 'tmux a -t work']]],
    ['Tidy a project', [['mkdir demo', 'mkdir -p src/utils'], ['touch notes.txt'], ['cp notes.txt backup.txt'], ['rm notes.txt']]],
    ['Read the logs', [['tail -f app.log', 'tail -n 50 app.log', 'less app.log'], ['grep error app.log', 'grep -i error app.log'], ['grep -c error app.log', 'wc -l app.log']]],
    ['Is it online', [['ping -c 4 example.com', 'ping -c 3 1.1.1.1'], ['dig example.com', 'dig example.org'], ['curl -I https://example.com', 'curl -i https://example.org']]],
  ];
  function chainFor() {
    const all = pool(),
      byKeys = new Map(all.map((c) => [c.keys, c]));
    const ok = CHAINS.map(([name, steps]) => [name, steps.map((opts) => opts.map((k) => byKeys.get(k)).find(Boolean))]).filter(([, cs]) => cs.every((c) => c && !needsTeach(c)));
    if (!ok.length) return null;
    const [name, cs] = pick(ok);
    return { name, ids: cs.map((c) => c.id) };
  }

  // LUMINOUS (runescape): a rare glow, only on a clean recall of a due card you know well
  const isLum = (c) => !!(L().lum || {})[c.id];
  function rollLuminous(c) {
    if (isLum(c) || stars(c) < 4 || Math.random() >= 1 / 64) return;
    (L().lum ||= {})[c.id] = 1;
    later(() => {
      flashText('Luminous  ·  ' + txt(c) + ' glows for good', 'gold');
      snd.lum();
    }, 700);
  }

  /* ------------------------------------------------------------------ sound: the descent's */
  const rootHz = () => {
    const R = run();
    const tr = [0, 3, -2, 5, -5, 2, -3][(R ? zoneOf(R.floor).i : 0) % 7];
    return 330 * Math.pow(2, tr / 12);
  };
  // Follow the band's harmony without delaying input to the next beat.
  function strikeChord() {
    const now = typeof Belle !== 'undefined' && Belle.chord();
    if (now) return { r: grMtof(60 + now[0] % 12), third: 2 ** ((now[1] - now[0]) / 12), step: 0.15 };
    if (typeof GR === 'undefined' || !GR.on) return { r: rootHz(), third: 1.25, step: 0.125 };
    const { chords, bpm } = grStyle();
    // GR.step points to the next sixteenth to be scheduled.
    const [root, third] = chords[Math.floor(((GR.step || 64) - 1) / 16)];
    return { r: grMtof(60 + root % 12), third: 2 ** ((third - root) / 12), step: 15 / (bpm + (GR.boss ? 12 : 0)) };
  }
  // The rising pitch swells during flight, then cuts out just before contact.
  function flightSound(r, power, charged) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.09, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(r / 2, t);
    o.frequency.exponentialRampToValueAtTime(charged ? r * 2 : r, t + 0.25);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.018 * HIT * power, t + 0.02);
    g.gain.linearRampToValueAtTime(0.032 * HIT * power, t + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.29);
  }
  // Everything a hit makes (flight, impact, bite) goes through this one fader, so the music stays in front.
  const HIT = 0.62;
  const hitTone = (f0, f1, dur, type, vol, delay) => tone(f0, f1, dur, type, vol * HIT, delay);
  const hitNoise = (dur, vol, hp) => noise(dur, vol * HIT, hp);
  const snd = {
    key(i) {
      try {
        const { r, third } = strikeChord();
        const note = r * [1, 9 / 8, third, 1.5, 2, 1.5, third, 9 / 8][(i - 1) % 8];
        tone(note, note * 1.04, 0.16, 'sine', 0.028);
        tone(note * 2, 0, 0.055, 'triangle', 0.009);
      } catch {}
    },
    flare() {
      try {
        tone(1800, 2600, 0.18, 'sine', 0.045);
        tone(2600, 1300, 0.25, 'triangle', 0.025, 0.05);
      } catch {}
    },
    primed() {
      try {
        const { r } = strikeChord();
        tone(r, 0, 0.34, 'triangle', 0.036);
        tone(r * 1.5, 0, 0.64, 'sine', 0.042, 0.13);
        tone(r * 3, 0, 0.36, 'sine', 0.012, 0.13);
      } catch {}
    },
    launch(power, charged) {
      try {
        const { r } = strikeChord();
        hitTone(r, r / 2, 0.13, 'sine', 0.052 * power);
        if (charged) hitTone(r * 1.5, r * 3, 0.22, 'triangle', 0.027, 0.09);
        flightSound(r, power, charged);
      } catch {}
    },
    contact(power, combo, sure, surge, charged) {
      try {
        const { r } = strikeChord();
        const gain = Math.min(power, 1.5);
        hitTone(160, 43, 0.24, 'sine', 0.11 * gain);
        hitNoise(0.07, 0.032 * gain, 1450);
        hitTone(r, 0, 0.38, 'triangle', 0.046 * gain);
        if (combo >= 3 || surge) hitTone(r * (surge ? 3 : 2), 0, 0.4, 'sine', 0.027, 0.04);
        if (sure) hitTone(r * 4, 0, 0.52, 'sine', 0.025, 0.085);
        if (charged) {
          // A second, deeper impact answers the two notes heard when primed.
          hitTone(86, 45, 0.48, 'sine', 0.13, 0.095);
          hitTone(r * 1.5, 0, 0.5, 'triangle', 0.04, 0.095);
          hitTone(r * 2, 0, 0.75, 'sine', 0.036, 0.21);
        }
      } catch {}
    },
    bite() {
      try {
        hitNoise(0.18, 0.12, 300);
        hitTone(120, 60, 0.2, 'sine', 0.12);
        hitTone(110, 45, 0.4, 'sawtooth', 0.05);
      } catch {}
    },
    call(v) {
      try {
        const note = rootHz() * [1.5, 2, 1.25, 3, .5, 1][v];
        tone(note, note * 1.5, .28, 'sine', .05);
        tone(note * 1.5, note * 1.25, .48, 'sine', .04, .14);
        tone(note * 3, note * 2.5, .17, 'triangle', .012, .15);
      } catch {}
    },
    wrong() {
      try {
        tone(880, 290, 0.18, 'triangle', 0.035);
        tone(220, 95, 0.34, 'sine', 0.07, 0.04);
      } catch {}
    },
    start() {
      try {
        tone(140, 45, 0.35, 'sine', 0.2);
        noise(0.15, 0.08, 1200);
        tone(rootHz() / 2, rootHz(), 0.4, 'sawtooth', 0.035, 0.05);
      } catch {}
    },
    collect() {
      try {
        const { r } = strikeChord();
        tone(r * 3, 0, 0.12, 'triangle', 0.023);
        tone(r * 4, 0, 0.32, 'sine', 0.028, 0.055);
      } catch {}
    },
    victory(boss = false) {
      try {
        const { r, third, step } = strikeChord();
        const notes = boss ? [1, third, 1.5, 3, 2] : [1.5, third, 2];
        notes.forEach((n, i) => tone(r * n, 0, i === notes.length - 1 ? 0.8 : 0.3, 'triangle', 0.05, step * (i + 1)));
        tone(r / 2, 0, 0.8, 'sine', 0.072, step * notes.length);
        if (boss) tone(r * 3, 0, 0.85, 'sine', 0.024, step * notes.length);
      } catch {}
    },
    loss() {
      try {
        const r = rootHz();
        [7, 4, 0, -5].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.16, 'square', 0.05, i * 0.16));
      } catch {}
    },
    announce(lv) {
      try {
        const { r, third } = strikeChord();
        [third, 1.5, 2].slice(0, Math.ceil(lv / 2)).forEach((n, i) => tone(r * n, 0, 0.29, 'sine', 0.024, 0.10 + i * 0.05));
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
    // Level-ups and the victory cadence can land together.
    ding(big) {
      try {
        const { r, third } = strikeChord();
        tone(r * 2, 0, 0.5, 'triangle', 0.04);
        tone(r * 3, 0, 0.7, 'triangle', 0.03, 0.09);
        tone(r * 4, 0, 1, 'sine', 0.015, 0.18);
        if (big) [1, 9 / 8, third, 1.5, 2].forEach((n, i) => tone(r * 2 * n, 0, 0.2, 'triangle', 0.025, 0.3 + i * 0.05));
      } catch {}
    },
    lum() {
      try {
        const r = rootHz();
        tone(r * 4 * Math.pow(2, 9 / 12), 0, 0.9, 'sine', 0.02);
        tone(r * 8, 0, 1.1, 'sine', 0.015, 0.15);
      } catch {}
    },
    warn() {
      try {
        tone(rootHz() / 4, rootHz() / 2, 0.8, 'sawtooth', 0.03);
      } catch {}
    },
    stagger() {
      try {
        const r = rootHz();
        [0, 7, 12, 19].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.25, 'square', 0.035, i * 0.05));
        noise(0.3, 0.05, 2500);
      } catch {}
    },
    phase() {
      try {
        const r = rootHz();
        tone(90, 40, 0.6, 'sine', 0.12);
        noise(0.4, 0.06, 400);
        [0, 7, 12].forEach((s) => tone((r / 2) * Math.pow(2, s / 12), 0, 0.5, 'square', 0.035, 0.35));
      } catch {}
    },
    ready() {
      try {
        const r = rootHz();
        tone(r * 2, r * 3, 0.4, 'sine', 0.035);
        tone(r * 3, 0, 0.6, 'triangle', 0.025, 0.2);
      } catch {}
    },
    bloomIn() {
      try {
        const r = rootHz();
        [0, 7, 12, 16, 19, 24].forEach((s, i) => tone(r * Math.pow(2, s / 12), 0, 0.22, 'triangle', 0.04, i * 0.07));
        tone(r / 2, r, 1.4, 'sine', 0.05);
        tone(r * 1.5, 0, 1.4, 'sine', 0.025, 0.1);
        noise(0.8, 0.035, 6000);
      } catch {}
    },
    bloomOut() {
      try {
        tone(rootHz(), rootHz() / 2, 0.9, 'sine', 0.05);
        noise(0.5, 0.03, 800);
      } catch {}
    },
  };
  const ANNOUNCE = [[2, 'Double'], [3, 'Triple'], [4, 'Quadra'], [5, 'Penta'], [6, 'Rampage'], [8, 'Unstoppable'], [10, 'Dominating'], [12, 'Godlike'], [15, 'Legendary']];
  // THE MUSIC, all of it. One song per floor, the same on the map and in its fights: it begins with the base,
  // every beaten diver adds one sound, and the guardian gets the whole song. The next floor begins another one.
  // Call it whenever something changed; it works out what should play from the run alone.
  const DIVERS_PER_FLOOR = 5, CALM_PER_FLOOR = 5, LOOT_PER_FLOOR = 3;
  const diversLeft = (R) => diversOf(R).filter((r) => !r.d).length;
  const sealText = (n) => 'The guardian sleeps  ·  ' + n + (n === 1 ? ' diver' : ' divers') + ' to beat first';
  const diversOf = (R) => Object.values(R.map?.rooms || {}).filter((r) => r.t === 'fight');
  function music() {
    const R = run(), fighting = mode === 'fight';
    if (!fighting && mode !== 'map' && mode !== 'training') return silence();
    if (typeof Belle !== 'undefined' && Belle.on()) {
      if (!R) return Belle.play(0, 1);
      if (R.tune?.floor !== R.floor) {
        R.tune = { floor: R.floor, id: Belle.another(L().lastTune) };
        L().lastTune = R.tune.id;
      }
      const guardian = (fighting && R.foe?.boss) || Object.values(R.map?.rooms || {}).some((r) => r.t === 'boss' && r.d);
      return Belle.play(R.tune.id, guardian ? Belle.SOUNDS : 1 + diversOf(R).filter((r) => r.d).length);
    }
    // the classic band: a style per zone, and players that follow your streak
    if (!R) return grooveStart('surf', false);
    const z = zoneOf(R.floor);
    grooveStart(z.style, fighting && !!R.foe?.boss, { tr: [0, 3, -2, 5, -5, 2, -3][z.i % 7], bpm: Math.min(18, z.i * 2) });
    grooveSet(fighting ? 1 + Math.min(4, R.combo || 0) : 1);
  }
  function silence() {
    if (typeof Belle !== 'undefined') Belle.stop();
    grooveStop();
  }

  /* ------------------------------------------------------------------ the run */
  function starterCards(cards) {
    const C = gmState(), waiting = C.pending.map(gmCard).filter(c => valid(c) && !C.intro.includes(c.id));
    return gmDayBlock() ? [] : waiting.concat(gmNextNew(GM_DECKS.length).filter(valid).slice(0, gmNewRoom()))
      .slice(0, Math.min(gmDayStartLeft(), GM_DECKS.length - cards));
  }
  function start() {
    const S = L();
    ended = false;
    if (run()) return resume();
    const dv = DIVERS[S.diver] ? S.diver : 'pilot';
    if (!DIVERS[dv][3]()) return flashText('That diver still sleeps. Use ← or → to choose another.');
    const n = pool().length;
    if (n < 3) {
      const first = starterCards(n);
      if (n + first.length < 3) {
        toast('A dive needs 3 active commands. Resume paused cards or come back when new cards open.');
        return;
      }
      gmRunAddCards(null, first);
    }
    const max = HEARTS - (dv === 'archivist' || dv === 'echo' ? 1 : 0);
    const rested = restedNow();
    S.run = { floor: 1, light: max, max, pearls: 0, sonar: gear('kit') ? 2 : 0, relics: [], combo: 0, best: 0, picks: 0, recent: [], revenge: [], cleared: 0, seed: Date.now() % 100000,
      stats: { clean: 0, helped: 0, missed: 0, surge: 0, rooms: 0, kills: 0, learned: [], miss: [], cards: 0 }, charm: gear('moon') };
    Object.assign(S.run, { hearts: true, suit: !!(gear('suit') || S.boon === 'light') });
    live = true;
    S.run.goal = pool().map((c) => c.id);   // what you have to answer to win
    S.run.done = {};
    Object.assign(S.run, { diver: dv, current: currentId(), rested, rested0: rested, hard: !!S.hard && hardOpen(), nets: WD ? WD.NETS : 0, active: ACTIVE0, itemsSeen: [] });
    if (S.training?.shield) {
      S.run.cover = 1;   // earned in a mission
      delete S.training.shield;
    }
    if (S.training?.banked) {
      S.run.sonar += S.training.banked;
      S.training.banked = 0;
    }
    if (gear('lamp')) gain(rollRelic(null));
    if (S.boon && RELICS[S.boon]) gain(S.boon);
    S.boon = null;
    diveDay();
    S.run.echoes = (S.haunt || []).map((id) => ({ id, f: 0 }));
    S.haunt = [];
    S.runs++;
    gmDayRec().runs++;
    stage?.dive(0.55);
    snd.dive();
    newFloor(true);
  }
  function newFloor(first) {
    const R = run();
    R.map = genMap(R);
    R.lastRoom = null;
    R.cleared = 0;
    R.foe = null;
    Q = null;
    if (!first && !R.hearts) R.light = Math.min(R.max, R.light + 2);
    BN?.ensure(R, bHost);
    mode = 'map';
    save();
    paint();
    music();
    if (!first) later(openEvolve, 700);
    // deeper than ever: the new floor is the reward
    if (!first && R.hearts && R.floor > (L().bestFloor || 0)) later(() => {
      flashText('Floor ' + R.floor + '  ·  deeper than ever', 'gold');
      stage?.ring(1.6, '#ffd36e', true);
      sfx('level');
    }, 1500);
  }
  function rollRelic(tier) {
    const R = run();
    const keys = Object.keys(RELICS).filter((k) => (STACK.has(k) || !R.relics.includes(k)) && !(R.itemsSeen || []).includes(k) && (!tier || RELICS[k][3] === tier));
    if (!keys.length) return 'lure';
    return keys[gmPickW(keys, (k) => RAR_W[RELICS[k][3]] * (tier === 'good' ? 1 : 1))];
  }
  function gain(k) {
    const R = run();
    R.relics.push(k);
    if (!(R.itemsSeen ||= []).includes(k)) R.itemsSeen.push(k);
    found(k);
    IM?.gain(k, R);
    RX('gain', k);
    if (k === 'lure' && R.hearts) heartSure();
    else if (k === 'lure') {
      R.max += 3;
      R.light = Math.min(R.max, R.light + 3);
    }
    return k;
  }
  function pearls(n) {
    const R = run();
    n = Math.round(n * (R.hard && n > 0 ? 2 : 1));
    R.pearls += n;
    return n;
  }
  // light comes back for sure; a heart only with luck (p: the chance, a small one if left out)
  function heal(n, p = 0.05) {
    const R = run();
    if (R.hearts) return Math.random() < p + (IM?.luckOf?.(R) || 0) * 0.02 ? heartSure() : 0;
    const before = R.light;
    R.light = Math.min(R.max, R.light + n);
    return R.light - before;
  }
  // guard takes light off every bite, never below 1; the Abyss Mark adds one
  const biteCost = n => H() ? 1 : Math.max(1, n + (IM ? IM.bitePlus(run()) : 0) - ST().guard);
  // BOUNTIES (64-lumen-bounties.js, optional): three goals per zone, the dive score, lamp colours
  const BN = typeof LumenBounties === 'object' ? LumenBounties : null;
  const bHost = {
    el: (...a) => el(...a), ico, micro, btn, state: () => L(), save: () => save(), ui: () => ui, flash: (s, c) => flashText(s, c),
    pearls: n => pearls(n), heal: n => heal(n, 0.4), relic: () => RELICS[gain(rollRelic('rare'))][0],
    fx: () => { snd.relic('epic'); stage?.ring(1.4, '#ffd36e', true); if (ui) { refreshWallet(run()); refreshPlate(); } },
    subjects: () => subjectsOf(pool()).map(d => ({ deck: d, name: TOPIC[d], lv: lvOf((L().sxp || {})[d] || 0) })),
    due: () => pool().filter(c => !unseen(c) && gmReady(c) >= 1).length, learning: () => pool().filter(c => gmLrnOf(c.id)).length,
    diverName: d => DIVERS[d]?.[0],
  };
  const bounty = (ev, d) => BN && run() && BN.note(run(), ev, d, bHost);
  const openBounties = () => BN && !overlay && !busy && sheet('bounties', (card, close) => BN.board(card, close, run(), bHost, () => { closeSheet(() => {}); paint(); openBounties(); }));
  // Hardcore: one wrong answer on a card you already know ends the dive. "Known" means it finished its
  // learning steps, so new and learning cards stay safe to try. An honest "I don't know" (reveal, lantern)
  // costs light instead: the mode trains you not to guess. Unlocks once you reach floor HARD_FLOOR.
  const HARD_FLOOR = 4;
  const hardOpen = () => !!L().hardFree || (L().bestFloor || 0) >= HARD_FLOOR;
  const isHard = () => !!run()?.hard;
  const knownCard = c => !!gmMem(c.id)?.n && !gmLrnOf(c.id) && !unseen(c);
  // one wrong, missing or extra character in a longer answer is a slip of the hand, not of memory
  function slip(typed, want) {
    const a = norm(typed), b = norm(want);
    if (b.length < 4 || Math.abs(a.length - b.length) > 1 || a === b) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    const rest = (x, y) => x.slice(i + y);
    return rest(a, 1) === rest(b, 1) || rest(a, 0) === rest(b, 1) || rest(a, 1) === rest(b, 0);
  }
  // HEARTS: a dive has at most five. One rule in a fight: a right answer hits the creature, a wrong one lets it
  // hit you and takes one heart. Nothing else there ever costs a heart: no clock, no moves of its own.
  // (runs without R.hearts are the old game of light; only the older tests still play it.)
  const HEARTS = 5;
  const H = () => !!run()?.hearts;
  const lt = (n) => H() ? (n === 1 ? '1 heart' : n + ' hearts') : n + ' light';
  // a wrong answer (or a reveal) always costs a heart, whatever the card. Only a shield can take the hit, and you
  // see the shields you have next to your hearts.
  function heartMiss(foe, o) {
    const R = run(), toll = Math.min(R.pearls, tollOf(foe)), free = freeMiss(foe, o);
    if (toll) R.pearls -= toll;
    const tail = toll ? '  ·  −' + toll + (toll === 1 ? ' pearl' : ' pearls') : '';
    if (free) { flashText(free + tail, 'gold'); return false; }
    flashText(foe.name + ' hits you  ·  −1 heart' + tail, 'bad');
    return hurt(1);
  }
  // shields: some are used up for good (the suit, an item you used), the others grow back on the next floor
  const floorShields = () => ST().guard + (has('scales') ? 1 : 0) + (typeof LumenRelics === 'object' && LumenRelics.setLevel?.('guard') ? 1 : 0);
  const shieldsUsed = (R) => (R.guarded?.floor === R.floor ? R.guarded.n : 0);
  const shieldsOf = (R) => (R.suit ? 1 : 0) + (R.cover || 0) + Math.max(0, floorShields() - shieldsUsed(R));
  function freeMiss(foe, o) {
    const R = run();
    if (o.bet && has('oracle') && !foe.oracleUsed) { foe.oracleUsed = true; return 'Oracle Pearl  ·  the lost bet is free'; }
    if (foe.boss && has('ink') && (foe.inkUsed || 0) < 2) { foe.inkUsed = (foe.inkUsed || 0) + 1; return 'Ink Sac  ·  the guardian misses you'; }
    if (R.guarded?.floor !== R.floor) R.guarded = { floor: R.floor, n: 0, bet: false };
    if (o.bet && has('hedge') && !R.guarded.bet) { R.guarded.bet = true; return 'Hermit hedge  ·  the lost bet is free'; }
    if (!shieldsOf(R)) return null;
    if (floorShields() > R.guarded.n) R.guarded.n++;
    else if (R.cover > 0) R.cover--;
    else R.suit = false;
    const left = shieldsOf(R);
    return 'Your shield breaks  ·  ' + (left ? left + ' left' : 'the next hit costs a heart');
  }
  // what makes a wrong answer dearer takes pearls
  const tollOf = (foe) => (foe.traits?.includes('venom') ? 2 : 0) + (foe.traits?.includes('swift') ? 1 : 0)
    + (EV?.biteExtra(run()) ? 3 : 0) + (has('kraken') ? 3 : 0) + (has('codex') ? 3 : 0);
  // a heart that is certain: bought, found, or the gift of an item
  function heartSure() {
    const R = run();
    if (R.light >= R.max) return 0;
    R.light++;
    return 1;
  }
  // a bite: returns true when the dive is over
  function hurt(n) {
    const R = run();
    if (R.hearts && R.suit) {
      R.suit = false;
      flashText('The suit takes the hit  ·  no heart lost', 'gold');
      return false;
    }
    n = biteCost(n);
    R.light -= n;
    const contact = stage?.hurt(Math.min(1.4, 0.5 + n * 0.18));
    if (contact) later(snd.bite, contact);
    else snd.bite();
    if (R.light > 0) return false;
    if (has('moon')) {
      R.relics.splice(R.relics.indexOf('moon'), 1);
      R.light = R.hearts ? 1 : Math.ceil(R.max / 2);
      flashText(R.hearts ? 'Moon jelly · one heart left' : 'Moon jelly · light restored');
      sfx('level');
      return false;
    }
    if (R.charm) {
      R.charm = false;
      R.light = R.hearts ? 1 : Math.ceil(R.max / 2);
      flashText(R.hearts ? 'Moon charm · one heart left' : 'Moon charm · light restored');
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
    // five rival divers on every floor, plus the rooms on the way that become kelp beds below
    // and as many quiet rooms, so that after a fight there is a little way to walk
    const beds = WD ? (f >= 3 ? 2 : 1) : 0, n = 1 + DIVERS_PER_FLOOR + beds + CALM_PER_FLOOR;
    for (let tries = 0; Object.keys(rooms).length < n && tries < 500; tries++) {
      const r = pick(Object.values(rooms)),
        [dx, dy] = pick(DIRS),
        x = r.x + dx,
        y = r.y + dy;
      if (free(x, y) && nb(x, y).length === 1) add(x, y);
    }
    // who lives where: the five divers never next door to each other or to the start, as far as the floor allows.
    // the rest is quiet water (some of it becomes kelp below)
    {
      const free0 = Object.values(rooms).filter((r) => r.t === 'fight'), next = (r, set) => nb(r.x, r.y).some((o) => set.has(o));
      let best = new Set();
      const door = new Set([rooms[mk(sx, sy)]]);
      for (let tries = 0; tries < 400 && best.size < DIVERS_PER_FLOOR; tries++) {
        const set = new Set(), order = shuffle(free0.slice());
        if (tries < 100) order.sort((a, b) => next(a, door) - next(b, door));   // first try it with a quiet start
        for (const r of order) {
          if (set.size < DIVERS_PER_FLOOR && !next(r, set)) set.add(r);
        }
        if (set.size > best.size) best = set;
      }
      for (const r of shuffle(free0.slice())) if (best.size < DIVERS_PER_FLOOR) best.add(r);
      for (const r of free0) if (!best.has(r)) r.t = 'calm';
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
        if (r.t !== 'fight' && r.t !== 'start' && r.t !== 'calm') continue;
        for (const [dx, dy] of DIRS) {
          const x = r.x + dx,
            y = r.y + dy;
          if (free(x, y) && nb(x, y).length === 1) c.push([x, y]);
        }
      }
      return c.length ? pick(c) : null;
    };
    // the guardian: a dead end behind the farthest room
    const far = Object.values(rooms).filter((r) => r.t !== 'start').sort((a, b) => dist[mk(b.x, b.y)] - dist[mk(a.x, a.y)]);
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
    const special = IM ? ['treasure', 'wreck'] : ['wreck'];
    // echoes of earlier misses (this dive, or haunting from the last one) return as ghost rooms
    const echoes = (R.echoes || []).filter((x) => x.f < f && valid(gmCard(x.id))).slice(0, 2);
    for (const x of echoes) special.push('echo:' + x.id);
    if (f >= 2 || Math.random() < 0.5) special.push('shop');
    if (Math.random() < 0.55) special.push('pocket');
    // an elite shoal from floor 4: two or three creatures, back to back
    if (f >= 4) special.push('shoal');
    const sp = newSpecies();
    if (sp) special.push('discover');
    // event rooms (64-lumen-events.js): trials, altars, vaults, rapids, drift logs, by depth
    if (EV) special.push(...EV.place(R));
    for (const t0 of special) {
      const d = deadEnd();
      if (!d) continue;
      const [t] = t0.split(':', 1);
      const r = add(d[0], d[1], t);
      if (t === 'discover') r.card = sp.id;
      if (t === 'echo') {
        // The entire card id follows the prefix, including colons in the id and code.
        const id = t0.slice('echo:'.length);
        r.card = id;
        // Keep unresolved echoes through a skipped floor or a guided answer.
      }
    }
    // kelp beds: one or two on the way (you have to cross them), one off to the side
    if (WD) {
      const ways = shuffle(Object.values(rooms).filter(r => r.t === 'calm' && nb(r.x, r.y).length >= 2));
      for (const r of ways.concat(shuffle(Object.values(rooms).filter(r => r.t === 'calm' && !ways.includes(r)))).slice(0, beds)) r.t = 'kelp';
      const d = deadEnd();
      if (d) add(d[0], d[1], 'kelp');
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
    // items on pedestals: the treasure room, the hermit (two, with a price) and the grotto
    if (IM)
      for (const r of Object.values(rooms)) {
        const pool = { treasure: 'treasure', shop: 'shop', secret: 'secret' }[r.t];
        if (!pool) continue;
        r.pedestals = [];
        for (let i = 0; i < (r.t === 'shop' ? 2 : 1); i++) {
          const id = IM.roll(pool, R);
          if (id) r.pedestals.push(r.t === 'shop' ? { id, price: IM.priceOf(IM.get(id), f) } : { id });
        }
      }
    return { rooms, at: mk(sx, sy), cur: mk(sx, sy), ping: false, pinged: [] };
  }
  const room = (M, k) => M.rooms[k];
  const nbOf = (M, r) => DIRS.map(([dx, dy]) => M.rooms[mk(r.x + dx, r.y + dy)]).filter((o) => o && !o.hidden);
  const reach = (M, r) => !!r && !r.hidden && (r.v || nbOf(M, r).some(o => o.v));
  const seen = (M, r) => !!r && (reach(M, r) || r.t === 'kelp' || has('eye') || (!r.hidden && (gear('chart') || (has('compass') && (r.t === 'boss' || r.t === 'treasure')))));
  function goRoom(key) {
    const R = run(),
      M = R.map,
      r = M.rooms[key];
    if (!r || busy) return;
    if (r.t === 'boss' && !r.d && R.hearts && diversLeft(R)) {
      nope();
      return flashText(sealText(diversLeft(R)));
    }
    if (LW && LW.shut(M.world?.props).includes(key)) {
      nope();
      return flashText('A boulder blocks the way  ·  open it in the reef view (Tab)');
    }
    if (!reach(M, r)) {
      nope();
      return;
    }
    snd.move();
    if (r.t === 'kelp' && WD) return kelp(key);
    // the chart has no walking: the guardian's item first, then the hole
    if (r.t === 'boss' && r.d && R.descend && !worldOn()) {
      M.at = M.cur = key;
      const p = r.pedestals?.[0];
      collectDrops(key);
      if (p && !p.got && !p.swapped && takeItem(key, 0)) return;
      return descend();
    }
    if (key === M.at && r.t !== 'shop' && (r.d || r.t === 'start')) return;
    if (!r.d && (r.t === 'fight' || r.t === 'boss' || r.t === 'echo' || r.t === 'shoal')) {
      M.cur = key;
      if (r.t === 'shoal') return shoal(key);
      if (r.t === 'fight') return rival(key);
      fight(key, r.t === 'boss', r.t === 'echo' ? r.card : null);
      return;
    }
    if (!r.d && (!r.v || r.quiz) && ['shop', 'wreck', 'secret', 'discover', 'pocket'].includes(r.t)) {
      M.cur = key;
      return roomQuiz(r, key);
    }
    if (r.t === 'calm') {
      M.at = M.cur = key;
      r.v = r.d = true;
      save();
      return paint();
    }
    arrive(key);
  }
  // a kelp bed: crossing it may start an encounter, Enter inside searches it
  function kelp(key) {
    const R = run(),
      M = R.map,
      r = M.rooms[key];
    const searching = M.at === key && r.v;
    M.at = M.cur = key;
    r.v = true;
    const hit = WD.rustle(r, searching);
    save();
    if (!hit) {
      paint();
      flashText(r.left > 0 ? (searching ? 'Only kelp  ·  Enter searches again' : 'The kelp sways  ·  Enter searches it') : 'This bed is quiet now');
      if (!L().seen?.tip_kelp) tip('kelp', 'Wild creatures hide in kelp beds. Weaken one, press ↑ to throw a net, then recall the command clean to catch it.');
      return;
    }
    busy = true;
    paint();
    snd.warn();
    let wipe = null;
    if (ui) {
      $('.lm-room[data-k="' + key + '"]', ui)?.classList.add('rustle');
      wipe = el('div', 'lm-wildwipe');
      wipe.setAttribute('aria-hidden', 'true');
      ui.append(wipe);
    }
    later(() => {
      wipe?.remove();
      busy = false;
      fight(key, false, null, null, true);
    }, 950);
  }
  function arrive(key) {
    const M = run().map, r = M.rooms[key];
    M.at = M.cur = key;
    const first = !r.v;
    r.v = true;
    if (r.t === 'shop' && worldOn() && r.pedestals && !r.met) {
      flashText('The hermit  ·  walk onto an item, Enter buys it  ·  Enter at the crab trades supplies');
    }
    if (r.t === 'treasure' && !r.d && worldOn()) flashText('Treasure room  ·  walk onto the pedestal');
    if (r.t === 'wreck' && !r.d) openWreck(r);
    else if (r.t === 'shop' && !(worldOn() && r.pedestals && !r.met)) openShop(r);
    else if (r.t === 'discover' && !r.d) openDiscover(r);
    else if (r.t === 'secret' && !r.d) openSecret(r);
    // the chart has no pedestals to walk onto: the item is taken as you arrive
    if (r.t === 'shop') r.met = true;
    if (!worldOn() && r.pedestals && r.t !== 'shop' && (r.t === 'treasure' || r.t === 'secret') && !r.pedestals[0].got && !r.pedestals[0].swapped) takeItem(key, 0);
    if (!worldOn()) collectDrops(key);
    if (first) save();
    paint();
    if (EV?.owns(r.t) && !r.d && !overlay) EV.open(r, key);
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
    save();
    paint();
    flashText('Only rock');
  }
  function nope() {
    const b = ui && $('.lm-room.cur', ui);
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

  /* ------------------------------------------------------------------ guardians, bloom */
  // a guardian's signature move: [name, how to counter it (on its plate), the first-time tip]
  const MOVES = {
    crush: ['Tidal crush', 'Two clean answers before it lands stagger it', 'A guardian announces its move. Tidal crush hits twice as hard, unless two clean answers stagger it first.'],
    veil: ['Ink veil', 'The lantern is sealed · clean answers +1 pearl', 'Ink veil seals your lantern until it strikes. Every clean answer under it pays a pearl.'],
    mimic: ['Mimic', 'Your own miss comes back · recall it to parry', 'Mimic: the guardian attacks with a command you missed. Recall it clean and the strike is parried back.'],
  };
  function phaseBreak(foe) {
    const n = foe.chain.length;
    later(() => {
      showBanner('Phase ' + (foe.phase + 1) + ' of ' + n, foe.chainName);
      snd.phase();
      stage?.hurt(0.25);
      stage?.flash(0.4);
      stage?.ring(1.6, foe.color);
    }, 250);
  }
  // The same clean combo that raises strike damage powers Tidebreak.
  // Reading time and answer length have no bearing on the reward.
  const tideStep = () => has('fang') ? 2 : 3;
  const tideReady = R => (R.combo + 1) % tideStep() === 0;
  const canBreak = R => Q?.phase === 'ask' && !Q.lantern && tideReady(R);

  // the active item (the old Bloom slot, on the down arrow): clean answers charge it. Guided answers never do.
  function chargeBloom() {
    const R = run(), it = activeOf(R);
    if (R.bloomLeft > 0 || (R.bloom || 0) >= it.charge) return;
    R.bloom = (R.bloom || 0) + 1;
    if (R.bloom === it.charge) {
      later(() => {
        flashText(it.name + ' is ready  ·  press ↓', 'gold');
        snd.ready();
      }, 650);
    }
  }
  const activeReady = R => (R.bloom || 0) >= activeOf(R).charge && !(R.bloomLeft > 0);
  function startBloom() {
    const R = run();
    if (!Q || Q.phase !== 'ask' || !activeReady(R)) return;
    const it = activeOf(R), foe = R.foe;
    if (it.id !== ACTIVE0) {
      if (it.id === 'kelpwrap' && !(foe && catchable(foe))) return flashText('Kelp Wrap needs a wild creature');
      if (it.id === 'squidjet' && Q.net) return flashText('Put the net away first  ·  ↑');
      R.bloom = 0;
      snd.bloomIn();
      stage?.ring?.(1.1, '#9ffcef', true);
      flashText(it.name + '!', 'big');
      if (it.id === 'squidjet') {
        // the question is skipped: no grade, no miss, no turn
        foe.q = null;
        Q.phase = 'done';
        Q.result = 'Skipped  ·  not graded';
        busy = true;
        save();
        paint();
        return later(() => ask(), 450);
      }
      if (R.hearts && (it.id === 'flare' || it.id === 'anchor')) R.cover = (R.cover || 0) + 1;
      else if (it.id === 'flare') foe.charge = Math.min(foe.charge + foe.chargeMax, foe.chargeMax * 2);
      else if (it.id === 'anchor') foe.charge += 2;
      else if (it.id === 'kelpwrap') R.wrap = true;
      else if (it.id === 'pearlbomb') {
        const before = foe.hp;
        foe.hp = Math.max(foe.hp - (6 + Math.floor(R.floor / 3)), Math.min(before, (!foe.pack || foe.pack.n === foe.pack.total) ? roomLeft(foe) : 0));
        if (before > foe.hp) flashDamage(before - foe.hp);
        if (foe.hp <= 0) { save(); return win(); }
      }
      save();
      paint();
      return;
    }
    R.bloom = 0;
    R.bloomLeft = 3;
    snd.bloomIn();
    stage?.bloom(true);
    grooveSet(5);
    save();
    paint();
    flashText('Bloom', 'big');
  }
  function endBloom(fizzle) {
    const R = run();
    R.bloomLeft = 0;
    stage?.bloom(false);
    if (fizzle) snd.bloomOut();
  }

  /* ------------------------------------------------------------------ fights */
  const isTaught = (c) => !!L().taught?.[c.id];
  const needsTeach = (c) => unseen(c) && !isTaught(c);
  // a rival diver holds the room: a party of 3 (4 from floor 7), sent out one after another like a
  // trainer battle. Each creature is its own species and level; the room's health is shared out.
  const rivalOf = (R, key) => TRAINERS[Math.floor(LW ? LW.hash(R.seed || 1, key.length, key.charCodeAt(0), key.charCodeAt(key.length - 1)) * TRAINERS.length : 0) % TRAINERS.length];
  function rival(key) {
    const R = run();
    if (!pool().length) return noCards();
    const T = rivalOf(R, key);
    fight(key, false, null, { affix: 'rival', rival: T[0], lines: [T[1], T[3]], total: R.floor >= 7 ? 4 : 3, n: 1, clean: true });
  }
  // a shoal: kindred (one family of look-alike commands) or haunted (your misses lead each creature)
  function shoal(key) {
    const R = run(),
      all = pool();
    if (!all.length) return noCards();
    const misses = [...new Set((R.stats.miss || []).concat((R.echoes || []).map((x) => x.id)))].filter((id) => all.some((c) => c.id === id));
    const fams = {};
    for (const c of all) (fams[c.deck + '|' + (c.cat || '')] ||= []).push(c);
    const big = Object.values(fams).filter((cs) => cs.length >= 4);
    let pack;
    if (misses.length >= 2 && (Math.random() < 0.4 || !big.length)) pack = { affix: 'haunted', ids: shuffle(misses).slice(0, 3) };
    else if (big.length) {
      const cs = pick(big);
      pack = { affix: 'kindred', kin: [cs[0].deck, cs[0].cat || null] };
    } else pack = { affix: 'kindred', kin: [pick(all).deck, null] };
    pack.total = R.floor >= 10 ? 3 : 2;
    pack.n = 1;
    pack.clean = true;
    fight(key, false, null, pack);
  }
  // the species a card wears: the one living in this room of the map when its type fits, else a pick from the floor's pool
  function speciesFor(f, v, key, pack) {
    const type = WD.LINES[v]?.type, used = pack?.used || [];
    // the creature you saw in the room leads its party: the species is only the card's skin
    const there = key && !/^trainer:/.test(key) && !used.length ? mapSpecies(f, key) : null;
    if (there && (there.type === type || BS.isHero(there.id))) return there;
    // a party never brings the same animal twice: first one of the card's type, then any
    for (const t of [type, null]) for (let i = 0; i < 24; i++) { const s = BS.pick(f, t); if (!used.includes(s.id)) return s; }
    return BS.pick(f, type);
  }
  // a small picture of a species: its rendered portrait, or the 3D animal of its line; dim: fainted
  function speciesThumb(id, px, dim = false) {
    const sh = id && BS?.get(id);
    if (!sh) return null;
    const o = BS.originalShape(id);
    const cv = monShape(o ? o[0] : BS.typeIx(sh), o ? o[1] : 1, px, false, id);
    if (cv && dim) cv.classList.add('dim');
    return cv;
  }
  // the creature that lives in a room of the map: its type is the voice of the creature the map shows, so both agree
  function mapSpecies(f, key) {
    const R = run(), W = BS && LW && R?.map?.world ? worldOf(R) : null, c = W?.rooms?.[key];
    if (!c) return null;
    const ck = R.seed + '|' + f + '|' + key + '|' + BS.atlas.state;
    if (msCache[ck]) return msCache[ck];
    const ix = Math.floor(LW.hash(W.seed, c.cx, c.cy, 5) * 6);
    // on the map only the rendered heroes stand in the rooms
    const type = WD?.LINES[ix]?.type || null, r = BS.hash(ck);
    return (msCache[ck] = BS.pickHero(type, r) || BS.pick(f, type, r));
  }
  const msCache = {};
  function fight(key, boss, echoId, pack, wild) {
    const R = run(),
      f = R.floor,
      z = zoneOf(f);
    if (pack && pack.affix === 'haunted') echoId = pack.ids[(pack.n - 1) % pack.ids.length];
    const echoCard = echoId && gmCard(echoId);
    const echo = valid(echoCard) && pool().some(c => c.id === echoId);
    const answers = pack?.n > 1 ? R.foe.answers || [] : [];
    const studied = pack?.n > 1 ? R.foe.studied || {} : {};
    // Keep a single starting point across every wave of the same shoal.
    const entry = pack?.n > 1 ? R.foe.entry : {
      clean: R.stats.clean, missed: R.stats.missed, helped: R.stats.helped,
      pearls: R.pearls, breaks: R.stats.tidebreaks || 0,
    };
    const first = echo ? echoCard : nextCard({ kin: pack?.kin, answers, studied });
    if (!first) return noCards();
    const deck = boss ? null : first.deck;
    const v = boss ? z.bossV : DECK_V[first.deck] ?? 0;
    // the creature's level sets its strength: the floor sets the level, each creature rolls around it
    const lvl = BS ? BS.levelFor(f, Math.random(), boss) : f, fe = BS ? BS.depthOf(lvl) : f;
    const late = Math.max(0, fe - 10);
    // the creature is the card: a card you know well grows into an elder of its species
    const st = boss ? 0 : stars(first);
    wild = !!(wild && WD && !boss && !pack && !echo);
    // the species is the card's skin: same subject type when the floor has one, deeper floors hold stronger tiers
    const spec = BS && !boss && WD ? speciesFor(f, v, key, pack) : null;
    if (pack && spec) (pack.used ||= []).push(spec.id);
    const wst = wild ? (spec ? spec.pos : WD.wildStage(f)) : 0;
    let hp = boss ? 20 + 2.6 * fe + late * 1.5 : (15 + fe + late * 0.5) * (0.85 + Math.random() * 0.3) * (0.9 + st * 0.05);
    if (echo) hp *= 0.7;
    if (wild) hp *= BS ? 0.6 : 0.55 + 0.1 * wst;
    if (pack) hp *= (pack.affix === 'rival' ? 1.6 : 1.25) / pack.total;
    if (has('siren')) hp *= 0.8;
    if (spec) hp *= spec.hp;
    hp = Math.max(3, Math.round(hp));
    const roll = Math.random();
    const nT = echo || pack || wild ? 0 : boss ? 1 + (f >= 6 ? 1 : 0) + (f >= 15 ? 1 : 0) : f <= 2 ? 0 : f <= 5 ? (roll < 0.4 ? 1 : 0) : f <= 9 ? (roll < 0.7 ? 1 : 0) : 2;
    const traits = spec ? (echo || pack || wild ? [] : spec.traits.slice()) : shuffle(Object.keys(TRAITS).slice()).slice(0, nT);
    let charge = boss ? (fe >= 10 ? 2 : 3) : fe <= 3 ? 4 : fe <= 9 ? 3 : 2;
    if (spec) charge = Math.max(1, charge + spec.charge);
    if (traits.includes('swift')) charge = Math.max(1, charge - 1);
    if (has('ink')) charge++;
    const dmg = 1 + Math.floor((fe - 1) / 4) + Math.floor(late / 3) + (boss ? 1 : 0) + (R.hard ? 1 : 0) + (EV ? EV.biteExtra(R) : 0) + (spec ? spec.bite : 0);
    const kind = spec ? spec.name : FOES[v].toLowerCase();
    const name = boss ? z.boss : wild ? 'Wild ' + (spec ? spec.name : WD.nameOf(v, wst)) : echo ? 'Echo of ' + (spec ? spec.name : 'a ' + kind) : (traits.length ? TRAITS[traits[0]][0] + ' ' : st >= 3 ? STAR_NAME[st] + ' ' : '') + kind;
    // a zone guardian (every third floor) can be a workflow in phases, the others have a signature move
    const chain = boss && f % 3 === 0 ? chainFor() : null;
    R.foe = { species: spec?.id || null, lvl, key, boss, lum: !boss && isLum(first), pack: pack || null, kin: pack?.kin || null, chain: chain ? chain.ids : null, chainName: chain?.name, phase: 0, move: null, counter: 0, echo: echo && !pack ? echoId : null, v, deck, name: sent(name), hp, max: hp, charge, chargeMax: charge, dmg, traits, color: boss ? '#ffd36e' : echo ? '#c9b8ff' : VO[v][3], q: { id: first.id, fresh: true }, scalesUsed: false, cleanN: 0, surged: false, rhythm: false };
    R.foe.answers = answers;
    R.foe.studied = studied;
    if (wild) {
      R.foe.wild = { sp: spec ? BS.typeIx(spec) : v, stage: wst, lvl: BS ? lvl : WD.wildLevel(f, wst, spec?.evo), card: first.id, species: spec?.id || null };
      WD.see(L(), R.foe.wild.sp, wst, spec?.id);
    }
    R.foe.entry = entry;
    if (pack?.n > 1) {
      R.foe.lanternUsed = pack.lanternUsed;
      R.foe.scalesUsed = pack.scalesUsed;
      R.foe.rhythm = pack.rhythm;
    }
    RX('start', R.foe);
    if (pack && pack.affix !== 'rival') R.foe.name = sent((pack.affix === 'haunted' ? 'Haunted ' : 'Kindred ') + kind);
    if (IX && !boss && !R.hearts) IX.init(R.foe, { floor: f, ink: has('ink') });
    mode = 'fight';
    save();
    snd.start();
    music();
    if (R.foe.chain) {
      R.foe.max = R.foe.hp = Math.max(R.foe.hp, chain.ids.length * 6);
      R.foe.lastStep = true;
      R.foe.q = { id: R.foe.chain[0], fresh: true };
    }
    startIntro(R.foe, WD?.partner(L()));
    ask(R.foe.chain ? gmCard(R.foe.chain[0]) : first, false);
    // with the message box the intro lines say it; the banners stay for a page without one
    if (intro) {
      if (wild && !L().seen?.tip_net) tip('net', 'A wild creature. The weaker it is, the better a net holds: press ↑, then answer clean. → swims away.');
    } else if (boss && chain) {
      showBanner(chain.name, 'Guardian of floor ' + f + '  ·  ' + chain.ids.length + ' phases');
    } else if (boss) showBanner(R.foe.name, 'Guardian of floor ' + f);
    else if (pack?.affix === 'rival') { if (pack.n === 1) showBanner(pack.rival, 'wants to fight  ·  ' + pack.total + ' creatures'); }
    else if (pack && pack.n === 1) showBanner(pack.affix === 'haunted' ? 'A haunted shoal' : 'A kindred shoal', pack.affix === 'haunted' ? 'Your misses lead the pack' : 'Commands that look alike. Tell them apart');
    else if (echo) showBanner('An echo returns', 'You missed this one');
    else if (wild) {
      showBanner(R.foe.name + (R.foe.lum ? ' ✦' : ''), 'Out of the kelp  ·  weaken it, then ↑ throws a net  ·  → swims away');
      if (!L().seen?.tip_net) tip('net', 'A wild creature. The weaker it is, the better a net holds: press ↑, then answer clean. → swims away for 1 light.');
    }
  }
  function noCards() {
    die('left');
    toast('No active cards left for a dive. Resume a paused card first.');
  }
  function chooseTactic(kind) {
    const foe = run()?.foe;
    if (busy || overlay || Q?.phase !== 'choose' || !foe?.choice) return;
    const card = LumenTactics.choose(foe, kind, pool());
    if (!card) delete foe.choice;
    root?.focus({ preventScroll: true });
    snd.move();
    ask(card);
  }
  // Resume the same card after reloading or pausing.
  function ask(c, resumed) {
    const R = run(),
      foe = R.foe;
    const all = pool();
    foe.answers ||= [];
    foe.studied ||= {};
    { const spent = spentOf(R, foe, all); foe.subjects = subjectsOf(all).filter(d => !spent.includes(d) || foe.answers.includes(d)); }
    // An old save may refer to a workflow step that has since been paused.
    if (foe.chain?.slice(foe.phase).some(id => !all.some(card => card.id === id))) foe.chain = null;
    if (foe.choice && (!TACTICS_ON || !Object.values(foe.choice).every(option => all.some(card => card.id === option.id)))) delete foe.choice;   // a saved choice from before is dropped
    const current = c || all.find(card => card.id === foe.q?.id);
    c = valid(current) ? current : foe.choice ? null : nextCard(foe, all);
    if (foe.choice) {
      Q = { phase: 'choose' };
      busy = false;
      save();
      paint();
      return;
    }
    c = gmDiveCard(c);
    if (!c) return noCards();
    if (foe.tactic && foe.tactic.id !== c.id) delete foe.tactic;
    movesOpen = false;
    const fresh = !resumed || foe.q?.fresh || foe.q?.id !== c.id;
    const phase = needsTeach(c) ? 'teach' : foe.q && foe.q.id === c.id && foe.q.phase === 'retype' ? 'retype' : 'ask';
    const rd = gmReady(c), m = gmMem(c.id), saved = fresh ? null : foe.q;
    const shown = saved?.shown || Date.now();
    Q = { c, text: txt(c), phase, typed: '', lantern: !!saved?.lantern, sure: false,
      tShown: performance.now() - Math.max(0, Date.now() - shown), t0: 0, pos: 0, hintAt: null,
      back: !!saved?.back || R.backId === c.id, emptyAt: 0, overdue: rd >= 1.5 && !!m && !m.lrn,
      due: rd >= 1 && !!m && !m.lrn, practice: !!m && rd < 1 };
    // a move picked from the menu applies to this card only while it is the one asked
    Q.move = foe.pickNow && foe.pickNow.deck === c.deck && foe.pickNow.cat === c.cat ? foe.pickNow : null;
    Q.notes = learningNotes(c);
    Q.clues = lanternLines(c, Q.notes);
    if (phase !== 'teach') {
      Q.v = !fresh && saved?.v != null ? saved.v : phase === 'ask' ? pickAsk(c) : 0;
      Q.ask = askAt(c, Q.v);
      if (Q.ask?.a) Q.text = txt(askAnswer(c, Q.ask));
      if (!Q.ask) Q.v = 0;
      // The card's own task is the lantern's first clue when the question is asked another way.
      else if (!solutionPattern(c).test(c.desc)) Q.clues = [sent(c.desc), ...Q.clues].slice(0, 4);
      if (fresh && Q.v) (L().asked ||= {})[c.id] = Q.v;
      else if (fresh) (L().asked ||= {})[c.id] = 0;
    }
    // A hunt can ask for the same skill in a new situation. Keep the
    // original card and answer, including its existing review deadline.
    if (foe.tactic?.kind === 'hunt' && m && phase === 'ask') {
      const step = LumenMissions.situation(all, c.id, txt(c), R.stats.rooms);
      if (step) {
        Q.situation = step;
        Q.ask = null;
        Q.text = txt(c);
        Q.v = 0;
        Q.notes = null;
        Q.clues = step.hint && !solutionPattern(c).test(step.hint) ? [step.hint] : [];
      }
    }
    if (phase === 'ask' && !Q.situation) LF()?.attach(Q, { foe, R, fresh, saved });
    R.backId = null;
    foe.q = { id: c.id, phase, shown, lantern: Q.lantern, back: Q.back, v: Q.v || 0 };
    if (Q.fmt) foe.q.f = Q.fmt;
    if (fresh) remember(c);
    busy = false;
    save();
    paint();
    if (fresh && canBreak(R)) snd.primed();
    if (phase === 'teach') tip('teach', 'Type the answer once while it is shown. Next time it comes from memory.');
    else if (phase === 'ask' && foe.move && !L().seen.tip_move) tip('move', MOVES[foe.move][2]);
    else if (canBreak(R) && !L().seen.tip_tide) tip('tide', 'Tidebreak is ready. Strike for one pearl or bet for two.');
    else if (phase === 'ask' && R.bloom >= activeOf(R).charge && !L().seen.tip_bloom) tip('bloom', 'Press ↓ to use your active item' + (activeOf(R).id === ACTIVE0 ? ': it doubles your next three clean strikes. A miss ends Bloom.' : ': ' + activeOf(R).desc + '.'));
    else if (phase === 'ask' && foe.intent && !L().seen?.tip_intent) tip('intent', 'The badge over the creature is its next move. A surge, a won bet or Bloom can counter it.');
    else if (phase === 'ask' && !R.hearts && !foe.intent && foe.charge <= 1) tip('charge', R.hard ? 'In hardcore only Bloom delays the next strike.' : R.floor <= 3 ? 'A clean recall delays the next strike.' : R.floor < 7 ? 'A fast, clean recall delays the next strike.' : 'A fast, clean recall delays the next strike once.');
    else if (phase === 'ask') tip('first', 'Type from memory, then press Enter to strike. Shift + Esc pauses at any time.');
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
  // with hearts a hint costs pearls (what you have, at most two), never a heart
  const lanternPearls = R => (has('echo') && !R.foe.lanternUsed) || has('codex') ? 0 : Math.min(R.pearls, 2 + (EV ? EV.lanternExtra(R) : 0));
  const lanternCost = R => {
    if (R.hearts) return 0;
    const base = R.light <= 1 || (has('echo') && !R.foe.lanternUsed) || has('codex') ? 0 : 1;
    // an altar's gloom: the lantern costs more, but never your last light
    return base && EV ? Math.max(1, Math.min(R.light - 1, base + EV.lanternExtra(R))) : base;
  };
  const betBonus = () => isDiver('free') ? 4 : cur('phosphor') ? 3 : 2;
  function lantern() {
    const R = run();
    if (!Q || Q.phase !== 'ask' || Q.lantern) return;
    if (Q.net) return flashText('The net needs an answer from memory  ·  ↑ puts it away');
    if (isDiver('free')) return flashText('The free-diver dives without a lantern');
    if (R.foe?.move === 'veil') return flashText('Ink veil  ·  the lantern is sealed');
    if (IX?.sealed(R.foe)) return flashText('Hexed  ·  the lantern is sealed');
    if (!Q.clues.length) return flashText('No extra clue for this card · nothing spent');
    RX('lantern', R);
    R.light -= lanternCost(R);
    if (R.hearts) R.pearls -= lanternPearls(R);
    R.foe.lanternUsed = true;
    Q.lantern = R.foe.q.lantern = true;
    bounty('lantern');
    snd.flare();
    stage?.sparkAt(0, '#ffd36e');
    save();
    paint();
  }
  function lanternLines(c, notes) {
    const answer = solutionPattern(c);
    const seen = new Set([c.desc, ...Object.values(notes || {})].filter(Boolean).map(sent));
    const lines = c.quiz ? [c.quiz.hint] : [...(c.parts || []).map(p => p[1]), c.w];
    return [...new Set(lines.filter(Boolean).map(sent))].filter(s => !seen.has(s) && !answer.test(s)).slice(0, 4);
  }
  function submit(sure) {
    const R = run(),
      foe = R.foe;
    if (!Q || Q.phase !== 'ask' || busy) return;
    const typed = Q.typed;
    const c = Q.c;
    if (!typed.trim()) {
      // a stray Enter does not cost a card: twice to see the answer
      if (Q.emptyAt && performance.now() - Q.emptyAt < 2200) return reveal();
      Q.emptyAt = performance.now();
      flashText('Enter again to reveal · counts as a miss' + (!R.hearts && R.floor >= 3 && R.light > 1 ? ' · −1 light' : ''));
      return;
    }
    sure = !!sure && !Q.lantern && foe.tactic?.kind !== 'brace' && !IX?.noBet(foe);
    const ok = correct(askAnswer(c, Q.ask), typed) || !!(Q.situation && LumenMissions.correct(Q.situation, typed));
    const fx = LF()?.resolve(Q, foe, ok, performance.now() - Q.tShown) || {};
    if (fx.cue) sure = false;
    if (Q.net && catchable(foe) && ok && !Q.lantern) return throwNet(typed);
    if (Q.net && catchable(foe)) {
      Q.net = false;
      R.nets = Math.max(0, (R.nets || 0) - 1);
      later(() => flashText('The net tears', 'bad'), 300);
    }
    const tactic = foe.tactic && LumenTactics.resolve(foe, c.id, ok ? Q.lantern ? 'helped' : 'clean' : 'wrong', R);
    R.stats.cards++;
    met(c, ok && !Q.lantern);
    Q.sure = !!sure;
    if (sure) R.stats.bets = (R.stats.bets || 0) + 1;
    if (ok) {
      const helped = Q.lantern;
      let healed0 = 0;
      const fire0 = (k, l) => typeof LumenRelics === 'object' && LumenRelics.fire?.(k, l);
      const charged = canBreak(R);
      if (tactic?.light) heal(tactic.light);
      if (tactic?.pearls) pearls(tactic.pearls);
      // a surge: recalled AND typed fast, measured from the moment the task appeared
      const ms = performance.now() - Q.tShown;
      const surge = !helped && ms <= (1200 + 150 * typed.length) * (IM ? IM.tempoMul(R) : has('slack') ? 1.25 : 1);
      let dmg = helped ? 2 : 3;
      if (sure && !helped) {
        dmg += betBonus();
        R.stats.betsWon = (R.stats.betsWon || 0) + 1;
      }
      if (!helped && isDiver('archivist') && Q.overdue) dmg += 2;
      if (!helped) {
        R.combo++;
        R.best = Math.max(R.best, R.combo);
        dmg += Math.min(4, Math.floor(R.combo / tideStep())) + ST().damage;
        if (surge) dmg++;
        R.stats.clean++;
        cardDone(c);
        foe.cleanN++;
        // clean recall dazzles the creature on the first floors; deeper only a surge does, and from
        // floor 7 only once until it strikes: a fast player can no longer hold it off for ever.
        // In hardcore nothing but Bloom holds it off.
        if (!foe.intent && !R.hard && !R.hearts && (R.floor <= 3 || (surge && (R.floor < 7 || !foe.dazed)))) {
          foe.charge = Math.min(foe.chargeMax + 1, foe.charge + 1);
          if (R.floor >= 7) foe.dazed = true;
        }
      } else R.stats.helped++;
      if (!helped && cur('overdue') && Q.overdue) dmg *= 2;
      // bloom: three answers at double strength, each clean one dazzles
      const bloomHit = R.bloomLeft > 0 && !helped;
      if (bloomHit) {
        dmg *= 2;
        foe.charge = Math.min(foe.chargeMax + 1, foe.charge + 1);
        R.bloomLeft--;
        if (!R.bloomLeft) endBloom(false);
      } else if (!helped && !(R.bloomLeft > 0)) chargeBloom();
      // a format that shows part of the answer hits softer; a speed round chain hits harder
      if (fx.cue) dmg = Math.max(1, dmg - 1);
      dmg += fx.bonus || 0;
      // a very fast unaided recall is a critical hit
      const crit = !!PB && (PB.isCrit({ ms, len: typed.length, helped, cue: !!fx.cue, slack: has('slack') }) || (!helped && !fx.cue && ST().luck > 0 && Math.random() < 0.03 * ST().luck));
      if (crit && has('leech')) { healed0 += heal(1); !R.hearts && fire0('leech', '+1 light'); }
      const says = [];
      // your partner joins the strike: its own subject, a weak spot, its final shape
      const pm = WD?.partner(L());
      if (pm && !helped) {
        const ally = WD.assist(pm, { deck: c.deck, foeSp: foe.boss ? null : foe.v, helped });
        dmg += ally.dmg;
        if (ally.edge && !foe.edgeSaid) {
          foe.edgeSaid = true;
          later(() => flashText(WD.monName(pm) + ' finds the weak spot  ·  +1', 'gold'), 280);
        }
        // a move from the menu: the partner uses it, and its card family adds one more damage
        if (Q.move && PB) {
          dmg += 1;
          says.unshift([WD.monName(pm) + ' used ' + Q.move.name + '!', '']);
        }
        // the type match-up is said on every strike
        const eff = PB && PB.effectiveness(pm.sp, foe.boss ? null : foe.v, WD.beats);
        if (eff) says.push([PB.EFFECT[eff], eff === 'super' ? 'gold' : '']);
        const xg = WD.xpFor(pm, { deck: c.deck, helped });
        foe.xpN = (foe.xpN || 0) + xg;
        partnerXp(pm, xg);
      }
      // the creature's intent can halve, revert or soak the strike
      if (foe.intent && IX) {
        const met = IX.strike(foe, { helped, surge, sure, bloom: bloomHit, ms, len: Q.text.length, hard: R.hard }, dmg);
        dmg = met.dmg;
        if (met.say) later(() => flashText(met.say, 'gold'), 200);
      }
      if (crit) {
        dmg = PB.critDamage(dmg);
        says.splice(Q.move ? 1 : 0, 0, ['A critical hit!', 'gold']);
      }
      if (foe.traits.includes('armored')) dmg = Math.max(dmg ? 1 : 0, dmg - 1);
      if (foe.boss && has('crown')) dmg = Math.round(dmg * 1.3);
      // a guardian's move: answers that counter it
      if (!helped && foe.move) {
        foe.counter++;
        if (foe.move === 'veil') {
          pearls(1);
          later(() => flashText('Clean under the veil  ·  +1 pearl'), 400);
        }
        if (foe.move === 'mimic' && c.id === foe.mimicId) foe.parry = true;
      }
      // a workflow step recalled clean breaks its segment
      const step = !!(foe.chain && !helped && c.id === foe.chain[foe.phase]);
      const bd = { deck: c.deck, helped: helped || !!fx.cue, surge, sure, due: !!Q.due, lrn: !!gmLrnOf(c.id), boss: !!foe.boss, room: foe.key,
        back: !helped && !fx.cue && !!R.stats.miss?.includes(c.id) && !R.stats.recovered?.[c.id] };
      grade(c, true, helped || !!fx.cue, sure);
      if (!helped && R.stats.miss?.includes(c.id)) (R.stats.recovered ||= {})[c.id] = true;
      R.lastClean = !helped && !fx.cue && !Q.situation ? c.id : null;   // the card "I know this" can mark
      foe.answers.push(c.deck);
      Q.result = helped ? 'Guided · retry later' : Q.practice ? 'Practice' : gmLrnOf(c.id) ? 'Recall ' + gmLrnOf(c.id).lrn.ok + '/' + GM_LRN_NEED : Q.due ? 'Reviewed' : 'Three recalls · review scheduled';
      Q.phase = 'done';
      foe.q = null;
      busy = true;
      let healed = healed0;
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
        const h0 = isDiver('echo') ? 4 : cur('undertow') ? 3 : 2;
        const restored = heal(h0, 0.2);
        foe.echo = null;
        const room = R.map?.rooms[foe.key];
        if (room) room.rested = true;
        R.echoes = (R.echoes || []).filter((x) => x.id !== c.id);
        L().echoesRested = (L().echoesRested || 0) + 1;
        bounty('echo');
        later(() => flashText('Echo laid to rest' + (restored ? '  ·  +' + lt(restored) : ''), 'gold'), 300);
      }
      dmg += RX('strike', { foe, c, helped, sure, surge, charged, dmg, slow: surge && ms > 1200 + 150 * typed.length });
      dmg += IT('strike', { r: R, c, helped });
      foe.strike = { dmg, step, helped };
      if (charged) foe.strike.tide = sure ? 2 : 1;
      bounty('recall', { ...bd, combo: R.combo });
      save();
      paint();
      const power = helped ? 0.8 : sure ? 1.4 : surge ? 1.25 : 1.1;
      const t = stage ? releaseStrike(power, helped ? '#ffd36e' : foe.color, sure, surge, charged) : 500;
      if (crit) later(() => critFlash(), t - 80);
      says.forEach(([line, cls], i) => later(() => flashText(line, cls), Math.max(0, t - 120) + i * 60));
      if (tactic?.light || tactic?.pearls) {
        const gain = tactic.light ? '+' + tactic.light + ' light' : '+1 pearl';
        later(() => flashText('Hunt  ·  ' + gain, 'gold'), t - 60);
      }
      if (sure && !charged) later(() => flashText('Bet won  +' + betBonus(), 'gold'), t - 60);
      const ann = !helped && [...ANNOUNCE].reverse().find(([n]) => R.combo === n);
      if (ann) {
        if (!charged) later(() => {
          flashText(ann[1] + '!', 'big');
          snd.announce(Math.min(6, R.combo));
        }, t - 60);
        gmQuest('combo', R.combo);
      }
      if (surge && !charged) later(() => flashText('Surge'), t - 60);
      if (fx.label) later(() => flashText(fx.label, 'gold'), t + 200);
      if (healed) later(() => flashText('+' + lt(healed)), 600);
      grooveSet(1 + Math.min(4, R.combo));
      later(afterStrike, t);
    } else {
      R.combo = 0;
      grooveSet(1);
      R.stats.missed++;
      if (R.bloomLeft > 0) endBloom(true);
      if (foe.pack) foe.pack.clean = false;
      const known = knownCard(c) && !Q.situation;
      grade(c, false, false, sure);
      noteMiss(c);
      bounty('miss', { deck: c.deck });
      Q.diff = diffOf(typed, Q.text);
      Q.phase = 'wrong';
      foe.q = { id: c.id, phase: 'retype', v: Q.v || 0 };
      stage?.shatter();
      snd.wrong();
      let dead = false;
      const slipped = R.hard && slip(typed, Q.text);
      if (R.hard && known && !slipped && !tactic?.block) {
        // Hardcore: you knew this one. Show the correction, then the dive ends.
        R.fatal = { id: c.id, typed, v: Q.v || 0 };
        Q.fatal = true;
        busy = true;
        save();
        paint();
        flashText('Hardcore  ·  you knew this one', 'bad');
        later(die, 3200);
        return;
      }
      let bite = (foe.dmg + (foe.traits.includes('venom') ? 1 : 0)) * (sure && !(has('oracle') && !foe.oracleUsed && (foe.oracleUsed = true)) ? 2 : 1) * (foe.move === 'mimic' && c.id === foe.mimicId ? 2 : 1) * (R.hard ? 2 : 1);
      const scales = !R.hearts && !tactic?.block && has('scales') && !foe.scalesUsed;
      if (!R.hearts) bite += RX('bite', { foe, sure, bite, scales, block: !!tactic?.block });
      if (scales) foe.scalesUsed = true;
      else if (R.hearts) dead = heartMiss(foe, { bet: sure });
      else if (!tactic?.block) dead = hurt(bite);
      if (foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
      save();
      paint();
      if (tactic?.block) flashText('Braced · bite blocked');
      else if (R.hearts) { /* heartMiss said it */ }
      else if (scales) flashText('Mirror scales · no bite');
      else if (sure) flashText('Bet lost  ·  −' + biteCost(bite) + ' light', 'bad');
      else if (slipped && known) flashText('A slip, not a gap  ·  −' + biteCost(bite) + ' light', 'bad');
      tip('miss', 'Read it, then press Enter and recall it once more from memory to strike back.');
      if (dead) {
        busy = true;
        later(die, 1300);
      }
    }
  }
  // Enter twice on an empty line: show it. honest: no bite, but it is a miss, and deeper it costs light
  function reveal() {
    const R = run(),
      foe = R.foe,
      c = Q.c;
    if (foe.tactic) LumenTactics.resolve(foe, c.id, 'reveal', R);
    R.combo = 0;
    grooveSet(1);
    R.stats.missed++;
    R.stats.cards++;
    met(c, false);
    grade(c, false, false, false);
    noteMiss(c);
    bounty('miss', { deck: c.deck });
    const dead = R.hearts && heartMiss(foe, {});
    if (R.hearts) { /* heartMiss */ }
    else if (R.hard) R.light = Math.max(1, R.light - 2);
    else if (R.floor >= 3 && R.light > 1) R.light -= 1;
    if (R.bloomLeft > 0) endBloom(true);
    if (foe.pack) foe.pack.clean = false;
    if (foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
    Q.diff = [...Q.text].map((ch) => ({ ch, st: 'want' }));
    Q.phase = 'wrong';
    Q.revealed = true;
    foe.q = { id: c.id, phase: 'retype', v: Q.v || 0 };
    stage?.shatter();
    sfx('pop');
    save();
    paint();
    if (dead) {
      busy = true;
      later(die, 1300);
    }
  }
  function noteMiss(c) {
    const R = run();
    if (R.stats.recovered) delete R.stats.recovered[c.id];
    if (L().training?.checked) delete L().training.checked[c.id];
    // a miss comes back about 4 picks later, a second time about 10 later, never more than twice per run
    const B = bagOf(R, []), tries = B.retries[c.id] || 0;
    R.revenge = (R.revenge || []).filter((x) => x.id !== c.id);
    if (tries < BAG_RETRY_MAX) {
      B.retries[c.id] = tries + 1;
      R.revenge.push({ id: c.id, at: (R.picks || 0) + (tries ? 9 + rand(2) : cur('undertow') ? 2 : 3) });
    }
    if (!R.stats.miss.includes(c.id)) R.stats.miss.push(c.id);
    // it comes back as an echo on a deeper floor
    R.echoes = (R.echoes || []).filter((x) => x.id !== c.id).concat({ id: c.id, f: R.floor });
  }
  function releaseStrike(power, color, sure = false, surge = false, charged = false) {
    const contact = stage.release(power, color, sure, surge, { charged });
    const combo = power >= 1 ? run().combo : 0;
    snd.launch(power, charged);
    later(() => snd.contact(power, combo, sure, surge, charged), contact);
    return contact + 60; // Keep the creature on stage for the first frames of impact.
  }
  // after a strike: the creature takes the damage, then maybe strikes back
  function afterStrike() {
    const R = run(),
      foe = R?.foe;
    if (!foe?.strike) return;
    if (R.won) return win100();
    const { dmg, noTurn, step, helped, tide } = foe.strike;
    delete foe.strike;
    // Pay on contact, including when a saved strike is resumed. A room's
    // subject minimum can absorb extra damage, but never the earned pearls.
    if (tide) {
      pearls(tide);
      R.stats.tidebreaks = (R.stats.tidebreaks || 0) + 1;
      tideImpact(R, tide);
    }
    const before = foe.hp;
    if (foe.chain && foe.phase < foe.chain.length) {
      // a workflow: only the step of this phase breaks its segment
      const n = foe.chain.length,
        floor = Math.round(foe.max * (1 - (foe.phase + 1) / n));
      if (step) {
        // A clean step breaks exactly this phase, even on a boosted hit.
        foe.hp = Math.min(before, floor);
        foe.phase++;
        foe.lastStep = false;
        if (foe.phase < n) phaseBreak(foe);
      } else foe.hp = Math.min(before, Math.max(floor + 1, foe.hp - dmg));
    } else foe.hp = Math.max(0, foe.hp - dmg);
    // Reserve one point for each remaining question, only on the last creature.
    // A resumed fight may already have less health than that.
    if (!foe.pack || foe.pack.n === foe.pack.total) {
      foe.hp = Math.max(foe.hp, Math.min(before, roomLeft(foe)));
    }
    if (before > foe.hp) flashDamage(before - foe.hp);
    if (foe.intent) foe.intent.dealt = before - foe.hp;
    refreshPlate();
    if (foe.hp <= 0) return win();
    // a guardian at half health: enraged, it strikes sooner
    if (!R.hearts && foe.boss && !foe.chain && !foe.enraged && foe.hp <= foe.max / 2) {
      foe.enraged = true;
      foe.chargeMax = Math.max(1, foe.chargeMax - 1);
      foe.charge = Math.min(foe.charge, foe.chargeMax);
      later(() => {
        flashText('Enraged', 'big');
        stage?.hurt(0.4);
        try {
          tone(90, 40, 0.9, 'sawtooth', 0.07);
          noise(0.6, 0.06, 300);
        } catch {}
      }, 150);
    }
    if (helped && foe.traits.includes('regen')) foe.hp = Math.min(foe.max, foe.hp + 2);
    if (noTurn) {
      save();
      later(() => ask(), 520);
      return;
    }
    tick();
  }
  // one turn passes: the creature's charge counts down, and at zero it strikes
  function tick() {
    const R = run(),
      foe = R.foe;
    if (R.hearts) {   // the creature has no turn of its own: it waits for your next answer
      save();
      return later(() => ask(), 560);
    }
    if (foe.intent && IX) return intentTurn(R, foe);
    foe.charge--;
    // the creature says what it does before it bites
    if (foe.charge <= 0) {
      const wait = announceMove(foe);
      if (wait) {
        save();
        return later(() => resolveTick(), wait);
      }
    }
    resolveTick();
  }
  // the creature's name for its bite, said in the message box; returns how long the box needs
  function announceMove(foe) {
    if (!PB || !ui || mode !== 'fight' || !ui.querySelector('.lm-msgbox')) return 0;
    const line = PB.useLine(foe.name, foe.boss && foe.move ? ({ veil: 'Ink Veil', crush: 'Crush', mimic: 'Mimic' })[foe.move] || PB.foeMove(foe.v, foe.dmg) : PB.foeMove(foe.v, foe.dmg));
    if (!say(line, 'bad')) return 0;
    const x = talk[talk.length - 1];
    return Math.min(4200, Math.max(0, x.at - performance.now()) + PB.typeMs(x.text) + 380);
  }
  function resolveTick() {
    const R = run(),
      foe = R?.foe;
    if (!foe) return;
    let dead = false;
    if (foe.charge <= 0) {
      foe.charge = foe.chargeMax;
      foe.dazed = false;
      let n = foe.dmg + (foe.traits.includes('venom') ? 1 : 0);
      const mv = foe.move;
      foe.move = null;
      if (mv === 'crush' && foe.counter >= 2) {
        foe.hp = Math.max(1, foe.hp - 3);
        flashText('Staggered  ·  the crush breaks on you', 'gold');
        stage?.ring(1.2, '#9ffcef');
        snd.stagger();
      } else if (mv === 'mimic' && foe.parry) {
        foe.hp = Math.max(1, foe.hp - n);
        flashText('Parried  ·  your own miss, mastered', 'gold');
        stage?.ring(1.2, '#9ffcef');
        snd.stagger();
      } else {
        if (mv === 'crush') n *= 2;
        flashText(foe.name + (mv === 'crush' ? ' crushes' : ' strikes') + '  −' + biteCost(n) + ' light', 'bad');
        dead = hurt(n);
      }
      foe.counter = 0;
      foe.parry = false;
      foe.mimicId = null;
    }
    refreshPlate();
    // a guardian announces its signature move two turns ahead
    if (!dead && foe.boss && !foe.chain && !foe.move && foe.charge <= 2) {
      const targets = pool().filter(c => R.stats.miss?.includes(c.id) && !needsTeach(c));
      const moves = ['veil'];
      if (foe.charge >= 2) moves.push('crush');
      if (targets.length) moves.push('mimic');
      foe.move = pick(moves);
      foe.mimicId = foe.move === 'mimic' ? pick(targets).id : null;
      foe.mimicAsked = false;
      foe.counter = 0;
      snd.warn();
    }
    save();
    if (dead) {
      later(die, 900);
      return;
    }
    later(() => ask(), 560);
  }
  // an intent lands (or was countered by your answer), then the creature shows its next one
  function intentTurn(R, foe) {
    const r = IX.turn(foe, { floor: R.floor });
    if (r.heal) foe.hp = Math.min(foe.max, foe.hp + r.heal);
    const land = () => {
      let dead = false;
      if (r.bite > 0) {
        flashText(foe.name + ' ' + r.verb + '  −' + biteCost(r.bite) + ' light', 'bad');
        dead = hurt(r.bite);
      }
      if (r.say) flashText(r.say, 'gold');
      if (r.good) {
        stage?.ring(1.2, '#9ffcef');
        snd.stagger();
      }
      refreshPlate();
      save();
      if (dead) return later(die, 900);
      later(() => ask(), 560);
    };
    const wait = r.bite > 0 ? announceMove(foe) : 0;
    if (wait) {
      save();
      later(land, wait);
    } else land();
  }
  // after a miss: read it (phase wrong), then recall it again from memory (phase retype). letters show
  // only as you type them right; a wrong key shows that one letter. it strikes for 1
  function startRetype() {
    if (!Q || Q.phase !== 'wrong') return;
    Q.phase = 'retype';
    Q.typed = '';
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
      updateAnswer();
    } else {
      sfx('miss');
      Q.hintAt = Q.pos;
      updateAnswer(true);
    }
  }
  // a retype or a first study done: a small strike. a study takes no turn (learning is never punished)
  function finishCopy(study) {
    const R = run(),
      c = Q.c;
    Q.phase = 'done';
    Q.result = study ? 'Studied · recall it later' : 'Corrected · retry later';
    busy = true;
    R.foe.q = null;
    if (!study) R.foe.answers.push(c.deck);
    if (study) {
      R.foe.studied[c.deck] = true;
      L().taught = L().taught || {};
      L().taught[c.id] = 1;
      const C = gmState();
      C.lastQ = C.lastQ || {};
      C.lastQ[c.id] = C.qn || 0;
      R.stats.taught = (R.stats.taught || []).concat(c.id);
    }
    R.foe.strike = { dmg: !study && isDiver('echo') ? 2 : 1, noTurn: study };
    save();
    paint();
    const t = stage ? releaseStrike(0.55, '#9ab8c8') : 400;
    later(afterStrike, t);
  }
  function win() {
    const R = run(),
      foe = R.foe,
      M = R.map,
      r = M.rooms[foe.key];
    Q = null;
    busy = true;
    stage?.finish(foe);
    // the next creature of a shoal swims in, no map in between
    if (foe.pack && foe.pack.n < foe.pack.total) {
      const pack = foe.pack;
      for (const k of ['lanternUsed', 'scalesUsed', 'rhythm']) pack[k] = foe[k];
      pack.n++;
      R.stats.kills++;
      pearls(1);
      stage?.ring(1.4, foe.color);
      snd.victory();
      save();
      // a rival's creature faints in the box first, then the next one is sent out
      const wait = pack.affix === 'rival' && PB && ui && ui.querySelector('.lm-msgbox') ? (say(pack.rival + "'s " + foe.name + ' fainted!', '', 1800), 250 + PB.typeMs(pack.rival + "'s " + foe.name + ' fainted!') + 650) : 0;
      later(() => {
        busy = false;
        fight(foe.key, false, null, pack);
      }, Math.max(900, wait));
      return;
    }
    if (foe.chain) L().chains = Object.assign(L().chains || {}, { [foe.chainName]: (L().chains?.[foe.chainName] || 0) + 1 });
    if (r) {
      r.v = true;
      if (!foe.wild) r.d = true;
      M.at = M.cur = foe.key;
    }
    R.stats.kills++;
    music();   // a beaten diver adds a sound, still in the fight
    if (!foe.wild) {
      R.stats.rooms++;
      R.cleared++;
    }
    const pm = WD?.partner(L());
    // the exp of the whole fight is told in the box; the strikes already paid theirs
    let exp = null;
    if (pm) {
      const n = foe.boss ? 8 : foe.wild ? 3 : 4, lvl0 = pm.lvl, f0 = pm.xp / WD.need(pm.lvl);
      const g = WD.grow(L(), pm, n);
      exp = { pm, name: WD.monName(pm), got: n + (foe.xpN || 0), from: lvl0, to: pm.lvl, levels: g.levels, f0, f1: pm.xp / WD.need(pm.lvl) };
    }
    const hold = faintSequence(foe, exp);
    EV?.onWin(foe);
    const got = pearls(foe.wild ? 1 + Math.floor(R.floor / 4) : (foe.boss ? 6 + R.floor : 2 + Math.floor(R.floor / 3) + (foe.traits.length ? 1 : 0)) + (has('diver') ? 1 : 0));
    if (has('remora')) heal(1);
    if (has('magnet')) pearls(1);
    RX('clear', { foe });
    const rv = foe.pack?.affix === 'rival';
    const bonus = foe.pack ? pearls(rv ? 1 + Math.floor(R.floor / 3) : 3 + R.floor) : 0;
    const relic = foe.pack?.clean && (!rv || Math.random() < 0.3) ? gain(rollRelic(!rv && Math.random() < 0.5 ? 'rare' : null)) : null;
    const levels = Object.fromEntries((R.lvups || []).splice(0));
    const entry = foe.entry;
    // Older saves have no room baseline. Use their known clear reward
    // and only award a companion when the saved history proves a clean run.
    R.lastRoom = {
      pearls: got + bonus, relic, levels,
      name: foe.name, v: foe.v, color: foe.color, boss: foe.boss, wild: !!foe.wild,
      total: entry ? R.pearls - entry.pearls : null,
      clean: entry ? R.stats.clean - entry.clean : foe.pack ? null : foe.cleanN,
      flawless: !foe.lanternUsed && R.stats.missed === (entry?.missed ?? 0) && R.stats.helped === (entry?.helped ?? 0),
      breaks: (R.stats.tidebreaks || 0) - (entry?.breaks || 0),
    };
    // The last flawless opponent swims with you for one encounter. Keep
    // this outside the recap so a guardian can follow you down a floor.
    R.companion = R.lastRoom.flawless ? foe.v : null;
    bounty('win', { boss: !!foe.boss, flawless: R.lastRoom.flawless, room: foe.key, pack: !!foe.pack });
    if (ui) later(() => showClear(R.lastRoom, foe.boss), hold);
    if (Object.keys(levels).length) {
      snd.ding(Object.values(levels).some(n => n % 10 === 0));
      stage?.ring(0.6, '#ffd36e', true);
    }
    stage?.ring(1.6, foe.color);
    gmXpAdd(foe.boss ? 8 : 2);
    const boss = foe.boss;
    R.foe = null;
    if (boss) {
      R.descend = { got: R.lastRoom.total ?? got };
      snd.victory(true);
      gmQuest('elite', 1);
      gmQuest('floor', 1);
      later(() => {
        busy = false;
        if (view === 'lumen' && run()?.descend) openDescend(run().descend.got);
      }, 900 + hold);
      if (!ui) floorClear(R);
    } else {
      snd.victory();
      later(() => {
        busy = false;
        mode = 'map';
        paint();
        snd.collect();
        music();
        if (RELICS[relic]) snd.relic(RELICS[relic][3]);
        later(() => openEvolve() || swimUp(), 900);
      }, 800 + hold);
    }
    save();
  }
  // A dive is one go: leaving Lumen, reloading or closing the app ends it (asked for by the player). What you
  // collected is still banked. live: the dive was started on this page; any other dive in the save was left.
  let live = false;
  const atRisk = () => live && !!run();
  const mayLeave = () => !atRisk() || confirm('Leave Lumen? Your dive ends here, on floor ' + run().floor + '. Your pearls are kept.');
  globalThis.addEventListener?.('beforeunload', (e) => { if (atRisk() && view === 'lumen') { e.preventDefault(); e.returnValue = ''; } });
  // how: 'left', 'break' (it was too long), 'won', or nothing when the last heart is gone
  function die(how) {
    if (!run()) return;
    endBreak();
    session++;
    busy = false;
    silence();
    if (how === 'won') sfx('level');
    else {
      snd.loss();
      sfx('lose');
    }
    settle(how);
    Q = null;
    // straight back to the start page; it shows the result, and "Last dive" opens the whole summary
    mode = 'lobby';
    ended = true;
    overAt = performance.now();
    paint();
  }
  // WINNING: every card you had when the dive began, answered right from memory in this one dive. A hint does not
  // count, and a miss comes back until it is right.
  function goalOf(R) {
    const open = new Set(pool().map((c) => c.id)), all = (R.goal || []).filter((id) => open.has(id));
    return { done: all.filter((id) => R.done?.[id]).length, all: all.length };
  }
  function cardDone(c) {
    const R = run();
    if (!R.goal) return;
    R.done[c.id] = 1;
    const g = goalOf(R);
    if (g.all && g.done === g.all) R.won = true;
  }
  // HIGHSCORES. Every card of a dive counts once: 1 while it was always right from memory, 0 after a miss or a hint.
  function met(c, clean) {
    const M = (run().met ||= {});
    M[c.id] = clean && M[c.id] !== 0 ? 1 : 0;
  }
  const SCORES_KEPT = 50, SCORES_SHOWN = 5;
  const scoresOf = (S) => (S.scores ||= []);   // best first
  function addScore(S, R, g) {
    const M = R.met ? Object.values(R.met) : null, cards = M ? M.length : R.stats.cards;
    if (!cards) return;   // a dive without one answer is no score
    const x = { at: g.at, points: g.score?.total || 0, cards, clean: M ? M.filter(Boolean).length : R.stats.clean, floor: g.floor };
    if (g.hard) x.hard = true;
    if (g.won) x.won = true;
    const all = scoresOf(S).concat(x).sort((a, b) => b.points - a.points || b.clean - a.clean || (b.at || 0) - (a.at || 0));
    g.place = all.indexOf(x) + 1;
    g.tally = { points: x.points, cards: x.cards, clean: x.clean };
    S.scores = all.slice(0, SCORES_KEPT);
  }
  function whenEl(at) {
    const d = new Date(at), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
    const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })) + ' ' + time;
  }
  function scoreTable(S, n) {
    const list = scoresOf(S), rows = list.slice(0, n).map((x, i) => [x, i + 1]);
    const last = list.findIndex((x) => x.at && x.at === S.log?.at);
    if (last >= n) rows.push([list[last], last + 1]);   // the last dive is always in sight
    const t = el('table'), head = el('tr'), body = el('tbody'), top = el('thead');
    for (const [name, tip] of [['#'], ['When'], ['Points'], ['Cards', 'Different cards you answered in the dive'],
      ['No mistake', 'Cards that were right every time, from memory and without a hint'], ['Floor']]) {
      const th = el('th', '', name);
      th.scope = 'col';
      if (tip) th.title = tip;
      head.append(th);
    }
    for (const [x, place] of rows) {
      const tr = el('tr', (place === 1 ? 'first' : '') + (x.at && x.at === S.log?.at ? ' last' : ''));
      const num = (v) => v.toLocaleString('en');
      tr.append(el('td', '', String(place)), el('td', '', whenEl(x.at) + (x.hard ? '  ·  hard' : '') + (x.won ? '  ·  won' : '')), el('td', 'pts', num(x.points)),
        el('td', '', num(x.cards)), el('td', 'ok', num(x.clean)), el('td', '', num(x.floor)));
      body.append(tr);
    }
    top.append(head);
    t.append(top, body);
    return t;
  }
  function scoresEl(S) {
    const slot = el('div', 'lm-scores-slot'), box = el('section', 'lm-scores'), head = el('div', 'lm-scores-head');
    box.setAttribute('aria-label', 'Time played and highscores');
    const T = gmLumenTime(), time = el('div', 'lm-played');
    time.title = 'Time in Lumen only. It counts while you do something: after a minute without a key or a click it stops.';
    for (const [ms, name] of [[T.days[gmDayNow()] || 0, 'played today'], [T.total, 'played overall']]) {
      const f = el('div');
      f.append(el('b', '', gmFmtTime(ms).trim()), el('span', '', name));
      time.append(f);
    }
    box.append(time);
    const name = el('h2', '', 'Highscores');
    name.prepend(ico('crown'));
    head.append(name);
    const list = scoresOf(S);
    if (list.length > SCORES_SHOWN) {
      const all = btn('All ' + list.length, () => sheet('scores', (card, close) => {
        card.setAttribute('aria-label', 'All highscores');
        const wrap = el('div', 'lm-scores');
        wrap.append(scoreTable(S, SCORES_KEPT));
        card.append(micro('Highscores'), wrap, btn('Close', close, 'lm-ghost', null, 'Esc'));
      }), 'lm-last-dive', 'right');
      all.setAttribute('aria-haspopup', 'dialog');
      head.append(all);
    }
    box.append(head, list.length ? scoreTable(S, SCORES_SHOWN) : el('p', '', 'No score yet. Your first dive will stand here.'));
    slot.append(box);
    return slot;
  }
  function win100() {
    const R = run();
    R.pearls += 50;
    giftOf();   // counts the wins from before, so this one is added once
    L().wins = (L().wins || 0) + 1;
    L().gift.n++;
    stage?.ring(2, '#ffd36e', true);
    die('won');
    later(openGift, 1200);
  }
  // close the books of a dive
  function settle(how) {
    const R = run(),
      S = L();
    live = false;
    const depth = depthOf(R);
    const rec = depth > (S.best || 0) && (S.best || 0) > 0;
    // misses that were never laid to rest haunt the next dive
    const open = Object.values(R.map?.rooms || {}).filter((r) => r.t === 'echo' && !r.d && !r.rested).map((r) => r.card);
    S.haunt = [...new Set((R.fatal ? [R.fatal.id] : []).concat((R.echoes || []).map((x) => x.id), open))].slice(0, 3);
    if (R.hard) S.hardBest = Math.max(S.hardBest || 0, R.floor);
    S.best = Math.max(S.best || 0, depth);
    S.bestFloor = Math.max(S.bestFloor || 0, R.floor);
    S.bank = (S.bank || 0) + R.pearls;
    S.lastEnd = Date.now();
    gmState().coins += R.pearls * 5;
    gmXpAdd(R.floor * 4);
    S.log = { at: Date.now(), floor: R.floor, depth, zone: zoneOf(R.floor).name, pearls: R.pearls, rec, stats: R.stats, best: R.best, relics: R.relics.slice(), hard: !!R.hard, fatal: R.fatal || null, hearts: !!R.hearts,
      left: how === 'left' || how === 'break', long: how === 'break', won: how === 'won', cards: goalOf(R) };
    if (BN) S.log.score = BN.finish(R, S);
    addScore(S, R, S.log);
    S.hist = (S.hist || []).concat({ at: Date.now(), depth, floor: R.floor, hard: !!R.hard }).slice(-30);
    S.run = null;
    R.foe = null;
    save();
  }
  /* ------------------------------------------------------------------ wild creatures and the crew */
  // a crew shape as the real 3D animal: small and plain, then bigger, then regal like a guardian.
  // dim: a shape not met yet, drawn as a dark silhouette
  function monShape(sp, st, px, dim = false, id = null) {
    // species of the bestiary draw their rendered portrait; the first 18 shapes keep their 3D animals
    if (id && BS && BS.hasPortrait(id) && (!BS.originalShape(id) || BS.isHero(id))) {
      const dpr0 = Math.min(2, devicePixelRatio || 1), size0 = Math.round(px * dpr0);
      const cv0 = el('canvas', 'lm-mon-shape');
      cv0.width = cv0.height = size0;
      cv0.style.width = cv0.style.height = px + 'px';
      cv0.setAttribute('aria-hidden', 'true');
      const draw = () => {
        const P = BS.portraitFrame(id, 0, draw);
        if (!P) return;
        const c0 = cv0.getContext('2d');
        c0.clearRect(0, 0, size0, size0);
        c0.drawImage(P.img, P.sx, P.sy, P.sw, P.sh, 0, 0, size0, size0);
        if (dim) {
          c0.globalCompositeOperation = 'source-atop';
          c0.fillStyle = 'rgba(58,80,100,.96)';
          c0.fillRect(0, 0, size0, size0);
        }
      };
      draw();
      return cv0;
    }
        const M = typeof LumenModels === 'object' && LumenModels.portrait, F = typeof LumenWorld === 'object' && LumenWorld.FRAME?.[sp];
    if (!M || !F) return null;
    const dpr = Math.min(2, devicePixelRatio || 1), size = Math.round(px * dpr);
    const img = M(sp, size, { t: 1.3 + sp, tint: VO[sp][3], boss: st >= 2, power: 0.12 * st, turn: 0.25, radius: Math.min(0.46, F[0] * (1.05 + 0.15 * st)), dx: F[1], dy: F[2] });
    if (!img) return null;
    const cv = el('canvas', 'lm-mon-shape');
    cv.width = cv.height = size;
    cv.style.width = cv.style.height = px + 'px';
    cv.setAttribute('aria-hidden', 'true');
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0);
    if (dim) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(58,80,100,.96)';
      c.fillRect(0, 0, size, size);
    }
    return cv;
  }
  const wildHelp = () => ({ el, ico, S: L(), shape: monShape, art: d => {
    const svg = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'lm-ico' });
    svg.append(S('path', { d }));
    return svg;
  }, color: sp => VO[sp][3], topic: d => TOPIC[d],
    cardText: id => { const c = gmCard(id), d = c && gmDiveCard(c); return d ? txt(d) : ''; } });
  // the partner grows with you: levels flash, a new shape waits for the map
  function partnerXp(pm, n, quiet) {
    const g = WD.grow(L(), pm, n);
    if (g.levels) later(jingle.level, 600);
    if (g.levels && !quiet) later(() => flashText(WD.monName(pm) + ' grew to Lv ' + pm.lvl + '!', 'gold'), 520);
    else if (g.levels) later(() => flashText(WD.monName(pm) + ' grew to Lv ' + pm.lvl, 'gold'), 1100);
    return g;
  }
  // a trainer's creature fights like a wild one but can't be netted or fled from
  const catchable = foe => !!(foe?.wild && !foe.trainer);
  const netOdds = (foe, surge = false) => {
    const p = Math.min(0.97, WD.chance({ hp: foe.hp, max: foe.max, surge, lum: foe.lum, stage: foe.wild.stage }) + (IM ? IM.net(run()) : 0));
    return run()?.wrap ? Math.max(p, 0.75) : p;
  };
  function toggleNet() {
    const R = run(), foe = R?.foe;
    if (!WD || !catchable(foe) || !Q || Q.phase !== 'ask' || busy) return;
    if (Q.lantern) return flashText('A guided answer cannot hold a net');
    if (!Q.net && !(R.nets > 0)) return flashText('No nets left  ·  the hermit sells them');
    Q.net = !Q.net;
    snd.move();
    if (Q.net) flashText('Net ready  ·  answer clean to throw it  ·  ' + Math.round(100 * netOdds(foe)) + '% hold');
    paint();
  }
  // a clean answer throws the net: it wobbles, then holds or tears
  function throwNet(typed) {
    const R = run(), foe = R.foe, c = Q.c;
    R.nets = Math.max(0, (R.nets || 0) - 1);
    R.stats.cards++;
    met(c, true);
    const ms = performance.now() - Q.tShown;
    const surge = ms <= 1200 + 150 * typed.length;
    grade(c, true, false, false);
    R.stats.clean++;
    cardDone(c);
    R.combo++;
    R.best = Math.max(R.best, R.combo);
    foe.answers.push(c.deck);
    const pm = WD.partner(L());
    if (pm) partnerXp(pm, WD.xpFor(pm, { deck: c.deck }));
    const p = netOdds(foe, surge);
    R.wrap = false;
    const got = Math.random() < p;
    const wob = WD.wobbles(got, p);
    Q.net = false;
    Q.result = 'Net thrown  ·  ' + Math.round(100 * p) + '% hold' + (surge ? ' · fast' : '');
    Q.phase = 'done';
    foe.q = null;
    busy = true;
    save();
    paint();
    // the catch: the net arcs from your side to the creature, draws it in, drops and wobbles,
    // then holds with a burst of stars or tears and lets the creature out again
    const T = PB && ui ? PB.netTimes(wob) : { shut: 0, beats: Array.from({ length: wob }, (_, i) => 700 + 600 * i), end: 700 + 600 * wob + 200 };
    let net = null;
    if (ui) {
      const at = stage?.target?.() || { x: 78, y: 42 };
      const fx = at.x * innerWidth / 100, fy = at.y * innerHeight / 100;
      net = el('div', 'lm-netthrow' + (PB ? ' lm-catching' : ''));
      net.setAttribute('aria-hidden', 'true');
      net.style.setProperty('--ink', foe.color);
      net.style.setProperty('--n', wob);
      net.style.left = fx + 'px';
      net.style.top = fy + 'px';
      net.style.setProperty('--dx', Math.round(innerWidth * 0.2 - fx) + 'px');
      net.style.setProperty('--dy', Math.round(innerHeight * 0.74 - fy) + 'px');
      if (PB) for (const [k, v] of Object.entries(PB.NET)) net.style.setProperty('--' + k, v + 'ms');
      const body = el('div', 'lm-net-body');
      body.append(ico('net'));
      const stars = el('div', 'lm-net-stars');
      for (let i = 0; i < 8; i++) {
        const st = el('i');
        st.style.setProperty('--a', i * 45 + 'deg');
        stars.append(st);
      }
      net.append(el('i', 'lm-net-flash'), body, stars);
      ui.append(net);
      say(Q.result);
    }
    snd.launch(1, false);
    if (PB && ui) later(() => {
      // the creature is drawn into the net and vanishes from the water
      netFx = { foe: foe.key };
      ui?.querySelector('.lm-fightpage')?.classList.add('lm-netting');
      stage?.ring(1.1, '#ffffff');
      try { tone(880, 440, 0.18, 'sine', 0.04); } catch {}
    }, T.shut);
    T.beats.forEach((t, i) => later(() => { try { tone(320 + 90 * i, 260 + 90 * i, 0.14, 'triangle', 0.05); } catch {} }, t + 40));
    later(() => {
      net?.classList.add(got ? 'held' : 'torn');
      if (got) {
        if (PB) say(PB.netEnd(WD.nameOf(foe.wild.sp, foe.wild.stage, foe.wild.species), true, wob), 'gold');
        caught();
      } else {
        netFx = null;
        ui?.querySelector('.lm-fightpage')?.classList.remove('lm-netting');
        if (PB && ui) say(PB.netEnd(WD.nameOf(foe.wild.sp, foe.wild.stage, foe.wild.species), false, wob), 'bad');
        else flashText(foe.name + ' broke free', 'bad');
        snd.wrong();
        later(() => {
          net?.remove();
          tick();
        }, PB && ui ? 900 : 500);
      }
    }, T.end);
  }
  function caught() {
    const R = run(), foe = R.foe, S = L();
    const m = WD.add(S, { sp: foe.wild.sp, stage: foe.wild.stage, lvl: foe.wild.lvl, card: foe.wild.card, lum: foe.lum, floor: R.floor, species: foe.wild.species });
    R.stats.caught = (R.stats.caught || 0) + 1;
    const r = R.map.rooms[foe.key];
    if (r) {
      r.v = true;
      R.map.at = R.map.cur = foe.key;
    }
    stage?.ring(1.6, foe.color);
    snd.victory();
    sfx('star');
    gmXpAdd(3);
    R.foe = null;
    Q = null;
    save();
    // the box still says "Gotcha!" while the stars burst; then the crew sheet opens
    later(() => {
      ui?.querySelector('.lm-netthrow')?.remove();
      netFx = null;
      busy = false;
      mode = 'map';
      paint();
      music();
      openCaught(m);
    }, PB && ui ? 1700 : 900);
  }
  // swim away from a wild creature: one light, no turn, no grade
  function flee() {
    const R = run(), foe = R?.foe;
    if (!WD || !catchable(foe) || !Q || busy || (Q.phase !== 'ask' && Q.phase !== 'teach')) return;
    const dead = R.hearts ? false : hurt(1);   // swimming away is free with hearts
    R.foe = null;
    Q = null;
    save();
    if (dead) return later(die, 600);
    mode = 'map';
    paint();
    music();
    flashText('You slip back into the kelp' + (R.hearts ? '' : '  ·  −1 light'));
  }
  // short, quiet jingles for the moments that matter: one function each
  const jingle = {
    level() {
      try { [1, 1.25, 1.5].forEach((n, i) => tone(520 * n, 0, 0.14, 'triangle', 0.028, i * 0.08)); } catch {}
    },
    catch() {
      try {
        [1, 1.25, 1.5, 2].forEach((n, i) => tone(440 * n, 0, i === 3 ? 0.5 : 0.16, 'triangle', 0.03, i * 0.11));
        tone(880, 0, 0.6, 'sine', 0.012, 0.44);
      } catch {}
    },
    evolve() {
      try {
        [1, 1.125, 1.25, 1.5, 1.875, 2.25].forEach((n, i) => tone(330 * n, 0, i === 5 ? 0.9 : 0.2, 'sine', 0.03, i * 0.18));
        tone(165, 0, 1.4, 'sine', 0.03, 0.9);
      } catch {}
    },
    badge() {
      try {
        [1, 1.5, 2, 1.5, 2, 3].forEach((n, i) => tone(392 * n, 0, i === 5 ? 0.9 : 0.18, 'triangle', 0.03, i * 0.14));
      } catch {}
    },
  };
  const GY = () => (typeof LumenGyms === 'undefined' ? null : LumenGyms);
  const masteredCard = id => { const c = gmCard(id); return !!c && !unseen(c) && stars(c) >= 5; };
  const dexNow = () => WD.dexStats(L(), masteredCard);
  const dueIn = deck => pool().filter(c => c.deck === deck && !unseen(c) && gmReady(c) >= 1).length;
  const longDate = at => new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });

  function openCaught(m) {
    if (!ui) return false;
    const S = L(), h = wildHelp(), first = WD.crew(S).mons.length === 1;
    jingle.catch();
    sheet('caught', (card, close) => {
      card.append(micro(first ? 'Your first catch' : 'Caught  ·  tide log ' + WD.logCount(S) + '/18', 'gold'),
        el('h2', '', WD.monName(m) + ' joined your crew'));
      card.append(WD.monCard(h, m, { big: true, partnerId: WD.crew(S).partner }));
      card.append(el('p', 'lm-crew-edge', WD.dexLine(dexNow()) + '  ·  X opens the dex'));
      if (first) card.append(el('p', '', 'It is your partner now. It swims beside you in every fight, adds damage and grows with your clean answers. C opens your crew.'));
      const row = el('div', 'lm-row');
      if (WD.crew(S).partner !== m.id) row.append(btn('Make it your partner', () => {
        WD.setPartner(S, m.id);
        save();
        sfx('coin');
        close();
      }, 'lm-primary', 'school', '1'));
      row.append(btn('Continue', close, WD.crew(S).partner === m.id ? 'lm-primary' : 'lm-ghost', null, 'Esc'));
      card.append(row);
      if (WD.crew(S).partner !== m.id) card.querySelector('.lm-primary')?.classList.add('lm-choice');
    });
    return true;
  }
  // a new shape: white flash, the two silhouettes flicker, then the name. Reduced motion skips the flicker.
  function openEvolve() {
    const S = L(), C = S.crew;
    if (!WD || !ui || !C?.evolve?.length || overlay || mode !== 'map' || view !== 'lumen') return false;
    const ev = C.evolve.shift();
    const m = C.mons.find(x => x.id === ev.id);
    save();
    if (!m) return openEvolve();
    const h = wildHelp(), from = WD.nameAt(m, ev.from), to = WD.nameAt(m, ev.to);
    const sl = WD.BS && m.species ? WD.BS.lineOf(m.species) : [];
    let skip = () => {};
    sheet('evolve', (card, close) => {
      card.style.setProperty('--ink', VO[m.sp][3]);
      const scene = el('div', 'lm-evo');
      const mk = (cls, st) => { const a = el('div', 'lm-evo-art ' + cls); a.dataset.stage = st; a.append(monShape(m.sp, st, 120, false, sl[st]?.id) || h.art(WD.ART[m.sp])); return a; };
      scene.append(mk('a', ev.from), mk('b', ev.to), el('div', 'lm-evo-flash'));
      const msg = el('p', 'lm-evo-msg', 'What? ' + from + ' is evolving!');
      const after = el('div', 'lm-evo-after');
      after.hidden = true;
      after.append(WD.monCard(h, m, { big: true, partnerId: C.partner }), btn('Continue', close, 'lm-primary', null, 'Enter'));
      card.append(micro('Lv ' + m.lvl + '  ·  a new shape', 'gold'), scene, msg, after);
      const finish = () => {
        scene.className = 'lm-evo done';
        msg.textContent = 'Congratulations! ' + from + ' evolved into ' + to + '!';
        after.hidden = false;
        overlay && (overlay.enter = () => closeSheet());
      };
      skip = () => {
        if (!scene.classList.contains('done')) { finish(); jingle.evolve(); }
        else closeSheet();
      };
      if (wStill()) {
        finish();
      } else {
        scene.classList.add('flick');
        later(() => { if (overlay?.cls === 'evolve' && !scene.classList.contains('done')) scene.classList.add('flash'); }, 2500);
        later(() => { if (overlay?.cls === 'evolve' && !scene.classList.contains('done')) finish(); }, 3000);
      }
    });
    overlay.enter = () => skip();
    jingle.evolve();
    return true;
  }

  /* ------------------------------------------------------------------ crew: party of six, box, dex */
  let crewSel = 0;
  function openCrew() {
    if (!WD || !ui) return;
    const S = L(), C = WD.crew(S), h = wildHelp();
    if (!C.mons.length && GY()) return openStarter();
    crewSel = Math.max(0, Math.min(crewSel, C.mons.length - 1));
    const redraw = () => openCrew();
    sheet('crew', (card, close) => {
      const pm = WD.partner(S);
      card.append(micro('Your crew  ·  ' + C.mons.length + ' caught  ·  ' + WD.dexLine(dexNow())),
        el('h2', '', pm ? WD.monName(pm) + ' swims with you' : 'No crew yet'));
      const mk = (m, i) => {
        const b = el('button', 'lm-slot lm-choice' + (i === crewSel ? ' sel' : '') + (m.id === C.partner ? ' partner' : ''));
        b.type = 'button';
        b.style.setProperty('--ink', VO[m.sp][3]);
        const mark = el('span', 'lm-slot-art');
        mark.append(h.art(WD.ART[m.sp]));
        const bar = el('i', 'lm-mon-xp');
        bar.style.setProperty('--xp', (m.xp / WD.need(m.lvl)).toFixed(3));
        b.append(el('span', 'n', String(i + 1)), mark, el('b', '', WD.monName(m) + (m.lum ? ' ✦' : '')), el('em', '', 'Lv ' + m.lvl), bar, WD.typeChip(h, m.sp));
        if (m.id === C.partner) b.append(el('span', 'lm-mon-flag', 'Partner'));
        b.onclick = () => { crewSel = i; redraw(); };
        return b;
      };
      const list = el('div', 'lm-party');
      for (let i = 0; i < WD.PARTY; i++) {
        const m = C.mons[i];
        if (m) list.append(mk(m, i));
        else list.append(el('div', 'lm-slot empty', 'Empty slot ' + (i + 1)));
      }
      card.append(micro('Party  ·  ' + Math.min(C.mons.length, WD.PARTY) + ' of ' + WD.PARTY), list);
      if (C.mons.length > WD.PARTY) {
        const bx = el('div', 'lm-party box');
        C.mons.slice(WD.PARTY).forEach((m, k) => bx.append(mk(m, WD.PARTY + k)));
        card.append(micro('Box  ·  ' + (C.mons.length - WD.PARTY)), bx);
      }
      const sel = C.mons[crewSel];
      if (sel) card.append(WD.monCard(h, sel, { big: true, partnerId: C.partner }));
      else card.append(el('p', '', 'Kelp beds on the map hide wild creatures. Weaken one, press ↑ to throw a net, then recall the command clean to catch it. Every dive starts with ' + WD.NETS + ' nets.'));
      const edge = el('p', 'lm-crew-edge');
      edge.append(el('b', '', 'Weak spots  '), el('span', '', 'Shell → Pane → Modal → Branch → Packet → Pointer → Shell'));
      card.append(edge);
      const row = el('div', 'lm-row');
      if (sel && sel.id !== C.partner) row.append(btn('Make partner', () => { WD.setPartner(S, sel.id); save(); sfx('coin'); redraw(); }, 'lm-primary', 'school', 'P'));
      row.append(btn('Tide dex', () => openDex(), 'lm-ghost', 'book', 'X'), btn('Close', close, 'lm-ghost', null, 'Esc'));
      card.append(el('p', 'lm-quiz-info', '↑ ↓ choose  ·  Shift+↑ ↓ change the order  ·  P partner  ·  the first six are your party'), row);
    });
    overlay.key = e => {
      const k = e.key, n = C.mons.length;
      if ((k === 'ArrowUp' || k === 'ArrowDown') && n) {
        e.preventDefault();
        const d = k === 'ArrowUp' ? -1 : 1;
        if (e.shiftKey) { if (WD.moveMon(S, C.mons[crewSel].id, d)) { crewSel = Math.max(0, Math.min(n - 1, crewSel + d)); save(); sfx('pop'); redraw(); } }
        else { crewSel = (crewSel + d + n) % n; redraw(); }
        return true;
      }
      if (k.toLowerCase() === 'p' && C.mons[crewSel]) { e.preventDefault(); WD.setPartner(S, C.mons[crewSel].id); save(); sfx('coin'); redraw(); return true; }
      if (k.toLowerCase() === 'x') { e.preventDefault(); openDex(); return true; }
      return false;
    };
  }
  // the tide dex: all 18 shapes, silhouettes for the unknown, an entry page for each
  function openDex(entry) {
    if (!WD || !ui) return;
    const S = L(), h = wildHelp(), d = dexNow();
    sheet('dex', (card, close) => {
      card.append(micro('Tide dex  ·  ' + WD.dexLine(d) + (d.mastered ? ' · Mastered ' + d.mastered : '')), el('h2', '', entry ? (typeof entry === 'string' ? WD.BS.get(entry).name : WD.nameOf(entry[0], entry[1])) : 'Every shape of the deep'));
      if (entry) {
        card.append(typeof entry === 'string' ? WD.dexEntry(h, entry, d.marks) : WD.dexEntry(h, entry[0], entry[1], d.marks));
        card.append(btn('Back to the dex', () => openDex(), 'lm-ghost', 'back', 'Esc'));
      } else {
        card.append(WD.dexGrid(h, d.marks, (sp, st) => openDex(typeof sp === 'string' ? sp : [sp, st])), el('p', 'lm-crew-edge', 'Seen: met in the kelp. Caught: recalled clean and in your crew. Mastered: its card is stable in your memory.'), btn('Close', close, 'lm-ghost', null, 'Esc'));
      }
    });
    overlay.key = e => {
      if (entry && e.key === 'Escape') { e.preventDefault(); openDex(); return true; }
      if (e.key.toLowerCase() === 'x') { e.preventDefault(); closeSheet(); return true; }
      return false;
    };
  }

  /* ------------------------------------------------------------------ first partner and the professor */
  function openStarter() {
    const G = GY();
    if (!WD || !ui || !G) return;
    const S = L(), h = wildHelp(), know = {};
    pool().forEach(c => { if (!unseen(c)) { const sp = WD.LINES.findIndex(l => l.deck === c.deck); if (sp >= 0) know[sp] = (know[sp] || 0) + 1; } });
    sheet('starter', (card, close) => {
      card.append(micro('A new diver', 'gold'), el('h2', '', 'Choose your first partner'),
        el('p', '', 'It swims beside you in every fight and grows with your clean answers. The three below fit the subjects you know best.'));
      const grid = el('div', 'lm-crew');
      G.starters(know).forEach(({ sp, line }) => {
        const m = { id: 'x', sp, lvl: G.STARTER_LVL, xp: 0, card: null };
        const b = WD.monCard(h, m, { onPick: () => {
          WD.add(S, { sp, stage: 0, lvl: G.STARTER_LVL, floor: 1 });
          WD.setPartner(S, WD.crew(S).mons.at(-1).id);
          save();
          sfx('coin');
          jingle.catch();
          closeSheet(() => { paint(); toast(WD.nameOf(sp, 0) + ' joined your crew as your partner'); });
        } });
        b.append(el('span', 'lm-starter-line', line));
        grid.append(b);
      });
      card.append(grid, el('p', 'lm-quiz-info', 'Pick with 1 to 3  ·  Esc to decide later'));
    });
  }
  function openProfessor(then) {
    const G = GY();
    if (!ui || !G) return then?.();
    const S = L();
    S.prof = Date.now();
    save();
    let i = 0;
    sheet('prof', (card, close) => {
      card.append(el('div', 'lm-prof-face', 'Prof.'));
      const box = el('div', 'lm-textbox');
      box.append(el('b', '', 'Professor Tidewell'), el('p', 'lm-prof-text', G.PROFESSOR[0]), el('span', 'lm-prof-more', '▼'));
      const dots = el('div', 'lm-prof-dots');
      G.PROFESSOR.forEach(() => dots.append(el('i')));
      card.append(box, dots, el('p', 'lm-quiz-info', 'Enter continues  ·  Esc skips'));
      const set = () => {
        box.querySelector('.lm-prof-text').textContent = G.PROFESSOR[i];
        [...dots.children].forEach((d, k) => d.className = k === i ? 'on' : '');
      };
      set();
      overlay.enter = () => { if (++i >= G.PROFESSOR.length) closeSheet(then); else set(); };
      box.onclick = () => overlay?.enter?.();
    }, then);
  }
  // the first dive with this version starts with the professor, once
  const diveGate = fn => { if (GY() && !L().prof && ui) openProfessor(fn); else fn(); };

  /* ------------------------------------------------------------------ gyms and badges */
  function badgeCase(all) {
    const G = GY(), S = L(), box = el('button', 'lm-badges');
    box.type = 'button';
    box.title = 'Gyms and badges';
    box.append(el('span', 'lm-badges-t', 'Badges ' + G.badgeCount(S) + '/6' + (WD ? '  ·  ' + WD.dexLine(WD.dexStats(S, masteredCard)) : '')));
    const row = el('span', 'lm-badges-row');
    G.GYMS.forEach((g, sp) => {
      const b = G.badges(S)[g.deck], tar = G.tarnished(S, g.deck, all.filter(c => c.deck === g.deck && !unseen(c) && gmReady(c) >= 1).length);
      const s = el('i', 'lm-badge' + (b ? ' got' : '') + (tar ? ' tarnished' : ''));
      s.style.setProperty('--ink', VO[sp][3]);
      s.title = g.badge + (b ? '  ·  earned ' + longDate(b.at) + (tar ? '  ·  tarnished: many cards due, retest' : '') : '  ·  not earned');
      s.append(ico('crown'));
      row.append(s);
    });
    box.append(row);
    box.onclick = e => { e.stopPropagation(); openGyms(); };
    return box;
  }
  function gymCands(deck) {
    return pool().filter(c => c.deck === deck).map(c => ({ id: c.id, known: !unseen(c), ready: gmMem(c.id) ? gmReady(c) : 0 }));
  }
  function openGyms() {
    const G = GY();
    if (!G || !ui) return;
    const S = L();
    sheet('gyms', (card, close) => {
      card.append(micro('Gyms  ·  ' + G.badgeCount(S) + ' of 6 badges'), el('h2', '', 'Prove what you know'),
        el('p', 'lm-crew-edge', G.EXAM_N + ' recalls from one subject, no lantern, ' + G.MAX_MISS + ' miss allowed. Cards you studied, due ones first.'));
      const list = el('div', 'lm-gyms');
      G.GYMS.forEach((g, sp) => {
        const cands = gymCands(g.deck), ok = G.eligible(cands), b = G.badges(S)[g.deck], due = dueIn(g.deck), tar = G.tarnished(S, g.deck, due);
        const nKnown = cands.filter(c => c.known).length;
        const r = el('button', 'lm-gym lm-choice' + (b ? ' got' : '') + (tar ? ' tarnished' : '') + (ok ? '' : ' locked'));
        r.type = 'button';
        r.style.setProperty('--ink', VO[sp][3]);
        r.append(el('span', 'lm-gym-badge'), el('b', '', g.leader + ' of ' + g.place), el('em', '', TOPIC[g.deck]), el('p', '', '“' + g.line + '”'),
          el('small', '', b ? (tar ? 'Tarnished: ' + due + ' cards due. Review, then retest.' : g.badge + '  ·  earned ' + longDate(b.at)) :
            ok ? 'Ready  ·  ' + nKnown + ' studied commands' : 'Study ' + (G.EXAM_N - nKnown) + ' more ' + TOPIC[g.deck] + ' commands first'));
        r.querySelector('.lm-gym-badge').append(ico('crown'));
        r.onclick = () => (ok ? gymExam(g.deck) : toast('Study ' + (G.EXAM_N - nKnown) + ' more ' + TOPIC[g.deck] + ' commands in a dive first'));
        list.append(r);
      });
      card.append(list, btn('Close', close, 'lm-ghost', null, 'Esc'));
    });
  }
  // the exam: its own screen, no lantern. A miss shows the answer, then asks again from memory.
  function gymExam(deck) {
    const G = GY(), g = G.byDeck(deck);
    const x = G.start(deck, G.pick(gymCands(deck)));
    if (x.ids.length < G.EXAM_N) return toast('Not enough studied commands for this gym yet');
    let typed = '', shown = null, lock = false;
    const cardAt = i => gmDiveCard(gmCard(x.ids[i]));
    const draw = () => {
      const c = cardAt(x.i), want = txt(c);
      sheet('gym-exam', card => {
        card.append(micro(g.leader + '  ·  ' + TOPIC[deck] + '  ·  ' + Math.min(x.i + 1, x.ids.length) + ' of ' + x.ids.length));
        const pips = el('div', 'lm-ev-pips');
        x.ids.forEach((_, k) => pips.append(el('i', k < x.i ? 'done' : k === x.i ? 'now' : '')));
        pips.append(el('b', '', x.miss + ' of ' + (G.MAX_MISS + 1) + ' misses'));
        const q = el('div', 'lm-ev-q');
        q.append(signEl(c));
        questionEl(q, c);
        const line = el('div', 'lm-ev-typed' + (shown === 'ok' ? ' ok' : shown ? ' bad' : ''));
        line.append(el('span', 'tx', typed), el('i', 'caret'));
        card.append(pips, q, line);
        if (x.phase === 'show') {
          const p = el('p', 'lm-ev-result bad');
          p.append(typed.trim() ? 'Not quite. It was ' : 'It was ', el('code', '', want));
          card.append(p, el('p', 'lm-quiz-info', 'Enter, then type it again from memory'));
        } else if (x.phase === 'retype') card.append(el('p', 'lm-quiz-info', 'Again, from memory  ·  this one does not change the result'));
        else card.append(el('p', 'lm-quiz-info', 'Type from memory  ·  Enter answers (an empty line is a miss)  ·  Shift+Esc leaves the exam'));
      });
      overlay.typing = true;
      overlay.locked = true;
      overlay.key = handler;
    };
    const refresh = () => { const t = overlay?.ov.querySelector('.lm-ev-typed .tx'); if (t) t.textContent = typed; };
    const next = () => {
      typed = '';
      shown = null;
      lock = false;
      const v = G.verdict(x);
      if (v) return finish(v);
      draw();
    };
    function handler(e, chord) {
      const k = e.key;
      if (lock) return true;
      if (k === 'Escape' && (e.shiftKey || (!typed && x.phase === 'ask'))) { e.preventDefault(); closeSheet(); return true; }
      if (x.phase === 'show') {
        if (k === 'Enter' || k === ' ') { e.preventDefault(); x.phase = 'retype'; typed = ''; shown = null; if (G.verdict(x)) return finish('fail'), true; draw(); }
        return true;
      }
      if (k === 'Enter') {
        e.preventDefault();
        const c = cardAt(x.i), ok = !!typed.trim() && correct(c, typed);
        if (x.phase === 'ask') {
          grade(c, ok, false, false);
          if (!ok && run()) noteMiss(c);
          save();
        }
        const was = x.phase;
        G.answer(x, ok);
        sfx(ok ? 'coin' : 'miss');
        if (was === 'retype' && !ok) { typed = ''; shown = 'bad'; draw(); return true; }
        if (!ok && was === 'ask') { shown = 'bad'; draw(); return true; }
        lock = true;
        overlay.ov.querySelector('.lm-ev-typed')?.classList.add('ok');
        later(next, 350);
        return true;
      }
      const add = s => { if (typed.length + s.length <= 90) { typed += s; refresh(); } };
      if (k === 'Backspace') { e.preventDefault(); typed = e.ctrlKey || e.altKey ? typed.replace(/\S+\s*$|\s+$/, '') : typed.slice(0, -1); refresh(); return true; }
      if (k === 'Escape') { e.preventDefault(); add('Esc'); return true; }
      if (chord) { e.preventDefault(); add('C-' + k.toLowerCase() + ' '); return true; }
      if (k === ' ' && /C-[a-z] $/.test(typed)) { e.preventDefault(); add('Space'); return true; }
      if (k.length === 1) { e.preventDefault(); add(k); return true; }
      return k !== 'Tab';
    }
    const finish = v => {
      const S = L();
      if (v === 'pass') { G.award(S, deck); jingle.badge(); }
      save();
      sheet('gym-exam ' + v, (card, close) => {
        card.append(micro(g.leader + ' of ' + g.place, v === 'pass' ? 'gold' : ''),
          el('h2', '', v === 'pass' ? 'You earned the ' + g.badge : 'Not this time'),
          el('p', '', v === 'pass' ? x.ok + ' of ' + x.ids.length + ' recalled clean with ' + x.miss + (x.miss === 1 ? ' miss' : ' misses') + '. The badge is yours: ' + TOPIC[deck] + ' is mastered.' :
            'Two misses end the exam. Those cards are scheduled for review. Study them in a dive, then come back.'));
        if (v === 'pass') { const b = el('div', 'lm-gym-badge big'); b.style.setProperty('--ink', VO[WD ? WD.LINES.findIndex(l => l.deck === deck) : 0][3]); b.append(ico('crown')); card.append(b); }
        card.append(btn('Continue', () => close(), 'lm-primary', null, 'Esc'));
      });
      overlay.enter = () => closeSheet();
    };
    sheet('gym-intro', (card, close) => {
      card.append(micro(g.leader + ' of ' + g.place), el('h2', '', '“' + g.line + '”'),
        el('p', '', G.EXAM_N + ' commands from ' + TOPIC[deck] + '. No lantern. Two misses and the exam ends.'),
        btn('Begin the exam', () => draw(), 'lm-primary', 'right', 'Enter'), btn('Not now', close, 'lm-ghost', null, 'Esc'));
    });
    overlay.enter = () => draw();
  }
  function learned(c) {
    const R = run();
    if (!c) return;
    if (R) (R.stats.grad ||= []).push(c.id);
    later(() => {
      flashText('Three recalls  ·  ' + txt(gmDiveCard(c)) + '  ·  review scheduled', 'gold');
      sfx('star');
    }, 700);
  }

  /* ------------------------------------------------------------------ rooms that are not fights */
  function sheet(cls, build, onClose) {
    closeSheet();
    const ov = el('div', 'lm-sheet lm-s-' + cls);
    const card = el('div', 'lm-card');
    card.tabIndex = -1;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    ov.append(card);
    overlay = { ov, onClose, cls };
    build(card, () => closeSheet(onClose));
    if (!card.hasAttribute('aria-label')) card.setAttribute('aria-label', card.querySelector('h2')?.textContent || 'Lumen');
    ui.append(ov);
    card.focus({ preventScroll: true });
    requestAnimationFrame(() => ov.classList.add('in'));
    return card;
  }
  function closeSheet(after) {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.ov.remove();
    if (breakAt) queueMicrotask(() => { if (!overlay) endBreak(); });   // unless another sheet took its place
    if (typeof after === 'function') after();
    else {
      paint();
      root.focus({ preventScroll: true });
    }
  }
  // The stat column, like Isaac's: damage, light, tempo, luck, guard. A stat that just changed shows an arrow.
  const STAT_ROWS = [['damage', 'Damage', 'bolt', 'Added to every clean strike'], ['light', 'Hearts', 'heart', 'The most hearts you can have'], ['tempo', 'Tempo', 'clock', 'How fast counts as a surge'],
    ['luck', 'Luck', 'leaf', 'Net holds and critical hits'], ['guard', 'Guard', 'shield', 'Shields you get on every floor: each takes one hit']];
  let statSeen = null;
  function statCol(R) {
    const st = ST(), val = { damage: (IM ? IM.BASE_DAMAGE : 3) + st.damage, light: st.light, tempo: 100 + st.tempo, luck: st.luck, guard: st.guard };
    const now = Date.now(), first = !statSeen || statSeen.run !== R.seed;
    if (first) statSeen = { run: R.seed, v: { ...val }, at: {} };
    const col = el('div', 'lm-statcol');
    col.setAttribute('role', 'group');
    col.setAttribute('aria-label', 'Stats');
    for (const [k, name, icon, what] of STAT_ROWS) {
      if (statSeen.v[k] !== val[k]) statSeen.at[k] = { dir: val[k] > statSeen.v[k] ? 1 : -1, t: now };
      statSeen.v[k] = val[k];
      const ch = statSeen.at[k], age = ch ? now - ch.t : 1e9;
      const row = el('span', 'lm-st lm-st-' + k);
      row.title = name + ' ' + val[k] + (k === 'tempo' ? '%' : '') + '  ·  ' + what;
      row.append(ico(icon), el('b', '', val[k] + (k === 'tempo' ? '%' : '')));
      if (age < 2200) {
        const ar = el('i', 'lm-st-arrow ' + (ch.dir > 0 ? 'more' : 'less'), ch.dir > 0 ? '▲' : '▼');
        ar.style.animationDelay = -age + 'ms';
        row.append(ar);
        row.classList.add(ch.dir > 0 ? 'more' : 'less');
      }
      col.append(row);
    }
    return col;
  }
  function relicEl(k, onPick, price) {
    const [name, icon, what, rar] = RELICS[k];
    const b = el(onPick ? 'button' : 'div', 'lm-relic r-' + rar);
    b.append(ico(icon), el('b', '', name), el('span', '', what), el('small', '', price != null ? price + ' pearls' : rar));
    RX('decorate', { k, b });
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

  /* ------------------------------------------------------------------ items on pedestals (isaac) */
  // The big name and the small tagline at the top of the stage, like Isaac's item banner.
  function itemBanner(it) {
    if (!ui || typeof document === 'undefined') return;
    document.querySelector('.lm-itembanner')?.remove();
    const b = el('div', 'lm-itembanner r-' + IM.rarityOf(it));
    b.setAttribute('role', 'status');
    b.append(el('b', '', it.name), el('small', '', it.tagline));
    document.body.append(b);   // outside the view: a repaint must not wipe it
    setTimeout(() => b.remove(), 3200);
  }
  // the diver holds the item up for a second, a jingle plays, the banner shows
  function holdUp(it) {
    const rar = IM.rarityOf(it);
    snd.relic(rar === 'common' ? 'rare' : rar);
    try { [0, 7, 12, 16, 19].forEach((n, i) => tone(523 * Math.pow(2, n / 12), 0, 0.16, 'triangle', 0.03, 0.34 + i * 0.07)); } catch {}
    stage?.ring?.(1.2, '#ffe39a', true);
    itemBanner(it);
    if (worldOn()) {
      wheld = { id: it.id, t0: performance.now() };
      busy = true;
      wqueue = [];
      later(() => { wheld = null; busy = false; if (mode === 'map') paint(); }, wStill() ? 600 : 1000);
    }
  }
  // take what stands on a pedestal (a priced one costs pearls). A new active item swaps with the one you hold,
  // which stays on the pedestal.
  function takeItem(key, i = 0) {
    const R = run(), r = R?.map?.rooms[key], p = r?.pedestals?.[i], it = IM && p && IM.get(p.id);
    if (!it || p.got) return false;
    if (p.price) {
      if (R.pearls < p.price) {
        nope();
        flashText(it.name + '  ·  ' + p.price + ' pearls  ·  you carry ' + R.pearls);
        return false;
      }
      R.pearls -= p.price;
    }
    found(it.id);
    if (it.kind === 'active') {
      const old = activeOf(R).id;
      if (R.bloomLeft > 0) endBloom(false);
      R.active = it.id;
      R.bloom = 0;
      p.id = old;
      p.price = 0;
      p.swapped = true;
    } else {
      gain(it.id);
      p.got = true;
    }
    if (r.t !== 'shop' && r.pedestals.every(x => x.got)) r.d = true;
    holdUp(it);
    save();
    paint();
    return true;
  }
  // pickups lying on the cleared floor: pearls, light orbs, nets (walked over in the world, taken on entering in the chart)
  const DROP = { pearl: ['pearl', 'a pearl'], orb: ['spark', 'a light orb'], net: ['net', 'a net'] };
  function collectDrop(d) {
    const R = run();
    if (!d || d.got) return;
    d.got = true;
    let text;
    if (d.kind === 'orb') {
      const n = R.hearts ? heartSure() : heal(1);
      text = n ? '+' + lt(1) : '+1 pearl';
      if (!n) pearls(1);
    } else if (d.kind === 'net' && WD) {
      R.nets = (R.nets || 0) + 1;
      text = '+1 net';
    } else text = '+' + pearls(1 + Math.floor(R.floor / 4)) + ' pearls';
    sfx('coin');
    flashText(text);
    save();
    if (ui) { refreshWallet(R); refreshPlate(); }
  }
  const collectDrops = key => (run()?.map?.drops || []).filter(d => d.room === key && !d.got).forEach(collectDrop);
  // the guardian fell: an item rises on its dais, a hole opens to the next floor, pickups wash up around the reef
  function floorClear(R) {
    const D = R.descend, M = R.map, C = L();
    if (!D || D.drop) return;
    D.drop = true;
    (C.packs ||= []);
    if (!D.packDone) C.packs.push(D.pack ? { floor: R.floor, pack: D.pack, packBefore: D.packBefore } : { floor: R.floor });
    delete D.pack;
    delete D.packBefore;
    D.packDone = true;
    const b = Object.values(M.rooms).find(r => r.t === 'boss');
    if (b) {
      b.hole = true;
      const id = IM?.roll('boss', R);
      if (id) b.pedestals = [{ id }];
    }
    const spots = Object.entries(M.rooms).filter(([, r]) => !r.hidden && r.t !== 'boss' && r.t !== 'kelp').map(([k]) => k);
    M.drops = [];
    for (let n = 0; n < 5 + (has('magnet') ? 2 : 0) && spots.length; n++) {
      const t = Math.random();
      // an orb holds a heart now, so it is a rare find
      const orb = !R.hearts || Math.random() < 0.15;
      M.drops.push({ kind: t < 0.55 ? 'pearl' : t < 0.8 || !WD ? (orb ? 'orb' : 'pearl') : 'net', room: pick(spots), got: false });
    }
    save();
  }
  // the hole in the guardian's room: down to the next floor
  function diveDown() {
    const R = run();
    if (!R?.descend || mode !== 'map' || busy) return;
    descend();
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
    const R = run();
    if (r.pedestals?.length) {
      flashText('A hidden grotto  ·  something rests on the pedestal', 'gold');
      sfx('star');
      return;
    }
    r.d = true;
    if (Math.random() < 0.6) {
      const k = rollRelic(Math.random() < 0.35 ? 'epic' : 'rare');
      getRelic(k, 'Grotto');
    } else {
      const p = pearls(8 + R.floor), l = heal(3, 0.4);
      flashText('Grotto · +' + p + ' pearls' + (R.hearts ? (l ? ', +1 heart' : '') : ', +3 light'), 'gold');
      sfx('star');
    }
    save();
  }
  function openShop(r) {
    const R = run(),
      M = R.map;
    if (!r.stock) {
      // the two items stand on pedestals in the world; only a save without them (or the chart) lists relics
      const a = r.pedestals ? null : rollRelic(null);
      let b = r.pedestals ? null : rollRelic(null);
      for (let i = 0; i < 12 && b === a && !r.pedestals; i++) b = rollRelic(null);
      r.stock = [...(r.pedestals ? [] : [{ k: 'relic', id: a }, { k: 'relic', id: b }]), { k: 'light', price: R.hearts ? 18 + 3 * R.floor : 6 }, { k: 'sonar', price: 5 }, ...(WD ? [{ k: 'net', price: WD.NET_PRICE }] : [])].map((x) => (x.k === 'relic' ? Object.assign(x, { price: RAR_PRICE[RELICS[x.id][3]] + Math.floor(R.floor / 3) }) : x));
    }
    const build = (card, close) => {
      card.append(micro('Hermit crab  ·  you have ' + R.pearls + ' pearls'), el('h2', '', 'Trade'), el('p', '', pick(['Shiny things for shiny things.', 'No refunds below the thermocline.', 'Found it in a wreck. Works fine. Mostly.', 'Pearls first, then we talk.'])));
      const row = el('div', 'lm-relics');
      const list = [...(!worldOn() && r.pedestals ? r.pedestals.map((p, i) => ({ k: 'item', i, p, price: p.price })) : []), ...r.stock];
      list.forEach((it) => {
        const can = !it.sold && !it.p?.got && R.pearls >= it.price && !(it.k === 'light' && R.light >= R.max);
        let b;
        if (it.k === 'item') {
          const d = IM.get(it.p.id);
          b = el('button', 'lm-relic r-' + IM.rarityOf(d));
          b.type = 'button';
          b.append(ico(d.icon), el('b', '', d.name), el('span', '', d.desc), el('small', '', it.p.got ? 'sold' : it.price + ' pearls'));
          b.onclick = () => { if (takeItem(M.at, it.i)) { close(); } };
          b.classList.toggle('sold', !!it.p.got);
        } else if (it.k === 'relic') b = relicEl(it.id, () => buy(it), it.sold ? null : it.price);
        else {
          b = el('button', 'lm-relic r-common');
          b.type = 'button';
          const [i, t, d] = { light: R.hearts ? ['heart', 'A heart', 'One per hermit, and not cheap'] : ['lamp', '+4 light', 'Refill your lamp'], sonar: ['sonar', 'Sonar ping', 'Find a hidden grotto: ping a wall next to a room you visited'],
            net: ['net', '+2 nets', 'Catch wild creatures from kelp beds for your crew'] }[it.k];
          b.append(ico(i), el('b', '', t), el('span', '', d), el('small', '', it.price + ' pearls'));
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
        if (R.hearts) it.sold = !!heartSure();
        else heal(4);
        it.price += 4;
        sfx('coin');
      } else if (it.k === 'net') {
        R.nets = (R.nets || 0) + 2;
        it.price += 2;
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
  const topicOf = c => TOPIC[c.deck] + (c.deck === 'nvim' && c.ctx !== 'normal' ? ' · ' + c.ctx + ' mode' : '');
  // THE SUBJECT SIGN: what a question is about, before you read a word of it: a picture, a big name in its colour,
  // and where the answer is typed. It stands over every question of the game.
  const SIGN = {
    linux: '<rect x="3" y="7" width="42" height="34" rx="6"/><path d="M11 17l8 7-8 7M23 32h12"/>',
    nvim: '<path d="M10 40V10l10-4 18 26V8M10 10l28 30V8l-6-2"/>',
    tmux: '<rect x="4" y="6" width="40" height="36" rx="5"/><path d="M25 6v29M25 20h19M4 35h40"/><path class="full" d="M4 36h40v2a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/>',
    net: '<circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c7 5 7 31 0 36M24 6c-7 5-7 31 0 36"/>',
    git: '<circle cx="14" cy="10" r="5"/><circle cx="14" cy="38" r="5"/><circle cx="35" cy="17" r="5"/><path d="M14 15v18M35 22c0 8-21 5-21 12"/>',
    c: '<path d="M18 7c-7 0-6 5-6 9s-1 8-6 8c5 0 6 4 6 8s-1 9 6 9M30 7c7 0 6 5 6 9s1 8 6 8c-5 0-6 4-6 8s1 9-6 9"/>',
  };
  function whereOf(c) {
    const k = (c.base || c).keys;
    if (c.deck === 'nvim') return c.ctx === 'normal' ? 'normal mode' : c.ctx + ' mode';
    if (c.deck === 'tmux') return /^<C-b>/.test(k) ? 'keys inside tmux, with the prefix Ctrl+b' : /^tmux\b/.test(k) ? 'command in the shell' : 'line in .tmux.conf or copy mode';
    if (c.deck === 'c') return 'read the code, type the answer';
    if (/^<C-/.test(k)) return 'keys in the shell';
    return 'command in the shell';
  }
  function signEl(c) {
    const box = el('div', 'lm-sign');
    box.style.setProperty('--ink', VO[DECK_V[c.deck] ?? 0][3]);
    box.dataset.deck = c.deck;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', TOPIC[c.deck] + ', ' + whereOf(c));
    if (box.insertAdjacentHTML) box.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 48 48" aria-hidden="true">' + (SIGN[c.deck] || SIGN.linux) + '</svg>');
    const t = el('span');
    t.append(el('b', '', TOPIC[c.deck]), el('small', '', whereOf(c)));
    box.append(t);
    return box;
  }
  function questionEl(box, c) {
    // the tmux tasks end with the name of the command, (kill-pane): right in a list, too much in a question
    const task = c.deck === 'tmux' ? c.desc.replace(/\s*\([a-z]+-[a-z]+( [^)]*)?\)$/, '') : c.desc;
    box.append(markNames(el('h2', '', sent(task))));
    if (c.quiz) {
      box.classList.add('lm-quiz');
      box.append(el('pre', 'lm-snippet', c.quiz.code));
    }
  }
  // Names in a question (new.txt, "feature", ~/Downloads, .env, example.org, localhost:8080) get their own
  // colour, so you see at a glance what the answer has to name. Code boxes and labels are left alone.
  const NAME_RE = new RegExp([
    '"[^"\\n]{1,40}"', '“[^”\\n]{1,40}”',
    "(?<=^|[\\s(])'[^'\\n]{1,30}'(?=[\\s.,;:!?)]|$)",
    '(?<![\\w/~.])(?:~|\\.{1,2})?/[\\w.~@%+-]+(?:/[\\w.~@%+-]*)*',
    '(?<![\\w/])~(?=[\\s.,;:!?)]|$)',
    '(?<![\\w.])\\.[A-Za-z][\\w-]*(?:\\.[\\w-]+)*',
    '\\blocalhost(?::\\d{2,5})?\\b',
    '\\b[\\w-]+(?:\\.[\\w-]+)+(?::\\d{2,5})?\\b',
  ].join('|'), 'g');
  const NOT_A_NAME = /^(?:e\.g|i\.e|etc|vs|\d+(?:\.\d+)?)$/i;
  function markNames(root) {
    const doc = root?.ownerDocument;
    if (!doc?.createTreeWalker) return root;
    const walk = doc.createTreeWalker(root, 4), texts = [];
    while (walk.nextNode()) {
      const t = walk.currentNode;
      if (!t.parentElement?.closest('pre, code, kbd, .lm-tag, .lm-name, .lm-quote, .lm-snippet, button')) texts.push(t);
    }
    for (const t of texts) {
      const str = t.nodeValue, parts = [];
      NAME_RE.lastIndex = 0;
      let at = 0, m;
      while ((m = NAME_RE.exec(str))) {
        const word = m[0].replace(/[.,;:]+$/, '');
        if (!word || NOT_A_NAME.test(word)) continue;
        parts.push(str.slice(at, m.index), word);
        at = m.index + word.length;
        NAME_RE.lastIndex = Math.max(at, m.index + 1);
      }
      if (!parts.length) continue;
      parts.push(str.slice(at));
      const frag = doc.createDocumentFragment();
      // a quoted message of four words or more ("No such file or directory") is a message, not a name to type
      const kind = w => /^["“']/.test(w) && w.trim().split(/\s+/).length >= 4 ? 'lm-quote' : 'lm-name';
      parts.forEach((part, i) => part && frag.append(i % 2 ? Object.assign(doc.createElement('span'), { className: kind(part), textContent: part }) : part));
      t.replaceWith(frag);
    }
    return root;
  }
  function askEl(box, a) {
    box.classList.add('lm-ask-' + a.k);
    if (a.k === 'p' && a.s) box.append(el('p', 'lm-scene', a.s));
    box.append(el('h2', '', a.q));
    if (a.k === 'c' && a.code) {
      box.classList.add('lm-quiz');
      box.append(el('pre', 'lm-snippet', a.code));
    }
  }
  function notesEl(notes) {
    const box = el('aside', 'lm-notes');
    box.setAttribute('aria-label', 'Study notes');
    const add = (label, text, code) => {
      const item = el('div'), detail = el('p');
      if (code) detail.append(el('code', '', code), ' ');
      detail.append(text);
      item.append(el('b', '', label), detail);
      box.append(item);
    };
    if (notes.use) add('In practice', sent(notes.use));
    if (notes.watch) add('Watch for', notes.watch);
    if (notes.rule) add('Keep in mind', notes.rule);
    if (notes.compare) add('Compare', notes.difference, notes.compare);
    if (notes.example) add('Example', notes.example);
    return box;
  }
  // A first visit to a side room is a short, risk-free review. Keep the
  // selected ids and position on the map so reloading never pays twice.
  function roomQuiz(r, key) {
    const all = pool(), pocket = r.t === 'pocket';
    if (!r.quiz) {
      const ids = shuffle(subjectsOf(all)).map(deck => {
        const choices = all.filter(c => c.deck === deck);
        const familiar = choices.filter(c => !needsTeach(c));
        const cards = familiar.length ? familiar : choices;
        return cards[gmPickW(cards, gmCardWeight)].id;
      });
      if (pocket && ids.length < 4) {
        const extra = shuffle(all.filter(c => !ids.includes(c.id)));
        ids.push(...extra.slice(0, 4 - ids.length).map(c => c.id));
      }
      r.quiz = { ids, index: 0, right: 0 };
      save();
    }
    const quiz = r.quiz;
    const show = () => {
      let source;
      while (quiz.index < quiz.ids.length) {
        source = all.find(c => c.id === quiz.ids[quiz.index]);
        if (source) break;
        quiz.ids.splice(quiz.index, 1);
      }
      if (!source) {
        delete r.quiz;
        if (pocket) {
          r.d = true;
          if (quiz.right && quiz.right === quiz.ids.length) pearls(2);
          gmQuest('room', 1);
        }
        closeSheet(() => {});
        arrive(key);
        if (pocket) flashText('Breathed in  ·  ' + quiz.right + ' of ' + quiz.ids.length + (quiz.right && quiz.right === quiz.ids.length ? '  ·  +2 pearls' : ''));
        return;
      }
      const c = gmDiveCard(source);
      sheet('pocket', card => {
        card.append(micro(ROOM[r.t][0] + '  ·  ' + (quiz.index + 1) + ' of ' + quiz.ids.length), signEl(c));
        let opts;
        if (c.quiz) {
          questionEl(card, c);
          const notes = learningNotes(c);
          if (notes) card.append(notesEl(notes));
          opts = gmDiveOptions(c);
        } else {
          card.append(el('h2', '', 'What does it do?'), el('code', 'lm-big-code', txt(c)));
          // Cross-listed commands and aliases can have different descriptions
          // for the same action. They cannot be wrong choices for one another.
          const descriptions = new Set([sent(c.desc)]);
          const others = shuffle(all).filter(x => {
            if (descriptions.has(sent(x.desc)) || correct(c, txt(x)) || correct(x, txt(c))) return false;
            descriptions.add(sent(x.desc));
            return true;
          });
          others.sort((a, b) => Number(b.deck === c.deck) - Number(a.deck === c.deck));
          opts = shuffle([c, ...others.slice(0, 2)]);
        }
        const list = el('div', 'lm-choices');
        opts.forEach((o, n) => {
          const b = btn(c.quiz ? o.keys : sent(o.desc), () => choose(o === c, b, list), 'lm-choice', null, String(n + 1));
          b.dataset.right = o === c ? '1' : '0';
          list.append(b);
        });
        card.append(list, el('p', 'lm-quiz-info', pocket ? (H() ? 'Each correct answer may hold a heart' : '+2 light per correct answer') + '  ·  +2 pearls for a perfect round' : 'One per subject  ·  Nothing to lose  ·  Then ' + ROOM[r.t][0]));
        card.append(btn('Back to the map', () => closeSheet(toMap), 'lm-ghost small', 'back', 'Esc'));
      }, toMap);
    };
    const choose = (ok, b, list) => {
      if (list.dataset.done) return;
      list.dataset.done = '1';
      for (const x of list.children) x.classList.add(x.dataset.right === '1' ? 'right' : 'dim');
      if (ok) {
        quiz.right++;
        if (pocket && heal(2, 0.12) && R.hearts) flashText('+1 heart', 'gold');
        sfx('coin');
      } else {
        b.classList.add('wrong');
        sfx('miss');
      }
      quiz.index++;
      save();
      setTimeout(() => {
        if (overlay?.ov.contains(list)) show();
      }, ok ? 650 : 1500);
    };
    show();
  }
  // Study once, then try it with the answer hidden. Both laps are ungraded.
  function openDiscover(r) {
    const c = gmDiveCard(gmCard(r.card));
    const C = gmState();
    if (!c || C.intro.includes(c.id) || !valid(c) || gmDayBlock() ||
        (!C.pending.includes(c.id) && (!gmNewRoom() || !gmOpenCards(c.deck).some(x => x.id === c.id)))) {
      r.d = true;
      later(() => flashText('Discovery paused · review your current cards first'), 0);
      save();
      return;
    }
    const text = txt(c), notes = learningNotes(c);
    let lap = 0,
      pos = 0;
    const build = (card, close) => {
      const v = DECK_V[c.deck] ?? 0;
      card.style.setProperty('--ink', VO[v][3]);
      const head = micro('New species  ·  ' + topicOf(c));
      head.prepend(ico('spark'));
      card.append(head, signEl(c));
      questionEl(card, c);
      const code = el('div', 'lm-learn-code');
      if (!lap) {
        for (const ch of text) code.append(el('span', '', ch === ' ' ? ' ' : ch));
      } else {
        code.classList.add('from-memory');
        code.append(el('span', 'ok'), el('span', 'hint'));
      }
      card.append(code);
      if (!lap && notes) card.append(notesEl(notes));
      const why = !lap && !c.quiz && nameEl(c);
      if (why) card.append(why);
      if (!lap && c.w && c.w !== notes?.use) card.append(el('p', 'lm-why', sent(c.w)));
      if (!lap && c.parts && c.parts.length) {
        const parts = el('div', 'lm-parts');
        for (const [k, what] of c.parts.slice(0, 4)) {
          const row = el('div');
          row.append(el('code', '', k), el('span', '', what));
          parts.append(row);
        }
        card.append(parts);
      }
      const actions = el('div', 'lm-row');
      actions.append(el('div', 'lm-laps', (lap + 1) + ' / 2'), resetButton(() => {
        pos = 0;
        refresh();
      }));
      card.append(el('div', 'lm-hint', lap === 0 ? 'Type the answer as shown' : 'Try from memory. A wrong key shows the next letter. No grade or damage.'), actions);
    };
    const refresh = () => {
      const code = $('.lm-learn-code', overlay.ov);
      if (!code) return;
      code.classList.remove('shake');
      if (lap) {
        code.firstChild.textContent = text.slice(0, pos);
        code.lastChild.textContent = '';
      } else [...code.children].forEach((s, i) => s.classList.toggle('ok', i < pos));
    };
    function handler(e, chord) {
      const keys = copyKeys(e.key, chord, text.slice(pos));
      if (!keys) return false;
      e.preventDefault();
      if (text.startsWith(keys, pos)) {
        pos += keys.length;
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
          C.lastQ = C.lastQ || {};
          C.lastQ[c.id] = C.qn || 0;
          run().stats.learned.push(c.id);
          run().newPick = run().picks || 0;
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
        if (lap) code.lastChild.textContent = text[pos] === ' ' ? '␣' : text[pos];
        code?.classList.remove('shake');
        void code?.offsetWidth;
        code?.classList.add('shake');
      }
      return true;
    }
    sheet('discover', build);
    overlay.key = handler;
  }
  /* ------------------------------------------------------------------ a card pack after every floor */
  // three cards from your own collection. one star comes far more often than two, two more than three ...
  // and a star joins the packs only once you pulled every card of the star below it: first all 1★, then 2★ appear.
  // a card you have no copy of yet is four times as likely as one you have
  const PACK_N = 3, PACK_W = [0, 100, 30, 9, 3, 1];
  const packPool = () => { const C = gmState(); return [...new Set([...C.intro, ...C.pending])].map(gmCard).filter(Boolean); };
  function packTier(pool = packPool()) {
    let t = 1;
    while (t < 5 && pool.filter(c => cardStars(c) === t).every(c => copiesOf(c) > 0)) t++;
    return t;
  }
  function rollPack() {
    const pool = packPool(), top = packTier(pool), out = [];
    const pickW = (items, w) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
    for (let i = 0; i < PACK_N; i++) {
      const stars = [1, 2, 3, 4, 5].filter(s => s <= top && pool.some(c => cardStars(c) === s && !out.includes(c.id)));
      if (!stars.length) break;
      const s = pickW(stars, stars.map(x => PACK_W[x]));
      const cs = pool.filter(c => cardStars(c) === s && !out.includes(c.id));
      out.push(pickW(cs, cs.map(c => (copiesOf(c) ? 1 : 4))).id);
    }
    return out;
  }
  // the next star and how far you are: "2★ joins the packs when every 1★ card is yours"
  function packGoal() {
    const pool = packPool(), t = packTier(pool);
    if (t >= 5) return 'Every star is in the packs.';
    const below = pool.filter(c => cardStars(c) === t);
    return '★'.repeat(t + 1) + ' joins the packs when every ' + '★'.repeat(t) + ' card is in your collection  ·  ' + below.filter(c => copiesOf(c) > 0).length + ' of ' + below.length;
  }
  // A pack waits in the lobby (L().packs) until you open it. D is that pack: { floor, pack, packBefore }.
  function openPack(after, D) {
    const C = gmState();
    C.copies = C.copies || {};
    D.pack ||= rollPack();   // rolled once: a reload shows the same pack
    save();
    if (!D.pack.length) return after();
    const all = collection(), no = new Map(all.map((e, i) => [e.c.id, i + 1]));
    const entries = collection(D.pack).sort((a, b) => cardStars(a.c) - cardStars(b.c));   // the rarest is turned last
    for (const e of entries) { e.no = no.get(e.c.id) || 0; e.of = all.length; }
    let done = false;
    function apply() {
      if (D.packBefore) return;
      D.packBefore = {};
      for (const id of D.pack) { D.packBefore[id] = C.copies[id] || 0; C.copies[id] = D.packBefore[id] + 1; }
      save();
    }
    const build = (card, close) => {
      card.append(micro(D.win ? 'You won  ·  a ' + TOPIC[D.win] + ' pack' : 'Floor ' + D.floor + ' cleared  ·  a pack from the deep', 'gold'));
      card.append(el('h2', '', D.packBefore ? 'Your pull' : 'A pack washed up'));
      if (!D.packBefore) {
        const pack = el('button', 'pk-pack');
        pack.type = 'button';
        pack.append(el('i', 'pk-foil'), ico('lamp', 'pk-lamp'), el('b', '', 'Lumen'), el('small', '', (D.win ? TOPIC[D.win] : 'floor ' + D.floor) + '  ·  ' + D.pack.length + (D.pack.length === 1 ? ' card' : ' cards')));
        pack.onclick = e => { e.stopPropagation(); open(); };
        card.append(pack, el('p', 'pk-goal', packGoal()), el('div', 'lm-hint', 'Enter or a click tears it open'));
        return;
      }
      const row = el('div', 'pk-row');
      entries.forEach((e, i) => {
        const id = e.c.id, before = D.packBefore[id] || 0, now = before + 1, s = cardStars(e.c);
        const slot = el('div', 'pk-slot s' + s);
        slot.style.setProperty('--d', (0.25 + i * 0.65).toFixed(2) + 's');
        const flip = el('div', 'pk-flip');
        const back = el('div', 'pk-back');
        back.append(ico('lamp'));
        flip.append(tradingCard(e, null), back);
        const up = finishOf(now)[1] !== finishOf(before)[1];
        const isNew = D.fresh?.includes(id);
        const tag = el('div', 'pk-tag' + (up || isNew ? ' up' : ''), isNew ? 'New  ·  learn it in your next dive' : before === 0 ? 'first copy' : up ? 'new finish  ·  ' + finishOf(now)[1] : '×' + now);
        slot.append(flip, tag);
        row.append(slot);
      });
      card.append(row, el('p', 'pk-goal', packGoal()));
      const go = btn('Continue', () => after(), 'lm-primary', 'arrow', 'Enter');
      go.classList.add('pk-go');
      card.append(go);
      done = true;
    };
    function open() {
      apply();
      snd.relic('rare');
      const best = Math.max(...entries.map(e => cardStars(e.c)));
      entries.forEach((e, i) => later(() => {
        if (overlay?.cls === 'pack') cardStars(e.c) >= 3 && cardStars(e.c) === best ? snd.relic('epic') : sfx('pop');
      }, 550 + i * 650));
      sheet('pack', build);
      overlay.locked = true;
      overlay.key = handler;
    }
    function handler(e) {
      if (e.key !== 'Enter') return false;
      e.preventDefault();
      if (!D.packBefore) open();
      else if (done) after();
      return true;
    }
    sheet('pack', build);
    overlay.locked = true;
    overlay.key = handler;
  }
  // The guardian is down: no sheet. An item pedestal, pickups and the hole to the next floor are on the map.
  // A WIN: choose one of three subjects, and a pack of it opens with at least one card you do not have yet.
  // lumen.gift: { n: packs still to choose, decks: the three on offer }. It waits in the lobby until you take it.
  function giftOf() {
    const S = L();
    return (S.gift ||= { n: S.wins ? 1 : 0 });   // a win from before the packs existed still counts
  }
  const ownCard = id => { const C = gmState(); return C.intro.includes(id) || C.pending.includes(id); };
  const openNew = deck => gmOpenCards(deck).filter(valid);
  // the next new card of a subject. None open (its base commands still settle): the next one on its path
  const nextNew = deck => openNew(deck)[0] || gmPath(deck).find(c => valid(c) && !ownCard(c.id) && !gmState().vault?.[c.id]) || null;
  function giftDecks() {
    const G = giftOf();
    if (G.decks?.length && G.decks.every(nextNew)) return G.decks;   // the offer stays the same after a reload
    const mixed = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const all = GM_DECKS.filter(nextNew), open = all.filter(d => openNew(d).length);
    G.decks = mixed(open).concat(mixed(all.filter(d => !open.includes(d)))).slice(0, 3);
    return G.decks;
  }
  // one new card always, even when today is full. More only while the day has room for them; your own cards fill the rest
  function giftPack(deck) {
    const room = Math.max(0, gmNewRoom() - 1), first = nextNew(deck);
    const fresh = [first].concat(openNew(deck).filter(c => c.id !== first?.id).slice(0, Math.min(PACK_N - 1, room))).filter(Boolean);
    const own = packPool().filter(c => c.deck === deck && !fresh.some(f => f.id === c.id)).map(c => [copiesOf(c) + Math.random(), c]).sort((a, b) => a[0] - b[0]);
    gmRunAddCards(null, fresh);
    return { win: deck, fresh: fresh.map(c => c.id), pack: fresh.map(c => c.id).concat(own.slice(0, PACK_N - fresh.length).map(x => x[1].id)) };
  }
  function takeGift(deck) {
    const G = giftOf();
    if (G.n < 1 || !giftDecks().includes(deck)) return;
    G.n--;
    (L().packs ||= []).unshift(giftPack(deck));
    delete G.decks;
    save();
    closeSheet(() => {});
    paint();
    if (ui) openPacks();
  }
  function openGift() {
    if (!ui || giftOf().n < 1 || overlay || busy || run() || mode !== 'lobby') return;
    const decks = giftDecks();
    if (!decks.length) return flashText('You have every card already', 'gold');
    save();
    sheet('gift', (card, close) => {
      card.append(micro('You won  ·  your reward', 'gold'), el('h2', '', 'Choose a subject'), el('p', '', 'You get a pack of 3 cards from it. At least one is new.'));
      const row = el('div', 'lm-gift-row');
      decks.forEach((d, i) => {
        const b = signEl({ deck: d, ctx: 'normal', keys: '' }), have = packPool().filter(c => c.deck === d).length, pick = el('button', 'lm-choice lm-gift');
        pick.type = 'button';
        pick.style.setProperty('--ink', VO[DECK_V[d]][3]);
        b.querySelector?.('small')?.replaceChildren(have + ' of ' + gmPath(d).length + ' cards');
        pick.setAttribute('aria-label', TOPIC[d] + ', ' + have + ' of ' + gmPath(d).length + ' cards');
        pick.append(b, el('kbd', '', String(i + 1)));
        pick.onclick = () => takeGift(d);
        row.append(pick);
      });
      card.append(row, btn('Later', close, 'lm-ghost', null, 'Esc'));
    });
  }
  // Packs from cleared floors wait in the lobby. Opening one is the old pack sheet, run for a pack of L().packs.
  function openPacks() {
    const C = L(), D = (C.packs || [])[0];
    if (!D || overlay || busy) return;
    openPack(() => {
      C.packs.shift();
      save();
      closeSheet(() => {});
      paint();
      if (C.packs.length) later(openPacks, 120);
    }, D);
  }
  // The item log: every item found over all dives, a silhouette for the rest.
  function openItemLog() {
    if (!IM || overlay || busy) return;
    sheet('items', (card, close) => {
      const got = L().items || {};
      const n = IM.LIST.filter(it => got[it.id]).length;
      card.append(micro('Item log  ·  ' + n + ' of ' + IM.LIST.length + ' found'), el('h2', '', 'Items'));
      const grid = el('div', 'lm-itemlog');
      for (const it of IM.LIST) {
        const f = got[it.id], cell = el('div', 'lm-itemcell r-' + IM.rarityOf(it) + (f ? '' : ' lost'));
        const art = el('span', 'lm-itemart');
        const fr = f && BS?.item?.(it.id);
        if (fr && ui) {
          const cv = document.createElement('canvas');
          cv.width = cv.height = 48;
          cv.getContext('2d').drawImage(fr.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, 48, 48);
          art.append(cv);
        } else art.append(ico(it.icon));
        cell.append(art, el('b', '', f ? it.name : '???'), el('small', '', f ? '"' + it.tagline + '"' : (it.kind === 'active' ? 'Active item' : 'Not found yet')));
        if (f) cell.title = it.name + ': ' + it.desc + (f.n > 1 ? '  ·  found ' + f.n + ' times' : '');
        grid.append(cell);
      }
      card.append(grid, btn('Close', close, 'lm-ghost', null, 'Esc'));
    });
  }
  function openDescend(got) {
    const R = run();
    R.descend ||= { got };
    if (!R.descend.opts || R.descend.drop) {
      floorClear(R);
      busy = false;
      mode = 'map';
      paint();
      music();
      if (!R.descend.said) {
        R.descend.said = true;
        snd.collect();
        later(() => flashText('Guardian down  ·  take what it left, then find the hole', 'gold'), 400);
      }
      return;
    }
    // a save that was in the middle of the old pick sheet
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
      RX('descend', { card, again: () => openDescend(got) });
    });
    overlay.locked = true;
  }
  function descend() {
    const R = run();
    overlay = null;
    $('.lm-sheet', ui)?.remove();
    R.descend = null;
    R.floor++;
    // the guardian's light becomes yours. with hearts: one time in four
    if (R.hearts) {
      if (heal(1, 0.25 + (has('heart') ? 0.25 : 0))) later(() => flashText('The guardian’s heart is yours  ·  +1 heart', 'gold'), 900);
    } else {
      R.max += 1;
      R.light += 1;
    }
    if (!R.hearts && has('heart')) {
      R.max += nOf('heart');
      R.light += nOf('heart');
    }
    stage?.dive();
    snd.dive();
    newFloor(false);
  }

  /* ------------------------------------------------------------------ painting */
  function flashText(s, cls = '') {
    // in a fight the message box says it, like a battle in a handheld game
    if (cls !== 'big' && say(s, cls)) return;
    ui?.querySelector('.lm-flash' + (cls ? '.' + cls : ':not(.gold,.big,.bad)'))?.remove();
    const f = el('div', 'lm-flash ' + cls, s);
    (ui?.querySelector('.lm-feedback') || ui || document.body).append(f);
    setTimeout(() => f.remove(), cls === 'big' ? 1300 : 2100);
  }
  /* ------------------------------------------------------------------ the battle message box */
  // One line of the box. Its letters appear one after another; the delay is relative to now,
  // so a repaint keeps a line exactly as far typed as it was.
  function typedLine(text, delay, cls = '') {
    const p = el('p', 'lm-say' + (cls ? ' ' + cls : ''));
    p.setAttribute('aria-label', text);
    p.style.setProperty('--d', Math.round(delay) + 'ms');
    let i = 0;
    for (const ch of text) {
      const s = el('span', '', ch);
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i++);
      p.append(s);
    }
    return p;
  }
  function fillBox(box) {
    const now = performance.now();
    box.replaceChildren();
    box.classList.toggle('talking', !!intro);
    if (intro) {
      intro.lines.forEach((line, i) => box.append(typedLine(line, intro.t.at[i] - (now - intro.at))));
      box.append(el('i', 'lm-say-more'));
      return;
    }
    const lines = talk.filter(x => now < x.at + x.ms).slice(-2);
    if (lines.length) {
      box.classList.add('talking');
      for (const x of lines) box.append(typedLine(x.text, x.at - now, x.cls));
      return;
    }
    const idle = !Q || !run()?.foe ? '' : Q.phase === 'ask' ? 'What will ' + DIVERS[diver()][0] + ' do?'
      : Q.phase === 'wrong' ? 'It hit back! Recall it again.' : Q.phase === 'teach' ? 'Copy it once. No turn passes.'
      : Q.phase === 'retype' ? 'From memory now!' : Q.phase === 'choose' ? 'Choose a tactic!' : '';
    if (idle) box.append(typedLine(idle, -1e5, 'idle'));
  }
  function msgBox() {
    const box = el('div', 'lm-msgbox');
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    fillBox(box);
    return box;
  }
  // a line for the message box: a second one waits until the first is typed out
  function say(text, cls = '', ms = 2600) {
    const box = mode === 'fight' && ui?.querySelector('.lm-msgbox');
    if (!PB || !box) return false;
    const now = performance.now();
    talk = talk.filter(x => now < x.at + x.ms);
    const last = talk[talk.length - 1];
    const at = last ? Math.max(now, last.at + PB.typeMs(last.text) + 120) : now;
    talk.push({ text, cls: cls === 'big' ? 'gold' : cls, at, ms });
    talk = talk.slice(-3);
    fillBox(box);
    later(() => {
      const b = mode === 'fight' && ui?.querySelector('.lm-msgbox');
      if (b) fillBox(b);
    }, at - now + ms + 40);
    return true;
  }
  // a fresh fight opens with its lines typing out; the question waits, so the clock does too
  function startIntro(foe, pm) {
    intro = netFx = null;
    talk = [];
    if (!PB || !ui) return;
    const f = run().floor;
    const note = foe.pack?.affix === 'rival' ? (foe.pack.n === 1 ? '"' + foe.pack.lines[0] + '"' : '') : foe.pack?.n === 1 ? (foe.pack.affix === 'haunted' ? 'Your misses lead the pack!' : 'Commands that look alike. Tell them apart!')
      : foe.echo ? 'You missed this one before.' : foe.chain ? foe.chainName + ': ' + foe.chain.length + ' phases.' : '';
    const lines = PB.intro({ name: foe.name, wild: foe.wild && WD.nameOf(foe.wild.sp, foe.wild.stage, foe.wild.species), boss: foe.boss,
      pack: foe.pack, partner: pm && (foe.pack?.n || 1) === 1 ? WD.monName(pm) : null, note, rival: foe.pack?.affix === 'rival' ? foe.pack.rival : null });
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = (startIntro.n = (startIntro.n || 0) + 1);
    intro = { id, lines, t: PB.timing(lines, { vs: !!foe.boss, reduced }), at: performance.now(), boss: !!foe.boss,
      vs: foe.boss ? { name: foe.chainName || foe.name, sub: 'Guardian of floor ' + f } : null, tips: [] };
    later(() => endIntro(id), intro.t.end);
  }
  function endIntro(id) {
    if (!intro || (id != null && intro.id !== id)) return;
    const tips = intro.tips;
    intro = null;
    ui?.classList.remove('lm-intro-on');
    if (mode !== 'fight' || !Q) return;
    // the question appears now: its timer (surge, speed rounds) starts now
    Q.tShown = performance.now();
    const foe = run()?.foe;
    if (foe?.q) foe.q.shown = Date.now();
    save();
    paint();
    for (const [k, text] of tips) tip(k, text);
  }
  // the VS slash of a guardian fight, a trainer battle
  function vsEl(vs) {
    const box = el('div', 'lm-vs');
    box.setAttribute('aria-hidden', 'true');
    const band = el('div', 'lm-vs-band');
    band.append(el('small', '', vs.sub), el('b', '', vs.name));
    box.append(band, el('i', 'lm-vs-mark', 'VS'));
    box.style.setProperty('--age', -Math.round(performance.now() - intro.at) + 'ms');
    return box;
  }
  function flashDamage(n) {
    if (!ui) return;
    const f = el('div', 'lm-dmg', '−' + n);
    const position = stage?.target?.();
    if (position) {
      f.style.left = position.x + '%';
      f.style.top = position.y + '%';
      f.style.right = 'auto';
      f.style.translate = '-50% -50%';
    }
    ui.append(f);
    setTimeout(() => f.remove(), 1000);
  }
  // a very fast clean recall: a gold flash over the screen
  function critFlash() {
    if (!ui) return;
    const f = el('div', 'lm-crit-flash');
    ui.append(f);
    setTimeout(() => f.remove(), 700);
    try { tone(660, 1320, 0.14, 'triangle', 0.04); } catch {}
  }
  // numbers and bars that move rather than jump; with reduced motion they jump
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tweenNum(node, to, ms, fmt = String) {
    if (!node) return;
    const from = node.dataset.v != null ? +node.dataset.v : to;
    node.dataset.v = to;
    if (node._tw) cancelAnimationFrame(node._tw);
    if (calm() || from === to || !PB) return void (node.textContent = fmt(to));
    const t0 = performance.now();
    const step = () => {
      const p = (performance.now() - t0) / ms;
      node.textContent = fmt(PB.ticker(from, to, p));
      node._tw = p < 1 && node.isConnected ? requestAnimationFrame(step) : 0;
    };
    step();
  }
  function tweenXp(bar, from, to, ms) {
    if (!bar) return;
    if (calm()) return void bar.style.setProperty('--xp', to.toFixed(3));
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      bar.style.setProperty('--xp', (from + (to - from) * p).toFixed(3));
      if (p < 1 && bar.isConnected) requestAnimationFrame(step);
    };
    step();
  }
  // the creature faints, then the box tells the exp and a level. returns how long the room waits
  function faintSequence(foe, exp) {
    if (!PB || !ui || mode !== 'fight' || !ui.querySelector('.lm-msgbox')) return 0;
    $('.lm-plate', ui)?.classList.add('lm-faint');
    $('.lm-fightpage', ui)?.classList.add('lm-fainting');
    const rv = foe.pack?.affix === 'rival' ? foe.pack : null;
    const lines = [(rv ? rv.rival + "'s " : '') + PB.faintLine(foe.trainer ? WD.nameOf(foe.wild.sp, foe.wild.stage, foe.wild.species) : foe.name, catchable(foe)), ...(exp ? PB.expLines(exp) : [])];
    if (rv && rv.n === rv.total) lines.push('You defeated ' + rv.rival + '!', '"' + rv.lines[1] + '"');
    let wait = 250;
    lines.forEach(l => { say(l, /gained|grew/.test(l) ? 'gold' : '', 3200); wait += PB.typeMs(l) + 450; });
    if (exp) {
      const bar = $('.lm-pk-xp i', ui), lead = 250 + PB.typeMs(lines[0]) + 450;
      const lead2 = lead + PB.typeMs(lines[1] || '') + 450;
      if (exp.levels > 0) {
        later(() => tweenXp(bar, exp.f0, 1, 600), lead);
        later(() => {
          tweenXp(bar, 0, exp.f1, 500);
          levelPanel(exp);
          try { tone(523, 1046, 0.35, 'triangle', 0.04); tone(784, 1568, 0.4, 'triangle', 0.03, 0.12); } catch {}
        }, lead2 + 250);
        wait += 1700;
      } else later(() => tweenXp(bar, exp.f0, exp.f1, 700), lead - 300);
    }
    return Math.min(6500, wait);
  }
  // a small stats panel when the partner grows a level
  function levelPanel(exp) {
    if (!ui) return;
    const { pm } = exp, st = WD.posOf(pm), evo = WD.evoOf(pm).find(l => l > pm.lvl), shapes = WD.BS && pm.species ? WD.BS.get(pm.species).line.length : 3;
    const box = el('div', 'lm-lvl');
    box.setAttribute('role', 'status');
    box.append(el('b', '', exp.name + '  Lv ' + exp.from + ' → ' + exp.to));
    for (const [k, v] of [['Next level', WD.need(pm.lvl) + ' EXP'], ['Shape', 'Stage ' + (st + 1) + ' of ' + shapes], ['Evolves', evo ? 'at Lv ' + evo : 'fully grown']]) {
      const r = el('p');
      r.append(el('span', '', k), el('i', '', v));
      box.append(r);
    }
    ui.append(box);
    setTimeout(() => box.remove(), 3600);
  }
  function refreshWallet(R) {
    const wallet = $('.lm-wallet', ui);
    if (wallet) {
      $('b', wallet).textContent = String(R.pearls);
      $('small', wallet).textContent = R.pearls === 1 ? 'pearl' : 'pearls';
      wallet.classList.add('paid');
    }
    return wallet;
  }
  function tideImpact(R, n) {
    if (!ui) return;
    const wallet = refreshWallet(R);
    if (!wallet) return;
    const award = $('.lm-tide-award', ui);
    if (award) {
      award.append(ico('pearl'), el('span', '', n === 2 ? 'Bet won  ·  +2 pearls' : '+1 pearl'));
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = stage?.target?.();
    if (!from) return;
    const end = $('svg', wallet).getBoundingClientRect();
    const x = from.x * innerWidth / 100, y = from.y * innerHeight / 100;
    const dx = end.x + end.width / 2 - x, dy = end.y + end.height / 2 - y;
    for (let i = 0; i < n; i++) {
      const pearl = el('i', 'lm-flying-pearl');
      pearl.style.left = x + 'px';
      pearl.style.top = y + 'px';
      ui.append(pearl);
      const flight = pearl.animate([
        { transform: 'scale(.35)' },
        { transform: 'translate(' + (dx * .5 - 58 + i * 75) + 'px,' + (dy * .5 - 48) + 'px) scale(1.3)' },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)' },
      ], { duration: 370, delay: i * 68, easing: 'ease-in-out', fill: 'backwards' });
      flight.onfinish = () => pearl.remove();
    }
  }
  function showClear(last, boss) {
    const page = $('.lm-fightpage', ui);
    if (!page) return;
    refreshWallet(run());
    page.classList.add('lm-cleared');
    const banner = el('div', 'lm-clear');
    const label = last.flawless ? 'Flawless' : boss ? 'Guardian defeated' : last.wild ? 'Chased off' : 'Room clear';
    const payout = micro('+' + (last.total ?? last.pearls) + ' pearls' + (last.total == null ? '' : ' this room'), 'gold');
    payout.prepend(ico('pearl'));
    banner.setAttribute('role', 'status');
    banner.append(el('b', '', label), payout);
    page.append(banner);
  }
  function showBanner(title, sub) {
    if (!ui) return;
    const b = el('div', 'lm-banner');
    b.append(el('small', '', sub), el('b', '', title));
    ui.append(b);
    later(() => b.classList.add('out'), 2200);
    setTimeout(() => b.remove(), 3000);
  }
  function lightBar(R) {
    const box = el('div', 'lm-light');
    box.setAttribute('role', 'img');
    if (R.hearts) {
      box.classList.add('hearts');
      const row = el('span', 'lm-hearts');
      for (let i = 0; i < R.max; i++) row.append(ico('heart'));
      box.append(row, el('span', 'lm-shields'));
    }
    const bar = el('div', 'lm-light-bar');
    bar.style.setProperty('--ticks', Math.min(32, R.max));
    bar.append(el('i'));
    box.append(ico('lamp'), bar, el('b'));
    setLight(box, R);
    return box;
  }
  function setLight(box, R) {
    box.title = R.light + ' of ' + R.max + (R.hearts ? ' hearts' : ' light');
    if (R.hearts) {
      [...box.querySelectorAll('.lm-hearts > *')].forEach((x, i) => x.classList.toggle('on', i < R.light));
      const n = shieldsOf(R), sh = $('.lm-shields', box);
      sh.replaceChildren(...Array.from({ length: n }, () => ico('shield')));
      sh.title = n + (n === 1 ? ' shield: it takes' : ' shields: each takes') + ' one hit for you';
      if (n) box.title += ', ' + n + (n === 1 ? ' shield' : ' shields');
    }
    box.setAttribute('aria-label', box.title);
    box.classList.toggle('low', R.light <= Math.max(2, R.max * 0.25));
    $('.lm-light-bar i', box).style.width = Math.max(0, (100 * R.light) / R.max) + '%';
    const lb = $('b', box);
    if (mode === 'fight') tweenNum(lb, R.light, 450, n => n + '/' + R.max);
    else lb.textContent = R.light + '/' + R.max;
    if (PB) box.dataset.tone = PB.tone(R.light / R.max);
    // a quiet alarm each time the light drops while under a quarter
    if (mode === 'fight' && lowLight != null && R.light < lowLight && R.light > 0 && R.light / R.max < 0.25) {
      try { tone(988, 988, 0.09, 'square', 0.022); tone(988, 988, 0.09, 'square', 0.022, 0.16); } catch {}
    }
    lowLight = R.light;
  }
  let lowLight = null;
  function setHealth(row, foe) {
    row.setAttribute('aria-label', foe.name + ' · ' + foe.hp + ' of ' + foe.max + ' health');
    $('.lm-hp i', row).style.width = (100 * foe.hp) / foe.max + '%';
    if (PB) row.dataset.tone = PB.tone(foe.hp / foe.max);
    tweenNum($('small', row), foe.hp, 500);
  }
  // Keep the bars mounted through impact so the loss animates before the next question.
  function refreshPlate() {
    if (!ui || mode !== 'fight') return;
    const R = run(), light = $('.lm-light', ui), health = $('.lm-hprow', ui);
    if (light && R) setLight(light, R);
    if (health && R?.foe) setHealth(health, R.foe);
  }
  function resetButton(clear) {
    const b = btn('Reset input', () => {
      clear();
      root.focus({ preventScroll: true });
    }, 'lm-ghost small lm-reset', 'reset');
    b.title = 'Clear this attempt and resume typing on the same question';
    b.setAttribute('aria-label', 'Reset input');
    return b;
  }
  function resetAnswer() {
    if (!Q || overlay || Q.phase === 'done') return;
    if (Q.phase === 'wrong') {
      if (!busy) startRetype();
      return;
    }
    // Keep the original timer and any lantern charge. No new turn or grade.
    busy = false;
    Q.typed = '';
    Q.t0 = Q.emptyAt = Q.pos = 0;
    Q.hintAt = null;
    updateAnswer();
  }
  function tideMeter(R) {
    const step = tideStep(), firing = !!R.foe?.strike?.tide;
    const filled = firing ? step : R.combo % step;
    const bar = el('div', 'lm-tide-meter' + (firing ? ' firing' : canBreak(R) ? ' ready' : ''));
    bar.title = 'Every ' + step + ' clean recalls earn a pearl. Bet to win two. A miss resets your streak.';
    const gems = el('span');
    for (let i = 0; i < step; i++) gems.append(el('i', i < filled ? 'lit' : ''));
    bar.append(ico('wave'), el('b', '', 'Tidebreak'), gems,
      el('small', '', canBreak(R) ? 'Ready' : filled + '/' + step));
    return bar;
  }
  function hud() {
    const R = run(),
      z = zoneOf(R.floor);
    const top = el('header', 'lm-hud');
    const left = el('div', 'lm-hud-l');
    const pause = btn('', openPause, 'lm-round', 'pause');
    pause.setAttribute('aria-label', 'Pause dive');
    pause.title = 'Pause dive (Shift + Esc)';
    left.append(pause);
    const where = el('div', 'lm-where');
    where.append(el('b', '', z.name), el('span', '', 'Floor ' + R.floor + '  ·  ' + depthOf(R).toLocaleString('en') + ' m'));
    { const bi = bagInfo(R); if (bi) where.append(el('span', 'lm-lap', (R.goal ? goalOf(R).done + '/' + goalOf(R).all + ' cards' : 'Lap ' + bi.lap) + ' ' + '★'.repeat(bi.tier))); }
    left.append(where);
    if (mode === 'map') left.append(btn('My cards', () => openCodex(), 'lm-ghost small', 'book'));
    if (mode === 'map') left.append(btn('Missions', openMissions, 'lm-ghost small lm-open-missions', 'anchor', 'M'));
    if (mode === 'map' && WD) left.append(btn('Crew', openCrew, 'lm-ghost small', 'school', 'C'));
    if (mode === 'fight' && Q) {
      if (typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const camera = btn('', () => stage?.camera?.(), 'lm-round lm-camera');
        const lens = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, class: 'lm-ico' });
        lens.append(S('path', { d: 'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z' }), S('circle', { cx: 12, cy: 13, r: 4 }));
        camera.title = 'Change camera · Drag the water to orbit or tap a creature for a close-up';
        camera.setAttribute('aria-label', camera.title);
        camera.append(lens);
        left.append(camera);
      }
      const reset = resetButton(resetAnswer);
      reset.disabled = Q.phase === 'done' || Q.phase === 'choose';
      left.append(reset);
      if (WD) left.append(btn('Types', () => openTypes(), 'lm-ghost small lm-types-btn', 'school'));
      // after a clean answer: take that card out of this dive and the next
      if (R.lastClean) {
        const kb2 = btn('Known', knowIt, 'lm-ghost small lm-know-btn', 'check');
        kb2.title = 'You answered the last card clean. Mark it as known: it stays out of this dive and the next one.';
        left.append(kb2);
      }
    }
    const mid = el('div', 'lm-hud-m');
    if (mode !== 'fight') mid.append(lightBar(R));
    if (mode === 'fight' && Q && catchable(R.foe)) {
      const tag = el('div', 'lm-round-progress lm-wild-tag');
      tag.append(ico('kelp'), el('b', '', 'Wild'), el('span', '', 'weaken it · ↑ net · → swim away'));
      mid.append(tag);
    } else if (mode === 'fight' && Q && R.foe) {
      const { answers, subjects, boss } = R.foe;
      const progress = el('div', 'lm-round-progress');
      const goal = roomGoal(boss);
      progress.append(el('b', '', Math.min(answers.length, goal) + '/' + goal));
      for (const d of subjects) {
        const done = answers.includes(d);
        const label = el('span', done ? 'done' : d === Q.c?.deck ? 'current' : '', TOPIC[d]);
        label.style.setProperty('--ink', VO[DECK_V[d]][3]);
        progress.append(label);
      }
      const left = subjects.filter(d => !answers.includes(d)).map(d => TOPIC[d]);
      progress.title = 'At least ' + goal + ' answers per room. ' + (left.length ? 'Still to cover · ' + left.join(', ') : 'Every subject covered.');
      progress.setAttribute('aria-label', progress.title);
      mid.append(progress);
    }
    const right = el('div', 'lm-hud-r');
    const pe = el('span', 'lm-stat lm-wallet');
    pe.append(ico('pearl'), el('b', '', String(R.pearls)), el('small', '', R.pearls === 1 ? 'pearl' : 'pearls'));
    pe.title = 'pearls: the hermit trades them, the rest goes into your bank when the dive ends';
    const so = el('span', 'lm-stat');
    so.append(ico('sonar'), el('b', '', String(R.sonar || 0)), el('small', '', R.sonar === 1 ? 'ping' : 'pings'));
    so.title = 'sonar pings: find hidden grottos (P on the map)';
    const band = el('span', 'lm-band');
    band.setAttribute('role', 'img');
    band.title = 'the band: every clean strike in a row brings in a player';
    for (let i = 0; i < 5; i++) band.append(el('i', i < 1 + Math.min(4, R.combo) ? 'on' : ''));
    if (R.combo) band.append(el('b', '', '×' + R.combo));
    band.setAttribute('aria-label', 'Combo ' + R.combo);
    if (R.combo && R.foe?.strike?.helped === false) band.classList.add('gain');
    if (mode !== 'fight') right.append(band);
    if (BN) right.append(BN.scoreEl(R, bHost));
    right.append(pe, so);
    if (WD && R.nets != null) {
      const ne = el('span', 'lm-stat lm-nets');
      ne.append(ico('net'), el('b', '', String(R.nets)), el('small', '', R.nets === 1 ? 'net' : 'nets'));
      ne.title = 'nets: catch wild creatures from kelp beds (↑ in a wild fight). The hermit sells more';
      right.append(ne);
    }
    if (EV) right.append(...EV.hud(R));
    const rel = el('div', 'lm-relicbar');
    const counts = {};
    for (const k of R.relics) counts[k] = (counts[k] || 0) + 1;
    for (const [k, n] of Object.entries(counts)) {
      if (!RELICS[k]) continue;
      const s = el('span', 'r-' + RELICS[k][3]);
      s.dataset.relic = k;
      s.append(ico(RELICS[k][1]));
      if (n > 1) s.append(el('b', '', String(n)));
      s.title = RELICS[k][0] + ': ' + RELICS[k][2];
      rel.append(s);
    }
    RX('bar', rel);
    top.append(left, mid, right);
    const wrap = el('div', 'lm-hudwrap');
    wrap.append(top);
    if (mode === 'fight') {
      // your side of the battle: the partner's name, level, type and exp, your light as its HP
      const pilot = el('div', 'lm-pilot lm-pk');
      const pm = WD?.partner(L());
      const who = DIVERS[diver()][0];
      pilot.style.setProperty('--ink', pm ? VO[pm.sp][3] : DIVERS[diver()][2]);
      const card = el('div', 'lm-pk-card');
      const top = el('div', 'lm-pk-top');
      const name = el('b', '', pm ? WD.monName(pm) + (pm.lum ? ' ✦' : '') : who);
      name.prepend(ico(pm || R.companion != null ? 'school' : 'fin'));
      if (pm) name.title = WD.monName(pm) + ' (Lv ' + pm.lvl + ') swims with you. Clean answers in ' + TOPIC[WD.LINES[pm.sp].deck] + ' hit harder.';
      else if (R.companion != null) name.title = FOES[R.companion] + ' is swimming with you after a flawless clear.';
      top.append(name);
      if (pm) top.append(el('em', '', 'Lv ' + pm.lvl));
      card.append(top);
      if (pm) {
        const sub = el('div', 'lm-pk-sub');
        sub.append(WD.typeChip(wildHelp(), pm.sp), el('span', 'lm-pk-with', 'with ' + who));
        card.append(sub);
      }
      const light = lightBar(R);
      light.classList.add('lm-pk-hp');
      card.append(light);
      if (pm) {
        const xp = el('div', 'lm-pk-xp');
        xp.title = (WD.need(pm.lvl) - pm.xp) + ' xp to Lv ' + (pm.lvl + 1);
        const bar = el('i');
        bar.style.setProperty('--xp', (pm.xp / WD.need(pm.lvl)).toFixed(3));
        xp.append(el('small', '', 'EXP'), bar);
        card.append(xp);
      }
      const more = el('div', 'lm-pk-more');
      more.append(tideMeter(R), band, rel);
      card.append(statCol(R));
      if (BN) more.append(BN.pips(R, bHost));
      pilot.append(card, more);
      wrap.append(pilot);
    } else {
      wrap.append(rel);
      if (mode === 'map') wrap.append(statCol(R));
    }
    return wrap;
  }
  /* ------------------------------------------------------------------ the walkable reef (pokemon) */
  // The floor as a tile world (64-lumen-world.js): you walk the diver room to room, stepping into a
  // creature's chamber starts its fight, a feature in the middle of a chamber opens with Enter (or by
  // walking into it), and tall kelp can rustle into a wild encounter. Rooms, reach and every rule stay
  // the dive's: this only decides when goRoom() is called. Tab or the button shows the sonar chart.
  const STEP_MS = 140;
  const SIGHT = 5.4;   // how far you see, in tiles: a room around you
  // WALKING: the diver follows the keys that are really down (the last one pressed leads), not the key repeat of
  // the system. It moves at one speed; the next step takes over exactly where the last one ended, so there is no
  // stop at the tiles. A tap is one step, also when it comes during a step.
  let wheldKeys = [], wcarry = 0, wbumped = '';
  const walkStop = () => { wheldKeys = []; wqueue = []; };
  const walkUp = (e) => {
    if (e.key === 'Meta') return walkStop();   // macOS keeps the key-ups of a shortcut to itself
    wheldKeys = wheldKeys.filter((h) => h.code !== e.code);
    wbumped = '';
  };
  globalThis.addEventListener?.('keyup', walkUp);
  globalThis.addEventListener?.('blur', walkStop);
  const W_ACT = { ArrowRight: 'r', d: 'r', l: 'r', ArrowLeft: 'l', a: 'l', h: 'l', ArrowDown: 'd', s: 'd', j: 'd', ArrowUp: 'u', w: 'u', k: 'u' };
  const W_FOE = ['fight', 'boss', 'echo', 'shoal'];
  // wlive: the world was on screen at the last paint, so a repaint must not replay its entrance
  let wlive = false;
  let wcache = null, wcv = null, wraf = 0, wanim = null, wqueue = [], wsteps = 0, walert = null, wflash = 0,
    wbubbles = [], wlast = 0, wsaveT = 0, wcam = null, wT = 44, wdlg = null, wdlgText = null, wdlgShown = -1, wnpc = null,
    wpuffs = [], wfloor = '', wfadeAt = 0, wheld = null;
  const worldOn = () => !!(LW && ui && typeof requestAnimationFrame === 'function');
  const viewOf = M => (worldOn() && M.view !== 'chart' ? 'world' : 'chart');
  const wStill = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the tiles of this floor (rebuilt from the rooms and the seed), and the diver standing where the dive says
  function worldOf(R) {
    const M = R.map;
    M.world ||= { seed: (Math.random() * 2 ** 31) >>> 0 };
    const S = M.world;
    const sig = Object.keys(M.rooms).filter(k => !M.rooms[k].hidden).join('|');
    if (!wcache || wcache.map !== M || wcache.sig !== sig) wcache = { map: M, sig, W: LW.build(M, S.seed, R.floor) };
    const W = wcache.W;
    // a beaten creature is gone, and its place is free to walk on
    for (const c of Object.values(W.rooms)) {
      const r = M.rooms[c.key];
      if (r?.d && W_FOE.includes(r.t) && LW.tile(W, c.cx, c.cy) === LW.FEATURE) W.t[c.cy * W.w + c.cx] = LW.SAND;
    }
    if (!S.props) S.props = LW.genProps(W, M, R.floor, { known: gateCards().length > 0, trainers: false, loot: LOOT_PER_FLOOR, seal: !!R.hearts });
    W.props = S.props;
    // the last diver is beaten: the way to the guardian opens
    if (mode === 'map' && !overlay && !diversLeft(R)) for (const p of S.props) if (p.seal && !p.open) {
      p.open = true;
      worldSaveSoon();
      sfx('star');
      later(() => flashText('The last diver is beaten  ·  the way to the guardian is open', 'gold'), 300);
    }
    syncItems(R, W);
    if (S.tf && !R.foe && mode === 'map') worldTrainerDone(R, S);
    if (S.px == null || !LW.walkable(W, S.px, S.py)) Object.assign(S, LW.spawn(W, M), { qx: null });
    const here = LW.roomAt(W, S.px, S.py);
    // a fight, the chart or a sonar ping moved you: stand in that room (a half-done room quiz keeps you at its door)
    if (here !== M.at && !busy && !(here === M.cur && M.rooms[here]?.quiz) && M.rooms[M.at]) {
      const p = LW.nearest(W, M.at, S.px, S.py);
      if (p) {
        S.px = p.px;
        S.py = p.py;
        S.qx = null;
        wanim = null;
        wqueue = [];
      }
    }
    if (!busy && !M.rooms[M.cur]?.quiz) M.cur = M.at;
    // your partner swims one tile behind
    if (S.qx == null || Math.abs(S.qx - S.px) + Math.abs(S.qy - S.py) > 1 || !LW.walkable(W, S.qx, S.qy)) {
      const back = { u: 'd', d: 'u', l: 'r', r: 'l' }[S.f || 'd'];
      const spot = [back, 'l', 'r', 'u', 'd'].map(f => LW.ahead(S.px, S.py, f)).find(([x, y]) => LW.walkable(W, x, y)) || [S.px, S.py];
      [S.qx, S.qy] = spot;
      S.qf = S.qx < S.px ? 'r' : 'l';
    }
    return W;
  }
  // pedestals, the hole to the next floor and the floor's pickups stand on tiles of their room; the rooms hold the truth
  function syncItems(R, W) {
    const M = R.map, props = M.world.props;
    if (!IM) return;
    const find = (k, room, i) => props.find(p => p.k === k && p.room === room && p.i === i);
    const used = new Set(props.filter(p => !p.gone).map(p => mk(p.x, p.y)));
    const spot = (c, want) => {
      for (const [x, y] of want) {
        if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1 || !LW.walkable(W, x, y) || used.has(mk(x, y))) continue;
        used.add(mk(x, y));
        return [x, y];
      }
      return null;
    };
    for (const [key, r] of Object.entries(M.rooms)) {
      const c = W.rooms[key];
      if (!c || r.hidden) continue;
      (r.pedestals || []).forEach((ped, i) => {
        let p = find('pedestal', key, i);
        if (!p) {
          const want = r.t === 'treasure' ? [[c.cx, c.cy]] : r.t === 'shop' ? [[c.cx + (i ? 1 : -1), c.cy + 1], [c.cx + (i ? 2 : -2), c.cy + 1]] : [[c.cx, c.cy + 1], [c.cx + 1, c.cy + 1], [c.cx - 1, c.cy + 1]];
          const xy = spot(c, want);
          if (!xy) return;
          props.push(p = { id: 'i' + key + '/' + i, k: 'pedestal', room: key, i, x: xy[0], y: xy[1] });
        }
        p.item = ped.id;
        p.price = ped.price || 0;
        p.gone = !!ped.got;
      });
      if (r.hole && !find('hole', key, 0)) {
        const xy = spot(c, [[c.cx + 2, c.cy + 1], [c.cx - 2, c.cy + 1], [c.cx, c.cy - 1]]);
        if (xy) props.push({ id: 'h' + key, k: 'hole', room: key, i: 0, x: xy[0], y: xy[1] });
      }
    }
    (M.drops || []).forEach((d, i) => {
      let p = find('drop', d.room, i);
      if (!p && !d.got) {
        const c = W.rooms[d.room];
        const free = c ? LW.spots(W, c, false).filter(([x, y]) => !used.has(mk(x, y))) : [];
        if (!free.length) return;
        const [x, y] = free[Math.floor(LW.hash(W.seed, i, c.cx, 77) * free.length)];
        used.add(mk(x, y));
        props.push(p = { id: 'd' + i, k: 'drop', room: d.room, i, x, y, kind: d.kind });
      }
      if (p) p.gone = !!d.got;
    });
  }
  const worldSaveSoon = () => {
    clearTimeout(wsaveT);
    wsaveT = setTimeout(save, 700);
  };
  function worldBump(why) {
    // leaning on a wall with the key held bumps once
    const S = run()?.map?.world, at = S ? S.f + mk(S.px, S.py) : '';
    if (at && wbumped === at) return;
    wbumped = at;
    try { tone(110, 70, 0.08, 'sine', 0.03); } catch {}
    if (why) flashText(why);
  }
  function worldStep(f) {
    const R = run(), M = R?.map;
    if (!M || busy || overlay || wdlg || mode !== 'map') return;
    if (wanim) {
      wqueue = [f];
      return;
    }
    const W = worldOf(R), S = M.world;
    S.f = f;
    const [nx, ny] = LW.ahead(S.px, S.py, f);
    const key = LW.roomAt(W, nx, ny), here = LW.roomAt(W, S.px, S.py), k = LW.tile(W, nx, ny);
    if (k === LW.FEATURE) return worldUse(true);
    if (LW.propAt(W, nx, ny) && LW.solid(LW.propAt(W, nx, ny))) return worldBump();
    if (!LW.walkable(W, nx, ny) || !key) return worldBump();
    const r = M.rooms[key];
    if (key !== here && key !== M.at && !reach(M, r)) {
      wqueue = [];
      return worldBump(seen(M, r) ? 'Out of reach  ·  clear a room next to it first' : '');
    }
    if (LW.tile(W, S.px, S.py) !== LW.KELP) wpuffs.push({ x: S.px, y: S.py, t0: performance.now() });
    wanim = { fx: S.px, fy: S.py, qx: S.qx, qy: S.qy, t0: wcarry || performance.now() };
    S.qx = S.px;
    S.qy = S.py;
    S.qf = f;
    S.px = nx;
    S.py = ny;
    wsteps++;
    try {
      if (k === LW.KELP) {
        // the kelp rustles
        tone(1900, 900, 0.09, 'sawtooth', 0.0035);
        tone(2500, 1300, 0.07, 'triangle', 0.004, 0.04);
      } else {
        // a soft footfall on sand, left and right
        tone(150 + (wsteps % 2) * 28, 80, 0.05, 'sine', 0.014);
        tone(2600, 1900, 0.025, 'triangle', 0.003);
      }
    } catch {}
    worldSaveSoon();
    const pk = LW.propAt(W, nx, ny);
    if (pk?.k === 'item') later(() => worldPickup(pk), STEP_MS);
    else if (pk?.k === 'pedestal') later(() => worldPedestal(pk), STEP_MS);
    else if (pk?.k === 'drop') later(() => { if (mode === 'map' && !overlay) collectDrop(M.drops[pk.i]); }, STEP_MS);
    else if (pk?.k === 'hole') later(() => { if (mode === 'map' && !overlay) flashText('The current pulls down here  ·  Enter dives to floor ' + (R.floor + 1)); }, STEP_MS);
    if (key !== M.at) worldEnter(key);
    else if (k === LW.KELP) worldKelp(key);
  }
  // crossing into another room
  function worldEnter(key) {
    const R = run(), M = R.map, r = M.rooms[key];
    if (!r) return;
    if (!r.d && W_FOE.includes(r.t)) {
      // it has seen you
      busy = true;
      walert = key;
      wqueue = [];
      M.cur = key;
      snd.warn();
      later(() => {
        busy = false;
        walert = null;
        // a sheet opened meanwhile (crew, bounties): the creature waits for your next step
        if (!overlay && mode === 'map') goRoom(key);
      }, wStill() ? 350 : 800);
      return;
    }
    if (r.t === 'kelp' || r.t === 'calm' || r.v || r.t === 'start' || r.d) {
      const first = !r.v;
      M.at = M.cur = key;
      r.v = true;
      if (r.t === 'calm') r.d = true;
      worldSaveSoon();   // never in the middle of a step
      paint();
      if (r.t === 'kelp' && first && WD) flashText((r.left ?? WD.BED_LEFT) > 0 ? 'Tall kelp  ·  something moves in it  ·  Enter searches' : 'This bed is quiet now');
      if (r.t === 'kelp' && LW.tile(wcache.W, M.world.px, M.world.py) === LW.KELP) worldKelp(key);
      return;
    }
    // a room you have never been in opens as you come through its door
    busy = true;
    wqueue = [];
    later(() => {
      busy = false;
      if (!overlay && mode === 'map') goRoom(key);
    }, STEP_MS + 30);
  }
  // a step in tall kelp: something may rustle out
  function worldKelp(key) {
    const R = run(), M = R.map, W = wcache?.W, S = M.world;
    if (!WD || !W || busy || key !== M.at) return;
    if (!LW.encounter(W, S.px, S.py, wsteps)) return;
    const bk = LW.bedFor(W, M, key), bed = bk && M.rooms[bk];
    if (!bed || !WD.rustle(bed, true, 0)) return;
    wsteps = 0;
    busy = true;
    wqueue = [];
    wflash = performance.now();
    save();
    snd.warn();
    const wipe = el('div', 'lm-wildwipe');
    wipe.setAttribute('aria-hidden', 'true');
    ui.append(wipe);
    later(() => {
      wipe.remove();
      busy = false;
      if (overlay || mode !== 'map') {
        // it slipped back into the kelp
        bed.left++;
        bed.d = false;
        return save();
      }
      fight(key, false, null, null, true);
    }, 950);
  }
  // Enter: use what is in front of you, or search the kelp you stand in
  function worldUse(bumped) {
    const R = run(), M = R?.map;
    if (!M || busy || overlay || wdlg || mode !== 'map') return;
    const W = worldOf(R), S = M.world;
    const [ax, ay] = LW.ahead(S.px, S.py, S.f || 'd');
    const here = LW.roomAt(W, S.px, S.py);
    const on = !bumped && LW.propAt(W, S.px, S.py);
    if (on?.k === 'hole') return diveDown();
    if (on?.k === 'pedestal') return worldPedestal(on, true);
    const pr = LW.propAt(W, ax, ay);
    if (pr && LW.solid(pr)) return pr.k === 'npc' ? worldBump() : worldProp(pr);
    if (LW.tile(W, ax, ay) === LW.FEATURE) {
      const key = LW.roomAt(W, ax, ay), r = M.rooms[key];
      const live = !r.d && r.t !== 'start' || r.t === 'shop';
      if (bumped && !live) return worldBump();
      if (r.t === 'start') return flashText('The rope back up  ·  the guardian is the way down');
      if (r.d && r.t !== 'shop') return flashText(ROOM[r.t]?.[0] + (W_FOE.includes(r.t) ? '  ·  cleared' : '  ·  done'));
      if (key !== M.at) return worldEnter(key);
      return goRoom(key);
    }
    if (bumped) return;
    const r = M.rooms[here];
    if (r?.t === 'kelp' && here === M.at) return goRoom(here);
    if (LW.tile(W, S.px, S.py) === LW.KELP) return flashText('Just a tuft of kelp  ·  the beds hold more');
    flashText(r ? ROOM[r.t]?.[0] + '  ·  walk up to something and press Enter' : '');
  }
  // click a tile: walk there (or to what you clicked, and use it)
  function worldClick(ev) {
    const R = run(), M = R?.map;
    if (!M || busy || overlay || wdlg || !wcam || !wcv) return;
    const W = worldOf(R), S = M.world, box = wcv.getBoundingClientRect();
    const tx = Math.floor((ev.clientX - box.left - box.width / 2) / wT + wcam.x + 0.5);
    const ty = Math.floor((ev.clientY - box.top - box.height / 2) / wT + wcam.y + 0.5);
    const ok = (x, y) => {
      const k = LW.roomAt(W, x, y);
      return k === M.at || k === LW.roomAt(W, S.px, S.py) || (!!M.rooms[k] && reach(M, M.rooms[k]));
    };
    let best = null;
    if (LW.tile(W, tx, ty) === LW.FEATURE) {
      for (const f of ['d', 'u', 'l', 'r']) {
        const [bx, by] = LW.ahead(tx, ty, f), p = LW.path(W, [S.px, S.py], [bx, by], ok);
        if (p && (!best || p.length < best.length)) best = [...p, 'use:' + { u: 'd', d: 'u', l: 'r', r: 'l' }[f]];
      }
    } else best = LW.path(W, [S.px, S.py], [tx, ty], ok);
    if (!best) return worldBump();
    wqueue = best;
  }
  /* ---- world props: dialog box, signs, pickups, clinic, gates, trainer divers, floor banner (track 1) ---- */
  const TRAINERS = [
    ['Diver Mara', 'Lost a log in the dark?', 'Fine. Show me what you remember.', 'Sharp. My lamp is dimmer than yours.'],
    ['Diver Oko', 'You swim like you know the reef.', 'Let me test that.', 'Well recalled. Go on, the current is yours.'],
    ['Diver Lin', 'A fresh face in the kelp!', 'Two questions, from memory.', 'Ha! I will study tonight.'],
    ['Diver Bo', 'Stop right there, diver.', 'No peeking at the sonar.', 'Not a single stumble. Respect.'],
    ['Diver Tess', 'I trained down here for years.', 'Think you can keep up?', 'You can. Good luck down there.'],
    ['Diver Ravi', 'Hey! You there!', 'A quick quiz before you pass.', 'Right every time. I owe you a shell.'],
  ];
  const TIPS = [
    'Spaced recall: a card you miss comes back sooner, a card you know comes back later.',
    'Kelp beds hide wild creatures. Weaken one, press ↑ for a net, then answer clean to catch it.',
    'Type chart: Shell beats Pane, Pane beats Modal, Modal beats Branch, Branch beats Packet, Packet beats Pointer, Pointer beats Shell.',
    'A guided answer never counts for a catch. Recall from memory to keep the reward.',
    'The coral clinic may find you a heart, but only if you recall what you missed.',
    'A boulder in a passage gives way to a command you already know.',
    'Tab shows the sonar chart. The guardian waits at the far end of the reef.',
  ];
  const wsay = (lines, cb, who) => {
    wdlg = { lines: [].concat(lines), i: 0, t0: performance.now(), cb, who: who || '' };
    wqueue = [];
    if (ui) paint();
  };
  const wdlgFull = () => !wdlg || wStill() || (performance.now() - wdlg.t0) / 26 >= wdlg.lines[wdlg.i].length;
  function wdlgKey(e) {
    const k = e.key;
    if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(k)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (k === 'Enter' || k === ' ' || k === 'Escape') wdlgNext(k === 'Escape');
  }
  function wdlgNext(all) {
    if (!wdlg) return;
    if (!all && !wdlgFull()) {
      wdlg.t0 = -1e9;
      return;
    }
    try { tone(680, 0, 0.03, 'square', 0.005); } catch {}
    if (!all && wdlg.i < wdlg.lines.length - 1) {
      wdlg.i++;
      wdlg.t0 = performance.now();
      return;
    }
    const cb = wdlg.cb;
    wdlg = null;
    paint();
    root?.focus({ preventScroll: true });
    cb?.();
  }
  function wdlgEl() {
    const box = el('div', 'lm-wdlg');
    box.setAttribute('role', 'status');
    if (wdlg.who) box.append(el('b', 'lm-wdlg-who', wdlg.who));
    wdlgText = el('p', 'lm-wdlg-text');
    box.append(wdlgText, el('i', 'lm-wdlg-more', '▼'));
    box.addEventListener('click', () => wdlgNext(false));
    wdlgShown = -1;
    return box;
  }
  function wdlgTick(now) {
    if (!wdlg || !wdlgText?.isConnected) return;
    const line = wdlg.lines[wdlg.i], n = wStill() ? line.length : Math.min(line.length, Math.floor((now - wdlg.t0) / 26));
    if (n === wdlgShown && wdlgText.dataset.i === String(wdlg.i)) return;
    wdlgShown = n;
    wdlgText.dataset.i = wdlg.i;
    wdlgText.textContent = line.slice(0, n);
    wdlg.more = n >= line.length;
    wdlgText.parentElement.classList.toggle('done', n >= line.length);
  }
  // a command the diver already holds: unaided recall opens gates
  function gateCards() {
    const R = run();
    return pool().filter(c => {
      const m = gmMem(c.id);
      return m && m.s >= 3 && (m.n || 0) >= 2 && !c.quiz && !(R?.stats.miss || []).includes(c.id) && !/Esc|Space|Tab/.test(txt(gmDiveCard(c)));
    });
  }
  // TREASURE: a chest, a jar or a clam asks for a command you do not own. Right: one heart back. Wrong: it is gone.
  // Either way you do not get the card, and nothing about it is recorded.
  const LOOT = { chest: 'Treasure chest', urn: 'Old jar', clam: 'Giant clam' };
  function lootCard() {
    const R = run(), C = gmState(), asked = (R.lootAsked ||= []);
    const open = CMD_DECKS.flatMap(d => DECKS[d].cards).filter(c => !C.intro.includes(c.id) && !C.pending.includes(c.id) && valid(c)
      && !asked.includes(c.id) && !/Esc|Space|Tab/.test(txt(gmDiveCard(c))));
    if (!open.length) return null;
    // not harder than the floor: one and two stars at first, one more every second floor
    const top = 2 + Math.floor((R.floor - 1) / 2), fair = open.filter(c => cardStars(c) <= top);
    return pick(fair.length ? fair : open);
  }
  function worldLoot(p) {
    const R = run(), c = lootCard(), name = LOOT[p.kind] || LOOT.chest;
    if (!c) return wsay('It is empty. You own every command there is.', null, name);
    recallSheet(c, name, 'A command you do not own. Right: ' + (R.light < R.max ? 'one heart back' : '5 pearls, your hearts are full') + '. Wrong: it is gone', ok => {
      R.lootAsked.push(c.id);
      p.gone = true;
      if (ok) {
        const heart = heartSure();
        if (!heart) pearls(5);
        sfx('level');
        flashText(name + '  ·  ' + (heart ? '+1 heart' : '+5 pearls'), 'gold');
      } else flashText('The ' + name.toLowerCase() + ' crumbles to sand');
      save();
      paint();
    }, null, true);
  }
  // a typed recall from memory in a small sheet; a miss shows the answer, then asks again from memory.
  // onDone(true) only for a clean first try (ungraded: the scheduler is not touched here)
  // once: one try only, a miss shows the answer and that is it
  function recallSheet(card0, label, foot, onDone, onCancel, once) {
    const c = gmDiveCard(card0), want = txt(c);
    let typed = '', phase = 'ask', out, msg;
    const leave = fn => closeSheet(() => { paint(); root?.focus({ preventScroll: true }); fn?.(); });
    const draw = () => {
      out.textContent = typed;
      out.classList.toggle('lm-caret', phase === 'ask' || phase === 'retry');
      msg.replaceChildren();
      if (phase === 'wrong') {
        msg.append(el('span', '', 'Not quite. The answer is '), el('code', '', want), el('span', '', once ? '  ·  Enter' : '  ·  Enter, then recall it from memory'));
      } else if (phase === 'retry') msg.append('Now from memory, with the answer hidden again.');
      else if (phase === 'done') msg.append('Correct');
      else msg.append(foot);
    };
    sheet('gate', (box) => {
      box.append(micro(label), signEl(c));
      questionEl(box, c);
      out = el('div', 'lm-gate-typed');
      msg = el('p', 'lm-quiz-info');
      box.append(out, msg, btn('Leave it', () => leave(onCancel), 'lm-ghost small', null, 'Esc'));
    }, () => { paint(); root?.focus({ preventScroll: true }); onCancel?.(); });
    overlay.typing = true;
    overlay.key = (e, chord) => {
      const k = e.key;
      if (k === 'Escape') return false;
      e.preventDefault();
      if (phase === 'done') return true;
      if (phase === 'wrong') {
        if (k === 'Enter' && once) { phase = 'done'; leave(() => onDone(false)); }
        else if (k === 'Enter') { phase = 'retry'; typed = ''; draw(); }
        return true;
      }
      if (k === 'Backspace') typed = typed.slice(0, -1);
      else if (k === 'Enter') {
        if (!typed.trim()) return true;
        const ok = correct(c, typed.trim());
        if (phase === 'ask' && ok) {
          phase = 'done';
          sfx('coin');
          draw();
          setTimeout(() => overlay && leave(() => onDone(true)), 700);
          return true;
        }
        sfx('miss');
        if (phase === 'retry' && ok) {
          phase = 'done';
          draw();
          setTimeout(() => overlay && leave(() => onDone(false)), 600);
          return true;
        }
        phase = 'wrong';
        typed = '';
      } else {
        const add = k.length === 1 || chord ? copyKeys(k, chord, '') : '';
        if (add) typed += add;
      }
      draw();
      return true;
    };
    draw();
  }
  function worldProp(p) {
    const R = run(), M = R.map, S = M.world;
    if (p.k === 'sign') {
      let text = TIPS[(p.n * 3 + R.floor) % TIPS.length];
      // sometimes a command explained: a card you know and that is not waiting for you
      const known = pool().filter(c => { const m = gmMem(c.id); return m && m.n >= 3 && gmReady(c) < 1 && !c.quiz && !(R.stats.miss || []).includes(c.id); });
      if (known.length && (p.n + R.floor) % 2 === 0) {
        const c = gmDiveCard(known[(R.floor * 7 + p.n * 3) % known.length]);
        text = 'Reef note: ' + topicOf(c) + '. ' + sent(c.desc).replace(/[.!?]*$/, '') + '. It is ' + txt(c) + '.';
      }
      sfx('coin');
      return wsay(text, null, 'Signpost');
    }
    if (p.k === 'clinic') return worldClinic(p);
    if (p.k === 'loot') return worldLoot(p);
    if (p.seal) return wsay([sealText(diversLeft(R)).replace('  ·  ', '. ') + '.'], null, 'Sealed gate');
    if (p.k === 'gate') {
      const cards = gateCards();
      if (!cards.length) {
        p.open = true;
        save();
        return wsay('The old boulder crumbles by itself. The way is open.', null, 'Boulder');
      }
      return wsay(['A boulder blocks the passage.', 'Runes say: recall a command you have already caught, and the stone gives way.'], () => {
        recallSheet(pick(cards), 'Command gate', 'Type the command from memory, Enter to try', ok => {
          if (ok) {
            p.open = true;
            save();
            sfx('star');
            wsay('The boulder crumbles. The way is open!', null, 'Boulder');
          } else wsay('The boulder does not move. Come back when it comes to you.', null, 'Boulder');
        });
      }, 'Boulder');
    }
  }
  function worldClinic(p) {
    const R = run(), done = (R.clinicDone ||= {});
    const miss = [...new Set((R.stats.miss || []).concat((R.echoes || []).map(x => x.id)))].filter(id => !done[id] && pool().some(c => c.id === id));
    const nm = 'Coral clinic';
    if (!miss.length) {
      if (p.rested) return wsay('The anemones wave hello. Rest well, diver.', null, nm);
      p.rested = true;
      const n = heal(1);
      save();
      return wsay(['Welcome to the coral clinic.', 'Nothing missed on this dive. Wonderful! ' + (n ? 'Have a little something on the house.' : H() ? 'Stay as you are.' : 'Your light is already full.')], () => n && sfx('star'), nm);
    }
    if (R.light >= R.max || p.rested) return wsay(R.light < R.max ? 'One heart per visit. Others need them too.' : H() ? 'All your hearts are there. Come back when you need one.' : 'Your light is full. Come back when you need it.', null, nm);
    wsay(['Welcome to the coral clinic.', H() ? 'Recall what you missed, and with some luck we find you a heart.' : 'Light returns when you recall what you missed. No shortcuts here.'], () => {
      const next = () => {
        const left = miss.filter(id => !done[id]);
        if (!left.length || R.light >= R.max || p.rested) return wsay(left.length ? (H() ? 'There it is, a heart. Take care of it.' : 'Your light is full. Rest well.') : 'All patched up. Rest well, diver.', null, nm);
        recallSheet(gmCard(left[0]), 'Clinic  ·  ' + left.length + ' to recall', H() ? 'Type it from memory  ·  each one may bring a heart' : 'Type it from memory  ·  +1 light each', ok => {
          if (ok) {
            done[left[0]] = 1;
            const got = heal(1, 0.25);
            if (R.hearts && got) p.rested = true;
            save();
            sfx('star');
            if (got) flashText('+' + lt(1), 'gold');
            return next();
          }
          wsay('Not yet. It stays on the list. Try another time.', null, nm);
        });
      };
      next();
    }, nm);
  }
  // stepping onto a pedestal takes the item; a priced one (the hermit's) asks for Enter
  function worldPedestal(p, confirm) {
    const R = run();
    if (mode !== 'map' || busy || overlay || wdlg || !IM) return;
    const ped = R.map.rooms[p.room]?.pedestals?.[p.i], it = ped && !ped.got && IM.get(ped.id);
    if (!it) return;
    if (ped.price && !confirm) return flashText(it.name + '  ·  ' + ped.price + ' pearls  ·  Enter buys it' + (R.pearls < ped.price ? '  ·  you carry ' + R.pearls : ''), 'gold');
    takeItem(p.room, p.i);
  }
  function worldPickup(it) {
    const R = run();
    if (mode !== 'map' || busy || overlay || wdlg || it.got) return;
    it.got = true;
    wqueue = [];
    let text;
    if (it.kind === 'shell') {
      const n = pearls(2 + Math.floor(R.floor / 2));
      text = 'A sparkling shell! +' + n + ' pearls.';
    } else if (it.kind === 'net') {
      R.nets = (R.nets || 0) + 1;
      text = 'A tangled net, still good. +1 net.';
    } else {
      const full = R.light >= R.max, n = heal(2, 0.35);
      text = R.hearts ? (n ? 'A small potion. +1 heart!' : full ? 'A small potion, but your hearts are full.' : 'A small potion bottle. Empty. Bad luck.')
        : 'A small light potion. ' + (n ? '+' + n + ' light.' : 'Your light is full, it fizzles into a glow.');
    }
    sfx('coin');
    save();
    wsay(text, null, '');
  }
  function worldTrainerSees(p, now) {
    busy = true;
    wqueue = [];
    wnpc = { p, phase: 'alert', t0: now };
    snd.warn();
  }
  function worldNpcTick(now) {
    const w = wnpc, p = w.p, S = run().map.world, dt = now - w.t0;
    if (w.phase === 'alert' && dt > (wStill() ? 350 : 700)) {
      w.phase = 'walk';
      w.t0 = now;
    } else if (w.phase === 'walk' && (dt > (wStill() ? 0 : 150) || wStill())) {
      const [nx, ny] = LW.ahead(p.x, p.y, p.f);
      w.t0 = now;
      if (nx === S.px && ny === S.py) {
        p.moving = false;
        S.f = { u: 'd', d: 'u', l: 'r', r: 'l' }[p.f];
        wnpc = null;
        busy = false;
        const T = TRAINERS[p.n % TRAINERS.length];
        wsay([T[1], T[2]], () => worldTrainerFight(p), T[0]);
      } else {
        p.x = nx;
        p.y = ny;
        p.moving = true;
        try { tone(300, 0, 0.03, 'sine', 0.006); } catch {}
      }
    }
  }
  function worldTrainerFight(p) {
    const R = run(), S = R.map.world, T = TRAINERS[p.n % TRAINERS.length], key = 'trainer:' + p.id;
    if (S.tf == null) S.tfNets = R.nets || 0;
    S.tf = p.id;
    R.nets = 0;
    fight(key, false, null, null, true);
    if (R.foe?.key !== key) {
      R.nets = S.tfNets;
      S.tf = null;
      return;
    }
    R.foe.trainer = p.id;
    R.foe.name = T[0];
    if (intro?.lines) {
      intro.lines = intro.lines.map(l => /^A wild /.test(l) ? T[0] + ' sends out ' + l.slice(7).replace(/ appeared!$/, '') + '!' : l);
      paint();
    }
  }
  // back on the map after a trainer fight that was won: it is beaten for good and says its line
  function worldTrainerDone(R, S) {
    const p = (S.props || []).find(q => q.id === S.tf);
    R.nets = S.tfNets ?? R.nets;
    S.tf = null;
    if (!p) return;
    p.beaten = true;
    save();
    later(() => wsay(TRAINERS[p.n % TRAINERS.length][3], null, TRAINERS[p.n % TRAINERS.length][0]), 350);
  }
  function worldNext() {
    if (busy || overlay || wdlg || mode !== 'map') return;
    if (!wqueue.length) {
      const S = run().map.world, f = wheldKeys[wheldKeys.length - 1]?.f;
      if (f && wbumped !== f + mk(S.px, S.py)) worldStep(f);
      return;
    }
    const a = wqueue.shift();
    if (a.startsWith('use:')) {
      run().map.world.f = a.slice(4);
      wqueue = [];
      worldUse(false);
    } else worldStep(a);
  }
  // the frame loop: tween the step, follow with the camera, bubbles, then paint
  function worldLoop(now) {
    wraf = 0;
    const R = run();
    if (!wcv || !wcv.isConnected || mode !== 'map' || view !== 'lumen' || !R?.map?.world) return;
    wraf = requestAnimationFrame(worldLoop);
    const still = wStill();
    const dt = Math.min(0.1, (now - (wlast || now)) / 1000);
    wlast = now;
    const host = wcv.parentElement, cw = host.clientWidth, ch = host.clientHeight;
    if (!cw || !ch) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1);   // the pictures have 64 pixels a tile: more resolution only costs frames
    if (wcv.width !== Math.round(cw * dpr) || wcv.height !== Math.round(ch * dpr)) {
      wcv.width = Math.round(cw * dpr);
      wcv.height = Math.round(ch * dpr);
    }
    wT = Math.max(40, Math.min(72, Math.round(Math.min(cw / 21, ch / 12.5))));
    const M = R.map, W = worldOf(R), S = M.world, T = wT;
    if (wnpc) worldNpcTick(now);
    if (wanim && now - wanim.t0 >= STEP_MS) {
      // the step is done: the next one starts at the moment this one ended, not at this frame
      wcarry = Math.max(wanim.t0 + STEP_MS, now - STEP_MS / 2);
      wanim = null;
      worldNext();
      wcarry = 0;
    } else if (!wanim) worldNext();
    const k = !wanim || still ? 1 : Math.max(0, Math.min(1, (now - wanim.t0) / STEP_MS));
    // a trainer diver looking down its line of sight
    if (!wnpc && !wanim && !busy && !overlay && !wdlg) {
      const tr = (S.props || []).find(q => LW.sees(W, q, S.px, S.py));
      if (tr) worldTrainerSees(tr, now);
    }
    wdlgTick(now);
    const puffs = still ? [] : (wpuffs = wpuffs.filter(q => now - q.t0 < 480)).map(q => ({ x: q.x, y: q.y, k: (now - q.t0) / 480 }));
    const hr = new Date();
    const px = wanim ? lerp(wanim.fx, S.px, k) : S.px, py = wanim ? lerp(wanim.fy, S.py, k) : S.py;
    const qx = wanim ? lerp(wanim.qx, S.qx, k) : S.qx, qy = wanim ? lerp(wanim.qy, S.qy, k) : S.qy;
    if (!wcam || still) wcam = { x: px, y: py };
    else {
      const f = 1 - Math.exp(-dt * 8);   // the same glide at 60 and at 120 frames a second
      wcam.x += (px - wcam.x) * f;
      wcam.y += (py - wcam.y) * f;
    }
    // bubbles rise from the sand and from your lamp
    if (!still) {
      if (Math.random() < dt * 5) wbubbles.push({ x: (wcam.x + (Math.random() - 0.5) * cw / T) * T + T / 2, y: (wcam.y + ch / T / 2 + 0.5) * T, r: 1.5 + Math.random() * 3, s: 25 + Math.random() * 30, ph: Math.random() * 6, a: 0.5 });
      if (Math.random() < dt * 0.9) wbubbles.push({ x: px * T + T * 0.6, y: py * T + T * 0.3, r: 2 + Math.random() * 2, s: 30, ph: 0, a: 0.7 });
      for (const b of wbubbles) {
        b.y -= b.s * dt;
        b.x += Math.sin(now / 400 + b.ph) * 0.3;
      }
      wbubbles = wbubbles.filter(b => b.y > (wcam.y - ch / T / 2 - 1) * T).slice(-80);
    } else wbubbles = [];
    const pm = WD?.partner(L());
    const ctx = wcv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // names over the things you are close to
    const labels = [];
    for (const c of Object.values(W.rooms)) {
      const r = M.rooms[c.key];
      if (!r || r.t === 'kelp' || r.t === 'calm' || (r.d && W_FOE.includes(r.t)) || Math.abs(c.cx - S.px) > 2 || Math.abs(c.cy - S.py) > 2 || !seen(M, r)) continue;
      const known = r.v || r.t !== 'fight' || gear('chart') || has('eye');
      labels.push({ x: c.cx, y: c.cy, text: r.t === 'start' ? 'Rope' : known ? ROOM[r.t]?.[0] + (r.d && r.t !== 'shop' ? ' ✓' : '') : '???', color: r.t === 'boss' ? '#ffd36e' : null });
    }
    for (const q of S.props || []) if (q.k === 'loot' && !q.gone && Math.hypot(q.x - S.px, q.y - S.py) < 2.3) labels.push({ x: q.x, y: q.y, text: LOOT[q.kind] + '  Enter', color: '#ffd36e' });
    const fl = wflash ? (now - wflash) / 1000 : 9;
    const flash = fl < 0.5 ? (still ? 0.4 * (1 - fl * 2) : Math.floor(fl / 0.08) % 2 ? 0 : 0.8) : 0;
    if (fl >= 0.5) wflash = 0;
    const alertAt = wnpc?.phase === 'alert' ? { cx: wnpc.p.x, cy: wnpc.p.y } : walert && W.rooms[walert];
    const z = zoneOf(R.floor);
    LW.draw(ctx, {
      W, map: M, T, t: now / 1000, cw, ch, still, hue: z.hue, cam: wcam, dark: darkOf(R.floor) * 0.85,
      player: { x: px, y: py, f: S.f || 'd', moving: !!wanim },
      partner: pm && WD.ART ? { x: qx, y: qy, f: S.qf === 'l' ? 'l' : 'r', color: VO[pm.sp]?.[3] || '#7cf2de', art: WD.ART[pm.sp], id: BS ? (BS.current(pm.species || BS.fromOld(pm.sp), pm.lvl)?.id || null) : null } : null,
      color: BN?.lamp(L()) || DIVERS[diver()][2], bubbles: wbubbles, labels, flash,
      alert: alertAt ? { x: alertAt.cx, y: alertAt.cy } : null, alertKey: walert,
      props: S.props, puffs, held: wheld ? { id: wheld.id, age: (now - wheld.t0) / 1000 } : null,
      itemOf: id => { const it = IM?.get(id); return it ? { path: P[it.icon] || P.q, frame: BS?.item?.(id) || null, color: { common: '#9fe8ff', rare: '#7cf2de', epic: '#c9b8ff', legendary: '#ffd36e' }[IM.rarityOf(it)] } : null; },
      pedestalFrame: () => BS?.item?.('pedestal') || null,
      dropOf: kind => P[DROP[kind]?.[0]] || P.pearl,
      tod: LW.tint(hr.getHours() + hr.getMinutes() / 60),
      sight: SIGHT, allSeen: has('eye') || gear('chart'),
      known: r => r.v || r.t !== 'fight' || gear('chart') || has('eye'),
      speciesOf: c => (BS ? mapSpecies(R.floor, c.key)?.id : null),
      creatureColor: c => VO[Math.floor(LW.hash(W.seed, c.cx, c.cy, 5) * 6)]?.[3] || '#7cf2de',
      eventColor: () => null, roomIcon: t => ROOM[t]?.[1] || 'q', icon: name => P[name] || P.q,
      guardian: { id: z.bossV, color: '#ffd36e' }, dpr,
      portrait: typeof LumenModels === 'object' && LumenModels.portrait ? LumenModels.portrait : null,
    });
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  function mapView(main) {
    const R = run(), M = R.map;
    if (viewOf(M) !== 'world' || M.ping) return chartView(main);
    worldOf(R);
    const S = M.world, here = M.rooms[M.at];
    const box = el('div', 'lm-world');
    const head = el('div', 'lm-world-head');
    const rooms = Object.values(M.rooms).filter(r => !r.hidden && r.t !== 'start');
    const title = el('div', 'lm-world-title');
    title.append(micro('Floor ' + R.floor + '  ·  ' + diversOf(R).filter(r => r.d).length + ' of ' + diversOf(R).length + ' divers beaten'), el('h2', '', zoneOf(R.floor).name));
    const chip = el('div', 'lm-world-room');
    chip.setAttribute('role', 'status');
    if (here) {
      const bed = here.t === 'kelp' && WD ? (here.left ?? WD.BED_LEFT) : null;
      chip.append(ico(here.t === 'start' ? 'down' : ROOM[here.t]?.[1] || 'q'),
        el('b', '', here.t === 'start' ? 'Where you came down' : ROOM[here.t]?.[0] || ''),
        el('span', '', bed != null ? (bed > 0 ? bed + (bed === 1 ? ' creature' : ' creatures') + ' in the kelp' : 'The kelp is quiet') :
          R.descend ? 'The guardian fell  ·  take its item, then the hole' : here.t === 'shop' ? 'Walk up to it  ·  Enter trades' :
            here.t === 'calm' ? 'Take a breath' : here.d && here.t !== 'start' ? (W_FOE.includes(here.t) ? 'Cleared' : 'Done') : here.t !== 'start' ? 'Walk up to it  ·  Enter' : diversLeft(R) ? diversLeft(R) + (diversLeft(R) === 1 ? ' diver' : ' divers') + ' to beat, then the guardian' : 'The way to the guardian is open'));
    }
    const tools = el('div', 'lm-world-tools');
    const chartB = btn('Sonar chart', () => {
      M.view = 'chart';
      paint();
    }, 'lm-ghost small', 'sonar', 'Tab');
    const pingB = btn('Ping', () => {
      if (!(R.sonar > 0)) return;
      M.view = 'chart';
      M.ping = true;
      paint();
    }, 'lm-ghost small', 'sonar', 'P');
    pingB.disabled = !(R.sonar > 0);
    pingB.title = (R.sonar || 0) + ' sonar pings left: scan a wall for the hidden grotto';
    tools.append(chartB, pingB);
    head.append(title, chip, tools);
    const stageBox = el('div', 'lm-world-stage' + (wlive ? '' : ' enter'));
    wlive = true;
    if (!wcv) {
      wcv = el('canvas', 'lm-world-canvas');
      wcv.setAttribute('role', 'img');
      wcv.addEventListener('click', worldClick);
    }
    wcv.setAttribute('aria-label', 'The reef from above. You are in: ' + (here ? ROOM[here.t]?.[0] : 'the reef') + '. Walk with the arrow keys, hjkl or WASD.');
    stageBox.append(wcv);
    if (wdlg) stageBox.append(wdlgEl());
    // a new floor: the screen surfaces out of the dark with its name
    const fk = R.floor + ':' + S.seed;
    if (wfloor !== fk) {
      wfloor = fk;
      wfadeAt = performance.now();
    }
    const fage = performance.now() - wfadeAt;
    if (fage < 2400) {
      const fade = el('div', 'lm-wfade');
      fade.setAttribute('aria-hidden', 'true');
      fade.style.setProperty('--age', -Math.round(fage) + 'ms');
      fade.append(el('small', '', 'Floor ' + R.floor), el('b', '', zoneOf(R.floor).name));
      stageBox.append(fade);
      setTimeout(() => fade.remove(), 2400 - fage);
    }
    const foot = el('div', 'lm-world-foot');
    const keys = el('div', 'lm-keys');
    keys.append(kb('hjkl / WASD / arrows', 'walk'), kb('Enter', 'use · search kelp'), kb('Tab', 'chart'));
    if (R.sonar > 0) keys.append(kb('P', 'ping'));
    if (BN) keys.append(kb('B', 'bounties'));
    if (WD) keys.append(kb('C', 'crew'));
    keys.append(kb('M', 'missions'));
    keys.append(kb('Esc', 'pause'));
    foot.append(keys, roomSummary(R));
    box.append(head, stageBox, foot);
    main.append(box);
    if (!wraf) {
      wlast = 0;
      wraf = requestAnimationFrame(worldLoop);
    }
    if (!L().seen?.tip_world) {
      L().seen.tip_world = 1;
      later(() => flashText('Walk the reef  ·  tall kelp hides wild creatures  ·  Tab shows the sonar chart'), 400);
    }
  }
  function chartView(main) {
    const R = run(),
      M = R.map;
    const box = el('div', 'lm-mapwrap');
    const head = el('div', 'lm-maphead');
    // How much of the floor is behind you. The secret room counts once it has been found.
    const rooms = Object.values(M.rooms).filter(r => !r.hidden && r.t !== 'start');
    const visited = rooms.filter(r => r.v).length;
    head.append(micro('Sonar chart  ·  Floor ' + R.floor + '  ·  ' + visited + ' of ' + rooms.length + ' rooms visited'),
      el('h2', '', zoneOf(R.floor).name));
    box.append(head, roomSummary(R));
    if (BN && !M.ping) box.append(BN.panel(R, bHost));
    const grid = el('div', 'lm-map' + (M.ping ? ' pinging' : ''));
    const chart = el('div', 'lm-chart');
    const info = el('div', 'lm-mapinfo');
    info.setAttribute('role', 'status');
    // Fit only visible rooms and selectable walls. Keep row order for the 1–9 shortcuts.
    const contacts = [];
    let x0 = MW, x1 = 0, y0 = MH, y1 = 0;
    for (let y = 0; y < MH; y++) {
      for (let x = 0; x < MW; x++) {
        const key = mk(x, y), r = M.rooms[key];
        const wall = M.ping && (!r || r.hidden) && DIRS.some(([dx, dy]) => {
          const o = M.rooms[mk(x + dx, y + dy)];
          return o && o.v && !o.hidden;
        });
        if (wall ? M.pinged.includes(key) : !seen(M, r)) continue;
        contacts.push({ key, r, x, y, wall });
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    // Start the sweep at the diver. Recenter long, one-sided routes so a diver
    // near the edge doesn't force every room to shrink to half its size.
    const at = M.rooms[M.at], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const extent = (x, y) => Math.max(1, ...contacts.map(p => Math.hypot(p.x - x, p.y - y)));
    const fromDiver = extent(at.x, at.y), fromCenter = extent(cx, cy);
    const follow = fromDiver <= fromCenter * 1.15;
    // Leave room for the selection brackets and focus ring on both sides.
    chart.style.setProperty('--lm-span', 2 * (follow ? fromDiver : fromCenter) + 1.2);
    grid.style.setProperty('--offset-x', follow ? cx - at.x : 0);
    grid.style.setProperty('--offset-y', follow ? cy - at.y : 0);
    grid.style.setProperty('--w', x1 - x0 + 1);
    grid.style.setProperty('--h', y1 - y0 + 1);
    const radar = el('div', 'lm-radar' + (M.ping ? ' pinging' : ''));
    radar.setAttribute('aria-hidden', 'true');
    for (const cardinal of ['N', 'E', 'S', 'W']) radar.append(el('span', '', cardinal));
    chart.append(radar);
    let wallNumber = 0;
    for (const { key, r, x, y, wall } of contacts) {
      if (!wall) {
        const here = M.at === key,
          can = reach(M, r) && !here;
        const known = r.v || r.t !== 'fight' || gear('chart') || has('eye');
        const b = el('button', 'lm-room t-' + r.t + (r.v ? ' v' : '') + (r.d ? ' d' : '') + (here ? ' here' : '') + (can ? ' can' : '') + (key === M.cur ? ' cur' : '') + (EV ? EV.cls(r, R) : ''));
        b.type = 'button';
        b.style.gridColumn = x - x0 + 1;
        b.style.gridRow = y - y0 + 1;
        if (here) {
          b.setAttribute('aria-current', 'location');
          b.append(el('i', 'lm-me'));
        }
        else if (r.d && r.t === 'fight') b.append(ico('check'));
        else if (known) b.append(ico(ROOM[r.t][1]));
        else b.append(el('span', 'lm-qm', '?'));
        if (r.t === 'kelp') {
          const left = r.left ?? WD?.BED_LEFT ?? 0;
          const pips = el('i', 'lm-kelp-left');
          for (let i = 0; i < (WD?.BED_LEFT || 0); i++) pips.append(el('b', i < left ? 'on' : ''));
          b.append(pips);
        }
        // a visited room wears a badge, whatever it was: the open ones are the ones left to explore
        if (r.v && !here && r.t !== 'start') {
          const badge = el('i', 'lm-visited');
          badge.append(ico('check'));
          b.append(badge);
        }
        for (const [dx, dy, cls] of [[1, 0, 'e'], [0, 1, 's']]) {
          const o = M.rooms[mk(x + dx, y + dy)];
          if (o && !o.hidden && !r.hidden && (r.v || o.v) && seen(M, o)) {
            const door = el('i', 'door ' + cls);
            door.dataset.to = mk(o.x, o.y);
            b.append(door);
          }
        }
        M.shown ||= [];
        if (!M.shown.includes(key)) {
          M.shown.push(key);
          if (!here) {
            b.classList.add('reveal');
            b.style.animationDelay = Math.min(240, 50 * Math.hypot(x - at.x, y - at.y)) + 'ms';
          }
        }
        b.title = (known ? ROOM[r.t][0] + ': ' + ROOM[r.t][2] : 'Unknown room') +
          (here ? '' : r.v ? ' · visited' : ' · not visited yet');
        b.setAttribute('aria-label', (here ? 'You are here · ' : '') + b.title);
        b.tabIndex = M.ping ? -1 : 0;
        if (!M.ping) {
          b.onfocus = () => cursor(key, true);
          b.onmouseenter = () => cursor(key);
        }
        b.onclick = () => (M.ping ? null : goRoom(key));
        b.dataset.k = key;
        grid.append(b);
      } else {
        const w = el('button', 'lm-wall');
        w.type = 'button';
        w.style.gridColumn = x - x0 + 1;
        w.style.gridRow = y - y0 + 1;
        const revealed = r?.hidden && has('eye');
        w.title = revealed ? 'Ping the hidden grotto' : 'Ping this wall';
        if (revealed) w.classList.add('known');
        w.setAttribute('aria-label', w.title + ' ' + ++wallNumber);
        w.textContent = wallNumber <= 9 ? String(wallNumber) : '•';
        w.onclick = () => ping(x, y);
        grid.append(w);
      }
    }
    if (M.ping) {
      info.append(ico('sonar'), el('b', '', 'Pick a wall'), el('span', '', 'Each scan costs one ping'), el('kbd', '', 'Esc'));
    } else grid.append(el('i', 'lm-target'));
    chart.append(grid);
    box.append(chart);
    const tools = el('div', 'lm-maptools');
    const pingB = btn(M.ping ? 'Cancel scan' : 'Sonar ping', () => {
      if (!(R.sonar > 0)) return;
      M.ping = !M.ping;
      paint();
    }, 'lm-ghost' + (M.ping ? ' on' : ''), 'sonar', 'P');
    pingB.disabled = !(R.sonar > 0);
    pingB.setAttribute('aria-pressed', String(!!M.ping));
    tools.append(info, pingB);
    if (worldOn() && !M.ping) tools.append(btn('Walk the reef', () => {
      M.view = null;
      paint();
    }, 'lm-ghost lm-walkb', 'arrow', 'Tab'));
    box.append(tools);
    const legend = el('div', 'lm-legend');
    // the states first: where you are, where you have been, where you can still go
    for (const [cls, label] of [['here', 'You'], ['v', 'Visited'], ['open', 'Not visited']]) {
      const s = el('span', 'lm-state lm-state-' + cls);
      s.append(el('i'), el('span', '', label));
      legend.append(s);
    }
    for (const t of ['fight', 'boss', 'echo', 'wreck', 'shop', 'pocket', 'discover', ...(Object.values(M.rooms).some(r => r.t === 'kelp') ? ['kelp'] : []), ...(EV ? EV.legend(M).filter(t => Object.values(M.rooms).some(r => r.t === t && seen(M, r))) : [])]) {
      const s = el('span', 't-' + t);
      s.append(ico(ROOM[t][1]), el('span', '', ROOM[t][0]));
      legend.append(s);
    }
    const keys = el('div', 'lm-keys');
    if (M.ping) keys.append(kb('1–9', 'scan'), kb('Tab', 'select'), kb('Enter', 'scan selection'), kb('Esc', 'cancel'));
    else keys.append(kb('hjkl / arrows', 'move'), kb('Enter', 'visit'));
    if (worldOn() && !M.ping) keys.append(kb('Tab', 'walk the reef'));
    if (BN && !M.ping) keys.append(kb('B', 'bounties'));
    if (WD && !M.ping) keys.append(kb('C', 'crew'));
    box.append(legend, keys);
    main.append(box);
    if (!M.ping) {
      const feature = training.feature();
      if (feature) main.append(feature);
    }
    if (!M.ping && R.lastRoom?.name) {
      const last = R.lastRoom;
      const trophy = el('aside', 'lm-trophy');
      trophy.style.setProperty('--ink', last.flawless ? 'var(--gold)' : last.color);
      const ring = el('div', 'lm-trophy-ring');
      ring.append(ico(last.flawless ? 'crown' : 'check'), ico('spark'));
      const label = micro(last.flawless ? 'Flawless clear' : last.boss ? 'Guardian defeated' : 'Room cleared');
      const streak = last.breaks ? '  ·  ' + last.breaks + (last.breaks === 1 ? ' Tidebreak' : ' Tidebreaks') : '';
      trophy.append(ring, label, el('b', '', last.name));
      if (last.clean != null) trophy.append(el('span', '', last.clean + ' clean' + streak));
      if (last.flawless && !WD?.partner(L())) {
        const ally = el('small', '', 'Joins your next fight');
        ally.prepend(ico('school'));
        trophy.append(ally);
      }
      main.append(trophy);
    }
    if (!M.ping) cursor(M.cur && M.rooms[M.cur] ? M.cur : M.at, true);
  }
  function cursor(key, quiet) {
    const R = run();
    if (!R || !R.map) return;
    const M = R.map,
      r = M.rooms[key];
    if (!r) return;
    const moved = M.cur !== key;
    M.cur = key;
    if (!ui) return;
    const b = $('.lm-room[data-k="' + key + '"]', ui);
    if (b) {
      ui.querySelectorAll('.lm-room.cur, .door.aim').forEach((e) => e.classList.remove('cur', 'aim'));
      b.classList.add('cur');
      const target = $('.lm-target', ui);
      if (target) {
        target.style.setProperty('--x', Number(b.style.gridColumn) - 0.5);
        target.style.setProperty('--y', Number(b.style.gridRow) - 0.5);
        target.classList.toggle('locked', !reach(M, r));
      }
      ui.querySelectorAll('.door[data-to="' + key + '"]').forEach((e) => e.classList.add('aim'));
    }
    const info = $('.lm-mapinfo', ui);
    if (info) {
      const known = r.v || r.t !== 'fight' || gear('chart') || has('eye'),
        can = reach(M, r),
        here = key === M.at;
      info.replaceChildren();
      const t = el('b', '', here ? 'You are here' : known ? ROOM[r.t][0] : 'Unknown room');
      const trade = here && (r.t === 'shop' || (r.t === 'kelp' && !r.d) || (!!EV?.owns(r.t) && !r.d));
      const bed = r.t === 'kelp' ? '  ·  ' + (r.left ?? WD?.BED_LEFT ?? 0) + ' encounters left' : '';
      info.append(ico(here ? 'lamp' : known ? ROOM[r.t][1] : 'q'), t);
      const goal = R.descend ? 'Guardian down · its item and the way down wait in its room' : diversLeft(R) ? diversLeft(R) + (diversLeft(R) === 1 ? ' diver' : ' divers') + ' to beat, then the guardian' : 'The way to the guardian is open';
      const detail = r.t === 'boss' && !r.d && R.hearts && diversLeft(R) ? sealText(diversLeft(R)) :
        known ? ROOM[r.t][2] + (r.d && r.t === 'fight' ? ' · cleared' : '') : 'A creature, or something else';
      info.append(el('span', '', here ? (trade ? (r.t === 'shop' ? 'Trade again' : r.t === 'kelp' ? 'Search the kelp' + bed : 'Still waiting · ' + ROOM[r.t][0]) : goal) : detail + bed));
      if (!here || trade) info.append(el('kbd', '', can ? 'Enter' : 'out of reach'));
      info.classList.toggle('ok', can && (!here || trade));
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
  // Keep the question, hints and caret mounted between keystrokes.
  function updateAnswer(miss = false) {
    const line = ui?.querySelector('.lm-line');
    if (!line) return;
    line.classList.remove('shake');
    // Scale only what is visible. The style must never reveal the answer length.
    const length = Q.phase === 'ask' ? Q.typed.length : Q.phase === 'retype' ? Q.pos :
      Math.max(Q.typed.length, Q.text.length);
    line.classList.toggle('wide', length > 20);
    if (Q.phase === 'ask') {
      $('.typed', line).textContent = Q.typed;
      line.classList.toggle('empty', !Q.typed);
      const ready = !!Q.typed.trim();
      $('.lm-submit-label', ui).textContent = !ready ? 'Twice to reveal' :
        Q.lantern ? 'Guided' : canBreak(run()) ? '+1 pearl' : 'From memory';
      const bet = $('.lm-bet', ui);
      if (bet) bet.disabled = !ready;
    } else if (Q.phase === 'teach' || Q.phase === 'retype') {
      const next = Q.text[Q.pos];
      $('.ok', line).textContent = Q.text.slice(0, Q.pos);
      if (Q.phase === 'teach') {
        $('.next', line).textContent = next === ' ' ? '\u00a0' : next;
        $('.ghost', line).textContent = Q.text.slice(Q.pos + 1);
      } else {
        const empty = !Q.pos && Q.hintAt == null;
        line.classList.toggle('empty', empty);
        line.classList.toggle('memory', empty);
        $('.hint', line).textContent = Q.hintAt === Q.pos ? (next === ' ' ? '␣' : next) : '';
      }
    }
    if (miss) {
      void line.offsetWidth;
      line.classList.add('shake');
    }
  }
  function tacticView(main, R, foe) {
    const q = el('div', 'lm-q');
    const same = foe.choice.brace.id === foe.choice.hunt.id;
    q.append(micro('Once this room', 'lm-tag'), el('h2', '', same ? 'Choose your tactic' : 'Choose your next recall'));
    main.append(q);
    rivalPlate(main, foe);
    const pair = el('div', 'lm-tactics');
    for (const kind of ['brace', 'hunt']) {
      const { deck, reason } = foe.choice[kind], shield = kind === 'brace';
      const gain = R.light === R.max ? '1 pearl' : Math.min(2, R.max - R.light) + ' light';
      const b = el('button', 'lm-tactic ' + kind);
      b.type = 'button';
      b.style.setProperty('--ink', VO[DECK_V[deck]][3]);
      const label = micro(shield ? 'Brace' : 'Hunt');
      label.prepend(ico(shield ? 'shield' : 'sonar'));
      label.append(el('kbd', '', shield ? '←' : '→'));
      b.append(label, el('b', '', TOPIC[deck] + ' · ' + reason),
        el('span', '', shield ? 'Block a bite on a miss. No bet this turn.' : 'Recall unaided for +' + gain + '.'));
      b.onclick = () => chooseTactic(kind);
      pair.append(b);
    }
    main.append(pair, miniMap());
  }
  function fightView(main) {
    const R = run(),
      foe = R.foe;
    if (!Q) return;
    main.classList.add('lm-fightpage', 'lm-battle');
    main.dataset.phase = Q.phase;
    // a battle screen: the message box sits at the bottom, the moves in their menu box beside it
    ui.classList.toggle('lm-intro-on', !!intro);
    if (PB) main.append(msgBox());
    if (intro) {
      main.classList.add('lm-intro');
      if (intro.vs) main.append(vsEl(intro.vs));
    }
    if (catchable(foe)) main.classList.add('is-wild');
    if (netFx) main.classList.add('lm-netting');
    if (Q.phase === 'choose') return tacticView(main, R, foe);
    const c = Q.c,
      v = DECK_V[c.deck] ?? 0;
    if (canBreak(R)) main.classList.add('lm-primed');
    if (foe.strike?.tide) {
      const award = el('div', 'lm-tide-award');
      award.setAttribute('role', 'status');
      award.append(el('b', '', 'Tidebreak'));
      main.append(award);
    }
    const q = el('div', 'lm-q');
    q.style.setProperty('--ink', VO[v][3]);
    const st = stars(c);
    const learning = gmLrnOf(c.id)?.lrn;
    const label = Q.result || (Q.phase === 'teach' ? 'Study · copy once'
      : Q.phase === 'wrong' || Q.phase === 'retype' ? 'Missed · try again'
      : Q.lantern ? 'Guided · no bet'
      : Q.practice ? 'Practice · no XP'
      : learning ? 'Learning · ' + learning.ok + '/' + GM_LRN_NEED + ' recalls'
      : Q.due ? 'Due review' : 'First recall');
    const tag = micro((R.hard ? 'Hardcore   ·   ' : '') + label, 'lm-tag');
    tag.setAttribute('role', 'status');
    tag.prepend(ico('fin'));
    if (Q.phase !== 'teach') tag.append(starsEl(st));
    if (Q.back) tag.append(el('span', 'lm-new', 'back again'));
    q.append(signEl(c), tag);
    if (Q.situation) {
      q.append(el('h2', '', Q.situation.prompt));
      if (Q.situation.context) q.append(el('pre', 'lm-snippet', Q.situation.context));
    } else if (!LF()?.view(q, Q, c)) {
      if (Q.ask) askEl(q, Q.ask);
      else questionEl(q, c);
    }
    markNames(q);
    if (foe.tactic && !Q.lantern) {
      const gain = R.light >= R.max ? '1 pearl' : Math.min(2, R.max - R.light) + ' light';
      q.append(el('span', 'lm-tactic-bonus', foe.tactic.kind === 'brace' ?
        'Braced · bite blocked on a miss · no bet' : 'Hunt · +' + gain + ' for an unaided recall'));
    }
    if (Q.lantern && Q.phase === 'ask') {
      const lan = el('div', 'lm-lantern');
      lan.append(ico('lamp'));
      const ul = el('div');
      for (const l of Q.clues) ul.append(el('span', '', l));
      lan.append(ul);
      q.append(lan);
    }
    main.append(q);
    rivalPlate(main, foe);
    answerView(main, R, foe, c);
  }
  function rivalPlate(main, foe) {
    const R = run();
    const fp = el('div', 'lm-plate lm-pk' + (foe.boss ? ' is-boss' : '') + (foe.echo ? ' is-echo' : '') + (catchable(foe) ? ' is-wild' : ''));
    fp.style.setProperty('--ink', foe.color);
    // the info box of a battle: name and level, type and status, the health bar
    const card = el('div', 'lm-pk-card');
    const top = el('div', 'lm-pk-top');
    const name = el('b', '', foe.wild && WD ? WD.nameOf(foe.wild.sp, foe.wild.stage, foe.wild.species) + (foe.lum ? ' ✦' : '') : foe.name);
    name.prepend(ico(foe.boss ? 'crown' : foe.echo ? 'ghost' : foe.pack ? 'school' : foe.wild ? 'kelp' : 'fin'));
    top.append(name, el('em', '', 'Lv ' + (foe.lvl || (foe.wild ? foe.wild.lvl : R.floor + (foe.boss ? 2 : 0)))));
    card.append(top);
    // a rival's party, as in a trainer battle: one light per creature, dark once it fainted
    if (foe.pack?.affix === 'rival') {
      // the rival's whole party: fainted ones grey, the one fighting lit, the rest still hidden
      const pk = foe.pack, party = el('div', 'lm-pk-party');
      party.title = pk.rival + ' · creature ' + pk.n + ' of ' + pk.total;
      party.append(el('small', '', pk.rival + '  ·  ' + (pk.total - pk.n + 1) + ' left'));
      const row = el('div', 'lm-pk-mons');
      for (let i = 0; i < pk.total; i++) {
        const id = i < pk.n ? pk.used?.[i] : null;
        const slot = el('span', 'lm-pk-mon' + (i < pk.n - 1 ? ' out' : i === pk.n - 1 ? ' now' : ' wait'));
        const t = id && speciesThumb(id, 30, i < pk.n - 1);
        slot.append(t || el('b', '', '?'));
        slot.title = id ? (BS.get(id)?.name || '') + (i < pk.n - 1 ? ' · fainted' : '') : 'Not sent out yet';
        row.append(slot);
      }
      party.append(row);
      card.append(party);
    }
    const sub = el('div', 'lm-pk-sub');
    if (WD && VO[foe.v]) sub.append(WD.typeChip(wildHelp(), foe.v));
    if (catchable(foe)) sub.append(el('span', 'lm-pk-wild', 'Wild'));
    if (foe.traits.length && !foe.move) {
      for (const t of foe.traits) {
        const x = el('span', 'lm-pk-status');
        x.append(ico(TRAITS[t][1]), el('span', '', TRAITS[t][0]));
        x.title = TRAITS[t][2];
        sub.append(x);
      }
    }
    if (sub.children.length) card.append(sub);
    fp.append(card);
    if (foe.pack) {
      const dots = el('div', 'lm-packdots');
      for (let i = 1; i <= foe.pack.total; i++) dots.append(el('i', i < foe.pack.n ? 'done' : i === foe.pack.n ? 'now' : ''));
      name.append(dots);
    }
    const hp = el('div', 'lm-hp' + (foe.chain ? ' phased' : ''));
    hp.style.setProperty('--ticks', foe.chain ? foe.chain.length : Math.min(40, foe.max));
    hp.append(el('i'));
    const hpRow = el('div', 'lm-hprow');
    hpRow.setAttribute('role', 'img');
    hpRow.append(hp, el('small'));
    setHealth(hpRow, foe);
    card.append(hpRow);
    if (WD && catchable(foe)) {
      const w = el('div', 'lm-catch' + (Q?.net ? ' armed' : ''));
      const p = netOdds(foe);
      w.append(ico('net'), el('em', '', Q?.net ? 'Net ready' : 'Net hold'), el('span', '', Math.round(100 * p) + '%'));
      const bar = el('i');
      bar.style.setProperty('--p', p.toFixed(3));
      // --p is registered as a percentage elsewhere: the battle box reads a plain number
      bar.style.setProperty('--hold', p.toFixed(3));
      w.append(bar);
      const pm = WD.partner(L());
      if (pm && WD.beats(pm.sp, foe.wild.sp)) w.append(el('small', 'edge', WD.monName(pm) + ' has the edge'));
      fp.append(w);
    }
    let badge = null;
    const view = { el, ico, cost: biteCost, hard: !!R.hard, len: Q?.text?.length, elapsed: Q?.tShown != null ? performance.now() - Q.tShown : 0 };
    if (R.hearts) { /* no moves, no countdown: it only hits after a wrong answer */ }
    else if (foe.intent && IX) {
      // the creature's next move: a badge over it, and how to counter it on the plate
      fp.append(IX.plate(foe, view));
      badge = IX.badge(foe, view);
    } else {
      const pips = el('div', 'lm-pips' + (foe.charge <= 1 ? ' soon' : ''));
      pips.title = R.hard ? 'turns until it strikes. in hardcore only Bloom delays it' :
        R.floor <= 3 ? 'turns until it strikes. a clean recall delays it' :
        R.floor < 7 ? 'turns until it strikes. down here only a surge (fast and clean) delays it' :
        'turns until it strikes. a surge delays it once, then it strikes';
      const when = foe.charge === 1 ? 'Next turn' : 'In ' + foe.charge + ' turns';
      pips.append(el('span', '', when));
      for (let i = 0; i < foe.chargeMax + (foe.charge > foe.chargeMax ? 1 : 0); i++) pips.append(el('i', i < foe.charge ? (foe.charge <= 1 ? 'on last' : 'on') : ''));
      const venom = foe.traits.includes('venom') ? 1 : 0;
      const countered = (foe.move === 'crush' && foe.counter >= 2) || (foe.move === 'mimic' && foe.parry);
      const cost = countered ? 'Parried' : '−' + biteCost((foe.dmg + venom) * (foe.move === 'crush' ? 2 : 1)) + ' light';
      pips.append(el('b', '', cost));
      pips.setAttribute('role', 'img');
      pips.setAttribute('aria-label', when + ' · ' + cost);
      pips.classList.toggle('countered', !!countered);
      if (foe.move) pips.classList.add('armed');
      fp.append(pips);
      badge = IX?.badge(foe, { ...view, legacy: IX.legacy(foe, cost.replace(' light', ''), MOVES) });
    }
    if (foe.move) {
      const mv = el('div', 'lm-sig');
      mv.append(el('b', '', MOVES[foe.move][0]), el('small', '', foe.move === 'crush' ? Math.min(2, foe.counter) + ' of 2 clean answers to stagger' : MOVES[foe.move][1]));
      fp.append(mv);
    } else if (foe.chain) {
      fp.append(el('div', 'lm-sig is-phase', foe.chainName + '  ·  ' + Math.min(foe.chain.length, foe.phase + 1) + '/' + foe.chain.length));
    }
    main.append(fp);
    // the rival diver stands behind its creature, as in a trainer battle
    if (foe.pack?.affix === 'rival' && BS?.diverFrame) {
      const f0 = BS.diverFrame('trainer', 'd', 0);
      if (f0) {
        const box = el('div', 'lm-rival-diver' + (foe.pack.n === 1 ? ' enter' : ''));
        const cv = el('canvas');
        cv.width = cv.height = f0.sw;
        cv.getContext('2d').drawImage(f0.img, f0.sx, f0.sy, f0.sw, f0.sh, 0, 0, f0.sw, f0.sh);
        box.append(cv, el('small', '', foe.pack.rival));
        box.setAttribute('aria-hidden', 'true');
        main.append(box);
      }
    }
    // after the plate: the page's CSS places the plate right after the question
    if (badge) {
      main.append(badge);
      IX.follow(badge, stage);
    }
  }
  function answerView(main, R, foe, c) {
    const line = el('div', 'lm-line ' + Q.phase);
    const words = el('div', 'lm-words');
    if (Q.phase === 'ask') {
      words.append(el('span', 'typed'), el('b', 'caret'));
    } else if (Q.phase === 'teach') {
      words.append(el('span', 'ok'), el('b', 'next'), el('span', 'ghost'));
    } else if (Q.phase === 'retype') {
      words.append(el('span', 'ok'), el('b', 'hint'), el('b', 'caret'));
    } else if (Q.phase === 'wrong') {
      if (Q.typed) line.append(el('div', 'lm-tried', Q.typed));
      for (const d of Q.diff || []) words.append(el('span', 'd-' + d.st, d.ch === ' ' ? ' ' : d.ch));
    } else if (Q.phase === 'done') {
      words.append(el('span', 'ok', Q.typed || Q.text));
    }
    line.append(words);
    const response = el('div', 'lm-response');
    response.append(line);
    main.append(response);
    const support = el('details', 'lm-support');
    if (Q.notes && Q.phase !== 'ask') {   // while you have to remember it, notes would be a hint: they come with the answer
      main.classList.add('has-notes');
      support.append(notesEl(Q.notes));
    }
    if (Q.phase === 'wrong' || Q.phase === 'teach') {
      const ex = el('div', 'lm-explain');
      const why = !Q.quiz && !c.quiz && nameEl(c);
      if (why) ex.append(why);
      const mixup = Q.typed && confusedWith(c, Q.typed);
      if (mixup) ex.append(el('p', 'lm-mixup', mixup));
      if (Q.ask && Q.phase === 'wrong') ex.append(el('p', 'lm-card-task', 'The card: ' + sent(c.desc) + (Q.ask.a ? '  ·  ' + txt(c) : '')));
      if (Q.situation) ex.append(el('p', '', Q.situation.result));
      else if (c.w && c.w !== Q.notes?.use) ex.append(el('p', '', sent(c.w)));
      if (c.parts && c.parts.length) {
        const parts = el('div', 'lm-parts');
        for (const [k, what] of c.parts.slice(0, 3)) {
          const row = el('div');
          row.append(el('code', '', k), el('span', '', what));
          parts.append(row);
        }
        ex.append(parts);
      }
      if (ex.children.length) support.append(ex);
    }
    if (support.children.length) {
      const toggle = el('summary', 'lm-notes-toggle');
      toggle.append(ico('book'), el('span', '', 'Study notes'), ico('down'));
      support.prepend(toggle);
      support.open = notesOpen;
      support.ontoggle = () => {
        if (support.isConnected) notesOpen = support.open;
      };
      response.append(support);
    }
    // Clicks and shortcuts run the same actions, including the two-step reveal.
    const keys = el('div', 'lm-keys lm-actions');
    const move = (cls, icon, label, detail, key, fn) => {
      const b = btn(label, () => {
        if (busy || overlay || !b.isConnected) return;
        root.focus({ preventScroll: true });
        fn();
      }, 'lm-move ' + cls, icon, key);
      $('span', b).append(el('small', cls === 'lm-strike' ? 'lm-submit-label' : '', detail));
      keys.append(b);
      return b;
    };
    if (Q.phase === 'ask') {
      const primed = canBreak(R);
      const strike = move('lm-strike', primed ? 'wave' : 'bolt', primed ? 'Tidebreak' : 'Strike', '', 'Enter', () => submit(false));
      strike.title = (primed ? 'Recall cleanly for a pearl.' : 'Strike with your answer.') +
        ' Enter twice on a blank line to reveal it and count a miss.';
      if (!Q.lantern && !foe.wild && foe.tactic?.kind !== 'brace' && !IX?.noBet(foe) && !LF()?.cue(Q)) {
        const bet = move('lm-bet', 'spark', 'Bet +' + betBonus(), (primed ? '+2 pearls · ' : '') + (R.hearts ? 'Miss: −1 heart' : 'Bite ×2'), '⇧ Enter', () => submit(true));
        bet.title = (R.hearts ? 'Risk a heart for +' : 'Risk a double bite for +') + betBonus() + ' damage' + (primed ? ' and two pearls.' : '.');
      }
      if (!isDiver('free') && Q.clues.length) {
        const sealed = foe.move === 'veil' || !!IX?.sealed(foe);
        const hint = move('lm-lantern-key', 'lamp', 'Lantern', sealed ? 'Sealed' : Q.lantern ? 'Lit' :
          R.hearts ? (lanternPearls(R) ? '−' + lanternPearls(R) + (lanternPearls(R) === 1 ? ' pearl' : ' pearls') : 'Free clue') : lanternCost(R) ? '−1 light' : 'Free clue', 'Tab', lantern);
        hint.disabled = sealed || Q.lantern;
        hint.title = 'Get a clue. Guided answers cannot be bet on and leave the card due for recall.';
      }
      const moves = knownMoves();
      if (moves.length) {
        const mb = move('lm-moves-key' + (foe.pick ? ' active' : ''), 'bolt', 'Moves', foe.pick ? 'Next: ' + foe.pick.name : moves.length + ' known', '', () => { movesOpen = !movesOpen; paint(); });
        mb.title = 'Pick one of your partner\'s moves: the next question comes from that family of cards. Optional.';
        mb.setAttribute('aria-expanded', String(movesOpen));
        if (movesOpen) movesPop(main, moves, foe);
      }
      const act = activeOf(R), ready = (R.bloom || 0) >= act.charge, active = R.bloomLeft > 0;
      const bl = move('lm-bloomkey', act.icon, act.name, active ? R.bloomLeft + ' left' : ready ? 'Ready' :
        (R.bloom || 0) + '/' + act.charge, '↓', startBloom);
      bl.disabled = !ready || active || (act.id === 'kelpwrap' && !catchable(foe));
      bl.classList.toggle('ready', ready);
      bl.classList.toggle('active', active);
      bl.style.setProperty('--lm-bloom', active ? R.bloomLeft / 3 : Math.min(1, (R.bloom || 0) / act.charge));
      bl.title = 'The active item: ' + act.charge + ' clean answers charge it. ' + act.desc + '.';
      if (WD && catchable(foe)) {
        const p = Math.round(100 * netOdds(foe));
        const nb = move('lm-netkey' + (Q.net ? ' active' : ''), 'net', Q.net ? 'Net ready' : 'Net', (R.nets || 0) + ' left · ' + p + '%', '↑', toggleNet);
        nb.disabled = (!Q.net && !(R.nets > 0)) || Q.lantern;
        nb.title = 'Throw a net with your next answer. A clean recall throws it; the weaker the creature, the better it holds (' + p + '% now, more when fast).';
        const run = move('lm-flee', 'arrow', 'Swim away', R.hearts ? 'Free' : '−1 light', '→', flee);
        run.title = 'Leave this wild creature. No grade' + (R.hearts ? '.' : ', costs 1 light.');
      }
    }
    else if (Q.phase === 'wrong') move('lm-retry', 'reset', 'Recall again', 'Strike back for ' + (isDiver('echo') ? 2 : 1), 'Enter', startRetype);
    else if (Q.phase === 'retype') keys.append(kb('type', 'From memory · a wrong key shows that letter'));
    else if (Q.phase === 'teach') keys.append(kb('type', 'Copy once · no turn passes'));
    const feedback = el('div', 'lm-feedback');
    feedback.setAttribute('role', 'status');
    if (keys.querySelectorAll('.lm-move').length > 4) keys.classList.add('many');
    main.append(keys, feedback);
    updateAnswer();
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
  const kb = (k, s, labelClass = '') => {
    const x = el('span');
    x.append(el('kbd', '', k), el('span', labelClass, s));
    return x;
  };
  // Keep the arrows in place while cycling through divers of different lengths.
  // What's new: once by itself after an update, and on N in the lobby.
  const NEWS = () => (typeof LUMEN_NEWS === 'object' && LUMEN_NEWS.length ? LUMEN_NEWS : null);
  function openNews() {
    const news = NEWS();
    if (!news) return;
    L().news = news[0].v;
    save();
    sheet('news', (card, close) => {
      card.setAttribute('aria-label', "What's new in Lumen");
      card.append(micro("What's new  ·  v" + news[0].v, 'gold'), el('h2', '', news[0].title));
      const list = el('ul', 'lm-news');
      for (const item of news[0].items) list.append(el('li', '', item));
      card.append(list);
      if (news.length > 1) {
        const older = el('details', 'lm-news-older');
        older.append(el('summary', '', 'Earlier updates'));
        for (const n of news.slice(1)) {
          older.append(el('b', '', 'v' + n.v + '  ·  ' + n.title));
          const ul = el('ul', 'lm-news');
          for (const item of n.items) ul.append(el('li', '', item));
          older.append(ul);
        }
        card.append(older);
      }
      card.append(btn('Dive in', close, 'lm-primary', 'down', 'Esc'));
    });
  }
  function hardLine() {
    const S = L(), R = run(), open = hardOpen(), on = R ? !!R.hard : !!S.hard && open;
    const b = btn(on ? 'Hardcore  ·  on' : 'Hardcore  ·  off', toggleHard, 'lm-ghost lm-hard' + (on ? ' on' : ''), 'fang', R ? null : 'H');
    b.disabled = !!R || !open;
    b.setAttribute('aria-pressed', String(on));
    b.title = !open ? 'Reach floor ' + HARD_FLOOR + ' to unlock hardcore.' :
      'A wrong answer on a card you know ends the dive. New and learning cards bite double. ' +
      'Reveal (Enter twice) or the lantern cost light instead, so say "I don\'t know" rather than guess. ' +
      'A one-letter slip bites double but is not fatal. Creatures bite harder and only Bloom holds them off. ' +
      'Known cards always come in new words. Pearls ×2.';
    if (R) b.title = on ? 'This dive is hardcore.' : 'Hardcore is chosen before a dive.';
    return b;
  }
  function toggleHard() {
    const S = L();
    if (run()) return;
    if (!hardOpen()) return flashText('Reach floor ' + HARD_FLOOR + ' to unlock hardcore');
    S.hard = !S.hard;
    save();
    sfx(S.hard ? 'level' : 'pop');
    paint();
  }
  function diverLine() {
    const S = L(),
      R = run();
    const ids = Object.keys(DIVERS);
    const id = R ? R.diver || 'pilot' : S.diver && DIVERS[S.diver] ? S.diver : 'pilot';
    const [name, what, color, open, need] = DIVERS[id];
    const unlocked = open();
    const box = el('div', 'lm-diver' + (unlocked ? '' : ' locked'));
    box.style.setProperty('--ink', color);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', R ? 'Current diver' : 'Choose a diver');
    const arrow = d => {
      const b = btn('', () => cycleDiver(d), 'lm-diver-arrow', d < 0 ? 'left' : 'right');
      b.setAttribute('aria-label', d < 0 ? 'Previous diver' : 'Next diver');
      return b;
    };
    const progress = id === 'archivist' ? pool().filter(c => stars(c) >= 3).length :
      id === 'echo' ? S.echoesRested || 0 : S.betsWon || 0;
    const identity = el('div', 'lm-identity');
    identity.append(ico({ pilot: 'fin', archivist: 'book', echo: 'ghost', free: 'wave' }[id]), el('b', '', name));
    if (!R) {
      const dots = el('em', 'lm-dots');
      dots.setAttribute('aria-hidden', 'true');
      for (const k of ids) dots.append(el('i', (k === id ? 'on' : '') + (DIVERS[k][3]() ? '' : ' off')));
      identity.append(dots);
      box.append(arrow(-1), identity, arrow(1));
    } else box.append(identity);
    identity.append(el('span', '', unlocked || R ? what : 'Locked · ' + need + ' (' + progress + ' so far)'));
    return box;
  }
  function cycleDiver(d) {
    const S = L(),
      ids = Object.keys(DIVERS);
    const i = ids.indexOf(S.diver && DIVERS[S.diver] ? S.diver : 'pilot');
    S.diver = ids[(i + d + ids.length) % ids.length];
    save();
    snd.move();
    paint();
  }
  // the week: the current, and the tidepool's three slots
  function tideLine() {
    const W = weekRec(),
      id = run()?.current || currentId();
    const box = el('div', 'lm-tide');
    const a = el('span');
    a.append(ico('wave'), el('b', '', CURRENTS[id][0]), el('span', '', CURRENTS[id][1]));
    const clams = el('span', 'lm-clams');
    clams.append(el('b', '', 'Tidepool'));
    for (const [n, goal, label] of [[W.days.length, 3, 'days'], [W.due, 30, 'due'], [W.saves, 8, 'saves']]) {
      const slot = el('span', 'lm-slot', Math.min(n, goal) + '/' + goal + ' ' + label);
      slot.prepend(el('i', n >= goal ? 'on' : ''));
      clams.append(slot);
    }
    clams.append(el('span', '', 'Opens Monday'));
    clams.title = 'Dive on three days, attempt 30 scheduled reviews and recover eight fading or missed cards. Each goal unlocks a choice for Monday’s gift.';
    box.append(a, clams);
    return box;
  }
  function openVault() {
    const S = L(),
      V = S.vaultOpen;
    if (!V || overlay || mode !== 'lobby') return;
    const gifts = [
      ['pearls', 'pearl', '+60 banked pearls', 'For gear, kept forever'],
      ['light', 'shield', 'A hit for free', 'On your next dive'],
      [rollRelicFree(), 'spark', 'An adaptation to start with', 'On your next dive'],
    ].slice(0, Math.max(1, V.n));
    sheet('vault', (card) => {
      card.append(micro('The tidepool opens  ·  ' + V.n + ' of 3 slots filled last week'), el('h2', '', 'Your week, returned'), el('p', '', 'Pick one. Diving on different days and recalling what was due filled it.'));
      const row = el('div', 'lm-relics');
      for (const [k, icon, name, what] of gifts) {
        const b = el('button', 'lm-relic r-rare');
        b.type = 'button';
        b.append(ico(icon), el('b', '', RELICS[k] ? RELICS[k][0] : name), el('span', '', RELICS[k] ? RELICS[k][2] : what), el('small', '', RELICS[k] ? 'next dive' : what));
        b.onclick = () => {
          if (k === 'pearls') S.bank = (S.bank || 0) + 60;
          else S.boon = k;
          S.vaultOpen = null;
          S.week && (S.week.claimed = S.week.wk === V.wk ? true : S.week.claimed);
          snd.relic('epic');
          save();
          closeSheet();
        };
        row.append(b);
      }
      card.append(row);
    });
    overlay.locked = true;
  }
  const rollRelicFree = () => {
    const ks = Object.keys(RELICS).filter((k) => RELICS[k][3] !== 'common');
    return pick(ks);
  };
  function openMissions() {
    if (busy || overlay || mode === 'map' && run().map.ping) return;
    sheet('missions', (card, close) => {
      overlay.enter = training.board(card, close);
    });
  }
  function setupTraining() {
    // Practice has its own cursor. The dive, including an unfinished strike,
    // remains intact even if the player launches a mission from the lobby.
    return LumenTraining.mount({
      ui, stage, btn, ico, micro, topic: topicOf, names: TOPIC, voice: DECK_V, labels: VO,
      correct, text: txt, confusedWith, state: L, save, snd, later,
      focus: () => root.focus({ preventScroll: true }),
      cards() {
        const cards = pool();
        return cards.length || gmState().intro.length ? cards : starterCards(0);
      },
      start() {
        session++;
        if (mode !== 'training') returnMode = mode;
        mode = root.dataset.mode = 'training';
        overlay = null;
        ui.scrollTop = 0;
        music();
      },
      returnLabel: () => returnMode === 'map' ? 'Back to map' : 'Back to lobby',
      exit(board) {
        session++;
        mode = returnMode;
        music();
        paint();
        root.focus({ preventScroll: true });
        if (board) openMissions();
      },
    });
  }
  function lobby(main) {
    const state = L(),
      R = run();
    const all = pool();
    const due = all.filter(c => !unseen(c) && gmReady(c) >= 1).length,
      lrn = all.filter(c => gmLrnOf(c.id)).length;
    const block = gmDayBlock();
    const unresolved = (R?.stats.miss || []).filter(id => !R.stats.recovered?.[id] &&
      all.some(c => c.id === id) && state.training?.checked?.[id] !== gmDayNow()).length;
    const next = unresolved ? unresolved + (unresolved === 1 ? ' missed command needs' : ' missed commands need') +
      ' another try. Open Missions for a short recall check.' :
      !state.runs && !R ? 'Learn commands in the dive or try a short mission with a real task.' :
      block?.k === 'due' ? 'Review due cards to open new discoveries.' :
      block?.k === 'day' ? nextReview(all) || 'Today’s new cards are in. Keep practising or come back tomorrow.' :
      !all.length ? 'Start with guided practice across six subjects.' :
      newSpecies() ? 'A new species is ready to discover.' :
      lrn ? 'Three spaced recalls without hints schedule a later review.' : 'Recall commands to strike. Cover every subject to clear the room and find the guardian.';
    const x = el('div', 'lm-intro');
    const g = ended && !R && state.log;
    x.append(micro(g ? endWhy(g) : R ? zoneOf(R.floor).name + '  ·  Floor ' + R.floor : 'An endless dive', 'lm-place' + (g && (g.won || g.rec) ? ' gold' : '')));
    x.append(el('h1', 'lm-title', 'Lumen'));
    x.append(el('p', 'lm-copy', g ? endLine(g, state) : NT && !R && NT.ready().length ? 'Last night you took ' + NT.ready().length + ' cards to sleep. Check them now, before the first dive.' : next));
    x.append(newTodayEl());
    const row = el('div', 'lm-row');
    row.append(btn(R ? 'Continue  ·  ' + depthOf(R).toLocaleString('en') + ' m' : 'Dive', () => diveGate(R ? resume : start), 'lm-primary', 'down', 'Enter'));
    if (!R && giftOf().n) row.append(btn('Your win: choose a pack' + (giftOf().n > 1 ? ' (' + giftOf().n + ')' : ''), openGift, 'lm-ghost lm-gift-btn', 'star'));
    if (g) row.append(btn('Last dive', openLast, 'lm-ghost', 'book'));
    if (NT && !R) {
      const wait = NT.ready().length;
      if (wait) row.append(btn('Morning check  ·  ' + wait, NT.openMorning, 'lm-ghost lm-night-btn now', 'spark'));
      row.append(btn('Before sleep', NT.openEvening, 'lm-ghost lm-night-btn' + (NT.evening() ? ' now' : ''), 'moon', 'Z'));
    }
    row.append(btn('Missions', openMissions, 'lm-ghost lm-open-missions', 'anchor', 'M'));
    row.append(btn('My cards', () => openCodex(), 'lm-ghost', 'star'));
    row.append(btn('Gear', () => openGear(), 'lm-ghost', 'gear'));
    if (WD) {
      const n = WD.crew(state).mons.length;
      row.append(btn(n ? 'Crew  ·  ' + n : 'Crew', openCrew, 'lm-ghost', 'school', 'C'));
      row.append(btn('Tide dex', () => openDex(), 'lm-ghost', 'book', 'X'));
    }
    if (NEWS()) {
      const fresh = L().news !== NEWS()[0].v;
      row.append(btn("What's new", openNews, 'lm-ghost lm-news-btn' + (fresh ? ' fresh' : ''), 'spark', 'N'));
    }
    if (BN) row.append(btn('Bounties', openBounties, 'lm-ghost', 'crown', 'B'));
    if (IM) row.append(btn('Items  ·  ' + Object.keys(state.items || {}).filter(k => IM.get(k)).length + '/' + IM.LIST.length, openItemLog, 'lm-ghost lm-open-items', 'spark'));
    if ((state.packs || []).length) row.append(btn('Card packs (' + state.packs.length + ')', openPacks, 'lm-ghost lm-open-packs', 'star'));
    if (GY()) row.append(btn('Gyms', openGyms, 'lm-ghost', 'star', 'G'));
    x.append(row);
    x.append(diverLine());
    x.append(hardLine());
    if (GY()) x.append(badgeCase(all));
    main.append(x, scoresEl(state));
    weekRec();
    if (state.vaultOpen) later(openVault, 300);
    // what your deck brings to the dive
    const deck = el('div', 'lm-deck');
    const stats = el('div', 'lm-totals');
    const stat = (n, s, icon) => {
      const d = el('div');
      d.append(ico(icon), el('b', '', String(n)), el('span', '', s));
      stats.append(d);
    };
    stat(totalLv(), 'total level', 'spark');
    if (state.best) stat(state.best.toLocaleString('en') + ' m', 'record', 'crown');
    const bestScore = BN && (BN.life(state).best[R?.diver || state.diver || 'pilot'] || 0);
    if (bestScore) stat(bestScore.toLocaleString('en'), 'best score', 'star');
    stat(due, 'due', 'clock');
    if (lrn) stat(lrn, 'learning', 'book');
    const rs = R ? R.rested || 0 : restedNow();
    if (rs) {
      stat(rs, 'rested', 'moon');
      stats.lastChild.classList.add('lm-rested');
      stats.lastChild.title = 'Time away (6 h or more) fills your rest, up to 8. Every clean recall of a due card spends one for a pearl. Cramming earns nothing.';
    }
    stat(state.bank || 0, 'pearls banked', 'pearl');
    // Keep the full recap available without pushing the menu off screen.
    if (state.log) {
      const last = btn('Last dive', openLast, 'lm-last-dive', 'right');
      last.setAttribute('aria-haspopup', 'dialog');
      stats.append(last);
    }
    // the last dives, as depth bars: the record line is the one to beat
    if (state.hist?.length) {
      const h = el('div', 'lm-hist');
      h.title = 'Recent dives';
      const top = Math.max(...state.hist.map((x) => x.depth), 1);
      for (const x of state.hist.slice(-14)) {
        const b = el('i', x.depth >= state.best ? 'rec' : '');
        b.style.height = Math.max(8, (100 * x.depth) / top) + '%';
        b.title = x.depth.toLocaleString('en') + ' m  ·  floor ' + x.floor;
        h.append(b);
      }
      stats.append(h);
    }
    deck.style.setProperty('--lm-goal', GM_DAY_GOAL);
    deck.append(stats, dailyGoal());
    const subj = el('div', 'lm-subjects');
    const marks = {
      linux: 'M4 5l7 7-7 7M12 19h8',
      nvim: 'M4 20V4l12 16V4M20 17V4',
      tmux: 'M3 4h18v16H3zM11 4v16M11 12h10',
      net: 'M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18Z',
      git: 'M5 8v8M7.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M7.5 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M21 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M6 16c1-5 12.5-1 12.5-8',
      c: 'M12 2l9 5v10l-9 5-9-5V7zM15 9a4 4 0 1 0 0 6',
    };
    for (const [d, i] of Object.entries(DECK_V)) {
      const n = all.filter((c) => c.deck === d).length,
        dd = all.filter(c => c.deck === d && !unseen(c) && gmReady(c) >= 1).length;
      const s = el('button', 'lm-subj');
      s.type = 'button';
      s.onclick = () => openCodex(d);
      s.style.setProperty('--ink', VO[i][3]);
      const lv = skillLv(d),
        xp = skillXp(d),
        p = lv >= 99 ? 1 : (xp - XP_AT[lv]) / Math.max(1, XP_AT[lv + 1] - XP_AT[lv]);
      s.style.setProperty('--lm-xp', p.toFixed(3));
      const mark = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'lm-mark' });
      mark.append(S('path', { d: marks[d] }));
      const count = n + ' active' + (dd ? ' · ' + dd + ' due' : '');
      s.setAttribute('aria-label', 'Browse ' + TOPIC[d] + ' cards, level ' + lv + ', ' + count);
      s.append(mark, el('b', '', TOPIC[d]), el('em', '', 'Lv ' + lv));
      if (all.length) s.append(el('span', '', count));
      s.append(el('i', 'lm-xpbar'));
      s.title = TOPIC[d] + ' level ' + lv + '  ·  ' + xp.toLocaleString('en') + ' xp' + (lv < 99 ? '  ·  ' + (XP_AT[lv + 1] - xp).toLocaleString('en') + ' to ' + (lv + 1) : '') + '. XP is the growth of your memory on due recalls.';
      subj.append(s);
    }
    deck.append(subj, tideLine());
    main.append(deck);
  }
  function logEl(g) {
    const box = el('div', 'lm-log');
    const recovered = g.stats.recovered || {};
    const miss = (g.stats.miss || []).map(gmCard).filter(Boolean).map(gmDiveCard)
      .sort((a, b) => Number(!!recovered[a.id]) - Number(!!recovered[b.id]));
    box.append(micro('Last dive  ·  ' + g.zone + '  ·  ' + g.depth.toLocaleString('en') + ' m'));
    if (miss.length) {
      const list = el('div', 'lm-misslist');
      for (const c of miss.slice(0, 12)) {
        const row = el('div');
        if (recovered[c.id]) row.append(el('b', 'lm-recovered', 'Recalled later'));
        if (c.quiz) row.append(el('span', '', c.desc), el('pre', 'lm-snippet', c.quiz.code));
        row.append(el('code', '', txt(c)), el('span', '', c.quiz ? c.w : sent(c.desc)));
        list.append(row);
      }
      box.append(el('b', '', 'Missed commands' + (Object.keys(recovered).length ? '  ·  ' + Object.keys(recovered).length + ' recovered' : '')), list);
    } else box.append(el('b', '', 'Not a single miss.'));
    return box;
  }
  // how many new cards can still start today, big, and what to do for them when the answer is none
  function newTodayEl() {
    const max = gmDayMax(), had = gmDayRec().newN, left = gmDayStartLeft(), block = gmDayBlock(), room = gmNewRoom(), waiting = gmState().pending.length;
    const box = el('div', 'lm-new-today'), text = el('div'), ready = left > 0 && !block && (room > 0 || waiting > 0);
    box.classList.toggle('none', !ready);
    box.title = gmPaceWhy() + '. The more you get right, the more new cards a day.';
    const why = !left ? had + ' started today. The next ones come tomorrow, or with a win.'
      : block?.k === 'due' ? 'They wait until you review: ' + block.due + ' cards are due, get below ' + gmDuePause() + '.'
      : !ready ? 'They wait until the ones you are learning now sit better.'
      : 'They come to you in your dives. ' + had + ' started today.';
    text.append(el('strong', '', (left === 1 ? 'new card' : 'new cards') + ' left today'), el('span', '', why));
    const pips = el('i', 'lm-new-pips');
    pips.style.setProperty('--n', Math.max(max, 1));
    pips.style.setProperty('--had', Math.min(1, (max - left) / Math.max(max, 1)));
    text.append(pips);
    box.append(el('b', '', String(left)), text);
    return box;
  }
  const endWhy = (g) => g.won ? 'You won  ·  every card in one dive' : g.rec ? 'New record' : g.fatal ? 'Hardcore  ·  one mistake' : g.long ? 'The break was longer than 5 minutes' : g.left ? 'You ended the dive' : g.hearts ? 'No hearts left' : 'Your light went out';
  // the result of the dive that just ended, in one line on the start page
  function endLine(g, S) {
    const mine = g.tally, num = (n) => n.toLocaleString('en');
    if (!mine) return 'Floor ' + g.floor + '. No card answered, so this dive is not in the highscores.';
    return num(mine.points) + ' points  ·  ' + num(mine.cards) + (mine.cards === 1 ? ' card' : ' cards') + ', ' + num(mine.clean) + ' without a mistake  ·  place ' + g.place + ' of ' + S.scores.length + (g.won ? '  ·  +50 pearls' : '');
  }
  function openLast() {
    const g = L().log;
    if (g) sheet('log', (card, close) => {
      card.setAttribute('aria-label', 'Last dive');
      card.append(logEl(g), resultEl(g), btn('Close', close, 'lm-ghost', null, 'Esc'));
    });
  }
  // the whole summary of a dive
  function resultEl(g) {
    const S = L();
    const x = el('div', 'lm-over');
    if (g.won) x.classList.add('won');
    x.append(micro(endWhy(g), g.won || g.rec ? 'gold' : ''));
    x.append(el('h1', 'lm-depth', g.won ? 'All ' + g.cards.all + ' cards' : g.depth.toLocaleString('en') + ' m'));
    x.append(el('p', 'lm-copy', (g.won ? '+50 pearls  ·  win number ' + S.wins + '  ·  ' : g.cards?.all ? g.cards.done + ' of ' + g.cards.all + ' cards  ·  ' : '') + g.zone + '  ·  floor ' + g.floor + '  ·  record ' + S.best.toLocaleString('en') + ' m' +
      (g.hard ? '  ·  hardcore record floor ' + (S.hardBest || g.floor) : '')));
    if (g.place) x.append(el('p', 'lm-copy lm-place-now', 'Place ' + g.place + ' of ' + S.scores.length + ' in your highscores'));
    if (BN && g.score) x.append(BN.overEl(g.score, bHost));
    const end = g.fatal && gmCard(g.fatal.id);
    if (end) {
      // the card that ended the dive, with the correction: it leads the next dive as an echo
      const c = gmDiveCard(end), box = el('div', 'lm-fatal');
      box.append(micro('Ended by', 'bad'), el('p', '', sent(c.desc)));
      if (g.fatal.typed) box.append(el('code', 'lm-fatal-typed', g.fatal.typed));
      box.append(el('code', 'lm-fatal-want', txt(c)));
      box.append(el('small', '', 'It leads your next dive as an echo.'));
      x.append(box);
    }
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
    if (g.stats.tidebreaks) stat(g.stats.tidebreaks, 'Tidebreaks');
    stat(g.stats.surge, 'surges');
    if (g.stats.bets) stat((g.stats.betsWon || 0) + '/' + g.stats.bets, 'bets won');
    if (g.stats.saved) stat(g.stats.saved, 'saved from fading');
    if (g.stats.rested) stat(g.stats.rested, 'rested recalls');
    stat('+' + g.pearls, 'pearls banked');
    x.append(st);
    const names = (ids) => [...new Set(ids || [])].map(gmCard).filter(Boolean).map(gmDiveCard).map(txt).join('  ·  ');
    const evo = {};
    for (const [id, a, b] of g.stats.evolved || []) evo[id] = [evo[id]?.[0] ?? a, b];
    const ev = Object.entries(evo).filter(([, [a, b]]) => b > a);
    if (ev.length) {
      const box = el('div', 'lm-evolved');
      box.append(micro(ev.length + ' species grew', 'gold'));
      for (const [id, [a, b]] of ev.slice(0, 8)) {
        const c = gmCard(id);
        if (!c) continue;
        const r = el('div');
        r.append(el('code', '', txt(gmDiveCard(c))), starsEl(b), el('small', '', STAR_NAME[a] + ' → ' + STAR_NAME[b]));
        box.append(r);
      }
      x.append(box);
    }
    const gains = Object.entries(g.stats.xp || {}).sort((a, b) => b[1] - a[1]);
    if (gains.length) {
      const box = el('div', 'lm-gains');
      for (const [d, n] of gains.slice(0, 4)) {
        const lv = skillLv(d),
          xp = skillXp(d),
          p = lv >= 99 ? 1 : (xp - XP_AT[lv]) / Math.max(1, XP_AT[lv + 1] - XP_AT[lv]);
        const r = el('div');
        r.style.setProperty('--ink', VO[DECK_V[d]][3]);
        r.style.setProperty('--lm-xp', p.toFixed(3));
        r.append(el('b', '', TOPIC[d] + ' ' + lv), el('i', 'lm-xpbar'), el('small', '', '+' + n + ' xp'));
        box.append(r);
      }
      x.append(box);
    }
    {
      const W = weekRec(),
        n = slotsOf(W);
      x.append(el('p', 'lm-tick', 'Tidepool ' + n + ' of 3  ·  ' + Math.min(3, W.days.length) + '/3 days · ' + Math.min(30, W.due) + '/30 due · ' + Math.min(8, W.saves) + '/8 saves'));
    }
    if (S.haunt && S.haunt.length) x.append(el('p', 'lm-haunt', S.haunt.length + ' echo' + (S.haunt.length > 1 ? 'es' : '') + ' will haunt your next dive. Lay them to rest.'));
    if (g.stats.learned && g.stats.learned.length) x.append(el('p', 'lm-learned', 'New species: ' + names(g.stats.learned)));
    if (g.stats.grad && g.stats.grad.length) x.append(el('p', 'lm-learned', 'Three recalls · review scheduled  ' + names(g.stats.grad)));
    return x;
  }
  /* ------------------------------------------------------------------ moves and the type chart */
  let movesOpen = false;
  // the partner's moves: card families of its own subject that you recalled clean and that now hold (good stability)
  function knownMoves() {
    const pm = WD?.partner(L());
    if (!PB || !pm) return [];
    const deck = WD.LINES[pm.sp].deck, n = {};
    for (const c of pool()) {
      const m = c.deck === deck && c.cat && gmMem(c.id);
      if (m && !m.lrn && m.s >= 5 && !needsTeach(c)) n[c.cat] = (n[c.cat] || 0) + 1;
    }
    const cats = Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1)).slice(0, 4);
    return PB.moveSet(pm.sp, cats).map(mv => ({ ...mv, deck, n: n[mv.cat] }));
  }
  function pickMove(mv) {
    const foe = run()?.foe;
    if (!foe || !Q || Q.phase !== 'ask' || busy) return;
    if (mv && foe.pick?.cat === mv.cat) mv = null;
    if (mv) foe.pick = { deck: mv.deck, cat: mv.cat, name: mv.name };
    else delete foe.pick;
    movesOpen = false;
    snd.move();
    save();
    paint();
    root?.focus({ preventScroll: true });
  }
  function movesPop(main, moves, foe) {
    const pop = el('div', 'lm-moves-pop');
    pop.setAttribute('role', 'menu');
    pop.append(micro('Choose a move  ·  your next question comes from its family'));
    for (const mv of moves) {
      const b = btn(mv.name, () => pickMove(mv), 'lm-mv' + (foe.pick?.cat === mv.cat ? ' on' : ''), 'bolt');
      b.setAttribute('role', 'menuitem');
      $('span', b)?.append(el('small', '', mv.n + (mv.n === 1 ? ' card' : ' cards')));
      pop.append(b);
    }
    pop.append(btn('Just answer', () => pickMove(null), 'lm-mv plain'));
    main.append(pop);
  }
  // six types in a ring; each arrow points at the type it is strong against
  function typeRing() {
    const n = WD.LINES.length, R = 92, C = 120, svg = S('svg', { viewBox: '0 0 240 240', class: 'lm-ring', role: 'img' });
    svg.setAttribute('aria-label', WD.LINES.map((l, i) => l.type + ' beats ' + WD.LINES[WD.BEATS[i]].type).join('. '));
    const at = i => [C + R * Math.sin((2 * Math.PI * i) / n), C - R * Math.cos((2 * Math.PI * i) / n)];
    for (let i = 0; i < n; i++) {
      const [x1, y1] = at(i), [x2, y2] = at(WD.BEATS[i]);
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const ax = x2 - ux * 25, ay = y2 - uy * 25, sx = x1 + ux * 25, sy = y1 + uy * 25;
      svg.append(S('line', { x1: sx, y1: sy, x2: ax, y2: ay, stroke: VO[i][3], 'stroke-width': 2, opacity: 0.8 }),
        S('path', { d: `M${ax},${ay} l${-ux * 8 - uy * 5},${-uy * 8 + ux * 5} l${uy * 10},${-ux * 10}Z`, fill: VO[i][3] }));
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i), g = S('g');
      const dot = S('circle', { cx: x, cy: y, r: 22, fill: '#0b2236', stroke: VO[i][3], 'stroke-width': 2 });
      const t = S('text', { x, y: y + 4, 'text-anchor': 'middle', fill: '#e6fbff', 'font-size': 11, 'font-weight': 700 });
      t.textContent = WD.LINES[i].type;
      g.append(dot, t);
      svg.append(g);
    }
    return svg;
  }
  function openTypes() {
    if (!WD) return;
    sheet('types', (card, close) => {
      card.append(micro('Field guide'), el('h2', '', 'Type chart'));
      card.append(typeRing(), el('p', 'lm-ring-note', 'An arrow points at the type it beats. Your partner hits that type with "It\'s super effective!"; a creature of the type that beats your partner is "not very effective" for it.'));
      card.append(btn('Got it', close, 'lm-primary', 'check', 'Enter'));
      overlay.enter = close;
    });
  }
  function openHelp() {
    sheet('help', (card, close) => {
      card.append(micro('Field guide'), el('h2', '', 'How Lumen works'));
      const steps = el('div', 'lm-steps');
      for (const [n, h, p] of [
        ['01', 'Five hearts', 'A right answer hits the creature. A wrong answer, or a reveal, lets it hit you: one heart. Nothing else in a fight hurts you, and there is no clock. A shield next to your hearts takes one hit for you. New hearts are rare. A dive is one go: if you leave, it ends. Answer every card right in one dive and you win.'],
        ['02', 'Cover every subject', 'Answer at least six questions per room, eight against guardians. Each active subject gets a turn. Type your answer and press Enter to strike. The bar under your hearts tracks progress.'],
        ['03', 'Recall in stages', 'Copy once to study. Three spaced recalls without hints schedule a later review. Early practice still strikes, but earns no skill XP. A miss costs one learning step.'],
        ['04', 'Get unstuck', 'Tab offers a clue when available. Press Enter twice on an empty answer to reveal it as a miss. Read the correction, press Enter, then try from memory. Shift + Esc pauses.'],
        ['05', 'Hit harder', 'A fast recall surges, a streak and Bloom (↓) add damage. Shift + Enter bets on your answer for extra damage, and a lost bet costs a heart.'],
        ['06', 'Tidebreak', 'Every third clean recall releases Tidebreak and earns one pearl. A winning bet earns two instead. Angler fang shortens the streak to two. Study and hints preserve your streak. A miss resets it.'],
        ['07', 'Swim together', 'Clear a room without a miss or a hint and the creature swims beside you through the next fight. Watch it send light to your Tidebreak.'],
        ['08', 'Brace or hunt', 'When the arrows appear, ← blocks a bite on a wrong answer and disables betting. → rewards an unaided answer with up to two light, or a pearl if full. Your answer still counts as usual.'],
        ['09', 'Missions', 'Press M in the lobby or on the map. Solve a multi-step mission unaided or get every second recall right to earn a shield once a day. Practice costs no light and leaves your review schedule alone.'],
        ['10', 'My cards', 'Open a card to check its memory level and examples. Stars on trading cards show rarity. Copies improve the finish.'],
      ]) {
        const s = el('div');
        s.append(el('small', '', n), el('h3', '', h), el('p', '', p));
        steps.append(s);
      }
      card.append(steps);
      if (WD) card.append(btn('Type chart', () => openTypes(), 'lm-ghost small', 'school'));
      card.append(btn('Got it', close, 'lm-primary', 'check', 'Enter'));
      overlay.enter = close;
    });
  }
  // The collection includes paused cards. Only the question picker uses pool().
  function collection(ids) {
    const C = gmState();
    const owned = (ids || [...new Set([...C.intro, ...C.pending])]).map(gmCard).filter(Boolean);
    return owned.map(c => {
      const q = gmDiveCard(c), m = gmMem(c.id), level = stars(c);
      const waiting = C.pending.includes(c.id), active = !waiting && valid(c);
      const due = active && !!m && gmReady(c) >= 1;
      const status = waiting ? 'Waiting' : !active ? 'Paused' : !m ? 'New' : m.lrn ? 'Learning' : 'Learned';
      // Learning steps start at a placeholder difficulty of 5. Wait for a real estimate.
      const score = m?.n && !m.lrn && Number.isFinite(m.d) ? Number(m.d.toFixed(1)) : null;
      const band = score == null ? 'Unrated' : score < 4 ? 'Easy' : score < 6 ? 'Medium' : 'Hard';
      const flags = [status];
      if (active) flags.push('Active');
      if (due) flags.push('Due');
      if (C.marked?.[c.id]) flags.push('Marked');
      if (C.hard?.[c.id]) flags.push('Marked hard');
      if (C.known?.[c.id]) flags.push('Known');
      const section = GM_TIER[gmRarity(c)], unit = DECKS[c.deck].units[c.unit]?.name || c.cat;
      const note = C.notes?.[c.id];
      const search = [TOPIC[c.deck], unit, c.cat, c.keys, c.desc, q.quiz?.code, q.desc, q.keys, ...q.altKeys, q.w, note].join(' ').toLowerCase();
      return { c, q, level, status, flags, due, score, band, section, unit, note, search, attempts: m?.n || 0, misses: m?.l || 0 };
    });
  }
  function cardDetails(entry) {
    const { c, q, unit, section, note, flags, attempts, misses, level } = entry;
    const box = el('div', 'lm-card-details');
    const facts = [unit, sent(section), STAR_NAME[level], attempts + ' reviews', misses + ' misses'];
    facts.push(...flags.filter(s => ['Marked', 'Marked hard', 'Known'].includes(s)));
    box.append(micro(facts.join('  ·  ')));
    if (q.quiz) {
      box.append(el('pre', 'lm-snippet', q.quiz.code));
      const answer = el('p', 'lm-card-answer', 'Answer  ');
      answer.append(el('code', '', q.keys));
      box.append(answer, el('p', '', q.w), notesEl(q.quiz.notes));
      const original = el('p', 'lm-original', 'Original card  ');
      original.append(el('code', '', c.keys));
      box.append(original);
    } else {
      if (c.w) box.append(el('p', '', sent(c.w)));
      if (c.parts?.length) {
        const parts = el('div', 'lm-parts');
        for (const [k, what] of c.parts) {
          const line = el('div');
          line.append(el('code', '', k), el('span', '', what));
          parts.append(line);
        }
        box.append(parts);
      }
      const example = c.b && c.a ? c.b + '\n→ ' + c.a : c.m;
      if (example) box.append(el('pre', 'lm-snippet', example));
    }
    const why = nameEl(c);
    if (why) box.append(why);
    if (note) box.append(el('p', 'lm-card-note', 'Your note  ·  ' + note));
    return box;
  }
  /* ------------------------------------------------------------------ the collection as trading cards */
  // rarity is the card's own: how hard and how rare the command is (cardStars, 1 to 5), the same for everyone.
  // [class, name, symbol] by stars
  const RARITY = [null,
    ['common', 'Common', '●'], ['uncommon', 'Uncommon', '◆'], ['rare', 'Rare', '★'], ['holo', 'Epic', '✦'], ['mythic', 'Legendary', '❂'],
  ];
  // the finish grows with the copies you pulled from packs; every step keeps the ones before it
  const FINISHES = [[0, 'first print', ''], [1, 'gloss', 'f-gloss'], [2, 'foil', 'f-foil'], [4, 'reverse holo', 'f-rev'], [7, 'aura', 'f-aura'], [12, 'prism', 'f-prism']];
  const copiesOf = c => (gmState().copies || {})[c.id] || 0;
  const finishOf = n => FINISHES.filter(f => n >= f[0]).pop();
  const finishCls = n => FINISHES.filter(f => f[2] && n >= f[0]).map(f => f[2]).join(' ');
  const DECK_HUE = { linux: -150, nvim: -30, tmux: 34, net: 12, git: 56, c: 80 };
  const artCache = new Map();
  const hashId = id => [...String(id)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  // the creature of the subject on its own water, painted once per subject, pose and shape
  function cardArt(deck, variant, full) {
    const key = deck + ':' + variant + (full ? ':full' : '');
    if (artCache.has(key)) return artCache.get(key);
    const v = DECK_V[deck], w = 300, h = full ? 420 : 210;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    let url = '';
    try {
      const c = cv.getContext('2d');
      c.drawImage(TideOcean.sea(w, h, (v + variant * 2) % 7, DECK_HUE[deck]), 0, 0);
      TideOcean.animal(c, v, w * (0.5 + (variant - 1) * 0.06), h * (full ? 0.4 : 0.52), full ? 0.44 : 0.3, 1.3 + variant * 2.1, 0.45, false);
      url = cv.toDataURL('image/jpeg', 0.84);
    } catch (e) { /* the frame alone still reads as a card */ }
    artCache.set(key, url);
    return url;
  }
  const rarityOf = entry => cardStars(entry.c);
  function memDays(c) {
    const m = gmMem(c.id);
    if (!m || !Number.isFinite(m.s)) return '–';
    return m.s < 1 ? '<1 d' : m.s < 100 ? Math.round(m.s) + ' d' : Math.round(m.s / 30) + ' mo';
  }
  // the card: name and level on top, the art, the type line, the move (the task), weakness, rarity and number
  function tradingCard(entry, onOpen, big = false) {
    const { c, q, level, score, due, section } = entry;
    const star = rarityOf(entry), [rc, rname, sym] = RARITY[star], copies = copiesOf(c), fin = finishOf(copies);
    const card = el(onOpen ? 'button' : 'div', 'tc tc-r-' + rc + ' ' + finishCls(copies) + (big ? ' tc-big' : ''));
    if (onOpen) {
      card.type = 'button';
      card.onclick = e => { e.stopPropagation(); onOpen(); };
    }
    card.style.setProperty('--ink', VO[DECK_V[c.deck]][3]);
    const name = q.quiz ? q.keys : txt(c);
    card.setAttribute('aria-label', name + ', ' + star + ' stars, ' + rname + ', ' + TOPIC[c.deck] + ', ' + copies + ' copies');
    const inner = el('div', 'tc-in');
    const top = el('div', 'tc-top');
    top.append(el('code', 'tc-name', name));
    const st = el('span', 'tc-stars');
    st.title = star + ' of 5 stars: how rare and hard the command is';
    st.append(document.createTextNode('★'.repeat(star)), el('i', '', '★'.repeat(5 - star)));
    top.append(st, el('i', 'tc-type'));
    const art = el('div', 'tc-art');
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    img.src = cardArt(c.deck, hashId(c.id) % 3, rc === 'mythic');
    art.append(img, el('i', 'tc-foil'));
    if (due) art.append(el('span', 'tc-due', 'due'));
    if (!level) art.append(el('span', 'tc-new', 'new'));
    if (copies) art.append(el('span', 'tc-copies', '×' + copies));
    const strip = el('div', 'tc-strip', TOPIC[c.deck] + '  ·  ' + sent(section) + ' course');
    const move = el('div', 'tc-move');
    const mt = el('div', 'tc-move-t');
    mt.append(el('b', '', 'Recall'), el('p', '', sent(q.desc)));
    const dmg = el('span', 'tc-dmg');
    dmg.append(document.createTextNode(score == null ? '–' : score.toFixed(1)), el('small', '', 'diff'));
    move.append(mt, dmg);
    const foot = el('div', 'tc-foot');
    const weak = (DECKS[c.deck].rel[c.id] || []).find(x => x && x.id !== c.id);
    const wk = el('span', 'tc-weak');
    wk.append(el('small', '', 'weakness'));
    if (weak) wk.append(el('code', '', txt(weak)));
    else wk.append(document.createTextNode('none'));
    const mem = el('span', 'tc-mem');
    mem.append(el('small', '', 'memory'), document.createTextNode(memDays(c)));
    foot.append(wk, mem);
    const set = el('div', 'tc-set');
    set.append(el('span', 'tc-sym', sym), el('span', '', rname + (copies ? '  ·  ' + fin[1] : '')), el('span', 'tc-no', String(entry.no || 0).padStart(3, '0') + '/' + String(entry.of || 0).padStart(3, '0')));
    inner.append(top, art, strip, move, foot, set);
    if (big && c.w) inner.append(el('p', 'tc-flavor', sent(c.w)));
    card.append(inner, el('i', 'tc-shine'));
    // the foil follows the light: tilt and sheen move with the pointer
    card.onpointermove = e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      card.style.setProperty('--rx', ((0.5 - y) * (big ? 16 : 12)).toFixed(2) + 'deg');
      card.style.setProperty('--ry', ((x - 0.5) * (big ? 20 : 14)).toFixed(2) + 'deg');
      card.classList.add('lit');
    };
    card.onpointerleave = () => {
      card.classList.remove('lit');
      for (const k of ['--rx', '--ry']) card.style.setProperty(k, '0deg');
    };
    return card;
  }
  function openCodex(deck = '', back) {
    const active = run()?.foe?.q;
    const hidden = active?.phase === 'ask' ? active.id : null;
    const all = collection().reverse().filter(e => e.c.id !== hidden);
    // numbered in the order you found them, like a set
    all.forEach((entry, i) => { entry.no = all.length - i; entry.of = all.length; });
    const holo = all.filter(e => rarityOf(e) === 4).length, myth = all.filter(e => rarityOf(e) === 5).length;
    const pulled = all.reduce((n, e) => n + copiesOf(e.c), 0);
    let inspect = null, shown = [];
    const card = sheet('codex', (card, close) => {
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-label', 'My cards');
      const header = el('div', 'lm-cards-head');
      const title = el('div');
      title.append(micro('Bestiary  ·  ' + all.length + ' cards  ·  ' + myth + ' legendary  ·  ' + holo + ' epic  ·  ' + pulled + ' copies from packs'), el('h2', '', 'My cards'));
      if (hidden) title.append(el('small', '', 'Your current question is hidden until you answer.'));
      header.append(title, btn(back ? 'Back' : 'Close', close, 'lm-ghost small', back ? 'back' : 'x', 'Esc'));
      const tabs = el('div', 'lm-tabs');
      for (const d of ['', ...Object.keys(DECK_V)]) {
        const n = d ? all.filter(e => e.c.deck === d).length : all.length;
        const b = btn(d ? TOPIC[d] : 'All', () => { deck = d; render(); }, 'lm-ghost small');
        b.dataset.deck = d;
        b.style.setProperty('--ink', d ? VO[DECK_V[d]][3] : 'var(--ice)');
        b.append(el('small', '', String(n)));
        tabs.append(b);
      }
      const controls = el('div', 'lm-card-filters');
      const search = el('input');
      search.type = 'search';
      search.placeholder = 'Search questions, code or answers';
      search.setAttribute('aria-label', 'Search cards');
      search.oninput = () => render();
      controls.append(search);
      const select = (name, options) => {
        const field = el('select');
        field.setAttribute('aria-label', name);
        for (const option of options) field.append(el('option', '', option));
        field.onchange = () => render();
        controls.append(field);
        return field;
      };
      const difficulty = select('Difficulty', ['All difficulties', 'Easy', 'Medium', 'Hard', 'Unrated']);
      const section = select('Course level', ['All levels', ...Object.values(GM_TIER).map(sent)]);
      const status = select('Status', ['All states', 'Active', 'Due', 'New', 'Learning', 'Learned', 'Marked', 'Marked hard', 'Known', 'Paused', 'Waiting']);
      const sorts = {
        'Newest first': null,
        'Hardest first': (a, b) => (b.score ?? -1) - (a.score ?? -1),
        'Most misses': (a, b) => b.misses - a.misses,
        'Fewest stars': (a, b) => a.level - b.level,
        'Rarest first': (a, b) => rarityOf(b) - rarityOf(a) || copiesOf(b.c) - copiesOf(a.c),
        'Most copies': (a, b) => copiesOf(b.c) - copiesOf(a.c) || rarityOf(b) - rarityOf(a),
        'Due first': (a, b) => Number(b.due) - Number(a.due),
        'A–Z': (a, b) => a.c.keys.localeCompare(b.c.keys),
      };
      const sort = select('Sort cards', Object.keys(sorts));
      const bar = el('div', 'lm-cards-bar');
      const count = el('b');
      count.setAttribute('aria-live', 'polite');
      const clear = btn('Clear filters', () => {
        deck = search.value = '';
        for (const field of [difficulty, section, status, sort]) field.selectedIndex = 0;
        render();
        search.focus();
      }, 'lm-ghost small', 'reset');
      bar.append(count, el('span', '', '★ how rare the command is  ·  finish grows with copies: gloss 1  ·  foil 2  ·  reverse holo 4  ·  aura 7  ·  prism 12'), clear);
      const list = el('div', 'lm-codex tc-grid');
      // one card up close: big, tilting, with everything about it beside it. ← → walk through the set
      function openInspect(i) {
        closeInspect();
        const entry = shown[i];
        if (!entry) return;
        const box = el('div', 'tc-inspect');
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-label', 'Card');
        const stageBox = el('div', 'tc-stage');
        stageBox.append(tradingCard(entry, null, true));
        const side = el('div', 'tc-side');
        const nav = el('div', 'lm-row');
        nav.append(btn('Collection', closeInspect, 'lm-ghost small', 'back', 'Esc'),
          btn('', () => openInspect((i - 1 + shown.length) % shown.length), 'lm-ghost small lm-round', 'left'),
          btn('', () => openInspect((i + 1) % shown.length), 'lm-ghost small lm-round', 'right'));
        nav.children[1].setAttribute('aria-label', 'Previous card');
        nav.children[2].setAttribute('aria-label', 'Next card');
        side.append(nav, cardDetails(entry));
        box.append(stageBox, side);
        box.onclick = e => { if (e.target === box) closeInspect(); };
        card.append(box);
        inspect = { box, i };
        requestAnimationFrame(() => box.classList.add('in'));
        box.querySelector('button').focus({ preventScroll: true });
      }
      function closeInspect() {
        if (!inspect) return;
        inspect.box.remove();
        list.children[inspect.i]?.focus({ preventScroll: true });
        inspect = null;
      }
      function render() {
        for (const b of tabs.children) {
          const on = b.dataset.deck === deck;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        }
        const term = search.value.trim().toLowerCase();
        const matches = all.filter(x => (!deck || x.c.deck === deck) && x.search.includes(term) &&
          (!difficulty.selectedIndex || x.band === difficulty.value) && (!section.selectedIndex || x.section === section.value.toLowerCase()) &&
          (!status.selectedIndex || x.flags.includes(status.value)));
        if (sorts[sort.value]) matches.sort(sorts[sort.value]);
        count.textContent = matches.length + ' of ' + all.length + ' cards';
        shown = matches;
        list.replaceChildren(...matches.map((entry, i) => tradingCard(entry, () => openInspect(i))));
        if (!matches.length) list.append(el('p', 'lm-no-cards', all.length ? 'No matching cards. Try clearing a filter.' : 'Your first cards will appear here when you dive.'));
        list.scrollTop = 0;
      }
      card.append(header, tabs, controls, bar, list);
      render();
      card.onkeydown = e => {
        e.stopPropagation();
        if (inspect && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault();
          openInspect((inspect.i + (e.key === 'ArrowLeft' ? -1 : 1) + shown.length) % shown.length);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (inspect) closeInspect();
          else close();
        } else if (e.key === 'Tab') {
          cycleFocus(e, inspect?.box || card);
        }
      };
    }, back);
    card.querySelector('input').focus({ preventScroll: true });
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
  // THE BREAK: silence, and five minutes at most. Then the dive is over, like any dive that was left.
  // It lasts as long as a sheet opened from the menu is there (the cards lead back to it).
  const BREAK_MS = 5 * 60000;
  let breakAt = 0, breakT = 0;
  const breakLeft = () => Math.max(0, breakAt + BREAK_MS - Date.now());
  function startBreak() {
    if (breakAt) return;
    breakAt = Date.now();
    if (typeof holdSound === 'function') holdSound(true);
    breakT = setInterval(breakTick, 250);
  }
  function endBreak() {
    if (!breakAt) return;
    const ms = Date.now() - breakAt;
    breakAt = 0;
    clearInterval(breakT);
    if (Q?.tShown != null) Q.tShown += ms;   // the question did not run on meanwhile
    if (run()?.foe?.q?.shown) run().foe.q.shown += ms;
    if (typeof holdSound === 'function') holdSound(false);
    music();
  }
  function breakTick() {
    if (!breakAt) return;
    const ms = breakLeft(), s = Math.ceil(ms / 1000), box = ui && $('.lm-break', ui);
    if (box) {
      box.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      box.classList.toggle('soon', s <= 60);
    }
    if (!ms) closeSheet(() => die('break'));
  }
  function openPause() {
    if (busy) return;
    startBreak();
    sheet('pause', function build(card, close) {
      const R = run();
      card.append(micro('Break  ·  floor ' + R.floor), el('h2', 'lm-break', ''), el('p', '', 'Breathe. When the time is up, the dive ends.'));
      later(breakTick, 0);
      const rl = el('div', 'lm-relics compact');
      for (const k of [...new Set(R.relics)]) if (RELICS[k]) rl.append(relicEl(k));
      if (R.relics.length) card.append(rl);
      RX('pause', card);
      const row = el('div', 'lm-row');
      row.append(btn('Continue', close, 'lm-primary', 'play', 'Esc'), btn('End this dive', () => closeSheet(() => die('left')), 'lm-ghost', 'back'));
      const sound = btn(lsGet('root.music', 'on') === 'off' ? 'Music off' : 'Music on', () => {
        lsSet('root.music', lsGet('root.music', 'on') === 'off' ? 'on' : 'off');
        silence();
        music();
        sheet('pause', build);
      }, 'lm-ghost', lsGet('root.music', 'on') === 'off' ? 'mute' : 'sound');
      row.append(btn('My cards', () => openCodex('', openPause), 'lm-ghost', 'book'), sound);
      card.append(row);
    });
  }
  // out of a room's quiz: it waits, and opens again when you walk in
  function toMap() {
    busy = false;
    paint();
    root.focus({ preventScroll: true });
  }
  // a dive saved before kelp beds existed: hand out the nets and grow a bed on the open floor
  function kelpUpgrade(R) {
    // a dive saved before the walkable reef: grow its tiles from a fresh seed, the diver stands in the room it was in
    wdlg = wnpc = null;
    if (LW && R.map && !R.map.world) R.map.world = { seed: (Math.random() * 2 ** 31) >>> 0 };
    if (!WD || !R.map) return;
    if (R.nets == null) R.nets = WD.NETS;
    const rooms = Object.values(R.map.rooms);
    if (rooms.some(r => r.t === 'kelp')) return;
    const open = shuffle(rooms.filter(r => r.t === 'fight' && !r.v && !r.d && !r.hidden && mk(r.x, r.y) !== R.foe?.key));
    if (open[0]) open[0].t = 'kelp';
  }
  function resume() {
    const R = run();
    if (!R) return start();
    // a hardcore mistake stays fatal across a reload or a trip to another page
    if (R.light <= 0 || R.fatal) return die();
    kelpUpgrade(R);
    diveDay();
    save();
    if (R.descend) {
      mode = 'map';
      paint();
      music();
      openDescend(R.descend.got);
      return;
    }
    if (R.foe) {
      // Reloaded in the short pause between creatures of the same shoal.
      if (R.foe.pack && R.foe.hp === 0 && !R.foe.q) return fight(R.foe.key, false, null, R.foe.pack);
      mode = 'fight';
      music();
      if (R.foe.strike) {
        busy = true;
        paint();
        return afterStrike();
      }
      ask(null, true);
      return;
    }
    mode = 'map';
    paint();
    music();
    const room = R.map.rooms[R.map.cur];
    if (room?.quiz) roomQuiz(room, R.map.cur);
  }

  function scene() {
    if (mode === 'training') return training.scene();
    const R = run();
    if (mode === 'lobby' || !R) {
      const selected = R ? diver() : L().diver;
      return { mode, hue: 0, seed: 0, dark: 0.12, light: 1,
        color: BN?.lamp(L()) || (DIVERS[selected] || DIVERS.pilot)[2], pilot: 1,
        foe: mode === 'lobby' ? { v: 0, color: VO[0][3], boss: false } : null, orb: null };
    }
    // walking: the reef covers the whole screen, so the big scene behind it rests
    if (mode === 'map' && viewOf(R.map) === 'world' && !R.map.ping) return { mode, covered: true };
    const z = zoneOf(R.floor);
    const foe = mode === 'fight' && R.foe?.hp > 0
      ? { v: R.foe.v, species: R.foe.species, color: R.foe.color, boss: R.foe.boss, lum: R.foe.lum, netted: !!netFx, warn: !!R.foe.move || !!IX?.warn(R.foe), enraged: !!R.foe.enraged,
        charge: R.foe.intent && IX ? IX.tension(R.foe) : R.foe.charge / Math.max(1, R.foe.chargeMax) }
      : mode === 'map' && R.lastRoom?.name && !R.map.ping && innerWidth >= 1100 && innerHeight >= 600
        ? { v: R.lastRoom.v, color: R.lastRoom.color, boss: R.lastRoom.boss } : null;
    let orb = null;
    if (mode === 'fight' && Q?.c) {
      const v = DECK_V[Q.c.deck] ?? 0;
      orb = { n: Q.phase === 'ask' ? Q.typed.length : Q.pos, phase: Q.phase === 'teach' ? 'retype' : Q.phase, color: VO[v][3], combo: R.combo, ready: canBreak(R) };
    }
    const pm = WD?.partner(L());
    const ally = pm ? pm.sp : R.companion;
    const companion = mode === 'fight' && R.foe && ally != null
      ? { v: ally, color: VO[ally][3] } : null;
    return { mode, hue: z.hue, seed: z.seed, dark: darkOf(R.floor), light: R.light / R.max, color: BN?.lamp(L()) || DIVERS[diver()][2], pilot: 1, companion, foe, orb, bloom: R.bloomLeft > 0 };
  }
  function paint() {
    if (!ui) return;
    if (mode === 'training') return training.render();
    const main = el('div', 'lm-page');
    root.dataset.mode = mode;
    if (mode !== 'map' || run()?.map?.view === 'chart') wlive = false;
    BN?.paintRoot(root, L());
    const keep = overlay ? overlay.ov : null;
    ui.replaceChildren();
    if (run() && (mode === 'map' || mode === 'fight')) ui.append(hud());
    else {
      const top = el('header', 'lm-top');
      const brand = el('div', 'lm-brand');
      brand.append(ico('lamp'), el('span', '', 'typeahead'));
      const nav = el('nav', 'lm-nav');
      nav.setAttribute('aria-label', 'Main');
      if (mode === 'lobby') nav.append(btn('How it works', openHelp, 'lm-ghost small', 'book'));
      nav.append(btn('Learn', () => showView('learnhub'), 'lm-ghost small', 'book'), btn('Coach', () => showView('plan'), 'lm-ghost small lm-coach', 'star'),
        btn('Today', () => showView('home'), 'lm-ghost small'), btn('More', () => showView('more'), 'lm-ghost small'));
      top.append(brand, nav);
      ui.append(top);
    }
    ui.append(main);
    ({ lobby, map: mapView, fight: fightView })[mode](main);
    if (keep) {
      ui.append(keep);
      keep.querySelector('.lm-card').focus({ preventScroll: true });
    }
    // a floor that ended before a reload: its pack and its adaptation are still waiting
    if (mode === 'map' && !keep && !busy && run()?.descend && !run().descend.drop) later(() => { if (!overlay && mode === 'map' && run()?.descend && !run().descend.drop) openDescend(run().descend.got); }, 0);
  }

  /* ------------------------------------------------------------------ keys */
  function cycleFocus(e, box) {
    const controls = box.querySelectorAll('button:enabled, input:enabled, select:enabled, [tabindex="0"]');
    const first = controls[0], last = controls[controls.length - 1];
    if (!first || e.target === box || (e.shiftKey ? e.target === first : e.target === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  }
  // Guided typing accepts both literal spellings and the real key sequence.
  function copyKeys(k, chord, rest) {
    if (k === ' ' && rest.startsWith('Space')) return 'Space';
    if (k === 'Escape' && rest.startsWith('Esc')) return 'Esc';
    if (chord) {
      const combo = 'C-' + k.toLowerCase();
      return rest === combo ? combo : combo + ' ';
    }
    return k.length === 1 ? k : '';
  }
  function key(e) {
    if (e.metaKey) return;
    if (mode === 'training') return training.key(e);
    if (e.repeat && (['Enter', 'Escape', 'Tab'].includes(e.key) || (overlay && !overlay.key && /^[1-9]$/.test(e.key)))) {
      e.preventDefault();
      return;
    }
    if (overlay && e.key === 'Tab') return cycleFocus(e, overlay.ov.firstChild);
    if ((overlay || mode !== 'fight') && e.target?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    // Option and AltGr produce printable characters such as {, ] and |.
    const altText = e.altKey && e.key.length === 1 && (overlay?.key || (!overlay && mode === 'fight'));
    const chord = e.ctrlKey && !e.altKey && /^[a-z]$/i.test(e.key) && (overlay?.cls === 'discover' || overlay?.typing || (!overlay && mode === 'fight'));
    if ((e.ctrlKey || e.altKey) && e.key !== 'Backspace' && !altText && !chord) return;
    if (overlay) {
      if (overlay.key && overlay.key(e, chord)) return;
      if (e.key === 'Escape' && !overlay.locked) {
        e.preventDefault();
        closeSheet(overlay.onClose);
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
    if (BN && e.key.toLowerCase() === 'b' && (mode === 'lobby' || mode === 'map') && !(mode === 'map' && run()?.map?.ping)) {
      e.preventDefault();
      if (!e.repeat) openBounties();
      return;
    }
    if (WD && e.key.toLowerCase() === 'c' && (mode === 'lobby' || mode === 'map') && !(mode === 'map' && run()?.map?.ping)) {
      e.preventDefault();
      if (!e.repeat) openCrew();
      return;
    }
    if (WD && e.key.toLowerCase() === 'x' && (mode === 'lobby' || mode === 'map') && !(mode === 'map' && run()?.map?.ping)) {
      e.preventDefault();
      if (!e.repeat) openDex();
      return;
    }
    if (GY() && e.key.toLowerCase() === 'g' && mode === 'lobby') {
      e.preventDefault();
      if (!e.repeat) openGyms();
      return;
    }
    if (e.key.toLowerCase() === 'm' && (mode === 'lobby' || mode === 'map')) {
      e.preventDefault();
      if (!e.repeat) openMissions();
      return;
    }
    if (mode === 'lobby') {
      // right after a dive, a frantic Enter must not start the next one
      if (performance.now() - overAt < 1500) return;
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !run()) {
        e.preventDefault();
        cycleDiver(e.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (e.key.toLowerCase() === 'n' && mode === 'lobby' && NEWS()) {
        e.preventDefault();
        if (!e.repeat) openNews();
        return;
      }
      if (NT && e.key.toLowerCase() === 'z' && !run()) {
        e.preventDefault();
        if (!e.repeat) NT.openEvening();
        return;
      }
      if (e.key.toLowerCase() === 'h' && !run() && mode === 'lobby') {
        e.preventDefault();
        if (!e.repeat) toggleHard();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        diveGate(run() && mode === 'lobby' ? resume : start);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        showView('home');
      }
      return;
    }
    if (mode === 'map') return mapKey(e);
    if (mode === 'fight') return fightKey(e, chord);
  }
  function worldKey(e, R, M) {
    const k = e.key, f = W_ACT[k];
    if (f) {
      e.preventDefault();
      root?.focus({ preventScroll: true });
      if (e.repeat) return;
      wheldKeys = wheldKeys.filter((h) => h.code !== e.code).concat({ code: e.code, f });
      wbumped = '';
      // a new key replaces a clicked route
      if (wanim) wqueue = [f];
      else {
        wqueue = [];
        worldStep(f);
      }
      return;
    }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (!e.repeat) worldUse(false);
      return;
    }
    if (k === 'p' && R.sonar > 0) {
      e.preventDefault();
      M.view = 'chart';
      M.ping = true;
      paint();
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      openPause();
    }
  }
  function mapKey(e) {
    const R = run(),
      M = R.map,
      k = e.key;
    if (wdlg) return wdlgKey(e);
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
    // Tab flips between walking the reef and the sonar chart
    if (k === 'Tab' && worldOn() && !e.shiftKey) {
      e.preventDefault();
      M.view = viewOf(M) === 'world' ? 'chart' : null;
      root?.focus({ preventScroll: true });
      paint();
      return;
    }
    if (viewOf(M) === 'world') return worldKey(e, R, M);
    const d = { ArrowRight: [1, 0], d: [1, 0], l: [1, 0], ArrowLeft: [-1, 0], a: [-1, 0], h: [-1, 0], ArrowDown: [0, 1], s: [0, 1], j: [0, 1], ArrowUp: [0, -1], w: [0, -1], k: [0, -1] }[k];
    if (d) {
      e.preventDefault();
      root.focus({ preventScroll: true });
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
  function fightKey(e, chord) {
    const k = e.key;
    // any key skips the intro; it never reaches the answer, the question is not shown yet
    if (intro) {
      if (k === 'Escape' && e.shiftKey) return void (e.preventDefault(), openPause());
      if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(k)) {
        e.preventDefault();
        if (!e.repeat) endIntro();
      }
      return;
    }
    if (!Q || busy) {
      if (k.length === 1 || k === 'Tab' || k === 'Enter') e.preventDefault();
      return;
    }
    if (Q.phase === 'choose') {
      if (k === 'Escape') { e.preventDefault(); openPause(); return; }
      if (k === 'Tab') return;
      if ((k === 'Enter' || k === ' ') && e.target?.tagName === 'BUTTON') return;
      e.preventDefault();
      if (e.repeat) return;
      if (k === 'ArrowLeft' || k === '1' || k === 'Enter') chooseTactic('brace');
      else if (k === 'ArrowRight' || k === '2') chooseTactic('hunt');
      return;
    }
    const color = VO[DECK_V[Q.c.deck] ?? 0][3];
    // Shift+Esc always pauses; Esc pauses unless you are in the middle of an answer (then it is the key)
    const escIsKey = Q.phase === 'ask' ? Q.c.keys.startsWith('<Esc>') :
      (Q.phase === 'retype' || Q.phase === 'teach') && Q.text.slice(Q.pos).startsWith('Esc');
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
      const word = copyKeys(k, chord, Q.text.slice(Q.pos));
      if (word) {
        e.preventDefault();
        for (const ch of word) if (Q.phase !== 'done') retypeKey(ch);
      } else if (k === 'Tab' || k === 'Enter') e.preventDefault();
      return;
    }
    if (Q.phase !== 'ask') return;
    const add = (str) => {
      if (Q.typed.length + str.length > MAX_ANSWER) return;
      if (!Q.t0) Q.t0 = performance.now();
      Q.emptyAt = 0;
      Q.typed += str;
      snd.key(Q.typed.length);
      stage?.mote(color);
      updateAnswer();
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
    if (k === 'ArrowDown') {
      e.preventDefault();
      startBloom();
      return;
    }
    if (k === 'ArrowUp' && run().foe?.wild) {
      e.preventDefault();
      toggleNet();
      return;
    }
    if (k === 'ArrowRight' && run().foe?.wild && !Q.typed) {
      e.preventDefault();
      flee();
      return;
    }
    if (k === 'Backspace') {
      e.preventDefault();
      if (!Q.typed) return;
      if (e.ctrlKey || e.altKey) Q.typed = Q.typed.replace(/\S+\s*$|\s+$/, '');
      else Q.typed = Q.typed.slice(0, -1);
      stage?.unmote();
      updateAnswer();
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      add('Esc');
      return;
    }
    if (chord) {
      e.preventDefault();
      add('C-' + k.toLowerCase() + ' ');
      return;
    }
    if (k === ' ' && (/C-[a-z] $/.test(Q.typed) || (Q.c.deck === 'nvim' && /^[\[\]]$/.test(Q.typed)))) {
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
    session++;
    Q = null;
    // Establish the statistics baseline before any answers are recorded.
    gmTimeRec();
    clearInterval(pulse);
    pulse = setInterval(heartbeat, 1150);
    // a dive that was left by closing or reloading the page is over
    if (run() && !live) {
      settle('left');
      const g = L().log;
      later(() => toast('You left your last dive, so it ended on floor ' + g.floor + '. ' + g.pearls + ' pearls were banked'), 600);
    }
    root = $('#view-lumen');
    root.tabIndex = -1;
    if (!canvas) {
      canvas = el('canvas', 'lm-water');
      canvas.setAttribute('aria-hidden', 'true');
      ui = el('div', 'lm-ui');
      root.replaceChildren(canvas, ui);
    }
    stage?.stop();
    stage = LumenScene.mount(canvas, scene, snd.call);
    training = setupTraining();
    overlay = null;
    busy = false;
    ended = false;
    mode = 'lobby';
    paint();
    // an update you can see: the newest news opens once by itself
    if (NEWS() && L().news !== NEWS()[0].v) later(openNews, 700);
    // a save with no crew: the first partner is chosen once the news is read
    if (WD && GY() && !WD.crew(L()).mons.length && !L().starterAsked) {
      let tries = 0;
      const ask = () => {
        if (mode !== 'lobby' || tries++ > 8) return;
        if (overlay) return later(ask, 1200);
        L().starterAsked = 1;
        openStarter();
      };
      later(ask, 1100);
    }

  }
  function leave() {
    endBreak();
    session++;
    if (atRisk()) settle('left');
    clearInterval(pulse);
    silence();
    stage?.stop();
    stage = null;
    training?.stop();
    training = null;
    overlay = null;
    busy = false;
    Q = null;
  }
  // the event rooms, when their module is loaded (it is optional: tests and old pages run without it)
  const EV = typeof LumenEvents !== 'undefined' ? LumenEvents.mount({
    ROOM, P, RELICS, TOPIC, el, ico, btn, micro, run, save, paint, sheet, closeSheet, overlay: () => overlay,
    pool, needsTeach, dive: gmDiveCard, txt, correct, grade, noteMiss, remember, quest: gmQuest, rollRelic, getRelic,
    relicEl, met, hurt, heal, pearls, die, later, flashText, sfx, asksOf, sent, topicOf, questionEl, signEl,
    ring: color => stage?.ring(1.2, color, true),
    // the rapids: straight down, without the guardian's light, pack or adaptation
    downstream: () => {
      closeSheet(() => {});
      run().floor++;
      stage?.dive();
      snd.dive();
      newFloor(false);
    },
  }) : null;
  // the round before sleep and its morning check (optional module too)
  const NT = typeof LumenNight !== 'undefined' ? LumenNight.mount({
    el, ico, btn, micro, sheet, closeSheet, save, signEl, pool, unseen, later, overlay: () => overlay, state: () => L(),
    mem: id => gmMem(id), ready: gmReady, say: text => toast(text),
    card: id => { const c = gmCard(id); return valid(c) ? c : null; },
    key: c => txt(gmDiveCard(c)), task: c => { const d = gmDiveCard(c); return sent(d.quiz && d.w ? d.w : d.desc); },
    // new cards only while the day has room for them: the ones already waiting first, then the next of the plan
    fresh: n => {
      const open = pool().filter(needsTeach).slice(0, n);
      if (open.length < n && !gmDayBlock()) {
        const more = gmNextNew(n - open.length).filter(valid).slice(0, Math.max(0, Math.min(gmNewRoom(), n - open.length)));
        open.push(...more);
      }
      return open;
    },
    question: (id, plain) => {
      const card = gmCard(id);
      if (!gmState().intro.includes(id)) gmRunAddCards(null, [card]);   // a new card starts when you first see it
      const c = gmDiveCard(card), ask = plain ? null : askAt(c, pickAsk(c)), want = txt(askAnswer(c, ask));
      if (ask) (L().asked ||= {})[id] = asksOf(c).indexOf(ask) + 1;
      const why = c.w && !ask?.a ? sent(c.w) : '';
      return { c, ask, want, why };
    },
    askEl: (box, q) => { if (q.ask) askEl(box, q.ask); else questionEl(box, q.c); markNames(box); },
    correct: (q, typed) => correct(askAnswer(q.c, q.ask), typed),
    grade: (c, ok) => grade(c, ok, false, false),
    taught: c => { (L().taught ||= {})[c.id] = 1; },
  }) : null;
  // a due recall made elsewhere (lean back): half the subject xp a typed one gives in the dive
  const skillFrom = (c, gain) => addSkillXp(c, 2 + Math.round(Math.min(30, gain) * 3));
  return { enter, leave, mayLeave, music, key, learned, start, skillFrom, asksOf, toggleHard, markNames, _state: () => ({ mode, Q, run: run() }), _events: () => EV, _night: () => NT, _genMap: R => genMap(R), _wild: () => WD, _fight: (...a) => fight(...a), _pickAsk: (c) => pickAsk(c), _next: (foe) => { const c = nextCard(foe); if (c) remember(c); return c; }, _miss: (c) => noteMiss(c), _know: () => knowIt(), _L: () => L(), _go: (k) => goRoom(k), _take: (k, i) => takeItem(k, i), _openPacks: () => openPacks(), _floorClear: () => { const R = run(); R.descend ||= { got: 0 }; floorClear(R); paint(); }, _win: () => win100(), _gift: (d) => (d ? takeGift(d) : giftDecks()), _openGift: () => openGift(), _dive: () => diveDown(), _use: () => startBloom(), _drop: (d) => collectDrop(d), _busy: v => { busy = v; }, _overlay: () => overlay };
})();
