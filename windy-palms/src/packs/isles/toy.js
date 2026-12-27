// Toybox Atoll: a giant's playroom left out at sea. A marble run pours off a tower of letter blocks and into a loop, a
// clockwork train goes round and round (hitch a ride behind it), and the floor is all blocks, dominoes, springs,
// spinning tops and one enormous duck. Coordinates are the island's own: (0, 0) its middle, the sea at -6.
import { definePlace, defineChaos } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { frames, spline, circle, roundRect, shade } from '../../world/kit.js';
import { ink } from '../../life/letters.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, clamp, clamp01, lerp, smoothstep, rng, wrapPi } from '../../core/math.js';

const FLOOR = 1, TUB = 2.75;                                                 // the playroom floor, and the rim of the bath
const RED = 0xe5324e, BLUE = 0x2f6fe0, YELLOW = 0xffd23f, GREEN = 0x3fb65a, ORANGE = 0xff8a2a, PURPLE = 0x8e5bd6, PINK = 0xff7fb5, SKY = 0x58c4f0;
const CREAM = 0xfff1d6, WHITE = 0xf7f4ee, INK = 0x2a2230, BOARD = 0xc48a52, SEAM = 0x8a5a32, TIN = 0xc3ccd6, SAND = 0xead09a, BEAR = 0xa9713f;
const TOYS = [RED, BLUE, YELLOW, GREEN, ORANGE, PURPLE, PINK, SKY];
const ALPHA = 'ABCDEFGHILMNOPRSTUVWY';
const paint = (c, more) => ({ c, mat: MAT.PAINT, surf: SURF.PAINT, ...more });
const deco = (c, more) => ({ c, mat: MAT.PAINT, surf: SURF.NORIDE, solid: false, ...more });

// ------------------------------------------------------------------------------------------------ plans for the runs
/** A line on the floor plan made of straights and bends. h: heading in radians, 0 = south. bend 1 turns left, -1 right. */
function plan(x, z, h, ops) {
  const P = [[x, z]], turn = [0], marks = [];
  for (const [kind, v] of ops) {
    if (kind === 'line') { const n = Math.ceil(v / 1.6); for (let i = 0; i < n; i++) { x += Math.sin(h) * v / n; z += Math.cos(h) * v / n; P.push([x, z]); turn.push(0); } }
    else if (kind === 'bend') { const R = 14, n = Math.ceil(Math.PI * R / 1.6), side = () => h + v * Math.PI / 2, cx = x + Math.sin(side()) * R, cz = z + Math.cos(side()) * R; for (let i = 0; i < n; i++) { h += v * Math.PI / n; x = cx - Math.sin(side()) * R; z = cz - Math.cos(side()) * R; P.push([x, z]); turn.push(v); } }
    else marks.push(P.length - 1);
  }
  let s = 0; const at = P.map((p, i) => (i ? (s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0));
  return { P, turn, marks, at, length: s };
}
const smoothed = (list, passes, hold = 0) => { let a = list; for (let k = 0; k < passes; k++) a = a.map((v, i) => (i <= hold || i >= a.length - 2 ? v : (a[i - 1] + v * 2 + a[i + 1]) / 4)); return a; };
/** The first index whose distance along is at least s. */
const indexAt = (F, s) => { let lo = 0, hi = F.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].s < s) lo = m + 1; else hi = m; } return lo; };
const pointAt = (F, s) => { const i = Math.max(1, indexAt(F, s)), a = F[i - 1], c = F[i], t = clamp01((s - a.s) / Math.max(1e-6, c.s - a.s)); return { p: [lerp(a.p[0], c.p[0], t), lerp(a.p[1], c.p[1], t), lerp(a.p[2], c.p[2], t)], f: c }; };

/** The marble run: west off the top of the tower, then to and fro down its south face. */
const RUN = (() => {
  const Q = plan(-12, -73, -Math.PI / 2, [['line', 12], ['bend', 1], ['mark'], ['line', 48], ['mark'], ['bend', -1], ['mark'], ['line', 48], ['mark'], ['bend', 1], ['mark'], ['line', 48], ['mark'], ['bend', -1], ['mark'], ['line', 48], ['line', 22]]);
  const L = Q.length, profile = [[0, 44], [12, 43.5], [40, 40.6], [L - 72, 8.8], [L - 46, 4.4], [L - 24, 1.6], [L - 14, 1.06], [L, 1.05]];
  const y = smoothed(Q.at.map((d) => { let k = 1; while (k < profile.length - 1 && profile[k][0] < d) k++; const a = profile[k - 1], c = profile[k]; return lerp(a[1], c[1], clamp01((d - a[0]) / (c[0] - a[0]))); }), 8, 8);
  const lean = smoothed(smoothed(Q.turn, 6), 6);
  const F = frames(Q.P.map((p, i) => [p[0], y[i], p[1]]), { bank: (s, i) => lean[i] * 14 });
  const end = F[F.length - 1].s;
  // how high the sides stand: nothing at either end, so it can be rolled into and out of, and tallest round the bends
  const wall = (s) => lerp(0.25, 1.75 + 0.55 * Math.abs(lean[indexAt(F, s)]), smoothstep(0, 9, s) * (1 - smoothstep(end - 14, end, s)));
  return { F, wall, end, cuts: [0, ...Q.marks, F.length - 1] };
})();
/** A second banked curve, after the loop, that brings you round into the park. */
const BERM = (() => {
  const Q = plan(-74, 42.8, -Math.PI / 2, [['line', 6], ['bend', 1], ['line', 8]]);
  const F = frames(Q.P.map((p) => [p[0], FLOOR + 0.035, p[1]])), end = F[F.length - 1].s;
  return { F, wall: (s) => lerp(0.15, 2.1, smoothstep(0, 7, s) * (1 - smoothstep(end - 8, end, s))) };
})();
/** The loop's place: it is entered heading west. */
const LOOP = { x: -66, z: 39, R: 4.5, drift: 3.8 };

// ------------------------------------------------------------------------------------------------ the train's track
const OVAL = { z: 10, a: 130, b: 120 };
const TRACK = (() => {
  const pts = [], N = 360; let s = 0;
  for (let i = 0; i <= N; i++) { const t = i / N * TAU, x = Math.cos(t) * OVAL.a, z = OVAL.z + Math.sin(t) * OVAL.b; if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); const nx = Math.cos(t) * OVAL.b, nz = Math.sin(t) * OVAL.a, l = Math.hypot(nx, nz); pts.push([x, z, s, nx / l, nz / l]); }
  return { pts, length: s };
})();
/** Where the track is s metres along: [x, z, heading]. */
function onTrack(s) {
  const L = TRACK.length, P = TRACK.pts; s = ((s % L) + L) % L;
  let lo = 1, hi = P.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m][2] < s) lo = m + 1; else hi = m; }
  const a = P[lo - 1], c = P[lo], t = clamp01((s - a[2]) / Math.max(1e-6, c[2] - a[2]));
  return [lerp(a[0], c[0], t), lerp(a[1], c[1], t), Math.atan2(c[0] - a[0], c[1] - a[1])];
}
const TRAIN_SPEED = 8, CARS = [[0, 1.25, 1.45, 2.7], [5.6, 1.15, 0.95, 2.1], [10.3, 1.15, 0.95, 2.1], [15, 1.15, 0.95, 2.1], [19.7, 1.15, 0.95, 2.1]];    // how far back, half width, half height, half length

// ------------------------------------------------------------------------------------------------ toys, built into the world
/** One of the giant's building blocks: a painted cube with a framed letter on each face asked for. (x, y, z): its foot. */
function block(b, x, y, z, w, h, d, c, { faces = 'ZzxX', ch = 'A', solid = true, rim = CREAM } = {}) {
  b.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, paint(c, { solid }), { faces: 'xXYzZ' });
  for (const f of faces) {
    const along = f === 'Z' || f === 'z', W = along ? w : d, out = (along ? d : w) / 2 + 0.02, yaw = f === 'Z' ? 0 : f === 'X' ? 90 : f === 'z' ? 180 : 270;
    b.at(x, y + h / 2, z, yaw, () => {
      const r = Math.min(W, h) * 0.09, u = W / 2 - r * 0.7, v = h / 2 - r * 0.7, Q = deco(rim);
      for (const [a0, b0, a1, b1] of [[-u, v - r, u, v], [-u, -v, u, -v + r], [-u, -v + r, -u + r, v - r], [u - r, -v + r, u, v - r]]) b.quad([a0, b0, out], [a1, b0, out], [a1, b1, out], [a0, b1, out], Q);
      const wide = ch.length * 6 - 1, px = Math.min(h * 0.56 / 7, W * 0.7 / wide), mid = wide / 2, up = 3.5 * px;
      ink(ch, (u0, u1, v0, v1) => b.quad([(u0 - mid) * px, up - v1 * px, out + 0.012], [(u1 - mid) * px, up - v1 * px, out + 0.012], [(u1 - mid) * px, up - v0 * px, out + 0.012], [(u0 - mid) * px, up - v0 * px, out + 0.012], Q));
    });
  }
}
/** A row of small blocks to grind along, n long, heading yaw from (x, z). */
function blockRow(b, x, z, yaw, n, rand) {
  b.at(x, FLOOR, z, yaw, () => {
    for (let i = 0; i < n; i++) block(b, 0, 0, i * 0.56 + 0.28, 0.54, 0.52, 0.54, TOYS[(i * 3 + 1) % 8], { faces: 'xX', ch: ALPHA[Math.floor(rand() * ALPHA.length)] });
    for (const s of [-0.27, 0.27]) b.edge([[s, 0.52, 0], [s, 0.52, n * 0.56]], { kind: 'ledge' });
  });
}
/** A round ball, solid or not. */
function sphere(b, x, y, z, r, c, { seg = 14, solid = true, mat = MAT.PAINT, aux } = {}) {
  const P = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; P.push([Math.max(0.001, Math.sin(a) * r), -Math.cos(a) * r]); }
  b.at(x, y, z, () => b.revolve(P, seg, { c, mat, surf: SURF.PAINT, solid, ...(aux !== undefined ? { aux } : {}) }, { side: 'out' }));
}
/** A rug on the floorboards: rings of colour, outermost first. The rings do not overlap, so nothing flickers from far off. */
function rug(b, x, z, r, colours) {
  const rim = (i) => r * (1 - i / colours.length * 0.82), y = FLOOR + 0.03;
  colours.forEach((c, i) => {
    const Q = { c, mat: MAT.PLAIN, solid: false };
    if (i === colours.length - 1) b.deck(circle(rim(i), 40, x, z), [], y, Q); else b.deck(circle(rim(i), 40, x, z), [circle(rim(i + 1), 40, x, z)], y, Q);
  });
}
/** A great big book, lying flat: covers, pale pages, and edges to grind. */
function book(b, x, y, z, w, d, h, c, yaw) {
  b.at(x, y, z, yaw, () => {
    b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, paint(c), { grind: 'xXzZ', faces: 'xXYzZ' });
    b.box(-w / 2 + 0.12, h * 0.18, d / 2, w / 2 - 0.12, h * 0.82, d / 2 + 0.02, deco(CREAM), { faces: 'Z' });
    b.box(w / 2, h * 0.18, -d / 2 + 0.12, w / 2 + 0.02, h * 0.82, d / 2 - 0.12, deco(CREAM), { faces: 'X' });
  });
}
/** A crayon as long as a bus, lying on its side. */
function crayon(b, x, z, yaw, c) {
  b.at(x, FLOOR, z, yaw, () => {
    b.tube([[0, 0.62, -3.6], [0, 0.62, 2.6]], 0.62, paint(c), { seg: 8 });
    b.tube([[0, 0.62, -1.9], [0, 0.62, 0.9]], 0.66, paint(shade(c, 0.72), { solid: false }), { seg: 8, caps: false });
    b.tube([[0, 0.62, 2.6], [0, 0.62, 3.2]], 0.36, paint(shade(c, 1.12)), { seg: 8 }); b.tube([[0, 0.62, 3.2], [0, 0.62, 3.6]], 0.16, paint(shade(c, 1.12)), { seg: 6 });
  });
}
/** A sitting teddy, one button eye and one patch. Our own bear, ten metres of him. */
function teddy(b, x, z, yaw) {
  const fur = BEAR, pale = 0xe0b98a;
  b.at(x, FLOOR, z, yaw, () => {
    sphere(b, 0, 3.1, 0, 3.1, fur); sphere(b, 0, 7.2, 0.3, 2.3, fur);
    for (const s of [-1, 1]) { sphere(b, s * 1.8, 9.1, 0.1, 0.85, fur, { seg: 10 }); sphere(b, s * 1.8, 9.1, 0.55, 0.45, pale, { seg: 8, solid: false }); b.tube([[s * 2.5, 4.6, 0.4], [s * 3.8, 3.2, 1.9]], 0.95, { c: fur, mat: MAT.PAINT }, { seg: 8 }); b.tube([[s * 1.7, 1.0, 1.4], [s * 3.2, 1.0, 5.0]], 1.05, { c: fur, mat: MAT.PAINT }, { seg: 8 }); sphere(b, s * 3.25, 1.05, 5.2, 1.06, pale, { seg: 10 }); }
    sphere(b, 0, 6.6, 2.15, 1.05, pale, { seg: 10, solid: false }); sphere(b, 0, 6.95, 3.12, 0.34, INK, { seg: 8, solid: false });
    sphere(b, -0.85, 7.85, 2.32, 0.26, INK, { seg: 8, solid: false });
    b.at(0.88, 7.85, 2.42, () => { b.tube(Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * 0.38, Math.sin(i / 12 * TAU) * 0.38, 0]), 0.09, deco(SKY), { closed: true, seg: 4 }); for (const [dx, dy] of [[-0.12, -0.1], [0.12, 0.1]]) sphere(b, dx, dy, 0.02, 0.07, INK, { seg: 6, solid: false }); });
    b.at(-0.9, 3.6, 3.05, () => { b.quad([-0.9, -0.8, 0], [0.9, -0.8, 0], [0.9, 0.8, 0], [-0.9, 0.8, 0], deco(RED)); for (let i = -3; i <= 3; i++) for (const y of [-0.8, 0.8]) b.quad([i * 0.26 - 0.03, y - 0.14, 0.02], [i * 0.26 + 0.03, y - 0.14, 0.02], [i * 0.26 + 0.03, y + 0.14, 0.02], [i * 0.26 - 0.03, y + 0.14, 0.02], deco(CREAM)); });
  });
}
/** A coil spring with a plate on it: step on and go up. */
function spring(b, k, x, z, c, power) {
  for (let i = 0; i < 3; i++) b.tube(Array.from({ length: 14 }, (_, j) => [x + Math.cos(j / 14 * TAU) * 1.25, FLOOR + 0.05 + i * 0.055, z + Math.sin(j / 14 * TAU) * 1.25]), 0.045, { c: TIN, mat: MAT.METAL, solid: false }, { closed: true, seg: 4 });
  b.cyl(x, FLOOR, z, 1.5, FLOOR + 0.2, 1.4, 18, paint(c)); b.cyl(x, FLOOR + 0.2, z, 0.62, FLOOR + 0.215, 0.62, 14, deco(CREAM));
  k.bounce({ p: [x, FLOOR + 0.25, z], r: 1.7, power });
}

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

// ------------------------------------------------------------------------------------------------ toys that move
function duck() {
  const s = new Shape({ gloss: 0.8, c: YELLOW });
  s.at(0, 0.36, -0.04, () => s.ball(0.46, 0.36, 0.6, 12, 8));
  s.with({ part: PART.TAIL }, () => s.at(0, 0.56, -0.52, { pitch: -0.7 }, () => s.ball(0.2, 0.09, 0.28, 8, 5)));
  for (const x of [-0.42, 0.42]) s.at(x, 0.43, -0.08, { pitch: 0.12 }, () => s.ball(0.09, 0.2, 0.36, 8, 5));
  s.with({ part: PART.HEAD }, () => s.at(0, 0.86, 0.28, () => {
    s.ball(0.28, 0.27, 0.28, 12, 8);
    s.with({ c: ORANGE }, () => { s.at(0, -0.05, 0.3, () => s.ball(0.15, 0.055, 0.17, 10, 5)); s.at(0, -0.11, 0.27, () => s.ball(0.11, 0.035, 0.13, 8, 4)); });
    for (const x of [-0.17, 0.17]) { s.with({ c: WHITE }, () => s.at(x, 0.08, 0.2, () => s.ball(0.07, 0.085, 0.05, 8, 5))); s.with({ c: INK }, () => s.at(x * 1.04, 0.085, 0.245, () => s.ball(0.038, 0.05, 0.025, 6, 4))); }
  }));
  return s;
}
function loco() {
  const s = new Shape({ gloss: 0.8, c: RED }), wheel = (x, z, r) => s.at(x, r, z, { roll: Math.PI / 2 }, () => { s.with({ c: INK }, () => s.cyl(-0.14, 0.14, r, r, 12)); s.with({ c: TIN }, () => s.cyl(-0.17, 0.17, r * 0.36, r * 0.36, 8)); });
  s.with({ c: INK }, () => s.box(-1.15, 0.42, -2.55, 1.15, 0.82, 2.45));
  s.with({ c: BLUE }, () => s.at(0, 1.55, 0.7, { pitch: Math.PI / 2 }, () => s.cyl(-1.35, 1.5, 0.82, 0.82, 14)));
  s.with({ c: YELLOW }, () => { for (const z of [-0.3, 0.9]) s.at(0, 1.55, z, { pitch: Math.PI / 2 }, () => s.cyl(-0.07, 0.07, 0.86, 0.86, 14)); s.at(0, 2.3, 1.55, () => { s.cyl(0, 0.75, 0.24, 0.24, 10); s.cyl(0.75, 1.05, 0.24, 0.48, 10); }); });
  s.box(-1.15, 0.82, -2.45, 1.15, 2.05, -0.75); for (const x of [-1.05, 0.9]) for (const z of [-2.35, -0.95]) s.box(x, 2.05, z, x + 0.15, 2.85, z + 0.15);
  s.with({ c: GREEN }, () => s.box(-1.3, 2.85, -2.6, 1.3, 3.1, -0.6));
  s.with({ c: CREAM }, () => s.at(0, 1.55, 2.2, () => s.ball(0.78, 0.78, 0.14, 14, 6)));
  for (const x of [-0.27, 0.27]) s.with({ c: INK }, () => s.at(x, 1.75, 2.33, () => s.ball(0.11, 0.15, 0.06, 8, 5)));
  s.with({ c: RED }, () => { for (let i = -3; i <= 3; i++) s.at(i * 0.11, 1.27 + i * i * 0.022, 2.33, () => s.ball(0.075, 0.055, 0.05, 6, 4)); });
  s.with({ c: YELLOW, lamp: 6 }, () => s.at(0, 2.42, 1.0, () => s.ball(0.2, 0.2, 0.2, 8, 5)));
  for (const x of [-1.22, 1.22]) { wheel(x, 1.35, 0.5); wheel(x, 0.05, 0.5); wheel(x, -1.55, 0.72); }
  return s;
}
function wagon() {
  const s = new Shape({ gloss: 0.75, slot: 1 });
  s.box(-1.15, 0.55, -2.05, 1.15, 0.82, 2.05);
  for (const x of [-1.15, 0.95]) s.box(x, 0.82, -2.05, x + 0.2, 1.62, 2.05); for (const z of [-2.05, 1.85]) s.box(-0.95, 0.82, z, 0.95, 1.62, z + 0.2);
  s.with({ slot: 0, c: CREAM }, () => { for (const x of [-1.17, 1.17]) s.box(x - 0.015, 1.12, -1.6, x + 0.015, 1.34, 1.6); });
  s.with({ slot: 0, c: YELLOW }, () => s.at(-0.3, 1.45, -0.9, { yaw: 0.5 }, () => s.box(-0.55, -0.55, -0.55, 0.55, 0.55, 0.55)));
  s.with({ slot: 0, c: GREEN, gloss: 0.95 }, () => s.at(0.3, 1.45, 0.3, () => s.ball(0.6, 0.6, 0.6, 12, 8)));
  s.with({ slot: 0, c: PINK }, () => s.at(-0.15, 1.35, 1.25, { yaw: -0.3 }, () => s.box(-0.42, -0.42, -0.42, 0.42, 0.42, 0.42)));
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) s.at(x, 0.45, z, { roll: Math.PI / 2 }, () => { s.with({ slot: 0, c: INK }, () => s.cyl(-0.12, 0.12, 0.45, 0.45, 10)); s.with({ slot: 0, c: TIN }, () => s.cyl(-0.15, 0.15, 0.15, 0.15, 6)); });
  s.with({ slot: 0, c: INK }, () => s.box(-0.09, 0.62, 2.05, 0.09, 0.74, 2.75));
  return s;
}
/** A domino taller than a child: white by default, pips on both faces. */
function domino() {
  const s = new Shape({ gloss: 0.85, slot: 1 });
  s.box(-0.48, 0, -0.11, 0.48, 1.62, 0.11);
  s.with({ slot: 0, c: INK }, () => {
    for (const z of [-0.116, 0.116]) {
      s.leaf([[-0.4, 0.79, z], [0.4, 0.79, z], [0.4, 0.83, z], [-0.4, 0.83, z]]);
      for (const [x, y] of [[-0.24, 1.42], [0.24, 1.02], [-0.24, 0.6], [0.24, 0.6], [0, 0.4], [-0.24, 0.2], [0.24, 0.2]]) s.leaf(Array.from({ length: 6 }, (_, i) => [x + Math.cos(i / 6 * TAU) * 0.09, y + Math.sin(i / 6 * TAU) * 0.09, z]));
    }
  });
  return s;
}
/** A spinning top in wedges of two colours, so you can see it going round. */
function top() {
  const s = new Shape({ gloss: 0.9 }), n = 12, ring = (r, y, i) => [Math.cos(-i / n * TAU) * r, y, Math.sin(-i / n * TAU) * r];
  for (let i = 0; i < n; i++) {
    s.with(i % 2 ? { slot: 1 } : { c: CREAM }, () => { s.tri(ring(0.03, 0.02, i), ring(1.25, 1.15, i + 1), ring(1.25, 1.15, i)); s.quad(ring(1.25, 1.15, i), ring(1.25, 1.15, i + 1), ring(1.0, 1.5, i + 1), ring(1.0, 1.5, i)); });
    s.with(i % 2 ? { c: YELLOW } : { slot: 1 }, () => s.tri(ring(1.0, 1.5, i), ring(1.0, 1.5, i + 1), [0, 1.78, 0]));
  }
  s.with({ c: TIN }, () => { s.at(0, 1.74, 0, () => s.cyl(0, 0.55, 0.11, 0.11, 8)); s.at(0, 2.38, 0, () => s.ball(0.2, 0.16, 0.2, 8, 5)); });
  return s;
}
/** A wind-up mouse on wheels. */
function mouse() {
  const s = new Shape({ gloss: 0.75, slot: 1 });
  s.body([[-0.52, 0.2, 0.2, 0.56], [-0.22, 0.36, 0.16, 0.76], [0.14, 0.34, 0.16, 0.72], [0.5, 0.13, 0.22, 0.46], [0.66, 0.04, 0.27, 0.36]], { r: 0.18 });
  s.with({ slot: 0, c: PINK }, () => { for (const x of [-0.24, 0.24]) s.at(x, 0.76, 0.18, { pitch: -0.2 }, () => s.ball(0.17, 0.17, 0.04, 10, 6)); s.at(0, 0.31, 0.67, () => s.ball(0.07, 0.07, 0.06, 8, 5)); });
  s.with({ slot: 0, c: INK }, () => { for (const x of [-0.16, 0.16]) s.at(x, 0.52, 0.47, () => s.ball(0.055, 0.065, 0.04, 6, 4)); for (const x of [-0.32, 0.32]) for (const z of [-0.26, 0.24]) s.at(x, 0.14, z, { roll: Math.PI / 2 }, () => s.cyl(-0.05, 0.05, 0.14, 0.14, 8)); });
  return s;
}
/** The key that winds it: it turns about the mouse's own line, so it is drawn on its own. */
function key() {
  const s = new Shape({ gloss: 0.92, c: YELLOW });
  s.box(-0.035, -0.035, -0.32, 0.035, 0.035, 0);
  for (const x of [-0.14, 0.14]) s.at(x, 0, -0.34, () => s.ball(0.13, 0.11, 0.035, 8, 5));
  return s;
}
function marble() {
  const s = new Shape({ gloss: 0.97, slot: 1 });
  s.ball(1, 1, 1, 14, 9);
  s.with({ slot: 0, c: WHITE }, () => { s.at(0, 0, 0, { roll: 0.7, pitch: 0.4 }, () => s.ball(1.015, 0.16, 1.015, 14, 3)); s.at(0.45, 0.62, 0.5, () => s.ball(0.2, 0.2, 0.2, 6, 4)); });
  return s;
}
function sprocket() {
  const s = new Shape({ gloss: 0.85, c: TIN });
  for (const [x, part] of [[-0.3, PART.LEG_A], [0.3, PART.LEG_B]]) s.with({ part }, () => { s.box(x - 0.14, 0.14, -0.14, x + 0.14, 0.95, 0.14); s.with({ c: INK }, () => s.box(x - 0.22, 0, -0.2, x + 0.22, 0.16, 0.34)); });
  s.body([[-0.34, 0.52, 0.92, 1.95], [0.34, 0.52, 0.92, 1.95]], { r: 0.1 });
  s.with({ c: RED }, () => s.at(0, 1.5, 0.35, () => s.ball(0.24, 0.24, 0.06, 12, 5)));
  s.with({ c: YELLOW, lamp: 6 }, () => { for (const x of [-0.3, 0, 0.3]) s.at(x, 1.1, 0.36, () => s.ball(0.06, 0.06, 0.04, 8, 4)); });
  for (const x of [-0.68, 0.68]) s.rod([x * 0.82, 1.82, 0], [x, 1.12, 0.12], 0.1), s.with({ c: RED }, () => s.at(x, 1.04, 0.14, () => s.ball(0.14, 0.14, 0.14, 8, 5)));
  s.with({ part: PART.HEAD }, () => {
    s.box(-0.42, 2.05, -0.32, 0.42, 2.72, 0.32); s.with({ c: INK }, () => s.box(-0.3, 1.95, -0.14, 0.3, 2.06, 0.14));
    s.with({ c: YELLOW, lamp: 6 }, () => { for (const x of [-0.19, 0.19]) s.at(x, 2.45, 0.33, () => s.ball(0.11, 0.11, 0.05, 10, 5)); });
    s.with({ c: INK }, () => { for (let i = -2; i <= 2; i++) s.box(i * 0.09 - 0.025, 2.16, 0.32, i * 0.09 + 0.025, 2.28, 0.335); });
    s.rod([0, 2.72, 0], [0, 3.08, 0], 0.03); s.with({ c: RED, lamp: 6 }, () => s.at(0, 3.14, 0, () => s.ball(0.11, 0.11, 0.11, 8, 5)));
  });
  s.with({ c: YELLOW }, () => { s.box(-0.05, 1.4, -0.66, 0.05, 1.5, -0.34); for (const x of [-0.18, 0.18]) s.at(x, 1.45, -0.68, () => s.ball(0.17, 0.13, 0.04, 8, 5)); });
  return s;
}
/** Duchess, a rag doll who sits and has opinions. */
function doll() {
  const s = new Shape({ gloss: 0.15, c: PINK });
  s.cyl(0, 1.05, 0.92, 0.3, 14);
  s.with({ c: CREAM }, () => { s.cyl(0.08, 0.2, 0.89, 0.86, 14, { caps: false }); s.at(0, 1.02, 0, () => s.cyl(0, 0.16, 0.34, 0.24, 12)); });
  s.with({ c: 0xf2c9a4 }, () => { for (const x of [-0.5, 0.5]) s.rod([x * 0.62, 0.92, 0.05], [x * 1.45, 0.42, 0.46], 0.09), s.at(x * 1.47, 0.4, 0.48, () => s.ball(0.13, 0.13, 0.13, 8, 5)); for (const x of [-0.3, 0.3]) s.rod([x, 0.14, 0.55], [x * 1.5, 0.14, 1.35], 0.11); });
  s.with({ c: RED }, () => { for (const x of [-0.45, 0.45]) s.at(x, 0.16, 1.42, () => s.ball(0.18, 0.17, 0.24, 8, 5)); });
  s.with({ part: PART.HEAD }, () => s.at(0, 1.66, 0.04, () => {
    s.with({ c: 0xf2c9a4 }, () => s.ball(0.5, 0.48, 0.46, 14, 9));
    s.with({ c: ORANGE }, () => { for (let i = 0; i < 16; i++) { const a = -2.5 + (i % 8) * 0.72, up = i < 8 ? 0.34 : 0.1; if (Math.abs(a) < 0.7 && i >= 8) continue; s.at(Math.sin(a) * 0.46, up, Math.cos(a) * 0.36 - 0.06, () => s.ball(0.17, 0.17, 0.17, 7, 5)); } s.at(0, 0.45, -0.02, () => s.ball(0.36, 0.2, 0.34, 10, 5)); });
    s.with({ c: INK }, () => { s.at(-0.18, 0.04, 0.44, () => s.ball(0.085, 0.085, 0.035, 10, 4)); s.at(0.18, 0.04, 0.44, () => s.ball(0.055, 0.055, 0.035, 8, 4)); for (let i = -2; i <= 2; i++) s.at(i * 0.06, -0.18 + i * i * 0.012, 0.44, () => s.ball(0.033, 0.022, 0.02, 5, 3)); });
    s.with({ c: RED }, () => { for (const x of [-0.3, 0.3]) s.at(x, -0.11, 0.37, () => s.ball(0.07, 0.05, 0.035, 8, 4)); });
  }));
  return s;
}

// ------------------------------------------------------------------------------------------------ trouble: the bag of marbles
defineChaos({
  id: 'marbles', title: 'Marble spill', sub: 'Somebody has upended the whole bag', secs: 24, where: ['toy'],
  update(c, dt) {
    const e = c.e, sk = c.sk, list = e.list || (e.list = []), herd = c.herd('marbles', marble, 28);
    e.next = (e.next || 0) - dt;
    if (e.next <= 0 && list.length < 28 && e.t < 17) {
      e.next = 0.42; const a = c.heading + (c.rand() - 0.5) * 1.5, d = 22 + c.rand() * 22, x = sk.p[0] + Math.sin(a) * d, z = sk.p[2] + Math.cos(a) * d, tx = sk.p[0] + sk.v[0] * 2 - x + (c.rand() - 0.5) * 8, tz = sk.p[2] + sk.v[2] * 2 - z + (c.rand() - 0.5) * 8, l = Math.hypot(tx, tz) || 1, v = 5 + c.rand() * 6;
      list.push({ x, z, y: sk.p[1] + 9 + c.rand() * 8, vx: tx / l * v, vy: 0, vz: tz / l * v, r: 0.55 + c.rand() * 0.9, tint: TOYS[Math.floor(c.rand() * 8)], hit: 0 });
    }
    let n = 0;
    for (const m of list) {
      m.vy -= 13 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.hit -= dt;
      let g = c.ground(m.x, m.z, FLOOR); if (g > m.y + 1.5) g = c.world?.waterAt ? Math.max(FLOOR, c.world.waterAt(m.x, m.z)) : FLOOR;      // something overhead is not the floor
      if (m.y - m.r < g && m.vy < 0) { m.y = g + m.r; if (m.vy < -4) { m.vy *= -0.6; c.event?.({ type: 'thud', p: [m.x, m.y, m.z], size: m.r }); } else m.vy = 0; }
      const dx = sk.p[0] - m.x, dy = sk.p[1] + 0.8 - m.y, dz = sk.p[2] - m.z;
      if (m.hit <= 0 && sk.mode !== 'bail' && dx * dx + dy * dy + dz * dz < (m.r + 0.5) ** 2 && sk.fling?.(m.vx * 0.8 + sk.v[0] * 0.35, 6 + m.r * 2.5, m.vz * 0.8 + sk.v[2] * 0.35)) { sk.high = false; m.hit = 1.5; m.vy = 6; c.shake?.(0.35); c.sound?.('boing', { speed: 11 }); }
      herd.set?.(n++, m.x, m.y, m.z, Math.atan2(m.vx, m.vz), { scale: m.r, pitch: -(e.t * Math.hypot(m.vx, m.vz) / m.r) % TAU, tint: m.tint });
    }
    herd.flush?.(n);
  },
});

// ------------------------------------------------------------------------------------------------ the island
export const TOY = definePlace({
  id: 'toy', name: 'Toybox Atoll', sub: 'A giant left the playroom out', tag: 'Play time', kind: 'island',
  look: ['#ffd23f', '#e5324e'], chaos: ['bounce'],
  chart(g, S, disc) {
    g.strokeStyle = '#8a5a32'; g.lineWidth = 9; g.beginPath(); g.ellipse(S.x, S.z + OVAL.z, OVAL.a, OVAL.b, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#e5324e'; g.lineWidth = 9; g.beginPath(); RUN.F.forEach((f, i) => (i ? g.lineTo(S.x + f.p[0], S.z + f.p[2]) : g.moveTo(S.x + f.p[0], S.z + f.p[2]))); g.stroke();
    g.fillStyle = '#2f6fe0'; g.fillRect(S.x - 12, S.z - 80, 24, 24);
    disc(S.x + 54, S.z + 76, 12, '#58c4f0'); disc(S.x + 78, S.z + 90, 9, '#ffd23f');
  },
  spawns: [
    { id: 'toy-top', name: 'Top of the Blocks', desc: 'The marble run: four bends, then straight into the loop', p: [0, 44.1, -73], yaw: 270 },
    { id: 'toy-park', name: 'The Playroom Floor', desc: 'Block ledges, dominoes, springs and a bathtub bowl', p: [0, 1.1, 124], yaw: 180 },
    { id: 'toy-station', name: 'Clockwork Station', desc: 'Wait for the train, then hitch a ride behind it', p: [120.3, 1.1, 46], yaw: 180 },
  ],
  land: () => ({
    height: () => FLOOR, blend: [12, 36], sand: 0xf0d9a4, mat: MAT.WOOD, surf: SURF.WOOD,
    colour: (x, y, z) => (Math.hypot(x, z) > 170 + 7 * Math.sin(Math.atan2(z, x) * 9) ? SAND : BOARD),
  }),
  build(b, k) {
    const g = k.ground, rand = rng(4127), letterOf = () => ALPHA[Math.floor(rand() * ALPHA.length)];
    // ---- the floorboards are a giant's too: long seams, and joints here and there
    for (let x = -154; x <= 154; x += 7) {
      const half = Math.sqrt(Math.max(0, 162 * 162 - x * x)); if (half < 6) continue;
      b.quad([x - 0.09, FLOOR + 0.012, half], [x + 0.09, FLOOR + 0.012, half], [x + 0.09, FLOOR + 0.012, -half], [x - 0.09, FLOOR + 0.012, -half], { c: SEAM, mat: MAT.PLAIN, solid: false });
      for (let z = -half + 9 + rand() * 30; z < half - 4; z += 34 + rand() * 30) b.quad([x, FLOOR + 0.012, z + 0.09], [x + 7, FLOOR + 0.012, z + 0.09], [x + 7, FLOOR + 0.012, z - 0.09], [x, FLOOR + 0.012, z - 0.09], { c: SEAM, mat: MAT.PLAIN, solid: false });
    }
    rug(b, 6, 98, 46, [0xc23b55, 0xf2b84b, 0x3f8fa8, 0xf6e3bd]); rug(b, 0, -68, 24, [0x35508f, 0x6d8fd6, 0xdfe8ff]); rug(b, 116, 14, 17, [0x3f8f5a, 0xbfe2a8]);

    // ---- the tower: two by two, six blocks high, none of them quite square to the next
    const storey = (43.5 - FLOOR) / 6;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) for (let q = 0; q < 2; q++) {
      block(b, -6 + i * 12 + (rand() - 0.5) * 0.7, FLOOR + j * storey, -74 + q * 12 + (rand() - 0.5) * 0.7, 11.8, storey, 11.8, TOYS[(i * 3 + j + q * 5) % 8], { faces: (i ? 'X' : 'x') + (q ? 'Z' : 'z'), ch: letterOf() });
    }
    // the lid of a biscuit tin for a deck, with a low kerb round it to grind
    b.box(-12, 43.5, -80.8, 12.8, 44, -55.2, { c: TIN, mat: MAT.METAL, surf: SURF.METAL }, { faces: 'xXYzZy', top: { c: CREAM, mat: MAT.PAINT, surf: SURF.PAINT } });
    for (const [x0, z0, x1, z1, grind] of [[-12, -80.8, 12.8, -80.2, 'Z'], [-12, -55.8, 12.8, -55.2, 'z'], [12.2, -80.2, 12.8, -55.8, 'x'], [-12, -66.5, -11.4, -55.8, 'X']]) b.box(x0, 44, z0, x1, 44.45, z1, paint(RED), { grind, faces: 'xXYzZ' });
    b.at(8.4, 44, -67, 90, () => b.quarter({ w: 9, R: 2, h: 1.15, deck: 0.8, style: paint(SKY), sideStyle: paint(BLUE) }));
    b.guide([[1, 44, -73], [-12, 44, -73]], { r: 3, k: 0.8 });
    // a pinwheel, and the funnel the marbles come out of
    b.cyl(9.6, 44, -58, 0.09, 47.6, 0.09, 6, paint(WHITE, { solid: false }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.leaf([[9.6, 47.6, -57.85], [9.6 + Math.cos(a) * 1.7, 47.6 + Math.sin(a) * 1.7, -57.85], [9.6 + Math.cos(a + 0.75) * 1.25, 47.6 + Math.sin(a + 0.75) * 1.25, -57.6]], paint(TOYS[i])); }
    b.cyl(-12.5, 44, -80.4, 0.35, 49.4, 0.35, 8, paint(YELLOW)); b.cyl(-12.5, 49.4, -80.4, 0.5, 51.6, 2.1, 12, paint(PURPLE, { solid: false }), { cap: false });
    for (let i = 0; i < 9; i++) sphere(b, -12.5 + Math.cos(i * 2.4) * (0.3 + i * 0.13), 51.3 + (i % 3) * 0.28, -80.4 + Math.sin(i * 2.4) * (0.3 + i * 0.13), 0.45, TOYS[i % 8], { seg: 8, solid: false });
    b.glow({ p: [0, 47, -56], c: 0xffe3a0, r: 2.6 });

    // ---- the marble run
    const { F, wall, cuts } = RUN, SLIDE = [RED, YELLOW, BLUE, GREEN, ORANGE, PURPLE, PINK, SKY];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const part = F.slice(cuts[i], cuts[i + 1] + 1), c = SLIDE[i % 8];
      b.channel(part, { w: 5, R: 3, h: wall, deck: 0.7, skirt: 0.35, style: paint(c), deckStyle: paint(shade(c, 0.82)), wallStyle: paint(shade(c, 0.66)), guide: 1 });
    }
    // its underside, so it is something from below as well
    b.sweep(F, (s) => { const H = wall(s), th = Math.acos(1 - H / 3), q = [[2.5 + 3 * Math.sin(th) + 0.7, H - 0.16]]; for (let i = 0; i <= 4; i++) { const a = th * (1 - i / 4); q.push([2.5 + 3 * Math.sin(a), 3 * (1 - Math.cos(a)) - 0.16]); } return [...q, ...q.slice().reverse().map((p) => [-p[0], p[1]])]; }, { c: 0x6a4c80, mat: MAT.PAINT, solid: false }, { flip: true });
    // stacks of blocks to hold it up
    for (let s = 20, n = 0; s < RUN.end - 40; s += 19.5, n++) {
      const [x, y, z] = pointAt(F, s).p; if (y < 5.5 || (x > -17 && x < 17 && z < -52) || (Math.abs(x) < 7 && z > -52 && z < -40)) continue;
      for (let h0 = FLOOR, j = 0; h0 < y - 0.45; j++) { const h = Math.min(2.5, y - 0.4 - h0); b.at(x, h0, z, (n * 37 + j * 23) % 30 - 15, () => block(b, 0, 0, 0, 1.9, h, 1.9, TOYS[(n + j * 3) % 8], { faces: j % 3 === 1 && h > 1.6 ? 'Z' : '', ch: letterOf() })); h0 += h; }
    }
    // ---- the bottom: a shove, and the loop
    k.boost({ p: [-50, 1.08, 39], r: 3.2, yaw: 270, speed: 22 });
    for (let i = 0; i < 5; i++) { const x = -47.4 - i * 1.35; for (const s of [1, -1]) b.leaf([[x, 1.07, 39 + s * 1.9], [x - 0.9, 1.07, 39], [x - 1.45, 1.07, 39], [x - 0.55, 1.07, 39 + s * 1.9]], { c: YELLOW, mat: MAT.GLOW, aux: 120, solid: false }); }
    b.at(LOOP.x, 1.015, LOOP.z, 270, () => b.loop({ R: LOOP.R, w: 3.8, drift: LOOP.drift, style: paint(ORANGE), shellStyle: paint(PURPLE, { surf: SURF.NORIDE }) }));
    for (const [x, z] of [[LOOP.x, LOOP.z - 2.7], [LOOP.x, LOOP.z + LOOP.drift + 2.7]]) for (const s of [-1, 1]) b.tube([[x + s * 5.6, FLOOR, z + (z > 40 ? 0.9 : -0.9)], [x + s * 4.4, FLOOR + 4.6, z]], 0.2, paint(TIN), { seg: 6 });
    'LOOP'.split('').forEach((ch, i) => block(b, -57 + i * 1.5, FLOOR, 33.4, 1.35, 1.35, 1.35, TOYS[i * 2], { faces: 'Z', ch }));
    // ---- and a banked curve round into the park
    b.channel(BERM.F, { w: 5, R: 3, h: BERM.wall, deck: 0.6, skirt: 0.5, style: paint(GREEN, { surf: SURF.CONCRETE }), deckStyle: paint(0x2f8f46), wallStyle: paint(0x26743a), guide: 0.9 });

    // ---- the park: a domino leap, a funbox, block ledges, a half pipe, block stairs, pencil rails
    b.at(-60, FLOOR, 70.8, 90, () => b.kicker({ w: 5.4, h: 0.85, angle: 22, style: paint(BLUE), sideStyle: paint(0x214fa8) }));
    const leap = { name: 'Domino Leap', pts: 900, a: [-63, 0.5, 65, -52, 4.5, 77], b: [-48, 0.5, 63, -12, 4, 79] };
    b.gap(leap);
    b.at(-29, FLOOR, 70.8, 90, () => b.funbox({ w: 5.4, h: 0.9, up: 3, top: 5, down: 3, rail: true, style: paint(PINK) }));
    blockRow(b, -18, 61, 90, 30, rand); blockRow(b, -12, 81, 90, 34, rand); blockRow(b, 30, 49, 0, 18, rand);
    b.at(-36, FLOOR, 104, 0, () => b.half({ w: 10, R: 2.9, h: 2.45, flat: 6, style: paint(YELLOW), sideStyle: paint(ORANGE), deckStyle: paint(RED) }));
    // block stairs: a landing, six steps down to the north, a slope up the back
    b.box(19, FLOOR, 98, 25, FLOOR + 1.2, 104, paint(PURPLE), { grind: 'xX', faces: 'xXYZ' });
    b.at(22, FLOOR, 98, 180, () => b.stairs({ w: 6, n: 6, rise: 0.2, run: 0.42, rails: [0], style: paint(GREEN) }));
    b.at(22, FLOOR, 108, 180, () => b.bank({ w: 6, len: 4, h: 1.2, back: false, style: paint(SKY), sideStyle: paint(BLUE) }));
    const stairs = { name: 'Block Stairs', pts: 500, a: [18, 1.9, 94.5, 26, 4, 108], b: [17, 0.5, 80, 27, 1.7, 95.4] };
    b.gap(stairs); jumps(k, [leap, stairs]);
    // two pencils for rails, each resting on a pair of rubbers
    for (const [x0, z0, x1, z1] of [[30, 112, 50, 99], [-50, 117, -24, 112]]) {
      b.rail([[x0, FLOOR + 0.6, z0], [x1, FLOOR + 0.6, z1]], { r: 0.19, c: YELLOW, posts: 0 });
      for (const t of [0.12, 0.88]) { const x = lerp(x0, x1, t), z = lerp(z0, z1, t); b.box(x - 0.35, FLOOR, z - 0.35, x + 0.35, FLOOR + 0.3, z + 0.35, paint(PINK, { solid: false })); }
      const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l;
      b.tube([[x1, FLOOR + 0.41, z1], [x1 + ux * 0.55, FLOOR + 0.41, z1 + uz * 0.55]], 0.11, paint(0xe8c48a, { solid: false }), { seg: 6 });
      b.tube([[x0 - ux * 0.5, FLOOR + 0.41, z0 - uz * 0.5], [x0, FLOOR + 0.41, z0]], 0.21, paint(PINK, { solid: false }), { seg: 6 });
    }

    // ---- the bathtub: a bowl with taps, bubbles and banks up to it
    const tub = roundRect(10, 18, 4, 0.7, 54, 76);
    b.deck([[46, 64], [62, 64], [62, 88], [46, 88]], [tub], TUB, paint(0x9fd6e8, { mat: MAT.TILE, surf: SURF.CONCRETE }));
    b.bowl({ outline: tub, R: 2.2, depth: TUB - FLOOR - 0.04, lipY: TUB, style: paint(WHITE, { surf: SURF.CONCRETE }), floor: { c: SKY }, copingStyle: { c: TIN } });
    for (const [x, z, yaw, w] of [[42, 76, 90, 24], [66, 76, 270, 24], [54, 60, 0, 16], [54, 92, 180, 16]]) b.at(x, FLOOR, z, yaw, () => b.bank({ w, len: 4, h: TUB - FLOOR, back: false, style: paint(WHITE), sideStyle: paint(0xd5dde4) }));
    for (const x of [50.4, 57.6]) { b.cyl(x, TUB, 65.2, 0.34, TUB + 1.6, 0.28, 10, { c: TIN, mat: MAT.CHROME }); b.tube([[x, TUB + 1.4, 65.2], [x, TUB + 2.1, 65.5], [x, TUB + 2.1, 66.3], [x, TUB + 1.7, 66.7]], 0.2, { c: TIN, mat: MAT.CHROME, solid: false }, { seg: 8 }); sphere(b, x, TUB + 1.8, 64.8, 0.3, x < 54 ? RED : BLUE, { seg: 8, solid: false }); }
    for (let i = 0; i < 26; i++) { const x = i < 13 ? 46.6 + rand() * 1.6 : 59.8 + rand() * 1.6, z = 80 + rand() * 7.4; sphere(b, x, TUB + 0.1 + rand() * 0.5, z, 0.25 + rand() * 0.55, WHITE, { seg: 8, solid: false }); }
    b.glow({ p: [54, TUB - 0.4, 76], c: 0x9fe6ff, r: 3 });

    // ---- the duck: far too big for that bath
    b.cyl(78, FLOOR, 90, 3.7, FLOOR + 5.2, 3.0, 12, { c: YELLOW, vis: false });
    // ---- books by the station, the bear by the tower, crayons and blocks wherever they fell
    book(b, 76, FLOOR, 30, 9, 12, 0.55, RED, 0); book(b, 75.4, FLOOR + 0.55, 29, 8, 9, 0.55, BLUE, -8); book(b, 76.4, FLOOR + 1.1, 29, 6, 6.5, 0.55, GREEN, 14);
    b.at(76, FLOOR, 38.6, 180, () => b.bank({ w: 6, len: 2.6, h: 0.55, back: false, style: paint(ORANGE) }));
    teddy(b, -74, -52, 58);
    for (const [x, z, yaw, c] of [[-92, 12, 30, RED], [-88, 20, 36, BLUE], [-96, 26, 12, GREEN], [62, -58, -50, PURPLE], [70, -52, -38, ORANGE], [-20, -112, 82, PINK], [96, 76, 20, YELLOW]]) crayon(b, x, z, yaw, c);
    const clear = (x, z) => !(Math.abs(x) < 52 && z > -92 && z < 52) && !(x > -104 && x < 90 && z > 30 && z < 134) && Math.hypot((x) / OVAL.a, (z - OVAL.z) / OVAL.b) < 0.88 && !(x > 100 && z > -20 && z < 70) && Math.hypot(x + 74, z + 52) > 13;
    for (const [x, , z] of k.scatter(34, { inland: 34, keep: (x, y, z) => clear(x, z) })) { const s = 1.6 + rand() * 2.6; b.at(x, FLOOR, z, rand() * 90, () => block(b, 0, 0, 0, s, s, s, TOYS[Math.floor(rand() * 8)], { faces: 'ZX', ch: letterOf() })); }
    // out past the track, in the sandbox: balls and more blocks
    for (const [x, , z] of k.scatter(26, { inland: 22, from: 148, keep: (x, y, z) => Math.abs(Math.hypot(x / OVAL.a, (z - OVAL.z) / OVAL.b) - 1) > 0.07 && y > 0.5 })) { const r = 0.7 + rand() * 1.8, c = TOYS[Math.floor(rand() * 8)]; if (rand() < 0.55) { sphere(b, x, g(x, z) + r * 0.85, z, r, c); b.tube(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 16 * TAU) * r * 1.01, g(x, z) + r * 0.85, z + Math.sin(i / 16 * TAU) * r * 1.01]), r * 0.1, deco(CREAM), { closed: true, seg: 4 }); } else b.at(x, g(x, z) - 0.2, z, rand() * 90, () => block(b, 0, 0, 0, r * 1.5, r * 1.5, r * 1.5, c, { faces: 'Z', ch: letterOf() })); }

    // ---- the track: two tin rails to grind, sleepers, a station and a tunnel
    for (const off of [-0.72, 0.72]) {
      const pts = TRACK.pts.filter((p, i) => i % 2 === 0 && i < 360).map((p) => [p[0] + p[3] * off, FLOOR + 0.17, p[1] + p[4] * off]);
      b.tube(pts, 0.075, { c: TIN, mat: MAT.CHROME, solid: false }, { closed: true, seg: 4 }); b.edge(pts, { kind: 'rail', closed: true });
    }
    for (let s = 0; s < TRACK.length; s += 2.3) { const [x, z, yaw] = onTrack(s); b.at(x, FLOOR, z, yaw * 180 / Math.PI, () => b.box(-1.15, 0.005, -0.24, 1.15, 0.085, 0.24, { c: 0x7b5233, mat: MAT.WOOD, solid: false }, { faces: 'xXYzZ' })); }
    // the platform is a long flat block, the station a house with a tin roof
    b.box(122.2, FLOOR, -8, 126.8, FLOOR + 0.45, 28, paint(CREAM, { surf: SURF.WOOD }), { grind: 'xXzZ', faces: 'xXYzZ' });
    b.box(111.5, FLOOR, 2, 118, FLOOR + 4.2, 17, paint(RED), { faces: 'xXYzZ' });
    b.poly([[110.7, 5.2, 17], [118.8, 5.2, 17], [114.75, 7.8, 17]], paint(RED));
    b.poly([[118.8, 5.2, 2], [110.7, 5.2, 2], [114.75, 7.8, 2]], paint(RED));
    b.quad([114.75, 8, 18], [114.75, 8, 1], [110.5, 5.2, 1], [110.5, 5.2, 18], paint(GREEN, { surf: SURF.NORIDE }));
    b.quad([119, 5.2, 18], [119, 5.2, 1], [114.75, 8, 1], [114.75, 8, 18], paint(GREEN, { surf: SURF.NORIDE }));
    for (const z of [5, 9.5, 14]) b.quad([118.02, 2.3, z + 1.1], [118.02, 2.3, z - 1.1], [118.02, 4.2, z - 1.1], [118.02, 4.2, z + 1.1], { c: 0xffdf8a, mat: MAT.GLOW, aux: 90, solid: false });
    b.at(123, 4.6, 22, 90, () => { b.box(-2.4, -0.1, -0.08, 2.4, 1.0, 0.08, deco(BLUE), { faces: 'xXYzZy' }); 'TOOT'.split('').forEach((ch, i) => ink(ch, (u0, u1, v0, v1) => { for (const z of [-0.1, 0.1]) b.leaf([[(u0 * 0.12 - 1.95 + i * 1.02), 0.9 - v1 * 0.12, z], [(u1 * 0.12 - 1.95 + i * 1.02), 0.9 - v1 * 0.12, z], [(u1 * 0.12 - 1.95 + i * 1.02), 0.9 - v0 * 0.12, z], [(u0 * 0.12 - 1.95 + i * 1.02), 0.9 - v0 * 0.12, z]], deco(CREAM)); })); });
    b.cyl(123, FLOOR + 0.45, 19.6, 0.1, 4.5, 0.1, 6, paint(TIN)); b.cyl(123, FLOOR + 0.45, 24.4, 0.1, 4.5, 0.1, 6, paint(TIN));
    b.glow({ p: [123.6, 5.9, 22], c: 0xffd89a, r: 2 });
    for (const z of [-113.6, -106.4]) for (let i = 0; i < 4; i++) block(b, -9 + i * 6, FLOOR, z, 6, 4.4, 1, TOYS[(i + (z < -110 ? 4 : 0)) % 8], { faces: z < -110 ? 'z' : 'Z', ch: letterOf() });
    b.box(-12, FLOOR + 4.4, -114.1, 12, FLOOR + 5.2, -105.9, paint(BLUE), { faces: 'xXYzZy', grind: 'zZ' });
    b.glow({ p: [0, 4.6, -110], c: 0xffc46b, r: 2.4 });

    // ---- springs
    const PADS = [[-18, 103, 16, RED], [10, 108, 17, BLUE], [36, 56, 16, GREEN], [-60, 102, 17, ORANGE]];
    for (const [x, z, power, c] of PADS) spring(b, k, x, z, c, power);
    cushion(k, PADS);
    // the jack in the box, which pops you up to the top of the tower
    block(b, 4.6, FLOOR, -51.5, 2, 2, 2, PURPLE, { faces: 'ZxX', ch: 'UP' });
    for (let i = 0; i < 5; i++) b.tube(Array.from({ length: 10 }, (_, j) => [4.6 + Math.cos(j / 10 * TAU) * 0.5, 3.1 + i * 0.22, -51.5 + Math.sin(j / 10 * TAU) * 0.5]), 0.07, { c: TIN, mat: MAT.METAL, solid: false }, { closed: true, seg: 4 });
    sphere(b, 4.6, 4.8, -51.5, 0.75, CREAM, { seg: 12, solid: false }); sphere(b, 4.6, 4.75, -50.75, 0.17, RED, { seg: 8, solid: false });
    for (const x of [-0.28, 0.28]) sphere(b, 4.6 + x, 5.05, -50.86, 0.11, INK, { seg: 6, solid: false });
    b.cyl(4.6, 5.35, -51.5, 0.62, 6.6, 0.01, 10, paint(GREEN, { solid: false }), { cap: false }); sphere(b, 4.6, 6.65, -51.5, 0.18, YELLOW, { seg: 8, solid: false });
    b.lift({ p: [1.4, FLOOR, -50.5], r: 1.3, to: [4, 44.05, -73], yaw: 270, label: 'Jack in the box' });

    // ---- golden doughnuts
    k.secret('tower', [9, 45.2, -59.5]); k.secret('loop', [LOOP.x, 9.3, LOOP.z + LOOP.drift / 2]); k.secret('bath', [54, 2.0, 76]);
    // little glowing stars stuck about, the kind that come on at night
    for (let i = 0; i < 60; i++) { const a = rand() * TAU, d = 20 + rand() * 120, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 46 && z < 46 && z > -84) continue; b.poly(Array.from({ length: 10 }, (_, j) => { const r = j % 2 ? 0.28 : 0.7, q = -j / 10 * TAU; return [x + Math.cos(q) * r, FLOOR + 0.04, z + Math.sin(q) * r]; }), { c: 0xd8ff9a, mat: MAT.GLOW, aux: 150, solid: false }); }

    // ---------------------------------------------------------------------------------------------- the ones that move
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); k.add(h.mesh); k.onDispose(() => h.dispose()); return h; };
    const wx = k.x, wz = k.z;
    // the train: an engine and four wagons, solid, and slow enough to hang on to
    const engine = herd(loco(), 1, { name: 'engine' }), wagons = herd(wagon(), 4, { name: 'wagons' });
    let gone = 90;
    const boxes = CARS.map(([, hx, hy, hz]) => ({ x: 0, y: FLOOR + hy + 0.05, z: 0, hx, hy, hz, yaw: 0, vx: 0, vz: 0, kind: 'toytrain', pass: false }));
    const drive = () => CARS.forEach(([back], i) => { const [x, z, yaw] = onTrack(gone - back), q = boxes[i]; q.x = wx + x; q.z = wz + z; q.yaw = yaw; q.vx = Math.sin(yaw) * TRAIN_SPEED; q.vz = Math.cos(yaw) * TRAIN_SPEED; });
    drive();
    const within = (q, p, m) => { const dx = p[0] - q.x, dz = p[2] - q.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw); return Math.abs(dx * c - dz * s) < q.hx + m && Math.abs(dx * s + dz * c) < q.hz + m; };
    let fallen = false;
    k.onStep((dt, c) => {
      const sk = c.sk, list = sk.w?.boxes; if (!list || (sk.p[0] - wx) ** 2 + (sk.p[2] - wz) ** 2 > 250 * 250) return;
      const up = fallen && sk.mode !== 'bail'; fallen = sk.mode === 'bail';
      for (const q of boxes) { if (up && within(q, sk.p, 1)) q.pass = true; else if (q.pass && !within(q, sk.p, 0.6)) q.pass = false; if (!q.pass && !list.includes(q)) list.push(q); }      // whoever gets up inside a wagon is let out first
    });

    // dominoes in one long winding line, starting under the leap
    const LINE = spline([[-52, 0, 70.8], [-44, 0, 72], [-36, 0, 76], [-30, 0, 85], [-23, 0, 93], [-12, 0, 96], [0, 0, 91], [8, 0, 93], [14, 0, 101], [14, 0, 114], [8, 0, 119]], 1.15).map((p, i, a) => { const q = a[Math.min(a.length - 1, i + 1)], o = a[Math.max(0, i - 1)]; return { x: p[0], z: p[2], yaw: Math.atan2(q[0] - o[0], q[2] - o[2]), down: -1, way: 1 }; });
    const N = Math.min(110, LINE.length), tiles = herd(domino(), N, { name: 'dominoes' });
    let clock = 0, lastFall = -99, clack = 0;
    k.onStep((dt, c) => {
      clock += dt; const sk = c.sk, x = sk.p[0] - wx, z = sk.p[2] - wz;
      if (sk.p[1] < FLOOR + 1.4 && clock - lastFall > 1 && x > -56 && x < 20 && z > 66 && z < 122 && sk.speed > 1) {
        for (let i = 0; i < N; i++) { const q = LINE[i]; if (q.down >= 0 || (q.x - x) ** 2 + (q.z - z) ** 2 > 1.1) continue;
          const way = sk.v[0] * Math.sin(q.yaw) + sk.v[2] * Math.cos(q.yaw) >= 0 ? 1 : -1; let t = clock, n = 0;
          for (let j = i; j >= 0 && j < N && LINE[j].down < 0; j += way, n++) { LINE[j].down = t; LINE[j].way = way; t += 0.075; }
          lastFall = t; if (n > 25) c.toast?.('Domino run!', 'star'); break;
        }
      }
      if (clock < lastFall && (clack -= dt) <= 0) { clack = 0.15; c.sound?.('bump', { speed: 2.5 }); }
      if (lastFall > 0 && clock - lastFall > 9) { for (const q of LINE) q.down = -1; lastFall = -99; }
    });

    // spinning tops that wander, and do not care who is in the way
    const TOPS = [[-14, 116, 3.4, RED], [-60, 90, 4.2, BLUE], [44, 113, 4.2, GREEN]].map(([x, z, r, tint], i) => ({ cx: x, cz: z, r, tint, x, z, a: i * 2.1, cool: 0 }));
    const tops = herd(top(), 3, { name: 'tops' });
    k.onStep((dt, c) => {
      const sk = c.sk;
      for (const q of TOPS) {
        q.a += dt * 0.55; q.x = q.cx + Math.cos(q.a) * q.r; q.z = q.cz + Math.sin(q.a * 1.3) * q.r; q.cool -= dt;
        const dx = sk.p[0] - wx - q.x, dz = sk.p[2] - wz - q.z, d = Math.hypot(dx, dz) || 1;
        if (q.cool > 0 || d > 1.75 || sk.p[1] > FLOOR + 1.9 || sk.mode === 'bail' || sk.foot?.horse) continue;
        if (sk.fling?.(dx / d * 9 + sk.v[0] * 0.3, 9.5, dz / d * 9 + sk.v[2] * 0.3)) { sk.high = false; q.cool = 1.4; c.sound?.('boing', { speed: 12 }); c.kick?.(0.35); c.toast?.('Spun off!', 'star'); }
      }
    });

    // marbles rolling down the run for ever: run into one and it hops out of the way
    const roll = herd(marble(), 6, { name: 'run-marbles' }), BALLS = Array.from({ length: 6 }, (_, i) => ({ s: 30 + i * (RUN.end - 40) / 6, hop: -9, tint: TOYS[i], p: [0, 0, 0] }));
    k.onStep((dt, c) => {
      const sk = c.sk;
      for (const m of BALLS) {
        m.s += dt * 6.5; if (m.s > RUN.end - 6) m.s -= RUN.end - 14;                  // slower than a skater, who therefore meets them one at a time
        const q = pointAt(F, m.s).p, u = clamp01((clock - m.hop) / 2.6), lift = u < 1 ? u * (1 - u) * 22 : 0;
        m.p[0] = q[0]; m.p[1] = q[1] + 0.56 + lift; m.p[2] = q[2];
        if (u >= 1 && (sk.p[0] - wx - m.p[0]) ** 2 + (sk.p[1] + 0.6 - m.p[1]) ** 2 + (sk.p[2] - wz - m.p[2]) ** 2 < 1.5) { m.hop = clock; sk.v[0] *= 0.95; sk.v[2] *= 0.95; c.sound?.('bump', { speed: 6 }); c.kick?.(0.2); }
      }
    });

    // ducks: the big one, her family, and a few cousins bobbing off the beach
    const ducks = herd(duck(), 14, { name: 'ducks', neck: 0.15, tail: -0.4 });
    const SEA = [0.5, 1.7, 3.3, 4.4, 5.5].map((a, i) => ({ a, d: k.shore(a) + 17 + (i % 3) * 7, phase: i * 1.9 }));
    // wind-up mice, and their keys
    const mice = herd(mouse(), 12, { name: 'mice' }), keys = herd(key(), 12, { name: 'mouse-keys' });
    const MICE = [[-4, 112], [12, 118], [-26, 110], [4, 66], [30, 90], [-44, 58], [-8, -40], [20, -28], [100, 40], [60, 112], [-20, 90], [34, 78]].map(([x, z], i) => ({ hx: x, hz: z, x, z, yaw: i, r: 2.5 + (i % 4), w: (i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.16), a: i * 1.7, scared: 0, tint: [0xaeb6c4, RED, BLUE, ORANGE, PURPLE, GREEN][i % 6] }));
    // the two you can talk to
    const bot = herd(sprocket(), 1, { name: 'sprocket', hip: 0.95 }), rag = herd(doll(), 1, { name: 'duchess' });
    const BOT = [124.4, FLOOR + 0.45, 13], RAG = [-6, FLOOR, 119];
    k.talk({ p: BOT, r: 3, name: 'Sergeant Sprocket', lines: ['HALT. State your business. Never mind, you are clearly skating. Carry on.', 'To ride the train, roll up behind a wagon and rest your thumb on the pad.', 'The train is exactly on time. It goes in a circle. It has never once been late.', 'If I ever stop in the middle of a sentence, please wind me u'] });
    k.talk({ p: RAG, r: 3, name: 'Duchess', lines: ['Welcome to the playroom, darling. Do be careful, the dominoes are very sensitive.', 'The jack in the box by the tower will pop you to the top. Everyone screams the first time.', 'Somebody has put a golden doughnut in the bath. There is no water. Very hygienic.', 'I did not hold on in the loop. Look at my hair.'] });
    b.cyl(RAG[0], FLOOR, RAG[2], 0.55, FLOOR + 0.9, 0.3, 8, { c: PINK, vis: false });

    k.onLife((dt, t, c) => {
      const me = c.p, mx = me[0] - wx, mz = me[2] - wz;
      gone = (gone + dt * TRAIN_SPEED) % TRACK.length; drive();
      engine.set(0, boxes[0].x, FLOOR + 0.12, boxes[0].z, boxes[0].yaw, { rate: 0 }); engine.flush(1);
      for (let i = 1; i < 5; i++) wagons.set(i - 1, boxes[i].x, FLOOR + 0.12, boxes[i].z, boxes[i].yaw, { rate: 0, tint: [BLUE, GREEN, ORANGE, PURPLE][i - 1] }); wagons.flush(4);
      for (let i = 0; i < N; i++) {
        const q = LINE[i], u = q.down < 0 ? 0 : clamp01((clock - q.down) / 0.3), back = q.down < 0 ? 0 : clamp01((clock - lastFall - 7.6) / 1.3);
        tiles.set(i, wx + q.x, FLOOR + 0.03, wz + q.z, q.yaw, { pitch: -q.way * u * u * 1.12 * (1 - back), rate: 0, tint: i % 9 === 4 ? YELLOW : WHITE });
      }
      tiles.flush(N);
      TOPS.forEach((q, i) => tops.set(i, wx + q.x, FLOOR + 0.02, wz + q.z, (t * 11 + i) % TAU, { rate: 0, roll: Math.sin(t * 2.3 + i) * 0.07, pitch: Math.cos(t * 2.3 + i) * 0.07, tint: q.tint })); tops.flush(3);
      BALLS.forEach((m, i) => roll.set(i, wx + m.p[0], m.p[1], wz + m.p[2], 0, { scale: 0.55, pitch: (t * 9 + i) % TAU, tint: m.tint })); roll.flush(BALLS.length);
      let n = 0;
      ducks.set(n++, wx + 78, FLOOR, wz + 90, -1.95 + Math.sin(t * 0.21) * 0.12, { scale: 8, rate: 0.9, amp: 0.3 });
      for (let i = 0; i < 6; i++) { const a = -t * 0.14 - i * 0.3; ducks.set(n++, wx + 78 + Math.cos(a) * 8.6, FLOOR + Math.abs(Math.sin(t * 5 + i)) * 0.09, wz + 90 + Math.sin(a) * 8.6, Math.atan2(Math.sin(a), -Math.cos(a)), { scale: 0.85, rate: 7, amp: 0.7, phase: i }); }
      for (const q of SEA) { const a = q.a + Math.sin(t * 0.03 + q.phase) * 0.05; ducks.set(n++, wx + Math.cos(a) * q.d, -6.35 + Math.sin(t * 1.1 + q.phase) * 0.22, wz + Math.sin(a) * q.d, q.phase + t * 0.05, { scale: 4.5, rate: 0.7, amp: 0.3, roll: Math.sin(t * 0.9 + q.phase) * 0.07 }); }
      ducks.flush(n);
      if (dt > 0 && (mx - 78) ** 2 + (mz - 90) ** 2 < 900 && Math.random() < dt * 0.25) c.game?.audio?.life?.({ type: 'quack', p: [wx + 78, 6, wz + 90] });
      n = 0;
      for (let i = 0; i < MICE.length; i++) {
        const q = MICE[i], dx = q.x - mx, dz = q.z - mz, d = Math.hypot(dx, dz) || 1; let px = q.x, pz = q.z;
        if (d < 5 && me[1] < FLOOR + 3) q.scared = 1.4;
        if (q.scared > 0) { q.scared -= dt; px += dx / d * 6.5 * dt; pz += dz / d * 6.5 * dt; }
        else { q.a += q.w * dt; const gx = q.hx + Math.cos(q.a) * q.r - q.x, gz = q.hz + Math.sin(q.a) * q.r - q.z, gd = Math.hypot(gx, gz), step = Math.min(gd, 2.6 * dt); if (gd > 1e-3) { px += gx / gd * step; pz += gz / gd * step; } }
        if (Math.hypot(px - q.x, pz - q.z) > 1e-4) { q.yaw += wrapPi(Math.atan2(px - q.x, pz - q.z) - q.yaw) * clamp(dt * 9, 0, 1); q.x = px; q.z = pz; }
        mice.set(n, wx + q.x, FLOOR + 0.03, wz + q.z, q.yaw, { rate: 0, tint: q.tint });
        keys.set(n++, wx + q.x - Math.sin(q.yaw) * 0.5, FLOOR + 0.5, wz + q.z - Math.cos(q.yaw) * 0.5, q.yaw, { rate: 0, roll: (t * (q.scared > 0 ? 14 : 5) + i) % TAU });
      }
      mice.flush(n); keys.flush(n);
      bot.set(0, wx + BOT[0], BOT[1], wz + BOT[2], Math.atan2(mx - BOT[0], mz - BOT[2]), { rate: 1.6, amp: 0.15 }); bot.flush(1);
      rag.set(0, wx + RAG[0], RAG[1], wz + RAG[2], Math.atan2(mx - RAG[0], mz - RAG[2]), { rate: 1.1, amp: 0.25 }); rag.flush(1);
    });
  },
  far(b) {
    const storey = 42.5 / 6;
    for (let j = 0; j < 6; j++) b.box(-12, FLOOR + j * storey, -80, 12, FLOOR + (j + 1) * storey, -56, paint(TOYS[j], { solid: false }), { faces: 'xXYzZ' });
    const F = RUN.F.filter((f, i, a) => i % 5 === 0 || i === a.length - 1);
    b.sweep(F, [[5.6, 1.8], [2.5, 0], [-2.5, 0], [-5.6, 1.8]], paint(ORANGE, { solid: false }), { smooth: false });
    b.sweep(F, [[5.6, 1.6], [2.5, -0.2], [-2.5, -0.2], [-5.6, 1.6]], paint(PURPLE, { solid: false }), { smooth: false, flip: true });
    b.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return [LOOP.x - LOOP.R * Math.sin(a), FLOOR + LOOP.R * (1 - Math.cos(a)), LOOP.z + LOOP.drift * i / 16]; }), 1.6, paint(ORANGE, { solid: false }), { seg: 4 });
    sphere(b, 78, 4, 90, 4.2, YELLOW, { seg: 10, solid: false }); sphere(b, 77, 9, 88.5, 2.4, YELLOW, { seg: 8, solid: false });
  },
});
