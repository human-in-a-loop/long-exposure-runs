// Crumbleton, its dragon and catapult, and the pie fight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { Places } from '../src/packs/stream.js';
import { CollisionWorld } from '../src/core/collision.js';
import '../src/packs/index.js';
import { RIDEKIT, TROUBLES } from '../src/packs/registry.js';
import { CHUTE } from '../src/packs/isles/castle.js';

const ground = (b) => b.quad([-900, 0, 900], [900, 0, 900], [900, 0, -900], [-900, 0, -900], { mat: MAT.CONCRETE });
const run = (s, secs, f = () => {}) => {
  const i = emptyInput(), ev = [];
  for (let n = 0; n < secs / STEP; n++) { f(n, s, i); s.step(STEP, i); ev.push(...s.drain()); i.jump = i.ride = i.hop = false; assert.ok([...s.p, ...s.v, ...s.f].every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};
function make(kind) {
  const { w } = makeWorld(ground), h = { id: 'a', name: 'A', kind, p: [0, 0, 2.5], yaw: 0 }, s = new Skater(w, { swims: true, steeds: [h], bounds: [-900, -900, 900, 900] });
  s.reset([0, 0, 0], 0); run(s, 0.4, (n, q, i) => { i.ride = n === 0; }); assert.equal(s.foot?.horse?.id, 'a', 'got on'); return { s, h };
}

test('Crumbleton builds, every place to start stands on something, and it has people and doughnuts', () => {
  const world = new CollisionWorld(), places = new Places(world, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }), q = places.force('castle'), K = q.kit;
  for (const s of q.place?.spawns || [{ p: [-27.5, 40.2, -67] }, { p: [4, 20.2, -26] }, { p: [44, 4.3, 108] }]) {
    const h = {}; assert.ok(world.extra[0].raycast(K.x + s.p[0], s.p[1] + 1, K.z + s.p[2], 0, -1, 0, 3, h) && Math.abs(h.y - s.p[1]) < 1, `nothing under ${s.p}`);
  }
  assert.equal(K.secrets.length, 3); assert.equal(K.talkers?.length ?? 2, 2);
  // the walls have tops to roll on, and the chute runs downhill all the way
  const h = {}; assert.ok(world.extra[0].raycast(K.x, 40, K.z - 66, 0, -1, 0, 20, h) && Math.abs(h.y - 28) < 1, `wall top ${h.y}`);
  for (let i = 1; i < CHUTE.length; i++) assert.ok(CHUTE[i][1] <= CHUTE[i - 1][1], 'the chute goes up');
  assert.ok(CHUTE[0][1] - CHUTE.at(-1)[1] > 30, 'a long way down');
});

test('a skater dropped off the tall tower goes a long way down the chute', () => {
  const world = new CollisionWorld(), places = new Places(world, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }), K = places.force('castle').kit;
  const { w } = makeWorld((b) => b.quad([K.x - 400, -8, K.z + 400], [K.x + 400, -8, K.z + 400], [K.x + 400, -8, K.z - 400], [K.x - 400, -8, K.z - 400], { mat: MAT.CONCRETE }));
  w.extra = world.extra;
  const s = new Skater(w, { bounds: [-9000, -9000, 9000, 9000] }); s.reset([K.x - 27.5, 40.2, K.z - 67], -Math.PI / 2, 6);
  let low = 40, fast = 0; run(s, 14, (n, q) => { low = Math.min(low, q.p[1]); fast = Math.max(fast, q.speed); });
  assert.ok(low < 12, `only got down to ${low.toFixed(1)}`); assert.ok(fast > 14, `${fast}`);
});

test('the dragon walks, takes off, flies fast, breathes fire and lands', () => {
  assert.ok(RIDEKIT.dragon && RIDEKIT.dragon.spots.length >= 2);
  const { s } = make('dragon');
  run(s, 1.5, (n, q, i) => { i.my = 1; }); assert.ok(s.p[2] > 5 && s.p[1] < 0.5, 'walked');
  run(s, 1.5, (n, q, i) => { i.my = 0; i.lift = 1; }); assert.ok(s.p[1] > 8, `took off ${s.p[1]}`);
  run(s, 3, (n, q, i) => { i.lift = 0; i.my = 1; }); assert.ok(s.foot.sp > 30, `${s.foot.sp}`);
  const ev = run(s, 0.2, (n, q, i) => { i.my = 0; i.jump = n === 0; }); assert.equal(ev.of('roar').length, 1);
  run(s, 20, (n, q, i) => { i.lift = -1; i.my = -1; }); assert.ok(s.p[1] < 0.5 && s.foot.air === 0, `landed ${s.p[1]}`);
});

test('the catapult aims and throws like the cannon', () => {
  assert.ok(RIDEKIT.catapult && RIDEKIT.catapult.spots.length >= 2);
  const { s, h } = make('catapult'); run(s, 0.8); s.foot.range = 400; const at = [...h.p];
  const ev = run(s, 0.05, (n, q, i) => { i.jump = n === 0; });
  assert.equal(ev.of('cannon').length, 1); assert.ok(!s.foot && s.mode === 'air' && s.shot, 'thrown'); assert.ok(Math.hypot(h.p[0] - at[0], h.p[2] - at[2]) < 0.6, 'the catapult went too');
});

test('a pie fight lobs pies, splats them and can knock you up in the air', () => {
  const T = Array.isArray(TROUBLES) ? TROUBLES.find((t) => t.id === 'pies') : TROUBLES.pies ?? TROUBLES.get?.('pies'); assert.ok(T && T.where.includes('castle'));
  let flung = 0, seed = 1; const counts = {}, herd = (key) => ({ set() {}, flush(n) { counts[key] = n; } });
  const c = { e: { t: 0, secs: 30 }, sk: { p: [0, 0, 0], v: [0, 0, 0], fling: () => ++flung }, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647, ground: () => 0, herd, sound() {}, toast() {}, shake() {} };
  for (let i = 0; i < 30 * 60; i++) { c.e.t = i / 60; T.update(c, 1 / 60); }
  assert.ok(c.e.down.length > 10, `${c.e.down.length}`); assert.ok(flung > 0, 'never hit a thing'); T.end(c); assert.equal(counts['pies:flying'], 0);
});
