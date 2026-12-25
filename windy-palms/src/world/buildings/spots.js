// Skateable street furniture that city blocks are built round. Each draws in its own frame, rider approaching along +Z.
import { MAT, SURF, PAL } from '../materials.js';
import { marble, shade, deco } from './common.js';

const STONE = { c: PAL.concreteWarm, mat: MAT.CONCRETE };
/**
 * Raised plaza x0..x1, z0..z1 at height h with a wide ramp up its -X or +X end (ramp: metres, sign gives the end) and stairs down +Z.
 * sets: [{ x, w, n, flat, rails, hubba, kink }]: n steps, then `flat` metres and n more when flat is given.
 */
export function plaza(b, { x0, x1, z0, z1, h, ramp = -16, style = STONE, faces = 'xXYzZ', sets = [], grind = true, rampStyle } = {}) {
  b.box(x0, 0, z0, x1, h, z1, style, { faces: faces.replace(ramp < 0 ? 'x' : 'X', ''), aoBase: 0.8 });
  if (ramp) { const L = Math.abs(ramp), sg = Math.sign(ramp), X = sg < 0 ? x0 : x1; b.at(X + sg * L, 0, (z0 + z1) / 2, sg < 0 ? 90 : 270, () => b.bank({ w: z1 - z0, len: L, h, back: false, style: rampStyle || style })); }
  const cut = [];
  for (const s of sets) {
    const rise = h / (s.flat ? 2 * s.n : s.n), run = 0.32, L = s.n * run, half = h / 2, T = { ...style, c: shade(style.c, 1.08) }, O = { w: s.w, n: s.n, rise, run, style: T, hubbaStyle: { c: s.hc || PAL.concreteDark, mat: MAT.FROST, surf: SURF.CONCRETE } };
    b.at(s.x, 0, z1, 0, () => {
      if (!s.flat) b.stairs({ ...O, rails: s.rails || [], hubba: !!s.hubba });
      else {
        b.at(0, half, 0, () => b.stairs({ ...O, sides: false })); b.box(-s.w / 2, 0, 0, s.w / 2, half, L + s.flat, style, { faces: 'xXYZ' }); b.at(0, 0, L + s.flat, () => b.stairs(O));
        for (const k of [-1, 1]) { const x = k * s.w / 2, P = [[x, half, 0], [x, half, L], [x, h, 0]]; b.poly(k < 0 ? P : P.reverse(), style); }
        const y = 0.62, Z = 2 * L + s.flat; for (const x of s.rails || []) b.rail([[x, h + y, -0.7], [x, h + y, 0], [x, half + y, L], [x, half + y, L + s.flat], [x, y, Z], [x, y, Z + 0.7]], { c: s.rc || PAL.mustard, r: 0.045, posts: 1.6, ground: (px, pz) => (pz <= 0 ? h : pz < L ? h - pz / L * half : pz < L + s.flat ? half : Math.max(0, half - (pz - L - s.flat) / L * half)) });
      }
      for (const k of [-1, 1]) b.quad([k * s.w / 2 - 0.2, h + 0.012, -0.5], [k * s.w / 2 + 0.2, h + 0.012, -0.5], [k * s.w / 2 + 0.2, h + 0.012, -0.9], [k * s.w / 2 - 0.2, h + 0.012, -0.9], deco(PAL.mustard, MAT.LANE, { detail: true }));
    });
    const e = s.w / 2 + (s.hubba ? 0.5 : 0); cut.push([s.x - e, s.x + e]);
  }
  if (grind) { let x = x0; for (const [a, e] of [...cut.sort((p, q) => p[0] - q[0]), [x1, x1]]) { if (a - x > 1.5) { b.edge([[x, h, z1], [a, h, z1]], { kind: 'ledge' }); b.box(x, h - 0.12, z1 - 0.02, a, h + 0.003, z1 + 0.03, deco(PAL.steelCoping, MAT.METAL), { faces: 'YZ' }); } x = e; } }
}
/** Row of marble ledges with holes between them, along +Z. */
export function ledgeLine(b, { n = 3, len = 7, gap = 3.6, h = 0.45, w = 1.1, c, name, pts = 600 } = {}) {
  for (let i = 0; i < n; i++) b.at(0, 0, i * (len + gap), () => marble(b, { len, h, w, c }));
  if (name) for (let i = 0; i < n - 1; i++) { const A = i * (len + gap), q = [-1.4, h - 0.3, A, 1.4, h + 0.4, A + len + 0.6], r = [-1.4, h - 0.3, A + len + gap - 0.6, 1.4, h + 0.4, A + 2 * len + gap]; b.gap({ name, pts, a: q, b: r }); b.gap({ name, pts, a: r, b: q }); }
}
export const manualPad = (b, { w = 3, len = 7, h = 0.3, c = PAL.concreteCool, trim = PAL.steelCoping } = {}) => b.ledge({ w, h, len, grind: 'xXzZ', style: { c, mat: MAT.CONCRETE }, trim });

/** Loading dock: bank up one end, platform against a wall, a hole in the middle, bank down the other end. Rider along +Z, wall on -X. */
export function dock(b, { w = 4.5, h = 1.1, up = 4.2, deck = 9, gap = 4.5, name, pts = 800, c = PAL.concreteDark, stripes = PAL.mustard } = {}) {
  const S = { c, mat: MAT.CONCRETE }, Z1 = up + deck, Z2 = Z1 + gap;
  b.at(0, 0, 0, () => b.bank({ w, len: up, h, deck, style: S })); b.at(0, 0, Z2 + deck + up, 180, () => b.bank({ w, len: up, h, deck, style: S }));
  for (const [a, e] of [[up, Z1], [Z2, Z2 + deck]]) { b.edge([[w / 2, h, a], [w / 2, h, e]], { kind: 'ledge' }); b.box(w / 2 - 0.02, h - 0.22, a, w / 2 + 0.03, h + 0.004, e, deco(stripes, MAT.METAL), { faces: 'XYzZ' }); }
  for (const z of [Z1, Z2]) b.box(-w / 2, h - 0.2, z - 0.02, w / 2, h + 0.004, z + 0.02, deco(stripes, MAT.METAL), { faces: 'YzZ' });
  if (name) { const A = [-w / 2, h - 0.3, 0, w / 2, h + 1.2, Z1 + 0.6], B = [-w / 2, h - 0.6, Z2 - 0.4, w / 2, h + 0.6, Z2 + deck + 1]; b.gap({ name, pts, a: A, b: B }); b.gap({ name, pts, a: B, b: A }); }
  return Z2 + deck + up;
}
/** A bump with a bar to clear just behind it. */
export function bumpToBar(b, { w = 3.6, h = 0.5, len = 2.6, bar = 0.85, c = PAL.concreteCool, rc = PAL.hotPink, name, pts = 500 } = {}) {
  b.bank({ w, len, h, deck: 0, style: { c, mat: MAT.CONCRETE } }); b.rail([[-w / 2 - 0.2, bar, len + 0.35], [w / 2 + 0.2, bar, len + 0.35]], { c: rc, r: 0.05, posts: w + 0.4 });
  if (name) b.gap({ name, pts, a: [-w / 2, -0.1, 0, w / 2, h + 0.3, len + 0.3], b: [-w, -0.2, len + 0.4, w, 0.4, len + 12] });
}
/** Bank running up to a wall that stands `wall` metres above it. Rider along +Z. */
export function bankToWall(b, { w = 10, len = 3.4, h = 1.5, wall = 2.4, c = PAL.concrete, wc = PAL.turquoise, t = 0.4 } = {}) {
  b.bank({ w, len, h, back: false, style: { c, mat: MAT.CONCRETE } });
  b.box(-w / 2, 0, len, w / 2, h + wall, len + t, { c: wc, mat: MAT.PAINT, surf: SURF.CONCRETE }, { grind: 'z' }); b.box(-w / 2 - 0.05, h + wall, len - 0.05, w / 2 + 0.05, h + wall + 0.02, len + t + 0.05, deco(PAL.steelCoping, MAT.METAL));
}
