import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { OCEAN } from '../src/world/layout.js';
import { suits } from '../src/rides.js';
import { TOP } from '../src/core/jet.js';

const d = await buildWorld(), w = d.world;
const run = (s, seconds, drive = () => {}) => { const inp = emptyInput(); let fastest = 0; const events = []; for (let t = 0; t < seconds; t += STEP) { inp.mx = inp.my = inp.lift = 0; inp.jump = inp.ride = inp.hop = false; drive(inp, t); s.step(STEP, inp); events.push(...s.drain()); fastest = Math.max(fastest, Math.hypot(s.v[0], s.v[2])); } return { events, fastest }; };

test('there is a rocket suit on every roof, and it flies at two hundred miles an hour', () => {
  const list = suits(d.pads).map((r) => ({ ...r, p: r.at.slice(0, 3), yaw: r.at[3] * Math.PI / 180 }));
  assert.equal(list.length, d.pads.length);
  const pad = d.pads[0], h = list[0];
  const s = new Skater(w, { swims: true, bounds: OCEAN, steeds: list }); s.reset([h.p[0], pad.p[1], h.p[2] + 1.6], Math.PI, 0);
  run(s, 0.2, (i, t) => { i.hop = t === 0; }); run(s, 0.3, (i, t) => { i.ride = t === 0; });
  assert.equal(s.foot?.horse?.kind, 'jet', 'put it on');
  run(s, 3, (i) => { i.lift = 1; }); assert.ok(s.p[1] > pad.p[1] + 30, `only got to ${s.p[1] - pad.p[1]} m above the roof`);
  const out = run(s, 6, (i) => { i.my = 1; });
  assert.ok(out.fastest > TOP - 3 && out.fastest < TOP + 3, `${out.fastest} m/s`); assert.ok(TOP * 2.23694 > 199);
  assert.ok(Number.isFinite(s.p[0] + s.p[1] + s.p[2]));
  run(s, 0.3, (i, t) => { i.ride = t === 0; }); assert.ok(!s.foot?.horse, 'let go of it in mid air');
});

const gearRig = async (pad) => {
  const { Gear } = await import('../src/core/gear.js'), { ISLES } = await import('../src/world/isle.js');
  const gear = new Gear(d.pads, ISLES), s = new Skater(w, { swims: true, bounds: OCEAN, lifts: d.lifts }), R = gear.list[pad];
  const go = (seconds, drive = () => {}) => { const inp = emptyInput(), events = []; for (let t = 0; t < seconds; t += STEP) { inp.mx = inp.my = inp.lift = 0; inp.jump = inp.ride = inp.hop = false; drive(inp, t); s.step(STEP, inp); gear.step(STEP, s); events.push(...s.drain()); } return events; };
  const stand = (q) => { s.reset([q[0], q[1], q[2]], 0, 0); go(0.1, (i, t) => { i.hop = t === 0; }); };
  return { gear, s, R, go, stand, ISLES };
};

test('every roof cannon puts you over its island, and the chute gets you down', async () => {
  for (let i = 0; i < d.pads.length; i++) {
    const { s, R, go, stand } = await gearRig(i); stand(R.cannon);
    const fired = go(1.2); assert.ok(fired.some((e) => e.type === 'cannon'), `${R.name}: nothing fired`);
    let arrived = null; for (let t = 0; t < 45 && !arrived; t += 0.5) { const ev = go(0.5); assert.ok(!ev.some((e) => e.type === 'bail'), `${R.name} to ${R.aim.name}: flew into something`); arrived = ev.find((e) => e.type === 'arrived'); }
    assert.ok(arrived, `${R.name}: never got to ${R.aim.name}, at ${s.p.map(Math.round)}`);
    assert.ok(Math.hypot(s.p[0] - R.aim.x, s.p[2] - R.aim.z) < R.aim.r, `${R.aim.name} missed`); assert.ok(arrived.alt > 60, `only ${arrived.alt} m up on arrival`);
    go(0.2, (i2, t) => { i2.ride = t === 0; }); assert.ok(s.chute, 'the chute opens');
  }
});
test('bounce boots jump high and a fall off the roof only bounces', async () => {
  const { s, R, go, stand } = await gearRig(1); stand(R.boots); assert.ok(s.boots > 80, 'boots on');
  const y0 = s.p[1]; let top = y0; go(0.1, (i, t) => { i.jump = t === 0; }); for (let t = 0; t < 1.5; t += 0.05) { go(0.05); top = Math.max(top, s.p[1]); }
  assert.ok(top - y0 > 5, `jumped ${top - y0} m`);
  s.boots = 60; s.p[1] = 40; s.p[0] = -260; s.p[2] = -139; s.foot.air = 1e-3; s.v[1] = 0;            // drop onto the city from forty metres up
  const ev = go(8); assert.ok(ev.some((e) => e.type === 'boing'), 'bounced'); assert.ok(!ev.some((e) => e.type === 'bail'), 'never slammed'); assert.equal(s.mode, 'foot');
});
test('the box on the roof puts on a show', async () => {
  const { R, go, stand } = await gearRig(0); stand(R.box); const ev = go(14); assert.ok(ev.filter((e) => e.type === 'skyburst').length > 15);
});
