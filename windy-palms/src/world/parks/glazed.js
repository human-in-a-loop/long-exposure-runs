// The Glazed: a colossal frosted ring donut lying on a diner counter. The top is a circular half-pipe, the hole is a steep
// bowl with a doorway bitten through to the street, and a coffee cup pours riders into the ring.
//
// The donut is one cross-section swept round D. phi in degrees (0 = south, 90 = east), r in metres from the middle.
import { circle, frames, mixCol, shade, spline } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { PLOTS } from '../layout.js';
import { blobGlow, post } from '../props.js';
import { DEG, TAU, clamp, lerp, noise2, rng, smooth, smoothstep } from '../../core/math.js';
import { gooey, paint, pop, strip } from './deepdish.js';

const P = PLOTS.glazed, D = [-160, 160], TOP = 5, GROOVE = 2.4, BITE = 315, GAP = 2.1, CURVE = 1.9;
const POUR = 170, DRIP = 45, SLIDES = [0, 90, 262];                       // where the coffee comes in, the easy way up, the steep slides
const PINK = PAL.hotPink, FROSTING = 0xff7fb0, DOUGH = 0xdf9f55, COFFEE = 0x6b4027, CREAM = 0xfbf1df, MINT = 0x8fd6c4;
const SPRINKLES = [0xffd23f, 0x25c0b7, 0xffffff, 0x7a5cff, 0xff7f3b, 0x9be15d];
const icing = { c: FROSTING, mat: MAT.FROST }, dough = { c: DOUGH, mat: MAT.SAND, surf: SURF.CONCRETE };

const near = (phi, at, flat, soft) => 1 - smoothstep(flat, flat + soft, Math.abs(((phi - at + 540) % 360) - 180));
const pourIn = (phi) => near(phi, POUR, 14, 10), openUp = (phi) => near(phi, DRIP, 6, 13), drip = (phi) => near(phi, DRIP, 7, 12), slide = (phi) => Math.max(...SLIDES.map((s) => near(phi, s, 5.5, 6)));
const polar = (phi, r, y) => [r * Math.sin(phi * DEG), y, r * Math.cos(phi * DEG)];
const arcTo = (R, deg, t) => [R * Math.sin(deg * DEG * t), R * (1 - Math.cos(deg * DEG * t))];

// ---------------------------------------------------------------- cross-section, piece by piece; t runs outwards from the hole
const HOLE_R = 4.4, HOLE_A = 82, HOLE_LIP = 10.5, IN = 11.4, OUT = 21.6, GR = 3.4, GA = 76;
const holeWall = (phi, t) => { const [d1, y1] = arcTo(HOLE_R, HOLE_A, 1), x = (TOP - y1) / Math.tan(HOLE_A * DEG), r0 = HOLE_LIP - x - d1; if (t < 0.8) { const [d, y] = arcTo(HOLE_R, HOLE_A, t / 0.8); return [r0 + d, Math.max(y, 0.022)]; } return [r0 + d1 + x * (t - 0.8) * 5, lerp(y1, TOP, (t - 0.8) * 5)]; };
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
  const a = clamp((t - 0.18) / 0.62, 0, 1) * Math.PI / 2, foot = clamp((t - 0.8) * 5, 0, 1) * 1.4, plump = t < 0.18 ? [t / 0.18 * 1.3, TOP + 0.1 * Math.sin(Math.PI * t / 0.36)] : [1.3 + 3.1 * Math.sin(a) + 1.1 * (1 - Math.cos(foot)), t < 0.8 ? 1.4 + 3.7 * Math.cos(a) : 1.4 * (1 - Math.sin(foot) / Math.sin(1.4))];
  let p = plump; if (g > 0) { const q = ramp(4, 22, 20, t); p = [lerp(p[0], q[0], g), lerp(p[1], q[1], g)]; }
  if (s > 0) { const q = t < 0.12 ? [t / 0.12 * 1.3, TOP] : ((w) => [1.3 + w[0], w[1]])(ramp(3, 0, 29, (t - 0.12) / 0.88)); p = [lerp(p[0], q[0], s), lerp(p[1], q[1], s)]; }
  return [r0 + p[0], p[1]];
}
/** Half-width of the bite at height y: the bitten faces curve out to meet the counter. */
const biteAt = (y) => GAP - (y < CURVE ? CURVE - Math.sqrt(Math.max(0, CURVE * CURVE - (CURVE - y) ** 2)) : 0);
/** Point of a piece at u (0..1 all the way round, starting and ending at the bite), with take-off lips at the bite and two rollers to pump. */
function on(piece, u, t) {
  const rough = BITE + 360 * u, [r, y] = piece(rough, t), a0 = Math.asin(biteAt(y) / r) / DEG, phi = BITE + lerp(a0, 360 - a0, u);
  let h = y; if (piece === groove) { const w = 1 - smooth((y - GROOVE) / (TOP - GROOVE)), off = Math.abs(((phi - BITE + 540) % 360) - 180), d = off < 60 ? r * Math.sin(off * DEG) - GAP : 99; h += w * 0.5 * clamp(1 - d / 3.7, 0, 1) ** 2; for (const c of [262, 100]) { const q = Math.abs(((phi - c + 540) % 360) - 180) / 9; if (q < 1) h += w * 0.17 * (1 + Math.cos(Math.PI * q)); } }
  return polar(phi, r, h);
}

function donut(b) {
  const N = 108, up = [0, 1, 0], at = (piece, map = (v) => v) => (u, v) => on(piece, u, map(v));
  const pinks = (x, y, z) => mixCol(mixCol(FROSTING, PINK, smoothstep(0.62, 0.35, noise2(x * 0.16 + 5, z * 0.16)) * 0.75), 0xffc4da, smoothstep(0.62, 0.8, noise2(x * 0.3, z * 0.3 + 9)) * 0.8), baked = (x, y, z) => mixCol(mixCol(0xf6d59a, DOUGH, smoothstep(0.6, 2.2, Math.abs(y - 2.1))), 0xa9672c, clamp(noise2(x * 0.5, z * 0.5) * 1.3 - 0.55, 0, 0.6));
  paint(b, b.grid(N, 7, at(holeWall), dough, { up: (p) => [-p[0], 4, -p[2]] }), (x, y, z) => mixCol(baked(x, y, z), FROSTING, smoothstep(3.3, 4.4, y + noise2(x * 0.7, z * 0.7) * 1.4 - 0.5)));
  b.grid(N, 1, (u, v) => on((phi) => [lerp(HOLE_LIP, IN, v), TOP], u, 0), { ...icing, c: 0xff9cc2 }, { up });
  const G = [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.35, 0.4, 0.5, 0.55, 0.61, 0.67, 0.73, 0.79, 0.86, 0.925, 1], S = [0, 0.09, 0.18, 0.3, 0.42, 0.52, 0.64, 0.8, 0.9, 1], pick = (T) => (v) => { const k = Math.min(T.length - 2, Math.floor(v * (T.length - 1) + 1e-9)); return lerp(T[k], T[k + 1], v * (T.length - 1) - k); };
  const t0 = b.surf.n; paint(b, b.grid(N, G.length - 1, at(groove, pick(G)), icing, { up }), pinks);
  gooey(b, t0, (x, y, z) => { const phi = (Math.atan2(x - D[0], z - D[1]) / DEG + 360) % 360; return phi > 150 && phi < 200; });          // thick wet icing where people drop in from the coffee
  // Frosting covers the shoulder everywhere the ride goes; elsewhere it stops in drips and the dough shows.
  paint(b, b.grid(N, S.length - 1, at(shoulder, pick(S)), icing, { up: (p) => [p[0], 30, p[2]] }), (x, y, z) => { const phi = Math.atan2(x - D[0], z - D[1]) / DEG, soft = Math.max(drip(phi), slide(phi)); return soft > 0.35 ? pinks(x, y, z) : y > 4.4 ? FROSTING : baked(x, y, z); });
  // Thick pink drips hanging over the plain dough. They are laid on the dough's own flat facets, column by column, or its corners would poke through.
  const edge = (phi) => 3.3 + 0.5 * Math.sin(phi * 0.21) - 1.5 * smoothstep(0.1, 0.9, 0.5 + 0.5 * Math.sin(phi * 0.62 + Math.sin(phi * 0.09) * 1.5)) * (0.65 + 0.35 * Math.sin(phi * 0.17 + 2)), ph = (k) => (BITE + 360 * k / N) % 360;
  const skin = (k, t, add) => { if (k % 1) { const B = skin(k + 0.5, t, add); return skin(k - 0.5, t, add).map((v, i) => (v + B[i]) / 2); } const [r, y] = shoulder(ph(k), t), [r0, y0] = shoulder(ph(k), t - 0.01), [r1, y1] = shoulder(ph(k), t + 0.01), l = Math.hypot(r1 - r0, y1 - y0), a0 = Math.asin(biteAt(y) / r) / DEG; return polar(BITE + lerp(a0, 360 - a0, k / N), r + add * (y0 - y1) / l, y + add * (r1 - r0) / l); };
  for (const [a, c] of [[1, 11], [16, 23], [31, 38], [43, 90], [94, 107]]) {
    const K = []; for (let k = a; k < c; k++) { K.push(k); if (Math.abs(edge(ph(k + 0.5)) - (edge(ph(k)) + edge(ph(k + 1))) / 2) > 0.2) K.push(k + 0.5); } K.push(c);          // an extra column only where a drip bends
    const col = K.map((k) => { let t = 0.35, hi = 0.95; for (let i = 0; i < 12; i++) { const m = (t + hi) / 2; if (shoulder(ph(k), m)[1] > edge(ph(k))) t = m; else hi = m; } const L = k > a && k < c ? 0.16 : -0.05; return [[0.32, -0.06], [0.35, L], [(0.35 + t) / 2, L], [t, L], [t + 0.02, -0.04]].map(([q, o]) => skin(k, q, o)); }), n = K.length - 1;
    const net = (j0, nv, c1, up1) => b.grid(n, nv, (u, v) => { const i = Math.min(n - 1, Math.floor(u * n)), j = Math.min(nv - 1, Math.floor(v * nv)), f = u * n - i, g = v * nv - j, A = col[i], B = col[i + 1]; return [0, 1, 2].map((q) => lerp(lerp(A[j0 + j][q], B[j0 + j][q], f), lerp(A[j0 + j + 1][q], B[j0 + j + 1][q], f), g)); }, { ...icing, solid: false, c: c1 }, { up: up1 });
    net(0, 3, PINK, (p) => p); net(3, 1, shade(PINK, 0.8), [0, -1, 0]);
  }
  // Bitten faces: soft crumb, curved at the bottom so a slow roller can drop in.
  const cols = [...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [holeWall, t]), ...G.map((t) => [groove, t]), ...S.slice(1).map((t) => [shoulder, t])], M = cols.length - 1;
  for (const s of [-1, 1]) b.at(0, 0, 0, BITE, () => {
    const top = cols.map(([f, t]) => { const p = on(f, s > 0 ? 0 : 1, t), r = f(BITE, t)[0]; return [r, p[1]]; }), ids = b.grid(M, 9, (u, v) => { const [r, h] = top[Math.round(u * M)], y = h < CURVE ? h * v : v < 0.75 ? CURVE * (1 - Math.cos(v / 0.75 * Math.PI / 2)) : lerp(CURVE, h, (v - 0.75) * 4), x = biteAt(y), m = y < CURVE ? (CURVE - y) / CURVE : 0; return [s * x, y, Math.sqrt(Math.max(0, r * r - x * x)), -s * Math.sqrt(1 - m * m), m, 0]; }, { c: 0xf4cf94, mat: MAT.SAND, surf: SURF.CONCRETE });
    paint(b, ids, (x, y, z) => mixCol(0xf8dba6, 0xd99a55, clamp(noise2(x * 1.1, z * 1.1 + y) * 1.4 - 0.4, 0, 0.8)));
  });
  // The icing never let go: it sags across the bite, so coming up short is a dip instead of a wall. The doorway runs underneath.
  b.at(0, 0, 0, BITE, () => {
    const row = [[HOLE_LIP, TOP], ...G.map((t) => [groove(BITE, t)[0], on(groove, 0, t)[1]]), ...[0.09, 0.18, 0.3].map((t) => shoulder(BITE, t))], m = row.length - 1, t1 = b.surf.n;
    const sag = (u, d, drop) => { const k = Math.min(m - 1, Math.floor(u * m)), [r, y] = [0, 1].map((i) => lerp(row[k][i], row[k + 1][i], u * m - k)), x = GAP * d; return [x, y - 0.5 * (1 - d * d) - drop, Math.sqrt(r * r - x * x)]; };
    paint(b, b.grid(m, 6, (u, v) => sag(u, v * 2 - 1, 0), icing, { up }), pinks); gooey(b, t1, () => true);
    b.grid(10, 2, (u, v) => sag(u, v * 2 - 1, 0.24), { ...icing, c: 0xe8649c, solid: false }, { up: [0, -1, 0] });
  });
  // Lips to grind all the way round.
  const lip = (f, a, c, sg) => { const n = Math.ceil((c - a) / 3), q = Array.from({ length: n + 1 }, (_, i) => { const phi = lerp(a, c, i / n); return polar(phi, ...f(phi)); }); b.tube(q.map((p) => [p[0], p[1] + 0.015, p[2]]), 0.06, { c: CREAM, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); b.coping(q, q.map((p) => [p[0] * sg, p[2] * sg]), { draw: false }); }, aw = Math.asin(GAP / IN) / DEG, wide = (at, w) => [at - w, at + w];
  lip(() => [HOLE_LIP, TOP], BITE - 360 + 17, BITE - 17, -1); lip(() => [IN, TOP], BITE - 360 + aw + 0.5, BITE - aw - 0.5, 1);
  const dip = (phi, [r, y]) => [r, y - 0.5 * Math.max(0, 1 - (r * Math.sin((phi - BITE) * DEG) / GAP) ** 2)]; lip((phi) => dip(phi, [IN, TOP]), BITE - aw - 0.5, BITE + aw + 0.5, 1);
  lip((phi) => groove(phi, 1), DRIP + 12, POUR - 22, -1); lip((phi) => dip(phi, groove(phi, 1)), POUR + 22, DRIP + 360 - 12, -1);
  b.guide(Array.from({ length: 73 }, (_, i) => polar(BITE - 360 + i * 5, 16.5, GROOVE + 0.3)), { r: 5, k: 0.9, closed: false });
}

// ---------------------------------------------------------------- sprinkles
/** Rounded sugar stick between two points. */
function stick(b, p, q, r, c, o = {}) { const d = [0, 1, 2].map((k) => q[k] - p[k]), l = Math.hypot(...d), st = { c, mat: MAT.FROST, ...o }; b.tube([p, q], r, st, { seg: 8, caps: false }); for (const s of [1, -1]) cap(b, s > 0 ? q : p, d.map((v) => v / l * s), r, st); }
function cap(b, p, d, r, st) { const h = Math.hypot(d[0], d[2]), l = h > 1e-3 ? [d[2] / h, 0, -d[0] / h] : [1, 0, 0], u = [d[1] * l[2] - d[2] * l[1], d[2] * l[0] - d[0] * l[2], d[0] * l[1] - d[1] * l[0]]; b.grid(8, 3, (i, j) => { const a = i * TAU, t = j * Math.PI / 2, n = [0, 1, 2].map((k) => (l[k] * Math.cos(a) + u[k] * Math.sin(a)) * Math.cos(t) + d[k] * Math.sin(t)); return [...n.map((v, k) => p[k] + v * r), ...n]; }, st); }
/** Mostly buried sprinkle to grind along its back, low enough to roll over from the side. */
function sugarLedge(b, len, c, h = 0.23) { stick(b, [0, h - 0.45, 0], [0, h - 0.45, len], 0.45, c); b.edge([[0, h, 0.1], [0, h, len - 0.1]], { kind: 'ledge', surf: SURF.WOOD }); }
/** Sprinkle rail held up by two short ones. */
function sugarRail(b, len, c, y0, y1 = y0) { stick(b, [0, y0 - 0.09, 0], [0, y1 - 0.09, len], 0.09, c, { solid: false }); b.edge([[0, y0, 0], [0, y1, len]], { kind: 'rail', surf: SURF.WOOD }); for (const t of [0.12, 0.88]) b.cyl(0, 0, len * t, 0.07, lerp(y0, y1, t) - 0.15, 0.07, 6, { c: 0xffffff, mat: MAT.FROST, solid: false }, { cap: false }); }
/** Flat sprinkles set into the icing. */
function scatter(b) {
  const q = rng(12), put = (piece, u, t, L, c) => { const p = on(piece, u, t), a = on(piece, u + 1e-3, t), d = on(piece, u, t + 1e-3), x = a.map((v, i) => v - p[i]), z = d.map((v, i) => v - p[i]); let n = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const nl = Math.hypot(...n) * (n[1] < 0 ? -1 : 1); n = n.map((v) => v / nl); const xl = Math.hypot(...x), e = x.map((v) => v / xl), f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], A = q() * TAU, w = L * 0.3; b.poly([[-1, 0], [-0.75, -1], [0.75, -1], [1, 0], [0.75, 1], [-0.75, 1]].map(([i, j]) => { const s = i * L * Math.cos(A) - j * w * Math.sin(A), r = i * L * Math.sin(A) + j * w * Math.cos(A); return [0, 1, 2].map((k) => p[k] + e[k] * s + f[k] * r + n[k] * 0.035); }), { c, mat: MAT.FROST, solid: false }); };
  for (let i = 0; i < 100; i++) put(groove, q.range(0.02, 0.98), q.pick([0.12, 0.2, 0.3, 0.45, 0.45, 0.62, 0.72, 0.8]) + q.range(-0.03, 0.03), q.range(0.28, 0.42), SPRINKLES[i % 6]);
  for (let i = 0; i < 44; i++) { const phi = q() * 360, u = (phi - BITE + 720) % 360 / 360, wide = Math.max(drip(phi), slide(phi)) > 0.9; put(shoulder, u, wide ? q.range(0.2, 0.9) : 0.09, 0.4, SPRINKLES[i % 6]); }
}

/** Sprinkles big enough to feel: low sugar humps on the floor of the groove that hop you along. [phi, turn away from straight across, colour] */
const HOPS = [[214, 12, 0], [237, -14, 1], [345, 10, 5], [8, -16, 3], [28, 14, 4], [124, -10, 1], [144, 15, 0]];
function hops(b) {
  for (const [phi, turn, c] of HOPS) b.at(...polar(phi, 16.5, GROOVE), phi + 90 + turn, () => {
    const L = 1.35, w = 0.52, h = 0.05, f = (u, v) => { const s = (u * 2 - 1) * L, k = Math.max(0, (Math.abs(s) - L + w) / w), e = v * 2 - 1, d = Math.hypot(k, e * Math.sqrt(1 - k * k)); return [s, 0.022 + h * (1 - Math.min(1, d) ** 2), e * w * Math.sqrt(Math.max(0, 1 - k * k))]; };
    b.grid(6, 4, f, { c: SPRINKLES[c], mat: MAT.FROST });
  });
}

// ---------------------------------------------------------------- the coffee cup and its pour
const CUP = polar(135, 34.6, 0), CUP_R = 4.9, BREW = 9.8;
// The pour runs dead straight from the middle of the cup to where that line touches the middle of the groove: hold push and you are lapping.
const TOUCH = polar(196.5, 16.5, 0), REACH = Math.hypot(TOUCH[0] - CUP[0], TOUCH[2] - CUP[2]), FLOW = Math.atan2(TOUCH[0] - CUP[0], TOUCH[2] - CUP[2]) / DEG;
const flowing = (s, y) => [lerp(CUP[0], TOUCH[0], s / REACH), y, lerp(CUP[2], TOUCH[2], s / REACH)];
/** Side view of the pour, [[metres from the middle of the cup, height], ...]: over the rim, a steep plunge, then flush onto the lip and off into the icing. */
function pourLine() {
  const L = [[3.7, BREW + 0.02], [4.4, BREW + 0.02]], arc = (R, from, to, n) => { const [s, y] = L[L.length - 1], g = Math.sign(to - from); for (let i = 1; i <= n; i++) { const a = lerp(from, to, i / n) * DEG, k = from * DEG; L.push([s + g * R * (Math.sin(a) - Math.sin(k)), y - g * R * (Math.cos(k) - Math.cos(a))]); } }, run = (deg, d) => { const [s, y] = L[L.length - 1]; L.push([s + d * Math.cos(deg * DEG), y - d * Math.sin(deg * DEG)]); };
  arc(5, 0, 34, 5); run(34, 2.53); run(34, 2.53); arc(7, 34, 8, 4); return L;
}
/** Height of the ring's outer wall under a point; inside the pour flare it is a plain slope. */
function grooveY(phi, r) { let lo = 0.5, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (groove(phi, m)[0] < r) lo = m; else hi = m; } return groove(phi, lo)[1]; }
function coffee(b) {
  const [x, , z] = CUP, china = { c: 0xfdf7ea, mat: MAT.FROST, surf: SURF.NORIDE }, line = pourLine();
  b.at(x, 0, z, () => {
    // A saucer that curves up into the cup, so that people rolling in from the street swoop round it instead of hitting a wall of china.
    { const R = 1.6, A = 78 * DEG; b.revolve(Array.from({ length: 7 }, (_, i) => { const a = A * (1 - i / 6); return [4.72 + R * (Math.sin(A) - Math.sin(a)), 0.052 + R * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]; }), 24, { ...china, c: TEAL, surf: SURF.CONCRETE }); }
    b.revolve([[4.72, 1.28], [4.75, 4], [CUP_R - 0.05, 6.8], [CUP_R - 0.05, BREW - 0.35]], 24, china, { side: 'out' });
    b.revolve([[4.75, 2.6], [4.77, 4]], 24, { ...china, c: TEAL, solid: false }, { side: 'out' }); b.revolve([[4.79, 4.35], [4.82, 4.75]], 24, { ...china, c: PINK, solid: false }, { side: 'out' });
    b.deck(circle(CUP_R - 0.02, 24), [], BREW, { c: COFFEE, mat: MAT.FROST });
    // Rim, open where the pour leaves.
    // Its inside is a quarter pipe that fades out into a pouring lip: whoever climbs back up the pour is sent down again.
    { const RIM = 1.5, bend = (q) => 76 * DEG * smoothstep(42, 74, Math.min(q, 360 - q)), N = 24, ang = (u) => 42 + 276 * u, turn = (q, r, y, nr, ny) => { const a = (FLOW + q) * DEG; return [r * Math.sin(a), y, r * Math.cos(a), nr * Math.sin(a), ny, nr * Math.cos(a)]; };
      const lip = (q) => { const A = bend(q); return [CUP_R - 1.5 + RIM * Math.sin(A) + (1 - Math.sin(A) / Math.sin(76 * DEG)) * 1.36, BREW + 0.012 + RIM * (1 - Math.cos(A))]; };
      b.grid(N, 6, (u, v) => { const q = ang(u), A = bend(q), t = A * v, [r, y] = lip(q); return turn(q, r - RIM * (Math.sin(A) - Math.sin(t)), y - RIM * (Math.cos(t) - Math.cos(A)), -Math.sin(t), Math.cos(t)); }, { ...china, surf: SURF.PAINT });
      const top = [[0, 0, -0.5, 1], [0.12, 0.05, 0.6, 1], [0.2, -0.12, 1, 0.1]]; b.grid(N, 3, (u, v) => { const q = ang(u), [r, y] = lip(q), k = Math.round(v * 3), T = top[k]; return k < 3 ? turn(q, r + T[0], y + T[1], T[2], T[3]) : turn(q, CUP_R - 0.05, BREW - 0.4, 1, -0.1); }, china);
      const L = Array.from({ length: 27 }, (_, i) => { const q = 68 + 224 * i / 26; return turn(q, ...lip(q), 0, 1).slice(0, 3); }); b.coping(L, L.map((p) => [-p[0], -p[2]]), { draw: false }); }
    // Latte art: a cream donut with a bite out of it, of course.
    strip(b, Array.from({ length: 22 }, (_, i) => { const a = (FLOW + 35 + i * 13.8) * DEG; return [1.9 * Math.sin(a), 1.9 * Math.cos(a)]; }), 0.9, BREW + 0.05, { c: 0xe9c79a, mat: MAT.FROST }); strip(b, Array.from({ length: 27 }, (_, i) => { const a = i / 27 * TAU; return [3.4 * Math.sin(a), 3.4 * Math.cos(a)]; }), 0.16, BREW + 0.045, { c: 0xb98556, mat: MAT.FROST }, true);
    b.at(0, 0, 0, FLOW + 150, () => { const H = spline([[0, 7.2, CUP_R - 0.4], [0, 7.3, 6], [0, 6.4, 7.2], [0, 5, 7.5], [0, 3.6, 6.9], [0, 2.7, 5.7], [0, 2.5, 4.2]], 0.7), F = H.map((p, i) => { const a = H[Math.max(0, i - 1)], c = H[Math.min(H.length - 1, i + 1)], y = c[1] - a[1], z = c[2] - a[2], l = Math.hypot(y, z); return { p, l: [1, 0, 0], u: [0, z / l, -y / l], t: [0, y / l, z / l], s: i * 0.7 }; }); b.sweep(F, circle(0.44, 9).concat([[0, 0.44]]).map(([q, w]) => [w, q]), { ...china, solid: false }); });
    // Steam: soft curls that glow a little after dark.
    b.at(0, 0, 0, FLOW, () => { for (const [sx, sz, h] of [[-2.6, -2.2, 5], [2.5, -2.9, 6.4], [-0.4, -4.1, 4.6]]) { const w = (t) => 0.35 * Math.sin(Math.PI * t) + 0.04; b.grid(1, 9, (u, v) => { const bend = Math.sin(v * 7 + sx) * 0.5 * v; return [sx + bend + (u - 0.5) * 2 * w(v), BREW + 0.6 + h * v, sz + bend * 0.4, 0, 0, 1]; }, { c: 0xffffff, mat: MAT.GLOW, aux: 120, solid: false }); } });
  });
  // The pour: a deep trough of coffee, 6 m wide, with cream along both edges.
  b.at(x, 0, z, FLOW, () => {
    const F = frames(line.map(([s, y]) => [0, y, s])), n = F.length, brew = { c: COFFEE, mat: MAT.FROST }, dark = { c: shade(COFFEE, 0.7), mat: MAT.FROST, surf: SURF.NORIDE }, cream = { c: CREAM, mat: MAT.FROST, surf: SURF.NORIDE }, end = F[n - 1].s, thick = (s) => -lerp(0.5, 0.12, smoothstep(end - 4.5, end - 0.4, s));
    const side = (s, k) => { const f = smoothstep(0.2, 2.6, s) * (1 - smoothstep(end - 3.4, end - 0.3, s)), a = k / 5 * 62 * DEG; return [1.45 + 1.75 * Math.sin(a) * lerp(0.8, 1, f), 1.75 * (1 - Math.cos(a)) * f]; }, half = (s) => Array.from({ length: 6 }, (_, k) => side(s, k)), both = (s) => [...half(s).reverse(), ...half(s).map(([p, q]) => [-p, q])];
    b.sweep(F, both, brew); const lip = (s, d, e) => { const [p, q] = side(s, 5); return [p + d, q + e]; };
    for (const m of [1, -1]) { const o = (P) => (m > 0 ? P : P.map(([p, q]) => [-p, q])); b.sweep(F, (s) => o([lip(s, 0, 0), lip(s, 0.12, 0.03), lip(s, 0.2, -0.12)]), cream, { flip: m > 0 }); b.sweep(F, (s) => o([lip(s, 0.2, -0.12), [2.1, thick(s)]]), dark, { flip: m > 0 }); }
    b.sweep(F, (s) => [[2.1, thick(s)], [-2.1, thick(s)]], dark, { flip: true });
    { const e = F[n - 1], top = both(e.s), at = ([p, q]) => [e.p[0] + e.l[0] * p + e.u[0] * q, e.p[1] + e.l[1] * p + e.u[1] * q, e.p[2] + e.l[2] * p + e.u[2] * q, ...e.t]; b.grid(11, 1, (u, v) => { const q = top[Math.round(u * 11)]; return at(v ? [clamp(q[0], -2.1, 2.1), thick(e.s)] : q); }, dark); }
  });
  const drop = Array.from({ length: 6 }, (_, i) => { const s = lerp(17, REACH, i / 5), q = flowing(s, 0), r = Math.hypot(q[0], q[2]); return flowing(s, grooveY((Math.atan2(q[0], q[2]) / DEG + 360) % 360, r)); });
  b.guide([...line.map(([s, y]) => flowing(s, y)), ...drop], { r: 4, k: 1 });
}
const TEAL = PAL.turquoise;

// ---------------------------------------------------------------- the counter
function counter(b) {
  b.quad([P.x0, 0, P.z1], [P.x1, 0, P.z1], [P.x1, 0, P.z0], [P.x0, 0, P.z0], { c: CREAM, mat: MAT.CONCRETE });
  const n = 20, w = (P.x1 - P.x0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = P.x0 + i * w, z = P.z0 + j * w, r = Math.hypot(x + w / 2 - D[0], z + w / 2 - D[1]); if ((i + j) & 1 && r > 22 && (r > 31 || Math.abs(x + w / 2 - D[0] + z + w / 2 - D[1]) > 9)) b.quad([x, 0.014, z + w], [x + w, 0.014, z + w], [x + w, 0.014, z], [x, 0.014, z], { c: MINT, mat: MAT.CONCRETE, solid: false }); }
  b.deck(circle(5.3, 28, ...D), [], 0.016, { c: MINT, mat: MAT.CONCRETE, solid: false });
  // Icing sugar drifted all round the donut: whoever flies off the ring lands in something soft.
  const ring = (f, n) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n, r = f(a); return [clamp(D[0] + r * Math.sin(a), P.x0 + 0.2, P.x1 - 0.2), clamp(D[1] + r * Math.cos(a), P.z0 + 0.2, P.z1 - 0.2)]; }); b.deck(ring((a) => 35.8 + 0.9 * Math.sin(a * 5 + 1) + 0.6 * Math.sin(a * 11) + 0.4 * Math.sin(a * 23), 84), [ring(() => 25.2, 40)], 0.03, { c: 0xfff6ea, mat: MAT.SAND, surf: SURF.SOFT });
  // Where the long drip lands somebody spilled the whole bowl of glaze. Thick, sticky and kind to knees.
  b.at(D[0], 0, D[1], DRIP, () => b.deck(Array.from({ length: 34 }, (_, i) => { const a = TAU * i / 34; return [Math.sin(a) * (6.4 + 0.7 * Math.sin(a * 3 + 1) + 0.4 * Math.sin(a * 5)), 40.5 + Math.cos(a) * (7.4 + 0.6 * Math.sin(a * 4))]; }), [], 0.046, { ...icing, c: 0xff8fbb, surf: SURF.SOFT }));
  // Coffee Run: along the north side, over a spill, onto the lid of a take-away box.
  b.at(-156.1, 0, 129.8, 270, () => {
    const k = pop(b, { w: 3.4, R: 8.7, deg: 27, back: 2.4, foot: 0.05, style: { c: 0xffd23f, mat: MAT.FROST } }), z = k.len;
    b.deck(Array.from({ length: 16 }, (_, i) => { const a = TAU * i / 16; return [Math.sin(a) * (1.6 + 0.3 * Math.sin(a * 3)), z + 4.6 + Math.cos(a) * (1.9 + 0.25 * Math.sin(a * 4))]; }), [], 0.03, { c: COFFEE, mat: MAT.FROST, solid: false });
    b.gap({ name: 'Coffee Run', pts: 400, a: [-2, 0.3, z - 1.6, 2, 3, z + 0.6], b: [-5, -0.5, z + 4.4, 5, 5, z + 28] });
  });
  b.at(-180.4, 0, 131.4, 270, () => {
    const box = { c: 0xfde3ec, mat: MAT.PAINT }, side = { ...box, c: PINK }; b.bank({ w: 6, len: 5.6, h: 3, deck: 2.95, style: box, sideStyle: side });
    // Its long sides curl out, so people rolling in from the street are turned round instead of flattened.
    for (const sg of [-1, 1]) { const Z = [0.5, 0.95, 1.4, 8.55], R = 1.25, x = 3.3, H = (z) => Math.min(0.6, z * 3 / 5.6 - 0.15), at = (z, v) => { const A = Math.acos(1 - H(z) / R), a = A * (1 - v); return [sg * (x + R * (Math.sin(A) - Math.sin(a))), 0.05 + R * (1 - Math.cos(a)), z]; }, end = [[sg * x, 0, 8.55], ...Array.from({ length: 7 }, (_, i) => at(8.55, 1 - i / 6))], lip = [1.4, 8.4].map((z) => at(z, 0));
      b.grid(3, 6, (u, v) => { const k = Math.min(2, Math.floor(u * 3 + 1e-9)); return at(lerp(Z[k], Z[k + 1], u * 3 - k), v); }, side, { up: [sg, 0.6, 0] }); b.poly(sg > 0 ? end : end.reverse(), side); b.coping(lip, lip.map(() => [sg, 0]), { r: 0.06, c: 0xffd23f }); }
    for (const s of [-1, 1]) { b.profile(s * 3 - 0.3, s * 3 + 0.3, [[-0.9, 0.01], [0.15, 0.22], [5.7, 3.22], [7, 3.22]], { base: (q) => clamp(q / 5.6, 0, 1) * 3, style: { c: PINK, mat: MAT.PAINT }, grind: 'xX' }); }
    for (let i = 1; i < 6; i++) { const q = i / 6, dx = 0.35; b.quad([-2.65, 3 * q + 0.02, 5.6 * q], [-2.65, 3 * q + 0.02 + 0.19, 5.6 * q + dx], [2.65, 3 * q + 0.02 + 0.19, 5.6 * q + dx], [2.65, 3 * q + 0.02, 5.6 * q], { c: i & 1 ? PINK : TEAL, mat: MAT.PAINT, solid: false }); }
    // The lid stands open: ride up it and it hands you back the way you came.
    b.at(0, 3, 6.9, () => b.quarter({ w: 7.2, R: 1.7, h: 1.25, deck: 0, style: box, sideStyle: side }));
    b.at(0, 4.3, 8.6, () => b.sign({ text: 'ONE DOZEN\nREGRETS', w: 5.6, h: 1.9, style: { bg: '#ff4f8b', fg: '#fff3dc', border: '#fff3dc' }, both: true, res: 0.6 }));
  });
  // Sugar to grind and hop, spread along the sides.
  b.at(-129.8, 0, 152, 0, () => sugarLedge(b, 6, 0x7a5cff)); b.at(-130, 0, 170, 0, () => sugarRail(b, 7, 0xffd23f, 0.45)); b.at(-191.2, 0, 146, 0, () => sugarLedge(b, 5, 0xff7f3b)); b.at(-190, 0, 166, 0, () => sugarRail(b, 8, 0x25c0b7, 0.75, 0.32)); b.at(-150, 0, 190.6, 90, () => sugarLedge(b, 6, 0x25c0b7)); b.at(-175, 0, 188.2, 90, () => sugarLedge(b, 5, 0xffd23f));
  // Candles stand in for street lamps.
  const candle = (x, z, c, h = 5) => b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.16, h, 0.13, 7, { c, mat: MAT.FROST, solid: false }); for (let k = 0; k < 3; k++) b.cyl(0, 0.5 + k * 1.5, 0, 0.17, 1.05 + k * 1.5, 0.165, 7, { c: 0xffffff, mat: MAT.FROST, solid: false, detail: true }, { cap: false }); post(b, 0.16, 2.4); blobGlow(b, 0, h + 0.36, 0, 0.26, 0xffb648); b.glow({ p: [0, h + 0.36, 0], c: 0xffb25c, r: 2.2, pool: 15 }); });
  [[-191.5, 128.5], [-146, 127.7], [-191.6, 160], [-191.6, 181], [-168, 191.6], [-134, 191.7], [-127.7, 181], [-127.7, 139.5]].forEach(([x, z], i) => candle(x, z, SPRINKLES[i % 6]));
  b.at(-174, 0, 191.2, 180, () => { for (const s of [-1, 1]) { stick(b, [s * 5.4, 0.3, 0], [s * 5.4, 6.2, 0], 0.32, s > 0 ? 0xffd23f : TEAL, { solid: false }); b.at(s * 5.4, 0, 0, () => post(b, 0.3, 2.4)); } b.at(0, 3.4, -0.1, () => b.sign({ text: 'THE GLAZED', w: 10.4, h: 2.4, style: { bg: '#ff4f8b', fg: '#fff3dc', border: '#ffd23f' }, glow: true, both: true })); });
}

export function build(b) {
  b.at(D[0], 0, D[1], () => {
    donut(b); scatter(b); hops(b); coffee(b);
    // Birthday candles would be too much, but lamps in the icing are just right.
    for (const phi of [20, 68, 110, 200, 240, 285, 335]) { const p = polar(phi, 22.4, TOP); b.at(...p, () => { b.cyl(0, 0, 0, 0.12, 1.7, 0.1, 6, { c: 0xffffff, mat: MAT.FROST, solid: false }, { cap: false }); blobGlow(b, 0, 1.95, 0, 0.27, 0xffc46a); b.glow({ p: [0, 1.95, 0], c: 0xffbc6a, r: 1.8, pool: 13 }); }); }
    for (const phi of [135, 45, 225]) { const p = polar(phi, 4.4, 0.03); b.deck(circle(0.45, 12, p[0], p[2]), [], 0.03, { c: 0xffd9a0, mat: MAT.GLOW, solid: false }); b.glow({ p: [p[0], 0.4, p[2]], c: 0xffc06a, r: 1.4, pool: 9 }); }
    b.at(0, 0, 0, BITE, () => { b.gap({ name: 'Mind the Bite', pts: 700, a: [-7, 2, 13.5, -1.5, 6, 19.5], b: [1.7, 1.5, 13, 9.5, 5, 20.5] }); b.gap({ name: 'Mind the Bite', pts: 700, a: [1.5, 2, 13.5, 7, 6, 19.5], b: [-9.5, 1.5, 13, -1.7, 5, 20.5] }); });
    b.gap({ name: 'Free Refill', pts: 300, a: [7.6, 4.5, -23.6, 14.6, 7.5, -17.4], b: [-9, 1.9, -22, 8.4, 4.6, -13] });
    b.at(0, 0, 0, DRIP, () => b.gap({ name: 'Out of the Fryer', pts: 500, a: [-3, 3, 21, 3, 7, 28], b: [-4, -0.5, 30.5, 4, 5, 46] }));
    b.lift({ p: polar(118, 36.2, 0), r: 1.3, to: flowing(-1.5, BREW + 0.08), yaw: FLOW, label: 'The Coffee' });
  });
  counter(b);
  const a = flowing(5, BREW); b.spawn({ id: 'glazed', name: 'The Glazed', p: [D[0] + a[0], a[1], D[1] + a[2]], yaw: (FLOW + 360) % 360, desc: 'Roll off the coffee and lap a donut the size of a circus ring.', icon: 'donut', order: 5 });
  b.zone({ name: 'The Glazed', sub: 'Fresh since this morning', box: [P.x0, -2, P.z0, P.x1, 40, P.z1] });
}
