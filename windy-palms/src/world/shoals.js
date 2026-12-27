// What stands in the water along the Long Walk. Every stretch grows its own, and has a gate with a very large something on
// top and a shack with a barrel of poles. Built a stretch at a time along with the planks (world/boardwalk.js).
import { MAT, SURF } from './materials.js';
import { WALK, CRATER } from './farsea.js';
import { REACHES, reachMiles, reachOf, gateX, stall } from './reaches.js';
import { rng, TAU } from '../core/math.js';
import { ink, inkWidth } from '../life/letters.js';

const BED = -96, SLOT = 80, DEEP = 0x17343f, DIM = 0x3f5a58;          // what the foot of things fades to
const ROCKY = { mat: MAT.ROCK, surf: SURF.ROCK }, SANDY = { mat: MAT.SAND, surf: SURF.SAND }, WOODY = { mat: MAT.WOOD, surf: SURF.WOOD }, PAINT = { mat: MAT.PAINT }, DRESS = { mat: MAT.PAINT, solid: false };
const dim = (c, k = 0.82) => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | (((c & 255) * k) | 0);

// ------------------------------------------------------------------------------------------------ shapes
/** A lumpy solid round (x, z): rings [[y, radius, colour?], ...] from the bottom up, a colour going for the band above
 * its ring. Mounds, rocks, bars and floes are all one. */
function lump(b, x, z, rings, style, q, { n = 11, under, top } = {}) {
  const jag = Array.from({ length: n }, () => 0.8 + q() * 0.4), at = ([y, r], j) => [x + Math.cos(-j / n * TAU) * r * jag[j % n], y, z + Math.sin(-j / n * TAU) * r * jag[j % n]];
  for (let k = 0; k + 1 < rings.length; k++) { const c = rings[k][2] ?? (k === 0 ? under : undefined), s = c !== undefined ? { ...style, c } : style; for (let j = 0; j < n; j++) b.poly([at(rings[k], j), at(rings[k], j + 1), at(rings[k + 1], j + 1), at(rings[k + 1], j)], s); }
  const last = rings[rings.length - 1]; b.deck(Array.from({ length: n }, (_, j) => { const p = at(last, j); return [p[0], p[2]]; }), [], last[0], top ? { ...style, ...top } : style);
}
/** A round body: radius r across, ry up and down. */
const ball = (b, x, y, z, r, style, ry = r, seg = 8) => b.at(x, y, z, 0, () => b.revolve([[0.001, -ry], [r * 0.72, -ry * 0.7], [r, 0], [r * 0.72, ry * 0.7], [0.001, ry]], seg, style, { side: 'out' }));
/** A fish-shaped body along local x: sections [[x, half height, half width], ...]. */
function loft(b, rings, style, belly, n = 10) {
  const at = ([x, ry, rz], j) => [x, ry * Math.sin(j / n * TAU), rz * Math.cos(j / n * TAU)];
  for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < n; j++) b.poly([at(rings[k], j), at(rings[k + 1], j), at(rings[k + 1], j + 1), at(rings[k], j + 1)], j >= n / 2 && belly !== undefined ? { ...style, c: belly } : style);
}
function starfish(b, x, y, z, r, c, turn) {
  const at = (i) => { const a = turn - i / 10 * TAU, d = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * d, y + 0.01, z + Math.sin(a) * d]; };
  for (let i = 0; i < 10; i++) b.poly([[x, y + 0.11, z], at(i), at(i + 1)], { ...DRESS, c });
}
/** Two ridged shells, open, and sometimes what was inside. */
function clamShell(b, x, y, z, s, yaw, pearl = false, outer = 0xead9b8, inner = 0xf0a8bb) {
  b.at(x, y, z, yaw, () => {
    const n = 8;
    for (const tilt of [0.05, 1.05]) for (let i = 0; i < n; i++) {
      const at = (k) => { const a = Math.PI * (k / n - 0.5) * 1.4, r = s * (0.9 + (k % 2) * 0.13); return [Math.sin(a) * r, Math.sin(tilt) * Math.cos(a) * r + (k % 2) * 0.1 * s + 0.08 * s, Math.cos(a) * r * Math.cos(tilt) - s * 0.5]; };
      b.leaf([[0, 0.05 * s, -s * 0.5], at(i), at(i + 1)], { ...DRESS, c: i % 2 ? outer : dim(outer, 0.86) });
    }
    ball(b, 0, 0.1 * s, -s * 0.08, s * 0.46, { ...DRESS, c: inner }, s * 0.07);
    if (pearl) ball(b, 0, 0.34 * s, 0, s * 0.24, { c: 0xfdfbff, mat: MAT.GLOW, aux: 170, solid: false });
  });
}
function urchin(b, x, y, z, r) {
  ball(b, x, y, z, r * 0.55, { ...DRESS, c: 0x5e2a8e });
  for (let i = 0; i < 26; i++) {
    const v = 1 - 2 * (i + 0.5) / 26, s = Math.sqrt(1 - v * v), a = i * 2.39996, d = [Math.cos(a) * s, v, Math.sin(a) * s], l = Math.hypot(d[2], d[0]) || 1, w = r * 0.085, o = [d[2] / l * w, -d[0] / l * w], m = [x + d[0] * r * 0.45, y + d[1] * r * 0.45, z + d[2] * r * 0.45];
    b.leaf([[m[0] + o[0], m[1], m[2] + o[1]], [x + d[0] * r, y + d[1] * r, z + d[2] * r], [m[0] - o[0], m[1], m[2] - o[1]]], { ...DRESS, c: i % 3 ? 0x8a48c8 : 0xb070e8 });
  }
}
function buoy(b, x, z, c) {
  b.cyl(x, -6.4, z, 0.38, -5.75, 0.38, 8, { ...DRESS, c }); b.cyl(x, -5.75, z, 0.38, -5.3, 0.2, 8, { ...DRESS, c: 0xf6f1e6 }); b.cyl(x, -5.3, z, 0.045, -4.2, 0.045, 5, { ...DRESS, c: 0x3a3440, detail: false });
  b.leaf([[x, -4.2, z], [x + 0.6, -4.38, z], [x, -4.58, z]], { ...DRESS, c });
}
/** Lobster pots, stacked. */
function pots(b, x, y, z, n = 4) {
  for (const [dx, dy, dz] of [[-0.62, 0, 0], [0.62, 0, 0], [0, 0.5, 0], [0, 0, 0.85]].slice(0, n)) {
    const X = x + dx, Y = y + dy, Z = z + dz; b.box(X - 0.55, Y, Z - 0.36, X + 0.55, Y + 0.48, Z + 0.36, { ...WOODY, c: 0xc0935e });
    for (let k = -2; k <= 2; k++) b.box(X + k * 0.22 - 0.03, Y, Z - 0.38, X + k * 0.22 + 0.03, Y + 0.5, Z + 0.38, { ...WOODY, c: 0x6a4a30, solid: false, detail: true });
  }
}
/** A steel crab cage. */
function cage(b, x, y, z) {
  const s = { c: 0x8c949c, mat: MAT.METAL, solid: false };
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) b.box(x + dx - 0.05, y, z + dz - 0.05, x + dx + 0.05, y + 0.82, z + dz + 0.05, s);
  for (const h of [0, 0.75]) { for (const dz of [-0.7, 0.65]) b.box(x - 0.75, y + h, z + dz, x + 0.75, y + h + 0.07, z + dz + 0.07, s); for (const dx of [-0.7, 0.65]) b.box(x + dx, y + h, z - 0.75, x + dx + 0.07, y + h + 0.07, z + 0.75, s); }
  b.box(x - 0.7, y + 0.12, z - 0.03, x + 0.7, y + 0.7, z + 0.03, { ...s, c: 0xe8703a });
}
/** A hull along local x, from y0 to y1. */
function hull(b, len, wide, y0, y1, c) {
  const L = len / 2, W = wide / 2;
  b.prism([[-L, -W], [L * 0.5, -W], [L, 0], [L * 0.5, W], [-L, W]], y0, y1, { ...PAINT, c }, { top: { c: 0xd9c194, mat: MAT.WOOD, surf: SURF.WOOD } });
  b.box(-L - 0.05, y1 - 0.22, -W - 0.06, L * 0.5, y1 - 0.06, -W, { ...DRESS, c: 0xf6f1e6 }); b.box(-L - 0.05, y1 - 0.22, W, L * 0.5, y1 - 0.06, W + 0.06, { ...DRESS, c: 0xf6f1e6 });
}
function otter(b, x, z, yaw) {
  b.at(x, -5.86, z, yaw, () => {
    const fur = { ...DRESS, c: 0x6f4c32 }, face = { ...DRESS, c: 0xd2b896 }, ink2 = { ...DRESS, c: 0x1c161a };
    b.tube([[-0.75, 0, 0], [0, 0.07, 0], [0.62, 0.05, 0]], 0.34, fur, { seg: 8 }); ball(b, 0.9, 0.2, 0, 0.3, fur); ball(b, 1.1, 0.2, 0, 0.16, face, 0.14); ball(b, 1.25, 0.24, 0, 0.05, ink2);
    for (const s of [-1, 1]) { ball(b, 0.95, 0.44, s * 0.18, 0.07, fur); ball(b, 1.1, 0.33, s * 0.11, 0.035, ink2); ball(b, 0.33, 0.38, s * 0.14, 0.1, fur); ball(b, -0.85, 0.08, s * 0.15, 0.12, fur, 0.07); }
    ball(b, 0.36, 0.45, 0, 0.13, { ...DRESS, c: 0xf2d9c0 }, 0.06);                       // supper, on its chest
    b.tube([[-0.7, 0, 0], [-1.35, -0.04, 0.12]], 0.1, fur, { seg: 5 });
  });
}
function seal(b, x, y, z, yaw) {
  b.at(x, y, z, yaw, () => {
    const c = { ...DRESS, c: 0x8d939c }, ink2 = { ...DRESS, c: 0x1c161a };
    b.tube([[-1.05, 0.22, 0], [-0.4, 0.4, 0], [0.45, 0.44, 0], [0.82, 0.8, 0]], 0.38, c, { seg: 8 }); ball(b, 0.98, 1, 0, 0.33, c); ball(b, 1.26, 0.93, 0, 0.15, { ...DRESS, c: 0xc6cad2 }); ball(b, 1.4, 0.96, 0, 0.05, ink2);
    for (const s of [-1, 1]) { ball(b, 1.18, 1.13, s * 0.17, 0.045, ink2); b.leaf([[0.3, 0.25, s * 0.3], [0.7, 0.02, s * 0.75], [0.15, 0.04, s * 0.55]], c); b.leaf([[-1, 0.2, 0], [-1.6, 0.05, s * 0.45], [-1.45, 0.08, s * 0.08]], c); }
  });
}

// ------------------------------------------------------------------------------------------------ the very large somethings
function bigLobster(b, x, y, z, k, yaw) {
  b.at(x, y, z, yaw, () => {
    const red = { ...DRESS, c: 0xd9382c }, dark = { ...DRESS, c: 0xa82820 }, ink2 = { ...DRESS, c: 0x1c161a };
    for (const [dz, r] of [[0.42, 0.36], [0, 0.3], [-0.36, 0.25], [-0.68, 0.21]]) ball(b, 0, 0.42 * k, dz * k, r * k, dz < 0 && dz > -0.5 ? dark : red, r * 0.8 * k);
    b.leaf([[0, 0.42 * k, -0.82 * k], [0.45 * k, 0.4 * k, -1.3 * k], [0, 0.46 * k, -1.18 * k], [-0.45 * k, 0.4 * k, -1.3 * k]], red);
    for (const e of [-1, 1]) {
      b.tube([[e * 0.25 * k, 0.42 * k, 0.55 * k], [e * 0.72 * k, 0.6 * k, 0.9 * k]], 0.09 * k, dark); ball(b, e * 0.8 * k, 0.66 * k, 1.25 * k, 0.24 * k, red, 0.17 * k); b.tube([[e * 0.66 * k, 0.66 * k, 1.3 * k], [e * 0.5 * k, 0.72 * k, 1.66 * k]], 0.07 * k, red);
      for (let i = 0; i < 4; i++) b.tube([[e * 0.24 * k, 0.34 * k, (0.3 - i * 0.26) * k], [e * 0.68 * k, 0.45 * k, (0.34 - i * 0.28) * k], [e * 0.8 * k, 0, (0.4 - i * 0.3) * k]], 0.045 * k, dark, { seg: 5 });
      b.tube([[e * 0.1 * k, 0.6 * k, 0.7 * k], [e * 0.7 * k, 1.35 * k, 0.35 * k], [e * 0.95 * k, 1.2 * k, -0.6 * k]], 0.022 * k, red, { seg: 4 }); ball(b, e * 0.16 * k, 0.68 * k, 0.7 * k, 0.07 * k, ink2);
    }
  });
}
function bigCrab(b, x, y, z, k, yaw, c = 0xc8332a) {
  b.at(x, y, z, yaw, () => {
    const body = { ...DRESS, c }, ink2 = { ...DRESS, c: 0x1c161a };
    ball(b, 0, 0.62 * k, 0, 0.72 * k, body, 0.34 * k, 10);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.cyl(Math.cos(a) * 0.4 * k, 0.86 * k, Math.sin(a) * 0.4 * k, 0.06 * k, 1.04 * k, 0.005, 5, body, { cap: false }); }
    for (const e of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const a = (i - 1.6) * 0.45, cs = Math.cos(a), sn = Math.sin(a); b.tube([[e * 0.55 * k * cs, 0.55 * k, sn * 0.55 * k], [e * 1.3 * k * cs, 1.05 * k, sn * 1.3 * k], [e * 1.75 * k * cs, 0.02, sn * 1.75 * k]], 0.075 * k, body, { seg: 5 }); }
      b.tube([[e * 0.36 * k, 0.55 * k, 0.55 * k], [e * 0.82 * k, 0.72 * k, 1.02 * k]], 0.11 * k, body); ball(b, e * 0.88 * k, 0.76 * k, 1.28 * k, 0.28 * k, body, 0.18 * k);
      b.tube([[e * 0.16 * k, 0.82 * k, 0.58 * k], [e * 0.2 * k, 1.12 * k, 0.72 * k]], 0.035 * k, body); ball(b, e * 0.2 * k, 1.16 * k, 0.74 * k, 0.075 * k, ink2);
    }
  });
}
function bigShrimp(b, x, y, z, k, yaw) {
  b.at(x, y, z, yaw, () => {
    const pink = { ...DRESS, c: 0xff8d74 }, pale = { ...DRESS, c: 0xffc0ac }, ink2 = { ...DRESS, c: 0x1c161a }, P = [[0.52, 0.66, 0.24], [0.26, 0.84, 0.26], [-0.06, 0.86, 0.23], [-0.34, 0.72, 0.19], [-0.52, 0.48, 0.15], [-0.56, 0.24, 0.11]];
    P.forEach(([dz, dy, r], i) => ball(b, 0, dy * k, dz * k, r * k, i % 2 ? pale : pink));
    b.leaf([[0, 0.18 * k, -0.55 * k], [0.3 * k, -0.02, -0.34 * k], [0, 0.08 * k, -0.4 * k], [-0.3 * k, -0.02, -0.34 * k]], pink);
    for (const e of [-1, 1]) {
      b.tube([[e * 0.08 * k, 0.78 * k, 0.68 * k], [e * 0.4 * k, 1.35 * k, 1.05 * k], [e * 0.7 * k, 1.25 * k, -0.2 * k]], 0.016 * k, pale, { seg: 4 }); ball(b, e * 0.15 * k, 0.76 * k, 0.68 * k, 0.065 * k, ink2);
      for (let i = 0; i < 4; i++) b.tube([[e * 0.1 * k, 0.6 * k, (0.35 - i * 0.2) * k], [e * 0.24 * k, 0.24 * k, (0.46 - i * 0.2) * k]], 0.022 * k, pale, { seg: 4 });
    }
  });
}
function bigTuna(b, x, y, z, k, yaw) {
  b.at(x, y, z, yaw, () => {
    const blue = { ...DRESS, c: 0x23437c }, fin = { ...DRESS, c: 0x1a2748 }, P = [[-1.75, 0.07, 0.04], [-1.2, 0.24, 0.14], [-0.3, 0.56, 0.34], [0.6, 0.58, 0.36], [1.35, 0.36, 0.25], [1.85, 0.04, 0.03]];
    loft(b, P.map((r) => r.map((v) => v * k)), blue, 0xd6dfe8);
    b.leaf([[-1.7 * k, 0, 0], [-2.35 * k, 0.72 * k, 0], [-2.02 * k, 0, 0], [-2.35 * k, -0.72 * k, 0]], fin); b.leaf([[0.35 * k, 0.54 * k, 0], [-0.25 * k, 1.05 * k, 0], [-0.3 * k, 0.55 * k, 0]], fin); b.leaf([[-0.2 * k, -0.52 * k, 0], [-0.7 * k, -0.92 * k, 0], [-0.62 * k, -0.45 * k, 0]], fin);
    for (const e of [-1, 1]) { b.leaf([[0.45 * k, -0.1 * k, e * 0.36 * k], [-0.2 * k, -0.42 * k, e * 0.62 * k], [0.05 * k, -0.08 * k, e * 0.36 * k]], fin); ball(b, 1.32 * k, 0.1 * k, e * 0.24 * k, 0.09 * k, { ...DRESS, c: 0xfff4e2 }); ball(b, 1.34 * k, 0.1 * k, e * 0.31 * k, 0.045 * k, fin); }
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const at = -0.7 - i * 0.24, h = (0.34 - i * 0.06) * e; b.leaf([[at * k, h * k, 0], [(at - 0.12) * k, (h + 0.17 * e) * k, 0], [(at - 0.12) * k, (h - 0.02 * e) * k, 0]], { ...DRESS, c: 0xffd23f }); }
  });
}
function bigOyster(b, x, y, z, k, yaw) {
  b.at(x, y, z, yaw, () => {
    const q = rng(8), shell = { ...DRESS, c: 0x9d998e }, inside = { ...DRESS, c: 0xe9e4f0 };
    lump(b, 0, 0, [[0, 0.55 * k], [0.24 * k, 1.05 * k], [0.36 * k, 1.0 * k]], shell, q, { n: 9, top: { c: 0xe9e4f0 } });
    b.tilt(-52, 0, () => b.at(0, 0.45 * k, -0.45 * k, 0, () => lump(b, 0, -0.1 * k, [[-0.14 * k, 0.95 * k], [0, 0.98 * k], [0.16 * k, 0.4 * k]], shell, q, { n: 9 })));
    ball(b, 0, 0.62 * k, 0.15 * k, 0.3 * k, { c: 0xfdfbff, mat: MAT.GLOW, aux: 170, solid: false }); ball(b, 0, 0.4 * k, 0.15 * k, 0.55 * k, inside, 0.06 * k);
  });
}
/** What stands on top of each stretch's gate, and, smaller, on its shack. k: size. They face the town. */
const MARKS = {
  clams: (b, x, y, z, k = 1) => clamShell(b, x, y, z, 1.8 * k, 90, true),
  oysters: (b, x, y, z, k = 1) => bigOyster(b, x, y, z, 1.25 * k, 90),
  lobster: (b, x, y, z, k = 1) => bigLobster(b, x, y, z, 1.5 * k, 90),
  urchins: (b, x, y, z, k = 1) => urchin(b, x, y + 1.35 * k, z, 1.5 * k),
  shrimp: (b, x, y, z, k = 1) => bigShrimp(b, x, y, z, 1.9 * k, 0),
  tuna: (b, x, y, z, k = 1) => bigTuna(b, x, y + 1 * k, z, 1.15 * k, -90),
  crab: (b, x, y, z, k = 1) => bigCrab(b, x, y, z, 1.25 * k, 90),
};
const BOARD = { clams: 0x9a6a3a, oysters: 0x3f5a4a, lobster: 0xb03024, urchins: 0x5a3a8a, shrimp: 0xc84a70, tuna: 0x1f4fa0, crab: 0x2c5a78 };

function gate(b, R, x) {
  const y = WALK.y, z = WALK.z, w = WALK.half, ink3 = { ...PAINT, c: 0x2a2730 };
  const name = R.name.toUpperCase(), px = Math.min(0.13, 8 / inkWidth(name)), wide = inkWidth(name) * px + 0.6, tall = 7 * px + 0.48, up = 5.5;      // taller than the mile gates
  for (const side of [-1, 1]) b.cyl(x, y, z + side * (w - 0.15), 0.2, y + up + 0.1, 0.2, 10, ink3);
  b.box(x - 0.14, y + up - 0.25, z - w, x + 0.14, y + up, z + w, { ...ink3, solid: false });
  b.box(x - 0.06, y + up, z - wide / 2, x + 0.06, y + up + tall, z + wide / 2, { ...PAINT, c: BOARD[R.id], solid: false });
  for (const side of [1, -1]) ink(name, (u0, u1, v0, v1) => {       // lettered on both faces, reading the right way from each
    const z0 = z + side * (inkWidth(name) / 2 - u0) * px, z1 = z + side * (inkWidth(name) / 2 - u1) * px, top = y + up + tall - 0.24 - v0 * px, face = x + side * 0.072;
    b.box(face - 0.008, top - (v1 - v0) * px, Math.min(z0, z1), face + 0.008, top, Math.max(z0, z1), { ...PAINT, c: 0xfff4e2, solid: false }, { faces: side > 0 ? 'X' : 'x' });
  });
  MARKS[R.id](b, x, y + up + tall, z);
}
/** A deck off the north side: a counter under a striped awning, somewhere to sit, and room for the barrel of poles. */
function shack(b, R, x, z) {
  const y = WALK.y, c = BOARD[R.id], z0 = z - 3.5, z1 = z + 3.5;
  b.box(x - 5, y - 0.3, z0, x + 5, y, z1, { ...WOODY, c: 0xc08a55 });
  for (const dx of [-4.5, 4.5]) for (const dz of [0.5, 6]) b.cyl(x + dx, y - 16, z0 + dz, 0.24, y - 0.3, 0.22, 6, { c: 0x5a3f31, mat: MAT.WOOD, solid: false }, { cap: false });
  b.box(x - 3.4, y, z0 + 0.5, x + 1, y + 1.05, z0 + 1.2, { ...PAINT, c }, { top: { c: 0xf6ecd6 } });
  for (const dx of [-3.7, 1.3]) for (const dz of [0.3, 2.3]) b.cyl(x + dx, y, z0 + dz, 0.07, y + (dz > 1 ? 2.65 : 3.2), 0.07, 6, { ...PAINT, c: 0x3a3440 });
  for (let i = 0; i < 10; i++) { const a = x - 3.95 + i * 0.55; b.leaf([[a, y + 2.62, z0 + 2.7], [a + 0.55, y + 2.62, z0 + 2.7], [a + 0.55, y + 3.3, z0], [a, y + 3.3, z0]], { ...DRESS, c: i % 2 ? 0xfff4e2 : c }); }
  MARKS[R.id](b, x - 1.2, y + 3.15, z0 + 0.9, 0.5);
  b.at(x + 3.4, y, z0 + 0.9, 90, () => b.ledge({ w: 0.6, h: 0.45, len: 2.4, style: { ...PAINT, c } }));
  b.cyl(x - 4.7, y, z1 - 0.5, 0.08, y + 3, 0.06, 6, { c: 0x5f6b72, mat: MAT.METAL }); b.box(x - 4.92, y + 3, z1 - 0.72, x - 4.48, y + 3.38, z1 - 0.28, { c: 0xffdf9a, mat: MAT.GLOW, solid: false });
}

// ------------------------------------------------------------------------------------------------ what stands in the water
/** reach: how far from its middle it spreads. deep: it stands on the sea bed. draw(b, x, z, q). */
const THINGS = {
  bar: { reach: 11, deep: true, draw(b, x, z, q) {
    const r = 5 + q() * 3.6; lump(b, x, z, [[BED, r * 0.3, DEEP], [-22, r * 0.34, DIM], [-10, r * 1.2], [-5.95, r], [-5.45, r * 0.55]], { ...SANDY, c: 0xecd59c }, q, { n: 13 });
    for (let i = 0; i < 4; i++) clamShell(b, x + (q() - 0.5) * r, -5.46, z + (q() - 0.5) * r, 0.3 + q() * 0.3, q() * 360);
    starfish(b, x + (q() - 0.5) * r, -5.45, z + (q() - 0.5) * r, 0.5, 0xff8a4a, q() * TAU);
    if (q() < 0.45) { const bx = x + (q() - 0.5) * r, bz = z + (q() - 0.5) * r; b.cyl(bx, -5.45, bz, 0.26, -4.95, 0.34, 9, { ...PAINT, c: 0x2bb8b0 }); b.cyl(bx + 0.7, -5.45, bz + 0.2, 0.04, -4.2, 0.04, 5, { ...WOODY, c: 0x8a6242 }); }
  } },
  clambed: { reach: 9, deep: true, draw(b, x, z, q) {
    const r = 4.5 + q() * 2.4; lump(b, x, z, [[BED, r * 0.3, DEEP], [-22, r * 0.34, DIM], [-10, r * 1.2], [-6.1, r * 1.05], [-5.75, r * 0.8]], { ...SANDY, c: 0xdcc088 }, q, { n: 12 });
    clamShell(b, x, -5.75, z, 1.5 + q() * 0.9, q() * 360, q() < 0.55);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + q(), d = r * (0.45 + q() * 0.35); clamShell(b, x + Math.cos(a) * d, -5.76, z + Math.sin(a) * d, 0.45 + q() * 0.5, q() * 360); }
  } },
  buoys: { reach: 9, draw(b, x, z, q) { for (let i = 0; i < 5; i++) buoy(b, x + (q() - 0.5) * 16, z + (q() - 0.5) * 10, [0xff5a36, 0xffd23f, 0x25c0b7, 0xff4f8b, 0x6fe04a][i]); } },
  reef: { reach: 12, deep: true, draw(b, x, z, q) {
    lump(b, x, z, [[BED, 3.4, DEEP], [-20, 3.8, DIM], [-10, 7.4], [-6.55, 6]], { ...ROCKY, c: 0x8f8a7c }, q, { n: 11 });
    const len = 11 + q() * 7;
    for (let i = 0; i < 11; i++) {
      const rx = x + (i / 10 - 0.5) * len, rz = z + (q() - 0.5) * 4, r = 0.7 + q() * 1.1, top = -5.65 + q() * 0.9;
      lump(b, rx, rz, [[-7, r * 1.35], [-6.05, r * 0.85], [top, r * 0.3]], { ...ROCKY, c: q() < 0.5 ? 0xc4bdac : 0x99937f }, q, { n: 7 });
      for (let k = 0; k < 3; k++) { const a = q() * TAU, ox = Math.cos(a) * r * 0.5, oz = Math.sin(a) * r * 0.5; b.leaf([[rx + ox - 0.22, top - 0.2, rz + oz], [rx + ox + 0.22, top - 0.15, rz + oz + 0.1], [rx + ox + Math.cos(a) * 0.2, top + 0.45, rz + oz + Math.sin(a) * 0.2]], { ...DRESS, c: k % 2 ? 0xd9d3c4 : 0xa9a490, detail: true }); }
    }
  } },
  rack: { reach: 9, draw(b, x, z, q) {
    for (let i = 0; i < 5; i++) for (const dz of [-1.4, 1.4]) b.cyl(x - 8 + i * 4, -13, z + dz, 0.13, -4.85, 0.11, 6, { ...WOODY, c: 0x6a4a36 });
    for (const dz of [-1.4, 1.4]) b.box(x - 8.2, -5.02, z + dz - 0.09, x + 8.2, -4.84, z + dz + 0.09, { ...WOODY, c: 0x9a7250 });
    for (let i = 0; i < 9; i++) {
      const X = x - 7 + i * 1.75, Z = z + (i % 2 ? 0.55 : -0.55), low = -6.1 - q() * 0.2;
      b.box(X - 0.5, low, Z - 0.34, X + 0.5, low + 0.46, Z + 0.34, { c: 0x2f3a42, mat: MAT.METAL, solid: false }); b.tube([[X, low + 0.46, Z], [X, -4.9, z + (i % 2 ? 1.4 : -1.4)]], 0.022, { ...DRESS, c: 0x26222e });
      for (let k = 0; k < 3; k++) ball(b, X - 0.26 + k * 0.26, low + 0.5, Z + (q() - 0.5) * 0.3, 0.13, { ...DRESS, c: 0xb9b3a2 }, 0.07, 6);
    }
  } },
  rocks: { reach: 13, deep: true, draw(b, x, z, q) {
    const top = -4.7 + q() * 2.2, r = 4 + q() * 2.4;
    lump(b, x, z, [[BED, r * 0.55, DEEP], [-22, r * 0.62, DIM], [-9, r * 1.2], [top, r * 0.64]], { ...ROCKY, c: 0x9d9994 }, q, { n: 10, top: { c: 0xb2aea6 } });
    for (let i = 0; i < 2; i++) { const a = q() * TAU, d = r * (0.95 + q() * 0.45), rr = r * (0.28 + q() * 0.2); lump(b, x + Math.cos(a) * d, z + Math.sin(a) * d, [[-22, rr * 1.7], [-7, rr * 1.2], [-5.3 + q(), rr * 0.5]], { ...ROCKY, c: 0x86827c }, q, { n: 8 }); }
    starfish(b, x + r * 0.2, top, z - r * 0.18, 0.6, 0xff6a3c, q() * TAU);
    const w = q(); if (w < 0.4) pots(b, x - r * 0.15, top, z + r * 0.1, 3); else if (w < 0.7) bigLobster(b, x - r * 0.1, top, z, 0.85, q() * 360);
    else { b.box(x - 1.3, top, z - 1, x + 1.3, top + 1.9, z + 1, { ...PAINT, c: 0xc8332a }); b.cyl(x, top + 1.9, z, 1.9, top + 2.9, 0.05, 4, { ...PAINT, c: 0xf6ecd6 }, { base: true }); b.box(x - 0.3, top, z + 1, x + 0.3, top + 1.1, z + 1.04, { ...DRESS, c: 0x3a2a24 }); b.box(x + 0.6, top + 0.9, z + 1, x + 1, top + 1.3, z + 1.04, { c: 0xffdf9a, mat: MAT.GLOW, solid: false }); }
  } },
  pots: { reach: 5, draw(b, x, z, q) {
    b.box(x - 2, -6.5, z - 1.7, x + 2, -5.6, z + 1.7, { ...WOODY, c: 0x8a6444 });
    pots(b, x - 0.8, -5.6, z - 0.5, 4); pots(b, x + 0.9, -5.6, z + 0.2, 2); buoy(b, x + 3.4, z + (q() - 0.5) * 3, 0xff5a36);
  } },
  kelp: { reach: 14, draw(b, x, z, q) {
    const R = 9 + q() * 4;
    for (let i = 0; i < 84; i++) {
      const a = q() * TAU, d = Math.sqrt(q()) * R, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, t = q() * TAU, l = 1.2 + q() * 1.9, w = 0.45 + q() * 0.45, ux = Math.cos(t) * l, uz = Math.sin(t) * l, vx = -Math.sin(t) * w, vz = Math.cos(t) * w;
      b.leaf([[X - ux, -5.93, Z - uz], [X + vx, -5.88, Z + vz], [X + ux, -5.93, Z + uz], [X - vx, -5.91, Z - vz]], { c: [0x9a7a1c, 0xbd9428, 0x7c6a18, 0x6f8226][i % 4], mat: MAT.LEAF, solid: false });
    }
    for (let i = 0; i < 10; i++) {                                                    // the forest under it
      const a = q() * TAU, d = Math.sqrt(q()) * R * 0.8, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, sway = (y) => Math.sin(y * 0.3 + i) * 0.8;
      for (let y = -46; y < -10; y += 4.4) b.leaf([[X + sway(y) - 0.4, y, Z], [X + sway(y) + 0.4, y, Z + 0.1], [X + sway(y + 4.4), y + 4.7, Z]], { c: i % 2 ? 0x8a6c18 : 0x5f7420, mat: MAT.LEAF, solid: false });
    }
  } },
  spire: { reach: 8, deep: true, draw(b, x, z, q) {
    const top = -4.8 + q() * 1.3; lump(b, x, z, [[BED, 7, DEEP], [-30, 4.4, DIM], [-13, 3.4], [top, 1.9]], { ...ROCKY, c: 0x77727c }, q, { n: 9 });
    urchin(b, x + (q() - 0.5), top + 0.7, z + (q() - 0.5), 1.45);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + q() * 0.6, y = -5.3 - q() * 2.4, r = 1.9 + 1.5 * Math.max(0, (top - y) / (top + 13)); urchin(b, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.45 + q() * 0.4); }
  } },
  otters: { reach: 10, draw(b, x, z, q) {
    for (let i = 0; i < 3; i++) otter(b, x + (i - 1) * 3.4 + (q() - 0.5) * 2, z + (q() - 0.5) * 7, q() * 360);
    for (let i = 0; i < 16; i++) { const X = x + (q() - 0.5) * 15, Z = z + (q() - 0.5) * 11, t = q() * TAU, ux = Math.cos(t) * 1.4, uz = Math.sin(t) * 1.4; b.leaf([[X - ux, -5.94, Z - uz], [X - uz * 0.2, -5.9, Z + ux * 0.2], [X + ux, -5.94, Z + uz]], { c: i % 2 ? 0x9a7a1c : 0x6f8226, mat: MAT.LEAF, solid: false }); }
  } },
  squidboat: { reach: 6, draw(b, x, z, q) {
    b.at(x, 0, z, q() * 360, () => {
      hull(b, 9.4, 3, -6.8, -5.1, 0xf1ede2); b.box(-3.6, -5.1, -1, -1.6, -3.5, 1, { ...PAINT, c: 0x2b55c9 }); b.cyl(0.6, -5.1, 0, 0.09, -2.1, 0.07, 6, { ...PAINT, c: 0x3a3440 });
      b.tube([[-3.8, -2.75, 0], [0.6, -2.2, 0], [4.7, -2.95, 0]], 0.03, { ...DRESS, c: 0x26222e, detail: false });
      for (let i = 0; i < 9; i++) { const X = -3.4 + i * 0.97, Y = X < 0.6 ? -2.75 + (X + 3.8) * 0.125 : -2.2 - (X - 0.6) * 0.183; ball(b, X, Y - 0.22, 0, 0.19, { c: 0xfff4b8, mat: MAT.GLOW, solid: false }); }
    });
  } },
  trawler: { reach: 8, draw(b, x, z, q) {
    const c = q() < 0.5 ? 0xc8332a : 0x2f7a5a;
    b.at(x, 0, z, q() * 360, () => {
      hull(b, 10, 3.4, -6.9, -4.9, c); b.box(-3.9, -4.9, -1.2, -1.6, -3, 1.2, { ...PAINT, c: 0xf1ede2 }); b.box(-4, -3, -1.35, -1.5, -2.82, 1.35, { ...PAINT, c }); b.box(-1.62, -4, -0.9, -1.58, -3.3, 0.9, { c: 0xbfeaf2, mat: MAT.GLOW, aux: 190, solid: false });
      b.cyl(0.5, -4.9, 0, 0.1, -1.3, 0.07, 6, { ...PAINT, c: 0x3a3440 });
      for (const s of [-1, 1]) { b.tube([[0.5, -1.9, 0], [1.3, -3.5, s * 4.6]], 0.06, { ...DRESS, c: 0x3a3440 }); for (let i = 0; i < 6; i++) b.tube([[1.3, -3.5, s * 4.6], [-0.9 + i * 0.85, -6.2, s * (4.2 + (i % 2) * 0.5)]], 0.022, { ...DRESS, c: 0x31504f }); b.tube([[-0.9, -5.6, s * 4.25], [3.35, -5.6, s * 4.55]], 0.022, { ...DRESS, c: 0x31504f }); }
    });
  } },
  pinkbar: { reach: 11, deep: true, draw(b, x, z, q) {
    const r = 4.5 + q() * 3.6; lump(b, x, z, [[BED, r * 0.3, DEEP], [-22, r * 0.34, 0x6a4a55], [-10, r * 1.2], [-5.98, r], [-5.55, r * 0.6]], { ...SANDY, c: 0xf3aead }, q, { n: 12 });
    for (let i = 0; i < 4; i++) bigShrimp(b, x + (q() - 0.5) * r, -5.55, z + (q() - 0.5) * r, 0.45 + q() * 0.5, q() * 360);
  } },
  pen: { reach: 9, draw(b, x, z, q) {
    const R = 8.4, ring = (y) => Array.from({ length: 20 }, (_, i) => [x + Math.cos(i / 20 * TAU) * R, y, z + Math.sin(i / 20 * TAU) * R]), mesh = { ...DRESS, c: 0x35566a };
    b.tube(ring(-5.85), 0.36, { ...PAINT, c: 0x2a2730, solid: false }, { closed: true, seg: 7 }); b.tube(ring(-4.75), 0.09, { ...DRESS, c: 0xffd23f, detail: false }, { closed: true, seg: 4 });
    for (let i = 0; i < 20; i += 2) { const a = i / 20 * TAU, X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; b.cyl(X, -5.85, Z, 0.08, -4.75, 0.08, 5, { ...DRESS, c: 0xffd23f, detail: false }); b.tube([[X, -6, Z], [X, -13.5, Z]], 0.03, mesh); }
    b.tube(ring(-9.5), 0.045, mesh, { closed: true, seg: 4 }); b.tube(ring(-13.5), 0.07, mesh, { closed: true, seg: 4 });
    buoy(b, x + R + 1.6, z + (q() - 0.5) * 3, 0xffd23f);
  } },
  floe: { reach: 11, draw(b, x, z, q) {
    const r = 5 + q() * 4; lump(b, x, z, [[-7.4, r * 0.82], [-5.45, r]], { c: 0xf4f9ff, mat: MAT.SAND, surf: SURF.ROCK }, q, { n: 9, under: 0x9fd2ee });
    const w = q(); if (w < 0.5) seal(b, x + (q() - 0.5) * r * 0.7, -5.45, z + (q() - 0.5) * r * 0.7, q() * 360); else if (w < 0.72) bigCrab(b, x + (q() - 0.5) * r * 0.5, -5.45, z + (q() - 0.5) * r * 0.5, 0.8, q() * 360);
    lump(b, x + r * 0.45, z - r * 0.35, [[-5.6, r * 0.24], [-4.3, r * 0.16], [-3.4, r * 0.03]], { c: 0xcfeaff, mat: MAT.SAND, surf: SURF.ROCK }, q, { n: 7 });
  } },
  crabpots: { reach: 5, draw(b, x, z, q) {
    b.box(x - 2.4, -6.5, z - 1.8, x + 2.4, -5.55, z + 1.8, { c: 0x6a727c, mat: MAT.METAL, surf: SURF.METAL });
    cage(b, x - 1.3, -5.55, z - 0.4); cage(b, x + 0.4, -5.55, z + 0.3); cage(b, x - 0.5, -4.72, z - 0.05); buoy(b, x + 3.6, z + (q() - 0.5) * 3, 0xff4f8b);
  } },
  crabboat: { reach: 8, draw(b, x, z, q) {
    b.at(x, 0, z, q() * 360, () => {
      hull(b, 12, 4, -7, -4.7, 0xb03024); b.box(2, -4.7, -1.5, 4.2, -2.4, 1.5, { ...PAINT, c: 0xf1ede2 }); b.box(1.9, -2.4, -1.65, 4.3, -2.2, 1.65, { ...PAINT, c: 0x2a2730 }); b.box(4.2, -3.5, -1.1, 4.24, -2.8, 1.1, { c: 0xffdf9a, mat: MAT.GLOW, aux: 120, solid: false });
      for (let i = 0; i < 3; i++) for (const s of [-0.85, 0.85]) cage(b, -4.6 + i * 1.7, -4.7, s); cage(b, -3.8, -3.86, 0); cage(b, -2.1, -3.86, 0);
      b.cyl(1, -4.7, 1.5, 0.1, -1.4, 0.08, 6, { ...PAINT, c: 0xf2ac2e }); b.tube([[1, -1.5, 1.5], [-1.6, -2.1, 2.6]], 0.08, { ...DRESS, c: 0xf2ac2e });
    });
  } },
};

/** What stands where: every 80 m, one to each side, clear of the planks, the gates, the shacks, the beach and the crater. */
export const SLOTS = (() => {
  const out = [], busy = REACHES.flatMap((R) => [gateX(R), stall(R).x]);
  for (let n = 0; ; n++) {
    const x = WALK.x0 - (n + 0.5) * SLOT, m = reachMiles(x); if (m > WALK.miles - 0.05) break; if (x > -520 || busy.some((at) => Math.abs(at - x) < 26)) continue;
    const R = reachOf(m);
    for (const side of [-1, 1]) {
      const q = rng(n * 7919 + side * 97 + 1013), k = (n * 2 + (side > 0 ? 1 : 0) + Math.floor(n / 4)) % R.things.length, thing = R.things[k], T = THINGS[thing];
      if (T.deep && x < CRATER.x + CRATER.outer + 40) continue;
      out.push({ x: x + (q() - 0.5) * 20, z: WALK.z + side * (WALK.half + 2.5 + T.reach + q() * 14), thing, side, seed: n * 2 + (side > 0 ? 1 : 0) + 31 });
    }
  }
  return out;
})();

/** Everything of the walk's own that falls between xa and xb (west of xa). */
export function seafood(b, xa, xb) {
  for (const s of SLOTS) if (s.x <= xa && s.x > xb) THINGS[s.thing].draw(b, s.x, s.z, rng(s.seed));
  for (const R of REACHES) { const g = gateX(R); if (g <= xa && g > xb) gate(b, R, g); const t = stall(R); if (t.x <= xa && t.x > xb) shack(b, R, t.x, t.z); }
}
