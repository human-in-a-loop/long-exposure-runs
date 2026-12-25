// The Park It Garage: five levels joined by ramps that all turn left on the way up, with a leap off the roof onto a big bank.
// Block frame: x -28..28, z -29..12 is the building; the bank fills the yard to the south.
import { MAT, SURF, PAL } from '../materials.js';
import { track } from '../kit.js';
import { deco, walls, awning } from './common.js';
import { lamp, palm } from '../props.js';

const LV = 3, N = 4, X0 = -28, X1 = 28, Z0 = -29, Z1 = 12, RX = 18, T = 0.3, IN = 0.25;
const COL = [PAL.turquoise, PAL.mustard, PAL.hotPink, PAL.cobalt];
/** Ramp k climbs from level k to k + 1: even ones along the south wall heading east, odd ones along the north wall heading west. */
const strip = (k) => (k % 2 ? [Z0 + IN, Z0 + 7.5] : [Z1 - 7.5, Z1 - IN]);

export function garage(b) {
  const floor = { c: PAL.concrete, mat: MAT.CONCRETE }, out = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]];
  for (let k = 1; k <= N; k++) {
    const [a, e] = strip(k - 1), d = k % 2 ? 1 : -1, h = [[-12 * d, a], [RX * d, a], [RX * d, e], [-12 * d, e]], y = k * LV;
    b.prism(out, y - T, y, { ...floor, c: k === N ? PAL.concreteWarm : PAL.concrete }, { holes: [h], bottom: true });
    // low walls round the hole: sit on them, grind them, hop them
    const g = d > 0 ? a - 0.3 : e, L = { c: COL[(k + 1) % 4], mat: MAT.PAINT, surf: SURF.CONCRETE }, q = [Math.min(-12 * d, RX * d), Math.max(-12 * d, RX * d)]; b.box(q[0], y, g, q[1], y + 0.45, g + 0.3, L, { grind: 'zZ' }); const x = -12 * d - (d > 0 ? 0.3 : 0); b.box(x, y, a, x + 0.3, y + 0.45, e, L);
  }
  for (let k = 0; k < N; k++) ramp(b, k);
  shell(b); columns(b); paint(b); leap(b); valet(b); dress(b);
}
function ramp(b, k) {
  const [a, e] = strip(k), d = k % 2 ? -1 : 1, y0 = k * LV, y1 = y0 + LV, S = { c: PAL.concreteCool, mat: MAT.CONCRETE }, M = { c: COL[k], mat: MAT.PAINT, surf: SURF.CONCRETE };
  const P = (t, z, dy = 0) => [lerpX(t, d), y0 + t * LV + dy, z];
  const turn = (q) => (d > 0 ? q : q.reverse()); b.poly(turn([P(0, e), P(1, e), P(1, a), P(0, a)]), S); b.poly(turn([P(0.1, a, -T), P(1, a, -T), P(1, e, -T), P(0.1, e, -T)]), { ...S, c: PAL.concreteDark, solid: false });
  const inner = d > 0 ? a : e, outer = d > 0 ? e : a, face = (z, s) => { const p = [[-RX * d, y0, z], [RX * d, y0, z], [RX * d, y1, z]]; b.poly((s > 0) === (d > 0) ? p : p.reverse(), M); }; face(inner, d > 0 ? -1 : 1); face(outer, d > 0 ? 1 : -1);
  b.quad([RX * d, y0, d > 0 ? e : a], [RX * d, y0, d > 0 ? a : e], [RX * d, y1 - T, d > 0 ? a : e], [RX * d, y1 - T, d > 0 ? e : a], M);
  // sloping guard on the street side
  const zo = d > 0 ? Z1 - IN : Z0 + IN, zi = d > 0 ? Z1 : Z0, W = { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE }, wall = (z, s) => { const p = [P(0, z, -T), P(1, z, -T), P(1, z, 0.95), P(0, z, 0.95)]; b.poly((s > 0) === (d > 0) ? p : p.reverse(), W); }; wall(zo, d > 0 ? -1 : 1); wall(zi, d > 0 ? 1 : -1); { const p = [P(0, Math.max(zo, zi), 0.95), P(1, Math.max(zo, zi), 0.95), P(1, Math.min(zo, zi), 0.95), P(0, Math.min(zo, zi), 0.95)]; b.poly(d > 0 ? p : p.reverse(), W); }
}
const lerpX = (t, d) => (-RX + 2 * RX * t) * d;

/** Street walls: cream bands with coloured lines. Openings: ways in on the ground, the valet jump on level 1, the leap off the roof. */
function shell(b) {
  const open = (k, s) => (k === 0 ? (s === 'w' ? [[4.4, 11.9], [-19, -11]] : s === 'e' ? [[-14, -4], [4.4, 11.9]] : s === 'n' ? [[-26, -20], [20, 26]] : [[20, 26]]) : k === 1 && s === 'w' ? [[-13, -4]] : k === N && s === 's' ? [[-7, 7]] : []);
  walls(b, [X0, Z0, X1, Z1], 'nsew', (L, s) => {
    const to = { s: (v) => v - X0, n: (v) => X1 - v, e: (v) => Z1 - v, w: (v) => v - Z0 }[s];
    for (let k = 0; k <= N; k++) {
      const y = k * LV, cuts = open(k, s).map((q) => q.map(to).sort((p, r) => p - r)).sort((p, r) => p[0] - r[0]); let x = 0;
      for (const [p, q] of [...cuts, [L, L]]) { if (p - x > 0.05) { b.box(x, y, -IN, p, y + 0.95, 0, { c: PAL.stuccoCream, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { grind: 'z' }); b.box(x, y + 0.5, 0, p, y + 0.72, 0.05, deco(COL[k % 4], MAT.PLAIN), { faces: 'ZYyxX' }); } x = q; }
      if (k) b.quad([0, y - T, 0.02], [L, y - T, 0.02], [L, y, 0.02], [0, y, 0.02], deco(PAL.white, MAT.CONCRETE));
    }
  });
}
function columns(b) {
  const C = { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE }, H = N * LV - T;
  for (const x of [-18.4, -6, 6, 18.4]) for (const z of [Z0 + 7.9, Z1 - 7.9]) for (let k = 0; k < N; k++) { b.box(x - 0.22, k * LV, z - 0.22, x + 0.22, (k + 1) * LV - T, z + 0.22, C, { faces: 'xXzZ' }); b.box(x - 0.24, k * LV + 0.5, z - 0.24, x + 0.24, k * LV + 1.3, z + 0.24, deco(COL[k], MAT.PLAIN, { detail: true }), { faces: 'xXzZ' }); }
  for (const x of [X0 + 0.3, X1 - 0.3]) for (const z of [Z0 + 0.3, -2, Z1 - 0.3]) b.box(x - 0.3, 0, z - 0.3, x + 0.3, H, z + 0.3, C, { faces: 'xXzZ' });
}
function paint(b) {
  const L = deco(PAL.white, MAT.LANE, { detail: true }), A = deco(PAL.mustard, MAT.LANE, { detail: true });
  for (let k = 0; k <= N; k++) { const y = k * LV + 0.014; for (const z of [Z0 + 9, Z1 - 13.5]) for (let i = 0; i < 9; i++) { const x = -14 + i * 3.4; if (k === N && Math.abs(x) < 9) continue; b.quad([x, y, z + 4.6], [x + 0.12, y, z + 4.6], [x + 0.12, y, z], [x, y, z], L); } }
  for (let k = 0; k < N; k++) { const [a, e] = strip(k), d = k % 2 ? -1 : 1, z = (a + e) / 2; for (let i = 0; i < 4; i++) { const t = 0.15 + i * 0.2, x = lerpX(t, d), y = (k + t) * LV + 0.02, s = 1.6 * d, dy = 1.6 / (2 * RX) * LV, p = [[x, y, z - 1], [x, y, z - 0.6], [x + s, y + dy, z], [x, y, z + 0.6], [x, y, z + 1], [x + s * 1.5, y + dy * 1.5, z]]; for (const q of [[p[1], p[0], p[5], p[2]], [p[2], p[5], p[4], p[3]]]) b.poly(d > 0 ? q.slice().reverse() : q, A); } }
  for (let i = 0; i < 5; i++) { const z = -14 + i * 5, y = N * LV + 0.016; b.poly([[-1.6, y, z + 1], [0, y, z + 2.6], [0, y, z + 1.6], [-1.6, y, z]], deco(PAL.hotPink, MAT.PAINT)); b.poly([[0, y, z + 2.6], [1.6, y, z + 1], [1.6, y, z], [0, y, z + 1.6]], deco(PAL.hotPink, MAT.PAINT)); }
}
/** Roof to bank: 3 m hole, 2 m drop at the lip, then 38 degrees all the way down. The bottom is a mattress for people who overcook it. */
function leap(b) {
  const w = 8, y = N * LV - 2, z = Z1 + 3, t = track(z, y, 0).line(0.5).arc(-38, 3), k = t.pts.length; t.lineToY(1.75).arc(0, 8).lineToZ(31.4);
  const P = t.pts, soft = P.findIndex((p) => p[1] < 3.2), end = P[P.length - 1]; for (const p of P) p[1] = Math.max(0.02, p[1] - end[1] + 0.02);
  const S = { c: PAL.stuccoSky, mat: MAT.PAINT }, side = { c: PAL.turquoise, mat: MAT.BRICK };
  b.profile(-w, w, P.slice(0, soft + 1), { style: S, sideStyle: side, ends: false }); b.profile(-w, w, P.slice(soft), { style: { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.SOFT }, sideStyle: { c: PAL.plum, mat: MAT.PLAIN }, ends: false });
  const [z0, y0] = P[0]; b.quad([w, 0, z0], [-w, 0, z0], [-w, y0, z0], [w, y0, z0], { c: PAL.turquoise, mat: MAT.BRICK }); for (const s of [-1, 1]) b.edge(P.slice(0, -8).map((p) => [s * w, p[1], p[0]]), { kind: 'ledge' });
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], e = P[i + 1]; for (const x of [-w, w - 0.5, -0.25]) b.quad([x, a[1] + 0.015, a[0]], [x, e[1] + 0.015, e[0]], [x + 0.5, e[1] + 0.015, e[0]], [x + 0.5, a[1] + 0.015, a[0]], deco(PAL.white, MAT.PAINT)); }
  b.box(-7.05, N * LV - 0.14, Z1 - 0.05, 7.05, N * LV + 0.01, Z1 + 0.05, deco(PAL.mustard, MAT.METAL), { faces: 'xXYyZ' });
  b.gap({ name: 'Exit Through the Roof', pts: 2000, a: [-7.5, N * LV - 0.3, Z1 - 5, 7.5, N * LV + 1, Z1 + 0.6], b: [-w, -0.3, z0, w, y0 + 0.5, 34] });
  b.gap({ name: 'Wrong Turn', pts: 700, a: [-RX, N * LV - 0.3, Z0 + 7, 12, N * LV + 1.6, Z0 + 13], b: [-RX, 9, Z0, 14, 11.8, Z0 + 7.6] });
}
/** Level 1, west side: roll out over the doorman's awning. */
function valet(b) {
  walls(b, [X0, Z0, X1, Z1], 'w', () => { awning(b, 15.4, 25.4, { y: 1.9 + 0.35, rise: 0.6, out: 3.6, c: PAL.cobalt, c2: PAL.stuccoCream, n: 13 }); });
  b.gap({ name: 'Valet Parking', pts: 700, a: [X0 - 0.7, LV - 0.3, -13.5, X0 + 8, LV + 1, -3.5], b: [X0 - 14, -0.4, -16, X0 - 0.2, LV - 0.05, -1] });
}
function dress(b) {
  const y = N * LV, neon = { bg: '#26222e', fg: '#ffd34d', border: '#ff4f8b', neon: true }; b.at(X0 - 0.2, 0, 7.5, 90, () => { b.box(-2.7, y + 1.4, -0.35, 2.7, y + 8.4, -0.05, deco(PAL.ink, MAT.METAL)); b.at(0, y + 1.6, -0.37, () => b.sign({ text: 'PARK\nIT', w: 5, h: 6.6, style: neon, back: false })); }); b.box(X0, y, 5, X0 + 0.4, y + 8, 10, deco(PAL.steel, MAT.METAL), { faces: 'Xz' }); b.glow({ p: [X0 - 1, y + 5, 7.5], c: PAL.mustard, r: 9, pool: 0 });
  for (const [x, z, a] of [[-26.5, -8, 90], [26.5, -8, 270]]) b.at(x, y, z, a, () => lamp(b, { h: 5.5, kind: 'cobra', c: PAL.steel })); for (let k = 0; k < N; k++) for (const x of [-22, 22]) { b.box(x - 1, (k + 1) * LV - T - 0.08, -8.7, x + 1, (k + 1) * LV - T, -8.3, deco(0xfff0c8, MAT.GLOW, { detail: true }), { faces: 'xXzZy' }); }
  for (const [x, yy] of [[-22, 0], [22, LV], [-22, 2 * LV]]) b.glow({ p: [x, yy + 2.5, -8.5], c: 0xfff0c8, r: 1.4, pool: 14 }); for (const s of [-1, 1]) b.at(s * 20, 0, 21, () => palm(b, { h: 9, seed: 71 + s })); b.glow({ p: [0, 1, 27], c: PAL.hotPink, r: 0.01, pool: 14 });
  b.box(20, y, -26, 27, y + 3, -22, { c: PAL.stuccoCream, mat: MAT.CONCRETE, surf: SURF.NORIDE }); b.box(19.8, y + 3, -26.2, 27.2, y + 3.25, -21.8, deco(COL[2]));
  b.spawn({ id: 'garage', name: 'Park It Garage', p: [0, y, -17], yaw: 0, desc: 'Top deck. Push, then lean back.', icon: 'garage', order: 19 }); b.zone({ name: 'Park It Garage', sub: 'First hour free, last hour free', box: [X0 - 1, -0.5, Z0 - 1, X1 + 1, 22, 31] });
}
