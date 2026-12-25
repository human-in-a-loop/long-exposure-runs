// Parked cars: three invented shapes. Nose towards +Z, wheels on y = 0. Roofs are NORIDE, so skaters slide off.
import { MAT, SURF, PAL } from '../materials.js';
import { shade } from '../kit.js';
import { lerp } from '../../core/math.js';
import { deco } from './common.js';

/** Soft shell through cross-sections [z, bottom, top, half width at the belt, half width at the top]. */
function shell(b, S, style) {
  const ring = ([z, y0, y1, w, t]) => { const h = y1 - y0, P = [[w * 0.94, y0], [w, y0 + h * 0.45], [t, y1 - h * 0.12], [0, y1 + 0.02]]; return [...P, ...P.slice(0, 3).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); }, n = S.length - 1, mid = (S[0][1] + S[0][2]) / 2;
  const mix = (p, q, t) => p.map((a, i) => lerp(a, q[i], t)), along = (A, t) => { const i = Math.min(A.length - 2, Math.floor(t * (A.length - 1))); return [A[i], A[i + 1], t * (A.length - 1) - i]; };
  b.grid(6, n, (u, v) => { const [p, q, t] = along(ring(mix(...along(S, v))), u); return mix(p, q, t); }, style, { up: (p) => [p[0], (p[1] - mid) * 1.4 + 0.1, 0] }); b.poly(ring(S[0]).reverse(), style); b.poly(ring(S[n]), style);
}
function wheels(b, x, z, r, hub) { for (const s of [-1, 1]) for (const q of [-z, z]) { const D = (k, X, c) => { const P = Array.from({ length: 7 }, (_, i) => { const a = i * Math.PI * 2 / 7 + 0.39; return [s * X, r + k * Math.sin(a), q - s * k * Math.cos(a)]; }); b.poly(P, c); }; D(r, x + 0.03, deco(0x2b2830)); D(r * 0.58, x + 0.05, deco(hub, MAT.CHROME)); } }
const LAMPS = { solid: false, mat: MAT.GLOW, aux: 60 };
const face = (b, z, xs, y, w, h, c) => { for (const x of xs) for (const s of [-1, 1]) { const X = s * x, P = [[X - w, y - h, z], [X + w, y - h, z], [X + w, y + h, z], [X - w, y + h, z]]; b.poly(z > 0 ? P : P.reverse(), { ...LAMPS, c }); } };
const block = (b, x, z, y, cx, z0, z1, cy) => { const H = { vis: false, surf: SURF.NORIDE }; b.box(-x, 0, -z, x, y, z, H); b.box(-cx, y, z0, cx, cy, z1, H); };

export const CARS = {
  /** Bubbly two-door, the Dumpling. */
  dumpling(b, c, c2 = PAL.white) {
    shell(b, [[-1.75, 0.35, 0.72, 0.6, 0.5], [-1.45, 0.26, 0.98, 0.84, 0.66], [-0.6, 0.24, 1.02, 0.92, 0.74], [0.6, 0.24, 1, 0.92, 0.72], [1.35, 0.26, 0.9, 0.82, 0.62], [1.75, 0.38, 0.66, 0.54, 0.42]], deco(c, MAT.PAINT)); shell(b, [[-1.3, 0.8, 1, 0.7, 0.5], [-0.8, 0.85, 1.46, 0.74, 0.54], [0.15, 0.85, 1.54, 0.74, 0.54], [0.95, 0.85, 0.98, 0.66, 0.5]], deco(PAL.glassTeal, MAT.CHROME));
    b.poly([[-0.4, 1.57, 0.2], [0.4, 1.57, 0.2], [0.4, 1.5, -0.8], [-0.4, 1.5, -0.8]], deco(c2, MAT.PAINT)); wheels(b, 0.93, 1.08, 0.32, PAL.white); face(b, 1.64, [0.4], 0.62, 0.13, 0.13, 0xfff1d2); face(b, -1.62, [0.5], 0.66, 0.09, 0.09, 0xe02a22); block(b, 0.9, 1.7, 0.95, 0.65, -1.1, 0.7, 1.5);
  },
  /** Boxy family wagon, the Breadbox. */
  breadbox(b, c, c2 = PAL.stuccoCream) {
    const B = (x0, y0, z0, x1, y1, z1, k, m = MAT.PAINT) => b.box(x0, y0, z0, x1, y1, z1, deco(k, m)); B(-0.93, 0.3, -2.1, 0.93, 0.98, 2.05, c); B(-0.95, 0.6, -2.12, 0.95, 0.72, 2.07, 0x9a6a3c, MAT.WOOD); b.profile(-0.84, 0.84, [[-2, 0.98], [-1.9, 1.62], [0.45, 1.62], [0.95, 0.98]], { base: 0.97, style: deco(PAL.glassBlack, MAT.CHROME), sideStyle: deco(PAL.glassBlack, MAT.CHROME) }); B(-0.88, 1.6, -1.95, 0.88, 1.7, 0.5, c2); for (const z of [-1.2, -0.3]) B(-0.86, 0.98, z, 0.86, 1.6, z + 0.1, c);
    B(-0.98, 0.32, 2, 0.98, 0.48, 2.16, PAL.concreteCool, MAT.CHROME); B(-0.98, 0.32, -2.22, 0.98, 0.48, -2.06, PAL.concreteCool, MAT.CHROME); wheels(b, 0.95, 1.3, 0.34, PAL.concreteCool); face(b, 2.08, [0.64], 0.8, 0.17, 0.09, 0xfff1d2); face(b, -2.13, [0.78], 0.84, 0.08, 0.12, 0xe02a22); block(b, 0.95, 2.15, 0.98, 0.86, -1.95, 0.7, 1.7);
  },
  /** Long, low and pointless, the Plank. */
  plank(b, c, c2 = PAL.white) {
    shell(b, [[-2.6, 0.4, 0.82, 0.8, 0.74], [-2.3, 0.26, 0.92, 0.95, 0.86], [-0.6, 0.24, 0.86, 0.99, 0.88], [1.2, 0.24, 0.8, 0.98, 0.86], [2.35, 0.27, 0.7, 0.9, 0.76], [2.65, 0.4, 0.6, 0.76, 0.66]], deco(c, MAT.PAINT)); shell(b, [[-1.35, 0.76, 0.88, 0.8, 0.66], [-0.85, 0.78, 1.24, 0.8, 0.62], [0.05, 0.78, 1.26, 0.8, 0.62], [0.85, 0.74, 0.84, 0.78, 0.66]], deco(PAL.glassBlack, MAT.CHROME)); b.poly([[-0.5, 1.3, 0.1], [0.5, 1.3, 0.1], [0.5, 1.28, -0.9], [-0.5, 1.28, -0.9]], deco(c2, MAT.PAINT));
    const out = [[0, 1.05], [0.2, 0.55], [0.27, -0.3], [0.21, -1.2], [0.09, -1.62], [-0.09, -1.62], [-0.21, -1.2], [-0.27, -0.3], [-0.2, 0.55]]; for (const z of [-0.95, 0.05]) b.box(-0.62, 1.28, z, 0.62, 1.36, z + 0.07, deco(PAL.concreteCool, MAT.CHROME)); b.prism(out.map(([x, z]) => [x + 0.2, z - 0.15]), 1.36, 1.43, deco(c2, MAT.PAINT), { top: deco(PAL.hotPink, MAT.PAINT) });      // a surfboard on the roof
    wheels(b, 0.98, 1.55, 0.33, PAL.stuccoButter); face(b, 2.56, [0.42], 0.55, 0.16, 0.06, 0xfff1d2); face(b, -2.61, [0.6], 0.66, 0.15, 0.06, 0xe02a22); block(b, 0.97, 2.55, 0.86, 0.75, -1.1, 0.5, 1.26);
  },
};
