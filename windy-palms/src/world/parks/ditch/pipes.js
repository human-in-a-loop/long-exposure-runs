// Storm drains: three tunnels under the banks and one full pipe on the channel floor.
import { MAT, SURF, PAL } from '../../materials.js';
import { frames } from '../../kit.js';
import { TAU, lerp } from '../../../core/math.js';
import { floorY, ease } from './shape.js';
import { face, stepWall } from './shell.js';

const HALF = 16, SMALL = { W: 3.3, H: 5, r: 1.2 }, BIG = { W: 4.1, H: 6.6, r: 1.5 }, INK = 0x4a3f52;
/** Half of a tunnel mouth from the middle of its flat floor over the corner and wall to the top: [[out, up], ...]. */
function half({ W, H, r }) {
  const o = [[0, 0], [(W - r) / 2, 0]]; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; o.push([W - r + r * Math.sin(a), r - r * Math.cos(a)]); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; o.push([W * Math.cos(a), H - W + W * Math.sin(a)]); } o[HALF] = [0, H]; return o.slice(0, HALF + 1);
}
/** Whole cross-section, listed from the top over the rider's left to the floor and up the right side. */
const section = (R, M, k) => { const h = half(M), c = (i) => { const a = Math.PI * i / HALF; return [R * Math.sin(a), R - R * Math.cos(a)]; }, at = (i) => { const p = c(i), q = h[i]; return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; }; return [...Array.from({ length: HALF }, (_, i) => at(HALF - i)), ...Array.from({ length: HALF + 1 }, (_, i) => { const p = at(i); return [-p[0], p[1]]; })]; };
/** Mouth outline as [along, y] pairs starting and ending on the floor, centred on c, floor height y. dir: +1 runs towards larger values. */
export const mouthOutline = (c, y, M = SMALL, dir = 1) => { const h = half(M).filter((p, i) => i > 1), o = [...h.map((p) => [c - p[0], y + p[1]]), ...h.slice(0, -1).reverse().map((p) => [c + p[0], y + p[1]])]; return dir > 0 ? o : o.reverse(); };

/** A tunnel along a path of floor points, flat-floored at its open ends and round inside. rings: colours of the light hoops. */
function tunnel(b, path, { R = 2.6, M = SMALL, ends = [1, 1], c = 0xc9bca8, rings = [], every = 9, shell = 0, shellC } = {}) {
  const F = frames(path), L = F[F.length - 1].s, k = (s) => Math.max(ends[0] ? 1 - ease(s / 6) : 0, ends[1] ? 1 - ease((L - s) / 6) : 0);
  b.sweep(F, (s) => section(R, M, k(s)), { c, mat: MAT.CONCRETE }, { ao: (q) => 0.62 + 0.3 * Math.abs(q - HALF) / HALF });
  if (shell) shellC.forEach((hue, i) => { const n = shellC.length, at = (t) => F[0].p.map((v, q) => (q === 1 ? floorY(F[0].p[0]) : lerp(v, F[F.length - 1].p[q], t))); b.sweep(frames([at(i / n), at((i + 1) / n)]), section(R, { W: M.W + shell, H: M.H + shell, r: M.r }, 1), { c: hue, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { flip: true }); });
  let n = 0; for (let s = 5; s < L - 3; s += every) { const j = F.findIndex((q) => q.s >= s), e = F[j], w = F[j - 1], u = (s - w.s) / (e.s - w.s), f = { ...e, s, p: e.p.map((v, q) => lerp(w.p[q], v, u)) }, hue = rings[n++ % rings.length], hoop = section(R, M, k(f.s)).filter((_, q) => q % 2 === 0).map(([a, y]) => [a * 0.992, R + (y - R) * 0.992]), g = [{ ...f, p: f.p.map((v, q) => v - f.t[q] * 0.14) }, { ...f, p: f.p.map((v, q) => v + f.t[q] * 0.14) }]; b.sweep(g, hoop, { c: hue, mat: MAT.GLOW, solid: false }); if (n % 2) b.glow({ p: [f.p[0], f.p[1] + R * 1.5, f.p[2]], c: hue, r: 1.6, day: true, pool: 7 }); }
  return F;
}
/** Points along a straight tunnel: close together where the mouth turns round, far apart in between. */
const straight = (x0, x1, z) => { const L = Math.abs(x1 - x0), d = Math.sign(x1 - x0), at = [0, 1.2, 2.4, 3.6, 4.8, 6], n = Math.max(1, Math.round((L - 12) / 8)); return [...at, ...Array.from({ length: n - 1 }, (_, i) => 6 + (L - 12) * (i + 1) / n), ...at.map((v) => L - v).reverse()].map((s) => [x0 + d * s, z]); };
const line = (a, c, step = 2) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(l / step)); return Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], c[0], i / n), lerp(a[1], c[1], i / n)]); };
const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.sin(a), cz + r * Math.cos(a)]; });
const lay = (pts) => pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01).map(([x, z]) => [x, floorY(x), z]);

/** Bright hoops painted on a headwall round a mouth. put(along, y) => world point. */
function hoops(b, c, y, put, n, colours, M = SMALL) {
  colours.forEach((hue, i) => { const w0 = 0.2 + i * 0.55, w1 = w0 + 0.55, P = (e, t) => { const W = M.W + e, sp = M.H - M.W, a = t * Math.PI; return t < 0 ? [c - W, y] : t > 1 ? [c + W, y] : [c - W * Math.cos(a), Math.min(y + sp + W * Math.sin(a), -0.03)]; }, T = [-1, ...Array.from({ length: 17 }, (_, q) => q / 16), 2];
    for (let q = 0; q < T.length - 1; q++) { const a = P(w0, T[q]), d = P(w1, T[q]), e = P(w1, T[q + 1]), f = P(w0, T[q + 1]); if (d[1] - a[1] < 1e-3 && e[1] - f[1] < 1e-3 && d[1] > y + 0.1 && Math.abs(d[0] - a[0]) < 0.02) continue; const v = [a, d, e, f].map((p) => { const w = put(p[0], p[1]); return b.vert(...w, ...n, p[0], p[1], { ...b.S, c: hue, mat: MAT.LANE, solid: false, aux: 0 }); }), st = { ...b.S, solid: false }; b.tri(v[0], v[1], v[2], st); b.tri(v[0], v[2], v[3], st); } });
}
/** Straight wall along x with tunnel mouths in it. sg +1: on the north side, looking south. */
function mouthWall(b, x0, x1, z, sg, mouths, style) {
  const pts = [[x0, floorY(x0)], ...mouths.flatMap((c) => mouthOutline(c, floorY(c))), [x1, floorY(x1)], [x1, 0], [x0, 0]];
  face(b, pts.map((p) => [p[0], p[1], z]), [0, 0, sg], style);
}
/** Low wall on top of a drop, grindable. */
const parapet = (b, x0, z0, x1, z1, c = PAL.mustard) => b.box(x0, 0, z0, x1, 0.5, z1, { c, mat: MAT.CONCRETE }, { grind: x1 - x0 > z1 - z0 ? 'zZ' : 'xX' });

export function buildPipes(b) {
  // The Burrow: straight on through the inside of the bend
  const z = 309, y0 = floorY(62), y1 = floorY(-28), out = (x, dir) => mouthOutline(z, floorY(x), SMALL, dir);
  stepWall(b, 62, 1, out(62, 1), { c: PAL.plum, mat: MAT.CONCRETE }); stepWall(b, -28, -1, out(-28, 1), { c: PAL.cobalt, mat: MAT.CONCRETE });
  hoops(b, z, y0, (a, y) => [62.02, y, a], [1, 0, 0], [PAL.hotPink, PAL.mustard, PAL.white, PAL.turquoise]); hoops(b, z, y1, (a, y) => [-28.02, y, a], [-1, 0, 0], [PAL.turquoise, PAL.white, PAL.tangerine]);
  tunnel(b, lay(straight(62, -28, z)), { rings: [PAL.hotPink, PAL.turquoise, PAL.mustard], every: 8 });
  b.guide([[96, floorY(96), 313], [78, floorY(78), 309.5], [62, y0, z], [-28, y1, z], [-44, floorY(-44), 312], [-60, floorY(-60), 316]], { r: 4.2, k: 0.7 });
  parapet(b, 61.4, 298, 62, 313); parapet(b, -28, 297, -27.4, 313);
  // Two eyes: a loop under the south deck, in one and out of the other
  const e = 366, face0 = { c: PAL.lime, mat: MAT.CONCRETE }, bend = [...line([178, e], [178, 370], 2), ...arc(169, 370, 9, 90, 0, 9), ...line([169, 379], [161, 379], 8), ...arc(161, 370, 9, 0, -90, 9), ...line([152, 370], [152, e], 2)];
  mouthWall(b, 142, 188, e, -1, [152, 178], face0); for (const c of [152, 178]) hoops(b, c, floorY(c), (a, y) => [a, y, e - 0.02], [0, 0, -1], [PAL.ink, PAL.white, PAL.white]);
  tunnel(b, lay(bend), { rings: [PAL.lime, PAL.turquoise], every: 7 }); b.guide(lay(bend), { r: 2.5, k: 0.8 }); parapet(b, 142, e, 188, e + 0.6, PAL.turquoise);
  // teeth between the eyes make the wall a face
  for (let i = 0; i < 6; i++) { const x = 159.6 + i * 1.8, y = floorY(x) + 0.75, w = 0.85; b.poly([[x - w, y + 1.5, e - 0.02], [x + w, y + 1.5, e - 0.02], [x, y, e - 0.02]].reverse(), { c: PAL.white, mat: MAT.LANE, solid: false }); }
  // The Drain Lounge: a dead end with a round back wall and house lights
  const c = 160, d = 308, back = 292, R = 2.6, F = lay(line([c, d], [c, back], 2)); mouthWall(b, 153, 167, d, 1, [c], { c: PAL.stuccoCoral, mat: MAT.CONCRETE });
  hoops(b, c, floorY(c), (a, y) => [a, y, d + 0.02], [0, 0, 1], [PAL.white, PAL.cobalt, PAL.mustard]); tunnel(b, F, { ends: [1, 0], rings: [PAL.mustard, PAL.tangerine], every: 5 }); parapet(b, 153, d - 0.6, 167, d);
  b.grid(32, 5, (u, v) => { const a = u * TAU, g = v * Math.PI / 2, k = Math.cos(g), sx = -Math.sin(a) * k, sy = -Math.cos(a) * k, sz = -Math.sin(g); return [c - sx * R * -1, floorY(c) + R + sy * R, back + sz * R, -sx, -sy, -sz]; }, { c: PAL.cobalt, mat: MAT.CONCRETE }, { closeU: true });
  // The Big Straw: a full pipe lying on the channel floor
  const zp = 351, xa = 104, xb = 80, lift = (x) => 0.07 * ease(Math.min(xa - x, x - xb) / 1.2), P = straight(xa, xb, zp).map(([x, q]) => [x, floorY(x) + lift(x), q]);
  tunnel(b, P, { R: 3.4, M: BIG, shell: 0.4, shellC: [PAL.tangerine, PAL.white, PAL.tangerine, PAL.white, PAL.tangerine], rings: [PAL.white, PAL.hotPink], every: 6.5, c: 0xe6d8c0 });
  for (const [x, dir] of [[xa, 1], [xb, -1]]) { const y = floorY(x), O = { W: BIG.W + 0.4, H: BIG.H + 0.4, r: BIG.r }, o = mouthOutline(zp, y, O), i = mouthOutline(zp, y, BIG); face(b, [...o, ...i.reverse()].map((p) => [x, p[1], p[0]]), [dir, 0, 0], { c: PAL.white, mat: MAT.CONCRETE }); }
  b.guide([[150, floorY(150), zp], [70, floorY(70), zp], [56, floorY(56), 349]], { r: 5.5, k: 0.8 });
}
