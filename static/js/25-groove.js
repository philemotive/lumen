// typeahead: the groove of root. a small step sequencer made with the web audio api, no files.
// like a band that joins you: every right move in a row brings in one more player (beat, hats, bass,
// keys, lead), a mistake sends them home. the screen pulses on the beat. off with the music switch
// in the game, or with the sound switch of the app.
'use strict';

const GR = { on: false, level: 0, step: 0, next: 0, timer: null, loop: 0, typing: false, fight: false, piece: 0, layers: 1, bpm: 104, bus: null, style: 'lofi', boss: false };
const GR_BAND = [['🥁', 'beat'], ['🎩', 'hats'], ['🎸', 'bass'], ['🎹', 'keys'], ['🎺', 'lead']];
const GR_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];   // a minor, f, c, g
const grMtof = m => 440 * Math.pow(2, (m - 69) / 12);
const grMusicOn = () => lsGet('root.music', 'on') !== 'off';

function grNote(a, t, f, dur, type, vol, f1) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(GR.bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function grNoise(a, t, dur, vol, hp) {
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf;
  f.type = 'highpass';
  f.frequency.value = hp;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(GR.bus);
  s.start(t);
}
// styles: each biome of the map has its own groove (tempo, chords, drums, the lead sound)
const GR_STYLES = {
  lofi: { bpm: 92, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], drums: 'lofi', lead: 'triangle', arp: [0, 1, 2, 1] },
  forest: { bpm: 86, chords: [[50, 54, 57], [47, 50, 54], [43, 47, 50], [45, 49, 52]], drums: 'soft', lead: 'sine', arp: [0, 2, 1, 2] },
  surf: { bpm: 116, chords: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], drums: 'four', lead: 'triangle', arp: [0, 1, 2, 0] },
  funk: { bpm: 104, chords: [[52, 55, 59], [57, 60, 64], [50, 54, 57], [55, 59, 62]], drums: 'funk', lead: 'sawtooth', arp: [0, 2, 0, 1] },
  western: { bpm: 94, chords: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]], drums: 'half', lead: 'triangle', arp: [2, 1, 0, 1] },
  chip: { bpm: 124, chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], drums: 'four', lead: 'square', arp: [0, 1, 2, 1] },
  dark: { bpm: 84, chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], drums: 'half', lead: 'sawtooth', arp: [0, 1, 0, 2] },
  ambient: { bpm: 100, chords: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 54]], drums: 'soft', lead: 'sine', arp: [0, 2, 1, 0] },
};
// the chill set instead of the band (69-belle.js)
const belleOn = () => typeof Belle !== 'undefined' && Belle.on();
// sixteenths in a bar: four beats, or what the piece of the chill set has
const grBar = () => (belleOn() ? Belle.piece().bar : 16);
function grStyle() {
  const plain = GR_STYLES[GR.style] || GR_STYLES.lofi, base = belleOn() ? Object.assign({}, plain, { bpm: Belle.piece().bpm, chords: Belle.piece().chords }) : plain, m = GR.mod;
  if (belleOn() && GR.fight) base.bpm *= 1.3;   // the fight keeps the pulse of the map, only faster
  if (!m) return base;
  return Object.assign({}, base, { bpm: base.bpm + (belleOn() ? 0 : m.bpm || 0), lead: m.lead || base.lead, drums: m.drums || base.drums,
    chords: base.chords.map(ch => ch.map(n => n + (m.tr || 0))), arp: m.arp || base.arp });
}
// one sixteenth: which players play depends on how many have joined, how they play on the style
function grStep(a, s, t) {
  if (belleOn()) { Belle.step(a, s, t); return; }
  const S = grStyle(), bar = Math.floor(s / 16) % 4, st = s % 16, ch = S.chords[bar], L = GR.level, boss = GR.boss;
  const kick = { four: [0, 4, 8, 12], lofi: [0, 7, 10], half: [0, 10], funk: [0, 3, 6, 10], soft: [0, 8] }[S.drums];
  const snare = { four: [4, 12], lofi: [4, 12], half: [8], funk: [4, 12], soft: [] }[S.drums];
  if (L >= 1 && (kick.includes(st) || (boss && st === 14))) grNote(a, t, boss ? 120 : 150, 0.28, 'sine', 0.55, 40);
  if (L >= 2) {
    const hat = S.drums === 'funk' ? st % 2 === 1 : S.drums === 'half' ? st % 4 === 2 : st % 4 === 2;
    if (hat) grNoise(a, t, 0.04, S.drums === 'soft' ? 0.05 : 0.09, 7500);
    if (snare.includes(st)) grNoise(a, t, 0.14, 0.16, 1400);
    if (S.drums === 'funk' && (st === 7 || st === 15)) grNoise(a, t, 0.05, 0.05, 2000);
    if (S.drums === 'soft' && st % 2 === 0) grNoise(a, t, 0.03, 0.035, 9000);
  }
  if (L >= 3 && ({ funk: [0, 3, 6, 8, 10, 14], half: [0, 10], soft: [0, 8] }[S.drums] || [0, 3, 6, 8, 11, 14]).includes(st)) grNote(a, t, grMtof(ch[0] - 24), 0.22, S.drums === 'funk' ? 'sawtooth' : 'triangle', S.drums === 'funk' ? 0.12 : 0.24);
  if (L >= 4 && st % 2 === 0) grNote(a, t, grMtof(ch[S.arp[(st / 2) % 4]] + 12), 0.14, S.lead === 'sawtooth' ? 'triangle' : S.lead, S.lead === 'square' ? 0.03 : 0.07);
  if (L >= 5) {
    if (st === 0) for (const m of ch) grNote(a, t, grMtof(m), 1.9, 'sine', 0.05);
    const mel = { 0: 2, 6: 1, 10: 2, 12: 0 }[st];
    if (mel != null) grNote(a, t, grMtof(ch[mel] + 12 + (bar === 3 && st === 12 ? 2 : 0)), 0.32, S.lead, S.lead === 'sine' ? 0.06 : 0.028);
  }
  if (st % 4 === 0) setTimeout(grBeat, Math.max(0, (t - a.currentTime) * 1000));
}
function grBeat() {
  GR.lastBeat = performance.now();
  const v = document.getElementById('view-levels');
  if (!v || !GR.on || GR.level < 1) return;
  v.classList.add('beat');
  setTimeout(() => v.classList.remove('beat'), 110);
}
function grTick() {
  const a = AC;
  if (!a || !GR.on) return;
  if (document.hidden || GR.next < a.currentTime - 0.3) { GR.next = a.currentTime + 0.1; if (document.hidden) return; }   // no pile of late notes
  const spb = 60 / (grStyle().bpm + (GR.boss ? 12 : 0)) / 4;
  // plan ahead, so a slow frame of the reef never makes the music drag. a fight stays close to your streak
  const ahead = !belleOn() ? 0.12 : GR.fight ? 0.3 : 0.9;
  while (GR.next < a.currentTime + ahead) { grStep(a, GR.step, GR.next); GR.next += spb; GR.step = (GR.step + 1) % (grBar() * 4); if (!GR.step) GR.loop++; }
}
// fight: the battle piece of the chill set plays (69-belle.js). left out, the scene stays as it is
function grooveStart(style, boss, mod, fight) {
  if (style) GR.style = style;
  const turn = GR.on && belleOn() && ((fight != null && fight !== GR.fight) || GR.piece !== GR.playing);   // another scene or piece: this one ends first
  if (turn) grooveStop();
  if (fight != null) GR.fight = fight;
  GR.mod = mod || null;
  GR.boss = !!boss;
  if (GR.on || !grMusicOn()) return;
  const a = audio();
  if (!a) return;
  GR.bus = a.createGain();
  GR.bus.gain.value = 0.5;
  GR.out = GR.bus;
  if (belleOn()) GR.out = Belle.bus(a, GR.bus); else GR.bus.connect(a.destination);
  GR.on = true;
  GR.step = GR.loop = 0;
  GR.playing = GR.piece;
  GR.next = a.currentTime + (turn ? 0.5 : 0.08);
  GR.timer = setInterval(grTick, 25);
}
function grooveSet(n) { GR.level = Math.max(0, Math.min(5, n)); }
function grooveStop() {
  if (!GR.on) return;
  GR.on = false;
  clearInterval(GR.timer);
  const bus = GR.out;
  try { bus.gain.setTargetAtTime(0.0001, AC.currentTime, 0.08); setTimeout(() => bus.disconnect(), 800); } catch (e) { /* ignore */ }
  GR.level = 0;
}
// the band in the top bar: who is playing right now
function grBandEl(level) {
  const box = el('div', 'gr-band' + (level >= 5 ? ' full' : ''));
  box.title = 'your band: every right move in a row brings in a player, a mistake sends them home';
  (belleOn() ? Belle.BAND : GR_BAND).forEach(([ico, name], i) => { const s = el('span', i < level ? 'on' : '', ico); s.title = name; box.appendChild(s); });
  const m = el('button', 'gr-mute', grMusicOn() && lsGet('sound', 'on') !== 'off' ? '♪' : '♪̸');
  m.title = 'music on or off';
  m.onclick = () => { lsSet('root.music', grMusicOn() ? 'off' : 'on'); if (grMusicOn()) { grooveStart(); grooveSet(level); } else grooveStop(); renderLevels(); };
  box.appendChild(m);
  return box;
}
