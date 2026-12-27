// The four islands round the city: their drops, their shores, their boats and who lives there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { ISLES, isleRadius } from '../src/world/isle.js';
import { SITES } from '../src/world/isles.js';
import { Tribes } from '../src/life/tribes.js';
import { RIDES } from '../src/rides.js';

const d = await buildWorld({}), w = d.world, ground = (x, z, from = 700) => { const h = {}; return w.raycast(x, from, z, 0, -1, 0, 800, h) ? h.y : -Infinity; };
const mk = (p, yaw = 0, more = {}) => { const s = new Skater(w, { swims: true, bounds: OCEAN, lifts: d.lifts, gaps: d.gaps, ...more }); s.reset(p, yaw, 0); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } return ev; };
const towards = (a) => Math.atan2(Math.cos(a), Math.sin(a));
const shore = (I, a, off) => { const r = isleRadius(I, a) + off; return [I.x + Math.cos(a) * r, I.z + Math.sin(a) * r]; };

test('every island has a start point at the top of a drop worth riding', () => {
  for (const [id, drop, speed] of [['frost', 100, 28], ['moss', 15, 12], ['ember', 55, 25], ['mesa', 30, 22]]) {
    const q = d.spawns.find((o) => o.id === id); assert.ok(q?.isle, `no start on ${id}`);
    const s = mk([...q.p], q.yaw * Math.PI / 180); let low = q.p[1], top = 0, bailed = 0;
    for (let n = 0; n < 10 / STEP && !bailed; n++) { const i = emptyInput(); i.drive = 1; s.step(STEP, i); if (s.drain().some((e) => e.type === 'bail')) bailed = n * STEP; low = Math.min(low, s.p[1]); top = Math.max(top, s.speed); }
    assert.ok(q.p[1] - low >= drop, `${id} only drops ${(q.p[1] - low).toFixed(0)} m`); assert.ok(top >= speed, `${id} only reaches ${top.toFixed(0)} m/s`); assert.ok(!bailed || bailed > 5, `${id} throws you off after ${bailed.toFixed(1)} s`);
  }
});
test('you can swim ashore on every island', () => {
  for (const I of ISLES) {
    let landed = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.4) / 8 * Math.PI * 2, [x, z] = shore(I, a, 14); assert.ok(Math.abs(w.waterAt(x, z) - WATER_Y) < 2.5, `${I.id}: no sea off the beach`);
      const s = mk([x, WATER_Y, z]); run(s, 16, (n, q, i) => { i.my = 1; i.yaw = towards(a + Math.PI); i.jump = !!q.foot?.swim && n % 120 === 0; });
      if (s.foot && !s.foot.swim && s.p[1] > WATER_Y - 0.6) landed++;
    }
    assert.ok(landed >= 7, `${I.id}: only ${landed} of 8 beaches can be walked up`);
  }
});
test('a boat waits at every jetty and can be boarded from it', () => {
  for (const I of ISLES) {
    const r = RIDES.find((o) => o.id === `boat_${I.id}`); assert.ok(r, `no boat at ${I.id}`);
    const h = { ...r, p: r.at.slice(0, 3), yaw: r.at[3] * Math.PI / 180 }, side = [Math.cos(h.yaw), -Math.sin(h.yaw)]; let ok = false;
    for (const k of [1, -1]) { const x = h.p[0] + side[0] * 2.9 * k, z = h.p[2] + side[1] * 2.9 * k, y = ground(x, z); if (!(y > -5.5 && y < -4.6)) continue; const s = mk([x, y, z], 0, { steeds: [h] }); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); ok = s.foot?.horse === h; if (ok) break; }
    assert.ok(ok, `cannot board at ${I.id}`);
  }
});
test('the villagers speak when you come by, the lava throws you out and nobody wanders into the sea', () => {
  const T = new Tribes(null, w); assert.equal(new Set(T.people.map((q) => q.isle)).size, 4); assert.ok(T.people.length >= 30 && T.animals.length >= 50, `${T.people.length} people, ${T.animals.length} animals`);
  for (const I of ISLES.filter((q) => q.tribe)) {
    T.say = 0; const q = T.people.find((o) => o.isle === I.id); T.step(STEP, { p: [q.x + 1, q.y, q.z], fling: () => false });
    const said = T.drain().find((e) => e.type === 'talk'); assert.ok(said?.who && said.text, `nobody speaks on ${I.id}`);
    for (let k = 0; k < 900; k++) T.update(1 / 30, { x: I.x, y: 30, z: I.z }, [I.x, 0, I.z], 4);
  }
  for (const a of T.animals) { assert.ok(Number.isFinite(a.x + a.y + a.z), `${a.kind} is lost`); assert.ok(a.y > WATER_Y - 0.3, `${a.kind} on ${a.isle} is under water`); }
  const L = SITES.ember.lava, s = mk([L.p[0], L.p[1] + 0.6, L.p[2]]); T.hot = 0; T.say = 99; T.step(STEP, s); assert.ok(T.drain().some((e) => e.type === 'lava')); assert.ok(s.v[1] > 20, 'not thrown');
});
