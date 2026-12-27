// The Drifts: rocks that forgot to fall. Seven islets in a ring, long rails swooping from each one down to the next,
// water going over the edges into nothing, rope bridges, a village of bird people's huts and whales swimming by overhead.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person, stall } from '../things.js';
import { keepGrip } from './grip.js';
import { rock, pine, shrub } from '../../world/parks/hills/bits.js';
import { tree } from '../../world/props.js';
import { traceField } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, rng, clamp } from '../../core/math.js';

const GRASS = { c: 0x84c15c, mat: MAT.GRASS, surf: SURF.GRASS }, STONE = { c: 0xdccdb0, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, TIMBER = { c: 0xa9764a, mat: MAT.WOOD, surf: SURF.WOOD };
const SAND = { c: 0xecd9a6, mat: MAT.SAND, surf: SURF.SAND };
const STRATA = [0x647f3f, 0xa8815c, 0x8c6a50, 0x9e7b60, 0x77594a, 0x604a44], WHITE = 0xfbf7ee, GOLD = 0xffd23f;
const RAILS = [0xff5a6e, 0xff9a45, 0xffd23f, 0x7fd36b, 0x4fb8ff, 0xa877e8];

// the islets, in the order the rails run
const ISLES = [
  { id: 'crown', x: 0, y: 540, z: -150, r: 22 },
  { id: 'mesa', x: 115, y: 527, z: -95, r: 20 },
  { id: 'bowl', x: 140, y: 515, z: 40, r: 23 },
  { id: 'village', x: 50, y: 503, z: 135, r: 31 },
  { id: 'pines', x: -95, y: 492, z: 110, r: 21 },
  { id: 'ring', x: -140, y: 482, z: -15, r: 20 },
  { id: 'chimney', x: -75, y: 472, z: -95, r: 26 },
];
for (let i = 0; i < ISLES.length; i++) { const A = ISLES[i], B = ISLES[Math.min(i + 1, ISLES.length - 1)], P = ISLES[Math.max(0, i - 1)], from = i < ISLES.length - 1 ? A : P, to = i < ISLES.length - 1 ? B : A, d = Math.hypot(to.x - from.x, to.z - from.z); A.ux = (to.x - from.x) / d; A.uz = (to.z - from.z) / d; A.yaw = Math.atan2(A.ux, A.uz) * 180 / Math.PI; }
const [CROWN, MESA, BOWL, VILLAGE, PINES, RING, CHIMNEY] = ISLES;
/** A spot on an islet: X metres to the side of its lane, Z metres along it, y above its top. */
const spot = (I, X, Z, y = 0) => [I.x + I.uz * X + I.ux * Z, I.y + y, I.z - I.ux * X + I.uz * Z];
const NOOK = { id: 'nook', x: 61, y: 505, z: 190, r: 9, ux: 0, uz: 1, yaw: 0 }, PERCH = { id: 'perch', x: 161, y: 529, z: -108, r: 8, ux: 0, uz: 1, yaw: 0 };

/** A smooth path through waypoints { x, y, z, dx, dz, s }: each is passed heading (dx, dz) and climbing s metres a metre. */
function way(list, step = 1.6) {
  const out = [];
  for (let i = 0; i < list.length - 1; i++) {
    const A = list[i], B = list[i + 1], L = Math.hypot(B.x - A.x, B.z - A.z), k = L * 0.4, n = Math.max(3, Math.ceil(L / step));
    const p0 = [A.x, A.y, A.z], p1 = [A.x + A.dx * k, A.y + A.s * k, A.z + A.dz * k], p2 = [B.x - B.dx * k, B.y - B.s * k, B.z - B.dz * k], p3 = [B.x, B.y, B.z];
    for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([0, 1, 2].map((q) => u * u * u * p0[q] + 3 * u * u * t * p1[q] + 3 * u * t * t * p2[q] + t * t * t * p3[q])); }
  }
  return out;
}
/** The rail from islet i to the next: it leaves along one lane and comes down onto the other, already lined up with the one after. */
function leg(i) {
  const A = ISLES[i], B = ISLES[i + 1], W = (I, Z, y, s) => { const [x, , z] = spot(I, 0, Z); return { x, y, z, dx: I.ux, dz: I.uz, s }; };
  const D = W(A, A.r + 12, A.y - 0.9, -0.13), Q = W(B, -(B.r + 14), B.y + 3.2, -0.12), list = [W(A, 3, A.y + 0.62, -0.02), W(A, A.r + 0.3, A.y + 0.06, -0.05), D];
  if (i === 2 || i === 4) { const dx = Q.x - D.x, dz = Q.z - D.z, d = Math.hypot(dx, dz), hx = D.dx + Q.dx, hz = D.dz + Q.dz, h = Math.hypot(hx, hz); list.push({ x: D.x + dx / 2 + (D.dx - Q.dx) * d * 0.12, y: B.y - 7, z: D.z + dz / 2 + (D.dz - Q.dz) * d * 0.12, dx: hx / h, dz: hz / h, s: 0 }); }      // two of them swoop under and climb back
  list.push(Q, W(B, -13, B.y + 0.75, -0.04));
  return way(list);
}
const LEGS = [0, 1, 2, 3, 4, 5].map(leg);

// ---------------------------------------------------------------------------------------------- the rock and what grows on it
/** A floating lump of land with a grass top, a paved lane along +Z, and strata hanging underneath. Call inside b.at(). */
function land(b, rand, r, { lane = true, holes = [], rings = [], plaza = 0.32, deep = 1.15, paving = STONE, still = [] } = {}) {
  const n = Math.max(24, Math.round(r * 1.4)), ph = rand() * TAU;
  // the rim is ragged, but true to r along the lane and wherever something (still: degrees from +Z) is built out from it
  const ragged = (a) => still.reduce((m, q) => Math.min(m, clamp((Math.abs(Math.atan2(Math.sin(a - q * Math.PI / 180), Math.cos(a - q * Math.PI / 180))) - 0.5) / 0.3, 0, 1)), lane ? clamp((Math.abs(Math.sin(a)) - 0.2) / 0.25, 0, 1) : 1);
  const R = (a) => r * (1 + ragged(a) * (0.07 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 5 - 2 * ph)));
  const outline = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.sin(a) * R(a), Math.cos(a) * R(a)]; });
  const paved = lane || rings.length ? traceField((x, z) => Math.min(lane ? Math.max(Math.abs(x) - 2.8, Math.abs(z) - (r - 1.6)) : 1e3, Math.hypot(x, z) - r * plaza, ...rings.map(([cx, cz, q]) => Math.hypot(x - cx, z - cz) - q)), [-r, -r, r, r], 1.2) : null;
  b.deck(outline, paved ? [paved] : [], 0, GRASS);
  if (paved) b.deck(paved, holes, 0, paving);
  const J = STRATA.length, depth = r * deep, lump = Array.from({ length: J + 1 }, () => Array.from({ length: n }, () => rand() - 0.5));
  const P = (i, j) => { const a = i / n * TAU, v = j / J, q = lump[j][i % n], s = j === 0 ? 1 : j === J ? 0.04 : Math.pow(1 - v, 0.72) * (1 + q * (ragged(a) < 0.5 && j < 3 ? 0.06 : 0.3)); return [Math.sin(a) * R(a) * s, -depth * Math.pow(v, 1.1) + (j && j < J ? q * depth * 0.08 : 0), Math.cos(a) * R(a) * s]; };
  for (let j = 0; j < J; j++) for (let i = 0; i < n; i++) b.poly([P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], { c: STRATA[j], mat: MAT.PLAIN, surf: SURF.NORIDE });
  // spikes of rock and dangling roots underneath
  for (let k = 0; k < 5; k++) { const a = rand() * TAU, q = rand() * r * 0.5, h = depth * (0.3 + rand() * 0.35); b.cyl(Math.sin(a) * q, -depth * 0.55 - h, Math.cos(a) * q, 0.06, -depth * 0.35, r * (0.09 + rand() * 0.08), 5, { c: STRATA[3 + (k % 3)], mat: MAT.PLAIN, solid: false }, { cap: false, smooth: false }); }
  for (let k = 0; k < Math.round(r / 3); k++) { const a = rand() * TAU, q = R(a) * 0.97, x = Math.sin(a) * q, z = Math.cos(a) * q, l = 3 + rand() * 7; b.tube([[x, -0.2, z], [x * 1.02 + rand() - 0.5, -l * 0.5, z * 1.02 + rand() - 0.5], [x * 0.98, -l, z * 0.98]], 0.07, { c: 0x5f8a3c, mat: MAT.LEAF, solid: false }, { seg: 3, caps: false }); }
}
/** Bits of green and stone, kept off the lane. */
function scrub(b, rand, r, { n = 14, pines = 0, trees = 0, keep = () => true } = {}) {
  const put = (min, fn) => { for (let k = 0; k < 20; k++) { const a = rand() * TAU, q = r * (0.45 + rand() * 0.43), x = Math.sin(a) * q, z = Math.cos(a) * q; if (Math.abs(x) > min && keep(x, z)) { b.at(x, 0, z, rand() * 360, fn); return; } } };
  for (let i = 0; i < n; i++) put(4.6, () => (i % 3 ? shrub(b, { r: 0.6 + rand() * 0.8, h: 0.6, seed: i + 3, c: i % 2 ? 0x6f9a48 : 0x8cb45a }) : rock(b, { r: 0.5 + rand() * 0.9, seed: i + 9, c: 0xb4a08a, solid: false })));
  for (let i = 0; i < pines; i++) put(7, () => pine(b, { h: 5 + rand() * 4, seed: i + 1 }));
  for (let i = 0; i < trees; i++) put(7.5, () => tree(b, { h: 4.6 + rand() * 1.6, r: 1.7, seed: i + 5, c: i % 2 ? 0xf0a8c0 : 0x79b356 }));
}
/** Water from a spring, over the edge and away into the air. Call inside land's b.at(): it goes over at angle a (degrees from +Z). */
function falls(b, r, a, { w = 3.4, drop = 46, out = 7, inset = 7 } = {}) {
  b.at(0, 0, 0, a, () => {
    const sheet = { c: 0xcfeeff, mat: MAT.WATERFALL, solid: false }, both = (A, B, C, D, uv) => { b.quad(A, B, C, D, sheet, { uv }); b.quad(D, C, B, A, sheet, { uv: [...uv].reverse() }); };
    b.at(0, 0, r - inset, () => b.revolve([[0.001, 0.05], [1.7, 0.05]], 14, { c: 0x9fd8ff, mat: MAT.WATERFALL, solid: false }, { side: 'in' }));
    b.quad([-w * 0.3, 0.035, r - inset], [w * 0.3, 0.035, r - inset], [w / 2, 0.035, r + 0.1], [-w / 2, 0.035, r + 0.1], sheet, { uv: [[0, 0], [w * 0.6, 0], [w, inset], [0, inset]] });
    for (let k = -1; k <= 1; k += 2) b.at(k * 2, 0, r - inset - 0.4, k * 40, () => rock(b, { r: 0.8, seed: 7 + k, c: 0xa49684, solid: false }));
    const N = 10, P = (j, s) => { const t = j / N, q = w / 2 * (1 + t * 0.9); return [s * q, 0.035 - drop * t * t, r + 0.1 + out * t]; };
    for (let j = 0; j < N; j++) { const d0 = drop * (j / N) ** 2, d1 = drop * ((j + 1) / N) ** 2; both(P(j, -1), P(j, 1), P(j + 1, 1), P(j + 1, -1), [[0, d0], [w, d0], [w, d1], [0, d1]]); }
    for (let k = 0; k < 4; k++) b.at((k - 1.5) * 1.6, -drop - k % 2 * 2, r + out + (k % 2), () => b.revolve([[0.001, -1.2], [1.8, -0.5], [2.2, 0.3], [1.3, 1.1], [0.001, 1.4]], 7, { c: 0xf4f8ff, mat: MAT.LEAF, solid: false }, { side: 'out' }));
  });
}
/** A rope bridge of planks between two spots, hanging a little. */
function bridge(b, a, c, { w = 2.2, sag = 1.3 } = {}) {
  const L = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.ceil(L / 1.1), dx = (c[0] - a[0]) / L, dz = (c[2] - a[2]) / L, sx = -dz * w / 2, sz = dx * w / 2;
  const at = (t, s, up = 0) => [a[0] + (c[0] - a[0]) * t + sx * s, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t) + up, a[2] + (c[2] - a[2]) * t + sz * s];
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, P = [at(t0, -1), at(t0, 1), at(t1, 1), at(t1, -1)];
    b.quad(...P, { ...TIMBER, c: i % 2 ? 0xa9764a : 0x98683f }); b.quad(P[3], P[2], P[1], P[0], { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { ao: 0.6 }); }
  for (const s of [-1.08, 1.08]) { b.tube(Array.from({ length: 13 }, (_, i) => at(i / 12, s, 1.05)), 0.05, { c: 0xd8c49a, mat: MAT.PLAIN, solid: false }, { seg: 3, caps: false }); for (let i = 0; i <= n; i += 3) b.tube([at(i / n, s, -0.1), at(i / n, s, 1.05)], 0.04, { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { seg: 3, caps: false }); }
  for (const [p, t] of [[a, 0], [c, 1]]) for (const s of [-1.25, 1.25]) b.cyl(at(t, s)[0], p[1] - 0.2, at(t, s)[2], 0.14, p[1] + 1.7, 0.1, 6, { c: 0x6e4a2e, mat: MAT.WOOD });
}
function hut(b, roof, seed) {
  b.box(-2.1, 0, -1.7, 2.1, 2.5, 1.7, { c: seed % 2 ? 0xf3e6cc : 0xead7c0, mat: MAT.PLAIN });
  b.at(0, 2.5, 0, 45, () => b.cyl(0, 0, 0, 3.5, 2.1, 0.06, 4, { c: roof, mat: MAT.PAINT }, { cap: false, base: true, smooth: false }));
  b.box(-0.5, 0, 1.7, 0.5, 1.8, 1.76, { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { faces: 'xXZY' });
  for (const x of [-1.35, 1.35]) b.box(x - 0.4, 1.0, 1.7, x + 0.4, 1.75, 1.74, { c: 0xffd98a, mat: MAT.GLOW, aux: 30, solid: false }, { faces: 'xXZYy' });
  b.glow({ p: [0, 1.5, 2.4], c: 0xffc987, r: 0.9, pool: 7 });
}
function lantern(b, x, y, z, c = GOLD) {
  b.cyl(x, y, z, 0.07, y + 2.7, 0.05, 5, { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { cap: false });
  b.at(x, y + 2.95, z, () => b.revolve([[0.001, -0.3], [0.25, -0.2], [0.33, 0], [0.25, 0.2], [0.001, 0.3]], 7, { c, mat: MAT.GLOW, solid: false }, { side: 'out' }));
  b.glow({ p: [x, y + 2.95, z], c, r: 1.3 });
}

// ---------------------------------------------------------------------------------------------- the things that move
function whale() {
  const s = new Shape({ gloss: 0.35, part: PART.SWIM });
  s.with({ slot: 1 }, () => s.body([[-6.4, 0.24, 0.75, 1.3, 0.18], [-4.6, 0.75, 0.2, 1.9, 0.6], [-2.2, 1.65, -0.55, 2.75, 1.3], [0.8, 2.25, -0.9, 3.15, 1.8], [3.6, 2.2, -0.85, 3.0, 1.75], [5.6, 1.85, -0.5, 2.5, 1.4], [6.9, 0.95, 0.05, 1.7, 0.7]], { r: 1.25, k: 3 }));
  s.with({ c: 0xf0f5fb }, () => s.body([[-3.4, 1.15, -0.68, 0.2], [0.8, 2.2, -1.02, 0.45], [3.6, 2.16, -0.97, 0.55], [5.8, 1.75, -0.62, 0.6], [6.95, 0.8, 0.0, 0.7]], { r: 0.7, k: 3 }));
  for (const sg of [-1, 1]) {
    s.with({ c: 0xfbfbfb }, () => s.at(sg * 2.12, 1.05, 4.5, () => s.ball(0.26, 0.34, 0.34, 8, 5)));
    s.with({ c: 0x1d1a22 }, () => s.at(sg * 2.34, 1.07, 4.6, () => s.ball(0.09, 0.19, 0.19, 6, 4)));
    s.with({ part: PART.FLAP_FIN, slot: 1 }, () => s.leaf([[sg * 1.95, 0.1, 2.6], [sg * 3.6, -0.3, 1.6], [sg * 4.9, -0.7, -0.4], [sg * 4.0, -0.55, -0.4], [sg * 1.9, 0.0, 0.8]]));
  }
  s.with({ slot: 1 }, () => s.leaf([[0, 1.02, -6.0], [-1.4, 1.05, -7.2], [-2.9, 1.1, -8.6], [-1.0, 1.05, -8.0], [0, 1.02, -7.7], [1.0, 1.05, -8.0], [2.9, 1.1, -8.6], [1.4, 1.05, -7.2]]));
  // a small garden growing on its back
  s.with({ c: 0x79b356 }, () => s.at(0, 3.08, 0.6, () => s.ball(0.9, 0.3, 1.4, 8, 4)));
  s.with({ c: 0x6e4a2e }, () => s.rod([0.1, 3.1, 0.5], [0.2, 4.1, 0.4], 0.09));
  s.with({ c: 0xf0a8c0 }, () => s.at(0.2, 4.4, 0.4, () => s.ball(0.65, 0.5, 0.65, 8, 4)));
  return s;
}
function bird() {
  const s = new Shape({ slot: 1, gloss: 0.25 });
  s.body([[-0.3, 0.04, 0.1, 0.18], [-0.05, 0.13, 0.04, 0.3], [0.2, 0.1, 0.1, 0.3], [0.3, 0.04, 0.18, 0.26]], { r: 0.08 });
  s.with({ part: PART.HEAD }, () => s.at(0, 0.34, 0.28, () => { s.ball(0.11, 0.11, 0.11, 7, 4); s.with({ slot: 0, c: 0xf0a030 }, () => s.at(0, -0.01, 0.13, () => s.ball(0.035, 0.03, 0.08, 5, 3))); s.with({ slot: 0, c: 0x1d1a22 }, () => { for (const x of [-0.09, 0.09]) s.at(x, 0.03, 0.05, () => s.ball(0.025, 0.025, 0.025, 5, 3)); }); }));
  for (const sg of [-1, 1]) s.with({ part: PART.WING }, () => s.leaf([[sg * 0.08, 0.2, 0.14], [sg * 0.75, 0.2, -0.05], [sg * 0.55, 0.2, -0.2], [sg * 0.08, 0.2, -0.12]]));
  s.with({ part: PART.TAIL }, () => s.leaf([[0, 0.16, -0.28], [-0.14, 0.18, -0.6], [0.14, 0.18, -0.6]]));
  s.with({ slot: 0, c: 0xf0a030 }, () => { for (const x of [-0.06, 0.06]) s.box(x - 0.015, -0.04, 0, x + 0.015, 0.1, 0.03); });
  return s;
}
function seed() { const s = new Shape({ gloss: 0, c: 0xfff6d8, lamp: 6 }); s.ball(0.09, 0.09, 0.09, 6, 4); s.with({ lamp: 0, c: 0xffffff }, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.rod([0, 0, 0], [Math.cos(a) * 0.3, 0.22, Math.sin(a) * 0.3], 0.008); } }); return s; }

const WHALES = [
  { R: 222, y: 512, w: 0.034, a: 0.4, s: 1.25, c: 0x6f8fd0 },
  { R: 196, y: 556, w: -0.042, a: 2.6, s: 1.0, c: 0x9a86d6 },
  { R: 92, y: 424, w: 0.075, a: 4.0, s: 1.1, c: 0x5fb3c4 },
  { R: 118, y: 566, w: -0.06, a: 5.2, s: 0.6, c: 0xd890b0 },      // the calf
];
const UPS = [{ I: CHIMNEY, X: -40, Z: 0, y: 390, h: 172, r: 15, power: 17 }, { x: 62, z: -58, y: 390, h: 168, r: 15, power: 17 }, { x: -6, z: 176, y: 390, h: 148, r: 16, power: 16 }, { x: -168, z: 60, y: 390, h: 136, r: 15, power: 16 }, { x: 180, z: -20, y: 390, h: 158, r: 14, power: 16 }]
  .map((u) => u.I ? { ...u, x: spot(u.I, u.X, u.Z)[0], z: spot(u.I, u.X, u.Z)[2] } : u);
const PERCHES = [[-13, -6], [-11, -9], [-9, -12.5], [13.5, -2], [15, 4]];
const spawnAt = (I, Z) => { const [x, y, z] = spot(I, 0, Z); return { p: [x, y, z], yaw: I.yaw }; };

export const DRIFTSKY = definePlace({
  id: 'driftsky', name: 'The Drifts', sub: 'Floating rocks, long rails and whales overhead', tag: 'Rocks that forgot to fall', kind: 'sky',
  look: ['#a8d870', '#8a6a50'], chaos: [], labelDx: 900, x: -1000, z: 900, r: 260, floor: 370,
  spawns: [
    { id: 'drifts-crown', name: 'Crown Rock', desc: 'Where the long rails start', ...spawnAt(CROWN, -15) },
    { id: 'drifts-village', name: 'Drift Village', desc: 'Huts, a bird keeper and a rope bridge', ...spawnAt(VILLAGE, -18) },
  ],
  build(b, k) {
    keepGrip(k);
    const rand = rng(1204), at = (I, fn) => b.at(I.x, I.y, I.z, I.yaw, fn), crown = spawnAt(CROWN, -15);
    // ---- the crown: where it all starts
    at(CROWN, () => {
      land(b, rand, CROWN.r, { still: [-115] }); scrub(b, rand, CROWN.r, { n: 12, trees: 2, keep: (x, z) => !(x > 5 && z < 2) });
      b.at(-13, 0, -2, () => { rock(b, { r: 3.4, seed: 4, c: 0xb8a48c }); rock(b, { r: 2, seed: 9, c: 0xa8947c }); b.cyl(0, 2.4, 0, 0.09, 8, 0.07, 6, { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { cap: false }); b.leaf([[0.08, 8, 0], [2.8, 7.3, 0], [0.08, 6.5, 0]], { c: 0xff5a6e, mat: MAT.PAINT }); });
      b.at(8, 0, -11, 0, () => b.ledge({ w: 0.8, h: 0.45, len: 9, style: STONE }));
      for (const [x, z] of [[-6, -18], [6, -18], [4.6, 12], [-4.6, 12]]) lantern(b, x, 0, z);
      b.at(11, 0, 6, 90, () => b.quarter({ w: 9, R: 2.4, h: 1.7, deck: 0.8, style: { c: 0xe0a070, mat: MAT.PAINT } }));
      falls(b, CROWN.r, -115, { drop: 40 });
    });
    // ---- the mesa, with its little perch across a bridge
    at(MESA, () => {
      land(b, rand, MESA.r); scrub(b, rand, MESA.r, { n: 12, pines: 2 });
      b.at(-7, 0, -5, 0, () => b.ledge({ w: 0.8, h: 0.42, len: 11, style: STONE }));
      b.rail([[7.5, 0.55, -9], [7.5, 0.55, 5]], { c: 0xff9a45, ground: 0 });
      for (const [x, z] of [[-4.6, -14], [4.6, 14]]) lantern(b, x, 0, z, 0xff9a45);
    });
    at(PERCH, () => { land(b, rand, PERCH.r, { lane: false, plaza: 0.45 }); scrub(b, rand, PERCH.r, { n: 6, pines: 1 }); });
    const bend = (A, B, ra, rb) => { const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); bridge(b, [A.x + dx / d * ra, A.y + 0.04, A.z + dz / d * ra], [B.x - dx / d * rb, B.y + 0.04, B.z - dz / d * rb]); };
    bend(MESA, PERCH, MESA.r - 2.4, PERCH.r - 2.2);
    // ---- the stone bowl, with a grotto behind its waterfall
    const bowl = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU; return [-11 + Math.sin(a) * 6.8, 3 + Math.cos(a) * 6.8]; });
    at(BOWL, () => {
      land(b, rand, BOWL.r, { holes: [bowl], rings: [[-11, 3, 8.6]], still: [62, 95] }); scrub(b, rand, BOWL.r, { n: 10, pines: 2, keep: (x, z) => !(x < -1 && z > -8 && z < 15) && !(x > 8 && z > -6) });
      b.bowl({ outline: bowl, R: 2.6, depth: 2.2, lipY: 0, style: { c: 0xc9b69a, mat: MAT.CONCRETE }, floor: { c: 0xbda98c }, copingStyle: { c: 0xffd23f } });
      falls(b, BOWL.r, 90, { drop: 46, out: 11 });
      // the grotto: a shelf under the lip, and a plank down to it
      const r = BOWL.r;
      b.box(r - 6, -6.3, -3.6, r + 4.2, -5.6, 3.4, { c: 0x9a8570, mat: MAT.PLAIN, surf: SURF.ROCK });
      const ramp = [[r - 6.8, 0.03, 14.8], [r - 3.8, 0.03, 14.2], [r + 3.6, -5.58, 3.2], [r + 1.2, -5.58, 3.2]];
      b.quad(...ramp, TIMBER); b.quad(ramp[3], ramp[2], ramp[1], ramp[0], { c: 0x6e4a2e, mat: MAT.WOOD, solid: false });
      lantern(b, r - 3, -5.6, -2.6, 0x9fe8ff);
      for (const [x, z] of [[-4.6, -15], [4.6, 15]]) lantern(b, x, 0, z, 0xffd23f);
    });
    // ---- the village
    at(VILLAGE, () => {
      land(b, rand, VILLAGE.r, { plaza: 0.3, rings: [[13, 12, 6]], still: [-40] });
      scrub(b, rand, VILLAGE.r, { n: 16, trees: 4, keep: (x, z) => !(Math.abs(x) > 6 && Math.abs(z) < 16) && !(x > 4 && z > 4) });
      const huts = [[-15, -12, 70, 0xe8453c], [-20, 2, 95, 0x3f8fd0], [-15, 15, 120, 0xf2a93c], [18, -13, -60, 0x7a5fb0]];
      huts.forEach(([x, z, yaw, c], i) => b.at(x, 0, z, yaw, () => hut(b, c, i)));
      b.at(9.5, 0, -19, -35, () => stall(b, { a: 0x3f8fd0 }));
      b.at(-9, 0, 2, 270, () => b.quarter({ w: 11, R: 2.6, h: 2.1, deck: 0.9, style: { c: 0x7fc0d8, mat: MAT.PAINT } }));
      b.at(8, 0, -4, 0, () => b.funbox({ w: 3, h: 0.7, up: 2.4, top: 2.6, down: 2.4, style: { c: 0xf0b070, mat: MAT.PAINT }, ledge: true }));
      // the pond, with a kerb worth grinding
      b.at(13, 0, 12, () => { b.cyl(0, 0, 0, 4.2, 0.42, 4.2, 20, { c: 0xc9b69a, mat: MAT.CONCRETE }, { cap: false, grind: true }); b.revolve([[0.001, 0.3], [4.18, 0.3]], 20, { c: 0x9fd8ff, mat: MAT.WATERFALL, solid: false }, { side: 'in' }); b.cyl(0, 0.3, 0, 0.4, 1.7, 0.2, 8, { c: 0xc9b69a, mat: MAT.CONCRETE }); });
      for (const [x, z] of PERCHES) b.cyl(x, 0, z, 0.08, 1.5, 0.06, 6, TIMBER);
      for (const [x, z] of [[-4.8, -24], [4.8, -24], [-4.8, 24], [4.8, 24], [-12, 6], [12, 2]]) lantern(b, x, 0, z, 0xffd23f);
      falls(b, VILLAGE.r, -40, { drop: 50, inset: 9 });
    });
    at(NOOK, () => {
      land(b, rand, NOOK.r, { lane: false, plaza: 0.42 }); scrub(b, rand, NOOK.r, { n: 7, trees: 1, keep: (x, z) => z > -2 });
      // a wishing well
      b.cyl(0, 0, 2, 1.2, 0.8, 1.2, 12, { c: 0xb8a48c, mat: MAT.BRICK }, { cap: false, grind: true }); b.revolve([[0.001, 0.55], [1.18, 0.55]], 12, { c: 0x2b4a66, mat: MAT.PLAIN, solid: false }, { side: 'in' });
      for (const x of [-1.15, 1.15]) b.cyl(x, 0, 2, 0.1, 2.4, 0.1, 6, TIMBER);
      b.at(0, 2.4, 2, 45, () => b.cyl(0, 0, 0, 1.9, 1.1, 0.05, 4, { c: 0xe8453c, mat: MAT.PAINT }, { cap: false, smooth: false }));
    });
    bend(VILLAGE, NOOK, VILLAGE.r - 4.2, NOOK.r - 2.2);
    // ---- the pines
    at(PINES, () => {
      land(b, rand, PINES.r); scrub(b, rand, PINES.r, { n: 8, pines: 9, keep: (x, z) => !(x > 3 && z > -9 && z < 7) });
      b.at(8, 0, -8, 0, () => b.kicker({ w: 3, h: 0.9, angle: 26, style: TIMBER }));
      b.at(8, 0, 2, 0, () => b.ledge({ w: 0.7, h: 0.42, len: 5, style: TIMBER }));
      for (const [x, z] of [[-4.6, -15], [4.6, 15]]) lantern(b, x, 0, z, 0x9fe8a0);
    });
    // ---- the old ring
    at(RING, () => {
      land(b, rand, RING.r, { plaza: 0.45 }); scrub(b, rand, RING.r, { n: 12, pines: 1, keep: (x, z) => z < 6 || Math.abs(x) > 9 });
      const stone = { c: 0xcbbda4, mat: MAT.CONCRETE };
      for (let i = 0; i < 20; i++) { const a = -1.05 + i / 20 * (Math.PI + 2.1), c = -1.05 + (i + 1) / 20 * (Math.PI + 2.1), P = (q, rr, z) => [Math.cos(q) * rr, 4.4 + Math.sin(q) * rr, z];
        const z0 = 12 - 0.6, z1 = 12 + 0.6, i0 = 5.6, o0 = 7;
        b.quad(P(a, i0, z1), P(a, o0, z1), P(c, o0, z1), P(c, i0, z1), stone); b.quad(P(c, i0, z0), P(c, o0, z0), P(a, o0, z0), P(a, i0, z0), stone);
        b.quad(P(a, o0, z1), P(a, o0, z0), P(c, o0, z0), P(c, o0, z1), stone); b.quad(P(c, i0, z1), P(c, i0, z0), P(a, i0, z0), P(a, i0, z1), stone); }
      for (const q of [0.5, 1.57, 2.64]) b.at(Math.cos(q) * 7.05, 4.4 + Math.sin(q) * 7.05, 12, () => { b.revolve([[0.001, -0.3], [0.3, 0], [0.001, 0.3]], 6, { c: 0x8fe8ff, mat: MAT.GLOW, solid: false }, { side: 'out' }); b.glow({ p: [0, 0, 0], c: 0x8fe8ff, r: 1.8 }); });
      b.at(-9, 0, -2, () => { b.cyl(0, 0, 0, 2.6, 0.5, 2.6, 16, stone, { grind: true }); b.cyl(0, 0.5, 0, 0.9, 2.6, 0.5, 6, stone, { smooth: false }); });
      b.at(8, 0, -6, 90, () => b.quarter({ w: 9, R: 2.4, h: 1.8, deck: 0.8, style: { c: 0xb0a0d8, mat: MAT.PAINT } }));
    });
    // ---- the chimney: the end of the line, with a wall to stop on and a lift home
    at(CHIMNEY, () => {
      land(b, rand, CHIMNEY.r, { plaza: 0.4, paving: SAND });      // soft sand: the end of the line ought to be kind
      scrub(b, rand, CHIMNEY.r, { n: 14, pines: 3, trees: 2, keep: (x, z) => !(x < -5 && z < 2 && z > -18) });
      b.at(0, 0, CHIMNEY.r - 10.4, 0, () => b.quarter({ w: 10, R: 8, h: 8.3, deck: 1.2, style: { c: 0xe0a070, mat: MAT.PAINT }, sideStyle: { c: 0x8a6a50 } }));
      for (const [x, z] of [[-6, 14], [6, 14], [-4.6, -20]]) lantern(b, x, 0, z, 0xa877e8);
      b.at(-13, 0, -11, 0, () => hut(b, 0x3fa070, 1));
    });
    // the lifts back to the top, standing to one side of the lane
    for (const [I, X, Z] of [[CHIMNEY, -11, -2], [VILLAGE, 16, -1], [PINES, -9, -6]]) b.lift({ p: spot(I, X, Z), r: 2.2, to: crown.p, yaw: crown.yaw, label: 'Crown Rock' });

    // ---- the long rails, each with a few drifting stones and lamps under it to show the way
    LEGS.forEach((pts, i) => {
      b.tube(pts.map((p) => [p[0], p[1] - 0.09, p[2]]), 0.09, { c: RAILS[i], mat: MAT.METAL, solid: false, detail: false }, { seg: 5, caps: true });
      b.edge(pts, { kind: 'rail' });
      for (let j = 16; j < pts.length - 14; j += 17) b.at(pts[j][0], pts[j][1] - 4.4, pts[j][2], j * 37, () => { rock(b, { r: 1.1, seed: j + i, c: 0x9a8570, solid: false }); b.cyl(0, 0.6, 0, 0.05, 3.2, 0.03, 4, { c: 0x6e4a2e, mat: MAT.WOOD, solid: false }, { cap: false }); b.at(0, 3.35, 0, () => b.revolve([[0.001, -0.2], [0.22, 0], [0.001, 0.2]], 6, { c: RAILS[i], mat: MAT.GLOW, solid: false }, { side: 'out' })); b.glow({ p: [0, 3.35, 0], c: RAILS[i], r: 1.1, pool: 0 }); });
    });

    // ---- the bird keeper, the doughnuts, the rising air
    const marlo = new Herd(person({ pants: 0x6e4a2e, hat: 0xe0a040, hair: 0x6a4a2a, apron: 0x7a5fb0 }), 1, { name: 'marlo', hip: 0.82 });
    k.add(marlo.mesh); k.onDispose(() => marlo.dispose());
    const M = spot(VILLAGE, -7.5, -15);
    k.talk({ p: M, name: 'Marlo', lines: ['Mind the edges. The rocks float. You do not.', 'Hop on a rail at Crown Rock and it is downhill the whole way round.', 'The blue lift stones will carry you back to the top.', 'My birds say something golden hides behind the water at the stone bowl.', 'Land on a whale and see what happens. They do not mind.'] });
    const mid = LEGS[3][Math.floor(LEGS[3].length * 0.52)];
    k.secret('rail', [mid[0], mid[1] + 1.0, mid[2]]);
    k.secret('well', spot(NOOK, 0, 2, 1.1));
    k.secret('falls', spot(BOWL, BOWL.r + 0.6, 0.4, -4.6));
    for (const U of UPS) k.updraft({ p: [U.x, U.y, U.z], r: U.r, h: U.h, power: U.power });

    const pod = new Herd(whale(), WHALES.length, { name: 'skywhales', tail: -2, wing: 4, double: true }), flock = new Herd(bird(), 34, { name: 'driftbirds', wing: 0.2, tail: -0.25, neck: 0.1, double: true }), seeds = new Herd(seed(), 70, { name: 'seeds' });
    for (const h of [pod, flock, seeds]) { k.add(h.mesh); k.onDispose(() => h.dispose()); }
    const perch = PERCHES.map(([x, z]) => spot(VILLAGE, x, z, 1.52)), pose = WHALES.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0 }));
    const swim = (t) => WHALES.forEach((W, i) => { const a = W.a + t * W.w, p = pose[i], s = Math.sign(W.w); p.x = Math.cos(a) * W.R; p.z = Math.sin(a) * W.R; p.y = W.y + Math.sin(t * 0.21 + i * 2) * 7; p.vx = -Math.sin(a) * s; p.vz = Math.cos(a) * s; p.yaw = Math.atan2(p.vx, p.vz); });
    let clock = 0, sung = 4; swim(0);
    k.onLife((dt, t, c) => {
      clock = t; swim(t);
      marlo.set(0, k.x + M[0], M[1], k.z + M[2], Math.atan2(c.p[0] - k.x - M[0], c.p[2] - k.z - M[2]), { rate: 1.3, amp: 0.3, tint: 0x3fa070 }); marlo.flush(1);
      WHALES.forEach((W, i) => { const p = pose[i]; pod.set(i, k.x + p.x, p.y, k.z + p.z, p.yaw, { scale: W.s, rate: 1.1 + (1 - W.s), phase: i, amp: 0.8, tint: W.c, pitch: Math.cos(t * 0.21 + i * 2) * 0.1 }); }); pod.flush(WHALES.length);
      let n = 0;
      for (const p of perch) flock.set(n, k.x + p[0], p[1], k.z + p[2], n * 1.7 + Math.sin(t * 0.4 + n) * 1.2, { rate: 3, phase: n, amp: Math.sin(t * 0.7 + n * 3) > 0.9 ? 0.8 : 0.06, tint: [0xff5a6e, 0x4fb8ff, 0xffd23f, 0x7fd36b, 0xf4f4f4][n++] });
      for (let i = 0; i < 29; i++) { const F = i < 9 ? { x: VILLAGE.x, z: VILLAGE.z, y: VILLAGE.y + 11, R: 14 + i * 2.4 } : i < 19 ? { x: CROWN.x, z: CROWN.z, y: CROWN.y + 8, R: 26 + (i - 9) * 1.8 } : { x: 10, z: 10, y: 496, R: 60 + (i - 19) * 4 }, w = (i % 2 ? 1 : -1) * (7 / F.R), a = i * 2.3 + t * w, s = Math.sign(w);
        flock.set(n++, k.x + F.x + Math.cos(a) * F.R, F.y + Math.sin(t * 0.9 + i) * 2.2 + (i % 3), k.z + F.z + Math.sin(a) * F.R, Math.atan2(-Math.sin(a) * s, Math.cos(a) * s), { rate: 9 + (i % 4), phase: i, roll: -s * 0.3, scale: 1.15, tint: [0xf4f4f4, 0xff9a45, 0x4fb8ff][i % 3] }); }
      flock.flush(n);
      n = 0;
      for (const U of UPS) for (let i = 0; i < 14; i++) { const f = (t * 7 / U.h + i / 14 + U.x * 0.01) % 1, a = i * 2.4 + t * 0.5, q = U.r * (0.2 + 0.7 * ((i * 5) % 14) / 14); seeds.set(n++, k.x + U.x + Math.cos(a) * q, U.y + 40 + f * (U.h - 40), k.z + U.z + Math.sin(a) * q, a, { scale: Math.min(1, f * 8, (1 - f) * 5) * 2.2 }); }
      seeds.flush(n);
    });
    // a whale's back is the best trampoline there is
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; sung -= dt;
      if (sung < 0) { sung = 14 + rand() * 12; const q = pose.reduce((m, w) => Math.hypot(w.x + k.x - p[0], w.y - p[1], w.z + k.z - p[2]) < Math.hypot(m.x + k.x - p[0], m.y - p[1], m.z + k.z - p[2]) ? w : m); if (Math.hypot(q.x + k.x - p[0], q.y - p[1], q.z + k.z - p[2]) < 120) c.sound?.('belugaSong'); }
      if (sk.mode === 'bail' || sk.v[1] > 1 || sk.foot?.horse) return;
      for (let i = 0; i < WHALES.length; i++) {
        const q = pose[i], s = WHALES[i].s, dx = p[0] - k.x - q.x, dz = p[2] - k.z - q.z, along = dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw), side = dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw), dy = p[1] - (q.y + 3.1 * s);
        if (Math.abs(along) > 5.6 * s + 0.6 || Math.abs(side) > 2.3 * s + 0.6 || dy > 0.5 || dy < -2.2 * s - 0.5) continue;
        if (sk.foot) { sk.v[1] = 21; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = p[1]; } else { if (sk.mode !== 'air') sk._launch(false); sk.v[1] = 21; sk.peak = p[1]; }
        c.sound?.('boing', { speed: 21 }); c.sound?.('belugaSong'); c.kick?.(0.35);
        if (clock > (q.said || 0)) { q.said = clock + 40; c.toast?.('Whale bounce!', 'wave'); }
        break;
      }
    });
  },
  far(b) {
    for (const I of [...ISLES, NOOK, PERCH]) {
      b.revolve([[0.5, I.y - I.r * 1.15], [I.r * 0.45, I.y - I.r * 0.75], [I.r * 0.85, I.y - I.r * 0.3], [I.r, I.y]].map(([r, y]) => [r, y]), 9, { c: STRATA[2], mat: MAT.PLAIN, solid: false }, { side: 'out' });
    }
    for (const I of [...ISLES, NOOK, PERCH]) b.at(I.x, I.y, I.z, () => b.deck(Array.from({ length: 9 }, (_, i) => [Math.sin(i / 9 * TAU) * I.r, Math.cos(i / 9 * TAU) * I.r]), [], 0, { c: GRASS.c, mat: MAT.GRASS, solid: false }));
    LEGS.forEach((pts, i) => b.tube(pts.filter((_, j) => j % 9 === 0 || j === pts.length - 1), 0.7, { c: RAILS[i], mat: MAT.PAINT, solid: false, detail: false }, { seg: 3, caps: false }));
    for (const [I, a, out, drop] of [[CROWN, -115, 7, 40], [BOWL, 90, 11, 46], [VILLAGE, -40, 7, 50]]) b.at(I.x, I.y, I.z, I.yaw + a, () => b.leaf([[-1.8, 0, I.r], [1.8, 0, I.r], [3.4, -drop, I.r + out], [-3.4, -drop, I.r + out]], { c: 0xcfeeff, mat: MAT.PLAIN }));
    for (const I of [VILLAGE, CHIMNEY]) b.at(I.x, I.y, I.z, I.yaw, () => { for (const [x, z] of [[-15, -12], [-20, 2]]) b.box(x - 2, 0, z - 2, x + 2, 4, z + 2, { c: I === VILLAGE ? 0xe8453c : 0x3fa070, mat: MAT.PLAIN, solid: false }); });
  },
});
