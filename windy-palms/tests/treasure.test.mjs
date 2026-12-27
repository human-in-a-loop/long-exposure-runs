// Message bottles and buried treasure: every bottle floats, every X is on dry ground, and each can be read and dug once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { WATER_Y, OCEAN } from '../src/world/layout.js';
import { Treasure, HUNTS } from '../src/treasure.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';

const d = await buildWorld({ strict: true });
const records = {}, spawns = [{ id: 'home' }];
const T = new Treasure(d.world, null, records, spawns);
const hit = {}, floor = (x, z, from = 600) => (d.world.raycast(x, from, z, 0, -1, 0, from + 40, hit) ? hit.y : -100);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test('twelve hunts, each with a note to read and something to find', () => {
  assert.equal(T.hunts.length, HUNTS.length); assert.equal(new Set(HUNTS.map((q) => q.id)).size, HUNTS.length);
  for (const q of HUNTS) assert.ok(q.note.length > 20 && q.note.length < 130 && q.find && q.pay > 0, q.id);
});

test('every bottle floats in water, near where it was meant to be', () => {
  for (const q of T.hunts) {
    const [x, y, z] = q.b, w = d.world.waterAt(x, z);
    assert.ok(w > -1e3 && Math.abs(w - y) < 0.1, `${q.id}: no water at ${q.b}`);
    assert.ok(floor(x, z, w + 30) < w - 1, `${q.id}: aground at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    assert.ok(Math.hypot(x - q.bottle[0], z - q.bottle[1]) <= 400, `${q.id}: drifted a long way`);
    assert.ok(x > OCEAN[0] && z > OCEAN[1] && x < OCEAN[2] && z < OCEAN[3], `${q.id}: beyond where anyone may go`);
  }
});

test('every X is on flat dry ground, near where the note says', () => {
  for (const q of T.hunts) {
    const [x, y, z] = q.x;
    assert.ok(y > WATER_Y + 0.4, `${q.id}: under water at ${q.x.map((v) => v.toFixed(0))}`);
    assert.ok(Math.abs(floor(x, z) - y) < 0.05, `${q.id}: not on the ground`);
    assert.ok(Math.hypot(x - q.at[0], z - q.at[1]) <= 240, `${q.id}: ${Math.hypot(x - q.at[0], z - q.at[1]).toFixed(0)} m from ${q.where}`);
    console.log(`  ${q.id}: bottle ${q.b.map((v) => v.toFixed(0))}, X ${q.x.map((v) => v.toFixed(0))}`);
  }
});

test('reading a bottle pins the map a walk away from the X, and digging pays once', () => {
  const sk = new Skater(d.world, { bounds: OCEAN, swims: true }), inp = emptyInput();
  for (const q of T.hunts) {
    sk.p[0] = q.b[0]; sk.p[1] = q.b[1] - 0.4; sk.p[2] = q.b[2]; sk.mode = 'foot'; sk.foot = { swim: true, air: 0 };
    const got = T.step(sk); assert.equal(got?.type, 'bottle', q.id); assert.equal(T.step(sk), null, 'read once');
    const pin = spawns.find((s) => s.id === `treasure-${q.id}`); assert.ok(pin, `${q.id}: no pin`);
    assert.ok(Math.abs(floor(pin.p[0], pin.p[2], pin.p[1] + 14) - pin.p[1]) < 0.3, `${q.id}: the pin is in the air at ${pin.p}`);
    assert.ok(dist(pin.p, q.x) < 42 && pin.p[1] > WATER_Y + 0.4, `${q.id}: pin ${dist(pin.p, q.x).toFixed(0)} m off`);
    const cash = records.cash || 0;
    sk.reset([q.x[0], q.x[1] + 0.02, q.x[2]], 0, 0); sk.step(STEP, inp);
    const dug = T.step(sk); assert.equal(dug?.type, 'dug', `${q.id}: no dig standing on the X, ${sk.mode} at ${sk.p.map((v) => v.toFixed(1))}`);
    assert.equal(records.cash, cash + q.pay); assert.equal(T.step(sk), null); assert.ok(!spawns.some((s) => s.id === `treasure-${q.id}`), 'pin stays');
  }
  assert.equal(spawns.length, 1, 'the other places on the map are left alone');
});

test('flying over an X does not dig it up', () => {
  const fresh = new Treasure(d.world, null, { bottles: { beach: 1 } }, []), q = fresh.hunts.find((h) => h.id === 'beach');
  assert.equal(fresh.step({ p: [q.x[0], q.x[1] + 0.3, q.x[2]], mode: 'air', foot: null }), null);
  assert.equal(fresh.step({ p: [q.x[0], q.x[1], q.x[2]], mode: 'ground', foot: null })?.type, 'dug');
});
