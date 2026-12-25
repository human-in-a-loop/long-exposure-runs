// Loop-de-Loop: a fairground stunt garden packed into one block. The big tower feeds a 12 m loop, a berm that swings you round
// and a corkscrew; the small tower feeds an 8 m loop; both end at one long quarter pipe. A mellow line rolls between them.
import { track, transition, shade, circle } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { lamp, palm, lights, flag } from '../props.js';
import { PLOTS } from '../layout.js';
import { TAU, DEG, lerp, clamp } from '../../core/math.js';
import { down, strip, bar, slab, scaffold, deckRail, table, guideLine } from './bigshoulders.js';

const RED = [PAL.flagRed, PAL.white, PAL.flagRed, PAL.white, PAL.flagRed], TEAL = [PAL.turquoise, PAL.white, PAL.turquoise, PAL.white, PAL.turquoise], SUGAR = [PAL.hotPink, PAL.white, PAL.mustard, PAL.white, PAL.hotPink];
const ZA = 55, ZC = 104.5, XA = 155, XC = 158;                       // lanes and loop centres: A runs west, C runs east
const DRIFT = 4.6, BERM = { x: 145, z: ZA + DRIFT + 9, r: 9.9, R: 5.2, over: 112 }, ZB = BERM.z + 9;
const QX = 181;                                                     // foot of the long quarter
/** Roll-in whose foot lands on local z = foot. */
const drop = (o) => { const p = down(track(0, o.top, 0).line(o.deck), 0, o.Rc, o.slope, o.Rk), d = o.foot - p.z; for (const q of p.pts) q[0] += d; return p.pts; };
const TALL = drop({ top: 24.6, deck: 4.6, Rc: 6.5, slope: 58, Rk: 13, foot: 33.5 }), SHORT = drop({ top: 15.6, deck: 4.6, Rc: 6, slope: 55, Rk: 11, foot: 26.5 });
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const A = (b, fn) => b.at(193, 0, ZA, 270, fn), C = (b, fn) => b.at(127, 0, ZC, 90, fn);

/** Rows of bulbs along a rim. at(i) gives a point; every few bulbs carry a real halo. */
function bulbs(b, n, at, halo = 4) { const cols = [0xffd27a, PAL.hotPink, 0xfff0c8, PAL.turquoise]; for (let i = 0; i < n; i++) { const p = at(i / n), c = cols[i % 4]; b.box(p[0] - 0.09, p[1] - 0.09, p[2] - 0.09, p[0] + 0.09, p[1] + 0.09, p[2] + 0.09, { c, mat: MAT.GLOW, solid: false, detail: true }, { faces: 'xXYyzZ' }); if (halo && i % halo === 0) b.glow({ p, c, r: 1, day: true, pool: 0 }); } }
/** b.loop plus a painted centre stripe, bulbs on both rims and two legs. */
function bigTop(b, { R, w, drift, c, stripe, halo }) {
  b.loop({ R, w, drift, style: { c, mat: MAT.PAINT }, shellStyle: { c: shade(stripe, 0.9), mat: MAT.METAL } });
  const xAt = (v) => drift * (v - Math.sin(TAU * v) / TAU * 0.6), on = (v, x, r = R) => { const a = v * TAU; return [xAt(v) + x, R - r * Math.cos(a), r * Math.sin(a)]; }, n = Math.round(R * 14);
  for (const x of [-w * 0.32, w * 0.32]) b.grid(1, n, (u, v) => { const a = v * TAU, p = on(v, x + (u - 0.5) * 0.5, R - 0.015); return [...p, 0, Math.cos(a), -Math.sin(a)]; }, { c: stripe, mat: MAT.PAINT, solid: false }, { uv: (u, v) => [u, v * R * 6] });
  for (const s of [-1, 1]) bulbs(b, Math.round(R * 3), (v) => on(v * 0.94 + 0.03, s * (w / 2 + 0.12), R + 0.1), halo);
  for (const [v, s] of [[0.27, 1], [0.73, -1]]) { const p = on(v, 0, R + 0.24), q = [p[0] + s * -0.4, 0, p[2] + Math.sign(p[2]) * 1.6]; bar(b, [p[0], p[1], p[2]], q, 0.24, { c: PAL.mustard, mat: MAT.METAL, solid: false }); b.box(q[0] - 0.25, 0, q[2] - 0.25, q[0] + 0.25, 2.4, q[2] + 0.25, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
}
/**
 * Corkscrew: a ribbon wound once round the inside of a barrel that lies at `ang` degrees to the way you ride in, so simply rolling
 * straight carries you round. Leaves along +Z, shifted by 2 pi R cos(ang) to the left (side 1) or right (-1). Returns that exit point.
 */
function corkscrew(b, { R = 3.2, ang = 50, w = 6, side = 1, cols, shellC }) {
  const s = Math.sin(ang * DEG), c = Math.cos(ang * DEG), ax = [side * s, c], ac = [-side * c, s], adv = TAU * R * c / s, n = 48, S = { mat: MAT.PAINT };
  const P = (v, off, r = R) => { const a = v * TAU, q = adv * v + off, h = r * Math.sin(a); return [ax[0] * q + ac[0] * h, R - r * Math.cos(a), ax[1] * q + ac[1] * h]; }, N = (v, g) => { const a = v * TAU; return [-ac[0] * Math.sin(a) * g, Math.cos(a) * g, -ac[1] * Math.sin(a) * g]; };
  cols.forEach((k, i) => b.grid(1, n, (u, v) => [...P(v, w * ((i + u) / cols.length - 0.5)), ...N(v, 1)], { ...S, c: k }, { uv: (u, v) => [u * w / cols.length, v * TAU * R] }));
  b.grid(1, n, (u, v) => [...P(v, w * (u - 0.5), R + 0.22), ...N(v, -1)], { c: shellC, mat: MAT.METAL, surf: SURF.NORIDE }, { uv: (u, v) => [u * w, v * TAU * R] });
  for (const e of [-1, 1]) { strip(b, Array.from({ length: n + 1 }, (_, i) => [P(i / n, e * w / 2), P(i / n, e * w / 2, R + 0.22), [ax[0] * e, 0, ax[1] * e]]), b._s({ c: shellC, mat: MAT.METAL, surf: SURF.NORIDE })); bulbs(b, 11, (v) => P(v * 0.9 + 0.05, e * (w / 2 + 0.1), R + 0.1), e < 0 ? 5 : 0); }
  const end = [ax[0] * adv, 0, ax[1] * adv]; b.guide([[0, 0, -7], ...Array.from({ length: 41 }, (_, i) => P(i / 40, 0)), [end[0], 0, end[2] + 8]], { r: 3, k: 1 });
  for (const v of [0.36, 0.64]) { const p = P(v, 0, R + 0.2); bar(b, p, [p[0], 0, p[2]], 0.18, { c: PAL.mustard, mat: MAT.METAL, solid: false }); }
  return end;
}

export function build(b) {
  const P = PLOTS.loop, toe = (p) => [...p].reverse().find((v) => v[1] > 0.5)[0];
  b.deck(box(P.x0, P.z0, P.x1, P.z1), [box(193 - 33.5, ZA - 3, 193 - toe(TALL), ZA + 3), box(127 + toe(SHORT), ZC - 3, 153.5, ZC + 3)], 0, { c: PAL.concreteWarm, mat: MAT.CONCRETE });
  towers(b); berm(b); runOut(b); mellow(b); extras(b);
}

function towers(b) {
  const st = { c: PAL.flagRed, mat: MAT.METAL, solid: false }, br = { c: PAL.white, mat: MAT.METAL, solid: false };
  A(b, () => {
    slab(b, 6, TALL, RED, PAL.mustard, { kerb: 29 }); guideLine(b, TALL, 4, 0.8); const s0 = TALL[0][0]; scaffold(b, 6, TALL, [s0 + 0.5, s0 + 4.4, s0 + 9, s0 + 13.5], { st, brace: br, r: 0.2, bay: 5.5 }); deckRail(b, 6, TALL[0], s0 + 4);
    b.at(0, 0, 193 - XA, 0, () => bigTop(b, { R: 6, w: 4.2, drift: DRIFT, c: PAL.white, stripe: PAL.flagRed, halo: 7 }));
    b.spawn({ id: 'loop', name: 'Loop-de-Loop', p: [0, TALL[0][1], s0 + 3.6], yaw: 0, desc: 'Roll in, hang on, go round.', icon: 'loop', order: 6 });
    for (const e of [-6.6, 6.6]) bar(b, [e, 0, s0 + 0.3], [e, 36, s0 + 0.3], 0.2, st); bar(b, [-6.6, 29.6, s0 + 0.3], [6.6, 29.6, s0 + 0.3], 0.14, st);
    b.at(0, 30, s0 + 0.5, 180, () => b.sign({ text: 'LOOP-DE-\nLOOP', w: 13, h: 6, style: { bg: '#a3202c', fg: '#ffe9a8', border: '#ffcf3f', font: 'block' }, both: true, glow: true }));
    bulbs(b, 12, (v) => [lerp(-6.4, 6.4, v + 0.042), 36.3, s0 + 0.4], 4); b.at(-6.6, 35, s0 + 0.3, 0, () => flag(b, { h: 6, w: 2.4, colors: [PAL.hotPink, PAL.white, PAL.hotPink] })); b.at(6.6, 35, s0 + 0.3, 0, () => flag(b, { h: 6, w: 2.4 }));
  });
  C(b, () => {
    slab(b, 6, SHORT, TEAL, PAL.hotPink, { kerb: 23 }); guideLine(b, SHORT, 4, 0.8); const s0 = SHORT[0][0]; scaffold(b, 6, SHORT, [s0 + 0.5, s0 + 4.4, s0 + 9], { st: { ...st, c: PAL.cobalt }, brace: br, r: 0.18, bay: 5.5 }); deckRail(b, 6, SHORT[0], s0 + 4);
    b.at(0, 0, XC - 127, 0, () => bigTop(b, { R: 4, w: 3.8, drift: 4.2, c: PAL.stuccoButter, stripe: PAL.turquoise, halo: 7 }));
  });
}

/** Half-circle wall that swings riders from the big loop into the corkscrew. Floor stays flat, the outer wall curls past vertical so nobody flies out. */
function berm(b) {
  const { x, z, r, R, over } = BERM, M = 14, F = [], n = 40, st = { mat: MAT.PAINT };
  for (let i = -4; i <= n + 3; i++) { const a = clamp(i, 0, n) / n * Math.PI, e = i < 0 ? i : i > n ? n - i : 0; F.push({ c: [x - e * -1.5, z], d: [-Math.sin(a), -Math.cos(a)], a, i }); }     // runs west, then round to the south, then east
  const H = (f) => (f.i < 0 ? Math.max(0.12, 1 + f.i / 4.2) : f.i > n ? Math.max(0.12, 1 - (f.i - n) / 3.6) : 1), at = (f, q, out = 0) => [f.c[0] + f.d[0] * (r + q.d + out), q.y, f.c[1] + f.d[1] * (r + q.d + out)];
  const cut = (f) => Array.from({ length: M + 1 }, (_, k) => { const a = over * DEG * H(f) * k / M; return { d: R * Math.sin(a), y: R * (1 - Math.cos(a)), nd: -Math.sin(a), ny: Math.cos(a) }; });
  for (let i = 0; i < F.length - 1; i++) {
    const c = [PAL.hotPink, PAL.white, PAL.mustard, PAL.white][((i >> 1) + 40) % 4], S = b._s({ ...st, c }), row = [F[i], F[i + 1]].map((f) => cut(f).map((q, k) => b.vert(...at(f, q), f.d[0] * q.nd, q.ny, f.d[1] * q.nd, f.a * 12 + f.i, k * 0.6, S)));
    for (let k = 0; k < M; k++) { b.tri(row[0][k], row[0][k + 1], row[1][k + 1], S); b.tri(row[0][k], row[1][k + 1], row[1][k], S); }
  }
  const back = (f) => ({ d: R * Math.sin(Math.min(Math.PI / 2, over * DEG * H(f))) + 0.45, y: cut(f)[M].y }), top = (f) => cut(f)[M], W = b._s({ c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE });
  strip(b, F.map((f) => { const p = at(f, top(f)), q = at(f, back(f)); return [p, q, [0, 1, 0]]; }), b._s({ c: PAL.woodPly, mat: MAT.WOOD })); const outer = F.map((f) => { const p = at(f, back(f)); return [[p[0], 0, p[2]], p, [f.d[0], 0, f.d[1]]]; }); for (let i = 0; i < outer.length - 1; i += 4) strip(b, outer.slice(i, i + 5), { ...W, c: (i >> 2) % 2 ? PAL.stuccoCream : PAL.flagRed });   // tent stripes towards the street
  for (const e of [0, F.length - 1]) { const f = F[e], q = at(f, top(f)), g = at(f, back(f)); strip(b, [...cut(f).map((k) => { const p = at(f, k); return [[p[0], 0, p[2]], p, [1, 0, 0]]; }), [[g[0], 0, g[2]], [g[0], q[1], g[2]], [1, 0, 0]]], W); }
  const mid = F.filter((f) => H(f) === 1); b.tube(mid.map((f) => at(f, top(f))), 0.09, { c: PAL.steelCoping, mat: MAT.METAL, solid: false }, { seg: 5 });
  bulbs(b, 16, (v) => { const f = mid[Math.round(v * (mid.length - 1))], p = at(f, top(f), 0.3); return [p[0], p[1] + 0.25, p[2]]; }, 4);
  const k = (f) => { const t = clamp(Math.min(f.a, Math.PI - f.a) / 0.9, 0, 1), a = 62 * DEG * t; return at(f, { d: lerp(-0.9, R * Math.sin(a), t), y: R * (1 - Math.cos(a)) }); };
  b.guide([[x + 8, 0, ZA + DRIFT], ...F.filter((f) => f.i >= 0 && f.i <= n && f.i % 2 === 0).map(k), [x + 6, 0, ZB]], { r: 4.5, k: 0.9 });
}

function runOut(b) {
  b.at(149.5, 0, ZB, 90, () => corkscrew(b, { side: 1, cols: SUGAR, shellC: PAL.plum }));
  // The long quarter: both lines finish here. It bends round a wide circle, so it sends you back towards the middle and not into the loops.
  const rad = 94, T = transition(4, 4.3), cols = [PAL.turquoise, PAL.white, PAL.hotPink, PAL.white, PAL.mustard, PAL.white], n = 12, a0 = 74.5 * DEG, da = 31 * DEG / n, wall = { c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE };
  b.at(QX - rad, 0, 85, 0, () => {
    for (let i = 0; i < n; i++) b.revolve(T.map((q) => [rad + q.d, q.y, q.nd, q.ny]), 2, { c: cols[i % 6], mat: MAT.PAINT }, { a0: a0 + i * da, a1: a0 + (i + 1) * da, uv: (a, w) => [a * rad, w] });
    const on = (r, y) => (_, i) => [r * Math.sin(a0 + da * i), y, r * Math.cos(a0 + da * i)], A = { length: n + 1 }, end = a0 + n * da, R1 = rad + 7.2;
    b.revolve([[rad + 4, 4.3, 0, 1], [R1, 4.3, 0, 1]], n, { c: PAL.woodPly, mat: MAT.WOOD }, { a0, a1: end }); for (let i = 0; i < n; i++) b.revolve([[R1, 0, 1, 0], [R1, 4.3, 1, 0]], 1, { ...wall, c: i % 2 ? PAL.stuccoCream : PAL.turquoise }, { a0: a0 + i * da, a1: a0 + (i + 1) * da });
    for (const [a, s] of [[a0, -1], [end, 1]]) { const p = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)], nr = [Math.cos(a) * s, 0, -Math.sin(a) * s]; strip(b, [...T.map((q) => [p(rad + q.d, 0), p(rad + q.d, q.y), nr]), [p(R1, 0), p(R1, 4.3), nr]], b._s(wall)); }
    const lip = Array.from(A, on(rad + 4, 4.3)); b.coping(lip, lip.map((q) => [-q[0], -q[2]]), { r: 0.06 });
    const st = { c: PAL.white, mat: MAT.METAL, solid: false }; for (const y of [4.9, 5.45]) b.tube(Array.from(A, on(R1 - 0.1, y)), 0.05, st, { seg: 4, caps: false }); for (let i = 0; i <= n; i++) bar(b, on(R1 - 0.1, 4.3)(0, i), on(R1 - 0.1, 5.45)(0, i), 0.04, st);
    b.revolve([[R1 - 0.05, 4.3, -1, 0], [R1 - 0.05, 6.9, -1, 0]], n, { vis: false, surf: SURF.NORIDE }, { a0, a1: end });
  });
}

/** Ground-level line for beginners: rollers, a little table, a low rail and a small bank at each end. */
function mellow(b) {
  b.at(134, 0, 89, 90, () => {
    const n = 24, len = 16, h = 0.55, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = TAU * 2 * t, dy = h * TAU / len * Math.sin(a), l = Math.hypot(1, dy); return [6 + len * t, h * (1 - Math.cos(a)) / 2, -dy / l, 1 / l]; });
    RED.forEach((c, i) => b.profile(-3.5 + i * 1.4, -2.1 + i * 1.4, P, { style: { c: i % 2 ? PAL.white : PAL.mustard, mat: MAT.PAINT }, sides: false, ends: false, nu: 1 })); for (const s of [-1, 1]) strip(b, P.map(([z, y]) => [[s * 3.5, 0, z], [s * 3.5, y, z], [s, 0, 0]]), b._s({ c: PAL.hotPink, mat: MAT.METAL, surf: SURF.NORIDE }));
    b.at(0, 0, 25, 0, () => table(b, { w: 6, th: 11, R: 12, up: 1.2, len: 3.4, Rc: 12, Rk: 10, cols: SUGAR, side: PAL.turquoise }));
    b.at(-4.9, 0, 9, 0, () => b.rail([[0, 0.4, 0], [0, 0.4, 9]], { r: 0.05, c: PAL.cobalt })); b.at(4.7, 0, 24, 0, () => b.ledge({ w: 0.8, h: 0.36, len: 8, style: { c: PAL.stuccoMint, mat: MAT.CONCRETE } }));
    b.at(0, 0, 0.5, 180, () => b.quarter({ w: 9, R: 2.6, h: 1.3, deck: 1.2, style: { c: PAL.mustard, mat: MAT.PAINT }, sideStyle: { c: PAL.cobalt, mat: MAT.METAL } }));
  });
}

function extras(b) {
  const hi = [193 - TALL[0][0] - 2.4, TALL[0][1], ZA], mid = [127 + SHORT[0][0] + 2.4, SHORT[0][1], ZC];
  for (const [x, z] of [[177, 72], [140, 82.5]]) b.lift({ p: [x, 0, z], to: hi, yaw: 270, label: 'Big loop' }); for (const [x, z] of [[177, 95], [136.5, 97]]) b.lift({ p: [x, 0, z], to: mid, yaw: 90, label: 'Little loop' });
  b.zone({ name: 'Loop-de-Loop', sub: 'Keep your arms inside the ride', box: [127, -1, 47, 193, 60, 113] });
  b.gap({ name: 'Over the Funnel Cake', pts: 250, a: [159, 0.4, 85, 165, 3, 93], b: [165.5, -1, 85, 180, 3, 93] }); b.gap({ name: 'Wrong Way Round', pts: 600, a: [160, 0.1, 85, 166.5, 4, 93], b: [146, -1, 85, 159.5, 3, 93] });
  for (const [x, z, y] of [[172, 80, 180], [146, 98, 180], [139, 68.6, 90], [172, 98, 0]]) b.at(x, 0, z, y, () => lamp(b, { h: 6.5, kind: 'deco', c: PAL.flagRed }));
  for (const [x, z, s] of [[190.5, 50, 1], [190.5, 111, 2]]) b.at(x, 0, z, 0, () => palm(b, { h: 8.5, seed: s }));
  const paint = (o, c, y) => b.deck(o, [], y, { c, mat: MAT.LANE, solid: false });     // target rings on the island, candy stripes along the fast lanes
  [[7.2, PAL.hotPink], [5.4, PAL.white], [3.6, PAL.mustard], [1.8, PAL.flagRed]].forEach(([q, c], i) => paint(circle(q, 24, BERM.x - 1, BERM.z), c, 0.012 + i * 0.006));
  RED.forEach((c, i) => { paint(box(145.5, ZA + DRIFT - 2.1 + i * 0.84, 154, ZA + DRIFT - 1.26 + i * 0.84), c, 0.012); paint(box(160, 100.3 + (i - 2.5) * 0.8, 177, 100.3 + (i - 1.5) * 0.8), TEAL[i], 0.012); paint(box(162, 64.7 + (i - 2.5) * 0.8, 177, 64.7 + (i - 1.5) * 0.8), SUGAR[i], 0.012); });
  lights(b, [139, 6.6, 68.6], [150, 9, 80], { sag: 0.6, n: 6 }); 
}
