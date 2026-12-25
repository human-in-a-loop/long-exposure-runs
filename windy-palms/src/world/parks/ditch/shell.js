// The concrete itself: floor, banks, lips and decks in one continuous skin, painted as it is poured.
import { MAT, SURF, PAL } from '../../materials.js';
import { mixCol, shade } from '../../kit.js';
import { ShapeUtils, Vector2 } from '../../../../vendor/three.min.js';
import { clamp, lerp, hash2 } from '../../../core/math.js';
import { N, S, STATIONS, END_X, FOOT_X, ROLL, floorY, faceY, bankAt, bankPoint, bankNormal, slopeLength, footZ, lineZ, shoulder } from './shape.js';

export const ROWS = 9;
export const RAW = { base: PAL.concreteWarm, wet: 0xb3a58f, deck: 0xd6cbb8 };
const { hotPink: PINK, turquoise: TURQ, mustard: MUST, tangerine: TANG, cobalt: COB, plum: PLUM, white: CREAM } = PAL, CORAL = PAL.stuccoCoral, MINT = PAL.stuccoMint;

/** Flat polygon standing in any plane, concave allowed: points [x, y, z], outward normal n. */
export function face(b, pts, n, style, ao) {
  const st = b._s(style), ax = Math.abs(n[0]) > 0.7, flat = pts.map((p) => new Vector2(ax ? p[2] : p[0], p[1])), base = Math.min(...pts.map((p) => p[1]));
  const cw = ShapeUtils.isClockWise(flat); if (cw) { flat.reverse(); pts = pts.slice().reverse(); }
  const ids = pts.map((p, i) => b.vert(p[0], p[1], p[2], ...n, flat[i].x, p[1], st, ao ? ao(p) : 0.62 + 0.38 * clamp((p[1] - base) / 2, 0, 1)));
  for (const t of ShapeUtils.triangulateShape(flat, [])) b.tri(ids[t[0]], ids[t[1]], ids[t[2]], st);
}

// ---------------------------------------------------------------- paint
// Four racing stripes run the whole channel on both walls, jumping up and down between rows; blocks of flat colour sit around them.
// [from x, lowest stripe row]
const PATH = { n: [[400, 3], [256, 1], [206, 5], [172, 2], [136, 4], [104, 1], [60, 3], [10, 5], [-34, 1], [-60, 4], [-100, 2], [-140, 0], [-166, 4], [-194, 1], [-236, 5], [-290, 2], [-318, 5], [-352, 1]], s: [[400, 3], [262, 5], [226, 1], [196, 4], [136, 2], [104, 5], [60, 1], [22, 4], [-8, 2], [-40, 5], [-96, 1], [-150, 4], [-226, 2], [-262, 5], [-300, 1], [-330, 4], [-362, 2]] };
const STRIPES = { n: [TANG, MUST, CREAM, TURQ], s: [COB, TURQ, CREAM, PINK] };
// [from x, to x, below the stripes, above them, pattern above]
const BLOCKS = {
  n: [[262, 206, PLUM, CORAL, 'peaks'], [198, 170, 0, PINK], [140, 100, TURQ, 0], [92, 62, COB, PLUM], [44, -8, 0, MINT, 'quilt'], [-28, -92, PINK, COB, 'peaks'], [-146, -214, PLUM, TANG, 'quilt'], [-232, -262, 0, MINT], [-284, -380, COB, CORAL, 'peaks']],
  s: [[250, 194, MUST, TANG, 'quilt'], [132, 98, CORAL, 0], [66, -34, PLUM, MUST, 'peaks'], [-62, -100, 0, PINK], [-140, -214, 0, MINT, 'quilt'], [-232, -262, TANG, CORAL], [-292, -380, PLUM, MUST, 'quilt']],
};
const QUILT = [CORAL, MUST, TURQ, PINK, CREAM, MINT, COB];
const follow = (path) => { let r = path[0][1]; return STATIONS.map((x) => { let t = r; for (const [a, v] of path) if (x <= a) t = v; r += clamp(t - r, -1, 1); return r; }); };
const rows = { n: follow(PATH.n), s: follow(PATH.s) };
/** Colour of the wall at column i + fx, row fy. */
function wallColour(side, i, fx, fy) {
  const x = lerp(STATIONS[i], STATIONS[i + 1], fx), k = Math.floor(fy - lerp(rows[side][i], rows[side][i + 1], fx));
  if (k >= 0 && k < 4) return STRIPES[side][k];
  const e = x + (fy - 5) * 2, z = BLOCKS[side].find((q) => e < q[0] && e > q[1]);          // blocks end on a slant
  if (!z) return fy < 1 ? RAW.wet : RAW.base;
  if (k < 0) return z[2] || (fy < 1 ? RAW.wet : RAW.base);
  if (z[4] === 'peaks') { const p = Math.abs(((i + fx) % 8) - 4); return fy > 6 + p ? shade(z[3], (i + fx) % 8 > 4 ? 0.8 : 0.9) : z[3]; }
  if (z[4] === 'quilt') { const c = Math.floor(fy), a = ((i + c) % 2 ? 1 - fx : fx) + fy - c > 1 ? 1 : 0; return hash2(i * 6 + a, c * 5) > 0.4 ? QUILT[Math.floor(hash2(i * 9 + c, a + 3) * QUILT.length)] : z[3]; }
  return z[3] || RAW.base;
}
const TRI = [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.15, 0.15]];
/** Split a cell along the diagonal that follows the paint best. Returns [flip, colour one, colour two]. */
function split(col) {
  let best = null;
  for (const flip of [false, true]) { const c = [0, 1].map((h) => TRI.map(([u, v]) => (h ? [1 - u, 1 - v] : [u, v])).map(([u, v]) => col(flip ? 1 - u : u, v))), miss = c[0].filter((q) => q !== c[0][0]).length + c[1].filter((q) => q !== c[1][0]).length; if (!best || miss < best.miss) best = { miss, r: [flip, c[0][0], c[1][0]] }; }
  return best.r;
}

// Padding where people come down from a great height: the foot of the spillway walls, under the diving board, the wall opposite the broken freeway, and the bank where people shoot off the end of that wall.
// [side, from x, to x, rows from the foot, colours]
const PADS = [['ns', 305, 283, 9, [PINK, CREAM]], ['n', 14, -10, 4, [PAL.flagBlue, 0x8fd0e6]], ['n', -166, -207, 5, [PINK, CREAM]], ['n', -207, -247, 99, [PINK, CREAM]]];

const open = (x) => (x < 167 && x > 153 ? 'n' : x < 188 && x > 142 ? 's' : '');           // walls with drain mouths are drawn in features.js
function bank(b, side) {
  const keys = side === 'n' ? N : S, sg = side === 'n' ? 1 : -1, lip = [];
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const xa = STATIONS[i], xb = STATIONS[i + 1], mid = (xa + xb) / 2, A = bankAt(keys, xa, mid), B = bankAt(keys, xb, mid), ids = new Map();
    if (open(mid) === 'n' && side === 'n' || side === 's' && mid < 188 && mid > 142) { lip.push(null); continue; }
    const La = slopeLength(A), Lb = slopeLength(B), id = (u, j, c, mat) => { const key = u + j * 2 + c * 64; if (!ids.has(key)) { const x = u ? xb : xa, p = bankPoint(u ? B : A, sg, j / ROWS), n = bankNormal(keys, sg, x, j / ROWS, mid); ids.set(key, b.vert(x, p[1], p[0], ...n, x, j / ROWS * (u ? Lb : La), { ...b.S, c, mat }, 0.8 + 0.2 * Math.min(1, j / 4))); } return ids.get(key); };
    const mat = PADS.find((q) => q[0].includes(side) && mid < q[1] && mid > q[2]);
    // where a round foot turns into a square corner within one panel, no smooth normal fits: those panels are flat
    const fold = Math.min(A.R, B.R) < 1.9 && Math.abs(A.R - B.R) > 0.05, tri = (P, c, m, st) => {
      if (!fold) return b.tri(...P.map(([u, j]) => id(u, j, c, m)), st);
      const Q = P.map(([u, j]) => { const p = bankPoint(u ? B : A, sg, j / ROWS); return [u ? xb : xa, p[1], p[0]]; }), [o, p, q] = Q, d = p.map((v, k) => v - o[k]), e = q.map((v, k) => v - o[k]), n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...n) * (n[1] + n[2] * sg < 0 ? -1 : 1); if (Math.abs(l) < 1e-6) return;      // (out of the bank: up, and towards the channel)
      b.tri(...Q.map((v, k) => b.vert(...v, ...n.map((w) => w / l), v[0], P[k][1] / ROWS * La, { ...b.S, c, mat: m }, 0.8)), st);
    };
    for (let j = 0; j < ROWS; j++) {
      const soft = mat && j < mat[3], [flip, c0, c1] = soft ? [false, mat[4][i % 2], mat[4][i % 2]] : split((fx, fy) => wallColour(side, i, fx, j + fy)), m = soft ? MAT.PLAIN : MAT.CONCRETE, st = soft ? { ...b.S, surf: SURF.SOFT } : b.S;
      if (flip) { tri([[1, j], [0, j], [1, j + 1]], c0, m, st); tri([[0, j + 1], [1, j + 1], [0, j]], c1, m, st); } else { tri([[0, j], [1, j], [0, j + 1]], c0, m, st); tri([[1, j + 1], [0, j + 1], [1, j]], c1, m, st); }
    }
    const steep = (A.th + B.th) / 2 > 0.92; lip.push([[xa, A.top, A.lip], [xb, B.top, B.lip], steep]);
  }
  // grindable lips: steel coping where the wall is steep enough to throw you back in, a plain kerb elsewhere
  let run = [], kind = null; const put = () => { if (run.length > 1) { if (kind) { b.tube(run.map((p) => [p[0], p[1] - 0.02, p[2]]), 0.07, { c: PAL.steelCoping, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); b.coping(run, [0, sg], { draw: false }); } else b.edge(run, { kind: 'curb' }); } run = []; };
  for (const q of lip) { const last = run[run.length - 1]; if (!q || q[2] !== kind || (last && Math.abs(last[2] - q[0][2]) > 0.05)) put(); if (!q) { kind = null; continue; } kind = q[2]; if (!run.length) run.push(q[0]); run.push(q[1]); } put();
}

/** Everything behind the lip: painted edge, walkway, planting strip, the back of raised walls and the dam's grassy shoulders. */
function deck(b, side) {
  const keys = side === 'n' ? N : S, sg = side === 'n' ? 1 : -1, Z0 = side === 'n' ? 287 : 387, lane = { mat: MAT.ASPHALT, c: PAL.asphalt };
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const xa = STATIONS[i], xb = STATIONS[i + 1], mid = (xa + xb) / 2, A = bankAt(keys, xa, mid), B = bankAt(keys, xb, mid), road = Math.abs(Math.abs(mid) - 120) < 7, hill = mid > 296;
    const q = (za, ya, zb, yb, zc, yc, zd, yd, st) => { if (Math.abs(za - zb) + Math.abs(zd - zc) < 0.02 && Math.abs(ya - yb) < 0.02) return; const P = [[xa, ya, za], [xb, yd, zd], [xb, yc, zc], [xa, yb, zb]]; b.poly(sg > 0 ? P.reverse() : P, st); };
    const walk = 1.6, back = (C, x) => (x > 296 ? Math.max(0, C.top - 0.9) : 0), ba = back(A, xa), bb = back(B, xb), hi = A.top - ba > 0.03 || B.top - bb > 0.03, edge = 0.55, rim = { c: hill ? CREAM : PINK, mat: MAT.CONCRETE };
    const wa = hi ? walk : 4.6, za = A.lip - sg * edge, zb = B.lip - sg * edge, lim = (z) => (sg > 0 ? Math.max(z, Z0) : Math.min(z, Z0)), ma = lim(A.lip - sg * wa), mb = lim(B.lip - sg * wa);
    q(A.lip, A.top, za, A.top, zb, B.top, B.lip, B.top, road ? lane : rim);               
    // (behind the wave wall the walkway is padded: people come up that wall at 25 m/s and do not always come down inside)
    q(za, A.top, ma, A.top, mb, B.top, zb, B.top, road ? lane : side === 'n' && mid < -160 && mid > -226 ? { c: i % 2 ? CREAM : PINK, mat: MAT.PLAIN, surf: SURF.SOFT } : { c: RAW.deck, mat: MAT.CONCRETE });
    let fa = ma, fb = mb;
    if (hi && hill) { const P = [[xa, ba, ma], [xb, bb, mb], [xb, B.top, mb], [xa, A.top, ma]]; b.poly(sg > 0 ? P : P.reverse(), { c: TURQ, mat: MAT.CONCRETE }, { ao: sg > 0 ? [0.6, 0.6, 1, 1] : [1, 1, 0.6, 0.6] }); }
    else if (hi) {                                                               // where the walkway stands above the street, a curved bank leads up to it
      const curve = (m, top) => { const run = Math.max(0, Math.min(top * 1.45, Math.abs(m - Z0) - 0.4)); return [[0, 1], [0.34, 0.5], [0.68, 0.16], [1, 0]].map(([u, k]) => [m - sg * run * u, top * k]); }, L = curve(ma, A.top), K = curve(mb, B.top);
      for (let k = 0; k < 3; k++) q(L[k][0], L[k][1], L[k + 1][0], L[k + 1][1], K[k + 1][0], K[k + 1][1], K[k][0], K[k][1], { c: k ? TURQ : CREAM, mat: MAT.PAINT }); fa = L[3][0]; fb = K[3][0];
    }
    const z0 = hill ? Z0 - sg * 1 : Z0, dip = hill ? 0.06 : 0, ya = shoulder(xa, sg) - dip, yb = shoulder(xb, sg) - dip,       // (on the hillside the strip dives under the grass)
      plant = hill ? { c: mixCol(PAL.grass, PAL.scrub, 0.35), mat: MAT.ROCK, surf: SURF.ROCK } : road ? lane : side === 'n' && mid < 40 && mid > -10 || mid > 252 || Math.abs(ma - Z0) < 6 || Math.abs(mb - Z0) < 6 ? { c: RAW.deck, mat: MAT.CONCRETE } : { c: PAL.grass, mat: MAT.GRASS };
    q(fa, ba, z0, ya, z0, yb, fb, bb, plant);
  }
}

/** Channel floor and spillway face with their painted lines. */
function floor(b) {
  const conc = { c: RAW.base, mat: MAT.CONCRETE }, cols = [RAW.base, TURQ, MUST, CREAM, CORAL, CREAM, MUST, TURQ, RAW.base];
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const xa = STATIONS[i], xb = STATIONS[i + 1], mid = (xa + xb) / 2, f = (x) => [footZ(N, 1, x, mid), footZ(S, -1, x, mid)], fa = f(xa), fb = f(xb), nx = (x) => { const e = 0.05, d = (floorY(Math.min(x + e, END_X)) - floorY(x - e)) / (2 * e), l = Math.hypot(d, 1); return [-d / l, 1 / l, 0]; };
    const edge = (x, fz) => { const m = lineZ(x); return mid > FOOT_X ? [fz[0], 325, 328.4, 331.8, 335.2, 338.8, 342.2, ROLL.z0 + 0.0, ROLL.z1, fz[1]] : [fz[0], m - 2.2, m - 1.5, m + 1.5, m + 2.2, fz[1]]; };
    const ea = edge(xa, fa), eb = edge(xb, fb), paint = mid > FOOT_X ? cols : [RAW.base, CREAM, TURQ, CREAM, RAW.base], na = nx(xa), nb = nx(xb);
    for (let k = 0; k < ea.length - 1; k++) {
      if (mid > FOOT_X && k === 7 && mid > ROLL.x0 && mid < ROLL.x1) continue;
      const st = { ...b.S, ...conc, c: paint[k] }, v = (x, z, n) => b.vert(x, floorY(x), z, ...n, x, z, st), q = [v(xa, ea[k], na), v(xb, eb[k], nb), v(xb, eb[k + 1], nb), v(xa, ea[k + 1], na)]; b.tri(q[0], q[1], q[2], st); b.tri(q[0], q[2], q[3], st);
    }
  }
  const r = ROLL, n = 40; for (let k = 0; k < n; k++) { const x0 = lerp(r.x0, r.x1, k / n), x1 = lerp(r.x0, r.x1, (k + 1) / n), e = 0.05, ph = (k / n * r.n) % 1;
    b.grid(1, 6, (u, v) => { const x = lerp(x0, x1, u), z = lerp(r.z0, r.z1, v), dx = (faceY(x + e, z) - faceY(x - e, z)) / (2 * e), dz = (faceY(x, z + e) - faceY(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [x, faceY(x, z), z, -dx / l, 1 / l, -dz / l]; }, { c: ph > 0.36 && ph < 0.64 ? PINK : ph > 0.27 && ph < 0.73 ? CREAM : TURQ, mat: MAT.CONCRETE }); }
}

/** The same padding on the floor below: [side, from x, to x, width, metres per stripe]. */
const MATS = [['n', 301, 273, 5.5, 3.5], ['s', 301, 273, 5.5, 3.5], ['n', -166, -208, 5.5, 3.5]];
function mats(b) {
  for (const [side, x0, x1, w, step] of MATS) for (let i = 0; i * step < x0 - x1 - 0.1; i++) {
    // cut where the floor's own panels end, and lifted from those panels: a mat that bends elsewhere dips into the floor
    const xa = x0 - i * step, xb = xa - step, cut = [xa, ...STATIONS.filter((x) => x < xa - 0.05 && x > xb + 0.05), xb], along = (x, g) => { const n = STATIONS.findIndex((q) => q <= x), p = STATIONS[Math.max(0, n - 1)], q = STATIONS[n]; return p === q ? g(x) : lerp(g(p), g(q), (x - p) / (q - p)); }, f = (x, d) => [x, along(x, floorY) + 0.02, side === 'n' ? along(x, (v) => footZ(N, 1, v)) + d : along(x, (v) => footZ(S, -1, v)) - d];
    for (let j = 0; j < cut.length - 1; j++) { const a = cut[j], c = cut[j + 1], Q = [f(a, 0), f(c, 0), f(c, w), f(a, w)]; b.poly(side === 'n' ? Q : Q.reverse(), { c: i % 2 ? CREAM : PINK, mat: MAT.PLAIN, surf: SURF.SOFT }); }
  }
}

/** Cross-walls where the channel suddenly narrows or widens. mouth: outline of a tunnel opening [[z, y], ...] cut into it. */
export function stepWall(b, x, dir, mouth, style) {
  const pts = (mid) => { const B = bankAt(N, x, mid); return Array.from({ length: ROWS + 1 }, (_, j) => bankPoint(B, 1, j / ROWS)); }, near = pts(x + dir), far = pts(x - dir);     // near: the open side
  const ring = [...near.slice().reverse(), ...mouth, ...far].map((p) => [x, p[1], p[0]]); face(b, ring, [dir, 0, 0], style);
}

export function buildShell(b) { b.with({ mat: MAT.CONCRETE, c: RAW.base }, () => { floor(b); mats(b); for (const s of ['n', 's']) { bank(b, s); deck(b, s); } }); }
