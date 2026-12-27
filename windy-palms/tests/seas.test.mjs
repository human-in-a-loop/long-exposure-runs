import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUGH, CALM, CURRENTS, seaRough, swell, current } from '../src/world/seas.js';

test('some waters heave, some lie flat, and the town and its beaches are left alone', () => {
  const most = (x, z) => { let m = 0; for (let t = 0; t < 40; t += 0.25) m = Math.max(m, Math.abs(swell(x, z, t))); return m; };
  const gale = ROUGH[0]; assert.ok(seaRough(gale.x, gale.z) > 1.5 && most(gale.x, gale.z) > 1, 'the Gale Reach is rough');
  for (const c of CALM) assert.ok(seaRough(c.x, c.z) < 0.05, `${c.name} is calm`);
  for (const [x, z] of [[0, 0], [-320, 100], [200, -300]]) assert.equal(swell(x, z, 12), 0, `no waves in town at ${x}, ${z}`);
});

test('currents push east, west, north, south, up and down', () => {
  const at = (id, y) => { const c = CURRENTS.find((q) => q.id === id), x = c.a ? (c.a[0] + c.b[0]) / 2 : c.x + (c.spin ? 40 : 0), z = c.a ? (c.a[1] + c.b[1]) / 2 : c.z; const f = current(x, y, z, {}); assert.equal(f.c.id, id); return f; };
  assert.ok(at('east', -10).x > 3); assert.ok(at('back', -10).x < -3); assert.ok(at('north', -10).z < -2.5); assert.ok(at('south', -10).z > 2.5);
  assert.ok(at('chimney', -60).y > 4); assert.ok(at('drain', -10).y < -3);
  const m = at('maelstrom', -10); assert.ok(Math.hypot(m.x, m.z) > 4 && m.y < -1, 'round and down');
  assert.equal(current(0, -10, 0, {}).c, null, 'nothing in town');
});
