// Cogwater Deep builds, its great clock keeps the day, its cogs carry, its pendulum bats and its loose cogs clonk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { TROUBLES } from '../src/packs/registry.js';
import { CollisionWorld } from '../src/core/collision.js';
import { seabed } from '../src/world/isle.js';
import { DAY_LENGTH } from '../src/weather.js';
import { current } from '../src/world/seas.js';
import { hourOf, STAIRS, COG, PEND } from '../src/packs/deep/cogwater.js';

const P = PLACES.find((q) => q.id === 'cogwater');
const build = () => { const world = new CollisionWorld(), places = new Places(world, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }); return { world, places, q: places.force('cogwater') }; };
const diver = (x, y, z) => ({ p: [x, y, z], v: [0, 0, 0], foot: { swim: true }, mode: 'ground', speed: 0 });
const run = (places, sk, secs, extra = {}) => { const c = { sk, sound: () => {}, toast: () => {}, kick: () => {}, say: () => {}, ...extra }; for (let n = 0; n < Math.round(secs * 120); n++) {
  const f = current(...sk.p, {}); if (f.c) { sk.p[0] += f.x / 120; sk.p[2] += f.z / 120; }                    // what the swimming itself would do
  places.step(1 / 120, c);
} };

test('Cogwater is a listed deep place with two ways in, both under water and clear of the bed', () => {
  assert.equal(P.kind, 'deep'); assert.equal(P.dives.length, 2);
  for (const d of P.dives) { assert.ok(d.y < -20, `${d.id} at ${d.y}`); assert.ok(d.y > seabed(P.x + d.x, P.z + d.z) + 4, `${d.id} in the mud`); }
  const { q } = build(); assert.equal(q.kit.secrets.length, 3); assert.equal(q.kit.talks.length, 1);
});

test('the great clock keeps the hour that was chosen, and a moving day takes it once round', () => {
  assert.equal(hourOf('noon'), 12); assert.equal(hourOf('night'), 0); assert.equal(hourOf('dawn'), 6);
  let was = hourOf('cycle', 0), gone = 0;
  for (let t = 1; t <= DAY_LENGTH; t++) { const h = hourOf('cycle', t), step = (h - was + 24) % 24; assert.ok(step >= 0 && step < 0.25, `jumped ${step} at ${t}`); gone += step; was = h; }
  assert.ok(Math.abs(gone - 24) < 0.01, `${gone}`);
});

test('a diver standing on a flat cog is carried round by it', () => {
  const { places } = build(), [x, z, h] = STAIRS[0], top = seabed(P.x + x, P.z + z) + h;
  const sk = diver(P.x + x + 3, top + 0.1, P.z + z); run(places, sk, 6);
  const d = COG.spin * 6; assert.ok(Math.hypot(sk.p[0] - (P.x + x + 3 * Math.cos(d)), sk.p[2] - (P.z + z - 3 * Math.sin(d))) < 1.3, `at ${sk.p[0] - P.x - x}, ${sk.p[2] - P.z - z}`);
  const off = diver(P.x + x + COG.r + 3, top + 0.1, P.z + z); run(places, off, 2); assert.ok(Math.hypot(off.p[0] - P.x - x - COG.r - 3, off.p[2] - P.z - z) < 1, 'carried from thin water');
});

test('the pendulum bats whoever is in its way and nobody else', () => {
  const y = seabed(P.x + PEND.x, P.z + PEND.z) + PEND.high - PEND.len - 0.9, said = [];
  const { places } = build(), sk = diver(P.x + PEND.x, y, P.z + PEND.z); run(places, sk, 0.05, { toast: (t) => said.push(t) });
  assert.ok(sk.v[0] > 10, `${sk.v[0]}`); assert.deepEqual(said, ['DONG']);
  const clear = build(), by = diver(P.x + PEND.x, y, P.z + PEND.z + 4); run(clear.places, by, 6); assert.deepEqual(by.v, [0, 0, 0]);
});

test('loose cogs tumble down and clonk a diver', () => {
  const T = TROUBLES.cogs; assert.ok(T && T.where.includes('cogwater'));
  let seed = 7, shown = 0; const said = [], herd = () => ({ set() {}, flush(n) { shown = Math.max(shown, n); } });
  const c = { e: { t: 0, secs: T.secs }, sk: { p: [0, -60, 0], v: [0, 0, 0], foot: { swim: true } }, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647, herd, sound() {}, shake() {}, toast: (t) => said.push(t) };
  for (let n = 0; n < T.secs * 60; n++) { c.e.t = n / 60; T.update(c, 1 / 60); }
  assert.ok(shown > 3 && shown <= 16, `${shown}`); assert.ok(said.length > 0, 'not one hit');
});
