// What the player can drive and fly: a lowrider convertible on springs, a bumblebee with a rotor and skateboards for skids, and the parachute for whoever jumps out.
// Nose towards +Z, left side +X, standing on y = 0. Invented shapes, no real makes.
import { Shape, shapeMaterial, Batch, LAMP, GLASS, CHROME, RUBBER, DARK } from './shape.js';
import { speedboat, yacht, tanker, kayak, paddle, surfboard } from './hulls.js';

const TAU = Math.PI * 2, PAINT = { slot: 1, gloss: 0.74 }, TRIM = { slot: 2, gloss: 0.6 }, CREAM = { c: 0xf6ecd6, gloss: 0.5 }, GOLD = { c: 0xf0b63c, gloss: 0.78 }, PALM = { c: 0x3f9a4c, gloss: 0.4 };
const HEAD = { c: 0xfff1d2, lamp: LAMP.HEAD, gloss: 0.5 }, TAIL = { c: 0xe02a22, lamp: LAMP.TAIL, gloss: 0.5 };
/** Which bits move: wheels roll and steer, rotors turn, wings flap, the steering wheel turns. Everything but the wheels rides on the springs. */
export const PART = { BODY: 0, FRONT: 1, REAR: 2, ROTOR: 3, TAIL: 4, WING: 5, HELM: 6, FIXED: 7, ARM: 8, FIN: 9 };
export const AXLES = { r: 0.34, zf: 1.52, zr: -1.42, x: 0.8 }, HELM = [0.38, 0.93, 0.24], MAST = [0, 2.82, -0.42], SPINNER = [0.2, 1.42, -2.72];
const both = (s, fn) => { fn(s); s.at(0, 0, 0, { sx: -1 }, () => fn(s)); }, disc = (r, z, n) => Array.from({ length: n }, (_, i) => [Math.cos(TAU * i / n) * r, Math.sin(TAU * i / n) * r, z]);

/** An open tub: rings of twelve points, outside from the keel up to the sill, inside down to the floor. in: half width of the hole, floor: its bottom, crown: extra height in the middle. */
const tub = ([z, w, y0, y1, wi, floor, crown = 0]) => { const h = y1 - y0, L = [[w * 0.72, y0], [w, y0 + h * 0.2], [w * 1.015, y0 + h * 0.62], [w * 0.95, y1], [wi, y1 + (floor > y1 - 0.02 ? crown * 0.7 : 0.01)], [wi * 0.92, floor + (floor > y1 - 0.02 ? crown : 0)]]; return [...L.map(([x, y]) => [x, y, z]), ...L.reverse().map(([x, y]) => [-x, y, z])]; };
function skin(s, rings, pick) {
  const n = rings[0].length, by = new Map(); for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const st = pick(i, j); if (!by.has(st)) by.set(st, []); by.get(st).push([i, j]); }
  for (const [st, list] of by) s.with(st, () => { for (const [i, j] of list) { const k = (j + 1) % n; s.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]); } });
}
function wheel(s, z, part) {
  const { r, x } = AXLES; both(s, () => { s.with({ ...DARK, part: PART.BODY }, () => s.poly(Array.from({ length: 10 }, (_, i) => { const a = -0.1 + (Math.PI + 0.2) * (1 - i / 9); return [0.948, r + 0.05 + 0.39 * Math.sin(a), z + 0.41 * Math.cos(a)]; })));
    s.with({ ...RUBBER, part }, () => s.at(x - 0.04, r, z, { roll: -Math.PI / 2 }, () => { s.cyl(0, 0.2, r, r, 16, { caps: false }); s.with({ c: 0xf8f3e6, gloss: 0.2 }, () => s.cyl(0.2, 0.212, r * 0.88, r * 0.66, 16, { caps: false })); s.with(DARK, () => s.cyl(0.205, 0.2051, r * 0.68, 0.01, 12, { caps: false })); s.with(CHROME, () => { s.cyl(0.205, 0.245, 0.075, 0.03, 8); for (let i = 0; i < 8; i++) s.at(0, 0.214, 0, { yaw: TAU * i / 8 }, () => s.box(-0.012, -0.008, 0.05, 0.012, 0.008, r * 0.68, false)); }); })); });
}

/** Long, low and freshly waxed. */
function lowrider() {
  const s = new Shape(), TUCK = { slot: 2, gloss: 0.25 }, FLOOR = { c: 0x3a2b36, gloss: 0 };
  const T = [[-2.66, 0.72, 0.4, 0.7, 0.5, 0.7, 0.02], [-2.5, 0.86, 0.3, 0.8, 0.6, 0.8, 0.03], [-1.7, 0.93, 0.22, 0.84, 0.66, 0.84, 0.04], [-1.22, 0.945, 0.2, 0.83, 0.68, 0.83, 0.04], [-1.215, 0.945, 0.2, 0.83, 0.74, 0.26], [0.62, 0.945, 0.2, 0.8, 0.74, 0.26], [0.625, 0.945, 0.2, 0.8, 0.7, 0.8, 0.05], [1.6, 0.93, 0.22, 0.77, 0.62, 0.77, 0.06], [2.36, 0.87, 0.28, 0.72, 0.56, 0.72, 0.05], [2.6, 0.78, 0.34, 0.66, 0.5, 0.66, 0.03]];
  const R = T.map(tub); skin(s, R, (i, j) => (i === 4 && (j === 4 || j === 6) ? TUCK : i === 4 && j === 5 ? FLOOR : (i === 3 || i === 5) && j > 2 && j < 8 ? TUCK : j === 1 || j === 9 ? TRIM : PAINT)); s.with(PAINT, () => { s.poly(R.at(-1)); s.poly([...R[0]].reverse()); });
  // fins that never helped anybody go faster, and a chrome line down each side
  both(s, () => { s.with(PAINT, () => s.plate([[-0.9, 0.8], [-2.62, 0.72], [-2.86, 1.08], [-2.5, 1.02]], 0.07, 0.86)); s.with(TAIL, () => s.at(0.86, 0.92, -2.72, () => s.ball(0.055, 0.075, 0.12, 8, 5))); s.with(CHROME, () => { s.rod([0.975, 0.55, -2.3], [0.985, 0.53, 1.9], 0.016); s.rod([0.9, 0.835, -1.2], [0.9, 0.81, 0.6], 0.02); }); });
  // two benches, tucked and rolled
  for (const z of [-0.42, -1.12]) s.with(TUCK, () => { s.body([[z - 0.02, 0.7, 0.26, 0.45], [z + 0.44, 0.7, 0.26, 0.47], [z + 0.52, 0.68, 0.28, 0.42]], { r: 0.06, k: 1 }); s.at(0, 0.4, z, { pitch: -0.2 }, () => { for (let i = 0; i < 6; i++) s.at(-0.585 + i * 0.234, 0, 0, () => s.body([[-0.09, 0.112, 0, 0.5], [0.05, 0.112, 0, 0.49]], { r: 0.05, k: 1 })); }); s.with(CREAM, () => s.at(0, 0.4, z, { pitch: -0.2 }, () => s.box(-0.71, 0.485, -0.1, 0.71, 0.53, 0.055))); });
  // windscreen: a frame to look through, a tinted strip, a mirror with dice
  s.with(CHROME, () => { s.rod([-0.6, 1.2, 0.42], [0.6, 1.2, 0.42], 0.02); both(s, () => s.rod([0.74, 0.8, 0.72], [0.6, 1.21, 0.42], 0.022)); s.rod([0.13, 1.09, 0.42], [-0.13, 1.09, 0.42], 0.03); }); s.with({ ...GLASS, gloss: 0.8 }, () => s.leaf([[0.62, 1.13, 0.475], [0.6, 1.195, 0.425], [-0.6, 1.195, 0.425], [-0.62, 1.13, 0.475]]));
  s.with({ c: 0xff5fa2, gloss: 0.2 }, () => { for (const [x, y] of [[0.045, 0.92], [-0.05, 0.89]]) s.at(x, y, 0.4, { yaw: x * 9, roll: x * 4 }, () => s.box(-0.035, -0.035, -0.035, 0.035, 0.035, 0.035)); });
  s.with(TUCK, () => s.body([[0.42, 0.72, 0.68, 0.8], [0.62, 0.74, 0.66, 0.83]], { r: 0.05, k: 1 })); s.with({ ...CHROME, part: PART.HELM }, () => s.at(...HELM, { pitch: 0.5 }, () => { const n = 10; s.with({ c: 0xf6ecd6, gloss: 0.6 }, () => { for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n; s.rod([Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], [Math.cos(b) * 0.17, Math.sin(b) * 0.17, 0], 0.015); } }); s.rod([-0.16, 0, 0], [0.16, 0, 0], 0.012); s.rod([0, 0, 0], [0, -0.16, 0], 0.012); s.rod([0, 0, 0], [0, 0, 0.34], 0.018); }));
  // the face: four lamps, a toothy grille, bumpers with overriders
  both(s, () => { for (const [x, r] of [[0.66, 0.098], [0.44, 0.098]]) { s.with(CHROME, () => s.loft([disc(r * 1.25, 0, 10), disc(r * 1.15, 0.05, 10)].map((q) => q.map(([a, b, c]) => [a + x, b + 0.55, c + 2.58])), { caps: false })); s.with(HEAD, () => s.at(x, 0.55, 2.6, () => s.ball(r, r, 0.05, 10, 5))); } });
  s.with(DARK, () => s.box(-0.32, 0.42, 2.55, 0.32, 0.63, 2.612)); s.with(CHROME, () => { for (let i = 0; i < 9; i++) s.box(-0.3 + i * 0.07, 0.42, 2.6, -0.265 + i * 0.07, 0.63, 2.635); s.body([[2.6, 0.92, 0.26, 0.38], [2.74, 0.8, 0.26, 0.38], [2.78, 0.6, 0.28, 0.36]], { r: 0.05, k: 1 }); s.body([[-2.82, 0.6, 0.3, 0.42], [-2.78, 0.82, 0.28, 0.42], [-2.62, 0.92, 0.28, 0.42]], { r: 0.05, k: 1 }); both(s, () => { s.at(0.36, 0.33, 2.8, () => s.ball(0.06, 0.09, 0.06, 7, 5)); s.at(0.5, 0.2, -2.5, { pitch: Math.PI / 2 }, () => s.cyl(-0.35, 0.05, 0.045, 0.05, 8)); }); });
  // a small gold palm tree where others have a cat, and a whip aerial
  s.at(0, 0.8, 2.28, () => { s.with(GOLD, () => { s.cyl(0, 0.03, 0.07, 0.05, 8); s.rod([0, 0, 0], [0, 0.17, -0.03], 0.012); for (let i = 0; i < 6; i++) s.at(0, 0.17, -0.03, { yaw: TAU * i / 6 }, () => s.leaf([[0, 0, 0], [0.025, 0.02, 0.06], [0, -0.03, 0.13], [-0.025, 0.02, 0.06]])); }); });
  s.with(CHROME, () => s.rod([-0.8, 0.8, -1.8], [-0.82, 1.75, -2.15], 0.007)); s.with(PALM, () => s.at(-0.82, 1.72, -2.15, () => { s.leaf([[0, 0, 0], [0, 0.03, -0.42], [0, -0.17, -0.4], [0, -0.13, 0]]); }));
  s.with(DARK, () => s.box(-0.7, 0.18, -2.2, 0.7, 0.3, 2.2)); wheel(s, AXLES.zf, PART.FRONT); wheel(s, AXLES.zr, PART.REAR); return s;
}

/** The bee: a face, a saddle, a striped behind that is also the tail boom. Its skids are two skateboards, so every landing is a bolts landing. */
function bumble() {
  const s = new Shape(), FUR = { slot: 1, gloss: 0.12 }, BLACK = { c: 0x2a242c, gloss: 0.12 }, SEAT = { c: 0x8a4b32, gloss: 0.2 }, WING = { c: 0xdff1f5, gloss: 0.55 }, N = 14;
  const ring = (z, w, h, y) => Array.from({ length: N }, (_, j) => { const a = TAU * j / N; return [w * Math.cos(a), y + h * Math.sin(a), z]; });
  // striped behind, tapering into the boom, sting at the end
  const A = [[0.04, 0.6, 0.56], [-0.22, 0.74, 0.7], [-0.52, 0.8, 0.77], [-0.56, 0.81, 0.78], [-0.86, 0.78, 0.76], [-0.9, 0.775, 0.755], [-1.2, 0.66, 0.65], [-1.24, 0.645, 0.635], [-1.52, 0.5, 0.49], [-1.56, 0.48, 0.47], [-1.84, 0.33, 0.33], [-1.88, 0.31, 0.31], [-2.3, 0.17, 0.18], [-2.66, 0.12, 0.13]].map(([z, w, h]) => ring(z, w, h, 1.16 + Math.max(0, -z - 0.6) * 0.13)).reverse();
  skin(s, A, (i) => ([0, 1, 5, 9].includes(i) ? BLACK : FUR)); s.with(BLACK, () => s.at(0, 1.43, -2.66, { pitch: -Math.PI / 2 }, () => s.cyl(0, 0.34, 0.12, 0, 8, { caps: false })));
  // the tub the pilot sits in
  const T = [[0.02, 0.6, 0.56, 1.2, 0.5, 1.2, 0.02], [0.021, 0.6, 0.56, 1.2, 0.5, 0.72], [0.9, 0.56, 0.6, 1.18, 0.46, 0.72], [0.901, 0.56, 0.6, 1.18, 0.4, 1.18, 0.04], [1.06, 0.5, 0.66, 1.2, 0.36, 1.2, 0.04]].map(tub); skin(s, T, (i, j) => (i === 1 && j > 3 && j < 7 ? SEAT : j > 2 && j < 8 ? BLACK : FUR));
  s.with(SEAT, () => { s.body([[-0.02, 0.36, 0.72, 0.95], [0.4, 0.36, 0.72, 0.97], [0.46, 0.33, 0.74, 0.9]], { r: 0.06, k: 1 }); s.at(0, 0.9, 0.02, { pitch: -0.16 }, () => s.body([[-0.05, 0.33, 0, 0.42], [0.06, 0.3, 0, 0.4]], { r: 0.09, k: 1 })); });
  // the face: big eyes, a grin, cheeks, two springy feelers
  s.at(0, 0.98, 1.24, () => { s.with(FUR, () => s.ball(0.5, 0.47, 0.46, 14, 9)); both(s, () => { s.with({ c: 0x1b1820, gloss: 0.96 }, () => s.at(0.27, 0.13, 0.27, { yaw: 0.62 }, () => s.ball(0.17, 0.21, 0.13, 10, 7))); s.with({ c: 0xffffff, gloss: 0.4 }, () => { s.at(0.31, 0.21, 0.388, () => s.ball(0.05, 0.055, 0.035, 7, 5)); s.at(0.245, 0.06, 0.405, () => s.ball(0.024, 0.026, 0.02, 6, 4)); }); s.with({ c: 0xff8f8f, gloss: 0.1 }, () => s.at(0.27, -0.13, 0.355, { yaw: 0.6 }, () => s.ball(0.075, 0.05, 0.03, 8, 5))); s.with(BLACK, () => { s.rod([0.13, 0.4, 0.14], [0.2, 0.66, 0.3], 0.018); s.at(0.2, 0.68, 0.31, () => s.ball(0.055, 0.055, 0.055, 8, 5)); }); });
    s.with(BLACK, () => { const M = Array.from({ length: 7 }, (_, i) => { const a = -0.95 + 1.9 * i / 6; return [Math.sin(a) * 0.17, -0.1 - Math.cos(a) * 0.09, 0.437 - Math.abs(Math.sin(a)) * 0.05]; }); for (let i = 0; i < 6; i++) s.rod(M[i], M[i + 1], 0.015); }); });
  s.with(HEAD, () => s.at(0, 0.56, 1.3, () => s.ball(0.11, 0.1, 0.1, 9, 5)));
  // little wings that insist on helping
  both(s, () => s.with({ ...WING, part: PART.WING }, () => { for (const [z, l, w, y] of [[-0.3, 0.95, 0.27, 0], [-0.62, 0.66, 0.2, -0.05]]) { const P = [[0, 0], [0.35, 0.9], [0.75, 1], [1, 0.35], [0.95, -0.5], [0.55, -0.95], [0.2, -0.6]].map(([a, b]) => [0.66 + a * l, 1.62 + y + a * 0.16, z + b * w]); s.leaf(P); } }));
  // mast, rotor, tail rotor
  s.with(CHROME, () => { s.at(0, 1.72, MAST[2], () => s.cyl(0, MAST[1] - 1.72, 0.06, 0.05, 8, { caps: false })); s.with(TRIM, () => s.at(0, 1.8, MAST[2], () => s.cyl(0, 0.2, 0.24, 0.12, 10))); });
  s.with({ part: PART.ROTOR }, () => { s.with(CHROME, () => s.at(0, MAST[1] - 0.05, MAST[2], () => { s.cyl(0, 0.13, 0.12, 0.09, 9); s.at(0, 0.15, 0, () => s.ball(0.075, 0.06, 0.075, 8, 5)); })); for (let i = 0; i < 4; i++) s.at(0, MAST[1], MAST[2], { yaw: TAU * i / 4 + 0.2 }, () => { s.with({ c: 0x3a3440, gloss: 0.4 }, () => s.at(0, 0, 0, { roll: 0.09 }, () => s.box(-0.085, -0.012, 0.08, 0.085, 0.012, 2.1))); s.with(TRIM, () => s.at(0, 0, 0, { roll: 0.09 }, () => s.box(-0.09, -0.014, 2.1, 0.09, 0.014, 2.5))); }); });
  s.with(TRIM, () => { s.plate([[-2.42, 1.5], [-2.72, 1.5], [-3.02, 2.06], [-2.74, 2.0]], 0.05); s.plate([[-2.5, 1.34], [-2.72, 0.98], [-2.92, 0.96], [-2.76, 1.36]], 0.05); }); s.with({ ...CHROME, part: PART.TAIL }, () => { s.at(...SPINNER, () => s.box(-0.09, -0.03, -0.03, 0.02, 0.03, 0.03)); for (let i = 0; i < 3; i++) s.at(...SPINNER, { pitch: TAU * i / 3 }, () => s.with(CREAM, () => s.box(-0.01, 0.03, -0.045, 0.01, 0.46, 0.045))); });
  // skids: two boards, trucks and all
  both(s, () => { s.with(BLACK, () => { for (const z of [0.72, -0.5]) s.rod([0.42, 0.72, z * 0.8], [0.8, 0.25, z], 0.035); });
    s.at(0.8, 0, 0.1, () => { const P = [[-1.28, 0.36, 0.1], [-1.16, 0.27, 0.17], [-0.95, 0.215, 0.19], [0.95, 0.215, 0.19], [1.16, 0.27, 0.17], [1.28, 0.36, 0.1]]; s.with(TRIM, () => s.loft(P.map(([z, y, w]) => [[w, y - 0.035, z], [w, y, z], [-w, y, z], [-w, y - 0.035, z]]))); s.with({ c: 0x37323c, gloss: 0 }, () => { for (let i = 0; i < P.length - 1; i++) { const [a, b, c] = P[i], [d, e, f] = P[i + 1]; s.quad([c * 0.92, b + 0.006, a], [-c * 0.92, b + 0.006, a], [-f * 0.92, e + 0.006, d], [f * 0.92, e + 0.006, d]); } }); for (const z of [-0.72, 0.72]) { s.with(CHROME, () => s.box(-0.13, 0.075, z - 0.035, 0.13, 0.18, z + 0.035)); s.with(CREAM, () => { for (const x of [-0.19, 0.11]) s.at(x, 0.085, z, { roll: -Math.PI / 2 }, () => s.cyl(0, 0.08, 0.085, 0.085, 10)); }); } }); });
  return s;
}

/** Eight gores, a hole in the top and a few lines. Its hem hangs at y = 3.1 above the feet. */
function canopy() {
  const s = new Shape(), n = 16, P = (i, t) => { const a = TAU * i / n, k = i % 2 ? 1 : 0.95, r = Math.sin(0.12 + t * 1.42) * 1.75 * k; return [Math.cos(a) * r, 3.1 + Math.cos(0.12 + t * 1.42) * 1.15 + (i % 2 ? 0.05 : 0) * t, -Math.sin(a) * r]; }, C = [{ slot: 1, gloss: 0.15 }, { slot: 2, gloss: 0.15 }];
  for (let i = 0; i < n; i++) s.with(C[(i >> 1) % 2], () => { for (let j = 0; j < 4; j++) { const a = P(i, j / 4), b = P(i + 1, j / 4), c = P(i + 1, (j + 1) / 4), d = P(i, (j + 1) / 4); s.leaf([a, d, c, b]); } });
  s.with({ c: 0xf6ecd6, gloss: 0 }, () => { for (let i = 0; i < 8; i++) { const a = P(i * 2, 1); s.rod(a, [a[0] > 0 ? 0.16 : -0.16, 1.42, 0], 0.009); } }); return s;
}

// iPos x y z and size · iTurn which way it is turned · iSpin wheels or rotor, steering, tail rotor, height on the springs · iGlow brake light, wing beat
const VHEAD = /* glsl */`in vec4 iPos, iTurn, iSpin, iC1, iC2; in vec2 iGlow; vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); } vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const f = (v) => v.toFixed(4), VBODY = /* glsl */`{ vec3 q = transformed, n = objectNormal; float p = part.x, L = part.z; if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
  if (p > 7.5 && p < 8.5) { float d = max(0., q.z - 1.6), w = uTime * 2.1 + atan(q.y, q.x) * 1.7; q.x += sin(w + q.z * .55) * d * .085; q.y += cos(w * .8 + q.z * .5) * d * .07; }
  if (p > 8.5) q.y += sin(uTime * 1.9 - abs(q.x) * .9) * q.x * q.x * .06;
  if (p > .5 && p < 2.5) { vec2 o = vec2(${f(AXLES.r)}, p < 1.5 ? ${f(AXLES.zf)} : ${f(AXLES.zr)}); q.yz = o + spin(q.yz - o, iSpin.x); n.yz = spin(n.yz, iSpin.x); if (p < 1.5) { vec2 h = vec2(sign(q.x) * ${f(AXLES.x)}, o.y); q.xz = h + spin(q.xz - h, -iSpin.y) + vec2(sign(q.x) * abs(iSpin.y) * .12, 0.); n.xz = spin(n.xz, -iSpin.y); } q.y += max(0., iSpin.w * -.2); }
  else {
    if (p > 2.5 && p < 3.5) { vec2 o = vec2(${f(MAST[0])}, ${f(MAST[2])}), r = q.xz - o; q.y += dot(r, r) * mix(-.045, .022, iGlow.y); q.xz = o + spin(r, iSpin.x); n.xz = spin(n.xz, iSpin.x); }
    if (p > 3.5 && p < 4.5) { vec2 o = vec2(${f(SPINNER[1])}, ${f(SPINNER[2])}); q.yz = o + spin(q.yz - o, iSpin.z); n.yz = spin(n.yz, iSpin.z); }
    if (p > 4.5 && p < 5.5) { float d = sign(q.x), a = sin(uTime * 38.) * .5 * iGlow.y - (1. - iGlow.y) * .35; vec2 o = vec2(.66 * d, 1.6); q.xy = o + spin(q.xy - o, a * d); n.xy = spin(n.xy, a * d); }
    if (p > 5.5 && p < 6.5) { vec3 o = vec3(${HELM.map(f).join(', ')}); vec3 a = vec3(0., ${f(Math.sin(0.5))}, ${f(-Math.cos(0.5))}); float c = cos(iSpin.y * 2.4), e = sin(iSpin.y * 2.4); q -= o; q = q * c + cross(a, q) * e + a * dot(a, q) * (1. - c) + o; }
    q.y += iSpin.w; }
  if (L > .5) vEmit = L < 1.5 ? vDye.rgb * mix(.3, 2.6, uNight) : vDye.rgb * (uNight * .7 + iGlow.x * 1.5);
  transformed = turned(q * iPos.w) + iPos.xyz; objectNormal = turned(n); }`;
const SPEC = { iPos: [4, 'f32'], iTurn: [4, 'f32'], iSpin: [4, 'f32'], iGlow: [2, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] };
export const make = (shape, name, max, crease) => new Batch(shape.geometry(crease), shapeMaterial({ name, head: VHEAD, body: VBODY, wrap: 0.2, rim: 0.45 }), max, SPEC);
/** A delta wing on an A-frame, its origin at the feet of whoever carries it. */
function hangGlider() {
  const s = new Shape(), A = { slot: 1, gloss: 0.2 }, B = { slot: 2, gloss: 0.2 }, TUBE = { c: 0xd8dde2, gloss: 0.85 }, WIRE = { c: 0x2a2730, gloss: 0 }, nose = [0, 2.3, 1.35], tail = [0, 2.3, -1.15];
  for (const e of [1, -1]) {
    const tip = [e * 4.3, 2.44, -1.2], at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    for (let i = 0; i < 4; i++) s.with(i % 2 ? B : A, () => s.leaf([at(nose, tip, i / 4), at(tail, tip, i / 4), at(tail, tip, (i + 1) / 4), at(nose, tip, (i + 1) / 4)]));
    s.with(TUBE, () => { s.rod(nose, tip, 0.035); s.rod([0, 2.26, 0.3], [e * 0.6, 1.08, 0.62], 0.028); });
    s.with(WIRE, () => { s.rod([e * 0.6, 1.08, 0.62], [e * 2.2, 2.34, -0.1], 0.008); s.rod([e * 0.6, 1.08, 0.62], nose, 0.008); s.rod([e * 0.6, 1.08, 0.62], tail, 0.008); s.rod([0, 2.95, 0.15], [e * 2.6, 2.4, -0.45], 0.008); });
  }
  s.with(TUBE, () => { s.rod(nose, tail, 0.035); s.rod([-0.62, 1.08, 0.62], [0.62, 1.08, 0.62], 0.032); s.rod([-2.3, 2.34, -0.1], [2.3, 2.34, -0.1], 0.03); s.rod([0, 2.3, 0.15], [0, 2.95, 0.15], 0.025); });
  s.with(WIRE, () => { s.rod([0, 2.95, 0.15], nose, 0.008); s.rod([0, 2.95, 0.15], tail, 0.008); s.rod([0, 2.28, -0.05], [0, 1.45, -0.1], 0.014); });
  return s;
}
/** The rocket suit: two thrusters on the back with stubby swept fins, a boot rocket on each foot, and the hoses between. */
function jetSuit() {
  const s = new Shape(), A = { slot: 1, gloss: 0.78 }, B = { slot: 2, gloss: 0.6 }, STEEL = { c: 0xc9d0d8, gloss: 0.9 }, HOSE = { c: 0x2a2730, gloss: 0.2 }, FLAME = { c: 0xffb347, lamp: LAMP.HEAD, gloss: 0 };
  for (const e of [1, -1]) {
    s.with(A, () => s.at(e * 0.15, 1.12, -0.29, () => { s.cyl(0, 0.52, 0.105, 0.105, 10, { caps: false }); s.at(0, 0.52, 0, () => s.ball(0.105, 0.16, 0.105, 10, 5)); }));
    s.with(STEEL, () => s.at(e * 0.15, 1.0, -0.29, () => s.cyl(0, 0.13, 0.13, 0.08, 10, { caps: false }))); s.with(FLAME, () => s.at(e * 0.15, 0.96, -0.29, () => s.cyl(0, 0.05, 0.02, 0.085, 8)));
    s.with(B, () => { s.leaf([[e * 0.24, 1.56, -0.3], [e * 0.95, 1.14, -0.42], [e * 0.85, 1.06, -0.42], [e * 0.24, 1.24, -0.3]]); s.leaf([[e * 0.9, 1.3, -0.42], [e * 0.95, 1.14, -0.42], [e * 0.85, 1.06, -0.42]]); });
    s.with(A, () => s.at(e * 0.12, 0.1, -0.13, () => s.cyl(0, 0.24, 0.062, 0.062, 8))); s.with(STEEL, () => s.at(e * 0.12, 0.02, -0.13, () => s.cyl(0, 0.09, 0.08, 0.05, 8, { caps: false })));
    s.with(HOSE, () => { s.rod([e * 0.12, 1.1, -0.27], [e * 0.13, 0.74, -0.17], 0.018); s.rod([e * 0.13, 0.74, -0.17], [e * 0.12, 0.34, -0.13], 0.018); });
  }
  s.with(B, () => s.box(-0.1, 1.2, -0.27, 0.1, 1.55, -0.18)); s.with(STEEL, () => s.box(-0.27, 1.5, -0.27, 0.27, 1.54, -0.2));
  return s;
}
/** A stubby open boat, waterline at y = 0: hull, gunwales, a bench, a windscreen and an outboard. */
function boat() {
  const s = new Shape(), HULL = { slot: 1, gloss: 0.7 }, BAND = { slot: 2, gloss: 0.6 }, FLOOR = { c: 0x9a6b45, gloss: 0.15 }, SEAT = { c: 0xf6ecd6, gloss: 0.3 }, N = 7;
  const ring = ([z, w, keel, top]) => { const L = [[0, keel], [w * 0.7, keel * 0.55], [w * 0.98, 0.1], [w, top - 0.16], [w, top], [w * 0.84, top], [w * 0.8, 0.14]]; return [...L.map(([x, y]) => [x, y, z]), ...L.slice(1).reverse().map(([x, y]) => [-x, y, z])]; };
  const R = [[-2.5, 1.02, -0.3, 0.72], [-1.6, 1.16, -0.45, 0.68], [0, 1.18, -0.48, 0.66], [1.3, 1.05, -0.44, 0.72], [2.2, 0.66, -0.28, 0.84], [2.95, 0.06, 0.2, 0.98]].map(ring), n = R[0].length;
  skin(s, R, (i, j) => (j === 3 || j === n - 5 ? BAND : j === 6 || j === 7 || j === 5 || j === n - 7 ? FLOOR : HULL));
  s.with(HULL, () => s.poly([...R[0]].reverse()));
  s.with(FLOOR, () => s.box(-0.92, 0.05, -2.4, 0.92, 0.14, 1.6)); s.with(HULL, () => s.plate([[1.6, 0.66], [2.2, 0.82], [2.9, 0.95], [2.2, 0.9], [1.6, 0.74]], 0.9));
  s.with(SEAT, () => { for (const z of [-1.55, -0.35]) s.body([[z, 0.82, 0.42, 0.56], [z + 0.42, 0.82, 0.42, 0.56]], { r: 0.06, k: 1 }); });
  s.with(CHROME, () => { both(s, () => s.rod([0.86, 0.68, 1.15], [0.66, 1.24, 0.82], 0.025)); s.rod([-0.66, 1.24, 0.82], [0.66, 1.24, 0.82], 0.025); s.rod([0, 0.55, 0.7], [0, 0.98, 0.42], 0.03); });
  s.with({ ...GLASS, gloss: 0.8 }, () => s.leaf([[0.82, 0.72, 1.13], [0.64, 1.22, 0.83], [-0.64, 1.22, 0.83], [-0.82, 0.72, 1.13]]));
  s.with({ ...CHROME, part: PART.HELM }, () => s.at(0, 1.0, 0.4, { pitch: 0.5 }, () => { for (let i = 0; i < 10; i++) { const a = TAU * i / 10, b = TAU * (i + 1) / 10; s.rod([Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], [Math.cos(b) * 0.17, Math.sin(b) * 0.17, 0], 0.016); } }));
  // the outboard, and a pennant on a whip so it can be found again
  s.with(DARK, () => { s.body([[-2.86, 0.2, 0.55, 1.02], [-2.52, 0.24, 0.55, 1.08]], { r: 0.08, k: 1 }); s.box(-0.07, -0.5, -2.74, 0.07, 0.6, -2.58); });
  s.with(TRIM, () => s.box(-0.205, 0.83, -2.865, 0.205, 0.91, -2.54));
  s.with(CHROME, () => s.rod([-0.85, 0.66, -2.2], [-0.86, 2.3, -2.5], 0.012)); s.with(TRIM, () => s.at(-0.86, 2.26, -2.49, () => s.leaf([[0, 0, 0], [0, -0.12, -0.6], [0, -0.3, 0]])));
  both(s, () => { s.with({ c: 0x2b2830, gloss: 0 }, () => { for (const z of [-1.4, 0.4]) s.at(1.2, 0.34, z, { pitch: Math.PI / 2 }, () => s.cyl(-0.3, 0.3, 0.1, 0.1, 8)); }); s.with(HEAD, () => s.at(0.4, 0.86, 2.34, () => s.ball(0.07, 0.07, 0.07, 7, 5))); });
  return s;
}
/** Colossal, and friendly about it. The mantle trails behind, arms lead the way, and the rider sits on top of its head between two eyes like dinner tables. */
function squid() {
  const s = new Shape(), SKIN = { slot: 1, gloss: 0.62 }, PALE = { slot: 2, gloss: 0.55 }, SPOT = { c: 0x7ff8ff, lamp: LAMP.ALWAYS, gloss: 0.3 };
  const hoop = (z, rx, ry, cy, n = 10) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n; return [rx * Math.cos(a), cy + ry * Math.sin(a), z]; });
  s.with(SKIN, () => s.loft([[-13, 0.12, 0.12, 0.3], [-11.2, 0.95, 0.85, 0.25], [-8.6, 1.95, 1.6, 0.15], [-5.6, 2.35, 1.85, 0.05], [-3, 1.9, 1.45, 0], [-1.9, 1.35, 1.1, 0]].map(([z, rx, ry, cy]) => hoop(z, rx, ry, cy, 12)), { caps: true }));
  s.with({ ...PALE, part: PART.FIN }, () => { for (const e of [1, -1]) { s.leaf([[0, 0.55, -13.4], [e * 2.6, 0.2, -12.2], [e * 4.6, -0.35, -10.2], [e * 2.6, 0.4, -9]]); s.leaf([[0, 0.55, -13.4], [e * 2.6, 0.4, -9], [e * 1.2, 0.8, -8], [0, 0.9, -7.8]]); } });
  s.with(SKIN, () => s.at(0, 0, -0.4, () => s.ball(1.75, 1.45, 2.1, 14, 9)));
  for (const e of [1, -1]) { s.with({ c: 0xfff6e8, gloss: 0.9 }, () => s.at(e * 1.5, 0.15, 0.25, () => s.ball(0.55, 0.95, 0.95, 10, 8))); s.with({ c: 0x151018, gloss: 0.96 }, () => s.at(e * 1.93, 0.2, 0.4, () => s.ball(0.22, 0.56, 0.56, 9, 7))); s.with({ c: 0xffffff, lamp: LAMP.ALWAYS }, () => s.at(e * 2.13, 0.42, 0.58, () => s.ball(0.06, 0.14, 0.14, 6, 4))); s.with(SKIN, () => s.at(e * 1.32, 0.95, 0.2, { roll: -e * 0.5 }, () => s.ball(0.7, 0.26, 1.05, 9, 5))); }
  const arm = (pts, radii, style, n = 6) => s.with(style, () => s.loft(pts.map(([x, y, z], i) => hoop(z, radii[i], radii[i], y, n).map((q) => [q[0] + x, q[1], q[2]]))));
  for (let k = 0; k < 8; k++) {
    const a = TAU * (k + 0.5) / 8, c = Math.cos(a), d = Math.sin(a), P = [], R = [];
    for (let i = 0; i <= 6; i++) { P.push([c * (0.85 + i * 0.24 + i * i * 0.012), d * (0.6 + i * 0.13) - i * i * 0.02, 1.1 + i * 1.32]); R.push(0.46 * (1 - i / 6.6)); }
    arm(P, R, { ...SKIN, part: PART.ARM }); s.with({ ...PALE, part: PART.ARM }, () => { for (let i = 1; i < 6; i++) { const [x, y, z] = P[i]; s.at(x - c * R[i] * 0.85, y - d * R[i] * 0.85, z, () => s.ball(R[i] * 0.42, R[i] * 0.42, R[i] * 0.42, 5, 3)); } });
  }
  for (const e of [1, -1]) {
    const P = [[e * 0.5, -0.5, 1.4], [e * 1.2, -1.1, 4], [e * 1.9, -1.4, 7], [e * 2.1, -1.2, 10], [e * 1.8, -1, 12.6]]; arm(P, [0.24, 0.17, 0.14, 0.13, 0.2], { ...SKIN, part: PART.ARM }, 5);
    s.with({ ...PALE, part: PART.ARM }, () => s.at(e * 1.6, -0.95, 13.8, () => s.ball(0.55, 0.24, 1.35, 9, 6)));
  }
  for (let i = 0; i < 9; i++) for (const e of [1, -1]) { const z = -10 + i * 0.92, rx = i < 2 ? 1.2 + i * 0.4 : i < 7 ? 2.15 : 1.7; s.with(SPOT, () => s.at(e * rx * 0.9, 0.62 + (i % 2) * 0.22, z, () => s.ball(0.11, 0.11, 0.11, 5, 3))); }
  return s;
}
export const garage = (cars, helis, gliders = 0, boats = 0, jets = 0, more = {}) => ({ surf: make(surfboard(), 'surfboard', Math.max(1, more.surf || 0), 42), speed: make(speedboat(), 'speedboat', Math.max(1, more.speed || 0), 40), yacht: make(yacht(), 'yacht', Math.max(1, more.yacht || 0), 40), tanker: make(tanker(), 'tanker', Math.max(1, more.tanker || 0), 36), kayak: make(kayak(), 'kayak', Math.max(1, more.kayak || 0), 46), paddle: make(paddle(), 'paddle', Math.max(1, more.kayak || 0), 40), jet: make(jetSuit(), 'jet', Math.max(1, jets), 40), squid: make(squid(), 'squid', 1, 50), boat: make(boat(), 'boat', Math.max(1, boats), 40), glider: make(hangGlider(), 'glider', Math.max(1, gliders), 40), car: make(lowrider(), 'lowrider', cars, 38), heli: make(bumble(), 'bumble', helis, 50), chute: make(canopy(), 'canopy', 1, 60) });
