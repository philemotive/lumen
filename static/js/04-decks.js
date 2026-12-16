// typeahead: the command decks: nvim, linux and C cards, spaced repetition, the card engine
'use strict';

/* ------------------------------------------------------------------ more to learn from: parts of commands */
// every key of a vim command means something. cards without hand-written parts get them from here,
// so you always see what the letters stand for: d w = delete + word.
const KEYMEAN = {
  d: 'delete', c: 'change', y: 'yank (copy)', p: 'put (paste) after', P: 'put (paste) before', x: 'cut the character', X: 'cut the character before',
  r: 'replace one character', R: 'replace mode', u: 'undo', w: 'word', W: 'WORD (up to the next space)', b: 'back a word', B: 'back a WORD',
  e: 'end of the word', E: 'end of the WORD', f: 'find a character', F: 'find a character backwards', t: 'till (just before) a character', T: 'till, backwards',
  i: 'insert', a: 'append', o: 'open a line below', O: 'open a line above', v: 'visual (select)', V: 'visual line', g: 'go', G: 'go to the last line',
  h: 'left', j: 'down', k: 'up', l: 'right', 0: 'start of the line', $: 'end of the line', '^': 'first non-blank character', '%': 'matching bracket',
  n: 'next match', N: 'previous match', '*': 'search the word under the cursor', '#': 'search it backwards', '.': 'repeat the last change',
  '>': 'indent', '<': 'outdent', '=': 'auto-indent', '~': 'switch case', J: 'join lines', s: 'substitute the character', S: 'substitute the line',
  D: 'delete to the end of the line', C: 'change to the end of the line', Y: 'yank the line', A: 'append at the end of the line', I: 'insert at the start of the line',
  H: 'top of the screen', M: 'middle of the screen', L: 'bottom of the screen', '{': 'previous blank line', '}': 'next blank line',
  ';': 'repeat the last f or t', ',': 'repeat it backwards', m: 'set a mark', q: 'record a macro', '@': 'play a macro', '"': 'use a register', z: 'view and folds',
  1: 'count', 2: 'count', 3: 'count', 4: 'count', 5: 'count', 6: 'count', 7: 'count', 8: 'count', 9: 'count',
};
// after i or a, the next key is a text object
const OBJMEAN = { w: 'word', W: 'WORD', s: 'sentence', p: 'paragraph', t: 'tag', '"': 'double quotes', "'": 'single quotes', '`': 'backticks',
  '(': 'parentheses', ')': 'parentheses', b: 'parentheses', '[': 'square brackets', ']': 'square brackets', '{': 'curly braces', '}': 'curly braces', B: 'curly braces', '<': 'angle brackets', '>': 'angle brackets' };
const PROGMEAN = {
  tmux: 'terminal multiplexer: terminals inside one terminal',
  hostname: 'the name of this machine', dig: 'ask DNS', host: 'a short DNS lookup', nslookup: 'the classic DNS lookup', getent: 'look up the system databases', ss: 'socket statistics', lsof: 'list open files and sockets', wget: 'download from the web', traceroute: 'trace the route hop by hop', mtr: 'live traceroute with loss', tcpdump: 'capture packets', nmap: 'scan ports', openssl: 'TLS and certificates', ufw: 'the firewall', iperf3: 'measure bandwidth', ip: 'the network tool of Linux',
  git: 'version control', ls: 'list', cd: 'change directory', mkdir: 'make directory', cp: 'copy', rm: 'remove', pwd: 'print working directory', touch: 'create or update a file', mv: 'move or rename',
  ln: 'link', file: 'what kind of file', which: 'where a program lives', cat: 'concatenate (print) files', less: 'page through text', head: 'first lines', tail: 'last lines',
  wc: 'word count', sort: 'sort lines', cut: 'cut out columns', awk: 'pattern and column language', diff: 'differences', sed: 'stream editor', grep: 'search text',
  find: 'search files', history: 'your past commands', echo: 'print text', make: 'build', sleep: 'wait', export: 'set an environment variable', chmod: 'change mode (permissions)',
  sudo: 'do as the superuser', whoami: 'your user name', id: 'user and groups', passwd: 'change password', ps: 'process status', top: 'live process list', kill: 'send a signal',
  pkill: 'signal by name', jobs: 'background jobs', fg: 'foreground', nohup: 'keep running after logout', df: 'disk free', free: 'free memory', uname: 'system name',
  uptime: 'how long the system runs', systemctl: 'control services', journalctl: 'read the logs', crontab: 'scheduled jobs', ping: 'is it reachable', curl: 'talk to urls',
  ssh: 'secure shell', scp: 'secure copy', rsync: 'sync files', ss: 'socket statistics', lsof: 'list open files', ip: 'network setup', dig: 'dns lookup',
  'ssh-keygen': 'make a key pair', 'ssh-copy-id': 'install your key on a server', tar: 'tape archive', unzip: 'unpack zip', zip: 'pack zip', gzip: 'compress',
  du: 'disk usage', lsblk: 'list block devices', clear: 'clear the screen', exit: 'leave the shell', man: 'manual', alias: 'a short name for a command',
  source: 'run a file in this shell', time: 'measure how long it takes', watch: 'run it again and again', tmux: 'terminal multiplexer', nc: 'netcat, raw network', set: 'shell options',
};
const CTX_HELP = {
  insert: 'this works in insert mode, while you are typing text',
  visual: 'this works in visual mode: you select with v first',
  'visual block': 'this works in visual block mode: ctrl-v first',
  recording: 'this is pressed while a macro is being recorded',
};
function autoParts(v, raw) {
  if (raw) {
    const prog = v.k.split(' ')[0];
    return PROGMEAN[prog] ? [[prog, PROGMEAN[prog]]] : null;
  }
  const toks = (v.k.match(/<[^<>]+>|./g) || []);
  const DOUBLE = { dd: 'delete the whole line', cc: 'change the whole line', yy: 'yank the whole line', '>>': 'indent the line', '<<': 'outdent the line', '==': 'auto-indent the line', gg: 'go to the first line', zz: 'scroll so the cursor is in the middle' };
  if (DOUBLE[v.k]) return [[v.k, DOUBLE[v.k]]];
  if (!toks.length || toks.length > 4 || toks.some(t => t.length > 1)) return null;
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], prev = toks[i - 1];
    if (i >= 2 && (prev === 'i' || prev === 'a') && OBJMEAN[t]) {
      out[i - 1][1] = prev === 'i' ? 'inside' : 'around';
      out.push([t, OBJMEAN[t]]);
    } else if (i === 1 && 'fFtTr'.includes(prev)) out.push([t, 'the character ' + t]);
    else if (i === 1 && 'm"q@'.includes(prev)) out.push([t, (prev === 'm' ? 'mark ' : 'register ') + t]);
    else if (KEYMEAN[t]) out.push([t, KEYMEAN[t]]);
    else return null;
  }
  return out;
}

/* ------------------------------------------------------------------ your real mistakes */
// which letter you typed instead of which (DB.subs: "eo" = wanted e, typed o) and which words go wrong
function topSubs() {
  return Object.entries(DB.subs || {}).filter(([k, v]) => [...k].length === 2 && v[0] >= 3)
    .sort((a, b) => b[1][0] - a[1][0]).map(([k, v]) => ({ want: [...k][0], got: [...k][1], n: v[0] }));
}
function mistakeWords() {
  return Object.entries(DB.words).filter(([w, v]) => v[2] >= 2 && v[2] / (v[0] + v[2]) >= 0.15)
    .sort((a, b) => b[1][2] - a[1][2] || b[1][2] / (b[1][0] + b[1][2]) - a[1][2] / (a[1][0] + a[1][2]))
    .map(([w, v]) => ({ w, bad: v[2], n: v[0] + v[2] }));
}
const QROWS = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
function keyAt(ch) {
  for (let r = 0; r < 3; r++) { const c = QROWS[r].indexOf(ch); if (c >= 0) return { r, c }; }
  return null;
}
const fingerOf = c => [0, 1, 2, 3, 3, 4, 4, 5, 6, 7][c];
function mixupWhy(s) {
  if (s.want.toLowerCase() === s.got.toLowerCase()) return 'It is the shift key: it comes too early or too late.';
  const a = keyAt(s.want.toLowerCase()), b = keyAt(s.got.toLowerCase());
  if (!a || !b) return 'Symbols and numbers are far from home row, so the reach misses.';
  if (Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1) return 'The keys are neighbours: your finger lands one key off.';
  if (fingerOf(a.c) === fingerOf(b.c)) return 'The same finger types both: it goes to the wrong row.';
  if (a.r === b.r && a.c + b.c === 9) return 'The keys sit at mirrored spots on both hands: the wrong hand moves.';
  return 'Usually the finger for the next letter is already on its way: you are typing ahead of yourself.';
}
// a drill made of your real mistakes: the words you misspell and words full of the letters you swap
function mistakeDrill(n) {
  const mw = mistakeWords().slice(0, 15).map(x => x.w), subs = topSubs().slice(0, 4);
  const hit = D.words.filter(w => w.length > 2 && subs.some(s => w.includes(s.want.toLowerCase())));
  const pool = [...new Set(mw.concat(shuffle(hit).slice(0, 30)))];
  return pool.length >= 6 ? fillFrom(pool, n) : null;
}

/* ------------------------------------------------------------------ command decks (nvim, linux) */
const VIM_LABEL = { '<Esc>': 'esc', '<CR>': 'enter', '<Space>': 'space', '<BS>': 'backspace' };
const DEAD_OK = ['^', '`', '~', "'", '"'];   // keys that are "dead keys" on some layouts
const vimTokens = keys => (keys.match(/<[^<>]+>|./g) || []).map(t => (t === ' ' ? '<Space>' : t));
const rawTokens = keys => [...keys].map(t => (t === ' ' ? '<Space>' : t)).concat('<CR>');
const tokenLabel = t => VIM_LABEL[t] || (/^<C-.>$/.test(t) ? 'ctrl ' + t[3] : t);
const tokenChar = t => (t === '<Space>' ? ' ' : t === '<CR>' ? ' ↵' : t);
const SRS_DAYS = [0, 1, 3, 7, 16, 35, 75, 150];   // days until a card comes back, per level
const DECKS = {
  nvim: { data: window.TA_VIM, raw: false, note: 'press the keys exactly as you would in nvim' },
  linux: { data: window.TA_LINUX, raw: true, note: 'type the command and press enter' },
  c: { data: window.TA_C, raw: true, prefix: 'c', note: 'type the C code and press enter' },
  git: { data: window.TA_GIT || {}, raw: true, prefix: 'g', note: 'type the git command and press enter' },
  tmux: { data: window.TA_TMUX || {}, raw: true, prefix: 't', note: 'type the tmux command, or press the keys: ctrl+b, then the key' },
  net: { data: window.TA_NET || {}, raw: true, prefix: 'w', note: 'type the command and press enter' },
};
// the network subject brings its own unit ideas and stories
if (window.TA_CONCEPTS && window.TA_NET_CONCEPTS) window.TA_CONCEPTS.net = window.TA_NET_CONCEPTS;
if (window.TA_WORLD && window.TA_NET_WORLD) window.TA_WORLD.net = window.TA_NET_WORLD;
// the decks of commands, in the order of the subjects
const CMD_DECKS = ['nvim', 'linux', 'tmux', 'net', 'git', 'c'];
// cards in learning order: the units of path.js first, then the rest set by set, then your own
function buildDecks() {
  for (const name in DECKS) {
    const deck = DECKS[name], byId = {}, used = new Set();
    const idOf = k => (deck.prefix ? deck.prefix + ':' + k : deck.raw ? 'l:' + k : (/^[ivr]:./.test(k) && byId[k] ? k : 'n:' + k));
    const parts = (window.TA_PARTS || {})[name] || {}, varies = (window.TA_VARY || {})[name] || {};
    deck.cards = [];
    deck.units = [];
    deck.rel = {};
    Object.keys(deck.data).forEach(cat => deck.data[cat].forEach(v => {
      const ctx = v.c || 'normal', raw = deck.raw && !v.keys, tok = raw ? rawTokens : vimTokens;
      const alt = (v.alt || []).concat((window.TA_ALT?.[name]?.[v.k] || []).filter(k => !(v.alt || []).includes(k)));   // static/asks/<deck>.js: other right answers
      const card = {
        id: (deck.prefix || (deck.raw ? 'l' : ctx[0])) + ':' + v.k, deck: name, keys: v.k, desc: v.d, cat, ctx, raw,
        tokens: tok(v.k), altKeys: alt, alts: alt.map(tok), b: v.b, a: v.a, m: v.m, w: v.w,
        parts: parts[v.k] || v.parts || autoParts(v, deck.raw && !v.keys && !deck.prefix), vary: varies[v.k] || null,
      };
      byId[card.id] = card;
      deck.cards.push(card);
    }));
    for (const u of ((window.TA_PATH || {})[name] || [])) {
      const unit = { name: u.name, cards: [] };
      for (const k of u.ids) {
        const id = idOf(k);
        if (byId[id] && !used.has(id)) { unit.cards.push(byId[id]); used.add(id); }
      }
      deck.units.push(unit);
    }
    for (const cat of Object.keys(deck.data)) {
      const rest = deck.cards.filter(c => c.cat === cat && !used.has(c.id));
      if (rest.length) deck.units.push({ name: cat, cards: rest });
    }
    const own = DB.cards.filter(c => c && c.deck === name);
    if (own.length) {
      const unit = { name: 'my own', cards: [] };
      for (const c of own) {
        const card = {
          id: 'u' + c.id + ':' + c.k, deck: name, keys: c.k, desc: c.d, cat: 'my own', ctx: 'normal', raw: deck.raw,
          tokens: (deck.raw ? rawTokens : vimTokens)(c.k), altKeys: [], alts: [], w: c.w || '', own: c.id, parts: null, vary: null,
        };
        unit.cards.push(card);
        deck.cards.push(card);
      }
      deck.units.push(unit);
    }
    let ord = 0;
    deck.units.forEach((u, ui) => u.cards.forEach(c => { c.unit = ui; c.ord = ord++; }));
    deck.cards.sort((a, b) => a.ord - b.ord);
    // commands that are easy to mix up
    for (const group of ((window.TA_CONFUSE || {})[name] || [])) {
      const cards = group.map(k => byId[idOf(k)]).filter(Boolean);
      for (const c of cards) deck.rel[c.id] = (deck.rel[c.id] || []).concat(cards.filter(x => x !== c));
    }
  }
}
function keysEl(card) {
  if (card.raw) return el('code', 'chip', card.keys);
  const box = el('span', 'x-keys');
  card.tokens.forEach(t => { box.appendChild(el('kbd', 'key small', tokenLabel(t))); box.appendChild(document.createTextNode(' ')); });
  return box;
}
const setVals = mode => () => ['path', 'review', 'weak'].concat(mode === 'nvim' ? ['grammar'] : [],
  DECKS[mode].units && DECKS[mode].units.some(u => u.name === cfg[mode].set) ? [cfg[mode].set] : []);
const setFmt = v => (v === 'path' ? 'learning path' : v === 'review' ? 'review what i know' : v === 'trouble' ? 'my worst cards' : v === 'new' ? 'new cards' : v === 'weak' ? 'weak cards' : v === 'grammar' ? 'vim grammar' : 'unit: ' + v);

const srsOf = c => { const v = DB.srs[c.id]; return v && v[0] > 0 ? v : null; };
function cardStatus(c) {
  const v = srsOf(c);
  return !v ? 'new' : v[0] >= 5 ? 'mastered' : v[0] >= 3 ? 'known' : 'learning';
}
// a card that keeps slipping: missed twice in a row, or wrong more often than right
function isLeech(c) {
  const v = srsOf(c), st = DB.vim[c.id];
  return !!v && ((v[3] || 0) >= 2 || (!!st && st[0] >= 4 && st[1] / st[0] < 0.5));
}
// one answer is weak evidence. a quick clean answer on a new card means "probably known":
// it is checked again in a week, not tomorrow. a single slip on a card you knew costs one
// level, not everything; only a second miss in a row sends it back to the start.
function grade(old, first, fast) {
  let box = old && old[0] > 0 ? old[0] : 0, good = (old && old[2]) || 0, bad = (old && old[3]) || 0;
  const isNew = box === 0;
  if (first) {
    good++; bad = 0;
    if (isNew) box = fast ? 3 : 1;
    else if (fast && good >= 2 && box < 5) box = Math.min(5, box + 2);
    else box = Math.min(SRS_DAYS.length - 1, box + 1);
  } else {
    bad++; good = 0;
    box = !isNew && bad === 1 && box >= 3 ? box - 1 : 1;
  }
  return [box, todayNum() + (first ? SRS_DAYS[box] : 1), good, bad];
}

// the same command with other names and numbers, so you learn the pattern and not one string
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function vary(card) {
  if (!card.vary) return card;
  const map = {};
  let changed = false;
  for (const lit in card.vary) {
    map[lit] = pick([lit].concat(card.vary[lit]));
    if (map[lit] !== lit) changed = true;
  }
  if (!changed) return card;
  const re = new RegExp(Object.keys(map).map(escRe).join('|'), 'g');
  const sub = s => (s == null ? s : String(s).replace(re, m => map[m]));
  const tok = card.raw ? rawTokens : vimTokens;
  const inst = Object.create(card);
  inst.keys = sub(card.keys);
  inst.desc = sub(card.desc);
  inst.m = sub(card.m);
  inst.w = sub(card.w);
  inst.tokens = tok(inst.keys);
  inst.alts = card.altKeys.map(a => tok(sub(a)));
  inst.parts = card.parts ? card.parts.map(p => [sub(p[0]), sub(p[1])]) : null;
  inst.sub = sub;
  return inst;
}

// how much trouble a learned card gives you: misses beat everything, then lapses, leeches and a low level
function troubleCards(deck) {
  const today = todayNum();
  return deck.cards.filter(c => srsOf(c)).map(c => {
    const v = srsOf(c), st = DB.vim[c.id] || [0, 0, 0], miss = Math.max(0, st[0] - st[1]);
    const score = miss * 3 + (st[0] ? (miss / st[0]) * 6 : 0) + (v[3] || 0) * 4 + (isLeech(c) ? 6 : 0) + Math.max(0, 3 - v[0]) + (v[1] <= today ? 1 : 0);
    return { c, score };
  }).filter(x => x.score >= 3).sort((a, b) => b.score - a.score);
}

// the daily session without the dull bits: cards you said never to ask again (DB.hero.lsIgnore), and trivial
// lines of C (a plain declaration like int x = 5; char c = 'A'; double price = 9.99; or a comment) are not
// typed in lessons and reviews. pointers, expressions, functions and the rest stay. a unit or a card you pick
// yourself comes anyway
function lsIgn() { const h = DB.hero || (DB.hero = {}); if (!h.lsIgnore || typeof h.lsIgnore !== 'object') h.lsIgnore = {}; return h.lsIgnore; }
const lsTrivial = c => !!c && c.deck === 'c' && /^(\/\/|\/\*)|^(?:(?:const|unsigned|signed|static) )*(?:int|char|double|float|long|short|bool|unsigned|size_t|u?int\d+_t) [a-z_]\w*(?:\[\d*\])?(?: = (?:[-\d.]+[fFlLuU]*|0x[\da-f]+[uUlL]*|'(?:\\.|[^'])'|"[^"]*"|true|false|NULL))?;$/i.test(String(c.keys).trim());
// a way back: every card you set to "don't ask again" comes again
function lsBackEl(after) {
  const n = Object.keys(lsIgn()).length;
  if (!n) return null;
  const b = el('button', 'btn small', '↩ bring back (' + n + ')');
  b.title = 'the cards you set to "don\'t ask again" come again in lessons and drills';
  b.onclick = e => { e.stopPropagation(); if (!confirm('ask these ' + n + ' cards again?')) return; DB.hero.lsIgnore = {}; saveHero(); toast(n + ' cards come again'); if (after) after(); };
  return b;
}
const lsOk = c => !!c && !lsIgn()[c.id] && !lsTrivial(c);
// a deck without them (never empty: if nothing would be left, the deck as it is)
function lsDeck(deck, keepTrivial) { const cards = deck.cards.filter(c => !lsIgn()[c.id] && (keepTrivial || !lsTrivial(c))); return cards.length ? Object.assign({}, deck, { cards }) : deck; }
function pickCards(deck, o) {
  deck = lsDeck(deck, !['path', 'review', 'weak', 'trouble', 'new'].includes(o.set));
  const today = todayNum();
  let pool = deck.cards, label = '';
  // review: only commands you have learned. newer and weaker ones come more often, solid ones now and then
  if (o.set === 'review') {
    const seen = deck.cards.filter(c => srsOf(c));
    const bag = seen.map(c => {
      const v = srsOf(c), st = DB.vim[c.id] || [0, 0, 0];
      return { c, w: 1 + (v[1] <= today ? 6 : 0) + Math.max(0, 5 - v[0]) * 1.5 + Math.min(3, v[3] || 0) * 2 + (st[0] <= 3 ? 3 : 0) + (isLeech(c) ? 3 : 0) };
    });
    const out = [];
    while (out.length < o.count && bag.length) {
      let x = Math.random() * bag.reduce((s, b) => s + b.w, 0), i = 0;
      for (; i < bag.length - 1; i++) { x -= bag[i].w; if (x <= 0) break; }
      out.push(bag.splice(i, 1)[0].c);
    }
    return { cards: shuffle(out), info: seen.length + ' commands learned, ' + seen.filter(c => srsOf(c)[1] <= today).length + ' due. Only what you know: the newer or weaker, the more often.' };
  }
  // trouble: the learned cards that cost you the most, worst first. misses, lapses, slow answers and leeches count
  if (o.set === 'trouble') {
    const rank = troubleCards(deck);
    const out = rank.slice(0, o.count).map(x => x.c);
    // a short list is topped up with the due cards, so the step is never tiny
    for (const c of deck.cards.filter(c => srsOf(c) && srsOf(c)[1] <= today)) { if (out.length >= o.count) break; if (!out.includes(c)) out.push(c); }
    return { cards: shuffle(out), info: rank.length + ' cards with trouble. The ones you miss most come first; a clean answer here does not push them back.' };
  }
  // new: the next cards on the learning path, nothing else
  if (o.set === 'new') {
    const fresh = deck.cards.filter(c => !srsOf(c)).sort((a, b) => a.ord - b.ord).slice(0, o.count);
    const next = fresh[0];
    return { cards: fresh, info: fresh.length + ' new ' + (fresh.length === 1 ? 'card' : 'cards') + (next ? ' from ' + deck.units[next.unit].name : '') + '. Type each once to learn it; they come back tomorrow.' };
  }
  if (o.set === 'weak') {
    const weak = deck.cards.filter(c => { const v = srsOf(c); return v && ((v[3] || 0) > 0 || v[0] <= 2 || isLeech(c)); });
    if (weak.length >= 3) pool = weak;
    else toast('no weak cards right now - continuing on the learning path');
  } else if (o.set !== 'path') {
    const unit = deck.units.find(u => u.name === o.set);
    if (unit) pool = unit.cards;
  }
  const due = pool.filter(c => srsOf(c) && srsOf(c)[1] <= today).sort((a, b) => srsOf(a)[1] - srsOf(b)[1] || srsOf(a)[0] - srsOf(b)[0]);
  const fresh = pool.filter(c => !srsOf(c)).sort((a, b) => a.ord - b.ord);
  const later = pool.filter(c => srsOf(c) && srsOf(c)[1] > today).sort((a, b) => srsOf(a)[1] - srsOf(b)[1]);
  const picked = due.slice(0, o.count);
  const room = o.count - picked.length;
  picked.push(...fresh.slice(0, picked.length ? Math.min(room, Math.max(3, Math.ceil(o.count / 3))) : room));
  // a unit or the weak list is reviewed early; on the path only to keep a round from being tiny
  picked.push(...later.slice(0, Math.max(0, (pool !== deck.cards ? o.count : Math.min(5, o.count)) - picked.length)));
  const known = deck.cards.filter(c => srsOf(c) && srsOf(c)[0] >= 3).length;
  const next = deck.cards.find(c => !srsOf(c));
  label = known + ' of ' + deck.cards.length + ' known, ' + deck.cards.filter(c => srsOf(c) && srsOf(c)[1] <= today).length + ' due'
    + (next ? ', now learning: ' + deck.units[next.unit].name : ', every card seen');
  return { cards: shuffle(picked), info: label };
}

// vim grammar: operators combined with objects and motions you have not drilled as a pair
const G_OPS = [
  ['d', 'delete', 'all'], ['c', 'change', 'all'], ['y', 'yank', 'all'], ['v', 'select', 'char'],
  ['gU', 'uppercase', 'char'], ['gu', 'lowercase', 'char'],
  ['>', 'indent', 'line'], ['=', 'auto-indent', 'line'], ['gc', 'comment out', 'line'],
];
const G_OBJS = [
  ['iw', 'the word under the cursor', 'char'], ['aw', 'the word and the space next to it', 'char'],
  ['i"', 'the text inside the double quotes', 'char'], ['a"', 'the double-quoted string with its quotes', 'char'],
  ["i'", 'the text inside the single quotes', 'char'],
  ['i(', 'everything inside the parentheses', 'char', ['i)', 'ib']], ['a(', 'the parentheses and their content', 'char', ['a)', 'ab']],
  ['i{', 'everything inside the curly braces', 'both', ['i}', 'iB']], ['a{', 'the curly braces and their content', 'both', ['a}', 'aB']],
  ['i[', 'everything inside the square brackets', 'char', ['i]']],
  ['it', 'the content of the tag', 'both'], ['at', 'the whole tag', 'both'],
  ['ip', 'the paragraph', 'both'], ['ap', 'the paragraph and the blank line after it', 'both'],
  ['is', 'the sentence', 'char'],
  ['e', 'to the end of the word', 'char'], ['$', 'to the end of the line', 'char'],
  ['0', 'back to the start of the line', 'char'], ['^', 'back to the first non-blank character of the line', 'char'],
  ['G', 'to the end of the file', 'both'], ['gg', 'back to the start of the file', 'both'],
  ['}', 'to the next blank line', 'both'], ['{', 'back to the previous blank line', 'both'],
  ['t)', 'up to (not including) the next )', 'char'], ['f,', 'up to and including the next comma', 'char'],
  ['j', 'this line and the one below', 'line'], ['k', 'this line and the one above', 'line'],
];
function genGrammar(n) {
  const out = [], seen = new Set();
  for (let guard = 0; out.length < n && guard < 600; guard++) {
    const [op, verb, kind] = pick(G_OPS), [obj, phrase, okind, oalts] = pick(G_OBJS);
    if (kind === 'char' && okind === 'line') continue;
    if (kind === 'line' && okind === 'char') continue;
    const keys = op + obj;
    if (seen.has(keys)) continue;
    seen.add(keys);
    const altKeys = (oalts || []).map(a => op + a);
    if (obj === '$' && 'dcy'.includes(op)) altKeys.push(op.toUpperCase());
    if (keys === 'ce') altKeys.push('cw');
    out.push({
      id: 'g:' + keys, deck: 'nvim', keys, desc: verb + ' ' + phrase, cat: 'vim grammar', ctx: 'normal', raw: false,
      tokens: vimTokens(keys), altKeys, alts: altKeys.map(vimTokens), unit: -1, synthetic: true, vary: null,
      parts: [[op, verb], [obj, phrase.replace(/^the |^everything /, '')]],
      w: 'every operator works with every object and motion. ' + op + ' is "' + verb + '" wherever you put it; ' + obj + ' means the same after d, c, y or v.',
    });
  }
  return out;
}

const hesMs = q => (q.isNew && !q.retry ? (q.card.raw ? 6500 : 5000) : 12000);
function newVim(o, mode) {
  if (V) clearTimeout(V.hes);
  const deck = DECKS[mode];
  let cards, info;
  if (o.set === 'grammar' && mode === 'nvim') {
    cards = genGrammar(o.count);
    info = 'operator + object: you build the command yourself';
  } else {
    const p = pickCards(deck, o);
    cards = p.cards.map(vary);
    info = p.info;
  }
  V = {
    o, mode, deck, info,
    queue: cards.map(card => ({ card, tokens: card.tokens, retry: false, isNew: !card.synthetic && !srsOf(card) })), idx: 0, i: 0,
    failed: false, hint: 0, cardErr: 0, locked: false, lockT: 0, timer: 0, hes: 0, fb: null, paused: 0, started: false, finished: false, t0: 0, cardT0: 0,
    keystrokes: 0, correct: 0, errors: 0, firstTry: 0, unique: 0, newCards: 0, stats: {}, srs: {}, missed: [],
  };
  V.unique = V.queue.length;
  V.newCards = V.queue.filter(q => q.isNew).length;
  if (!V.unique) {
    V.finished = true;
    $('#vim-desc').textContent = 'nothing is due and there are no new cards here. come back tomorrow, or pick a unit on the learn page.';
    for (const id of ['#vim-count', '#vim-cat', '#vim-pips', '#vim-msg', '#vim-note', '#vim-keys', '#vim-arrow', '#vim-fb', '#vim-parts', '#vim-rel']) $(id).textContent = '';
    $('#vim-goal').hidden = true; $('#vim-to').hidden = true; $('#vim-hes').hidden = true;
    $('#vim-prog').textContent = V.info;
    $('#vim-snip').hidden = true;
    return;
  }
  renderVim();
  armHes();
}
// hesitation: a new card shows its answer by itself after a few seconds (that is the
// lesson, not a mistake). a review waits longer, and then it counts as missed.
// learning has no clock: think as long as you like. if you do not know it, shift+enter shows the answer
// (the card then comes back at the end of the round, like a miss)
function armHes() { clearTimeout(V.hes); }
// help in steps: 1 a nudge (what the pieces mean, when you use it), 2 the shape, 3 the answer.
// the nudge is free; the shape and the answer count as not known yet
function vimReveal() {
  if (!V || V.finished || V.locked || V.o.show) return;
  const q = V.queue[V.idx];
  if (!q || V.hint >= 3) return;
  V.hint = (V.hint || 0) + 1;
  if (V.hint >= 2) V.failed = true;
  if (V.hint >= 3) { if (q.isNew && !q.retry) q.intro = true; else q.gaveUp = true; }
  renderVim();
}

// draw an example: § = block cursor on the next char, ¦ = insert cursor, «...» = selection.
// target {r, c} outlines the place the cursor has to reach.
function drawSnippet(box, text, target) {
  box.innerHTML = '';
  let sel = false, cur = false, r = 0, c = 0;
  const put = (ch, cls) => { box.appendChild(el('span', cls, ch)); };
  for (const ch of text) {
    if (ch === '§') { cur = true; continue; }
    if (ch === '«') { sel = true; continue; }
    if (ch === '»') { sel = false; continue; }
    if (ch === '¦') { put('', 'bar'); continue; }
    const isT = target && r === target.r && c === target.c;
    if (ch === '\n') {
      if (cur) { put(' ', 'cur'); cur = false; } else if (isT) put(' ', 'tgt');
      box.appendChild(document.createTextNode('\n'));
      r++; c = 0;
      continue;
    }
    if (cur) { put(ch, 'cur'); cur = false; }
    else if (isT) put(ch, 'tgt');
    else if (sel) put(ch, 'sel');
    else box.appendChild(document.createTextNode(ch));
    c++;
  }
  if (cur) put(' ', 'cur');
  else if (target && r === target.r && c === target.c) put(' ', 'tgt');
}
// a pure cursor movement (same text, cursor somewhere else) gets a target box and an arrow
function cursorPos(text) {
  let r = 0, c = 0, pos = null, plain = '';
  for (const ch of text) {
    if (ch === '§') { pos = { r, c }; continue; }
    plain += ch;
    if (ch === '\n') { r++; c = 0; } else c++;
  }
  return { plain, pos };
}
function motionOf(card) {
  if (card.b == null || card.a == null) return null;
  const b = cursorPos(card.b), a = cursorPos(card.a);
  if (!b.pos || !a.pos || b.plain !== a.plain || /[¦«»]/.test(b.plain)) return null;
  if (a.pos.r === b.pos.r && a.pos.c === b.pos.c) return null;
  const dr = a.pos.r - b.pos.r, dc = a.pos.c - b.pos.c;
  return { to: a.pos, arrow: dr > 0 ? '↓' : dr < 0 ? '↑' : dc > 0 ? '→' : '←' };
}
// colour the names and values of a task that you have to type yourself (projects, foo, 42)
const HL_STOP = new Set(['the', 'and', 'all', 'not', 'with', 'from', 'into', 'that', 'this', 'are', 'one', 'for', 'use', 'has', 'out', 'off', 'per', 'its', 'end', 'line', 'file', 'run']);
const HL_PREV = new Set(['register', 'mark', 'macro', 'next', 'previous', 'buffer', 'with', 'onto']);
function descEl(box, card) {
  box.innerHTML = '';
  const cmd = card.keys.replace(/^:/, '').split(/[\s<]/)[0];
  let prev = '';
  for (const part of card.desc.split(/(\s+)/)) {
    const m = /^([("']*)(.*?)([)"',;:]*)$/.exec(part);
    const core = m ? m[2] : '';
    const hit = !card.synthetic && core && core !== cmd && !HL_STOP.has(core.toLowerCase()) && card.keys.includes(core)
      && (core.length >= 3 || /^\d+$/.test(core) || HL_PREV.has(prev));
    if (hit) {
      if (m[1]) box.appendChild(document.createTextNode(m[1]));
      box.appendChild(el('span', 'hl', core));
      if (m[3]) box.appendChild(document.createTextNode(m[3]));
    } else box.appendChild(document.createTextNode(part));
    if (core) prev = core.toLowerCase();
  }
}
function pipsEl(box, level) {
  box.innerHTML = '';
  box.appendChild(document.createTextNode('●'.repeat(level)));
  box.appendChild(el('i', '', '●'.repeat(SRS_DAYS.length - 1 - level)));
}

function renderVim() {
  const q = V.queue[V.idx], c = q.card, toks = q.tokens;
  const done = V.i >= toks.length;
  const snip = $('#vim-snip'), goal = $('#vim-goal'), text = done && c.a != null ? c.a : c.b;
  const mv = done ? null : motionOf(c);
  snip.hidden = text == null;
  snip.classList.toggle('after', done);
  if (text != null) drawSnippet(snip, text, mv && mv.to);
  const showGoal = !done && !mv && c.b != null && c.a != null && c.a !== c.b;   // edits: now -> goal
  goal.hidden = !showGoal;
  $('#vim-to').hidden = !showGoal;
  if (showGoal) drawSnippet(goal, c.a);
  $('#vim-arrow').textContent = mv ? mv.arrow : '';
  $('#vim-msg').textContent = done && c.m ? c.m : '';

  // new command: a countdown, then the answer appears as a lesson
  const hes = $('#vim-hes'), fresh = q.isNew && !q.retry && !V.o.show && !done;
  hes.hidden = !(fresh && (q.intro || !V.failed));
  if (!hes.hidden) {
    hes.classList.toggle('shown', !!q.intro);
    hes.classList.add('shown');
    hes.innerHTML = '';
    hes.appendChild(el('span', '', q.intro ? 'new command. type it once to learn it.' : 'new. try it: if you do not know it, shift + enter gives a hint.'));
  }

  vimSkipEl(c);
  // what the wrong key would have done
  const fb = $('#vim-fb');
  fb.innerHTML = '';
  if (V.fb && !done) {
    fb.appendChild(document.createTextNode('you pressed'));
    V.fb.tokens.forEach(t => fb.appendChild(el('kbd', 'key small', tokenLabel(t))));
    fb.appendChild(document.createTextNode(V.fb.desc ? 'that is: ' + V.fb.desc : ''));
    fb.appendChild(document.createTextNode('. try again.'));
  } else if (q.gaveUp && !done) fb.textContent = 'no rush. type it once now, it comes back at the end of the round.';
  if (V.diff && !done) fb.appendChild(diffEl(V.diff));
  // the help you asked for (or that a couple of wrong keys brought)
  if (!done && V.hint >= 1 && V.hint < 3 && !q.intro && typeof nudgeOf === 'function') {
    const h = el('div', 'vim-hint');
    h.appendChild(el('b', '', 'hint ' + V.hint + ' of 3 '));
    h.appendChild(document.createTextNode(nudgeOf(c)));
    if (V.hint >= 2 && typeof blocksOf === 'function') h.appendChild(el('span', 'pieces', ' The pieces: ' + blocksOf(c).map(b => b[0] + ' = ' + b[1]).join(', ') + '.'));
    if (V.hint >= 2) h.appendChild(el('code', 'shape', ' ' + (c.raw ? (s => { const sp = s.indexOf(' '), hd = sp > 0 ? s.slice(0, sp) : s.slice(0, 1); return hd + s.slice(hd.length).replace(/[^ ]/g, '_'); })(c.keys) : q.tokens.map((x, i) => (i === 0 ? tokenLabel(x) : '_')).join(' '))));
    h.appendChild(el('small', '', V.hint === 1 ? '  shift + enter: the shape' : '  shift + enter: the answer'));
    fb.appendChild(h);
  } else if (!done && !V.hint && !q.intro && V.started) fb.appendChild(el('small', 'vim-ask', (V.cardErr && !V.fb ? 'not that one. try again. ' : '') + 'stuck? shift + enter for a hint'));

  // anatomy of the command, shown with the answer
  const parts = $('#vim-parts');
  parts.innerHTML = '';
  if ((done || q.intro || V.hint >= 3) && c.parts) {
    for (const [k, t] of c.parts) {
      const s = el('span');
      s.appendChild(el('code', '', k));
      s.appendChild(document.createTextNode(t));
      parts.appendChild(s);
    }
    if (c.parts.length > 1 && !c.raw) parts.appendChild(el('span', 'say', 'say it as: ' + c.parts.map(p => p[1].replace(/ \(.*\)$/, '')).join(' ')));
  }

  const note = $('#vim-note'), rel = $('#vim-rel');
  note.innerHTML = '';
  rel.innerHTML = '';
  if (!done && (q.intro || V.hint >= 3) && (c.w || CTX_HELP[c.ctx])) {
    if (c.w) { note.appendChild(el('b', '', c.synthetic ? 'the pattern: ' : 'use it for: ')); note.appendChild(document.createTextNode(c.w + ' ')); }
    if (CTX_HELP[c.ctx]) note.appendChild(el('span', 'ctx', sent(CTX_HELP[c.ctx]) + '.'));
  }
  if (done) {
    if (c.w) { note.appendChild(el('b', '', c.synthetic ? 'the pattern: ' : 'use it for: ')); note.appendChild(document.createTextNode(c.w)); }
    if (CTX_HELP[c.ctx]) note.appendChild(el('span', 'ctx', ' ' + sent(CTX_HELP[c.ctx]) + '.'));
    const g = q.graded, sched = el('span', 'sched');
    if (g) {
      const days = g[1] - todayNum();
      sched.appendChild(el('b', '', q.intro ? 'new: once more at the end of this round, then tomorrow'
        : q.first ? (g[0] >= 5 ? 'mastered' : g[0] >= 3 ? 'known' : 'learning') + ', back in ' + days + (days === 1 ? ' day' : ' days') : 'missed, back tomorrow'));
      const opt = (key, text) => {
        const o = el('span', 'opt');
        if (key) o.appendChild(el('kbd', '', key));
        o.appendChild(document.createTextNode((key ? ' ' : '') + text));
        sched.appendChild(o);
      };
      opt('+', 'i know this well');
      opt('-', 'show it again tomorrow');
      opt('', 'any other key: next');
    } else sched.textContent = 'any key: next';
    note.appendChild(sched);
    // relatives: what this command is easily confused with
    const sibs = !c.synthetic && (V.failed || q.isNew) ? (V.deck.rel[c.id] || []).slice(0, 3) : [];
    if (sibs.length) {
      rel.appendChild(el('div', 'x-lbl', 'easy to mix up with'));
      for (const s of sibs) {
        const row = el('div', 'x-row');
        const view = c.sub ? Object.assign(Object.create(s), { keys: c.sub(s.keys), tokens: (s.raw ? rawTokens : vimTokens)(c.sub(s.keys)) }) : s;
        row.appendChild(keysEl(view));
        row.appendChild(el('span', 'x-desc', c.sub ? c.sub(s.desc) : s.desc));
        rel.appendChild(row);
      }
    }
  } else if (!V.started) note.textContent = c.raw ? V.deck.note : DECKS.nvim.note;

  const pips = $('#vim-pips');
  pips.hidden = !!c.synthetic;
  if (!c.synthetic) pipsEl(pips, (q.graded || srsOf(c) || [0])[0]);
  $('#vim-count').textContent = (V.idx + 1) + '/' + V.queue.length;
  $('#vim-cat').textContent = (c.unit >= 0 ? V.deck.units[c.unit].name : c.cat) + (V.deck.raw || c.synthetic ? '' : ', ' + c.ctx + ' mode') + (q.retry ? ', once more' : q.isNew ? ', new' : '');
  $('#vim-prog').textContent = V.info;
  descEl($('#vim-desc'), c);
  const box = $('#vim-keys');
  box.innerHTML = '';
  const reveal = V.o.show || q.intro || V.hint >= 3;
  box.dataset.next = reveal && !done ? tokenLabel(toks[V.i]) : '';
  if (c.raw) {
    const term = el('div', 'term');
    term.appendChild(el('span', 'prompt', '$ '));
    term.appendChild(el('span', 'done', toks.slice(0, V.i).map(tokenChar).join('')));
    if (!done) term.appendChild(el('span', 'tcaret'));
    if (reveal) term.appendChild(el('span', 'hint', toks.slice(V.i).map(tokenChar).join('')));
    box.appendChild(term);
    return;
  }
  toks.forEach((t, j) => {
    if (j < V.i) box.appendChild(el('kbd', 'key done', tokenLabel(t)));
    else if (reveal) box.appendChild(el('kbd', 'key hint', tokenLabel(t)));
  });
  if (!reveal && !done) box.appendChild(el('span', 'key-caret'));
}

function keyToken(e) {
  const k = e.key;
  if (k === 'Escape') return '<Esc>';
  if (k === 'Enter') return '<CR>';
  if (k === 'Backspace') return '<BS>';
  if (k === 'Dead') return 'Dead';
  if (k === ' ') return '<Space>';
  if (k.length !== 1 || e.metaKey) return null;
  // ctrl+alt is AltGr (Windows / Linux) and alt alone is Option (Mac): both type normal characters like { [ | @
  if (e.ctrlKey && !e.altKey) return '<C-' + k.toLowerCase() + '>';
  return k;
}

function vimKey(e) {
  if (!V || V.finished) return;
  if (e.key === 'Enter' && e.shiftKey && !V.locked) { e.preventDefault(); vimReveal(); return; }
  const tok = keyToken(e);
  if (!tok) return;
  const q = V.queue[V.idx];
  let want = q.tokens[V.i] || '';
  if (tok.startsWith('<C-') && !want.startsWith('<C-')) return;   // leave browser shortcuts alone
  e.preventDefault();
  const now = performance.now();
  if (V.locked) {
    if (now - V.lockT > 300) {
      // your own verdict beats the guess of the app
      if (q.graded && (tok === '+' || tok === '-')) {
        const lv = Math.max(5, q.graded[0]);
        V.srs[q.card.id] = tok === '+' ? [lv, todayNum() + SRS_DAYS[lv], (q.graded[2] || 0) + 1, 0] : [1, todayNum() + 1, 0, q.graded[3] || 0];
      }
      vimAdvance(V);
    }
    return;
  }
  if (tok === '<BS>') return;
  if (!V.started) { V.started = true; V.t0 = now; V.cardT0 = now; document.body.classList.add('running'); }
  V.keystrokes++;
  const box = $('#vim-keys');
  if (tok !== want) {
    // another accepted spelling of the same command (ls -al for ls -la)?
    const alt = q.card.alts.find(t => t[V.i] === tok && t.slice(0, V.i).every((x, n) => x === q.tokens[n]));
    if (alt) { q.tokens = alt; want = tok; }
  }
  if (!(tok === want || (tok === 'Dead' && DEAD_OK.includes(want)))) {
    V.errors++;
    V.failed = true;
    V.cardErr = (V.cardErr || 0) + 1;
    V.diff = diffHint(q.card, q.tokens.slice(0, V.i), tok, want, q.tokens) || V.diff;   // a known mix-up: explain the difference
    if (V.cardErr >= 2 && !(V.hint >= 1)) V.hint = 1;   // a nudge, never the answer
    clearTimeout(V.hes);
    // say what the pressed keys would have done, if that is a command of its own
    if (!q.card.raw && tok !== 'Dead') {
      const seq = q.tokens.slice(0, V.i).concat(tok);
      const same = c => !c.raw && c.id !== q.card.id && c.tokens.length === seq.length && c.tokens.every((t, n) => t === seq[n]);
      const hit = V.deck.cards.find(c => same(c) && c.ctx === q.card.ctx) || V.deck.cards.find(same);
      V.fb = hit ? { tokens: seq, desc: hit.desc + (hit.ctx !== q.card.ctx ? ' (in ' + hit.ctx + ' mode)' : '') } : null;
    }
    if (q.card.tokens.slice(0, V.i).every((x, n) => x === q.tokens[n])) q.tokens = q.card.tokens;
    renderVim();
    box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    return;
  }
  V.correct++;
  V.i++;
  if (V.i < q.tokens.length) { renderVim(); armHes(); return; }

  // card finished
  clearTimeout(V.hes);
  const first = !V.failed, ms = now - V.cardT0;
  if (!q.card.synthetic && !q.intro) {
    const s = V.stats[q.card.id] || (V.stats[q.card.id] = [0, 0, 0]);
    s[0]++; if (first) s[1]++; s[2] += Math.min(Math.round(ms), 20000);
  }
  if (!q.retry) {
    if (first) V.firstTry++;
    else {
      if (!q.intro) V.missed.push(q.card);
      V.queue.push({ card: q.card, tokens: q.card.tokens, retry: true, isNew: false });
    }
    if (!V.o.show && !q.card.synthetic) {
      q.first = first;
      const old = srsOf(q.card);
      if (!first && !q.intro && old && old[0] >= 3) V.knownMiss = (V.knownMiss || 0) + 1;
      if (q.intro) q.graded = [1, todayNum() + 1, 0, 0];
      // a review before its time that you get right changes nothing: it is only due when it is due
      else if ((V.o.set === 'review' || V.o.set === 'trouble') && first && old && old[1] > todayNum()) q.graded = DB.srs[q.card.id].slice();
      else q.graded = grade(DB.srs[q.card.id], first, ms <= (q.card.raw ? 2000 + 400 * q.tokens.length : 1500 + 500 * q.tokens.length));
      V.srs[q.card.id] = q.graded;
    }
  }
  renderVim();
  box.classList.add('ok');
  V.locked = true;
  V.lockT = now;
  const round = V;
  // leave time to read the example; the reading time does not count
  const hasInfo = q.card.a != null || q.card.m || q.card.w;
  V.timer = setTimeout(() => vimAdvance(round), hasInfo ? (V.failed ? 7000 : 4500) : 600);
}
// stuck, or fed up with a card: skip it now, or never ask it again (in lessons and drills)
function vimSkip(forever) {
  if (!V || V.finished || !V.queue[V.idx]) return;
  const c = V.queue[V.idx].card;
  if (forever) { lsIgn()[c.id] = Date.now(); saveHero(); V.queue = V.queue.filter((q, i) => i <= V.idx || q.card.id !== c.id); toast('🚫 ' + c.keys.slice(0, 40) + ' is never asked again in lessons and drills'); }
  clearTimeout(V.timer); clearTimeout(V.hes);
  V.locked = true; V.lockT = performance.now();
  vimAdvance(V);
}
function vimSkipEl(c) {
  let box = $('#vim-skip');
  if (!box) {
    const fb = $('#vim-fb'); if (!fb || !fb.parentNode) return;
    box = el('div', 'ls-skip'); box.id = 'vim-skip';
    fb.parentNode.insertBefore(box, fb.nextSibling);
  }
  box.innerHTML = '';
  const s = el('button', 'btn small', '⏭ skip'); s.title = 'skip this one now (it comes again another time)'; s.onclick = e => { e.stopPropagation(); vimSkip(false); s.blur(); };
  const n = el('button', 'btn small', '🚫 don\'t ask again'); n.title = 'never ask this card again in lessons and drills'; n.onclick = e => { e.stopPropagation(); vimSkip(true); n.blur(); };
  box.appendChild(s); box.appendChild(n);
  const bk = lsBackEl(() => renderVim()); if (bk) box.appendChild(bk);
}
function vimAdvance(round) {
  $('#vim-keys').classList.remove('ok');
  if (V !== round || V.finished || !V.locked) return;
  clearTimeout(V.timer);
  const now = performance.now();
  V.paused += now - V.lockT;
  V.locked = false; V.idx++; V.i = 0; V.failed = false; V.fb = null; V.cardT0 = now; V.hint = 0; V.cardErr = 0; V.diff = null;
  if (V.idx >= V.queue.length) finishVim(); else { renderVim(); armHes(); }
}

function finishVim() {
  V.finished = true;
  clearTimeout(V.hes);
  document.body.classList.remove('running');
  const dur = Math.max(0.2, (performance.now() - V.t0 - V.paused) / 1000);
  const result = {
    ts: Date.now(), mode: V.mode, sub: V.o.set + (V.o.show ? ' · keys shown' : ''), unit: 'cpm',
    wpm: r2(V.unique / (dur / 60)), raw: 0, acc: r2((V.correct / Math.max(1, V.keystrokes)) * 100), duration: r1(dur),
    chars: [V.firstTry, V.unique, 0, 0], keystrokes: V.keystrokes, errors: V.errors,
  };
  if (!V.o.show) result.newCards = V.newCards;
  if (V.knownMiss) result.knownMiss = V.knownMiss;
  const same = DB.results.filter(r => r.mode === result.mode && r.sub === result.sub);
  const cmp = { n: same.length, best: Math.max(0, ...same.map(r => r.wpm)), avg: mean(same.slice(-10).map(r => r.wpm)) };
  // with the answer shown it is reading, not recall: nothing is scheduled or scored
  const stats = V.o.show ? {} : V.stats, srs = V.o.show ? {} : V.srs;
  award(result);
  DB.results.push(result);
  mergeCounts(DB.vim, stats);
  Object.assign(DB.srs, srs);
  postResult(result, { vim: stats, srs });
  showResult(result, [], cmp, { vim: V.missed });
}

/* ------------------------------------------------------------------ easy mix-ups: explain the difference */
// you pressed tok where want was expected, after typed. if the two are a known mix-up (diffs.js),
// say what each one does and show both side by side. never says which one is right.
function diffHint(card, typed, tok, want, full) {
  const D = window.TA_DIFFS;
  if (!D || !want || tok === want) return null;
  const prev = typed[typed.length - 1];
  let ctx = '';
  // a whole word mixed up (--soft for --hard, fetch for pull): compare the word you are typing with the one wanted
  if (card.raw && full) {
    const ch = t => (t === '<Space>' ? ' ' : t === '<CR>' ? '' : t);
    const s = typed.map(ch).join(''), tgt = full.map(ch).join(''), start = s.lastIndexOf(' ') + 1;
    let end = tgt.indexOf(' ', start);
    if (end < 0) end = tgt.length;
    const wantW = tgt.slice(start, end), got = s.slice(start) + (tok === '<Space>' || tok === '<CR>' ? '' : ch(tok)), prog = tgt.split(' ')[0];
    const w = got && D.find(d => (d.ctx === 'word:' + prog || d.ctx === 'word') && ((d.k[0] === wantW && d.k[1].startsWith(got) && d.k[1] !== wantW) || (d.k[1] === wantW && d.k[0].startsWith(got) && d.k[0] !== wantW)));
    if (w) return { text: w.text, show: w.show || null, tok };
  }
  if (card.raw) {
    const s = typed.map(t => (t === '<Space>' ? ' ' : t)).join(''), word = s.split(' ').pop(), prog = s.trim().split(' ')[0];
    ctx = word.startsWith('-') ? 'flag:' + prog : prev === '>' ? 'after>' : 'raw';
  } else if (typed[0] === ':') ctx = 'ex';
  else if ((prev === 'i' || prev === 'a') && typed.length >= 2) ctx = 'objname';
  else if (prev && ['d', 'c', 'y', 'v', 'V', '>', '<', '=', 'U', 'u'].includes(prev) && ['i', 'a'].includes(want) && ['i', 'a'].includes(tok)) ctx = 'obj';
  else if (prev === 'z') ctx = 'z';
  else if (prev === 'g') ctx = 'g';
  const same = d => (d.k[0] === want && d.k[1] === tok) || (d.k[0] === tok && d.k[1] === want);
  const hit = D.find(d => d.ctx === ctx && same(d)) || (!card.raw && ctx !== 'objname' ? D.find(d => d.ctx === '' && same(d)) : null);
  return hit ? { text: hit.text, show: hit.show || null, tok } : null;
}
// the picture: both keys side by side, with what each one affects
function diffEl(d) {
  const box = el('div', 'diff');
  box.appendChild(el('div', 'diff-t', d.text));
  if (d.show) {
    const row = el('div', 'diff-row');
    for (const [label, snip] of d.show) {
      const col = el('div', 'diff-col');
      col.appendChild(el('code', 'diff-k', label));
      const pre = el('pre');
      drawSnippet(pre, snip);
      col.appendChild(pre);
      row.appendChild(col);
    }
    box.appendChild(row);
  }
  return box;
}
