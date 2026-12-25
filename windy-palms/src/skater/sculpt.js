// A small sculpting kit: smooth lofts that melt into each other, painted in crisp bands and weighted to a skeleton.
// Everything is plain arrays, so it runs in Node as well.

const { hypot, abs, sign, cos, sin, min, max, PI } = Math;
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
};
export const vec = V;
export const mixHex = (a, b, t) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * t) << s; return o; };

/** Fabric ids read by the skater shader. */
export const FAB = { SKIN: 0, CLOTH: 1, RIB: 2, DENIM: 3, RUBBER: 4, METAL: 5, HAIR: 6, NYLON: 7, EYE: 8, FLAT: 9, FOOD: 10, PRINT: 11 };

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export class Sculpt {
  constructor() { this.parts = []; }

  /**
   * Skin a surface over cross-sections.
   * keys: [{ p, rx, rz (front), zb (back, default rz), e (2 = ellipse, higher = boxier), n (rings until the next key), hard (crisp ring), c (style from here on) }]
   * fwd: the section's local front. capA / capB: length of the rounded end. skin(p, k, th): [[bone, weight], ...]. shape(p, th, k): edit a point.
   * paint(k, th): style for a face, or nothing to use the key's (null: no face). k is the fractional key index. shade(x, y, z, hex): recolour a vertex.
   */
  loft({ keys, seg = 16, fwd = [0, 0, 1], sub = 2, capA = 0, capB = 0, skin, shape, paint, shade, twist = 0, ao = true }) {
    const rings = [], n = keys.length, get = (i, f) => { const q = keys[i]; return f === 'zb' ? q.zb ?? q.rz : f === 'e' ? q.e ?? 2.2 : q[f]; };
    for (let i = 0; i < n; i++) {
      const steps = i === n - 1 ? 1 : keys[i].n ?? sub, a = i === 0 || keys[i].hard ? i : i - 1, d = i + 2 >= n || keys[i + 1]?.hard ? min(i + 1, n - 1) : i + 2, b = min(i + 1, n - 1);
      if (keys[i].hard && i > 0) rings.push({ ...this._ring(keys, get, i, i, i, i, 0), k: i - 1e-4, cut: true });
      for (let s = 0; s < steps; s++) rings.push({ ...this._ring(keys, get, a, i, b, d, s / steps), k: i + s / steps });
    }
    const T = rings.map((r, i) => { let a = max(0, i - 1), b = min(rings.length - 1, i + 1); while (a > 0 && hypot(...V.sub(rings[b].p, rings[a].p)) < 0.008) a--; while (b < rings.length - 1 && hypot(...V.sub(rings[b].p, rings[a].p)) < 0.008) b++; return V.unit(V.sub(rings[b].p, rings[a].p)); });
    rings.forEach((r, i) => { r.T = i && V.dot(T[i], rings[i - 1].T) < 0 ? T[i].map((v) => -v) : T[i]; });       // hems fold back on themselves: keep the section the same way round
    const cap = (r, len, s) => (len > 0.03 ? [0.5, 0.82, 1] : [0.72, 1]).map((h) => { const c = Math.sqrt(1 - h * h); return { ...r, p: r.p.map((v, a) => v + r.T[a] * len * h * s), rx: r.rx * c, rz: r.rz * c, zb: r.zb * c, cut: false, k: r.k }; });
    if (capA) rings.unshift(...cap(rings[0], capA, -1).reverse()); if (capB) rings.push(...cap(rings.at(-1), capB, 1));
    for (const r of rings) { r.F = V.unit(V.sub(fwd, r.T.map((v) => v * V.dot(fwd, r.T)))); r.S = V.cross(r.T, r.F); }
    const at = (i, j, o) => {
      const r = rings[i], th = j / seg * PI * 2 + twist, c = cos(th), s = sin(th), q = 2 / r.e, x = sign(c) * abs(c) ** q * r.rx, z = sign(s) * abs(s) ** q * (s > 0 ? r.rz : r.zb);
      for (let a = 0; a < 3; a++) o[a] = r.p[a] + r.S[a] * x + r.F[a] * z; if (shape) shape(o, th, r.k);
    };
    let L = 0; const v = rings.map((r, i) => (L += i ? hypot(...V.sub(r.p, rings[i - 1].p)) + abs(r.rx - rings[i - 1].rx) * 0.5 : 0)), R = rings.reduce((a, r) => a + r.rx + r.rz, 0) / rings.length / 2;
    const style = (i) => { let k = min(n - 1, Math.floor(rings[i].k + 1e-6)); while (k > 0 && !keys[k].c) k--; return keys[k].c; };
    const part = this.grid({ rows: rings.length, seg, at, cuts: rings.map((r) => r.cut), skin: (p, i, j) => skin(p, rings[i].k, j / seg * PI * 2 + twist), paint: (i, j) => (paint && paint(rings[i].k, (j + 0.5) / seg * PI * 2 + twist, j)) || style(i), uv: (i, j) => [j / seg * PI * 2 * R, v[i]], ao, shade });
    part.rings = rings; return part;
  }
  _ring(keys, get, a, b, c, d, t) {
    const f = (k) => max(0, catmull(get(a, k), get(b, k), get(c, k), get(d, k), t));
    return { p: [0, 1, 2].map((i) => catmull(keys[a].p[i], keys[b].p[i], keys[c].p[i], keys[d].p[i], t)), rx: f('rx'), rz: f('rz'), zb: f('zb'), e: f('e') };
  }

  /** Any surface given as rows of points that close on themselves. at(i, j, out). Rows run "up" the surface, columns anticlockwise seen from the end.
   * Open patches turn themselves to look away from the body's axis, or along `face` judged on row `probe`. */
  grid({ rows, seg, at, cuts = [], skin, paint, uv, open = false, ao = true, face, probe, shade }) {
    const cols = seg, P = new Float64Array(rows * cols * 3), N = new Float64Array(rows * cols * 3), o = [0, 0, 0];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { at(i, j, o); P.set(o, (i * cols + j) * 3); }
    const pt = (i, j) => { const q = (i * cols + (open ? min(cols - 1, max(0, j)) : (j + cols) % cols)) * 3; return [P[q], P[q + 1], P[q + 2]]; };
    for (let i = 0; i < rows; i++) {
      let up = i < rows - 1 && !cuts[i] ? i + 1 : i, dn = i > 0 && !cuts[i - 1] ? i - 1 : i; if (up === dn) { up = min(rows - 1, i + 1); dn = max(0, i - 1); }
      const wide = hypot(...V.sub(pt(i, 0), pt(i, Math.floor(cols / 2))));
      for (let j = 0; j < cols; j++) {
        let m;
        if (wide < 1e-5) { const q = dn !== i ? dn : up, s = dn !== i ? 1 : -1; let c = [0, 0, 0]; for (let a = 0; a < cols; a++) { const b = pt(q, a); c = c.map((v, x) => v + b[x] / cols); } m = V.unit(V.sub(pt(i, 0), c)); void s; }
        else m = V.unit(V.cross(V.sub(pt(up, j), pt(dn, j)), V.sub(pt(i, j + 1), pt(i, j - 1))));
        N.set(m, (i * cols + j) * 3);
      }
    }
    const part = { rows, cols, P, N, cuts, skin, paint, uv, open, ao, shade, flip: false, map: null, grow(c, k) { for (let i = 0; i < this.P.length; i++) this.P[i] = c[i % 3] + (this.P[i] - c[i % 3]) * k; if (this.rings) for (const r of this.rings) { r.p = r.p.map((v, a) => c[a] + (v - c[a]) * k); r.rx *= k; r.rz *= k; r.zb *= k; } } }; this.parts.push(part); this._bound(part);
    if (open) { let d = 0; for (let i = (probe ?? 0) * cols; i < (probe != null ? (probe + 1) * cols : rows * cols); i++) { const q = i * 3; d += face ? N[q] * face[0] + N[q + 1] * face[1] + N[q + 2] * face[2] : N[q] * P[q] + N[q + 2] * P[q + 2]; } if (d < 0) { part.flip = true; for (let i = 0; i < N.length; i++) N[i] *= -1; } }
    return part;
  }
  _bound(p) { let c = [0, 0, 0]; const n = p.P.length / 3; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) c[a] += p.P[i * 3 + a] / n; let r = 0; for (let i = 0; i < n; i++) r = max(r, hypot(p.P[i * 3] - c[0], p.P[i * 3 + 1] - c[1], p.P[i * 3 + 2] - c[2])); p.c = c; p.r = r; }

  /** Ellipsoid. r: [across, along, front]; along: its pole axis. */
  ball({ p, r, seg = 10, rows = 6, along = [0, 1, 0], fwd = [0, 0, 1], e = 2, ...rest }) {
    const keys = []; for (let i = 0; i <= rows; i++) { const a = -PI / 2 + PI * i / rows; keys.push({ p: p.map((v, q) => v + along[q] * r[1] * sin(a)), rx: r[0] * cos(a), rz: r[2] * cos(a), e, n: 1, c: rest.c }); }
    keys[0].rx = keys[0].rz = keys[rows].rx = keys[rows].rz = 0; return this.loft({ keys, seg, fwd, sub: 1, ...rest });
  }
  /** Round rope through points. r: number or (t) => number. cap: 1 rounds the start, 2 the end, 3 both. */
  tube({ pts, r, seg = 6, c, sub = 2, flat = 1, cap = 3, ...rest }) {
    const R = typeof r === 'number' ? () => r : r, n = pts.length - 1; return this.loft({ keys: pts.map((p, i) => ({ p, rx: R(i / n), rz: R(i / n) * flat, e: 2, c })), seg, sub, capA: cap & 1 && R(0), capB: cap & 2 && R(1), ...rest });
  }
  /** A copy on the other side of the body, with left and right bones swapped. */
  mirror(p, map) {
    const q = { ...p, P: p.P.slice(), N: p.N.slice(), flip: !p.flip, map }; for (let i = 0; i < q.P.length; i += 3) { q.P[i] *= -1; q.N[i] *= -1; }
    if (p.rings) q.rings = p.rings.map((r) => ({ ...r, p: [-r.p[0], r.p[1], r.p[2]], T: [-r.T[0], r.T[1], r.T[2]], F: [-r.F[0], r.F[1], r.F[2]], S: [-r.S[0], r.S[1], r.S[2]] }));
    q.c = [-p.c[0], p.c[1], p.c[2]]; this.parts.push(q); return q;
  }

  /** Rough signed distance from a point to a loft; the direction away from it lands in `g`. */
  field(part, x, y, z, g) {
    const R = part.rings; let best = 9;
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], b = R[i + 1], ex = b.p[0] - a.p[0], ey = b.p[1] - a.p[1], ez = b.p[2] - a.p[2], l2 = ex * ex + ey * ey + ez * ez; if (l2 < 1e-10) continue;
      const u = ((x - a.p[0]) * ex + (y - a.p[1]) * ey + (z - a.p[2]) * ez) / l2, t = u < 0 ? 0 : u > 1 ? 1 : u, rx = max(1e-3, a.rx + (b.rx - a.rx) * t), qx = x - a.p[0] - ex * t, qy = y - a.p[1] - ey * t, qz = z - a.p[2] - ez * t;
      const S = a.S, F = a.F, T = a.T, lx = qx * S[0] + qy * S[1] + qz * S[2], lz = qx * F[0] + qy * F[1] + qz * F[2], ly = qx * T[0] + qy * T[1] + qz * T[2], rz = max(1e-3, lz > 0 ? a.rz + (b.rz - a.rz) * t : a.zb + (b.zb - a.zb) * t);
      const nx = lx / rx, nz = lz / rz, w = hypot(nx, nz), l = hypot(lx, lz); let d = w > 1e-4 ? l * (1 - 1 / w) : -min(rx, rz); const over = abs(ly) > 1e-4 && (u < 0 || u > 1) ? abs(ly) : 0; if (over) d = d > 0 ? hypot(d, over) : over;
      if (d < best) { best = d; if (g) { const gx = nx / rx, gz = nz / rz, gl = hypot(gx, gz) || 1; for (let q = 0; q < 3; q++) g[q] = (S[q] * gx + F[q] * gz) / gl; } }
    }
    return best;
  }
  /** Melt two lofts together with a fillet of width k. */
  fuse(A, B, k = 0.04) {
    const g = [0, 0, 0], one = (p, q) => { const out = []; for (let i = 0; i < p.P.length; i += 3) { const x = p.P[i], y = p.P[i + 1], z = p.P[i + 2]; if (hypot(x - q.c[0], y - q.c[1], z - q.c[2]) > q.r + k) continue; const d = this.field(q, x, y, z, g); if (d < k) out.push([i, min(1, (k - d) / k), ...g]); } return out; };
    const a = one(A, B), b = one(B, A);
    for (const [p, list] of [[A, a], [B, b]]) for (const [i, h, gx, gy, gz] of list) { const n = V.unit([p.N[i] * (1 - h / 2) + gx * h / 2, p.N[i + 1] * (1 - h / 2) + gy * h / 2, p.N[i + 2] * (1 - h / 2) + gz * h / 2]), m = h * h * k * 0.25; for (let q = 0; q < 3; q++) { p.N[i + q] = n[q]; p.P[i + q] += n[q] * m; } }
  }

  /** Shade of a point from the parts around it, 0-1. */
  _ao(p, x, y, z, nx, ny, nz) {
    let o = 0;
    for (const [h, w] of [[0.03, 0.5], [0.085, 0.5]]) { let d = h; const X = x + nx * h, Y = y + ny * h, Z = z + nz * h; for (const q of this.parts) { if (q === p || !q.rings || !q.ao) continue; if (hypot(X - q.c[0], Y - q.c[1], Z - q.c[2]) - q.r > d) continue; d = min(d, max(0, this.field(q, X, Y, Z))); } o += w * (1 - d / h); }
    return 1 - 0.75 * o;
  }

  /** Bake everything into typed arrays. scale: size of the whole figure. */
  bake(scale = 1) {
    const pos = [], nrm = [], tint = [], uv = [], fab = [], bone = [], wt = [], idx = [];
    for (const p of this.parts) {
      const seen = new Map(), { rows, cols, P, N } = p, put = (i, j, st) => {
        const jj = p.open ? j : j % cols, key = (i * (cols + 1) + j) * 64 + (st.id ??= ids++ % 1e6) * 1e5; let v = seen.get(key); if (v !== undefined) return v; v = pos.length / 3; seen.set(key, v);
        const q = (i * cols + jj) * 3, x = P[q], y = P[q + 1], z = P[q + 2]; pos.push(x * scale, y * scale, z * scale); nrm.push(N[q], N[q + 1], N[q + 2]);
        const c = p.shade ? p.shade(p.map ? -x : x, y, z, st.c) : st.c; tint.push(c >> 16 & 255, c >> 8 & 255, c & 255, Math.round(255 * (p.ao ? this._ao(p, x, y, z, N[q], N[q + 1], N[q + 2]) : 1))); uv.push(...(p.uv ? p.uv(i, j, st) : [x, y])); fab.push(st.m || 0, Math.round((st.f ?? 0.5) * 255), 0, 0);
        const w = p.skin([p.map ? -x : x, y, z], i, jj).filter((a) => a[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); for (let a = 0; a < 4; a++) { bone.push(w[a] ? (p.map ? p.map[w[a][0]] : w[a][0]) : 0); wt.push(w[a] ? w[a][1] / s : 0); }
        return v;
      };
      const pole = (i) => { const a = i * cols * 3, b = (i * cols + Math.floor(cols / 2)) * 3; return hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) < 1e-5; };
      for (let i = 0; i < rows - 1; i++) {
        if (p.cuts[i]) continue; const lo = pole(i), hi = pole(i + 1);
        for (let j = 0; j < cols - (p.open ? 1 : 0); j++) {
          const st = p.paint(i, j); if (!st) continue; const a = put(i, j, st), b = put(i + 1, j, st), c = put(i + 1, j + 1, st), d = put(i, j + 1, st);
          if (!hi) idx.push(...(p.flip ? [a, c, b] : [a, b, c])); if (!lo) idx.push(...(p.flip ? [a, d, c] : [a, c, d]));
        }
      }
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), tint: new Uint8Array(tint), uv: new Float32Array(uv), fab: new Uint8Array(fab), bone: new Uint8Array(bone), wt: new Float32Array(wt), idx: new Uint16Array(idx) };
  }
}
let ids = 1;
