// The Nowhere Ramp: a flyover that climbs out of the south strip, sags and stops in mid-air over the Ditch.
import { MAT, SURF, PAL } from '../../materials.js';
import { track, frames, resample, shade } from '../../kit.js';
import { rng, lerp } from '../../../core/math.js';
import { floorY, ease } from './shape.js';

export const X = -180, TOP = 24, FOLD = 374, W = 12;
/** Slope of the fallen slab: flat enough to reach out under people who ollie off the edge, steep enough that nobody lands hard. LOW: height at which it starts to level out. */
const TILT = 40, LOW = 14 * (1 - Math.cos(TILT * Math.PI / 180));
const CROWN = FOLD + 15;
/** The last stretch climbs to a crown and then tips down to the break, level again at the very edge: whoever gets this far is going over. */
const roadY = (z) => { const s = CROWN - z, top = TOP + 1.31; return s < 0 ? lerp(MID, top, ease(1 + s / 22)) : top - (s < 4 ? 0.015 * s * s : s < 10 ? 0.12 * s - 0.24 : 0.12 * s - 0.24 - 0.01 * (s - 10) ** 2); }, MID = 19.6;
/** Where you start: just past the crown, already rolling. */
export const START = [X, roadY(FOLD + 11.3), FOLD + 11.3];
const CONC = { c: 0xcdc3b4, mat: MAT.CONCRETE }, PAINT = (c) => ({ c, mat: MAT.PAINT }), BAR = { c: PAL.rust, mat: MAT.METAL, solid: false };
/** Centre line of the road: up the south strip behind the sheds, a big left-hander over a roof, level between the power lines, then the last climb to the break. */
const PATH = (() => {
  const plan = [[-262, 457, 0]], c = [-215, 422], r = 35; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; plan.push([c[0] + r * Math.sin(a), c[1] + r * Math.cos(a), 0]); } plan.push([X, FOLD, 0]);
  const p = resample(plan, 2.8), L = 101, e = 0.12, k = 1 / (1 - e); return p.map((q, i) => { const t = Math.min(1, i * 2.8 / L), g = t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) * (1 - t) / (2 * e) : k * (t - e / 2); return [q[0], t < 1 ? 0.012 + g * (MID - 0.012) : roadY(q[1]), q[1]]; });
})();
/** Pillars stand clear of the shed, the wires, the road and the channel. */
const PILLARS = [[-238, 457], [-222, 457], [-206, 456], [-196, 451.5], [X, 425], [X, 417], [X, 411], [X, 391.5], [X, 383]];

export function buildNowhere(b) {
  const h = W / 2, o = h + 0.45, F = frames(PATH), road = { c: PAL.asphalt, mat: MAT.ASPHALT }, R = rng(40);
  b.sweep(F, [[h, 0], [0, 0], [-h, 0]], road, { smooth: false });
  const split = F.findIndex((f) => f.p[2] < CROWN + 20 && f.p[0] > X - 1), low = F.slice(0, split + 1), end = F.slice(split), curl = [[h, 0.8], [h - 0.24, 0.38], [h - 0.63, 0.1], [h - 1.09, 0]];
  b.sweep(F, [[o - 1.6, -1.5], [o, -0.6], [o, 0.8], [h, 0.8]], CONC, { smooth: false }); b.sweep(F, [[-h, 0.8], [-o, 0.8], [-o, -0.6], [-o + 1.6, -1.5]], CONC, { smooth: false });
  // the foot of the walls: square along the climb, curled up like a gutter near the end, so that a wobbly start rolls back into the road
  b.sweep(low, [[h, 0.8], [h, 0]], CONC, { smooth: false }); b.sweep(low, [[-h, 0], [-h, 0.8]], CONC, { smooth: false }); b.sweep(end, curl, PAINT(PAL.hotPink)); b.sweep(end, curl.map((p) => [-p[0], p[1]]).reverse(), PAINT(PAL.hotPink)); b.sweep(F, [[-o + 1.6, -1.5], [o - 1.6, -1.5]], { ...CONC, c: shade(CONC.c, 0.8) }, { smooth: false });
  for (const s of [-1, 1]) for (const [q, G, kind] of [[h, low, 'ledge'], [h, end, 'coping'], [o, F, 'ledge']]) b.edge(G.map((f) => [f.p[0] + f.l[0] * s * q, f.p[1] + 0.8, f.p[2] + f.l[2] * s * q]), { kind, inward: kind === 'coping' ? G.map((f) => [-f.l[0] * s, -f.l[2] * s]) : undefined });
  for (let i = 4; i < F.length - 1; i += 3) { const p = F[i].p, t = F[i].t, l = Math.hypot(t[0], t[2]), d = [t[0] / l * 0.75, t[2] / l * 0.75], n = [F[i].l[0] * 0.09, F[i].l[2] * 0.09], u = t[1] * 0.75, P = [[p[0] - d[0] - n[0], p[1] - u + 0.02, p[2] - d[1] - n[1]], [p[0] - d[0] + n[0], p[1] - u + 0.02, p[2] - d[1] + n[1]], [p[0] + d[0] + n[0], p[1] + u + 0.02, p[2] + d[1] + n[1]], [p[0] + d[0] - n[0], p[1] + u + 0.02, p[2] + d[1] - n[1]]]; b.poly(P.reverse(), { c: PAL.laneYellow, mat: MAT.LANE, solid: false }); }
  // pillars: fat hammerheads, striped to be seen
  for (const [px, pz] of PILLARS) { const d = (f) => Math.hypot(f.p[0] - px, f.p[2] - pz), { p, l } = F.reduce((a, f) => (d(f) < d(a) ? f : a)), y = p[1] - 1.5; if (y < 2.2) continue; b.cyl(p[0], 0, p[2], 1.25, y - 1.3, 1.05, 12, { ...CONC, surf: SURF.NORIDE }, { cap: false }); b.cyl(p[0], 1, p[2], 1.27, 2.2, 1.26, 12, { c: PAL.hotPink, mat: MAT.LANE, solid: false }, { cap: false }); b.at(p[0], y, p[2], Math.atan2(-l[2], l[0]) * 180 / Math.PI, () => b.prism([[-4.8, -1], [4.8, -1], [4.8, 1], [-4.8, 1]], -1.3, 0, { ...CONC, c: shade(CONC.c, 0.88) }, { top: false, bottom: true })); }
  // the collapsed slab: bends over the last beam and slides down to the channel floor on a mound of its own rubble
  const f = floorY(X) + 0.02, T = track(0, TOP, 0).arc(-TILT, 10).lineToY(f + LOW).arc(0, 14), n = T.pts.length - 1, thick = 1.5, solid = f + 2.6, base = (z) => { let i = 0; while (i < n - 1 && T.pts[i + 1][0] < z) i++; const p = T.pts[i], q = T.pts[i + 1], y = p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); return y - thick > solid ? y - thick : f; };
  { const last = PATH.findIndex((q) => q[0] === X && q[2] < CROWN + 1); b.guide(PATH.slice(0, last + 1), { r: 7, k: 0.7 }); b.guide([PATH[last], [X, roadY(CROWN - 5), CROWN - 5], [X, TOP, FOLD], [X, TOP, FOLD - 5]], { r: 7, k: 1.2 }); }      // firmer near the edge: nobody should miss the drop by a wobble
  b.guide(T.pts.slice(1).map((p) => [X, p[1], FOLD - p[0]]), { r: 6, k: 0.5 });      // the road bends; so does whoever rolls back down it
  b.at(X, 0, FOLD, 180, () => {
    const low0 = T.pts.findIndex((p) => p[1] < f + LOW + 0.01); b.profile(-h, h, T.pts.slice(0, low0 + 1), { base, style: road, sideStyle: { ...CONC, c: PAL.stuccoCoral, surf: SURF.NORIDE }, nu: 2, ends: false }); 
    // its foot is a striped crash mat that runs out onto the floor: the place to aim for from up there, and kind to people who ollie on the way down
    const mat = [...T.pts.slice(low0), ...[3, 6, 9, 12].map((d) => [T.z + d, f, 1, 0])], M = [PAL.hotPink, 0xfff1dc]; for (let i = 0; i < mat.length - 1; i++) { const p = mat[i], q = mat[i + 1]; b.poly([[-h, q[1], q[0]], [h, q[1], q[0]], [h, p[1], p[0]], [-h, p[1], p[0]]], { c: M[i % 2], mat: MAT.PLAIN, surf: SURF.SOFT }); }
    // the foot of the slab spreads into two striped flanks: a runway to aim for from up there, and nothing to run into down here
    for (const s of [-1, 1]) { const L = T.pts.slice(low0), out = (p) => s * (h + (p[1] - f) * 1.5), P = (p, foot) => (foot ? [out(p), f, p[0]] : [s * h, p[1], p[0]]), put = (Q, c) => b.poly(s > 0 ? Q : Q.reverse(), PAINT(c)); put([[s * h, f, L[0][0] - 5], P(L[0], 0), P(L[0], 1)], PAL.mustard); for (let i = 0; i < L.length - 1; i++) put([P(L[i], 0), P(L[i + 1], 0), P(L[i + 1], 1), P(L[i], 1)], i % 2 ? PAL.mustard : PAL.plum); }
    // the underside, down to where the slab rests on the floor
    for (let i = 0; i < n; i++) { const p = T.pts[i], q = T.pts[i + 1], low = q[1] - thick <= solid, y = low ? f : q[1] - thick; b.poly([[-h, p[1] - thick, p[0]], [h, p[1] - thick, p[0]], [h, y, q[0]], [-h, y, q[0]]], { ...CONC, c: shade(CONC.c, 0.7), surf: SURF.NORIDE }); if (low) break; }
    const at = (z) => { let i = 0; while (i < n - 1 && T.pts[i + 1][0] < z) i++; const p = T.pts[i], q = T.pts[i + 1]; return p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); };
    // Its edges curl up like a slide and fade out towards the foot; above them hang nets, because people drift sideways on the way down.
    const G = T.pts.slice(0, low0 + 3), S = frames(G.map((p) => [0, p[1], p[0]])), L = S[S.length - 1].s, tall = (q) => 1.3 * Math.min(1, 0.62 + q / 6, (L - q) / 9 + 0.02);
    for (const k of [-1, 1]) {
      const curl = (q) => { const t = tall(q), P = [0, 27, 54, 80].map((a) => { const r = a * Math.PI / 180, R = t / (1 - Math.cos(80 * Math.PI / 180)); return [k * (h - R * (Math.sin(80 * Math.PI / 180) - Math.sin(r))), R * (1 - Math.cos(r))]; }); return k > 0 ? P.reverse() : P; };
      b.sweep(S, curl, PAINT(PAL.hotPink)); b.sweep(S, (q) => { const t = tall(q), P = [[k * h, t], [k * o, t], [k * o, -1.4], [k * h, -1.4]]; return k > 0 ? P.reverse() : P; }, { ...CONC, c: PAL.stuccoCoral }, { smooth: false });
      const N = [[-7.5, roadY(FOLD + 7.5)], ...[0, 5, 7, 9, low0].map((i) => T.pts[i])], up = (p, d) => [k * (h + 0.1), p[1] + d, p[0]]; for (let i = 0; i < N.length - 1; i++) { const Q = [up(N[i], 0.6), up(N[i + 1], 0.6), up(N[i + 1], 6), up(N[i], 6)]; b.leaf(Q, { c: PAL.white, mat: MAT.GLOW, aux: 250 }); b.poly(k > 0 ? Q : Q.slice().reverse(), { vis: false, surf: SURF.NORIDE }); }
      b.tube(N.map((p) => up(p, 6)), 0.05, { c: PAL.hotPink, mat: MAT.METAL, solid: false }, { seg: 4 }); for (const p of N) b.cyl(k * (h + 0.1), p[1], p[0], 0.06, p[1] + 6, 0.06, 4, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, { cap: false });
    }
    for (let z = 8.5; z < 30; z += 4.3) for (const s of [-1, 1]) { const P = [[0, 2], [s * 4.2, 0], [s * 4.2, 1.3], [0, 3.3]].map(([x, d]) => [x, at(z + d) + 0.02, z + d]); b.poly(s > 0 ? P.reverse() : P, { c: PAL.laneYellow, mat: MAT.LANE, solid: false }); }
    // the stub: the middle lane carries on level for five metres, then it is snapped off. Straight on is the long way down, left and right is the slab
    const edge = [[3.2, -1], [3.3, 4.9], [2.1, 5.7], [0.8, 5], [-0.5, 5.8], [-1.9, 5.1], [-3.1, 5.5], [-3.2, -1]];      // (it starts a metre back, under the road: a square front edge there trips people who ollie at the fold)
    b.prism(edge, TOP - 1.3, TOP + 0.012, { ...CONC, c: PAL.white }, { top: road, bottom: true, sides: true });
    // its sides are sloped down to the slab: people wobble across from the gutters, and a square side would stop them dead
    { const L = T.pts.slice(0, 7), top = TOP + 0.013; for (const k of [-1, 1]) for (let i = 0; i < L.length - 1; i++) { const a = L[i], c = L[i + 1], Q = [[k * 3.2, top, a[0]], [k * (3.2 + (top - a[1]) * 1.1), a[1], a[0]], [k * (3.2 + (top - c[1]) * 1.1), c[1], c[0]], [k * 3.2, top, c[0]]]; b.poly(k > 0 ? Q.reverse() : Q, road); }
      for (const z of [1.9, 3.4]) b.poly([[-3.1, top + 0.015, z], [-3.1, top + 0.015, z + 0.7], [3.1, top + 0.015, z + 0.7], [3.1, top + 0.015, z]], { c: PAL.laneYellow, mat: MAT.LANE, solid: false }); }      // two bars across the road: this is where it ends
    for (let i = 0; i < 9; i++) { const x = -2.5 + i * 0.62; b.tube([[x, TOP - 0.4 - (i % 2) * 0.3, 4.6], [x + R.range(-0.1, 0.1), TOP - 0.4, 6.3], [x + R.range(-0.5, 0.5), TOP - R.range(0.2, 1.5), R.range(7.2, 8.4)]], 0.055, BAR, { seg: 3, caps: false }); }
    for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6, z = 5 + R() * 2; b.tube([[x * 1.0, at(z) - 0.9, z - 0.2], [x, at(z) - 2.1, z + R.range(0.1, 0.6)]], 0.04, BAR, { seg: 3, caps: false }); }
    // a barricade nobody has ever obeyed, shoved to the sides
    for (const [x, yaw] of [[-4.6, 35], [4.5, -28]]) b.at(x, roadY(FOLD + 5), -5, yaw, () => { b.box(-1.5, 0.85, -0.04, 1.5, 1.15, 0.04, { c: PAL.tangerine, mat: MAT.PLAIN, solid: false }); b.box(-1.5, 0.45, -0.04, 1.5, 0.72, 0.04, { c: PAL.white, mat: MAT.PLAIN, solid: false }); for (const s of [-1.3, 1.3]) b.box(s - 0.05, 0, -0.05, s + 0.05, 1.3, 0.05, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.glow({ p: [0, 1.4, 0], c: 0xff9a3c, r: 0.9, day: true, pool: 6 }); b.box(-0.12, 1.15, -0.1, 0.12, 1.45, 0.1, { c: 0xff9a3c, mat: MAT.GLOW, solid: false }); });
  });
  // sign gantry over the break, where you see it from the start
  b.at(X, TOP, FOLD + 0.3, 180, () => { for (const s of [-1, 1]) b.box(s * (h + 0.22) - 0.18, 0, -0.18, s * (h + 0.22) + 0.18, 6.6, 0.18, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.box(-h - 0.4, 6.2, -0.15, h + 0.4, 6.6, 0.15, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.at(0, 4.1, -0.2, 0, () => b.sign({ text: 'NOWHERE\nEXIT ONLY', w: 8.5, h: 2.6, style: { bg: '#1f7a5c', fg: '#f6f1e6', border: '#f6f1e6', font: 'sans' } })); b.glow({ p: [0, 5.4, -1.4], c: 0xffe0b0, r: 1.6, pool: 12 }); });
}
