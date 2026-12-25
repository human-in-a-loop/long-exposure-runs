// The dam at the top: spillway gates, crest road, gate houses, reservoir and the walls that close the valley.
import { MAT, SURF, PAL } from '../../materials.js';
import { shade, frames } from '../../kit.js';
import { DAM } from '../../layout.js';
import { groundY } from '../../terrain.js';
import { TAU, lerp } from '../../../core/math.js';
import { CREST, WALL, END_X, N, S, bankAt, floorY } from './shape.js';
import { RAW } from './shell.js';

const TOP = CREST + WALL, FACE = 0xcbbfae;
/** Hand wheel as big as a person, turning axis along local Z. */
function wheel(b, r, c) {
  const st = { c, mat: MAT.METAL, solid: false }, ring = Array.from({ length: 12 }, (_, i) => [r * Math.sin(TAU * i / 12), r * Math.cos(TAU * i / 12), 0]);
  b.tube(ring, r * 0.09, st, { seg: 4, closed: true }); for (let i = 0; i < 3; i++) { const a = Math.PI * i / 3, x = Math.sin(a) * r, y = Math.cos(a) * r; b.tube([[-x, -y, 0], [x, y, 0]], r * 0.055, st, { seg: 4, caps: false }); }
}
/** One wing of the dam from the spillway wall out into the hillside. z0 inner, z1 outer end. */
function wing(b, z0, z1) {
  const n = Math.round(Math.abs(z1 - z0) / 8), sg = Math.sign(z1 - z0), st = { c: FACE, mat: MAT.CONCRETE, surf: SURF.NORIDE }, batter = (y) => 376 - (TOP - y) * 0.16;
  for (let i = 0; i < n; i++) {
    const a = lerp(z0, z1, i / n), e = lerp(z0, z1, (i + 1) / n), ya = Math.min(groundY(371, a), groundY(374, a)) - 3, ye = Math.min(groundY(371, e), groundY(374, e)) - 3, F = [[batter(ya), ya, a], [batter(ye), ye, e], [376, TOP, e], [376, TOP, a]];
    b.poly(sg > 0 ? F : F.slice().reverse(), st); const w = a + sg * 0.8; for (const s of [0, 1]) { const q = a + sg * 0.8 * s, P = [[batter(ya) - 2.6, ya, q], [batter(ya), ya, q], [376, TOP - 1, q]]; b.poly((s ? sg > 0 : sg < 0) ? P : P.reverse(), { ...st, c: shade(FACE, 0.86) }); } b.poly((() => { const P = [[batter(ya) - 2.6, ya, a], [batter(ya) - 2.6, ya, w], [376, TOP - 1, w], [376, TOP - 1, a]]; return sg > 0 ? P : P.reverse(); })(), st);
  }
  const [za, ze] = sg > 0 ? [z0, z1] : [z1, z0]; b.quad([376, TOP, ze], [END_X, TOP, ze], [END_X, TOP, za], [376, TOP, za], { c: RAW.deck, mat: MAT.CONCRETE }); b.box(END_X - 0.02, 36, za, END_X, TOP, ze, { c: FACE, mat: MAT.CONCRETE }, { faces: 'X' }); b.box(376, 36, za, END_X, TOP, ze, st, { faces: sg > 0 ? 'Z' : 'z' });
  for (const x of [376, END_X - 0.5]) b.box(x, TOP, za, x + 0.5, TOP + 0.9, ze, { c: PAL.white, mat: MAT.CONCRETE }, { grind: 'xX' }); b.box(376, TOP, sg > 0 ? ze - 0.5 : za, END_X, TOP + 0.9, sg > 0 ? ze : za + 0.5, { c: PAL.white, mat: MAT.CONCRETE });
}
/** Chunky little gate house with a round roof. */
function house(b, x, z, c) {
  b.at(x, TOP, z, 0, () => {
    b.box(-3.2, -4, -3, 3.2, 5.2, 3, { c, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.box(-3.6, 5.2, -3.4, 3.6, 5.8, 3.4, { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE });
    b.cyl(0, 5.8, 0, 3, 7.4, 2.4, 14, { c: PAL.turquoise, mat: MAT.METAL, solid: false }); b.cyl(0, 7.4, 0, 2.4, 8.6, 0.3, 14, { c: PAL.turquoise, mat: MAT.METAL, solid: false }); b.cyl(0, 8.5, 0, 0.1, 11, 0.04, 5, { c: PAL.steel, mat: MAT.METAL, solid: false }); b.glow({ p: [0, 11, 0], c: 0xff5a4a, r: 2, day: true, pool: 0 });
    for (const s of [-1, 1]) { b.box(-3.26, 1.6, s * 1.3 - 0.6, -3.2, 3.8, s * 1.3 + 0.6, { c: 0xffd58a, mat: MAT.GLOW, solid: false }, { faces: 'x' }); } b.glow({ p: [-3.6, 2.7, 0], c: 0xffc987, r: 2.4, pool: 12 });
  });
}

export function buildDam(b) {
  b.waters.push({ x0: END_X - 0.5, x1: 466, z0: 240, z1: 402, y: DAM.lakeY });
  wing(b, 309.4, 246); wing(b, 364.6, 402); house(b, 380, 302, PAL.stuccoCoral); house(b, 380, 372, PAL.stuccoCoral);
  // crest: the water-side wall, gate piers, hoisted gates and the walkway above them
  b.box(END_X - 0.6, CREST - 14, 309.4, END_X, CREST + 1, 364.6, { c: PAL.white, mat: MAT.CONCRETE }, { faces: 'xXY', grind: 'x' }); for (const s of [309.4, 364.6 - 1.8]) b.box(END_X - 0.6, CREST + 1, s, END_X, TOP, s + 1.8, { c: PAL.white, mat: MAT.CONCRETE }, { faces: 'xXYzZ' });
  const steel = { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, piers = [313.6, 329.5, 344.5, 360.4];
  for (const z of [329.5, 344.5]) { b.box(373, CREST, z - 0.55, 377.5, CREST + 8.4, z + 0.55, { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE }); b.cyl(373, CREST, z, 0.55, CREST + 8.4, 0.55, 10, { c: PAL.hotPink, mat: MAT.CONCRETE, surf: SURF.NORIDE }); }
  for (const z of [313, 361]) b.box(373, CREST + 1, z - 0.55, 377.5, CREST + 8.4, z + 0.55, { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE });
  for (let i = 0; i < 3; i++) { const a = piers[i] + 0.8, e = piers[i + 1] - 0.8, c = [PAL.turquoise, PAL.mustard, PAL.turquoise][i];         // curved gates, winched all the way up
    b.grid(1, 6, (u, v) => { const t = lerp(-0.55, 0.5, v); return [379.5 - 5 * Math.cos(t), CREST + 7.6 + 5 * Math.sin(t) * 0.8, lerp(a, e, u), -Math.cos(t), Math.sin(t), 0]; }, { c, mat: MAT.METAL, solid: false }); b.grid(1, 6, (u, v) => { const t = lerp(-0.55, 0.5, v); return [379.6 - 5 * Math.cos(t), CREST + 7.6 + 5 * Math.sin(t) * 0.8, lerp(a, e, u), Math.cos(t), -Math.sin(t), 0]; }, { c: shade(c, 0.7), mat: MAT.METAL, solid: false });
    for (const z of [lerp(a, e, 0.25), lerp(a, e, 0.75)]) b.tube([[376.4, CREST + 8.4, z], [374.6, CREST + 6.2, z]], 0.06, steel, { seg: 4 }); }
  b.box(373.4, CREST + 8.4, 312, 377.6, CREST + 8.9, 362, { c: RAW.deck, mat: MAT.CONCRETE, surf: SURF.NORIDE }); for (const x of [373.5, 377.5]) b.rail([[x, CREST + 9.9, 312], [x, CREST + 9.9, 362]], { posts: 5, ground: CREST + 8.9, c: PAL.bridgeRed, r: 0.05 });
  for (const z of piers.slice(1, 3)) b.at(377.7, CREST + 3.2, z, 90, () => wheel(b, 1.15, PAL.flagRed)); for (const z of [321, 353]) b.at(372.9, CREST + 10.6, z, 90, () => { wheel(b, 1.5, PAL.flagRed); }); 
  for (const z of [321, 337, 353]) { b.box(374.6, CREST + 8.9, z - 1.2, 376.6, CREST + 10.6, z + 1.2, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }); b.glow({ p: [375.5, CREST + 8, z], c: 0xffc987, r: 2.2, pool: 16 }); }
  b.at(377.72, CREST + 9.0, 337, 270, () => b.sign({ text: 'SPILLWAY No. 1\nSTEEP. OBVIOUSLY.', w: 9, h: 2.2, style: { bg: '#ffd23c', fg: '#26222e', border: '#26222e', font: 'block' } }));
  // the long down rail, and beside it a ledge you roll onto from above
  const line = (x0, x1, z, h) => { const P = []; for (let x = x0; x >= x1; x -= 1.5) P.push([x, floorY(x) + h(x), z]); return P; };
  b.rail(line(359, 317, 323, (x) => 0.42 - 0.25 * Math.max(0, (x - 356) / 3)), { r: 0.06, c: PAL.hotPink, posts: 3, ground: (x) => floorY(x) });
  // (sides at 45 degrees: at 25 m/s a square one is a wall)
  { const L = line(356, 326, 327.4, (x) => 0.42 * Math.min(1, (356 - x) / 4.5, (x - 326) / 1.5 + 0.02)), H = L.map((p) => p[1] - floorY(p[0])); b.sweep(frames(L), (s, i) => [[0.45 + H[i] * 1.1, -H[i] - 0.03], [0.45, 0], [-0.45, 0], [-0.45 - H[i] * 1.1, -H[i] - 0.03]], { c: PAL.mustard, mat: MAT.CONCRETE }, { smooth: false }); for (const s of [-0.45, 0.45]) b.edge(L.map((p) => [p[0], p[1], p[2] + s]), { kind: 'ledge' }); }
  // catch fences on both walls: people arrive here at 30 m/s and not all of them are steering
  const F = Array.from({ length: 17 }, (_, i) => 372 - i * 6); for (const [keys, sg] of [[N, 1], [S, -1]]) { const P = F.map((x) => { const B = bankAt(keys, x); return [x, B.top, B.lip - sg * 0.9]; }), H = 4.2, up = (p, h) => [p[0], p[1] + h, p[2]];
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], q = [a, c, up(c, H - 0.07), up(a, H - 0.07)]; b.leaf(q, { c: PAL.white, mat: MAT.GLOW, aux: 250 }); for (const o of [q, q.slice().reverse()]) b.poly(o, { vis: false, surf: SURF.NORIDE }); if (i % 2 === 0) b.cyl(...a, 0.05, a[1] + H, 0.05, 4, steel, { cap: false }); }
    b.tube(P.map((p) => up(p, H)), 0.05, { ...steel, c: PAL.hotPink }, { seg: 4 }); }
  // lamps along both walls, buoys on the water
  for (let i = 0; i < 6; i++) { const x = 366 - i * 13, y = floorY(x) + WALL; for (const z of [310, 364]) { b.cyl(x, y, z, 0.07, y + 3.2, 0.05, 5, { c: PAL.white, mat: MAT.METAL, solid: false }, { cap: false }); b.box(x - 0.18, y + 3.2, z - 0.18, x + 0.18, y + 3.6, z + 0.18, { c: 0xffd58a, mat: MAT.GLOW, solid: false }); if (i % 2 === (z > 337 ? 1 : 0)) b.glow({ p: [x, y + 3.4, z], c: 0xffc987, r: 2, pool: 15 }); } }
  for (let i = 0; i < 9; i++) b.cyl(395 + Math.sin(i * 1.3) * 1.5, DAM.lakeY - 0.3, 316 + i * 5.2, 0.55, DAM.lakeY + 0.45, 0.3, 8, { c: i % 2 ? PAL.white : PAL.tangerine, mat: MAT.PLAIN, solid: false });
}
