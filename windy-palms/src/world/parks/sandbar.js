// The Sandbar: a sunny concrete plinth on the beach. One long swimming pool that starts as a beach you can roll into, bends
// through a snake run and ends in a three-leaf clover; beside it a wave that froze just as it was about to break.
import { ccw, circle, mixCol, smin, traceField } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { PLOTS, beachY } from '../layout.js';
import { blob, blobGlow, palm, post } from '../props.js';
import { DEG, clamp, lerp, noise2, smoothstep } from '../../core/math.js';
import { hump, paint, strip } from './deepdish.js';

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
  const O = ccw(traceField(shore, [-344, 66, -304, 176], 0.9)), v0 = b.pos.n / 3, hidden = { solid: false, vis: false };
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
  // Coping wherever there is a wall worth the name, and a painted tile band all the way round.
  const n = O.length, inward = O.map((p, i) => { const a = O[(i - 1 + n) % n], c = O[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; }), wallAt = (i) => deep(O[i % n][1]) > 0.42, start = O.findIndex((_, i) => !wallAt(i) && wallAt(i + 1)) + 1; let len = 0; while (wallAt(start + len) && len < n) len++;
  const lip = Array.from({ length: len }, (_, i) => (start + i) % n); b.coping(lip.map((i) => [O[i][0], 0, O[i][1]]), lip.map((i) => inward[i]), { draw: false }); b.tube(lip.filter((_, i) => i % 2 === 0 || i === len - 1).map((i) => [O[i][0], -0.02, O[i][1]]), 0.055, { c: WHITE, mat: MAT.METAL, ...still }, { seg: 4, caps: false });
  strip(b, O.map((p, i) => [p[0] - inward[i][0] * 0.62, p[1] - inward[i][1] * 0.62]), 0.7, 0.014, { c: AQUA, mat: MAT.TILE }, true);
  strip(b, O.map((p, i) => [p[0] - inward[i][0] * 1.35, p[1] - inward[i][1] * 1.35]).filter((_, i) => i % 2 === 0), 0.16, 0.014, { c: SUN, mat: MAT.PAINT }, true);
  for (const [x, z] of [[-320.5, 91], [-330, 103], [-325, 122], [-326, 136], [-323, 151], [-315.6, 163.4], [-330.4, 163.4]]) { const y = -DEPTH * deep(z); b.cyl(x, y - 0.1, z, 0.34, y + 0.03, 0.34, 10, { c: 0xe8fffb, mat: MAT.GLOW, ...still }); b.glow({ p: [x, y + 0.5, z], c: 0x6ff2ff, r: 1.3, pool: 9 }); }
  return O;
}

// ---------------------------------------------------------------- the frozen wave: rises from the north, throws over, closes out
const FOOT = -351, W0 = 60, W1 = 123, sweepA = (z) => keys([[60, 6], [72, 52], [84, 92], [96, 211], [107, 211], [114, 118], [123, 6]], z), bendR = (z) => keys([[60, 6.4], [84, 5], [96, 3.75], [107, 3.75], [123, 5]], z);
function wave(b) {
  const face = (u, v) => { const z = lerp(W0, W1, u), r = bendR(z), a = sweepA(z) * DEG * v; return [FOOT - r * Math.sin(a), r * (1 - Math.cos(a)), z]; }, normal = (u, v) => { const e = 1e-3, [a, c, d] = [face(u - e, v), face(u + e, v), face(u, v)], z = d[2], th = sweepA(z) * DEG * v, t = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [Math.sin(th), Math.cos(th), 0]; n[2] = -(n[0] * t[0] + n[1] * t[1]) / t[2]; const l = Math.hypot(...n); return [...d, n[0] / l, n[1] / l, n[2] / l]; };
  const ids = b.grid(56, 20, normal, { c: AQUA, mat: MAT.FROST }), W = 57;
  ids.forEach((id, k) => { const v = Math.floor(k / W) / 20, z = lerp(W0, W1, (k % W) / 56), big = smoothstep(20, 120, sweepA(z)), curl = 0.5 + 0.5 * Math.sin(v * 15 - z * 0.42 + 2.2 * noise2(z * 0.12, v * 3)); paint(b, [id], () => mixCol(mixCol(0x0f9fb4, 0x45d6cf, clamp(v * 1.4, 0, 1)), WHITE, clamp(smoothstep(0.86, 0.97, v) + smoothstep(0.72, 0.95, curl) * 0.75 * big + (1 - big) * 0.35, 0, 1))); });
  // Back of the wave: a thick lip, the crown, then a long shoulder down to the edge of the plinth.
  const back = (u, v) => { const z = lerp(W0, W1, u), r = bendR(z), A = sweepA(z) * DEG, a1 = Math.min(A, 100 * DEG), t = clamp(v * 8 / 6, 0, 1), a = lerp(A, a1, t), q = r + 0.5 * smoothstep(30 * DEG, 110 * DEG, A) * Math.min(1, v * 8), top = [FOOT - q * Math.sin(a), r - q * Math.cos(a)]; if (v * 8 <= 6) return [...top, z]; const k = (v * 8 - 6) / 2, x = lerp(top[0], -358.75, k); return [x, top[1] * (1 - k) ** 1.5, z]; };
  paint(b, b.grid(56, 8, back, { c: AQUA, mat: MAT.FROST }, { up: (p) => (p[1] > 5.2 ? [0, 1, 0] : [-1, 0.7, 0]) }), (x, y, z) => mixCol(0x1597ad, WHITE, clamp(smoothstep(3.6, 6.4, y) + 0.35 * noise2(x * 0.5, z * 0.25), 0, 1)));
  // Foam that froze with it.
  const heart = (z) => { const r = bendR(z) + 0.2, a = sweepA(z) * DEG; return [FOOT - r * Math.sin(a), bendR(z) - r * Math.cos(a), z]; };
  paint(b, b.grid(68, 8, (u, v) => { const z = lerp(86, 115.6, u), [x, y] = heart(z), a = v * 2 * Math.PI, lump = Math.abs(Math.sin(z * 1.9 + Math.sin(z * 0.7) + Math.sin(a) * 0.9)), q = (0.26 + 0.42 * lump + 0.25 * noise2(z * 0.9, a)) * Math.min(1, u * 9, (1 - u) * 9) + 0.02; return [x + q * Math.cos(a), y + q * 0.8 * Math.sin(a), z]; }, { c: WHITE, mat: MAT.PLAIN, ...still }, { up: (p) => { const h = heart(p[2]); return [p[0] - h[0], p[1] - h[1], 0]; } }), (x, y, z) => mixCol(WHITE, 0xbdeef0, noise2(x * 1.3 + 7, z * 1.1) * 0.7));
  // Lights in the deck make the barrel glow after dark.
  for (const z of [84, 93, 101, 109]) { b.deck(circle(0.24, 10, FOOT + 0.7, z), [], 0.014, { c: 0xd8ffff, mat: MAT.GLOW, ...still }); b.glow({ p: [FOOT - 1.2, 1.1, z], c: 0x5fe8ff, r: 0.9, pool: 9 }); }
  const lip = Array.from({ length: 17 }, (_, i) => face((70 + i - W0) / (W1 - W0), 1)); b.coping(lip, lip.map(() => [1, 0]), { c: WHITE, r: 0.06 });
  b.guide(Array.from({ length: 12 }, (_, i) => [FOOT - 0.6, 0, 72 + i * 3.6]), { r: 2.6, k: 0.35 });
}

// ---------------------------------------------------------------- the lifeguard deck
/** Side view of a ramp that rolls over, runs straight and rolls out: [[z, y], ...] from the top. */
function rollIn(h, deg, r = 8, n = 5) { const a = deg * DEG, d = r * Math.sin(a), y = r * (1 - Math.cos(a)), L = (h - 2 * y) / Math.tan(a), arc = (k) => [r * Math.sin(a * k / n), r * (1 - Math.cos(a * k / n))], idx = Array.from({ length: n + 1 }, (_, k) => k); return [...idx.map((k) => [arc(k)[0], h - arc(k)[1]]), ...idx.map((k) => { const [q, w] = arc(n - k); return [2 * d + L - q, w]; })]; }
function tower(b) {
  const railing = (p, q) => { b.rail([p, q], { posts: 2.4, ground: DECK, c: WHITE }); b.with({ vis: false, surf: SURF.NORIDE }, () => b.box(Math.min(p[0], q[0]) - 0.05, DECK, Math.min(p[2], q[2]) - 0.05, Math.max(p[0], q[0]) + 0.05, DECK + 1.6, Math.max(p[2], q[2]) + 0.05)); };
  b.box(-351, DECK - 0.22, 50, -327, DECK, 54, wood, { faces: 'xXYzZy', grind: 'Z' });
  for (const x of [-350.6, -345.5, -340.8, -336.8, -332.4]) for (const z of [50.3, 53.7]) { b.cyl(x, 0, z, 0.13, DECK - 0.2, 0.13, 6, { ...wood, c: WHITE, ...still }, { cap: false }); b.at(x, 0, z, () => post(b, 0.13, 2.4)); }
  const side = { c: 0xfff3dc, mat: MAT.PAINT }, slope = rollIn(DECK, 25);
  b.at(-329.5, 0, 54, () => { b.profile(-2.5, 2.5, slope, { smooth: true, style: { c: SUN, mat: MAT.PAINT }, sideStyle: side, ends: false }); });
  b.at(-348.2, 0, 54, () => b.profile(-2.5, 2.5, rollIn(DECK, 28), { smooth: true, style: { c: CORAL, mat: MAT.PAINT }, sideStyle: side, ends: false }));
  b.at(-327, 0, 52, 90, () => b.profile(-2, 2, rollIn(DECK, 14), { smooth: true, style: wood, sideStyle: side, ends: false }));
  // Riders come back north out of the pool: give them a curved bank up the side of the boardwalk instead of a wall,
  // steep enough that the coping sends them back down.
  const walk = rollIn(DECK, 14), m = walk.length - 1, bank = (u, v) => { const k = Math.min(m - 1, Math.floor(u * m)), t = u * m - k, x = lerp(walk[k][0], walk[k + 1][0], t) - 327, h = lerp(walk[k][1], walk[k + 1][1], t); return [x, h * (1 - v) ** 2, 54 + (0.2 + 1.32 * h) * v]; };
  paint(b, b.grid(m, 7, bank, { c: AQUA, mat: MAT.CONCRETE }), (x, y, z) => mixCol(STONE, 0x7fdcd4, smoothstep(0.05, 1.6, y))); const top = walk.slice(0, -2).map(([q, y]) => [q - 327, y, 54]); b.coping(top, top.map(() => [0, 1]), { c: WHITE });
  railing([-350.95, DECK + 0.95, 50.05], [-341.4, DECK + 0.95, 50.05]); railing([-336.6, DECK + 0.95, 50.05], [-327, DECK + 0.95, 50.05]); railing([-350.95, DECK + 0.95, 50.05], [-350.95, DECK + 0.95, 54]);
  // The hut: striped, a little crooked, on its own stilts.
  b.at(-339, 0, 48.9, () => {
    for (const x of [-1.9, 1.9]) b.cyl(x, 0, -1.1, 0.14, DECK, 0.14, 6, { c: WHITE, mat: MAT.WOOD, ...still }, { cap: false });
    b.box(-2.3, DECK - 0.22, -1.6, 2.3, DECK, 1.1, wood, { faces: 'xXzZYy' });
    for (let i = 0; i < 8; i++) b.box(-2 + i * 0.5, DECK, -1.3, -1.5 + i * 0.5, DECK + 2.3, 1, { c: i & 1 ? CORAL : WHITE, mat: MAT.PAINT, surf: SURF.NORIDE }, { faces: i === 0 ? 'xzZ' : i === 7 ? 'XzZ' : 'zZ' });
    b.box(-1.1, DECK + 0.95, 1, 1.1, DECK + 1.75, 1.03, { c: 0xffdf9e, mat: MAT.GLOW, ...still }, { faces: 'Z' }); b.box(-1.25, DECK + 0.8, 1, 1.25, DECK + 0.95, 1.35, { ...wood, ...still });
    b.poly([[-2.6, DECK + 2.3, 1.7], [2.6, DECK + 2.3, 1.7], [2.6, DECK + 3.2, -0.3], [-2.6, DECK + 3.2, -0.3]], { c: AQUA, mat: MAT.PAINT }); b.poly([[2.6, DECK + 2.3, -1.8], [-2.6, DECK + 2.3, -1.8], [-2.6, DECK + 3.2, -0.3], [2.6, DECK + 3.2, -0.3]], { c: AQUA, mat: MAT.PAINT }); for (const s of [-1, 1]) b.leaf([[s * 2, DECK + 2.3, 1], [s * 2, DECK + 2.3, -1.3], [s * 2, DECK + 3.1, -0.3]], { c: WHITE, mat: MAT.PAINT });
    b.cyl(2.2, DECK, 0.9, 0.05, DECK + 5.2, 0.04, 6, { c: WHITE, mat: MAT.METAL, ...still }); b.leaf([[2.2, DECK + 5.1, 0.9], [2.2, DECK + 4.2, 0.9], [4, DECK + 4.5, 0.6]], { c: SUN, mat: MAT.PLAIN }); b.glow({ p: [0, DECK + 1.4, 1.6], c: 0xffcf80, r: 1.8, pool: 12 });
  });
  b.spawn({ id: 'sandbar', name: 'The Sandbar', p: [-329.5, DECK + 0.03, 52.2], yaw: 0, desc: 'Warm concrete, easy pools and a wave that forgot to fall.', icon: 'wave', order: 9 });
  b.gap({ name: 'Off Duty', pts: 350, a: [-345.7, DECK - 0.3, 52, -332, DECK + 4, 54.6], b: [-345.7, -0.4, 55.5, -332, 1.6, 68] });
}

// ---------------------------------------------------------------- plinth
const STEPS = [-333, -328], SOUTH = [-318, -308], WEST = [158, 167], CUT = 3.4;
function plinth(b, O) {
  const x0 = P.x0, x1 = P.x1, z0 = P.z0, z1 = P.z1, stone = { c: STONE, mat: MAT.CONCRETE }, wall = { c: 0xe6d2b2, mat: MAT.CONCRETE, surf: SURF.NORIDE }, low = beachY(x0), run = 15, drop = beachY((STEPS[0] + STEPS[1]) / 2), z2 = z1 - 3.2;
  b.deck([[x0, z0], [x1, z0], [x1, z1], [SOUTH[1], z1], [SOUTH[1], z1 - CUT], [SOUTH[0], z1 - CUT], [SOUTH[0], z1], [STEPS[1], z1], [STEPS[1], z2], [STEPS[0], z2], [STEPS[0], z1], [x0, z1], [x0, WEST[1]], [x0 + run, WEST[1]], [x0 + run, WEST[0]], [x0, WEST[0]]], [O], 0, stone);
  b.at((STEPS[0] + STEPS[1]) / 2, drop, z2, () => b.stairs({ w: 5, n: 10, rise: -drop / 10, run: 0.32, rails: [0], style: { ...stone, c: 0xffe3bd }, sides: false })); for (const [x, d] of [[STEPS[0], 1], [STEPS[1], -1]]) { const T = [[x, 0, z2], [x, 0, z1], [x, drop - 0.6, z1], [x, drop - 0.6, z2]]; b.poly(d > 0 ? T : T.reverse(), wall); }
  // Ramps to the sand meet it exactly, whatever its height there.
  { const [a, c] = SOUTH, z = z1, s = -1; b.grid(8, 5, (u, v) => { const x = lerp(a, c, u); return [x, beachY(x) * v * v * (3 - 2 * v), z + s * CUT * (1 - v)]; }, stone); for (const [x, d] of [[a, 1], [c, -1]]) { const T = [[x, 0, z + s * CUT], [x, 0, z], [x, beachY(x) - 0.5, z], [x, -0.5, z + s * CUT]]; b.poly(s * d > 0 ? T : T.reverse(), wall); } }
  b.grid(2, 12, (u, v) => [x0 + run * (1 - v), low * v * v * (3 - 2 * v), lerp(...WEST, u)], stone); for (const [z, d] of [[WEST[0], 1], [WEST[1], -1]]) { const T = [[x0 + run, 0, z], [x0, 0, z], [x0, low - 0.5, z], [x0 + run, -0.5, z]]; b.poly(d > 0 ? T.reverse() : T, wall); b.edge([[x0 + run, 0, z], [x0, 0, z]], { kind: 'ledge' }); }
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
function towel(b, c, d) { b.box(-0.5, 0, -1, 0.5, 0.02, 1, { c, mat: MAT.PLAIN, ...dressing }, { faces: 'Y' }); for (const z of [-0.7, -0.35, 0.35, 0.7]) b.box(-0.5, 0, z - 0.09, 0.5, 0.026, z + 0.09, { c: d, mat: MAT.PLAIN, ...dressing }, { faces: 'Y' }); }
/** Kiosk with a soft serve on the roof that took the heat badly. */
function iceCream(b) {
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
  for (let i = 0; i < 4; i++) b.at(-341.5, 0, 123 + i * 5.8, () => hump(b, 2.5, 0.42 + 0.06 * (i & 1), { c: 0xf7dfae, mat: MAT.CONCRETE }, 18));
  for (const [x, z, yaw, len, h] of [[-351, 176, 0, 7, 0.42], [-346.5, 181.5, 90, 7, 0.34], [-309.5, 144, 0, 6, 0.38]]) b.at(x, 0, z, yaw, () => { b.ledge({ w: 0.8, h, len, style: { c: 0xfdf1dc, mat: MAT.CONCRETE }, trim: AQUA }); });
  b.at(-329.4, 0, 116, 90, () => { b.kicker({ w: 3.2, h: 1.15, angle: 29, style: { c: CORAL, mat: MAT.PAINT }, sideStyle: { c: WHITE, mat: MAT.PAINT } }); });
  b.gap({ name: 'No Running by the Pool', pts: 450, a: [-330, 0.2, 113.8, -325, 4, 118.2], b: [-320.4, -2.3, 111, -304, 3, 121] });
  b.gap({ name: 'Lucky Dip', pts: 600, a: [-322.6, -1.2, 162, -313, 5, 171], b: [-337, -2.4, 162, -323.4, 1.5, 171] }); b.gap({ name: 'Lucky Dip', pts: 600, a: [-333, -1.2, 162, -323.4, 5, 171], b: [-322.6, -2.4, 162, -309, 1.5, 171] });
  for (const [x, z, s, h] of [[-306, 64, 1, 10], [-306.2, 90, 2, 11.5], [-306, 108, 3, 9.5], [-306, 158, 4, 11], [-306, 143, 5, 10], [-343.5, 146, 6, 11], [-356, 182.5, 7, 9.5], [-336, 184, 8, 10.5]]) b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.95, 0.4, 0.95, 12, { c: s & 1 ? AQUA : CORAL, mat: MAT.TILE }, { grind: true }); palm(b, { h, seed: s, lean: 1.1, fronds: 9 }); });
  [[-356, 142, CORAL], [-356, 149, AQUA], [-312, 180, SUN], [-307.5, 70, CORAL], [-309, 82, AQUA]].forEach(([x, z, c], i) => { b.at(x, 0, z, () => parasol(b, c, i)); b.at(x + 1.3, 0.003, z + 0.6, 20 + i * 31, () => towel(b, c, WHITE)); b.at(x - 1.2, 0.003, z - 0.5, 200 + i * 17, () => towel(b, i & 1 ? SUN : 0x7a5cff, WHITE)); });
  for (const [x, z] of [[-305, 57], [-338.6, 91], [-306, 99], [-312.5, 133], [-334, 110.5], [-342, 160], [-306, 172], [-322, 183.5], [-355, 171], [-355.8, 154], [-340, 69]]) b.at(x, 0, z, () => lampPost(b));
  b.at(-304.4, 0, 114, 90, () => { for (const s of [-1, 1]) { b.cyl(s * 4.6, 0, 0, 0.16, 5.6, 0.16, 8, { c: s > 0 ? CORAL : SUN, mat: MAT.PAINT, ...still }); b.at(s * 4.6, 0, 0, () => post(b, 0.16, 2.4)); } b.at(0, 3.3, 0, () => b.sign({ text: 'THE SANDBAR', w: 9, h: 2, style: { bg: '#25c0b7', fg: '#fff8e8', border: '#ffd23f' }, glow: true, both: true })); });
}

export function build(b) {
  const O = pool(b); plinth(b, O); wave(b); tower(b); beach(b);
  b.zone({ name: 'The Sandbar', sub: 'Permanent low tide', box: [P.x0, -8, P.z0, P.x1, 40, P.z1] });
}
