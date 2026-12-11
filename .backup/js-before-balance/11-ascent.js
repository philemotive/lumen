// typeahead: ascent
'use strict';

/* ------------------------------------------------------------------ ascent: a climb built from what you practise */
// every row has two platforms. type the word on one to hop onto it (one row up). a platform
// with a spring carries a command you have met in the nvim or linux decks: press its keys
// and the spring throws you two rows up. the lava below gets faster the higher you are.
const ASC = { W: 920, H: 520, GAP: 108, PW: 340, PH: 66, FEET: 330, LEAD: 1.7, SURGE: 34 };
let A = null;
function ascStop() {
  if (!A) return;
  cancelAnimationFrame(A.raf);
  clearTimeout(A.endT);
  document.body.classList.remove('running');
  A = null;
}
function ascColors() {
  const cs = getComputedStyle(document.body), g = k => cs.getPropertyValue(k).trim();
  return {
    bg: g('--bg3'), bg2: g('--bg2'), line: g('--line'), line2: g('--line2'), dim: g('--dim'), mid: g('--mid'), text: g('--text'),
    accent: g('--accent'), warn: g('--warn'), err: g('--err'), glow: !['paper', 'w126'].includes(document.body.dataset.theme),
  };
}
function rgba(hex, a) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.replace(/./g, x => x + x);
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
// words: your weak ones first. commands: everything you have met, the shaky ones more often
function ascPool() {
  const ok = w => /^[a-z]{3,9}$/.test(w);
  const cmds = [];
  for (const name in DECKS) {
    for (const c of DECKS[name].cards) {
      const v = srsOf(c);
      if (!v || c.desc.length > 46) continue;
      if (c.raw ? c.keys.length > 18 : c.ctx !== 'normal' || c.tokens.length > 5 || c.tokens.some(t => t.length > 1)) continue;
      cmds.push({ card: c, w: 8 - Math.min(7, v[0]) });
    }
  }
  return { weak: (weakPool() || []).filter(ok), base: D.words.slice(0, 300).filter(ok), cmds, recentW: [], recentC: [] };
}
function ascWord() {
  const P = A.pool;
  let w = '';
  for (let guard = 0; guard < 40; guard++) {
    w = pick(P.weak.length >= 6 && Math.random() < 0.55 ? P.weak : P.base);
    if (!P.recentW.includes(w)) break;
  }
  P.recentW.push(w);
  if (P.recentW.length > 14) P.recentW.shift();
  return { spring: false, label: w, seqs: [[...w]] };
}
function ascCmd() {
  const P = A.pool, list = P.cmds.filter(x => !P.recentC.includes(x.card.id)), src = list.length ? list : P.cmds;
  let r = Math.random() * src.reduce((s, x) => s + x.w, 0), hit = src[0];
  for (const x of src) { r -= x.w; if (r <= 0) { hit = x; break; } }
  P.recentC.push(hit.card.id);
  if (P.recentC.length > Math.min(8, P.cmds.length - 1)) P.recentC.shift();
  const c = vary(hit.card), cut = t => (c.raw ? t.slice(0, -1) : t);   // shell commands jump without enter
  const plain = t => t.length > 0 && t.every(x => x.length === 1 || x === '<Space>');
  return { spring: true, card: c, label: c.desc, seqs: [cut(c.tokens)].concat(c.alts.map(cut).filter(plain)) };
}
const ascPrefix = (a, b) => a.length <= b.length && a.every((t, i) => t === b[i]);
const ascClash = (p, q) => p.seqs.some(a => q.seqs.some(b => ascPrefix(a, b) || ascPrefix(b, a)));
function ascRow(k) {
  const P = A.pool, prev = A.rows[k - 1];
  // no two spring rows in a row: a spring always lands you on a plain row
  const spring = k >= 2 && P.cmds.length >= 3 && !(prev && prev.some(p => p.spring)) && Math.random() < 0.55 ? rand(2) : -1;
  const row = [];
  for (let side = 0; side < 2; side++) {
    let p, guard = 0;
    do { p = side === spring ? ascCmd() : ascWord(); } while (row[0] && ascClash(row[0], p) && ++guard < 20);
    p.side = side;
    p.x = side ? ASC.W - ASC.PW - 40 - rand(56) : 40 + rand(56);
    row.push(p);
  }
  return row;
}

function newAscent() {
  ascStop();
  const cv = $('#asc-canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = ASC.W * dpr;
  cv.height = ASC.H * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  A = {
    ctx, col: ascColors(), pool: null, rows: [], row: 0, at: null, buf: [], started: false, over: false, t0: 0, tEnd: 0, last: 0,
    lava: ASC.FEET - ASC.H + 26, cam: 0, keys: 0, okKeys: 0, errs: 0, jumps: 0, cmds: 0, offered: 0, skipped: [], clean: 0, shields: 0,
    anim: null, vis: null, parts: [], flash: 0, shake: 0, hudT: 0, raf: 0, endT: 0,
    best: Math.max(0, ...DB.results.filter(r => r.mode === 'ascent').map(r => r.score || 0)),
    calm: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  };
  A.pool = ascPool();
  A.rows[0] = [{ side: 0, x: (ASC.W - ASC.PW) / 2, start: true, spring: false, label: '', seqs: [] }];
  A.at = A.rows[0][0];
  for (let k = 1; k <= 6; k++) A.rows[k] = ascRow(k);
  A.vis = { x: A.at.x + ASC.PW / 2, h: 0 };
  ascHud();
  $('#asc-help').textContent = 'Type the word on a platform to hop onto it. A platform with a spring carries a command: press its keys and you jump two rows. '
    + 'Backspace clears what you typed. A wrong key makes the lava surge; 8 clean jumps in a row earn a shield.'
    + (A.pool.cmds.length >= 3 ? '' : ' Springs appear once you have met a few commands in the nvim or linux decks.');
  const run = A;
  const loop = now => { if (A !== run) return; ascFrame(now); A.raf = requestAnimationFrame(loop); };
  A.raf = requestAnimationFrame(loop);
}
function ascHud() {
  const hud = $('#asc-hud');
  hud.innerHTML = '';
  const item = (value, label, cls) => {
    const d = el('div', cls || '');
    d.appendChild(el('b', '', value));
    d.appendChild(document.createTextNode(label));
    hud.appendChild(d);
  };
  item(A.row + ' m', 'height');
  item(A.best + ' m', 'your best');
  item(Math.max(0, (A.row * ASC.GAP - A.lava) / ASC.GAP).toFixed(1) + ' m', 'above the lava');
  item(String(A.cmds), A.cmds === 1 ? 'command used' : 'commands used');
  item(A.shields ? '●'.repeat(A.shields) : '–', A.shields === 1 ? 'shield' : 'shields', 'shield');
}

const ascEq = (want, got) => want === got || (got === 'Dead' && DEAD_OK.includes(want));
const ascFits = (seq, buf) => seq.length >= buf.length && buf.every((t, i) => ascEq(seq[i], t));
function ascKey(e) {
  if (!A || A.over) return;
  const tok = keyToken(e);
  if (!tok || tok.startsWith('<C-')) return;
  e.preventDefault();
  if (tok === '<Esc>') { goType(); return; }
  if (tok === '<BS>') { A.buf = []; return; }
  if (!A.buf.length && (tok === '<Space>' || tok === '<CR>')) return;   // ending a word with space is a habit, not a mistake
  const now = performance.now();
  const next = A.buf.concat(tok), row = A.rows[A.row + 1];
  const live = row.filter(p => p.seqs.some(s => ascFits(s, next)));
  if (!live.length) {
    if (!A.started) return;                 // nothing counts before the first right key
    A.keys++; A.errs++; A.clean = 0; A.flash = 1; A.shake = 1;
    if (A.shields > 0) A.shields--; else A.lava += ASC.SURGE;
    ascHud();
    return;
  }
  if (!A.started) { A.started = true; A.t0 = now; document.body.classList.add('running'); }
  A.keys++; A.okKeys++;
  A.buf = next;
  const done = live.find(p => p.seqs.some(s => s.length === next.length && ascFits(s, next)));
  if (done) ascJump(done, now);
}
function ascJump(p, now) {
  const { GAP, PW } = ASC, from = A.row;
  const sp = A.rows[from + 1].find(x => x.spring);
  if (sp) { A.offered++; if (p !== sp) A.skipped.push(sp.card); }
  A.jumps++; A.clean++;
  let to = from + 1, target = p;
  const legs = [{ x1: p.x + PW / 2, h1: to * GAP, dur: 170, arc: 40, spring: p.spring }];
  if (p.spring) {
    A.cmds++;
    to = from + 2;
    target = A.rows[to][p.side];
    legs.push({ x1: target.x + PW / 2, h1: to * GAP, dur: 300, arc: 78, spring: false });
  }
  A.row = to; A.at = target; A.buf = [];
  while (A.rows.length <= A.row + 6) A.rows.push(ascRow(A.rows.length));
  if (A.clean % 8 === 0 && A.shields < 2) A.shields++;
  A.anim = { legs, i: 0, t0: now, x0: A.vis.x, h0: A.vis.h };
  ascHud();
}
function ascBurst(x, h, warn) {
  if (A.calm) return;
  for (let i = 0; i < 9; i++) A.parts.push({ x, h, vx: (Math.random() - 0.5) * 260, vh: 40 + Math.random() * 150, life: 0.45, warn });
}
function ascOver(now) {
  A.over = true; A.tEnd = now; A.flash = 1;
  document.body.classList.remove('running');
  const run = A;
  A.endT = setTimeout(() => { if (A === run) finishAscent(); }, 900);
}
function ascFrame(now) {
  const { GAP } = ASC, dt = Math.min(0.05, A.last ? (now - A.last) / 1000 : 0);
  A.last = now;
  if (A.started && !A.over) {
    A.lava += (44 + 1.25 * A.row) * dt;
    // it never falls far behind: at most to the bottom edge of the screen. it closes in at the
    // speed of the camera, so on screen it holds still instead of jumping
    const floor = (A.row - ASC.LEAD) * GAP;
    if (A.lava < floor) A.lava += (floor - A.lava) * (1 - Math.exp(-dt * 9));
    if (A.lava >= A.row * GAP) ascOver(now);
  } else if (A.over) A.lava += 240 * dt;
  A.cam += (A.row * GAP - A.cam) * (1 - Math.exp(-dt * 9));
  if (A.anim) {
    const an = A.anim, leg = an.legs[an.i], t = Math.min(1, (now - an.t0) / leg.dur);
    A.vis.x = an.x0 + (leg.x1 - an.x0) * t;
    A.vis.h = an.h0 + (leg.h1 - an.h0) * t + leg.arc * 4 * t * (1 - t);
    if (t >= 1) {
      ascBurst(leg.x1, leg.h1, leg.spring);
      an.i++; an.t0 = now; an.x0 = leg.x1; an.h0 = leg.h1;
      if (an.i >= an.legs.length) { A.anim = null; A.vis.x = leg.x1; A.vis.h = leg.h1; }
    }
  }
  A.flash = Math.max(0, A.flash - dt * 3);
  A.shake = Math.max(0, A.shake - dt * 4.5);
  for (const p of A.parts) { p.life -= dt; p.x += p.vx * dt; p.h += p.vh * dt; p.vh -= 620 * dt; }
  A.parts = A.parts.filter(p => p.life > 0);
  ascDraw(now);
  if (now - A.hudT > 120) { A.hudT = now; ascHud(); }
}

const ASC_SANS = '"Red Hat Text", system-ui, sans-serif', ASC_MONO = '"Red Hat Mono", ui-monospace, Menlo, monospace';
function ascRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function ascWrap(c, text, max) {
  const lines = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (cur && c.measureText(t).width > max) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].replace(/.{2}$/, '') + '…'; }
  return lines;
}
function ascPlatform(p, k, y) {
  const c = A.ctx, K = A.col, { PW, PH } = ASC;
  const next = k === A.row + 1 && !A.over, past = k <= A.row, n = A.buf.length;
  const seq = next && n ? p.seqs.find(s => ascFits(s, A.buf)) : null;
  c.globalAlpha = past ? (p === A.at ? 0.95 : 0.3) : next ? 1 : 0.6;
  ascRect(c, p.x, y, PW, PH, 11);
  c.fillStyle = K.bg2;
  c.fill();
  c.lineWidth = seq ? 2 : 1.25;
  c.strokeStyle = seq ? K.accent : K.line2;
  if (seq && K.glow) { c.shadowColor = K.accent; c.shadowBlur = 14; }
  c.stroke();
  c.shadowBlur = 0;
  c.textBaseline = 'alphabetic';
  if (p.spring) {
    // the spring sits on the platform
    const sx = p.x + PW - 40;
    c.strokeStyle = K.warn; c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(sx - 12, y - 1);
    for (let i = 1; i <= 4; i++) c.lineTo(sx + (i % 2 ? 12 : -12), y - 1 - i * 3);
    c.stroke();
    c.beginPath(); c.moveTo(sx - 15, y - 15); c.lineTo(sx + 15, y - 15); c.stroke();
    c.font = '600 11.5px ' + ASC_SANS;
    c.textAlign = 'left';
    c.fillStyle = K.warn;
    c.fillText(p.card.deck + ' command, 2 rows up', p.x + 16, y + 19);
    if (seq) {
      c.font = '500 14px ' + ASC_MONO;
      c.textAlign = 'right';
      c.fillStyle = K.accent;
      c.fillText(A.buf.map((t, i) => (seq[i] === '<Space>' ? ' ' : seq[i])).join(p.card.raw ? '' : ' ') + ' ▏', p.x + PW - 62, y + 19);
    }
    c.font = '500 15px ' + ASC_SANS;
    c.textAlign = 'left';
    c.fillStyle = next ? K.text : K.mid;
    ascWrap(c, p.label, PW - 32).forEach((line, i) => c.fillText(line, p.x + 16, y + 39 + i * 18));
  } else if (!p.start) {
    c.font = '500 24px ' + ASC_MONO;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const w = c.measureText(p.label).width, x0 = p.x + (PW - w) / 2, typed = seq ? p.label.slice(0, n) : '';
    c.fillStyle = K.accent;
    c.fillText(typed, x0, y + PH / 2 + 1);
    c.fillStyle = next ? K.text : past ? K.dim : K.mid;
    c.fillText(p.label.slice(typed.length), x0 + c.measureText(typed).width, y + PH / 2 + 1);
  }
  c.globalAlpha = 1;
}
function ascDraw(now) {
  const c = A.ctx, K = A.col, { W, H, GAP, PH, FEET } = ASC;
  const sy = h => FEET - (h - A.cam);
  c.save();
  c.fillStyle = K.bg;
  c.fillRect(0, 0, W, H);
  if (A.shake > 0 && !A.calm) c.translate((Math.random() - 0.5) * 7 * A.shake, (Math.random() - 0.5) * 5 * A.shake);
  const kLo = Math.max(0, Math.floor((A.cam - (H - FEET)) / GAP) - 1), kHi = Math.ceil((A.cam + FEET) / GAP) + 1;

  // height marks every row, labelled every 5 m
  c.lineWidth = 1;
  c.font = '500 11px ' + ASC_SANS;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  for (let k = kLo; k <= kHi; k++) {
    const y = Math.round(sy(k * GAP)) + 0.5;
    c.strokeStyle = K.line;
    c.setLineDash(k % 5 ? [2, 8] : []);
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    if (k > 0 && k % 5 === 0) { c.fillStyle = K.dim; c.fillText(k + ' m', 10, y - 6); }
  }
  // the height to beat
  if (A.best > 0) {
    const y = Math.round(sy(A.best * GAP)) + 0.5;
    if (y > -10 && y < H + 10) {
      c.strokeStyle = K.warn; c.globalAlpha = 0.7; c.setLineDash([10, 6]);
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      c.globalAlpha = 1; c.fillStyle = K.mid; c.textAlign = 'right';
      c.fillText('your best, ' + A.best + ' m', W - 10, y - 6);
    }
  }
  c.setLineDash([]);

  for (let k = kLo; k <= kHi; k++) if (A.rows[k]) for (const p of A.rows[k]) ascPlatform(p, k, sy(k * GAP));

  for (const p of A.parts) {
    c.globalAlpha = Math.max(0, p.life / 0.45);
    c.fillStyle = p.warn ? K.warn : K.accent;
    c.fillRect(p.x - 1.5, sy(p.h) - 1.5, 3, 3);
  }
  c.globalAlpha = 1;

  // you: the caret from the logo, with eyes
  const px = A.vis.x, py = sy(A.vis.h);
  if (K.glow) { c.shadowColor = K.accent; c.shadowBlur = 18; }
  c.fillStyle = K.accent;
  ascRect(c, px - 13, py - 27, 26, 26, 6);
  c.fill();
  c.shadowBlur = 0;
  c.fillStyle = K.bg;
  c.fillRect(px - 7, py - 20, 4, 7);
  c.fillRect(px + 3, py - 20, 4, 7);

  if (!A.started) {
    c.font = '500 15px ' + ASC_SANS;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = K.mid;
    c.fillText('type one of the two words above to start climbing', W / 2, FEET + PH + 34);
  }

  // lava
  const ly = sy(A.lava);
  if (ly < H + 14) {
    const t = A.calm ? 0 : now;
    const wave = x => ly + Math.sin(x * 0.021 + t * 0.0032) * 5 + Math.sin(x * 0.047 - t * 0.0021) * 3;
    const g = c.createLinearGradient(0, ly - 8, 0, Math.max(ly + 60, H));
    g.addColorStop(0, rgba(K.err, 0.9));
    g.addColorStop(1, rgba(K.err, 0.3));
    c.beginPath();
    c.moveTo(0, H + 20);
    for (let x = 0; x <= W; x += 16) c.lineTo(x, wave(x));
    c.lineTo(W, H + 20);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.beginPath();
    for (let x = 0; x <= W; x += 16) c[x ? 'lineTo' : 'moveTo'](x, wave(x));
    c.strokeStyle = K.err; c.lineWidth = 2;
    if (K.glow) { c.shadowColor = K.err; c.shadowBlur = 16; }
    c.stroke();
    c.shadowBlur = 0;
  }
  if (A.flash > 0) { c.fillStyle = rgba(K.err, 0.16 * A.flash); c.fillRect(-10, -10, W + 20, H + 20); }
  c.restore();
}

function finishAscent() {
  const a = A;
  if (!a) return;
  if (a.row < 1) { toast('run too short: not saved'); newTest(); return; }
  const dur = Math.max(0.2, (a.tEnd - a.t0) / 1000);
  const result = {
    ts: Date.now(), mode: 'ascent', sub: 'climb', unit: 'm',
    wpm: a.row, raw: r2(a.okKeys / 5 / (dur / 60)), acc: r2((a.okKeys / Math.max(1, a.keys)) * 100), duration: r1(dur),
    chars: [a.jumps, a.jumps, 0, 0], score: a.row, cmds: a.cmds, offered: a.offered, keystrokes: a.keys, errors: a.errs,
    xp: a.row + a.cmds * 4,
  };
  const same = DB.results.filter(r => r.mode === 'ascent');
  const cmp = { n: same.length, best: Math.max(0, ...same.map(r => r.wpm)), avg: mean(same.slice(-10).map(r => r.wpm)) };
  award(result);
  DB.results.push(result);
  postResult(result, {});
  const seen = new Set();
  showResult(result, [], cmp, { ascent: { cmds: a.cmds, offered: a.offered, skipped: a.skipped.filter(c => !seen.has(c.id) && seen.add(c.id)).slice(0, 5) } });
}
