// Everyday city blocks. Each function fills one block in its own frame: x east, z south, origin at the middle, lot +-29 m.
import { MAT, SURF, PAL } from '../materials.js';

import { TAU, lerp } from '../../core/math.js';
import { building, walls, band, awning, door, shutter, sign, roof, clutter, deco, shade, CORAL, WARM } from './common.js';
import { plaza, loaf, ledgeLine, manualPad, dock, bumpToBar, bankToWall, lip, swing, topOf } from './spots.js';

const { OFFICE, LOFT, DECO, GLASS } = MAT;
const AW = [[PAL.flagRed, PAL.white], [PAL.turquoise, PAL.white], [PAL.mustard, PAL.white], [PAL.hotPink, PAL.stuccoCream], [PAL.cobalt, PAL.white], [PAL.tangerine, PAL.stuccoCream]];
const gapOver = (b, name, pts, A, B) => b.gap({ name, pts, a: A, b: B });
/** Painted advert fading on a brick wall, in the wall frame. */
const ghost = (b, key, text, x, y, w, h, bg, fg) => b.at(x, y, 0.06, 180, () => sign(b, key, { text, w, h, style: { bg, fg, border: fg }, back: false, res: 0.6 }));

// ---------------------------------------------------------------- downtown
/** Crown shapes that give the mid-size towers their own hats. */
function crown(b, [x0, z0, x1, z1], y, kind, c) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  if (kind === 'step') { let q = 0; for (const [k, h] of [[0.74, 7.2], [0.5, 7.2], [0.24, 5]]) { b.box(cx - w * k / 2, y + q, cz - d * k / 2, cx + w * k / 2, y + q + h, cz + d * k / 2, deco(c, k > 0.3 ? OFFICE : MAT.CONCRETE)); q += h; } b.cyl(cx, y + q, cz, 0.35, y + q + 12, 0.06, 6, deco(PAL.steelCoping, MAT.METAL)); b.glow({ p: [cx, y + q + 12, cz], c: PAL.flagRed, r: 4, pool: 0 }); }
  if (kind === 'pyramid') { const h = 13, P = [[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x1 - 1, z1 - 1], [x0 + 1, z1 - 1]]; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; b.poly([[q[0], y, q[1]], [p[0], y, p[1]], [cx, y + h, cz]], deco(PAL.steelGreen, MAT.METAL)); } b.cyl(cx, y + h - 1, cz, 0.3, y + h + 5, 0.05, 6, deco(PAL.mustard, MAT.METAL)); }
  if (kind === 'halo') { const r = Math.min(w, d) * 0.36; b.cyl(cx, y, cz, r * 0.8, y + 5, r * 0.8, 14, deco(shade(c, 0.9), GLASS)); b.at(cx, 0, cz, () => b.revolve([[r * 0.8, y + 5], [r * 1.25, y + 5.5], [r * 1.25, y + 6.6], [r, y + 7]], 20, deco(PAL.mustard, MAT.GLOW), { side: 'out' })); b.cyl(cx, y + 5, cz, r, y + 7, r, 20, deco(PAL.concreteDark, MAT.CONCRETE)); b.glow({ p: [cx, y + 6, cz], c: PAL.mustard, r: 9, pool: 0 }); }
  if (kind === 'fin') { for (let i = 0; i < 5; i++) { const x = lerp(x0 + 1.5, x1 - 1.5, i / 4); b.box(x - 0.35, y, z0 + 1.5, x + 0.35, y + 4 + i * 1.7, z1 - 1.5, deco(i % 2 ? c : PAL.white, MAT.CONCRETE)); } }
  if (kind === 'clock') { b.box(cx - 5, y, cz - 5, cx + 5, y + 11, cz + 5, deco(c, MAT.BRICK)); walls(b, [cx - 5, cz - 5, cx + 5, cz + 5], 'nsew', (L) => { const D = (r, z, col, m) => b.poly(Array.from({ length: 18 }, (_, i) => [L / 2 + r * Math.cos(i * TAU / 18), y + 6 + r * Math.sin(i * TAU / 18), z]), deco(col, m)); D(3.5, 0.08, PAL.ink); D(3.1, 0.14, 0xffe9b8, MAT.GLOW); const hand = (a, l, w) => { const s = Math.sin(a), k = Math.cos(a); b.quad([L / 2 - k * w, y + 6 + s * w, 0.2], [L / 2 + k * w, y + 6 - s * w, 0.2], [L / 2 + s * l + k * w, y + 6 + k * l - s * w, 0.2], [L / 2 + s * l - k * w, y + 6 + k * l + s * w, 0.2], deco(PAL.ink)); }; hand(5.4, 1.8, 0.2); hand(1.9, 2.7, 0.13); }); band(b, [cx - 5, cz - 5, cx + 5, cz + 5], y + 11, 0.7, 0.5, { c: PAL.white, mat: MAT.CONCRETE }); const P = [[-5.4, -5.4], [5.4, -5.4], [5.4, 5.4], [-5.4, 5.4]]; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; b.poly([[cx + q[0], y + 11.7, cz + q[1]], [cx + p[0], y + 11.7, cz + p[1]], [cx, y + 20, cz]], deco(PAL.steelGreen, MAT.METAL)); } b.glow({ p: [cx, y + 6, cz - 5.6], c: 0xffe9b8, r: 7, pool: 0 }); }
}
/** Building with a narrower tower on top. */
function setback(b, rect, o, k, n2, hat) {
  const H = building(b, rect, { ...o, top: false }), h = o.mat === DECO ? 3.4 : 3.6, [x0, z0, x1, z1] = rect, rim = { wall: shade(o.c, 0.8), out: 0.35, cap: o.trim || PAL.white }; roof(b, rect, H, { ...rim, h: 0.95 });
  const r = [x0 + k, z0 + k, x1 - k, z1 - k]; if (!n2) { if (hat) crown(b, rect, H, hat, o.c); return H; }
  b.box(r[0], H, r[1], r[2], H + n2 * h + 0.9, r[3], { c: shade(o.c, 1.06), mat: o.mat, aux: (o.aux || 0) + 7, solid: false }, { faces: 'xXzZ', aoBase: 0.9 }); roof(b, r, H + n2 * h, { ...rim, h: 1 }); band(b, r, H + n2 * h + 0.4, 0.6, 0.35, { c: rim.cap, mat: MAT.CONCRETE }, 'xXyzZ');
  if (hat) crown(b, r, H + n2 * h, hat, o.c); else clutter(b, r, H + n2 * h, o.seed || 1); return H;
}

export const BY_ID = {
  /** Offices along the hills side and a sloping plaza with a double set: The Kink. */
  C4R1(b) {
    setback(b, [-29, -29, -8, -5], { n: 9, mat: OFFICE, c: PAL.brickTan, shops: 'n', blank: 'e', seed: 3, aux: 12 }, 3, 6, 'step');
    setback(b, [-8, -26, 13, -5], { n: 6, mat: OFFICE, c: PAL.concreteWarm, shops: 'n', blank: 'w', seed: 4, aux: 60, awn: AW[1] }, 3, 0, null); clutter(b, [-8, -26, 13, -5], 25.6, 9);
    setback(b, [16, -29, 28, -5], { n: 11, mat: GLASS, c: PAL.glassBlue, shops: 'ne', seed: 5, trim: PAL.concreteDark, aux: 31, awn: AW[4] }, 1.5, 3, 'fin');
    plaza(b, { x0: -28, x1: 10, z0: -2, z1: 13, h: 2.04, ramp: 17, style: { c: PAL.concreteWarm, mat: MAT.CONCRETE }, sets: [{ x: -11, w: 6, n: 6, flat: 1.7, rails: [0], rc: PAL.hotPink }, { x: -22, w: 5, n: 12 }] });      // west half: the railway stairs land on the east half of this pavement
    b.at(-3, 2.04, -0.3, 90, () => manualPad(b, { len: 6, w: 2.4 })); gapOver(b, 'Double Trouble', 700, [-14.5, 1.7, 9, -7.5, 3.2, 13.6], [-15, -0.3, 16.6, -7, 1.2, 34]); gapOver(b, 'The Short Way Down', 800, [-25, 1.7, 9, -19, 3.2, 13.6], [-26, -0.3, 16.6, -18, 0.7, 34]);
    b.at(-9.4, 2.04, 10.9, () => b.bank({ w: 2.4, len: 2, h: 0.42, style: { c: PAL.hotPink, mat: MAT.PAINT } }));
    b.guide([[34, 0, 3.6], [28, 0, 3.2], [10, 2.04, 3], ...Array.from({ length: 8 }, (_, i) => { const a = i / 7 * TAU / 4; return [0.4 - 8.9 * Math.sin(a), 2.04, 11.9 - 8.9 * Math.cos(a)]; }), [-8.7, 1, 16], [-9.4, 0, 20.5], [-11.4, 0, 25], [-14.8, 0, 28.2]], { r: 3, k: 0.85 });      // up the ramp, down the double set and off along the pavement. Ends short of the pavement's own line, or people coming the other way would be led to the foot of the stairs
  },
  /** Clock tower corner and the painted bank to wall. */
  C5R1(b) {
    setback(b, [-29, -29, -8, -8], { n: 11, mat: OFFICE, c: PAL.brickBrown, shops: 'nw', seed: 13, aux: 33, awn: AW[2] }, 4, 0, 'clock');
    building(b, [-8, -26, 13, -8], { n: 6, mat: LOFT, c: PAL.brickRed, shops: 'n', blank: 'w', seed: 14, tanks: 1, awn: AW[5] });
    setback(b, [17, -29, 29, -2], { n: 7, mat: DECO, c: PAL.stuccoCream, shops: 'ne', seed: 15, aux: 88, awn: AW[0] }, 2, 6, 'halo');
    building(b, [-29, 6, -14, 27], { n: 4, mat: LOFT, c: PAL.brickTan, shops: 'sw', bare: 'e', seed: 17, awn: AW[3], tanks: 1 }); walls(b, [-29, 6, -14, 27], 'e', () => ghost(b, 'ghost1', 'MOLLY & MOLLY\nMOLASSES', 10.5, 7, 11, 6.5, 0x7a4334, 0xf0d9a8));
    b.at(6, 0, 2.4, 180, () => bankToWall(b, { w: 16, len: 3.4, h: 1.5, wall: 1.9, wc: PAL.turquoise })); b.at(6, 1.55, -1.42, 0, () => sign(b, 'mural1', { text: 'BRICK LAYER', w: 9, h: 1.5, style: { bg: '#25c0b7', fg: '#26222e' }, back: false, res: 0.7 }));
    b.at(-8.7, 0, 28, 90, () => ledgeLine(b, { n: 3, len: 7, name: 'Marble Run', c: 0x7d5a4a })); swing(b, -10.5, 22.5, 28);      // a hole in the row lines up with the dropped kerb, so you can also ride straight in between
  },
  /** Potted History: stone planters in a line that you hop between. In from the river side, out to the west. */
  C6R2(b) {
    setback(b, [-29, -29, -8, -5], { n: 9, mat: OFFICE, c: PAL.stuccoButter, shops: 'nw', seed: 23, aux: 13, awn: AW[1] }, 3, 6, 'pyramid');
    building(b, [-8, -29, 10, -8], { n: 5, mat: LOFT, c: PAL.brickDark, shops: 'n', blank: 'w', seed: 24, tanks: 1, escape: 's' });
    setback(b, [10, -29, 28, -2], { n: 5, mat: GLASS, c: PAL.glassTeal, shops: 'ne', blank: 'w', seed: 25, trim: PAL.white, aux: 71, awn: AW[4] }, 3, 3, null);
    building(b, [-29, 2, -14, 26], { n: 6, mat: OFFICE, c: PAL.brickRed, shops: 'sw', seed: 26, awn: AW[0], aux: 99 }); building(b, [16, 5, 28, 26], { n: 3, mat: DECO, c: PAL.stuccoCoral, shops: 'se', seed: 27, awn: AW[2] });
    b.at(1, 0, 9.4, () => ledgeLine(b, { n: 2, w: 1.5, len: 7, h: 0.5, name: 'Potted History', pts: 500, c: PAL.concreteWarm, ramp: PAL.lime }));
    for (const z of [9.4, 20.6]) for (const x of [-1.9, 2.5]) b.at(x, 0, z, () => { const bed = { c: 0x7fae4a, mat: MAT.GRASS, surf: SURF.GRASS }; b.profile(0, 1.4, [[-0.3, 0], [0.8, 0.34], [6.2, 0.34], [7.3, 0]], { style: bed, sideStyle: { c: PAL.brickRed, mat: MAT.BRICK }, ends: false }); });
    b.guide([[1, 0, 31], [1, 0, 7.6], [0.2, 0, 3.8], [-2.1, 0, 0.7], [-5.4, 0, -1.1], [-9, 0, -1.6], [-34, 0, -1.6]], { r: 3.4, k: 0.9 });
  },
  /** Bump to bar beside the river road. */
  C2R3(b) {
    setback(b, [-29, 6, -8, 29], { n: 8, mat: OFFICE, c: PAL.concreteWarm, shops: 'sw', seed: 33, aux: 5, awn: AW[4] }, 3, 7, 'step');
    setback(b, [-4, 8, 14, 29], { n: 6, mat: GLASS, c: PAL.glassBronze, shops: 's', seed: 34, aux: 41, trim: PAL.concreteDark, awn: AW[2] }, 2, 0, 'halo');
    building(b, [14, 5, 29, 29], { n: 9, mat: OFFICE, c: PAL.brickRed, shops: 'se', blank: 'w', seed: 35, awn: AW[1], aux: 77 }); building(b, [-29, -29, -11, 2], { n: 4, mat: LOFT, c: PAL.brickTan, shops: 'nw', seed: 36, tanks: 1, escape: 'e', awn: AW[3] });
    b.at(-2, 0, -24, 90, () => bumpToBar(b, { w: 4, name: 'Bar Tab' })); b.guide([[-12, 0, -24], [20, 0, -24], [25, 0, -22.8], [29.5, 0, -19.6], [35, 0, -17.2], [48, 0, -16.4]], { r: 2.6, k: 0.6 }); b.at(17, 0, -24, 90, () => manualPad(b, { w: 3, len: 8 })); b.at(-6, 0, -12, 90, () => b.funbox({ w: 4, h: 0.8, up: 2.8, top: 4, down: 2.8, style: { c: PAL.concreteCool, mat: MAT.CONCRETE }, ledge: true })); b.at(10, 0, -14, 90, () => loaf(b, { len: 6.4, c: 0x3f5a66, ramp: PAL.mustard }));
  },
  // ---------------------------------------------------------------- brick lofts
  /** Long loading dock with a hole in it: Dock Around the Clock. */
  C2R2(b) {
    building(b, [-29, -29, -5, -10], { n: 6, mat: LOFT, c: PAL.brickRed, shops: 'nw', bare: 's', seed: 43, tanks: 2, awn: AW[0] }); building(b, [-1, -29, 29, -13], { n: 4, mat: LOFT, c: PAL.brickTan, shops: 'n', seed: 44, tanks: 1, awn: AW[4], trim: PAL.stuccoCream });
    building(b, [-29, 9, -8, 29], { n: 3, mat: LOFT, c: PAL.brickDark, shops: 'sw', seed: 45, tanks: 1, awn: AW[2] }); building(b, [-4, 5, 29, 28], { n: 7, mat: LOFT, c: PAL.brickBrown, shops: 'se', seed: 46, tanks: 2, awn: AW[1] });
    walls(b, [-29, -29, -5, -10], 's', () => ghost(b, 'ghost2', 'PLUMP BROS.\nPILLOWS', 12, 13, 12, 7, 0x6b2f2a, 0xf3dfb8)); walls(b, [-4, 5, 29, 28], 'n', () => { for (const x of [9, 16.5, 24]) shutter(b, x, { y: 1.1, c: PAL.steelGreen }); });
    b.at(29, 0, 2.8, 270, () => dock(b, { w: 4.4, open: -1, name: 'Dock Around the Clock' })); b.guide([[42, 0, 0.4], [36, 0, 1.2], [30, 0, 2.6], [27, 0, 2.8], [-3, 0, 2.8], [-10, 0, 2.8], [-34, 0, 1]], { r: 2.4, k: 0.6 }); b.at(-24, 0, -4, 90, () => bankToWall(b, { w: 6, len: 3, h: 1.3, wall: 1.6, wc: PAL.mustard }));
  },
  /** Alley with a bump, wallrides and fire escapes. */
  C2R1(b) {
    building(b, [-29, -29, -8, -5], { n: 5, mat: LOFT, c: PAL.brickBrown, shops: 'nw', seed: 53, tanks: 1, escape: 's', awn: AW[5] }); building(b, [-2, -29, 28, -8], { n: 6, mat: LOFT, c: PAL.brickRed, shops: 'ne', seed: 54, tanks: 2, awn: AW[1] });
    building(b, [-29, 1, -11, 28], { n: 4, mat: LOFT, c: PAL.brickTan, shops: 'sw', bare: 'e', seed: 55, tanks: 1, awn: AW[0] }); building(b, [-5, 4, 28, 20], { n: 3, mat: LOFT, c: PAL.brickRed, shops: 's', seed: 56, tanks: 1, awn: AW[3], escape: 'n', trim: PAL.stuccoCream });
    walls(b, [-29, 1, -11, 28], 'e', () => ghost(b, 'ghost3', 'GRANDPA OAT\'S\nOATS', 13.5, 8, 12, 6.5, 0x4d6b62, 0xf3dfb8)); b.at(1.2, 0, 28, 90, () => ledgeLine(b, { n: 3, len: 5.4, name: 'Three Course Meal', c: PAL.concreteCool, ramp: PAL.tangerine })); swing(b, -0.6, 27.6, 28);
    b.at(8, 0, -2, 90, () => { b.bank({ w: 5, len: 2.6, h: 0.9, back: false, style: { c: PAL.concrete, mat: MAT.CONCRETE } }); b.at(0, 0, 9.4, 180, () => b.bank({ w: 5, len: 2.6, h: 0.9, back: false, style: { c: PAL.concrete, mat: MAT.CONCRETE } })); b.box(-2.5, 0, 2.6, 2.5, 0.9, 6.8, { c: PAL.concrete, mat: MAT.CONCRETE }, { faces: 'xXY' }); b.rail([[0, 1.45, 2.4], [0, 1.45, 7]], { ground: 0.9, posts: 2.2, c: PAL.turquoise }); });
  },
  // ---------------------------------------------------------------- low-rise shops
  C7R2(b) {
    const R = [[-29, -29, -9, -13], [-9, -26, 11, -13], [11, -29, 29, -13]]; building(b, R[0], { n: 3, mat: DECO, c: PAL.stuccoMint, shops: 'nw', blank: 'e', seed: 63, awn: AW[0] }); building(b, R[1], { n: 1, mat: LOFT, c: PAL.brickTan, shops: 'n', seed: 64, awn: AW[4] }); building(b, R[2], { n: 2, mat: DECO, c: PAL.stuccoPink, shops: 'ne', blank: 'w', seed: 65, awn: AW[1] });
    building(b, [-29, 8, -9, 28], { n: 2, mat: OFFICE, c: PAL.stuccoButter, shops: 'sw', seed: 66, awn: AW[2] }); building(b, [13, 6, 28, 28], { n: 3, mat: LOFT, c: PAL.brickRed, shops: 'se', seed: 67, tanks: 1, awn: AW[3] });
    b.at(-24, 0, -2, 90, () => b.funbox({ w: 6, h: 1.1, up: 3.6, top: 3.4, down: 3.6, style: { c: PAL.stuccoSky, mat: MAT.PAINT }, rail: true })); b.at(2, 0, 10, () => bankToWall(b, { w: 9, len: 3, h: 1.3, wall: 1.5, wc: PAL.hotPink })); b.at(-4, 0, -2, 90, () => manualPad(b, { len: 9 }));
  },
  C4R4(b) {
    building(b, [-29, -29, -9, -13], { n: 2, mat: OFFICE, c: PAL.stuccoCoral, shops: 'nw', blank: 'e', seed: 73, awn: AW[1] }); building(b, [-9, -27, 11, -13], { n: 3, mat: LOFT, c: PAL.brickBrown, shops: 'n', seed: 74, awn: AW[2], tanks: 1 }); building(b, [11, -29, 28, -10], { n: 2, mat: DECO, c: PAL.stuccoSky, shops: 'ne', blank: 'w', seed: 75, awn: AW[0] });
    building(b, [-29, 12, -5, 28], { n: 3, mat: DECO, c: PAL.stuccoCream, shops: 'sw', seed: 76, awn: AW[3] }); building(b, [8, 9, 28, 28], { n: 1, mat: LOFT, c: PAL.brickRed, shops: 'se', seed: 77, awn: AW[5] });
    // a painted wall made for wallrides, with a bank into each end
    b.box(-20, 0, 2.6, 4, 3.4, 3.2, { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.CONCRETE }, { grind: 'zZ' }); for (let i = 0; i < 6; i++) b.quad([-19 + i * 4 + 2.4, 0.02, 2.58], [-19 + i * 4, 0.02, 2.58], [-17.4 + i * 4, 3.38, 2.58], [-15.8 + i * 4, 3.38, 2.58], deco([PAL.turquoise, PAL.mustard, PAL.white][i % 3], MAT.PAINT));
    b.at(-26, 0, 0.2, 90, () => b.bank({ w: 3.2, len: 2.6, h: 0.55, style: { c: PAL.concreteCool, mat: MAT.CONCRETE } })); b.at(19, 0, -4, 270, () => ledgeLine(b, { n: 2, len: 5.6, name: 'Off the Wallpaper', c: PAL.plum, ramp: PAL.turquoise })); b.guide([[40, 0, -0.4], [34, 0, -1.2], [27, 0, -3.4], [21, 0, -4], [2, 0, -4], [-8, 0, -3.4], [-34, 0, -2.4]], { r: 2.4, k: 0.6 });
  },
  /** Half-depth block: lot x +-29, z +-12.5. */
  C5R4(b) {
    building(b, [-29, -2, -9, 12], { n: 2, mat: LOFT, c: PAL.brickRed, shops: 'sw', blank: 'e', seed: 83, awn: AW[4] }); building(b, [-9, 0, 7, 12], { n: 1, mat: DECO, c: PAL.stuccoButter, shops: 's', seed: 84, awn: AW[0] }); building(b, [7, -2, 27, 12], { n: 3, mat: LOFT, c: PAL.brickDark, shops: 'se', blank: 'w', seed: 85, awn: AW[1], tanks: 1 });
    walls(b, [7, -2, 27, 12], 'n', () => { for (const x of [4, 10]) shutter(b, x, { y: 1.1, c: PAL.cobalt }); }); b.at(-24, 0, -7, 90, () => dock(b, { w: 4, up: 4, deck: 8, gap: 4.2, h: 1, name: 'Loading, Please Skate' }));
  },
};

// ---------------------------------------------------------------- pastel stucco along the lake
/** Rounded deco block: curved corners, fins with a neon edge, pink and mint bands. */
export function decoTower(b, [x0, z0, x1, z1], n, c, { y0 = 0, neon = CORAL, fin = 'w', aux = 0, r = 4, trim = PAL.white } = {}) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, O = [], k = 4; for (const [sx, sz, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= k; i++) { const a = (q + i / k) * Math.PI / 2; O.push([cx + sx * (w / 2 - r) + r * Math.cos(a), cz + sz * (d / 2 - r) + r * Math.sin(a)]); }
  const grow = (e) => O.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz); return [x + (x - cx) / l * e, z + (z - cz) / l * e]; }), H = y0 + 4 + n * 3.4;
  b.prism(O, y0, y0 + 3.2, { c: trim, mat: MAT.SHOP, aux }, { top: false }); b.prism(grow(0.7), y0 + 3.2, y0 + 3.75, deco(trim, MAT.CONCRETE), { bottom: true, top: {} }); b.prism(grow(0.74), y0 + 3.4, y0 + 3.54, deco(neon, MAT.GLOW), { top: false });
  b.prism(O, y0 + 3.75, H + 0.8, { c, mat: DECO, aux }, { top: false, aoBase: 0.85 }); b.prism(grow(0.25), H + 0.2, H + 0.75, deco(trim, MAT.CONCRETE), { top: { c: shade(c, 0.8) }, bottom: true });
  const face = (g) => walls(b, [x0, z0, x1, z1], fin, g); face((L) => { for (const i of [-1, 0, 1]) { const x = L / 2 + i * 1.5, t = H + 5 - Math.abs(i) * 2; b.box(x - 0.28, y0 + 3.9, -0.3, x + 0.28, t, 1.05, deco(trim, MAT.CONCRETE)); b.box(x - 0.09, y0 + 4.3, 1.05, x + 0.09, t - 0.3, 1.14, deco(neon, MAT.GLOW), { faces: 'xXYZ' }); } });
  clutter(b, [x0 + r, z0 + r, x1 - r, z1 - r], H + 0.75, n + aux, { wall: shade(c, 0.9) }); return H;
}
/** Neon snail, the Slowpoke's mascot. Faces -Z in its own frame, 7 m long. */
function snail(b) {
  const N = (c) => deco(c, MAT.GLOW), sp = (a0, a1, r0, r1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = lerp(a0, a1, t), r = lerp(r0, r1, t); return [-0.9 + r * Math.cos(a), 3.1 + r * Math.sin(a), 0]; });
  b.tube(sp(-1.6, 11.2, 2.3, 0.25, 40), 0.17, N(0xff4f8b), { seg: 5 }); b.tube([[-4.4, 0.4, 0], [-2, 0.62, 0], [1.6, 0.6, 0], [2.7, 1.1, 0], [3.1, 2.4, 0], [3.5, 3.6, 0], [4.3, 3.7, 0], [4.7, 2.9, 0], [4.2, 1.2, 0], [3, 0.25, 0], [-4.4, 0.25, 0]], 0.15, N(0x7ff0e4), { seg: 5 });
  for (const x of [3.6, 4.2]) { b.tube([[x, 3.7, 0], [x + (x - 3.8) * 0.8, 5, 0]], 0.1, N(0x7ff0e4), { seg: 4 }); b.box(x + (x - 3.8) * 0.8 - 0.22, 4.95, -0.2, x + (x - 3.8) * 0.8 + 0.22, 5.4, 0.2, N(0xffe08a)); }
  for (const x of [-3, 0, 3]) b.box(x - 0.07, -1.2, 0.1, x + 0.07, 5, 0.24, deco(PAL.steel, MAT.METAL)); b.glow({ p: [-0.8, 3, -0.4], c: PAL.hotPink, r: 7, pool: 0 });
}
export function hotel(b) {
  const h = 1.19, S = { c: PAL.stuccoCream, mat: MAT.CONCRETE };
  b.box(-24, 0, -20, 25, h, 20, S, { faces: 'xXzZY' }); for (const s of [-1, 1]) b.at(-18.5, 0, 28 * s, s > 0 ? 180 : 0, () => b.bank({ w: 11, len: 8, h, back: false, style: S }));
  b.at(-24, 0, 0, 270, () => b.stairs({ w: 7, n: 7, rise: 0.17, run: 0.32, hubba: true, rails: [0], style: { c: PAL.stuccoPink, mat: MAT.CONCRETE }, hubbaStyle: { c: PAL.white, mat: MAT.FROST, surf: SURF.CONCRETE } })); b.at(-24, h, 0, 270, () => topOf(b, 7, PAL.turquoise)); gapOver(b, 'Late Checkout', 600, [-24.8, 0.9, -4.2, -18, 2.4, 4.2], [-40, -0.3, -5, -26.1, 0.8, 5]);
  for (const [a, e] of [[-20, -4.2], [4.2, 20]]) { b.edge([[-24, h, a], [-24, h, e]], { kind: 'ledge' }); lip(b, [[-24, h, a], [-24, h, e]], [-1, 0]); }
  const H = decoTower(b, [-12, -20, 10, 20], 9, PAL.stuccoPink, { y0: h, neon: PAL.hotPink, aux: 20, r: 5 }); decoTower(b, [10, -18, 25, 4], 5, PAL.stuccoCoral, { y0: h, neon: PAL.turquoise, fin: 'e', aux: 44 }); decoTower(b, [12, 8, 25, 20], 3, PAL.stuccoButter, { y0: h, fin: 's', aux: 61 });
  b.at(-3, H + 1.8, 9, 90, () => snail(b)); b.at(-13.2, 12, 9.6, 90, () => b.sign({ text: 'S\nL\nO\nW\nP\nO\nK\nE', w: 2.6, h: 20, style: { bg: '#26222e', fg: '#ff7fb0', border: '#7ff0e4', neon: true }, back: false, res: 0.9 })); b.box(-13.1, 11.7, 8.1, -12.1, 32.3, 11.1, deco(PAL.ink, MAT.METAL), { faces: 'xXYyzZ' }); b.glow({ p: [-14, 22, 9.6], c: PAL.hotPink, r: 9, pool: 0 }); b.glow({ p: [-14, 5, 0], c: WARM, r: 2.5, pool: 14 });
  b.at(0, 0, 0, () => walls(b, [-12, -20, 10, 20], 'w', (L) => { awning(b, L / 2 - 3, L / 2 + 3, { y: h + 2.7, out: 3, rise: 0.5, c: PAL.turquoise }); b.at(0, h, 0, () => { door(b, L / 2 - 0.9, { w: 1.6, h: 2.6, c: PAL.turquoise }); door(b, L / 2 + 0.9, { w: 1.6, h: 2.6, c: PAL.turquoise }); }); }));
  for (const z of [-15, 13]) b.at(-20.5, h, z, () => { b.box(-0.8, 0, 0, 0.8, 0.45, 5, { c: PAL.white, mat: MAT.FROST, surf: SURF.CONCRETE }, { grind: 'xXzZ', top: { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS } }); });
}
/** Two deco blocks facing the lake: C1R2 has the long curved lounge ledge, C1R3 the pads. */
export function decoRow(b, second) {
  const T = second ? [[-20, -28, 4, -10, 6, PAL.stuccoSky, CORAL], [-16, -5, 8, 11, 4, PAL.stuccoButter, PAL.turquoise], [-20, 14, 0, 28, 7, PAL.stuccoMint, PAL.hotPink]] : [[-20, -28, 0, -12, 7, PAL.stuccoMint, PAL.hotPink], [-16, -8, 8, 9, 9, PAL.stuccoCream, CORAL], [-20, 12, 4, 28, 5, PAL.stuccoCoral, PAL.turquoise]];
  T.forEach(([x0, z0, x1, z1, n, c, neon], i) => { decoTower(b, [x0, z0, x1, z1], n, c, { neon, aux: i * 40 + (second ? 9 : 0) }); walls(b, [x0, z0, x1, z1], 'w', (L) => { awning(b, L / 2 - 5.6, L / 2 - 2.4, { c: AW[(i + 1) % 6][0], y: 2.5, out: 1.3, rise: 0.6 }); awning(b, L / 2 + 2.4, L / 2 + 5.6, { c: AW[(i + 1) % 6][0], y: 2.5, out: 1.3, rise: 0.6 }); door(b, L / 2, { w: 1.8, h: 2.6, c: neon === CORAL ? PAL.cobalt : PAL.plum }); }); });
  building(b, [12, -29, 29, -9], { n: second ? 4 : 5, mat: OFFICE, c: second ? PAL.stuccoCoral : PAL.stuccoButter, shops: 'ne', seed: second ? 93 : 103, awn: AW[1] }); building(b, [14, -4, 28, 28], { n: second ? 5 : 3, mat: second ? LOFT : DECO, c: second ? PAL.brickTan : PAL.stuccoSky, shops: 'se', seed: second ? 94 : 104, awn: AW[3], tanks: second ? 1 : 0 });
  if (second) { b.at(-25, 0, -26, () => manualPad(b, { w: 2.4, len: 9, c: PAL.stuccoSky })); b.at(-28, 0, -8.7, () => ledgeLine(b, { n: 3, len: 7, c: 0x2f7f86, name: 'Tan Line' })); swing(b, -10.5, 22.5, 28, { on: 'z', s: -1 }); }
  else {      // a long wave of a bench in two halves. The soft line runs along the top, so idle hands surf it
    const at = (z) => -27.4 - 0.8 * Math.cos(z / 20.3 * TAU), st = { c: PAL.white, mat: MAT.FROST, surf: SURF.CONCRETE }, up = { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.CONCRETE }, h = 0.45, w = 0.6;
    const slope = (z) => (at(z + 0.1) - at(z - 0.1)) / 0.2, off = (z, s) => { const m = slope(z), l = Math.hypot(1, m); return [at(z) + s / l, z - s * m / l]; };
    for (const [z0, z1] of [[-20.3, -2.1], [2.1, 20.3]]) {
      const Z = Array.from({ length: 21 }, (_, i) => lerp(z0, z1, i / 20)), L = (s) => Z.map((z) => off(z, s)); b.prism([...L(w), ...L(-w).reverse()], 0, h, st, {});
      for (const s of [w, -w]) b.edge(L(s).map((p) => [p[0], h, p[1]]), { kind: 'ledge' }); b.prism([...L(w + 0.02), ...L(-w - 0.02).reverse()], 0.2, 0.3, deco(PAL.hotPink, MAT.GLOW), { top: false });
      for (const [z, s] of [[z0, -1], [z1, 1]]) b.at(at(z), 0, z, Math.atan(slope(z)) * 360 / TAU + (s > 0 ? 180 : 0), () => { b.profile(-w, w, [[-1.8, 0], [0, h + 0.18]], { style: up, sideStyle: st, ends: false }); b.profile(-w, w, [[0, h + 0.18], [1.2, h + 0.01]], { base: h - 0.02, style: up, sideStyle: st, ends: false }); });
    }
    const A = [-29.5, 0.15, -20.8, -24.5, 1.6, -1.2], B = [-29.5, -0.1, 0.1, -24.5, 1.6, 21.6], m = (q) => [q[0], q[1], -q[5], q[3], q[4], -q[2]]; b.gap({ name: 'Permanent Wave', pts: 400, a: A, b: B }); b.gap({ name: 'Permanent Wave', pts: 400, a: m(A), b: m(B) });
    b.guide([[-30.4, 0.1, -31], [-30, 0.1, -28.4], [-28.6, 0.1, -24.4], [-28.2, 0.1, -22], ...Array.from({ length: 21 }, (_, i) => [at(-20 + i * 2), 0.3, -20 + i * 2]), [-28.2, 0.1, 22], [-28.6, 0.1, 24.4], [-30, 0.1, 28.4], [-30.4, 0.1, 31]], { r: 2.4, k: 0.95 });
  }
}
export { AW, ghost, gapOver, crown, setback };
