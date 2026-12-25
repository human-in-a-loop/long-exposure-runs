// Small helpers shared by the pieces of the city floor.
import { MAT, SURF, PAL } from '../materials.js';
import { clamp, lerp } from '../../core/math.js';

/** a to b in even steps of about `step` metres. */
export const span = (a, b, step) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
/** Sorted union of breakpoints, near-duplicates dropped. */
export const cuts = (...lists) => lists.flat().sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-3);
/** Even steps that also stop at every given breakpoint inside a..b. */
export const spanCuts = (a, b, step, at = []) => { const k = cuts([a, b], at.filter((v) => v > a && v < b)); return cuts(...k.slice(1).map((v, i) => span(k[i], v, step))); };
/** What is left of [a, b] after removing the [p, q] intervals. */
export const minus = (a, b, holes) => { let out = [[a, b]]; for (const [p, q] of holes) out = out.flatMap(([u, v]) => (q <= u || p >= v ? [[u, v]] : [[u, p], [q, v]].filter(([s, t]) => t - s > 1e-3))); return out; };

/** Flat ground on an irregular grid. y: number or (x, z) => height for gently sloping ground. skip(x0, z0, x1, z1) leaves cells out. color(i, j) optional. */
export function sheet(b, xs, zs, y, style, { skip, color } = {}) {
  const S = b._s(style), H = typeof y === 'function' ? y : null, e = 0.05;
  const V = (x, z, Q) => { let nx = 0, nz = 0; if (H) { nx = (H(x - e, z) - H(x + e, z)) / (2 * e); nz = (H(x, z - e) - H(x, z + e)) / (2 * e); } const l = Math.hypot(nx, 1, nz); return b.vert(x, H ? H(x, z) : y, z, nx / l, 1 / l, nz / l, x, z, Q); };
  const row = (z) => xs.map((x) => V(x, z, S)); let A = color ? null : row(zs[0]);
  for (let j = 0; j < zs.length - 1; j++) {
    const B = color ? null : row(zs[j + 1]);
    for (let i = 0; i < xs.length - 1; i++) {
      if (skip && skip(xs[i], zs[j], xs[i + 1], zs[j + 1])) continue; let q = [A?.[i], A?.[i + 1], B?.[i + 1], B?.[i]];
      if (color) { const Q = { ...S, c: color(i, j) }; q = [V(xs[i], zs[j], Q), V(xs[i + 1], zs[j], Q), V(xs[i + 1], zs[j + 1], Q), V(xs[i], zs[j + 1], Q)]; }
      b.tri(q[0], q[1], q[2], S); b.tri(q[0], q[2], q[3], S);
    }
    A = B;
  }
}
/** Painted rectangle just above the ground. Hidden far away, where it would shimmer. */
export const PAINTED = { mat: MAT.LANE, solid: false, detail: true };
export const mark = (b, x0, z0, x1, z1, c, y = 0.016, st) => b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], { ...PAINTED, c, ...st });
/** Painted convex outline [[x, z], ...], any order of turning. */
export const markPoly = (b, pts, c, y = 0.016, st) => { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); b.poly((a > 0 ? pts.slice().reverse() : pts).map((p) => [p[0], y, p[1]]), { ...PAINTED, c, ...st }); };
export const disc = (r, n, x = 0, z = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + Math.PI * 2 * i / n; return [x + r * Math.sin(a), z + r * Math.cos(a)]; });
/** Wavy painted band along the local Z axis. at(z) is the middle, w its width. */
export function markWave(b, z0, z1, step, at, w, c, y) { const S = b._s({ ...PAINTED, c }), Z = span(z0, z1, step); let L = null; for (const z of Z) { const x = at(z), r = [b.vert(x - w / 2, y, z, 0, 1, 0, 0, z, S), b.vert(x + w / 2, y, z, 0, 1, 0, w, z, S)]; if (L) { b.tri(L[0], L[1], r[1], S); b.tri(L[0], r[1], r[0], S); } L = r; } }

/** Painted band following [[x, z], ...], or [x, z, y] where the ground is not flat. o shifts it sideways: + is the rider's left. */
export function ribbon(b, pts, w, c, y = 0.016, o = 0, st) {
  const S = b._s({ ...PAINTED, c, ...st }); let L = null, s = 0; pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, nx = (q[1] - a[1]) / l, nz = -(q[0] - a[0]) / l; if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const r = [o - w / 2, o + w / 2].map((k) => b.vert(p[0] + nx * k, (p[2] || 0) + y, p[1] + nz * k, 0, 1, 0, k, s, S)); if (L) { b.tri(L[0], L[1], r[1], S); b.tri(L[0], r[1], r[0], S); } L = r;
  });
}
/** Bold arrow painted on flat ground at the origin, pointing along +Z. */
export const arrow = (b, c, k = 1, y = 0.02) => { for (const q of [-1, 1]) markPoly(b, [[0, 1.1 * k], [0, 0.35 * k], [q * 1.25 * k, -0.75 * k], [q * 1.25 * k, 0]], c, y); };
/** Soft S-bend from (s0, d0) to (s1, d1) as n + 1 points. */
export const bend = (s0, d0, s1, d1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [s0 + (s1 - s0) * t, d0 + (d1 - d0) * t * t * (3 - 2 * t)]; });
/** Flat outline that shows its face towards `to` ([x, y, z]), whichever way round it was listed. */
export function patch(b, pts, style, to = [0, 1, 0]) {
  const n = [0, 0, 0]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3; n[k] += p[u] * q[v] - p[v] * q[u]; } }); b.poly(n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0 ? pts.slice().reverse() : pts, style);
}
/** Skin over rows of points, rows[i][j] = [x, y, z], shaded smoothly. up is the side it shows: [x, y, z]. */
export function loft(b, rows, style, up = [0, 1, 0]) {
  const S = b._s(style), n = rows.length, m = rows[0].length, at = (i, j) => rows[Math.max(0, Math.min(n - 1, i))][Math.max(0, Math.min(m - 1, j))], d = (p, q) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]], along = [0], across = [0];
  for (let i = 1; i < n; i++) along.push(along[i - 1] + Math.hypot(...d(rows[i - 1][0], rows[i][0]))); for (let j = 1; j < m; j++) across.push(across[j - 1] + Math.hypot(...d(rows[n >> 1][j - 1], rows[n >> 1][j])));
  const V = rows.map((r, i) => r.map((p, j) => { const u = d(at(i - 1, j), at(i + 1, j)), w = d(at(i, j - 1), at(i, j + 1)), k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = (Math.hypot(...k) || 1) * (k[0] * up[0] + k[1] * up[1] + k[2] * up[2] < 0 ? -1 : 1); return b.vert(...p, k[0] / l, k[1] / l, k[2] / l, across[j], along[i], S); }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { b.tri(V[i][j], V[i][j + 1], V[i + 1][j + 1], S); b.tri(V[i][j], V[i + 1][j + 1], V[i + 1][j], S); }
}
/** Sloping end for a low box: roll at it and you are up on top instead of on your face. Rises along +Z from the origin. */
export function nose(b, w, h, len, style) {
  const x = w / 2; b.quad([-x, 0.008, 0], [-x, h, len], [x, h, len], [x, 0.008, 0], style); b.poly([[x, 0, 0], [x, h, len], [x, 0, len]], style); b.poly([[-x, 0, len], [-x, h, len], [-x, 0, 0]], style);
}

/** Low wall whose ends slope down to the ground, so a rider who meets one end-on rolls up on top. Runs along local Z; x0..x1 wide. */
export function kerbWall(b, x0, x1, z0, z1, h, { style, sideStyle, grind = '', nose: k = 1.5, ends = [1, 1] } = {}) {
  const n = Math.min(k, (z1 - z0) / 3), T = [...(ends[0] ? [[z0, 0.02], [z0 + n, h]] : [[z0, h]]), ...(ends[1] ? [[z1 - n, h], [z1, 0.02]] : [[z1, h]])]; b.profile(x0, x1, T, { style, sideStyle, grind, nu: 1 });
}

/** Straight steel bar with a square section between two points. Decoration only. */
export function bar(b, p, q, w, style, h = w) {
  const S = b._s({ mat: MAT.METAL, solid: false, ...style }), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), t = d.map((v) => v / L);
  let l = [t[2], 0, -t[0]]; const m = Math.hypot(l[0], l[2]); l = m < 1e-3 ? [1, 0, 0] : [l[0] / m, 0, l[2] / m]; const u = [t[1] * l[2] - t[2] * l[1], t[2] * l[0] - t[0] * l[2], t[0] * l[1] - t[1] * l[0]];
  const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], N = [u, l.map((v) => -v), u.map((v) => -v), l];
  for (let i = 0; i < 4; i++) { const e = C[i], f = C[(i + 1) % 4], n = N[i], P = (o, c, s) => b.vert(o[0] + l[0] * c[0] * w / 2 + u[0] * c[1] * h / 2, o[1] + l[1] * c[0] * w / 2 + u[1] * c[1] * h / 2, o[2] + l[2] * c[0] * w / 2 + u[2] * c[1] * h / 2, n[0], n[1], n[2], c[(i + 1) % 2] * w, s, S), k = [P(p, e, 0), P(p, f, 0), P(q, f, L), P(q, e, L)]; b.tri(k[0], k[1], k[2], S); b.tri(k[0], k[2], k[3], S); }
}
/**
 * Fence you can grind: posts, two bars, and a thin invisible wall so nobody rolls through the bars. pts at ground level, y as given.
 * wall: 'both' | 'none'.
 */
export function railing(b, pts, { h = 0.7, c = PAL.white, post = 4, wall = 'both', mid = true, w = 0.06, detail = false } = {}) {
  const up = (p, k) => [p[0], p[1] + k, p[2]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1], L = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(L / post));
    bar(b, up(p, h - w / 2), up(q, h - w / 2), w * 1.5, { c, detail }, w); if (mid) bar(b, up(p, h * 0.5), up(q, h * 0.5), w * 0.7, { c, detail: true });
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, o = [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; bar(b, o, up(o, h - w), w * 1.1, { c, detail: true }); }
    if (wall !== 'none') { const W = { vis: false, solid: true, surf: SURF.NORIDE }, k = h - 0.08; b.quad(p, q, up(q, k), up(p, k), W); b.quad(q, p, up(p, k), up(q, k), W); }
  }
  b.edge(pts.map((p) => up(p, h)), { kind: 'rail' });
}
/** Vertical face following a line of [x, z] points from y0 up to y1. `out` picks the side it faces: 1 is the right-hand side when walking along the points. */
export function face(b, pts, y0, y1, style, out = 1) {
  const S = b._s(style), Y0 = typeof y0 === 'function' ? y0 : () => y0, Y1 = typeof y1 === 'function' ? y1 : () => y1; let u = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [cx, cz] = pts[i + 1], L = Math.hypot(cx - ax, cz - az), nx = -(cz - az) / L * out, nz = (cx - ax) / L * out, V = (x, z, y, s, ao) => b.vert(x, y, z, nx, 0, nz, s, y, S, ao * S.ao);
    const q = [V(ax, az, Y0(ax, az), u, 0.65), V(cx, cz, Y0(cx, cz), u + L, 0.65), V(cx, cz, Y1(cx, cz), u + L, 1), V(ax, az, Y1(ax, az), u, 1)]; b.tri(q[0], q[1], q[2], S); b.tri(q[0], q[2], q[3], S); u += L;
  }
}
/** The city's own waterfront lantern: slim post, glowing box, little hat. */
export function lantern(b, { h = 4.6, c = PAL.steelGreen, light = 0xffc987, pool = 12, base = 0 } = {}) {
  const st = { c, mat: MAT.METAL, solid: false, detail: true }; b.cyl(0, base, 0, 0.12, h, 0.05, 5, st, { cap: false });
  b.cyl(0, h, 0, 0.13, h + 0.5, 0.24, 6, { c: light, mat: MAT.GLOW, solid: false, detail: true }, { cap: false }); b.cyl(0, h + 0.5, 0, 0.34, h + 0.72, 0.03, 6, st, { cap: false });
  b.box(-0.09, base, -0.09, 0.09, base + 2.2, 0.09, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.glow({ p: [0, h + 0.25, 0], c: light, r: 1.5, pool });
}
export { clamp, lerp };
