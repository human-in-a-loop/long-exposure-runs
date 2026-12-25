// Skyline Drive, the runaway-truck lane and the footpath from the Dome to Gravity Ave.
import { MAT, SURF, PAL } from '../../materials.js';
import { frames, resample } from '../../kit.js';
import { bench } from '../../props.js';
import { post, rim, RIM } from './bits.js';
import { Ribbon, rowsFor, table } from './ribbon.js';
import { SKYLINE, CONNECTOR, TRUCK } from './lines.js';
import { groundY } from '../../terrain.js';
import { clamp, lerp, smooth, smoothstep } from '../../../core/math.js';

const MOUTH = [564, 579.5];                                          // where the truck lane leaves the outside of the tight bend
/** Speed humps, the kind that speeds you up: full width, so that everybody gets one. */
const HUMPS = [[88, 0.95, 13], [139, 1.05, 14], [207, 1.1, 14], [262, 1.15, 15], [652, 1.2, 14]].map(([lip, h, ang]) => { const t = table(lip, { R: 17, ang, h, deck: 4.6, land: 11 }); return { ...t, mid: t.knee + 3.8 }; });
/** Both edges of the road curl up, just enough to send you back; on the outside of a bend the curl grows into a berm: the tighter, the taller.
 * It opens for the truck lane. */
const berm = (rb, s, sg) => {
  const k = Math.max(...[-12, -6, 0, 6].map((d) => -rb.curve(clamp(s + d, 0, rb.L)) * sg)), ends = smoothstep(4, 20, s) * (1 - smoothstep(806, 836, s));
  const h = lerp(0.6, 1.67, smooth(clamp((k - 0.005) * 28, 0, 1))) * ends; if (sg > 0 || s < MOUTH[0] - 14 || s > MOUTH[1] + 6) return Math.max(0.005, h);
  return s <= MOUTH[0] ? lerp(h, RIM.h, smoothstep(MOUTH[0] - 14, MOUTH[0] - 3, s)) : Math.max(0.005, h * smoothstep(MOUTH[1], MOUTH[1] + 6, s));
};
export const skyline = new Ribbon(SKYLINE, { floor: 5.3, R: (s, sg) => lerp(clamp(berm(skyline, s, sg) * 1.6, 1.2, 3), RIM.R, sg < 0 && s <= MOUTH[0] ? smoothstep(MOUTH[0] - 14, MOUTH[0] - 3, s) : 0), hl: (s) => berm(skyline, s, 1), hr: (s) => berm(skyline, s, -1), bank: (s) => clamp(skyline.curve(s) * 26, -1, 1) * 9 * smoothstep(6, 40, s) * (1 - smoothstep(800, 834, s)) });
export const connector = new Ribbon(CONNECTOR, { lip: 4, R: 2.4, hl: (s) => side(s), hr: (s) => side(s) });
const side = (s) => 1.1 * smoothstep(-0.5, 2.5, s) * (1 - smoothstep(connector.L - 12, connector.L - 1, s)) + 0.005;

const arc = (sg, n = 3) => { const t = Array.from({ length: n + 1 }, (_, i) => sg * lerp(0.5, 1, i / n)); return sg > 0 ? t : t.reverse(); };

/** Low crash barrier: a white beam on short posts, grindable along its top. */
function guard(b, pts) {
  const st = { c: PAL.white, mat: MAT.METAL, solid: false }; b.sweep(frames(pts), [[0.05, -0.26], [0.05, 0], [-0.05, 0], [-0.05, -0.26]], st, { smooth: false }); b.edge(pts, { kind: 'rail' });
  for (const p of resample(pts, 9)) b.box(p[0] - 0.07, p[1] - 0.75, p[2] - 0.07, p[0] + 0.07, p[1] - 0.05, p[2] + 0.07, { ...st, c: PAL.stuccoCoral, detail: true }, { faces: 'xXzZ' });
}

/** The shoulder on the city side widens into a lookout terrace halfway down. */
const VIEW = [458, 494], terrace = (s) => 0.7 + 6.3 * smoothstep(VIEW[0], VIEW[0] + 9, s) * (1 - smoothstep(VIEW[1] - 9, VIEW[1], s));
function lookout(b) {
  const at = (s, d) => { const f = skyline.frame(s), p = skyline.lipAt(s, 1), k = terrace(s) - d; return [p[0] + f.out[0] * k, p[1] - 0.02, p[2] + f.out[2] * k]; }, mid = (VIEW[0] + VIEW[1]) / 2, face = (s) => { const f = skyline.frame(s); return Math.atan2(f.out[0], f.out[2]) * 180 / Math.PI; };
  const S = Array.from({ length: 10 }, (_, i) => VIEW[0] + 6 + i * 2.67), F = frames(S.map((s) => at(s, 0.35))), h = 0.42;
  b.sweep(F, [[0.28, -0.6], [0.28, h], [-0.28, h], [-0.28, 0]], { c: PAL.turquoise, mat: MAT.PAINT }, { smooth: false }); for (const a of [0.28, -0.28]) b.edge(F.map((f) => [f.p[0] + f.l[0] * a, f.p[1] + h, f.p[2] + f.l[2] * a]), { kind: 'ledge' });
  for (const [i, d] of [-6, 6].entries()) { const s = mid + d; b.at(...at(s, 1.7), face(s), () => { const st = { mat: MAT.METAL, surf: SURF.NORIDE }; b.cyl(0, 0, 0, 0.14, 1.15, 0.1, 6, { ...st, c: PAL.steelGreen }, { cap: false }); b.tube([[0, 1.24, -0.32], [0, 1.4, 0.42]], 0.17, { ...st, c: i ? PAL.stuccoCoral : PAL.mustard, solid: false }, { seg: 7 }); }); }
  b.at(...at(mid, 1.9), face(mid), () => bench(b, { c: PAL.woodDeck })); b.at(...at(mid - 11, 1.2), face(mid - 11) + 180, () => post(b, { h: 5, pool: 16 }));
  b.at(...at(VIEW[0] + 7, 2.6), face(VIEW[0] + 7) - 62, () => { for (const x of [-1.3, 1.3]) b.box(x - 0.06, 0, 0.03, x + 0.06, 2.9, 0.13, { c: PAL.steelGreen, mat: MAT.METAL }); b.at(0, 1.45, 0, () => b.sign({ text: 'SLOW DOWN\nLOOK AT THAT', w: 2.9, h: 1.4, res: 0.7, style: { bg: '#25a99f', fg: '#fff3d6', border: '#fff3d6', font: 'sans' } })); });
}

/** One hump, in place of the road's floor between its foot and its end. Its edges lie on the straight pieces of the kerbs, so nothing gapes. */
function hump(b, t, rows, road) {
  const W = skyline.floor, w = W - 1, edge = (s, a) => { let i = 0; while (i < rows.length - 2 && rows[i + 1] <= s) i++; const k = clamp((s - rows[i]) / (rows[i + 1] - rows[i]), 0, 1), p = skyline.floorAt(rows[i], a), q = skyline.floorAt(rows[i + 1], a); return p.map((v, j) => lerp(v, q[j], k)); };
  const at = (s, a) => { const p = edge(s, -W), q = edge(s, W), h = t.y(s) * clamp(W - Math.abs(a), 0, 1), u = skyline.frame(s).u; return p.map((v, j) => lerp(v, q[j], (a + W) / 2 / W) + u[j] * h); };
  for (const [S, style] of [[[t.foot, lerp(t.foot, t.arcEnd, 0.5), t.arcEnd, t.lip], { mat: MAT.PAINT, c: PAL.mustard }], [[t.lip, t.knee, t.mid, t.mid + 3.6, t.end], road]]) for (const [a, c] of [[-W, -w], [-w, w], [w, W]]) {
    const n = S.length - 1; b.grid(1, n, (u, v) => { const i = Math.min(n - 1, Math.floor(v * n)); return at(lerp(S[i], S[i + 1], v * n - i), lerp(a, c, u)); }, Math.abs(a + c) < 1 ? style : { ...style, c: PAL.stuccoCoral, mat: MAT.PAINT });
  }
}

export function buildSkyline(b) {
  const L = skyline.L, on = (s, m = 0) => HUMPS.some((t) => s > t.foot - m && s < t.end + m), rows = rowsFor([0, 20, 24, 27, 30, 47, 64, ...HUMPS.flatMap((t) => [t.foot, t.lip, t.mid, t.end]), MOUTH[0] - 3, MOUTH[0], MOUTH[0] + 0.06, MOUTH[1], MOUTH[1] + 6, 806, L], (s) => clamp(0.2 / Math.max(0.02, Math.abs(skyline.curve(s))), 2.8, 7));
  const kerb = () => ({ mat: MAT.CONCRETE, c: PAL.concreteWarm }), road = { mat: MAT.ASPHALT, c: PAL.asphalt };
  skyline.draw(b, rows, new Set(), [{ t: arc(-1), style: kerb }]); skyline.draw(b, rows, new Set(), [{ t: arc(1), style: kerb }]);
  let from = 0; for (const t of [...HUMPS, { foot: L }]) { skyline.draw(b, rows.filter((s) => s >= from && s <= t.foot), new Set(), [{ t: [-0.5, 0, 0.5], style: () => road }]); from = t.end; }
  HUMPS.forEach((t) => hump(b, t, rows, road));
  for (const sg of [1, -1]) for (const [a, z] of sg > 0 ? [[12, L - 22]] : [[12, MOUTH[0]], [MOUTH[1] + 8, L - 22]]) b.edge(skyline.lips(sg, a, z), { kind: 'coping', inward: skyline.inwards(sg, a, z) });
  skyline.shoulder(b, rows, 1, { cap: terrace, reach: 3.8 }); lookout(b);
  for (const [a, z] of [[0, MOUTH[0]], [MOUTH[1], L]]) skyline.shoulder(b, rows.filter((s) => s >= a && s <= z), -1, { cap: 0.7, reach: 3.8 });
  // centre line: long yellow dashes, a hair above the asphalt
  const paint = { c: PAL.laneYellow, mat: MAT.LANE, solid: false, detail: true };
  const dash = skyline.lay(rows);
  for (let s = 6; s < L - 6; s += 9) if (!on(s, 2) && !on(s + 4, 2)) { const row = rows.filter((r) => r > s + 0.15 && r < s + 3.85), cut = [s, ...(row.length ? row : Math.abs(skyline.curve(s + 2)) > 0.012 ? [s + 2] : []), s + 4]; for (let i = 1; i < cut.length; i++) b.poly([dash(cut[i], -0.09), dash(cut[i], 0.09), dash(cut[i - 1], 0.09), dash(cut[i - 1], -0.09)], paint); }
  // guard rails on the lip of every berm tall enough to need one
  for (const sg of [1, -1]) {
    let run = []; const h = (s) => berm(skyline, s, sg);
    const flush = () => { if (run.length > 4) guard(b, run.map((s) => { const p = skyline.lipAt(s, sg), f = skyline.frame(s); return [p[0] + f.out[0] * sg * 0.25, p[1] + 0.42, p[2] + f.out[2] * sg * 0.25]; })); run = []; };
    for (let s = 12; s < L - 20; s += 4.5) { if (h(s) > 0.95) run.push(s); else flush(); } flush();
  }
  for (const s of [70, 140, 210, 285, 360, 425, 535, 600, 670, 740, 800]) { const sg = skyline.curve(s) > 0 ? -1 : 1, { p, yaw } = skyline.side(s, sg, 0.6); b.at(...p, yaw, () => post(b, { h: 5.6, pool: 19, arm: 1.4 })); }
  const f = skyline.frame(21.6); b.spawn({ id: 'skyline', name: 'Skyline Drive', p: [f.p[0], f.p[1] + 0.02, f.p[2]], yaw: Math.atan2(f.t[0], f.t[2]) * 180 / Math.PI, desc: 'Two lanes, long bends and the whole city on one side.', icon: 'road', order: 15 });
  b.zone({ name: 'Skyline Drive', sub: 'Take the long way down', box: [60, -1, -500, 335, 110, -208] });
  b.guide(Array.from({ length: 200 }, (_, i) => skyline.point(8 + i * 4.1, 0)), { r: 6.5, k: 0.55 });
  // the first hump, the fastest of the upper ones and the big one before the last bends have names
  for (const [i, name, pts] of [[0, 'Speed Hump', 150], [3, 'No Overtaking', 300], [4, 'Low Flying', 400]]) { const t = HUMPS[i], box = (s0, s1, y0, y1) => { const q = [s0, (s0 + s1) / 2, s1].flatMap((s) => [skyline.lipAt(s, 1), skyline.lipAt(s, -1)]), m = (k, f) => f(...q.map((p) => p[k])); return [m(0, Math.min), m(1, Math.min) + y0, m(2, Math.min), m(0, Math.max), m(1, Math.max) + y1, m(2, Math.max)]; }; b.gap({ name, pts, a: box(t.lip - 2.5, t.lip + 4, -1, 5), b: box(t.lip + 6.5, t.end + 16, -1.5, 4) }); }
}

export function buildConnector(b) {
  const L = connector.L, rows = rowsFor([0, 2.5, 14, L - 12, L], () => 3.6), st = () => ({ mat: MAT.PAINT, c: PAL.stuccoButter });
  connector.draw(b, rows, new Set(), [{ t: arc(-1, 3), style: st }, { t: [-0.5, 0.5], style: () => ({ mat: MAT.CONCRETE, c: PAL.concreteWarm }) }, { t: arc(1, 3), style: st }]);
  for (const sg of [1, -1]) connector.shoulder(b, rows, sg, { cap: 0.4, reach: 3 });
  b.guide(Array.from({ length: 18 }, (_, i) => connector.point(2 + i * (L - 4) / 17, 0)), { r: 5, k: 1 });
}

/** The joke: a gravel escape ramp that is really a jump, and a dirt chute all the way down to Halsted. */
export function buildTruck(b) {
  const F = frames(TRUCK.up), W = 3.6, gravel = { mat: MAT.ROCK, surf: SURF.CONCRETE, c: 0xd9c3a0 };
  const first = F[0], edge = (u) => { const p = skyline.floorAt(lerp(MOUTH[0], MOUTH[1], u), -lerp(5.3, 4.8, Math.min(1, u * 8))); return [p[0], p[1] - 0.02, p[2]]; }, foot = (u) => { const a = lerp(-W, W, u); return [0, 1, 2].map((q) => first.p[q] + first.l[q] * a); };
  // mouth: tucked just under the open edge of the road to the square foot of the ramp
  const mouth = (u, v) => { const A = edge(u), B = foot(u), k = smooth(v); return [lerp(A[0], B[0], v), lerp(A[1], B[1], lerp(v, k, 0.6)), lerp(A[2], B[2], v)]; }; b.grid(8, 6, mouth, gravel);
  // ramp with a kicker at the end, in the same yellow as every jump on the hill
  const n = F.length - 1, lift = (i) => (i > n - 4 ? 0.045 * (i - n + 4) ** 2 : 0), top = F.map((f, i) => [f.p[0], f.p[1] + lift(i), f.p[2]]), G = frames(top), at = [0, 3, n - 4, n - 3, n - 2, n - 1, n], some = (a, c) => at.filter((i) => i >= a && i <= c).map((i) => G[i]);
  b.sweep(some(0, n - 4), [[W, 0], [-W, 0]], gravel); b.sweep(some(n - 4, n), [[W, 0], [-W, 0]], { mat: MAT.PAINT, c: PAL.mustard });
  for (const sg of [1, -1]) b.sweep(some(0, n), sg > 0 ? [[W + 3, -5], [W, 0]] : [[-W, 0], [-W - 3, -5]], { c: PAL.dirt, mat: MAT.ROCK }, { smooth: false });
  const e = G[n], P = (a, y) => [e.p[0] + e.l[0] * a - e.t[0] * 0.25, e.p[1] + y, e.p[2] + e.l[2] * a - e.t[2] * 0.25]; b.quad(P(W, -5), P(-W, -5), P(-W, -0.1), P(W, -0.1), { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.NORIDE });
  // the curl along the road's right edge carries on along the lane, so that whoever drifts out of the bend here gets the jump and not the ditch beside it
  const line = [...Array.from({ length: 6 }, (_, j) => mouth(0, j / 6)), ...some(0, n).map((f) => [0, 1, 2].map((q) => f.p[q] - f.l[q] * W))].map((p) => [p[0], p[2], p[1]]), far = line.reduce((t, q, i) => t + (i ? Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) : 0), 0);
  rim(b, line, { h: (u) => RIM.h * clamp((far - u) / 3, 0, 1), back: 2.4, c: PAL.concreteWarm, top: PAL.concrete });
  for (const k of [0.3, 0.6, 0.9]) { const f = G[Math.round(n * k)]; for (const [sg, d] of [[1, W + 0.35], [-1, W + 1.75]]) b.at(f.p[0] + f.l[0] * sg * d, f.p[1] - 0.5, f.p[2] + f.l[2] * sg * d, 0, () => { b.cyl(0, 0, 0, 0.09, 1.9, 0.09, 6, { c: PAL.flagRed, mat: MAT.PAINT, solid: false, detail: true }); }); }
  // gore: painted wedge filling the notch between the ramp and the road's own wall
  b.grid(6, 3, (u, v) => { const f = G[0], q = [f.p[0] + f.t[0] * u * 10, 0, f.p[2] + f.t[2] * u * 10], k = Math.min(n, u * 10 / 2), i = Math.min(n - 1, Math.floor(k)), y = lerp(G[i].p[1], G[i + 1].p[1], k - i), sk = skyline.frame(lerp(MOUTH[1], MOUTH[1] + 11, u)), c = skyline.lipAt(sk.s, -1), A = [q[0] + f.l[0] * W, y, q[2] + f.l[2] * W], B = [c[0] - sk.out[0] * 0.7 * u, c[1] - 0.02 * u, c[2] - sk.out[2] * 0.7 * u]; return [0, 1, 2].map((j) => lerp(A[j], B[j], v)); }, { c: PAL.stuccoCoral, mat: MAT.PAINT });
  { const f = skyline.frame(MOUTH[0] - 22), p = skyline.lipAt(f.s, -1); b.at(p[0] - f.out[0] * 1.5, p[1] - 0.3, p[2] - f.out[2] * 1.5, Math.atan2(f.t[0], f.t[2]) * 180 / Math.PI - 14, () => { for (const x of [-1.9, 1.9]) b.box(x - 0.07, 0, 0.03, x + 0.07, 3.9, 0.15, { c: PAL.steelGreen, mat: MAT.METAL, surf: SURF.NORIDE }); b.at(0, 1.9, 0, () => b.sign({ text: 'RUNAWAY TRUCKS\nTHIS WAY. SKATERS TOO.', w: 4.2, h: 2, style: { bg: '#f5b92e', fg: '#2b2540', border: '#2b2540', font: 'stencil' } })); }); }
  // chute: loose gravel, so it forgives a heavy landing. Where the flights come down it is far wider towards the outside, because fast riders fly straight on
  const D = frames(TRUCK.down), dirt = { mat: MAT.ROCK, surf: SURF.SOFT, c: 0xc98d5e }, flat = (s) => 1 - smoothstep(D.at(-1).s - 26, D.at(-1).s - 6, s), { wide } = TRUCK;
  const prof = (s) => { const w = wide(s), y = flat(s); return [[5.2, 1.1], [4.3, 0.5], [3.2, 0.12], [1.4, 0], [-1.4 - w * 0.5, 0], [-3.2 - w, 0.12], [-4.3 - w, 0.6], [-5.2 - w, 1.3]].map(([a, h]) => [a, h * y]); };
  b.sweep(D, prof, dirt);
  for (const sg of [1, -1]) { let A = null; const S = b._s({ c: PAL.dirt, mat: MAT.ROCK, surf: SURF.SOFT }); for (const f of D) { const [a, h] = prof(f.s).at(sg > 0 ? 0 : -1), p = [0, 1, 2].map((q) => f.p[q] + f.l[q] * a + f.u[q] * h), x = p[0] + f.l[0] * 5 * sg, z = p[2] + f.l[2] * 5 * sg, q = [x, Math.min(groundY(x, z) - 0.35, p[1] - 0.02), z], B = [b.vert(...p, f.l[0] * sg * 0.5, 0.86, f.l[2] * sg * 0.5, 0, f.s, S), b.vert(...q, f.l[0] * sg * 0.5, 0.86, f.l[2] * sg * 0.5, 5, f.s, S)]; if (A) { b.tri(A[0], A[1], B[1], S); b.tri(A[0], B[1], B[0], S); } A = B; } }
  const s = D[0], Q = (a, y) => [s.p[0] + s.l[0] * a, s.p[1] + y, s.p[2] + s.l[2] * a]; b.quad(Q(-5.2, -4), Q(5.2, -4), Q(5.2, 1.1), Q(-5.2, 1.1), { c: PAL.dirt, mat: MAT.ROCK });
  b.guide(TRUCK.down, { r: 14, k: 0.8 }); b.guide([skyline.floorAt(548, -3.9), skyline.floorAt(558, -4.4), edge(0.35), ...TRUCK.up], { r: 3.4, k: 0.8 });
  b.gap({ name: 'Runaway Truck', pts: 1200, a: [136, 44, -342, 150, 62, -330], b: [100, -1, -332, 140, 47, -207] });
}
