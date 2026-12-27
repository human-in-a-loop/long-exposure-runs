// The sunken funfair builds, its rides carry a diver, the strength bell rings and the runaway dodgems bump.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { TROUBLES } from '../src/packs/registry.js';
import { CollisionWorld } from '../src/core/collision.js';
import { seabed } from '../src/world/isle.js';
import { cabinAt, horseAt, WHEEL, CAROUSEL } from '../src/packs/deep/funfair.js';

const P = PLACES.find((q) => q.id === 'funfair');
const build = () => { const world = new CollisionWorld(), places = new Places(world, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }); return { world, places, q: places.force('funfair') }; };
const diver = (x, y, z) => ({ p: [x, y, z], v: [0, 0, 0], foot: { swim: true }, mode: 'ground' });
const run = (places, sk, secs, extra = {}) => { const c = { sk, sound: () => {}, toast: () => {}, shake: () => {}, ...extra }; for (let t = 0; t < secs; t += 1 / 60) places.step(1 / 60, c); };

test('the funfair is a listed deep place with somewhere to dive in, well under water', () => {
  assert.equal(P.kind, 'deep');
  for (const d of P.dives) { assert.ok(d.y < -20, `${d.id} at ${d.y}`); assert.ok(d.y > seabed(P.x + d.x, P.z + d.z) + 2, `${d.id} in the mud`); }
  const { q } = build(); assert.equal(q.kit.secrets.length, 4); assert.ok(q.kit.talks.length >= 1);
});

test('a diver in a cabin goes round with the big wheel', () => {
  const { places, q } = build(), hub = seabed(P.x + WHEEL.x, P.z + WHEEL.z) + 22.5;
  const at = cabinAt(2, 0, hub), sk = diver(P.x + at[0], at[1] - 1.9, P.z + at[2]);
  run(places, sk, 8);
  const now = cabinAt(2, 8, hub); assert.ok(Math.hypot(sk.p[0] - P.x - now[0], sk.p[1] - now[1] + 1.9, sk.p[2] - P.z - now[2]) < 0.6, `left behind: ${sk.p.map((v) => v.toFixed(1))}`);
  assert.ok(Math.hypot(now[0] - at[0], now[1] - at[1]) > 6, 'the wheel did not turn'); assert.ok(q);
});

test('the wheel carries you by the clock it is drawn with, however late the fair was built', () => {
  const { places, q } = build(), hub = seabed(P.x + WHEEL.x, P.z + WHEEL.z) + 22.5, eye = { x: 0, y: 5, z: 0 };
  const at = cabinAt(2, 300, hub), sk = diver(P.x + at[0], at[1] - 1.9, P.z + at[2]), c = { sk, sound: () => {}, toast: () => {}, shake: () => {} };
  const see = (t) => { for (const f of q.kit.lives) f(1 / 60, t, { eye, p: sk.p, sk, night: 0 }); };
  see(300); places.step(1 / 60, c);                                              // the first look sets the clock
  for (let i = 1; i <= 480; i++) { see(300 + i / 60); places.step(1 / 120, c); places.step(1 / 120, c); }
  const now = cabinAt(2, 308, hub); assert.ok(Math.hypot(sk.p[0] - P.x - now[0], sk.p[1] - now[1] + 1.9, sk.p[2] - P.z - now[2]) < 0.8, `left behind: ${sk.p.map((v) => v.toFixed(1))}`);
});

test('and one on a seahorse goes round with the carousel', () => {
  const { places } = build(), floor = seabed(P.x + CAROUSEL.x, P.z + CAROUSEL.z);
  const at = horseAt(3, 0, floor), sk = diver(P.x + at[0], at[1] + 0.6, P.z + at[2]);
  run(places, sk, 6);
  const now = horseAt(3, 6, floor); assert.ok(Math.hypot(sk.p[0] - P.x - now[0], sk.p[2] - P.z - now[2]) < 1.2, `fell off: ${sk.p.map((v) => v.toFixed(1))}`);
  assert.ok(Math.hypot(now[0] - at[0], now[2] - at[2]) > 3);
});

test('swimming off a ride is not prevented, and the bell rings', () => {
  const { places } = build(), hub = seabed(P.x + WHEEL.x, P.z + WHEEL.z) + 22.5, at = cabinAt(0, 0, hub);
  const sk = diver(P.x + at[0], at[1] - 1.9, P.z + at[2]); for (let i = 0; i < 90; i++) { sk.p[2] -= 3 / 60; run(places, sk, 1 / 60); }
  assert.ok(sk.p[2] - P.z < WHEEL.z - 3, 'held on');
  const said = [], bell = seabed(P.x + 17, P.z - 36) + 15, s2 = diver(P.x + 17, bell - 1.5, P.z - 36);
  run(places, s2, 0.05, { toast: (t) => said.push(t) }); assert.ok(said.some((t) => /CLANG/.test(t)), said.join());
});

test('the runaway dodgems are trouble only here, and they bump a diver', () => {
  assert.deepEqual(TROUBLES.dodgems.where, ['funfair']);
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, sk = diver(P.x, -70, P.z - 20), said = [], e = {};
  e.t = 0; e.secs = 22; const herd = { set() {}, flush() {} };
  for (let t = 0; t < 14; t += 1 / 60) { e.t = t; TROUBLES.dodgems.update({ e, sk: { ...sk, v: sk.v, foot: sk.foot, p: sk.p }, p: sk.p, rand, herd: () => herd, sound: () => {}, shake: () => {}, toast: (x) => said.push(x) }, 1 / 60); }
  assert.ok(said.length >= 1, 'nothing bumped a diver who stayed put');
});
