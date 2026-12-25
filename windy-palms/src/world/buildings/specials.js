// One-off blocks: the tower plazas, theatre, river market, diner, beach shops and bungalows. Same frame as blocks.js.
import { MAT, SURF, PAL } from '../materials.js';
import { roundRect, traceField, smin, transition } from '../kit.js';
import { TAU, lerp, rng } from '../../core/math.js';
import { building, walls, band, awning, door, shutter, sign, shopSign, roof, deco, shade, CORAL, WARM } from './common.js';
import { plaza, loaf, ledgeLine, manualPad, dock, lip, swing, topOf } from './spots.js';
import { AW, gapOver } from './blocks.js';
import * as T from './towers.js';
import { palm, bush, tree } from '../props.js';

export function stackBlock(b) {
  T.stack(b); b.at(-19.1, 0, 28, 90, () => ledgeLine(b, { n: 3, len: 7, c: 0x2c2a33, name: 'Short Stack', pts: 600, ramp: CORAL })); swing(b, -20.9, 12.1, 28);
  b.at(-26, 0, -9, () => loaf(b, { len: 7, c: 0x2c2a33, ramp: CORAL })); b.at(26, 0, -6, () => manualPad(b, { w: 3, len: 10, c: 0x6a5a58 })); b.at(-8.7, 0, -25.5, 90, () => ledgeLine(b, { n: 2, len: 6.6, c: 0x2c2a33, ramp: CORAL }));
}
export function crosswindBlock(b) {
  const h = 1.53, S = { c: PAL.stuccoCream, mat: MAT.CONCRETE }; plaza(b, { x0: -29, x1: 22, z0: -29, z1: 19, h, ramp: 7, style: S, sets: [{ x: 5, w: 8, n: 9, hubba: true, rails: [0], hc: 0x2f7f86 }, { x: -18, w: 6, n: 9 }] });
  b.at(-2, 0, -12, () => T.crosswind(b, { y0: h })); b.at(-27, h, 9, 90, () => manualPad(b, { w: 2.6, len: 7, c: PAL.turquoise })); b.at(-25.5, h, -19, () => loaf(b, { len: 8, c: 0x2f7f86 }));
  b.guide([[31, 0, -2], [22, h, -1], [16.5, h, 2.5], [11, h, 8], [7, h, 13], [5.3, h, 17], [5, h, 19], [5, 0, 22.5], [6.6, 0, 25.6], [10, 0, 28.4]], { r: 3.4, k: 0.85 });      // up from Gravity Ave, round the tower and down the steps. Ends short of the pavement's own line, or people coming the other way would be led to the foot of the steps
  gapOver(b, 'Nine Lives', 700, [0, h - 0.3, 15, 10, h + 1.2, 19.6], [-1, -0.3, 21.6, 11, 0.8, 34]); gapOver(b, 'Nine Lives', 700, [-21, h - 0.3, 15, -15, h + 1.2, 19.6], [-22, -0.3, 21.6, -14, 0.8, 34]);
}
export function cobBlock(b) {
  const put = (x, z, o) => b.at(x, 0, z, () => { T.cob(b, o); b.gap({ name: 'Kernel Panic', pts: 900, a: [-14, 2, -14, 14, 9.5, 14], b: [-36, -0.3, -36, 36, 1.2, 36] }); });      // off the ramp anywhere, on to the ground anywhere
  put(-13, -11, { floors: 14, seed: 1 }); put(14, 12, { floors: 11, hue: 1, seed: 2, a0: Math.PI });
  b.zone({ name: 'The Twin Cobs', sub: 'Parking, but round', box: [-29, -1, -29, 29, 14, 29] });
  for (const [x, z, s] of [[-9, 15.5, 1], [-13, 24, 2], [10, -14.5, 3], [13, -23, 4]]) b.at(x, 0, z, () => { b.box(-2.4, 0, -1.1, 2.4, 0.5, 1.1, { c: PAL.stuccoButter, mat: MAT.CONCRETE }, { grind: 'xXzZ', top: { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS } }); for (const k of [-1.2, 1.2]) b.at(k, 0.4, 0, () => bush(b, { r: 0.75, seed: s * 3 + k, c: 0x8db04a })); });
}
/** Glass cluster on a plaza twelve steps up. The block is turned so +Z here is north, towards the river. */
export function glassBlock(b) {
  const h = 2.04, S = { c: PAL.concreteCool, mat: MAT.CONCRETE }; b.at(0, 0, 0, 180, () => {
    plaza(b, { x0: -29, x1: 29, z0: -23, z1: 18, h, ramp: 0, faces: 'xXYZ', style: S, sets: [{ x: 5.2, w: 6.5, n: 12, hubba: true, rails: [-1.4, 1.4], hc: 0x3a3a46 }] });
    b.at(0, 0, -29, () => b.bank({ w: 58, len: 6, h, back: false, style: S })); b.at(0, 0, -12, () => T.glassCluster(b, h));
    b.box(-29, 0, 18, -24, h, 24, S, { faces: 'xzZY' }); b.at(-10, 0, 21, 270, () => b.bank({ w: 6, len: 14, h, back: false, style: S }));    // way up from the river road
    gapOver(b, 'Cheaper by the Flight', 900, [1, h - 0.3, 14, 9.5, h + 1.2, 18.6], [-1, -0.3, 21.6, 11, 0.8, 35]); b.at(-13, h, 15.5, 90, () => loaf(b, { len: 7, c: 0x3a3a46, ramp: PAL.turquoise }));
  });
}

/** The Breezeway: a picture palace with a giant electric fan over the door. Front faces west. */
export function theatre(b) {
  const h = 0.85, C = PAL.stuccoCoral, S = { c: PAL.stuccoCream, mat: MAT.CONCRETE }, R = [-16, -18, 27, 16];
  b.box(R[0], 0, R[1], R[2], 19, R[3], { c: C, mat: MAT.BRICK, surf: SURF.NORIDE }, { faces: 'XzZ' }); b.box(R[0], 0, R[1], R[2], 24, R[3], { c: C, mat: MAT.PLAIN, surf: SURF.NORIDE }, { faces: 'x' }); roof(b, R, 18.2, { h: 0.8, wall: shade(C, 0.8), out: 0.4, cap: PAL.white }); band(b, R, 18.4, 0.6, 0.4, { c: PAL.white, mat: MAT.CONCRETE }, 'XyzZ');
  walls(b, R, 'nse', (L) => { for (let i = 0; i < Math.floor(L / 5); i++) b.box(2 + i * 5, 0, 0, 3 + i * 5, 17, 0.35, deco(shade(C, 1.1), MAT.BRICK), { faces: 'xXZY' }); door(b, L * 0.24, { c: PAL.plum }); shutter(b, L * 0.7, { w: 3.6, h: 3.4, c: PAL.turquoise }); });
  // front steps with a ramp at both ends
  b.box(-23, 0, -20, -16, h, 20, S, { faces: 'xzZY' }); for (const s of [-1, 1]) b.at(-19.5, 0, 26 * s, s > 0 ? 180 : 0, () => b.bank({ w: 7, len: 6, h, back: false, style: S })); b.at(-23, h, 0, 270, () => topOf(b, 14, PAL.mustard)); b.at(-23, 0, 0, 270, () => b.stairs({ w: 14, n: 5, rise: 0.17, run: 0.34, hubba: true, rails: [-3.5, 3.5], style: { c: 0xd98a6c, mat: MAT.CONCRETE }, hubbaStyle: { c: PAL.plum, mat: MAT.FROST, surf: SURF.CONCRETE } })); gapOver(b, 'Curtain Call', 400, [-23.8, 0.6, -7.5, -17, 2, 7.5], [-40, -0.3, -9, -25, 0.5, 9]);
  for (const [a, e] of [[-20, -7.6], [7.6, 20]]) { b.edge([[-23, h, a], [-23, h, e]], { kind: 'ledge' }); lip(b, [[-23, h, a], [-23, h, e]], [-1, 0]); }
  // stepped, fluted front
  walls(b, R, 'w', (L) => {
    for (let i = 0; i < 9; i++) { const k = Math.abs(i - 4), x = L / 2 + (i - 4) * 3.6, t = 33 - k * 3.2; b.cyl(x, h + 4.8, 0.2, 1.7, t, 1.7, 10, deco(i % 2 ? PAL.stuccoCream : C, MAT.PLAIN)); b.cyl(x, t, 0.2, 1.75, t + 0.5, 1.75, 10, deco(PAL.turquoise, MAT.GLOW)); }
    b.box(0, h, 0, L, h + 4.6, 0.12, { c: PAL.plum, mat: MAT.PLAIN, solid: false }, { faces: 'Z' }); for (let i = 0; i < 5; i++) for (const s of [-0.75, 0.75]) b.at(0, 0, 0.12, () => door(b, L / 2 + (i - 2) * 3.6 + s, { w: 1.35, h: 2.7, y: h, c: PAL.flagRed, frame: PAL.mustard })); for (const x of [3.4, L - 3.4]) { b.quad([x - 1.4, h + 0.7, 0.16], [x + 1.4, h + 0.7, 0.16], [x + 1.4, h + 3.7, 0.16], [x - 1.4, h + 3.7, 0.16], deco(PAL.mustard)); b.quad([x - 1.2, h + 0.9, 0.18], [x + 1.2, h + 0.9, 0.18], [x + 1.2, h + 3.5, 0.18], [x - 1.2, h + 3.5, 0.18], deco(PAL.turquoise)); b.quad([x - 1.2, h + 0.9, 0.2], [x + 1.2, h + 2.4, 0.2], [x + 1.2, h + 3.5, 0.2], [x - 1.2, h + 1.9, 0.2], deco(PAL.hotPink)); }
    // the fan
    const cy = 22.5, D = (n, r, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => [L / 2 + r * Math.cos(a0 + i * TAU / n), cy + r * Math.sin(a0 + i * TAU / n), 2.9]);
    for (const [r, c] of [[6.4, 0xff4f8b], [5.4, 0x7ff0e4]]) b.tube(D(28, r).slice(0, 28), 0.2, deco(c, MAT.GLOW), { closed: true, seg: 5 }); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, p = (r, w) => [L / 2 + r * Math.cos(a) - w * Math.sin(a), cy + r * Math.sin(a) + w * Math.cos(a), 2.9]; b.leaf([p(1, -0.05), p(6.4, -0.05), p(6.4, 0.05), p(1, 0.05)], deco(PAL.white, MAT.METAL)); }
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4, p = (r, q, z) => [L / 2 + r * Math.cos(a + q), cy + r * Math.sin(a + q), z]; b.leaf([p(0.8, 0, 2.3), p(3.4, -0.1, 2.1), p(5, 0.15, 2.1), p(4.9, 0.62, 2.55), p(2.6, 0.72, 2.6)], deco(PAL.mustard, MAT.PLAIN)); }
    b.at(L / 2, cy, 2.6, () => b.tilt(90, 0, () => b.cyl(0, 0, 0, 1.2, 0.7, 0.9, 12, deco(0xffe08a, MAT.GLOW)))); b.glow({ p: [L / 2, cy, 3.2], c: PAL.hotPink, r: 12, pool: 0 });
  });
  // marquee
  const M = [[-15.8, -11], [-23.5, -11], [-27, -6.5], [-27, 6.5], [-23.5, 11], [-15.8, 11]]; b.prism(M, 5.6, 8.2, { c: PAL.flagRed, mat: MAT.METAL, surf: SURF.METAL }, { bottom: true }); for (const y of [5.5, 8.15]) b.prism(M.map(([x, z]) => [x - (x < -20 ? 0.12 : 0), z * 1.012]), y, y + 0.16, deco(0xffd08a, MAT.GLOW), { bottom: true });
  b.at(-27.1, 5.85, 0, 90, () => b.sign({ text: 'TONIGHT\nWAITING FOR A BREEZE', w: 12, h: 2.1, style: { bg: '#fff3d6', fg: '#26222e', border: '#e2413c' }, back: false, glow: true })); b.at(-27.2, 8.5, 0, 90, () => b.sign({ text: 'THE BREEZEWAY', w: 17, h: 3, style: { bg: '#26222e', fg: '#ff7fb0', border: '#7ff0e4', neon: true }, back: true })); for (const s of [-6, 6]) b.box(-27, 8.2, s - 0.1, -26.8, 10, s + 0.1, deco(PAL.ink));
  for (let i = 0; i < 12; i++) b.box(-25.4 + (i % 3) * 3.4 - 0.12, 5.42, -9 + Math.floor(i / 3) * 6 - 0.12, -25.4 + (i % 3) * 3.4 + 0.12, 5.6, -9 + Math.floor(i / 3) * 6 + 0.12, deco(0xffe0a0, MAT.GLOW, { detail: true }), { faces: 'xXzZy' }); for (const z of [-6, 6]) b.glow({ p: [-24, 5.2, z], c: 0xffc987, r: 3, pool: 15 }); b.glow({ p: [-28, 10, 0], c: PAL.hotPink, r: 11, pool: 0 });
  building(b, [-12, 19, 28, 29], { n: 2, mat: MAT.DECO, c: PAL.stuccoMint, shops: 's', seed: 113, awn: AW[1] });
}

/** River market: three striped vaults with fan windows, stalls and a fish dock in front. Front faces west. */
export function market(b) {
  const col = [PAL.sauce, PAL.steelGreen, PAL.mustard]; [-19, 0, 19].forEach((z, k) => b.at(0, 0, z, () => {
    const x0 = -10, x1 = 28, w = 9, y = 5, rise = 5.4, n = 12, bays = 8, C = col[k], P = (i) => { const a = Math.PI * i / n; return [y + rise * Math.sin(a), -w * Math.cos(a)]; };
    b.box(x0, 0, -w, x1, y, w, { c: PAL.brickTan, mat: MAT.LOFT, aux: k * 30, surf: SURF.NORIDE }, { faces: 'XzZ' }); b.box(x0, 0, -w, x1, 3.2, w, { c: C, mat: MAT.SHOP }, { faces: 'x' }); b.box(x0, 3.2, -w, x1, y, w, { c: PAL.white, mat: MAT.CONCRETE }, { faces: 'x' });
    for (let j = 0; j < bays; j++) b.grid(1, n, (u, v) => { const i = Math.round(v * n), p = P(i), a = Math.PI * v; return [lerp(x0 - 0.8, x1 + 0.4, (j + u) / bays), p[0], p[1], 0, Math.sin(a), -Math.cos(a)]; }, { c: j % 2 ? PAL.stuccoCream : C, mat: MAT.METAL, solid: false });
    for (const s of [-1, 1]) { const X = s < 0 ? x0 : x1, F = (r, i) => [X + s * 0.02, y + rise * r * Math.sin(Math.PI * i / n), -w * r * Math.cos(Math.PI * i / n)]; for (let i = 0; i < n; i++) { const a = [F(1, i), F(1, i + 1), F(0.62, i + 1), F(0.62, i)], g = [F(0.6, i), F(0.6, i + 1), [X + s * 0.02, y, 0]]; b.poly(s < 0 ? a.reverse() : a, deco(PAL.stuccoCream, MAT.CONCRETE)); b.poly(s < 0 ? g.reverse() : g, deco(i % 2 ? PAL.glassTeal : 0x5fa0a8, MAT.GLASS, { aux: i * 9 })); } }
    b.at(x0, 0, 0, 270, () => { for (const q of [-5.5, 5.5]) awning(b, q - 3, q + 3, { y: 2.7, out: 2.4, rise: 0.9, c: C }); door(b, -0.9, { w: 1.6, h: 2.7, c: C }); door(b, 0.9, { w: 1.6, h: 2.7, c: C }); }); b.glow({ p: [x0 - 1, 4, 0], c: WARM, r: 2, pool: 13 });
  }));
  b.at(-10.95, 4.05, 0, 90, () => b.sign({ text: 'RIVER MARKET', w: 14, h: 2.2, style: { bg: '#3f6b62', fg: '#ffe2a0', border: '#ffe2a0' }, glow: true }));
  walls(b, [-10, -28, 28, 28], 'nse', (L) => { for (let x = 6; x < L - 4; x += 12) shutter(b, x, { c: PAL.steelGreen, h: 3 }); });
  b.at(-20, 0, -26, () => dock(b, { w: 4.6, up: 4.2, deck: 11, gap: 4.6, h: 1.1, name: 'Fresh Catch', c: PAL.concreteDark, stripes: PAL.turquoise })); for (const [z, c] of [[-14, 0xff7f3b], [18, 0x4f8a3a]]) for (let i = 0; i < 3; i++) b.box(-14.2, 0, z + i * 1.5, -13, 0.7 + (i % 2) * 0.35, z + 1.2 + i * 1.5, { c, mat: MAT.WOOD, detail: true, surf: SURF.NORIDE });
}

/** Frank: nine metres of hot dog in sunglasses, board under one arm. Faces +Z. */
export function frank(b) {
  const rnd = (y0, y1, r, bend, c, flat = 1, x0 = 0) => b.grid(14, 14, (u, v) => { const a = u * TAU, t = Math.cos(v * Math.PI), s = Math.pow(Math.sin(v * Math.PI), 0.45), cy = (y0 + y1) / 2, H = (y1 - y0) / 2, y = cy + H * t, off = bend * (1 - t * t); return [x0 + off + Math.sin(a) * r * s, y, Math.cos(a) * r * s * flat]; }, deco(c, MAT.FROST), { closeU: true, up: (p) => [p[0] - x0, (p[1] - (y0 + y1) / 2) * 0.4, p[2]] });
  rnd(1.1, 9.4, 1.35, 0, 0xc4502c); for (const s of [-1, 1]) b.at(s * 1.25, 0, -0.55, () => rnd(1.5, 8.3, 1.15, s * 0.35, PAL.dough, 1.15));
  const W = Array.from({ length: 45 }, (_, i) => { const t = i / 44; return [Math.sin(t * 15) * 0.62, 2 + t * 3.6, 1.36 - Math.abs(Math.sin(t * 15)) * 0.14]; }); b.tube(W, 0.17, deco(PAL.mustard, MAT.FROST), { seg: 5 });
  for (const s of [-1, 1]) { b.box(s * 0.62 - 0.52, 7, 1.02, s * 0.62 + 0.52, 7.75, 1.46, deco(PAL.ink, MAT.CHROME)); b.quad([s * 0.62 - 0.44, 7.08, 1.48], [s * 0.62 + 0.44, 7.08, 1.48], [s * 0.62 + 0.44, 7.67, 1.48], [s * 0.62 - 0.44, 7.67, 1.48], deco(0x3a2a55, MAT.CHROME)); b.box(s * 1.2 - 0.06, 7.45, -0.4, s * 1.2 + 0.06, 7.62, 1.4, deco(PAL.ink)); }
  b.box(-0.2, 7.5, 1.3, 0.2, 7.68, 1.47, deco(PAL.ink)); b.tube(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.12 + i / 8 * 0.76); return [Math.cos(a) * 0.62, 6.65 + Math.sin(a) * 0.5, 1.36]; }), 0.08, deco(PAL.white, MAT.FROST), { seg: 5 });
  const limb = (P, c = PAL.white, r = 0.17) => b.tube(P, r, deco(c, MAT.FROST), { seg: 7 }); limb([[-2.2, 5.2, 0], [-3.4, 5.6, 0.3], [-3.7, 7.2, 0.5]]); limb([[2.2, 5.2, 0], [3.2, 4.4, 0.4], [2.9, 3.4, 0.9]]); for (const s of [-0.6, 0.6]) { limb([[s, 1.5, 0], [s * 1.2, 0.3, 0]]); b.box(s * 1.2 - 0.38, 0, -0.35, s * 1.2 + 0.38, 0.42, 0.95, deco(PAL.turquoise, MAT.FROST)); }
  for (const [x, y, z] of [[-3.75, 7.6, 0.5], [2.9, 3.3, 1]]) b.grid(8, 6, (u, v) => { const a = u * TAU, t = v * Math.PI, q = [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)]; return [x + q[0] * 0.5, y + q[1] * 0.5, z + q[2] * 0.5, ...q]; }, deco(PAL.white, MAT.FROST), { closeU: true });
  b.at(3.1, 3, 1.35, () => b.tilt(0, 24, () => { b.box(-0.55, -2, -0.08, 0.55, 2, 0.08, deco(PAL.hotPink, MAT.FROST), { faces: 'xXyYzZ' }); for (const y of [-1.3, 1.3]) for (const s of [-0.4, 0.4]) b.box(s - 0.16, y - 0.2, 0.08, s + 0.16, y + 0.2, 0.42, deco(PAL.mustard)); }));
}
export function diner(b) {
  const O = roundRect(26, 12, 3.4, 1.6, -6, -14), big = (e) => O.map(([x, z]) => { const dx = x + 6, dz = z + 14, l = Math.hypot(dx, dz); return [x + dx / l * e, z + dz / l * e]; });
  b.prism(O, 0, 3.2, { c: 0xbfe6e0, mat: MAT.SHOP }, { top: false }); b.prism(big(0.1), 0, 0.7, deco(PAL.concreteCool, MAT.CHROME), { top: false }); b.prism(big(0.35), 3.2, 4.5, deco(PAL.turquoise, MAT.CHROME), { top: { c: PAL.concreteDark, mat: MAT.CONCRETE }, bottom: true }); for (const y of [3.35, 4.2]) b.prism(big(0.4), y, y + 0.12, deco(y < 4 ? PAL.hotPink : 0xffd08a, MAT.GLOW), { top: false }); b.prism(big(0.3), 3.2, 4.5, { vis: false, surf: SURF.NORIDE });
  b.at(-9, 4.5, -14, 0, () => { b.cyl(0, 0, 0, 2.6, 0.7, 2.6, 16, deco(PAL.flagRed, MAT.FROST)); b.at(0, 0.7, 0, () => frank(b)); }); b.glow({ p: [-9, 8, -10], c: 0xffd9a0, r: 6, pool: 0 });
  b.at(2.8, 4.6, -9, 180, () => { b.sign({ text: "FRANK'S", w: 9, h: 2.6, style: { bg: '#cf3b25', fg: '#ffe2a0', border: '#ffe2a0', neon: true } }); }); walls(b, [-19, -20, 7, -8], 's', (L) => { door(b, L / 2 - 0.8, { w: 1.4, c: PAL.flagRed }); door(b, L / 2 + 0.8, { w: 1.4, c: PAL.flagRed }); }); for (const x of [-15, 2]) b.glow({ p: [x, 3.9, -7.4], c: PAL.hotPink, r: 2, pool: 13 });
  // riders fly across the street from Chrome Plaza straight at the back wall, so it is a quarter pipe that sends them home again
  b.at(-3, 0, -23.12, () => b.quarter({ w: 19, R: 2.2, h: 2.2, deck: 0.9, style: { c: PAL.mustard, mat: MAT.PAINT }, sideStyle: { c: PAL.sauce, mat: MAT.PAINT }, deckStyle: { c: PAL.concreteCool, mat: MAT.CONCRETE } }));
  // drive-in canopy and lot
  b.box(-26, 3.9, 9, 4, 4.3, 14, { c: PAL.white, mat: MAT.CONCRETE, solid: false }, { faces: 'xXyYzZ' }); band(b, [-26, 9, 4, 14], 4, 0.14, 0.06, { c: PAL.hotPink, mat: MAT.GLOW }); for (const x of [-24, -11, 2]) b.cyl(x, 0, 11.5, 0.16, 3.9, 0.16, 8, { c: PAL.turquoise, mat: MAT.METAL, surf: SURF.NORIDE }, { cap: false });
  for (let i = 0; i < 9; i++) b.quad([-26 + i * 3.6, 0.015, 8.4], [-25.88 + i * 3.6, 0.015, 8.4], [-25.88 + i * 3.6, 0.015, 3.4], [-26 + i * 3.6, 0.015, 3.4], deco(PAL.white, MAT.LANE)); b.glow({ p: [-11, 3.7, 11.5], c: 0xffd9a0, r: 1.6, pool: 13 });
  b.at(-25, 0, 28, 90, () => { b.funbox({ w: 5, h: 1, up: 3.4, top: 1.4, down: 3.4, style: { c: PAL.basil, mat: MAT.PAINT } });      // short enough to clear just by pushing
    for (const [z, y, q, e] of [[2.95, 0.868, 3.38, 0.994], [4.82, 0.994, 5.25, 0.868]]) b.quad([-2.5, y + 0.015, z], [-2.5, e + 0.015, q], [2.5, e + 0.015, q], [2.5, y + 0.015, z], deco(PAL.mustard, MAT.LANE));      // a line of mustard where you take off
    b.rail([[2.1, 0.92, 1.7], [2.1, 1.42, 3.4], [2.1, 1.42, 4.8], [2.1, 0.92, 6.5]], { r: 0.045, c: PAL.mustard, posts: 1.7, ground: (px, pz) => Math.min(1, pz / 3.4, (8.2 - pz) / 3.4) });
    gapOver(b, 'Extra Relish', 400, [-3, 0.2, 2, 3, 2.3, 4.2], [-3, -0.2, 4.5, 3, 1.6, 17]); gapOver(b, 'Extra Relish', 400, [-3, 0.2, 4, 3, 2.3, 6.2], [-3, -0.2, -8, 3, 1.6, 3.7]); });
  b.at(-8.7, 0, 28, 90, () => ledgeLine(b, { n: 2, len: 7, c: PAL.sauce, ramp: PAL.mustard, name: 'Foot Long' })); swing(b, -25, 11.3, 28, { from: -38 });
  building(b, [13, -29, 29, -6], { n: 2, mat: MAT.LOFT, c: PAL.brickRed, shops: 'ne', seed: 123, awn: AW[2], tanks: 1 }); building(b, [15, 2, 29, 28], { n: 3, mat: MAT.DECO, c: PAL.stuccoButter, shops: 'se', seed: 124, awn: AW[1] });
}

/** One storey of beach shops with a boardwalk roof: ride up behind, drop off the front. Every other shop has a long awning to bounce on, the others leave the way to the beach open. */
export function beachshops(b) {
  const H = 4, C = [PAL.stuccoSky, PAL.stuccoCoral, PAL.stuccoButter, PAL.stuccoMint], x0 = -20, x1 = -9, D = { c: PAL.woodDeck, mat: MAT.WOOD };
  C.forEach((c, i) => { const z0 = -28 + i * 14, z1 = z0 + 14; b.box(x0, 0, z0, x1, 3.2, z1, { c: PAL.white, mat: MAT.SHOP, aux: i * 40 }, { faces: 'x' }); b.box(x0, 3.2, z0, x1, H, z1, { c, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { faces: 'x' }); b.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], D); b.box(x0 - 0.25, 3.3, z0 + 0.1, x0, 3.95, z1 - 0.1, deco(c), { faces: 'xyzZY' }); walls(b, [x0, z0, x1, z1], 'w', (L) => { awning(b, 0.3, L - 0.3, { y: 2.4, rise: i % 2 ? 0.7 : 0.9, out: i % 2 ? 1.8 : 4.6, c: AW[(i + 1) % 6][0], c2: PAL.white, n: 13 }); door(b, L / 2, { c }); shopSign(b, 3.6, 3.28, { w: 5.2, h: 0.65 }); }); });
  walls(b, [x0, -28, x1, 28], 'nse', (L, k) => { b.quad([0, 0, 0], [L, 0, 0], [L, H, 0], [0, H, 0], { c: PAL.stuccoCream, mat: k === 'e' ? MAT.BRICK : MAT.CONCRETE, surf: SURF.NORIDE }); }); b.at(-6, 0, 28, 180, () => b.bank({ w: 6, len: 27, h: H, deck: 11, back: true, style: D, sideStyle: { c: PAL.woodPly, mat: MAT.WOOD } }));
  b.rail([[-9, H + 0.6, -27.5], [-9, H + 0.6, -11]], { ground: H, posts: 3, c: PAL.turquoise }); b.at(-10.6, H, 2.6, 270, () => loaf(b, { h: 0.42, len: 5.4, c: PAL.stuccoCream, ramp: PAL.turquoise }));
  b.guide([[-6, 0.1, 31], [-6, H, 1], [-6.1, H, -1], [-7.2, H, -4.4], [-9.6, H, -6.8], [-13, H, -7.7], [-21, H, -7.8]], { r: 2.8, k: 0.9 }); b.at(x0, H, -7.5, 270, () => topOf(b, 11));      // up the back, round to the left, off the front between the long awnings
  for (const [x, z] of [[-14, -22], [-14, 8]]) { b.cyl(x, H, z, 0.05, H + 2.6, 0.05, 5, deco(PAL.white)); for (let i = 0; i < 8; i++) { const p = (k) => [x + 2 * Math.sin(k * TAU / 8), H + 2.2, z + 2 * Math.cos(k * TAU / 8)]; b.leaf([p(i), p(i + 1), [x, H + 2.95, z]], deco(i % 2 ? PAL.white : PAL.hotPink)); } }
  gapOver(b, 'Shade Thrower', 500, [x0 - 0.7, H - 0.3, -28, x1, H + 1, 28], [x0 - 4.9, 2, -28, x0 - 0.05, 3.6, 28]); gapOver(b, 'Straight to the Beach', 800, [x0 - 0.7, H - 0.3, -28, x1, H + 1, 28], [-50, -0.4, -30, x0 - 5, 0.4, 30]);
  for (let i = 0; i < 9; i++) { const c = [PAL.hotPink, PAL.turquoise, PAL.mustard, PAL.cobalt, PAL.tangerine][i % 5]; b.at(1.2, 0, -26.5 + i * 1.1, () => { b.poly(Array.from({ length: 10 }, (_, k) => { const a = k * TAU / 10; return [0.05, 1.35 + 1.3 * Math.sin(a), 0.4 * Math.cos(a)]; }).reverse(), deco(c, MAT.FROST)); b.poly(Array.from({ length: 10 }, (_, k) => { const a = k * TAU / 10; return [-0.05, 1.35 + 1.3 * Math.sin(a), 0.4 * Math.cos(a)]; }), deco(shade(c, 0.8), MAT.FROST)); }); } b.box(1.3, 0, -27.2, 1.5, 1.2, -17, { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.NORIDE });
  building(b, [9, -29, 29, -12], { n: 2, mat: MAT.DECO, c: PAL.stuccoPink, shops: 'ne', seed: 133, awn: AW[1] }); building(b, [12, -9, 29, 7], { n: 3, mat: MAT.DECO, c: PAL.stuccoSky, shops: 'e', seed: 134, awn: AW[0] }); building(b, [9, 11, 29, 29], { n: 2, mat: MAT.LOFT, c: PAL.brickTan, shops: 'se', seed: 135, awn: AW[4] }); b.at(3, 0, 21, 180, () => ledgeLine(b, { n: 2, len: 7, c: PAL.turquoise }));
}

/** Small stucco house facing +Z: porch, garage, hip or flat roof, lawn and hedge. Lot 19 m wide, 28 m deep from z = 0 (street) back to -28. */
function house(b, i, { c, roofC, yard = true } = {}) {
  const r = rng(i * 53 + 9), flat = i % 3 === 1, m = i % 2 ? -1 : 1, g = { c: 0x86a851, mat: MAT.GRASS };
  const X = (a, e) => (m > 0 ? [a, e] : [-e, -a]), bx = (a, y0, z0, e, y1, z1, s, o) => { const [p, q] = X(a, e); b.box(p, y0, z0, q, y1, z1, s, o); };
  bx(-8.6, 0, -16, 3.4, 3.4, -7, { c, mat: MAT.DECO, aux: i * 17, surf: SURF.NORIDE }); bx(3.4, 0, -15, 8, 2.9, -8.4, { c: shade(c, 0.94), mat: MAT.CONCRETE, surf: SURF.NORIDE });
  const [ga, ge] = X(3.9, 7.5); for (let k = 0; k < 4; k++) b.quad([ga, k * 0.6, -8.36], [ge, k * 0.6, -8.36], [ge, k * 0.6 + 0.58, -8.38], [ga, k * 0.6 + 0.58, -8.38], deco(k % 2 ? PAL.white : PAL.stuccoCream));
  const [ra, re] = X(-9.2, 4), R = deco(roofC, MAT.BRICK), rx = (re - ra) / 2 - 4.6, cx = (ra + re) / 2; if (flat) { bx(-9, 3.4, -16.4, 3.8, 3.75, -6.4, deco(PAL.white, MAT.CONCRETE), { faces: 'xXyYzZ' }); bx(-6, 3.75, -14, -2, 5.6, -10, deco(shade(c, 1.06), MAT.DECO)); } else { const y = 3.4, t = 5.7, z0 = -16.8, z1 = -6.2, zc = -11.5; b.poly([[ra, y, z1], [re, y, z1], [cx + rx, t, zc], [cx - rx, t, zc]], R); b.poly([[re, y, z0], [ra, y, z0], [cx - rx, t, zc], [cx + rx, t, zc]], R); b.poly([[re, y, z1], [re, y, z0], [cx + rx, t, zc]], R); b.poly([[ra, y, z0], [ra, y, z1], [cx - rx, t, zc]], R); b.quad([ra, y, z0], [re, y, z0], [re, y, z1], [ra, y, z1], deco(shade(c, 0.6))); }
  b.at(0, 0, -7, () => { door(b, -2.4 * m, { c: [PAL.hotPink, PAL.turquoise, PAL.mustard][i % 3] }); awning(b, -2.4 * m - 1.5, -2.4 * m + 1.5, { y: 2.55, out: 1.4, rise: 0.4, c: [PAL.turquoise, PAL.tangerine, PAL.cobalt][i % 3], n: 5 }); });
  if (yard) { bx(-9, 0, -5.4, 2.6, 0.03, -0.4, g, { faces: 'xXzZY' }); bx(-9, 0, -27.6, 8.8, 0.03, -17, g, { faces: 'xXzZY' }); b.box(-9.6, 0, -28, -9.4, 1.5, -7, { c: PAL.white, mat: MAT.WOOD, surf: SURF.NORIDE, detail: true }); }
  const [ba] = X(-7.6, 0); b.at(ba, 0, -4.2, () => (r.chance(0.5) ? palm(b, { h: r.range(6, 9), seed: i + 40 }) : tree(b, { h: 4.6, r: 1.5, seed: i + 5 }))); for (let k = 0; k < 2; k++) b.at((-5.6 + k * 1.7) * m, 0, -6.2, () => bush(b, { r: 0.55, seed: i * 2 + k })); b.box(2.9 * m - 0.12, 0, -0.9, 2.9 * m + 0.12, 1.15, -0.5, deco(PAL.flagRed, MAT.METAL, { detail: true }));
}
/** Six houses back to back. pool: the middle garden on the south side is a mound with a kidney pool in it. */
export function bungalows(b, pool) {
  const C = [PAL.stuccoPink, PAL.stuccoMint, PAL.stuccoButter, PAL.stuccoSky, PAL.stuccoCream, PAL.stuccoCoral], Rf = [0xb0573f, 0x6f5a4c, 0x4f6f74]; for (let k = 0; k < 6; k++) { const s = k < 3 ? 1 : -1, x = (k % 3 - 1) * 19.4; if (pool && k === 1) continue; b.at(x, 0, 29 * s, s > 0 ? 0 : 180, () => house(b, k + (pool ? 0 : 7), { c: C[(k + (pool ? 0 : 2)) % 6], roofC: Rf[k % 3], yard: !(pool && k === 4) })); }
  if (!pool) return; const h = 2.2, S = { c: PAL.concreteWarm, mat: MAT.CONCRETE }, x0 = -9.2, x1 = 9.2, z0 = -10, z1 = 18, O = traceField((x, z) => smin(Math.hypot(x + 1.2, z - 0) - 4.7, Math.hypot(x - 2.2, z - 8) - 3.9, 3.5), [-9, -8, 9, 16], 0.55);
  b.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, h, S, { holes: [], top: false }); b.deck([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [O], h, { c: PAL.stuccoCream, mat: MAT.CONCRETE }); b.bowl({ outline: O, R: 1.95, depth: 2.05, lipY: h, style: { c: 0x8fd6e0, mat: MAT.PLAIN, surf: SURF.PAINT }, tile: { c: PAL.cobalt, mat: MAT.TILE }, copingStyle: { c: PAL.white, r: 0.07 } });
  b.at(0, 0, 29, 180, () => b.bank({ w: 18.4, len: 11, h, back: false, style: S })); for (const s of [-1, 1]) b.box(s * 9.2 - 0.1, h, z0, s * 9.2 + 0.1, h + 1.1, z1, { c: PAL.white, mat: MAT.WOOD, surf: SURF.NORIDE }); for (const [a, e, t] of [[x0, -2.05, 1.4], [-2.05, -0.35, 1.1], [-0.35, x1, 1.4]]) b.box(a, h, z0 - 0.1, e, h + t, z0 + 0.1, { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.CONCRETE }, { grind: t > 1.2 ? 'Z' : '', faces: t > 1.2 ? 'xXYzZ' : 'Yz' });      // low behind the diving board, or it would fill the first picture
  b.box(-7.6, h, 13.4, -6.6, h + 0.45, 15.4, { c: PAL.turquoise, mat: MAT.WOOD }, { grind: 'xX' });
  // the deck's walls curve, so a rider who flies out of the pool is sent back into it
  const curl = (x, z, yaw, len, R, c) => b.at(x, h, z, yaw, () => b.profile(-len / 2, len / 2, transition(R, R * 0.9).map((p) => [p.d, p.y]), { style: { c, mat: MAT.PAINT, surf: SURF.PAINT }, sideStyle: { c: shade(c, 0.85), mat: MAT.PAINT }, ends: false, smooth: true, nu: 1 }));
  for (const [a, e] of [[-9.1, -2.6], [0.2, 9.1]]) curl((a + e) / 2, -9.88 + 1.5 * 0.995, 180, e - a, 1.5, PAL.hotPink); for (const s of [-1, 1]) curl(s * (9.08 - 1.2 * 0.995), 1.5, s * 90, 23, 1.2, PAL.stuccoSky);
  b.guide([[-1.2, h - 2.05, -1], [2.2, h - 2.05, 9]], { r: 4.3, k: 0, h: 1 });      // a line without any pull: onlookers keep off lines people ride, so nobody stands about on the floor of the pool
  // the start: a diving board that tips forward, so you go in even if you only stand there
  const B = [[-9.8, h + 1.12], [-8.4, h + 1.1], [-2.6, h + 0.62]], wood = { c: PAL.white, mat: MAT.PAINT, surf: SURF.WOOD }; b.at(-1.2, 0, 0, () => { b.profile(-0.85, 0.85, B.slice(0, 2), { base: h, style: { c: PAL.turquoise, mat: MAT.PAINT, surf: SURF.WOOD }, sideStyle: { c: PAL.turquoise, mat: MAT.PAINT } }); b.profile(-0.7, 0.7, [B[1], [-5.6, h + 0.853]], { base: (z) => h + 1.0 + (z + 8.4) / 5.8 * -0.48, style: wood, sideStyle: deco(PAL.mustard, MAT.PAINT) }); b.profile(-0.7, 0.7, [[-5.6, h + 0.853], B[2]], { base: (z) => h + 1.0 + (z + 8.4) / 5.8 * -0.48, style: { ...wood, surf: SURF.SOFT }, sideStyle: deco(PAL.mustard, MAT.PAINT) }); b.quad([-0.7, h + 0.52, -2.6], [-0.7, h + 1, -8.4], [0.7, h + 1, -8.4], [0.7, h + 0.52, -2.6], deco(PAL.stuccoCream)); b.guide([[0, h + 1, -9], [0, h + 0.6, -2.6]], { r: 1.6, k: 1, h: 1 }); });
  for (const [x, z, s] of [[-7.9, 16.6, 1], [7.9, 16.6, 2]]) b.at(x, h, z, () => palm(b, { h: 7, seed: s + 60 })); b.spawn({ id: 'pool', name: 'The Kidney Bean', p: [-1.2, h + 1.02, -7.4], yaw: 0, desc: 'Backyard pool. The owners are out, probably.', icon: 'pool', order: 40 }); b.zone({ name: 'The Kidney Bean', sub: 'No lifeguard', box: [x0, 0, z0, x1, 9, 29] }); b.glow({ p: [0, h - 0.6, 4], c: 0x7fe8f0, r: 5, pool: 10 });
}
