// Hamper Isle: you can skate off the cake into the jelly, the toaster throws you, the loop holds and the ants keep out
// of the food.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { LANDS } from '../src/packs/lands.js';
import { CAKE, TOASTER, CUP, JELLY, TRAIL, trail } from '../src/packs/isles/picnic.js';

const P = PLACES.find((q) => q.id === 'picnic');
// one world, as in the game: the place adds its triangles and its steering to it
const L = LANDS.find((q) => q.id === 'picnic');
const { w } = makeWorld((b) => b.quad([L.x - 500, -8, L.z + 500], [L.x + 500, -8, L.z + 500], [L.x + 500, -8, L.z - 500], [L.x - 500, -8, L.z - 500], { mat: MAT.CONCRETE }));
const places = new Places(w, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }), K = places.force('picnic').kit;
const floor = (x, y, z) => { const h = {}; return w.extra[0].raycast(K.x + x, y, K.z + z, 0, -1, 0, 40, h) ? h.y : null; };
const skater = (x, y, z, yaw, speed = 0) => { const s = new Skater(w, { bounds: [-9000, -9000, 9000, 9000] }); s.reset([K.x + x, y, K.z + z], yaw, speed); return s; };
const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [], c = { sk: s, sound: (n) => ev.push({ type: n }), toast: () => {}, kick: () => {}, say: () => {} };
  for (let n = 0; n < secs / STEP; n++) { if (f(n, s, i) === 'stop') break; s.step(STEP, i); places.step(STEP, c); ev.push(...s.drain()); i.jump = false; assert.ok([...s.p, ...s.v].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};

test('it builds, and both places to start stand on something', () => {
  for (const q of P.spawns) assert.ok(Math.abs(floor(q.p[0], q.p[1] + 1, q.p[2]) - q.p[1]) < 0.4, `${q.id}: ${floor(q.p[0], q.p[1] + 1, q.p[2])}`);
  assert.equal(K.secrets.length, 3); assert.equal(K.talks.length, 1);
});

test('rolling off the top of the cake goes down the long slice, over the kicker and bounces in the jelly', () => {
  const s = skater(0, 27.3, -31, 0, 5); let low = 40, fast = 0, far = -99;
  const ev = run(s, 9, (n, q) => { low = Math.min(low, q.p[1]); fast = Math.max(fast, q.speed); far = Math.max(far, q.p[2] - K.z); });
  assert.ok(fast > 17, `only ${fast.toFixed(1)} m/s`); assert.ok(far > JELLY.z - 4, `got to z ${far.toFixed(0)}`); assert.ok(low < 5, `${low}`);
  assert.ok(ev.of('boing').length >= 1, `no bounce (${ev.map((e) => e.type).join(' ')})`); assert.equal(ev.of('bail').length, 0, `fell: ${JSON.stringify(ev.of('bail')[0])}`);
  // however hard you push at the top, you come to rest on your feet
  for (const speed of [9, 13]) { const r = skater(0, 27.3, -31, 0, speed), after = run(r, 14); assert.equal(after.of('bail').length, 0, `at ${speed}: fell (${after.of('bail')[0]?.why})`); }
});

test('a toaster slot throws you high enough for the doughnut over it', () => {
  const s = skater(TOASTER.x, TOASTER.top + 0.05, TOASTER.z - 2.2, 0); let high = 0, got = false;
  run(s, 3, (n, q) => { high = Math.max(high, q.p[1]); const g = K.secrets[2].p; if (Math.hypot(q.p[0] - g[0], q.p[1] + 0.9 - g[1], q.p[2] - g[2]) < 2.2) got = true; });
  assert.ok(high > 25 && got, `${high} ${got}`);
  const down = run(s, 5, (n, q) => (q.mode === 'ground' && q.p[1] < 9 ? 'stop' : null)); assert.equal(down.of('bail').length, 0, `fell (${down.of('bail')[0]?.why})`); assert.ok(s.p[1] < 9 && s.mode === 'ground', `${s.mode} at ${s.p[1]}`);
});

test('the loop can be ridden from the pad in front of it', () => {
  const s = skater(52, 3.05, -52, 0, 3); let high = 0;
  const ev = run(s, 5, (n, q) => { high = Math.max(high, q.p[1]); });
  assert.ok(high > 9, `only ${high.toFixed(1)} up`); assert.equal(ev.of('bail').length, 0, `fell: ${JSON.stringify(ev.of('bail')[0])}`); assert.ok(s.p[2] - K.z > -24, `ended at ${s.p[2] - K.z}`);
});

test('the teacup is a bowl, and the ants walk round without going through the cake, the toaster or the cup', () => {
  assert.ok(floor(CUP.x, 7, CUP.z) < 4, `no bowl ${floor(CUP.x, 7, CUP.z)}`);
  for (let s = 0; s < 800; s += 1) {
    const [x, z] = trail(s);
    assert.ok(Math.hypot(x - CAKE.x, z - CAKE.z) > 28 && (Math.abs(x - TOASTER.x) > 15 || Math.abs(z - TOASTER.z) > 6) && (Math.abs(x - CUP.x) > 23 || Math.abs(z - CUP.z) > 17), `ant at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
  assert.ok(TRAIL.length > 5);
});
