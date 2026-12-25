// Ground meshes for the hills and the beach. The flat city floor belongs to city.js.
import { MAT, SURF, PAL } from './materials.js';
import { CITY, BEACH, PLOTS, RIVER, DOME, hillY, beachY } from './layout.js';
import { mixCol, shade } from './kit.js';
import { palm } from './props.js';
import { agave, shrub, rock, pine } from './parks/hills/bits.js';
import { coast } from './coast.js';
import { CUTS, TRAIL, SKYLINE } from './parks/hills/lines.js';
import { noise2, fbm2, clamp, clamp01, lerp, smoothstep, rng } from '../core/math.js';

const span = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const joined = (...parts) => parts.flat().filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-6);
const P = PLOTS.sandbar;
// One set of grid lines for every patch, so neighbours share their border vertices and no cracks can open.
const X = joined(span(BEACH.x0, P.x0, 12), span(P.x0, P.x1, 10), span(P.x1, CITY.x0, 8), span(CITY.x0, -190, 13), span(-190, CITY.x1, 10.4), span(CITY.x1, 336, 9.8), span(336, 466, 15));
const ZN = joined(span(-556, -500, 17), span(-500, -430, 12), span(-430, CITY.z0, 8.2));
const ZE = joined(span(CITY.z0, 275, 14), span(275, 400, 7), span(400, 466, 11));
const ZB = joined(span(BEACH.z0, RIVER.z0, 11), span(RIVER.z0, RIVER.z1, 22), span(RIVER.z1, P.z0, 7), span(P.z0, P.z1, 10), span(P.z1, BEACH.z1, 12));

// The upper half of Skyline Drive, up to where it turns back: height and z of the road for an x
const UPPER = SKYLINE.slice(0, SKYLINE.findIndex((p, i) => i && p[0] < SKYLINE[i - 1][0])), roadAt = (x) => { let i = 1; while (i < UPPER.length - 1 && UPPER[i][0] < x) i++; const a = UPPER[i - 1], b = UPPER[i], t = clamp01((x - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

/** Natural height, pushed down wherever something is built into the hillside. */
function height(x, z) {
  let h = hillY(x, z); if (z > CITY.z0 - 1e-6 && x <= CITY.x1 + 1e-6 && !(x > CITY.x1 - 1e-3 && z > PLOTS.ditch.z0 && z < PLOTS.ditch.z1)) return x < BEACH.x1 ? beachY(x) : 0;   // the channel mouth below the dam stays dug out
  if (x < -287) h = lerp(x < BEACH.x1 ? beachY(x) : 0, h, smoothstep(0, 26, CITY.z0 - z));
  if (z > CITY.z0) return h;
  let near = Infinity, cap = Infinity;
  for (const c of CUTS) { const dx = x - c[0], dz = z - c[2]; if (dx > 60 || dx < -60 || dz > 60 || dz < -60) continue; const d = Math.sqrt(dx * dx + dz * dz) - c[3]; if (d < near) near = d; const k = c[1] - 1.9 + Math.max(0, d - 6.5) * 1.15; if (k < cap) cap = k; }
  if (z > -453) { const e = Math.abs(x - DOME.x), s = z + 457.2; cap = Math.min(cap, 105.4 - 0.33 * Math.hypot(e, s) + Math.max(0, e - 1.2 * s) * 1.1); }    // the slope below the Dome stays under the line of sight from the start point, so the city lies open from the first second
  if (z < DOME.z) cap = Math.min(cap, DOME.y - 0.9 + Math.max(0, Math.hypot(x - DOME.x, z - DOME.z) - DOME.r - 14) * 1.2);                                  // nor does the hill behind it grow over the rim
  // the ridge between Skyline Drive and the city is taken down to the road: first the letters stand clear on your right, then the whole town does
  if (x > 0 && x < 318 && z < -384 && (z < -433 || x > 172)) { const [y, z0] = roadAt(x), d = z - z0; if (d > 0) cap = Math.min(cap, Math.max(y - 1.9 - d * 0.3 * smoothstep(165, 195, x) + Math.max(0, 34 - x) * 0.4, x > 172 ? 95 - 0.8 * Math.hypot(x - 172, z + 421) : 0)); }
  cap = Math.max(cap, -0.3);
  if (z > -232 && near > 1) h = Math.max(h, 0);                          // no ditch along the edge of the city
  if (z > -414 && z < -330 && x > 30 && x < 210) cap = Math.min(cap, TRAIL.y(clamp(x, 64, 168)) - 1.6 - (z + 414) * 0.42 + Math.max(0, 62 - x, x - 172) * 1.1);   // keeps the letters in sight of the city
  if (z > -384 && z < -318 && x > 170 && x < 330) cap = Math.min(cap, 48.5 - (z + 382) * 0.34 + Math.max(0, 214 - x, x - 292) * 1.1);                 // opens the view from the Skyline lookout
  return Math.min(h, cap);
}
const patch = (xs, zs) => { const W = xs.length, y = new Float32Array(W * zs.length); zs.forEach((z, j) => xs.forEach((x, i) => { y[j * W + i] = height(x, z); })); return { xs, zs, W, y }; };
const NORTH = patch(X, ZN), EAST = patch(X.filter((x) => x >= CITY.x1 - 1e-6), ZE), SHORE = patch(X.filter((x) => x <= BEACH.x1 + 1e-6), ZB);
const cell = (a, v) => { let i = 0, j = a.length - 2; while (i < j) { const m = (i + j + 1) >> 1; if (a[m] <= v) i = m; else j = m - 1; } return i; };

/** Height of the ground mesh itself (not the smooth function behind it): put anything that must not float or sink on this. */
export function groundY(x, z) {
  const p = z < CITY.z0 ? NORTH : x > CITY.x1 ? EAST : x < BEACH.x1 ? SHORE : null; if (!p) return 0;
  const i = cell(p.xs, x), j = cell(p.zs, z), u = clamp01((x - p.xs[i]) / (p.xs[i + 1] - p.xs[i])), v = clamp01((z - p.zs[j]) / (p.zs[j + 1] - p.zs[j])), k = j * p.W + i, a = p.y[k], q = p.y[k + 1], d = p.y[k + p.W], c = p.y[k + p.W + 1];
  if ((i + j) & 1) return u > v ? a + (q - a) * u + (c - q) * v : a + (c - d) * u + (d - a) * v;
  return u + v < 1 ? a + (q - a) * u + (d - a) * v : c + (d - c) * (1 - u) + (q - c) * (1 - v);
}

function draw(b, p, color, style, skip) {
  const S = b._s(style), { xs, zs, W, y } = p, ids = [];
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const g = (k, m) => y[clamp(m, 0, zs.length - 1) * W + clamp(k, 0, W - 1)], dx = xs[Math.min(W - 1, i + 1)] - xs[Math.max(0, i - 1)], dz = zs[Math.min(zs.length - 1, j + 1)] - zs[Math.max(0, j - 1)];
    const nx = (g(i - 1, j) - g(i + 1, j)) / dx, nz = (g(i, j - 1) - g(i, j + 1)) / dz, l = Math.hypot(nx, 1, nz); ids.push(b.vert(x, g(i, j), z, nx / l, 1 / l, nz / l, x, z, { ...S, c: color(x, g(i, j), z, 1 / l) }));
  }));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    if (skip && skip(xs[i], zs[j], xs[i + 1], zs[j + 1])) continue;
    const a = ids[j * W + i], q = ids[j * W + i + 1], c = ids[(j + 1) * W + i + 1], d = ids[(j + 1) * W + i];
    if ((i + j) & 1) { b.tri(a, q, c, S); b.tri(a, c, d, S); } else { b.tri(a, q, d, S); b.tri(q, c, d, S); }
  }
}

/** Is this spot clear of everything that runs down the hill? */
const clear = (x, z, m) => { for (const c of CUTS) if (Math.hypot(x - c[0], z - c[2]) < c[3] + m) return false; return Math.hypot(x - DOME.x, z - DOME.z) > DOME.r + m; };
/** Dry scrub in loose clumps, boulders, a few pines on the high ground and leaning palms lower down. */
function plants(b) {
  const r = rng(4711), put = (x, z, f) => b.at(x, groundY(x, z) - 0.08, z, r() * 360, f); let seed = 1;
  for (let k = 0, tries = 0; k < 19 && tries < 400; tries++) {
    const x = r.range(-230, 360), z = r.range(-505, -222); if (!clear(x, z, 9)) continue; k++;
    for (let i = 0; i < 4; i++) { const u = x + r.range(-6, 6), v = z + r.range(-5, 5); if (!clear(u, v, 5)) continue; put(u, v, () => shrub(b, { r: r.range(0.9, 2.1), h: r.range(0.7, 1.5), seed: seed++, c: [0x7f8f4c, 0x98a05a, 0x6f8052][i % 3] })); }
    const u = x + r.range(-7, 7), v = z + r.range(-7, 7); if (clear(u, v, 6)) put(u, v, () => (k & 1 ? rock(b, { r: r.range(0.8, 2.4), seed: seed++, c: 0xc99a6c }) : agave(b, { r: 1.5, n: 5, seed: seed++, c: 0x86ab8c })));
  }
  for (let k = 0, tries = 0; k < 14 && tries < 300; tries++) { const x = r.range(-240, 350), z = r.range(-520, -300); if (groundY(x, z) < 34 || !clear(x, z, 8) || (x > 50 && x < 200 && z > -432 && z < -330)) continue; k++; put(x, z, () => b.at(0, 0, 0, () => pine(b, { h: r.range(7, 11), seed: seed++ }))); }
  for (const [x, z] of [[-140, -218], [-32, -226], [82, -224], [166, -221], [236, -228]]) if (clear(x, z, 3)) put(x, z, () => palm(b, { h: r.range(8, 11), seed: seed++, lean: 2, fronds: 8, solid: false }));
}

const SAGE = 0x84a068, OLIVE = 0x6f8a48, GOLD = 0xd2bd6c, TERRA = 0xc4875a, CLAY = 0xb0704e;
/** Dry-summer hillside: gold grass on the open slopes, sage and olive in the folds, terracotta where it is steep. */
function hillside(x, y, z, ny) {
  const g = fbm2(x / 34, z / 34, 3), t = noise2(x / 9 + 5, z / 9), f = fbm2(x / 70 + 9, z / 70, 2);
  let c = mixCol(GOLD, SAGE, smoothstep(0.42, 0.56, g)); c = mixCol(c, OLIVE, smoothstep(0.56, 0.7, g) * 0.9); c = mixCol(c, TERRA, smoothstep(0.58, 0.78, f) * 0.3);
  c = mixCol(c, t > 0.5 ? TERRA : CLAY, clamp01((0.74 - ny) * 4.5) * 0.7); return shade(mixCol(c, OLIVE, y < 5 ? 0.4 * (1 - y / 5) : 0), 0.92 + t * 0.16);
}

export function buildTerrain(b) {
  const st = { mat: MAT.ROCK, surf: SURF.ROCK };
  draw(b, NORTH, hillside, st, (x0, z0, x1, z1) => x1 <= -302.9 && z1 <= -228); draw(b, EAST, hillside, st);      // west of that line the headland takes over
  plants(b); coast(b, groundY);
  // beach, minus the river mouth and the Sandbar plinth; darker where the waves reach, a dry golden band at the top
  const sand = (x, y, z) => mixCol(mixCol(PAL.sand, 0xf0d9a6, noise2(x / 13, z / 13) * 0.7), 0xb08f62, smoothstep(-4.4, -5.8, y));
  draw(b, SHORE, sand, { mat: MAT.SAND, surf: SURF.SAND }, (x0, z0, x1, z1) => (z0 >= RIVER.z0 - 0.1 && z1 <= RIVER.z1 + 0.1) || (x0 >= P.x0 - 0.1 && x1 <= P.x1 + 0.1 && z0 >= P.z0 - 0.1 && z1 <= P.z1 + 0.1));
}
