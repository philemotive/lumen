// A 16-step instrument. The live scheduler and WAV renderer use exactly the
// same voices, tempo, envelopes and effects. All sounds are made locally.
'use strict';
const TideSound = (() => {
  const bpm = 92,
    dt = 60 / bpm / 4,
    ratios = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function engine(a) {
    const bus = a.createGain(),
      delay = a.createDelay(1),
      feed = a.createGain(),
      filter = a.createBiquadFilter();
    const master = a.createDynamicsCompressor();
    bus.gain.value = 0.59;
    filter.frequency.value = 2300;
    delay.delayTime.value = dt * 3;
    feed.gain.value = 0.31;
    bus.connect(master);
    bus.connect(delay).connect(filter).connect(feed);
    feed.connect(delay);
    feed.connect(master);
    master.connect(a.destination);
    function note(when, midi, dur, vol, kind = 'sine', attack = 0.009, slide = 0, pan = 0) {
      const o = a.createOscillator(),
        g = a.createGain(),
        pos = a.createStereoPanner();
      pos.pan.value = pan;
      o.type = kind;
      o.frequency.setValueAtTime(hz(midi), when);
      if (slide) o.frequency.exponentialRampToValueAtTime(hz(midi + slide), when + minDur(dur));
      g.gain.setValueAtTime(0.00001, when);
      g.gain.linearRampToValueAtTime(vol, when + attack);
      g.gain.exponentialRampToValueAtTime(0.00001, when + dur);
      o.connect(g).connect(pos).connect(bus);
      o.start(when);
      o.stop(when + dur + 0.02);
    }
    const minDur = (d) => Math.min(0.118, d * 0.52);
    function play(v, root, step, t, amount = 1, shift = 0, pitch) {
      const i = step % 16,
        chord = [0, -2, -5, -2][Math.floor(step / 16) % 4];
      const key = root + chord,
        n = ratios[(i + shift + Math.floor(step / 16)) % 5];
      if (v === 0) {
        note(t, key + 12 + n, 1.8, 0.164 * amount, 'sine', 0.009, 0, -0.29);
        note(t, key + 31 + n, 0.4, 0.042 * amount, 'sine', 0.008, 0, -0.2);
      } else if (v === 1) {
        const n = pitch === -1 ? 1 : ratios[(shift + (pitch ?? i * 2)) % 7];
        note(t, key + n, 0.78, 0.108 * amount, 'triangle', 0.043, 0, 0.26);
        note(t, key + 12 + n, 0.51, 0.053 * amount);
      } else if (v === 2) {
        for (const m of [0, 7, 15]) {
          note(t, key + m, 2.38, 0.086 * amount, 'sine', 0.22, 0, 0.5);
          note(t, key + m - 0.1, 2.69, 0.06 * amount, 'sine', 0.24, 0, -0.49);
        }
      } else if (v === 3) {
        note(t, key + 19 + ratios[shift % 4], 0.54, 0.075 * amount, 'sine', 0.008, 0, i % 3 ? 0.62 : -0.62);
        note(t + dt * 1.5, key + 12, 0.66, 0.054 * amount, 'sine', 0.02, 0, -0.23);
      } else if (v === 4) {
        note(t, key - 12 + (i === 6 ? 7 : 0), 1.01, 0.31 * amount, 'sine', 0.035);
        note(t, key + (i === 6 ? 7 : 0), 0.48, 0.078 * amount, 'triangle', 0.03);
      } else if (v === 5) {
        note(t, 48, 0.43, 0.42 * amount, 'sine', 0.003, -18);
        note(t, 85, 0.064, 0.036 * amount, 'triangle', 0.003, -22);
      }
    }
    function bar(song, step, t) {
      const key = TideLab.regions[song.j].root;
      for (let v = 0; v < 6; v++) {
        if (song.tracks[v]?.[step % 16] !== '1') continue;
        const word = v === 1 ? song.melody?.split(' ')[Math.floor((step % 16) / 2)] : null;
        const pitch = word ? TideLab.notes.indexOf(word) : undefined;
        play(v, key, step, t, song.preview === v ? 0.66 : 1, song.shifts[v] || 0, pitch);
        if (song.prism?.includes(v))
          note(t + dt * 0.5, key + 19 + ratios[(v + step) % 5], 0.95, 0.04, 'sine', 0.04, 0, (v - 3) * 0.22);
      }
    }
    return {
      play,
      bar,
      stop() {
        bus.gain.setTargetAtTime(0.00001, a.currentTime, 0.038);
        setTimeout(() => {
          master.disconnect();
          feed.disconnect();
        }, 330);
      },
    };
  }
  function live(read) {
    let a,
      music,
      timer,
      next,
      step,
      origin = performance.now(),
      epoch = 0;
    const enabled = () => lsGet('ocean.sound', lsGet('sound', 'on')) === 'on';
    function tick() {
      if (!music) return;
      if (next < a.currentTime - 0.3) next = a.currentTime + 0.03;
      while (next < a.currentTime + 0.11) {
        const song = read();
        if (!document.hidden) music.bar(song, step, next);
        epoch = next - step * dt;
        next += dt;
        step = (step + 1) % 64;
      }
    }
    function start() {
      if (!enabled() || music) return;
      try {
        a = audio();
        if (!a && lsGet('ocean.sound', '') === 'on') {
          if (!AC) AC = new AudioContext();
          a = AC;
        }
        if (!a) return;
        if (a.state === 'suspended') a.resume().catch(() => {});
        music = engine(a);
        step = 0;
        next = a.currentTime + 0.025;
        tick();
        timer = setInterval(tick, 36);
      } catch {
        stop();
      }
    }
    function stop() {
      clearInterval(timer);
      music?.stop();
      music = null;
    }
    function touch(v = 0, i = 0, reward = false) {
      start();
      if (!music) return;
      const key = TideLab.regions[read().j].root,
        t = a.currentTime + 0.01;
      music.play(v, key, i % 16, t, 0.73);
      if (reward) for (let k = 0; k < 4; k++) music.play(0, key, k + 1, t + 0.1 * k, 0.56, k);
    }
    function phase() {
      return music ? ((a.currentTime - epoch) / dt + 64) % 16 : ((performance.now() - origin) / 1000 / dt) % 16;
    }
    return {
      start,
      stop,
      phase,
      touch,
      enabled,
      toggle() {
        lsSet('ocean.sound', enabled() ? 'off' : 'on');
        if (enabled()) touch();
        else stop();
      },
    };
  }
  async function bounce(song) {
    const rate = 44100,
      length = Math.ceil((dt * 128 + 2.3) * rate);
    const a = new OfflineAudioContext(2, length, rate),
      music = engine(a);
    for (let i = 0; i < 128; i++) music.bar(song, i % 64, i * dt);
    const b = await a.startRendering();
    const bytes = new ArrayBuffer(44 + 4 * length),
      file = new DataView(bytes);
    const label = (index, s) => [...s].forEach((ch, i) => file.setUint8(index + i, ch.charCodeAt(0)));
    const u32 = (p, n) => file.setUint32(p, n, true),
      u16 = (p, n) => file.setUint16(p, n, true);
    label(0, 'RIFF');
    u32(4, bytes.byteLength - 8);
    label(8, 'WAVEfmt ');
    u32(16, 16);
    u16(20, 1);
    u16(22, 2);
    u32(24, rate);
    u32(28, rate * 4);
    u16(32, 4);
    u16(34, 16);
    label(36, 'data');
    u32(40, length * 4);
    for (let ch = 0; ch < 2; ch++) {
      const pcm = b.getChannelData(ch);
      for (let i = 0; i < length; i++)
        file.setInt16(44 + 4 * i + 2 * ch, Math.round(32767 * Math.max(-1, Math.min(1, pcm[i]))), true);
    }
    return new Blob([bytes], { type: 'audio/wav' });
  }
  return { live, bounce, bpm };
})();
