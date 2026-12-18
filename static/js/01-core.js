// Lumen: helpers, state and settings: what everything else builds on
'use strict';

/* ------------------------------------------------------------------ helpers */
const D = window.TA_DATA;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
};
const rand = n => Math.floor(Math.random() * n);
const pick = a => a[rand(a.length)];
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const pad = n => String(n).padStart(2, '0');
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const isLetter = c => c >= 'a' && c <= 'z';
const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
function fmtDur(s) {
  s = Math.round(s);
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm ' + pad(s % 60) + 's';
  return Math.floor(s / 3600) + 'h ' + pad(Math.floor((s % 3600) / 60)) + 'm';
}
function dayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function dayNum(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}
const dn = r => (r._d != null ? r._d : (r._d = dayNum(dayKey(r.ts))));
const dayLabel = num => new Date(num * 864e5).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dayLabelLong = num => new Date(num * 864e5).toLocaleDateString('en', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

// app copy is written in lower case and shown as sentences
const sent = s => String(s).replace(/(^|[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = sent(String(msg).replace(/ - /g, ': '));
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), Math.min(7000, 2600 + t.textContent.length * 30));
}

/* ------------------------------------------------------------------ state */
let DB = { results: [], bigrams: {}, keys: {}, words: {}, vim: {}, srs: {}, cards: [], subs: {}, hero: null };
let lastPractice = [];   // missed + slowest words of the last test
let V = null;            // the running nvim round
const KEYS_HTML = $('.keys').innerHTML;
let customChunks = [];
let view = 'home';
let T = null;            // the running test
let tickTimer = 0;

const AUTO = Symbol('auto');   // indentation that is typed for you in code mode
const SKIP = Symbol('skip');   // letters skipped by pressing space early

const wordsetOpt = { k: 'wordset', vals: ['200', '1k'], fmt: v => 'top ' + v };
const punctOpt = { k: 'punct', toggle: true, label: 'punctuation' };
const numOpt = { k: 'numbers', toggle: true, label: 'numbers' };
const paceOpt = { k: 'pace', vals: ['off', 'avg', '+10%', 'best'], fmt: v => (v === 'off' ? 'pacer off' : 'pace ' + v) };
const langs = () => Object.keys(D.code).concat(['mixed'], customChunks.length ? ['custom'] : []);

const MODES = {
  time: {
    hint: 'type as many words as you can before the clock runs out.',
    opts: [{ k: 'seconds', vals: [15, 30, 60, 120], fmt: v => v + 's' }, wordsetOpt, punctOpt, numOpt, paceOpt],
  },
  words: {
    hint: 'a fixed number of words. the test ends after the last one.',
    opts: [{ k: 'count', vals: [10, 25, 50, 100] }, wordsetOpt, punctOpt, numOpt, paceOpt],
  },
  code: {
    label: 'programming',
    hint: 'real code with all its symbols. press enter at the end of a line; indentation is typed for you.',
    opts: [{ k: 'lang', vals: langs }, { k: 'snippets', vals: [1, 2, 3], fmt: v => v + (v > 1 ? ' snippets' : ' snippet') }],
  },
  ngram: {
    label: 'n-grams',
    hint: 'drill the most common letter groups of english until they become a single motion. "my weak spots" builds a drill from the letter pairs you are slowest at.',
    opts: [
      { k: 'kind', vals: ['bigrams', 'trigrams', 'tetragrams', 'weak'], fmt: v => (v === 'weak' ? 'my weak spots' : v) },
      { k: 'top', vals: [50, 100, 200], fmt: v => 'top ' + v, hide: o => o.kind === 'weak' },
      { k: 'count', vals: [25, 50, 100] },
    ],
  },
  ahead: {
    label: 'read ahead',
    hint: 'the next word is highlighted: look at it while your fingers finish the current one. guide only highlights, fade blurs a word once you have started it, hidden blurs it from the first letter. auto starts easy, goes one step up after 8 clean words and one step down after a mistake.',
    opts: [
      { k: 'level', vals: ['auto', 'guide', 'fade', 'hidden'] },
      { k: 'count', vals: [25, 50, 100] },
      wordsetOpt,
    ],
  },
  train: {
    label: 'training',
    hint: 'drills built from your own data. adaptive: words with your slow letter pairs. my mistakes: the words you misspell and the letters you swap. slow words / weak keys: what you are worst at. bursts: every word three times. last test: the words you just missed.',
    opts: [
      { k: 'kind', vals: ['adaptive', 'mistakes', 'slow words', 'weak keys', 'bursts', 'last test'], fmt: v => (v === 'mistakes' ? 'my mistakes' : v) },
      { k: 'count', vals: [25, 50, 100] },
      { k: 'strict', toggle: true, label: 'stop on error' },
    ],
  },
  death: {
    label: 'sudden death', arcade: true,
    hint: 'one life, one run a day. the first wrong key ends the run, and every 15 correct words are 1 point.',
    opts: [],
  },
  chase: {
    arcade: true,
    hint: 'a getaway: your speed is your car. stay ahead of them until the time is up; every wrong key is a swerve.',
    opts: [],
  },
  ascent: {
    arcade: true,
    hint: 'climb before the lava catches you. a word takes you one row up, a command on a spring platform two.',
    opts: [],
  },
  nvim: {
    hint: 'you get a task and an example, you press the keys. then you see what the command did and what it is good for. no clock: take your time, shift + enter shows the answer; a wrong key shows it at once, and the command comes back at the end of the round.',
    opts: [
      { k: 'set', vals: () => setVals('nvim')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show keys' },
    ],
  },
  linux: {
    hint: 'you get a task, you type the shell command and press enter. then you see typical output and what each part does. no clock: shift + enter shows the answer. file and directory names change from round to round, so you learn the pattern.',
    opts: [
      { k: 'set', vals: () => setVals('linux')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show answer' },
    ],
  },
  lesson: {
    hint: 'a lesson like in a language app: the idea first, then what does it do, which one did this, fill the gap, type it from memory, use it on an example, and a speed round at the end. mistakes come back until they are right.',
    opts: [
      { k: 'deck', vals: ['nvim', 'linux', 'tmux', 'net', 'git', 'c', 'mixed'], fmt: v => (v === 'c' ? 'C' : v === 'mixed' ? 'together' : v) },
      { k: 'kind', vals: ['auto', 'new', 'rewind', 'fix', 'can', 'pick', 'mission'], fmt: v => ({ auto: 'mixed', new: 'new', rewind: 'rewind', fix: 'shaky', can: 'i can do', pick: 'my pick', mission: 'big task' })[v] },
    ],
  },
  git: {
    hint: 'you get a task, you type the git command and press enter. then you see typical output and what each part does. no clock: shift + enter shows the answer. the units go from the first commit to the objects inside .git.',
    opts: [
      { k: 'set', vals: () => setVals('git')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show answer' },
    ],
  },
  net: {
    hint: 'you get a task: type the command and press enter. then you see what it does on a real network. no clock: shift + enter shows the answer. the units go from "am I online?" to reading packets.',
    opts: [
      { k: 'set', vals: () => setVals('net')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show answer' },
    ],
  },
  tmux: {
    hint: 'you get a task: type the tmux command and press enter, or press the keys (ctrl+b, let go, then the key). then you see what it does. no clock: shift + enter shows the answer. the units go from sessions to scripting your workspace.',
    opts: [
      { k: 'set', vals: () => setVals('tmux')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show answer' },
    ],
  },
  c: {
    label: 'C',
    hint: 'you get a task, you type the line of C and press enter. then you see what it does and what each part means. no clock: shift + enter shows the answer. the units go from hello world to pointers, memory and the build.',
    opts: [
      { k: 'set', vals: () => setVals('c')(), fmt: v => setFmt(v) },
      { k: 'count', vals: [10, 20, 30] },
      { k: 'show', toggle: true, label: 'show answer' },
    ],
  },
};
const DEFAULTS = {
  mode: 'time',
  time: { seconds: 30, wordset: '200', punct: false, numbers: false, pace: 'off' },
  words: { count: 25, wordset: '200', punct: false, numbers: false, pace: 'off' },
  code: { lang: 'python', snippets: 1 },
  ngram: { kind: 'bigrams', top: 100, count: 50 },
  ahead: { level: 'auto', count: 50, wordset: '200' },
  train: { kind: 'adaptive', count: 50, strict: false },
  nvim: { set: 'path', count: 20, show: false },
  c: { set: 'path', count: 10, show: false },
  linux: { set: 'path', count: 20, show: false },
  git: { set: 'path', count: 20, show: false },
  tmux: { set: 'path', count: 20, show: false },
  net: { set: 'path', count: 20, show: false },
  lesson: { deck: 'nvim', kind: 'auto', unit: null, size: 'normal', ids: null, mission: null },
  death: {},
  ascent: {},
  chase: { wpm: 60, secs: 60, wordset: '200', punct: false, numbers: false },
  lastMode: 'time',
};
// the app had another name before: take the settings of this browser along once
try {
  const OLD = 'type' + 'ahead.';
  for (const k of Object.keys(localStorage)) {
    const now = 'lumen.' + k.slice(OLD.length);
    if (k.startsWith(OLD) && localStorage.getItem(now) == null) localStorage.setItem(now, localStorage.getItem(k));
  }
} catch (e) { /* no storage: nothing to take along */ }

let cfg = JSON.parse(JSON.stringify(DEFAULTS));

function loadCfg() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('lumen.cfg')); } catch (e) { /* ignore */ }
  if (saved && typeof saved === 'object') {
    if (MODES[saved.mode]) cfg.mode = saved.mode;
    if (MODES[saved.lastMode] && !MODES[saved.lastMode].arcade) cfg.lastMode = saved.lastMode;
    for (const m in MODES) if (saved[m] && typeof saved[m] === 'object') Object.assign(cfg[m], saved[m]);
  }
  // drop anything that is not a valid choice any more
  for (const m in MODES) {
    for (const o of MODES[m].opts) {
      if (o.toggle) { cfg[m][o.k] = !!cfg[m][o.k]; continue; }
      const vals = typeof o.vals === 'function' ? o.vals() : o.vals;
      if (!vals.includes(cfg[m][o.k])) cfg[m][o.k] = DEFAULTS[m][o.k];
    }
  }
  cfg.lesson.unit = null;
  if (MODES[cfg.mode].arcade) cfg.mode = cfg.lastMode;   // games are started from the arcade page
}
function saveCfg() {
  try { localStorage.setItem('lumen.cfg', JSON.stringify(cfg)); } catch (e) { /* ignore */ }
}
