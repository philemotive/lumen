// Undertone. The dive, the map and the sequencer share one persistent score.
// A standard voice reward can only be claimed when its track is first made.
'use strict';
const Tide = (() => {
  const { regions, voices, topics, range } = TideLab;
  const equipment = [
    ['sonar', 'Sonar', 'Preview the next command in the input. Press Tab to load it.', 2],
    ['loop', 'Loop pedal', 'Edit individual beats of every restored voice in the studio.', 3],
    ['deep', 'Dive bell', 'Travel beyond 300 m into the three deepest waters.', 5],
    [
      'shoal',
      'Lantern school',
      'A school follows your pointer. Earn a bonus bronze pack every three new echoes.',
      4,
    ],
  ];
  const paths = {
    drift: 'M2 12Q8 4 14 12T22 12M2 17Q8 9 14 17T22 17M3 6H14L11 3M14 6 11 9',
    crest: 'M2 12Q7 1 12 12T22 12M2 17Q7 6 12 17T22 17M2 7Q7 -4 12 7T22 7',
    atlas: 'M2 6 9 3 15 6 22 3V18L15 21 9 18 2 21ZM9 3V18M15 6V21',
    sonar: 'M12 12 20 4M19 11a7 7 0 1 1-6-6M22 10a10 10 0 1 1-8-8M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
    loop: 'M3 11V8a3 3 0 0 1 3-3H20L17 2M21 13V16a3 3 0 0 1-3 3H4l3 3M20 5l-3 3M4 19l3-3',
    deep: 'M4 18V11a8 8 0 0 1 16 0V18M2 18H22V21H2ZM9 11a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    shoal: 'M2 9Q9-1 16 9Q9 19 2 9L1 11M16 9l5-4v8ZM4 18q6 5 12 0l-2-2',
    gear: 'M12 2 20 7 12 12 4 7ZM4 12 12 17 20 12M4 17 12 22 20 17',
    mix: 'M2 11V14M6 6V18M10 3V21M14 9V16M18 5V19M22 10V14',
    trainer: 'M3 6H21V18H3ZM7 10h.2M12 10h.2M17 10h.2M9 14H15',
    pack: 'M5 3H17V19H5ZM8 7H14M8 11H11M20 6V22H8',
    pearl: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12Q7 8 11 7',
    arrow: 'M4 12H20M13 5 20 12 13 19',
    return: 'M20 12H4M11 5 4 12 11 19',
    back: 'M5 5 19 19M19 5 5 19',
    down: 'M12 3V21M5 14 12 21 19 14',
    check: 'M4 12 10 18 20 6',
    lock: 'M5 10H19V21H5ZM8 10V7a4 4 0 1 1 8 0V10',
    ear: 'M4 16V12a8 8 0 1 1 16 0V16M4 12H8V20H6Q4 20 4 18ZM20 12H16V20H18Q20 20 20 18Z',
    mute: 'M3 9H7L12 4V20L7 15H3ZM16 9 22 15M22 9 16 15',
    sound: 'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
    guide: 'M12 6Q7 3 2 5V18Q7 16 12 19Q17 16 22 18V5Q17 3 12 6V19',
    export: 'M12 2V16M6 10 12 16 18 10M3 16V21H21V16',
    linux:
      'M3 12a9 9 0 0 1 18 0Q18 15 15 12Q12 15 9 12Q6 15 3 12ZM6 14q-2 3 0 6M10 14q2 3 0 8M14 14q-2 4 0 7M18 14q2 3 0 5',
    nvim: 'M2 6Q10 10 12 5Q14 10 22 6Q17 15 12 15Q7 15 2 6ZM12 15Q10 21 14 22',
    tmux: 'M4 14Q2 8 8 3Q13 8 11 14ZM6 14L4 19M9 14L11 19M14 15Q13 11 17 6Q22 12 20 15ZM15 15V21M19 15L21 20',
    net: 'M2 7Q7 2 13 7Q7 12 2 7L1 9M13 7 17 4V10ZM6 16Q12 11 18 16Q12 21 6 16ZM18 16 22 13V19Z',
    git: 'M2 12Q3 6 11 10Q18 14 20 11L17 7Q20 6 22 9V14Q10 24 2 12ZM8 7Q6 2 4 5M8 7Q8 2 11 3',
    c: 'M7 4C26 3 19 15 10 12S2 21 17 21M7 8C19 7 17 11 10 9S-1 18 9 21M6 4Q1 6 7 8',
  };
  function icon(k) {
    const svg = S('svg', {
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.65,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    svg.append(S('path', { d: paths[k] }));
    return svg;
  }
  function button(label, fn, cls = '', glyph) {
    const b = el('button', 'td-btn ' + cls);
    if (glyph) b.append(icon(glyph));
    if (label) b.append(el('span', '', label));
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  const small = (s, cls = '') => el('div', 'td-micro ' + cls, s);
  const title = (s) => el('h1', 'td-title', s);
  const copy = (s) => el('p', 'td-copy', s);
  function action(label, fn, sign = 'arrow') {
    const b = button(label, fn, 'td-primary');
    b.append(icon(sign));
    return b;
  }
  let opened,
    root,
    ui,
    world,
    sound,
    o,
    mode,
    j,
    v,
    from,
    stage,
    openGuide,
    draft,
    feedback,
    notice,
    clock,
    beat = -1;
  let muted = new Set(),
    prefix = false;
  const owned = (k) => o.gear.includes(k);
  const sonar = () => owned('sonar') && !o.sonarOff;
  const count = (i) => o.sites[i]?.tracks.filter(Boolean).length || 0;
  const unlocked = (i) => !i || ((i < 4 || owned('deep')) && regions[i].parents.some((p) => count(p) >= 4));
  const site = () => o.sites[j];
  const work = () => site().work[v] || (site().work[v] = TideLab.seed(j, v));
  const save = () => gmSave();
  function load(i) {
    j = o.region = i;
    o.sites[i] ||= { tracks: Array(6).fill(null), work: {}, echo: {}, credited: [], shifts: Array(6).fill(0) };
    v = site().last ?? 0;
    muted.clear();
  }
  const cardOf = (id) => gmCard(id);
  function brief(message) {
    clearTimeout(notice);
    const n = $('.td-toast', root);
    n.textContent = message;
    n.classList.add('visible');
    notice = setTimeout(() => n.classList.remove('visible'), 3400);
  }
  function song() {
    const a = site();
    const tracks = a.tracks.map((p, i) => (muted.has(i) ? null : p));
    let preview = -1;
    if (mode === 'play' && !tracks[v] && !a.tracks[v] && a.work[v]?.moves) {
      preview = v;
      tracks[v] = a.work[v].bar;
    }
    return { j, tracks, preview, shifts: a.shifts.slice(), prism: attuned(), melody: a.work[1]?.line };
  }
  const attuned = () => voices.map((row, i) => (owned(row[0]) ? i : -1));
  function showScene() {
    const phase = sound.phase(),
      i = Math.floor(phase),
      a = site(),
      track = a.tracks[v] || a.work[v]?.bar;
    const energy = track?.[i] === '1' ? Math.exp(-(phase - i) * 3.2) : 0;
    return {
      region: j,
      voice: mode === 'home' ? 0 : v,
      beat: i,
      energy,
      mode,
      tracks: a.tracks,
      shoal: owned('shoal'),
      drift: driftScene(),
      prism: attuned(),
    };
  }
  function tick() {
    if (document.hidden) return;
    const n = Math.floor(sound.phase());
    if (n === beat) return;
    beat = n;
    for (const row of ui.querySelectorAll('.td-beats')) {
      row.querySelector('.now')?.classList.remove('now');
      row.children[n]?.classList.add('now');
    }
    for (const b of ui.querySelectorAll('.td-slot.done')) {
      const i = +b.dataset.voice;
      b.classList.toggle('pulse', site().tracks[i][n] === '1');
    }
  }
  function enter() {
    if (world) leave();
    const C = gmState();
    gmTimeRec();
    opened = null;
    o = C.ocean ||= { pearls: 0, gear: [], region: 0, sites: {}, school: 0 };
    load(o.region);
    root = $('#view-ocean');
    const canvas = el('canvas', 'td-water');
    canvas.setAttribute('aria-hidden', 'true');
    ui = el('div', 'td-ui');
    const flash = el('div', 'td-toast');
    flash.setAttribute('role', 'status');
    root.replaceChildren(canvas, ui, flash);
    sound = TideSound.live(song);
    world = TideOcean.mount(canvas, showScene, (x, y) =>
      sound.touch(mode === 'home' ? 0 : v, Math.floor(x * 8 + y * 4))
    );
    clock = setInterval(tick, 42);
    go('home');
  }
  function leave() {
    clearTimeout(notice);
    clearInterval(clock);
    sound?.stop();
    world?.stop();
    world = null;
    root?.replaceChildren();
  }
  function go(next) {
    clearTimeout(notice);
    $('.td-toast', root).classList.remove('visible');
    opened = null;
    if (['map', 'gear', 'help', 'packs'].includes(next))
      from = ['map', 'gear', 'help', 'packs'].includes(mode) ? from : mode;
    mode = next;
    openGuide = false;
    prefix = false;
    draft = '';
    feedback = null;
    if (mode === 'play') stage = site().tracks[v] ? 'won' : 'instrument';
    if (mode !== 'mix') muted.clear();
    root.scrollTop = 0;
    paint();
  }
  function dive(i) {
    sound.start();
    load(i);
    save();
    if (count(j) === 6) go('mix');
    else select(site().tracks[v] ? site().tracks.findIndex((x) => !x) : v);
    world.burst();
  }
  function select(index) {
    v = site().last = index;
    save();
    sound.touch(v, index);
    go('play');
  }
  function close() {
    if (opened) {
      opened = null;
      paint();
      return;
    }
    if (['gear', 'help', 'map', 'packs'].includes(mode)) {
      go(from || 'home');
      return;
    }
    if (mode === 'play' && stage === 'echo') {
      go('play');
      return;
    }
    go('home');
  }
  function openTrainer(levels = false) {
    showView(levels ? 'levels' : 'home');
  }
  function header() {
    const nav = el('header', 'td-header');
    const brand = button('typeahead', () => go('home'), 'td-brand', 'crest');
    brand.setAttribute('aria-label', 'Undertone home');
    const menu = el('nav', 'td-nav');
    for (const [name, id, glyph] of [
      ['Atlas', 'map', 'atlas'],
      ['Upgrades', 'gear', 'gear'],
      ['Studio', 'mix', 'mix'],
      ['Drift', 'drift', 'drift'],
    ]) {
      const b = button(
        name,
        () => {
          sound.start();
          if (mode === id) close();
          else go(id);
        },
        mode === id ? 'active' : '',
        glyph
      );
      b.setAttribute('aria-label', name);
      menu.append(b);
    }
    const tools = el('div', 'td-tools');
    const pearl = button(String(o.pearls), () => go('gear'), 'td-pearl', 'pearl');
    pearl.title = o.pearls + ' pearls · permanent upgrades';
    const audioBtn = button(
      '',
      () => {
        sound.toggle();
        sync();
      },
      'td-sound'
    );
    const sync = () => {
      audioBtn.replaceChildren(icon(sound.enabled() ? 'sound' : 'mute'));
      audioBtn.title = sound.enabled() ? 'Mute the ocean' : 'Enable ocean sound';
      audioBtn.setAttribute('aria-label', audioBtn.title);
    };
    sync();
    const train = button('Trainer', () => openTrainer(), 'td-out', 'trainer');
    train.title = 'Typing sessions, lessons and other games';
    train.setAttribute('aria-label', 'Trainer');
    tools.append(pearl, audioBtn, train);
    nav.append(brand, menu, tools);
    return nav;
  }
  function home(main) {
    const x = el('div', 'td-intro');
    const here = small(regions[j].name + '   /   ' + regions[j].depth + ' m', 'td-place');
    x.append(
      here,
      title('Undertone'),
      copy('A silent ocean. Six lost voices. Bring the reef back to life with the commands you learn.')
    );
    const a = el('div', 'td-row');
    a.append(
      action(
        count(j) === 6 ? 'Play my reef' : site().last != null ? 'Resume dive' : 'Start dive',
        () => dive(j),
        'down'
      ),
      button('How to play', () => go('help'), 'td-secondary', 'guide')
    );
    x.append(a);
    const desc = el('div', 'td-specimen');
    desc.append(small('01  /  06'), el('b', '', 'Sunbell'), el('span', '', 'Linux · Bells'));
    const touch = button(
      'Play a note',
      () => {
        world.burst();
        sound.touch(0, Math.floor(sound.phase()));
      },
      'td-song',
      'ear'
    );
    desc.append(touch);
    main.append(x, desc);
  }
  function dock() {
    const wrap = el('footer', 'td-dock'),
      top = el('div', 'td-dockhead');
    top.append(
      small(count(j) + ' / 6 voices restored'),
      small(TideSound.bpm + ' BPM  ·  ' + (count(j) === 6 ? 'Silver earned' : 'Silver pack at 6'))
    );
    const row = el('div', 'td-slots');
    voices.forEach(([deck, species, name, color], i) => {
      const done = !!site().tracks[i],
        on = mode === 'play' && v === i;
      const b = button('', () => select(i), 'td-slot' + (done ? ' done' : '') + (on ? ' selected' : ''), deck);
      b.dataset.voice = i;
      b.style.setProperty('--ink', color);
      b.title = species + ' · ' + name + (done ? ' · restored' : '');
      b.append(el('span', '', topics[i]));
      b.setAttribute('aria-pressed', String(on));
      if (done) b.append(icon('check'));
      row.append(b);
    });
    if (stage !== 'echo' || mode === 'home') top.append(packLink('td-packlink'));
    wrap.append(top, row);
    return wrap;
  }
  function subheading(main, k, h, p) {
    const header = el('div', 'td-sub');
    const back = button('Back', close, 'td-close', 'return');
    header.append(back, small(k), title(h));
    if (p) header.append(copy(p));
    main.append(header);
  }
  function help(main) {
    subheading(main, 'Field guide', 'How to play');
    const steps = el('div', 'td-instructions');
    const blocks = [
      [
        '01',
        'Make a sound',
        'Pick a species. Each instrument simulates a real coding tool. Type a command and press Enter, or open Guide and tap a move. Try things freely. Nothing touches your machine.',
      ],
      [
        '02',
        'Build a reef',
        'Each restored voice adds an instrument and earns one pearl. Four voices open a route. All six earn a silver card pack and a complete song you can save in Studio.',
      ],
      [
        '03',
        'Go deeper',
        'Spend pearls on permanent gear. Collect optional echoes from your learning deck for extra pearls. Six echoes on one reef earn a gold pack. Swim in Drift to practice all six subjects.',
      ],
    ];
    for (const [n, h, p] of blocks) {
      const section = el('div');
      section.append(small(n), el('h3', '', h), copy(p));
      steps.append(section);
    }
    main.append(
      steps,
      action('Dive into ' + regions[j].name, () => dive(j)),
      packLink()
    );
  }
  function map(main) {
    subheading(
      main,
      'Seven dive sites',
      'Ocean atlas',
      'Restore four voices at a site to follow its currents. The dive bell opens the deep ocean.'
    );
    const field = el('div', 'td-chart');
    const svg = S('svg', { viewBox: '0 0 1000 500', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    // Bathymetric contour lines and routes share the chart coordinates.
    for (let i = 0; i < 13; i++)
      for (let d = 0; d < 9; d++) {
        let p = '';
        for (let k = 0; k <= 95; k++) {
          const a = (k * Math.PI * 2) / 95,
            rad =
              (57 + d * 10) *
              (1 + 0.13 * Math.cos(a * 3 + i * 8) + 0.065 * Math.cos(a * 7 + i) + 0.09 * Math.sin(a * 4 + i));
          p +=
            (k ? 'L' : 'M') +
            (((i * 177) % 1030) + Math.cos(a) * rad).toFixed(1) +
            ' ' +
            (((i * 286) % 585) + Math.sin(a) * rad * 0.76).toFixed(1);
        }
        svg.append(
          S('path', { d: p, fill: 'none', stroke: '#9affef', opacity: 0.12 - d * 0.009, 'stroke-width': 0.85 })
        );
      }
    regions.forEach(({ x, y, parents }, i) => {
      for (const src of parents) {
        const a = regions[src].x,
          b = regions[src].y,
          m = 5 * (a + x);
        svg.append(
          S('path', {
            d:
              'M' +
              a * 10 +
              ' ' +
              b * 5 +
              'C' +
              m +
              ' ' +
              b * 5 +
              ' ' +
              m +
              ' ' +
              y * 5 +
              ' ' +
              x * 10 +
              ' ' +
              y * 5,
            fill: 'none',
            stroke: count(src) >= 4 && unlocked(i) ? '#affff7' : '#bddbe86b',
            'stroke-width': 2,
            'stroke-dasharray': '4 6',
          })
        );
      }
    });
    field.append(svg);
    regions.forEach(({ name, depth, x, y, parents }, i) => {
      const open = unlocked(i);
      const why =
        i > 3 && !owned('deep')
          ? 'Buy the dive bell in Upgrades.'
          : 'Restore four voices at ' + parents.map((p) => regions[p].name).join(' or ') + '.';
      const b = button(
        '',
        () => (open ? dive(i) : brief(why)),
        'td-pin' + (i === j ? ' current' : '') + (open ? '' : ' locked'),
        !open ? 'lock' : count(i) === 6 ? 'check' : 'sonar'
      );
      b.style.setProperty('--x', x + '%');
      b.style.setProperty('--y', y + '%');
      b.append(el('b', '', name), el('span', '', depth + ' m' + (open ? '  ·  ' + count(i) + '/6' : '')));
      b.title = open ? 'Dive into ' + name : why;
      field.append(b);
    });
    main.append(field);
  }
  function gear(main) {
    subheading(
      main,
      o.pearls + (o.pearls === 1 ? ' pearl available' : ' pearls available'),
      'Upgrades',
      'Keep your gear across every dive. Each new voice and each echo earns one pearl.'
    );
    const list = el('div', 'td-shop');
    for (const [id, name, effect, cost] of equipment) {
      const row = el('div', 'td-item');
      const info = el('div');
      info.append(el('h3', '', name), copy(effect));
      const toggle = id === 'sonar' && owned(id);
      const b = button(
        toggle ? (sonar() ? 'Hide tips' : 'Show tips') : owned(id) ? 'Equipped' : cost + ' pearls',
        () => {
          if (toggle) {
            o.sonarOff = !o.sonarOff;
            save();
            paint();
            return;
          }
          if (owned(id) || o.pearls < cost) return;
          o.gear.push(id);
          o.pearls -= cost;
          sound.touch(0, 3, true);
          world.burst();
          save();
          paint();
          brief(name + ' equipped');
        },
        owned(id) && !toggle ? 'td-equipped' : 'td-secondary',
        toggle ? 'sonar' : owned(id) ? 'check' : 'pearl'
      );
      b.disabled = !toggle && (owned(id) || o.pearls < cost);
      b.dataset.gear = id;
      row.append(icon(id), info, b);
      list.append(row);
    }
    const section = el('div', 'td-attune');
    section.append(
      el('h3', '', 'Harmonics'),
      copy(
        'Unlock a harmony and a luminous halo for a restored voice. You can also swim as that species in Drift. The silk ray is your first swimmer.'
      )
    );
    const grid = el('div', 'td-crew');
    voices.forEach(([deck, species, name, color], i) => {
      const seen = o.sites && Object.values(o.sites).some((a) => a.tracks[i]);
      const cost = 6 + i;
      const b = button(
        '',
        () => {
          if (owned(deck) || o.pearls < cost || !seen) return;
          o.gear.push(deck);
          o.pearls -= cost;
          o.pilot = i;
          save();
          sound.touch(i, i, true);
          paint();
          brief(species + ' attuned');
        },
        owned(deck) ? 'active' : '',
        deck
      );
      b.disabled = owned(deck) || o.pearls < cost || !seen;
      b.dataset.gear = deck;
      b.style.setProperty('--ink', color);
      b.append(
        el('b', '', species),
        el('span', '', owned(deck) ? 'Attuned' : seen ? cost + ' pearls' : 'Restore ' + topics[i])
      );
      grid.append(b);
    });
    section.append(grid);
    main.append(list, section);
  }

  function beats(bar, fn) {
    const row = el('div', 'td-beats');
    for (let i = 0; i < 16; i++) {
      const dot = el(fn ? 'button' : 'i', bar[i] === '1' ? 'on' : '');
      if (fn) {
        dot.setAttribute('aria-label', 'Beat ' + i);
        dot.setAttribute('aria-pressed', String(bar[i] === '1'));
        dot.onclick = () => fn(i);
      }
      row.append(dot);
    }
    return row;
  }
  function layout(s, active) {
    const page = el('div', 'td-panes');
    TideLab.panes(s).forEach(({ x, y, w, h }, i) => {
      const box = el('div', i === active ? 'focus' : '', active >= 0 ? i + 1 : '');
      Object.assign(box.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' });
      page.append(box);
    });
    return page;
  }
  function diagram(s) {
    const board = el('div', 'td-machine');
    if (v === 0) {
      board.append(small('/reef/' + (s.dir ? s.dir + '/' : '')));
      if (s.seen) {
        const grid = el('div', 'td-files');
        const options = s.dir ? ['dawn.seq', 'tide.seq'] : TideLab.folders(j).map((d) => d + '/');
        for (const file of options) {
          const b = button(
            file,
            () => fillIn(s.dir ? 'cat ' + file : 'cd ' + file.slice(0, -1)),
            s.heard === file ? 'active' : '',
            s.dir ? 'mix' : 'pack'
          );
          grid.append(b);
        }
        board.append(grid);
      } else {
        const scan = el('div', 'td-sonogram');
        for (let i = 0; i < 64; i++) {
          const pulse = el('i');
          pulse.style.height = 9 + 76 * Math.sin(i * 0.18) ** 2 * Math.cos(i * 1.24) ** 2 + '%';
          pulse.style.animationDelay = -i * 0.074 + 's';
          scan.append(pulse);
        }
        board.append(scan);
      }
    } else if (v === 1) {
      const row = el('div', 'td-line');
      for (const [i, ch] of [...s.line].entries()) {
        const noisy = ['hiss', 'buzz'].some(
          (k) => s.line.includes(k) && i >= s.line.indexOf(k) && i < s.line.indexOf(k) + k.length
        );
        row.append(el('span', i === s.pos ? 'cursor' : noisy ? 'noise' : '', ch));
      }
      board.append(small('Normal mode  ·  melody.txt'), row);
    } else if (v === 2) {
      const now = el('div'),
        target = el('div');
      now.append(small('Live panes'), layout(s.layout, s.active));
      target.append(small('Target'), layout(s.goal, -1));
      board.classList.add('td-splits');
      board.append(now, target);
    } else if (v === 3) {
      const row = el('div', 'td-link');
      row.append(
        el('code', '', s.reverse && !s.resolved ? '?' : s.host),
        icon('sonar'),
        el('code', '', !s.reverse && !s.resolved ? '?' : s.ip)
      );
      board.append(row, beats(s.pulses ? s.bar : '0'.repeat(16)));
    } else if (v === 4) {
      const svg = S('svg', { viewBox: '0 0 360 73', 'aria-label': 'Branch diagram' });
      svg.append(
        S('path', {
          d: 'M11 17H175M45 17C93 17 74 55 115 55H207',
          fill: 'none',
          stroke: '#83b1c4',
          'stroke-width': 2,
        })
      );
      for (const [x, y] of [
        [11, 17],
        [45, 17],
        [110, 17],
        [175, 17],
        [115, 55],
        [207, 55],
      ])
        svg.append(S('circle', { cx: x, cy: y, r: 5, fill: y === 17 ? '#9ac6ff' : '#ffb691' }));
      for (const [branch, y] of [
        ['main', 21],
        [s.side, 59],
      ])
        svg.append(
          S(
            'text',
            { x: 226, y, fill: s.on === branch ? 'white' : '#a6c2ca', 'font-size': 14 },
            (s.on === branch ? '✦ ' : '') + branch
          )
        );
      board.append(
        svg,
        small('HEAD → ' + s.on + (s.dirty ? '  /  modified' : s.staged ? '  /  staged' : '  /  clean'))
      );
    } else {
      const row = beats(s.bar);
      row.id = 'td-loop-now';
      board.append(small('Target    /    beats 0 – 15'), beats(s.goal), small('Your loop'), row);
    }
    return board;
  }
  function fillIn(text) {
    const input = $('.td-input', ui);
    input.value = text;
    input.dispatchEvent(new Event('input'));
    input.focus({ preventScroll: true });
  }
  function command(panel, guide, onSend, echo = false) {
    const form = el('form', 'td-console');
    const label = el('label', 'td-prompt', echo ? '›' : v === 1 ? 'N' : v === 5 ? 'for (' : '$');
    const input = el('input', 'td-input');
    input.id = 'td-cmd';
    label.htmlFor = input.id;
    input.setAttribute('aria-label', topics[v] + ' command');
    input.spellcheck = false;
    input.autocapitalize = 'off';
    input.autocomplete = 'off';
    input.maxLength = 220;
    input.setAttribute('autocorrect', 'off');
    input.placeholder = echo
      ? 'Type from memory'
      : sonar()
        ? guide.next
        : v === 5
          ? 'int i = …; i < …; i += …'
          : v === 1
            ? 'Motion or edit'
            : v === 2
              ? 'Ctrl+B, then a key'
              : 'Type a command';
    const send = el('button', 'td-send');
    send.append(icon('arrow'));
    send.title = 'Run command · Enter';
    send.setAttribute('aria-label', 'Run command');
    input.value = draft;
    form.append(label, input);
    if (v === 5 && !echo) form.append(el('code', 'td-tail', ') hit(i);'));
    form.append(send);
    panel.append(form);
    const report = el('div', 'td-report' + (feedback && !feedback.ok ? ' error' : ''));
    report.setAttribute('role', 'status');
    report.textContent =
      feedback?.msg ||
      (echo
        ? 'Enter to record. Only unassisted answers count as recall.'
        : sonar()
          ? 'Tab to load the suggested command · Enter to run'
          : 'Enter to run · Open Guide for examples');
    const controls = el('div', 'td-controls');
    const help = button(
      echo ? 'Reveal' : openGuide ? 'Hide guide' : 'Guide',
      () => {
        if (echo) {
          site().echo[v].help = true;
          save();
        }
        openGuide = !openGuide;
        paint();
      },
      openGuide ? 'active' : '',
      'guide'
    );
    if (!feedback && !echo && !sonar() && v === 0 && !j && !work().moves)
      report.replaceChildren('Type ', el('code', '', 'ls'), ' then press Enter.');
    if (!echo || !openGuide) controls.append(help);
    if (!echo) controls.append(button('Reset', () => submit('reset', true), '', 'loop'));
    else controls.append(button('Later', () => go('play')));
    controls.append(report);
    panel.append(controls);
    if (openGuide && !echo) {
      const tray = el('div', 'td-tray');
      for (const [k, h] of guide.keys) {
        const b = button('', () => {
          if (v === 5) {
            const slots = draft.split(';').map((x) => x.trim());
            const pos = k.startsWith('int') ? 0 : k.includes('<') ? 1 : 2;
            slots[pos] = k;
            fillIn(slots.join('; '));
          } else submit(k, true);
        });
        b.append(el('code', '', k), el('span', '', h));
        tray.append(b);
      }
      panel.append(tray);
    }
    input.oninput = () => {
      draft = input.value;
      if (!echo && v === 5) {
        const parsed = TideLab.loop(draft);
        const row = $('#td-loop-now', panel);
        if (row)
          Array.from(row.children).forEach((n, i) => n.classList.toggle('on', (parsed || work()).bar[i] === '1'));
      }
    };
    input.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (openGuide) {
          openGuide = false;
          paint();
        } else close();
        return;
      }
      if (!echo && e.key === 'Tab' && !e.shiftKey && sonar()) {
        e.preventDefault();
        fillIn(guide.next);
        return;
      }
      if (!echo && v === 2 && e.ctrlKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        prefix = true;
        fillIn('C-b ');
        return;
      }
      if (!echo && prefix && v === 2 && ['%', '"', 'o'].includes(e.key)) {
        e.preventDefault();
        submit('C-b ' + e.key, false);
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim()) onSend(input.value.trim());
    };
    if (innerWidth >= 800 || matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  }

  // A move only reviews a matching card when it was actually written,
  // unassisted, due, and hasn't been credited on this reef already.
  function grade(c, correct) {
    // When the deck is small, a swimmer can see a card again before it's
    // due. Count the question toward spacing without advancing its memory.
    if (gmReady(c) < 1) {
      const C = gmState();
      C.qn = (C.qn || 0) + 1;
      gmDayAnswer(correct);
      if (typeof gmFormLog === 'function') gmFormLog(correct ? 1 : 0);
      return;
    }
    gmPaceLog(c, {}, correct, false);
    gmGrade(c.id, correct, false, false, true);
    gmFinishUp(c.id);
    if (correct) {
      gmQuest('right', 1);
      gmQuest('written', 1);
    }
    if (gmState().relayRead) delete gmState().relayRead[c.id];
  }
  function submit(cmd, assisted) {
    if (mode !== 'play' || stage !== 'instrument' || site().tracks[v]) return;
    prefix = false;
    draft = '';
    if (cmd === 'reset') {
      site().work[v] = TideLab.seed(j, v);
      feedback = null;
    } else {
      const s = work();
      const intended = TideLab.guide(j, v, s).next;
      feedback = TideLab.move(j, v, s, cmd);
      if (feedback.ok) {
        if (!assisted && !openGuide && !sonar() && cmd === intended && !(v === 0 && !j && cmd === 'ls')) {
          const c = gmLevelPool(null).find(
            (c) => c.deck === voices[v][0] && c.keys === cmd.replace(/^C-b /, '<C-b>')
          );
          if (c && gmReady(c) >= 1 && !site().credited.includes(c.id)) {
            grade(c, true);
            site().credited.push(c.id);
          }
        }
        sound.touch(v, s.moves, feedback.done);
        world.burst(feedback.done ? 1.55 : 0.57);
        if (feedback.done) {
          site().tracks[v] = s.bar;
          o.pearls++;
          gmXpAdd(10);
          stage = 'won';
          openGuide = false;
          if (count(j) === 6) {
            pack('silver');
            if (regions.every((_, i) => count(i) === 6)) {
              pack('icon');
              brief('Entire ocean restored · Silver + icon packs earned');
            }
          } else if (count(j) === 4) brief('New route available in the atlas');
        }
      }
    }
    save();
    paint();
  }
  function pack(kind) {
    const C = gmState();
    C.packs[kind] = (C.packs[kind] || 0) + 1;
    brief('+1 ' + PACKS[kind].name + ' · added to Packs');
  }
  // An echo is an optional additional instrument accent from the real
  // collection. New material passes the same gate as the other games.
  function startEcho() {
    const a = site(),
      C = gmState(),
      deck = voices[v][0];
    if (!a.echo[v]) {
      const pool = gmLevelPool(null).filter((c) => c.deck === deck);
      let c;
      if (!gmDayBlock()) {
        c = C.pending.map(cardOf).find((x) => x && x.deck === deck && !(C.noask || {})[x.id]);
        if (!c && gmNewRoom()) c = gmOpenCards(deck).find((x) => !(C.noask || {})[x.id]);
        if (c) gmRunAddCards(null, [c]);
      }
      if (!c) c = pool.sort((x, y) => gmReady(y) - gmReady(x))[0];
      if (!c) c = gmPath(deck).find((x) => !(C.noask || {})[x.id]);
      if (!c) {
        brief('Enable a card in this subject first.');
        return;
      }
      const preview = !C.intro.includes(c.id);
      const teach = preview || !gmMem(c.id);
      a.echo[v] = { id: c.id, help: teach, preview, done: false };
      save();
    }
    stage = 'echo';
    feedback = null;
    draft = '';
    openGuide = a.echo[v].help;
    paint();
  }
  function echo(panel) {
    const E = site().echo[v],
      c = cardOf(E.id);
    panel.append(
      small(topics[v] + '   /   ' + (E.preview ? 'preview' : E.help ? 'guided echo' : 'memory echo')),
      title('Record an echo'),
      copy(sent(c.desc))
    );
    if (openGuide) {
      const detail = el('div', 'td-machine td-reveal');
      detail.append(
        el('code', '', relayKeys(c)),
        el(
          'span',
          '',
          c.w ||
            blocksOf(c)
              .map((p) => p.join(' · '))
              .slice(0, 2)
              .join(' / ')
        )
      );
      panel.append(detail);
    }
    command(
      panel,
      null,
      (typed) => {
        if (E.done) return;
        const right = gmWrittenOk(c, c.raw ? typed : [typed]);
        if (!E.help && !E.preview && !site().credited.includes(E.id)) {
          grade(c, right);
          site().credited.push(E.id);
        }
        if (!right) {
          E.help = true;
          openGuide = true;
          draft = typed;
          feedback = { ok: false, msg: 'Try the recording above. This retry is practice.' };
        } else {
          E.done = true;
          const hash = Array.from(typed).reduce((a, ch) => a + ch.codePointAt(0), 0);
          const row = site().tracks[v].split('');
          row[hash % 16] = '1';
          site().tracks[v] = row.join('');
          site().shifts[v] = 1 + (hash % 4);
          if (!E.preview && E.help && !gmMem(E.id)) {
            const C = gmState();
            C.relayRead ||= {};
            C.relayRead[E.id] = true;
          }
          o.pearls++;
          if (owned('shoal') && ++o.school % 3 === 0) pack('bronze');
          if (Object.values(site().echo).filter((x) => x.done).length === 6) pack('gold');
          feedback = { ok: true, msg: 'Echo recorded · +1 pearl' };
          stage = 'won';
          openGuide = false;
          draft = '';
          sound.touch(v, hash % 16, true);
          world.burst(1.48);
        }
        save();
        paint();
      },
      true
    );
  }
  function play(main) {
    const panel = el('div', 'td-task');
    main.append(panel);
    const [deck, species, name, color] = voices[v];
    panel.style.setProperty('--ink', color);
    const line = el('div', 'td-row td-where');
    const exit = button('Surface', () => go('home'), 'td-back', 'return');
    line.append(exit, small(regions[j].name + '   /   ' + regions[j].depth + ' m'));
    panel.append(line);
    if (stage === 'echo') {
      echo(panel);
      return;
    }
    const tag = small(topics[v] + '   /   ' + species + '   ·   ' + name, 'td-species');
    tag.prepend(icon(deck));
    panel.append(tag);
    const s = work();
    if (stage === 'won') {
      const a = site(),
        n = count(j),
        complete = n === 6,
        E = a.echo[v];
      const reward = feedback?.done ? 'Voice restored · +1 pearl' : feedback?.msg || 'Voice restored';
      panel.append(title(species + ' sings'), copy(reward));
      const info = el('div', 'td-machine');
      info.append(small(name + ' · ' + TideSound.bpm + ' BPM'), beats(a.tracks[v]));
      const recording = E?.done ? cardOf(E.id) : null;
      if (recording) info.append(el('code', '', recording.keys), copy(sent(recording.desc)));
      else if (feedback?.done) info.append(copy(feedback.msg));
      panel.append(info);
      const row = el('div', 'td-row');
      row.append(
        action(complete ? 'Play full reef' : 'Next voice', () =>
          complete
            ? go('mix')
            : select(
                range(6)
                  .map((i) => (v + i + 1) % 6)
                  .find((i) => !a.tracks[i])
              )
        )
      );
      if (!E?.done) row.append(button('Record echo · +1', startEcho, 'td-secondary', 'ear'));
      panel.append(row);
      const echoes = Object.values(a.echo).filter((x) => x.done).length;
      panel.append(
        copy(
          (complete ? 'Silver pack earned. ' : n >= 4 ? 'Route open in Atlas. ' : '') +
            (echoes === 6 ? 'Gold pack earned.' : echoes + '/6 optional card echoes for gold.')
        )
      );
      return;
    }
    const guide = TideLab.guide(j, v, s);
    panel.append(title(guide.title), copy(guide.goal), diagram(s));
    command(panel, guide, (typed) => submit(typed, false));
  }

  const packsHeld = () => Object.keys(PACKS).reduce((n, k) => n + (gmState().packs[k] || 0), 0);
  const packLink = (cls = 'td-secondary') => button('Packs · ' + packsHeld(), () => go('packs'), cls, 'pack');
  function packPage(main) {
    const C = gmState(),
      day = gmDayRec(),
      waiting = C.pending.length;
    const how = {
      bronze: 'Recall four commands in Drift. Lantern school also awards one every three new echoes.',
      silver: 'Restore all six voices at a dive site.',
      gold: 'Record all six card echoes at a dive site.',
      icon: 'Complete the seven reefs. Restore all 42 voices.',
    };
    const colors = ['#ffaf84', '#b7dcff', '#ffe591', '#d4afff'];
    const status = relayPackStatus(false);
    if (opened) {
      const label = PACKS[opened.kind].name;
      const n = opened.cards.filter((x) => x.isNew).length;
      subheading(
        main,
        'Added to your collection',
        sent(label),
        n
          ? n + ' new for training. Try a Drift to start one card.'
          : 'These copies add shards and count toward card finishes.'
      );
      const prize = el('div', 'td-prize');
      opened.cards.forEach(({ c, isNew, shards }, i) => {
        const slot = voices.findIndex((x) => x[0] === c.deck);
        const card = el('article');
        card.style.setProperty('--ink', voices[slot][3]);
        card.style.animationDelay = i * 0.11 + 's';
        card.append(
          icon(c.deck),
          small(topics[slot]),
          el('code', '', relayKeys(c)),
          copy(sent(c.desc)),
          el('b', '', isNew ? 'New · waiting' : shards ? '+' + shards + ' shards' : 'Copy')
        );
        prize.append(card);
      });
      const row = el('div', 'td-row');
      row.append(
        action(
          'Back to packs',
          () => {
            opened = null;
            paint();
          },
          'pack'
        ),
        button('Drift', () => go('drift'), 'td-secondary', 'drift')
      );
      main.append(prize, row);
      return;
    }
    subheading(
      main,
      (day.newN || 0) + ' of ' + gmDayMax() + ' new today   /   ' + waiting + ' waiting',
      'Card packs',
      status
    );
    const rack = el('div', 'td-packgrid');
    Object.entries(PACKS).forEach(([kind, p], i) => {
      const qty = C.packs[kind] || 0;
      const slot = el('div');
      slot.style.setProperty('--ink', colors[i]);
      const b = button(
        '',
        () => {
          if (opened || mode !== 'packs') return;
          const cards = gmUnpack(kind);
          if (!cards) return;
          opened = { kind, cards };
          sound.touch(i, i, true);
          world.burst(1.7);
          root.scrollTop = 0;
          paint();
        },
        'td-pack'
      );
      b.disabled = !qty;
      b.setAttribute('aria-label', 'Open ' + p.name);
      b.append(
        small('× ' + qty),
        icon(['linux', 'nvim', 'git', 'c'][i]),
        el('strong', '', sent(kind)),
        el('span', '', qty ? 'Open · ' + p.n + ' cards' : p.n + ' cards')
      );
      slot.append(b, copy(how[kind]));
      rack.append(slot);
    });
    const row = el('div', 'td-row');
    row.append(
      action('Drift', () => go('drift'), 'drift'),
      button('Trainer levels', () => openTrainer(true), 'td-secondary', 'trainer')
    );
    main.append(
      rack,
      copy(
        'Each new Drift or first echo can start one card. Waiting cards go first. New cards pause at six a day or when reviews need attention.'
      ),
      row
    );
  }

  function mix(main) {
    const sheet = el('div', 'td-mixer'),
      top = el('div', 'td-mixhead');
    top.append(title(regions[j].name), small(count(j) + ' / 6 voices   ·   ' + TideSound.bpm + ' BPM'));
    sheet.append(top);
    if (!count(j)) sheet.append(copy('Restore a voice in this reef to start recording.'));
    else {
      sheet.append(
        copy(
          owned('loop')
            ? 'Tap beats to compose. Select an instrument to mute it.'
            : 'Select an instrument to mute it. Get the loop pedal in Upgrades to edit beats.'
        )
      );
      site().tracks.forEach((bar, i) => {
        if (!bar) return;
        const row = el('div', 'td-mixrow' + (muted.has(i) ? ' quiet' : ''));
        row.style.setProperty('--ink', voices[i][3]);
        const b = button(
          voices[i][2],
          () => {
            if (muted.has(i)) muted.delete(i);
            else muted.add(i);
            sound.start();
            paint();
          },
          '',
          muted.has(i) ? 'mute' : voices[i][0]
        );
        b.setAttribute('aria-pressed', String(!muted.has(i)));
        const reset = button(
          '',
          () => {
            site().tracks[i] = site().work[i].bar;
            site().shifts[i] = 0;
            save();
            paint();
          },
          '',
          'loop'
        );
        reset.title = 'Restore original pattern';
        row.append(
          b,
          beats(
            bar,
            owned('loop')
              ? (pos) => {
                  const changed = bar.split('');
                  changed[pos] = bar[pos] === '1' ? '0' : '1';
                  site().tracks[i] = changed.join('');
                  muted.delete(i);
                  sound.touch(i, pos);
                  world.burst(0.5);
                  save();
                  paint();
                }
              : null
          )
        );
        if (owned('loop')) row.append(reset);
        sheet.append(row);
      });
    }
    const row = el('div', 'td-row');
    row.append(action(count(j) < 6 ? 'Continue dive' : 'Ocean atlas', () => (count(j) < 6 ? dive(j) : go('map'))));
    if (count(j)) {
      const exportButton = button(
        'Save WAV',
        async () => {
          exportButton.disabled = true;
          const score = song();
          try {
            const wav = await TideSound.bounce(score);
            const a = document.createElement('a');
            a.download = regions[score.j].name + '.wav';
            a.href = URL.createObjectURL(wav);
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
          } catch {
            brief('Could not render audio in this browser.');
          } finally {
            exportButton.disabled = false;
          }
        },
        'td-secondary',
        'export'
      );
      exportButton.disabled = !song().tracks.some((track) => track?.includes('1'));
      row.append(exportButton);
    }
    row.append(packLink());
    sheet.append(row);
    main.append(sheet);
  }

  let lastKey = 0;
  const driftActive = () => mode === 'drift' && o.drift && !TideDrift.done(o.drift);
  function driftScene() {
    if (!driftActive()) return null;
    const d = o.drift,
      slot = TideDrift.item(d);
    return {
      pilot: o.pilot ?? 1,
      voice: d.round % 6,
      lap: d.round,
      pos: d.index,
      word: TideDrift.target(d),
      ghost: d.round >= 6 && !slot.miss && !slot.hint,
    };
  }
  function launch() {
    lastKey = 0;
    if (!TideDrift.start(o)) {
      brief('Enable a card in each subject to swim.');
      return;
    }
    save();
    sound.touch(1);
    go('drift');
  }
  function driftPage(main) {
    const d = o.drift;
    const block = el('div', 'td-drift');
    const info = el('div', 'td-drift-top');
    info.append(button('Surface', () => go('home'), 'td-back', 'return'));
    block.append(info);
    main.append(block);
    if (!driftActive()) {
      const row = el('div', 'td-row');
      if (d) {
        const acc = Math.round((100 * d.right) / (d.right + d.errors));
        const wpm = d.ms > 0 && d.letters >= 10 ? Math.round((d.letters * 12000) / d.ms) : 0;
        block.append(
          small('Return trip   /   +1 pearl' + (d.clean >= 4 ? '   /   +1 bronze pack' : '')),
          title(d.clean + ' of 6 from memory'),
          copy(
            acc +
              '% clean keys   ·   ' +
              d.best +
              ' key chain' +
              (wpm ? '   ·   ' + wpm + ' burst wpm' : '') +
              '   ·   Best chain ' +
              o.driftBest
          )
        );
        const revisit = el('div', 'td-review');
        d.route.forEach((card, i) => {
          if (card.miss || card.hint) {
            const c = gmCard(card.id);
            const li = el('div');
            li.append(el('code', '', topics[i] + '  /  ' + TideDrift.text(c)), el('span', '', c.desc));
            revisit.append(li);
          }
        });
        if (revisit.children.length) block.append(revisit);
      } else {
        block.append(
          small('Open water   /   typing & recall'),
          title('Drift'),
          copy(
            'Type through six currents, one command per subject. On the way back the letters disappear. Recall four without help for a bronze pack. No countdown.'
          )
        );
      }
      const pilots = el('div', 'td-pilots');
      pilots.append(small('Swim as'));
      voices.forEach(([deck, species], i) => {
        if (i !== 1 && !owned(deck)) return;
        const b = button(
          species,
          () => {
            o.pilot = i;
            save();
            paint();
          },
          i === (o.pilot ?? 1) ? 'active' : '',
          deck
        );
        pilots.append(b);
      });
      block.append(pilots);
      row.append(
        action(d ? 'Swim again' : 'Start swimming', launch),
        button('Unlock swimmers', () => go('gear'), 'td-secondary', 'gear')
      );
      if (d) row.append(packLink());
      block.append(row);
      return;
    }
    const a = driftScene(),
      slot = TideDrift.item(d),
      card = gmCard(slot.id);
    const recall = d.round >= 6;
    info.append(
      small((recall ? 'Return' : 'Outbound') + '   /   ' + ((d.round % 6) + 1) + ' of 6'),
      small(d.combo + ' chain')
    );
    const i = a.voice;
    block.style.setProperty('--ink', voices[i][3]);
    const heading = small(
      topics[i] + '   ·   ' + (a.ghost ? 'Recall from memory' : recall ? 'Follow the letters' : 'Type to swim'),
      'td-species'
    );
    heading.prepend(icon(voices[i][0]));
    block.append(heading, el('h2', '', sent(card.desc)));
    const keel = el('div', 'td-keel');
    const word = el('div', 'td-word');
    const input = el('input', 'td-swiminput');
    input.type = 'text';
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', 'Type ' + (a.ghost ? card.desc : a.word));
    input.onpaste = input.ondrop = (e) => e.preventDefault();
    input.onkeydown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        go('home');
      }
    };
    const msg = copy('');
    msg.onclick = () => input.focus();
    function show() {
      const { pos, ghost } = driftScene();
      word.replaceChildren(
        el('span', '', a.word.slice(0, pos)),
        el('b', '', ghost ? '_' : a.word[pos] === ' ' ? '␣' : a.word[pos]),
        el('span', '', ghost ? '·'.repeat(a.word.length - pos - 1) : a.word.slice(pos + 1))
      );
      info.lastChild.textContent = d.combo + ' chain';
      msg.textContent = ghost
        ? 'Type the command. Reveal it for a practice pass.'
        : '␣ means space. Type the highlighted character to move.';
    }
    input.oninput = (e) => {
      if (e.isComposing) return;
      const str = input.value;
      input.value = '';
      for (const ch of str) {
        if (!driftActive() || a.lap !== d.round) break;
        const t = performance.now();
        const result = TideDrift.type(o, ch, t - lastKey, grade, pack);
        lastKey = t;
        if (result === 'miss') {
          show();
          word.classList.remove('oops');
          void word.offsetHeight;
          word.classList.add('oops');
          msg.textContent = 'Try the highlighted key again.';
          heading.lastChild.textContent = topics[i] + '   ·   Practice';
        } else if (result === 'swim') {
          if (d.combo % 4 === 0) sound.touch(3, d.index % 8);
          show();
        } else {
          sound.touch(i, i, true);
          world.burst(0.94);
          save();
          paint();
          return;
        }
      }
      save();
    };
    const reveal = button(
      'Reveal',
      () => {
        TideDrift.assist(d);
        save();
        paint();
      },
      'td-secondary',
      'guide'
    );
    keel.append(word, input, msg);
    if (a.ghost) keel.append(reveal);
    block.append(keel);
    show();
    input.focus({ preventScroll: true });
  }

  function paint() {
    if (!world) return;
    const main = el('div', 'td-page');
    root.dataset.mode = mode;
    root.dataset.swim = driftActive() ? 'yes' : 'no';
    ui.replaceChildren(header(), main);
    ({ home, play, map, gear, mix, help, packs: packPage, drift: driftPage })[mode](main);
    if (mode === 'play' || mode === 'home') ui.append(dock());
    beat = -1;
    tick();
  }
  function key(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.target.closest('button')) return;
    if (driftActive()) {
      const input = $('.td-swiminput', ui);
      input.focus({ preventScroll: true });
      if (e.key.length === 1) {
        e.preventDefault();
        input.value = e.key;
        input.dispatchEvent(new Event('input'));
      }
      return;
    }
    if ((mode === 'play' || mode === 'home') && /^[1-6]$/.test(e.key)) {
      e.preventDefault();
      select(+e.key - 1);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (mode === 'home') dive(j);
      else if (mode === 'drift' && !driftActive()) launch();
      else if (mode === 'play' && stage === 'won') $('.td-primary', ui)?.click();
      else $('.td-input', ui)?.focus();
    }
  }
  return { enter, leave, key };
})();
