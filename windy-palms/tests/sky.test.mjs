// Up high and out of the sky: the tall towers and their helipads, jumping off them, the hang gliders, and the weather, which is whales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, emptyInput, STEP } from '../src/core/physics.js';
import { TALL } from '../src/world/buildings/towers.js';
import { gliders } from '../src/rides.js';
import { Whales, MOST, MANY, CRATERS, FIRST } from '../src/whales.js';
import { makeWorld } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';

const d = await buildWorld({}), w = d.world;
const down = (x, z, from = 2400) => { const h = {}; return w.raycast(x, from, z, 0, -1, 0, from + 100, h) ? h.y : -1e9; };
const skater = (steeds) => new Skater(w, { lifts: d.lifts, gaps: d.gaps, swims: true, bounds: d.box, steeds });
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { if (f?.(i, n * STEP, s) === false) break; s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; } ev.of = (t) => ev.filter((e) => e.type === t); return ev; };
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('the towers stand as tall as real ones, and each has a flat, solid helipad with a lift to it from the street', () => {
  const tops = d.pads.map((q) => q.p[1]); assert.equal(TALL, 3); assert.equal(d.pads.length, 5); assert.ok(Math.max(...tops) > 440 && Math.max(...tops) < 560, `${tops}`); assert.ok(Math.min(...tops) > 150, `${tops}`);
  for (const pad of d.pads) {
    const [x, y, z] = pad.p;
    for (let i = 0; i < 12; i++) for (const k of [0.3, 0.8]) { const a = i * Math.PI / 6, q = down(x + Math.sin(a) * pad.r * k, z + Math.cos(a) * pad.r * k, y + 3); assert.ok(Math.abs(q - y) < 0.25, `${pad.name} is not flat: ${q} for ${y}`); }
    const lift = d.lifts.find((l) => l.label === `${pad.name}: the roof` && Math.hypot(l.to[0] - x, l.to[2] - z) < pad.r && Math.abs(l.to[1] - y) < 1); assert.ok(lift, `${pad.name} has no lift`); assert.ok(lift.p[1] < 60);
    const s = skater(); s.reset([...lift.p], 0, 0); const e = run(s, 1, () => {}); assert.equal(e.of('lift').length, 1, pad.name); assert.ok(Math.abs(s.p[1] - y) < 0.5 && Math.hypot(s.p[0] - x, s.p[2] - z) < pad.r, `${pad.name} lift leaves you at ${s.p}`);
  }
});

test('jumping off any roof, any way, ends on your feet or in the water, as long as you pull the chute when told', () => {
  for (const pad of d.pads) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const s = skater(); s.reset([...pad.p], yaw, 6); let done = false;
    const e = run(s, 90, (i) => { i.drive = s.mode === 'ground' && s.p[1] > pad.p[1] - 1 ? 1 : 0; done ||= s.v[1] < -20; i.ride = !!s.shouted && !s.chute && s.alt < 90 && s.mode === 'air'; return !(done && (s.mode === 'ground' || s.mode === 'foot' || s.wet)); });
    const at = `${pad.name} heading ${yaw.toFixed(1)}`;
    assert.ok(e.of('skydive').length, `${at}: never fell`); assert.ok(e.of('chute').length || e.of('splash').length, `${at}: no chute`); assert.equal(e.of('bail').length, 0, `${at}: slammed (${e.of('bail')[0]?.why})`);
  }
});

test('the parachute never opens by itself: pull nothing and you hit the ground, or the water, at full speed', () => {
  const ends = [];
  for (const pad of d.pads) {
    const s = skater(); s.reset([...pad.p], 0, 7); let done = false;
    const e = run(s, 90, (i) => { i.drive = s.mode === 'ground' && s.p[1] > pad.p[1] - 1 ? 1 : 0; done ||= s.v[1] < -30; return !(done && s.mode !== 'air'); });
    assert.equal(e.of('chute').length, 0, `${pad.name}: something opened it`); assert.equal(e.of('pullup').length, 1, `${pad.name}: no warning`); assert.equal(e.of('land').length, 0, `${pad.name}: rode away from that`);
    ends.push(e.of('bail')[0]?.why || e.of('dive')[0]?.type);
  }
  assert.ok(ends.every(Boolean), `${ends}`); assert.ok(ends.filter((q) => q === 'splat').length >= 2, `${ends}`);      // some roofs hang over the river
});

test('a hang glider waits on every roof, takes off from the edge and flies', () => {
  const list = gliders(d.pads); assert.equal(list.length, d.pads.length);
  for (const g of list) {
    const p = g.at.slice(0, 3), s = skater([{ id: g.id, name: g.name, kind: 'glider', p: [...p], yaw: g.at[3] * Math.PI / 180 }]); s.reset([p[0] + 2.5, p[1], p[2]], -Math.PI / 2, 0); run(s, 0.3);
    const on = run(s, 0.4, (i, t) => { i.ride = t === 0; }); assert.equal(on.of('mount')[0]?.kind, 'glider', g.name);
    const start = s.p[1], e = run(s, 9, (i) => { i.my = s.foot.air > 0 ? 0 : 1; });
    assert.equal(e.of('takeoff').length, 1, g.name); assert.equal(e.of('bail').length, 0, g.name);
    assert.ok(s.foot.air > 0 && s.p[1] > start - 90 && s.p[1] < start, `${g.name} is at ${s.p[1]} from ${start}`); assert.ok(Math.hypot(s.p[0] - p[0], s.p[2] - p[2]) > 60, `${g.name} went nowhere`);
  }
});

test('a helicopter gets up to a helipad and lands on it', () => {
  const pad = d.pads.reduce((a, b) => (b.p[1] > a.p[1] ? b : a)), [x, y, z] = pad.p, s = skater([{ id: 'h', name: 'H', kind: 'heli', p: [x + 40, y - 30, z], yaw: 0 }]);
  s.reset([x, y, z], 0, 0); run(s, 0.2); const h = s.steeds[0]; h.p = [x + 2, y, z]; run(s, 0.4, (i, t) => { i.ride = t === 0; }); assert.equal(s.foot.horse?.id, 'h');
  run(s, 2.5, (i) => { i.lift = 1; }); assert.ok(s.p[1] > y + 8, `only up to ${s.p[1] - y}`); run(s, 6, (i) => { i.lift = -1; }); assert.ok(Math.abs(s.p[1] - y) < 0.3, `down at ${s.p[1] - y} off the pad`); assert.ok(Math.hypot(s.p[0] - x, s.p[2] - z) < pad.r);
});

test('it rains whales: they land, flatten what is under them, swim, leave, and the city comes back as it was', () => {
  for (const [seed, spawn] of [[7, 'riverwalk'], [3, 'pier'], [11, 'spillway']]) {
    const q = d.spawns.find((o) => o.id === spawn), s = skater(); s.reset([...q.p], q.yaw * Math.PI / 180, 0);
    const tri = w.tri.slice(), pos = d.chunks.map((c) => c.pos.slice()), edges = [...w.edgeCells.values()].reduce((a, b) => a + b.length, 0);
    const W = new Whales(w, { chunks: d.chunks, bounds: d.box, rand: dice(seed) }), seen = [], boxes = [];
    assert.ok(W.summon()); assert.ok(!W.summon(), 'two showers at once');
    let most = 0, squashed = 0, solid = 0;
    for (let t = 0; t < 60; t += 1 / 60) {
      W.update(1 / 60, s, q.yaw * Math.PI / 180); boxes.length = 0; W.boxes(boxes, s.p); solid = Math.max(solid, boxes.length); seen.push(...W.drain());
      most = Math.max(most, W.list.length); squashed = Math.max(squashed, W.craters.tris.size);
      for (const f of W.list) { assert.ok(Number.isFinite(f.x + f.y + f.z + f.yaw)); assert.ok(f.x > d.box[0] - 8 && f.x < d.box[2] + 8 && f.z > d.box[1] - 8 && f.z < d.box[3] + 8, `${spawn}: swam off to ${f.x}, ${f.z}`); if (f.state === 'swim') assert.ok(f.y - f.gy > -2 * f.size && f.y - f.gy < 2 * f.size, `${spawn}: swimming at ${f.y - f.gy}`); }
    }
    const landed = seen.filter((e) => e.type === 'whale'); assert.ok(landed.length >= 55, `${spawn}: only ${landed.length} landed`); assert.ok(landed.some((e) => e.size > 2.2), 'no giants'); assert.ok(W.craters.list.length <= CRATERS); assert.ok(seen.some((e) => e.type === 'whaleSplash') && seen.some((e) => e.type === 'spout'));
    assert.ok(most <= MOST); assert.ok(solid > 0, 'nothing solid'); assert.ok(squashed > 20, `${spawn}: only ${squashed} triangles pressed`); assert.equal(W.list.length, 0, 'they never leave');
    s.reset([q.p[0] > 0 ? -300 : 300, 0, 0], 0, 0); W.on = false; for (let t = 0; t < 60; t += 1 / 30) W.update(1 / 30, s); W.drain();
    assert.equal(W.craters.list.length, 0); assert.equal(W.craters.tris.size, 0);
    assert.deepEqual(w.tri, tri); d.chunks.forEach((c, i) => assert.deepEqual(c.pos, pos[i])); assert.equal([...w.edgeCells.values()].reduce((a, b) => a + b.length, 0), edges);
  }
});

test('a shower is ten times what it was, and all of it is down within a few seconds', () => {
  assert.ok(MANY[0] >= 60 && MANY[1] >= 90); const s = skater(); s.reset([...d.spawns.find((o) => o.id === 'riverwalk').p], 0, 0);
  const W = new Whales(w, { chunks: d.chunks, bounds: d.box, rand: dice(21) }); W.summon(); let t = 0; for (; W.queue && t < 30; t += 1 / 60) W.update(1 / 60, s, 0);
  assert.ok(t < 9, `still coming after ${t} s`); assert.ok(W.list.length >= 55, `${W.list.length}`); for (let k = 0; k < 90 * 60; k++) W.update(1 / 60, s, 0); W.on = false; s.reset([-300, 0, 0], 0, 0); for (let k = 0; k < 60 * 30; k++) W.update(1 / 30, s); assert.equal(W.craters.list.length, 0);
});

test('they come by themselves unless switched off, and whoever is underneath is bowled over', () => {
  const s = skater(); s.reset([...d.spawns.find((o) => o.id === 'pier').p], 0, 0);
  const off = new Whales(w, { bounds: d.box }); off.on = false; for (let t = 0; t < FIRST * 3; t++) off.update(1, s); assert.equal(off.drain().length, 0);
  const W = new Whales(w, { bounds: d.box, rand: dice(5) }); for (let t = 0; t <= FIRST; t++) W.update(1, s); assert.equal(W.drain()[0].type, 'whales'); W.on = false;
  for (let n = 0; !W.list.length && n < 600; n++) W.update(1 / 60, s); const f = W.list[0]; assert.equal(f.state, 'fall'); f.x = s.p[0] + 1; f.z = s.p[2]; f.gy = s.p[1]; f.y = s.p[1] + 4;
  for (let t = 0; t < 1.5 && s.mode !== 'bail'; t += 1 / 60) W.update(1 / 60, s); const e = s.drain().find((q) => q.type === 'bail'); assert.equal(e?.why, 'whale');
});

test('a whale on top of whatever you are riding throws you clear, and everything still works', () => {
  const q = d.spawns.find((o) => o.id === 'pier');
  for (const kind of ['car', 'heli', 'glider', 'horse']) {
    const p = [...q.p], s = skater([{ id: 'x', name: 'X', kind, p: [p[0] + 2.4, p[1], p[2]], yaw: 0 }]); s.reset(p, 0, 0); run(s, 0.3); run(s, 0.6, (i, t) => { i.ride = t === 0; });
    assert.equal(s.foot?.horse?.id, 'x', `never got on the ${kind}`);
    const W = new Whales(w, { bounds: d.box, rand: dice(5) }); W.on = false; W._knock({ x: s.p[0] + 0.5, z: s.p[2], gy: s.p[1], size: 1 }, s);
    assert.equal(s.mode, 'bail', kind); const e = run(s, 1.5); s.respawn('here'); run(s, 2, (i) => { i.my = 1; i.drive = 1; });
    assert.ok(Number.isFinite(s.p[0] + s.p[1] + s.p[2]), kind); assert.ok(!s.foot?.horse, `still on the ${kind}`); assert.ok(e.every((x) => x.type !== 'mount'));
  }
});

test('a hang glider flown gently down to flat ground lands on its feet, still holding it', () => {
  const { w: flat } = makeWorld((b) => { b.quad([-900, 0, 900], [900, 0, 900], [900, 0, -900], [-900, 0, -900], { mat: MAT.CONCRETE }); b.box(-6, 0, -12, 6, 30, 6, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' }); });
  for (const pull of [0, -1]) {
    const g = new Skater(flat, { swims: true, bounds: [-890, -890, 890, 890], steeds: [{ id: 'a', name: 'A', kind: 'glider', p: [2.4, 30, 0], yaw: 0 }] }); g.reset([0, 30, 0], 0, 0); run(g, 0.3); run(g, 0.4, (i, t) => { i.ride = t === 0; }); assert.equal(g.foot.horse?.id, 'a');
    let down = false; const e = run(g, 90, (i) => { i.my = g.foot.air > 0 ? pull : down ? 0 : 1; down ||= g.p[1] < 1 && g.foot.air <= 0; });
    assert.equal(e.of('takeoff').length, 1); assert.ok(e.of('touchdown').length, `never landed, at ${g.p}`); assert.equal(e.of('bail').length, 0); assert.ok(Math.abs(g.p[1]) < 0.2 && g.foot?.horse?.id === 'a', `ended at ${g.p}`);
  }
});
