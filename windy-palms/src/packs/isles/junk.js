// Scrapheap Reach: a junkyard that turned itself into a skate park. Ride the big drain pipe off the container tower,
// leap a row of flattened cars and air off a wall of sheet metal. Then: a half pipe propped up on two school buses,
// bouncy tyres, a sorting line that shoves you into the crusher, a crane with a car on its magnet, gulls, and Rivet.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person } from '../things.js';
import { spline, frames, shade, mixCol } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { board } from '../../world/rail.js';
import { TAU, DEG, clamp, lerp, smoothstep, noise2, rng } from '../../core/math.js';

const GY = 1, G0 = GY + 0.02, TY = 37;                       // yard level, paint on it, and the top of the container tower
const TX = -92, TZ = -70;                                    // the tower
const CRX = 18, CRZ = -55, CRH = GY + 34;                    // the crane
const BX = 36, BZ = 42;                                      // the school bus half pipe
const RUST = 0x9a5530, DRUST = 0x6e3b28, TEAL = 0x2f7f79, YELLOW = 0xf2b21c, BLUE = 0x3d6fa8, RED = 0xb8433a, GREEN = 0x5f8a4a, CREAM = 0xe8dfc8, STEEL = 0x8b8f94, DARK = 0x2a2527, ORANGE = 0xe8701e;
const PAINTS = [RED, TEAL, YELLOW, BLUE, GREEN, CREAM, ORANGE, 0x8a5aa8];
const paint = (c) => ({ c, mat: MAT.PAINT, solid: false });
const metal = (c) => ({ c, mat: MAT.METAL, surf: SURF.METAL });
const iron = (c) => ({ c, mat: MAT.METAL, solid: false });

// ---------------------------------------------------------------- the drain pipe: a plan, then a height for every step of it
const CHUTE = (() => {
  const plan = spline([[-86.5, 0, -70], [-70, 0, -70], [-58, 0, -68], [-49, 0, -59], [-47, 0, -47], [-52, 0, -35], [-56, 0, -23], [-52, 0, -11], [-43, 0, -2], [-31, 0, 2], [-18, 0, 2]], 1.1);
  const SL = [[0, 0], [6, 0], [17, 34], [29, 34], [38, 10], [78, 10], [93, 30], [103, 30], [116, 0], [999, 0]];   // degrees of slope along it
  const slope = (h) => { let i = 1; while (SL[i][0] < h) i++; const [a, va] = SL[i - 1], [c, vc] = SL[i]; return lerp(va, vc, (h - a) / (c - a)); };
  let h = 0, sum = 0;
  const D = plan.map((p, i) => { if (i) { const d = Math.hypot(p[0] - plan[i - 1][0], p[2] - plan[i - 1][2]); sum += Math.tan(slope(h + d / 2) * DEG) * d; h += d; } return sum; });
  const pts = plan.map((p, i) => [p[0], TY + 0.012 - (TY + 0.012 - G0) * D[i] / sum, p[2]]);
  const head = (i) => { const a = plan[Math.max(0, i - 1)], c = plan[Math.min(plan.length - 1, i + 1)]; return Math.atan2(c[2] - a[2], c[0] - a[0]); };
  const raw = plan.map((p, i) => { if (!i || i === plan.length - 1) return 0; let d = head(i + 1) - head(i - 1); d = Math.atan2(Math.sin(d), Math.cos(d)); return -Math.atan(d / 2.2 * 270 / 13) / DEG; });
  const bank = raw.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - 5); j <= Math.min(raw.length - 1, i + 5); j++) { t += raw[j]; n++; } return clamp(t / n, -30, 30) * smoothstep(3, 14, i) * smoothstep(3, 12, raw.length - 1 - i); });
  return { pts, bank };
})();
const chuteFrames = () => frames(CHUTE.pts, { bank: (s, i) => CHUTE.bank[i] });

// ---------------------------------------------------------------- the ground: flat in the yard, lumpy with old scrap round it
const mound = (x, z) => { const r = Math.hypot(x, z); return smoothstep(112, 146, r) * Math.max(0, noise2(x / 24 + 3, z / 24 - 5) - 0.4) * 13; };

// ---------------------------------------------------------------- junk
/** An old car with no wheels, along z, its floor at y = 0. */
function car(b, c, { glass = 0x2b3a40, solid = true, dent = 0 } = {}) {
  const S = { c, mat: MAT.PAINT, solid };
  b.box(-0.95, 0.04, -2.05, 0.95, 0.68, 2.05, S);
  b.box(-0.84, 0.68, -0.95, 0.84, 1.3 - dent, 0.85, { ...S, c: shade(c, 0.88) });
  b.box(-0.855, 0.78, -0.82, 0.855, 1.18 - dent, 0.72, { c: glass, mat: MAT.PAINT, solid: false }, { faces: 'xX' });
  b.box(-0.72, 0.78, -0.965, 0.72, 1.18 - dent, 0.865, { c: glass, mat: MAT.PAINT, solid: false }, { faces: 'zZ' });
  for (const x of [-0.6, 0.6]) { b.box(x - 0.16, 0.34, 2.05, x + 0.16, 0.54, 2.08, paint(CREAM), { faces: 'Z' }); b.box(x - 0.16, 0.34, -2.08, x + 0.16, 0.54, -2.05, paint(RED), { faces: 'z' }); }
  for (const x of [-0.96, 0.96]) for (const z of [-1.35, 1.35]) b.box(x - 0.005, 0.04, z - 0.42, x + 0.005, 0.42, z + 0.42, paint(DARK), { faces: x < 0 ? 'x' : 'X' });
}
/** A shipping container along x, floor at y = 0. */
function container(b, c, len = 12.4, h = 2.54, w = 2.6) {
  b.box(-len / 2, 0, -w / 2, len / 2, h, w / 2, { c, mat: MAT.METAL, surf: SURF.METAL }, { faces: 'xXYzZy' });
  for (let x = -len / 2 + 0.5; x < len / 2 - 0.3; x += 0.95) for (const s of [-1, 1]) b.box(x, 0.18, s * w / 2 - 0.02, x + 0.36, h - 0.18, s * w / 2 + 0.05 * s + 0.02 * s, paint(shade(c, 0.82)), { faces: s < 0 ? 'z' : 'Z' });
  for (const s of [-1, 1]) b.box(s * len / 2 - 0.06, 0.1, -0.05, s * len / 2 + 0.06, h - 0.1, 0.05, paint(DARK));
}
/** One tyre lying flat, its middle at (x, y, z). */
function tyre(b, x, y, z, r = 0.55, c = 0x26232a) {
  b.tube(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [x + Math.cos(a) * r * 0.72, y, z + Math.sin(a) * r * 0.72]; }), r * 0.3, iron(c), { seg: 6, closed: true });
}
function barrel(b, x, y, z, c) {
  b.cyl(x, y - 0.05, z, 0.42, y + 0.95, 0.42, 10, { c, mat: MAT.METAL });
  for (const h of [0.25, 0.68]) b.cyl(x, y + h, z, 0.45, y + h + 0.07, 0.45, 10, iron(shade(c, 0.7)), { cap: false });
}
/** A heap of this and that. */
function heap(b, x, y, z, r, seed) {
  const R = rng(seed * 97 + 3);
  b.cyl(x, y - 1.2, z, r * 0.95, y + r * 0.34, r * 0.3, 8, { c: 0x6a5546, mat: MAT.ROCK }, { cap: true });
  for (let i = 0; i < 14; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y + Math.max(0, r * 0.34 * (1 - d / r)) + 0.1, c = [RUST, DRUST, TEAL, STEEL, CREAM, BLUE, YELLOW, RED][Math.floor(R() * 8)];
    b.at(px, py, pz, R() * 360, () => b.tilt((R() - 0.5) * 50, (R() - 0.5) * 50, () => {
      const k = i % 4;
      if (k === 0) b.box(-0.6 - R(), -0.2, -0.4, 0.6 + R(), 0.5 + R() * 0.6, 0.4, paint(c));
      else if (k === 1) b.cyl(0, -0.2, 0, 0.3 + R() * 0.3, 1 + R(), 0.3, 6, iron(c), { cap: true });
      else if (k === 2) tyre(b, 0, 0.2, 0, 0.5 + R() * 0.3);
      else b.tube([[-1.4, 0, 0], [0, 0.3 + R(), 0.2], [1.3, 0.1, -0.2]], 0.09, iron(c), { seg: 4 });
    }));
  }
}

// ---------------------------------------------------------------- creatures and moving things
function gull() {
  const s = new Shape({ gloss: 0.2, c: 0xf2f0ea });
  s.body([[-0.3, 0.05, -0.04, 0.05, 0.03], [-0.05, 0.11, -0.09, 0.09, 0.08], [0.22, 0.08, -0.06, 0.08, 0.05], [0.32, 0.05, -0.02, 0.08, 0.03]], { r: 0.05 });
  s.with({ c: 0xf0a030 }, () => s.rod([0, 0.03, 0.3], [0, 0.01, 0.44], 0.02));
  s.with({ c: DARK }, () => { for (const x of [-0.055, 0.055]) s.at(x, 0.07, 0.27, () => s.ball(0.015, 0.015, 0.015, 5, 3)); });
  for (const x of [-1, 1]) { s.with({ part: PART.WING, c: 0xaab4bd }, () => { s.leaf([[x * 0.08, 0.04, 0.16], [x * 0.55, 0.06, 0.08], [x * 0.5, 0.06, -0.12], [x * 0.08, 0.04, -0.12]]); }); s.with({ part: PART.WING, c: 0x3a3a44 }, () => s.leaf([[x * 0.55, 0.06, 0.08], [x * 0.85, 0.07, -0.12], [x * 0.5, 0.06, -0.12]])); }
  s.with({ c: 0xf0a030 }, () => { for (const x of [-0.04, 0.04]) s.rod([x, -0.07, 0], [x, -0.2, 0.02], 0.012); });
  return s;
}
/** Rivet, a friendly robot dog. */
function dog() {
  const s = new Shape({ gloss: 0.75, c: 0xc9ced4 });
  s.box(-0.24, 0.46, -0.46, 0.24, 0.84, 0.4);
  s.with({ c: ORANGE }, () => { s.box(-0.25, 0.62, -0.3, 0.25, 0.7, 0.24); s.box(-0.06, 0.84, -0.3, 0.06, 0.88, 0.2); });
  s.with({ part: PART.HEAD }, () => {
    s.box(-0.09, 0.72, 0.34, 0.09, 0.98, 0.5);
    s.box(-0.23, 0.88, 0.4, 0.23, 1.24, 0.76);
    s.box(-0.12, 0.9, 0.76, 0.12, 1.02, 0.96);
    s.with({ c: DARK }, () => { s.box(-0.06, 0.98, 0.94, 0.06, 1.06, 0.99); s.box(-0.19, 1.04, 0.755, 0.19, 1.18, 0.772); });
    s.with({ c: 0x6ff5e0, lamp: 6 }, () => { for (const x of [-0.1, 0.1]) s.box(x - 0.045, 1.07, 0.772, x + 0.045, 1.15, 0.79); });
    s.with({ c: ORANGE }, () => { for (const x of [-1, 1]) s.box(x * 0.23 - 0.05, 0.98, 0.42, x * 0.23 + 0.05, 1.3, 0.56); });
    s.with({ c: 0xe0505a }, () => s.box(-0.05, 0.87, 0.82, 0.05, 0.9, 1.01));
  });
  for (const [x, z, p] of [[-0.19, 0.3, PART.LEG_A], [0.19, 0.3, PART.LEG_B], [-0.19, -0.36, PART.LEG_B], [0.19, -0.36, PART.LEG_A]]) s.with({ part: p }, () => {
    s.box(x - 0.055, 0.06, z - 0.055, x + 0.055, 0.5, z + 0.055); s.with({ c: DARK }, () => s.box(x - 0.08, 0, z - 0.08, x + 0.08, 0.08, z + 0.13));
  });
  s.with({ part: PART.TAIL }, () => { s.rod([0, 0.8, -0.46], [0, 1.2, -0.72], 0.022); s.with({ c: 0xff5a4a, lamp: 6 }, () => s.at(0, 1.23, -0.74, () => s.ball(0.055, 0.055, 0.055, 6, 4))); });
  return s;
}
/** Bits going by on the sorting line. */
function junkbit() {
  const s = new Shape({ gloss: 0.35, c: 0xffffff });
  s.with({ slot: 1 }, () => { s.box(-0.34, 0, -0.24, 0.3, 0.42, 0.24); s.at(0.12, 0.42, 0.04, () => s.cyl(0, 0.34, 0.16, 0.16, 8)); });
  s.with({ c: STEEL }, () => { s.rod([-0.55, 0.05, -0.2], [0.5, 0.5, 0.3], 0.04); s.at(-0.24, 0.55, -0.05, () => s.ball(0.13, 0.13, 0.13, 7, 5)); });
  return s;
}
/** The crane's arm, turning on top of the mast, with a car hanging from the magnet. */
function jib() {
  const s = new Shape({ gloss: 0.3, c: YELLOW });
  const chord = (z) => [[-0.7, 0, z], [0.7, 0, z], [0, 1.5 - Math.max(0, z) / 34, z]];
  for (let z = -10; z < 30; z += 2.5) { const a = chord(z), c = chord(z + 2.5); for (let i = 0; i < 3; i++) { s.rod(a[i], c[i], 0.09); s.rod(a[i], c[(i + 1) % 3], 0.045); } s.rod(c[0], c[1], 0.045); }
  s.with({ c: DARK }, () => { s.box(-1.3, -1.1, -10.5, 1.3, 0, -7.2); });
  s.box(0.75, -1.9, -0.9, 2.5, -0.1, 1.2); s.with({ c: 0x8fd4e6 }, () => s.box(0.9, -1.2, 1.2, 2.35, -0.3, 1.23));
  s.rod([0, 0, 0], [0, 6, 0], 0.16); for (const z of [27, -8]) s.with({ c: DARK }, () => s.rod([0, 6, 0], [0, 1, z], 0.03));
  s.with({ c: DARK }, () => { s.rod([0, 0, 24], [0, -12, 24], 0.04); s.box(-0.3, -0.3, 23.7, 0.3, 0.1, 24.3); });
  s.with({ c: RED }, () => s.at(0, -12.9, 24, () => s.cyl(0, 0.9, 1.7, 1.2, 14)));
  s.with({ c: TEAL }, () => { s.box(-0.95, -14.3, 21.9, 0.95, -13.6, 26.1); s.box(-0.84, -13.6, 23, 0.84, -12.95, 24.8); });
  s.with({ c: DARK }, () => { s.box(-0.97, -13.5, 23.15, 0.97, -13.1, 24.6); for (const x of [-0.98, 0.98]) for (const z of [22.7, 25.3]) s.at(x, -14.25, z, { roll: Math.PI / 2 }, () => s.cyl(-0.14, 0.14, 0.42, 0.42, 9)); });
  return s;
}
/** The crusher's heavy end. */
function press() {
  const s = new Shape({ gloss: 0.25, c: STEEL });
  s.box(-1.9, 0, -2.2, 1.9, 1.3, 2.2);
  s.with({ c: YELLOW }, () => { for (let x = -1.8; x < 1.7; x += 0.9) s.box(x, 0.4, -2.23, x + 0.45, 0.9, 2.23); });
  s.with({ c: DARK }, () => { for (const x of [-1, 1]) s.rod([x, 1.3, 0], [x, 6, 0], 0.16); });
  return s;
}

export const SCRAPHEAP = definePlace({
  id: 'junk', name: 'Scrapheap Reach', sub: 'One dog, many gulls, no refunds', tag: 'Drain pipe and tyres', kind: 'island',
  look: ['#c96a2b', '#2f6f6a'], chaos: ['riot', 'ufo'],
  chart(g, S, disc) {
    disc(S.x, S.z + 10, 92, '#8d7460');
    g.strokeStyle = '#5a6a66'; g.lineWidth = 9; g.beginPath(); CHUTE.pts.forEach((p, i) => (i ? g.lineTo(S.x + p[0], S.z + p[2]) : g.moveTo(S.x + p[0], S.z + p[2]))); g.stroke();
    disc(S.x + TX, S.z + TZ, 11, '#b8433a');
    g.strokeStyle = '#f2b21c'; g.lineWidth = 4; g.beginPath(); g.moveTo(S.x + CRX, S.z + CRZ); g.lineTo(S.x + CRX + 28, S.z + CRZ + 12); g.stroke(); disc(S.x + CRX, S.z + CRZ, 5, '#f2b21c');
    for (const z of [30, 52]) { g.fillStyle = '#f2b21c'; g.fillRect(S.x + BX - 8, S.z + z - 1.5, 16, 3); }
    for (const [x, z] of [[-130, 40], [120, -90], [-40, 140], [90, 120], [130, 40], [-120, -130]]) disc(S.x + x, S.z + z, 13, '#9a5530');
  },
  spawns: [
    { id: 'junk-summit', name: 'Scrap Summit', desc: 'The big drain pipe, straight off the container tower', p: [-95, TY + 0.05, TZ], yaw: 90 },
    { id: 'junk-bus', name: 'Bus Stop', desc: 'Drop into the half pipe off the roof of the number 4', p: [BX, GY + 3.05, BZ + 8.6], yaw: 180 },
    { id: 'junk-gate', name: 'The Yard Gate', desc: 'Tyres, cars, the sorting line and the dog', p: [0, GY + 0.05, 96], yaw: 180 },
  ],
  land: () => ({
    height: (x, z) => GY + mound(x, z), blend: [8, 30],
    colour: (x, y, z, ny) => {
      const dirt = mixCol(0x6e625a, 0x5b504a, noise2(x / 17, z / 17)), rust = smoothstep(0.56, 0.8, noise2(x / 13 + 11, z / 13 - 2)), oil = smoothstep(0.66, 0.82, noise2(x / 9 - 8, z / 9 + 19));
      const yard = 1 - smoothstep(0, 18, Math.max(Math.abs(x - 6) - 58, Math.abs(z - 34) - 68, 0)), slab = mixCol(0x8d8a86, 0x7b7975, noise2(x / 11 - 4, z / 11 + 6));
      return mixCol(mixCol(mixCol(dirt, 0x7d5540, rust * 0.75), slab, yard * 0.9), 0x403a3c, oil * 0.6);
    },
    sand: 0x9a8a74, mat: MAT.ASPHALT, surf: SURF.CONCRETE,
  }),
  far(b) {
    for (let i = 0; i < 14; i++) b.box(TX - 7, GY + i * 2.54, TZ - 6, TX + 7, GY + (i + 1) * 2.54, TZ + 6, { c: PAINTS[i % 5], mat: MAT.PLAIN, solid: false }, { faces: 'xXzZ' });
    b.box(CRX - 1.2, GY, CRZ - 1.2, CRX + 1.2, CRH, CRZ + 1.2, { c: YELLOW, mat: MAT.PLAIN, solid: false });
    b.box(CRX - 0.6, CRH, CRZ - 9, CRX + 0.6, CRH + 1.4, CRZ + 30, { c: YELLOW, mat: MAT.PLAIN, solid: false });
    b.tube(CHUTE.pts.filter((_, i) => i % 6 === 0), 2.6, { c: 0x6f8580, mat: MAT.PLAIN, solid: false }, { seg: 5, caps: false });
  },
  build(b, k) {
    const g = k.ground;
    // ---------------------------------------------------------------- the container tower
    const lh = (TY - 0.4 - GY) / 14;
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
      const along = i % 2 === 0, c = PAINTS[(i * 3 + (s > 0 ? 1 : 0)) % PAINTS.length];
      b.at(TX + (along ? 0 : s * 4.6) + Math.sin(i * 7.1 + s) * 0.35, GY + i * lh, TZ + (along ? s * 4.6 : 0) + Math.cos(i * 5.3 + s) * 0.35, along ? 0 : 90, () => container(b, c, 12.4, lh));
    }
    const plate = { c: 0x8a6a52, mat: MAT.METAL, surf: SURF.METAL };
    b.box(TX - 8, TY - 0.4, TZ - 8, TX + 8, TY, TZ + 8, plate, { faces: 'xXYzZy', grind: 'xzZ' });
    for (let x = TX - 6; x <= TX + 6; x += 4) b.box(x - 0.04, TY, TZ - 8, x + 0.04, TY + 0.006, TZ + 8, paint(0x74584a), { faces: 'Y' });
    const post = (x, z) => b.cyl(x, TY, z, 0.08, TY + 0.95, 0.08, 6, iron(YELLOW), { cap: true });
    const fence = [[TX + 7.7, TZ - 4.6], [TX + 7.7, TZ - 7.7], [TX - 7.7, TZ - 7.7], [TX - 7.7, TZ + 7.7], [TX + 7.7, TZ + 7.7], [TX + 7.7, TZ + 4.6]];
    b.rail(fence.map(([x, z]) => [x, TY + 0.95, z]), { c: YELLOW, posts: 0 }); for (const [x, z] of fence) post(x, z);
    for (const [x, z] of [[TX - 7.7, TZ], [TX, TZ - 7.7], [TX, TZ + 7.7]]) post(x, z);
    b.at(TX - 7.5, TY + 2.2, TZ, 90, () => board(b, 'SCRAP', 0.13, RED));
    for (const z of [-2.3, 2.3]) b.cyl(TX - 7.55, TY, TZ + z, 0.09, TY + 2.3, 0.09, 6, iron(DARK), { cap: false });
    b.at(TX - 4.5, TY, TZ - 5.5, 25, () => car(b, TEAL, { dent: 0.2 }));
    barrel(b, TX - 6, TY, TZ + 5.8, RED); barrel(b, TX - 5, TY, TZ + 6.4, YELLOW);
    b.at(TX + 2, TY, TZ + 5.6, 90, () => b.ledge({ w: 0.6, h: 0.42, len: 4.5, style: { c: DRUST, mat: MAT.METAL }, trim: STEEL }));
    // ---------------------------------------------------------------- the drain pipe
    const F = chuteFrames(), end = F.at(-1).s;
    const wall = (s) => Math.max(0.02, 2.4 * smoothstep(3, 14, s) * (1 - smoothstep(end - 13, end - 1.5, s)));
    const inside = { c: 0x87a39c, mat: MAT.METAL, surf: SURF.METAL };
    b.channel(F, { w: 2.4, R: 3, h: wall, deck: 0.35, skirt: () => 0.36, style: inside, deckStyle: { c: ORANGE, mat: MAT.PAINT }, wallStyle: { c: DRUST, mat: MAT.METAL, surf: SURF.NORIDE }, guide: 1 });
    const side = (s, r) => { const H = wall(s), th = Math.acos(1 - Math.min(H, 3) / 3); return Array.from({ length: 9 }, (_, i) => { const a = th * i / 8; return [1.2 + r * Math.sin(a), 3 - r * Math.cos(a)]; }); };
    b.sweep(F, (s) => { const q = side(s, 3.32); return [...q.slice().reverse(), ...q.map((p) => [-p[0], p[1]])]; }, { c: RUST, mat: MAT.METAL, surf: SURF.NORIDE }, { flip: true });
    const at = (f, a, y) => [f.p[0] + f.l[0] * a + f.u[0] * y, f.p[1] + f.l[1] * a + f.u[1] * y, f.p[2] + f.l[2] * a + f.u[2] * y];
    for (let i = 8; i < F.length - 6; i += 8) {                 // the joints between lengths of pipe
      const f = F[i], q = side(f.s, 3.45), ring = [...q.slice().reverse(), ...q.map((p) => [-p[0], p[1]])];
      b.tube(ring.map(([a, y]) => at(f, a, y)), 0.17, iron(i % 16 ? DRUST : 0x5a4a48), { seg: 5, caps: false });
    }
    for (let i = 4; i + 1 < F.length - 4; i += 3) b.sweep(F.slice(i, i + 2), [[0.13, 0.016], [-0.13, 0.016]], paint(i % 6 === 1 ? YELLOW : DARK));
    for (let i = 12; i < F.length - 16; i += 11) {              // stilts
      const f = F[i]; if (f.p[1] - GY < 2.6) continue;
      for (const s of [-1, 1]) { const p = at(f, s * 2.3, -0.1); b.cyl(p[0], GY - 0.3, p[2], 0.26, p[1] - 0.2, 0.2, 6, { c: 0x6d6f73, mat: MAT.METAL }, { cap: false }); }
      const p = at(f, 2.3, -0.1), q = at(f, -2.3, -0.1);
      if (p[1] - GY > 5) { b.tube([[p[0], GY + 0.5, p[2]], [q[0], q[1] - 0.8, q[2]]], 0.08, iron(DARK), { seg: 4, caps: false }); b.tube([[q[0], GY + 0.5, q[2]], [p[0], p[1] - 0.8, p[2]]], 0.08, iron(DARK), { seg: 4, caps: false }); }
    }
    // ---------------------------------------------------------------- off the end: a kicker, a row of squashed cars, and a wall of tin
    b.at(-12, GY, 2, 90, () => b.kicker({ w: 5.4, h: 1.1, angle: 18, style: { c: ORANGE, mat: MAT.METAL, surf: SURF.METAL }, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    b.at(2, GY - 0.02, 3, 90, () => b.funbox({ w: 7, h: 0.82, up: 2.4, top: 8.6, down: 2.4, style: { c: 0x77706a, mat: MAT.METAL, surf: SURF.METAL } }));
    for (let i = 0; i < 4; i++) {
      const x = 5.3 + i * 2.15, c = [RED, BLUE, CREAM, GREEN][i];
      b.box(x - 0.9, GY + 0.79, 0.3, x + 0.9, GY + 0.815, 5.7, paint(c), { faces: 'xXYzZ' });
      b.box(x - 0.72, GY + 0.815, 2, x + 0.72, GY + 0.822, 4, paint(shade(c, 0.7)), { faces: 'Y' });
      for (const z of [1.7, 4.3]) b.box(x - 0.66, GY + 0.815, z - 0.22, x + 0.66, GY + 0.824, z + 0.22, paint(0x2b3a40), { faces: 'Y' });
      for (const z of [-0.55, 6.55]) tyre(b, x + 0.2, GY + 0.16, z, 0.55);
    }
    const scrapGap = { name: 'Scrap Gap', pts: 1100, a: [-16, 0, -4, -2, 6, 9], b: [10.5, 0, -9, 62, 9, 16] };
    b.gap(scrapGap);
    b.at(54, GY, 2, 90, () => b.quarter({ w: 27, R: 3.3, h: 3.3, deck: 2.2, style: { c: 0xa7adb2, mat: MAT.METAL, surf: SURF.METAL }, deckStyle: plate, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    for (let z = -11; z <= 15; z += 1.6) b.box(59.45, GY, z - 0.1, 59.6, GY + 4.4 + Math.sin(z * 2.3) * 0.3, z + 0.1, paint(Math.round(z) % 3 ? STEEL : RUST));
    // ---------------------------------------------------------------- the school bus half pipe
    b.at(BX, GY + 0.015, BZ, 0, () => b.half({ w: 16, R: 3.2, h: 3, flat: 8, deck: 2.2, style: { c: 0x8f8a82, mat: MAT.WOOD, surf: SURF.WOOD }, deckStyle: { c: 0x6d5a4c, mat: MAT.WOOD }, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    for (const [z, yaw] of [[BZ + 10.7, 0], [BZ - 10.7, 180]]) b.at(BX, GY, z, yaw, () => {
      const bus = { c: YELLOW, mat: MAT.PAINT };
      b.box(-8.1, 0, -1.3, 8.1, 3.0, 1.3, bus, { grind: 'Z' });
      b.box(8.1, 0, -1.15, 9.6, 1.45, 1.15, bus);
      for (let x = -7.4; x < 7; x += 1.55) b.box(x, 1.55, 1.3, x + 1.15, 2.5, 1.33, { c: 0x25323c, mat: MAT.PAINT, solid: false }, { faces: 'Z' });
      for (const y of [0.9, 1.25]) b.box(-8.12, y, 1.3, 8.12, y + 0.14, 1.34, paint(DARK), { faces: 'xXZ' });
      for (const x of [-6, -3.9, 5.8]) b.at(x, 0.55, 1.3, () => b.tilt(90, 0, () => { b.cyl(0, -0.02, 0, 0.62, 0.2, 0.62, 14, iron(DARK)); b.cyl(0, 0.2, 0, 0.28, 0.25, 0.28, 10, iron(STEEL)); }));
      for (const x of [-0.6, 0.6]) b.box(9.6, 0.8, x - 0.2, 9.64, 1.15, x + 0.2, paint(CREAM), { faces: 'X' });
      for (const x of [-7.9, 7.9]) b.box(x - 0.15, 2.62, 1.3, x + 0.15, 2.9, 1.36, { c: 0xff4a3a, mat: MAT.GLOW, solid: false, aux: 60 }, { faces: 'xXZ' });
      b.at(0.4, 0.08, 1.45, () => board(b, 'SCHOOL BUS', 0.085, DARK));
    });
    for (const s of [-1, 1]) for (const [x, c] of [[-9.4, RED], [9.4, TEAL]]) barrel(b, BX + x, GY, BZ + s * 3.5, c);
    // ---------------------------------------------------------------- car stack alley
    const AX = -28;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 10; i++) b.at(AX + Math.sin(i * 3.7 + row) * 0.12, GY + row * 1.3, 30.4 + i * 4.35, Math.sin(i * 9.1 + row * 4) * 3, () => car(b, PAINTS[(i * 5 + row * 3) % PAINTS.length], { dent: (i + row) % 3 * 0.08 }));
    b.box(AX - 1.7, GY + 2.6, 28, AX + 1.7, GY + 2.76, 74, { c: 0x9c7b58, mat: MAT.WOOD, surf: SURF.WOOD }, { faces: 'xXYzZy', grind: 'xX' });
    for (const [z, sgn] of [[36, -1], [36, 1], [62, -1], [62, 1]]) b.at(AX + sgn * 7.7, GY - 0.02, z, sgn < 0 ? 90 : 270, () => b.bank({ w: 9, len: 6, h: 2.78, back: false, style: { c: sgn < 0 ? 0xb06a3c : 0x5d8a86, mat: MAT.METAL, surf: SURF.METAL }, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    b.rail([[AX, GY + 3.35, 44], [AX, GY + 3.35, 54]], { c: ORANGE, ground: GY + 2.76, posts: 2.4 });
    // ---------------------------------------------------------------- bouncy tyres
    const PADS = [[-6, 44], [5, 54], [-11, 62]];
    PADS.forEach(([x, z], i) => {
      b.cyl(x, GY - 0.3, z, 1.95, GY + 0.1, 1.95, 18, { c: 0x2b282e, mat: MAT.PAINT }); b.cyl(x, GY + 0.1, z, 1.65, GY + 0.26, 1.4, 18, { c: [TEAL, ORANGE, YELLOW][i], mat: MAT.PAINT });
      for (let j = 0; j < 9; j++) { const a = j / 9 * TAU + i; tyre(b, x + Math.cos(a) * 2.35, GY + 0.1, z + Math.sin(a) * 2.35, 0.62); }
      k.bounce({ p: [x, GY + 0.26, z], r: 1.9, power: 17 });
    });
    floatDown(k, PADS.map(([x, z]) => [x, GY + 0.26, z, 1.9]));
    for (const [x, z, n] of [[-15, 40, 5], [12, 66, 4], [-18, 70, 6], [14, 40, 3]]) { b.cyl(x, GY - 0.1, z, 0.55, GY + n * 0.36 - 0.1, 0.55, 8, { c: 0x26232a, mat: MAT.PAINT }); for (let j = 0; j < n; j++) tyre(b, x + Math.sin(j * 5) * 0.08, GY + 0.16 + j * 0.36, z + Math.cos(j * 3) * 0.08, 0.72, j === n - 1 ? RED : 0x26232a); }
    // ---------------------------------------------------------------- the sorting line and the crusher
    const LZ = -26;
    b.box(-24, GY - 0.3, LZ - 1.7, 52, GY + 0.14, LZ + 1.7, { c: 0x39363c, mat: MAT.PAINT, surf: SURF.CONCRETE });
    for (let x = -22; x < 50; x += 3) b.leaf([[x, GY + 0.148, LZ - 1.3], [x + 0.9, GY + 0.148, LZ], [x, GY + 0.148, LZ + 1.3], [x + 0.4, GY + 0.148, LZ]], paint(YELLOW));
    for (const x of [-24.2, 52.2]) b.at(x, GY - 0.1, LZ - 1.8, () => b.tilt(90, 0, () => b.cyl(0, 0, 0, 0.3, 3.6, 0.3, 10, iron(STEEL))));
    for (let x = -18; x <= 42; x += 10) k.boost({ p: [x, GY + 0.14, LZ], r: 1.8, yaw: 90, speed: 15 });
    b.rail([[-22, GY + 0.62, LZ - 2.3], [50, GY + 0.62, LZ - 2.3]], { c: ORANGE, ground: GY, posts: 4 });
    for (const z of [LZ - 2.9, LZ + 2.9]) b.box(56.4, GY - 0.3, z - 0.45, 57.6, GY + 7.6, z + 0.45, { c: RUST, mat: MAT.METAL });
    b.box(56.2, GY + 7.2, LZ - 3.4, 57.8, GY + 8.4, LZ + 3.4, { c: DRUST, mat: MAT.METAL });
    b.at(57, GY + 8.6, LZ, 90, () => board(b, 'CRUSHER', 0.095, RED));
    // ---------------------------------------------------------------- the crane
    b.box(CRX - 3, GY - 0.4, CRZ - 3, CRX + 3, GY + 0.45, CRZ + 3, { c: 0x9d968c, mat: MAT.CONCRETE }, { grind: 'xXzZ' });
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) b.cyl(CRX + x, GY + 0.4, CRZ + z, 0.17, CRH, 0.17, 6, { c: YELLOW, mat: MAT.METAL }, { cap: false });
    for (let y = GY + 0.45; y < CRH - 2; y += 3.3) {
      for (let j = 0; j < 4; j++) { const P = [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]], p = P[j], q = P[(j + 1) % 4]; b.tube([[CRX + p[0], y, CRZ + p[1]], [CRX + q[0], y + 3.3, CRZ + q[1]]], 0.06, iron(YELLOW), { seg: 3, caps: false }); b.tube([[CRX + p[0], y + 3.3, CRZ + p[1]], [CRX + q[0], y + 3.3, CRZ + q[1]]], 0.06, iron(YELLOW), { seg: 3, caps: false }); }
    }
    b.cyl(CRX, CRH - 0.3, CRZ, 1.9, CRH + 0.3, 1.9, 14, iron(DARK));
    for (const [x, z, c, yaw] of [[-8, 4, TEAL, 40], [-7.5, 4.4, RED, 130], [9, 3, BLUE, 250]]) b.at(CRX + x, GY + (c === RED ? 1.3 : 0), CRZ + z, yaw, () => car(b, c, { dent: 0.25 }));
    b.at(CRX - 6.2, GY, CRZ + 9, 0, () => { b.box(-0.7, 0, -0.45, 0.7, 1.0, 0.45, { c: 0x4a5a58, mat: MAT.METAL }); for (const [x, c] of [[-0.35, RED], [0, GREEN], [0.35, YELLOW]]) b.cyl(x, 1.0, 0, 0.1, 1.1, 0.1, 8, paint(c)); });
    // ---------------------------------------------------------------- the gate, the fence and odds and ends
    const tin = (x0, x1, z, seed) => { const R = rng(seed); for (let x = x0; x < x1 - 0.2; x += 1.6) { const h = 2 + R() * 0.7; b.box(x, GY - 0.3, z - 0.08, Math.min(x1, x + 1.55), GY + h, z + 0.08, { c: [RUST, STEEL, 0x6f8580, DRUST, 0x8a7a6a][Math.floor(R() * 5)], mat: MAT.METAL }); } };
    tin(-58, -8, 106, 5); tin(8, 58, 106, 6);
    for (const s of [-1, 1]) { b.box(s * 8 - 0.5, GY - 0.3, 105.5, s * 8 + 0.5, GY + 5.2, 106.5, { c: DRUST, mat: MAT.METAL }); b.at(s * 8, GY + 5.2, 106, 30 * s, () => car(b, s < 0 ? RED : BLUE, { solid: false, dent: 0.1 })); }
    b.box(-8.5, GY + 4.2, 105.85, 8.5, GY + 4.5, 106.15, iron(STEEL));
    b.at(0, GY + 4.55, 106, () => board(b, 'SCRAPHEAP', 0.15, TEAL));
    b.at(9.5, GY + 0.9, 88.5, 200, () => board(b, 'BEWARE OF DOG', 0.045, RED)); b.cyl(9.5, GY, 88.5, 0.06, GY + 0.92, 0.06, 6, iron(DARK), { cap: false });
    b.at(10.5, GY, 86, 150, () => { b.box(-0.8, 0, -0.9, 0.8, 1.0, 0.9, { c: 0x8a6a4a, mat: MAT.WOOD }, { faces: 'xXzY' }); b.box(-0.95, 1.0, -1.05, 0.95, 1.14, 1.05, { c: RED, mat: MAT.PAINT }); b.box(-0.45, 0, 0.88, 0.45, 0.72, 0.9, paint(0x1a1416), { faces: 'Z' }); });
    b.rail([[-14, GY + 0.62, 72], [-14, GY + 0.62, 90]], { c: ORANGE, ground: GY, posts: 3 });
    b.rail([[16, GY + 0.55, 68], [16, GY + 0.98, 76], [16, GY + 0.55, 84]], { c: TEAL, ground: GY, posts: 2.6 });
    for (const [x, z, len, yaw] of [[24, 70, 9, 0], [-5, 72, 8, 0], [-42, 84, 10, 90], [44, 68, 9, 90]]) b.at(x, GY, z, yaw, () => b.ledge({ w: 0.7, h: 0.45, len, style: { c: DRUST, mat: MAT.METAL }, trim: STEEL }));
    b.at(30, GY, 76, 0, () => b.spine({ w: 9, R: 2.2, h: 1.6, style: { c: 0x8f9aa0, mat: MAT.METAL, surf: SURF.METAL }, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    for (const [x, z] of [[-4.8, 24], [1.2, 24], [7.2, 24]]) b.box(x - 2.8, GY - 0.3, z - 1.6, x + 2.8, GY + 0.19, z + 1.6, { c: 0xb8986c, mat: MAT.WOOD, surf: SURF.WOOD }, { grind: 'zZ' });
    b.at(-42, GY, 20, 0, () => { b.box(-1.3, 0, -6, 1.3, 2.6, 6, { c: TEAL, mat: MAT.METAL, surf: SURF.METAL }, { grind: 'xX' }); for (let z = -5.6; z < 5.5; z += 0.95) b.box(1.3, 0.18, z, 1.35, 2.42, z + 0.36, paint(shade(TEAL, 0.8)), { faces: 'X' }); });
    b.at(-34.7, GY - 0.02, 20, 270, () => b.bank({ w: 11, len: 6, h: 2.62, back: false, style: { c: 0xc07a3a, mat: MAT.METAL, surf: SURF.METAL }, sideStyle: { c: DRUST, mat: MAT.METAL } }));
    const R = rng(77);
    for (const [x, z] of [[-24, 10], [30, -7], [-36, 94], [52, 88], [62, 24], [-52, 48], [44, -44], [-22, -44]]) for (let j = 0; j < 3; j++) barrel(b, x + (j % 2) * 0.95, GY, z + (j > 1 ? 0.9 : 0), PAINTS[Math.floor(R() * PAINTS.length)]);
    for (const [x, z, r] of [[-8, 8, 2.6], [20, 58, 1.8], [-48, 66, 2.2], [40, -8, 2], [-14, -36, 3], [10, -12, 1.5], [52, 60, 2.4]]) b.leaf(Array.from({ length: 16 }, (_, i) => { const a = -i / 16 * TAU, q = r * (0.8 + 0.2 * Math.sin(a * 3 + x) + 0.12 * Math.sin(a * 5 + z)); return [x + Math.cos(a) * q, GY + 0.012, z + Math.sin(a) * q * 0.7]; }), { c: 0x57545c, mat: MAT.ICING, solid: false });
    // heaps round the edge, and a few bits of nature that have not given up
    const open = (x, y, z) => Math.hypot(x, z - 10) > 104 && Math.hypot(x - TX, z - TZ) > 28 && !(x > 40 && Math.abs(z - LZ) < 10);
    k.scatter(34, { inland: 16, from: 100, keep: open }).forEach(([x, y, z], i) => heap(b, x, y, z, 3.4 + (i * 5 % 4), i + 1));
    for (const [x, z, r] of [[-66, 44, 4.5], [78, -50, 5], [70, 98, 4], [-72, -14, 4], [-30, -100, 5], [40, -96, 4.5], [88, 36, 5], [-76, 90, 4], [-6, -84, 5], [-62, 112, 4.5], [30, 124, 4], [82, -8, 3.5], [-70, 20, 3]]) heap(b, x, g(x, z), z, r, Math.round(x * 3 + z));
    // walls of old containers, and cars piled three high
    for (const [x, z, yaw, two] of [[-58, -36, 80, true], [-64, 70, 95, true], [74, -50, 100, false], [74, 56, 85, true], [52, 112, 10, false], [-30, 120, 170, true], [2, -76, 6, true], [46, -68, 40, false]]) b.at(x, g(x, z), z, yaw, () => { container(b, PAINTS[Math.abs(x + z) % PAINTS.length]); if (two) b.at(1.2, 2.56, 0.1, 4, () => container(b, PAINTS[Math.abs(x * 3 + z) % PAINTS.length])); });
    for (const [x, z, yaw] of [[-52, -20, 30], [64, -44, 120], [66, 34, 5], [-56, 56, 160], [26, 108, 70], [-20, -62, 100]]) b.at(x, g(x, z), z, yaw, () => { for (let j = 0; j < 3; j++) b.at(j * 0.12, j * 1.3, 0, j * 7, () => car(b, PAINTS[Math.abs(x + j * 3) % PAINTS.length], { dent: 0.1 * j })); b.at(2.3, 0, 0.3, -5, () => car(b, PAINTS[Math.abs(z) % PAINTS.length], { dent: 0.3 })); });
    for (const [x, z, c, yaw] of [[-58, 14, RED, 20], [-58.4, 14.3, CREAM, 24], [68, 70, GREEN, 100], [-44, -86, BLUE, 70], [78, 8, YELLOW, 350], [66, -74, TEAL, 140]]) b.at(x, g(x, z) + (c === CREAM ? 1.3 : 0), z, yaw, () => car(b, c, { dent: 0.2 }));
    // ---------------------------------------------------------------- floodlights for the night shift
    for (const [x, z] of [[-48, 36], [-3, 66], [48, 24], [26, -40], [-20, -16], [2, 100], [58, 84]]) {
      b.cyl(x, GY - 0.3, z, 0.16, GY + 8, 0.11, 6, iron(DARK), { cap: false });
      b.box(x - 0.5, GY + 8, z - 0.22, x + 0.5, GY + 8.45, z + 0.22, { c: 0xfff0c0, mat: MAT.GLOW, solid: false, aux: 30 }, { faces: 'xXyYzZ' });
      b.glow({ p: [x, GY + 8.2, z], c: 0xffdc90, r: 2.4, pool: 13 });
    }
    b.glow({ p: [CRX, CRH + 1.4, CRZ], c: 0xff4030, r: 2.2, day: true, pool: 0 });
    for (const [x, z] of [[TX - 7.7, TZ - 7.7], [TX + 7.7, TZ - 7.7], [TX - 7.7, TZ + 7.7], [TX + 7.7, TZ + 7.7]]) b.glow({ p: [x, TY + 1.2, z], c: 0xffa040, r: 1.6, pool: 6 });
    // ---------------------------------------------------------------- Magnet Marge, who drives the crane from down here
    const marge = new Herd(person({ pants: ORANGE, hat: YELLOW, skin: 0x9a6a48, hair: 0x2a1c18, apron: 0x54707a }), 1, { name: 'magnet-marge', hip: 0.82 }); k.add(marge.mesh); k.onDispose(() => marge.dispose());
    k.talk({ p: [CRX - 6.2, GY, CRZ + 10.6], name: 'Magnet Marge', r: 3.6, lines: [
      'I drive the crane from down here. Do not ask me how. I do not know how.',
      'The pipe was a drain. Now it drains skaters. Same job, more screaming.',
      'That car on the magnet? His name is Gerald. He likes it up there.',
      'The crusher is perfectly safe. It has only ever crushed things.',
      'Bounce on the tyres all you like. They are retired and love the company.',
      'Rivet was built out of a toaster, two printers and a lot of love. Mostly toaster.',
      'Gulls took my lunch. Then they took my lunch break.',
    ] });
    // ---------------------------------------------------------------- the golden doughnuts
    const deep = F[Math.round(F.length * 0.78)];
    k.secret('pipe', [deep.p[0], deep.p[1] + 1.3, deep.p[2]]);
    k.secret('tyres', [PADS[1][0], GY + 11.4, PADS[1][1]]);
    k.secret('bus', [BX, GY + 6.7, BZ + 6.8]);
    // ---------------------------------------------------------------- everything that moves
    const arm = new Herd(jib(), 1, { name: 'crane-arm', double: false }); k.add(arm.mesh); k.onDispose(() => arm.dispose());
    const squash = new Herd(press(), 1, { name: 'squasher' }); k.add(squash.mesh); k.onDispose(() => squash.dispose());
    const bits = new Herd(junkbit(), 15, { name: 'junk-bits' }); k.add(bits.mesh); k.onDispose(() => bits.dispose());
    const rivet = new Herd(dog(), 1, { name: 'rivet', hip: 0.5, tail: -0.45, neck: 0.3 }); k.add(rivet.mesh); k.onDispose(() => rivet.dispose());
    const gulls = new Herd(gull(), 16, { name: 'scrap-gulls', wing: 0.04, double: true }); k.add(gulls.mesh); k.onDispose(() => gulls.dispose());
    const PERCH = [[AX - 1.2, GY + 2.96, 31], [AX + 1.1, GY + 2.96, 49], [AX - 1, GY + 2.96, 70], [TX + 6.5, TY + 0.2, TZ - 6.5], [BX - 6, GY + 3.2, BZ - 10.7], [BX + 4, GY + 3.2, BZ - 10.7], [-42, GY + 2.8, 17], [-42, GY + 2.8, 25]].map((p) => ({ p, up: 0 }));
    const press0 = (t) => { const u = t % 4.6; return u < 2.6 ? 1 : u < 2.85 ? 1 - (u - 2.6) / 0.25 : u < 3.4 ? 0 : Math.min(1, (u - 3.4) / 1.2); };   // 1 is up
    const home = [7, 84], pup = { x: home[0], z: home[1], yaw: Math.PI, speed: 0, barked: 0 };
    let clock = 0;
    k.onLife((dt, t, c) => {
      clock = t;
      const px = c.p[0] - k.x, pz = c.p[2] - k.z, py = c.p[1];
      arm.set(0, k.x + CRX, CRH + 0.3, k.z + CRZ, t * 0.075 + 0.6, { rate: 0, amp: 0 }); arm.flush(1);
      squash.set(0, k.x + 57, GY + 0.45 + press0(t) * 4.6, k.z + LZ, 0, { rate: 0, amp: 0 }); squash.flush(1);
      for (let i = 0; i < 15; i++) { const x = -23 + ((t * 3.4 + i * 5) % 75); bits.set(i, k.x + x, GY + 0.14, k.z + LZ + Math.sin(i * 4.7) * 0.8, i * 2.1, { scale: 0.75 + (i % 3) * 0.2, tint: PAINTS[i % PAINTS.length], rate: 0, amp: 0 }); }
      bits.flush(15);
      // Rivet trots after you, sits when he has caught up, and goes home when you leave
      const near = Math.hypot(px - pup.x, pz - pup.z) < 26 && py < GY + 2.5 && px > -60 && px < 70 && pz > -40 && pz < 104;
      const v = c.sk?.v || [0, 0, 0], sp = Math.hypot(v[0], v[2]);
      const away = Math.hypot(px - pup.x, pz - pup.z) || 1, fx = sp > 1 ? v[0] / sp : (px - pup.x) / away, fz = sp > 1 ? v[2] / sp : (pz - pup.z) / away;
      const lead = 1 + Math.min(sp, 10) * 0.45, gx = !near ? home[0] : sp > 1 ? px + fx * lead - fz * 2.4 : px - fx * 1.9, gz = !near ? home[1] : sp > 1 ? pz + fz * lead + fx * 2.4 : pz - fz * 1.9;
      const dx = gx - pup.x, dz = gz - pup.z, far = Math.hypot(dx, dz), want = far > 0.4 ? Math.min(near ? 10.5 : 3, far * 2.2) : 0;
      pup.speed += (want - pup.speed) * Math.min(1, dt * 4);
      if (pup.speed > 0.15 && far > 0.05) { const step = Math.min(far, pup.speed * dt); pup.x += dx / far * step; pup.z += dz / far * step; pup.yaw = Math.atan2(dx, dz); }
      else if (near) pup.yaw = Math.atan2(px - pup.x, pz - pup.z);
      const sit = pup.speed < 0.3;
      rivet.set(0, k.x + pup.x, g(pup.x, pup.z) + (sit ? -0.04 : 0), k.z + pup.z, pup.yaw, { scale: 0.85, pitch: sit ? 0.16 : 0, rate: sit ? 9 : 5 + pup.speed * 1.4, amp: sit ? 0.5 : Math.min(1, pup.speed / 3) }); rivet.flush(1);
      let n = 0;
      for (let i = 0; i < 8; i++) {
        const a = t * (0.22 + (i % 3) * 0.04) * (i % 2 ? 1 : -1) + i * 1.7, r = 14 + (i % 4) * 5, cx = i < 4 ? TX : CRX + 6, cz = i < 4 ? TZ : CRZ + 14, y = (i < 4 ? TY + 5 : 26) + Math.sin(t * 0.6 + i) * 2, w = i % 2 ? 1 : -1;
        gulls.set(n++, k.x + cx + Math.cos(a) * r, y, k.z + cz + Math.sin(a) * r, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), { phase: i, rate: 5, amp: 0.55, scale: 1.25, roll: -0.2 * w });
      }
      for (let i = 0; i < PERCH.length; i++) {
        const P = PERCH[i], [x, y, z] = P.p;
        if (P.up <= 0 && Math.hypot(px - x, pz - z) < 6 && Math.abs(py - y) < 4) P.up = 6;
        if (P.up > 0) P.up -= dt;
        const f = P.up > 0 ? Math.sin(Math.PI * clamp(P.up / 6, 0, 1)) : 0, a = (6 - Math.max(0, P.up)) * 1.4 + i;
        const gx2 = x + (Math.cos(a) - Math.cos(i)) * 6 * f, gz2 = z + (Math.sin(a) - Math.sin(i)) * 6 * f;
        gulls.set(n++, k.x + gx2, y + f * 8, k.z + gz2, f > 0.02 ? Math.atan2(-Math.sin(a), Math.cos(a)) : i * 1.3 + Math.sin(t * 0.3 + i) * 0.5, { phase: i * 2, rate: f > 0.02 ? 9 : 1.5, amp: f > 0.02 ? 0.9 : 0.05, scale: 1.2 });
      }
      gulls.flush(n);
      marge.set(0, k.x + CRX - 6.2, GY, k.z + CRZ + 10.6, Math.sin(t * 0.4) * 0.35, { rate: 2, amp: 0.2, tint: ORANGE }); marge.flush(1);
    });
    // Rivet has things to say, and the crusher does what it says
    const WOOFS = ['Bork. Translation: you are my favourite.', 'Beep. I have buried eleven bolts and remember none of them.', 'Arf. Tail antenna reports excellent signal near you.', 'Bork bork. A gull stole my left ear once. I got it back. Mostly.', 'Woof. Please do not tell Marge about the toaster.'];
    let woof = 0, wait = 0, flung = 0;
    k.onStep((dt, c) => {
      const sk = c.sk, x = sk.p[0] - k.x, y = sk.p[1], z = sk.p[2] - k.z;
      wait -= dt; flung -= dt;
      if (wait <= 0 && sk.speed <= 4 && y < GY + 2 && Math.hypot(x - pup.x, z - pup.z) < 2.6) { c.say?.('Rivet', WOOFS[woof++ % WOOFS.length]); c.sound?.('boing', { speed: 3 }); wait = 6; }
      if (flung <= 0 && sk.mode === 'ground' && !sk.foot && Math.abs(x - 57) < 2 && Math.abs(z - LZ) < 2.4 && y < GY + 2.2 && press0(clock + 0.1) < 0.6) {
        sk._launch?.(false); sk.v[0] = Math.max(sk.v[0], 9); sk.v[1] = 8; flung = 2; c.toast?.('Crushed! Well, tickled.'); c.kick?.(0.5); c.sound?.('boing', { speed: 9 });
      }
    });
  },
});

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
