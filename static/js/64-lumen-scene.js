// The water and light effects surround a perspective battle over a reef.
// Each key sends a mote into the orb. Its size depends only on input, so it
// never gives away the length of an answer. The lamp dims with every bite.
'use strict';
const LumenScene = (() => {
  const { sin, cos, min, max, pow, PI } = Math,
    TAU = 2 * PI;
  const O = TideOcean;
  // Radius and offset from the center of the map portrait. The rest meshes
  // have different origins and the full tail stroke needs to fit the frame.
  const portraits = [[32, 15, -37], [72, -25, -1], [46, -2, -15], [56, -8, -2], [42, -8, -3], [56, 6, -11]];
  function mount(canvas, scene, call) {
    // Let the browser composite the three layers without reading GPU pixels
    // back to the CPU. The foreground doubles as the lamp's darkness mask.
    const water = canvas.getContext('2d', { alpha: false });
    const effects = canvas.cloneNode();
    effects.className = 'lm-fx';
    const c = effects.getContext('2d');
    canvas.after(effects);
    const models = typeof LumenModels === 'undefined' ? null : LumenModels.mount(canvas);
    const r = O.rng(4242);
    const dust = Array.from({ length: 180 }, () => [r(), r(), r() ** 3, r() * TAU]);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const battle = LumenBattle.mount(canvas, reduced, pilot => {
      const state = scene();
      if (!state?.foe) return;
      call?.(pilot ? state.pilot : state.foe.v);
    });
    let w = 1,
      h = 1,
      back = null,
      backKey = '',
      frame = 0,
      prev = 0,
      clock = 0;
    // a rendered creature waiting to be drawn on the light layer this frame
    let shown = null;
    let shake = 0,
      flash = 0,
      hurtFx = 0,
      hit = 0,
      diveFx = 0,
      lightShown = 1,
      foeShown = 0,
      bloomK = 0;
    const wakes = [[], []],
      echoWakes = [[], []],
      motes = [],
      rings = [],
      sparks = [];
    const windup = 0.09, flight = 0.32, biteTime = .215;
    // Effects follow real time so contact stays aligned with sound and damage even on a slow frame.
    const seconds = () => performance.now() / 1000;
    let comet = null,
      cast = null,
      counter = null,
      arena = null,
      defeated = null,
      keyAt = -1,
      orbE = 0,
      orbPulse = 0;
    let stillKey = '', slowFrames = 0, lowPower = false;
    let foePos = [0, 0],
      selfPos = [0, 0],
      orbPos = [0, 0];
    function resize() {
      const d = min(1.5, devicePixelRatio || 1, 2200 / max(1, canvas.clientWidth));
      w = canvas.width = effects.width = max(1, Math.round(canvas.clientWidth * d));
      h = canvas.height = effects.height = max(1, Math.round(canvas.clientHeight * d));
      const scale = lowPower ? .64 : 1;
      models?.resize(w * scale, h * scale);
      back = null;
      stillKey = '';
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const root = canvas.parentElement;
    let aimX = 0, aimY = 0, panX = 0, panY = 0;
    function aim(e) {
      if (e.pointerType === 'touch') return;
      aimX = 2 * e.clientX / max(1, canvas.clientWidth) - 1;
      aimY = 2 * e.clientY / max(1, canvas.clientHeight) - 1;
    }
    function center() { aimX = aimY = 0; }
    root.addEventListener('pointermove', aim);
    root.addEventListener('pointerleave', center);

    function clearEffects() {
      motes.length = rings.length = sparks.length = 0;
      wakes[0].length = wakes[1].length = 0;
      echoWakes[0].length = echoWakes[1].length = 0;
      keyAt = -1;
      shake = flash = hurtFx = diveFx = hit = orbPulse = 0;
      comet = cast = counter = defeated = null;
    }
    function ring(x, y, strength, color, delay = 0, contact = false) {
      if (reduced.matches) return;
      rings.push({ x, y, t: seconds() + delay, s: strength, color: color || '#b3fffd', contact });
      if (rings.length > 14) rings.shift();
    }
    function spark(x, y, n, color, speed, shard = false) {
      if (reduced.matches) return;
      const t = seconds();
      for (let i = 0; i < n; i++) {
        const a = (i + Math.random()) * TAU / n;
        const v = (0.35 + Math.random()) * speed;
        sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, a, t, life: 0.5 + Math.random() * 0.6, color, shard });
      }
      if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
    }
    // Positions for the illustrated menus. In a fight the camera projects
    // both actors and the pearl from their world coordinates instead.
    function layout(S) {
      const u = min(w / 1300, h / 760),
        narrow = w < h * 1.05, small = canvas.clientWidth <= 600;
      const lobby = S.mode === 'lobby';
      selfPos = lobby ? [w * 0.51, h * 0.33] : S.mode === 'over' ? [w * 0.76, h * 0.36] : [w * (narrow ? 0.14 : 0.17), h * 0.52];
      foePos = lobby ? [w * (small ? 0.76 : 0.735), h * (small ? 0.25 : 0.39)]
        : S.mode === 'map' ? [.833 * w, .43 * h]
        : [w * (narrow ? 0.84 : 0.8), h * (narrow ? 0.46 : 0.5)];
      orbPos = [w * 0.5, h * (narrow ? 0.5 : 0.51)];
      return { u, narrow, small, lobby };
    }
    function sunbeams(c, t, u, hue) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const light = c.createLinearGradient(0, 0, 0, h * .82);
      light.addColorStop(0, 'hsla(' + (182 + hue) + ',98%,72%,.27)');
      light.addColorStop(.42, 'hsla(' + (189 + hue) + ',95%,65%,.095)');
      light.addColorStop(1, '#308dff00');
      c.fillStyle = light;
      for (let i = 0; i < 36; i++) {
        const [a, b, z, p] = dust[i];
        const x = w * (.78 + (a - .5) * .54) + u * (panX * 13 + 19 * sin(p + t * .23));
        const dx = (x - w * .85) * .96 - h * (.42 + b * .27);
        const breadth = w * (.006 + z * .063);
        c.globalAlpha = (.12 + z * .36) * (.66 + .33 * sin(p + t * .68));
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + breadth, 0);
        c.lineTo(x + dx + breadth * 2.4, h);
        c.lineTo(x + dx, h);
        c.fill();
      }
      c.restore();
    }
    function draw(now) {
      frame = requestAnimationFrame(draw);
      const still = reduced.matches;
      if (document.hidden || now - prev < (still ? 100 : 16)) return;
      const dt = min(0.06, (now - prev) / 1000);
      prev = now;
      const S = scene();
      if (!S || S.covered) return;
      const { u, narrow, small, lobby } = layout(S);
      if (still) {
        clearEffects();
        const key = JSON.stringify(S) + models?.revision;
        if (key === stillKey) return;
        stillKey = key;
      } else {
        stillKey = '';
        // Give slower graphics drivers a smaller render target. Keep the HUD,
        // particles and answer untouched, and never resize during a strike.
        if (models && !lowPower && (lobby || S.mode === 'fight') && !comet && w * h > 700000) {
          slowFrames = dt > .035 ? slowFrames + 1 : max(0, slowFrames - 2);
          if (slowFrames >= 24) {
            lowPower = true;
            models.resize(w * .64, h * .64);
          }
        }
      }
      const follow = 1 - Math.exp(-dt * 3.8);
      panX = still ? 0 : panX + (aimX - panX) * follow;
      panY = still ? 0 : panY + (aimY - panY) * follow;
      const time = seconds();
      if (S.mode !== 'fight') {
        // A resumed final strike can resolve before the first battle frame.
        if (arena || defeated || cast) clearEffects();
      } else if (S.foe || (defeated && time - defeated.time >= .78)) defeated = null;
      const age = defeated ? (time - defeated.time) / .78 : 0;
      const dissolve = min(1, age * 1.8);
      const foe = S.foe || defeated;
      if (cast && time - cast.t > 1.04) cast = comet = null;
      // Hold the pose on contact, then let the swimmer overshoot and settle.
      // Real time still drives input, sound, counterattacks and the reward.
      const impact = cast ? time - cast.t - windup - flight : -1;
      const held = impact > 0 ? min(impact, cast.hold) : 0;
      const after = max(0, impact - held);
      if (impact < 0 || after > 0) clock += dt;
      const t = still ? 2 : clock;
      const force = cast ? cast.s * (cast.charged ? 1.23 : .9) : 0;
      hit = impact < 0 ? 0 : min(1.6, force * Math.exp(-11 * after));
      const recoil = force * 1.87 * sin(17 * after) * Math.exp(-8.5 * after);
      const wave = cast?.charged ? min(1, after / .53) : 0;
      const tide = comet?.charged ? 1 + impact / flight : 0;
      const keyPulse = max(0, 1 - (time - keyAt) / .24);
      const bite = counter ? (time - counter.time) / biteTime : 0;
      if (counter && bite >= 1 && !counter.landed) {
        counter.landed = true;
        if (bite < 2) {
          hurtFx = max(hurtFx, counter.strength);
          shake = max(shake, .74 * counter.strength);
          ring(...counter.target, .84 * counter.strength, '#ff637a', 0, true);
          spark(...counter.target, 27, '#ff8b8b', 5.2);
        }
      }
      if (bite > 2.65) counter = null;
      const rush = counter ? sin(PI * min(1, bite / 2.65)) ** 2 : 0;
      const shakeX = !still && shake > .01 ? (Math.random() - .5) * shake * 18 * u : 0;
      const shakeY = !still && shake > .01 ? (Math.random() - .5) * shake * 14 * u : 0;
      arena = battle.frame(S, foe, { w, h, t, dt, time, hit, hurt: hurtFx, rush, charge: orbE,
        pulse: orbPulse, release: cast, panX, panY, shakeX, shakeY, held, recoil, keyPulse, tide, wave });
      if (arena) {
        selfPos = arena.pilot.pixel.slice(0, 2);
        foePos = arena.rival.pixel.slice(0, 2);
        orbPos = arena.orb.slice(0, 2);
        if (comet && impact >= 0) {
          if (impact < flight) contact(comet, S.orb?.combo >= 3);
          comet = null;
          orbE = orbPulse = 0;
        }
      }
      const key = S.hue + ':' + S.seed + ':' + w + 'x' + h;
      if (!back || backKey !== key) {
        backKey = key;
        back = O.sea(w, h, S.seed % 7, S.hue);
      }
      // the beat of the music makes the water breathe a little
      const lastBeat = (typeof Belle !== 'undefined' && Belle.beat()) || (typeof GR !== 'undefined' && GR.on && GR.lastBeat) || 0;
      const beat = !still && lastBeat ? max(0, 1 - (performance.now() - lastBeat) / 260) : 0;
      lightShown += ((S.light ?? 1) - lightShown) * (still ? 1 : follow);
      bloomK += ((S.bloom ? 1 : 0) - bloomK) * (still ? 1 : 1 - pow(0.95, dt * 60));
      water.save();
      if (!arena) water.translate(shakeX, shakeY);
      const zoom = !arena && diveFx > 0 ? 1 + diveFx * 0.18 : 1;
      if (zoom !== 1) {
        water.translate(w / 2, h / 2);
        water.scale(zoom, zoom);
        water.translate(-w / 2, -h / 2);
      }
      if (arena) {
        // Distant water shifts less than the rock shelves beneath the camera.
        const dx = arena.view.eye[0] * w * .019, dy = (arena.view.eye[1] - 2.3) * h * .027;
        water.drawImage(back, dx - w * .12, dy - h * .09, w * 1.24, h * 1.18);
      } else water.drawImage(back, 0, 0);
      sunbeams(water, t, u, S.hue);
      models?.begin(arena?.view);
      // a far school
      for (let i = 0; i < 22; i++) {
        const [a, b, z] = dust[i];
        water.save();
        water.translate((((a * 1.4 - t * 0.012 + 300) % 1.4) - 0.2) * w + panX * 6 * u, (0.2 + 0.5 * b + 0.03 * sin(t * 0.4 + i)) * h);
        water.scale(0.095 * u * (1 + z * 2), 0.075 * u * (1 + z * 2));
        water.rotate(sin(t + i) * 0.3 - 0.18);
        O.fish(water, t + i, 0, true);
        water.restore();
      }
      // the creature
      // a creature drawn into a net leaves the water until the net holds or tears
      foeShown += ((foe && !foe.netted ? 1 : 0) - foeShown) * (still || lobby ? 1 : 1 - pow(.92, dt * 60));
      if (foe && foeShown > 0.02 && dissolve < 1) {
        const portrait = S.mode === 'map' && portraits[foe.v];
        const base = arena ? arena.rival.radius / (foe.v === 1 ? 122 : 100)
          : portrait ? portrait[0] * u / (foe.v === 1 ? 122 : 100)
          : min(w * (small ? .00185 : .00154), h * .00234);
        const tense = foe.charge != null ? pow(1 - foe.charge, 2) : 0;
        const fx = foePos[0] + (arena || portrait ? 0 : (sin(t * .5) * 12 + panX * 14) * u),
          fy = foePos[1] + (arena || portrait ? 0 : (cos(t * .9) * 10 + panY * 12) * u - sin(t * 2.25) * 3.5 * base);
        water.save();
        water.globalAlpha = min(1, foeShown * 1.2) * (1 - dissolve);
        O.halo(water, fx, fy, 260 * base * (foe.warn ? 1.25 : 1), (foe.warn ? '#ffd36e' : foe.color) + Math.round(34 + tense * 60 + hit * 80).toString(16).padStart(2, '0'));
        // a luminous variant: its glow drifts through the colours
        if (foe.lum) O.halo(water, fx, fy, 200 * base, 'hsla(' + ((t * 40) % 360).toFixed(0) + ',90%,70%,0.25)');
        const size = base * (1 - hit * .065 + rush * .11) * (.9 + .1 * foeShown);
        const power = hit + tense * .35;
        water.translate(fx, fy);
        if (portrait) water.translate(portrait[1] * u, (portrait[2] + 1.7 * cos(t)) * u);
        if (arena && foe.boss) crown(foe, t);
        // species of the bestiary draw their rendered portrait (8 idle frames) when the atlas has it
        const Bs = typeof LumenBestiary === 'object' ? LumenBestiary : null;
        const pf = foe.species && Bs && Bs.hasAtlas() && (!Bs.originalShape(foe.species) || Bs.isHero(foe.species)) ? Bs.portraitFrame(foe.species, still ? 0 : Math.floor(t * (Bs.portraitFrames(foe.species) > 8 ? 12 : 7))) : null;
        if (pf) {
          // rendered creatures face right: turn them toward the pilot. They are drawn later on the
          // light layer, above the reef, so the reef's water does not fog them (see shown below)
          const D = size * 100 * (pf.sw > 400 ? 4.4 : 3.4), jx = hit > .05 ? sin(t * 70) * hit * 7 * u : 0;
          water.scale(-1, 1);
          shown = { m: water.getTransform(), pf, D, jx, a: water.globalAlpha, glow: .22 + min(.5, hit * .6 + max(0, power - .5) * .3) };
        } else {
        if (foe.v === 1) water.scale(-1, 1);
        // Give the wild ray indigo wings so it stays distinct from the pilot.
        const tint = arena && foe.v === 1 ? '#9372fa' : foe.color;
        if (!models?.animal(water, foe.v, size * (foe.v === 1 ? 122 : 100), t, power,
          (panX - .65 * panY) * (portrait ? .12 : 1), tint, foe.boss, dissolve, arena?.rival, rush - .4 * recoil)) {
          if (portrait && (foe.v === 1 || foe.v === 5)) water.scale(.69, .69);
          if (foe.v === 1) water.rotate(PI / 2);
          O.animal(water, foe.v, 0, 0, size, t, power, false);
        }
        }
        water.restore();
        foePos = [fx, fy];
      }
      if (arena?.companion) {
        const ally = arena.companion, { v, color } = S.companion;
        const pulse = .38 * ally.keyPulse + (S.orb?.ready ? .24 : 0);
        water.save();
        water.translate(ally.pixel[0], ally.pixel[1]);
        O.halo(water, 0, 0, ally.radius * (2.6 + pulse), color + '64');
        if (!models?.animal(water, v, ally.radius, t + 1.2, pulse, 0, color, false, 0, ally, arena.stroke)) {
          if (v === 1) water.rotate(PI / 2);
          else water.scale(-1, 1);
          O.animal(water, v, 0, 0, ally.radius / (v === 1 ? 177 : 105), t + 1.2, pulse, true);
        }
        water.restore();
      }
      // the swimmer
      const pilot = S.pilot ?? 1;
      const sx = selfPos[0] + (arena ? 0 : (sin(t * 0.8) * 8 - hurtFx * 24 - (lobby ? panX * 10 : 0)) * u),
        sy = selfPos[1] + (arena ? 0 : cos(t * 1.3) * 10 * u);
      const showPilot = !lobby || (!small && !narrow);
      if (showPilot) {
        const radius = arena ? arena.pilot.radius : (lobby ? 45 : 88) * u * (1 + .06 * beat);
        water.save();
        water.translate(sx, sy);
        if (lobby || arena) water.rotate(-.16);
        const wake = water.createLinearGradient(0, 0, -radius * 3.1, 0);
        wake.addColorStop(0, S.color + '88');
        wake.addColorStop(1, S.color + '00');
        water.strokeStyle = wake;
        water.lineWidth = max(.65, u);
        for (let i = 0; i < 8; i++) {
          water.beginPath();
          for (let x = 0; x < radius * 3.1; x += 5) water.lineTo(-x, x * .085 * sin(x * .02 + t * 1.6 + i * .38) + i - 4);
          water.stroke();
        }
        O.halo(water, 0, 0, radius * 1.6, S.color + '49');
        if (!models?.animal(water, pilot, radius, t, beat * .26 + hurtFx * .36, panY, S.color, false, 0, arena?.pilot, arena?.stroke)) {
          water.rotate(PI / 2 + .15 * sin(t * 1.6));
          O.animal(water, pilot, 0, 0, radius / 177, t, .3 + beat * .4, true);
        }
        water.restore();
      }
      if (arena?.echo) {
        const echo = arena.echo;
        water.save();
        water.translate(echo.pixel[0], echo.pixel[1]);
        water.globalAlpha = .94;
        if (!models?.animal(water, 1, echo.radius, t, 0, 0, '#ffb333', false, 0, echo, echo.stroke)) {
          water.rotate(PI / 2);
          O.animal(water, 1, 0, 0, echo.radius / 177, t, 1, true);
        }
        water.restore();
      }
      c.clearRect(0, 0, w, h);
      c.save();
      c.setTransform(water.getTransform());
      water.restore();
      // the dark: deeper water swallows the light. the swimmer's lamp is the light left
      const dark = S.dark ?? 0.3;
      c.fillStyle = 'rgba(1,4,12,' + ((0.22 + dark * 0.68) * (1 - 0.6 * bloomK) + hurtFx * 0.15).toFixed(3) + ')';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out';
      const lampR = (0.1 + 0.42 * max(0, lightShown)) * max(w, h) * (1 - dark * 0.42) * (1 + beat * 0.03) * (1 + 0.02 * sin(t * 2.2)) * (1 + 0.25 * bloomK);
      const g = c.createRadialGradient(sx, sy, lampR * 0.08, sx, sy, lampR);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      if (foe && foeShown > 0.1) {
        const fr = (lobby ? 560 : foe.boss ? 360 : 260) * u * (0.95 + 0.05 * sin(t * 3)) * foeShown;
        const g2 = c.createRadialGradient(foePos[0], foePos[1], 0, foePos[0], foePos[1], fr);
        g2.addColorStop(0, 'rgba(0,0,0,0.9)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g2;
        c.fillRect(0, 0, w, h);
      }
      c.globalCompositeOperation = 'source-over';
      // a platform on the reef floor for each side, as in a battle out of a handheld game.
      // The reef is drawn over the water, so the discs sit on the light layer, under the actors.
      if (arena) {
        const { view } = arena;
        platform(view, [view.away[0], view.away[1] - .95 * arena.rival.size, view.away[2]], 1.5 * arena.rival.size, foe?.color || '#89f4ea');
        platform(view, [view.home[0], view.home[1] - 1.05, view.home[2]], 1.5, S.color);
      }
      // a rendered creature, on top of the reef and the platforms
      if (shown) {
        const { m, pf, D, jx, a, glow } = shown;
        const draw = () => c.drawImage(pf.img, pf.sx, pf.sy, pf.sw, pf.sh, -D / 2 + jx, -D * .56, D, D);
        c.save();
        c.setTransform(m);
        c.globalAlpha = a;
        c.filter = 'brightness(1.3) contrast(1.06)';
        draw();
        c.filter = 'blur(' + max(2, D * .012).toFixed(1) + 'px) brightness(1.6)';
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = a * glow;
        draw();
        c.restore();
        shown = null;
      }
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
      if (showPilot) O.halo(c, sx, sy, 90 * u * (0.6 + lightShown * 0.6), S.color + '38');
      c.globalCompositeOperation = 'source-over';
      if (arena) {
        drawWaterLight(t, S, foe, u);
        drawCharge(S, max(u, .7 * min(w / 640, h / 740)), t, sx, sy, beat, dt, time);
        if (counter && !counter.landed) {
          counter.target = selfPos;
          // A bite comes towards the camera, so the wake widens on approach.
          const color = ['#ff8199', '#75dbff', '#e39afc', '#ffc674', '#8eb8ff', '#fd6598'][foe?.v] || '#ff637a';
          stream(arena.rival.center, arena.pilot.center, bite, .15 * counter.strength, color, '#ff4464', foe?.v);
        }
      } else {
        orbE = orbPulse = 0;
        motes.length = 0;
      }
      if (defeated) drawReward(age, sx, sy, u);
      drawRipples(time, u);
      drawSparks(time, u);
      // dust
      for (const [a, b, z, f] of dust) {
        const x = w * a + (sin(t * 0.22 + f) * 53 - panX * z * 45) * u,
          y = ((b - t * 0.016 * (0.22 + z) + 500) % 1) * h - panY * z * 32 * u;
        const sz = u * (0.6 + 2 * z);
        c.globalAlpha = (0.4 + 0.35 * sin(t * 1.21 + f * 10)) * (1 - dark * 0.5);
        O.oval(c, x, y, sz, sz, bloomK > 0.3 && f < 3.8 ? '#ffe7a8c0' : f < 2 ? '#ffbe84b0' : '#baffffa0');
      }
      c.globalAlpha = 1;
      // Surface glints streak past at different depths on descent.
      if (diveFx > 0.01) {
        for (let i = 0; i < 80; i++) {
          const [a, b, z] = dust[i];
          const y = ((b + clock * (1.1 + z * 2)) % 1.2 - 0.1) * h;
          c.globalAlpha = diveFx * (0.25 + 0.45 * z);
          O.oval(c, a * w, h - y, (0.7 + 1.4 * z) * u, (11 + 50 * z) * u * diveFx, '#c9fff8');
        }
        c.globalAlpha = 1;
      }
      if (flash > 0.01) {
        c.globalAlpha = flash * 0.25;
        c.fillStyle = '#fffbe0';
        c.fillRect(0, 0, w, h);
      }
      c.restore();
      const elapsed = dt * 60;
      shake *= pow(0.82, elapsed);
      flash *= pow(0.82, elapsed);
      hurtFx *= pow(0.93, elapsed);
      diveFx *= pow(0.958, elapsed);
    }
    // A flat disc of sand and light under an actor, projected with the battle camera.
    function platform(view, [x, y, z], r, tint) {
      const [cx, cy, d] = view.project([x, y, z]);
      if (d <= 0) return;
      const a = view.project([x - r, y, z]), b = view.project([x + r, y, z]);
      const n = view.project([x, y, z - r]), f = view.project([x, y, z + r]);
      const rx = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, ry = max(4, Math.abs(f[1] - n[1]) / 2);
      if (!(rx > 4)) return;
      c.save();
      c.translate(cx, cy);
      c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, rx * .1, 0, 0, rx);
      g.addColorStop(0, '#9fd8e02e');
      g.addColorStop(.72, '#5fa9b833');
      g.addColorStop(.93, tint + '55');
      g.addColorStop(1, tint + '00');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, rx, 0, TAU);
      c.fill();
      c.strokeStyle = tint + '66';
      c.lineWidth = max(1, rx * .018);
      c.beginPath();
      c.arc(0, 0, rx * .86, 0, TAU);
      c.stroke();
      c.strokeStyle = '#e8fffb24';
      c.beginPath();
      c.arc(0, 0, rx * .6, 0, TAU);
      c.stroke();
      c.restore();
    }
    // A fan of suspended scales sits behind the guardian's silhouette.
    function crown(foe, t) {
      const { rival, view } = arena;
      const [x, y, z] = rival.center;
      const tint = foe.enraged ? '#ff6043' : '#ffc356';
      const r = rival.size * (1.25 + .04 * sin(t * (foe.warn ? 5 : 1.7)));
      water.save();
      water.globalCompositeOperation = 'lighter';
      for (let i = -4; i <= 4; i++) {
        const a = i * .38 + .04 * cos(1.7 * t);
        const [px, py, d] = view.project([x + r * sin(a), y + r * cos(a), z - .32]);
        const length = r * d * (i === 0 ? .25 : i % 2 ? .11 : .18);
        water.save();
        water.translate(px - foePos[0], py - foePos[1]);
        water.rotate(a);
        O.halo(water, 0, 0, length * 1.8, tint + '92');
        water.beginPath();
        water.moveTo(0, -length);
        water.lineTo(.18 * length, 0);
        water.lineTo(0, .51 * length);
        water.lineTo(-.18 * length, 0);
        water.fillStyle = tint;
        water.fill();
        O.oval(water, 0, -.1 * length, .05 * length, .33 * length, '#fff4bd');
        water.restore();
      }
      water.restore();
    }

    // Light suspended in the space between the reef and the viewer.
    // Each fleck stays in world space when orbiting the stage.
    function drawWaterLight(t, S, foe, u) {
      const { view, pilot, rival, dash, intro, player, enemy } = arena;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 80; i++) {
        const [a, b, z, p] = dust[i];
        const xyz = [(a - .5) * 16 + .14 * sin(t + p), -1.32 + ((b * 3 + t * .05 + p) % 3), 5 - 10 * z - i % 4];
        const [x, y, d] = view.project(xyz);
        if (x < 0 || x > w || y < 0 || y > h || d <= 0) continue;
        const r = min(7 * u, d * (.007 + .013 * b));
        c.globalAlpha = min(1, (xyz[1] + 1.32) * 3, (1.68 - xyz[1]) * 2) * (.44 + .34 * sin(t * 1.19 + p));
        const color = i % 5 === 0 ? '#ffc784' : '#5affef';
        O.halo(c, x, y, r * 4.7, color + '64');
        O.oval(c, x, y, r * .55, r * .68, color);
      }
      c.globalAlpha = 1;
      if (foe) {
        const warning = foe.warn || foe.charge <= .34;
        const tint = warning ? '#ff465e' : foe.color;
        const power = .11 + .19 * enemy + .23 * hit + (warning ? .18 + .12 * sin(t * 6) : 0);
        c.globalAlpha = min(1, power * foeShown);
        O.halo(c, ...foePos, rival.radius * 1.95, tint);
      }
      c.globalAlpha = min(.48, .045 + .13 * orbE + .32 * dash + .16 * player);
      O.halo(c, ...selfPos, pilot.radius * 1.3, S.color);
      if (!reduced.matches) drawWakes(t, arena, S.color, u, max(dash, intro, player * .6, pilot.keyPulse * .7));
      c.restore();
    }

    // Sample the two outer vertices using the manta's fin motion. Keeping
    // their recent positions in world space lets the camera circle a trail.
    function drawWakes(t, { pilot, view, stroke }, color, u, speed, paths = wakes) {
      const sweep = .61 * sin(t * 2.52 - 2.8 + .804) - .81 * stroke;
      const bank = .06 * sin(t * 1.2), roll = .13 * sin(t * 1.25);
      for (let side = 0; side < 2; side++) {
        const path = paths[side], sign = side ? 1 : -1;
        const x = .402 - .34 * stroke, y = sign * cos(sign * sweep + roll), z = sign * sin(sign * sweep + roll);
        const p = pilot.center.map((v, j) => v + pilot.size * (
          pilot.basis[j] * (cos(bank) * x - sin(bank) * y) +
          pilot.basis[j + 3] * (sin(bank) * x + cos(bank) * y) + pilot.basis[j + 6] * z));
        if (path[path.length - 1]?.t !== t) path.push({ t, p });
        while (path.length > 22 || t - path[0].t > .25) path.shift();
        if (path.length < 2) continue;
        const [x0, y0] = view.project(path[0].p), [x1, y1] = view.project(p);
        const tint = c.createLinearGradient(x0, y0, x1, y1);
        tint.addColorStop(0, color + '00');
        tint.addColorStop(1, color);
        c.beginPath();
        for (const point of path) {
          const [sx, sy] = view.project(point.p);
          c.lineTo(sx, sy);
        }
        c.globalAlpha = .18 + .52 * speed;
        c.lineWidth = (.8 + speed * 1.8) * u;
        c.strokeStyle = tint;
        c.stroke();
        O.halo(c, x1, y1, (6 + speed * 16) * u, color);
      }
    }

    // A ribbon drawn through projected world points. The returning attack
    // takes its shape from the creature, from a shoal of darts to a whale's
    // expanding pressure wave. All strands converge on the same impact.
    function stream(from, to, k, size, color, accent, species) {
      const incoming = species != null;
      const count = incoming ? [5, 2, 4, 7, 1, 3][species] : accent ? 4 : 2;
      const twist = incoming ? [11, 0, 6, 2, 0, 9][species] : 8;
      const arc = incoming ? .23 : accent ? .55 : .32;
      const point = (p, angle = 0, spread = 0) => {
        const wave = sin(PI * p), phase = angle + p * twist;
        const [x, y, z] = from.map((v, i) => v + (to[i] - v) * p);
        const ripple = species === 5 ? .14 * sin(49 * p + angle) : 0;
        return arena.view.project([x, y + wave * (arc + spread * cos(phase) + ripple), z + wave * spread * sin(phase)]);
      };
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'butt';
      const [x, y, d] = point(k), r = d * size;
      const span = min(k, .51);
      for (let j = 0; j <= count; j++) {
        const core = j === count;
        const p = i => point(k - span * (1 - i / 18), j * TAU / count, core ? 0 : incoming ? .44 : .28);
        let last = p(0);
        const tint = core ? color : j % 2 ? accent || '#bffeff' : color;
        for (let i = 1; i <= 18; i++) {
          const cur = p(i), fade = i / 18;
          c.beginPath();
          c.moveTo(last[0], last[1]);
          c.lineTo(cur[0], cur[1]);
          c.lineWidth = max(.5, (core ? .93 : .17) * fade * size * cur[2]);
          c.strokeStyle = tint;
          c.globalAlpha = fade * .56;
          c.stroke();
          last = cur;
        }
      }
      if (species === 4 || species === 1) {
        for (let i = 0; i < 3; i++) {
          const [cx, cy, depth] = point(max(0, k - .14 * i));
          const width = (.14 + .48 * k) * depth;
          c.beginPath();
          c.ellipse(cx, cy, width * .39, width, .32, 0, TAU);
          c.lineWidth = max(1, width * .05);
          c.strokeStyle = color;
          c.globalAlpha = .8 - .21 * i;
          c.stroke();
        }
      }
      c.globalAlpha = 1;
      O.halo(c, x, y, 4 * r, color + 'a8');
      O.oval(c, x, y, r * 1.12, r * .78, color, -.25);
      O.halo(c, x, y, 1.6 * r, '#fff0b7');
      O.oval(c, x, y, r * .85, r * .62, '#fffdea', -.25);
      c.restore();
    }
    // A fan of pearls curls back toward the moving lamp as the camera recovers.
    function drawReward(age, sx, sy, u) {
      const { view, pilot, rival } = arena;
      const from = defeated.origin || rival.center, to = pilot.center;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (defeated.boss ? 18 : 10); i++) {
        const [a, b, z] = dust[i];
        const k = (age - a * .29) / .71;
        if (k < 0 || k >= 1) continue;
        const point = q => {
          const ease = q * q * (3 - 2 * q), spread = sin(PI * q);
          const p = from.map((v, j) => v + (to[j] - v) * ease);
          p[1] += spread * (.18 + .63 * cos(b * TAU + 1.5 * q));
          p[2] += spread * 1.02 * sin(b * TAU + 1.5 * q);
          return view.project(p);
        };
        const [x, y, d] = point(k), tail = point(max(0, k - .09));
        const size = (.021 + z * .024) * d;
        const tint = i % 2 ? '#ffbd49' : defeated.color;
        c.globalAlpha = min(1, k * 9, (1 - k) * 9);
        c.beginPath();
        c.moveTo(tail[0], tail[1]);
        c.lineTo(x, y);
        c.strokeStyle = tint + '9d';
        c.lineWidth = size * .72;
        c.stroke();
        O.halo(c, x, y, size * 5, tint + 'ba');
        O.oval(c, x, y, size, size, '#fffadb');
      }
      if (!defeated.collected && age > .73) {
        defeated.collected = true;
        ring(sx, sy, .65, '#ffdc89');
      }
      c.globalAlpha = sin(PI * max(0, 2 * age - 1)) ** 2;
      O.halo(c, sx, sy, 124 * u, '#ffc868a0');
      c.restore();
    }
    function drawRipples(time, u) {
      if (!rings.length) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = rings.length - 1; i >= 0; i--) {
        const p = rings[i], age = time - p.t;
        if (age < 0) continue;
        if (age >= 1) {
          rings.splice(i, 1);
          continue;
        }
        const fade = (1 - age) ** 2, size = u * p.s;
        const radius = (1 - fade) * size * 246;
        // A brief, local glint blooms into a pressure wave.
        if (p.contact && age < 0.22) {
          c.save();
          c.translate(p.x, p.y);
          c.globalAlpha = (1 - age / 0.22) ** 2;
          O.halo(c, 0, 0, size * 156, p.color);
          c.scale(1, 0.07);
          O.halo(c, 0, 0, size * 196, '#fff8de');
          c.restore();
        }
        c.globalAlpha = 0.8 * fade;
        c.beginPath();
        c.arc(p.x, p.y, radius, 0, TAU);
        c.strokeStyle = p.color;
        c.lineWidth = (1 + 3 * fade) * u;
        c.stroke();
        c.globalAlpha = 0.18 * fade;
        c.lineWidth = (4 + 16 * fade) * u;
        c.stroke();
      }
      c.restore();
    }
    function drawSparks(time, u) {
      if (!sparks.length) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i], age = (time - p.t) / p.life;
        if (age >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        // Water drag shortens each spark's streak. Broken glass sinks as the light rises.
        const drag = Math.exp(-5 * age);
        const travel = 24 * (1 - drag) * u;
        const x = p.x + p.vx * travel;
        const y = p.y + p.vy * travel + (p.shard ? 114 : -38) * age * age * u;
        c.globalAlpha = 1 - age;
        if (p.shard) {
          c.save();
          c.translate(x, y);
          c.rotate(p.a + age * 5);
          c.fillStyle = p.color;
          c.beginPath();
          c.moveTo(-9 * u, 0);
          c.lineTo(5 * u, -3 * u);
          c.lineTo(3 * u, 3 * u);
          c.fill();
          c.restore();
        } else {
          O.oval(c, x, y, (1.7 + 13 * drag) * u, 1.6 * u, p.color, p.a);
          if (drag > 0.16) O.oval(c, x, y, (1 + 8 * drag) * u, 0.8 * u, '#fff8db', p.a);
        }
      }
      c.restore();
    }
    // Trace an exact section of a parabolic path with a tapered quadratic ribbon.
    // The head and tail share a curve even when the target swims between frames.
    function trail(x0, y0, x1, y1, k, arc, length, radius, color, accent) {
      const start = max(0, k - length), span = k - start;
      const x = x0 + (x1 - x0) * k;
      const y = y0 + (y1 - y0) * k - 4 * arc * k * (1 - k);
      const tx = x0 + (x1 - x0) * start;
      const ty = y0 + (y1 - y0) * start - 4 * arc * start * (1 - start);
      const cx = (tx + x) / 2, cy = (ty + y) / 2 - 2 * arc * span * span;
      function ribbon(width, tint, bend = 0) {
        c.fillStyle = tint;
        c.beginPath();
        c.moveTo(tx, ty);
        c.quadraticCurveTo(cx, cy + bend - width * 0.18, x, y - width);
        c.lineTo(x, y + width);
        c.quadraticCurveTo(cx, cy + bend + width * 0.18, tx, ty);
        c.fill();
      }
      ribbon(radius * 0.66, color + '55');
      ribbon(radius * 0.32, color + 'bb');
      ribbon(radius * 0.14, '#fffce7');
      if (accent) {
        const bend = 3.2 * radius * sin(span * PI);
        ribbon(radius * 0.12, accent, bend);
        ribbon(radius * 0.12, accent, -bend);
      }
      O.halo(c, x, y, radius * 3.2, color + '80');
      c.globalCompositeOperation = 'source-over';
      O.oval(c, x, y, radius, radius * 0.76, color + 'cd');
      c.globalCompositeOperation = 'lighter';
      O.halo(c, x, y, radius, '#fffbe8');
      O.oval(c, x, y, radius * 0.55, radius * 0.4, '#fffbe8');
    }
    function pearl(P, x, y, r, color, t, u) {
      c.save();
      c.translate(x, y);
      c.rotate(-0.3 + 0.16 * sin(t));
      const n = min(P.combo || 0, 8), gold = P.ready || n >= 5 || bloomK > 0.1;
      const orbit = r * 1.44 + u * 7;
      if (P.ready) {
        // Twin wakes echo the fin tips of the ray that will emerge on release.
        c.save();
        c.rotate(t * 2.4);
        const reach = orbit + 7 * u;
        for (const tint of ['#ffc24c', '#66ffeb']) {
          c.rotate(PI);
          c.beginPath();
          c.arc(0, 0, reach, -1.7, 0);
          c.arc(0, 0, reach - u * 3, 0, -1.7, true);
          c.fillStyle = tint + 'cb';
          c.fill();
          O.halo(c, reach, 0, 13 * u, tint);
          O.oval(c, reach, 0, 2 * u, 5 * u, '#fffbe8');
        }
        c.restore();
      }
      function belt(front) {
        const a = front ? 0 : PI;
        c.beginPath();
        c.ellipse(0, 0, orbit, orbit * 0.4, 0, a, a + PI);
        c.lineWidth = u + 0.3;
        c.strokeStyle = (gold ? '#ffd36e' : color) + (front ? '92' : '48');
        c.stroke();
        for (let i = 0; i < n; i++) {
          const angle = t * 1.8 + (i / n) * TAU, z = sin(angle);
          if (front !== (z >= 0)) continue;
          const bx = cos(angle) * orbit, by = z * orbit * 0.4;
          const size = (2.55 + z) * u;
          O.halo(c, bx, by, size * 3.5, gold ? '#ffc968' : '#ff996acc');
          O.oval(c, bx, by, size, size, '#fff5db');
        }
      }
      O.halo(c, 0, 0, r * 3.5, color + '62');
      belt(false);
      c.globalCompositeOperation = 'source-over';
      const glass = c.createRadialGradient(-r * 0.22, -r * 0.46, 0, 0, 0, r);
      glass.addColorStop(0, '#ffffff');
      glass.addColorStop(0.3, color);
      glass.addColorStop(0.68, '#092742cf');
      glass.addColorStop(0.92, color + 'bd');
      glass.addColorStop(1, '#eaffff');
      O.oval(c, 0, 0, r, r, glass);
      c.globalCompositeOperation = 'lighter';
      O.halo(c, 0, 0, r * 0.91, '#fffbe87a');
      O.oval(c, -r * 0.32, -r * 0.68, r * 0.23, r * 0.07, '#ffffffcf', -0.5);
      belt(true);
      if (bloomK > 0.05) {
        c.globalAlpha = 0.5 * bloomK;
        for (let i = 0; i < 6; i++) {
          const a = t * 2.8 + (i / 6) * TAU;
          O.oval(c, cos(a) * orbit, sin(a) * orbit, 9 * u, 3 * u, '#ffd36e', a);
        }
      }
      c.restore();
    }
    function drawCharge(S, u, t, sx, sy, beat, dt, time) {
      const P = S.orb;
      if (!P) {
        comet = null;
        motes.length = 0;
        orbE = orbPulse = 0;
        return;
      }
      const color = P.color || S.color;
      const charging = P.phase === 'ask' || P.phase === 'retype' || P.phase === 'teach';
      const target = charging ? 1 - Math.exp(-(P.n || 0) / 6) : 0;
      orbE += (target - orbE) * (reduced.matches ? 1 : 1 - pow(0.82, dt * 60));
      orbPulse *= pow(0.86, dt * 60);
      const ox = orbPos[0] + sin(t * 0.9) * 4 * u;
      const oy = orbPos[1] + cos(t * 1.2) * 5 * u;
      c.save();
      c.globalCompositeOperation = 'lighter';
      // A filament carries light from the swimmer through the pearl.
      const strong = P.combo >= 3;
      c.beginPath();
      c.moveTo(sx + 30 * u, sy);
      c.quadraticCurveTo((sx + ox) / 2, oy + 40 * u * sin(t * 0.7), ox, oy);
      if (S.foe) c.quadraticCurveTo((ox + foePos[0]) / 2, oy - 40 * u * sin(t * 0.6), foePos[0] - 60 * u, foePos[1]);
      c.strokeStyle = color + (strong ? '55' : '26');
      c.lineWidth = (strong ? 1.4 : 0.8) * u + 0.5;
      c.stroke();
      for (let i = motes.length - 1; i >= 0; i--) {
        const p = motes[i];
        // Last keystrokes catch up during the windup, including one-key answers.
        const k = max((time - p.t) / p.d, comet ? (time - comet.t) / windup : 0);
        if (k >= 1) {
          motes.splice(i, 1);
          if (!p.out) orbPulse = 1;
        } else if (p.out) {
          c.globalAlpha = 1 - k;
          trail(ox, oy, ox + p.dx * 98 * u, oy + (p.dy * 98 + 40) * u, k, 10 * u, 0.18, 3 * u, '#b9d3de');
          c.globalAlpha = 1;
        } else {
          trail(sx, sy, ox, oy, 1 - (1 - k) ** 2, p.arc * u, 0.24, 4.5 * u + 0.5, p.color);
          if (arena.companion && (P.ready || comet?.charged)) {
            const [x, y] = arena.companion.pixel;
            trail(x, y, ox, oy, k, 54 * u, .19, 3.4 * u, S.companion.color, '#ffde8c');
          }
        }
      }
      if (comet) drawComet(time, ox, oy, u, strong);
      else if (charging) {
        const r = (9 + 20 * orbE) * u * (1 + 0.13 * orbPulse + 0.05 * beat + 0.04 * sin(t * 2.4));
        pearl(P, ox, oy, r, P.ready ? '#ffbf52' : color, t, u);
      }
      c.restore();
    }
    function accentOf({ charged, sure, surge }, strong) {
      return charged || sure ? '#ffd36e' : surge ? '#7cf2de' : strong ? '#ffb791' : null;
    }
    function drawComet(time, x, y, u, strong) {
      const { t, color, sure, charged, size } = comet;
      const k = (time - t - windup) / flight;
      const accent = accentOf(comet, strong);
      const r = size * u;
      if (k < 0) {
        const pull = (time - t) / windup;
        c.translate(x - 14 * pull * u, y);
        c.scale(1 - 0.38 * pull, 1 + 0.18 * pull);
        O.halo(c, 0, 0, r * 3, color + 'b5');
        O.oval(c, 0, 0, r, r, charged || sure ? '#ffd36e' : color);
        O.oval(c, 0, 0, r * 0.62, r * 0.62, '#fffbe8');
      } else if (arena.echo) {
        const { echo, view } = arena;
        const [ex, ey] = echo.pixel;
        trail(x, y, ex, ey, 1, 13 * u, .88, 8 * u, '#ffb839', '#72fbea');
        O.halo(c, ex, ey, echo.radius * 1.35, '#ffb53562');
        drawWakes(view.time, { pilot: echo, view, stroke: echo.stroke }, '#ffcf58', u, 1.32, echoWakes);
      } else if (k < 1) {
        const progress = k * (0.25 + 0.75 * k);
        stream(arena.core, arena.rival.center, progress, size / 128, color, accent);
      }
    }
    function contact(shot, strong) {
      const s = shot.charged ? 1.55 : shot.s;
      const color = shot.charged ? '#62f7e1' : shot.color;
      const accent = accentOf(shot, strong);
      ring(...foePos, s, color, 0, true);
      spark(...foePos, Math.round(28 * s), color, 5 + s);
      if (accent) {
        ring(...foePos, .66 * s, accent, .08);
        spark(...foePos, shot.charged ? 25 : 14, accent, shot.charged ? 10 : 8);
      }
      flash = max(flash, .12 * s);
    }
    frame = requestAnimationFrame(draw);
    return {
      mote(color = '#9ffcef') {
        if (reduced.matches) return;
        const arc = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 37);
        keyAt = seconds();
        motes.push({ t: keyAt, d: 0.25, color, arc });
        if (motes.length > 40) motes.shift();
      },
      unmote() {
        if (reduced.matches) return;
        const a = Math.random() * TAU;
        motes.push({ t: seconds(), d: 0.4, out: true, dx: cos(a), dy: sin(a) });
        if (motes.length > 40) motes.shift();
      },
      // Return the milliseconds until contact. Scoring never waits for a rendered frame.
      release(strength = 1, color = '#9ffcef', sure = false, surge = false, { charged = false } = {}) {
        const size = (14 + 14 * orbE) * (0.74 + 0.26 * strength);
        if (!reduced.matches) {
          echoWakes[0].length = echoWakes[1].length = 0;
          const hold = charged ? .06 : sure || surge ? .043 : strength >= 1 ? .026 : 0;
          cast = comet = { t: seconds(), s: strength, color, sure, surge, size, charged, hold };
        }
        return Math.round(1000 * (windup + flight));
      },
      shatter() {
        motes.length = 0;
        orbE = orbPulse = 0;
        spark(...orbPos, 16, '#ff5d7a', 4.2, true);
        ring(...orbPos, 0.42, '#ff5d7a', 0, true);
      },
      hurt(strength = 1) {
        if (reduced.matches) return;
        if (strength >= .5 && arena) {
          counter = { time: seconds(), strength, target: selfPos };
          return Math.round(1000 * biteTime);
        }
        hurtFx = max(hurtFx, strength);
        shake = max(shake, .65 * strength);
        return 0;
      },
      finish(foe) {
        if (reduced.matches) return;
        const { v, color, boss } = foe;
        defeated = { v, color, boss, time: seconds(), origin: arena?.rival.center };
      },
      ring(strength = 1, color, atSelf = false) {
        const p = atSelf ? selfPos : foePos;
        ring(...p, strength, color);
        spark(...p, 20, color || '#b3fffd', 4);
      },
      sparkAt(i, color) {
        spark(...orbPos, 10, color, 2.4);
      },
      flash(v = 1) {
        if (!reduced.matches) flash = max(flash, v);
      },
      dive(strength = 1) {
        if (!reduced.matches) diveFx = strength;
      },
      bloom(on) {
        if (on) [1, 1.3, 1.6].forEach((s, i) => ring(...selfPos, s, '#ffd36e', i * 0.2));
      },
      camera: battle.camera,
      target() {
        if (!arena) return null;
        return { x: 100 * foePos[0] / w, y: 100 * foePos[1] / h };
      },
      stop() {
        observer.disconnect();
        battle.stop();
        models?.stop();
        effects.remove();
        root.removeEventListener('pointermove', aim);
        root.removeEventListener('pointerleave', center);
        cancelAnimationFrame(frame);
      },
    };
  }
  return { mount };
})();
