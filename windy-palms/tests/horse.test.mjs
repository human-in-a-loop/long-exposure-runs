// Horses: getting on, galloping, jumping, getting off, falling, and standing where they were left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { GALLOP } from '../src/core/ride.js';
import { HORSES, Horses } from '../src/horses.js';
import { SkaterView, LOOKS } from '../src/skater/index.js';
import { B } from '../src/skater/rig.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN } from '../src/world/layout.js';
import { DARES } from '../src/dares.js';

const ground = (b, s = 300) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const block = (b, x0, x1, y1, z0, z1, y0 = 0) => b.box(x0, y0, z0, x1, y1, z1, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' });
const make = (f = ground, y = 0) => { const { w } = makeWorld(f), s = new Skater(w, { swims: true, steeds: [{ id: 'a', name: 'A', p: [1.5, y, 0], yaw: 0 }] }); s.reset([0, y, 0], 0); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { i.yaw = 0; f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); } ev.of = (t) => ev.filter((e) => e.type === t); return ev; };
const up = (s) => run(s, 0.5, (n, q, i) => { i.ride = n === 0; }), fwd = (n, q, i) => { i.my = 1; };

test('get on, gallop, get off beside the horse, and it stays there', () => {
  const s = make(), e = up(s); assert.equal(e.of('mount').length, 1); assert.equal(s.foot.horse.id, 'a'); const r = run(s, 5, fwd); assert.ok(Math.abs(s.speed - GALLOP) < 0.3, `gallops at ${s.speed}`); assert.ok(r.of('hoof').length > 20); assert.ok(s.p[2] > 40);
  run(s, 2, () => {}); assert.ok(s.speed < 0.1, 'stops when nobody asks for more'); const off = run(s, 0.3, (n, q, i) => { i.hop = n === 0; }); assert.equal(off.of('dismount').length, 1); assert.equal(s.mode, 'foot'); assert.ok(!s.foot.horse); const h = s.steeds[0], d = Math.hypot(s.p[0] - h.p[0], s.p[2] - h.p[2]); assert.ok(d > 0.6 && d < 2.5, `${d} m beside it`);
  const at = [...h.p]; run(s, 2, fwd); assert.deepEqual(h.p, at); run(s, 0.3, (n, q, i) => { i.hop = n === 0; }); assert.equal(s.mode, 'ground', 'and back on the board');
});
test('too far away is too far away', () => { const s = make(); s.steeds[0].p = [9, 0, 0]; assert.equal(up(s).of('mount').length, 0); assert.equal(s.steed, null); });
test('it jumps what a horse can jump, and stops for the rest', () => {
  for (const [h, ok] of [[0.4, true], [1.2, true], [1.8, true], [2.8, false]]) {
    const s = make((b) => { ground(b); block(b, -20, 20, h, 30, 60); }); up(s); let top = 0; const e = run(s, 5, (n, q, i) => { i.my = 1; i.jump = ok && q.p[2] > 24.5 && q.p[2] < 24.8; top = Math.max(top, q.p[1]); }); assert.equal(s.mode, 'foot'); assert.equal(s.p[2] > 32, ok, `${h} m: ${s.p}`); if (ok) assert.ok(top >= h); else assert.ok(e.of('whoa').length);
  }
});
test('a long drop throws the rider, not the horse', () => {
  const s = make((b) => { ground(b); block(b, -20, 20, 16, -10, 20); }, 16); up(s); const e = run(s, 6, fwd); assert.ok(e.of('bail').length); assert.equal(e.of('dismount').filter((q) => q.fell).length, 1); assert.ok(!s.foot?.horse); assert.ok(s.steeds[0].p.every(Number.isFinite)); assert.ok(s.steeds[0].p[2] > 15);
});
test('nobody goes through a horse, whether rolling or walking', () => {
  for (const walk of [false, true]) { const s = make(); s.steeds[0].p = [0.05, 0, 9]; if (!walk) s.reset([0, 0, 0], 0, 9); let near = 9; run(s, 2.5, (n, q, i) => { i.hop = walk && n === 0; i.my = walk ? 1 : 0; near = Math.min(near, Math.hypot(q.p[0] - 0.05, q.p[2] - 9)); }); assert.ok(near > 0.5, `${walk ? 'walking' : 'rolling'} ${near}`); assert.notEqual(s.mode, 'bail'); }
});
test('the rider sits in the saddle, whoever it is, with nothing but numbers', () => {
  for (const l of LOOKS) {
    const s = make(), view = new SkaterView({ actors: { add() {} } }, s.w, { look: l.id }), o = {}; s.reset([0, 0, 0], 0); s.steeds[0].p = [0, 0, 0]; run(s, 0.2, (n, q, i) => { i.hop = n === 0; }); let low = 9, high = 0; const i = emptyInput();
    for (let n = 0; n < 420; n++) { i.yaw = 0; i.my = n > 200 ? 1 : 0; i.ride = n === 0; s.step(STEP, i); s.drain(); if (n % 2) continue; s.snapshot(o); view.update(STEP * 2, o); const p = view.solver?.P; assert.ok(p.every(Number.isFinite)); if (n > 120) { const y = p[B.hips * 3 + 1]; low = Math.min(low, y); high = Math.max(high, y); } }
    assert.ok(s.foot.horse, l.id); assert.ok(low > 1.45 && high < 1.95, `${l.id}: hips from ${low.toFixed(2)} to ${high.toFixed(2)} m above the ground`);
  }
});
const d = await buildWorld({}), life = { r: { scene: { add() {} } } };
test('every horse stands on level ground in the open, and one can be ridden away from there', () => {
  const H = new Horses(d.world, life); assert.equal(H.list.length, HORSES.length); assert.equal(new Set(HORSES.map((h) => h.id)).size, HORSES.length); assert.ok(H.batch.tris < 3000, `${H.batch.tris} triangles each`);
  for (const h of H.list) {
    if (h.wild) h.tamed = true;      // the bucking is tried in wilds.test.mjs; this is about where they stand
    const s = new Skater(d.world, { swims: true, bounds: OCEAN, lifts: d.lifts, steeds: H.list }), b = H.beside(h); s.reset(b.p, b.yaw); assert.ok(Math.abs(s.p[1] - h.p[1]) < 0.6, `${h.id}: beside it at ${s.p[1]}, not ${h.p[1]}`); assert.ok(s.p[1] > d.world.waterAt(s.p[0], s.p[2])); run(s, 0.2, (n, q, i) => { i.hop = n === 0; }); const e = up(s); assert.equal(e.of('mount')[0]?.id, h.id, `${h.id} cannot be mounted`);
    let far = 0; for (const yaw of [0, 1.57, 3.14, -1.57]) { const from = [...s.p]; run(s, 1.6, (n, q, i) => { i.my = 1; i.yaw = yaw; if (q.mode === 'foot') far = Math.max(far, Math.hypot(q.p[0] - from[0], q.p[2] - from[2])); }); if (far > 6) break; } assert.ok(far > 6, `${h.id} is stuck: ${far}`); h.p = [...H.home.get(h.id).p];
  }
});
test('a horse that is left behind goes home', () => { const H = new Horses(d.world, life), h = H.list[0], home = [...h.p]; h.p = [h.p[0] + 30, h.p[1], h.p[2]]; H.stray({ p: [...h.p], mount: null }); assert.notDeepEqual(h.p, home, 'not while you are looking'); H.stray({ p: [h.p[0] + 400, 0, h.p[2]], mount: null }); assert.deepEqual([...h.p], home); });
test('the dare: 300 metres at a gallop', () => { const dare = DARES.find((q) => q.id === 'horse'), m = {}; let z = 0, n = 0, won = false; for (; n < 4000 && !won; n++) { z += 13 / 60; won = dare.tick(m, { mode: 'foot', mount: 'a', pace: 13, p: [0, 0, z] }); } assert.ok(won && z > 295 && z < 310, `after ${z} m`); });
