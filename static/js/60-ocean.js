// Procedural ocean. The background is cached at viewport resolution. Animals
// use their own local coordinates, with motion propagating down the body.
'use strict';
const TideOcean = (() => {
  const { sin, cos, abs, pow, PI, min, max, sqrt } = Math,
    TAU = 2 * PI;
  function rng(n) {
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function stops(g, a) {
    a.forEach((v, i) => g.addColorStop(i / (a.length - 1), v));
    return g;
  }
  function halo(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(
      1,
      color.startsWith('#') ? color.slice(0, 7) + '00' : color.slice(0, color.lastIndexOf(',')) + ',0)'
    );
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function oval(c, x, y, w, h, fill, a = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }
  function line(c, col, w) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function curve(c, p, col, width) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 6) c.bezierCurveTo(...p.slice(i, i + 6));
    line(c, col, width);
  }
  function fill(c, col) {
    c.fillStyle = col;
    c.fill();
  }
  function poly(c, points, col) {
    c.beginPath();
    for (const p of points) c.lineTo(p[0], p[1]);
    fill(c, col);
  }
  function fan(c, x, y, a, len, w, depth, r, ink) {
    const b = a + (r() - 0.5) * 0.8,
      X = x + sin(b) * len,
      Y = y - cos(b) * len;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + sin(a) * len * 0.6, y - cos(a) * len * 0.6, X, Y);
    line(c, ink, w);
    if (!depth) return;
    const sign = r() < 0.5 ? 1 : -1;
    fan(c, X, Y, b + sign * 0.46, len * (0.6 + r() * 0.32), w * 0.74, depth - 1, r, ink);
    fan(c, X, Y, b - sign * 0.52, len * (0.5 + r() * 0.46), w * 0.66, depth - 1, r, ink);
  }

  function sea(w, h, j, hueOverride) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d'),
      r = rng(391 + j * 129),
      scale = min(w / 1300, h / 740);
    const hue = hueOverride ?? TideLab.regions[j].hue;
    const blue = (offset, l, a = 1) => 'hsla(' + (hue + offset) + ',86%,' + l + '%,' + a + ')';
    const X = w * (w < h ? 0.58 : 0.76),
      sun = c.createRadialGradient(X, -h * 0.1, 0, X, 0, max(h, w * 0.78));
    c.fillStyle = stops(sun, [
      blue(176, 65),
      blue(188, 37),
      blue(197, 23),
      blue(210, 14),
      blue(213, 8),
      '#030916',
    ]);
    c.fillRect(0, 0, w, h);
    // Ripple highlights and dust suspended in angled shafts.
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 80; i++) {
      const x = X + (r() - 0.5) * w * 1.1,
        k = (x - X) * 0.82 - h * (0.3 + 0.3 * r()),
        b = (r() ** 3 * 0.07 + 0.002) * w;
      poly(
        c,
        [
          [x, -1],
          [x + b, -1],
          [x + k + 3 * b, h],
          [x + k, h],
        ],
        blue(180, 67, 0.004 + r() ** 3 * 0.03)
      );
    }
    for (let i = 0; i < 2200; i++) {
      const x = X + (r() - 0.5) * w * 1.34,
        d = r() ** 3;
      const y = d * h * 0.15 + sin(x * 0.01 + d * 8) * h * 0.009;
      oval(
        c,
        x,
        y,
        (0.001 + r() * 0.03) * w,
        (0.0006 + r() * 0.003) * h,
        blue(170, 72, r() * 0.16 * (1 - d)),
        0.06 * sin(x * 0.016 + d)
      );
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h), ['#00071509', '#000b1910', '#02081c85', '#020516ee']);
    c.fillRect(0, 0, w, h);
    halo(c, w * 0.88, h * 0.65, w * 0.55, blue(239, 38, 0.22));
    c.lineCap = 'round';
    // Broken limestone pillars, distant underwater slopes.
    for (let layer = 0; layer < 4; layer++) {
      const color = blue(202 + layer * 3, 14 - layer * 3, 0.45 + layer * 0.15);
      for (let i = 0; i < 9; i++) {
        const x = r() * w,
          height = (0.18 + 0.48 * abs(x / w - 0.66) + r() ** 2 * 0.34) * (1 - layer * 0.14);
        const b = w * (0.008 + r() ** 2 * 0.06),
          y = h * (1 - height);
        c.beginPath();
        c.moveTo(x - b * 2, h);
        let edge = 0;
        for (let l = 0; l <= 70; l++) {
          edge = edge * 0.76 + (r() - 0.5) * 0.34;
          const k = abs(35 - l) / 35;
          c.lineTo(x + b * (((l - 35) / 35) * (1 + k * k * 2) + edge), y + (h - y) * (pow(k, 2.4) + r() * 0.052));
        }
        fill(c, color);
      }
      const hill = (x) =>
        h *
        (0.6 +
          layer * 0.098 +
          0.08 * sin((x / w) * 4 + layer) +
          0.06 * sin((x / w) * 17 + layer) +
          0.018 * cos((x / w) * 34 + 0.07 * layer));
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x < w + 6; x += 5) c.lineTo(x, hill(x) + r() * h * 0.028);
      c.lineTo(w, h);
      fill(c, color);
      for (let i = 0; i < 60; i++) {
        const x = r() * w;
        fan(
          c,
          x,
          hill(x) + h * 0.03,
          (r() - 0.5) * 0.8,
          (r() * 0.03 + 0.01) * h,
          scale * (1 + r() * 3),
          4,
          r,
          color
        );
      }
    }
    for (let k = 0; k < 2; k++) {
      c.save();
      if (k) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      const edge = k ? 0.13 : 0.075;
      for (let i = 0; i < 130; i++) {
        const x = w * edge * r(),
          y = h * (0.62 + (x / w) * 2 + r() * 0.3),
          a = r() * scale * 42 + 3;
        const col = i < 65 ? blue(198, 11) : '#020d1b';
        if (i % 4 === 0) fan(c, x, y, 0.3, a, scale * 4, 6, r, col);
        for (let l = 0; l < 4; l++) {
          const length = (r() + 0.4) * a * 5,
            lean = length * (r() - 0.35);
          c.beginPath();
          c.moveTo(x, y);
          c.bezierCurveTo(x + lean * 0.3, y - length * 0.6, x + lean - a, y - length * 0.7, x + lean, y - length);
          c.bezierCurveTo(x + lean - a * 0.68, y - length * 0.58, x + lean * 0.26 + a, y - length * 0.55, x, y);
          fill(c, col);
        }
      }
      for (let i = 0; i < 125; i++) {
        const x = w * r() ** 2 * 0.3,
          y = h * (0.5 + r() * 0.4 + x / w),
          s = scale * (r() + 0.25);
        halo(c, x, y, s * 16, blue(182, 46, 0.31));
        oval(c, x, y, s * 1.6, s * 1.6, blue(167, 72, 0.72));
      }
      c.restore();
    }
    // A small grain tile avoids visible banding in deep water.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 160;
    const g = grain.getContext('2d'),
      pixels = g.createImageData(160, 160);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const a = r() > 0.5 ? 255 : 0;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = a;
      pixels.data[i + 3] = r() * 10;
    }
    g.putImageData(pixels, 0, 0);
    c.fillStyle = c.createPattern(grain, 'repeat');
    c.fillRect(0, 0, w, h);
    return cv;
  }

  function jelly(c, t, k, small) {
    const pulse = 0.5 + 0.5 * cos(t * 2.35);
    c.rotate(0.36 + 0.07 * sin(t * 0.71));
    halo(c, 0, -12, 172, '#fc6d7650');
    // Filaments carry travelling waves backwards from the animated rim.
    const stream = stops(c.createLinearGradient(0, -5, 0, 335), [
      '#fff5b4',
      '#ff876f',
      '#e6539c',
      '#9079fa80',
      '#50dfff00',
    ]);
    const side = stops(c.createLinearGradient(0, 0, 0, 330), ['#fff4d0', '#ffa5a1', '#ffa29755', '#ffa29700']);
    const r = rng(710);
    for (let i = 0; i < (small ? 9 : 54); i++) {
      const b = r() * 2 - 1,
        span = 125 + 220 * r(),
        phase = r() * TAU;
      c.beginPath();
      for (let h = 0; h <= 1.001; h += small ? 0.05 : 0.018) {
        const y = span * h,
          x =
            b * (86 - 26 * h + 6 * pulse) +
            h * 26 * sin(phase + y * 0.027 - t * 1.5) +
            sin(phase + y * 0.086 - t * 2) * 4 +
            sin(y * 0.02 - t * 1.25) * h * 28 -
            64 * h * h;
        c.lineTo(x, y - 6 + 8 * cos(b * PI));
      }
      c.globalAlpha = 0.22 + r() * 0.65;
      line(c, i % 3 ? stream : side, 0.36 + r() * 0.95);
    }
    c.globalAlpha = 1;
    // Fluttering, ruffled feeding arms.
    for (let i = 0; i < (small ? 3 : 8); i++) {
      const off = i * 4.7,
        length = 143 + 90 * cos(i * 7.7) + 32 * sin(i * 3),
        b = sin(i * 4.3) * 48;
      const ribbon = (u, sg) => {
        const y = u * length,
          a = y * 0.066 - 2 * t + off;
        const x = b * (1 - 0.46 * u) + sin(a * 0.55) * 14 + sin(a) * 5 + 13 * u * sin(t + y * 0.032) - u * u * 48;
        return [x + sg * (12 - 8 * u) * (0.65 + 0.45 * cos(a) + 0.21 * sin(a * 8 + t)), y + sin(a * 8 - t) * 2];
      };
      c.beginPath();
      const N = small ? 25 : 144;
      for (let l = 0; l <= N; l++) c.lineTo(...ribbon(l / N, -1));
      for (let l = N; l >= 0; l--) c.lineTo(...ribbon(l / N, 1));
      c.globalAlpha = 0.42;
      fill(c, stream);
      line(c, side, 1.3);
      c.globalAlpha = 0.77;
      if (!small)
        for (let l = 0; l < 80; l++) {
          const u = r(),
            p = ribbon(u, r() > 0.5 ? -1 : 1);
          oval(c, ...p, r() * 0.85 + 0.3, 0.56, side);
        }
    }
    c.globalAlpha = 1;
    c.scale(0.95 + 0.09 * pulse + 0.035 * k, 1.03 - 0.09 * pulse);
    oval(c, 0, 0, 97, 26, '#ff4979aa');
    halo(c, 6, 6, 75, '#ff8b38ee');
    const rim = (x) => 10 + 13 * (1 - x * x) + 3 * sin(24 * x + t) + 2 * sin(46 * x - 2 * t);
    const dome = () => {
      c.beginPath();
      c.moveTo(-100, 9);
      c.bezierCurveTo(-100, -44, -63, -84, -7, -84);
      c.bezierCurveTo(53, -85, 103, -43, 100, 10);
      for (let i = 100; i >= -100; i -= 2) c.lineTo(i, rim(i / 100));
      c.closePath();
    };
    const glass = stops(c.createRadialGradient(-13, 10, 7, 0, -9, 109), [
      '#fff9b8',
      '#ffac62',
      '#fe7460',
      '#fd619de6',
      '#ffb9bfc4',
      '#fcfff9',
    ]);
    dome();
    fill(c, glass);
    line(c, '#ffe9c9', 1.6);
    c.save();
    c.clip();
    halo(c, 49, -49, 55, '#ffffdcbc');
    halo(c, -68, 9, 65, '#dd1850a0');
    for (let i = -21; i <= 21; i++) {
      const x = sin((i / 42) * PI) * 99;
      curve(
        c,
        [-8, -86, x * 0.9 - 6, -56, x * 0.65, -30, x, 26],
        i % 4 ? '#ffe9c953' : '#fff3bd9d',
        i % 4 ? 0.55 : 1.55
      );
    }
    for (let i = 0; i < (small ? 12 : 145); i++) {
      const x = (r() * 2 - 1) * 100,
        y = -79 + r() * 95;
      oval(c, x, y, r() ** 3 * 1.6 + 0.24, 0.3 + r() * 0.7, '#fff8e6ab', x * 0.01);
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 18;
      oval(c, x, 11 - abs(i) * 2, 7 + 2 * sin(t + i), 20 + 5 * cos(t + i), '#fffbbd7a', x * 0.008);
    }
    const edge = stops(c.createLinearGradient(-94, 0, 97, 0), [
      '#f54ab6',
      '#ffd6ab',
      '#fff6c1',
      '#ff8745',
      '#fc459b',
    ]);
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      for (let x = -100; x < 101; x++) c.lineTo(x, rim(x * 0.01) - i * 1.6 + 2 * sin(x * 0.25 + i * 0.3 + t));
      line(c, edge, 1.1);
    }
    c.restore();
    dome();
    line(c, '#fff5dfdf', 1.25);
    curve(c, [-88, -30, -66, -69, -38, -76, -8, -79], '#fff4e6b0', 1.5);
    c.globalCompositeOperation = 'lighter';
    halo(c, -18, -9, 42 + k * 24, '#fc640e83');
    if (!small)
      for (let i = 0; i < 44; i++) {
        const x = r() * 185 - 92,
          y = rim(x * 0.01) - r() * 7;
        oval(c, x, y, 1.3, 1.3, '#fffae5');
        halo(c, x, y, 5, '#ff795180');
      }
  }

  function eye(c, x, y, s) {
    oval(c, x, y, 3.8 * s, 3.5 * s, '#022238');
    oval(c, x + 0.8 * s, y - 0.6 * s, 2 * s, 2 * s, '#fffec6');
    halo(c, x, y, s * 9, '#ffb67260');
  }
  function ray(c, t, k) {
    c.rotate(-0.27 + 0.06 * sin(t));
    const flap = sin(t * 2.3) * 34;
    halo(c, 0, 0, 155, '#28ffc636');
    for (let i = -1; i < 2; i++) {
      curve(
        c,
        [i * 4, 39, 2, 128, 63 * sin(t), 127, 39 * sin(t - 1), 228],
        i ? '#86f9e599' : '#d0fff8',
        i ? 0.7 : 2
      );
    }
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      const wing = stops(c.createLinearGradient(0, -45, 72, 69), [
        '#edfff8',
        '#74f5d6',
        '#128bba',
        '#3952bd',
        '#ccf8ff',
      ]);
      c.beginPath();
      c.moveTo(-0.5, -47);
      c.bezierCurveTo(48, -45, 137, -9 + flap, 177, -64 + flap);
      c.bezierCurveTo(157, 7 + flap, 91, 9, 10, 80);
      c.lineTo(-0.5, 83);
      fill(c, wing);
      line(c, '#94fff9', 1.5);
      for (let i = 0; i < 20; i++) {
        const f = i / 20;
        curve(
          c,
          [3, 10 + f * 62, 60, 30 * f - 29, 128, -10 + flap, 174 - 24 * f, -59 + flap + 36 * f],
          '#e1fff93d',
          0.62
        );
        oval(c, 35 + 4 * i, -17 + flap * f + 6 * sin(6 * f), 2.6 - i * 0.09, 1.25, '#efffffda');
      }
      curve(c, [19, -45, 28, -62, 0, -64, 21, -80], '#8cfff9', 4);
      eye(c, 28, -38, 1.1);
      c.restore();
    }
    halo(c, 0, -20, 32 + 18 * k, '#cdfffa99');
    for (let i = 0; i < 10; i++) oval(c, 0, -27 + i * 10, 3 - i * 0.2, 2, '#eeffff');
  }
  function squid(c, t, k) {
    c.rotate(0.32);
    halo(c, 0, 0, 129, '#eb61fb52');
    for (let i = -6; i <= 6; i++) {
      curve(
        c,
        [
          i * 3,
          38,
          7 * i,
          85,
          i * 17 + 39 * sin(t * 2 + i * 0.64),
          85,
          i * 14 + 22 * sin(t * 2 - 2 + i * 0.65),
          146 + 46 * cos(i * 0.98),
        ],
        i % 2 ? '#e7ccffd8' : '#e578ccaa',
        2.2
      );
    }
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        c.moveTo(0, -92 + j * 36);
        c.bezierCurveTo(26, -58, 81, -65 + 16 * cos(t * 3), 85, 6 + j * 22);
        c.quadraticCurveTo(33, -17, 0, 30);
        fill(c, '#df8aff65');
        line(c, '#edc3ffbc', 1.4);
      }
      c.restore();
    }
    const g = stops(c.createLinearGradient(-35, 0, 35, 0), [
      '#fffadc',
      '#ff98c8',
      '#9976ff',
      '#5b59ca',
      '#d5fdff',
    ]);
    c.beginPath();
    c.moveTo(0, -112);
    c.bezierCurveTo(-51, -40, -29, -3, -26, 19);
    c.lineTo(26, 19);
    c.quadraticCurveTo(38, -59, 0, -112);
    fill(c, g);
    for (let i = 1; i < 9; i++) oval(c, 1, -90 + 11 * i, 9 + i * 2, 2, '#ffdbff94');
    oval(c, 0, 24, 29, 25, g);
    eye(c, -19, 23, 2);
    eye(c, 19, 23, 2);
    halo(c, -10, 0, 25 + k * 13, '#fff69cad');
  }
  function fish(c, t, k, far = false) {
    const flip = 4 * sin(t * 4);
    const g = far
      ? '#00213c90'
      : stops(c.createLinearGradient(-10, -19, 0, 22), ['#fff9cd', '#ff974c', '#e95868', '#e77683']);
    poly(
      c,
      [
        [29, 1],
        [59, -27 + flip],
        [51, 0],
        [56, 20 + flip],
      ],
      g
    );
    poly(
      c,
      [
        [-21, -13],
        [19, -27],
        [11, -6],
      ],
      g
    );
    c.beginPath();
    c.moveTo(-45, 0);
    c.quadraticCurveTo(-18, -35, 39, 0);
    c.quadraticCurveTo(-12, 39, -45, 0);
    fill(c, g);
    if (far) return;
    for (let i = 0; i < 3; i++)
      curve(
        c,
        [-11 + 12 * i, -14 + 3 * i, -5 + 13 * i, -7, 4 + 10 * i, 3, -10 + 12 * i, 13 - 2 * i],
        '#fff9d8b8',
        1.7
      );
    eye(c, -28, -2, 0.83);
    halo(c, -16, -7, 23 + 13 * k, '#fff96a9b');
  }
  function whale(c, t, k) {
    c.rotate(-0.06);
    const f = sin(t * 1.6) * 26,
      X = 152;
    halo(c, 0, 0, 170, '#6dc8ff50');
    c.beginPath();
    c.moveTo(-158, 0);
    c.bezierCurveTo(-153, -55, -69, -77, 23, -47);
    c.quadraticCurveTo(64, -63, 68, -69);
    c.lineTo(64, -35);
    c.quadraticCurveTo(125, -5, X, f - 22);
    c.quadraticCurveTo(158, f - 61, 202, f - 70);
    c.lineTo(176, f - 29);
    c.quadraticCurveTo(211, f - 14, 214, f + 15);
    c.quadraticCurveTo(166, f + 8, 154, f - 11);
    c.bezierCurveTo(70, f + 15, -40, 95, -139, 30);
    c.quadraticCurveTo(-156, 19, -158, 0);
    fill(c, stops(c.createLinearGradient(0, -60, 2, 54), ['#c4f6ff', '#398de4', '#304da2', '#6066cb', '#e3ffff']));
    line(c, '#a4deff', 1.45);
    c.save();
    c.clip();
    for (let i = 0; i < 8; i++)
      curve(c, [-155, 10 + i * 3, -99, 34 + i * 3, -55, 16 + i * 7, 8, 7 + i * 6], '#dafffeb0', 1);
    const r = rng(22);
    for (let i = 0; i < 200; i++)
      oval(c, r() * 300 - 151, r() * 63 - 59, r() * 2 + 0.4, r() * 1.25 + 0.3, '#eefffbb0');
    c.restore();
    c.beginPath();
    c.moveTo(-40, 10);
    c.quadraticCurveTo(14, 26, 34, 94 + f * 0.42);
    c.quadraticCurveTo(-19, 80, -50, 20);
    fill(c, '#4e71cc');
    line(c, '#9bceff', 1.4);
    eye(c, -92, 2, 1.3);
    halo(c, -82, -25, 27 + k * 14, '#5bf8fca0');
  }
  function eel(c, t, k) {
    // Smooth paired edges around a travelling spine, with a webbed dorsal fin.
    const point = (u, side) => {
      const x = 76 * sin(u * 6.6 + t * 0.85 + 2.6) * (1.13 - u * 0.39);
      return [x + side * (1 - u), u * 244 - 107];
    };
    const ribbon = (width, col, detail = 0) => {
      c.beginPath();
      for (let i = 0; i <= 140; i++) c.lineTo(...point(i / 140, width + detail * sin(i * 0.43 - t * 3)));
      for (let i = 140; i >= 0; i--) c.lineTo(...point(i / 140, -width - detail * sin(i * 0.43 - t * 3)));
      fill(c, col);
      line(c, '#ffc6d889', 0.83);
    };
    const paint = stops(c.createLinearGradient(0, -110, 0, 143), ['#ff947b', '#f45296', '#b553cf', '#5ccdff']);
    ribbon(37, '#ffb3cb52', 9);
    ribbon(24, paint);
    for (let i = 0; i < 50; i++) {
      const u = i / 50;
      const [x, y] = point(u, sin(i * 0.6) * 9);
      oval(c, x, y, 4 * (1 - u), 1.6, '#ffe9b9de');
      if (i % 4 === 0) halo(c, x, y, 15, '#ffd97863');
    }
    const [x, y] = point(0, 0);
    for (const a of [-1, 1]) {
      c.save();
      c.translate(x, y);
      c.scale(a, 1);
      c.beginPath();
      c.moveTo(13, -9);
      c.bezierCurveTo(32, -26, 49, -2, 70, -12);
      c.quadraticCurveTo(55, 30 + 10 * sin(t * 3), 17, 14);
      fill(c, '#ff95bdcf');
      line(c, '#ffe0ab', 0.96);
      curve(c, [16, -4, 52, -35, 54, -38, 80, -38 + 8 * sin(t * 2)], '#ffcc94', 1.45);
      c.restore();
    }
    oval(
      c,
      x,
      y,
      28,
      30,
      stops(c.createRadialGradient(x + 4, y - 8, 3, x, y, 36), ['#ffdd9c', '#ff848a', '#ef4283'])
    );
    eye(c, x - 14, y - 6, 1.3);
    eye(c, x + 14, y - 6, 1.3);
    curve(c, [x - 4, y + 1, x - 3, y + 5, x + 3, y + 5, x + 4, y + 1], '#982852', 1.7);
    halo(c, x, y, 44 + k * 22, '#ff9b775e');
  }
  function animal(c, v, x, y, s, t, k, small = false) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (v === 0) jelly(c, t, k, small);
    if (v === 1) ray(c, t, k);
    if (v === 2)
      for (const d of [-1, 1]) {
        c.save();
        c.translate(d * 66, d * 32 + 11 * sin(t * 2 + d));
        c.scale(-d * 0.8, 0.8);
        squid(c, t + d, k);
        c.restore();
      }
    if (v === 3)
      for (let i = 0; i < (small ? 3 : 12); i++) {
        c.save();
        c.translate(i ? 112 * sin(i * 7 + t * 0.2) : 0, i ? 96 * cos(i * 2.4) + sin(t * 1.7 + i) * 16 : 0);
        const d = i ? 0.34 + i * 0.032 : 1.12;
        c.scale(d, d);
        c.rotate(sin(t + i) * 0.15);
        fish(c, t + i, k);
        c.restore();
      }
    if (v === 4) whale(c, t, k);
    if (v === 5) eel(c, t, k);
    c.restore();
  }

  // A continuous current. Each letter moves the route beneath the swimmer.
  function swim(c, w, h, t, d, speed, step, hit) {
    const narrow = w < h,
      base = min(w / 960, h / 630);
    const anchor = w * (narrow ? 0.23 : 0.285),
      r = max(15, min(32, base * 23));
    const gap = r * 2.7,
      y0 = h * (narrow ? 0.47 : 0.49);
    const path = (x) => y0 + min(63, h * 0.067) * sin(x * 0.006 + t * 0.74 + step * 0.31);
    const color = TideLab.voices[d.voice][3],
      py = path(anchor);
    c.save();
    for (let i = 0; i < 13; i++) {
      c.beginPath();
      for (let x = -20; x <= w + 28; x += 18) c.lineTo(x, path(x) + (i - 6) * sin(t + i + x * 0.005) * 5);
      line(c, color + '33', 0.82);
    }
    const last = Math.min(d.word.length, Math.ceil((w - anchor) / gap + step) + 1);
    c.font = '600 ' + Math.round(r * 1.1) + 'px "Red Hat Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = Math.max(0, Math.floor(step) - 10); i < last; i++) {
      const x = anchor + (i - step + 1.65) * gap,
        y = path(x),
        dist = i - d.pos;
      if (dist < 0) {
        halo(c, x, y, 32, color + '55');
        oval(c, x, y, 3.8, 3.8, color);
        continue;
      }
      const char = d.ghost ? '·' : d.word[i] === ' ' ? '␣' : d.word[i];
      if (!dist) halo(c, x, y, r * 2.65, color + '93');
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      fill(c, dist ? '#032236e6' : color);
      line(c, dist ? color + 'cd' : '#fffced', dist ? 1.2 : 2);
      c.fillStyle = dist ? '#f0ffff' : '#041522';
      c.fillText(char, x, y);
    }
    c.translate(anchor, py);
    c.rotate(0.17 * sin(t * 1.6) + 0.02 * min(4, speed));
    const s = min(w / 570, h / 600) * 0.48;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      for (let x = 0; x < anchor + 8; x += 6) c.lineTo(-x, x * 0.085 * sin(x * 0.023 + t + i * 0.3) + i - 8);
      line(c, color + '63', 0.9);
    }
    halo(c, 0, 0, r * 3.6, color + '46');
    c.rotate(d.pilot === 3 || d.pilot === 4 ? PI : PI / 2);
    animal(c, d.pilot, 0, 0, s * 0.81, t, hit, true);
    c.restore();
  }
  function mount(canvas, scene, onTap) {
    const c = canvas.getContext('2d', { alpha: false }),
      r = rng(731),
      circles = [];
    const dust = Array.from({ length: 226 }, () => [r(), r(), r() ** 3, r() * TAU]);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0,
      h = 0,
      back,
      last = -1,
      frame = 0,
      clock = 0,
      prev = 0,
      switched = -10,
      stamp = '';
    let progress = 0,
      lap = -1;
    let mx = 0.5,
      my = 0.5,
      ax = 0.5,
      ay = 0.5,
      focus = [0, 0],
      hit = 0;
    function resize() {
      const d = min(1.65, devicePixelRatio || 1, 2000 / max(1, canvas.clientWidth));
      w = canvas.width = max(1, Math.round(canvas.clientWidth * d));
      h = canvas.height = max(1, Math.round(canvas.clientHeight * d));
      back = null;
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    function pointer(e) {
      const b = canvas.getBoundingClientRect();
      mx = (e.clientX - b.left) / b.width;
      my = (e.clientY - b.top) / b.height;
    }
    function burst(strength = 1, x = focus[0], y = focus[1]) {
      circles.push({ x, y, t: clock, strength });
      hit = max(hit, strength);
      if (circles.length > 12) circles.shift();
    }
    canvas.onpointermove = pointer;
    canvas.onpointerdown = (e) => {
      pointer(e);
      burst(0.8, mx * w, my * h);
      onTap(mx, my);
    };
    function draw(now) {
      frame = requestAnimationFrame(draw);
      const muted = reduced.matches;
      if (document.hidden || now - prev < (muted ? 120 : 25)) return;
      clock += min(0.07, (now - prev) / 1000);
      prev = now;
      const { region: j, voice: v, mode, beat, energy, shoal, tracks, drift, prism } = scene();
      if (!back || j !== last) {
        last = j;
        back = sea(w, h, j);
      }
      if (stamp !== mode + v + j) {
        stamp = mode + v + j;
        switched = clock;
      }
      const t = muted ? 1.7 : clock,
        narrow = canvas.clientWidth <= 800 || w < h * 1.04,
        u = min(w / 1300, h / 750);
      const zoom = muted ? 1 : 1 - 0.23 * pow(max(0, 1 - (clock - switched) / 0.84), 3);
      c.drawImage(back, 0, 0);
      ax += (mx - ax) * 0.061;
      ay += (my - ay) * 0.061;
      const dx = muted ? 0 : (ax - 0.5) * 43 * u,
        dy = muted ? 0 : (ay - 0.5) * 28 * u;
      // Small schools move at a different depth than the subject.
      for (let i = 0; i < 32; i++) {
        c.save();
        const [a, b, z] = dust[i];
        c.translate(
          (((a * 1.4 - t * 0.013 + 300) % 1.4) - 0.2) * w + dx * 0.5,
          (0.23 + 0.46 * b + 0.027 * sin(t * 0.4 + i)) * h
        );
        c.scale(0.075 * u * (1 + z * 2), 0.052 * u * (1 + z * 2));
        c.rotate(sin(t + i) * 0.3 - 0.18);
        fish(c, t + i, 0, true);
        c.restore();
      }
      const show = mode === 'home',
        band = mode === 'mix',
        dive = mode === 'play';
      if (drift) {
        if (lap !== drift.lap) {
          progress = 0;
          lap = drift.lap;
        }
        const speed = drift.pos - progress;
        progress += muted ? speed : speed * 0.31;
        focus = [w * 0.325, h * 0.49];
        swim(c, w, h, t, drift, speed, progress, hit);
      }
      if (show || band || dive) {
        const x = (narrow ? 0.58 : show ? 0.7 : 0.741) * w + dx + sin(t * 0.46) * u * 13;
        const y = (narrow ? (show ? 0.29 : 0.195) : show ? 0.405 : 0.45) * h + dy + cos(t * 1.1) * 12 * u;
        const size = (narrow ? min(w / 550, h / (show ? 1180 : 1560)) : u) * (show ? 1.92 : 1.55);
        focus = [x, y];
        if (band) {
          for (let i = 5; i >= 0; i--) {
            const bx = w * (narrow ? 0.21 + (i % 3) * 0.286 : 0.116 + i * 0.152) + sin(t * 0.57 + i) * 18 * u;
            const by =
              h * (narrow ? 0.181 + Math.floor(i / 3) * 0.15 : 0.305 + 0.08 * sin(i * 1.4)) +
              cos(t + i * 4) * u * 18;
            const z = narrow ? min(h / 1400, w / 1190) : u * 0.62;
            if (tracks[i]) animal(c, i, bx, by, z, t + i * 5, tracks[i][beat] === '1' ? 0.8 : 0, true);
          }
        } else {
          const s = size * zoom * (v === 0 ? 1 : v === 4 ? 0.78 : v === 1 ? 0.96 : 1.01);
          if (show) {
            animal(c, 0, x + s * 144, y - s * 68, s * 0.195, t + 3, 0.1, true);
            animal(c, 0, x - s * 123, y + s * 97, s * 0.155, t + 4, 0.1, true);
          }
          if (dive)
            for (let i = 0; i < 6; i++)
              if (i !== v && tracks[i]) {
                const a = t * 0.3 + i * 1.05;
                animal(
                  c,
                  i,
                  x + cos(a) * s * 174,
                  y + sin(a) * s * 128,
                  s * 0.142,
                  t + i,
                  tracks[i][beat] === '1' ? 0.9 : 0.1,
                  true
                );
              }
          if (prism.includes(v)) {
            c.save();
            c.translate(x, y);
            for (let i = 0; i < 32; i++) {
              const a = (i / 32) * TAU + t * 0.26;
              const X = sin(a) * 130 * s,
                Y = cos(a) * 120 * s;
              halo(c, X, Y, s * (10 + energy * 14), TideLab.voices[v][3] + '8f');
              oval(c, X, Y, 1.3 * s, (3 + energy * 3) * s, '#fefad7', -a);
            }
            c.restore();
          }
          if (energy > 0.01)
            halo(
              c,
              x,
              y,
              224 * s,
              TideLab.voices[v][3] +
                Math.ceil(energy * 54)
                  .toString(16)
                  .padStart(2, '0')
            );
          animal(c, v, x, y, s * (1 + hit * 0.05), t, energy + hit);
        }
        if (shoal)
          for (let i = 0; i < 7; i++) {
            const tx = (muted ? 0.82 : ax) * w + u * (52 * sin(t * 1.7 + i) + i * 14),
              ty = (muted ? 0.48 : ay) * h + u * 31 * cos(t * 1.6 + i * 3.4);
            c.save();
            c.translate(tx, ty);
            c.scale(u * 0.19, u * 0.19);
            fish(c, t + i, 0.5);
            c.restore();
          }
      }
      hit *= 0.89;
      c.globalCompositeOperation = 'lighter';
      for (const [a, b, z, f] of dust) {
        const x = w * a + sin(t * 0.22 + f) * u * 53 + dx * z * 3,
          y = ((b - t * 0.014 * (0.22 + z) + 500) % 1) * h + dy * z * 2;
        const sz = u * (0.62 + 2 * z);
        c.globalAlpha = 0.54 + 0.37 * sin(t * 1.21 + f * 10);
        if (z > 0.52) halo(c, x, y, sz * 4, f < 2 ? '#ff945840' : '#4ce9ff3a');
        oval(c, x, y, sz, sz * 0.94, f < 2 ? '#ffbe84b0' : '#baffffa0');
      }
      c.globalAlpha = 1;
      for (let i = circles.length - 1; i >= 0; i--) {
        const p = circles[i],
          age = (clock - p.t) / 1.35;
        if (age > 1) {
          circles.splice(i, 1);
          continue;
        }
        if (muted) continue;
        c.globalAlpha = pow(1 - age, 2);
        const rad = (1 - pow(1 - age, 2)) * u * 266 * p.strength;
        c.beginPath();
        c.arc(p.x, p.y, rad, 0, TAU);
        line(c, '#b3fffda3', u * 1.45);
        for (let l = 0; l < 26; l++) {
          const q = rad * (0.8 + 0.28 * sin(l * 47));
          oval(c, p.x + q * cos(l * 2.39), p.y + q * sin(l * 2.39), 1.85 * u, 1.85 * u, '#ffe3bd');
        }
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    frame = requestAnimationFrame(draw);
    return {
      burst,
      stop() {
        observer.disconnect();
        cancelAnimationFrame(frame);
        canvas.onpointerdown = canvas.onpointermove = null;
      },
    };
  }
  // Lumen draws its own stage with the same water and animals.
  return { mount, sea, animal, fish, halo, oval, rng };
})();
