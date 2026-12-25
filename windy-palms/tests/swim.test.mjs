// Water: getting in, staying up, getting along, getting out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { DEPTH, SWIM } from '../src/core/swim.js';
import { buildWorld } from '../src/world/index.js';
import { BOUNDS } from '../src/world/layout.js';
import { SkaterView, LOOKS } from '../src/skater/index.js';
import { B } from '../src/skater/rig.js';
import { DARES } from '../src/dares.js';
import { SHORES } from '../src/world/shores.js';

const d = await buildWorld({}), w = d.world, mk = (p, yaw, v = 0) => { const s = new Skater(w, { swims: true, bounds: BOUNDS, lifts: d.lifts }); s.reset(p, yaw, v); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } ev.of = (t) => ev.filter((e) => e.type === t); return ev; };
const put = (x, z) => { const s = mk([x, 0, z], 0); s.p = [x, w.waterAt(x, z) - 0.2, z]; s.v = [0, -1, 0]; return s; };

test('every shortcut to the water leads into it within seconds', () => {
  for (const q of SHORES) { const s = mk(q.slice(0, 3), q[3] * Math.PI / 180), i = emptyInput(); assert.ok(s.p[1] > w.waterAt(q[0], q[2]), `${q} starts under water`); assert.ok(w.raycast(q[0], s.p[1] + 0.5, q[2], 0, -1, 0, 1.2, {}), `${q} hangs in the air`); let t = 0; for (; t < 6 && !s.foot?.swim; t += STEP) { i.hop = t === 0; i.my = 1; i.yaw = q[3] * Math.PI / 180; s.step(STEP, i); s.drain(); } assert.ok(s.foot?.swim, `${q}: still dry at ${s.p}`); }
});
test('walk down the beach and swim', () => {
  const s = mk([-371, -5.7, 200], 0), e = run(s, 9, (n, q, i) => { i.hop = n === 0; i.my = 1; i.yaw = -Math.PI / 2; }); assert.ok(s.foot.swim); assert.ok(e.of('stroke').length > 3); assert.ok(Math.abs(s.speed - SWIM) < 0.5, `${s.speed} m/s`); assert.ok(Math.abs(s.p[1] - (w.waterAt(s.p[0], s.p[2]) - DEPTH)) < 0.35);
  run(s, 3, () => {}); assert.ok(s.speed < 0.3 && s.foot.swim, 'floats in place');
});
test('rolling, falling or jumping into the river is a swim, not a slam', () => {
  const s = mk([-100, -4.4, -26], 0, 7), e = run(s, 4, () => {}); assert.equal(e.of('dive').length, 1); assert.ok(e.of('dive')[0].board); assert.equal(e.of('bail').length + e.of('splash').length, 0); assert.ok(s.foot?.swim);
});
test('most of the river bank and all of the beach can be climbed', () => {
  const out = (x, z, yaw) => { const s = put(x, z), i = emptyInput(); let ok = false; for (let n = 0; n < 20 / STEP && !ok; n++) { i.my = 1; i.yaw = yaw; i.jump = !!s.foot?.swim && n % 90 === 0; s.step(STEP, i); s.drain(); ok = !!s.foot && !s.foot.swim && !s.foot.climb && s.p[1] > w.waterAt(s.p[0], s.p[2]) + 0.1; } return ok; };
  let bank = 0, shore = 0; for (let k = 0; k < 20; k++) { bank += out(-290 + k * 24, 0, k % 2 ? 0 : Math.PI); if (k < 10) shore += out(-385, -190 + k * 44, Math.PI / 2); } assert.ok(bank >= 11, `river ${bank} of 20`); assert.ok(shore >= 8, `beach ${shore} of 10`);
});
test('the round button brings anybody back to land and board', () => { const s = put(-60, 0); run(s, 1, () => {}); assert.ok(s.foot.swim); run(s, 0.3, (n, q, i) => { i.hop = n === 0; }); assert.notEqual(s.mode, 'foot'); assert.ok(s.p[1] > w.waterAt(s.p[0], s.p[2])); });
test('head above water and chest near it, for everybody, still or swimming', () => {
  for (const l of LOOKS) { const s = put(-420, 0), view = new SkaterView({ actors: { add() {} } }, w, { look: l.id }), o = {}, i = emptyInput(); let still = 9, crawl = 9, legs = -9;
    for (let n = 0; n < 960; n++) { i.yaw = 0; i.my = n > 480 ? 1 : 0; s.step(STEP, i); s.drain(); if (n % 2) continue; s.snapshot(o); view.update(STEP * 2, o); const p = view.solver.P, wy = w.waterAt(s.p[0], s.p[2]) - s.p[1], y = p[B.head * 3 + 1] - wy; assert.ok(p.every(Number.isFinite)); if (n > 300 && n < 480) { still = Math.min(still, y); legs = Math.max(legs, p[B.footL * 3 + 1] - wy); } if (n > 700) crawl = Math.min(crawl, y); }
    assert.ok(still > 0.02 && crawl > -0.05, `${l.id}: head ${still.toFixed(2)} and ${crawl.toFixed(2)} m above the water`); assert.ok(legs < -0.5, `${l.id}: feet at ${legs.toFixed(2)}`); }
});
test('the dare: in on one bank, out on the other', () => {
  const dare = DARES.find((q) => q.id === 'swim'), m = {}, dive = (z) => ({ type: 'dive', p: [50, -6, z] }), out = (z) => ({ type: 'swimOut', p: [50, -4, z] });
  assert.ok(!dare.event(m, dive(20))); assert.ok(!dare.event(m, out(21)), 'same side'); dare.event(m, dive(20)); assert.ok(dare.event(m, out(-21))); assert.ok(!dare.event(m, out(-21)), 'once per swim');
});
