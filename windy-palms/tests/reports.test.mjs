// One test for every simulation problem the park builders ran into.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, ride, Skater } from '../tools/bot.mjs';
import { MAT, SURF } from '../src/world/materials.js';
import { emptyInput } from '../src/core/physics.js';
import { SkaterView } from '../src/skater/index.js';

const C = { mat: MAT.CONCRETE }, flat = (b, s = 200, y = 0, st = C) => b.quad([-s, y, s], [s, y, s], [s, y, -s], [-s, y, -s], st);
const go = (fn, p, yaw, speed, secs, plan = () => {}, opts) => { const { w } = makeWorld(fn), s = new Skater(w, opts); s.reset(p, yaw, speed); return ride(s, secs, plan); };

test('rolling fast over coarse bumps never drops a rider through the ground', () => {
  // long facets, so the wheels are often a few millimetres under the next one when it falls away
  const hump = (b) => { const n = 90, y = (i) => Math.sin(i * 0.55) * 0.55 + Math.sin(i * 0.23) * 0.8 - i * 0.55; for (let i = 0; i < n; i++) b.quad([-6, y(i + 1), (i + 1) * 2.2], [6, y(i + 1), (i + 1) * 2.2], [6, y(i), i * 2.2], [-6, y(i), i * 2.2], C); };
  let under = 0; const h = {}; for (let k = 0; k < 40; k++) { const { w } = makeWorld(hump), s = new Skater(w); s.reset([-2 + k * 0.1, 0.1, 1 + k * 0.05], (k % 7 - 3) * 0.01, 8 + k * 0.4); const r = ride(s, 6, () => {}, { stopOnBail: true, every: 0.02 }); for (const q of r.path) if (q.p[2] < 190 && Math.abs(q.p[0]) < 5.8 && w.raycast(q.p[0], q.p[1] + 40, q.p[2], 0, -1, 0, 80, h) && q.p[1] < h.y - 0.12) { under++; break; } } assert.equal(under, 0, `${under} of 40 riders went through`);
});
test('steering into a bend never turns less than letting the guide do it', () => {
  const ring = (b) => { flat(b); b.guide(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI; return [30 - Math.cos(a) * 30, 0, Math.sin(a) * 30]; }), { r: 6, k: 1 }); };
  const turned = (steer) => { const r = go(ring, [0, 0, 0], 0, 14, 1.2, (t, s, i) => { i.steer = steer; }); return Math.atan2(r.sk.f[0], r.sk.f[2]); }; const free = turned(0), into = turned(-0.6), away = turned(0.9);
  assert.ok(free > 0.35, `the guide alone turns ${free}`); assert.ok(into > free * 0.97, `steering in: ${into}, hands off: ${free}`); assert.ok(away < 0, `steering away must win: ${away}`);
});
test('airs out of a round bowl follow the coping round and land softly', () => {
  const R = 9, bowl = (b) => { b.bowl({ outline: Array.from({ length: 48 }, (_, i) => [Math.cos(-i / 48 * 6.28318) * R, Math.sin(-i / 48 * 6.28318) * R]), depth: 2.6, R: 2.6, style: C }); };
  const { w } = makeWorld(bowl); let hard = 0, out = 0, n = 0; for (const sp of [8, 10, 12]) for (const lean of [0.35, 0.6, 0.85]) { const s = new Skater(w); s.reset([R - 3.2, -2.5, 0], Math.PI / 2 - lean, sp); const r = ride(s, 2.6, () => {}, { stopOnBail: true, every: 0.05 }), l = r.has('land').find((e) => e.vert); if (!l) continue; n++; if (l.speed > 7.5) hard++; const q = r.path.find((k) => k.t > l.t + 0.05); if (q && Math.hypot(q.p[0], q.p[2]) > R + 0.1) out++; }
  assert.ok(n >= 5, `only ${n} vert airs`); assert.equal(hard, 0, `${hard} of ${n} hard landings`); assert.equal(out, 0);
});
test('sand is slow but never a trap', () => {
  const r = go((b) => flat(b, 200, 0, { mat: MAT.SAND, surf: SURF.SAND }), [0, 0, 0], 0, 0, 8, (t, s, i) => { i.drive = 1; }); assert.ok(r.sk.p[2] > 11 && r.sk.speed > 1.6 && r.sk.speed < 4.5, `${r.sk.p[2].toFixed(1)} m in 8 s, ${r.sk.speed.toFixed(1)} m/s`);
  const f = go((b) => flat(b, 200, 0, { mat: MAT.SAND, surf: SURF.SAND }), [0, 0, 0], 0, 9, 3); assert.ok(f.sk.p[2] < 16, `sand should stop a fast rider: ${f.sk.p[2]}`);
});
test('a slam above water ends in the water', () => {
  const { w } = makeWorld((b) => { b.quad([-5, 0, 10], [5, 0, 10], [5, 0, -20], [-5, 0, -20], C); b.box(-5, 0, 7.6, 5, 0.5, 10, C); }); w.waters = [{ x0: -50, x1: 50, z0: -50, z1: 50, y: -6 }];      // a low wall at the end of a deck, water below
  const s = new Skater(w), body = new SkaterView({ actors: { add() {} } }, w, {}), v = s.snapshot({}), inp = emptyInput(); s.reset([0, 0, -12], 0, 12); let slam = 0, wet = 0, t = 0;
  for (let i = 0; i < 6 * 60; i++) { for (let k = 0; k < 2; k++) s.step(1 / 120, inp); s.snapshot(v); t += 1 / 60; for (const e of s.drain()) { if (e.type === 'bail') slam ||= t; body.event(e, v); } body.update(1 / 60, v); if (body.wet) wet ||= t; }
  assert.ok(slam > 0, 'should hit the wall'); assert.ok(wet > slam && wet - slam < 3.5, `body reached the water ${wet - slam} s after the slam`); assert.ok(Math.abs(body.focus[1] + 6) < 1);
});
test('nobody gets glued to a slope while rolling backwards', () => {
  const slope = (b) => b.quad([-20, -16, 40], [20, -16, 40], [20, 16, -40], [-20, 16, -40], C); for (const yaw of [0, Math.PI, 0.3, 2.9]) for (const v of [-3, -1, 0]) { const r = go(slope, [0, 0.1, 0], yaw, v, 4); assert.ok(r.sk.p[1] < -3, `yaw ${yaw} from ${v} m/s: still at height ${r.sk.p[1].toFixed(2)}`); }
});
test('fences cannot be ridden like a wall', () => {
  const r = go((b) => { flat(b); b.at(0, 0, 10, 0, () => b.quarter({ w: 30, R: 3, h: 2.9, deck: 0, style: C })); b.quad([-15, 2.9, 13], [-15, 9, 13], [15, 9, 13], [15, 2.9, 13], { ...C, surf: SURF.NORIDE }); }, [0, 0, 0], 0.5, 11, 3); const up = r.path.filter((q) => q.m === 'ground' && q.p[1] > 3.3); assert.equal(up.length, 0, `rode the fence for ${up.length} samples`);
});
test('kicker lips do not stop fast riders', () => { for (const v of [6, 12, 18, 26]) for (const yaw of [0, 0.12]) { const r = go((b) => { flat(b); b.at(0, 0, 6, 0, () => b.kicker({ w: 5, h: 1.2, angle: 30, style: C })); }, [0, 0, 0], yaw, v, 0.9); assert.equal(r.has('bail').filter((e) => e.why === 'wall').length + r.has('wall').length, 0, `at ${v} m/s`); } });
test('a guide on the channel floor leaves the bridge above alone', () => {
  const r = go((b) => { flat(b); b.quad([-60, 6, 60], [60, 6, 60], [60, 6, -60], [-60, 6, -60], C); b.guide([[-60, 0, 8], [60, 0, 8]], { r: 12, k: 1 }); }, [0, 6.1, 0], 0.9, 9, 1.5); assert.ok(Math.abs(Math.atan2(r.sk.f[0], r.sk.f[2]) - 0.9) < 0.02, 'pulled off line');
});
