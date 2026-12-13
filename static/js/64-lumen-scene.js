// Lumen's stage: the Undertone water, a swimmer on the left, a creature on the right and between them
// one charge orb. Every key you type sends a mote of light from the swimmer into the orb; the orb grows,
// but it saturates, so it never tells how long the answer is. Enter releases it as a comet into the
// creature, a miss shatters it. The deeper the dive, the darker the water: the swimmer's light (its
// health) is the only lamp, and it shrinks with every bite.
'use strict';
const LumenScene = (() => {
  const { sin, cos, min, max, pow, PI } = Math,
    TAU = 2 * PI;
  const O = TideOcean;
  function mount(canvas, scene) {
    const c = canvas.getContext('2d', { alpha: false });
    const mask = document.createElement('canvas'),
      m = mask.getContext('2d');
    const r = O.rng(4242);
    const dust = Array.from({ length: 180 }, () => [r(), r(), r() ** 3, r() * TAU]);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let w = 1,
      h = 1,
      back = null,
      backKey = '',
      frame = 0,
      prev = 0,
      clock = 0;
    let shake = 0,
      flash = 0,
      hurtFx = 0,
      lunge = 0,
      hit = 0,
      diveFx = 0,
      lightShown = 1,
      foeShown = 0,
      bloomOn = false,
      bloomK = 0;
    const motes = [],
      rings = [],
      sparks = [],
      shards = [];
    let comet = null,
      orbE = 0,
      orbPulse = 0,
      orbHide = 0;
    let foePos = [0, 0],
      selfPos = [0, 0],
      orbPos = [0, 0];
    function resize() {
      const d = min(1.5, devicePixelRatio || 1, 2200 / max(1, canvas.clientWidth));
      w = canvas.width = mask.width = max(1, Math.round(canvas.clientWidth * d));
      h = canvas.height = mask.height = max(1, Math.round(canvas.clientHeight * d));
      back = null;
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    function ring(x, y, strength, color) {
      rings.push({ x, y, t: clock, s: strength, color: color || '#b3fffd' });
      if (rings.length > 14) rings.shift();
    }
    function spark(x, y, n, color, speed = 1) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU,
          v = (0.4 + Math.random()) * speed;
        sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 0.3, t: clock, life: 0.6 + Math.random() * 0.7, color });
      }
      if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
    }
    // the current: where orb i sits, given the scroll position
    function layout(S) {
      const u = min(w / 1300, h / 760),
        narrow = w < h * 1.05;
      selfPos = [w * (narrow ? 0.14 : 0.17), h * (narrow ? 0.52 : 0.52)];
      foePos = [w * (narrow ? 0.84 : 0.8), h * (narrow ? 0.46 : 0.5)];
      orbPos = [w * 0.5, h * (narrow ? 0.5 : 0.51)];
      return { u, narrow };
    }
    function draw(now) {
      frame = requestAnimationFrame(draw);
      const still = reduced.matches;
      if (document.hidden || now - prev < (still ? 100 : 16)) return;
      const dt = min(0.06, (now - prev) / 1000);
      prev = now;
      clock += dt;
      const S = scene();
      if (!S) return;
      const { u, narrow } = layout(S);
      const t = still ? 2 : clock;
      const key = S.hue + ':' + S.seed + ':' + w + 'x' + h;
      if (!back || backKey !== key) {
        backKey = key;
        back = O.sea(w, h, S.seed % 7, S.hue);
      }
      // the beat of the groove makes the water breathe a little
      const beat = !still && typeof GR !== 'undefined' && GR.on && GR.lastBeat ? max(0, 1 - (performance.now() - GR.lastBeat) / 260) : 0;
      if (still) {
        motes.length = rings.length = sparks.length = shards.length = 0;
        shake = flash = hurtFx = diveFx = lunge = hit = orbHide = orbPulse = 0;
        comet = null;
      }
      lightShown += ((S.light ?? 1) - lightShown) * (still ? 1 : 0.06);
      bloomK += ((bloomOn || S.bloom ? 1 : 0) - bloomK) * (still ? 1 : 0.05);
      c.save();
      if (shake > 0.01 && !still) c.translate((Math.random() - 0.5) * shake * 18 * u, (Math.random() - 0.5) * shake * 14 * u);
      const zoom = diveFx > 0 ? 1 + diveFx * 0.18 : 1;
      if (zoom !== 1) {
        c.translate(w / 2, h / 2);
        c.scale(zoom, zoom);
        c.translate(-w / 2, -h / 2);
      }
      c.drawImage(back, 0, 0);
      // a far school
      for (let i = 0; i < 22; i++) {
        const [a, b, z] = dust[i];
        c.save();
        c.translate((((a * 1.4 - t * 0.012 + 300) % 1.4) - 0.2) * w, (0.2 + 0.5 * b + 0.03 * sin(t * 0.4 + i)) * h);
        c.scale(0.07 * u * (1 + z * 2), 0.05 * u * (1 + z * 2));
        c.rotate(sin(t + i) * 0.3 - 0.18);
        O.fish(c, t + i, 0, true);
        c.restore();
      }
      // the creature
      const foe = S.foe;
      foeShown += ((foe ? 1 : 0) - foeShown) * (still ? 1 : 0.07);
      if (foe && foeShown > 0.02) {
        const big = foe.boss ? 1.32 : 1;
        const base = (narrow ? min(w / 900, h / 1300) : u) * (foe.v === 4 ? 0.82 : foe.v === 3 ? 0.9 : 1.04) * big;
        const fx = foePos[0] + sin(t * 0.5) * 14 * u + (1 - foeShown) * 220 * u - sin(min(1, lunge) * PI) * (foePos[0] - selfPos[0]) * 0.35,
          fy = foePos[1] + cos(t * 0.9) * 12 * u;
        // a charge that is about to land: the creature pulls back and glows
        const tense = foe.charge != null ? pow(1 - foe.charge, 2) : 0;
        c.save();
        c.globalAlpha = min(1, foeShown * 1.2);
        O.halo(c, fx, fy, 260 * base * (foe.warn ? 1.25 : 1), (foe.warn ? '#ffd36e' : foe.color) + Math.round(34 + tense * 60 + hit * 80).toString(16).padStart(2, '0'));
        // a luminous variant: its glow drifts through the colours
        if (foe.lum) O.halo(c, fx, fy, 200 * base, 'hsla(' + ((t * 40) % 360).toFixed(0) + ',90%,70%,0.25)');
        O.animal(c, foe.v, fx + tense * 16 * u * sin(t * 18), fy, base * (1 + hit * 0.06) * (0.9 + 0.1 * foeShown), t * (1 + tense), hit + tense * 0.6, false);
        c.restore();
        foePos = [fx, fy];
      }
      // the swimmer
      const pilot = S.pilot ?? 1;
      const sx = selfPos[0] + sin(t * 0.8) * 8 * u,
        sy = selfPos[1] + cos(t * 1.3) * 10 * u;
      c.save();
      c.translate(sx, sy);
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        for (let x = 0; x < sx + 10; x += 8) c.lineTo(-x, x * 0.08 * sin(x * 0.023 + t * 1.4 + i * 0.3) + i - 6);
        c.strokeStyle = S.color + '40';
        c.lineWidth = 0.9;
        c.stroke();
      }
      c.rotate(0.15 * sin(t * 1.6));
      c.rotate(pilot === 3 || pilot === 4 ? PI : PI / 2);
      O.animal(c, pilot, 0, 0, (narrow ? min(w / 1500, h / 1600) : u) * 0.42, t, 0.3 + beat * 0.4, true);
      c.restore();
      // the dark: deeper water swallows the light. the swimmer's lamp is the light left
      const dark = S.dark ?? 0.3;
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.globalCompositeOperation = 'source-over';
      m.clearRect(0, 0, w, h);
      m.fillStyle = 'rgba(1,4,12,' + ((0.22 + dark * 0.68) * (1 - 0.6 * bloomK) + hurtFx * 0.15).toFixed(3) + ')';
      m.fillRect(0, 0, w, h);
      m.globalCompositeOperation = 'destination-out';
      const lampR = (0.1 + 0.42 * max(0, lightShown)) * max(w, h) * (1 - dark * 0.42) * (1 + beat * 0.03) * (1 + 0.02 * sin(t * 2.2)) * (1 + 0.25 * bloomK);
      const g = m.createRadialGradient(sx, sy, lampR * 0.08, sx, sy, lampR);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g;
      m.fillRect(0, 0, w, h);
      if (foe && foeShown > 0.1) {
        const fr = (foe.boss ? 360 : 260) * u * (0.85 + 0.15 * sin(t * 3)) * foeShown;
        const g2 = m.createRadialGradient(foePos[0], foePos[1], 0, foePos[0], foePos[1], fr);
        g2.addColorStop(0, 'rgba(0,0,0,0.9)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = g2;
        m.fillRect(0, 0, w, h);
      }
      c.drawImage(mask, 0, 0);
      // a red pulse on a bite
      if (hurtFx > 0.01) {
        const v = c.createRadialGradient(w / 2, h / 2, min(w, h) * 0.3, w / 2, h / 2, max(w, h) * 0.75);
        v.addColorStop(0, 'rgba(255,40,80,0)');
        v.addColorStop(1, 'rgba(255,40,80,' + (hurtFx * 0.45).toFixed(3) + ')');
        c.fillStyle = v;
        c.fillRect(0, 0, w, h);
      }
      c.globalCompositeOperation = 'lighter';
      if (foe && foeShown > 0.1) O.halo(c, foePos[0], foePos[1], (foe.boss ? 170 : 120) * u, foe.color + '30');
      O.halo(c, sx, sy, 90 * u * (0.6 + lightShown * 0.6), S.color + '38');
      c.globalCompositeOperation = 'source-over';
      // the charge orb, its motes and the comet
      drawCharge(S, u, t, sx, sy, beat);
      // sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i],
          a = (clock - p.t) / p.life;
        if (a >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 - 0.02;
        c.globalAlpha = 1 - a;
        O.oval(c, p.x, p.y, 2.2 * u + 1, 2.2 * u + 1, p.color);
      }
      c.globalAlpha = 1;
      // dust
      for (const [a, b, z, f] of dust) {
        const x = w * a + sin(t * 0.22 + f) * u * 53,
          y = ((b - t * 0.016 * (0.22 + z) + 500) % 1) * h;
        const sz = u * (0.6 + 2 * z);
        c.globalAlpha = (0.4 + 0.35 * sin(t * 1.21 + f * 10)) * (1 - dark * 0.5);
        O.oval(c, x, y, sz, sz, bloomK > 0.3 && f < 3.8 ? '#ffe7a8c0' : f < 2 ? '#ffbe84b0' : '#baffffa0');
      }
      c.globalAlpha = 1;
      // rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const p = rings[i],
          age = (clock - p.t) / 1.2;
        if (age > 1) {
          rings.splice(i, 1);
          continue;
        }
        c.globalAlpha = pow(1 - age, 2);
        c.beginPath();
        c.arc(p.x, p.y, (1 - pow(1 - age, 2)) * u * 280 * p.s, 0, TAU);
        c.strokeStyle = p.color;
        c.lineWidth = u * 2;
        c.stroke();
      }
      c.globalAlpha = 1;
      // the dive between floors: the water rushes up
      if (diveFx > 0.01) {
        for (let i = 0; i < 90; i++) {
          const x = ((i * 0.6180339) % 1) * w,
            y = (((i * 0.37 + clock * (1.6 + (i % 5) * 0.3)) % 1.2) - 0.1) * h;
          c.globalAlpha = diveFx * 0.6;
          c.fillStyle = '#c9fff8';
          c.fillRect(x, h - y, 1.5 * u + 1, 30 * u * diveFx);
        }
        c.globalAlpha = 1;
      }
      if (flash > 0.01) {
        c.globalAlpha = flash * 0.35;
        c.fillStyle = '#fffbe0';
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 1;
      }
      c.globalCompositeOperation = 'source-over';
      c.restore();
      shake *= 0.86;
      flash *= 0.85;
      hurtFx *= 0.93;
      hit *= 0.88;
      if (lunge > 0) lunge = lunge >= 1 ? 0 : lunge + dt * 3.2;
      diveFx *= 0.965;
    }
    const easeOut = (k) => 1 - pow(1 - k, 3);
    const easeIn = (k) => k * k * k;
    function core(x, y, r, color, a = 1) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,251,232,' + a + ')');
      g.addColorStop(0.45, color + Math.round(a * 220).toString(16).padStart(2, '0'));
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    function drawCharge(S, u, t, sx, sy, beat) {
      const P = S.orb;
      const color = P?.color || S.color;
      const target = P && (P.phase === 'ask' || P.phase === 'retype') ? 1 - Math.exp(-(P.n || 0) / 6) : 0;
      orbE += (target - orbE) * (reduced.matches ? 1 : 0.18);
      orbPulse *= 0.86;
      orbHide = max(0, orbHide - 0.02);
      const ox = orbPos[0] + sin(t * 0.9) * 4 * u,
        oy = orbPos[1] + cos(t * 1.2) * 5 * u;
      c.save();
      c.globalCompositeOperation = 'lighter';
      // one thread: swimmer, orb, creature
      if (P) {
        const strong = (P.combo || 0) >= 3;
        c.beginPath();
        c.moveTo(sx + 30 * u, sy);
        c.quadraticCurveTo((sx + ox) / 2, oy + 40 * u * sin(t * 0.7), ox, oy);
        if (S.foe) c.quadraticCurveTo((ox + foePos[0]) / 2, oy - 40 * u * sin(t * 0.6), foePos[0] - 60 * u, foePos[1]);
        c.strokeStyle = color + (strong ? '55' : '26');
        c.lineWidth = (strong ? 1.6 : 1) * u + 0.5;
        c.stroke();
      }
      // motes flying in (and out on backspace)
      for (let i = motes.length - 1; i >= 0; i--) {
        const m0 = motes[i],
          k = (clock - m0.t) / m0.d;
        if (k >= 1) {
          motes.splice(i, 1);
          if (!m0.out) orbPulse = 1;
          continue;
        }
        let x, y, a;
        if (m0.out) {
          x = ox + m0.dx * k * 90 * u;
          y = oy + m0.dy * k * 90 * u + k * k * 40 * u;
          a = 1 - k;
        } else {
          const e = easeOut(k);
          x = sx + (ox - sx) * e;
          y = sy + (oy - sy) * e - sin(e * PI) * m0.arc * u;
          a = 1;
        }
        c.globalAlpha = a;
        O.halo(c, x, y, 16 * u, m0.color + '99');
        O.oval(c, x, y, 2.6 * u + 0.6, 2.6 * u + 0.6, '#fffbe8');
      }
      c.globalAlpha = 1;
      // the orb
      if (P && !comet && orbHide <= 0) {
        if (P.phase === 'ask' || P.phase === 'retype' || P.phase === 'teach') {
          const r = (8 + 26 * orbE) * u * (1 + 0.15 * orbPulse + 0.04 * beat);
          if (orbE < 0.03) {
            // the seed: waiting for the first key
            const sr = 6 * u * (1 + 0.35 * beat + 0.15 * sin(t * 2.4));
            O.halo(c, ox, oy, sr * 6, color + '33');
            core(ox, oy, sr * 1.6, color, 0.8);
          } else {
            O.halo(c, ox, oy, r * 3.2, (P.sure ? '#ffd36e' : color) + '40');
            core(ox, oy, r, P.sure ? '#ffd36e' : color, 0.95);
            for (let i = 0; i < 3; i++) {
              c.beginPath();
              const a0 = t * (1.1 + i * 0.45) + i * 2.1;
              c.arc(ox, oy, r * (1.25 + i * 0.22), a0, a0 + 1.6 + orbE);
              c.strokeStyle = (P.sure ? '#ffd36e' : color) + '99';
              c.lineWidth = 1.5 * u;
              c.stroke();
            }
          }
          if (P.sure) {
            c.setLineDash([4 * u, 6 * u]);
            c.beginPath();
            c.arc(ox, oy, r * 2 + 8 * u, t * 0.8, t * 0.8 + TAU);
            c.strokeStyle = '#ffd36ecc';
            c.lineWidth = 1.6 * u;
            c.stroke();
            c.setLineDash([]);
          }
          // bloom: soft petals turning around the orb
          if (bloomK > 0.05)
            for (let i = 0; i < 6; i++) {
              const a = t * 5.2 + (i / 6) * TAU;
              c.globalAlpha = 0.35 * bloomK;
              O.oval(c, ox + cos(a) * r * 1.6, oy + sin(a) * r * 1.6, 9 * u, 4 * u, '#ffd36e', a);
            }
          c.globalAlpha = 1;
          // the combo circles the orb
          const n = min(P.combo || 0, 8);
          for (let i = 0; i < n; i++) {
            const a = t * 1.8 + (i / n) * TAU,
              rr = r * 1.9 + 10 * u;
            O.halo(c, ox + cos(a) * rr, oy + sin(a) * rr * 0.7, 9 * u, (n >= 5 ? '#ffd36e' : '#ffb791') + 'cc');
          }
        }
      }
      // the comet
      if (comet) {
        const k = (clock - comet.t) / comet.d;
        if (k >= 0) {
          if (k >= 1) {
            const s0 = comet.s;
            hit = min(1.6, hit + 0.9 * s0);
            ring(foePos[0], foePos[1], 1.2 * s0, comet.color);
            if (comet.sure) {
              ring(foePos[0], foePos[1], 0.8 * s0, '#ffd36e');
              ring(foePos[0], foePos[1], 1.6 * s0, '#ffd36e');
            }
            spark(foePos[0], foePos[1], 40, comet.color, 6 * u);
            flash = max(flash, 0.25 * s0);
            shake = max(shake, 0.5 * s0);
            comet = null;
            orbE = 0;
          } else {
            const e = easeIn(k);
            const x = comet.x + (foePos[0] - comet.x) * e,
              y = comet.y + (foePos[1] - comet.y) * e - sin(k * PI) * 30 * u;
            for (let j = 12; j >= 1; j--) {
              const kk = max(0, k - j * 0.03),
                ee = easeIn(kk);
              const tx = comet.x + (foePos[0] - comet.x) * ee,
                ty = comet.y + (foePos[1] - comet.y) * ee - sin(kk * PI) * 30 * u;
              c.globalAlpha = (1 - j / 13) * 0.7;
              O.oval(c, tx, ty, comet.r * (1 - j / 14) * 0.6, comet.r * (1 - j / 14) * 0.6, comet.color);
            }
            c.globalAlpha = 1;
            O.halo(c, x, y, comet.r * 3, comet.color + '88');
            core(x, y, comet.r, comet.sure ? '#ffd36e' : comet.color, 1);
          }
        } else {
          // the squash before it flies
          const r = comet.r * (1 - 0.3 * (1 + k / 0.09));
          core(comet.x, comet.y, max(2, r), comet.color, 1);
        }
      }
      // shards of a miss
      for (let i = shards.length - 1; i >= 0; i--) {
        const p = shards[i],
          a = (clock - p.t) / 0.95;
        if (a >= 1) {
          shards.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12 * u;
        c.globalAlpha = 1 - a;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.r + a * 4);
        c.fillStyle = '#ff5d7a';
        c.fillRect(-3 * u, -1.2 * u, 6 * u, 2.4 * u);
        c.restore();
      }
      c.globalAlpha = 1;
      c.restore();
    }
    frame = requestAnimationFrame(draw);
    return {
      // a key: a mote of light from the swimmer into the orb
      mote(color = '#9ffcef') {
        motes.push({ t: clock, d: 0.26, color, arc: 20 + Math.random() * 50 });
        if (motes.length > 40) motes.shift();
      },
      // backspace: a mote leaves the orb
      unmote() {
        const a = Math.random() * TAU;
        motes.push({ t: clock, d: 0.4, color: '#b9d3de', out: true, dx: cos(a), dy: sin(a) });
      },
      // Enter, right: the orb squashes, then flies into the creature as a comet. returns the time to impact
      release(strength = 1, color = '#9ffcef', sure = false) {
        const r = max(10, (8 + 26 * orbE) * min(w / 1300, h / 760));
        comet = { x: orbPos[0], y: orbPos[1], t: clock + 0.09, d: 0.32, s: strength, color, sure, r };
        return 90 + 320 + 60;
      },
      volley(strength, color) {
        return this.release(strength, color);
      },
      // a miss: the orb jitters red and breaks
      shatter() {
        const u = min(w / 1300, h / 760);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + Math.random() * 0.4;
          shards.push({ x: orbPos[0], y: orbPos[1], vx: cos(a) * (2 + Math.random() * 3) * u, vy: sin(a) * (2 + Math.random() * 3) * u - 1.5 * u, r: a, t: clock });
        }
        orbE = 0;
        orbHide = 0.5;
      },
      hurt(strength = 1) {
        lunge = 0.0001;
        hurtFx = max(hurtFx, strength);
        shake = max(shake, 0.8 * strength);
      },
      ring(strength = 1, color, atSelf = false) {
        const p = atSelf ? selfPos : foePos;
        ring(p[0], p[1], strength, color);
        spark(p[0], p[1], 20, color || '#b3fffd', 4);
      },
      sparkAt(i, color) {
        spark(orbPos[0], orbPos[1], 10, color, 2.4);
      },
      flash(v = 1) {
        flash = max(flash, v);
      },
      dive() {
        diveFx = 1;
      },
      bloom(on) {
        bloomOn = on;
        if (on) [1, 1.3, 1.6].forEach((st, i) => setTimeout(() => ring(selfPos[0], selfPos[1], st, '#ffd36e'), i * 200));
      },
      stop() {
        observer.disconnect();
        cancelAnimationFrame(frame);
      },
    };
  }
  return { mount };
})();
