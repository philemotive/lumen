// typeahead: a small vim, just enough to replay the nvim cards on their examples. an example question
// ("it did this to your text: which card?") is only fair when exactly one card in the hand turns the
// "before" into the "after". so every card is run on the before text here:
//  - a card is only asked as an example when this vim reproduces its own example exactly,
//  - no other card that gives the same result may be in the hand (and none we cannot calculate),
//  - a written answer counts when its keys give the same result.
// whatever depends on something you cannot see (undo history, the last change, a register, the last
// search, a macro, the language server, the window size) is "unknown" (null) and never decides anything.
'use strict';

const VS_SW = 4;   // the examples are drawn with an indent of 4
function vsParse(text) {
  const L = [], marks = [];
  let cur = null, mode = 'n';
  String(text).split('\n').forEach((ln, r) => {
    let out = '';
    for (const ch of ln) {
      if (ch === '§') { cur = { r, c: out.length }; mode = 'n'; }
      else if (ch === '¦') { cur = { r, c: out.length }; mode = 'i'; }
      else if (ch === '«' || ch === '»') marks.push({ ch, r, c: out.length });
      else out += ch;
    }
    L.push(out);
  });
  let sel = null;
  if (marks.length) {
    const op = marks.filter(m => m.ch === '«'), cl = marks.filter(m => m.ch === '»');
    if (!op.length || op.length !== cl.length) return null;
    const full = op.every(m => m.c === 0) && cl.every(m => m.c === L[m.r].length);
    const last = cl[cl.length - 1];
    sel = { kind: full ? 'V' : 'v', a: { r: op[0].r, c: op[0].c }, b: { r: last.r, c: Math.max(0, last.c - 1) } };
    if (!cur) cur = { r: sel.b.r, c: sel.b.c };
  }
  if (!cur) cur = { r: 0, c: 0 };
  return { L, r: cur.r, c: cur.c, mode, sel, regs: {}, lastF: null, lastS: null, marks: {} };
}
const vsOrder = (a, b) => (a.r < b.r || (a.r === b.r && a.c <= b.c) ? [a, b] : [b, a]);
function vsRender(S) {
  if (S.sel) {
    const [s, e] = vsOrder(S.sel.a, S.sel.b);
    return S.L.map((ln, i) => {
      if (i < s.r || i > e.r) return ln;
      if (S.sel.kind === 'V') return '«' + ln + '»';
      const from = i === s.r ? s.c : 0, to = i === e.r ? e.c + 1 : ln.length;
      return ln.slice(0, from) + '«' + ln.slice(from, to) + '»' + ln.slice(to);
    }).join('\n');
  }
  const L = S.L.slice(), ln = L[S.r] || '';
  L[S.r] = ln.slice(0, S.c) + (S.mode === 'i' ? '¦' : '§') + ln.slice(S.c);
  return L.join('\n');
}

/* ------------------------------------------------------------------ positions in the whole text */
const vsText = S => S.L.join('\n');
function vsIdx(S, r, c) { let i = 0; for (let k = 0; k < r; k++) i += S.L[k].length + 1; return i + c; }
function vsPos(S, i) { let r = 0; while (r < S.L.length - 1 && i > S.L[r].length) { i -= S.L[r].length + 1; r++; } return { r, c: i }; }
const vsCls = (ch, big) => (ch === undefined || ch === '\n' ? -1 : /\s/.test(ch) ? 0 : big ? 1 : /\w/.test(ch) ? 1 : 2);
const vsFnb = s => { const m = /\S/.exec(s); return m ? m.index : Math.max(0, s.length - 1 < 0 ? 0 : s.length); };
const vsFirstNb = s => { const m = /\S/.exec(s); return m ? m.index : 0; };
function vsClamp(S) {
  S.r = Math.max(0, Math.min(S.L.length - 1, S.r));
  const n = S.L[S.r].length;
  S.c = S.mode === 'i' ? Math.max(0, Math.min(n, S.c)) : Math.max(0, Math.min(Math.max(0, n - 1), S.c));
}
const vsEmptyLine = (t, j) => (j === 0 || t[j - 1] === '\n') && (j >= t.length || t[j] === '\n');

/* ------------------------------------------------------------------ motions: { i, type } or null */
function vsW(t, i, big, n) {
  for (let k = 0; k < n; k++) {
    let j = i;
    const cl = vsCls(t[j], big);
    if (cl > 0) while (j < t.length && vsCls(t[j], big) === cl) j++;
    while (j < t.length) {
      if (t[j] === '\n') { j++; if (vsEmptyLine(t, j)) break; continue; }
      if (vsCls(t[j], big) === 0) { j++; continue; }
      break;
    }
    if (j >= t.length) { i = t.length; break; }
    i = j;
  }
  return i;
}
function vsE(t, i, big, n) {
  for (let k = 0; k < n; k++) {
    let j = i + 1;
    while (j < t.length && vsCls(t[j], big) <= 0) j++;
    if (j >= t.length) return Math.max(0, t.length - 1);
    const cl = vsCls(t[j], big);
    while (j + 1 < t.length && vsCls(t[j + 1], big) === cl) j++;
    i = j;
  }
  return i;
}
function vsB(t, i, big, n) {
  for (let k = 0; k < n; k++) {
    let j = i - 1;
    while (j > 0 && vsCls(t[j], big) <= 0 && !vsEmptyLine(t, j)) j--;
    if (j <= 0) { i = 0; continue; }
    if (vsEmptyLine(t, j)) { i = j; continue; }
    const cl = vsCls(t[j], big);
    while (j > 0 && vsCls(t[j - 1], big) === cl) j--;
    i = j;
  }
  return i;
}
function vsGe(t, i, big, n) {
  for (let k = 0; k < n; k++) {
    let j = i;
    const cl = vsCls(t[j], big);
    if (cl > 0) while (j >= 0 && vsCls(t[j], big) === cl) j--;
    while (j >= 0 && vsCls(t[j], big) <= 0 && !vsEmptyLine(t, j)) j--;
    i = Math.max(0, j);
  }
  return i;
}
const VS_PAIR = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' };
function vsMatch(t, i) {
  const o = t[i], cl = VS_PAIR[o], fwd = '([{'.includes(o);
  let d = 0;
  for (let j = i; fwd ? j < t.length : j >= 0; j += fwd ? 1 : -1) { if (t[j] === o) d++; else if (t[j] === cl) { d--; if (!d) return j; } }
  return -1;
}
function vsSearch(t, pat, from, back) {
  if (!pat) return -1;
  if (!back) { let j = t.indexOf(pat, from + 1); if (j < 0) j = t.indexOf(pat); return j; }
  let j = from - 1 >= 0 ? t.lastIndexOf(pat, from - 1) : -1;
  if (j < 0) j = t.lastIndexOf(pat);
  return j;
}
function vsWordSearch(t, i, back) {
  let s = i;
  while (s < t.length && t[s] !== '\n' && !/\w/.test(t[s])) s++;
  if (!/\w/.test(t[s] || '')) return -1;
  while (s > 0 && /\w/.test(t[s - 1])) s--;
  let e = s; while (e < t.length && /\w/.test(t[e])) e++;
  const w = t.slice(s, e), re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'), hits = [];
  let m; while ((m = re.exec(t))) hits.push(m.index);
  if (hits.length < 2) return s;
  if (!back) return hits.find(h => h > s) ?? hits[0];
  return [...hits].reverse().find(h => h < s) ?? hits[hits.length - 1];
}
// one motion at the start of keys k (index p). returns { i, type, n } with n = tokens used, or null
function vsMotion(S, K, p, cnt) {
  const t = vsText(S), i = vsIdx(S, S.r, S.c), k = K[p], n1 = cnt || 1, line = S.L[S.r];
  const at = (r, c) => vsIdx(S, r, c);
  switch (k) {
    case 'h': return { i: at(S.r, Math.max(0, S.c - n1)), type: 'excl', n: 1 };
    case 'l': return { i: at(S.r, Math.min(line.length, S.c + n1)), type: 'excl', n: 1, l: true };
    case 'j': case '+': { const r = Math.min(S.L.length - 1, S.r + n1); return { i: at(r, Math.min(S.c, Math.max(0, S.L[r].length - 1))), type: 'line', n: 1, r }; }
    case 'k': case '-': { const r = Math.max(0, S.r - n1); return { i: at(r, Math.min(S.c, Math.max(0, S.L[r].length - 1))), type: 'line', n: 1, r }; }
    case 'w': case 'W': return { i: vsW(t, i, k === 'W', n1), type: 'excl', n: 1, word: true };
    case 'e': case 'E': return { i: vsE(t, i, k === 'E', n1), type: 'incl', n: 1 };
    case 'b': case 'B': return { i: vsB(t, i, k === 'B', n1), type: 'excl', n: 1 };
    case '0': return { i: at(S.r, 0), type: 'excl', n: 1 };
    case '^': return { i: at(S.r, vsFirstNb(line)), type: 'excl', n: 1 };
    case '$': { const r = Math.min(S.L.length - 1, S.r + n1 - 1); return { i: at(r, Math.max(0, S.L[r].length - 1)), type: 'incl', n: 1, eol: true }; }
    case 'G': { const r = cnt ? Math.min(S.L.length, cnt) - 1 : S.L.length - 1; return { i: at(r, vsFirstNb(S.L[r])), type: 'line', n: 1, r }; }
    case '%': { let s = S.c; while (s < line.length && !'()[]{}'.includes(line[s])) s++; if (s >= line.length) return null; const j = vsMatch(t, at(S.r, s)); return j < 0 ? null : { i: j, type: 'incl', n: 1 }; }
    case '{': case '}': {
      let r = S.r;
      for (let q = 0; q < n1; q++) {
        if (k === '}') { while (r < S.L.length - 1 && S.L[r] === '') r++; while (r < S.L.length - 1 && S.L[r] !== '') r++; }
        else { while (r > 0 && S.L[r] === '') r--; while (r > 0 && S.L[r] !== '') r--; }
      }
      const end = k === '}' && r === S.L.length - 1 && S.L[r] !== '';
      return { i: at(r, end ? Math.max(0, S.L[r].length - 1) : 0), type: 'excl', n: 1 };
    }
    case '*': case '#': { const j = vsWordSearch(t, i, k === '#'); return j < 0 ? null : { i: j, type: 'excl', n: 1 }; }
    case 'f': case 't': case 'F': case 'T': case ';': case ',': {
      let kind = k, ch = K[p + 1], used = 2;
      if (k === ';' || k === ',') { if (!S.lastF) return null; kind = S.lastF.k; ch = S.lastF.ch; used = 1; if (k === ',') kind = { f: 'F', F: 'f', t: 'T', T: 't' }[kind]; }
      if (!ch || ch.length !== 1) return null;
      let c = S.c;
      for (let q = 0; q < n1; q++) {
        if (kind === 'f' || kind === 't') { let j = line.indexOf(ch, c + 1 + (kind === 't' && (k === ';' || k === ',' || q > 0) ? 1 : 0)); if (j < 0) return null; c = kind === 't' ? j - 1 : j; }
        else { let j = line.lastIndexOf(ch, c - 1 - (kind === 'T' && (k === ';' || k === ',' || q > 0) ? 1 : 0)); if (j < 0) return null; c = kind === 'T' ? j + 1 : j; }
      }
      if (k !== ';' && k !== ',') S.lastF = { k, ch };
      return { i: at(S.r, c), type: kind === 'f' || kind === 't' ? 'incl' : 'excl', n: used };
    }
    case 'n': case 'N': { if (!S.lastS) return null; const j = vsSearch(t, S.lastS.pat, i, S.lastS.back !== (k === 'N')); return j < 0 ? null : { i: j, type: 'excl', n: 1 }; }
    case '/': case '?': {
      let q = p + 1, pat = '';
      while (q < K.length && K[q] !== '<CR>') { if (K[q].length !== 1) return null; pat += K[q]; q++; }
      const j = vsSearch(t, pat, i, k === '?');
      if (j < 0) return null;
      S.lastS = { pat, back: k === '?' };
      return { i: j, type: 'excl', n: q - p + 1 };
    }
    case 'g': {
      const k2 = K[p + 1];
      if (k2 === 'g') { const r = cnt ? Math.min(S.L.length, cnt) - 1 : 0; return { i: at(r, vsFirstNb(S.L[r])), type: 'line', n: 2, r }; }
      if (k2 === 'e' || k2 === 'E') return { i: vsGe(t, i, k2 === 'E', n1), type: 'incl', n: 2 };
      if (k2 === '_') { const r = Math.min(S.L.length - 1, S.r + n1 - 1), s = S.L[r].replace(/\s+$/, ''); return { i: at(r, Math.max(0, s.length - 1)), type: 'incl', n: 2 }; }
      return null;
    }
    default: return null;
  }
}

/* ------------------------------------------------------------------ text objects: [start, end) */
function vsObject(S, K, p) {
  const kind = K[p], o = K[p + 1], t = vsText(S), i = vsIdx(S, S.r, S.c);
  if (kind !== 'i' && kind !== 'a') return null;
  const inner = kind === 'i';
  if (o === 'w' || o === 'W') {
    const big = o === 'W', cl = vsCls(t[i], big);
    if (cl < 0) return null;
    let s = i, e = i + 1;
    while (s > 0 && vsCls(t[s - 1], big) === cl) s--;
    while (e < t.length && vsCls(t[e], big) === cl) e++;
    if (!inner) {
      if (cl > 0) { let e2 = e; while (e2 < t.length && vsCls(t[e2], big) === 0) e2++; if (e2 > e) e = e2; else while (s > 0 && vsCls(t[s - 1], big) === 0) s--; }
      else { const c2 = vsCls(t[e], big); while (e < t.length && c2 > 0 && vsCls(t[e], big) === c2) e++; }
    }
    return { s, e, type: 'char' };
  }
  const br = { '(': '(', ')': '(', b: '(', '[': '[', ']': '[', '{': '{', '}': '{', B: '{', '<': '<', '>': '<' }[o];
  if (br) {
    const cl = VS_PAIR[br] || '>';
    let d = 0, s = -1;
    for (let j = t[i] === cl ? i - 1 : i; j >= 0; j--) { if (t[j] === cl && j !== i) d++; else if (t[j] === br) { if (!d) { s = j; break; } d--; } }
    if (s < 0) return null;
    const e = br === '<' ? t.indexOf('>', s) : vsMatch(t, s);
    if (e < 0 || e < i) return null;
    if (!inner) return { s, e: e + 1, type: 'char' };
    let a = s + 1, z = e;
    // a block on its own lines: the inner part is the lines between
    if (t[a] === '\n' && (z === 0 || /^\s*$/.test(t.slice(t.lastIndexOf('\n', z - 1) + 1, z)))) { a++; z = t.lastIndexOf('\n', z - 1) + 1; return { s: a, e: z, type: 'line' }; }
    return { s: a, e: z, type: 'char' };
  }
  if (o === '"' || o === "'" || o === '`') {
    const line = S.L[S.r], qs = [];
    for (let j = 0; j < line.length; j++) if (line[j] === o && line[j - 1] !== '\\') qs.push(j);
    let a = -1, z = -1;
    for (let q = 0; q + 1 < qs.length; q += 2) if (S.c >= qs[q] && S.c <= qs[q + 1]) { a = qs[q]; z = qs[q + 1]; }
    if (a < 0) { const nx = qs.findIndex((x, q) => q % 2 === 0 && x > S.c); if (nx < 0 || nx + 1 >= qs.length) return null; a = qs[nx]; z = qs[nx + 1]; }
    const base = vsIdx(S, S.r, 0);
    if (inner) return { s: base + a + 1, e: base + z, type: 'char' };
    let e = z + 1; while (e < line.length && /\s/.test(line[e])) e++;
    let s = a; if (e === z + 1) while (s > 0 && /\s/.test(line[s - 1])) s--;
    return { s: base + s, e: base + e, type: 'char' };
  }
  if (o === 't') {
    const re = /<(\/?)([\w-]+)[^>]*>/g, tags = [];
    let m; while ((m = re.exec(t))) tags.push({ close: !!m[1], name: m[2], s: m.index, e: m.index + m[0].length });
    let best = null;
    for (let a = 0; a < tags.length; a++) {
      if (tags[a].close) continue;
      let d = 0;
      for (let b = a + 1; b < tags.length; b++) { if (tags[b].name !== tags[a].name) continue; if (!tags[b].close) d++; else if (d) d--; else { if (tags[a].s <= i && i < tags[b].e && (!best || tags[a].s >= best.a.s)) best = { a: tags[a], b: tags[b] }; break; } }
    }
    if (!best) return null;
    return inner ? { s: best.a.e, e: best.b.s, type: 'char' } : { s: best.a.s, e: best.b.e, type: 'char' };
  }
  if (o === 'p') {
    const blank = r => S.L[r].trim() === '', b0 = blank(S.r);
    let a = S.r, z = S.r;
    while (a > 0 && blank(a - 1) === b0) a--;
    while (z < S.L.length - 1 && blank(z + 1) === b0) z++;
    if (!inner) { while (z < S.L.length - 1 && blank(z + 1) !== b0) z++; }
    return { r0: a, r1: z, type: 'rows' };
  }
  if (o === 's') {
    const line = S.L[S.r], base = vsIdx(S, S.r, 0), re = /[^.!?]*[.!?]+|[^.!?]+$/g, parts = [];
    let m; while ((m = re.exec(line)) && m[0]) parts.push({ s: m.index, e: m.index + m[0].length });
    for (const q of parts) {
      let s = q.s; while (s < q.e && /\s/.test(line[s])) s++;
      let e = q.e; let e2 = e; while (e2 < line.length && /\s/.test(line[e2])) e2++;
      if (S.c >= q.s && S.c < e2) return inner ? { s: base + s, e: base + e, type: 'char' } : { s: base + s, e: base + e2, type: 'char' };
    }
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ changing the text */
function vsSetText(S, txt) { S.L = txt.split('\n'); if (!S.L.length) S.L = ['']; }
function vsDelChars(S, s, e, reg) {
  const t = vsText(S);
  if (reg !== '_') S.regs[reg || '"'] = { text: t.slice(s, e), line: false };
  vsSetText(S, t.slice(0, s) + t.slice(e));
  const p = vsPos(S, s); S.r = p.r; S.c = p.c;
}
function vsDelRows(S, r0, r1, reg) {
  if (reg !== '_') S.regs[reg || '"'] = { text: S.L.slice(r0, r1 + 1).join('\n'), line: true };
  S.L.splice(r0, r1 - r0 + 1);
  if (!S.L.length) S.L = [''];
  S.r = Math.min(r0, S.L.length - 1); S.c = vsFirstNb(S.L[S.r]);
}
function vsIndent(S, r0, r1, dir) {
  for (let r = r0; r <= r1; r++) {
    if (dir > 0) { if (S.L[r] !== '') S.L[r] = ' '.repeat(VS_SW) + S.L[r]; }
    else S.L[r] = S.L[r].replace(new RegExp('^ {1,' + VS_SW + '}'), '');
  }
  S.r = r0; S.c = vsFirstNb(S.L[r0]);
}
// = : a simple c-like indent (4 per open brace), enough for the examples
function vsReindent(S, r0, r1) {
  for (let r = r0; r <= r1; r++) {
    let d = 0;
    for (let q = 0; q < r; q++) for (const ch of S.L[q]) { if (ch === '{') d++; else if (ch === '}') d--; }
    const body = S.L[r].trim();
    if (body.startsWith('}')) d--;
    S.L[r] = body ? ' '.repeat(Math.max(0, d) * VS_SW) + body : '';
  }
  S.r = r0; S.c = vsFirstNb(S.L[r0]);
}
function vsCase(S, s, e, fn) { const t = vsText(S); vsSetText(S, t.slice(0, s) + fn(t.slice(s, e)) + t.slice(e)); const p = vsPos(S, s); S.r = p.r; S.c = p.c; }
const vsToggle = x => [...x].map(ch => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join('');
// an operator on a range: chars [s, e) or rows r0..r1
function vsApply(S, op, R, reg) {
  if (R.type === 'rows') {
    const { r0, r1 } = R;
    if (op === 'd') return vsDelRows(S, r0, r1, reg);
    if (op === 'y') { S.regs[reg || '"'] = { text: S.L.slice(r0, r1 + 1).join('\n'), line: true }; S.r = r0; S.c = Math.min(S.c, Math.max(0, S.L[r0].length - 1)); if (r0 !== S.r) S.c = vsFirstNb(S.L[r0]); return; }
    if (op === 'c') { const ind = S.L[r0].match(/^\s*/)[0]; if (reg !== '_') S.regs[reg || '"'] = { text: S.L.slice(r0, r1 + 1).join('\n'), line: true }; S.L.splice(r0, r1 - r0 + 1, ind); S.r = r0; S.c = ind.length; S.mode = 'i'; return; }
    if (op === '>' || op === '<') return vsIndent(S, r0, r1, op === '>' ? 1 : -1);
    if (op === '=') return vsReindent(S, r0, r1);
    const t = vsText(S), s = vsIdx(S, r0, 0), e = vsIdx(S, r1, S.L[r1].length);
    if (op === 'gU') return vsCase(S, s, e, x => x.toUpperCase());
    if (op === 'gu') return vsCase(S, s, e, x => x.toLowerCase());
    if (op === 'g~') return vsCase(S, s, e, vsToggle);
    return 'x';
  }
  const { s, e } = R;
  if (op === 'd') return vsDelChars(S, s, e, reg);
  if (op === 'c') { vsDelChars(S, s, e, reg); S.mode = 'i'; return; }
  if (op === 'y') { S.regs[reg || '"'] = { text: vsText(S).slice(s, e), line: false }; const p = vsPos(S, s); S.r = p.r; S.c = p.c; return; }
  if (op === 'gU') return vsCase(S, s, e, x => x.toUpperCase());
  if (op === 'gu') return vsCase(S, s, e, x => x.toLowerCase());
  if (op === 'g~') return vsCase(S, s, e, vsToggle);
  if (op === '>' || op === '<' || op === '=') { const a = vsPos(S, s), z = vsPos(S, Math.max(s, e - 1)); const f = op === '=' ? vsReindent : (S2, x, y) => vsIndent(S2, x, y, op === '>' ? 1 : -1); return f(S, a.r, z.r); }
  return 'x';
}
function vsPut(S, reg, before, n) {
  const R = S.regs[reg || '"'];
  if (!R) return 'x';
  for (let q = 0; q < (n || 1); q++) {
    if (R.line) { const rows = R.text.split('\n'), at = before ? S.r : S.r + 1; S.L.splice(at, 0, ...rows); S.r = at; S.c = vsFirstNb(S.L[at]); }
    else { const t = vsText(S), i = vsIdx(S, S.r, S.c) + (before || !S.L[S.r].length ? 0 : 1); vsSetText(S, t.slice(0, i) + R.text + t.slice(i)); const p = vsPos(S, i + R.text.length - 1); S.r = p.r; S.c = p.c; }
  }
}
function vsNumber(S, d) {
  const line = S.L[S.r], re = /-?\d+/g;
  let m, hit = null;
  while ((m = re.exec(line))) if (m.index + m[0].length > S.c) { hit = m; break; }
  if (!hit) return 'x';
  const v = String(parseInt(hit[0], 10) + d);
  S.L[S.r] = line.slice(0, hit.index) + v + line.slice(hit.index + hit[0].length);
  S.c = hit.index + v.length - 1;
}
// : commands. range: '' current line, % all, '<,'> the selection
function vsEx(S, cmd) {
  let r0 = S.r, r1 = S.r, m;
  if (cmd.startsWith('%')) { r0 = 0; r1 = S.L.length - 1; cmd = cmd.slice(1); }
  else if (/^[gv]\//.test(cmd)) { r0 = 0; r1 = S.L.length - 1; }   // :g and :v work on the whole file
  else if (cmd.startsWith("'<,'>")) { if (!S.vrange) return 'x'; [r0, r1] = S.vrange; cmd = cmd.slice(5); }
  if ((m = /^s\/([^/]*)\/([^/]*)\/(g?)$/.exec(cmd))) {
    let last = -1;
    for (let r = r0; r <= r1; r++) { const nl = m[3] ? S.L[r].split(m[1]).join(m[2]) : S.L[r].replace(m[1], m[2]); if (nl !== S.L[r]) { S.L[r] = nl; last = r; } }
    if (last < 0) return 'x';
    S.r = last; S.c = vsFirstNb(S.L[last]); return;
  }
  if ((m = /^(g|v)\/([^/]*)\/d$/.exec(cmd))) {
    let r = r0, end = r1, last = -1;
    while (r <= end) { const hit = S.L[r].includes(m[2]); if (hit === (m[1] === 'g')) { S.L.splice(r, 1); end--; last = r; } else r++; }
    if (!S.L.length) S.L = [''];
    if (last < 0) return 'x';
    S.r = Math.min(last, S.L.length - 1); S.c = vsFirstNb(S.L[S.r]); return;
  }
  if (cmd === 'sort') { const part = S.L.slice(r0, r1 + 1).sort(); S.L.splice(r0, part.length, ...part); S.r = r0; S.c = 0; return; }
  if ((m = /^norm(?:al)?!? (.+)$/.exec(cmd))) {
    for (let r = r0; r <= r1; r++) {
      const sub = { L: [S.L[r]], r: 0, c: 0, mode: 'n', sel: null, regs: {}, lastF: null, lastS: null, marks: {} };
      if (vsRun(sub, [...m[1]].concat('<Esc>')) === 'x' || sub.L.length !== 1) return 'x';
      S.L[r] = sub.L[0];
    }
    S.r = r1; S.c = 0; return;
  }
  return 'x';
}

/* ------------------------------------------------------------------ running keys */
const VS_OPS = new Set(['d', 'c', 'y', '>', '<', '=']);
function vsRun(S, K) {
  let p = 0;
  while (p < K.length) {
    const k = K[p];
    // insert mode: typed text, esc
    if (S.mode === 'i') {
      if (k === '<Esc>') { S.mode = 'n'; S.c = Math.max(0, S.c - 1); vsClamp(S); p++; continue; }
      if (k.length === 1) { const ln = S.L[S.r]; S.L[S.r] = ln.slice(0, S.c) + k + ln.slice(S.c); S.c++; p++; continue; }
      return 'x';
    }
    // a count and a register
    let cnt = 0, reg = null;
    while (p < K.length && /^[0-9]$/.test(K[p]) && !(K[p] === '0' && !cnt)) { cnt = cnt * 10 + +K[p]; p++; }
    if (K[p] === '"') { reg = K[p + 1]; if (!reg || reg.length !== 1) return 'x'; p += 2; while (p < K.length && /^[1-9]$/.test(K[p])) { cnt = cnt * 10 + +K[p]; p++; } }
    if (p >= K.length) return reg || cnt ? 'x' : undefined;
    const c0 = K[p];
    // visual mode
    if (S.sel) {
      if (c0 === '<Esc>') { S.sel = null; p++; continue; }
      if (c0 === 'o') { const a = S.sel.a; S.sel.a = S.sel.b; S.sel.b = a; S.r = S.sel.b.r; S.c = S.sel.b.c; p++; continue; }
      if (c0 === 'i' || c0 === 'a') {
        const ob = vsObject(S, K, p); if (!ob) return 'x';
        if (ob.type === 'rows') S.sel = { kind: 'V', a: { r: ob.r0, c: 0 }, b: { r: ob.r1, c: 0 } };
        else { const a = vsPos(S, ob.s), b = vsPos(S, ob.e - 1); S.sel = { kind: ob.type === 'line' ? 'V' : 'v', a, b }; }
        S.r = S.sel.b.r; S.c = S.sel.b.c; p += 2; continue;
      }
      if (c0 === ':') {
        let q = p + 1, cmd = ''; while (q < K.length && K[q] !== '<CR>') { if (K[q].length !== 1) return 'x'; cmd += K[q]; q++; }
        const [s, e] = vsOrder(S.sel.a, S.sel.b); S.vrange = [s.r, e.r]; S.sel = null;
        if (!cmd.startsWith("'<,'>")) cmd = "'<,'>" + cmd;
        if (vsEx(S, cmd) === 'x') return 'x';
        p = q + 1; continue;
      }
      const vop = c0 === 'g' && (K[p + 1] === 'U' || K[p + 1] === 'u' || K[p + 1] === '~') ? 'g' + K[p + 1] : { d: 'd', x: 'd', y: 'y', c: 'c', s: 'c', '>': '>', '<': '<', '=': '=', U: 'gU', u: 'gu', '~': 'g~' }[c0];
      if (vop) {
        const [s, e] = vsOrder(S.sel.a, S.sel.b), kind = S.sel.kind; S.sel = null;
        const R = kind === 'V' ? { type: 'rows', r0: s.r, r1: e.r } : { type: 'char', s: vsIdx(S, s.r, s.c), e: vsIdx(S, e.r, e.c) + 1 };
        if (vsApply(S, vop, R, reg) === 'x') return 'x';
        if (vop === 'y') { S.r = s.r; S.c = s.c; }   // a yank leaves the cursor at the start of the selection
        if (S.mode !== 'i') vsClamp(S);
        p += vop.length; continue;
      }
      const mv = vsMotion(S, K, p, cnt); if (!mv) return 'x';
      const q = vsPos(S, mv.i); S.r = q.r; S.c = q.c; vsClamp(S); S.sel.b = { r: S.r, c: S.c }; p += mv.n; continue;
    }
    // operators: d c y > < = gU gu g~, doubled for whole lines
    const op = c0 === 'g' && (K[p + 1] === 'U' || K[p + 1] === 'u' || K[p + 1] === '~') ? 'g' + K[p + 1] : VS_OPS.has(c0) ? c0 : null;
    if (op) {
      let q = p + op.length, cnt2 = 0;
      while (q < K.length && /^[0-9]$/.test(K[q]) && !(K[q] === '0' && !cnt2)) { cnt2 = cnt2 * 10 + +K[q]; q++; }
      const n = (cnt || 1) * (cnt2 || 1), cc = cnt || cnt2 ? n : 0;
      if (q >= K.length) return 'x';
      const last = op[op.length - 1];
      if (K[q] === last || (op.length === 2 && K[q] === op[1] && K[q + 1] === undefined) || (op.length === 2 && K[q] === 'g' && K[q + 1] === op[1])) {
        const used = K[q] === 'g' ? 2 : 1, r1 = Math.min(S.L.length - 1, S.r + n - 1);
        if (vsApply(S, op, { type: 'rows', r0: S.r, r1 }, reg) === 'x') return 'x';
        if (S.mode !== 'i') vsClamp(S);
        p = q + used; continue;
      }
      let R = null, used = 0;
      if (K[q] === 'i' || K[q] === 'a') {
        const ob = vsObject(S, K, q); if (!ob) return 'x';
        R = ob.type === 'rows' ? ob : ob.type === 'line' ? { type: 'rows', r0: vsPos(S, ob.s).r, r1: vsPos(S, Math.max(ob.s, ob.e - 1)).r } : { type: 'char', s: ob.s, e: ob.e };
        used = 2;
      } else {
        let mk = K[q];
        // cw on a non-blank is ce
        if (op === 'c' && (mk === 'w' || mk === 'W') && vsCls(S.L[S.r][S.c], false) > 0) mk = mk === 'w' ? 'e' : 'E';
        const KK = K.slice(); KK[q] = mk;
        const st = { r: S.r, c: S.c, lastF: S.lastF, lastS: S.lastS };
        const mv = vsMotion(S, KK, q, cc); if (!mv) return 'x';
        used = mv.n;
        const i0 = vsIdx(S, S.r, S.c);
        if (mv.type === 'line') R = { type: 'rows', r0: Math.min(S.r, mv.r), r1: Math.max(S.r, mv.r) };
        else {
          let a = Math.min(i0, mv.i), b = Math.max(i0, mv.i);
          if (mv.type === 'incl') b++;
          // an exclusive motion that ends at the start of a later line stops at the end of the line before
          if (mv.word || mv.type === 'excl') { const pb = vsPos(S, b); if (pb.c === 0 && pb.r > vsPos(S, a).r && mv.i > i0) b = vsIdx(S, pb.r - 1, S.L[pb.r - 1].length); }
          if (mv.word && mv.i >= vsText(S).length) b = vsText(S).length;
          R = { type: 'char', s: a, e: b };
        }
        S.r = st.r; S.c = st.c;
      }
      if (vsApply(S, op, R, reg) === 'x') return 'x';
      if (S.mode !== 'i') vsClamp(S);
      p = q + used; continue;
    }
    // plain commands
    const line = S.L[S.r], n = cnt || 1;
    switch (c0) {
      case 'x': if (line.length) vsDelChars(S, vsIdx(S, S.r, S.c), vsIdx(S, S.r, Math.min(line.length, S.c + n)), reg); vsClamp(S); p++; continue;
      case 'X': if (S.c) vsDelChars(S, vsIdx(S, S.r, Math.max(0, S.c - n)), vsIdx(S, S.r, S.c), reg); vsClamp(S); p++; continue;
      case 's': vsDelChars(S, vsIdx(S, S.r, S.c), vsIdx(S, S.r, Math.min(line.length, S.c + n)), reg); S.mode = 'i'; p++; continue;
      case 'S': if (vsApply(S, 'c', { type: 'rows', r0: S.r, r1: Math.min(S.L.length - 1, S.r + n - 1) }, reg) === 'x') return 'x'; p++; continue;
      case 'D': case 'C': { const r1 = Math.min(S.L.length - 1, S.r + n - 1); vsDelChars(S, vsIdx(S, S.r, S.c), vsIdx(S, r1, S.L[r1].length), reg); if (c0 === 'C') S.mode = 'i'; else vsClamp(S); p++; continue; }
      case 'r': { const ch = K[p + 1]; if (!ch || ch.length !== 1 || S.c + n > line.length) return 'x'; S.L[S.r] = line.slice(0, S.c) + ch.repeat(n) + line.slice(S.c + n); S.c += n - 1; p += 2; continue; }
      case 'J': {
        for (let q = 0; q < Math.max(1, n - 1); q++) {
          if (S.r + 1 >= S.L.length) return 'x';
          const a = S.L[S.r], b = S.L[S.r + 1].replace(/^\s+/, ''), sep = /\s$/.test(a) || b === '' || b[0] === ')' ? '' : ' ';
          S.L.splice(S.r, 2, a + sep + b); S.c = a.length;
        }
        vsClamp(S); p++; continue;
      }
      case '~': { let s = line; for (let q = 0; q < n && S.c + q < s.length; q++) { const ch = s[S.c + q]; s = s.slice(0, S.c + q) + (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()) + s.slice(S.c + q + 1); } S.L[S.r] = s; S.c = Math.min(Math.max(0, s.length - 1), S.c + n); p++; continue; }
      case 'o': case 'O': { const ind = line.match(/^\s*/)[0], at = c0 === 'o' ? S.r + 1 : S.r; S.L.splice(at, 0, ind); S.r = at; S.c = ind.length; S.mode = 'i'; p++; continue; }
      case 'i': S.mode = 'i'; p++; continue;
      case 'a': S.mode = 'i'; S.c = Math.min(line.length, S.c + (line.length ? 1 : 0)); p++; continue;
      case 'I': S.mode = 'i'; S.c = vsFirstNb(line); p++; continue;
      case 'A': S.mode = 'i'; S.c = line.length; p++; continue;
      case 'p': case 'P': if (vsPut(S, reg, c0 === 'P', n) === 'x') return 'x'; p++; continue;
      case 'v': case 'V': S.sel = { kind: c0, a: { r: S.r, c: S.c }, b: { r: S.r, c: S.c } }; p++; continue;
      case '<C-a>': case '<C-x>': if (vsNumber(S, (c0 === '<C-a>' ? 1 : -1) * n) === 'x') return 'x'; p++; continue;
      case ']': case '[': {
        if (K[p + 1] !== '<Space>' && K[p + 1] !== ' ') return 'x';
        const blanks = Array(n).fill('');
        if (c0 === ']') S.L.splice(S.r + 1, 0, ...blanks); else { S.L.splice(S.r, 0, ...blanks); S.r += n; }
        p += 2; continue;
      }
      case 'm': { const ch = K[p + 1]; if (!ch || !/^[a-z]$/.test(ch)) return 'x'; S.marks[ch] = { r: S.r, c: S.c }; p += 2; continue; }
      case ':': {
        let q = p + 1, cmd = '';
        while (q < K.length && K[q] !== '<CR>') { if (K[q].length !== 1) return 'x'; cmd += K[q]; q++; }
        if (/^\d+$/.test(cmd)) { S.r = Math.min(S.L.length - 1, Math.max(0, +cmd - 1)); S.c = vsFirstNb(S.L[S.r]); p = q + 1; continue; }
        if (cmd === '$') { S.r = S.L.length - 1; S.c = vsFirstNb(S.L[S.r]); p = q + 1; continue; }
        if (vsEx(S, cmd) === 'x') return 'x';
        p = q + 1; continue;
      }
      default: {
        const mv = vsMotion(S, K, p, cnt); if (!mv) return 'x';
        const q = vsPos(S, mv.i); S.r = q.r; S.c = q.c;
        if (mv.eol) S.c = Math.max(0, S.L[S.r].length - 1);
        vsClamp(S); p += mv.n; continue;
      }
    }
  }
}
// keys (a card's keys string or typed tokens) on a text: the resulting text, or null when unknown
function gmVimSim(keys, before) {
  try {
    const S = vsParse(before);
    if (!S) return null;
    const K = (Array.isArray(keys) ? keys.slice() : vimTokens(String(keys))).map(x => (x === '<Space>' ? ' ' : x));
    // enter hands in a written answer: a : command or a search without <CR> is finished here
    if (K.length && (K[0] === ':' || K.includes('/') || K.includes('?')) && K[K.length - 1] !== '<CR>') K.push('<CR>');
    if (vsRun(S, K) === 'x') return null;
    if (S.mode === 'n') vsClamp(S);
    return vsRender(S);
  } catch (e) { return null; }
}
// a card that may be asked as an example: this vim gives exactly its own after
const GM_EX_OK = new Map();
function gmExampleOk(c) {
  if (!c || c.raw || c.a == null || c.b == null || c.a === c.b) return false;
  if (!GM_EX_OK.has(c.id)) GM_EX_OK.set(c.id, gmVimSim(c.keys, c.b) === c.a);
  return GM_EX_OK.get(c.id);
}
// in the hand of an example question: only cards we can calculate, and that give another result
function gmExampleClash(main, x) {
  if (x === main) return false;
  if (x.raw) return true;
  const r = gmVimSim(x.keys, main.b);
  return r === null || r === main.a;
}

/* ------------------------------------------------------------------ your say on a question */
// three buttons under every question: never ask this card, always write it, i know it (a fifth as often)
function gmQFlag(name, id, on) { const C = gmState(); C[name] = C[name] || {}; if (on) C[name][id] = Date.now(); else delete C[name][id]; gmSave(); }
const gmQIs = (name, id) => !!((gmState()[name] || {})[id]);
// the question goes away without a fight: no damage, the monster still counts the turn
function gmQSkip(D, g) {
  const c = D.intent && (D.intent.k === 'chain' ? D.intent.cs[D.intent.step] : D.intent.c);
  if (g.run && typeof gmRunAsk === 'function' && c) gmRunAsk(c.id);
  D.queue = D.queue.filter(x => !c || x.id !== c.id);
  D.wbuf = []; D.wtext = '';
  duelNext(D, g.spec);
  renderLevels();
}
function gmQuestionTools(D, g) {
  const it = D.intent;
  if (!it) return null;
  // "what is the difference": a choice between sentences, nothing to write. say so, so no one wonders
  if (it.k === 'vs' && it.ask !== 'which') return el('div', 'du-qnote', '⚖️ a choice between sentences: this kind is always cards');
  if (it.k === 'vs') return null;
  const c = it.k === 'chain' ? it.cs[it.step] : it.c;
  if (!c || !c.id || c.trap) return null;
  // folded into one small ⋯ button: the question is what matters, the options are there when you need them
  const wrap = el('details', 'du-qmore');
  wrap.addEventListener('click', e => e.stopPropagation());
  const sum = el('summary', '', '⋯');
  sum.title = 'options for this card: never ask, always write, I know this';
  wrap.appendChild(sum);
  const row = el('div', 'du-qtools');
  wrap.appendChild(row);
  const b = (txt, tip, on, fn) => { const x = el('button', 'du-qt' + (on ? ' on' : ''), txt); x.title = tip; x.onclick = e => { e.stopPropagation(); fn(); }; row.appendChild(x); };
  b('🚫 never ask this', 'this card is never asked again (and does not hold a slot for new cards). the card page can bring it back', false, () => {
    gmQFlag('noask', c.id, true); toast('🚫 ' + c.keys + ' is never asked again. the card page can undo it'); gmQSkip(D, g);
  });
  const aw = gmQIs('alwaysWrite', c.id);
  b(aw ? '⌨️ always write: on' : '⌨️ always write this', 'this card always comes as a writing task, no cards', aw, () => {
    gmQFlag('alwaysWrite', c.id, !aw);
    if (!aw && it.k !== 'chain') { it.forceType = true; it.always = true; D.wbuf = []; D.wtext = ''; clearTimeout(D.thinkT); D.think = false; }
    if (aw) { it.always = false; }
    toast(aw ? 'back to normal for ' + c.keys : '⌨️ ' + c.keys + ' is always written from now on');
    renderLevels();
  });
  const kn = gmQIs('known', c.id);
  b(kn ? '✓ known: comes rarely' : '✓ I know this', 'comes only a fifth as often (tap again to undo)', kn, () => {
    gmQFlag('known', c.id, !kn);
    if (kn) { toast(c.keys + ' comes as often as before'); renderLevels(); return; }
    toast('✓ ' + c.keys + ' comes a lot less often now'); gmQSkip(D, g);
  });
  if (aw) sum.textContent = '⌨️ ⋯';
  return wrap;
}
