// The shape of the Ditch and its spillway as plain functions, shared by everything that draws on or stands in it.
import { hillY, DITCH_FLOOR } from '../../layout.js';
import { DEG, clamp, lerp } from '../../../core/math.js';

export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };

// ---------------------------------------------------------------- side view of the spillway
export const CREST = 50, FOOT_X = 282, TOP_X = 366, END_X = 384, WALL = 3.6;
const R1 = 32, R2 = 22, FY = DITCH_FLOOR(FOOT_X), SLOPE = (() => { const K = R1 + R2, f = (a) => (TOP_X - FOOT_X - K * Math.sin(a)) * Math.sin(a) - (CREST - FY - K * (1 - Math.cos(a))) * Math.cos(a); let a = 0.4, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; } return a; })();   // the one angle that joins both arcs
export const SW0 = FOOT_X + R1 * Math.sin(SLOPE), SW1 = TOP_X - R2 * Math.sin(SLOPE);      // straight part of the drop
/** Height of the channel floor or spillway face down the middle. */
export function floorY(x) {
  if (x <= FOOT_X) return DITCH_FLOOR(x); if (x >= TOP_X) return CREST;
  if (x < SW0) return FY + R1 - Math.sqrt(R1 * R1 - (x - FOOT_X) ** 2); if (x > SW1) return CREST - R2 + Math.sqrt(R2 * R2 - (TOP_X - x) ** 2);
  return FY + R1 * (1 - Math.cos(SLOPE)) + (x - SW0) * Math.tan(SLOPE);
}
/** Rollers down the south third of the face. */
export const ROLL = { x0: SW0, x1: SW0 + 44, n: 4, z0: 344, z1: 357, a: 0.62 };
export function faceY(x, z) {
  let y = floorY(x); const r = ROLL;
  if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y += r.a * 0.5 * (1 - Math.cos((x - r.x0) / (r.x1 - r.x0) * r.n * Math.PI * 2)) * ease((z - r.z0) / 3) * ease((r.z1 - z) / 3);
  return y;
}

// ---------------------------------------------------------------- banks
// [x, z of the lip, steepest angle, transition radius, extra lip height]. Two entries with the same x make a step in the wall.
export const N = [[384, 311, 72, 6, 0], [284, 311, 72, 6, 0], [262, 303, 30, 8, 0], [246, 303, 30, 8, 0], [236, 291, 14, 10, 0], [226, 291, 14, 10, 0], [214, 303, 30, 8, 0], [200, 303, 30, 8, 0], [191, 300, 82, 5.7, 1.5], [187, 300, 82, 5.7, 1.5], [167, 308, 90, 0.02, 0], [153, 308, 90, 0.02, 0], [140, 303, 30, 8, 0], [100, 303, 30, 8, 0],
  [84, 298, 74, 5.7, 0], [62, 298, 74, 5.7, 0], [62, 313, 85, 2, 0], [40, 318, 45, 6, 0], [17, 326, 28, 9, 0], [-6, 318, 45, 6, 0], [-28, 313, 85, 2, 0], [-28, 297, 78, 5.8, 0], [-62, 292.5, 82, 6, 2.5], [-88, 300, 45, 7, 0], [-104, 303, 30, 8, 0], [-134, 303, 30, 8, 0],
  [-150, 295, 84, 5.7, 0], [-166, 293, 88, 7.5, 5], [-194, 293, 88, 7.5, 5], [-210, 295, 84, 5.7, 0], [-230, 303, 30, 8, 0], [-244, 303, 30, 8, 0], [-255, 291, 14, 10, 0], [-265, 291, 14, 10, 0], [-277, 303, 30, 8, 0], [-380, 303, 30, 8, 0]];
export const S = [[384, 363, 72, 6, 0], [284, 363, 72, 6, 0], [262, 371, 30, 8, 0], [248, 371, 30, 8, 0], [234, 369.5, 84, 5.7, 1], [212, 369.5, 84, 5.7, 1], [188, 366, 90, 0.02, 0], [142, 366, 90, 0.02, 0], [132, 371, 30, 8, 0], [100, 371, 30, 8, 0],
  [88, 383, 14, 10, 0], [78, 383, 14, 10, 0], [64, 372, 35, 8, 0], [40, 378, 72, 6, 1], [15, 380.5, 84, 6, 3], [-10, 378, 72, 6, 1], [-32, 360, 30, 9, 0], [-62, 347, 28, 9, 0], [-88, 362, 30, 8, 0], [-104, 371, 30, 8, 0], [-134, 371, 30, 8, 0],
  [-150, 380, 30, 8, 0], [-212, 380, 30, 8, 0], [-230, 371, 30, 8, 0], [-258, 371, 30, 8, 0], [-272, 383, 14, 10, 0], [-282, 383, 14, 10, 0], [-296, 371, 30, 8, 0], [-380, 371, 30, 8, 0]];

/** Bank settings at x. mid: any x inside the stretch being drawn, which picks the side of a step. */
export function bankAt(keys, x, mid = x) {
  let i = 0; while (i < keys.length - 2 && !(keys[i][0] >= mid && keys[i + 1][0] < mid)) i++;
  const a = keys[i], b = keys[i + 1], t = ease((a[0] - x) / (a[0] - b[0])), k = (q) => lerp(a[q], b[q], t), y0 = floorY(x);
  return { lip: k(1), th: k(2) * DEG, R: k(3), top: smax(y0 + WALL, 0, lerp(2, 7, ease((x - 278) / 14))) + k(4), y0, flat: a.slice(1).every((v, q) => v === b[q + 1]) };
}
export const isFlat = (keys, mid) => bankAt(keys, mid).flat;
/** Cross-section of a bank: distances up its transition and its straight part. */
function parts(B) { const h = B.top - B.y0, a = Math.min(B.th, Math.acos(clamp(1 - h / B.R, -1, 1))), ha = B.R * (1 - Math.cos(a)), hl = Math.max(0, h - ha), run = B.R * Math.sin(a) + hl / Math.tan(a), wa = Math.min(a / (9 * DEG), B.R * a / 0.2), L = hl / Math.sin(a); return { a, ha, hl, run, wa, wl: L / 2.2, L }; }
/** Point on a bank, q 0 at the foot and 1 at the lip: [z, y]. sg +1 for the north side, -1 for the south. */
export function bankPoint(B, sg, q) {
  const p = parts(B), s = q * (p.wa + p.wl); let d, y;
  if (s <= p.wa || p.wl < 1e-6) { const a = p.a * Math.min(1, s / p.wa); d = B.R * Math.sin(a); y = B.R * (1 - Math.cos(a)); } else { const k = (s - p.wa) / p.wl; d = B.R * Math.sin(p.a) + k * p.hl / Math.tan(p.a); y = p.ha + k * p.hl; }
  return [B.lip + sg * (p.run - d), B.y0 + y];
}
/** Point s metres up the slope from the foot, for painting: [z, y]. */
export function slopePoint(B, sg, s) { const p = parts(B), A = B.R * p.a; return bankPoint(B, sg, s <= A ? s / A * p.wa / (p.wa + p.wl) : (p.wa + (s - A) / p.L * p.wl) / (p.wa + p.wl)); }
export const slopeLength = (B) => { const p = parts(B); return B.R * p.a + p.L; };
export const footZ = (keys, sg, x, mid) => { const B = bankAt(keys, x, mid); return B.lip + sg * parts(B).run; };
/** Height of the concrete at any point across the channel. */
export function bankY(x, z) {
  const fn = footZ(N, 1, x), fs = footZ(S, -1, x); if (z >= fn && z <= fs) return floorY(x);
  const sg = z < fn ? 1 : -1, B = bankAt(sg > 0 ? N : S, x); let a = 0, e = 1; for (let i = 0; i < 24; i++) { const m = (a + e) / 2; if ((bankPoint(B, sg, m)[0] - z) * sg > 0) a = m; else e = m; }
  return bankPoint(B, sg, a)[1];
}
/** Unit normal of a bank from the shape itself. */
export function bankNormal(keys, sg, x, q, mid) {
  if (q < 0.1 && bankAt(keys, x, mid).R < 1.9) q = 0.3;                       // a square corner has no transition to blend with
  const e = 0.04, h = 0.004, f = (X, Q) => bankPoint(bankAt(keys, X, mid), sg, Q), a = f(x - e, q), b = f(x + e, q), c = f(x, Math.max(0, q - h)), d = f(x, Math.min(1, q + h));
  const u = [2 * e, b[1] - a[1], b[0] - a[0]], w = [0, d[1] - c[1], d[0] - c[0]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1, k = n[2] * sg + n[1] * 0.2 < 0 ? -1 / l : 1 / l; return n.map((v) => v * k);
}

/** Middle of the riding line: straight under the spillway, one long swing from wall to wall, straight to the lake. */
const LINE = [[84, 337], [14, 354], [-60, 319], [-118, 337.5], [-182, 307.5], [-250, 337]];
const CURVE = (() => {        // a cubic spline with level ends: the turn builds up and lets go gradually, so neither the paint nor the riders on it ever jerk
  const n = LINE.length, b = [], d = [], m = [], h = (i) => (i < 0 || i > n - 2 ? 0 : LINE[i + 1][0] - LINE[i][0]), s = (i) => (h(i) ? (LINE[i + 1][1] - LINE[i][1]) / h(i) : 0);
  for (let i = 0; i < n; i++) { b[i] = 2 * (h(i - 1) + h(i)); d[i] = 6 * (s(i) - s(i - 1)); if (i) { const w = h(i - 1) / b[i - 1]; b[i] -= w * h(i - 1); d[i] -= w * d[i - 1]; } }
  for (let i = n - 1; i >= 0; i--) m[i] = (d[i] - (i < n - 1 ? h(i) * m[i + 1] : 0)) / b[i]; return m;
})();
export function lineZ(x) {
  const e = LINE[LINE.length - 1]; if (x >= LINE[0][0]) return LINE[0][1]; if (x <= e[0]) return e[1]; let i = 0; while (LINE[i + 1][0] > x) i++;
  const [x0, z0] = LINE[i], [x1, z1] = LINE[i + 1], h = x1 - x0, p = x1 - x, q = x - x0; return (CURVE[i] * p ** 3 + CURVE[i + 1] * q ** 3) / (6 * h) + (z0 / h - CURVE[i] * h / 6) * p + (z1 / h - CURVE[i + 1] * h / 6) * q;
}

/** Ground behind the lip: 0 along the channel, climbing the dam's shoulders with the hillside. */
export const shoulder = (x, sg) => { const z = sg > 0 ? 286 : 388, k = ease((x - 296) / 12); return k ? k * (hillY(x, z) - 0.7) : 0; };

/** Cross-sections every couple of metres, finer where the face curves, coarser where nothing changes. */
export const STATIONS = (() => {
  const must = new Set([END_X, TOP_X, SW1, SW0, ROLL.x1, FOOT_X, 296, 127, 113, -113, -127, ...N.map((k) => k[0]), ...S.map((k) => k[0])]), xs = [...must].sort((a, b) => b - a), out = [];
  for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, step = m > TOP_X ? 9 : m > SW1 ? 1.5 : m > SW0 ? 5 : m > FOOT_X ? 1.8 : isFlat(N, m) && isFlat(S, m) && Math.abs(lineZ(a) - lineZ(b)) < 0.05 ? 6 : 3.3, n = Math.max(1, Math.ceil((a - b) / step - 0.01)); for (let k = 0; k < n; k++) out.push(lerp(a, b, k / n)); }
  out.push(xs[xs.length - 1]); return out;
})();
