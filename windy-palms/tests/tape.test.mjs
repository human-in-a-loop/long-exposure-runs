import test from 'node:test';
import assert from 'node:assert/strict';
import { Tape } from '../src/life/tape.js';

const make = (slots) => { const cars = [{ x: 0, z: 0, yaw: 3 }, { x: 100, z: 5, yaw: 0 }], t = new Tape([{ list: cars, keys: ['x', 'z', 'yaw'], turns: ['yaw'] }], slots); return { cars, t }; };
test('a tape gives back where things were, in between the moments it kept, and then the present', () => {
  const { cars, t } = make(50); for (let i = 0; i <= 60; i += 2) { cars[0].x = i; cars[0].yaw = 3 + i * 0.01 > Math.PI ? 3 + i * 0.01 - Math.PI * 2 : 3 + i * 0.01; t.put(i); }
  t.begin(); t.show(31); assert.ok(Math.abs(cars[0].x - 31) < 1e-3); t.show(15); assert.ok(Math.abs(Math.abs(cars[0].yaw) - 3.133) < 0.03, `turning past the back of the compass: ${cars[0].yaw}`); t.show(-9); assert.equal(cars[0].x, 0); t.show(999); assert.equal(cars[0].x, 60); t.end(); assert.equal(cars[0].x, 60);
});
test('it forgets the oldest moments, skips crowded ones, and does not slide a car that was moved away', () => {
  const { cars, t } = make(10); for (let i = 0; i < 100; i++) { cars[0].x = i * 0.5; cars[1].x = i < 90 ? 100 : -300; t.put(i); } assert.equal(t.n, 50); t.begin(); t.show(0); assert.equal(cars[0].x, 40); t.show(89); assert.ok(cars[1].x === 100 || cars[1].x === -300); t.put(200); assert.equal(t.n, 50); t.end(); assert.equal(cars[1].x, -300);
});
