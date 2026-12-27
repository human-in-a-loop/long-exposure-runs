// Sky rails: every one can be ridden from the top to the bottom without hitting anything, and ends somewhere soft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { SkyRails, SKYRAILS } from '../src/skyrails.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';

const d = await buildWorld({ strict: true });
const S = new SkyRails(d.world, null, d.b.edges);
const hit = {}, under = (x, z) => (d.world.raycast(x, 900, z, 0, -1, 0, 960, hit) ? hit.y : -40);

test('three rails, each a smooth run downhill clear of everything', () => {
  assert.equal(S.rails.length, SKYRAILS.length);
  for (const r of S.rails) {
    const P = r.pts; let len = 0;
    assert.ok(S.edge(r), r.id);
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); len += l;
      assert.ok(b[1] <= a[1] + 1e-6, `${r.id} climbs at ${i}`);
      assert.ok(l < 9, `${r.id}: a gap of ${l.toFixed(1)} m at ${i}`);
      if (len > 20) assert.ok(under(b[0], b[2]) < b[1] - 1, `${r.id} runs into something ${under(b[0], b[2]).toFixed(0)} under ${b.map((v) => v.toFixed(0))}`);
    }
    for (let i = 2; i < P.length; i++) { const u = P[i - 1].map((v, k) => v - P[i - 2][k]), w = P[i].map((v, k) => v - P[i - 1][k]), c = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.hypot(...u) / Math.hypot(...w); assert.ok(c > 0.8, `${r.id} kinks at ${i}: ${c.toFixed(2)}`); }
    console.log(`  ${r.id}: ${len.toFixed(0)} m, ${P[0][1].toFixed(0)} m down to ${P.at(-1)[1].toFixed(0)} m`);
    assert.ok(len > 500);
  }
});

for (const def of SKYRAILS)
  test(`${def.name}: ride it from the top to the splash`, () => {
    const r = S.rails.find((q) => q.id === def.id), sk = new Skater(d.world, { lifts: d.lifts, gaps: d.gaps, bounds: OCEAN, swims: true }), inp = emptyInput(); S.armed = true;
    sk.reset([r.pts[0][0], r.pts[0][1] - 0.45, r.pts[0][2]], r.yaw, 0);
    sk.step(STEP, inp); sk.drain();
    assert.equal(S.step(sk), r, 'the ring takes you');
    const events = sk.drain().map((e) => e.type); assert.ok(events.includes('grindOn') && events.includes('skyrail'), events.join());
    let t = 0, top = 0, off = null; const end = r.pts.at(-1);
    while (t < 120) {
      sk.step(STEP, inp); t += STEP; top = Math.max(top, sk.speed);
      for (const e of sk.drain()) { if (e.type === 'bail') assert.fail(`slammed: ${e.why} at ${sk.p.map((v) => v.toFixed(0))} after ${t.toFixed(1)} s`); if (e.type === 'grindOff') off ||= { p: [...sk.p], t }; }
      if (off) break;
    }
    assert.ok(off, `it has an end: still ${sk.mode} at ${sk.p.map((v) => v.toFixed(0))}, ${sk.speed.toFixed(1)} m/s after ${t.toFixed(0)} s`);
    console.log(`  ${def.id}: ${off.t.toFixed(0)} s, up to ${(top * 2.237).toFixed(0)} mph, off at ${off.p.map((v) => v.toFixed(0))}`);
    assert.ok(Math.hypot(off.p[0] - end[0], off.p[2] - end[2]) < 25, `fell short: off at ${off.p.map((v) => v.toFixed(0))} after ${off.t.toFixed(0)} s, end ${end.map((v) => v.toFixed(0))}`);
    assert.ok(top > 14 && top < 75, `speed ${top}`);
    for (let i = 0; i < 600 && sk.p[1] > WATER_Y + 1; i++) sk.step(STEP, inp);
    assert.ok(sk.p[1] < WATER_Y + 8, 'down by the water');
  });

test('a rebuild of the grind lines in mid ride changes nothing underfoot', () => {
  const r = S.rails[0], sk = new Skater(d.world, { bounds: OCEAN, swims: true }), inp = emptyInput(); S.armed = true;
  sk.reset([r.pts[0][0], r.pts[0][1] - 0.45, r.pts[0][2]], r.yaw, 0); sk.step(STEP, inp); S.step(sk);
  for (let i = 0; i < 600; i++) sk.step(STEP, inp);
  d.world.setEdges([...d.b.edges, { kind: 'rail', closed: false, pts: [[0, 1, 0], [0, 1, 9]] }]);
  for (let i = 0; i < 600; i++) sk.step(STEP, inp);
  assert.equal(sk.mode, 'grind'); assert.ok(S.edge(r));
});

test('rails leave a skater who is not in the ring alone', () => {
  const sk = new Skater(d.world, {}), inp = emptyInput(); sk.reset([0, 0.3, 0], 0, 0); sk.step(STEP, inp);
  assert.equal(S.step(sk), null);
});
