// A shared perspective camera for the reef, both animals and light effects.
// World coordinates are Y up, positive Z toward the near end of the reef.
'use strict';
const LumenBattle = (() => {
  const { cos, sin, exp, PI, min, max } = Math;
  const clamp = (n, lo = 0, hi = 1) => max(lo, min(n, hi));
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(x) {
    const k = clamp(x);
    return k * k * (3 - 2 * k);
  }
  const along = (a, b, t) => a.map((n, i) => mix(n, b[i], t));

  function camera(w, h, focal, yaw, pitch, distance, offsetX, offsetY) {
    const s = sin(yaw), c = cos(yaw), a = sin(pitch), b = cos(pitch);
    const eye = [s * b * distance, a * distance, c * b * distance];
    const x = 2 * focal / w, y = 2 * focal / h;
    const near = .25, far = 80;
    const A = (far + near) / (far - near), B = -2 * near * far / (far - near);
    const vp = new Float32Array([
      x * c, -y * a * s, -A * b * s, -b * s,
      0, y * b, -A * a, -a,
      -x * s, -y * a * c, -A * b * c, -b * c,
      0, 0, distance * A + B, distance,
    ]);
    // Off-axis projection keeps the horizon steady when following a strike.
    for (let i = 0; i < 16; i += 4) {
      vp[i] += vp[i + 3] * 2 * offsetX;
      vp[i + 1] -= vp[i + 3] * 2 * offsetY;
    }
    function project([x, y, z]) {
      const d = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      return [(1 + (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / d) * w / 2,
        (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / d) * h / 2, focal / d];
    }
    return { vp, eye, project };
  }

  // Local X points forward on the manta, whose wings span local Y.
  // The other swimmers are Y up, facing either -X or +Z.
  function pose(view, center, size, yaw, pitch, bank, ray = false) {
    const c = cos(yaw), s = sin(yaw), p = sin(pitch), q = cos(pitch);
    const a = cos(bank), b = sin(bank);
    const x = [c * q, p, -s * q], y = [-c * p, q, s * p], z = [s, 0, c];
    const up = y.map((v, i) => v * a + z[i] * b);
    const side = z.map((v, i) => v * a - y[i] * b);
    const basis = ray ? [...x, ...side.map(v => -v), ...up] : [...x, ...up, ...side];
    const pixel = view.project(center);
    return { center, basis, size, pixel, radius: pixel[2] * size, view };
  }

  function mount(canvas, reduced, onFocus) {
    let drag = null, preset = 0, targetYaw = 0, targetPitch = 0, targetZoom = 0;
    let yaw = 0, pitch = 0, zoom = 0, focus = 0, focusAt = 0;
    let previous = null, entered = 0, active = false;
    const root = canvas.parentElement;
    const now = () => performance.now() / 1000;
    function select(i) {
      preset = i;
      // Default, over the pilot's shoulder, and a low broadside.
      [targetYaw, targetPitch, targetZoom] = [[0, 0, 0], [-.42, .03, .85], [.32, -.125, -.18]][i];
      focus = 0;
    }
    function down(e) {
      if (!active || reduced.matches || e.target !== canvas || e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: targetYaw, pitch: targetPitch, moved: false };
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      drag.moved = true;
      focus = 0;
      targetYaw = clamp(drag.yaw - 1.65 * dx / canvas.clientWidth, -.53, .52);
      targetPitch = clamp(drag.pitch + .82 * dy / canvas.clientHeight, -.155, .16);
      targetZoom = max(0, -targetYaw * 1.5);
    }
    function up(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = !drag.moved && e.type === 'pointerup' && active && !reduced.matches;
      drag = null;
      if (!tap || !previous) return;
      const rx = canvas.width / canvas.clientWidth, ry = canvas.height / canvas.clientHeight;
      const near = actor => Math.hypot(actor.pixel[0] - e.clientX * rx, actor.pixel[1] - e.clientY * ry) < actor.radius * 1.22;
      focus = near(previous.pilot) ? -1 : near(previous.rival) ? 1 : 0;
      if (focus) {
        focusAt = now();
        onFocus?.(focus < 0);
      }
      else select(0);
    }
    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, lostpointercapture: up };
    for (const [type, handler] of Object.entries(events)) root.addEventListener(type, handler);

    function frame(S, foe, fx) {
      const { w, h, t, dt, time, hit, hurt, rush, charge, pulse, release, panX, panY, shakeX, shakeY,
        held = 0, recoil = hit, keyPulse = 0, tide = 0, wave = 0 } = fx;
      const still = reduced.matches;
      if (S.mode !== 'fight') {
        active = false;
        previous = drag = null;
        return null;
      }
      if (!active || (!previous.hasFoe && S.foe)) {
        entered = time;
        if (!active) {
          select(0);
          yaw = pitch = zoom = 0;
        }
        active = true;
      }
      const ease = 1 - exp(-dt * (drag ? 15 : 6));
      yaw = mix(yaw, targetYaw, ease);
      pitch = mix(pitch, targetPitch, ease);
      zoom = mix(zoom, targetZoom, ease);
      const intro = still ? 0 : 1 - smooth((time - entered) / (foe?.boss ? 1.34 : 1.03));
      const inspect = still ? 0 : focus * smooth((time - focusAt) / .32) * (1 - smooth((time - focusAt - .8) / .65));
      const player = max(0, -inspect), enemy = max(0, inspect);
      const narrow = clamp((1.37 - w / h) * 1.3);
      const lens = min(1.48 * h, 1.24 * w);
      const home = [-1.97 * w / lens, .035, 2.1], away = [2.91 * w / lens, .22, -2.1];
      // The pilot folds its wings, darts into the throw and glides back.
      // Flight time stays tied to the same clock that schedules damage.
      const cast = release ? time - release.t - held : -1;
      const dash = cast < 0 ? 0 : smooth((cast - .05) / .20) * (1 - smooth((cast - .28) / .49));
      const wind = cast < 0 ? 0 : sin(PI * clamp(cast / .16));
      const follow = cast < 0 ? 0 : smooth((cast - .08) / .33) * (1 - smooth((cast - .42) / .47));
      const orbit = still ? 0 : (yaw + .035 * sin(t * .41) + .043 * panX - .43 * intro
        - .085 * charge + .18 * follow - .14 * rush - .20 * enemy + .15 * player) * (1 - .46 * narrow);
      const elevation = .238 + .095 * narrow + (still ? 0 : pitch * (1 - .32 * narrow)
        + .012 * cos(t * .49) - .022 * panY - .093 * intro + .02 * follow - .085 * enemy
        - .1 * max(0, -orbit) * clamp(w / h - 1.6, .3, 2));
      const distance = 10 + (still ? 0 : -1.02 * intro - .53 * charge - .55 * follow - .29 * rush
        - zoom - 1.62 * Math.abs(inspect) + .40 * recoil + .31 * hurt + 2.2 * max(0, orbit));
      const view = camera(w, h, lens, orbit, elevation, distance,
        .055 * orbit - .052 * follow + .05 * rush - .128 * inspect - .056 * intro + shakeX / w,
        .004 + .033 * intro + .018 * inspect + shakeY / h);
      const id = foe?.v ?? 0;
      // Keep actors and their shadows in the same world, including in portrait.
      const heading = Math.atan2(4.2, away[0] - home[0]);
      const origin = along(home, away, .028 * charge + dash * .21 - .048 * wind - .048 * hurt - .31 * intro);
      origin[1] += .065 * sin(t * 1.58) + .09 * dash + .025 * pulse + .23 * player - .70 * intro - .18 * hurt;
      const pilot = pose(view, origin, 1.34 + .07 * charge + .15 * player,
        heading + .17 + .13 * sin(t * .78) + .51 * intro - .61 * player + .24 * dash,
        .10 + .048 * cos(t * 1.25) + .11 * wind - .11 * dash + .15 * hurt,
        .38 + .13 * sin(t * 1.18) - .4 * dash + .69 * hurt + .43 * player, true);
      pilot.keyPulse = keyPulse;
      const tense = foe?.charge == null ? 0 : (1 - clamp(foe.charge)) ** 2;
      // The heavy guardians brace against the current. A shoal scatters farther.
      const push = recoil * (foe?.boss ? .73 : id === 3 ? 1.18 : 1);
      const at = along(away, home, .32 * rush + .06 * enemy - .081 * push + .12 * intro - .02 * tense);
      at[1] += .08 * cos(t * 1.16) + .19 * push + .12 * rush + .31 * intro + .09 * enemy;
      const size = [1.01, 1.46, 1.12, 1.07, 1.06, 1.19][id] * (foe?.boss ? 1.14 : 1);
      const facing = id === 1 ? PI + heading : id === 3 || id === 4 ? heading * .8 : (heading - PI / 2) * .63;
      const rival = pose(view, at, size * (1 + .12 * enemy),
        facing + .09 * sin(t * .72) + .38 * intro + .29 * push + .4 * enemy,
        -.05 + .042 * sin(t * 1.32) - .21 * push + .12 * rush,
        (id === 1 ? -.34 : 0) + .05 * cos(t * .93) - .31 * push + .16 * rush - .47 * enemy, id === 1);
      const core = along(home, away, .355 + .068 * dash);
      core[1] += .038 + .025 * cos(t * 1.6);
      const orb = view.project(core);
      // The last flawless opponent swims just behind the pilot's left wing.
      // A shared camera keeps it in formation while orbiting and attacking.
      let companion;
      if (S.companion) {
        const v = S.companion.v, together = release?.charged ? dash : .25 * dash;
        const shoulder = [home[0] - 1.33 * w / lens + .12 * sin(t * 1.41), .33 + .07 * cos(t * 2.2), 1.12];
        const center = along(shoulder, core, .08 * charge + .37 * together);
        center[1] += .23 * together - .45 * intro;
        const turn = v === 1 ? heading : v === 3 || v === 4 ? PI + heading * .62 : (PI / 2 - heading) * .8;
        const size = [.235, .41, .282, .292, .29, .263][v];
        companion = pose(view, center, size, turn + .13 * sin(t), .05 * cos(t * 2.1),
          (v === 1 ? .45 : 0) + .11 * sin(t + 1.8) - .21 * together, v === 1);
        companion.keyPulse = keyPulse;
      }
      // Tidebreak unfolds from the pearl, banking as it crests above the reef.
      let echo;
      if (tide > 0 && tide < 1) {
        const k = tide * (.58 + .42 * tide), swell = sin(PI * tide);
        const center = along(core, at, k);
        center[1] += .29 * sin(PI * k);
        echo = pose(view, center, .18 + .70 * Math.sqrt(swell), heading,
          .19 * cos(PI * k), 1.16 - .39 * swell, true);
        echo.stroke = .65 * cos(2 * PI * tide);
        echo.spectral = true;
      }
      Object.assign(view, { home, away, time: t, hit, hurt, charge, wave, hue: S.hue });
      const stroke = dash - .74 * wind + .25 * pulse + .46 * player;
      previous = { view, pilot, rival, core, orb, player, enemy, dash, stroke, intro, echo, companion, hasFoe: !!S.foe };
      return previous;
    }
    return {
      frame,
      camera() { if (active && !reduced.matches) select((preset + 1) % 3); },
      stop() {
        for (const [type, handler] of Object.entries(events)) root.removeEventListener(type, handler);
        previous = drag = null;
      },
    };
  }
  return { mount };
})();
