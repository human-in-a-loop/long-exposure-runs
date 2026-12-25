// The river bridges: wave-topped steel trusses, little copper-roofed bridge houses, and one drawbridge that never quite came down.
import { MAT, SURF, PAL } from '../materials.js';
import { track, frames, shade, mixCol } from '../kit.js';
import { ROADS } from '../layout.js';
import { roadFrame, roadPaint } from './streets.js';
import { RAMPS } from './river.js';
import { sheet, span, bar, mark, face, patch, kerbWall } from './util.js';

const L = 33, HALF = 7, RED = PAL.bridgeRed, PATINA = 0x4fb5a0;
/**
 * Leaf of the stuck drawbridge, from the street towards the water: flat, a gentle curve, a straight climb, then a kick at the lip. The deck is
 * slick steel from PLATE on: it hurries you along, so anybody who just keeps pushing clears the water, and nobody is stood up on it after a splash.
 */
export const GAP = 3.3;
const HINGE = 16.5, CLIMB = 7, BEND = 40, KICK = 24, KICK_R = 8, PLATE = 3;

export function buildBridges(b) {
  ROADS.forEach((r, i) => { if (!r.bridge) return; const el = Math.abs(r.c) === 120; if (r.jump) drawbridge(b, r); else b.at(r.c, 0, 0, 0, () => { deck(b, r.c); truss(b, el, i, r.c); }); if (!r.jump) roadFrame(b, r, () => roadPaint(b, r, i)); b.at(r.c, 0, 0, 0, () => houses(b, i)); });
}
/** Stretch of a bridge side that has a parapet: it stops short where a riverwalk ramp arrives level with the deck. */
const sideSpan = (c, s) => { const at = (z) => RAMPS.some((r) => r.side === z && r.dir === s && Math.abs(r.x - c - s * HALF) < 0.1); return [at(-1) ? 4.8 - L : -L, at(1) ? L - 4.8 : L]; };
const beam = (b, s, z0, z1) => { const x0 = s < 0 ? -HALF : HALF - 0.45; kerbWall(b, x0, x0 + 0.45, z0, z1, 0.5, { style: { mat: MAT.METAL, c: RED }, sideStyle: { mat: MAT.METAL, c: shade(RED, 0.9) }, grind: s < 0 ? 'X' : 'x' }); };
function deck(b, c) {
  sheet(b, [-HALF, HALF], span(-L, L, 13.2), 0, { mat: MAT.ASPHALT, c: shade(PAL.asphalt, 1.08) });
  for (const s of [-1, 1]) { face(b, span(-L, L, 16.5).map((z) => [s * HALF, z]), -0.95, 0, { mat: MAT.METAL, c: RED }, -s); beam(b, s, ...sideSpan(c, s)); }
  b.quad([-HALF, -0.95, -L], [HALF, -0.95, -L], [HALF, -0.95, L], [-HALF, -0.95, L], { mat: MAT.METAL, c: shade(PAL.turquoise, 0.55), solid: false }, { ao: 0.6 });
  for (const x of [-4, 0, 4]) b.box(x - 0.2, -1.4, -L, x + 0.2, -0.95, L, { mat: MAT.METAL, c: RED, solid: false }, { faces: 'xXy' });
  pier(b);
}
function pier(b) { for (const s of [-1, 1]) b.box(-HALF - 0.3, -8, s > 0 ? 17.4 : -21.4, HALF + 0.3, -1.4, s > 0 ? 21.4 : -17.4, { mat: MAT.BRICK, c: PAL.brickTan, surf: SURF.CONCRETE }, { top: { mat: MAT.CONCRETE, c: PAL.concrete } }); }

/** Two steel sides whose top edge rolls like a pair of waves; under the railway they grow square shoulders and carry its deck. */
function truss(b, el, seed, c) {
  const n = 10, H = el ? () => 5.9 : (t) => 2.6 + 2.5 * Math.abs(Math.sin(t * Math.PI * 2)) ** 0.8, st = { c: RED }, tq = { c: PAL.turquoise };
  for (const s of [-1, 1]) {
    const x = s * (HALF - 0.2), [z0, z1] = sideSpan(c, s), step = (z1 - z0) / n, P = Array.from({ length: n + 1 }, (_, i) => [x, H(i / n), z0 + i * step]);
    for (let i = 0; i <= n; i++) bar(b, [x, 0.4, P[i][2]], P[i], i % 5 ? 0.22 : 0.42, i % 5 ? st : tq);
    if (el) bar(b, P[0], P[n], 0.4, st); else b.sweep(frames(Array.from({ length: n * 2 + 1 }, (_, i) => [x, H(i / n / 2), z0 + i * step / 2])), [[0.18, -0.18], [0.18, 0.18], [-0.18, 0.18], [-0.18, -0.18], [0.18, -0.18]], { ...st, mat: MAT.METAL, solid: false }, { smooth: false });
    for (let i = 0; i < n; i++) { const a = (i + (i < n / 2 ? 0 : 1)) & 1; bar(b, a ? [x, 0.5, P[i][2]] : P[i], a ? P[i + 1] : [x, 0.5, P[i + 1][2]], 0.14, tq); }
    for (const f of [-1, 1]) { const X = x + 0.02 * s, W = { vis: false, surf: SURF.NORIDE }; b.quad(...(f > 0 ? [[X, 0.5, z1], [X, 0.5, z0], [X, 2.6, z0], [X, 2.6, z1]] : [[X, 0.5, z0], [X, 0.5, z1], [X, 2.6, z1], [X, 2.6, z0]]), W); }
  }
  if (el) for (let i = -2; i <= 2; i++) { b.box(-HALF, 5.9, i * 13.2 - 0.25, HALF, 6.4, i * 13.2 + 0.25, { mat: MAT.METAL, c: RED, solid: false }, { faces: 'yYzZ' }); }
  else pennants(b, seed);
}
/** Strings of pennants across the road between the wave crests. */
function pennants(b, seed) { const C = [PAL.hotPink, PAL.mustard, PAL.turquoise, PAL.white]; for (const z of [-16.5, 16.5]) { const y = 5; bar(b, [-HALF + 0.2, y, z], [HALF - 0.2, y, z], 0.05, { c: PAL.ink, detail: true }); for (let k = 0; k < 11; k++) { const x = -6 + k * 1.2; b.leaf([[x - 0.36, y - 0.03, z], [x + 0.36, y - 0.03, z], [x, y - 0.8, z]], { c: C[(k + seed) % 4], mat: MAT.LEAF, aux: 120, detail: true }); } } }

/** A pair of keeper's houses on stone piers at opposite corners, flush with the bridge deck. */
function houses(b, i) {
  for (const s of [-1, 1]) b.at(s * (HALF + 2.55), 0, s * 19.4, s < 0 ? 0 : 180, () => {
    b.box(-2.5, -8, -2, 2.5, 0.02, 2, { mat: MAT.BRICK, c: PAL.brickTan, surf: SURF.CONCRETE }, { top: { mat: MAT.CONCRETE, c: PAL.concrete } });
    const w = 1.65, wall = [PAL.stuccoCream, PAL.stuccoPink, PAL.stuccoMint][i % 3]; b.box(-w, 0.02, -w, w, 3.1, w, { mat: MAT.PLAIN, c: wall, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.box(-w - 0.15, 3.1, -w - 0.15, w + 0.15, 3.35, w + 0.15, { mat: MAT.PLAIN, c: RED, solid: false }, { faces: 'xXzZyY' });
    for (const a of [0, 90, 180, 270]) b.at(0, 0, 0, a, () => { b.box(-1.05, 1.25, w, 1.05, 2.6, w + 0.03, { mat: MAT.PLAIN, c: PAL.white, solid: false, detail: true }, { faces: 'Z' }); for (const x of [-0.5, 0.5]) b.quad([x - 0.42, 1.35, w + 0.045], [x + 0.42, 1.35, w + 0.045], [x + 0.42, 2.5, w + 0.045], [x - 0.42, 2.5, w + 0.045], { mat: MAT.GLOW, c: mixCol(PAL.mustard, PAL.glassBronze, 0.45), solid: false }); });
    b.at(0, 3.35, 0, 45, () => b.revolve([[2.55, 0], [2.0, 0.55], [1.15, 1.05], [0.75, 1.9], [0.16, 2.9]], 4, { mat: MAT.METAL, c: PATINA, solid: false }, { side: 'out' })); b.cyl(0, 6.2, 0, 0.17, 6.5, 0.17, 6, { mat: MAT.METAL, c: PAL.mustard, solid: false }); b.cyl(0, 6.5, 0, 0.05, 7.4, 0.01, 5, { mat: MAT.METAL, c: PAL.mustard, solid: false }, { cap: false });
    b.glow({ p: [0, 2, w + 0.5], c: 0xffc06a, r: 1.6, pool: 9 });
  });
}

/** Melrose: both leaves stopped on the way up. Hold push, keep it straight, and the bridge does the rest. */
function drawbridge(b, r) {
  const D = Math.PI / 180, end = L - GAP / 2, T = track(0, 0, 0).lineToZ(HINGE).arc(CLIMB, BEND).lineToZ(end - KICK_R * (Math.sin(KICK * D) - Math.sin(CLIMB * D))).arc(KICK, KICK_R).pts, lip = T.at(-1)[1], thick = 0.45, slab = (z) => (z <= HINGE + 1e-6 ? -0.95 : null);
  const yAt = (z) => { for (let i = 1; i < T.length; i++) if (z <= T[i][0] + 1e-9) { const p = T[i - 1], q = T[i]; return p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); } return lip; };
  b.at(r.c, 0, 0, 0, () => {
    pier(b);
    for (const yaw of [0, 180]) b.at(0, 0, yaw ? L : -L, yaw, () => {
      for (const [Q, st] of [[[T[0], [PLATE, 0, 0, 1]], { mat: MAT.ASPHALT, c: shade(PAL.asphalt, 1.08) }], [[[PLATE, 0, 0, 1], ...T.slice(1)], { mat: MAT.METAL, surf: SURF.NORIDE, c: shade(PAL.turquoise, 0.92) }]]) b.profile(-HALF, HALF, Q, { base: (z) => slab(z) ?? yAt(z) - thick, style: st, sideStyle: { mat: MAT.METAL, surf: SURF.METAL, c: RED }, nu: 1, ends: false });
      b.quad([-HALF, lip - thick, end], [HALF, lip - thick, end], [HALF, lip, end], [-HALF, lip, end], { mat: MAT.METAL, c: PAL.mustard, solid: false });   // only drawn: whoever rolls off drops past it into the river
      b.quad([-HALF, -0.95, 0], [HALF, -0.95, 0], [HALF, -0.95, HINGE], [-HALF, -0.95, HINGE], { mat: MAT.METAL, c: shade(PAL.turquoise, 0.55), solid: false }, { ao: 0.6 });
      const u = T.filter((p) => p[0] >= HINGE - 1e-6), S = b._s({ mat: MAT.METAL, c: RED, solid: false }), rows = u.map((p) => [-HALF, HALF].map((x) => b.vert(x, p[1] - thick, p[0], 0, -1, 0, x, p[0], S, 0.6))); for (let i = 1; i < rows.length; i++) { b.tri(rows[i - 1][0], rows[i - 1][1], rows[i][1], S); b.tri(rows[i - 1][0], rows[i][1], rows[i][0], S); }
      for (const s of [-1, 1]) { const x0 = s < 0 ? -HALF : HALF - 0.45, w = yaw ? -s : s, k = L - Math.abs(sideSpan(r.c, w)[yaw ? 1 : 0]), N = Math.hypot(1.5, 0.5), Q = [[k, 0.02, -0.5 / N, 1.5 / N], [k + 1.5, 0.5, -0.5 / N, 1.5 / N], ...[[k + 1.5, 0, 0, 1], ...T.filter((p) => p[0] > k + 2)].map((p) => [p[0], p[1] + 0.5, p[2], p[3]])]; b.profile(x0, x0 + 0.45, Q, { base: yAt, style: { mat: MAT.METAL, c: RED }, sideStyle: { mat: MAT.METAL, c: shade(RED, 0.9) }, grind: s < 0 ? 'X' : 'x' }); leafTruss(b, s, end, yAt); }
      tower(b, yaw);
      // hazard stripes at the lip and arrows that dare you
      const on = (x, z) => [x, yAt(z) + 0.02, z], put = (V, c) => patch(b, V, { mat: MAT.LANE, solid: false, detail: true, c }); for (let k = 0; k < 9; k++) { const x = -6.5 + k * 1.44; put([on(x, end - 0.04), on(x + 1.44, end - 0.04), on(x + 1.44, end - 0.7), on(x, end - 0.7)], k & 1 ? PAL.ink : PAL.mustard); }
      [6, 11, 16, 21.4, 26].forEach((z, k) => { for (const q of [-1, 1]) put([on(0, z + 2), on(0, z + 0.7), on(q * 2.4, z - 1.5), on(q * 2.4, z - 0.2)], k & 1 ? PAL.white : PAL.hotPink); });
      for (const s of [-1, 1]) { mark(b, s * 6.0 - 0.06, 0.5, s * 6.0 + 0.06, HINGE, PAL.lane, 0.018); b.cyl(s * 6.78, yAt(end - 0.3) + 0.5, end - 0.3, 0.16, yAt(end - 0.3) + 0.95, 0.12, 6, { mat: MAT.GLOW, c: PAL.flagRed, solid: false }); b.glow({ p: [s * 6.78, lip + 0.8, end - 0.3], c: PAL.flagRed, r: 1.3, day: true, pool: s > 0 ? 9 : 0 }); }
    });
    // the whole street leans towards the jump, from the foot of the slide on; at the mouth it reaches from kerb to kerb, so nobody ends up beside the bridge
    for (const [p, q, r, k] of [[-L - 44, -L - 22, 5, 0.3], [-L - 22, -6, 9, 0.75], [-6, 6, 5, 0.3], [6, L + 22, 9, 0.75], [L + 22, L + 72, 5, 0.3]]) b.guide(span(p, q, 24).map((z) => [0, 1, z]), { r, k, h: 5 });
    const y1 = lip + 6, S = GAP / 2; b.gap({ name: 'Mind the Gap Bridge', pts: 1000, a: [-7, 0.5, -S - 12, 7, y1, -S + 0.6], b: [-7, 0, S - 0.6, 7, y1, S + 18] }); b.gap({ name: 'Mind the Gap Bridge', pts: 1000, a: [-7, 0.5, S - 0.6, 7, y1, S + 12], b: [-7, 0, -S - 18, 7, y1, -S + 0.6] });
  });
}
/** Side truss riding up with the leaf, shrinking towards the lip. */
function leafTruss(b, s, end, yAt) {
  const x = s * (HALF - 0.2), n = 5, Z = Array.from({ length: n + 1 }, (_, i) => HINGE + 0.6 + (end - HINGE - 1) * i / n), hi = (i) => 4.4 - 3.3 * (i / n) ** 0.8, st = { c: RED }, tq = { c: PAL.turquoise }, B = Z.map((z) => [x, yAt(z) + 0.45, z]), A = Z.map((z, i) => [x, yAt(z) + hi(i), z - hi(i) * 0.17]);
  for (let i = 0; i <= n; i++) { bar(b, B[i], A[i], 0.22, i ? st : tq); if (i < n) { bar(b, A[i], A[i + 1], 0.34, st); bar(b, i & 1 ? B[i] : A[i], i & 1 ? A[i + 1] : B[i + 1], 0.14, tq); } }
}
/** Lifting tower over the roadway with a counterweight and the warning sign. */
function tower(b, yaw) {
  const z = HINGE - 1.4; for (const s of [-1, 1]) { const x = s * (HALF + 0.35); b.box(x - 0.45, -1.4, z - 0.6, x + 0.45, 8.6, z + 0.6, { mat: MAT.METAL, c: RED, surf: SURF.NORIDE }); b.box(x - 0.5, 8.6, z - 0.7, x + 0.5, 9.1, z + 0.7, { mat: MAT.METAL, c: PAL.turquoise, solid: false }); bar(b, [x, 8.4, z], [s * (HALF - 0.2), 4.7, HINGE + 0.4], 0.09, { c: PAL.ink }); b.cyl(x, 9.1, z, 0.55, 10, 0.05, 4, { mat: MAT.METAL, c: PATINA, solid: false }, { cap: false }); }
  b.box(-HALF, 7.3, z - 0.4, HALF, 8.3, z + 0.4, { mat: MAT.METAL, c: RED, solid: false }, { faces: 'yYzZ' }); b.box(-3.4, 5.6, z - 0.95, 3.4, 7.3, z + 0.95, { mat: MAT.CONCRETE, c: PAL.concreteCool, solid: false }, { faces: 'xXyYzZ' });
  b.at(0, 5.8, z - 0.98, 0, () => b.sign({ text: yaw ? 'STUCK SINCE\nTUESDAY' : 'MIND THE GAP', w: 6, h: 1.3, style: { bg: '#f2ac2e', fg: '#26222e', border: '#26222e' }, back: false, glow: true, res: 0.6 })); b.glow({ p: [0, 5.4, z - 1.6], c: 0xffc06a, r: 2, pool: 14 });
}
