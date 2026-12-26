// Geometry kit. Everything drawn in the city is built with this, and whatever is `solid` is exactly what the wheels touch.
//
// Local frame convention for every obstacle: the rider approaches along +Z, +Y is up, +X is the rider's LEFT.
// Yaw is in degrees; yaw 0 keeps +Z (south), 90 points the obstacle's +Z to +X (east), 180 to north, 270 to west.
import { MAT, SURF, MAT_SURF, PAL } from './materials.js';
import { DEG, TAU, clamp, lerp } from '../core/math.js';
import { ShapeUtils, Vector2 } from '../../vendor/three.min.js';

class Buf {
  constructor(T, n) { this.T = T; this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  view() { return this.a.subarray(0, this.n); }
}

/** Number of straight segments for an arc so its facets stay within about 1 cm of the true curve. */
export const arcSteps = (R, ang) => Math.max(1, Math.ceil(ang / Math.min(9 * DEG, 2 * Math.acos(Math.max(0.5, 1 - 0.012 / Math.max(R, 0.03))))));

/**
 * Side profile of a transition of radius R rising to height h.
 * Returns [{d, y, nd, ny}] from the foot (d = 0, y = 0) to the lip; d is horizontal run, (nd, ny) the surface normal.
 * If h > R the arc continues as a vertical wall.
 */
export function transition(R, h) {
  const th = h >= R ? Math.PI / 2 : Math.acos(1 - h / R);
  const n = arcSteps(R, th), out = [];
  for (let i = 0; i <= n; i++) { const a = th * i / n; out.push({ d: R * Math.sin(a), y: R * (1 - Math.cos(a)), nd: -Math.sin(a), ny: Math.cos(a) }); }
  if (h > R + 1e-4) { const k = Math.ceil((h - R) / 3); for (let i = 1; i <= k; i++) out.push({ d: R, y: R + (h - R) * i / k, nd: -1, ny: 0 }); }
  return out;
}

/**
 * Side-profile pen for long ramps. Start at (z, y) heading `angle` degrees (0 = level, + = up).
 * Chain .line(len) | .lineToY(y) | .lineToZ(z) | .arc(toAngle, R); read .pts ([[z, y, nz, ny], ...]) for Builder.profile().
 */
export function track(z = 0, y = 0, angle = 0) {
  const pts = [], pen = { pts, z, y, a: angle * DEG };
  const put = () => pts.push([pen.z, pen.y, -Math.sin(pen.a), Math.cos(pen.a)]);
  put();
  pen.line = (len) => { const n = Math.max(1, Math.ceil(len / 6)); for (let i = 0; i < n; i++) { pen.z += Math.cos(pen.a) * len / n; pen.y += Math.sin(pen.a) * len / n; put(); } return pen; };
  pen.lineToY = (y1) => pen.line((y1 - pen.y) / Math.sin(pen.a));
  pen.lineToZ = (z1) => pen.line((z1 - pen.z) / Math.cos(pen.a));
  pen.arc = (to, R) => { const b = to * DEG, d = b - pen.a, sg = Math.sign(d) || 1, n = arcSteps(R, Math.abs(d)), a0 = pen.a, cz = pen.z - sg * R * Math.sin(a0), cy = pen.y + sg * R * Math.cos(a0); for (let i = 1; i <= n; i++) { pen.a = a0 + d * i / n; pen.z = cz + sg * R * Math.sin(pen.a); pen.y = cy - sg * R * Math.cos(pen.a); put(); } return pen; };
  return pen;
}

/** Centripetal-ish Catmull-Rom through 3D points, resampled every `step` metres. Returns [[x,y,z],...]. */
export function spline(pts, step = 1, closed = false) {
  const n = pts.length, raw = [];
  const P = (i) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    const k = Math.max(8, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / (step * 0.25)));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t, o = [0, 0, 0];
      for (let q = 0; q < 3; q++) o[q] = 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
      raw.push(o);
    }
  }
  raw.push(closed ? raw[0].slice() : pts[n - 1].slice());
  return resample(raw, step, closed);
}

/** Even spacing along a polyline. Closed input must repeat its first point; the output does not. */
export function resample(raw, step, closed = false) {
  const L = [0];
  for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + dist3(raw[i], raw[i - 1]));
  const total = L[L.length - 1], k = Math.max(closed ? 3 : 1, Math.round(total / step)), out = [];
  let j = 1;
  for (let i = 0; i <= k; i++) {
    if (closed && i === k) break;
    const s = total * i / k;
    while (j < raw.length - 1 && L[j] < s) j++;
    const t = clamp((s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]), 0, 1);
    out.push([0, 1, 2].map((q) => lerp(raw[j - 1][q] ?? 0, raw[j][q] ?? 0, t)));
  }
  return out;
}
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] ?? 0) - (b[2] ?? 0));

/**
 * Frames along a path: [{p, t (tangent), l (left), u (up), s (distance)}].
 * bank: degrees of roll per point, number or (s, i) => deg; positive leans the ribbon into a left turn (left side down).
 */
export function frames(pts, { closed = false, bank = 0 } = {}) {
  const n = pts.length, out = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let lx = tz, lz = -tx; const ll = Math.hypot(lx, lz) || 1; lx /= ll; lz /= ll;             // left = Y x t
    let l = [lx, 0, lz], u = [ty * lz - 0 * tz, tz * lx - tx * lz, 0 * tx - ty * lx];            // u = t x l
    if (i > 0) s += dist3(pts[i], pts[i - 1]);
    const roll = (typeof bank === 'function' ? bank(s, i) : bank) * DEG;
    if (roll) { const c = Math.cos(roll), q = Math.sin(roll), L = l, U = u; l = [L[0] * c - U[0] * q, L[1] * c - U[1] * q, L[2] * c - U[2] * q]; u = [U[0] * c + L[0] * q, U[1] * c + L[1] * q, U[2] * c + L[2] * q]; }
    out.push({ p: pts[i], t: [tx, ty, tz], l, u, s });
  }
  return out;
}

export class Builder {
  constructor() {
    this.pos = new Buf(Float32Array, 1 << 18); this.nrm = new Buf(Float32Array, 1 << 18);
    this.uv = new Buf(Float32Array, 1 << 17); this.col = new Buf(Uint8Array, 1 << 18); this.mt = new Buf(Uint8Array, 1 << 18);
    this.idx = new Buf(Uint32Array, 1 << 18); this.surf = new Buf(Uint8Array, 1 << 16); this.vis = new Buf(Uint8Array, 1 << 16);
    this.edges = []; this.signs = []; this.glows = []; this.spawns = []; this.lifts = []; this.pads = []; this.gaps = []; this.zones = []; this.waters = []; this.guides = [];
    this.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.T = [0, 0, 0];
    /** Current style. c colour, mat look, surf feel (defaults from mat), solid collides, vis drawn, aux 0-255 per-material seed, ao 0-1 ambient, detail: small dressing, not drawn beyond about 170 m (rails, coping and thin bars are by default; detail: false keeps one). */
    this.S = { c: 0xcfc6b8, mat: MAT.CONCRETE, surf: undefined, solid: true, vis: true, aux: 0, ao: 1 };
  }

  // ---------------------------------------------------------------- transforms and styles
  /** Run fn with the origin moved to (x, y, z) and turned by yaw degrees. Nests. */
  at(x, y, z, yaw, fn) {
    if (typeof yaw === 'function') { fn = yaw; yaw = 0; }
    const R = this.R, T = this.T, a = yaw * DEG, c = Math.cos(a), s = Math.sin(a);
    this.T = this.pt(x, y, z);
    const Y = [c, 0, s, 0, 1, 0, -s, 0, c];
    this.R = mul3(R, Y);
    const r = fn(this); this.R = R; this.T = T; return r;
  }
  /** Extra tilt inside `at`: pitch about local X, roll about local Z, in degrees. */
  tilt(pitch, roll, fn) {
    const R = this.R, a = pitch * DEG, b = roll * DEG, c = Math.cos(a), s = Math.sin(a), e = Math.cos(b), f = Math.sin(b);
    this.R = mul3(mul3(R, [1, 0, 0, 0, c, -s, 0, s, c]), [e, -f, 0, f, e, 0, 0, 0, 1]);
    const r = fn(this); this.R = R; return r;
  }
  /** Run fn with style overrides, e.g. b.with({ c: PAL.sauce, mat: MAT.PAINT }, () => ...). */
  with(style, fn) { const S = this.S; this.S = { ...S, ...style }; const r = fn(this); this.S = S; return r; }
  _s(style) { return style ? { ...this.S, ...style } : this.S; }
  /** Local point to world. */
  pt(x, y, z) { const R = this.R, T = this.T; return [R[0] * x + R[1] * y + R[2] * z + T[0], R[3] * x + R[4] * y + R[5] * z + T[1], R[6] * x + R[7] * y + R[8] * z + T[2]]; }
  dir(x, y, z) { const R = this.R; return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]; }
  /** Current yaw in degrees plus an offset, for spawns and signs. */
  yaw(extra = 0) { return Math.atan2(this.R[2], this.R[8]) / DEG + extra; }

  // ---------------------------------------------------------------- raw mesh
  /** Add a vertex in local space, returns its id. uv is in metres for patterned materials. ao 0-1 darkens ambient light. */
  vert(x, y, z, nx, ny, nz, u, v, S, ao) {
    const R = this.R, T = this.T, i = this.pos.n / 3;
    this.pos.need(3); this.nrm.need(3); this.uv.need(2); this.col.need(4); this.mt.need(4);
    const P = this.pos, N = this.nrm;
    P.a[P.n++] = R[0] * x + R[1] * y + R[2] * z + T[0]; P.a[P.n++] = R[3] * x + R[4] * y + R[5] * z + T[1]; P.a[P.n++] = R[6] * x + R[7] * y + R[8] * z + T[2];
    N.a[N.n++] = R[0] * nx + R[1] * ny + R[2] * nz; N.a[N.n++] = R[3] * nx + R[4] * ny + R[5] * nz; N.a[N.n++] = R[6] * nx + R[7] * ny + R[8] * nz;
    this.uv.a[this.uv.n++] = u; this.uv.a[this.uv.n++] = v;
    const c = S.c, C = this.col, M = this.mt;
    C.a[C.n++] = (c >> 16) & 255; C.a[C.n++] = (c >> 8) & 255; C.a[C.n++] = c & 255; C.a[C.n++] = clamp((ao ?? S.ao) * 255, 0, 255);
    M.a[M.n++] = S.mat; M.a[M.n++] = S.aux; M.a[M.n++] = 0; M.a[M.n++] = 0;
    return i;
  }
  /** Add a triangle. Winding is corrected so it faces the way its vertex normals point. */
  tri(a, b, c, S) {
    const P = this.pos.a, N = this.nrm.a, i = a * 3, j = b * 3, k = c * 3;
    const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], wx = P[k] - P[i], wy = P[k + 1] - P[i + 1], wz = P[k + 2] - P[i + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;                                        // degenerate
    const d = nx * (N[i] + N[j] + N[k]) + ny * (N[i + 1] + N[j + 1] + N[k + 1]) + nz * (N[i + 2] + N[j + 2] + N[k + 2]);
    this.idx.need(3); this.surf.need(1); this.vis.need(1);
    const I = this.idx; I.a[I.n++] = a; if (d >= 0) { I.a[I.n++] = b; I.a[I.n++] = c; } else { I.a[I.n++] = c; I.a[I.n++] = b; }
    this.surf.a[this.surf.n++] = S.solid === false ? 255 : (S.surf ?? MAT_SURF[S.mat]);
    this.vis.a[this.vis.n++] = S.vis === false ? 0 : S.detail ? 2 : 1;
  }

  /** Flat convex polygon, points counter-clockwise seen from its front. Planar uv in metres unless `uv` is given. */
  poly(pts, style, { uv, ao } = {}) {
    const S = this._s(style), a = pts[0], n = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }
    const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
    const ids = pts.map((p, i) => { const w = uv ? uv[i] : planar(p, a, n); return this.vert(p[0], p[1], p[2], n[0], n[1], n[2], w[0], w[1], S, Array.isArray(ao) ? ao[i] : ao); });
    for (let i = 1; i < pts.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1], S);
  }
  /** Two-sided flat polygon for leaves, flags and banners: drawn from both sides, never solid. */
  leaf(pts, style, o) { const S = { ...this._s(style), solid: false }; this.poly(pts, S, o); this.poly(pts.slice().reverse(), S, o?.uv ? { ...o, uv: o.uv.slice().reverse() } : o); }
  /** Flat quad: a, b, c, d counter-clockwise seen from its front. */
  quad(a, b, c, d, style, o) { this.poly([a, b, c, d], style, o); }

  /**
   * Smooth surface patch. fn(u, v) with u, v in 0..1 returns [x, y, z] or [x, y, z, nx, ny, nz].
   * Without normals they are derived numerically; `up` is a hint [x,y,z] or point function choosing the side that faces out (default +Y).
   */
  grid(nu, nv, fn, style, { up = [0, 1, 0], uv, ao, closeU = false } = {}) {
    const S = this._s(style), ids = [], e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v);
      let n = p.length >= 6 ? [p[3], p[4], p[5]] : null;
      if (!n) {
        const wrap = (x) => closeU ? (x + 1) % 1 : clamp(x, 0, 1);
        const a = fn(wrap(u - e), v), b = fn(wrap(u + e), v), c = fn(u, clamp(v - e, 0, 1)), d = fn(u, clamp(v + e, 0, 1));
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - c[0], wy = d[1] - c[1], wz = d[2] - c[2];
        n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
        const h = typeof up === 'function' ? up(p) : up, l = (Math.hypot(...n) || 1) * (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0 ? -1 : 1);
        n = [n[0] / l, n[1] / l, n[2] / l];
      }
      const w = uv ? uv(u, v, p) : [p[0], p[2]];
      ids.push(this.vert(p[0], p[1], p[2], n[0], n[1], n[2], w[0], w[1], S, ao ? ao(u, v, p) : undefined));
    }
    const W = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ids[j * W + i], b = ids[j * W + i + 1], c = ids[(j + 1) * W + i + 1], d = ids[(j + 1) * W + i]; this.tri(a, b, c, S); this.tri(a, c, d, S); }
    return ids;
  }

  // ---------------------------------------------------------------- solids
  /**
   * Axis-aligned box in local space. faces: which to draw, any of 'x' (-X) 'X' (+X) 'y' (bottom) 'Y' (top) 'z' 'Z'; default all but the bottom.
   * grind: top edges to register, any of 'x' 'X' 'z' 'Z'. top: style override for the top face.
   */
  box(x0, y0, z0, x1, y1, z1, style, { faces = 'xXYzZ', grind = '', kind = 'ledge', top, aoBase = 0.62 } = {}) {
    const S = this._s(style), h = y1 - y0, f = (ch) => faces.includes(ch);
    const side = (a, b, L) => { // wall from a to b (counter-clockwise outline seen from above), uv in metres
      const n = [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
      const i = [this.vert(a[0], y0, a[1], n[0], 0, n[2], 0, 0, S, S.ao * aoBase), this.vert(b[0], y0, b[1], n[0], 0, n[2], L, 0, S, S.ao * aoBase), this.vert(b[0], y1, b[1], n[0], 0, n[2], L, h, S), this.vert(a[0], y1, a[1], n[0], 0, n[2], 0, h, S)];
      this.tri(i[0], i[1], i[2], S); this.tri(i[0], i[2], i[3], S);
    };
    if (f('Z')) side([x0, z1], [x1, z1], x1 - x0);
    if (f('X')) side([x1, z1], [x1, z0], z1 - z0);
    if (f('z')) side([x1, z0], [x0, z0], x1 - x0);
    if (f('x')) side([x0, z0], [x0, z1], z1 - z0);
    if (f('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top ? { ...S, ...top } : S);
    if (f('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], S, { ao: 0.5 });
    const E = [];
    if (grind.includes('x')) E.push([[x0, y1, z0], [x0, y1, z1]]);
    if (grind.includes('X')) E.push([[x1, y1, z0], [x1, y1, z1]]);
    if (grind.includes('z')) E.push([[x0, y1, z0], [x1, y1, z0]]);
    if (grind.includes('Z')) E.push([[x0, y1, z1], [x1, y1, z1]]);
    for (const e of E) this.edge(e, { kind });
  }
  /** Vertical prism over a convex or concave outline [[x,z],...]. grind registers its whole top rim. */
  prism(outline, y0, y1, style, { top, bottom = false, sides = true, grind = false, kind = 'ledge', holes = [], aoBase = 0.62 } = {}) {
    const S = this._s(style), O = ccw(outline);
    const wall = (ring) => { let u = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-5) continue; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      const q = [this.vert(a[0], y0, a[1], nx, 0, nz, u, 0, S, S.ao * aoBase), this.vert(b[0], y0, b[1], nx, 0, nz, u + L, 0, S, S.ao * aoBase), this.vert(b[0], y1, b[1], nx, 0, nz, u + L, y1 - y0, S), this.vert(a[0], y1, a[1], nx, 0, nz, u, y1 - y0, S)];
      this.tri(q[0], q[1], q[2], S); this.tri(q[0], q[2], q[3], S); u += L; } };
    if (sides) { wall(O); for (const h of holes) wall(ccw(h).slice().reverse()); }
    if (top !== false) this.deck(O, holes, y1, top ? { ...S, ...top } : S);
    if (bottom) this.deck(O, holes, y0, S, true);
    if (grind) this.edge(O.map((p) => [p[0], y1, p[1]]), { kind, closed: true });
  }
  /** Flat horizontal polygon with holes at height y. Outlines are [[x,z],...] in any order. */
  deck(outer, holes = [], y = 0, style, down = false) {
    const S = this._s(style), V = (r) => r.map((p) => new Vector2(p[0], p[1]));
    const o = V(ccw(outer)), h = holes.map((r) => V(ccw(r).slice().reverse())), all = [...o, ...h.flat()];
    const ids = all.map((p) => this.vert(p.x, y, p.y, 0, down ? -1 : 1, 0, p.x, p.y, S));
    for (const t of ShapeUtils.triangulateShape(o, h)) this.tri(ids[t[0]], ids[t[1]], ids[t[2]], S);
  }
  /** Upright cylinder or cone. r1 is the top radius. */
  cyl(x, y0, z, r0, y1, r1 = r0, seg = 12, style, { cap = true, base = false, smooth = true, grind = false } = {}) {
    let S = this._s(style); if (Math.max(r0, r1) < 0.1 && S.detail === undefined) S = { ...S, detail: true }; const k = Math.hypot(r0 - r1, y1 - y0) || 1, ny = (r0 - r1) / k, nh = (y1 - y0) / k;
    for (let i = 0; i < seg; i++) {
      const a = TAU * i / seg, b = TAU * (i + 1) / seg, m = (a + b) / 2, A = smooth ? a : m, B = smooth ? b : m, L = TAU * r0;
      const q = [this.vert(x + r0 * Math.sin(a), y0, z + r0 * Math.cos(a), nh * Math.sin(A), ny, nh * Math.cos(A), L * i / seg, 0, S, S.ao * 0.7), this.vert(x + r0 * Math.sin(b), y0, z + r0 * Math.cos(b), nh * Math.sin(B), ny, nh * Math.cos(B), L * (i + 1) / seg, 0, S, S.ao * 0.7),
        this.vert(x + r1 * Math.sin(b), y1, z + r1 * Math.cos(b), nh * Math.sin(B), ny, nh * Math.cos(B), L * (i + 1) / seg, y1 - y0, S), this.vert(x + r1 * Math.sin(a), y1, z + r1 * Math.cos(a), nh * Math.sin(A), ny, nh * Math.cos(A), L * i / seg, y1 - y0, S)];
      this.tri(q[0], q[1], q[2], S); if (r1 > 1e-3) this.tri(q[0], q[2], q[3], S);
    }
    const ring = (r) => Array.from({ length: seg }, (_, i) => [x + r * Math.sin(TAU * i / seg), z + r * Math.cos(TAU * i / seg)]);
    if (cap && r1 > 1e-3) this.deck(ring(r1), [], y1, S);
    if (base) this.deck(ring(r0), [], y0, S, true);
    if (grind) this.edge(ring(r1).map((p) => [p[0], y1, p[1]]), { kind: 'ledge', closed: true });
  }
  /** Round bar through 3D points. */
  tube(pts, r, style, { seg = 6, closed = false, caps = true } = {}) {
    const F = pathFrames(pts, closed), n = F.length, rows = [];
    let S = this._s(style), u = 0; if (r < 0.07 && S.detail === undefined) { let l = 0; for (let i = 1; i < n; i++) l += dist3(F[i].p, F[i - 1].p); if (l < 14) S = { ...S, detail: true }; }      // too thin to see from afar; long wires stay
    for (let i = 0; i < (closed ? n + 1 : n); i++) {
      const f = F[i % n]; if (i) u += dist3(F[i % n].p, F[(i - 1) % n].p);
      rows.push(Array.from({ length: seg + 1 }, (_, k) => { const a = TAU * k / seg, c = Math.cos(a), s = Math.sin(a), nx = f.l[0] * c + f.u[0] * s, ny = f.l[1] * c + f.u[1] * s, nz = f.l[2] * c + f.u[2] * s; return this.vert(f.p[0] + nx * r, f.p[1] + ny * r, f.p[2] + nz * r, nx, ny, nz, TAU * r * k / seg, u, S); }));
    }
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { this.tri(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], S); this.tri(rows[i][k], rows[i + 1][k + 1], rows[i + 1][k], S); }
    if (caps && !closed) for (const e of [0, n - 1]) { const f = F[e], d = e ? 1 : -1, c = this.vert(...f.p, f.t[0] * d, f.t[1] * d, f.t[2] * d, 0, 0, S), ring = Array.from({ length: seg }, (_, k) => { const a = TAU * k / seg, co = Math.cos(a) * r, si = Math.sin(a) * r; return this.vert(f.p[0] + f.l[0] * co + f.u[0] * si, f.p[1] + f.l[1] * co + f.u[1] * si, f.p[2] + f.l[2] * co + f.u[2] * si, f.t[0] * d, f.t[1] * d, f.t[2] * d, 0, 0, S); }); for (let k = 0; k < seg; k++) this.tri(c, ring[k], ring[(k + 1) % seg], S); }
  }
  /**
   * Sweep a cross-section along frames() output. profile: [[a, b], ...] = metres to the rider's left (+) and up.
   * List the profile from left to right and the surface faces up; flip: true faces it down.
   * smooth: share normals along the profile (true for transitions, false for boxy sections).
   * profile may be a function (s, i) => [[a,b],...] with a constant point count.
   */
  sweep(F, profile, style, { closed = false, smooth = true, flip = false, uvScale = 1, ao } = {}) {
    const S = this._s(style), n = F.length, sg = flip ? -1 : 1, get = typeof profile === 'function' ? profile : () => profile;
    const row = (f, s, i) => {
      const q = get(f.s, i), out = []; let w = 0;
      const nrmAt = (k) => { const a = q[Math.max(0, k - 1)], b = q[Math.min(q.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l * sg, -dx / l * sg]; };
      const segN = (k) => { const a = q[k], b = q[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l * sg, -dx / l * sg]; };
      const put = (k, m) => { const a = q[k][0], b = q[k][1]; return this.vert(f.p[0] + f.l[0] * a + f.u[0] * b, f.p[1] + f.l[1] * a + f.u[1] * b, f.p[2] + f.l[2] * a + f.u[2] * b, f.l[0] * m[0] + f.u[0] * m[1], f.l[1] * m[0] + f.u[1] * m[1], f.l[2] * m[0] + f.u[2] * m[1], w * uvScale, s * uvScale, S, ao ? ao(k, i) : undefined); };
      for (let k = 0; k < q.length; k++) {
        if (k) w += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]);
        if (smooth) out.push(put(k, nrmAt(k))); else { if (k) out.push(put(k, segN(k - 1))); if (k < q.length - 1) out.push(put(k, segN(k))); }
      }
      return out;
    };
    const total = F[n - 1].s + (closed ? dist3(F[0].p, F[n - 1].p) : 0);
    const rows = F.map((f, i) => row(f, f.s, i)); if (closed) rows.push(row(F[0], total, 0));
    for (let i = 0; i < rows.length - 1; i++) { const A = rows[i], B = rows[i + 1]; for (let k = 0; k < A.length - 1; k += smooth ? 1 : 2) { this.tri(A[k], A[k + 1], B[k + 1], S); this.tri(A[k], B[k + 1], B[k], S); } }
  }
  /** Surface of revolution about the local Y axis. profile: [[r, y], ...]; up picks the visible side ('in' towards the axis/up, 'out'). */
  revolve(profile, seg, style, { a0 = 0, a1 = TAU, side = 'in', uv } = {}) {
    const S = this._s(style), n = profile.length, N = [], sg = side === 'in' ? 1 : -1;
    for (let k = 0; k < n; k++) { const p = profile[k]; if (p.length >= 4) { N.push([p[2], p[3]]); continue; } const a = profile[Math.max(0, k - 1)], b = profile[Math.min(n - 1, k + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; N.push([-dy / l * sg, dr / l * sg]); }
    const ids = []; let w = 0;
    for (let k = 0; k < n; k++) { if (k) w += Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]); for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, s = Math.sin(a), c = Math.cos(a), r = profile[k][0]; const t = uv ? uv(a, w, r) : [a * Math.max(r, 1), w]; ids.push(this.vert(r * s, profile[k][1], r * c, N[k][0] * s, N[k][1], N[k][0] * c, t[0], t[1], S)); } }
    const W = seg + 1;
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) { const a = ids[k * W + i], b = ids[k * W + i + 1], c = ids[(k + 1) * W + i + 1], d = ids[(k + 1) * W + i]; this.tri(a, b, c, S); this.tri(a, c, d, S); }
  }

  // ---------------------------------------------------------------- grindables
  /**
   * Register a grindable polyline (local points). kind: 'rail' | 'ledge' | 'coping' | 'curb'.
   * inward: for copings, horizontal [x, z] vector (or one per point) pointing into the rideable ramp. Nothing is drawn.
   */
  edge(pts, { kind = 'rail', closed = false, inward, surf } = {}) {
    const per = inward && Array.isArray(inward[0]);
    this.edges.push({
      kind, closed, surf: surf ?? (kind === 'rail' || kind === 'coping' ? SURF.METAL : SURF.CONCRETE),
      pts: pts.map((p) => this.pt(p[0], p[1], p[2])),
      inward: inward ? pts.map((_, i) => { const m = per ? inward[i] : inward, d = this.dir(m[0], 0, m[1]), l = Math.hypot(d[0], d[2]) || 1; return [d[0] / l, 0, d[2] / l]; }) : null,
    });
  }
  /**
   * Soft steering line for loops, snake runs and long straight drops: gently keeps riders travelling along it on course.
   * r: reach in metres. k: 0-1 strength (0.4 for a snake run you want to carve, 1 for a loop). h: how far above or below the line
   * it still works (the reach, up to 5 m, unless given), so that a guide in a channel leaves the bridge over it alone.
   */
  guide(pts, { r = 3, k = 0.5, h, closed = false } = {}) { this.guides.push({ pts: pts.map((p) => this.pt(p[0], p[1], p[2])), r, k, h, closed }); }
  /** Metal coping: draws the pipe and registers the lip. `inward` as in edge(). */
  coping(pts, inward, { closed = false, r = 0.045, c = PAL.steelCoping, draw = true } = {}) {
    if (draw) this.tube(pts.map((p) => [p[0], p[1] - r * 0.35, p[2]]), r, { c, mat: MAT.METAL, solid: false, detail: true }, { closed, seg: 6 });
    this.edge(pts, { kind: 'coping', closed, inward });
  }
  /**
   * Rail through 3D points given at the height you grind. posts: spacing in metres (0 for none); ground: y of the post feet or (x, z) => y.
   */
  rail(pts, { r = 0.035, c = PAL.steel, posts = 2.5, ground = 0, square = false, closed = false, draw = true } = {}) {
    const st = { c, mat: MAT.METAL, solid: false, detail: true };
    if (draw) {
      if (square) this.sweep(frames(pts, { closed }), [[r, -2 * r], [r, 0], [-r, 0], [-r, -2 * r], [r, -2 * r]], st, { smooth: false, closed });
      else this.tube(pts.map((p) => [p[0], p[1] - r, p[2]]), r, st, { seg: 6, closed });
      if (posts) { let raw = pts; if (closed) raw = [...pts, pts[0]]; const P = resample(raw, posts, false); P.forEach((p) => { const g = typeof ground === 'function' ? ground(p[0], p[2]) : ground; if (p[1] - g > 0.08) this.cyl(p[0], g, p[2], r * 0.8, p[1] - r, r * 0.8, 6, st, { cap: false }); }); }
    }
    this.edge(pts, { kind: 'rail', closed });
  }
  /** Ledge or manual pad centred on x, starting at z = 0 and running len along +Z. grind: which long/short edges. */
  ledge({ w = 0.6, h = 0.45, len = 4, grind = 'xX', style, trim = PAL.steelCoping } = {}) {
    this.box(-w / 2, 0, 0, w / 2, h, len, style, { grind });
    if (trim) for (const x of [grind.includes('x') ? -w / 2 : null, grind.includes('X') ? w / 2 : null]) if (x !== null) this.box(x - 0.012, h - 0.05, 0, x + 0.012, h + 0.004, len, { c: trim, mat: MAT.METAL, solid: false, detail: true });
  }

  // ---------------------------------------------------------------- ramps (rider approaches along +Z from the origin)
  /** Straight incline from z = 0 up to height h over len, with a flat top of `deck` metres and closed sides. */
  bank({ w = 4, len = 3, h = 1, deck = 0, back = true, sides = true, style, sideStyle, grind = false } = {}) {
    const x = w / 2, S = this._s(style), Q = { ...S, ...(sideStyle || {}) };
    this.quad([-x, 0, 0], [-x, h, len], [x, h, len], [x, 0, 0], S, { uv: [[0, 0], [0, Math.hypot(h, len)], [w, Math.hypot(h, len)], [w, 0]] });
    if (deck) this.quad([-x, h, len], [-x, h, len + deck], [x, h, len + deck], [x, h, len], S);
    if (sides) for (const s of [-1, 1]) { const P = [[s * x, 0, 0], [s * x, 0, len + deck], [s * x, h, len + deck], [s * x, h, len]]; this.poly(s > 0 ? P.slice().reverse() : P, Q, { ao: s > 0 ? [1, 1, 0.65, 0.65] : [0.65, 0.65, 1, 1] }); }
    if (back) this.quad([-x, 0, len + deck], [x, 0, len + deck], [x, h, len + deck], [-x, h, len + deck], Q, { ao: [0.6, 0.6, 1, 1] });
    if (grind) this.edge([[-x, h, len], [x, h, len]], { kind: 'ledge' });
  }
  /** Launch ramp with a curved face leaving at `angle` degrees and height h. Solid, with a vertical back. */
  kicker({ w = 3, h = 1, angle = 28, style, sideStyle, back = true, sides = true } = {}) {
    const S = this._s(style), Q = { ...S, ...(sideStyle || {}) }, a = angle * DEG, R = h / (1 - Math.cos(a)), n = Math.max(3, arcSteps(R, a)), x = w / 2;
    const at = (t) => [R * Math.sin(a * t), R * (1 - Math.cos(a * t)), -Math.sin(a * t), Math.cos(a * t)];
    this.grid(1, n, (u, v) => { const p = at(v); return [lerp(-x, x, u), p[1], p[0], 0, p[3], p[2]]; }, S, { uv: (u, v) => [u * w, v * a * R] });
    if (sides) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), P = [[s * x, 0, p[0]], [s * x, 0, q[0]], [s * x, q[1], q[0]], [s * x, p[1], p[0]]]; this.poly(s > 0 ? P.slice().reverse() : P, Q); }
    const e = at(1);
    if (back) this.quad([-x, 0, e[0]], [x, 0, e[0]], [x, h, e[0]], [-x, h, e[0]], Q, { ao: [0.6, 0.6, 1, 1] });
    return { len: e[0], h, R };
  }
  /**
   * Straight quarter pipe: foot at z = 0, lip at z = run (returned) and height h. R > h gives a mellow lip, R <= h goes vertical.
   * deck: platform depth behind the lip. sides/back close the solid. x0/x1 override the width range.
   */
  quarter({ w = 6, R = 2.4, h = 1.8, deck = 1.4, coping = true, sides = true, back = true, style, sideStyle, deckStyle, x0 = -w / 2, x1 = w / 2 } = {}) {
    const S = this._s(style), Q = { ...S, ...(sideStyle || { c: shade(S.c, 0.8) }) }, P = transition(R, h), L = P[P.length - 1].d, W = x1 - x0;
    let arc = 0; const len = P.map((p, i) => (i ? (arc += Math.hypot(p.d - P[i - 1].d, p.y - P[i - 1].y)) : 0));
    const n = P.length - 1, nu = Math.max(1, Math.round(W / 8));
    this.grid(nu, n, (u, v) => { const p = P[Math.round(v * n)]; return [lerp(x0, x1, u), p.y, p.d, 0, p.ny, p.nd]; }, S, { uv: (u, v) => [u * W, len[Math.round(v * n)]] });
    if (deck) this.quad([x0, h, L], [x0, h, L + deck], [x1, h, L + deck], [x1, h, L], { ...S, ...(deckStyle || {}) });
    if (sides) for (const x of [x0, x1]) for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1]; if (q.d - p.d < 1e-5) continue; const G = [[x, 0, p.d], [x, 0, q.d], [x, q.y, q.d], [x, p.y, p.d]]; this.poly(x === x1 ? G.slice().reverse() : G, Q); }
    if (sides && deck) for (const x of [x0, x1]) { const G = [[x, 0, L], [x, 0, L + deck], [x, h, L + deck], [x, h, L]]; this.poly(x === x1 ? G.slice().reverse() : G, Q); }
    if (back) this.quad([x0, 0, L + deck], [x1, 0, L + deck], [x1, h, L + deck], [x0, h, L + deck], Q, { ao: [0.6, 0.6, 1, 1] });
    if (coping) this.coping([[x0, h, L], [x1, h, L]], [0, -1]);
    return { run: L, depth: L + deck, h };
  }
  /** Two quarters facing each other across `flat` metres. Origin is the middle of the flat; ramps rise towards +Z and -Z. */
  half({ w = 10, R = 3, h = 2.6, flat = 5, deck = 1.6, style, deckStyle, sideStyle, coping = true } = {}) {
    this.quad([-w / 2, 0, flat / 2], [w / 2, 0, flat / 2], [w / 2, 0, -flat / 2], [-w / 2, 0, -flat / 2], style);
    for (const y of [0, 180]) { this.at(0, 0, y ? -flat / 2 : flat / 2, y, () => this.quarter({ w, R, h, deck, style, deckStyle, sideStyle, coping })); }
  }
  /** Back-to-back quarters sharing one lip. Foot at z = 0. */
  spine({ w = 6, R = 2.4, h = 1.8, style, sideStyle } = {}) {
    const run = transition(R, h).at(-1).d;
    this.quarter({ w, R, h, deck: 0, back: false, coping: false, style, sideStyle });
    this.at(0, 0, 2 * run, 180, () => this.quarter({ w, R, h, deck: 0, back: false, coping: false, style, sideStyle }));
    this.coping([[-w / 2, h, run], [w / 2, h, run]], [0, -1]);
    return { depth: 2 * run };
  }
  /**
   * Full vertical loop-the-loop. Rider enters along +Z at z = 0 near x = 0 and leaves along +Z shifted by `drift` to the left (+X).
   * Needs about 5.1 * sqrt(R) * 2 m/s at the bottom (R 4: 17 m/s, R 6: 21 m/s). Includes the steering guide.
   */
  loop({ R = 4, w = 3.4, drift = 3.6, style, shellStyle, shell = 0.22 } = {}) {
    const n = Math.max(48, arcSteps(R, TAU)), S = this._s(style), xAt = (v) => drift * (v - Math.sin(TAU * v) / TAU * 0.6), f = (off) => (u, v) => { const a = v * TAU, r = R + off, sg = off ? -1 : 1; return [xAt(v) + w * (u - 0.5), R - r * Math.cos(a), r * Math.sin(a), 0, Math.cos(a) * sg, -Math.sin(a) * sg]; };
    const uv = (u, v) => [u * w, v * TAU * R]; this.grid(2, n, f(0), S, { uv });
    if (shell) { const Q = { ...S, surf: SURF.NORIDE, c: shade(S.c, 0.75), ...(shellStyle || {}) }; this.grid(1, n, f(shell), Q, { uv });
      for (const s of [0, 1]) for (let i = 0; i < n; i++) { const g = f(0), h = f(shell), a = g(s, i / n), b = g(s, (i + 1) / n), c = h(s, (i + 1) / n), d = h(s, i / n), P = [a, b, c, d].map((q) => q.slice(0, 3)), nx = s ? 1 : -1, ids = P.map((q, k) => this.vert(q[0], q[1], q[2], nx, 0, 0, k & 1, k >> 1, Q)); this.tri(ids[0], ids[1], ids[2], Q); this.tri(ids[0], ids[2], ids[3], Q); } }
    const line = Array.from({ length: n + 1 }, (_, i) => { const v = i / n, a = v * TAU; return [xAt(v), R - R * Math.cos(a), R * Math.sin(a)]; });
    this.guide([[0, 0, -8], ...line, [drift, 0, 8]], { r: 2.6, k: 1 });
    return { top: 2 * R, exitX: drift };
  }
  /** Rounded-hip pyramid / funbox: up, flat top, down along Z with banked X sides. Origin at the foot of the up ramp. */
  funbox({ w = 4, h = 0.9, up = 2.6, top = 3, down = 2.6, side = 0, style, rail = false, ledge = false } = {}) {
    const S = this._s(style), x = w / 2, X = x + side, Z = up + top + down;
    const A = [[-X, 0, 0], [X, 0, 0], [X, 0, Z], [-X, 0, Z]], B = [[-x, h, up], [x, h, up], [x, h, up + top], [-x, h, up + top]];
    if (side) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[j], A[i], B[i], B[j], S); }
    else { this.quad([-x, 0, 0], [-x, h, up], [x, h, up], [x, 0, 0], S); this.quad([x, 0, Z], [x, h, up + top], [-x, h, up + top], [-x, 0, Z], S); for (const s of [-1, 1]) { const P = [[s * x, 0, 0], [s * x, 0, Z], [s * x, h, up + top], [s * x, h, up]]; this.poly(s > 0 ? P.slice().reverse() : P, { ...S, c: shade(S.c, 0.85) }); } }
    this.quad(B[3], B[2], B[1], B[0], S);
    if (rail) this.rail([[0, h * 0.5 + 0.35, up * 0.5], [0, h + 0.35, up], [0, h + 0.35, up + top], [0, h * 0.5 + 0.35, Z - down * 0.5]], { ground: (px, pz) => 0, posts: 0 });
    if (ledge) this.at(0, h, up - 0.2, 0, () => this.ledge({ w: 0.7, h: 0.4, len: top + 0.4, style: { c: shade(S.c, 1.15) } }));
    return { depth: Z };
  }
  /**
   * Solid made from a side profile extruded across X. top: [[z, y], ...] or [[z, y, nz, ny], ...] from front to back
   * (as returned by track().pts). base: ground y under it, number or (z) => y. smooth: share normals along the profile
   * when none are given. grind: register top edges, any of 'x' 'X'. lips: also register the last / first cross edge as 'ledge'.
   */
  profile(x0, x1, top, { base = 0, smooth = false, style, sideStyle, sides = true, ends = true, grind = '', nu = 0 } = {}) {
    const S = this._s(style), Q = { ...S, ...(sideStyle || { c: shade(S.c, 0.82) }) }, B = typeof base === 'function' ? base : () => base, n = top.length - 1, W = x1 - x0;
    const seg = (i) => { const a = top[i], b = top[i + 1], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l, l]; };
    const k = nu || Math.max(1, Math.round(W / 12)); let w = 0;
    for (let i = 0; i < n; i++) {
      const [nz, ny, l] = seg(i), given = top[i].length >= 4 && top[i + 1].length >= 4; if (l < 1e-6) continue;
      let na = [nz, ny], nb = na;
      if (given) { na = [top[i][2], top[i][3]]; nb = [top[i + 1][2], top[i + 1][3]]; } else if (smooth) { const av = (j) => { const p = seg(Math.max(0, j - 1)), q = seg(Math.min(n - 1, j)), m = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1; return [(p[0] + q[0]) / m, (p[1] + q[1]) / m]; }; na = av(i); nb = av(i + 1); }
      const A = [], C = [];
      for (let j = 0; j <= k; j++) { const x = lerp(x0, x1, j / k); A.push(this.vert(x, top[i][1], top[i][0], 0, na[1], na[0], j / k * W, w, S)); C.push(this.vert(x, top[i + 1][1], top[i + 1][0], 0, nb[1], nb[0], j / k * W, w + l, S)); }
      for (let j = 0; j < k; j++) { this.tri(A[j], A[j + 1], C[j + 1], S); this.tri(A[j], C[j + 1], C[j], S); }
      w += l;
      if (sides) for (const x of [x0, x1]) { const s = x === x1 ? 1 : -1, a = top[i], b = top[i + 1], ga = B(a[0]), gb = B(b[0]); if (a[1] - ga < 1e-3 && b[1] - gb < 1e-3) continue; const v = (z, y, o) => this.vert(x, y, z, s, 0, 0, z, y, Q, Q.ao * o), q = [v(a[0], ga, 0.65), v(b[0], gb, 0.65), v(b[0], b[1], 1), v(a[0], a[1], 1)]; this.tri(q[0], q[1], q[2], Q); this.tri(q[0], q[2], q[3], Q); }
    }
    if (ends) for (const [i, s] of [[0, -1], [n, 1]]) { const [z, y] = top[i], g = B(z); if (y - g > 1e-3) { const v = (x, yy, o) => this.vert(x, yy, z, 0, 0, s, x, yy, Q, Q.ao * o), q = [v(x0, g, 0.65), v(x1, g, 0.65), v(x1, y, 1), v(x0, y, 1)]; this.tri(q[0], q[1], q[2], Q); this.tri(q[0], q[2], q[3], Q); } }
    for (const ch of grind) this.edge(top.map((p) => [ch === 'x' ? x0 : x1, p[1], p[0]]), { kind: 'ledge' });
  }
  /**
   * Stairs going DOWN along +Z: top landing edge at z = 0, y = n * rise; bottom at z = n * run, y = 0.
   * You ride an invisible slope with SURF.STAIRS (rattles, slows). rails: x positions of handrails. hubba: sloped ledges on both sides.
   */
  stairs({ w = 5, n = 6, rise = 0.17, run = 0.32, rails = [], hubba = false, style, hubbaStyle, hubbaW = 0.5, hubbaH = 0.35, railH = 0.62, sides = true } = {}) {
    const S = this._s(style), H = n * rise, L = n * run, x = w / 2, V = { ...S, solid: false };
    for (let i = 0; i < n; i++) {
      const y1 = H - (i + 1) * rise, z = i * run;
      this.quad([-x, y1, z], [x, y1, z], [x, y1 + rise, z], [-x, y1 + rise, z], { ...V, c: shade(S.c, 0.84) });
      if (i < n - 1) this.quad([-x, y1, z + run], [x, y1, z + run], [x, y1, z], [-x, y1, z], V);
    }
    this.quad([-x, 0, L], [x, 0, L], [x, H, 0], [-x, H, 0], { ...S, vis: false, surf: SURF.STAIRS });
    if (hubba) for (const s of [-1, 1]) {
      const a = Math.min(s * x, s * (x + hubbaW)), b = a + hubbaW, h = hubbaH;
      this.profile(a, b, [[-0.7, H + h], [0, H + h], [L, h], [L + 0.5, h]], { base: (z) => (z < 0 ? H : 0), style: hubbaStyle || style });
      this.edge([[s * x, H + h, -0.7], [s * x, H + h, 0], [s * x, h, L], [s * x, h, L + 0.5]], { kind: 'ledge' });
      this.edge([[s * (x + hubbaW), H + h, -0.7], [s * (x + hubbaW), H + h, 0], [s * (x + hubbaW), h, L], [s * (x + hubbaW), h, L + 0.5]], { kind: 'ledge' });
    }
    if (sides && !hubba) for (const s of [-1, 1]) { const G = [[s * x, 0, 0], [s * x, 0, L], [s * x, H, 0]]; this.poly(s < 0 ? G : G.reverse(), S); }
    for (const rx of rails) this.rail([[rx, H + railH, -0.5], [rx, H + railH, 0], [rx, railH, L], [rx, railH, L + 0.5]], { ground: (px, pz) => (pz <= 0 ? H : Math.max(0, H - pz / run * rise)), posts: 1.4 });
    return { h: H, len: L };
  }
  /**
   * Bowl or pool of any outline, dug below lipY. outline: [[x,z],...] of the lip, evenly spaced 0.4-0.8 m, any direction
   * (use circle(), roundRect() or traceField()). R transition radius, depth from lip to floor.
   * Corners tighter than the transition pinch into a crease, narrow necks into a saddle; both ride fine.
   * Draws walls, floor and coping. Does NOT draw the surrounding deck: pass the same outline as a hole to deck().
   * floor: style of the bottom. tile: style of the top 0.3 m. bump: (x, z) => extra floor height (>= 0), fades to 0 at the lip.
   */
  bowl({ outline, R = 2.6, depth = 2.2, lipY = 0, style, floor, tile, coping = true, copingStyle, bump } = {}) {
    const S = this._s(style), O = ccw(outline), n = O.length, T = transition(R, depth).slice().reverse(), L = T[0].d, field = insetField(O);
    const m0 = O.map((p, i) => { const a = O[(i - 1 + n) % n], b = O[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; });   // inward normals
    const slopeAt = (inset) => { const h = Math.max(0, L - inset), a = Math.asin(clamp(h / R, 0, 1)); return { y: R * (1 - Math.cos(a)), nd: Math.sin(a), ny: Math.cos(a) }; };
    const grad = (x, z) => { const e = 0.12; return [(field(x + e, z) - field(x - e, z)) / (2 * e), (field(x, z + e) - field(x, z - e)) / (2 * e)]; };
    // One vertex column per outline point; each ring moves it inward to the wanted inset, sliding along creases when sides meet.
    const cols = O.map((p, i) => {
      const out = []; let x = p[0], z = p[1], m = m0[i], inset = 0;
      for (const t of T) {
        const want = L - t.d;
        if (want > inset + 1e-6) {
          const step = want - inset, qx = x + m[0] * step, qz = z + m[1] * step;
          if (field(qx, qz) > want - 0.015) { x = qx; z = qz; }
          else for (let it = 0; it < 6; it++) { const d = field(x, z), g = grad(x, z), gg = g[0] * g[0] + g[1] * g[1]; if (gg < 0.03 || Math.abs(want - d) < 5e-3) break; const k = clamp((want - d) / gg, -0.4, 0.4); x += g[0] * k; z += g[1] * k; const l = Math.sqrt(gg); m = [g[0] / l, g[1] / l]; }
          inset = want;
        }
        const real = Math.min(want, field(x, z) + 0.016), s = want - real > 0.03 ? slopeAt(real) : { y: t.y, nd: -t.nd, ny: t.ny };
        out.push([x, s.y, z, m[0] * s.nd, s.ny, m[1] * s.nd]);
      }
      return out;
    });
    const per = [0]; for (let i = 1; i <= n; i++) per.push(per[i - 1] + Math.hypot(O[i % n][0] - O[i - 1][0], O[i % n][1] - O[i - 1][1]));
    const base = lipY - depth, lift = (x, z, y) => (bump ? bump(x, z) * (1 - y / depth) : 0);
    let walk = 0;
    for (let k = 0; k < T.length - 1; k++) {
      const next = walk + Math.hypot(T[k + 1].d - T[k].d, T[k + 1].y - T[k].y), st = tile && walk < 0.3 ? { ...S, ...tile } : S;
      const row = (q, w) => { const ids = []; for (let i = 0; i <= n; i++) { const c = cols[i % n][q]; ids.push(this.vert(c[0], base + c[1] + lift(c[0], c[2], c[1]), c[2], c[3], c[4], c[5], per[i], w, st)); } return ids; };
      const A = row(k, walk), B = row(k + 1, next);
      for (let i = 0; i < n; i++) { this.tri(A[i], A[i + 1], B[i + 1], st); this.tri(A[i], B[i + 1], B[i], st); }
      walk = next;
    }
    const last = cols.map((c) => c[T.length - 1]), F = floor ? { ...S, ...floor } : S;
    if (bump) {
      const c = last.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[2] / n], [0, 0]), rad = Math.max(...last.map((p) => Math.hypot(p[0] - c[0], p[2] - c[1]))), nr = Math.max(2, Math.ceil(rad / 0.8));
      const f = (x, z) => base + bump(x, z);
      this.grid(n, nr, (u, v) => { const p = last[Math.round(u * n) % n], x = lerp(p[0], c[0], v), z = lerp(p[2], c[1], v), e = 0.05; const dx = (f(x + e, z) - f(x - e, z)) / (2 * e), dz = (f(x, z + e) - f(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [x, f(x, z), z, -dx / l, 1 / l, -dz / l]; }, F);
    } else {
      const ring = []; for (const p of last) { const q = ring[ring.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.02) ring.push(p); }
      if (ring.length > 3) { const ids = ring.map((p) => this.vert(p[0], base + p[1], p[2], 0, 1, 0, p[0], p[2], F)); for (const t of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(p[0], p[2])), [])) this.tri(ids[t[0]], ids[t[1]], ids[t[2]], F); }
    }
    if (coping) this.coping(O.map((p) => [p[0], lipY, p[1]]), m0, { closed: true, ...(copingStyle || {}) });
    return { floorRing: last.map((p) => [p[0], p[2]]), inward: m0 };
  }
  /**
   * Half-pipe style channel along frames(): flat floor `w` wide with transitions R / h on both sides, lips, decks and outer walls.
   * The path is the middle of the FLOOR. w, h may be numbers or (s) => metres. deck: width of the rims, 0 for none.
   * skirt: how far outer walls reach below the lip, number or (s) => metres. guide: strength of the built-in steering line.
   */
  channel(F, { w = 4, R = 3, h = 2.2, deck = 0.8, skirt = 0, coping = true, style, deckStyle, wallStyle, closed = false, guide = 0.45 } = {}) {
    const fw = typeof w === 'function' ? w : () => w, fh = typeof h === 'function' ? h : () => h, fs = typeof skirt === 'function' ? skirt : () => skirt;
    const hs = F.map((f) => fh(f.s)), k = transition(R, Math.max(...hs)).length - 1;
    const side = (s) => { const H = fh(s), th = H >= R ? Math.PI / 2 : Math.acos(1 - H / R), W = fw(s) / 2; return Array.from({ length: k + 1 }, (_, i) => { const a = th * i / k; return [W + R * Math.sin(a), R * (1 - Math.cos(a)) + (i === k ? Math.max(0, H - R) : 0)]; }); };
    this.sweep(F, (s) => { const q = side(s); return [...q.slice().reverse(), ...q.map((p) => [-p[0], p[1]])]; }, style, { closed });
    if (guide) this.guide(F.filter((_, i) => i % 3 === 0 || i === F.length - 1).map((f) => f.p), { r: Math.max(...F.map((f) => fw(f.s))) / 2 + R, k: guide, closed });
    for (const sg of [1, -1]) {
      const lip = (f) => { const q = side(f.s)[k]; return [q[0] * sg, q[1]]; };
      if (deck) this.sweep(F, (s) => { const q = side(s)[k], a = [q[0] * sg, q[1]], b = [(q[0] + deck) * sg, q[1]]; return sg > 0 ? [b, a] : [a, b]; }, { ...this._s(style), ...(deckStyle || {}) }, { closed, smooth: false });
      if (F.some((f) => fs(f.s) > 0)) this.sweep(F, (s) => { const q = side(s)[k], x = (q[0] + deck) * sg, a = [x, q[1]], b = [x, q[1] - Math.max(0.01, fs(s))]; return sg > 0 ? [b, a] : [a, b]; }, { ...this._s(style), ...(wallStyle || {}) }, { closed, smooth: false });
      if (coping) this.coping(F.map((f) => { const [a, y] = lip(f); return [0, 1, 2].map((q) => f.p[q] + f.l[q] * a + f.u[q] * y); }), F.map((f) => [-f.l[0] * sg, -f.l[2] * sg]), { closed });
    }
  }
  /** Inside of a pipe along frames(); a0..a1 degrees measured from straight down, e.g. -180..180 full, -90..90 half. */
  pipe(F, R, style, { a0 = -180, a1 = 180, closed = false, coping = false, shell = 0.25, shellStyle } = {}) {
    const n = arcSteps(R, (a1 - a0) * DEG), prof = Array.from({ length: n + 1 }, (_, k) => { const a = lerp(a0, a1, k / n) * DEG; return [-R * Math.sin(a), R - R * Math.cos(a)]; });
    this.sweep(F, prof, style, { closed, smooth: true, flip: false });
    if (shell) { const r = R + shell, P = Array.from({ length: n + 1 }, (_, k) => { const a = lerp(a0, a1, k / n) * DEG; return [-r * Math.sin(a), R - r * Math.cos(a)]; }); this.sweep(F, P, { ...this._s(style), solid: true, surf: SURF.NORIDE, ...(shellStyle || { c: shade(this._s(style).c, 0.7) }) }, { closed, smooth: true, flip: true }); }
    if (coping && a1 - a0 < 359) for (const k of [0, n]) { const sg = k ? 1 : -1; this.coping(F.map((f) => [0, 1, 2].map((q) => f.p[q] + f.l[q] * prof[k][0] + f.u[q] * prof[k][1])), F.map((f) => [f.l[0] * sg, f.l[2] * sg]), { closed }); }
  }

  // ---------------------------------------------------------------- things that are not triangles
  /** Fast-travel spot. yaw in degrees, local. */
  spawn({ id, name, p = [0, 0, 0], yaw = 0, desc = '', icon = '', order = 50, isle }) { this.spawns.push({ id, name, isle, p: this.pt(...p), yaw: this.yaw(yaw), desc, icon, order }); }
  /** Lift pad: rolling onto it carries the skater to `to`. Draws a glowing ring and arrow. */
  lift({ p = [0, 0, 0], r = 1.4, to, yaw = 0, label = 'Lift' }) {
    this.at(p[0], p[1], p[2], 0, () => { this.with({ c: PAL.flagBlue, mat: MAT.GLOW, solid: false }, () => { this.cyl(0, 0.005, 0, r, 0.03, r, 24); this.revolve([[r, 0.03], [r, 2.6]], 24, { aux: 40 }, { side: 'out' }); }); this.with({ c: PAL.white, mat: MAT.GLOW, solid: false }, () => { for (const z of [-0.35, 0.35]) this.poly([[-0.6, 0.05, z + 0.3], [0, 0.05, z - 0.3], [0.6, 0.05, z + 0.3], [0.6, 0.05, z + 0.55], [0, 0.05, z - 0.02], [-0.6, 0.05, z + 0.55]].reverse()); }); });
    this.lifts.push({ p: this.pt(...p), r, to: this.pt(...to), yaw: this.yaw(yaw), label });
  }
  /** A roof somebody can be taken to, or a glider left on. p: middle of its deck; r: how far the deck reaches. */
  pad({ p, r, name }) { this.pads.push({ p: this.pt(...p), r, name }); }
  /** Named gap: leave the ground inside box `a`, land inside box `b`. Boxes are [x0,y0,z0,x1,y1,z1] in local space. */
  gap({ name, pts = 500, a, b }) { this.gaps.push({ name, pts, a: this._aabb(a), b: this._aabb(b) }); }
  /** Named area shown on the HUD when entered. */
  zone({ name, sub = '', box }) { this.zones.push({ name, sub, box: this._aabb(box) }); }
  _aabb(q) { const o = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (const x of [q[0], q[3]]) for (const y of [q[1], q[4]]) for (const z of [q[2], q[5]]) { const w = this.pt(x, y, z); for (let i = 0; i < 3; i++) { o[i] = Math.min(o[i], w[i]); o[i + 3] = Math.max(o[i + 3], w[i]); } } return o; }
  /**
   * Lamp or neon light: a soft halo sprite of radius r metres (after dark, or also by day with day: true) plus a pool of
   * light of radius `pool` on the ground and walls around it at night (0 for none).
   */
  glow({ p, c = PAL.stuccoButter, r = 1.5, day = false, pool = r * 6 }) { this.glows.push({ p: this.pt(...p), c, r, day, pool }); }
  /**
   * Flat sign w x h metres, centred on x, standing on y = 0 and facing -Z (towards an approaching rider). Text is drawn into an atlas later.
   * style: { bg, fg, border, font: 'block' | 'sans' | 'script' | 'stencil', art, neon, round }. Newlines allowed.
   * res: 0.25-1 shrinks its patch of the shared atlas; use about 0.4 for signs nobody rides close to.
   */
  sign({ text = '', w = 4, h = 1, style = {}, back = true, both = false, glow = false, solid = false, res = 1 } = {}) {
    const px = signSlot(this, w, h, res), S = { ...this.S, c: 0xffffff, mat: MAT.SIGN, surf: SURF.NORIDE, solid, aux: glow || style.neon ? 255 : 0 };
    this.signs.push({ text, w, h, style, px });
    const [u0, v0, u1, v1] = [px[0] / ATLAS, px[1] / ATLAS, (px[0] + px[2]) / ATLAS, (px[1] + px[3]) / ATLAS];
    this.quad([w / 2, 0, 0], [-w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0], S, { uv: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]] });
    if (both) this.quad([-w / 2, 0, 0.02], [w / 2, 0, 0.02], [w / 2, h, 0.02], [-w / 2, h, 0.02], S, { uv: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]] });
    else if (back) this.quad([-w / 2, 0, 0.02], [w / 2, 0, 0.02], [w / 2, h, 0.02], [-w / 2, h, 0.02], { ...S, mat: MAT.PLAIN, c: PAL.concreteDark, aux: 0 });
  }

  // ---------------------------------------------------------------- output
  get triCount() { return this.surf.n; }
  get vertCount() { return this.pos.n / 3; }
  /** Collision arrays for CollisionWorld.setGeometry(). */
  collision() {
    const idx = this.idx.view(), surf = this.surf.view(); let n = 0;
    for (let i = 0; i < surf.length; i++) if (surf[i] !== 255) n++;
    const I = new Uint32Array(n * 3), F = new Uint8Array(n); let k = 0;
    for (let i = 0; i < surf.length; i++) if (surf[i] !== 255) { I[k * 3] = idx[i * 3]; I[k * 3 + 1] = idx[i * 3 + 1]; I[k * 3 + 2] = idx[i * 3 + 2]; F[k++] = surf[i]; }
    return { pos: this.pos.view(), nrm: this.nrm.view(), idx: I, surf: F };
  }
  /**
   * Split visible triangles into square chunks for culling.
   * Returns [{ pos Float32 xyz, nrm Int8 xyzw, col Uint8 rgba, uv Float32 uv, mat Uint8 x4, idx, min, max, detail }].
   */
  chunks(size = 96, small = 64) {
    const idx = this.idx.view(), vis = this.vis.view(), P = this.pos.a, N = this.nrm.a, U = this.uv.a, C = this.col.a, M = this.mt.a, groups = new Map();
    for (let i = 0; i < vis.length; i++) { if (!vis[i]) continue; const a = idx[i * 3] * 3, b = idx[i * 3 + 1] * 3, c = idx[i * 3 + 2] * 3; const x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, D = vis[i] === 2, far = x * x + z * z > 900 * 900, q = far ? (D ? 144 : 288) : D ? small : size, key = (far ? 4e7 : 0) + (Math.floor(x / q) * 1000 + Math.floor(z / q)) * 2 + (D ? 1 : 0); let g = groups.get(key); if (!g) { groups.set(key, g = []); g.detail = D; } g.push(i); }
    const remap = new Int32Array(this.vertCount).fill(-1), out = [];
    for (const g of groups.values()) {
      const used = [], ix = new Uint32Array(g.length * 3); let k = 0;
      for (const t of g) for (let q = 0; q < 3; q++) { const v = idx[t * 3 + q]; if (remap[v] < 0) { remap[v] = used.length; used.push(v); } ix[k++] = remap[v]; }
      const n = used.length, pos = new Float32Array(n * 3), nrm = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = new Float32Array(n * 2), mat = new Uint8Array(n * 4), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      used.forEach((v, i) => { for (let q = 0; q < 3; q++) { const w = P[v * 3 + q]; pos[i * 3 + q] = w; if (w < mn[q]) mn[q] = w; if (w > mx[q]) mx[q] = w; nrm[i * 4 + q] = Math.round(clamp(N[v * 3 + q], -1, 1) * 127); } for (let q = 0; q < 4; q++) { col[i * 4 + q] = C[v * 4 + q]; mat[i * 4 + q] = M[v * 4 + q]; } uv[i * 2] = U[v * 2]; uv[i * 2 + 1] = U[v * 2 + 1]; remap[v] = -1; });
      out.push({ pos, nrm, col, uv, mat, idx: n < 65536 ? new Uint16Array(ix) : ix, min: mn, max: mx, detail: g.detail });
    }
    return out;
  }
}

export const ATLAS = 2048;
/** Shelf allocator for sign textures: deterministic and DOM-free, so world building also runs in Node. */
function signSlot(b, w, h, res = 1) {
  const A = b._atlas || (b._atlas = { x: 0, y: 0, row: 0 });
  const scale = res * Math.min(256 / Math.max(h, w / 4), 96 / Math.min(h, w) * 1.4, 512 / w, 384 / h);
  const pw = Math.max(16, Math.min(512, Math.round(w * scale))), ph = Math.max(16, Math.min(384, Math.round(h * scale)));
  if (A.x + pw + 2 > ATLAS) { A.x = 0; A.y += A.row + 2; A.row = 0; }
  if (A.y + ph + 2 > ATLAS) { A.full = true; return [0, 0, 16, 16]; }
  const r = [A.x + 1, A.y + 1, pw, ph]; A.x += pw + 2; A.row = Math.max(A.row, ph); return r;
}

/** Multiply a colour's brightness. */
export const shade = (c, k) => { const f = (v) => clamp(Math.round(v * k), 0, 255); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); };
export const mixCol = (a, b, t) => { const f = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)); return (f(16) << 16) | (f(8) << 8) | f(0); };

/** Outline helpers: arrays of [x, z]. */
export const circle = (r, n = Math.max(12, Math.round(TAU * r / 0.6)), cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n; return [cx + r * Math.sin(a), cz + r * Math.cos(a)]; });
export const roundRect = (w, d, r, step = 0.6, cx = 0, cz = 0) => {
  const raw = [], q = [[w / 2 - r, d / 2 - r, 0], [-(w / 2 - r), d / 2 - r, 1], [-(w / 2 - r), -(d / 2 - r), 2], [w / 2 - r, -(d / 2 - r), 3]];
  for (const [x, z, k] of q) for (let i = 0; i <= 8; i++) { const a = (k + i / 8) * Math.PI / 2; raw.push([cx + x + r * Math.cos(a), cz + z + r * Math.sin(a), 0]); }
  raw.push(raw[0].slice()); return resample(raw, step, true).map((p) => [p[0], p[1]]);
};
/** Outline of the zero level of field(x, z) (negative inside), traced from marching squares and evened out. Returns the longest loop. */
export function traceField(field, [x0, z0, x1, z1], step = 0.6) {
  const h = Math.min(0.5, step), nx = Math.ceil((x1 - x0) / h), nz = Math.ceil((z1 - z0) / h), V = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) V.push(field(x0 + i * h, z0 + j * h) || 1e-9);
  const at = (i, j) => V[j * (nx + 1) + i], next = new Map(), key = (p) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
  const cut = (i, j, k, l) => { const a = at(i, j), b = at(k, l), t = a / (a - b); return [x0 + h * (i + (k - i) * t), z0 + h * (j + (l - j) * t)]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], s = c.map(([p, q]) => at(p, q) < 0), P = [];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; if (s[e] !== s[f]) P.push({ p: cut(...c[e], ...c[f]), out: s[e] }); }
    for (let k = 0; k < P.length; k++) if (P[k].out) { const q = P[(k + 1) % P.length]; next.set(key(P[k].p), [P[k].p, q.p]); }
  }
  let best = [];
  while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { const [p, q] = next.get(k); next.delete(k); loop.push([p[0], p[1], 0]); k = key(q); } if (loop.length > best.length) best = loop; }
  if (best.length < 3) return []; best.push(best[0].slice());
  return resample(best, step, true).map((p) => [p[0], p[1]]);
}
/** Smooth union of signed distances, for blobby bowls. */
export const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };

// ---------------------------------------------------------------- internals
const mul3 = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
const planar = (p, a, n) => {
  if (Math.abs(n[1]) > 0.7) return [p[0], p[2]];
  const l = Math.hypot(n[0], n[2]) || 1, tx = n[2] / l, tz = -n[0] / l; return [(p[0] - a[0]) * tx + (p[2] - a[2]) * tz, p[1]];
};
/** Orient an [x,z] outline counter-clockwise seen from above (the order whose walls face outward). */
export const ccw = (o) => { let a = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? o.slice().reverse() : o; };
function pathFrames(pts, closed) { return frames(pts, { closed }).map((f) => Math.abs(f.t[1]) > 0.999 ? { ...f, l: [1, 0, 0], u: [0, 0, f.t[1] > 0 ? 1 : -1] } : f); }
/** Distance to the nearest outline segment. */
function insetField(O) {
  const n = O.length;
  return (x, z) => { let d = Infinity; for (let i = 0; i < n; i++) { const a = O[i], b = O[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), q = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (q < d) d = q; } return d; };
}
