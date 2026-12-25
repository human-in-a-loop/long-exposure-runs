// Loop-de-Loop: a fairground stunt garden packed into one block. The big tower feeds a 12 m loop, a berm that swings you round
// and a corkscrew; the small tower feeds an 8 m loop; both end at one long quarter pipe. A mellow line rolls between them.
import { track, shade, arcSteps } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { lamp, palm, lights, flag } from '../props.js';
import { PLOTS } from '../layout.js';
import { TAU, DEG, lerp, clamp } from '../../core/math.js';
import { down, brink, strip, bar, slab, scaffold, deckRail, backstop, gate, table, flanks, guideLine, pad, yOf, nook } from './bigshoulders.js';

const RED = [PAL.flagRed, PAL.white, PAL.flagRed, PAL.white, PAL.flagRed], TEAL = [PAL.turquoise, PAL.white, PAL.turquoise, PAL.white, PAL.turquoise], SUGAR = [PAL.hotPink, PAL.white, PAL.mustard, PAL.white, PAL.hotPink];
const ZA = 55, ZC = 104.5, XA = 155, XC = 158;                       // lanes and loop centres: A runs west, C runs east
const DRIFT = 4.6, BERM = { x: 141, z: ZA + DRIFT + 9, r: 6.3, R: 5.2, over: 112, line: 5.2, hang: 0.86, lead: { n: 6, len: 11 }, tail: { n: 6, len: 11.5 } }, ZB = BERM.z + 8.4, XB = 155;   // XB: where the corkscrew begins
const QX = 178, QP = track(0, 0, 0).arc(40, 11).arc(88, 4.4).pts, QH = QP[QP.length - 1][1];                                                     // foot of the long quarter and its side: gentle below, so that late hoppers survive, upright above, so that everybody comes back down inside
/** Roll-in whose foot lands on local z = foot. */
const drop = (o) => { const p = down(brink(o.top, o.deck, 2.1), 0, o.Rc, o.slope, o.Rk), d = o.foot - p.z; for (const q of p.pts) q[0] += d; return p.pts; };
const TALL = drop({ top: 24.6, deck: 4.8, Rc: 6.5, slope: 58, Rk: 19, foot: 34.2 }), SHORT = drop({ top: 15.6, deck: 4.8, Rc: 6, slope: 55, Rk: 11, foot: 26.5 });
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const A = (b, fn) => b.at(193, 0, ZA, 270, fn), C = (b, fn) => b.at(127, 0, ZC, 90, fn);

/** Rows of bulbs along a rim. at(i) gives a point; every few bulbs carry a real halo. */
function bulbs(b, n, at, halo = 4) { const cols = [0xffd27a, PAL.hotPink, 0xfff0c8, PAL.turquoise]; for (let i = 0; i < n; i++) { const p = at(i / n), c = cols[i % 4]; b.box(p[0] - 0.09, p[1] - 0.09, p[2] - 0.09, p[0] + 0.09, p[1] + 0.09, p[2] + 0.09, { c, mat: MAT.GLOW, solid: false, detail: true }, { faces: 'xXYyzZ' }); if (halo && i % halo === 0) b.glow({ p, c, r: 1, day: true, pool: 0 }); } }

const WH = track(0, 0, 0).arc(40, 7).arc(88, 3.2).y;                    // height of the west quarter
const RIM = 0.46, RT = 0.13;                                         // height and thickness of the low walls that hold a wobbling rider on the narrow parts
/**
 * Low wall along rows of [foot, up, out]: a point on the riding surface, the way it stands, the way out. h(t): height along it, 1 = full.
 * A wobble then costs a scrape along the wall instead of a fall off the side of a loop.
 */
function rim(b, rows, c, { h = () => 1, low = 0.06 } = {}) {
  const S = b._s({ c, mat: MAT.PAINT, surf: SURF.NORIDE }), n = rows.length - 1, H = (k) => Math.max(0.005, RIM * h(k / n)), at = ([p, u, o], a, q) => [0, 1, 2].map((i) => p[i] + u[i] * a + o[i] * q);
  const R = rows.map(([p, u, o], k) => { const a = rows[Math.max(0, k - 1)][0], z = rows[Math.min(n, k + 1)][0], T = [0, 1, 2].map((i) => z[i] - a[i]), f = (o[0] * T[0] + o[1] * T[1] + o[2] * T[2]) / (T[0] ** 2 + T[1] ** 2 + T[2] ** 2 || 1), q = o.map((v, i) => v - T[i] * f), l = Math.hypot(...q); return [p, u, q.map((v) => v / l)]; });      // out is made square to the way the wall runs: riders glance off along it
  strip(b, R.map((r, k) => [at(r, -0.06, 0), at(r, H(k), 0), r[2].map((v) => -v)]), S); strip(b, R.map((r, k) => [at(r, H(k), 0), at(r, H(k), RT), r[1]]), S); strip(b, R.map((r, k) => [at(r, H(k), RT), at(r, -low, RT), r[2]]), S);
}
/** Lip that catches airs, in several pieces: nobody drifts further along the wall in the air than to the end of his piece, so everybody comes down heading back into the yard. */
const catcher = (b, at, cuts, inward) => { for (let i = 1; i < cuts.length; i++) { const n = Math.max(1, Math.round((cuts[i] - cuts[i - 1]) / 5)), P = Array.from({ length: n + 1 }, (_, k) => at(lerp(cuts[i - 1] + 0.1, cuts[i] - 0.1, k / n))); b.edge(P, { kind: 'coping', inward: inward(P) }); } };
const NET = { vis: false, surf: SURF.NORIDE };                        // unseen, keeps airs inside the park
const wedge = (a, z) => (t) => clamp(Math.min(a ? t / a : 1, z ? (1 - t) / z : 1), 0, 1);     // walls that start or stop in the open rise out of the floor
/** Bumpers that close in from the edges of a roll-in to the mouth of a loop. way: [[s, x], ...], x = distance from the middle. */
function funnel(b, pts, side, way, c = PAL.white) {
  const X = (s) => { for (let i = 1; i < way.length; i++) if (s <= way[i][0]) return lerp(way[i - 1][1], way[i][1], clamp((s - way[i - 1][0]) / (way[i][0] - way[i - 1][0]), 0, 1)); return way[way.length - 1][1]; };
  const foot = pts[pts.length - 1][0], end = way[way.length - 1][0], S = pts.filter((q) => q[0] >= way[0][0] - 0.01 && q[0] < foot - 0.1).map((q) => q[0]).filter((_, i) => i % 2 === 0); S.push(foot, end);
  const nor = (s) => pts.reduce((a, q) => (Math.abs(q[0] - s) < Math.abs(a[0] - s) ? q : a)); rim(b, S.map((s) => [[side * X(s), yOf(pts, s), s], [0, nor(s)[3], nor(s)[2]], [side, 0, 0]]), c);      // lower than half a metre: the board's kerb feeler reaches that high and would step into a taller, thin wall
}

/**
 * One big ring: padded where you roll in (whoever hops right in front of it comes down on the part that curls up), stripes, low walls and
 * bulbs on both rims, two legs. past: how far the outer wall carries on after the loop, until you are clear of the way up.
 */
function bigTop(b, { R, w, drift, c, stripe, halo, past = 3 }) {
  const n = Math.max(48, arcSteps(R, TAU)), xAt = (v) => drift * (v - Math.sin(TAU * v) / TAU * 0.6), on = (v, x, r = R) => { const a = v * TAU; return [xAt(v) + x, R - r * Math.cos(a), r * Math.sin(a)]; };
  const ring = (i0, i1, half, r, sg, st, mid = 0) => b.grid(1, i1 - i0, (u, v) => { const t = lerp(i0, i1, v) / n, a = t * TAU; return [...on(t, mid + (u - 0.5) * 2 * half, r), 0, Math.cos(a) * sg, -Math.sin(a) * sg]; }, st, { uv: (u, v) => [u * half * 2, lerp(i0, i1, v) / n * TAU * R] }), m = Math.round(n * 0.15);
  for (const [i, j, soft] of [[0, m, 1], [m, n - m, 0], [n - m, n, 1]]) ring(i, j, w / 2, R, 1, { c, mat: MAT.PAINT, ...(soft ? { surf: SURF.SOFT } : {}) });
  ring(0, n, w / 2 + RT, R + 0.22, -1, { c: shade(stripe, 0.9), mat: MAT.METAL, surf: SURF.NORIDE }); for (const x of [-w * 0.32, w * 0.32]) ring(0, n, 0.25, R - 0.015, 1, { c: stripe, mat: MAT.PAINT, solid: false }, x);
  b.guide([[0, 0, -8], ...Array.from({ length: n + 1 }, (_, i) => on(i / n, 0))], { r: 2.6, k: 2 });      // upside down is no place to wander: twice the usual pull towards the middle. It ends with the loop, or it would lure people in backwards
  for (const s of [-1, 1]) {
    const rows = Array.from({ length: n / 2 + 1 }, (_, i) => { const v = i * 2 / n, a = v * TAU; return [on(v, s * w / 2), [0, Math.cos(a), -Math.sin(a)], [s, 0, 0]]; }); if (s < 0) rows.push([[drift - w / 2, 0, past], [0, 1, 0], [-1, 0, 0]]);
    rim(b, rows, shade(stripe, 1.1), { h: s < 0 ? () => 1 : wedge(0, 0.06), low: 0.22 }); bulbs(b, Math.round(R * 3), (v) => on(v * 0.94 + 0.03, s * (w / 2 + RT + 0.08), R + 0.1), halo);
  }
  for (const [v, s] of [[0.27, 1], [0.73, -1]]) { const p = on(v, 0, R + 0.24), q = [p[0] + s * -0.4, 0, p[2] + Math.sign(p[2]) * 1.6]; bar(b, [p[0], p[1], p[2]], q, 0.24, { c: PAL.mustard, mat: MAT.METAL, solid: false }); b.box(q[0] - 0.25, 0, q[2] - 0.25, q[0] + 0.25, 2.4, q[2] + 0.25, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
}
/**
 * Corkscrew: a ribbon wound once round the inside of a barrel that lies at `ang` degrees to the way you ride in, so simply rolling
 * straight carries you round. Leaves along +Z, shifted by 2 pi R cos(ang) to the left (side 1) or right (-1). Returns that exit point.
 */
function corkscrew(b, { R = 3.2, ang = 57, lo = -4.2, hi = 3.8, side = 1, cols, shellC, run }) {
  const s = Math.sin(ang * DEG), c = Math.cos(ang * DEG), ax = [side * s, c], ac = [-side * c, s], adv = TAU * R * c / s, n = 48, w = hi - lo, S = { mat: MAT.PAINT };
  const P = (v, off, r = R) => { const a = v * TAU, q = adv * v + off, h = r * Math.sin(a); return [ax[0] * q + ac[0] * h, R - r * Math.cos(a), ax[1] * q + ac[1] * h]; }, N = (v, g) => { const a = v * TAU; return [-ac[0] * Math.sin(a) * g, Math.cos(a) * g, -ac[1] * Math.sin(a) * g]; };
  for (const [f, t, pad] of [[0, 0.25, 1], [0.25, 0.75, 0], [0.75, 1, 1]]) cols.forEach((k, i) => b.grid(1, Math.round(n * (t - f)), (u, q) => { const v = lerp(f, t, q); return [...P(v, lo + w * (i + u) / cols.length), ...N(v, 1)]; }, { ...S, c: k, ...(pad ? { surf: SURF.SOFT } : {}) }, { uv: (u, q) => [u * w / cols.length, lerp(f, t, q) * TAU * R] }));
  b.grid(1, n, (u, v) => [...P(v, lerp(lo - RT, hi + RT, u), R + 0.22), ...N(v, -1)], { c: shellC, mat: MAT.METAL, surf: SURF.NORIDE }, { uv: (u, v) => [u * w, v * TAU * R] });
  for (const e of [-1, 1]) { rim(b, Array.from({ length: n / 2 + 1 }, (_, i) => [P(i * 2 / n, e > 0 ? hi : lo), N(i * 2 / n, 1), [ax[0] * e, 0, ax[1] * e]]), PAL.white, { h: wedge(e > 0 ? 0.1 : 0, 0.1), low: 0.22 }); bulbs(b, 11, (v) => P(v * 0.9 + 0.05, e > 0 ? hi + RT + 0.08 : lo - RT - 0.08, R + 0.1), e < 0 ? 5 : 0); }
  for (const [v, [far, most]] of run.entries()) cols.forEach((k, i) => { const p = P(v, lo + w * i / cols.length), q = P(v, lo + w * (i + 1) / cols.length); b.deck([[p[0], p[2]], [q[0], q[2]], [Math.min(q[0], most), far], [p[0], far]], [], 0.004, { c: k, mat: MAT.LANE, solid: false }); });      // its stripes run on along the bare floor, so that you can read the way in and the way out
  const end = [ax[0] * adv, 0, ax[1] * adv]; b.guide([[0, 0, -7], ...Array.from({ length: 41 }, (_, i) => P(i / 40, 0)), [end[0], 0, end[2] + 2]], { r: 3, k: 1.6 });
  for (const v of [0.36, 0.64]) { const p = P(v, 0, R + 0.2); bar(b, p, [p[0], 0, p[2]], 0.18, { c: PAL.mustard, mat: MAT.METAL, solid: false }); }
  return { end, corners: [P(0, lo), P(0, hi)] };
}

export function build(b) {
  const P = PLOTS.loop, toe = (p) => [...p].reverse().find((v) => v[1] > 0.5)[0];
  b.deck(box(P.x0, P.z0, P.x1, P.z1), [box(193 - 34.2, ZA - 3, 193 - toe(TALL), ZA + 3), box(127 + toe(SHORT), ZC - 3, 153.5, ZC + 3)], 0, { c: PAL.concreteWarm, mat: MAT.CONCRETE });
  towers(b); const turn = berm(b); runOut(b, turn); mellow(b, turn.behind); extras(b);
}

/** Steering line down a tower: very firm on the narrow brink, where a slow board turns on the spot, then firm enough to thread the loop. */
const hold = (b, pts) => { const s = pts[0][0] + 9; guideLine(b, pts.filter((q) => q[0] <= s + 2), 4, 2.4); guideLine(b, pts.filter((q) => q[0] >= s), 4, 1.2); };

function towers(b) {
  const st = { c: PAL.flagRed, mat: MAT.METAL, solid: false }, br = { c: PAL.white, mat: MAT.METAL, solid: false }, near = (p, s) => p.find((q) => q[0] > s)[0];
  A(b, () => {
    const s0 = TALL[0][0], k = near(TALL, 21.5), m = 193 - XA; slab(b, 6, TALL, RED, PAL.mustard, { kerb: [0, k], soft: [12, 40] }); hold(b, TALL); scaffold(b, 6, TALL, [s0 + 0.5, s0 + 4.4, s0 + 9, s0 + 13.5], { st, brace: br, r: 0.2, bay: 5.5 }); deckRail(b, 6, TALL[0], s0 + 4, true, 3.6); backstop(b, 6, TALL[0], PAL.mustard); gate(b, 6, TALL[0], 4.8, PAL.mustard);
    funnel(b, TALL, 1, [[7, 3], [19, 1.95], [m, 1.95]]); funnel(b, TALL, -1, [[7, 3], [19, 2.08], [m, 2.08]]);
    nook(b, 6, TALL); b.at(0, 0, m, 0, () => bigTop(b, { R: 6, w: 4.2, drift: DRIFT, c: PAL.white, stripe: PAL.flagRed, halo: 7 }));
    b.spawn({ id: 'loop', name: 'Loop-de-Loop', p: [0, yOf(TALL, s0 + 3.7), s0 + 3.7], yaw: 0, desc: 'Roll in, hang on, go round.', icon: 'loop', order: 6 });
    for (const e of [-6.6, 6.6]) bar(b, [e, 0, s0 + 0.3], [e, 36, s0 + 0.3], 0.2, st); bar(b, [-6.6, 29.6, s0 + 0.3], [6.6, 29.6, s0 + 0.3], 0.14, st);
    b.at(0, 30, s0 + 0.5, 180, () => b.sign({ text: 'LOOP-DE-\nLOOP', w: 13, h: 6, style: { bg: '#a3202c', fg: '#ffe9a8', border: '#ffcf3f', font: 'block' }, both: true, glow: true }));
    bulbs(b, 12, (v) => [lerp(-6.4, 6.4, v + 0.042), 36.3, s0 + 0.4], 4); b.at(-6.6, 35, s0 + 0.3, 0, () => flag(b, { h: 6, w: 2.4, colors: [PAL.hotPink, PAL.white, PAL.hotPink] })); b.at(6.6, 35, s0 + 0.3, 0, () => flag(b, { h: 6, w: 2.4 }));
  });
  C(b, () => {
    const s0 = SHORT[0][0], k = near(SHORT, 15), m = XC - 127; slab(b, 6, SHORT, TEAL, PAL.hotPink, { kerb: [0, k], soft: [10, 40] }); hold(b, SHORT); scaffold(b, 6, SHORT, [s0 + 0.5, s0 + 4.4, s0 + 9], { st: { ...st, c: PAL.cobalt }, brace: br, r: 0.18, bay: 5.5 }); deckRail(b, 6, SHORT[0], s0 + 4, true, 3.6); backstop(b, 6, SHORT[0], PAL.hotPink); gate(b, 6, SHORT[0], 4.8, PAL.hotPink);
    funnel(b, SHORT, 1, [[7, 3], [16, 1.72], [m, 1.72]]); funnel(b, SHORT, -1, [[7, 3], [16, 1.88], [m, 1.88]]);
    b.at(-1.3, 0, 0, 0, () => nook(b, 3.2, SHORT)); b.at(0, 0, m, 0, () => bigTop(b, { R: 4, w: 3.8, drift: 4.2, c: PAL.stuccoButter, stripe: PAL.turquoise, halo: 7 }));
  });
}

/**
 * Banked half circle that swings riders from the big loop into the corkscrew. The floor rolls up into a wall that curls past upright,
 * a low kerb runs along the inside. Whoever still makes it over the top finds a coping there, hangs in the air above it and drops back
 * into the wall; the coping stops early, so that nobody comes down beyond the end.
 */
function berm(b) {
  const { x, z, r, R, over, lead, tail } = BERM, M = 14, F = [], n = 36, st = { mat: MAT.PAINT }, W0 = R * over * DEG, OUT = 0;
  for (let i = -lead.n; i <= n + tail.n; i++) { const a = clamp(i, 0, n) / n * Math.PI, e = i < 0 ? -i / lead.n : i > n ? (i - n) / tail.n : 0; F.push({ c: [x + e * (i < 0 ? lead.len : tail.len), z], d: [-Math.sin(a), -Math.cos(a)], a, i, H: i < 0 ? Math.max(0.03, 1 - e) : clamp((n + tail.n - i) / (tail.n + OUT), 0.03, 1) }); }     // runs west, then round to the south, then east
  const at = (f, q, out = 0) => [f.c[0] + f.d[0] * (r + q.d + out), q.y + 0.008, f.c[1] + f.d[1] * (r + q.d + out)], on = (f, s) => { const a = s * f.H / R; return { d: Math.sin(a) * R / f.H, y: (1 - Math.cos(a)) * R / f.H, nd: -Math.sin(a), ny: Math.cos(a) }; };
  const cut = (f) => { const w0 = f.i < 0 ? 5.7 : ZB + 3.5 - z - r, w = w0 + (W0 - w0) * f.H ** 2.3; return Array.from({ length: M + 1 }, (_, k) => on(f, w * k / M)); };       // a sheet that is flat at the ends and bends more and more; its edges meet the edges of loop and corkscrew
  for (let i = 0; i < F.length - 1; i++) {
    const c = [PAL.hotPink, PAL.white, PAL.mustard, PAL.white][((i >> 1) + 40) % 4], S = b._s({ ...st, c }), row = [F[i], F[i + 1]].map((f) => cut(f).map((q, k) => b.vert(...at(f, q), f.d[0] * q.nd, q.ny, f.d[1] * q.nd, f.a * 12 + f.i, k * 0.6, S)));
    for (let k = 0; k < M; k++) { b.tri(row[0][k], row[0][k + 1], row[1][k + 1], S); b.tri(row[0][k], row[1][k + 1], row[1][k], S); }
  }
  // the back stands off a little more and more towards both ends, where the turn gets wider: no corner sticks out for those who ride along behind it
  const back = (f) => { const C = cut(f), e = f.i < 0 || f.i > n ? 0 : clamp(Math.abs(f.i * 2 / n - 1) * 1.6 - 0.6, 0, 1); return { d: Math.max(...C.map((q) => q.d)) + 0.45 + e, y: C[M].y }; }, top = (f) => cut(f)[M], W = b._s({ c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE });
  strip(b, F.map((f) => { const p = at(f, top(f)), q = at(f, back(f)); return [p, q, [0, 1, 0]]; }), b._s({ c: PAL.woodPly, mat: MAT.WOOD })); const outer = F.map((f) => { const p = at(f, back(f)); return [[p[0], 0, p[2]], p, [f.d[0], 0, f.d[1]]]; }); for (let i = 0; i < outer.length - 1; i += 4) strip(b, outer.slice(i, i + 5), { ...W, c: (i >> 2) % 2 ? PAL.stuccoCream : PAL.flagRed });   // tent stripes towards the street
  for (const e of [0, F.length - 1]) { const f = F[e], q = at(f, top(f)), g = at(f, back(f)); strip(b, [...cut(f).map((k) => { const p = at(f, k); return [[p[0], 0, p[2]], p, [1, 0, 0]]; }), [[g[0], 0, g[2]], [g[0], q[1], g[2]], [1, 0, 0]]], W); }
  const mid = F.filter((f) => f.H === 1), rimAt = mid.map((f) => at(f, top(f))), hang = Math.round(n * BERM.hang) + 1; b.tube(rimAt, 0.09, { c: PAL.steelCoping, mat: MAT.METAL, solid: false }, { seg: 5 }); b.edge(rimAt.slice(0, hang), { kind: 'coping', inward: mid.slice(0, hang).map((f) => [-f.d[0], -f.d[1]]) });
  bulbs(b, 16, (v) => { const f = mid[Math.round(v * (mid.length - 1))], p = at(f, top(f), 0.3); return [p[0], p[1] + 0.25, p[2]]; }, 4);
  const s0 = ZA + DRIFT, lane = Math.abs(z - s0) - r, k = (f) => { const t = clamp(Math.min(f.a, Math.PI - f.a) / 0.9, 0, 1); return at(f, on(f, lerp(lane, BERM.line, t))); };
  b.guide([[XA, 0, s0], ...F.filter((f) => f.i <= n + tail.n && (f.i <= 0 || f.i >= n || f.i % 2 === 0)).map(k), [XB, 0, ZB]], { r: 4, k: 1.1 });
  const inner = F.filter((f) => f.i <= 0 || f.i >= n || f.i % 2 === 0).map((f) => { const p = at(f, on(f, 0)); return [p, [0, 1, 0], [-f.d[0], 0, -f.d[1]]]; });
  const outside = F.slice(lead.n + n + 2).map((f) => { const q = top(f); return [at(f, q), [f.d[0] * q.nd, q.ny, f.d[1] * q.nd], [f.d[0] * q.ny, -q.nd, f.d[1] * q.ny]]; }); return { inner, outside, behind: outer.map(([p, , o]) => [p, o]) };
}

function runOut(b, { inner, outside }) {
  const { corners } = b.at(XB, 0.008, ZB, 90, () => corkscrew(b, { side: 1, cols: SUGAR, shellC: PAL.plum, run: [[BERM.x + BERM.tail.len - XB, ZB - BERM.z - BERM.r], [175 - XB, 99]] })), [c, e] = corners.map((p) => [XB + p[2], 0, ZB - p[0]]);      // back from the corkscrew's own frame
  rim(b, [...outside, [c, [0, 1, 0], [0, 0, 1]]], PAL.white);      // closes the slot between the end of the big wall and the corkscrew
  rim(b, [[[XA, 0, ZA + DRIFT + 2.1], [0, 1, 0], [0, 0, 1]], ...inner, [e, [0, 1, 0], [0, 0, -1]]], PAL.white, { h: () => 0.43 });      // and one long kerb on the inside, all the way from the loop
  // a soft mattress where people come down who left the big wall too late or too high
  b.at(149.4, 0.008, 82.7, 90, () => b.funbox({ w: 2.4, h: 0.06, up: 0.5, top: 12, down: 0.5, side: 0.5, style: { c: PAL.stuccoSky, mat: MAT.FROST, surf: SURF.SOFT } }));
  // The long quarter: both lines finish here. It bends round a wide circle, so it sends you back towards the middle and not into the loops.
  const rad = 94, T = QP.map(([d, y, nd, ny]) => ({ d, y, nd, ny })), D = T[T.length - 1].d, pad = T.findIndex((q) => q.y > 2.6), cols = [PAL.turquoise, PAL.white, PAL.hotPink, PAL.white, PAL.mustard, PAL.white], n = 12, a0 = 74.5 * DEG, da = 31 * DEG / n, wall = { c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE };
  b.at(QX - rad, 0.008, 85, 0, () => {
    for (let i = 0; i < n; i++) for (const [part, st] of [[T.slice(0, pad + 1), { mat: MAT.PAINT, surf: SURF.SOFT }], [T.slice(pad), { mat: MAT.PAINT }]]) b.revolve(part.map((q) => [rad + q.d, q.y, q.nd, q.ny]), 2, { ...st, c: cols[i % 6] }, { a0: a0 + i * da, a1: a0 + (i + 1) * da, uv: (a, w) => [a * rad, w] });
    const on = (r, y) => (_, i) => [r * Math.sin(a0 + da * i), y, r * Math.cos(a0 + da * i)], A = { length: n + 1 }, end = a0 + n * da, R1 = rad + D + 3;
    b.revolve([[rad + D, QH, 0, 1], [R1, QH, 0, 1]], n, { c: PAL.woodPly, mat: MAT.WOOD }, { a0, a1: end }); for (let i = 0; i < n; i++) b.revolve([[R1, 0, 1, 0], [R1, QH, 1, 0]], 1, { ...wall, c: i % 2 ? PAL.stuccoCream : PAL.turquoise }, { a0: a0 + i * da, a1: a0 + (i + 1) * da });
    for (const [a, s] of [[a0, -1], [end, 1]]) { const p = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)], nr = [Math.cos(a) * s, 0, -Math.sin(a) * s]; strip(b, [...T.map((q) => [p(rad + q.d, 0), p(rad + q.d, q.y), nr]), [p(R1, 0), p(R1, QH), nr]], b._s(wall)); }
    const lip = Array.from(A, on(rad + D, QH)), last = (end - a0) * (rad + D) - 1.7;
    b.tube(lip.map((q) => [q[0], q[1] - 0.021, q[2]]), 0.06, { c: PAL.steelCoping, mat: MAT.METAL, solid: false, detail: true }, { seg: 6 }); catcher(b, (s) => { const q = a0 + s / (rad + D); return [(rad + D) * Math.sin(q), QH, (rad + D) * Math.cos(q)]; }, [1.7, 12, last], (P) => P.map((q) => [-q[0], -q[2]]));      // ends a little before the pipe does
    const st = { c: PAL.white, mat: MAT.METAL, solid: false }; for (const y of [QH + 0.6, QH + 1.15]) b.tube(Array.from(A, on(R1 - 0.1, y)), 0.05, st, { seg: 4, caps: false }); for (let i = 0; i <= n; i++) bar(b, on(R1 - 0.1, QH)(0, i), on(R1 - 0.1, QH + 1.15)(0, i), 0.04, st);
    b.revolve([[R1 - 0.05, QH, -1, 0], [R1 - 0.05, QH + 6, -1, 0]], n, NET, { a0, a1: end });
    for (const [a, g] of [[a0, 0], [end, 1]]) { const p = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)], q = [p(rad + 2.5, 0), p(rad + D + 0.3, 0), p(rad + D + 0.3, QH + 6), p(rad + 2.5, QH + 6)]; b.quad(...(g ? q : q.reverse()), NET); }      // and at both ends of the wall, or a rider who drifts along it comes down behind it; the deck itself stays open
  });
  // Soft steering across the yard: from the corkscrew to the long quarter, and from there round to the mellow line, which bounces you between two quarters for as long as you like.
  const run = (r, k, ...pts) => b.guide(pts.map(([x, z]) => [x, 0, z]), { r, k });
  run(6.5, 1.8, [XB + 7.5, ZB - 11], [QX - 2, ZB - 10]); run(12, 1.2, [134.5, 89], [QX, 89]); run(6, 1.6, [QX, 71], [172, 75], [165, 80], [156, 82.5], [146, 85], [134.5, 88]); run(8.5, 1.6, [XC, ZC - 4.2], [QX, ZC - 4.2]);
  run(6, 0, [131.5, 77], [131.5, 103]); run(6, 0, ...[59, 72, 85, 98, 111].map((z) => [QX + 4 - (z - 85) ** 2 / 2 / rad, z]));      // no pull on the walls themselves: there it would only turn people sideways
}

/** Ground-level line for beginners: rollers, a little table, a low rail and ledge, and a quarter at the west end that turns you round again. */
function mellow(b, behind) {
  b.at(134, 0, 89, 90, () => {
    const n = 24, len = 16, h = 0.55, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = TAU * 2 * t, dy = h * TAU / len * Math.sin(a), l = Math.hypot(1, dy); return [6 + len * t, 0.008 + h * (1 - Math.cos(a)) / 2, -dy / l, 1 / l]; });
    RED.forEach((c, i) => b.profile(-4.5 + i * 1.8, -2.7 + i * 1.8, P, { style: { c: i % 2 ? PAL.white : PAL.mustard, mat: MAT.PAINT }, sides: false, ends: false, nu: 1 })); flanks(b, 9, P, { c: PAL.hotPink, mat: MAT.PAINT });
    b.at(0, 0, 25, 0, () => table(b, { w: 6, th: 11, R: 12, up: 1.2, len: 3.4, Rc: 12, Rk: 10, cols: SUGAR, side: PAL.turquoise }));
    b.at(-6.5, 0, 9, 0, () => b.rail([[0, 0.4, 0], [0, 0.4, 9]], { r: 0.05, c: PAL.cobalt })); pad(b, -8.2, 0, 9, { w: 0.9, h: 0.22, len: 11, nose: 1.4, c: PAL.stuccoMint });
  });
  b.at(134.5, 0.008, 91.5, 270, () => {
    const w = 19, P = track(0, 0, 0).arc(40, 7).arc(88, 3.2).pts, [run, h] = P[P.length - 1], z = run + 1.3, k = P.findIndex((q) => q[1] > 1.6), wall = { c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE }, st = { c: PAL.white, mat: MAT.METAL, solid: false }, o = { sides: false, ends: false, nu: 2 };
    b.profile(-w / 2, w / 2, P.slice(0, k + 1), { style: { c: PAL.mustard, mat: MAT.PAINT, surf: SURF.SOFT }, ...o }); b.profile(-w / 2, w / 2, P.slice(k), { style: { c: PAL.mustard, mat: MAT.PAINT }, ...o });
    b.quad([w / 2, h, run], [-w / 2, h, run], [-w / 2, h, z], [w / 2, h, z], { c: PAL.woodPly, mat: MAT.WOOD }); b.quad([w / 2, 0, z], [-w / 2, 0, z], [-w / 2, h, z], [w / 2, h, z], wall);
    for (const s of [-1, 1]) strip(b, [...P.map((q) => [[s * w / 2, 0, q[0]], [s * w / 2, q[1], q[0]], [s, 0, 0]]), [[s * w / 2, 0, z], [s * w / 2, h, z], [s, 0, 0]]], b._s(wall));
    for (const y of [0.6, 1.15]) bar(b, [-w / 2, h + y, z - 0.08], [w / 2, h + y, z - 0.08], 0.05, st); for (let i = 0; i <= 5; i++) bar(b, [lerp(-w / 2, w / 2, i / 5), h, z - 0.08], [lerp(-w / 2, w / 2, i / 5), h + 1.15, z - 0.08], 0.04, st);
    b.quad([-w / 2, h, z - 0.08], [w / 2, h, z - 0.08], [w / 2, h + 5, z - 0.08], [-w / 2, h + 5, z - 0.08], NET); for (const e of [-1, 1]) { const q = [[e * w / 2, 0, 2.2], [e * w / 2, 0, run + 0.3], [e * w / 2, h + 6, run + 0.3], [e * w / 2, h + 6, 2.2]]; b.quad(...(e > 0 ? q : q.reverse()), NET); }
    b.tube([[-w / 2, h - 0.02, run], [w / 2, h - 0.02, run]], 0.06, { c: PAL.steelCoping, mat: MAT.METAL, solid: false, detail: true }, { seg: 6 }); catcher(b, (x) => [x, h, run], [1 - w / 2, -5, 4, w / 2 - 2.5], () => [0, -1]);
  });
  // Banks where the yard ends in a wall: whoever drifts that way rolls up and is turned back instead of stopping dead. Each row: foot, ridge, height.
  const bank = (rows, c) => strip(b, rows.map(([[x0, z0], [x1, z1], h]) => { const w = Math.hypot(x1 - x0, z1 - z0), l = Math.hypot(w, h); return [[x0, 0.008, z0], [x1, h, z1], [(x0 - x1) / w * h / l, w / l, (z0 - z1) / w * h / l]]; }), b._s({ c, mat: MAT.PAINT }));
  bank([[128.4, 0.02], [130.4, 1.8], [149, 1.8], [153.4, 0.02]].map(([x, h]) => [[x, 98.4], [x, 101.5], h]), PAL.turquoise);
  strip(b, [[128.4, 0.02], [130.4, 1.8], [145.1, 1.8]].map(([x, h]) => [[x, h, 101.5], [x, 0.008, 104.2], [0, 2.7 / Math.hypot(2.7, h), h / Math.hypot(2.7, h)]]), b._s({ c: PAL.turquoise, mat: MAT.PAINT }));      // down again on the far side, under the tower
  const lb = Math.hypot(3.1, 1.8), up = [0, 3.1 / lb, -1.8 / lb]; rim(b, [130.4, 137.8, 145.1].map((x) => [[x, 1.8, 101.5], up, [0, 1.8 / lb, 3.1 / lb]]), PAL.white, { low: 0 });      // a bumper on the ridge: under the tower stand posts and a wall
  const w = 1.6; bank([30, 32, 34, 36, 37, 38, 40].map((i, k, A) => { const [p, o] = behind[i + BERM.lead.n]; return [[p[0] + o[0] * (w + 0.01), p[2] + o[2] * (w + 0.01)], [p[0] + o[0] * 0.01, p[2] + o[2] * 0.01], k && k < A.length - 1 ? 1 : 0.02]; }), PAL.hotPink);
}

function extras(b) {
  const hi = [193 - TALL[0][0] - 3.7, yOf(TALL, TALL[0][0] + 3.7), ZA], mid = [127 + SHORT[0][0] + 3.7, yOf(SHORT, SHORT[0][0] + 3.7), ZC];
  for (const [x, z] of [[174.5, 74], [137.5, 84]]) b.lift({ p: [x, 0, z], to: hi, yaw: 270, label: 'Big loop' }); for (const [x, z] of [[174.5, 98], [137.5, 97]]) b.lift({ p: [x, 0, z], to: mid, yaw: 90, label: 'Little loop' });
  b.zone({ name: 'Loop-de-Loop', sub: 'Keep your arms inside the ride', box: [127, -1, 47, 193, 60, 113] });
  b.gap({ name: 'Over the Funnel Cake', pts: 250, a: [159, 0.4, 85, 165, 3, 93], b: [165.5, -1, 85, 180, 3, 93] }); b.gap({ name: 'Wrong Way Round', pts: 600, a: [160, 0.1, 85, 166.5, 4, 93], b: [146, -1, 85, 159.5, 3, 93] });
  for (const [x, y, z, a] of [[187, QH, 72, 0], [187, QH, 98, 0], [128.2, WH, 91.5, 0], [BERM.x, 0, BERM.z, 0]]) b.at(x, y, z, a, () => lamp(b, { h: 6.5, kind: 'deco', c: PAL.flagRed }));      // on the decks and in the eye of the big turn, out of everybody's way
  for (const [x, z, s] of [[190.5, 50, 1], [190.5, 111, 2]]) b.at(x, 0, z, 0, () => palm(b, { h: 8.5, seed: s }));
  const paint = (o, c) => b.deck(o, [], 0.012, { c, mat: MAT.LANE, solid: false });     // target rings on the island, candy stripes along the fast lanes
  b.at(BERM.x, 0.012, BERM.z, 0, () => [[6, PAL.hotPink], [4.5, PAL.white], [3, PAL.mustard], [1.5, PAL.flagRed]].forEach(([q, c]) => b.revolve([[q - 1.5, 0, 0, 1], [q, 0, 0, 1]], 20, { c, mat: MAT.LANE, solid: false })));
  // stripes on the bare floor between the pieces of each line: the tower's own as far as the ring, the ring's own behind it
  const lines = (x0, x1, z, cols, at) => cols.forEach((c, i) => paint(box(x0, z + at[i], x1, z + at[i + 1]), c)), after = (w) => [-w / 2, -w * 0.32 - 0.25, 0.25 - w * 0.32, w * 0.32 - 0.25, w * 0.32 + 0.25, w / 2], T = PAL.turquoise, Y = PAL.stuccoButter, W = PAL.white, F = PAL.flagRed;
  lines(XA, 193 - 34.2, ZA, RED, [-2.08, -1.8, -0.6, 0.6, 1.8, 1.95]); lines(BERM.x + BERM.lead.len, XA, ZA + DRIFT, [W, F, W, F, W], after(4.2));
  lines(127 + 26.5, XC, ZC, [W, T, W], [-1.72, -0.6, 0.6, 1.88]); lines(XC, 174, ZC - 4.2, [Y, T, Y, T, Y], after(3.8));
  const { x, z, r, R } = BERM; for (const [a, n] of [[0.55, 3], [1.57, 2], [2.6, 3]]) lights(b, [x, 6.6, z], [x - Math.sin(a) * (r + R), 7.5, z - Math.cos(a) * (r + R)], { sag: 0.7, n });
}
