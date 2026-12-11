// the coach tab: your day, 2 to 3 hours, built from what you are learning right now.
// the order follows the research: a short typing warm-up (motor skills grow with short daily practice),
// retrieval first (the descent: due cards and today's new card), then use it for real (a mini project in a
// real terminal, built from your hot cards: applying is what transfers), a break, a mixed challenge, and a
// second retrieval later in the day (spacing inside the day; cards in their learning steps finish them).
const GM_PLAN_HOURS = { '2': [15, 30, 45, 5, 10, 15], '2.5': [15, 35, 60, 10, 10, 20], '3': [20, 40, 75, 10, 15, 20] };
const GM_PLAN_DECKS = ['tmux', 'linux', 'git', 'nvim', 'c', 'net'];
const gmPlanDay = () => (typeof gmDayNow === 'function' ? gmDayNow() : Math.floor(Date.now() / 864e5));
function gmPlanRec() {
  const C = gmState(), d = gmPlanDay();
  if (!C.plan || C.plan.d !== d) C.plan = { d, done: {}, steps: {}, shown: {} };
  return C.plan;
}
// the hot cards of a subject: in their learning steps, due, tagged hard, then the ones you are about to need
function gmPlanHot(deck, n) {
  const C = gmState(), hard = C.hard || {};
  const cs = gmLevelPool(null).filter(c => c.deck === deck && c.keys && !c.vs);
  const score = c => (typeof gmLrnIs === 'function' && gmLrnIs(c.id) ? 100 : 0) + (gmReady(c) >= 1 ? 50 + gmReady(c) * 5 : gmReady(c) * 20) + (hard[c.id] ? 30 : 0) + (gmBox(c) <= 1 ? 10 : 0);
  return cs.map(c => [c, score(c) + Math.random()]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}
// a project a day, all six subjects in one story
// the cards a step needs (exact keys of the deck). every project shares the base, and adds its own
const GM_PROJ_BASE = {
  tmux: ['tmux new -s work', '<C-b>%', '<C-b>o'],
  linux: ['mkdir demo', 'cd projects', 'touch notes.txt', 'ls -la'],
  git: ['git init', 'git add .', 'git commit -m "first commit"', 'git switch -c feature'],
  nvim: ['i', 'o', 'dd', 'yy', 'p', 'u', ':w<CR>', ':wq<CR>'],
  c: ['#include <stdio.h>', 'int main(void) {', 'printf("hello\\n");', 'return 0;', 'gcc -Wall -Wextra -o app main.c', './app'],
  net: [],
  git2: ['git commit -am "fix typo"', 'git switch main', 'git merge feature', 'git log --oneline --graph --all'],
};
const GM_PROJ = [
  { ico: '📜', name: 'Log watcher', c: 'reads `app.log` and prints how many lines contain "error"', net: 'download a page with curl into `app.log`, then append a few lines with "error" yourself', files: 'app.log, watch.c', need: { net: ['curl -o page.html https://example.org'], linux: ['echo done >> log.txt', 'grep -c error app.log'] } },
  { ico: '🗒️', name: 'Tiny notes CLI', c: 'appends its first argument as a line to `notes.txt` and prints all notes when called without one', net: 'look up the IP of a site you like and save it as your first note', files: 'notes.c, notes.txt', need: { net: ['dig +short example.org'], linux: ['cat config.yml', 'echo done >> log.txt'], c: ['int main(int argc, char **argv) {'] } },
  { ico: '📦', name: 'Backup script', c: 'copies a file byte by byte (fopen, fgetc, fputc) to `<name>.bak`', net: 'check which ports are listening on your machine and save the list in `ports.txt`, then back it up', files: 'backup.c, ports.txt', need: { net: ['nc -zv example.org 80'], linux: ['cp notes.txt backup.txt'], c: ['#include <stdlib.h>'] } },
  { ico: '🌡️', name: 'Weather fetcher', c: 'reads a number from stdin and prints it as Celsius and Fahrenheit, with a warning above 30', net: 'fetch the weather for your city with curl (wttr.in) and save it to `weather.txt`', files: 'temp.c, weather.txt', need: { net: ['curl https://example.org', 'curl -o page.html https://example.org'], c: ['printf("%d %f\\n", count, ratio);'] } },
  { ico: '🔎', name: 'Port report', c: 'reads `ports.txt` line by line and prints only the lines with a port above 1024', net: 'list the open ports and the processes behind them into `ports.txt`', files: 'report.c, ports.txt', need: { net: ['nc -zv example.org 80', 'nc -l 9000'], linux: ['grep error app.log', 'ls > files.txt'] } },
  { ico: '🧮', name: 'Word counter', c: 'counts lines, words and characters of a file given as argument (like wc)', net: 'download a text (a README from github) with curl to count', files: 'count.c, readme.txt', need: { net: ['curl -o page.html https://example.org'], linux: ['wc -l app.log', 'ls | wc -l'], c: ['int main(int argc, char **argv) {'] } },
  { ico: '🎲', name: 'Dice roller', c: 'rolls N dice (argument) with rand, prints each roll and the sum', net: 'ping a host 3 times and use the last digit of the time as the seed in a comment', files: 'dice.c', need: { net: ['ping -c 3 example.org'], c: ['#include <stdlib.h>', 'int main(int argc, char **argv) {'] } },
  { ico: '🗂️', name: 'File organizer', c: 'prints the extension of every file name given as arguments (strrchr)', net: 'download two files of different types (an image and a text) to sort', files: 'ext.c', need: { net: ['wget https://example.org/file.zip'], linux: ['mkdir -p src/utils', 'mv old.txt new.txt'], c: ['#include <string.h>', 'int main(int argc, char **argv) {'] } },
  { ico: '🔐', name: 'Password checker', c: 'checks a password from stdin: length 12+, a digit, an upper case letter; prints ok or what is missing', net: 'show the TLS certificate of a site you use and note who issued it', files: 'pw.c', need: { net: ['openssl s_client -connect example.org:443'], c: ['#include <string.h>'] } },
  { ico: '💬', name: 'Echo server', c: 'a tiny server: socket, bind, listen, accept, read a line, write it back', net: 'connect to it with nc from the second pane and say hello', files: 'echo.c', need: { net: ['nc -l 9000', 'nc localhost 9000'], tmux: ['<C-b>"'], c: ['#include <stdlib.h>', 'gcc -g -fsanitize=address -o app main.c'] } },
];
// the project of the day is built from the cards you HAVE: a themed project when you own at least 80% of
// what it needs, otherwise a practice sandbox made only of your own cards. never half a project of unknowns:
// a card you do not have shows up at most as an optional stretch
const GM_PLAN_ORDER = ['tmux', 'linux', 'git', 'nvim', 'c', 'net', 'git2'];
const GM_PLAN_TITLE = { tmux: '🪟 Set up', linux: '🐧 Files and folders', git: '🌿 The repo', nvim: '📝 Edit', c: '⚙️ C', net: '🌐 Network', git2: '🌿 Wrap it up' };
function gmPlanIsHot(c) { const C = gmState(), m = typeof gmMem === 'function' ? gmMem(c.id) : null; return (typeof gmLrnIs === 'function' && gmLrnIs(c.id)) || (!!m && gmReady(c) >= 1) || !!(C.hard || {})[c.id]; }
// your practical cards of a subject: hot first, then in learning order (so git goes init, add, commit, branch, merge)
// n of them: the hot ones first, the rest rotates day by day (so every day practises other cards), then shown
// in learning order again
function gmPlanOwned(deck, n) {
  const path = typeof gmPath === 'function' ? gmPath(deck).map(c => c.id) : [], at = id => { const i = path.indexOf(id); return i < 0 ? 999 : i; };
  const all = gmLevelPool(null).filter(c => c.deck === deck && c.keys && !c.vs && !c.stmt && (deck === 'c' || typeof gmRunTypable !== 'function' || gmRunTypable(c)));
  const hot = all.filter(gmPlanIsHot), rest = all.filter(c => !gmPlanIsHot(c));
  const rng = typeof seeded === 'function' ? seeded(gmPlanDay() * 977 + deck.length * 31) : Math.random;
  const mixed = rest.map(c => [rng(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return hot.sort((a, b) => at(a.id) - at(b.id)).concat(mixed).slice(0, n || all.length).sort((a, b) => at(a.id) - at(b.id));
}
function gmPlanByKey() { const m = {}; for (const c of gmPool()) m[c.deck + '|' + c.keys] = m[c.deck + '|' + c.keys] || c; return m; }
function gmPlanThemeNeeds(P, byKey) {
  const out = {};
  for (const dk of GM_PLAN_ORDER) { const deck = dk === 'git2' ? 'git' : dk; out[dk] = (GM_PROJ_BASE[dk] || []).concat((P.need || {})[dk] || []).map(k => byKey[deck + '|' + k]).filter(Boolean); }
  return out;
}
function gmPlanProject() {
  const rec = gmPlanRec(), C = gmState(), d = gmPlanDay(), byKey = gmPlanByKey();
  // decided once a day, so the project does not change under your hands
  if (!rec.pj) {
    const own = id => C.intro.includes(id);
    const scored = GM_PROJ.map((P, i) => { const n = gmPlanThemeNeeds(P, byKey), all = [...new Set(Object.values(n).flat())]; return { i, cov: all.length ? all.filter(c => own(c.id)).length / all.length : 0 }; });
    const ok = scored.filter(x => x.cov >= 0.8);
    rec.pj = ok.length ? { mode: 'theme', i: ok[((d % ok.length) + ok.length) % ok.length].i } : { mode: 'sandbox' };
  }
  const tasks = {}, stretch = [];
  if (rec.pj.mode === 'theme') {
    const P = GM_PROJ[rec.pj.i], n = gmPlanThemeNeeds(P, byKey);
    for (const dk of GM_PLAN_ORDER) { tasks[dk] = n[dk].filter(c => C.intro.includes(c.id)); stretch.push(...n[dk].filter(c => !C.intro.includes(c.id))); }
    const slug = P.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
    const text = {
      tmux: 'Start a tmux session for `' + slug + '` with two panes: the editor on the left, a shell on the right.',
      linux: 'Work in your sandbox folder and create what the project needs (' + P.files + ').',
      git: 'Make it a git repo, add the files and make a first commit. Then a branch for your work.',
      nvim: 'Write the program in nvim. Use these on purpose while you edit.',
      c: 'A C program that ' + P.c + '. Compile with -Wall -Wextra, run it, fix every warning.',
      net: P.net + '.',
      git2: 'Commit on your branch, merge it back, look at the history. 3 lines in README.md: what you built, what you used, what was hard.',
    };
    return { mode: 'theme', ico: P.ico, name: P.name, tasks, stretch: stretch.slice(0, 2), text };
  }
  // the sandbox: your own cards, a few per subject (git a few more, split in two steps)
  for (const dk of ['tmux', 'linux', 'git', 'nvim', 'c', 'net']) tasks[dk] = gmPlanOwned(dk, dk === 'git' ? 6 : dk === 'c' ? 5 : 4);
  tasks.git2 = tasks.git.slice(3); tasks.git = tasks.git.slice(0, 3);
  const text = {
    tmux: 'Do these in tmux. Keep the session open for the rest of the project.',
    linux: 'In the sandbox folder (made by the setup line above), do each of these for real.',
    git: 'In the sandbox folder.',
    nvim: 'Open `notes.txt` (or `src/main.c`) in nvim and do each of these.',
    c: 'Write these lines into `src/main.c` (in nvim), then compile and run it.',
    net: 'In the second pane.',
    git2: 'Then these.',
  };
  return { mode: 'sandbox', ico: '🧪', name: 'Practice sandbox', tasks, stretch: [], text };
}
// one line that makes the sandbox: the files your cards talk about (app.log with errors, notes.txt, config.yml, src/)
function gmPlanSetup() {
  const d = new Date(gmNow()), tag = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // every input file and folder your cards talk about (outputs like backup.txt or files.txt your commands make themselves)
  return String.raw`mkdir -p ~/practice/${tag}/{src,build,public,projects} && cd ~/practice/${tag} && printf 'start\nerror: disk full\ninfo: ok\ndebug: x\nerror: timeout\n' > app.log && cp app.log big.log && printf 'cc main.c\nwarning: unused x\n' > build.log && printf 'name: demo\nport: 8080\n' > config.yml && echo 'first note' > notes.txt && printf 'carol\nada\nbob\nada\n' > names.txt && printf 'id,name\n1,ada\n2,bob\n' > data.csv && echo 'foo bar foo' > in.txt && echo a > a.txt && echo b > b.txt && head -c 64 /dev/urandom > data.bin && printf '#!/bin/sh\necho deployed\n' > deploy.sh && touch old.txt && printf '#include <stdio.h>\n\nint main(void) {\n    return 0;\n}\n' > src/main.c && printf '// TODO: test this\n' > src/util.c && cp src/main.c main.c && tar -czf app.tar.gz src && { zip -qr app.zip src && cp app.zip data.zip && cp app.zip site.zip; } 2>/dev/null; ls`;
}
function gmPlanCode(s) { const f = document.createDocumentFragment(); String(s).split('`').forEach((p, i) => f.appendChild(i % 2 ? el('code', '', p) : document.createTextNode(p))); return f; }

/* ------------------------------------------------------------------ the page */
function renderPlan() {
  const body = $('#plan-body'); if (!body) return;
  body.innerHTML = '';
  if (!DB || !DB.hero) { body.appendChild(el('p', 'muted', 'Start once on the home page first.')); return; }
  const rec = gmPlanRec(), h = lsGet('coach.h', '2.5'), mins = GM_PLAN_HOURS[h] || GM_PLAN_HOURS['2.5'];
  const head = el('div', 'pl-head');
  const t = el('div');
  t.appendChild(el('div', 'home-date', 'Your day · ' + new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })));
  t.appendChild(el('h1', '', 'Today\'s plan'));
  const due = typeof gmDueCount === 'function' ? gmDueCount() : 0, lc = typeof gmLrnCounts === 'function' ? gmLrnCounts() : { learning: 0 };
  t.appendChild(el('p', 'lead', 'Typing, retrieval, real use, a challenge, and retrieval again. Right now: 📚 ' + due + ' due · ✨ ' + lc.learning + ' learning · today\'s project uses your hottest cards of every subject.'));
  head.appendChild(t);
  const seg = el('div', 'seg-ctl');
  for (const k of ['2', '2.5', '3']) { const b = el('button', k === h ? 'on' : '', k + ' h'); b.onclick = () => { lsSet('coach.h', k); renderPlan(); }; seg.appendChild(b); }
  head.appendChild(seg);
  body.appendChild(head);
  // the blocks
  const R = typeof gmRunState === 'function' ? gmRunState() : null;
  const go = {
    // today's typing session, or (when it is done) free typing practice
    typing: () => { lsSet('session.min', mins[0] <= 10 ? 10 : mins[0] <= 20 ? 20 : 30); if (typeof sessionDoneToday === 'function' && sessionDoneToday()) { showView('typing'); return; } showView('home'); if (typeof startSession === 'function') startSession(); },
    descent: () => { showView('levels'); if (gmRunState()) gmRunContinue(); else gmRunStart(); },
    project: () => { const p = document.querySelector('.pl-proj'); if (p) p.scrollIntoView({ behavior: 'smooth' }); },
    // the practical test needs cards at level 4; until then the C / linux assignment of the lab
    test: () => { showView('levels'); if (typeof exStart === 'function') exStart(); if (typeof EX === 'undefined' || !EX) { showView('lab'); if (typeof toast === 'function') toast('the practical test opens with cards at level 4: today the lab assignment instead'); } },
  };
  const blocks = [
    ['warm', '⌨️', 'Typing warm-up', mins[0], 'Short and every day: speed grows with daily practice, not long sessions. Accuracy first (97%+), speed follows.', 'start typing', go.typing],
    ['d1', '⛏️', 'Descent: retrieval', mins[1], 'Due cards first, and today\'s new card. Write your answers: recall builds memory, picking does not.' + (gmState().lastRun && gmState().lastRun.weak ? ' Tip: pick 🎯 focus ' + SUBJ_NAME[gmState().lastRun.weak] + ' in the hero pick, your weakest subject last run.' : ''), R ? 'continue the descent' : 'start a descent', go.descent],
    ['proj', '🛠️', 'Mini project: use it for real', mins[2], 'In a real terminal: every subject, with your hot cards. Doing it is what makes it stick and makes you fast.', 'to the project', go.project],
    ['break', '☕', 'Break', mins[3], 'Stand up, look away from the screen. A break helps what you just did settle.', null, null],
    ['test', '🧪', 'Practical test', mins[4], 'A mixed task that fits your level: everything at once, like real work (until your cards reach level 4: the lab assignment).', 'start the test', go.test],
    ['d2', '⛏️', 'Descent: second round', mins[5], 'Later in the day, again: cards in their learning steps finish them here, and spacing inside the day helps.', R ? 'continue the descent' : 'start a descent', go.descent],
  ];
  const doneN = blocks.filter(b => rec.done[b[0]]).length;
  const prog = el('div', 'pl-prog'), pf = el('i'); pf.style.width = Math.round(doneN / blocks.length * 100) + '%'; prog.appendChild(pf);
  prog.appendChild(el('span', '', doneN + ' of ' + blocks.length + ' done · about ' + mins.reduce((a, b) => a + b, 0) + ' minutes'));
  body.appendChild(prog);
  const list = el('div', 'pl-list');
  let clock = 0;
  for (const [id, ico, name, m, why, btn, fn] of blocks) {
    const b = el('div', 'pl-block' + (rec.done[id] ? ' done' : ''));
    b.appendChild(el('span', 'pl-time', clock + '′'));
    clock += m;
    b.appendChild(el('span', 'pl-ico', ico));
    const tx = el('div', 'pl-t');
    const hh = el('div', 'pl-h'); hh.appendChild(el('b', '', name)); hh.appendChild(el('small', '', m + ' min')); tx.appendChild(hh);
    tx.appendChild(el('span', 'pl-why', why));
    b.appendChild(tx);
    const act = el('div', 'pl-act');
    if (btn && fn) { const s = el('button', 'btn small primary', '▶ ' + btn); s.onclick = fn; act.appendChild(s); }
    const ck = el('button', 'btn small pl-ck', rec.done[id] ? '✓ done' : 'mark done');
    ck.onclick = () => { rec.done[id] = !rec.done[id]; if (rec.done[id] && typeof gmXpAdd === 'function') gmXpAdd(10); gmSave(); renderPlan(); };
    act.appendChild(ck);
    b.appendChild(act);
    list.appendChild(b);
  }
  body.appendChild(list);
  body.appendChild(gmPlanProjEl());
  const more = el('p', 'muted small pl-more');
  more.appendChild(document.createTextNode('More: '));
  const a = el('a', '', 'the typing coaching report'); a.href = '#'; a.onclick = e => { e.preventDefault(); showView('coach'); };
  more.appendChild(a);
  more.appendChild(document.createTextNode(' · the C and linux assignments are in more → lab.'));
  body.appendChild(more);
}
function gmPlanProjEl() {
  const rec = gmPlanRec(), pr = gmPlanProject(), C = gmState();
  const box = el('section', 'pl-proj');
  const h = el('div', 'pl-proj-h');
  h.appendChild(el('span', 'ico', pr.ico));
  const t = el('div'); t.appendChild(el('small', '', 'today\'s mini project')); t.appendChild(el('h2', '', pr.name)); h.appendChild(t);
  box.appendChild(h);
  const steps = GM_PLAN_ORDER.filter(dk => (pr.tasks[dk] || []).length || (pr.mode === 'theme' && dk === 'c'));
  const nTasks = steps.reduce((a, dk) => a + (pr.tasks[dk] || []).length, 0);
  const sum = el('div', 'pl-need');
  sum.appendChild(el('b', '', nTasks + ' tasks'));
  sum.appendChild(el('span', '', (pr.mode === 'theme' ? 'a real little project, and you have the cards for it' : 'made only of cards you have (hot ones first)') + ' · about ' + Math.max(15, nTasks * 3) + ' min'));
  box.appendChild(sum);
  // the setup line: the files your cards talk about
  const su = el('div', 'pl-setup');
  su.appendChild(el('small', '', '1. paste this into your terminal: it makes today\'s sandbox'));
  const line = gmPlanSetup(), code = el('code', '', line);
  su.appendChild(code);
  const cp = el('button', 'btn small', 'copy');
  cp.onclick = () => { try { navigator.clipboard.writeText(line); if (typeof toast === 'function') toast('copied'); } catch (e) { /* select it by hand */ } };
  su.appendChild(cp);
  box.appendChild(su);
  box.appendChild(el('p', 'muted', 'Then each step for real. The task is written out, the command stays hidden until you are stuck. Tick a step when it works.'));
  let all = true;
  steps.forEach((dk, i) => {
    const key = 's' + i, done = !!rec.done[key];
    if (!done) all = false;
    const st = el('div', 'pl-step' + (done ? ' done' : ''));
    const ck = el('button', 'pl-box', done ? '✓' : String(i + 1));
    ck.title = done ? 'undo' : 'done';
    ck.onclick = () => { rec.done[key] = !done; if (!done && typeof gmXpAdd === 'function') gmXpAdd(8); if (!done && steps.every((s2, j) => j === i || rec.done['s' + j])) { if (typeof gmXpAdd === 'function') gmXpAdd(50); if (typeof toast === 'function') toast('🛠️ project done: +50 xp. well built'); rec.done.proj = true; } gmSave(); renderPlan(); };
    st.appendChild(ck);
    const tx = el('div', 'pl-step-t');
    tx.appendChild(el('b', '', GM_PLAN_TITLE[dk]));
    const p = el('p'); p.appendChild(gmPlanCode(pr.text[dk] || '')); tx.appendChild(p);
    const cards = pr.tasks[dk] || [];
    if (cards.length) {
      const ul = el('ul', 'pl-use');
      for (const c of cards) {
        const hot = gmPlanIsHot(c), li = el('li', hot ? 'hot' : '');
        li.appendChild(el('span', 'pl-subj sj-' + c.deck, (hot ? '🔥 ' : '') + (typeof SUBJ_ICO !== 'undefined' ? SUBJ_ICO[c.deck] + ' ' : '') + (typeof sent === 'function' ? sent(c.desc) : c.desc)));
        const k = 'k' + c.id, shown = !!rec.shown[k];
        const rv = el('button', 'pl-reveal' + (shown ? ' on' : ''), shown ? c.keys : 'show the command');
        rv.title = shown ? 'try it from memory next time' : 'only if you are stuck';
        rv.onclick = () => { rec.shown[k] = !shown; gmSave(); renderPlan(); };
        li.appendChild(rv);
        ul.appendChild(li);
      }
      tx.appendChild(ul);
    }
    st.appendChild(tx);
    box.appendChild(st);
  });
  // at most two cards you do not have yet, as an optional stretch
  if (pr.stretch.length) {
    const sx = el('div', 'pl-stretch');
    sx.appendChild(el('small', '', '✨ optional stretch: ' + pr.stretch.length + ' card' + (pr.stretch.length > 1 ? 's' : '') + ' you do not have yet'));
    const ul = el('ul', 'pl-use');
    for (const c of pr.stretch) {
      const k = 'k' + c.id, shown = !!rec.shown[k], li = el('li', 'unknown');
      if (shown) li.appendChild(el('span', 'pl-subj', (typeof sent === 'function' ? sent(c.desc) : c.desc)));
      else { const u = el('span', 'pl-unknown'); u.appendChild(el('b', '', '❔')); u.appendChild(el('span', '', (C.pending.includes(c.id) ? 'waiting in your packs · ' : 'unknown card · ') + (typeof SUBJ_NAME !== 'undefined' ? SUBJ_NAME[c.deck] : c.deck) + ' · ' + (typeof GM_TIER !== 'undefined' ? GM_TIER[gmRarity(c)] : ''))); li.appendChild(u); }
      const rv = el('button', 'pl-reveal' + (shown ? ' on' : ''), shown ? c.keys : 'peek');
      rv.onclick = () => { rec.shown[k] = !shown; gmSave(); renderPlan(); };
      li.appendChild(rv);
      ul.appendChild(li);
    }
    sx.appendChild(ul);
    box.appendChild(sx);
  }
  if (all && steps.length) box.appendChild(el('div', 'pl-proj-done', '🏁 done. you used it for real today'));
  return box;
}
