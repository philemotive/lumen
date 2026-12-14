// Gyms, badges, the professor and the first partner.
// One gym per subject: a mastery exam of 8 recalls from that deck, no lantern, at most one miss.
// The cards come from what you studied (known or learning), due ones first. A pass earns a badge
// from unaided recalls only. A badge tarnishes when many cards of its subject are due again.
// Pure rules live here; 65-lumen.js shows the screens and runs the typing.
'use strict';
const LumenGyms = (() => {
  const EXAM_N = 8, MAX_MISS = 1, TARNISH_DUE = 5;
  // same order as LumenWild.LINES: linux, nvim, tmux, net, git, c
  const GYMS = [
    { deck: 'linux', leader: 'Marina', place: 'the Shell Reef', badge: 'Reef badge', line: 'Every pipe I lay still runs. Show me you can read the current.' },
    { deck: 'nvim', leader: 'Modo', place: 'the Modal Shoals', badge: 'Shoal badge', line: 'I never leave a mode by accident. Do you know the way out?' },
    { deck: 'tmux', leader: 'Paneth', place: 'the Pane Cliffs', badge: 'Cliff badge', line: 'Six windows, one breath. Split, hold and return.' },
    { deck: 'net', leader: 'Ping', place: 'the Packet Straits', badge: 'Strait badge', line: 'Messages that never come back make me restless. Answer fast and true.' },
    { deck: 'git', leader: 'Brannoch', place: 'the Branch Deeps', badge: 'Deep badge', line: 'I keep every history. Tell me how you would mend yours.' },
    { deck: 'c', leader: 'Ptrix', place: 'the Pointer Trench', badge: 'Trench badge', line: 'Free what you take, point at what you mean. Prove it.' },
  ];
  const byDeck = d => GYMS.find(g => g.deck === d) || null;
  const shuffle = (a, r = Math.random) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // cands: [{ id, known, ready }]; ready >= 1 means due. Unknown cards never enter an exam.
  const known = cands => cands.filter(c => c.known);
  const eligible = (cands, n = EXAM_N) => known(cands).length >= n;
  function pick(cands, n = EXAM_N, r = Math.random) {
    const due = shuffle(known(cands).filter(c => c.ready >= 1), r).sort((a, b) => b.ready - a.ready);
    const rest = shuffle(known(cands).filter(c => c.ready < 1), r);
    return due.concat(rest).slice(0, n).map(c => c.id);
  }
  // ---- the exam: ask, then on a miss show the answer and ask again from memory
  const start = (deck, ids) => ({ deck, ids: ids.slice(), i: 0, ok: 0, miss: 0, phase: 'ask', missed: [] });
  function answer(x, right) {
    if (x.phase === 'show') return x; // the answer is on screen: read it, then recall it (phase 'retype')
    if (x.phase === 'retype') {
      if (!right) return x;
      x.phase = 'ask';
      x.i++;
      return x;
    }
    if (right) {
      x.ok++;
      x.i++;
    } else {
      x.miss++;
      x.missed.push(x.ids[x.i]);
      x.phase = 'show';
    }
    return x;
  }
  const verdict = x => (x.miss > MAX_MISS ? 'fail' : x.i >= x.ids.length ? 'pass' : null);
  // ---- badges
  const badges = S => (S.gyms ||= {});
  function award(S, deck, at = Date.now()) {
    const b = badges(S);
    b[deck] = { at, n: (b[deck]?.n || 0) + 1, first: b[deck]?.first || at };
    return b[deck];
  }
  const tarnished = (S, deck, due) => !!badges(S)[deck] && due >= TARNISH_DUE;
  const badgeCount = S => Object.keys(badges(S)).length;
  // ---- first partner: the three subjects you know best (stable order on ties), else the first three
  const STARTER_LINES = ['Curious and quick. It follows whatever you type.', 'Calm and precise. It waits for the right mode.', 'Bold and wide. It keeps a lot in view.',
    'Restless. It likes what is fresh.', 'Patient. It remembers where it came from.', 'Careful. It points at what matters.'];
  function starters(know) {
    const idx = [0, 1, 2, 3, 4, 5].map(sp => ({ sp, n: (know && know[sp]) || 0 }));
    const best = idx.filter(x => x.n > 0).sort((a, b) => b.n - a.n || a.sp - b.sp).slice(0, 3);
    for (const x of idx) if (best.length < 3 && !best.includes(x)) best.push(x);
    return best.map(x => ({ sp: x.sp, line: STARTER_LINES[x.sp] }));
  }
  const STARTER_LVL = 4;
  // ---- the professor: shown once, on the first dive with this version
  const PROFESSOR = [
    'Welcome to the deep. I am Professor Tidewell. I study how creatures and memory belong together.',
    'Every creature carries one command. Its type is its subject: Shell, Modal, Pane, Packet, Branch or Pointer. Each type has a weak spot in the next.',
    'To catch one, weaken it, throw a net and recall its command clean. No lantern, no help. A creature you catch is a card you own.',
    'In the lobby, six gyms wait. Each is an exam of what you studied: eight recalls, one miss allowed. Pass and you earn a badge.',
    'Badges tarnish when many cards of that subject are due again. Review keeps them bright. Good luck, diver.',
  ];
  const seenProfessor = S => !!S.prof;
  return { EXAM_N, MAX_MISS, TARNISH_DUE, GYMS, byDeck, eligible, pick, start, answer, verdict, badges, award, tarnished, badgeCount,
    starters, STARTER_LVL, PROFESSOR, seenProfessor };
})();
if (typeof module === 'object') module.exports = LumenGyms;
