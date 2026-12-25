// The Nowhere Ramp: a flyover that climbs out of the south strip, sags and stops in mid-air over the Ditch.
import { MAT, SURF, PAL } from '../../materials.js';
import { track, frames, resample, shade } from '../../kit.js';
import { rng } from '../../../core/math.js';
import { floorY, ease } from './shape.js';

export const X = -180, TOP = 24, FOLD = 374, W = 12;
const CONC = { c: 0xcdc3b4, mat: MAT.CONCRETE }, BAR = { c: PAL.rust, mat: MAT.METAL, solid: false };
/** Centre line of the road: up the south strip behind the sheds, a big left-hander over a roof, level between the power lines, then the last climb to the break. */
const PATH = (() => {
  const plan = [[-262, 457, 0]], c = [-215, 422], r = 35, MID = 19.6; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; plan.push([c[0] + r * Math.sin(a), c[1] + r * Math.cos(a), 0]); } plan.push([X, FOLD, 0]);
  const p = resample(plan, 2.8), L = 101, e = 0.12, k = 1 / (1 - e); return p.map((q, i) => { const t = Math.min(1, i * 2.8 / L), g = t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) * (1 - t) / (2 * e) : k * (t - e / 2); return [q[0], 0.012 + g * MID + (TOP - 0.012 - MID) * (t < 1 ? 0 : ease((411 - q[1]) / 20)), q[1]]; });
})();
/** Pillars stand clear of the shed, the wires, the road and the channel. */
const PILLARS = [[-238, 457], [-222, 457], [-206, 456], [-196, 451.5], [X, 425], [X, 417], [X, 411], [X, 391.5], [X, 383]];

export function buildNowhere(b) {
  const h = W / 2, o = h + 0.45, F = frames(PATH), road = { c: PAL.asphalt, mat: MAT.ASPHALT }, R = rng(40);
  b.sweep(F, [[h, 0], [0, 0], [-h, 0]], road, { smooth: false });
  b.sweep(F, [[o - 1.6, -1.5], [o, -0.6], [o, 0.8], [h, 0.8], [h, 0]], CONC, { smooth: false }); b.sweep(F, [[-h, 0], [-h, 0.8], [-o, 0.8], [-o, -0.6], [-o + 1.6, -1.5]], CONC, { smooth: false }); b.sweep(F, [[-o + 1.6, -1.5], [o - 1.6, -1.5]], { ...CONC, c: shade(CONC.c, 0.8) }, { smooth: false });
  for (const s of [-1, 1]) for (const q of [h, o]) b.edge(F.map((f) => [f.p[0] + f.l[0] * s * q, f.p[1] + 0.8, f.p[2] + f.l[2] * s * q]), { kind: 'ledge' });
  for (let i = 4; i < F.length - 1; i += 3) { const p = F[i].p, t = F[i].t, l = Math.hypot(t[0], t[2]), d = [t[0] / l * 0.75, t[2] / l * 0.75], n = [F[i].l[0] * 0.09, F[i].l[2] * 0.09], u = t[1] * 0.75, P = [[p[0] - d[0] - n[0], p[1] - u + 0.02, p[2] - d[1] - n[1]], [p[0] - d[0] + n[0], p[1] - u + 0.02, p[2] - d[1] + n[1]], [p[0] + d[0] + n[0], p[1] + u + 0.02, p[2] + d[1] + n[1]], [p[0] + d[0] - n[0], p[1] + u + 0.02, p[2] + d[1] - n[1]]]; b.poly(P.reverse(), { c: PAL.laneYellow, mat: MAT.LANE, solid: false }); }
  // pillars: fat hammerheads, striped to be seen
  for (const [px, pz] of PILLARS) { const d = (f) => Math.hypot(f.p[0] - px, f.p[2] - pz), { p, l } = F.reduce((a, f) => (d(f) < d(a) ? f : a)), y = p[1] - 1.5; if (y < 2.2) continue; b.cyl(p[0], 0, p[2], 1.25, y - 1.3, 1.05, 12, { ...CONC, surf: SURF.NORIDE }, { cap: false }); b.cyl(p[0], 1, p[2], 1.27, 2.2, 1.26, 12, { c: PAL.hotPink, mat: MAT.LANE, solid: false }, { cap: false }); b.at(p[0], y, p[2], Math.atan2(-l[2], l[0]) * 180 / Math.PI, () => b.prism([[-4.8, -1], [4.8, -1], [4.8, 1], [-4.8, 1]], -1.3, 0, { ...CONC, c: shade(CONC.c, 0.88) }, { top: false, bottom: true })); }
  // the collapsed slab: bends over the last beam and slides down to the channel floor on a mound of its own rubble
  const f = floorY(X), T = track(0, TOP, 0).arc(-45, 10).lineToY(f + 14 * (1 - Math.SQRT1_2)).arc(0, 14), n = T.pts.length - 1, thick = 1.5, solid = f + 2.6, base = (z) => { let i = 0; while (i < n - 1 && T.pts[i + 1][0] < z) i++; const p = T.pts[i], q = T.pts[i + 1], y = p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); return y - thick > solid ? y - thick : f; };
  const side = (z) => X - 2.7 * ease((412 - z) / 16);                     // aims for the broken half unless you steer
  b.guide(PATH.filter((p) => p[2] > 384 || p[0] < X - 1).map((p) => [p[2] < 412 && p[0] > X - 1 ? side(p[2]) : p[0], p[1], p[2]]), { r: 7, k: 0.7 });      // the road bends; so does whoever rolls back down it
  b.guide(T.pts.slice(1).map((p) => [X - 2.7, p[1], FOLD - p[0]]), { r: 6, k: 0.5 });
  b.at(X, 0, FOLD, 180, () => {
    b.profile(-h, h, T.pts, { base, style: road, sideStyle: { ...CONC, c: PAL.stuccoCoral, surf: SURF.NORIDE }, nu: 2 });
    for (let i = 0; i < n; i++) { const p = T.pts[i], q = T.pts[i + 1]; if (q[1] - thick < solid) break; b.poly([[-h, p[1] - thick, p[0]], [h, p[1] - thick, p[0]], [h, q[1] - thick, q[0]], [-h, q[1] - thick, q[0]]], { ...CONC, c: shade(CONC.c, 0.7), surf: SURF.NORIDE }); }
    const at = (z) => { let i = 0; while (i < n - 1 && T.pts[i + 1][0] < z) i++; const p = T.pts[i], q = T.pts[i + 1]; return p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); };
    // its side walls came down with it and still keep you on the road (no grind: it would end nose first in the floor)
    const rim = T.pts.filter((p) => p[1] > -2.5).map((p) => [p[0], p[1] + 0.8 + 0.7 * ease(p[0] / 5)]); rim.push([rim[rim.length - 1][0] + 1.2, rim[rim.length - 1][1] - 2]); for (const s of [-1, 1]) b.profile(Math.min(s * h, s * o), Math.max(s * h, s * o), rim, { base: (z) => at(Math.min(z, T.z)) - 0.9, style: { ...CONC, c: PAL.stuccoCoral }, sideStyle: { ...CONC, c: PAL.stuccoCoral } });
    for (let z = 8.5; z < 30; z += 4.3) for (const s of [-1, 1]) { const P = [[0, 2], [s * 4.2, 0], [s * 4.2, 1.3], [0, 3.3]].map(([x, d]) => [x, at(z + d) + 0.02, z + d]); b.poly(s > 0 ? P.reverse() : P, { c: PAL.laneYellow, mat: MAT.LANE, solid: false }); }
    // the stub: half the road carries on level for five metres, then it is snapped off
    const edge = [[h, 0], [h, 5.4], [4.4, 4.7], [3.1, 5.9], [1.9, 5.1], [0.6, 5.6], [0.2, 0]];
    b.prism(edge, TOP - 1.3, TOP + 0.012, { ...CONC, c: PAL.white }, { top: road, bottom: true, sides: true }); b.box(h, TOP - 1.1, 0, o, TOP + 0.8, 4.6, CONC, { faces: 'xXYZy' });
    for (let i = 0; i < 9; i++) { const x = 0.7 + i * 0.62; b.tube([[x, TOP - 0.4 - (i % 2) * 0.3, 4.6], [x + R.range(-0.1, 0.1), TOP - 0.4, 6.3], [x + R.range(-0.5, 0.5), TOP - R.range(0.2, 1.5), R.range(7.2, 8.4)]], 0.055, BAR, { seg: 3, caps: false }); }
    for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6, z = 5 + R() * 2; b.tube([[x * 1.0, at(z) - 0.9, z - 0.2], [x, at(z) - 2.1, z + R.range(0.1, 0.6)]], 0.04, BAR, { seg: 3, caps: false }); }
    for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z = R.range(27, 39), k = R.range(0.4, 1.1), x = s * (h + k + R.range(0.1, 1.6)); b.at(x, f, z, R.range(0, 90), () => b.box(-k, -0.1, -k * 0.7, k, k * R.range(0.5, 1.1), k * 0.7, { c: shade(CONC.c, R.range(0.75, 1)), mat: MAT.CONCRETE, surf: SURF.NORIDE })); }
    // barricade nobody has ever obeyed
    b.at(0, TOP, -6, 0, () => { for (const x of [-3.2, 3.4]) b.at(x, 0, 0, 0, () => { b.box(-1.5, 0.85, -0.04, 1.5, 1.15, 0.04, { c: PAL.tangerine, mat: MAT.PLAIN, solid: false }); b.box(-1.5, 0.45, -0.04, 1.5, 0.72, 0.04, { c: PAL.white, mat: MAT.PLAIN, solid: false }); for (const s of [-1.3, 1.3]) b.box(s - 0.05, 0, -0.05, s + 0.05, 1.3, 0.05, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.glow({ p: [0, 1.4, 0], c: 0xff9a3c, r: 0.9, day: true, pool: 6 }); b.box(-0.12, 1.15, -0.1, 0.12, 1.45, 0.1, { c: 0xff9a3c, mat: MAT.GLOW, solid: false }); }); });
  });
  // sign gantry over the last stretch
  b.at(X, TOP, FOLD + 13, 180, () => { for (const s of [-1, 1]) b.box(s * (h + 0.22) - 0.18, 0, -0.18, s * (h + 0.22) + 0.18, 6.6, 0.18, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.box(-h - 0.4, 6.2, -0.15, h + 0.4, 6.6, 0.15, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.at(0, 4.1, -0.2, 0, () => b.sign({ text: 'NOWHERE\nEXIT ONLY', w: 8.5, h: 2.6, style: { bg: '#1f7a5c', fg: '#f6f1e6', border: '#f6f1e6', font: 'sans' } })); b.glow({ p: [0, 5.4, -1.4], c: 0xffe0b0, r: 1.6, pool: 12 }); });
}
