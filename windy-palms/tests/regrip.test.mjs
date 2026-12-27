// Grind lines are registered again whenever a place comes or goes. A grind under way has to stay on its own rail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../src/core/collision.js';

const rail = (z, y = 1) => ({ kind: 'rail', pts: [[0, y, z], [10, y, z], [20, y - 1, z]] });

test('a stretch of rail keeps the same object, with its new number and new neighbours', () => {
  const w = new CollisionWorld(), mine = rail(5); w.setEdges([mine]);
  const held = w.edges[0]; assert.equal(held.next, 1);
  w.setEdges([rail(-40), rail(-80), mine]);
  assert.equal(w.edges[held.id], held, 'the grind would lose its rail');
  assert.equal(held.id, 4); assert.equal(w.edges[held.next].az, 5); assert.equal(held.line, 2);
});

test('two rails that lie on top of one another are not merged', () => {
  const w = new CollisionWorld(); w.setEdges([rail(5), rail(5)]); w.setEdges([rail(5), rail(5)]);
  assert.equal(new Set(w.edges).size, 4);
  w.edges.forEach((e, i) => assert.equal(e.id, i));
});
