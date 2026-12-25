import test from 'node:test';
import assert from 'node:assert/strict';
import { Pacer, LEVELS } from '../src/render/pacer.js';

/** A pretend phone. fill: ms per frame that shrink with the number of pixels, load: ms for shapes (a third less when thin), cap: slowest refresh it allows itself. */
function play({ fill, load, cap = 1000 / 60, hz = 60 }, secs = 120) {
  const p = new Pacer(), step = 1000 / hz; let t = 0, s = 1, changes = 0, late = 0, n = 0, settled = 0; const log = [];
  while (t < secs * 1000) { const cost = fill * s * s + load * (p.thin ? 0.65 : 1), ms = Math.max(cap, Math.ceil(cost / step - 1e-6) * step); t += ms; const q = p.frame(ms), k = `${q}${p.thin}`; if (k !== log.at(-1)?.k) { log.push({ k, t: t / 1000 }); changes++; settled = t / 1000; } s = q; if (t > secs * 500) { n++; if (ms > 17) late++; } }
  return { scale: s, thin: p.thin, changes, settled, late: late / n };
}
test('a fast phone keeps the full picture', () => { const r = play({ fill: 7, load: 5 }); assert.equal(r.scale, 1); assert.equal(r.thin, false); assert.ok(r.changes <= 1); });
test('a phone short on pixels gets fewer of them, quickly, and then runs smoothly', () => { const r = play({ fill: 24, load: 5 }, 20); assert.ok(r.scale < 0.8 && r.scale >= LEVELS.at(-1), `${r.scale}`); assert.ok(r.late < 0.35, `${r.late}`); });
test('a phone short on shapes also leaves out small far things, and then holds the frame rate', () => { const r = play({ fill: 9, load: 19 }); assert.equal(r.thin, true); assert.ok(r.late < 0.2, `late ${r.late}, ${JSON.stringify(r)}`); });
test('a phone that saves power at 30 frames keeps its full picture nearly all the time', () => { const r = play({ fill: 6, load: 5, cap: 1000 / 30 }, 300); assert.equal(r.scale, 1); assert.equal(r.thin, false); });
test('one that cannot keep up at all is not made ugly for nothing', () => { const r = play({ fill: 1, load: 60 }, 60); assert.ok(r.scale === 1 || r.scale === LEVELS.at(-1)); });
test('nothing flickers between two qualities', () => { for (const [fill, load] of [[14, 5], [18, 6], [24, 8], [10, 12], [30, 10], [8, 17]]) { const r = play({ fill, load }, 600); assert.ok(r.changes < 26, `${fill}/${load}: ${r.changes} changes`); } });
test('a hiccup does not leave the picture soft for good when a frame in thirty comes late', () => {
  const p = new Pacer(); let s = 1, seed = 7; const run = (secs, ms, late) => { for (let t = 0; t < secs * 1000;) { seed = seed * 48271 % 2147483647; const m = seed / 2147483647 < late ? ms * 2 : ms; t += m; s = p.frame(m); } };
  run(20, 16.7, 0.03); run(2.5, 50, 0); assert.ok(s < 1); run(180, 16.7, 0.03); assert.equal(s, 1);
});
