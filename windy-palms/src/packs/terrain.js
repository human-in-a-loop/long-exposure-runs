// Ground for an add-on island: a heightfield on a wheel of spokes that follows the island's own shoreline
// (world/isle.js isleRadius), shelving off into the sea all round. Real ground, so it can all be skated and walked.
// Everything here is in the island's own coordinates: (0, 0) is its middle, y is world height (the sea is at -6).
import { MAT, SURF } from '../world/materials.js';
import { isleRadius, shelf } from '../world/isle.js';
import { mixCol, shade } from '../world/kit.js';
import { TAU, clamp01, lerp, smoothstep, noise2 } from '../core/math.js';

/**
 * How high the island is at (x, z). height(x, z, d) says how high the land would be; near the shore it is brought down to the
 * beach. flats: [{x, z, r, y}] levelled for building on. blend: [from, to] metres inland over which the land rises.
 */
export function islandGround(I, height, { flats = [], blend = [20, 64] } = {}) {
  return (x, z) => {
    const d = Math.hypot(x, z), b = d - isleRadius(I, Math.atan2(z, x));
    if (b >= 0) return shelf(b);
    let h = height(x, z, d);
    for (const f of flats) h = lerp(h, f.y, 1 - smoothstep(f.r, f.r + 18, Math.hypot(x - f.x, z - f.z)));
    return lerp(-6.3 + 3.1 * clamp01(-b / 26), h, smoothstep(blend[0], blend[1], -b));
  };
}

/** Does the point lie on the island, at least `in` metres in from the beach? */
export const onLand = (I, x, z, inland = 4) => Math.hypot(x, z) < isleRadius(I, Math.atan2(z, x)) - inland;

/**
 * Draw the ground into b. ground: from islandGround(). colour(x, y, z, ny) -> hex for the surface above water.
 * sand: the colour of the beach and shallows. spokes/rings: fineness (cost is about 2 * spokes * (rings + 4) triangles).
 * solid: false for the far-off silhouette.
 */
export function islandTerrain(b, I, ground, { colour, sand = 0xe6cb98, mat = MAT.GRASS, surf = SURF.GRASS, spokes = 112, rings = 30, solid = true } = {}) {
  const OUT = [5, 25, 75, 132], P = [], N = [], C = [], rows = rings + OUT.length + 1;
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * TAU, R = isleRadius(I, a);
    for (let k = 0; k < rows; k++) {
      const d = k <= rings ? R * k / rings : R + OUT[k - rings - 1], x = Math.cos(a) * d, z = Math.sin(a) * d, y = k <= rings ? ground(x, z) : shelf(OUT[k - rings - 1]);
      let n;
      if (k <= rings) { const e = 2.2, nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), l = Math.hypot(nx, 2 * e, nz); n = [nx / l, 2 * e / l, nz / l]; }
      else { const l = Math.hypot(0.3, 1); n = [Math.cos(a) * 0.3 / l, 1 / l, Math.sin(a) * 0.3 / l]; }
      P.push([x, y, z]); N.push(n);
      const t = noise2(x / 8 + 3, z / 8);
      C.push(y < -8 ? mixCol(0x9a8f6a, 0x16323c, smoothstep(-8, -50, y)) : y < -3.4 ? shade(sand, 0.94 + t * 0.12) : mixCol(shade(colour(x, y, z, n[1]), 0.93 + t * 0.14), sand, smoothstep(-2.4, -3.4, y)));
    }
  }
  const made = new Map(), S = { solid };
  const vert = (i, k, st) => { const id = i * rows + k + (st.surf === surf ? 0 : st.surf === SURF.SAND ? 0.25 : 0.5); let v = made.get(id); if (v === undefined) { const q = i * rows + k, p = P[q], n = N[q]; v = b.vert(p[0], p[1], p[2], n[0], n[1], n[2], p[0], p[2], { ...st, c: C[q] }, 1); made.set(id, v); } return v; };
  const soil = b._s({ mat, surf, ...S }), beach = b._s({ mat, surf: SURF.SAND, ...S }), steep = b._s({ mat, surf: SURF.ROCK, ...S });
  for (let i = 0; i < spokes; i++) {
    const j = (i + 1) % spokes;
    for (let k = 0; k + 1 < rows; k++) for (const [a, c, d] of [[[i, k], [j, k], [j, k + 1]], [[i, k], [j, k + 1], [i, k + 1]]]) {
      const ys = (P[a[0] * rows + a[1]][1] + P[c[0] * rows + c[1]][1] + P[d[0] * rows + d[1]][1]) / 3, ny = (N[a[0] * rows + a[1]][1] + N[c[0] * rows + c[1]][1] + N[d[0] * rows + d[1]][1]) / 3;
      const st = ys < -3.4 ? beach : ny < 0.66 ? steep : soil;
      b.tri(vert(a[0], a[1], st), vert(c[0], c[1], st), vert(d[0], d[1], st), st);
    }
  }
}
