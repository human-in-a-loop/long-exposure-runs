// WINDY PALMS on the hillside: fat rounded deco blocks on slim stilts, with a scruffy skate trail at their feet.
import { MAT, PAL } from '../../materials.js';
import { LETTERS } from '../../layout.js';
import { frames, shade } from '../../kit.js';
import { TRAIL } from './lines.js';
import { groundY } from '../../terrain.js';
import { rim } from './bits.js';
import { clamp, lerp } from '../../../core/math.js';

const T = 2.9, H = 11;                                              // stroke width and height of a letter
/** Outlines on a box w wide and H tall, anticlockwise from the lower left, with counters. */
const GLYPH = {
  W: { w: 11, o: [[1.6, 0], [4.9, 0], [5.5, 3.2], [6.1, 0], [9.4, 0], [11, H], [7.9, H], [7.4, 5.4], [6.7, 8.2], [4.3, 8.2], [3.6, 5.4], [3.1, H], [0, H]] },
  I: { w: 3.4, o: [[0, 0], [3.4, 0], [3.4, H], [0, H]] },
  N: { w: 8.4, o: [[0, 0], [T, 0], [T, 5.2], [5.3, 0], [8.4, 0], [8.4, H], [8.4 - T, H], [8.4 - T, 5.8], [3.1, H], [0, H]] },
  D: { w: 8.4, o: [[0, 0], [5, 0], [8.4, 3.2], [8.4, H - 3.2], [5, H], [0, H]], r: [1, 3, 3, 3, 3, 1], h: [[T, 2.7], [4.6, 2.7], [5.5, 4], [5.5, H - 4], [4.6, H - 2.7], [T, H - 2.7]] },
  Y: { w: 8.8, o: [[2.9, 0], [5.9, 0], [5.9, 4], [8.8, H], [5.7, H], [4.4, 7.2], [3.1, H], [0, H], [2.9, 4]] },
  P: { w: 7.8, o: [[0, 0], [3, 0], [3, 3.3], [5, 3.3], [7.8, 5.4], [7.8, H - 2], [5, H], [0, H]], r: [1, 1, 0.3, 2, 2.4, 2.4, 2, 1], h: [[3, 5.8], [4.4, 5.8], [5, 6.5], [5, 7.9], [4.4, 8.6], [3, 8.6]] },
  A: { w: 9.2, o: [[0, 0], [3.1, 0], [3.6, 2], [5.6, 2], [6.1, 0], [9.2, 0], [6.6, H], [2.6, H]], r: [1, 1, 0.4, 0.4, 1, 1, 1.5, 1.5], h: [[3.95, 4.3], [5.25, 4.3], [4.75, 7], [4.45, 7]] },
  L: { w: 7, o: [[0, 0], [7, 0], [7, 2.9], [3, 2.9], [3, H], [0, H]] },
  M: { w: 10.6, o: [[0, 0], [2.9, 0], [2.9, 6], [4.4, 2.6], [6.2, 2.6], [7.7, 6], [7.7, 0], [10.6, 0], [10.6, H], [7.4, H], [5.3, 6.4], [3.2, H], [0, H]] },
  S: { w: 7.8, o: [[0, 0], [5.6, 0], [7.8, 1.8], [7.8, 5], [5.6, 6.8], [3.1, 6.8], [3.1, 8.3], [7.2, 8.3], [7.2, H], [2.2, H], [0, 9.2], [0, 6], [2.2, 4.2], [4.7, 4.2], [4.7, 2.7], [0, 2.7]], r: [1, 2, 2, 2, 2, 0.4, 0.4, 1, 1, 2, 2, 2, 2, 0.4, 0.4, 1] },
};
/** Round the corners of a polygon; `grow` pushes its edges outwards first. */
function rounded(P, r, grow = 0) {
  const n = P.length, area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), sg = Math.sign(area), E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], l }; });
  const V = P.map((p, i) => { const a = E[(i - 1 + n) % n].d, b = E[i].d, na = [a[1] * sg, -a[0] * sg], nb = [b[1] * sg, -b[0] * sg], k = grow / Math.max(0.35, 1 + na[0] * nb[0] + na[1] * nb[1]); return [p[0] + (na[0] + nb[0]) * k, p[1] + (na[1] + nb[1]) * k]; });
  return V.flatMap((p, i) => { const a = E[(i - 1 + n) % n], b = E[i], cut = Math.min(Array.isArray(r) ? r[i] : r, a.l * 0.45, b.l * 0.45), A = [p[0] - a.d[0] * cut, p[1] - a.d[1] * cut], B = [p[0] + b.d[0] * cut, p[1] + b.d[1] * cut], m = cut > 2 ? 3 : cut > 0.75 ? 2 : 1; return Array.from({ length: m + 1 }, (_, k) => { const t = k / m; return [lerp(lerp(A[0], p[0], t), lerp(p[0], B[0], t), t), lerp(lerp(A[1], p[1], t), lerp(p[1], B[1], t), t)]; }); });
}

export function buildLetters(b) {
  const text = LETTERS.text, gap = 1.7, space = 7, total = [...text].reduce((s, ch) => s + (ch === ' ' ? space : GLYPH[ch].w + gap), -gap); let x = (LETTERS.x0 + LETTERS.x1) / 2 - total / 2, k = 0;
  const base = (u) => 98.8 + (TRAIL.y(u) - 95) * 0.55;
  for (const ch of text) {
    if (ch === ' ') { x += space; continue; } const g = GLYPH[ch], cx = x + g.w / 2, foot = base(cx), main = k & 1 ? PAL.turquoise : PAL.stuccoCoral;
    // drawn lying on its back, then stood up to face the city (south)
    b.at(x, foot, LETTERS.z, 0, () => b.tilt(90, 0, () => {
      const lay = (o) => o.map(([u, v]) => [u, -v]), O = lay(rounded(g.o, g.r || 0.9)), holes = g.h ? [lay(rounded(g.h, 0.6))] : [], O2 = lay(rounded(g.o, g.r || 0.7, 0.42)), H2 = g.h ? [lay(rounded(g.h, 0.5, -0.4))] : [];
      const cream = { c: 0xfff0cf, mat: MAT.PLAIN, solid: false }; b.prism(O2, -0.7, 0.9, { ...cream, c: 0xf3dcae }, { top: { ...cream, c: 0xffe9b8, mat: MAT.GLOW, aux: 120 }, bottom: true, holes: H2 }); b.prism(O, 0.9, 1.5, { c: shade(main, 0.75), mat: MAT.PLAIN, solid: false }, { top: { c: main, mat: MAT.PAINT }, holes });
    }));
    for (const u of g.w > 5 ? [0.22, 0.78] : [0.5]) { const px = x + g.w * u, gy = Math.min(groundY(px, LETTERS.z - 0.3), foot); b.cyl(px, gy - 1, LETTERS.z - 0.3, 0.16, foot + 0.8, 0.16, 6, { c: PAL.white, mat: MAT.METAL, solid: false }, { cap: false }); const y2 = groundY(px, LETTERS.z - 5); if (y2 < foot + 6) b.tube([[px, y2 - 0.6, LETTERS.z - 5], [px, foot + 6, LETTERS.z - 0.6]], 0.1, { c: PAL.white, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); }
    b.glow({ p: [cx, foot + 5.5, LETTERS.z + 3.2], c: k & 1 ? 0x59e0d4 : 0xffa27e, r: 7, pool: 15 });
    x += g.w + gap; k++;
  }
  // trail: a strip of worn concrete along the slope, with a quarter pipe poured against the feet of the letters (uphill, on the rider's right)
  // Its last bend to the left is banked: the wall runs on, lower, across the edge of the lookout to where the banked corner there begins.
  const every = TRAIL.pts, ON = [[57.6, 86, -413.9], [54.8, 86, -412.8], [52.4, 86, -411.7]], G = frames([...every.filter((_, i) => i % 2 === 0 || i > every.length - 8), ...ON]), n = G.length - ON.length, F = G.slice(0, n), L = F[n - 1].s, end = G.at(-1).s;
  const R = 2.6, W = 2.4, tall = (s) => 0.02 + lerp(1.62, 1.1, clamp((s - L + 22) / 10, 0, 1)) * clamp(Math.min(s - 4, (end - s) * 1.2) / 6, 0, 1), up = (s) => { const th = Math.acos(1 - tall(s) / R); return Array.from({ length: 6 }, (_, i) => { const a = th * i / 5; return [-W - R * Math.sin(a), R * (1 - Math.cos(a))]; }); }, lip = (f) => up(f.s)[5];
  const on = (f, a, y) => [f.p[0] + f.l[0] * a, f.p[1] + y, f.p[2] + f.l[2] * a];
  const m = G.length - 1; for (let i = 0, k = 0, j; i < m; i = j) { j = i + 1; while (j < m && G[j].s - G[i].s < 8) j++; b.sweep(G.slice(i, j + 1), up, { c: [PAL.stuccoButter, PAL.stuccoPink, PAL.stuccoMint][k++ % 3], mat: MAT.PAINT }); }
  b.sweep(F, [[W, 0], [-W, 0]], { c: 0xc7ab86, mat: MAT.CONCRETE }); b.sweep(G, (s) => { const q = up(s)[5]; return [q, [q[0] - 1, q[1]]]; }, { c: PAL.concrete, mat: MAT.CONCRETE }, { smooth: false }); b.sweep(G.slice(n - 1), (s) => { const q = up(s)[5]; return [[q[0] - 1, q[1]], [q[0] - 1, -5]]; }, { c: PAL.stuccoCoral, mat: MAT.CONCRETE }, { smooth: false });
  const S = b._s({ c: PAL.dirt, mat: MAT.ROCK }); for (const sg of [1, -1]) { let A = null; for (const f of F) { const q = sg > 0 ? [W, 0] : [lip(f)[0] - 1, lip(f)[1]], p = on(f, ...q), X = p[0] + f.l[0] * 4 * sg, Z = p[2] + f.l[2] * 4 * sg, B = [b.vert(...p, f.l[0] * sg * 0.4, 0.9, f.l[2] * sg * 0.4, 0, f.s, S), b.vert(X, Math.min(groundY(X, Z) - 0.4, p[1] - 0.05), Z, f.l[0] * sg * 0.4, 0.9, f.l[2] * sg * 0.4, 4, f.s, S)]; if (A) { b.tri(A[0], A[1], B[1], S); b.tri(A[0], B[1], B[0], S); } A = B; } }
  const mid = F.filter((f) => tall(f.s) > 1.2); b.coping(mid.map((f) => on(f, ...lip(f))), mid.map((f) => [f.l[0], f.l[2]]), { draw: false });
  // the downhill edge curls up a little, low enough to see the whole city over it
  const low = frames(every).filter((_, i, A) => i % 3 === (A.length - 1) % 3).reverse(), far = low[0].s - low.at(-1).s; rim(b, low.map((f) => { const p = on(f, W - 0.1, 0); return [p[0], p[2], p[1]]; }), { h: (u) => 0.62 * Math.min(1, u / 2.5, (far - u) / 5), n: 4, back: 1.6, c: PAL.turquoise, top: PAL.concrete });
  // the line runs on past the end of the trail, round the corner and down Gravity Ave, so that the two rides are one
  b.guide([...TRAIL.pts, [55, 86, -411.6], [49.5, 85.8, -408.4], [45, 83.2, -403], [41.8, 79, -396], [40, 74.8, -389]], { r: 4.5, k: 1 });
  b.zone({ name: 'The Letters', sub: 'Skate the W, mind the Y', box: [62, 84, -428, 172, 125, -410] });
}
