// Street furniture and plants that any part of the world can place. All stand on y = 0 at the local origin.
import { MAT, SURF, PAL } from './materials.js';
import { mixCol, shade } from './kit.js';
import { rng, TAU, lerp } from '../core/math.js';

const HARD = { solid: true, surf: SURF.NORIDE };
/** Invisible post so skaters bump into trunks and poles. Thin and only knee high on purpose: riding into the middle of a pole stops you, brushing past it with a shoulder does not. */
export function post(b, r, h, x = 0, z = 0) { const t = Math.min(h, 0.55), P = [0, 1, 2].map((i) => [x + r * 0.8 * Math.sin(i * TAU / 3), z + r * 0.8 * Math.cos(i * TAU / 3)]); P.forEach((p, i) => { const q = P[(i + 1) % 3]; b.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], t, q[1]], [p[0], t, p[1]], { ...HARD, vis: false }); }); }

/** Fan palm. h: trunk height, lean: metres the top is offset. */
export function palm(b, { h = 11, seed = 1, lean = 0.6, solid = true, fronds = 15, c = PAL.palmLeaf } = {}) {
  const r = rng(seed * 7919 + 13), a = r() * TAU, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean, n = 4, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lx * t * t, h * t, lz * t * t]); }
  b.tube(pts, 0.16, { c: PAL.palmTrunk, mat: MAT.WOOD, solid: false, detail: h < 7 }, { seg: 4, caps: false }); if (solid) post(b, 0.17, 2.4);
  const st = { mat: MAT.LEAF, aux: 220 }, top = pts[n], at = (x, y, z) => [top[0] + x, top[1] + y, top[2] + z];
  for (let i = 0; i < 6; i++) { const q = TAU * i / 6 + a, d = [Math.cos(q), Math.sin(q)], w = 0.36; b.leaf([at(d[0] * 0.16, 0, d[1] * 0.16), at(d[0] * 0.5 - d[1] * w, -1.6, d[1] * 0.5 + d[0] * w), at(d[0] * 0.5 + d[1] * w, -1.6, d[1] * 0.5 - d[0] * w)], { ...st, c: PAL.palmLeafDry, aux: 90 }); }      // skirt of old leaves
  for (let i = 0; i < fronds; i++) {      // each frond is a tapered strip that rises, arcs over and hangs
    const q = TAU * (i * 0.382 + r() * 0.05), up = lerp(1.15, -0.25, i / (fronds - 1)), L = r.range(2.5, 3.4), d = [Math.cos(q), Math.sin(q)], k = mixCol(c, PAL.palmLeafDry, up < 0 ? 0.4 : r() * 0.2);
    const P = (t, w) => { const x = t * L * (1 - Math.max(0, up) * 0.22), y = up * L * 0.8 * t - L * (0.5 + 0.25 * Math.max(0, up)) * t * t; return at(d[0] * x - d[1] * w, y - Math.abs(w) * 0.3, d[1] * x + d[0] * w); };
    b.leaf([P(0, 0), P(0.42, 0.42), P(0.42, -0.42)], { ...st, c: shade(k, 0.84) }); b.leaf([P(0.42, 0.42), P(0.78, 0.3), P(0.78, -0.3), P(0.42, -0.42)], { ...st, c: k }); b.leaf([P(0.78, 0.3), P(1.06, 0), P(0.78, -0.3)], { ...st, c: shade(k, 1.14) });
  }
}
/** Round street tree. */
export function tree(b, { h = 5.5, r: R = 1.9, seed = 1, c = PAL.treeLeaf, solid = true } = {}) {
  const r = rng(seed * 104729 + 7); b.cyl(0, 0, 0, 0.16, h - R, 0.1, 5, { c: PAL.woodDeck, mat: MAT.WOOD, solid: false, detail: true }, { cap: false }); if (solid) post(b, 0.16, 2.2);
  for (let k = 0; k < 3; k++) { const x = r.range(-0.5, 0.5) * R * (k ? 1 : 0), y = h - R + k * R * 0.55, z = r.range(-0.5, 0.5) * R * (k ? 1 : 0), q = R * [1, 0.82, 0.62][k]; blob(b, x, y, z, q, shade(c, [0.86, 1, 1.12][k]), seed + k, 0.86, k ? 5 : 6, k ? 3 : 4); }
}
/** Lumpy leaf ball, also used for hedges and bushes. */
export function blob(b, x, y, z, R, c, seed = 1, squash = 0.86, n = 6, m = 4) { const r = rng(seed * 31 + 5), o = Array.from({ length: 40 }, () => r.range(0.84, 1.12)); b.grid(n, m, (u, v) => { const a = u * TAU, t = v * Math.PI, i = (Math.round(u * n) % n) + Math.round(v * m) * n, k = v === 0 || v === 1 ? 1 : o[i % 40], sx = Math.sin(t) * Math.sin(a), sy = Math.cos(t), sz = Math.sin(t) * Math.cos(a); return [x + sx * R * k, y + sy * R * k * squash, z + sz * R * k, sx, sy, sz]; }, { c, mat: MAT.LEAF, solid: false, aux: 70 }, { closeU: true, ao: (u, v) => 1 - v * 0.55 }); }
export function bush(b, { r = 0.7, seed = 1, c = PAL.hedge } = {}) { blob(b, 0, r * 0.6, 0, r, c, seed, 0.75); }

/** Street lamp with an arm towards +Z. kind: 'cobra' | 'globe' | 'deco'. halo: false lights the head only and costs no glow. */
export function lamp(b, { h = 7, kind = 'cobra', c = PAL.steelGreen, light = 0xffc987, arm = 2.2, halo = true, pool = 11 } = {}) {
  const st = { c, mat: MAT.METAL, solid: false, detail: true }; b.cyl(0, 0, 0, 0.13, 0.7, 0.1, 5, st, { cap: false }); b.cyl(0, 0.7, 0, 0.075, h, 0.05, 5, st, { cap: false }); post(b, 0.1, 2.4);
  if (kind === 'cobra') { b.tube([[0, h - 0.3, 0], [0, h, arm * 0.4], [0, h + 0.08, arm]], 0.045, st, { seg: 3, caps: false }); b.box(-0.13, h - 0.02, arm - 0.1, 0.13, h + 0.12, arm + 0.55, st, { faces: 'xXYzZy' }); b.box(-0.1, h - 0.05, arm, 0.1, h - 0.02, arm + 0.45, { c: light, mat: MAT.GLOW, solid: false, detail: true }, { faces: 'yxX' }); if (halo) b.glow({ p: [0, h - 0.1, arm + 0.2], c: light, r: 1.5, pool }); }
  else { const g = (x, y, r) => { blobGlow(b, x, y, 0, r, light); if (halo) b.glow({ p: [x, y, 0], c: light, r: r * 5, pool: 8 }); }; if (kind === 'globe') { b.tube([[-0.55, h - 0.35, 0], [0, h - 0.1, 0], [0.55, h - 0.35, 0]], 0.03, st, { seg: 4 }); g(-0.55, h - 0.1, 0.2); g(0.55, h - 0.1, 0.2); g(0, h + 0.2, 0.24); } else g(0, h + 0.2, 0.28); }
}
export function blobGlow(b, x, y, z, r, c) { b.grid(7, 4, (u, v) => { const a = u * TAU, t = v * Math.PI, sx = Math.sin(t) * Math.sin(a), sy = Math.cos(t), sz = Math.sin(t) * Math.cos(a); return [x + sx * r, y + sy * r, z + sz * r, sx, sy, sz]; }, { c, mat: MAT.GLOW, solid: false, detail: true }, { closeU: true }); }
/** Slatted bench, 1.8 m, grindable front and back edges. Faces -Z. */
export function bench(b, { len = 1.8, c = PAL.woodDeck, frame = PAL.steel } = {}) {
  const x = len / 2; b.box(-x, 0.4, -0.22, x, 0.46, 0.22, { c, mat: MAT.WOOD }, { faces: 'xXYzZy' }); for (const s of [-x + 0.15, x - 0.21]) b.box(s, 0, -0.2, s + 0.06, 0.4, 0.2, { c: frame, mat: MAT.METAL }, { faces: 'xXzZ' });
  b.edge([[-x, 0.46, -0.22], [x, 0.46, -0.22]], { kind: 'ledge', surf: SURF.WOOD }); b.edge([[-x, 0.46, 0.22], [x, 0.46, 0.22]], { kind: 'ledge', surf: SURF.WOOD });
}
/** Concrete planter with a grindable rim and a plant. */
export function planter(b, { w = 2.4, d = 1.2, h = 0.5, c = PAL.concrete, plant = 'bush', seed = 1 } = {}) {
  b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, { c, mat: MAT.CONCRETE }, { grind: 'xXzZ', top: { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS } });
  if (plant === 'bush') for (let i = 0; i < Math.max(1, Math.round(w / 1.1)); i++) blob(b, -w / 2 + 0.55 + i * 1.1, h + 0.25, 0, 0.5, PAL.hedge, seed + i, 0.8); else if (plant === 'palm') b.at(0, h, 0, () => palm(b, { h: 5, seed, solid: false })); else if (plant === 'tree') b.at(0, h, 0, () => tree(b, { h: 4.4, r: 1.4, seed, solid: false }));
}
export function bin(b, { c = PAL.steelGreen } = {}) { b.cyl(0, 0, 0, 0.28, 0.9, 0.32, 8, { c, mat: MAT.METAL, detail: true, solid: false }, {}); post(b, 0.32, 0.9); }
export function hydrant(b, { c = PAL.flagRed } = {}) { const s = { c, mat: MAT.METAL, detail: true, solid: false }; post(b, 0.16, 0.7); b.cyl(0, 0, 0, 0.16, 0.1, 0.16, 6, s); b.cyl(0, 0.1, 0, 0.11, 0.58, 0.11, 6, s, { cap: false }); b.cyl(0, 0.58, 0, 0.13, 0.74, 0.03, 6, s); b.box(-0.2, 0.36, -0.05, 0.2, 0.46, 0.05, s); }
export function cone(b, { c = PAL.tangerine } = {}) { const s = { c, mat: MAT.PLAIN, solid: false, detail: true }; b.box(-0.18, 0, -0.18, 0.18, 0.03, 0.18, s); b.cyl(0, 0.03, 0, 0.13, 0.62, 0.025, 8, s); b.cyl(0, 0.3, 0, 0.092, 0.42, 0.071, 8, { ...s, c: PAL.white }, { cap: false }); }
/** Chain-link style fence along +Z. */
export function fence(b, { len = 6, h = 2.2, c = PAL.steel, solid = true } = {}) { const s = { c, mat: MAT.METAL, solid: false, detail: true }; for (let z = 0; z <= len + 0.01; z += len / Math.max(1, Math.round(len / 2.6))) b.cyl(0, 0, z, 0.035, h, 0.035, 5, s, { cap: false }); for (const y of [h, h * 0.5, 0.08]) b.box(-0.02, y - 0.02, 0, 0.02, y + 0.02, len, s, { faces: 'xXYy' }); b.leaf([[0, 0, 0], [0, 0, len], [0, h, len], [0, h, 0]], { c: shade(c, 1.3), mat: MAT.GLOW, aux: 250, detail: true }); if (solid) b.box(-0.03, 0, 0, 0.03, h, len, { ...HARD, vis: false }, { faces: 'xXzZ' }); }
/** Festoon of bulbs between two points. glows: how many of them get a halo (each one costs a glow). */
export function lights(b, p, q, { sag = 0.8, n = 9, c = 0xffd08a, glows = n } = {}) { const P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t) - sag * 4 * t * (1 - t), lerp(p[2], q[2], t)]; }); b.tube(P, 0.012, { c: PAL.ink, mat: MAT.PLAIN, solid: false, detail: true }, { seg: 3, caps: false }); for (let i = 1; i < n; i++) { const s = P[i]; b.box(s[0] - 0.05, s[1] - 0.14, s[2] - 0.05, s[0] + 0.05, s[1] - 0.02, s[2] + 0.05, { c, mat: MAT.GLOW, solid: false, detail: true }, { faces: 'xXyzZ' }); if (i % Math.max(1, Math.ceil(n / glows)) === 0 || glows >= n) b.glow({ p: [s[0], s[1] - 0.08, s[2]], c, r: 0.55, day: true, pool: glows < n ? 9 : i % 3 === 1 ? 5 : 0 }); } }
/** Flag or banner on a pole. */
export function flag(b, { h = 8, w = 2.4, colors = [PAL.turquoise, PAL.white, PAL.hotPink] } = {}) { b.cyl(0, 0, 0, 0.06, h, 0.04, 6, { c: PAL.white, mat: MAT.METAL, solid: false }); post(b, 0.07, 2.4); const s = h * 0.17; colors.forEach((c, i) => { const y0 = h - 0.2 - s * (i + 1) / colors.length * 1, y1 = h - 0.2 - s * i / colors.length; for (let k = 0; k < 4; k++) { const f = (t) => [t * w, 0, Math.sin(t * 7) * 0.16 * t], A = f(k / 4), B = f((k + 1) / 4); b.leaf([[A[0], y0, A[2]], [B[0], y0, B[2]], [B[0], y1, B[2]], [A[0], y1, A[2]]], { c, mat: MAT.LEAF, aux: 255 }); } }); }
