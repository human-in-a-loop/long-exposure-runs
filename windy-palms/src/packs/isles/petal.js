// Petalfall: a blossom village under a steep green hill. From the five-roofed pagoda on top, a walled road switches back
// and forth all the way down to the koi pond, and on the other side the Dragon Rail drops the whole hill in one go.
// Down below: an arched bridge, a leap over the pond, a tea terrace with stairs, lanterns, cranes and endless petals.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person } from '../things.js';
import { frames, resample, shade, mixCol } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { shrub, rock } from '../../world/parks/hills/bits.js';
import { board } from '../../world/rail.js';
import { TAU, clamp, clamp01, lerp, smoothstep, noise2, rng } from '../../core/math.js';

const GY = 1, G0 = GY + 0.02, H = 46;                        // village ground, the paving on it, and the top of the hill
const SX = 0, SZ = -140, PR = 22;                            // the summit and the radius of its paved top
const RED = 0xc8383a, DKRED = 0x8e2a32, CREAM = 0xf6ead2, TILE_C = 0x3f5a78, TILE_W = 0x54748f, STONE = 0xb9b2a6, DARKWOOD = 0x5a3a2c, WOOD = 0xa9764a, GOLD = 0xf2c14a;
const PINKS = [0xffb3cf, 0xff94bd, 0xffd2e2, 0xf77aa8];
const stone = { c: STONE, mat: MAT.CONCRETE }, red = { c: RED, mat: MAT.PAINT }, wood = { c: WOOD, mat: MAT.WOOD, surf: SURF.WOOD };
const paint = (c) => ({ c, mat: MAT.PAINT, solid: false });
const lit = (c, aux = 90) => ({ c, mat: MAT.GLOW, solid: false, aux });

// ---------------------------------------------------------------- the road down the hill
/** The way down in plan, then given heights so that the straights are steeper than the bends. [x, y, z] every 1.5 m. */
const ROAD = (() => {
  const P = [];
  const line = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 0; i < n; i++) P.push({ x: lerp(x0, x1, i / n), z: lerp(z0, z1, i / n), w: 1, turn: 0 }); };
  const arc = (cx, cz, a0, a1, r = 14) => { const n = Math.ceil(Math.abs(a1 - a0) * r); for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n); P.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), w: 0.5, turn: a1 > a0 ? 1 : -1 }); } };
  const Q = Math.PI / 2;
  line(0, -119.5, 0, -118); arc(-14, -118, 0, Q); line(-14, -104, -52, -104); arc(-52, -90, -Q, -3 * Q); line(-52, -76, 52, -76); arc(52, -62, -Q, Q);
  line(52, -48, -36, -48); arc(-36, -34, -Q, -3 * Q); line(-36, -20, -14, -20); arc(-14, -6, -Q, 0); line(0, -6, 0, 12);
  P.push({ x: 0, z: 12, w: 1, turn: 0 });
  let W = 0; const L = P.length - 1;
  const acc = P.map((p, i) => { if (i) W += (p.w + P[i - 1].w) / 2 * Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) * (0.15 + 0.85 * smoothstep(0, 14, i) * smoothstep(0, 16, L - i)); return W; });
  P.forEach((p, i) => { p.y = H + 0.012 - (H + 0.012 - G0) * acc[i] / W; });
  // how much it banks: eased in and out of each bend
  P.forEach((p, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - 8); j <= Math.min(L, i + 8); j++) { t += P[j].turn; n++; } p.bank = -t / n * 17 * smoothstep(1, 16, i) * smoothstep(1, 16, L - i); });
  return P;
})();
const roadFrames = () => {
  const pts = resample(ROAD.map((p) => [p.x, p.y, p.z]), 1.5);
  let total = 0; const S = ROAD.map((p, i) => { if (i) total += Math.hypot(p.x - ROAD[i - 1].x, p.y - ROAD[i - 1].y, p.z - ROAD[i - 1].z); return total; });
  const bank = (s) => { let i = 0; while (i < S.length - 1 && S[i] < s) i++; return ROAD[i].bank; };
  return frames(pts, { bank });
};

// ---------------------------------------------------------------- the Dragon Rail: a great stair off the summit's west side
const DA = 32 * Math.PI / 180, DX = -22;                     // slope, and the x of its top edge
const STAIR = (() => {                                       // [distance west of DX, height] from the lip to the flat
  const P = [], R1 = 3, R2 = 20, y2 = G0 + R2 * (1 - Math.cos(DA)), z1 = R1 * Math.sin(DA), y1 = H - R1 * (1 - Math.cos(DA)), z2 = z1 + (y1 - y2) / Math.tan(DA);
  for (let i = 0; i <= 4; i++) { const t = DA * i / 4; P.push([R1 * Math.sin(t), H - R1 * (1 - Math.cos(t))]); }
  for (let i = 1; i <= 10; i++) P.push([lerp(z1, z2, i / 10), lerp(y1, y2, i / 10)]);
  for (let i = 5; i >= 0; i--) { const t = DA * i / 6; P.push([z2 + R2 * (Math.sin(DA) - Math.sin(t)), G0 + R2 * (1 - Math.cos(t))]); }
  return { pts: P, z1, y1, z2, y2, len: P.at(-1)[0] };
})();

// ---------------------------------------------------------------- the way home from the foot of the stair, with two banked bends
const WX = DX - STAIR.len;                                   // where the stair has flattened out
const curve = (cx, cz, r, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * r / 2); return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }); };
const BEND1 = [[WX + 0.5, SZ], [-112, SZ], ...curve(-126, -100, 40, -Math.PI / 2, -Math.PI), [-166, -90]];
const BEND2 = [[-166, -54], ...curve(-136, -40, 30, Math.PI, Math.PI / 2), [-126, -10]];
const LANES = [[[-166, -90], [-166, -54]], [[-126, -10], [-100, -8], [-72, 4], [-50, 22], [-30, 32]]];

// ---------------------------------------------------------------- the shape of the land
const CUTS = [...[...BEND1, ...BEND2, ...LANES.flat()].map(([x, z]) => [x, G0, z, 14]), ...resample([[WX - 6, 0, SZ], [-126, 0, SZ]], 4).map(([x, , z]) => [x, G0, z, 14]), ...ROAD.filter((_, i) => i % 3 === 0).map((p) => [p.x, p.y, p.z, 10.5]), ...Array.from({ length: 27 }, (_, i) => { const d = i / 26 * (STAIR.len + 4); let y = G0; for (let j = 1; j < STAIR.pts.length; j++) if (d <= STAIR.pts[j][0]) { const [a, ya] = STAIR.pts[j - 1], [c, yc] = STAIR.pts[j]; y = lerp(ya, yc, (d - a) / (c - a)); break; } return [DX - d, y, SZ, 7]; })];
/** The hill, cut into wherever the road or the great stair runs through it. */
function hill(x, z) {
  const d = Math.hypot(x - SX, (z - SZ) * (z < SZ ? 1.9 : 1));
  let h = GY + (H - 0.3 - GY) * (1 - smoothstep(PR + 2, 152, d));
  for (const [cx, cy, cz, r] of CUTS) { const dx = x - cx, dz = z - cz, q = dx * dx + dz * dz; if (q > 2500) continue; const cap = Math.max(GY, cy - 2) + Math.max(0, Math.sqrt(q) - r) * 0.75; if (cap < h) h = cap; }
  return h;
}
const nearRoad = (x, z, r) => CUTS.some(([cx, , cz]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r);

const POND = { x: 0, z: 62, rx: 30, rz: 12 };
const inPond = (x, z, k = 1) => ((x - POND.x) / (POND.rx * k)) ** 2 + ((z - POND.z) / (POND.rz * k)) ** 2 < 1;
/** Height of the arched bridge's back at z. */
const arch = (z) => { const u = z - POND.z; return Math.abs(u) >= 17 ? G0 : G0 + 1.3 * (1 + Math.cos(Math.PI * u / 17)); };

// ---------------------------------------------------------------- buildings and trees
/** A tiled roof that sweeps down and flicks up at the corners. hx, hz: half sizes of the eaves; tx, tz: of the top. */
function roof(b, y, hx, hz, tx, tz, rise, lift, c = TILE_C) {
  const U = 6, V = 4, at = (side, u, v) => {
    const ex = tx + (hx - tx) * v, ez = tz + (hz - tz) * v, yy = y + rise * Math.pow(1 - v, 1.8) + lift * v * v * Math.pow(Math.abs(u), 4);
    return side === 0 ? [u * ex, yy, ez] : side === 1 ? [ex, yy, -u * ez] : side === 2 ? [-u * ex, yy, -ez] : [-ex, yy, u * ez];
  };
  for (let s = 0; s < 4; s++) for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const u0 = -1 + 2 * i / U, u1 = -1 + 2 * (i + 1) / U, v0 = j / V, v1 = (j + 1) / V;
    const q = [at(s, u0, v1), at(s, u1, v1), at(s, u1, v0), at(s, u0, v0)];
    b.quad(...q, { c: i % 2 ? c : shade(c, 1.14), mat: MAT.PAINT });
    b.quad(q[3].map((n, k) => (k === 1 ? n - 0.14 : n)), q[2].map((n, k) => (k === 1 ? n - 0.14 : n)), q[1].map((n, k) => (k === 1 ? n - 0.14 : n)), q[0].map((n, k) => (k === 1 ? n - 0.14 : n)), paint(DKRED));
  }
  b.quad([-tx, y + rise, tz], [tx, y + rise, tz], [tx, y + rise, -tz], [-tx, y + rise, -tz], paint(shade(c, 0.8)));
  for (let s = 0; s < 4; s++) {
    b.tube(Array.from({ length: U + 1 }, (_, i) => at(s, -1 + 2 * i / U, 1)), 0.11, paint(GOLD), { seg: 4, caps: false });
    b.tube(Array.from({ length: V + 1 }, (_, j) => at(s, 1, j / V)), 0.17, paint(shade(c, 0.7)), { seg: 5, caps: false });
  }
}
function pagoda(b) {
  let y = 0;
  b.box(-8.6, -0.2, -8.6, 8.6, 0.45, 8.6, stone);
  y = 0.45;
  for (let i = 0; i < 5; i++) {
    const h = 6 - i * 0.82, tall = i ? 2.9 : 3.8;
    b.box(-h, y, -h, h, y + tall, h, { c: CREAM, mat: MAT.PAINT }, { faces: 'xXzZ' });
    for (const s of [-1, 1]) for (const t of [-1, -0.34, 0.34, 1]) { b.box(t * h - 0.17, y, s * h - 0.17, t * h + 0.17, y + tall, s * h + 0.17, red); b.box(s * h - 0.17, y, t * h - 0.17, s * h + 0.17, y + tall, t * h + 0.17, red); }
    b.box(-h - 0.2, y + tall - 0.45, -h - 0.2, h + 0.2, y + tall - 0.15, h + 0.2, { c: DKRED, mat: MAT.PAINT }, { faces: 'xXzZ' });
    // round windows that light up, and a dark doorway at the bottom
    for (const [dx, dz, yaw] of [[0, h + 0.03, 0], [h + 0.03, 0, 90], [0, -h - 0.03, 180], [-h - 0.03, 0, 270]]) b.at(dx, y + tall * 0.45, dz, yaw, () => {
      if (!i && yaw === 0) { b.box(-1.1, -tall * 0.45, -0.02, 1.1, 1.0, 0.03, paint(0x2a1a18), { faces: 'Z' }); return; }
      const r = i ? 0.62 : 0.8; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, a1 = (k + 1) / 10 * TAU; b.leaf([[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(a1) * r, Math.sin(a1) * r, 0]], lit(0xffd28a, 130)); }
      b.box(-r, -0.04, 0.01, r, 0.04, 0.05, paint(DKRED), { faces: 'Z' }); b.box(-0.04, -r, 0.01, 0.04, r, 0.05, paint(DKRED), { faces: 'Z' });
    });
    y += tall;
    const eave = h + 2.7 - i * 0.12, top = i < 4 ? h - 0.82 + 0.05 : 0.6;
    roof(b, y - 0.1, eave, eave, top, top, i < 4 ? 1.25 : 2.6, 0.95);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { b.tube([[s * eave * 0.99, y + 0.75, t * eave * 0.99], [s * eave * 0.99, y + 0.2, t * eave * 0.99]], 0.03, paint(DARKWOOD), { seg: 3, caps: false }); b.cyl(s * eave * 0.99, y - 0.2, t * eave * 0.99, 0.12, y + 0.2, 0.22, 7, lit(0xff7a4a, 60), { cap: true }); }
    y += i < 4 ? 1.1 : 2.5;
  }
  b.cyl(0, y - 0.2, 0, 0.22, y + 5, 0.09, 8, { c: GOLD, mat: MAT.METAL, solid: false }, { cap: false });
  for (let k = 0; k < 5; k++) b.cyl(0, y + 0.7 + k * 0.7, 0, 0.72 - k * 0.11, y + 0.86 + k * 0.7, 0.72 - k * 0.11, 10, { c: GOLD, mat: MAT.METAL, solid: false }, { cap: true });
  b.glow({ p: [0, y + 5.3, 0], c: 0xffd27a, r: 2.6, day: true, pool: 0 });
}
/** A village house facing +Z. */
function house(b, w, d, seed) {
  const R = rng(seed), hx = w / 2, hz = d / 2, wall = [CREAM, 0xefe0c4, 0xf7d9c8, 0xe3ecd8][seed % 4];
  b.box(-hx - 0.5, -0.4, -hz - 0.5, hx + 0.5, 0.25, hz + 1.3, stone);
  b.box(-hx, 0.25, -hz, hx, 3.2, hz, { c: wall, mat: MAT.PAINT }, { faces: 'xXzZ' });
  for (const x of [-hx, -hx / 3, hx / 3, hx]) b.box(x - 0.12, 0.25, hz - 0.05, x + 0.12, 3.2, hz + 0.1, paint(DARKWOOD), { faces: 'xXZ' });
  b.box(-hx - 0.1, 2.55, -hz - 0.1, hx + 0.1, 2.75, hz + 0.1, paint(DARKWOOD), { faces: 'xXzZ' });
  b.box(-0.75, 0.25, hz + 0.01, 0.75, 2.4, hz + 0.05, paint(0x3a2620), { faces: 'Z' });
  for (const s of [-1, 1]) {
    b.box(s * hx * 0.66 - 0.7, 1.0, hz + 0.01, s * hx * 0.66 + 0.7, 2.2, hz + 0.05, lit(0xffdca0, 150), { faces: 'Z' });
    for (const t of [-0.35, 0.35]) b.box(s * hx * 0.66 + t - 0.03, 1.0, hz + 0.05, s * hx * 0.66 + t + 0.03, 2.2, hz + 0.08, paint(DARKWOOD), { faces: 'Z' });
    b.box(s * hx * 0.66 - 0.7, 1.57, hz + 0.05, s * hx * 0.66 + 0.7, 1.63, hz + 0.08, paint(DARKWOOD), { faces: 'Z' });
  }
  roof(b, 3.15, hx + 1.3, hz + 1.3, hx * 0.55, 0.25, 2.1, 0.55, R() < 0.5 ? TILE_C : R() < 0.5 ? TILE_W : 0x7a4650);
}
function cherry(b, x, y, z, h, seed) {
  const R = rng(seed * 31 + 5), bend = [R() - 0.5, R() - 0.5];
  const trunk = { c: 0x6b463a, mat: MAT.WOOD, solid: false };
  const top = [x + bend[0] * h * 0.3, y + h * 0.55, z + bend[1] * h * 0.3];
  b.tube([[x, y - 0.3, z], [x + bend[0] * h * 0.06, y + h * 0.28, z + bend[1] * h * 0.06], top], h * 0.045, trunk, { seg: 5, caps: false });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + R(), far = i ? h * (0.18 + R() * 0.22) : 0, p = [top[0] + Math.cos(a) * far, top[1] + h * (0.02 + R() * 0.3) + (i ? 0 : h * 0.22), top[2] + Math.sin(a) * far];
    if (i && i % 2) b.tube([top, p], h * 0.018, trunk, { seg: 3, caps: false });
    b.at(p[0], p[1] - h * 0.07, p[2], R() * 360, () => shrub(b, { r: h * (0.2 + R() * 0.1), h: h * (0.16 + R() * 0.08), seed: seed + i, c: PINKS[(seed + i) % PINKS.length], base: true }));
  }
}
/** A paper lantern with its middle at (x, y, z). */
function lantern(b, x, y, z, r = 0.34, c = 0xff5a3c, glowing = true) {
  b.cyl(x, y - r * 1.05, z, r * 0.6, y, r, 8, lit(c, 70), { cap: false }); b.cyl(x, y, z, r, y + r * 1.05, r * 0.6, 8, lit(c, 70), { cap: false });
  b.cyl(x, y + r * 1.02, z, r * 0.62, y + r * 1.24, r * 0.62, 8, paint(0x2c1e1a), { cap: true }); b.cyl(x, y - r * 1.24, z, r * 0.62, y - r * 1.02, r * 0.62, 8, paint(0x2c1e1a), { cap: true });
  if (glowing) b.glow({ p: [x, y, z], c: 0xff8a4a, r: r * 3.4, pool: 0 });
}
/** Lanterns strung between two posts' tops. */
function strung(b, p, q, n) {
  const at = (t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t) - Math.sin(t * Math.PI) * 0.8, lerp(p[2], q[2], t)];
  b.tube(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.025, paint(0x2c1e1a), { seg: 3, caps: false });
  for (let i = 1; i <= n; i++) { const v = at(i / (n + 1)); lantern(b, v[0], v[1] - 0.42, v[2], 0.28, i % 3 === 0 ? 0xffb03c : 0xff5a3c, i % 2 === 1); }
}
/** A stone lantern standing by a path. */
function stoneLantern(b, x, y, z) {
  b.box(x - 0.42, y - 0.1, z - 0.42, x + 0.42, y + 0.22, z + 0.42, stone); b.cyl(x, y + 0.22, z, 0.18, y + 1.05, 0.15, 6, stone, { cap: false });
  b.box(x - 0.34, y + 1.05, z - 0.34, x + 0.34, y + 1.2, z + 0.34, stone); b.box(x - 0.22, y + 1.2, z - 0.22, x + 0.22, y + 1.58, z + 0.22, lit(0xffc46a, 110), { faces: 'xXzZ' });
  b.cyl(x, y + 1.58, z, 0.55, y + 1.95, 0.04, 4, stone, { cap: false }); b.glow({ p: [x, y + 1.4, z], c: 0xffb060, r: 1.1, pool: 5 });
}

// ---------------------------------------------------------------- creatures
function crane(standing) {
  const white = 0xf4f1ea, dark = 0x2a2630, s = new Shape({ gloss: 0.2, c: white });
  const Y = standing ? 1.05 : 0;                             // height of the body
  s.body([[-0.6, 0.12, Y - 0.1, Y + 0.12, 0.08], [-0.2, 0.26, Y - 0.2, Y + 0.22, 0.18], [0.3, 0.2, Y - 0.16, Y + 0.18, 0.14], [0.55, 0.08, Y - 0.05, Y + 0.1, 0.06]], { r: 0.1 });
  const head = standing ? [0, Y + 0.85, 0.72] : [0, 0.3, 1.27];
  s.with({ part: standing ? PART.HEAD : PART.BODY }, () => {
    if (standing) { s.rod([0, Y + 0.08, 0.45], [0, Y + 0.45, 0.72], 0.05); s.rod([0, Y + 0.45, 0.72], head, 0.042); } else s.rod([0, 0.05, 0.5], head, 0.045);
    s.at(head[0], head[1] + 0.02, head[2] + 0.04, () => s.ball(0.09, 0.09, 0.12, 8, 5));
    s.with({ c: 0xd8343c }, () => s.at(head[0], head[1] + 0.11, head[2] + 0.04, () => s.ball(0.05, 0.035, 0.07, 6, 4)));
    s.with({ c: 0xe0a030 }, () => s.rod([0, head[1], head[2] + 0.14], [0, head[1] - 0.05, head[2] + 0.46], 0.02));
  });
  if (standing) {
    for (const x of [-1, 1]) { s.with({ c: dark }, () => { s.rod([x * 0.1, Y - 0.1, 0], [x * 0.11, 0.52, -0.1], 0.024); s.rod([x * 0.11, 0.52, -0.1], [x * 0.11, 0, 0.02], 0.022); s.rod([x * 0.11, 0.02, 0.02], [x * 0.14, 0.02, 0.18], 0.016); }); s.leaf([[x * 0.2, Y + 0.14, 0.3], [x * 0.3, Y + 0.02, -0.1], [x * 0.16, Y + 0.12, -0.6]]); }
    s.with({ c: dark }, () => s.leaf([[0, Y + 0.16, -0.5], [0.14, Y - 0.12, -0.95], [-0.14, Y - 0.12, -0.95]]));
  } else {
    for (const side of [-1, 1]) {
      s.with({ part: PART.WING }, () => s.leaf([[side * 0.15, 0.1, 0.35], [side * 1.5, 0.14, 0.18], [side * 1.45, 0.14, -0.2], [side * 0.15, 0.1, -0.3]]));
      s.with({ part: PART.WING, c: dark }, () => s.leaf([[side * 1.5, 0.14, 0.18], [side * 2.15, 0.16, -0.12], [side * 1.45, 0.14, -0.2]]));
    }
    s.with({ c: dark }, () => { for (const x of [-0.08, 0.08]) s.rod([x, -0.08, -0.4], [x, -0.14, -1.35], 0.022); });
  }
  return s;
}
function koi() {
  const s = new Shape({ gloss: 0.7, c: 0xffffff });
  s.with({ part: PART.SWIM }, () => {
  s.with({ slot: 1 }, () => s.body([[-0.45, 0.07, -0.05, 0.05, 0.05], [-0.1, 0.2, -0.08, 0.1, 0.14], [0.3, 0.19, -0.08, 0.1, 0.13], [0.52, 0.08, -0.04, 0.05, 0.05]], { r: 0.07 }));
  s.with({ c: 0xfff6ea }, () => s.at(0, 0.09, 0.05, () => s.ball(0.13, 0.035, 0.2, 8, 4)));
  s.with({ slot: 1 }, () => { s.leaf([[0, 0, -0.42], [0.22, 0, -0.82], [0, 0, -0.68]]); s.leaf([[0, 0, -0.42], [0, 0, -0.68], [-0.22, 0, -0.82]]); for (const x of [-1, 1]) s.leaf([[x * 0.17, -0.02, 0.12], [x * 0.36, -0.04, -0.08], [x * 0.16, -0.02, -0.08]]); });
  s.with({ c: 0x17121c }, () => { for (const x of [-0.11, 0.11]) s.at(x, 0.07, 0.4, () => s.ball(0.03, 0.03, 0.03, 6, 4)); });
  });
  return s;
}
function petalShape() { const s = new Shape({ gloss: 0.25 }); s.with({ slot: 1 }, () => s.poly([[0, 0, 0.11], [0.075, 0, 0.02], [0.03, 0, -0.09], [-0.03, 0, -0.09], [-0.075, 0, 0.02]])); return s; }
function parasol() {
  const s = person({ pants: 0x3a3550, skin: 0xd6a37c, apron: 0xf0c8d4, hair: 0x241a18 });
  s.with({ c: DARKWOOD }, () => s.box(0.27, 0.95, 0.0, 0.31, 2.15, 0.04));
  s.with({ slot: 1 }, () => s.at(0.29, 2.02, 0.02, () => s.cyl(0, 0.34, 0.85, 0.03, 12, { caps: false })));
  return s;
}

export const PETALFALL = definePlace({
  id: 'petal', name: 'Petalfall', sub: 'Blossom all year. Nobody sweeps', tag: 'Rails and blossom', kind: 'island',
  look: ['#ffb7d0', '#d8567e'], chaos: ['duck', 'bounce'],
  chart(g, S, disc) {
    disc(S.x + SX, S.z + SZ, 62, '#7fae58'); disc(S.x + SX, S.z + SZ, 22, '#cfc8ba');
    g.strokeStyle = '#8a6a52'; g.lineWidth = 7; g.beginPath(); ROAD.forEach((p, i) => (i ? g.lineTo(S.x + p.x, S.z + p.z) : g.moveTo(S.x + p.x, S.z + p.z))); g.stroke();
    g.strokeStyle = '#c8383a'; g.beginPath(); g.moveTo(S.x + DX, S.z + SZ); g.lineTo(S.x + DX - STAIR.len, S.z + SZ); g.stroke();
    disc(S.x + POND.x, S.z + POND.z, 20, '#35b8c4');
    for (const [x, z] of [[-70, -10], [66, -96], [78, 6], [-84, 64], [62, 112], [-36, 120], [20, -180]]) disc(S.x + x, S.z + z, 11, '#ff9ec2');
    disc(S.x, S.z - 156, 9, '#c8383a');
  },
  spawns: [
    { id: 'petal-pagoda', name: 'Pagoda Peak', desc: 'The switchback road, five bends and all the way down', p: [0, H + 0.05, -127], yaw: 0 },
    { id: 'petal-dragon', name: 'The Dragon Rail', desc: 'The whole hill in one go. Steer on to the dragon and ollie', p: [-9, H + 0.05, -138.3], yaw: 270 },
    { id: 'petal-pond', name: 'Koi Pond', desc: 'The arched bridge, the leap over the water and the tea terrace', p: [0, GY + 0.05, 99], yaw: 180 },
  ],
  land: () => ({
    height: (x, z) => hill(x, z), blend: [8, 34],
    colour: (x, y, z, ny) => { const grass = mixCol(0x8cb95a, 0x6f9e4e, noise2(x / 23, z / 23)), fallen = smoothstep(0.56, 0.8, noise2(x / 11 + 7, z / 11 - 3)); return ny < 0.8 ? mixCol(0x9c9088, grass, smoothstep(0.62, 0.8, ny)) : mixCol(grass, 0xf2bccd, fallen * 0.85); },
    sand: 0xe9dcc0, mat: MAT.GRASS, surf: SURF.GRASS,
  }),
  far(b) {
    b.at(SX, H, SZ - 16, 0, () => { let y = 0; for (let i = 0; i < 5; i++) { const h = 6 - i * 0.82; b.box(-h, y, -h, h, y + 3.2, h, { c: CREAM, mat: MAT.PLAIN, solid: false }); b.at(0, 0, 0, 45, () => b.cyl(0, y + 3, 0, (h + 2.7) * 1.3, y + 4.6, (h - 0.6) * 1.4, 4, { c: TILE_C, mat: MAT.PLAIN, solid: false }, { cap: false })); y += 4.1; } });
    for (const [x, z] of [[-70, -10], [66, -96], [78, 6], [-84, 64], [62, 112], [-36, 120], [20, -180], [-50, -176]]) b.cyl(x, hill(x, z) + 2, z, 7, hill(x, z) + 7, 2, 5, { c: PINKS[1], mat: MAT.PLAIN, solid: false }, { cap: true });
  },
  build(b, k) {
    const g = k.ground;
    // ---------------------------------------------------------------- the summit
    const paving = { c: 0xcfc6b6, mat: MAT.CONCRETE };
    const deckRing = Array.from({ length: 56 }, (_, i) => { const a = -i / 56 * TAU; return [SX + Math.cos(a) * PR, SZ + Math.sin(a) * PR]; });
    b.deck(deckRing, [], H, paving);
    b.prism(deckRing, H - 5, H - 0.01, { c: 0x8d857a, mat: MAT.CONCRETE }, { top: false });
    // a low red fence round the edge, open to the south for the road and to the west for the rail
    for (let i = 0; i < 56; i++) {
      const a0 = i / 56 * TAU, a1 = (i + 1) / 56 * TAU, am = (a0 + a1) / 2, sx = Math.cos(am), sz = Math.sin(am);
      if ((sz > 0.86) || (sx < -0.93)) continue;
      const p = [SX + Math.cos(a0) * (PR - 0.35), SZ + Math.sin(a0) * (PR - 0.35)], q = [SX + Math.cos(a1) * (PR - 0.35), SZ + Math.sin(a1) * (PR - 0.35)];
      b.rail([[p[0], H + 0.62, p[1]], [q[0], H + 0.62, q[1]]], { c: RED, posts: 0 });
      b.cyl(p[0], H, p[1], 0.09, H + 0.7, 0.09, 6, red, { cap: true });
    }
    b.at(SX, H, SZ - 11, 0, () => pagoda(b));
    for (const [x, z] of [[-9, -1.4], [9, -1.4], [-13, 13], [13, 13], [-4.6, 19.5], [4.6, 19.5]]) stoneLantern(b, SX + x, H, SZ + z);
    for (const [x, z, h, s] of [[-16.5, -9, 6.5, 2], [16, -10, 7.5, 3], [17.5, 7, 5.5, 4], [-15, 10, 5, 9]]) cherry(b, SX + x, H, SZ + z, h, s);
    // the great drum: bang on it with your whole body
    const DRX = 13.5, DRZ = -138;
    b.cyl(DRX, H - 0.1, DRZ, 2.25, H + 0.12, 2.25, 20, { c: DARKWOOD, mat: MAT.WOOD }); b.cyl(DRX, H + 0.12, DRZ, 2.0, H + 0.26, 1.7, 20, { c: 0xf4e4c4, mat: MAT.PAINT });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.cyl(DRX + Math.cos(a) * 2.12, H + 0.1, DRZ + Math.sin(a) * 2.12, 0.09, H + 0.2, 0.07, 6, paint(GOLD), { cap: true }); }
    b.leaf([[DRX - 0.9, H + 0.265, DRZ], [DRX, H + 0.265, DRZ - 0.9], [DRX + 0.9, H + 0.265, DRZ], [DRX, H + 0.265, DRZ + 0.9]], paint(RED));
    k.bounce({ p: [DRX, H + 0.26, DRZ], r: 2.1, power: 22 });
    floatDown(k, [[DRX, H + 0.26, DRZ, 2.1, 2.5]]);
    // ---------------------------------------------------------------- the switchback road
    const F = roadFrames(), end = F.at(-1).s;
    const wallH = (s) => Math.max(0.02, 1.55 * smoothstep(2, 16, s) * (1 - smoothstep(end - 20, end - 4, s)));
    const skirt = (s) => { let i = 0; while (i < F.length - 1 && F[i].s < s) i++; const f = F[i], lx = f.p[0], lz = f.p[2]; return s > end - 8 ? 0 : clamp(f.p[1] + wallH(s) - Math.min(g(lx + f.l[0] * 6, lz + f.l[2] * 6), g(lx - f.l[0] * 6, lz - f.l[2] * 6), g(lx, lz)) + 0.6, 0.3, 16); };
    b.channel(F, { w: 7, R: 2.6, h: wallH, deck: 0.7, skirt, style: { c: 0xd8cfc0, mat: MAT.CONCRETE }, deckStyle: { c: RED, mat: MAT.PAINT }, wallStyle: { c: 0x9a9084, mat: MAT.CONCRETE }, guide: 1 });
    const at = (f, a, y) => [f.p[0] + f.l[0] * a + f.u[0] * y, f.p[1] + f.l[1] * a + f.u[1] * y, f.p[2] + f.l[2] * a + f.u[2] * y];
    // a red line down the middle, and paving stones across
    for (let i = 4; i + 1 < F.length - 2; i += 3) b.sweep(F.slice(i, i + 2), [[0.14, 0.018], [-0.14, 0.018]], paint(RED));
    for (let i = 8; i + 1 < F.length - 8; i += 7) b.sweep([F[i], { ...F[i], p: [0, 1, 2].map((q) => lerp(F[i].p[q], F[i + 1].p[q], 0.18)), s: F[i].s + 0.27 }], [[3.4, 0.012], [-3.4, 0.012]], paint(0xb5ab9c));
    // bamboo balustrades to grind along the straights, and lantern posts on the outside of the bends
    for (const side of [1, -1]) {
      let run = [];
      const flush = () => { if (run.length > 8) b.rail(run, { c: 0xd6a64a, posts: 3, ground: (x, z) => run.reduce((best, p) => ((p[0] - x) ** 2 + (p[2] - z) ** 2 < (best[0] - x) ** 2 + (best[2] - z) ** 2 ? p : best), run[0])[1] - 0.55 }); run = []; };
      for (let i = 0; i < F.length; i++) { const f = F[i]; if (f.s > 18 && f.s < end - 30 && Math.abs(f.l[1]) < 0.015) { const H0 = wallH(f.s), th = Math.acos(1 - Math.min(H0, 2.6) / 2.6); run.push(at(f, side * (3.5 + 2.6 * Math.sin(th) + 0.45), H0 + 0.55)); } else flush(); }
      flush();
    }
    for (let i = 14; i < F.length - 14; i += 11) {
      const f = F[i], bend = f.l[1]; if (Math.abs(bend) < 0.12) continue;
      const side = bend > 0 ? 1 : -1, p = at(f, side * 6.4, wallH(f.s));
      b.cyl(p[0], p[1] - 0.2, p[2], 0.08, p[1] + 2.2, 0.06, 6, paint(DARKWOOD), { cap: false }); lantern(b, p[0], p[1] + 2.35, p[2], 0.3);
    }
    // the blossom gate over the start of the road, and one at the bottom
    const gate = (x, y, z, w, text) => b.at(x, y, z, 0, () => {
      for (const s of [-1, 1]) { b.cyl(s * w / 2, -0.3, 0, 0.3, 5.4, 0.26, 10, red, { cap: true }); b.cyl(s * w / 2, -0.3, 0, 0.45, 0.35, 0.45, 10, stone); }
      b.box(-w / 2 - 0.5, 4.3, -0.16, w / 2 + 0.5, 4.65, 0.16, { ...red, solid: false });
      b.tube(Array.from({ length: 13 }, (_, i) => { const u = -1 + i / 6; return [u * (w / 2 + 1.6), 5.45 + 0.75 * u ** 4, 0]; }), 0.26, paint(0x2c1e1a), { seg: 6 });
      b.tube(Array.from({ length: 13 }, (_, i) => { const u = -1 + i / 6; return [u * (w / 2 + 1.3), 5.12 + 0.6 * u ** 4, 0]; }), 0.17, paint(RED), { seg: 5 });
      if (text) b.at(0, 3.35, 0, () => board(b, text, 0.085, GOLD));
    });
    gate(0, H, -121.5, 13, 'WHEE');
    gate(0, GY, 20, 15.6, '');
    // ---------------------------------------------------------------- the Dragon Rail
    b.at(DX, 0, SZ, 270, () => {
      const P = STAIR.pts, upper = P.slice(0, 15), lower = P.slice(14);
      b.profile(-4, 4, [[-1, H - 0.01], ...upper], { base: GY - 1, style: { c: STONE, mat: MAT.CONCRETE, surf: SURF.STAIRS, vis: false }, sideStyle: { c: 0x9a9084, mat: MAT.CONCRETE, vis: true }, ends: false });
      b.profile(-4, 4, lower, { base: GY - 1, style: { c: STONE, mat: MAT.CONCRETE }, sideStyle: { c: 0x9a9084, mat: MAT.CONCRETE }, ends: false });
      // the steps one sees, hung under the line one rides
      const n = Math.round((STAIR.y1 - STAIR.y2) / 0.32), rise = (STAIR.y1 - STAIR.y2) / n, run = rise / Math.tan(DA), lip = [[-1, H - 0.01], ...P.slice(0, 5)];
      for (let i = 0; i + 1 < lip.length; i++) b.quad([-4, lip[i + 1][1], lip[i + 1][0]], [4, lip[i + 1][1], lip[i + 1][0]], [4, lip[i][1], lip[i][0]], [-4, lip[i][1], lip[i][0]], { c: 0xc6beb0, mat: MAT.CONCRETE, solid: false });
      for (let i = 0; i < n; i++) {
        const y1 = STAIR.y1 - (i + 1) * rise, z = STAIR.z1 + i * run;
        b.quad([-4, y1, z + run], [4, y1, z + run], [4, y1, z], [-4, y1, z], { c: i % 2 ? STONE : 0xc6beb0, mat: MAT.CONCRETE, solid: false });
        b.quad([-4, y1, z], [4, y1, z], [4, y1 + rise, z], [-4, y1 + rise, z], paint(0x8d857a));
      }
      // cheek walls with red caps to grind
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? -4.6 : 4, x1 = x0 + 0.6, cap = P.map(([z, y]) => [z, y + 0.45]);
        b.profile(x0, x1, cap, { base: GY - 1, style: red, sideStyle: { c: 0x8d857a, mat: MAT.CONCRETE }, ends: true, grind: 'xX' });
      }
      // the dragon's back, down the middle: rail it
      const rail = [[-0.9, H + 0.62], ...P.map(([z, y]) => [z, y + 0.72]), [STAIR.len + 1.5, G0 + 0.72]].map(([z, y]) => [0, y, z]);
      b.tube(rail, 0.13, { c: RED, mat: MAT.METAL, solid: false }, { seg: 8 });
      b.edge(rail, { kind: 'rail' });
      for (let i = 1; i < P.length; i++) b.cyl(0, P[i][1] - 0.1, P[i][0], 0.07, P[i][1] + 0.62, 0.07, 6, paint(GOLD), { cap: false });
      for (let d = 4; d < STAIR.len - 2; d += 3.1) {               // fins along the back
        let i = 1; while (P[i][0] < d) i++;
        const [a, ya] = P[i - 1], [c, yc] = P[i], y = lerp(ya, yc, (d - a) / (c - a)) + 0.6;
        b.leaf([[0, y, d], [0, y - 0.45, d + 0.2], [0, y - 0.55, d - 0.55]], paint(GOLD));
      }
      // his head, keeping an eye on the top step, and his tail at the far end
      b.at(-2.9, H + 0.2, -1.2, 180, () => {
        const scale = paint(RED), horn = paint(GOLD);
        b.tube([[0, 0, -1.6], [0, 0.8, -1.2], [0, 1.6, -0.2], [0, 1.9, 0.8]], 0.55, { ...scale, solid: false }, { seg: 8 });
        b.box(-0.8, 1.55, 0.5, 0.8, 2.5, 1.9, scale); b.box(-0.62, 1.6, 1.9, 0.62, 2.1, 2.9, scale);
        b.box(-0.6, 1.25, 0.7, 0.6, 1.5, 2.6, paint(CREAM));
        for (const s of [-1, 1]) {
          b.box(s * 0.42 - 0.2, 2.5, 1.35, s * 0.42 + 0.2, 2.86, 1.75, paint(0xffffff)); b.box(s * 0.42 - 0.09, 2.58, 1.75, s * 0.42 + 0.09, 2.78, 1.79, paint(0x17121c), { faces: 'Z' });
          b.tube([[s * 0.5, 2.45, 0.8], [s * 0.95, 3.2, 0.4], [s * 1.0, 3.7, -0.3]], 0.11, horn, { seg: 5 });
          b.tube([[s * 0.6, 1.9, 2.7], [s * 1.4, 1.75, 2.9], [s * 1.75, 2.3, 2.5]], 0.05, horn, { seg: 4 });
        }
        for (let i = 0; i < 4; i++) b.leaf([[0, 2.45 - i * 0.02, 0.7 - i * 0.5], [0, 3.0 - i * 0.3, 0.35 - i * 0.55], [0, 2.1 - i * 0.35, 0.2 - i * 0.6]], horn);
      });
      b.tube([[0, G0 + 0.68, STAIR.len + 1.5], [0.5, G0 + 0.6, STAIR.len + 2.8], [1.8, G0 + 0.9, STAIR.len + 3.6], [2.9, G0 + 1.9, STAIR.len + 3.4]], 0.14, paint(RED), { seg: 6 });
    });
    lantern(b, DX + 1.5, H + 3.2, SZ - 5.4, 0.4); b.cyl(DX + 1.5, H, SZ - 5.4, 0.1, H + 2.75, 0.08, 6, paint(DARKWOOD), { cap: false });
    lantern(b, DX + 1.5, H + 3.2, SZ + 5.4, 0.4); b.cyl(DX + 1.5, H, SZ + 5.4, 0.1, H + 2.75, 0.08, 6, paint(DARKWOOD), { cap: false });
    // ---------------------------------------------------------------- the long way home: round two banked bends to the village
    const laneStyle = { c: 0xcabfae, mat: MAT.CONCRETE };
    for (const [pts, high] of [[BEND1, 2.3], [BEND2, 1.6]]) {
      const BF = frames(resample(pts.map(([x, z]) => [x, G0 + 0.004, z]), 1.6)), L = BF.at(-1).s;
      const h = (s) => Math.max(0.02, high * smoothstep(10, 30, s) * (1 - smoothstep(L - 22, L - 6, s)));
      b.channel(BF, { w: 8, R: 3.5, h, deck: 0.6, skirt: (s) => h(s) + 0.2, coping: false, style: laneStyle, deckStyle: { c: RED, mat: MAT.PAINT }, wallStyle: { c: 0x9a9084, mat: MAT.CONCRETE }, guide: 0 });
      b.guide(BF.filter((f, i) => i % 3 === 0 && f.s > 14).map((f) => f.p), { r: 7.5, k: 0.9 });
      for (let i = 3; i + 1 < BF.length - 2; i += 3) b.sweep(BF.slice(i, i + 2), [[0.14, 0.018], [-0.14, 0.018]], paint(RED));
    }
    for (const pts of LANES) {
      const lane = resample(pts.map(([x, z]) => [x, G0, z]), 3), LF = frames(lane);
      b.sweep(LF, [[4, 0.004], [-4, 0.004]], laneStyle);
      for (const s of [1, -1]) b.sweep(LF, s > 0 ? [[4.6, 0.012], [4, 0.012]] : [[-4, 0.012], [-4.6, 0.012]], paint(0xa7554e));
      b.guide(lane, { r: 5, k: 0.8 });
      for (let i = 4; i < lane.length - 3; i += 8) { const f = LF[i], x = f.p[0] + f.l[0] * 6.2, z = f.p[2] + f.l[2] * 6.2; stoneLantern(b, x, g(x, z), z); }
    }
    // ---------------------------------------------------------------- the village square
    const flags = { c: 0xcdc3b3, mat: MAT.CONCRETE };
    for (const [x0, z0, x1, z1] of [[-30, 12, 30, 48], [-30, 76, 30, 118], [-44, 26, -30, 98], [30, 26, 46, 98], [46, 22, 70, 30], [46, 94, 70, 102]]) b.quad([x0, G0, z1], [x1, G0, z1], [x1, G0, z0], [x0, G0, z0], flags);
    for (let x = -24; x <= 24; x += 8) for (let z = 16; z <= 112; z += 8) if (!inPond(x, z, 1.25) && Math.abs(x) > 3) b.leaf([[x - 0.7, G0 + 0.008, z], [x, G0 + 0.008, z - 0.7], [x + 0.7, G0 + 0.008, z], [x, G0 + 0.008, z + 0.7]], paint(0xb9aa97));
    // the pond
    const rim = Array.from({ length: 44 }, (_, i) => { const a = -i / 44 * TAU, w = 1 + 0.04 * Math.sin(a * 7); return [POND.x + Math.cos(a) * POND.rx * w, POND.z + Math.sin(a) * POND.rz * w]; });
    for (let i = 0; i < rim.length; i++) {
      const p = rim[i], q = rim[(i + 1) % rim.length], out = (v, o) => [POND.x + (v[0] - POND.x) * o, POND.z + (v[1] - POND.z) * o], po = out(p, 1.1), qo = out(q, 1.1);
      b.leaf([[POND.x, GY + 0.05, POND.z], [p[0], GY + 0.05, p[1]], [q[0], GY + 0.05, q[1]]], { c: 0x2c7f86, mat: MAT.ICING, solid: false });
      b.leaf([[p[0], GY + 0.055, p[1]], [q[0], GY + 0.055, q[1]], [qo[0], GY + 0.04, qo[1]], [po[0], GY + 0.04, po[1]]], paint(i % 2 ? 0x8d857a : 0xa49b8e));
    }
    const R = rng(404);
    for (let i = 0; i < 34; i++) {                             // lily pads, a few in flower
      const a = R() * TAU, d = 0.25 + Math.sqrt(R()) * 0.7, x = POND.x + Math.cos(a) * POND.rx * d, z = POND.z + Math.sin(a) * POND.rz * d, r = 0.4 + R() * 0.55;
      if (Math.abs(x) < 4) continue;
      b.leaf(Array.from({ length: 7 }, (_, j) => { const t = j / 8 * TAU + a; return [x + Math.cos(t) * r, GY + 0.062, z + Math.sin(t) * r]; }), { c: 0x4f8a3e, mat: MAT.LEAF, solid: false, aux: 20 });
      if (i % 4 === 0) b.at(x, GY + 0.02, z, i * 40, () => shrub(b, { r: 0.22, h: 0.24, seed: i, c: 0xffa6c8, base: true }));
    }
    // the arched bridge
    const pts = Array.from({ length: 33 }, (_, i) => { const z = POND.z - 17 + i / 32 * 34; return [z, arch(z)]; });
    b.profile(-3, 3, pts, { base: GY - 0.3, style: { c: 0xb8473c, mat: MAT.WOOD, surf: SURF.WOOD }, sideStyle: { c: 0x8f857a, mat: MAT.CONCRETE }, ends: false });
    for (const s of [-1, 1]) {
      const hand = pts.slice(2, -2).map(([z, y]) => [s * 2.85, y + 0.62, z]);
      b.tube(hand, 0.09, paint(RED), { seg: 7 }); b.edge(hand, { kind: 'rail' });
      for (let i = 2; i < pts.length - 2; i += 4) { b.cyl(s * 2.85, pts[i][1] - 0.05, pts[i][0], 0.08, pts[i][1] + 0.62, 0.08, 6, paint(RED), { cap: false }); b.cyl(s * 2.85, pts[i][1] + 0.66, pts[i][0], 0.12, pts[i][1] + 0.86, 0.02, 6, paint(GOLD), { cap: false }); }
      // the dark mouth of the arch, painted on each side
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, a1 = (i + 1) / 10 * Math.PI; b.leaf([[s * 3.02, GY, POND.z], [s * 3.02, GY + Math.sin(a) * 1.6, POND.z - Math.cos(a) * 6], [s * 3.02, GY + Math.sin(a1) * 1.6, POND.z - Math.cos(a1) * 6]], paint(0x2a3a44)); }
    }
    // the leap: a gust of petals, a kicker and the whole pond to clear
    const LX = -15;
    k.boost({ p: [LX, GY, 33], r: 3, yaw: 0, speed: 24 });
    for (let z = 28; z < 37; z += 2.6) for (const s of [-1, 1]) b.leaf([[LX, G0 + 0.012, z + 1.5], [LX + s * 2.4, G0 + 0.012, z], [LX + s * 2.4, G0 + 0.012, z + 0.7], [LX, G0 + 0.012, z + 2.2]], paint(PINKS[1]));
    b.at(LX, G0, 43.5, 0, () => b.kicker({ w: 5, h: 1, angle: 16, style: { c: RED, mat: MAT.PAINT }, sideStyle: { c: DKRED, mat: MAT.PAINT } }));
    const leap = { name: 'Koi Leap', pts: 1200, a: [LX - 5, 0, 40, LX + 5, 6, 55], b: [-34, 0, 70, 6, 8, 120] };
    b.gap(leap);
    // ledges, rails and a quarter at the far end
    for (const [x, z, len, yaw] of [[14, 26, 10, 0], [-24, 84, 10, 0], [20, 80, 9, 90], [-8, 108, 8, 90]]) b.at(x, GY, z, yaw, () => b.ledge({ w: 1.1, h: 0.45, len, style: { c: 0x8d6a52, mat: MAT.WOOD }, trim: GOLD }));
    b.rail([[10, G0 + 0.6, 82], [10, G0 + 0.6, 96]], { c: RED }); b.rail([[-20, G0 + 0.55, 18], [-20, G0 + 0.55, 38]], { c: RED });
    b.at(8, G0, 122, 0, () => b.quarter({ w: 20, R: 3, h: 2.6, deck: 2, style: wood, deckStyle: flags, sideStyle: { c: DARKWOOD, mat: MAT.WOOD } }));
    // ---------------------------------------------------------------- the tea terrace, with its stairs
    const TY = GY + 2.4;
    b.box(46, GY - 0.5, 36, 70, TY, 88, { c: 0xb59a78, mat: MAT.WOOD, surf: SURF.WOOD }, { grind: 'xX' });
    b.at(46, GY, 62, 270, () => b.stairs({ w: 9, n: 12, rise: 0.2, run: 0.36, rails: [-2.2, 2.2], hubba: true, style: stone, hubbaStyle: red }));
    b.at(58, GY - 0.02, 30, 0, () => b.bank({ w: 18, len: 6, h: 2.42, back: false, style: wood, sideStyle: { c: DARKWOOD, mat: MAT.WOOD } }));
    b.at(58, GY - 0.02, 94, 180, () => b.bank({ w: 18, len: 6, h: 2.42, back: false, style: wood, sideStyle: { c: DARKWOOD, mat: MAT.WOOD } }));
    b.at(62, TY, 47, 270, () => house(b, 9, 7, 6));
    for (const [x, z, len, yaw] of [[52, 72, 9, 0], [58, 82, 8, 90]]) b.at(x, TY, z, yaw, () => b.ledge({ w: 1.1, h: 0.45, len, style: { c: DARKWOOD, mat: MAT.WOOD }, trim: GOLD }));
    b.rail([[47.4, TY + 0.55, 40], [47.4, TY + 0.55, 54]], { c: RED });
    for (const z of [38, 56, 68, 86]) { b.cyl(68.5, TY, z, 0.1, TY + 3.4, 0.08, 6, paint(DARKWOOD), { cap: false }); lantern(b, 68.5, TY + 3.6, z, 0.36); }
    // ---------------------------------------------------------------- the houses, the lanterns and the trees
    const HOMES = [[-72, 32, 90, 10, 7], [-62, 46, 90, 8, 6], [-58, 72, 90, 11, 7], [-60, 100, 120, 9, 7], [-32, 128, 180, 10, 7], [36, 132, 200, 9, 6], [62, 114, 240, 9, 7], [70, 14, 290, 10, 7], [-52, -2, 60, 8, 6], [48, -2, 300, 9, 6]];
    HOMES.forEach(([x, z, yaw, w, d], i) => b.at(x, g(x, z), z, yaw, () => house(b, w, d, i + 1)));
    const post = (x, z) => { b.cyl(x, g(x, z) - 0.2, z, 0.12, g(x, z) + 5, 0.09, 7, paint(DARKWOOD), { cap: true }); return [x, g(x, z) + 4.9, z]; };
    for (const [z0, z1] of [[24, 24], [46, 46], [90, 90], [112, 112]]) strung(b, post(-31, z0), post(31, z1), 9);
    strung(b, post(-43, 56), post(-43, 92), 7); strung(b, post(-43, 38), post(-43, 56), 4);
    for (const [x, z] of [[-33, 62], [35, 52], [35, 72], [-12, 116], [24, 116], [-9, 17], [9, 17]]) stoneLantern(b, x, g(x, z), z);
    const open = (x, y, z) => !nearRoad(x, z, 15) && !(x > -48 && x < 76 && z > 8 && z < 134) && Math.hypot(x - SX, z - SZ) > PR + 5 && !HOMES.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 9);
    k.scatter(72, { inland: 16, keep: open }).forEach(([x, y, z], i) => cherry(b, x, y, z, 5 + (i * 7 % 5), i + 11));
    k.scatter(36, { inland: 14, keep: open }).forEach(([x, y, z], i) => b.at(x, y - 0.15, z, i * 61, () => rock(b, { r: 0.7 + (i % 4) * 0.35, seed: i + 40, c: 0xa39a90 })));
    for (const [x, z, h, s] of [[-38, 20, 6, 71], [42, 24, 7, 72], [-38, 108, 6.5, 73], [44, 104, 5.5, 74], [22, 44, 5, 75], [-30, 46, 4.5, 76], [30, 80, 6, 77]]) cherry(b, x, g(x, z), z, h, s);
    // bamboo down the east side
    const Q = rng(9001);
    for (let i = 0; i < 90; i++) {
      const x = 96 + Q() * 34, z = -30 + Q() * 90, y = g(x, z), h = 5 + Q() * 5, lx = (Q() - 0.5) * 0.8;
      b.tube([[x, y - 0.2, z], [x + lx * 0.4, y + h * 0.6, z], [x + lx, y + h, z]], 0.09, paint(i % 3 ? 0x7fa548 : 0x98b95a), { seg: 4, caps: false });
      for (let j = 0; j < 4; j++) { const t = 0.55 + j * 0.13, a = Q() * TAU, px = x + lx * t, py = y + h * t; b.leaf([[px, py, z], [px + Math.cos(a) * 0.9, py + 0.25, z + Math.sin(a) * 0.9], [px + Math.cos(a + 0.5) * 0.5, py + 0.05, z + Math.sin(a + 0.5) * 0.5]], { c: 0x6f9a3c, mat: MAT.LEAF, solid: false, aux: 20 }); }
    }
    // ---------------------------------------------------------------- Granny Persimmon and her tea cart
    b.at(17, GY, 102, 250, () => {
      b.box(-1.2, 0.45, -0.55, 1.2, 1.05, 0.55, { c: WOOD, mat: MAT.WOOD }); for (const x of [-0.9, 0.9]) for (const z of [-0.6, 0.6]) b.at(x, 0.42, z, () => b.tilt(90, 0, () => b.cyl(0, -0.06, 0, 0.42, 0.06, 0.42, 12, { c: DARKWOOD, mat: MAT.WOOD, solid: false })));
      for (const [x, z] of [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]]) b.box(x - 0.04, 1.05, z - 0.04, x + 0.04, 2.35, z + 0.04, paint(DARKWOOD));
      roof(b, 2.3, 1.75, 1.1, 0.7, 0.1, 0.55, 0.25, RED);
      for (const x of [-0.6, 0, 0.6]) b.cyl(x, 1.05, 0.1, 0.11, 1.24, 0.15, 8, paint(x ? CREAM : 0x3f6a8a), { cap: true });
    });
    const granny = new Herd(person({ apron: CREAM, pants: 0x4a3a5a, hair: 0xd8d4d0, skin: 0xc98e6a }), 1, { name: 'granny-persimmon', hip: 0.82 }); k.add(granny.mesh); k.onDispose(() => granny.dispose());
    k.talk({ p: [15.6, GY, 101.4], name: 'Granny Persimmon', r: 3.6, lines: [
      'The pagoda has five roofs. We built the fifth because nobody was counting.',
      'Ride the Dragon Rail all the way down and I will give you a rice cake. I have eaten the rice cake.',
      'The koi remember everything. Never borrow money from a koi.',
      'Petals fall all year here. We pay them to.',
      'My knees say rain. My knees also say they are not climbing that hill again.',
      'The cranes score your tricks. Very harsh birds. Nobody has ever had more than a six.',
      'The drum by the pagoda is for ceremonies. And for jumping on. Mostly jumping on.',
    ] });
    // ---------------------------------------------------------------- the golden doughnuts
    k.secret('drum', [DRX, H + 17.5, DRZ]);
    k.secret('bridge', [0, arch(POND.z) + 3.1, POND.z]);
    const mid = STAIR.pts[9];
    k.secret('dragon', [DX - mid[0], mid[1] + 2.9, SZ]);
    // ---------------------------------------------------------------- everything that moves
    const cranes = new Herd(crane(false), 7, { name: 'cranes', wing: 0.1, double: true }); k.add(cranes.mesh); k.onDispose(() => cranes.dispose());
    const waders = new Herd(crane(true), 4, { name: 'waders', neck: 0.45, double: true }); k.add(waders.mesh); k.onDispose(() => waders.dispose());
    const fish = new Herd(koi(), 22, { name: 'koi', tail: 0.2, wing: 0.5, double: true }); k.add(fish.mesh); k.onDispose(() => fish.dispose());
    const folk = new Herd(parasol(), 7, { name: 'villagers', hip: 0.82, double: true }); k.add(folk.mesh); k.onDispose(() => folk.dispose());
    const NP = 260, fall = new Herd(petalShape(), NP, { name: 'petals', double: true }); k.add(fall.mesh); k.onDispose(() => fall.dispose());
    const seeds = Array.from({ length: NP }, (_, i) => [R(), R(), R(), R()]);
    const STROLL = [[-22, 30, 5, 9, 0.11], [20, 34, 7, 8, -0.09], [-37, 62, 3, 24, 0.07], [0, 96, 18, 8, -0.08], [-14, 108, 9, 5, 0.12], [35, 56, 3, 22, -0.06], [-120, -40, 3, 30, 0.05]];
    const wrap = (v, m) => ((v % m) + m * 1.5) % m - m / 2;
    k.onLife((dt, t, c) => {
      let n = 0;
      for (let i = 0; i < 7; i++) {                             // a skein round the pagoda
        const a = t * 0.11 - i * 0.055, out = 46 + Math.abs(i - 3) * 2.2, x = SX + Math.cos(a) * out, z = SZ + 8 + Math.sin(a) * out;
        cranes.set(n++, k.x + x, H + 17 + Math.sin(t * 0.5 + i) * 0.8 + Math.abs(i - 3) * 0.4, k.z + z, Math.atan2(-Math.sin(a), Math.cos(a)), { phase: i * 0.9, rate: 3.4, amp: 0.8, roll: -0.12 });
      }
      cranes.flush(n);
      [[-20, 58, 1.1], [23, 67, -2.4], [-9, 68, 0.3], [17, 55, 2.6]].forEach(([x, z, yaw], i) => waders.set(i, k.x + x, GY - 0.12, k.z + z, yaw + Math.sin(t * 0.23 + x) * 0.3, { rate: 3, amp: 0.9, phase: i * 2 }));
      waders.flush(4);
      for (let i = 0; i < 22; i++) {
        const s = seeds[i], rx = 6 + s[0] * 17, rz = 3 + s[1] * 6.5, w = (0.1 + s[2] * 0.14) * (i % 2 ? 1 : -1), a = t * w + s[3] * TAU, side = i % 2 ? 1 : -1, x = POND.x + side * 14 + Math.cos(a) * Math.min(rx, 11), z = POND.z + Math.sin(a) * rz;
        fish.set(i, k.x + x, GY + 0.1, k.z + z, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w * rz / 11), { phase: s[3] * 7, rate: 5 + s[2] * 3, amp: 0.7, scale: 0.8 + s[1] * 0.7, tint: [0xff7a2a, 0xfff2e2, 0xe8453c, 0xffb02a, 0x2c2830][i % 5] });
      }
      fish.flush(22);
      STROLL.forEach(([cx, cz, rx, rz, w], i) => {
        const a = t * w + i * 2.1, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
        folk.set(i, k.x + x, g(x, z), k.z + z, Math.atan2(-Math.sin(a) * rx * w, Math.cos(a) * rz * w), { phase: i, rate: 4.2, amp: 0.6, tint: [0xd8456a, 0x3f7fb0, 0x6a4a9a, 0xe89a3c, 0x3d8a6a, 0xc8383a, 0x8a5aa8][i] });
      });
      folk.flush(STROLL.length);
      // petals drift on the wind round wherever the rider is
      for (let i = 0; i < NP; i++) {
        const s = seeds[i], x = c.p[0] + wrap(s[0] * 60 + t * (1.1 + s[3]) - c.p[0], 60), z = c.p[2] + wrap(s[1] * 60 + t * 0.5 + Math.sin(t * 0.7 + i) * 1.4 - c.p[2], 60), y = c.p[1] - 4 + wrap(s[2] * 18 - t * (0.55 + s[3] * 0.5) - c.p[1], 18) + 9;
        fall.set(i, x, y, z, t * (s[3] - 0.5) * 3 + i, { pitch: Math.sin(t * (1.4 + s[0]) + i) * 1.2, roll: Math.sin(t * (1.1 + s[1]) + i * 2) * 1.2, scale: 0.75 + s[2] * 0.6, tint: PINKS[i % PINKS.length] });
      }
      fall.flush(Math.hypot(c.p[0] - k.x, c.p[2] - k.z) < k.r + 30 ? NP : 0);
      granny.set(0, k.x + 17.9, GY, k.z + 102.8, -1.9 + Math.sin(t * 0.35) * 0.25, { rate: 2, amp: 0.2, tint: 0x8a4a7a }); granny.flush(1);
    });
    // the pond is shallow: it splashes and drags
    let wet = false;
    k.onStep((dt, c) => {
      const sk = c.sk, inside = sk.mode !== 'air' && sk.p[1] < GY + 0.25 && inPond(sk.p[0] - k.x, sk.p[2] - k.z) && Math.abs(sk.p[0] - k.x) > 3;
      if (inside && !wet) { c.sound?.('splash', { speed: sk.speed }); if (sk.speed > 4) c.toast?.('Splash! The koi are offended.'); }
      wet = inside;
      if (inside && sk.mode === 'ground' && Math.hypot(sk.v[0], sk.v[2]) > 3) { const f = Math.max(0, 1 - 1.5 * dt); sk.v[0] *= f; sk.v[2] *= f; }
    });
  },
});

/** After a bounce off one of these pads ([x, y, z, r, most], local) the rider floats down, so a big bounce never ends in a crash.
 *  most: the fastest they may still drift sideways, so that the pad throws them up, not off into the scenery. */
function floatDown(k, pads) {
  let floating = false;
  k.onStep((dt, c) => {
    const sk = c.sk;
    if (sk.mode !== 'air') { floating = false; return; }
    if (!floating) {
      const pad = sk.v[1] > 8 && pads.find(([x, y, z, r]) => Math.abs(sk.p[1] - y) < 2.5 && Math.hypot(sk.p[0] - k.x - x, sk.p[2] - k.z - z) < r + 1);
      const side = pad ? Math.hypot(sk.v[0], sk.v[2]) : 0;
      if (pad && pad[4] && side > pad[4]) { sk.v[0] *= pad[4] / side; sk.v[2] *= pad[4] / side; }
      floating = !!pad;
    } else if (sk.v[1] < -9) sk.v[1] = -9;
  });
}
