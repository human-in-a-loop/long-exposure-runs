// Island wildlife: every island has neighbours, they get out of the way, ducklings follow their mother, ghosts keep hours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Wildlife, SPECIES, HOMES } from '../src/wildlife.js';
import { ISLES } from '../src/world/isle.js';

const rand = () => { let k = 11; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
/** Flat islands 2 m above the datum with a beach shelving into the sea round each one. */
const world = { raycast: (x, y, z, dx, dy, dz, max, hit) => { let h = -30; for (const I of ISLES) { const d = Math.hypot(x - I.x, z - I.z) / I.r; if (d < 0.9) h = 2; else if (d < 1.1) h = Math.max(h, 2 - (d - 0.9) * 50); } hit.y = h; hit.ny = 1; return y - h <= max; } };
const spawns = ISLES.map((I) => ({ id: I.id, isle: I.id, p: [I.x, 2, I.z], yaw: 0 }));
const make = (scene = null) => new Wildlife({ world, spawns, audio: null }, scene, rand());
const at = (id) => { const I = ISLES.find((q) => q.id === id); return { eye: { x: I.x, y: 10, z: I.z }, p: [I.x + 500, 2, I.z] }; };

test('every home is a real island with a real animal', () => {
  for (const [isle, species, count] of HOMES) { assert.ok(ISLES.some((I) => I.id === isle), isle); assert.ok(SPECIES[species]?.name, species); assert.ok(count > 0); }
  for (const id in SPECIES) assert.ok(HOMES.some((h) => h[1] === id), `${id} lives somewhere`);
});

test('every kind of body builds, and every island fills up when visited', () => {
  const added = [], W = make({ add: (m) => added.push(m) });
  assert.equal(added.length, Object.keys(SPECIES).length);
  for (const id of new Set(HOMES.map((h) => h[0]))) {
    const { eye, p } = at(id); W.update(1 / 60, p, 0, false, 1, eye);
    const G = W.groups.get(id); assert.ok(G, id);
    for (const { species, list } of G) { assert.ok(list.length >= 4, `${id} ${species}: ${list.length}`); for (const c of list) assert.ok([c.x, c.y, c.z, c.yaw].every(Number.isFinite), `${id} ${species}`); }
    for (const h of Object.values(W.herds)) assert.ok(h.n <= h.max);
  }
});

test('a penguin gets out of the way of a fast board', () => {
  const W = make(), { eye } = at('frost'); W.update(1 / 60, [1e5, 0, 0], 0, false, 0, eye);
  const c = W.groups.get('frost')[0].list[0], p = [c.x + 2, c.y, c.z];
  W.update(1 / 60, p, 9, false, 0, eye); assert.ok(c.run > 0, 'running');
  for (let i = 0; i < 40; i++) W.update(1 / 60, p, 0, false, 0, eye);
  assert.ok(Math.hypot(c.x - p[0], c.z - p[2]) > 3, 'further off');
  assert.ok(W.seen.has('penguin'), 'and noted in the book');
});

test('ducklings keep up with their mother', () => {
  const W = make(), { eye } = at('moss');
  for (let i = 0; i < 60 * 90; i++) W.update(1 / 60, [1e5, 0, 0], 0, false, 0, eye);
  const ducks = W.groups.get('moss').find((g) => g.species === 'duck').list, [mum, ...young] = ducks;
  for (const d of young) assert.ok(Math.hypot(d.x - mum.x, d.z - mum.z) < 6, 'close behind');
});

test('ghosts only walk at night, and nothing wanders into the sea', () => {
  const W = make({ add() {} }), { eye, p } = at('bones');
  W.update(1 / 60, p, 0, false, 0.1, eye); assert.equal(W.herds.ghost.n, 0);
  W.update(1 / 60, p, 0, false, 1, eye); assert.ok(W.herds.ghost.n > 0);
  const M = make(); for (let i = 0; i < 60 * 60; i++) M.update(1 / 60, [1e5, 0, 0], 0, false, 0, at('spud').eye);
  const I = ISLES.find((q) => q.id === 'spud'); for (const { species, list } of M.groups.get('spud')) if (!SPECIES[species].fly) for (const c of list) assert.ok(Math.hypot(c.x - I.x, c.z - I.z) <= I.r * 1.1, species);
});
