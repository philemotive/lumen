// typeahead: the lab. a card with a real task a step past what you know: done, or ask for a hint.
// after done you read how it is done right, then you get the next card.
'use strict';

const LAB = window.TA_LAB || [];
const LAB_TOPICS = window.TA_LAB_TOPICS || [];
const PROJECTS = window.TA_PROJECTS || [];
const ROUTES = window.TA_ROUTES || [['c', 'C', 'c'], ['linux', 'linux', 'shell']];
function labState() {
  const h = hero();
  if (!h.lab || typeof h.lab !== 'object') h.lab = {};
  const s = h.lab;
  if (!s.done || typeof s.done !== 'object') s.done = {};
  if (!s.cur || typeof s.cur !== 'object') s.cur = {};
  if (!s.checks || typeof s.checks !== 'object') s.checks = {};
  if (!s.pdone || typeof s.pdone !== 'object') s.pdone = {};
  if (!s.boost || typeof s.boost !== 'object') s.boost = {};
  if (!ROUTES.some(r => r[0] === s.route)) s.route = 'c';
  if (!s.v2) { s.v2 = 1; s.topic = 'asg'; }
  if (s.topic !== 'asg' && !LAB_TOPICS.some(t => t[0] === s.topic)) s.topic = 'asg';
  return s;
}
const labDoneIn = t => LAB.filter(c => c.t === t && labState().done[c.id]).length;
const labDoneToday = () => Object.values(labState().done).filter(d => d && dayNum(dayKey(d.ts)) === todayNum()).length;
const knownIn = name => DECKS[name].cards.filter(c => srsOf(c) && srsOf(c)[0] >= 3).length;
// how far along you are in a topic, 1 to 6: from what you know, your skill and the cards you finished
function labLevel(t) {
  const done = labDoneIn(t), sk = (LAB_TOPICS.find(x => x[0] === t) || [])[2];
  let base = 1;
  if (t === 'nvim' || t === 'linux' || t === 'c') {
    const k = knownIn(t), steps = t === 'nvim' ? [8, 25, 50, 85, 130] : t === 'linux' ? [6, 18, 36, 60, 90] : [5, 15, 30, 50, 75];
    base = 1 + steps.filter(s => k >= s).length;
  } else if (t === 'bash') {
    base = 1 + [15, 35, 60, 90, 120].filter(s => knownIn('linux') >= s).length;
  } else if (t === 'speed') {
    const w = typingRating();
    base = 1 + [45, 60, 75, 90, 105].filter(s => w >= s).length;
  } else if (t === 'accuracy') {
    const core = DB.results.filter(r => (r.mode === 'time' || r.mode === 'words') && r.chars).slice(-10);
    const a = core.length ? mean(core.map(r => r.acc)) : 0;
    base = 1 + [93, 95, 96.5, 97.5, 98.5].filter(s => a >= s).length;
  }
  const bySkill = sk ? 1 + Math.floor((skOf(sk).lvl - 1) / 8) : 1;
  return Math.max(1, Math.min(6, Math.max(base, bySkill) + Math.floor(done / 4)));
}
// the next card: one step ahead of where you are. not done yet, as close to level + 1 as there is
function labPick(t, skip) {
  const L = labLevel(t), st = labState();
  const open = LAB.filter(c => c.t === t && !st.done[c.id] && c.id !== skip);
  if (!open.length) return null;
  const score = c => (c.lvl === L + 1 ? 0 : c.lvl === L ? 1 : c.lvl > L + 1 ? 2 + (c.lvl - L) : 10 + (L - c.lvl));
  return open.slice().sort((a, b) => score(a) - score(b) || LAB.indexOf(a) - LAB.indexOf(b))[0];
}
function labCur(t) {
  const st = labState();
  let cur = st.cur[t];
  if (!cur || !LAB.some(c => c.id === cur.id)) {
    const c = labPick(t);
    cur = st.cur[t] = c ? { id: c.id, step: 'task', help: 0 } : null;
  }
  return cur;
}
// `code` and ```blocks``` in card text, safely
function labText(host, text) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  String(text).split('```').forEach((part, i) => {
    if (i % 2) { const pre = el('pre', 'lab-code'); pre.textContent = part.replace(/^\n|\n$/g, ''); host.appendChild(pre); return; }
    for (const para of part.split('\n')) if (para.trim()) { const p = el('p'); p.innerHTML = inline(para.trim()); host.appendChild(p); }
  });
}
function labWhy(c) {
  const t = c.t, L = labLevel(t);
  if (t === 'nvim' || t === 'linux' || t === 'c') return 'You know ' + knownIn(t) + ' ' + (t === 'c' ? 'lines of C' : t + ' commands') + ' and finished ' + labDoneIn(t) + ' cards here: level ' + L + '. This card is level ' + c.lvl + (c.lvl > L ? ', one step ahead.' : '.');
  if (t === 'bash') return 'You know ' + knownIn('linux') + ' linux commands and finished ' + labDoneIn(t) + ' cards here: level ' + L + '. This card is level ' + c.lvl + (c.lvl > L ? ', one step ahead.' : '.');
  if (t === 'speed') return 'Your speed is ' + Math.round(typingRating() || 0) + ' wpm: level ' + L + '. This card is level ' + c.lvl + '.';
  if (t === 'accuracy') return 'Level ' + L + ' from your recent accuracy and the cards you did. This card is level ' + c.lvl + '.';
  return 'Level ' + L + ' from the cards you finished here. This card is level ' + c.lvl + '.';
}
function labFinish(c, help) {
  const st = labState(), sk = (LAB_TOPICS.find(x => x[0] === c.t) || [])[2];
  st.done[c.id] = { ts: Date.now(), help };
  delete st.checks[c.id];
  const xp = 40 + 10 * c.lvl + (help ? 0 : 20), gold = 4 + c.lvl;
  hero().gold += gold;
  bonus('lab', c.id, xp);
  let skXp = 0;
  if (sk && activeSkill() === sk) skXp = skGrant(sk, 60 + 30 * c.lvl - 15 * help);
  saveHero();
  toast('card done: +' + xp + ' xp, +' + gold + ' gold' + (skXp ? ', +' + skXp + ' ' + SKILL[sk].name.toLowerCase() + ' xp' : ''));
  settleProgress();
}
function renderLab() {
  const body = $('#lab-body'), st = labState(), t = st.topic;
  body.innerHTML = '';
  const head = el('div', 'skills-head');
  const l = el('div');
  l.appendChild(el('div', 'home-date', 'Lab'));
  l.appendChild(el('h1', '', 'Dig in. One card at a time.'));
  l.appendChild(el('p', '', 'Every day there is an assignment: a small real program in C or a real job in the linux shell, built from what you already learned. Between those, pick a topic and you get a task for your real terminal, editor or keyboard, one step past what you already know. Stuck? Ask for a hint: it points the way without giving it away. Done? Read how it is done right, then take the next card.'));
  head.appendChild(l);
  const tot = el('div', 'vfd skills-total');
  tot.appendChild(el('span', 'lbl', 'cards done'));
  const n = el('span');
  segInto(n, String(Object.keys(st.done).length), '');
  tot.appendChild(n);
  tot.appendChild(el('span', 'of', 'of ' + LAB.length + (labDoneToday() ? ', ' + labDoneToday() + ' today' : '')));
  head.appendChild(tot);
  body.appendChild(head);

  const tabs = el('div', 'lab-topics');
  const at = el('button', 'lab-topic asg-tab' + (t === 'asg' ? ' on' : ''));
  const ad = asgToday();
  at.appendChild(el('b', '', 'assignment of the day'));
  at.appendChild(el('small', '', ad.done ? 'handed in, ' + (ad.extra ? 'extra open' : 'new one tomorrow') : 'open: ' + routeName(st.route)));
  at.onclick = () => { st.topic = 'asg'; saveHero(); renderLab(); };
  tabs.appendChild(at);
  for (const [id, name, sk] of LAB_TOPICS) {
    const b = el('button', 'lab-topic' + (id === t ? ' on' : ''));
    b.dataset.topic = id;
    if (sk) b.style.setProperty('--sk', SKILL[sk].color);
    b.appendChild(el('b', '', name));
    b.appendChild(el('small', '', 'level ' + labLevel(id) + ' · ' + labDoneIn(id) + '/' + LAB.filter(c => c.t === id).length));
    b.onclick = () => { st.topic = id; st.ctopic = id; saveHero(); renderLab(); };
    tabs.appendChild(b);
  }
  body.appendChild(tabs);
  if (t === 'asg') { renderAssignment(body); return; }

  const cur = labCur(t), c = cur && LAB.find(x => x.id === cur.id);
  const wrap = el('div', 'lab-wrap');
  if (!c) {
    const card = el('div', 'lab-card done-all');
    card.appendChild(el('h2', '', 'Every ' + t + ' card is done.'));
    card.appendChild(el('p', '', 'Take another topic, or start this one over to see the cards again.'));
    const again = el('button', 'btn', 'start ' + t + ' over');
    again.onclick = () => { for (const x of LAB) if (x.t === t) delete st.done[x.id]; delete st.cur[t]; saveHero(); renderLab(); };
    card.appendChild(again);
    wrap.appendChild(card);
    body.appendChild(wrap);
    return;
  }
  const sk = (LAB_TOPICS.find(x => x[0] === t) || [])[2];
  const card = el('div', 'lab-card step-' + cur.step);
  if (sk) card.style.setProperty('--sk', SKILL[sk].color);
  const top = el('div', 'lab-top');
  top.appendChild(el('span', 'lab-tag', t + ' · level ' + c.lvl));
  if (st.done[c.id]) top.appendChild(el('span', 'lab-tag done', 'done'));
  card.appendChild(top);
  card.appendChild(el('h2', '', c.title));
  card.appendChild(el('p', 'lab-why', labWhy(c)));

  if (cur.step === 'task') {
    const checks = st.checks[c.id] || (st.checks[c.id] = []);
    const ol = el('ol', 'lab-tasks');
    c.tasks.forEach((task, i) => {
      const li = el('li', checks[i] ? 'ticked' : '');
      const box = el('button', 'lab-box', checks[i] ? '✓' : '');
      box.setAttribute('aria-label', 'mark step ' + (i + 1));
      box.onclick = () => { checks[i] = !checks[i]; saveHero(); renderLab(); };
      li.appendChild(box);
      const tx = el('span');
      labText(tx, task);
      li.appendChild(tx);
      ol.appendChild(li);
    });
    card.appendChild(ol);
    if (cur.help) {
      const hb = el('div', 'lab-hints');
      c.hints.slice(0, cur.help).forEach((h, i) => { const d = el('div', 'lab-hint'); d.appendChild(el('b', '', 'Hint ' + (i + 1) + '. ')); const s = el('span'); labText(s, h); d.appendChild(s); hb.appendChild(d); });
      card.appendChild(hb);
    }
    const acts = el('div', 'acts');
    const done = el('button', 'btn primary', 'done');
    done.id = 'lab-done';
    done.onclick = () => { if (!st.done[c.id]) labFinish(c, cur.help); cur.step = 'how'; saveHero(); renderLab(); };
    acts.appendChild(done);
    const more = cur.help < c.hints.length;
    const help = el('button', 'btn', !cur.help ? 'I need help' : more ? 'another hint' : 'no more hints');
    help.id = 'lab-help';
    help.disabled = !more;
    help.onclick = () => { cur.help++; saveHero(); renderLab(); };
    acts.appendChild(help);
    if (c.drill) { const d = el('button', 'btn quiet', 'open the drill'); d.onclick = () => startDrill(c.drill[0], c.drill[1]); acts.appendChild(d); }
    const skipB = el('button', 'btn quiet', 'a different card');
    skipB.onclick = () => { const nx = labPick(t, c.id); if (nx) { st.cur[t] = { id: nx.id, step: 'task', help: 0 }; saveHero(); renderLab(); } else toast('no other ' + t + ' card left'); };
    acts.appendChild(skipB);
    card.appendChild(acts);
    if (!cur.help) card.appendChild(el('p', 'muted lab-note', 'Hints point the way. The full answer comes after you click done, so try first.'));
  } else if (cur.step === 'how') {
    const how = el('div', 'lab-how');
    how.appendChild(el('h3', '', 'How it is done right'));
    labText(how, c.how);
    card.appendChild(how);
    const acts = el('div', 'acts');
    const read = el('button', 'btn primary', 'got it');
    read.id = 'lab-read';
    read.onclick = () => { cur.step = 'next'; saveHero(); renderLab(); };
    acts.appendChild(read);
    card.appendChild(acts);
  } else {
    const nx = labPick(t);
    card.appendChild(el('p', 'lab-next', nx ? 'Ready for the next one? It is "' + nx.title + '", level ' + nx.lvl + '.' : 'That was the last ' + t + ' card.'));
    const acts = el('div', 'acts');
    if (nx) {
      const go = el('button', 'btn primary', 'yes, next card');
      go.id = 'lab-next';
      go.onclick = () => { st.cur[t] = { id: nx.id, step: 'task', help: 0 }; saveHero(); renderLab(); };
      acts.appendChild(go);
    }
    const back = el('button', 'btn', 'read it again');
    back.onclick = () => { cur.step = 'how'; saveHero(); renderLab(); };
    acts.appendChild(back);
    const later = el('button', 'btn quiet', 'not now');
    later.onclick = () => showView('home');
    acts.appendChild(later);
    card.appendChild(acts);
  }
  wrap.appendChild(card);

  // the side: what you have done here
  const side = el('div', 'lab-side');
  side.appendChild(el('h3', '', 'Done in ' + t));
  const doneList = LAB.filter(x => x.t === t && st.done[x.id]).sort((a, b) => st.done[b.id].ts - st.done[a.id].ts);
  if (!doneList.length) side.appendChild(el('p', 'muted', 'Nothing yet. The first card is waiting.'));
  for (const x of doneList.slice(0, 12)) {
    const b = el('button', 'lab-past');
    b.appendChild(el('span', '', x.title));
    b.appendChild(el('small', '', 'level ' + x.lvl + (st.done[x.id].help ? ', with ' + st.done[x.id].help + (st.done[x.id].help === 1 ? ' hint' : ' hints') : '')));
    b.onclick = () => { st.cur[t] = { id: x.id, step: 'how', help: 0 }; saveHero(); renderLab(); };
    side.appendChild(b);
  }
  side.appendChild(el('p', 'muted', 'A card gives xp and gold. If its topic is your skill in training, it also gives skill xp: real work counts.'));
  wrap.appendChild(side);
  body.appendChild(wrap);
}
// a small teaser for the home page
function labTeaser() {
  const st = labState(), t = st.topic !== 'asg' ? st.topic : (LAB_TOPICS.some(x => x[0] === st.ctopic) ? st.ctopic : 'nvim'), cur = labCur(t), c = cur && LAB.find(x => x.id === cur.id);
  const box = el('div', 'lab-teaser');
  if (!c) { box.appendChild(el('span', '', 'All ' + t + ' cards done.')); return box; }
  box.appendChild(el('b', '', c.title));
  box.appendChild(el('span', '', t + ', level ' + c.lvl + (cur.step === 'task' ? '' : ', done')));
  const b = el('button', 'btn small', cur.step === 'task' ? 'open the card' : 'next card');
  b.onclick = () => { st.topic = t; saveHero(); showView('lab'); };
  box.appendChild(b);
  return box;
}

/* ------------------------------------------------------------------ the assignment of the day */
// a school style practical task for the C or the linux route, built from what you already learned.
// one a day; after handing it in you read the model solution, and extra ones pay half.
const routeName = r => (ROUTES.find(x => x[0] === r) || [r, r])[1];
const routeSkill = r => (ROUTES.find(x => x[0] === r) || [])[2];
let asgPeek = null;
function unitKnown(route, unit) {
  const st = labState();
  if (PROJECTS.some(p => p.r === route && st.pdone[p.id] && p.needs.includes(unit))) return true;
  const deck = DECKS[route];
  if (!deck) return false;
  const cards = deck.cards.filter(c => c.cat === unit && !c.own);
  return cards.length > 0 && cards.filter(c => srsOf(c)).length / cards.length >= 0.3;
}
const asgDoneIn = r => PROJECTS.filter(p => p.r === r && labState().pdone[p.id]).length;
const asgDoneToday = () => Object.values(labState().pdone).filter(d => d && dayNum(dayKey(d.ts)) === todayNum()).length;
function asgLevel(r) { return Math.max(1, Math.min(7, 1 + Math.floor(asgDoneIn(r) / 3) + (labState().boost[r] || 0))); }
const asgReady = p => p.needs.every(u => unitKnown(p.r, u)) || p.lvl <= asgLevel(p.r);
// the level to aim for: your level, or one above it when your deck knowledge already goes further
function asgTarget(r) {
  const L = asgLevel(r), known = PROJECTS.filter(p => p.r === r && p.needs.every(u => unitKnown(r, u)));
  const kMax = known.length ? Math.max(...known.map(p => p.lvl)) : 0;
  return Math.max(L, Math.min(kMax, L + 1));
}
function asgPick(r, salt, skip) {
  const st = labState();
  const open = PROJECTS.filter(p => p.r === r && !st.pdone[p.id] && p.id !== skip);
  if (!open.length) return null;
  const ready = open.filter(asgReady), pool = ready.length ? ready : open;
  const T = asgTarget(r);
  let cand = pool.filter(p => p.lvl <= T && p.lvl >= T - 1);
  if (!cand.length) {
    const best = Math.min(...pool.map(p => Math.abs(p.lvl - T)));
    cand = pool.filter(p => Math.abs(p.lvl - T) === best);
  }
  const rnd = seeded(todayNum() * 131 + (salt || 0) * 17 + (r === 'c' ? 3 : 5));
  return cand[Math.floor(rnd() * cand.length)];
}
function asgToday() {
  const st = labState(), today = todayNum();
  let a = st.asg;
  if (!a || typeof a !== 'object' || a.day !== today) a = st.asg = { day: today, route: st.route, id: null, step: 'brief', help: 0, code: '', handed: 0, swapped: 0, n: 0 };
  if (a.route !== st.route && a.step === 'brief') { a.route = st.route; a.id = null; a.help = 0; a.code = ''; }
  if (a.step === 'brief' && (!a.id || !PROJECTS.some(p => p.id === a.id) || st.pdone[a.id])) {
    const p = asgPick(a.route, a.n + a.swapped * 7);
    a.id = p ? p.id : null;
  }
  return { a, p: PROJECTS.find(p => p.id === a.id) || null, done: a.handed > 0, extra: a.handed > 0 && a.step === 'brief' };
}
function asgHandIn(p) {
  const st = labState(), a = st.asg, extra = a.handed > 0;
  let xp = Math.max(80, 120 + 40 * p.lvl - 20 * a.help), gold = 12 + 4 * p.lvl;
  if (extra) { xp = Math.round(xp / 2); gold = Math.round(gold / 2); }
  st.pdone[p.id] = { ts: Date.now(), help: a.help, code: String(a.code || '').slice(0, 20000), extra };
  delete st.checks['asg:' + p.id];
  a.handed++;
  a.step = 'review';
  hero().gold += gold;
  bonus('lab', 'asg:' + p.id, xp);
  const sk = routeSkill(p.r);
  let skXp = 0;
  if (sk && activeSkill() === sk) skXp = skGrant(sk, (150 + 60 * p.lvl) * (extra ? 0.5 : 1));
  saveHero();
  toast('assignment handed in: +' + xp + ' xp, +' + gold + ' gold' + (skXp ? ', +' + skXp + ' ' + SKILL[sk].name.toLowerCase() + ' xp' : ''));
  settleProgress();
}
// how did it go: moves the level of the next assignments
function asgGrade(p, g) {
  const st = labState(), r = p.r;
  st.boost[r] = Math.max(-2, Math.min(3, (st.boost[r] || 0) + g));
  if (st.pdone[p.id]) st.pdone[p.id].grade = g;
  st.asg.step = 'done';
  saveHero();
  renderLab();
}
function asgHead(card, p, extraTag) {
  const top = el('div', 'lab-top');
  top.appendChild(el('span', 'lab-tag', routeName(p.r) + ' · assignment · level ' + p.lvl));
  if (extraTag) top.appendChild(el('span', 'lab-tag', 'extra, half reward'));
  if (labState().pdone[p.id]) top.appendChild(el('span', 'lab-tag done', 'handed in'));
  card.appendChild(top);
  card.appendChild(el('h2', '', p.title));
  const known = p.needs.filter(u => unitKnown(p.r, u)), fresh = p.needs.filter(u => !unitKnown(p.r, u));
  let why = '';
  if (known.length) why += 'Uses what you learned: ' + known.join(', ') + '. ';
  if (fresh.length) why += 'New ground: ' + fresh.join(', ') + ' (in the ' + routeName(p.r) + ' deck, and the hints help).';
  card.appendChild(el('p', 'lab-why', why.trim()));
}
function asgSection(card, title) { card.appendChild(el('h3', 'asg-h', title)); }
function asgSolution(card, p, mine) {
  asgSection(card, 'Model solution');
  const pre = el('pre', 'lab-code asg-sol');
  pre.textContent = p.sol;
  card.appendChild(pre);
  const how = el('div', 'lab-how');
  how.appendChild(el('h3', '', 'How it is done right'));
  labText(how, p.notes);
  card.appendChild(how);
  if (mine) {
    const d = el('details', 'asg-mine');
    d.appendChild(el('summary', '', 'your version'));
    const m = el('pre', 'lab-code');
    m.textContent = mine;
    d.appendChild(m);
    card.appendChild(d);
  }
  if (p.stretch && p.stretch.length) {
    asgSection(card, 'Want more? Extra credit');
    const ul = el('ul', 'asg-list');
    for (const x of p.stretch) { const li = el('li'); labText(li, x); ul.appendChild(li); }
    card.appendChild(ul);
  }
}
function renderAssignment(body) {
  const st = labState(), { a, p, done, extra } = asgToday(), sk = routeSkill(st.route);
  // pick the route
  const routes = el('div', 'asg-routes');
  routes.appendChild(el('span', 'lbl', 'my route'));
  for (const [id, name] of ROUTES) {
    const all = PROJECTS.filter(x => x.r === id);
    const b = el('button', 'chip' + (st.route === id ? ' on' : ''));
    b.appendChild(el('b', '', name));
    b.appendChild(document.createTextNode(' ' + asgDoneIn(id) + '/' + all.length + ' done, ' + all.filter(x => !st.pdone[x.id] && asgReady(x)).length + ' open to you'));
    b.onclick = () => { st.route = id; asgPeek = null; saveHero(); renderLab(); };
    routes.appendChild(b);
  }
  body.appendChild(routes);

  const wrap = el('div', 'lab-wrap');
  const card = el('div', 'lab-card asg-card');
  if (sk) card.style.setProperty('--sk', SKILL[sk].color);
  const peek = asgPeek && PROJECTS.find(x => x.id === asgPeek);
  if (peek) {
    asgHead(card, peek);
    labText(card, peek.brief);
    asgSolution(card, peek, (st.pdone[peek.id] || {}).code);
    const acts = el('div', 'acts');
    const back = el('button', 'btn primary', 'back to today');
    back.onclick = () => { asgPeek = null; renderLab(); };
    acts.appendChild(back);
    card.appendChild(acts);
  } else if (!p && a.step === 'brief') {
    card.appendChild(el('h2', '', 'Every ' + routeName(st.route) + ' assignment is handed in.'));
    card.appendChild(el('p', '', 'That is the whole route. Switch to the other one, or start this one over and try to beat your old solutions.'));
    const again = el('button', 'btn', 'start the ' + routeName(st.route) + ' route over');
    again.onclick = () => { for (const x of PROJECTS) if (x.r === st.route) delete st.pdone[x.id]; a.id = null; saveHero(); renderLab(); };
    card.appendChild(again);
  } else if (a.step === 'brief') {
    asgHead(card, p, extra);
    labText(card, p.brief);
    asgSection(card, 'Your program must');
    const checks = st.checks['asg:' + p.id] || (st.checks['asg:' + p.id] = []);
    const ol = el('ol', 'lab-tasks');
    p.spec.forEach((task, i) => {
      const li = el('li', checks[i] ? 'ticked' : '');
      const box = el('button', 'lab-box', checks[i] ? '✓' : '');
      box.setAttribute('aria-label', 'mark requirement ' + (i + 1));
      box.onclick = () => { checks[i] = !checks[i]; saveHero(); renderLab(); };
      li.appendChild(box);
      const tx = el('span');
      labText(tx, task);
      li.appendChild(tx);
      ol.appendChild(li);
    });
    card.appendChild(ol);
    if (p.run) {
      asgSection(card, 'Example run');
      const pre = el('pre', 'lab-code');
      pre.textContent = p.run;
      card.appendChild(pre);
    }
    if (a.help) {
      const hb = el('div', 'lab-hints');
      p.hints.slice(0, a.help).forEach((h, i) => { const d = el('div', 'lab-hint'); d.appendChild(el('b', '', 'Hint ' + (i + 1) + '. ')); const s = el('span'); labText(s, h); d.appendChild(s); hb.appendChild(d); });
      card.appendChild(hb);
    }
    asgSection(card, 'Your work (optional)');
    const ta = el('textarea', 'asg-code');
    ta.id = 'asg-code';
    ta.spellcheck = false;
    ta.placeholder = 'Write it in your own editor and terminal. Paste your code or commands here if you want to keep them and compare with the model solution.';
    ta.value = a.code || '';
    ta.oninput = () => { a.code = ta.value; clearTimeout(ta._t); ta._t = setTimeout(saveHero, 800); };
    ta.onkeydown = e => e.stopPropagation();
    card.appendChild(ta);
    const acts = el('div', 'acts');
    const hand = el('button', 'btn primary', 'hand it in');
    hand.id = 'asg-hand';
    hand.onclick = () => { a.code = ta.value; asgHandIn(p); renderLab(); };
    acts.appendChild(hand);
    const more = a.help < p.hints.length;
    const help = el('button', 'btn', !a.help ? 'I need help' : more ? 'another hint' : 'no more hints');
    help.id = 'asg-help';
    help.disabled = !more;
    help.onclick = () => { a.code = ta.value; a.help++; saveHero(); renderLab(); };
    acts.appendChild(help);
    if (!a.swapped) {
      const sw = el('button', 'btn quiet', 'a different one');
      sw.title = 'once a day';
      sw.onclick = () => {
        const nx = asgPick(a.route, a.n + 7, p.id);
        if (!nx) { toast('no other assignment open'); return; }
        a.swapped = 1; a.id = nx.id; a.help = 0; a.code = ''; saveHero(); renderLab();
      };
      acts.appendChild(sw);
    }
    const harder = el('button', 'btn quiet', 'too easy, harder please');
    harder.onclick = () => {
      st.boost[a.route] = Math.min(3, (st.boost[a.route] || 0) + 1);
      const nx = asgPick(a.route, a.n + 13, p.id);
      if (nx && nx.lvl > p.lvl) { a.id = nx.id; a.help = 0; a.code = ''; toast('level up: here is a harder one'); }
      else toast('this is the hardest open one right now');
      saveHero(); renderLab();
    };
    acts.appendChild(harder);
    card.appendChild(acts);
    card.appendChild(el('p', 'muted lab-note', 'Work in your real editor and terminal. Hints point the way. The model solution comes after you hand it in, so try first.'));
  } else if (a.step === 'review') {
    asgHead(card, p);
    asgSolution(card, p, (st.pdone[p.id] || {}).code);
    asgSection(card, 'How did it go?');
    const acts = el('div', 'acts');
    for (const [g, label, tip] of [[1, 'nailed it', 'the next ones get harder'], [0, 'got it done', 'keep the level'], [-1, 'it was hard', 'the next ones get a bit easier']]) {
      const b = el('button', 'btn' + (g === 0 ? ' primary' : ''), label);
      b.title = tip;
      b.dataset.grade = g;
      b.onclick = () => asgGrade(p, g);
      acts.appendChild(b);
    }
    card.appendChild(acts);
  } else {
    const last = p || {};
    card.appendChild(el('div', 'lab-top')).appendChild(el('span', 'lab-tag done', 'handed in today'));
    card.appendChild(el('h2', '', last.title ? '"' + last.title + '" is done.' : 'Done for today.'));
    card.appendChild(el('p', 'lab-next', 'A new assignment waits tomorrow. Bored before then? Take an extra one (half reward), or a lab card in between.'));
    const acts = el('div', 'acts');
    const nx = asgPick(st.route, a.n + 1);
    if (nx) {
      const one = el('button', 'btn primary', 'one more assignment');
      one.id = 'asg-extra';
      one.onclick = () => { a.n++; a.route = st.route; a.id = null; a.step = 'brief'; a.help = 0; a.code = ''; saveHero(); renderLab(); };
      acts.appendChild(one);
    }
    if (p) { const again = el('button', 'btn', 'read the solution again'); again.onclick = () => { asgPeek = p.id; renderLab(); }; acts.appendChild(again); }
    const card2 = el('button', 'btn quiet', 'a lab card instead');
    card2.onclick = () => { st.topic = st.route === 'c' ? 'c' : 'bash'; saveHero(); renderLab(); };
    acts.appendChild(card2);
    card.appendChild(acts);
  }
  wrap.appendChild(card);

  // the side: what unlocks next, and what you handed in
  const side = el('div', 'lab-side');
  const locked = PROJECTS.filter(x => x.r === st.route && !st.pdone[x.id] && !asgReady(x)).sort((x, y) => x.lvl - y.lvl);
  side.appendChild(el('h3', '', 'Unlock more'));
  side.appendChild(el('p', 'muted', 'Your level here is ' + asgLevel(st.route) + '. It grows with every 3 assignments, with "nailed it", and with what you learn in the ' + routeName(st.route) + ' deck.'));
  const units = [];
  for (const x of locked) for (const u of x.needs) if (!unitKnown(x.r, u) && !units.includes(u)) units.push(u);
  if (!locked.length) side.appendChild(el('p', 'muted', 'Everything in this route is open to you.'));
  for (const u of units.slice(0, 4)) {
    const n = locked.filter(x => x.needs.includes(u)).length;
    const b = el('button', 'lab-past');
    b.appendChild(el('span', '', 'learn ' + u));
    b.appendChild(el('small', '', 'opens up to ' + n + (n === 1 ? ' assignment' : ' assignments') + ', practise it in the deck'));
    b.onclick = () => startDrill(st.route, { set: DECKS[st.route].units.some(v => v.name === u) ? u : 'path', show: false });
    side.appendChild(b);
  }
  const past = PROJECTS.filter(x => x.r === st.route && st.pdone[x.id]).sort((x, y) => st.pdone[y.id].ts - st.pdone[x.id].ts);
  side.appendChild(el('h3', 'asg-side-h', 'Handed in'));
  if (!past.length) side.appendChild(el('p', 'muted', 'Nothing yet. Today is a good day for the first.'));
  for (const x of past.slice(0, 12)) {
    const b = el('button', 'lab-past');
    b.appendChild(el('span', '', x.title));
    const d = st.pdone[x.id];
    b.appendChild(el('small', '', 'level ' + x.lvl + (d.help ? ', ' + d.help + (d.help === 1 ? ' hint' : ' hints') : '') + (d.grade === 1 ? ', nailed it' : d.grade === -1 ? ', was hard' : '')));
    b.onclick = () => { asgPeek = x.id; renderLab(); };
    side.appendChild(b);
  }
  wrap.appendChild(side);
  body.appendChild(wrap);
}
// a line for the home page
function asgTeaser() {
  const st = labState(), { a, p, done } = asgToday();
  const box = el('div', 'lab-teaser');
  if (done && a.step !== 'brief') {
    box.appendChild(el('b', '', 'Assignment handed in'));
    box.appendChild(el('span', '', 'A new one tomorrow. Extra ones are open if you are bored.'));
  } else if (p) {
    box.appendChild(el('b', '', p.title));
    box.appendChild(el('span', '', (done ? 'extra ' : '') + routeName(p.r) + ' assignment, level ' + p.lvl + (a.step === 'review' ? ', read the solution' : done ? ', today\'s is handed in' : '')));
  } else {
    box.appendChild(el('span', '', 'Every ' + routeName(st.route) + ' assignment is done.'));
  }
  const b = el('button', 'btn small' + (!done ? ' primary' : ''), !done ? 'open the assignment' : 'to the lab');
  b.onclick = () => { st.topic = 'asg'; saveHero(); showView('lab'); };
  box.appendChild(b);
  return box;
}
