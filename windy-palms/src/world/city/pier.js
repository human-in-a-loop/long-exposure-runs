// Pacifigan Pier: a wide timber deck with striped booths, the legs of the big wheel, and a moving walkway that runs out of pier.
import { MAT, SURF, PAL } from '../materials.js';
import { transition, shade, mixCol } from '../kit.js';
import { bench } from '../props.js';
import { rng } from '../../core/math.js';
import { PIER as P, WHEEL, beachY } from '../layout.js';
import { sheet, span, spanCuts, markPoly, disc, face, bar, railing, lantern, ribbon, arrow, bend, loft, patch } from './util.js';

const MID = (P.z0 + P.z1) / 2, CUT = { x: -404, z: -138 };                           // the deck stops short here so the kicker reaches open water
const RAFT = { x0: -427, x1: -404.5, z0: -137.2, z1: -123.4, y: -5.5 }, KICK = { z: -130.3, w: 7, h: 1, angle: 26 }, HOP = { x: -325.6, h: 0.5, angle: 20 };
const runUp = ({ h, angle }) => h / (1 - Math.cos(angle * Math.PI / 180)) * Math.sin(angle * Math.PI / 180), EDGE = CUT.x + 0.4 + runUp(KICK);
/** The walkway: straight from the gate, then a bend that takes it past the legs and the lowest cabins of the wheel to the end of the pier. */
const WAY = [[P.x1 - 1, MID], [-340, MID], ...bend(-343, MID, -373, KICK.z, 7), [EDGE, KICK.z]];

export function buildPier(b) {
  const wood = { mat: MAT.WOOD, c: PAL.woodDeck }, xs = spanCuts(P.x0, P.x1, 12, [CUT.x]), zs = spanCuts(P.z0, P.z1, 12, [CUT.z]);
  sheet(b, xs, zs, 0, wood, { color: (i, j) => mixCol(PAL.woodDeck, PAL.woodPly, ((i * 3 + j * 5) % 4) * 0.16), skip: (x0, z0, x1, z1) => x1 <= CUT.x + 1e-6 && z0 >= CUT.z - 1e-6 });
  const rim = [[P.x1, P.z1], [CUT.x, P.z1], [CUT.x, CUT.z], [P.x0, CUT.z], [P.x0, P.z0], [P.x1, P.z0]]; face(b, rim, -0.7, 0, { mat: MAT.WOOD, c: shade(PAL.woodDeck, 0.6) }, -1);
  b.quad([P.x0, -0.7, P.z0], [P.x1, -0.7, P.z0], [P.x1, -0.7, CUT.z], [P.x0, -0.7, CUT.z], { ...wood, c: shade(PAL.woodDeck, 0.4), solid: false }); b.quad([CUT.x, -0.7, CUT.z], [P.x1, -0.7, CUT.z], [P.x1, -0.7, P.z1], [CUT.x, -0.7, P.z1], { ...wood, c: shade(PAL.woodDeck, 0.4), solid: false });
  for (const x of span(P.x0 + 1, P.x1 - 14, 14)) for (const z of [P.z0 + 1, MID - 9, MID + 9, P.z1 - 1]) { if (x < CUT.x && z > CUT.z) continue; b.cyl(x, Math.min(-7, beachY(x) - 1), z, 0.34, -0.7, 0.34, 6, { mat: MAT.WOOD, c: shade(PAL.palmTrunk, 0.75), solid: false }, { cap: false }); }
  walkway(b); rails(b); entrance(b); booths(b); bunting(b); wheel(b); skate(b); plunge(b);
  b.spawn({ id: 'pier', name: 'Pacifigan Pier', p: [-309, 0.015, MID], yaw: 270, desc: 'A moving walkway, a big wheel and not enough pier', icon: 'wheel', order: 14 }); b.zone({ name: 'Pacifigan Pier', sub: 'Please do not feed the lake', box: [P.x0 - 4, -6.4, P.z0, P.x1, 30, P.z1] });
}
/** Slick steel laid on the planks. It carries a board along by itself, over a little kicker on to a rail, and then to the big one. */
function walkway(b) {
  const lip = HOP.x - runUp(HOP), steel = { solid: true, detail: false, mat: MAT.PAINT, surf: SURF.NORIDE }, A = [WAY[0], [HOP.x, MID]], B = [[lip - 0.05, MID], ...WAY.slice(1)]; for (const L of [A, B]) { ribbon(b, L, 3.8, PAL.turquoise, 0.015, 0, steel); for (const o of [-2.05, 2.05]) ribbon(b, L, 0.3, PAL.mustard, 0.018, o, { mat: MAT.PAINT }); }
  b.at(HOP.x, 0, MID, 270, () => { b.kicker({ w: 3.4, h: HOP.h, angle: HOP.angle, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.PAINT, c: PAL.white } }); const z = runUp(HOP) + 0.5; b.rail([[0, 0.62, z], [0, 0.62, z + 9]], { c: PAL.hotPink, square: true, r: 0.045, posts: 4.5 }); });
  b.guide(WAY.map((p) => [p[0], 0, p[1]]), { r: 3.6, k: 0.9, h: 2 });
  for (const [i, x] of [-311, -317, -323, -349, -358, -367, -376, -384, -392, -397].entries()) { const j = Math.max(1, WAY.findIndex((p) => p[0] <= x)), p = WAY[j - 1], q = WAY[j], t = (x - p[0]) / (q[0] - p[0]); b.at(x, 0, p[1] + (q[1] - p[1]) * t, Math.atan2(q[0] - p[0], q[1] - p[1]) * 180 / Math.PI, () => arrow(b, i & 1 ? PAL.white : PAL.hotPink, 1.1, 0.034)); }
}
function rails(b) {
  const e = 0.2, o = { h: 0.66, c: PAL.white, post: 4 }; railing(b, [[P.x1 - 8, 0, P.z0 + e], [-350, 0, P.z0 + e]], o); railing(b, [[-344, 0, P.z0 + e], [P.x0 + 4, 0, P.z0 + e]], o);
  railing(b, [[P.x0 + 4, 0, CUT.z - e], [CUT.x + e, 0, CUT.z - e], [CUT.x + e, 0, KICK.z - KICK.w / 2 - 0.2]], o); railing(b, [[CUT.x + e, 0, KICK.z + KICK.w / 2 + 0.2], [CUT.x + e, 0, P.z1 - e], [-366, 0, P.z1 - e]], o); railing(b, [[-358, 0, P.z1 - e], [P.x1 - 8, 0, P.z1 - e]], o);
  for (const z of [P.z0 + 1, P.z1 - 1]) for (const x of [-322, -352, -386]) b.at(x, 0, z, 90, () => lantern(b, { h: 4.6, c: PAL.cobalt, light: 0xffd9a0, pool: 14 }));
}
/** Gate towers with a sign and a sagging string of bulbs. */
function entrance(b) {
  for (const s of [-1, 1]) b.at(P.x1 - 3, 0, MID + s * 8.4, 0, () => { for (let i = 0; i < 4; i++) b.box(-1.1 + i * 0.09, i * 1.9, -1.1 + i * 0.09, 1.1 - i * 0.09, (i + 1) * 1.9, 1.1 - i * 0.09, { mat: MAT.PLAIN, c: [PAL.turquoise, PAL.white][i & 1], surf: SURF.NORIDE }); b.at(0, 7.6, 0, 45, () => b.revolve([[1.5, 0], [1.15, 0.5], [0.4, 1.1], [0.1, 2.4]], 4, { mat: MAT.METAL, c: PAL.hotPink, solid: false }, { side: 'out' })); b.glow({ p: [0, 8, 0], c: PAL.hotPink, r: 3, day: true, pool: 12 }); });
  b.at(P.x1 - 2.4, 5.4, MID, 270, () => b.sign({ text: 'PACIFIGAN PIER', w: 14.6, h: 2.1, style: { bg: '#1d3f8f', fg: '#ffd98a', border: '#ff4f8b' }, both: true, glow: true })); for (const y of [5.3, 7.55]) bar(b, [P.x1 - 2.4, y, MID - 7.4], [P.x1 - 2.4, y, MID + 7.4], 0.16, { c: PAL.hotPink });
}
function booths(b) {
  const C = [PAL.hotPink, PAL.turquoise, PAL.mustard, PAL.cobalt, PAL.tangerine, PAL.lime, PAL.plum], r = rng(12); let n = 0;
  for (const [z, yaw] of [[MID - 11.5, 0], [MID + 11.5, 180]]) for (const x of [-322, -334, -353, -365]) { const c = C[n++ % 7]; b.at(x, 0, z, yaw, () => booth(b, c, r)); }
}
/** Bunting across the middle of the pier, strung between poles beside the stalls. */
function bunting(b) {
  const C = [PAL.hotPink, PAL.white, PAL.turquoise, PAL.mustard]; for (const x of [-315.5, -328, -343.5, -359, -372]) {
    const z = 9.4, H = 5.6, at = (t) => [x, H - 0.25 - 4 * t * (1 - t) * 0.9, MID + z * (2 * t - 1)]; for (const s of [-1, 1]) { bar(b, [x, 0, MID + s * z], [x, H, MID + s * z], 0.13, { c: PAL.white }); b.box(x - 0.08, 0, MID + s * z - 0.08, x + 0.08, 2.2, MID + s * z + 0.08, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
    for (let i = 0; i < 14; i++) { const p = at(i / 14), q = at((i + 1) / 14), m = [x, (p[1] + q[1]) / 2 - 0.75, (p[2] + q[2]) / 2]; b.leaf([p, q, m], { c: C[(i + (x | 0)) & 3], mat: MAT.LEAF, aux: 120, detail: true }); }
  }
}
/** Game and snack stall facing +Z: counter you can grind, glowing inside, striped tent roof. */
function booth(b, c, r) {
  const w = 3, d = 1.9; b.box(-w, 0, -d, w, 2.5, d - 0.9, { mat: MAT.PLAIN, c: shade(c, 0.85), surf: SURF.NORIDE }, { faces: 'xXz' }); b.box(-w, 0, -d, w, 0.62, d, { mat: MAT.PLAIN, c }, { grind: 'Z', top: { mat: MAT.WOOD, c: PAL.woodPly }, faces: 'xXZYz' });
  b.quad([-w, 0.62, d - 0.95], [w, 0.62, d - 0.95], [w, 2.5, d - 0.95], [-w, 2.5, d - 0.95], { mat: MAT.PLAIN, c: PAL.ink, surf: SURF.NORIDE }); for (let i = 0; i < 6; i++) { const x = -2.3 + i * 0.92; markDot(b, x, 1.55 + (i & 1) * 0.35, d - 0.93, 0.3, r.pick([PAL.mustard, PAL.hotPink, PAL.turquoise, PAL.white])); }
  const n = 8, W = w + 0.5, S = 2 * W / n; for (let i = 0; i < n; i++) { const x = -W + i * S, st = { mat: MAT.PLAIN, c: i & 1 ? PAL.white : c, solid: false }; b.quad([x, 2.45, d + 0.5], [x + S, 2.45, d + 0.5], [x + S, 3.7, -0.2], [x, 3.7, -0.2], st); b.quad([x + S, 2.45, -d - 0.4], [x, 2.45, -d - 0.4], [x, 3.7, -0.2], [x + S, 3.7, -0.2], st); b.leaf([[x, 2.45, d + 0.5], [x + S / 2, 2.05, d + 0.5], [x + S, 2.45, d + 0.5]], { ...st, detail: true }); }
  for (const s of [-1, 1]) { const T = [[s * W, 2.45, d + 0.5], [s * W, 2.45, -d - 0.4], [s * W, 3.7, -0.2]]; b.leaf(T, { mat: MAT.PLAIN, c }); bar(b, [s * (w - 0.05), 0.6, d + 0.35], [s * (w - 0.05), 2.5, d + 0.35], 0.09, { c: PAL.white }); } b.glow({ p: [0, 2.1, d], c: 0xffc36b, r: 1.8, pool: 8 });
}
const markDot = (b, x, y, z, r, c) => b.poly(disc(r, 9).map(([p, q]) => [x + p, y + q, z]).reverse(), { mat: MAT.GLOW, aux: 60, c, solid: false, detail: true });
/** Legs, axle and boarding deck of the big wheel. The wheel itself turns elsewhere. */
function wheel(b) {
  const { x, y, z } = WHEEL, st = { mat: MAT.METAL, c: PAL.white, solid: false }; b.tube([[x - 3.6, y, z], [x + 3.6, y, z]], 0.55, { ...st, c: PAL.hotPink }, { seg: 10 });
  for (const s of [-1, 1]) { const hx = x + s * 3.1, fx = x + s * 4.6; for (const q of [-1, 1]) { b.tube([[fx, 0, z + q * 10.5], [hx, y, z]], 0.42, st, { seg: 8, caps: false }); b.box(fx - 0.9, 0, z + q * 10.5 - 0.9, fx + 0.9, 0.55, z + q * 10.5 + 0.9, { mat: MAT.CONCRETE, c: PAL.turquoise }, { grind: 'xXzZ' }); b.box(fx - 0.45, 0.5, z + q * 10.2 - 0.5, fx + 0.45, 3, z + q * 10.2 + 0.5, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); } for (const t of [0.42, 0.72]) { const w = 10.5 * (1 - t), X = fx + (hx - fx) * t; bar(b, [X, y * t, z - w], [X, y * t, z + w], 0.26, { c: PAL.white }); } }
  markPoly(b, disc(3.4, 20, x, z), PAL.cobalt, 0.012, { mat: MAT.PAINT }); markPoly(b, disc(2.8, 18, x, z), PAL.white, 0.022, { mat: MAT.PAINT }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; markPoly(b, [[x, z], [x + Math.sin(a) * 2.5, z + Math.cos(a) * 2.5], [x + Math.sin(a + 0.39) * 2.5, z + Math.cos(a + 0.39) * 2.5]], i & 1 ? PAL.hotPink : PAL.mustard, 0.034, { mat: MAT.PAINT }); }
  b.glow({ p: [x, y, z], c: PAL.hotPink, r: 5, day: true, pool: 24 });
}
function skate(b) {
  const ply = (c = PAL.woodPly) => ({ mat: MAT.PAINT, c }), run = transition(2.4, 1.7).at(-1).d;
  b.at(P.x0 + 1.5 + run, 0, (P.z0 + CUT.z) / 2, 270, () => b.quarter({ w: CUT.z - P.z0 - 0.6, R: 2.4, h: 1.7, deck: 1.5, style: ply(PAL.cobalt) })); b.at(-392, 0, -154.5, 270, () => b.funbox({ w: 5, h: 0.6, up: 2.4, top: 4, down: 2.4, style: ply(PAL.tangerine) }));
  for (const [x, z, w, h, l, c] of [[-330, -155, 0.9, 0.42, 9, PAL.turquoise], [-360, -155, 2, 0.28, 8, PAL.hotPink], [-340, -117, 2, 0.28, 8, PAL.lime]]) b.at(x, 0, z, 270, () => b.ledge({ w, h, len: l, style: ply(c) })); b.at(-368, 0, -118, 270, () => b.rail([[0, 0.45, 0], [0, 0.45, 9]], { c: PAL.hotPink, square: true, r: 0.04, posts: 4.5 }));
  for (const [x, z] of [[-343.5, MID - 10.8], [-343.5, MID + 10.8], [-375, MID - 12]]) b.at(x, 0, z, z < MID ? 180 : 0, () => bench(b, { len: 2.6, c: PAL.woodPly }));
}
/** The silly bit: the walkway runs out of pier, and there is a foam mattress on a raft right under the end, with a lift pad home. */
function plunge(b) {
  b.at(EDGE, 0, KICK.z, 270, () => {
    b.kicker({ w: KICK.w, h: KICK.h, angle: KICK.angle, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.PAINT, c: PAL.white } }); const z = runUp(KICK);
    for (const s of [-1, 1]) bar(b, [s * 3.65, 0, z], [s * 3.65, 5.3, z], 0.16, { c: PAL.white }); b.at(0, 4.4, z, 180, () => b.sign({ text: 'LONG WALK, SHORT PIER', w: 7.3, h: 1.5, style: { bg: '#f2ac2e', fg: '#26222e', border: '#26222e' }, both: true, res: 0.7 }));
  });
  const { x0, x1, z0, z1, y } = RAFT, m = (z0 + z1) / 2; b.box(x0, y - 1, z0, x1, y - 0.1, z1, { mat: MAT.WOOD, c: PAL.woodDeck }); const n = 8, S = (x1 - x0 - 0.8) / n; for (let i = 0; i < n; i++) b.box(x0 + 0.4 + i * S, y - 0.1, z0 + 0.4, x0 + 0.4 + (i + 1) * S, y + 0.35, z1 - 0.4, { mat: MAT.PAINT, surf: SURF.SOFT, c: i & 1 ? PAL.white : PAL.hotPink }, { faces: 'Y' });
  // A soft rim all the way round, highest at the far end, rolls you back and forth over the pad: going again takes no steering.
  // It leans out at the top: a tight, upright one hides the skater from the camera at the best moment.
  const T = transition(2, 1.25), D = T.at(-1).d, rc = 3, L = [x0 + 0.4, z0 + 0.4, x1 - 0.4, z1 - 0.4], rows = []; for (const [cx, cz, a0] of [[L[2] - rc, L[3] - rc, 0], [L[2] - rc, L[1] + rc, 90], [L[0] + rc, L[1] + rc, 180], [L[0] + rc, L[3] - rc, 270]]) for (const a of [0, 30, 60, 90]) { const t = (a0 + a) * Math.PI / 180, sx = Math.sin(t), sz = Math.cos(t); rows.push([cx + sx * rc, cz + sz * rc, -sx, -sz, 1 + 0.5 * Math.max(0, -sx)]); }
  rows.push(rows[0]); const soft = { mat: MAT.PAINT, surf: SURF.SOFT, c: PAL.turquoise }, Y = y + 0.35; loft(b, rows.map(([x, z, p, q, f]) => T.map((t) => [x + p * (D - t.d) * f, Y + t.y * f + 0.01, z + q * (D - t.d) * f])), soft);
  rows.slice(1).forEach((q, i) => { const p = rows[i], n = [-p[2] - q[2], 0, -p[3] - q[3]]; patch(b, [[p[0], Y - 0.4, p[1]], [q[0], Y - 0.4, q[1]], [q[0], Y + 1.25 * q[4], q[1]], [p[0], Y + 1.25 * p[4], p[1]]], { ...soft, c: PAL.cobalt }, n); }); b.coping(rows.slice(0, -1).map((r) => [r[0], Y + 1.25 * r[4], r[1]]), rows.slice(0, -1).map((r) => [r[2], r[3]]), { closed: true, draw: false });
  b.guide([[x0 + 2, y + 0.35, m], [x1, y + 0.35, m]], { r: 7, k: 0.9, h: 2.5 }); b.lift({ p: [x1 - 4, y + 0.35, m], r: 1.6, to: [-371, 0, KICK.z - 0.05], yaw: 270, label: 'Back up to the pier' });
  b.gap({ name: 'Long Walk, Short Pier', pts: 1500, a: [CUT.x - 0.6, 0.3, KICK.z - KICK.w / 2 - 0.3, CUT.x + 4, 5, KICK.z + KICK.w / 2 + 0.3], b: [x0, y - 0.3, z0, x1, y + 2.4, z1] });
}
