// The open sea puts on a show: humpbacks breach ahead of you, and flying fish run from anything fast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OpenSea } from '../src/sealife.js';

/** Sea everywhere east of x = 0, dry land to the west. Water stands at -6. */
function fake() {
  const seen = { splashes: [], sounds: [], notes: [] };
  const game = {
    world: { waterAt: (x) => (x > 0 ? -6 : -1e9), raycast: () => false },
    fx: { p: { burst: (name, pos) => seen.splashes.push([name, ...pos]) } },
    audio: { life: (m) => seen.sounds.push(m.type) },
    ui: { event: (e) => seen.notes.push(e.text) },
  };
  let k = 0; const rand = () => (k = (k * 137 + 71) % 1000) / 1000;
  return { game, seen, sea: new OpenSea(game, null, rand) };
}
const step = (sea, secs, p, speed = 0) => { for (let i = 0; i < secs * 60; i++) sea.update(1 / 60, p, { x: p[0], y: p[1] + 3, z: p[2] - 6 }, [0, 1], speed); };

test('a humpback breaches out ahead, in the water, splashing going up and coming down', () => {
  const { seen, sea } = fake(), p = [200, -6.3, 0];
  sea.wait = 0; step(sea, 0.1, p);
  const J = sea.jump; assert.ok(J, 'no breach'); assert.ok(J.x > 0 && J.z > p[2] + 20, `breach at ${J.x}, ${J.z}: not out in front on the water`);
  step(sea, 4, p);
  assert.equal(sea.jump, null); assert.equal(seen.splashes.length, 2); assert.deepEqual(seen.sounds, ['breach', 'breach']); assert.deepEqual(seen.notes, ['A humpback!']);
  sea.wait = 0; step(sea, 4.2, p); assert.equal(seen.splashes.length, 4); assert.equal(seen.notes.length, 1, 'said once, not every time');
});

test('nothing breaches for someone on dry land or deep under the sea', () => {
  for (const p of [[-200, 0, 0], [200, -40, 0]]) { const { seen, sea } = fake(); sea.wait = 0; step(sea, 30, p); assert.equal(seen.splashes.length, 0, `${p}`); }
});

test('flying fish get up in front of anything fast, hop along and are gone again', () => {
  const { sea } = fake(), p = [300, -6, 0];
  sea.wait = 1e9; sea.fishWait = 0;
  step(sea, 0.1, p, 3); assert.equal(sea.school.length, 0, 'too slow to disturb them');
  step(sea, 0.1, p, 12); assert.ok(sea.school.length >= 10, `${sea.school.length} fish`);
  for (const f of sea.school) assert.ok(Math.hypot(f.x - p[0], f.z - p[2]) < 60);
  sea.fishWait = 1e9; step(sea, 7, p, 12); assert.equal(sea.school.length, 0);
});
