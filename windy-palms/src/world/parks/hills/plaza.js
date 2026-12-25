// Serpent Plaza: the run-out at the foot of the hill, wrapped by one long wall that turns you round and sends you back.
import { MAT, SURF, PAL } from '../../materials.js';
import { PLOTS, DOME } from '../../layout.js';
import { frames, spline, resample, circle } from '../../kit.js';
import { palm, bench } from '../../props.js';
import { agave, post, rim, RIM } from './bits.js';
import { serpent, S_END } from './serpent.js';
import { DEG, lerp, smoothstep, smooth } from '../../../core/math.js';

const P = PLOTS.serpentPlaza, K = 9, Z0 = -203;
/** Foot of the wall: from the Serpent's left lip down the east side, across the south end and up the west corner. */
const FOOT = (() => {
  const raw = [...spline([[-74.4, 0, Z0], [-73.6, 0, -194], [-69.4, 0, -183], [-63.6, 0, -172], [-59.6, 0, -160]], 1)], turn = (cx, cz, r, a0, a1) => { for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10) * DEG; raw.push([cx + r * Math.sin(a), 0, cz + r * Math.cos(a)]); } };
  turn(-70.5, -153, 12, 82, 0); turn(-90.5, -153, 12, 0, -90); raw.push([-102.5, 0, -157]); return resample(raw, 2.3);
})(), LEN = (() => { let l = 0; for (let i = 1; i < FOOT.length; i++) l += Math.hypot(FOOT[i][0] - FOOT[i - 1][0], FOOT[i][2] - FOOT[i - 1][2]); return l; })();
const start = serpent.hl(S_END);
/** Wall section at distance s: radius and height swell into the catcher, then die away at the west end. */
const sec = (s) => { const k = smoothstep(14, 52, s), R = lerp(4, 8, k), h = lerp(start, 6.3, k) * (1 - 0.72 * smoothstep(LEN - 15, LEN, s)); return { R, h, th: Math.acos(1 - h / R) }; };
const wall = (s) => { const { R, th } = sec(s); return Array.from({ length: K + 1 }, (_, i) => { const a = th * (K - i) / K; return [R * Math.sin(a), R * (1 - Math.cos(a))]; }); };

export function buildPlaza(b) {
  const F = frames(FOOT), at = (f, a, y) => [f.p[0] + f.l[0] * a, y, f.p[2] + f.l[2] * a], lip = F.map((f) => wall(f.s)[0]), DECK = 2;
  // the wall in broad colour bands, like the Serpent's flanks running out into the plaza
  const cols = [PAL.turquoise, PAL.white, PAL.stuccoCoral, PAL.white, PAL.mustard, PAL.white]; for (let i = 0; i < F.length - 1; i += 5) b.sweep(F.slice(i, i + 6), wall, { c: cols[(i / 5) % 6], mat: MAT.PAINT });
  b.sweep(F, (s, i) => [[lip[i][0] + DECK, lip[i][1]], lip[i]], { c: PAL.concreteWarm, mat: MAT.CONCRETE }, { smooth: false });
  b.sweep(F, (s, i) => [[lip[i][0] + DECK, 0], [lip[i][0] + DECK, lip[i][1]]], { c: PAL.stuccoCoral, mat: MAT.CONCRETE }, { smooth: false });
  b.coping(F.map((f, i) => at(f, ...lip[i])), F.map((f) => [-f.l[0], -f.l[2]]), { draw: false });
  b.tube(F.map((f, i) => at(f, lip[i][0], lip[i][1] - 0.02)), 0.07, { c: PAL.steelCoping, mat: MAT.METAL, solid: false }, { seg: 3 });
  for (const [i, e] of [[0, 1], [F.length - 1, -1]]) { const f = F[i], w = wall(f.s), pts = [...w.map(([a, y]) => at(f, a, y)), at(f, lip[i][0] + DECK, 0), at(f, lip[i][0] + DECK, lip[i][1])]; const body = [...w.map(([a, y]) => at(f, a, y))].reverse(); for (let k = 0; k < K; k++) { const q = [body[k], body[k + 1], [body[k + 1][0], 0, body[k + 1][2]], [body[k][0], 0, body[k][2]]]; b.poly(e > 0 ? q : q.reverse(), { c: PAL.stuccoCoral, mat: MAT.CONCRETE }); } const d = [pts[0], pts.at(-1), pts.at(-2), [pts[0][0], 0, pts[0][2]]]; b.poly(e > 0 ? d : d.reverse(), { c: PAL.stuccoCoral, mat: MAT.CONCRETE }); }
  // floor inside the wall, floor outside it
  const foot = FOOT.map((p) => [p[0], p[2]]), back = F.map((f, i) => { const p = at(f, lip[i][0] + DECK, 0); return [p[0], p[2]]; }), x0 = P.x0, x1 = P.x1, z0 = P.z0, z1 = P.z1, floor = { c: PAL.concreteWarm, mat: MAT.CONCRETE };
  const endB = back.at(-1);
  b.deck([...foot, endB, [x0, endB[1]], [x0, z0], [-88.97, z0], [-88.97, Z0]], [], 0, floor);
  b.deck([[-71.2, z0], [x1, z0], [x1, z1], [x0, z1], [x0, endB[1]], ...back.slice().reverse(), [-71.2, Z0]], [], 0, { c: PAL.sidewalk, mat: MAT.CONCRETE });
  b.guide(F.slice(2, 15).map((f) => at(f, -4.2, 0)), { r: 5, k: 0.35 });

  // low rim along the open west side: whoever comes flying back off the catcher gets one more turn here instead of a house front, and from the street it is a way in with a hop
  rim(b, Array.from({ length: 9 }, (_, i) => [-108.9, -193 + i * 3.6]), { h: (u) => RIM.h * smooth(Math.min(u, 28.8 - u) / 4.5), n: 6, top: PAL.stuccoCoral });

  // painted tongue: forked stripe running from the Serpent towards the catcher
  const paint = (pts, c) => b.poly(pts.map(([x, z]) => [x, 0.02, z]).reverse(), { c, mat: MAT.LANE, solid: false });
  paint([[-80.9, -202], [-79.1, -202], [-79.1, -166], [-80.9, -166]], PAL.hotPink); paint([[-80.9, -166], [-79.1, -166], [-74.6, -153.5], [-76.4, -153]], PAL.hotPink); paint([[-80.9, -166], [-79.1, -166], [-83.6, -153], [-85.4, -153.5]], PAL.hotPink);

  // west side: a mellow street section. A long snake-shaped ledge with a friendly face (tail towards the catcher, so nobody meets the head at speed), pads, a rail and a hip
  const snake = spline(Array.from({ length: 13 }, (_, i) => [-98.5 + 2.3 * Math.sin(i * 0.95), 0, -174.5 - i * 2.1]), 1.05), S = frames(snake), hw = 0.55, sh = (s) => 0.44 * smoothstep(-0.6, 1.6, s);
  for (let i = 0; i < S.length - 1; i += 2) b.sweep(S.slice(i, i + 3), (s) => [[hw + 0.45, 0], [hw, sh(s)], [0, sh(s) * 1.12], [-hw, sh(s)], [-hw - 0.45, 0]], { c: (i >> 1) & 1 ? PAL.stuccoCoral : PAL.turquoise, mat: MAT.PAINT }, { smooth: false });
  for (const s of [hw, -hw]) b.edge(S.slice(1).map((f) => at(f, s, sh(f.s))), { kind: 'ledge' });
  const head = S.at(-1); b.at(head.p[0], 0, head.p[2], Math.atan2(head.t[0], head.t[2]) / DEG, () => {
    b.with({ c: PAL.turquoise, mat: MAT.PAINT, surf: SURF.NORIDE }, () => b.grid(10, 5, (u, v) => { const a = u * 360 * DEG, q = v * Math.PI / 2, x = Math.cos(q) * Math.sin(a), y = Math.sin(q), z = Math.cos(q) * Math.cos(a); return [x * 1.15, y * 0.95, 0.9 + z * 1.5, x, y, z]; }, undefined, { closeU: true }));
    for (const s of [-1, 1]) { b.with({ solid: false, mat: MAT.PLAIN, c: PAL.white }, () => b.grid(7, 4, (u, v) => { const a = u * 360 * DEG, q = v * Math.PI, x = Math.sin(q) * Math.sin(a), y = Math.cos(q), z = Math.sin(q) * Math.cos(a); return [s * 0.55 + x * 0.32, 0.95 + y * 0.36, 1.35 + z * 0.32, x, y, z]; }, undefined, { closeU: true })); b.at(s * 0.58, 1, 1.63, 0, () => b.cyl(0, -0.12, 0, 0.13, 0.12, 0.13, 6, { c: PAL.ink, mat: MAT.PLAIN, solid: false })); }
    b.poly([[-0.09, 0.3, 2.3], [0.09, 0.3, 2.3], [0.09, 0.05, 3.1], [-0.09, 0.05, 3.1]].reverse(), { c: PAL.hotPink, mat: MAT.PLAIN, solid: false });
  });
  b.at(-105.2, 0, -190, 0, () => b.ledge({ w: 2.8, h: 0.23, len: 9, style: { c: PAL.mustard, mat: MAT.PAINT }, trim: PAL.white }));
  b.at(-91.6, 0, -192, 0, () => b.rail([[0, 0.38, 0], [0, 0.38, 7]], { c: PAL.hotPink, posts: 3.4 }));
  b.at(-105.5, 0, -174.4, 0, () => b.funbox({ w: 3.4, h: 0.62, up: 2.4, top: 2.6, down: 2.4, side: 1.1, style: { c: PAL.stuccoCoral, mat: MAT.PAINT } }));

  // street corner behind the wall: sign, palms, benches
  for (const [x, z, s] of [[-51, -201, 1], [-57.5, -195.5, 2], [-50.5, -189, 3], [-98, -204.6, 4], [-110, -160.5, 5]]) b.at(x, 0, z, s * 70, () => { b.cyl(0, 0, 0, 1.3, 0.42, 1.3, 12, { c: PAL.white, mat: MAT.CONCRETE }, { cap: false, grind: true }); b.at(0, 0.36, 0, () => { b.deck(circle(1.3, 12), [], 0, { c: PAL.dirt, mat: MAT.GRASS }); palm(b, { h: 8 + s % 3, seed: s + 40, lean: 1.2, fronds: 9 }); agave(b, { r: 0.7, seed: s, n: 6 }); }); });
  b.at(-60.5, 0, -203.5, 0, () => bench(b, { c: PAL.woodDeck }));
  b.at(-60, 0, -200.4, 0, () => { b.box(-5.2, 0, 0.05, 5.2, 0.5, 0.75, { c: PAL.turquoise, mat: MAT.PAINT }, { grind: 'zZ' }); for (const x of [-4.4, 4.4]) b.box(x - 0.15, 0.5, 0.3, x + 0.15, 1, 0.5, { c: PAL.white, solid: false }); b.at(0, 0.9, 0.4, 0, () => b.sign({ text: 'SERPENT PLAZA', w: 9.6, h: 1.7, both: true, style: { bg: '#25c0b7', fg: '#fff3d6', border: '#fff3d6', font: 'block' }, glow: true })); });
  for (const [x, z, yaw] of [[-92.5, -204.5, 90], [-111.8, -206, 45], [-111.8, -153, 100], [-68, -204.6, 0], [-48.4, -172, 270]]) b.at(x, 0, z, yaw, () => post(b, { h: 5.4, pool: 15 }));
  for (const k of [0.45, 0.62, 0.8]) { const i = Math.round(k * (F.length - 1)), p = at(F[i], lip[i][0] + 1.7, lip[i][1]); b.at(...p, Math.atan2(-F[i].l[0], -F[i].l[2]) / DEG, () => post(b, { h: 3.6, pool: 16 })); }

  // the pad waits where the rim lets go of you: hold push and you are back at the top for another go
  b.lift({ p: [-109.2, 0.02, -199.5], r: 2.3, to: [DOME.x, DOME.y + 0.05, DOME.z + 9], yaw: 0, label: 'Up to the Dome' });
  b.zone({ name: 'Serpent Plaza', sub: 'Where the hill lets go', box: [x0, -1, z0, x1, 40, z1] });
}
