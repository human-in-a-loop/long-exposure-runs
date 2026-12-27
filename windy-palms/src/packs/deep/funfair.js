// Brinewell Funfair: a seaside fair that went to sea. The big wheel still turns, the carousel has swapped its horses for
// seahorses, the bumper cars have slipped their rail, and an anglerfish will sell you a ticket. All of it is original.
import { definePlace, defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { MAT, SURF } from '../../world/materials.js';
import { seabed } from '../../world/isle.js';
import { TAU, clamp, lerp } from '../../core/math.js';
import { deepScene, floorDisc, troubleHerd, shelter, glowing, painted, SHINE, limb, blob, weed, neon, fishShape, jellyShape, school, swimSchool, face } from './drowned.js';

const AT = { x: 1200, z: -1000 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
export const WHEEL = { x: 0, z: 26, r: 18, n: 10, spin: 0.072 };
export const CAROUSEL = { x: -30, z: -12, r: 8, n: 8, spin: 0.22 };
const BRIGHT = [0xff4f8b, 0x35d0c0, 0xffc23f, 0x9b6bff, 0x8ee04a, 0x4f9bff, 0xff7a3f, 0xfff0e0];

/** Where cabin i hangs at time t, in the place's own coordinates (the wheel stands in the plane z = WHEEL.z). */
export function cabinAt(i, t, hub) { const a = i / WHEEL.n * TAU + t * WHEEL.spin; return [WHEEL.x + Math.cos(a) * WHEEL.r, hub + Math.sin(a) * WHEEL.r, WHEEL.z]; }
/** Where seahorse i is at time t. */
export function horseAt(i, t, floor) { const a = i / CAROUSEL.n * TAU + t * CAROUSEL.spin; return [CAROUSEL.x + Math.cos(a) * CAROUSEL.r, floor + 4.2 + Math.sin(t * 1.3 + i * 1.7) * 1.1, CAROUSEL.z + Math.sin(a) * CAROUSEL.r, a]; }

// ------------------------------------------------------------------------------------------------ the shapes
/** The wheel itself, centred on its hub and lying in the XY plane, so that a roll turns it. */
function wheelShape() {
  const s = new Shape({ gloss: 0.6 }), R = WHEEL.r, n = 30;
  for (const z of [-1.2, 1.2]) for (const [r, c, t] of [[R, 0xe86a7a, 0.2], [R * 0.72, 0x35d0c0, 0.12]]) {
    s.with({ c }, () => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; s.rod([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(b) * r, Math.sin(b) * r, z], t); } });
  }
  for (let i = 0; i < WHEEL.n; i++) {
    const a = i / WHEEL.n * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R;
    s.with({ c: 0xf0e4cc }, () => { for (const z of [-1.2, 1.2]) s.rod([0, 0, z], [x, y, z], 0.11); s.rod([x, y, -1.3], [x, y, 1.3], 0.16); });
    for (let k = 1; k <= 3; k++) s.with({ c: BRIGHT[(i + k) % BRIGHT.length], lamp: LAMP.ALWAYS }, () => s.at(x * (0.2 + k * 0.24), y * (0.2 + k * 0.24), 1.35, () => s.ball(0.17, 0.17, 0.12, 6, 4)));
    s.with({ c: 0x9aa4a0 }, () => { for (let k = 0; k < 4; k++) { const q = (k * 2.4 + i) % 5 / 5; s.at(x * (0.35 + q * 0.55), y * (0.35 + q * 0.55), (k % 2 ? -1.3 : 1.3), () => s.ball(0.2 + q * 0.14, 0.18, 0.12, 6, 4)); } });
  }
  s.with({ c: 0xffc23f, gloss: 1 }, () => s.at(0, 0, 0, () => s.ball(1.5, 1.5, 1.7, 14, 9)));
  return s;
}
/** A cabin hanging from y = 0: a striped canopy, a seat and a floor at y = -2.2. Slot 1 = paint. */
function cabinShape() {
  const s = new Shape({ gloss: 0.7, slot: 1, c: 0xffffff });
  s.at(0, -2.3, 0, () => s.cyl(0, 0.2, 1.35, 1.35, 10));
  s.with({ slot: 0, c: 0xf0e4cc }, () => s.at(0, -2.1, 0, () => s.cyl(0, 0.55, 1.4, 1.4, 10, { caps: false })));
  s.at(0, -0.95, 0, () => s.cyl(0, 0.75, 1.55, 0.1, 10, { caps: true }));
  s.with({ slot: 0, c: 0x6a5a48 }, () => { for (const x of [-1.2, 1.2]) s.rod([x, -2.1, 0], [x, -0.9, 0], 0.08); s.rod([0, -0.25, 0], [0, 0.1, 0], 0.09); });
  return s;
}
/** A seahorse about 2.4 m tall, facing +Z. Original: a long snout, a crown of frills and a tail curled under. Slot 1 = hide. */
function seahorseShape() {
  const s = new Shape({ gloss: 0.9, slot: 1, c: 0xffffff });
  const spine = [[0, 1.5, 0.08], [0, 1.15, -0.05], [0, 0.7, 0.05], [0, 0.25, 0.12], [0, -0.2, 0.02], [0, -0.6, -0.14], [0, -0.92, -0.06], [0, -1.0, 0.2], [0, -0.82, 0.32], [0, -0.68, 0.18]];
  const radii = [0.22, 0.2, 0.34, 0.38, 0.3, 0.2, 0.14, 0.1, 0.07, 0.04];
  for (let i = 0; i + 1 < spine.length; i++) {
    const a = spine[i], b = spine[i + 1];
    for (let k = 0; k < 3; k++) { const t = k / 3; s.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), () => s.ball(lerp(radii[i], radii[i + 1], t), lerp(radii[i], radii[i + 1], t) * 1.05, lerp(radii[i], radii[i + 1], t), 9, 6)); }
  }
  s.at(0, 1.72, 0.14, () => s.ball(0.28, 0.26, 0.32, 10, 7));
  s.at(0, 1.62, 0.5, { pitch: 0.25 }, () => s.cyl(-0.05, 0.05, 0.1, 0.1, 8));
  s.rod([0, 1.66, 0.36], [0, 1.5, 0.82], 0.075);
  s.with({ slot: 0, c: 0xffd23f }, () => { s.leaf([[0, 1.96, 0.06], [0, 2.3, -0.02], [0, 2.02, -0.14]]); s.leaf([[0, 1.9, -0.08], [0, 2.14, -0.26], [0, 1.86, -0.24]]); s.leaf([[0, 1.55, -0.14], [0, 1.6, -0.6], [0, 1.0, -0.62], [0, 0.66, -0.2]]); });
  s.with({ slot: 0, c: 0xfff8ee }, () => { for (const e of [-1, 1]) s.at(e * 0.2, 1.8, 0.3, () => s.ball(0.09, 0.09, 0.07, 7, 5)); });
  s.with({ slot: 0, c: 0x171020 }, () => { for (const e of [-1, 1]) s.at(e * 0.24, 1.8, 0.35, () => s.ball(0.045, 0.05, 0.035, 6, 4)); });
  // a little saddle
  s.with({ slot: 0, c: 0xc0392b }, () => s.at(0, 0.55, 0.36, () => s.ball(0.3, 0.16, 0.22, 8, 5)));
  s.with({ slot: 0, c: 0xe8c860 }, () => s.at(0, 0.55, 0.04, () => s.rod([0, -2.2, 0], [0, 2.2, 0], 0.07)));
  return s;
}
/** A bumper car about 2.4 m long, facing +Z, with a bent pole and a glowing bulb. Slot 1 = paint. */
function bumperShape() {
  const s = new Shape({ gloss: 0.95, slot: 1, c: 0xffffff });
  s.at(0, 0.45, 0, () => s.ball(0.95, 0.4, 1.3, 14, 8));
  s.with({ slot: 0, c: 0x1c1a22 }, () => s.at(0, 0.3, 0, () => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s.at(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.36, () => s.ball(0.2, 0.18, 0.2, 6, 4)); } }));
  s.with({ slot: 0, c: 0x2a2430 }, () => s.at(0, 0.76, -0.1, () => s.ball(0.55, 0.2, 0.65, 10, 6)));
  s.at(0, 0.95, -0.65, () => s.ball(0.5, 0.45, 0.2, 10, 6));
  s.with({ slot: 0, c: 0xc8d0d8, gloss: 1 }, () => { s.rod([0, 1.2, -0.7], [0, 2.5, -0.95], 0.045); s.rod([0, 0.8, 0.5], [0, 1.12, 0.3], 0.04); s.at(0, 1.15, 0.28, { pitch: -0.5 }, () => s.cyl(0, 0.04, 0.2, 0.2, 10)); });
  s.with({ slot: 0, c: 0xfff1a0, lamp: LAMP.ALWAYS }, () => { s.at(0, 2.58, -0.97, () => s.ball(0.12, 0.12, 0.12, 8, 6)); for (const e of [-1, 1]) s.at(e * 0.45, 0.55, 1.2, () => s.ball(0.12, 0.1, 0.08, 7, 5)); });
  return s;
}
/** The ticket seller: an anglerfish with a great underbite, half as wide as a booth, with its own lantern. */
function anglerShape() {
  const s = new Shape({ gloss: 0.6 }), SKIN = 0x4a3a58;
  s.with({ c: SKIN }, () => { s.at(0, 0, -0.1, () => s.ball(0.95, 0.85, 1.0, 16, 11)); s.at(0, -0.42, 0.55, () => s.ball(0.75, 0.3, 0.55, 12, 8)); });
  s.with({ c: 0x2a1830 }, () => s.at(0, -0.15, 0.82, () => s.ball(0.56, 0.22, 0.2, 12, 8)));
  s.with({ c: 0xf8f0e0 }, () => { for (let i = -3; i <= 3; i++) { s.at(i * 0.14, -0.3, 0.98, () => s.cyl(0, 0.2, 0.045, 0.004, 5)); s.at(i * 0.14, 0.04, 0.95, { pitch: Math.PI }, () => s.cyl(0, 0.16, 0.04, 0.004, 5)); } });
  for (const e of [-1, 1]) { s.with({ c: 0xfff6dc, lamp: LAMP.ALWAYS }, () => s.at(e * 0.45, 0.3, 0.72, () => s.ball(0.19, 0.19, 0.14, 10, 7))); s.with({ c: 0x141018 }, () => s.at(e * 0.45, 0.3, 0.84, () => s.ball(0.08, 0.1, 0.06, 8, 6))); }
  s.with({ c: SKIN }, () => { s.rod([0, 0.7, 0.3], [0, 1.45, 0.85], 0.045); for (const e of [-1, 1]) s.leaf([[e * 0.9, -0.1, -0.2], [e * 1.55, 0.15, -0.55], [e * 1.35, -0.45, -0.6], [e * 0.9, -0.35, -0.35]]); s.leaf([[0, 0, -1.0], [0, 0.55, -1.7], [0, -0.55, -1.7]]); });
  s.with({ c: 0xffe070, lamp: LAMP.ALWAYS }, () => s.at(0, 1.5, 0.93, () => s.ball(0.17, 0.17, 0.17, 10, 8)));
  s.with({ c: 0xc0392b }, () => { s.at(0, 0.86, 0.0, () => s.cyl(0, 0.08, 0.55, 0.55, 14)); s.at(0, 0.9, 0.0, () => s.cyl(0, 0.34, 0.36, 0.3, 14)); });
  return s;
}

// ------------------------------------------------------------------------------------------------ the place
export const FUNFAIR = definePlace({
  id: 'funfair', name: 'Brinewell Funfair', sub: 'The fair that went to sea', tag: 'Sunken funfair', kind: 'deep',
  x: AT.x, z: AT.z, r: 140, look: ['#4a2a6a', '#ffc23f'], chaos: [],
  dives: [
    { id: 'funfair', name: 'Brinewell Funfair', desc: 'A drowned fair: seahorse carousel, bumper cars and an anglerfish on tickets', x: 0, z: -52, y: bed(0, -52) + 9, yaw: 0 },
    { id: 'funfair-wheel', name: 'Brinewell, top of the wheel', desc: 'Climb into a cabin and go round', x: 0, z: 18, y: bed(WHEEL.x, WHEEL.z) + 44, yaw: 0 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand, floor = (x, z) => bed(x, z);
    floorDisc(sc, k, 118, { rings: 28, spokes: 48, solid: true, lift: 0.05, colour: (x, z, c) => (Math.abs(x) < 7 && z > -62 && z < 50 ? 0x7a5a4a : c) });
    const hub = floor(WHEEL.x, WHEEL.z) + 22.5, cf = floor(CAROUSEL.x, CAROUSEL.z);

    // ---- the way in: two striped posts and an arch with the name in lights
    for (const e of [-1, 1]) {
      const y = floor(e * 7.5, -40);
      for (let i = 0; i < 10; i++) m.cyl(e * 7.5, y + i * 1.1, -40, 0.7, y + (i + 1) * 1.1, 0.7, 10, painted(i % 2 ? 0xf0e4cc : 0xe0405a, true));
      blob(m, e * 7.5, y + 11.8, -40, 0.9, 0.9, 0.9, glowing(0xffc23f, SHINE.PULSE), 10, 6);
    }
    const archY = floor(0, -40) + 10.4;
    limb(m, Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 - i / 10); return [Math.cos(a) * 7.5, archY + Math.sin(a) * 3.6, -40]; }), 0.34, 0.34, 7, painted(0x35d0c0));
    m.at(0, archY + 0.4, -40, () => neon(m, 'BRINEWELL', 0.19, 0xff6aa8));
    m.at(0, archY - 1.4, -40, () => neon(m, 'FUNFAIR', 0.14, 0xffd23f));
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); sc.halo(Math.cos(a) * 8.1, archY + Math.sin(a) * 4.1, -40, 0.55, BRIGHT[i % BRIGHT.length], 0.9); }
    sc.light(0, archY, -44, 0xff9ac0, 17, 0.9);

    // ---- the big wheel: two legs and an axle (still), and the wheel and its cabins (turning)
    const wx = WHEEL.x, wz = WHEEL.z, base = floor(wx, wz);
    for (const z of [-2.6, 2.6]) for (const e of [-1, 1]) limb(m, [[wx + e * 10, base - 0.6, wz + z * 1.6], [wx + e * 1.2, hub, wz + z]], 0.6, 0.34, 7, painted(0x7890b8, true));
    limb(m, [[wx, hub, wz - 2.8], [wx, hub, wz + 2.8]], 0.5, 0.5, 10, painted(0xc8d0d8, true));
    for (const z of [-2.9, 2.9]) blob(m, wx, hub, wz + z, 0.7, 0.7, 0.3, glowing(0xfff0a0, SHINE.PULSE), 10, 6);
    m.box(wx - 12, base - 0.8, wz - 6, wx + 12, base + 0.35, wz + 6, { c: 0x8a6a52, mat: MAT.PAINT, surf: SURF.CONCRETE, solid: true }, { faces: 'xXYzZ' });
    m.at(wx - 12.4, base + 4, wz - 4, 90, () => neon(m, 'BIG WHEEL', 0.1, 0x6fe8ff));
    const wheel = sc.herd(wheelShape(), 1, { name: 'wheel' });
    const cabins = sc.herd(cabinShape(), WHEEL.n, { name: 'cabins' });
    const lampIds = Array.from({ length: WHEEL.n }, (_, i) => sc.halo(...cabinAt(i, 0, hub), 1.1, BRIGHT[i % BRIGHT.length], 0.45));
    sc.gold('wheel', wx, hub + WHEEL.r + 4.2, wz);
    sc.light(wx, hub, wz - 9, 0x90b8ff, 26, 0.9);

    // ---- the carousel: a round deck, a centre pole and a striped top
    const deck = cf + 1.2;
    m.cyl(CAROUSEL.x, cf - 1, CAROUSEL.z, 11, deck, 11, 24, painted(0x6a4a7a, true));
    m.cyl(CAROUSEL.x, deck, CAROUSEL.z, 10, deck + 0.2, 10, 24, painted(0xe0c890, true), { base: true });
    m.cyl(CAROUSEL.x, deck, CAROUSEL.z, 1.2, cf + 9.4, 1.0, 12, painted(0xffc23f, true));
    const ry = cf + 9.2, SEG = 16;
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * TAU, c = (i + 1) / SEG * TAU, P = (q, r, y) => [CAROUSEL.x + Math.cos(q) * r, y, CAROUSEL.z + Math.sin(q) * r];
      const colour = painted(i % 2 ? 0xf6eedd : 0xe0405a);
      m.poly([P(a, 11, ry), P(c, 11, ry), P(c, 0.6, ry + 4.6), P(a, 0.6, ry + 4.6)], colour);
      m.poly([P(a, 11.1, ry - 1), P(c, 11.1, ry - 1), P(c, 11, ry), P(a, 11, ry)], painted(i % 2 ? 0xe0405a : 0xf6eedd));
      sc.halo(...P(a, 11.3, ry - 1.1), 0.5, BRIGHT[i % BRIGHT.length], 0.9);
    }
    blob(m, CAROUSEL.x, ry + 5.1, CAROUSEL.z, 0.75, 0.9, 0.75, glowing(0xffd23f, SHINE.TWINKLE), 10, 7);
    sc.light(CAROUSEL.x, cf + 7, CAROUSEL.z, 0xffc880, 19, 1.0);
    const horses = sc.herd(seahorseShape(), CAROUSEL.n, { name: 'seahorses' });
    sc.gold('carousel', CAROUSEL.x, ry + 7.4, CAROUSEL.z);

    // ---- the bumper cars: a floor, a low rail and runaway cars
    const BX = 30, BZ = -10, HW = 12, HD = 10, by = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => floor(BX + i * HW, BZ + j * HD))) + 0.4;
    m.box(BX - HW, by - 3, BZ - HD, BX + HW, by, BZ + HD, { c: 0x44384e, mat: MAT.PAINT, surf: SURF.CONCRETE, solid: true }, { faces: 'xXYzZ', top: { c: 0x584a68 } });
    for (const [x0, z0, x1, z1] of [[-HW, -HD, HW, -HD], [HW, -HD, HW, HD], [HW, HD, -HW, HD], [-HW, HD, -HW, -HD]]) {
      limb(m, [[BX + x0, by + 0.95, BZ + z0], [BX + x1, by + 0.95, BZ + z1]], 0.16, 0.16, 6, painted(0xffc23f, false));
      for (let i = 0; i <= 6; i++) { const x = BX + lerp(x0, x1, i / 6), z = BZ + lerp(z0, z1, i / 6); m.cyl(x, by, z, 0.14, by + 0.95, 0.14, 6, painted(i % 2 ? 0xffc23f : 0x35d0c0, false)); }
    }
    for (let i = 0; i <= 8; i++) sc.halo(BX - HW + i * HW / 4, by + 7, BZ - HD, 0.5, BRIGHT[i % BRIGHT.length], 0.9);
    for (const e of [-1, 1]) m.cyl(BX + e * HW, by, BZ - HD, 0.18, by + 7.2, 0.18, 7, painted(0x8a93a8, true));
    m.at(BX, by + 8.1, BZ - HD, () => neon(m, 'DODGEMS', 0.12, 0x8ee04a));
    sc.light(BX, by + 6, BZ, 0xa0f0a0, 17, 0.75);
    const cars = sc.herd(bumperShape(), 7, { name: 'bumpers' });
    const C = Array.from({ length: 7 }, (_, i) => { const a = rand() * TAU; return { x: BX + (rand() - 0.5) * HW * 1.4, z: BZ + (rand() - 0.5) * HD * 1.4, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, yaw: a, tint: BRIGHT[i % BRIGHT.length] }; });
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p, px = p[0] - AT.x, pz = p[2] - AT.z, near = Math.abs(px - BX) < HW + 2 && Math.abs(pz - BZ) < HD + 2 && p[1] > by - 1 && p[1] < by + 2.6;
      for (let i = 0; i < C.length; i++) {
        const q = C[i]; q.x += q.vx * dt; q.z += q.vz * dt;
        if (Math.abs(q.x - BX) > HW - 1.3) { q.x = BX + Math.sign(q.x - BX) * (HW - 1.3); q.vx = -q.vx; }
        if (Math.abs(q.z - BZ) > HD - 1.3) { q.z = BZ + Math.sign(q.z - BZ) * (HD - 1.3); q.vz = -q.vz; }
        for (let j = i + 1; j < C.length; j++) { const o = C[j], dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz); if (d < 2.3 && d > 0.01) { const nx = dx / d, nz = dz / d, rel = (q.vx - o.vx) * nx + (q.vz - o.vz) * nz; if (rel > 0) { q.vx -= nx * rel; q.vz -= nz * rel; o.vx += nx * rel; o.vz += nz * rel; } q.x -= nx * (2.3 - d) / 2; q.z -= nz * (2.3 - d) / 2; o.x += nx * (2.3 - d) / 2; o.z += nz * (2.3 - d) / 2; } }
        // you are one more thing to bump into
        if (near) { const dx = px - q.x, dz = pz - q.z, d = Math.hypot(dx, dz); if (d < 1.7 && d > 0.01) { const nx = dx / d, nz = dz / d; if (!q.bumped) { q.bumped = 0.6; sk.v[0] += nx * 6; sk.v[2] += nz * 6; sk.v[1] += 1.5; c.sound?.('bonk', { kind: 'car' }); c.shake?.(0.2); q.vx = -nx * 4; q.vz = -nz * 4; } } }
        q.bumped = Math.max(0, (q.bumped || 0) - dt) || 0;
        const sp = Math.hypot(q.vx, q.vz) || 1, want = 3 + (i % 3); q.vx *= 1 + (want / sp - 1) * dt; q.vz *= 1 + (want / sp - 1) * dt; q.yaw = Math.atan2(q.vx, q.vz);
      }
    });

    // ---- the ticket booth, and whoever is in it
    const tx = -9, tz = -26, ty = floor(tx, tz);
    m.box(tx - 1.8, ty - 0.5, tz - 1.5, tx + 1.8, ty + 1.4, tz + 1.5, painted(0x2a9a80, true), { faces: 'xXYzZ' });
    for (const e of [-1, 1]) for (const f of [-1, 1]) m.cyl(tx + e * 1.7, ty + 1.4, tz + f * 1.4, 0.13, ty + 4.2, 0.13, 6, painted(0xf0e4cc, false));
    for (let i = 0; i < 6; i++) m.box(tx - 2.1 + i * 0.7, ty + 4.2, tz - 1.8, tx - 1.4 + i * 0.7, ty + 4.5, tz + 1.8, painted(i % 2 ? 0xf0e4cc : 0xe0405a, false), { faces: 'xXyYzZ' });
    m.at(tx, ty + 5.3, tz - 1.6, () => neon(m, 'TICKETS', 0.1, 0xffd23f));
    const angler = sc.herd(anglerShape(), 1, { name: 'angler' });
    sc.halo(tx, ty + 4.0, tz - 0.3, 1.7, 0xffe070, 0.7); sc.light(tx, ty + 3.6, tz - 2.2, 0xffd880, 9, 1.0);
    k.talk({ p: [tx, ty + 1.2, tz - 2.6], name: 'Gill, at the booth', r: 3.6, lines: ['One ticket is one shell. You have no shells. Go on in anyway.', 'The wheel has not stopped since nineteen seventy something. Nobody can find the plug.', 'Keep your fins inside the car at all times.', 'The dodgems got out again. If you see a purple one, do not make eye contact.', 'I would smile for you, but it upsets people.'] });

    // ---- the strength tester, with a bell at the top to swim into
    const hx = 17, hz = -36, hy = floor(hx, hz);
    m.cyl(hx, hy, hz, 2.0, hy + 0.7, 2.0, 16, painted(0x6a4a7a, true));
    for (let i = 0; i < 12; i++) { m.box(hx - 0.35, hy + 0.7 + i * 1.1, hz - 0.2, hx + 0.35, hy + 0.7 + (i + 1) * 1.1, hz + 0.2, painted(i % 2 ? 0xf0e4cc : 0xc0392b, true), { faces: 'xXzZ' }); sc.halo(hx + 0.8, hy + 1.2 + i * 1.1, hz, 0.28, i < 4 ? 0x8ee04a : i < 8 ? 0xffc23f : 0xff4f5f, 0.8); }
    const bellY = hy + 15;
    m.cyl(hx, bellY - 1.3, hz, 0.9, bellY, 0.25, 12, painted(0xffc23f, true)); blob(m, hx, bellY + 0.25, hz, 0.3, 0.3, 0.3, painted(0xffd23f), 8, 5);
    m.at(hx, bellY + 1.1, hz, () => neon(m, 'RING IT', 0.085, 0xff6aa8));
    sc.gold('striker', hx, bellY + 3.3, hz);
    let rang = 0;
    k.onStep((dt, c) => {
      const p = c.sk.p; rang -= dt;
      if (rang <= 0 && Math.hypot(p[0] - AT.x - hx, p[1] + 0.9 - (bellY - 0.6), p[2] - AT.z - hz) < 2.0) { rang = 4; c.sound?.('gotRod'); c.toast?.(['CLANG. Enormous.', 'CLANG. Strong as a shrimp.', 'CLANG. A prize! It is wet.'][Math.floor(rand() * 3)], 'wave'); }
    });

    // ---- the helter-skelter
    const sx = -36, sz = 26, sy = floor(sx, sz);
    m.cyl(sx, sy, sz, 4.6, sy + 17, 2.2, 14, painted(0xf0e4cc, true));
    for (let i = 0; i < 4; i++) m.cyl(sx, sy + 2 + i * 4, sz, 4.6 - (2 + i * 4) / 17 * 2.4 + 0.05, sy + 3.6 + i * 4, 4.6 - (3.6 + i * 4) / 17 * 2.4 + 0.05, 14, painted(0x9b6bff, false));
    const spiral = Array.from({ length: 49 }, (_, i) => { const t = i / 48, a = t * TAU * 3, r = 5.6 - t * 2.0; return [sx + Math.cos(a) * r, sy + 1 + (1 - t) * 0 + t * 17, sz + Math.sin(a) * r]; });
    limb(m, spiral, 0.55, 0.45, 7, painted(0xffc23f, true));
    m.cyl(sx, sy + 17, sz, 3.0, sy + 21, 0.1, 14, painted(0xe0405a, true));
    blob(m, sx, sy + 21.3, sz, 0.45, 0.45, 0.45, glowing(0x6fe8ff, SHINE.PULSE), 9, 6);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; sc.halo(sx + Math.cos(a) * 3.2, sy + 17.2, sz + Math.sin(a) * 3.2, 0.45, BRIGHT[i % BRIGHT.length], 0.8); }
    sc.gold('helter', sx, sy + 24.5, sz);
    sc.light(sx + 6, sy + 10, sz - 6, 0xc0a0ff, 14, 0.8);

    // ---- strings of bulbs between poles, over the midway
    const poles = [[-9, -40], [-10, -12], [-11, 12], [9, -40], [10, -16], [11, 8]];
    for (const [x, z] of poles) { const y = floor(x, z); m.cyl(x, y, z, 0.2, y + 8, 0.14, 7, painted(0x7890b8, true)); }
    for (const [i, j] of [[0, 1], [1, 2], [3, 4], [4, 5], [1, 4], [0, 3]]) {
      const [ax, az] = poles[i], [bx, bz] = poles[j], ay = floor(ax, az) + 8, by2 = floor(bx, bz) + 8;
      for (let n = 1; n < 9; n++) { const t = n / 9; sc.halo(lerp(ax, bx, t), lerp(ay, by2, t) - Math.sin(t * Math.PI) * 1.4, lerp(az, bz, t), 0.34, BRIGHT[n % BRIGHT.length], 0.75); }
    }

    // ---- weed, barnacles and rubble, so that it looks as if it has been down here a while
    for (let i = 0; i < 70; i++) { const a = rand() * TAU, d = 12 + rand() * 80, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 9 && z < 40 && z > -55) continue; weed(m, rand, x, floor(x, z) - 0.2, z, 2 + rand() * 4.5, i % 2 ? 0x3a8a6a : 0x6a8a2a, 3); }
    for (let i = 0; i < 26; i++) { const a = rand() * TAU, d = 20 + rand() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.5 + rand() * 1.3; blob(m, x, floor(x, z), z, s, s * 0.6, s, painted(i % 3 ? 0x6a5a68 : 0x8a7a5a, true), 8, 5); }
    // a balloon stall's balloons, gone to jellyfish
    const balloons = sc.herd(jellyShape(), 14, { name: 'balloons', glass: true, hip: 0 });
    const B = Array.from({ length: 14 }, (_, i) => ({ x: -16 + (rand() - 0.5) * 40, z: -34 + (rand() - 0.5) * 22, y: 4 + rand() * 12, s: 0.8 + rand() * 0.9, a: rand() * TAU, c: BRIGHT[i % BRIGHT.length] }));
    for (const q of B) q.halo = sc.halo(q.x, floor(q.x, q.z) + q.y, q.z, q.s * 0.9, q.c, 0.4);
    sc.plankton(120, 80, 1.5, 36, [0x9fe8ff, 0xffd8f0, 0x9dffc8]);

    // ---- fish round the wheel and the carousel
    const shoal = school(rand, 40, AT.x + wx, hub, AT.z + wz, { r: [22, 29], tall: 20, w: [0.08, 0.16] })
      .concat(school(rand, 26, AT.x + CAROUSEL.x, cf + 12, AT.z + CAROUSEL.z, { r: [13, 17], tall: 8, w: [0.22, 0.34], tints: [0xff9a50, 0xffd23f, 0xfff0e0], way: -1 }));
    const fish = sc.herd(fishShape(), shoal.length, { name: 'fish', tail: -0.3 });

    sc.onLife((dt, t, c) => {
      wheel.set(0, AT.x + wx, hub, AT.z + wz, 0, { roll: t * WHEEL.spin }); wheel.flush(1);
      for (let i = 0; i < WHEEL.n; i++) { const [x, y, z] = cabinAt(i, t, hub); cabins.set(i, AT.x + x, y, AT.z + z, 0, { tint: BRIGHT[i % BRIGHT.length], roll: Math.sin(t * 0.7 + i) * 0.04 }); sc.sprites.move(lampIds[i], AT.x + x, y - 0.3, AT.z + z - 1.6); }
      cabins.flush(WHEEL.n);
      for (let i = 0; i < CAROUSEL.n; i++) { const [x, y, z, a] = horseAt(i, t, cf); horses.set(i, AT.x + x, y, AT.z + z, -a, { tint: BRIGHT[i % BRIGHT.length] }); }
      horses.flush(CAROUSEL.n);
      for (let i = 0; i < C.length; i++) { const q = C[i]; cars.set(i, AT.x + q.x, by + 0.05 + Math.abs(Math.sin(t * 2 + i)) * 0.12, AT.z + q.z, q.yaw, { tint: q.tint, roll: Math.sin(t * 1.7 + i * 2) * 0.05 }); }
      cars.flush(C.length);
      angler.set(0, AT.x + tx, ty + 2.6 + Math.sin(t * 1.1) * 0.1, AT.z + tz - 0.25, face({ x: AT.x, z: AT.z }, c, tx, tz), { rate: 1.4 }); angler.flush(1);
      B.forEach((q, i) => { const y = floor(q.x, q.z) + q.y + Math.sin(t * 0.5 + q.a) * 1.2; balloons.set(i, AT.x + q.x, y, AT.z + q.z, q.a, { scale: q.s, rate: 1.4, phase: q.a, tint: q.c }); sc.sprites.move(q.halo, AT.x + q.x, y, AT.z + q.z); });
      balloons.flush(B.length);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
    });

    // ---- the rides carry whoever is on them
    // (the rides are drawn by the frame clock, which has been running since before the place was built: follow it)
    let T = 0, drawn = null;
    k.onLife((dt, t) => { drawn = t; });
    const carry = (p, from, to, sk, floorY) => { p[0] += to[0] - from[0]; p[1] += to[1] - from[1]; p[2] += to[2] - from[2]; if (p[1] < floorY) { p[1] = floorY; sk.v[1] = Math.max(sk.v[1], 0); } };
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; const was = T; T = drawn ?? T + dt; if (T < was || T - was > 0.5) return;
      if (!sk.foot?.swim || sk.v[1] > 3) return;
      const px = p[0] - AT.x, pz = p[2] - AT.z;
      for (let i = 0; i < WHEEL.n; i++) {
        const a = cabinAt(i, was, hub);
        if (Math.abs(px - a[0]) < 1.7 && Math.abs(pz - a[2]) < 1.8 && p[1] > a[1] - 3.0 && p[1] < a[1] - 0.8) { carry(p, a, cabinAt(i, T, hub), sk, cabinAt(i, T, hub)[1] - 2.15); return; }
      }
      for (let i = 0; i < CAROUSEL.n; i++) {
        const a = horseAt(i, was, cf), dx = px - a[0], dz = pz - a[2];
        if (dx * dx + dz * dz < 1.2 && p[1] > a[1] - 0.6 && p[1] < a[1] + 1.8) { carry(p, a, horseAt(i, T, cf), sk, horseAt(i, T, cf)[1] + 0.35); return; }
      }
    });
    shelter(k, k.r);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
defineChaos({
  id: 'dodgems', title: 'Runaway dodgems', sub: 'Keep your fins to yourself', secs: 22, where: ['funfair'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p; e.cars ||= []; e.next ??= 0.2; e.hit = Math.max(0, (e.hit || 0) - dt);
    const herd = troubleHerd(c, 'dodgems', bumperShape, 10);
    if ((e.next -= dt) <= 0 && e.t < e.secs - 4 && e.cars.length < 10) {
      e.next = 0.6 + c.rand() * 0.7;
      const a = c.rand() * TAU, v = 9 + c.rand() * 6;
      e.cars.push({ x: p[0] - Math.sin(a) * 34, z: p[2] - Math.cos(a) * 34, y: p[1] + (c.rand() - 0.6) * 2.4, a, v, age: 0, tint: BRIGHT[Math.floor(c.rand() * BRIGHT.length)] });
    }
    let n = 0;
    for (const q of e.cars) {
      q.age += dt;
      // they steer at you a little, and can be dodged
      const want = Math.atan2(p[0] - q.x, p[2] - q.z), d = ((want - q.a + 3 * Math.PI) % TAU) - Math.PI;
      if (Math.hypot(p[0] - q.x, p[2] - q.z) > 9) q.a += clamp(d, -0.6 * dt, 0.6 * dt);
      q.x += Math.sin(q.a) * q.v * dt; q.z += Math.cos(q.a) * q.v * dt; q.y += clamp(p[1] - 0.5 - q.y, -0.7 * dt, 0.7 * dt);
      if (e.hit <= 0 && Math.hypot(p[0] - q.x, p[2] - q.z) < 1.8 && Math.abs(p[1] - q.y - 0.4) < 1.6 && sk.foot?.swim) {
        e.hit = 1.1; sk.v[0] += Math.sin(q.a) * 8; sk.v[2] += Math.cos(q.a) * 8; sk.v[1] += 2; q.a += Math.PI * (0.7 + c.rand() * 0.6); c.sound('bonk', { kind: 'car' }); c.shake(0.35);
        c.toast(['Bonk!', 'Bumped!', 'Keep your fins in!', 'Dodge harder!'][Math.floor(c.rand() * 4)], 'back');
      }
      if (q.age < 9) herd.set(n++, q.x, q.y, q.z, q.a, { scale: Math.min(1, q.age * 3, (9 - q.age) * 3), tint: q.tint, roll: Math.sin(q.age * 9) * 0.08 });
    }
    e.cars = e.cars.filter((q) => q.age < 9); herd.flush(n);
  },
  end() {},
});
