// Street life: carts, buskers and wheelchair skaters are all on level, dry pavement off the road; you can run into
// them; buskers cheer a good trick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { findWays, startLanes } from '../src/life/spots.js';
import { Skater } from '../src/core/physics.js';
import { Street, plan, level, CARTS, BUSKERS } from '../src/street.js';
import { ROADS, ROAD_W } from '../src/world/layout.js';

const d = await buildWorld({ strict: true }), w = d.world, hit = {};
const ground = (x, z, from = 40) => (w.raycast(x, from, z, 0, -1, 0, from + 40, hit) ? hit.y : -100);
const ways = findWays(w, ground, startLanes(d.spawns));
const P = plan(w, ways);
const onRoad = (x, z) => ROADS.some((q) => { const o = q.axis === 'z' ? x - q.c : z - q.c, t = q.axis === 'z' ? z : x; return Math.abs(o) < ROAD_W / 2 && t > q.a && t < q.b; });

test('there is room for the carts, the buskers and the laps, none of them in the road', () => {
  assert.ok(P.spots.length >= BUSKERS.length + 6, `only ${P.spots.length} spots`); assert.ok(P.laps.length >= 4, `only ${P.laps.length} laps`);
  for (const s of P.spots) { assert.ok(!onRoad(s.x, s.z), `in the road at ${s.x | 0}, ${s.z | 0}`); assert.notEqual(level(w, s.x, s.z, 1.2), null); }
  for (const l of P.laps) for (let k = 0; k < 12; k++) {
    const x = l.x + Math.sin(k / 12 * Math.PI * 2) * l.r, z = l.z + Math.cos(k / 12 * Math.PI * 2) * l.r;
    assert.ok(Math.abs(ground(x, z, l.y + 1.5) - l.y) < 0.2, `a lap goes off the level at ${x | 0}, ${z | 0}`);
  }
});

const events = [];
const sk = new Skater(w, { lifts: d.lifts, gaps: d.gaps, swims: true, bounds: d.box });
const game = { sk, view: { p: sk.p }, ui: { event: (e) => events.push(e) }, audio: { event: (e) => events.push(e) }, fx: { party() {} } };
let dice = 7; const rand = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
const S = new Street(game, null, w, ways, rand);
const run = (secs, at = sk.p) => { for (let t = 0; t < secs; t += 1 / 30) S.update(1 / 30, at); };

test('riding into a cart fast brings you off; walking into one does not', () => {
  const c = S.carts[0]; assert.ok(c);
  sk.reset([c.x + 0.6, c.y, c.z], 0, 0); sk.v[0] = -1; S.update(1 / 30, sk.p); assert.notEqual(sk.mode, 'bail'); assert.ok(Math.hypot(sk.p[0] - c.x, sk.p[2] - c.z) >= 1.1);
  S.cool = 0; sk.reset([c.x + 0.8, c.y, c.z], -Math.PI / 2, 9); S.update(1 / 30, sk.p); assert.equal(sk.mode, 'bail');
});

test('a busker plays when you are near and cheers a good trick', () => {
  const b = S.buskers[0]; assert.ok(b); sk.reset([b.x + 3, b.y, b.z], 0, 0); events.length = 0; run(4);
  assert.ok(events.some((e) => e.type === 'busk' && e.kind === b.kind), 'silence');
  assert.equal(S.cheer([b.x + 3, b.y, b.z], 200), false); assert.equal(S.cheer([b.x + 3, b.y, b.z], 5000), true); assert.ok(events.some((e) => e.type === 'talk' && e.who === b.who));
  assert.equal(S.cheer([b.x + 900, b.y, b.z], 5000), false);
});

test('wheelchair skaters keep moving, and only what is near is drawn', () => {
  const lap = S.riders.find((q) => q.lap); assert.ok(lap); sk.reset([lap.lap.x + 9, lap.lap.y, lap.lap.z], 0, 0); run(0.2);
  const a = [lap.x, lap.z]; run(1); assert.ok(Math.hypot(lap.x - a[0], lap.z - a[1]) > 1.2);
  assert.ok(Object.values(S.herds).some((h) => h.n > 0) || S.drawn > 0);
  run(0.2, [3000, 0, 3000]); assert.ok(Object.values(S.herds).every((h) => h.n === 0) && S.drawn === 0, 'drawn from miles away');
  for (const q of S.riders) assert.ok([q.x, q.y, q.z, q.yaw].every(Number.isFinite));
});

test('the menu of the street: five kinds of cart and four buskers', () => {
  assert.equal(CARTS.length, 5); assert.equal(BUSKERS.length, 4); for (const c of CARTS) assert.ok(c.says.length > 0);
});
