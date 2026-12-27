// What came with the wild islands: the river and the kayak, the surfboard, the wild herd, the rattlers and boats that can go over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { ISLES, offshore } from '../src/world/isle.js';
import { STREAM, DROPS_AT, streamAt } from '../src/world/stream.js';
import { inDrake, seaRough, DRAKE, ROUGH, WAVE_YAW } from '../src/world/seas.js';
import { BERGS } from '../src/world/isles.js';
import { Predators } from '../src/core/predators.js';
import { Tsunami } from '../src/tsunami.js';
import { Snakes, DENS } from '../src/core/snakes.js';
import { Horses } from '../src/horses.js';
import { RIDES } from '../src/rides.js';

const d = await buildWorld({}), w = d.world;
const fleet = () => RIDES.filter((r) => r.kind === 'boat' || r.kind === 'surf').map((r) => ({ ...r, p: r.at.slice(0, 3), yaw: r.at[3] * Math.PI / 180 }));
/** A skater already in, or on, one of them. */
const aboard = (id, p, yaw) => {
  const boats = fleet(), h = boats.find((b) => b.id === id), s = new Skater(w, { swims: true, bounds: OCEAN, steeds: boats });
  if (p) { h.p = [...p]; h.yaw = yaw; }
  s.reset([h.p[0], h.p[1], h.p[2]], h.yaw, 0); const i = emptyInput(); i.hop = true; s.step(STEP, i); i.hop = false; i.ride = true; s.step(STEP, i);
  assert.equal(s.foot?.horse, h, `not aboard ${id}`); return { s, h };
};
const run = (s, secs, f = () => {}, each = () => {}) => { const i = emptyInput(), ev = []; for (let n = 0; n < secs / STEP; n++) { i.mx = i.my = 0; i.jump = i.ride = i.hop = false; f(i, n * STEP, s); w.seaT = (w.seaT || 0) + STEP; each(); s.step(STEP, i); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite)); } return ev; };

test('the river falls in three big steps from the spring to the sea', () => {
  assert.equal(DROPS_AT.length, 3); for (let i = 0; i + 1 < STREAM.length; i++) assert.ok(STREAM[i + 1].y <= STREAM[i].y, `uphill at ${i}`);
  for (const q of STREAM.filter((n) => n.name)) assert.ok(q.deep >= 5, `${q.name} is only ${q.deep} m deep`);
  const h = {}; for (let i = 0; i + 1 < STREAM.length; i++) { const a = STREAM[i], b = STREAM[i + 1], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, r = streamAt(x, z); assert.ok(r, `dry at ${i}`); if (a.y - b.y < 4 && r.y > WATER_Y + 1) assert.ok(w.raycast(x, r.y + 0.1, z, 0, -1, 0, 14, h) && h.y < r.y - 0.3, `no bed under the water at ${i}`); }
});
test('a kayak can be paddled from the spring, over the falls, to the sea', () => {
  const { s, h } = aboard('banana'); let next = 2, low = s.p[1], stuck = 0, last = [...s.p];
  const ev = run(s, 150, (i, t, q) => {
    const p = q.p; while (next < STREAM.length - 1 && Math.hypot(STREAM[next].x - p[0], STREAM[next].z - p[2]) < 9) next++;
    const want = Math.atan2(STREAM[next].x - p[0], STREAM[next].z - p[2]), off = Math.atan2(Math.sin(want - q.foot.yaw), Math.cos(want - q.foot.yaw));
    if (q.foot?.horse) { i.my = 1; i.mx = Math.max(-1, Math.min(1, -off * 2.2)); if (q.foot.flip > 0.5) i.jump = true; }
    low = Math.min(low, p[1]); if (Math.round(t / STEP) % 600 === 0) { stuck = Math.hypot(p[0] - last[0], p[2] - last[2]) < 2 ? stuck + 1 : 0; last = [...p]; }
  });
  assert.equal(s.foot?.horse, h, `thrown out: ${ev.map((e) => e.type).join(' ').slice(-200)}`);
  assert.ok(s.p[1] < WATER_Y + 1, `only got down to ${s.p.map((v) => v.toFixed(0))}, heading for node ${next}`); assert.ok(ev.filter((e) => e.type === 'bigDrop' || e.type === 'flipped').length >= 2, 'went over the falls without noticing');
});
test('paddle out on a surfboard and a set arrives to be ridden', () => {
  const E = ISLES.find((I) => I.id === 'ember'), spot = [E.x + 30, WATER_Y, E.z - 290];
  assert.ok(offshore(spot[0], spot[2]) > 35, `${offshore(spot[0], spot[2])} m out`);
  const { s } = aboard('hangfive', spot, 0), T = new Tsunami(w, null, () => 0.5); T.wait = 1e9; let top = 0;
  let n = 0; const ev = run(s, 45, () => {}, () => { T.update(STEP, s); if (s.foot?.riding) top = Math.max(top, s.p[1] - WATER_Y); if (process.env.TRACE && ++n % 120 === 0) console.log('#s', (n * STEP).toFixed(0), s.p.map((v) => v.toFixed(0)).join(' '), 'ride', !!s.foot?.riding, 'front', T.front.toFixed(0), 'active', T.active, 'amp', T.amp.toFixed(2), 'off', offshore(s.p[0], s.p[2]).toFixed(0)); });
  assert.ok(ev.some((e) => e.type === 'surfUp'), 'never got up'); const end = ev.find((e) => e.type === 'surfEnd'); assert.ok(end && end.time > 3, `rode ${end?.time}`); assert.ok(top > 6, `only ${top.toFixed(1)} m up`); assert.ok(!ev.some((e) => e.type === 'bail'), 'wiped out doing nothing');
});
test('a wild horse throws you unless you hang on, and is yours if you do', () => {
  for (const hang of [false, true]) {
    const H = new Horses(w, null), h = H.list.find((q) => q.wild), s = new Skater(w, { swims: true, bounds: OCEAN, steeds: H.list }); s.reset([h.p[0], h.p[1], h.p[2]], 0, 0);
    let i = emptyInput(); i.hop = true; s.step(STEP, i); i.hop = false; i.ride = true; s.step(STEP, i); assert.equal(s.foot?.horse, h);
    const ev = run(s, 9, (inp, t, q) => { if (hang && q.foot?.next !== undefined && q.foot.next < 0.06) inp.jump = true; });
    if (hang) { assert.ok(h.tamed && ev.some((e) => e.type === 'tamed'), `not tamed: ${ev.map((e) => e.type)}`); assert.equal(s.foot?.horse, h); } else assert.ok(ev.some((e) => e.type === 'bucked') && !s.foot?.horse, 'never thrown');
  }
});
test('a rattlesnake bites whoever walks into it', () => {
  const S = new Snakes(w), q = S.list[0], s = new Skater(w, { swims: true, bounds: OCEAN }); assert.equal(S.list.length, DENS.length * 3);
  s.reset([q.x + 1, q.y, q.z], 0, 0); const i = emptyInput(); i.hop = true; s.step(STEP, i);
  const ev = []; for (let n = 0; n < 1 / STEP; n++) ev.push(...S.update(STEP, s).map((e) => e.type)); assert.ok(ev.includes('rattle') && ev.includes('snakebite'), ev.join(' ')); assert.equal(s.mode, 'bail');
});
test('broadside in the Drake a yacht goes over and a tanker does not', () => {
  const spot = [-200, WATER_Y, 2240]; assert.ok(inDrake(spot[0], spot[2]) && seaRough(spot[0], spot[2]) > 3);
  for (const [id, over] of [['mortgage', true], ['overdue', false]]) {
    const { s, h } = aboard(id, spot, 0), ev = run(s, 30);      // lying still, with the long waves running east across her
    assert.equal(ev.some((e) => e.type === 'capsize'), over, `${id}: ${ev.map((e) => e.type)}`); if (over) assert.ok(!s.foot.horse && h.capsized > 0, 'still aboard');
  }
});
test('the Drake is twice as bad as any other rough water, and a boat pointed into it still gets through', () => {
  assert.ok(DRAKE.amp >= 9 && DRAKE.amp > 3 * Math.max(...ROUGH.map((q) => q.amp)));
  assert.ok(BERGS.length >= 36, 'not enough ice');
  for (let i = 0; i < BERGS.length; i++) for (let j = i + 1; j < BERGS.length; j++) assert.ok(Math.hypot(BERGS[i][0] - BERGS[j][0], BERGS[i][1] - BERGS[j][1]) > BERGS[i][2] + BERGS[j][2], `bergs ${i} and ${j} overlap`);
  assert.ok(new Predators().list.filter((q) => inDrake(q.hx, q.hz)).length >= 8, 'not enough sharks');
  const spot = [-200, WATER_Y, 2240]; assert.ok(seaRough(spot[0], spot[2]) > 8);
  const side = aboard('mortgage', spot, 0), over = run(side.s, 4); assert.ok(over.some((e) => e.type === 'capsize'), 'broadside should go over in moments');
  const into = aboard('mortgage', spot, WAVE_YAW), ev = run(into.s, 20, (i) => { i.my = 0.3; });
  assert.ok(!ev.some((e) => e.type === 'capsize'), 'head on is the way through'); assert.equal(into.s.foot?.horse, into.h);
  const T = new Tsunami(w, null, () => 0.5); assert.ok(T.rogue(spot, WAVE_YAW)); assert.ok(T.size * 25 >= 19, 'rogue waves should be big ones');
});
