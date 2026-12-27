// The moving day and the weather: the clock goes round smoothly, spells come and go, and the light stays sensible.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Weather, dayAt, between, DAY_LENGTH, SPELLS } from '../src/weather.js';
import { G, TIMES } from '../src/render/globals.js';

const stub = (time = 'cycle', weather = true) => ({ settings: { time, weather }, r: { stale: false, shadows: { dirty() { this.n = (this.n || 0) + 1; } } }, ui: { events: [], event(e) { this.events.push(e); } }, audio: null, world: null, zoneWas: null, view: null, cam: { kick() {} } });
const eye = { x: 0, y: 10, z: 0, copy() {} };
const rand = () => { let k = 11; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
const colours = ['top', 'mid', 'low', 'anti', 'ambSky', 'ambGnd', 'ambSide', 'sun', 'glow', 'water'];
const blank = () => ({ ...Object.fromEntries(colours.map((c) => [c, G.uSkyTop.value.clone()])), shade: G.uSkyTop.value.clone() });

test('the day goes round without a jump', () => {
  let prev = null; const out = blank();
  for (let t = 0; t <= DAY_LENGTH + 30; t += 0.5) {
    const [a, b, k] = dayAt(t); assert.ok(TIMES[a] && TIMES[b] && k >= 0 && k <= 1);
    between(a, b, k, out);
    const now = [out.exposure, out.night, out.fog, out.top.x, out.sun.x];
    if (prev) now.forEach((v, i) => assert.ok(Math.abs(v - prev[i]) < [0.06, 0.06, 0.0001, 0.05, 0.15][i], `jump in ${i} at ${t}: ${prev[i]} to ${v}`));
    assert.ok(out.el >= 2 && out.el <= 90); prev = now;
  }
});

test('a fixed time of day is left alone, and clear weather changes nothing', () => {
  const g = stub('golden', false), w = new Weather(g, null, rand());
  for (let i = 0; i < 600; i++) w.update(1 / 30, eye);
  assert.equal(w.kind, 'clear');
  assert.ok(Math.abs(G.uExposure.value - TIMES.golden.exposure) < 1e-9);
  assert.ok(G.uSunCol.value.distanceTo(TIMES.golden.sun) < 1e-9);
});

test('spells of weather come, do their thing and pass', () => {
  const g = stub('noon'), w = new Weather(g, null, rand()), seen = new Set();
  for (let i = 0; i < 30 * 60 * 30; i++) { w.update(1 / 30, eye); if (w.kind !== 'clear') seen.add(w.kind); assert.ok(w.k >= 0 && w.k <= 1); assert.ok(Number.isFinite(G.uExposure.value) && G.uFogD.value > 0); }
  assert.deepEqual([...seen].sort(), Object.keys(SPELLS).sort(), 'every kind of weather turns up in half an hour');
  assert.ok(g.ui.events.some((e) => e.type === 'note'));
});

test('switching the weather off clears it up', () => {
  const g = stub('noon'), w = new Weather(g, null, rand()); w.call('storm');
  for (let i = 0; i < 300; i++) w.update(1 / 30, eye);
  assert.ok(w.k > 0.5); g.settings.weather = false;
  for (let i = 0; i < 1200; i++) w.update(1 / 30, eye);
  assert.equal(w.kind, 'clear'); assert.equal(w.k, 0);
});

test('the button goes through the kinds of weather in turn', () => {
  const g = stub('noon'), w = new Weather(g, null, rand());
  assert.deepEqual([w.next(), w.next(), w.next(), w.next(), w.next()], ['rain', 'storm', 'mist', 'clear', 'rain']);
});

test('it always storms in the Drake, and clears again on the way out', () => {
  const g = stub('noon'), w = new Weather(g, null, rand()), there = { x: 0, y: 6, z: 2240, copy() {} };
  g.settings.weather = true; w.left = 1e9;
  for (let i = 0; i < 300; i++) w.update(1 / 30, there);
  assert.ok(w.wild > 0.98, `${w.wild}`); assert.equal(w.kind, 'clear'); assert.ok(G.uSunCol.value.x < TIMES.noon.sun.x * 0.4, 'the sun should be gone'); assert.ok(G.uFogD.value > TIMES.noon.fog * 1.8);
  for (let i = 0; i < 600; i++) w.update(1 / 30, eye);
  assert.equal(w.wild, 0); assert.ok(Math.abs(G.uSunCol.value.x - TIMES.noon.sun.x) < 1e-6);
  g.settings.weather = false; for (let i = 0; i < 300; i++) w.update(1 / 30, there); assert.equal(w.wild, 0, 'weather off means off');
});
