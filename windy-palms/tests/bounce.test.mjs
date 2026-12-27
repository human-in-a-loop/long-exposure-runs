// A bounce pad throws you higher than you could ever land from, so the landing after one is forgiven.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { STEP, emptyInput } from '../src/core/physics.js';
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { LANDS } from '../src/packs/lands.js';

const P = PLACES.find((q) => q.id === 'lolly');
const L = LANDS.find((q) => q.id === 'lolly');
const { w } = makeWorld((b) => b.quad([L.x - 500, -8, L.z + 500], [L.x + 500, -8, L.z + 500], [L.x + 500, -8, L.z - 500], [L.x - 500, -8, L.z - 500], { mat: MAT.CONCRETE }));
const places = new Places(w, { draw: () => () => {}, glows: (g) => ({ n: g.length }) }), K = places.force('lolly').kit;
const run = (s, secs) => {
  const i = emptyInput(), ev = [], c = { sk: s, sound: (n) => ev.push({ type: n }), toast: () => {}, kick: () => {}, say: () => {} };
  for (let n = 0; n < secs / STEP; n++) { s.step(STEP, i); places.step(STEP, c); ev.push(...s.drain()); assert.ok(s.p.every(Number.isFinite), 'NaN'); }
  ev.of = (t) => ev.filter((e) => e.type === t); return ev;
};

test('a marshmallow bounces you again and again without knocking you over', () => {
  assert.ok(K.bounces.length >= 3);
  for (const B of K.bounces) {
    const s = new Skater(w, { bounds: [-9000, -9000, 9000, 9000] }); s.reset([B.p[0], B.p[1] + 0.05, B.p[2]], 0);
    const ev = run(s, 9);
    assert.ok(ev.of('boing').length >= 2, `${ev.of('boing').length} bounces at ${B.p}`); assert.equal(ev.of('bail').length, 0, `fell at ${B.p}: ${ev.of('bail')[0]?.why}`);
  }
});

test('falling that far without a pad under you still hurts', () => {
  const s = new Skater(w, { bounds: [-9000, -9000, 9000, 9000] }); s.reset([L.x + 450, 8, L.z + 450], 0);
  run(s, 0.2); s.fling(0, -17, 0); const ev = run(s, 3); assert.equal(ev.of('bail').length, 1, ev.map((e) => e.type).join(' '));
});

test('when the rubber city ends with you in the air, that last landing is forgiven', () => {
  const s = new Skater(w, { bounds: [-9000, -9000, 9000, 9000] }); s.reset([L.x + 450, 8, L.z + 450], 0);
  run(s, 0.2); s.bouncy = true; s.fling(0, -24, 0); let ev = run(s, 1.1); assert.ok(ev.of('boing').length >= 1, 'no bounce'); assert.ok(s.p[1] > -5, `not back in the air: ${s.p[1]}`);
  s.bouncy = false; ev = run(s, 5); assert.equal(ev.of('bail').length, 0, `fell: ${ev.of('bail')[0]?.why}`); assert.equal(s.mode, 'ground');
});
