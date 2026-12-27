// Spudmore: a potato farm on an island far, far away, at the end of the Red Line. Rows and rows of potatoes, a red barn you
// can roll through, a silo, a tractor, a windmill, a scarecrow who has seen it all, and a potato of unreasonable size.
import { MAT, SURF, PAL } from './materials.js';
import { bench, flag, blob } from './props.js';
import { board } from './rail.js';
import { rng, TAU } from '../core/math.js';

/** Metres up that the farm lies. */
export const FARM_Y = 2;
const SKIN = [0xc9975a, 0xb8834a, 0xd3a86c, 0xa8743f], SOIL = 0x7a5030, LEAF = [0x4f7a2a, 0x5f8f34, 0x6da23c];
/** The fields, from the middle of the island: x0, z0, x1, z1. The rows run the long way. */
export const FIELDS = [[-185, -20, -55, 165], [35, 50, 190, 175], [-45, -205, 160, -125]];

/** A potato: a lumpy egg lying on its side. */
function potato(b, x, y, z, s, yaw, c, detail = true) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  b.grid(6, 4, (u, v) => {
    const a = u * TAU, t = v * Math.PI, k = 1 + 0.09 * Math.sin(a * 3 + t * 2 + yaw * 7), lx = Math.sin(t) * Math.cos(a) * s * 1.35 * k, ly = -Math.cos(t) * s * 0.8 * k, lz = Math.sin(t) * Math.sin(a) * s * k;
    const nx = lx / 1.8, ny = ly * 1.5, nz = lz, l = Math.hypot(nx, ny, nz) || 1;
    return [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs, (nx * cs + nz * sn) / l, ny / l, (-nx * sn + nz * cs) / l];
  }, { c, mat: MAT.PLAIN, solid: false, detail }, { closeU: true });
}
/** One plant: a tuft of leaves, now and then in flower. */
function plant(b, x, y, z, r) {
  for (let k = 0; k < 3; k++) { const a = r() * TAU, d = 0.25 + r() * 0.35, h = 0.3 + r() * 0.3; b.leaf([[x, y, z], [x + Math.cos(a) * d - Math.sin(a) * 0.18, y + h, z + Math.sin(a) * d + Math.cos(a) * 0.18], [x + Math.cos(a) * d + Math.sin(a) * 0.18, y + h, z + Math.sin(a) * d - Math.cos(a) * 0.18]], { c: LEAF[k], mat: MAT.LEAF, aux: 60 }); }
  if (r() < 0.22) b.leaf(Array.from({ length: 5 }, (_, i) => [x + Math.cos(i / 5 * TAU) * 0.14, y + 0.62, z + Math.sin(i / 5 * TAU) * 0.14]), { c: r() < 0.5 ? 0xf4f0ff : 0xc7a4f0, mat: MAT.LEAF, aux: 0 });
}
/** Ridged rows with plants on them. */
function field(b, I, [x0, z0, x1, z1], seed) {
  const r = rng(seed), y = FARM_Y, along = x1 - x0 > z1 - z0, A = along ? x0 : z0, B = along ? x1 : z1, C = along ? z0 : x0, D = along ? z1 : x1;
  const P = (s, c, h) => (along ? [I.x + s, y + h, I.z + c] : [I.x + c, y + h, I.z + s]), ridge = { c: SOIL, mat: MAT.PLAIN, surf: SURF.GRASS, solid: false };
  for (let c = C + 2; c < D - 1; c += 5) {
    for (let s = A; s < B - 0.1; s += 20) {
      const e = Math.min(B, s + 20), top = [P(s, c - 0.25, 0.3), P(e, c - 0.25, 0.3), P(e, c + 0.25, 0.3), P(s, c + 0.25, 0.3)];
      b.quad(...(along ? [...top].reverse() : top), ridge);
      for (const k of [-1, 1]) b.leaf([P(s, c + k * 0.95, 0.02), P(e, c + k * 0.95, 0.02), P(e, c + k * 0.25, 0.3), P(s, c + k * 0.25, 0.3)], ridge);
    }
    b.with({ detail: true }, () => { for (let s = A + 1 + r(); s < B - 1; s += 3.6 + r()) { const q = P(s, c, 0.28); plant(b, q[0], q[1], q[2], r); if (r() < 0.035) potato(b, q[0] + (along ? 0 : 1.1), y + 0.14, q[2] + (along ? 1.1 : 0), 0.2, r() * TAU, SKIN[Math.floor(r() * 4)]); } });
  }
}
/** A wheel standing on its edge, its axle along x. */
function wheel(b, x, y, z, R, w) {
  const at = (i, side, k = 1) => [x + side * w / 2, y + Math.sin(i / 14 * TAU) * R * k, z + Math.cos(i / 14 * TAU) * R * k], tyre = { c: 0x2b2830, mat: MAT.PLAIN, solid: false }, hub = { c: 0xf2c230, mat: MAT.PAINT, solid: false };
  for (let i = 0; i < 14; i++) {
    b.leaf([at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)], tyre);
    for (const s of [-1, 1]) { b.leaf([at(i, s), at(i + 1, s), at(i + 1, s, 0.55), at(i, s, 0.55)], tyre); b.leaf([at(i, s, 0.55), at(i + 1, s, 0.55), [x + s * w / 2, y, z]], hub); }
  }
}
function tractor(b) {
  const red = { c: 0xd4402f, mat: MAT.PAINT, surf: SURF.METAL }, dark = { c: 0x2a2f38, mat: MAT.METAL, surf: SURF.METAL };
  b.box(-0.8, 0.9, -1.9, 0.8, 1.9, 1.1, red, { grind: 'xX' }); b.box(-0.55, 0.9, 1.1, 0.55, 1.65, 3, red, { grind: 'xX' }); b.box(-0.45, 0.95, 3, 0.45, 1.55, 3.12, dark);
  for (const x of [-0.85, 0.79]) for (const z of [-1.7, -0.1]) b.box(x, 1.9, z, x + 0.06, 3.3, z + 0.06, dark, { aoBase: 1 });
  b.box(-1, 3.3, -1.85, 1, 3.45, 0.15, { c: 0xf6f1e6, mat: MAT.PAINT, surf: SURF.METAL });
  b.box(-0.35, 1.9, -1.4, 0.35, 2.05, -0.8, dark); b.cyl(0.32, 1.65, 2.2, 0.1, 3.1, 0.1, 6, dark);
  for (const s of [-1, 1]) { wheel(b, s * 1.25, 1.05, -1.1, 1.05, 0.55); wheel(b, s * 0.95, 0.55, 2.4, 0.55, 0.32); }
}
/** A barn with its doors open at both ends, so that you can roll right through. It runs along z. */
function barn(b) {
  const red = { c: 0xb0382c, mat: MAT.WOOD, surf: SURF.NORIDE }, trim = { c: 0xf6f1e6, mat: MAT.PAINT, solid: false }, roof = { c: 0x5b4650, mat: MAT.WOOD, surf: SURF.WOOD };
  const W = 8, L = 11, H = 6;
  b.box(-W, 0, -L, -W + 0.5, H, L, red); b.box(W - 0.5, 0, -L, W, H, L, red);
  for (const e of [-L, L - 0.5]) {
    for (const [x0, x1] of [[-W + 0.5, -3.5], [3.5, W - 0.5]]) b.box(x0, 0, e, x1, H, e + 0.5, red);
    b.box(-3.5, 4.6, e, 3.5, H, e + 0.5, red);
    const z = e < 0 ? e - 0.03 : e + 0.53;
    for (const x of [-3.75, 3.5]) b.box(x, 0, z - 0.02, x + 0.25, 4.6, z + 0.02, trim); b.box(-3.75, 4.6, z - 0.02, 3.75, 4.85, z + 0.02, trim);
    // the gable above, and the little round hay door in it
    b.leaf([[-W, H, z], [W, H, z], [W * 0.62, H + 2.8, z], [0, H + 4.2, z], [-W * 0.62, H + 2.8, z]], { c: red.c, mat: MAT.WOOD });
    b.leaf(Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * TAU) * 1.1, H + 1.7 + Math.sin(i / 10 * TAU) * 1.1, z + (e < 0 ? -0.04 : 0.04)]), { c: 0xf2c230, mat: MAT.PAINT });
  }
  const P = [[-W - 0.6, H - 0.1], [-W * 0.62, H + 2.95], [0, H + 4.4], [W * 0.62, H + 2.95], [W + 0.6, H - 0.1]];
  for (let i = 0; i + 1 < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1]; b.quad([x0, y0, L + 0.6], [x1, y1, L + 0.6], [x1, y1, -L - 0.6], [x0, y0, -L - 0.6], roof); b.leaf([[x0, y0 - 0.02, L + 0.6], [x1, y1 - 0.02, L + 0.6], [x1, y1 - 0.02, -L - 0.6], [x0, y0 - 0.02, -L - 0.6]], { c: 0x7b5a40, mat: MAT.WOOD }); }
  b.box(-W + 0.5, -0.3, -L - 1, W - 0.5, 0.05, L + 1, { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.WOOD }, { faces: 'xXYzZ' });
  // straw bales to ride along, either side inside
  for (const x of [-6.6, 4.8]) for (let z = -7; z < 6; z += 4.4) b.box(x, 0.05, z, x + 1.8, 0.75, z + 3.4, { c: 0xe0bd58, mat: MAT.WOOD, surf: SURF.WOOD }, { grind: 'xX' });
}
function silo(b) {
  b.cyl(0, 0, 0, 5, 18, 5, 18, { c: 0xc9d2d8, mat: MAT.METAL, surf: SURF.NORIDE }, { cap: false });
  for (let y = 3; y < 18; y += 4) b.cyl(0, y, 0, 5.08, y + 0.3, 5.08, 18, { c: 0x8a949c, mat: MAT.METAL, solid: false }, { cap: false });
  b.grid(18, 5, (u, v) => { const a = u * TAU, t = v * Math.PI / 2, n = [Math.cos(t) * Math.cos(a), Math.sin(t), -Math.cos(t) * Math.sin(a)]; return [n[0] * 5.1, 18 + n[1] * 3.2, n[2] * 5.1, ...n]; }, { c: 0xb0382c, mat: MAT.METAL, surf: SURF.METAL }, { closeU: true });
}
function windmill(b) {
  b.cyl(0, 0, 0, 2.6, 13, 1.5, 8, { c: 0xf3dfb8, mat: MAT.BRICK, surf: SURF.NORIDE }, { cap: false });
  b.cyl(0, 13, 0, 1.8, 15.4, 0.15, 8, { c: 0x2bb8b0, mat: MAT.METAL, solid: false }, { cap: false });
  const hy = 12.2, hz = -2.1;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4, ux = Math.cos(a), uy = Math.sin(a), at = (s, w) => [ux * s - uy * w, hy + uy * s + ux * w, hz];
    b.leaf([at(0.4, -0.08), at(7.4, -0.08), at(7.4, 0.08), at(0.4, 0.08)], { c: 0x6d4c33, mat: MAT.WOOD });
    b.leaf([at(2, 0.08), at(7.4, 0.08), at(7.4, 1.5), at(2, 1.1)], { c: 0xf6f1e6, mat: MAT.WOOD });
  }
  blob(b, 0, hy, hz, 0.45, 0x5a3f31, 3, 1);
}
function scarecrow(b) {
  const wood = { c: 0x6d4c33, mat: MAT.WOOD, solid: false };
  b.cyl(0, 0, 0, 0.08, 2.3, 0.07, 6, wood); b.box(-1, 1.55, -0.05, 1, 1.67, 0.05, wood);
  b.box(-0.35, 1.05, -0.16, 0.35, 1.75, 0.16, { c: 0x3fa9ff, mat: MAT.PLAIN, solid: false }); for (const s of [-1, 1]) b.box(s * 0.35, 1.5, -0.11, s * 0.85, 1.72, 0.11, { c: 0x3fa9ff, mat: MAT.PLAIN, solid: false });
  blob(b, 0, 2.05, 0, 0.3, 0xe8c98a, 9, 1); b.cyl(0, 2.24, 0, 0.55, 2.3, 0.55, 10, { c: 0xc9a14a, mat: MAT.WOOD, solid: false }, { base: true }); b.cyl(0, 2.3, 0, 0.3, 2.68, 0.2, 10, { c: 0xc9a14a, mat: MAT.WOOD, solid: false });
}
function farmhouse(b) {
  const wall = { c: 0xf6f1e6, mat: MAT.WOOD, surf: SURF.NORIDE }, roof = { c: 0x3f6b62, mat: MAT.WOOD, surf: SURF.WOOD };
  b.box(-7, 0, -5, 7, 4.6, 5, wall);
  for (const s of [1, -1]) b.quad(...(s > 0 ? [[-7.7, 4.4, 5.9], [7.7, 4.4, 5.9], [7.7, 8, 0], [-7.7, 8, 0]] : [[7.7, 4.4, -5.9], [-7.7, 4.4, -5.9], [-7.7, 8, 0], [7.7, 8, 0]]), roof);
  for (const s of [-7, 7]) b.leaf([[s, 4.6, -5], [s, 4.6, 5], [s, 7.8, 0]], { c: wall.c, mat: MAT.WOOD });
  for (const [x, c, h] of [[0, 0xb0382c, 2.5], [-4, 0x35606e, 2.8], [4, 0x35606e, 2.8]]) b.leaf([[x - 0.9, x ? 1.3 : 0, 5.04], [x + 0.9, x ? 1.3 : 0, 5.04], [x + 0.9, h, 5.04], [x - 0.9, h, 5.04]], { c, mat: MAT.PLAIN });
  b.box(3.2, 6, -2.2, 4.4, 9, -1, { c: 0x9c5140, mat: MAT.BRICK, solid: false });
  b.box(-7.4, 0, 5, 7.4, 0.35, 7.6, { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.WOOD }, { grind: 'xXZ' });
  b.at(-4.6, 0.35, 6.9, 90, () => bench(b, { len: 2.4 }));
}

/** kit: what world/isles.js lends for the purpose. */
export function spudFarm(b, I, { terrain, ground, pier, scatter, landing }) {
  terrain(b, I);
  const y = FARM_Y, at = (x, z, yaw, fn) => b.at(I.x + x, y, I.z + z, yaw, fn), road = { c: PAL.asphalt, mat: MAT.ASPHALT, surf: SURF.ASPHALT };
  const lane = (x0, z0, x1, z1) => b.box(I.x + x0, y - 0.4, I.z + z0, I.x + x1, y + 0.06, I.z + z1, road);
  // the lanes: in from the station, round past the barn and the house
  lane(-190, -116, -20, -108); lane(-28, -108, -20, 32); lane(-20, 24, 110, 32); lane(102, -96, 110, 24); lane(-20, -104, 102, -96);
  FIELDS.forEach((f, i) => field(b, I, f, 5100 + i));
  // fences round the fields, good for grinding
  for (const [x0, z0, x1, z1] of FIELDS) for (const [p, q] of [[[x0 - 3, z0 - 3], [x1 + 3, z0 - 3]], [[x1 + 3, z1 + 3], [x0 - 3, z1 + 3]]]) b.rail([[I.x + p[0], y + 0.75, I.z + p[1]], [I.x + q[0], y + 0.75, I.z + q[1]]], { r: 0.07, c: 0x8a6a48, posts: 4, ground: y });
  at(-92, -76, 25, () => {                                   // the potato of unreasonable size
    b.box(-6, 0, -4.6, 6, 0.9, 4.6, { c: PAL.concrete, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { grind: 'xXzZ' });
    potato(b, 0, 4.9, 0, 5, 0, 0xc9975a, false);
    for (const [x, ly, z] of [[2.6, 5.8, 4.2], [-3.4, 4.4, 3.9], [0.4, 3.4, 4.5], [-1, 7.6, -3.4], [3.8, 4, -3.6]]) blob(b, x, ly, z, 0.38, 0x7d5140, Math.round(x * 7 + 40), 0.6);
    flag(b, { h: 13, w: 2.6, colors: [0xf2ac2e, 0xf6f1e6, 0x7a5030] });
  });
  at(52, -48, 0, () => barn(b));
  for (const s of [-1, 1]) at(52 + s * 8, -48, s * 90, () => b.quarter({ w: 16, R: 2.6, h: 1.9, deck: 0, style: { c: PAL.woodPly, mat: MAT.PAINT, surf: SURF.PAINT }, sideStyle: { c: 0xb0382c, mat: MAT.PLAIN } }));
  at(82, -76, 0, () => silo(b));
  at(-58, -138 + 60, 0, () => farmhouse(b));
  at(8, 6, 120, () => tractor(b));
  at(-44, 74, 200, () => windmill(b));
  at(-118, 70, -30, () => scarecrow(b)); at(112, 112, 140, () => scarecrow(b));
  // the harvest, waiting to go somewhere
  { const r = rng(77);
    for (const [px, pz, R, n] of [[74, -20, 4.2, 90], [-4, -84, 2.6, 36], [18, 46, 2.2, 28]]) for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, h = (1 - d / R) * R * 0.55; potato(b, I.x + px + Math.cos(a) * d, y + 0.2 + h * r(), I.z + pz + Math.sin(a) * d, 0.28 + r() * 0.16, r() * TAU, SKIN[i % 4], false); }
    for (let i = 0; i < 12; i++) at(62 + (i % 4) * 1.3, -12 + Math.floor(i / 4) * 1.4, r() * 40, () => { blob(b, 0, 0.45, 0, 0.55, 0xc7b48a, i + 20, 0.85); b.cyl(0, 0.82, 0, 0.18, 1.05, 0.26, 6, { c: 0xc7b48a, mat: MAT.PLAIN, solid: false }); });
  }
  // somewhere to skate: a half pipe the colour of a crisp, kickers over the lane, long irrigation pipes to grind
  at(66, 4, 0, () => b.half({ w: 18, R: 3.2, h: 2.6, flat: 8, style: { c: 0xf2c45a, mat: MAT.PAINT, surf: SURF.PAINT }, sideStyle: { c: 0x7a5030, mat: MAT.PLAIN } }));
  for (const [x, z, yaw] of [[-110, -112, 90], [-64, -112, 270], [-24, -40, 0], [46, 28, 90]]) b.at(I.x + x, y + 0.06, I.z + z, yaw, () => b.kicker({ w: 3.6, h: 0.9, style: { c: PAL.woodPly, mat: MAT.PAINT, surf: SURF.PAINT } }));
  for (const [x0, z0, x1, z1] of [[-190, -30, -55, -30], [30, 40, 190, 40], [-48, -118, 160, -118]]) b.rail([[I.x + x0, y + 0.55, I.z + z0], [I.x + x1, y + 0.55, I.z + z1]], { r: 0.16, c: 0x9fb0bc, posts: 6, ground: y });
  // the way in
  at(-166, -100, 0, () => { b.at(0, 0, 0, -55, () => { for (const x of [-4, 4]) b.cyl(x, 0, 0, 0.18, 4.6, 0.18, 8, { c: 0x6d4c33, mat: MAT.WOOD }); b.at(0, 3, 0, () => board(b, 'SPUDMORE', 0.16, 0x7a5030)); }); });
  // windbreaks round the edge
  scatter(b, I, 70, 4411, { lo: -2, hi: 30, flat: 1, edge: 24, clear: [landing(I), [-228, -162, 46], [0, 0, 222]] }, (x, yy, z, r) => {
    const h = 5 + r() * 4; b.cyl(0, 0, 0, 0.24, h * 0.35, 0.18, 5, { c: 0x6d4c33, mat: MAT.WOOD, solid: false });
    for (let k = 0; k < 3; k++) blob(b, 0, h * (0.45 + k * 0.22), 0, h * (0.2 - k * 0.04), [0x3f6b32, 0x4f7a2a, 0x5f8f34][k], k + Math.round(x), 1.1);
  });
  b.spawn({ id: 'spud', name: 'Spudmore', p: [I.x - 150, y + 0.15, I.z - 112], yaw: 90, desc: 'A potato farm, far, far away. The Red Line stops here.', isle: 'spud', order: 100 });
  pier(b, I, { to: [I.x - 150, y + 0.15, I.z - 112], yaw: 90, label: 'Farm gate' });
}
