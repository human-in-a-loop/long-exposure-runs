// The Little Moon: parked a kilometre and a half up. A cratered cap walled all round like one giant bowl (with three gaps for
// the long way down), thruster pads and ramps that throw you absurdly high in the low gravity, a moon base with a tower,
// a long rail down into the biggest crater, and the locals.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { keepGrip } from './grip.js';
import { spline } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, rng, clamp, lerp } from '../../core/math.js';

const TOP = 1500, CURVE = 420, EDGE = 94, GRAV = 0.3;
/** The wall round the rim: it starts WALL0 out, curves up on radius WR to height WH, and is missing at the gaps (headings in degrees). */
const WALL0 = 86, WR = 5, WH = 4.2, GAPS = [30, 180, 285], GAPW = 6.5;
const BASE = { x: 36, z: -34, r: 23 };
const CRATERS = [
  { x: -22, z: 32, r: 36, d: 10, rim: 1.6, peak: 5 },      // the Sea of Crumpets
  { x: 44, z: 30, r: 19, d: 4.6, rim: 1.1 },
  { x: -48, z: -36, r: 22, d: 5.6, rim: 1.2 },
  { x: -4, z: -68, r: 13, d: 3, rim: 0.8 },
  { x: 8, z: 77, r: 10, d: 2.4, rim: 0.7 },
  { x: -68, z: 26, r: 9, d: 2, rim: 0.6 },
  { x: 70, z: -4, r: 9, d: 2.2, rim: 0.6 },
  { x: -12, z: -22, r: 6, d: 1.2, rim: 0.4 },
  { x: 56, z: 50, r: 7, d: 1.5, rim: 0.5 },
];
/** Ramps raked out of the dust: foot to lip is `len` metres along the heading (degrees). */
const RAMPS = [{ x: -13, z: -34, yaw: -98, w: 7, len: 10, h: 2.4 }, { x: 24, z: 28, yaw: 90, w: 7, len: 9, h: 2.2 }, { x: -62, z: 0, yaw: -8, w: 6, len: 9, h: 2 }, { x: 8, z: 60, yaw: 190, w: 6, len: 8, h: 1.8 }];
const PADS = [[9, 13], [-64, -8], [60, 8]];
const TOWER = { x: 23, z: -28, h: 11, r: 5.4 };

const top = (d) => TOP - d * d / (2 * CURVE);
const skin = (x, z) => top(Math.min(EDGE, Math.hypot(x, z)));
const HB = skin(BASE.x, BASE.z) - 0.6;
/** How far a heading (degrees) is from the middle of the nearest gap in the wall. */
const offGap = (deg) => Math.min(...GAPS.map((g) => Math.abs((((deg - g) % 360) + 540) % 360 - 180)));
/** Height of the moon's skin at (x, z), local (the wall is separate). */
function height(x, z) {
  const d = Math.hypot(x, z), fade = clamp((WALL0 - d) / 5, 0, 1);
  let y = skin(x, z), dip = 0;
  for (const c of CRATERS) {
    const e = Math.hypot(x - c.x, z - c.z), q = e / c.r; if (q > 1.6) continue;
    if (q < 1) dip -= c.d * (1 - q * q);
    dip += c.rim * Math.exp(-(((q - 1) / 0.2) ** 2)); if (c.peak) dip += c.peak * Math.exp(-((e / 3.6) ** 2));
  }
  y += dip * fade;
  if (d > WALL0 - 2) y += 1.8 * Math.min(1, (d - WALL0 + 2) / (EDGE - WALL0 + 2)) ** 2 * clamp((GAPW + 1 - offGap(Math.atan2(x, z) * 180 / Math.PI)) / 4, 0, 1);   // a lip on the way out
  for (const r of RAMPS) {
    const a = r.yaw * Math.PI / 180, dx = x - r.x, dz = z - r.z, s = dx * Math.sin(a) + dz * Math.cos(a), t = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
    if (s < -r.len || s > 2.6 || t > r.w / 2 + 2.5) continue;
    y += r.h * (s <= 0 ? (1 + s / r.len) ** 2 : 1 - s / 2.6) * clamp((r.w / 2 + 2.5 - t) / 2.5, 0, 1);
  }
  const bd = Math.hypot(x - BASE.x, z - BASE.z); if (bd < BASE.r + 11) { const k = clamp((BASE.r + 11 - bd) / 11, 0, 1); y = lerp(y, HB, k * k * (3 - 2 * k)); }
  return y;
}
/** What colour the dust is at (x, z). */
function dust(x, z, n) {
  let c = [184, 187, 200];
  const d = Math.hypot(x, z);
  if (Math.sin(x * 0.047 + 1.3) * Math.sin(z * 0.039 - 0.4) > 0.34) c = [154, 158, 176];      // the darker "seas"
  if (d > 80 && d < WALL0 + 1) c = [208, 210, 224];
  for (const k of CRATERS) { const q = Math.hypot(x - k.x, z - k.z) / k.r; if (q < 0.74) c = [146, 150, 170]; else if (Math.abs(q - 1) < 0.15) c = [218, 220, 232]; }
  if (Math.hypot(x - BASE.x, z - BASE.z) < BASE.r) c = [170, 174, 188];
  const j = (n - 0.5) * 16;
  return (clamp(Math.round(c[0] + j), 0, 255) << 16) | (clamp(Math.round(c[1] + j), 0, 255) << 8) | clamp(Math.round(c[2] + j), 0, 255);
}
function ground(b, rand) {
  const NA = 116, NR = 46, S = b._s({ mat: MAT.SAND, surf: SURF.CONCRETE }), ids = [];
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const a = i / NA * TAU, q = j / NR * EDGE, x = Math.sin(a) * q, z = Math.cos(a) * q, e = 0.7, y = height(x, z);
    const nx = (height(x - e, z) - height(x + e, z)) / (2 * e), nz = (height(x, z - e) - height(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    ids.push(b.vert(x, y, z, nx / l, 1 / l, nz / l, x, z, { ...S, c: dust(x, z, rand()) }));
  }
  const W = NA + 1;
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = ids[j * W + i], c = ids[(j + 1) * W + i], d = ids[(j + 1) * W + i + 1], e = ids[j * W + i + 1]; b.tri(a, c, d, S); b.tri(a, d, e, S); }
}
/** The rest of the ball, underneath. */
const YB = top(EDGE);
function belly(b, seg, rows, style) {
  const prof = [];
  for (let i = 0; i <= rows; i++) { const a = Math.PI / 2 + Math.PI / 2 * i / rows; prof.push([Math.max(0.01, Math.sin(a) * EDGE), YB + Math.cos(a) * EDGE]); }
  b.revolve(prof, seg, style, { side: 'in' });       // the profile runs downwards, so 'in' is what faces out
}
/** Round scars painted on the underside: [polar angle from the top, heading, size], degrees and metres. */
const SCARS = [[104, 30, 14], [125, 140, 22], [112, 260, 11], [140, 70, 18], [150, 200, 23], [118, 320, 13], [164, 10, 13], [134, 250, 11], [101, 185, 8]];
function scars(b, seg = 16) {
  for (const [p, h, r] of SCARS) {
    const a = p * Math.PI / 180, q = h * Math.PI / 180, n = [Math.sin(a) * Math.sin(q), Math.cos(a), Math.sin(a) * Math.cos(q)], u = [Math.cos(q), 0, -Math.sin(q)], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const P = (i, k) => { const t = i / seg * TAU, m = Math.cos(t) * r * k, w = Math.sin(t) * r * k, lift = EDGE + (k < 1 ? 0.6 : 1.5), e = [n[0] * EDGE + u[0] * m + v[0] * w, n[1] * EDGE + u[1] * m + v[1] * w, n[2] * EDGE + u[2] * m + v[2] * w], l = Math.hypot(...e); return [e[0] / l * lift, YB + e[1] / l * lift, e[2] / l * lift]; };
    for (let i = 0; i < seg; i++) {
      b.poly([P(i, 0.001), P(i, 0.8), P(i + 1, 0.8)], { c: 0x747791, mat: MAT.GLOW, aux: 205, solid: false });
      b.poly([P(i, 0.8), P(i, 1.12), P(i + 1, 1.12), P(i + 1, 0.8)], { c: 0xd6d8e6, mat: MAT.GLOW, aux: 195, solid: false });
    }
  }
}

// ---------------------------------------------------------------------------------------------- the wall round the rim
function wallProfile() {
  const th1 = Math.acos(1 - WH / WR), P = [];
  for (let i = 0; i <= 10; i++) { const th = th1 * i / 10, r = WALL0 + WR * Math.sin(th); P.push([r, top(r) + WR * (1 - Math.cos(th)) + 0.03]); }
  return P;
}
function wall(b) {
  const P = wallProfile(), [lr, ly] = P[P.length - 1], out = lr + 1.4;
  const face = { c: 0xc9ccdb, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, deck = { c: 0xa9adc2, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, back = { c: 0x8b8ea4, mat: MAT.PLAIN };
  for (let g = 0; g < GAPS.length; g++) {
    const from = GAPS[g] + GAPW, to = (g + 1 < GAPS.length ? GAPS[g + 1] : GAPS[0] + 360) - GAPW, a0 = from * Math.PI / 180, a1 = to * Math.PI / 180, seg = Math.ceil((to - from) / 4);
    b.revolve(P, seg, face, { a0, a1, side: 'in' });
    b.revolve([[lr, ly], [out, ly]], seg, deck, { a0, a1, side: 'in' });
    b.revolve([[out, ly], [EDGE + 0.1, YB - 0.2]], seg, back, { a0, a1, side: 'in' });
    b.revolve(P.slice(2, 4).map(([r, y]) => [r - 0.03, y + 0.02]), seg, { c: g % 2 ? 0x7fe4ff : 0xff5a9a, mat: MAT.GLOW, aux: 150, solid: false }, { a0, a1, side: 'in' });
    const ring = [], inward = [];
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; ring.push([Math.sin(a) * lr, ly, Math.cos(a) * lr]); inward.push([-Math.sin(a), -Math.cos(a)]); }
    b.coping(ring, inward, { r: 0.09, c: 0xffd23f });
    for (const a of [a0, a1]) {
      const at = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
      b.leaf([at(EDGE, YB), ...P.map(([r, y]) => at(r, y)), at(out, ly)], { c: 0xb4b8cc, mat: MAT.PAINT });
    }
  }
  // the gaps: flags either side and arrows pointing out
  for (const g of GAPS) b.at(0, 0, 0, g, () => {
    for (const x of [-GAPW - 0.6, GAPW + 0.6]) b.at(0, 0, 0, x, () => {
      b.cyl(0, top(WALL0) - 0.2, WALL0 + 0.5, 0.12, top(WALL0) + 5.4, 0.08, 6, { c: 0xeef0f7, mat: MAT.METAL, solid: false });
      for (let i = 0; i < 3; i++) b.leaf([[0, top(WALL0) + 5.4 - i * 0.5, WALL0 + 0.5], [0, top(WALL0) + 4.9 - i * 0.5, WALL0 + 0.5], [0, top(WALL0) + 4.9 - i * 0.5, WALL0 - 1.8]], { c: i % 2 ? 0xffffff : 0xff5a4a, mat: MAT.PAINT });
    });
    for (let i = 0; i < 3; i++) { const r = 74 + i * 4, y = (z) => height(Math.sin(g * Math.PI / 180) * z, Math.cos(g * Math.PI / 180) * z) + 0.06;
      for (const s of [-1, 1]) { const Q = [[0, y(r + 2), r + 2], [0, y(r + 0.9), r + 0.9], [s * 2.6, y(r - 0.9), r - 0.9], [s * 2.6, y(r + 0.2), r + 0.2]]; b.poly(s > 0 ? [Q[0], Q[3], Q[2], Q[1]] : Q, { c: 0xffd23f, mat: MAT.GLOW, aux: 130, solid: false }); } }
    b.glow({ p: [0, top(WALL0) + 1.5, WALL0], c: 0xffd23f, r: 1.6, pool: 12 });
  });
}

// ---------------------------------------------------------------------------------------------- the moon base
function dome(b, x, z, r, c, glass = 0x7fe4ff) {
  b.at(x, HB, z, () => {
    b.revolve([[r, 0], [r * 0.97, r * 0.3], [r * 0.82, r * 0.6], [r * 0.52, r * 0.86], [0.001, r]], 18, { c, mat: MAT.PAINT }, { side: 'out' });
    b.revolve([[r * 1.01, r * 0.17], [r * 0.965, r * 0.33]], 18, { c: glass, mat: MAT.GLOW, aux: 60, solid: false }, { side: 'out' });
    b.cyl(0, r * 0.96, 0, 0.12, r + 1.1, 0.05, 6, { c: 0xdfe2ee, mat: MAT.METAL, solid: false });
    b.glow({ p: [0, r * 0.3, r + 0.6], c: glass, r: 1.4, pool: r * 2.6 });
  });
}
function base(b, k) {
  const white = 0xeef0f7, orange = 0xf28a3c, steel = { c: 0xaeb4c6, mat: MAT.METAL };
  dome(b, 45, -41, 6.2, white); dome(b, 52, -26, 4.4, 0xd8dcea, 0xffd98a); dome(b, 33, -51, 4.2, 0xcfe9d8, 0x8dff9a);
  for (const [a, c] of [[[45, -41], [52, -26]], [[45, -41], [33, -51]]]) b.tube([[a[0], HB + 1.1, a[1]], [c[0], HB + 1.1, c[1]]], 1.05, { c: 0xc4c9d8, mat: MAT.PAINT }, { seg: 8, caps: false });
  // the landing pad
  b.cyl(27, HB - 0.4, -46, 6, HB + 0.12, 6, 28, { c: 0x555a6e, mat: MAT.ASPHALT, surf: SURF.ASPHALT });
  b.at(27, HB + 0.135, -46, () => { b.revolve([[4.4, 0], [3.9, 0.002]], 28, { c: 0xffd23f, mat: MAT.LANE, solid: false }, { side: 'out' }); for (const x of [-1.3, 1.3]) b.box(x - 0.25, -0.01, -1.8, x + 0.25, 0.004, 1.8, { c: 0xffd23f, mat: MAT.LANE, solid: false }); b.box(-1.3, -0.01, -0.25, 1.3, 0.004, 0.25, { c: 0xffd23f, mat: MAT.LANE, solid: false }); });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = 27 + Math.sin(a) * 5.6, z = -46 + Math.cos(a) * 5.6; b.cyl(x, HB, z, 0.12, HB + 0.4, 0.1, 6, { c: i % 2 ? 0x7fe4ff : 0xff6b6b, mat: MAT.GLOW, solid: false }); b.glow({ p: [x, HB + 0.6, z], c: i % 2 ? 0x7fe4ff : 0xff6b6b, r: 0.7, pool: 0 }); }
  // the rocket that brought them, and will not be going back
  b.at(51, HB, -51, () => {
    b.cyl(0, 2.2, 0, 2.1, 11, 2.1, 16, { c: white, mat: MAT.PAINT }, { cap: false }); b.cyl(0, 11, 0, 2.1, 15.6, 0.1, 16, { c: orange, mat: MAT.PAINT }, { cap: false });
    b.cyl(0, 1.1, 0, 1.5, 2.2, 1.2, 12, steel, { cap: false, base: true }); b.cyl(0, 7.4, 0, 2.14, 8.1, 2.14, 16, { c: orange, mat: MAT.PAINT }, { cap: false });
    for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * 120 + 30, () => { b.leaf([[0, 6, 2.05], [0, 0.1, 4.2], [0, 0.1, 3.4], [0, 2.4, 2.05]], { c: orange, mat: MAT.PAINT }); b.cyl(0, 0, 3.8, 0.2, 0.3, 0.2, 6, steel); });
    for (const [y, r] of [[9.6, 0.75], [5.2, 0.55]]) b.at(0, y, 0, -41, () => b.tilt(90, 0, () => { b.revolve([[0.001, 2.19], [r, 2.17]], 14, { c: 0x8fd8ff, mat: MAT.GLOW, aux: 90, solid: false }, { side: 'in' }); b.revolve([[r, 2.18], [r + 0.16, 2.14]], 14, { c: orange, mat: MAT.PAINT, solid: false }, { side: 'in' }); }));
  });
  // solar panels, a mast and the flag
  for (let i = 0; i < 3; i++) b.at(37 + i * 4.6, HB, -15 - i * 1.2, 14, () => { b.cyl(0, 0, 0, 0.12, 1.5, 0.1, 6, steel); b.at(0, 1.6, 0, () => b.tilt(-28, 0, () => b.box(-1.9, -0.05, -1.1, 1.9, 0.05, 1.1, { c: 0x2f4a8a, mat: MAT.CHROME }, { faces: 'xXyYzZ' }))); });
  b.at(56, HB, -38, () => { b.cyl(0, 0, 0, 0.18, 9, 0.08, 6, steel); for (const y of [4, 6, 8]) b.tube([[-0.7, y, 0], [0.7, y, 0]], 0.03, steel, { seg: 3 }); b.at(0, 9.2, 0, () => b.revolve([[0.001, -0.22], [0.22, 0], [0.001, 0.22]], 8, { c: 0xff5a4a, mat: MAT.GLOW, solid: false }, { side: 'out' })); b.glow({ p: [0, 9.2, 0], c: 0xff5a4a, r: 1.6, day: true, pool: 0 }); });
  b.at(19, HB, -53, () => { b.cyl(0, 0, 0, 0.06, 3.4, 0.05, 6, steel); b.leaf([[0.05, 3.4, 0], [2.1, 3.3, 0], [2.1, 2.2, 0], [0.05, 2.3, 0]], { c: 0xf2f2f8, mat: MAT.PAINT }); b.leaf([[0.7, 2.6, 0.012], [1.05, 3.15, 0.012], [1.4, 2.6, 0.012]], { c: 0xff5a9a, mat: MAT.PAINT }); b.leaf([[0.7, 2.6, -0.012], [1.05, 3.15, -0.012], [1.4, 2.6, -0.012]], { c: 0xff5a9a, mat: MAT.PAINT }); });
  // the tower, and the lift up it
  const T = TOWER, top = HB + T.h;
  b.cyl(T.x, HB - 0.5, T.z, 1.5, top - 0.5, 1.1, 10, { c: 0xc4c9d8, mat: MAT.METAL });
  for (const y of [3, 6.5]) b.at(T.x, HB + y, T.z, () => b.revolve([[1.45, 0], [1.45, 0.3]], 12, { c: orange, mat: MAT.PAINT, solid: false }, { side: 'out' }));
  b.cyl(T.x, top - 0.6, T.z, 2.2, top, T.r, 24, { c: 0xdfe2ee, mat: MAT.PAINT, surf: SURF.METAL }, { base: true });
  b.at(T.x, top - 0.3, T.z, () => b.revolve([[T.r - 0.6, -0.02], [T.r + 0.02, 0.24]], 24, { c: 0x7fe4ff, mat: MAT.GLOW, aux: 80, solid: false }, { side: 'out' }));
  b.glow({ p: [T.x, top - 1.2, T.z], c: 0x7fe4ff, r: 2.4, pool: 14 });
}

// ---------------------------------------------------------------------------------------------- the things that move
function hopper() {
  const s = new Shape({ slot: 1, gloss: 0.5 });
  s.at(0, 0.5, 0, () => s.ball(0.46, 0.44, 0.42, 10, 7));
  s.with({ slot: 0, c: 0xfbfbfb }, () => s.at(0, 0.62, 0.34, () => s.ball(0.2, 0.2, 0.14, 9, 6)));
  s.with({ slot: 0, c: 0x1d1a22 }, () => s.at(0, 0.63, 0.47, () => s.ball(0.09, 0.1, 0.04, 8, 5)));
  s.with({ slot: 0, c: 0x1d1a22 }, () => s.at(0, 0.36, 0.4, () => s.ball(0.13, 0.025, 0.04, 8, 3)));
  for (const x of [-0.2, 0.2]) { s.rod([x * 0.8, 0.86, 0], [x * 1.7, 1.22, -0.05], 0.018); s.with({ slot: 0, c: 0xffe96a, lamp: 6 }, () => s.at(x * 1.7, 1.26, -0.05, () => s.ball(0.075, 0.075, 0.075, 7, 4))); }
  for (const x of [-0.22, 0.22]) s.at(x, 0.08, 0.08, () => s.ball(0.15, 0.09, 0.22, 7, 4));
  return s;
}
function astronaut() {
  const s = new Shape({ gloss: 0.3 }), white = 0xf1f2f8;
  for (const [x, part] of [[-0.14, PART.LEG_A], [0.14, PART.LEG_B]]) s.with({ part, c: white }, () => { s.box(x - 0.1, 0.14, -0.1, x + 0.1, 0.84, 0.1); s.with({ c: 0x8a90a6 }, () => s.box(x - 0.12, 0, -0.13, x + 0.12, 0.17, 0.2)); });
  s.with({ c: white }, () => s.body([[-0.19, 0.25, 0.8, 1.45, 0.28], [0.19, 0.25, 0.8, 1.45, 0.28]], { r: 0.12 }));
  s.with({ c: 0xaab0c4 }, () => s.box(-0.24, 0.9, -0.38, 0.24, 1.42, -0.19));
  s.with({ c: 0xf28a3c }, () => s.box(-0.14, 1.05, 0.19, 0.14, 1.3, 0.215));
  for (const x of [-0.37, 0.37]) { s.with({ c: white }, () => { s.box(x - 0.08, 0.85, -0.08, x + 0.08, 1.4, 0.08); }); s.with({ c: 0x8a90a6 }, () => s.at(x, 0.78, 0, () => s.ball(0.09, 0.1, 0.09, 6, 4))); }
  s.with({ part: PART.HEAD }, () => s.at(0, 1.72, 0, () => {
    s.with({ c: white }, () => s.ball(0.3, 0.29, 0.29, 12, 8));
    s.with({ c: 0x2a3050, gloss: 0.96 }, () => s.at(0, 0, 0.14, () => s.ball(0.22, 0.18, 0.18, 10, 7)));
    s.with({ c: 0xf28a3c }, () => s.at(0, 0.27, -0.02, () => s.cyl(0, 0.1, 0.05, 0.02, 6)));
  }));
  return s;
}
function rover() {
  const s = new Shape({ gloss: 0.5 });
  s.with({ c: 0xe7b648 }, () => s.box(-0.9, 0.55, -1.3, 0.9, 1.05, 1.3));
  s.with({ c: 0xeef0f7 }, () => s.box(-0.7, 1.05, -0.2, 0.7, 1.6, 0.9));
  s.with({ c: 0x2a3050, gloss: 0.96 }, () => s.box(-0.62, 1.15, 0.9, 0.62, 1.52, 0.93));
  s.with({ c: 0x3a3f52 }, () => { for (const x of [-1.05, 1.05]) for (const z of [-1.0, 0, 1.0]) s.at(x, 0.4, z, { roll: Math.PI / 2 }, () => s.cyl(-0.16, 0.16, 0.4, 0.4, 10)); });
  s.with({ c: 0xaeb4c6 }, () => { s.rod([-0.5, 1.05, -1.0], [-0.5, 2.4, -1.0], 0.03); s.at(-0.5, 2.45, -1.0, () => s.ball(0.3, 0.07, 0.3, 10, 4)); });
  s.with({ c: 0xff5a4a, lamp: 6 }, () => s.at(0.5, 1.7, 0.2, () => s.ball(0.09, 0.09, 0.09, 7, 4)));
  return s;
}
function dish() {
  const s = new Shape({ gloss: 0.6, part: PART.SPIN });
  const n = 14, P = (i, r, z) => { const a = i / n * TAU; return [Math.cos(a) * r, 2.6 + Math.sin(a) * r, z]; };
  for (let i = 0; i < n; i++) { s.with({ c: 0xeef0f7 }, () => { s.quad(P(i, 0.5, 0.05), P(i + 1, 0.5, 0.05), P(i + 1, 1.9, 0.75), P(i, 1.9, 0.75)); s.tri([0, 2.6, 0], P(i + 1, 0.5, 0.05), P(i, 0.5, 0.05)); }); s.with({ c: 0x8a90a6 }, () => { s.quad(P(i, 1.9, 0.72), P(i + 1, 1.9, 0.72), P(i + 1, 0.5, 0), P(i, 0.5, 0)); }); }
  s.with({ c: 0xf28a3c }, () => { s.rod([0, 2.6, 0.05], [0, 2.6, 1.5], 0.05); s.at(0, 2.6, 1.55, () => s.ball(0.16, 0.16, 0.16, 7, 4)); });
  s.with({ part: PART.BODY, c: 0x8a90a6 }, () => { s.cyl(0, 1.3, 0.28, 0.16, 8); s.cyl(1.2, 2.5, 0.12, 0.12, 6); });
  return s;
}
function satellite() {
  const s = new Shape({ gloss: 0.8 });
  s.with({ c: 0xe7b648 }, () => s.box(-0.8, -0.8, -1.1, 0.8, 0.8, 1.1));
  for (const x of [-1, 1]) s.with({ c: 0x2f4a8a }, () => { s.box(x > 0 ? 1.2 : -4.2, -0.04, -0.8, x > 0 ? 4.2 : -1.2, 0.04, 0.8); s.with({ c: 0xaeb4c6 }, () => s.rod([x * 0.8, 0, 0], [x * 1.25, 0, 0], 0.08)); });
  s.with({ c: 0xeef0f7 }, () => s.at(0, 1.15, 0, () => s.ball(0.7, 0.2, 0.7, 10, 4)));
  s.with({ c: 0xff5a4a, lamp: 6 }, () => s.at(0, 0, 1.25, () => s.ball(0.16, 0.16, 0.16, 7, 4)));
  return s;
}
function boulder(seed) {
  const s = new Shape({ gloss: 0.1, c: 0x9a9eb2 }), r = rng(seed);
  const ring = (y, q) => Array.from({ length: 6 }, (_, i) => { const a = -i / 6 * TAU, m = q * (0.7 + r() * 0.6); return [Math.cos(a) * m, y * (0.8 + r() * 0.4), Math.sin(a) * m]; });
  s.stack([ring(-0.9, 0.35), ring(-0.35, 1), ring(0.45, 0.9), ring(0.95, 0.3)], { low: true, top: true });
  return s;
}

const spawnYaw = (x, z, tx, tz) => Math.atan2(tx - x, tz - z) * 180 / Math.PI;
const RIMSPOT = [-50.5, 49.2];      // on the inside lip of the Sea of Crumpets

export const MOON = definePlace({
  id: 'moon', name: 'Little Moon', sub: 'Low gravity, big jumps, mind the edge', tag: 'Jump now, land later', kind: 'sky',
  look: ['#e4e6f2', '#585d80'], chaos: [], labelDx: -350, x: 1200, z: 1900, r: 150, floor: 1340,
  spawns: [
    { id: 'moon-pad', name: 'Moon Base', desc: 'Land at the base and look around', p: [27, HB + 0.12, -46], yaw: spawnYaw(27, -46, -22, 32) },
    { id: 'moon-rim', name: 'Sea of Crumpets', desc: 'Drop into the biggest crater on the moon', p: [RIMSPOT[0], height(...RIMSPOT), RIMSPOT[1]], yaw: spawnYaw(...RIMSPOT, -22, 32) },
  ],
  build(b, k) {
    keepGrip(k);
    const rand = rng(2061);
    ground(b, rand);
    wall(b);
    belly(b, 44, 14, { c: 0xa4a7bc, mat: MAT.GLOW, aux: 205, solid: false });
    scars(b);
    base(b, k);
    // loose boulders, out of the way of the runs
    for (let i = 0; i < 46; i++) { const a = rand() * TAU, q = 20 + rand() * 60, x = Math.sin(a) * q, z = Math.cos(a) * q; if (Math.hypot(x - BASE.x, z - BASE.z) < BASE.r + 4 || offGap(a * 180 / Math.PI) < GAPW + 6 || CRATERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * 1.05) || RAMPS.some((r) => Math.hypot(x - r.x, z - r.z) < 14) || PADS.some((p) => Math.hypot(x - p[0], z - p[1]) < 7)) continue;
      const s = 0.35 + rand() * 0.9, y = height(x, z); b.at(x, y - s * 0.3, z, rand() * 360, () => b.revolve([[s, 0], [s * 0.9, s * 0.62], [s * 0.45, s], [0.001, s * 1.05]], 5 + Math.floor(rand() * 3), { c: 0x9598ac, mat: MAT.PLAIN, solid: s > 0.9 }, { side: 'out' })); }
    // the lips of the ramps, painted so that you can aim at them
    for (const r of RAMPS) b.at(r.x, 0, r.z, r.yaw, () => { const a = r.yaw * Math.PI / 180, Y = (x, s) => height(r.x + x * Math.cos(a) + s * Math.sin(a), r.z - x * Math.sin(a) + s * Math.cos(a)) + 0.05;
      for (const [s, c] of [[-0.5, 0xffd23f], [-3, 0xff5a9a], [-5.5, 0x7fe4ff]]) for (let i = 0; i < 6; i++) { const x0 = -r.w / 2 + i * r.w / 6, x1 = x0 + r.w / 6 - 0.12; b.quad([x0, Y(x0, s - 0.35), s - 0.35], [x0, Y(x0, s), s], [x1, Y(x1, s), s], [x1, Y(x1, s - 0.35), s - 0.35], { c, mat: MAT.GLOW, aux: 120, solid: false }); }
      for (const x of [-r.w / 2 - 0.3, r.w / 2 + 0.3]) b.cyl(x, Y(x, 0) - 0.3, 0, 0.07, Y(x, 0) + 1.3, 0.05, 5, { c: 0xffd23f, mat: MAT.PAINT, solid: false }); });
    // thruster pads: straight up, a very long way
    for (const [x, z] of PADS) { const y = height(x, z); b.cyl(x, y - 1.2, z, 2.6, y + 0.22, 2.3, 18, { c: 0x6b7088, mat: MAT.METAL, surf: SURF.METAL }); b.cyl(x, y + 0.22, z, 1.6, y + 0.3, 1.45, 18, { c: 0x7fe4ff, mat: MAT.GLOW, aux: 60 }); b.glow({ p: [x, y + 1, z], c: 0x7fe4ff, r: 2, pool: 10 }); k.bounce({ p: [x, y + 0.3, z], r: 2.3, power: 11.9 }); }
    // the lift up the tower, and the long rail off the top of it down into the Sea of Crumpets
    const T = TOWER, top = HB + T.h, to = [-14, 25], dx = to[0] - T.x, dz = to[1] - T.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, way = spawnYaw(T.x, T.z, ...to);
    b.lift({ p: [16, height(16, -38), -38], r: 1.8, to: [T.x - ux * 3.4, top, T.z - uz * 3.4], yaw: way, label: 'Moon Rail' });
    const along = (s, y) => [T.x + ux * s, y, T.z + uz * s];
    const RAIL = spline([along(0.6, top + 0.6), along(T.r + 0.1, top + 0.05), along(12, top - 0.9), along(20, top - 3.4), [3, TOP + 2.6, -4], [-5, TOP - 0.6, 8], [-10, height(-10, 17) + 2.4, 17], [to[0], height(...to) + 0.8, to[1]]], 1.6).map((p, i) => [p[0], i > 8 ? Math.max(p[1], height(p[0], p[2]) + 0.75) : p[1], p[2]]);
    b.tube(RAIL.map((p) => [p[0], p[1] - 0.08, p[2]]), 0.08, { c: 0xffd23f, mat: MAT.METAL, solid: false, detail: false }, { seg: 5 });
    b.edge(RAIL, { kind: 'rail' });
    for (let i = 14; i < RAIL.length - 4; i += 9) { const [x, y, z] = RAIL[i], g = height(x, z); if (y - g > 1.2) b.cyl(x, g - 0.4, z, 0.14, y - 0.12, 0.09, 6, { c: 0xaeb4c6, mat: MAT.METAL, solid: false }); }

    // ---- somebody to talk to and three doughnuts
    const commander = new Herd(astronaut(), 1, { name: 'commander', hip: 0.82 });
    k.add(commander.mesh); k.onDispose(() => commander.dispose());
    const C = [31, HB, -37];
    k.talk({ p: C, name: 'Commander Biscuit', lines: ['Welcome to the Little Moon. Everything is lighter here, especially problems.', 'The whole rim is one big wall. Ride up it, float about, come back down. Marvellous.', 'The round blue pads are thrusters. Do try one. Do try not to scream.', 'The lift beside the tower takes you to the top of the Moon Rail.', 'Fancy the long way down? Ride out through a gap with flags. Pull your parachute.', 'The hoppers are friendly. Mostly. Do not ask them about cheese.'] });
    const mid = RAIL[Math.floor(RAIL.length * 0.55)];
    k.secret('rail', [mid[0], mid[1] + 1, mid[2]]);
    k.secret('sky', [PADS[0][0], height(...PADS[0]) + 20.5, PADS[0][1]]);
    k.secret('spire', [CRATERS[0].x, height(CRATERS[0].x, CRATERS[0].z) + 1.6, CRATERS[0].z]);

    const hops = new Herd(hopper(), 16, { name: 'hoppers', hip: 0.2 }), buggy = new Herd(rover(), 1, { name: 'rover' }), radar = new Herd(dish(), 1, { name: 'dish' }), sat = new Herd(satellite(), 1, { name: 'satellite' }),
      rocks = [new Herd(boulder(3), 9, { name: 'asteroids', crease: 30 }), new Herd(boulder(11), 9, { name: 'asteroids2', crease: 30 })];
    for (const h of [hops, buggy, radar, sat, ...rocks]) { k.add(h.mesh); k.onDispose(() => h.dispose()); }
    const HOMES = [[2, -46], [-30, -8], [-72, -16], [18, 46], [56, -58], [-30, 70], [30, 62], [-52, 46], [76, 24], [-16, -46], [10, 30], [-40, 22], [-10, 44], [44, 30], [50, 4], [-20, 6]];
    const HOP = HOMES.map(([x, z], i) => ({ cx: x, cz: z, R: 2 + (i % 4), a: i * 2.4, w: (i % 2 ? 1 : -1) * (0.14 + (i % 3) * 0.05), T: 2.4 + (i % 5) * 0.3, H: 1.6 + (i % 4) * 0.7, x, z, y: 0, s: 0.8 + (i % 3) * 0.25, tint: [0x8be05a, 0x5ad9c0, 0xc58bff, 0xff9ac0][i % 4], cool: 0, squash: 0 }));
    let clock = 0;
    k.onLife((dt, t, c) => {
      clock = t;
      commander.set(0, k.x + C[0], C[1] + Math.max(0, Math.sin(t * 1.1)) ** 2 * 0.35, k.z + C[2], Math.atan2(c.p[0] - k.x - C[0], c.p[2] - k.z - C[2]), { rate: 1, amp: 0.2 }); commander.flush(1);
      HOP.forEach((h, i) => {
        const a = h.a + t * h.w, f = (t / h.T + h.a) % 1, air = f < 0.72 ? 4 * (f / 0.72) * (1 - f / 0.72) : 0;
        h.x = h.cx + Math.cos(a) * h.R; h.z = h.cz + Math.sin(a) * h.R; h.y = height(h.x, h.z) + air * h.H; h.squash = Math.max(0, h.squash - dt * 2); h.cool -= dt;
        hops.set(i, k.x + h.x, h.y - h.squash * 0.15, k.z + h.z, Math.atan2(-Math.sin(a) * h.w, Math.cos(a) * h.w), { scale: h.s * (1 - h.squash * 0.2) * (air ? 1 : 0.94), rate: 7, phase: i, amp: air ? 0.7 : 0.2, tint: h.tint, pitch: air ? (f < 0.36 ? 0.22 : -0.22) : 0 });
      }); hops.flush(HOP.length);
      const ra = t * 0.2, rx = 44 + Math.cos(ra) * 24, rz = 30 + Math.sin(ra) * 24, ahead = height(rx - Math.sin(ra) * 1.2, rz + Math.cos(ra) * 1.2), behind = height(rx + Math.sin(ra) * 1.2, rz - Math.cos(ra) * 1.2);
      buggy.set(0, k.x + rx, height(rx, rz), k.z + rz, Math.atan2(-Math.sin(ra), Math.cos(ra)), { pitch: Math.atan2(ahead - behind, 2.4) }); buggy.flush(1);
      radar.set(0, k.x + 56, HB, k.z - 19, 0, { rate: 0.35, phase: 0 }); radar.flush(1);
      sat.set(0, k.x + Math.cos(t * 0.07) * 74, TOP + 34 + Math.sin(t * 0.13) * 5, k.z + Math.sin(t * 0.07) * 74, -t * 0.07, { scale: 1.3, roll: Math.sin(t * 0.2) * 0.3 }); sat.flush(1);
      rocks.forEach((herd, m) => { for (let i = 0; i < 9; i++) { const n = i * 2 + m, a = n * 0.349 + t * (0.03 + (n % 3) * 0.008), q = 148 + ((n * 37) % 44); herd.set(i, k.x + Math.cos(a) * q, TOP - 60 + ((n * 53) % 90) + Math.sin(t * 0.3 + n) * 3, k.z + Math.sin(a) * q, t * 0.2 + n, { scale: 1.2 + (n % 5) * 0.9, pitch: t * 0.13 * (n % 2 ? 1 : -1) + n, roll: t * 0.09 + n }); } herd.flush(9); });
    });
    // low gravity, for as long as you are here; and hoppers give you a leg up
    let on = false, said = 0;
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p, here = Math.hypot(p[0] - k.x, p[2] - k.z) < 172 && p[1] > 1385 && p[1] < 1745;
      if (here) { sk.grav = GRAV; if (!on && clock > said) { said = clock + 60; c.toast?.('Low gravity', 'up'); } } else if (on) sk.grav = 1;
      on = here;
      // the moon reels you back in if a jump would carry you over the wall; through the gaps it lets you go
      if (here && (sk.mode === 'air' || sk.foot?.air > 0) && p[1] > TOP - 30) {
        const dx = p[0] - k.x, dz = p[2] - k.z, r = Math.hypot(dx, dz);
        if (r > 68 && r < 135 && offGap(Math.atan2(dx, dz) * 180 / Math.PI) > GAPW + 2) { const pull = Math.min(11, (r - 68) * 0.45) * dt; sk.v[0] -= dx / r * pull; sk.v[2] -= dz / r * pull; }
      }
      if (!here || sk.mode === 'bail' || sk.mode === 'air' || sk.foot?.horse) return;
      for (const h of HOP) {
        if (h.cool > 0 || Math.abs(p[1] - h.y) > 1 || Math.hypot(p[0] - k.x - h.x, p[2] - k.z - h.z) > 0.9 * h.s) continue;
        h.cool = 1.5; h.squash = 1;
        if (sk.foot) { sk.v[1] = 8; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = p[1]; } else { sk._launch(false); sk.v[1] = 8; }
        c.sound?.('boing', { speed: 14 }); c.kick?.(0.15);
        break;
      }
    });
  },
  far(b) {
    const S = { c: 0xc2c5d6, mat: MAT.GLOW, aux: 190, solid: false };
    const P = wallProfile(), [lr, ly] = P[P.length - 1];
    b.revolve([[0.01, TOP], [40, top(40)], [WALL0, top(WALL0)], [lr, ly], [lr + 1.4, ly], [EDGE, YB]], 24, S, { side: 'in' });
    belly(b, 24, 8, { ...S, c: 0xa8abc0 });
    for (const c of CRATERS.slice(0, 4)) { const y = skin(c.x, c.z); b.at(c.x, y + 1.2, c.z, () => b.revolve([[0.01, 0], [c.r * 0.8, 0.02]], 10, { ...S, c: 0x8d90a8 }, { side: 'in' })); }
    scars(b, 9);
    b.at(45, HB, -41, () => b.revolve([[6, 0], [3, 5], [0.01, 6]], 8, { c: 0xffffff, mat: MAT.GLOW, aux: 60, solid: false }, { side: 'out' }));
  },
});
