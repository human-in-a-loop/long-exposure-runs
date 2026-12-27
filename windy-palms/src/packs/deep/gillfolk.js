// Gillfolk Village, population: yes. Coral huts with warm windows round a market square, a lantern tree, a shell lighthouse
// you can see from the edge of town, a three fish band in a clam, seahorses, and a great many neighbours with things to say.
import { definePlace, defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { MAT, SURF } from '../../world/materials.js';
import { mixCol } from '../../world/kit.js';
import { seabed } from '../../world/isle.js';
import { TAU, lerp, smoothstep, noise2 } from '../../core/math.js';
import { deepScene, floorDisc, troubleHerd, shelter, glowing, painted, SHINE, MOVE, limb, shapeLimb, blob, weed, neon, fishShape, school, swimSchool, face } from './drowned.js';

const AT = { x: 750, z: 2350 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
const CORALS = [0xff6a8a, 0xff9a4a, 0x2ec8b0, 0xa878f0, 0xf0d050, 0x58b0f0];
const LANTERNS = [0xc87820, 0xc04858, 0x30a880, 0x8868d8, 0xb8a828];

/** A branching coral, glowing at the tips. */
function coral(b, rand, x, y, z, size, colour, depth = 2, tips = true) {
  const branch = (p, dir, len, r, d) => {
    const bend = [(rand() - 0.5) * 0.5, 0.25, (rand() - 0.5) * 0.5], mid = [p[0] + dir[0] * len * 0.5, p[1] + dir[1] * len * 0.5, p[2] + dir[2] * len * 0.5], end = [p[0] + (dir[0] + bend[0]) * len, p[1] + (dir[1] + bend[1]) * len, p[2] + (dir[2] + bend[2]) * len];
    limb(b, [p, mid, end], r, r * 0.62, 5, { c: colour, mat: MAT.PAINT, surf: SURF.SOFT, solid: r > 0.3 });
    if (d <= 0) { if (tips) blob(b, ...end, r * 1.1, r * 1.1, r * 1.1, glowing(mixCol(colour, 0xffffff, 0.3), SHINE.PULSE), 5, 3); return; }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + rand() * 2, s = 0.55 + rand() * 0.35, n = [dir[0] + Math.cos(a) * s, dir[1] * 0.7 + 0.35, dir[2] + Math.sin(a) * s], l = Math.hypot(...n); branch(end, n.map((q) => q / l), len * 0.7, r * 0.58, d - 1); }
  };
  branch([x, y - 0.3, z], [0, 1, 0], size, size * 0.17, depth);
}
/** A ribbed shell fan: a scallop lying or standing, from a hinge at the origin, opening towards +Z. */
function fan(b, R, curve, colours, solid = false, ribs = 14) {
  const P = (i, t) => { const a = -1.5 + i / ribs * 3, r = t * R * (i % 2 ? 1.07 : 1); return [Math.sin(a) * r, Math.sin(t * Math.PI * 0.62) * curve * (i % 2 ? 1.12 : 1), Math.cos(a) * r]; };
  for (let i = 0; i < ribs; i++) for (let j = 0; j < 3; j++) { const t0 = j / 3, t1 = (j + 1) / 3; b.poly(j ? [P(i, t0), P(i + 1, t0), P(i + 1, t1), P(i, t1)] : [P(i, 0), P(i + 1, t1), P(i, t1)], painted(colours[i % colours.length], solid)); }
}
/** A round coral house: a dome with a door to the given heading, round windows and something growing on the roof. */
function hut(sc, rand, x, z, r, colour, yaw, { open = false, roof = true, tall = 1 } = {}) {
  const m = sc.m, y = bed(x, z) - 0.4, gap = open ? 0.62 : 0.42, H = r * 1.25 * tall;
  const profile = [[r, 0], [r * 1.07, H * 0.3], [r * 0.93, H * 0.62], [r * 0.6, H * 0.88], [r * 0.14, H]];
  m.at(x, y, z, () => {
    m.revolve(open ? profile.slice(0, 3) : profile, 13, { c: colour, mat: MAT.PAINT, surf: SURF.SOFT, solid: true }, { a0: yaw + gap, a1: yaw + TAU - gap, side: 'out' });
    if (!open) m.revolve([[r * 1.07, H * 0.3], [r * 0.93, H * 0.62], [r * 0.6, H * 0.88], [r * 0.14, H]], 5, { c: colour, mat: MAT.PAINT, surf: SURF.SOFT, solid: true }, { a0: yaw - gap, a1: yaw + gap, side: 'out' });
    else { const rim = (a) => [Math.sin(a) * r * 0.93, H * 0.62, Math.cos(a) * r * 0.93]; limb(m, Array.from({ length: 17 }, (_, i) => rim(yaw + gap + (TAU - 2 * gap) * i / 16)), 0.24, 0.24, 6, painted(mixCol(colour, 0xffffff, 0.35))); }
    // the door frame and the windows
    const at = (a, h, out = 1.01) => { const t = h / H, rr = t < 0.3 ? lerp(r, r * 1.07, t / 0.3) : t < 0.62 ? lerp(r * 1.07, r * 0.93, (t - 0.3) / 0.32) : lerp(r * 0.93, r * 0.6, (t - 0.62) / 0.26); return [Math.sin(a) * rr * out, h, Math.cos(a) * rr * out]; };
    limb(m, [at(yaw - gap, 0.2, 1.02), at(yaw - gap, H * 0.36, 1.03), at(yaw - gap * 0.55, H * 0.55, 1.03), at(yaw, H * 0.61, 1.03), at(yaw + gap * 0.55, H * 0.55, 1.03), at(yaw + gap, H * 0.36, 1.03), at(yaw + gap, 0.2, 1.02)], 0.2, 0.2, 6, painted(0xfff0d0));
    const win = (a, h, s) => { const c = at(a, h, 1.015), tx = Math.cos(a), tz = -Math.sin(a), ring = (rad, o) => Array.from({ length: 10 }, (_, i) => { const q = i / 10 * TAU; return [c[0] + tx * Math.cos(q) * rad + Math.sin(a) * o, c[1] + Math.sin(q) * rad, c[2] + tz * Math.cos(q) * rad + Math.cos(a) * o]; }); m.poly(ring(s * 1.35, 0.03), painted(0xfff0d0)); m.poly(ring(s, 0.08), glowing(0xb07c28, 32 + Math.floor(rand() * 223))); };
    for (const a of [1.25, -1.25, 2.6, -2.6]) if (rand() < 0.8) win(yaw + a, H * (0.3 + rand() * 0.18), r * 0.13 + rand() * 0.12);
    // inside, a lamp on the floor
    blob(m, -Math.sin(yaw) * r * 0.4, 1.2, -Math.cos(yaw) * r * 0.4, 0.34, 0.42, 0.34, glowing(0xc08838, SHINE.PULSE), 7, 5);
    if (roof && !open) coral(m, rand, 0, H - 0.2, 0, r * 0.45, CORALS[Math.floor(rand() * 6)], 1);
  });
  sc.halo(x + Math.sin(yaw) * r * 1.15, y + H * 0.66, z + Math.cos(yaw) * r * 1.15, 1.1, 0xffc060, 0.55);
}
/** A market stall with a scalloped awning, facing the heading yaw (degrees), with wares. */
function stall(sc, rand, x, z, yaw, colours, wares) {
  const m = sc.m, y = bed(x, z) - 0.1;
  m.at(x, y, z, yaw, () => {
    for (const e of [-1, 1]) { limb(m, [[e * 1.7, 0, -1.1], [e * 1.7, 3.1, -1.1]], 0.11, 0.09, 5, painted(0xd8c8a0, true)); limb(m, [[e * 1.7, 0, 0.9], [e * 1.7, 2.5, 0.9]], 0.11, 0.09, 5, painted(0xd8c8a0, true)); }
    m.box(-1.8, 0, 0.45, 1.8, 1.05, 1.15, { c: 0xc89868, mat: MAT.WOOD, surf: SURF.WOOD, solid: true }, { faces: 'xXYzZ' });
    for (let i = 0; i < 8; i++) { const x0 = -2 + i * 0.5, x1 = x0 + 0.5, c = colours[i % colours.length]; m.poly([[x0, 3.3, -1.25], [x0, 2.6, 1.35], [x1, 2.6, 1.35], [x1, 3.3, -1.25]], painted(c)); m.poly([[x0, 2.6, 1.35], [(x0 + x1) / 2, 2.25, 1.4], [x1, 2.6, 1.35]], painted(c)); }
    for (let i = 0; i < 9; i++) {
      const u = -1.4 + i * 0.35, v = 0.72 + (i % 2) * 0.22;
      if (wares === 'cakes') { m.cyl(u, 1.05, v, 0.17, 1.16, 0.17, 8, painted(0x6a9a3a), { cap: true }); blob(m, u, 1.2, v, 0.07, 0.06, 0.07, glowing(0xc04858), 5, 3); }
      else if (wares === 'pearls') blob(m, u, 1.17 + (i % 3 ? 0 : 0.06), v, 0.13, 0.13, 0.13, glowing([0xb8a8c8, 0x90b8d0, 0xd0a0b0][i % 3], SHINE.TWINKLE), 6, 4);
      else if (wares === 'hats') { m.cyl(u, 1.05, v, 0.24, 1.09, 0.24, 9, painted(colours[i % 2])); m.cyl(u, 1.09, v, 0.14, 1.34, 0.11, 9, painted(CORALS[i % 6])); }
      else blob(m, u, 1.24, v, 0.14, 0.18, 0.14, glowing(0x40a0b8, SHINE.TWINKLE), 7, 5);
    }
    const w = m.pt(0, 2.7, 0.4); sc.halo(w[0] - AT.x, w[1], w[2] - AT.z, 1.2, 0xffc060, 0.6); blob(m, 0, 2.75, 0.4, 0.2, 0.26, 0.2, glowing(0xc08030), 7, 5);
  });
}

// ------------------------------------------------------------------------------------------------ the people
/**
 * One of the gillfolk, about 1.9 m, facing +Z: upright, a fish's tail instead of legs. Slot 1 = skin.
 * Draw with { hip: 0.78, wing: 1.3 } so that the tail waves and the arms swing.
 */
function gillfolk({ belly = 0xf6e8c8, fin = 0xf0d8a0, wear = null, arms = 'down', colour = null, into = null, still = false } = {}) {
  const s = into || new Shape({ gloss: 0.6 }), ARM = still ? 0 : MOVE.DRUM, skin = colour === null ? { slot: 1, c: 0xffffff } : { c: colour }, dim = { ...skin };
  s.with({ part: MOVE.TENTACLE, ...dim }, () => shapeLimb(s, [[0, 0.82, -0.02], [0, 0.55, -0.1], [0, 0.34, -0.2], [0, 0.18, -0.36]], 0.27, 0.07, 6));
  s.with({ part: MOVE.TENTACLE, c: fin }, () => { s.leaf([[0, 0.2, -0.36], [-0.44, 0.02, -0.56], [-0.1, 0.1, -0.5]]); s.leaf([[0, 0.2, -0.36], [0.44, 0.02, -0.56], [0.1, 0.1, -0.5]]); });
  s.with(skin, () => { s.at(0, 1.05, 0, () => s.ball(0.4, 0.46, 0.31, 9, 6)); s.at(0, 1.62, 0.04, () => s.ball(0.43, 0.38, 0.38, 11, 7)); });
  s.with({ c: belly }, () => s.at(0, 0.98, 0.11, () => s.ball(0.28, 0.36, 0.24, 8, 5)));
  s.with({ c: fin }, () => { s.leaf([[0, 1.94, 0.18], [0, 2.3, -0.06], [0, 2.02, -0.16], [0, 2.14, -0.4], [0, 1.72, -0.34]]); for (const e of [-1, 1]) s.leaf([[e * 0.4, 1.7, -0.04], [e * 0.68, 1.82, -0.2], [e * 0.58, 1.56, -0.2], [e * 0.66, 1.42, -0.18], [e * 0.38, 1.5, -0.02]]); });
  for (const e of [-1, 1]) {
    s.with({ c: 0xfff8ee, lamp: LAMP.ALWAYS }, () => s.at(e * 0.2, 1.74, 0.34, () => s.ball(0.13, 0.14, 0.09, 7, 5)));
    s.with({ c: 0x181420 }, () => s.at(e * 0.2, 1.73, 0.43, () => s.ball(0.055, 0.065, 0.03, 5, 3)));
    const hand = arms === 'forward' ? [e * 0.34, 1.2, 0.72] : arms === 'up' ? [e * 0.66, 1.78, 0.2] : [e * 0.56, 0.82, 0.26], elbow = arms === 'forward' ? [e * 0.48, 1.12, 0.34] : arms === 'up' ? [e * 0.66, 1.3, 0.08] : [e * 0.56, 1.06, 0.04];
    s.with({ part: ARM, ...skin }, () => shapeLimb(s, [[e * 0.34, 1.3, 0], elbow, hand], 0.1, 0.07, 4));
    s.with({ part: ARM, c: fin }, () => s.at(...hand, () => s.ball(0.11, 0.13, 0.08, 5, 3)));
  }
  s.with({ c: 0xd86078 }, () => s.at(0, 1.5, 0.39, () => s.ball(0.14, 0.055, 0.06, 6, 3)));
  if (wear) wear(s);
  return s;
}
const topHat = (s) => { s.with({ c: 0x1c2040 }, () => { s.cyl(1.93, 1.99, 0.42, 0.42, 14); s.cyl(1.99, 2.5, 0.27, 0.29, 14); }); s.with({ c: 0xe84a5a }, () => { s.cyl(2.0, 2.1, 0.285, 0.29, 14, { caps: false }); s.rod([-0.34, 1.34, 0.22], [0.3, 0.74, 0.3], 0.07); }); s.with({ c: 0xffd23f, lamp: LAMP.ALWAYS }, () => s.at(0.08, 0.98, 0.36, () => s.ball(0.1, 0.1, 0.04, 9, 5))); };
const chefHat = (s) => { s.with({ c: 0xfafaf4 }, () => { s.cyl(1.93, 2.18, 0.25, 0.27, 12); s.at(0, 2.26, 0, () => s.ball(0.36, 0.18, 0.36, 12, 6)); s.box(-0.3, 0.64, 0.24, 0.3, 1.24, 0.37); }); };
const moustache = (s) => { s.with({ c: 0x302028 }, () => { for (const e of [-1, 1]) { s.rod([0, 1.57, 0.43], [e * 0.24, 1.52, 0.4], 0.045); s.rod([e * 0.24, 1.52, 0.4], [e * 0.34, 1.62, 0.34], 0.03); } }); s.with({ c: 0xc8d0e0, gloss: 1 }, () => { s.rod([0.5, 0.8, 0.3], [0.74, 1.12, 0.36], 0.025); s.rod([0.74, 0.8, 0.3], [0.5, 1.12, 0.36], 0.025); }); };
const bowTie = (s) => { s.with({ c: 0xe84a5a }, () => { for (const e of [-1, 1]) s.leaf([[0, 1.3, 0.34], [e * 0.2, 1.4, 0.32], [e * 0.2, 1.2, 0.33]]); s.at(0, 1.3, 0.35, () => s.ball(0.055, 0.055, 0.04, 6, 4)); }); };
const conch = (s) => { bowTie(s); for (let i = 0; i < 9; i++) { const t = i / 8; s.with({ c: i % 2 ? 0xf8d8b0 : 0xf0a888 }, () => s.at(Math.sin(t * 7) * 0.1 * t, 1.44 - t * 0.24 + Math.cos(t * 7) * 0.08 * t, 0.56 + t * 0.62, () => s.ball(0.07 + t * 0.2, 0.07 + t * 0.2, 0.08 + t * 0.07, 9, 5))); } };
const sticks = (s) => { bowTie(s); s.with({ part: MOVE.DRUM, c: 0xf0e0b0 }, () => { for (const e of [-1, 1]) { s.rod([e * 0.34, 1.2, 0.72], [e * 0.3, 1.34, 1.2], 0.04); s.at(e * 0.3, 1.34, 1.2, () => s.ball(0.09, 0.09, 0.09, 6, 4)); } }); };
/** The band, all three drawn as one: the clam drum, the conch (who is the Maestro) and the harp, side by side along x. */
function band() {
  const s = new Shape({ gloss: 0.6 }), play = (x, o) => s.at(x, 0, 0, { sx: 1.22, sy: 1.22, sz: 1.22 }, () => gillfolk({ into: s, arms: 'forward', ...o }));
  play(-2.7, { wear: sticks, fin: 0x80e0c0, colour: 0xe86a7a }); play(0, { wear: conch, fin: 0xffc080, colour: 0x66b8e8, still: true }); play(2.7, { wear: bowTie, fin: 0xf0a0d0, colour: 0x6ac86a });
  return s;
}
function seahorse() {
  const s = new Shape({ gloss: 0.75, slot: 1 });
  s.at(0, 1.56, 0.08, () => s.ball(0.21, 0.22, 0.24, 8, 5));
  shapeLimb(s, [[0, 1.5, 0.22], [0, 1.42, 0.44], [0, 1.37, 0.66]], 0.085, 0.06, 5);
  shapeLimb(s, [[0, 1.46, 0.02], [0, 1.2, 0.1], [0, 0.95, 0.12], [0, 0.66, -0.01]], 0.17, 0.12, 5);
  s.at(0, 1.02, 0.14, () => s.ball(0.2, 0.3, 0.22, 8, 5));
  shapeLimb(s, [[0, 0.68, -0.01], [0, 0.44, -0.12], [0, 0.22, -0.02], [0, 0.18, 0.18], [0, 0.32, 0.26], [0, 0.42, 0.16]], 0.12, 0.03, 4);
  s.with({ part: MOVE.UNDULATE, slot: 0, c: 0xfff0b0 }, () => { s.leaf([[0, 1.18, -0.02], [0, 1.1, -0.38], [0, 0.94, -0.3], [0, 0.82, -0.36], [0, 0.78, -0.04]]); });
  s.with({ slot: 0, c: 0xfff0b0 }, () => { for (let i = 0; i < 4; i++) s.leaf([[0, 1.74 - i * 0.12, -0.02 - i * 0.03], [0, 1.86 - i * 0.14, -0.2 - i * 0.02], [0, 1.66 - i * 0.12, -0.08 - i * 0.02]]); });
  for (const e of [-1, 1]) { s.with({ slot: 0, c: 0xfff8ea, lamp: LAMP.ALWAYS }, () => s.at(e * 0.17, 1.62, 0.2, () => s.ball(0.07, 0.08, 0.07, 6, 4))); s.with({ slot: 0, c: 0x181420 }, () => s.at(e * 0.225, 1.62, 0.23, () => s.ball(0.03, 0.04, 0.035, 5, 3))); }
  s.with({ slot: 0, c: 0xffd23f, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 3; i++) s.at(0, 1.18 - i * 0.18, 0.345 - (i > 1 ? 0.03 : 0), () => s.ball(0.04, 0.04, 0.025, 4, 3)); });
  return s;
}
/** A musical note, for the band to fill the water with. Slot 1 = colour. */
function note() {
  const s = new Shape({ lamp: LAMP.ALWAYS, slot: 1 });
  s.at(0, 0, 0, { roll: 0.3 }, () => s.ball(0.2, 0.15, 0.1, 8, 5));
  s.box(0.13, 0.02, -0.03, 0.19, 0.8, 0.03);
  s.leaf([[0.19, 0.8, 0], [0.46, 0.6, 0], [0.42, 0.34, 0], [0.4, 0.56, 0], [0.19, 0.62, 0]]);
  return s;
}

export const GILLFOLK = definePlace({
  id: 'gillfolk', name: 'Gillfolk Village', sub: 'Friendly neighbours with fins', tag: 'Fish folk village', kind: 'deep',
  x: AT.x, z: AT.z, r: 140, look: ['#2a8a88', '#ff9a6a'], chaos: [],
  dives: [
    { id: 'gillfolk', name: 'Gillfolk Village', desc: 'Coral huts, a market, a band in a clam and neighbours who chat', x: 5, z: -62, y: bed(5, -62) + 17, yaw: -0.07 },
    { id: 'gillfolk-light', name: 'Gilltown lighthouse', desc: 'The top of the great shell, looking down on the village', x: 30, z: 2, y: bed(24, 22) + 30, yaw: -0.3 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand;
    floorDisc(sc, k, k.r + 80, { rings: 28, spokes: 48, colour: (x, z, c) => { const d = Math.hypot(x, z - 2); return d < 17 ? mixCol(0x8a7a90, 0x9a8a78, noise2(x / 3, z / 3)) : mixCol(c, 0x3a6a70, 0.35 + 0.35 * smoothstep(0.45, 0.75, noise2(x / 21, z / 21))); } });

    // ---- paths of glow pebbles
    const path = (pts, c) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.6); for (let j = 0; j < n; j++) for (const e of [-1, 1]) { const t = j / n, x = lerp(ax, bx, t) - (bz - az) / L * e * 1.7 + rand() * 0.3, z = lerp(az, bz, t) + (bx - ax) / L * e * 1.7 + rand() * 0.3, y = bed(x, z) + 0.12, r = 0.2 + rand() * 0.14; m.poly(Array.from({ length: 6 }, (_, q) => [x + Math.cos(q / 6 * TAU) * r, y, z + Math.sin(q / 6 * TAU) * r]), glowing(c, SHINE.PULSE)); } } };
    path([[0, -58], [0, -36], [1, -18], [0, -14]], 0x58c8b0); path([[14, 6], [20, 14], [23, 18]], 0xc89850); path([[-12, 12], [-17, 17]], 0xc87888); path([[10, -12], [22, -18], [28, -16]], 0x9888e0); path([[2, 18], [1, 30]], 0x58c8b0);

    // ---- the way in: a coral arch with the name over it
    const ay = Math.min(bed(-7, -36), bed(7, -36)) - 0.4;
    limb(m, Array.from({ length: 19 }, (_, i) => { const t = i / 18 * Math.PI; return [-Math.cos(t) * 7, ay + Math.sin(t) * 9.5, -36]; }), 0.8, 0.8, 9, { c: 0xff7a8a, mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
    for (let i = 1; i < 12; i++) { const t = i / 12 * Math.PI; if (Math.abs(t - Math.PI / 2) < 0.5) continue; coral(m, rand, -Math.cos(t) * 7.4, ay + Math.sin(t) * 9.9, -36, 1 + rand() * 0.6, CORALS[i % 6], 1); }
    m.at(0, ay + 10.6, -36, () => neon(m, 'GILLTOWN', 0.16, 0x9ffff0, 0x25405a));
    for (const e of [-1, 1]) { blob(m, e * 4, ay + 6.6, -36, 0.5, 0.66, 0.5, glowing(0xc87820), 9, 6); limb(m, [[e * 4, ay + 7.2, -36], [e * 4.6, ay + 7.9, -36]], 0.05, 0.05, 3, painted(0x6a5a4a)); sc.halo(e * 4, ay + 6.6, -36, 2.4, 0xffb040, 0.75); }

    // ---- the lantern tree
    const tx = 0, tz = 9, ty = bed(tx, tz) - 0.3, ends = [];
    limb(m, [[tx, ty, tz], [tx + 0.6, ty + 4.5, tz + 0.2], [tx - 0.3, ty + 9, tz - 0.2]], 1.6, 1.05, 10, { c: 0xe8607a, mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + 0.2, R = 6.5 + rand() * 3, h = 12 + (i % 3) * 3.2, pts = [[tx - 0.3, ty + 7.5 + (i % 2), tz], [tx + Math.cos(a) * R * 0.45, ty + h - 1.6, tz + Math.sin(a) * R * 0.45], [tx + Math.cos(a) * R, ty + h, tz + Math.sin(a) * R]];
      limb(m, pts, 0.7, 0.28, 7, { c: CORALS[i % 2 ? 0 : 1], mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
      for (let j = 0; j < 3; j++) { const q = a + (j - 1) * 0.9, e = [pts[2][0] + Math.cos(q) * 2, pts[2][1] + 1.6 + (j === 1 ? 1.2 : 0), pts[2][2] + Math.sin(q) * 2]; limb(m, [pts[2], [(pts[2][0] + e[0]) / 2, (pts[2][1] + e[1]) / 2 + 0.2, (pts[2][2] + e[2]) / 2], e], 0.24, 0.14, 5, painted(CORALS[i % 2 ? 0 : 1])); blob(m, ...e, 0.26, 0.26, 0.26, glowing(0x48b8a0, SHINE.PULSE), 6, 4); }
      ends.push(pts[2]);
    }
    ends.forEach((e, i) => { const drop = 2 + (i % 3) * 1.2, y = e[1] - drop, c = LANTERNS[i % 5]; limb(m, [e, [e[0], y + 0.6, e[2]]], 0.035, 0.035, 3, painted(0x6a5a4a)); blob(m, e[0], y, e[2], 0.55, 0.7, 0.55, glowing(c, SHINE.PULSE), 9, 6); sc.halo(e[0], y, e[2], 2.4, c, 0.8); });
    sc.light(tx, ty + 9, tz - 5, 0xffb070, 24, 1.25); sc.halo(tx, ty + 15, tz, 7, 0xff9090, 0.25);
    // a bench round its roots
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = tx + Math.cos(a) * 3.3, z = tz + Math.sin(a) * 3.3, y = bed(x, z); m.at(x, y, z, -a * 180 / Math.PI + 90, () => m.box(-0.85, 0, -0.35, 0.85, 0.55, 0.35, { c: 0xd8b888, mat: MAT.WOOD, surf: SURF.WOOD, solid: true })); }

    // ---- strings of lanterns round the square
    const posts = [[-13, -11], [-1, -15], [12, -12], [17, 4], [10, 17], [-9, 18], [-15, 6]].map(([x, z]) => ({ x, z, y: bed(x, z) }));
    for (const q of posts) limb(m, [[q.x, q.y - 0.2, q.z], [q.x, q.y + 7, q.z]], 0.16, 0.1, 6, painted(0x7a6a8a, true));
    let li = 0;
    for (let i = 0; i < posts.length; i++) {
      const A = posts[i], B = posts[(i + 1) % posts.length]; if (i === 0) continue;                                  // the way in is left clear
      const pts = Array.from({ length: 9 }, (_, j) => { const t = j / 8; return [lerp(A.x, B.x, t), lerp(A.y, B.y, t) + 7 - Math.sin(t * Math.PI) * 1.5, lerp(A.z, B.z, t)]; });
      limb(m, pts, 0.04, 0.04, 3, painted(0x8a7a6a));
      for (let j = 1; j < 8; j++) { const p = pts[j], c = LANTERNS[li++ % 5]; blob(m, p[0], p[1] - 0.34, p[2], 0.22, 0.3, 0.22, glowing(c, li % 3 ? SHINE.STEADY : SHINE.PULSE), 6, 4); if (li % 3 === 0) sc.halo(p[0], p[1] - 0.34, p[2], 1.1, c, 0.65); }
    }

    // ---- the lighthouse: a great turret shell with a lamp in its tip
    const lx = 24, lz = 23, ly = bed(lx, lz) - 0.8;
    const helix = Array.from({ length: 97 }, (_, i) => { const t = i / 96, a = t * TAU * 5.5, R = 3.6 * (1 - t) + 0.35; return [lx + Math.cos(a) * R, ly + 1.8 + 22 * (1 - (1 - t) ** 1.35), lz + Math.sin(a) * R]; });
    limb(m, helix.slice(0, 49), 3.0, 1.85, 10, { c: 0xf2c8a0, mat: MAT.PAINT, surf: SURF.SOFT, solid: true }); limb(m, helix.slice(48), 1.85, 0.5, 9, { c: 0xf6dcc0, mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
    limb(m, helix.slice(3, 92).map((p, i) => { const t = (i + 3) / 96, dx = p[0] - lx, dz = p[2] - lz, d = Math.hypot(dx, dz), r = lerp(3.0, 0.5, t); return [p[0] + dx / d * r * 0.93, p[1] + r * 0.36, p[2] + dz / d * r * 0.93]; }), 0.3, 0.08, 4, painted(0xe0785a));
    for (let i = 4; i < 84; i += 5) { const t = i / 96, p = helix[i], dx = p[0] - lx, dz = p[2] - lz, d = Math.hypot(dx, dz), r = lerp(3.0, 0.5, t) * 1.0; blob(m, p[0] + dx / d * r, p[1] - r * 0.12, p[2] + dz / d * r, r * 0.2 + 0.08, r * 0.26 + 0.08, r * 0.2 + 0.08, glowing(0xb07c28, 32 + ((i * 37) % 223)), 6, 4); }
    const top = ly + 24.2;
    m.cyl(lx, top - 0.5, lz, 1.5, top, 1.5, 12, painted(0xe0785a, true), { base: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; limb(m, [[lx + Math.cos(a) * 1.3, top, lz + Math.sin(a) * 1.3], [lx + Math.cos(a) * 1.3, top + 2.6, lz + Math.sin(a) * 1.3]], 0.09, 0.09, 4, painted(0xffe0c0)); }
    blob(m, lx, top + 1.3, lz, 0.8, 0.95, 0.8, glowing(0xd8c890, SHINE.PULSE), 12, 8); m.cyl(lx, top + 2.6, lz, 1.7, top + 3.5, 0.3, 12, painted(0xe0785a), { base: true }); blob(m, lx, top + 3.7, lz, 0.3, 0.3, 0.3, glowing(0xc04858, SHINE.BLINK), 7, 5);
    const lantern = sc.halo(lx, top + 1.3, lz, 5.5, 0xfff0b0, 0.9);
    sc.light(lx - 3, top + 1, lz - 3, 0xffe8a0, 26, 1.1);
    sc.gold('light', lx, top + 5.2, lz);
    // its beam, going round
    const sweep = sc.sprites.n; for (let i = 0; i < 14; i++) sc.halo(lx, top + 1.3, lz, 0.6 + i * 0.3, 0xfff0b0, 0.5 - i * 0.025);

    // ---- houses
    const face0 = (x, z) => Math.atan2(-x, 2 - z);
    for (const [x, z, r, c, o] of [[-28, -16, 4.2, 0x2ab0a0, {}], [-33, 3, 3.6, 0xf08a50, {}], [-30, 22, 4.6, 0xd86090, { tall: 1.3 }], [-14, 31, 3.8, 0x8870d0, {}], [1, 36, 4.4, 0xe8b848, {}], [15, 33, 3.2, 0x48a0d8, {}], [32, 7, 4.0, 0x2ab0a0, { tall: 1.25 }], [18, -30, 3.4, 0xd86090, {}], [-15, -29, 3.6, 0xe8b848, {}], [-44, -28, 3.2, 0x8870d0, {}], [45, -4, 3.4, 0xf08a50, {}], [-4, 52, 3.6, 0x48a0d8, {}], [40, 38, 3.0, 0xf08a50, {}], [-46, 20, 3.0, 0xe8b848, {}]]) hut(sc, rand, x, z, r, c, face0(x, z), o);
    // the mayor's, which has no roof on account of the hat
    const mx = -20, mz = 20; hut(sc, rand, mx, mz, 5.2, 0xc05a70, face0(mx, mz), { open: true });
    const my = bed(mx, mz); m.at(mx, my, mz, () => { m.cyl(0, -0.2, 0, 1.0, 0.9, 1.0, 12, { c: 0xd8b888, mat: MAT.WOOD, surf: SURF.WOOD, solid: true }, { cap: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; blob(m, Math.cos(a) * 0.62, 1.0, Math.sin(a) * 0.62, 0.14, 0.1, 0.14, glowing([0xc04858, 0x30a880, 0xb8a828][i % 3], SHINE.TWINKLE), 5, 3); } });
    sc.gold('mayor', mx, my + 2.3, mz); sc.light(mx, my + 2.8, mz, 0xffc070, 9, 1.0);
    // the barber's pole
    const bx = 29, bz = -15, byy = bed(bx, bz); hut(sc, rand, bx + 4, bz - 3, 3.4, 0x7ac0c8, face0(bx + 4, bz - 3), { roof: false });
    for (let i = 0; i < 12; i++) m.cyl(bx, byy + i * 0.34, bz, 0.3, byy + (i + 1) * 0.34, 0.3, 9, i % 3 === 0 ? glowing(0xc04858) : i % 3 === 1 ? painted(0xf8f4ee) : glowing(0x3868c0), { base: false }); blob(m, bx, byy + 4.4, bz, 0.42, 0.42, 0.42, glowing(0xc89850, SHINE.PULSE), 8, 5); sc.halo(bx, byy + 4.4, bz, 1.6, 0xffd070, 0.7);

    // ---- the market
    stall(sc, rand, 13, -7, -62, [0xf05a6a, 0xf8f0e0], 'cakes'); stall(sc, rand, 15, 5, -102, [0x2ab0a0, 0xf8f0e0], 'pearls'); stall(sc, rand, 9, -16, -25, [0xf0a030, 0x8a5ac8], 'hats'); stall(sc, rand, -10, -13, 38, [0x58a0e8, 0xf8f0e0], 'bubbles');
    sc.light(12, bed(12, -5) + 3.4, -6, 0xffc060, 12, 1.0);
    sc.bubbles(-10, bed(-10, -13) + 1.6, -13, { n: 14, span: 20, speed: 1.8, r: 0.18 });

    // ---- the bandstand: a clam with the lid up
    const sx = -16, sz = 0, sy = bed(sx, sz), yawB = 96;
    m.at(sx, sy, sz, yawB, () => {
      m.cyl(0, -1, 0, 6.2, 0.6, 5.8, 20, { c: 0xc8a8d8, mat: MAT.PAINT, surf: SURF.SOFT, solid: true }, { cap: true });
      m.at(0, 0.4, -3.8, () => m.tilt(-74, 0, () => fan(m, 9.5, 1.7, [0xf0b8d0, 0xd890c0], true)));
      for (let i = 0; i < 17; i++) { const a = -1.5 + i * 0.1875, p = [Math.sin(a) * 6.2, 0.62, Math.cos(a) * 6.2 * 0.9]; blob(m, p[0], p[1], p[2], 0.17, 0.14, 0.17, glowing(LANTERNS[i % 5], SHINE.PULSE), 5, 3); }
      // the clam drum and the kelp harp
      m.at(-2.4, 0.6, 1.5, () => { m.cyl(0, 0, 0, 0.75, 1.0, 0.9, 12, painted(0x8a5ac8)); m.cyl(0, 1.0, 0, 0.95, 1.14, 0.95, 12, painted(0xfff0d8), { cap: true }); m.cyl(0, 0.3, 0, 0.82, 0.42, 0.84, 12, glowing(0x48b8a0, SHINE.PULSE)); });
      m.at(3.0, 0.6, 0.9, -30, () => { const frame = painted(0x2a7a50); limb(m, [[-0.7, 0, 0], [-0.85, 1.6, 0], [-0.3, 2.9, 0], [0.5, 2.7, 0], [0.85, 2.1, 0]], 0.13, 0.08, 6, frame); limb(m, [[-0.7, 0.1, 0], [0.85, 2.1, 0]], 0.12, 0.1, 6, frame); for (let i = 0; i < 7; i++) { const t = (i + 1) / 8, x = lerp(-0.7, 0.85, t), y0 = lerp(0.1, 2.1, t), y1 = 2.5 + Math.sin(t * Math.PI) * 0.35; limb(m, [[x, y0, 0], [x, y1, 0]], 0.018, 0.018, 3, glowing(0x80e0c0, SHINE.TWINKLE)); } });
      const w = m.pt(0, 5.5, -2.4); sc.light(w[0] - AT.x, w[1], w[2] - AT.z, 0xd8a0ff, 13, 1.0); sc.halo(w[0] - AT.x, w[1] + 2.4, w[2] - AT.z - 0.5, 5, 0xd090e0, 0.25);
    });
    const onStage = (x, z) => { const a = yawB * Math.PI / 180; return [sx + x * Math.cos(a) + z * Math.sin(a), sz + z * Math.cos(a) - x * Math.sin(a)]; };
    // and a small clam beside it, holding on to a donut
    const [cx, cz] = onStage(8.4, 1.5), cy = bed(cx, cz);
    m.at(cx, cy, cz, yawB, () => { m.at(0, 0.5, -1.2, () => { fan(m, 2.4, -0.5, [0xf0e0b0, 0xe0c088], true, 10); m.tilt(-66, 0, () => fan(m, 2.4, 0.5, [0xf0e0b0, 0xe0c088], false, 10)); }); blob(m, 0, 0.45, 0.1, 0.34, 0.3, 0.34, glowing(0xc8b8c8, SHINE.PULSE), 9, 6); });
    sc.gold('clam', cx, cy + 1.6, cz);

    // ---- the garden round the edges
    for (let i = 0; i < 32; i++) { const a = rand() * TAU, d = 26 + rand() * 46, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 6 && z < -20) continue; coral(m, rand, x, bed(x, z), z, 0.9 + rand() * 1.9, CORALS[i % 6], 1, i % 2 === 0); }
    for (let i = 0; i < 70; i++) { const a = rand() * TAU, d = 20 + rand() * 66, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 5 && z < -16) continue; weed(m, rand, x, bed(x, z) - 0.2, z, 2 + rand() * 5, i % 2 ? 0x2f9a6a : 0x9a9a3a, 3); }
    for (let i = 0; i < 30; i++) { const a = rand() * TAU, d = 40 + rand() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d; blob(m, x, bed(x, z), z, 1.5 + rand() * 3, 0.8 + rand() * 2.4, 1.5 + rand() * 3, painted(0x4a5070, true), 7, 4); }

    // ---- neighbours with names
    const who = (x, z, shape, tint, opts, name, lines, r = 3.6, lift = 0.15) => {
      const herd = sc.herd(shape, 1, { name: name.toLowerCase().replaceAll(' ', '-'), hip: 0.78, wing: 1.3, ...opts }), y = bed(x, z) + lift;
      k.talk({ p: [x, y - 0.1, z], name, lines, r });
      return { herd, x, z, y, tint };
    };
    const folk = [
      who(-9, 13, gillfolk({ fin: 0xffd23f, wear: topHat }), 0x6ac8a0, {}, 'Mayor Gulpington', ['Welcome to Gilltown! Population: yes.', 'I have been Mayor for eleven tides. Nobody else wanted the hat.', 'There is a golden doughnut at my house. Do mind the ceiling. There is no ceiling.', 'We had a village clock once. It went soggy.', 'Vote for me. I am the only one standing. The rest float.']),
      who(9.6, -8.6, gillfolk({ wear: chefHat }), 0xf29a6a, {}, 'Baker Brine', ['Kelp cakes! Fresh this morning. It is always morning somewhere.', 'The secret ingredient is more kelp.', 'I tried baking bread down here once. It left.', 'Try the sea sponge cake. It tries you back.']),
      who(25.6, -13.4, gillfolk({ wear: moustache, fin: 0xc8a0f0 }), 0x8a9af0, {}, 'Snips the Barber', ['I cut fins. Badly.', 'Just a little off the top? Too late.', 'Nobody has ever come back for a second haircut. That is how good they are.', 'You have hair! Sit down. Sit DOWN.']),
    ];
    let pipU = 0;
    const py = bed(4, -20) + 1.2; k.talk({ p: [4, py - 0.3, -20], name: 'Pip', r: 4.5, lines: ['Are you a skateboard fish?', 'I am practising my bubbles. Watch. Blub.', 'Mum says I must not go up to the sky. Is it soggy up there?', 'The lighthouse has a doughnut on it. I can see it from my bed.', 'When I grow up I want to be a bigger fish.'] });
    const pipTalk = k.talks[k.talks.length - 1];
    // the band
    const [bx0, bz0] = onStage(0.3, -0.3), stageY = sy + 0.62, byaw = yawB * Math.PI / 180;
    const players = sc.herd(band(), 1, { name: 'band', hip: 0.95, wing: 1.59 });
    const [fx, fz] = onStage(0.3, 2.2); k.talk({ p: [fx, stageY - 0.1, fz], name: 'Maestro Finn', r: 4.2, lines: ['We know three songs. Two of them are the same song.', 'The clam drum is tuned to low tide.', 'Clap along! You have hands. Show off.', 'The small clam by the stage has a doughnut. It will not say why.'] });
    const notes = sc.herd(note(), 14, { name: 'notes' });

    // ---- neighbours without, out for a stroll
    const SKINS = [0x59c8b0, 0xf28c6a, 0x8a9af0, 0xf0c85a, 0xd87ac8, 0x6ac86a, 0xe86a7a, 0x66b8e8];
    const strollers = sc.herd(gillfolk({ fin: 0xffe0a0 }), 19, { name: 'villagers', hip: 0.78, wing: 1.3 });
    const WALK = [[0, 2, 11.5, 0.07], [0, 2, 11, -0.06], [0, -20, 4, 0.14], [-20, -8, 6, 0.1], [20, -20, 5, -0.12], [8, 26, 6, 0.09], [-24, 12, 4, -0.13], [28, 14, 7, 0.08], [0, 2, 24, 0.035], [0, 2, 26, -0.03], [-8, -26, 5, 0.11], [22, 30, 5, 0.12]].map(([x, z, r, w], i) => ({ x, z, r, w, a: i * 1.9, tint: SKINS[i % 8], s: 0.8 + (i % 4) * 0.1 }));
    const SHOP = [[11.4, -5, 13, -7], [12.6, 4, 15, 5], [13, 7, 15, 5], [7.4, -13, 9, -16], [-8.4, -10.6, -10, -13], [-6, 3, -16, 0]].map(([x, z, ax, az], i) => ({ x, z, yaw: Math.atan2(ax - x, az - z), y: bed(x, z) + 0.15, tint: SKINS[(i + 3) % 8] }));
    // ---- seahorses: a few at the rail by the arch, a few out for a canter
    const hitch = bed(12, -27);
    limb(m, [[9, hitch + 1.1, -27], [15, bed(15, -27) + 1.1, -27]], 0.12, 0.12, 6, painted(0xd8c8a0, true)); for (const x of [9, 12, 15]) limb(m, [[x, bed(x, -27) - 0.2, -27], [x, bed(x, -27) + 1.15, -27]], 0.14, 0.12, 6, painted(0xd8c8a0, true));
    const horses = sc.herd(seahorse(), 15, { name: 'seahorses', tail: 0 });
    const HORSE = [0xffb040, 0xff6a90, 0x50d0c0, 0xb080ff, 0x80d860];
    const fish = sc.herd(fishShape(), 24, { name: 'gill-fish', tail: -0.3 });
    const shoal = school(rand, 24, AT.x, ty + 16, AT.z + tz, { r: [8, 14], tall: 7, w: [0.2, 0.32], tints: [0xffd23f, 0xff8ab0, 0x9dffc8, 0x8ad0ff], scale: [0.35, 0.65] });
    sc.plankton(130, 80, 1, 34, [0x9ffff0, 0xffd8a0, 0xffa8c8]);

    sc.onLife((dt, t, c) => {
      for (const q of folk) { const yaw = face(k, c, q.x, q.z); q.herd.set(0, AT.x + q.x, q.y + Math.sin(t * 1.2 + q.x) * 0.1, AT.z + q.z, yaw, { rate: 2.6, amp: 0.7, tint: q.tint, scale: 1.12 }); q.herd.flush(1); }
      // Pip goes round and round, and stops to look
      const near = Math.hypot(c.p[0] - pipTalk.p[0], c.p[2] - pipTalk.p[2]) < 6 && Math.abs(c.p[1] - pipTalk.p[1]) < 6; pipU += dt * (near ? 0 : 0.8);
      const ppx = 4 + Math.cos(pipU) * 2.6, ppz = -20 + Math.sin(pipU) * 2.6, ppy = py + Math.sin(t * 2) * 0.3;
      pipTalk.p[0] = AT.x + ppx; pipTalk.p[1] = ppy - 0.4; pipTalk.p[2] = AT.z + ppz;
      // the band plays
      const beat = Math.abs(Math.sin(t * 4.2));
      players.set(0, AT.x + bx0, stageY + 0.06 + beat * 0.12, AT.z + bz0, byaw + Math.sin(t * 2.1) * 0.05, { rate: 8.4, amp: 0.6 }); players.flush(1);
      for (let i = 0; i < 14; i++) { const f = (t * 0.085 + i / 14) % 1, side = (i % 3 - 1) * 2.6, [nx, nz] = onStage(side + Math.sin(t * 0.9 + i) * 1.4 * f, 1 + f * 5); notes.set(i, AT.x + nx, stageY + 2.4 + f * 9, AT.z + nz, byaw + Math.sin(t + i) * 0.6, { scale: 1.2 * Math.min(1, f * 6, (1 - f) * 3), rate: 0, amp: 0, roll: Math.sin(t * 2 + i) * 0.3, tint: [0xffe070, 0xff90c0, 0x80f0d0, 0xa0c0ff][i % 4] }); }
      notes.flush(14);
      let n = 0;
      for (const q of WALK) { const a = q.a + t * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; strollers.set(n++, AT.x + x, bed(x, z) + 0.25 + Math.abs(Math.sin(t * 1.6 + q.a)) * 0.3, AT.z + z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: q.s, rate: 5, amp: 1, phase: q.a, tint: q.tint }); }
      for (const [i, q] of SHOP.entries()) strollers.set(n++, AT.x + q.x, q.y + Math.sin(t * 1.4 + i) * 0.14, AT.z + q.z, q.yaw + Math.sin(t * 0.5 + i * 2) * 0.3, { scale: 0.92, rate: 2, amp: 0.4, phase: i, tint: q.tint });
      const px = pipTalk.p[0] - AT.x, pz = pipTalk.p[2] - AT.z;
      strollers.set(n++, pipTalk.p[0], pipTalk.p[1] + 0.4, pipTalk.p[2], Math.hypot(c.p[0] - pipTalk.p[0], c.p[2] - pipTalk.p[2]) < 6 ? face(k, c, px, pz) : -pipU, { scale: 0.62, rate: 7, amp: 1, tint: 0xf0c85a });
      strollers.flush(n);
      for (let i = 0; i < 5; i++) { const x = 9.8 + i * 1.15; horses.set(i, AT.x + x, hitch + 0.5 + Math.sin(t * 1.3 + i * 1.7) * 0.22, AT.z - 28, Math.sin(t * 0.4 + i) * 0.25, { scale: 0.95 + (i % 2) * 0.2, rate: 3, amp: 0.8, phase: i, tint: HORSE[i] }); }
      for (let i = 0; i < 10; i++) { const a = i * 0.42 + t * 0.11, x = Math.cos(a) * (40 + (i % 3) * 2), z = 4 + Math.sin(a) * (32 + (i % 3) * 2), y = bed(x, z) + 6 + Math.sin(t * 1.5 + i * 0.9) * 1.2; horses.set(5 + i, AT.x + x, y, AT.z + z, Math.atan2(-Math.sin(a) * 40, Math.cos(a) * 32), { scale: 1.3, rate: 6, amp: 1, phase: i, pitch: Math.cos(t * 1.5 + i * 0.9) * 0.18, tint: HORSE[i % 5] }); }
      horses.flush(15);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
      // the lighthouse sweeps its light round
      const a = t * 0.5; for (let i = 0; i < 14; i++) { const d = 3 + i * 2.6; sc.sprites.move(sweep + i, AT.x + lx + Math.cos(a) * d, top + 1.3 - i * 0.45, AT.z + lz + Math.sin(a) * d); }
      sc.sprites.power(lantern, 0.75 + 0.25 * Math.sin(t * 2.3));
    });
    shelter(k, k.r);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
const dancer = () => gillfolk({ arms: 'forward', fin: 0xffd23f, wear: (s) => { s.with({ c: 0xf05a6a }, () => s.cyl(1.93, 2.02, 0.4, 0.4, 12)); s.with({ c: 0xfff0d0 }, () => s.cyl(2.02, 2.34, 0.2, 0.02, 10)); } });
defineChaos({
  id: 'conga', title: 'Conga!', sub: 'Join the line, or the line joins you', secs: 24, where: ['gillfolk'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p, N = 16, GAP = 0.32;
    const herd = troubleHerd(c, 'line', dancer, N, { hip: 0.78, wing: 1.3 });
    if (!e.head) { const a = c.rand() * TAU; e.head = [p[0] + Math.cos(a) * 22, p[1] + 1, p[2] + Math.sin(a) * 22]; e.yaw = a + Math.PI; e.trail = []; e.clock = 0; e.cool = 1.5; e.held = 0; c.sound('squidCave'); }
    // the leader makes for the diver, sails past, and comes round again
    const leaving = e.t > e.secs - 4, h = e.head, want = Math.atan2(p[0] - h[0], p[2] - h[2]) + (leaving ? Math.PI : Math.sin(e.t * 1.7) * 0.7), far = Math.hypot(p[0] - h[0], p[2] - h[2]);
    let turn = Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw)); const max = (far > 9 || leaving ? 1.9 : 0.35) * dt; e.yaw += Math.max(-max, Math.min(max, turn));
    const v = 7.5; h[0] += Math.sin(e.yaw) * v * dt; h[2] += Math.cos(e.yaw) * v * dt; h[1] += (Math.max(seabed(h[0], h[2]) + 0.8, p[1] - 0.2) + Math.sin(e.t * 3.1) * 0.8 - h[1]) * Math.min(1, dt * 2);
    e.clock += dt; e.trail.unshift([h[0], h[1], h[2], e.yaw, e.clock]); while (e.trail.length > 2 && e.clock - e.trail[e.trail.length - 1][4] > N * GAP + 0.5) e.trail.pop();
    let j = 0, n = 0, caught = -1; const grow = Math.min(1, e.t * 2), shrink = Math.min(1, (e.secs - e.t) * 1.2);
    for (let i = 0; i < N; i++) {
      const when = e.clock - i * GAP; while (j + 1 < e.trail.length && e.trail[j][4] > when) j++;
      const q = e.trail[j]; if (q[4] > when + 0.05) continue;                                   // not out yet
      const kick = Math.max(0, Math.sin(e.t * 6 - i * 0.9)), y = q[1] + kick * 0.45;
      const cam = c.game?.r?.camera?.position, lens = cam ? 0.35 + 0.65 * smoothstep(2.5, 7.5, Math.hypot(cam.x - q[0], cam.y - y - 1, cam.z - q[2])) : 1;      // small when it would fill the screen
      herd.set(n++, q[0], y, q[2], q[3] + Math.sin(e.t * 6 - i * 0.9) * 0.3, { scale: grow * shrink * lens * (i ? 1 : 1.25), rate: 12, amp: 1, phase: -i * 0.9, roll: Math.sin(e.t * 3 - i * 0.5) * 0.18, tint: [0x59c8b0, 0xf28c6a, 0x8a9af0, 0xf0c85a, 0xd87ac8, 0x6ac86a, 0xe86a7a, 0x66b8e8][i % 8] });
      if (caught < 0 && Math.hypot(p[0] - q[0], p[1] - y, p[2] - q[2]) < 1.7) caught = i;
    }
    herd.flush(n);
    e.cool -= dt;
    if (e.held <= 0 && e.cool <= 0 && caught >= 0 && sk.foot?.swim && !leaving) { e.held = 2.8; e.mine = caught; c.sound('gotRod'); c.toast(['Conga!', 'You are in the line now.', 'Kick! Two, three!', 'No leaving early.'][Math.floor(c.rand() * 4)], 'wave'); }
    if (e.held > 0) {
      e.held -= dt; const when = e.clock - ((e.mine || 0) + 0.6) * GAP; let i = 0; while (i + 1 < e.trail.length && e.trail[i][4] > when) i++;
      const q = e.trail[i], k = Math.min(1, dt * 5);
      sk.v[0] += ((q[0] - p[0]) * 3 + Math.sin(q[3]) * v - sk.v[0]) * k; sk.v[2] += ((q[2] - p[2]) * 3 + Math.cos(q[3]) * v - sk.v[2]) * k; sk.v[1] += ((q[1] - p[1]) * 3 - sk.v[1]) * k;
      if (e.held <= 0 || leaving) { e.held = 0; e.cool = 3; sk.v[1] += 4; c.sound('boing', { speed: 14 }); c.shake(0.3); }
    }
  },
  end() {},
});
