// The Gale Force: the track clears the hill, a lap starts and ends at the station, you can get off there or jump out
// half way, and an empty car rolls home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import '../src/packs/index.js';
import { RIDEKIT } from '../src/packs/registry.js';
import { LENGTH, STATION, at, idle } from '../src/packs/rides/coaster.js';
import { FEATS } from '../src/passport.js';

const { world } = await buildWorld({});

test('the whole track clears the hill and everything on it', () => {
  assert.ok(LENGTH > 900, `${LENGTH}`);
  let steepest = 0, lowest = 1e9, highest = -1e9;
  for (let u = 0; u < LENGTH; u += 2) {
    const q = at(u), [x, y, z] = q.p;
    steepest = Math.min(steepest, q.t[1]); lowest = Math.min(lowest, y); highest = Math.max(highest, y);
    assert.ok(!world.raycast(x, y + 6, z, 0, -1, 0, 6.3, {}), `ground at or over the rails ${u.toFixed(0)} m in (${x.toFixed(0)}, ${y.toFixed(1)}, ${z.toFixed(0)})`);
    for (const [side, lift] of [[0, 1.4], [0.9, 0.9], [-0.9, 0.9]]) {
      const p = [0, 1, 2].map((k) => q.p[k] + q.left[k] * side + q.up[k] * lift);
      assert.ok(!world.sphere(p[0], p[1], p[2], 0.6, {}), `the car would hit something ${u.toFixed(0)} m in (${p.map(Math.round)})`);
    }
  }
  assert.ok(steepest < -0.85 && highest - lowest > 150, `not much of a drop: ${steepest.toFixed(2)}, ${(highest - lowest).toFixed(0)} m`);
  assert.ok(lowest > -5, `under water at ${lowest}`);
});

const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) { if (f(n, s, i) === 'stop') break; s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; assert.ok([...s.p, ...s.v, ...s.f, ...s.up].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
const climbIn = () => {
  const spot = RIDEKIT.coaster.spots[0], h = { id: spot.id, name: spot.name, kind: 'coaster', p: spot.at.slice(0, 3), yaw: spot.at[3] * Math.PI / 180, anim: {} };
  const s = new Skater(world, { swims: true, steeds: [h] }), g = {};
  assert.ok(world.raycast(h.p[0], h.p[1] + 2, h.p[2] + 2.4, 0, -1, 0, 6, g), 'no ground beside the car');
  s.reset([h.p[0], g.y, h.p[2] + 2.4], h.yaw); run(s, 0.8, (n, q, i) => { i.ride = n === 1; });
  assert.equal(s.foot?.horse?.id, h.id, `could not climb in (${s.mode} at ${s.p.map((v) => v.toFixed(1))}, car at ${h.p})`);
  return { s, h, home: { p: [...h.p], yaw: h.yaw } };
};

test('a lap goes all the way round by itself and stops where it started', () => {
  const { s, h } = climbIn(); let top = 0, secs = 0, started = false;
  const ev = run(s, 150, (n, q) => {
    const o = q.foot; top = Math.max(top, o.run || 0); started ||= o.going; if (o.going) secs += STEP;
    if (started && !o.going) return 'stop';
  });
  assert.ok(started, 'never set off'); assert.equal(s.foot.laps, 1, `no full lap: ${s.foot.gone?.toFixed(0)} of ${LENGTH.toFixed(0)} m`);
  assert.equal(ev.of('bail').length, 0); assert.ok(top > 38 && top <= 52, `fastest ${top}`); assert.ok(FEATS.find((f) => f.id === 'big-drop').test({ kind: 'coaster', mount: h.id, speed: top, p: s.p }, { records: {} }), 'no stamp for the drop'); assert.ok(secs > 25 && secs < 90, `${secs.toFixed(0)} s round`);
  const home = at(STATION / 2); assert.ok(Math.hypot(s.p[0] - home.p[0], s.p[2] - home.p[2]) < 1, `stopped at ${s.p.map(Math.round)}`);
  run(s, 0.3); run(s, 1.5, (n, q, i) => { i.ride = n === 1; });
  assert.ok(!s.foot?.horse, 'still in the car'); assert.equal(ev.of('bail').length, 0); assert.ok(Math.abs(s.p[1] - home.p[1]) < 3, `got out at ${s.p[1]}`);
});

test('jumping out over the top drops you, and the empty car rolls back to the station', () => {
  const { s, h, home } = climbIn();
  run(s, 60, (n, q) => (q.foot?.going && q.p[1] > 165 ? 'stop' : undefined));
  assert.ok(s.p[1] > 165, `never got to the top: ${s.p[1]}`);
  run(s, 1, (n, q, i) => { i.ride = n === 1; });
  assert.ok(!s.foot?.horse, 'still in the car'); assert.ok(s.p[1] > 140, `put down at ${s.p[1]}`);
  for (let t = 0; t < 50; t += 1 / 30) idle(h, 1 / 30, home);
  assert.deepEqual(h.p, home.p); assert.equal(h.sky || 0, 0);
});

test('jumping out low over the sea ends in a swim, not a fall through anything', () => {
  const { s } = climbIn();
  run(s, 90, (n, q) => (q.foot?.going && q.p[1] < 0 ? 'stop' : undefined));
  assert.ok(s.p[1] < 1, `never got down to the water: ${s.p[1]}`);
  run(s, 1, (n, q, i) => { i.ride = n === 1; });
  const ev = run(s, 8);
  assert.ok(!s.foot?.horse, 'still in the car'); assert.ok(s.foot?.swim, `not swimming: ${s.mode} at ${s.p.map(Math.round)}`);
  assert.ok(s.p[1] > -9, `sank to ${s.p[1]}`);
});
