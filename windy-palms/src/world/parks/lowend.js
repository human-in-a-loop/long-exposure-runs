// The Low End: a home-made concrete park under the elevated railway. One long lumpy quarter pipe wraps three sides, with a
// clover bowl, poured humps and wrapped railway posts in the middle and the closed street running along the north side.
import { track, transition, traceField, smin, circle, spline, frames, shade } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { EL_POSTS } from '../layout.js';
import { palm } from '../props.js';
import { DEG, lerp, clamp, smooth, rng } from '../../core/math.js';

const O = { x: 80, z: 113 }, NO = SURF.NORIDE, FLAT = { solid: false, mat: MAT.LANE };       // local x -33..33, z 0..47
const WALL = 46.4, SIDE = 32.9, WALL_Y = 5.6, POUR = [0xbfb5a6, 0xaea69f, 0xc9b9a2, 0x9f9aa3];
const BOWL = [-24.6, 15.6, -9.4, 29.4], HUMPS = [-7, 17, 13, 31];
const inside = (B, x, z) => x > B[0] && z > B[1] && x < B[2] && z < B[3];

// ---------------------------------------------------------------- flat things painted on the floor or the wall
/** Runs fn in a frame whose local XZ plane is the back wall, +Z pointing up the wall. */
const onWall = (b, fn) => b.at(0, 0, WALL - 0.02, () => b.tilt(-90, 0, fn));
const disc = (b, x, z, r, c, y = 0, n = 16) => b.deck(circle(r, n, x, z), [], y, { ...FLAT, c });
const stroke = (b, pts, w, c, y = 0, taper = false) => { const F = frames(spline(pts.map((p) => [p[0], y, p[1]]), Math.max(0.5, w * 0.7))), L = F.at(-1).s; b.sweep(F, (s) => { const k = taper ? 0.25 + 0.75 * Math.sin(Math.PI * clamp(s / L, 0.04, 0.96)) : 1; return [[w / 2 * k, 0], [-w / 2 * k, 0]]; }, { ...FLAT, c }); };
const eyes = (b, x, z, r, y = 0) => { for (const s of [-1, 1]) { disc(b, x + s * r * 1.05, z, r, PAL.white, y + 0.004, 14); disc(b, x + s * r * 1.05 + r * 0.25, z + r * 0.2, r * 0.45, PAL.ink, y + 0.008, 10); } };
const zig = (b, x, z, n, w, h, c, y = 0) => { for (let i = 0; i < n; i++) b.poly([[x + i * w, y, z], [x + (i + 0.5) * w, y, z + h], [x + (i + 1) * w, y, z]], { ...FLAT, c }); };

function mural(b) {
  onWall(b, () => {
    // seen from the park, +X is on the left: a worm with a lot on its mind
    stroke(b, [[26, 3.4], [21, 4.6], [16, 3.3], [11, 4.5], [6, 3.4], [2, 4.4]], 1.15, PAL.turquoise, 0); eyes(b, 1.6, 4.7, 0.42, 0); stroke(b, [[2.4, 4], [1.6, 3.8], [0.9, 4.05]], 0.12, PAL.ink, 0.012);
    for (let i = 0; i < 9; i++) disc(b, 24.6 - i * 2.4, 3.9 + 0.55 * Math.cos(i * 1.5 + 2.4), 0.26, i % 2 ? PAL.mustard : PAL.hotPink, 0.006, 8);
    disc(b, -8, 4.1, 1.15, PAL.white, 0, 18); disc(b, -8.2, 4.2, 0.52, PAL.mustard, 0.006, 14); stroke(b, [[-12, 3.3], [-14, 4.8], [-16, 3.3], [-18, 4.8], [-20, 3.3]], 0.5, PAL.hotPink, 0); zig(b, -30, 3, 6, 1.3, 1.5, PAL.mustard); zig(b, -29.4, 3.1, 5, 1.3, 0.9, PAL.plum, 0.006);
  });
  // on the slab
  stroke(b, [[-31, 14], [-27, 12.4], [-20, 14], [-12, 13], [-4, 14.4], [6, 13.4], [15, 14.6], [24, 13], [31, 14]], 0.5, PAL.hotPink, 0.016); disc(b, 21, 34.5, 2.6, PAL.mustard, 0.014, 22); eyes(b, 21, 34.2, 0.62, 0.02); stroke(b, [[19.4, 36], [21, 36.6], [22.6, 36]], 0.22, PAL.ink, 0.024);
  stroke(b, [[-22, 33], [-17, 36.5], [-11, 33.6], [-5, 37], [1, 34.2]], 0.7, PAL.turquoise, 0.014, true); zig(b, 6, 34, 6, 0.9, 1.3, PAL.cobalt, 0.014);
}

function ground(b) {
  const r = rng(12), xs = [-33, -28.6, -24.6, -17, -9.4, -7, -1, 6, 13, 19.5, 26, 33], zs = [0, 3.4, 8, 12, 15.6, 17, 23, 29.4, 31, 36, 41, 47], odd = [0x8fb8a4, 0xd98a78, 0xd9b25c, 0x8aa5c4, 0xa886a6];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2, k = r(), st = z < 12 ? (k < 0.72 ? { c: shade(PAL.asphalt, 0.9 + k * 0.3), mat: MAT.ASPHALT } : { c: POUR[3], mat: MAT.CONCRETE }) : { c: k < 0.32 ? r.pick(odd) : r.pick(POUR), mat: MAT.CONCRETE };
    if (inside(BOWL, x, z) || inside(HUMPS, x, z)) continue;
    b.quad([xs[i], 0, zs[j + 1]], [xs[i + 1], 0, zs[j + 1]], [xs[i + 1], 0, zs[j]], [xs[i], 0, zs[j]], st);
  }
}

/** The long quarter: a section that changes height, tightness and depth as it follows a horseshoe round the back of the plot. */
function horseshoe(b) {
  const X = 30, Z = 42.7, rc = 5.2, z0 = 17, P = [], put = (x, z, nx, nz) => P.push({ x, z, nx, nz }), arc = 9;
  for (let i = 0; i < 16; i++) put(-X, lerp(z0, Z - rc, i / 16), -1, 0); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; put(-X + rc - rc * Math.cos(a), Z - rc + rc * Math.sin(a), -Math.cos(a), Math.sin(a)); }
  for (let i = 1; i < 46; i++) put(lerp(-X + rc, X - rc, i / 46), Z, 0, 1); for (const p of P.slice(0, 29).reverse()) put(-p.x, p.z, -p.nx, p.nz);
  let s = 0; P.forEach((p, i) => { if (i) s += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = s; }); const S = s;
  const ride = (x, a, c) => smooth((x - a) / 3) * smooth((c - x) / 3), h = [];                                  // where the pour runs straight up the wall
  for (const p of P) {
    const back = p.nz > 0.99, k = back ? Math.max(ride(p.x, -21, -8), ride(p.x, 6, 20)) : 0, end = smooth(Math.min(p.s, S - p.s) / 6.5), R = 2.35 + 0.28 * Math.sin(p.s * 0.16 + 1) * (1 - k);
    const top = Math.max(3, lerp(71 + 9 * Math.sin(p.s * 0.23), 90, k) * end) * DEG, lip = lerp(2.25, WALL - Z, k), wob = 0.018 * end; p.k = k; p.lip = lip;
    p.sec = Array.from({ length: arc + 1 }, (_, i) => { const a = top * i / arc; return [lip - R * Math.sin(top) + R * Math.sin(a) + wob * Math.sin(p.s * 1.9 + i) * Math.sin(i / arc * Math.PI), R * (1 - Math.cos(a))]; });
    p.y = p.sec[arc][1]; p.b = Math.min(p.nx ? (SIDE - Math.abs(p.x)) / Math.abs(p.nx) : 99, p.nz > 1e-6 ? (WALL - p.z) / p.nz : 99); h.push(p);
  }
  const at = (p, d, y) => [p.x + p.nx * d, y, p.z + p.nz * d], tint = (x) => [0xc2b6a4, PAL.hotPink, 0xb3aaa2, PAL.turquoise, 0xcbb79a, PAL.mustard, 0xaaa3a8, PAL.stuccoCoral][Math.floor(x / 9.2) % 8];
  // one mesh per colour: normals come from neighbours, so the lumps stay smooth across the joins
  const nrm = (i, j) => { const p = h[Math.max(0, i - 1)], q = h[Math.min(h.length - 1, i + 1)], c = h[i], A = at(p, ...p.sec[j]), B = at(q, ...q.sec[j]), C = at(c, ...c.sec[Math.max(0, j - 1)]), D = at(c, ...c.sec[Math.min(arc, j + 1)]), u = B.map((v, k) => v - A[k]), w = D.map((v, k) => v - C[k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) * (m[1] < 0 || (Math.abs(m[1]) < 1e-9 && m[0] * c.nx + m[2] * c.nz > 0) ? -1 : 1); return m.map((v) => v / l); };
  let len = 0;
  for (let i = 0; i < h.length - 1; i++) {
    const p = h[i], q = h[i + 1], St = b._s({ c: tint(p.s), mat: Math.floor(p.s / 9.2) % 2 ? MAT.PAINT : MAT.CONCRETE }), dl = q.s - p.s, ids = [p, q].map((o, e) => o.sec.map((c, j) => b.vert(...at(o, ...c), ...nrm(i + e, j), len + e * dl, c[0] + c[1], St)));
    for (let j = 0; j < arc; j++) { b.tri(ids[0][j], ids[0][j + 1], ids[1][j + 1], St); b.tri(ids[0][j], ids[1][j + 1], ids[1][j], St); } len += dl;
    const D = { c: shade(tint(p.s), 0.92), mat: MAT.CONCRETE }, bp = Math.max(p.b, p.lip), bq = Math.max(q.b, q.lip);
    if (bp - p.lip > 0.01 || bq - q.lip > 0.01) b.poly([at(p, p.lip, p.y), at(p, bp, p.y), at(q, bq, q.y), at(q, q.lip, q.y)], D);
    const A = at(p, bp, p.y), B = at(q, bq, q.y);
    if (A[2] > WALL - 0.01 && B[2] > WALL - 0.01) b.quad(A, [A[0], WALL_Y, A[2]], [B[0], WALL_Y, B[2]], B, { c: 0xb08a7c, mat: MAT.BRICK, surf: SURF.CONCRETE });
    else b.quad([A[0], 0, A[2]], [B[0], 0, B[2]], B, A, { c: Math.floor(p.s / 3) % 2 ? PAL.plum : PAL.mustard, mat: MAT.PAINT, surf: NO });
  }
  b.box(-SIDE, 0, WALL, SIDE, WALL_Y, WALL + 0.5, { c: 0xb08a7c, mat: MAT.BRICK, surf: NO }, { faces: 'xXYZ' });
  for (const p of [h[0], h.at(-1)]) b.poly(((v) => (p.x < 0 ? v.reverse() : v))([at(p, p.sec[0][0], 0), at(p, p.b, 0), at(p, p.b, p.y), at(p, p.lip, p.y)]), { c: PAL.plum, mat: MAT.PAINT });
  let run = []; const flush = () => { if (run.length > 1) b.coping(run.map((p) => at(p, p.lip, p.y)), run.map((p) => [-p.nx, -p.nz]), { r: 0.05, c: PAL.rust }); run = []; };
  h.forEach((p, i) => { if (p.k < 0.6 && i > 4 && i < h.length - 5) run.push(p); else flush(); }); flush();
}

function bowl(b) {
  const f = (x, z) => smin(smin(Math.hypot(x + 19, z - 22.6) - 4.3, Math.hypot(x + 13.6, z - 19.6) - 3.1, 1.6), Math.hypot(x + 13.4, z - 25.6) - 3, 1.6), L = traceField(f, BOWL, 0.62), [x0, z0, x1, z1] = BOWL;
  b.deck([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [L], 0, { c: POUR[2], mat: MAT.CONCRETE });
  b.bowl({ outline: L, R: 1.6, depth: 1.4, style: { c: PAL.stuccoMint, mat: MAT.CONCRETE }, floor: { c: PAL.hotPink, mat: MAT.PAINT }, tile: { c: PAL.mustard, mat: MAT.PAINT }, copingStyle: { c: PAL.rust, r: 0.05 } });
}
/** Humps poured by eye: smooth bumps that work as rollers, hips and little jumps. */
function humps(b) {
  const M = [[-2.2, 24, 4.4, 6.4, 1.05], [5.6, 20.8, 4.4, 3.6, 0.75], [7.6, 27.2, 5, 3.6, 0.95]], hAt = (x, z) => { let y = 0; for (const [cx, cz, rx, rz, h] of M) { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; if (d < 1) y += h * (1 - d) ** 2; } return y; };
  const [x0, z0, x1, z1] = HUMPS, nx = 28, nz = 20, e = 0.02;
  const cell = (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v), dx = (hAt(x + e, z) - hAt(x - e, z)) / (2 * e), dz = (hAt(x, z + e) - hAt(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [x, hAt(x, z), z, -dx / l, 1 / l, -dz / l]; };
  // two pours that do not match, meeting along x = 3
  b.grid(nx / 2, nz, (u, v) => cell(u / 2, v), { c: PAL.stuccoSky, mat: MAT.CONCRETE }); b.grid(nx / 2, nz, (u, v) => cell(0.5 + u / 2, v), { c: PAL.stuccoCoral, mat: MAT.CONCRETE });
  for (const [cx, cz, , , h] of M) disc(b, cx, cz, 0.7, PAL.white, h + 0.012, 14);
}

function posts(b) {
  for (const [wx, wz] of EL_POSTS) {
    const x = wx - O.x, z = wz - O.z; if (x < -33 || x > 33 || z < 0 || z > 47) continue;
    const i = Math.round(x + 40); b.at(x, 0, z, () => {
      if (z > 6) { const T = transition(1.7, 2.9).map((p) => [2.25 - p.d, p.y, -p.nd, p.ny]).reverse(); b.revolve(T, 16, { c: [PAL.hotPink, PAL.mustard, PAL.turquoise, PAL.stuccoCoral][i % 4], mat: MAT.CONCRETE, surf: SURF.CONCRETE }); b.cyl(0, 2.88, 0, 0.55, 2.9, 0.55, 14, { c: PAL.white, mat: MAT.PAINT }); }
      else b.cyl(0, 0, 0, 0.95, 0.42, 0.95, 16, { c: POUR[i % 4], mat: MAT.CONCRETE }, { grind: true });
      b.box(-0.29, 3.1, -0.29, 0.29, 3.9, 0.29, { c: PAL.mustard, mat: MAT.PAINT, solid: false, detail: true }, { faces: 'xXzZ' });
    });
  }
}
/** Road barriers with concrete slopped against both sides: a bank to bank with a grindable crest. */
function slopBank(b, x, z, w, c) {
  const h = 0.95, a = 24, t = track(0, 0, 0).arc(a, 3).lineToY(h), half = t.z, up = t.pts, down = up.map((p) => [2 * half + 0.24 - p[0], p[1], -p[2], p[3]]).reverse();
  b.at(x, 0, z, 90, () => { b.profile(-w / 2, w / 2, up, { style: { c: POUR[0], mat: MAT.CONCRETE }, sideStyle: { c }, ends: false }); b.profile(-w / 2, w / 2, down, { style: { c, mat: MAT.PAINT }, sideStyle: { c }, ends: false }); b.box(-w / 2, 0, half, w / 2, h, half + 0.24, { c: PAL.white, mat: MAT.CONCRETE }, { faces: 'xXY', grind: 'zZ' }); });
}
function street(b) {
  slopBank(b, -16, 6.8, 5, PAL.tangerine); slopBank(b, 19, 7.4, 5, PAL.cobalt);
  b.box(-6, 0, 2.9, 1.4, 0.3, 5, { c: POUR[0], mat: MAT.CONCRETE }, { grind: 'xXzZ' }); b.box(-4.6, 0.3, 3.4, 0, 0.56, 4.5, { c: PAL.hotPink, mat: MAT.CONCRETE }, { grind: 'xXzZ' });
  b.rail([[6, 0.42, 9.6], [13.4, 0.42, 9.6]], { c: PAL.mustard, r: 0.04, posts: 2.4 });
  // island of poured hips by the east pocket, with a leftover barrier set in the top
  b.at(21, 0, 20, () => { b.funbox({ w: 3.2, h: 0.85, up: 2.6, top: 3, down: 2.6, side: 2.2, style: { c: 0xa886a6, mat: MAT.CONCRETE } }); b.at(0, 0.85, 2.7, 12, () => b.box(-0.24, -0.05, 0, 0.24, 0.42, 2.8, { c: PAL.white, mat: MAT.CONCRETE }, { grind: 'xXzZ' })); });
  b.at(-22.4, 4.75, 7, 90, () => b.sign({ text: 'THE LOW END', w: 9.6, h: 1.35, both: true, glow: true, style: { bg: '#26222e', fg: '#f2ac2e', border: '#ff4f8b', neon: true } }));
}

function drum(b, x, z, k) {
  b.at(x, 0, z, k * 50, () => {
    b.cyl(0, 0, 0, 0.31, 0.88, 0.31, 12, { c: [PAL.rust, PAL.steelGreen, 0x4a5f7a][k % 3], mat: MAT.METAL, surf: NO }, { cap: false }); b.cyl(0, 0.7, 0, 0.3, 0.72, 0.3, 10, { c: 0xff8a2a, mat: MAT.GLOW, solid: false, detail: true });
    for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * 60, () => { b.leaf([[-0.26, 0.72, 0], [0.26, 0.72, 0], [0.2, 1.12, 0], [0.03, 1.62 - i * 0.12, 0], [-0.2, 1.05, 0]], { c: 0xff7a24, mat: MAT.GLOW, detail: true }); b.leaf([[-0.13, 0.72, 0.03], [0.13, 0.72, 0.03], [-0.02, 1.25, 0.03]], { c: 0xffd865, mat: MAT.GLOW, detail: true }); });
    b.glow({ p: [0, 1.15, 0], c: 0xff8f3c, r: 1.5, day: true, pool: 11 });
  });
}
/** String of bulbs with only two halos, so a park full of them stays cheap. */
function festoon(b, p, q, sag = 0.7, n = 9) {
  const f = (t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t) - sag * 4 * t * (1 - t), lerp(p[2], q[2], t)], P = Array.from({ length: n + 1 }, (_, i) => f(i / n)); b.tube(P, 0.014, { c: PAL.ink, mat: MAT.PLAIN, solid: false, detail: true }, { seg: 3, caps: false });
  for (let i = 1; i < n; i++) { const s = P[i], c = [0xffd08a, 0xff8fb0, 0x7fe0d8][i % 3]; b.box(s[0] - 0.07, s[1] - 0.18, s[2] - 0.07, s[0] + 0.07, s[1] - 0.02, s[2] + 0.07, { c, mat: MAT.GLOW, solid: false, detail: true }, { faces: 'xXyzZ' }); if (i % 4 === 2) b.glow({ p: [s[0], s[1] - 0.1, s[2]], c, r: 0.7, day: true, pool: 7 }); }
}
function junk(b) {
  for (const [i, [x, z]] of [[-27, 13.6], [-7.8, 15.4], [14.6, 15.8], [28.4, 14.2], [-25.6, 31.6], [15.4, 32.6]].entries()) drum(b, x, z, i);
  for (const [p, q] of [[[-22.4, 5.9, 12.4], [-19, 5.5, WALL]], [[-9.6, 5.9, 12.4], [-6, 5.5, WALL]], [[3.2, 5.9, 12.4], [6, 5.5, WALL]], [[16, 5.9, 12.4], [21, 5.5, WALL]]]) festoon(b, p, q, 0.9, 13);
  // tube lights bolted under the deck
  for (const [i, x] of [-29, -16, -3.2, 9.6, 22.4].entries()) { b.box(x - 1.4, 6.16, 6.9, x + 1.4, 6.26, 7.06, { c: i % 2 ? PAL.hotPink : PAL.turquoise, mat: MAT.GLOW, solid: false }, { faces: 'xXyzZ' }); b.glow({ p: [x, 6.1, 7], c: i % 2 ? 0xff4f8b : 0x25c0b7, r: 1.8, pool: 13 }); }
  for (const [i, x] of [-26, -13, 0, 13, 26].entries()) { b.box(x - 0.5, WALL_Y + 0.1, WALL - 0.7, x + 0.5, WALL_Y + 0.25, WALL - 0.5, { c: 0xffd9a0, mat: MAT.GLOW, solid: false }, { faces: 'xXyYz' }); b.glow({ p: [x, WALL_Y, WALL - 0.6], c: i % 2 ? 0xff9fc0 : 0xffc987, r: 1.2, pool: 9 }); }
  const crate = (x, y, z, s, yaw, c) => b.at(x, y, z, yaw, () => { b.box(-s / 2, 0, -s / 2, s / 2, s, s / 2, { c, mat: MAT.WOOD, surf: NO }, { grind: 'xXzZ' }); });
  crate(29.6, 0, 11.6, 1, 8, PAL.woodPly); crate(30.7, 0, 11.9, 0.9, -12, PAL.woodDeck); crate(30, 1, 11.7, 0.8, 24, PAL.turquoise);
  const tyre = (x, y, z, c = PAL.ink) => b.at(x, y, z, () => b.tube(circle(0.36, 9).map((p) => [p[0], 0.15, p[1]]), 0.15, { c, mat: MAT.PLAIN, surf: NO, detail: true }, { seg: 5, closed: true })); for (const [x, y, z, c] of [[-31, 0, 14.6], [-31, 0.3, 14.6], [-30.95, 0.6, 14.65, PAL.hotPink], [-30.2, 0, 15.2], [14.5, 0, 0.9, PAL.white], [14.4, 0.3, 0.95]]) tyre(x, y, z, c);
  // the couch: older than the park, better loved
  b.at(-26.8, 0, 24, 90, () => { const c = { c: PAL.plum, mat: MAT.PLAIN, surf: SURF.SOFT }, u = { c: 0x8a4f92, mat: MAT.PLAIN, surf: SURF.SOFT }; b.box(-1.15, 0.12, -0.45, 1.15, 0.36, 0.45, c); for (const s of [-0.58, 0.58]) b.box(s - 0.55, 0.36, -0.47, s + 0.55, 0.5, 0.25, u); b.box(-1.15, 0.36, 0.25, 1.15, 0.95, 0.5, c); for (const s of [-1, 1]) b.box(Math.min(s * 1.15, s * 1.4), 0.1, -0.45, Math.max(s * 1.15, s * 1.4), 0.68, 0.5, c); b.box(0.2, 0.52, -0.05, 0.62, 0.86, 0.2, { c: PAL.mustard, mat: MAT.PLAIN, solid: false, detail: true }); });
  b.at(-26, 0, 27, 100, () => { b.box(-0.45, 0, -0.16, 0.45, 0.5, 0.16, { c: PAL.stuccoCoral, mat: MAT.METAL, surf: NO, detail: true }); for (const s of [-0.22, 0.22]) b.at(s, 0.24, -0.17, () => b.tilt(-90, 0, () => { b.deck(circle(0.16, 12), [], 0, { c: PAL.ink, mat: MAT.PLAIN, solid: false, detail: true }); b.deck(circle(0.07, 8), [], 0.005, { c: PAL.mustard, mat: MAT.PLAIN, solid: false, detail: true }); })); });
  // two palms that had other plans
  for (const [x, z, s] of [[-31.6, 1.4, 7], [31.6, 1.4, 9]]) b.at(x, 0, z, () => { b.cyl(0, 0, 0, 0.9, 0.5, 0.75, 12, { c: s === 7 ? PAL.turquoise : PAL.hotPink, mat: MAT.CONCRETE }, { grind: true }); b.at(0, 0.45, 0, () => palm(b, { h: 4.2, seed: s, lean: 1.1, solid: false, fronds: 10 })); });
}

export function build(b) {
  b.at(O.x, 0, O.z, () => {
    ground(b); horseshoe(b); bowl(b); humps(b); posts(b); street(b); mural(b); junk(b);
    b.spawn({ id: 'lowend', name: 'The Low End', p: [-30.5, 0, 6.8], yaw: 84, order: 12, icon: 'drum', desc: 'Hand-poured concrete under the train. Lumpy on purpose. Mostly.' });
    b.zone({ name: 'The Low End', sub: 'Poured at night, skated by morning', box: [-33, -2, 0, 33, 30, 47] });
    for (const [name, x, z] of [['Slop to Slop', -13.1, 6.8], ['Wrong Barrier', 21.9, 7.4]]) for (const g of [-1, 1]) b.gap({ name, pts: 300, a: [x - 1.6, 0.4, z - 3, x + 1.6, 3, z + 3], b: [x + (g > 0 ? 0.4 : -12), -0.1, z - 3.4, x + (g > 0 ? 12 : -0.4), 0.9, z + 3.4] });
    for (const g of [0, 1]) { const A = [-6.6, 0.3, 18, 2.4, 3, 30.4], B = [3, -0.1, 17, 13, 1.6, 31]; b.gap({ name: 'Hump Day', pts: 400, a: g ? B.map((v, i) => (i === 1 ? 0.3 : v)) : A, b: g ? A.map((v, i) => (i === 1 ? -0.1 : v)) : B }); }
    b.gap({ name: 'Clover Clearance', pts: 500, a: [-13.5, -0.2, 13, -8.5, 1, 18.2], b: [-13.5, -0.08, 21.4, -7.5, 1, 33] }); b.gap({ name: 'Clover Clearance', pts: 500, a: [-13.5, -0.2, 27, -8.5, 1, 33], b: [-13.5, -0.08, 13, -7.5, 1, 23.8] });
  });
}
