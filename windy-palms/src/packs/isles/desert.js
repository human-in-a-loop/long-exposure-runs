// Dustbowl: a baked desert with a great pyramid whose south face is one smooth slide. At its foot a paved way runs
// between two camel humps and over the oasis to an enormous sleeping cat. East is a sunken temple park, west are the
// caravan and the dunes, where a very large and very friendly sandworm comes up for air. North of the pyramid a
// catapult flings you back to the top.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person, stall } from '../things.js';
import { shade, mixCol } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { palm } from '../../world/props.js';
import { board } from '../../world/rail.js';
import { rock, agave, shrub } from '../../world/parks/hills/bits.js';
import { TAU, clamp, lerp, smoothstep, rng } from '../../core/math.js';

const GY = 1, G0 = GY + 0.02;                 // the hardpan, and the paving laid just on it
const SAND = 0xdcae6e, PAN = 0xe6c690, DUNE = 0xe9b978, CRACK = 0xae8450, PAVE = 0xcfa76d;
const STONE = 0xc8955a, STONE2 = 0xba8750, FACE = 0xf2deb4, GOLD = 0xf3c24a, LAPIS = 0x2f52a6, TURQ = 0x25b3a6, TERRA = 0xb4553a, BRONZE = 0x9a6a3a, WOOD = 0x8a5e36;
const stone = { c: STONE, mat: MAT.CONCRETE }, stone2 = { c: STONE2, mat: MAT.CONCRETE }, gold = { c: GOLD, mat: MAT.METAL, solid: false }, bronze = { c: BRONZE, mat: MAT.METAL, solid: false };
const paint = (c) => ({ c, mat: MAT.PAINT, solid: false });
const glow = (c, aux = 0) => ({ c, mat: MAT.GLOW, solid: false, aux });

// ---------------------------------------------------------------- the pyramid
const PZ = -135, TOP = 46, TW = 7;            // middle of the pyramid, height of its flat top and that top's half width
const A = 42 * Math.PI / 180, R1 = 8, R2 = 22; // the face's slope, the rounded lip and the long curve at the foot
const YL = TOP - R1 * (1 - Math.cos(A));      // where the lip has become the straight face
/** The face from the top down: [distance south of the middle, height]. The half width of the face is that same distance. */
const FACE_LINE = (() => {
  const P = [], z1 = TW + R1 * Math.sin(A), y2 = G0 + R2 * (1 - Math.cos(A)), z2 = z1 + (YL - y2) / Math.tan(A);
  for (let i = 0; i <= 6; i++) { const t = A * i / 6; P.push([TW + R1 * Math.sin(t), TOP - R1 * (1 - Math.cos(t))]); }
  for (let i = 1; i <= 8; i++) P.push([lerp(z1, z2, i / 8), lerp(YL, y2, i / 8)]);
  for (let i = 7; i >= 0; i--) { const t = A * i / 8; P.push([z2 + R2 * (Math.sin(A) - Math.sin(t)), G0 + R2 * (1 - Math.cos(t))]); }
  return P;
})();
const FOOT = PZ + FACE_LINE.at(-1)[0];        // where the face has run out into the paved way
/** Half width of the pyramid at height y. */
const wAt = (y) => (y >= YL ? TW + R1 * Math.sin(Math.acos(clamp(1 - (TOP - y) / R1, -1, 1))) : TW + R1 * Math.sin(A) + (YL - y) / Math.tan(A));
/** A point painted on the straight face: x across, s metres down the slope from the lip, lifted clear of it. */
const onFace = (x, s, lift = 0.04) => [x, YL - s * Math.sin(A) + Math.cos(A) * lift, PZ + TW + R1 * Math.sin(A) + s * Math.cos(A) + Math.sin(A) * lift];

function pyramid(b) {
  const n = 16, ch = (TOP - GY) / n;
  for (let i = 0; i < n; i++) {
    const y0 = i ? GY + i * ch : GY - 0.6, y1 = GY + (i + 1) * ch, w = wAt(y1), s0 = PZ + wAt(Math.max(GY, y0)), s1 = PZ + w, w2 = i < n - 1 ? wAt(y1 + ch) : 0;
    const st = i % 2 ? stone : stone2, tread = { ...st, c: shade(st.c, 1.09) };
    b.quad([w, y0, s0], [w, y0, PZ - w], [w, y1, PZ - w], [w, y1, s1], st);
    b.quad([-w, y0, PZ - w], [-w, y0, s0], [-w, y1, s1], [-w, y1, PZ - w], st);
    b.quad([w, y0, PZ - w], [-w, y0, PZ - w], [-w, y1, PZ - w], [w, y1, PZ - w], st);
    const w0 = wAt(Math.max(GY, y0));                        // the corner of the course, out to the edge of the smooth face
    b.poly([[w, y0, PZ + w], [w, y1, PZ + w], [w0, y0, PZ + w0]], st); b.poly([[-w, y0, PZ + w], [-w0, y0, PZ + w0], [-w, y1, PZ + w]], st);
    if (i < n - 1) {
      b.quad([w2, y1, s1], [w, y1, s1], [w, y1, PZ - w], [w2, y1, PZ - w], tread);
      b.quad([-w, y1, s1], [-w2, y1, s1], [-w2, y1, PZ - w], [-w, y1, PZ - w], tread);
      b.quad([-w2, y1, PZ - w2], [w2, y1, PZ - w2], [w2, y1, PZ - w], [-w2, y1, PZ - w], tread);
    }
  }
  // the flat top
  b.quad([-TW, TOP, PZ + TW], [TW, TOP, PZ + TW], [TW, TOP, PZ - TW], [-TW, TOP, PZ - TW], { c: PAVE, mat: MAT.CONCRETE });
  for (const x0 of [-TW, TW - 0.45]) b.box(x0, TOP, PZ - TW, x0 + 0.45, TOP + 0.3, PZ + TW - 1, { c: GOLD, mat: MAT.METAL }, { grind: 'xX' });
  // the golden tip, which has come off and prefers to float (nothing to hit up there)
  b.at(0, 0, PZ, 45, () => { b.cyl(0, TOP + 10, 0, 3, TOP + 14.4, 0.02, 4, { c: GOLD, mat: MAT.METAL, solid: false }, { cap: false }); b.cyl(0, TOP + 8.4, 0, 0.02, TOP + 10, 3, 4, { c: 0xb8862a, mat: MAT.METAL, solid: false }, { cap: false }); });
  b.glow({ p: [0, TOP + 11, PZ], c: 0xffd97a, r: 4, day: true, pool: 0 });
  // the smooth face, a strip at a time, a little striped so that the speed shows
  for (let i = 0; i + 1 < FACE_LINE.length; i++) {
    const [d0, y0] = FACE_LINE[i], [d1, y1] = FACE_LINE[i + 1], c = shade(FACE, i % 2 ? 0.93 : 1.03);
    b.quad([-d1, y1, PZ + d1], [d1, y1, PZ + d1], [d0, y0, PZ + d0], [-d0, y0, PZ + d0], { c, mat: MAT.CONCRETE });
    if (i >= 14) for (const s of [-1, 1]) {                    // cheeks under the curve at the foot
      const side = [[s * d1, GY - 0.6, PZ + d1], [s * d0, GY - 0.6, PZ + d0], [s * d0, y0, PZ + d0], [s * d1, y1, PZ + d1]];
      b.poly(s > 0 ? side : [side[1], side[0], side[3], side[2]], stone);
    }
    for (const s of [-1, 1]) b.tube([[s * (d0 - 0.1), y0 - 0.05, PZ + d0], [s * (d1 - 0.1), y1 - 0.05, PZ + d1]], 0.55, gold, { seg: 6, caps: false });
  }
  // golden rails down both edges of the face, and two down the middle for the very brave
  const up = [0, Math.cos(A) * 0.62, Math.sin(A) * 0.62], len = (YL - 8) / Math.sin(A);
  for (const x of [-1, 1]) {
    const edge = [[x * (wAt(YL) - 1.4), YL + up[1], PZ + TW + R1 * Math.sin(A) + up[2]], [x * (wAt(8) - 1.4), 8 + up[1], PZ + wAt(8) + up[2]]];
    const mid = [onFace(x * 4.6, 7, 0.55), onFace(x * 4.6, len - 7, 0.55)];
    for (const [line, r] of [[edge, 0.14], [mid, 0.08]]) {
      b.tube(line, r, x < 0 || r > 0.1 ? gold : bronze, { seg: 6 }); b.edge(line, { kind: 'rail' });
      for (let i = 0; i <= 8; i++) { const p = [0, 1, 2].map((j) => lerp(line[0][j], line[1][j], i / 8)); b.tube([p, [p[0], p[1] - up[1], p[2] - up[2]]], 0.05, bronze, { seg: 4, caps: false }); }
    }
  }
  // a painted sun riding a skateboard, halfway down
  const S0 = 31, R = 5.2;
  const disc = (s, r, c, lift) => { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, a1 = (i + 1) / 20 * TAU; b.leaf([onFace(0, s, lift), onFace(Math.cos(a) * r, s + Math.sin(a) * r, lift), onFace(Math.cos(a1) * r, s + Math.sin(a1) * r, lift)], paint(c)); } };
  disc(S0, R, TERRA, 0.03); disc(S0, R - 0.55, GOLD, 0.045);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); b.leaf([onFace(c * (R + 0.6) - s * 0.5, S0 + s * (R + 0.6) + c * 0.5), onFace(c * (R + 2.8), S0 + s * (R + 2.8)), onFace(c * (R + 0.6) + s * 0.5, S0 + s * (R + 0.6) - c * 0.5)], paint(i % 2 ? TERRA : TURQ)); }
  const dot = (x, at, r, c) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, a1 = (i + 1) / 8 * TAU; b.leaf([onFace(x, at, 0.07), onFace(x + Math.cos(a) * r, at + Math.sin(a) * r, 0.07), onFace(x + Math.cos(a1) * r, at + Math.sin(a1) * r, 0.07)], paint(c)); } };
  for (const x of [-1.6, 1.6]) dot(x, S0 - 1.5, 0.55, 0x3a2a20);
  for (let i = 0; i < 10; i++) { const u = -2.2 + i * 0.44, v = u + 0.44, at = (x) => S0 + 0.1 + 1.15 * (1 - (x / 2.2) ** 2); b.leaf([onFace(u, at(u), 0.07), onFace(v, at(v), 0.07), onFace(v, at(v) + 0.42, 0.07), onFace(u, at(u) + 0.42, 0.07)], paint(0x3a2a20)); }
  b.leaf([onFace(-2.7, S0 + 2.6, 0.06), onFace(2.7, S0 + 2.6, 0.06), onFace(3.3, S0 + 3, 0.06), onFace(2.7, S0 + 3.4, 0.06), onFace(-2.7, S0 + 3.4, 0.06), onFace(-3.3, S0 + 3, 0.06)], paint(LAPIS));
  for (const x of [-1.9, 1.9]) dot(x, S0 + 3.95, 0.5, LAPIS);
  // little pictures of our own down both sides: a bird, waves, a doughnut, a board
  const marks = [
    [[[-0.9, 0.2], [0.1, -0.5], [0.9, -0.1], [0.3, 0.1], [0.5, 0.8], [0, 0.3]]],
    [[[-1, -0.1], [-0.5, -0.5], [0, -0.1], [0.5, -0.5], [1, -0.1], [1, 0.15], [0.5, -0.25], [0, 0.15], [-0.5, -0.25], [-1, 0.15]], [[-1, 0.55], [-0.5, 0.15], [0, 0.55], [0.5, 0.15], [1, 0.55], [1, 0.8], [0.5, 0.4], [0, 0.8], [-0.5, 0.4], [-1, 0.8]]],
    [[[-0.8, 0], [-0.55, -0.55], [0, -0.8], [0.55, -0.55], [0.8, 0], [0.55, 0.55], [0, 0.8], [-0.55, 0.55]]],
    [[[-1, -0.2], [1, -0.2], [1.2, 0], [1, 0.2], [-1, 0.2], [-1.2, 0]], [[-0.7, 0.3], [-0.35, 0.3], [-0.35, 0.65], [-0.7, 0.65]], [[0.35, 0.3], [0.7, 0.3], [0.7, 0.65], [0.35, 0.65]]],
  ];
  for (let i = 0; i < 16; i++) {
    const s = 6 + Math.floor(i / 2) * 6.6, side = i % 2 ? 1 : -1, x = side * (wAt(onFace(0, s)[1]) - 5.2);
    for (const poly of marks[(i * 3 + Math.floor(i / 2)) % 4]) b.leaf(poly.map(([u, v]) => onFace(x + u * 1.3, s + v * 1.3, 0.05)), paint(i % 4 < 2 ? LAPIS : TERRA));
    if (marks[(i * 3 + Math.floor(i / 2)) % 4].length === 1 && (i * 3 + Math.floor(i / 2)) % 4 === 2) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, a1 = (k + 1) / 8 * TAU; b.leaf([onFace(x, s, 0.065), onFace(x + Math.cos(a) * 0.35, s + Math.sin(a) * 0.35, 0.065), onFace(x + Math.cos(a1) * 0.35, s + Math.sin(a1) * 0.35, 0.065)], paint(FACE)); }
  }
}

// ---------------------------------------------------------------- small stonework
/** A fire bowl on a post. */
function brazier(b, x, y, z) {
  b.cyl(x, y, z, 0.14, y + 1.05, 0.1, 6, bronze, { cap: false }); b.cyl(x, y + 1.05, z, 0.22, y + 1.4, 0.52, 10, { c: BRONZE, mat: MAT.METAL, solid: false }, { cap: false });
  b.cyl(x, y + 1.33, z, 0.36, y + 2.05, 0.02, 6, glow(0xff8a2c), { cap: false }); b.cyl(x, y + 1.36, z, 0.2, y + 1.75, 0.02, 5, glow(0xffd25a), { cap: false });
  b.glow({ p: [x, y + 1.7, z], c: 0xff9038, r: 1.6, pool: 7 });
}
/** A small stone cat sitting up, facing +Z. */
function catStatue(b, x, z, yaw) {
  b.at(x, GY, z, yaw, () => {
    const s = { c: 0x3b3140, mat: MAT.METAL };
    b.box(-0.6, -0.1, -0.7, 0.6, 0.55, 0.7, stone);
    b.cyl(0, 0.55, -0.1, 0.5, 1.7, 0.24, 8, s, { cap: false }); b.cyl(0, 0.55, 0.3, 0.17, 1.4, 0.13, 6, { ...s, solid: false }, { cap: false });
    b.at(0, 2.0, 0.08, () => b.revolve([[0, -0.34], [0.28, -0.2], [0.34, 0.02], [0.24, 0.24], [0, 0.32]], 10, { ...s, solid: false }, { side: 'out' }));
    for (const e of [-0.18, 0.18]) b.cyl(e, 2.2, 0.06, 0.14, 2.62, 0.01, 4, { ...s, solid: false }, { cap: false });
    for (const e of [-0.12, 0.12]) b.box(e - 0.05, 2.03, 0.39, e + 0.05, 2.09, 0.42, glow(GOLD), { faces: 'Z' });
    b.tube([[0.2, 0.65, -0.55], [0.62, 0.65, -0.2], [0.55, 0.65, 0.35], [0.15, 0.65, 0.55]], 0.09, { ...s, solid: false }, { seg: 5 });
    b.tube([[-0.28, 1.72, 0.1], [0, 1.62, 0.36], [0.28, 1.72, 0.1]], 0.05, gold, { seg: 4, caps: false });
  });
}
function obelisk(b, x, z, h) {
  b.box(x - 1.7, GY - 0.3, z - 1.7, x + 1.7, GY + 0.45, z + 1.7, stone2);
  b.at(x, GY, z, 45, () => { b.cyl(0, 0.4, 0, 1.45, h, 0.85, 4, stone, { cap: false }); b.cyl(0, h, 0, 0.85, h + 1.6, 0.01, 4, { c: GOLD, mat: MAT.CHROME }, { cap: false }); });
  for (let i = 0; i < 6; i++) { const y = GY + 2 + i * (h - 4) / 6, w = lerp(1.04, 0.66, (y - GY) / h); b.box(x - 0.32, y, z - w - 0.04, x + 0.32, y + 0.7, z - w + 0.02, paint(i % 2 ? LAPIS : TERRA), { faces: 'z' }); }
}
/** A fluted column, whole or snapped off. */
function column(b, x, y, z, h, seed, capital = false) {
  const R = rng(seed);
  b.box(x - 1.15, y - 0.05, z - 1.15, x + 1.15, y + 0.35, z + 1.15, stone2);
  b.cyl(x, y + 0.35, z, 0.82, y + h, 0.68, 12, stone, { cap: true });
  for (let v = y + 1.3; v < y + h - 0.6; v += 1.25) b.cyl(x, v, z, 0.86 - (v - y) * 0.014, v + 0.1, 0.86 - (v - y) * 0.014, 12, paint(shade(STONE, 0.78)), { cap: false });
  if (capital) { b.cyl(x, y + h, z, 0.68, y + h + 0.45, 1.1, 12, stone2, { cap: false }); b.box(x - 1.2, y + h + 0.45, z - 1.2, x + 1.2, y + h + 0.8, z + 1.2, stone); }
  else for (let i = 0; i < 3; i++) { const a = R() * TAU; b.cyl(x + Math.cos(a) * 0.3, y + h - 0.05, z + Math.sin(a) * 0.3, 0.3, y + h + 0.25 + R() * 0.55, 0.05, 5, { ...stone2, solid: false }, { cap: false }); }
}

// ---------------------------------------------------------------- the great cat
function ellipsoid(b, cx, cy, cz, rx, ry, rz, st, n = 12, m = 7) {
  const P = (i, j) => { const a = -TAU * i / n, t = Math.PI * j / m; return [cx + rx * Math.sin(t) * Math.cos(a), cy - ry * Math.cos(t), cz + rz * Math.sin(t) * Math.sin(a)]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = P(i, j), q = P(i + 1, j), r = P(i + 1, j + 1), s = P(i, j + 1); if (j === 0) b.poly([p, r, s], st); else if (j === m - 1) b.poly([p, q, s], st); else b.quad(p, q, r, s, st); }
}
/** Rounded flat-bottomed slices [z, half width, height] skinned together, at x. */
function slabBody(b, x, stations, st, n = 14) {
  const pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
  const R = stations.map(([z, w, h]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [x + w * pw(Math.cos(a)), h * (0.5 + 0.5 * pw(Math.sin(a))), z]; }));
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], st); }
  b.poly(R.at(-1), st); b.poly([...R[0]].reverse(), st);
}
/** The Great Cat, lying down, asleep, facing +Z (call inside b.at). Returns nothing you need. */
function greatCat(b) {
  const fur = { c: 0xd4a56a, mat: MAT.CONCRETE }, soft = { ...fur, solid: false }, dark = paint(0x7a5230), pale = { c: 0xeccf9c, mat: MAT.CONCRETE, solid: false };
  const BODY = [[-22, 2.5, 3], [-19, 7, 8.5], [-14, 9, 10.5], [-6, 7.5, 9], [2, 7.2, 9.2], [9, 7.6, 11], [13, 7, 12.6], [16, 4.4, 9.6]];
  slabBody(b, 0, BODY, fur);
  for (const s of [-1, 1]) {
    slabBody(b, s * 10.2, [[3, 2.2, 5.4], [9, 2.6, 3.7], [17, 2.5, 2.8], [23, 2.8, 2.6]], fur, 10);
    ellipsoid(b, s * 10.2, 1.15, 23.4, 2.9, 1.5, 2.2, pale, 10, 6);
    for (const t of [-0.9, 0, 0.9]) b.tube([[s * 10.2 + t, 2.45, 23.6], [s * 10.2 + t, 1.7, 25.35], [s * 10.2 + t, 0.5, 25.6]], 0.09, dark, { seg: 4, caps: false });
    ellipsoid(b, s * 7.6, 4.2, -14, 4.2, 5, 7, fur, 10, 6);
    ellipsoid(b, s * 10.6, 1.0, -7.5, 2.2, 1.2, 3.6, pale, 10, 5);
  }
  // tabby stripes over the back
  for (const [z, w, h] of [[-12, 8.6, 10.2], [-6.5, 7.55, 9.05], [-1, 7.33, 9.15], [4.5, 7.4, 9.9]]) b.tube(Array.from({ length: 13 }, (_, i) => { const a = 0.35 + i / 12 * (Math.PI - 0.7), c = Math.cos(a), s = Math.sin(a); return [w * 1.01 * Math.sign(c) * Math.pow(Math.abs(c), 0.72), h * (0.5 + 0.505 * Math.pow(s, 0.72)), z]; }), 0.36, dark, { seg: 5 });
  // neck and head
  b.tube([[0, 8.6, 9], [0, 16.6, 11.6]], 3.7, soft, { seg: 14 });
  ellipsoid(b, 0, 18.2, 12.2, 5, 4.6, 4.4, soft, 16, 10);
  for (const s of [-1, 1]) ellipsoid(b, s * 1.35, 16.8, 16.0, 1.75, 1.35, 1.4, pale, 10, 6);
  ellipsoid(b, 0, 15.6, 15.5, 1.5, 0.95, 1.2, pale, 8, 5);
  b.leaf([[-0.75, 18.25, 17.2], [0.75, 18.25, 17.2], [0, 17.45, 17.55]], paint(0xe77a8a));
  b.tube([[0, 17.5, 17.5], [0, 16.7, 17.4]], 0.09, dark, { seg: 4, caps: false });
  for (const s of [-1, 1]) b.tube([[0, 16.7, 17.4], [s * 0.6, 16.3, 17.3], [s * 1.3, 16.55, 17.0]], 0.09, dark, { seg: 4, caps: false });
  for (const s of [-1, 1]) {
    b.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [s * 2.3 + Math.cos(a) * 1.05, 19.55 - Math.sin(a) * 0.55, 16.28]; }), 0.16, dark, { seg: 5 });
    for (let j = 0; j < 3; j++) b.tube([[s * 2.4, 17 - j * 0.25, 17.1], [s * 5.6, 17.4 - j * 0.75, 16.6], [s * 8.4, 17.3 - j * 1.35, 15.2]], 0.07, paint(0xfff3da), { seg: 3, caps: false });
    // ears
    const tip = [s * 4.9, 25.6, 11.6], f = [s * 3.2, 21.5, 14.2], bk = [s * 3.1, 21.3, 10], inr = [s * 1.2, 22.4, 12.2], out = [s * 5.2, 20.2, 12];
    for (const [p, q] of [[f, inr], [inr, bk], [bk, out], [out, f]]) b.leaf([p, q, tip], fur);
    b.leaf([[s * 3.0, 22.0, 14.15], [s * 1.9, 22.5, 12.9], [s * 4.45, 24.6, 12.25]], paint(0xe79a8a));
  }
  // the striped headcloth, the band and the jewel
  for (let k = 0; k < 8; k++) {
    const y0 = 21.6 - k * 1.45, y1 = y0 - 1.45, P = (y, out) => [out ? 5.3 + (21.6 - y) * 0.22 : 3.6 + (21.6 - y) * 0.04, y, 12.6 + (21.6 - y) * 0.3];
    for (const s of [-1, 1]) { const q = [P(y0, 0), P(y0, 1), P(y1, 1), P(y1, 0)].map(([x, y, z]) => [s * x, y, z]); b.leaf(q, paint(k % 2 ? LAPIS : GOLD)); }
  }
  b.tube(Array.from({ length: 15 }, (_, i) => { const x = -4.5 + i / 14 * 9, y = 21.1, q = 1 - (x / 5.05) ** 2 - ((y - 18.2) / 4.66) ** 2; return [x, y, 12.2 + 4.46 * Math.sqrt(Math.max(0.02, q))]; }), 0.34, gold, { seg: 6 });
  ellipsoid(b, 0, 21.3, 15.95, 0.75, 0.9, 0.45, { c: TURQ, mat: MAT.CHROME, solid: false }, 8, 5);
  for (const [dy, r, c] of [[0, 0.5, GOLD], [-0.85, 0.34, TURQ]]) b.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI, s = Math.sin(a); return [5.3 * Math.cos(a), 12.4 + dy - 3.0 * s, 12.4 + 4.0 * s]; }), r, c === GOLD ? gold : paint(c), { seg: 6 });
  ellipsoid(b, 0, 7.3, 16.6, 0.95, 0.6, 0.4, { c: TURQ, mat: MAT.CHROME, solid: false }, 10, 5);
  b.leaf([[0.8, 7.3, 16.7], [1.65, 7.85, 16.7], [1.65, 6.75, 16.7]], paint(TURQ));
  // the tail, curled round one side: a fine long grind
  const tail = [[0, 2.2, -21.5], [5.5, 1.0, -24.2], [10.6, 0.5, -21.8], [12.6, 0.5, -15], [12.3, 0.5, -8], [13.4, 0.5, -1], [15.2, 0.5, 4], [17.4, 0.6, 8]];
  b.tube(tail, 0.55, soft, { seg: 8 });
  b.edge(tail.slice(2).map(([x, y, z]) => [x, y + 0.57, z]), { kind: 'rail' });
  ellipsoid(b, 17.8, 0.85, 8.8, 1.1, 0.9, 1.4, dark, 8, 5);
}

// ---------------------------------------------------------------- creatures
function camel() {
  const hide = 0xc28f58, s = new Shape({ gloss: 0.15, c: hide });
  for (const [x, z, part] of [[-0.3, 0.72, PART.LEG_A], [0.3, 0.72, PART.LEG_B], [-0.3, -0.78, PART.LEG_A], [0.3, -0.78, PART.LEG_B]]) s.with({ part }, () => { s.box(x - 0.09, 0.1, z - 0.09, x + 0.09, 1.62, z + 0.09); s.with({ c: 0x8a6340 }, () => s.box(x - 0.13, 0, z - 0.13, x + 0.13, 0.12, z + 0.17)); });
  s.body([[-1.15, 0.34, 1.55, 2.15, 0.26], [-0.8, 0.56, 1.38, 2.36, 0.44], [0.55, 0.56, 1.42, 2.4, 0.44], [1.05, 0.34, 1.6, 2.2, 0.24]], { r: 0.2 });
  for (const z of [-0.48, 0.42]) s.at(0, 2.36, z, () => s.ball(0.34, 0.5, 0.36, 9, 5));
  s.with({ slot: 1 }, () => s.body([[-0.2, 0.59, 2.0, 2.45, 0.46], [0.18, 0.59, 2.0, 2.45, 0.46]], { r: 0.06 }));
  s.with({ c: 0x8a3a30 }, () => { for (const x of [-0.6, 0.6]) s.box(x - 0.06, 1.62, -0.55, x + 0.06, 1.98, -0.15); });
  s.rod([0, 1.95, 0.95], [0, 2.45, 1.5], 0.16);
  s.with({ part: PART.HEAD }, () => {
    s.rod([0, 2.4, 1.46], [0, 3.1, 1.75], 0.13);
    s.body([[1.6, 0.17, 2.95, 3.32, 0.14], [2.0, 0.17, 2.95, 3.28, 0.13], [2.38, 0.11, 2.95, 3.14, 0.09]], { r: 0.07 });
    for (const x of [-0.14, 0.14]) s.box(x - 0.04, 3.3, 1.66, x + 0.04, 3.48, 1.74);
    s.with({ c: 0x221a16 }, () => { for (const x of [-0.175, 0.175]) s.box(x - 0.015, 3.14, 1.9, x + 0.015, 3.22, 1.98); });
  });
  s.with({ part: PART.TAIL }, () => { s.rod([0, 2.0, -1.1], [0, 1.25, -1.42], 0.05); s.with({ c: 0x5a3f28 }, () => s.at(0, 1.18, -1.45, () => s.ball(0.09, 0.14, 0.09, 6, 4))); });
  return s;
}
function weed() {
  const s = new Shape({ gloss: 0, c: 0xa4804c }), R = rng(17), P = () => { const a = R() * TAU, b = Math.acos(2 * R() - 1); return [Math.sin(b) * Math.cos(a) * 0.55, Math.cos(b) * 0.55, Math.sin(b) * Math.sin(a) * 0.55]; };
  for (let i = 0; i < 22; i++) { const p = P(), q = P(); s.with({ c: i % 3 ? 0xa4804c : 0x7f5f36 }, () => s.rod(p, q, 0.022)); }
  return s;
}
const WORM = 0xdd8a70, RING = 0xa9584c;
function wormSegment() {
  const s = new Shape({ gloss: 0.35, c: WORM });
  s.body([[-1.4, 1.65, -1.65, 1.65, 1.0], [-0.75, 2.3, -2.3, 2.3, 1.45], [0.75, 2.3, -2.3, 2.3, 1.45], [1.4, 1.65, -1.65, 1.65, 1.0]], { r: 1.15 });
  s.with({ c: RING }, () => s.body([[-0.17, 2.45, -2.45, 2.45, 1.55], [0.17, 2.45, -2.45, 2.45, 1.55]], { r: 1.2, caps: false }));
  return s;
}
function wormHead() {
  const s = new Shape({ gloss: 0.4, c: WORM });
  s.body([[-1.5, 2.0, -2.0, 2.0, 1.2], [0, 2.55, -2.55, 2.55, 1.6], [1.5, 2.25, -2.25, 2.25, 1.45]], { r: 1.25 });
  s.with({ c: 0x5a2436, gloss: 0.1 }, () => s.at(0, 0, 1.5, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.08, 1.7, 1.7, 16)));
  s.with({ c: 0xfff1d8 }, () => { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; s.at(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 1.55, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.75, 0.3, 0.03, 6)); } });
  s.with({ c: 0xe4566a }, () => s.at(0, -0.6, 1.7, () => s.ball(0.75, 0.25, 0.2, 10, 4)));
  for (const x of [-1.0, 1.0]) { s.with({ c: 0xffffff }, () => s.at(x, 2.65, 0.35, () => s.ball(0.62, 0.62, 0.62, 10, 7))); s.with({ c: 0x17121c, gloss: 0.9 }, () => s.at(x * 0.96, 2.72, 0.93, () => s.ball(0.24, 0.3, 0.14, 8, 5))); }
  s.with({ c: 0x25b3a6 }, () => s.at(0, 2.45, -0.75, { pitch: -0.25 }, () => s.cyl(0, 1.7, 0.7, 0.02, 10)));
  s.with({ c: 0xf3c24a }, () => s.at(0, 4.1, -1.17, () => s.ball(0.22, 0.22, 0.22, 7, 4)));
  return s;
}
function wormTail() {
  const s = new Shape({ gloss: 0.35, c: WORM });
  s.body([[-3.2, 0.15, -0.15, 0.15, 0.1], [-1.4, 0.9, -0.9, 0.9, 0.55], [1.2, 1.9, -1.9, 1.9, 1.2]], { r: 0.9 });
  return s;
}
function puff() { const s = new Shape({ gloss: 0, c: 0xfff0d0 }); s.ball(0.55, 0.45, 0.55, 11, 6); return s; }
function eyes() {
  const s = new Shape({ gloss: 0.6 });
  for (const x of [-2.3, 2.3]) { s.with({ c: 0xffd23f, lamp: 6 }, () => s.at(x, 0, 0, () => s.ball(1.02, 0.62, 0.14, 12, 6))); s.with({ c: 0x1a1210 }, () => s.at(x, 0, 0.14, () => s.ball(0.17, 0.55, 0.06, 8, 5))); }
  return s;
}
/** The throwing arm of the catapult: pivot at the middle, basket 5.6 m back along -Z. */
function arm() {
  const s = new Shape({ gloss: 0.1, c: WOOD });
  s.box(-0.22, -0.2, -5.6, 0.22, 0.2, 1.6);
  s.with({ c: 0x8f8a80 }, () => s.box(-0.85, -0.9, 1.1, 0.85, 0.7, 2.6));
  s.with({ c: 0x6e4a2c }, () => s.at(0, 0.2, -5.6, () => { s.cyl(0, 0.16, 1.5, 1.6, 14); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; s.box(Math.cos(a) * 1.55 - 0.08, 0.1, Math.sin(a) * 1.55 - 0.08, Math.cos(a) * 1.55 + 0.08, 0.55, Math.sin(a) * 1.55 + 0.08); } }));
  s.with({ c: TERRA }, () => s.at(0, 0.38, -5.6, () => s.cyl(0, 0.06, 1.1, 1.1, 14)));
  return s;
}

// ---------------------------------------------------------------- the ground
const DUNES = [[-205, 72, 55, 28, 6, 0.5], [-212, -82, 40, 30, 5, 1.2], [-118, -218, 52, 26, 5, 0.1], [96, -222, 45, 24, 4.5, -0.2], [198, -92, 30, 55, 5, 0.3], [215, 92, 34, 50, 4.5, -0.6], [150, 176, 46, 25, 5, 0.7], [-148, 178, 62, 30, 6, -0.5], [-52, 242, 40, 18, 4, 0.1], [82, 232, 40, 18, 3.5, -0.3], [-232, 8, 24, 48, 3.5, 0]];
function duneAt(x, z) {
  let h = 0;
  for (const [cx, cz, rx, rz, a, rot] of DUNES) { const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dz = z - cz, u = (dx * c + dz * s) / rx, v = (dz * c - dx * s) / rz, q = u * u + v * v; if (q < 1) h += a * (1 - q) * (1 - q); }
  return h;
}
const POOL = { x: 0, z: 25, rx: 17, rz: 9.2 };
const inPool = (x, z, k = 1) => ((x - POOL.x) / (POOL.rx * k)) ** 2 + ((z - POOL.z) / (POOL.rz * k)) ** 2 < 1;
const inLakebed = (x, z) => (x / 118) ** 2 + ((z - 45) / 150) ** 2 < 1;
/** Cracked mud: the walls between the cells of a shaken honeycomb. */
function cracks(b, keep) {
  const S = 7.6, R = rng(911), P = new Map(), st = paint(CRACK), pale = paint(0xc49c66);
  const at = (i, j) => { const k = i * 1000 + j; let p = P.get(k); if (!p) P.set(k, p = [-132 + (i + (j & 1) * 0.5) * S + (R() - 0.5) * S * 0.82, -112 + j * S * 0.866 + (R() - 0.5) * S * 0.75]); return p; };
  const mid = (a, c, d) => [(a[0] + c[0] + d[0]) / 3, (a[1] + c[1] + d[1]) / 3];
  const line = (p, q) => {
    const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (!keep(x, z)) return;
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, w = 0.04 + R() * 0.06, nx = -dz / l * w, nz = dx / l * w;
    if (R() < 0.12) return;                                   // not every cell is closed
    const m = [(p[0] + q[0]) / 2 + (R() - 0.5) * 1.4, (p[1] + q[1]) / 2 + (R() - 0.5) * 1.4];
    for (const [u, v] of [[p, m], [m, q]]) b.leaf([[u[0] + nx, GY + 0.028, u[1] + nz], [v[0] + nx, GY + 0.028, v[1] + nz], [v[0] - nx, GY + 0.028, v[1] - nz], [u[0] - nx, GY + 0.028, u[1] - nz]], R() < 0.5 ? st : pale);
  };
  for (let j = 0; j < 48; j++) for (let i = 0; i < 35; i++) {
    const A0 = at(i, j), o = j & 1;
    line(mid(A0, at(i + 1, j), at(i + o, j - 1)), mid(A0, at(i + 1, j), at(i + o, j + 1)));
    line(mid(A0, at(i + o, j + 1), at(i + 1, j)), mid(A0, at(i + o, j + 1), at(i + o - 1, j + 1)));
    line(mid(A0, at(i + o - 1, j + 1), at(i - 1, j)), mid(A0, at(i + o - 1, j + 1), at(i + o, j + 1)));
  }
}

/** Where the catapult must throw to come down on the top: [speed along, speed up]. */
function lob(y0, y1, d, T, g) {
  const vh = d / T; let lo = 5, hi = 110;
  for (let k = 0; k < 24; k++) {
    const vy = (lo + hi) / 2; let y = y0, v = vy;
    for (let t = 0; t < T; t += 1 / 120) { v -= 13 * g / 120; v -= 0.0011 * Math.hypot(vh, v) * v / 120; y += v / 120; }
    if (y < y1) lo = vy; else hi = vy;
  }
  return [vh, (lo + hi) / 2];
}
/** After a bounce off one of these pads ([x, y, z, r, most], local) the rider floats down, so a big bounce never ends in a crash.
 *  most: the fastest they may still drift sideways, so that the pad throws them up, not off into the scenery. */
function floatDown(k, pads) {
  let floating = false;
  k.onStep((dt, c) => {
    const sk = c.sk;
    if (sk.mode !== 'air') { floating = false; return; }
    if (!floating) {
      const pad = sk.v[1] > 8 && pads.find(([x, y, z, r]) => Math.abs(sk.p[1] - y) < 2.5 && Math.hypot(sk.p[0] - k.x - x, sk.p[2] - k.z - z) < r + 1);
      const side = pad ? Math.hypot(sk.v[0], sk.v[2]) : 0;
      if (pad && pad[4] && side > pad[4]) { sk.v[0] *= pad[4] / side; sk.v[2] *= pad[4] / side; }
      floating = !!pad;
    } else if (sk.v[1] < -9) sk.v[1] = -9;
  });
}

export const DUSTBOWL = definePlace({
  id: 'desert', name: 'Dustbowl', sub: 'Bring water. Mind the worm', tag: 'Sun and stone', kind: 'island',
  look: ['#f0bf6a', '#b4542f'], chaos: ['twister', 'meteors'],
  chart(g, S, disc) {
    disc(S.x, S.z + 40, 120, '#e6c690');
    g.fillStyle = '#c8955a'; g.fillRect(S.x - 62, S.z + PZ - 62, 124, 124);
    g.fillStyle = '#f2deb4'; g.beginPath(); g.moveTo(S.x, S.z + PZ); g.lineTo(S.x + 66, S.z + FOOT); g.lineTo(S.x - 66, S.z + FOOT); g.fill();
    g.strokeStyle = '#8a5e36'; g.lineWidth = 8; g.beginPath(); g.moveTo(S.x, S.z + FOOT); g.lineTo(S.x, S.z + 148); g.stroke();
    disc(S.x, S.z + 25, 15, '#35b8c4'); disc(S.x, S.z + 170, 20, '#b4542f');
    g.fillStyle = '#ba8750'; g.fillRect(S.x + 112, S.z - 14, 46, 48);
  },
  spawns: [
    { id: 'dust-peak', name: 'Top of the Great Pyramid', desc: 'One smooth face, forty five metres, two camel humps and an oasis', p: [0, TOP + 0.05, PZ - 1], yaw: 0 },
    { id: 'dust-oasis', name: 'The Oasis', desc: 'Tea, camels and a long paved way to a very large cat', p: [35, GY + 0.05, 47], yaw: 228 },
    { id: 'dust-temple', name: 'Sunken Temple', desc: 'Stairs, fallen columns and a sandstone quarter pipe', p: [151, GY + 2.65, 8.6], yaw: 270 },
  ],
  land: () => ({
    height: (x, z) => GY + duneAt(x, z), blend: [8, 30],
    colour: (x, y, z) => { const dune = smoothstep(GY + 0.15, GY + 2.5, y), pan = 1 - smoothstep(0.75, 1.1, Math.sqrt((x / 118) ** 2 + ((z - 45) / 150) ** 2)); return mixCol(mixCol(SAND, PAN, pan), DUNE, dune); },
    sand: 0xe8c58c, mat: MAT.SAND, surf: SURF.BRICK,
  }),
  far(b) {
    b.at(0, 0, PZ, 45, () => b.cyl(0, -0.5, 0, 61 * Math.SQRT2, TOP, TW * Math.SQRT2, 4, { c: STONE, mat: MAT.PLAIN, solid: false }));
    b.at(0, 0, PZ, 45, () => b.cyl(0, TOP + 10, 0, 3, TOP + 14.4, 0.02, 4, { c: GOLD, mat: MAT.PLAIN, solid: false }, { cap: false }));
    b.box(-9, 0, 156, 9, 11, 192, { c: 0xd4a56a, mat: MAT.PLAIN, solid: false }); b.box(-5, 11, 152, 5, 23, 163, { c: 0xd4a56a, mat: MAT.PLAIN, solid: false });
    for (const [x, z] of [[-24, 20], [23, 16], [-22, 36], [26, 40]]) { b.cyl(x, 0, z, 0.35, 8, 0.2, 4, { c: WOOD, mat: MAT.PLAIN, solid: false }, { cap: false }); b.cyl(x, 7.2, z, 3.2, 9.4, 0.1, 5, { c: 0x4f8a4a, mat: MAT.PLAIN, solid: false }, { cap: false }); }
  },
  build(b, k) {
    const g = k.ground;
    pyramid(b);
    for (const x of [-TW + 0.9, TW - 0.9]) brazier(b, x, TOP, PZ + TW - 2);
    // ---------------------------------------------------------------- the paved way from the foot of the pyramid to the cat
    const paving = { c: PAVE, mat: MAT.CONCRETE };
    for (const [z0, z1] of [[FOOT, -44], [-44, -22], [-22, 0], [0, 15.6], [34.4, 56], [56, 78], [78, 100], [100, 122], [122, 148]]) {
      b.quad([-7, G0, z1], [7, G0, z1], [7, G0, z0], [-7, G0, z0], paving);
      for (const s of [-1, 1]) b.leaf([[s * 7, G0 + 0.006, z0], [s * 7.45, G0 + 0.006, z0], [s * 7.45, G0 + 0.006, z1], [s * 7, G0 + 0.006, z1]], paint(TERRA));
    }
    for (let z = -56; z < 146; z += 9) if (z < 4 || z > 56) for (const s of [-1, 1]) b.leaf([[s * 6.2, G0 + 0.007, z], [s * 6.8, G0 + 0.007, z + 0.6], [s * 6.2, G0 + 0.007, z + 1.2], [s * 5.6, G0 + 0.007, z + 0.6]], paint(TURQ));
    // two camel humps, one each side of the water: ride up either way and fly
    const hump = { w: 8, h: 1.3, up: 4, top: 0.4, down: 4, side: 0.9, style: { c: 0xd9a45c, mat: MAT.CONCRETE } };
    b.at(0, G0, 7, 0, () => b.funbox(hump));
    b.at(0, G0, 36.4, 0, () => b.funbox({ ...hump, up: 8 }));     // gentle on the water side, where fast jumpers from the pyramid come down
    for (const z of [11.2, 44.6]) for (const s of [-1, 1]) b.box(s * 4 - 0.06, G0 + 1.3, z - 0.3, s * 4 + 0.06, G0 + 1.34, z + 0.3, paint(TERRA), { faces: 'Y' });
    const gap = { name: 'Oasis Gap', pts: 900, a: [-9, 0, 3, 9, 6, 17], b: [-24, 0, 34, 24, 8, 92] };
    b.gap(gap);
    // benches to grind, rails and a sun disc funbox further on
    for (const [x, z, len] of [[-8.9, -34, 10], [8.9, -34, 10], [-8.9, -6, 9], [8.9, 60, 10], [-8.9, 60, 10], [8.9, 84, 9], [-8.9, 84, 9]]) b.at(x, GY, z, 0, () => b.ledge({ w: 1.1, h: 0.45, len, style: stone, trim: GOLD }));
    for (const x of [-5.4, 5.4]) b.rail([[x, G0 + 0.55, 92], [x, G0 + 0.55, 106]], { c: GOLD });
    b.at(0, G0, 112, 0, () => { b.funbox({ w: 7, h: 0.8, up: 2.8, top: 3.6, down: 2.8, side: 1, style: { c: 0xd9a45c, mat: MAT.CONCRETE }, rail: true }); });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.leaf([[Math.cos(a - 0.13) * 5.6, G0 + 0.012, 116.6 + Math.sin(a - 0.13) * 5.6], [Math.cos(a) * 9, G0 + 0.012, 116.6 + Math.sin(a) * 9], [Math.cos(a + 0.13) * 5.6, G0 + 0.012, 116.6 + Math.sin(a + 0.13) * 5.6]], paint(GOLD)); }
    for (let z = -46; z <= 136; z += 26) if (z < 0 || z > 50) for (const s of [-1, 1]) catStatue(b, s * 11.6, z, s < 0 ? 90 : 270);
    for (let z = -59; z <= 140; z += 26) if (z < 0 || z > 50) for (const s of [-1, 1]) brazier(b, s * 10.2, GY, z + 13);
    for (const x of [-22, 22]) obelisk(b, x, 134, 15);
    // ---------------------------------------------------------------- the oasis
    const water = Array.from({ length: 34 }, (_, i) => { const a = -i / 34 * TAU, w = 1 + 0.05 * Math.sin(a * 5); return [POOL.x + Math.cos(a) * POOL.rx * w, POOL.z + Math.sin(a) * POOL.rz * w]; });
    for (let i = 0; i < water.length; i++) {
      const p = water[i], q = water[(i + 1) % water.length], out = (v, o) => [POOL.x + (v[0] - POOL.x) * o, POOL.z + (v[1] - POOL.z) * o];
      b.leaf([[POOL.x, GY + 0.07, POOL.z], [p[0], GY + 0.07, p[1]], [q[0], GY + 0.07, q[1]]], { c: 0x1d93ae, mat: MAT.ICING, solid: false });
      const po = out(p, 1.13), qo = out(q, 1.13);
      if (Math.abs(p[0]) > 7.6 || Math.abs(q[0]) > 7.6) b.leaf([[p[0], GY + 0.05, p[1]], [q[0], GY + 0.05, q[1]], [qo[0], GY + 0.045, qo[1]], [po[0], GY + 0.045, po[1]]], paint(0x8f7a44));
      else b.leaf([[p[0], GY + 0.075, p[1]], [q[0], GY + 0.075, q[1]], [qo[0], GY + 0.072, qo[1]], [po[0], GY + 0.072, po[1]]], paint(FACE));
    }
    const R = rng(77);
    for (let i = 0; i < 26; i++) {                            // glints and ripples on the water
      const a = R() * TAU, d = Math.sqrt(R()) * 0.82, x = POOL.x + Math.cos(a) * POOL.rx * d, z = POOL.z + Math.sin(a) * POOL.rz * d, l = 0.5 + R() * 1.6;
      b.leaf([[x - l, GY + 0.076, z], [x, GY + 0.076, z - 0.07], [x + l, GY + 0.076, z], [x, GY + 0.076, z + 0.07]], { c: i % 3 ? 0x8fd8e6 : 0xe8fbff, mat: MAT.ICING, solid: false });
    }
    for (let i = 0; i < 90; i++) {                             // reeds round the two ends, clear of the way across
      const side = i % 2 ? 1 : -1, a = (R() - 0.5) * 2.1, x = side * Math.cos(a) * (POOL.rx + 0.3 + R() * 2), z = POOL.z + Math.sin(a) * (POOL.rz + 0.3 + R() * 2);
      if (Math.abs(x) < 9.5) continue;
      const h = 0.7 + R() * 0.9, lx = (R() - 0.5) * 0.4;
      b.leaf([[x - 0.07, GY, z], [x + 0.07, GY, z], [x + lx, GY + h, z]], { c: i % 3 ? 0x6f9a3c : 0x8fae46, mat: MAT.LEAF, solid: false, aux: 20 });
    }
    [[-24, 20, 8.5], [-21, 37, 7], [-28, 30, 9.5], [23, 15, 7.5], [20, 47, 9], [19, 8, 6.5], [-19, 9, 7]].forEach(([x, z, h], i) => b.at(x, GY - 0.05, z, () => palm(b, { h, seed: 3 + i, lean: 1.2 })));
    // ---------------------------------------------------------------- Auntie Mint and her tea stall
    b.at(24, GY, 29, 270, () => {
      stall(b, { a: TURQ, c: 0xfbf0d8 });
      b.cyl(0.6, 1.0, -0.2, 0.2, 1.12, 0.26, 10, bronze, { cap: false }); b.cyl(0.6, 1.12, -0.2, 0.26, 1.55, 0.2, 10, { c: GOLD, mat: MAT.CHROME, solid: false }, { cap: false }); b.cyl(0.6, 1.55, -0.2, 0.2, 1.75, 0.04, 10, bronze, { cap: false });
      for (const x of [-0.9, -0.6, -0.3, 0]) b.cyl(x, 1.0, -0.15, 0.055, 1.13, 0.08, 7, paint(x * 10 % 2 ? 0xe8453c : LAPIS), { cap: false });
      b.at(0, 2.8, 0.5, () => board(b, 'MINT TEA', 0.085, TERRA));
    });
    b.quad([18.4, GY + 0.035, 32.4], [22.2, GY + 0.035, 32.4], [22.2, GY + 0.035, 25.6], [18.4, GY + 0.035, 25.6], paint(TERRA));
    for (let z = 26.2; z < 32; z += 0.9) b.quad([18.6, GY + 0.042, z + 0.3], [22, GY + 0.042, z + 0.3], [22, GY + 0.042, z], [18.6, GY + 0.042, z], paint(z % 1.8 < 0.9 ? GOLD : LAPIS));
    for (const [x, z] of [[19.2, 33.6], [21.2, 24.4]]) { b.cyl(x, GY, z, 0.62, GY + 0.28, 0.5, 10, paint(0x8a3f7a), { cap: true }); }
    const mint = new Herd(person({ apron: 0xf3e3c0, hat: TURQ, pants: 0x6a3f8a, skin: 0xb07a58 }), 1, { name: 'auntie-mint', hip: 0.82 }); k.add(mint.mesh); k.onDispose(() => mint.dispose());
    k.talk({ p: [21.6, GY, 29], name: 'Auntie Mint', r: 3.6, lines: [
      'Mint tea? Very good for crashes. You look like someone who crashes.',
      'The pyramid was built for skating. Nobody told the people who built it.',
      'The worm comes up on Tuesdays. Out here every day is Tuesday.',
      'I put one lump of sugar in. The camel puts in six.',
      'Do not wake the cat. She has been napping for four thousand years and she is not finished.',
      'If you fall in the oasis, that is tea now. I will have to charge you for it.',
      'Lost a doughnut? Look up. Nobody ever looks up.',
    ] });
    // ---------------------------------------------------------------- the Great Cat, her chin and her cushion
    b.at(0, GY, 170, 180, () => greatCat(b));
    b.at(0, G0, 147.8, 0, () => b.quarter({ w: 11.4, R: 4, h: 3.4, deck: 1.3, style: { c: 0xd9a45c, mat: MAT.CONCRETE }, deckStyle: stone, sideStyle: stone2 }));
    k.talk({ p: [0, GY, 143], name: 'The Great Cat', r: 6.5, lines: [
      'Mrrrrp. You may pass. You may also go round. I do not mind.',
      'I am not asleep. I am resting my eyes, the pair of them, for a while.',
      'Skate up my chin if you must. Gently. I have a sensitive chin.',
      'There is a cushion full of catnip by my paw. It is very springy. Do not tell the dogs.',
      'The last visitor asked me a riddle. I am still thinking about lunch.',
    ] });
    // the catnip cushion
    const cx = -18, cz = 151;
    b.cyl(cx, GY - 0.3, cz, 2.4, GY + 0.1, 2.3, 18, { c: 0x6f9a3c, mat: MAT.PAINT }); b.cyl(cx, GY + 0.1, cz, 2.05, GY + 0.26, 1.7, 18, { c: 0x86b04a, mat: MAT.PAINT });
    b.leaf([[cx - 0.8, GY + 0.27, cz], [cx, GY + 0.27, cz - 0.45], [cx + 0.6, GY + 0.27, cz], [cx, GY + 0.27, cz + 0.45]], paint(TERRA)); b.leaf([[cx + 0.5, GY + 0.27, cz], [cx + 1.05, GY + 0.27, cz - 0.4], [cx + 1.05, GY + 0.27, cz + 0.4]], paint(TERRA));
    k.bounce({ p: [cx, GY + 0.26, cz], r: 2.1, power: 21 });
    floatDown(k, [[cx, GY + 0.26, cz, 2.1, 2.2]]);
    // ---------------------------------------------------------------- the sunken temple, up on its plinth
    const TY = GY + 2.6, T = { c: 0xcfa066, mat: MAT.CONCRETE };
    b.box(112, GY - 0.6, -14, 158, TY, 34, T, { grind: 'x' });
    for (const [z0, z1] of [[-14, 5.6], [14.4, 34]]) b.box(111.9, TY - 0.55, z0, 112.02, TY - 0.15, z1, paint(LAPIS), { faces: 'x' });
    b.at(112, TY, 10, 270, () => b.stairs({ w: 8, n: 13, rise: 0.2, run: 0.36, rails: [-2.4, 2.4], hubba: true, style: T, hubbaStyle: stone2 }));
    b.at(135, GY - 0.02, -20, 0, () => b.bank({ w: 20, len: 6, h: 2.62, back: false, style: stone, sideStyle: stone2 }));
    b.at(135, GY - 0.02, 40, 180, () => b.bank({ w: 20, len: 6, h: 2.62, back: false, style: stone, sideStyle: stone2 }));
    b.at(153.6, TY, 10, 90, () => b.quarter({ w: 34, R: 3, h: 2.4, deck: 1.2, style: { c: 0xd9ab6e, mat: MAT.CONCRETE }, deckStyle: stone, sideStyle: stone2 }));
    for (const [x, z, h, cap] of [[114.5, -11.5, 6.5, true], [114.5, 31.5, 4.2, false], [156, -12.4, 5, false], [156, 32.4, 7, true], [113.6, 4, 5.6, true], [113.6, 16.2, 5.6, true]]) column(b, x, TY, z, h, Math.round(x + z * 3), cap);
    b.box(112.6, TY + 6.4, 2.8, 114.8, TY + 7.3, 17.4, stone2);
    for (let z = 3.6; z < 17; z += 1.7) b.box(112.56, TY + 6.6, z, 112.62, TY + 7.1, z + 0.8, paint(z % 3.4 < 1.7 ? LAPIS : TERRA), { faces: 'x' });
    const fallen = (p, q) => {                                 // a column lying down, to grind
      b.tube([p, q], 0.36, { c: STONE, mat: MAT.CONCRETE, solid: false }, { seg: 10 });
      const n = Math.floor(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.6);
      for (let i = 1; i < n; i++) { const a = [0, 1, 2].map((j) => lerp(p[j], q[j], i / n - 0.004)), c = [0, 1, 2].map((j) => lerp(p[j], q[j], i / n + 0.004)); b.tube([a, c], 0.385, paint(shade(STONE, 0.76)), { seg: 10, caps: false }); }
      b.edge([[p[0], p[1] + 0.37, p[2]], [q[0], q[1] + 0.37, q[2]]], { kind: 'rail' });
    };
    fallen([127, TY + 0.34, -8], [127, TY + 0.34, 8]);
    fallen([140, TY + 0.34, 28], [150, TY + 0.34, 20]);
    fallen([96, GY + 0.34, -26], [112, GY + 0.34, -34]);
    for (const [x, z, len, yaw] of [[134, -9, 8, 90], [121, 25, 7, 0]]) b.at(x, TY, z, yaw, () => b.ledge({ w: 1.2, h: 0.5, len, style: stone2, trim: TURQ }));
    b.at(139, TY, 10, 90, () => b.funbox({ w: 4.5, h: 0.6, up: 2, top: 3, down: 2, side: 0.9, style: stone, ledge: true }));
    for (const [x, z] of [[116, -12.5], [116, 32.5], [150, -12.5]]) brazier(b, x, TY, z);
    for (const [x, z, h] of [[104, -24, 7.5], [165, 40, 8.5], [101, 42, 6.5], [166, -16, 7]]) b.at(x, g(x, z) - 0.05, z, () => palm(b, { h, seed: Math.round(x + z), lean: 0.8 }));
    // ---------------------------------------------------------------- the catapult back to the top
    const CX = 0, CZ = -208.6, PV = [0, GY + 3.2, -203];
    b.cyl(CX, GY - 0.3, CZ, 2.6, GY + 0.04, 2.6, 22, { c: 0x8a6a44, mat: MAT.WOOD });
    for (const s of [-1, 1]) { b.box(s * 1.35 - 0.18, GY, -203.3, s * 1.35 + 0.18, GY + 3.5, -202.7, { c: WOOD, mat: MAT.WOOD }); b.tube([[s * 1.35, GY + 3.2, -203], [s * 1.35, GY, -199.6]], 0.16, { c: WOOD, mat: MAT.WOOD, solid: false }, { seg: 5 }); b.box(s * 1.55 - 0.2, GY - 0.2, -207, s * 1.55 + 0.2, GY + 0.22, -198.6, { c: 0x74502e, mat: MAT.WOOD }); }
    b.tube([[-1.6, GY + 3.2, -203], [1.6, GY + 3.2, -203]], 0.16, bronze, { seg: 6 });
    b.at(-5.8, GY, -206.5, 25, () => board(b, 'UP YOU GO', 0.13, TERRA));
    for (const x of [-4, 4]) brazier(b, x, GY, -212);
    const thrower = new Herd(arm(), 1, { name: 'catapult', hip: 1 }); k.add(thrower.mesh); k.onDispose(() => thrower.dispose());
    let wait = 0, swing = 9;
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; swing += dt;
      const inside = Math.hypot(p[0] - k.x - CX, p[2] - k.z - CZ) < 2.3 && p[1] < GY + 1.6 && (sk.mode === 'ground' || sk.mode === 'foot' && !sk.foot?.horse) && swing > 3;
      wait = inside ? wait + dt : 0; if (wait < 0.45) return;
      wait = 0; swing = 0;
      const tz = k.z + PZ - 1.5, tx = k.x, d = Math.hypot(tx - p[0], tz - p[2]) || 1, [vh, vy] = lob(p[1] + 0.4, TOP + 1.6, d - 1.5, 2.9, sk.grav || 1);
      sk.f[0] = (tx - p[0]) / d; sk.f[1] = 0; sk.f[2] = (tz - p[2]) / d;
      if (sk.fling((tx - p[0]) / d * vh, vy, (tz - p[2]) / d * vh)) { sk.shot = { x: tx, z: tz, r: 2.5, vh, t: 0, name: 'The Great Pyramid' }; c.sound?.('boing', { speed: 22 }); c.toast?.('Special delivery to the top!'); c.kick?.(0.4); }
    });
    // ---------------------------------------------------------------- the dry, cracked floor, rocks and plants
    cracks(b, (x, z) => inLakebed(x, z) && !(Math.abs(x) < 8.2 && z > FOOT - 1 && z < 150) && !inPool(x, z, 1.2) && !(x > 104 && x < 166 && z > -24 && z < 44) && !(Math.abs(x) < 68 && z < FOOT + 1));
    const clear = (x, y, z) => !inLakebed(x, z) && !(Math.abs(x) < 74 && z < -50) && !(x > 92 && x < 176 && z > -45 && z < 55) && !(Math.abs(x) < 34 && z > 125 && z < 205) && !(Math.abs(x) < 16 && z < -190);
    k.scatter(46, { inland: 22, keep: clear }).forEach(([x, y, z], i) => b.at(x, y - 0.15, z, i * 47, () => rock(b, { r: 0.8 + (i % 5) * 0.45, seed: i + 2, c: i % 2 ? 0xc8915c : 0xb07a4c })));
    k.scatter(60, { inland: 20, keep: clear }).forEach(([x, y, z], i) => b.at(x, y - 0.05, z, i * 71, () => (i % 3 ? shrub(b, { r: 0.6 + (i % 4) * 0.2, h: 0.5 + (i % 3) * 0.15, seed: i, c: 0xa79a5a }) : agave(b, { r: 0.9 + (i % 2) * 0.4, seed: i }))));
    // ---------------------------------------------------------------- camels
    const herd = new Herd(camel(), 10, { name: 'camels', hip: 1.62, tail: -1.1, neck: 1.2 }); k.add(herd.mesh); k.onDispose(() => herd.dispose());
    const CAR = { x: -118, z: -6, rx: 40, rz: 66, w: 0.026 }, cloth = [0xd9453c, 0x2f52a6, 0x25b3a6, 0xf3a23a, 0x8a4b9a, 0xe8d0a0, 0x3d8a4a];
    const resting = [[-19.6, 27.5, 1.55], [-19, 20, 1.1], [31, 21, -2.2]];
    let camT = 0, bumped = 0;
    k.onStep((dt, c) => {
      bumped -= dt; const sk = c.sk; if (bumped > 0 || sk.mode !== 'ground' || sk.p[1] > GY + 2) return;
      for (let i = 0; i < 7; i++) {
        const a = CAR.w * camT + i * 0.1, x = k.x + CAR.x + Math.cos(a) * CAR.rx, z = k.z + CAR.z + Math.sin(a) * CAR.rz, dx = sk.p[0] - x, dz = sk.p[2] - z, d = Math.hypot(dx, dz);
        if (d < 1.5) { sk.v[0] += dx / (d || 1) * 3.5; sk.v[2] += dz / (d || 1) * 3.5; c.toast?.(i % 2 ? 'Mwaaaa.' : 'The camel is not impressed.'); c.sound?.('boing', { speed: 4 }); bumped = 3; break; }
      }
    });
    // ---------------------------------------------------------------- tumbleweeds
    const weeds = new Herd(weed(), 14, { name: 'tumbleweeds' }); k.add(weeds.mesh); k.onDispose(() => weeds.dispose());
    const LANES = [-46, -28, -10, 48, 66, 86, 104, 124, 142, 204, -214, -230, 58, 98];
    // ---------------------------------------------------------------- the sandworm
    const N = 24, seg = new Herd(wormSegment(), N, { name: 'worm' }), head = new Herd(wormHead(), 1, { name: 'worm-head' }), tip = new Herd(wormTail(), 1, { name: 'worm-tail' }), dust = new Herd(puff(), 44, { name: 'worm-dust' });
    for (const h of [seg, head, tip, dust]) { k.add(h.mesh); k.onDispose(() => h.dispose()); }
    const PATHS = [[-214, -14, 1.57], [-176, 82, 0.45], [-196, 30, 2.55], [-150, -104, -0.95]];
    const RW = 15, OM = 0.55, STEP = 0.148, PERIOD = 25;
    const wormAt = (t) => { const n = Math.floor(t / PERIOD), [x, z, yaw] = PATHS[n % PATHS.length]; return { x, z, yaw, fx: Math.sin(yaw), fz: Math.cos(yaw), u: (t - n * PERIOD) * OM - 0.45, n, base: g(x, z) }; };
    /** Where the piece at angle u of the arc is, in island coordinates. */
    const piece = (W, u) => { const d = RW * (1 - Math.cos(u)); return [W.x + W.fx * d, W.base - 2.5 + RW * Math.sin(u), W.z + W.fz * d]; };
    const seen = (u) => u > -0.3 && u < Math.PI + 0.3;
    let wormT = 0, told = -1, flung = 0;
    k.onStep((dt, c) => {
      flung -= dt; const sk = c.sk, W = wormAt(wormT), lx = sk.p[0] - k.x, lz = sk.p[2] - k.z;
      if (told !== W.n && W.u < 0.1 && Math.hypot(lx - W.x, lz - W.z) < 70) { told = W.n; c.toast?.('The ground is rumbling...'); c.kick?.(0.3); }
      if (flung > 0 || sk.mode === 'bail' || sk.foot?.horse || sk.mode === 'air') return;
      for (let i = 0; i <= N; i += 2) {
        const u = W.u - i * STEP; if (!seen(u)) continue;
        const p = piece(W, u); if (Math.hypot(lx - p[0], lz - p[2]) > 3.4 || Math.abs(sk.p[1] + 1 - p[1]) > 3.6) continue;
        flung = 4; if (sk.foot) { sk.v[1] = 15; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = sk.p[1]; } else { sk._launch?.(false); sk.v[1] = 15; }
        c.toast?.('Worm!'); c.sound?.('boing', { speed: 14 }); c.kick?.(0.5); break;
      }
    });
    // ---------------------------------------------------------------- the cat opens an eye
    const look = new Herd(eyes(), 1, { name: 'cat-eyes' }); k.add(look.mesh); k.onDispose(() => look.dispose());
    let awake = 0, spoke = 0;                                  // 1: something to say, 2: said
    k.onStep((dt, c) => { if (spoke === 1) { spoke = 2; c.toast?.('The Great Cat opens one eye. Then the other.'); } });
    // ---------------------------------------------------------------- the golden doughnuts
    k.secret('ridge', [wAt(24) - 1.4, 25.6, PZ + wAt(24) + 0.5]);
    k.secret('mirage', [0, GY + 4.3, 25]);
    k.secret('catnap', [cx, GY + 17.6, cz]);
    // ---------------------------------------------------------------- everything that moves
    k.onLife((dt, t, c) => {
      camT = t; wormT = t;
      let n = 0;
      for (let i = 0; i < 7; i++) {
        const a = CAR.w * t + i * 0.1, x = CAR.x + Math.cos(a) * CAR.rx, z = CAR.z + Math.sin(a) * CAR.rz;
        herd.set(n++, k.x + x, g(x, z), k.z + z, Math.atan2(-Math.sin(a) * CAR.rx, Math.cos(a) * CAR.rz), { phase: i * 1.7, rate: 3.1, amp: 0.55, scale: i === 6 ? 0.66 : 1, tint: cloth[i % cloth.length] });
      }
      resting.forEach(([x, z, yaw], i) => herd.set(n++, k.x + x, g(x, z), k.z + z, yaw, { phase: i * 2.6, rate: 2, amp: 0.1, tint: cloth[(i + 3) % cloth.length] }));
      herd.flush(n);
      mint.set(0, k.x + 24.95, GY, k.z + 29, -Math.PI / 2 + Math.sin(t * 0.4) * 0.3, { rate: 2.4, amp: 0.2, tint: 0xe8a040 }); mint.flush(1);
      let m = 0;
      LANES.forEach((z, i) => {
        const sp = 2.6 + (i % 4) * 0.8, span = 250 + (i % 3) * 30, along = (t * sp + i * 97) % span, x = -span / 2 + along, wz = z + Math.sin(t * 0.6 + i) * 2.4, hop = Math.abs(Math.sin(along * 0.55 + i)) * 0.45;
        if ((x > 104 && x < 166 && wz > -22 && wz < 42) || (Math.abs(x) < 66 && wz < FOOT)) return;
        weeds.set(m++, k.x + x, g(x, wz) + 0.5 + hop, k.z + wz, Math.PI / 2, { pitch: -along / 0.55, scale: 0.8 + (i % 3) * 0.25, amp: 0 });
      });
      weeds.flush(m);
      const W = wormAt(t);
      let ns = 0;
      for (let i = 1; i <= N; i++) { const u = W.u - i * STEP; if (!seen(u)) continue; const p = piece(W, u); seg.set(ns++, k.x + p[0], p[1], k.z + p[2], W.yaw, { pitch: Math.PI / 2 - u, scale: 1 - Math.max(0, i - 16) * 0.035, amp: 0 }); }
      seg.flush(ns);
      const one = (herdX, u, extra) => { if (seen(u)) { const p = piece(W, u); herdX.set(0, k.x + p[0], p[1], k.z + p[2], W.yaw, { pitch: Math.PI / 2 - u, amp: 0, ...extra }); herdX.flush(1); } else herdX.flush(0); };
      one(head, W.u + 0.03, { scale: 1.05 + Math.sin(t * 6) * 0.015 });
      one(tip, W.u - (N + 1) * STEP, { scale: 0.72 });
      let nd = 0;
      const over = (u0) => W.u > u0 - 0.15 && W.u - N * STEP < u0 + 0.15;     // is some of the worm passing that spot?
      for (const [u0, at] of [[0.05, 0], [Math.PI - 0.05, 2 * RW]]) {
        if (!over(u0)) continue;
        const bx = W.x + W.fx * at, bz = W.z + W.fz * at, by = g(bx, bz);
        for (let i = 0; i < 22; i++) { const age = (t * 0.8 + i / 22 + i * i * 0.013) % 1, a = i * 2.4, rr = 2 + age * 4.5; dust.set(nd++, k.x + bx + Math.cos(a) * rr, by + Math.sin(age * Math.PI) * (1.6 + i % 3), k.z + bz + Math.sin(a) * rr, a, { scale: (1 - age) * (0.9 + (i % 4) * 0.3), amp: 0 }); }
      }
      dust.flush(nd);
      const near = Math.hypot(c.p[0] - k.x, c.p[2] - k.z - 150) < 22;
      awake = near ? awake + dt : 0;
      const open = awake > 1.2 && (awake % 9) < 3.4;
      if (open) { look.set(0, k.x, GY + 19.38, k.z + 170 - 16.35, Math.PI, { amp: 0 }); look.flush(1); if (!spoke && awake > 7) spoke = 1; } else look.flush(0);     // not so soon that it talks over what she is saying
      if (!near) spoke = 0;
      const s = swing < 0.22 ? 0.5 - swing / 0.22 * 1.55 : swing < 1.4 ? -1.05 : lerp(-1.05, 0.5, smoothstep(1.4, 2.8, swing));
      thrower.set(0, k.x + PV[0], PV[1], k.z + PV[2], 0, { pitch: swing > 3 ? 0.5 : s, amp: 0 }); thrower.flush(1);
    });
    // wading: the water is shallow, but it drags
    let wet = false;
    k.onStep((dt, c) => {
      const sk = c.sk, inside = sk.mode !== 'air' && sk.p[1] < GY + 0.3 && inPool(sk.p[0] - k.x, sk.p[2] - k.z);
      if (inside && !wet) { c.sound?.('splash', { speed: sk.speed }); if (sk.speed > 4) c.toast?.('Splash!'); }
      wet = inside;
      if (inside && sk.mode === 'ground') { const f = Math.max(0, 1 - 1.5 * dt); if (Math.hypot(sk.v[0], sk.v[2]) > 3) { sk.v[0] *= f; sk.v[2] *= f; } }
    });
  },
});
