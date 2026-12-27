// Sporehaven: mushrooms taller than towers. The long drop is a spiral run that leaves the cap of the Great Stem and winds
// round and round it to the ground; a puffball lifts you back up on a column of spores. Little folk, very large snails,
// caps that bounce you, and more glow after dark than is strictly sensible.
import { definePlace, defineChaos } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { frames, resample, spline, circle, shade, mixCol } from '../../world/kit.js';
import { post } from '../../world/props.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, clamp, clamp01, lerp, smoothstep, noise2, rng, wrapPi } from '../../core/math.js';

const CAPS = [0x8e4bd1, 0x2fbfae, 0xf2a13a, 0x4f74e8, 0xe25aa8], STEM = 0xe6dcf7, GILL = 0xf4cfe4, MOSS = 0x2f8a80, LOAM = 0x55427e;
const FLOOR = 0xf6d9c4, RIM = 0xd9a8c9, OUTER = 0x7a4a9e, TEAL = 0x5ff5da, PINKGLOW = 0xff9ad5, AMBER = 0xffc066, BLUEGLOW = 0x8cc4ff;
const flat = (c, o = {}) => ({ c, mat: MAT.PAINT, surf: SURF.PAINT, ...o }), soft = (c) => ({ c, mat: MAT.PLAIN, solid: false }), glowing = (c) => ({ c, mat: MAT.GLOW, solid: false });

// ------------------------------------------------------------------------------------------------ the Great Stem and its run
const CY = -20, CAP_Y = 74, HR = 40, T0 = Math.PI / 2, T1 = 4 * Math.PI;    // the stem stands at (0, CY)
/** The spiral: in from the porch heading west, one and three quarter turns round the stem, then out along the ground. */
const RUN = (() => {
  const N = 260, E = [0], w = (t) => 0.02 + smoothstep(0, 0.06, t) * (1 - 0.8 * smoothstep(0.85, 0.99, t));
  for (let i = 1; i <= N; i++) E.push(E[i - 1] + w((i - 0.5) / N));
  const pts = [[6, CAP_Y, CY + HR]];
  for (let i = 0; i <= N; i++) { const t = i / N, a = lerp(T0, T1, t); pts.push([HR * Math.cos(a), CAP_Y - (CAP_Y - 2.5) * E[i] / E[N], CY + HR * Math.sin(a)]); }
  pts.push(...spline([[HR, 2.5, CY], [HR, 2.15, -5], [HR - 2, 1.8, 12], [HR - 7, 1.55, 30], [HR - 14, 1.45, 44]], 2).slice(1));
  return resample(pts, 2);
})();
const LOW = RUN.filter((p) => p[1] < 12);
function nearLow(x, z) {
  let best = 1e9, y = 0;
  for (let i = 0; i + 1 < LOW.length; i++) {
    const a = LOW[i], b = LOW[i + 1], ex = b[0] - a[0], ez = b[2] - a[2]; if (Math.abs(a[0] - x) > 40 || Math.abs(a[2] - z) > 40) continue;
    const t = clamp01(((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1)), d = Math.hypot(x - a[0] - ex * t, z - a[2] - ez * t);
    if (d < best) { best = d; y = lerp(a[1], b[1], t); }
  }
  return { d: best, y };
}

// ------------------------------------------------------------------------------------------------ the ground
const LIFT = [-54, -20], VILLAGE = [-96, 30], PARK = [0, 108];
const PATHS = [[[0, 62], [0, 96], [-20, 84], [-60, 56], [-92, 34], [-86, -2], [-60, -20]], [[0, 96], [36, 118], [74, 96], [96, 46], [84, -8], [62, -46], [20, -74], [-30, -82], [-76, -52], [-86, -2]]];
function trackAt(x, z) {
  let best = 1e9;
  for (const L of PATHS) for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp01(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)); best = Math.min(best, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t)); }
  return best;
}
function height(x, z) {
  let h = 2.3 + 1.1 * Math.sin(x * 0.037 + 1) * Math.cos(z * 0.045) + 0.5 * Math.sin(x * 0.11 - z * 0.07) + 6 * smoothstep(0.58, 0.92, noise2(x / 55 + 3, z / 55 + 9));
  const q = nearLow(x, z); if (q.d < 17) h = lerp(h, Math.min(h, q.y - 0.45), 1 - smoothstep(8.5, 17, q.d));
  for (const [fx, fz, r, y] of [[PARK[0], PARK[1], 52, 1.2], [VILLAGE[0], VILLAGE[1], 30, 1.9], [LIFT[0], LIFT[1], 9, 2.0], [0, CY, 24, 1.8]]) h = lerp(h, y, 1 - smoothstep(r, r + 18, Math.hypot(x - fx, z - fz)));
  return h;
}
const colour = (x, y, z, ny) => {
  if (ny < 0.72) return 0x6a548f;
  const n = noise2(x / 21 + 5, z / 21 + 2), m = noise2(x / 6, z / 6 + 8);
  if (trackAt(x, z) < 2.8) return mixCol(0xb9a9da, 0xa18fc6, m);
  if (Math.hypot(x - PARK[0], z - PARK[1]) < 54) return mixCol(0x6b5a9c, 0x62518f, m);
  return n > 0.6 ? LOAM : n < 0.34 ? 0x3da393 : mixCol(MOSS, 0x2a7a7a, m);
};

// ------------------------------------------------------------------------------------------------ mushrooms
/** A surface of revolution with its own normals. profile: [[r, y], ...] from the bottom up or the outside in. down: it faces the ground. */
function turned(b, x, z, profile, seg, style, down = false, wob = 0) {
  const n = profile.length - 1;
  const N = profile.map((p, i) => { const a = profile[Math.max(0, i - 1)], c = profile[Math.min(n, i + 1)], dr = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dr, dy) || 1; let nr = dy / l, ny = -dr / l; if (down !== ny < 0 && Math.abs(ny) > 0.2) { nr = -nr; ny = -ny; } return [nr, ny]; });
  b.grid(seg, n, (u, v) => { const i = Math.round(v * n), a = u * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 + wob * Math.sin(a * 5 + i), r = profile[i][0] * k; return [x + c * r, profile[i][1], z + s * r, c * N[i][0], N[i][1], s * N[i][0]]; }, style, { closeU: true });
}
/** A mushroom taller than a house. Its stem can be walked into; its cap is up out of the way. */
function giant(b, x, g, z, h, R, cap, seed, lit = true) {
  const q = rng(seed * 7919 + 3), lean = (q() - 0.5) * h * 0.16, lz = (q() - 0.5) * h * 0.16, tx = x + lean, tz = z + lz, sr = 0.4 + R * 0.13;
  const stem = [[sr * 1.55, -0.6], [sr * 1.1, h * 0.12], [sr * 0.82, h * 0.6], [sr, h]];
  b.grid(9, 3, (u, v) => { const i = Math.round(v * 3), a = u * TAU, k = i / 3, c = Math.cos(a), s = Math.sin(a), r = stem[i][0]; return [x + lean * k * k + c * r, g + stem[i][1], z + lz * k * k + s * r, c, 0.05, s]; }, flat(STEM, { surf: SURF.NORIDE, mat: MAT.PLAIN }), { closeU: true });
  const top = g + h, kind = Math.floor(q() * 3);
  const P = kind === 0 ? [[R, top - 0.1], [R * 0.93, top + R * 0.26], [R * 0.66, top + R * 0.52], [R * 0.3, top + R * 0.66], [0.01, top + R * 0.7]]          // dome
    : kind === 1 ? [[R * 1.08, top - R * 0.2], [R * 0.72, top + R * 0.34], [R * 0.34, top + R * 0.86], [R * 0.12, top + R * 1.12], [0.01, top + R * 1.18]]        // pointed
      : [[R * 1.12, top + R * 0.3], [R * 0.95, top + R * 0.3], [R * 0.6, top + R * 0.12], [R * 0.26, top + R * 0.16], [0.01, top + R * 0.2]];                    // dished
  turned(b, tx, tz, P, 14, { c: cap, mat: MAT.PAINT, solid: false }, false, 0.02);
  turned(b, tx, tz, [[sr * 0.9, top + (kind === 2 ? -R * 0.05 : R * 0.05)], [P[0][0] * 0.985, P[0][1]]], 14, lit ? { c: GILL, mat: MAT.GLOW, solid: false, aux: 205 } : { c: GILL, mat: MAT.PLAIN, solid: false }, true);
  b.tube(Array.from({ length: 16 }, (_, i) => [tx + Math.cos(i / 16 * TAU) * P[0][0] * 1.005, P[0][1], tz + Math.sin(i / 16 * TAU) * P[0][0] * 1.005]), 0.07 + R * 0.014, glowing([PINKGLOW, TEAL, 0xfff0c8, BLUEGLOW][Math.floor(q() * 4)]), { closed: true, seg: 3 });
  for (let i = 0, spots = 4 + Math.floor(q() * 5); i < spots; i++) {
    const a = q() * TAU, k = 1 + Math.floor(q() * 2), r0 = P[k][0], y0 = P[k][1], s = R * (0.07 + q() * 0.07), c = Math.cos(a), s2 = Math.sin(a), px = tx + c * (r0 + 0.08), pz = tz + s2 * (r0 + 0.08);
    b.poly(Array.from({ length: 6 }, (_, j) => { const w = -j / 6 * TAU; return [px - s2 * Math.cos(w) * s - c * Math.sin(w) * s * 0.5, y0 + 0.05 + Math.sin(w) * s * 0.75, pz + c * Math.cos(w) * s - s2 * Math.sin(w) * s * 0.5]; }), glowing(q() < 0.5 ? TEAL : 0xfff0c8));
  }
  if (lit) b.glow({ p: [tx, top - 0.6, tz], c: [PINKGLOW, TEAL, AMBER, BLUEGLOW][Math.floor(q() * 4)], r: R * 0.85, pool: R * 3 });
}
/** A clutch of small glowing ones. */
function clutch(b, x, g, z, seed) {
  const q = rng(seed * 1231 + 11), c = [TEAL, PINKGLOW, BLUEGLOW, AMBER][Math.floor(q() * 4)];
  for (let i = 0; i < 3; i++) {
    const px = x + (q() - 0.5) * 1.5, pz = z + (q() - 0.5) * 1.5, h = 0.2 + q() * 0.75, r = 0.12 + h * 0.3;
    b.cyl(px, g - 0.1, pz, r * 0.28, g + h, r * 0.2, 4, { c: STEM, mat: MAT.PLAIN, solid: false, detail: true }, { cap: false });
    turned(b, px, pz, [[r, g + h], [r * 0.72, g + h + r * 0.5], [0.01, g + h + r * 0.75]], 6, { c, mat: MAT.GLOW, solid: false, detail: true, aux: 120 });
    b.poly(Array.from({ length: 6 }, (_, j) => [px + Math.cos(j / 6 * TAU) * r, g + h, pz + Math.sin(j / 6 * TAU) * r]), { c: GILL, mat: MAT.PLAIN, solid: false, detail: true });
  }
}
/** A springy toadstool, sunk to its chin: roll into it or drop on to it. h: how far the middle stands up. */
function bouncer(b, k, x, g, z, h, power, c) {
  turned(b, x, z, [[2.55, g + 0.02], [2.0, g + h * 0.56], [1.2, g + h * 0.86], [0.5, g + h * 0.98], [0.01, g + h]], 18, { c, mat: MAT.PAINT, surf: SURF.CONCRETE });
  b.tube(Array.from({ length: 22 }, (_, i) => [x + Math.cos(i / 22 * TAU) * 2.55, g + 0.07, z + Math.sin(i / 22 * TAU) * 2.55]), 0.11, glowing(0xfff0c8), { closed: true, seg: 4 });
  for (let i = 0; i < 7; i++) { const a = i * 2.39996, r = 0.25 + i * 0.2, y = g + h * (1.0 - 0.14 * (r / 1.45) ** 2) + 0.012; b.poly(Array.from({ length: 6 }, (_, j) => [x + Math.cos(a) * r + Math.cos(-j / 6 * TAU) * 0.2, y, z + Math.sin(a) * r + Math.sin(-j / 6 * TAU) * 0.2]), glowing(0xfff0c8)); }
  k.bounce({ p: [x, g + 0.7, z], r: 2.7, power });                               // (the throw comes just before the wheels touch it)
}
/** A sporeling's house: a stubby mushroom with a door and a lit window. */
function house(b, x, g, z, yaw, s, c, seed) {
  b.at(x, g, z, yaw, () => {
    b.cyl(0, -0.3, 0, 1.55 * s, 2.3 * s, 1.3 * s, 12, { c: STEM, mat: MAT.PLAIN, surf: SURF.NORIDE }, { cap: false });
    turned(b, 0, 0, [[2.7 * s, 2.15 * s], [2.35 * s, 3.1 * s], [1.4 * s, 3.85 * s], [0.01, 4.2 * s]], 14, { c, mat: MAT.PAINT, solid: false });
    turned(b, 0, 0, [[1.2 * s, 2.35 * s], [2.68 * s, 2.15 * s]], 14, { c: GILL, mat: MAT.PLAIN, solid: false }, true);
    const f = 1.57 * s, door = [[-0.5, 0], [-0.5, 1.0], [-0.3, 1.35], [0, 1.45], [0.3, 1.35], [0.5, 1.0], [0.5, 0]].map(([u, v]) => [u * s, v * s, f + 0.01]);
    b.poly(door.slice().reverse(), { c: 0x5d3b7a, mat: MAT.WOOD, solid: false });
    b.poly(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [0.95 * s + Math.cos(a) * 0.27 * s, 1.35 * s + Math.sin(a) * 0.27 * s, f * 0.82]; }), glowing(AMBER));
    b.glow({ p: [0, 1.6 * s, f + 0.5], c: AMBER, r: 1.2, pool: 7 });
    for (let i = 0; i < 5; i++) { const a = i * 1.4 + seed; turned(b, Math.cos(a) * 1.9 * s, Math.sin(a) * 1.9 * s, [[0.24, 3.16 * s], [0.01, 3.34 * s]], 6, glowing(0xfff0c8)); }
  });
}

/** The Great Stem: the trunk, the roof of gills, the dome, and the bowl on top of it all. */
function greatStem(b, fine) {
  const trunk = [[13, -1], [10.6, 4], [9.2, 30], [8.4, 54], [10, 67]];
  b.grid(fine ? 28 : 12, 4, (u, v) => { const i = Math.round(v * 4), a = u * TAU, c = Math.cos(a), s = Math.sin(a), r = trunk[i][0] * (1 + 0.035 * Math.sin(a * 9)); return [c * r, trunk[i][1], CY + s * r, c, 0.04, s]; }, { c: STEM, mat: MAT.PLAIN, surf: SURF.NORIDE }, { closeU: true });
  const dome = [[31.5, 63.6], [32.6, 66.5], [31.6, 70.4], [29.6, 72.9], [28, 74]], cap = { c: 0x8c38b8, mat: MAT.PAINT, surf: SURF.CONCRETE };
  turned(b, 0, CY, dome, fine ? 56 : 20, cap);
  turned(b, 0, CY, [[9.6, 66.8], [20, 64.4], [31.5, 63.6]], fine ? 40 : 16, { c: 0xe8b9dd, mat: MAT.PLAIN, surf: SURF.NORIDE }, true);
  if (!fine) { b.deck(circle(28, 20, 0, CY), [], 73.9, cap); return; }
  for (const [r, y, c] of [[32.7, 66.5, TEAL], [28.15, 74.02, PINKGLOW]]) b.tube(Array.from({ length: 56 }, (_, i) => [Math.cos(i / 56 * TAU) * r, y, CY + Math.sin(i / 56 * TAU) * r]), 0.16, glowing(c), { closed: true, seg: 4 });
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, y) => [c * r, y, CY + s * r]; b.leaf([at(10, 66.3), at(31, 63.5), at(24, 62.6), at(13, 64.4)], { c: 0xc57fc4, mat: MAT.PLAIN, solid: false }); }
  for (let i = 0; i < 30; i++) {                                                     // great glowing spots round the dome
    const a = i * 2.39996, k = 1 + i % 3, r0 = dome[k][0] + 0.12, y0 = dome[k][1], s = 0.8 + (i % 4) * 0.35, c = Math.cos(a), s2 = Math.sin(a);
    b.poly(Array.from({ length: 8 }, (_, j) => { const w = -j / 8 * TAU; return [c * (r0 - Math.sin(w) * s * 0.45) - s2 * Math.cos(w) * s, y0 + Math.sin(w) * s * 0.8, CY + s2 * (r0 - Math.sin(w) * s * 0.45) + c * Math.cos(w) * s]; }), glowing(i % 2 ? TEAL : 0xffe1f4));
  }
  // windows up the trunk: somebody lives in there
  for (let i = 0; i < 26; i++) {
    const a = i * 2.2, y = 7 + i * 2.05, r = (y < 30 ? lerp(10.6, 9.2, (y - 4) / 26) : lerp(9.2, 8.4, (y - 30) / 24)) * (1 + 0.035 * Math.sin(a * 9)) + 0.08, c = Math.cos(a), s = Math.sin(a);
    b.poly(Array.from({ length: 8 }, (_, j) => { const w = j / 8 * TAU, u = Math.cos(w) * 0.55, v = Math.sin(w) * 0.85; return [c * r + s * u, y + v, CY + s * r - c * u]; }), glowing(AMBER));
    if (i % 3 === 0) b.glow({ p: [c * (r + 0.8), y, CY + s * (r + 0.8)], c: AMBER, r: 1.6, pool: 6 });
  }
}

// ------------------------------------------------------------------------------------------------ the run
/** The run's own trough: a tall wall on the outside of the bend and only a low lip on the inside, so the Great Stem stays in sight. */
function trough(b, F) {
  const W = 3.5, R = 3, end = F[F.length - 1].s, tall = (s) => 2.2 - 1.2 * smoothstep(end - 40, end - 6, s), low = () => 0.75;
  const arc = (H, n) => { const th = Math.acos(1 - H / R); return Array.from({ length: n + 1 }, (_, i) => { const a = th * i / n; return [W + R * Math.sin(a), R * (1 - Math.cos(a))]; }); };
  b.sweep(F, (s) => [...arc(tall(s), 6).reverse(), ...arc(low(s), 3).map((p) => [-p[0], p[1]])], flat(FLOOR, { surf: SURF.WOOD }));
  for (const [sg, h, n, skirt] of [[1, tall, 6, 1.4], [-1, low, 3, 1.0]]) {                  // +1 is the left, the outside of the bend
    const lip = (s) => arc(h(s), n)[n];
    b.sweep(F, (s) => { const q = lip(s), a = [q[0] * sg, q[1]], c = [(q[0] + 0.6) * sg, q[1]]; return sg > 0 ? [c, a] : [a, c]; }, { c: RIM, mat: MAT.PAINT, surf: SURF.PAINT }, { smooth: false });
    b.sweep(F, (s) => { const q = lip(s), x = (q[0] + 0.6) * sg, a = [x, q[1]], c = [x, q[1] - skirt]; return sg > 0 ? [c, a] : [a, c]; }, { c: OUTER, mat: MAT.PLAIN, surf: SURF.NORIDE }, { smooth: false });
    b.coping(F.map((f) => { const q = lip(f.s); return [0, 1, 2].map((i) => f.p[i] + f.l[i] * q[0] * sg + f.u[i] * q[1]); }), F.map((f) => [-f.l[0] * sg, -f.l[2] * sg]), { c: 0xfff0c8 });
  }
  b.guide(F.filter((_, i) => i % 3 === 0 || i === F.length - 1).map((f) => f.p), { r: W + R, k: 0.9 });
}

function run(b, k, fine) {
  if (!fine) { b.tube(RUN.filter((p, i) => i % 7 === 0 || i === RUN.length - 1), 3.2, { c: FLOOR, mat: MAT.PLAIN, solid: false }, { seg: 4 }); return; }
  const F = frames(RUN);
  const bank = F.map((f, i) => { const a = F[Math.max(0, i - 4)], c = F[Math.min(F.length - 1, i + 4)]; return clamp(wrapPi(Math.atan2(c.t[0], c.t[2]) - Math.atan2(a.t[0], a.t[2])) / Math.max(1, c.s - a.s) * 700, -22, 22); });
  const B = frames(RUN, { bank: (s, i) => bank[i] });
  trough(b, B);
  // spores set in the outer wall, streaming past
  for (let i = 3; i < B.length - 3; i += 3) {
    const f = B[i], a = 0.55 + 0.35 * ((i * 7) % 5) / 5, x = 3.5 + 3 * Math.sin(a), y = 3 * (1 - Math.cos(a)), r = 0.14 + 0.1 * ((i * 3) % 4) / 4;
    const P = [0, 1, 2].map((q) => f.p[q] + f.l[q] * (x - Math.sin(a) * 0.025) + f.u[q] * (y + Math.cos(a) * 0.025)), m = [0, 1, 2].map((q) => f.l[q] * Math.cos(a) + f.u[q] * Math.sin(a));
    b.poly(Array.from({ length: 6 }, (_, j) => { const w = j / 6 * TAU; return [0, 1, 2].map((q) => P[q] + f.t[q] * Math.cos(w) * r + m[q] * Math.sin(w) * r); }), { c: [TEAL, 0xfff0c8, PINKGLOW][i % 3], mat: MAT.GLOW, solid: false, detail: true });
  }
  for (let i = 5; i < B.length - 4; i += 5) {                                // arrows of light in the floor, the way you are going
    const f = B[i], P = (l, t) => [0, 1, 2].map((q) => f.p[q] + f.l[q] * l + f.t[q] * t + f.u[q] * 0.018), st = { c: i % 10 === 5 ? TEAL : PINKGLOW, mat: MAT.GLOW, solid: false, aux: 150 };
    for (const s of [1, -1]) { const Q = [P(2.4 * s, 0), P(0, 1.7), P(0, 2.3), P(2.4 * s, 0.6)]; b.poly(s > 0 ? Q : Q.reverse(), st); }
  }
  for (let i = 10; i < B.length; i += 11) { const f = B[i]; if (f.p[1] > 5) b.glow({ p: [f.p[0], f.p[1] - 0.6, f.p[2]], c: i % 22 === 10 ? PINKGLOW : TEAL, r: 2.4, pool: 0 }); }
  // arms of mycelium reach out from the trunk and hold it up
  for (let i = 9; i < B.length; i += 17) {
    const f = B[i], x = f.p[0], y = f.p[1], z = f.p[2], a = Math.atan2(z - CY, x), c = Math.cos(a), s = Math.sin(a), R = Math.hypot(x, z - CY);
    if (Math.abs(R - HR) > 2) continue;
    if (y < 14) { b.cyl(x, k.ground(x, z) - 0.6, z, 1.1, y - 1.2, 0.6, 8, soft(STEM), { cap: false }); continue; }
    const y0 = y - 13, P = spline([[c * 8.8, y0, CY + s * 8.8], [c * 18, y0 + 3, CY + s * 18], [c * 29, y - 4.4, CY + s * 29], [c * HR, y - 1.5, CY + s * HR]], 4);
    b.tube(P, 0.75, soft(0xcdb9ef), { seg: 6 });
    turned(b, c * HR, CY + s * HR, [[0.8, y - 3.2], [3.3, y - 1.45], [3.0, y - 0.9]], 10, soft(CAPS[i % 5]), true);
  }
}

// ------------------------------------------------------------------------------------------------ the living
/** A sporeling: mostly hat. */
function sporeling() {
  const s = new Shape({ slot: 0 });
  for (const [x, part] of [[-0.11, PART.LEG_A], [0.11, PART.LEG_B]]) s.with({ part, c: 0x6a4a86 }, () => s.at(x, 0, 0.02, () => { s.cyl(0.04, 0.3, 0.07, 0.07, 6); s.at(0, 0.04, 0.05, () => s.ball(0.09, 0.05, 0.13, 6, 3)); }));
  s.with({ c: 0xf2e6d8 }, () => s.at(0, 0.5, 0, () => s.ball(0.24, 0.27, 0.21, 9, 5)));
  s.with({ c: 0x241a30, gloss: 0.9 }, () => { for (const x of [-0.085, 0.085]) s.at(x, 0.56, 0.2, () => s.ball(0.042, 0.058, 0.03, 6, 4)); });
  s.with({ c: 0xe98aa0 }, () => { for (const x of [-0.16, 0.16]) s.at(x, 0.49, 0.17, () => s.ball(0.038, 0.024, 0.02, 5, 3)); });
  s.with({ slot: 1, c: 0xffffff, gloss: 0.35 }, () => { s.at(0, 0.82, 0, () => s.ball(0.46, 0.25, 0.46, 12, 5)); });
  s.with({ c: 0xfff3d0, lamp: 6 }, () => { for (const [x, y, z] of [[0.2, 1.0, 0.18], [-0.25, 0.96, -0.1], [0.02, 1.06, -0.2], [-0.06, 0.98, 0.28]]) s.at(x, y, z, () => s.ball(0.065, 0.045, 0.065, 5, 3)); });
  s.with({ c: 0xf2e6d8 }, () => { for (const x of [-0.27, 0.27]) s.at(x, 0.46, 0.04, () => s.ball(0.05, 0.11, 0.05, 5, 4)); });
  return s;
}
/** An enormous snail, about five metres of it, in no hurry whatever. */
function snail() {
  const s = new Shape({ slot: 0, gloss: 0.55 }), skin = 0xbfe3c6;
  s.with({ c: skin }, () => {
    s.body([[-2.7, 0.12, 0.02, 0.2, 0.05], [-1.6, 0.75, 0.02, 0.62, 0.4], [0.3, 1.0, 0.02, 0.92, 0.6], [1.7, 0.82, 0.02, 1.1, 0.5], [2.5, 0.45, 0.02, 0.85, 0.3]], { r: 0.45 });
    s.with({ part: PART.HEAD }, () => {
      s.at(0, 1.2, 2.45, () => s.ball(0.62, 0.66, 0.7, 10, 6));
      for (const x of [-0.3, 0.3]) { s.at(x, 2.05, 2.75, { roll: -x * 0.6, pitch: 0.18 }, () => s.cyl(-0.55, 0.55, 0.1, 0.08, 6)); s.with({ c: 0xfaf7ee }, () => s.at(x * 1.55, 2.72, 2.87, () => s.ball(0.24, 0.24, 0.24, 8, 5))); s.with({ c: 0x1c1726, gloss: 0.95 }, () => s.at(x * 1.55, 2.73, 3.08, () => s.ball(0.12, 0.13, 0.08, 6, 4))); }
      s.with({ c: 0x5b2f4a }, () => s.at(0, 1.05, 3.1, () => s.ball(0.22, 0.05, 0.08, 6, 3)));
    });
  });
  s.with({ slot: 1, c: 0xffffff, gloss: 0.6 }, () => {
    s.at(0, 2.05, -0.45, () => s.ball(0.92, 1.45, 1.5, 14, 8));
  });
  s.with({ c: 0x3a2352, gloss: 0.4 }, () => {                                          // the coil, drawn on both sides of the shell
    for (const x of [-0.94, 0.94]) { let last = null; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * TAU * 2.1 + 1, r = 1.15 * (1 - t * 0.85), p = [x * (1 - 0.34 * (r / 1.15) ** 2), 2.05 + Math.sin(a) * r, -0.45 + Math.cos(a) * r]; if (last) s.rod(last, p, 0.07, 4); last = p; } }
  });
  s.with({ c: 0x8cf7e0, lamp: 6 }, () => { for (const [y, z] of [[3.42, -0.55], [3.15, -1.25], [3.2, 0.2]]) s.at(0, y, z, () => s.ball(0.16, 0.1, 0.16, 6, 3)); });
  return s;
}
const mote = () => { const s = new Shape({ c: 0xffffff, slot: 1, lamp: 6, part: PART.PULSE }); s.ball(0.11, 0.11, 0.11, 6, 4); return s; };

const SNAILS = [[92, 24, 20, 0x9a62d9], [66, -92, 19, 0xe78b3c], [-44, -112, 24, 0x3fbfae], [-112, -60, 17, 0xe0679f], [74, 138, 16, 0x5b86e8]];
let ORIGIN = null;                                                              // where the island stands, for the sneeze

export const SHROOM = definePlace({
  id: 'shroom', name: 'Sporehaven', sub: 'Round and round the big one', tag: 'Fungal', kind: 'island',
  look: ['#8e5bd6', '#2fbfae'], chaos: ['bounce'],
  chart(g, S, disc) {
    disc(S.x, S.z + CY, 40, '#f6d9c4'); disc(S.x, S.z + CY, 32, '#8c38b8'); disc(S.x, S.z + CY, 18, '#5a2580');
    for (const [x, z, r, c] of [[-96, 30, 13, '#f2a13a'], [96, -60, 17, '#2fbfae'], [-60, 100, 14, '#e25aa8'], [80, 100, 12, '#4f74e8'], [-20, -120, 16, '#2fbfae'], [130, 40, 11, '#e25aa8']]) { disc(S.x + x, S.z + z, r, c); disc(S.x + x, S.z + z, r * 0.3, '#f4ecff'); }
  },
  spawns: [
    { id: 'shroom-top', name: 'The Big Cap', desc: 'Spiral all the way down the Great Stem', p: [17, CAP_Y + 0.1, CY + HR], yaw: 270 },
    { id: 'shroom-village', name: 'Sporeling Village', desc: 'Small people, low doors, warm windows', p: [-70, 2.7, 56], yaw: 222 },
    { id: 'shroom-park', name: 'Mycelium Park', desc: 'Toadstool banks, glow rails and a hollow log', p: [-4, 1.4, 158], yaw: 180 },
  ],
  land: () => ({ height, blend: [18, 52], colour, sand: 0xd6c4ee, mat: MAT.GRASS, surf: SURF.BRICK }),
  far(b) { greatStem(b, false); run(b, null, false); },
  build(b, k) {
    ORIGIN = [k.x, k.z];
    const g = k.ground, W = (c) => ({ c, mat: MAT.PAINT, surf: SURF.PAINT }), wood = { c: 0x8d5f8f, mat: MAT.WOOD, surf: SURF.WOOD };
    greatStem(b, true); run(b, k, true);

    // ---- on top of the cap: a ring of deck round a great bowl
    const hole = circle(18, 44, 0, CY);
    b.deck(circle(28.05, 56, 0, CY), [hole], CAP_Y, { c: 0xb06fd6, mat: MAT.CONCRETE, surf: SURF.CONCRETE });
    b.bowl({ outline: hole, R: 4, depth: 4, lipY: CAP_Y, style: W(0xd7a6ee), floor: { c: 0xc58fe0 }, copingStyle: { c: 0xfff0c8 } });
    b.cyl(0, CAP_Y - 4.6, CY, 2.6, CAP_Y - 2.9, 0.3, 16, W(0x2fbfae));                                        // a bud in the middle to hop over
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = Math.cos(a) * 23, z = CY + Math.sin(a) * 23; b.poly(Array.from({ length: 6 }, (_, j) => [x + Math.cos(-j / 6 * TAU) * 0.8, CAP_Y + 0.012, z + Math.sin(-j / 6 * TAU) * 0.8]), glowing(i % 2 ? TEAL : PINKGLOW)); }
    // a rail round the edge, open where the porch is
    b.rail(Array.from({ length: 60 }, (_, i) => { const a = lerp(T0 + 0.66, T0 + TAU - 0.66, i / 59); return [Math.cos(a) * 27.5, CAP_Y + 0.75, CY + Math.sin(a) * 27.5]; }), { c: 0xfff0c8, r: 0.07, posts: 3.2, ground: CAP_Y });
    // the porch, out to where the run begins: a shelf of bracket fungus
    const porch = [[6, CY + 21.5], [22, CY + 16], [23.5, CY + 42], [18, CY + 47.6], [6, CY + 47.6]];
    b.prism(porch, CAP_Y - 1.5, CAP_Y, W(0xf2a9c8), { top: { c: 0xf6c9d8 }, bottom: { c: 0xc57fc4 } });
    turned(b, 12, CY + 34, [[1.5, CAP_Y - 11], [6, CAP_Y - 5], [11, CAP_Y - 1.5]], 16, { c: 0xc57fc4, mat: MAT.PLAIN, solid: false }, true);
    b.rail(resample([[22, CAP_Y + 0.7, CY + 17], [23.2, CAP_Y + 0.7, CY + 42], [17.8, CAP_Y + 0.7, CY + 47], [7, CAP_Y + 0.7, CY + 47]], 2), { c: 0xfff0c8, r: 0.07, posts: 3, ground: CAP_Y });
    b.at(21, CAP_Y, CY + 30, 0, () => { b.cyl(0, 0, 0, 0.14, 4.2, 0.1, 6, soft(STEM), { cap: false }); b.glow({ p: [0, 4.5, 0], c: AMBER, r: 2 }); turned(b, 0, 0, [[0.55, 4.2], [0.34, 4.55], [0.01, 4.68]], 8, glowing(AMBER)); post(b, 0.15, 2); });

    for (const x of [8.5, 13.5]) for (const s of [1, -1]) { const Q = [[x + 1.3, CAP_Y + 0.014, CY + HR + 2.2 * s], [x, CAP_Y + 0.014, CY + HR], [x + 0.8, CAP_Y + 0.014, CY + HR], [x + 2.1, CAP_Y + 0.014, CY + HR + 2.2 * s]]; b.poly(s > 0 ? Q : Q.reverse(), glowing(TEAL)); }
    for (let i = 0; i < 5; i++) clutch(b, [21, 21.6, 20, 8, 15][i], CAP_Y, CY + [22, 30, 44, 20, 19][i], 40 + i);

    // ---- the spore lift: a fat puffball at the foot of the west side
    const lg = g(LIFT[0], LIFT[1]);
    turned(b, LIFT[0], LIFT[1], [[3.8, lg - 0.2], [3.3, lg + 0.32], [2.1, lg + 0.6], [0.01, lg + 0.72]], 18, { c: 0xd9c2ff, mat: MAT.PAINT, surf: SURF.CONCRETE });
    for (let i = 0; i < 9; i++) { const a = i * 2.39996, r = 0.5 + i * 0.3; turned(b, LIFT[0] + Math.cos(a) * r, LIFT[1] + Math.sin(a) * r, [[0.32, lg + 0.74 - i * 0.04], [0.01, lg + 0.86 - i * 0.04]], 7, glowing(TEAL)); }
    b.tube(Array.from({ length: 24 }, (_, i) => [LIFT[0] + Math.cos(i / 24 * TAU) * 3.9, lg + 0.1, LIFT[1] + Math.sin(i / 24 * TAU) * 3.9]), 0.12, glowing(TEAL), { closed: true, seg: 4 });
    b.glow({ p: [LIFT[0], lg + 2.4, LIFT[1]], c: TEAL, r: 4, day: true, pool: 12 });

    // ---- bouncing caps, here and there
    const pads = [[-28, 84, 0.7, 16, 0xf2a13a], [30, 92, 0.85, 18, 0xe25aa8], [-40, 126, 0.6, 14, 0x4f74e8], [-70, 8, 0.75, 17, 0x2fbfae], [64, 30, 0.7, 15, 0xf2a13a], [2, -96, 0.85, 19, 0xe25aa8], [-58, -74, 0.7, 16, 0x4f74e8], [104, -12, 0.75, 17, 0x8e4bd1]];
    for (const [x, z, h, power, c] of pads) bouncer(b, k, x, g(x, z), z, h, power, c);
    cushion(k, pads.map((q) => [q[0], q[1], q[3]]));

    // ---- Mycelium Park
    // a toadstool that has been sat on: ride up its sides, grind the ring round the top
    { const x = -8, z = 92, y = g(x, z);
      turned(b, x, z, [[7, y - 0.1], [5.8, y + 0.42], [4.5, y + 1.05], [3.4, y + 1.35], [2.9, y + 1.4], [0.01, y + 1.4]], 28, W(0x9b59c9));
      for (let i = 0; i < 9; i++) { const a = i * 2.39996, r = 0.4 + i * 0.3; b.poly(Array.from({ length: 7 }, (_, j) => [x + Math.cos(a) * r + Math.cos(-j / 7 * TAU) * 0.35, y + 1.412, z + Math.sin(a) * r + Math.sin(-j / 7 * TAU) * 0.35]), glowing(0xfff0c8)); }
      b.coping(Array.from({ length: 36 }, (_, i) => [x + Math.cos(i / 36 * TAU) * 3.15, y + 1.39, z + Math.sin(i / 36 * TAU) * 3.15]), Array.from({ length: 36 }, (_, i) => [Math.cos(i / 36 * TAU), Math.sin(i / 36 * TAU)]), { closed: true, c: TEAL }); }
    // shelf fungi to grind along
    for (const [x, z, yaw, len, h, c] of [[12, 74, 0, 10, 0.45, 0xf2a13a], [16, 104, 320, 9, 0.55, 0xe78b3c], [-24, 106, 45, 11, 0.45, 0xf2c23a], [4, 128, 90, 8, 0.5, 0xf2a13a], [-38, 70, 70, 9, 0.4, 0xe78b3c]]) b.at(x, g(x, z) - 0.04, z, yaw, () => { b.ledge({ w: 1.3, h, len, style: W(c), trim: 0xfff0c8 }); for (let i = 0.8; i < len; i += 1.7) b.poly([[0.65, h - 0.06, i + 0.7], [1.25, h - 0.16, i], [0.65, h - 0.06, i - 0.7]], soft(shade(c, 1.12))); });
    // glowing threads of mycelium: rails
    for (const [pts, c] of [[[[-14, 0.6, 118], [-6, 0.75, 106], [6, 0.9, 100], [20, 0.7, 92], [26, 0.6, 78]], TEAL], [[[24, 0.55, 132], [10, 0.7, 138], [-8, 0.85, 136], [-22, 0.6, 126]], PINKGLOW], [[[-44, 0.6, 96], [-50, 0.9, 110], [-44, 0.6, 122]], BLUEGLOW]]) {
      const P = spline(pts.map(([x, h, z]) => [x, g(x, z) + h, z]), 1.6);
      b.rail(P, { draw: false }); b.tube(P.map((p) => [p[0], p[1] - 0.09, p[2]]), 0.09, glowing(c), { seg: 6 });
      for (let i = 2; i < P.length - 1; i += 5) b.cyl(P[i][0], g(P[i][0], P[i][2]) - 0.1, P[i][2], 0.09, P[i][1] - 0.1, 0.05, 5, soft(STEM), { cap: false });
      b.glow({ p: P[Math.floor(P.length / 2)], c, r: 2.5, pool: 9 });
    }
    // the Truffle Bowl, with banks up to it
    const tb = circle(8.4, 36, -6, 124), deck = g(-6, 124) + 2.3;
    b.deck([[-17, 113], [-17, 135], [5, 135], [5, 113]], [tb], deck, { c: 0x7a5b9e, mat: MAT.CONCRETE, surf: SURF.CONCRETE });
    b.bowl({ outline: tb, R: 2.3, depth: 2.15, lipY: deck, style: W(0xcfa4ea), floor: { c: 0xbd8fd8 }, copingStyle: { c: TEAL } });
    for (const [x, z, yaw] of [[-6, 109.4, 0], [-6, 138.6, 180], [-20.6, 124, 90], [8.6, 124, 270]]) b.at(x, deck - 2.3, z, yaw, () => b.bank({ w: 22, len: 3.6, h: 2.3, back: false, style: { c: 0x8a68b4, mat: MAT.CONCRETE } }));
    // the hollow log
    { const x = 46, P = resample([[x, 0, 70], [x, 0, 100]], 2).map(([px, , pz]) => [px, g(x, 85) + 0.06, pz]), F = frames(P), bark = 0x6b4368;
      b.pipe(F, 3.1, W(0xc49ac0), { a0: -84, a1: 84, shell: 0.45, shellStyle: { c: bark } });
      for (const z of [70, 100]) for (let i = -8; i <= 8; i++) { if (i === 8) continue; const a = i / 8 * 84 * Math.PI / 180, c = (i + 1) / 8 * 84 * Math.PI / 180, at = (t, r) => [x - Math.sin(t) * r, g(x, 85) + 0.06 + 3.1 - Math.cos(t) * r, z]; b.leaf([at(a, 3.1), at(c, 3.1), at(c, 3.55), at(a, 3.55)], soft(0xdcb8a8)); }
      for (let z = 73; z < 99; z += 6.5) { clutch(b, x - 3.4, g(x, 85) + 2.7, z, Math.floor(z)); clutch(b, x + 3.3, g(x, 85) + 2.2, z + 2.6, Math.floor(z) + 5); }
      b.glow({ p: [x, g(x, 85) + 2.6, 85], c: PINKGLOW, r: 2, pool: 10 }); }
    // a hop over a patch of little ones
    { const y = g(-2, 60); b.at(-2, y - 0.04, 55, 0, () => b.kicker({ w: 4, h: 1, angle: 25, style: wood }));
      for (let i = 0; i < 10; i++) clutch(b, -2 + (k.rand() - 0.5) * 2.4, y - 0.1, 60.4 + i * 0.55, 900 + i);
      const hop = { name: 'Shroom Hop', pts: 600, a: [-6, 0, 50, 2, 7, 60], b: [-10, 0, 63, 6, 6, 84] }; b.gap(hop); jumps(k, [hop]); }

    // ---- the village
    const houses = [[-108, 20, 80, 1.15, 0], [-104, 42, 130, 1.0, 1], [-90, 16, 20, 0.9, 2], [-92, 48, 190, 1.2, 3], [-116, 34, 100, 0.85, 4], [-78, 22, 330, 0.8, 1]];
    for (const [x, z, yaw, s, i] of houses) house(b, x, g(x, z), z, yaw, s, CAPS[i], i * 3 + 1);
    for (const [x, z] of [[-96, 30], [-84, 40], [-100, 8], [-74, 8], [-66, 40], [-44, 58], [-16, 76], [-24, -84], [64, 74]]) { const y = g(x, z); b.cyl(x, y - 0.1, z, 0.1, y + 2.5, 0.06, 5, soft(STEM), { cap: false }); turned(b, x, z, [[0.5, y + 2.4], [0.34, y + 2.8], [0.01, y + 2.95]], 8, glowing(AMBER)); turned(b, x, z, [[0.08, y + 2.35], [0.5, y + 2.4]], 8, glowing(0xfff0c8), true); b.glow({ p: [x, y + 2.3, z], c: AMBER, r: 1.4 }); b.at(x, y, z, () => post(b, 0.12, 2)); }
    { const y = g(-96, 30); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.at(-96 + Math.cos(a) * 3.4, y, 30 + Math.sin(a) * 3.4, -a * 180 / Math.PI, () => b.ledge({ w: 0.6, h: 0.4, len: 1.9, style: W(CAPS[i % 5]), trim: null })); } }

    // ---- the forest of giants, and glowing clutches underfoot
    const open = (x, z, m) => Math.hypot(x, z - CY) > 52 + m && Math.hypot(x - PARK[0], z - PARK[1]) > 52 + m && Math.hypot(x - VILLAGE[0], z - VILLAGE[1]) > 32 + m && Math.hypot(x - LIFT[0], z - LIFT[1]) > 9 + m && nearLow(x, z).d > 11 + m && trackAt(x, z) > 4 + m && SNAILS.every(([sx, sz, r]) => Math.abs(Math.hypot(x - sx, z - sz) - r) > 3.5 + m);
    const placed = [];
    for (const [x, y, z] of k.scatter(90, { inland: 22, keep: (x, y, z) => open(x, z, 2) })) {
      if (placed.length >= 34 || placed.some(([a, c, r]) => Math.hypot(x - a, z - c) < r + 7)) continue;
      const big = k.rand() < 0.3, h = big ? 17 + k.rand() * 15 : 6 + k.rand() * 8, R = big ? 6 + k.rand() * 4 : 2.6 + k.rand() * 2.6;
      placed.push([x, z, R]); giant(b, x, y, z, h, R, CAPS[Math.floor(k.rand() * 5)], Math.floor(k.rand() * 1e6), placed.length % 2 === 0);
    }
    for (const [x, z, h, R, c] of [[-42, 40, 16, 6.5, 0xe25aa8], [44, 52, 11, 4.6, 0x2fbfae], [-60, 152, 13, 5.4, 0xf2a13a], [40, 144, 9, 4, 0x4f74e8], [58, -30, 22, 8, 0xf2a13a], [-60, -52, 19, 7, 0x2fbfae]]) giant(b, x, g(x, z), z, h, R, c, Math.floor(x * 31 + z), true);
    for (const [x, y, z] of k.scatter(110, { inland: 14, keep: (x, y, z) => trackAt(x, z) > 3.4 && nearLow(x, z).d > 8.5 && Math.hypot(x, z - CY) > 14 && Math.hypot(x - PARK[0], z - PARK[1]) > 46 && Math.hypot(x - LIFT[0], z - LIFT[1]) > 6 })) clutch(b, x, y, z, Math.floor(k.rand() * 1e6));

    // ---- the snails' shining trails
    for (const [x, z, r, c] of SNAILS) { const n = Math.ceil(r * 3.4), P = (w) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU, rr = r + w + Math.sin(a * 7) * 0.12; return [x + Math.cos(a) * rr, g(x + Math.cos(a) * rr, z + Math.sin(a) * rr) + 0.045, z + Math.sin(a) * rr]; }), A = P(-0.95), B = P(0.95); for (let i = 0; i < n; i++) b.quad(A[i], A[i + 1], B[i + 1], B[i], { c: mixCol(c, 0xbffcec, 0.65), mat: MAT.GLOW, solid: false, aux: 200 }); }

    // ---- everybody who lives here
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); k.add(h.mesh); k.onDispose(() => h.dispose()); return h; };
    const folkHomes = []; for (let i = 0; i < 18; i++) { const a = i * 2.39996, r = 5 + (i % 6) * 3.4; folkHomes.push([VILLAGE[0] + Math.cos(a) * r, VILLAGE[1] + Math.sin(a) * r, CAPS[i % 5]]); }
    for (const [x, z, i] of [[-30, 98, 0], [-27, 100, 1], [14, 118, 2], [-4, -86, 3], [56, 84, 4], [-60, 2, 0], [13, CY + 24, 1], [-20, -4, 2]]) folkHomes.push([x, z, CAPS[i]]);
    const lings = herd(sporeling(), folkHomes.length + 1, { name: 'sporelings', hip: 0.3 });
    const snails = herd(snail(), SNAILS.length, { name: 'snails', neck: 1.6 });
    const motes = herd(mote(), 170, { name: 'motes' });
    const L = folkHomes.map(([x, z, c], i) => ({ hx: x, hz: z, x, z, yaw: i, c, hop: 0, y: x > 10 && x < 16 && z < CY + 30 ? CAP_Y : null }));
    const drift = Array.from({ length: 170 }, (_, i) => {
      const lift = i < 46, a = k.rand() * TAU, r = lift ? Math.sqrt(k.rand()) * 3.6 : 8 + Math.sqrt(k.rand()) * 130, x = lift ? LIFT[0] + Math.cos(a) * r : Math.cos(a) * r, z = lift ? LIFT[1] + Math.sin(a) * r : Math.sin(a) * r + 14;
      return { lift, x, z, y: lift ? k.rand() * 78 : g(x, z) + 0.6 + k.rand() * 6, p: k.rand() * TAU, s: 0.5 + k.rand() * 0.9, c: [TEAL, PINKGLOW, 0xfff0c8, BLUEGLOW][i % 4] };
    });
    const morel = herd(sporeling(), 2, { name: 'morel', hip: 0.3 });

    const granny = [-88, g(-88, 34), 34], pip = [15.5, CAP_Y, CY + 24];
    k.talk({ p: granny, name: 'Grandmother Morel', r: 3.4, lines: [
      'You want to go up? Sit on the puffball. It has been waiting for somebody all week.',
      'The Great Stem sneezes now and then. It is nothing personal. Hold your hat.',
      'We do not hurry here. Ask the snails. Actually, do not. It takes all afternoon.',
      'The spiral was not built. It grew. We think it wants to be ridden.',
      'Orange caps bounce. So do pink ones. So does my grandson, but leave him be.',
      'At night the whole forest lights up, so nobody has to go to bed. Nobody does.'] });
    k.talk({ p: pip, name: 'Pip', r: 4.5, lines: [
      'Keep your knees soft and lean with it. Or scream. Screaming also works.',
      'I rolled down once. I am still a bit round.',
      'Do not fall off the edge of the cap. Or do! You have got that parachute.',
      'There is a big bowl up here. Nobody knows who filled it in. Or emptied it.'] });

    k.secret('cap', [0, CAP_Y - 1.6, CY + 6]); k.secret('log', [46, g(46, 85) + 1.3, 85]); k.secret('high', [2, g(2, -96) + 6.5, -96]);

    // ---- the puffball's column of spores carries you up past the edge of the cap and sets you down on top
    let lifting = 0;
    k.onStep((dt, c) => {
      const sk = c.sk, x = sk.p[0] - k.x, z = sk.p[2] - k.z, y = sk.p[1];
      if (!lifting) {
        if (sk.mode !== 'bail' && !sk.foot?.horse && y < lg + 2.4 && y > lg - 1 && (x - LIFT[0]) ** 2 + (z - LIFT[1]) ** 2 < 7.3 && sk.fling(0, 7, 0)) { lifting = 1; sk.high = false; c.toast('Up you go.', 'skater'); c.sound('lift', {}); }
        return;
      }
      if (sk.mode !== 'air') { lifting = 0; sk.beam = null; return; }
      if (lifting === 1) { sk.beam = { x: k.x + LIFT[0], y: Math.min(CAP_Y + 6, y + 8.5), z: k.z + LIFT[1] }; if (y > CAP_Y + 4.6) lifting = 2; return; }
      const tx = k.x - 23, tz = k.z + CY, ty = CAP_Y + 2.4, dx = tx - sk.p[0], dy = ty - y, dz = tz - sk.p[2], d = Math.hypot(dx, dy, dz), step = Math.min(d, 6);
      if (d < 1.4) { sk.beam = null; sk.v[0] = 4; sk.v[1] = -1; sk.v[2] = 0; sk.f[0] = 1; sk.f[1] = 0; sk.f[2] = 0; sk.dir = 1; lifting = 0; sk.airT = 0.1; sk.y0 = sk.peak = y; for (let i = 0; i < 3; i++) sk.startP[i] = sk.p[i]; return; }   // (the ride up is not a record jump)
      sk.beam = { x: sk.p[0] + dx / d * step, y: y + dy / d * step, z: sk.p[2] + dz / d * step };
    });
    // snails are soft but they are very big: you bounce off
    const where = SNAILS.map(() => [0, -99, 0]);
    let sorry = 0;
    k.onStep((dt, c) => {
      const sk = c.sk; sorry -= dt; if (sk.mode === 'bail') return;
      for (const q of where) {
        const dx = sk.p[0] - k.x - q[0], dz = sk.p[2] - k.z - q[2], d2 = dx * dx + dz * dz; if (d2 > 14.4 || sk.p[1] > q[1] + 4.8 || sk.p[1] < q[1] - 1) continue;
        const d = Math.sqrt(d2) || 1, nx = dx / d, nz = dz / d, into = -(sk.v[0] * nx + sk.v[2] * nz);
        sk.p[0] += nx * (3.8 - d); sk.p[2] += nz * (3.8 - d); if (into > 0) { sk.v[0] += nx * (into + 3); sk.v[2] += nz * (into + 3); }
        if (sorry <= 0) { sorry = 4; c.toast('Boing. Pardon me, said the snail.', 'wave'); c.sound('boing', { speed: 6 }); }
      }
    });
    k.onLife((dt, t, c) => {
      const px = c.p[0] - k.x, pz = c.p[2] - k.z, py = c.p[1], d = Math.min(dt || 0.016, 0.05), v = c.sk ? c.sk.speed : 0;
      let n = 0;
      for (const [i, q] of L.entries()) {
        const gy = q.y ?? g(q.x, q.z), near = Math.hypot(px - q.x, pz - q.z), scare = near < 6 && v > 3 && Math.abs(py - gy) < 3;
        let tx = q.hx + Math.sin(t * 0.13 + i) * 3, tz = q.hz + Math.cos(t * 0.11 + i * 2) * 3, speed = 0.9;
        if (scare) { tx = q.x + (q.x - px) / (near || 1) * 5; tz = q.z + (q.z - pz) / (near || 1) * 5; speed = 5.4; q.hop = 0.5; }
        if (q.y !== null) { tx = q.hx; tz = q.hz; }
        const dx = tx - q.x, dz = tz - q.z, l = Math.hypot(dx, dz), go = Math.min(l, speed * d); if (l > 0.05) { q.x += dx / l * go; q.z += dz / l * go; q.yaw += wrapPi(Math.atan2(dx, dz) - q.yaw) * Math.min(1, d * 8); } else if (near < 12) q.yaw += wrapPi(Math.atan2(px - q.x, pz - q.z) - q.yaw) * Math.min(1, d * 4);
        q.hop = Math.max(0, q.hop - d);
        lings.set(n++, k.x + q.x, gy + Math.sin(q.hop * TAU) ** 2 * q.hop, k.z + q.z, q.yaw, { scale: 0.85 + (i % 4) * 0.12, rate: l > 0.2 ? speed * 5 : 1.5, phase: i, amp: l > 0.2 ? 1 : 0.1, tint: q.c });
      }
      lings.flush(n);
      SNAILS.forEach(([x, z, r, tint], i) => { const w = (i % 2 ? 1 : -1) * 0.55 / r, a = i * 1.9 + t * w, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r, y = g(sx, sz); where[i][0] = sx; where[i][1] = y; where[i][2] = sz; snails.set(i, k.x + sx, y, k.z + sz, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), { scale: 1.35 + (i % 3) * 0.12, rate: 1.1, phase: i, amp: 0.25, tint }); }); snails.flush(SNAILS.length);
      drift.forEach((q, i) => {
        const y = q.lift ? (q.y + t * (6 + q.s * 3)) % 80 + 1 : q.y + Math.sin(t * 0.5 + q.p) * 0.7, wob = q.lift ? 0.5 : 1.6;
        motes.set(i, k.x + q.x + Math.sin(t * 0.37 + q.p) * wob, y, k.z + q.z + Math.cos(t * 0.29 + q.p * 2) * wob, 0, { scale: q.s * (q.lift ? 1.4 : 1) * (0.75 + 0.45 * c.night), rate: 2 + q.s, phase: q.p, amp: 0.5, tint: q.c });
      });
      motes.flush(drift.length);
      morel.set(0, k.x + granny[0], granny[1], k.z + granny[2], Math.atan2(px - granny[0], pz - granny[2]), { scale: 2.1, rate: 1.2, amp: 0.1, tint: 0xf2a13a });
      morel.set(1, k.x + pip[0], pip[1], k.z + pip[2], Math.atan2(px - pip[0], pz - pip[2]), { scale: 1.05, rate: 2.4, amp: 0.2, tint: 0x2fbfae });
      morel.flush(2);
    });
  },
});

/** Thrown high by something here: come down gently enough to ride away. pads: [[x, z, power], ...]. */
function cushion(k, pads) {
  let soft = false;
  k.onStep((dt, c) => {
    const sk = c.sk;
    if (!(sk.mode === 'air' || sk.mode === 'foot' && sk.foot?.air > 0)) { soft = false; return; }
    if (!soft) soft = pads.some(([x, z, power]) => sk.v[1] > power * 0.6 && (sk.p[0] - k.x - x) ** 2 + (sk.p[2] - k.z - z) ** 2 < 36);
    if (soft && sk.v[1] < -11) sk.v[1] = -11;
  });
}

/** Named jumps. A streamed place's b.gap() does not reach the skater yet (stream.js), so take-off and landing are watched here. */
function jumps(k, list) {
  const inBox = (p, q) => p[0] - k.x > q[0] && p[1] > q[1] && p[2] - k.z > q[2] && p[0] - k.x < q[3] && p[1] < q[4] && p[2] - k.z < q[5], from = [0, 0, 0];
  let air = 0;
  k.onStep((dt, c) => {
    const sk = c.sk;
    if (sk.mode === 'air') { air = sk.airT; from[0] = sk.startP[0]; from[1] = sk.startP[1]; from[2] = sk.startP[2]; return; }
    if (air >= 0.35 && (sk.mode === 'ground' || sk.mode === 'grind')) for (const q of list) if (inBox(from, q.a) && inBox(sk.p, q.b) && !sk.gaps?.some((o) => o.name === q.name)) sk.emit('gap', { name: q.name, pts: q.pts });
    air = 0;
  });
}

// ------------------------------------------------------------------------------------------------ trouble of its own
defineChaos({
  id: 'sneeze', title: 'Spore Sneeze', sub: 'The Great Stem has a tickle', secs: 11, where: ['shroom'],
  update(c, dt) {
    const e = c.e, sk = c.sk; if (!ORIGIN) return;
    const sx = ORIGIN[0], sz = ORIGIN[1] + CY;
    const puff = (n, spread, size) => c.fx?.p?.burst?.('spark', [sk.p[0], sk.p[1] + 1.4, sk.p[2]], [0, 0.6, 0], n, { spread, up: 2, size, color: [0x5ff5da, 0xff9ad5, 0xfff0c8][Math.floor(c.rand() * 3)] });
    if (!e.step) { e.step = 1; c.toast('Ah...', 'wave'); }
    if (e.step === 1 && e.t > 1.3) { e.step = 2; c.toast('Ah... aaah...', 'wave'); }
    if (e.step === 2 && e.t > 2.8) {
      e.step = 3; c.toast('CHOOOO!', 'wave'); c.shake(0.9); c.sound('crash', { speed: 16 }); c.event({ type: 'boom', p: [sx, sk.p[1] + 8, sz], size: 1.2 });
      const dx = sk.p[0] - sx, dz = sk.p[2] - sz, d = Math.hypot(dx, dz) || 1;
      const shove = 11 * clamp((235 - d) / 80, 0, 1);                                                          // near the beach it blows you up, not out to sea
      if (d < 245 && sk.mode !== 'bail' && !sk.foot?.horse && sk.fling(sk.v[0] * 0.4 + dx / d * shove, 16, sk.v[2] * 0.4 + dz / d * shove)) sk.high = false;      // no parachute wanted: the spores see to the landing
      for (let i = 0; i < 4; i++) puff(26, 9, 0.45);
    }
    if (e.step === 3) { if (sk.mode === 'air' && sk.v[1] < -4.5) sk.v[1] = -4.5; e.next = (e.next || 0) - dt; if (e.next <= 0) { e.next = 0.22; puff(7, 5, 0.3); } }
  },
});
