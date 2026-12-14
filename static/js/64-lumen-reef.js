// Lumen's arena shares the creatures' camera. One fixed mesh for the sand,
// basalt shelves, waving blades and coral fans. All light moves in world space.
'use strict';
const LumenReef = (() => {
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 detail;
    uniform mat4 vp;
    uniform float t, width;
    out vec3 p;
    out vec2 uv;
    out vec2 material;
    void main() {
      p = position;
      material = detail.xy;
      if (detail.x > .5) {
        // Keep the banks at the sides of the frame on narrower displays.
        float scale = .42 + .58 * width;
        p.x = detail.z * width + (p.x - detail.z) * scale;
        p.y = (p.y + 1.38) * scale - 1.38;
        if (detail.x == 2.) {
          float sway = .14 * detail.y * detail.y;
          p.xz += sway * vec2(sin(t * 1.3 + p.z + p.y * 1.8), cos(t + p.x + p.y));
        }
      }
      vec2 q = p.xz + p.y * vec2(.37, -.5);
      uv = q + .13 * sin(q.yx * 2.8 + .6 * t) + .09 * cos(q * 3.4 - .42 * t);
      gl_Position = vp * vec4(p, 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 p;
    in vec2 uv;
    in vec2 material;
    uniform sampler2D pattern;
    uniform float t, width, charge, hurt, hit, wave;
    uniform vec2 home, away;
    uniform vec3 water;
    out vec4 pixel;

    // Affixed to the sand, with a soft shadow in the middle and a pair
    // of travelling arcs along the outer rim. Filter across foreshortening.
    vec3 pool(vec3 base, vec2 delta, float radius, vec3 tint, float energy, float shock) {
      vec2 q = delta / radius;
      float d = length(q);
      float aa = max(.009, fwidth(d));
      float shade = 1. - smoothstep(.08, .86, d);
      float spill = 1. - smoothstep(.5, 1.76, d);
      float edge = abs(d - 1.);
      float rim = 1. - smoothstep(.004, .009 + aa, edge);
      float glow = 1. - smoothstep(.0, .13, edge);
      float angle = dot(q, vec2(sin(.65*t), cos(.65*t)));
      float arcs = smoothstep(.84, 1.1, abs(angle)) *
        (1. - smoothstep(.003, .006 + aa, abs(d - 1.09)));
      float wave = max(0., 1. - abs(d - 1.65 + .9 * shock) * 9.) * shock;
      float intensity = .89 + energy * .45 + .07 * sin(2. * t);
      return base * (1. - .55 * shade) + tint * (
        intensity * (.11 * spill * (1. - shade) + .18 * glow + .66 * rim + .48 * arcs) + .5 * wave);
    }

    void main() {
      float dist = 1. / gl_FragCoord.w;
      vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
      float key = max(0., dot(normal, vec3(.38, .87, -.31)));
      vec2 a = texture(pattern, uv * .145 + t * .009).rg;
      vec2 b = texture(pattern, uv.yx * .172 - t * .012).rg;
      float sun = (.21 * (a.r + b.r) + a.r * b.r) * (.44 + .56 * key);
      float v = material.y;
      vec3 dark = vec3(.006, .026, .067);
      vec3 c;
      if (material.x < .5) {
        float bank = smoothstep(2.7, 6.35, abs(p.x) / width + p.z * .35);
        float sand = texture(pattern, p.xz * vec2(.66, 1.84)).g;
        float ripples = .5 + .5 * sin(p.z * 28. + p.x * 2.7 + 4. * a.g);
        float light = .12 + .10 * a.g + .05 * b.g + .048 * sand + .035 * ripples;
        c = dark + water * (light + .46 * sun) * (1. - .71 * bank);
        float size = min(1., .32 + .68 * width);
        vec3 mint = mix(vec3(.23, .95, .88), vec3(1., .2, .28), min(hurt, 1.));
        c = pool(c, p.xz - home, size, mint, charge, hurt);
        c = pool(c, p.xz - away, size * 1.35, vec3(1., .49, .31), hit, hit);
      } else if (material.x < 1.5) {
        float grain = texture(pattern, vec2(p.x + p.z * .37, p.y) * .81).g;
        float layer = .5 + .5 * sin(18. * p.y + p.x + 2. * grain);
        float base = .065 + .07 * grain + key * (.12 + .14 * v + .07 * layer);
        c = dark + water * (base + .68 * key * sun) * smoothstep(-1.54, -.89, p.y);
        // Patches of bioluminescence gather on the ridges of the basalt.
        float moss = smoothstep(.5,.71,grain + .07 * layer) * max(key, .09);
        c += vec3(.024,.20,.16) * moss * (.41 + v);
        c += vec3(.12,.83,.72) * smoothstep(.72,.91,grain) * (.35 + sun) * v;
      } else if (material.x < 2.5) {
        c = dark + mix(water * .12, vec3(.05, .61, .52), v * .78) * (.52 + key * .72 + sun * .55);
      } else {
        vec3 tip = material.x < 3.5 ? vec3(1.,.31,.27) : vec3(.44,.35,1.);
        float pulse = .65 + .35 * sin(3. * p.x + 5. * p.y - t * 1.7);
        c = mix(vec3(.08,.034,.15), tip, v) * (.52 + .42 * key + .25 * sun);
        c += vec3(.56,.59,.42) * smoothstep(.79,.96,v) * pulse;
      }
      // Tidebreak sweeps out from the rival's pool and lights the coral in passing.
      if (wave > 0.) {
        float front = length(p.xz - away) - 10. * wave + .12 * a.g;
        float crest = 1. - smoothstep(.0,.20,abs(front));
        float wake = 1. - smoothstep(.0,1.3,abs(front + .6));
        c += (vec3(1.,.61,.12) * crest + vec3(.025,.43,.48) * wake) * (1. - wave);
      }
      // The far reef becomes a soft silhouette against the water above.
      float fog = smoothstep(9., 24., dist);
      c = mix(c, dark + water * .22, fog * .76);
      c *= .67 + .33 * smoothstep(5.5, 8.5, dist);
      pixel = vec4(c, 1. - smoothstep(12., 23., dist));
    }`;

  // A tileable cellular light pattern and a smooth grain map share one
  // mipmapped texture. The shader crosses two drifting projections of it.
  function waterTexture(gl, random) {
    const n = 128, cells = Array.from({ length: 64 }, () => [random(), random()]);
    const texels = new Uint8Array(n * n * 2);
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) / 16, y = Math.floor(i / n) / 16;
      let first = 5, second = 5;
      for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
        for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
          const [u, v] = cells[(k & 7) + (j & 7) * 8];
          const d = (x - k - .16 - .68 * u) ** 2 + (y - j - .16 - .68 * v) ** 2;
          if (d < first) { second = first; first = d; }
          else if (d < second) second = d;
        }
      }
      texels[2 * i] = 255 * Math.exp(-12 * (second - first));
      texels[2 * i + 1] = 255 * Math.min(1, first + .14 * random());
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, texels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return texture;
  }

  function geometry(random) {
    const { sin, cos, PI } = Math;
    const points = [], indices = [];
    let anchor = 0;
    function vertex(x, y, z, kind, value) {
      points.push(x, y - 1.38, z, kind, value, anchor);
    }
    // Connect adjacent rows of vertices, closing the seam on a circular strip.
    function join(n, loop = false) {
      const row = points.length / 6 - n;
      for (let i = 0; i < (loop ? n : n - 1); i++) {
        const a = row + i, b = row + (i + 1) % n;
        indices.push(a - n, a, b, b, b - n, a - n);
      }
    }
    // Continue the sand underneath the near edge even at the widest lens.
    for (let j = 0; j <= 68; j++) {
      const z = -17 + j * .44;
      for (let i = -44; i <= 44; i++) {
        const x = i * .48;
        vertex(x, .018 * sin(1.7 * x + z) + .022 * cos(2.1 * z), z, 0, 0);
      }
      if (j) join(89);
    }

    function rock(x, z, radius, height) {
      const sides = 7, az = 6.28 * random(), lean = .26 * (random() - .5);
      const shape = Array.from({length: sides}, () => .72 + .4 * random());
      const tint = random();
      for (const [y, r] of [[-.34,1], [.42,.91], [.49,.98], [.84,.87], [1,.53], [1.01,0]]) {
        for (let i = 0; i < sides; i++) {
          const angle = az + 2 * PI * i / sides;
          const size = r * shape[i] * radius;
          const rise = height * (y + r * (.13 * cos(angle) + .06 * random()));
          vertex(x + size * cos(angle) + y * lean * radius, rise, z + .86 * size * sin(angle), 1, tint);
        }
        if (y > 0) join(sides, true);
      }
    }
    function kelp(x, z, height) {
      const spread = random() - .5, bend = random() * 6.28;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const center = x + height * (u * spread + .074 * sin(u * 7. + bend));
        const half = .056 * height * sin(PI * (u * .86 + .14));
        for (let k = -1; k <= 1; k++) {
          vertex(center + k * half, u * height - .08, z + .23 * u * u - Math.abs(k) * half, 2, u);
        }
        if (i) join(3);
      }
    }
    function fan(x, z, size, kind) {
      const yaw = random() - .5;
      function branch(u, y, a, len, depth) {
        const end = u + len * sin(a), top = y + len * cos(a);
        for (let j = 0; j < (depth ? 2 : 3); j++) {
          const r = len * (j === 0 ? .086 : j === 2 ? 0 : depth ? .055 : .092);
          const reach = j === 0 ? 0 : j === 1 ? len : len * 1.12;
          for (let i = 0; i < 5; i++) {
            const pitch = PI * .4 * i;
            const h = u + reach * sin(a) + cos(a) * cos(pitch) * r;
            vertex(x + h * cos(yaw), y + reach * cos(a) - sin(a) * cos(pitch) * r,
              z + h * sin(yaw) + r * sin(pitch), kind, Math.min(1, (4 - depth + j) / 5));
          }
          if (j) join(5, true);
        }
        if (depth) {
          branch(end, top, .67 * a - .24 - .57 * random(), len * .76, depth - 1);
          branch(end, top, .67 * a + .24 + .57 * random(), len * .81, depth - 1);
        }
      }
      branch(0, -.045, random() * .62 - .31, .37 * size, 4);
    }

    for (const side of [-1, 1]) {
      // The tallest columns form two silhouettes around a break in the far ridge.
      for (const [x, z, radius, height] of [
        [4, -10.6, 1.52, 2.45], [8, -8.6, 2.35, 3.9], [7, -3.2, 1.72, 2.1],
        [5.92, .6, 1.24, 1.12], [4.67, 3.08, .93, .69],
      ]) {
        anchor = side * x;
        rock(anchor, z, radius, height * (.76 + .47 * random()));
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, s = .24 + .48 * random();
          rock(anchor + radius * cos(a), z + radius * sin(a), radius * s, height * s);
        }
        const foot = anchor - side * radius;
        for (let i = 0; i < 12; i++) {
          kelp(foot + (random() - .5) * .93, z + radius * .77 + .55 * random(), .48 + 1.22 * random());
        }
        if (z > -6) {
          fan(foot + side * .14, z + .5, .82 + .55 * random(), 3);
          fan(foot - side * .21, z + .8, .57 + .39 * random(), 4);
        }
      }
      for (let i = 0; i < 60; i++) {
        const z = random() * 13 - 9;
        anchor = side * (3.4 + 3.7 * random() - .26 * z);
        if (side < 0 && Math.abs(z - 2.1) < 1.4) anchor = Math.min(-3.9, anchor);
        if (side > 0 && Math.abs(z + 2.1) < 1.7) anchor = Math.max(5.3, anchor);
        const size = .045 + .27 * random() ** 2;
        rock(anchor, z, size, size * (.3 + .4 * random()));
      }
    }
    return { points: new Float32Array(points), indices: new Uint16Array(indices) };
  }

  function create(gl) {
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      return shader;
    }
    const vert = attach(gl.VERTEX_SHADER, vertex), frag = attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw Error([gl.getShaderInfoLog(vert), gl.getShaderInfoLog(frag), gl.getProgramInfoLog(program)].join(' '));
    }
    const u = {};
    for (const name of ['vp', 'home', 'away', 'width', 'water', 't', 'charge', 'hit', 'hurt', 'wave'])
      u[name] = gl.getUniformLocation(program, name);

    const random = TideOcean.rng(7463);
    const texture = waterTexture(gl, random);
    const { points, indices } = geometry(random);
    const count = indices.length;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    return function draw(view) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniformMatrix4fv(u.vp, false, view.vp);
      gl.uniform2f(u.home, view.home[0], view.home[2]);
      gl.uniform2f(u.away, view.away[0], view.away[2]);
      gl.uniform1f(u.t, view.time);
      // The battle camera limits the focal length in portrait. Use its home
      // position as a measure of the horizontal span at the pilot's depth.
      gl.uniform1f(u.width, Math.max(.65, Math.min(1.45, Math.abs(view.home[0]) / 2.3)));
      gl.uniform1f(u.charge, view.charge);
      gl.uniform1f(u.hit, view.hit);
      gl.uniform1f(u.hurt, view.hurt);
      gl.uniform1f(u.wave, view.wave);
      const h = (192 + view.hue) * Math.PI / 180;
      gl.uniform3f(u.water, .43 + .398 * Math.cos(h), .43 + .398 * Math.cos(h - 2.094), .43 + .398 * Math.cos(h + 2.094));
      // The animal renderer enters with straight-alpha blending and depth disabled.
      gl.enable(gl.DEPTH_TEST);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindVertexArray(null);
    };
  }
  return { create };
})();
