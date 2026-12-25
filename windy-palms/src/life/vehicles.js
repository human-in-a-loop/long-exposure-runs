// The cars of Windy Palms: invented shapes, no real makes. Nose towards +Z, left side +X, wheels on y = 0.
import { Shape, shapeMaterial, Batch, LAMP, GLASS, CHROME, RUBBER, DARK } from './shape.js';

const P1 = { slot: 1, gloss: 0.72 }, P2 = { slot: 2, gloss: 0.72 }, both = (s, fn) => { fn(s); s.at(0, 0, 0, { sx: -1 }, () => fn(s)); };
const lamp = (kind, c) => ({ c, lamp: kind, gloss: 0.5 });
const HEAD = lamp(LAMP.HEAD, 0xfff1d2), TAIL = lamp(LAMP.TAIL, 0xe02a22);

/** Four wheels with a dark arch behind each. x: outer face, w: tyre width. */
function wheels(s, { r, x, w = 0.2, zf, zr, hub = CHROME, wall = 0x2b2830, arch = r * 1.24, skin = x - 0.03 }) {
  both(s, () => { for (const [z, part] of [[zf, 1], [zr, 2]]) {
    s.with({ ...DARK, part: 0 }, () => s.poly(Array.from({ length: 9 }, (_, i) => { const a = -0.25 + (Math.PI + 0.5) * (1 - i / 8); return [skin, r + arch * Math.sin(a), z + arch * Math.cos(a)]; })));
    s.with({ ...RUBBER, part, slot: 0 }, () => s.at(x - w, r, z, { roll: -Math.PI / 2 }, () => { s.cyl(0, w, r, r, 11, { caps: false }); s.with({ c: wall }, () => s.cyl(w, w + 0.012, r, r * 0.6, 11, { caps: false })); s.with(hub, () => s.cyl(w + 0.012, w + 0.05, r * 0.62, 0, 7, { caps: false })); }));
  } });
}
/** A pair of round lamps: flat domes bulging forwards or backwards. */
const lens = (s, x, y, z, r, st) => { const d = z < 0 ? -1 : 1, R = (k, h) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI * i / 4; return [Math.cos(a) * r * k, Math.sin(a) * r * k, h * r]; }); both(s, () => s.with(st, () => s.at(x, y, z, { sz: d }, () => s.loft([R(1.04, -0.5), R(0.94, 0.25), R(0.45, 0.52)], { caps: false }) || s.poly(R(0.45, 0.52))))); };
const blinkers = (s, x, y, zf, zr) => { for (const [side, kind] of [[1, LAMP.LEFT], [-1, LAMP.RIGHT]]) s.with(lamp(kind, 0xf59a2c), () => { for (const z of [zf, zr]) s.at(side * x, y, z, () => s.box(-0.05, -0.04, -0.045, 0.05, 0.04, 0.045)); }); };
/** Flat panel on the left or right side. pts: [z, y] counter-clockwise seen from the left (+X). */
const panel = (s, side, x, pts) => { const p = pts.map(([z, y]) => [side * x, y, z]); s.poly(side > 0 ? p : p.reverse()); };
const rect = (z0, y0, z1, y1) => [[z1, y0], [z0, y0], [z0, y1], [z1, y1]];

function pip() {                                       // bubbly little hatchback
  const s = new Shape();
  s.with(P1, () => s.body([[-1.72, 0.52, 0.42, 0.74], [-1.62, 0.7, 0.28, 0.86], [-1.2, 0.79, 0.22, 0.95], [0, 0.82, 0.21, 0.96], [0.85, 0.8, 0.22, 0.92], [1.35, 0.74, 0.24, 0.82], [1.62, 0.62, 0.3, 0.7], [1.72, 0.44, 0.4, 0.58]], { r: 0.24, rb: 0.1, k: 3 }));
  s.with(GLASS, () => s.body([[-1.5, 0.48, 0.7, 0.94, 0.42], [-1.22, 0.7, 0.7, 1.36, 0.54], [-0.6, 0.74, 0.7, 1.54, 0.58], [0.05, 0.74, 0.7, 1.55, 0.58], [0.5, 0.71, 0.7, 1.38, 0.55], [1.02, 0.6, 0.7, 0.92, 0.5]], { r: 0.2 }));
  s.with(P2, () => { s.body([[-1.28, 0.5, 1.3, 1.37], [-1.12, 0.57, 1.4, 1.5], [-0.6, 0.6, 1.5, 1.6], [0.05, 0.6, 1.5, 1.61], [0.38, 0.55, 1.42, 1.5]], { r: 0.09 }); both(s, () => { s.rod([0.71, 0.92, -0.42], [0.595, 1.52, -0.42], 0.045); s.rod([0.6, 0.93, -1.38], [0.53, 1.38, -1.18], 0.06); s.rod([0.57, 0.9, 0.98], [0.55, 1.46, 0.4], 0.035); }); });
  s.with(CHROME, () => { s.body([[1.62, 0.6, 0.3, 0.4], [1.8, 0.5, 0.32, 0.38]], { r: 0.04 }); s.body([[-1.82, 0.5, 0.36, 0.44], [-1.66, 0.62, 0.34, 0.45]], { r: 0.04 }); both(s, () => s.at(0.88, 0.98, 0.72, () => s.ball(0.09, 0.07, 0.05, 6, 4))); });
  lens(s, 0.5, 0.66, 1.58, 0.15, HEAD); lens(s, 0.56, 0.66, -1.62, 0.1, TAIL); blinkers(s, 0.7, 0.5, 1.42, -1.6);
  wheels(s, { r: 0.31, x: 0.84, zf: 1.08, zr: -1.08, skin: 0.822 }); return s;
}
function marlin() {                                    // long low open cruiser with fins and a relaxed driver
  const s = new Shape();
  s.with(P1, () => { s.body([[-2.72, 0.7, 0.42, 0.66], [-2.6, 0.84, 0.3, 0.76], [-1.6, 0.94, 0.24, 0.82], [0, 0.96, 0.23, 0.82], [1.4, 0.94, 0.24, 0.8], [2.35, 0.86, 0.26, 0.74], [2.66, 0.72, 0.32, 0.64]], { r: 0.13, rb: 0.08 });
    both(s, () => s.at(0.84, 0, 0, () => s.loft([[-2.86, 0.6, 1.02], [-2.5, 0.6, 1.06], [-1.5, 0.66, 0.88], [-0.7, 0.7, 0.8]].map(([z, a, b]) => [[0.05, a, z], [0.02, b, z], [-0.02, b, z], [-0.08, a, z]])))); });
  s.with({ ...DARK, c: 0x3a2a2e }, () => s.poly([[0.74, 0.828, -1.3], [0.76, 0.828, 0.62], [-0.76, 0.828, 0.62], [-0.74, 0.828, -1.3]].map((p) => [p[0], p[1] + 0.004, p[2]])));
  s.with(P2, () => { for (const z of [-1.12, -0.12]) s.body([[z - 0.12, 0.66, 0.8, 1.08], [z + 0.1, 0.68, 0.8, 1.1], [z + 0.42, 0.68, 0.8, 0.88]], { r: 0.07 }); s.body([[-2.5, 0.6, 0.77, 0.86], [-1.45, 0.66, 0.8, 0.92]], { r: 0.05 }); });
  s.with(GLASS, () => s.loft([[0.98, 0.8, 0.62], [0.72, 0.8, 0.5]].map(([y, , z], i) => [[0.8, i ? 0.8 : 0.8, z], [0.7, 1.16, z - 0.24], [-0.7, 1.16, z - 0.24], [-0.8, 0.8, z]].map(([x, yy, zz]) => [x, yy, i ? zz + 0.2 : zz])))); s.with(CHROME, () => { s.rod([-0.72, 1.17, 0.36], [0.72, 1.17, 0.36], 0.022); both(s, () => s.rod([0.8, 0.8, 0.62], [0.71, 1.17, 0.36], 0.022)); });
  s.with(CHROME, () => { s.body([[2.6, 0.84, 0.3, 0.46], [2.82, 0.7, 0.32, 0.44]], { r: 0.06 }); s.body([[-2.9, 0.7, 0.34, 0.46], [-2.66, 0.84, 0.32, 0.48]], { r: 0.06 }); both(s, () => s.box(0.955, 0.5, -2.2, 0.975, 0.55, 2.1)); });
  s.at(0.36, 0.84, -0.02, () => { s.with({ c: 0xf2ac2e, gloss: 0 }, () => s.at(0, 0.2, 0, () => s.ball(0.21, 0.27, 0.15, 7, 5))); s.with({ c: 0xc98a62, gloss: 0 }, () => { s.at(0, 0.56, 0.02, () => s.ball(0.12, 0.145, 0.13, 7, 5)); s.rod([0.16, 0.28, 0.02], [0.14, 0.2, 0.42], 0.035); s.rod([-0.16, 0.28, 0.02], [-0.14, 0.2, 0.42], 0.035); }); s.with({ c: 0x9c3b2e, gloss: 0 }, () => s.at(0, 0.66, 0.02, () => { s.cyl(0, 0.015, 0.24, 0.24, 9); s.cyl(0, 0.1, 0.13, 0.1, 8); })); s.with(DARK, () => s.box(-0.11, 0.56, 0.1, 0.11, 0.61, 0.165)); });
  lens(s, 0.62, 0.56, 2.6, 0.12, HEAD); lens(s, 0.84, 0.74, -2.86, 0.09, TAIL); lens(s, 0.62, 0.58, -2.68, 0.07, TAIL); blinkers(s, 0.78, 0.4, 2.62, -2.68);
  wheels(s, { r: 0.33, x: 0.965, zf: 1.7, zr: -1.62, wall: 0xf1ece0, skin: 0.965 - 0.012, arch: 0.38 }); return s;
}
function dawdler() {                                   // two-tone camper van with boards on the roof
  const s = new Shape();
  s.with(P1, () => s.body([[-2.2, 0.8, 0.36, 1.08], [-2.1, 0.9, 0.26, 1.12], [1.9, 0.9, 0.26, 1.12], [2.16, 0.84, 0.3, 1.1], [2.28, 0.7, 0.38, 1.02]], { r: 0.05, rb: 0.12 }));
  s.with(P2, () => { s.body([[-2.16, 0.76, 1.08, 1.86, 0.7], [-2.04, 0.88, 1.08, 1.98, 0.8], [1.4, 0.88, 1.08, 2.0, 0.8], [1.84, 0.86, 1.08, 1.8, 0.78], [2.14, 0.8, 1.06, 1.3, 0.76]], { r: 0.2, rb: 0.03 }); s.poly([[0.5, 1.02, 2.262], [0, 0.52, 2.31], [-0.5, 1.02, 2.262]].reverse()); });
  s.with(GLASS, () => { for (const side of [1, -1]) for (const [a, b] of [[-1.9, -1.1], [-0.98, -0.18], [-0.06, 0.74], [0.86, 1.5]]) { const y = (q) => 0.893 - (q - 1.08) * 0.085; s.poly((side > 0 ? [[b, 1.2], [a, 1.2], [a, 1.68], [b, 1.68]] : [[b, 1.68], [a, 1.68], [a, 1.2], [b, 1.2]]).map(([z, q]) => [side * y(q), q, z])); } s.poly([[0.74, 1.24, 2.17], [0.72, 1.76, 1.9], [-0.72, 1.76, 1.9], [-0.74, 1.24, 2.17]]); s.poly([[-0.62, 1.3, -2.14], [-0.6, 1.76, -2.15], [0.6, 1.76, -2.15], [0.62, 1.3, -2.14]].map(([x, y, z]) => [x, y, z - 0.035])); });
  s.with(CHROME, () => { s.body([[2.2, 0.82, 0.32, 0.46], [2.42, 0.7, 0.34, 0.44]], { r: 0.05 }); s.body([[-2.36, 0.72, 0.34, 0.44], [-2.14, 0.86, 0.32, 0.46]], { r: 0.05 }); for (const z of [-1.3, 0.9]) s.box(-0.76, 2.04, z - 0.03, 0.76, 2.08, z + 0.03); });
  for (const [x, c, d] of [[0.34, 0xff7f3b, 0.1], [-0.32, 0x25c0b7, -0.2]]) s.at(x, 2.13, -0.1 + d, () => { s.with({ c, gloss: 0.7 }, () => s.body([[-1.62, 0.05, -0.02, 0.03], [-1.35, 0.17, -0.03, 0.04], [-0.3, 0.27, -0.035, 0.05], [0.7, 0.24, -0.03, 0.05], [1.35, 0.13, -0.01, 0.07], [1.62, 0.03, 0.06, 0.1]], { r: 0.035, k: 1 })); s.with({ c: 0xf6f1e6 }, () => s.box(-0.03, 0.045, -1.3, 0.03, 0.062, 1.2)); });
  lens(s, 0.58, 0.8, 2.27, 0.14, HEAD); lens(s, 0.7, 0.78, -2.2, 0.09, TAIL); blinkers(s, 0.76, 0.58, 2.24, -2.2);
  wheels(s, { r: 0.34, x: 0.93, zf: 1.42, zr: -1.42, skin: 0.905, hub: P2, arch: 0.4 }); return s;
}
function taxi() {                                      // hot pink cab, cream roof, turquoise checks
  const s = new Shape(), cream = { c: 0xf6ecd6, gloss: 0.7 };
  s.with({ c: 0xf2477f, gloss: 0.72 }, () => s.body([[-2.2, 0.68, 0.42, 0.8], [-2.1, 0.82, 0.28, 0.9], [-1.4, 0.9, 0.24, 0.96], [0.6, 0.91, 0.23, 0.96], [1.5, 0.88, 0.24, 0.88], [2.05, 0.78, 0.28, 0.76], [2.2, 0.6, 0.38, 0.66]], { r: 0.16, rb: 0.1 }));
  s.with(GLASS, () => s.body([[-1.72, 0.68, 0.8, 0.95, 0.6], [-1.2, 0.8, 0.8, 1.42, 0.64], [-0.5, 0.82, 0.8, 1.5, 0.66], [0.3, 0.8, 0.8, 1.46, 0.64], [1.0, 0.72, 0.8, 0.94, 0.62]], { r: 0.16 }));
  s.with(cream, () => { s.body([[-1.3, 0.62, 1.36, 1.44], [-1.1, 0.69, 1.42, 1.52], [-0.4, 0.71, 1.48, 1.58], [0.2, 0.69, 1.44, 1.53], [0.4, 0.62, 1.38, 1.44]], { r: 0.05 }); both(s, () => { s.rod([0.795, 0.92, -0.36], [0.665, 1.48, -0.36], 0.045); s.rod([0.67, 0.92, -1.64], [0.62, 1.4, -1.2], 0.07); s.rod([0.7, 0.92, 0.96], [0.625, 1.42, 0.38], 0.035); }); });
  for (const side of [1, -1]) for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) s.with({ c: (i + j) % 2 ? 0x1fb8b0 : 0xf6ecd6, gloss: 0.6 }, () => panel(s, side, 0.925, rect(-1.55 + i * 0.16, 0.6 + j * 0.09, -1.39 + i * 0.16, 0.69 + j * 0.09)));
  s.with({ c: 0x1fb8b0, gloss: 0.5 }, () => s.body([[-0.62, 0.42, 1.56, 1.6], [-0.18, 0.42, 1.56, 1.6]], { r: 0.02 })); s.with({ c: 0xffd98a, lamp: LAMP.ALWAYS }, () => s.body([[-0.56, 0.36, 1.6, 1.8, 0.3], [-0.24, 0.36, 1.6, 1.8, 0.3]], { r: 0.07 }));
  s.with(CHROME, () => { s.body([[2.12, 0.78, 0.32, 0.46], [2.34, 0.62, 0.34, 0.44]], { r: 0.05 }); s.body([[-2.36, 0.66, 0.36, 0.46], [-2.12, 0.8, 0.34, 0.48]], { r: 0.05 }); both(s, () => s.at(0.96, 1.0, 0.66, () => s.ball(0.09, 0.07, 0.05, 6, 4))); });
  lens(s, 0.6, 0.64, 2.12, 0.13, HEAD); lens(s, 0.66, 0.7, -2.16, 0.1, TAIL); blinkers(s, 0.72, 0.5, 2.12, -2.14);
  wheels(s, { r: 0.33, x: 0.93, zf: 1.4, zr: -1.36, hub: { c: 0x1fb8b0, gloss: 0.7 }, skin: 0.912 }); return s;
}
function palmliner() {                                 // city bus with a sunset and palms along each side
  const s = new Shape(), W = 1.26, L = 5.2;
  s.with({ c: 0xf6ecd6, gloss: 0.55 }, () => s.body([[-L, 1.12, 0.4, 2.9, 1.04], [-L + 0.14, W, 0.34, 3.0, 1.2], [L - 0.24, W, 0.34, 3.0, 1.2], [L - 0.04, 1.18, 0.36, 2.9, 1.1], [L + 0.03, 1.02, 0.44, 2.74, 0.96]], { r: 0.26, rb: 0.08 }));
  s.with(P1, () => { s.body([[-4.4, 0.8, 2.98, 3.16], [-3.2, 0.8, 2.98, 3.16]], { r: 0.08 }); s.body([[1.2, 0.7, 2.98, 3.12], [2.6, 0.7, 2.98, 3.12]], { r: 0.08 }); });
  const X = W + 0.012, bands = [[0.42, 0.62, 0x6b3f74], [0.62, 0.84, 0xe04a6e], [0.84, 1.08, 0xff7f5a], [1.08, 1.34, 0xf9b45c]];
  for (const side of [1, -1]) {
    for (const [y0, y1, c] of bands) s.with({ c, gloss: 0.55 }, () => panel(s, side, X, rect(-L + 0.2, y0, L - 0.3, y1)));
    s.with({ c: 0xffe9b0, gloss: 0.5 }, () => { const cz = 0.4; panel(s, side, X + 0.006, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [cz - 0.52 * Math.cos(a), 0.84 + 0.44 * Math.sin(a)]; })); });
    s.with({ c: 0x2f1f45, gloss: 0.4 }, () => { for (const [z, h, l] of [[-4.2, 0.72, 0.2], [-2.5, 0.8, -0.18], [-1.5, 0.62, 0.14], [2.4, 0.82, 0.2], [4.3, 0.7, -0.15]]) { const y = 0.42, top = y + h; panel(s, side, X + 0.012, [[z + 0.05, y], [z - 0.05, y], [z + l - 0.025, top], [z + l + 0.025, top]]); for (const [a, b] of [[0.42, -0.1], [0.34, 0.1], [0.12, 0.2], [-0.12, 0.2], [-0.34, 0.1], [-0.42, -0.1]]) { const p = [[z + l, top + 0.02], [z + l + a * 0.5, top + b * 0.7 + 0.1], [z + l + a, top + b]]; panel(s, side, X + 0.012, a < 0 ? p.reverse() : p); } } });
    s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (let i = 0; i < 7; i++) panel(s, side, X, rect(-4.86 + i * 1.32, 1.5, -3.68 + i * 1.32, 2.42)); });
    s.with({ ...P1 }, () => panel(s, side, X, rect(-L + 0.2, 2.5, L - 0.3, 2.66)));
  }
  for (const z of [3.02, 4.38]) s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => panel(s, -1, X + 0.02, rect(z - 0.46, 0.5, z + 0.46, 2.42)));   // doors on the kerb side
  s.with(GLASS, () => { s.poly([[1.06, 1.18, L + 0.02], [0.99, 2.36, L + 0.02], [-0.99, 2.36, L + 0.02], [-1.06, 1.18, L + 0.02]].map(([x, y, z]) => [x, y, z + 0.03])); s.poly([[-0.9, 1.5, -L - 0.02], [-0.88, 2.4, -L - 0.02], [0.88, 2.4, -L - 0.02], [0.9, 1.5, -L - 0.02]]); });
  s.with(DARK, () => s.box(-0.72, 2.46, L, 0.72, 2.78, L + 0.05)); s.with({ c: 0xffb43c, lamp: LAMP.ALWAYS }, () => { for (const [x, w] of [[-0.6, 0.12], [-0.42, 0.3], [-0.04, 0.2], [0.24, 0.1], [0.42, 0.2]]) s.box(x, 2.54, L + 0.04, x + w, 2.7, L + 0.06); });
  s.with({ c: 0x4a4652, gloss: 0.4 }, () => { s.body([[L - 0.1, 1.2, 0.34, 0.62], [L + 0.14, 1.08, 0.36, 0.58]], { r: 0.08 }); s.body([[-L - 0.14, 1.08, 0.36, 0.58], [-L + 0.1, 1.2, 0.34, 0.62]], { r: 0.08 }); both(s, () => { s.rod([1.12, 2.5, L - 0.05], [1.42, 2.36, L + 0.22], 0.025); s.box(1.36, 1.96, L + 0.16, 1.5, 2.36, L + 0.24); }); });
  lens(s, 0.86, 0.86, L + 0.03, 0.14, HEAD); lens(s, 0.9, 1.0, -L + 0.02, 0.12, TAIL); blinkers(s, 1.06, 1.12, L, -L);
  wheels(s, { r: 0.46, x: W + 0.02, w: 0.3, zf: 3.3, zr: -2.9, skin: X + 0.004, arch: 0.55, hub: { c: 0xb8bcc4, gloss: 0.6 } }); return s;
}
function swirl() {                                     // ice cream truck
  const s = new Shape(), W = 1.0;
  s.with({ c: 0xfdf6e8, gloss: 0.6 }, () => { s.body([[-2.6, 0.9, 0.34, 2.34, 0.86], [-2.5, W, 0.28, 2.4], [1.3, W, 0.28, 2.4], [1.42, 0.95, 0.3, 2.34, 0.9]], { r: 0.12, rb: 0.08 }); s.body([[1.3, 0.96, 0.28, 1.86, 0.84], [1.72, 0.95, 0.28, 1.74, 0.82], [2.1, 0.92, 0.28, 1.12, 0.88], [2.56, 0.84, 0.3, 0.98], [2.68, 0.7, 0.36, 0.86]], { r: 0.12, rb: 0.08 }); });
  // pink icing that drips over the edge of the box
  s.with(P1, () => { s.body([[-2.64, 0.92, 2.26, 2.44], [-2.52, 1.05, 2.22, 2.5], [1.34, 1.05, 2.22, 2.5], [1.47, 0.94, 2.26, 2.44]], { r: 0.1 }); for (const side of [1, -1]) for (let i = 0; i < 9; i++) { const z = -2.3 + i * 0.42, h = [0.34, 0.16, 0.26, 0.12, 0.4, 0.2, 0.3, 0.14, 0.24][i]; panel(s, side, 1.02, [[z + 0.17, 2.26], [z - 0.17, 2.26], [z - 0.15, 2.26 - h * 0.7], [z, 2.26 - h], [z + 0.15, 2.26 - h * 0.7]].reverse()); } });
  s.with(P2, () => { for (const side of [1, -1]) { panel(s, side, W + 0.012, rect(-2.44, 0.36, 1.28, 0.62)); } });
  s.with({ ...GLASS, lamp: LAMP.WINDOW, c: 0x2b4850 }, () => { for (const side of [1, -1]) panel(s, side, W + 0.014, rect(-1.5, 1.18, 0.5, 1.88)); }); s.with(GLASS, () => { s.poly([[0.8, 1.16, 2.1], [0.74, 1.68, 1.76], [-0.74, 1.68, 1.76], [-0.8, 1.16, 2.1]].map(([x, y, z]) => [x, y, z + 0.02])); for (const side of [1, -1]) s.poly((side > 0 ? [[0.965, 1.14, 2.0], [0.965, 1.14, 1.46], [0.86, 1.68, 1.46], [0.86, 1.68, 1.72]] : [[0.86, 1.68, 1.72], [0.86, 1.68, 1.46], [0.965, 1.14, 1.46], [0.965, 1.14, 2.0]]).map(([x, y, z]) => [side * x, y, z])); });
  for (const side of [1, -1]) for (let i = 0; i < 8; i++) s.with({ c: i % 2 ? 0xfdf6e8 : 0x25c0b7, gloss: 0.1 }, () => { const a = -1.52 + i * 0.255, b = a + 0.255, p = [[side * 1.02, 2.0, b], [side * 1.02, 2.0, a], [side * 1.5, 1.8, a], [side * 1.5, 1.8, b]]; s.leaf(p); });
  for (const side of [1, -1]) [[-2.2, 1.5], [-1.8, 1.05], [-2.05, 0.9], [0.8, 1.6], [1.1, 1.2], [0.75, 0.95], [-1.1, 0.9], [-0.3, 1.0], [0.2, 0.86]].forEach(([z, y], i) => s.with({ c: [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x2b55c9][i % 4], gloss: 0.5 }, () => { const a = i * 1.3, dx = Math.cos(a) * 0.09, dy = Math.sin(a) * 0.09; panel(s, side, W + 0.013, [[z + dx - dy * 0.35, y + dy + dx * 0.35], [z + dx + dy * 0.35, y + dy - dx * 0.35], [z - dx + dy * 0.35, y - dy - dx * 0.35], [z - dx - dy * 0.35, y - dy + dx * 0.35]].reverse()); }));
  s.at(0, 1.42, -2.63, { yaw: Math.PI }, () => {       // a cone painted on the back door
    s.with({ c: 0xd99a4e, gloss: 0.3 }, () => s.poly([[0, -0.62, 0], [0.28, 0.02, 0], [-0.28, 0.02, 0]])); s.with(P1, () => s.poly(Array.from({ length: 10 }, (_, i) => [0.36 * Math.cos(i * 0.628), 0.2 + 0.27 * Math.sin(i * 0.628), 0.004]))); s.with({ c: 0xfff3df }, () => s.poly(Array.from({ length: 8 }, (_, i) => [0.22 * Math.cos(i * 0.785), 0.42 + 0.17 * Math.sin(i * 0.785), 0.008])));
  });
  s.at(0, 2.46, -0.6, () => {                          // the giant cone
    s.with({ c: 0xd99a4e, gloss: 0.15 }, () => { s.cyl(0, 0.78, 0.24, 0.52, 10); s.cyl(0.78, 0.92, 0.58, 0.6, 10); }); s.with({ c: 0xfff3df, gloss: 0.6 }, () => { s.at(0, 1.06, 0, () => s.ball(0.6, 0.26, 0.6, 12, 5)); s.at(0.04, 1.36, 0.02, () => s.ball(0.46, 0.23, 0.46, 12, 5)); s.at(-0.02, 1.62, 0, () => s.ball(0.31, 0.2, 0.31, 10, 5)); s.at(0, 1.72, 0, () => s.cyl(0, 0.34, 0.18, 0, 8)); });
    s.with(P1, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.5 - i * 0.02, y = 1.16 + (i % 3) * 0.22; s.at(Math.cos(a) * r * (1 - (i % 3) * 0.24), y, Math.sin(a) * r * (1 - (i % 3) * 0.24), { yaw: a * 2, pitch: 0.5 }, () => s.box(-0.025, -0.025, -0.08, 0.025, 0.025, 0.08)); } }); s.with({ c: 0xd8232f, gloss: 0.8 }, () => s.at(0.1, 1.98, 0, () => s.ball(0.13, 0.13, 0.13, 8, 5)));
  });
  s.with(CHROME, () => { s.body([[2.58, 0.86, 0.3, 0.44], [2.8, 0.72, 0.32, 0.42]], { r: 0.05 }); s.body([[-2.76, 0.8, 0.34, 0.46], [-2.55, 0.94, 0.32, 0.48]], { r: 0.05 }); });
  lens(s, 0.62, 0.72, 2.6, 0.14, HEAD); lens(s, 0.76, 0.8, -2.6, 0.1, TAIL); blinkers(s, 0.76, 0.52, 2.6, -2.62);
  wheels(s, { r: 0.37, x: 1.04, zf: 1.86, zr: -1.6, skin: 1.022, hub: P1, arch: 0.44 }); return s;
}
function gulper() {                                    // garbage truck whose hopper is a hungry face
  const s = new Shape(), W = 1.18;
  s.with(P1, () => s.body([[1.75, 1.14, 0.5, 2.5, 1.06], [1.85, W, 0.44, 2.56, 1.1], [3.1, W, 0.44, 2.5, 1.06], [3.42, 1.12, 0.46, 1.5, 1.1], [3.5, 0.98, 0.56, 1.36, 0.96]], { r: 0.16, rb: 0.08 }));
  s.with(GLASS, () => { s.poly([[1.04, 1.52, 3.44], [0.98, 2.34, 3.17], [-0.98, 2.34, 3.17], [-1.04, 1.52, 3.44]].map(([x, y, z]) => [x, y, z + 0.015])); for (const side of [1, -1]) s.poly((side > 0 ? [[1.17, 1.5, 3.2], [1.17, 1.5, 2.2], [1.105, 2.2, 2.2], [1.105, 2.2, 3.0]] : [[1.105, 2.2, 3.0], [1.105, 2.2, 2.2], [1.17, 1.5, 2.2], [1.17, 1.5, 3.2]]).map(([x, y, z]) => [side * (x + 0.012), y, z])); });
  s.with(P2, () => { s.body([[-3.0, 1.1, 0.72, 2.9], [-2.9, 1.2, 0.66, 3.02], [1.45, 1.2, 0.66, 3.02], [1.62, 1.08, 0.76, 2.86]], { r: 0.42, rb: 0.16, k: 3, caps: true }); });
  s.with({ ...P1 }, () => { for (const z of [-2.2, -1.1, 0, 1.0]) s.body([[z - 0.06, 1.24, 0.64, 3.07], [z + 0.06, 1.24, 0.64, 3.07]], { r: 0.44, rb: 0.16, k: 3 }); });
  s.with({ c: 0x4a4652, gloss: 0.3 }, () => { s.box(-0.5, 0.46, -3.0, 0.5, 0.74, 3.0); s.body([[3.42, 1.16, 0.42, 0.66], [3.66, 1.0, 0.44, 0.62]], { r: 0.07 }); });
  // the mouth
  s.with(P1, () => { s.body([[-3.7, 1.0, 2.0, 2.72, 0.92], [-3.45, 1.16, 1.94, 2.94, 1.0], [-2.95, 1.2, 1.9, 3.0, 1.0]], { r: 0.24 }); s.body([[-3.82, 1.0, 0.56, 0.92], [-3.6, 1.16, 0.5, 1.0], [-2.95, 1.18, 0.5, 1.02]], { r: 0.14 }); both(s, () => s.box(0.98, 0.9, -3.5, 1.17, 2.05, -2.95)); }); s.with({ c: 0x3a1420, gloss: 0 }, () => s.poly([[-1.0, 0.95, -3.06], [-1.0, 2.05, -3.06], [1.0, 2.05, -3.06], [1.0, 0.95, -3.06]]));
  s.with({ c: 0xfaf4e4, gloss: 0.4 }, () => { for (let i = 0; i < 6; i++) { const x = -0.82 + i * 0.33; s.at(x, 1.99, -3.52, () => s.cyl(-0.26, 0, 0, 0.12, 4)); s.at(x + 0.16, 0.95, -3.6, () => s.cyl(0, 0.22, 0.11, 0, 4)); } both(s, () => s.at(0.46, 2.72, -3.62, () => s.ball(0.25, 0.27, 0.16, 9, 6))); }); s.with(DARK, () => both(s, () => s.at(0.42, 2.7, -3.75, () => s.ball(0.11, 0.13, 0.06, 7, 4)))); s.with({ c: 0xf08aa6, gloss: 0.3 }, () => s.body([[-3.86, 0.26, 0.9, 0.98], [-3.5, 0.42, 0.98, 1.08], [-3.05, 0.46, 1.0, 1.1]], { r: 0.04 }));
  s.with({ c: 0xff8a1c, lamp: LAMP.BEACON, gloss: 0.6 }, () => s.at(0.5, 2.54, 2.4, () => s.cyl(0, 0.2, 0.12, 0.1, 8)));
  lens(s, 0.8, 0.94, 3.46, 0.15, HEAD); lens(s, 0.95, 0.76, -3.76, 0.11, TAIL); blinkers(s, 1.0, 1.2, 3.42, -3.62);
  wheels(s, { r: 0.48, x: 1.22, w: 0.3, zf: 2.55, zr: -1.7, skin: 1.205, hub: { c: 0xf6f1e6, gloss: 0.3 }, arch: 0.56 }); return s;
}

/** Half sizes, wheel base, manners and paint. n: how many of each roam the city. wheel: [radius, front axle z, rear axle z, steering pivot x]. */
export const KINDS = [
  { id: 'pip', make: pip, n: 10, v: 11.5, a: 2.8, paint: [[0xf2ac2e, 0xf6ecd6], [0x25c0b7, 0xf6ecd6], [0xee6f5a, 0xf6ecd6], [0x7fb6e6, 0x2f4f8a], [0xa6d13f, 0xf6ecd6], [0xf7b7c9, 0xb8486a]], wheel: [0.31, 1.08, -1.08, 0.74], head: [0.5, 0.66, 1.68], tail: [0.56, 0.66, -1.7] },
  { id: 'marlin', make: marlin, n: 6, v: 10, a: 2, paint: [[0x1f9e98, 0xf3dfb8], [0xcf3b25, 0xf6ecd6], [0x6b3f74, 0xf7b7c9], [0xf3dfb8, 0x9c3b2e], [0x2b55c9, 0xf6f1e6]], wheel: [0.33, 1.7, -1.62, 0.87], head: [0.62, 0.56, 2.68], tail: [0.84, 0.74, -2.94] },
  { id: 'dawdler', make: dawdler, n: 5, v: 9.5, a: 1.9, paint: [[0xff7f3b, 0xf6ecd6], [0x4f9aa8, 0xf6ecd6], [0x7da04a, 0xf6f1e6], [0xd9548a, 0xfbe3c4]], wheel: [0.34, 1.42, -1.42, 0.83], head: [0.58, 0.8, 2.36], tail: [0.7, 0.78, -2.28] },
  { id: 'taxi', make: taxi, n: 7, v: 12, a: 3, paint: [[0xffffff, 0xffffff]], wheel: [0.33, 1.4, -1.36, 0.83], head: [0.6, 0.64, 2.22], tail: [0.66, 0.7, -2.24] },
  { id: 'bus', make: palmliner, n: 3, v: 9, a: 1.4, big: true, box: 'bus', paint: [[0x25c0b7, 0xffffff], [0xee6f5a, 0xffffff]], wheel: [0.46, 3.3, -2.9, 1.1], head: [0.86, 0.86, 5.14], tail: [0.9, 1.0, -5.26] },
  { id: 'swirl', make: swirl, n: 3, v: 8, a: 1.6, paint: [[0xff7fae, 0x25c0b7], [0xb58ae0, 0xf2ac2e]], wheel: [0.37, 1.86, -1.6, 0.94], head: [0.62, 0.72, 2.7], tail: [0.76, 0.8, -2.68] },
  { id: 'gulper', make: gulper, n: 2, v: 8.5, a: 1.4, big: true, paint: [[0x7fb23a, 0xe9e2cf], [0xf2902e, 0x8fb8b0]], wheel: [0.48, 2.55, -1.7, 1.05], head: [0.8, 0.94, 3.56], tail: [0.95, 0.76, -3.84] },
];

const VHEAD = /* glsl */`uniform vec4 uAxle; in vec4 iPos, iPose, iLamp, iC1, iC2; in float iTip;`;
// iPos x y z heading · iPose wheel roll, steer, dive, lean · iLamp brake, left, right, seed · iTip nose down
const VBODY = /* glsl */`
if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
if (part.x > .5) {
  float zc = part.x < 1.5 ? uAxle.y : uAxle.z; vec2 o = vec2(uAxle.x, zc), c = vec2(cos(iPose.x), sin(iPose.x)); vec2 q = transformed.yz - o; transformed.yz = o + vec2(q.x * c.x - q.y * c.y, q.x * c.y + q.y * c.x); q = objectNormal.yz; objectNormal.yz = vec2(q.x * c.x - q.y * c.y, q.x * c.y + q.y * c.x);
  if (part.x < 1.5) { float px = sign(transformed.x) * uAxle.w; transformed.xz = vec2(px, zc) + turn2(transformed.xz - vec2(px, zc), iPose.y); objectNormal.xz = turn2(objectNormal.xz, iPose.y); }
} else { transformed.y += transformed.x * iPose.w - transformed.z * iPose.z + sin(uTime * 23. + iLamp.w * 40.) * .003; transformed.x -= (transformed.y - .5) * iPose.w; transformed.z += (transformed.y - .5) * iPose.z; }
float L = part.z, blink = step(.5, fract(uTime * 1.5 + iLamp.w));
if (L > .5) {
  if (L < 1.5) vEmit = vDye.rgb * mix(.25, 2.6, uNight); else if (L < 2.5) vEmit = vDye.rgb * (uNight * .7 + iLamp.x * 1.5); else if (L < 3.5) vEmit = vDye.rgb * blink * iLamp.y * 1.6; else if (L < 4.5) vEmit = vDye.rgb * blink * iLamp.z * 1.6;
  else if (L < 5.5) { vEmit = vec3(1., .66, .34) * uNight * (.5 + .22 * sin(position.z * 3.1 + iLamp.w * 9.)); vGloss = mix(vGloss, .5, uNight); } else if (L < 6.5) vEmit = vDye.rgb * mix(.45, 1.9, uNight); else vEmit = vDye.rgb * pow(max(0., sin(uTime * 7. + iLamp.w * 6.)), 4.) * 3.;
}
{ float c = cos(iTip), s = sin(iTip); transformed.yz = vec2(transformed.y * c - transformed.z * s, transformed.z * c + transformed.y * s); objectNormal.yz = vec2(objectNormal.y * c - objectNormal.z * s, objectNormal.z * c + objectNormal.y * s); }
transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz;`;

/** One Batch per kind, with its measured size. */
export function makeFleet() {
  return KINDS.map((K) => {
    const g = K.make().geometry(); g.computeBoundingBox(); const b = g.boundingBox, hx = Math.min(b.max.x, K.wheel[3] + 0.22), hz = (b.max.z - b.min.z) / 2;
    const batch = new Batch(g, shapeMaterial({ name: 'vehicle', head: VHEAD, body: VBODY, uniforms: { uAxle: { value: K.wheel } } }), K.n, { iPos: [4, 'f32'], iPose: [4, 'f32'], iLamp: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'], iTip: [1, 'f32'] });
    return { ...K, batch, hx, hz, off: (b.max.z + b.min.z) / 2, h: K.id === 'swirl' ? 2.5 : K.id === 'marlin' ? 1.0 : b.max.y, wb: K.wheel[1] - K.wheel[2] };
  });
}
