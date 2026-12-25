// The island and the sea round it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { beyond, shoreAt } from '../src/world/isle.js';

const d = await buildWorld({}), w = d.world, ground = (x, z) => { const h = {}; return w.raycast(x, 700, z, 0, -1, 0, 800, h) ? h.y : -Infinity; };
const mk = (p, yaw = 0) => { const s = new Skater(w, { swims: true, bounds: OCEAN, lifts: d.lifts }); s.reset(p, yaw, 0); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } return ev; };
/** Walk towards a heading given in radians: 0 east, turning towards south. */
const towards = (a) => Math.atan2(Math.cos(a), Math.sin(a));

test('the island is round, stands clear of the sea and has no holes in it', () => {
  for (let k = 0; k < 120; k++) {
    const a = k / 120 * Math.PI * 2, [x, z] = shoreAt(a, -30), [X, Z] = shoreAt(a, 60);
    assert.ok(ground(x, z) > -1e3 || w.waterAt(x, z) > -1e3, `nothing at ${x | 0}, ${z | 0}`); assert.equal(w.waterAt(X, Z), WATER_Y, `no sea beyond ${X | 0}, ${Z | 0}`); assert.ok(beyond(X, Z) > 40 && beyond(x, z) < 0);
  }
});
test('you can walk into the sea from any side, swim, and walk back out', () => {
  let tried = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k + 0.3) / 16 * Math.PI * 2, [x, z] = shoreAt(a, -16), y = ground(x, z); if (!(y > WATER_Y)) continue; tried++;
    const s = mk([x, y, z]); run(s, 14, (n, q, i) => { i.hop = n === 0; i.my = 1; i.yaw = towards(a); }); assert.ok(s.foot?.swim, `not swimming at ${a.toFixed(2)}: ${s.p.map((v) => v.toFixed(1))}`); assert.ok(beyond(s.p[0], s.p[2]) > 0);
    run(s, 24, (n, q, i) => { i.my = 1; i.yaw = towards(a + Math.PI); i.jump = !!q.foot?.swim && n % 120 === 0; }); assert.ok(s.foot && !s.foot.swim && s.p[1] > WATER_Y - 0.6, `still wet at ${a.toFixed(2)}: ${s.p.map((v) => v.toFixed(1))}`);
  }
  assert.ok(tried >= 13, `${tried} beaches`);
});

const { RIDES } = await import('../src/rides.js');
const { DOCK } = await import('../src/world/isle.js');
const fleet = () => RIDES.filter((r) => r.kind === 'boat').map((r) => ({ ...r, p: r.at.slice(0, 3), yaw: r.at[3] * Math.PI / 180 }));
const aboard = (id) => { const boats = fleet(), s = new Skater(w, { swims: true, bounds: OCEAN, steeds: boats }), h = boats.find((b) => b.id === id); return { s, h, boats }; };

test('every boat can be boarded from the dock', () => {
  for (const { id } of fleet()) {
    const { s, h } = aboard(id); let ok = false;
    for (const side of [1, -1]) { const x = h.p[0] + side * 2.7, y = ground(x, h.p[2]); if (!(y > -5.3 && y < -4.8)) continue; s.reset([x, y, h.p[2]], 0, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); ok = s.foot?.horse === h; if (ok) break; }
    assert.ok(ok, `cannot board ${id}`);
  }
});
test('a boat goes far out to sea, will not climb the beach, and lets you off where you like', () => {
  const { s, h } = aboard('noodle'); s.reset([h.p[0] - 2.7, DOCK.y, h.p[2]], 0, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot.horse, h);
  // away from the dock, then turn until she heads west, then hold it open
  const west = (n, q, i) => { const d = Math.atan2(Math.sin(-Math.PI / 2 - q.foot.yaw), Math.cos(-Math.PI / 2 - q.foot.yaw)); i.my = 1; i.mx = Math.max(-1, Math.min(1, -d * 2)) * 0.6; };
  run(s, 50, west); assert.ok(beyond(s.p[0], s.p[2]) > 600, `only ${beyond(s.p[0], s.p[2]) | 0} m out at ${s.p.map((v) => v | 0)}`); assert.ok(Math.abs(s.p[1] - WATER_Y) < 0.5);
  run(s, 0.6, (n, q, i) => { i.jump = n === 0; }); assert.ok(s.p[1] > WATER_Y + 0.4, 'no hop'); run(s, 1.5, () => {}); assert.ok(Math.abs(s.p[1] - WATER_Y) < 0.1, 'did not land');
  run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.ok(s.foot.swim && !s.foot.horse, 'should be swimming'); assert.ok(beyond(h.p[0], h.p[2]) > 500);
  run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot.horse, h, 'climbed back in');
  // back to shore: it stops at the sand
  const east = (n, q, i) => { const d = Math.atan2(Math.sin(Math.PI / 2 - q.foot.yaw), Math.cos(Math.PI / 2 - q.foot.yaw)); i.my = 1; i.mx = Math.max(-1, Math.min(1, -d * 2)); };
  h.p[0] = s.p[0] = -520; h.p[2] = s.p[2] = 100; run(s, 25, east); assert.ok(s.p[0] < -360 && s.p[1] < WATER_Y + 0.5, `ran aground at ${s.p.map((v) => v.toFixed(1))}`);
});
