// The lakefront: promenade with its sea wall and terraces, the river mouth between two jetties, and the flat strip south of the Ditch.
import { MAT, SURF, PAL } from '../materials.js';
import { transition, shade, mixCol } from '../kit.js';
import { bench } from '../props.js';
import { rng } from '../../core/math.js';
import { CITY, BEACH, RIVER, SOUTH, PIER, PLOTS, beachY } from '../layout.js';
import { blindArch, LIP } from './river.js';
import { sheet, span, spanCuts, minus, mark, markWave, face, bar, railing, lantern, lerp, kerbWall } from './util.js';

const X0 = BEACH.x1, X1 = CITY.x0, OPEN = 8;                                         // promenade from the sand to Lakeshore Blvd
const TERRACES = [-184, -72, 232];
export function buildShore(b) { promenade(b); for (const z of TERRACES) terrace(b, z); mouth(b); south(b); }

function promenade(b) {
  const Z = [[CITY.z0, RIVER.z0], [RIVER.z1, CITY.z1]], tone = [PAL.stuccoCream, mixCol(PAL.stuccoCoral, PAL.concreteWarm, 0.4)];
  for (const [p, q] of Z) {
    sheet(b, [X0, -295, X1], spanCuts(p, q, 11, [PLOTS.sandbar.z0, PLOTS.sandbar.z1, PIER.z0, PIER.z1]), 0, { mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { color: (i, j) => shade(tone[(i + j) & 1], 0.96) });
    // bike lane beside the road, paint waves by the lake
    mark(b, -290.6, p + 1, -288.2, q - 1, mixCol(PAL.turquoise, PAL.asphalt, 0.12), 0.012); for (let z = p + 6; z < q - 4; z += 8) mark(b, -289.45, z, -289.33, z + 3, PAL.white, 0.022);
    [[PAL.cobalt, 0], [PAL.white, 0.55], [PAL.mustard, 1.1]].forEach(([c, o]) => markWave(b, p + 1, q - 1, 8, (z) => -298.4 + o + Math.sin(z / 14) * 1.5, 0.55, c, 0.012));
  }
  const S = PLOTS.sandbar, gaps = [[PIER.z0, PIER.z1], [RIVER.z0, RIVER.z1], [S.z0, S.z1], ...TERRACES.map((z) => [z - OPEN, z + OPEN])];
  for (const [p, q] of minus(CITY.z0 + 3, CITY.z1 - 3, gaps)) for (const [u, v] of minus(p, q, span(p, q, 34).slice(1, -1).map((z) => [z - 1.6, z + 1.6]))) {        // sea wall with little gateways to the sand
    kerbWall(b, X0, X0 + 0.5, u, v, 0.45, { style: { mat: MAT.CONCRETE, c: PAL.white }, grind: 'xX' }); b.box(X0 - 0.02, -0.4, u + 1.5, X0, 0.36, v - 1.5, { mat: MAT.PLAIN, c: PAL.turquoise, solid: false, detail: true }, { faces: 'x' });
  }
  for (const [i, z] of [-196, -170, -100, -54, 41, 200, 214, 254, 276].entries()) b.at(-292.2, 0, z, 90, () => lantern(b, { h: 5, c: i & 1 ? PAL.cobalt : PAL.steelGreen, pool: 15 }));
  // wave benches: long curling ledges
  for (const [z, c] of [[-92, PAL.hotPink], [206, PAL.turquoise], [262, PAL.tangerine]]) b.at(-295.2, 0, z, 0, () => {
    const n = 14, at = (i) => [Math.sin(i / n * Math.PI * 2) * 1.1, i / n * 14 - 7], w = 0.36; for (let i = 0; i < n; i++) { const [x, u] = at(i), [y, v] = at(i + 1); b.prism([[x - w, u], [x + w, u], [y + w, v], [y - w, v]], 0, 0.42, { mat: MAT.PAINT, c }, { sides: false }); }
    for (const s of [-1, 1]) { const P = Array.from({ length: n + 1 }, (_, i) => { const [x, z1] = at(i); return [x + s * w, z1]; }); face(b, P, 0, 0.42, { mat: MAT.PAINT, c: shade(c, 0.85) }, -s); b.edge(P.map(([x, z1]) => [x, 0.42, z1]), { kind: 'ledge' }); } for (const e of [0, n]) { const [x, u] = at(e); face(b, [[x - w, u], [x + w, u]], 0, 0.42, { mat: MAT.PAINT, c }, e ? 1 : -1); }
  });
  for (const [z, l] of [[-108, 7], [-60, 6]]) b.at(-292.4, 0, z, 0, () => b.ledge({ w: 2, h: 0.26, len: l, style: { mat: MAT.PAINT, c: PAL.mustard } }));
  for (const z of [-200, -164, 193, 246]) b.at(-292, 0, z, 90, () => bench(b, { c: PAL.woodPly }));
}

/** Deck reaching out over the sand, with wide steps, a handrail and a long ramp at the end. */
function terrace(b, z) {
  const x1 = -318, drop = 0.85, wood = { mat: MAT.WOOD, c: PAL.woodDeck };
  b.box(x1, -1.6, z - OPEN, X0, 0, z + OPEN, { mat: MAT.CONCRETE, c: PAL.concreteWarm }, { faces: 'xYzZ', top: wood });
  b.at(x1, -drop, z - 3, 270, () => b.stairs({ w: 10, n: 5, rise: 0.17, run: 0.36, rails: [-2, 2], style: { mat: MAT.CONCRETE, c: PAL.concreteWarm } }));
  b.at(x1, -1.35, z + 5, 270, () => { const T = [[0, 1.35], [8, 0.02]]; b.profile(-3, 3, T, { base: -0.5, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.CONCRETE, c: PAL.white } }); });
  for (const s of [-1, 1]) railing(b, [[X0 + 0.6, 0, z + s * (OPEN - 0.15)], [x1 + 0.4, 0, z + s * (OPEN - 0.15)]], { h: 0.62, c: PAL.white });
  b.at(-313, 0, z - 5, 90, () => b.ledge({ w: 0.8, h: 0.42, len: 6, style: { mat: MAT.CONCRETE, c: PAL.stuccoMint } }));
}

/** The river runs out between two jetties at riverwalk level, each with a striped beacon at the end. */
function mouth(b) {
  const W = RIVER.walkW, Y = RIVER.walkY, end = -416, flushA = -365, flushB = -356;
  for (const s of [-1, 1]) {
    const wall = s * 33, edge = s * 22, bank = (p, q) => [Math.min(p, q), Math.max(p, q)], X = cutsAt(end, X0);
    sheet(b, X, [wall, s * 28.4, edge].sort((p, q) => p - q), Y, { mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { color: (i, j) => ((s < 0 ? j : 1 - j) ? mixCol(PAL.concreteWarm, PAL.stuccoCoral, 0.3) : PAL.concrete) });
    const [a0, a1] = bank(edge, edge + s * 0.38); b.box(end, Y, a0, X0, Y + LIP, a1, { mat: MAT.CONCRETE, c: PAL.white }, { faces: s < 0 ? 'xzY' : 'xZY' }); b.edge(span(end, X0, 30).map((x) => [x, Y + LIP, edge + s * 0.2]), { kind: 'ledge' });
    // sloping stone under the water side, and round the end
    const stone = { mat: MAT.CONCRETE, c: PAL.concreteDark, surf: SURF.ROCK }; for (const [p, q] of pairs(span(end, X0, 28))) { const P = [[p, Y + LIP, edge], [q, Y + LIP, edge], [q, -8.5, edge - s * 3.4], [p, -8.5, edge - s * 3.4]]; b.poly(s < 0 ? P.reverse() : P, stone); }
    { const P = [[end, Y, wall], [end, Y, edge], [end - 3.4, -9.5, edge], [end - 3.4, -9.5, wall]]; b.poly(s < 0 ? P : P.reverse(), stone); }
    // retaining wall against the sand while the beach is higher, open where the two meet, sea side beyond
    const sand = X.filter((x) => x >= flushB - 1e-6), top = (x) => Math.max(Y + 0.1, beachY(x) + 0.14); face(b, sand.map((x) => [x, wall]), Y, top, { mat: MAT.BRICK, surf: SURF.CONCRETE, c: PAL.brickTan }, -s);
    for (const [p, q] of pairs(sand)) { const P = [[p, top(p), wall], [q, top(q), wall], [q, top(q), wall + s * 0.5], [p, top(p), wall + s * 0.5]]; b.poly(s < 0 ? P : P.reverse(), { mat: MAT.CONCRETE, c: PAL.white }); face(b, [[p, wall + s * 0.5], [q, wall + s * 0.5]], (x) => beachY(x) - 0.6, top, { mat: MAT.CONCRETE, c: PAL.white }, s); }
    b.edge(sand.map((x) => [x, top(x), wall + s * 0.1]), { kind: 'ledge' });
    for (const [p, q] of pairs(X.filter((x) => x <= flushA + 1e-6))) { const P = [[p, Y, wall], [q, Y, wall], [q, -9.8, wall + s * 3], [p, -9.8, wall + s * 3]]; b.poly(s < 0 ? P.reverse() : P, stone); }
    { const P = [[flushA, Y, wall], [flushB, Y, wall], [flushB, -6.2, wall + s * 2.4], [flushA, -6.2, wall + s * 2.4]]; b.poly(s < 0 ? P.reverse() : P, { ...stone, surf: SURF.CONCRETE }); }
    for (let i = 0; i < 6; i++) { const x = -307.5 - i * 6; blindArch(b, s, x, Math.min(3.75, beachY(x - 2) + 4), i + (s > 0 ? 3 : 0)); }
    rocks(b, s, end);
    // turn-around quarter and the beacon behind it
    const d = transition(2.2, 1.5).at(-1).d; b.at(-405 + d, Y, s * 27.5, 270, () => b.quarter({ w: 9, R: 2.2, h: 1.5, deck: 1.6, style: { mat: MAT.PAINT, c: s < 0 ? PAL.hotPink : PAL.turquoise } }));
    b.at(-411.6, Y, s * 27.5, 0, () => beacon(b, s < 0 ? PAL.hotPink : PAL.turquoise)); for (const x of [-322, -350, -380]) b.at(x, Y, s * 23, s < 0 ? 180 : 0, () => lantern(b, { h: 4.2, c: PAL.cobalt }));
    b.at(-338, Y, s * 26.3, 90, () => b.ledge({ w: 0.9, h: 0.42, len: 9, style: { mat: MAT.CONCRETE, c: PAL.stuccoButter } })); b.at(-392, Y, s * 27, 90, () => b.rail([[0, 0.45, 0], [0, 0.45, 8]], { c: PAL.mustard, square: true, r: 0.04, posts: 4 }));
  }
  // footbridge that carries the promenade over the mouth
  const n = 22, T = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, y = 0.65 * (1 - Math.cos(t * Math.PI * 2)), g = 0.65 * Math.PI * 2 / 66 * Math.sin(t * Math.PI * 2), l = Math.hypot(1, g); return [t * 66, y, -g / l, 1 / l]; });
  b.at(-297, 0, -33, 0, () => {
    b.profile(-3.2, 3.2, T, { base: (z) => T[Math.round(z / 3)][1] - 0.4, style: { mat: MAT.WOOD, c: PAL.woodPly }, sideStyle: { mat: MAT.METAL, c: PAL.white } });
    const S = b._s({ mat: MAT.METAL, c: PAL.stuccoMint, solid: false }), R = T.map((p) => [-3.2, 3.2].map((x) => b.vert(x, p[1] - 0.4, p[0], 0, -1, 0, x, p[0], S, 0.6))); for (let i = 1; i <= n; i++) { b.tri(R[i - 1][0], R[i - 1][1], R[i][1], S); b.tri(R[i - 1][0], R[i][1], R[i][0], S); }
    for (const s of [-1, 1]) { railing(b, T.filter((_, i) => i % 2 === 0).map((p) => [s * 3.1, p[1], p[0]]), { h: 0.62, c: PAL.hotPink, post: 6 });
      for (const [a, z] of [[14, 0], [38, 1], [14, 2]].map(([w, k]) => [w, [0, 14, 52][k]])) { let q = null; for (let i = 0; i <= 8; i++) { const t = i / 8, zz = z + a * t, y = -4.4 + 3.75 * Math.sin(t * Math.PI) ** 0.6, p = [s * 2.9, y, zz]; if (q) bar(b, q, p, 0.3, { c: PAL.white }); q = p; if (i % 2 === 0 && i && i < 8) bar(b, p, [s * 2.9, T[Math.round(zz / 3)][1] - 0.4, zz], 0.12, { c: PAL.white }); } } }
    for (const z of [14, 52]) b.box(-3.1, -8, z - 0.9, 3.1, -3.6, z + 0.9, { mat: MAT.CONCRETE, c: PAL.concreteCool });
  });
}
const pairs = (a) => a.slice(1).map((v, i) => [a[i], v]);
/** Breakpoints of the sand's own grid, so walls and sand meet without slivers, carried on out along the jetty. */
const cutsAt = (a, b) => [...span(a, -365, 13), ...Array.from({ length: 9 }, (_, i) => -359 + i * 7)].concat(-356).sort((p, q) => p - q).filter((v) => v <= b);
function rocks(b, s, end) { const r = rng(s * 5 + 40); for (let i = 0; i < 30; i++) { const out = i % 3 > 0, x = out ? r.range(end - 3, -372) : r.range(end - 4, -310), z = out ? s * r.range(34.5, 37) : s * r.range(18.6, 20.6), q = r.range(0.7, 1.5); b.at(x, -6.4 + r.range(0, 0.4), z, r.range(0, 360), () => b.cyl(0, -0.8, 0, q, q * r.range(0.35, 0.9), q * 0.45, 5, { mat: MAT.CONCRETE, c: shade(PAL.concreteDark, r.range(0.8, 1.15)), solid: false }, { smooth: false })); } }
/** Striped beacon with a lamp room and a cap like a sun hat. */
function beacon(b, c) {
  const r = (y) => 1.7 - y * 0.075, n = 5, h = 1.7; b.box(-1.1, 0, -1.1, 1.1, 3, 1.1, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  for (let i = 0; i < n; i++) b.cyl(0, i * h, 0, r(i * h), (i + 1) * h, r((i + 1) * h), 12, { mat: MAT.PLAIN, c: i & 1 ? PAL.white : c, solid: false }, { cap: false });
  b.cyl(0, n * h, 0, 1.5, n * h + 0.25, 1.5, 12, { mat: MAT.METAL, c: PAL.white, solid: false }, { base: true }); b.cyl(0, n * h + 0.25, 0, 0.75, n * h + 1.6, 0.75, 8, { mat: MAT.GLOW, c: 0xffd890, solid: false }, { cap: false }); b.cyl(0, n * h + 1.6, 0, 1.55, n * h + 2.5, 0.12, 12, { mat: MAT.METAL, c, solid: false }, { cap: false, base: true });
  b.glow({ p: [0, n * h + 0.9, 0], c: 0xffd890, r: 5, day: true, pool: 26 });
}

/** Service road, sheds and pylons below the Ditch, then a cheap flat plain with a raised highway to close the horizon. */
function south(b) {
  const { x0, z0, z1 } = SOUTH, x1 = CITY.x1, road = [396, 408], xs = span(x0, x1, 16.5);
  sheet(b, xs, [z0, road[0]], 0, { mat: MAT.CONCRETE, c: PAL.concreteCool }); sheet(b, xs, road, 0, { mat: MAT.ASPHALT, c: PAL.asphalt }); sheet(b, xs, span(road[1], z1, 14.5), 0, { mat: MAT.CONCRETE, c: mixCol(PAL.concreteDark, PAL.dirt, 0.35), surf: SURF.CONCRETE });
  face(b, [[x0, z0], [x0, z1]], -9, 0, { mat: MAT.CONCRETE, c: PAL.concreteDark }, 1);
  for (let x = x0 + 6; x < x1 - 6; x += 12) mark(b, x, 401.93, x + 5, 402.07, PAL.laneYellow, 0.018); for (const z of [396.5, 407.4]) mark(b, x0 + 1, z, x1 - 1, z + 0.12, PAL.lane, 0.018);
  for (let i = 0; i < 9; i++) { const x = -330 + i * 72; b.at(x, 0, 393.4, 90, () => b.profile(-0.3, 0.3, [[0, 0.02], [0.6, 0.6], [7.4, 0.6], [8, 0.02]], { style: { mat: MAT.CONCRETE, c: i & 1 ? PAL.tangerine : PAL.white }, grind: 'xX' })); }
  [[-300, PAL.stuccoCoral, 44], [-196, PAL.turquoise, 36], [-70, PAL.mustard, 52], [70, PAL.stuccoSky, 40], [196, PAL.hotPink, 46]].forEach(([x, c, w]) => b.at(x, 0, 438, 0, () => shed(b, w, 22, c)));
  for (const [i, x] of [-360, -244, -130, 6, 136, 262].entries()) { pylon(b, x, 416 + (i & 1) * 2); if (i) for (const o of [-5.6, 5.6]) for (const y of [21, 28.5]) { const p = [[-360, -244, -130, 6, 136][i - 1], y, 416 + (i & 1 ? 0 : 2) + o], q = [x, y, 416 + (i & 1) * 2 + o]; let l = p; for (let k = 1; k <= 6; k++) { const t = k / 6, m = [lerp(p[0], q[0], t), lerp(p[1], q[1], t) - 14 * t * (1 - t), lerp(p[2], q[2], t)]; bar(b, l, m, 0.09, { c: PAL.ink }); l = m; } } }
  for (const [i, [p, q]] of pairs(span(x0, x1, 22)).entries()) { b.box(p + 0.15, 0, z1 - 2, q - 0.15, 0.55, z1 - 1.5, { mat: MAT.CONCRETE, c: i & 1 ? PAL.white : PAL.tangerine }, { grind: 'zZ' }); }      // kerb blocks and an unseen wall mark the end of the world
  b.quad([x1, 0, z1 - 1.7], [x0, 0, z1 - 1.7], [x0, 7, z1 - 1.7], [x1, 7, z1 - 1.7], { vis: false, surf: SURF.NORIDE });
  // beyond the edge of play
  const far = { mat: MAT.PLAIN, solid: false }; sheet(b, [x0, -100, 170, 466, 700], [z1, 540, 680, 900], -0.02, { ...far, c: mixCol(PAL.scrub, PAL.dirt, 0.45) }); sheet(b, [466, 700], [120, 300, z1], -0.02, { ...far, c: PAL.scrub }); face(b, [[x0, z1], [x0, 900]], -9, -0.02, { ...far, c: PAL.dirt }, 1);
  const H = 505, deck = { mat: MAT.CONCRETE, c: PAL.concrete, solid: false }; b.box(x0, 9, H - 8, 700, 10.6, H + 8, deck, { faces: 'xyYz', top: { c: PAL.asphalt } }); for (let x = -356; x < 700; x += 44) b.box(x - 1.2, 0, H - 5, x + 1.2, 9, H + 5, deck, { faces: 'xXz' });
  const r = rng(91); for (let i = 0; i < 26; i++) { const x = -350 + i * 40 + r.range(-10, 10), z = r.range(560, 760), w = r.range(12, 26), h = r.range(9, 30); if (i % 4 === 3) { b.cyl(x, 0, z, 7, 9, 7, 9, { ...far, c: PAL.white }); b.cyl(x + 18, 0, z, 5, 13, 5, 9, { ...far, c: PAL.stuccoCream }); } else b.box(x - w, 0, z, x + w, h * (i % 3 ? 0.5 : 1), z + 18, { ...far, mat: i % 3 ? MAT.PLAIN : MAT.OFFICE, c: r.pick([PAL.stuccoCream, PAL.brickTan, PAL.concreteCool, PAL.stuccoPink, PAL.brickRed]) }, { faces: 'xXYz' }); }
}
/** Saw-toothed workshop shed. */
function shed(b, w, d, c) {
  const n = Math.round(w / 9), t = w / n, h = 5; b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, { mat: MAT.LOFT, c }, { faces: 'xXzZ' });
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * t, st = { mat: MAT.METAL, c: shade(c, 0.8), solid: false }; b.quad([x, h, d / 2], [x + t, h + 3, d / 2], [x + t, h + 3, -d / 2], [x, h, -d / 2], st); b.quad([x + t, h, d / 2], [x + t, h, -d / 2], [x + t, h + 3, -d / 2], [x + t, h + 3, d / 2], { mat: MAT.GLOW, c: PAL.glassTeal, solid: false }); for (const s of [-1, 1]) { const P = [[x, h, s * d / 2], [x + t, h, s * d / 2], [x + t, h + 3, s * d / 2]]; b.poly(s > 0 ? P : P.reverse(), st); } }
  b.box(-3, 0, -d / 2 - 1.6, 3, 1.1, -d / 2, { mat: MAT.CONCRETE, c: PAL.concreteWarm }, { grind: 'z' }); b.at(-3, 0, -d / 2 - 0.8, 270, () => b.at(0, 0.008, 5, 180, () => b.bank({ w: 1.6, len: 5, h: 1.1, back: false, style: { mat: MAT.CONCRETE, c: PAL.concreteWarm } })));
}
function pylon(b, x, z) {
  const st = { c: PAL.steel }, k = (y) => 1.9 * (1 - y / 34), C = [[1, 1], [1, -1], [-1, -1], [-1, 1]], P = (c, y) => [x + c[0] * k(y), y, z + c[1] * k(y)]; b.box(x - 1.9, 0, z - 1.9, x + 1.9, 3, z + 1.9, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  C.forEach((c, i) => { bar(b, P(c, 0), P(c, 29), 0.24, st); const e = C[(i + 1) % 4]; for (const [p, q] of [[0, 8], [8, 15], [15, 21]]) bar(b, P(c, p), P(e, q), 0.12, { ...st, detail: true }); }); for (const y of [21, 28.5]) bar(b, [x, y, z - 6], [x, y, z + 6], 0.4, { c: PAL.flagRed });
}
