// typeahead: sound, the chase and the city (night shift)
'use strict';

/* ------------------------------------------------------------------ sound: synthesised, no files */
// short game sounds made with the web audio api. off with the switch in the appearance menu.
let AC = null, soundHeld = false;
// a break: every sound stops where it is (also the music) and goes on from there afterwards
function holdSound(on) {
  soundHeld = on;
  if (AC) (on ? AC.suspend() : AC.resume()).catch(() => {});
}
function audio() {
  if (soundHeld) return null;
  if (lsGet('sound', 'on') === 'off') return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
function tone(f0, f1, dur, type, vol, delay) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur, vol, hp) {
  const a = audio();
  if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf;
  f.type = 'highpass';
  f.frequency.value = hp || 1200;
  g.gain.value = vol || 0.08;
  s.connect(f).connect(g).connect(a.destination);
  s.start();
}
const SFX = {
  pop: () => { noise(0.07, 0.09, 1800); tone(900, 1400, 0.06, 'triangle', 0.05); },
  miss: () => tone(160, 110, 0.12, 'square', 0.035),
  hit: () => { noise(0.18, 0.12, 300); tone(120, 60, 0.2, 'sine', 0.12); },
  combo: n => [0, 1, 2].forEach(i => tone(520 * Math.pow(1.26, i + (n || 0)), 0, 0.09, 'triangle', 0.05, i * 0.06)),
  coin: () => { tone(988, 0, 0.07, 'square', 0.03); tone(1319, 0, 0.18, 'square', 0.03, 0.07); },
  wave: () => tone(330, 660, 0.25, 'sawtooth', 0.025),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.22, 'triangle', 0.06, i * 0.09)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, 'sawtooth', 0.04, i * 0.16)),
  level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.3, 'triangle', 0.055, i * 0.07)),
  star: n => tone(880 * Math.pow(1.12, n || 0), 0, 0.25, 'triangle', 0.06),
  swerve: () => { noise(0.25, 0.08, 600); tone(300, 180, 0.25, 'sawtooth', 0.03); },
  siren: () => { tone(700, 950, 0.25, 'sine', 0.025); tone(950, 700, 0.25, 'sine', 0.025, 0.25); },
  type: () => tone(1500, 0, 0.02, 'square', 0.012),
};
function sfx(name, arg) { try { if (SFX[name]) SFX[name](arg); } catch (e) { /* sound is optional */ } }

/* ------------------------------------------------------------------ the chase */
// a getaway on top of a typing test: your speed is your live wpm over the last few seconds,
// theirs is the target. fall below it and they close in; every wrong key is a swerve that
// costs distance. stay ahead until the time is up, or pull away far enough to lose them.
const CH = { W: 920, H: 180 };
let C = null;
function chaseStop() {
  if (!C) return;
  cancelAnimationFrame(C.raf);
  C = null;
}
function chaseSetup(o) {
  chaseStop();
  const cv = $('#chase-canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = CH.W * dpr;
  cv.height = CH.H * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = seeded(7);
  const city = (n, hmin, hmax) => Array.from({ length: n }, (_, i) => ({ x: i * (2400 / n), w: 40 + rnd() * 70, h: hmin + rnd() * (hmax - hmin), lit: Array.from({ length: 12 }, () => rnd() < 0.35) }));
  C = {
    ctx, col: ascColors(), wpm: o.wpm, secs: o.secs, gap: 45, you: 0, t: 0, last: 0, scroll: 0, shake: 0, swerves: 0, over: false, win: false,
    far: city(26, 40, 90), near: city(18, 60, 120), siren: 0, raf: 0, calm: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  };
  const run = C;
  const loop = now => { if (C !== run) return; chaseFrame(now); if (C === run) C.raf = requestAnimationFrame(loop); };
  C.raf = requestAnimationFrame(loop);
}
function chaseLive(now) {
  if (!T || !T.started) return 0;
  const win = Math.min(4000, now - T.t0);
  if (win < 600) return C.wpm;
  let c = 0;
  for (let i = T.pos - 1; i >= 0 && (!T.tAt[i] || T.tAt[i] > now - 4000); i--) if (T.typed[i] === T.chars[i] && T.tAt[i]) c++;
  return c / 5 / (win / 60000);
}
function chaseSwerve() {
  if (!C || C.over || !T.started) return;
  C.gap -= 5;
  C.swerves++;
  C.shake = 1;
  sfx('swerve');
}
function chaseFrame(now) {
  const dt = Math.min(0.05, C.last ? (now - C.last) / 1000 : 0);
  C.last = now;
  if (T && T.chase && T.started && !C.over && !T.finished) {
    C.t += dt;
    C.you += (chaseLive(now) - C.you) * Math.min(1, dt * 3);
    // three seconds to get going, then the gap follows your speed against theirs
    if (C.t > 3) C.gap += ((C.you - C.wpm) / C.wpm) * 14 * dt;
    C.gap = Math.min(100, C.gap);
    C.siren += dt;
    if (C.siren > 2.2) { C.siren = 0; if (C.gap < 30) sfx('siren'); }
    if (C.gap <= 0) { C.over = true; C.win = false; sfx('lose'); finish(now); }
    else if (C.gap >= 100 || C.t >= C.secs) { C.over = true; C.win = true; sfx('win'); finish(now); }
  }
  if (!C) return;   // the chase just ended and the result is on screen
  C.scroll += (40 + C.you * 4) * dt;
  C.shake = Math.max(0, C.shake - dt * 3);
  chaseDraw(now);
}
function chaseCar(c, x, y, body, cop, now) {
  c.save();
  c.translate(x, y);
  c.fillStyle = body;
  ascRect(c, -46, -18, 92, 20, 8); c.fill();
  c.beginPath(); c.moveTo(-26, -18); c.lineTo(-14, -32); c.lineTo(16, -32); c.lineTo(30, -18); c.closePath(); c.fill();
  c.fillStyle = 'rgba(10,20,30,.75)';
  c.beginPath(); c.moveTo(-20, -19); c.lineTo(-11, -29); c.lineTo(-1, -29); c.lineTo(-1, -19); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(3, -19); c.lineTo(3, -29); c.lineTo(14, -29); c.lineTo(24, -19); c.closePath(); c.fill();
  c.fillStyle = '#111';
  for (const wx of [-28, 28]) { c.beginPath(); c.arc(wx, 2, 9, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#888';
  for (const wx of [-28, 28]) { c.beginPath(); c.arc(wx, 2, 3.5, 0, Math.PI * 2); c.fill(); }
  if (cop) {
    const on = Math.floor(now / 160) % 2;
    c.fillStyle = on ? '#ff3b4e' : '#3b7bff';
    c.fillRect(-12, -38, 10, 6);
    c.fillStyle = on ? '#3b7bff' : '#ff3b4e';
    c.fillRect(2, -38, 10, 6);
    c.globalAlpha = 0.12;
    c.fillStyle = on ? '#ff3b4e' : '#3b7bff';
    c.beginPath(); c.arc(0, -35, 30, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
  } else {
    c.fillStyle = '#fff6c2';
    c.fillRect(42, -14, 6, 5);
    const g = c.createLinearGradient(48, 0, 160, 0);
    g.addColorStop(0, 'rgba(255,246,194,.35)'); g.addColorStop(1, 'rgba(255,246,194,0)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(48, -14); c.lineTo(160, -30); c.lineTo(160, 6); c.lineTo(48, -9); c.closePath(); c.fill();
  }
  c.restore();
}
function chaseDraw(now) {
  const c = C.ctx, K = C.col, { W, H } = CH, road = H - 46;
  c.save();
  if (C.shake > 0 && !C.calm) c.translate((Math.random() - 0.5) * 8 * C.shake, (Math.random() - 0.5) * 4 * C.shake);
  const sky = c.createLinearGradient(0, 0, 0, road);
  sky.addColorStop(0, K.bg3 || K.bg); sky.addColorStop(1, K.bg2);
  c.fillStyle = sky;
  c.fillRect(-10, -10, W + 20, H + 20);
  const layer = (list, speed, base, fill, win) => {
    for (const b of list) {
      const x = ((b.x - C.scroll * speed) % 2400 + 2400) % 2400 - 200;
      if (x > W + 20 || x + b.w < -20) continue;
      c.fillStyle = fill;
      c.fillRect(x, base - b.h, b.w, b.h);
      if (win) {
        c.fillStyle = win;
        b.lit.forEach((on, i) => { if (on) c.fillRect(x + 6 + (i % 3) * (b.w / 3.4), base - b.h + 8 + Math.floor(i / 3) * 14, 5, 6); });
      }
    }
  };
  layer(C.far, 0.15, road - 6, rgba(K.line2, 0.5), null);
  layer(C.near, 0.4, road, K.bg3 || '#05090a', rgba(K.warn, 0.5));
  c.fillStyle = K.bg3 || '#05090a';
  c.fillRect(0, road, W, H - road);
  c.fillStyle = K.line2;
  c.fillRect(0, road, W, 2);
  c.fillStyle = rgba(K.mid, 0.6);
  for (let x = -((C.scroll * 1.6) % 80); x < W; x += 80) c.fillRect(x, road + 22, 40, 3);
  const youX = 210 + Math.max(0, C.gap) * 5.4, copX = 110;
  chaseCar(c, copX, road + 14, '#e8edf2', true, now);
  chaseCar(c, youX, road + 14 + (C.shake > 0 ? Math.sin(now / 30) * 3 * C.shake : 0), K.accent, false, now);
  // the numbers on the windscreen
  c.textAlign = 'left';
  c.font = '700 15px ' + ASC_SANS;
  c.fillStyle = K.text;
  c.fillText('you ' + Math.round(C.you) + ' wpm', 14, 24);
  c.fillStyle = K.mid;
  c.font = '500 13px ' + ASC_SANS;
  c.fillText('them ' + C.wpm + ' wpm', 14, 44);
  c.textAlign = 'right';
  c.fillStyle = K.text;
  c.font = '700 15px ' + ASC_SANS;
  c.fillText(Math.max(0, Math.ceil(C.secs - C.t)) + ' s', W - 14, 24);
  c.fillStyle = C.gap < 20 ? K.err : K.mid;
  c.font = '500 13px ' + ASC_SANS;
  c.fillText(C.gap < 20 ? 'they are on you' : 'lead ' + Math.round(C.gap) + ' m', W - 14, 44);
  if (!T || !T.started) {
    c.textAlign = 'center';
    c.fillStyle = K.text;
    c.font = '700 18px ' + ASC_SANS;
    c.fillText('Start typing to hit the gas', W / 2, 60);
  }
  c.restore();
}

/* ------------------------------------------------------------------ the city: night shift */
// a city at night, twelve districts and about a hundred jobs. every job is a practice task with a
// story around it, ordered like the learning path. districts open with stars and with skill levels,
// so the city is a map of how far you have come. buildings rise block by block as you earn stars;
// a district where every job has a star is yours and pays rent. three contracts a day pay extra.
const CHARS = {
  mara: { name: 'Mara', role: 'dispatcher', color: '#5cf0d3',
    art: c => `<path d="M30 46 q0 -26 20 -26 q20 0 20 26 v10 q-4 -8 -6 -18 q-14 6 -28 2 q-2 8 -6 16 z"/><circle cx="50" cy="48" r="16"/><path d="M28 50 q-6 0 -6 -10 q0 -18 28 -22 q28 4 28 22 q0 10 -6 10"/><path d="M72 52 q2 12 -12 14 h-6"/><circle cx="52" cy="66" r="2.6" fill="${c}"/><path d="M26 96 q24 -24 48 0"/>` },
  sed: { name: 'Old Sed', role: 'keeper of the docks', color: '#7ab8ff',
    art: c => `<path d="M30 34 h40 l-4 -10 h-32 z"/><path d="M26 34 h48"/><circle cx="50" cy="48" r="16"/><path d="M36 56 q14 22 28 0 q-2 18 -14 20 q-12 -2 -14 -20 z"/><path d="M64 62 h10 v-6"/><path d="M26 96 q24 -24 48 0"/>` },
  vix: { name: 'Vix', role: 'editor of the Heights', color: '#c58bff',
    art: c => `<path d="M34 40 q2 -22 22 -22 q14 0 16 12 q-14 -4 -22 4 q-8 6 -16 6 z"/><circle cx="50" cy="48" r="16"/><rect x="37" y="43" width="10" height="7" rx="2"/><rect x="53" y="43" width="10" height="7" rx="2"/><path d="M47 46 h6"/><circle cx="33" cy="56" r="2.5"/><path d="M26 96 q24 -24 48 0"/>` },
  rook: { name: 'Rook', role: 'getaway driver', color: '#ff5f6d',
    art: c => `<path d="M32 40 q0 -18 18 -18 q18 0 18 18"/><path d="M68 40 h10"/><circle cx="50" cy="48" r="16"/><path d="M36 45 h28 v6 q-6 4 -12 0 h-4 q-6 4 -12 0 z" fill="${c}"/><path d="M44 60 q6 3 12 0"/><path d="M26 96 q24 -24 48 0 M40 80 l10 8 l10 -8"/>` },
  kern: { name: 'Kern', role: 'runs the foundry', color: '#ff8a5c',
    art: c => `<path d="M30 42 q0 -24 20 -24 q20 0 20 24"/><circle cx="50" cy="48" r="16"/><rect x="34" y="40" width="32" height="10" rx="5"/><circle cx="42" cy="45" r="3" fill="${c}"/><circle cx="58" cy="45" r="3" fill="${c}"/><path d="M42 58 h16"/><path d="M26 96 q24 -24 48 0"/><path d="M40 84 h20 v8 h-20 z"/>` },
  brace: { name: 'Brace', role: 'smuggler of the bay', color: '#ffb347',
    art: c => `<path d="M32 40 q18 -16 36 0 l-2 5 h-32 z"/><circle cx="50" cy="50" r="16"/><path d="M41 48 h6 M53 48 h6"/><path d="M44 58 q6 4 12 0"/><path d="M29 46 q-4 0 -4 4 v3 q0 3 -3 3 q3 0 3 3 v3 q0 4 4 4" stroke="${c}"/><path d="M26 96 q24 -24 48 0"/>` },
  iris: { name: 'Iris', role: 'keeper of the glass gardens', color: '#8fe9ff',
    art: c => `<circle cx="50" cy="25" r="7"/><circle cx="50" cy="48" r="16"/><circle cx="43" cy="47" r="4.5"/><circle cx="57" cy="47" r="4.5"/><path d="M47.5 47 h5"/><path d="M45 58 q5 3 10 0"/><path d="M26 96 q24 -24 48 0"/><path d="M50 74 l-6 6 l6 6 l6 -6 z" fill="${c}"/>` },
};
function portrait(who, cls) {
  const ch = CHARS[who];
  return '<svg class="' + (cls || 'portrait') + '" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="' + ch.color + '" opacity=".1"/>'
    + '<g fill="none" stroke="' + ch.color + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' + ch.art(ch.color) + '</g></svg>';
}
// at: position on the map grid. style: lowest and highest building. mat: what its jobs drop
const DISTRICTS = [
  { id: 'home', name: 'Home Row', need: 0, color: '#5cf0d3', who: 'mara', at: [0, 0], style: [2, 4], mat: 'stone',
    blurb: 'Where every run starts. Couriers here are paid for clean hands, not fast ones.',
    done: ['Not a scratch worth talking about. You will do.', 'You took your time where it mattered. That is the whole job.', 'Clean. The client did not even check the box.', 'Home Row is starting to like you.'] },
  { id: 'docks', name: 'Shell Docks', need: 6, color: '#7ab8ff', who: 'sed', at: [1, 0], style: [1, 2], mat: 'crystal',
    blurb: 'Containers, cranes and terminals. Nothing moves here without the right command.',
    done: ['You found the door. Most never do.', 'Clean work. The crates are where they belong.', 'grep is a friend who never asks questions. Remember that.', 'The docks sleep well tonight.'] },
  { id: 'market', name: 'Market Street', need: 12, skill: ['speed', 3], color: '#ff9f5a', who: 'rook', at: [0, 1], style: [2, 3], mat: 'wood',
    blurb: 'Stalls, shouting and a thousand words a minute. Nobody waits for the slow.',
    done: ['Not bad. Not bad at all.', 'They lost you at the second corner. Beautiful.', 'Smell that? That is speed.', 'I have driven with worse. Not many.'] },
  { id: 'modal', name: 'Modal Heights', need: 18, skill: ['vim', 2], color: '#c58bff', who: 'vix', at: [1, 1], style: [4, 8], mat: 'crystal',
    blurb: 'Towers of glass where every key means something different depending on the mode you are in.',
    done: ['You got out. Most people just close the window.', 'Now you move like you live here.', 'Nice view, right? Worth every key.', 'You speak the language now.'] },
  { id: 'bracket', name: 'Bracket Bay', need: 26, skill: ['symbols', 3], color: '#ffb347', who: 'brace', at: [0, 2], style: [1, 3], mat: 'glass',
    blurb: 'Smugglers move code through here: brackets, colons, semicolons. One wrong symbol and the cargo is lost.',
    done: ['Every bracket where it belongs. The buyer is happy.', 'Shift at the right moment, every time. That is rarer than you think.', 'Not a byte out of place.', 'Shipped. The bay pays you rent.'] },
  { id: 'foundry', name: 'The Foundry', need: 34, skill: ['c', 2], color: '#ff8a5c', who: 'kern', at: [2, 0], style: [2, 4], mat: 'iron',
    blurb: 'Under the ring road, where the city’s machines are cast in C. No garbage collector down here: you clean up after yourself.',
    done: ['It compiles. Most people stop there. You will not.', 'Clean declarations. The press likes you.', 'Not a byte out of place.', 'The line runs smooth tonight.'] },
  { id: 'pipes', name: 'Pipe Works', need: 44, skill: ['shell', 5], color: '#5ddc7a', who: 'sed', at: [2, 1], style: [1, 3], mat: 'crystal',
    blurb: 'Miles of pipe under the city. Output goes in one end, something better comes out the other.',
    done: ['That joint will hold for years.', 'Water where it should be, nowhere else.', 'You think in pipes now. Good.', 'The pressure is right. Go home.'] },
  { id: 'garden', name: 'Glass Gardens', need: 54, skill: ['accuracy', 6], color: '#8fe9ff', who: 'iris', at: [1, 2], style: [1, 3], mat: 'glass',
    blurb: 'Greenhouses of thin glass. Everything grows here, as long as nothing breaks.',
    done: ['Not a crack. The plants approve.', 'Calm hands. I could tell from here.', 'That is how glass is made: slowly, then all at once.', 'The garden is brighter tonight.'] },
  { id: 'macro', name: 'Macro Tower', need: 66, skill: ['vim', 6], color: '#a57bff', who: 'vix', at: [3, 0], style: [5, 9], mat: 'crystal',
    blurb: 'The tallest tower of the Heights, where nobody does anything twice by hand.',
    done: ['Recorded. Replayed. Perfect.', 'You build commands now instead of remembering them.', 'Fewer keys every time. That is the tower.', 'The lift goes all the way up for you now.'] },
  { id: 'fast', name: 'The Fast Lane', need: 78, skill: ['speed', 10], color: '#ff5f6d', who: 'rook', at: [2, 2], style: [1, 2], mat: 'wood',
    blurb: 'The ring road. Nobody here cares how clean you are if you cannot keep up.',
    done: ['They lost you at the second tunnel. Beautiful.', 'That is not driving. That is flying.', 'The ring road is yours tonight.', 'I have nothing to teach you. Almost.'] },
  { id: 'kernel', name: 'Kernel Depths', need: 90, skill: ['c', 6], color: '#ff7a4d', who: 'kern', at: [3, 1], style: [2, 5], mat: 'iron',
    blurb: 'Below the foundry. Pointers, memory and the machine itself. Down here, a mistake is a crash.',
    done: ['No leaks. I checked.', 'The machine trusts you now.', 'Every byte freed. That is respect.', 'The city runs on your code.'] },
  { id: 'spire', name: 'The Spire', need: 110, total: 40, color: '#ffd34d', who: 'mara', at: [3, 2], style: [3, 7], mat: 'glass',
    blurb: 'The tower at the centre of the city. Everything you learned, at once, at the top.',
    done: ['That was the hardest run in the city.', 'The whole city saw that.', 'Nothing up here can scare you any more.', 'Look down. You built all of that.'] },
];
const DISTRICT = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));

/* --- jobs: templates --- */
const accStars = (acc, a) => (acc >= a[2] ? 3 : acc >= a[1] ? 2 : acc >= a[0] ? 1 : 0);
const deckStars = r => { if (isShown(r) || !r.chars) return 0; const rate = firstRate(r); return rate >= 1 ? 3 : rate >= 0.85 ? 2 : rate >= 0.75 ? 1 : 0; };
const atLeast = (v, need) => (v >= need[2] ? 3 : v >= need[1] ? 2 : v >= need[0] ? 1 : 0);
const unitName = (deck, i) => (DECKS[deck].units[i] ? DECKS[deck].units[i].name : 'path');
const lst = a => a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const wl = (b, plus) => plus.map(p => Math.max(15, b + p));
const tOpts = o => Object.assign({ wordset: '200', punct: false, numbers: false, pace: 'off' }, o);
const tExtra = o => (o && o.wordset === '1k' ? ' from the top 1000' : '') + (o && o.punct ? (o.numbers ? ' with punctuation and numbers' : ' with punctuation') : '');
const KIND_NAME = { mistakes: 'my mistakes', 'weak keys': 'weak keys', bursts: 'bursts', 'slow words': 'slow words', adaptive: 'weak spots' };
function unitSet(deck, u) {
  if (typeof u === 'number') return unitName(deck, u);
  if (['review', 'weak', 'grammar'].includes(u)) return u;
  return DECKS[deck].units.some(x => x.name === u) ? u : 'path';
}
function deckLabel(deck, u) {
  const set = unitSet(deck, u), name = { c: 'C', linux: 'linux', nvim: 'nvim' }[deck];
  if (set === 'review') return name + ' cards from everything you know';
  if (set === 'weak') return 'of your weakest ' + name + ' cards';
  if (set === 'grammar') return 'vim grammar combinations';
  if (set === 'path') return name + ' cards on the learning path';
  return name + ' cards from "' + set + '"';
}
const snips = (lang, n) => (n > 1 ? n + ' ' + lang + ' snippets' : 'One ' + lang + ' snippet');
const TPL = {
  words: (n, acc, o) => ({ goal: () => n + ' words' + tExtra(o) + '. Stars at ' + lst(acc) + '% accuracy.', start: () => ({ mode: 'words', o: tOpts(Object.assign({ count: n }, o)) }), eval: r => accStars(r.acc, acc) }),
  wordsWpm: (n, min, plus, o) => ({ goal: b => n + ' words' + tExtra(o) + ' at ' + min + '% or better. Stars at ' + lst(wl(b, plus)) + ' wpm.', start: () => ({ mode: 'words', o: tOpts(Object.assign({ count: n }, o)) }), eval: (r, b) => (r.acc < min ? 0 : atLeast(r.wpm, wl(b, plus))) }),
  time: (sec, min, plus, o) => ({ goal: b => sec + ' seconds' + tExtra(o) + (o && o.pace === '+10%' ? ' behind a pacer 10% above your average' : '') + ' at ' + min + '% or better. Stars at ' + lst(wl(b, plus)) + ' wpm.',
    start: () => ({ mode: 'time', o: tOpts(Object.assign({ seconds: sec }, o)) }), eval: (r, b) => (r.acc < min ? 0 : atLeast(r.wpm, wl(b, plus))) }),
  timeAcc: (sec, acc, o) => ({ goal: () => sec + ' seconds' + tExtra(o) + '. Stars at ' + lst(acc) + '% accuracy.', start: () => ({ mode: 'time', o: tOpts(Object.assign({ seconds: sec }, o)) }), eval: r => accStars(r.acc, acc) }),
  strict: (kind, n, acc) => ({ goal: () => 'The ' + KIND_NAME[kind] + ' drill, ' + n + ' words, stop on error. Stars at ' + lst(acc) + '% accuracy.', start: () => ({ mode: 'train', o: { kind, count: n, strict: true } }), eval: r => accStars(r.acc, acc) }),
  train: (kind, n, min, plus) => ({ goal: b => 'The ' + KIND_NAME[kind] + ' drill, ' + n + ' words at ' + min + '% or better. Stars at ' + lst(wl(b, plus)) + ' wpm.', start: () => ({ mode: 'train', o: { kind, count: n, strict: false } }), eval: (r, b) => (r.acc < min ? 0 : atLeast(r.wpm, wl(b, plus))) }),
  ngram: (kind, top, n, acc) => ({ goal: () => n + ' ' + kind + ' from the top ' + top + '. Stars at ' + lst(acc) + '% accuracy.', start: () => ({ mode: 'ngram', o: { kind, top, count: n } }), eval: r => accStars(r.acc, acc) }),
  ahead: (n, flow) => ({ goal: () => 'Read ahead, ' + n + ' words. Stars for a flow of ' + lst(flow) + ' clean words in a row.', start: () => ({ mode: 'ahead', o: { level: 'auto', count: n, wordset: '200' } }), eval: r => atLeast(r.flow || 0, flow) }),
  chase: (plus, secs) => ({ goal: b => 'Stay ahead for ' + secs + ' s at ' + Math.max(15, b + plus) + ' wpm. 3 swerves or fewer for two stars, none for three.',
    start: b => ({ mode: 'chase', o: { wpm: Math.max(15, b + plus), secs, wordset: '200', punct: false, numbers: false } }), eval: r => (!r.win ? 0 : r.swerves === 0 ? 3 : r.swerves <= 3 ? 2 : 1) }),
  deck: (deck, unit, n) => ({ goal: () => n + ' ' + deckLabel(deck, unit) + '. Stars at 75%, 85% and 100% right on the first try, answers hidden.', start: () => ({ mode: deck, o: { set: unitSet(deck, unit), count: n, show: false } }), eval: deckStars }),
  ascent: h => ({ goal: () => 'Climb in ascent. Stars at ' + lst(h) + ' m.', start: () => ({ mode: 'ascent', o: {} }), eval: r => atLeast(r.score || 0, h) }),
  code: (lang, n, acc) => ({ goal: () => snips(lang, n) + '. Stars at ' + lst(acc) + '% accuracy.', start: () => ({ mode: 'code', o: { lang, snippets: n } }), eval: r => accStars(r.acc, acc) }),
  codeWpm: (lang, n, min, pct) => ({ goal: (b, cb) => snips(lang, n) + ' at ' + min + '% or better. Stars at ' + lst(pct.map(p => Math.round(cb * p))) + ' wpm.',
    start: () => ({ mode: 'code', o: { lang, snippets: n } }), eval: (r, b, cb) => (r.acc < min ? 0 : atLeast(r.wpm, pct.map(p => Math.round(cb * p)))) }),
  game: (kind, t) => ({ goal: () => (kind === 'chase' ? 'Cursor chase: reach targets with real vim motions for 60 s.' : 'Missions: solve shell tasks for 90 s.') + ' Stars at ' + lst(t) + '.',
    start: () => ({ mode: kind === 'chase' ? 'nvim' : 'linux', o: { set: 'game' } }), eval: r => (r.per ? atLeast(r.chars[0], t) : 0) }),
};
const J = (d, id, title, brief, tpl, who) => Object.assign({ id, d, title, brief: [brief], who: who || null }, tpl);
const MISSIONS = [
  // home row: clean hands
  J('home', 'h1', 'First delivery', 'New face. Good. I need a package across town, and I need it clean. Every wrong key is a scratch on the box.', TPL.words(25, [95, 98, 100])),
  J('home', 'h2', 'The fragile box', 'This one is built from the letters you swap and the words you get wrong. Slow is fine. Wrong is not.', TPL.strict('mistakes', 25, [96, 98, 100])),
  J('home', 'h3', 'Rush hour', 'Mara says you are clean. Let us see if you are clean when somebody is behind you. Every typo is a swerve.', TPL.chase(0, 45), 'rook'),
  J('home', 'h4', 'Hold the corner', 'Somebody is following our couriers. Lose them, and keep your hands clean doing it.', TPL.chase(-2, 40), 'rook'),
  J('home', 'h5', 'Paper route', 'Fifty doors before sunrise. Same rule as always: no scratches.', TPL.words(50, [95, 97, 99])),
  J('home', 'h6', 'Sore fingers', 'The keys you miss most, one after another, until they stop being the keys you miss most.', TPL.strict('weak keys', 50, [96, 98, 100])),
  J('home', 'h7', 'Morning edition', 'The presses roll in thirty seconds. Keep your usual pace and keep it clean.', TPL.time(30, 94, [-6, -2, 2])),
  J('home', 'h8', 'Shorthand', 'Couriers write in pairs of letters. Learn the pairs and the words write themselves.', TPL.ngram('bigrams', 100, 50, [95, 97, 99])),
  // shell docks: the first linux units
  J('docks', 'd1', 'Find your way', 'Down here nobody shows you around. Where am I, what is here, how do I get there.', TPL.deck('linux', 0, 10)),
  J('docks', 'd2', 'Crates', 'A container came in. Things need making, copying, moving, and some of it needs to disappear. There is no bin on the docks.', TPL.deck('linux', 1, 10)),
  J('docks', 'd3', 'Read the manifest', 'The manifest is a thousand lines long. Read it, search it, count it, without opening it in an editor.', TPL.deck('linux', 2, 10)),
  J('docks', 'd4', 'Night watch', 'They come in by the water tonight. Every order is a command: answer each one before the next boat.', TPL.deck('linux', 'review', 15)),
  J('docks', 'd5', 'Counting crates', 'Everything you have learned on the docks, in no particular order. Like a real night.', TPL.deck('linux', 'review', 10)),
  J('docks', 'd6', 'Harbour master', 'A real terminal and a list of jobs. Ninety seconds. Go.', TPL.game('missions', [3, 5, 8])),
  J('docks', 'd7', 'Double shift', 'Twenty crates this time. Same rules: two hands, no bin.', TPL.deck('linux', 1, 20)),
  J('docks', 'd8', 'Fog horn', 'The commands that keep slipping away from you. Down here we call that fog.', TPL.deck('linux', 'weak', 10)),
  // market street: speed, first steps
  J('market', 's1', 'Stall to stall', 'The market runs on talk. Thirty seconds, no stopping, keep it moving.', TPL.time(30, 92, [-5, 0, 4])),
  J('market', 's2', 'Haggle', 'Say it once, say it again, say it like you mean it. Every word three times, the third one fast.', TPL.train('bursts', 25, 93, [0, 4, 8])),
  J('market', 's3', 'Pickpocket', 'Someone lifted a wallet and you are the fastest thing on the street. Almost your speed, forty-five seconds.', TPL.chase(-3, 45)),
  J('market', 's4', 'Word on the street', 'Fifty words, passed along before the rumour goes cold.', TPL.wordsWpm(50, 94, [-4, 0, 4])),
  J('market', 's5', 'Read the crowd', 'Watch the next face while you talk to this one. Eyes one word ahead.', TPL.ahead(50, [10, 20, 35])),
  J('market', 's6', 'Price war', 'The words that cost you the most time. Today they get cheap.', TPL.train('slow words', 50, 93, [-6, -2, 2])),
  J('market', 's7', 'Closing time', 'One full minute before the shutters come down. Your best pace, held.', TPL.time(60, 93, [-3, 1, 5])),
  J('market', 's8', 'Market chase', 'A thief between the stalls again. A little faster than last time.', TPL.chase(2, 50)),
  // modal heights: nvim
  J('modal', 'm1', 'Survive the editor', 'Everyone who comes up here gets stuck the first time. Insert, escape, save, quit, without thinking.', TPL.deck('nvim', 0, 10)),
  J('modal', 'm2', 'Words and lines', 'Arrow keys are for tourists. Up here we move by words and lines.', TPL.deck('nvim', 1, 10)),
  J('modal', 'm3', 'The tower', 'The highest roof in the Heights. Lava below. A command you know takes you two floors at once.', TPL.ascent([20, 30, 45])),
  J('modal', 'm4', 'First edits', 'Delete, yank, put, change, repeat. The five verbs that pay the rent.', TPL.deck('nvim', 2, 10)),
  J('modal', 'm5', 'Cursor run', 'A target on the screen. Get there in as few keys as you can, as often as you can.', TPL.game('chase', [6, 10, 15])),
  J('modal', 'm6', 'Find and jump', 'Searching is for people who do not know where they are going. Jumping is for us.', TPL.deck('nvim', 3, 10)),
  J('modal', 'm7', 'Penthouse', 'Twenty commands from everything you know. The penthouse does not do easy.', TPL.deck('nvim', 'review', 20)),
  J('modal', 'm8', 'Glass elevator', 'Higher this time. The lava is in a hurry and so are you.', TPL.ascent([35, 50, 70])),
  // bracket bay: symbols and code
  J('bracket', 'b1', 'Contraband', 'A shipment of python. Indentation is how they count the crates. Type it as it stands.', TPL.code('python', 1, [95, 98, 100])),
  J('bracket', 'b2', 'Punctuated', 'Real letters have capitals, commas and full stops. Real letters are what the bay is paid for.', TPL.words(25, [95, 98, 100], { punct: true, wordset: '1k' })),
  J('bracket', 'b3', 'Numbers game', 'Prices, dates, crate numbers. The top row is where the money is.', TPL.words(25, [94, 97, 99], { punct: true, numbers: true, wordset: '1k' })),
  J('bracket', 'b4', 'Ship it', 'Javascript, braces everywhere. Close every one you open.', TPL.code('javascript', 1, [95, 98, 100])),
  J('bracket', 'b5', 'Bill of lading', 'Thirty seconds of paperwork. Commas, digits, capitals. Do not slow down too much.', TPL.time(30, 94, [-15, -10, -5], { punct: true, numbers: true, wordset: '1k' })),
  J('bracket', 'b6', 'Customs', 'Two crates, two languages, one inspector who checks every symbol.', TPL.code('mixed', 2, [94, 97, 99])),
  J('bracket', 'b7', 'Cargo of braces', 'Same cargo, but the tide is turning. Clean and quick.', TPL.codeWpm('javascript', 1, 95, [0.8, 0.9, 1])),
  J('bracket', 'b8', 'The long manifest', 'One hundred words of fine print. Read every comma.', TPL.words(100, [94, 96, 98], { punct: true, wordset: '1k' })),
  J('bracket', 'b9', 'Message in a bottle', 'Three letters at a time, the way smugglers write.', TPL.ngram('trigrams', 200, 50, [95, 97, 99])),
  // the foundry: C
  J('foundry', 'c1', 'Cold start', 'Everything up there runs on something written down here, in C. Start where everyone starts.', TPL.deck('c', 0, 10)),
  J('foundry', 'c2', 'Know your types', 'An int is not a double is not a char. The machine cares, so you care.', TPL.deck('c', 1, 10)),
  J('foundry', 'c3', 'Cast the part', 'A whole function, braces, semicolons and all. Clean beats fast down here.', TPL.code('c', 1, [95, 98, 100])),
  J('foundry', 'c4', 'Production line', 'Two snippets, back to back, at the speed of the shift.', TPL.codeWpm('c', 2, 95, [0.8, 0.9, 1])),
  J('foundry', 'c5', 'Decisions', 'if, else, switch. The press goes left or right; you decide which.', TPL.deck('c', 2, 10)),
  J('foundry', 'c6', 'Round and round', 'Loops. The foundry never stops, and neither does a while (1).', TPL.deck('c', 3, 10)),
  J('foundry', 'c7', 'Moving parts', 'Functions: one job each, a name for every job.', TPL.deck('c', 4, 10)),
  J('foundry', 'c8', 'Night press', 'Twenty lines of everything you know. The press does not care what time it is.', TPL.deck('c', 'review', 20)),
  // pipe works: the shell, further
  J('pipes', 'p1', 'Plumbing', 'One program does one thing. A pipe makes two of them do something neither could alone.', TPL.deck('linux', 3, 10)),
  J('pipes', 'p2', 'Valves', 'Who may open what. rwx, owners and groups, and a sudo when nothing else works.', TPL.deck('linux', 'permissions & users', 10)),
  J('pipes', 'p3', 'Leak hunt', 'Something is dripping somewhere in ten thousand files. Find it.', TPL.deck('linux', 'search & find', 10)),
  J('pipes', 'p4', 'Pressure test', 'The real terminal again, and the jobs come faster.', TPL.game('missions', [6, 9, 12])),
  J('pipes', 'p5', 'Pumphouse', 'What is running, what is eating the memory, and how to stop it politely. Or not.', TPL.deck('linux', 'processes & system', 10)),
  J('pipes', 'p6', 'Flood gates', 'Water coming down the main line. Close every gate with the right command, from memory.', TPL.deck('linux', 'weak', 10)),
  J('pipes', 'p7', 'Full pressure', 'Thirty commands from everything you know. This is what a real day feels like.', TPL.deck('linux', 'review', 30)),
  J('pipes', 'p8', 'Main line', 'Redirect, append, pipe, combine. Twenty of them.', TPL.deck('linux', 'pipes & redirection', 20)),
  J('pipes', 'p9', 'Weak joints', 'Every pipe has a weak joint. These are yours.', TPL.deck('linux', 'weak', 20)),
  // glass gardens: accuracy, the hard way
  J('garden', 'g1', 'Greenhouse', 'Everything in here is glass. Touch it gently: fifty words, almost no mistakes.', TPL.words(50, [98, 99, 100])),
  J('garden', 'g2', 'Thin glass', 'Your old mistakes, fifty words of them, and the glass is very thin.', TPL.strict('mistakes', 50, [98, 99, 100])),
  J('garden', 'g3', 'Orchid', 'One hundred words. An orchid forgives nothing.', TPL.words(100, [97, 98.5, 100])),
  J('garden', 'g4', 'Mirror maze', 'A full minute where every wrong turn shows up twice.', TPL.timeAcc(60, [97, 98, 99.5])),
  J('garden', 'g5', 'Dew', 'Four letters at a time, each one a drop. Do not spill.', TPL.ngram('tetragrams', 100, 50, [97, 98.5, 100])),
  J('garden', 'g6', 'Pane by pane', 'Capitals and commas are panes too.', TPL.words(50, [97, 98.5, 100], { punct: true, wordset: '1k' })),
  J('garden', 'g7', 'Glass blower', 'The keys you miss most, a hundred words of them, stop on error.', TPL.strict('weak keys', 100, [97, 98.5, 100])),
  J('garden', 'g8', 'Still water', 'Read ahead and do not make a ripple. A long flow of clean words.', TPL.ahead(100, [25, 45, 70])),
  J('garden', 'g9', 'The crystal', 'Two minutes. The crystal at the centre of the garden is grown one clean key at a time.', TPL.timeAcc(120, [97, 98, 99])),
  // macro tower: nvim, further
  J('macro', 'x1', 'Grammar lesson', 'Here is the secret of the tower: commands are sentences. Operator, then what it works on.', TPL.deck('nvim', 'grammar', 10)),
  J('macro', 'x2', 'Inside out', 'Text objects: inside the quotes, around the brackets. Stop counting characters.', TPL.deck('nvim', 4, 10)),
  J('macro', 'x3', 'Search party', 'One change, everywhere it matters. With confirmation, if you are careful.', TPL.deck('nvim', 'search & replace', 10)),
  J('macro', 'x4', 'Speed lift', 'The lift only goes up if you hit the targets. Fewer keys, more floors.', TPL.game('chase', [12, 16, 22])),
  J('macro', 'x5', 'Selection', 'See it, then change it. Visual mode, lines and blocks.', TPL.deck('nvim', 'visual', 10)),
  J('macro', 'x6', 'Record and replay', 'Do it once, record it, never do it by hand again.', TPL.deck('nvim', 'registers & macros', 10)),
  J('macro', 'x7', 'Grammar exam', 'Twenty sentences you have never typed before. Build them.', TPL.deck('nvim', 'grammar', 20)),
  J('macro', 'x8', 'Many windows', 'Buffers, splits, tabs. The tower has a lot of windows.', TPL.deck('nvim', 'files & windows', 10)),
  J('macro', 'x9', 'The roof', 'The very top. Words, springs and nothing to hold on to.', TPL.ascent([60, 80, 100])),
  // the fast lane: raw speed
  J('fast', 'f1', 'Getaway', 'Now the real thing. They drive a little faster than you are used to.', TPL.chase(3, 60)),
  J('fast', 'f2', 'Burnout', 'Speed is a feeling before it is a number. Find it.', TPL.train('bursts', 50, 95, [0, 5, 10])),
  J('fast', 'f3', 'Hot pursuit', 'They got a faster car. So should you.', TPL.chase(6, 60)),
  J('fast', 'f4', 'Drag race', 'Fifteen seconds, flat out, clean. That is all a drag race is.', TPL.time(15, 95, [5, 10, 15])),
  J('fast', 'f5', 'Slipstream', 'Tuck in behind the pacer and let it pull you.', TPL.time(60, 95, [2, 5, 8], { pace: '+10%' })),
  J('fast', 'f6', 'Tunnel run', 'Rarer words in the dark. Keep your foot down.', TPL.wordsWpm(100, 95, [0, 3, 6], { wordset: '1k' })),
  J('fast', 'f7', 'Roadblock', 'They closed the ring road. Go around them, faster than they can follow.', TPL.chase(8, 60)),
  J('fast', 'f8', 'The big one', 'Ten over your speed, the whole city watching, seventy-five seconds.', TPL.chase(10, 75)),
  J('fast', 'f9', 'Ghost car', 'Two minutes against the fastest you have ever been.', TPL.time(120, 96, [0, 3, 6])),
  // kernel depths: C, further
  J('kernel', 'k1', 'Pointers', 'Down here everything has an address. Learn to hold one.', TPL.deck('c', 'pointers', 10)),
  J('kernel', 'k2', 'Structs', 'Parts that belong together, kept together.', TPL.deck('c', 'structs', 10)),
  J('kernel', 'k3', 'Memory', 'malloc gives, free takes back. Forget the second half and the depths fill up.', TPL.deck('c', 'memory', 10)),
  J('kernel', 'k4', 'Hot metal', 'Three C snippets, cast hot, at the speed you type code on a good day.', TPL.codeWpm('c', 3, 96, [0.9, 1, 1.1])),
  J('kernel', 'k5', 'The build', 'Headers, macros, make. How a pile of files becomes a program.', TPL.deck('c', 'preprocessor & build', 10)),
  J('kernel', 'k6', 'Files and pipes', 'fopen, fgets, fprintf, fclose. Talk to the world outside.', TPL.deck('c', 'files & io', 10)),
  J('kernel', 'k7', 'Idioms', 'The lines old C programmers write without thinking.', TPL.deck('c', 'idioms', 10)),
  J('kernel', 'k8', 'Core dump', 'The lines that crash on you. Read the dump, fix the line.', TPL.deck('c', 'weak', 20)),
  J('kernel', 'k9', 'Kernel panic', 'Thirty lines of everything. If this holds, the city runs on your code.', TPL.deck('c', 'review', 30)),
  // the spire: everything at once
  J('spire', 'z1', 'Final delivery', 'One last package, the most important one. A hundred words, punctuation, no scratches.', TPL.words(100, [97, 98.5, 100], { punct: true, wordset: '1k' })),
  J('spire', 'z2', 'All the docks', 'Every command you know, thirty of them, in the order the night throws them at you.', TPL.deck('linux', 'review', 30), 'sed'),
  J('spire', 'z3', 'All the heights', 'Every motion and every edit. The spire is made of all of it.', TPL.deck('nvim', 'review', 30), 'vix'),
  J('spire', 'z4', 'Source of the city', 'Three snippets, three languages, at full code speed.', TPL.codeWpm('mixed', 3, 96, [0.9, 1, 1.1]), 'kern'),
  J('spire', 'z5', 'Last chase', 'They are waiting at the top with their fastest car. Twelve over your speed.', TPL.chase(12, 90), 'rook'),
  J('spire', 'z6', 'Siege', 'Everything they have left, for ninety seconds. Stay ahead.', TPL.chase(10, 90)),
  J('spire', 'z7', 'The climb', 'From the street to the antenna.', TPL.ascent([80, 110, 140]), 'vix'),
  J('spire', 'z8', 'Perfect night', 'One minute without a single wrong key. The whole city is listening.', TPL.timeAcc(60, [98, 99, 100]), 'iris'),
  J('spire', 'z9', 'Sunrise', 'Two minutes, faster than you have ever held it, clean. Then the sun comes up.', TPL.time(120, 97, [5, 8, 12])),
];
for (const m of MISSIONS) if (!m.who) m.who = DISTRICT[m.d].who;
const jobsIn = d => MISSIONS.filter(m => m.d === d.id);

/* --- state --- */
let MISSION = null, citySel = null, showMastered = false, briefGo = null;
function story() {
  const h = hero();
  if (!h.story || typeof h.story !== 'object') h.story = { stars: {} };
  if (!h.story.stars) h.story.stars = {};
  return h.story;
}
const starsOf = id => (DB.hero ? story().stars[id] || 0 : 0);
const totalStars = () => (DB.hero ? Object.values(story().stars).reduce((s, v) => s + v, 0) : 0);
const starsIn = d => jobsIn(d).reduce((s, m) => s + starsOf(m.id), 0);
function districtReqs(d) {
  const out = [{ text: d.need + ' stars', ok: totalStars() >= d.need, have: totalStars() + ' stars' }];
  if (d.skill) out.push({ text: SKILL[d.skill[0]].name + ' ' + d.skill[1], ok: skOf(d.skill[0]).lvl >= d.skill[1], have: SKILL[d.skill[0]].name + ' ' + skOf(d.skill[0]).lvl });
  if (d.total) out.push({ text: 'total level ' + d.total, ok: totalLevel() >= d.total, have: 'total level ' + totalLevel() });
  return out;
}
const districtOpen = d => districtReqs(d).every(q => q.ok);
const districtOwned = d => jobsIn(d).every(m => starsOf(m.id) > 0);
const districtMastered = d => jobsIn(d).every(m => starsOf(m.id) >= 3);
let baseOverride = 0;   // for the automated tests
const missionBase = () => baseOverride || Math.max(35, Math.round(typingRating() || 50));
const codeBase = () => Math.max(25, Math.round(codeRating() || missionBase() * 0.6));
function starsEl(n, cls) {
  const s = el('span', 'stars' + (cls ? ' ' + cls : ''));
  for (let i = 0; i < 3; i++) s.appendChild(el('i', i < n ? 'on' : '', '★'));
  return s;
}
// three contracts a day from the open districts: the same job, with extra pay
function contractsToday() {
  const today = todayNum(), st = story();
  if (!st.contracts || st.contracts.day !== today) {
    const pool = MISSIONS.filter(m => districtOpen(DISTRICT[m.d]) && starsOf(m.id) < 3), rnd = seeded(today * 131 + 7), ids = [];
    while (ids.length < 3 && pool.length) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
    st.contracts = { day: today, ids, done: [] };
    saveHero();
  }
  return st.contracts;
}
const contractPay = d => ({ gold: Math.round((12 + 4 * DISTRICTS.indexOf(d)) * hallMult()), mats: Math.round((6 + 2 * DISTRICTS.indexOf(d)) * hallMult()) });

/* --- the city map: isometric blocks --- */
const CITY = { P: 8, G: 11, V: 13 };   // plot size and stride in tiles, cube size in px
const FOOT = [[0, 0, 3, 2], [4, 0, 2, 2], [6, 0, 2, 3], [0, 3, 2, 2], [3, 3, 2, 3], [6, 4, 2, 2], [0, 6, 3, 2], [4, 7, 2, 1], [6, 7, 2, 1]];
const cityCache = {};
// every cube a district can ever have, in the order they are built: layer by layer, so the whole district rises together
function districtPlan(d) {
  if (cityCache[d.id]) return cityCache[d.id];
  const rnd = seeded([...d.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  const blds = FOOT.map(f => ({ f, h: d.style[0] + Math.floor(rnd() * (d.style[1] - d.style[0] + 1)), tone: rnd() }));
  if (d.id === 'spire') blds[4].h = 14;
  if (d.id === 'macro') blds[2].h = 12;
  const maxH = Math.max(...blds.map(b => b.h)), order = [];
  for (let z = 1; z <= maxH; z++) for (const b of blds) if (b.h >= z) for (let x = b.f[0]; x < b.f[0] + b.f[2]; x++) for (let y = b.f[1]; y < b.f[1] + b.f[3]; y++) order.push([x, y, z, b]);
  return (cityCache[d.id] = { blds, order });
}
function cityMap() {
  const { P, G, V } = CITY, cw = V * 0.866, ch = V * 0.5;
  const iso = (x, y) => [(x - y) * cw, (x + y) * ch];
  const quad = (x0, y0, w, h) => isoPts([iso(x0 - 0.5, y0 - 0.5), iso(x0 + w - 0.5, y0 - 0.5), iso(x0 + w - 0.5, y0 + h - 0.5), iso(x0 - 0.5, y0 + h - 0.5)]);
  const W = 3 * G + P, H = 2 * G + P;
  VB = [1e9, 1e9, -1e9, -1e9];
  for (const p of [iso(-2.5, -2.5), iso(W + 1.5, -2.5), iso(W + 1.5, H + 1.5), iso(-2.5, H + 1.5)]) { VB[0] = Math.min(VB[0], p[0]); VB[1] = Math.min(VB[1], p[1]); VB[2] = Math.max(VB[2], p[0]); VB[3] = Math.max(VB[3], p[1]); }
  let svg = '<polygon class="c-ground" points="' + quad(-2, -2, W + 4, H + 4) + '"/>';
  // the roads between the plots
  for (let i = 0; i < 3; i++) svg += '<polygon class="c-road" points="' + quad(i * G + P, -1, G - P, H + 2) + '"/>';
  for (let j = 0; j < 2; j++) svg += '<polygon class="c-road" points="' + quad(-1, j * G + P, W + 2, G - P) + '"/>';
  let labels = '';
  const order = DISTRICTS.slice().sort((a, b) => (a.at[0] + a.at[1]) - (b.at[0] + b.at[1]));
  for (const d of order) {
    const x0 = d.at[0] * G, y0 = d.at[1] * G, open = districtOpen(d), owned = open && districtOwned(d), mastered = owned && districtMastered(d);
    const plan = districtPlan(d), jobs = jobsIn(d), pr = starsIn(d) / (jobs.length * 3);
    const n = open ? Math.round(plan.order.length * (0.05 + 0.95 * pr)) : 0;
    const built = plan.order.slice(0, n), topOf = new Map();
    for (const [x, y, z, b] of built) topOf.set(b, Math.max(topOf.get(b) || 0, z));
    const cubes = built.map(([x, y, z, b]) => {
      const roof = z === b.h, col = roof ? d.color : shade(d.color, 0.34 + 0.16 * b.tone);
      return [x0 + x, y0 + y, z, col, roof && owned ? 'vox-glow' : ''];
    });
    if (mastered) {   // a beacon on the tallest building
      const t = plan.blds.reduce((a, b) => (b.h > a.h ? b : a));
      for (let k = 1; k <= 3; k++) cubes.push([x0 + t.f[0], y0 + t.f[1], t.h + k, '#ffd34d', 'vox-glow']);
    }
    if (!open) for (const b of plan.blds) cubes.push([x0 + b.f[0], y0 + b.f[1], 1, '#2a323c', '']);
    svg += '<g class="dplot' + (open ? '' : ' locked') + (owned ? ' owned' : '') + (citySel === d.id ? ' sel' : '') + '" data-d="' + d.id + '" tabindex="0" style="--dc:' + d.color + '">';
    svg += '<polygon class="c-plot" points="' + quad(x0, y0, P, P) + '"/>';
    svg += voxels(cubes, 0, 0, V);
    svg += '</g>';
    const [lx, ly] = iso(x0 + P - 0.5, y0 + P - 0.5);
    labels += '<text x="' + lx.toFixed(0) + '" y="' + (ly + 17).toFixed(0) + '" class="c-name' + (open ? '' : ' locked') + (citySel === d.id ? ' sel' : '') + '" style="--dc:' + d.color + '">' + d.name + '</text>';
    labels += '<text x="' + lx.toFixed(0) + '" y="' + (ly + 32).toFixed(0) + '" class="c-sub">'
      + (open ? (mastered ? 'mastered' : owned ? 'yours · ' : '') + (mastered ? '' : '★ ' + starsIn(d) + ' / ' + jobs.length * 3) : 'locked · ' + districtReqs(d).filter(q => !q.ok).map(q => q.text).join(', ')) + '</text>';
  }
  svg += labels;
  const pad = 12, vb = [VB[0] - pad, VB[1] - pad, VB[2] - VB[0] + 2 * pad, VB[3] - VB[1] + 2 * pad + 20].map(v => v.toFixed(0));
  VB = null;
  const wrap = el('div', 'city-wrap');
  wrap.innerHTML = '<svg viewBox="' + vb.join(' ') + '" class="city-map iso" role="img" aria-label="city map">' + svg + '</svg>';
  wrap.querySelectorAll('.dplot').forEach(g => {
    const go = () => { citySel = g.dataset.d; showMastered = false; renderCity(); };
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
  return wrap;
}

/* --- the city page --- */
function renderCity() {
  const body = $('#story-body');
  const y = window.scrollY;
  body.innerHTML = '';
  const open = DISTRICTS.filter(districtOpen), owned = DISTRICTS.filter(d => districtOpen(d) && districtOwned(d));
  const head = el('div', 'city-head');
  const l = el('div');
  l.appendChild(el('div', 'home-date', 'Night shift'));
  l.appendChild(el('h1', '', totalStars() === 0 ? 'The city never sleeps. Neither do its couriers.' : owned.length === DISTRICTS.length ? 'The city is yours.' : 'Take the city, one block at a time.'));
  l.appendChild(el('p', '', MISSIONS.length + ' jobs in ' + DISTRICTS.length + ' districts. Every job gives up to three stars, and every star raises the buildings of its district. Districts open with stars and with skill levels, so the map grows as you do. A district where every job has a star is yours and pays 10 gold a night. Jobs with three stars are done and leave the board.'));
  head.appendChild(l);
  const sc = el('div', 'vfd city-score');
  sc.appendChild(el('span', 'lbl', 'respect'));
  const n = el('span');
  segInto(n, String(totalStars()), '');
  sc.appendChild(n);
  sc.appendChild(el('span', 'of', 'of ' + MISSIONS.length * 3 + ' stars, ' + open.length + ' of ' + DISTRICTS.length + ' districts open, ' + owned.length + ' yours'));
  head.appendChild(sc);
  body.appendChild(head);

  // tonight's contracts
  const ct = contractsToday();
  if (ct.ids.length) {
    const box = el('div', 'contracts');
    const ch = el('div', 'contracts-h');
    ch.appendChild(el('b', '', 'Tonight’s contracts'));
    ch.appendChild(el('span', '', 'Three jobs with extra pay, new every day. A star on one of them collects it.'));
    box.appendChild(ch);
    const row = el('div', 'contract-row');
    for (const id of ct.ids) {
      const m = MISSIONS.find(x => x.id === id), d = DISTRICT[m.d], done = ct.done.includes(id), pay = contractPay(d);
      const c = el('button', 'contract' + (done ? ' done' : ''));
      c.dataset.job = id;
      c.style.setProperty('--dc', d.color);
      c.innerHTML = portrait(m.who, 'portrait mini');
      const t = el('span', 'tx');
      t.appendChild(el('b', '', m.title));
      t.appendChild(el('small', '', d.name + (done ? ', collected' : ', +' + pay.gold + ' gold, +' + pay.mats + ' ' + d.mat)));
      c.appendChild(t);
      c.appendChild(starsEl(starsOf(id)));
      c.onclick = () => showBrief(m);
      row.appendChild(c);
    }
    box.appendChild(row);
    body.appendChild(box);
  }

  body.appendChild(cityMap());

  // the selected district: the next one with work to do if nothing is selected
  const d = DISTRICT[citySel] || open.find(x => !districtOwned(x)) || open.find(x => !districtMastered(x)) || DISTRICTS.find(x => !districtOpen(x)) || DISTRICTS[0];
  body.appendChild(districtPanel(d));
  window.scrollTo(0, y);
}
function districtPanel(d) {
  const panel = el('div', 'district-panel');
  panel.style.setProperty('--dc', d.color);
  const open = districtOpen(d), jobs = jobsIn(d), base = missionBase(), cb = codeBase(), ct = contractsToday();
  const ph = el('div', 'dp-head');
  ph.innerHTML = portrait(d.who);
  const pt = el('div');
  pt.appendChild(el('h2', '', d.name));
  pt.appendChild(el('p', '', d.blurb));
  pt.appendChild(el('small', '', CHARS[d.who].name + ', ' + CHARS[d.who].role + '. Jobs here drop ' + d.mat + '.'));
  ph.appendChild(pt);
  const prog = el('div', 'dp-prog');
  prog.appendChild(el('b', '', starsIn(d) + ' / ' + jobs.length * 3));
  prog.appendChild(el('small', '', 'stars'));
  const tr = el('div', 'track'), f = el('div', 'fill');
  f.style.width = Math.max(1, (starsIn(d) / (jobs.length * 3)) * 100) + '%';
  tr.appendChild(f);
  prog.appendChild(tr);
  ph.appendChild(prog);
  panel.appendChild(ph);
  if (!open) {
    const req = el('div', 'dp-req');
    req.appendChild(el('b', '', 'Locked. Opens with:'));
    for (const q of districtReqs(d)) req.appendChild(el('span', q.ok ? 'ok' : 'no', (q.ok ? '✓ ' : '✗ ') + q.text + (q.ok ? '' : ' (you: ' + q.have + ')')));
    panel.appendChild(req);
  }
  const shown = jobs.filter(m => showMastered || starsOf(m.id) < 3), hidden = jobs.length - jobs.filter(m => starsOf(m.id) < 3).length;
  const list = el('div', 'jobs');
  for (const m of shown) {
    const i = jobs.indexOf(m), s = starsOf(m.id), job = el('div', 'job' + (s ? ' done' : '') + (s >= 3 ? ' mastered' : '') + (open ? '' : ' locked'));
    job.dataset.job = m.id;
    const top = el('div', 'job-top');
    top.appendChild(el('span', 'num', String(i + 1)));
    top.appendChild(el('b', '', m.title));
    top.appendChild(starsEl(s));
    job.appendChild(top);
    if (ct.ids.includes(m.id) && !ct.done.includes(m.id)) job.appendChild(el('span', 'contract-tag', 'contract tonight'));
    job.appendChild(el('p', '', open ? m.goal(base, cb) : m.brief[0]));
    if (open) {
      const b = el('button', 'btn small' + (!s ? ' primary' : ''), s ? (s < 3 ? 'replay for more stars' : 'replay') : 'take the job');
      b.onclick = () => showBrief(m);
      job.appendChild(b);
    }
    list.appendChild(job);
  }
  if (!shown.length) list.appendChild(el('p', 'muted', 'Every job here has three stars. The district is mastered.'));
  panel.appendChild(list);
  if (hidden) {
    const t = el('button', 'btn small quiet mastered-toggle', showMastered ? 'hide the ' + hidden + ' mastered jobs' : hidden + (hidden === 1 ? ' job' : ' jobs') + ' with three stars hidden: show');
    t.onclick = () => { showMastered = !showMastered; renderCity(); };
    panel.appendChild(t);
  }
  return panel;
}

/* --- the briefing --- */
let briefTimer = 0;
function showBrief(m) {
  const d = DISTRICT[m.d];
  if (!districtOpen(d)) { toast(d.name + ' is still locked'); return; }
  briefGo = () => startMission(m);
  const box = $('#brief'), ch = CHARS[m.who], base = missionBase();
  box.innerHTML = '';
  const card = el('div', 'brief-box');
  card.style.setProperty('--dc', ch.color);
  const top = el('div', 'brief-top');
  top.innerHTML = portrait(m.who, 'portrait big');
  const who = el('div');
  who.appendChild(el('b', '', ch.name));
  who.appendChild(el('small', '', ch.role + ', ' + d.name + ', job ' + m.title.toLowerCase()));
  top.appendChild(who);
  card.appendChild(top);
  const talk = el('p', 'talk');
  card.appendChild(talk);
  const goal = el('div', 'brief-goal');
  goal.appendChild(el('span', 'k', 'the job'));
  goal.appendChild(el('span', '', m.goal(base, codeBase())));
  card.appendChild(goal);
  const acts = el('div', 'acts');
  const go = el('button', 'btn primary', 'start the job');
  go.id = 'brief-go';
  go.onclick = () => startMission(m);
  const no = el('button', 'btn quiet', 'not now');
  no.onclick = closeBrief;
  acts.appendChild(go);
  acts.appendChild(no);
  acts.appendChild(el('span', 'muted', 'enter starts, escape closes'));
  card.appendChild(acts);
  box.appendChild(card);
  box.hidden = false;
  // the lines appear like a radio message
  const text = m.brief.join(' ');
  let i = 0;
  clearInterval(briefTimer);
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) { talk.textContent = text; return; }
  briefTimer = setInterval(() => {
    i = Math.min(text.length, i + 2);
    talk.textContent = text.slice(0, i);
    if (i >= text.length) clearInterval(briefTimer);
  }, 16);
}
function closeBrief() { clearInterval(briefTimer); $('#brief').hidden = true; briefGo = null; }
function startMission(m) {
  closeBrief();
  if (SESSION) endSession(false);
  if (TRIAL) endTrial();
  leaveArcade();
  const base = missionBase(), cb = codeBase(), spec = m.start(base, cb);
  MISSION = { m, base, cb, mode: spec.mode, backup: JSON.stringify(cfg) };
  cfg.mode = spec.mode;
  Object.assign(cfg[spec.mode], spec.o);
  renderConfig();
  goType();
}
function endMission() {
  if (!MISSION) return;
  try { cfg = JSON.parse(MISSION.backup); } catch (e) { /* keep */ }
  MISSION = null;
  renderConfig();
  renderMissionBar();
}
// the bar above a running job or trial
function renderMissionBar() {
  const bar = $('#mission-bar');
  bar.hidden = !MISSION && !TRIAL;
  if (bar.hidden) return;
  const t = $('#mission-text'), s = $('#mission-stars'), who = $('#mission-who');
  t.innerHTML = ''; s.innerHTML = ''; who.innerHTML = '';
  if (TRIAL) {
    const tr = TRIAL.t;
    who.appendChild(skillIcon(tr.id, 'sk-ic'));
    t.appendChild(el('b', '', 'Trial: ' + SKILL[tr.id].name + ' ' + (tr.L + 1)));
    t.appendChild(document.createTextNode(tr.text));
    $('#mission-quit').textContent = 'leave the trial';
    return;
  }
  const m = MISSION.m;
  who.innerHTML = portrait(m.who, 'portrait mini');
  t.appendChild(el('b', '', m.title));
  t.appendChild(document.createTextNode(m.goal(MISSION.base, MISSION.cb)));
  s.appendChild(starsEl(starsOf(m.id)));
  $('#mission-quit').textContent = 'leave the job';
}
// called from showResult: did the job get done, and how well
function missionResult(r) {
  if (!MISSION || r.mode !== MISSION.mode) return null;
  const m = MISSION.m, d = DISTRICT[m.d], di = DISTRICTS.indexOf(d), hm = hallMult();
  const stars = m.eval(r, MISSION.base, MISSION.cb), before = starsOf(m.id), owned = districtOwned(d);
  const out = { m, stars, before, gold: 0, xp: 0, mats: 0, owned: false, city: false, contract: null };
  if (stars > before) {
    story().stars[m.id] = stars;
    if (!before) out.gold = Math.round((8 + 3 * di) * hm);
    out.xp = (stars - before) * (15 + 6 * di) + (!before ? 25 : 0);
    out.mats = Math.round((stars - before) * (3 + di) * hm);
    giveMat(d.mat, out.mats);
    if (!owned && districtOwned(d)) out.owned = d;
    out.city = !before && DISTRICTS.every(districtOwned);
  }
  const ct = contractsToday();
  if (stars && ct.ids.includes(m.id) && !ct.done.includes(m.id)) {
    ct.done.push(m.id);
    out.contract = contractPay(d);
    out.gold += out.contract.gold;
    giveMat(d.mat, out.contract.mats);
    out.mats += out.contract.mats;
    out.xp += 40;
  }
  hero().gold += out.gold;
  if (out.xp) bonus('mission', m.id, out.xp);
  saveHero();
  heroPending.push({ kind: 'mission', res: out });
  return out;
}
function missionCele(box, res) {
  const m = res.m, ch = CHARS[m.who], d = DISTRICT[m.d];
  const wrap = el('div', 'job-cele');
  wrap.style.setProperty('--dc', ch.color);
  wrap.appendChild(el('div', 'kind', res.stars ? 'job done' : 'job failed'));
  wrap.appendChild(el('h3', '', m.title));
  const st = starsEl(res.stars, 'big');
  [...st.children].forEach((s, i) => { s.style.animationDelay = (0.25 + i * 0.3) + 's'; if (s.classList.contains('on')) setTimeout(() => sfx('star', i), 250 + i * 300); });
  wrap.appendChild(st);
  const line = el('div', 'job-line');
  line.innerHTML = portrait(m.who, 'portrait mini');
  line.appendChild(el('p', '', res.stars ? d.done[jobsIn(d).indexOf(m) % d.done.length] : 'Not this time. ' + m.goal(MISSION ? MISSION.base : missionBase(), MISSION ? MISSION.cb : codeBase())));
  wrap.appendChild(line);
  const rw = [];
  if (res.xp) rw.push('+' + res.xp + ' xp');
  if (res.gold) rw.push('+' + res.gold + ' gold');
  if (res.mats) rw.push('+' + res.mats + ' ' + d.mat);
  if (res.stars && res.stars <= res.before) rw.push('your best here: ' + res.before + (res.before === 1 ? ' star' : ' stars'));
  if (rw.length) wrap.appendChild(el('p', 'rewards', rw.join(', ')));
  if (res.contract) wrap.appendChild(el('p', 'owned', 'Contract collected.'));
  if (res.stars >= 3 && res.before < 3) wrap.appendChild(el('p', 'rewards', 'Three stars: this job leaves the board.'));
  if (res.owned) wrap.appendChild(el('p', 'owned', res.owned.name + ' is yours. It pays 10 gold every night.'));
  if (res.city) wrap.appendChild(el('p', 'owned', 'Every district is yours. The whole city works for you now.'));
  const next = jobsIn(d).find(x => x !== m && starsOf(x.id) < 3) || MISSIONS.find(x => starsOf(x.id) < 3 && districtOpen(DISTRICT[x.d]));
  if (res.stars && next) {
    const b = el('button', 'btn small', 'next job: ' + next.title);
    b.onclick = () => { closeCelebrate(); showBrief(next); };
    wrap.appendChild(b);
  }
  box.appendChild(wrap);
}
function districtCele(box, d) {
  const wrap = el('div', 'job-cele');
  wrap.style.setProperty('--dc', d.color);
  wrap.innerHTML = portrait(d.who, 'portrait big');
  wrap.appendChild(el('div', 'kind', 'new district open'));
  wrap.appendChild(el('h3', '', d.name));
  wrap.appendChild(el('p', '', d.blurb + ' ' + jobsIn(d).length + ' new jobs.'));
  const b = el('button', 'btn small', 'go there');
  b.onclick = () => { closeCelebrate(); citySel = d.id; showView('story'); };
  wrap.appendChild(b);
  box.appendChild(wrap);
}
function turfIncome() { return DISTRICTS.filter(d => districtOpen(d) && districtOwned(d)).length * 10; }
