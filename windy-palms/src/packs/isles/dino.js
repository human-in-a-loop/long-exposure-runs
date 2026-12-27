// Chompwood: a jungle island of creatures nobody else has. The big drop is a fossil the size of a hill, lying on its back:
// you start at the tip of its tail, ride down the spine, through the ribcage and out of its jaws over a tar pit. At the
// bottom is a dig site with a nest bowl, and all round it things that stomp, chomp, glide and tower over you.
import { definePlace, defineChaos } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person, stall } from '../things.js';
import { frames, resample, spline, circle, shade, mixCol } from '../../world/kit.js';
import { rock } from '../../world/parks/hills/bits.js';
import { tree, post } from '../../world/props.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, clamp, clamp01, lerp, smoothstep, noise2, rng, wrapPi } from '../../core/math.js';

const BONE = 0xe6d9b4, BONE2 = 0xd3c197, BONE3 = 0xa78f66, TAR = 0x151019, DIRT = 0xa9805a, STONE = 0x9b9489, PLANK = 0xa9733f, TIMBER = 0x7d5432;
const LEAVES = [0x2f7a34, 0x479a3c, 0x66b04a, 0x27632f];
const SKIN = [0x5b9e6a, 0x4f8c9c, 0x8c6fb0, 0xc0834a, 0x6f9a3f];
const BON = { c: BONE, mat: MAT.PAINT, surf: SURF.PAINT }, DARK = { c: 0x2a2030, mat: MAT.PLAIN, surf: SURF.NORIDE, solid: false };

// ------------------------------------------------------------------------------------------------ the fossil's line
// Its spine, tail tip first: down off the hill, round the bend, through where the ribs are and out of the mouth.
const SPINE_POINTS = [
  [-96, 62, -176], [-88, 62, -167], [-77, 57, -155], [-62, 45, -140], [-44, 33, -125], [-23, 25.5, -112],
  [1, 20, -105], [24, 15.5, -99], [42, 11.5, -86], [54, 8.4, -65], [59, 6.4, -40], [58, 4.8, -13], [54, 3.6, 13], [50, 2.6, 36], [48, 2.2, 56]];
const SPINE = spline(SPINE_POINTS, 1.6);
/** Metres along the spine to each of its points, and in all. */
const AT = SPINE.reduce((a, p, i) => (i ? a.concat(a[i - 1] + Math.hypot(p[0] - SPINE[i - 1][0], p[1] - SPINE[i - 1][1], p[2] - SPINE[i - 1][2])) : [0]), []);
const LENGTH = AT[AT.length - 1];
/** The point s metres along, and the way it heads there: {p, yaw, pitch (positive is downhill, radians), i}. */
function spine(s) {
  let i = 1; while (i < SPINE.length - 1 && AT[i] < s) i++;
  const a = SPINE[i - 1], b = SPINE[i], t = clamp01((s - AT[i - 1]) / Math.max(1e-6, AT[i] - AT[i - 1])), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], yaw: Math.atan2(dx, dz), pitch: -Math.atan2(dy, Math.hypot(dx, dz)), i };
}
/** How wide the channel of the spine is, and how high its sides, s metres along. */
const width = (s) => 4.4 + 1.4 * smoothstep(20, 70, s) + 3 * smoothstep(70, 86, s) * (1 - smoothstep(100, 116, s)) + 0.4 * smoothstep(120, 170, s) - 0.8 * smoothstep(235, 262, s);
const rise = (s) => 1.15 + 0.9 * smoothstep(68, 86, s) * (1 - smoothstep(102, 118, s));
/** Nearest the spine comes to (x, z): metres away, and its height there. */
function nearSpine(x, z) {
  let best = 1e9, y = 0;
  if (x < -115 || x > 85 || z < -195 || z > 75) return { d: best, y };
  for (let i = 0; i + 1 < SPINE.length; i++) {
    const a = SPINE[i], b = SPINE[i + 1], ex = b[0] - a[0], ez = b[2] - a[2], t = clamp01(((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1)), d = Math.hypot(x - a[0] - ex * t, z - a[2] - ez * t);
    if (d < best) { best = d; y = lerp(a[1], b[1], t); }
  }
  return { d: best, y };
}

// ------------------------------------------------------------------------------------------------ the ground
const PEAK = [-100, -182];                                                   // the hill the tail tip rests on
const PARK = 0.6;                                                            // the level of the dig site
const PITS = [[48, 72, 12, 9], [-118, 58, 11, 8], [128, -16, 10, 12]];      // tar: x, z, half width, half depth
const PATHS = [                                                              // worn dirt tracks: the jungle's roads
  [[66, 118], [40, 140], [0, 134], [-40, 112], [-70, 96], [-96, 62], [-112, 20], [-108, -30], [-126, -76], [-118, -118], [-104, -150], [-98, -170]],
  [[66, 118], [96, 118], [132, 80], [140, 30], [116, -10], [96, -52], [70, -78]],
  [[0, 134], [6, 168], [46, 182], [96, 150]],
];
function trackAt(x, z) {
  let best = 1e9;
  for (const L of PATHS) for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp01(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)); best = Math.min(best, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t)); }
  return best;
}
/** Metres from the meadow's downhill line, which the scenery keeps clear of. */
const meadow = (x, z) => { const ex = 16, ez = 48, t = clamp01(((x + 66) * ex + (z - 64) * ez) / (ex * ex + ez * ez)); return Math.hypot(x + 66 - ex * t, z - 64 - ez * t); };
function height(x, z) {
  const base = 2.3 + 1.5 * Math.sin(x * 0.033 + 0.6) * Math.cos(z * 0.041) + 0.7 * Math.sin(x * 0.09 - z * 0.05) + 4 * smoothstep(0.55, 0.9, noise2(x / 62 + 7, z / 62 + 3));
  const t = clamp01((Math.hypot(x - PEAK[0], z - PEAK[1]) - 17) / 105), hill = 61 * (1 - t * t * (3 - 2 * t));
  let h = Math.max(base, hill + (noise2(x / 15, z / 15) - 0.5) * 3 * (1 - t) * smoothstep(0.02, 0.2, t));
  const q = nearSpine(x, z);                                                 // the gully the skeleton lies in
  if (q.d < 20) h = lerp(h, Math.min(h, q.y - 2.6), 1 - smoothstep(7, 20, q.d));
  return lerp(h, Math.min(h, PARK), 1 - smoothstep(46, 68, Math.hypot(x - 56, z - 100) * 0.94));
}
const colour = (x, y, z, ny) => {
  if (ny < 0.72) return 0x8a7a63;
  const n = noise2(x / 19 + 11, z / 19), m = noise2(x / 7, z / 7 + 4);
  if (trackAt(x, z) < 3.6) return mixCol(DIRT, 0x8c6844, m);
  if (Math.hypot(x - 56, z - 100) < 46) return mixCol(0xc8ae80, 0xb59a6c, m);       // the dig
  if (y > 46) return mixCol(0x86945a, 0x97855f, m);
  return n > 0.62 ? 0x3f7d34 : n < 0.36 ? 0x5c9c3c : mixCol(0x4b8a36, 0x6aa23e, m);
};

// ------------------------------------------------------------------------------------------------ bones and greenery
/** A round bar from point to point, thicker at one end than the other: ribs, limbs, roots. */
function taper(b, pts, r0, r1, style, seg = 7) {
  const F = frames(pts).map((f) => { if (Math.abs(f.t[1]) > 0.99) return { ...f, l: [1, 0, 0], u: [0, 0, f.t[1] > 0 ? -1 : 1] }; return f; }), n = F.length - 1;
  b.grid(seg, n, (u, v) => { const k = Math.round(v * n), f = F[k], r = lerp(r0, r1, k / Math.max(1, n)), a = u * TAU, c = Math.cos(a), s = Math.sin(a), nx = f.l[0] * c + f.u[0] * s, ny = f.l[1] * c + f.u[1] * s, nz = f.l[2] * c + f.u[2] * s; return [f.p[0] + nx * r, f.p[1] + ny * r, f.p[2] + nz * r, nx, ny, nz]; }, style, { closeU: true });
}
/** The knobbed end of a bone. */
function knob(b, p, r, style) { b.at(p[0], p[1], p[2], () => b.revolve([[0, -r], [r * 0.92, -r * 0.52], [r * 0.92, r * 0.52], [0, r]], 6, style, { side: 'out' })); }
/** A long bone with knobs, along straight runs. */
function bone(b, pts, r, style, ends = 1.6) { const P = resample(pts, 1.6); taper(b, P, r, r * 0.8, style, 6); knob(b, P[0], r * ends, style); knob(b, P[P.length - 1], r * ends * 0.9, style); }
/** A rosette of arching fronds. */
function fern(b, x, y, z, r, seed, c) {
  const q = rng(seed * 131 + 7), n = 7, st = { c, mat: MAT.LEAF, aux: 60, detail: r < 1.1 };
  for (let i = 0; i < n; i++) {
    const a = TAU * (i + q() * 0.4) / n, dx = Math.cos(a), dz = Math.sin(a), L = r * (0.8 + q() * 0.45), w = r * 0.2, up = 0.9 + q() * 0.5;
    const P = (t, s) => [x + dx * L * t - dz * w * s, y + L * up * t - L * up * 0.86 * t * t, z + dz * L * t + dx * w * s];
    const lit = shade(c, 0.9 + q() * 0.25);
    b.leaf([P(0, 0), P(0.34, 1), P(0.34, -1)], { ...st, c: shade(lit, 0.8) }); b.leaf([P(0.34, 1), P(0.74, 0.62), P(0.74, -0.62), P(0.34, -1)], { ...st, c: lit }); b.leaf([P(0.74, 0.62), P(1.04, 0), P(0.74, -0.62)], { ...st, c: shade(lit, 1.14) });
  }
}
function treeFern(b, x, y, z, h, seed, c) {
  const q = rng(seed * 17 + 1), lean = q() * 0.6 - 0.3, top = [x + lean, y + h, z + lean * 0.6];
  taper(b, resample([[x, y - 0.4, z], [x + lean * 0.3, y + h * 0.55, z + lean * 0.2], top], 1.3), 0.26, 0.14, { c: 0x6d4d33, mat: MAT.WOOD, solid: false, detail: true }, 5);
  b.at(x, y, z, () => post(b, 0.24, 2));
  fern(b, top[0], top[1], top[2], 2.6 + q(), seed + 3, c);
}
function egg(b, x, y, z, r, c, seed) {
  const q = rng(seed * 991 + 5), P = [[0, -0.05], [0.7, 0.14], [1.0, 0.7], [0.94, 1.35], [0.66, 1.92], [0.3, 2.24], [0, 2.32]].map(([a, b2]) => [a * r, b2 * r]);
  b.at(x, y, z, () => {
    b.revolve(P, 12, { c, mat: MAT.PAINT, surf: SURF.NORIDE }, { side: 'out' });
    for (let i = 0; i < 12; i++) { const a = q() * TAU, k = 1 + Math.floor(q() * 3), pr = P[k], rr = pr[0] - 0.035 * r, h = 0.065 * r; b.box(rr * Math.sin(a) - h, pr[1], rr * Math.cos(a) - h, rr * Math.sin(a) + h, pr[1] + 0.11 * r, rr * Math.cos(a) + h, { c: 0x8a6a4a, mat: MAT.PAINT, solid: false, detail: true }, { faces: 'xXYzZy' }); }
  });
}
/** A pool of tar in the flat: black, shiny, and very slow going. */
function tarPit(b, k, x, z, rx, rz, y) {
  const n = 28, O = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, w = 1 + 0.12 * Math.sin(a * 3 + x) + 0.06 * Math.sin(a * 7 + z); return [x + Math.cos(a) * rx * w, z + Math.sin(a) * rz * w]; });
  b.deck(O, [], y, { c: TAR, mat: MAT.PAINT, surf: SURF.SAND });
  for (let i = 0; i < n; i += 2) { const p = O[i]; b.at(p[0], y - 0.35, p[1], () => rock(b, { r: 0.55 + 0.25 * ((i * 7) % 5) / 5, seed: i + Math.floor(x), c: 0x4a3f3a, solid: false })); }
}

// ------------------------------------------------------------------------------------------------ the fossil
/** The skull, mouth open towards +Z. Call inside b.at() with the floor of the jaws at y = 0 and the back of the head at z = 0. */
function skull(b, fine) {
  const st = BON, hollow = { ...BON, solid: false }, thin = { ...BON, solid: false, detail: true }, ivory = { c: 0xfdf6dc, mat: MAT.PAINT, solid: false };
  // the hinges of the jaw, one each side of the way in
  for (const x of [-1, 1]) { b.box(x * 4.8, -2.4, 0.8, x * 6, 3.6, 5.2, st, { faces: 'xXzZ' }); knob(b, [x * 5.4, 0.7, 3], 1.9, hollow); knob(b, [x * 5.4, 3.7, 3], 1.35, hollow); }
  // the braincase: a dome outside, dark inside, with a crest down the middle that shows as you ride up to it
  const dome = (rx, ry, rz, cy, cz, st2, inward) => b.grid(18, 6, (u, v) => { const a = u * TAU, t = v * Math.PI / 2, sx = Math.cos(t) * Math.cos(a), sy = Math.sin(t), sz = Math.cos(t) * Math.sin(a), s = inward ? -1 : 1; return [sx * rx, cy + sy * ry, cz + sz * rz, s * sx / rx * 5, s * sy / ry * 5, s * sz / rz * 5]; }, st2, { closeU: true });
  dome(6.6, 5.2, 6.4, 4.3, 4.6, hollow, false); if (fine) dome(6.3, 4.9, 6.1, 4.3, 4.6, { ...DARK, c: 0x4a3a44 }, true);
  for (let i = 0; i < 5; i++) { const z = 1.6 + i * 1.5, y = 4.3 + 5.2 * Math.sqrt(Math.max(0.05, 1 - ((z - 4.6) / 6.4) ** 2)); taper(b, [[0, y - 0.4, z], [0, y + 1.1 - i * 0.08, z - 0.5], [0, y + 2.1 - i * 0.15, z - 1.4]], 0.62, 0.06, { ...hollow, c: BONE2 }, 5); }
  for (const x of [-1, 1]) taper(b, [[x * 5.2, 7, 2.6], [x * 8, 8.6, 1], [x * 9.2, 11.2, -1.2], [x * 8.6, 13.6, -2.2]], 1.15, 0.08, { ...hollow, c: BONE2 }, 6);      // the two great horns
  // the upper jaw, propped open: it narrows to a rounded nose
  const snout = (z) => { const t = clamp01((z - 8) / 10), k = z > 15.5 ? Math.sqrt(Math.max(0.06, 1 - ((z - 15.5) / 3.6) ** 2)) : 1, lo = lerp(5.3, 5.8, t); return { w: lerp(5.6, 3.6, t) * k, lo, hi: lo + lerp(3.3, 1.9, t) * k }; };
  b.grid(10, 9, (u, v) => { const z = lerp(7.6, 18.8, v), S = snout(z), a = Math.PI * u; return [-Math.cos(a) * S.w, S.lo + Math.sin(a) * (S.hi - S.lo), z]; }, hollow);
  b.grid(4, 9, (u, v) => { const z = lerp(7.6, 18.8, v), S = snout(z); return [lerp(S.w, -S.w, u), S.lo, z, 0, -1, 0]; }, { ...hollow, c: 0xc98a86 });
  { const S = snout(18.8); b.poly([[-S.w, S.lo, 18.8], [S.w, S.lo, 18.8], [S.w * 0.6, S.hi, 18.8], [-S.w * 0.6, S.hi, 18.8]], hollow); }
  // two great sockets looking down the way you are going, with brows over them
  for (const x of [-1, 1]) {
    const cx = x * 3.5, cy = 8.5, cz = 9.6, ring = (r, dz) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + dz - x * Math.cos(a) * r * 0.35]; });
    const disc = ring(1.45, 0.1); b.poly(disc, { ...DARK, c: 0x1c1420 }); b.tube(ring(1.62, 0.12), 0.46, hollow, { closed: true, seg: 6 });
    b.poly(ring(0.42, 0.22), { c: 0xffd75e, mat: MAT.GLOW, solid: false });
    taper(b, [[x * 0.9, 10.2, 9.8], [x * 3.4, 11.1, 10], [x * 5.6, 9.8, 8.4]], 0.62, 0.34, { ...hollow, c: BONE2 }, 6);
    // nostrils
    b.at(x * 1.15, snout(16.4).hi - 0.22, 16.4, () => b.cyl(0, 0, 0, 0.62, 0.22, 0.45, 8, { ...DARK }, {}));
    // two front fangs, and the rest of the row behind them
    taper(b, [[x * 2.5, 5.9, 16.8], [x * 2.6, 4.4, 17.2], [x * 2.35, 2.9, 16.9]], 0.6, 0.04, ivory, 6);
    for (let i = 0; i < 5; i++) { const z = 7.8 + i * 1.75, S = snout(z), len = 1.5 - (i % 2) * 0.55; b.cyl(x * (S.w - 0.4), S.lo - len, z + 0.4, 0.02, S.lo + 0.05, 0.4, 5, ivory, { cap: false }); }
  }
  // the lower jaw: a flat floor to ride out over, rounded underneath, with low rims and the teeth along them
  const jaw = (z) => (z < 7 ? 4.6 : lerp(4.6, 3.3, (z - 7) / 8.4));
  b.quad([-4.6, -0.04, 0], [-4.6, -0.04, 7], [4.6, -0.04, 7], [4.6, -0.04, 0], st); b.quad([-4.6, -0.04, 7], [-3.3, -0.04, 15.4], [3.3, -0.04, 15.4], [4.6, -0.04, 7], st);
  b.grid(8, 6, (u, v) => { const z = v * 15.4, a = Math.PI * u, w = jaw(z); return [Math.cos(a) * w, -0.05 - Math.sin(a) * 2.6, z]; }, { ...hollow, c: BONE2 });
  b.poly(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * 3.3, -0.05 - Math.sin(a) * 2.6, 15.4]; }), { ...hollow, c: BONE2 });
  for (const x of [-1, 1]) {
    taper(b, resample([[x * 4.9, 0.1, 1], [x * 4.2, 0.35, 8], [x * 3.1, 0.7, 15.6]], 1.9), 0.75, 0.5, hollow, 6);
    for (let i = 0; i < 5; i++) { const z = 3.8 + i * 2.5, tx = x * lerp(4.7, 3.2, (z - 1) / 14); b.cyl(tx, 0.3, z, 0.36, 1.7 - (i % 2) * 0.45, 0.03, 5, ivory, { cap: false }); }
    taper(b, [[x * 2.5, 0.2, 15], [x * 2.7, 1.6, 15.6], [x * 2.5, 2.9, 15.3]], 0.52, 0.04, ivory, 6);
  }
}
/** One vertebra, under the floor of the spine. Local frame: z along the way down, y up out of the track. */
function vertebra(b, w, drop, big) {
  const st = { ...BON, c: BONE2, solid: false }, side = w / 2 + 1.4;
  b.box(-w * 0.42, -1.55, -1.15, w * 0.42, -0.14, 1.15, st, { faces: 'xXyzZ' });
  for (const x of [-1, 1]) {                                                 // the side bones curl up past the lips of the run
    const tip = [x * (side + 2.7), 0.4 + 1.9 * big, -1.0];
    taper(b, [[x * w * 0.36, -0.95, 0], [x * (side + 1.6), -0.7, -0.15], [x * (side + 2.7), 0.25, -0.4], tip], 0.52 * big, 0.13 * big, { ...st, c: BONE }, 5);
    knob(b, [x * (side + 1.6), -0.7, -0.15], 0.5 * big, st);
  }
  if (drop > 0.4) { taper(b, [[0, -1.45, 0], [0, -1.6 - drop * 0.55, 0.5], [0, -1.8 - drop, 0.25]], 0.55 * big, 0.3 * big, st, 6); knob(b, [0, -1.8 - drop, 0.25], 0.46 * big, st); }
}
/** The fossil from end to end. fine: false for the little one seen from far off. */
function fossil(b, k, fine) {
  const path = SPINE, F = frames(path), ground = k.ground;
  // bank it into its bends
  const bend = F.map((f, i) => { const a = F[Math.max(0, i - 3)], c = F[Math.min(F.length - 1, i + 3)]; return clamp(wrapPi(Math.atan2(c.t[0], c.t[2]) - Math.atan2(a.t[0], a.t[2])) / Math.max(1, c.s - a.s) * 260, -9, 9); });
  const banked = frames(path, { bank: (s, i) => bend[i] });
  if (!fine) {
    taper(b, path.filter((p, i) => i % 5 === 0 || i === path.length - 1), 2.4, 3.2, { ...BON, solid: false }, 5);
    for (let s = 98; s < 196; s += 16) { const q = spine(s); b.at(q.p[0], q.p[1], q.p[2], q.yaw * 180 / Math.PI, () => { for (const x of [-1, 1]) taper(b, [[x * 4.5, -1, 0], [x * 7.5, 4, 0], [x * 5.2, 8.5, 0], [x * 1.4, 10.5, 0]], 0.9, 0.4, { ...BON, solid: false }, 4); }); }
    const e = spine(LENGTH); b.at(e.p[0], e.p[1], e.p[2], e.yaw * 180 / Math.PI, () => skull(b, false));
    return;
  }
  // the track itself: a smooth channel of old bone, with grindable lips
  b.channel(banked, { w: width, R: 2.4, h: rise, deck: 0.55, skirt: 0.7, style: BON, deckStyle: { c: BONE2 }, wallStyle: { c: BONE3 }, guide: 0.8 });
  // gristle between the bones, drawn across the floor
  for (let i = 3; i < banked.length - 6; i += 3) b.sweep(banked.slice(i, i + 2), (s) => { const w = width(s) / 2; return [[w - 0.05, 0.014], [-w + 0.05, 0.014]]; }, { c: BONE3, mat: MAT.PAINT, solid: false });
  // the vertebrae under it, and the timbers the diggers have put up to hold it
  for (let s = 7, n = 0; s < LENGTH - 6; s += 4.2, n++) {
    const q = spine(s), floor = q.p[1] - ground(q.p[0], q.p[2]), tail = smoothstep(10, 80, s), big = (0.72 + 0.28 * tail) * (1 - 0.3 * smoothstep(215, 262, s));
    b.at(q.p[0], q.p[1], q.p[2], q.yaw * 180 / Math.PI, () => b.tilt(q.pitch * 180 / Math.PI, 0, () => vertebra(b, width(s), clamp(floor - 2.2, 0, 2.6), big)));
    if (n % 4 === 2 && floor > 4.2) {
      const w = width(s) / 2 + 0.4;
      b.at(q.p[0], 0, q.p[2], q.yaw * 180 / Math.PI, () => {
        const top = q.p[1] - 1.45;
        for (const x of [-w, w]) { const g = ground(q.p[0] + x * Math.cos(q.yaw), q.p[2] - x * Math.sin(q.yaw)) - 0.6; if (top - g > 0.5) { b.box(x - 0.2, g, -0.2, x + 0.2, top, 0.2, { c: TIMBER, mat: MAT.WOOD, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.tube([[x, g + 0.6, 0], [-x, top - 0.5, 0]], 0.09, { c: PLANK, mat: MAT.WOOD, solid: false }, { seg: 4, caps: false }); } }
        b.box(-w - 0.3, top - 0.05, -0.25, w + 0.3, top + 0.25, 0.25, { c: PLANK, mat: MAT.WOOD, solid: false }, { faces: 'xXYzZy' });
      });
    }
  }
  // the ribs: it lies on its back, so they arch up over the track into a tunnel
  for (let s = 108, n = 0; s < 204; s += 6.4, n++) {
    const q = spine(s), W = width(s) / 2 + 1.4, H = 8.8 + 2 * Math.sin((s - 108) / 96 * Math.PI);
    b.at(q.p[0], q.p[1], q.p[2], q.yaw * 180 / Math.PI, () => {
      for (const x of [-1, 1]) {
        const P = Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [x * (lerp(W, 1.1 + (n % 3) * 0.35, t * t) + 3.4 * Math.sin(Math.PI * t)), -1.3 + (H + 1.3) * Math.sin(t * Math.PI / 2 * 1.03), -Math.sin(Math.PI * t) * 0.9]; });
        taper(b, P, 0.95, 0.24, { ...BON, c: n % 2 ? BONE : BONE2, solid: false }, 6);
        knob(b, P[0], 1.15, { ...BON, solid: false });
      }
    });
  }
  // four legs in the air: the shoulders and the hips
  for (const [s, len, lean] of [[92, 1, -1], [212, 0.86, 1]]) {
    const q = spine(s), w = width(s) / 2 + 0.8;
    b.at(q.p[0], q.p[1], q.p[2], q.yaw * 180 / Math.PI, () => {
      for (const x of [-1, 1]) {
        const hip = [x * w, -0.6, 0], knee = [x * (w + 5.5), 6.5 * len, lean * 2.6], foot = [x * (w + 4.4), 13.5 * len, -lean * 0.6];
        bone(b, [hip, knee], 0.85, { ...BON, solid: false }); bone(b, [knee, foot], 0.62, { ...BON, c: BONE2, solid: false });
        for (let j = -1; j <= 1; j++) bone(b, [foot, [foot[0] + j * 1.1 + x * 0.6, foot[1] + 1.8 - Math.abs(j) * 0.5, foot[2] + j * 0.5]], 0.2, { ...BON, solid: false }, 1.5);
        taper(b, [[x * w * 0.7, -0.7, 1.5], [x * (w + 2.2), 0.6, 0], [x * (w + 0.6), 2.6, -2.2]], 0.9, 0.35, { ...BON, c: BONE2, solid: false }, 6);
      }
    });
  }
  // the skull it all leads to
  const e = spine(LENGTH), yaw = e.yaw * 180 / Math.PI;
  b.at(e.p[0], e.p[1], e.p[2], yaw, () => { skull(b, true); b.at(0, 0, 9.2, () => b.kicker({ w: 5.4, h: 1.2, angle: 21, style: { c: 0xf6efd4, mat: MAT.PAINT, surf: SURF.PAINT }, sideStyle: { c: BONE3 } })); });
}

// ------------------------------------------------------------------------------------------------ the living
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A tapering body part along a bent line, for a Shape: necks, tails, horns. */
function limb(s, pts, radii, n = 8) {
  const R = pts.map((p, i) => { const t = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])); let u = cross(t, [1, 0, 0]); if (Math.hypot(...u) < 0.1) u = cross(t, [0, 1, 0]); u = unit(u); const v = cross(t, u); return Array.from({ length: n }, (_, k) => { const a = k / n * TAU, c = Math.cos(a), q = Math.sin(a); return [p[0] + (u[0] * c + v[0] * q) * radii[i], p[1] + (u[1] * c + v[1] * q) * radii[i], p[2] + (u[2] * c + v[2] * q) * radii[i]]; }); });
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; s.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]); }
  s.poly(R[R.length - 1]); s.poly(R[0].slice().reverse());
}
const eyes = (s, x, y, z, r) => { for (const sx of [-1, 1]) { s.with({ c: 0xfbf7ee, slot: 0 }, () => s.at(sx * x, y, z, () => s.ball(r, r, r, 7, 4))); s.with({ c: 0x191420, slot: 0, gloss: 0.9 }, () => s.at(sx * (x + r * 0.45), y + r * 0.1, z + r * 0.75, () => s.ball(r * 0.52, r * 0.52, r * 0.52, 6, 3))); } };
/** A Steepleneck: four tree trunks, a barrel and a neck that goes up and up. About 13 m tall. */
function steepleneck() {
  const s = new Shape({ slot: 1, gloss: 0.12 });
  s.body([[-3.4, 1.0, 4.8, 6.6, 0.6], [-2.0, 2.2, 3.9, 7.5, 1.3], [0.6, 2.45, 3.8, 7.9, 1.5], [2.7, 1.7, 4.5, 7.8, 1.0]], { r: 1.0 });
  s.with({ slot: 0, c: 0xe9d9a6 }, () => s.body([[-2.3, 1.7, 3.66, 4.8, 1.9], [0.6, 2.1, 3.56, 4.9, 2.3], [2.4, 1.3, 4.2, 5.2, 1.4]], { r: 0.6 }));
  for (const [x, z, part] of [[-1.55, 1.9, PART.LEG_A], [1.55, 1.9, PART.LEG_B], [-1.55, -1.9, PART.LEG_B], [1.55, -1.9, PART.LEG_A]]) s.with({ part }, () => s.at(x, 0, z, () => { limb(s, [[0, 0.05, 0.05], [0, 2.1, -0.1], [-x * 0.12, 4.9, 0]], [0.72, 0.66, 1.05]); s.with({ slot: 0, c: 0xf3e8c8 }, () => { for (let i = -1; i <= 1; i++) s.at(i * 0.36, 0.17, 0.66, () => s.ball(0.17, 0.17, 0.19, 5, 3)); }); }));
  s.with({ part: PART.HEAD }, () => {
    limb(s, [[0, 6.6, 2.1], [0, 8.2, 3.7], [0, 10.2, 4.5], [0, 12.2, 4.9], [0, 13.2, 5.7]], [1.25, 0.85, 0.62, 0.5, 0.46]);
    s.at(0, 13.4, 6.3, () => { s.ball(0.75, 0.62, 1.05, 10, 6); s.at(0, -0.22, 0.85, () => s.ball(0.5, 0.34, 0.66, 8, 4)); s.with({ slot: 0, c: 0x23182a }, () => { for (const x of [-0.19, 0.19]) s.at(x, -0.02, 1.34, () => s.ball(0.07, 0.07, 0.07, 5, 3)); }); limb(s, [[0, 0.4, -0.2], [0, 1.15, -0.55], [0, 1.55, -1.05]], [0.22, 0.14, 0.05], 6); });
    eyes(s, 0.6, 13.66, 6.6, 0.2);
  });
  s.with({ part: PART.TAIL }, () => limb(s, [[0, 5.9, -3.0], [0, 5.1, -5.2], [0, 3.8, -7.4], [0, 3.1, -9.6], [0, 3.3, -11]], [1.1, 0.75, 0.46, 0.24, 0.1]));
  s.with({ slot: 0, c: 0xf0c75a }, () => { for (const [x, y, z, r] of [[1.55, 7.3, 0.4, 0.5], [-1.2, 7.55, -1.2, 0.42], [1.1, 7.5, -1.8, 0.34], [-1.5, 7.4, 1.0, 0.36], [0, 7.95, 0.2, 0.45]]) s.at(x, y - 0.05, z, () => s.ball(r, r * 0.4, r, 7, 3)); });
  return s;
}
/** A Clonker: a walking upturned bath of knobs, with a club on the end. */
function clonker() {
  const s = new Shape({ slot: 1, gloss: 0.25 });
  s.body([[-2.0, 0.7, 0.75, 1.55, 0.4], [-1.2, 1.55, 0.62, 2.2, 0.9], [0.6, 1.65, 0.62, 2.3, 0.95], [1.7, 1.0, 0.7, 1.75, 0.6]], { r: 0.55 });
  s.with({ slot: 0, c: 0xf1e3b8 }, () => { for (let i = 0; i < 4; i++) for (const x of [-0.62, 0.62]) s.at(x, 2.16 - Math.abs(i - 1.5) * 0.11, -1.25 + i * 0.75, { roll: -x * 0.5 }, () => s.cyl(0, 0.52, 0.27, 0.01, 6)); for (const x of [-1.5, 1.5]) for (let i = 0; i < 4; i++) s.at(x, 1.38, -1.2 + i * 0.72, { roll: -x }, () => s.cyl(0, 0.4, 0.2, 0.01, 5)); });
  for (const [x, z, part] of [[-1.1, 0.95, PART.LEG_A], [1.1, 0.95, PART.LEG_B], [-1.1, -1.05, PART.LEG_B], [1.1, -1.05, PART.LEG_A]]) s.with({ part }, () => s.at(x, 0, z, () => limb(s, [[0, 0.04, 0.02], [0, 0.95, 0]], [0.42, 0.52])));
  s.with({ part: PART.HEAD }, () => s.at(0, 1.06, 2.2, () => { s.ball(0.66, 0.55, 0.72, 10, 5); s.with({ slot: 0, c: 0xf6ecd0 }, () => { limb(s, [[0, 0.24, 0.52], [0, 0.62, 0.86], [0, 1.02, 0.94]], [0.2, 0.11, 0.02], 6); for (const x of [-0.5, 0.5]) limb(s, [[x, 0.3, -0.1], [x * 1.45, 0.6, -0.42]], [0.15, 0.03], 5); }); eyes(s, 0.44, 0.16, 0.46, 0.13); }));
  s.with({ part: PART.TAIL }, () => { limb(s, [[0, 1.25, -1.85], [0, 1.0, -2.7], [0, 0.9, -3.4]], [0.5, 0.3, 0.2]); s.with({ slot: 0, c: 0xd9c49a }, () => s.at(0, 0.95, -3.75, () => { s.ball(0.55, 0.45, 0.55, 8, 5); for (const [x, y] of [[0.5, 0], [-0.5, 0], [0, 0.4]]) s.at(x, y, 0, () => s.ball(0.18, 0.18, 0.18, 5, 3)); })); });
  return s;
}
/** A Nibblet: mostly mouth, on two legs. Comes in packs. */
function nibblet() {
  const s = new Shape({ slot: 1, gloss: 0.3 });
  s.at(0, 0.6, -0.04, { pitch: -0.18 }, () => s.ball(0.23, 0.25, 0.36, 9, 5));
  s.with({ slot: 0, c: 0xf6e3a8 }, () => s.at(0, 0.54, 0.1, () => s.ball(0.17, 0.18, 0.24, 7, 4)));
  for (const [x, part] of [[-0.14, PART.LEG_A], [0.14, PART.LEG_B]]) s.with({ part }, () => { limb(s, [[x, 0.52, -0.04], [x * 1.1, 0.28, -0.14], [x, 0.04, 0]], [0.09, 0.05, 0.04], 5); s.with({ slot: 0, c: 0x3a2a30 }, () => s.at(x, 0.035, 0.09, () => s.ball(0.07, 0.035, 0.14, 5, 3))); });
  s.with({ part: PART.HEAD }, () => s.at(0, 0.95, 0.3, () => {
    s.ball(0.24, 0.2, 0.26, 10, 5); s.at(0, -0.02, 0.2, () => s.ball(0.17, 0.11, 0.2, 8, 4));
    s.with({ slot: 0, c: 0x6a1d2c }, () => s.at(0, -0.13, 0.16, () => s.ball(0.15, 0.05, 0.2, 7, 3)));
    s.at(0, -0.21, 0.13, { pitch: 0.34 }, () => s.ball(0.15, 0.06, 0.22, 8, 3));
    s.with({ slot: 0, c: 0xffffff }, () => { for (let i = 0; i < 4; i++) for (const x of [-0.1, 0.1]) s.at(x * (1 - i * 0.14), -0.09, 0.14 + i * 0.065, { pitch: Math.PI }, () => s.cyl(0, 0.07, 0.025, 0.001, 4)); });
    eyes(s, 0.12, 0.13, 0.08, 0.085);
    s.with({ slot: 0, c: 0xff8a3c }, () => { for (let i = 0; i < 3; i++) s.at(0, 0.2 - i * 0.015, -0.02 - i * 0.11, { pitch: -0.6 }, () => s.cyl(0, 0.13 - i * 0.02, 0.05, 0.001, 4)); });
  }));
  s.with({ part: PART.TAIL }, () => limb(s, [[0, 0.62, -0.32], [0, 0.66, -0.66], [0, 0.82, -0.98]], [0.15, 0.08, 0.02], 6));
  for (const x of [-0.2, 0.2]) limb(s, [[x, 0.66, 0.14], [x * 1.3, 0.55, 0.28]], [0.045, 0.03], 5);
  return s;
}
/** A Flapdoodle: a lizard that has taken up gliding. */
function flapdoodle() {
  const s = new Shape({ slot: 1, gloss: 0.35 });
  s.ball(0.24, 0.2, 0.66, 9, 5);
  s.at(0, 0.14, 0.72, () => { s.ball(0.2, 0.18, 0.24, 8, 4); s.with({ slot: 0, c: 0xf5b13d }, () => limb(s, [[0, -0.02, 0.14], [0, -0.08, 0.62], [0, -0.2, 1.0]], [0.12, 0.06, 0.01], 6)); s.with({ slot: 0, c: 0xd94c3a }, () => limb(s, [[0, 0.1, -0.05], [0, 0.34, -0.36], [0, 0.4, -0.72]], [0.09, 0.05, 0.01], 5)); eyes(s, 0.13, 0.08, 0.1, 0.075); });
  s.with({ part: PART.WING }, () => { for (const x of [-1, 1]) { s.leaf([[x * 0.18, 0.02, 0.42], [x * 1.35, 0.06, 0.36], [x * 1.2, 0.05, -0.2], [x * 0.18, 0.02, -0.34]]); s.with({ slot: 0, c: 0xf2d27a }, () => s.leaf([[x * 1.35, 0.06, 0.36], [x * 2.55, 0.08, -0.04], [x * 1.75, 0.05, -0.16], [x * 1.45, 0.05, -0.56], [x * 1.2, 0.05, -0.2]])); } });
  s.with({ part: PART.TAIL }, () => { limb(s, [[0, 0, -0.6], [0, 0.02, -1.25], [0, 0.04, -1.8]], [0.09, 0.05, 0.02], 5); s.with({ slot: 0, c: 0xd94c3a }, () => s.leaf([[0, 0.05, -1.72], [0.26, 0.05, -2.0], [0, 0.05, -2.34], [-0.26, 0.05, -2.0]])); });
  return s;
}
function bubble() { const s = new Shape({ c: 0x2c2236, gloss: 0.96, part: PART.PULSE }); s.at(0, 0.02, 0, () => s.ball(0.5, 0.34, 0.5, 9, 4)); return s; }

// Where the animals keep to: loops through the jungle, well off the run and the dig.
const NECKS = [[-134, 22, 30], [-168, -58, 28], [-66, 118, 26], [156, -48, 34], [152, 100, 30]];
const CLONKS = [[24, 40, 9], [112, 46, 13], [-18, 150, 14], [-84, -34, 11], [100, -34, 9], [44, 186, 11], [-112, 96, 10], [-30, 46, 14]];
const PACKS = [[-30, 40], [118, 70], [-8, 172], [-128, -22]];
const FLIERS = [[-92, -176, 34, 76], [-60, -130, 26, 58], [48, 66, 30, 24], [40, -90, 40, 34], [-20, 90, 46, 26]];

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
    if (air >= 0.35 && (sk.mode === 'ground' || sk.mode === 'grind')) for (const g of list) if (inBox(from, g.a) && inBox(sk.p, g.b) && !sk.gaps?.some((q) => q.name === g.name)) sk.emit('gap', { name: g.name, pts: g.pts });
    air = 0;
  });
}

export const DINO = definePlace({
  id: 'dino', name: 'Chompwood', sub: 'Mind the tail. Then ride down it', tag: 'Big bones', kind: 'island',
  look: ['#5ea23c', '#2f6b2f'], chaos: ['moon'], labelAbove: 520,
  chart(g, S, disc) {
    for (const [x, z, rx, rz] of PITS) disc(S.x + x, S.z + z, (rx + rz) * 0.6, '#221a2a');
    g.strokeStyle = '#efe6c8'; g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); SPINE.filter((p, i) => i % 6 === 0).forEach((p, i) => (i ? g.lineTo(S.x + p[0], S.z + p[2]) : g.moveTo(S.x + p[0], S.z + p[2]))); g.lineTo(S.x + 48, S.z + 66); g.stroke();
    g.lineWidth = 6; for (let s = 108; s < 205; s += 16) { const q = spine(s), l = [Math.cos(q.yaw) * 15, -Math.sin(q.yaw) * 15]; g.beginPath(); g.moveTo(S.x + q.p[0] - l[0], S.z + q.p[2] - l[1]); g.lineTo(S.x + q.p[0] + l[0], S.z + q.p[2] + l[1]); g.stroke(); }
    disc(S.x + 48, S.z + 58, 13, '#efe6c8'); disc(S.x + 44, S.z + 56, 4, '#221a2a'); disc(S.x + 53, S.z + 56, 4, '#221a2a');
  },
  spawns: [
    { id: 'dino-top', name: "Tail's Tip", desc: 'Ride a skeleton from tail to teeth', p: [-95.5, 62.5, -174.6], yaw: 43 },
    { id: 'dino-dig', name: 'The Dig Site', desc: 'A nest bowl, fossil ledges and the jaws', p: [66, 0.8, 124], yaw: 196 },
    { id: 'dino-meadow', name: 'Steepleneck Meadow', desc: 'Very large neighbours. Very small ones too', p: [-66, 6.7, 64], yaw: 19 },
  ],
  land: () => ({ height, blend: [14, 46], colour, sand: 0xe2cd98, mat: MAT.GRASS, surf: SURF.ASPHALT }),
  far(b, k) { fossil(b, k, false); },
  build(b, k) {
    const g = k.ground, T = (c) => ({ c, mat: MAT.WOOD, surf: SURF.WOOD });
    fossil(b, k, true);
    // ---- the lookout on the summit where the tail ends: a digger's deck on stilts, and the drop off the front of it
    b.at(-88, 0, -167, 45, () => {
      b.box(-7.2, 60.6, -15, 7.2, 61.95, 0.1, T(PLANK), { faces: 'xXYzZy' });
      for (let i = 0; i < 9; i++) b.box(-7.2, 61.95, -14.6 + i * 1.7, 7.2, 61.956, -14.45 + i * 1.7, { ...T(TIMBER), solid: false }, { faces: 'Y' });
      for (const x of [-6.4, 6.4]) for (const z of [-14, -7.5, -1]) b.box(x - 0.25, 40, z - 0.25, x + 0.25, 60.7, z + 0.25, T(TIMBER), { faces: 'xXzZ' });
      for (const x of [-7.15, 7.15]) b.box(x - 0.04, 62.9, -15, x + 0.04, 63.0, -3, { ...T(PLANK), solid: false }, { faces: 'xXYzZy' });
      for (const x of [-7.15, 7.15]) for (let z = -15; z < -2; z += 3) b.box(x - 0.07, 62, z, x + 0.07, 63, z + 0.14, T(TIMBER), { faces: 'xXzZY' });
      // a red flag on a long pole, to find the start by
      b.cyl(-6.4, 62, -13.5, 0.12, 69, 0.09, 6, { c: 0xd8c9a0, mat: MAT.WOOD }, { cap: false }); b.leaf([[-6.4, 69, -13.5], [-6.4, 67.4, -13.5], [-3.7, 68.2, -13.5]], { c: 0xe0483a, mat: MAT.LEAF, aux: 255 });
    });
    // ---- the gristle tail tip running back off the deck
    taper(b, resample([[-99, 61, -179], [-106, 60.4, -186], [-111, 61.6, -194], [-108, 63.4, -200]], 1.4), 1.0, 0.12, BON, 7);
    // ---- jaws to tar to the landing slab
    for (const [x, z, rx, rz] of PITS) tarPit(b, k, x, z, rx, rz, g(x, z) + 0.06);
    b.box(32, 0.2, 83, 66, 0.72, 104, { c: STONE, mat: MAT.CONCRETE, surf: SURF.CONCRETE });
    { const line = { c: 0xe9dfc2, mat: MAT.PAINT, solid: false };          // the diggers' grid, and a great coil set in the stone
      for (let x = 32 + 8.5; x < 66; x += 8.5) b.box(x - 0.05, 0.72, 83, x + 0.05, 0.726, 104, line, { faces: 'Y' });
      for (let z = 83 + 7; z < 104; z += 7) b.box(32, 0.72, z - 0.05, 66, 0.727, z + 0.05, line, { faces: 'Y' });
      const P = Array.from({ length: 64 }, (_, i) => { const t = i / 63, a = t * TAU * 2.6, r = 0.5 + 7.6 * t, w = 0.2 + 0.75 * t; return [[49 + Math.cos(a) * r, 0.731, 93.5 + Math.sin(a) * r], [49 + Math.cos(a) * (r + w), 0.731, 93.5 + Math.sin(a) * (r + w)]]; });
      for (let i = 0; i + 1 < P.length; i++) b.quad(P[i][0], P[i + 1][0], P[i + 1][1], P[i][1], { ...line, c: i % 2 ? 0xc9b48a : 0xd8c8a0 }); }
    const leap = { name: 'Out of the Jaws', pts: 1200, a: [41, 2, 60, 55, 8, 76], b: [20, 0, 82, 76, 6, 140] };
    b.gap(leap); jumps(k, [leap]);
    // ---- the dig: a nest bowl with eggs round it
    const hole = circle(8.6, undefined, 90, 104), deck = 3.0;
    b.deck([[78, 92], [78, 116], [102, 116], [102, 92]], [hole], deck, { c: 0xbda06c, mat: MAT.CONCRETE, surf: SURF.CONCRETE });
    b.bowl({ outline: hole, R: 2.3, depth: 2.25, lipY: deck, style: { c: 0xd9c493, mat: MAT.PAINT, surf: SURF.PAINT }, floor: { c: 0xc7ad78 }, copingStyle: { c: BONE } });
    for (const [x, z, yaw, w] of [[90, 88.2, 0, 24], [90, 119.8, 180, 24], [74.2, 104, 90, 24], [105.8, 104, 270, 24]]) b.at(x, 0.6, z, yaw, () => b.bank({ w, len: 3.8, h: 2.4, back: false, style: { c: 0xcdb581, mat: MAT.CONCRETE } }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, x = 90 + Math.cos(a) * 12.6, z = 104 + Math.sin(a) * 12.6; if (x > 76) egg(b, x, x > 78 && x < 102 && z > 92 && z < 116 ? deck : 0.6, z, 0.6 + (i % 3) * 0.14, [0xf2e8cf, 0xcfe4d6, 0xf0d9e4][i % 3], i); }
    // ---- fossil ledges: slabs of old sea floor with coiled shells set in the tops
    const slab = (x, z, yaw, len, h) => b.at(x, 0.6, z, yaw, () => {
      b.ledge({ w: 1.5, h, len, style: { c: 0x8d8678, mat: MAT.ROCK, surf: SURF.CONCRETE }, trim: BONE });
      for (let i = 1.3; i < len - 0.6; i += 2.4) { const spiral = Array.from({ length: 22 }, (_, j) => { const t = j / 21, a = t * TAU * 2.1, r = 0.06 + 0.5 * t; return [Math.cos(a) * r, h + 0.012, i + Math.sin(a) * r]; }); b.tube(spiral, 0.035, { c: BONE, mat: MAT.PAINT, solid: false, detail: true }, { seg: 3, caps: false }); }
    });
    slab(34, 108, 0, 11, 0.45); slab(73, 134, 90, 13, 0.5); slab(26, 92, 150, 9, 0.42); slab(98, 134, 45, 8, 0.5);
    b.at(58, 0.6, 113, 0, () => b.funbox({ w: 4.6, h: 0.85, up: 2.8, top: 3.4, down: 2.8, style: T(PLANK), rail: true }));
    b.at(42, 0.72, 96, 340, () => b.kicker({ w: 4, h: 0.8, angle: 24, style: T(PLANK) }));
    b.at(70, 0.6, 93, 20, () => b.kicker({ w: 3.6, h: 0.9, angle: 26, style: T(PLANK) }));
    // ---- the fallen rib: a long curved rail of bone
    { const P = Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = -0.3 + t * 2.4; return [38 + Math.cos(a) * 19 - 12, 1.35 + 0.15 * Math.sin(t * Math.PI), 126 + Math.sin(a) * 19 - 6]; });
      b.edge(P, { kind: 'rail' }); taper(b, P.map((p) => [p[0], p[1] - 0.3, p[2]]), 0.26, 0.2, { ...BON, solid: false }, 7);
      for (let i = 2; i < P.length; i += 7) b.cyl(P[i][0], 0.4, P[i][2], 0.3, P[i][1] - 0.45, 0.18, 7, { c: BONE2, mat: MAT.PAINT, solid: false }); }
    // ---- the coil: a shell the size of a pond, and its rim is a rail
    { const n = 76, P = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = t * TAU * 1.75, r = 2 + 7.2 * t; return [14 + Math.cos(a) * r, 0.6 + 0.66, 122 + Math.sin(a) * r]; });
      b.edge(P, { kind: 'rail' }); taper(b, P.map((p) => [p[0], p[1] - 0.2, p[2]]), 0.1, 0.19, { c: 0xe7b98a, mat: MAT.PAINT, solid: false }, 7);
      for (let i = 4; i < n; i += 6) b.cyl(P[i][0], 0.4, P[i][2], 0.08, P[i][1] - 0.25, 0.08, 5, { c: 0xb98a62, mat: MAT.PAINT, solid: false }, { cap: false }); }
    // ---- a half pipe under a cage of ribs
    b.at(108, 0.6, 140, 90, () => {
      b.half({ w: 12, R: 2.8, h: 2.2, flat: 5.5, deck: 1.3, style: T(0xc9a26a), sideStyle: T(TIMBER) });
      for (let x = -6; x <= 6; x += 4) for (const s of [-1, 1]) taper(b, resample([[x, 0, s * 8.6], [x, 4.4, s * 8.2], [x, 6.7, s * 4.4], [x + 0.6 * s, 7.4, s * 0.8]], 1.2), 0.42, 0.12, { ...BON, solid: false }, 6);
    });
    // ---- the dig's clutter: crates to hop about on, a tent, the ranger's stall
    for (const [x, z, yaw, s] of [[74, 128, 12, 1.2], [75.5, 129.4, 40, 0.8], [30, 136, 70, 1.1], [62, 140, 30, 0.9]]) b.at(x, 0.6, z, yaw, () => { b.box(-s / 2, 0, -s / 2, s / 2, s * 0.8, s / 2, T(PLANK), { grind: 'xXzZ' }); b.box(-s / 2 - 0.02, s * 0.3, -s / 2 - 0.02, s / 2 + 0.02, s * 0.5, s / 2 + 0.02, { ...T(TIMBER), solid: false }, { faces: 'xXzZ' }); });
    b.at(56, 0.6, 144, 180, () => stall(b, { a: 0x6b8f3a, c: 0xf1e6c3, wood: PLANK }));
    b.at(84, 0.6, 134, 25, () => { const c = { c: 0xd8b56a, mat: MAT.PLAIN, surf: SURF.NORIDE }, d = { ...c, c: 0xbf9a52 }; b.quad([-2.4, 0, -2], [-2.4, 0, 2], [0, 2.4, 2], [0, 2.4, -2], c); b.quad([0, 2.4, -2], [0, 2.4, 2], [2.4, 0, 2], [2.4, 0, -2], d); b.poly([[2.4, 0, -2], [-2.4, 0, -2], [0, 2.4, -2]], d); });
    // lamps on poles for after dark
    for (const [x, z] of [[30, 80], [68, 80], [24, 116], [72, 120], [56, 150], [104, 124], [44, 60]]) { b.cyl(x, 0.6, z, 0.11, 4.4, 0.08, 6, { c: TIMBER, mat: MAT.WOOD, solid: false }, { cap: false }); b.at(x, 0.6, z, () => post(b, 0.12, 2)); b.glow({ p: [x, 4.7, z], c: 0xffc06a, r: 1.5 }); b.at(x, 4.6, z, () => b.revolve([[0, -0.3], [0.26, -0.2], [0.34, 0.05], [0.2, 0.34], [0, 0.4]], 8, { c: 0xffc06a, mat: MAT.GLOW, solid: false }, { side: 'out' })); }
    for (const p of [[-99, 64.5, -172], [-84, 64.5, -178]]) { b.cyl(p[0], p[1] - 2.4, p[2], 0.09, p[1], 0.07, 5, { c: TIMBER, mat: MAT.WOOD, solid: false }, { cap: false }); b.glow({ p, c: 0xffc06a, r: 1.3 }); b.at(p[0], p[1], p[2], () => b.revolve([[0, -0.25], [0.22, -0.1], [0.24, 0.1], [0, 0.3]], 8, { c: 0xffc06a, mat: MAT.GLOW, solid: false }, { side: 'out' })); }
    // ---- a steam vent beside the jaws: stand on it and it will throw you up past the eyes
    const vent = [72, g(72, 46) + 0.05, 46];
    b.at(vent[0], vent[1], vent[2], () => { b.revolve([[2.6, -0.4], [2.1, 0.12], [1.2, 0.28], [0.85, 0.1], [0, 0.06]], 14, { c: 0x8a7a66, mat: MAT.ROCK, surf: SURF.CONCRETE }, { side: 'out' }); });
    k.bounce({ p: [vent[0], vent[1] + 0.15, vent[2]], r: 2.4, power: 17.5 }); k.updraft({ p: vent, r: 2.6, h: 16, power: 8 }); cushion(k, [[vent[0], vent[2], 17.5]]);
    // ---- the meadow: roll downhill under a pair of old ribs, to a log to grind and a hop
    b.at(-59, g(-59, 84), 84, 19, () => { for (const x of [-1, 1]) { taper(b, resample([[x * 5.4, -0.5, 0], [x * 5.9, 3.2, 0], [x * 3.9, 6.1, 0.3], [x * 0.8, 7.2, 0.6]], 1.3), 0.62, 0.13, { ...BON, solid: false }, 6); knob(b, [x * 5.4, 0.1, 0], 0.9, { ...BON, solid: false }); post(b, 0.55, 2.4, x * 5.4, 0); } });
    { const P = resample([[-48, 0, 94], [-44, 0, 105], [-41, 0, 116]], 2.4).map(([x, , z]) => [x, g(x, z) + 0.55, z]);
      b.edge(P, { kind: 'rail' }); taper(b, P.map((p) => [p[0], p[1] - 0.3, p[2]]), 0.34, 0.27, { c: TIMBER, mat: MAT.WOOD, solid: false }, 8);
      for (const p of [P[0], P[P.length - 1]]) { b.cyl(p[0], p[1] - 0.31, p[2], 0.001, p[1] - 0.3, 0.33, 8, { c: 0xc99a62, mat: MAT.WOOD, solid: false }, {}); b.cyl(p[0], g(p[0], p[2]) - 0.2, p[2], 0.3, p[1] - 0.45, 0.24, 7, { c: 0x5c4128, mat: MAT.WOOD, solid: false }, { cap: false }); } }
    b.at(-53, g(-53, 102) - 0.08, 102, 19, () => b.kicker({ w: 3.4, h: 0.8, angle: 24, style: T(PLANK) }));
    for (let i = 0; i < 64; i++) {
      const x = -58 + (k.rand() - 0.5) * 44, z = 90 + (k.rand() - 0.5) * 62, d = meadow(x, z); if (d < 3.2 || d > 20) continue;
      if (i % 3) fern(b, x, g(x, z) - 0.04, z, 0.28 + k.rand() * 0.22, i * 77 + 3, [0xf07aa8, 0xf7c843, 0xef6f4a, 0xb58be8][i % 4]); else fern(b, x, g(x, z) - 0.1, z, 0.8 + k.rand() * 0.8, i * 31 + 9, LEAVES[i % 3]);
    }
    // ---- the jungle: ferns underfoot, tree ferns, big crowned trees, boulders
    const free = (x, y, z, m = 0) => nearSpine(x, z).d > 11 + m && trackAt(x, z) > 4.4 + m && meadow(x, z) > 7 + m && Math.hypot(x - 62, z - 108) > 52 + m && Math.hypot(x - 108, z - 140) > 12 + m && PITS.every(([px, pz, rx, rz]) => Math.hypot(x - px, z - pz) > Math.max(rx, rz) + 2 + m) && Math.hypot(x + 88, z + 167) > 16;
    for (const [x, y, z] of k.scatter(240, { inland: 17, keep: (x, y, z) => free(x, y, z) })) fern(b, x, y - 0.12, z, 0.7 + k.rand() * 1.1, Math.floor(k.rand() * 1e6), LEAVES[Math.floor(k.rand() * 4)]);
    for (const [x, y, z] of k.scatter(46, { inland: 22, keep: (x, y, z) => free(x, y, z, 1) && y < 30 && [...NECKS].every(([a, c, r]) => Math.abs(Math.hypot(x - a, z - c) - r) > 6) })) treeFern(b, x, y, z, 2.8 + k.rand() * 3, Math.floor(k.rand() * 1e6), LEAVES[Math.floor(k.rand() * 3)]);
    for (const [x, y, z] of k.scatter(44, { inland: 34, keep: (x, y, z) => free(x, y, z, 5) && y < 24 && [...NECKS].every(([a, c, r]) => Math.abs(Math.hypot(x - a, z - c) - r) > 9) })) b.at(x, y - 0.2, z, () => tree(b, { h: 7 + k.rand() * 5, r: 2.4 + k.rand() * 1.5, seed: Math.floor(k.rand() * 1e6), c: LEAVES[Math.floor(k.rand() * 4)] }));
    for (const [x, y, z] of k.scatter(34, { inland: 15, keep: (x, y, z) => free(x, y, z, 1) })) b.at(x, y, z, () => rock(b, { r: 0.6 + k.rand() * 1.9, seed: Math.floor(k.rand() * 1e6), c: 0x9a8a72 }));
    // fern fringes along the rim of the spine's gully
    for (let s = 14, i = 0; s < LENGTH - 20; s += 7, i++) { const q = spine(s), side = i % 2 ? 1 : -1, d = 10 + (i % 3) * 2.4, x = q.p[0] + Math.cos(q.yaw) * d * side, z = q.p[2] - Math.sin(q.yaw) * d * side; if (Math.hypot(x - 56, z - 100) > 52) fern(b, x, g(x, z) - 0.1, z, 1.5 + (i % 4) * 0.3, i + 51, LEAVES[i % 3]); }

    // ---- everybody who lives here
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); k.add(h.mesh); k.onDispose(() => h.dispose()); return h; };
    const necks = herd(steepleneck(), NECKS.length, { name: 'necks', hip: 4.9, tail: -3, neck: 2.3 });
    const clonks = herd(clonker(), CLONKS.length, { name: 'clonkers', hip: 0.95, tail: -1.9, neck: 1.9 });
    const nibs = herd(nibblet(), PACKS.length * 7 + 1, { name: 'nibblets', hip: 0.5, tail: -0.3, neck: 0.1 });
    const flaps = herd(flapdoodle(), FLIERS.length * 3, { name: 'flapdoodles', wing: 0.02, tail: -0.6 });
    const bubbles = herd(bubble(), PITS.length * 7, { name: 'tarbubbles' });
    const folk = herd(person({ pants: 0x5a4a32, hat: 0x6b4a2a, skin: 0xb8815c }), 2, { name: 'diggers', hip: 0.82 });
    const bubs = []; for (const [px, pz, rx, rz] of PITS) for (let i = 0; i < 7; i++) { const a = k.rand() * TAU, d = Math.sqrt(k.rand()) * 0.75; bubs.push([px + Math.cos(a) * rx * d, g(px, pz) + 0.06, pz + Math.sin(a) * rz * d, 0.5 + k.rand() * 1.1, k.rand()]); }

    // the people
    const ranger = [56.4, 0.6, 142.4], digger = [-90, 61.95, -177.7];
    k.talk({ p: ranger, name: 'Ranger Bramble', r: 3.2, lines: [
      'Welcome to Chompwood. Everything here is big except the Nibblets, who are worse.',
      'The big fellow up the hill? Start at his tail and leave by his mouth. Rude, but it works.',
      'Steeplenecks do not mind skaters passing underneath. They find it ticklish.',
      'If a Clonker stamps at you, that means hello. If it stamps twice, that means goodbye.',
      'Nibblets chase anything with wheels. Do not take it personally. Do go faster.',
      'The tar is not chocolate. We put up a sign, but the sign sank.',
      'That vent by the jaws will pop you up past the eye sockets. I did not tell you that.'] });
    k.talk({ p: digger, name: 'Dottie Trowel', r: 7, lines: [
      'I dug out that whole tail with a teaspoon. Please do not grind it. Oh, go on then.',
      'Bend your knees at the bottom. The mouth is wider than it looks. Mostly.',
      'I named him Gerald. Gerald has not objected in all this time.',
      'Keep off the edges and you will see the ribs go by. Gorgeous ribs.'] });

    // ---- golden donuts
    k.secret('jaws', [48.4, 5.6, 77]); k.secret('nest', [90, 1.9, 104]); k.secret('vent', [72, vent[1] + 7, 46]);

    // ---- how they all move
    const necked = NECKS.map((n, i) => ({ x: n[0], z: n[1], r: n[2], a: i * 2.1, w: (i % 2 ? 1 : -1) * 2.0 / n[2], s: 0.82 + 0.08 * ((i * 3) % 4), tint: SKIN[i % SKIN.length], under: 0 }));
    const clonk = CLONKS.map((n, i) => ({ x: n[0], z: n[1], r: n[2], a: i * 1.7, w: (i % 2 ? 1 : -1) * 1.5 / n[2], tint: [0xb0643c, 0x8a7a3a, 0x7c5a8c, 0x4f7a6a][i % 4], cool: 0, at: [0, 0, 0], v: [0, 0], stamp: 0 }));
    const packs = PACKS.map((p, i) => ({ hx: p[0], hz: p[1], x: p[0], z: p[1], tired: 0, chase: false, tint: [0xe0532f, 0x2fb4a0, 0xe7b32c, 0x9a57c4][i], m: Array.from({ length: 7 }, (_, j) => ({ a: j * 2.39, d: 1 + (j % 3) * 0.9, x: p[0], z: p[1], yaw: 0, s: 0.8 + (j % 3) * 0.14 })) }));
    const pos = (q, t) => { const a = q.a + t * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; return [x, z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w)]; };
    let clock = 0, baby = 0;
    k.onStep((dt, c) => {
      const sk = c.sk; if (sk.mode === 'bail') return; const x = sk.p[0] - k.x, z = sk.p[2] - k.z, y = sk.p[1];
      // tar sticks
      let stuck = false; for (const [px, pz, rx, rz] of PITS) if (((x - px) / rx) ** 2 + ((z - pz) / rz) ** 2 < 1 && y < g(px, pz) + 0.45) stuck = true;
      if (stuck && (sk.mode === 'ground' || sk.mode === 'foot' && sk.foot.air <= 0 && !sk.foot.horse)) { const f = Math.exp(-1.7 * dt); sk.v[0] *= f; sk.v[2] *= f; if (!sk.tarred) { sk.tarred = true; c.toast('Squelch. Tar.', 'wave'); c.sound('splash', { speed: 3 }); } }
      else if (!stuck) sk.tarred = false;
      // a Clonker does not care to be run into
      for (const q of clonk) {
        q.cool -= dt; const dx = x - q.at[0], dz = z - q.at[2]; if (q.cool > 0 || Math.abs(y - q.at[1]) > 2.4 || dx * dx + dz * dz > 8.4) continue;
        const d = Math.hypot(dx, dz) || 1, sp = Math.hypot(sk.v[0], sk.v[2]); q.cool = 0.9; q.stamp = 0.7;
        sk.v[0] = dx / d * Math.max(5, sp * 0.6) + q.v[0]; sk.v[2] = dz / d * Math.max(5, sp * 0.6) + q.v[1]; if (sk.mode === 'ground') { sk.v[1] = 0; if (sp > 7) { sk._launch?.(false); sk.v[1] = 4.5; } } else if (sk.mode === 'foot') { sk.v[1] = 4; sk.foot.air = 1e-3; }
        c.sound('ram', {}); c.kick(0.5); c.toast('Clonk!', 'back');
      }
      // and skating under a Steepleneck is its own reward
      for (const q of necked) {
        q.under -= dt; const [nx, nz] = pos(q, clock), ny = g(nx, nz); if (q.under <= 0 && sk.speed > 4 && Math.abs(y - ny) < 2 && Math.hypot(x - nx, z - nz) < 1.5 * q.s) { q.under = 8; c.toast('Under the Steepleneck!', 'trick'); c.sound('gap', { name: 'Steepleneck', pts: 300 }); }
      }
      // a nip from a pack
      for (const P of packs) if (P.tired <= 0 && P.chase && Math.hypot(x - P.x, z - P.z) < 2.4 && Math.abs(y - g(P.x, P.z)) < 2.2) { P.tired = 9; sk.v[0] *= 0.72; sk.v[2] *= 0.72; c.sound('chomp', {}); c.toast('A Nibblet got your shoe!', 'skater'); c.kick(0.35); }
    });
    k.onLife((dt, t, c) => {
      clock = t; const px = c.p[0] - k.x, pz = c.p[2] - k.z, py = c.p[1], d = Math.min(dt || 0.016, 0.05);
      necked.forEach((q, i) => { const [x, z, yaw] = pos(q, t); necks.set(i, k.x + x, g(x, z) - 0.1, k.z + z, yaw, { scale: q.s, rate: Math.abs(q.w) * q.r / (2.6 * q.s), phase: q.a, amp: 0.55, tint: q.tint }); }); necks.flush(necked.length);
      clonk.forEach((q, i) => { const [x, z, yaw] = pos(q, t), y = g(x, z); q.v = [(x - q.at[0]) / Math.max(d, 1e-3), (z - q.at[2]) / Math.max(d, 1e-3)]; if (Math.hypot(q.v[0], q.v[1]) > 6) q.v = [0, 0]; q.at[0] = x; q.at[1] = y; q.at[2] = z; q.stamp = Math.max(0, q.stamp - d); clonks.set(i, k.x + x, y + Math.abs(Math.sin(q.stamp * 12)) * q.stamp * 0.7, k.z + z, yaw, { scale: 0.92 + (i % 3) * 0.09, rate: 5, phase: q.a, amp: 0.8, pitch: q.stamp * 0.12 * Math.sin(q.stamp * 20), tint: q.tint }); }); clonks.flush(clonk.length);
      // packs mill about until something with wheels comes by
      let n = 0;
      for (const P of packs) {
        P.tired = Math.max(0, P.tired - d); const dd = Math.hypot(px - P.hx, pz - P.hz), near = Math.hypot(px - P.x, pz - P.z); P.chase = P.tired <= 0 && dd < 46 && near < 26 && c.sk && c.sk.mode !== 'bail' && !c.sk.foot?.horse && py < 30;
        const tx = P.chase ? px : P.hx + Math.cos(t * 0.21 + P.hx) * 6, tz = P.chase ? pz : P.hz + Math.sin(t * 0.17 + P.hz) * 6, dx = tx - P.x, dz = tz - P.z, l = Math.hypot(dx, dz), go = Math.min(l, (P.chase ? 7.6 : 3) * d); if (l > 0.01) { P.x += dx / l * go; P.z += dz / l * go; }
        for (const m of P.m) {
          const wx = P.x + Math.cos(m.a + t * (P.chase ? 1.6 : 0.35)) * m.d * (P.chase ? 0.9 : 2), wz = P.z + Math.sin(m.a + t * (P.chase ? 1.6 : 0.35)) * m.d * (P.chase ? 0.9 : 2), ex = wx - m.x, ez = wz - m.z, e = Math.hypot(ex, ez), mv = Math.min(e, (P.chase ? 9 : 3.4) * d);
          if (e > 0.02) { m.x += ex / e * mv; m.z += ez / e * mv; m.yaw += wrapPi(Math.atan2(ex, ez) - m.yaw) * Math.min(1, d * 9); }
          const hop = P.chase ? Math.abs(Math.sin(t * 11 + m.a * 3)) * 0.22 : 0;
          nibs.set(n++, k.x + m.x, g(m.x, m.z) + hop, k.z + m.z, m.yaw, { scale: m.s, rate: e / Math.max(d, 1e-3) > 1 ? 15 : 3, phase: m.a, amp: e > 0.05 ? 1 : 0.15, tint: P.tint });
        }
      }
      // one egg by the bowl has a late riser in it
      const egx = 90 + Math.cos(2.5) * 12.6, egz = 104 + Math.sin(2.5) * 12.6; baby = Math.hypot(px - egx, pz - egz) < 9 ? Math.min(1, baby + d * 0.6) : Math.max(0, baby - d * 0.25);
      nibs.set(n++, k.x + egx + 0.02, deck + 1.35 + baby * 0.55 + Math.abs(Math.sin(t * 5)) * 0.06 * baby, k.z + egz,      // (that egg is 2 m tall and stands on the deck)
        Math.atan2(px - egx, pz - egz), { scale: baby > 0.02 ? 0.55 : 0.001, rate: 9, amp: 0.4, tint: 0x6fd08a });
      nibs.flush(n);
      let f = 0;
      FLIERS.forEach(([x, z, r, h], i) => { for (let j = 0; j < 3; j++) { const w = (i % 2 ? 1 : -1) * (9 + j) / r, a = j * 0.6 + i * 1.3 + t * w, y = h + Math.sin(t * 0.7 + j * 2 + i) * 2.4 + j * 1.6; flaps.set(f++, k.x + x + Math.cos(a) * r, y, k.z + z + Math.sin(a) * r, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), { roll: (w > 0 ? -1 : 1) * 0.3, rate: 4.2 + j * 0.3, phase: j * 2 + i, amp: 0.35 + 0.55 * clamp01(Math.sin(t * 0.5 + i + j) * 2), scale: 1.15 - j * 0.12, tint: [0x7fb0d8, 0xd9774a, 0x9a78c0, 0x6fb67a, 0xd0587a][i] }); } }); flaps.flush(f);
      bubs.forEach((q, i) => { const u = (t * 0.33 * (0.6 + q[4]) + q[4] * 7) % 1; bubbles.set(i, k.x + q[0], q[1] - 0.08, k.z + q[2], 0, { scale: u > 0.93 ? 0.001 : q[3] * (0.2 + 0.8 * Math.sin(u * Math.PI * 0.55)), rate: 3, phase: q[4] * 9, amp: 0.3 }); }); bubbles.flush(bubs.length);
      const face = (p) => Math.atan2(px - p[0], pz - p[2]);
      folk.set(0, k.x + ranger[0], ranger[1], k.z + ranger[2], Math.hypot(px - ranger[0], pz - ranger[2]) < 14 ? face(ranger) : 3.3, { rate: 1.4, amp: 0.25, tint: 0xb9a26a }); folk.set(1, k.x + digger[0], digger[1], k.z + digger[2], Math.hypot(px - digger[0], pz - digger[2]) < 14 ? face(digger) : 0.8, { rate: 1.6, amp: 0.25, tint: 0x4f86b8 }); folk.flush(2);
    });
  },
});

// ------------------------------------------------------------------------------------------------ trouble of its own
defineChaos({
  id: 'stampede', title: 'Stampede!', sub: 'Nobody knows who started it', secs: 13, where: ['dino'],
  update(c, dt) {
    const e = c.e, sk = c.sk;
    if (e.a === undefined) { e.a = c.heading + (c.rand() < 0.5 ? 1 : -1) * (Math.PI / 2 + (c.rand() - 0.5) * 0.5); e.cx = sk.p[0]; e.cz = sk.p[2]; e.run = Array.from({ length: 22 }, (_, i) => ({ big: i % 7 === 3, back: 30 + c.rand() * 60, side: (c.rand() - 0.5) * 34, v: 11 + c.rand() * 4, hit: 0, p: c.rand() * 6 })); e.thud = 0; }
    const fx = Math.sin(e.a), fz = Math.cos(e.a), nibs = c.herd('n', nibblet, 22, { hip: 0.5, tail: -0.3, neck: 0.1 }), big = c.herd('c', clonker, 4, { hip: 0.95, tail: -1.9, neck: 1.9 });
    let n = 0, m = 0; e.thud -= dt;
    for (const r of e.run) {
      const along = e.t * r.v - r.back, x = e.cx + fx * along + fz * r.side, z = e.cz + fz * along - fx * r.side; if (along > 80) continue;
      const y = c.ground(x, z, sk.p[1]);
      if (r.big) big.set(m++, x, y, z, e.a, { rate: 13, phase: r.p, amp: 1.3, scale: 1, tint: 0xb0643c });
      else nibs.set(n++, x, y + Math.abs(Math.sin(e.t * 12 + r.p)) * 0.25, z, e.a, { rate: 17, phase: r.p, scale: 1.25, tint: [0xe0532f, 0x2fb4a0, 0xe7b32c][n % 3] });
      r.hit -= dt; const dx = sk.p[0] - x, dz = sk.p[2] - z;
      if (r.hit <= 0 && sk.mode !== 'bail' && !sk.high && !(sk.guard > 0) && !sk.foot?.horse && dx * dx + dz * dz < (r.big ? 5 : 1.3) && Math.abs(sk.p[1] - y) < 2) {
        r.hit = 2; sk.v[0] += fx * (r.big ? 9 : 4); sk.v[2] += fz * (r.big ? 9 : 4);
        if (r.big && sk.fling(sk.v[0], 9, sk.v[2])) sk.high = false; c.shake(r.big ? 0.8 : 0.25); c.sound(r.big ? 'ram' : 'chomp', {});
      }
    }
    nibs.flush(n); big.flush(m);
    if (e.thud <= 0) { e.thud = 0.45; const r = e.run.find((q) => q.big && e.t * q.v - q.back < 40 && e.t * q.v - q.back > -20); if (r) { const along = e.t * r.v - r.back, x = e.cx + fx * along + fz * r.side, z = e.cz + fz * along - fx * r.side; c.event({ type: 'thud', p: [x, c.ground(x, z, sk.p[1]), z], size: 0.6 }); } }
  },
});
