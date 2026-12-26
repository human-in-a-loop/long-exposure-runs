// Everything that moves by itself, run in plain Node: long traffic soak, trains, people, boxes and timing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Life } from '../src/life/index.js';
import { buildGraph, green } from '../src/life/traffic.js';
import { loopPoint, loopAt, loopLength } from '../src/life/trains.js';
import { findWays } from '../src/life/spots.js';
import { buildWorld } from '../src/world/index.js';
import { EL, ROADS, ROAD_W, XR, ZR, LANE, WHEEL } from '../src/world/layout.js';
import { G } from '../src/render/globals.js';
import { rng } from '../src/core/math.js';

const flat = (x, z) => (x < -303 ? -3 : z > -22 && z < 22 && x < 193 ? -6 : Math.abs(z) < 33 && x < 193 ? -4.5 : 0.15);
/** A renderer that draws nothing: camera, scene and particles are all Life asks for. */
function stub() {
  const m = new Float64Array(16), camera = { position: { x: 0, y: 2, z: 0 }, matrixWorld: { elements: m }, fov: 60, aspect: 2.16 }, bursts = { n: 0 };
  camera.aim = (x, y, z, yaw) => { camera.position.x = x; camera.position.y = y; camera.position.z = z; m[8] = -Math.sin(yaw); m[9] = 0; m[10] = -Math.cos(yaw); };
  return { camera, scene: { add() {} }, particles: { burst() { bursts.n++; } }, bursts };
}
const data = () => ({ world: { boxes: [], raycast: () => false }, groundAt: flat });
const viewAt = (x, z, vx = 0, vz = 0) => ({ p: [x, 0, z], v: [vx, 0, vz], mode: 'ground', height: 0, speed: Math.hypot(vx, vz) });
const finite = (o) => { for (const k of ['x', 'y', 'z', 'yaw']) assert.ok(Number.isFinite(o[k]), `${k} is ${o[k]}`); };
/** Do two flat boxes overlap? Separating axes. */
function overlap(a, b) {
  for (const [p] of [[a], [b]]) for (const e of [0, Math.PI / 2]) {
    const ax = Math.sin(p.yaw + e), az = Math.cos(p.yaw + e), reach = (q) => q.hz * Math.abs(Math.sin(q.yaw) * ax + Math.cos(q.yaw) * az) + q.hx * Math.abs(Math.cos(q.yaw) * ax - Math.sin(q.yaw) * az); if (Math.abs((a.x - b.x) * ax + (a.z - b.z) * az) > reach(a) + reach(b)) return false;
  } return true;
}

test('the lane graph covers every road except the jump', () => {
  const { lanes, nodes } = buildGraph(); assert.equal(lanes.length, ROADS.filter((r) => !r.jump).length * 2); for (const n of nodes) assert.ok(n.out.some(Boolean) && n.arms >= 1);
  for (const L of lanes) assert.ok(!(L.x > -47 && L.x < -33 && L.z > -40 && L.z < 40 && L.d % 2 === 0), 'nobody drives onto the stuck bridge');
});

test('ten minutes of traffic: in lane, no overlaps, no jumps in view, no jam', () => {
  const R = stub(), d = data(), L = new Life(R, d), T = L.traffic, r = rng(3); let px = 0, pz = 80, yaw = 0, moved = 0, spawned = 0; const last = T.cars.map(() => [0, 0]), still = T.cars.map(() => 0); let worst = 0, stops = 0;
  const v = viewAt(px, pz), dt = 1 / 30;
  for (let i = 0; i < 10 * 60 * 30; i++) {
    // the skater cruises round the blocks on the pavement side and looks around
    if (i % 90 === 0) yaw += (Math.floor(r() * 3) - 1) * Math.PI / 2; let nx = px + Math.sin(yaw) * 7 * dt, nz = pz + Math.cos(yaw) * 7 * dt; if (Math.abs(nx) > 270 || nz < -190 || nz > 270) { yaw += Math.PI / 2; nx = px; nz = pz; } px = nx; pz = nz;
    // keep off the asphalt so nobody has to stop for us
    const off = (q, list) => { for (const c of list) if (Math.abs(q - c) < 9) return c + (q < c ? -9 : 9); return q; }; v.p[0] = off(px, XR); v.p[2] = off(pz, ZR); v.v[0] = 0; v.v[2] = 0; R.camera.aim(v.p[0], 2, v.p[2], yaw); L.update(dt, v);
    for (const c of T.cars) {
      const [x, z] = last[c.i], step = Math.hypot(c.x - x, c.z - z); if (i > 0 && step > 2) { spawned++; assert.ok(!L._inView(c.x, c.z, 0) || Math.hypot(c.x - v.p[0], c.z - v.p[2]) > 180, `car ${c.i} popped up in view at ${c.x | 0},${c.z | 0}`); }
      last[c.i][0] = c.x; last[c.i][1] = c.z; if (i % 10) continue; finite(c); still[c.i] = c.v < 0.05 ? still[c.i] + 1 : 0; stops = Math.max(stops, still[c.i]); moved += c.v;
      // the middle of the body: 3.3 m from a road's middle, or inside a crossing
      const dx = Math.min(...XR.map((q) => Math.abs(c.x - q))), dz = Math.min(...ZR.map((q) => Math.abs(c.z - q))), inX = dx < 10.5 && dz < 10.5; if (!inX) worst = Math.max(worst, Math.min(Math.abs(dx - LANE), Math.abs(dz - LANE)));
    }
    if (i % 5 === 0) for (let a = 0; a < T.cars.length; a++) for (let b = a + 1; b < T.cars.length; b++) { const p = T.cars[a], q = T.cars[b]; if (Math.abs(p.x - q.x) < 11 && Math.abs(p.z - q.z) < 11) assert.ok(!overlap(p, q), `${p.K.id} ${p.i} and ${q.K.id} ${q.i} overlap at ${p.x.toFixed(1)},${p.z.toFixed(1)} t ${(i * dt).toFixed(1)}`); }
  }
  const mean = moved / (10 * 60 * 3 * T.cars.length); assert.ok(worst < 0.05, `off lane by ${worst}`); assert.ok(stops / 3 < 60, `longest wait ${stops / 3} s`); assert.ok(mean > 3.5, `mean speed ${mean}`); console.log(`  traffic: mean ${mean.toFixed(1)} m/s, longest wait ${(stops / 3).toFixed(0)} s, brought back ${spawned} times`);
});

test('a skater standing in the lane stops the traffic and hears a horn', () => {
  const L = new Life(null, data()), T = L.traffic, heard = []; L.onEvent = (e) => heard.push({ type: e.type, kind: e.kind }); const v = viewAt(40 - LANE, 80), box = {}; let min = 1e9;
  for (let i = 0; i < 90 * 60; i++) { L.update(1 / 60, v); for (const c of T.cars) { const dx = v.p[0] - c.x, dz = v.p[2] - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), lx = Math.abs(dx * q - dz * s) - c.hx, lz = Math.abs(dx * s + dz * q) - c.hz; min = Math.min(min, Math.max(lx, lz)); if (c.horn > 0) box.horn = L.d.world.boxes.some((b) => b.ref === c && b.horn > 0); } }
  const honks = heard.filter((e) => e.type === 'honk').length; assert.ok(min > 0.2, `a car came within ${min}`); assert.ok(honks >= 1 && honks < 40, `${honks} honks`); assert.ok(box.horn, 'the box tells the sound where the horn is'); console.log(`  nearest bumper ${min.toFixed(2)} m, ${honks} honks in 90 s`);
});

test('boxes match the bodies and stay near the skater', () => {
  const d = data(), L = new Life(stub(), d), v = viewAt(40, 60); for (let i = 0; i < 900; i++) L.update(1 / 60, v); L.cull = false; L.update(1 / 60, v); const kinds = new Set();
  for (const b of d.world.boxes) { finite(b); kinds.add(b.kind); assert.ok(Math.hypot(b.x - 40, b.z - 60) < (b.kind === 'train' ? 150 : 60.5)); assert.ok(['car', 'bus', 'train', 'boat'].includes(b.kind)); }
  for (const c of L.traffic.cars) { const K = L.fleet[c.kind], g = K.batch.g.boundingBox; assert.ok(Math.abs(g.max.z - c.box.hz) < 0.15 && Math.abs(g.min.z + c.box.hz) < 0.15, `${K.id} length`); assert.ok(Math.abs(c.box.x - c.x) + Math.abs(c.box.z - c.z) < 1e-6 && c.box.yaw === c.yaw); assert.ok(c.box.y - c.box.hy < c.y + 0.01 && c.box.hy * 2 > 0.9); }
  let n = 0; for (const K of L.fleet) { const a = K.batch.data.iPos; for (let i = 0; i < K.count; i++, n++) assert.ok(L.traffic.cars.some((c) => Math.abs(c.x - a[i * 4]) < 0.01 && Math.abs(c.z - a[i * 4 + 2]) < 0.01)); } assert.equal(n, L.traffic.cars.filter((c) => c.lane).length);
  L.enable(false); L.update(1 / 60, v); assert.ok(!d.world.boxes.some((b) => b.kind === 'car' || b.kind === 'bus')); assert.ok(L.fleet.every((k) => !k.batch.mesh.visible)); L.enable(true); L.update(1 / 60, v); assert.ok(L.fleet.some((k) => k.batch.mesh.visible));
});

test('cars roll over a ramp left in the road', () => {
  const d = data(); d.world.extra = [{}]; d.world.raycast = (x, y, z, dx, dy, dz, max, h) => { if (dy > -1 || Math.abs(x - 40) > 7 || z < 74 || z > 78) return false; h.y = (z - 74) * 0.25; return true; }; const L = new Life(null, d), v = viewAt(52, 90); let up = 0, tip = 0;
  for (let i = 0; i < 60 * 60; i++) { L.update(1 / 60, v); for (const c of L.traffic.cars) { up = Math.max(up, c.up); tip = Math.max(tip, Math.abs(c.tip)); assert.ok(c.up >= 0 && c.up <= 1.4); } } assert.ok(up > 0.3 && tip > 0.1, `up ${up}, tip ${tip}`); assert.ok(L.traffic.cars.some((c) => c.up === 0));
});

test('trains stay on their tracks, never touch and wait at both stations', () => {
  const L = new Life(null, data()), T = L.trains, v = viewAt(0, 0), stops = new Set(); let near = 1e9, jolt = 0; const was = T.trains.map((t) => t.v);
  for (let i = 0; i < 60 * 60 * 6; i++) {
    T.update(1 / 60, 1, null, v); T.trains.forEach((t, k) => { if (t.v > 0.8) jolt = Math.max(jolt, Math.abs(t.v - was[k]) * 60); was[k] = t.v; if (t.wait > 0) stops.add(`${k}:${t.stop}`); });
    if (i % 6) continue; for (const a of T.trains[0].cars) { finite(a); for (const b of T.trains[1].cars) { if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 16) { assert.ok(!overlap(a.box, b.box), `trains touch at ${a.x | 0},${a.z | 0}`); near++; } } }
  }
  assert.equal(stops.size, 4); assert.ok(jolt < 2.4, `acceleration ${jolt}`); assert.equal(T.trains[0].cars[0].y, EL.y);
});

test('people hop clear of a fast skater and cheer a big landing', () => {
  const d = data(), L = new Life(stub(), d), C = L.crowd, v = viewAt(-160, 118); L.r.camera.aim(-160, 2, 118, 0); L.update(1 / 60, v); assert.ok(C.people.filter((q) => q.on).length > 40);
  // ride straight down a busy pavement at 11 m/s again and again
  let close = 1e9, hops = 0; L.onEvent = (e) => { if (e.type === 'dodge') hops++; }; const w = C.ways.find((q) => q.len > 55 && Math.hypot(q.ax + 160, q.az - 118) < 70); const ux = (w.bx - w.ax) / w.len, uz = (w.bz - w.az) / w.len;
  for (let lap = 0; lap < 30; lap++) for (let s = -10; s < w.len + 5; s += 11 / 60) { v.p[0] = w.ax + ux * s; v.p[1] = 0.15; v.p[2] = w.az + uz * s; v.v[0] = ux * 11; v.v[2] = uz * 11; L.update(1 / 60, v); if (s > 6) for (const q of C.people) if (q.on && q.hop < 0.9) close = Math.min(close, Math.hypot(q.x - v.p[0], q.z - v.p[2])); }
  assert.ok(hops > 3, `${hops} hops`); assert.ok(close > 0.55, `someone was ${close.toFixed(2)} m away`); console.log(`  ${hops} hops, closest ${close.toFixed(2)} m`);
  const fan = C.people.filter((q) => q.on && !q.still).sort((a, b) => Math.hypot(a.x - v.p[0], a.z - v.p[2]) - Math.hypot(b.x - v.p[0], b.z - v.p[2]))[0]; v.p[0] = fan.x + 6; v.p[1] = fan.y; v.p[2] = fan.z; v.v[0] = v.v[2] = 0;
  for (const [mode, height] of [['air', 2.6], ['air', 1], ['ground', 0]]) { v.mode = mode; v.height = height; L.update(1 / 60, v); } assert.ok(C.people.some((q) => q.cheer > 0), 'cheering');
  for (const q of C.people) { finite(q); if (q.on && !q.still) assert.ok(q.hop < 2.5); }
});

test('ways keep off missing ground', () => { for (const w of findWays({}, flat)) { assert.ok(w.len >= 8); assert.ok(Math.abs(w.ya - w.yb) < 6); } });

test('runs with parts missing, a frozen skater, odd time steps and at night', () => {
  G.uNight.value = 1; const R = stub(), L = new Life(R, { world: { boxes: [] }, groundAt: () => -6 }), v = viewAt(0, 0); for (const dt of [0, 0.5, 1e-4, 0.1, 0.016]) for (let i = 0; i < 400; i++) L.update(dt, v); assert.ok(L.nGlow > 28 && L.nGlow <= 190); for (const b of L.birds.birds) finite(b); for (const x of L.rig.m) assert.ok(Number.isFinite(x)); for (const b of L.boats.list) finite(b); G.uNight.value = 0; assert.ok(WHEEL.cabins === L.wheel.cabins.length);
});

test('cheap enough', () => {
  G.uNight.value = 1; const R = stub(), L = new Life(R, data()), v = viewAt(-50, 110, 6, 0); R.camera.aim(-54, 2, 110, Math.PI / 2); for (let i = 0; i < 1500; i++) L.update(1 / 60, v); let best = 1e9; for (let k = 0; k < 6; k++) { const t = performance.now(); for (let i = 0; i < 500; i++) L.update(1 / 60, v); best = Math.min(best, (performance.now() - t) / 500); } G.uNight.value = 0;
  let calls = 0, tris = 0; for (const b of [...L.fleet.map((k) => k.batch), L.trains.batch, L.birds.batch, L.crowd.batch, L.crowd.dogs.batch, L.decals, ...(L.stable ? [L.stable.batch] : []), ...(L.garage ? Object.values(L.garage.batch) : [])]) if (b.n) { calls++; tris += b.n * b.tris; } calls += 2; tris += L.rig.mesh.geometry.drawRange.count / 3 + L.nGlow * 2; console.log(`  people ${L.crowd.batch.n} x ${L.crowd.batch.tris}, cars ${L.fleet.map((k) => k.count + ' x ' + k.batch.tris).join(', ')}, birds ${L.birds.batch.n}`); console.log(`  ${best.toFixed(3)} ms per frame, ${calls} draw calls, ${Math.round(tris)} triangles`); assert.ok(best < 1.4); assert.ok(calls <= 14); assert.ok(tris < 60000);
});

/** Is a point inside this box, seen from above, with m metres to spare? */
const inBox = (b, x, z, m = 0) => { const dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return Math.abs(dx * c - dz * s) < b.hx + m && Math.abs(dx * s + dz * c) < b.hz + m; };

test('nobody pulls out in front of a skater at full tilt', () => {      // down the hill, up Halsted, and off the roofs: those come down out of the sky for the first second
  const L = new Life(null, data()), T = L.traffic, r = rng(5), main = T.nodes.find((n) => n.x === 40 && n.z === 40); let asked = 0;
  for (const [from, to, speed, sky] of [[[40, -300], [40, 285], 27, 0], [[120, 370], [120, -205], 21, 0], [[11.8, 135.6], [58, -20], 24, 29]]) for (let k = 0; k < 7; k++) {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / len, uz = (to[1] - from[1]) / len, o = r.range(-0.6, 0.6), v = viewAt(from[0], from[1]); for (let t = 0; t < 4 + r() * 20; t += 1 / 30) L.update(1 / 30, v);
    v.v[0] = ux * speed; v.v[2] = uz * speed; v.speed = speed; for (let s = 0; s < len; s += speed / 60) {
      v.p[0] = from[0] + ux * s - uz * o; v.p[2] = from[1] + uz * s + ux * o; v.p[1] = Math.max(0, (sky - s) * 0.6); v.v[1] = v.p[1] ? -speed * 0.6 : 0; v.mode = v.p[1] ? 'air' : 'ground'; L.update(1 / 60, v); if (s > 4 && v.p[1] < 1.6) for (const c of T.cars) assert.ok(!c.lane || !inBox(c.box, v.p[0], v.p[2], 0.3), `${c.K.id} hit the skater at ${v.p[0] | 0},${v.p[2] | 0}`);
      const left = (main.x - v.p[0]) * ux + (main.z - v.p[2]) * uz; if (from[0] === 40 && left > 2 && left < 80) { asked++; assert.equal(green(main, 1, T.t), 0, 'cross traffic has red'); assert.ok(green(main, 0, T.t) > 0, 'the avenue has green'); }
    }
  }
  assert.ok(asked > 500);
});

test('trains keep clear of a skater on their track, whichever way they are going', () => {
  for (const off of EL.tracks) for (let s = 0; s < loopLength(off); s += 7.3) { const [x, z] = loopPoint(s, off), q = loopAt(x, z, off), l = loopLength(off), e = Math.abs(q[0] - s) % l; assert.ok(Math.min(e, l - e) < 1e-6 && Math.abs(q[1]) < 1e-6, `${s} came back as ${q[0]}`); }
  for (const k of [0, 1]) for (const [ahead, speed] of [[40, 4], [57, -8.5], [12, 0]]) {
    const L = new Life(null, data()), t = L.trains.trains[k], away = viewAt(0, 0); for (let i = 0; i < 9000 && !(t.wait <= 0 && t.v > 10 && Math.abs(t.cars[0].x) < 60); i++) L.trains.update(1 / 60, 0, null, away);
    const nose = 2 * (t.cars[0].box.hz + 0.4) * 2 - 0.4, v = viewAt(0, 0), touch = () => t.cars.some((c) => inBox(c.box, v.p[0], v.p[2], 0.3)); let at = t.s + t.dir * (nose + ahead), honks = 0; L.trains.events = (e) => { if (e === 'honk') honks++; }; v.p[1] = 7.2; if (speed === 0) at += t.dir * 26;
    for (let i = 0; i < 60 * 14; i++) { at += t.dir * speed / 60; const [x, z, yaw] = loopPoint(at, t.off); v.p[0] = x; v.p[2] = z; v.v[0] = Math.sin(yaw) * speed * t.dir; v.v[2] = Math.cos(yaw) * speed * t.dir; L.trains.update(1 / 60, 0, null, v); assert.ok(!touch(), `train ${k} touched a skater going ${speed} m/s after ${(i / 60).toFixed(1)} s`); }
    assert.ok(honks > 0, 'it says so'); if (speed < 0) assert.ok(t.v < -7, `backing away at ${t.v}`); let best = 0; for (let i = 0; i < 60 * 30; i++) { L.trains.update(1 / 60, 0, null, away); best = Math.max(best, t.v); } assert.ok(best > 5, 'and then it carries on');
  }
});

test('a fallen skater is neither run over nor knocked down again on getting up', () => {
  const d = data(), L = new Life(null, d), T = L.traffic, v = { ...viewAt(40 - LANE, 80), mode: 'bail', bailT: 3 }; for (let i = 0; i < 60 * 60; i++) { L.update(1 / 60, v); if (i > 200) for (const c of T.cars) assert.ok(!inBox(c.box, v.p[0], v.p[2], 0.2), `${c.K.id} rolled over somebody`); }
  const c = L.trains.trains[0].cars[1]; v.p[1] = 7.2; v.p[0] = c.x; v.p[2] = c.z; L.update(1 / 60, v); assert.ok(d.world.boxes.includes(c.box)); v.mode = 'ground'; L.update(1 / 60, v); assert.ok(!d.world.boxes.includes(c.box), 'free to walk out of it'); v.p[0] += 9 * Math.cos(c.yaw); v.p[2] -= 9 * Math.sin(c.yaw); L.update(1 / 60, v); assert.ok(d.world.boxes.includes(c.box), 'solid again once they are out');
});

const real = await buildWorld({}), city = new Life(null, real);
test('company at every start point, and nobody in the way of the first push', () => {
  for (const s of real.spawns.filter((q) => !q.isle)) {
    const a = s.yaw * Math.PI / 180, S = Math.sin(a), C = Math.cos(a), v = viewAt(s.p[0], s.p[2]); v.p[1] = s.p[1]; let near = 0; for (let i = 0; i < 150; i++) { city.update(1 / 30, v); if (i % 25) continue; near = 0;
      for (const q of [...city.crowd.people.filter((q) => q.on), ...city.crowd.dogs.list.filter((g) => g.on)]) { const x = q.x - s.p[0], z = q.z - s.p[2], f = x * S + z * C, l = Math.abs(x * C - z * S); if (Math.hypot(x, z) < 70 && Math.abs(q.y - s.p[1]) < 60) near++; assert.ok(!(f > 0.5 && f < 25 && l < 1.8 && q.y < s.p[1] + 3 && q.y > s.p[1] - 4 - f * 1.2), `somebody stands ${f.toFixed(1)} m ahead of ${s.id}`); } }
    assert.ok(near > 0, `nobody at ${s.id}`);
  }
  for (const q of city.crowd.stands) assert.ok(!(q.y > -1 && q.y < 0.1 && ROADS.some((r) => Math.abs((r.axis === 'z' ? q.x : q.z) - r.c) < ROAD_W / 2 && (r.axis === 'z' ? q.z : q.x) > r.a && (r.axis === 'z' ? q.z : q.x) < r.b)), `somebody stands in the road at ${q.x | 0},${q.z | 0}`);
  for (const g of city.crowd.dogs.list) { finite(g); if (g.on) assert.ok(Math.hypot(g.x - g.o.x, g.z - g.o.z) < 3.2, 'the lead is not that long'); }
});

test('cars pull over for somebody racing along their lane, and touch nothing while they do', () => {
  const race = (L, axis, c, from, to, off, speed, each) => {                   // blind, straight down a road, off metres right of its middle
    const v = viewAt(0, 0), dir = Math.sign(to - from), put = (u) => { v.p[0] = axis === 'z' ? c - dir * off : u; v.p[2] = axis === 'z' ? u : c + dir * off; }; put(from); for (let i = 0; i < 160; i++) L.update(1 / 30, v);
    v.v[axis === 'z' ? 2 : 0] = dir * speed; v.speed = speed; for (let u = from; (to - u) * dir > 0; u += dir * speed / 60) { put(u); L.update(1 / 60, v); if (each(v) === false) return; }
  };
  const L = new Life(null, data()); let hits = 0; for (let k = 0; k < 14; k++) race(L, 'z', 40, -300 - k * 9, 285, LANE + (k % 3 - 1) * 0.3, 24, (v) => { if (v.p[2] > -290 && L.traffic.cars.some((c) => c.lane && inBox(c.box, v.p[0], v.p[2], 0.3) && Math.hypot(v.v[0] - c.vx, v.v[2] - c.vz) > 3.8)) { hits++; return false; } });
  assert.ok(hits <= 5, `${hits} of 14 blind rides down the lane ended in a boot`);
  const W = real.world, h = {}, r = rng(4), roads = ROADS.filter((q) => !q.jump); let over = 0, most = 0; for (let k = 0; k < 22; k++) {
    const R = roads[Math.floor(r() * roads.length)], line = roads.filter((q) => q.axis === R.axis && q.c === R.c), a = Math.min(...line.map((q) => q.a)), b = Math.max(...line.map((q) => q.b)), rev = k % 2; let n = 0;
    race(city, R.axis, R.c, rev ? b : a, rev ? a : b, [LANE, -LANE, 0][k % 3] + r.range(-0.8, 0.8), r.range(12, 26), () => { if (n++ % 6) return; for (const c of city.traffic.cars) { if (!c.lane || !c.side) continue; over++; most = Math.max(most, Math.abs(c.side)); const S = Math.sin(c.yaw), C = Math.cos(c.yaw), l = c.hz * 2; for (const x of [-c.hx, c.hx]) for (const y of [0.45, 1.2]) assert.ok(!W.raycast(c.x + C * x - S * c.hz, c.y + y, c.z - S * x - C * c.hz, S, 0, C, l, h), `${c.K.id} scrapes something at ${h.x?.toFixed(1)},${h.y?.toFixed(1)},${h.z?.toFixed(1)}`); } });
  }
  assert.ok(over > 800 && most > 1.8 && most < 2.7, `${over} looks, up to ${most.toFixed(2)} m`); console.log(`  ${hits} of 14 hit, ${over} looks at cars that had pulled over by up to ${most.toFixed(2)} m`);
});

test('the widest vehicles fit every lane and every turn of the finished city', () => {
  const T = city.traffic, h = {}, W = real.world; let n = 0; for (const id of ['bus', 'gulper']) {
    const src = T.cars.find((c) => c.K.id === id), car = {}; for (const lane of T.lanes) for (const turn of [0, 1, 3]) {
      const next = lane.to.out[(lane.d + turn) % 4]; if (!next) continue; Object.assign(car, src, { lane, prev: null, turn, next, lean: 0, yaw: 0, v: 5 });
      for (let s = turn ? lane.len - 6 : 6; s < lane.len + 16; s += 1) { car.s = s; T._pose(car, 1); n++; const S = Math.sin(car.yaw), C = Math.cos(car.yaw), l = car.hz * 2; for (const x of [-car.hx, car.hx]) for (const y of [0.45, 1.6]) { const x0 = car.x + C * x - S * car.hz, z0 = car.z - S * x - C * car.hz; assert.ok(!W.raycast(x0, car.y + y, z0, S, 0, C, l, h) && !W.raycast(x0 + S * l, car.y + y, z0 + C * l, -S, 0, -C, l, h), `${id} scrapes something at ${h.x?.toFixed(1)},${h.y?.toFixed(1)},${h.z?.toFixed(1)}`); } }
    }
  } assert.ok(n > 5000, `${n} places`); console.log(`  ${n} places tried`);
});
