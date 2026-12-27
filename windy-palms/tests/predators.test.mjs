import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Predators, HEARTS } from '../src/core/predators.js';
import { KETTLE } from '../src/world/seafloor.js';
import { seabed, offshore } from '../src/world/isle.js';

const DT = 1 / 60;
/** Run for so many seconds with the player hanging still; returns the types of everything that happened. */
const wait = (P, prey, seconds, guard = null) => { const seen = []; for (let t = 0; t < seconds; t += DT) for (const e of P.update(DT, prey, guard)) seen.push(e.type); return seen; };
const beside = (q) => ({ p: [q.x + 14, q.y - 0.9, q.z], how: 'dive' });
const lone = () => { const P = new Predators(); P.on = false; return P; };

test('everything that hunts lives in the water, well out from land', () => {
  for (const q of new Predators().list) { assert.ok(offshore(q.x, q.z) > 5, `${q.kind} at ${q.x | 0}, ${q.z | 0} is ashore`); assert.ok(q.y > seabed(q.x, q.z) && q.y < -6, `${q.kind} is not in the water at ${q.y}`); }
});

test('a shark warns you, then bites, and enough bites send you home', () => {
  const P = lone(), q = P.list.find((s) => s.kind === 'grey'), prey = beside(q);
  const seen = wait(P, prey, 12); assert.ok(seen.indexOf('stalked') >= 0 && seen.indexOf('chomp') > seen.indexOf('stalked'), seen.join());
  const all = wait(P, prey, 60); assert.ok(all.includes('chomped'), 'three hearts do not last a minute of hanging about');
  assert.equal(P.hearts >= 1 && P.hearts <= HEARTS, true);
});

test('nothing bites on the beach, on land or in town', () => {
  const P = lone(); for (const prey of [{ p: [0, 0, 0], how: null }, { p: [-430, -7, 100], how: 'swim' }]) assert.deepEqual(wait(P, prey, 20).filter((t) => t !== 'mended'), []);
});

test('the colossal squid keeps them off', () => {
  const P = lone(), q = P.list.find((s) => s.kind === 'grey'), prey = { ...beside(q), how: 'squid' };
  assert.ok(!wait(P, prey, 30).includes('chomp'));
  const Q = lone(), s = Q.list.find((k) => k.kind === 'grey'), me = beside(s), seen = wait(Q, me, 30, [me.p[0] + 8, me.p[1], me.p[2]]); assert.ok(!seen.includes('chomp'), seen.join()); assert.ok(seen.includes('scared'));
});

test('a boiling chimney scalds a diver who hovers over it', () => {
  const P = lone(); P.list = []; const [x, z, h] = KETTLE[0], seen = wait(P, { p: [x, seabed(x, z) + h + 1, z], how: 'dive' }, 1);
  assert.ok(seen.includes('scald'), seen.join()); assert.equal(P.hearts, HEARTS - 1);
});

test('far out, the sea picks fights of its own', () => {
  const P = new Predators(); P.list = []; const prey = { p: [200, -20, 1000], how: 'dive' }, seen = new Set(wait(P, prey, 600));
  for (const kind of ['frenzy', 'quake', 'gust', 'geyser2']) assert.ok(seen.has(kind), `no ${kind} in ten minutes`);
});
