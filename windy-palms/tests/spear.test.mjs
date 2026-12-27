import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { Spear, SMALL } from '../src/core/spear.js';
import { SeaLife } from '../src/life/fish.js';
import { Ocean, whereIs } from '../src/life/ocean.js';

const d = await buildWorld(), w = d.world;
/** A diver held a metre and a half short of (x, y, z), facing it. */
const diver = (x, y, z) => { const s = new Skater(w, { swims: true, bounds: OCEAN }); s.foot = { swim: true, dive: true }; s.mode = 'foot'; s.p = [x, y - 1, z - 1.6]; s.f = [0, 0, 1]; return s; };

test('the sword takes a small fish out of its school, and only under water', () => {
  const life = new SeaLife(w, null), school = life.schools.find((s) => SMALL[s.kind]), spear = new Spear([life], null, () => 0.5), records = {};
  const q = life._at(school, 0), s = diver(q.x, q.y, q.z);
  s.foot = { swim: true, dive: false }; assert.deepEqual(spear.stab(s, records), [], 'not from the surface');
  s.foot = { swim: true, dive: true }; const ev = spear.stab(s, records);
  const hit = ev.find((e) => e.type === 'speared'); assert.ok(hit, 'speared one'); assert.ok(hit.kg > 0 && hit.name);
  assert.equal(records.speared.n, 1); assert.equal(school.gone.filter(Boolean).length, 1, 'gone from the school');
  assert.deepEqual(spear.stab(s, records), [], 'a moment to draw it back');
});
test('it reaches the reef fish out in the deep water too', () => {
  const sea = new Ocean(null), q = sea.who.find((c) => c.kind === 'fishA'), at = whereIs(q, 0, {}), spear = new Spear([sea], null), records = {};
  const ev = spear.stab(diver(at.x, at.y, at.z), records); assert.ok(ev.some((e) => e.type === 'speared'));
});
test('against anything with teeth it mostly only makes it cross', () => {
  const shark = () => ({ kind: 'grey', x: 0, y: WATER_Y - 5, z: 0, state: 'roam', t: 5 });
  let q = shark(); let ev = new Spear([], { list: [q] }, () => 0.9).stab(diver(0, WATER_Y - 5, 0), {});
  assert.ok(ev.some((e) => e.type === 'bounced')); assert.equal(q.state, 'charge');
  q = shark(); ev = new Spear([], { list: [q] }, () => 0.1).stab(diver(0, WATER_Y - 5, 0), {});
  assert.ok(ev.some((e) => e.type === 'startled')); assert.equal(q.state, 'flee');
  q = { ...shark(), kind: 'maw' }; ev = new Spear([], { list: [q] }, () => 0.1).stab(diver(0, WATER_Y - 5, 0), {});
  assert.ok(ev.some((e) => e.type === 'bounced'), 'the big one is never put off');
});
