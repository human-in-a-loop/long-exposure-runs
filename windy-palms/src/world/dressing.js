// Street life that stands still: lamps, palms, trees, signals, shelters, parked cars, billboards, festoons and flags.
import { MAT, SURF, PAL } from './materials.js';
import { shade } from './kit.js';
import { BLOCKS, ROADS, KERB, EL } from './layout.js';
import { rng, TAU } from '../core/math.js';
import { palm, tree, lamp, bench, planter, bin, hydrant, lights, post } from './props.js';
import { walls, sign, deco } from './buildings/common.js';
import { CARS } from './buildings/cars.js';

/** Stretches of pavement left empty because people land or roll in there: block id, side, from, to in the block's own x or z. */
const KEEP = {
  C4R1: [['s', -27, 6]], C4R2: [['s', -23, 12], ['e', -26, 19]], C5R3: [['n', -12, 1]], C1R1: [['w', -6, 6]], C7R3: [['w', -9, 9]], C1R5: [['s', -17, 14], ['w', -20, 14], ['e', -16, 14]],
  C1R4: [['w', -14, 9], ['s', -10, -2]], C3R2: [['w', -10, 3], ['e', -1, 10], ['s', -30, -25], ['n', 25, 30]], C6R1: [['s', -10, 10]], C5R4: [['e', -10, -4]], C2R2: [['e', 0, 6]], C5R2: [['n', -12, 12], ['w', -28, -23]],
  C7RV: [['n', -23, -17]], C4R4: [['w', -10, 0], ['e', -7, -1]], C2R3: [['w', -27, -21], ['e', -20, -14]],
};
/** On these sides a row of ledges stands beside the pavement and brings its own soft line. */
const OWN = new Set(['C5R1s', 'C5R2s', 'C2R1s', 'C1R3w', 'C3R4s', 'C1R2w']);
/** Lamps, trees, bins and benches stand this far in from the kerb, in one line, so the rest of the pavement is clear to ride. */
const LINE = 0.5;
/** The clear lane is this far in from the kerb. v: where along the block. On half of one side a railway box stands in the way, so it runs further in. */
const lane = (B, s, v) => (B.id + s === 'C2R3e' && v < 0 ? 3.5 : 2.6);
/** Stairs and lifts of the railway stations stand on these pavements: [x0, z0, x1, z1]. */
const STATIONS = EL.stations.map((s, i) => (i ? [s.x - 12, s.z - 28, s.x - 6, s.z + 8] : [s.x - 8, s.z - 12, s.x + 28, s.z + 12]));
const PALMY = new Set([-280, -200, -40, 200]);
/** Where every traffic signal hangs, so moving lights can be put in its lenses: { p, yaw (degrees, way the lenses look), axis }. */
export const SIGNALS = [];

export function build(b) {
  SIGNALS.length = 0; BLOCKS.forEach((B, i) => side(b, B, i)); parked(b); BOARDS.forEach((o) => billboard(b, o)); festoons(b); crossings(b);
}

// ---------------------------------------------------------------- pavements
function side(b, B, i) {
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, X = (B.x1 - B.x0) / 2, Z = (B.z1 - B.z0) / 2;
  b.at(cx, KERB, cz, () => walls(b, [-X, -Z, X, Z], B.id === 'C5R4' ? 'sew' : 'nsew', (L, s) => {
    const c = { n: B.z0 - 7, s: B.z1 + 7, e: B.x1 + 7, w: B.x0 - 7 }[s], ns = s === 'e' || s === 'w', el = Math.abs(c) === 120 && Math.abs(ns ? cz : cx) < 120, palmy = ns && PALMY.has(c), r = rng(i * 41 + s.charCodeAt(0)), seed = i * 8 + s.charCodeAt(0);
    const loc = (u) => ({ s: u - X, n: X - u, e: Z - u, w: u - Z })[s], wide = L < 60 ? L / 66 : 1;
    const free = (u, pad = 0.6) => { const v = loc(u), w = b.pt(u, 0, -LINE); if (u < 4 || u > L - 4 || Math.abs(u - L / 2) < 2.7 + pad) return false; if ((KEEP[B.id] || []).some(([k, a, e]) => k === s && v > a - pad && v < e + pad)) return false; return !STATIONS.some((q) => w[0] > q[0] - pad && w[0] < q[2] + pad && w[2] > q[1] - pad && w[2] < q[3] + pad); };
    const put = (u, fn, { pad, z = -LINE, yaw = 0 } = {}) => { u *= wide; if (free(u, pad)) { b.at(u, 0, z, yaw, fn); return true; } return false; };
    let glow = 0; for (const u of [8, 48]) put(u, () => lamp(b, el ? { h: 5, arm: 1.3, c: PAL.steelGreen, halo: !glow++, pool: 13 } : { h: 7, c: palmy ? PAL.plum : PAL.steelGreen, light: palmy ? 0xffb98a : 0xffc987, halo: !glow++, pool: 16 }));
    signal(b, ns, el);
    if (palmy) for (const u of [14, 26, 41, 55]) put(u, () => palm(b, { h: r.range(9.5, 13), seed: seed + u, lean: 0.5, fronds: 12 }));
    else if (!el) { if (B.type !== 'bungalows') for (const u of [16, 42]) put(u + r.range(-1, 1), () => tree(b, { h: r.range(5, 6.2), r: r.range(1.5, 1.9), seed: seed + u, c: r.pick([PAL.treeLeaf, 0x86994a, 0x5f8a4a, 0xb98a3f]) })); }
    else for (const u of [17, 44]) put(u, () => planter(b, { w: 2.4, d: 0.9, h: 0.55, c: PAL.stuccoCream, seed: seed + u }), { pad: 1.6, z: -0.6 });
    put(9.4, () => bin(b, { c: r.pick([PAL.steelGreen, PAL.cobalt, PAL.plum]) })); if (r.chance(0.55)) put(59.5, () => hydrant(b, { c: r.pick([PAL.flagRed, PAL.mustard, PAL.turquoise]) })); if (r.chance(0.6)) put(20.5, () => boxes(b, seed), { pad: 1.4, yaw: 180 });
    if (r.chance(0.45)) put(51.5, () => bench(b, { c: r.pick([PAL.woodDeck, PAL.turquoise, PAL.hotPink]) }), { pad: 1.2 }); if (r.chance(0.5)) put(24.4, () => racks(b, r.pick([PAL.hotPink, PAL.turquoise, PAL.mustard])), { pad: 1.6 });
    if (SHELTERS.includes(B.id + s)) put(38.2, () => shelter(b), { pad: 2.2, z: -0.15 });
    // a very soft line down the clear part of the pavement: hands off the stick, the board drifts past the furniture instead of into it
    if (!OWN.has(B.id + s)) for (const [a, e] of [[5, L / 2 - 4], [L / 2 + 4, L - 5]]) { let ok = true; for (let u = a; u <= e; u += 2) if (!free(u, 0)) ok = false; const z = -lane(B, s, loc((a + e) / 2)); if (ok) b.guide([[a, 0, z], [e, 0, z]], { r: 2.1, k: 0.35 }); }
  }));
}
/**
 * Where a pavement stops, the straight way on is a quay wall, a park's corner post or the edge of the basin. These soft lines carry a rider with idle hands
 * on from there: over the bridges, along the edge of the parks, round the corner by the river and the lake. Nothing is drawn, and steering beats them.
 * ALONG: [axis, road centre, side, from, to, metres from the centre]. No pavement on these stretches, so the line runs just inside the kerb (6.9: between the kerb and the railway posts).
 */
const ALONG = [['z', -280, 1, -33, 33], ['z', -200, -1, -33, 33], ['z', -200, 1, -33, 33], ['z', -200, 1, 127, 268], ['z', -120, -1, -33, 33], ['z', -120, -1, 127, 196], ['z', -120, 1, -33, 36], ['z', -120, 1, 48, 113, 6.9], ['z', -40, -1, 46, 113], ['z', -40, 1, 46, 113],
  ['z', 120, -1, -33, 33], ['z', 120, 1, -33, 36], ['z', 120, 1, 48, 196, 6.9], ['z', 200, -1, -33, 113, 5], ['x', 200, -1, -193, -127], ['x', 200, -1, 127, 268]];
/** Corners: where the turn begins, way in, way out, radius. The Melrose is stuck half open and fast riders come down Gravity Ave, so nobody is led on to those two bridges. */
const CORNERS = [[-49.6, -49, 0, 1, -1, 0, 7], [-30.4, -49, 0, 1, 1, 0, 7], [30.4, -49, 0, 1, -1, 0, 7], [49.6, -49, 0, 1, 1, 0, 7], [49.6, 49, 0, -1, 1, 0, 7], [30.4, 192, 0, 1, 1, 0, 7], [49.6, 192, 0, 1, -1, 0, 7], [-282, 190.4, -1, 0, 0, -1, 12], [-279, 209.6, -1, 0, 0, 1, 11]];
function crossings(b) {
  const line = (P, k, r = 2.4) => b.guide(P.map(([x, z]) => [x, 0.1, z]), { r, k }), bend = (x, z, hx, hz, tx, tz, R, lead = 6) => [[x - hx * lead, z - hz * lead], ...[0, 0.25, 0.5, 0.75, 1].map((t) => { const p = R * Math.sin(t * TAU / 4), q = R * (1 - Math.cos(t * TAU / 4)); return [x + hx * p + tx * q, z + hz * p + tz * q]; }), [x + hx * R + tx * (R + 12), z + hz * R + tz * (R + 12)]];
  for (const [axis, c, s, from, to, o = 5.2] of ALONG) {
    const at = (d, t) => (axis === 'z' ? [c + s * d, t] : [t, c + s * d]), join = (t, g) => { const [x, z] = at(10, t + g * 26), B = BLOCKS.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1), k = axis === 'z' ? (s < 0 ? 'e' : 'w') : s < 0 ? 's' : 'n', d = B && 7 + lane(B, k, -g); return B ? [[d, 17], [d - 1.4, 11.5], [o + 1, 5]].slice(B.id + k === 'C3R4s' ? 1 : 0).map(([p, q]) => at(p, t + g * q)) : []; };      // straight to the corner first: the lamps and signals stand by the kerb
    line([...join(from, -1), at(o, from), at(o, to), ...join(to, 1).reverse()], 0.6);
  }
  for (const c of [-120, 120]) line([[c + 6.9, 54], [c + 6.4, 46], [c + 5.2, 38], [c + 5.2, 33]], 0.7);      // from beside the railway posts on to the bridge
  for (const c of CORNERS) line(bend(...c), 0.9, 4);
  // whoever shoots straight across the river road is turned along it, the way the cars go, instead of into the quay wall
  for (const s of [-1, 1]) { for (const x of [-240, -160, -80, 0, 80, 160]) for (let i = -20; i <= 20; i += 8) line(bend(x + i, s * 43, 0, -s, -s, 0, 6.5, 2), 1, 4); }
  // whoever drifts to the right after the leap off the garage roof is led through the gap in the yard wall
  for (const P of [[[-278, 392], [-277, 406], [-272, 417], [-265, 428], [-260, 440]], [[-286, 390], [-284, 403], [-278, 414], [-269, 425], [-261, 438]], [[-295, 388], [-292, 400], [-285, 411], [-275, 421], [-264, 432], [-258, 442]]]) line(P, 0.9, 4);
  for (const s of [-1, 1]) line([[214, 30.4], [208, 32], [198, 37], [188, 40], [170, 40.5]].map(([x, z]) => [x, s * z]), 0.5);      // round the basin, not into it
  line([-1, 1].flatMap((s) => [[-262, 49.6], [-282, 49.6], [-287.7, 48.5], [-292.6, 45.2], [-295.9, 40.3], [-297, 34.6]].map(([x, z]) => [x, s * z])[s < 0 ? 'slice' : 'reverse']()), 0.9);      // the lake footbridge
  line([[-262, -110.4], [-276, -110.6], [-284, -113], [-296, -123.5], [-304, -131], [-312, -134.5], [-324, -136], [-345, -136]], 0.7);      // on to the pier
}
const SHELTERS = ['C1R2w', 'C2R1n', 'C6R2e', 'C4R4s', 'C5R1e', 'C1R4s', 'C7R2w', 'C2R3s'];
/** Signal by the stop line, looking back at the traffic that drives along this kerb. */
function signal(b, ns, el) {
  const st = deco(PAL.steelGreen, MAT.METAL, { detail: true }), far = el ? 0.35 : 4.1, y = el ? 3.1 : 5.4; b.at(4.6, 0, -LINE, () => {
    b.cyl(0, 0, 0, 0.09, y + 0.5, 0.06, 5, st, { cap: false }); post(b, 0.1, 2.4); if (!el) b.box(-0.04, y + 0.36, 0, 0.04, y + 0.46, far, st, { faces: 'xXYy' });
    b.box(-0.12, y - 0.55, far - 0.17, 0.14, y + 0.55, far + 0.17, deco(PAL.mustard, MAT.METAL, { detail: true }), { faces: 'xXYyzZ' });
    [0x8a2f28, 0x8a6a20, 0x2f7a52].forEach((c, k) => { const h = y + 0.33 - k * 0.33; b.poly(Array.from({ length: 6 }, (_, i) => [0.15, h + 0.12 * Math.sin(i * TAU / 6), far - 0.12 * Math.cos(i * TAU / 6)]), deco(c, MAT.FROST, { detail: true })); }); SIGNALS.push({ p: b.pt(0.16, y, far), yaw: b.yaw(90), axis: ns ? 'z' : 'x' });
  });
}
/** Three little news boxes, facing -Z. */
function boxes(b, seed) { [PAL.flagRed, PAL.cobalt, PAL.mustard].forEach((c, i) => { const x = (i - 1) * 0.58; b.box(x - 0.25, 0.12, -0.2, x + 0.25, 1.0 + ((seed + i) % 3) * 0.1, 0.2, { c, mat: MAT.METAL, solid: false, detail: true }); b.quad([x + 0.18, 0.55, -0.21], [x - 0.18, 0.55, -0.21], [x - 0.18, 0.9, -0.21], [x + 0.18, 0.9, -0.21], deco(PAL.white, MAT.PLAIN, { detail: true })); }); b.box(-0.75, 0, -0.12, 0.75, 0.55, 0.12, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
/** Bike rack: one bent rail with two hoops under it. The straight top is there to be ground. */
function racks(b, c) {
  const st = { c, mat: MAT.METAL, solid: false, detail: true }, T = (P) => b.tube(P.map(([x, y]) => [x, y, 0]), 0.04, st, { seg: 3, caps: false });
  T([[-1.25, 0], [-1.25, 0.6], [-1.1, 0.72], [1.1, 0.72], [1.25, 0.6], [1.25, 0]]); for (const x of [-0.45, 0.45]) T([[x - 0.2, 0], [x - 0.2, 0.7], [x + 0.2, 0.7], [x + 0.2, 0]]);
  b.box(-1.25, 0, -0.04, 1.25, 0.74, 0.04, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.edge([[-1.2, 0.76, 0], [1.2, 0.76, 0]], { kind: 'rail' });
}
/** Bus shelter with a sloping roof and a poster, open towards the street (+Z), 3.6 m long. */
function shelter(b) {
  const f = { c: PAL.turquoise, mat: MAT.METAL, surf: SURF.NORIDE }; for (const x of [-1.8, 1.72]) { b.box(x, 0, -1.4, x + 0.08, 2.5, -1.32, f, { faces: 'xXzZ' }); b.box(x, 0, -0.2, x + 0.08, 2.7, -0.12, f, { faces: 'xXzZ' }); }
  b.box(-1.8, 0.3, -1.38, 1.8, 2.3, -1.33, { c: PAL.glassTeal, mat: MAT.CHROME, surf: SURF.NORIDE }, { faces: 'zZ' }); b.profile(-2, 2, [[-1.6, 2.48], [0.1, 2.72]], { base: 2.4, style: { c: PAL.hotPink, mat: MAT.METAL, surf: SURF.METAL } }); b.quad([-2, 2.42, -1.6], [2, 2.42, -1.6], [2, 2.6, 0.1], [-2, 2.6, 0.1], deco(PAL.white)); b.box(-1.3, 0.42, -1.25, 1.3, 0.5, -0.85, { c: PAL.woodDeck, mat: MAT.WOOD }, { faces: 'xXYZy' });
  b.at(-1.7, 0.45, -0.75, 90, () => sign(b, 'bus', { text: 'BUS\nEVENTUALLY', w: 1.1, h: 1.7, style: { bg: '#2b55c9', fg: '#f6f1e6', border: '#f2ac2e' }, glow: true, both: true, res: 0.5 })); b.glow({ p: [0, 2.3, -0.7], c: 0xe8f4ff, r: 1.2, pool: 6 });
}

// ---------------------------------------------------------------- parked cars
function parked(b) {
  const r = rng(4242), K = Object.keys(CARS), C = [PAL.flagRed, PAL.turquoise, PAL.mustard, PAL.hotPink, PAL.cobalt, PAL.stuccoMint, PAL.tangerine, PAL.stuccoCream, PAL.plum, PAL.stuccoSky], step = { dumpling: 4.6, breadbox: 5.6, plank: 6.4 }; let n = 0;
  ROADS.forEach((R, i) => {
    if (R.bridge || i % 4 === 0 || (Math.abs(R.c) === 120 && Math.min(R.a, R.b) >= -120 && Math.max(R.a, R.b) <= 120)) return;      // bike lanes and railway posts own these kerbs
    if (R.axis === 'z' && R.c === 40 && Math.min(R.a, R.b) < 75) return;      // riders come down here at 28 m/s out of the elevator shaft
    for (const s of [-1, 1]) {
      const m = (R.a + R.b) / 2, w = R.axis === 'z' ? [R.c + s * 9, m] : [m, R.c + s * 9], B = BLOCKS.find((q) => w[0] > q.x0 && w[0] < q.x1 && w[1] > q.z0 && w[1] < q.z1); if (!B || (KEEP[B.id] || []).length && r.chance(0.5)) continue;
      for (const z0 of [r.range(12, 15), r.range(42, 45)]) { let z = z0; for (let k = 0; k < 2 && n < 44; k++) { const t = r.pick(K), L = step[t]; if (z + L > (z0 < 30 ? 28 : 57)) break; if (r.chance(0.42)) { const [x, zz, yaw] = R.axis === 'z' ? [R.c + s * 5.8, R.a + 7 + z + L / 2, s < 0 ? 0 : 180] : [R.a + 7 + z + L / 2, R.c + s * 5.8, s > 0 ? 90 : 270]; if (!blocked(B, x, zz)) { b.at(x, 0, zz, yaw + r.range(-1.5, 1.5), () => CARS[t](b, r.pick(C), r.pick([PAL.white, PAL.ink, PAL.stuccoCream]))); n++; } } z += L; } }
    }
  });
}
/** Is this kerb in front of a landing? */
const blocked = (B, x, z) => { const u = x - (B.x0 + B.x1) / 2, v = z - (B.z0 + B.z1) / 2, X = (B.x1 - B.x0) / 2, Z = (B.z1 - B.z0) / 2; return (KEEP[B.id] || []).some(([s, a, e]) => (s === 's' ? v > Z && u > a - 3 && u < e + 3 : s === 'n' ? v < -Z && u > a - 3 && u < e + 3 : s === 'e' ? u > X && v > a - 3 && v < e + 3 : u < -X && v > a - 3 && v < e + 3)); };

// ---------------------------------------------------------------- billboards and festoons
const BOARDS = [
  { on: 'C4R4', x: 18, z: 16, roof: 7.6, face: 0, w: 12, h: 4.6, text: 'LAKE PACIFIGAN\nNOW WITH WATER', bg: '#25c0b7', fg: '#26222e', border: '#f6f1e6' },
  { on: 'C7R2', x: 1, z: -17, roof: 7.6, face: 180, w: 12, h: 4.6, text: 'THIS SPACE\nFOR RANT', bg: '#f6f1e6', fg: '#e2413c', border: '#26222e' }, { on: 'C5R4', x: -19, z: 4, roof: 11.2, face: 90, w: 12, h: 4.6, text: 'DR. SCAB\nKNEES & ELBOWS', bg: '#ff4f8b', fg: '#fff3d6', border: '#fff3d6' },
  { on: 'C1R4', x: 19, z: 18, roof: 11.2, face: 270, w: 12, h: 4.6, text: 'BIG SLICE AIRLINES\nWE FOLD FOR YOU', bg: '#f2ac2e', fg: '#a32a22', border: '#a32a22' }, { on: 'C3R4', x: 21, z: -18, roof: 11.2, face: 180, w: 12, h: 4.6, text: 'MILD SAUCE\nFEEL SOMETHING', bg: '#cf3b25', fg: '#ffe2a0', border: '#ffe2a0' },
  { on: 'C6R2', x: 22, z: 15, roof: 14.2, face: 90, w: 12, h: 4.6, text: 'HUMPHREY HATS\nFOR YOUR HEAD', bg: '#6b3f74', fg: '#a6d13f', border: '#a6d13f' },
];
/** Rooftop billboard on a timber and steel frame. face: the way it looks, in degrees (0 south). */
function billboard(b, { on, x, z, roof, face, w, h, text, bg, fg, border }) {
  const B = BLOCKS.find((q) => q.id === on); b.at((B.x0 + B.x1) / 2 + x, KERB + roof, (B.z0 + B.z1) / 2 + z, face + 180, () => {
    const S = deco(PAL.steel, MAT.METAL); for (const k of [-0.36, 0, 0.36]) { b.box(k * w - 0.1, 0, 0.3, k * w + 0.1, 2 + h, 0.5, S, { faces: 'xXzZ' }); b.quad([k * w - 0.08, 0, 2.6], [k * w + 0.08, 0, 2.6], [k * w + 0.08, 2 + h * 0.7, 0.5], [k * w - 0.08, 2 + h * 0.7, 0.5], S); }
    b.box(-w / 2 - 0.25, 1.8, 0.02, w / 2 + 0.25, 2.2 + h, 0.3, deco(shade(PAL.steelGreen, 0.9), MAT.METAL), { faces: 'xXYyzZ' }); b.at(0, 2, 0, () => b.sign({ text, w, h, style: { bg, fg, border }, back: false, glow: true, res: 0.8 }));
    b.box(-w / 2, 1.5, -0.9, w / 2, 1.58, 0, deco(PAL.woodDeck, MAT.WOOD), { faces: 'xXYyz' }); for (const k of [-0.3, 0.3]) b.box(k * w - 0.2, 1.6, -0.85, k * w + 0.2, 1.75, -0.6, deco(0xfff0c8, MAT.GLOW)); b.glow({ p: [0, 2 + h / 2, -1], c: 0xffe6b8, r: 4.5, pool: 0 });
  });
}
/** Strings of bulbs over Rush St, the going-out street, and the top of Fairfax. */
function festoons(b) {
  for (const [x, Z] of [[-200, [-181, -168, -147, -134]], [-200, [-101, -88, -67, -56]], [-200, [59, 72, 93, 104]], [200, [-101, -87, -66]]]) Z.forEach((z, i) => {
    for (const s of [-1, 1]) b.at(x + s * 7.75, KERB, z, () => { b.cyl(0, 0, 0, 0.07, 6.4, 0.05, 5, deco(PAL.ink, MAT.METAL), { cap: false }); post(b, 0.08, 2.4); }); const q = Z[i + 1]; b.at(0, KERB, 0, () => { lights(b, [x - 7.75, 6.3, z], [x + 7.75, 6.3, z], { n: 8, sag: 0.7, glows: 1, c: i % 2 ? 0xffd08a : 0xff9fb8 }); if (q !== undefined && q - z < 15) lights(b, [x + 7.75, 6.3, z], [x - 7.75, 6.3, q], { n: 9, sag: 0.8, glows: 0.5, c: 0xffd08a }); });
  });
}
