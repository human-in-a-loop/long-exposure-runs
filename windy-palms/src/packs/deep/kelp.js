// The Kelp Cathedral: two rows of kelp as tall as towers that lean together into arches, shafts of light coming down the
// aisles, a round window of glowing coral at the far end and a bell made of a shell. Otters play in it, manatees eat it very
// slowly, and Old Greenshell, a turtle with a garden on his back, has been going round it for two hundred years.
import { definePlace, defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { MAT, SURF } from '../../world/materials.js';
import { mixCol } from '../../world/kit.js';
import { seabed } from '../../world/isle.js';
import { TAU, clamp, lerp, smoothstep, noise2 } from '../../core/math.js';
import { deepScene, floorDisc, troubleHerd, shelter, glowing, painted, SHINE, MOVE, limb, shapeLimb, blob, weed, fishShape, school, swimSchool, face } from './drowned.js';

const AT = { x: -600, z: -950 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
const STEMS = [0x6a7a22, 0x7a6a1a, 0x4a7a2a], BLADES = [0x8a9a28, 0xa8861e, 0x5a922e, 0x78a030];

/** A stalk of kelp along pts (bed to tip), with its blades and its little lit floats. It all sways, more the higher up. */
function kelp(sc, rand, pts, thick, leaves, floats, glow) {
  const m = sc.m, seg = pts.length - 1, at = (f) => { const i = Math.min(seg - 1, Math.floor(f * seg)), u = f * seg - i; return [0, 1, 2].map((j) => lerp(pts[i][j], pts[i + 1][j], u)); };
  const sway = (f) => Math.min(1, f * f * 0.85), stem = STEMS[Math.floor(rand() * 3)];
  limb(m, pts, thick, thick * 0.35, 5, { c: stem, mat: MAT.LEAF, solid: false }, sway);
  for (let i = 0; i < leaves; i++) {
    const f = 0.1 + 0.89 * (i + rand() * 0.6) / leaves, p = at(f), a = i * 2.4 + rand(), L = 2.4 + rand() * 3.4, w = 0.45 + rand() * 0.5, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, c = BLADES[Math.floor(rand() * 4)];
    const P = (t, e) => { const half = w * Math.sin(Math.PI * (0.12 + 0.82 * t)) * e; return [p[0] + dx * L * t + sx * half, p[1] + L * (0.42 * t - 0.62 * t * t) + 0.12 * e * Math.sin(t * 7), p[2] + dz * L * t + sz * half]; };
    for (let j = 0; j < 3; j++) { const t0 = j / 3, t1 = (j + 1) / 3, s0 = Math.min(1, sway(f) + t0 * 0.16), s1 = Math.min(1, sway(f) + t1 * 0.16); m.poly([P(t0, -1), P(t0, 1), P(t1, 1), P(t1, -1)], { c, mat: MAT.LEAF, solid: false }, { ao: [s0, s0, s1, s1] }); }
  }
  for (let i = 0; i < floats; i++) { const f = 0.16 + 0.8 * (i + rand() * 0.5) / floats, p = at(f), a = i * 2.4 + 1.3, r = 0.19 + rand() * 0.15; blob(m, p[0] + Math.cos(a) * (thick + r * 0.8), p[1], p[2] + Math.sin(a) * (thick + r * 0.8), r, r * 1.35, r, glowing(glow, SHINE.PULSE + SHINE.SWAY), 5, 3, sway(f)); }
}
/** A shaft of light falling through the water to (x, z), leaning by (lx, lz). */
function shaft(sc, x, z, lx, lz, r, colour, power) {
  const y0 = bed(x, z) - 1, y1 = -22;
  sc.beam.grid(10, 9, (u, v) => { const a = u * TAU, rr = lerp(r * 1.6, r * 0.45, v); return [x + lx * v + Math.cos(a) * rr, lerp(y0, y1, v), z + lz * v + Math.sin(a) * rr]; }, { c: colour, mat: MAT.PLAIN, solid: false }, { closeU: true, ao: (u, v) => power * smoothstep(0, 0.12, v) * (1 - smoothstep(0.55, 1, v)) });
}

// ------------------------------------------------------------------------------------------------ the animals
/** About 2.2 m of river dog, head at +Z. Slot 1 = fur. */
function otter() {
  const s = new Shape({ gloss: 0.75 }), fur = { slot: 1, c: 0xffffff }, CREAM = 0xf0dcb8;
  s.with({ part: MOVE.UNDULATE }, () => {
    s.with(fur, () => { s.body([[-0.78, 0.09, -0.08, 0.08], [-0.45, 0.22, -0.2, 0.2], [0.05, 0.27, -0.24, 0.24], [0.5, 0.22, -0.2, 0.22], [0.72, 0.17, -0.12, 0.2]], { r: 0.12 }); s.body([[-1.55, 0.02, -0.02, 0.02], [-1.15, 0.12, -0.05, 0.05], [-0.74, 0.09, -0.07, 0.07]], { r: 0.04 }); s.at(0, 0.1, 0.9, () => s.ball(0.25, 0.22, 0.25, 10, 7)); });
    s.with({ c: CREAM }, () => { s.body([[-0.4, 0.15, -0.24, -0.1], [0.1, 0.19, -0.28, -0.12], [0.6, 0.15, -0.22, -0.08]], { r: 0.08 }); s.at(0, 0.04, 1.09, () => s.ball(0.15, 0.11, 0.11, 8, 5)); });
    s.with({ c: 0x2a1c18 }, () => { s.at(0, 0.09, 1.19, () => s.ball(0.05, 0.04, 0.03, 5, 3)); for (const e of [-1, 1]) { s.at(e * 0.11, 0.18, 1.08, () => s.ball(0.04, 0.045, 0.035, 5, 4)); for (const d of [-0.04, 0.03]) s.rod([e * 0.08, 0.04, 1.16], [e * 0.4, 0.02 + d * 2, 1.12], 0.008); } });
    s.with(fur, () => { for (const e of [-1, 1]) { s.at(e * 0.2, 0.3, 0.84, () => s.ball(0.065, 0.08, 0.05, 6, 4)); shapeLimb(s, [[e * 0.2, -0.1, 0.42], [e * 0.3, -0.3, 0.62], [e * 0.16, -0.26, 0.84]], 0.08, 0.06, 5); shapeLimb(s, [[e * 0.18, -0.12, -0.55], [e * 0.34, -0.24, -0.9]], 0.09, 0.07, 5); } });
  });
  return s;
}
/** A manatee about 4.5 m long. Draw with { hip: 0.9 } so that the flippers paddle. */
function manatee() {
  const s = new Shape({ gloss: 0.3 }), HIDE = 0x8a8ea8, PALE = 0xb8b4c8;
  s.with({ c: HIDE, part: MOVE.UNDULATE }, () => { s.body([[-1.7, 0.3, -0.25, 0.25], [-0.9, 0.8, -0.72, 0.68], [0.1, 1.02, -0.95, 0.9], [1.0, 0.82, -0.72, 0.82], [1.6, 0.55, -0.42, 0.66], [2.1, 0.45, -0.4, 0.45], [2.32, 0.3, -0.26, 0.26]], { r: 0.4 }); s.body([[-2.75, 0.55, -0.06, 0.06], [-2.35, 0.82, -0.09, 0.09], [-1.95, 0.5, -0.11, 0.11], [-1.6, 0.26, -0.2, 0.2]], { r: 0.08 }); });
  s.with({ c: PALE }, () => { s.at(0, -0.12, 2.3, () => s.ball(0.46, 0.34, 0.26, 12, 7)); s.at(0, -0.62, 0.3, () => s.ball(0.72, 0.4, 1.0, 12, 7)); });
  s.with({ c: 0x50485a }, () => { for (const e of [-1, 1]) { for (const [dx, dy] of [[0.1, -0.06], [0.22, -0.12], [0.16, -0.22], [0.3, -0.2]]) s.at(e * dx, dy, 2.53, () => s.ball(0.022, 0.022, 0.022, 4, 3)); s.at(e * 0.16, 0.08, 2.5, () => s.ball(0.045, 0.03, 0.03, 5, 3)); } });
  for (const e of [-1, 1]) {
    s.with({ c: 0xfff6ec, lamp: LAMP.ALWAYS }, () => s.at(e * 0.4, 0.3, 2.14, () => s.ball(0.09, 0.09, 0.07, 7, 5)));
    s.with({ c: 0x141018 }, () => s.at(e * 0.43, 0.3, 2.2, () => s.ball(0.05, 0.055, 0.035, 6, 4)));
    s.with({ c: HIDE, part: MOVE.FLIPPER }, () => { s.leaf([[e * 0.85, -0.3, 1.2], [e * 1.5, -0.55, 0.9], [e * 1.75, -0.7, 0.4], [e * 1.35, -0.62, 0.36], [e * 0.9, -0.45, 0.6]]); });
  }
  s.with({ c: 0x50485a }, () => s.rod([-0.14, -0.3, 2.5], [0.14, -0.3, 2.5], 0.022));
  return s;
}
/** Old Greenshell: a shell some twelve metres long, with a garden on it. His middle is the origin. Draw with { hip: 4.2 }. */
const SHELL = { rx: 4.9, ry: 2.7, rz: 6.2 };
const shellTop = (x, z) => SHELL.ry * Math.sqrt(Math.max(0, 1 - (x / SHELL.rx) ** 2 - (z / SHELL.rz) ** 2));
function turtle() {
  const s = new Shape({ gloss: 0.45 }), SKIN = 0x92d478, DEEP = 0x3a805a, RIM = 0xc8a860, n = 20;
  const ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [Math.cos(a) * SHELL.rx * k, y, Math.sin(a) * SHELL.rz * k]; });
  s.with({ c: DEEP }, () => s.stack([ring(1, 0), ring(0.955, 0.8), ring(0.82, 1.55), ring(0.62, 2.12), ring(0.38, 2.5), ring(0.12, 2.68)], { top: true }));
  s.with({ c: RIM }, () => s.stack([ring(1.04, -0.32), ring(1.07, 0.02), ring(1.0, 0.22)]));
  s.with({ c: 0xd8c888 }, () => s.stack([ring(0.5, -1.15), ring(0.86, -0.85), ring(1.04, -0.32)], { low: true }));
  // little lamps all round the rim, so that he shows from a long way off
  s.with({ c: 0xbfffd0, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; s.at(Math.cos(a) * SHELL.rx * 1.08, 0.02, Math.sin(a) * SHELL.rz * 1.08, () => s.ball(0.14, 0.14, 0.14, 5, 3)); } });
  // the plates
  s.with({ c: 0x62ac5a }, () => { for (const [x, z, r] of [[0, -3.6, 1.25], [0, -1, 1.45], [0, 1.7, 1.45], [0, 4.1, 1.1], [-2.7, -2.4, 1.05], [-3.0, 0.4, 1.15], [-2.7, 3, 1.0], [2.7, -2.4, 1.05], [3.0, 0.4, 1.15], [2.7, 3, 1.0]]) { const hex = (rr, lift) => Array.from({ length: 6 }, (_, i) => { const a = -i / 6 * TAU, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; return [px, shellTop(px, pz) + lift, pz]; }); s.stack([hex(r, 0.04), hex(r * 0.72, 0.2)], { top: true }); } });
  // the garden: corals, tufts, a little lamp post and a house for somebody very small
  for (const [x, z, c, h] of [[-2.2, -1.2, 0xff6a8a, 1.6], [2.0, 2.4, 0xffa040, 1.3], [-1.4, 3.6, 0xb080ff, 1.1], [2.6, -3.0, 0x40e0c0, 1.2], [1.2, -4.2, 0xff6a8a, 0.9]]) { const y = shellTop(x, z); for (let i = 0; i < 4; i++) { const a = i * 1.7, q = [x + Math.cos(a) * h * 0.45, y + h * (0.8 + i * 0.12), z + Math.sin(a) * h * 0.45]; s.with({ c }, () => shapeLimb(s, [[x, y, z], [(x + q[0]) / 2 + 0.1, y + h * 0.55, (z + q[2]) / 2], q], 0.15, 0.07, 5)); s.with({ c: 0xfff0c0, lamp: LAMP.ALWAYS }, () => s.at(...q, () => s.ball(0.1, 0.1, 0.1, 6, 4))); } }
  for (const [x, z] of [[-3, -3], [3.2, 1], [-0.8, -2.6], [0.9, 3.4], [-3.4, 1.8], [1.9, -1.6], [-2.4, 2.4]]) s.with({ c: 0x6ac048 }, () => { const y = shellTop(x, z); for (let i = 0; i < 4; i++) { const a = i * 1.6 + x; s.leaf([[x, y - 0.1, z], [x + Math.cos(a) * 0.3, y + 0.55, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.75, y + 0.9, z + Math.sin(a) * 0.75], [x + Math.cos(a + 0.5) * 0.25, y + 0.4, z + Math.sin(a + 0.5) * 0.25]]); } });
  { const x = -0.3, z = 2.2, y = shellTop(x, z); s.with({ c: 0xf2e0c0 }, () => s.box(x - 0.55, y - 0.1, z - 0.55, x + 0.55, y + 0.85, z + 0.55)); s.with({ c: 0xd8504a }, () => s.at(x, y + 0.85, z, () => s.cyl(0, 0.75, 0.95, 0.02, 4))); s.with({ c: 0xffd070, lamp: LAMP.ALWAYS }, () => { s.box(x - 0.16, y + 0.1, z + 0.55, x + 0.16, y + 0.55, z + 0.58); s.box(x + 0.55, y + 0.3, z - 0.18, x + 0.58, y + 0.62, z + 0.18); }); }
  { const x = 1.4, z = 0.3, y = shellTop(x, z); s.with({ c: 0x6a5030 }, () => s.rod([x, y - 0.1, z], [x, y + 1.6, z], 0.07)); s.with({ c: 0xfff0a0, lamp: LAMP.ALWAYS }, () => s.at(x, y + 1.8, z, () => s.ball(0.24, 0.28, 0.24, 8, 6))); }
  // head, eyes and a patient mouth
  s.with({ c: SKIN, part: MOVE.UNDULATE }, () => { shapeLimb(s, [[0, -0.25, 5.4], [0, 0.0, 7.0], [0, 0.45, 8.1]], 1.15, 0.95, 10); s.at(0, 0.7, 8.9, () => s.ball(1.3, 1.1, 1.5, 16, 11)); });
  for (const e of [-1, 1]) {
    s.with({ c: 0xfffaf0, lamp: LAMP.ALWAYS, part: MOVE.UNDULATE }, () => s.at(e * 0.78, 1.2, 9.85, () => s.ball(0.4, 0.42, 0.32, 10, 8)));
    s.with({ c: 0x18141c, part: MOVE.UNDULATE }, () => s.at(e * 0.82, 1.12, 10.14, () => s.ball(0.17, 0.19, 0.08, 8, 6)));
    s.with({ c: DEEP, part: MOVE.UNDULATE }, () => s.at(e * 0.78, 1.48, 9.92, { roll: e * 0.16 }, () => s.ball(0.5, 0.19, 0.38, 10, 5)));
    // flippers
    s.with({ c: SKIN, part: MOVE.FLIPPER }, () => { s.leaf([[e * 3.8, -0.4, 4.4], [e * 6.6, -0.5, 4.6], [e * 9.4, -0.6, 2.6], [e * 10.4, -0.65, 0.4], [e * 8.2, -0.55, 0.9], [e * 6, -0.5, 1.9], [e * 4.4, -0.45, 2.2]]); s.leaf([[e * 3.2, -0.6, -3.8], [e * 5.4, -0.7, -5.2], [e * 6.4, -0.75, -7.2], [e * 4.6, -0.7, -6.8], [e * 2.6, -0.6, -5]]); });
  }
  s.with({ c: 0x1c4a30, part: MOVE.UNDULATE }, () => { for (const e of [-1, 1]) s.rod([0, 0.22, 10.32], [e * 0.75, 0.42, 10.0], 0.07); });
  s.with({ c: SKIN }, () => shapeLimb(s, [[0, -0.3, -5.9], [0, -0.35, -7], [0, -0.5, -7.6]], 0.55, 0.06, 7));
  return s;
}
/** A great scallop bell, hung by its hinge at the origin. */
function bellShape() {
  const s = new Shape({ gloss: 0.9 }), n = 24, ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n, k = i % 2 ? 1.07 : 0.95; return [Math.cos(a) * r * k, y, Math.sin(a) * r * k]; });
  const R = [ring(1.55, -2.5), ring(1.2, -2.0), ring(0.98, -1.2), ring(0.72, -0.5), ring(0.3, -0.16)];
  for (let i = 0; i < n; i++) s.with({ c: i % 2 ? 0xffd8b0 : 0xd87868 }, () => { const k = (i + 1) % n; for (let j = 0; j + 1 < R.length; j++) s.leaf([R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]]); });
  s.with({ c: 0xd87868 }, () => s.poly(R.at(-1)));
  s.with({ c: 0xffe8c0, lamp: LAMP.ALWAYS }, () => s.stack([ring(1.62, -2.62), ring(1.55, -2.45)]));
  s.with({ c: 0xfff0d0, lamp: LAMP.ALWAYS }, () => s.at(0, -2.55, 0, () => s.ball(0.34, 0.4, 0.34, 9, 6)));
  s.with({ c: 0x8a6a30 }, () => { s.rod([0, -0.16, 0], [0, -2.3, 0], 0.06); s.rod([-0.3, 0.1, 0], [0.3, 0.1, 0], 0.09); });
  return s;
}

export const KELP = definePlace({
  id: 'kelp', name: 'Kelp Cathedral', sub: 'Quiet, please. Except the otters', tag: 'Kelp forest', kind: 'deep',
  x: AT.x, z: AT.z, r: 150, look: ['#5a8a3a', '#ffe08a'], chaos: [],
  dives: [
    { id: 'kelp', name: 'Kelp Cathedral', desc: 'Swim down the aisle to the coral window. Mind the turtle', x: 0, z: -76, y: bed(0, -76) + 17, yaw: 0 },
    { id: 'kelp-high', name: 'Kelp Cathedral, up in the arches', desc: 'Where the tall kelp leans together and the light comes in', x: 0, z: -34, y: bed(0, -34) + 40, yaw: 0 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand;
    floorDisc(sc, k, 112, { rings: 28, spokes: 48, solid: true, lift: 0.05, colour: (x, z, c) => (Math.abs(x) < 6.5 && z > -62 && z < 58 ? mixCol(0x8a8a6a, 0x6a7a5a, noise2(x / 4, z / 4)) : mixCol(c, 0x2a4a2a, 0.45 + 0.3 * smoothstep(0.4, 0.7, noise2(x / 15, z / 15)))) });

    // ---- the columns of the nave, leaning in to meet overhead
    const rock = (x, z, s) => { const y = bed(x, z); blob(m, x, y, z, s, s * 0.7, s * 0.9, painted(0x55604a, true), 8, 5); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(); limb(m, [[x, y + s * 0.6, z], [x + Math.cos(a) * s * 0.9, y + s * 0.5, z + Math.sin(a) * s * 0.9], [x + Math.cos(a) * s * 1.5, y - 0.3, z + Math.sin(a) * s * 1.5]], 0.2, 0.08, 4, painted(0x6a5a2a)); } };
    const column = (x, z, H, inward, lean, leaves, floats, glow, thick) => {
      const y = bed(x, z), s = Math.sign(x), sway = () => (rand() - 0.5) * 1.6;
      const pts = [[x, y - 0.4, z], [x + sway() * 0.5, y + H * 0.2, z + sway() * 0.5], [x + sway(), y + H * 0.42, z + sway()], [x - s * lean * 0.12, y + H * 0.62, z + sway()], [x - s * lean * 0.45, y + H * 0.82, z], [x - s * lean * 0.82, y + H * 0.95, z], [x - s * inward, y + H, z]];
      kelp(sc, rand, pts, thick, leaves, floats, glow); rock(x, z, 1.1 + rand() * 0.5); return pts[pts.length - 1];
    };
    const tops = [];
    for (const [i, z] of [-56, -44, -18, -6, 6, 18, 44, 56].entries()) {
      const H = 32 + 12 * Math.sin(Math.PI * (i + 0.5) / 8) + rand() * 2;
      const [a, c] = [-1, 1].map((e) => column(e * 9.5, z, H, 9.2, 9.2, 24, 9, i % 2 ? 0xc89020 : 0x90c838, 0.55));
      tops.push([0, (a[1] + c[1]) / 2, z]);
    }
    for (const z of [-50, -12, 0, 12, 50]) for (const e of [-1, 1]) column(e * 19, z, 19 + rand() * 6, 7, 7, 13, 4, 0x38b8a0, 0.4);
    // the crossing ropes of weed between arches, hung with lights
    for (let i = 0; i + 1 < tops.length; i++) { const A = tops[i], B = tops[i + 1]; if (Math.abs(A[2] - B[2]) > 14) continue; const pts = Array.from({ length: 7 }, (_, j) => { const t = j / 6; return [0, lerp(A[1], B[1], t) - Math.sin(t * Math.PI) * 2.6 - 0.6, lerp(A[2], B[2], t)]; }); limb(m, pts, 0.11, 0.11, 3, { c: 0x5a6a20, mat: MAT.LEAF, solid: false }, 0.7); for (let j = 1; j < 6; j++) blob(m, pts[j][0], pts[j][1] - 0.35, pts[j][2], 0.24, 0.34, 0.24, glowing(0xc89020, SHINE.PULSE + SHINE.SWAY), 5, 3, 0.7); }
    // the forest round about
    for (let i = 0; i < 34; i++) { const a = rand() * TAU, d = 44 + rand() * 46, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 14 && z > 40) continue; const H = 14 + rand() * 22, y = bed(x, z); kelp(sc, rand, [[x, y - 0.4, z], [x + rand() * 2 - 1, y + H * 0.33, z + rand() * 2 - 1], [x + rand() * 3 - 1.5, y + H * 0.66, z + rand() * 3 - 1.5], [x + rand() * 4 - 2, y + H, z + rand() * 4 - 2]], 0.3, 7, 2, i % 3 ? 0x90c838 : 0xc89020); if (i % 3 === 0) rock(x, z, 1 + rand()); }

    // ---- shafts of light down the aisles
    for (const [x, z, lx, lz, r, p] of [[-5, -40, 7, 3, 2.2, 0.2], [6, -12, -6, 4, 2.6, 0.2], [-5, 14, 8, -3, 2.4, 0.18], [5, 38, -7, -4, 2.2, 0.18], [-15, 24, -5, 5, 2, 0.24], [16, -30, 6, 3, 2.2, 0.24], [0, 58, 2, 5, 3.6, 0.18], [30, 20, 5, -5, 2.6, 0.2], [-32, -18, -6, 2, 2.6, 0.2]]) shaft(sc, x, z, lx, lz, r, 0xa8e8a0, p);

    // ---- the pews, more or less: stones along the aisle, and lit anemones
    for (const e of [-1, 1]) for (let z = -38; z <= 40; z += 7.5) { const x = e * 4.6, y = bed(x, z); m.box(x - 1.2, y - 0.5, z - 0.55, x + 1.2, y + 0.62, z + 0.55, { c: 0x6a7468, mat: MAT.ROCK, surf: SURF.ROCK, solid: true }, { faces: 'xXYzZ', top: { c: 0x5a8a3a } }); }
    for (let i = 0; i < 60; i++) { const e = i % 2 ? 1 : -1, x = e * (6.6 + rand() * 1.6 + (i % 7 === 0 ? 8 + rand() * 16 : 0)), z = -60 + rand() * 118, y = bed(x, z), c = [0xc04868, 0x30a890, 0xc89020, 0x7858c8][i % 4]; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; limb(m, [[x, y, z], [x + Math.cos(a) * 0.35, y + 0.6, z + Math.sin(a) * 0.35], [x + Math.cos(a) * 0.75, y + 0.72 + rand() * 0.3, z + Math.sin(a) * 0.75]], 0.09, 0.045, 3, glowing(c, SHINE.PULSE)); } }
    for (let i = 0; i < 60; i++) { const a = rand() * TAU, d = 14 + rand() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; weed(m, rand, x, bed(x, z) - 0.2, z, 2 + rand() * 4, i % 2 ? 0x4a8a3a : 0x8a7a2a, 3); }
    sc.light(0, bed(0, -32) + 5, -32, 0xc8e070, 19, 0.85); sc.light(0, bed(0, 10) + 5, 10, 0xc8e070, 19, 0.85);

    // ---- the rose window, grown of coral, with a way through the middle
    const wz = 68, wy = bed(0, wz) + 15.5, R = 11, hole = 3.4, at = (a, r, z = wz) => [Math.sin(a) * r, wy + Math.cos(a) * r, z];
    const ringOf = (r, t, c, solid = true) => limb(m, Array.from({ length: 33 }, (_, i) => at(i / 32 * TAU, r)), t, t, 7, { c, mat: MAT.PAINT, surf: SURF.SOFT, solid });
    ringOf(R, 0.85, 0xe86a7a); ringOf(hole, 0.45, 0xffa050); ringOf(R * 0.66, 0.24, 0xf0c060, false);
    const ROSE = [0xc04870, 0xc88020, 0x2898a8, 0x6850b8, 0x48a040, 0xc05838];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, c = (i + 1) / 12 * TAU, mid = (a + c) / 2;
      limb(m, [at(a, hole), at(a, R)], 0.22, 0.3, 5, painted(0xe86a7a, true));
      sc.glass.poly([at(a, hole + 0.3), at(a, R * 0.66), at(mid, R * 0.66), at(c, R * 0.66), at(c, hole + 0.3), at(mid, hole + 0.3)], glowing(ROSE[i % 6], SHINE.PULSE), { ao: 0.55 });
      sc.glass.poly([at(a, R * 0.69), at(a, R - 0.8), at(mid, R - 0.55), at(c, R - 0.8), at(c, R * 0.69), at(mid, R * 0.69)], glowing(ROSE[(i + 3) % 6], SHINE.PULSE), { ao: 0.55 });
      blob(m, ...at(mid, R * 0.83, wz - 0.15), 0.55, 0.55, 0.25, glowing(0xd8c070, SHINE.TWINKLE), 7, 5);
      for (let j = 0; j < 3; j++) { const q = a + j * 0.17, r0 = at(q, R + 0.5), r1 = at(q + (rand() - 0.5) * 0.3, R + 1.8 + rand() * 1.8); limb(m, [r0, [(r0[0] + r1[0]) / 2 + rand() - 0.5, (r0[1] + r1[1]) / 2 + rand() - 0.5, wz + rand() - 0.5], r1], 0.28, 0.1, 4, painted([0xe86a7a, 0xffa050, 0xb070d0][j])); blob(m, ...r1, 0.19, 0.19, 0.19, glowing(0xd8a0a0, SHINE.PULSE), 5, 3); }
    }
    for (const e of [-1, 1]) limb(m, [[e * 7, bed(e * 7, wz) - 0.5, wz], [e * 8.6, bed(e * 7, wz) + 3, wz], [e * 8.2, wy - 7, wz]], 1.1, 0.8, 8, { c: 0xc8586a, mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
    for (const [x, y, c] of [[0, R * 0.8, 0xff90b0], [-R * 0.7, -R * 0.4, 0x70d0e0], [R * 0.7, -R * 0.4, 0xffc060]]) sc.halo(x, wy + y, wz - 0.6, 6, c, 0.3);
    sc.light(0, wy, wz - 6, 0xe0a0c0, 22, 1.15);
    sc.gold('window', 0, wy, wz);
    sc.gold('arch', 0, tops[3][1] + 2.6, tops[3][2]);

    // ---- the bell at the door
    const by = bed(0, -44) + 15, bx = 2.6, bz = -44;     // a little to one side, so that the rope is not in your face
    limb(m, [tops[1], [bx * 0.7, (tops[1][1] + by) / 2, bz], [bx, by, bz]], 0.09, 0.09, 4, painted(0x8a7a3a));
    const bell = sc.herd(bellShape(), 1, { name: 'bell' });
    sc.halo(bx, by - 2.6, bz, 1.8, 0xffd890, 0.55); sc.light(bx, by - 3, bz - 2, 0xffd8a0, 10, 0.8);
    let swing = 0, rung = 0;
    k.onStep((dt, c) => {
      const p = c.sk.p; rung -= dt;
      if (rung <= 0 && Math.hypot(p[0] - AT.x - bx, p[1] + 0.9 - (by - 1.6), p[2] - AT.z - bz) < 2.4) { rung = 3; swing = 1; c.sound?.('gotRod'); c.toast?.(['BONG.', 'Bonggg.', 'The otters approve.', 'Somebody shushes you.'][Math.floor(rand() * 4)], 'wave'); }
    });

    // ---- Old Greenshell
    const turtleH = bed(0, 0) + 17, TR = 31;
    const shellHerd = sc.herd(turtle(), 1, { name: 'greenshell', hip: 4.2 });
    const tAt = (a) => [Math.cos(a) * TR, turtleH + Math.sin(a * 3) * 2.2, Math.sin(a) * TR];
    k.talk({ p: [TR, turtleH, 0], name: 'Old Greenshell', r: 7.5, lines: ['I have been round this kelp for two hundred years. I am looking for the way out.', 'You skate? I had a skateboard once. I sat on it.', 'There is a golden doughnut on my back. It has been there since breakfast. Some breakfast.', 'Everyone is in such a hurry. The otters. The tides. You.', 'Sit a while. I am going that way anyway. Round.', 'The bell at the door rings if you bump it. I bump it on Sundays.'] });
    const turtleTalk = k.talks[k.talks.length - 1];
    const back = sc.gold('turtle', TR, turtleH + SHELL.ry + 1.5, 0);
    const glim = sc.light(TR, turtleH + 6, 0, 0xffe0a0, 13, 1.0);
    const T = { a: 0.4, p: tAt(0.4), yaw: 0, d: [0, 0, 0] };
    // he carries whoever stands on him
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p, a = T.a + dt * 0.042, q = tAt(a); T.d = [q[0] - T.p[0], q[1] - T.p[1], q[2] - T.p[2]]; T.a = a; T.p = q; T.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      const dx = p[0] - AT.x - (q[0] - T.d[0]), dz = p[2] - AT.z - (q[2] - T.d[2]), sn = Math.sin(T.yaw), cs = Math.cos(T.yaw), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      if (Math.abs(lx) > SHELL.rx || Math.abs(lz) > SHELL.rz || !sk.foot?.swim) return;
      const top = q[1] + shellTop(lx, lz) + 0.25, over = p[1] - top;
      if (over < -2.2 || over > 1.1 || sk.v[1] > 3) return;
      // moved along and turned with him
      const turn = -dt * 0.042, co = Math.cos(turn), si = Math.sin(turn);
      p[0] = AT.x + q[0] + dx * co + dz * si; p[2] = AT.z + q[2] - dx * si + dz * co; p[1] += T.d[1];
      if (p[1] < top) { p[1] = top; sk.v[1] = Math.max(sk.v[1], 0); }
    });

    // ---- otters at play, manatees at dinner
    const FUR = [0x9a6a48, 0x7a5240, 0xb88860, 0x6a5a58];
    const otters = sc.herd(otter(), 9, { name: 'otters' });
    const OTTERS = [[0, -30, 7, 9, 0.55], [0, -30, 5, 11, 0.55], [-4, 8, 9, 16, -0.42], [5, 26, 6, 7, 0.6], [0, 68, 7, 15, 0.5], [-24, 4, 8, 8, -0.5], [20, -18, 9, 20, 0.36], [0, 0, 5, 27, -0.62], [0, 2, 6, 28, -0.62]].map(([x, z, r, h, w], i) => ({ x, z, r, y: bed(x, z) + h, w, a: i * 2.2, tint: FUR[i % 4] }));
    const ox = -4.5, oz = -52, oy = bed(ox, oz) + 3;
    const bix = sc.herd(otter(), 1, { name: 'bix' });
    k.talk({ p: [ox, oy - 1.2, oz], name: 'Bix', r: 4.5, lines: ['Watch this! I can spin. Watch. WATCH.', 'I hold my friend\'s paw when we sleep. He does not know.', 'The manatee says she is eating the cathedral. She is not joking.', 'Ring the big shell. Go on. Everyone does.', 'Ride the turtle! He never notices. He noticed once. He was thrilled.'] });
    const sea = sc.herd(manatee(), 4, { name: 'manatees', hip: 0.9 });
    const COWS = [[-28, 8, 7, 3.4, 0.05], [27, -14, 8, 4.5, -0.045], [-10, 36, 4, 3, 0.07]].map(([x, z, r, h, w], i) => ({ x, z, r, y: bed(x, z) + h, w, a: i * 2.5 }));
    const mx = 5.4, mz = -27, my = bed(mx, mz) + 2.4;
    k.talk({ p: [mx - 1.5, my - 1.4, mz - 2], name: 'Marigold', r: 4.5, lines: ['I am eating the cathedral. Slowly.', 'Hush. This is a quiet place. Chew quietly.', 'I am not fat. I am buoyant.', 'The window at the end has a hole in it. That is so you can show off.'] });

    // ---- fish and specks
    const shoal = school(rand, 30, AT.x, wy, AT.z + wz - 2, { r: [6, 13], tall: 9, w: [0.16, 0.3], tints: [0xffd23f, 0xff9a50, 0x9dffc8], scale: [0.5, 0.9] })
      .concat(school(rand, 18, AT.x, bed(0, 6) + 24, AT.z + 6, { r: [3, 8], tall: 8, w: [0.25, 0.42], tints: [0xbfe8ff, 0x8ad0ff], way: -1, scale: [0.4, 0.7] }));
    const fish = sc.herd(fishShape(), shoal.length, { name: 'kelp-fish', tail: -0.3 });
    sc.plankton(190, 75, 1, 44, [0xd8ff90, 0x9fffd0, 0xffe890]);

    sc.onLife((dt, t, c) => {
      OTTERS.forEach((q, i) => {
        const a = q.a + t * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, y = q.y + Math.sin(t * 1.3 + q.a) * 2, spin = Math.sin(t * 0.21 + q.a) > 0.82 ? t * 5 : Math.sin(t * 0.9 + q.a) * 0.3;
        otters.set(i, AT.x + x, y, AT.z + z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: 1.2 + (i % 3) * 0.2, rate: 7, amp: 1, phase: q.a, roll: spin, pitch: Math.cos(t * 1.3 + q.a) * 0.26, tint: q.tint });
      });
      otters.flush(OTTERS.length);
      // Bix turns somersaults by the door, and stops to chat
      const near = Math.hypot(c.p[0] - AT.x - ox, c.p[1] - oy, c.p[2] - AT.z - oz) < 6;
      bix.set(0, AT.x + ox, oy + Math.sin(t * 1.7) * 0.4, AT.z + oz, near ? face(k, c, ox, oz) : t * 0.7, { scale: 1.65, rate: 5, amp: 0.8, tint: 0xc8905c, pitch: near ? -0.35 : Math.sin(t * 0.8) > 0.6 ? t * 6 : 0, roll: near ? Math.sin(t * 2) * 0.2 : 0 }); bix.flush(1);
      COWS.forEach((q, i) => { const a = q.a + t * q.w; sea.set(i, AT.x + q.x + Math.cos(a) * q.r, q.y + Math.sin(t * 0.3 + q.a) * 0.8, AT.z + q.z + Math.sin(a) * q.r, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: 1 + i * 0.12, rate: 1.7, amp: 1, phase: q.a }); });
      sea.set(3, AT.x + mx, my + Math.sin(t * 0.6) * 0.35, AT.z + mz, Math.hypot(c.p[0] - AT.x - mx, c.p[2] - AT.z - mz) < 9 ? face(k, c, mx, mz) : -2.3, { scale: 1.1, rate: 1.2, amp: 0.7, pitch: Math.sin(t * 2.4) * 0.05 }); sea.flush(4);
      // the bell, swinging after a knock
      swing *= Math.exp(-0.5 * dt); bell.set(0, AT.x + bx, by, AT.z + bz, 0, { roll: Math.sin(t * 4.2) * swing * 0.55 + Math.sin(t * 0.7) * 0.03, rate: 0, amp: 0 }); bell.flush(1);
      // the turtle, his garden, his donut and the glow about him
      const [x, y, z] = T.p, sn = Math.sin(T.yaw), cs = Math.cos(T.yaw);
      shellHerd.set(0, AT.x + x, y, AT.z + z, T.yaw, { rate: 1.15, amp: 1 }); shellHerd.flush(1);
      turtleTalk.p[0] = AT.x + x; turtleTalk.p[1] = y + SHELL.ry - 0.4; turtleTalk.p[2] = AT.z + z;
      back.p[0] = AT.x + x - sn * 1.6; back.p[1] = y + SHELL.ry + 1.3; back.p[2] = AT.z + z - cs * 1.6;
      sc.sprites.move(back.halo, back.p[0], back.p[1], back.p[2]); sc.moveLight(glim, x + sn * 2, y + 6, z + cs * 2);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
    });
    shelter(k, 110, -30, 1);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
defineChaos({
  id: 'otterriot', title: 'Otter riot', sub: 'Playtime. Yours, apparently', secs: 22, where: ['kelp'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p, N = 12; e.o ||= Array.from({ length: N }, (_, i) => ({ a: i / N * TAU * 2.3, w: (i % 2 ? 1 : -1) * (1.5 + (i % 4) * 0.35), r: 3.6 + (i % 4) * 0.9, h: ((i * 7) % 5) * 0.55 - 1.1 }));
    const herd = troubleHerd(c, 'otters', otter, N), k = smoothstep(0, 2.5, e.t), gone = smoothstep(e.secs - 3, e.secs, e.t);
    e.next = (e.next ?? 2.5) - dt; if (e.next <= 0 && gone === 0) { e.next = 1.7 + c.rand(); e.who = Math.floor(c.rand() * N); e.dash = 0; e.hit = false; }
    if (e.dash !== undefined) e.dash += dt;
    e.o.forEach((q, i) => {
      q.a += q.w * dt; const charging = i === e.who && e.dash < 1.4, in_ = charging ? 1 - Math.sin(Math.PI * clamp(e.dash / 1.4, 0, 1)) : 1;
      const R = lerp(24, q.r * in_, k) + gone * 36, x = p[0] + Math.cos(q.a) * R, z = p[2] + Math.sin(q.a) * R, y = p[1] + 0.7 + q.h * in_ + Math.sin(e.t * 3 + i) * 0.5 * in_;
      const cam = c.game?.r?.camera?.position, lens = cam ? 0.3 + 0.7 * smoothstep(1.5, 5.5, Math.hypot(cam.x - x, cam.y - y, cam.z - z)) : 1;      // small when it would fill the screen
      herd.set(i, x, y, z, Math.atan2(-Math.sin(q.a) * q.w, Math.cos(q.a) * q.w), { scale: (0.9 + (i % 3) * 0.14) * lens, rate: 11, amp: 1.2, phase: i, roll: e.t * (i % 3 === 0 ? 7 : 0) + Math.sin(e.t * 4 + i) * 0.4, tint: [0x9a6a48, 0x7a5240, 0xb88860, 0x6a5a58][i % 4] });
      if (charging && !e.hit && Math.hypot(p[0] - x, p[1] + 0.8 - y, p[2] - z) < 1.3 && sk.foot?.swim) {
        e.hit = true; const dx = -Math.sin(q.a) * Math.sign(q.w), dz = Math.cos(q.a) * Math.sign(q.w); sk.v[0] += dx * 7; sk.v[2] += dz * 7; sk.v[1] += (c.rand() - 0.35) * 8; c.sound('boing', { speed: 9 + c.rand() * 10 }); c.shake(0.3);
        c.toast(['Tag. You are it.', 'Wheee!', 'Otterly rude.', 'Somebody has your hat.', 'Again! Again!'][Math.floor(c.rand() * 5)], 'wave');
      }
    });
    herd.flush(N);
  },
  end() {},
});
