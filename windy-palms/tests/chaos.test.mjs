// The trouble: every kind of it starts, does its thing and packs itself away, and whoever it picks on is all right afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, emptyInput, STEP } from '../src/core/physics.js';
import { Chaos, TROUBLE, FIRST } from '../src/chaos.js';
import { Whales } from '../src/whales.js';
import { MayhemView } from '../src/life/mayhem.js';

const d = await buildWorld({}), w = d.world;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const scene = (spawn = 'riverwalk', seed = 3) => {
  const q = d.spawns.find((o) => o.id === spawn), s = new Skater(w, { lifts: d.lifts, gaps: d.gaps, swims: true, bounds: d.box }); s.reset([...q.p], q.yaw * Math.PI / 180, 0);
  const W = new Whales(w, { chunks: d.chunks, bounds: d.box, rand: dice(seed + 1) }); W.on = false; const C = new Chaos(w, { bounds: d.box, whales: W, rand: dice(seed) }); C.on = false;
  return { s, W, C, yaw: q.yaw * Math.PI / 180 };
};
/** Play for `secs`, pulling the chute when told and getting up after a fall. */
const play = ({ s, W, C, yaw }, secs, f) => {
  const i = emptyInput(), ev = [], view = new MayhemView(); view.chaos = C; let t = 0, down = 0;
  for (let n = 0; n < secs / STEP; n++, t += STEP) {
    i.ride = !!s.shouted && !s.chute && s.mode === 'air'; s.step(STEP, i); ev.push(...s.drain()); down = s.mode === 'bail' ? down + STEP : 0; if (down > 2) s.respawn('here');
    if (n % 4) continue; C.update(STEP * 4, s, yaw); W.update(STEP * 4, s, yaw); ev.push(...C.drain()); W.drain(); view.draw(); assert.ok([...s.p, ...s.v].every(Number.isFinite), `numbers at ${t}`); if (f?.(t) === false) break;
  }
  ev.of = (type) => ev.filter((e) => e.type === type); return ev;
};

test('each kind starts, runs its course and ends, leaving things as they were', () => {
  for (const id of Object.keys(TROUBLE)) {
    const at = scene(); assert.ok(at.C.start(id)); assert.ok(!at.C.start(id), `${id} twice`); const e = play(at, TROUBLE[id].secs + 8);
    assert.equal(e.of('chaos')[0].id, id); assert.ok(!at.C.has(id), `${id} never stops`); assert.equal(at.s.grav, 1); assert.ok(!at.s.bouncy && !at.s.boost && !at.s.beam, id);
  }
});

test('the twister throws you high into the air, and the parachute gets you down again', () => {
  const at = scene(); at.C.start('twister'); let top = 0; const start = at.s.p[1];
  const e = play(at, 40, () => { top = Math.max(top, at.s.p[1]); const q = at.C.get('twister'); if (q?.x !== undefined && at.s.mode === 'ground' && q.again <= 0) { at.s.p[0] = q.x; at.s.p[2] = q.z; at.s.p[1] = q.y; } });
  assert.ok(e.of('fling').length >= 1, 'never picked up'); assert.ok(top > start + 40, `only ${top - start} m`); assert.ok(e.of('chute').length >= 1);
});

test('the saucer beams you up, carries you high and lets go', () => {
  const at = scene(); at.C.start('ufo'); let top = 0; const start = at.s.p[1];
  const e = play(at, 45, () => { top = Math.max(top, at.s.p[1]); });
  assert.equal(e.of('abducted').length, 1); assert.equal(e.of('dropped').length, 1); assert.ok(top > start + 150, `only ${top - start} m`); assert.equal(at.s.beam, null); assert.notEqual(at.s.mode, 'air');
});

test('moon gravity makes a hop go several times as high, rockets push, and rubber ground bounces', () => {
  const hop = (id) => { const at = scene(); if (id) at.C.start(id); at.C.update(0.01, at.s, at.yaw); const i = emptyInput(); for (let n = 0; n < 60; n++) at.s.step(STEP, i); const y = at.s.p[1]; let top = y; for (let n = 0; n < 600; n++) { i.flick = n === 0 ? { load: 'D', dir: 'U', power: 0.8 } : null; at.s.step(STEP, i); top = Math.max(top, at.s.p[1]); } return top - y; };
  assert.ok(hop('moon') > hop() * 2.2);
  const r = scene(); r.C.start('rocket'); r.C.update(0.01, r.s, r.yaw); const i = emptyInput(); for (let n = 0; n < 1.2 / STEP; n++) r.s.step(STEP, i); assert.ok(r.s.speed > 8, `rockets: ${r.s.speed}`);
  const b = scene(); b.C.start('bounce'); const e = play(b, 8); assert.ok(e.of('boing').length >= 2, `${e.of('boing').length} bounces`); assert.equal(e.of('bail').length, 0);
});

test('meteors make holes and the duck is solid, and both can knock you flying', () => {
  const at = scene(); at.C.start('meteors'); const e = play(at, 14); assert.ok(e.of('boom').length >= 10); assert.ok(at.W.craters.list.length >= 1);
  const b = scene(); b.C.start('duck'); let solid = 0; const list = []; const f = play(b, 16, () => { list.length = 0; b.C.boxes(list, b.s.p); solid = Math.max(solid, list.length); }); assert.ok(f.of('thud').length >= 8); assert.equal(solid, 1);
});

test('left alone it starts by itself, keeps coming, and can be switched off', () => {
  const at = scene(); at.C.on = true; const e = play(at, FIRST + 100); assert.ok(e.of('chaos').length >= 4, `${e.of('chaos').length}`); assert.ok(new Set(e.of('chaos').map((q) => q.id)).size >= 4, 'the same thing over and over');
  at.C.on = false; at.C.stop(at.s); const g = play(at, 60); assert.equal(g.of('chaos').length, 0); assert.equal(at.s.grav, 1);
});
