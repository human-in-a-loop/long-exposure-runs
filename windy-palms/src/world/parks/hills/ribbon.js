// A road or channel that follows a centre line down the hill: one smooth height field across and along the path,
// so rollers, tables and banked walls join without steps. Shoulders tie it into the ground on both sides.
import { MAT, PAL } from '../../materials.js';
import { groundY } from '../../terrain.js';
import { clamp, lerp, smooth } from '../../../core/math.js';

const E = 0.02;
export class Ribbon {
  /**
   * pts: evenly spaced centre line. lip: half width to the lip (floor shrinks as walls grow) or floor: fixed half floor.
   * R: wall radius. lip and R may be numbers or (s, side) => metres. hl, hr: (s) => wall height left / right. bank: (s) => degrees, + leans into a left turn. bump: (s, a) => extra height.
   */
  constructor(pts, { lip, floor, R = 4, hl, hr, bank = () => 0, bump = () => 0 }) {
    const fn = (v) => (typeof v === 'function' ? v : () => v); Object.assign(this, { pts, lip: fn(lip), floor, R: fn(R), hl, hr, bank, bump }); let L = 0; const S = [0];
    for (let i = 1; i < pts.length; i++) S.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    this.S = S; this.L = L;
    const yaw = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[2] - a[2]); });
    this.kap = pts.map((_, i) => { const p = Math.max(0, i - 4), q = Math.min(pts.length - 1, i + 4); let d = yaw[q] - yaw[p]; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); return d / (S[q] - S[p]); });
  }
  _at(s) { const S = this.S, n = S.length; let i = clamp(Math.floor(s / this.L * (n - 1)), 0, n - 2); while (i > 0 && S[i] > s) i--; while (i < n - 2 && S[i + 1] <= s) i++; return [i, clamp((s - S[i]) / (S[i + 1] - S[i]), 0, 1)]; }
  /** Signed curvature at s in 1/m, + turning left. */
  curve(s) { const [i, t] = this._at(s); return lerp(this.kap[i], this.kap[i + 1], t); }
  frame(s) {
    const [i, t] = this._at(clamp(s, 0, this.L)), P = this.pts, n = P.length, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], p = [0, 0, 0], v = [0, 0, 0];
    for (let q = 0; q < 3; q++) { const k1 = c[q] - a[q], k2 = 2 * a[q] - 5 * b[q] + 4 * c[q] - d[q], k3 = 3 * b[q] - a[q] - 3 * c[q] + d[q]; p[q] = 0.5 * (2 * b[q] + k1 * t + k2 * t * t + k3 * t * t * t); v[q] = k1 + 2 * k2 * t + 3 * k3 * t * t; }
    const vl = Math.hypot(...v), T = v.map((x) => x / vl), h = Math.hypot(T[0], T[2]), l0 = [T[2] / h, 0, -T[0] / h], u0 = [T[1] * l0[2], T[2] * l0[0] - T[0] * l0[2], -T[1] * l0[0]], r = this.bank(s) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
    return { s, p, t: T, out: l0, l: l0.map((x, q) => x * co - u0[q] * si), u: u0.map((x, q) => x * co + l0[q] * si) };
  }
  /** Across the ribbon: t from -1 (right lip) over the floor (|t| <= 0.5) to 1 (left lip). Returns [a, height]. */
  section(s, t) {
    const h = Math.max(0.005, t > 0 ? this.hl(s) : this.hr(s)), R = this.R(s, t < 0 ? -1 : 1), th = h >= R ? Math.PI / 2 : Math.acos(1 - h / R), sg = t < 0 ? -1 : 1, k = Math.abs(t), W = this.floor ?? this.lip(s) - R * Math.sin(th);
    if (k <= 0.5) return [sg * W * k * 2, 0]; const a = (k - 0.5) * 2 * th; return [sg * (W + R * Math.sin(a)), R * (1 - Math.cos(a))];
  }
  _pt(f, t) { const [a, y] = this.section(f.s, t), h = y + this.bump(f.s, a); return [0, 1, 2].map((q) => f.p[q] + f.l[q] * a + f.u[q] * h); }
  /** World point on the surface: s along, t across. */
  point(s, t) { return this._pt(this.frame(s), t); }
  /** Surface point and normal at lateral metres a (floor only), for things that stand on the ribbon. */
  floorAt(s, a) { const W = this.section(s, 0.5)[0]; return this.point(s, clamp(a / W * 0.5, -0.5, 0.5)); }
  lipAt(s, sg) { return this.point(s, sg); }
  /** For paint: (s, a, lift) => a point just above the floor as it is really drawn, in flat triangles from row to row, so that nothing sinks in or floats. ts: where the floor lanes are split. */
  lay(rows, ts = [-0.5, 0, 0.5]) {
    const G = rows.map((r) => ts.map((t) => this.point(r, t)));
    return (s, a, lift = 0.02) => {
      const [x, y, z] = this.floorAt(s, a); let i = 0; while (i < rows.length - 2 && rows[i + 1] <= s) i++;
      for (const P of [G[i], G[i - 1], G[i + 1]]) { const Q = G[G.indexOf(P) + 1]; if (P && Q) for (let j = 1; j < ts.length; j++) for (const [A, B, C] of [[P[j - 1], P[j], Q[j]], [P[j - 1], Q[j], Q[j - 1]]]) {
        const bx = B[0] - A[0], bz = B[2] - A[2], cx = C[0] - A[0], cz = C[2] - A[2], D = bx * cz - cx * bz, u = ((x - A[0]) * cz - cx * (z - A[2])) / D, v = (bx * (z - A[2]) - (x - A[0]) * bz) / D;
        if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) return [x, A[1] + u * (B[1] - A[1]) + v * (C[1] - A[1]) + lift, z];
      } }
      return [x, y + lift, z];
    };
  }

  /**
   * Draw the riding surface. rows: sorted s values; cuts: s values where slope or colour may jump (rows are doubled there).
   * lanes: [{ t: [...], style: (s) => style }] from right (-1) to left (1).
   */
  draw(b, rows, cuts, lanes) {
    let A = null;
    const strip = (s, side, sMid) => { const f = this.frame(s), f0 = this.frame(side < 0 ? s - 2 * E : side > 0 ? s : s - E), f1 = this.frame(side < 0 ? s : side > 0 ? s + 2 * E : s + E); return { f, f0, f1, sMid }; };
    const emit = (R, lane, style) => { const S = b._s(style); let w = 0, last = null; return lane.t.map((t) => {
      const p = this._pt(R.f, t), a = this._pt(R.f0, t), c = this._pt(R.f1, t), l = this._pt(R.f, Math.min(1, t + 0.004)), r = this._pt(R.f, Math.max(-1, t - 0.004)), x = c.map((v, q) => v - a[q]), y = l.map((v, q) => v - r[q]);
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], k = Math.hypot(...n) || 1; if (last) w += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); last = p;
      return b.vert(p[0], p[1], p[2], n[0] / k, n[1] / k, n[2] / k, w, R.f.s, S); }); };
    for (let i = 0; i < rows.length; i++) {
      const s = rows[i], cut = cuts.has(s);
      if (A) { const mid = (rows[i - 1] + s) / 2, Q = strip(s, cut || i === rows.length - 1 ? -1 : 0); lanes.forEach((lane, k) => { const S = b._s(lane.style(mid)), n = emit(Q, lane, S), o = A[k]; for (let j = 0; j < n.length - 1; j++) { b.tri(o[j], o[j + 1], n[j + 1], S); b.tri(o[j], n[j + 1], n[j], S); } A[k] = n; }); }
      if (!A || cut) { const next = rows[i + 1] ?? s, mid = (s + next) / 2, Q = strip(s, i === rows.length - 1 ? -1 : 1); A = lanes.map((lane) => emit(Q, lane, lane.style(mid))); }
    }
  }
  /** Cap (a width, or (s) => width) and earth bank outside one lip (sg 1 left, -1 right) reaching just under the ground. */
  shoulder(b, rows, sg, { cap: capAt = 0.5, reach = 5, capStyle, style = { c: PAL.dirt, mat: MAT.ROCK } } = {}) {
    const width = typeof capAt === 'function' ? capAt : () => capAt, at = (s) => { const f = this.frame(s), p = this.lipAt(s, sg), o = [f.out[0] * sg, f.out[2] * sg], cap = width(s), c = [p[0] + o[0] * cap, p[1] - 0.02, p[2] + o[1] * cap], x = c[0] + o[0] * reach, z = c[2] + o[1] * reach, g = groundY(x, z) - 0.4; return [p, c, [x, Math.min(g, c[1] - 0.3), z]]; };
    const Q = rows.map((s) => at(s)), C = b._s(capStyle || { c: PAL.concrete, mat: MAT.CONCRETE }), D = b._s(style);
    const put = (p, q, s, u, S) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = this.frame(s), t = f.t; let n = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]]; const l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1); n = n.map((v) => v / l); return [b.vert(...p, ...n, u, s, S), b.vert(...q, ...n, u + Math.hypot(...d), s, S)]; };
    for (const [i0, S] of [[0, C], [1, D]]) { let A = null; Q.forEach((q, i) => { const B = put(q[i0], q[i0 + 1], rows[i], i0, S); if (A) { b.tri(A[0], A[1], B[1], S); b.tri(A[0], B[1], B[0], S); } A = B; }); }
  }
  /** Lip line and its inward vectors, for registering coping. */
  lips(sg, s0, s1, step = 3) { const n = Math.max(1, Math.round((s1 - s0) / step)); return Array.from({ length: n + 1 }, (_, i) => this.lipAt(lerp(s0, s1, i / n), sg)); }
  inwards(sg, s0, s1, step = 3) { const n = Math.max(1, Math.round((s1 - s0) / step)); return Array.from({ length: n + 1 }, (_, i) => { const f = this.frame(lerp(s0, s1, i / n)); return [-f.out[0] * sg, -f.out[2] * sg]; }); }
  /** Lamp or marker foot just outside a lip: { p, yaw in degrees facing the ribbon }. */
  side(s, sg, d = 1.2) { const f = this.frame(s), p = this.lipAt(s, sg), x = p[0] + f.out[0] * sg * d, z = p[2] + f.out[2] * sg * d; return { p: [x, Math.max(groundY(x, z), p[1] - 0.25 - Math.max(0, d - 0.5) * 0.5) - 0.3, z], yaw: Math.atan2(-f.out[0] * sg, -f.out[2] * sg) * 180 / Math.PI }; }
}
/** Evenly spaced rows between marks, finer where step(s) says so; every mark is hit exactly. */
export function rowsFor(marks, step) {
  const m = [...new Set(marks)].sort((a, b) => a - b), out = [m[0]];
  for (let i = 1; i < m.length; i++) { let s = m[i - 1]; const d = () => step(s); while (m[i] - s > d() * 1.4) out.push(s += d()); if (m[i] - out.at(-1) > 0.05) out.push(m[i]); }
  return out;
}
/** Table: a curved kicker that peaks at `lip`, a lower deck behind it and a long landing. Heights are relative to the falling floor. */
export function table(lip, { R = 26, ang = 9.5, h = 1.1, deck = 9, land = 14 }) {
  const a = ang * Math.PI / 180, arc = R * Math.sin(a), H0 = R * (1 - Math.cos(a)), str = (h - H0) / Math.tan(a), foot = lip - arc - str, low = h * 0.42, d1 = 4.6;
  return { foot, lip, arcEnd: foot + arc, knee: lip + d1, end: lip + deck + land, y: (s) => { if (s <= foot || s >= lip + deck + land) return 0; if (s < foot + arc) return R - Math.sqrt(R * R - (s - foot) ** 2); if (s <= lip) return H0 + (s - foot - arc) * Math.tan(a); if (s < lip + d1) return lerp(h, low, (s - lip) / d1); if (s < lip + deck) return low; return low * (1 - smooth((s - lip - deck) / land)); } };
}
