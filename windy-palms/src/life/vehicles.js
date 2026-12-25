// The cars of Windy Palms: invented shapes, no real makes. Nose towards +Z, left side +X, wheels on y = 0.
// Each one is a joke you can read from across the street: a lemon, a fish, a loaf of bread, a flamingo cab, a bus in sunglasses.
import { Shape, shapeMaterial, Batch, LAMP, GLASS, CHROME, RUBBER, DARK } from './shape.js';
import { ink, inkWidth } from './letters.js';

const P1 = { slot: 1, gloss: 0.72 }, P2 = { slot: 2, gloss: 0.72 }, CREAM = { c: 0xf6ecd6, gloss: 0.6 }, TAU = Math.PI * 2;
const both = (s, fn) => { fn(s); s.at(0, 0, 0, { sx: -1 }, () => fn(s)); };
const lamp = (kind, c) => ({ c, lamp: kind, gloss: 0.5 });
const HEAD = lamp(LAMP.HEAD, 0xfff1d2), TAIL = lamp(LAMP.TAIL, 0xe02a22);

/** Four wheels, each with a dark arch behind it unless arch is 0. x: outer face, w: tyre width. */
function wheels(s, { r, x, w = 0.2, zf, zr, hub = CHROME, wall = 0x2b2830, arch = r * 1.24, skin = x - 0.03 }) {
  both(s, () => { for (const [z, part] of [[zf, 1], [zr, 2]]) {
    if (arch) s.with({ ...DARK, part: 0 }, () => s.poly(Array.from({ length: 9 }, (_, i) => { const a = -0.25 + (Math.PI + 0.5) * (1 - i / 8); return [skin, r + arch * Math.sin(a), z + arch * Math.cos(a)]; })));
    s.with({ ...RUBBER, part, slot: 0 }, () => s.at(x - w, r, z, { roll: -Math.PI / 2 }, () => { s.cyl(0, w, r, r, 11, { caps: false }); s.with({ c: wall }, () => s.cyl(w, w + 0.012, r, r * 0.6, 11, { caps: false })); s.with(hub, () => s.cyl(w + 0.012, w + 0.05, r * 0.62, 0, 7, { caps: false })); }));
  } });
}
/** A pair of lamps: flat domes bulging forwards or backwards, tall, wide or round. */
const lens = (s, x, y, z, rx, st, ry = rx, n = 8) => { const d = z < 0 ? -1 : 1, q = Math.min(rx, ry), R = (k, h) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, h * q]; }); both(s, () => s.with(st, () => s.at(x, y, z, { sz: d }, () => { s.loft([R(1.04, -0.5), R(0.94, 0.25), R(0.45, 0.52)], { caps: false }); s.poly(R(0.45, 0.52)); }))); };
const blinkers = (s, x, y, zf, zr, xr = x, yr = y) => { for (const [side, kind] of [[1, LAMP.LEFT], [-1, LAMP.RIGHT]]) s.with(lamp(kind, 0xf59a2c), () => { s.at(side * x, y, zf, () => s.box(-0.05, -0.04, -0.045, 0.05, 0.04, 0.045)); s.at(side * xr, yr, zr, () => s.box(-0.05, -0.04, -0.045, 0.05, 0.04, 0.045)); }); };
/** Flat panel on the left or right side. pts: [z, y] counter-clockwise seen from the left (+X). */
const panel = (s, side, x, pts) => { const p = pts.map(([z, y]) => [side * x, y, z]); s.poly(side > 0 ? p : p.reverse()); };
const rect = (z0, y0, z1, y1) => [[z1, y0], [z0, y0], [z0, y1], [z1, y1]];
/** Loft whose faces are painted one by one: pick(i, j) gives the style of side j between ring i and the next. */
function coat(s, rings, pick) {
  const n = rings[0].length, by = new Map(); for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const st = pick(i, j); if (!by.has(st)) by.set(st, []); by.get(st).push([i, j]); }
  for (const [st, list] of by) if (st) s.with(st, () => { for (const [i, j] of list) { const k = (j + 1) % n; s.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]); } });
}
/** Tube along a curve in the plane x = 0. path: [y, z, radius, half width?]. */
function tube(s, path, n = 6, caps = true) {
  s.loft(path.map(([y, z, r, rx = r], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dy = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return Array.from({ length: n }, (_, k) => { const t = TAU * k / n; return [rx * Math.cos(t), y + dz * r * Math.sin(t), z - dy * r * Math.sin(t)]; }); }), { caps });
}
/** Lettering on a flat side (side 1 or -1) or on the back (side 0). zc or xc: middle, y: top, px: size of a letter pixel. */
function sign(s, text, { side = 0, at = 0, x = 0, z = 0, y, px, st }) {
  const w = inkWidth(text); s.with(st, () => ink(text, (a, b, c, d) => { const y1 = y - c * px, y0 = y - d * px; if (side) { const q = (u) => at + side * (w / 2 - u) * px; s.poly([[side * x, y0, q(a)], [side * x, y0, q(b)], [side * x, y1, q(b)], [side * x, y1, q(a)]]); } else { const q = (u) => at + (w / 2 - u) * px; s.poly([[q(a), y0, z], [q(b), y0, z], [q(b), y1, z], [q(a), y1, z]]); } }));
}

function pip() {                                       // somebody sold you a lemon: citrus on wheels, one leaf, no refunds
  const s = new Shape(), N = 14, CY = 0.87, HX = 0.87, HY = 0.67, LZ = 1.74;
  const ST = [[-1, 0.05], [-0.95, 0.19], [-0.85, 0.42], [-0.62, 0.76], [-0.28, 0.97], [0.06, 1], [0.37, 0.92], [0.66, 0.7], [0.85, 0.4], [0.93, 0.21], [1, 0.12]];
  const rings = ST.map(([t, k]) => Array.from({ length: N }, (_, j) => { const a = TAU * j / N, fat = (v) => Math.sign(v) * Math.abs(v) ** 0.86; return [HX * k * fat(Math.cos(a)), Math.max(0.23, CY + HY * k * fat(Math.sin(a))), t * LZ]; }));
  // the window is a visor: a band down each side that meets across the front
  coat(s, rings, (i, j) => ((j === 1 || j === 5) && i >= 3 && i <= 6) || (i === 6 && j > 1 && j < 5) ? GLASS : P1); s.with(P1, () => s.poly([...rings[0]].reverse()));
  s.with(DARK, () => s.box(-0.58, 0.2, -1.2, 0.58, 0.5, 1.2)); both(s, () => s.with(P2, () => { for (const z of [1.02, -1.02]) { const A = Array.from({ length: 6 }, (_, i) => { const a = 0.05 + (Math.PI - 0.1) * i / 5; return [0.31 + 0.4 * Math.sin(a), z + 0.4 * Math.cos(a)]; }); for (let i = 0; i < 5; i++) { const [y0, z0] = A[i], [y1, z1] = A[i + 1], q = (y, zz, k) => [0.905, 0.31 + (y - 0.31) * k, z + (zz - z) * k]; s.quad([0.88, y0, z0], [0.88, y1, z1], [0.5, y1, z1], [0.5, y0, z0]); s.quad(q(y0, z0, 0.84), q(y1, z1, 0.84), [0.88, y1, z1], [0.88, y0, z0]); } } }));
  s.with({ c: 0x7a5a34, gloss: 0.1 }, () => tube(s, [[0.87, -1.7, 0.05], [0.95, -1.84, 0.045]], 5)); s.with({ c: 0x4f8f3a, gloss: 0.4 }, () => { for (const [x, y, z, w] of [[0.36, 1.32, -1.92, 0.2], [-0.2, 1.62, -1.72, 0.16]]) { const a = [0, 0.94, -1.8], m = [x * 0.5, y * 0.5 + 0.5, z * 0.5 - 0.95], t = [x, y, z]; s.leaf([a, [m[0] + w, m[1] - 0.06, m[2]], t, m]); s.leaf([a, m, t, [m[0] - w, m[1] - 0.06, m[2]]]); } });
  s.with(HEAD, () => s.at(0, CY, LZ - 0.05, () => s.ball(0.17, 0.15, 0.13, 9, 5))); lens(s, 0.4, 0.82, -1.38, 0.08, TAIL, 0.11); blinkers(s, 0.6, 0.8, 1.02, -1.16, 0.58, 0.8);
  wheels(s, { r: 0.31, x: 0.86, zf: 1.02, zr: -1.02, arch: 0, hub: P2 }); return s;
}
function marlin() {                                    // an open cruiser that is mostly fish, with a relaxed driver and a tennis ball for safety
  const s = new Shape(), BELLY = { slot: 2, gloss: 0.6 };
  const T = [[-2.62, 0.1, 0.5, 0.74], [-2.35, 0.34, 0.4, 0.82], [-2.0, 0.8, 0.27, 0.85], [-1.4, 0.94, 0.23, 0.84], [0, 0.96, 0.22, 0.83], [1.3, 0.95, 0.23, 0.83], [2.0, 0.86, 0.26, 0.8], [2.42, 0.58, 0.32, 0.72], [2.62, 0.24, 0.42, 0.62]];
  const R = T.map(([z, w, a, b]) => { const h = b - a, q = [[0.8, 0], [1, 0.16], [1, 0.5], [0.95, 0.84], [0.72, 1]]; return [...q.map(([x, y]) => [w * x, a + h * y, z]), ...q.reverse().map(([x, y]) => [-w * x, a + h * y, z])]; });
  coat(s, R, (i, j) => (j === 0 || j === 1 || j === 7 || j === 8 || j === 9 ? BELLY : P1)); s.with(P1, () => { s.poly(R.at(-1)); s.poly([...R[0]].reverse()); });
  s.with(CREAM, () => tube(s, [[0.53, 2.56, 0.11], [0.52, 2.78, 0.045], [0.52, 2.86, 0.035]], 6, false)); s.with({ c: 0xd6f04a, gloss: 0 }, () => s.at(0, 0.52, 2.93, () => s.ball(0.105, 0.105, 0.105, 8, 5)));
  // one tail, one sail, two flippers
  s.with({ ...P1, gloss: 0.5 }, () => { s.plate([[-2.3, 0.72], [-2.52, 0.56], [-2.98, 0.34], [-2.8, 0.66], [-2.98, 1.42], [-2.72, 1.24]], 0.07); s.plate([[-1.24, 0.8], [-2.2, 0.8], [-2.28, 0.92], [-1.62, 1.14], [-1.4, 1.42], [-1.27, 1.2]], 0.05); both(s, () => s.at(0.94, 0.44, 0.7, { roll: -0.45 }, () => s.leaf([[0, 0, 0.2], [0, 0, -0.22], [0.26, 0, -0.5], [0.23, 0, -0.2]]))); });
  s.with({ c: 0x4a2f3a, gloss: 0 }, () => s.poly([[0.68, 0.838, -1.12], [0.7, 0.838, 0.66], [-0.7, 0.838, 0.66], [-0.68, 0.838, -1.12]]));
  s.with(BELLY, () => { for (const z of [-0.98, -0.06]) s.body([[z - 0.1, 0.6, 0.8, 1.12], [z + 0.1, 0.64, 0.8, 1.12], [z + 0.42, 0.64, 0.8, 0.9]], { r: 0.09 }); });
  s.with(GLASS, () => s.leaf([[0.74, 0.82, 0.74], [0.5, 1.2, 0.5], [-0.5, 1.2, 0.5], [-0.74, 0.82, 0.74]])); s.with(CHROME, () => { s.rod([-0.5, 1.205, 0.5], [0.5, 1.205, 0.5], 0.022); both(s, () => s.rod([0.75, 0.81, 0.745], [0.5, 1.205, 0.5], 0.022)); });
  s.at(0.34, 0.86, 0.04, () => { s.with({ c: 0xf2ac2e, gloss: 0 }, () => s.at(0, 0.2, 0, () => s.ball(0.21, 0.27, 0.15, 7, 5))); s.with({ c: 0xc98a62, gloss: 0 }, () => { s.at(0, 0.56, 0.02, () => s.ball(0.12, 0.145, 0.13, 7, 5)); s.rod([0.16, 0.28, 0.02], [0.14, 0.2, 0.42], 0.035); s.rod([-0.16, 0.28, 0.02], [-0.14, 0.2, 0.42], 0.035); }); s.with({ c: 0x9c3b2e, gloss: 0 }, () => s.at(0, 0.66, 0.02, () => { s.cyl(0, 0.015, 0.24, 0.24, 9); s.cyl(0, 0.1, 0.13, 0.1, 8); })); s.with(DARK, () => s.box(-0.11, 0.56, 0.1, 0.11, 0.61, 0.165)); });
  // round eyes on the cheeks shine forwards; the mouth is a chrome grin
  both(s, () => { s.at(0.6, 0.6, 2.36, { yaw: 0.75 }, () => { const c = (r, z, n) => Array.from({ length: n }, (_, i) => [Math.cos(TAU * i / n) * r, Math.sin(TAU * i / n) * r, z]); s.with(HEAD, () => { s.loft([c(0.15, -0.08, 9), c(0.13, 0.05, 9)], { caps: false }); s.poly(c(0.13, 0.05, 9)); }); s.with(DARK, () => s.poly(c(0.055, 0.063, 6).map(([x, y, z]) => [x - 0.02, y, z]))); }); s.with(CHROME, () => s.rod([0.82, 0.37, 2.1], [0.2, 0.43, 2.62], 0.022)); s.with({ ...P1, gloss: 0.3 }, () => { for (const z of [1.02, 0.91]) panel(s, 1, 0.965, [[z, 0.42], [z - 0.05, 0.42], [z - 0.11, 0.72], [z - 0.06, 0.72]]); }); });
  lens(s, 0.36, 0.62, -2.34, 0.08, TAIL); blinkers(s, 0.88, 0.5, 1.98, -2.02, 0.84); wheels(s, { r: 0.33, x: 0.965, zf: 1.42, zr: -1.52, wall: 0xf1ece0, skin: 0.963, arch: 0.38 }); return s;
}
/** Outline of a slice of bread, k: scale about its middle. */
const SLICE = [[0.78, 0.3], [0.9, 0.42], [0.9, 1.5], [0.97, 1.64], [1.0, 1.84], [0.93, 2.05], [0.71, 2.21], [0.36, 2.28], [0, 2.2]];
const slice = (z, k, lift = 1) => { const h = SLICE.map(([x, y]) => [x * k, 1.25 + (y - 1.25) * k * lift, z]); return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])]; };
function loafer() {                                    // the bakery van is the loaf
  const s = new Shape(), CRUMB = { c: 0xfbe6bd, gloss: 0.12 }, CRUST = { slot: 1, gloss: 0.34 }, SIDE = { c: 0xecb566, gloss: 0.25 }, INK = { slot: 2, gloss: 0.4 }, WOOD = { c: 0xb98456, gloss: 0.25 };
  coat(s, [slice(-2.12, 0.95), slice(-1.98, 1), slice(-0.9, 1, 1.03), slice(0.9, 1, 1.03), slice(1.98, 1), slice(2.12, 0.95)], (i, j) => (j < 2 || j > 13 ? SIDE : CRUST)); s.with(CRUMB, () => { s.poly(slice(2.12, 0.95)); s.poly(slice(-2.12, 0.95).reverse()); });
  // windscreen follows the slice; one window each side, none behind
  s.with(GLASS, () => { const h = [[0.66, 1.2], [0.72, 1.66], [0.7, 1.84], [0.56, 1.98], [0.32, 2.04], [0, 1.98]]; s.poly([...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, 2.135])); for (const d of [1, -1]) panel(s, d, 0.912, [[1.84, 1.04], [1.12, 1.04], [1.12, 1.48], [1.78, 1.48]]); });
  for (const d of [1, -1]) sign(s, 'LOAFING', { side: d, at: -0.42, x: 0.912, y: 1.36, px: 0.054, st: INK }); sign(s, 'YEAST COAST', { z: -2.135, y: 1.72, px: 0.0225, st: INK });
  // three cuts across the top, and butter that has started to go
  s.with({ c: 0xf0c888, gloss: 0.15 }, () => { for (const z of [-1.62, -0.98, -0.34]) { const top = slice(0, 1, 1.03).slice(5, 12).map(([x, y], i) => ({ x, y: y + 0.014, z: z + x * 0.42, w: [0.01, 0.07, 0.11, 0.12, 0.11, 0.07, 0.01][i] })); for (let i = 0; i < 6; i++) { const a = top[i], b = top[i + 1]; s.quad([a.x, a.y, a.z + a.w], [a.x, a.y, a.z - a.w], [b.x, b.y, b.z - b.w], [b.x, b.y, b.z + b.w]); } } });
  s.with({ c: 0xffdf6b, gloss: 0.8 }, () => { s.at(0.05, 2.27, 0.72, { yaw: 0.3 }, () => { s.cyl(0, 0.05, 0.5, 0.43, 10); s.body([[-0.2, 0.25, 0.04, 0.2], [0.2, 0.25, 0.04, 0.2]], { r: 0.035, k: 1 }); }); both(s, () => s.at(0.82, 2.1, 0.8, { roll: -0.95 }, () => s.body([[-0.09, 0.2, -0.02, 0.05], [0.09, 0.2, -0.02, 0.05]], { r: 0.03, k: 1 }))); });
  // it rides on a chopping board, handle to the back
  s.with(WOOD, () => { s.body([[1.9, 0.97, 0.3, 0.44], [2.3, 0.97, 0.3, 0.44], [2.4, 0.84, 0.31, 0.43]], { r: 0.05, k: 1 }); s.body([[-2.3, 0.97, 0.3, 0.44], [-1.9, 0.97, 0.3, 0.44]], { r: 0.05, k: 1 }); s.body([[-2.66, 0.12, 0.32, 0.42], [-2.58, 0.2, 0.32, 0.42], [-2.28, 0.2, 0.32, 0.42]], { r: 0.04, k: 1 }); }); s.with(DARK, () => s.at(0, 0.434, -2.5, () => s.poly(Array.from({ length: 7 }, (_, i) => [0.07 * Math.cos(TAU * i / 7), 0, -0.07 * Math.sin(TAU * i / 7)]))));
  lens(s, 0.6, 0.74, 2.12, 0.17, HEAD, 0.075); lens(s, 0.66, 0.74, -2.12, 0.08, TAIL, 0.14); blinkers(s, 0.66, 0.94, 2.12, -2.12, 0.66, 0.98);
  wheels(s, { r: 0.34, x: 0.93, zf: 1.4, zr: -1.4, skin: 0.912, hub: WOOD, arch: 0.4 }); return s;
}
function taxi() {                                      // the flamingo cab: hot pink, folded wings, and the roof light sits up and looks ahead
  const s = new Shape(), PINK = { c: 0xf2477f, gloss: 0.72 }, DEEP = { c: 0xc92762, gloss: 0.5 }, SOFT = { c: 0xff86ad, gloss: 0.5 }, TEAL = { c: 0x1fb8b0, gloss: 0.6 };
  s.with(PINK, () => s.body([[-2.2, 0.56, 0.5, 0.98], [-2.04, 0.78, 0.34, 1.04], [-1.5, 0.9, 0.24, 0.99], [-0.6, 0.92, 0.22, 0.95], [0.8, 0.91, 0.22, 0.93], [1.5, 0.86, 0.24, 0.83], [1.98, 0.74, 0.28, 0.7], [2.18, 0.54, 0.36, 0.6]], { r: 0.2, rb: 0.1 }));
  s.with(GLASS, () => s.body([[-1.52, 0.64, 0.84, 1.0, 0.56], [-1.08, 0.79, 0.84, 1.46, 0.62], [-0.4, 0.82, 0.84, 1.58, 0.66], [0.3, 0.8, 0.84, 1.48, 0.62], [0.98, 0.7, 0.84, 0.95, 0.6]], { r: 0.18 }));
  s.with(CREAM, () => { s.body([[-1.2, 0.56, 1.4, 1.48], [-0.98, 0.67, 1.5, 1.6], [-0.35, 0.7, 1.57, 1.68], [0.22, 0.66, 1.49, 1.58], [0.4, 0.56, 1.4, 1.47]], { r: 0.05 }); both(s, () => { s.rod([0.8, 0.95, -0.42], [0.67, 1.56, -0.42], 0.045); s.rod([0.73, 0.95, 0.9], [0.62, 1.45, 0.36], 0.035); }); });
  for (const side of [1, -1]) {
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) s.with((i + j) % 2 ? TEAL : CREAM, () => panel(s, side, 0.935, rect(-1.16 + i * 0.16, 0.78 + j * 0.08, -1.0 + i * 0.16, 0.86 + j * 0.08)));
    const plume = (z, y, h, w) => panel(s, side, 0.935, [[z + w * 0.72, y - h * 0.68], [z - w * 0.5, y - h], [z - w * 1.25, y - h * 0.62], [z - w, y], [z + w, y]]); s.with(DEEP, () => { for (let i = 0; i < 6; i++) plume(0.55 - i * 0.3, 0.78, 0.38 - i * 0.012, 0.15); });
    s.with(SOFT, () => { for (let i = 0; i < 3; i++) { const z = 0.52 - i * 0.3; panel(s, side, 0.948, [[z + 0.11, 0.64], [z - 0.05, 0.56], [z - 0.17, 0.64], [z - 0.15, 0.78], [z + 0.15, 0.78]]); } });
  }
  s.with(SOFT, () => { for (const a of [-0.42, 0, 0.42]) s.at(a * 0.5, 0.96, -1.88, { roll: -a, pitch: -0.62 }, () => s.leaf([[0.09, 0, 0], [0.15, 0.3, 0], [0, 0.46, 0], [-0.15, 0.3, 0], [-0.09, 0, 0]])); });   // tail feathers
  // the bird: a lit body, a dark-tipped beak
  s.with(TEAL, () => s.body([[-0.7, 0.3, 1.66, 1.72], [0.02, 0.3, 1.66, 1.72]], { r: 0.02, k: 1 })); s.with({ c: 0xffc0cf, lamp: LAMP.ALWAYS }, () => s.at(0, 1.88, -0.36, { pitch: -0.12 }, () => s.ball(0.24, 0.19, 0.38, 8, 5)));
  s.with(PINK, () => tube(s, [[1.86, -0.12, 0.1], [1.96, 0.06, 0.08], [2.12, 0.12, 0.062], [2.28, 0.04, 0.055], [2.43, 0, 0.058], [2.54, 0.09, 0.085], [2.54, 0.2, 0.075], [2.49, 0.29, 0.045]], 6)); s.with({ c: 0x241a26, gloss: 0.6 }, () => { tube(s, [[2.492, 0.285, 0.047], [2.42, 0.37, 0.038], [2.33, 0.39, 0.012]], 5); both(s, () => s.at(0.075, 2.57, 0.13, () => s.box(-0.012, -0.018, -0.018, 0.016, 0.018, 0.018))); });
  s.with(TEAL, () => { s.body([[2.06, 0.8, 0.3, 0.44], [2.26, 0.62, 0.32, 0.42]], { r: 0.05 }); s.body([[-2.32, 0.64, 0.34, 0.46], [-2.08, 0.82, 0.32, 0.48]], { r: 0.05 }); });
  lens(s, 0.5, 0.58, 2.1, 0.09, HEAD, 0.13); lens(s, 0.44, 0.74, -2.2, 0.12, TAIL, 0.08); blinkers(s, 0.7, 0.54, 1.96, -2.06, 0.72, 0.72);
  wheels(s, { r: 0.33, x: 0.95, zf: 1.36, zr: -1.4, hub: TEAL, skin: 0.93 }); return s;
}
function palmliner() {                                 // city bus on permanent holiday: sunset down each side, sunglasses up front
  const s = new Shape(), W = 1.26, L = 5.2, X = W + 0.012, F = L + 0.045, FRAME = { slot: 1, gloss: 0.8 };
  s.with(CREAM, () => s.body([[-L, 1.12, 0.4, 2.9, 1.04], [-L + 0.14, W, 0.34, 3.0, 1.2], [L - 0.24, W, 0.34, 3.0, 1.2], [L - 0.04, 1.18, 0.36, 2.9, 1.1], [L + 0.03, 1.02, 0.44, 2.74, 0.96]], { r: 0.26, rb: 0.08 }));
  s.with(P1, () => { s.body([[-4.4, 0.8, 2.98, 3.16], [-3.2, 0.8, 2.98, 3.16]], { r: 0.08 }); });
  const bands = [[0.42, 0.62, 0x6b3f74], [0.62, 0.84, 0xe04a6e], [0.84, 1.08, 0xff7f5a], [1.08, 1.34, 0xf9b45c]];
  for (const side of [1, -1]) {
    for (const [y0, y1, c] of bands) s.with({ c, gloss: 0.55 }, () => panel(s, side, X, rect(-L + 0.2, y0, L - 0.3, y1)));
    s.with({ c: 0xffe9b0, gloss: 0.5 }, () => { const cz = 0.4; panel(s, side, X + 0.012, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [cz - 0.52 * Math.cos(a), 0.84 + 0.44 * Math.sin(a)]; })); });
    s.with({ c: 0x2f1f45, gloss: 0.4 }, () => { for (const [z, h, l] of [[-4.2, 0.72, 0.2], [-1.95, 0.8, -0.18], [-1.1, 0.62, 0.14], [2.2, 0.82, 0.2]]) { const y = 0.42, top = y + h; panel(s, side, X + 0.026, [[z + 0.05, y], [z - 0.05, y], [z + l - 0.025, top], [z + l + 0.025, top]]); for (const [a, b] of [[0.42, -0.1], [0.34, 0.1], [0.12, 0.2], [-0.12, 0.2], [-0.34, 0.1], [-0.42, -0.1]]) { const p = [[z + l, top + 0.02], [z + l + a * 0.5, top + b * 0.7 + 0.1], [z + l + a, top + b]]; panel(s, side, X + 0.026, a < 0 ? p.reverse() : p); } } });
    s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (let i = 0; i < 7; i++) panel(s, side, X, rect(-4.86 + i * 1.32, 1.5, -3.68 + i * 1.32, 2.42)); });
    s.with(P1, () => panel(s, side, X, rect(-L + 0.2, 2.5, L - 0.3, 2.66))); s.with(FRAME, () => s.at(side * (W + 0.02), 0, 0, () => s.box(-0.05, 2.0, L - 0.85, 0.05, 2.12, L - 0.02)));
  }
  // folding doors on the kerb side: one ahead of the front wheel, one between the axles
  for (const z of [4.4, 1.15]) { s.with({ c: 0x4a4652, gloss: 0.4 }, () => panel(s, -1, X + 0.026, rect(z - 0.5, 0.44, z + 0.5, 2.46))); s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (const o of [-0.235, 0.235]) panel(s, -1, X + 0.04, rect(z + o - 0.2, 0.52, z + o + 0.2, 2.38)); }); }
  s.with(GLASS, () => s.poly([[-0.9, 1.5, -L - 0.02], [-0.88, 2.3, -L - 0.02], [0.88, 2.3, -L - 0.02], [0.9, 1.5, -L - 0.02]])); sign(s, 'HOLD ON', { z: -L - 0.02, y: 2.72, px: 0.044, st: { c: 0xe04a6e, gloss: 0.5 } });      // the drivers know what skaters are like
  // the shades: two big lenses in a frame, with a glint on each
  const shade = (k, z) => [[0.1, 2.24], [0.13, 1.72], [0.32, 1.42], [0.68, 1.36], [0.92, 1.56], [1.0, 1.98], [0.98, 2.28]].map(([x, y]) => [0.55 + (x - 0.55) * k, 1.84 + (y - 1.84) * k, z]); both(s, () => { s.with(FRAME, () => s.poly(shade(1.17, F))); s.with(GLASS, () => s.poly(shade(1, F + 0.012))); s.with({ c: 0x9fd0d6, gloss: 0.9 }, () => s.poly([[0.7, 2.2, F + 0.026], [0.4, 1.62, F + 0.026], [0.52, 1.62, F + 0.026], [0.82, 2.2, F + 0.026]])); }); s.with(FRAME, () => s.box(-0.14, 2.08, L + 0.02, 0.14, 2.2, F + 0.002));
  s.with(DARK, () => s.box(-0.72, 2.46, L, 0.72, 2.78, L + 0.05)); s.with({ c: 0xffb43c, lamp: LAMP.ALWAYS }, () => ink('SOUTHISH', (a, b, c, d) => { const X0 = (u) => (u - inkWidth('SOUTHISH') / 2) * 0.028, Y = (v) => 2.718 - v * 0.028; s.poly([[X0(a), Y(d), L + 0.064], [X0(b), Y(d), L + 0.064], [X0(b), Y(c), L + 0.064], [X0(a), Y(c), L + 0.064]]); }));
  s.with({ c: 0x4a4652, gloss: 0.4 }, () => { s.body([[L - 0.1, 1.2, 0.34, 0.62], [L + 0.14, 1.08, 0.36, 0.58]], { r: 0.08 }); s.body([[-L - 0.14, 1.08, 0.36, 0.58], [-L + 0.1, 1.2, 0.34, 0.62]], { r: 0.08 }); both(s, () => { s.rod([1.12, 2.5, L - 0.05], [1.42, 2.36, L + 0.22], 0.025); s.box(1.36, 1.96, L + 0.16, 1.5, 2.36, L + 0.24); }); });
  s.with({ c: 0x8c3f58, gloss: 0.3 }, () => s.poly([[-0.42, 1.06, F], [-0.26, 0.93, F], [0, 0.88, F], [0.26, 0.93, F], [0.42, 1.06, F], [0.22, 0.99, F], [0, 0.96, F], [-0.22, 0.99, F]].slice(0, 5)));
  lens(s, 0.78, 0.84, L + 0.03, 0.17, HEAD, 0.1); lens(s, 0.9, 1.0, -L + 0.02, 0.12, TAIL); blinkers(s, 1.06, 1.12, L, -L);
  wheels(s, { r: 0.46, x: W + 0.02, w: 0.3, zf: 3.3, zr: -2.9, skin: X + 0.014, arch: 0.55, hub: { c: 0xb8bcc4, gloss: 0.6 } }); return s;
}
function swirl() {                                     // ice cream truck
  const s = new Shape(), W = 1.0;
  s.with({ c: 0xfdf6e8, gloss: 0.6 }, () => { s.body([[-2.6, 0.9, 0.34, 2.34, 0.86], [-2.5, W, 0.28, 2.4], [1.3, W, 0.28, 2.4], [1.42, 0.95, 0.3, 2.34, 0.9]], { r: 0.12, rb: 0.08 }); s.body([[1.3, 0.96, 0.28, 1.86, 0.84], [1.72, 0.95, 0.28, 1.74, 0.82], [2.1, 0.92, 0.28, 1.12, 0.88], [2.56, 0.84, 0.3, 0.98], [2.68, 0.7, 0.36, 0.86]], { r: 0.12, rb: 0.08 }); });
  // pink icing that drips over the edge of the box
  s.with(P1, () => { s.body([[-2.64, 0.92, 2.26, 2.44], [-2.52, 1.05, 2.22, 2.5], [1.34, 1.05, 2.22, 2.5], [1.47, 0.94, 2.26, 2.44]], { r: 0.1 }); for (const side of [1, -1]) for (let i = 0; i < 9; i++) { const z = -2.3 + i * 0.42, h = [0.34, 0.16, 0.26, 0.12, 0.4, 0.2, 0.3, 0.14, 0.24][i]; panel(s, side, 1.02, [[z + 0.17, 2.26], [z - 0.17, 2.26], [z - 0.15, 2.26 - h * 0.7], [z, 2.26 - h], [z + 0.15, 2.26 - h * 0.7]].reverse()); } });
  s.with(P2, () => { for (const side of [1, -1]) { panel(s, side, W + 0.012, rect(-2.44, 0.36, 1.28, 0.62)); } });
  s.with({ ...GLASS, lamp: LAMP.WINDOW, c: 0x2b4850 }, () => { for (const side of [1, -1]) panel(s, side, W + 0.014, rect(-1.5, 1.18, 0.5, 1.88)); }); s.with(GLASS, () => { s.poly([[0.8, 1.16, 2.1], [0.74, 1.68, 1.76], [-0.74, 1.68, 1.76], [-0.8, 1.16, 2.1]].map(([x, y, z]) => [x, y, z + 0.02])); for (const side of [1, -1]) s.poly((side > 0 ? [[0.965, 1.14, 2.0], [0.965, 1.14, 1.46], [0.86, 1.68, 1.46], [0.86, 1.68, 1.72]] : [[0.86, 1.68, 1.72], [0.86, 1.68, 1.46], [0.965, 1.14, 1.46], [0.965, 1.14, 2.0]]).map(([x, y, z]) => [side * x, y, z])); });
  for (const side of [1, -1]) for (let i = 0; i < 8; i++) s.with({ c: i % 2 ? 0xfdf6e8 : 0x25c0b7, gloss: 0.1 }, () => { const a = -1.52 + i * 0.255, b = a + 0.255, p = [[side * 1.02, 2.0, b], [side * 1.02, 2.0, a], [side * 1.5, 1.8, a], [side * 1.5, 1.8, b]]; s.leaf(p); });
  for (const side of [1, -1]) [[-2.2, 1.5], [-1.8, 1.05], [-2.05, 0.9], [0.8, 1.6], [1.1, 1.2], [0.75, 0.95], [-1.1, 0.9], [-0.3, 1.0], [0.2, 0.86]].forEach(([z, y], i) => s.with({ c: [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x2b55c9][i % 4], gloss: 0.5 }, () => { const a = i * 1.3, dx = Math.cos(a) * 0.09, dy = Math.sin(a) * 0.09; panel(s, side, W + 0.013, [[z + dx - dy * 0.35, y + dy + dx * 0.35], [z + dx + dy * 0.35, y + dy - dx * 0.35], [z - dx + dy * 0.35, y - dy - dx * 0.35], [z - dx - dy * 0.35, y - dy + dx * 0.35]]); }));
  s.at(0, 1.42, -2.615, { yaw: Math.PI }, () => {      // two scoops and a cherry painted on the back
    const disc = (x, y, r, z, n) => s.poly(Array.from({ length: n }, (_, i) => [x + r * Math.cos(TAU * i / n), y + r * Math.sin(TAU * i / n), z])); s.with(P1, () => disc(0, 0.26, 0.25, 0, 10)); s.with({ c: 0xd8232f, gloss: 0.8 }, () => disc(0.05, 0.54, 0.07, 0.012, 6)); s.with({ c: 0x25c0b7, gloss: 0.4 }, () => disc(0, 0.04, 0.3, 0.012, 10));
    s.with({ c: 0xd99a4e, gloss: 0.3 }, () => s.poly([[0, -0.72, 0.024], [0.31, -0.02, 0.024], [-0.31, -0.02, 0.024]])); s.with({ c: 0xa96a2c, gloss: 0.2 }, () => { for (const k of [-1, 1]) for (const o of [-0.13, 0.05]) s.poly([[k * (o + 0.02), -0.03, 0.036], [k * o, -0.03, 0.036], [k * (o + 0.125), -0.36 - o * 0.6, 0.036], [k * (o + 0.142), -0.35 - o * 0.6, 0.036]].slice()[k > 0 ? 'slice' : 'reverse']()); });
  });
  s.at(0, 2.46, -0.6, () => {                          // the giant cone
    s.with({ c: 0xd99a4e, gloss: 0.15 }, () => { s.cyl(0, 0.78, 0.24, 0.52, 10); s.cyl(0.78, 0.92, 0.58, 0.6, 10); }); s.with({ c: 0xfff3df, gloss: 0.6 }, () => { s.at(0, 1.06, 0, () => s.ball(0.6, 0.26, 0.6, 12, 5)); s.at(0.04, 1.36, 0.02, () => s.ball(0.46, 0.23, 0.46, 12, 5)); s.at(-0.02, 1.62, 0, () => s.ball(0.31, 0.2, 0.31, 10, 5)); s.at(0, 1.72, 0, () => s.cyl(0, 0.34, 0.18, 0, 8)); });
    s.with(P1, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.5 - i * 0.02, y = 1.16 + (i % 3) * 0.22; s.at(Math.cos(a) * r * (1 - (i % 3) * 0.24), y, Math.sin(a) * r * (1 - (i % 3) * 0.24), { yaw: a * 2, pitch: 0.5 }, () => s.box(-0.025, -0.025, -0.08, 0.025, 0.025, 0.08)); } }); s.with({ c: 0xd8232f, gloss: 0.8 }, () => s.at(0.1, 1.98, 0, () => s.ball(0.13, 0.13, 0.13, 8, 5)));
  });
  s.with(CHROME, () => { s.body([[2.58, 0.86, 0.3, 0.44], [2.8, 0.72, 0.32, 0.42]], { r: 0.05 }); s.body([[-2.76, 0.8, 0.34, 0.46], [-2.55, 0.94, 0.32, 0.48]], { r: 0.05 }); });
  both(s, () => s.with(P1, () => s.poly(Array.from({ length: 8 }, (_, i) => [0.44 + 0.18 * Math.cos(TAU * i / 8), 0.66 + 0.18 * Math.sin(TAU * i / 8), 2.695])))); lens(s, 0.44, 0.66, 2.69, 0.12, HEAD); lens(s, 0.76, 0.8, -2.6, 0.1, TAIL); blinkers(s, 0.76, 0.52, 2.6, -2.62);
  wheels(s, { r: 0.37, x: 1.04, zf: 1.86, zr: -1.6, skin: 1.022, hub: P1, arch: 0.44 }); return s;
}
function gulper() {                                    // garbage truck whose hopper is a sleepy, gap-toothed face
  const s = new Shape(), W = 1.18, TOOTH = { c: 0xfaf4e4, gloss: 0.4 };
  s.with(P1, () => s.body([[1.75, 1.14, 0.5, 2.5, 1.06], [1.85, W, 0.44, 2.56, 1.1], [3.1, W, 0.44, 2.5, 1.06], [3.42, 1.12, 0.46, 1.5, 1.1], [3.5, 0.98, 0.56, 1.36, 0.96]], { r: 0.16, rb: 0.08 }));
  s.with(GLASS, () => { s.poly([[1.04, 1.52, 3.44], [0.98, 2.34, 3.17], [-0.98, 2.34, 3.17], [-1.04, 1.52, 3.44]].map(([x, y, z]) => [x, y, z + 0.015])); for (const side of [1, -1]) s.poly((side > 0 ? [[1.17, 1.5, 3.2], [1.17, 1.5, 2.2], [1.105, 2.2, 2.2], [1.105, 2.2, 3.0]] : [[1.105, 2.2, 3.0], [1.105, 2.2, 2.2], [1.17, 1.5, 2.2], [1.17, 1.5, 3.2]]).map(([x, y, z]) => [side * (x + 0.012), y, z])); });
  s.with(P2, () => { s.body([[-3.0, 1.1, 0.72, 2.9], [-2.9, 1.2, 0.66, 3.02], [1.45, 1.2, 0.66, 3.02], [1.62, 1.08, 0.76, 2.86]], { r: 0.42, rb: 0.16, k: 3, caps: true }); });
  s.with(P1, () => { for (const z of [-2.2, -1.1, 0, 1.0]) s.body([[z - 0.06, 1.24, 0.64, 3.07], [z + 0.06, 1.24, 0.64, 3.07]], { r: 0.44, rb: 0.16, k: 3 }); });
  s.with({ c: 0x4a4652, gloss: 0.3 }, () => { s.box(-0.5, 0.46, -2.97, 0.5, 0.74, 3.0); s.body([[3.42, 1.16, 0.42, 0.66], [3.66, 1.0, 0.44, 0.62]], { r: 0.07 }); });
  // the mouth: soft lips, blunt teeth with a gap, one long tongue
  s.with(P2, () => { s.body([[-3.7, 1.0, 2.0, 2.72, 0.92], [-3.45, 1.16, 1.94, 2.94, 1.0], [-2.95, 1.2, 1.9, 3.0, 1.0]], { r: 0.24 }); s.body([[-3.82, 1.0, 0.56, 0.92], [-3.6, 1.16, 0.5, 1.0], [-2.95, 1.18, 0.5, 1.02]], { r: 0.14 }); both(s, () => s.box(0.98, 0.9, -3.5, 1.17, 2.05, -2.95)); }); s.with({ c: 0x3a1420, gloss: 0 }, () => s.poly([[-1.0, 0.95, -3.06], [-1.0, 2.05, -3.06], [1.0, 2.05, -3.06], [1.0, 0.95, -3.06]]));
  s.with(TOOTH, () => { for (const [x, w, h] of [[-0.62, 0.17, 0.2], [-0.2, 0.18, 0.3], [0.34, 0.2, 0.26]]) s.body([[-3.6, w, 1.99 - h, 2.02], [-3.5, w, 1.99 - h, 2.02]], { r: 0.05, k: 1 }); s.at(0, 0, 0, () => { for (const [x, w, h] of [[-0.55, 0.16, 0.18], [0.5, 0.18, 0.24]]) s.at(x, 0, 0, () => s.body([[-3.68, w, 0.9, 0.95 + h], [-3.58, w, 0.9, 0.95 + h]], { r: 0.05, k: 1 })); }); });
  // eyes half shut: it is early and the bins are full
  both(s, () => { s.with(TOOTH, () => s.at(0.44, 2.74, -3.52, () => s.ball(0.27, 0.27, 0.22, 9, 6))); s.with(DARK, () => s.at(0.42, 2.67, -3.715, () => s.ball(0.1, 0.1, 0.05, 7, 4))); s.with(P1, () => s.at(0.44, 2.75, -3.5, { pitch: 0.12 }, () => { const n = 9, R = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [r * Math.cos(a), y, 0.86 * r * Math.sin(a)]; }); s.stack([R(0.305, 0.0), R(0.27, 0.17), R(0.14, 0.28)], { top: true }); })); });
  s.with({ c: 0xf08aa6, gloss: 0.3 }, () => s.body([[-3.92, 0.2, 0.62, 0.7], [-3.86, 0.3, 0.88, 0.97], [-3.5, 0.42, 0.98, 1.08], [-3.05, 0.46, 1.0, 1.1]], { r: 0.04 }));
  s.with({ c: 0xff8a1c, lamp: LAMP.BEACON, gloss: 0.6 }, () => s.at(0.5, 2.54, 2.4, () => s.cyl(0, 0.2, 0.12, 0.1, 8)));
  lens(s, 0.76, 0.96, 3.46, 0.19, HEAD, 0.12); lens(s, 0.95, 0.76, -3.79, 0.11, TAIL); blinkers(s, 1.0, 1.2, 3.42, -3.62);
  wheels(s, { r: 0.48, x: 1.22, w: 0.3, zf: 2.55, zr: -1.7, skin: 1.214, hub: { c: 0xf6f1e6, gloss: 0.3 }, arch: 0.56 }); return s;
}

/** Half sizes, wheel base, manners and paint. n: how many of each roam the city. wheel: [radius, front axle z, rear axle z, steering pivot x]. top: height a skater can stand on, when things stick up above it. */
export const KINDS = [
  { id: 'pip', make: pip, n: 10, v: 11.5, a: 2.8, top: 1.53, paint: [[0xf8cc2c, 0xf6ecd6], [0x8fc63f, 0xf6ecd6], [0xff8a2a, 0x2f7f86], [0xf8cc2c, 0x25c0b7], [0xf4707a, 0xf6ecd6], [0xffa53a, 0x5b3f74]], wheel: [0.31, 1.02, -1.02, 0.76], head: [0, 0.87, 1.8], tail: [0.4, 0.82, -1.46] },
  { id: 'marlin', make: marlin, n: 6, v: 10, a: 2, top: 1.0, paint: [[0x2467b8, 0xeef0ea], [0xee6f5a, 0xf6ecd6], [0x1f9e98, 0xf3dfb8], [0x6b3f8a, 0xf7b7c9], [0x3a4a8a, 0xf2ac2e]], wheel: [0.33, 1.42, -1.52, 0.87], head: [0.68, 0.6, 2.46], tail: [0.36, 0.62, -2.42] },
  { id: 'loafer', make: loafer, n: 5, v: 9.5, a: 1.9, top: 2.28, paint: [[0xd4883a, 0xc23a24], [0xa9622f, 0x1f8f8a], [0xe2a659, 0x2b55c9], [0x7d4a30, 0xe08a1c]], wheel: [0.34, 1.4, -1.4, 0.83], head: [0.6, 0.74, 2.22], tail: [0.66, 0.74, -2.22] },
  { id: 'taxi', make: taxi, n: 7, v: 12, a: 3, top: 1.68, paint: [[0xffffff, 0xffffff]], wheel: [0.33, 1.36, -1.4, 0.83], head: [0.5, 0.58, 2.2], tail: [0.44, 0.74, -2.26] },
  { id: 'bus', make: palmliner, n: 3, v: 9, a: 1.4, big: true, box: 'bus', paint: [[0x25c0b7, 0xffffff], [0xee6f5a, 0xffffff]], wheel: [0.46, 3.3, -2.9, 1.1], head: [0.78, 0.84, 5.16], tail: [0.9, 1.0, -5.26] },
  { id: 'swirl', make: swirl, n: 3, v: 8, a: 1.6, top: 2.5, paint: [[0xff7fae, 0x25c0b7], [0xb58ae0, 0xf2ac2e]], wheel: [0.37, 1.86, -1.6, 0.94], head: [0.44, 0.66, 2.8], tail: [0.76, 0.8, -2.68] },
  { id: 'gulper', make: gulper, n: 2, v: 8.5, a: 1.4, big: true, paint: [[0xf2902e, 0x6b4a8a], [0xd9546e, 0x2f8f9a]], wheel: [0.48, 2.55, -1.7, 1.05], head: [0.76, 0.96, 3.58], tail: [0.95, 0.76, -3.84] },
];

const VHEAD = /* glsl */`uniform vec4 uAxle; in vec4 iPos, iPose, iLamp, iC1, iC2; in float iTip;`;
// iPos x y z heading · iPose wheel roll, steer, dive, lean · iLamp brake, left, right, seed · iTip nose down
const VBODY = /* glsl */`
if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
if (part.x > .5) {
  float zc = part.x < 1.5 ? uAxle.y : uAxle.z; vec2 o = vec2(uAxle.x, zc), c = vec2(cos(iPose.x), sin(iPose.x)); vec2 q = transformed.yz - o; transformed.yz = o + vec2(q.x * c.x - q.y * c.y, q.x * c.y + q.y * c.x); q = objectNormal.yz; objectNormal.yz = vec2(q.x * c.x - q.y * c.y, q.x * c.y + q.y * c.x);
  // a turned wheel also moves out a little, so that its edge never cuts into the body
  if (part.x < 1.5) { float side = sign(transformed.x), px = side * uAxle.w; transformed.xz = vec2(px + side * abs(iPose.y) * uAxle.x * .85, zc) + turn2(transformed.xz - vec2(px, zc), iPose.y); objectNormal.xz = turn2(objectNormal.xz, iPose.y); }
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
    return { ...K, batch, hx, hz, off: (b.max.z + b.min.z) / 2, h: K.top ?? b.max.y, wb: K.wheel[1] - K.wheel[2] };
  });
}
