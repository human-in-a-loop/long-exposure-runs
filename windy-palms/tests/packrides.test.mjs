// The add-on vehicles: each one is got into, driven in its own way, and got out of again, on land, in the air and at sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { RIDEKIT } from '../src/packs/registry.js';
import { Effects } from '../src/effects.js';
import '../src/packs/rides/balloon.js';
import { RAMPS } from '../src/packs/rides/jetski.js';
import '../src/packs/rides/submarine.js';
import '../src/packs/rides/hovercraft.js';
import '../src/packs/rides/dirtbike.js';
import '../src/packs/rides/seaplane.js';
import '../src/packs/rides/pelican.js';
import '../src/packs/rides/monster.js';

const ground = (b, s = 500) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const block = (b, x0, x1, y1, z0, z1) => b.box(x0, 0, z0, x1, y1, z1, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' });
/** Open sea with a bed far below, and a jetty at y 1 from z -60 to -50. */
const sea = (b) => { b.quad([-900, -60, 900], [900, -60, 900], [900, -60, -900], [-900, -60, -900], { mat: MAT.CONCRETE }); };
function make(kind, f = ground, y = 0, wet = false, more = []) {
  const { w } = makeWorld(f); if (wet) w.waters.push({ x0: -890, x1: 890, z0: -890, z1: 890, y: -6 });
  const at = wet ? -6 : y, h = { id: 'a', name: 'A', kind, p: [0, at, 2.5], yaw: 0 }, s = new Skater(w, { swims: true, steeds: [h, ...more] });
  s.reset([0, wet ? -7.2 : y, 0], 0); if (wet) { s.mode = 'foot'; s.foot = { air: 0, jumped: false, phase: 0, skid: 0, climb: null, press: 0, t: 0, tap: 0, swim: 1, wy: -6, burst: 0, dive: 0 }; } return s;
}
// every event also goes through the game's own sparks and splashes: one with a missing position would stop the game
const fx = new Effects({ particles: new Proxy({}, { get: () => () => {} }), camera: {}, scene: { add() {} } });
const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) {
    f(n, s, i); s.step(STEP, i); const now = s.drain(); for (const e of now) fx.event(e, s); ev.push(...now); i.jump = i.ride = i.hop = false;
    assert.ok([...s.p, ...s.v, ...s.f, ...s.up].every(Number.isFinite), `NaN in ${s.foot?.horse?.kind}`);
  }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
const get = (s) => { const e = run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.id, 'a', 'got in'); return e; };
const out = (s) => run(s, 0.25, (n, q, i) => { i.hop = n === 0; });
const set = (o) => (n, q, i) => Object.assign(i, o);
const tap = (at = 0) => (n, q, i) => { i.jump = n === at; };

test('every one says what it is, waits somewhere, and has something to draw', () => {
  for (const K of Object.values(RIDEKIT)) {
    assert.ok(K.name && K.button && K.icon.startsWith('<svg') && K.tip && K.arrive && K.leave, K.kind);
    assert.equal(K.near.length, 4, K.kind); assert.ok(K.spots.length >= 2 && K.spots.every((q) => q.at.length === 4 && q.name), K.kind);
    assert.ok(!/\u2014/.test([K.name, K.button, K.tip, K.arrive, K.leave, ...K.near, ...K.spots.map((q) => q.name)].join(' ')), `a long dash in ${K.kind}`);
    assert.equal(typeof K.step, 'function'); assert.ok(K.view || K.model); assert.ok(K.camera && K.pose && K.form);
  }
});

test('balloon: burner up, vent down, a sandbag, the wind, and a soft landing', () => {
  const s = make('balloon'), e = get(s); assert.equal(e.of('mount')[0]?.kind, 'balloon');
  run(s, 2, set({})); assert.ok(s.p[1] < 0.05 && s.foot.air === 0, 'waits on the ground');
  const up = run(s, 8, set({ lift: 1 })); assert.equal(up.of('takeoff').length, 1); assert.ok(s.p[1] > 25, `climbed to ${s.p[1]}`); assert.ok(up.of('flame').length > 20, 'the burner roars');
  run(s, 2, set({})); const y = s.p[1], vy = s.v[1]; run(s, 0.05, tap()); assert.ok(s.v[1] > vy + 3, `a sandbag gives it a lift: ${vy} to ${s.v[1]}`); assert.equal(s.foot.bags, 2);
  const x0 = [...s.p]; const f = run(s, 14, set({})); assert.ok(Math.hypot(s.p[0] - x0[0], s.p[2] - x0[2]) > 15, 'the wind carries it'); assert.ok([...up, ...f].some((q) => q.type === 'note' && /wind/i.test(q.text)), 'and says which way');
  assert.ok(Math.abs(s.p[1] - y) < 25, 'and it more or less holds its height');
  const d = run(s, 40, set({ lift: -1 })); assert.equal(d.of('touchdown').length, 1, 'it lands'); assert.ok(d.of('touchdown')[0].speed < 2.5, `softly: ${d.of('touchdown')[0].speed}`); assert.equal(s.foot.air, 0); assert.ok(Math.abs(s.p[1]) < 0.05);
  assert.equal(s.foot.bags, 3, 'sandbags topped up');
  out(s); assert.equal(s.mode, 'foot'); assert.ok(!s.foot.horse && !s.foot.swim); assert.ok(Math.abs(s.steeds[0].p[1]) < 0.05, 'left standing');
});
test('balloon: jumping out up there opens a parachute, and it comes down by itself', () => {
  const s = make('balloon'); get(s); run(s, 12, set({ lift: 1 })); assert.ok(s.p[1] > 40);
  const e = out(s); assert.equal(e.of('dismount').length, 1); assert.equal(s.foot, null); assert.equal(s.mode, 'air'); assert.ok(s.high); const h = s.steeds[0]; assert.ok(h.sky > 0 && h.p[1] < 1, 'on its way down');
});
test('balloon: it floats, and whoever gets out swims', () => {
  const s = make('balloon', sea, 0, true); get(s); run(s, 4, set({ lift: 1 })); assert.ok(s.p[1] > -2); run(s, 14, set({ lift: -1 })); assert.ok(Math.abs(s.p[1] + 6.3) < 0.1, `on the water: ${s.p[1]}`); out(s); assert.ok(s.foot.swim, 'in the sea');
});

test('jet ski: fast, turns, hops, flips and spins, and a ramp throws it', () => {
  const s = make('jetski', sea, 0, true); assert.equal(get(s).of('mount')[0]?.kind, 'jetski'); run(s, 3, set({ my: 1 })); assert.ok(s.speed > 28, `goes ${s.speed}`); assert.ok(Math.abs(s.p[1] + 6) < 0.05);
  const x = s.p[0]; run(s, 0.8, set({ mx: 1, my: 1 })); assert.ok(s.p[0] < x - 3, 'the stick to the right turns right'); run(s, 1.5, set({ my: 1 }));
  let top = -9; const e = run(s, 1.6, (n, q, i) => { i.my = 1; i.jump = n === 0; top = Math.max(top, q.p[1]); }); assert.equal(e.of('carHop').length, 1); assert.ok(top > -4, `hops to ${top}`); assert.equal(s.foot.air, 0);
  let low = 1; run(s, 0.05, tap()); const f = run(s, 2, (n, q, i) => { i.my = -1; low = Math.min(low, q.up[1]); }); assert.ok(low < -0.8, `over it goes: ${low}`); assert.ok(f.of('zone').some((q) => /Backflip/.test(q.name)), 'and lands it'); assert.ok(s.foot?.horse, 'still aboard');
  const [rx, rz, a] = RAMPS[0]; Object.assign(s, { p: [rx - Math.sin(a) * 40, -6, rz - Math.cos(a) * 40] }); s.foot.yaw = a; s.v = [0, 0, 0]; let up = -9; const g = run(s, 3, (n, q, i) => { i.my = 1; up = Math.max(up, q.p[1]); });
  assert.ok(g.of('boatAir').length >= 1, 'off the ramp'); assert.ok(up > -2.5, `high: ${up}`);
  out(s); assert.ok(!s.foot?.horse); assert.ok(s.foot.swim || s.foot.air > 0); run(s, 2); assert.ok(s.foot.swim, 'in the water');
});

test('jet ski: the beach stops it, and a jump up the sand does not go through', () => {
  const beach = (b) => { sea(b); b.quad([-99, -9, 30], [-99, -4, 50], [99, -4, 50], [99, -9, 30], { mat: MAT.CONCRETE }); b.quad([-99, -4, 50], [-99, -4, 400], [99, -4, 400], [99, -4, 50], { mat: MAT.CONCRETE }); };
  const s = make('jetski', beach, 0, true); get(s); run(s, 4, set({ my: 1 })); assert.ok(s.p[2] < 46 && s.p[1] > -6.2, `stopped at the shore: ${s.p}`);
  s.p = [0, -6, 0]; s.foot.yaw = 0; s.v = [0, 0, 0]; let low = 0; run(s, 2.2, (n, q, i) => { i.my = 1; i.jump = q.p[2] > 24 && q.p[2] < 27; if (q.p[2] > 52 && q.foot?.horse) low = Math.min(low, q.p[1] + 4); });
  assert.ok(low > -0.2, `under the sand by ${low}`);
  // run aground, it can be nudged back into the sea and ridden off
  run(s, 1); if (!s.foot?.horse) { const h = s.steeds[0]; s.p = [h.p[0], h.p[1], h.p[2]]; get(s); }
  s.p = [0, -4.8, 46]; s.foot.yaw = Math.PI; s.v = [0, 0, 0]; run(s, 0.3); run(s, 8, set({ my: 1 })); assert.ok(s.p[2] < 25 && s.speed > 15, `back at sea: ${s.p[2].toFixed(1)} at ${s.speed.toFixed(1)}`);
});

test('submarine: dives, hangs there, pings, rises, bursts out, and lets a diver out down below', () => {
  const s = make('sub', sea, 0, true); assert.equal(get(s).of('mount')[0]?.kind, 'sub'); s.p = [-800, -6.45, 0]; run(s, 2, set({ my: 1 })); assert.ok(s.speed > 9, `goes ${s.speed}`); assert.ok(Math.abs(s.p[1] + 6.45) < 0.05, `on top: ${s.p[1]}`);
  run(s, 4, set({ lift: -1 })); assert.ok(s.foot.under && s.p[1] < -20, `down to ${s.p[1]}`); run(s, 3, set({})); const y = s.p[1]; run(s, 2); assert.ok(Math.abs(s.p[1] - y) < 0.4, 'hangs where it is');
  const p = run(s, 0.3, tap()); assert.ok(p.of('note').some((q) => /Ping!/.test(q.text)), 'sonar');
  run(s, 30, set({ lift: -1 })); assert.ok(s.p[1] > -60 && s.p[1] < -57, `stops at the bed: ${s.p[1]}`);
  out(s); assert.equal(s.mode, 'foot'); assert.ok(!s.foot.horse && s.foot.swim && s.foot.dive, 'a diver now'); assert.ok(s.p[1] < -50);
  const h = s.steeds[0]; assert.ok(h.p[1] < -50, 'the sub stays down'); run(s, 0.5, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.kind, 'sub', 'and can be got back into');
  const up = run(s, 12, (n, q, i) => { i.lift = 1; i.jump = q.p[1] > -22 && q.foot.boost <= 0; }); assert.ok(up.of('zone').some((q) => q.name === 'Breach!'), 'clears the water'); assert.ok(s.p[1] <= -6.4);
  out(s); assert.ok(s.foot.swim && !s.foot.dive, 'out on the surface');
});

test('hovercraft: drives, hops, slides off a ledge, crosses on to the sea and bounces off walls', () => {
  // land to z 40, then a metre drop to the sea
  const coast = (b) => { b.quad([-99, -60, 900], [99, -60, 900], [99, -60, 40], [-99, -60, 40], { mat: MAT.CONCRETE }); b.box(-99, -60, -99, 99, -5, 40, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' }); };
  const s = make('hovercraft', coast, -5); s.w.waters.push({ x0: -390, x1: 390, z0: 40, z1: 390, y: -6 }); assert.equal(get(s).of('mount')[0]?.kind, 'hovercraft');
  const e = run(s, 5, set({ my: 1 })); assert.ok(s.p[2] > 60 && Math.abs(s.p[1] + 6) < 0.1, `over the edge and on the water: ${s.p}`); assert.ok(s.speed > 15, `still going: ${s.speed}`); assert.equal(e.of('crash').length, 0);
  run(s, 1, set({ mx: 1 })); run(s, 6); assert.ok(s.speed < 3, `runs down: ${s.speed}`);
  let top = -9; run(s, 1.5, (n, q, i) => { i.jump = n === 0; top = Math.max(top, q.p[1]); }); assert.ok(top > -5, `hops: ${top}`);
  out(s); assert.ok(!s.foot.horse && s.foot.swim, 'off into the sea'); assert.ok(Math.abs(s.steeds[0].p[1] + 6) < 0.1, 'it floats');
  const w = make('hovercraft', (b) => { ground(b); block(b, -30, 30, 8, 30, 36); }); get(w); const f = run(w, 3, set({ my: 1 })); assert.ok(w.p[2] < 30, `inside the wall at ${w.p[2]}`); assert.ok(f.of('boing').length >= 1, 'boing');
});

const kicker = (b) => { ground(b); b.quad([-6, 0, 80], [-6, 3, 90], [6, 3, 90], [6, 0, 80], { mat: MAT.CONCRETE }); };
test('dirt bike: goes, leans, wheelies, loops it if greedy, jumps a ramp and flips', () => {
  const s = make('dirtbike'); assert.equal(get(s).of('mount')[0]?.kind, 'dirtbike'); run(s, 3, set({ my: 1 })); assert.ok(s.speed > 27, `goes ${s.speed}`);
  run(s, 0.7, set({ my: 1, mx: 1 })); assert.ok(s.p[0] < -1 && s.foot.roll > 0.4, 'leans in'); run(s, 1, set({ my: 1 }));
  run(s, 2.5, set({ my: 1, lift: 0.6 })); assert.ok(s.foot.whl > 0.45 && s.up[2] < -0.3, `on the back wheel: ${s.foot.whl}`);
  const w = run(s, 1.2, set({ my: 1 })); assert.ok(w.of('zone').some((q) => /Wheelie \d+ m/.test(q.name)), 'and says how far');
  const l = run(s, 12, set({ my: 1, lift: 1 })); assert.ok(!s.foot && l.of('bail').length === 1, 'too much wheelie');
  const r = make('dirtbike', kicker); get(r); r.p = [0, 0, 20]; let up = 0; const j = run(r, 6.5, (n, q, i) => { i.my = q.foot?.air > 0.2 ? -1 : 1; if (q.foot) up = Math.max(up, q.p[1]); });
  assert.ok(up > 5, `flies: ${up}`); assert.ok(j.of('zone').some((q) => /Backflip/.test(q.name)), 'backflip landed'); assert.ok(r.foot?.horse, 'still on');
  run(r, 2, set({ my: -1 })); out(r); assert.ok(!r.foot.horse && r.mode === 'foot'); assert.ok(Math.abs(r.steeds[0].p[1]) < 0.05);
  const d = make('dirtbike', (b) => { kicker(b); b.quad([-6, 3, 90], [-6, 3, 300], [6, 3, 300], [6, 3, 90], { mat: MAT.CONCRETE }); }); get(d); d.p = [0, 0, 20]; run(d, 7, set({ my: 0.6 }));
  assert.ok(d.p[2] > 110 && Math.abs(d.p[1] - 3) < 0.05 && Math.abs(d.v[1]) < 0.5 && Math.abs(d.foot.ground) < 0.05, `level again on the deck: ${d.p} ${d.v[1]} ${d.foot.ground}`);
  const k = make('dirtbike', (b) => { ground(b); block(b, -30, 30, 8, 60, 66); }); get(k); const c = run(k, 4, set({ my: 1 })); assert.equal(c.of('bail').length, 1, 'into a wall');
});
test('dirt bike: does not float', () => {
  const beach = (b) => { sea(b); b.quad([-99, -4, -50], [-99, -4, 20], [99, -4, 20], [99, -4, -50], { mat: MAT.CONCRETE }); b.quad([-99, -4, 20], [-99, -12, 40], [99, -12, 40], [99, -4, 20], { mat: MAT.CONCRETE }); };
  const s = make('dirtbike', beach, -4); s.w.waters.push({ x0: -390, x1: 390, z0: 0, z1: 390, y: -6 }); get(s); const e = run(s, 4, set({ my: 1 })); assert.equal(e.of('dismount').length, 1); assert.ok(s.foot?.swim, 'swimming');
});

test('seaplane: taxis, lifts off, banks, barrel rolls, and lands on the water again', () => {
  const s = make('seaplane', sea, 0, true); assert.equal(get(s).of('mount')[0]?.kind, 'seaplane');
  run(s, 2, set({ my: 1 })); assert.ok(s.speed > 14 && s.foot.air === 0 && Math.abs(s.p[1] + 6) < 0.05, 'a boat first');
  const up = run(s, 4, set({ my: 1, lift: 0.8 })); assert.ok(up.of('zone').some((q) => q.name === 'Lift off') && s.p[1] > 30, `up: ${s.p[1]}`);
  run(s, 2, set({})); const y = s.p[1], a = s.foot.yaw; run(s, 2, set({ mx: 1 })); assert.ok(s.up[2] * Math.sin(s.foot.yaw) - s.up[0] * Math.cos(s.foot.yaw) > 0.4 && Math.sin(a - s.foot.yaw) > 0.5, 'banks right and turns right'); run(s, 2, set({}));
  assert.ok(Math.abs(s.p[1] - y) < 3, 'thumbs off and it flies level');
  let low = 1; const r = run(s, 1.3, (n, q, i) => { i.jump = n === 0; low = Math.min(low, q.up[1]); }); assert.ok(low < -0.9 && s.up[1] > 0.9, 'all the way round'); assert.ok(r.of('zone').some((q) => q.name === 'Barrel roll'));
  const d = run(s, 14, set({ lift: -0.35 })); assert.ok(d.of('zone').some((q) => /landing|Down/.test(q.name)), 'down'); assert.ok(d.of('splashdown').length === 1, 'and stays down'); assert.equal(s.foot.air, 0); assert.ok(Math.abs(s.p[1] + 6) < 0.05);
  run(s, 3); out(s); assert.ok(s.foot.swim && !s.foot.horse, 'over the side');
});
test('seaplane: jump out up there, land with a heavy thumb, or bend it on a cliff', () => {
  const s = make('seaplane', sea, 0, true); get(s); run(s, 3, set({ my: 1 })); run(s, 3, set({ lift: 1 })); assert.ok(s.p[1] > 20);
  const e = out(s); assert.equal(e.of('dismount').length, 1); assert.equal(s.foot, null); assert.equal(s.mode, 'air'); const h = s.steeds[0]; assert.ok(h.sky > 0 && Math.abs(h.p[1] + 6) < 0.05, `it flutters down to the sea: ${h.p[1]}`);
  const l = make('seaplane', sea, 0, true); get(l); run(l, 3, set({ my: 1 })); run(l, 3, set({ lift: 1 })); run(l, 8, set({ lift: -1 })); assert.equal(l.foot.air, 0, 'thumb held down still lands on water'); assert.ok(l.foot.horse);
  const c = make('seaplane', (b) => { sea(b); b.box(-60, -60, 260, 60, 200, 280, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' }); }, 0, true); get(c); run(c, 3, set({ my: 1 })); const f = run(c, 8, set({ lift: 0.3 }));
  assert.equal(f.of('crash').length, 1, 'into a cliff'); assert.equal(f.of('dismount').length, 1); assert.equal(f.of('skydive').length, 1, 'and out by parachute'); assert.ok(!c.foot?.horse); assert.ok(Math.abs(c.steeds[0].p[1] + 6) < 0.05, 'the plane comes down to the sea');
});

/** A tap every third of a second: one beat of the wings each. */
const beats = (n, q, i) => { i.jump = n % 40 === 0; };
test('pelican: waddles, flaps up, glides, swoops, turns and settles; getting off up there is a parachute', () => {
  const s = make('pelican', (b) => ground(b, 3000)); assert.equal(get(s).of('mount')[0]?.kind, 'pelican'); run(s, 1.5, set({ my: 1 })); assert.ok(s.p[2] > 7 && s.foot.air === 0, 'waddles');
  const up = run(s, 2.6, beats); assert.ok(s.p[1] > 10 && up.of('footJump').length >= 6, `flaps up: ${s.p[1]}`);
  run(s, 1, set({})); const y = s.p[1]; run(s, 2, set({})); assert.ok(y - s.p[1] > 2 && y - s.p[1] < 6, `a slow glide: ${y - s.p[1]}`);
  const a = s.foot.yaw; run(s, 1, set({ mx: 1 })); assert.ok(Math.sin(a - s.foot.yaw) > 0.5, 'turns right');
  run(s, 6, beats); const top = s.p[1]; run(s, 2.4, set({ my: 1 })); const low = s.p[1]; assert.ok(low < top - 6 && s.foot.sp > 25, 'dives'); let hi = -99; run(s, 1.5, (n, q, i) => { i.my = -1; hi = Math.max(hi, q.p[1]); }); assert.ok(hi > low + 5, `and swoops back up: ${hi - low}`);
  run(s, 90, set({})); assert.equal(s.foot.air, 0, 'comes down'); assert.ok(Math.abs(s.p[1]) < 0.05); out(s); assert.ok(!s.foot.horse && s.mode === 'foot');
  const c = make('pelican'); get(c); run(c, 3, beats); const e = out(c); assert.equal(e.of('dismount').length, 1); assert.equal(c.mode, 'air'); assert.ok(c.steeds[0].sky > 0);
});
test('pelican: skims the sea for fish, plunges for more, and bounces off walls', () => {
  const s = make('pelican', sea, 0, true); get(s); run(s, 1.5, beats); const e = run(s, 16, set({})); assert.ok(s.foot.fish >= 4, `fish: ${s.foot.fish}`); assert.ok(e.of('note').some((q) => /pouch/.test(q.text)));
  run(s, 1.5, set({ my: -1 })); run(s, 3, set({ my: -1 })); assert.equal(s.foot.air, 0, 'settles on the water'); out(s); assert.ok(s.foot.swim);
  const d = make('pelican', sea, 0, true); get(d); run(d, 3, beats); const f = run(d, 5, set({ my: 1 })); assert.ok(f.of('zone').some((q) => q.name === 'Plunge dive') && d.foot.fish >= 2, 'plunges');
  const k = make('pelican', (b) => { ground(b); b.box(-30, 0, 60, 30, 80, 66, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' }); }); get(k); run(k, 1.5, beats); const g = run(k, 4, beats); assert.ok(g.of('crash').length >= 1 && k.foot?.horse && k.p[2] < 60, 'bounced, not through and not off');
});

test('monster truck: climbs, jumps, flattens traffic and anything small, and bounces off what it cannot climb', () => {
  const s = make('monster', (b) => { ground(b); block(b, -30, 30, 0.9, 30, 40); }, 0, false, [{ id: 'b', name: 'B', kind: 'dirtbike', p: [0, 0, 70], yaw: 0 }]);
  assert.equal(get(s).of('mount')[0]?.kind, 'monster'); run(s, 1.2, set({ my: 1 })); assert.ok(s.speed > 9, `goes ${s.speed}`);
  let high = 0; run(s, 1.6, (n, q, i) => { i.my = 1; high = Math.max(high, q.p[1]); }); assert.ok(high > 0.6 && s.p[2] > 38, `over the wall: ${high} ${s.p[2]}`);
  const car = { smash: 0, askew: 0, v: 9 }, box = { x: 0, y: 0.8, z: 100, hx: 0.9, hy: 0.8, hz: 2.2, yaw: 0, vx: 0, vz: 0, kind: 'car', ref: car }; s.w.boxes.push(box);
  const e = run(s, 4, set({ my: 1 })); assert.ok(car.smash > 10 && car.v === 0, 'the car is flat'); assert.ok(s.steeds[1].crush > 0, 'and so is the bike'); assert.ok(e.of('zone').some((q) => /Crunch|flattened/.test(q.name)));
  assert.ok(s.p[2] > 110 && s.foot?.horse, 'straight over'); s.w.boxes.length = 0;
  let top = 0; const j = run(s, 2.4, (n, q, i) => { i.jump = n === 0; top = Math.max(top, q.p[1]); }); assert.ok(top > 2, `jumps: ${top}`); assert.equal(j.of('touchdown').length, 1); assert.equal(s.foot.air, 0);
  run(s, 1, set({ my: -1 })); run(s, 3); const a = s.foot.yaw; run(s, 2, set({ my: 0.6, mx: 1 })); assert.ok(Math.sin(a - s.foot.yaw) > 0.5, 'turns right');
  run(s, 2); out(s); assert.ok(!s.foot.horse && s.mode === 'foot' && Math.abs(s.p[1]) < 0.3, 'climbed down');
  const k = make('monster', (b) => { ground(b); block(b, -30, 30, 9, 40, 46); }); get(k); const c = run(k, 5, set({ my: 1 })); assert.ok(c.of('crash').length >= 1 && k.foot?.horse && k.p[2] < 39, `stopped by a house: ${k.p[2]}`);
});
test('monster truck: wades, floats, and whoever climbs out swims', () => {
  const shore = (b) => { sea(b); b.quad([-99, -4, -50], [-99, -4, 20], [99, -4, 20], [99, -4, -50], { mat: MAT.CONCRETE }); b.quad([-99, -4, 20], [-99, -14, 60], [99, -14, 60], [99, -4, 20], { mat: MAT.CONCRETE }); };
  const s = make('monster', shore, -4); s.w.waters.push({ x0: -390, x1: 390, z0: 0, z1: 390, y: -6 }); get(s); run(s, 6, set({ my: 1 })); assert.ok(s.p[2] > 45 && Math.abs(s.p[1] + 7.55) < 0.15, `afloat: ${s.p}`); assert.ok(s.speed > 5 && s.speed < 9, `paddling: ${s.speed}`);
  out(s); assert.ok(!s.foot.horse && s.foot.swim, 'swimming');
});

const KINDS = ['balloon', 'jetski', 'sub', 'hovercraft', 'dirtbike', 'seaplane', 'pelican', 'monster'];
test('getting off always works: high in the air over land, high over the sea, and afloat', () => {
  const pier = (b) => { sea(b); b.quad([-30, 0, 30], [30, 0, 30], [30, 0, -30], [-30, 0, -30], { mat: MAT.CONCRETE }); };
  for (const kind of KINDS) for (const [where, high, over] of [['air over land', 40, false], ['air over sea', 46, true], ['afloat', 0, true]]) {
    if (kind === 'dirtbike' && where === 'afloat') continue;      // it sinks: tested above
    const what = `${kind}, ${where}`, s = where === 'afloat' ? make(kind, sea, 0, true) : make(kind, over ? pier : (b) => ground(b, 900));
    if (over && high) s.w.waters.push({ x0: -890, x1: 890, z0: -890, z1: 890, y: -6 });
    run(s, 0.3, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.id, 'a', `${what}: got in`); const o = s.foot; run(s, 0.5);
    if (high) { if (over) { s.p[0] = 300; s.p[2] = 0; } s.p[1] = (over ? -6 : 0) + high; s.v.fill(0); o.air = 1e-3; o.wet = false; o.peak = s.p[1]; run(s, 0.05); }
    if (s.foot?.horse) out(s);
    assert.ok(!s.foot?.horse, `${what}: got off`);
    run(s, 30);
    if (over) assert.ok(s.foot?.swim && Math.abs(s.p[1] + 7.2) < 0.8, `${what}: swimming, not ${s.mode} at ${s.p[1].toFixed(1)}`);
    else assert.ok(s.mode !== 'air' && Math.abs(s.p[1]) < 0.35, `${what}: on the ground, not ${s.mode} at ${s.p[1].toFixed(1)}`);
    const h = s.steeds[0]; assert.ok(h.p.every(Number.isFinite) && h.p[1] > (over ? -9 : -0.5), `${what}: it is left somewhere sensible: ${h.p[1].toFixed(1)}`);
  }
});

export { make, run, get, out, set, tap, ground, block, sea };
