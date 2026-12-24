import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, ride, flickAt, Skater } from '../tools/bot.mjs';
import { Drops, DROPS } from '../src/world/drops.js';
import { MAT } from '../src/world/materials.js';

const ground = (b, s = 100) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const slope = (b) => b.quad([-50, -10, 50], [50, -10, 50], [50, 10, -50], [-50, 10, -50], { mat: MAT.CONCRETE });
const setup = (fn) => { const { b, w } = makeWorld(fn); return { w, d: new Drops(w, b.edges, () => () => {}) }; };

test('every pocket ramp can be put down on flat ground in any direction and taken away again', () => {
  for (const D of DROPS) for (const yaw of [0, 1.1, 3, -2]) { const { w, d } = setup(ground); assert.ok(d.put(D.id, [3, 0, 4], yaw), D.id); assert.equal(w.extra.length, 1); d.clear(); assert.equal(w.extra.length, 0); assert.equal(w.edges.length, 0); }
});
test('ramps lie flush on a slope', () => {
  const { w, d } = setup(slope); for (const yaw of [0, Math.PI, 1.57]) { d.clear(); assert.ok(d.put('kicker', [0, 0, 0], yaw), `yaw ${yaw}`); const h = {}, x = Math.sin(yaw) * 5.05, z = Math.cos(yaw) * 5.05; assert.ok(w.raycast(x, 9, z, 0, -1, 0, 30, h)); assert.ok(Math.abs(h.y + z * 0.2) < 0.06, `lip ${h.y} vs ground ${-z * 0.2}`); }
});
test('no ramp is placed inside a wall or over a step', () => {
  const { d } = setup((b) => { ground(b); b.box(-5, 0, 6, 5, 3, 8, { mat: MAT.CONCRETE }); b.box(18, 0, 6, 30, 0.6, 20, { mat: MAT.CONCRETE }); });
  assert.equal(d.put('kicker', [0, 0, 0], 0), null); assert.equal(d.put('big', [24, 0, 0], 0, 5), null);
});
test('a dropped kicker launches and a dropped rail grinds', () => {
  const a = setup(ground); a.d.put('big', [0, 0, 0], 0); const s = new Skater(a.w); s.reset([0, 0, 0], 0, 9); const r = ride(s, 3, () => {}); assert.ok(r.maxY > 2, `height ${r.maxY}`); assert.equal(r.has('bail').length, 0);
  const g = setup(ground); g.d.put('rail', [0.1, 0, 0], 0, 6); const k = new Skater(g.w); k.reset([0, 0, 0], 0, 8); const q = ride(k, 3, (t, sk, i) => flickAt(t, i, 0.42)); assert.equal(q.has('grindOn').length, 1); assert.ok(q.has('grindOff')[0].dist > 3);
});
