// Deep Dish: a skate park that is one gigantic pizza. The pan is a 58 m bowl, The Slice is the roll-in, the toppings are the course.
//
// Everything about the pan is polar around C: phi in degrees (0 = south, 90 = east), r in metres. The wall leans back into
// gentle cheese tongues at EXITS, and at phi 90 it carries straight on up The Slice.
import { arcSteps, circle, frames, mixCol, shade, spline } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { PLOTS } from '../layout.js';
import { blobGlow, post } from '../props.js';
import { DEG, TAU, clamp, lerp, noise2, rng, smoothstep } from '../../core/math.js';

const P = PLOTS.deepDish, C = [172, 160], FLOOR = -4.2, LIP = 2.4, EXITS = [48, 132, 232, 308];
const CHEESE = 0xf8c33f, CHEESE_PALE = 0xffdc7a, SAUCE = 0xc8321f, TOAST = 0x9a5a26, CRUST = 0xd9994a, STEEL = 0x8d979d;
const cheese = { c: CHEESE, mat: MAT.FROST }, bread = { c: CRUST, mat: MAT.SAND, surf: SURF.CONCRETE }, steel = { c: STEEL, mat: MAT.METAL };

const near = (phi, at, flat, soft) => { const d = Math.abs(((phi - at + 540) % 360) - 180); return 1 - smoothstep(flat, flat + soft, d); };
const exitAt = (phi) => Math.max(...EXITS.map((e) => near(phi, e, 4.5, 10.5))), sliceAt = (phi) => near(phi, 90, 6.4, 7);
const polar = (phi, r, y) => [r * Math.sin(phi * DEG), y, r * Math.cos(phi * DEG)];

/** Recolour vertices returned by Builder.grid(). fn gets the world position. */
export function paint(b, ids, fn) { const q = b.pos.a, c = b.col.a; for (const i of ids) { const h = fn(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]); c[i * 4] = h >> 16 & 255; c[i * 4 + 1] = h >> 8 & 255; c[i * 4 + 2] = h & 255; } }
/** Flat paint lying just above the ground: a thin strip along points [[x, z], ...] at height y. */
export function strip(b, pts, w, y, style, closed = false) { b.sweep(frames(pts.map((p) => [p[0], y, p[1]]), { closed }), typeof w === 'function' ? (s, i) => [[w(s, i) / 2, 0], [-w(s, i) / 2, 0]] : [[w / 2, 0], [-w / 2, 0]], { solid: false, ...style }, { closed }); }
/** Smooth round hump to pump over. */
export function hump(b, r, h, style, seg = 22, rings = 5) { b.revolve(Array.from({ length: rings + 1 }, (_, i) => { const t = i / rings, s = -h * Math.PI / 2 / r * Math.sin(Math.PI * t), l = Math.hypot(1, s); return [r * t, h * 0.5 * (1 + Math.cos(Math.PI * t)) - (i === rings ? 0.01 : 0), -s / l, 1 / l]; }), seg, style); }

// ---------------------------------------------------------------- the pan
/** Where the floor ends and how round the wall is; The Slice gets a longer, softer landing. */
const footR = (phi) => 20.4 - 1.9 * sliceAt(phi), curveR = (phi) => 9 + 5 * sliceAt(phi);
/** Bowl wall: v 0 at the floor, 0.75 where the curve ends, 1 at the lip. */
function wall(phi, v) {
  const RF = footR(phi), R = curveR(phi), e = exitAt(phi), A = lerp(lerp(70, 42, sliceAt(phi)), 22, e) * DEG, L = lerp(LIP, 0.5, e), y1 = FLOOR + R * (1 - Math.cos(A)), r1 = RF + R * Math.sin(A);
  if (v < 0.75) { const a = A * v / 0.75; return [RF + R * Math.sin(a), FLOOR + R * (1 - Math.cos(a))]; }
  const t = (v - 0.75) * 4; return [r1 + (L - y1) / Math.tan(A) * t, lerp(y1, L, t)];
}
/** From the lip outwards: puffy crust, or the round top of a cheese tongue. */
function crustAt(phi, v) {
  const e = exitAt(phi), [r0, y0] = wall(phi, 1), a = lerp(12, 180, v) * DEG, s0 = Math.sin(12 * DEG), c0 = Math.cos(12 * DEG), k = 1 - sliceAt(phi), q = lerp(22, -11, v) * DEG;
  return [r0 + lerp(1.2 * (c0 - Math.cos(a)), 5 * (Math.sin(22 * DEG) - Math.sin(q)), e), y0 + lerp(0.72 * (Math.sin(a) - s0) * k, 5 * (Math.cos(q) - Math.cos(22 * DEG)), e)];
}
/** Below the crust: the pan's steel side (dented into a bank under The Slice), or the tongue running out to the tablecloth. */
function sideAt(phi, v) { const e = exitAt(phi), [r, y] = crustAt(phi, 1); const w = sliceAt(phi) * 2.6 * v; return [r + lerp((v < 0.06 ? 0.3 * v / 0.06 : 0.3 - 0.45 * (v - 0.06) / 0.94) + w, y / Math.tan(11 * DEG) * v, e), y * (1 - v)]; }
const inward = (p) => [-p[0], 9, -p[2]], outward = (p) => [p[0], 60, p[2]];

function pan(b) {
  const bake = (x, y, z) => { const n = noise2(x * 0.45, z * 0.45 + y), t = clamp((y - FLOOR) / (LIP - FLOOR), 0, 1.1); return mixCol(mixCol(CHEESE, 0xf0a63a, smoothstep(0.15, 0.55, t + n * 0.25)), mixCol(CRUST, TOAST, n * 0.7), smoothstep(0.55, 0.95, t + (n - 0.5) * 0.35)); };
  const melt = (x, y, z) => mixCol(CHEESE, noise2(x * 0.4, z * 0.4) > 0.5 ? CHEESE_PALE : 0xf2a838, Math.abs(noise2(x * 0.4, z * 0.4) - 0.5) * 1.2), toast = (x, y, z) => mixCol(0xe2a654, TOAST, clamp(noise2(x * 0.7, z * 0.7) * 1.5 - 0.45, 0, 0.9));
  // The ring is cut where cheese takes over from crust, so each piece has one material.
  const cuts = [...EXITS.flatMap((e) => [e - 10, e + 10]), 360 + EXITS[0] - 10], foot = [], lips = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], c = cuts[i + 1], tongue = i % 2 === 0, n = Math.round((c - a) / 2.5), g = (f) => (u, v) => { const phi = lerp(a, c, u); return polar(phi, ...f(phi, v)); };
    paint(b, b.grid(n, 14, g((phi, v) => wall(phi, v < 6 / 7 ? v * 0.875 : 0.75 + (v - 6 / 7) * 1.75)), cheese, { up: inward, uv: (u, v) => [lerp(a, c, u) * 0.45, v * 11] }), tongue ? melt : bake);
    paint(b, b.grid(n, 6, g(crustAt), tongue ? cheese : bread, { up: [0, 1, 0] }), tongue ? melt : toast);
    const side = b.grid(n, 4, g((phi, v) => sideAt(phi, v < 0.25 ? v * 0.24 : 0.06 + (v - 0.25) * 1.2533)), tongue ? cheese : steel, { up: outward, uv: (u, v) => [lerp(a, c, u) * 0.55, v * 2] }); if (tongue) paint(b, side, melt);
    for (let j = 0; j < n; j++) foot.push(lerp(a, c, j / n)); lips.push([a, c, tongue]);
  }
  b.deck(foot.map((phi) => { const p = polar(phi, footR(phi), 0); return [p[0], p[2]]; }), [], FLOOR, cheese);
  // Grindable lip where the wall is steep, and the pan's rolled steel rim outside the crust.
  const arc = (a, c, f, step = 2.5) => { const n = Math.ceil((c - a) / step); return Array.from({ length: n + 1 }, (_, i) => { const phi = lerp(a, c, i / n); return polar(phi, ...f(phi)); }); };
  for (const [a, c] of [[EXITS[0] + 11, 90 - 9.6], [90 + 9.6, EXITS[1] - 11], [EXITS[1] + 11, EXITS[2] - 11], [EXITS[2] + 11, EXITS[3] - 11], [EXITS[3] + 11, 360 + EXITS[0] - 11]]) { const q = arc(a, c, (phi) => wall(phi, 1)); b.coping(q, q.map((p) => [-p[0], -p[2]]), { r: 0.06, c: 0xf0c070 }); }
  for (const [a, c, tongue] of lips) if (!tongue) for (const [s, t] of a < 90 && c > 90 ? [[a, 83.5], [96.5, c]] : [[a, c]]) { const q = arc(s, t, (phi) => { const p = sideAt(phi, 0.06); return [p[0], p[1] + 0.02]; }, 2.5); b.tube(q, 0.07, { ...steel, solid: false }, { seg: 4 }); b.edge(q.map((p) => [p[0], p[1] + 0.07, p[2]]), { kind: 'rail' }); }
  return foot.map((phi) => { const p = polar(phi, ...sideAt(phi, 1)); return [p[0], p[2]]; });
}

// ---------------------------------------------------------------- toppings
const pepperoni = { c: PAL.pepperoni, mat: MAT.FROST }, specks = (b, r, y, seed) => { const q = rng(seed); for (let i = 0; i < 9; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * 0.85, s = q.range(0.12, 0.3); b.deck(circle(s, 6, d * Math.sin(a), d * Math.cos(a)), [], y, { c: i % 3 ? 0xd05a44 : 0x7a1d18, mat: MAT.FROST, solid: false, detail: true }); } };
/** Low disc with a curled edge: roll up it, manual across. */
function pad(b, r, seed) { b.revolve([[0, 0.17], [r - 0.7, 0.17], [r - 0.25, 0.2]], 22, pepperoni); b.revolve([[r - 0.25, 0.2], [r - 0.08, 0.19], [r, 0.12], [r + 0.02, -0.02]], 22, { ...pepperoni, c: 0x86201b }); specks(b, r - 0.7, 0.19, seed); b.edge(circle(r - 0.1, 28).map((p) => [p[0], 0.2, p[1]]), { kind: 'curb', closed: true }); }
/** Arched basil leaf: up the tip, off the ridge, or gently over it. Rider goes along +Z; the ridge is at z = 0. */
function leaf(b, { w = 2.3, h = 0.85, angle = 24 } = {}) {
  const a = angle * DEG, K = h / (1 - Math.cos(a)), L = K * Math.sin(a), green = { c: PAL.basil, mat: MAT.FROST }, side = (x) => 1 - smoothstep(0.35, 1, Math.abs(x)), T = 1.7;
  const up = (u, v) => { const x = u * 2 - 1, q = a * v; return [x * w * (0.35 + 0.65 * Math.sin(v * Math.PI / 2)), K * (1 - Math.cos(q)) * side(x) - 0.004, -L + K * Math.sin(q)]; };
  const down = (u, v) => { const x = u * 2 - 1; return [x * w * (1 - v * v * 0.55), (h * 0.5 * (1 + Math.cos(Math.PI * v))) * side(x) - 0.004, v * T]; };
  const tone = (x, y, z) => mixCol(0x3f7a34, 0x74b04a, clamp(noise2(x * 1.3, z * 1.3) * 0.6 + y * 0 + 0.2, 0, 1));
  paint(b, b.grid(8, 6, up, green), tone); paint(b, b.grid(8, 4, down, green), tone);
  b.tube([[0, 0.02, T - 0.1], [0.1, 0.12, T + 0.5], [0.35, 0.3, T + 0.9]], 0.07, { ...green, solid: false }, { seg: 5 });
  b.sweep(frames([0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => { const p = up(0.5, v); return [0, p[1] + 0.02, p[2]]; })), [[0.05, 0], [-0.05, 0]], { c: 0xa9d06a, mat: MAT.PLAIN, solid: false });
}
function mushroom(b) { hump(b, 2.3, 0.55, { c: 0xe9d3ab, mat: MAT.FROST }); b.with({ c: 0xf4e6c8, mat: MAT.PLAIN, solid: false }, () => { b.poly([[-0.62, 0.03, 1.9], [-0.8, 0.03, 3.5], [0, 0.03, 3.8], [0.8, 0.03, 3.5], [0.62, 0.03, 1.9]]); }); for (let i = -3; i <= 3; i++) strip(b, [[i * 0.18, 2.05], [i * 0.23, 2.4 - Math.abs(i) * 0.03]], 0.06, 0.04, { c: 0x9d7a52, mat: MAT.PLAIN, detail: true }); }
function olive(b, x, z, r = 1.1) { b.at(x, 0, z, () => { const k = { c: 0x453a4a, mat: MAT.FROST }; b.revolve([[r * 0.42, -0.02], [r * 0.52, 0.14], [r * 0.72, 0.18], [r * 0.9, 0.13], [r, -0.02]], 14, k, { side: 'in' }); }); }

function toppings(b) {
  b.at(0, FLOOR, 0, () => {
    const y = 0.02, swirl = (a0, r0, r1, turns, w) => { const n = Math.ceil(turns * 26); strip(b, Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turns * TAU * t, r = lerp(r0, r1, t) + Math.sin(t * 23) * 0.35; return [r * Math.sin(a), r * Math.cos(a)]; }), (s, i) => w * (0.25 + Math.sin(Math.PI * clamp(i / n, 0.02, 0.98)) * (0.8 + 0.25 * Math.sin(i * 1.3))), y, { c: SAUCE, mat: MAT.FROST }); };
    swirl(0.3, 1.2, 18, 1.35, 1.5); swirl(0.3 + Math.PI, 1.2, 18, 1.35, 1.5);
    const q = rng(41); for (let i = 0; i < 26; i++) { const a = q() * TAU, d = 3 + q() * 15.5, s = q.range(0.5, 1.5), k = q() * 9; b.deck(Array.from({ length: 11 }, (_, j) => { const t = TAU * j / 11, r = s * (1 + 0.22 * Math.sin(t * 3 + k)); return [d * Math.sin(a) + r * Math.sin(t), d * Math.cos(a) + r * Math.cos(t)]; }), [], y + 0.012, { c: i % 3 ? CHEESE_PALE : 0xe58f2c, mat: MAT.FROST, solid: false }); }
    // Pump bumps and manual pads. The lane along z = 0 stays clear for riders coming off The Slice.
    for (const [x, z, r, h] of [[-11, -9.5, 3.2, 0.5], [12.5, 9, 3.2, 0.5], [-2, 15.6, 2.7, 0.45], [2, -15.6, 2.7, 0.45]]) b.at(x, 0, z, () => { hump(b, r, h, pepperoni, 24); specks(b, r * 0.35, h + 0.03, x * 9 + 200); });
    b.at(-9.5, 0, 9.8, () => pad(b, 2.9, 3)); b.at(10.5, 0, -9, () => pad(b, 2.9, 4));
    b.at(-15.4, 0, -1.2 + 6, 70, () => mushroom(b)); b.at(15.2, 0, -4.6, 250, () => mushroom(b)); b.at(3.4, 0, 9.3, 20, () => mushroom(b));
    b.at(-1.5, 0, 5.2, 90, () => leaf(b)); b.at(1.5, 0, -5.2, 270, () => leaf(b)); b.at(-14, 0, -4, 215, () => leaf(b, { w: 2.1, h: 0.7 }));
    for (const [x, z] of [[-6, 13.6], [6.4, 13], [-5.6, -12.4], [6, -13.8], [-16.5, 9.4], [17.4, -9.2], [-4.5, -9]]) olive(b, x, z);
    for (const [x, z] of [[-7.5, 5.4], [7, -5.6], [0, 12], [0, -11.6], [16, 10.5], [-16.6, -8]]) { b.deck(circle(0.5, 14, x, z), [], y + 0.03, { c: 0xffd27a, mat: MAT.GLOW, solid: false }); b.glow({ p: [x, 0.4, z], c: 0xffc45e, r: 1.6, pool: 11 }); }
  });
}

// ---------------------------------------------------------------- The Slice
const SL = { r0: wall(90, 1)[0], tan: Math.tan(42 * DEG), top: 18, K: 10 };
SL.r1 = SL.r0 + (SL.top - SL.K * (1 - Math.cos(42 * DEG)) - LIP) / SL.tan; SL.r2 = SL.r1 + SL.K * Math.sin(42 * DEG); SL.r3 = SL.r2 + 5.8;
const sliceY = (r) => r < SL.r1 ? LIP + (r - SL.r0) * SL.tan : r < SL.r2 ? SL.top - SL.K + Math.sqrt(SL.K * SL.K - (SL.r2 - r) ** 2) : SL.top;
const sliceHW = (r) => 3.05 + (r - SL.r0) * 0.27;
/** t -1 (north edge) .. 1 (south edge); the edges curl up a little, which keeps riders on. */
const onSlice = (r, t) => { const s = clamp(t * sliceHW(r) / r, -1, 1), e = Math.max(0, Math.abs(t) - 0.8) / 0.2; return [r * Math.sqrt(1 - s * s), sliceY(r) + 0.5 * e * e * smoothstep(SL.r0, SL.r0 + 5, r), r * s]; };
function slice(b) {
  const rs = [SL.r0]; for (let i = 1; i <= 5; i++) rs.push(lerp(SL.r0, SL.r1, i / 5)); const m = arcSteps(SL.K, 42 * DEG); for (let i = 1; i <= m; i++) rs.push(SL.r2 - SL.K * Math.sin(42 * DEG * (1 - i / m))); rs.push(SL.r2 + 3, SL.r3);
  const n = rs.length - 1, at = (v) => { const k = Math.min(n - 1, Math.floor(v * n + 1e-9)), f = v * n - k; return lerp(rs[k], rs[k + 1], f); }, T = [-1, -0.93, -0.86, -0.8, -0.4, 0, 0.4, 0.8, 0.86, 0.93, 1], tt = (u) => { const k = Math.min(9, Math.floor(u * 10 + 1e-9)); return lerp(T[k], T[k + 1], u * 10 - k); };
  // Analytic normals: the slope along r, plus the curl at the edges.
  paint(b, b.grid(10, n, (u, v) => { const r = at(v), t = tt(u), p = onSlice(r, t), e = Math.max(0, Math.abs(t) - 0.8) / 0.2, dz = Math.sign(t) * e / 0.2 / sliceHW(r) * smoothstep(SL.r0, SL.r0 + 5, r), dr = r < SL.r1 + 1e-6 ? SL.tan : r < SL.r2 ? (SL.r2 - r) / Math.sqrt(SL.K ** 2 - (SL.r2 - r) ** 2) : 0, l = Math.hypot(dr, 1, dz); return [...p, -dr / l * p[0] / r, 1 / l, (-dr * p[2] / r - dz) / l]; }, cheese), (x, y, z) => mixCol(CHEESE, noise2(x * 0.5, z * 0.5) > 0.5 ? CHEESE_PALE : 0xef9f33, Math.abs(noise2(x * 0.5, z * 0.5) - 0.5) * 1.3));
  // Sides: cheese, sauce and dough in layers, thick enough to read from the street.
  const layers = [[0.02, 0.3, CHEESE, MAT.FROST], [0.3, 0.62, SAUCE, MAT.FROST], [0.62, 1.55, CRUST, MAT.SAND]], low = (r) => sliceY(r) - 1.55;
  for (const s of [-1, 1]) for (const [d0, d1, c, mat] of layers) b.grid(n, 1, (u, v) => { const r = at(u), p = onSlice(r, s), bulge = mat === MAT.SAND ? 0 : 0.05; return [p[0], Math.max(low(r), p[1] - (v ? d1 : d0 - 0.02)), p[2] + s * bulge, -0.26, 0, s * 0.965]; }, { c, mat, surf: SURF.NORIDE }, { uv: (u, v, p) => [p[0], p[1]] });
  b.grid(4, n, (u, v) => { const r = at(v), p = onSlice(r, u * 2 - 1); return [p[0], low(r), p[2], 0, -1, 0]; }, { c: TOAST, mat: MAT.SAND, surf: SURF.NORIDE, ao: 0.75 });
  // Crust along the back.
  const K = 1.35, arc = (r, t, y) => { const p = onSlice(r, t); return [p[0], y, p[2]]; };
  paint(b, b.grid(12, 9, (u, v) => { const a = v * 1.25 * Math.PI, t = u * 2 - 1; return arc(SL.r3 + K * (1 - Math.cos(a)), t * 1.03, SL.top - 0.1 + K * Math.sin(a)); }, bread, { up: (p) => [p[0] - SL.r3 - K, p[1] - SL.top + 0.1, 0] }), (x, y, z) => mixCol(0xe2a654, TOAST, clamp(noise2(x * 0.7, z * 0.7) * 1.5 - 0.45, 0, 0.9)));
  for (const s of [-1, 1]) b.at(...arc(SL.r3 + K, s * 1.03, SL.top - 0.1), () => b.grid(10, 2, (u, v) => { const a = u * TAU, r = K * v; return [r * Math.cos(a), r * Math.sin(a), s * 0.35 * (1 - v)]; }, bread, { up: [0, 0, s] }));
  // Strings of cheese that refuse to let go of the pan.
  for (const [r, s, phi, t] of [[36, 1, 74, 0.22], [39, 1, 68, 0.14], [37, -1, 105, 0.2]]) { const p = onSlice(r, s), q = polar(phi, ...crustAt(phi, 0.5)); b.tube([0, 0.2, 0.45, 0.7, 1].map((k) => [lerp(p[0], q[0], k), lerp(p[1] - 0.2, q[1], k) - 1.6 * k * (1 - k), lerp(p[2], q[2], k)]), t, { ...cheese, solid: false }, { seg: 5, caps: false }); }
  // Toppings and grill marks painted on, pepperoni first.
  const patch = (r, t, rad, c, lift) => { const o = Array.from({ length: 20 }, (_, i) => { const a = TAU * i / 20, q = r + Math.cos(a) * rad * (r < SL.r1 ? 0.75 : 1), z = t * sliceHW(r) + Math.sin(a) * rad, p = onSlice(q, z / sliceHW(q)); return [p[0], p[1] + lift, p[2]]; }); b.poly(o.reverse(), { c, mat: MAT.FROST, solid: false }); };
  for (const [r, t, rad] of [[37.5, -0.45, 1.25], [41, 0.48, 1.45], [45, -0.4, 1.5]]) { patch(r, t, rad, 0x86201b, 0.035); patch(r, t, rad * 0.86, PAL.pepperoni, 0.055); }
  for (const [r, t, rad] of [[SL.r2 + 2, 0.62, 1.4], [SL.r2 + 2.2, -0.62, 1.4]]) { patch(r, t, rad, 0x86201b, 0.03); patch(r, t, rad * 0.86, PAL.pepperoni, 0.045); }
  // Toothpick railings with olives along the top deck.
  for (const s of [-1, 1]) { const q = [SL.r2 - 2.6, SL.r2, SL.r2 + 3, SL.r3].map((r) => onSlice(r, s * 0.985)); for (const p of q) { b.at(...p, () => { b.cyl(0, 0, 0, 0.05, 1.25, 0.04, 5, { c: PAL.woodPly, mat: MAT.PLAIN, solid: false }, { cap: false }); blobGlow(b, 0, 1.3, 0, 0.17, s > 0 ? 0xc6e06a : 0xff8a5c); }); } b.tube(q.map((p) => [p[0], p[1] + 0.8, p[2]]), 0.03, { c: PAL.woodPly, mat: MAT.PLAIN, solid: false }, { seg: 4 }); for (let i = 0; i < q.length - 1; i++) { const a = q[i], c = q[i + 1]; for (const k of [0, 1]) { const [e, f] = k ? [a, c] : [c, a]; b.quad([e[0], e[1] - 0.2, e[2]], [f[0], f[1] - 0.2, f[2]], [f[0], f[1] + 1.3, f[2]], [e[0], e[1] + 1.3, e[2]], { vis: false, surf: SURF.NORIDE, mat: MAT.PLAIN }); } } b.glow({ p: [q[1][0], q[1][1] + 1.3, q[1][2]], c: 0xffb35e, r: 1.6, pool: 10 }); b.glow({ p: [q[3][0], q[3][1] + 1.3, q[3][2]], c: 0xffb35e, r: 1.6, pool: 10 }); }
  b.guide([[17, FLOOR, 0], [20, FLOOR, 0], [SL.r0, LIP, 0], [SL.r1, sliceY(SL.r1), 0], [SL.r2, SL.top, 0], [SL.r3 - 2, SL.top, 0]], { r: 4.5, k: 0.35 });
  // Pie server: a steel tongue under the slice and a long handle reaching for the sky.
  b.with({ c: 0xc9d1d6, mat: MAT.CHROME, solid: false }, () => {
    for (const s of [0, 1]) b.grid(2, 6, (u, v) => { const r = lerp(35.5, SL.r3 + 2.6, v), w = 1 + (r - 35.5) * 0.3; return [r, Math.min(sliceY(r), SL.top) - 1.6 - s * 0.12, (u * 2 - 1) * Math.min(w, 7.6)]; }, {}, { up: [0, s ? -1 : 1, 0] });
    b.tube([[SL.r3 + 2, SL.top - 1.7, 0], [SL.r3 + 4.4, SL.top - 1.5, 0], [SL.r3 + 6, SL.top - 0.2, 0], [SL.r3 + 7.2, SL.top + 1.6, 0]], 0.42, {}, { seg: 8 });
  });
  b.at(SL.r3 + 7, SL.top + 1.3, 0, 90, () => b.tilt(35, 0, () => { b.cyl(0, 0, 0, 0.55, 0.9, 0.75, 12, { c: 0xc9d1d6, mat: MAT.CHROME, solid: false }); b.cyl(0, 0.9, 0, 0.78, 7.4, 1.05, 12, { c: PAL.flagRed, mat: MAT.FROST, solid: false }); b.cyl(0, 7.4, 0, 1.05, 8.1, 0.5, 12, { c: PAL.flagRed, mat: MAT.FROST, solid: false }); for (const y of [2.2, 4.1, 6]) b.cyl(0, y, 0, 0.98 + y * 0.022, y + 0.3, 1 + y * 0.022, 12, { c: PAL.white, mat: MAT.PLAIN, solid: false }); }));
}

// ---------------------------------------------------------------- shakers, cutter
/** Glass shaker with a pierced steel cap. fill: what is inside. */
function shaker(b, r, h, fill, seed) {
  const s = { surf: SURF.NORIDE }, glass = { ...s, c: fill, mat: MAT.PAINT };
  b.cyl(0, 0, 0, r * 0.96, 0.8, r * 1.04, 16, { ...s, c: 0xdfe8e6, mat: MAT.CHROME }, { cap: false }); b.cyl(0, 0.8, 0, r, h * 0.74, r * 0.92, 16, glass, { cap: false });
  b.cyl(0, h * 0.74, 0, r * 1.02, h * 0.8, r * 1.02, 16, { ...s, c: 0xdfe8e6, mat: MAT.CHROME }); b.cyl(0, h * 0.8, 0, r * 0.98, h * 0.93, r * 0.9, 16, { ...s, c: 0xcfd6d8, mat: MAT.METAL }, { cap: false });
  b.at(0, h * 0.93, 0, () => { b.revolve([[0, 0.9], [r * 0.45, 0.78], [r * 0.8, 0.35], [r * 0.9, 0]], 16, { ...s, c: 0xcfd6d8, mat: MAT.METAL }); for (let i = 0; i < 9; i++) { const a = TAU * i / 8, d = i ? r * 0.42 : 0; b.deck(circle(0.16, 7, d * Math.sin(a), d * Math.cos(a)), [], i ? 0.83 : 0.93, { c: PAL.ink, mat: MAT.PLAIN, solid: false, detail: true }); } });
  const q = rng(seed); for (let i = 0; i < 28; i++) { const a = q() * TAU, y = q.range(1.2, h * 0.7), rr = lerp(r, r * 0.92, (y - 0.8) / (h * 0.74)) + 0.02; b.at(rr * Math.sin(a), y, rr * Math.cos(a), a / DEG, () => b.tilt(0, q.range(0, 90), () => b.poly([[-0.18, -0.07, 0], [0.18, -0.07, 0], [0.12, 0.1, 0], [-0.14, 0.08, 0]], { c: shade(fill, i % 2 ? 0.8 : 1.12), mat: MAT.PLAIN, solid: false, detail: true }))); }
}
function cutter(b) {
  const at = 113, [x, , z] = polar(at, 33.4, 0);
  b.at(x, 6, z, at, () => {                                                                       // +Z points away from the pan
    b.tilt(0, 90, () => { b.cyl(0, -0.09, 0, 4.1, 0.09, 4.1, 40, { c: 0xdce4e8, mat: MAT.CHROME, surf: SURF.NORIDE }, { base: true }); for (const s of [-1, 1]) b.cyl(0, s > 0 ? 0.09 : -0.34, 0, 0.75, s > 0 ? 0.34 : -0.09, 0.75, 16, { c: PAL.flagRed, mat: MAT.FROST, solid: false }, { base: true }); });
    b.tilt(40, 0, () => { const m = { c: 0xb9c3c9, mat: MAT.METAL, solid: false }; for (const s of [-1, 1]) { b.box(s * 0.42 - 0.08, -0.7, -0.5, s * 0.42 + 0.08, 5.2, 0.5, m); } b.box(-0.6, 4.8, -0.6, 0.6, 5.6, 0.6, m); b.cyl(0, 5.6, 0, 0.55, 6.6, 0.85, 12, { ...m, mat: MAT.CHROME }); b.cyl(0, 6.6, 0, 0.9, 13.4, 1.2, 14, { c: PAL.flagRed, mat: MAT.FROST, solid: false }); b.cyl(0, 13.4, 0, 1.2, 14.1, 0.6, 14, { c: PAL.flagRed, mat: MAT.FROST, solid: false }); for (const y of [8, 9.6, 11.2]) b.cyl(0, y, 0, 1.02 + (y - 8) * 0.05, y + 0.35, 1.04 + (y - 8) * 0.05, 14, { c: PAL.white, mat: MAT.PLAIN, solid: false }); });
  });
}

// ---------------------------------------------------------------- tablecloth and everything on it
/** Breadstick to grind: golden, rounded, sesame on top. Runs along +Z from the origin. */
function breadstick(b, len, h = 0.42) {
  const w = 0.36, sec = [[w, 0], [w + 0.05, h * 0.5], [w * 0.82, h - 0.02], [0, h], [-w * 0.82, h - 0.02], [-w - 0.05, h * 0.5], [-w, 0]], F = frames(Array.from({ length: 7 }, (_, i) => [0, 0, len * i / 6]));
  b.sweep(F, sec, bread, { smooth: false }); for (const e of [0, 1]) b.poly((e ? sec : sec.slice().reverse()).map((p) => [p[0], p[1], e * len]), bread);
  for (const s of [-1, 1]) b.edge([[s * w * 0.82, h, 0.05], [s * w * 0.82, h, len - 0.05]], { kind: 'ledge', surf: SURF.WOOD });
  const q = rng(len * 97 + h * 31); for (let i = 0; i < len * 3; i++) { const x = q.range(-0.22, 0.22), z = q.range(0.2, len - 0.2); b.poly([[x - 0.05, h + 0.012, z], [x, h + 0.012, z + 0.07], [x + 0.05, h + 0.012, z], [x, h + 0.012, z - 0.07]], { c: 0xffeec4, mat: MAT.PLAIN, solid: false, detail: true }); }
}
/** Gingham: pink cloth, with white and red squares where the threads agree. */
function tablecloth(b, holes, keep) {
  b.deck([[P.x0, P.z0], [P.x1, P.z0], [P.x1, P.z1], [P.x0, P.z1]], holes, 0, { c: 0xe88478, mat: MAT.CONCRETE });
  const nx = 60, nz = 27, dx = (P.x1 - P.x0) / nx, dz = (P.z1 - P.z0) / nz, S = { mat: MAT.CONCRETE, solid: false };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if ((i + j) & 1) continue; const x = P.x0 + i * dx, z = P.z0 + j * dz; if (![[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].every(([u, v]) => keep(x + u * dx, z + v * dz))) continue; b.quad([x, 0.014, z + dz], [x + dx, 0.014, z + dz], [x + dx, 0.014, z], [x, 0.014, z], { ...S, c: i & 1 ? 0xc93a32 : 0xf8efe2 }); }
}
const MINI = [253, 144], MINI_R = 7.6, MINI_LIP = 0.32, MINI_EXIT = 250;
/** The little pan has one gentle way out, on the side facing The Slice. v 0 floor .. 1 lip .. 2 outer edge of the crust. */
function mini(phi, v) {
  const e = near(phi, MINI_EXIT, 10, 26), A = lerp(80, 25, e) * DEG, K = 2.7, D = 2.3, r0 = MINI_R - K * Math.sin(80 * DEG), L = lerp(MINI_LIP, 0.01, e), y0 = MINI_LIP - D, y1 = y0 + K * (1 - Math.cos(A)), r1 = r0 + K * Math.sin(A), rl = r1 + (L - y1) / Math.tan(A);
  if (v <= 0.7) { const a = A * v / 0.7; return [r0 + K * Math.sin(a), y0 + K * (1 - Math.cos(a))]; }
  if (v <= 1) { const t = (v - 0.7) / 0.3; return [lerp(r1, rl, t), lerp(y1, L, t)]; }
  return [lerp(rl, MINI_R + 2.7, v - 1), L * 0.5 * (1 + Math.cos(Math.PI * clamp((v - 1.3) / 0.7, 0, 1)))];
}
function personalPan(b) {
  b.at(MINI[0], 0, MINI[1], () => {
    const n = 60, y = MINI_LIP - 2.3, ring = Array.from({ length: n }, (_, i) => polar(360 * i / n, mini(0, 0)[0], y)), rows = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85, 1];
    const tone = (x, yy, z) => mixCol(mixCol(CHEESE, 0xf2a838, noise2(x * 0.6, z * 0.6) * 0.7), CRUST, smoothstep(-0.6, 0.3, yy)), dark = (x, yy, z) => mixCol(0xe2a654, TOAST, clamp(noise2(x * 0.8, z * 0.8) * 1.5 - 0.5, 0, 0.8) + smoothstep(0.1, -0.1, yy - 0.05) * 0.1);
    paint(b, b.grid(n, 9, (u, v) => { const k = Math.min(8, Math.floor(v * 9 + 1e-9)); return polar(360 * u, ...mini(360 * u, lerp(rows[k], rows[k + 1], v * 9 - k))); }, cheese, { up: inward, closeU: true }), tone);
    paint(b, b.grid(n, 5, (u, v) => polar(360 * u, ...mini(360 * u, 1.0001 + 0.9999 * v)), bread, { closeU: true }), dark);
    b.deck(ring.map((p) => [p[0], p[2]]), [], y, cheese);
    const lip = Array.from({ length: 41 }, (_, i) => { const phi = MINI_EXIT + 27 + (360 - 54) * i / 40; return polar(phi, ...mini(phi, 1)); }); b.coping(lip, lip.map((p) => [-p[0], -p[2]]), { c: 0xf0c070 });
    for (const [x, z, r] of [[-1.6, 1.8, 1.1], [2.1, 1.2, 1], [0.4, -2.2, 1.15], [-3, -1.6, 0.8]]) { b.deck(circle(r, 18, x, z), [], y + 0.02, { ...pepperoni, solid: false }); b.at(x, y + 0.02, z, () => specks(b, r, 0.012, x * 40 + 300)); }
    b.deck(circle(0.35, 12, 3.4, -1.9), [], y + 0.02, { c: 0xffd27a, mat: MAT.GLOW, solid: false }); b.glow({ p: [3.4, y + 0.3, -1.9], c: 0xffc45e, r: 1.3, pool: 9 });
  });
}
/** Red-pepper-flake snake run: down from its own little counter, out towards the big pan. */
const SNAKE = [[265.34, 3, 184.5], [260, 2.8, 183.4], [251, 2.1, 182.2], [238, 1.2, 186.6], [225, 0.35, 182.6], [218, 0.05, 183], [213, 0.005, 184]];
function snake(b) {
  const F = frames(spline(SNAKE, 1.3)), L = F[F.length - 1].s, red = { c: 0xb93022, mat: MAT.PAINT }, h = (s) => lerp(1.5, 0.04, smoothstep(L - 13, L, s));
  b.channel(F, { w: 3, R: 2.3, h, deck: 0.5, skirt: (s) => F[Math.round(clamp(s / L, 0, 1) * (F.length - 1))].p[1] + h(s), style: red, deckStyle: { c: 0xe0563a }, wallStyle: { c: 0x8e2018 }, guide: 0.4, coping: false });
  for (const sg of [1, -1]) b.coping(F.map((f) => { const H = h(f.s), a = sg * (1.5 + Math.sqrt(2.3 * 2.3 - (2.3 - H) ** 2)); return [0, 1, 2].map((k) => f.p[k] + f.l[k] * a + f.u[k] * H); }), F.map((f) => [-f.l[0] * sg, -f.l[2] * sg]), { draw: false });
  const q = rng(9); for (let i = 0; i < 90; i++) { const f = F[Math.floor(q() * (F.length - 3)) + 1], a = q.range(-1.4, 1.4), r = q() * TAU, s = q.range(0.12, 0.3), p = [0, 1, 2].map((k) => f.p[k] + f.l[k] * a + f.u[k] * 0.02); b.poly([0, 1, 2, 3].map((k) => { const t = r + k * TAU / 4 + (k & 1) * 0.35, w = s * (k & 1 ? 0.6 : 1); return [p[0] + w * Math.sin(t), p[1] + (f.t[1] * w * (Math.sin(t) * f.t[0] + Math.cos(t) * f.t[2])), p[2] + w * Math.cos(t)]; }), { c: [0xf2ac2e, 0xffd98a, 0xe8452c, 0x7e1610][i % 4], mat: MAT.PLAIN, solid: false, detail: true }); }
  // Counter: ramp up from the north, flat top, drop into the run.
  b.at(268, 0, 166.5, 0, () => { b.bank({ w: 5.4, len: 11.5, h: 3, deck: 12.5, style: bread, sideStyle: { ...bread, c: TOAST } }); b.with({ c: PAL.woodPly, mat: MAT.PLAIN, solid: false }, () => { for (const z of [12.5, 16, 19.5, 23.5]) b.cyl(2.6, 3, z, 0.05, 4.1, 0.04, 5, {}, { cap: false }); b.tube([[2.6, 3.8, 12.5], [2.6, 3.8, 23.5]], 0.03, {}, { seg: 4 }); }); b.box(2.55, 3, 11.5, 2.7, 4.2, 24, { vis: false, surf: SURF.NORIDE }); });
}
/** Marinara cup and garlic knots: small things to hop. */
function dipCup(b, r = 1.5) { b.cyl(0, 0, 0, r * 0.9, 0.42, r, 20, { c: PAL.white, mat: MAT.METAL }, { cap: false }); b.revolve([[0, 0.34], [r * 0.9, 0.35], [r, 0.42]], 20, { c: SAUCE, mat: MAT.FROST }); b.edge(circle(r, 20).map((p) => [p[0], 0.42, p[1]]), { kind: 'ledge', closed: true }); }

/** Cherry tomato lamp on a toothpick. */
function tomato(b, x, z, h = 4.6) { b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.09, h, 0.06, 5, { c: PAL.woodPly, mat: MAT.PLAIN, solid: false }, { cap: false }); post(b, 0.1, 2.4); blobGlow(b, 0, h + 0.35, 0, 0.45, 0xff6a3c); b.glow({ p: [0, h + 0.35, 0], c: 0xffa45c, r: 2.4, pool: 15 }); }); }
/** Launch ramp of baked dough. */
const doughKicker = (b, o) => b.kicker({ style: { ...bread, c: 0xe6ad5e }, sideStyle: { ...bread, c: TOAST }, ...o });

function plaza(b) {
  // West: warm-up breadsticks and dips either side of the way in.
  b.at(131.5, 0, 148, 0, () => breadstick(b, 6)); b.at(134.5, 0, 168, 0, () => breadstick(b, 6, 0.32)); b.at(130.6, 0, 142.5, () => dipCup(b)); b.at(130.4, 0, 178.5, () => dipCup(b, 1.1));
  // East: breadsticks and pepperoni-stick rails between the shakers and the personal pan.
  b.at(222, 0, 131.5, 90, () => breadstick(b, 9)); b.at(222, 0, 136, 90, () => b.rail([[0, 0.45, 0], [0, 0.45, 9]], { c: PAL.flagRed, r: 0.05 })); b.at(236, 0, 170, 90, () => breadstick(b, 7, 0.36)); b.at(222, 0, 176, 90, () => b.rail([[0, 0.9, 0], [0, 0.35, 8]], { c: PAL.flagRed, r: 0.05 }));
  // Double Dip: over two cups of marinara onto a wedge of cheese, heading west.
  b.at(268.9, 0, 160.5, 270, () => { const k = doughKicker(b, { w: 3.2, h: 0.95, angle: 27 }); b.at(0, 0, k.len + 1.25, () => dipCup(b, 1)); b.at(0, 0, k.len + 3.25, () => dipCup(b, 0.85)); b.at(0, 0, k.len + 8, 180, () => b.bank({ w: 3.6, len: 3.4, h: 0.7, deck: 0.35, style: cheese, sideStyle: { ...cheese, c: 0xe59c2c } })); b.gap({ name: 'Double Dip', pts: 400, a: [-2, 0.3, k.len - 1.6, 2, 3, k.len + 0.6], b: [-2.5, -0.5, k.len + 3.9, 2.5, 3, k.len + 14] }); });
  // Personal Space: over the little crust into the little bowl, heading north.
  b.at(MINI[0], 0, 158.2, 180, () => { const k = doughKicker(b, { w: 3.4, h: 0.95, angle: 27 }); b.gap({ name: 'Personal Space', pts: 500, a: [-2, 0.3, k.len - 1.6, 2, 3, k.len + 0.6], b: [-6, -3, 6.7, 6, 1, 21] }); });
  for (const [x, z] of [[...polar(12, 33.2, 0)], [...polar(348, 33, 0)], [...polar(257, 33.6, 0)], [...polar(283, 33.6, 0)], [...polar(168, 33, 0)], [...polar(192, 33, 0)]].map((p) => [p[0] + C[0], clamp(p[2] + C[1], P.z0 + 0.7, P.z1 - 0.7)])) tomato(b, x, z);
  for (const [x, z] of [[129, 130], [129, 190], [216, 129.5], [239, 141], [266, 130], [262.5, 156], [240, 178], [211.5, 188.5], [246, 167]]) tomato(b, x, z, 5.4);
  // The way in: a sign held up by a giant fork and a giant knife.
  b.at(P.x0 + 1.6, 0, 160, 90, () => {
    const m = { c: 0xdce4e8, mat: MAT.CHROME, solid: false }, y = 4.6;
    for (const s of [-1, 1]) { b.box(s * 5.2 - 0.3, 0, -0.12, s * 5.2 + 0.3, 5.4, 0.12, { ...m, c: PAL.flagRed, mat: MAT.FROST }); b.at(s * 5.2, 0, 0, () => post(b, 0.3, 2.4)); }
    for (const x of [-0.6, -0.2, 0.2, 0.6]) b.box(5.2 + x - 0.09, 6.4, -0.07, 5.2 + x + 0.09, 8.4, 0.07, m); b.box(4.5, 5.4, -0.1, 5.9, 6.4, 0.1, m);
    b.with(m, () => { const o = [[-5.6, 5.4], [-4.85, 5.4], [-4.75, 7.6], [-5.6, 8.7]]; b.poly(o.map((p) => [p[0], p[1], 0.05])); b.poly(o.map((p) => [p[0], p[1], -0.05]).reverse()); });
    b.box(-5, y - 0.1, -0.06, 5, y + 2.4, 0.06, { c: SAUCE, mat: MAT.PLAIN, solid: false }, { faces: 'xXyYzZ' }); b.at(0, y, -0.08, () => b.sign({ text: 'DEEP DISH', w: 9.6, h: 2.3, style: { bg: '#c8321f', fg: '#ffdc7a', border: '#f6f1e6' }, glow: true, back: false }));
  });
}
/** Named jumps that use the big pan itself. */
function panGaps(b) {
  b.gap({ name: 'Turning Over a New Leaf', pts: 600, a: [-3, FLOOR, 3, 0.2, FLOOR + 2.5, 7.5], b: [9, FLOOR - 0.5, -12, 30, 6, 20] }); b.gap({ name: 'Turning Over a New Leaf', pts: 600, a: [-0.2, FLOOR, -7.5, 3, FLOOR + 2.5, -3], b: [-30, FLOOR - 0.5, -20, -9, 6, 12] });
  for (const e of EXITS) { const m = polar(e, 33.2, 0), o = polar(e, 47, 0), k = polar(e, 31.5, 0), q = polar(e, 21, 0); b.gap({ name: 'Takeaway', pts: 500, a: [k[0] - 4.5, -1.5, k[2] - 4.5, k[0] + 4.5, 3, k[2] + 4.5], b: [o[0] - 9, -0.5, o[2] - 10, o[0] + 9, 1, o[2] + 10] }); b.gap({ name: 'Into the Oven', pts: 400, a: [m[0] - 4.5, -1, m[2] - 4.5, m[0] + 4.5, 3, m[2] + 4.5], b: [q[0] - 6.5, FLOOR - 0.5, q[2] - 6.5, q[0] + 6.5, -1.6, q[2] + 6.5] }); }
}

export function build(b) {
  let foot; b.at(C[0], 0, C[1], () => { foot = pan(b); toppings(b); slice(b); cutter(b); panGaps(b); });
  const little = circle(MINI_R + 2.7, 60, MINI[0], MINI[1]), out = foot.map((p) => [p[0] + C[0], p[1] + C[1]]), rOut = (x, z) => { const phi = (Math.atan2(x - C[0], z - C[1]) / DEG + 360) % 360; return Math.hypot(x - C[0], z - C[1]) - sideAt(phi, 1)[0]; };
  tablecloth(b, [out, little], (x, z) => rOut(x, z) > 0.05 && Math.hypot(x - MINI[0], z - MINI[1]) > MINI_R + 2.8);
  personalPan(b); snake(b); plaza(b);
  const deckX = C[0] + SL.r2 + 1.6;
  b.at(deckX, 0, C[1] - 13.6, () => shaker(b, 3, 21, 0xf3e6c0, 5)); b.at(deckX, 0, C[1] + 13.6, () => shaker(b, 3, 19, 0xb02c1c, 6));
  b.with({ c: 0xb9c3c9, mat: MAT.METAL, solid: false }, () => { for (const s of [-1, 1]) for (const x of [-1.6, 1.6]) b.box(deckX + x - 0.2, SL.top - 2.2, C[1] + Math.min(s * 5, s * 11.2), deckX + x + 0.2, SL.top - 1.75, C[1] + Math.max(s * 5, s * 11.2), {}, { faces: 'xXYyzZ' }); });
  b.lift({ p: [deckX, 0, C[1] - 8.2], to: [C[0] + SL.r3 - 3, SL.top + 0.05, C[1]], yaw: 270, label: 'The Slice' });
  b.spawn({ id: 'deepdish', name: 'Deep Dish', p: [C[0] + SL.r2 + 1.4, SL.top + 0.03, C[1]], yaw: 270, desc: 'Drop down The Slice into a pizza the size of a city block.', icon: 'pizza', order: 4 });
  b.zone({ name: 'Deep Dish', sub: 'Extra large, extra deep', box: [P.x0, -6, P.z0, P.x1, 45, P.z1] });
}
