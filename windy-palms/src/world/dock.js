// The dock in the bay: a plank walk from the sand out over the water, with fingers to tie boats to.
import { MAT, SURF, PAL } from './materials.js';
import { WATER_Y } from './layout.js';
import { DOCK } from './isle.js';
import { lantern } from './city/util.js';

const WOOD = { mat: MAT.WOOD, surf: SURF.WOOD, c: 0xb98a5c }, DARK = { mat: MAT.WOOD, surf: SURF.WOOD, c: 0x7b5638 }, POST = { mat: MAT.WOOD, c: 0x6a4a34, solid: false };
/** Where the sideways fingers leave the main walk, and how long they are. */
export const FINGERS = [-412, -444, -476], REACH = 15;

export function build(b) {
  const { x0, x1, z, w, y } = DOCK, h = w / 2;
  const deck = (ax, az, bx, bz, style) => b.box(ax, y - 0.28, az, bx, y, bz, style, { faces: 'xXYzZ', grind: '' });
  deck(x0, z - h, x1, z + h, WOOD);
  for (const x of FINGERS) for (const s of [-1, 1]) deck(x - 1.1, z + (s < 0 ? -h - REACH : h), x + 1.1, z + (s < 0 ? -h : h + REACH), DARK);
  // posts in the water, mooring bollards on top
  for (let x = x0 + 1; x < x1 - 8; x += 8) for (const s of [-1, 1]) b.cyl(x, WATER_Y - 3, z + s * (h - 0.25), 0.2, y - 0.1, 0.2, 7, POST);
  for (const x of FINGERS) for (const s of [-1, 1]) for (const d of [h + 6, h + REACH - 0.6]) b.cyl(x, WATER_Y - 3, z + s * d, 0.18, y + 0.45, 0.18, 7, POST, { cap: true });
  // a lamp at the far end and one half way, and the board with the rules
  for (const [x, s] of [[x0 + 1.2, -1], [x0 + 1.2, 1], [-428, -1]]) b.at(x, y, z + s * (h - 0.4), 0, () => lantern(b, { h: 3.2, c: PAL.tangerine, pool: 9 }));
  b.box(-381, y, z - h - 0.1, -380.7, y + 2.3, z - h + 0.15, { ...POST, solid: true }); b.box(-383, y + 1.5, z - h - 0.14, -378.7, y + 2.6, z - h - 0.02, { mat: MAT.PLAIN, c: 0x1f7a8c, solid: false });
  // the bed of the bay carries on down past the end of the beach
  b.quad([-500, WATER_Y - 24, -224], [-500, WATER_Y - 24, 300], [-430, -10.06, 300], [-430, -10.06, -224], { mat: MAT.SAND, surf: SURF.SAND, c: PAL.sand, solid: false });
  b.zone({ name: 'Boat Dock', sub: 'Tap the boat button to cast off', box: [x0, -8, z - h - REACH, x1, -1, z + h + REACH] });
}
