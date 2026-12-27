// Build add-on places on their own and report what each costs and whether its spawns stand on something.
// Usage (from the project root): node tools/packs.mjs [place-id ...]
import { Places, PLACES } from '../src/packs/stream.js';
import '../src/packs/index.js';
import { RIDEKIT, TROUBLES } from '../src/packs/registry.js';
import { CollisionWorld } from '../src/core/collision.js';

for (const x of (process.env.PACKS || '').split(',').filter(Boolean)) await import(`../src/packs/${x}`);      // not yet listed in index.js
const only = process.argv.slice(2);
for (const P of PLACES) {
  if (only.length && !only.includes(P.id)) continue;
  const world = new CollisionWorld(), drawn = [];
  const places = new Places(world, { draw: (c) => { drawn.push(c); return () => {}; }, glows: (g) => ({ n: g.length }) });
  const t0 = performance.now(), q = places.force(P.id), ms = performance.now() - t0;
  const tris = drawn.at(-1)?.reduce((a, c) => a + (c.index?.length || c.idx?.length || 0) / 3, 0);
  const K = q.kit;
  console.log(`${P.id.padEnd(10)} ${ms.toFixed(0).padStart(4)} ms  ${String(tris).padStart(6)} tris  ${q.edges.length} grind lines  ${K.bounces.length} bounces  ${K.boosts.length} boosts  ${K.updrafts.length} updrafts  ${K.talks.length} talkers  ${K.secrets.length} doughnuts  ${K.meshes.length} moving meshes`);
  for (const s of P.spawns || []) {
    const h = {}, ok = world.extra[0]?.raycast(K.x + s.p[0], s.p[1] + 1, K.z + s.p[2], 0, -1, 0, 6, h);
    console.log(`  spawn ${s.id} at y ${s.p[1]}: ${ok ? `ground ${h.y.toFixed(2)}${Math.abs(h.y - s.p[1]) > 1 ? '  <-- FAR FROM THE SPAWN' : ''}` : 'NOTHING UNDER IT'}`);
  }
  for (let i = 0; i < 90; i++) places.frame(1 / 30, i / 30, { eye: { x: K.x, y: 10, z: K.z }, p: [K.x, 1, K.z], sk: null, night: 0 });
  places.clear();
  if (world.extra.length) console.log('  PROBLEM: collision worlds left after clearing:', world.extra.length);
}
console.log(`places ${PLACES.length}, pack vehicles ${Object.keys(RIDEKIT).length}, pack troubles ${Object.keys(TROUBLES).length}`);
