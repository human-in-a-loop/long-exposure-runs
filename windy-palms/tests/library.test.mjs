// Soggy Stacks: a sunken library builds, the librarian shushes anyone in a hurry, and the paperwork gets everywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { TROUBLES } from '../src/packs/registry.js';
import { CollisionWorld } from '../src/core/collision.js';
import { seabed } from '../src/world/isle.js';
import { DESK, SHUSH } from '../src/packs/deep/library.js';

const P = PLACES.find((q) => q.id === 'library');
const build = () => { const world = new CollisionWorld(), places = new Places(world, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }); return { world, places, q: places.force('library') }; };
const step = (places, sk, secs, said) => { const c = { sk, sound: () => {}, toast: (t) => said.push(t), kick: () => {}, say: () => {} }; for (let n = 0; n < Math.round(secs * 120); n++) places.step(1 / 120, c); };

test('a deep place with two ways in, clear of the shelves, three doughnuts and a librarian to talk to', () => {
  assert.equal(P.kind, 'deep'); assert.equal(P.dives.length, 2);
  const { world, q } = build(); assert.equal(q.kit.secrets.length, 3); assert.equal(q.kit.talks.length, 1);
  for (const d of P.dives) { const x = P.x + d.x, z = P.z + d.z; assert.ok(d.y < -20 && d.y > seabed(x, z) + 4, `${d.id} at ${d.y}`); assert.ok(!world.boxHit?.(x, d.y, z, 1.2), `${d.id} is inside something`); }
});

test('swimming fast past the desk gets a shush and a shove, drifting does not', () => {
  const { places } = build(), y = seabed(P.x + DESK.x, P.z + DESK.z) + 6, said = [];
  const slow = { p: [P.x + DESK.x + 8, y, P.z + DESK.z], v: [2, 0, 0], foot: { swim: true }, mode: 'ground', speed: 2 };
  step(places, slow, 0.3, said); assert.equal(said.filter((t) => /SHH/.test(t)).length, 0);
  const fast = { p: [...slow.p], v: [SHUSH.speed + 3, 0, 0], foot: { swim: true }, mode: 'ground', speed: 11 };
  step(places, fast, 0.3, said); assert.equal(said.filter((t) => /SHH/.test(t)).length, 1, said.join('|')); assert.ok(fast.v[0] > SHUSH.speed + 3, 'no shove');
});

test('the paper storm flies round them and is gone when it ends', () => {
  const T = TROUBLES.pages; assert.ok(T.button && T.where.includes('library'));
  const herd = { n: -1, at: [], set(i, x, y, z) { this.at[i] = [x, y, z]; }, flush(n) { this.n = n; } };
  const e = { t: 0, secs: T.secs }, sk = { p: [0, 2, 0] };
  let seed = 5; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = { e, sk, p: sk.p, rand, heading: 0, toast: () => {}, sound: () => {}, shake: () => {}, herd: () => herd };
  for (let t = 0; t < 5; t += 1 / 60) { e.t = t; T.update(c, 1 / 60); }
  assert.equal(herd.n, 110); assert.ok(herd.at.every((q) => q.every(Number.isFinite) && Math.hypot(q[0], q[2]) < 22), 'a page wandered off');
});
