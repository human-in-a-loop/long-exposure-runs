// Pacifigan Pier: a wide timber deck with striped booths, the legs of the big wheel, and a kicker that points at the lake.
import { MAT, SURF, PAL } from '../materials.js';
import { transition, shade, mixCol } from '../kit.js';
import { bench } from '../props.js';
import { rng } from '../../core/math.js';
import { PIER as P, WHEEL, beachY } from '../layout.js';
import { sheet, span, spanCuts, mark, markPoly, disc, face, bar, railing, lantern } from './util.js';

const MID = (P.z0 + P.z1) / 2, CUT = { x: -404, z: -121 };                           // the deck stops short here so the kicker can reach open water
const RAFT = { x0: -425.4, x1: -408.8, z0: -121.2, z1: -112.6, y: -5.5 }, KICK = { z: -116.6, h: 1, angle: 26 };

export function buildPier(b) {
  const wood = { mat: MAT.WOOD, c: PAL.woodDeck }, xs = spanCuts(P.x0, P.x1, 12, [CUT.x]), zs = spanCuts(P.z0, P.z1, 12, [CUT.z]);
  sheet(b, xs, zs, 0, wood, { color: (i, j) => mixCol(PAL.woodDeck, PAL.woodPly, ((i * 3 + j * 5) % 4) * 0.16), skip: (x0, z0, x1, z1) => x1 <= CUT.x + 1e-6 && z0 >= CUT.z - 1e-6 });
  const rim = [[P.x1, P.z1], [CUT.x, P.z1], [CUT.x, CUT.z], [P.x0, CUT.z], [P.x0, P.z0], [P.x1, P.z0]]; face(b, rim, -0.7, 0, { mat: MAT.WOOD, c: shade(PAL.woodDeck, 0.6) }, -1);
  b.quad([P.x0, -0.7, P.z0], [P.x1, -0.7, P.z0], [P.x1, -0.7, CUT.z], [P.x0, -0.7, CUT.z], { ...wood, c: shade(PAL.woodDeck, 0.4), solid: false }); b.quad([CUT.x, -0.7, CUT.z], [P.x1, -0.7, CUT.z], [P.x1, -0.7, P.z1], [CUT.x, -0.7, P.z1], { ...wood, c: shade(PAL.woodDeck, 0.4), solid: false });
  for (const x of span(P.x0 + 1, P.x1 - 14, 14)) for (const z of [P.z0 + 1, MID - 9, MID + 9, P.z1 - 1]) { if (x < CUT.x && z > CUT.z) continue; b.cyl(x, Math.min(-7, beachY(x) - 1), z, 0.34, -0.7, 0.34, 6, { mat: MAT.WOOD, c: shade(PAL.palmTrunk, 0.75), solid: false }, { cap: false }); }
  // carpet stripes down the middle and a ring round the wheel
  [PAL.hotPink, PAL.mustard, PAL.turquoise].forEach((c, i) => mark(b, -376, MID - 2.1 + i * 1.4, P.x1 - 1, MID - 0.7 + i * 1.4, c, 0.012, { mat: MAT.PAINT, detail: false }));
  rails(b); entrance(b); booths(b); bunting(b); wheel(b); skate(b); plunge(b);
  b.spawn({ id: 'pier', name: 'Pacifigan Pier', p: [-309, 0, MID], yaw: 270, desc: 'Booths, boards, a big wheel and a very short walk', icon: 'wheel', order: 14 }); b.zone({ name: 'Pacifigan Pier', sub: 'Please do not feed the lake', box: [P.x0 - 4, -6.4, P.z0, P.x1, 30, P.z1] });
}
function rails(b) {
  const e = 0.2, o = { h: 0.66, c: PAL.white, post: 4 }, far = P.x0 + e; railing(b, [[P.x1 - 8, 0, P.z0 + e], [-350, 0, P.z0 + e]], o); railing(b, [[-344, 0, P.z0 + e], [far, 0, P.z0 + e], [far, 0, -158.4]], o);
  railing(b, [[far, 0, -142], [far, 0, CUT.z - e], [CUT.x + e, 0, CUT.z - e]], o); railing(b, [[CUT.x + 5, 0, P.z1 - e], [-366, 0, P.z1 - e]], o); railing(b, [[-358, 0, P.z1 - e], [P.x1 - 8, 0, P.z1 - e]], o);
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
    const z = 7.6, H = 5.6, at = (t) => [x, H - 0.25 - 4 * t * (1 - t) * 0.9, MID + z * (2 * t - 1)]; for (const s of [-1, 1]) { bar(b, [x, 0, MID + s * z], [x, H, MID + s * z], 0.13, { c: PAL.white }); b.box(x - 0.08, 0, MID + s * z - 0.08, x + 0.08, 2.2, MID + s * z + 0.08, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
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
  markPoly(b, disc(6.2, 28, x, z), PAL.cobalt, 0.012, { mat: MAT.PAINT }); markPoly(b, disc(5, 24, x, z), PAL.white, 0.022, { mat: MAT.PAINT }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; markPoly(b, [[x, z], [x + Math.sin(a) * 4.6, z + Math.cos(a) * 4.6], [x + Math.sin(a + 0.39) * 4.6, z + Math.cos(a + 0.39) * 4.6]], i & 1 ? PAL.hotPink : PAL.mustard, 0.034, { mat: MAT.PAINT }); }
  b.glow({ p: [x, y, z], c: PAL.hotPink, r: 5, day: true, pool: 24 });
}
function skate(b) {
  const ply = (c = PAL.woodPly) => ({ mat: MAT.PAINT, c }), run = transition(2.4, 1.7).at(-1).d;
  b.at(P.x0 + 1.5 + run, 0, -150.2, 270, () => b.quarter({ w: 16, R: 2.4, h: 1.7, deck: 1.5, style: ply(PAL.cobalt) })); b.at(-392, 0, -154.5, 270, () => b.funbox({ w: 5, h: 0.6, up: 2.4, top: 4, down: 2.4, style: ply(PAL.tangerine) }));
  for (const [x, z, w, h, l, c] of [[-330, -155, 0.9, 0.42, 9, PAL.turquoise], [-360, -155, 2, 0.28, 8, PAL.hotPink], [-340, -117, 2, 0.28, 8, PAL.lime]]) b.at(x, 0, z, 270, () => b.ledge({ w, h, len: l, style: ply(c) })); b.at(-368, 0, -118, 270, () => b.rail([[0, 0.45, 0], [0, 0.45, 9]], { c: PAL.hotPink, square: true, r: 0.04, posts: 4.5 }));
  for (const [x, z] of [[-343.5, MID - 6.8], [-343.5, MID + 6.8], [-375, MID - 10]]) b.at(x, 0, z, z < MID ? 180 : 0, () => bench(b, { len: 2.6, c: PAL.woodPly }));
}
/** The silly bit: a kicker aimed at nothing, a foam mattress on a raft, and a lift pad home for those who find it. */
function plunge(b) {
  const a = KICK.angle * Math.PI / 180, len = KICK.h / (1 - Math.cos(a)) * Math.sin(a), x = CUT.x + 0.4 + len; b.at(x, 0, KICK.z, 270, () => { b.kicker({ w: 4.6, h: KICK.h, angle: KICK.angle, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.PAINT, c: PAL.white } }); for (const k of [0, 1, 2]) for (const q of [-1, 1]) markPoly(b, [[0, -2 - k * 3], [0, -3 - k * 3], [q * 1.4, -4.2 - k * 3], [q * 1.4, -3.2 - k * 3]], PAL.hotPink, 0.016); });
  b.at(CUT.x + 2, 0, -123, 90, () => { for (const s of [-1, 1]) bar(b, [s * 1.6, 0, 0], [s * 1.6, 3.1, 0], 0.14, { c: PAL.white }); b.at(0, 1.5, 0, 0, () => b.sign({ text: 'LONG WALK\nSHORT PIER', w: 3.8, h: 1.6, style: { bg: '#f2ac2e', fg: '#26222e', border: '#26222e' }, both: true, res: 0.7 })); });
  const { x0, x1, z0, z1, y } = RAFT; b.box(x0, y - 1, z0, x1, y - 0.1, z1, { mat: MAT.WOOD, c: PAL.woodDeck }); const n = 8, S = (x1 - x0 - 0.8) / n; for (let i = 0; i < n; i++) b.box(x0 + 0.4 + i * S, y - 0.1, z0 + 0.4, x0 + 0.4 + (i + 1) * S, y + 0.35, z1 - 0.4, { mat: MAT.PAINT, surf: SURF.SOFT, c: i & 1 ? PAL.white : PAL.hotPink }, { faces: i === 0 ? 'xYzZ' : i === n - 1 ? 'XYzZ' : 'YzZ' });
  const q = transition(2.2, 1.7).at(-1).d; b.at(x0 + 0.7 + q, y + 0.35, (z0 + z1) / 2, 270, () => b.quarter({ w: z1 - z0 - 0.8, R: 2.2, h: 1.7, deck: 0.5, style: { mat: MAT.PAINT, surf: SURF.SOFT, c: PAL.turquoise } }));
  b.lift({ p: [x1 - 1.9, y + 0.35, z1 - 1.8], r: 1.2, to: [-392, 0, KICK.z], yaw: 270, label: 'Back up to the pier' });
  b.gap({ name: 'Long Walk, Short Pier', pts: 1500, a: [CUT.x - 0.6, 0.3, P.z1 - 9, CUT.x + 4, 5, P.z1], b: [x0, y - 0.3, z0, x1, y + 1, z1] });
}
