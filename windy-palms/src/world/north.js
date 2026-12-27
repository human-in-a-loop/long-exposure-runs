// Northreach, the island far to the north, and Port Sunflower on it: a town, its fields and the beach that faces away from
// everything. Most of the time it is a quiet place to skate. What arrives there now and then is in core/war.js, which reads
// the places below so that what it aims at and what stands there agree.
import { MAT, SURF, PAL } from './materials.js';
import { circle } from './kit.js';
import { flag } from './props.js';
import { pine } from './parks/hills/bits.js';
import { rng, TAU } from '../core/math.js';

/** Metres up that the town stands. */
export const TOWN_Y = 3;
export const BLUE = 0x0057b7, YELLOW = 0xffd700;

// x, z (from the island's middle), width, depth, height, wall colour, wall kind
const CREAM = 0xf3dfb8, MINT = 0x9fd0bd, CORAL = 0xee8468, SKY = 0x9cc7dd, BUTTER = 0xf6cf7a, PINK = 0xf0a99b, BRICK = 0x9c5140;
export const BLOCKS = [
  [-58, 12, 26, 16, 16, CREAM, MAT.DECO], [-25, 12, 18, 16, 19, BRICK, MAT.LOFT], [34, 12, 30, 16, 16, SKY, MAT.DECO], [112, 12, 38, 16, 13, PINK, MAT.DECO], [-116, 14, 38, 18, 16, MINT, MAT.DECO],
  [-118, 70, 22, 40, 19, BUTTER, MAT.DECO], [-118, 148, 22, 36, 16, CORAL, MAT.DECO], [118, 72, 22, 40, 16, MINT, MAT.DECO], [118, 148, 22, 36, 19, CREAM, MAT.OFFICE], [-56, 148, 20, 44, 19, SKY, MAT.DECO], [56, 148, 20, 44, 16, BRICK, MAT.LOFT], [-46, 62, 22, 18, 13, PINK, MAT.DECO],
];
export const HOUSES = [[-130, 206], [-102, 208], [-52, 204], [-24, 208], [24, 206], [52, 208], [102, 204], [130, 208], [-150, 120], [150, 118]];
const HALL = [40, 66, 30, 18, 12], TOWER = [-30, 92];
/** Where the defenders stand: behind the sandbags on the north edge of town. */
export const LINE_Z = -48;
/** Points in the town that things from the sky are aimed at: [x, height above the town, z]. */
export const TARGETS = [...BLOCKS.map(([x, z, , , h]) => [x, h, z]), [HALL[0], HALL[4], HALL[1]], [0, 0, 110], [0, 0, 40], [-80, 0, 110], [80, 0, 110], [-40, 0, LINE_Z], [40, 0, LINE_Z], [-110, 0, LINE_Z], [110, 0, LINE_Z]];
/** Rooftops and yards the defenders' drones go up from. */
export const PADS = [...BLOCKS.filter((_, i) => i % 2 === 0).map(([x, z, , , h]) => [x, h + 1, z]), [-60, 1, LINE_Z + 8], [60, 1, LINE_Z + 8], [-130, 1, LINE_Z + 8], [130, 1, LINE_Z + 8]];

/** The hills either side and the low beach in the north. Heights before the sea's edge takes over. */
export function northLand(x, z, noise) {
  const hill = (px, pz, R, high, p) => -3.2 + high * Math.pow(Math.max(0, 1 - Math.hypot(x - px, z - pz) / R), p);
  const away = Math.max(0, Math.min(1, (Math.hypot(x, z - 90) - 180) / 70));
  let h = TOWN_Y + noise * 4 * away;
  h = Math.max(h, hill(262, 40, 125, 44, 1.35), hill(-285, -40, 140, 36, 1.5));
  const low = Math.max(0, Math.min(1, (-250 - z) / 80));
  return h + (0.2 - h) * low;
}

function street(b, I, x0, z0, x1, z1) { b.box(I.x + x0, TOWN_Y - 0.4, I.z + z0, I.x + x1, TOWN_Y + 0.05, I.z + z1, { c: PAL.asphalt, mat: MAT.ASPHALT, surf: SURF.ASPHALT }); }

function block(b, I, [x, z, w, d, h, c, mat]) {
  const X = I.x + x, Z = I.z + z, y = TOWN_Y;
  b.box(X - w / 2, y, Z - d / 2, X + w / 2, y + 3.4, Z + d / 2, { c: 0xd9cbb4, mat: MAT.SHOP, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  b.box(X - w / 2, y + 3.4, Z - d / 2, X + w / 2, y + h, Z + d / 2, { c, mat, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  b.box(X - w / 2 - 0.3, y + h, Z - d / 2 - 0.3, X + w / 2 + 0.3, y + h + 0.45, Z + d / 2 + 0.3, { c: PAL.concreteCool, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { grind: 'xXzZ', faces: 'xXYzZ' });
  b.box(X - w * 0.2, y + h + 0.45, Z - d * 0.18, X + w * 0.04, y + h + 2, Z + d * 0.12, { c: PAL.concreteDark, mat: MAT.CONCRETE, surf: SURF.NORIDE });
}

function house(b, I, [x, z], i) {
  const X = I.x + x, Z = I.z + z, y = TOWN_Y - 0.1, wall = [CREAM, 0xf6f1e6, BUTTER, SKY, PINK][i % 5], roof = { c: [0xb8453c, 0x8f4a36, 0x3f6b62][i % 3], mat: MAT.WOOD, surf: SURF.WOOD };
  b.box(X - 6, y, Z - 5, X + 6, y + 4.2, Z + 5, { c: wall, mat: MAT.PLAIN, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  for (const sg of [1, -1]) b.quad([X - 6.6, y + 4, Z + sg * 5.8], [X + 6.6, y + 4, Z + sg * 5.8], [X + 6.6, y + 7.4, Z], [X - 6.6, y + 7.4, Z], roof);
  for (const sg of [1, -1]) b.leaf([[X + sg * 6, y + 4.2, Z - 5], [X + sg * 6, y + 4.2, Z + 5], [X + sg * 6, y + 7.2, Z]], { c: wall, mat: MAT.PLAIN });
  for (const [dx, c, h] of [[0, 0x6d4c33, 2.3], [-3.4, 0x35606e, 2.6], [3.4, 0x35606e, 2.6]]) b.leaf([[X + dx - 0.8, y + (dx ? 1.2 : 0), Z - 5.04], [X + dx + 0.8, y + (dx ? 1.2 : 0), Z - 5.04], [X + dx + 0.8, y + h, Z - 5.04], [X + dx - 0.8, y + h, Z - 5.04]], { c, mat: MAT.PLAIN });
}

/** kit: what world/isles.js lends for the purpose. */
export function northTown(b, I, { terrain, ground, pier, scatter, landing }) {
  terrain(b, I);
  // streets: up from the jetty, round the square and out to the line
  street(b, I, -5, LINE_Z + 4, 5, 76); street(b, I, -5, 146, 5, 276); street(b, I, -150, 35, 150, 45); street(b, I, -150, 176, 150, 186); street(b, I, -86, 45, -76, 176); street(b, I, 76, 45, 86, 176);
  // the square, its fountain, ledges and a way to get some speed up
  b.box(I.x - 34, TOWN_Y - 0.4, I.z + 76, I.x + 34, TOWN_Y + 0.06, I.z + 146, { c: 0xc7a68a, mat: MAT.BRICK, surf: SURF.BRICK });
  b.at(I.x, TOWN_Y, I.z + 112, 0, () => {
    b.cyl(0, 0, 0, 5.4, 0.55, 5.4, 20, { c: PAL.concrete, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { cap: false, grind: true }); b.deck(circle(5.3, 20), [], 0.42, { c: 0x4fb8d8, mat: MAT.PAINT, surf: SURF.PAINT });
    b.cyl(0, 0.4, 0, 0.5, 3.2, 0.25, 8, { c: PAL.concrete, mat: MAT.CONCRETE, solid: false });
  });
  for (const [x, z, yaw] of [[-18, 96, 0], [18, 120, 0], [-24, 136, 90], [14, 90, 90]]) b.at(I.x + x, TOWN_Y, I.z + z, yaw, () => b.ledge({ w: 0.7, h: 0.5, len: 9, grind: 'xX', style: { c: PAL.concreteWarm, mat: MAT.CONCRETE, surf: SURF.CONCRETE } }));
  for (const [x, z, yaw] of [[-16, 134, 180], [20, 98, 0]]) b.at(I.x + x, TOWN_Y + 0.06, I.z + z, yaw, () => b.kicker({ w: 3.4, h: 0.9, style: { c: PAL.woodPly, mat: MAT.PAINT, surf: SURF.PAINT } }));
  // the town hall, its steps and the clock tower
  { const [x, z, w, d, h] = HALL; block(b, I, [x, z, w, d, h, CREAM, MAT.DECO]);
    b.at(I.x + x, TOWN_Y, I.z + z + d / 2 + 0.05, 0, () => b.stairs({ w: 14, n: 7, rails: [0], style: { c: PAL.concrete, mat: MAT.CONCRETE, surf: SURF.CONCRETE } }));
    for (let k = -3; k <= 3; k++) b.cyl(I.x + x + k * 4, TOWN_Y, I.z + z + d / 2 + 0.6, 0.45, TOWN_Y + 8, 0.4, 8, { c: 0xf6f1e6, mat: MAT.CONCRETE, solid: false });
    b.at(I.x + x + 9, TOWN_Y + h + 0.4, I.z + z, 0, () => flag(b, { h: 7, w: 3.6, colors: [BLUE, YELLOW] }));
  }
  b.at(I.x + TOWER[0], TOWN_Y, I.z + TOWER[1], 0, () => {
    b.box(-3.5, 0, -3.5, 3.5, 24, 3.5, { c: BUTTER, mat: MAT.BRICK, surf: SURF.NORIDE }); b.box(-4.1, 24, -4.1, 4.1, 24.6, 4.1, { c: PAL.concrete, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { grind: 'xXzZ' });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = (u, v) => [dx * 3.56 + dz * u, 20 + v, dz * 3.56 - dx * u]; b.leaf(Array.from({ length: 12 }, (_, i) => at(Math.cos(i / 12 * TAU) * 2.2, Math.sin(i / 12 * TAU) * 2.2)), { c: 0xf6f1e6, mat: MAT.PLAIN }); b.tube([at(0, 0), at(0, 1.7)], 0.12, { c: PAL.ink, solid: false }, { seg: 4 }); b.tube([at(0, 0), at(1.1, 0)], 0.14, { c: PAL.ink, solid: false }, { seg: 4 }); }
    b.cyl(0, 24.6, 0, 3.4, 33, 0.1, 4, { c: 0x2bb8b0, mat: MAT.METAL, surf: SURF.NORIDE });
  });
  for (const q of BLOCKS) block(b, I, q);
  HOUSES.forEach((q, i) => house(b, I, q, i));
  // the park behind the west blocks: a half pipe between two banks
  b.at(I.x - 182, TOWN_Y + 0.04, I.z + 110, 90, () => b.half({ w: 16, R: 3, h: 2.4, flat: 7, style: { c: PAL.woodPly, mat: MAT.PAINT, surf: SURF.PAINT }, sideStyle: { c: 0x2b55c9, mat: MAT.PLAIN }, deckStyle: { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.WOOD } }));
  // the line: sandbags along the north edge of town, flags on it, and tank traps down on the beach
  const bag = { c: 0xb7a077, mat: MAT.PLAIN, surf: SURF.SOFT };
  for (let x = -148; x <= 148; x += 11) { if (Math.abs(x) < 9) continue; const y = ground(I, x, LINE_Z); b.box(I.x + x - 3.6, y - 0.3, I.z + LINE_Z - 0.6, I.x + x + 3.6, y + 0.75, I.z + LINE_Z + 0.6, bag, { grind: 'zZ' }); b.box(I.x + x - 3, y + 0.75, I.z + LINE_Z - 0.45, I.x + x + 3, y + 1.15, I.z + LINE_Z + 0.45, { ...bag, c: 0xa8936c }); }
  for (const x of [-140, -70, 14, 84, 142]) { const y = ground(I, x, LINE_Z + 4); b.at(I.x + x, y, I.z + LINE_Z + 4, 0, () => flag(b, { h: 6, colors: [BLUE, YELLOW] })); }
  const steel = { c: 0x4a4a52, mat: MAT.METAL, surf: SURF.NORIDE };
  { const q = rng(8802); for (let i = 0; i < 38; i++) { const x = -190 + i * 10 + q.range(-2, 2), z = -318 + q.range(-10, 10), y = ground(I, x, z); if (y < -2.6) continue; b.at(I.x + x, y, I.z + z, q() * 90, () => b.with({ detail: true }, () => { b.tube([[-0.9, 0, -0.5], [0.9, 1.5, 0.5]], 0.13, steel, { seg: 4 }); b.tube([[0.9, 0, -0.5], [-0.9, 1.5, 0.5]], 0.13, steel, { seg: 4 }); b.tube([[0, 0, 1], [0, 1.5, -1]], 0.13, steel, { seg: 4 }); })); } }
  // sunflower fields between the line and the beach, all turned the same way
  { const q = rng(1991); b.with({ detail: true }, () => { for (let i = 0; i < 620; i++) {
    const side = i % 2 ? 1 : -1, x = side * q.range(34, 205), z = q.range(-262, -72), y = ground(I, x, z); if (y < -1) continue;
    const h = q.range(0.9, 1.5), X = I.x + x, Z = I.z + z, head = (r, dz, c) => b.leaf(Array.from({ length: 6 }, (_, k) => [X + Math.cos(k / 6 * TAU) * r, y + h + Math.sin(k / 6 * TAU) * r, Z + dz]), { c, mat: MAT.LEAF, aux: 255 });
    b.leaf([[X - 0.05, y, Z], [X + 0.05, y, Z], [X + 0.03, y + h, Z], [X - 0.03, y + h, Z]], { c: 0x4f7a2a, mat: MAT.LEAF, aux: 255 }); head(0.34, 0.02, 0xffc61a); head(0.13, 0.05, 0x5a3a1c);
  } }); }
  // a radio mast on the west hill
  { const y = ground(I, -285, -40); b.at(I.x - 285, y, I.z - 40, 0, () => { for (const [x, z] of [[2, 2], [-2, 2], [0, -2.4]]) b.tube([[x, 0, z], [0, 26, 0]], 0.14, steel, { seg: 4 }); for (let k = 1; k < 5; k++) b.cyl(0, k * 5, 0, 1.6 - k * 0.28, k * 5 + 0.15, 1.6 - k * 0.28, 8, steel); }); b.glow({ p: [I.x - 285, y + 26.5, I.z - 40], c: 0xff4a40, r: 1.2, day: true, pool: 0 }); }
  b.at(I.x + 11, TOWN_Y, I.z + 148, 200, () => b.sign({ text: 'PORT SUNFLOWER\nNorthreach', w: 6.4, h: 2.2, style: { bg: '#ffd700', fg: '#0b3d91', border: '#0057b7', font: 'block' }, res: 0.5 }));
  // woods round the edges
  let seed = 3100; scatter(b, I, 170, 733, { lo: -2, hi: 46, flat: 1, clear: [landing(I), [0, 90, 200], [-182, 110, 24], [-120, -190, 100], [120, -190, 100], [0, -200, 70], [262, 40, 40], [200, 40, 50]], edge: 26 }, (x, y, z, q) => b.with({ detail: true }, () => pine(b, { h: q.range(6, 12), seed: seed++, c: q() < 0.5 ? 0x2f6a3a : 0x3f7a34 })));
  b.spawn({ id: 'north', name: 'Port Sunflower', p: [I.x, TOWN_Y + 0.1, I.z + 138], yaw: 180, desc: 'A quiet town far to the north. Now and then it is not quiet.', isle: 'north', order: 99 });
  pier(b, I, { to: [I.x, TOWN_Y + 0.1, I.z + 138], yaw: 180, label: 'Ferry gate' });
}
