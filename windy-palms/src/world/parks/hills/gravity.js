// Gravity Ave: four steep pitches of candy-coloured terraced street with foam crossings between them.
import { MAT, SURF, PAL } from '../../materials.js';
import { GRAVITY_TOP } from '../../layout.js';
import { frames, shade } from '../../kit.js';
import { palm } from '../../props.js';
import { GRAVITY as G } from './lines.js';
import { connector } from './roads.js';
import { groundY } from '../../terrain.js';
import { agave, post, shrub, rim, reach, RIM } from './bits.js';
import { DEG, lerp, smoothstep } from '../../../core/math.js';

const ROAD = 6.2, WALK = 9, LOT = 20.5, END = -207, CREAM = 0xf8ecd0;
const CANDY = [PAL.stuccoPink, PAL.stuccoMint, PAL.stuccoButter, 0xc9a7dc, PAL.stuccoSky, PAL.stuccoCoral, 0xb9dc8c, 0xff9fbd], TRIM = [PAL.turquoise, PAL.hotPink, PAL.cobalt, PAL.mustard, PAL.stuccoCoral, PAL.plum, PAL.tangerine, PAL.white];
/** Part of the street's side profile between two z values, with exact ends, raised by dy(z). */
function slice(z0, z1, dy = 0) {
  const P = G.pts, up = typeof dy === 'function' ? dy : () => dy, mid = (z) => { let i = 1; while (i < P.length - 1 && P[i][0] < z) i++; const a = P[i - 1], b = P[i], t = (z - a[0]) / (b[0] - a[0]); return [z, ...[1, 2, 3].map((q) => lerp(a[q], b[q], t))]; };
  return [mid(z0), ...P.filter((p) => p[0] > z0 + 0.02 && p[0] < z1 - 0.02), mid(z1)].map((p) => [p[0], p[1] + up(p[0]), p[2], p[3]]);
}
const kerb = (z) => 0.14 * smoothstep(-412, -409.5, z) * (1 - smoothstep(-216, -209, z));

function house(b, i) {
  const c = CANDY[i % 8], t = TRIM[(i * 3 + 1) % 8], S = { mat: MAT.PLAIN, surf: SURF.NORIDE }, soft = { ...S, solid: false }, kind = i % 3;
  b.box(-4, 0, 0, 4, 6.8, 8, { ...S, c, mat: MAT.DECO }, { faces: 'xXzZ' }); b.box(-4.02, -8, -0.02, 4.02, 0.02, 8, { ...S, c: shade(c, 0.62), mat: MAT.CONCRETE }, { faces: 'xXzZY' });
  b.box(-4.25, 6.8, -0.3, 4.25, 7.2, 8.2, { ...soft, c: CREAM }, { faces: 'xXzZYy' });
  if (kind === 0) { const n = 7, a = (k) => [-4 * Math.cos(k / n * Math.PI), 7.2 + 2.3 * Math.sin(k / n * Math.PI)]; b.grid(n, 1, (u, v) => { const [x, y] = a(u * n), q = u * Math.PI; return [x, y, v * 8, -Math.cos(q), Math.sin(q), 0]; }, { ...soft, c: t }); for (const z of [0, 8]) { const P = Array.from({ length: n + 1 }, (_, k) => [...a(k), z]); b.poly(z ? P.reverse() : P, { ...soft, c: CREAM }); } 
    b.poly(Array.from({ length: 8 }, (_, k) => [-0.68 * Math.cos((k + 0.5) * Math.PI / 4), 8.25 + 0.68 * Math.sin((k + 0.5) * Math.PI / 4), -0.04]), { ...soft, c: 0xc9742a, mat: MAT.GLOW }); for (const [x, y] of [[0.05, 0.66], [0.66, 0.05]]) b.quad([x, 8.25 - y, -0.08], [-x, 8.25 - y, -0.08], [-x, 8.25 + y, -0.08], [x, 8.25 + y, -0.08], { ...soft, c: CREAM }); }
  else if (kind === 1) { b.box(-3, 7.2, 0, 3, 8.1, 7.6, { ...soft, c }); b.box(-1.8, 8.1, 0, 1.8, 9, 6, { ...soft, c: t }); b.box(-0.18, 7.2, -0.35, 0.18, 10.2, 0.05, { ...soft, c: PAL.white }); }
  else { b.quad([-4.3, 7.2, -0.5], [-4.3, 9.6, 8.2], [4.3, 9.6, 8.2], [4.3, 7.2, -0.5], { ...soft, c: t, mat: MAT.PAINT }); for (const s of [-1, 1]) { const P = [[s * 4, 7.2, 0], [s * 4, 7.2, 8], [s * 4, 9.4, 8]]; b.poly(s > 0 ? P.reverse() : P, { ...soft, c }); } b.quad([-4, 7.2, 8], [4, 7.2, 8], [4, 9.4, 8], [-4, 9.4, 8], { ...soft, c }); }
  const s = i & 1 ? 1 : -1;                                                                        // rounded bay with two window bands
  b.at(s * 2, 0, 0.1, 180, () => { const bay = (r, y0, y1, st) => b.revolve([[r, y0], [r, y1]], 4, { ...st, mat: st.mat ?? MAT.PLAIN }, { a0: -1.65, a1: 1.65, side: 'out' }); bay(1.45, 0, 6.4, { ...S, c: shade(c, 1.12) }); for (const y of [1.1, 4.3]) bay(1.49, y, y + 1.15, { ...soft, c: 0x8fc4cf, mat: MAT.CHROME }); b.revolve([[1.75, 6.4], [0.9, 7]], 4, { ...soft, c: t }, { a0: -1.65, a1: 1.65, side: 'out' }); });
  const d = -s * 2; b.quad([d + 0.6, 0.3, -0.03], [d - 0.6, 0.3, -0.03], [d - 0.6, 2.5, -0.03], [d + 0.6, 2.5, -0.03], { ...soft, c: t, mat: MAT.PAINT }); b.leaf([[d - 1.1, 2.75, -0.05], [d + 1.1, 2.75, -0.05], [d + 1.1, 2.45, -1.1], [d - 1.1, 2.45, -1.1]], { c: t, mat: MAT.PAINT });
  b.box(d - 1.1, -3, -1.35, d + 1.1, 0.3, 0, { c: CREAM, mat: MAT.CONCRETE }, { grind: 'xXz' });
}

/** Clipped street tree: a trunk and a round of leaves. */
function lollipop(b, seed) { b.cyl(0, 0, 0, 0.12, 2, 0.1, 5, { c: PAL.woodDeck, mat: MAT.WOOD, solid: false }, { cap: false }); b.at(0, 2.1, 0, () => shrub(b, { r: 1.25, h: 1.9, seed, c: 0x7da14e, base: true })); }

export function buildGravity(b) {
  b.at(G.x, 0, 0, 0, () => {
    // head of the street: a small lookout with a banked corner that turns riders off the path down the hill
    const L = [1, -1].map((sg) => { const p = connector.lipAt(connector.L, sg); return [p[0] - G.x, p[2]]; }), ringAt = (a) => [13 * Math.sin(a * DEG), GRAVITY_TOP.z + 13 * Math.cos(a * DEG)], A = L.map((p) => Math.atan2(p[0], p[1] - GRAVITY_TOP.z) / DEG).sort((p, q) => p - q), arc = (a, c, n) => Array.from({ length: n + 1 }, (_, i) => ringAt(lerp(a, c, i / n)));
    const byA = L.slice().sort((p, q) => Math.atan2(p[0], p[1] - GRAVITY_TOP.z) - Math.atan2(q[0], q[1] - GRAVITY_TOP.z)), top = G.blocks[0].crest;
    const ring = [[-LOT, top], [-LOT, -417], ...arc(-88, A[1] + 1, 5), byA[1], byA[0], ...arc(A[0] - 1, -272, 10), [LOT + 1, -417.8], [LOT + 1, top]];     // a metre further out on the east side, under the end of the trail from the letters
    const y = GRAVITY_TOP.y; b.deck(ring, [], y, { c: PAL.concreteWarm, mat: MAT.CONCRETE }); b.prism(ring, y - 6, y, { c: PAL.stuccoCoral, mat: MAT.CONCRETE }, { top: false });
    const turn = frames(Array.from({ length: 16 }, (_, i) => { const a = lerp(142, 70, i / 15) * DEG; return [10.6 * Math.sin(a), y, GRAVITY_TOP.z + 10.6 * Math.cos(a)]; })), R = 3, hh = (i) => 2.3 * Math.min(1, i / 3, (15 - i) / 3) + 0.02;
    const wall = (s, i) => { const h = hh(i), th = Math.acos(1 - h / R); return Array.from({ length: 7 }, (_, k) => { const a = th * (6 - k) / 6; return [R * Math.sin(a), R * (1 - Math.cos(a))]; }); };
    b.sweep(turn, wall, { c: PAL.turquoise, mat: MAT.PAINT }); const lip = (i) => wall(0, i)[0]; b.sweep(turn, (s, i) => [[lip(i)[0] + 0.9, lip(i)[1]], lip(i)], { c: PAL.white, mat: MAT.CONCRETE }); b.sweep(turn, (s, i) => [[lip(i)[0] + 0.9, -6], [lip(i)[0] + 0.9, lip(i)[1]]], { c: PAL.stuccoCoral, mat: MAT.CONCRETE }, { smooth: false });
    b.coping(turn.slice(3, 13).map((f, k) => [f.p[0] + f.l[0] * lip(k + 3)[0], y + lip(k + 3)[1], f.p[2] + f.l[2] * lip(k + 3)[0]]), turn.slice(3, 13).map((f) => [-f.l[0], -f.l[2]]), { draw: false });
    b.guide([[-7, y, -429], [-1, y, -425.6], [2.6, y, -421.5], [3.8, y, -416], [3.8, y, -410]], { r: 3.4, k: 1 });
    // The street holds on to you: at thirty metres a second a wobble must not end in somebody's front room. Below the hill the same line, softer, keeps you off the trees and house fronts while you slow down.
    for (const [a, c, r] of [[-411, -330, 9], [-330, 0, 14]]) b.guide(G.pts.filter((p) => p[0] > a && p[0] < c).map((p) => [0, p[1], p[0]]), { r, k: 0.9 });      // wider further down, where people land all over the foam
    for (const x of [-0.3, 0.3]) b.guide([[x, 0, END], [x, 0, -140], [x, 0, -46]], { r: 9, k: 0.7 });      // a pair, because the city draws a very soft line down the middle of every road, and of two in the same place the first one wins

    // carriageway, with foam zebra crossings where the pitches bottom out
    const stops = [top, ...G.mats.flat()].filter((z, i, a) => i === 0 || z > a[i - 1]);
    for (let i = 0; i < stops.length - 1; i++) {
      const [z0, z1] = [stops[i], stops[i + 1]], soft = G.isMat((z0 + z1) / 2), P = slice(z0, z1);
      if (!soft) b.profile(-ROAD, ROAD, P, { sides: false, ends: false, style: { c: PAL.asphalt, mat: MAT.ASPHALT } });
      else for (let k = 0; k < 6; k++) b.profile(lerp(-ROAD, ROAD, k / 6), lerp(-ROAD, ROAD, (k + 1) / 6), P, { sides: false, ends: false, nu: 1, style: { c: k & 1 ? 0xfff3df : PAL.hotPink, mat: MAT.PAINT, surf: SURF.SOFT } });
    }
    for (const bl of G.blocks) for (let z = bl.lip + 3; z < bl.foot - 10; z += 6) { const q = (x, zz) => [x, G.y(zz) + 0.02, zz]; b.quad(q(-0.09, z), q(-0.09, z + 3), q(0.09, z + 3), q(0.09, z), { c: PAL.laneYellow, mat: MAT.LANE, solid: false, detail: true }); }

    // pavements: one side of each block is a stair run, the other has driveway kickers
    G.blocks.forEach((bl, i) => {
      const z0 = bl.crest, z1 = i < 3 ? G.blocks[i + 1].crest : END, [m0] = G.mats[i], sa = bl.lip + 3.5, sb = m0 - 0.6, S = i & 1 ? -1 : 1;
      const walk = (sg, a, c, st, vis = true) => b.profile(sg > 0 ? ROAD : -WALK, sg > 0 ? WALK : -ROAD, slice(a, c, kerb), { base: (z) => G.y(z) - 0.25, ends: false, style: { c: PAL.sidewalk, mat: MAT.CONCRETE, vis, ...st }, sideStyle: { c: PAL.curb, mat: MAT.CONCRETE } });
      const foam = { c: 0xffc2d4, mat: MAT.PAINT, surf: SURF.SOFT }, zs = i ? G.mats[i - 1][1] : z0, ze = G.mats[i][1];      // foam reaches past the next crest
      walk(-S, zs, m0, {}); walk(-S, m0, ze, foam); walk(S, zs, sa, {}); walk(S, sb, m0, {}); walk(S, m0, ze, foam); walk(S, sa, sb, { surf: SURF.STAIRS }, false);
      const xa = Math.min(S * ROAD, S * WALK), xb = xa + WALK - ROAD, n = Math.round((G.y(sa) - G.y(sb)) / 0.36), run = (sb - sa) / n, st = { c: i & 1 ? 0xe9b9a2 : 0xbfe0cf, mat: MAT.CONCRETE, solid: false };
      for (let k = 0; k < n; k++) { const z = sa + k * run, y0 = lerp(G.y(sa), G.y(sb), k / n) + 0.14, y1 = lerp(G.y(sa), G.y(sb), (k + 1) / n) + 0.14; b.quad([xa, y1, z], [xb, y1, z], [xb, y0, z], [xa, y0, z], { ...st, c: shade(st.c, 0.8) }); b.quad([xa, y1, z + run], [xb, y1, z + run], [xb, y1, z], [xa, y1, z], st); }
      const hx = S > 0 ? ROAD : -ROAD - 0.45, over = (z) => 0.14 + 0.44 * Math.min(1, (z - sa + 1.2) / 1.2, (sb + 1.2 - z) / 1.2);
      b.profile(hx, hx + 0.45, slice(sa - 1.2, sb + 1.2, over), { base: (z) => G.y(z) - 0.2, ends: false, grind: 'xX', style: { c: TRIM[i], mat: MAT.PAINT } });
      const mid = (sa + sb) / 2, rx = S * (ROAD + 1.75); for (const [a, c] of [[sa - 0.4, mid - 1.6], [mid + 1.6, sb + 0.4]]) b.rail([[rx, G.y(a) + 0.78, a], [rx, G.y(c) + 0.78, c]], { c: PAL.white, posts: 6, ground: (x, z) => G.y(z) + 0.05 });
      for (const f of [0.18, 0.56]) { const z = lerp(sa, sb, f); b.at(-S * (ROAD + 1.4), G.y(z) + 0.135, z, 0, () => b.tilt(bl.pitch, 0, () => b.kicker({ w: 2.5, h: 0.55, angle: 17, style: { c: PAL.mustard, mat: MAT.PAINT }, sideStyle: { c: PAL.tangerine, mat: MAT.PAINT } }))); }
      // front gardens and side streets
      for (const sg of [-1, 1]) {
        const x0 = sg > 0 ? WALK : -LOT, x1 = x0 + LOT - WALK, lawn = [bl.lip + 1, bl.foot - 4], ground = (a, c, s2) => b.profile(x0, x1, slice(a, c, kerb), { sides: false, ends: false, nu: 1, style: s2 }), pav = { c: PAL.concreteWarm, mat: MAT.CONCRETE };
        ground(zs, lawn[0], pav); ground(...lawn, { c: i & 1 ? 0x9bb55c : 0x86ab55, mat: MAT.GRASS }); ground(lawn[1], ze, foam);
        const out = slice(z0, z1, kerb), o = b._s({ c: PAL.dirt, mat: MAT.ROCK }), X = sg * LOT; let P = null; for (const p of out) { const x = X + sg * 4.5, g = Math.min(groundY(x + G.x, p[0]) - 0.4, p[1] - 0.05), Q = [b.vert(X, p[1], p[0], sg * 0.6, 0.8, 0, 0, p[0], o), b.vert(x, g, p[0], sg * 0.6, 0.8, 0, 5, p[0], o)]; if (P) { b.tri(P[0], P[1], Q[1], o); b.tri(P[0], Q[1], Q[0], o); } P = Q; }
        const count = 3, len = lawn[1] - lawn[0]; for (let k = 0; k < count; k++) { const z = lawn[0] + len * (k + 0.5) / count, id = i * 6 + k * 2 + (sg > 0 ? 1 : 0) + i; b.at(sg * 11.4, G.y(z) + 0.35, z, sg > 0 ? 90 : 270, () => house(b, id)); if (k < count - 1) { const q = lawn[0] + len * (k + 1) / count; b.at(sg * 10.1, G.y(q) + 0.1, q, 0, () => (k ^ (sg > 0)) & 1 ? lollipop(b, id) : agave(b, { r: 1.1, seed: id })); } }
      }
      for (const sg of [-1, 1]) if (i < 3) b.at(sg * 9.8, G.y(z1 - 2) + 0.14, z1 - 2, sg > 0 ? 270 : 90, () => post(b, { h: 5.4, pool: 15 }));
    });
    // the west side of the lookout curls up too: whichever way you wander up here, the street is the way out
    const toe = 13 - 0.5 - reach(RIM.h), west = [...Array.from({ length: 6 }, (_, i) => lerp(A[1] + 7, -75, i / 5) * DEG).map((q) => [toe * Math.sin(q), GRAVITY_TOP.z + toe * Math.cos(q)]), [-10.4, -414], [-9.6, -412.9]], far = west.reduce((t, q, i) => t + (i ? Math.hypot(q[0] - west[i - 1][0], q[1] - west[i - 1][1]) : 0), 0);
    rim(b, west, { y, back: 0, h: (u) => RIM.h * Math.min(1, u / 2.5, (far - u) / 2.5) });
    for (const [x, z] of [[-17, -414.5], [19.4, -407.4], [-13, -212], [13, -212]]) b.at(x, G.y(z), z, x * 7, () => palm(b, { h: 8.5, seed: Math.abs(x) + z, lean: 1.4, fronds: 9 }));
    for (const [x, z] of [[-9.9, -411.3], [10.2, -416.2]]) b.at(x, y + (x > 0 ? 1.9 : 0), z, x > 0 ? 270 : 90, () => post(b, { h: 5, pool: 14 }));
    // the street sign stands on the banked corner, right where riders from the Dome are looking as they come in
    b.at(13.55, y + 2.3, -419.4, 78, () => { for (const x of [-1.62, 1.62]) b.box(x - 0.07, 0, 0.03, x + 0.07, 2.6, 0.15, { c: PAL.steelGreen, mat: MAT.METAL }); b.at(0, 0.5, 0, () => b.sign({ text: 'GRAVITY AVE\nNO BRAKES, NO PROBLEM', w: 3.8, h: 2, style: { bg: '#ff4f8b', fg: '#fff6df', border: '#fff6df', font: 'block' } })); });

    b.lift({ p: [-8.2, y + 0.02, -418.6], r: 1.7, to: [126, 98.05, -419], yaw: 270, label: 'Up to the Letters' });
    b.lift({ p: [7.7, 0.04, -210.4], r: 1.6, to: [0, y + 0.05, -416], yaw: 0, label: 'Up Gravity Ave' });
    b.spawn({ id: 'gravity', name: 'Gravity Ave', p: [0, y + 0.02, -413.2], yaw: 0, desc: 'Four steep blocks straight down. Foam crossings, just in case.', icon: 'hill', order: 8 });
    b.zone({ name: 'Gravity Ave', sub: 'Twenty-eight degrees of bad ideas', box: [-21, -2, -432, 21, 100, END] });
    ['Second Thoughts', 'Third Degree', 'Last Chance'].forEach((name, i) => { const q = G.blocks[i + 1]; b.gap({ name, pts: 700 + i * 250, a: [-12, q.y, q.crest - 3, 12, q.y + 60, q.lip + 3], b: [-20, q.y - 3, q.lip + 14, 20, q.y + 40, i < 2 ? G.blocks[i + 2].crest + 4 : -190] }); });
  });
}
