// typeahead: the chill music, in the mood of expedition 33. five songs of our own for a small orchestra in a
// large dark hall, all synthesised, no files.
// a song is six sounds, the base first. the one thing to know from outside is play(song, sounds): it starts
// the song, or lets a sound join at the next bar while the song runs on. who decides: the dive (music() in
// 65-lumen.js: one song per floor, one more sound per beaten diver) and follow() below, while you type.
// the old band (25-groove.js, "classic") is another player and knows nothing of this one.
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

  /* ---------------------------------------------------------------- the five songs */
  // bar: sixteenths in a bar. four chords, one a bar. layers: the six sounds, in the order they join.
  // a layer is a list of parts: [player, volume, length in sixteenths, octaves up, notes]. notes are
  // [step, chord tone] (0 to 2, then the octave above; 'b' is the bass), or 'pad' (the whole chord, held), or
  // 'tune' (the melody of the song: two versions of four bars)
  const SONGS = [
    { name: 'the waltz', bpm: 68, bar: 12, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]],
      layers: [
        [['drum', 0.13, 2, 0, [[0, 'b']]], ['brush', 0.05, 1, 0, [[4, 0], [8, 0]]], ['piano', 0.13, 7, 0, [[0, 'b']]]],
        [['piano', 0.06, 5, 0, [[2, 1], [4, 2], [8, 1]]]],
        [['strings', 0.025, 12, 0, 'pad']],
        [['celesta', 0.07, 5, 2, [[6, 0], [10, 2]]]],
        [['piano', 0.085, 4, 1, 'tune']],
        [['voice', 0.022, 4, 1, 'tune'], ['strings', 0.028, 12, 0, [[0, 'b']]]],
      ],
      tunes: [[[[0, 2], [8, 3]], [[0, 4]], [[0, 3], [8, 2]], [[0, 1]]], [[[0, 4], [6, 3], [8, 2]], [[0, 3]], [[0, 5], [6, 4], [8, 3]], [[0, 2]]]] },
    { name: 'the music box', bpm: 74, bar: 16, chords: [[50, 53, 57], [58, 62, 65], [55, 58, 62], [57, 61, 64]],
      layers: [
        [['brush', 0.05, 1, 0, [[0, 0], [6, 0], [8, 0], [14, 0]]], ['pluck', 0.13, 6, 0, [[0, 'b'], [8, 'b']]]],
        [['celesta', 0.057, 3, 1, [[0, 0], [2, 1], [4, 2], [6, 3], [8, 2], [10, 1], [12, 2], [14, 1]]]],
        [['strings', 0.034, 16, 0, [[0, 'b']]], ['strings', 0.011, 16, 0, 'pad']],
        [['pluck', 0.07, 3, 0, [[4, 2], [7, 1], [12, 2]]]],
        [['celesta', 0.09, 6, 2, 'tune']],
        [['strings', 0.036, 6, 1, 'tune']],
      ],
      tunes: [[[[0, 2], [4, 1], [6, 2]], [[0, 3], [8, 2]], [[0, 2], [4, 1], [6, 0]], [[0, 1]]], [[[0, 3], [6, 2]], [[0, 4], [8, 3]], [[0, 2], [6, 3], [12, 4]], [[0, 2]]]] },
    { name: 'the lament', bpm: 58, bar: 16, chords: [[52, 55, 59], [48, 52, 55], [57, 60, 64], [47, 51, 54]],
      layers: [
        [['drum', 0.15, 3, 0, [[0, 'b'], [3, 'b']]], ['brush', 0.05, 2, 0, [[0, 0], [3, 0], [8, 0]]], ['piano', 0.12, 9, 0, [[0, 'b']]]],
        [['strings', 0.042, 8, 0, [[0, 'b'], [8, 0]]]],
        [['piano', 0.055, 6, 0, [[4, 0], [4, 1], [4, 2], [12, 1], [12, 2]]]],
        [['strings', 0.022, 16, 1, 'pad']],
        [['strings', 0.034, 8, 1, 'tune'], ['piano', 0.045, 5, 1, 'tune']],
        [['voice', 0.03, 8, 1, 'tune']],
      ],
      tunes: [[[[0, 2]], [[0, 3], [10, 2]], [[0, 2], [8, 1]], [[0, 2]]], [[[0, 4], [12, 3]], [[0, 3]], [[0, 3], [6, 2], [8, 1]], [[0, 1]]]] },
    { name: 'the harp', bpm: 80, bar: 12, chords: [[48, 51, 55], [56, 60, 63], [51, 55, 58], [55, 59, 62]],
      layers: [
        [['brush', 0.05, 1, 0, [[0, 0], [6, 0], [10, 0]]], ['pluck', 0.14, 8, 0, [[0, 'b']]]],
        [['pluck', 0.05, 3, 0, [[0, 0], [2, 1], [4, 2], [6, 3], [8, 2], [10, 1]]]],
        [['strings', 0.025, 12, 0, 'pad']],
        [['piano', 0.063, 4, 1, [[4, 2], [10, 1]]]],
        [['strings', 0.042, 6, 1, 'tune']],
        [['celesta', 0.06, 6, 2, 'tune'], ['voice', 0.028, 12, 0, [[0, 2]]]],
      ],
      tunes: [[[[0, 2], [6, 3]], [[0, 4]], [[0, 3], [6, 2], [10, 1]], [[0, 2]]], [[[0, 4], [6, 2]], [[0, 3], [6, 4]], [[0, 5], [6, 3]], [[0, 2]]]] },
    { name: 'the choir', bpm: 64, bar: 16, chords: [[54, 57, 61], [50, 54, 57], [59, 62, 66], [49, 53, 56]],
      layers: [
        [['drum', 0.15, 3, 0, [[0, 'b'], [10, 'b']]], ['brush', 0.05, 1, 0, [[4, 0], [12, 0]]], ['piano', 0.12, 9, 0, [[0, 'b'], [10, 'b']]]],
        [['voice', 0.029, 16, 0, [[0, 0], [0, 2]]]],
        [['piano', 0.06, 4, 0, [[0, 0], [6, 1], [8, 2], [14, 1]]]],
        [['strings', 0.037, 7, 0, [[0, 'b'], [8, 'b']]]],
        [['voice', 0.033, 8, 1, 'tune']],
        [['celesta', 0.062, 3, 2, [[2, 0], [6, 1], [10, 2], [14, 1]]]],
      ],
      tunes: [[[[0, 2], [8, 1]], [[0, 2]], [[0, 3], [8, 2]], [[0, 1]]], [[[0, 3]], [[0, 4], [8, 3]], [[0, 2], [6, 1], [8, 0]], [[0, 2]]]] },
  ];
  const SOUNDS = 6;
  // another song than the last one
  const another = last => { const open = SONGS.map((_, i) => i).filter(i => i !== last); return open[Math.floor(Math.random() * open.length)]; };
  const PLAY = {
    piano: (a, t, n, v, d, b) => piano(a, t, hz(n), v, d, b), celesta: (a, t, n, v, d, b) => celesta(a, t, hz(n), v, d, b),
    pluck: (a, t, n, v, d, b) => pluck(a, t, hz(n), v, d, b), voice: (a, t, n, v, d, b) => voice(a, t, hz(n), v, d, b),
    strings: (a, t, n, v, d, b, pad) => strings(a, t, hz(n), v, d, b, pad ? 0.8 : 0.22),
    drum: (a, t, n, v, d, b) => drum(a, t, 120, 52, v, 0.4, b), brush: (a, t, n, v, d, b) => brush(a, t, v, 0.07 * d, b),
  };
  const HELD = { strings: 1, voice: 1 };   // bowed and sung notes are exact, struck ones a little human
  // one part of a sound at one sixteenth. round: how often the four bars went by
  function part([who, vol, len, up, notes], a, song, round, bar, st, t, bus) {
    const ch = song.chords[bar], six = 15 / song.bpm;
    const tone = i => (i === 'b' ? 36 + (ch[0] % 12) : ch[i % 3] + 12 * Math.floor(i / 3)) + 12 * up;
    const say = (n, l, pad) => PLAY[who](a, HELD[who] ? t : t + Math.random() * 0.014, n, vol * (HELD[who] ? 1 : 0.85 + Math.random() * 0.3), l * six, bus, pad);
    if (notes === 'pad') { if (st === 0) ch.forEach((n, i) => say(tone(i), len, true)); return; }
    if (notes !== 'tune') { for (const [x, i] of notes) if (x === st) say(tone(i), len); return; }
    const line = song.tunes[round % 2][bar], at = line.findIndex(n => n[0] === st);
    if (at >= 0) say(tone(line[at][1]), (at + 1 < line.length ? line[at + 1][0] : song.bar) - st);
  }
  // one sixteenth of a song with its first n sounds
  function sixteenth(a, song, n, round, step, t, bus) {
    const bar = Math.floor(step / song.bar), st = step % song.bar;
    for (let i = 0; i < n; i++) for (const x of song.layers[i]) part(x, a, song, round, bar, st, t, bus);
  }

  /* ---------------------------------------------------------------- the player */
  const VOLUME = { quiet: 0.95, normal: 1.75, loud: 3 };
  const volume = () => (VOLUME[lsGet('music.vol', 'normal')] ? lsGet('music.vol', 'normal') : 'normal');
  // now: what plays. id: the song, sounds: how many are heard, want: how many should be, from the next bar on
  let now = null, last = null, typing = false, timer = null;
  // dry plus the echo of the hall, behind one fader: closing it ends both, so two songs never overlap
  function desk(a) {
    const r = rig(a), bus = a.createGain(), hall = a.createConvolver(), wet = a.createGain(), out = a.createGain();
    bus.gain.value = 0.3;   // measured: much lower and laptop speakers at half volume play nothing
    hall.buffer = r.ir;
    wet.gain.value = 0.35;
    out.gain.value = VOLUME[volume()];
    bus.connect(out);
    bus.connect(hall).connect(wet).connect(out);
    out.connect(r.in);
    return { bus, out };
  }
  function play(id, sounds) {
    sounds = Math.max(1, Math.min(SOUNDS, sounds));
    const a = on() && grMusicOn() ? audio() : null;
    if (!a) return stop();
    if (now && now.id === id) { now.want = sounds; return; }
    const wait = now ? 0.5 : 0.08;
    stop();
    last = id;
    now = Object.assign({ a, id, sounds, want: sounds, step: 0, round: 0, at: a.currentTime + wait, beat: 0 }, desk(a));
    timer = setInterval(tick, 25);
  }
  function stop() {
    if (!now) return;
    clearInterval(timer);
    const { a, out } = now;
    now = null;
    out.gain.setTargetAtTime(0.0001, a.currentTime, 0.08);
    setTimeout(() => out.disconnect(), 800);
  }
  function tick() {
    const { a } = now;
    if (document.hidden || now.at < a.currentTime - 0.3) { now.at = a.currentTime + 0.1; if (document.hidden) return; }   // no pile of late notes
    // far ahead, so a slow frame of the reef never makes the music drag
    while (now.at < a.currentTime + 0.9) {
      let song = SONGS[now.id];
      if (now.step % song.bar === 0) now.sounds = now.want;   // a new sound joins with the bar
      // while you type one song follows the other, every six rounds
      if (typing && now.step === 0 && now.round === 6) { last = now.id = another(now.id); now.round = 0; song = SONGS[now.id]; }
      sixteenth(a, song, now.sounds, now.round, now.step, now.at, now.bus);
      if (now.step % 4 === 0) { const n = now; setTimeout(() => { n.beat = performance.now(); }, Math.max(0, (now.at - a.currentTime) * 1000)); }
      now.at += 15 / song.bpm;
      now.step = (now.step + 1) % (song.bar * 4);
      if (!now.step) now.round++;
    }
  }
  // the chord that sounds right now [root, third, fifth], so the beeps of the game fit in. null: no music
  function chord() {
    if (!now) return null;
    const song = SONGS[now.id], all = song.bar * 4, step = Math.floor(now.step - (now.at - now.a.currentTime) * song.bpm / 15);
    return song.chords[Math.floor((((step % all) + all) % all) / song.bar)];
  }
  const beat = () => (now ? now.beat : 0);   // when the last beat fell: the water breathes with it

  /* ---------------------------------------------------------------- while you type, and the settings */
  // on every change of view: the music runs on from a test to its result and into the next test
  function follow(v) {
    const was = typing;
    typing = v === 'test' || v === 'result';
    if (typing && was && now) return;
    stop();
    if (typing) play(another(last), SOUNDS);
  }
  const current = () => (!grMusicOn() ? 'off' : on() ? 'chill' : 'classic');
  function choose(id) {
    lsSet('root.music', id === 'off' ? 'off' : 'on');
    if (id !== 'off') lsSet('music.set', id);
    refresh();
  }
  function setVolume(id) { lsSet('music.vol', id); if (now) now.out.gain.setTargetAtTime(VOLUME[volume()], now.a.currentTime, 0.05); }
  // a switch was changed: whoever decides here asks again
  function refresh() {
    stop();
    grooveStop();
    if (view === 'lumen') Lumen.music(); else follow(view);
  }
  return { on, SONGS, SOUNDS, another, play, stop, chord, beat, sixteenth, desk, follow, refresh, current, choose, volume, setVolume,
    playing: () => now && { id: now.id, sounds: now.sounds, want: now.want, step: now.step, round: now.round } };
})();
