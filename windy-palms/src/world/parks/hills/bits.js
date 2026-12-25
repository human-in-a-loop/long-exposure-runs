// Small dressing shared by the hill parks.
import { MAT, PAL } from '../../materials.js';
import { shade, mixCol, frames } from '../../kit.js';
import { post as hardPost } from '../../props.js';
import { rng, TAU } from '../../../core/math.js';

/** Agave: a rosette of stiff pointed leaves. */
export function agave(b, { r = 0.8, seed = 1, n = 7, c = 0x7fa58a } = {}) {
  const q = rng(seed * 97 + 3); for (let i = 0; i < n; i++) { const a = TAU * (i + q() * 0.4) / n, up = 0.55 + q() * 0.6, x = Math.sin(a), z = Math.cos(a), w = r * 0.17; b.leaf([[-z * w * 0.6, 0, x * w * 0.6], [z * w * 0.6, 0, -x * w * 0.6], [x * r * 0.45 + z * w, up * r * 0.62, z * r * 0.45 - x * w], [x * r, up * r, z * r], [x * r * 0.45 - z * w, up * r * 0.62, z * r * 0.45 + x * w]], { c: shade(c, 0.85 + q() * 0.3), mat: MAT.LEAF, aux: 10, detail: true }); }
}
/** Low dry shrub: a squat faceted dome, cheap enough to scatter by the hundred. base: close it underneath, for one that people look up at. */
export function shrub(b, { r = 1, h = 0.7, seed = 1, c = 0x8a9a58, base = false } = {}) {
  const q = rng(seed * 61 + 9), S = b._s({ mat: MAT.LEAF, solid: false, detail: true, aux: 40 }), n = 6, ring = (k, y, o) => Array.from({ length: n }, (_, i) => { const a = TAU * (i + o) / n, s = r * k * (0.8 + q() * 0.4); return [s * Math.sin(a), y * (0.85 + q() * 0.3), s * Math.cos(a)]; });
  const A = ring(1, -0.25, 0), B = ring(0.86, h * 0.62, 0.5), C = shade(c, 0.86 + q() * 0.3), low = shade(C, 0.6), v = (p, col) => { const l = Math.hypot(p[0], p[1] + 0.2, p[2]) || 1; return b.vert(p[0], p[1], p[2], p[0] / l, (p[1] + 0.2) / l, p[2] / l, 0, 0, { ...S, c: col }); };
  const a = A.map((p) => v(p, low)), d = B.map((p) => v(p, C)), t = v([q() * 0.2, h, q() * 0.2], mixCol(C, PAL.stuccoButter, 0.18));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.tri(a[i], a[j], d[i], S); b.tri(a[j], d[j], d[i], S); b.tri(d[i], d[j], t, S); }
  if (base) for (let i = 1; i < n - 1; i++) b.tri(a[0], a[i + 1], a[i], S);
}
/** Boulder with flat facets. Big ones are solid. */
export function rock(b, { r = 1, seed = 1, c = 0xb98a62, solid = r > 1.1 } = {}) {
  const q = rng(seed * 53 + 1), n = 5, S = { mat: MAT.PLAIN, solid, detail: r < 1.6 }, ring = (k, y, o) => Array.from({ length: n }, (_, i) => { const a = TAU * (i + o) / n, s = r * k * (0.75 + q() * 0.5); return [s * Math.sin(a), y * r * (0.8 + q() * 0.4), s * Math.cos(a)]; }), A = ring(1, -0.4, 0), B = ring(0.72, 0.55, 0.5), t = [0, r * 0.75, 0];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = () => shade(c, 0.8 + q() * 0.35); b.poly([A[i], A[j], B[i]], { ...S, c: k() }); b.poly([A[j], B[j], B[i]], { ...S, c: k() }); b.poly([B[i], B[j], t], { ...S, c: k() }); }
}
/** Slim lamp with a round lantern leaning over +Z. */
export function post(b, { h = 5, c = PAL.steelGreen, light = 0xffc987, arm = 0.9, pool = 12, glow = true } = {}) {
  const st = { c, mat: MAT.METAL, solid: false, detail: true }; b.cyl(0, 0, 0, 0.09, h, 0.055, 5, st, { cap: false }); hardPost(b, 0.09, 2.2); b.tube([[0, h - 0.05, 0], [0, h + 0.1, arm]], 0.04, st, { seg: 4, caps: false });
  b.cyl(0, h - 0.12, arm, 0.1, h + 0.12, 0.3, 6, { c: light, mat: MAT.GLOW, solid: false, detail: true }, { cap: false }); b.cyl(0, h + 0.12, arm, 0.36, h + 0.28, 0.02, 6, st, { cap: false }); if (glow) b.glow({ p: [0, h, arm], c: light, r: 1.3, pool });
}
/** Pine for the high ground: three stacked skirts, tilted by the wind. */
export function pine(b, { h = 8, seed = 1, c = 0x4f7350 } = {}) {
  const q = rng(seed * 71 + 5), far = { mat: MAT.LEAF, solid: false, aux: 30 }; b.cyl(0, -0.5, 0, 0.2, h * 0.4, 0.13, 5, { c: PAL.palmTrunk, mat: MAT.WOOD, solid: false, detail: true }, { cap: false });
  for (let k = 0; k < 3; k++) { const y = h * (0.24 + k * 0.23), r = h * (0.27 - k * 0.065); b.cyl(q() * 0.3, y, q() * 0.3, r, y + h * 0.33, 0.02, 7, { ...far, c: shade(c, 0.85 + k * 0.14) }, { cap: false, base: !k }); }
}
/** How the edges of the hill parks curl up: radius and height. */
export const RIM = { R: 1.3, h: 0.9 };
/** How far a curl of height h reaches out from its foot. */
export const reach = (h, R = RIM.R) => Math.sqrt(2 * R * h - h * h);
/**
 * A little quarter pipe along an edge, so that nobody rolls off by accident. line: [[x, z, y?], ...] along its foot, with the open floor on the left;
 * h(u, k): height u metres along, at point k; back: how far below its foot the outer face ends.
 */
export function rim(b, line, { y = 0, h = () => RIM.h, n = 5, back = 0, c = PAL.turquoise, top = PAL.white } = {}) {
  const F = frames(line.map((q) => [q[0], q[2] ?? y, q[1]])), { R } = RIM, H = F.map((f, k) => Math.max(0.012, h(f.s, k)));
  b.sweep(F, (s, k) => { const th = Math.acos(1 - H[k] / R); return Array.from({ length: n }, (_, i) => { const a = th * i / (n - 1); return [-R * Math.sin(a), R * (1 - Math.cos(a))]; }); }, { c, mat: MAT.PAINT });
  b.sweep(F, (s, k) => { const x = -reach(H[k]); return [[x, H[k]], [x - 0.35, H[k]], [x - 0.35, -back]]; }, { c: top, mat: MAT.CONCRETE }, { smooth: false });
  const lip = F.map((f, k) => [f, H[k]]).filter(([, q]) => q > 0.6); if (lip.length > 1) b.coping(lip.map(([f, q]) => [0, 1, 2].map((j) => f.p[j] - f.l[j] * reach(q) + f.u[j] * q)), lip.map(([f]) => [f.l[0], f.l[2]]), { draw: false });
}
