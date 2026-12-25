// The Glazed: a colossal frosted ring donut lying on a diner counter. The top is a circular half-pipe, the hole is a steep
// bowl with a doorway bitten through to the street, and a coffee cup pours riders into the ring.
//
// The donut is one cross-section swept round D. phi in degrees (0 = south, 90 = east), r in metres from the middle.
import { circle, frames, mixCol, shade } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { PLOTS } from '../layout.js';
import { blobGlow, post } from '../props.js';
import { DEG, TAU, clamp, lerp, noise2, rng, smooth, smoothstep } from '../../core/math.js';
import { paint, strip } from './deepdish.js';

const P = PLOTS.glazed, D = [-160, 160], TOP = 5, GROOVE = 2.4, BITE = 315, GAP = 2.1, CURVE = 1.9;
const POUR = 169, DRIP = 45, SLIDES = [0, 90, 262];                       // where the coffee comes in, the easy way up, the steep slides
const PINK = PAL.hotPink, FROSTING = 0xff7fb0, DOUGH = 0xdf9f55, COFFEE = 0x6b4027, CREAM = 0xfbf1df, MINT = 0x8fd6c4;
const SPRINKLES = [0xffd23f, 0x25c0b7, 0xffffff, 0x7a5cff, 0xff7f3b, 0x9be15d];
const icing = { c: FROSTING, mat: MAT.FROST }, dough = { c: DOUGH, mat: MAT.SAND, surf: SURF.CONCRETE };

const near = (phi, at, flat, soft) => 1 - smoothstep(flat, flat + soft, Math.abs(((phi - at + 540) % 360) - 180));
const pourIn = (phi) => near(phi, POUR, 20, 16), openUp = (phi) => near(phi, DRIP, 6, 13), drip = (phi) => near(phi, DRIP, 7, 12), slide = (phi) => Math.max(...SLIDES.map((s) => near(phi, s, 5.5, 6)));
const polar = (phi, r, y) => [r * Math.sin(phi * DEG), y, r * Math.cos(phi * DEG)];
const arcTo = (R, deg, t) => [R * Math.sin(deg * DEG * t), R * (1 - Math.cos(deg * DEG * t))];

// ---------------------------------------------------------------- cross-section, piece by piece; t runs outwards from the hole
const HOLE_R = 4.4, HOLE_A = 82, HOLE_LIP = 10.5, IN = 11.4, OUT = 21.6, GR = 3.4, GA = 76;
const holeWall = (phi, t) => { const [d1, y1] = arcTo(HOLE_R, HOLE_A, 1), x = (TOP - y1) / Math.tan(HOLE_A * DEG), r0 = HOLE_LIP - x - d1; if (t < 0.8) { const [d, y] = arcTo(HOLE_R, HOLE_A, t / 0.8); return [r0 + d, y]; } return [r0 + d1 + x * (t - 0.8) * 5, lerp(y1, TOP, (t - 0.8) * 5)]; };
const rise = arcTo(GR, GA, 1), slack = TOP - GROOVE - rise[1], lean = slack / Math.tan(GA * DEG), RUN = rise[0] + lean;
/** Groove: inner wall 0-0.4, floor 0.4-0.5, outer wall 0.5-1. The outer wall relaxes into a gentle slope at the flares. */
function groove(phi, t) {
  if (t < 0.4) { const q = 1 - t / 0.4; if (q > 0.85) { const k = (q - 0.85) / 0.15; return [IN + RUN - rise[0] - lean * k, GROOVE + rise[1] + slack * k]; } const [d, y] = arcTo(GR, GA, q / 0.85); return [IN + RUN - d, GROOVE + y]; }
  if (t < 0.5) return [lerp(IN + RUN, OUT - RUN, (t - 0.4) * 10), GROOVE];
  const A = lerp(lerp(GA, 30, pourIn(phi)), 22, openUp(phi)), q = (t - 0.5) * 2, [d1, y1] = arcTo(GR, A, 1), r0 = OUT - RUN; if (q < 0.85) { const [d, y] = arcTo(GR, A, q / 0.85); return [r0 + d, GROOVE + y]; }
  const k = (q - 0.85) / 0.15; return [r0 + d1 + (TOP - GROOVE - y1) / Math.tan(A * DEG) * k, lerp(GROOVE + y1, TOP, k)];
}
/** From the outer lip over the shoulder to the counter: plump donut, steep slide or long easy drip. */
function shoulder(phi, t) {
  const [r0] = groove(phi, 1), g = drip(phi), s = slide(phi) * (1 - g);
  const ramp = (R, up, down, q) => { const k = clamp(q / 0.5, 0, 1), a = lerp(up, -down, k) * DEG, u = up * DEG, x = R * (Math.sin(u) - Math.sin(a)), y = R * (Math.cos(a) - Math.cos(u)); if (q <= 0.5) return [x, TOP + y]; const m = (q - 0.5) * 2; return [x + (TOP + y) / Math.tan(down * DEG) * m, (TOP + y) * (1 - m)]; };
  const a = clamp((t - 0.18) / 0.62, 0, 1) * Math.PI / 2, plump = t < 0.18 ? [t / 0.18 * 1.3, TOP + 0.1 * Math.sin(Math.PI * t / 0.36)] : [1.3 + 3.1 * Math.sin(a), t < 0.8 ? 1.4 + 3.7 * Math.cos(a) : 1.4 * (1 - (t - 0.8) * 5)];
  let p = plump; if (g > 0) { const q = ramp(4, 22, 20, t); p = [lerp(p[0], q[0], g), lerp(p[1], q[1], g)]; }
  if (s > 0) { const q = t < 0.12 ? [t / 0.12 * 1.3, TOP] : ((w) => [1.3 + w[0], w[1]])(ramp(3, 0, 29, (t - 0.12) / 0.88)); p = [lerp(p[0], q[0], s), lerp(p[1], q[1], s)]; }
  return [r0 + p[0], p[1]];
}
/** Half-width of the bite at height y: the bitten faces curve out to meet the counter. */
const biteAt = (y) => GAP - (y < CURVE ? CURVE - Math.sqrt(Math.max(0, CURVE * CURVE - (CURVE - y) ** 2)) : 0);
/** Point of a piece at u (0..1 all the way round, starting and ending at the bite), with take-off lips at the bite and two rollers to pump. */
function on(piece, u, t) {
  const rough = BITE + 360 * u, [r, y] = piece(rough, t), a0 = Math.asin(biteAt(y) / r) / DEG, phi = BITE + lerp(a0, 360 - a0, u);
  let h = y; if (piece === groove) { const w = 1 - smooth((y - GROOVE) / (TOP - GROOVE)), off = Math.abs(((phi - BITE + 540) % 360) - 180), d = off < 60 ? r * Math.sin(off * DEG) - GAP : 99; h += w * 0.82 * clamp(1 - d / 3.7, 0, 1) ** 2; for (const c of [262, 100]) { const q = Math.abs(((phi - c + 540) % 360) - 180) / 9; if (q < 1) h += w * 0.17 * (1 + Math.cos(Math.PI * q)); } }
  return polar(phi, r, h);
}

function donut(b) {
  const N = 108, up = [0, 1, 0], at = (piece, map = (v) => v) => (u, v) => on(piece, u, map(v));
  const pinks = (x, y, z) => mixCol(mixCol(FROSTING, PINK, smoothstep(0.62, 0.35, noise2(x * 0.16 + 5, z * 0.16)) * 0.75), 0xffc4da, smoothstep(0.62, 0.8, noise2(x * 0.3, z * 0.3 + 9)) * 0.8), baked = (x, y, z) => mixCol(mixCol(0xf6d59a, DOUGH, smoothstep(0.6, 2.2, Math.abs(y - 2.1))), 0xa9672c, clamp(noise2(x * 0.5, z * 0.5) * 1.3 - 0.55, 0, 0.6));
  paint(b, b.grid(N, 7, at(holeWall), dough, { up: (p) => [-p[0], 4, -p[2]] }), (x, y, z) => mixCol(baked(x, y, z), FROSTING, smoothstep(3.3, 4.4, y + noise2(x * 0.7, z * 0.7) * 1.4 - 0.5)));
  b.grid(N, 1, (u, v) => on((phi) => [lerp(HOLE_LIP, IN, v), TOP], u, 0), { ...icing, c: 0xff9cc2 }, { up });
  const G = [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.35, 0.4, 0.5, 0.55, 0.61, 0.67, 0.73, 0.79, 0.86, 0.925, 1], S = [0, 0.09, 0.18, 0.3, 0.42, 0.52, 0.64, 0.8, 1], pick = (T) => (v) => { const k = Math.min(T.length - 2, Math.floor(v * (T.length - 1) + 1e-9)); return lerp(T[k], T[k + 1], v * (T.length - 1) - k); };
  paint(b, b.grid(N, G.length - 1, at(groove, pick(G)), icing, { up }), pinks);
  // Frosting covers the shoulder everywhere the ride goes; elsewhere it stops in drips and the dough shows.
  paint(b, b.grid(N, S.length - 1, at(shoulder, pick(S)), icing, { up: (p) => [p[0], 30, p[2]] }), (x, y, z) => { const phi = Math.atan2(x - D[0], z - D[1]) / DEG, soft = Math.max(drip(phi), slide(phi)); return soft > 0.35 ? pinks(x, y, z) : y > 4.4 ? FROSTING : baked(x, y, z); });
  // Thick pink drips hanging over the plain dough.
  const edge = (phi) => 3.3 + 0.5 * Math.sin(phi * 0.21) - 1.5 * smoothstep(0.1, 0.9, 0.5 + 0.5 * Math.sin(phi * 0.62 + Math.sin(phi * 0.09) * 1.5)) * (0.65 + 0.35 * Math.sin(phi * 0.17 + 2));
  for (const [a, c] of [[BITE + 7.5, 360 - 9.5], [360 + 9.5, 360 + DRIP - 15], [DRIP + 15, 81], [99, 253.5], [270.5, BITE - 7.5]]) { const n = Math.round((c - a) / 2); for (const [k0, k1, lift] of [[0, 1, 0.12], [1, 1.02, 0]]) b.grid(n, k0 ? 1 : 3, (u, v) => { const phi = lerp(a, c, u), y1 = edge(phi), y = lerp(4.85, y1, k0 ? 1 : v), s = clamp((y - 1.4) / 3.7, 0, 1), r = groove(phi, 1)[0] + 1.3 + 3.1 * Math.sqrt(1 - s * s); return polar(phi, r + (k0 ? 0.12 * (1 - v) : lift * Math.min(1, v * 5)), y - (k0 ? 0.1 * v : 0)); }, { ...icing, solid: false, c: k0 ? shade(PINK, 0.8) : PINK }, { up: (p) => (k0 ? [0, -1, 0] : p) }); }
  // Bitten faces: soft crumb, curved at the bottom so a slow roller can drop in.
  const cols = [...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [holeWall, t]), ...G.map((t) => [groove, t]), ...S.slice(1).map((t) => [shoulder, t])], M = cols.length - 1;
  for (const s of [-1, 1]) b.at(0, 0, 0, BITE, () => {
    const top = cols.map(([f, t]) => { const p = on(f, s > 0 ? 0 : 1, t), r = f(BITE, t)[0]; return [r, p[1]]; }), ids = b.grid(M, 9, (u, v) => { const [r, h] = top[Math.round(u * M)], y = h < CURVE ? h * v : v < 0.75 ? CURVE * (1 - Math.cos(v / 0.75 * Math.PI / 2)) : lerp(CURVE, h, (v - 0.75) * 4), x = biteAt(y), m = y < CURVE ? (CURVE - y) / CURVE : 0; return [s * x, y, Math.sqrt(Math.max(0, r * r - x * x)), -s * Math.sqrt(1 - m * m), m, 0]; }, { c: 0xf4cf94, mat: MAT.SAND, surf: SURF.CONCRETE });
    paint(b, ids, (x, y, z) => mixCol(0xf8dba6, 0xd99a55, clamp(noise2(x * 1.1, z * 1.1 + y) * 1.4 - 0.4, 0, 0.8)));
    b.coping(G.filter((t) => t >= 0.35 && t <= 0.56).map((t) => { const [r] = groove(BITE, t), p = on(groove, s > 0 ? 0 : 1, t); return [s * GAP, p[1], Math.sqrt(r * r - GAP * GAP)]; }), [-s, 0], { r: 0.05, c: CREAM });
  });
  // Lips to grind all the way round.
  const lip = (f, a, c, sg) => { const n = Math.ceil((c - a) / 3), q = Array.from({ length: n + 1 }, (_, i) => { const phi = lerp(a, c, i / n); return polar(phi, ...f(phi)); }); b.tube(q, 0.06, { c: CREAM, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); b.coping(q, q.map((p) => [p[0] * sg, p[2] * sg]), { draw: false }); }, aw = Math.asin(GAP / IN) / DEG, wide = (at, w) => [at - w, at + w];
  lip(() => [HOLE_LIP, TOP], BITE - 360 + 17, BITE - 17, -1); lip(() => [IN, TOP], BITE - 360 + aw + 0.5, BITE - aw - 0.5, 1);
  const cut = [BITE - 360 + 8.5, ...wide(DRIP, 12), ...wide(POUR, 26), BITE - 8.5]; for (let i = 0; i < 6; i += 2) lip((phi) => groove(phi, 1), cut[i], cut[i + 1], -1);
  b.guide(Array.from({ length: 73 }, (_, i) => polar(BITE - 345 + i * 330 / 72, 16.5, GROOVE)), { r: 5, k: 0.6 });
}

// ---------------------------------------------------------------- sprinkles
/** Rounded sugar stick between two points. */
function stick(b, p, q, r, c, o = {}) { const d = [0, 1, 2].map((k) => q[k] - p[k]), l = Math.hypot(...d), st = { c, mat: MAT.FROST, ...o }; b.tube([p, q], r, st, { seg: 8, caps: false }); for (const s of [1, -1]) cap(b, s > 0 ? q : p, d.map((v) => v / l * s), r, st); }
function cap(b, p, d, r, st) { const h = Math.hypot(d[0], d[2]), l = h > 1e-3 ? [d[2] / h, 0, -d[0] / h] : [1, 0, 0], u = [d[1] * l[2] - d[2] * l[1], d[2] * l[0] - d[0] * l[2], d[0] * l[1] - d[1] * l[0]]; b.grid(8, 3, (i, j) => { const a = i * TAU, t = j * Math.PI / 2, n = [0, 1, 2].map((k) => (l[k] * Math.cos(a) + u[k] * Math.sin(a)) * Math.cos(t) + d[k] * Math.sin(t)); return [...n.map((v, k) => p[k] + v * r), ...n]; }, st); }
/** Half-buried sprinkle to grind along its back. */
function sugarLedge(b, len, c, r = 0.45) { stick(b, [0, 0, 0], [0, 0, len], r, c); b.edge([[0, r, 0.1], [0, r, len - 0.1]], { kind: 'ledge', surf: SURF.WOOD }); }
/** Sprinkle rail held up by two short ones. */
function sugarRail(b, len, c, y0, y1 = y0) { stick(b, [0, y0 - 0.09, 0], [0, y1 - 0.09, len], 0.09, c, { solid: false }); b.edge([[0, y0, 0], [0, y1, len]], { kind: 'rail', surf: SURF.WOOD }); for (const t of [0.12, 0.88]) b.cyl(0, 0, len * t, 0.07, lerp(y0, y1, t) - 0.15, 0.07, 6, { c: 0xffffff, mat: MAT.FROST, solid: false }, { cap: false }); }
/** Flat sprinkles set into the icing. */
function scatter(b) {
  const q = rng(12), put = (piece, u, t, L, c) => { const p = on(piece, u, t), a = on(piece, u + 1e-3, t), d = on(piece, u, t + 1e-3), x = a.map((v, i) => v - p[i]), z = d.map((v, i) => v - p[i]); let n = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const nl = Math.hypot(...n) * (n[1] < 0 ? -1 : 1); n = n.map((v) => v / nl); const xl = Math.hypot(...x), e = x.map((v) => v / xl), f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], A = q() * TAU, w = L * 0.3; b.poly([[-1, 0], [-0.75, -1], [0.75, -1], [1, 0], [0.75, 1], [-0.75, 1]].map(([i, j]) => { const s = i * L * Math.cos(A) - j * w * Math.sin(A), r = i * L * Math.sin(A) + j * w * Math.cos(A); return [0, 1, 2].map((k) => p[k] + e[k] * s + f[k] * r + n[k] * 0.035); }), { c, mat: MAT.FROST, solid: false }); };
  for (let i = 0; i < 126; i++) put(groove, q.range(0.02, 0.98), q.pick([0.12, 0.2, 0.3, 0.45, 0.45, 0.62, 0.72, 0.8]) + q.range(-0.03, 0.03), q.range(0.28, 0.42), SPRINKLES[i % 6]);
  for (let i = 0; i < 60; i++) { const phi = q() * 360, u = (phi - BITE + 720) % 360 / 360, wide = Math.max(drip(phi), slide(phi)) > 0.9; put(shoulder, u, wide ? q.range(0.2, 0.9) : 0.09, 0.4, SPRINKLES[i % 6]); }
}

// ---------------------------------------------------------------- the coffee cup and its pour
const CUP = polar(135, 34.6, 0), CUP_R = 4.9, BREW = 9.8;
/** Centre line of the pour: a turn on the coffee, three quarters of the way round the cup, then across to the ring. */
function pourLine() {
  const pts = [], LR = 6.75;
  for (let i = 0; i <= 52; i++) { const t = i * 370 / 52, a = 685 - t, r = lerp(2.6, LR, smooth(t / 95)), y = BREW + 0.02 - 3.1 * smoothstep(70, 420, t) - Math.max(0, t - 80) * 0.0025; const p = polar(a, r, y); pts.push([CUP[0] + p[0], p[1], CUP[2] + p[2]]); }
  const y0 = pts[pts.length - 1][1], r0 = 34.6 - LR; for (let i = 1; i <= 10; i++) { const k = i / 10, phi = 135 + 20 * k, r = lerp(r0, 23.35, k ** 1.7); pts.push(polar(phi, r, lerp(y0, grooveY(phi, r) - 0.03, k))); }
  return pts;
}
/** Height of the ring's outer wall under a point; inside the pour flare it is a plain slope. */
function grooveY(phi, r) { let lo = 0.5, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (groove(phi, m)[0] < r) lo = m; else hi = m; } return groove(phi, lo)[1]; }
function coffee(b) {
  const [x, , z] = CUP, china = { c: 0xfdf7ea, mat: MAT.FROST, surf: SURF.NORIDE }, line = pourLine(), F0 = frames(line), n = F0.length, F = frames(line, { bank: (s, i) => -13 * smoothstep(8, 22, i) * (1 - smoothstep(n - 16, n - 5, i)) });
  b.at(x, 0, z, () => {
    b.revolve([[5.6, 0], [6.3, 0.18], [6.35, 0.26], [5.4, 0.2], [3.6, 0.12]], 24, { ...china, c: TEAL, surf: SURF.CONCRETE }, { side: 'out' });                           // saucer
    b.revolve([[3.1, 0.1], [3.5, 0.5], [4.3, 1.8], [4.75, 4], [CUP_R - 0.05, 6.8], [CUP_R - 0.05, BREW - 0.35]], 24, china, { side: 'out' });
    b.revolve([[4.32, 1.8], [4.77, 4]], 24, { ...china, c: TEAL, solid: false }, { side: 'out' }); b.revolve([[4.79, 4.35], [4.82, 4.75]], 24, { ...china, c: PINK, solid: false }, { side: 'out' });
    b.deck(circle(CUP_R - 0.02, 24), [], BREW, { c: COFFEE, mat: MAT.FROST });
    // Rim, open where the pour leaves.
    const a0 = 235 * DEG, a1 = (235 + 262) * DEG; b.revolve([[CUP_R - 0.05, BREW - 0.4], [CUP_R + 0.12, BREW + 0.75], [CUP_R, BREW + 0.86], [CUP_R - 0.14, BREW + 0.75], [CUP_R - 0.16, BREW - 0.05]], 26, china, { a0: a1 - TAU, a1: a0, side: 'out' });
    // Latte art: a cream donut with a bite out of it, of course.
    strip(b, Array.from({ length: 22 }, (_, i) => { const a = (150 + i * 14) * DEG; return [1.9 * Math.sin(a), 1.9 * Math.cos(a)]; }), 0.9, BREW + 0.05, { c: 0xe9c79a, mat: MAT.FROST }); strip(b, Array.from({ length: 27 }, (_, i) => { const a = i / 27 * TAU; return [3.7 * Math.sin(a), 3.7 * Math.cos(a)]; }), 0.16, BREW + 0.045, { c: 0xb98556, mat: MAT.FROST }, true);
    b.at(0, 0, 0, 262, () => b.tube([[0, 7, CUP_R - 0.3], [0, 7.1, 5.9], [0, 6.6, 7], [0, 5.2, 7.5], [0, 3.7, 7], [0, 2.7, 5.8], [0, 2.5, 4.3]], 0.42, { ...china, solid: false }, { seg: 8, caps: false }));
    // Steam: soft curls that glow a little after dark.
    for (const [sx, sz, h] of [[-1.6, -2, 5], [1.5, -2.8, 6.4], [2.6, 0.4, 4.6]]) { const w = (t) => 0.35 * Math.sin(Math.PI * t) + 0.04; b.grid(1, 9, (u, v) => { const bend = Math.sin(v * 7 + sx) * 0.5 * v; return [sx + bend + (u - 0.5) * 2 * w(v), BREW + 0.6 + h * v, sz + bend * 0.4, 0, 0, 1]; }, { c: 0xffffff, mat: MAT.GLOW, aux: 120, solid: false }); }
  });
  // The pour itself: a shallow chute with a raised outer bank, dark on top and cream along the edge.
  const wall = Array.from({ length: 6 }, (_, k) => { const a = k / 5 * 68 * DEG; return [1.3 + 1.35 * Math.sin(a), 1.35 * (1 - Math.cos(a))]; }), fade = (i) => smoothstep(4, 14, i) * (1 - smoothstep(n - 12, n - 3, i)), prof = (s, i) => [...wall.slice().reverse().map(([p, q]) => [lerp(1.3 + (p - 1.3) * 0.45, p, fade(i)), q * fade(i)]), [0, 0], [-1.6, 0], [-1.85, 0.12 * fade(i)]];
  b.sweep(F, prof, { c: COFFEE, mat: MAT.FROST }); const rim = (s, i) => prof(s, i)[0], last = (s, i) => prof(s, i)[8], thick = (i) => 0.42 * (1 - smoothstep(n - 9, n - 1, i));
  b.sweep(F, (s, i) => { const [p, q] = rim(s, i); return [[p + 0.1, q - 0.06 - thick(i)], [p + 0.14, q + 0.02], [p, q]]; }, { c: CREAM, mat: MAT.FROST, surf: SURF.NORIDE }, { smooth: false });
  b.sweep(F, (s, i) => [[rim(s, i)[0] + 0.1, rim(s, i)[1] - 0.06 - thick(i)], [1.4, -thick(i)], [last(s, i)[0], last(s, i)[1] - thick(i)]], { c: shade(COFFEE, 0.7), mat: MAT.FROST, surf: SURF.NORIDE }, { flip: true });
  b.sweep(F, (s, i) => { const [p, q] = last(s, i); return [[p, q], [p - 0.02, q - thick(i)]]; }, { c: CREAM, mat: MAT.FROST, surf: SURF.NORIDE }, { smooth: false });
  b.guide([...line.filter((_, i) => i % 3 === 1), ...[[160, 21.2], [167, 19]].map(([phi, r]) => polar(phi, r, grooveY(phi, r)))], { r: 3, k: 0.85 });
}
const TEAL = PAL.turquoise;

// ---------------------------------------------------------------- the counter
function counter(b) {
  b.quad([P.x0, 0, P.z1], [P.x1, 0, P.z1], [P.x1, 0, P.z0], [P.x0, 0, P.z0], { c: CREAM, mat: MAT.CONCRETE });
  const n = 20, w = (P.x1 - P.x0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = P.x0 + i * w, z = P.z0 + j * w, r = Math.hypot(x + w / 2 - D[0], z + w / 2 - D[1]); if ((i + j) & 1 && !(r > 9 && r < 22)) b.quad([x, 0.014, z + w], [x + w, 0.014, z + w], [x + w, 0.014, z], [x, 0.014, z], { c: MINT, mat: MAT.CONCRETE, solid: false }); }
  // Coffee Run: along the north side, over a spill, onto the lid of a take-away box.
  b.at(-162, 0, 129.6, 270, () => {
    const k = b.kicker({ w: 3.4, h: 0.95, angle: 27, style: { c: 0xffd23f, mat: MAT.FROST }, sideStyle: { c: 0xf0a92e, mat: MAT.FROST } }), z = k.len;
    b.deck(Array.from({ length: 16 }, (_, i) => { const a = TAU * i / 16; return [Math.sin(a) * (1.6 + 0.3 * Math.sin(a * 3)), z + 2.7 + Math.cos(a) * (1.9 + 0.25 * Math.sin(a * 4))]; }), [], 0.03, { c: COFFEE, mat: MAT.FROST, solid: false });
    b.gap({ name: 'Coffee Run', pts: 400, a: [-2, 0.3, z - 1.6, 2, 3, z + 0.6], b: [-4, -0.5, z + 4.6, 4, 3.6, z + 16] });
  });
  b.at(-180.4, 0, 131.3, 270, () => {
    const box = { c: 0xfde3ec, mat: MAT.PAINT }, side = { ...box, c: PINK }; b.bank({ w: 7.4, len: 5.6, h: 3, deck: 2.6, style: box, sideStyle: side });
    for (const s of [-1, 1]) { b.profile(s * 3.7 - 0.3, s * 3.7 + 0.3, [[-0.4, 0.42], [0.35, 0.42], [5.7, 3.42], [8.2, 3.42]], { base: (q) => clamp(q / 5.6, 0, 1) * 3, style: { c: PINK, mat: MAT.PAINT }, grind: 'xX' }); }
    for (let i = 1; i < 6; i++) { const q = i / 6, dx = 0.35; b.quad([-3.3, 3 * q + 0.02, 5.6 * q], [-3.3, 3 * q + 0.02 + 0.19, 5.6 * q + dx], [3.3, 3 * q + 0.02 + 0.19, 5.6 * q + dx], [3.3, 3 * q + 0.02, 5.6 * q], { c: i & 1 ? PINK : TEAL, mat: MAT.PAINT, solid: false }); }
    b.at(0, 3, 7.6, 0, () => b.sign({ text: 'ONE DOZEN\nREGRETS', w: 5.6, h: 1.9, style: { bg: '#ff4f8b', fg: '#fff3dc', border: '#fff3dc' }, both: true, solid: true, res: 0.6 }));
  });
  // Sugar to grind and hop, spread along the sides.
  b.at(-129.8, 0, 152, 0, () => sugarLedge(b, 6, 0x7a5cff)); b.at(-130, 0, 170, 0, () => sugarRail(b, 7, 0xffd23f, 0.45)); b.at(-190, 0, 144, 0, () => sugarLedge(b, 5, 0xff7f3b, 0.38)); b.at(-190, 0, 166, 0, () => sugarRail(b, 8, 0x25c0b7, 0.75, 0.32)); b.at(-150, 0, 190.6, 90, () => sugarLedge(b, 6, 0x25c0b7, 0.36)); b.at(-175, 0, 188.2, 90, () => sugarLedge(b, 5, 0xffd23f));
  // Candles stand in for street lamps.
  const candle = (x, z, c, h = 5) => b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.16, h, 0.13, 7, { c, mat: MAT.FROST, solid: false }); for (let k = 0; k < 3; k++) b.cyl(0, 0.5 + k * 1.5, 0, 0.17, 1.05 + k * 1.5, 0.165, 6, { c: 0xffffff, mat: MAT.FROST, solid: false, detail: true }, { cap: false }); post(b, 0.16, 2.4); blobGlow(b, 0, h + 0.36, 0, 0.26, 0xffb648); b.glow({ p: [0, h + 0.36, 0], c: 0xffb25c, r: 2.2, pool: 15 }); });
  [[-191.5, 128.5], [-151, 127.8], [-191.6, 160], [-191.6, 181], [-168, 191.6], [-134, 191.7], [-128.4, 164], [-128.5, 145.5]].forEach(([x, z], i) => candle(x, z, SPRINKLES[i % 6]));
  b.at(-174, 0, 191.2, 180, () => { for (const s of [-1, 1]) { stick(b, [s * 5.4, 0.3, 0], [s * 5.4, 6.2, 0], 0.32, s > 0 ? 0xffd23f : TEAL, { solid: false }); b.at(s * 5.4, 0, 0, () => post(b, 0.3, 2.4)); } b.at(0, 3.4, -0.1, () => b.sign({ text: 'THE GLAZED', w: 10.4, h: 2.4, style: { bg: '#ff4f8b', fg: '#fff3dc', border: '#ffd23f' }, glow: true, both: true })); });
}

export function build(b) {
  b.at(D[0], 0, D[1], () => {
    donut(b); scatter(b); coffee(b);
    // Birthday candles would be too much, but lamps in the icing are just right.
    for (const phi of [20, 68, 110, 200, 240, 285, 335]) { const p = polar(phi, 22.4, TOP); b.at(...p, () => { b.cyl(0, 0, 0, 0.12, 1.7, 0.1, 6, { c: 0xffffff, mat: MAT.FROST, solid: false }, { cap: false }); blobGlow(b, 0, 1.95, 0, 0.27, 0xffc46a); b.glow({ p: [0, 1.95, 0], c: 0xffbc6a, r: 1.8, pool: 13 }); }); }
    for (const phi of [135, 45, 225]) { const p = polar(phi, 4.4, 0.03); b.deck(circle(0.45, 12, p[0], p[2]), [], 0.03, { c: 0xffd9a0, mat: MAT.GLOW, solid: false }); b.glow({ p: [p[0], 0.4, p[2]], c: 0xffc06a, r: 1.4, pool: 9 }); }
    b.at(0, 0, 0, BITE, () => { b.gap({ name: 'Mind the Bite', pts: 700, a: [-7, 2, 13.5, -1.5, 6, 19.5], b: [1.7, 1.5, 13, 9.5, 5, 20.5] }); b.gap({ name: 'Mind the Bite', pts: 700, a: [1.5, 2, 13.5, 7, 6, 19.5], b: [-9.5, 1.5, 13, -1.7, 5, 20.5] }); });
    b.at(0, 0, 0, DRIP, () => b.gap({ name: 'Out of the Fryer', pts: 500, a: [-3, 3, 21, 3, 7, 28], b: [-4, -0.5, 30.5, 4, 5, 46] }));
    b.lift({ p: polar(118, 36.2, 0), r: 1.3, to: [CUP[0] + 1.2, BREW + 0.08, CUP[2] - 0.6], yaw: 0, label: 'The Coffee' });
  });
  counter(b);
  const L = pourLine(), a = L[2], c = L[5]; b.spawn({ id: 'glazed', name: 'The Glazed', p: [D[0] + a[0], BREW + 0.06, D[1] + a[2]], yaw: Math.atan2(c[0] - a[0], c[2] - a[2]) / DEG, desc: 'Roll off the coffee and lap a donut the size of a circus ring.', icon: 'donut', order: 5 });
  b.zone({ name: 'The Glazed', sub: 'Fresh since this morning', box: [P.x0, -2, P.z0, P.x1, 40, P.z1] });
}
