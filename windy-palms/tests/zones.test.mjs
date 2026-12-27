import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneAt, ZONES } from '../src/core/zones.js';
import { ISLES } from '../src/world/isle.js';
import { Chaos, TROUBLE } from '../src/chaos.js';
import { Whales } from '../src/whales.js';
import { buildWorld } from '../src/world/index.js';
import { Skater } from '../src/core/physics.js';
import { OCEAN } from '../src/world/layout.js';

const d = await buildWorld(), w = d.world, isle = (id) => ISLES.find((I) => I.id === id);

test('every island and the city are zones, and open water is not', () => {
  assert.equal(zoneAt(0, 0).id, 'city');
  for (const I of ISLES) assert.equal(zoneAt(I.x, I.z).id, I.id, I.name);
  assert.equal(zoneAt(1500, 300), null); assert.equal(zoneAt(-800, -900), null);
  for (const z of Object.values(ZONES)) for (const c of z.chaos) assert.ok(TROUBLE[c], c);
});
test('twisters belong to the mesa, stay there, and end when you leave', () => {
  assert.ok(!ZONES.city.chaos.includes('twister'), 'none in town');
  let n = 0.37; const c = new Chaos(w, { rand: () => (n = (n * 9301 + 0.4929) % 1) }), s = new Skater(w, { swims: true, bounds: OCEAN }), M = isle('mesa');
  s.reset([M.x, 120, M.z], 0, 0); c.moveTo(zoneAt(M.x, M.z)); c.wait = 0; c.update(0.1, s);
  assert.ok(c.has('twister')); const e = c.get('twister');
  for (let i = 0; i < 100; i++) c.update(0.05, s);
  assert.ok(Math.hypot(e.x - M.x, e.z - M.z) < M.r * 1.6, 'the funnel is on the island, not dragged back to the city');
  c.moveTo(null); c.update(0.05, s); assert.ok(!c.has('twister'), 'left behind');
  c.wait = 0; c.update(0.1, s); assert.equal(c.now.length, 0, 'nothing starts by itself out at sea');
});
test('the city keeps its whales, Shellback has more, and the other islands have none', () => {
  assert.ok(ZONES.city.whales && ZONES.shell.whales[1] < ZONES.city.whales[0]);
  const W = new Whales(w, {}), s = new Skater(w, { swims: true, bounds: OCEAN }), F = isle('frost'), S = isle('shell');
  s.reset([F.x, 200, F.z], 0, 0); W.moveTo(zoneAt(F.x, F.z), s.p); W.wait = 0.05; W.update(0.2, s); assert.equal(W.queue, 0, 'none on Frostpeak');
  s.reset([S.x, 90, S.z], 0, 0); W.moveTo(zoneAt(S.x, S.z), s.p); W.wait = 0.05; W.update(0.2, s); assert.ok(W.queue > 0, 'a shower at Shellback');
  for (let i = 0; i < 90; i++) W.update(0.1, s);
  assert.ok(W.list.length > 20); for (const f of W.list) assert.ok(Math.hypot(f.x - S.x, f.z - S.z) < 400, 'round the island');
  assert.equal(W.craters.list.length, 0, 'only the city gets holes');
});
