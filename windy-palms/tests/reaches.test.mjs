import test from 'node:test';
import assert from 'node:assert/strict';
import { REACHES, reachAt, reachOf, reachCatch, reachX, gateX, stall, REACH_GLSL } from '../src/world/reaches.js';
import { SLOTS, seafood } from '../src/world/shoals.js';
import { Builder } from '../src/world/kit.js';
import { CollisionWorld } from '../src/core/collision.js';
import { walkSegment, stretch, SEGMENTS } from '../src/world/boardwalk.js';
import { WALK, MILE, CRATER } from '../src/world/farsea.js';
import { KINDS } from '../src/life/fish.js';
import { inkWidth, ink } from '../src/life/letters.js';
import { ZONES, zoneAt } from '../src/core/zones.js';
import { rng } from '../src/core/math.js';

test('seven stretches of seafood cover all twenty miles, each its own', () => {
  assert.equal(REACHES.length, 7);
  assert.equal(REACHES[0].from, 0); assert.equal(REACHES.at(-1).to, WALK.miles);
  for (let i = 1; i < REACHES.length; i++) assert.equal(REACHES[i].from, REACHES[i - 1].to);
  for (const key of ['name', 'chart', 'sub']) assert.equal(new Set(REACHES.map((R) => R[key])).size, 7, key);
  assert.equal(new Set(REACHES.map((R) => R.water.join())).size, 7, 'no two stretches the same colour');
  assert.equal(new Set(REACHES.map((R) => R.things.join())).size, 7, 'no two stretches built alike');
  for (let m = 0.01; m < 20; m += 0.37) assert.equal(reachOf(m), REACHES.find((R) => m >= R.from && m < R.to));
  assert.match(REACH_GLSL, /vec4 reachTint\(vec2 p\)/);
});

test('each stretch has its own seafood on the line', () => {
  const seen = new Map();
  for (const R of REACHES) {
    assert.ok(R.catches.length >= 5, R.id);
    for (const [name, a, b, odds, kind] of R.catches) {
      assert.ok(a > 0 && b > a && odds > 0, name); if (kind) assert.ok(KINDS[kind], `${name} has nothing to show for it: ${kind}`);
      seen.set(name, (seen.get(name) || 0) + 1);
    }
    const q = rng(7), got = new Set(); for (let i = 0; i < 400; i++) { const c = reachCatch(R, q); assert.ok(c.kg > 0 && c.say && c.reach === R.name); got.add(c.name); }
    assert.equal(got.size, R.catches.length, `${R.name}: everything on its list can bite`);
    for (const k of R.fish) assert.ok(KINDS[k], `${R.id}: no such fish as ${k}`);
  }
  assert.ok([...seen.values()].every((n) => n === 1), 'no catch turns up in two stretches');
});

test('the stretch you are in is called out, and only out along the walk', () => {
  for (const R of REACHES) {
    const x = reachX((R.from + R.to) / 2);
    assert.equal(reachAt(x, WALK.z), R); const z = zoneAt(x, WALK.z, WALK.y); assert.equal(z.id, `reach-${R.id}`); assert.equal(z.name, R.name); assert.ok(ZONES[z.id]);
  }
  assert.equal(reachAt(-200, WALK.z), null); assert.equal(zoneAt(-200, WALK.z, 0).id, 'city');
  assert.equal(reachAt(reachX(5), WALK.z + 400), null);
  assert.equal(zoneAt(reachX(5), WALK.z, -200), null, 'deep under it is not the walk');
});

test('every gate has a name the letters can spell, and every shack is off the planks', () => {
  for (const R of REACHES) {
    const name = R.name.toUpperCase(); let dots = 0; ink(name, () => dots++); assert.ok(dots >= name.replace(/ /g, '').length * 3 && inkWidth(name) > 20, name);
    for (const ch of name) if (ch !== ' ') { let n = 0; ink(ch, () => n++); assert.ok(n, `no letter ${ch}`); }
    assert.ok(Math.abs(stall(R).z - WALK.z) - 3.5 >= WALK.half - 0.01, `${R.id} shack is on the deck`);
    assert.ok(gateX(R) <= WALK.x0 - 100 && gateX(R) > WALK.x1);
  }
});

test('the scenery keeps off the planks, the beach and the crater', () => {
  assert.ok(SLOTS.length > 500);
  for (const s of SLOTS) {
    assert.ok(Math.abs(s.z - WALK.z) > WALK.half + 6, `${s.thing} at ${s.x | 0} crowds the walk`);
    assert.ok(s.x < -520 && s.x > WALK.x1);
  }
  const at = (id) => SLOTS.filter((s) => s.thing === id).map((s) => reachOf((WALK.x0 - s.x) / MILE).id);
  assert.ok(at('kelp').every((r) => r === 'urchins')); assert.ok(at('pen').every((r) => r === 'tuna')); assert.ok(at('floe').every((r) => r === 'crab'));
  assert.ok(SLOTS.filter((s) => ['bar', 'clambed', 'reef', 'rocks', 'spire', 'pinkbar'].includes(s.thing)).every((s) => s.x > CRATER.x + CRATER.outer), 'nothing stands in the crater');
});

test('nothing built for a stretch blocks the walk itself', () => {
  const picks = new Set([0, SEGMENTS - 1]); for (const R of REACHES) { for (const at of [gateX(R), stall(R).x, reachX((R.from + R.to) / 2)]) picks.add(Math.floor((WALK.x0 - at) / WALK.seg)); }
  for (const k of picks) {
    const b = new Builder(), [xa, xb] = stretch(k); seafood(b, xa, xb);
    const col = b.collision();                                        // solid triangles only
    for (let t = 0; t < col.surf.length; t++) {
      const v = [0, 1, 2].map((n) => col.idx[t * 3 + n] * 3).map((i) => [col.pos[i], col.pos[i + 1], col.pos[i + 2]]), mid = [0, 1, 2].map((n) => (v[0][n] + v[1][n] + v[2][n]) / 3);
      assert.ok(Math.abs(mid[2] - WALK.z) > 3.6 || mid[1] < WALK.y - 0.01 || mid[1] > WALK.y + 3.9, `stretch ${k}: something solid on the walk at x ${mid[0] | 0}, y ${mid[1].toFixed(2)}, z ${mid[2].toFixed(2)}`);
    }
    const all = new Builder(); walkSegment(all, k); assert.ok(all.chunks(400, 400).reduce((a, c) => a + c.idx.length / 3, 0) < 16000, `stretch ${k} is too heavy`);
  }
});

test('the planks can be walked from end to end of a gate and past a shack', () => {
  for (const R of REACHES) {
    for (const x of [gateX(R), stall(R).x]) {
      const b = new Builder(), k = Math.floor((WALK.x0 - x) / WALK.seg); walkSegment(b, k);
      const w = new CollisionWorld().setGeometry(b.collision()), hit = {};
      for (let dx = -8; dx <= 8; dx += 1) assert.ok(w.raycast(x + dx + 0.13, WALK.y + 2, WALK.z + 0.11, 0, -1, 0, 4, hit) && Math.abs(hit.y - WALK.y) < 0.05, `${R.id} at ${(x + dx) | 0}: the deck is not clear`);
      for (const dz of [-2.5, 0, 2.5]) assert.ok(!w.raycast(x + 9, WALK.y + 0.9, WALK.z + dz, -1, 0, 0, 18, hit), `${R.id}: something across the planks`);
    }
  }
});
