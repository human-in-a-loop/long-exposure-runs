// The rides the game is about. A newcomer who only holds "push" must get all of each one, on their feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater } from '../src/core/physics.js';
import { BOUNDS } from '../src/world/layout.js';
import { ride } from '../tools/bot.mjs';

const d = await buildWorld({ strict: true });
/** secs: how long the ride lasts. drop: metres down, top: m/s, gaps: named gaps cleared on the way, loop: upside down with wheels on. */
const RIDES = {
  dome: { name: 'The Serpent', secs: 50, drop: 95, top: 20 },
  bigshoulders: { name: 'Big Shoulders', secs: 9, drop: 50, top: 28, gaps: ['Over Halsted'] },
  spillway: { name: 'The Spillway', secs: 12, drop: 45, top: 30 },
  gravity: { name: 'Gravity Ave', secs: 15, drop: 80, top: 28, gaps: ['Second Thoughts', 'Third Degree', 'Last Chance'] },
  rooftops: { name: 'The Elevator Shaft', secs: 9, drop: 40, top: 28, gaps: ['Lost Your Floor'] },
  nowhere: { name: 'The Nowhere Ramp', secs: 9, drop: 24, top: 20, gaps: ['Exit Only'] },
  deepdish: { name: 'Deep Dish', secs: 9, drop: 15, top: 18 },
  loop: { name: 'Loop-de-Loop', secs: 9, drop: 20, top: 20, loop: true },
};
for (const [id, want] of Object.entries(RIDES)) test(`${want.name}: hold push and hang on`, () => {
  const s = d.spawns.find((q) => q.id === id), sk = new Skater(d.world, { lifts: d.lifts, gaps: d.gaps, bounds: BOUNDS }); sk.reset([...s.p], s.yaw * Math.PI / 180, 0); let over = false;
  const r = ride(sk, want.secs, (t, k, i) => { i.drive = 1; i.steer = 0; if (k.mode === 'ground' && k.up[1] < -0.75) over = true; }, { stopOnBail: true });
  assert.deepEqual(r.has('bail').map((e) => `${e.why} after ${e.t} s at ${e.p.map((v) => v.toFixed(0))}`), []); assert.equal(r.has('lost').length, 0);
  assert.ok(s.p[1] - r.minY >= want.drop, `dropped ${(s.p[1] - r.minY).toFixed(0)} m of ${want.drop}`); assert.ok(r.maxV >= want.top, `top speed ${r.maxV.toFixed(1)} of ${want.top} m/s`);
  for (const g of want.gaps || []) assert.ok(r.has('gap').some((e) => e.name === g), `missed the gap "${g}", got ${r.has('gap').map((e) => e.name)}`); if (want.loop) assert.ok(over, 'never went over the top of a loop');
});
