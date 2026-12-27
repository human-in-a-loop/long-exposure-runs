// The Long Walk: a plank road on wooden legs from the bay beach to the middle of nowhere. It is far too long to hold in one
// piece, so it is made a stretch at a time, for wherever somebody is (core/boardwalk.js).
import { MAT, SURF, PAL } from './materials.js';
import { WALK, MILE } from './farsea.js';
import { seafood } from './shoals.js';

export const SEGMENTS = Math.ceil(WALK.len / WALK.seg);
const PLANK = [0xb9824f, 0xa9734a, 0xc08a55, 0x9c6a45];
/** Which of seven bars make each figure: top, upper left, upper right, middle, lower left, lower right, bottom. */
const BARS = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f];

/** A number in bars, facing east (towards somebody walking out), its middle at z. */
function figures(b, text, x, y, z) {
  const W = 0.8, H = 1.5, T = 0.16, step = 1.15, lamp = { c: 0xfff2c9, mat: MAT.GLOW, solid: false };
  [...text].forEach((ch, i) => {
    const at = z - (i - (text.length - 1) / 2) * step, m = BARS[+ch];
    // to somebody facing west, rightwards is towards -z
    const bar = (z0, z1, y0, y1) => b.box(x - 0.05, y + y0, at + Math.min(z0, z1), x + 0.05, y + y1, at + Math.max(z0, z1), lamp);
    if (m & 1) bar(-W / 2, W / 2, H - T, H);
    if (m & 2) bar(W / 2, W / 2 - T, H / 2, H);
    if (m & 4) bar(-W / 2, -W / 2 + T, H / 2, H);
    if (m & 8) bar(-W / 2, W / 2, H / 2 - T / 2, H / 2 + T / 2);
    if (m & 16) bar(W / 2, W / 2 - T, 0, H / 2);
    if (m & 32) bar(-W / 2, -W / 2 + T, 0, H / 2);
    if (m & 64) bar(-W / 2, W / 2, 0, T);
  });
}

/** Where stretch k begins and ends: from xa westwards to xb. */
export const stretch = (k) => { const xa = WALK.x0 - k * WALK.seg; return [xa, Math.max(WALK.x1, xa - WALK.seg)]; };

/** Draw stretch k into an empty Builder, where it belongs in the world. */
export function walkSegment(b, k) {
  const [xa, xb] = stretch(k), y = WALK.y, z = WALK.z, w = WALK.half, wood = { mat: MAT.WOOD, surf: SURF.WOOD };
  for (let x = xa, i = 0; x > xb; x -= 8, i++) {
    const to = Math.max(xb, x - 8), c = PLANK[(k * 3 + i) % 4];
    b.box(to, y - 0.3, z - w, x, y, z + w, { ...wood, c }, { faces: 'yYzZ' });
    b.box(to, y - 0.55, z - w + 0.3, x, y - 0.3, z - w + 0.6, { ...wood, c: 0x6e4a33, solid: false }, { faces: 'yzZ' });
    b.box(to, y - 0.55, z + w - 0.6, x, y - 0.3, z + w - 0.3, { ...wood, c: 0x6e4a33, solid: false }, { faces: 'yzZ' });
    for (const side of [-1, 1]) b.cyl(x - 4, y - 16, z + side * (w - 0.45), 0.26, y - 0.3, 0.22, 6, { c: 0x5a3f31, mat: MAT.WOOD, solid: false }, { cap: false });
    b.box(to + 0.02, y + 0.001, z - w, to + 0.14, y + 0.006, z + w, { c: 0x6b4630, mat: MAT.WOOD, solid: false, detail: true }, { faces: 'Y' });
  }
  // a rail to grind along one side or the other, a bench, a kicker, and a low box to manual
  const at = (s) => xa - s, fits = (s, len) => at(s) - len > xb;
  if (fits(20, 36)) { const side = k % 2 ? 1 : -1; b.rail([[at(20), y + 0.5, z + side * (w - 0.35)], [at(56), y + 0.5, z + side * (w - 0.35)]], { ground: y, posts: 4 }); }
  if (fits(84, 3.4)) b.at(at(84), y, z + (k % 2 ? -2.6 : 2.6), -90, () => b.ledge({ w: 0.6, h: 0.45, len: 3.4, style: { c: 0xd9603a, mat: MAT.PAINT } }));
  if (k && fits(132, 3)) b.at(at(132), y, z + (k % 3 - 1) * 1.6, -90, () => b.kicker({ w: 2.4, h: 0.75, angle: 25, style: { c: [0x2bb8b0, 0xf6c738, 0xe8453c][k % 3], mat: MAT.PAINT, surf: SURF.WOOD } }));
  if (fits(186, 5)) b.box(at(191), y, z - 1.1, at(186), y + 0.28, z + 1.1, { c: 0xf2ead8, mat: MAT.PAINT, surf: SURF.WOOD }, { grind: 'zZ' });
  // lamps, one side then the other
  for (let s = 40, i = 0; s < xa - xb; s += 60, i++) {
    const lz = z + (i % 2 ? 1 : -1) * (w - 0.12);
    b.cyl(at(s), y, lz, 0.09, y + 3.6, 0.07, 6, { c: PAL.steel, mat: MAT.METAL }, { cap: false });
    b.box(at(s) - 0.22, y + 3.6, lz - 0.22, at(s) + 0.22, y + 3.98, lz + 0.22, { c: 0xffdf9a, mat: MAT.GLOW, solid: false });
  }
  // a gate at every mile, with the number over it
  for (let m = Math.max(1, Math.ceil((WALK.x0 - xa) / MILE)); m <= WALK.miles && WALK.x0 - m * MILE > xb - 0.01; m++) {
    const x = WALK.x0 - m * MILE; if (x > xa) continue;
    for (const side of [-1, 1]) b.cyl(x, y, z + side * (w - 0.15), 0.14, y + 4.4, 0.14, 8, { c: 0xe8453c, mat: MAT.PAINT });
    b.box(x - 0.14, y + 4.1, z - w, x + 0.14, y + 4.4, z + w, { c: 0xe8453c, mat: MAT.PAINT, solid: false });
    b.box(x - 0.09, y + 4.4, z - 1.6, x - 0.06, y + 6.3, z + 1.6, { c: 0x2a2730, mat: MAT.PAINT, solid: false });
    figures(b, String(m), x, y + 4.62, z);
  }
  if (k === SEGMENTS - 1) theEnd(b);
  seafood(b, xa, xb);
}

/** Where the planks give out: a round deck, a little lighthouse, a bench for two and a telescope pointed at nothing. */
function theEnd(b) {
  const x = WALK.x1 - 9, y = WALK.y, z = WALK.z, wood = { mat: MAT.WOOD, surf: SURF.WOOD };
  b.cyl(x, y - 0.3, z, 13, y, 13, 24, { ...wood, c: 0xc08a55 }, { base: true });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.cyl(x + Math.cos(a) * 11, y - 18, z + Math.sin(a) * 11, 0.34, y - 0.3, 0.3, 6, { c: 0x5a3f31, mat: MAT.WOOD, solid: false }, { cap: false }); }
  const tx = x - 6;
  for (let i = 0; i < 6; i++) b.cyl(tx, y + i * 2, z, 2.3 - i * 0.18, y + (i + 1) * 2, 2.12 - i * 0.18, 12, { c: i % 2 ? 0xf6ecd6 : 0xe8453c, mat: MAT.PAINT }, { cap: i === 5 });
  b.cyl(tx, y + 12, z, 1.55, y + 12.25, 1.55, 12, { c: PAL.steel, mat: MAT.METAL }, { base: true });
  b.cyl(tx, y + 12.25, z, 0.9, y + 13.7, 0.9, 10, { c: 0xffe9a0, mat: MAT.GLOW, solid: false }, { cap: false });
  b.cyl(tx, y + 13.7, z, 1.3, y + 14.6, 0.05, 12, { c: 0x2bb8b0, mat: MAT.PAINT }, { base: true });
  b.at(x + 2, y, z - 6, 0, () => b.ledge({ w: 0.7, h: 0.48, len: 3, style: { c: 0x2bb8b0, mat: MAT.PAINT } }));
  // the telescope
  b.cyl(x - 1, y, z + 8, 0.07, y + 1.15, 0.07, 6, { c: PAL.steel, mat: MAT.METAL });
  b.box(x - 1.6, y + 1.15, z + 7.85, x - 0.3, y + 1.4, z + 8.15, { c: 0xf2b63a, mat: MAT.METAL, solid: false });
}
