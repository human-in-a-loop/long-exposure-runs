// The giant snail climbs walls, and the pogo stick rewards keeping the beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import '../src/packs/index.js';
import { RIDEKIT } from '../src/packs/registry.js';
import { HOPS } from '../src/packs/rides/pogo.js';

const yard = (b) => {
  b.quad([-200, 0, 200], [200, 0, 200], [200, 0, -200], [-200, 0, -200], { mat: MAT.CONCRETE });
  b.box(-8, 0, 12, 8, 20, 20, { c: 0x888888, mat: MAT.CONCRETE, solid: true });
};
const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) { if (f(n, s, i) === 'stop') break; s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; assert.ok([...s.p, ...s.v, ...s.f].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
function make(kind) {
  const { w } = makeWorld(yard), h = { id: 'a', name: 'A', kind, p: [0, 0, 2.5], yaw: 0 }, s = new Skater(w, { swims: true, steeds: [h], bounds: [-200, -200, 200, 200] });
  s.reset([0, 0, 0], 0); run(s, 0.4, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.id, 'a', 'got on'); return { s, h };
}

test('the snail glides into a wall, walks up it and over the top', () => {
  assert.ok(RIDEKIT.snail && RIDEKIT.snail.spots.length >= 2);
  const { s } = make('snail'); let high = 0, up = null;
  run(s, 14, (n, q, i) => { i.my = 1; high = Math.max(high, q.p[1]); if (q.p[1] > 19.5 && !q.foot.wall && q.foot.air === 0) { up = [...q.p]; return 'stop'; } });
  assert.ok(up && up[2] > 12 && up[2] < 20 && Math.abs(up[1] - 20) < 0.3, `on the roof? ${up} (highest ${high.toFixed(1)})`);
});

test('it comes back down when pulled, and lets go when tapped', () => {
  const { s } = make('snail'); run(s, 14, (n, q, i) => { i.my = 1; if (q.foot.wall && q.p[1] > 9) return 'stop'; }); assert.ok(s.foot.wall && s.p[1] > 9, 'climbing');
  assert.ok(Math.abs(s.p[2] - 11.7) < 0.5, `off the wall ${s.p[2]}`);
  run(s, 3, (n, q, i) => { i.my = -1; if (!q.foot.wall && q.p[1] < 0.1) return 'stop'; }); assert.ok(!s.foot.wall && s.p[1] < 0.1, `down ${s.p[1]}`);
  run(s, 14, (n, q, i) => { i.my = 1; if (q.foot.wall && q.p[1] > 9) return 'stop'; });
  run(s, 0.1, (n, q, i) => { i.my = 0; i.jump = n === 0; }); assert.ok(!s.foot.wall, 'still on'); run(s, 3, (n, q, i) => { i.my = 0; }); assert.ok(s.p[1] < 0.1 && s.foot.air === 0, `fell to ${s.p[1]}`);
});

test('the pogo stick hops by itself, climbs when tapped on the beat and settles when not', () => {
  assert.ok(RIDEKIT.pogo);
  const { s } = make('pogo'); let peak = 0;
  run(s, 4, (n, q) => { peak = Math.max(peak, q.p[1]); }); assert.ok(peak > 0.6 && peak < 1.6, `by itself ${peak}`); assert.equal(s.foot.level, 0);
  const ev = run(s, 9, (n, q, i) => { i.jump = q.foot.air === 0; }); assert.equal(s.foot.level, HOPS.length - 1); assert.ok(ev.of('boing').length >= 5);
  peak = 0; run(s, 3, (n, q, i) => { i.jump = q.foot.air === 0; peak = Math.max(peak, q.p[1]); }); assert.ok(peak > 11, `high hop ${peak}`);
  run(s, 30); assert.equal(s.foot.level, 0, 'did not settle');
});

test('every add-on ride can be got onto from where the game puts you (up to 3.4 m out)', () => {
  for (const [kind, K] of Object.entries(RIDEKIT)) if (!K.summon) assert.ok(K.form.reach >= 3.5, `${kind} only reaches ${K.form.reach}`);
});
