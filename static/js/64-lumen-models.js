// Blender rest meshes, lit and animated in camera space.
// The same renderer survives leaving and re-entering Lumen.
// The original canvas animals cover loading and context loss.
'use strict';
const LumenModels = (() => {
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in float phase;
    layout(location=3) in vec2 uv;
    uniform mat3 projection, basis;
    uniform mat4 vp;
    uniform vec3 center, eye;
    uniform float radius, strokePower;
    uniform float t, power, turn;
    uniform int part;
    out vec3 N, P, V;
    out vec2 tex;
    out float seed;

    mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
    void main() {
      vec3 p = position / 8192.;
      vec3 n = normal;
      float time = t * 2.25;
      float a = phase * 6.283185;
      float instance = float(gl_InstanceID);
      if (part <= 3) {
        // A short contraction of the rim, then a slower recovery. Tips lag
        // behind their attachment points as the pulse travels down the arms.
        if (part == 0) p.x -= (uv.x - .5) * .009;
        float depth = max(0., -p.y);
        float pump = pow(.5 + .5 * sin(time - depth * 2.8), 2.);
        float bell = pump * exp(-depth * 2.);
        p.xz *= 1.035 - .125 * bell;
        p.y *= .97 + .105 * bell;
        if (part < 2) {
          float wave = depth * 3.8 - t * 1.8;
          float d = smoothstep(0., 1.8, depth);
          p.x += d * (.21 * sin(wave + .4 * a) + .09 * cos(wave * 2.6 + a) - depth * .13);
          p.z += d * (.19 * cos(wave + a) + .07 * sin(wave * 2.1));
          p.y += .10 * pump * d;
        }
        mat2 yaw = rotate(.25 * t + turn * .35);
        mat2 pitch = rotate(-.21 + .12 * sin(t * .58) + .17 * turn);
        mat2 bank = rotate(-.44 + .075 * sin(t * .78) + turn * .09 + .07 * power);
        p.xz = yaw * p.xz; n.xz = yaw * n.xz;
        p.yz = pitch * p.yz; n.yz = pitch * n.yz;
        p.xy = bank * p.xy; n.xy = bank * n.xy;
        // Face each hairline toward the lens through the full turn.
        if (part == 0) p.x += (uv.x - .5) * (.006 + phase * .005);
      } else if (part <= 6) {
        // The wing wave moves out from the spine and aft along the chord.
        float span = abs(p.y);
        float beat = time * 1.12 - span * 2.8 + p.x * 2.;
        float sweep = span * (.61 * sin(beat) - .81 * strokePower);
        p.x -= strokePower * .34 * span * span;
        mat2 fin = rotate(sign(p.y) * sweep);
        p.yz = fin * p.yz;
        n.yz = fin * n.yz;
        float tail = max(0., -p.x - .42);
        p.y += .13 * tail * sin(time - tail * 4.);
        p.z += .14 * tail * cos(time - tail * 3.);
        mat2 roll = rotate(radius > 0. ? .13 * sin(t * 1.25) : .38 + .24 * sin(t * 1.25) + .18 * turn);
        mat2 bank = rotate(radius > 0. ? .06 * sin(t * 1.2) : -.10 + .14 * sin(t * 1.2) + .24 * power);
        p.yz = roll * p.yz; n.yz = roll * n.yz;
        p.xy = bank * p.xy; n.xy = bank * n.xy;
      } else if (part == 7) {
        // Alternating jets move the pair out of phase. The arms trail the mantle.
        float side = instance * 2. - 1.;
        float cycle = time + side * 1.2;
        float depth = max(0., -p.y - .15);
        p.x += depth * (.19 * sin(5. * depth - cycle + p.z * 5.) + .09 * side);
        p.z += depth * .21 * cos(4. * depth - cycle + p.x);
        p.x *= 1. + .06 * sin(cycle);
        if (phase > .2 && phase < .3) p.z += uv.x * .27 * sin(uv.y * 5. - cycle);
        mat2 yaw = rotate(.21 * sin(cycle * .5) - .22 * side);
        mat2 tilt = rotate(.32 * side + .1 * sin(cycle));
        p.xz = yaw * p.xz; n.xz = yaw * n.xz;
        p.xy = tilt * p.xy; n.xy = tilt * n.xy;
        p *= .86;
        p += vec3(side * .605, .13 * sin(cycle) - .2 * side, side * .17);
      } else if (part == 8) {
        // One mesh, twelve fish. Tail beats and banking vary within the school.
        float shift = 2.4 * instance;
        float beat = t * 5.8 + shift - 5. * p.x;
        mat2 wag = rotate(max(0., p.x) * sin(beat));
        p.xz = wag * p.xz; n.xz = wag * n.xz;
        mat2 tilt = rotate(.19 * sin(shift + t * 1.6) + .09 * turn);
        p.xy = tilt * p.xy; n.xy = tilt * n.xy;
        if (gl_InstanceID != 0) {
          p *= .58 + .17 * sin(shift);
          float radius = sqrt(instance / 11.);
          p += vec3(1.34 * radius * sin(shift) + .18 * sin(.93 * t + shift),
                    1.02 * radius * cos(shift) + .11 * cos(1.55 * t + shift),
                    -.37 + .46 * sin(shift + t * .6));
        }
      } else if (part == 9) {
        float stroke = t * 1.84;
        float bend = max(0., p.x - .08);
        p.y += .14 * bend * bend * sin(stroke - bend * 1.45);
        if (phase > .2 && p.y < -.24) p.z += .19 * sin(stroke) * sign(p.z) * uv.y;
        mat2 yaw = rotate(-.14 - .17 * sin(.71 * t) + .14 * turn);
        mat2 roll = rotate(.09 + .075 * cos(stroke) - .08 * power);
        p.xz = yaw * p.xz; n.xz = yaw * n.xz;
        p.xy = roll * p.xy; n.xy = roll * n.xy;
      } else {
        // Follow a travelling spine. The fan and eyes stay rigid on the head.
        float s = max(.0, .69 - p.y);
        float wave = 3.18 * s - 1.58 * t;
        float swing = .18 * sin(1.58 * t);
        mat2 yaw = rotate(.24 + .22 * sin(wave));
        p.xz = yaw * p.xz; n.xz = yaw * n.xz;
        float k = smoothstep(0., .86, s);
        p.x += mix(-.31 + swing, .64 * sin(wave), k);
        p.z += .36 * k * cos(wave);
      }
      P = p;
      tex = uv;
      seed = phase;
      if (radius > 0.) {
        vec3 world = center + basis * p * radius;
        N = basis * n;
        V = eye - world;
        gl_Position = vp * vec4(world, 1.);
      } else {
        N = n;
        V = vec3(0., 0., 9.5) - P;
        float w = 1. - .105 * p.z;
        vec3 clip = projection * vec3(p.xy, w);
        gl_Position = vec4(clip.xy, -p.z * .18, w);
      }
    }`;
  const fragment = `#version 300 es
    precision highp float;
    precision highp int;
    in vec3 N, P, V;
    in vec2 tex;
    in float seed;
    uniform int part;
    uniform float t, power, regal, opacity, dissolve, radius, strokePower, keyPulse, spectral;
    uniform vec3 tint;
    out vec4 pixel;

    float dots(vec2 p) {
      vec2 cell = floor(p);
      vec2 r = fract(sin(vec2(dot(cell, vec2(27.1, 38.3)),dot(cell, vec2(94.2, 12.9)))) * 15431.);
      float focus = length(fract(p) - .2 - .6 * r);
      float radius = .045 + .12 * r.x * r.x;
      return (1. - smoothstep(.0, radius + .035, focus)) * smoothstep(.5,.8,r.y);
    }
    float stripe(float x, float width) {
      float d = abs(fract(x + .5) - .5);
      float aa = max(.001, .6 * fwidth(x));
      return 1. - smoothstep(width - aa, width + aa, d);
    }

    void main() {
      vec3 n = normalize(N);
      vec3 view = normalize(V);
      if (part == 4 && radius > 0. && dot(n,view) < 0.) n = -n;
      float rim = pow(1. - clamp(abs(dot(view, n)), 0., 1.), 3.);
      vec3 L = normalize(vec3(-.44, .85, .3));
      float key = max(0., dot(n, L));
      float spec = pow(max(0.,dot(n,normalize(L + view))), 50.);
      float u = tex.x, v = tex.y;
      vec3 ice = vec3(.54,.94,1.);
      vec3 ivory = vec3(1.,.96,.79);
      vec3 coral = vec3(1.,.30,.26);
      vec3 rose = vec3(.96,.11,.39);
      vec3 c;
      float alpha = 1.;
      if (part == 0) {
        float pulse = pow(.5 + .5 * sin(32. * v + 24. * seed - 2.7 * t), 10.);
        c = mix(rose, vec3(.42,.51,1.), smoothstep(.3,1.,v));
        c = mix(vec3(1.,.8,.47), c, smoothstep(.0,.56,v));
        c += .44 * pulse + .32 * seed;
        alpha = (.46 + .4 * seed + .2 * pulse) * (1. - smoothstep(.38,1.,v));
      } else if (part == 1) {
        float edge = pow(abs(u * 2. - 1.), 6.);
        float silk = .5 + .5 * cos(v * 48. + u * 4. + seed * 31. - 1.2 * t);
        c = mix(coral, vec3(.70,.17,.68), v);
        c += vec3(.22,.38,.26) * (silk * silk + .43 * key + .36 * rim);
        c = mix(c, ivory, edge * .66 + .24 * (1. - v));
        c += .4 * dots(vec2(7. * u, 51. * v));
        alpha = (.34 + .29 * silk + .3 * edge) * (1. - smoothstep(.41,1.,v));
      } else if (part == 2) {
        c = mix(vec3(.94,.24,.14), ivory, .14 + .66 * abs(n.z));
        c += .19 * rim + .12 * sin(t * 2.25 + 13. * seed);
        alpha = .52 + .38 * abs(n.z);
      } else if (part == 3) {
        // Translucent flutes, radial canals and phosphorescent freckles.
        float az = u * 6.283185;
        float vein = u * 12. + .065 * sin(az * 5. + 5. * v) * v;
        float flutes = .5 + .5 * cos(vein * 6.283185);
        float ribs = stripe(vein, .018) + .52 * stripe(vein * 3. + .1 * sin(v*10.), .018);
        float pearl = dots(vec2(90. * u, 24. * v)) + .66 * dots(vec2(143. * u, 47. * v));
        float lace = smoothstep(.86, .98, v);
        float bands = stripe(23. * v + sin(az*36.)*.21, .12);
        float ripple = .5 + .5 * sin(22. * v - 2.25 * t + sin(az * 5.));
        float heart = pow(max(0., dot(view,n)), 3.);
        c = mix(vec3(.47,.048,.29), rose, .33 + .47 * flutes + .18 * ripple);
        c = mix(c, coral, min(1., .48 * key + .43 * heart + .34 * lace));
        c += vec3(.24,.33,.23) * heart + vec3(.63,.53,.49) * spec;
        c += vec3(.22,.18,.27) * key * key;
        c += vec3(.7,.57,.32) * ribs * smoothstep(.1,.45,v) * (.44 + .44 * flutes);
        c += ivory * pearl * (.49 + .65 * ripple);
        c = mix(c, ice, rim * .77);
        c += ivory * (.61 * rim + lace * (.25 + .58 * bands) + .82 * smoothstep(.985,1.,v));
        alpha = min(1., .49 + .34 * key + .46 * rim + .27 * lace + .12 * ribs + .28 * pearl);
        if (!gl_FrontFacing) alpha *= .46;
      } else if (part == 4) {
        float k = abs(v * 2. - 1.);
        float chord = .5 - .5 * cos(6.283185 * u);
        float glow = exp(-k * 7.);
        float spots = length(vec2((fract(k * 13.) - .5) * .8, (chord - .24 - .08 * sin(k * 10.)) * 4.));
        float veins = stripe(chord * 10. - 1.8 * k, .025);
        c = mix(vec3(.045,.15,.55), tint, .18 + .44 * key + .36 * glow);
        c += tint * (.27 * spec + .52 * glow + .14 * veins + .12 * sin(k * 23. - t * 3.));
        c += ice * (.50 * rim + .74 * pow(1. - chord, 15.) + .42 * pow(chord, 16.));
        c += ivory * (1. - smoothstep(.06,.22,spots));
        c += .61 * dots(vec2(u * 15., v * 66.));
        if (radius > 0.) {
          // A paired band of light travels down the wings with each stroke.
          float lace = chord - .17 * sin(3.14*k) + .11*k;
          float pulse = pow(.5+.5*cos(8.*k - 3.8*t), 4.);
          c *= vec3(.57,.60,.69) + .15 * key;
          c += vec3(.01,.055,.12) * (1. - key);
          c += (.68 * tint + .21 * ice) * (stripe(lace-.50,.018) + .55 * stripe(lace-.57,.012));
          c += (ice + .18) * pulse * (.38 + .55 * strokePower) * (1. - smoothstep(.08,.38,abs(lace-.59)));
          c += .46 * spec + .24 * rim * ice;
          // A keystroke sends light from the wingtips into the pearl.
          float trace = abs(k + .12 * chord - keyPulse * 1.18);
          c += .67 * ice * (1. - smoothstep(.0,.14,trace)) * min(1.,keyPulse * 6.);
          if (spectral > 0.) {
            c = .36 * c + vec3(.91,.42,.045) + ivory * (.29 * veins + .68 * rim + .62 * pulse);
          }
        }
      } else if (part == 5) {
        c = tint * (.83 + .31 * key) + .32 * rim;
        alpha = 1. - .72 * smoothstep(.61,1., v);
      } else if (part == 6 || seed > .9) {
        c = vec3(.015,.043,.12) + .32 * rim * ice + ivory * 2.4 * spec;
      } else {
        bool fin = seed > .2 && seed < .3;
        float edge = smoothstep(.72, 1., u);
        float spots = dots(vec2(u * 37., v * 33.));
        if (part == 7) {
          c = mix(vec3(.30,.12,.76), vec3(.99,.48,.75), .46 + .38 * sin(u * 6.28));
          if (fin) {
            c += ice * (.26 * stripe(v * 12. + .4 * u, .036) + .48 * edge);
            alpha = .62 + .33 * edge;
          } else if (seed > .45) {
            c += .41 * ivory * pow(.5 + .5 * sin(v * 24. - t * 3.), 4.);
          } else {
            c += .36 * ice * stripe(v * 7. + t * .5, .054) * smoothstep(.55, .91, P.y + .69);
          }
        } else if (part == 8) {
          c = mix(vec3(.82,.11,.24), vec3(1.,.76,.18), .48 + .46 * n.y);
          if (!fin) c += .55 * ivory * stripe(v * 4. + .15 * cos(u * 6.28), .047);
          else c += .24 * ivory * stripe(u * 8., .09);
        } else if (part == 9) {
          float belly = smoothstep(.18,.67,-n.y);
          c = mix(vec3(.085,.20,.63), vec3(.21,.6,.87), .36 + .42 * key + .19 * n.z);
          if (fin) c += .25 * ice * stripe(u * 10., .025);
          else {
            c = mix(c, vec3(.54,.77,.94), belly);
            c += .28 * ivory * belly * stripe(u * 39. + v * 4., .079);
            c += ice * .76 * dots(vec2(u*90.,v*48.)) * smoothstep(.15,.55,n.y);
          }
        } else {
          c = mix(rose, vec3(.26,.26,.92), smoothstep(-.76,1.36,-P.y));
          c += .39 * vec3(1.,.62,.24) * smoothstep(.56,1.,P.y);
          if (fin) {
            c += .49 * ice * (edge + stripe(v * 18., .07));
            alpha = .56 + .4 * edge;
          } else if (seed > .45) c = ivory;
          else c += .54 * ivory * stripe(v * 20. + u * 2. - t, .048) * smoothstep(-.7,.3,-P.y);
        }
        c = c * (.69 + .33 * key + .21 * abs(n.z)) + .61 * rim * ice + .47 * spec + .43 * spots;
      }
      if (part < 4) c += vec3(.51, .28, .12) * max(0., 1. - length(P.xy) * 1.14);
      if (radius > 0.) {
        vec2 st = P.xz * 6. + P.y * vec2(3.2, 1.3);
        float curl = sin(st.x + .72*t + 1.33*sin(st.y-.42*t)) + .66*cos(1.38*st.y + sin(st.x) + .83*t);
        float ray = (1. - smoothstep(.0, .28, abs(curl))) * max(0., n.y);
        c += .2 * ice * ray + .15 * ivory * rim * max(0.,n.y);
      }
      c = mix(c, c.rbg * vec3(1.12,1.3,.62) + vec3(.14,.14,.01), regal * .72);
      if (dissolve > 0.) {
        // A wave of light passes through the mesh from the point of contact.
        float distanceToWave = length(P.xy) + .13 * sin(28. * P.x + 36. * P.y) - 3.2 * dissolve;
        if (distanceToWave < -.15) discard;
        c += ivory * (1. - smoothstep(.0, .34, distanceToWave));
        alpha *= smoothstep(-.15, .12, distanceToWave);
      }
      pixel = vec4(mix(c, ivory, min(.68, power * .46)), alpha * opacity);
    }`;

  function renderer(gl, data) {
    const header = new DataView(data);
    const count = header.getUint32(4, true), partCount = header.getUint32(8, true);
    if (header.getUint32(0) !== 0x4c4d4e31 || partCount !== 11 || !count) throw Error('Unexpected mesh format');
    const parts = [];
    let offset = 0;
    for (let i = 0; i < partCount; i++) {
      const size = header.getUint32(12 + 4 * i, true);
      parts.push({ size, offset });
      offset += size * 2;
    }
    const start = 12 + partCount * 4, stride = 14;
    if (data.byteLength !== start + count * stride + offset) throw Error('Incomplete mesh');

    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      return shader;
    }
    const vert = attach(gl.VERTEX_SHADER, vertex);
    const frag = attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw Error([gl.getShaderInfoLog(vert), gl.getShaderInfoLog(frag), gl.getProgramInfoLog(program)].join(' '));
    }
    gl.useProgram(program);
    const uniforms = {};
    for (const name of ['part', 't', 'power', 'regal', 'turn', 'tint', 'projection', 'opacity', 'dissolve',
      'basis', 'vp', 'eye', 'center', 'radius', 'strokePower', 'keyPulse', 'spectral'])
      uniforms[name] = gl.getUniformLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, start, count * stride), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, start + count * stride), gl.STATIC_DRAW);
    function attribute(i, n, type, normalized, at) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, type, normalized, stride, at);
    }
    attribute(0, 3, gl.SHORT, false, 0);
    attribute(1, 3, gl.BYTE, true, 6);
    attribute(2, 1, gl.UNSIGNED_BYTE, true, 9);
    attribute(3, 2, gl.UNSIGNED_SHORT, true, 10);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    function part(id, instances = 1) {
      const { offset, size } = parts[id];
      gl.uniform1i(uniforms.part, id);
      if (instances === 1) gl.drawElements(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, offset);
      else gl.drawElementsInstanced(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, offset, instances);
    }
    function draw(ctx, id, radius, t, power, turn, tint, boss, dissolve, pose, stroke) {
      gl.uniform1f(uniforms.radius, pose?.size || 0);
      gl.uniform1f(uniforms.strokePower, stroke);
      gl.uniform1f(uniforms.keyPulse, pose?.keyPulse || 0);
      gl.uniform1f(uniforms.spectral, pose?.spectral ? 1 : 0);
      if (pose) {
        gl.uniformMatrix4fv(uniforms.vp, false, pose.view.vp);
        gl.uniform3fv(uniforms.eye, pose.view.eye);
        gl.uniform3fv(uniforms.center, pose.center);
        gl.uniformMatrix3fv(uniforms.basis, false, pose.basis);
      } else {
        // The lobby and map illustrations are composed in canvas coordinates.
        const { a, b, c, d, e, f } = ctx.getTransform();
        const x = 2 / ctx.canvas.width, y = 2 / ctx.canvas.height;
        gl.uniformMatrix3fv(uniforms.projection, false, [
          a * radius * x, -b * radius * y, 0,
          -c * radius * x, d * radius * y, 0,
          e * x - 1, 1 - f * y, 1,
        ]);
      }
      gl.uniform1f(uniforms.opacity, ctx.globalAlpha);
      gl.uniform1f(uniforms.dissolve, dissolve);
      gl.uniform1f(uniforms.t, t);
      gl.uniform1f(uniforms.turn, turn);
      gl.uniform1f(uniforms.power, power);
      gl.uniform1f(uniforms.regal, boss ? 1 : 0);
      const color = parseInt(tint.slice(1), 16);
      gl.uniform3f(uniforms.tint, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
      if (id === 0) {
        // Draw the far side of the glass bell first. The organs occlude
        // ribbons behind them and the near side completes the shell.
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        part(3);
        gl.disable(gl.CULL_FACE);
        part(0);
        part(1);
        gl.enable(gl.DEPTH_TEST);
        part(2);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        part(3);
        gl.disable(gl.CULL_FACE);
      } else if (id === 1) {
        gl.enable(gl.DEPTH_TEST);
        part(4);
        part(5);
        part(6);
      } else {
        gl.enable(gl.DEPTH_TEST);
        part(id + 5, id === 2 ? 2 : id === 3 ? 12 : 1);
      }
      gl.disable(gl.DEPTH_TEST);
    }
    let reef;
    draw.battle = view => {
      // Initialise the reef only on the first encounter. A missing environment
      // should never prevent the actors from drawing.
      if (reef === undefined) {
        try { reef = LumenReef.create(gl); }
        catch (error) { reef = null; console.warn('Lumen reef unavailable.', error); }
      }
      reef?.(view);
      gl.bindVertexArray(null);
      gl.useProgram(program);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    };
    return draw;
  }

  let draw, surface, gl, revision = 0;
  // The world map draws its guardians as real animals: a small canvas with its own context and
  // the same meshes, drawn on demand and copied into the 2D map right away.
  let bin = null, solo = null;
  function portrait(id, px, { t = 0, tint = '#ffd36e', boss = false, power = 0, turn = 0, radius = 0.33, dx = 0, dy = 0 } = {}) {
    if (!bin || !Number.isInteger(id) || id < 0 || id > 5) return null;
    if (!solo) {
      const cv = document.createElement('canvas');
      const g = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!g) return (solo = { dead: true }), null;
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); solo = null; });
      solo = { cv, g, draw: renderer(g, bin) };
    }
    if (solo.dead || solo.g.isContextLost()) return null;
    const { cv, g } = solo;
    px = Math.max(16, Math.round(px));
    if (cv.width !== px) cv.width = cv.height = px;
    g.viewport(0, 0, px, px);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const frame = { canvas: cv, globalAlpha: 1, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: px / 2 + dx * px, f: px / 2 + dy * px }) };
    solo.draw(frame, id, px * radius, t, power, turn, tint, boss, 0);
    return cv;
  }
  function load() {
    surface = document.createElement('canvas');
    surface.className = 'lm-models';
    surface.setAttribute('aria-hidden', 'true');
    gl = surface.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;
    surface.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      draw = null;
      revision++;
    });
    fetch('lumen.bin').then(response => {
      if (!response.ok) throw Error('Missing mesh');
      return response.arrayBuffer();
    }).then(data => {
      bin = data;
      function init() {
        if (!gl.isContextLost()) {
          draw = renderer(gl, data);
          revision++;
        }
      }
      surface.addEventListener('webglcontextrestored', init);
      init();
    }).catch(error => console.warn('Lumen is using canvas animals.', error));
  }
  function mount(canvas) {
    if (!surface) load();
    if (!gl) return null;
    canvas.after(surface);
    return {
      get revision() { return revision; },
      resize(w, h) {
        const scale = Math.min(1, Math.sqrt(1900000 / (w * h)));
        surface.width = Math.max(1, Math.round(w * scale));
        surface.height = Math.max(1, Math.round(h * scale));
      },
      begin(view) {
        if (!draw) return;
        gl.viewport(0, 0, surface.width, surface.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (view) draw.battle(view);
      },
      animal(ctx, id, radius, t, power, turn, tint, boss = false, dissolve = 0, pose, stroke = 0) {
        if (!draw || !Number.isInteger(id) || id < 0 || id > 5) return false;
        draw(ctx, id, radius, t, power, turn, tint, boss, dissolve, pose, stroke);
        return true;
      },
      stop() {
        surface.remove();
        surface.width = surface.height = 1;
      },
    };
  }
  return { mount, portrait };
})();
