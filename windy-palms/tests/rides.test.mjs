// The car and the helicopter: getting in, driving, hopping, flying, landing, jumping out, and where they are parked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { TOP } from '../src/core/drive.js';
import { CEILING } from '../src/core/fly.js';
import { SINK } from '../src/core/ride.js';
import { RIDES, Rides } from '../src/rides.js';
import { Horses } from '../src/horses.js';
import { SkaterView, LOOKS } from '../src/skater/index.js';
import { B } from '../src/skater/rig.js';
import { buildWorld } from '../src/world/index.js';
import { BOUNDS } from '../src/world/layout.js';
import { DARES } from '../src/dares.js';
import { LINES } from '../src/world/lines.js';

const ground = (b, s = 400) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const block = (b, x0, x1, y1, z0, z1) => b.box(x0, 0, z0, x1, y1, z1, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' });
const make = (kind, f = ground, y = 0) => { const { w } = makeWorld(f), s = new Skater(w, { swims: true, steeds: [{ id: 'a', name: 'A', kind, p: [2.4, y, 0], yaw: 0 }] }); s.reset([0, y, 0], 0); return s; };
const run = (s, secs, f) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; } ev.of = (t) => ev.filter((e) => e.type === t); return ev; };
const ride = (s) => run(s, 0.4, (n, q, i) => { i.ride = n === 0; }), gas = (n, q, i) => { i.my = 1; }, lift = (k) => (n, q, i) => { i.lift = k; }, idle = () => {};

test('drive: in, off, round a bend, stop, reverse, and out beside the car', () => {
  const s = make('car'), e = ride(s); assert.equal(e.of('mount')[0]?.kind, 'car'); run(s, 7, gas); assert.ok(Math.abs(s.speed - TOP) < 1.5, `goes ${s.speed}`); assert.ok(s.p[2] > 90);
  const x = s.p[0]; run(s, 1.2, (n, q, i) => { i.mx = 1; i.my = 0.6; }); assert.ok(s.p[0] < x - 3, 'the stick to the right turns right'); run(s, 3, (n, q, i) => { i.my = -1; }); assert.ok(s.foot.sp < -3 && s.foot.sp > -9, `backs up at ${s.foot.sp}`); run(s, 2.5, idle); assert.ok(s.speed < 0.1);
  const off = run(s, 0.2, (n, q, i) => { i.hop = n === 0; }); assert.equal(off.of('dismount').length, 1); assert.equal(s.mode, 'foot'); assert.ok(!s.foot.horse); const h = s.steeds[0], d = Math.hypot(s.p[0] - h.p[0], s.p[2] - h.p[2]); assert.ok(d > 1.3 && d < 3.6, `${d} m from the car`); const at = [...h.p]; run(s, 2, idle); assert.deepEqual(h.p, at, 'it stays where it was left');
});
test('a tap makes it hop, even standing still, and it lands on its wheels', () => {
  for (const fast of [false, true]) { const s = make('car'); ride(s); if (fast) run(s, 3, gas); let top = 0; const e = run(s, 1.6, (n, q, i) => { i.my = fast ? 1 : 0; i.jump = n === 0; top = Math.max(top, q.p[1]); }); assert.equal(e.of('carHop').length, 1); assert.equal(e.of('carLand').length, 1); assert.ok(top > 0.9 && top < 1.6, `hops ${top} m`); assert.equal(s.mode, 'foot'); assert.ok(s.up[1] > 0.99); assert.ok(Math.abs(s.p[1]) < 0.02); }
});
test('it takes a kerb and a ramp, but not a wall', () => {
  const kerb = make('car', (b) => { ground(b); block(b, -20, 20, 0.3, 20, 60); }); ride(kerb); run(kerb, 4, gas); assert.ok(kerb.p[2] > 30, `stuck at the kerb: ${kerb.p}`); assert.equal(kerb.mode, 'foot');
  const ramp = make('car', (b) => { ground(b); b.quad([-9, 0, 40], [-9, 3, 52], [9, 3, 52], [9, 0, 40], { mat: MAT.CONCRETE }); b.quad([9, 0, 40], [9, 3, 52], [-9, 3, 52], [-9, 0, 40], { mat: MAT.CONCRETE }); }); ride(ramp); let top = 0; const e = run(ramp, 5.5, (n, q, i) => { i.my = 1; top = Math.max(top, q.p[1]); }), L = e.of('carLand'); assert.ok(top > 3.4, `only ${top} m up`); assert.ok(L.some((q) => q.dist > 14), `flew ${L.map((q) => q.dist)}`); assert.equal(ramp.mode, 'foot'); assert.ok(ramp.up[1] > 0.99);
  const wall = make('car', (b) => { ground(b); block(b, -30, 30, 8, 14, 20); }); ride(wall); const c = run(wall, 3, gas); assert.ok(wall.p[2] < 12.5, `inside the wall at ${wall.p[2]}`); assert.ok(c.of('crash').length); assert.equal(wall.mode, 'foot', 'a bump at town speed is only a bump');
});
test('fly: up, along, hang there, turn on the spot, and down again', () => {
  const s = make('heli'); assert.equal(ride(s).of('mount')[0]?.kind, 'heli'); run(s, 1, idle); assert.ok(s.p[1] < 0.02, 'waits on the ground until asked'); const e = run(s, 4, lift(1)); assert.equal(e.of('takeoff').length, 1); const y = s.p[1]; assert.ok(y > 25, `${y} m up`);
  run(s, 3, gas); assert.ok(s.speed > 24); assert.ok(Math.abs(s.p[1] - y) < 4, 'keeps its height'); run(s, 5, idle); assert.ok(s.speed < 0.3, 'hangs still'); const yaw = s.foot.yaw; run(s, 0.8, (n, q, i) => { i.mx = 1; }); assert.ok(s.foot.yaw < yaw - 0.7, 'turns right'); const down = run(s, 9, lift(-1)); assert.equal(down.of('touchdown').length, 1); assert.ok(down.of('touchdown')[0].speed < 3, 'softly'); assert.ok(Math.abs(s.p[1]) < 0.02);
  run(s, 0.2, (n, q, i) => { i.hop = n === 0; }); assert.equal(s.mode, 'foot'); assert.ok(!s.foot.horse);
});
test('there is a ceiling, and buildings do not give way', () => {
  const s = make('heli'); ride(s); run(s, 40, lift(1)); assert.ok(s.p[1] > CEILING - 12 && s.p[1] <= CEILING, `${s.p[1]}`);
  const w = make('heli', (b) => { ground(b); block(b, -40, 40, 60, 60, 70); }); ride(w); run(w, 2, lift(1)); const e = run(w, 6, (n, q, i) => { i.my = 0.5; }); assert.ok(w.p[2] < 60, `inside at ${w.p[2]}`); assert.ok(e.of('crash').length); assert.equal(w.mode, 'foot');
});
test('jumping out up there: board under the feet, a parachute, a landing to ride away from; the bee comes down alone', () => {
  const s = make('heli'); ride(s); run(s, 7, lift(1)); const high = s.p[1], dare = DARES.find((q) => q.id === 'sky'), m = {}; assert.ok(high > 60); const e = run(s, 0.05, (n, q, i) => { i.hop = n === 0; }); assert.ok(e.of('dismount')[0].drop > 60); assert.equal(s.mode, 'air'); const h = s.steeds[0]; assert.ok(Math.abs(h.sky * SINK - high) < 3); assert.ok(Math.abs(h.p[1]) < 0.01); assert.equal(s.snapshot({}).near, 'chute'); assert.ok(!s.chute, 'nothing opens by itself');
  let slow = 0; const f = run(s, 12, (n, q, i) => { i.hop = !q.chute && q.high; if (q.mode === 'air') slow = Math.min(slow, q.v[1]); }); assert.equal(f.of('chute').length, 1); assert.ok(slow > -12.5, `falls at ${slow}`); assert.equal(f.of('bail').length, 0); assert.equal(s.mode, 'ground'); assert.equal(f.of('land')[0].height, 0, 'a parachute is not big air'); assert.ok(![...e, ...f].slice(0, 1).some((q) => dare.event(m, q, s)), 'not yet'); assert.ok(f.some((q) => dare.event(m, q, s)), 'the dare is done'); assert.ok(h.sky <= 0);
});
const water = (b) => { b.quad([-400, -9, 400], [400, -9, 400], [400, -9, -400], [-400, -9, -400], { mat: MAT.CONCRETE }); block(b, -8, 8, 0.01, -8, 8); };
test('both float, and whoever gets out swims', () => {
  for (const kind of ['car', 'heli']) {
    const s = make(kind, water); s.w.waters.push({ x0: -390, x1: 390, z0: -390, z1: 390, y: -6 }); ride(s); if (kind === 'heli') { run(s, 2, lift(1)); run(s, 3, gas); run(s, 12, lift(-1)); } else run(s, 6, gas); assert.equal(s.mode, 'foot', kind); assert.ok(s.p[2] > 9); assert.ok(s.p[1] < -5.9 && s.p[1] > -7, `${kind} at ${s.p[1]}`);
    if (kind === 'car') assert.ok(s.speed > 3 && s.speed < 9, `paddles at ${s.speed}`); run(s, 1.5, (n, q, i) => { i.hop = n === 0; }); assert.equal(s.mode, 'foot'); assert.ok(s.foot.swim, `${kind}: not swimming`); assert.ok(run(s, 0.3, (n, q, i) => { i.ride = n === 0; }).of('mount').length, `${kind}: back in from the water`);
  }
});
test('nobody walks or rolls through either', () => {
  for (const kind of ['car', 'heli']) for (const walk of [false, true]) { const s = make(kind); s.steeds[0].p = [0.05, 0, 9]; if (!walk) s.reset([0, 0, 0], 0, 9); let near = 9; run(s, 2.5, (n, q, i) => { i.hop = walk && n === 0; i.my = walk ? 1 : 0; const l = kind === 'car' ? 1.7 : 0.9, a = Math.max(-l, Math.min(l, q.p[2] - 9)); near = Math.min(near, Math.hypot(q.p[0] - 0.05, q.p[2] - 9 - a)); }); assert.ok(near > 0.8, `${kind}, ${walk ? 'walking' : 'rolling'}: ${near}`); assert.notEqual(s.mode, 'bail'); }
});
test('everybody fits: hips on the seat, head in the open, nothing but numbers', () => {
  for (const kind of ['car', 'heli']) for (const l of LOOKS) {
    const s = make(kind), view = new SkaterView({ actors: { add() {} } }, s.w, { look: l.id }), o = {}; s.goofy = LOOKS.indexOf(l) % 2 > 0; const i = emptyInput(); let low = 9, high = 0, side = 0;
    for (let n = 0; n < 400; n++) { i.ride = n === 0; i.my = n > 200 ? 1 : 0; i.lift = kind === 'heli' && n > 200 ? 0.5 : 0; s.step(STEP, i); s.drain(); if (n % 2) continue; s.snapshot(o); view.update(STEP * 2, o); const p = view.solver.P; assert.ok(p.every(Number.isFinite)); if (n > 160) { const y = p[B.hips * 3 + 1]; low = Math.min(low, y); high = Math.max(high, y); side = view.O[B.hips * 3]; } }
    assert.ok(s.foot.horse, l.id); const [a, b] = kind === 'car' ? [0.4, 0.75] : [0.95, 1.25]; assert.ok(low > a && high < b, `${l.id} in the ${kind}: hips from ${low.toFixed(2)} to ${high.toFixed(2)} m`); assert.ok(Math.abs(side - (kind === 'car' ? 0.38 : 0)) < 0.12, `${l.id} in the ${kind}: ${side.toFixed(2)} m to the left`);
  }
});
const d = await buildWorld({}), scene = { add() {} }, life = { r: { scene } };
test('each one is parked on level ground, clear of the other skaters, and can be taken away from there', () => {
  const R = new Rides(d.world, life), H = new Horses(d.world, life), all = [...H.list, ...R.list]; assert.equal(new Set(all.map((h) => h.id)).size, all.length); assert.ok(R.batch.car.tris < 3200 && R.batch.heli.tris < 3200, `${R.batch.car.tris} and ${R.batch.heli.tris} triangles`); assert.ok(RIDES.filter((r) => r.kind === 'car').length > 3 && RIDES.filter((r) => r.kind === 'heli').length > 2);
  for (const h of R.list) {
    if (h.kind === 'boat' || h.kind === 'squid' || h.kind === 'beluga') continue;      // afloat, or at the bottom of the sea: tests/sea.test.mjs
    for (const l of LINES) for (const q of [l.p, ...l.path]) if (Math.abs(q[1] - h.p[1]) < 3) assert.ok(Math.hypot(q[0] - h.p[0], q[2] - h.p[2]) > 2.5, `${h.id} is in the way at ${q}`);
    const s = new Skater(d.world, { swims: true, bounds: BOUNDS, lifts: d.lifts, steeds: all }), b = R.beside(h); s.reset(b.p, b.yaw); assert.ok(Math.abs(s.p[1] - h.p[1]) < 0.6, `${h.id}: beside it at ${s.p[1]}, not ${h.p[1]}`); run(s, 0.2, (n, q, i) => { i.hop = n === 0; }); assert.equal(ride(s).of('mount')[0]?.id, h.id, `${h.id} cannot be reached`);
    const from = [...s.p]; if (h.kind === 'heli') { run(s, 3, lift(1)); assert.ok(s.p[1] > from[1] + 15, `${h.id} rose to ${s.p[1]}`); run(s, 1.5, gas); } else { let far = 0; for (const k of [1, -1, 1]) { const at = [...s.p]; run(s, 2.4, (n, q, i) => { i.my = k; i.mx = k < 0 ? 0.5 : 0; far = Math.max(far, Math.hypot(q.p[0] - at[0], q.p[2] - at[2])); }); if (far > 12) break; } assert.ok(far > 12, `${h.id} gets ${far} m`); } assert.notEqual(s.mode, 'bail', h.id); const o = R.home.get(h.id); h.p = [...o.p]; h.yaw = o.yaw; h.sky = 0;
  }
});
test('one of each is within reach or in sight of the very first start', () => {
  const R = new Rides(d.world, life), q = d.spawns[0], s = new Skater(d.world, { steeds: R.list }); s.reset(q.p, q.yaw); run(s, 0.1, idle); assert.equal(s.snapshot({}).nearKind, 'car'); const h = R.nearest(q.p, null, 'heli'), dx = h.p[0] - q.p[0], dz = h.p[2] - q.p[2]; assert.ok(Math.hypot(dx, dz) < 6);
});
test('left behind they go home, but not while anyone is near', () => { const R = new Rides(d.world, life), h = R.list[0], home = [...h.p]; h.p = [h.p[0] + 30, h.p[1], h.p[2]]; R.stray({ p: [...h.p], mount: null }); assert.notDeepEqual(h.p, home); R.stray({ p: [h.p[0] + 400, 0, h.p[2]], mount: null }); assert.deepEqual([...h.p], home); });
test('drawing them: finite numbers, and nothing hidden behind the back is sent', () => {
  const R = new Rides(d.world, life), v = { mode: 'ground', p: [-60, 104, -453], v: [0, 0, 0], f: [0, 0, 1], up: [0, 1, 0], q: [0, 0, 0, 1], squash: 0, footAir: 0 }; R.update(1 / 60, v); R.draw(() => true, { x: -60, y: 105, z: -458 }, () => {}); for (const k of ['car', 'heli']) { const b = R.batch[k]; assert.ok(b.n > 0); for (const n in b.data) for (let i = 0; i < b.n; i++) assert.ok(Number.isFinite(b.data[n][i]), `${k} ${n}`); } assert.equal(R.batch.chute.n, 0); R.draw(() => false, { x: -60, y: 105, z: -458 }, () => {}); assert.equal(R.batch.car.n + R.batch.heli.n, 0);
  R.update(1 / 60, { ...v, mode: 'air', chute: true, airT: 1 }); R.draw(() => true, { x: -60, y: 105, z: -458 }, () => {}); assert.equal(R.batch.chute.n, 1);
});
