import test from 'node:test';
import assert from 'node:assert/strict';
import { Dares, DARES } from '../src/dares.js';
import { RIBBONS, PLOTS, BOUNDS } from '../src/world/layout.js';
import { buildWorld } from '../src/world/index.js';
import { emptyInput } from '../src/core/physics.js';
import { Skater, STEP } from '../tools/bot.mjs';

const at = (p, o = {}) => ({ p, mode: 'ground', speed: 5, ...o });
const landing = (o) => ({ type: 'land', spin: 0, height: 0, tricks: [], grabs: [], sw: false, ...o });
test('ids are unique and every dare can be judged', () => { assert.equal(new Set(DARES.map((d) => d.id)).size, DARES.length); for (const d of DARES) { assert.ok(d.event || d.tick, d.id); assert.ok(d.text && d.place); } });
test('a clean run needs both ends and no fall between them', () => {
  const d = new Dares({}), l = RIBBONS.serpent.pts, plaza = PLOTS.serpentPlaza, end = at([(plaza.x0 + plaza.x1) / 2, 0, (plaza.z0 + plaza.z1) / 2]);
  assert.equal(d.tick(end).length, 0); d.tick(at(l[8])); d.event({ type: 'bail', impact: 3 }, end); assert.equal(d.tick(end).length, 0);
  d.tick(at(l[8])); const won = d.tick(end); assert.deepEqual(won.map((e) => e.id), ['serpent']); assert.equal(won[0].left, DARES.length - 1); assert.ok(d.list.find((x) => x.id === 'serpent').done); assert.equal(d.tick(end).length, 0);
});
test('laps count both ways round and forget when you leave', () => {
  const p = PLOTS.glazed, x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2, go = (d, turns, dir) => { let won = []; for (let i = 0; i <= turns * 40; i++) won.push(...d.tick(at([x + Math.cos(i / 40 * 6.2832 * dir) * 20, 4, z + Math.sin(i / 40 * 6.2832 * dir) * 20]))); return won; };
  assert.equal(go(new Dares({}), 1.8, 1).length, 0); assert.equal(go(new Dares({}), 2.1, -1)[0].id, 'donut'); const d = new Dares({}); go(d, 1.5, 1); d.tick(at([x + 60, 0, z])); assert.equal(go(d, 1.5, 1).length, 0);
});
test('named gaps: any one of them, or a whole chain without a fall', () => {
  const d = new Dares({}), v = at([0, 0, 0]), hit = (name) => d.event({ type: 'gap', name }, v).map((x) => x.id); assert.deepEqual(hit('Long Walk, Short Pier'), ['pier']); assert.deepEqual(hit('Halsted to Go'), ['halsted']); assert.deepEqual(hit('Over Halsted'), []);
  const all = DARES.find((q) => q.id === 'gravity').gaps; hit(all[0]); hit(all[1]); d.event({ type: 'bail', impact: 4 }, v); assert.deepEqual(hit(all[2]), []); assert.deepEqual(hit(all[0]), []); assert.deepEqual(hit(all[1]), ['gravity']);
});
test('a loop counts once the wheels have stayed on all the way round', () => {
  const p = PLOTS.loop, c = [(p.x0 + p.x1) / 2, 3, (p.z0 + p.z1) / 2], go = (list) => { const d = new Dares({}); let won = []; for (const q of list) won.push(...(q.type ? d.event(q, at(c)) : d.tick(at(c, { up: [0, q[0], 0], mode: q[1] || 'ground' })))); return won.map((e) => e.id); };
  assert.deepEqual(go([[1], [0], [-0.9], [0], [0.99]]), ['loop']); assert.deepEqual(go([[1], [0.2], [-0.4], [0.2], [1]]), []); assert.deepEqual(go([[1], [-0.9], { type: 'launch' }, [0, 'air'], [1]]), []); assert.deepEqual(go([[1], [-0.9], { type: 'bail', impact: 5 }, [1]]), []);
});
test('holding on to a car counts from 100 m', () => { const d = new Dares({}); assert.deepEqual(d.tick(at([0, 0, 0], { mode: 'ground', tow: 1, towD: 90 })), []); assert.deepEqual(d.tick(at([0, 0, 0], { mode: 'ground', tow: 1, towD: 101 })).map((e) => e.id), ['skitch']); });
test('landings and combos', () => {
  const d = new Dares({}), v = at([0, 0, 0]), ids = (e, w = v) => d.event(e, w).map((x) => x.id); assert.deepEqual(ids(landing({ spin: 540 })), []); assert.deepEqual(ids(landing({ spin: -720 })), ['spin']); assert.deepEqual(ids(landing({ height: 11 })), ['air']);
  assert.deepEqual(ids(landing({ sw: true, tricks: [{ name: 'Kickflip' }] })), ['switch']); assert.deepEqual(ids({ type: 'bank', value: 20000 }), ['combo']); assert.deepEqual(ids({ type: 'splash' }), []);
});
test('progress survives a save and can be reset', () => { const done = { spin: 1 }, d = new Dares(done); assert.equal(d.left, DARES.length - 1); d.reset(); assert.deepEqual(done, {}); assert.equal(d.left, DARES.length); });
test('the bus dare wants a bus', () => { const d = new Dares({}), off = (kind, dist) => d.event({ type: 'towOff', kind, dist }, at([0, 0, 0])).map((x) => x.id); assert.deepEqual(off('taxi', 400), []); assert.deepEqual(off('bus', 200), []); assert.deepEqual(off('bus', 260), ['bus']); });

const city = await buildWorld({}), start = (d) => (typeof d.at === 'string' ? city.spawns.find((s) => s.id === d.at) : { p: d.at, yaw: d.at[3], speed: d.at[4] });
test('every dare starts on solid ground and names gaps that exist', () => {
  const names = new Set(city.gaps.map((g) => g.name)), h = {};
  for (const d of DARES) {
    for (const g of d.gaps || []) assert.ok(names.has(g), `${d.id}: no gap called ${g}`); if (!d.at) continue; const s = start(d); assert.ok(s, `${d.id}: no start point ${d.at}`);
    assert.ok(city.world.raycast(s.p[0], s.p[1] + 0.5, s.p[2], 0, -1, 0, 1.5, h) && h.ny > 0.9 && Math.abs(h.y - s.p[1]) < 0.3, `${d.id} starts in mid-air`); const a = s.yaw * Math.PI / 180; assert.ok(!city.world.raycast(s.p[0], s.p[1] + 0.6, s.p[2], Math.sin(a), 0, Math.cos(a), 3, h), `${d.id} starts at a wall`);
  }
});
test('from where the menu puts you, these need nothing but pushing', () => {
  for (const id of ['serpent', 'gravity', 'letters', 'spillway', 'monsoon', 'nowhere', 'halsted', 'loop', 'crust', 'donut', 'dogs', 'shaft', 'slide', 'bridge', 'drink', 'pier', 'valet', 'cob']) {
    const D = DARES.find((q) => q.id === id), s = start(D), sk = new Skater(city.world, { lifts: city.lifts, gaps: city.gaps, bounds: BOUNDS }), d = new Dares({}, [D]), inp = emptyInput(), v = {}; sk.reset([...s.p], s.yaw * Math.PI / 180, s.speed || 0); inp.drive = 1; let won = false;
    for (let i = 0; i < 48 / STEP && !won; i++) { sk.step(STEP, inp); sk.snapshot(v); for (const e of sk.drain()) won ||= d.event(e, v).length > 0; if (i % 30 === 0) won ||= d.tick(v).length > 0; } assert.ok(won, `${id} was not done`);
  }
});
