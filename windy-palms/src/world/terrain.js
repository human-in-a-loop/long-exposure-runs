// Ground meshes for the hills and the beach. The flat city floor belongs to city.js.
import { MAT, SURF, PAL } from './materials.js';
import { CITY, BEACH, PLOTS, RIVER, hillY, beachY, DAM } from './layout.js';
import { mixCol } from './kit.js';
import { noise2, fbm2, clamp, smoothstep } from '../core/math.js';

/** Height-field patch on an irregular grid; cells for which skip(x0,z0,x1,z1) is true are left out. */
function field(b, xs, zs, height, color, style, skip) {
  const S = b._s(style), ids = [], e = 1.2;
  for (const z of zs) for (const x of xs) {
    const y = height(x, z), nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    ids.push(b.vert(x, y, z, nx / l, 2 * e / l, nz / l, x, z, { ...S, c: color(x, y, z, 2 * e / l) }));
  }
  const W = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    if (skip && skip(xs[i], zs[j], xs[i + 1], zs[j + 1])) continue;
    const a = ids[j * W + i], q = ids[j * W + i + 1], c = ids[(j + 1) * W + i + 1], d = ids[(j + 1) * W + i];
    if ((i + j) & 1) { b.tri(a, q, c, S); b.tri(a, c, d, S); } else { b.tri(a, q, d, S); b.tri(q, c, d, S); }
  }
}
const span = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const joined = (...parts) => parts.flat().filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-6);

export function buildTerrain(b) {
  const col = (x, y, z, ny) => { const g = fbm2(x / 26, z / 26, 3), t = noise2(x / 7, z / 7); let c = mixCol(PAL.scrub, PAL.grass, clamp((g - 0.42) * 3.2, 0, 0.75)); c = mixCol(c, PAL.rock, clamp((0.86 - ny) * 4, 0, 1)); return mixCol(c, y < 4 ? PAL.grass : PAL.dirt, y < 4 ? 0.5 * (1 - y / 4) : t * 0.25); };
  const st = { mat: MAT.ROCK, surf: SURF.ROCK };
  // north hills run the full width; east hills sit south of them
  field(b, joined(span(-430, CITY.x0, 9), span(CITY.x0, CITY.x1, 7), span(CITY.x1, 466, 8)), joined(span(-556, -430, 10), span(-430, CITY.z0, 6)), hillY, col, st);
  field(b, span(CITY.x1, 466, 7), joined(span(CITY.z0, 275, 8), span(275, 400, 6), span(400, 466, 8)), hillY, col, st);
  // beach, minus the river mouth and the Sandbar plinth
  const P = PLOTS.sandbar, sand = (x, y) => mixCol(PAL.sand, 0xb99a6b, smoothstep(-4.6, -5.8, y));
  field(b, joined(span(BEACH.x0, P.x0, 8), span(P.x0, P.x1, 7), BEACH.x1 - P.x1 > 1e-6 ? [BEACH.x1] : []), joined(span(BEACH.z0, RIVER.z0, 9), span(RIVER.z0, RIVER.z1, 11), span(RIVER.z1, P.z0, 7), span(P.z0, P.z1, 10), span(P.z1, BEACH.z1, 10)), (x) => beachY(x) + 0.0, sand, { mat: MAT.SAND, surf: SURF.SAND },
    (x0, z0, x1, z1) => (z0 >= RIVER.z0 - 0.1 && z1 <= RIVER.z1 + 0.1) || (x0 >= P.x0 - 0.1 && x1 <= P.x1 + 0.1 && z0 >= P.z0 - 0.1 && z1 <= P.z1 + 0.1));
  void DAM;
}
