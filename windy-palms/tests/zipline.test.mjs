// Ziplines: every cable clears the real city, a ride goes from the roof to the ground and sets you down, you can let go
// half way, and the trolley winds itself back up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import '../src/packs/index.js';
import { RIDEKIT } from '../src/packs/registry.js';
import { LINES, HANG, idle } from '../src/packs/rides/zipline.js';

const { world } = await buildWorld({});
const down = (x, y, z, reach = 30) => { const h = {}; return world.raycast(x, y, z, 0, -1, 0, reach, h) ? h.y : null; };

test('each cable starts on a roof, ends on the ground and hits nothing in between', () => {
  assert.equal(LINES.length, 4);
  for (const L of LINES) {
    assert.ok(Math.abs(down(L.from[0], L.from[1] + 2, L.from[2]) - L.from[1]) < 0.4, `${L.id} has no roof under its top`);
    assert.ok(Math.abs(down(L.to[0], L.to[1] + 3, L.to[2]) - L.to[1]) < 0.5, `${L.id} has no ground at its end`);
    assert.ok(L.len > 250 && L.fall > 0.25, `${L.id} is not long and steep: ${L.len}, ${L.fall}`);
    const sx = -L.u[2], sz = L.u[0], w = Math.hypot(sx, sz);
    for (const under of [0, 1, 2, 2.6]) for (const side of [-0.7, 0, 0.7]) {
      const o = [L.A[0] + sx / w * side + L.u[0] * 3, L.A[1] - under + L.u[1] * 3, L.A[2] + sz / w * side + L.u[2] * 3];
      assert.ok(!world.raycast(o[0], o[1], o[2], L.u[0], L.u[1], L.u[2], L.len - 9, {}), `${L.id} hits something ${under} m under the cable`);
    }
  }
});

const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) { if (f(n, s, i) === 'stop') break; s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; assert.ok([...s.p, ...s.v, ...s.f].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
const grab = (L) => {
  const spot = RIDEKIT.zip.spots.find((q) => q.id === L.id), h = { id: L.id, name: L.name, kind: 'zip', p: spot.at.slice(0, 3), yaw: spot.at[3] * Math.PI / 180, anim: {} };
  const s = new Skater(world, { swims: true, steeds: [h] });
  s.reset([L.from[0], L.from[1], L.from[2]], h.yaw); run(s, 0.6, (n, q, i) => { i.ride = n === 1; });
  assert.equal(s.foot?.horse?.id, L.id, `${L.id}: could not get on (${s.mode} at ${s.p.map(Math.round)})`);
  return { s, h };
};

test('hands off, every line takes you all the way down and sets you on the ground at the end', () => {
  for (const L of LINES) {
    const { s } = grab(L); let top = 0, off = null;
    const ev = run(s, 60, (n, q) => { top = Math.max(top, q.foot?.run || 0); if (!q.foot) { off = [...q.p]; return 'stop'; } });
    assert.ok(off, `${L.id}: still on it after a minute`); assert.ok(Math.hypot(off[0] - L.to[0], off[2] - L.to[2]) < 8, `${L.id}: let go at ${off.map(Math.round)}`);
    assert.ok(top > 25 && top <= 44, `${L.id}: fastest ${top}`);
    const after = run(s, 4); assert.equal(after.of('bail').length, 0, `${L.id}: fell over at the bottom`);
    assert.ok(Math.abs(s.p[1] - L.to[1]) < 3, `${L.id}: came to rest at ${s.p[1]}`);
  }
});

test('braking stops you in mid air, a tap lets go there, and the trolley winds back up', () => {
  const L = LINES[0], { s, h } = grab(L), home = { p: [...h.p], yaw: h.yaw };
  run(s, 6, (n, q, i) => { i.my = 1; });
  run(s, 6, (n, q, i) => { i.my = -1; });
  assert.ok(s.foot && s.foot.run < 0.5 && s.foot.u > 40, `run ${s.foot?.run}`); assert.ok(s.foot.alt > 20);
  run(s, 1, (n, q, i) => { i.jump = n === 2; });
  assert.ok(!s.foot, 'still hanging on'); assert.ok(h.anim.u > 40);
  for (let t = 0; t < 20; t += 1 / 30) idle(h, 1 / 30, home);
  assert.deepEqual(h.p, home.p); assert.equal(h.sky || 0, 0);
});
