// Cloud Nine: a skate park on a cloud, high over the sea. A rain slide off the thunderhead, bowls and a sky-high wall on the
// main cloud, a rainbow to grind, a loop, rails that go out over nothing and rising puffs that carry the fallen home.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person } from '../things.js';
import { keepGrip } from './grip.js';
import { spline, frames, resample, track, circle, traceField, smin } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, rng } from '../../core/math.js';

const D = 620, TOP = 664, SUNNY = 636, LOW = 600;
const CLOUD = 0xe9edf8, SHADE = 0xb9c4e4, STORM = 0x8a93b6, PINK = 0xff9ecb, BLUE = 0x6fc3ff, ICE = 0xbfe4ff, LILAC = 0xb9a2f0, GOLD = 0xffd23f, MINT = 0x9ff0d0, WHITE = 0xfbfbff;
const RAINBOW = [0xff5a6e, 0xff9a45, 0xffd23f, 0x7fd36b, 0x4fb8ff, 0xa877e8];
const FLAT = { c: CLOUD, mat: MAT.PLAIN, surf: SURF.CONCRETE };

/** A rounded outline through control points [[x, z]], resampled every step metres. */
const blob = (pts, step = 2.4) => spline(pts.map(([x, z]) => [x, 0, z]), step, true).map((p) => [p[0], p[2]]);
/** A wobbly round outline. */
const wobble = (cx, cz, r, k, phase) => Array.from({ length: 36 }, (_, i) => { const a = i / 36 * TAU, q = r * (1 + 0.07 * Math.sin(a * k + phase) + 0.04 * Math.sin(a * (k + 3) - phase)); return [cx + Math.cos(a) * q, cz + Math.sin(a) * q]; });

const MAIN = blob([[-9, -28], [9, -28], [27, -22], [43, -5], [50, 16], [48, 40], [40, 56], [32, 64], [18, 70], [0, 72], [-18, 70], [-34, 61], [-46, 44], [-51, 20], [-46, -5], [-31, -22]]);

/** A soft round lump of cloud, never solid. */
function puff(b, x, y, z, rx, ry = rx * 0.72, c = CLOUD, seg = 9, rings = 5) {
  const prof = [];
  for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + Math.PI * i / rings; prof.push([Math.max(0.001, Math.cos(a) * rx), Math.sin(a) * ry]); }
  b.at(x, y, z, (x * 7 + z * 13) % 360, () => b.revolve(prof, seg, { c, mat: MAT.LEAF, solid: false }, { side: 'out' }));
}
/** Lumps round the edge of a deck at height y: their tops just peep over it. */
function rim(b, outline, y, rand, { every = 7.4, r = 4.4, c = CLOUD, skip } = {}) {
  const n = outline.length; let cx = 0, cz = 0; for (const [x, z] of outline) { cx += x / n; cz += z / n; }
  let want = 0;
  for (let i = 0; i < n; i++) {
    const a = outline[i], q = outline[(i + 1) % n], L = Math.hypot(q[0] - a[0], q[1] - a[1]);
    while (want < L) {
      const t = want / L, x = a[0] + (q[0] - a[0]) * t, z = a[1] + (q[1] - a[1]) * t, d = Math.hypot(x - cx, z - cz) || 1, R = r * (0.75 + rand() * 0.6); want += every * (0.8 + rand() * 0.4);
      if (skip?.(x, z)) continue;
      puff(b, x + (x - cx) / d * R * 0.35, y - R * 0.66, z + (z - cz) / d * R * 0.35, R, R * 0.7, rand() < 0.3 ? SHADE : c);
    }
    want -= L;
  }
}
/** The deck of a cloud: a flat top (with holes for bowls) and a short soft edge. */
function deck(b, outline, holes, y, style = FLAT) {
  b.deck(outline, holes, y, style);
  b.prism(outline, y - 2.2, y - 0.02, { c: SHADE, mat: MAT.LEAF, solid: false }, { top: false });
}
/** Swirls of pale colour painted on a deck. */
function swirls(b, spots, y) {
  for (const [x, z, r, c] of spots) for (let k = 0; k < 3; k++) { const n = 22, a0 = k * 2.1, P = (i, w) => { const t = i / n, a = a0 + t * 2.4, q = r * (0.35 + t * 0.65) + w; return [x + Math.cos(a) * q, y + 0.012 + k * 0.002, z + Math.sin(a) * q]; };
    for (let i = 0; i < n; i++) { const w0 = 0.5 * Math.sin(Math.PI * i / n), w1 = 0.5 * Math.sin(Math.PI * (i + 1) / n); b.quad(P(i, -w0), P(i, w0), P(i + 1, w1), P(i + 1, -w1), { c, mat: MAT.PAINT, solid: false }); } }
}
/** Degrees of lean at each point of a path, so that somebody going `v` m/s sits in the bend instead of climbing out of it. */
function banking(P, v, most = 30) {
  const yaw = P.map((p, i) => { const a = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)]; return Math.atan2(q[0] - a[0], q[2] - a[2]); });
  const raw = P.map((p, i) => { const j = Math.max(0, i - 1), k = Math.min(P.length - 1, i + 1), ds = Math.hypot(P[k][0] - P[j][0], P[k][2] - P[j][2]) || 1, d = Math.atan2(Math.sin(yaw[k] - yaw[j]), Math.cos(yaw[k] - yaw[j])); return Math.atan(v * v * d / ds / 13) * 180 / Math.PI; });
  return raw.map((_, i) => { let sum = 0, n = 0; for (let j = -4; j <= 4; j++) { sum += raw[Math.max(0, Math.min(raw.length - 1, i + j))]; n++; } const ease = Math.min(1, i / 6, (raw.length - 1 - i) / 6); return Math.max(-most, Math.min(most, sum / n)) * ease; });
}
/** A slide with rain running down the middle of it. */
function slide(b, path, o) {
  const lean = o.lean ? banking(path, o.lean) : null, F = frames(path, { bank: lean ? (s, i) => lean[i] : 0 });
  b.channel(F, { coping: true, guide: 0.55, deck: 0.7, skirt: typeof o.h === 'function' ? (x) => o.h(x) + 0.7 : o.h + 0.7, style: { c: WHITE, mat: MAT.PAINT }, deckStyle: { c: ICE }, wallStyle: { c: ICE }, ...o });
  b.sweep(F, [[1.3, 0.012], [-1.3, 0.012]], { c: WHITE, mat: MAT.WATERFALL, solid: false });
  const a = o.w / 2 + o.R * 0.9 + 0.7;
  b.sweep(F, [[a, -0.7], [-a, -0.7]], { c: SHADE, mat: MAT.PLAIN, solid: false }, { flip: true });
  return F;
}
/** A lamp on a stick that you can ride straight through. */
function lantern(b, x, y, z, c) {
  b.cyl(x, y, z, 0.07, y + 3.1, 0.05, 5, { c: WHITE, mat: MAT.PAINT, solid: false }, { cap: false });
  b.at(x, y + 3.4, z, () => b.revolve([[0.001, -0.34], [0.28, -0.22], [0.38, 0], [0.28, 0.22], [0.001, 0.34]], 8, { c, mat: MAT.GLOW, solid: false }, { side: 'out' }));
  b.glow({ p: [x, y + 3.4, z], c, r: 1.6 });
}
/** Chevrons on the floor where the boost strips are. */
function arrows(b, x, y, z, yaw, c = GOLD) { b.at(x, y + 0.02, z, yaw, () => { for (const k of [-1.4, 0, 1.4]) b.poly([[-1.3, 0, k - 0.6], [0, 0, k + 0.4], [1.3, 0, k - 0.6], [1.3, 0, k - 0.1], [0, 0, k + 0.9], [-1.3, 0, k - 0.1]].reverse(), { c, mat: MAT.GLOW, aux: 90, solid: false }); }); }

// the way the rail and slide paths go
const DOWNPOUR = track(-96, TOP, 0).line(2).arc(-40, 8).lineToY(D + 6.65).arc(0, 28).line(3).pts.map(([z, y]) => [0, y, z]);
const CORK = spline([[89.6, SUNNY, -6], [90, 635, 8], [87, 632.8, 24], [79, 630, 38], [67, 626.6, 49], [53, 623, 55.5], [41, D + 0.4, 57], [34, D + 0.05, 57], [29, D + 0.05, 57]], 1.6);
const RAIN_RAIL = spline([[3, TOP + 0.55, -105], [8, TOP + 0.2, -105], [12.2, TOP + 0.03, -105], [18, 662.4, -104.3], [30, 658.5, -100], [55, 650.5, -89], [75, 643, -74], [85.5, 638.6, -60], [86, SUNNY + 0.9, -50], [86, SUNNY + 0.85, -46]], 1.6);
const VOID = spline([[14, D + 0.6, 50], [23.6, D + 0.08, 68], [34, 618.4, 87], [52, 616, 105], [38, 614.2, 131], [4, 614.5, 140], [-26, 616.5, 124], [-36, 618.8, 96], [-26.6, D + 0.08, 68], [-20.5, D + 0.6, 55]], 2);
const DRIP = spline([[-31, D + 0.6, 37], [-43, D + 0.06, 49], [-55, 613, 61], [-64, 606, 70], [-71, 601.6, 77], [-76, LOW + 0.6, 82]], 1.6);
const BOWL_A = [-28, 12], LOOP = { x: 86, z: -22, R: 4.5, drift: 3.6 };
// deep enough that somebody who steps off and forgets the parachute is still caught
const UPS = [{ x: -67, z: 36, y: 520, r: 15, h: 122, power: 15 }, { x: 8, z: 100, y: 515, r: 18, h: 128, power: 16 }, { x: 50, z: -80, y: 525, r: 16, h: 168, power: 17 }];

// ---------------------------------------------------------------------------------------------- the things that move
function sheep() {
  const s = new Shape({ gloss: 0.05, c: 0xffffff });
  for (const [x, y, z, r] of [[0, 0.62, 0, 0.37], [0.2, 0.66, 0.2, 0.25], [-0.2, 0.66, 0.18, 0.25], [0.18, 0.7, -0.22, 0.26], [-0.18, 0.68, -0.2, 0.25], [0, 0.84, -0.02, 0.27]]) s.at(x, y, z, () => s.ball(r, r * 0.92, r, 7, 4));
  s.with({ part: PART.HEAD, c: 0x4a4260 }, () => s.at(0, 0.76, 0.48, () => {
    s.ball(0.17, 0.19, 0.19, 8, 5);
    for (const x of [-0.19, 0.19]) s.at(x, 0.06, -0.04, { roll: x * 2 }, () => s.ball(0.11, 0.04, 0.06, 6, 3));
    s.with({ c: 0xffffff }, () => { for (const x of [-0.07, 0.07]) s.at(x, 0.05, 0.17, () => s.ball(0.045, 0.05, 0.03, 6, 3)); });
    s.with({ c: 0x1d1a22 }, () => { for (const x of [-0.07, 0.07]) s.at(x, 0.05, 0.2, () => s.ball(0.02, 0.025, 0.015, 5, 3)); });
  }));
  for (const [x, z, part] of [[-0.18, 0.18, PART.LEG_A], [0.18, 0.18, PART.LEG_B], [-0.18, -0.18, PART.LEG_B], [0.18, -0.18, PART.LEG_A]]) s.with({ part, c: 0x4a4260 }, () => s.box(x - 0.055, 0, z - 0.055, x + 0.055, 0.4, z + 0.055));
  return s;
}
function swift() {
  const s = new Shape({ slot: 1, gloss: 0.3 });
  s.body([[-0.34, 0.03, 0.02, 0.12], [-0.05, 0.11, -0.02, 0.2], [0.22, 0.07, 0.02, 0.17], [0.36, 0.02, 0.07, 0.11]], { r: 0.05 });
  for (const sg of [-1, 1]) s.with({ part: PART.WING }, () => s.leaf([[sg * 0.06, 0.1, 0.1], [sg * 0.72, 0.1, -0.16], [sg * 0.5, 0.1, -0.2], [sg * 0.06, 0.1, -0.1]]));
  s.leaf([[0, 0.08, -0.3], [-0.14, 0.08, -0.55], [0, 0.08, -0.42], [0.14, 0.08, -0.55]]);
  return s;
}
function mist() { const s = new Shape({ gloss: 0.1, c: 0xf2f6ff }); s.ball(0.7, 0.5, 0.7, 7, 4); return s; }
function drifter() { const s = new Shape({ gloss: 0.05, c: 0xeef1fb }); for (const [x, y, z, r] of [[0, 0, 0, 1], [0.95, -0.12, 0.2, 0.66], [-0.9, -0.14, -0.1, 0.7], [0.3, 0.45, -0.1, 0.62], [-0.45, 0.3, 0.25, 0.5]]) s.at(x, y, z, () => s.ball(r, r * 0.7, r * 0.85, 8, 5)); return s; }
function kite() {
  const s = new Shape({ slot: 1, gloss: 0.3 });
  s.leaf([[0, 1.1, 0], [-0.75, 0.25, 0.05], [0, -0.8, 0], [0.75, 0.25, 0.05]]);
  s.with({ slot: 0, c: 0xfbfbff }, () => { s.rod([0, -0.8, 0.02], [0, 1.1, 0.02], 0.025); s.rod([-0.75, 0.25, 0.07], [0.75, 0.25, 0.07], 0.025); });
  for (let i = 1; i <= 5; i++) s.with({ part: PART.TAIL, slot: i % 2, c: GOLD }, () => s.leaf([[-0.18, -0.8 - i * 0.42, 0], [0, -0.72 - i * 0.42, -0.1], [0.18, -0.8 - i * 0.42, 0], [0, -0.92 - i * 0.42, -0.1]]));
  return s;
}

export const CLOUDNINE = definePlace({
  id: 'cloudnine', name: 'Cloud Nine', sub: 'A skate park on a cloud. Watch the edges', tag: 'Head in the clouds', kind: 'sky',
  look: ['#f4f7ff', '#8fc8ff'], chaos: [], x: 900, z: -700, r: 200, floor: 540,
  spawns: [
    { id: 'cloudnine-deck', name: 'Cloud Nine', desc: 'Bowls, a rainbow and rails over nothing', p: [4, D, 46], yaw: 180 },
    { id: 'cloudnine-top', name: 'Thunderhead', desc: 'The long slide off the top of a storm cloud', p: [0, TOP, -110], yaw: 0 },
  ],
  build(b, k) {
    keepGrip(k);
    const rand = rng(99);
    // ---- the main cloud: two bowls, the roller under the slide, and the wall at the far end
    const bowlA = circle(10, 56, ...BOWL_A);
    const kidney = traceField((x, z) => smin(Math.hypot(x - 22, z - 16) - 8, Math.hypot(x - 29.5, z - 28.5) - 7.4, 4), [10, 4, 42, 40], 1.1);
    deck(b, MAIN, [bowlA, kidney], D);
    b.bowl({ outline: bowlA, R: 3, depth: 2.8, lipY: D, style: { c: ICE, mat: MAT.FROST }, floor: { c: 0xd8efff }, copingStyle: { c: PINK } });
    b.bowl({ outline: kidney, R: 2.6, depth: 2.2, lipY: D, style: { c: LILAC, mat: MAT.PAINT }, floor: { c: 0xd9ccf8 }, copingStyle: { c: GOLD } });
    swirls(b, [[-8, 40, 7, PINK], [14, 56, 6, BLUE], [-34, 40, 6, LILAC], [20, -8, 7, MINT], [-28, -10, 5, BLUE]], D);
    // the roller: ride it from either side, leave it from the top
    const bump = Array.from({ length: 17 }, (_, i) => [-9 + i * 0.75, D + 0.62 * (1 - Math.cos(i / 16 * TAU))]);
    b.profile(-4.5, 4.5, bump, { base: D, smooth: true, style: { c: PINK, mat: MAT.PAINT }, sideStyle: { c: LILAC, mat: MAT.PAINT } });
    b.gap({ name: 'Thunderclap', pts: 900, a: [-8, D - 0.5, -14, 8, D + 4, 2], b: [-16, D - 0.5, 34, 16, D + 8, 66] });
    b.at(0, D, 62, 0, () => b.quarter({ w: 30, R: 6, h: 6, deck: 1.4, style: { c: PINK, mat: MAT.PAINT }, sideStyle: { c: LILAC, mat: MAT.PAINT } }));
    b.at(-12.5, D, 24, 0, () => b.ledge({ w: 0.9, h: 0.45, len: 10, style: { c: LILAC, mat: MAT.PAINT } }));
    b.at(9, D, 24, 0, () => b.ledge({ w: 0.9, h: 0.45, len: 10, style: { c: MINT, mat: MAT.PAINT } }));
    b.rail([[-19, D + 0.6, 38], [-19, D + 0.6, 52]], { c: GOLD, ground: D });
    b.at(-38, D, 34, -70, () => b.bank({ w: 7, len: 3, h: 1.3, deck: 0.6, style: { c: ICE, mat: MAT.PAINT }, grind: true }));
    b.at(40, D, 44, 50, () => b.quarter({ w: 9, R: 2.6, h: 2.8, deck: 0.8, style: { c: ICE, mat: MAT.PAINT } }));
    b.at(-31.5, D, 52, 270, () => b.quarter({ w: 15, R: 3.2, h: 3.5, deck: 0.9, style: { c: MINT, mat: MAT.PAINT } }));
    // puff springs
    const spring = (x, y, z, power) => { b.cyl(x, y - 0.3, z, 2, y + 0.18, 2, 16, { c: WHITE, mat: MAT.PAINT }); b.cyl(x, y + 0.18, z, 1.5, y + 0.3, 1.2, 16, { c: PINK, mat: MAT.PAINT }); k.bounce({ p: [x, y + 0.3, z], r: 1.9, power }); };
    spring(-37, D, -4, 20); spring(38, D, 2, 17);
    // ---- the thunderhead and the Downpour
    const top = circle(12, 44, 0, -108);
    deck(b, top, [], TOP, { c: 0xc6cdec, mat: MAT.PLAIN, surf: SURF.CONCRETE });
    rim(b, top, TOP, rand, { every: 6, r: 3.4, c: STORM, skip: (x, z) => z > -101 && Math.abs(x) < 8 || x > 6 && z > -108 });
    for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.4, q = 7 + rand() * 5, y = 627 + t * 30; puff(b, Math.cos(a) * q, y, -114 + Math.sin(a) * q * 0.75, 6.5 + rand() * 3, 5 + rand() * 2, i % 3 ? STORM : SHADE); }
    for (const [x, y, z, yaw] of [[-13.5, 648, -106, -90], [12, 640, -120, 140], [-6, 652, -121, 190]]) b.at(x, y, z, yaw, () => { const bolt = [[0, 6], [-1.6, 1.5], [-0.2, 2], [-1.4, -4], [1.2, 0.8], [-0.1, 0.5], [1.3, 6]]; b.leaf(bolt.map(([u, v]) => [u, v, 0]), { c: GOLD, mat: MAT.GLOW }); b.glow({ p: [0, 1, 0.5], c: GOLD, r: 4 }); });
    b.at(-6.5, TOP, -115, 30, () => b.ledge({ w: 0.8, h: 0.4, len: 7, style: { c: LILAC, mat: MAT.PAINT } }));
    for (const [x, z] of [[-9, -100], [9.5, -115], [-9, -115]]) lantern(b, x, TOP, z, GOLD);
    slide(b, resample(DOWNPOUR, 1.6), { w: 6, R: 3, h: 1.5 });
    for (let i = 0; i < 8; i++) { const z = -86 + i * 7, under = DOWNPOUR.reduce((m, q) => Math.abs(q[2] - z - 4) < Math.abs(m[2] - z - 4) ? q : m)[1];      // (measured a few metres further down, where the lump is highest against the slope)
      puff(b, (i % 2 ? 3 : -3) * (0.4 + rand()), under - 7.2, z, 5 + rand() * 1.5, 3.2); }
    // back up again: the lift by the foot of the slide
    b.lift({ p: [-16, D, -19], r: 1.8, to: [-3, TOP, -111], yaw: 0, label: 'Thunderhead' });
    // ---- the rainbow, from the top of the storm down to Sunny Cloud
    const RF = frames(RAIN_RAIL);
    for (let i = 0; i < 6; i++) { const off = (i - 2.5) * 0.24, pts = RF.filter((_, j) => j % 2 === 0 || j === RF.length - 1).map((f) => [f.p[0] + f.l[0] * off, f.p[1] - 0.14 - Math.abs(off) * 0.22, f.p[2] + f.l[2] * off]); b.tube(pts, 0.12, { c: RAINBOW[i], mat: MAT.PAINT, solid: false, detail: false }, { seg: 4, caps: false }); }
    b.edge(RAIN_RAIL, { kind: 'rail' });
    // ---- Sunny Cloud: a shove, a loop and the corkscrew home
    const sunny = wobble(86, -28, 27, 5, 1);
    deck(b, sunny, [], SUNNY, { c: 0xf6ecf2, mat: MAT.PLAIN, surf: SURF.CONCRETE });
    rim(b, sunny, SUNNY, rand, { skip: (x, z) => z > -8 && x > 78 && x < 100 });
    arrows(b, 86, SUNNY, -35, 0); k.boost({ p: [86, SUNNY, -35], r: 2.4, yaw: 0, speed: 24 });
    b.at(LOOP.x, SUNNY, LOOP.z, 0, () => b.loop({ R: LOOP.R, w: 3.4, drift: LOOP.drift, style: { c: GOLD, mat: MAT.PAINT }, shellStyle: { c: PINK, mat: MAT.PAINT } }));
    b.at(69, SUNNY, -34, 0, () => b.ledge({ w: 0.9, h: 0.45, len: 12, style: { c: BLUE, mat: MAT.PAINT } }));
    b.at(103, SUNNY, -24, 90, () => b.quarter({ w: 16, R: 3, h: 3.2, deck: 0.8, style: { c: ICE, mat: MAT.PAINT } }));
    spring(72, SUNNY, -14, 18);
    for (const [x, z] of [[68, -46], [106, -10], [70, -6]]) lantern(b, x, SUNNY, z, PINK);
    // (its walls melt away at the bottom, so that there is no end of a pipe standing on the deck)
    const run = frames(CORK).at(-1).s;
    slide(b, CORK, { w: 5.4, R: 2.8, h: (x) => 1.7 - 1.58 * Math.max(0, Math.min(1, (x - (run - 14)) / 9)), lean: 14 });
    for (let i = 4; i < CORK.length; i += 9) puff(b, CORK[i][0], CORK[i][1] - 6, CORK[i][2], 5.6, 3.4);
    // ---- the Void Loop: out over nothing and back again
    arrows(b, 11.6, D, 45.4, 27); k.boost({ p: [11.6, D, 45.4], r: 2.2, yaw: 27, speed: 26 });
    b.rail(VOID, { c: GOLD, posts: 0, r: 0.06 });
    for (let i = 12; i < VOID.length - 8; i += 11) puff(b, VOID[i][0], VOID[i][1] - 2.6, VOID[i][2], 2.4, 1.6, i % 2 ? CLOUD : SHADE);
    b.gap({ name: 'Void Loop', pts: 1500, a: [6, D - 1, 40, 30, D + 4, 70], b: [-40, D - 1, 40, -14, D + 5, 64] });
    // ---- the drip rail down to Lower Fluff: a bowl, a funbox and a wall
    const low = wobble(-84, 84, 25, 4, 2.6), bowlB = circle(7.5, 44, -92, 74);
    deck(b, low, [bowlB], LOW, { c: 0xe4f2fb, mat: MAT.PLAIN, surf: SURF.CONCRETE });
    b.bowl({ outline: bowlB, R: 2.4, depth: 2.1, lipY: LOW, style: { c: MINT, mat: MAT.PAINT }, floor: { c: 0xd2fbea }, copingStyle: { c: BLUE } });
    rim(b, low, LOW, rand);
    b.rail(DRIP, { c: BLUE, posts: 0, r: 0.06 });
    b.at(-95.5, LOW, 96, -45, () => b.quarter({ w: 18, R: 4.5, h: 4.6, deck: 1, style: { c: LILAC, mat: MAT.PAINT } }));
    b.at(-84, LOW, 96, 90, () => b.funbox({ w: 4, h: 0.8, up: 2.6, top: 2.6, down: 2.6, style: { c: PINK, mat: MAT.PAINT }, rail: false, ledge: true }));
    arrows(b, -72, LOW, 101, 270, MINT); b.lift({ p: [-69, LOW, 97], r: 1.8, to: [-32, D, 30], yaw: 90, label: 'Cloud Nine' });
    for (const [x, z] of [[-66, 90], [-86, 63], [-104, 84]]) lantern(b, x, LOW, z, MINT);
    // ---- the cloud itself: lumps round the edge and a great soft belly
    rim(b, MAIN, D, rand, { skip: (x, z) => Math.abs(x) < 12 && z < -24 || x > 30 && z > 50 && z < 66 });
    for (const [x, z, r] of [[-22, 4, 22], [20, 8, 24], [-18, 42, 22], [22, 40, 20], [0, 22, 27], [0, -8, 17]]) puff(b, x, D - r * 0.42 - 1.6, z, r, r * 0.42, SHADE, 14, 7);
    for (const [x, z, r] of [[86, -28, 20]]) puff(b, x, SUNNY - r * 0.42 - 1.6, z, r, r * 0.42, SHADE, 14, 7);
    puff(b, -84, LOW - 10.5, 84, 19, 8.4, SHADE, 14, 7);
    for (const [x, z] of [[-44, 12], [45, 26], [-30, 58], [30, 58], [-36, -18], [34, -14]]) lantern(b, x, D, z, x < 0 ? BLUE : PINK);
    // ---- somebody to talk to, golden doughnuts and the rising puffs
    const nimbus = new Herd(person({ pants: 0x6f7fc0, hat: 0xfbfbff, hair: 0xf4f4ff, apron: 0xbfe4ff }), 1, { name: 'nimbus', hip: 0.82 });
    k.add(nimbus.mesh); k.onDispose(() => nimbus.dispose());
    const N = [12, D, 44];
    k.talk({ p: N, name: 'Nimbus', lines: ['Welcome to Cloud Nine. The edges are soft. The sea is not.', 'Slipped off? Pull your chute and find a rising puff. It will carry you home.', 'The lift by the foot of the slide takes you up the thunderhead.', 'The wall at the far end will send you very high indeed.', 'Grind the Void Loop to the far side. Something golden is waiting out there.'] });
    k.secret('bowl', [BOWL_A[0], D - 1.8, BOWL_A[1]]);
    k.secret('loop', [LOOP.x + LOOP.drift / 2, SUNNY + LOOP.R * 2 - 0.7, LOOP.z]);
    k.secret('void', [VOID[0][0] - 10, 615.5, 139.8]);
    for (const U of UPS) k.updraft({ p: [U.x, U.y, U.z], r: U.r, h: U.h, power: U.power });

    const flock = new Herd(sheep(), 18, { name: 'cloudsheep', hip: 0.4, neck: 0.4 }), birds = new Herd(swift(), 22, { name: 'swifts', wing: 0.1, double: true }),
      steam = new Herd(mist(), 48, { name: 'risers' }), far = new Herd(drifter(), 9, { name: 'drifters' }), kites = new Herd(kite(), 5, { name: 'kites', tail: -0.1, double: true });
    for (const h of [flock, birds, steam, far, kites]) { k.add(h.mesh); k.onDispose(() => h.dispose()); }
    const FIELDS = [[-5, 12, D, 4], [-31, 46, D, 6], [26, 52, D, 5], [-33, -13, D, 5], [22, -10, D, 6], [100, -38, SUNNY, 6], [-78, 70, LOW, 5], [-6, 34, D, 5]];
    const SHEEP = Array.from({ length: 18 }, (_, i) => { const F = FIELDS[i % FIELDS.length]; return { cx: F[0] + (rand() - 0.5) * 4, cz: F[1] + (rand() - 0.5) * 4, y: F[2], R: 1 + rand() * (F[3] - 1), w: (rand() < 0.5 ? 1 : -1) * (0.16 + rand() * 0.2), a: rand() * TAU, s: 0.85 + rand() * 0.4, x: 0, z: 0, hop: 0, squash: 0, cool: 0 }; });
    const strings = [[-49, D, 28], [46, D, 34], [-8, D + 6, 71], [108, SUNNY, -30], [-102, LOW, 86]];
    const KITES = strings.map(([x, y, z], i) => { const d = Math.hypot(x, z - 20) || 1; return { x: x + x / d * 9, y: y + 9 + (i % 3) * 2, z: z + (z - 20) / d * 9, a: [x, y, z], c: RAINBOW[i] }; });
    for (const q of KITES) b.tube([q.a, [(q.a[0] + q.x) / 2, (q.a[1] + q.y) / 2 - 2.4, (q.a[2] + q.z) / 2], [q.x, q.y - 2.6, q.z]], 0.018, { c: WHITE, mat: MAT.PAINT, solid: false, detail: true }, { seg: 3, caps: false });
    let clock = 0;
    k.onLife((dt, t, c) => {
      clock = t;
      nimbus.set(0, k.x + N[0], N[1], k.z + N[2], Math.atan2(c.p[0] - k.x - N[0], c.p[2] - k.z - N[2]), { rate: 1.4, amp: 0.3, tint: 0x9fc4ff }); nimbus.flush(1);
      let n = 0;
      for (const q of SHEEP) {
        const a = q.a + t * q.w; q.x = q.cx + Math.cos(a) * q.R; q.z = q.cz + Math.sin(a) * q.R; q.squash = Math.max(0, q.squash - dt * 2.4); q.cool -= dt;
        q.hop = Math.abs(Math.sin(t * 2.6 + q.a * 3)) * 0.34;
        flock.set(n++, k.x + q.x, q.y + q.hop - q.squash * 0.2, k.z + q.z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: q.s * (1 - q.squash * 0.18), rate: 8, phase: q.a, amp: 0.8 });
      }
      flock.flush(n);
      for (n = 0; n < 22; n++) { const s = n < 12, a = t * (0.34 + (n % 4) * 0.05) * (n % 2 ? 1 : -1) + n * 1.7, R = s ? 20 + (n % 5) * 4 : 46 + (n % 6) * 8, cx = s ? 0 : 6, cz = s ? -108 : 24, y = (s ? 668 : 629) + (n % 5) * 2.6 + Math.sin(t * 1.3 + n) * 1.6, w = n % 2 ? 1 : -1; birds.set(n, k.x + cx + Math.cos(a) * R, y, k.z + cz + Math.sin(a) * R, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), { rate: 11 + (n % 3), phase: n, amp: 1, roll: -w * 0.25, scale: 1.1, tint: n % 3 ? 0x3d5fa8 : 0x2b2840 }); }
      birds.flush(n);
      n = 0;
      for (const U of UPS) for (let i = 0; i < 16; i++) { const f = (t * (U.power / U.h) * 1.1 + i / 16) % 1, a = i * 2.4 + t * 0.7, q = U.r * (0.25 + 0.6 * ((i * 7) % 16) / 16); steam.set(n++, k.x + U.x + Math.cos(a) * q, U.y + f * U.h, k.z + U.z + Math.sin(a) * q, a, { scale: Math.sin(Math.PI * f) * (1.1 + (i % 3) * 0.5) + 0.05 }); }
      steam.flush(n);
      for (n = 0; n < 9; n++) { const a = n * 0.7 + t * 0.012 * (n % 2 ? 1 : -1), R = 150 + (n % 3) * 26; far.set(n, k.x + Math.cos(a) * R, 566 + ((n * 37) % 90), k.z + Math.sin(a) * R, a, { scale: 9 + (n % 4) * 3 }); }
      far.flush(n);
      for (n = 0; n < KITES.length; n++) { const q = KITES[n]; kites.set(n, k.x + q.x + Math.sin(t * 0.9 + n * 2) * 1.2, q.y + Math.sin(t * 1.4 + n) * 0.8, k.z + q.z + Math.cos(t * 0.7 + n) * 1.2, Math.atan2(-q.x, 20 - q.z), { rate: 7, phase: n, amp: 1, roll: Math.sin(t * 1.1 + n) * 0.25, pitch: 0.3, scale: 1.5, tint: q.c }); }
      kites.flush(n);
    });
    // bumping into a cloud sheep sends you gently up
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; if (p[1] < LOW - 4 || sk.mode === 'bail' || sk.mode === 'air' || sk.foot?.horse) return;
      for (const q of SHEEP) {
        if (q.cool > 0 || Math.abs(p[1] - q.y) > 0.9 || Math.hypot(p[0] - k.x - q.x, p[2] - k.z - q.z) > 0.95 * q.s) continue;
        q.cool = 1.2; q.squash = 1; if (sk.foot) { sk.v[1] = 8; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = p[1]; } else { sk._launch(false); sk.v[1] = 8; }
        c.sound?.('boing', { speed: 16 }); c.kick?.(0.15);
        if (clock > (q.said || 0)) { q.said = clock + 30; c.toast?.('Baa', 'talk'); }
        break;
      }
    });
  },
  far(b) {
    for (const [x, y, z, r, h] of [[0, 610, 22, 56, 12], [-30, 608, 0, 30, 12], [26, 608, 44, 32, 12], [0, 640, -112, 15, 24], [0, 662, -108, 14, 9], [86, 629, -28, 30, 9], [-84, 593, 84, 28, 9], [-30, 612, 50, 24, 8], [32, 612, -6, 26, 9]]) puff(b, x, y, z, r, h, y > 635 ? STORM : CLOUD, 9, 4);
    const RF = frames(RAIN_RAIL.filter((_, i) => i % 6 === 0));
    for (let i = 0; i < 6; i += 1) b.tube(RF.map((f) => [f.p[0], f.p[1] + (2.5 - i) * 2, f.p[2]]), 1.1, { c: RAINBOW[i], mat: MAT.GLOW, aux: 30, solid: false, detail: false }, { seg: 3, caps: false });
  },
});
