// Builds the whole city: runs every part, then hands triangles to the renderer and the physics.
import { swell } from './seas.js';
import { streamAt } from './stream.js';
import { Builder } from './kit.js';
import { PARTS } from './parts.js';
import { BOUNDS, WATER_Y, BEACH, RIVER } from './layout.js';
import { CollisionWorld } from '../core/collision.js';

/** Open water for swimming skaters and for drawing. Parks can add their own ponds with b.waters.push(). */
export const SEA = [
  { x0: BOUNDS[0] - 40, x1: BEACH.x1, z0: BOUNDS[1], z1: BOUNDS[3], y: WATER_Y },
  // the open ocean on every side; the island stands up out of it
  { x0: -36000, x1: BOUNDS[0] - 40, z0: -4900, z1: 4600, y: WATER_Y }, { x0: BOUNDS[0] - 40, x1: BOUNDS[2], z0: -4900, z1: BOUNDS[1], y: WATER_Y },
  { x0: BOUNDS[0] - 40, x1: BOUNDS[2], z0: BOUNDS[3], z1: 4600, y: WATER_Y }, { x0: BOUNDS[2], x1: 5600, z0: -4900, z1: 4600, y: WATER_Y },
  { x0: RIVER.x0, x1: RIVER.x1, z0: RIVER.z0 + RIVER.walkW, z1: RIVER.z1 - RIVER.walkW, y: WATER_Y },
];

/**
 * @param {{only?:string[], onProgress?:(done:number, label:string)=>any, strict?:boolean, extra?:Function[]}} o  only: part ids to build (default all); extra: more build(b) functions, for tests
 * @returns {Promise<{b:Builder, world:CollisionWorld, chunks:Array, signs:Array, glows:Array, waters:Array, spawns:Array, box:number[], groundAt:Function, report:Array}>}
 */
export async function buildWorld({ only, onProgress, strict = false, extra = [] } = {}) {
  const b = new Builder(), list = PARTS.filter((p) => !only || only.includes(p.id)), report = [];
  b.waters.push(...SEA);
  const mods = await Promise.all(list.map((p) => import(p.file).catch((e) => { if (strict) throw e; console.warn(`[world] ${p.id} not loaded: ${e.message}`); return null; })));
  for (let i = 0; i < list.length; i++) {
    if (onProgress) await onProgress(i / (list.length + 2), list[i].label);
    const fn = mods[i]?.build || mods[i]?.buildTerrain; if (!fn) { report.push({ id: list[i].id, missing: true }); continue; }
    const t0 = b.triCount, v0 = b.vertCount, w = performance.now(), R = b.R, T = b.T, S = b.S;
    try { fn(b); } catch (e) { if (strict) throw e; console.error(`[world] ${list[i].id} failed`, e); }
    b.R = R; b.T = T; b.S = S; report.push({ id: list[i].id, tris: b.triCount - t0, verts: b.vertCount - v0, ms: Math.round(performance.now() - w) });
  }
  for (const fn of extra) fn(b);
  if (onProgress) await onProgress(list.length / (list.length + 2), 'Setting the concrete');
  const world = new CollisionWorld(); world.setGeometry(b.collision()); world.setEdges(b.edges); world.setGuides(b.guides); world.waters = b.waters; world.stream = streamAt; world.seaT = 0; world.swell = (x, z) => swell(x, z, world.seaT);
  if (onProgress) await onProgress((list.length + 1) / (list.length + 2), 'Switching on the lights');
  const chunks = b.chunks(), h = {}; b.spawns.sort((p, q) => p.order - q.order);
  const groundAt = (x, z, from = 400) => (world.raycast(x, from + 0.2, z, 0, -1, 0, 80, h) ? h.y : Math.max(world.waterAt(x, z), WATER_Y));
  return { b, world, chunks, signs: b.signs, glows: b.glows, waters: b.waters, spawns: b.spawns, lifts: b.lifts, pads: b.pads, gaps: b.gaps, zones: b.zones, box: [...BOUNDS], groundAt, report };
}
