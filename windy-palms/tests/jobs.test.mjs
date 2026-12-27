// Deliveries: offered to somewhere a fair way off, paid when you get there in time, and the arrow points the right way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Jobs, CARGO, bearingDeg, clockText, distText } from '../src/jobs.js';
import { FOLK } from '../src/folk.js';

const spots = [{ id: 'here', name: 'Here', p: [0, 0, 0] }, { id: 'near', name: 'Near', p: [300, 0, 0] }, { id: 'far', name: 'Far', p: [0, 10, 3000] }, { id: 'silly', name: 'Silly', p: [-30000, 0, 0] }];
const rand = (seed = 5) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('offers go somewhere worth going, with enough time to get there', () => {
  const J = new Jobs({}, rand()), seen = new Set();
  for (let i = 0; i < 200; i++) {
    const o = J.offer(spots, [0, 0, 0], 'Mo'); seen.add(o.to.id);
    assert.ok(o.dist > 160 && o.dist < 9000); assert.ok(o.secs >= 30 && o.dist / o.secs < 20, `${o.dist} m in ${o.secs} s`); assert.ok(o.pay > 0); assert.ok(CARGO.includes(o.cargo));
  }
  assert.deepEqual([...seen].sort(), ['far', 'near']);
  assert.equal(J.offer([spots[0]], [0, 0, 0]), null);
});

test('get there in time and be paid; dawdle and lose it', () => {
  const r = {}, J = new Jobs(r, rand(9)), view = { p: [0, 0, 0], mode: 'ground' };
  J.take(J.offer(spots, view.p, 'Mo'));
  assert.equal(J.update(1, view).length, 0);
  view.p = [J.now.to.p[0] + 3, J.now.to.p[1] + 1, J.now.to.p[2]];
  const [done] = J.update(1, view);
  assert.equal(done.type, 'delivered'); assert.equal(J.active, null); assert.equal(r.jobs, 1); assert.equal(r.cash, done.job.pay + done.tip); assert.ok(done.tip > 0);
  J.take(J.offer(spots, [0, 0, 0], 'Mo'));
  const out = J.update(10000, { p: [0, 0, 0], mode: 'ground' });
  assert.equal(out[0].type, 'late'); assert.equal(J.active, null); assert.equal(r.jobs, 1);
});

test('slams cost money only when the load can break', () => {
  const J = new Jobs({}, rand(3)); const o = J.offer(spots, [0, 0, 0]);
  J.take({ ...o, cargo: CARGO.find((c) => c.id === 'cake'), pay: 500 }); assert.equal(J.slammed().job.pay, 300);
  J.take({ ...o, cargo: CARGO.find((c) => c.id === 'olives'), pay: 500 }); assert.equal(J.slammed(), null); assert.equal(J.now.pay, 500);
});

test('the arrow points the way the camera sees it', () => {
  assert.equal(Math.round(bearingDeg([0, 0, 0], [0, 0, 10], 0)), 0);                 // dead ahead
  assert.equal(Math.round(bearingDeg([0, 0, 0], [10, 0, 0], 0)), -90);              // facing south, east is on the left
  assert.equal(Math.round(bearingDeg([0, 0, 0], [0, 0, 10], Math.PI / 2)), 90);     // facing east, south is on the right
  assert.equal(clockText(61.2), '1:02'); assert.equal(distText(994), '990 m'); assert.equal(distText(2345), '2.3 km');
});

test('the townsfolk each have something to say and words are plain', () => {
  assert.ok(FOLK.length >= 12 && FOLK.filter((f) => f.job).length >= 5);
  assert.equal(new Set(FOLK.map((f) => f.name)).size, FOLK.length);
  for (const f of FOLK) for (const [k, lines] of Object.entries(f.lines)) { assert.ok(lines.length >= 1, `${f.name} ${k}`); for (const t of lines) assert.ok(t.length > 3 && !t.includes('—'), t); }
});
