// Viz: the chart kit of the stats pages (Lumen and typing). Plain SVG and HTML, no library.
// Rules it keeps: thin marks with round ends, one quiet grid, one axis, at most two colours (right / wrong), text
// never in the colour of a mark, a legend from two series on. Every chart has a tooltip (mouse, and the arrow keys
// once it has the focus) and the same numbers as a table. Colours were checked with a colour blindness validator.
'use strict';
const Viz = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; };
  const num = v => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : String(Math.round(v * 10) / 10));

  /* ---------------------------------------------------------------- tooltip */
  let tip = null;
  // info: [headline, [[value, label, colour class], ...]]
  function showTip(box, info) {
    if (!tip) { tip = el('div', 'vz-tip'); tip.setAttribute('role', 'status'); document.body.append(tip); }
    tip.replaceChildren(el('small', '', info[0]));
    for (const [value, label, cls] of info[1]) {
      const row = el('div');
      if (cls) row.append(el('i', cls));
      row.append(el('b', '', value), el('span', '', label));
      tip.append(row);
    }
    tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, box.left + box.width / 2 - w / 2)) + 'px';
    tip.style.top = (box.top - h - 10 > 8 ? box.top - h - 10 : box.bottom + 10) + 'px';
  }
  const hideTip = () => tip?.classList.remove('on');

  // draws when the place for it has a width, and again when that changes. draw(svg, w, h) → marks [{ x, y, w, h, tip, node }]
  function plot(host, h, draw, label) {
    const box = el('div', 'vz-plot');
    box.tabIndex = 0;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', label + '. Arrow keys read the values.');
    host.append(box);
    let marks = [], at = -1, width = 0;
    const lift = i => {
      marks[at]?.node?.classList.remove('hot');
      at = i;
      const m = marks[i], r = box.getBoundingClientRect();
      if (!m) return hideTip();
      m.node?.classList.add('hot');
      showTip({ left: r.left + m.x, top: r.top + m.y, width: m.w, height: m.h, bottom: r.top + m.y + m.h }, m.tip);
    };
    const render = () => {
      const w = Math.floor(box.clientWidth);
      if (!w || w === width) return;
      width = w;
      at = -1;
      const svg = s('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' });
      marks = draw(svg, w, h) || [];
      box.replaceChildren(svg);
    };
    new ResizeObserver(render).observe(box);
    box.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      // the hit area: the column of the mark, or the nearest dot
      let best = -1, d = 1e9;
      marks.forEach((m, i) => {
        const hx = m.hx ?? m.x, hw = m.hw ?? m.w;
        const dx = x < hx ? hx - x : x > hx + hw ? x - hx - hw : 0, dy = m.col ? 0 : y < m.y ? m.y - y : y > m.y + m.h ? y - m.y - m.h : 0;
        const v = Math.hypot(dx, dy);
        if (v < d) { d = v; best = i; }
      });
      const hit = d <= 14 ? best : -1;
      if (hit !== at) lift(hit);
    });
    box.addEventListener('pointerleave', () => lift(-1));
    box.addEventListener('blur', () => lift(-1));
    box.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step || !marks.length) return;
      e.preventDefault();
      e.stopPropagation();
      lift(Math.max(0, Math.min(marks.length - 1, at < 0 ? (step > 0 ? 0 : marks.length - 1) : at + step)));
    });
    return box;
  }

  /* ---------------------------------------------------------------- axes */
  function ticks(lo, hi, n = 3) {
    const raw = (hi - lo || 1) / n, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= raw - 1e-9);
    const out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return { out, step };
  }
  const L = 42, RIGHT = 10, TOP = 18, BOTTOM = 24;
  function frame(svg, w, h, lo, hi, fmt, ref) {
    const { out } = ticks(lo, hi), Y = v => TOP + (h - TOP - BOTTOM) * (1 - (v - lo) / (hi - lo || 1));
    for (const v of out) {
      svg.append(s('line', { x1: L, x2: w - RIGHT, y1: Y(v), y2: Y(v), class: 'vz-grid' }), s('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, fmt(v)));
    }
    if (ref && ref.v >= lo && ref.v <= hi) {
      svg.append(s('line', { x1: L, x2: w - RIGHT, y1: Y(ref.v), y2: Y(ref.v), class: 'vz-ref' }), s('text', { x: L + 4, y: Y(ref.v) - 6, class: 'vz-reft' }, ref.label));
    }
    return Y;
  }
  // only as many labels as fit
  function xLabels(svg, h, names, X, band) {
    const widest = Math.max(...names.map(n => String(n).length)) * 6.6 + 10, every = Math.max(1, Math.ceil(widest / band));
    names.forEach((n, i) => { if ((names.length - 1 - i) % every === 0) svg.append(s('text', { x: X(i), y: h - 6, 'text-anchor': 'middle' }, n)); });
  }
  const top = (x, y, w, h, r = 4) => { r = Math.min(r, w / 2, h); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };
  const bottom = (x, y, w, h, r = 4) => { r = Math.min(r, w / 2, h); return `M${x} ${y}V${y + h - r}Q${x} ${y + h} ${x + r} ${y + h}H${x + w - r}Q${x + w} ${y + h} ${x + w} ${y + h - r}V${y}Z`; };

  /* ---------------------------------------------------------------- charts */
  // data: [{ x: label, v: [one value per series], tip, star }]. Several series stand on each other
  function columns(host, o) {
    const { data, fmt = num, height = 200, classes = ['c1', 'c2'], ref } = o;
    if (!data.some(d => d.v.some(v => v > 0))) return empty(host, o.none);
    return plot(host, height, (svg, w, h) => {
      const sums = data.map(d => d.v.reduce((a, b) => a + b, 0)), hi = o.max ?? Math.max(...sums, ref?.v || 0) * 1.06, lo = o.min || 0;
      const Y = frame(svg, w, h, lo, hi, fmt, ref), band = (w - L - RIGHT) / data.length, bw = Math.max(2, Math.min(24, band - 2)), X = i => L + band * (i + 0.5);
      const peak = sums.indexOf(Math.max(...sums));
      const marks = data.map((d, i) => {
        const g = s('g', { class: 'vz-mark' });
        let base = lo;
        const parts = d.v.map((v, k) => [v, k]).filter(([v]) => v > 0);
        parts.forEach(([v, k], j) => {
          const y1 = Y(base), y0 = Y(Math.min(hi, base + v)), gap = j ? 2 : 0, hh = Math.max(1, y1 - y0 - gap);
          g.append(s('path', { d: j === parts.length - 1 ? top(X(i) - bw / 2, y0, bw, hh) : `M${X(i) - bw / 2} ${y0}h${bw}v${hh}h${-bw}z`, class: classes[k] }));
          base += v;
        });
        if (d.star || (i === peak && !o.quiet)) g.append(s('text', { x: X(i), y: Y(Math.min(hi, lo + sums[i] - (lo ? lo : 0))) - 5, 'text-anchor': 'middle', class: 'vz-val' }, (d.star ? '★ ' : '') + (i === peak && !o.quiet ? fmt(sums[i]) : '')));
        svg.append(g);
        const y = Y(Math.min(hi, sums[i]));
        return { x: X(i) - bw / 2, y, w: bw, h: h - BOTTOM - y, hx: L + band * i, hw: band, col: true, tip: d.tip, node: g };
      });
      xLabels(svg, h, data.map(d => d.x), X, band);
      return marks;
    }, o.label);
  }
  // above and below a middle: data [{ x, v, tip }]
  function deltas(host, o) {
    const data = o.data, fmt = o.fmt || num;
    if (data.length < 2) return empty(host, o.none);
    return plot(host, o.height || 200, (svg, w, h) => {
      const m = Math.max(1, ...data.map(d => Math.abs(d.v))) * 1.25, Y = frame(svg, w, h, -m, m, v => (v > 0 ? '+' : '') + fmt(v));
      const band = (w - L - RIGHT) / data.length, bw = Math.max(3, Math.min(24, band - 2)), X = i => L + band * (i + 0.5);
      svg.append(s('line', { x1: L, x2: w - RIGHT, y1: Y(0), y2: Y(0), class: 'vz-zero' }));
      const marks = data.map((d, i) => {
        const y = d.v >= 0 ? Y(d.v) : Y(0), hh = Math.max(1, Math.abs(Y(d.v) - Y(0))), p = s('path', { d: (d.v >= 0 ? top : bottom)(X(i) - bw / 2, y, bw, hh), class: 'vz-mark ' + (d.v >= 0 ? 'c1' : 'c2') });
        svg.append(p);
        return { x: X(i) - bw / 2, y, w: bw, h: hh, hx: L + band * i, hw: band, col: true, tip: d.tip, node: p };
      });
      xLabels(svg, h, data.map(d => d.x), X, band);
      return marks;
    }, o.label);
  }
  // pts: [{ x: label, y: [per series or null], tip }]. series: [{ cls, dots, line, area }]
  function line(host, o) {
    const { pts, series, fmt = num, height = 220, ref } = o;
    const vals = pts.flatMap(p => p.y).filter(v => v != null);
    if (vals.length < 2) return empty(host, o.none);
    return plot(host, height, (svg, w, h) => {
      let lo = o.min ?? Math.min(...vals, ref && o.showRef ? ref.v : Infinity), hi = o.max ?? Math.max(...vals, ref && o.showRef ? ref.v : -Infinity);
      const pad = (hi - lo || 1) * 0.08;
      if (o.min == null) lo = Math.max(0, lo - pad);
      if (o.max == null) hi += pad;
      const Y = frame(svg, w, h, lo, hi, fmt, ref), band = (w - L - RIGHT) / pts.length, X = i => L + band * (i + 0.5);
      series.forEach((q, k) => {
        const good = pts.map((p, i) => [i, p.y[k]]).filter(([, v]) => v != null), d = good.map(([i, v], j) => (j ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
        if (q.area && good.length > 1) svg.append(s('path', { d: d + `L${X(good[good.length - 1][0])} ${h - BOTTOM}L${X(good[0][0])} ${h - BOTTOM}Z`, class: 'vz-area ' + q.cls }));
        if (q.line !== false) svg.append(s('path', { d, class: 'vz-line ' + q.cls }));
        if (q.dots) for (const [i, v] of good) svg.append(s('circle', { cx: X(i), cy: Y(v), r: good.length > 90 ? 2.6 : 4, class: 'vz-dot ' + q.cls }));
        const end = good[good.length - 1];
        if (q.line !== false) svg.append(s('circle', { cx: X(end[0]), cy: Y(end[1]), r: 4.5, class: 'vz-dot vz-end ' + q.cls }), s('text', { x: Math.min(w - 4, X(end[0]) + 4), y: Y(end[1]) - 10, 'text-anchor': 'end', class: 'vz-val' }, fmt(end[1])));
      });
      xLabels(svg, h, pts.map(p => p.x), X, band);
      return pts.map((p, i) => {
        const g = s('line', { x1: X(i), x2: X(i), y1: TOP, y2: h - BOTTOM, class: 'vz-cross' });
        svg.append(g);
        const y = Y(Math.max(...p.y.filter(v => v != null), lo));
        return { x: X(i) - 1, y, w: 2, h: 4, hx: L + band * i, hw: band, col: true, tip: p.tip, node: g };
      });
    }, o.label);
  }
  function scatter(host, o) {
    const pts = o.pts, fx = o.fx || num, fy = o.fy || num;
    if (pts.length < 3) return empty(host, o.none);
    return plot(host, o.height || 260, (svg, w, h) => {
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y), px = (Math.max(...xs) - Math.min(...xs) || 1) * 0.05, py = (Math.max(...ys) - Math.min(...ys) || 1) * 0.07;
      const x0 = Math.min(...xs) - px, x1 = Math.max(...xs) + px, Y = frame(svg, w, h - 14, Math.min(...ys) - py, Math.max(...ys) + py, fy, null), X = v => L + (w - L - RIGHT) * (v - x0) / (x1 - x0);
      for (const v of ticks(x0, x1, 5).out) svg.append(s('text', { x: X(v), y: h - 18, 'text-anchor': 'middle' }, fx(v)));
      svg.append(s('text', { x: (L + w) / 2, y: h - 3, 'text-anchor': 'middle', class: 'vz-axis' }, o.xname), s('text', { x: 2, y: 10, class: 'vz-axis' }, o.yname));
      return pts.map(p => {
        const c = s('circle', { cx: X(p.x), cy: Y(p.y), r: p.hot ? 5 : 4, class: 'vz-mark vz-dot ' + (p.hot ? 'c2' : 'c1') });
        svg.append(c);
        return { x: X(p.x) - 5, y: Y(p.y) - 5, w: 10, h: 10, tip: p.tip, node: c };
      });
    }, o.label);
  }
  // a grid of cells, one colour: more is brighter. rows: labels, cols: labels, get(r, c) → null or { v, tip }
  function heat(host, o) {
    const { rows, cols, get } = o, cells = rows.map((_, r) => cols.map((_, c) => get(r, c))), vals = cells.flat().filter(x => x && x.v != null).map(x => x.v);
    if (!vals.length || !Math.max(...vals)) return empty(host, o.none);
    const hi = o.hi ?? Math.max(...vals), lo = o.lo ?? 0, size = o.cell || 22;
    plot(host, rows.length * size + 22, (svg, w) => {
      const left = o.left || 36, step = Math.min(o.wide || 34, (w - left) / cols.length), marks = [];
      rows.forEach((n, r) => svg.append(s('text', { x: left - 8, y: r * size + size / 2 + 4, 'text-anchor': 'end' }, n)));
      const every = Math.max(1, Math.ceil((Math.max(...cols.map(c => String(c).length)) * 6.6 + 8) / step));
      cols.forEach((n, c) => { if (n !== '' && c % every === 0) svg.append(s('text', { x: left + c * step + (step - 2) / 2, y: rows.length * size + 15, 'text-anchor': 'middle' }, n)); });
      cells.forEach((row, r) => row.forEach((x, c) => {
        if (!x) return;
        const p = x.v == null ? 0 : Math.max(0, Math.min(1, (x.v - lo) / (hi - lo || 1)));
        const q = s('rect', { x: left + c * step, y: r * size, width: Math.max(2, step - 2), height: size - 2, rx: 4, class: 'vz-cell vz-mark' + (x.v ? '' : ' none') });
        q.style.setProperty('--p', Math.round(16 + 84 * p) + '%');
        svg.append(q);
        marks.push({ x: left + c * step, y: r * size, w: step - 2, h: size - 2, tip: x.tip, node: q });
      }));
      return marks;
    }, o.label);
    const lg = el('div', 'vz-scale');
    lg.append(el('span', '', o.less || 'less'), el('i'), el('span', '', o.more || 'more'));
    host.append(lg);
  }
  // ranked bars: rows [{ k, v, text, sub }]
  function bars(host, rows, o = {}) {
    if (!rows.length) return empty(host, o.none);
    const hi = o.max ?? Math.max(...rows.map(r => r.v), 1e-9), box = el('div', 'vz-bars' + (o.mono ? ' mono' : ''));
    for (const r of rows) {
      const row = el('div', 'vz-bar'), track = el('i');
      track.style.setProperty('--w', Math.max(0, Math.min(100, 100 * r.v / hi)) + '%');
      if (r.cls || o.cls) track.className = r.cls || o.cls;
      const name = el('span', 'k', r.k);
      name.title = r.title || r.k;
      row.append(name, track, el('b', '', r.text));
      if (r.sub) row.append(el('small', '', r.sub));
      box.append(row);
    }
    host.append(box);
  }
  // one whole in parts: [{ k, v, cls }], the names and numbers in the legend below
  function parts(host, list, o = {}) {
    const all = list.reduce((a, p) => a + p.v, 0);
    if (!all) return empty(host, o.none);
    const bar = el('div', 'vz-parts'), lg = el('ul', 'vz-partlist');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', list.map(p => p.k + ' ' + Math.round(100 * p.v / all) + '%').join(', '));
    for (const p of list) {
      if (p.v) { const i = el('i', p.cls); i.style.flexGrow = p.v; bar.append(i); }
      const li = el('li');
      li.append(el('i', p.cls), el('span', '', p.k), el('b', '', Math.round(100 * p.v / all) + '%'), el('small', '', num(p.v)));
      lg.append(li);
    }
    host.append(bar, lg);
  }
  function empty(host, text) { host.append(el('p', 'vz-empty', text || 'Not enough data yet.')); }

  /* ---------------------------------------------------------------- cards and tiles */
  // o: { wide, sub, legend: [[class, name]], table: { head, rows } }. fill(host) draws into the card
  function card(grid, title, o, fill) {
    const c = el('section', 'vz-card' + (o.wide ? ' wide' : '')), head = el('header'), body = el('div', 'vz-body');
    const t = el('div');
    t.append(el('h3', '', title));
    if (o.sub) t.append(el('p', '', o.sub));
    head.append(t);
    if (o.table?.rows.length) {
      const b = el('button', 'vz-flip', 'Table');
      b.type = 'button';
      let table = null;
      b.onclick = e => {
        e.stopPropagation();
        table = table || tableEl(o.table);
        const on = !table.isConnected;
        b.textContent = on ? 'Chart' : 'Table';
        if (on) { body.hidden = true; c.append(table); } else { table.remove(); body.hidden = false; }
      };
      head.append(b);
    }
    c.append(head);
    if (o.legend) {
      const lg = el('div', 'vz-legend');
      for (const [cls, name] of o.legend) { const x = el('span'); x.append(el('i', cls), name); lg.append(x); }
      c.append(lg);
    }
    fill(body);
    c.append(body);
    grid.append(c);
    return c;
  }
  function tableEl({ head, rows }) {
    const wrap = el('div', 'vz-table'), t = el('table'), h = el('tr'), b = el('tbody'), th = el('thead');
    for (const x of head) h.append(el('th', '', x));
    for (const r of rows) { const tr = el('tr'); for (const x of r) tr.append(el('td', '', String(x ?? '–'))); b.append(tr); }
    th.append(h);
    t.append(th, b);
    wrap.append(t);
    return wrap;
  }
  // list: [{ label, value, note, good (true, false or undefined), spark: [numbers] }]
  function tiles(host, list) {
    const box = el('div', 'vz-tiles');
    for (const x of list) {
      const t = el('div', 'vz-tile');
      t.append(el('span', '', x.label), el('b', '', x.value));
      if (x.note) t.append(el('small', x.good == null ? '' : x.good ? 'up' : 'down', x.note));
      const v = (x.spark || []).filter(n => n != null);
      if (v.length > 2) {
        const lo = Math.min(...v), hi = Math.max(...v), W = 100, H = 26, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
        svg.append(s('path', { d: v.map((n, i) => (i ? 'L' : 'M') + (W * i / (v.length - 1)).toFixed(1) + ' ' + (H - 2 - (H - 4) * (n - lo) / (hi - lo || 1)).toFixed(1)).join(''), 'vector-effect': 'non-scaling-stroke' }));
        t.append(svg);
      }
      box.append(t);
    }
    host.append(box);
  }
  function section(host, title, text) {
    const h = el('div', 'vz-head');
    h.append(el('h2', '', title));
    if (text) h.append(el('p', '', text));
    const g = el('div', 'vz-grid2');
    host.append(h, g);
    return g;
  }
  // what the numbers say, in words: [[text, 'good' | 'look' | '']]
  function insights(host, list) {
    if (!list.length) return;
    const ul = el('ul', 'vz-says');
    for (const [text, cls] of list) ul.append(el('li', cls || '', text));
    host.append(ul);
  }
  const pct = (a, b) => (b ? Math.round(100 * a / b) : null);
  return { columns, deltas, line, scatter, heat, bars, parts, card, tiles, section, insights, hideTip, num, pct };
})();
