// City wildlife minds itself: pigeons flee and come back, strays keep to their beat, cats run from a fast board.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Critters } from '../src/critters.js';

const spawns = ['chrome', 'lowend', 'pier', 'riverwalk', 'deepdish', 'garage', 'bigshoulders-base', 'lstation', 'glazed', 'sandbar', 'spud', 'north'].map((id, i) => ({ id, p: [i * 200, 0, 0], yaw: 0 }));
const world = { raycast: (x, y, z, dx, dy, dz, max, hit) => { hit.y = 0; hit.ny = 1; return true; } };
const rand = () => { let k = 7; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
const make = () => new Critters({ world, spawns, audio: null }, null, rand());
const eye = { x: 0, z: 0 };

test('they are all placed', () => {
  const C = make();
  assert.ok(C.flocks.length >= 10 && C.dogs.length >= 5 && C.cats.length >= 5 && C.gulls.length >= 12);
});

test('skate through a flock and it takes off, circles, and settles again', () => {
  const C = make(), f = C.flocks[0];
  C.update(1 / 60, [f.c[0] + 30, 0, f.c[2]], 0, false, 0, eye); assert.equal(f.state, 'feed');
  C.update(1 / 60, [f.c[0] + 4, 0, f.c[2]], 9, false, 0, eye); assert.equal(f.state, 'fly');
  for (let i = 0; i < 180; i++) C.update(1 / 60, [f.c[0] + 50, 0, f.c[2]], 0, false, 0, eye);
  assert.ok(f.birds.every((b) => b.y > 2), 'up in the air');
  for (let i = 0; i < 60 * 30; i++) { C.update(1 / 60, [f.c[0] + 50, 0, f.c[2]], 0, false, 0, eye); for (const b of f.birds) assert.ok(Math.hypot(b.x - f.c[0], b.z - f.c[2]) < 30, 'they stay round their patch'); }
  assert.equal(f.state, 'feed'); assert.ok(f.birds.every((b) => Math.abs(b.y) < 1e-6));
});

test('dogs keep to their beat and cats get out of the way', () => {
  const C = make(), d = C.dogs[0], c = C.cats[0];
  for (let i = 0; i < 60 * 60; i++) C.update(1 / 60, [1e4, 0, 0], 0, false, 0, eye);
  const len = Math.hypot(d.b[0] - d.a[0], d.b[2] - d.a[2]);
  assert.ok(Math.hypot(d.pos[0] - d.a[0], d.pos[2] - d.a[2]) <= len + 1e-6);
  const home = [...c.pos];
  for (let i = 0; i < 60; i++) C.update(1 / 60, [home[0] + 1.5, 0, home[2]], 8, false, 0, eye);
  assert.ok(Math.hypot(c.pos[0] - home[0], c.pos[2] - home[2]) > 1.5, 'the cat ran');
});

test('fireflies only come out at night', () => {
  const C = make();
  C.update(1 / 60, [0, 1, 0], 0, false, 0.2, eye); assert.ok(!C.glowing);
  C.update(1 / 60, [0, 1, 0], 0, false, 1, eye); assert.ok(C.glowing > 0 && C.flies.filter((f) => f.set).length > 20);
});
