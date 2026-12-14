'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const asset = name => fs.readFileSync(path.join(__dirname, '..', 'static', name));

test('The bundled Blender meshes contain complete triangles with valid vertex references', () => {
  const data = asset('lumen.bin');
  assert.equal(data.toString('ascii', 0, 4), 'LMN1');
  const count = data.readUInt32LE(4), parts = data.readUInt32LE(8);
  assert.equal(parts, 11); // jelly (4), ray (3), squid, fish, whale and eel
  assert.ok(count > 0 && count <= 65536);
  let at = 12 + parts * 4 + count * 14;
  for (let part = 0; part < parts; part++) {
    const indices = data.readUInt32LE(12 + part * 4);
    assert.ok(indices > 0 && indices % 3 === 0);
    for (let i = 0; i < indices; i++, at += 2)
      assert.ok(data.readUInt16LE(at) < count, 'mesh part ' + part);
  }
  assert.equal(at, data.length);
});

// Drive the real scene and canvas animals with a virtual frame clock. No GPU,
// network requests, sound, real-time timers or player data are needed.
function fixture(reduced = false) {
  const noop = () => {}, listeners = new Set(), layers = new Set();
  let frame, time = 0, redraws = 0;
  const root = {
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
  };
  const gradient = (...args) => {
    assert.ok(args.every(Number.isFinite), 'gradient coordinates and radii must be finite');
    return { addColorStop: noop };
  };
  function canvas() {
    const layer = {
      clientWidth: 1280, clientHeight: 720, parentElement: root, setAttribute: noop,
      after: child => layers.add(child), remove: () => layers.delete(layer), cloneNode: canvas,
      getContext: type => type === '2d' ? context : null,
    };
    const context = new Proxy({
      canvas: layer, createLinearGradient: gradient, createRadialGradient: gradient,
      drawImage() { redraws++; },
    }, { get: (target, key) => target[key] ?? noop });
    return layer;
  }
  const sandbox = vm.createContext({
    devicePixelRatio: 1, matchMedia: () => ({ matches: reduced }),
    document: { createElement: canvas }, performance: { now: () => time },
    requestAnimationFrame: fn => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = null; },
    ResizeObserver: class { observe() {} disconnect() {} },
  });
  for (const file of ['60-ocean', '64-lumen-battle', '64-lumen-reef', '64-lumen-models', '64-lumen-scene'])
    vm.runInContext(asset('js/' + file + '.js').toString(), sandbox, { filename: file });
  const scene = vm.runInContext('TideOcean.sea = () => ({}); LumenScene', sandbox);
  const state = { mode: 'lobby', hue: 0, seed: 0, light: 1, color: '#7cf2de', foe: { v: 0, color: '#ffb791' } };
  const stage = scene.mount(canvas(), () => state);
  return {
    stage, state, listeners, layers,
    tick(ms) { time += ms; frame?.(time); return redraws; },
  };
}

test('With WebGL unavailable every animal can swim, charge and finish a room, then unmount', () => {
  const { stage, state, tick, layers, listeners } = fixture();
  tick(20);
  state.mode = 'fight';
  state.orb = { n: 3, phase: 'ask', combo: 5 };
  for (let v = 0; v < 6; v++) {
    state.foe.v = v;
    stage.mote();
    tick(50);
  }
  const impact = stage.release(1.4, '#ffd36e', true);
  tick(50);
  tick(180);
  tick(impact - 230 + 1);
  stage.finish(state.foe);
  state.foe = state.orb = null;
  tick(200);
  tick(620);
  stage.stop();
  assert.equal(layers.size, 0);
  assert.equal(listeners.size, 0);
  assert.equal(tick(100), tick(100));
});

test('Tidebreak and every companion share the impact clock across frame rates and motion settings', () => {
  for (const reduced of [false, true]) {
    const { stage, state, tick } = fixture(reduced);
    for (let v = 0; v < 6; v++) {
      state.mode = 'fight';
      state.companion = { v, color: '#89f4ea' };
      state.foe = { v: (v + 1) % 6, color: '#ffd36e', boss: true, enraged: v % 2 === 0 };
      state.orb = { n: 2, phase: 'ask', combo: 2, ready: true };
      tick(160);
      assert.ok(stage.target().x > 50, 'damage targets the rival, not the companion');
      stage.mote();
      tick(60);
      state.orb = { phase: 'done', combo: 3 };
      const hit = stage.release(1.4, '#ffd36e', true, true, { charged: true });
      assert.equal(hit, 410);
      const frame = [17, 40, 120][v % 3];
      for (let t = 0; t < hit + 80; t += frame) tick(frame);
      stage.finish(state.foe);
      state.foe = state.orb = state.companion = null;
      tick(215);
      tick(610);
      state.mode = 'map';
      state.foe = { v, color: '#ffd36e' };
      const painted = tick(170);
      assert.equal(stage.target(), null, 'the map portrait is outside the battle');
      state.foe = null;
      assert.ok(tick(160) > painted, 'sonar hides the portrait even with reduced motion');
    }
    stage.stop();
  }
});

test('Reduced motion repaints on state changes and keeps the same impact timing', () => {
  const { stage, state, tick } = fixture(true);
  const first = tick(110);
  assert.ok(first > 0);
  assert.equal(tick(220), first);
  state.mode = 'fight';
  state.orb = { n: 1, phase: 'ask' };
  const second = tick(110);
  assert.ok(second > first);
  stage.hurt();
  stage.shatter();
  stage.dive();
  assert.equal(stage.release(), 410);
  assert.equal(tick(500), second);
  state.light = .5;
  assert.ok(tick(110) > second);
  stage.stop();
});

test('Orbit, camera presets and close-ups keep the projected actors tied to the reef', () => {
  for (const [w, h] of [[1366, 768], [2560, 1080], [390, 844]]) {
    let time = 0;
    const listeners = new Map(), calls = [];
    const root = {
      addEventListener: (k, fn) => listeners.set(k, fn),
      removeEventListener: k => listeners.delete(k),
    };
    const canvas = {
      clientWidth: w, clientHeight: h, width: w * 1.5, height: h * 1.5,
      parentElement: root, setPointerCapture() {},
    };
    const camera = vm.runInNewContext(asset('js/64-lumen-battle.js') + '; LumenBattle', {
      performance: { now: () => time * 1000 },
    }).mount(canvas, { matches: false }, pilot => calls.push(pilot));
    const foe = { v: 4, charge: 1 }, state = { mode: 'fight', foe };
    function tick(frames = 1) {
      let a;
      while (frames--) {
        time += .05;
        a = camera.frame(state, foe, {
          w: canvas.width, h: canvas.height, dt: .05, time, t: time, hit: 0, hurt: 0, rush: 0,
          charge: 0, pulse: 0, release: null, panX: 0, panY: 0, shakeX: 0, shakeY: 0,
        });
      }
      return a;
    }
    const pointer = (type, x, y, target = canvas) => listeners.get(type)({
      type, clientX: x / 1.5, clientY: y / 1.5, pointerId: 3, button: 0, target,
    });
    const initial = tick(34);
    for (let i = 0; i < 3; i++) {
      const { view, pilot, rival, orb } = tick(32);
      assert.ok(pilot.pixel[0] < orb[0] && orb[0] < rival.pixel[0]);
      assert.ok(pilot.pixel[2] > rival.pixel[2], 'perspective makes the near actor larger');
      for (const actor of [pilot, rival]) {
        const [x, y] = actor.pixel;
        assert.ok(x > 0 && x < canvas.width && y > 0 && y < canvas.height);
        assert.deepEqual(actor.pixel, view.project(actor.center));
        assert.ok(actor.basis.every(Number.isFinite));
      }
      assert.ok(view.project(view.home)[0] < view.project(view.away)[0]);
      if (i === 1) assert.ok(view.eye[0] < -3 || (w < h && view.eye[0] < -1));
      if (i === 2) assert.ok(view.eye[0] > 1);
      camera.camera();
    }
    tick(32);
    for (const actor of [initial.pilot, initial.rival]) {
      const [x, y] = actor.pixel;
      pointer('pointerdown', x, y, root);
      pointer('pointerup', x, y, root);
      pointer('pointerdown', x, y);
      pointer('pointerup', x, y);
      const focused = tick(10);
      assert.equal(actor === initial.pilot ? focused.player : focused.enemy, 1);
      tick(24);
    }
    assert.deepEqual(calls, [true, false], 'HUD clicks do not reach the actors');
    pointer('pointerdown', w * .5, h * .5);
    pointer('pointermove', w * 1.25, h * .7);
    pointer('pointerup', w * 1.25, h * .7);
    assert.ok(tick(28).view.eye[0] < -1);
    assert.equal(calls.length, 2, 'dragging never triggers a tap');
    camera.stop();
    assert.equal(listeners.size, 0);
  }
});

test('Every rival can strike back before the next question without advancing the game', () => {
  const { stage, state, tick } = fixture();
  state.mode = 'fight';
  state.orb = { n: 0, phase: 'wrong' };
  for (let i = 0; i < 6; i++) {
    state.foe.v = i;
    tick(1000);
    const before = JSON.stringify(state);
    const contact = stage.hurt(.8);
    assert.equal(contact, 215);
    tick(105);
    assert.ok(Number.isFinite(stage.target().x));
    tick(contact - 105);
    tick(500);
    assert.equal(JSON.stringify(state), before);
  }
  state.mode = 'map';
  state.foe = state.orb = null;
  tick(100);
  assert.equal(stage.target(), null);
  stage.stop();
});
