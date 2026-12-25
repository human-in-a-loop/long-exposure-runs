// Things to ride on the channel floor, and the two road bridges over it.
import { MAT, SURF, PAL } from '../../materials.js';
import { track, frames, shade, transition } from '../../kit.js';
import { DEG, lerp } from '../../../core/math.js';
import { floorY, lineZ, bankY, footZ, ease, N, S, bankAt } from './shape.js';
import { RAW } from './shell.js';

const PAINT = (c) => ({ c, mat: MAT.PAINT }), SIDE = (c) => ({ c, mat: MAT.CONCRETE, surf: SURF.NORIDE });
/** Run fn in a frame facing down the channel (local +Z is west) with y = 0 on the floor. */
const west = (b, x, z, fn) => b.at(x, floorY(x), z, 270, fn);

/** Run fn in a frame that sits on the painted stripes at x and faces down the channel along them. */
const onLine = (b, x, fn) => b.at(x, floorY(x), lineZ(x), Math.atan2(-1, lineZ(x - 0.5) - lineZ(x + 0.5)) / DEG, fn);

/** Top of a ramp from its side view [[z, y, nz, ny], ...], with flanks that slope down to y = base: whoever drifts into one rides over it instead of into it. */
function berm(b, w, pts, { flare = 1.3, base = 0, style, side }) {
  b.profile(-w / 2, w / 2, pts, { sides: false, ends: false, style });
  for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], out = (r) => w / 2 + (r[1] - base) * flare; if (q[0] - p[0] < 1e-6 || p[1] + q[1] < 2 * base + 0.03) continue; for (const s of [-1, 1]) { const F = [[s * w / 2, p[1], p[0]], [s * w / 2, q[1], q[0]], [s * out(q), base, q[0]], [s * out(p), base, p[0]]]; b.poly(s > 0 ? F : F.reverse(), side, { ao: s > 0 ? [1, 1, 0.7, 0.7] : [0.7, 0.7, 1, 1] }); } }
}
/** Side view of a hump: rolls up gently, throws you off its lip, falls away behind. The back is a ramp too, so whoever comes the other way meets no wall. */
function humpLine({ h = 1.1, up = 22, down = 34, foot = 0.4 } = {}) {      // it starts a centimetre above the floor, or the two would flicker
  const t = track(0, 0.01, 0).arc(up, h / (1 - Math.cos(up * DEG))), d = track(t.z, t.y, -down).line((h - foot) / Math.sin(down * DEG)); if (foot) d.arc(0, foot / (1 - Math.cos(down * DEG)));
  return { pts: [...t.pts, ...d.pts], lip: t.z, len: d.z };
}
const hump = (b, c, o = {}, side = PAL.plum) => { const H = humpLine(o); berm(b, o.w || 9, H.pts, { style: PAINT(c), side: PAINT(side) }); return H; };

/**
 * The painted river lifts off the floor as five rails side by side: wherever you hit the ramp, one of them is yours.
 * The ramp is a flat six degrees and the rails begin at its lip, so at any speed the board is on a rail at once instead of floating over it.
 */
function strings(b, x, len, colours, c) {
  onLine(b, x, () => {
    const h = 0.48, lip = 3.4, end = lip + len, ramp = () => berm(b, 4.6, [[0, 0.01], [lip, 0.37], [lip + 1.34, 0.01]], { style: PAINT(c), side: PAINT(PAL.plum) });
    ramp(); b.at(0, 0, end + lip, 180, ramp);
    colours.forEach((q, i) => b.rail([[(i - 2) * 0.82, h, lip + 0.05], [(i - 2) * 0.82, h, end - 0.05]], { posts: 0, r: 0.05, c: q }));
    for (let i = 0; i <= 3; i++) { const z = lerp(lip + 0.5, end - 0.5, i / 3); b.box(-1.9, 0, z - 0.07, 1.9, h - 0.1, z + 0.07, { c: PAL.white, mat: MAT.CONCRETE, solid: false }, { faces: 'zZY' }); }
  });
}

/** A row of concrete waves along the stripes, sloped at the sides so that you can come at them from anywhere. */
function waves(b, x0, n, { len = 8.5, h = 0.8, w = 8, colours }) {
  const path = (s) => { let x = x0, l = 0; while (l < s) { const d = Math.min(0.25, s - l), k = lineZ(x - 0.1) - lineZ(x + 0.1); x -= d / Math.hypot(1, k / 0.2); l += d; } return x; }, y = (s) => 0.01 + h / 2 * (1 - Math.cos(2 * Math.PI * s / len));
  for (let i = 0; i < n; i++) { const P = Array.from({ length: 8 }, (_, k) => { const s = (i + k / 7) * len, x = path(s); return [x, floorY(x) + y(s), lineZ(x)]; }), H = (k) => y((i + k / 7) * len) - 0.005; b.sweep(frames(P), (s, k) => [[w / 2 + H(k) * 1.4, -H(k)], [w / 2, 0], [-w / 2, 0], [-w / 2 - H(k) * 1.4, -H(k)]], PAINT(colours[i % colours.length]), { smooth: false }); }
}

/**
 * Where the Ditch starts: a diving board on the north headland. It rolls you off the deck and into the channel even if you only stand there,
 * and a guide bends the landing into the stripes. Below it a pool, painted and padded: people who ollie off the board come down hard.
 */
export const BOARD = { x: 18.4, z: 319.1, yaw: 306, h: 1.8 };
function divingBoard(b) {
  const q = BOARD; b.at(q.x, 0, q.z, q.yaw, () => { const t = track(0, q.h, 0).arc(-20, 5).line(1.9).arc(9, 7), d = track(t.z, t.y, -20).lineToY(0.01); berm(b, 4.6, [[-3.6, 0.01], [-1.2, q.h], ...t.pts, ...d.pts].map((p) => p.slice(0, 2)), { flare: 0.8, base: 0, style: PAINT(PAL.hotPink), side: PAINT(PAL.white) }); });
  const L = [[q.x, q.z], [9, 326], [1, 331], [-8, 334.6], [-17, 335.2], [-25, lineZ(-25)]]; b.guide(L.map(([x, z], i) => [x, i ? Math.min(0, bankY(x, z)) : 1, z]), { r: 5, k: 0.7 });
  const O = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, x = -1.5 + 11 * Math.sin(a), z = 335.5 + 8 * Math.cos(a), f = footZ(N, 1, x) + 0.02; return [x, Math.max(z, f)]; }), at = (p, k, y) => [lerp(-1.5, p[0], k), floorY(p[0]) + y, lerp(336, p[1], k)], soft = { mat: MAT.TILE, surf: SURF.SOFT };
  b.poly(O.map((p) => at(p, 0.93, 0.02)), { ...soft, c: PAL.flagBlue }); O.forEach((p, i) => { const r = O[(i + 1) % O.length]; b.poly([at(p, 0.93, 0.02), at(p, 1, 0.02), at(r, 1, 0.02), at(r, 0.93, 0.02)], { ...soft, c: i % 2 ? PAL.white : PAL.flagRed }); });
}

/** Everything on the riding line between the step-up and the tide gate: one thing to do every four seconds or so. */
function rapids(b) {
  const Q = PAL, river = [Q.white, Q.turquoise, Q.turquoise, Q.turquoise, Q.white];
  strings(b, 47, 13, river, Q.hotPink);
  onLine(b, 8, () => hump(b, Q.tangerine));
  onLine(b, -31, () => hump(b, Q.hotPink, { h: 1.2 }));
  waves(b, -58, 4, { colours: [Q.cobalt, Q.turquoise] });
  strings(b, -109, 12, river, Q.mustard);
  onLine(b, -146, () => b.at(3.2, 0, 0, 0, () => hump(b, Q.lime, { w: 16, h: 1, up: 20, down: 18, foot: 0.3 })));           // gentle both ways: people come off the freeway in this direction at 20 m/s, and there is a bridge
  onLine(b, -216, () => b.at(-1.7, 0, 0, 0, () => hump(b, Q.stuccoCoral, { w: 12.5, h: 1, up: 13 })));      // (both wide on one side: that is where people pass who do not follow the stripes; and this one is shallow, people come off the freeway drop at 25 m/s)
  onLine(b, -254, () => hump(b, Q.turquoise, { h: 1.3 }));
  strings(b, -291, 14, [Q.hotPink, Q.mustard, Q.white, Q.turquoise, Q.cobalt], Q.tangerine);
}

function jumps(b) {
  const table = { style: PAINT(PAL.turquoise), side: PAINT(PAL.plum) }, step = { style: PAINT(PAL.stuccoCoral), side: PAINT(PAL.cobalt) }, ramp = (h, a) => track(0, 0.012, 0).arc(a, h / (1 - Math.cos(a * DEG)));
  const rims = (w, pts) => { for (const s of [-1, 1]) b.edge(pts.map((p) => [s * w / 2, p[1], p[0]]), { kind: 'ledge' }); };
  // Long jump: lip at x 232, table from x 225, landing slope from x 203 to x 181
  let lip; west(b, 250.8, 337, () => { const k = ramp(2.6, 15.5); lip = k.z; berm(b, 10, k.pts, { style: PAINT(PAL.hotPink), side: PAINT(PAL.plum) }); for (const x of [-1, 1]) b.box(x * 5.0 - 0.12, 0, lip - 0.5, x * 5.0 + 0.12, 3.6, lip + 0.1, { c: PAL.white, mat: MAT.METAL, solid: false }); });
  west(b, 231.2, 337, () => { const t = track(0, 0.012, 0).arc(32, 3.5).line(3.7).arc(10, 3.5); fill(b, 10, 2.6, t, 19.6 - lip); t.arc(0, 3.5).line(20).arc(-9.5, 60); const from = t.z + 0.2; t.line(10.5).arc(0, 30); berm(b, 16, t.pts, table); rims(16, t.pts); arrows(b, t.pts, from, 2, 5); });
  // Step-up: lip at x 98, table from x 91
  west(b, 106.6, 337, () => { const k = ramp(1.5, 20); lip = k.z; berm(b, 8, k.pts, { style: PAINT(PAL.mustard), side: PAINT(PAL.plum) }); });
  west(b, 96.6, 337, () => { const t = track(0, 0.012, 0).arc(32, 4).line(1.5).arc(10, 4); fill(b, 8, 1.5, t, 10 - lip); t.arc(0, 4).line(13).arc(-10, 30).line(9).arc(0, 20); berm(b, 12, t.pts, step); rims(12, t.pts); });
}
/** Shallow dip from the lip of a kicker (height h) to its table: nobody short of speed ends up in a trench, and it rolls both ways. No hidden end walls: they catch riders at the lip.
 *  It ends where the front of the table still climbs a little, so that the two meet at an angle and do not flicker.
 *  It falls away steeply right behind the lip. That matters: over a blunt edge the board follows the ground for a moment and the whole jump is lost. */
const fill = (b, w, h, t, z0) => berm(b, w, Array.from({ length: 11 }, (_, i) => { const u = i / 10, y = (q) => h + (t.y - h + 0.012) * q - 2 * q * (1 - q) ** 2, z = (q) => -z0 + (t.z + z0) * q, e = 0.01, lo = Math.max(0, u - e), hi = Math.min(1, u + e), dz = z(hi) - z(lo), dy = y(hi) - y(lo), l = Math.hypot(dz, dy); return [z(u), y(u), -dy / l, dz / l]; }), { style: PAINT(PAL.white), side: PAINT(PAL.plum) });
/** Chevrons on the straight part of a landing (on the curved part they would sink in). pts: its profile, from: metres along Z. */
function arrows(b, pts, from, n, step) {
  const y = (z) => { let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < z) i++; const p = pts[i], q = pts[i + 1]; return p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]) + 0.015; };
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const z = from + k * step, P = [[0, z + 2.4], [s * 5, z], [s * 5, z + 1.6], [0, z + 4]].map(([x, q]) => [x, y(q), q]); b.poly(s > 0 ? P.reverse() : P, { c: PAL.white, mat: MAT.LANE, solid: false }); }
}

function hips(b) {
  // Pyramids: four-way banks to pump, carve and hop
  const pyramid = (x, z, w, h, c) => b.at(x, floorY(x), z, 270, () => b.at(0, 0, -w / 2, () => { b.funbox({ w: w * 0.3, h, up: w * 0.35, top: w * 0.3, down: w * 0.35, side: w * 0.35, style: PAINT(c) }); }));
  pyramid(-204, 311.5, 9, 0.8, PAL.mustard); pyramid(-151, 352, 15, 1.9, PAL.hotPink); pyramid(-262, 324, 10, 1.1, PAL.turquoise); pyramid(-314, 348, 12, 1.4, PAL.tangerine);
  // Tide gate at the mouth: the channel ends in a quarter pipe, with a gap at each side down to the lake
  const x = -340, h = 3.4, R = 3.7, w = 30; west(b, x, 337, () => { b.quarter({ w, R, h, deck: 1.2, style: PAINT(PAL.white), sideStyle: SIDE(PAL.steelGreen) }); const run = transition(R, h).at(-1).d; for (let i = 0; i <= 5; i++) b.box(-w / 2 + i * (w - 0.6) / 5, 0, run + 1.2, -w / 2 + 0.6 + i * (w - 0.6) / 5, h + 0.9, run + 1.7, { c: PAL.steelGreen, mat: MAT.METAL }); b.rail([[-w / 2, h + 0.9, run + 1.45], [w / 2, h + 0.9, run + 1.45]], { posts: 0, r: 0.06, c: PAL.mustard }); });
}

function stairsAndLedges(b) {
  // Stairs lie on the straight banks; a small landing pokes out of the lip so every step stands clear of the slope.
  // Low kerbs to grind on both sides, and shoulders outside them: whoever rides along the bank goes over the stairs, not into them.
  const flight = (x, side, c) => {
    const sg = side === 'n' ? 1 : -1, B = bankAt(side === 'n' ? N : S, x), h = -floorY(x), n = 27, L = n * 0.388, deck = { c: RAW.deck, mat: MAT.CONCRETE }, kerb = { c, mat: MAT.CONCRETE };
    b.at(x, floorY(x), B.lip + sg * 1.3, sg > 0 ? 0 : 180, () => {
      b.stairs({ w: 3, n, rise: h / n, run: 0.388, style: deck, rails: c === PAL.hotPink ? [0] : [], sides: false }); b.box(-2.1, 0, -1.3, 2.1, h, 0, deck, { faces: 'Y' });
      const E = [[-1.25, h + 0.01], [-0.7, h + 0.2], [0, h + 0.2], [L, 0.2], [L + 0.7, 0.01]], base = [h, h, h, 0, 0];
      for (const k of [-1, 1]) {
        const put = (Q, st) => b.poly(k > 0 ? Q : Q.reverse(), st);
        for (let i = 0; i < 4; i++) { const p = E[i], q = E[i + 1], P = (x, e, y) => [k * x, y, e[0]]; put([P(1.5, p, p[1]), P(1.5, q, q[1]), P(2.1, q, q[1]), P(2.1, p, p[1])], kerb); put([P(1.5, p, base[i]), P(1.5, q, base[i + 1]), P(1.5, q, q[1]), P(1.5, p, p[1])], kerb); put([P(2.1, p, p[1]), P(2.1, q, q[1]), P(4, q, q[1] - 1.9), P(4, p, p[1] - 1.9)], deck); }
        for (const w of [1.5, 2.1]) b.edge(E.slice(1, 4).map((e) => [k * w, e[1], e[0]]), { kind: 'ledge' });
      }
    });
  };
  flight(-108, 's', PAL.turquoise); flight(-291, 'n', PAL.hotPink); flight(-300, 's', PAL.mustard); flight(-330, 'n', PAL.cobalt);
  // Ledges along the floor; its ends and sides are little ramps, so running into it puts you on top of it
  for (const [x, z, len, c] of [[-285, 8, 12, PAL.turquoise]]) west(b, x, lineZ(x) + z, () => { const P = [[-1.4, 0.01], [0, 0.45], [len, 0.45], [len + 1.4, 0.01]]; berm(b, 0.9, P, { flare: 0.75, style: { c, mat: MAT.CONCRETE }, side: { c: PAL.plum, mat: MAT.CONCRETE } }); for (const s of [-0.45, 0.45]) b.edge(P.map((p) => [s, p[1], p[0]]), { kind: 'ledge' }); });
  west(b, 218, 353, () => b.rail([[0, 0.45, 0], [0, 0.45, 9]], { c: PAL.mustard, r: 0.05 })); west(b, -290, 329, () => b.rail([[0, 0.4, 0], [0, 0.4, 4], [0, 0.75, 8], [0, 0.75, 12]], { c: PAL.hotPink, r: 0.05 }));
}

/** Road bridge across the channel at x. gap: z range of the opening in both parapets, over a matching pad on the floor. */
function bridge(b, x, gap, c) {
  const zn = bankAt(N, x).lip, zs = bankAt(S, x).lip, y = -0.95, st = { c, mat: MAT.CONCRETE }, road = { c: PAL.asphalt, mat: MAT.ASPHALT }, X0 = x - 7, X1 = x + 7;
  b.quad([X0, 0, zs], [X1, 0, zs], [X1, 0, zn], [X0, 0, zn], road);
  // One shallow arch from bank to bank and no piers: people swing wide here at 20 m/s and need the whole floor.
  const zc = (zn + zs) / 2, P = [0, 9, 16, 21, 25, 28.5, 31.5, 34.5].map((d) => [d, d > 34 ? y : y - Math.min(1, (d / 28.5) ** 3)]), A = [...P.slice(1).reverse().map(([d, h]) => [zc - d, h]), ...P.map(([d, h]) => [zc + d, h])];
  for (let i = 0; i < A.length - 1; i++) { const [z0, h0] = A[i], [z1, h1] = A[i + 1]; b.quad([X0, h0, z0], [X1, h0, z0], [X1, h1, z1], [X0, h1, z1], st); b.quad([X0, h0, z0], [X0, h1, z1], [X0, 0, z1], [X0, 0, z0], st); b.quad([X1, h1, z1], [X1, h0, z0], [X1, 0, z0], [X1, 0, z1], st); }
  for (const [a, e] of [[X0, X0 + 0.5], [X1 - 0.5, X1]]) for (const [p, q] of [[zn - 6, gap[0]], [gap[1], zs + 6]]) { b.box(a, 0, p, e, 0.72, q, st, { grind: 'xX' }); for (const z of [p, q - 0.8]) b.box(a - 0.12, 0, z, e + 0.12, 1.05, z + 0.8, { c: PAL.white, mat: MAT.CONCRETE }); }
  for (let z = zn + 3; z < zs; z += 6) for (const s of [-1.6, 1.6]) b.box(x + s - 0.12, 0.012, z, x + s + 0.12, 0.016, z + 3, { c: PAL.laneYellow, mat: MAT.LANE, solid: false, detail: true }, { faces: 'Y' });
  // pad under the opening, long enough for people to roll through and to land on from both sides
  west(b, x + 19, (gap[0] + gap[1]) / 2, () => { const t = track(0, 0.01, 0).arc(9, 14).lineToY(1.6).arc(0, 14); const back = t.pts.map((p) => [38 - p[0], p[1], -p[2], p[3]]).reverse(); berm(b, gap[1] - gap[0], [...t.pts, ...back], { flare: 2.2, style: PAINT(PAL.stuccoMint), side: PAINT(PAL.plum) }); });      // (gentle sides: a steep one throws you into the bridge)
}

export function buildPark(b) {
  jumps(b); divingBoard(b); rapids(b); hips(b); stairsAndLedges(b); bridge(b, 120, [317, 325], PAL.turquoise); bridge(b, -120, [347, 355], PAL.stuccoCoral);
  // soft riding lines. Down the middle it follows the stripes; under the broken freeway it swings on up the tall wall, further than the paint does
  // It runs on into the tide gate because a guide that ends in the open pulls people back to its last point.
  const L = []; for (let x = 330; x >= -352; x -= x < 90 && x > -256 ? 3 : 6) { const z = lineZ(x) - 11 * ease(1 - Math.abs(x + 182) / 52); L.push([x, bankY(x, z), z]); }
  b.guide(L, { r: 7, k: 0.55 }); for (const [x, r] of [[-228, 19], [-240, 15], [-252, 11]]) b.guide(L.filter((p) => p[0] < 64 && p[0] > x), { r, k: 0.6 });
  b.guide([[290, floorY(290), 321], [106, floorY(106), 321], [84, floorY(84), 322], [62, floorY(62), 324], [50, floorY(50), 326.5]], { r: 5, k: 0.5 }); b.guide([[290, floorY(290), 351], [150, floorY(150), 351]], { r: 5.5, k: 0.5 });
}
