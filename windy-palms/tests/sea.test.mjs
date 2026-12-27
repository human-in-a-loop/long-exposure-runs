// The island and the sea round it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { beyond, shoreAt } from '../src/world/isle.js';

const d = await buildWorld({}), w = d.world, ground = (x, z) => { const h = {}; return w.raycast(x, 700, z, 0, -1, 0, 800, h) ? h.y : -Infinity; };
const mk = (p, yaw = 0) => { const s = new Skater(w, { swims: true, bounds: OCEAN, lifts: d.lifts }); s.reset(p, yaw, 0); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } return ev; };
/** Walk towards a heading given in radians: 0 east, turning towards south. */
const towards = (a) => Math.atan2(Math.cos(a), Math.sin(a));

test('the island is round, stands clear of the sea and has no holes in it', () => {
  for (let k = 0; k < 120; k++) {
    const a = k / 120 * Math.PI * 2, [x, z] = shoreAt(a, -30), [X, Z] = shoreAt(a, 60);
    assert.ok(ground(x, z) > -1e3 || w.waterAt(x, z) > -1e3, `nothing at ${x | 0}, ${z | 0}`); assert.ok(Math.abs(w.waterAt(X, Z) - WATER_Y) < 2.5, `no sea beyond ${X | 0}, ${Z | 0}`); assert.ok(beyond(X, Z) > 40 && beyond(x, z) < 0);
  }
});
test('you can walk into the sea from any side, swim, and walk back out', () => {
  let tried = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k + 0.3) / 16 * Math.PI * 2, [x, z] = shoreAt(a, -16), y = ground(x, z); if (!(y > WATER_Y)) continue; tried++;
    const s = mk([x, y, z]); run(s, 14, (n, q, i) => { i.hop = n === 0; i.my = 1; i.yaw = towards(a); }); assert.ok(s.foot?.swim, `not swimming at ${a.toFixed(2)}: ${s.p.map((v) => v.toFixed(1))}`); assert.ok(beyond(s.p[0], s.p[2]) > 0);
    run(s, 24, (n, q, i) => { i.my = 1; i.yaw = towards(a + Math.PI); i.jump = !!q.foot?.swim && n % 120 === 0; }); assert.ok(s.foot && !s.foot.swim && s.p[1] > WATER_Y - 0.6, `still wet at ${a.toFixed(2)}: ${s.p.map((v) => v.toFixed(1))}`);
  }
  assert.ok(tried >= 13, `${tried} beaches`);
});

const { RIDES } = await import('../src/rides.js');
const { DOCK } = await import('../src/world/isle.js');
const fleet = () => RIDES.filter((r) => r.kind === 'boat' && !r.id.startsWith('boat_')).map((r) => ({ ...r, p: r.at.slice(0, 3), yaw: r.at[3] * Math.PI / 180 }));
const aboard = (id) => { const boats = fleet(), s = new Skater(w, { swims: true, bounds: OCEAN, steeds: boats }), h = boats.find((b) => b.id === id); return { s, h, boats }; };

test('every boat can be boarded from the dock', () => {
  for (const { id } of fleet().filter((b) => Math.abs(b.p[2] - DOCK.z) > 5 && Math.abs(b.p[2] - DOCK.z) < 12)) {      // the ones tied to a finger
    const { s, h } = aboard(id); let ok = false;
    for (const side of [1, -1]) { const x = h.p[0] + side * 2.7, y = ground(x, h.p[2]); if (!(y > -5.3 && y < -4.8)) continue; s.reset([x, y, h.p[2]], 0, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); ok = s.foot?.horse === h; if (ok) break; }
    assert.ok(ok, `cannot board ${id}`);
  }
});
test('the yacht is boarded from the end of the dock, the tanker and the kayaks from the water', () => {
  for (const [id, x, y, z] of [['mortgage', DOCK.x0 + 0.4, DOCK.y, DOCK.z], ['overdue', -640, WATER_Y - 1, 360], ['banana', -413, 62, -2274], ['plum', -504.5, WATER_Y - 1, -1878]]) {
    const { s, h } = aboard(id); s.reset([x, y, z], 0, 0); run(s, 0.3, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse, h, `cannot board ${id} from ${s.p.map((v) => v.toFixed(1))}`);
  }
});
test('a boat goes far out to sea, will not climb the beach, and lets you off where you like', () => {
  const { s, h } = aboard('noodle'); s.reset([h.p[0] - 2.7, DOCK.y, h.p[2]], 0, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot.horse, h);
  // away from the dock, then turn until she heads west, then hold it open
  const west = (n, q, i) => { const d = Math.atan2(Math.sin(-Math.PI / 2 - q.foot.yaw), Math.cos(-Math.PI / 2 - q.foot.yaw)); i.my = 1; i.mx = Math.max(-1, Math.min(1, -d * 2)) * 0.6; };
  run(s, 50, west); assert.ok(beyond(s.p[0], s.p[2]) > 600, `only ${beyond(s.p[0], s.p[2]) | 0} m out at ${s.p.map((v) => v | 0)}`); assert.ok(Math.abs(s.p[1] - WATER_Y) < 0.5);
  run(s, 0.6, (n, q, i) => { i.jump = n === 0; }); assert.ok(s.p[1] > WATER_Y + 0.4, 'no hop'); run(s, 1.5, () => {}); assert.ok(Math.abs(s.p[1] - w.waterAt(s.p[0], s.p[2])) < 0.1, 'did not land');
  run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.ok(s.foot.swim && !s.foot.horse, 'should be swimming'); assert.ok(beyond(h.p[0], h.p[2]) > 500);
  run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot.horse, h, 'climbed back in');
  // back to shore: it stops at the sand
  const east = (n, q, i) => { const d = Math.atan2(Math.sin(Math.PI / 2 - q.foot.yaw), Math.cos(Math.PI / 2 - q.foot.yaw)); i.my = 1; i.mx = Math.max(-1, Math.min(1, -d * 2)); };
  h.p[0] = s.p[0] = -520; h.p[2] = s.p[2] = 100; run(s, 25, east); assert.ok(s.p[0] < -360 && s.p[1] < WATER_Y + 0.5, `ran aground at ${s.p.map((v) => v.toFixed(1))}`);
});

const { Fishing, CATCHES, pick } = await import('../src/fishing.js');
test('a pole waits on each tower roof, and it catches things at the water', () => {
  const records = {}, got = [], F = new Fishing(w, null, d.pads, records, (e) => got.push(e)), view = (p, more = {}) => ({ mode: 'foot', p, f: [-1, 0, 0], up: [0, 1, 0], speed: 0, footAir: 0, swim: 0, mount: null, ...more }), go = (secs, v) => { for (let i = 0; i < secs * 60; i++) F.update(1 / 60, v); };
  assert.ok(d.pads.length >= 3 && F.stands.length === d.pads.length);
  for (const [x, y, z] of F.stands) assert.ok(Math.abs(ground(x, z) - y) < 1.5 || w.raycast(x, y + 1.5, z, 0, -1, 0, 3, {}), `the barrel at ${x | 0}, ${z | 0} is not on a roof`);
  const dock = view([-420, DOCK.y, DOCK.z]); go(1, dock); assert.equal(F.action, null, 'no pole, no button'); assert.equal(F.press({ p: dock.p, f: [0, 0, 1] }), null);
  go(0.1, view(F.stands[0].map((v, i) => v + (i === 0 ? 1 : 0)))); assert.equal(records.rod, 1); assert.equal(got.at(-1).type, 'gotRod');
  go(1, dock); assert.equal(F.action, 'cast');
  for (let n = 0; n < 6; n++) { assert.equal(F.press({ p: dock.p, f: [-1, 0, 0] }), 'cast'); for (let i = 0; i < 600 && F.state !== 'bite'; i++) F.update(1 / 60, dock); assert.equal(F.action, 'strike'); assert.equal(F.press({ p: dock.p, f: [-1, 0, 0] }), 'strike'); go(0.5, dock); }
  assert.equal(records.fish, 6); assert.ok(records.bestFish.kg > 0 && Object.keys(records.catches).length >= 2);
  F.press({ p: dock.p, f: [-1, 0, 0] }); go(12, dock); assert.ok(got.some((e) => e.type === 'gotAway'), 'a bite nobody answers gets away');
  F.press({ p: dock.p, f: [-1, 0, 0] }); F.state !== 'idle' && F.press({ p: dock.p }); go(0.5, view([-420, DOCK.y, DOCK.z], { speed: 6 })); assert.equal(F.action, null, 'not while running');
  for (const bad of [view([0, 0.02, 120]), view([-420, -7.2, DOCK.z], { swim: 1 })]) { go(0.5, bad); assert.equal(F.action, null); }
  go(0.5, view([-700, WATER_Y, 100], { mount: 'noodle', kind: 'boat' })); assert.equal(F.action, 'cast', 'from a boat');
  let r = 0.31; const rand = () => (r = (r * 9301 + 0.2113) % 1), names = (far) => new Set(Array.from({ length: 4000 }, () => pick(far, rand).name)); assert.equal(names(0).size > 8 && names(400).size > 8, true); assert.ok(CATCHES.every((c) => c[2] >= c[1]));
});
test('the fish keep to the water', async () => {
  const { SeaLife } = await import('../src/life/fish.js'), S = new SeaLife(w, null);
  assert.ok(S.schools.length > 60); assert.equal(new Set(S.schools.map((s) => s.kind)).size, 24, 'ten about the island and fourteen more along the Long Walk');
  const { REACHES, reachX } = await import('../src/world/reaches.js');
  for (const R of REACHES) for (const k of new Set(R.fish)) assert.ok(S.schools.some((q) => q.kind === k && q.x <= reachX(R.from) && q.x > reachX(R.to) && Math.abs(q.z - 196) < 45), `no ${k} off ${R.name}`);
  for (const [x, z] of [[-430, DOCK.z], [30, 700], [760, 0]]) { for (let i = 0; i < 400; i++) S.update(1 / 60, { x, y: 2, z }, [x, -7, z], { burst() {} }); for (const k in S.batch) { const D = S.batch[k].data.iPos; for (let j = 0; j < S.n[k]; j++) assert.ok(Number.isFinite(D[j * 4]) && D[j * 4 + 1] < WATER_Y + 5, `${k} at ${D[j * 4 + 1]}`); } }
});

const { CAVE, ISLE, radius, seabed, caveE } = await import('../src/world/isle.js');
const { mount } = await import('../src/core/ride.js');
/** On the squid, out over the drop on the cave's side, where the button puts you. */
const onSquid = () => {
  const a = Math.atan2(CAVE.z - ISLE.z, CAVE.x - ISLE.x) + 0.06, r = radius(a) + 66, x = ISLE.x + Math.cos(a) * r, z = ISLE.z + Math.sin(a) * r, yaw = Math.atan2(CAVE.x - CAVE.r - 60 - x, CAVE.z - z);
  const h = { ...RIDES.find((q) => q.kind === 'squid'), p: [x, -6.5, z], yaw }, s = new Skater(w, { swims: true, bounds: OCEAN, steeds: [h] }); s.reset([x, -6.5, z], yaw, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); h.p = [...s.p]; assert.ok(mount(s), 'not mounted'); s.drain(); return { s, h };
};

test('left alone, the squid takes you down into the cave, and brings you back up to get off', () => {
  const { s } = onSquid(); let low = 0, ashore = 0, buried = 0;
  const watch = () => { low = Math.min(low, s.p[1]); if (beyond(s.p[0], s.p[2]) < 20) ashore++; if (s.p[1] < seabed(s.p[0], s.p[2]) - 0.5) buried++; };
  let ev = run(s, 45, watch);
  assert.ok(ev.some((e) => e.type === 'squidCave'), `never arrived: ${s.p.map((v) => v.toFixed(0))}`); assert.ok(caveE(...s.p) < 1, 'did not stay in'); assert.ok(low < -70, `only to ${low.toFixed(0)}`); assert.equal(ashore, 0); assert.equal(buried, 0);
  ev = run(s, 45, (n, q, i) => { i.hop = n === 0; watch(); });
  assert.ok(ev.some((e) => e.type === 'squidRise')); assert.ok(ev.some((e) => e.type === 'squidUp'), `still down: ${s.p.map((v) => v.toFixed(0))}`); assert.ok(s.p[1] > -8 && s.foot && !s.foot.horse, `${s.p}`);
});

test('steered, the squid dives, rises, and cannot be driven through the cave wall or into the island', () => {
  const { s } = onSquid(); run(s, 6, (n, q, i) => { i.lift = -1; i.my = 1; }); assert.ok(s.p[1] < -40, `${s.p[1]}`); const y = s.p[1];
  run(s, 2, (n, q, i) => { i.lift = 1; i.my = 0; }); assert.ok(s.p[1] > y + 8);
  // hard at the back of the cave from outside, and then at the island
  for (const [to, secs] of [[[CAVE.x, CAVE.z + 200], 12], [[ISLE.x, ISLE.z], 30]]) run(s, secs, (n, q, i) => { const d = Math.atan2(to[0] - q.p[0], to[1] - q.p[2]) - q.foot.yaw, t = Math.atan2(Math.sin(d), Math.cos(d)); i.mx = Math.max(-1, Math.min(1, -t * 2)); i.my = 1; i.lift = q.p[1] > -60 ? -0.6 : 0; assert.ok(beyond(q.p[0], q.p[2]) > 8, `ashore at ${q.p.map((v) => v.toFixed(0))}`); });
});

const { Tsunami, TALL } = await import('../src/tsunami.js');
/** Send one from the west and play until it has gone, with the skater in it. */
const flood = (s, every) => {
  const T = new Tsunami(w, null, () => 0.5), ev = []; T.summon(Math.PI);
  for (let n = 0; T.active && n < 200 / STEP; n++) { T.update(STEP, s); s.step(STEP, emptyInput()); ev.push(...s.drain(), ...T.drain()); assert.ok(s.p.every(Number.isFinite)); every?.(T); }
  assert.ok(!T.active && w.surge === null, 'never ended'); return ev;
};

test('a tsunami sweeps away whoever is in the street', () => {
  const at = d.spawns.find((q) => q.id === 'riverwalk'), s = mk([...at.p], 0), ev = flood(s);
  assert.equal(ev[0].type, 'tsunami'); assert.equal(ev[0].from, 'west'); assert.ok(ev.some((e) => e.type === 'washed'), 'not washed'); assert.ok(Math.hypot(s.p[0] - at.p[0], s.p[2] - at.p[2]) > 8, 'did not move'); assert.ok(s.p[1] > WATER_Y - 2, `lost under the ground: ${s.p}`); assert.equal(ev.at(-1).type, 'tsunamiGone');
});

test('a tower roof stays dry', () => {
  const q = [...d.pads].sort((a, b) => b.p[1] - a.p[1])[0], p = [q.p[0] + 2, q.p[1], q.p[2] + 1.5], s = mk(p, 0), ev = flood(s);
  assert.ok(!ev.some((e) => e.type === 'washed' || e.type === 'fling')); assert.ok(ev.some((e) => e.type === 'dry')); assert.ok(Math.abs(s.p[1] - q.p[1]) < 1);
});

test('a boat out at sea goes up and over it and comes down again', () => {
  const boats = fleet(), h = boats[0]; h.p = [-900, WATER_Y, 100]; const s = new Skater(w, { swims: true, bounds: OCEAN, steeds: boats }); s.reset([...h.p], 0, 0); run(s, 0.1, (n, q, i) => { i.hop = n === 0; }); h.p = [...s.p]; assert.ok(mount(s)); s.drain();
  let top = -99; const ev = flood(s, () => { top = Math.max(top, s.p[1]); });
  assert.ok(top > WATER_Y + TALL * 0.6, `only got to ${top.toFixed(1)}`); assert.ok(!ev.some((e) => e.type === 'washed')); run(s, 6, () => {}); assert.ok(s.foot?.horse && Math.abs(s.p[1] - WATER_Y) < 1.5, `still at ${s.p[1].toFixed(1)}`); assert.equal(w.waterAt(s.p[0], s.p[2]), WATER_Y);
});
