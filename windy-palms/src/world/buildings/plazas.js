// What stands on the plazas between the buildings: painted ground, trees, planters, benches, city flags and a few parked cars.
import { MAT, PAL } from '../materials.js';
import { BLOCKS, KERB } from '../layout.js';
import { TAU } from '../../core/math.js';
import { palm, tree, bench, planter, cone, flag, bush } from '../props.js';
import { deco, CORAL } from './common.js';
import { CARS } from './cars.js';

/** Painted ground: rings, a sunburst or waves. Flat, only for the eye. */
function art(b, kind, R, [c0, c1, c2]) {
  // bands side by side, never one on top of the other: two flat colours a few millimetres apart shimmer from afar
  const L = (c) => deco(c, MAT.LANE), ring = (r, q, c, n = 20) => { const P = (l) => Array.from({ length: n }, (_, i) => [l * Math.sin(i * TAU / n), l * Math.cos(i * TAU / n)]); b.deck(P(r), q ? [P(q)] : [], 0.014, L(c)); };
  if (kind === 'rings') { ring(R, R * 0.7, c0); ring(R * 0.7, R * 0.38, c1); ring(R * 0.38, 0, c2); }
  if (kind === 'sun') { for (let i = 0; i < 16; i++) { const a = i * TAU / 16, w = 0.12, q = i % 2 ? R : R * 0.78; b.deck([[R * 0.46 * Math.sin(a - w), R * 0.46 * Math.cos(a - w)], [q * Math.sin(a), q * Math.cos(a)], [R * 0.46 * Math.sin(a + w), R * 0.46 * Math.cos(a + w)]], [], 0.014, L(i % 2 ? c0 : c1)); } ring(R * 0.42, R * 0.3, c2); ring(R * 0.3, 0, c0); }
  if (kind === 'waves') for (let k = 0; k < 4; k++) { const f = (x) => (k - 1.5) * R * 0.36 + Math.sin(x * 0.9) * 0.7, n = 18, P = []; for (let i = 0; i <= n; i++) { const x = -R + 2 * R * i / n; P.push([x, f(x)]); } b.deck([...P, ...P.map(([x, z]) => [x, z + R * 0.17]).reverse()], [], 0.014, L([c0, c1, c2, c0][k])); }
}
/** The city flag, our own: half a sun going down on a pink evening, over a turquoise lake. */
function cityFlag(b, h = 9) {
  flag(b, { h, w: 2.8, colors: [PAL.plum, PAL.hotPink, PAL.turquoise] }); const y = h - 0.2 - h * 0.17 * 2 / 3;
  for (const s of [-1, 1]) { const P = Array.from({ length: 9 }, (_, i) => { const a = i * Math.PI / 8; return [1.35 + 0.62 * Math.cos(a), y + 0.62 * Math.sin(a), s * 0.12 + 0.02]; }); b.poly(s > 0 ? P : P.reverse(), deco(PAL.mustard)); }
}
/** Everything that stands on the plazas and roofs of the blocks. */
export function plazas(b) {
  for (const [x, y, z, a, t, c] of [[-260.5, 12, 235.5, 90, 'dumpling', PAL.hotPink], [-219.8, 12, 236, 285, 'plank', PAL.turquoise], [-228.7, 6, 240.8, 0, 'breadbox', PAL.mustard], [-228.7, 0, 240.8, 0, 'dumpling', PAL.cobalt], [-252.3, 0, 222.3, 180, 'breadbox', PAL.flagRed], [-104, 0, 165.8, 180, 'plank', PAL.hotPink], [-97, 0, 165.8, 180, 'dumpling', PAL.mustard], [-86, 0, 165.8, 0, 'breadbox', PAL.turquoise]]) b.at(x, KERB + y, z, a, () => CARS[t](b, c));
  const at = (id, L) => { const B = BLOCKS.find((q) => q.id === id); b.at((B.x0 + B.x1) / 2, KERB, (B.z0 + B.z1) / 2, () => L.forEach(([x, z, y, fn, yaw = 0]) => b.at(x, y, z, yaw, () => fn()))); };
  const P3 = [PAL.hotPink, PAL.mustard, PAL.turquoise], tr = (s, c) => () => tree(b, { seed: s, h: 5.4, r: 1.8, c }), pl = (s, w = 3) => () => planter(b, { w, d: 1.4, h: 0.5, plant: 'tree', seed: s, c: PAL.concreteWarm }), bn = (c) => () => bench(b, { len: 2.2, c });
  at('C4R1', [[-20, 23.5, 0, () => art(b, 'sun', 4.6, [PAL.mustard, PAL.tangerine, PAL.hotPink])], [7.6, -1, 2.04, pl(2)], [-25.8, -1, 2.04, pl(3)]]);
  at('C5R1', [[4, 12, 0, () => art(b, 'waves', 9, [PAL.turquoise, PAL.white, PAL.hotPink])], [-12.6, 3.6, 0, tr(11)], [18.4, -0.4, 0, pl(4)], [27.5, 7, 0, tr(12, 0x86994a)], [27.6, 11, 0, bn(PAL.hotPink), 90]]);
  at('C4R2', [[-27, 3.4, 1.53, tr(21)], [17.4, -27.8, 1.53, pl(22)], [-27, 15.6, 1.53, tr(23, 0x86994a)], [-7, 4.2, 1.53, bn(PAL.turquoise)], [-9.6, 21, 0, () => cityFlag(b, 10)], [-7.4, 21, 0, () => cityFlag(b, 10)], [25.6, 25.4, 0, () => art(b, 'rings', 2.8, P3)]]);
  at('C5R2', [[23, 19.5, 0, () => art(b, 'sun', 6, [CORAL, 0xffb08a, PAL.ink])], [-21.5, 15.5, 0, tr(31, 0xb98a3f)], [21, 9.5, 0, bn(PAL.ink), 90], [-19, -17.5, 0, tr(32, 0xb98a3f)], [17.5, -16.8, 0, pl(33)], [-21, 9.6, 0, pl(34), 90]]);
  at('C3R2', [[-10, 17, 0, () => art(b, 'waves', 6, [PAL.mustard, PAL.lime, PAL.tangerine])], [6, -26, 0, tr(41, 0x86994a)], [10, -20, 0, () => art(b, 'rings', 4, [PAL.lime, PAL.mustard, PAL.white])], [-4.5, 26, 0, tr(42)], [4, -19, 0, bn(PAL.mustard), 90]]);
  at('C5R3', [[-24.5, 14, 2.04, pl(51)], [23, -20, 2.04, () => art(b, 'rings', 4.4, [PAL.turquoise, PAL.white, PAL.cobalt])], [22, -1, 2.04, tr(53)], [-25, 1, 2.04, tr(54, 0x5f8a4a)], [14, -14.8, 2.04, bn(PAL.turquoise)]]);
  at('C2R3', [[8, -21, 0, () => art(b, 'waves', 8, [PAL.cobalt, PAL.white, PAL.mustard])], [24.6, 3.2, 0, tr(61)], [-9.9, -21, 0, pl(62), 90], [8, 6.6, 0, bn(PAL.hotPink)], [27.6, -8, 0, pl(63), 90]]);
  at('C6R2', [[-6, 13, 0, () => art(b, 'rings', 5, [PAL.tangerine, PAL.stuccoCream, PAL.plum])], [13.9, 8, 0, tr(71)], [13.9, 23, 0, tr(72, 0x86994a)], [-12.6, 20, 0, bn(PAL.cobalt), 90]]);
  at('C7R2', [[2, 23, 0, () => art(b, 'sun', 5, P3)], [-7, 12, 0, tr(81)], [11.6, 20, 0, bn(PAL.turquoise), 90], [21, -11.6, 0, pl(82)]]); at('C2R1', [[-14, -3.9, 0, pl(83)], [25.5, -6.4, 0, tr(84)]]); at('C2R2', [[-14, 7, 0, tr(85, 0xb98a3f)], [6, -11.6, 0, bn(PAL.mustard)]]);
  at('C4R4', [[-3, -8.6, 0, () => art(b, 'rings', 3.6, P3)], [6.4, 15, 0, tr(86)], [24, -8.6, 0, pl(87)]]); at('C3R4', [[13.4, 13, 0, pl(88), 90], [-21.5, -7.5, 0, tr(89)], [10.8, -12, 0, tr(90)]]); at('C5R4', [[24, -14.4, 0, tr(91)]]);
  at('C1R1', [[-21, -9, 1.19, () => palm(b, { h: 8, seed: 201 })], [-21, 9, 1.19, () => palm(b, { h: 8, seed: 202 })], [-26.2, -11.5, 0, () => cityFlag(b, 9)], [-26.2, 11.5, 0, () => cityFlag(b, 9)], [27, -22, 0, tr(203)]]);
  at('C1R2', [[-22, 25.5, 0, () => palm(b, { h: 9, seed: 204 })], [11, 20, 0, tr(205)], [-6, -10, 0, bn(PAL.hotPink)]]); at('C1R3', [[-21.6, 12.4, 0, () => palm(b, { h: 9, seed: 206 })], [10.5, 20, 0, tr(207)]]); at('C1R4', [[6.4, -9, 0, tr(208)], [5, 8, 0, () => art(b, 'waves', 3.6, [PAL.turquoise, PAL.white, PAL.hotPink])], [-15, 32.4, 0, () => cityFlag(b, 9)]]);
  at('C7R3', [[-25, -19, 0, () => cityFlag(b, 10)], [-25, 19, 0, () => cityFlag(b, 10)], [-14, 26, 0, () => palm(b, { h: 10, seed: 209 })]]); at('C7RV', [[-23.8, -9.2, 0, () => palm(b, { h: 10, seed: 210 })], [-23.8, 13, 0, () => palm(b, { h: 11, seed: 211 })], [-13.4, 0, 0, bn(PAL.mustard), 90], [-14.6, 9.5, 0, () => cityFlag(b, 9)]]);
  at('C1R5', [[-20, 28.5, 0, () => palm(b, { h: 10, seed: 212 })], [15.5, 29.5, 0, () => palm(b, { h: 11, seed: 213 })], [14.4, 14, 0, () => { for (const z of [0, 0.9, 1.8]) b.at(0, 0, z, () => cone(b)); }], [15.6, 24.5, 0, () => { for (const [x, z] of [[0, 0], [-0.6, 1.4]]) b.at(x, 0, z, () => bush(b, { r: 0.8, seed: x + 3 })); }]]);
}
