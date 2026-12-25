// Life on the banks: palms, lamps, lifts, jokes, signs, and where the game knows this place by name.
import { MAT, SURF, PAL } from '../../materials.js';
import { shade } from '../../kit.js';
import { palm, lamp, bench, cone, blob } from '../../props.js';
import { rng, TAU, lerp } from '../../../core/math.js';
import { CREST, N, S, floorY, bankAt, bankPoint, slopePoint, bankNormal, footZ } from './shape.js';
import { face, RAW } from './shell.js';
import { X as NX, START } from './nowhere.js';
import { BOARD } from './park.js';

function puddle(b, x, z, rx, rz, seed) { const r = rng(seed), y = floorY(x) + 0.012, n = 14; b.poly(Array.from({ length: n }, (_, i) => { const a = TAU * i / n, k = r.range(0.72, 1.1); return [x + Math.sin(a) * rx * k, y, z + Math.cos(a) * rz * k]; }), { c: 0x7fa3b8, mat: MAT.CHROME, solid: false }); }
function couch(b, x, y, z, yaw, c) { const s = { c, mat: MAT.PLAIN, surf: SURF.SOFT }; b.at(x, y, z, yaw, () => { b.box(-1.1, 0.12, -0.45, 1.1, 0.48, 0.5, s, { grind: 'z' }); b.box(-1.1, 0.12, 0.3, 1.1, 0.95, 0.55, { ...s, c: shade(c, 0.85) }); for (const k of [-1.25, 0.99]) b.box(k, 0.05, -0.45, k + 0.26, 0.68, 0.5, { ...s, c: shade(c, 0.92) }); }); }
function trolley(b, x, y, z, yaw, tip) { const s = { c: PAL.steelCoping, mat: MAT.METAL, solid: false, detail: true }; b.at(x, y, z, yaw, () => b.tilt(tip ? 90 : 0, 0, () => b.at(0, 0, tip ? -0.45 : 0, () => { for (const k of [0.45, 0.72, 0.98]) b.tube([[-0.28, k, -0.45], [0.28, k, -0.45], [0.33, k, 0.45], [-0.33, k, 0.45]], 0.018, s, { seg: 3, closed: true }); for (const [px, pz] of [[-0.28, -0.45], [0.28, -0.45], [0.33, 0.45], [-0.33, 0.45], [0, -0.45], [0, 0.45], [-0.3, 0], [0.3, 0]]) b.tube([[px, 0.1, pz * 0.9], [px, 0.98, pz]], 0.014, s, { seg: 3, caps: false }); b.box(-0.28, 0.42, -0.42, 0.28, 0.45, 0.42, s); b.tube([[-0.34, 1.05, 0.6], [0.34, 1.05, 0.6]], 0.03, { ...s, c: PAL.flagRed }, { seg: 5 }); for (const [px, pz] of [[-0.25, -0.38], [0.25, -0.38], [0.25, 0.38], [-0.25, 0.38]]) b.cyl(px, 0, pz, 0.07, 0.12, 0.07, 6, { ...s, c: PAL.ink }); }))); }

/** Paint a flat shape onto a straight stretch of bank: points are [metres west of x, metres up the slope]. */
function mural(b, side, x, pts, c, lift = 0.015) {
  const keys = side === 'n' ? N : S, sg = side === 'n' ? 1 : -1, B = bankAt(keys, x), n = bankNormal(keys, sg, x, 0.8); face(b, pts.map(([u, s]) => { const p = slopePoint(B, sg, s); return [x - u, p[1] + n[1] * lift, p[0] + n[2] * lift]; }), n, { c, mat: MAT.LANE, solid: false }, () => 1);
}
const disc = (u, s, r, n = 24, a0 = 0, a1 = TAU) => Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, i / (a1 - a0 < 6 ? n - 1 : n)); return [u + r * Math.sin(a), s + r * Math.cos(a)]; });
function murals(b) {
  // sleepy sun rising over the stripes, south wall by the lake
  const sun = (x, side, c1, c2) => { mural(b, side, x, disc(0, 7.2, 3.6), c1); mural(b, side, x, disc(0, 7.2, 2.7), c2, 0.03); for (const s of [-1, 1]) { mural(b, side, x, [...disc(s * 1.05, 7.6, 0.62, 10, Math.PI * 0.5, Math.PI * 1.5), ...disc(s * 1.05, 7.6, 0.44, 10, Math.PI * 0.5, Math.PI * 1.5).reverse()], PAL.ink, 0.045); } mural(b, side, x, [...disc(0, 6.6, 0.8, 10, Math.PI * 0.62, Math.PI * 1.38), ...disc(0, 6.75, 0.72, 10, Math.PI * 0.62, Math.PI * 1.38).reverse()], PAL.ink, 0.045); };
  sun(-352, 's', PAL.tangerine, PAL.mustard); sun(-246, 's', PAL.white, PAL.stuccoButter); sun(122 + 14, 'n', PAL.hotPink, PAL.stuccoCoral);
  // a catfish as long as a bus, north wall
  const x = -302, F = (p, c, l) => mural(b, 'n', x, p, c, l); F([[0, 6.6], [2, 8.6], [6, 9.9], [11, 9.6], [16, 8.2], [20, 7.4], [24.5, 9.8], [23, 7], [24.5, 4.3], [20, 6.2], [15, 5], [9, 4.3], [3, 4.7]], PAL.turquoise); F([[2.2, 4.95], [9, 4.3], [15, 5], [20, 6.2], [13, 6.3], [6, 5.9]], PAL.white, 0.03); F([[9, 9.8], [11.5, 11.6], [14.5, 8.7]], PAL.cobalt); F(disc(3.2, 7.7, 0.75, 14), PAL.white, 0.03); F(disc(3.0, 7.7, 0.38, 12), PAL.ink, 0.045); for (let i = 0; i < 4; i++) F([[7 + i * 2.6, 9], [8 + i * 2.6, 9], [9.4 + i * 2.6, 6.4], [8.4 + i * 2.6, 6.4]], PAL.cobalt, 0.03); F([[0.6, 6], [-3.4, 4.4], [0.9, 5.7]], PAL.cobalt, 0.03); F([[0.4, 6.5], [-4, 6.8], [0.4, 6.8]], PAL.cobalt, 0.03);
}

/** Big graphics on the bare floor: run-up arrows, targets and a hopscotch of dashes. */
function floorPaint(b) {
  const flat = (pts, c, k = 1, st = { mat: MAT.LANE, solid: false }) => b.poly(pts.map(([x, z]) => [x, floorY(x) + 0.015 * k, z]), { ...st, c }), ring = (x, z, r, c, k, st) => flat(Array.from({ length: 26 }, (_, i) => { const px = x + r * Math.sin(TAU * i / 26); return [px, Math.max(footZ(N, 1, px) + 0.03, Math.min(footZ(S, -1, px) - 0.03, z + r * Math.cos(TAU * i / 26)))]; }), c, k, st);      // (cut off where a wall begins)
  for (let i = 0; i < 4; i++) { const x = 278 - i * 6; for (const s of [-1, 1]) { const P = [[x, 337 + s * 9], [x - 3, 337 + s * 9], [x - 7.5, 337 + s * 4], [x - 4.5, 337 + s * 4]]; flat(s > 0 ? P : P.reverse(), [PAL.hotPink, PAL.tangerine, PAL.mustard, PAL.white][i]); } }
  // The first three are padded: that is where people come down who ollie off the lip of a big jump, or shoot off the end of the wave wall.
  const soft = { mat: MAT.PLAIN, surf: SURF.SOFT }; for (const [x, z, r, c, st] of [[171.5, 337, 9.5, [PAL.mustard, PAL.white, PAL.hotPink], soft], [57.5, 337.4, 7, [PAL.turquoise, PAL.white, PAL.plum], soft], [-231.5, 312.5, 8, [PAL.lime, PAL.white, PAL.turquoise], soft], [-296, 324, 6, [PAL.hotPink, PAL.white, PAL.mustard]]]) c.forEach((q, i) => ring(x, z, r * [1, 0.68, 0.36][i], q, i + 1, st));
}

/** The channel ends in the lake: a sloping apron and two piers with beacons. */
function mouth(b) {
  const x = -380, f = floorY(x), g = { c: RAW.wet, mat: MAT.CONCRETE }, prof = (keys, sg) => { const B = bankAt(keys, x); return Array.from({ length: 10 }, (_, j) => bankPoint(B, sg, j / 9)); }, n = prof(N, 1), s = prof(S, -1);
  b.quad([x - 14, f - 2.4, s[0][0]], [x, f, s[0][0]], [x, f, n[0][0]], [x - 14, f - 2.4, n[0][0]], g);
  face(b, [[x, -9, 287], [x, 0, 287], ...n.slice().reverse().map((p) => [x, p[1], p[0]]), [x, -9, n[0][0]]], [-1, 0, 0], g); face(b, [[x, -9, 387], [x, 0, 387], ...s.slice().reverse().map((p) => [x, p[1], p[0]]), [x, -9, s[0][0]]], [-1, 0, 0], g);
  for (const [z, d] of [[n[0][0], 1], [s[0][0], -1]]) { const P = [[x, f, z], [x - 14, f - 2.4, z], [x - 14, -9, z], [x, -9, z]]; face(b, P, [0, 0, -d], g); }
  face(b, [[-303, -9, 287], [-303, 0, 287], [x, 0, 287], [x, -9, 287]], [0, 0, -1], { c: RAW.base, mat: MAT.CONCRETE }, () => 0.85); face(b, [[-372, -9, 387], [-372, 0, 387], [x, 0, 387], [x, -9, 387]], [0, 0, 1], { c: RAW.base, mat: MAT.CONCRETE });
  for (const [z, c, l] of [[293, PAL.flagRed, 0xff5a4a], [381, PAL.turquoise, 0x59ffd0]]) b.at(x + 5, 0, z, 0, () => { b.cyl(0, 0, 0, 1.6, 0.5, 1.6, 14, { c: PAL.white, mat: MAT.CONCRETE }, { grind: true }); for (let i = 0; i < 4; i++) b.cyl(0, 0.5 + i * 1.5, 0, 1.1 - i * 0.13, 2 + i * 1.5, 0.97 - i * 0.13, 12, { c: i % 2 ? PAL.white : c, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { cap: i === 3 }); b.cyl(0, 6.5, 0, 0.45, 7.4, 0.45, 10, { c: l, mat: MAT.GLOW, solid: false }); b.cyl(0, 7.4, 0, 0.75, 8.1, 0.1, 10, { c, mat: MAT.METAL, solid: false }); b.glow({ p: [0, 7, 0], c: l, r: 3.5, day: true, pool: 16 }); });
}

export function buildDressing(b) {
  murals(b); floorPaint(b); mouth(b); const r = rng(12);
  // palms and lamps along both promenades
  let i = 0; for (let x = 278; x > -372; x -= 15, i++) for (const side of ['n', 's']) {
    const sg = side === 'n' ? 1 : -1, B = bankAt(side === 'n' ? N : S, x), lampy = (i + (sg > 0 ? 0 : 1)) % 3 === 0, z = lampy ? B.lip - sg * (B.top > 0.02 ? 2.2 : 0.9) : (side === 'n' ? 289.4 : 384.6) + r.range(-0.8, 0.8) * 1.2; if (Math.abs(Math.abs(x) - 120) < 9 || Math.abs(x - NX) < 14 && side === 's' || (x === 8 || x === -217) && side === 'n' || Math.abs(B.lip - z) < 0.8 || (sg > 0 ? B.lip < 293 : B.lip > 381)) continue;
    b.at(x, 0, z, lampy ? (sg > 0 ? 0 : 180) : 0, () => (lampy ? lamp(b, { kind: 'cobra', h: 7.5, c: PAL.hotPink, arm: 2.6 }) : i % 2 === (sg > 0 ? 0 : 1) ? palm(b, { h: r.range(8, 13), seed: i * 2 + (sg > 0 ? 1 : 0), fronds: 8 }) : 0));
  }
  // little marker lights set in the foot of the banks, so the floor reads after dark
  for (let k = 0; k < 24; k++) { const x = 272 - k * 26.5, side = k % 2, z = side ? footZ(S, -1, x) - 0.6 : footZ(N, 1, x) + 0.6, c = [PAL.turquoise, PAL.hotPink, PAL.mustard][k % 3]; b.box(x - 0.5, floorY(x) + 0.004, z - 0.12, x + 0.5, floorY(x) + 0.012, z + 0.12, { c, mat: MAT.GLOW, solid: false }, { faces: 'Y' }); b.glow({ p: [x, floorY(x) + 0.3, z], c, r: 1.1, pool: 17 }); }
  // jokes on the floor, clear of the riding lines: a couch in a drain, one with a view, one in the shade of the broken freeway
  couch(b, 160, floorY(160) + 0.24, 291.6, 180, PAL.plum); couch(b, 222, 0, 373.4, 180, PAL.mustard); couch(b, -180, floorY(-180), 361, 180, PAL.stuccoCoral); trolley(b, 190.6, floorY(190), 350.4, 60, true); trolley(b, 146, floorY(146), 361, -30, false); trolley(b, -236.5, floorY(-236), 343.4, 20, false);
  for (const [x, z, a, c] of [[262, 351, 3.4, 2.6], [190, 350, 2.6, 1.8], [134, 356, 3, 1.6], [30, 338, 3, 2], [-46, 337, 3.6, 1.8], [-98, 347, 2.6, 2], [-206, 341, 4, 2.4], [-236, 343, 2.6, 1.4], [-300, 349, 3, 2], [-332, 316.5, 3, 1.3]]) puddle(b, x, z, a, c, Math.round(x * 3 + z));
  for (const [x, z] of [[258, 329], [258, 345], [68, 345.5], [70, 327.5], [-160, 341], [-200, 341]]) b.at(x, floorY(x), z, () => cone(b));
  for (const [x, z] of [[24, 303], [4, 303], [-14, 300], [-64, 366], [-50, 370], [-78, 372]]) b.at(x, 0, z, z > 337 ? 180 : 0, () => bench(b, { len: 2.4, c: PAL.turquoise })); blob(b, 14, 0.5, 301, 0.9, PAL.hedge, 4); blob(b, -57, 0.5, 372, 1, PAL.hedge, 6);
  // lifts
  const top = [364.3, floorY(364.3), 337];         // on the first metre of the drop: it rolls by itself, and from here you can see where it goes
  b.lift({ p: [268, floorY(268), 316.8], to: top, yaw: 270, label: 'Spillway crest' }); b.lift({ p: [276, 0, 291], to: top, yaw: 270, label: 'Spillway crest' });
  const out = START; b.lift({ p: [-208, floorY(-208), 364], to: out, yaw: 180, label: 'Nowhere' }); b.lift({ p: [-150, 0, 384.4], to: out, yaw: 180, label: 'Nowhere' });
  // signs
  b.at(127.05, -0.9, 337, 270, () => b.sign({ text: 'THE DITCH', w: 12, h: 1.6, style: { bg: '#ff4f8b', fg: '#f6f1e6', border: '#f6f1e6', font: 'block' } }));
  b.at(-338, 0, 386, 0, () => { b.sign({ text: 'NO SWIMMING\n(SERIOUSLY)', w: 3.2, h: 1.7, both: true, res: 0.6, style: { bg: '#f6f1e6', fg: '#e2413c', border: '#e2413c', font: 'sans' } }); });
  b.at(280, 0, 288.4, 180, () => b.sign({ text: 'WINDY PALMS\nFLOOD CONTROL', w: 5, h: 2, both: true, res: 0.7, style: { bg: '#25c0b7', fg: '#26222e', border: '#f6f1e6', font: 'block' } }));
  b.at(160, 0.5, 307.2, 180, () => b.sign({ text: 'DRAIN LOUNGE', w: 7, h: 1.2, glow: true, both: true, res: 0.8, style: { bg: '#26222e', fg: '#ff4f8b', font: 'script', neon: true } })); b.glow({ p: [160, 1.1, 308.6], c: 0xff4f8b, r: 3, day: true, pool: 9 });
  // places by name
  b.spawn({ id: 'spillway', name: 'The Spillway', p: top, yaw: 270, desc: 'Fifty-five metres down a frozen wave, then six hundred more of Ditch.', icon: 'dam', order: 3 });
  const T = BOARD, a = T.yaw * Math.PI / 180, go = 1;           // on the first of the slope, so it rolls by itself
  b.spawn({ id: 'ditch', name: 'The Ditch', p: [T.x + Math.sin(a) * go, T.h - 0.1, T.z + Math.cos(a) * go], yaw: T.yaw, desc: 'A river of paint without the river.', icon: 'pipe', order: 11 });
  b.spawn({ id: 'nowhere', name: 'Exit to Nowhere', p: out, yaw: 180, desc: 'The freeway stops here. You do not have to.', icon: 'ramp', order: 13 });
  b.zone({ name: 'The Spillway', sub: 'Runs fastest dry', box: [284, -7, 305, 386, 75, 369] }); b.zone({ name: 'Nowhere Ramp', sub: 'Exit only', box: [-255, 3, 340, -160, 45, 466] }); b.zone({ name: 'The Burrow', sub: 'Lights on', box: [-27, -7, 305.5, 61, -0.3, 312.5] }); b.zone({ name: 'The Ditch', sub: 'No swimming', box: [-395, -8, 287, 296, 12, 387] });
  const g = (name, pts, a, c) => b.gap({ name, pts, a, b: c });
  g('No Lifeguard', 600, [2, -1, 317, 20, 2.5, 331], [-22, -6, 322, 10, -1.6, 348]);
  g('Monsoon Gap', 2500, [230, -5, 331, 236, 0, 343], [176, -7, 328, 213, 0, 346]); g('High Water Mark', 1200, [94, -6, 332, 101, 0, 342], [50, -4.6, 330, 88, 0, 344]);
  g('Exit Only', 3000, [NX - 7, 20, 367, NX + 7, 27, 376], [NX - 7, -7, 330, NX + 7, 17, 364]); g('Low Bridge Hop', 900, [112, -1, 316, 128, 2, 326], [100, -6, 314, 141, -2.5, 328]); g('Toll Free', 900, [-128, -1, 346, -112, 2, 356], [-141, -6, 344, -99, -2.5, 358]);
  g('Gate Crasher', 800, [-347, -4, 320, -338, 0, 354], [-347, -4, 320, -330, 0, 354]); g('Return to Sender', 1800, [-198, 3, 286, -162, 9, 300], [-200, -6, 286, -160, 6, 302]); g('Big Splash of Paint', 700, [303, 0, 343, 348, 45, 358], [283, -6, 343, 345, 44, 358]);
}
