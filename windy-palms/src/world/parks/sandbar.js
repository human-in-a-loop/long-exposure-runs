// The Sandbar: a sunny concrete plinth on the beach. One long swimming pool that starts as a beach you can roll into, bends
// through a snake run and ends in a three-leaf clover; beside it a wave that froze just as it was about to break.
// The first ride: off the lifeguard deck, down the coral slide, through the barrel, over the dunes and into the clover.
import { ccw, circle, mixCol, smin, traceField } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { PLOTS, beachY } from '../layout.js';
import { blob, blobGlow, palm, post } from '../props.js';
import { DEG, clamp, lerp, noise2, smoothstep } from '../../core/math.js';
import { hump, paint, pop, strip } from './deepdish.js';

const P = PLOTS.sandbar, DEPTH = 2.2, R = 2.4, DECK = 4.5;
const AQUA = PAL.turquoise, CORAL = 0xff6f61, SUN = 0xffd23f, WHITE = 0xfffaf0, STONE = 0xf3e6cf;
const wood = { c: 0xd9b083, mat: MAT.WOOD }, still = { solid: false }, dressing = { solid: false, detail: true };
/** Smooth curve through [[at, value], ...]. */
const keys = (K, x) => { if (x <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (x <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smoothstep(K[i - 1][0], K[i][0], x)); return K[K.length - 1][1]; };

// ---------------------------------------------------------------- the pool
const ROUND = [[-330, 79, 8], [-320.5, 90.5, 8.2], [-329.5, 102, 7.4]], LEAF = [[-323, 151, 7.4], [-315.6, 163.4, 7.3], [-330.4, 163.4, 7.3]], SNAKE = [[-329, 104], [-319.5, 116], [-329.5, 128], [-323, 141], [-323, 148]];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - 3.5; };
const disc = (x, z) => (c) => Math.hypot(x - c[0], z - c[1]) - c[2], blend = (list, k) => list.reduce((a, d) => smin(a, d, k));
function shore(x, z) { const s = blend(SNAKE.slice(1).map((q, i) => seg(x, z, SNAKE[i], q)), 3.5); return smin(smin(blend(ROUND.map(disc(x, z)), 5), s, 3), blend(LEAF.map(disc(x, z)), 2.2), 3); }
/** How deep the pool is, 0..1, from north to south: a beach, a deep end, rollers through the snake, a full clover. */
const deep = (z) => keys([[72, 0], [87, 0.86], [98, 0.92], [108, 0.72], [142, 0.76], [152, 1]], z) + 0.11 * Math.cos((z - 111) / 7 * Math.PI) * smoothstep(107, 111, z) * (1 - smoothstep(139, 143, z));
const slopeK = (z) => (deep(z + 0.05) - deep(z - 0.05)) / 0.1;

/** Keep the part of a polygon with z on one side of a line. */
const clip = (o, z, sg) => o.flatMap((p, i) => { const q = o[(i + 1) % o.length], a = (p[1] - z) * sg, b = (q[1] - z) * sg, out = a >= 0 ? [p] : []; if ((a > 0 && b < 0) || (a < 0 && b > 0)) out.push([lerp(p[0], q[0], a / (a - b)), z]); return out; });

function pool(b) {
  const O = ccw(traceField(shore, [-344, 66, -304, 176], 1)), v0 = b.pos.n / 3, hidden = { solid: false, vis: false };
  const wet = (x, y, z) => mixCol(mixCol(0xe9fbf6, 0x86dfe0, smoothstep(-0.1, -1.1, y)), 0x4fc3d6, smoothstep(-1.2, -2.2, y) * 0.8 + 0.2 * noise2(x * 0.35, z * 0.35));
  const { floorRing } = b.bowl({ outline: O, R, depth: DEPTH, style: { c: 0x9fe6e4, mat: MAT.CONCRETE }, tile: { c: 0x2f8fd0, mat: MAT.TILE }, floor: hidden, coping: false });
  // The kit digs a level pool; squash its walls to the depth each part should have, normals included.
  let Q = b.pos.a, N = b.nrm.a; const walls = []; for (let i = v0; i < b.pos.n / 3; i++) { const z = Q[i * 3 + 2], k = deep(z), y = Q[i * 3 + 1], n = [k * N[i * 3], N[i * 3 + 1], k * N[i * 3 + 2] - slopeK(z) * y * N[i * 3 + 1]], l = Math.hypot(...n) || 1; Q[i * 3 + 1] = k * y; for (let q = 0; q < 3; q++) N[i * 3 + q] = n[q] / l; walls.push(i); }
  paint(b, walls.filter((i) => b.mt.a[i * 4] !== MAT.TILE), wet);
  // Floor in thin strips so it can follow the depth.
  const zs = floorRing.map((p) => p[1]), z1 = Math.max(...zs), STEP = 0.9, f0 = b.pos.n / 3, floor = [];
  for (let z = Math.min(...zs); z < z1; z += STEP) { const o = clip(clip(floorRing, z, 1), z + STEP, -1).filter((p, i, a) => Math.hypot(p[0] - a[(i + 1) % a.length][0], p[1] - a[(i + 1) % a.length][1]) > 1e-4); if (o.length > 2) b.deck(o, [], 0, { c: 0x9fe6e4, mat: MAT.CONCRETE }); }
  Q = b.pos.a; N = b.nrm.a; for (let i = f0; i < b.pos.n / 3; i++) { const z = Q[i * 3 + 2], s = slopeK(z) * DEPTH, l = Math.hypot(1, s); Q[i * 3 + 1] = -DEPTH * deep(z); N[i * 3 + 1] = 1 / l; N[i * 3 + 2] = s / l; floor.push(i); }
  paint(b, floor, wet);
  // A soft line along the snake links the clover, the deep end and the beach, both ways: nobody is stuck in the clover for good.
  b.guide([[-330, 70], [-329.6, 80], [-327.5, 92], [-328, 101], [-325, 109], [-320.6, 116], [-324, 122], [-328.4, 128], [-326.4, 135], [-323.2, 142], [-323, 150], [-323, 157]].map(([x, z]) => [x, -DEPTH * deep(z), z]), { r: 3.2, k: 0.6 });
  // Coping wherever there is a wall worth the name, and a painted tile band all the way round.
  const n = O.length, inward = O.map((p, i) => { const a = O[(i - 1 + n) % n], c = O[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; }), wallAt = (i) => deep(O[i % n][1]) > 0.42, start = O.findIndex((_, i) => !wallAt(i) && wallAt(i + 1)) + 1; let len = 0; while (wallAt(start + len) && len < n) len++;
  const lip = Array.from({ length: len }, (_, i) => (start + i) % n); b.coping(lip.map((i) => [O[i][0], 0, O[i][1]]), lip.map((i) => inward[i]), { draw: false }); b.tube(lip.filter((_, i) => i % 2 === 0 || i === len - 1).map((i) => [O[i][0], -0.02, O[i][1]]), 0.055, { c: WHITE, mat: MAT.METAL, ...still }, { seg: 4, caps: false });
  strip(b, O.map((p, i) => [p[0] - inward[i][0] * 0.62, p[1] - inward[i][1] * 0.62]), 0.7, 0.014, { c: AQUA, mat: MAT.TILE }, true);
  strip(b, O.map((p, i) => [p[0] - inward[i][0] * 1.35, p[1] - inward[i][1] * 1.35]).filter((_, i) => i % 2 === 0), 0.16, 0.014, { c: SUN, mat: MAT.PAINT }, true);
  for (const [x, z] of [[-320.5, 91], [-330, 103], [-325, 122], [-326, 136], [-323, 151], [-315.6, 163.4], [-330.4, 163.4]]) { const y = -DEPTH * deep(z); b.cyl(x, y - 0.1, z, 0.34, y + 0.03, 0.34, 10, { c: 0xe8fffb, mat: MAT.GLOW, ...still }); b.glow({ p: [x, y + 0.5, z], c: 0x6ff2ff, r: 1.3, pool: 9 }); }
  return O;
}

// ---------------------------------------------------------------- the frozen wave
// One long ribbon. It starts as the curled back of the lifeguard deck, turns the corner, runs down beside the coral slide, throws over
// as a barrel, closes out, and dies away as a small shore break that hooks round at the end and sends you back to the pool.
const FOOT = -351, FRONT = rollIn(DECK, 26.5), TOE = 54 + FRONT[FRONT.length - 1][0], CORNER = 54.3, BEND = CORNER - Math.PI, HEAD = BEND - 28.5, HOOK = 160.4, TAIL = HOOK + 4.5 * Math.PI, SHORE = -356.6;
const height = (L, q) => { for (let i = 1; i < L.length; i++) if (q <= L[i][0]) return lerp(L[i - 1][1], L[i][1], clamp((q - L[i - 1][0]) / (L[i][0] - L[i - 1][0]), 0, 1)); return 0; };
/** Heights of the slides in front of the deck and of the boardwalk east of it, and of whatever the wave stands on. */
const WALK = rollIn(DECK, 14), slideY = (z) => height(FRONT, z - 54), base = (s, x, z) => (s < CORNER ? height(WALK, x + 327) : slideY(z));
/** Where the wave meets the ground, s metres along it. Beside the slides and in the barrel s is simply z. */
function foot(s) { if (s < BEND) return [BEND - s - 349, 52.3]; if (s < CORNER) { const a = (s - BEND) / 2; return [-349 - 2 * Math.sin(a), 54.3 - 2 * Math.cos(a)]; } if (s < HOOK) return [lerp(FOOT, SHORE, smoothstep(113, 133, s)), s]; const a = (s - HOOK) / 9; return [SHORE + 9 * (1 - Math.cos(a)), HOOK + 9 * Math.sin(a)]; }
const sweepA = (s) => keys([[HEAD, 3], [HEAD + 6, 74], [56, 74], [70, 66], [84, 96], [94, 232], [107, 232], [115, 120], [124, 64], [HOOK + 6.5, 62], [TAIL, 4]], s), bendR = (s) => keys([[54, 2.3], [68, 4.4], [84, 5], [94, 3.6], [107, 3.6], [126, 1.9]], s);
/** Point of the wave: s along it, v from its foot to its lip; q makes it fatter. Returns [x, y, z, outward x, outward z, angle]. */
function crest(s, v, q = 0) { const e = 0.02, [x, z] = foot(s), [x0, z0] = foot(s - e), [x1, z1] = foot(s + e), l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, a = sweepA(s) * DEG * v * (0.62 + 0.38 * v), r = bendR(s), d = (r + q) * Math.sin(a); return [x + nx * d, base(s, x, z) + r - (r + q) * Math.cos(a), z + nz * d, nx, nz, a]; }
/** Back of the wave: a rim, a rounded crown where it throws over, then a shoulder down to the edge of the beach. Same [x, y, z] at v 0 as the lip; h is roughly which way it faces. */
function shoulder(s, v) {
  const A = sweepA(s) * DEG, fat = 0.24 + 0.3 * smoothstep(60 * DEG, 110 * DEG, A), a1 = Math.min(A, 100 * DEG), [x, z] = foot(s), [, , , nx, nz] = crest(s, 1), r = bendR(s), y0 = base(s, x, z), t = 0.25 + 0.45 * smoothstep(1.75, 2.2, A), a = lerp(A, a1, clamp(v / t, 0, 1)), q = r + fat * Math.min(1, v * 4), d = q * Math.sin(a), top = Math.max(y0 + r - q * Math.cos(a), y0 + r * (1 - Math.cos(A)) * (1 - 0.3 * Math.min(1, v * 4))), rim = Math.max(0, 1 - v * 4);
  if (v <= t && A < 1.2) return [x + nx * d, top, z + nz * d, nx, 0.7, nz];
  if (v <= t) return [x + nx * d, top, z + nz * d, nx * (Math.sin(a) + rim * 2 * Math.cos(a)), rim * 2 * Math.sin(a) - Math.cos(a), nz * (Math.sin(a) + rim * 2 * Math.cos(a))];
  const k = Math.min(1, (v - t) / (1 - t)), out = s < CORNER ? d + 0.06 : s < HOOK ? lerp(Math.max(d + 0.4, 3.4), x - P.x0, smoothstep(55, 64, s)) : lerp(x - P.x0, d + 0.5, smoothstep(HOOK, HOOK + 4, s)), low = s < CORNER ? y0 - 0.2 : 0, w = lerp(d, out, k); return [x + nx * w, lerp(top, low, 1 - (1 - k) ** 1.4), z + nz * w, nx, 0.7, nz];
}
/** Vertex of a surface fn(s, v) with its normal, facing the way the last three numbers of fn point. */
const facing = (fn, s, v, p = fn(s, v)) => { const e = 0.03, g = 1e-3, [a, c, d, f] = [fn(s - e, v), fn(s + e, v), fn(s, Math.max(0, v - g)), fn(s, Math.min(1, v + g))], i = c.map((q, k) => q - a[k]), j = f.map((q, k) => q - d[k]), n = [i[1] * j[2] - i[2] * j[1], i[2] * j[0] - i[0] * j[2], i[0] * j[1] - i[1] * j[0]], h = fn(s, v), l = (Math.hypot(...n) || 1) * (n[0] * h[3] + n[1] * h[4] + n[2] * h[5] < 0 ? -1 : 1); return [p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l]; };
const span = (a, c, n) => Array.from({ length: n }, (_, i) => lerp(a, c, i / n));
const WAVE = [{ s: [...span(HEAD, HEAD + 6.5, 5), HEAD + 6.5, HEAD + 17.5, ...span(BEND, CORNER, 5), CORNER, ...FRONT.slice(1, -1).map((q) => 54 + q[0]), ...span(TOE, 84, 8), 84], n: 10, m: 4 }, { s: [...span(84, 94, 9), ...span(94, 107, 9), ...span(107, 120, 11), 120], n: 20, m: 8, fine: true }, { s: [...span(120, HOOK, 13), ...span(HOOK, TAIL, 9), TAIL], n: 10, m: 4 }];
/** Rows of a coarse stretch, so the fine middle joins its neighbours without a crack. */
const between = (fn, s, v, n) => { const k = Math.min(n - 1, Math.floor(v * n + 1e-6)), a = fn(s, k / n), c = fn(s, (k + 1) / n), t = v * n - k; return [0, 1, 2].map((i) => lerp(a[i], c[i], t)); };
const RIDE = [[-348.4, 54], [-348.4, 60], [-348.6, 67], [-349.6, 74], [-351.3, 81], [-352.4, 88], [-352.9, 94], [-353, 106], [-352.6, 112], [-351, 118.5], [-348, 125], [-344.6, 131], [-341.6, 136.5], [-339.4, 142.5], [-337.4, 148.5], [-334.8, 154.5], [-331.6, 160]];
function wave(b) {
  const foam = (x, y, z) => mixCol(0x1597ad, WHITE, clamp(smoothstep(3.6, 6.4, y) + 0.35 * noise2(x * 0.5, z * 0.25), 0, 1));
  for (const { s: S, n, m, fine } of WAVE) {
    const W = S.length, at = (u) => S[Math.round(u * (W - 1))], end = (u) => fine && (u === 0 || u === 1);
    const face = (u, v) => { const s = at(u), e = 0.03, p = crest(s - e, v), q = crest(s + e, v), [x, y, z, nx, nz, a] = crest(s, v), t = [nx * Math.cos(a), Math.sin(a), nz * Math.cos(a)], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], N = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]], l = Math.hypot(...N) * Math.sign(Math.cos(a) * N[1] - Math.sin(a) * (nx * N[0] + nz * N[2])); return [...(end(u) ? between(crest, s, v, n / 2) : [x, y, z]), N[0] / l, N[1] / l, N[2] / l]; };
    b.grid(W - 1, n, face, { c: AQUA, mat: MAT.FROST }).forEach((id, k) => { const v = Math.floor(k / W) / n, s = S[k % W], big = smoothstep(20, 120, sweepA(s)), curl = 0.5 + 0.5 * Math.sin(v * 15 - s * 0.42 + 2.2 * noise2(s * 0.12, v * 3)); paint(b, [id], () => mixCol(mixCol(0x0f9fb4, 0x45d6cf, clamp(v * 1.4, 0, 1)), WHITE, clamp(smoothstep(0.86, 0.97, v) + smoothstep(0.72, 0.95, curl) * 0.75 * big + (1 - big) * 0.35, 0, 1))); });
    paint(b, b.grid(W - 1, m, (u, v) => facing(shoulder, at(u), v, end(u) ? between(shoulder, at(u), v, m / 2) : undefined), { c: AQUA, mat: MAT.FROST }), foam);
  }
  // Foam that froze with it.
  const heart = (s) => { const [x, y, z] = crest(s, 1, 0.2); return [x, y, z]; };
  paint(b, b.grid(52, 8, (u, v) => { const s = lerp(86, 115.6, u), [x, y, z] = heart(s), a = v * 2 * Math.PI, lump = Math.abs(Math.sin(s * 1.9 + Math.sin(s * 0.7) + Math.sin(a) * 0.9)), q = (0.26 + 0.42 * lump + 0.25 * noise2(s * 0.9, a)) * Math.min(1, u * 9, (1 - u) * 9) + 0.02; return [x + q * Math.cos(a), y + q * 0.8 * Math.sin(a), z]; }, { c: WHITE, mat: MAT.PLAIN, ...still }, { up: (p) => { const h = heart(p[2]); return [p[0] - h[0], p[1] - h[1], 0]; } }), (x, y, z) => mixCol(WHITE, 0xbdeef0, noise2(x * 1.3 + 7, z * 1.1) * 0.7));
  // Lights in the deck make the barrel glow after dark.
  for (const z of [84, 93, 101, 109]) { b.deck(circle(0.24, 10, FOOT + 0.7, z), [], 0.014, { c: 0xd8ffff, mat: MAT.GLOW, ...still }); b.glow({ p: [FOOT - 1.2, 1.1, z], c: 0x5fe8ff, r: 0.9, pool: 9 }); }
  // Anywhere the lip is low enough to reach it behaves like the coping of a ramp: up, over, and back down inside.
  for (const [a, c] of [[HEAD + 2, 88], [118, TAIL - 3]]) { const L = WAVE.flatMap((q) => q.s).filter((q, i, l) => q >= a && q <= c && q !== l[i - 1]).map((q) => crest(q, 1)); b.coping(L, L.map((q) => [-q[3], -q[4]]), { c: WHITE, r: 0.06 }); }
  // Just hold push.
  b.guide(RIDE.map(([x, z]) => { const d = foot(z)[0] - x, r = bendR(z); return [x, z < TOE ? slideY(z) : z < 120 && d > 0 ? r - Math.sqrt(r * r - d * d) : 0, z]; }), { r: 5, k: 0.9 });
  // A roll of foam right across the doorway, from the beach up onto the face, hops everyone inside. c runs over the ground and up the wall.
  const R0 = 2.5, H = 0.68, Z = 87.5, W0 = 2.6, E0 = -2.6, C = [...[90, 68, 45, 22, 0].map((q) => [E0 - R0 * Math.sin(q * DEG), q]), [0, 0], [1.3, 0], ...[0, 22, 45, 68, 90].map((q) => [W0 + R0 * Math.sin(q * DEG), q])];
  paint(b, b.grid(C.length - 1, 10, (u, v) => {
    const [c, q] = C[Math.round(u * (C.length - 1))], dz = (v * 2 - 1) * R0 * Math.cos(q * DEG), ex = c - clamp(c, E0, W0), z = Z + dz, r = bendR(z), a = Math.max(0, c) / r, t = Math.min(1, Math.hypot(ex, dz) / R0), rim = c > 0 ? 0.04 : 0.026;
    const h = rim + (H - rim) * 0.5 * (1 + Math.cos(Math.PI * t)), k = t > 0.01 ? -(H - rim) * Math.PI / 2 / R0 * Math.sin(Math.PI * t) / (t * R0) : 0, n = [Math.sin(a) + k * ex * Math.cos(a), Math.cos(a) - k * ex * Math.sin(a), -k * dz], l = Math.hypot(...n);
    return [FOOT - Math.min(0, c) - (r - h) * Math.sin(a), c > 0 ? r - (r - h) * Math.cos(a) : h, z, n[0] / l, n[1] / l, n[2] / l];
  }, { c: WHITE, mat: MAT.PLAIN, surf: SURF.PAINT }), (x, y, z) => mixCol(0xffffff, 0xc2f0f0, clamp(noise2(x * 1.1 + 7, z * 0.9) * 1.5 - 0.6, 0, 0.6)));
}

// ---------------------------------------------------------------- the lifeguard deck
/** Side view of a ramp that rolls over, runs straight and rolls out: [[z, y], ...] from the top. */
function rollIn(h, deg, r = 8, n = 5) { const a = deg * DEG, d = r * Math.sin(a), y = r * (1 - Math.cos(a)), L = (h - 2 * y) / Math.tan(a), arc = (k) => [r * Math.sin(a * k / n), r * (1 - Math.cos(a * k / n))], idx = Array.from({ length: n + 1 }, (_, k) => k); return [...idx.map((k) => [arc(k)[0], h - arc(k)[1]]), ...idx.map((k) => { const [q, w] = arc(n - k); return [2 * d + L - q, w]; })]; }
function tower(b) {
  b.box(-351, DECK - 0.22, 50, -327, DECK, 54, wood, { faces: 'xXYzy' }); const planks = { c: 0x7fdcd4, mat: MAT.WOOD, surf: SURF.NORIDE }; b.quad([-327, 0, CORNER], [FOOT, 0, CORNER], [FOOT, DECK - 0.03, CORNER], [-327, DECK - 0.03, CORNER], planks); b.poly([[FOOT, 0, CORNER], ...[1, 0.76, 0.64, 0.52, 0.4].map((v) => { const p = shoulder(CORNER, v); return [p[0], Math.min(p[1], DECK - 0.03), CORNER]; }), [FOOT, DECK - 0.03, CORNER]], planks);
  b.grid(6, 1, (u, v) => { const s = lerp(BEND - 1.8, CORNER - 1e-3, u), [x, z] = foot(s), e = shoulder(s, 1); return [lerp(x, e[0], v), DECK - 0.2, lerp(z, e[2], v), 0, -1, 0]; }, { ...wood, ...still });
  for (const x of [-350.6, -345.5, -340.8, -336.8, -332.4]) { b.cyl(x, 0, 50.3, 0.13, DECK - 0.2, 0.13, 6, { ...wood, c: WHITE, ...still }, { cap: false }); b.at(x, 0, 50.3, () => post(b, 0.13, 2.4)); }
  const side = { c: 0xfff3dc, mat: MAT.PAINT };
  // Three ways down side by side: coral to the wave, a giant beach towel, yellow to the pool. No sheer sides to ride into, and no way under the deck.
  const slide = (xa, xb, c, mat = MAT.PAINT) => b.at(0, 0, 54, () => b.profile(xa, xb, FRONT, { smooth: true, style: { c, mat }, sides: false, ends: false }));
  slide(FOOT, -344.6, CORAL); for (let i = 0; i < 7; i++) slide(-344.6 + i * 1.8, -342.8 + i * 1.8, i & 1 ? WHITE : AQUA, MAT.PLAIN); slide(-332, -327, SUN);
  b.at(-329.5, 0, TOE, () => pop(b, { w: 3.2, R: 6.6, deg: 17, back: 1.3, style: { c: SUN, mat: MAT.PAINT } }));
  b.guide([[-329.5, DECK, 54], [-329.5, slideY(60), 60], [-329.5, 0, TOE], [-329.5, 0.3, 74]], { r: 3.2, k: 0.6 });
  b.at(-327, 0, 52, 90, () => b.profile(-2, 2, WALK.map(([q, y]) => [q, Math.max(y, 0.022)]), { smooth: true, style: wood, sideStyle: side, ends: false }));
  // Riders come back north out of the pool: give them a curved bank up the side of the boardwalk instead of a wall,
  // steep enough that the coping sends them back down.
  const walk = WALK, m = walk.length - 1, bank = (u, v) => { const k = Math.min(m - 1, Math.floor(u * m)), t = u * m - k, x = lerp(walk[k][0], walk[k + 1][0], t) - 327, h = lerp(walk[k][1], walk[k + 1][1], t); return [x, Math.max(0.022, h * (1 - v) ** 2), 54 + (0.2 + 1.32 * h) * v]; };
  const flank = (u, v) => { const k = Math.min(FRONT.length - 2, Math.floor(u * (FRONT.length - 1))), t = u * (FRONT.length - 1) - k, z = 54 + lerp(FRONT[k][0], FRONT[k + 1][0], t), h = lerp(FRONT[k][1], FRONT[k + 1][1], t); return [-327 + (0.2 + 1.32 * h) * v, Math.max(0.022, h * (1 - v) ** 2), z]; };
  const sandy = (x, y, z) => mixCol(STONE, 0x7fdcd4, smoothstep(0.05, 1.6, y)); paint(b, b.grid(m, 7, bank, { c: AQUA, mat: MAT.CONCRETE }), sandy); paint(b, b.grid(FRONT.length - 1, 7, flank, { c: AQUA, mat: MAT.CONCRETE }), sandy); const top = walk.slice(0, -2).map(([q, y]) => [q - 327, y, 54]); b.coping(top, top.map(() => [0, 1]), { c: WHITE });
  // The hut: striped, a little crooked, on its own stilts.
  b.at(-339, 1.7, 48.6, () => {
    for (const x of [-1.9, 1.9]) b.cyl(x, -1.7, -1.1, 0.14, DECK, 0.14, 6, { c: WHITE, mat: MAT.WOOD, ...still }, { cap: false });
    b.box(-2.3, DECK - 0.22, -1.6, 2.3, DECK, 1.1, wood, { faces: 'xXzZYy' });
    for (let i = 0; i < 8; i++) b.box(-2 + i * 0.5, DECK, -1.3, -1.5 + i * 0.5, DECK + 2.3, 1, { c: i & 1 ? CORAL : WHITE, mat: MAT.PAINT, surf: SURF.NORIDE }, { faces: i === 0 ? 'xzZ' : i === 7 ? 'XzZ' : 'zZ' });
    b.box(-1.1, DECK + 0.95, 1, 1.1, DECK + 1.75, 1.03, { c: 0xffdf9e, mat: MAT.GLOW, ...still }, { faces: 'Z' }); b.box(-1.25, DECK + 0.8, 1, 1.25, DECK + 0.95, 1.35, { ...wood, ...still });
    b.poly([[-2.6, DECK + 2.3, 1.7], [2.6, DECK + 2.3, 1.7], [2.6, DECK + 3.2, -0.3], [-2.6, DECK + 3.2, -0.3]], { c: AQUA, mat: MAT.PAINT }); b.poly([[2.6, DECK + 2.3, -1.8], [-2.6, DECK + 2.3, -1.8], [-2.6, DECK + 3.2, -0.3], [2.6, DECK + 3.2, -0.3]], { c: AQUA, mat: MAT.PAINT }); for (const s of [-1, 1]) b.leaf([[s * 2, DECK + 2.3, 1], [s * 2, DECK + 2.3, -1.3], [s * 2, DECK + 3.1, -0.3]], { c: WHITE, mat: MAT.PAINT });
    b.cyl(2.2, DECK, 0.9, 0.05, DECK + 5.2, 0.04, 6, { c: WHITE, mat: MAT.METAL, ...still }); b.leaf([[2.2, DECK + 5.1, 0.9], [2.2, DECK + 4.2, 0.9], [4, DECK + 4.5, 0.6]], { c: SUN, mat: MAT.PLAIN }); b.glow({ p: [0, DECK + 1.4, 1.6], c: 0xffcf80, r: 1.8, pool: 12 });
  });
  b.spawn({ id: 'sandbar', name: 'The Sandbar', p: [-348.4, DECK + 0.01, 54.56], yaw: 0, desc: 'Warm concrete, easy pools and a wave that forgot to fall.', icon: 'wave', order: 9 });
  b.gap({ name: 'Off Duty', pts: 350, a: [-345.7, DECK - 0.3, 52, -332, DECK + 4, 54.6], b: [-345.7, -0.4, 58, -332, 2, 70] });
}

// ---------------------------------------------------------------- plinth
const STEPS = [-333, -328], SOUTH = [-318, -308], WEST = [171.5, 183.3], CUT = 3.4;
function plinth(b, O) {
  const x0 = P.x0, x1 = P.x1, z0 = P.z0, z1 = P.z1, stone = { c: STONE, mat: MAT.CONCRETE }, wall = { c: 0xe6d2b2, mat: MAT.CONCRETE, surf: SURF.NORIDE }, low = beachY(x0), run = 15, hook = WAVE[2].s, drop = beachY((STEPS[0] + STEPS[1]) / 2), z2 = z1 - 3.2;
  b.deck([[x0, z0], [x1, z0], [x1, z1], [SOUTH[1], z1], [SOUTH[1], z1 - CUT], [SOUTH[0], z1 - CUT], [SOUTH[0], z1], [STEPS[1], z1], [STEPS[1], z2], [STEPS[0], z2], [STEPS[0], z1], [x0, z1], [x0, WEST[1]], [x0 + run, WEST[1]], [x0 + run, WEST[0]], [x0, WEST[0]], [x0, HOOK],
    ...hook.filter((q) => q > HOOK + 0.01).map((q) => { const e = shoulder(q, 1); return [e[0], e[2]]; }), ...WAVE.slice().reverse().flatMap((w) => w.s.slice().reverse()).filter((q, i, l) => q >= TOE && q !== l[i - 1]).map(foot), [-327, TOE], [-327, CORNER], [FOOT, CORNER], [FOOT, TOE - 1.4], [x0, TOE - 1.4]], [O], 0, stone);
  b.at((STEPS[0] + STEPS[1]) / 2, drop, z2, () => b.stairs({ w: 5, n: 10, rise: -drop / 10, run: 0.32, rails: [0], style: { ...stone, c: 0xffe3bd }, sides: false })); for (const [x, d] of [[STEPS[0], 1], [STEPS[1], -1]]) { const T = [[x, 0, z2], [x, 0, z1], [x, drop - 0.6, z1], [x, drop - 0.6, z2]]; b.poly(d > 0 ? T : T.reverse(), wall); }
  // Ramps to the sand meet it exactly, whatever its height there.
  { const [a, c] = SOUTH, z = z1, s = -1; b.grid(8, 5, (u, v) => { const x = lerp(a, c, u); return [x, beachY(x) * v * v * (3 - 2 * v), z + s * CUT * (1 - v)]; }, stone); for (const [x, d] of [[a, 1], [c, -1]]) { const T = [[x, 0, z + s * CUT], [x, 0, z], [x, beachY(x) - 0.5, z], [x, -0.5, z + s * CUT]]; b.poly(s * d > 0 ? T.reverse() : T, wall); } }
  // The way back up from the low side of the beach is a smooth gully: ride across it, down it or up it, there is no wall to meet.
  { const gully = (z, v) => low * v * v * (3 - 2 * v) * 0.5 * (1 - Math.cos((z - WEST[0]) / (WEST[1] - WEST[0]) * 2 * Math.PI)); b.grid(12, 9, (u, v) => { const z = lerp(...WEST, u); return [x0 + run * (1 - v), gully(z, v), z]; }, stone); for (let i = 0; i < 12; i++) { const p = lerp(...WEST, i / 12), q = lerp(...WEST, (i + 1) / 12); b.quad([x0, -7, p], [x0, -7, q], [x0, gully(q, 1), q], [x0, gully(p, 1), p], wall); } }
  // Planks along the foot of the north wall: whoever strands on the low sand there can push along them and up round the corner.
  { const X = [-342, -333, -324, -316, -309.5, -304], y = (x) => beachY(x) + 0.05; b.grid(5, 1, (u, v) => { const i = Math.round(u * 5), x = X[i]; return [x, v && i > 3 ? 0.012 : y(x), z0 - 4 + v * (i > 3 ? 4.04 : 3.98), -0.07, 0.9975, 0]; }, { c: 0xe8c48a, mat: MAT.WOOD }); b.guide([[-342, z0 - 1.9], [-333, z0 - 1.9], [-324, z0 - 1.9], [-315, z0 - 1.9], [-309.5, z0 - 1.5], [-306.4, z0 + 0.8], [-305, z0 + 4.5], [-304.4, z0 + 11]].map(([x, z]) => [x, z > z0 ? 0 : y(x), z]), { r: 2.4, k: 0.7 }); }
  // Retaining walls, well below the sand, with a painted tide line.
  const side = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 20)); for (let i = 0; i < n; i++) { const a = [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)], c = [lerp(p[0], q[0], (i + 1) / n), lerp(p[1], q[1], (i + 1) / n)]; b.quad([a[0], -7, a[1]], [c[0], -7, c[1]], [c[0], 0, c[1]], [a[0], 0, a[1]], wall); } const nx = -(q[1] - p[1]) / L * 0.03, nz = (q[0] - p[0]) / L * 0.03; b.quad([p[0] + nx, -0.42, p[1] + nz], [q[0] + nx, -0.42, q[1] + nz], [q[0] + nx, -0.12, q[1] + nz], [p[0] + nx, -0.12, p[1] + nz], { c: AQUA, mat: MAT.TILE, ...still }); b.edge([[p[0], 0, p[1]], [q[0], 0, q[1]]], { kind: 'ledge' }); };
  side([x0, z1], [STEPS[0], z1]); side([STEPS[1], z1], [SOUTH[0], z1]); side([SOUTH[1], z1], [x1, z1]); side([x1, z0], [x0, z0]); side([x0, z0], [x0, WEST[0]]); side([x0, WEST[1]], [x0, z1]);
}

// ---------------------------------------------------------------- beach things
/** Surfboard resting on two little trestles; its stringer is the rail. */
function board(b, len, h, [c1, c2, c3], seed) {
  const w = (t) => 0.31 * Math.sin(Math.PI * clamp(t, 0, 1) ** 0.8) ** 0.55, rock = (t) => 0.16 * (2 * t - 1) ** 4;
  b.sweep(Array.from({ length: 10 }, (_, i) => { const t = i / 9; return { p: [0, h + rock(t), len * t], l: [1, 0, 0], u: [0, 1, 0], t: [0, 0, 1], s: len * t }; }), (s, i) => { const q = Math.max(0.02, w(i / 9)); return [[q, -0.05], [q * 0.8, -0.005], [0, 0], [-q * 0.8, -0.005], [-q, -0.05], [-q * 0.8, -0.1], [q * 0.8, -0.1], [q, -0.05]]; }, { c: c1, mat: MAT.FROST, ...still });
  const band = (a, c, col, k) => b.grid(1, 5, (u, v) => { const t = lerp(a, c, v); return [(u - 0.5) * 2 * w(t) * k, h + rock(t) + 0.008, len * t]; }, { c: col, mat: MAT.PAINT, ...still }); if (seed & 1) { band(0.16, 0.34, c2, 0.78); band(0.38, 0.44, c3, 0.78); band(0.8, 0.88, c2, 0.78); } else { band(0.06, 0.94, c2, 0.22); band(0.55, 0.75, c3, 0.78); }
  for (const t of [0.22, 0.78]) b.box(-0.28, 0, len * t - 0.05, 0.28, h - 0.09, len * t + 0.05, { ...wood, ...still }, { faces: 'xXzZ' }); b.edge([[0, h + 0.03, 0.12], [0, h + 0.03, len - 0.12]], { kind: 'rail', surf: SURF.WOOD });
}
function parasol(b, c, seed) { b.cyl(0, 0, 0, 0.04, 2.5, 0.04, 5, { c: WHITE, mat: MAT.WOOD, ...dressing }, { cap: false }); post(b, 0.06, 2.3); for (let i = 0; i < 8; i++) { const a = (i + seed * 0.3) * 45 * DEG, d = a + 45 * DEG, e = [1.55 * Math.sin(a), 2.12, 1.55 * Math.cos(a)], f = [1.55 * Math.sin(d), 2.12, 1.55 * Math.cos(d)]; b.leaf([[0, 2.72, 0], e, f], { c: i & 1 ? WHITE : c, mat: MAT.PLAIN }); } }
function towel(b, c, d) { b.box(-0.5, 0, -1, 0.5, 0.02, 1, { c, mat: MAT.PLAIN, ...dressing }, { faces: 'Y' }); for (const z of [-0.7, -0.35, 0.35, 0.7]) b.box(-0.5, 0, z - 0.09, 0.5, 0.036, z + 0.09, { c: d, mat: MAT.PLAIN, ...dressing }, { faces: 'Y' }); }
/** Kiosk with a soft serve on the roof that took the heat badly. */
function iceCream(b) {
  // Melted soft serve all round the counter, so that nobody rolls into a wall here.
  { const I = [2.62, 1.52, 0.96], O = [3.95, 2.85, 0.024], at = ([x, z, y], i) => [[-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]][i % 4]; for (let i = 0; i < 4; i++) b.quad(at(I, i), at(O, i), at(O, i + 1), at(I, i + 1), { c: 0xffc2d8, mat: MAT.FROST, surf: SURF.SOFT }); }
  b.box(-2.6, 0, -1.5, 2.6, 1.05, 1.5, { c: PAL.hotPink, mat: MAT.PAINT }, { grind: 'zZxX' }); b.box(-2.8, 1.05, -1.7, 2.8, 1.13, 1.7, { c: WHITE, mat: MAT.PAINT }, { faces: 'xXzZYy' });
  b.box(-2.4, 1.13, -1.3, 2.4, 2.7, -0.2, { c: 0xffe7c2, mat: MAT.PAINT, surf: SURF.NORIDE }); b.box(-2.2, 1.35, -0.2, 2.2, 2.35, -0.18, { c: 0xffd59a, mat: MAT.GLOW, ...still }, { faces: 'Z' }); b.box(-2.9, 2.7, -1.8, 2.9, 2.85, 1.8, { c: 0xffe7c2, mat: MAT.PAINT, surf: SURF.NORIDE }, { faces: 'xXzZYy' });
  for (let i = 0; i < 10; i++) b.leaf([[-2.9 + i * 0.58, 2.8, 1.8], [-2.32 + i * 0.58, 2.8, 1.8], [-2.32 + i * 0.58, 2.35, 2.35], [-2.9 + i * 0.58, 2.35, 2.35]], { c: i & 1 ? WHITE : PAL.hotPink, mat: MAT.PLAIN });
  for (const s of [-1, 1]) b.cyl(s * 2.6, 1.1, 1.5, 0.05, 2.7, 0.05, 6, { c: WHITE, mat: MAT.METAL, ...still }, { cap: false });
  b.revolve([[0.28, 2.85], [0.4, 2.9], [0.95, 4.1], [1.02, 4.15], [1.02, 4.3]], 12, { c: 0xd99a4e, mat: MAT.SAND, ...still }, { side: 'out' }); const swirl = Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = t * 3.4 * Math.PI * 2, r = 0.72 * (1 - t) ** 0.8; return [r * Math.sin(a), 4.42 + 1.75 * t, r * Math.cos(a)]; }); b.tube(swirl, 0.32, { c: 0xffc2d8, mat: MAT.FROST, ...still }, { seg: 6 }); blob(b, 0, 6.35, 0, 0.24, 0xe33b4e, 2, 1);
  b.at(0, 2.86, 1.7, 180, () => b.sign({ text: 'SOFT LANDINGS', w: 4.6, h: 0.9, style: { bg: '#fff3dc', fg: '#ff4f8b', border: '#25c0b7' }, glow: true, res: 0.6 })); b.glow({ p: [0, 2.4, 1.3], c: 0xffc98a, r: 1.8, pool: 12 });
}
function lampPost(b, h = 5.4) { b.cyl(0, 0, 0, 0.09, h, 0.06, 6, { c: AQUA, mat: MAT.METAL, ...still }, { cap: false }); post(b, 0.1, 2.4); blobGlow(b, 0, h + 0.28, 0, 0.34, 0xffd9a0); b.glow({ p: [0, h + 0.28, 0], c: 0xffc987, r: 2, pool: 15 }); }

function beach(b) {
  b.at(-307.6, 0, 126, 270, () => iceCream(b));
  const boards = [[-341, 74, 0, 4.6, 0.42], [-341.6, 100, 0, 5.2, 0.55], [-309, 74, 0, 4.4, 0.4], [-311, 104, 0, 5, 0.5], [-341, 151, 0, 5, 0.45], [-332, 178, 90, 5.4, 0.5]], tint = [[WHITE, CORAL, AQUA], [SUN, AQUA, WHITE], [AQUA, WHITE, CORAL], [0xffb3c7, 0x7a5cff, SUN], [WHITE, 0x7a5cff, SUN], [CORAL, WHITE, SUN]]; boards.forEach(([x, z, yaw, len, h], i) => b.at(x, 0, z, yaw, () => board(b, len, h, tint[i], i)));
  // A pump track of dunes between the wave and the snake, and benches with tiled edges for the ledge crowd.
  [[-347, 127.2], [-343.4, 133.2], [-340.4, 139.6], [-338.2, 146.2]].forEach(([x, z], i) => b.at(x, 0, z, () => hump(b, 2.5, 0.46 + 0.06 * (i & 1), { c: 0xf7dfae, mat: MAT.CONCRETE }, 18)));
  for (const [x, z, yaw, len, h] of [[-350.6, 157.4, 0, 7, 0.23], [-336.6, 173.6, 0, 6, 0.23], [-309.5, 144, 0, 6, 0.23]]) b.at(x, 0, z, yaw, () => { b.ledge({ w: 0.8, h, len, style: { c: 0xfdf1dc, mat: MAT.CONCRETE }, trim: AQUA }); });
  // The end of the line sends you back to the pool.
  b.at(-340.2, 0, 183.7, () => b.quarter({ w: 12.6, R: 2.4, h: 1.7, deck: 0.9, style: { c: AQUA, mat: MAT.PAINT }, sideStyle: { c: WHITE, mat: MAT.PAINT }, deckStyle: { c: WHITE } }));
  b.at(-333.3, 0, 116, 90, () => pop(b, { w: 3.2, R: 8, deg: 29, back: 2.7, style: { c: CORAL, mat: MAT.PAINT } }));
  b.gap({ name: 'Cannonball', pts: 250, a: [-332.8, -0.2, 66.5, -326.2, 3, 71.2], b: [-338, -2.4, 72.5, -322, 0.8, 93] });
  b.gap({ name: 'Not Even Wet', pts: 300, a: [-356, -0.2, 84, -346, 3, 91.5], b: [-357, -0.3, 90, -345, 6, 114] });
  b.gap({ name: 'No Running by the Pool', pts: 450, a: [-333, 0.2, 113.4, -326, 4, 118.6], b: [-322.4, -2.3, 109, -304, 3, 123] });
  b.gap({ name: 'Lucky Dip', pts: 600, a: [-322.6, -1.2, 162, -313, 5, 171], b: [-337, -2.4, 162, -323.4, 1.5, 171] }); b.gap({ name: 'Lucky Dip', pts: 600, a: [-333, -1.2, 162, -323.4, 5, 171], b: [-322.6, -2.4, 162, -309, 1.5, 171] });
  for (const [x, z, s, h] of [[-306, 64, 1, 10], [-306.2, 90, 2, 11.5], [-306, 108, 3, 9.5], [-306, 158, 4, 11], [-306, 143, 5, 10], [-348.2, 185.4, 6, 11], [-357.6, 185.4, 7, 9.5], [-326.2, 185.4, 8, 10.5]]) b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.95, 0.23, 0.95, 12, { c: s & 1 ? AQUA : CORAL, mat: MAT.TILE }, { grind: true }); palm(b, { h, seed: s, lean: 1.1, fronds: 9 }); });
  [[-323.4, 179.4, CORAL], [-305.2, 150.6, AQUA], [-312, 180, SUN], [-307.5, 70, CORAL], [-309, 82, AQUA]].forEach(([x, z, c], i) => { b.at(x, 0, z, () => parasol(b, c, i)); b.at(x + 1.3, 0.003, z + 0.6, 20 + i * 31, () => towel(b, c, WHITE)); b.at(x - 1.2, 0.003, z - 0.5, 200 + i * 17, () => towel(b, i & 1 ? SUN : 0x7a5cff, WHITE)); });
  for (const [x, z] of [[-307.8, 59.4], [-343.2, 102.6], [-306, 99], [-312.5, 133], [-334, 110.5], [-343.4, 152.6], [-306, 172], [-322, 183.5], [-357.4, 170.6], [-346.8, 171.2], [-312.5, 61.5]]) b.at(x, 0, z, () => lampPost(b));
  b.at(-304.4, 0, 114, 90, () => { for (const s of [-1, 1]) { b.cyl(s * 4.6, 0, 0, 0.16, 5.6, 0.16, 8, { c: s > 0 ? CORAL : SUN, mat: MAT.PAINT, ...still }); b.at(s * 4.6, 0, 0, () => post(b, 0.16, 2.4)); } b.at(0, 3.3, 0, () => b.sign({ text: 'THE SANDBAR', w: 9, h: 2, style: { bg: '#25c0b7', fg: '#fff8e8', border: '#ffd23f' }, glow: true, both: true })); });
}

export function build(b) {
  const O = pool(b); plinth(b, O); wave(b); tower(b); beach(b);
  b.zone({ name: 'The Sandbar', sub: 'Permanent low tide', box: [P.x0, -8, P.z0, P.x1, 40, P.z1] });
}
