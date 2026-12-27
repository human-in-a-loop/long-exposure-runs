// Three troubles: bowling pins that can be knocked over, a piñata that bursts, and snowmen that can be skated through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, emptyInput, STEP } from '../src/core/physics.js';
import { Chaos } from '../src/chaos.js';
import { TROUBLES } from '../src/packs/registry.js';
import '../src/packs/index.js';

const d = await buildWorld({ strict: true }), w = d.world;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const start = (id, p = [200, 0.1, -60], seed = 11) => {
  const s = new Skater(w, { lifts: d.lifts, gaps: d.gaps, swims: true, bounds: d.box }); s.reset(p, 0, 0);
  const C = new Chaos(w, { bounds: d.box, whales: { on: false }, rand: dice(seed) }); C.on = false;
  const herds = new Map(), said = [], sounds = [];
  C.ctx = { herd: (key) => { let h = herds.get(key); if (!h) herds.set(key, h = { at: [], n: 0, set(i, x, y, z) { this.at[i] = [x, y, z]; }, flush(n) { this.n = n; } }); return h; }, add: (o) => o, cleared: (e) => { for (const [k, h] of herds) if (k.startsWith(`${e}:`)) h.n = 0; }, toast: (t) => said.push(t), sound: (t) => sounds.push(t), shake: () => {}, game: {} };
  assert.ok(C.start(id), id);
  return { s, C, herds, said, sounds, e: C.get(id) };
};
const play = (g, secs, each) => { const i = emptyInput(); for (let t = 0; t < secs && g.C.has(g.e.id); t += 1 / 60) { each?.(t); for (let k = 0; k < 2; k++) g.s.step(STEP, i); g.C.update(1 / 60, g.s, 0); } };

test('each one is offered, runs its course and leaves nothing drawn', () => {
  for (const id of ['bowling', 'pinata', 'snow']) {
    assert.ok(TROUBLES[id].button); const g = start(id); play(g, TROUBLES[id].secs + 1);
    assert.ok(!g.C.has(id), id); for (const [k, h] of g.herds) assert.equal(h.n, 0, k);
  }
});

test('skating into the pins knocks them over, and all of them is a strike', () => {
  const g = start('bowling'); play(g, 0.1); const e = g.e; assert.ok(e.pins.length >= 6, `${e.pins.length} pins`);
  const q = e.pins[0]; g.s.reset([q.x, q.y, q.z - 0.6], 0, 8); play(g, 0.1); assert.ok(q.down, 'the first pin stayed up');
  for (const pin of e.pins) if (!pin.down) { g.s.reset([pin.x, pin.y, pin.z - 0.6], 0, 8); g.C.update(1 / 60, g.s, 0); }
  play(g, 4); assert.ok(g.said.some((t) => /STRIKE/.test(t)), g.said.join('|'));
});

test('the ball knocks you down if you stand in its way', () => {
  const g = start('bowling'); let bailed = false; play(g, 8, () => { if (g.s.mode === 'bail') bailed = true; }); assert.ok(bailed, 'it went round you');
});

test('three whacks burst the piñata and the sweets can be picked up', () => {
  const g = start('pinata'); play(g, 2.5); const e = g.e, at = e.at;
  for (let k = 0; k < 3; k++) { g.s.reset([at[0], at[1], at[2]], 0, 0); g.s.p[1] = at[1] + 2.4; e.cool = 0; g.C.update(1 / 60, g.s, 0); play(g, 0.3); }
  assert.equal(e.hits, 3, g.said.join('|')); assert.ok(e.candy?.length > 30);
  g.s.reset([at[0] + 40, at[1], at[2]], 0, 0); play(g, 2); const before = e.got, q = e.candy.find((c) => !c.got); assert.ok(q, 'no sweets lying about'); g.s.reset([q.x, q.y, q.z], 0, 0); g.C.update(1 / 60, g.s, 0); assert.ok(e.got > before);
});

test('snowmen pop up, throw, and fall to a skater', () => {
  const g = start('snow'); play(g, 4); const e = g.e; assert.ok(e.men.length >= 2, `${e.men.length} snowmen`); assert.ok(e.hits + e.balls.length + e.puffs.length > 0, 'no snowballs');
  g.s.guard = 0; const q = e.men[0]; g.s.reset([q.x, q.y, q.z - 0.7], 0, 7); g.C.update(1 / 60, g.s, 0); assert.ok(e.downs >= 1);
});

test('lava: patches appear, never under their feet, and touching one sends them up', () => {
  const g = start('lava'); play(g, 3); const e = g.e; assert.ok(e.list.length >= 8, `${e.list.length} patches`);
  const q = e.list[0]; g.s.guard = 0; g.s.reset([q.x, q.y + 0.02, q.z], 0, 0); e.cool = 0; g.C.update(1 / 60, g.s, 0); assert.equal(e.hits, 1, g.said.join('|')); assert.ok(g.s.v[1] > 5, `${g.s.v[1]}`);
  play(g, 30); assert.ok(!g.C.has('lava')); assert.ok(g.said.some((t) => /floor cools/.test(t)), g.said.join('|'));
});

test('the goose chases, honks them over, and gives up', () => {
  const g = start('goose'); play(g, 0.1); const e = g.e, d0 = Math.hypot(e.g.x - g.s.p[0], e.g.z - g.s.p[2]); g.s.guard = 0; let bailed = false;
  play(g, 8, () => { if (g.s.mode === 'bail') bailed = true; }); assert.ok(bailed && e.hits >= 1, `from ${d0.toFixed(1)} m, hits ${e.hits}`);
  play(g, 30); assert.ok(!g.C.has('goose'));
});
