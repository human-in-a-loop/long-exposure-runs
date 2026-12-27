import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { PARTS } from '../src/world/parts.js';
import { Skater } from '../src/core/physics.js';
import { BOUNDS } from '../src/world/layout.js';
import { ride } from '../tools/bot.mjs';
import { DARES } from '../src/dares.js';
import { ISLES } from '../src/world/isle.js';

const d = await buildWorld({ strict: true });
/** The islands stand miles apart, so what matters is how much of them one look can take in: a quarter turn, out to the far plane. */
function worstView(chunks) {
  const far = chunks.map((c) => ({ x: (c.min[0] + c.max[0]) / 2, z: (c.min[2] + c.max[2]) / 2, r: Math.hypot(c.max[0] - c.min[0], c.max[2] - c.min[2]) / 2, n: c.idx.length / 3, detail: c.detail })).filter((c) => Math.hypot(c.x, c.z) > 900);
  let worst = 0;
  for (const [ex, ez] of [[0, 0], [-440, 230], [0, 450], ...ISLES.map((I) => [I.x, I.z])]) for (let k = 0; k < 24; k++) {
    const ux = Math.cos(k / 12 * Math.PI), uz = Math.sin(k / 12 * Math.PI); let sum = 0;
    for (const c of far) { const dx = c.x - ex, dz = c.z - ez, dist = Math.hypot(dx, dz); if (dist - c.r > 3200 || c.detail && dist > 170 + c.r) continue; if (dist > c.r && Math.acos(Math.max(-1, Math.min(1, (dx * ux + dz * uz) / dist))) > 0.95 + Math.asin(c.r / dist)) continue; sum += c.n; }
    worst = Math.max(worst, sum);
  }
  return worst;
}
test('every part of the city loads and stays inside the budget', () => {
  assert.equal(d.report.length, PARTS.length); for (const p of d.report) assert.ok(p.tris > 0, `${p.id} drew nothing`); let city = 0, isles = 0, afar = 0; for (const c of d.chunks) { const x = (c.min[0] + c.max[0]) / 2, z = (c.min[2] + c.max[2]) / 2; if (x * x + z * z > 900 * 900) { isles += c.idx.length / 3; if (!c.detail) afar += c.idx.length / 3; } else city += c.idx.length / 3; }
  assert.ok(city < 480000, `${city} triangles in the city`); assert.ok(isles < 300000, `${isles} triangles out on the islands`); const worst = worstView(d.chunks); assert.ok(worst < 150000, `${worst} island triangles in one view`); assert.ok(!d.b._atlas.full, 'sign atlas is full'); for (const c of d.chunks) for (const v of c.pos) if (!Number.isFinite(v)) assert.fail('NaN in the geometry');
});
test('start points are complete, unique and on the ground', () => {
  assert.ok(d.spawns.length >= 18); const h = {}; for (const k of ['id', 'name', 'order']) assert.equal(new Set(d.spawns.map((s) => s[k])).size, d.spawns.length, `duplicate ${k}`);
  for (const s of d.spawns) { assert.ok(s.desc, `${s.id} has no description`); assert.ok(d.world.raycast(s.p[0], s.p[1] + 1, s.p[2], 0, -1, 0, 3, h) && Math.abs(s.p[1] - h.y) < 0.35, `${s.id} is not on the ground`); }
});
test('from every start point you can push off for three seconds without falling', () => {
  for (const s of d.spawns.filter((q) => !q.isle)) { const sk = new Skater(d.world, { lifts: d.lifts, gaps: d.gaps, bounds: BOUNDS }); sk.reset([...s.p], s.yaw * Math.PI / 180, 0); const r = ride(sk, 3, (t, k, i) => { i.drive = 1; }); assert.equal(r.has('bail').length, 0, `${s.id}: ${r.has('bail')[0]?.why}`); assert.ok(r.maxV > 2.5, `${s.id} goes nowhere`); }
});
test('the flat city has no holes', () => {
  const h = {}; let n = 0, first; for (let x = -286; x < 287; x += 1.7) for (let z = -206; z < 287; z += 1.7) if (!d.world.raycast(x, 250, z, 0, -1, 0, 320, h) && d.world.waterAt(x, z) < -50) { n++; first ??= [x, z]; } assert.equal(n, 0, `${n} holes, first at ${first}`);
});
test('nothing blocks the way from the dam into the channel', () => {
  const h = {}; for (let z = 316; z <= 358; z += 3) for (const y of [-4.6, -3.5, -2]) assert.ok(!d.world.raycast(300, y, z, -1, 0, 0, 26, h), `something stands at ${h.x?.toFixed(1)}, ${y}, ${z}`);
});
test('every gap a dare asks for is really out there', () => { const names = new Set(d.gaps.map((g) => g.name)); for (const q of DARES) for (const n of q.gaps || []) assert.ok(names.has(n), `${q.id}: ${n}`); });
test('the corners of a triangle agree on the material, whichever one the graphics chip asks', () => {
  let odd = 0; for (const c of d.chunks) for (let i = 0; i < c.idx.length; i += 3) { const a = c.idx[i] * 4, b = c.idx[i + 2] * 4; if (c.mat[a] !== c.mat[b] || c.mat[a + 1] !== c.mat[b + 1]) odd++; } assert.ok(odd < 5, `${odd} triangles change material between their corners`);
});
