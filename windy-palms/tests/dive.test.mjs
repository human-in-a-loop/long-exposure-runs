// Under the sea: diving, the shape of the floor, who swims there, and the three odd little islands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { ISLES, seabed } from '../src/world/isle.js';
import { REEF, CRACK, PEAKS, BRINE, DIVES, LAYERS, strata, placeAt } from '../src/world/seafloor.js';
import { SITES } from '../src/world/isles.js';
import { KINDS, LOG, SPECIES, Ocean, population, whereIs, crackX } from '../src/life/ocean.js';
import { Tribes } from '../src/life/tribes.js';

const d = await buildWorld({}), w = d.world;
const mk = (p) => { const s = new Skater(w, { swims: true, bounds: OCEAN, lifts: d.lifts, gaps: d.gaps }); s.reset(p, 0, 0); return s; };
const run = (s, secs, f = () => {}) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(i, s); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } return ev; };

test('holding down dives, holding up comes back, and the bed is solid all the way', () => {
  const s = mk([-640, WATER_Y, 330]); run(s, 1); assert.ok(s.foot?.swim && !s.foot.dive, 'not swimming');
  const under = run(s, 2, (i) => { i.lift = -1; }); assert.ok(under.some((e) => e.type === 'under')); assert.ok(s.foot.dive && s.p[1] < WATER_Y - 8, `only ${s.p[1].toFixed(1)}`);
  const y = s.p[1]; run(s, 2); assert.ok(Math.abs(s.p[1] - y) < 2.5, `letting go does not hold the depth: ${(s.p[1] - y).toFixed(1)}`); const held = s.p[1]; run(s, 2); assert.ok(Math.abs(s.p[1] - held) < 0.3, 'drifts');
  run(s, 20, (i) => { i.lift = -1; }); assert.ok(s.p[1] >= seabed(s.p[0], s.p[2]), 'through the floor');
  const up = run(s, 30, (i) => { i.lift = 1; }); assert.ok(up.some((e) => e.type === 'surfaced')); assert.ok(!s.foot.dive && s.p[1] > WATER_Y - 2.5);
});

test('every place on the sea floor chart can be dived into and swum about', () => {
  for (const q of DIVES) {
    assert.ok(q.y > seabed(q.x, q.z) + 1, `${q.id} starts in the rock`);
    const s = mk([q.x, q.y, q.z]); run(s, 0.5); assert.ok(s.foot?.swim && s.foot.dive, `not under at ${q.id}`);
    run(s, 8, (i) => { i.my = 1; i.yaw = 0.7; i.lift = -0.4; }); assert.ok(s.p[1] >= seabed(s.p[0], s.p[2]) - 0.01 && s.p[1] < WATER_Y - 1, `${q.id}: ${s.p[1].toFixed(1)}`);
  }
});

test('the floor has a reef, a blue hole, a crack, three mountains and lakes of brine', () => {
  assert.ok(seabed(REEF.x + 40, REEF.z - 60) > -30, 'no reef'); assert.ok(seabed(REEF.hole.x, REEF.hole.z) < REEF.hole.floor + 8, 'no hole');
  assert.ok(seabed(crackX(150), 150) < -170, 'no crack'); for (const m of PEAKS) assert.ok(seabed(m.x, m.z) > m.top - 8, 'a mountain is missing');
  for (const [px, pz] of BRINE.pools) assert.ok(seabed(BRINE.x + px, BRINE.z + pz) < -95, 'a pool is missing');
  assert.equal(placeAt(REEF.x + 160, REEF.z)?.id, 'reef'); assert.equal(placeAt(REEF.hole.x, REEF.hole.z)?.id, 'hole'); assert.equal(placeAt(0, 0), null);
  const o = {}; for (const L of LAYERS) { strata(L.x, L.y - 3, L.z, o); assert.ok(o.k > 0.5 && o.murk > 1, `no ${L.id} layer`); } strata(0, -10, 900, o); assert.ok(o.k < 0.05, 'layers everywhere');
});

test('the sea is full, nothing swims in the rock and meeting something writes it down', () => {
  const who = population(); for (const id in KINDS) { const n = who.filter((q) => q.kind === id).length; assert.ok(n > 0 && n <= KINDS[id].n, `${id}: ${n} of ${KINDS[id].n}`); }
  assert.ok(who.length > 700 && SPECIES >= 35, `${who.length} creatures, ${SPECIES} species`);
  const o = {}; for (let t = 0; t < 600; t += 17) for (const q of who) { const p = whereIs(q, t, o); assert.ok(p.y > seabed(p.x, p.z) - 1.2 && p.y < WATER_Y + 0.1, `${q.kind} at ${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)}`); }
  const sea = new Ocean(null), seen = {}, q = sea.who.find((c) => c.kind === 'manta'), at = whereIs(q, 1 / 60, {});
  const ev = sea.update(1 / 60, { x: at.x, y: at.y, z: at.z }, [at.x, at.y, at.z], true, seen); assert.ok(ev.some((e) => e.type === 'spotted' && e.id === 'manta')); assert.equal(seen.manta, 1);
  for (const id in seen) assert.ok(LOG[id].name);
  const again = sea.update(1, { x: at.x, y: at.y, z: at.z }, [at.x, at.y, at.z], true, seen); assert.ok(!again.some((e) => e.id === 'manta'), 'told twice');
});

test('each little island has its own creatures, and the spouts on Emberhead throw you', () => {
  const T = new Tribes(null, w); assert.equal(ISLES.length, 10);
  for (const [isle, kind] of [['shell', 'drumble'], ['glim', 'prism'], ['bones', 'hermit'], ['frost', 'mammoth'], ['moss', 'snail'], ['ember', 'salamander'], ['mesa', 'beetle'], ['falls', 'frog']]) assert.ok(T.animals.filter((a) => a.isle === isle && a.kind === kind).length >= 3, `no ${kind} on ${isle}`);
  for (const I of ISLES) for (let k = 0; k < 120; k++) T.update(1 / 30, { x: I.x, y: 30, z: I.z }, [I.x, 0, I.z], 4);
  const [x, y, z] = T.spouts[0]; assert.ok(SITES.ember.geysers.length >= 3); T.t = 0.8; T.hot = 0; T.say = 99;
  const s = mk([x, y + 0.5, z]); T.step(STEP, s); assert.ok(T.drain().some((e) => e.type === 'geyser'), 'no spout'); assert.ok(s.v[1] > 18, 'not thrown');
});
