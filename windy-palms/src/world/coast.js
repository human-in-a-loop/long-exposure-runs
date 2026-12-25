// The land between the city and the sea: hills that run down to a beach all round the island. Real ground, so it can be
// skated down, and the water can be reached and swum in from any side.
import { MAT, SURF, PAL } from './materials.js';
import { CITY, BOUNDS, SOUTH, WATER_Y } from './layout.js';
import { beyond } from './isle.js';
import { mixCol, shade } from './kit.js';
import { palm } from './props.js';
import { shrub, rock, pine } from './parks/hills/bits.js';
import { fbm2, noise2, clamp, clamp01, lerp, smoothstep, rng } from '../core/math.js';

const STEP = 11, SEA = WATER_Y, SAND_AT = 34;                  // metres between spokes; the last stretch of each is beach

/** Where the city's ground stops above water, going round: spokes as [x, z, outward x, outward z, most length]. */
function edge() {
  const [, z0, x1, z1] = BOUNDS, out = [], WEST = -303, SW = SOUTH.x0;
  const line = (ax, az, bx, bz, nx, nz) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP)); for (let i = 0; i <= n; i++) out.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n, nx, nz, 460]); };
  const fan = (x, z, from, to, n, most) => { for (let i = 1; i < n; i++) { const a = from + (to - from) * i / n; out.push([x, z, Math.cos(a), Math.sin(a), most]); } };
  const E = 0, S = Math.PI / 2, W = Math.PI, N = -Math.PI / 2;
  fan(WEST, -224, S, W, 7, 44); line(WEST, -224, WEST, z0, -1, 0);      // the north-west headland, closed off towards the bay
  fan(WEST, z0, W, W + S, 14, 460); line(WEST, z0, x1, z0, 0, -1); fan(x1, z0, N, E, 14, 460); line(x1, z0, x1, z1, 1, 0); fan(x1, z1, E, S, 14, 460);
  line(x1, z1, SW, z1, 0, 1); fan(SW, z1, S, W, 14, 460); line(SW, z1, SW, 400, -1, 0); fan(SW, 400, W, W + S, 7, 44);
  return out;
}

const SAGE = 0x84a068, OLIVE = 0x6f8a48, GOLD = 0xd2bd6c, TERRA = 0xc4875a;
function colour(x, y, z, ny) {
  const g = fbm2(x / 34, z / 34, 3), t = noise2(x / 9 + 5, z / 9);
  let c = mixCol(GOLD, SAGE, smoothstep(0.42, 0.56, g)); c = mixCol(c, OLIVE, smoothstep(0.56, 0.7, g) * 0.9); c = mixCol(c, TERRA, clamp01((0.78 - ny) * 4) * 0.75); c = shade(c, 0.92 + t * 0.16);
  return mixCol(c, mixCol(PAL.sand, 0xf0d9a6, noise2(x / 13, z / 13) * 0.7), smoothstep(-1.2, -3.6, y));
}

/** ground(x, z): height of the city's own mesh at the edge. */
export function coast(b, ground) {
  const spokes = edge().map(([x, z, nx, nz, most]) => {
    let t = 0; while (t < most && beyond(x + nx * t, z + nz * t) < 0) t += 4; t = clamp(t, 40, most);
    const h0 = x >= BOUNDS[0] && z >= SOUTH.z0 - 1 && x <= 287 ? 0 : ground(x, z), run = Math.max(6, t - SAND_AT);
    const at = (u, y) => [x + nx * u, y, z + nz * u];
    const pts = [at(0, h0)];
    for (let k = 1; k <= 5; k++) { const s = k / 5, u = run * s, ease = lerp(s, s * s * (3 - 2 * s), 0.35), px = x + nx * u, pz = z + nz * u, lump = (fbm2(px / 46 + 9, pz / 46, 3) - 0.5) * (5 + Math.max(0, h0) * 0.2) * Math.sin(Math.PI * s); pts.push(at(u, Math.max(SEA + 2.2, lerp(h0, SEA + 2.2, ease) + lump))); }
    pts.push(at(t - 12, SEA + 0.9), at(t, SEA - 0.4), at(t + 24, SEA - 6.5), at(t + 75, SEA - 24));
    return pts;
  });
  // shared normals, so the slopes shade smoothly
  const n = spokes.length, R = spokes[0].length, nrm = spokes.map(() => Array.from({ length: R }, () => [0, 0, 0])), faces = [];
  const face = (i, k, j, m, p, q) => {
    const A = spokes[i][k], B = spokes[j][m], C = spokes[p][q], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; if (X * X + Y * Y + Z * Z < 1e-4) return; if (Y < 0) { X = -X; Y = -Y; Z = -Z; }
    for (const [a, c] of [[i, k], [j, m], [p, q]]) { nrm[a][c][0] += X; nrm[a][c][1] += Y; nrm[a][c][2] += Z; }
    faces.push([i, k, j, m, p, q]);
  };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (Math.hypot(spokes[j][0][0] - spokes[i][0][0], spokes[j][0][2] - spokes[i][0][2]) > STEP * 2.5) continue; for (let k = 0; k + 1 < R; k++) { face(i, k, j, k, j, k + 1); face(i, k, j, k + 1, i, k + 1); } }
  const sand = { mat: MAT.SAND, surf: SURF.SAND }, land = { mat: MAT.ROCK, surf: SURF.ROCK }, made = new Map();
  const vert = (i, k, S, key) => { const id = i * 100 + k * 2 + key; let v = made.get(id); if (v === undefined) { const p = spokes[i][k], q = nrm[i][k], l = Math.hypot(...q) || 1; v = b.vert(p[0], p[1], p[2], q[0] / l, q[1] / l, q[2] / l, p[0], p[2], { ...S, c: colour(p[0], p[1], p[2], q[1] / l) }); made.set(id, v); } return v; };
  for (const [i, k, j, m, p, q] of faces) { const beach = Math.max(k, m, q) >= 6, S = b._s(beach ? sand : land), key = beach ? 1 : 0; b.tri(vert(i, k, S, key), vert(j, m, S, key), vert(p, q, S, key), S); }
  plants(b, spokes);
}

/** Palms along the sand, scrub, rocks and pines up the slopes. */
function plants(b, spokes) {
  const r = rng(9173), put = (x, y, z, f) => b.at(x, y - 0.1, z, r() * 360, f); let seed = 40;
  for (let i = 3; i < spokes.length; i += 1) {
    const p = spokes[i], k = 1 + (r() * 4 | 0), a = p[k], c = p[k + 1], t = r(), x = lerp(a[0], c[0], t), y = lerp(a[1], c[1], t), z = lerp(a[2], c[2], t), shore = p[6], steep = p[0][1] > 25;
    if (x > CITY.x0 && x < CITY.x1 && z > CITY.z0 && z < SOUTH.z0) continue;
    if (i % 5 === 0 && y > -2.5) { const tall = r.range(7, 11), lean = r.range(1, 2.6); put(shore[0] + r.range(-3, 3), shore[1] - 0.5, shore[2] + r.range(-3, 3), () => palm(b, { h: tall, seed: seed++, lean, fronds: 8, solid: false })); }
    if (i % 4 === 1 && y > -1.5) put(x, y, z, () => (steep && r() < 0.6 ? pine(b, { h: r.range(6, 10), seed: seed++ }) : shrub(b, { r: r.range(1, 2.2), h: r.range(0.7, 1.6), seed: seed++, c: [0x7f8f4c, 0x98a05a, 0x6f8052][seed % 3] })));
    if (i % 9 === 4 && y > -3) put(x, y, z, () => rock(b, { r: r.range(0.9, 2.6), seed: seed++, c: 0xc99a6c, solid: false }));
  }
}
