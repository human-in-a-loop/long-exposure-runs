// Things to ride on the channel floor, and the two road bridges over it.
import { MAT, SURF, PAL } from '../../materials.js';
import { track, shade, transition } from '../../kit.js';
import { floorY, lineZ, N, S, bankAt } from './shape.js';
import { RAW } from './shell.js';

const PAINT = (c) => ({ c, mat: MAT.PAINT }), SIDE = (c) => ({ c, mat: MAT.CONCRETE, surf: SURF.NORIDE });
/** Run fn in a frame facing down the channel (local +Z is west) with y = 0 on the floor. */
const west = (b, x, z, fn) => b.at(x, floorY(x), z, 270, fn);

function jumps(b) {
  // Long jump: lip at x 232, table from x 225, landing slope from x 203 to x 181
  let lip; west(b, 250.8, 337, () => { const k = b.kicker({ back: false, w: 10, h: 2.6, angle: 15.5, style: PAINT(PAL.hotPink), sideStyle: SIDE(PAL.plum) }); for (const x of [-1, 1]) b.box(x * 5.0 - 0.12, 0, k.len - 0.5, x * 5.0 + 0.12, 3.6, k.len + 0.1, { c: PAL.white, mat: MAT.METAL, solid: false }); lip = k.len; });
  west(b, 231.2, 337, () => { const t = track(0, 0, 0).arc(32, 3.5).line(3.7).arc(0, 3.5); fill(b, 5, 2.6, t, 19.6 - lip); t.line(20).arc(-9.5, 60).line(10.5).arc(0, 30); b.profile(-8, 8, t.pts, { style: PAINT(PAL.turquoise), sideStyle: SIDE(PAL.plum), grind: 'xX' }); arrows(b, t.pts, 29, 3); });
  // Step-up: lip at x 98, table from x 91
  west(b, 106.6, 337, () => { lip = b.kicker({ back: false, w: 8, h: 1.5, angle: 20, style: PAINT(PAL.mustard), sideStyle: SIDE(PAL.plum) }).len; });
  west(b, 96.6, 337, () => { const t = track(0, 0, 0).arc(32, 4).line(1.5).arc(0, 4); fill(b, 4, 1.5, t, 10 - lip); t.line(13).arc(-10, 30).line(9).arc(0, 20); b.profile(-6, 6, t.pts, { style: PAINT(PAL.stuccoCoral), sideStyle: SIDE(PAL.cobalt), grind: 'xX' }); });
}
/** Shallow dip from the lip of a kicker (height h) to its table: nobody short of speed ends up in a trench, and it rolls both ways. No hidden end walls: they catch riders at the lip. */
const fill = (b, x, h, t, z0) => b.profile(-x, x, Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [-z0 + (t.z + z0) * u, h + (t.y - h - 0.004) * u - 0.45 * Math.sin(Math.PI * u) ** 2]; }), { smooth: true, ends: false, style: PAINT(PAL.white), sideStyle: SIDE(PAL.plum) });
/** Chevrons on the down slope of a landing. pts: its profile, from: metres along Z. */
function arrows(b, pts, from, n) {
  const y = (z) => { let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < z) i++; const p = pts[i], q = pts[i + 1]; return p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]) + 0.015; };
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const z = from + k * 4.5, P = [[0, z + 2.4], [s * 5, z], [s * 5, z + 1.6], [0, z + 4]].map(([x, q]) => [x, y(q), q]); b.poly(s > 0 ? P.reverse() : P, { c: PAL.white, mat: MAT.LANE, solid: false }); }
}

function hips(b) {
  // Pyramids: four-way banks to pump, carve and hop
  const pyramid = (x, z, w, h, c) => b.at(x, floorY(x), z, 270, () => b.at(0, 0, -w / 2, () => { b.funbox({ w: w * 0.3, h, up: w * 0.35, top: w * 0.3, down: w * 0.35, side: w * 0.35, style: PAINT(c) }); }));
  pyramid(204, 321.5, 9, 0.8, PAL.mustard); pyramid(-151, 352, 15, 1.9, PAL.hotPink); pyramid(-262, 324, 10, 1.1, PAL.turquoise); pyramid(-314, 348, 12, 1.4, PAL.tangerine);
  // Spine beside the riding line
  west(b, -246, 350, () => b.spine({ w: 11, R: 2.4, h: 1.6, style: PAINT(PAL.cobalt), sideStyle: SIDE(PAL.white) }));
  // Tide gate at the mouth: the channel ends in a quarter pipe, with a gap at each side down to the lake
  const x = -340, h = 3.4, R = 3.7, w = 30; west(b, x, 337, () => { b.quarter({ w, R, h, deck: 1.2, style: PAINT(PAL.white), sideStyle: SIDE(PAL.steelGreen) }); const run = transition(R, h).at(-1).d; for (let i = 0; i <= 5; i++) b.box(-w / 2 + i * (w - 0.6) / 5, 0, run + 1.2, -w / 2 + 0.6 + i * (w - 0.6) / 5, h + 0.9, run + 1.7, { c: PAL.steelGreen, mat: MAT.METAL }); b.rail([[-w / 2, h + 0.9, run + 1.45], [w / 2, h + 0.9, run + 1.45]], { posts: 0, r: 0.06, c: PAL.mustard }); });
}

function stairsAndLedges(b) {
  // Stairs lie on the straight banks; a small landing pokes out of the lip so every step stands clear of the slope
  const flight = (x, side, c) => { const sg = side === 'n' ? 1 : -1, B = bankAt(side === 'n' ? N : S, x), h = -floorY(x), n = 27; b.at(x, floorY(x), B.lip + sg * 1.3, sg > 0 ? 0 : 180, () => { b.stairs({ w: 3, n, rise: h / n, run: 0.388, hubba: true, hubbaW: 0.6, hubbaH: 0.4, style: { c: RAW.deck, mat: MAT.CONCRETE }, hubbaStyle: { c, mat: MAT.CONCRETE }, rails: c === PAL.hotPink ? [0] : [], sides: false }); b.box(-2.1, 0, -1.3, 2.1, h, 0, { c: RAW.deck, mat: MAT.CONCRETE }, { faces: 'xXY' }); }); };
  flight(105, 's', PAL.hotPink); flight(135, 'n', PAL.tangerine); flight(-108, 's', PAL.turquoise); flight(-237, 'n', PAL.hotPink); flight(-300, 's', PAL.mustard); flight(-330, 'n', PAL.cobalt);
  // Ledges along the floor
  for (const [x, z, len, c] of [[-20, 0, 9, PAL.hotPink], [-215, -7, 10, PAL.mustard], [-285, 7, 12, PAL.turquoise]]) west(b, x, lineZ(x) + z + (z ? 0 : 9), () => b.ledge({ w: 0.8, h: 0.45, len, style: { c, mat: MAT.CONCRETE } }));
  west(b, 218, 353, () => b.rail([[0, 0.45, 0], [0, 0.45, 9]], { c: PAL.mustard, r: 0.05 })); west(b, -290, 329, () => b.rail([[0, 0.4, 0], [0, 0.4, 4], [0, 0.75, 8], [0, 0.75, 12]], { c: PAL.hotPink, r: 0.05 }));
}

/** Road bridge across the channel at x. gap: z range of the opening in both parapets, over a matching pad on the floor. */
function bridge(b, x, gap, c) {
  const zn = bankAt(N, x).lip, zs = bankAt(S, x).lip, f = floorY(x), y = -0.95, st = { c, mat: MAT.CONCRETE }, road = { c: PAL.asphalt, mat: MAT.ASPHALT }, X0 = x - 7, X1 = x + 7;
  b.quad([X0, 0, zs], [X1, 0, zs], [X1, 0, zn], [X0, 0, zn], road);
  b.box(X0, y, zn - 0.5, X1, 0, zs + 0.5, st, { faces: 'xXy' });
  for (const [a, e] of [[X0, X0 + 0.5], [X1 - 0.5, X1]]) for (const [p, q] of [[zn - 6, gap[0]], [gap[1], zs + 6]]) { b.box(a, 0, p, e, 0.72, q, st, { grind: 'xX' }); for (const z of [p, q - 0.8]) b.box(a - 0.12, 0, z, e + 0.12, 1.05, z + 0.8, { c: PAL.white, mat: MAT.CONCRETE }); }
  for (let z = zn + 3; z < zs; z += 6) for (const s of [-1.6, 1.6]) b.box(x + s - 0.12, 0.012, z, x + s + 0.12, 0.016, z + 3, { c: PAL.laneYellow, mat: MAT.LANE, solid: false, detail: true }, { faces: 'Y' });
  for (const z of [329, 345]) { for (const s of [-4.4, 4.4]) b.cyl(x + s, f, z, 0.62, y, 0.62, 12, st, { cap: false }); b.box(X0 + 0.6, y - 0.55, z - 0.8, X1 - 0.6, y, z + 0.8, { c: shade(c, 0.85), mat: MAT.CONCRETE }, { faces: 'xXyzZ' }); for (const s of [-4.4, 4.4]) b.cyl(x + s, f + 0.9, z, 0.64, f + 1.6, 0.64, 12, { c: PAL.white, mat: MAT.LANE, solid: false }, { cap: false }); }
  // pad under the opening, long enough for people to roll through and to land on from both sides
  west(b, x + 19, (gap[0] + gap[1]) / 2, () => { const t = track(0, 0, 0).arc(9, 14).lineToY(1.6).arc(0, 14); const back = t.pts.map((p) => [38 - p[0], p[1], -p[2], p[3]]).reverse(); b.profile(-(gap[1] - gap[0]) / 2, (gap[1] - gap[0]) / 2, [...t.pts, ...back], { style: PAINT(PAL.stuccoMint), sideStyle: SIDE(PAL.plum), grind: 'xX' }); });
}

export function buildPark(b) {
  jumps(b); hips(b); stairsAndLedges(b); bridge(b, 120, [317, 325], PAL.turquoise); bridge(b, -120, [347, 355], PAL.stuccoCoral);
  // soft riding lines
  const L = []; for (let x = 330; x >= -326; x -= 6) L.push([x, floorY(x), lineZ(x)]); b.guide(L, { r: 7, k: 0.45 });
  const bend = L.filter((p) => p[0] < 50 && p[0] > -98); b.guide(bend, { r: 19, k: 0.6 });
  b.guide([[290, floorY(290), 321], [106, floorY(106), 321], [84, floorY(84), 322], [62, floorY(62), 324], [50, floorY(50), 326.5]], { r: 5, k: 0.5 }); b.guide([[290, floorY(290), 351], [150, floorY(150), 351]], { r: 5.5, k: 0.5 });
}
