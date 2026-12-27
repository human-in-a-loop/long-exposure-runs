// Odds and ends the places share: people to stand about and talk to, a market stall, and ways of placing crowds.
import { Shape, PART } from './herd.js';
import { MAT, SURF } from '../world/materials.js';

/** A small person, 1.75 m, facing +Z. Legs swing (PART.LEG_A/B, hip 0.82), the head nods. Slot 1 = shirt, so crowds can differ. */
export function person({ pants = 0x2f3b52, skin = 0xc98e6a, hat = null, hair = 0x2b1d16, apron = null } = {}) {
  const s = new Shape({ gloss: 0.2 });
  for (const [x, part] of [[-0.12, PART.LEG_A], [0.12, PART.LEG_B]]) s.with({ part }, () => { s.with({ c: pants }, () => s.box(x - 0.075, 0.08, -0.08, x + 0.075, 0.84, 0.08)); s.with({ c: 0x2b2830 }, () => s.box(x - 0.085, 0, -0.09, x + 0.085, 0.1, 0.16)); });
  s.with({ slot: 1 }, () => s.body([[-0.13, 0.19, 0.82, 1.42, 0.22], [0.13, 0.19, 0.82, 1.42, 0.22]], { r: 0.07 }));
  if (apron !== null) s.with({ c: apron }, () => s.box(-0.15, 0.55, 0.13, 0.15, 1.3, 0.155));
  for (const x of [-0.28, 0.28]) { s.with({ slot: 1 }, () => s.box(x - 0.055, 1.05, -0.06, x + 0.055, 1.4, 0.06)); s.with({ c: skin }, () => s.box(x - 0.045, 0.78, -0.045, x + 0.045, 1.05, 0.045)); }
  s.with({ part: PART.HEAD }, () => s.at(0, 1.6, 0, () => {
    s.with({ c: skin }, () => s.ball(0.155, 0.17, 0.155, 10, 6));
    s.with({ c: hair }, () => s.at(0, 0.07, -0.03, () => s.ball(0.17, 0.13, 0.17, 10, 5)));
    s.with({ c: 0x1d1a22 }, () => { s.box(-0.075, 0, 0.14, -0.04, 0.035, 0.158); s.box(0.04, 0, 0.14, 0.075, 0.035, 0.158); });
    if (hat !== null) s.with({ c: hat }, () => { s.cyl(0.1, 0.13, 0.25, 0.25, 10); s.cyl(0.13, 0.3, 0.15, 0.13, 10); });
  }));
  return s;
}

/** A market stall with a striped awning, standing at (0, 0, 0) facing +Z. Call inside b.at(). */
export function stall(b, { wood = 0xa9764a, a = 0xe8453c, c = 0xfbf3e2 } = {}) {
  const W = { c: wood, mat: MAT.WOOD, surf: SURF.WOOD };
  b.box(-1.5, 0, -0.5, 1.5, 1.0, 0.1, W);
  for (const x of [-1.5, 1.42]) for (const z of [-1.3, 0.3]) b.box(x, 0, z, x + 0.08, 2.5, z + 0.08, W);
  for (let i = 0; i < 6; i++) { const x0 = -1.65 + i * 0.55, x1 = x0 + 0.55, col = i % 2 ? c : a; b.leaf([[x0, 2.45, -1.5], [x1, 2.45, -1.5], [x1, 2.75, 0.55], [x0, 2.75, 0.55]].reverse(), { c: col, mat: MAT.PAINT }); b.leaf([[x0, 2.75, 0.55], [x0, 2.45, 0.6], [x1, 2.45, 0.6], [x1, 2.75, 0.55]], { c: col, mat: MAT.PAINT }); }
}

/** n points evenly round a ring, as [x, z]. */
export const around = (n, r, x = 0, z = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
