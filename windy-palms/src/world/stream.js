// The river on Tumblewater: one line of water from a spring near the top to the sea, falling in steps. Plain numbers, so
// the ground that is cut for it, the water that is drawn, and whoever is in it all agree where it runs and how high.
import { smoothstep, lerp } from '../core/math.js';

/** The middle of the island, in the world. */
export const FALLS = { x: -420, z: -2200 };
// down the river: [x, z (from the island's middle), height of the surface, half width, depth, name of a pool]
const NODES = [
  [8, -96, 62, 9, 3], [12, -72, 62, 17, 5, 'The Spring'], [26, -46, 60.5, 7, 1.8], [46, -20, 58, 7, 1.8], [68, 4, 58, 17, 8, 'Top Pool'], [76, 22, 58, 8, 2.5],
  [78.5, 26, 57.8, 7, 1.2], [81, 30, 42, 8, 3], [88, 48, 42, 18, 10, 'The Cauldron'], [78, 68, 40.5, 8, 2.5], [56, 84, 37, 7, 1.7], [24, 92, 33, 7, 1.7],
  [-10, 82, 30.5, 7, 2], [-48, 92, 30, 19, 11, 'Looking Glass'], [-60, 108, 30, 8, 2.5], [-61.5, 112, 29.8, 7, 1.2], [-63, 116, 12, 8, 3],
  [-66, 136, 12, 19, 10, 'Thunder Bowl'], [-54, 158, 11, 8, 2.2], [-30, 176, 9, 7, 1.7], [0, 196, 6.5, 7, 1.7], [-4, 220, 4.5, 7, 1.7], [-22, 240, 3, 8, 2.5],
  [-42, 256, 3, 16, 7, 'Otter Pool'], [-50, 270, 3, 7, 2.5], [-52, 274, 2.7, 7, 1.2], [-54, 278, -3, 8, 2.5], [-68, 298, -4, 10, 2.2], [-86, 322, -5.4, 11, 2], [-104, 348, -6, 14, 2.4],
];
/** The same in the world: {x, z, y, hw, deep, name}. */
export const STREAM = NODES.map(([x, z, y, hw, deep, name]) => ({ x: FALLS.x + x, z: FALLS.z + z, y, hw, deep, name: name || null }));
/** The three big drops: the pieces of the line that fall. */
export const DROPS_AT = STREAM.flatMap((a, i) => { const b = STREAM[i + 1]; return b && a.y - b.y > 4 ? [{ i, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, top: a.y, foot: b.y }] : []; });
const PAD = 40, BOX = [Math.min(...STREAM.map((q) => q.x)) - PAD, Math.min(...STREAM.map((q) => q.z)) - PAD, Math.max(...STREAM.map((q) => q.x)) + PAD, Math.max(...STREAM.map((q) => q.z)) + PAD];
const SEGS = STREAM.slice(0, -1).map((a, i) => { const b = STREAM[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, len = Math.sqrt(l2); return { a, b, dx, dz, l2, len, ux: dx / len, uz: dz / len, slope: Math.max(0, a.y - b.y) / len }; });
export const inStreamBox = (x, z) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3];

/** How a point stands against every piece of the line: [distance, fraction along it, piece]. */
function near(S, x, z) {
  const t = Math.max(0, Math.min(1, ((x - S.a.x) * S.dx + (z - S.a.z) * S.dz) / S.l2));
  return [Math.hypot(x - S.a.x - S.dx * t, z - S.a.z - S.dz * t), t];
}
/**
 * The water here, or null on dry land: {y, deep, hw, d (from the middle), ux, uz (downstream), speed, k (0 at the bank to
 * 1 well in), name, i}. `speed` is how fast it is going: slow in a pool, quick in a rapid, quicker still at a drop.
 */
export function streamAt(x, z) {
  if (!inStreamBox(x, z)) return null;
  let best = null, bd = 1e9, bt = 0;
  for (const S of SEGS) { const [d, t] = near(S, x, z); if (d < bd && d < lerp(S.a.hw, S.b.hw, t)) { best = S; bd = d; bt = t; } }
  if (!best) return null;
  const { a, b } = best, hw = lerp(a.hw, b.hw, bt), pool = a.name ? 1 - bt : b.name ? bt : 0;
  return { y: lerp(a.y, b.y, bt), deep: lerp(a.deep, b.deep, bt), hw, d: bd, ux: best.ux, uz: best.uz, speed: lerp(Math.min(7.5, 2.6 + best.slope * 22), 0.9, pool), k: 1 - smoothstep(hw * 0.72, hw, bd), name: a.name && bt < 0.5 ? a.name : b.name && bt >= 0.5 ? b.name : null, i: SEGS.indexOf(best) };
}
/** The ground, `base` high before the river was cut: its bed under the water, banks that hold it in, then as it was. */
export function carve(x, z, base) {
  if (!inStreamBox(x, z)) return base;
  const q = streamAt(x, z);
  if (q) return q.y - 0.35 - q.deep * (1 - (q.d / q.hw) ** 4);
  let e = 1e9; const around = [];
  for (const S of SEGS) { const [d, t] = near(S, x, z), edge = d - lerp(S.a.hw, S.b.hw, t); if (edge < e) e = edge; around.push([edge, lerp(S.a.y, S.b.y, t)]); }
  if (e > 30) return base;
  let top = -1e9; for (const [edge, y] of around) if (edge < e + 5) top = Math.max(top, y);      // between two levels the higher bank wins, so no water stands in the air
  return lerp(top + 1.15, base, smoothstep(2, 30, e));
}
