// typeahead: the chill music, in the mood of expedition 33. five pieces of our own for a small orchestra in
// a large dark hall, all synthesised, no files. every floor of the dive has one, never the same twice in a row.
// calm (the map, and while you type): a floor starts with a small beat only, and every fight won on it adds
// one more sound (LAYERS). fight: the same piece closer and faster, where every right answer in a row brings
// in a player and a miss sends them home. only one scene is ever heard at a time.
// it takes the place of the groove's band (25-groove.js). the short game sounds (14-story.js) are not touched.
// the switch is "background music" in the appearance menu: chill, classic (the old band) or off.
'use strict';

const Belle = (() => {
  const on = () => lsGet('music.set', 'chill') !== 'classic';
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const rigs = new WeakMap();

  // one per audio context: the echo of the hall, the vibrato and a soft limiter
  function rig(a) {
    if (rigs.has(a)) return rigs.get(a);
    const out = a.createGain(), comp = a.createDynamicsCompressor();
    out.gain.value = 0.72;
    comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const len = Math.floor(a.sampleRate * 2.8), pre = Math.floor(a.sampleRate * 0.022), ir = a.createBuffer(2, len, a.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let low = 0;
      for (let i = pre; i < len; i++) {
        const x = (i - pre) / (len - pre);
        low += ((Math.random() * 2 - 1) - low) * (0.5 - 0.42 * x);   // the tail gets darker, like a stone hall
        d[i] = low * Math.pow(1 - x, 3.2);
      }
    }
    comp.connect(out).connect(a.destination);
    // a slow vibrato shared by the strings and the voice
    const lfo = a.createOscillator(), depth = a.createGain();
    lfo.frequency.value = 5.1; depth.gain.value = 9;
    lfo.connect(depth); lfo.start();
    const wave = amps => a.createPeriodicWave(new Float32Array(amps.length + 1), new Float32Array([0, ...amps]));
    const r = { in: comp, ir, vib: depth, piano: wave([1, 0.42, 0.3, 0.13, 0.09, 0.05, 0.03, 0.015]) };
    rigs.set(a, r);
    return r;
  }
  function env(a, t, vol, attack, dur) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function osc(a, t, end, f, type, cents) {
    const o = a.createOscillator();
    if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
    o.frequency.setValueAtTime(f, t);
    if (cents) o.detune.value = cents;
    o.start(t);
    o.stop(end);
    return o;
  }

  /* ---------------------------------------------------------------- the instruments */
  function piano(a, t, f, vol, dur, bus) {
    const r = rig(a), len = Math.max(0.9, dur * 1.8), g = env(a, t, vol, 0.005, len), lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(7000, f * 6 + 500), t);              // the felt hammer: bright, then round
    lp.frequency.exponentialRampToValueAtTime(Math.min(3000, f * 2 + 200), t + 0.5);
    for (const c of [-3, 4]) osc(a, t, t + len + 0.05, f, r.piano, c).connect(lp);
    lp.connect(g);
    g.connect(bus);
  }
  function celesta(a, t, f, vol, dur, bus) {
    const len = Math.max(0.35, dur * 1.8), g = env(a, t, vol, 0.003, len), h = env(a, t, vol * 0.22, 0.002, len * 0.3);
    osc(a, t, t + len + 0.05, f, 'sine').connect(g);
    osc(a, t, t + len + 0.05, Math.min(f * 4.02, 12000), 'sine').connect(h);
    g.connect(bus);
    h.connect(bus);
  }
  function swell(a, t, vol, dur, attack) {   // bowed and sung notes: in, hold, out
    const g = a.createGain(), at = Math.min(attack, dur * 0.4);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + at);
    g.gain.setValueAtTime(vol, t + Math.max(at, dur * 0.65));
    g.gain.linearRampToValueAtTime(0, t + dur + 0.18);
    return g;
  }
  function strings(a, t, f, vol, dur, bus, attack = 0.16) {
    const g = swell(a, t, vol, dur, attack), lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(3200, 700 + f * 2.2);
    for (const c of [-8, 7]) { const o = osc(a, t, t + dur + 0.25, f, 'sawtooth', c); rig(a).vib.connect(o.detune); o.connect(lp); }
    lp.connect(g);
    g.connect(bus);
  }
  function voice(a, t, f, vol, dur, bus) {
    const g = swell(a, t, vol, dur, 0.22);
    const mouth = [[760, 5, 1], [1150, 7, 0.6], [2700, 9, 0.22]].map(([ff, q, amp]) => {   // the vowel: ah
      const b = a.createBiquadFilter(), v = a.createGain();
      b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; v.gain.value = amp * 2.4;
      b.connect(v).connect(g);
      return b;
    });
    for (const c of [-6, 5]) { const o = osc(a, t, t + dur + 0.25, f, 'sawtooth', c); rig(a).vib.connect(o.detune); mouth.forEach(b => o.connect(b)); }
    const body = a.createGain();
    body.gain.value = 0.5;
    osc(a, t, t + dur + 0.25, f, 'sine').connect(body).connect(g);
    g.connect(bus);
  }
  function drum(a, t, f0, f1, vol, dur, bus) {
    const g = env(a, t, vol, 0.004, dur), o = osc(a, t, t + dur + 0.05, f0, 'sine');
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.6);
    o.connect(g);
    g.connect(bus);
  }
  // a plucked string (harp, music box)
  function pluck(a, t, f, vol, dur, bus) {
    const len = Math.max(0.5, dur * 2), g = env(a, t, vol, 0.004, len), lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(4200, f * 5 + 300), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(220, f * 1.2), t + len * 0.6);
    osc(a, t, t + len + 0.05, f, 'triangle').connect(lp);
    osc(a, t, t + len + 0.05, f * 2, 'sine', 4).connect(lp);
    lp.connect(g);
    g.connect(bus);
  }
  // a brush on a small drum: the one part of the beat that laptop speakers can play
  function brush(a, t, vol, dur, bus) {
    const r = rig(a);
    if (!r.hiss) { r.hiss = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = r.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = a.createBufferSource(), f = a.createBiquadFilter(), g = env(a, t, vol, 0.006, dur);
    n.buffer = r.hiss;
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.6;
    n.connect(f).connect(g).connect(bus);
    n.start(t, Math.random() * 0.8);
    n.stop(t + dur + 0.02);
  }

  /* ---------------------------------------------------------------- the five pieces */
  // bar: sixteenths in a bar. four chords, one a bar. layers: what joins after each won fight, the beat first.
  // a layer is a list of parts: [player, volume, length in sixteenths, octaves up, notes]. notes are
  // [step, chord tone] (0 to 2, then the octave above; 'b' is the bass), or 'pad' (the whole chord, held), or
  // 'tune' (the melody of the piece: two versions of four bars). roll: the moving notes of the fight
  const PIECES = [
    { name: 'the waltz', bpm: 68, bar: 12, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]], lead: 'piano', roll: ['piano', [0, 1, 2, 3, 2, 1]],
      layers: [
        [['drum', 0.13, 2, 0, [[0, 'b']]], ['brush', 0.05, 1, 0, [[4, 0], [8, 0]]], ['piano', 0.13, 7, 0, [[0, 'b']]]],
        [['piano', 0.06, 5, 0, [[2, 1], [4, 2], [8, 1]]]],
        [['strings', 0.014, 12, 0, 'pad']],
        [['celesta', 0.028, 5, 2, [[6, 0], [10, 2]]]],
        [['piano', 0.085, 4, 1, 'tune']],
        [['voice', 0.022, 4, 1, 'tune'], ['strings', 0.028, 12, 0, [[0, 'b']]]],
      ],
      tunes: [[[[0, 2], [8, 3]], [[0, 4]], [[0, 3], [8, 2]], [[0, 1]]], [[[0, 4], [6, 3], [8, 2]], [[0, 3]], [[0, 5], [6, 4], [8, 3]], [[0, 2]]]] },
    { name: 'the music box', bpm: 74, bar: 16, chords: [[50, 53, 57], [58, 62, 65], [55, 58, 62], [57, 61, 64]], lead: 'celesta', roll: ['celesta', [0, 1, 2, 3, 2, 1, 2, 1]],
      layers: [
        [['brush', 0.05, 1, 0, [[0, 0], [6, 0], [8, 0], [14, 0]]], ['pluck', 0.13, 6, 0, [[0, 'b'], [8, 'b']]]],
        [['celesta', 0.026, 3, 1, [[0, 0], [2, 1], [4, 2], [6, 3], [8, 2], [10, 1], [12, 2], [14, 1]]]],
        [['strings', 0.034, 16, 0, [[0, 'b']]], ['strings', 0.011, 16, 0, 'pad']],
        [['pluck', 0.05, 3, 0, [[4, 2], [7, 1], [12, 2]]]],
        [['celesta', 0.05, 6, 2, 'tune']],
        [['strings', 0.02, 6, 1, 'tune']],
      ],
      tunes: [[[[0, 2], [4, 1], [6, 2]], [[0, 3], [8, 2]], [[0, 2], [4, 1], [6, 0]], [[0, 1]]], [[[0, 3], [6, 2]], [[0, 4], [8, 3]], [[0, 2], [6, 3], [12, 4]], [[0, 2]]]] },
    { name: 'the lament', bpm: 58, bar: 16, chords: [[52, 55, 59], [48, 52, 55], [57, 60, 64], [47, 51, 54]], lead: 'strings', roll: ['piano', [0, 2, 1, 2, 3, 2, 1, 2]],
      layers: [
        [['drum', 0.15, 3, 0, [[0, 'b'], [3, 'b']]], ['brush', 0.05, 2, 0, [[0, 0], [3, 0], [8, 0]]], ['piano', 0.12, 9, 0, [[0, 'b']]]],
        [['strings', 0.042, 8, 0, [[0, 'b'], [8, 0]]]],
        [['piano', 0.055, 6, 0, [[4, 0], [4, 1], [4, 2], [12, 1], [12, 2]]]],
        [['strings', 0.012, 16, 1, 'pad']],
        [['strings', 0.034, 8, 1, 'tune'], ['piano', 0.045, 5, 1, 'tune']],
        [['voice', 0.024, 8, 1, 'tune']],
      ],
      tunes: [[[[0, 2]], [[0, 3], [10, 2]], [[0, 2], [8, 1]], [[0, 2]]], [[[0, 4], [12, 3]], [[0, 3]], [[0, 3], [6, 2], [8, 1]], [[0, 1]]]] },
    { name: 'the harp', bpm: 80, bar: 12, chords: [[48, 51, 55], [56, 60, 63], [51, 55, 58], [55, 59, 62]], lead: 'strings', roll: ['pluck', [0, 2, 1, 3, 2, 4]],
      layers: [
        [['brush', 0.05, 1, 0, [[0, 0], [6, 0], [10, 0]]], ['pluck', 0.14, 8, 0, [[0, 'b']]]],
        [['pluck', 0.05, 3, 0, [[0, 0], [2, 1], [4, 2], [6, 3], [8, 2], [10, 1]]]],
        [['strings', 0.014, 12, 0, 'pad']],
        [['piano', 0.045, 4, 1, [[4, 2], [10, 1]]]],
        [['strings', 0.03, 6, 1, 'tune']],
        [['celesta', 0.03, 6, 2, 'tune'], ['voice', 0.014, 12, 0, [[0, 2]]]],
      ],
      tunes: [[[[0, 2], [6, 3]], [[0, 4]], [[0, 3], [6, 2], [10, 1]], [[0, 2]]], [[[0, 4], [6, 2]], [[0, 3], [6, 4]], [[0, 5], [6, 3]], [[0, 2]]]] },
    { name: 'the choir', bpm: 64, bar: 16, chords: [[54, 57, 61], [50, 54, 57], [59, 62, 66], [49, 53, 56]], lead: 'voice', roll: ['piano', [0, 1, 2, 1, 3, 1, 2, 1]],
      layers: [
        [['drum', 0.15, 3, 0, [[0, 'b'], [10, 'b']]], ['brush', 0.05, 1, 0, [[4, 0], [12, 0]]], ['piano', 0.12, 9, 0, [[0, 'b'], [10, 'b']]]],
        [['voice', 0.018, 16, 0, [[0, 0], [0, 2]]]],
        [['piano', 0.06, 4, 0, [[0, 0], [6, 1], [8, 2], [14, 1]]]],
        [['strings', 0.034, 7, 0, [[0, 'b'], [8, 'b']]]],
        [['voice', 0.03, 8, 1, 'tune']],
        [['celesta', 0.022, 3, 2, [[2, 0], [6, 1], [10, 2], [14, 1]]]],
      ],
      tunes: [[[[0, 2], [8, 1]], [[0, 2]], [[0, 3], [8, 2]], [[0, 1]]], [[[0, 3]], [[0, 4], [8, 3]], [[0, 2], [6, 1], [8, 0]], [[0, 2]]]] },
  ];
  const LAYERS = 6;
  const ALONE = [1.5, 1.35, 1.2, 1.1, 1, 1];   // few sounds play a little louder, or a laptop swallows them
  const BAND = [['🎹', 'moving notes'], ['🎻', 'cello'], ['🎼', 'strings'], ['🔔', 'melody'], ['🕯️', 'voice']];   // who joins in a fight
  const piece = () => PIECES[GR.piece] || PIECES[0];
  // another piece than the last one
  const another = last => { const open = PIECES.map((_, i) => i).filter(i => i !== last); return open[Math.floor(Math.random() * open.length)]; };
  const PLAY = {
    piano: (a, t, n, v, d, b) => piano(a, t, hz(n), v, d, b), celesta: (a, t, n, v, d, b) => celesta(a, t, hz(n), v, d, b),
    pluck: (a, t, n, v, d, b) => pluck(a, t, hz(n), v, d, b), voice: (a, t, n, v, d, b) => voice(a, t, hz(n), v, d, b),
    strings: (a, t, n, v, d, b, pad) => strings(a, t, hz(n), v, d, b, pad ? 0.8 : 0.22),
    drum: (a, t, n, v, d, b) => drum(a, t, 120, 52, v, 0.4, b), brush: (a, t, n, v, d, b) => brush(a, t, v, 0.07 * d, b),
  };
  const HELD = { strings: 1, voice: 1 };   // bowed and sung notes are exact, struck ones a little human
  function part([who, vol, len, up, notes], a, P, bar, st, ch, six, t) {
    const tone = i => (i === 'b' ? 36 + (ch[0] % 12) : ch[i % 3] + 12 * Math.floor(i / 3)) + 12 * up, bus = GR.bus;
    const say = (n, l, pad) => PLAY[who](a, HELD[who] ? t : t + Math.random() * 0.014, n, vol * (GR.fight || GR.typing ? 1 : ALONE[GR.heard - 1] || 1) * (HELD[who] ? 1 : 0.85 + Math.random() * 0.3), l * six, bus, pad);
    if (notes === 'pad') { if (st === 0) ch.forEach((n, i) => say(tone(i), len, true)); return; }
    if (notes !== 'tune') { for (const [x, i] of notes) if (x === st) say(tone(i), len); return; }
    // the tune rests every third round, so it stays welcome
    if (GR.loop % 3 === 2) return;
    const line = P.tunes[GR.loop % 3][bar], at = line.findIndex(n => n[0] === st);
    if (at >= 0) say(tone(line[at][1]), (at + 1 < line.length ? line[at + 1][0] : P.bar) - st);
  }
  function step(a, s, t) {
    // while you type nobody wins fights: the whole piece plays, and another one follows every six rounds
    if (GR.typing && s === 0 && GR.loop && GR.loop % 6 === 0) { GR.piece = GR.playing = another(GR.piece); GR.loop = 0; }
    const P = piece(), S = grStyle(), bar = Math.floor(s / P.bar) % 4, st = s % P.bar, ch = S.chords[bar], six = 15 / (S.bpm + (GR.boss ? 12 : 0));
    if (GR.fight) battle(a, P, bar, st, ch, six, t);
    else {
      // after a won fight the floor sounds as before for one bar, then the new sound joins
      if (GR.heard == null) GR.heard = Math.max(1, GR.layers - 1);
      if (GR.heard !== GR.layers && st === 0 && (bar >= 1 || GR.loop)) GR.heard = GR.layers;
      const n = GR.typing ? LAYERS : GR.heard;
      for (let i = 0; i < n; i++) for (const x of P.layers[i]) part(x, a, P, bar, st, ch, six, t);
    }
    if (st % 4 === 0) setTimeout(grBeat, Math.max(0, (t - a.currentTime) * 1000));
  }
  function battle(a, P, bar, st, ch, six, t) {
    // a player comes in on the next beat, and goes home at once
    if (GR.level < GR.crew || st % 4 === 0) GR.crew = GR.level;
    const L = GR.crew || 0, [who, roll] = P.roll, play = x => part(x, a, P, bar, st, ch, six, t);
    if (L >= 1) {
      if (st % 2 === 0) play([who, st % 4 ? 0.042 : 0.06, 3, who === 'celesta' ? 1 : 0, [[st, roll[(st / 2 + (bar === 3 ? 1 : 0)) % roll.length]]]]);
      play(['drum', GR.boss ? 0.17 : 0.1, 2, 0, GR.boss ? [[0, 'b'], [8, 'b']] : [[0, 'b']]]);
      play(['piano', 0.11, 8, 0, [[0, 'b']]]);
      play(['brush', 0.035, 1, 0, [[4, 0], [8, 0], [12, 0]]]);
    }
    if (L >= 2 && st % 4 === 0) strings(a, t, hz(48 + (ch[0] % 12)), st ? 0.022 : 0.032, six * 3.2, GR.bus, 0.07);   // the cello walks with the beat
    if (L >= 3) play(['strings', 0.011, P.bar, 1, 'pad']);
    if (L >= 4) play([P.lead === 'voice' ? 'strings' : P.lead, { piano: 0.08, celesta: 0.05 }[P.lead] || 0.026, 4, P.lead === 'celesta' ? 2 : 1, 'tune']);
    if (L >= 5) play(['voice', 0.032, 4, 1, 'tune']);
  }

  /* ---------------------------------------------------------------- volume and scenes */
  const VOLUME = { quiet: 0.55, normal: 1, loud: 2 };
  const volume = () => (VOLUME[lsGet('music.vol', 'normal')] ? lsGet('music.vol', 'normal') : 'normal');
  function setVolume(id) { lsSet('music.vol', id); if (GR.on && GR.out && AC) GR.out.gain.setTargetAtTime(VOLUME[volume()], AC.currentTime, 0.05); }
  // the way out of a scene: dry plus its own echo, behind one fader. closing that fader ends the echo too,
  // so the next scene starts in silence
  function bus(a, node) {
    const r = rig(a), out = a.createGain(), hall = a.createConvolver(), wet = a.createGain();
    node.gain.value = GR.fight ? 0.36 : 0.25;   // measured: much lower and laptop speakers at half volume play nothing
    hall.buffer = r.ir;
    wet.gain.value = GR.fight ? 0.22 : 0.4;
    out.gain.value = VOLUME[volume()];
    node.connect(out);
    node.connect(hall).connect(wet).connect(out);
    out.connect(r.in);
    GR.crew = 0;
    GR.heard = null;
    return out;
  }

  // called on every change of view: the music runs on from test to result and into the next test
  function follow(v) {
    const typing = v === 'test' || v === 'result';
    if (typing && GR.on && GR.typing) return;
    if (v !== 'levels' || GR.typing) grooveStop();
    GR.typing = typing && on();
    if (!GR.typing) return;
    GR.piece = another(GR.piece);
    grooveStart(null, false, null, false);
  }
  // the dive tells where it is: each floor gets its own piece (kept in the run, so a reload plays on with it)
  function floor(R, S) {
    if (!R.tune || R.tune.floor !== R.floor) {
      const cleared = Object.values(R.map?.rooms || {}).filter(r => r.d && ['fight', 'shoal', 'echo', 'boss'].includes(r.t)).length;
      R.tune = { floor: R.floor, id: another(S.lastTune), won: cleared };
      S.lastTune = R.tune.id;
    }
    GR.piece = R.tune.id;
    GR.layers = Math.min(LAYERS, 1 + R.tune.won);
  }
  function won(R) { if (R.tune) R.tune.won++; }
  // chill, classic or off
  const current = () => (!grMusicOn() ? 'off' : on() ? 'chill' : 'classic');
  function choose(id) {
    const { on: playing, level, style, boss, mod, typing, fight } = GR;
    grooveStop();
    lsSet('root.music', id === 'off' ? 'off' : 'on');
    if (id !== 'off') lsSet('music.set', id);
    if (typing || view === 'test' || view === 'result') follow(view);
    else if (playing) { grooveStart(style, boss, mod, fight); grooveSet(level); }
  }
  return { on, PIECES, BAND, piece, another, floor, won, step, bus, follow, current, choose, volume, setVolume };
})();
