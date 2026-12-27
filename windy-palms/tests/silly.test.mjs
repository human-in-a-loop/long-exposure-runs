// The two silly ways to get about: shot from a cannon, and running about inside a bubble.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { RANGE } from '../src/packs/rides/cannon.js';
import '../src/packs/rides/bubble.js';

const ground = (b, s = 1500) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
function make(kind, f = ground, wet = false) {
  const { w } = makeWorld(f); if (wet) w.waters.push({ x0: -890, x1: 890, z0: -890, z1: 890, y: -6 });
  const at = wet ? -6.3 : 0, h = { id: 'a', name: 'A', kind, p: [0, at, 2.5], yaw: 0 }, s = new Skater(w, { swims: true, steeds: [h], bounds: [-1500, -1500, 1500, 1500] });
  s.reset([0, wet ? -7.2 : 0, 0], 0); if (wet) { s.mode = 'foot'; s.foot = { air: 0, jumped: false, phase: 0, skid: 0, climb: null, press: 0, t: 0, tap: 0, swim: 1, wy: -6, burst: 0, dive: 0 }; }
  return { s, h };
}
const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; assert.ok([...s.p, ...s.v, ...s.f].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
const get = (s) => { run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.id, 'a', 'got in'); };

test('a cannon aims, takes a longer or shorter distance, and fires you with a chute', () => {
  const { s, h } = make('cannon'); get(s);
  run(s, 1, (n, q, i) => { i.mx = 1; }); assert.ok(Math.abs(s.foot.yaw) > 0.8, 'did not turn');
  run(s, 1, (n, q, i) => { i.mx = -1; i.my = 1; }); assert.ok(Math.abs(s.foot.yaw) < 0.2 && s.foot.range > 900, `${s.foot.yaw} ${s.foot.range}`);
  run(s, 3, (n, q, i) => { i.mx = 0; i.my = 1; }); assert.equal(s.foot.range, RANGE[1]);
  run(s, 4, (n, q, i) => { i.my = -1; }); assert.equal(s.foot.range, RANGE[0]);
  const before = [...h.p], ev = run(s, 0.1, (n, q, i) => { i.jump = n === 0; });
  assert.equal(ev.of('cannon').length, 1, 'no bang'); assert.ok(!s.foot, 'still in the barrel'); assert.ok(Math.hypot(h.p[0] - before[0], h.p[2] - before[2]) < 0.5, 'the cannon went too');
  assert.equal(s.mode, 'air'); assert.ok(s.high && s.shot && s.v[1] > 15, `${s.high} ${s.v[1]}`);
});

test('it puts you where it was pointed, near or far', () => {
  for (const range of [60, 400, 1200]) {
    const { s } = make('cannon'); get(s); run(s, 0.8); s.foot.range = range; const x0 = s.p[0], z0 = s.p[2];
    run(s, 0.05, (n, q, i) => { i.jump = n === 0; });
    let hit = null; run(s, 30, () => { if (!hit && s.p[1] <= 0.6 && s.v[1] <= 0) hit = [s.p[0], s.p[2]]; });
    const went = hit ? Math.hypot(hit[0] - x0, hit[1] - z0) : 0; assert.ok(went > range * 0.85 && went < range * 1.2 + 25, `aimed ${range}, went ${went.toFixed(0)}`);
  }
});

test('the chute can be pulled on the way down', () => {
  const { s } = make('cannon'); get(s); run(s, 0.8); s.foot.range = 500; run(s, 0.05, (n, q, i) => { i.jump = n === 0; });
  const ev = run(s, 8, (n, q, i) => { i.ride = n > 600 && n % 60 === 0; }); assert.ok(s.chute || ev.of('chute').length, 'no chute');
});

test('the bubble rolls, turns, hops, bounces off walls and floats', () => {
  const { s } = make('bubble', (b) => { ground(b); b.box(-20, 0, 40, 20, 6, 42, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' }); }); get(s);
  const z0 = s.p[2]; run(s, 2, (n, q, i) => { i.my = 1; }); assert.ok(s.p[2] - z0 > 8, `only ${s.p[2] - z0}`);
  let back = false; run(s, 4, (n, q, i) => { i.my = 1; if (s.v[2] < -2) back = true; }); assert.ok(back, 'did not come back off the wall'); assert.ok(s.p[2] < 40.5, `through the wall: ${s.p[2]}`);
  run(s, 2); let top = 0; run(s, 1.5, (n, q, i) => { i.jump = n === 0; top = Math.max(top, s.p[1]); }); assert.ok(top > 1.4, `hop ${top}`);
  const before = s.foot.yaw; run(s, 0.6, (n, q, i) => { i.mx = 1; }); assert.ok(Math.abs(s.foot.yaw - before) > 0.6);
});

test('the bubble rolls faster down a slope than you can run it up', () => {
  const slope = (b) => { b.quad([-60, 0, 0], [60, 0, 0], [60, 30, -100], [-60, 30, -100], { mat: MAT.CONCRETE }); b.quad([-500, 0, 500], [500, 0, 500], [500, 0, 0], [-500, 0, 0], { mat: MAT.CONCRETE }); };
  const { w } = makeWorld(slope); const h = { id: 'a', name: 'A', kind: 'bubble', p: [0, 26.25, -87.5], yaw: 0 }, s = new Skater(w, { swims: true, steeds: [h], bounds: [-500, -500, 500, 500] });
  s.reset([0, 27, -90], 0); get(s); let fastest = 0; run(s, 5, () => { fastest = Math.max(fastest, Math.hypot(s.v[0], s.v[2])); }); assert.ok(fastest > 15, `${fastest}`);
});

test('on the sea it floats', () => {
  const { s } = make('bubble', (b) => b.quad([-900, -60, 900], [900, -60, 900], [900, -60, -900], [-900, -60, -900], { mat: MAT.CONCRETE }), true); get(s);
  run(s, 3, (n, q, i) => { i.my = 1; }); assert.ok(s.p[1] > -6.8 && s.p[1] < -5.4, `${s.p[1]}`); assert.ok(s.p[2] > 6, `did not roll: ${s.p[2]}`);
});
