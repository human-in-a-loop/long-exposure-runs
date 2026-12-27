// Gate runs: every gate can be got to, and the clock starts, counts and stops when it should.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { WATER_Y } from '../src/world/layout.js';
import { Races, COURSES, BY, kindOf } from '../src/races.js';
import { STEP } from '../src/core/physics.js';

const d = await buildWorld({ strict: true });
const R = new Races(d.world, null);
const hit = {}, clear = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); return !d.world.raycast(a[0], a[1], a[2], dx / l, dy / l, dz / l, l, hit) ? null : [a[0] + dx / l * hit.t, a[1] + dy / l * hit.t, a[2] + dz / l * hit.t]; };
const floor = (x, z, from) => (d.world.raycast(x, from, z, 0, -1, 0, 260, hit) ? hit.y : -200);
const course = (id) => R.courses.find((c) => c.id === id);

test('courses are laid out, with sensible gates and times', () => {
  assert.equal(R.courses.length, COURSES.length);
  for (const c of R.courses) {
    assert.ok(c.gates.length > 5, c.id); assert.ok(c.gold < c.silver); assert.ok(BY[c.by], c.by);
    let len = 0; for (let i = 1; i < c.gates.length; i++) { const l = Math.hypot(...c.gates[i].map((v, k) => v - c.gates[i - 1][k])); len += l; assert.ok(l > c.r * 2 && l < 420, `${c.id}: ${l.toFixed(0)} m between gates ${i - 1} and ${i}`); }
    console.log(`  ${c.id}: ${c.gates.length} gates, ${len.toFixed(0)} m, gold ${c.gold} s is ${(len / c.gold).toFixed(1)} m/s`);
  }
});

for (const id of ['loop', 'cabbie'])
  test(`${id}: the gates are on open road, with nothing solid between one and the next`, () => {
    const c = course(id);
    for (let i = 0; i < c.gates.length; i++) assert.ok(Math.abs(floor(c.gates[i][0], c.gates[i][2], 5.5)) < 0.6, `gate ${i} stands on ${floor(c.gates[i][0], c.gates[i][2], 5.5).toFixed(2)}`);
    for (let i = 1; i < c.gates.length; i++) { const a = [c.gates[i - 1][0], 1.1, c.gates[i - 1][2]], b = [c.gates[i][0], 1.1, c.gates[i][2]], h = clear(a, b); assert.ok(!h, `${id}: something at ${h?.map((v) => v.toFixed(1))} between gates ${i - 1} and ${i}`); }
  });

test('the harbour course is over deep open water', () => {
  const c = course('harbour');
  for (const g of c.gates) assert.ok(floor(g[0], g[2], 40) < WATER_Y - 3, `shallow or land at ${g}: ${floor(g[0], g[2], 40).toFixed(1)}`);
  for (let i = 1; i < c.gates.length; i++) for (let k = 0; k <= 20; k++) { const x = c.gates[i - 1][0] + (c.gates[i][0] - c.gates[i - 1][0]) * k / 20, z = c.gates[i - 1][2] + (c.gates[i][2] - c.gates[i - 1][2]) * k / 20; assert.ok(floor(x, z, 40) < WATER_Y - 2, `aground near ${x.toFixed(0)}, ${z.toFixed(0)}`); }
});

test('the sky course is open air from The Stack to the lake', () => {
  const c = course('sky');
  for (let i = 1; i < c.gates.length; i++) { const h = clear(c.gates[i - 1], c.gates[i]); assert.ok(!h, `something at ${h?.map((v) => v.toFixed(0))} between gates ${i - 1} and ${i}`); }
  for (const g of c.gates.slice(0, -1)) assert.ok(floor(g[0], g[2], g[1]) < g[1] - c.r, `gate ${g} is in something`);
});

test('the reef gates are under water and off the coral', () => {
  const c = course('reef');
  for (const g of c.gates) { assert.ok(g[1] + c.r * 0.5 < WATER_Y, `out of the water: ${g}`); assert.ok(floor(g[0], g[2], WATER_Y - 0.5) < g[1] - 2.5, `in the coral at ${g}: floor ${floor(g[0], g[2], WATER_Y - 0.5).toFixed(1)}`); }
  for (let i = 1; i < c.gates.length; i++) { const h = clear(c.gates[i - 1], c.gates[i]); assert.ok(!h, `coral at ${h?.map((v) => v.toFixed(0))} between gates ${i - 1} and ${i}`); }
});

const board = (p) => ({ p: [...p], mode: 'ground', foot: null });
const at = (c, i) => [c.gates[i][0], c.by === 'board' ? c.gates[i][1] - c.r * 0.62 : c.gates[i][1], c.gates[i][2]];
/** Walk the skater on to p a metre at a time, so that nothing looks like a teleport. */
function go(sk, p, secs = 1) {
  const from = [...sk.p], n = Math.max(1, Math.ceil(Math.hypot(...p.map((v, k) => v - from[k])) / 1)), out = [];
  for (let i = 1; i <= n; i++) { sk.p = from.map((v, k) => v + (p[k] - v) * i / n); out.push(...R.step(sk, secs / n)); }
  return out;
}

test('a run starts in the ring, counts the gates and ends with a time and a medal', () => {
  const c = course('loop'), sk = board([-230, 0, -120]); R.run = null; R.last = null; R.inStart.clear();
  assert.deepEqual(go(sk, at(c, 0)).map((e) => e.type), ['race-start']);
  const seen = [];
  for (let i = 1; i < c.gates.length; i++) seen.push(...go(sk, at(c, i), 8).map((e) => e.type));
  assert.equal(seen.filter((t) => t === 'race-gate').length, c.gates.length - 2); assert.equal(seen.at(-1), 'race-done'); assert.equal(R.run, null);
});

test('finishing on top of the start does not start another run until you leave', () => {
  const c = course('loop'), sk = board([-230, 0, -120]); R.run = null; R.last = null; R.inStart.clear();
  go(sk, at(c, 0)); for (let i = 1; i < c.gates.length; i++) go(sk, at(c, i), 8);
  for (let i = 0; i < 200; i++) assert.equal(R.step(sk, STEP).length, 0);
  go(sk, [-240, 0, -120]); assert.deepEqual(go(sk, at(c, 0)).map((e) => e.type), ['race-start']);
});

test('the wrong way of getting about does not count, and a jump across the map ends a run', () => {
  const c = course('harbour'), sk = board([-520, -6, 280]); R.run = null; R.last = null; R.inStart.clear();
  const first = go(sk, [c.gates[0][0], -6, c.gates[0][2]]); assert.equal(first[0].type, 'race-kind'); assert.equal(R.run, null);
  sk.foot = { horse: { kind: 'boat' } }; assert.equal(R.step(sk, STEP)[0].type, 'race-start'); assert.equal(kindOf(sk), 'boat');
  sk.p = [0, 0, 0]; assert.equal(R.step(sk, STEP)[0].type, 'race-off'); assert.equal(R.run, null);
});

test('every start is on the map', () => {
  const s = R.spawns(); assert.equal(s.length, COURSES.length);
  for (const q of s) { assert.ok(q.p.every(Number.isFinite), q.id); assert.ok(Number.isFinite(q.yaw)); assert.ok(q.name.startsWith('Gate run')); }
  for (const q of s) if (q.id !== 'race-reef') assert.ok(Math.abs(floor(q.p[0], q.p[2], q.p[1] + 0.6) - q.p[1]) < 0.3, `${q.id} is put down in the air at ${q.p}: ${floor(q.p[0], q.p[2], q.p[1] + 0.6).toFixed(2)}`);
  for (const c of R.courses) if (c.by !== 'swim') assert.ok(Math.hypot(s.find((q) => q.id === `race-${c.id}`).p[0] - c.gates[0][0], s.find((q) => q.id === `race-${c.id}`).p[2] - c.gates[0][2]) < 110, `${c.id}: a long way from its start`);
});
