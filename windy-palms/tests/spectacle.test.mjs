// Dolphins only join a fast boat on deep water, and fireworks only go up after dark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Spectacle } from '../src/spectacle.js';

const rand = () => { let k = 13; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
const game = (deep = true) => { const fx = [], notes = []; return { fx: { event: (e) => fx.push(e), p: { burst() {} } }, audio: { life() {} }, ui: { event: (e) => notes.push(e) }, view: null, world: { waterAt: () => -6, raycast: (x, y, z, dx, dy, dz, max, h) => { if (deep) return false; h.y = -7; return true; } }, shown: fx, notes }; };
const boat = (speed) => ({ p: [500, -6, 500], f: [0, 0, 1], mount: 'b', kind: 'boat', speed });
const eye = { x: 500, y: 0, z: 500 };

test('dolphins join a quick boat out on deep water, and leave again', () => {
  const g = game(), S = new Spectacle(g, null, rand());
  for (let i = 0; i < 1200; i++) S.update(1 / 60, boat(2), eye, 0);
  assert.equal(S.pod.length, 0, 'not for a dawdler');
  S.update(1 / 60, boat(15), eye, 0); assert.ok(S.pod.length >= 3);
  let high = -99; for (let i = 0; i < 300; i++) { S.update(1 / 60, boat(15), eye, 0); for (const d of S.pod) high = Math.max(high, d.y); }
  assert.ok(high > -5, 'they leap clear of the water');
  for (let i = 0; i < 60 * 40; i++) S.update(1 / 60, boat(0), eye, 0);
  assert.equal(S.pod.length, 0);
});

test('not in the shallows', () => {
  const S = new Spectacle(game(false), null, rand());
  for (let i = 0; i < 2000; i++) S.update(1 / 60, boat(18), eye, 0);
  assert.equal(S.pod.length, 0);
});

test('fireworks by night only', () => {
  const day = game(), D = new Spectacle(day, null, rand());
  for (let i = 0; i < 60 * 300; i++) D.update(1 / 60, { p: [0, 0, 0], f: [0, 0, 1], speed: 0 }, eye, 0.2);
  assert.equal(day.shown.length, 0);
  const night = game(), N = new Spectacle(night, null, rand());
  for (let i = 0; i < 60 * 300; i++) N.update(1 / 60, { p: [0, 0, 0], f: [0, 0, 1], speed: 0 }, eye, 1);
  assert.ok(night.shown.length >= 10 && night.shown.every((e) => e.type === 'skyburst' && e.p.every(Number.isFinite)));
});
