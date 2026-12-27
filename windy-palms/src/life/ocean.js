// Who lives out in the open sea: patches of jellyfish, shoals of squid, and the rare ones, each in its own water. All
// invented or drawn from memory with a free hand. It also keeps the list of which of them the player has met.
import { SMALL, inReach } from '../core/spear.js';
import { Group } from '../../vendor/three.min.js';
import { Shape, Batch, LAMP } from './shape.js';
import { material, SPEC } from './deep.js';
import { seabed } from '../world/isle.js';
import { REEF, CRACK, PEAKS, BRINE, VENTS } from '../world/seafloor.js';
import { WATER_Y } from '../world/layout.js';
import { rng, TAU, lerp, clamp } from '../core/math.js';

const WAG = 1, FLAP = 2, PULSE = 3, FLUKE = 4, GLOW = LAMP.ALWAYS;
const ring = (n, r, y, wob = 0) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n, q = r * (1 + (i % 2 ? wob : -wob)); return [q * Math.cos(a), y, q * Math.sin(a)]; });
const eyes = (s, x, y, z, r, white = 0xf4f8ff, part) => { for (const e of [1, -1]) { s.with({ c: white, lamp: GLOW, ...(part !== undefined && { part }) }, () => s.at(e * x, y, z, () => s.ball(r, r, r, 7, 5))); s.with({ c: 0x101018, ...(part !== undefined && { part }) }, () => s.at(e * (x + r * 0.68), y, z + r * 0.3, () => s.ball(r * 0.55, r * 0.55, r * 0.55, 6, 4))); } };
const make = (style, fn) => { const s = new Shape(style); fn(s); return s; };
/** A ribbon hanging or trailing through the points, w wide. */
const strand = (s, pts, w) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], k = w * (1 - i / pts.length); s.leaf([[a[0] - k, a[1], a[2]], [a[0] + k, a[1], a[2]], [b[0] + k * 0.7, b[1], b[2]], [b[0] - k * 0.7, b[1], b[2]]]); } };
const hang = (x, z, len, n, wave) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin(i * 1.3 + x * 5) * wave * i / n, -len * i / n, z + Math.cos(i * 1.1 + z * 5) * wave * i / n]);

// ------------------------------------------------------------------------------------------------ jellies (see-through)

const bell = (s, r, h, c, wob = 0.04, n = 12) => s.with({ c }, () => s.stack([ring(n, r * 0.96, 0, wob), ring(n, r, h * 0.3), ring(n, r * 0.78, h * 0.68), ring(n, r * 0.36, h * 0.94)], { top: true }));
const moon = () => make({ part: PULSE, gloss: 0.9 }, (s) => {
  bell(s, 0.5, 0.32, 0xc8d8ff); s.with({ c: 0xff8ad0, lamp: GLOW }, () => { for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; s.at(Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17, () => s.cyl(0, 0.03, 0.11, 0.11, 8, { caps: false })); } });
  s.with({ c: 0xe0e8ff }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; strand(s, hang(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.35, 2, 0.05), 0.012); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; strand(s, hang(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.6, 4, 0.09), 0.05); } });
});
const nettle = () => make({ part: PULSE, gloss: 0.8 }, (s) => {
  bell(s, 0.55, 0.46, 0xff9a3c, 0.06, 16); s.with({ c: 0xc9481e }, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; s.leaf([[0, 0.47, 0], [Math.cos(a - 0.12) * 0.5, 0.2, Math.sin(a - 0.12) * 0.5], [Math.cos(a + 0.12) * 0.5, 0.2, Math.sin(a + 0.12) * 0.5]]); } });
  s.with({ c: 0xd9621f }, () => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; strand(s, hang(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 2 + (i % 3) * 0.6, 7, 0.22), 0.022); } });
  s.with({ c: 0xffd0a0 }, () => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.7; strand(s, hang(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 1.6, 6, 0.26), 0.11); } });
});
const mane = () => make({ part: PULSE, gloss: 0.8 }, (s) => {
  bell(s, 1.6, 0.9, 0xd9503a, 0.09, 16); s.with({ c: 0xffb04a, lamp: GLOW }, () => s.at(0, 0.3, 0, () => s.ball(0.6, 0.25, 0.6, 10, 5)));
  s.with({ c: 0xff7a3a }, () => { for (let i = 0; i < 34; i++) { const a = i * 2.4, d = 0.35 + (i % 5) * 0.25; strand(s, hang(Math.cos(a) * d, Math.sin(a) * d, 4 + (i % 7) * 0.9, 9, 0.6), 0.035); } });
  s.with({ c: 0xffc89a }, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; strand(s, hang(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 3, 7, 0.45), 0.3); } });
});
const comb = () => make({ part: PULSE, gloss: 0.95 }, (s) => {
  s.with({ c: 0xbfe8ff }, () => s.at(0, 0.3, 0, () => s.ball(0.24, 0.4, 0.24, 10, 7)));
  const hue = [0xff4f8b, 0xffd23f, 0x57ff9a, 0x4fd8ff, 0x9a6aff, 0xff7a3a, 0x35f0d0, 0xff8ad8];
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; s.with({ c: hue[k], lamp: GLOW }, () => { for (let i = 0; i < 4; i++) { const y = -0.02 + i * 0.17, q = 0.255 * Math.sqrt(Math.max(0.15, 1 - ((y - 0.26) / 0.42) ** 2)); s.at(Math.cos(a) * q, y, Math.sin(a) * q, () => s.ball(0.02, 0.05, 0.02, 4, 3)); } }); }
});
const angel = () => make({ part: FLAP, gloss: 0.9 }, (s) => {
  s.with({ c: 0xcfeaff, part: 0 }, () => s.body([[-0.3, 0.02, -0.02, 0.02], [0, 0.09, -0.09, 0.09], [0.18, 0.07, -0.07, 0.07], [0.27, 0.09, -0.08, 0.09]], { r: 0.07 }));
  s.with({ c: 0xff7a3a, lamp: GLOW, part: 0 }, () => s.at(0, 0, 0.04, () => s.ball(0.045, 0.045, 0.08, 6, 4)));
  s.with({ c: 0xdff4ff }, () => { for (const e of [1, -1]) s.leaf([[e * 0.07, 0, 0.12], [e * 0.34, 0, 0.14], [e * 0.3, 0, -0.04], [e * 0.07, 0, -0.02]]); });
});
const glassSquid = () => make({ part: WAG, gloss: 0.9 }, (s) => {
  s.with({ c: 0xbfe0ff }, () => s.body([[-0.5, 0.12, -0.12, 0.12], [0.1, 0.36, -0.36, 0.36], [0.62, 0.2, -0.2, 0.2], [0.95, 0.02, -0.02, 0.02]], { r: 0.3 }));
  s.with({ c: 0xff8a3a, lamp: GLOW }, () => s.at(0, 0, 0.1, () => s.ball(0.06, 0.07, 0.2, 7, 5)));
  s.with({ c: 0xd8f0ff }, () => { for (const e of [1, -1]) s.leaf([[0, 0, 0.95], [e * 0.34, 0, 0.66], [0, 0, 0.5]]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.rod([Math.cos(a) * 0.08, Math.sin(a) * 0.08, -0.5], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.95], 0.012); } });
  eyes(s, 0.2, 0.04, -0.34, 0.13, 0xfff0c0, 0);
});
const barreleye = () => make({ part: WAG, gloss: 0.9 }, (s) => {
  s.with({ c: 0x4a4668 }, () => s.body([[-0.55, 0.02, -0.02, 0.02], [-0.1, 0.16, -0.2, 0.16], [0.2, 0.19, -0.22, 0.08]], { r: 0.1 }));
  s.with({ c: 0x8fd0ff, part: 0 }, () => s.at(0, 0.05, 0.34, () => s.ball(0.21, 0.22, 0.24, 12, 8)));
  s.with({ c: 0x4dff6a, lamp: GLOW, part: 0 }, () => { for (const e of [1, -1]) s.at(e * 0.075, 0.08, 0.34, () => s.cyl(-0.05, 0.13, 0.055, 0.075, 8)); });
  s.with({ c: 0x3a3658 }, () => { s.leaf([[0, 0, -0.52], [0, 0.2, -0.82], [0, -0.2, -0.82]]); for (const e of [1, -1]) s.leaf([[e * 0.14, -0.14, 0.1], [e * 0.42, -0.3, -0.12], [e * 0.14, -0.18, -0.14]]); });
});

// ------------------------------------------------------------------------------------------------ squid

const squidlike = (L, r, skin, pale, long, eye) => make({ part: WAG, gloss: 0.6 }, (s) => {
  s.with({ c: skin }, () => s.body([[-L * 0.12, r * 0.7, -r * 0.7, r * 0.7], [L * 0.12, r, -r, r], [L * 0.36, r * 0.7, -r * 0.7, r * 0.7], [L * 0.52, r * 0.04, -r * 0.04, r * 0.04]], { r: r * 0.8 }));
  s.with({ c: pale }, () => { for (const e of [1, -1]) s.leaf([[0, 0, L * 0.53], [e * r * 2.2, 0, L * 0.35], [0, 0, L * 0.24]]); s.body([[-L * 0.24, r * 0.55, -r * 0.55, r * 0.55], [-L * 0.12, r * 0.68, -r * 0.68, r * 0.68]], { r: r * 0.4 }); });
  s.with({ c: skin }, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * r * 0.45, y = Math.sin(a) * r * 0.45; s.rod([x, y, -L * 0.22], [x * 1.9, y * 1.9, -L * 0.36], r * 0.09); s.rod([x * 1.9, y * 1.9, -L * 0.36], [x * 1.4 + Math.sin(i * 2) * r * 0.5, y * 1.4, -L * 0.52], r * 0.06); } });
  if (long) s.with({ c: pale }, () => { for (const e of [1, -1]) { s.rod([e * r * 0.3, 0, -L * 0.22], [e * r * 0.9, -r * 0.4, -L * 0.62], r * 0.07); s.rod([e * r * 0.9, -r * 0.4, -L * 0.62], [e * r * 0.5, -r * 0.2, -L * 0.92], r * 0.06); s.at(e * r * 0.5, -r * 0.2, -L * 0.94, () => s.ball(r * 0.28, r * 0.12, r * 0.6, 7, 4)); } });
  eyes(s, r * 0.78, r * 0.2, -L * 0.16, r * eye, 0xfff4c8, 0);
});
const squid = () => squidlike(1.3, 0.16, 0xf29a86, 0xffd8c8, false, 0.55);
const giant = () => squidlike(13, 0.95, 0xb8323c, 0xf0b0a0, true, 0.62);
const vampire = () => make({ part: PULSE, gloss: 0.5 }, (s) => {
  s.with({ c: 0x6a1420 }, () => s.at(0, 0.22, 0, () => s.ball(0.34, 0.46, 0.34, 12, 8)));
  const tip = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; tip.push([Math.cos(a) * 0.78, -0.62, Math.sin(a) * 0.78]); }
  s.with({ c: 0x4a0c18 }, () => { for (let i = 0; i < 8; i++) { const a = tip[i], b = tip[(i + 1) % 8]; s.leaf([[0, 0.02, 0], a, [(a[0] + b[0]) * 0.34, -0.42, (a[2] + b[2]) * 0.34], b]); } });
  s.with({ c: 0x6fd8ff, lamp: GLOW }, () => { for (const p of tip) s.at(p[0], p[1], p[2], () => s.ball(0.045, 0.045, 0.045, 5, 3)); for (const e of [1, -1]) s.at(e * 0.27, 0.24, 0.22, () => s.ball(0.11, 0.11, 0.11, 8, 6)); });
  s.with({ c: 0x8a2030, part: FLAP }, () => { for (const e of [1, -1]) s.leaf([[e * 0.22, 0.5, 0], [e * 0.66, 0.66, 0], [e * 0.3, 0.3, 0]]); });
});
const octopus = () => make({ part: PULSE, gloss: 0.6 }, (s) => {
  s.with({ c: 0xd9603a }, () => s.at(0, 0.55, -0.12, { pitch: -0.3 }, () => s.ball(0.42, 0.58, 0.46, 12, 8)));
  s.with({ c: 0xc04a2a }, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = Math.cos(a), q = Math.sin(a); let p = [c * 0.2, 0.2, q * 0.2]; [[0.62, -0.1], [1.05, -0.2], [1.38, -0.12], [1.5, 0.08], [1.38, 0.2]].forEach(([d, y], k) => { const n = [c * d + Math.sin(i * 3 + k) * 0.1, y, q * d]; s.rod(p, n, 0.11 - k * 0.018); p = n; }); } });
  eyes(s, 0.24, 0.5, 0.22, 0.11, 0xffe9a0);
});

// ------------------------------------------------------------------------------------------------ fish, sharks and great beasts

/** A body from tail to nose along z. st: [z, half width, bottom, top]. */
const hull = (s, c, st, r) => s.with({ c }, () => s.body(st, { r }));
const manta = () => make({ part: FLAP, gloss: 0.5 }, (s) => {
  hull(s, 0x23304a, [[-1.1, 0.12, -0.08, 0.1], [-0.3, 0.55, -0.2, 0.3], [0.7, 0.55, -0.22, 0.26], [1.15, 0.36, -0.14, 0.14]], 0.2);
  for (const e of [1, -1]) { s.with({ c: 0x23304a }, () => s.leaf([[e * 0.4, 0.08, 0.95], [e * 2.1, 0.05, 0.35], [e * 3.6, 0, -0.5], [e * 1.8, 0.02, -0.55], [e * 0.4, 0.05, -0.8]])); s.with({ c: 0xdfe8f0 }, () => s.leaf([[e * 0.4, -0.04, 0.9], [e * 2.0, -0.04, 0.3], [e * 2.6, -0.05, -0.25], [e * 0.4, -0.08, -0.7]])); s.with({ c: 0x23304a, part: 0 }, () => s.body([[1.1, 0.07, -0.1, 0.05], [1.65, 0.03, -0.2, -0.02]], { r: 0.04 })); s.with({ c: 0xdfe8f0, part: 0 }, () => s.at(e * 0.42, 0.05, 1.05, () => s.ball(0.07, 0.07, 0.07, 6, 4))); }
  s.with({ c: 0x1a2236, part: 0 }, () => s.rod([0, 0, -1], [0, 0.05, -3.4], 0.035));
});
const mola = () => make({ part: WAG, gloss: 0.6 }, (s) => {
  hull(s, 0x9ab0c0, [[-0.95, 0.14, -0.9, 0.9], [-0.4, 0.3, -1.15, 1.15], [0.5, 0.28, -0.9, 0.9], [1.05, 0.08, -0.25, 0.3]], 0.3);
  s.with({ c: 0x6a8294 }, () => { s.leaf([[0, 0.9, -0.2], [0, 2.3, -1.15], [0, 0.95, -0.85]]); s.leaf([[0, -0.9, -0.2], [0, -2.3, -1.15], [0, -0.95, -0.85]]); s.leaf([[0, 0.85, -0.98], [0, 0.3, -1.25], [0, -0.3, -1.25], [0, -0.85, -0.98]]); });
  eyes(s, 0.22, 0.22, 0.62, 0.11); s.with({ c: 0x50606e }, () => s.at(0, -0.02, 1.08, () => s.ball(0.07, 0.11, 0.05, 6, 4)));
});
const whaleshark = () => make({ part: WAG, gloss: 0.5 }, (s) => {
  hull(s, 0x3a5a74, [[-5.6, 0.1, -0.1, 0.12], [-3.4, 0.6, -0.55, 0.65], [0, 1.45, -1.15, 1.2], [3.4, 1.4, -0.95, 0.95], [5.6, 1.15, -0.5, 0.45], [6.1, 0.8, -0.3, 0.25]], 0.6);
  s.with({ c: 0x2f4a62 }, () => { s.leaf([[0, 0, -5.4], [0, 2.6, -7.6], [0, 0.1, -6.6], [0, -1.5, -7.2]]); s.leaf([[0, 1.1, -0.2], [0, 2.7, -1.6], [0, 0.95, -1.9]]); for (const e of [1, -1]) s.leaf([[e * 1.3, -0.6, 1.6], [e * 3.6, -1.3, -0.4], [e * 1.2, -0.75, -0.1]]); });
  s.with({ c: 0xe8f4ff }, () => { for (let i = 0; i < 70; i++) { const z = -3.6 + (i * 0.617 % 1) * 8, a = 0.35 + (i * 0.381 % 1) * 2.4, w = z > 3.4 ? 1.36 : z < -1 ? 0.95 + z * 0.1 : 1.4, h = z > 3.4 ? 0.93 : z < -1 ? 0.95 + z * 0.1 : 1.16; s.at(Math.cos(a) * w * 0.99, Math.sin(a) * h * 0.99, z, () => s.ball(0.09, 0.09, 0.11, 4, 3)); } });
  eyes(s, 1.02, 0.02, 5.4, 0.13);
});
const turtleBits = (s, k) => {
  s.with({ c: 0x5a6a34 }, () => s.at(0, 0.14 * k, -0.05 * k, () => s.ball(0.62 * k, 0.3 * k, 0.82 * k, 12, 7))); s.with({ c: 0x8a9a4a }, () => { for (const [x, z] of [[0, 0], [0, 0.42], [0, -0.42], [0.33, 0.2], [-0.33, 0.2], [0.33, -0.24], [-0.33, -0.24]]) s.at(x * k, (0.41 - x * x * 0.3 - z * z * 0.14) * k, z * k, () => s.ball(0.17 * k, 0.05 * k, 0.2 * k, 6, 3)); });
  s.with({ c: 0xd9d0a0 }, () => s.at(0, 0.03 * k, -0.05 * k, () => s.ball(0.54 * k, 0.16 * k, 0.72 * k, 10, 5)));
  s.with({ c: 0x8aa86a, part: FLAP }, () => { for (const e of [1, -1]) { s.leaf([[e * 0.45 * k, 0.05 * k, 0.5 * k], [e * 1.45 * k, 0, 0.15 * k], [e * 1.2 * k, 0, -0.02 * k], [e * 0.5 * k, 0.04 * k, 0.16 * k]]); s.leaf([[e * 0.35 * k, 0.04 * k, -0.6 * k], [e * 0.8 * k, 0, -1.05 * k], [e * 0.45 * k, 0.03 * k, -0.95 * k]]); } });
  s.with({ c: 0x8aa86a }, () => s.at(0, 0.12 * k, 0.98 * k, () => s.ball(0.2 * k, 0.17 * k, 0.28 * k, 9, 6))); eyes(s, 0.13 * k, 0.18 * k, 1.1 * k, 0.05 * k);
};
const turtle = () => make({ part: 0, gloss: 0.5 }, (s) => turtleBits(s, 1));
const garden = () => make({ part: 0, gloss: 0.5 }, (s) => {
  turtleBits(s, 4.2);
  const hue = [0xff6f91, 0xffd166, 0xb56cff, 0x4ecdc4, 0xff9f45];
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 16), x = Math.cos(a) * d * 2.1, z = Math.sin(a) * d * 2.8 - 0.2, y = 1.55 - d * d * 0.75, h = 0.6 + (i % 4) * 0.35; s.with({ c: hue[i % 5] }, () => { s.rod([x, y - 0.2, z], [x, y + h, z], 0.09); s.rod([x, y + h * 0.4, z], [x + 0.45, y + h * 0.8, z], 0.06); }); s.with({ c: i % 3 ? 0x8affe0 : 0xffd23f, lamp: GLOW }, () => s.at(x, y + h + 0.14, z, () => s.ball(0.19, 0.19, 0.19, 7, 5))); }
});
const bluewhale = () => make({ part: FLUKE, gloss: 0.45 }, (s) => {
  hull(s, 0x3f6a94, [[-12, 0.14, -0.2, 0.2], [-8, 0.8, -0.8, 0.9], [-2, 2.2, -2, 1.9], [5, 2.5, -2.3, 1.85], [10, 2, -1.9, 1.35], [13.2, 0.9, -0.9, 0.55]], 1.2);
  s.with({ c: 0xb8d0e0 }, () => s.body([[-6, 0.5, -1.35, -0.9], [2, 1.9, -2.35, -1.3], [10, 1.6, -2.05, -1.1], [12.6, 0.6, -1.1, -0.6]], { r: 0.4 }));
  s.with({ c: 0x34587c }, () => { s.leaf([[0, 0, -11.6], [4.2, 0, -14.6], [0.4, 0, -13.2], [-4.2, 0, -14.6]]); s.leaf([[0, 1.3, -6], [0, 2.3, -7.6], [0, 0.95, -8]]); for (const e of [1, -1]) s.leaf([[e * 2.2, -1.1, 6], [e * 5.4, -2.6, 2.6], [e * 2.2, -1.5, 3.8]]); });
  eyes(s, 2.02, -0.4, 9.2, 0.19);
});
const narwhal = () => make({ part: FLUKE, gloss: 0.55 }, (s) => {
  hull(s, 0xa8b8c4, [[-2.2, 0.06, -0.08, 0.08], [-1.2, 0.3, -0.3, 0.3], [0.4, 0.55, -0.5, 0.5], [1.6, 0.46, -0.42, 0.46], [2.1, 0.22, -0.22, 0.24]], 0.3);
  s.with({ c: 0x50606e }, () => { for (let i = 0; i < 18; i++) { const z = -1 + (i * 0.618 % 1) * 2.6; s.at((i % 2 ? 1 : -1) * 0.24 * (i % 3 / 2), 0.46 - Math.abs(z - 0.4) * 0.12, z, () => s.ball(0.11, 0.05, 0.14, 5, 3)); } s.leaf([[0, 0, -2.1], [0.75, 0, -2.75], [0.08, 0, -2.45], [-0.75, 0, -2.75]]); for (const e of [1, -1]) s.leaf([[e * 0.46, -0.25, 0.9], [e * 1.05, -0.55, 0.45], [e * 0.45, -0.34, 0.5]]); });
  s.with({ c: 0xfff4dc, part: 0 }, () => { for (let i = 0; i < 9; i++) s.rod([Math.sin(i * 1.7) * 0.02, 0.06, 2.05 + i * 0.2], [Math.sin((i + 1) * 1.7) * 0.02, 0.06, 2.25 + i * 0.2], 0.055 - i * 0.005); });
  eyes(s, 0.38, -0.02, 1.7, 0.06);
});
export const shark = (c, belly, snout) => (s) => {
  hull(s, c, [[-1.6, 0.04, -0.07, 0.09], [-0.7, 0.25, -0.26, 0.3], [0.4, 0.4, -0.36, 0.42], [1.3, 0.3, -0.24, 0.28], [snout, 0.08, -0.06, 0.08]], 0.2);
  s.with({ c: belly }, () => s.body([[-0.7, 0.16, -0.29, -0.14], [0.4, 0.3, -0.39, -0.2], [1.3, 0.22, -0.26, -0.14]], { r: 0.08 }));
  s.with({ c }, () => { s.leaf([[0, 0, -1.5], [0, 0.85, -2.3], [0, 0.04, -1.9], [0, -0.45, -2.15]]); s.leaf([[0, 0.38, 0.35], [0, 1.05, -0.28], [0, 0.36, -0.3]]); for (const e of [1, -1]) s.leaf([[e * 0.35, -0.2, 0.65], [e * 1.15, -0.5, -0.05], [e * 0.34, -0.24, 0.12]]); });
};
const hammerhead = () => make({ part: WAG, gloss: 0.6 }, (s) => {
  shark(0x6a7a8a, 0xe0e8ee, 1.75)(s); s.with({ c: 0x6a7a8a, part: 0 }, () => s.at(0, 0.02, 1.72, () => s.box(-0.78, -0.07, -0.16, 0.78, 0.07, 0.14))); eyes(s, 0.78, 0.02, 1.72, 0.07, 0xf4f8ff, 0);
});
const goblin = () => make({ part: WAG, gloss: 0.6 }, (s) => {
  shark(0xd8a0a8, 0xf0c8c8, 1.7)(s); s.with({ c: 0xc88892, part: 0 }, () => { s.at(0, 0.1, 1.75, { pitch: -0.05 }, () => s.box(-0.11, -0.03, 0, 0.11, 0.03, 0.85)); });
  s.with({ c: 0xfff8f0, part: 0 }, () => { for (let i = -3; i <= 3; i++) s.at(i * 0.055, -0.2, 1.52 - Math.abs(i) * 0.04, () => s.cyl(-0.12, 0, 0.004, 0.022, 4, { caps: false })); }); eyes(s, 0.22, 0.05, 1.38, 0.06);
});
const frilled = () => make({ part: WAG, gloss: 0.5 }, (s) => {
  hull(s, 0x5a4a44, [[-3, 0.02, -0.04, 0.04], [-1.6, 0.14, -0.15, 0.16], [0.4, 0.24, -0.24, 0.24], [1.3, 0.22, -0.2, 0.22], [1.75, 0.19, -0.14, 0.16]], 0.14);
  s.with({ c: 0x8a3a3a }, () => { for (let k = 0; k < 4; k++) s.at(0, 0, 1.05 - k * 0.13, () => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; s.leaf([[Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0], [Math.cos(a + 0.3) * 0.33, Math.sin(a + 0.3) * 0.33, -0.1], [Math.cos(a + 0.6) * 0.22, Math.sin(a + 0.6) * 0.22, 0]]); } }); });
  s.with({ c: 0x4a3c38 }, () => { s.leaf([[0, 0, -3], [0, 0.35, -3.4], [0, -0.1, -3.9]]); s.leaf([[0, -0.15, -1.6], [0, -0.55, -2.2], [0, -0.1, -2.5]]); for (const e of [1, -1]) s.leaf([[e * 0.22, -0.12, 0.6], [e * 0.6, -0.3, 0.25], [e * 0.2, -0.14, 0.25]]); });
  s.with({ c: 0xfff8f0, part: 0 }, () => { for (let i = -4; i <= 4; i++) s.at(i * 0.036, -0.12, 1.77, () => s.cyl(0, 0.06, 0.012, 0.002, 4, { caps: false })); }); eyes(s, 0.17, 0.06, 1.55, 0.055, 0x8aff9a, 0);
});
const coelacanth = () => make({ part: WAG, gloss: 0.7 }, (s) => {
  hull(s, 0x24427a, [[-0.85, 0.09, -0.12, 0.13], [-0.35, 0.22, -0.3, 0.32], [0.35, 0.28, -0.38, 0.4], [0.85, 0.2, -0.24, 0.26], [1.08, 0.08, -0.1, 0.08]], 0.18);
  s.with({ c: 0x4a6aa8 }, () => { s.leaf([[0, 0, -0.8], [0, 0.46, -1.3], [0, 0.05, -1.5], [0, -0.46, -1.3]]); s.leaf([[0, 0.38, 0.2], [0, 0.72, -0.1], [0, 0.35, -0.2]]); for (const e of [1, -1]) { for (const [y, z] of [[-0.3, 0.35], [-0.34, -0.25]]) { s.at(e * 0.3, y, z, () => s.ball(0.09, 0.06, 0.12, 6, 4)); s.leaf([[e * 0.33, y, z + 0.06], [e * 0.72, y - 0.18, z - 0.22], [e * 0.3, y - 0.04, z - 0.14]]); } } });
  s.with({ c: 0xe8f0ff }, () => { for (let i = 0; i < 22; i++) { const z = -0.45 + (i * 0.618 % 1) * 1.2, a = -0.6 + (i * 0.381 % 1) * 2; for (const e of [1, -1]) s.at(e * Math.cos(a) * 0.25, Math.sin(a) * 0.31, z, () => s.ball(0.035, 0.035, 0.045, 4, 3)); } }); eyes(s, 0.18, 0.09, 0.82, 0.075, 0xc8ffe8);
});
const blobfish = () => make({ part: 0, gloss: 0.75 }, (s) => {
  s.with({ c: 0xe8a8a0 }, () => { s.at(0, 0.3, 0.1, () => s.ball(0.46, 0.34, 0.42, 12, 8)); s.body([[-0.85, 0.04, 0.06, 0.16], [-0.2, 0.3, 0, 0.45]], { r: 0.15 }); s.at(0, 0.22, 0.52, () => s.ball(0.13, 0.15, 0.13, 9, 6)); for (const e of [1, -1]) s.leaf([[e * 0.4, 0.2, 0], [e * 0.74, 0.04, -0.18], [e * 0.34, 0.08, -0.2]]); });
  s.with({ c: 0xa85a60 }, () => { s.rod([-0.26, 0.14, 0.43], [0, 0.2, 0.52], 0.022); s.rod([0, 0.2, 0.52], [0.26, 0.14, 0.43], 0.022); }); eyes(s, 0.17, 0.42, 0.4, 0.06);
});
const gulper = () => make({ part: WAG, gloss: 0.5 }, (s) => {
  s.with({ c: 0x1c1a2a }, () => { s.body([[-4.2, 0.015, -0.015, 0.015], [-2, 0.05, -0.06, 0.06], [-0.3, 0.14, -0.18, 0.18], [0.35, 0.3, -0.5, 0.26], [1.25, 0.44, -0.72, -0.1]], { r: 0.2, caps: false }); s.body([[0.35, 0.3, 0.02, 0.28], [1.45, 0.42, 0.18, 0.34]], { r: 0.1 }); });
  s.with({ c: 0x5a1a34 }, () => s.leaf([[-0.4, -0.68, 1.2], [0.4, -0.68, 1.2], [0, -0.3, 0.3]]));
  s.with({ c: 0xff4f8b, lamp: GLOW }, () => s.at(0, 0, -4.3, () => s.ball(0.08, 0.08, 0.14, 7, 5))); eyes(s, 0.2, 0.3, 1.2, 0.055, 0xfff4c8, 0);
});
const viperfish = () => make({ part: WAG, gloss: 0.8 }, (s) => {
  hull(s, 0x243450, [[-0.7, 0.015, -0.02, 0.02], [-0.3, 0.07, -0.09, 0.1], [0.3, 0.1, -0.14, 0.13], [0.55, 0.09, -0.08, 0.12]], 0.06);
  s.with({ c: 0x8fa8c8 }, () => { s.leaf([[0, 0, -0.66], [0, 0.18, -0.95], [0, -0.18, -0.95]]); s.rod([0, 0.13, 0.25], [0, 0.55, 0.62], 0.008); });
  s.with({ c: 0x9cffd8, lamp: GLOW }, () => { s.at(0, 0.56, 0.63, () => s.ball(0.04, 0.04, 0.04, 5, 3)); for (let i = 0; i < 7; i++) for (const e of [1, -1]) s.at(e * 0.075, -0.11, -0.3 + i * 0.11, () => s.ball(0.016, 0.016, 0.016, 4, 3)); });
  s.with({ c: 0xfdf6e0 }, () => { for (const e of [1, -1]) for (let i = 0; i < 3; i++) { s.rod([e * 0.06, -0.09, 0.5 + i * 0.05], [e * 0.085, 0.1 + i * 0.015, 0.6 + i * 0.045], 0.008); } }); eyes(s, 0.07, 0.06, 0.44, 0.04);
});
const seahorse = () => make({ part: 0, gloss: 0.7 }, (s) => {
  s.with({ c: 0xffb02a }, () => { const P = [[0, 0.62, 0.1], [0, 0.4, -0.02], [0, 0.14, 0.02], [0, -0.14, -0.02], [0, -0.38, -0.1], [0, -0.52, 0.02], [0, -0.46, 0.14], [0, -0.36, 0.1]]; P.forEach((p, i) => { if (i) s.rod(P[i - 1], p, 0.1 - i * 0.01); }); s.at(0, 0.3, 0.03, () => s.ball(0.11, 0.2, 0.12, 9, 6)); s.at(0, 0.7, 0.14, () => s.ball(0.09, 0.09, 0.11, 8, 5)); s.rod([0, 0.68, 0.2], [0, 0.63, 0.42], 0.028); });
  s.with({ c: 0xffe08a, part: WAG }, () => s.leaf([[0, 0.34, -0.1], [0, 0.22, -0.3], [0, 0.1, -0.08]])); eyes(s, 0.075, 0.73, 0.16, 0.032);
});
const seadragon = () => make({ part: WAG, gloss: 0.6 }, (s) => {
  s.with({ c: 0xd9b83a }, () => { const P = [[0, -0.1, -1.1], [0, -0.2, -0.65], [0, 0, -0.2], [0, 0.02, 0.2], [0, 0.28, 0.45], [0, 0.42, 0.66]]; P.forEach((p, i) => { if (i) s.rod(P[i - 1], p, [0.02, 0.05, 0.09, 0.08, 0.05][i - 1]); }); s.at(0, 0.45, 0.7, () => s.ball(0.075, 0.08, 0.12, 8, 5)); s.rod([0, 0.43, 0.78], [0, 0.36, 1.14], 0.022); });
  s.with({ c: 0x8ab84a }, () => { for (const [y, z, dx, dy] of [[0.5, 0.62, 0.1, 0.4], [0.15, 0.25, 0.35, 0.35], [0.1, -0.15, -0.3, 0.45], [-0.15, -0.55, 0.3, -0.4], [-0.05, -0.2, -0.35, -0.35], [-0.1, -1.0, 0.2, 0.35]]) { s.rod([0, y, z], [dx * 0.6, y + dy * 0.6, z - 0.1], 0.012); s.leaf([[dx * 0.6, y + dy * 0.6, z - 0.1], [dx, y + dy * 0.85, z - 0.34], [dx * 1.15, y + dy * 1.15, z - 0.22], [dx * 0.8, y + dy, z]]); } }); eyes(s, 0.065, 0.48, 0.72, 0.028);
});
const yeti = () => make({ part: 0, gloss: 0.3 }, (s) => {
  s.with({ c: 0xf2eedc }, () => { s.at(0, 0.2, 0, () => s.ball(0.24, 0.13, 0.28, 9, 6)); for (const e of [1, -1]) { for (let i = 0; i < 3; i++) { s.rod([e * 0.18, 0.18, 0.1 - i * 0.14], [e * 0.44, 0.26, 0.12 - i * 0.18], 0.028); s.rod([e * 0.44, 0.26, 0.12 - i * 0.18], [e * 0.55, 0.02, 0.14 - i * 0.2], 0.022); } s.rod([e * 0.14, 0.2, 0.22], [e * 0.34, 0.3, 0.48], 0.05); s.at(e * 0.32, 0.3, 0.58, () => s.ball(0.085, 0.07, 0.17, 7, 5)); } });
  s.with({ c: 0xe8d890 }, () => { for (const e of [1, -1]) for (let i = 0; i < 12; i++) s.leaf([[e * (0.16 + i * 0.016), 0.21 + i * 0.008, 0.22 + i * 0.022], [e * (0.2 + i * 0.016), 0.06, 0.22 + i * 0.024], [e * (0.18 + i * 0.016), 0.2 + i * 0.008, 0.26 + i * 0.022]]); }); eyes(s, 0.07, 0.27, 0.24, 0.026);
});
const serpent = () => make({ part: WAG, gloss: 0.8 }, (s) => {
  const n = 40; for (let i = 0; i < n; i++) { const z = -18 + i * 0.86, k = 0.18 + 0.82 * Math.sin(Math.PI * Math.min(0.93, (i + 2) / (n + 2))); s.with({ c: i % 2 ? 0x1f8a7a : 0x2aa58a }, () => s.at(0, Math.sin(i * 0.55) * 0.5, z, () => s.ball(0.82 * k, 0.9 * k, 0.72, 9, 6))); s.with({ c: 0xffd23f }, () => s.leaf([[0, Math.sin(i * 0.55) * 0.5 + 0.8 * k, z - 0.4], [0, Math.sin(i * 0.55) * 0.5 + 2 * k, z - 0.55], [0, Math.sin(i * 0.55) * 0.5 + 0.8 * k, z + 0.4]])); if (i % 3 === 0) s.with({ c: 0x8affe8, lamp: GLOW }, () => { for (const e of [1, -1]) s.at(e * 0.78 * k, Math.sin(i * 0.55) * 0.5, z, () => s.ball(0.11, 0.11, 0.2, 5, 3)); }); }
  s.with({ c: 0x2aa58a, part: 0 }, () => { s.at(0, 0.3, 16.8, () => s.ball(1.05, 0.82, 1.6, 12, 8)); s.body([[17.6, 0.7, -0.1, 0.55], [19.4, 0.34, 0.1, 0.45]], { r: 0.2 }); });
  s.with({ c: 0xff5f8a, part: 0 }, () => { for (const e of [1, -1]) { s.rod([e * 0.4, 0.95, 16.4], [e * 1.1, 2.3, 14.8], 0.11); s.leaf([[e * 0.9, 0.3, 16.2], [e * 2.7, 1.1, 14.4], [e * 2.2, -0.4, 14.9], [e * 0.8, -0.2, 16]]); s.rod([e * 0.35, 0.1, 19.2], [e * 1.8, -0.9, 18], 0.035); } });
  eyes(s, 0.82, 0.62, 17.5, 0.27, 0xfff4a0, 0);
});
const reefFish = (body, stripe) => () => make({ part: WAG, gloss: 0.7 }, (s) => {
  hull(s, body, [[-0.2, 0.02, -0.04, 0.04], [0, 0.07, -0.13, 0.15], [0.18, 0.06, -0.09, 0.1], [0.3, 0.015, -0.02, 0.02]], 0.04);
  s.with({ c: stripe }, () => { s.leaf([[0, 0, -0.18], [0, 0.14, -0.36], [0, -0.14, -0.36]]); s.leaf([[0, 0.12, 0.08], [0, 0.23, -0.08], [0, 0.1, -0.12]]); for (const e of [1, -1]) s.at(e * 0.066, 0, 0.02, () => s.box(-0.004, -0.09, -0.02, 0.004, 0.1, 0.03)); }); eyes(s, 0.045, 0.02, 0.2, 0.026);
});

/**
 * Everything that swims here. make: the model. n: most on screen. len: for the wriggle. beat: how fast it wags.
 * size: how much room it takes (for noticing it). name: what goes in the log. rare: worth a fuss.
 */
export const KINDS = {
  moon: { name: 'Moon jellies', make: moon, n: 230, len: 1, beat: 2.6, size: 1, glass: true },
  nettle: { name: 'Sea nettle', make: nettle, n: 90, len: 1, beat: 2.2, size: 1.4, glass: true, zap: 1 },
  comb: { name: 'Comb jelly', make: comb, n: 90, len: 1, beat: 4, size: 0.8, glass: true },
  mane: { name: 'Lion’s mane jellyfish', make: mane, n: 12, len: 1, beat: 1.4, size: 4, glass: true, zap: 2.2, rare: true },
  angel: { name: 'Sea angel', make: angel, n: 30, len: 0.6, beat: 9, size: 0.6, glass: true },
  glasssquid: { name: 'Glass squid', make: glassSquid, n: 10, len: 1.6, beat: 3, size: 1.5, glass: true },
  barreleye: { name: 'Barreleye', make: barreleye, n: 6, len: 1.1, beat: 6, size: 1.2, glass: true, rare: true },
  squid: { name: 'Market squid', make: squid, n: 100, len: 1.3, beat: 7, size: 1 },
  giant: { name: 'Giant squid', make: giant, n: 3, len: 13, beat: 1.6, size: 9, rare: true },
  vampire: { name: 'Vampire squid', make: vampire, n: 10, len: 1.3, beat: 2.4, size: 1.2, rare: true },
  octopus: { name: 'Reef octopus', make: octopus, n: 6, len: 2, beat: 1.8, size: 1.8 },
  manta: { name: 'Manta ray', make: manta, n: 4, len: 4, beat: 1.8, size: 4 },
  mola: { name: 'Ocean sunfish', make: mola, n: 3, len: 2.4, beat: 1.4, size: 2.4, rare: true },
  whaleshark: { name: 'Whale shark', make: whaleshark, n: 2, len: 13, beat: 1.3, size: 9, rare: true },
  turtle: { name: 'Sea turtle', make: turtle, n: 12, len: 2, beat: 2, size: 1.4 },
  garden: { name: 'The Drifting Garden', make: garden, n: 1, len: 8, beat: 0.9, size: 7, rare: true },
  bluewhale: { name: 'Blue whale', make: bluewhale, n: 1, len: 27, beat: 0.8, size: 18, rare: true },
  narwhal: { name: 'Narwhal', make: narwhal, n: 4, len: 4.6, beat: 2.2, size: 3, rare: true },
  hammerhead: { name: 'Hammerhead shark', make: hammerhead, n: 6, len: 3.6, beat: 3.4, size: 2.6 },
  goblin: { name: 'Goblin shark', make: goblin, n: 3, len: 4, beat: 2.6, size: 2.6, rare: true },
  frilled: { name: 'Frilled shark', make: frilled, n: 3, len: 5, beat: 3, size: 3, rare: true },
  coelacanth: { name: 'Coelacanth', make: coelacanth, n: 3, len: 2.4, beat: 2, size: 2, rare: true },
  blobfish: { name: 'Blobfish', make: blobfish, n: 8, len: 1.2, beat: 0, size: 1, rare: true },
  gulper: { name: 'Gulper eel', make: gulper, n: 3, len: 5.5, beat: 2.4, size: 2.6, rare: true },
  viperfish: { name: 'Viperfish', make: viperfish, n: 8, len: 1.6, beat: 6, size: 1.2 },
  siphon: { name: 'Siphonophore', make: siphon, n: 4, len: 16, beat: 1.1, size: 7, rare: true },
  seahorse: { name: 'Seahorse', make: seahorse, n: 20, len: 1, beat: 14, size: 0.8 },
  seadragon: { name: 'Leafy sea dragon', make: seadragon, n: 6, len: 2.2, beat: 2.6, size: 1.4, rare: true },
  yeti: { name: 'Yeti crab', make: yeti, n: 30, len: 1, beat: 0, size: 0.8 },
  serpent: { name: 'Old Ribbon', make: serpent, n: 1, len: 38, beat: 1.5, size: 16, rare: true },
  fishA: { make: reefFish(0xffd23f, 0x2b55c9), n: 100, len: 0.66, beat: 9 },
  fishB: { make: reefFish(0x25c0b7, 0xff4f8b), n: 100, len: 0.66, beat: 10 },
  fishC: { make: reefFish(0xff7f3b, 0xfff4e2), n: 100, len: 0.66, beat: 8 },
};
function siphon() {
  const s = new Shape({ part: WAG, gloss: 0.9 }); const n = 34;
  for (let i = 0; i < n; i++) { const z = -8 + i * 0.47, y = Math.sin(i * 0.7) * 0.22; s.with({ c: i % 5 ? 0x8ad8ff : 0xff8ad0, lamp: LAMP.ALWAYS }, () => s.at(0, y, z, () => s.ball(0.15 + (i % 3) * 0.05, 0.15, 0.2, 7, 5))); s.with({ c: 0x9a8aff, lamp: LAMP.ALWAYS }, () => strand(s, hang((i % 2 ? 1 : -1) * 0.05, z, 0.7 + (i % 4) * 0.45, 4, 0.2), 0.012)); }
  s.with({ c: 0xfff0ff, lamp: LAMP.ALWAYS, part: 0 }, () => s.at(0, 0, 8.3, () => s.ball(0.34, 0.34, 0.56, 9, 6))); return s;
}
/** The ones from the cave count too. */
export const CAVE_LOG = { angler: 'Anglerfish', oarfish: 'Oarfish', isopod: 'Giant isopod', dumbo: 'Dumbo octopus', nautilus: 'Nautilus' };
export const LOG = { ...Object.fromEntries(Object.entries(KINDS).filter(([, k]) => k.name).map(([id, k]) => [id, { name: k.name, rare: !!k.rare, size: k.size }])), ...Object.fromEntries(Object.entries(CAVE_LOG).map(([id, name]) => [id, { name, rare: id === 'oarfish', size: id === 'oarfish' ? 8 : 1.6 }])) };
export const SPECIES = Object.keys(LOG).length;

// ------------------------------------------------------------------------------------------------ who is where

/** The x of the middle of the crack at this z, so that what lives in it can be put there. */
export function crackX(z) { const P = CRACK.path; let i = 0; while (i < P.length - 2 && z > P[i + 1][1]) i++; const [ax, az] = P[i], [bx, bz] = P[i + 1]; return lerp(ax, bx, clamp((z - az) / (bz - az), 0, 1)); }

/** Every creature: { kind, mode, x, y, z, d (circle), sp (m/s), size, a (phase) }. Plain numbers, the same every time. */
export function population() {
  const r = rng(424242), who = [];
  const add = (kind, x, y, z, o = {}) => who.push({ kind, x, y, z, mode: 'circle', d: 3, sp: 1, size: 1, a: r() * TAU, ...o });
  const either = () => (r() < 0.5 ? -1 : 1);
  /** A patch of jellies: n of them within R of (x, z), between the depths y0 and y1. */
  const bloom = (kind, x, z, R, n, y0, y1, size = 1) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; add(kind, x + Math.cos(a) * d, lerp(y0, y1, r()), z + Math.sin(a) * d, { mode: 'drift', d: 0.6 + r() * 1.8, sp: 0.2 + r() * 0.3, size: size * (0.55 + r() * 0.9) }); } };
  const shoal = (kind, x, y, z, n, d, sp, spread = 5, size = 1) => { const a = r() * TAU, turn = either(); for (let i = 0; i < n; i++) add(kind, x + (r() - 0.5) * spread, y + (r() - 0.5) * spread * 0.6, z + (r() - 0.5) * spread, { mode: 'circle', d, sp: sp * turn, a: a + (r() - 0.5) * spread / d * 1.4, size: size * (0.75 + r() * 0.5) }); };
  const roam = (kind, x, y, z, d, sp, size = 1) => add(kind, x, y, z, { d, sp: sp * either(), size });
  const onBed = (kind, x, z, up, o = {}) => add(kind, x, seabed(x, z) + up, z, { mode: 'floor', d: 0.6 + r() * 2, sp: 0.1 + r() * 0.2, ...o });

  // patches of jellyfish, some close enough to the top to see from a boat
  bloom('moon', -640, 330, 34, 60, -6.6, -13); bloom('moon', 250, 900, 40, 60, -6.6, -14); bloom('moon', -900, -600, 45, 60, -6.8, -18); bloom('moon', 700, 1650, 40, 40, -7, -20);
  bloom('nettle', -640, 840, 30, 30, -8.5, -15); bloom('nettle', 40, -930, 36, 32, -7.6, -22); bloom('nettle', 1150, 520, 34, 24, -8, -30);
  bloom('comb', -90, 1220, 45, 45, -12, -34); bloom('comb', crackX(180), 180, 16, 40, -125, -180, 1.3);
  bloom('mane', 1250, -180, 60, 4, -16, -40); bloom('mane', 420, 1750, 70, 4, -18, -45); bloom('mane', -1600, 790, 50, 3, -14, -32);
  bloom('angel', 140, 1310, 55, 24, -57, -72);
  // squid
  for (const [x, y, z] of [[-600, -30, 1010], [500, -26, 1320], [1280, -58, -20], [-700, -22, -900], [700, -20, -960], [-1150, -12, 760]]) shoal('squid', x, y, z, 14, 16 + r() * 22, 4 + r() * 2, 7);
  roam('giant', crackX(260), -150, 260, 24, 2.4, 0.8); roam('giant', 250, -60, 1050, 120, 4.2, 0.85);
  for (let i = 0; i < 6; i++) { const z = 120 + (r() - 0.5) * 420; roam('vampire', crackX(z) + (r() - 0.5) * 24, -150 - r() * 45, z, 3 + r() * 5, 0.6, 1 + r() * 0.5); }
  for (let i = 0; i < 2; i++) roam('vampire', BRINE.x + (r() - 0.5) * 160, -90 - r() * 8, BRINE.z + (r() - 0.5) * 160, 4 + r() * 6, 0.5);
  for (let i = 0; i < 8; i++) roam('glasssquid', 180 + (r() - 0.5) * 260, -34 - r() * 30, 1220 + (r() - 0.5) * 160, 6 + r() * 14, 0.9, 0.8 + r() * 0.7);
  onBed('octopus', REEF.x + 70, REEF.z - 40, 0.3); onBed('octopus', REEF.x - 110, REEF.z + 120, 0.3); onBed('octopus', REEF.hole.x + 64, REEF.hole.z + 8, 0.3, { size: 1.3 }); onBed('octopus', PEAKS[0].x + 60, PEAKS[0].z + 20, 0.3, { size: 1.6 });
  // the big and the unusual
  roam('manta', REEF.x + 40, -10.5, REEF.z, 190, 3.6); roam('manta', PEAKS[0].x, -17, PEAKS[0].z, 170, 3.2, 1.3); roam('manta', -860, -14, -90, 90, 3); roam('manta', REEF.x, -12.5, REEF.z + 30, 120, 3.4, 0.7);
  roam('mola', 300, -13, 1100, 40, 0.8); roam('mola', -620, -16, -740, 55, 0.7, 1.2);
  roam('whaleshark', -50, -17, 1440, 330, 3.2); roam('whaleshark', -1350, -26, 1050, 150, 2.6, 0.75);
  for (let i = 0; i < 6; i++) roam('turtle', REEF.x + (r() - 0.5) * 320, -8.5 - r() * 3.6, REEF.z + (r() - 0.5) * 320, 14 + r() * 30, 1.4 + r(), 0.8 + r() * 0.6);
  roam('turtle', -780, -10, -420, 30, 1.5); roam('turtle', 760, -11, 900, 45, 1.6, 1.1); roam('turtle', -250, -9, -980, 30, 1.3);
  roam('bluewhale', 600, -36, 1750, 130, 3.4);
  for (let i = 0; i < 3; i++) add('narwhal', -520 + i * 5, -11 - i * 2, -1020 + i * 4, { d: 80 + i * 4, sp: 3.6, size: 1 - i * 0.14 });
  shoal('hammerhead', 1240, -44, 330, 3, 70, 3.8, 18); shoal('hammerhead', PEAKS[1].x, -56, PEAKS[1].z, 3, 130, 3.4, 22);
  roam('goblin', crackX(-60), -122, -60, 22, 1.8); roam('goblin', PEAKS[0].x, -72, PEAKS[0].z, 262, 2.2);
  roam('frilled', crackX(380), -168, 380, 20, 1.6); roam('frilled', crackX(80), -200, 80, 18, 1.3);
  roam('coelacanth', PEAKS[0].x + 165, -58, PEAKS[0].z + 70, 24, 1.1); roam('coelacanth', PEAKS[2].x, -70, PEAKS[2].z, 110, 1.2);
  for (let i = 0; i < 4; i++) onBed('blobfish', BRINE.x + [70, -30, 20, -120][i], BRINE.z + [-20, 30, 100, 10][i], 0.2, { sp: 0.03, size: 1.2 });
  onBed('blobfish', crackX(130), 130, 0.3, { d: 1 }); onBed('blobfish', crackX(310), 310, 0.3, { size: 1.5, d: 1 });
  roam('gulper', crackX(230), -188, 230, 22, 1.5); roam('gulper', crackX(470), -160, 470, 20, 1.2, 0.8);
  for (const [z, y] of [[-40, -104], [200, -112], [360, -98]]) roam('barreleye', crackX(z) + 8, y, z, 10, 0.6, 1.2);
  for (let i = 0; i < 2; i++) roam('barreleye', BRINE.x + 40 - i * 90, -72 - i * 6, BRINE.z + i * 50 - 20, 18, 0.7);
  for (let i = 0; i < 6; i++) { const z = 140 + (r() - 0.5) * 400; roam('viperfish', crackX(z) + (r() - 0.5) * 20, -118 - r() * 60, z, 5 + r() * 12, 1.6 + r(), 0.9 + r() * 0.6); }
  for (const [i, y] of [-132, -176].entries()) add('siphon', crackX(150), y, 150, { mode: 'crack', d: 0.2 + i * 0.45, sp: 0.9 }); roam('siphon', PEAKS[0].x, -62, PEAKS[0].z, 272, 1, 0.8);
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = REEF.r * (0.25 + r() * 0.6); onBed('seahorse', REEF.x + Math.cos(a) * d, REEF.z + Math.sin(a) * d, 1.6, { d: 0.5, sp: 0.15, size: 0.9 + r() * 0.8 }); }
  for (let i = 0; i < 5; i++) { const a = 0.4 + i * 1.25; onBed('seadragon', REEF.x + Math.cos(a) * REEF.r * 0.88, REEF.z + Math.sin(a) * REEF.r * 0.88, 3 + r() * 2, { d: 3, sp: 0.3, size: 1.2 }); }
  for (const [vx, vz] of VENTS) for (let i = 0; i < 6; i++) { const a = r() * TAU, d = 2.4 + r() * 4; onBed('yeti', vx + Math.cos(a) * d, vz + Math.sin(a) * d, 0.02, { d: 0.3 + r(), size: 0.8 + r() * 0.7 }); }
  add('serpent', crackX(150), -158, 150, { mode: 'crack', d: 0, sp: 5.5 });
  roam('garden', BRINE.x, -86, BRINE.z, 140, 1.6);
  // shoals of little bright fish over the reef and down the hole
  const F = ['fishA', 'fishB', 'fishC'];
  for (let k = 0; k < 14; k++) { const a = k * 2.4, d = REEF.r * (0.2 + (k % 5) * 0.14); shoal(F[k % 3], REEF.x + Math.cos(a) * d, -8.6 - r() * 2.6, REEF.z + Math.sin(a) * d, 16, 4 + r() * 10, 1.6 + r(), 3.2); }
  for (let k = 0; k < 3; k++) shoal(F[k], REEF.hole.x, -26 - k * 14, REEF.hole.z, 14, 20 + k * 6, 2, 3);
  return who;
}

/** Where a creature is at time t: writes x, y, z, yaw into o. */
export function whereIs(q, t, o) {
  if (q.mode === 'crack') {                                   // up and down the length of the crack
    const P = CRACK.path, n = P.length - 1, u = (q.d + t * q.sp / 1500) % 2, back = u > 1, k = clamp((back ? 2 - u : u) * 0.84 + 0.08, 0, 0.999) * n, i = Math.floor(k), f = k - i, a = P[i], b = P[i + 1];
    o.x = lerp(a[0], b[0], f) + Math.sin(t * 0.21 + q.a) * 9; o.z = lerp(a[1], b[1], f); o.y = q.y + Math.sin(t * 0.3 + q.a) * 6; o.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0); return o;
  }
  const w = q.sp / Math.max(q.mode === 'circle' ? 1.5 : 1, q.d), th = q.a + t * w; o.x = q.x + Math.cos(th) * q.d; o.z = q.z + Math.sin(th) * q.d; o.y = q.y; o.yaw = Math.atan2(-Math.sin(th) * w, Math.cos(th) * w);
  if (q.mode === 'drift') { o.y += Math.sin(t * 0.45 + q.a * 3) * 0.7; o.yaw = q.a + t * 0.06; }
  else if (q.mode === 'floor') { if (q.kind === 'seahorse' || q.kind === 'seadragon') o.y += Math.sin(t * 0.8 + q.a) * 0.35; else { o.y = seabed(o.x, o.z) + 0.05; } }
  else o.y += Math.sin(t * 0.33 + q.a) * (q.kind === 'bluewhale' || q.kind === 'whaleshark' ? 3 : 0.9);
  return o;
}

export class Ocean {
  constructor(scene) {
    this.t = 0; this.who = population(); this.group = new Group(); this.group.visible = false; this.batch = {}; this.look = 0; this.zapped = 0; this.found = []; this._o = {};
    const solid = material(), glass = material(true);
    for (const id in KINDS) { const K = KINDS[id], b = new Batch(K.make().geometry(50), K.glass ? glass : solid, K.n, SPEC); if (K.glass) b.mesh.renderOrder = 5; this.batch[id] = b; this.group.add(b.mesh); }
    scene?.add(this.group);
  }
  /**
   * eye: where we look from. p: the player. wet: they are in the water, so what comes close counts as met.
   * seen: the log, written into. cave: the creatures of the cave, which count too. Returns what happened.
   */
  spear(chest, f) {
    let best = null; const o = this._o;
    for (const q of this.who) {
      if (!SMALL[q.kind] || q.gone > this.t || Math.abs(q.x - chest[0]) > q.d + 5 || Math.abs(q.z - chest[2]) > q.d + 5) continue;
      const w = whereIs(q, this.t, o), d = inReach(chest, f, w.x, w.y, w.z); if (d < (best ? best.d : Infinity)) best = { kind: q.kind, d, p: [w.x, w.y, w.z], take: () => { q.gone = this.t + 60; } };
    }
    return best;
  }
  update(dt, eye, p, wet, seen, cave = []) {
    this.t += dt; const t = this.t, out = this.found; out.length = 0;
    this.group.visible = eye.y < WATER_Y + 30;
    const noticing = wet && (this.look -= dt) <= 0; if (noticing) this.look = 0.3; this.zapped -= dt;
    if (!this.group.visible && !noticing) return out;
    const n = {}; for (const k in KINDS) n[k] = 0; const o = this._o;
    const met = (kind, x, y, z, size) => {
      const L = LOG[kind]; if (!L || seen[kind] || Math.hypot(x - p[0], y - p[1] - 1, z - p[2]) > 11 + L.size * size * 0.9) return;
      seen[kind] = 1; let have = 0; for (const id in LOG) if (seen[id]) have++; out.push({ type: 'spotted', id: kind, name: L.name, rare: L.rare, n: have, of: SPECIES });
    };
    for (const q of this.who) {
      if (q.gone > t) continue;
      const K = KINDS[q.kind], far = K.size > 5 ? 380 : K.size > 2 ? 260 : 170, dx = q.x - eye.x, dz = q.z - eye.z, reach = far + q.d;
      if (q.mode !== 'crack' && (Math.abs(dx) > reach || Math.abs(dz) > reach)) continue;
      const w = whereIs(q, t, o); if (Math.hypot(w.x - eye.x, w.z - eye.z) > far) continue;
      if (noticing) met(q.kind, w.x, w.y, w.z, q.size);
      if (K.zap && wet && this.zapped <= 0 && dt > 0) { const ex = p[0] - w.x, ey = p[1] + 1 - w.y, ez = p[2] - w.z, d = Math.hypot(ex, ez); if (d < K.zap * 0.55 * q.size + 0.35 && ey < 0.8 * q.size && ey > -2.2 * q.size * K.zap) { this.zapped = 4; out.push({ type: 'zap', name: K.name, x: ex / (d || 1), z: ez / (d || 1) }); } }
      const B = this.batch[q.kind]; if (!this.group.visible || n[q.kind] >= B.max) continue;
      const j = n[q.kind]++, i = j * 4, D = B.data;
      D.iPos[i] = w.x; D.iPos[i + 1] = w.y; D.iPos[i + 2] = w.z; D.iPos[i + 3] = q.size; D.iTurn[i] = 0; D.iTurn[i + 1] = Math.sin(w.yaw / 2); D.iTurn[i + 2] = 0; D.iTurn[i + 3] = Math.cos(w.yaw / 2); D.iWag[j * 2] = t * K.beat + q.a * 3; D.iWag[j * 2 + 1] = K.len;
    }
    if (noticing) for (const c of cave) if (CAVE_LOG[c.kind]) { const th = c.a + t * c.sp / Math.max(1.5, c.d); met(c.kind, c.x + Math.cos(th) * c.d, c.y, c.z + Math.sin(th) * c.d, c.size); }
    if (this.group.visible) for (const k in KINDS) this.batch[k].flush(n[k]);
    return out;
  }
}
