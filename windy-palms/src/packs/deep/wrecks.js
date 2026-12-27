// The Ship Graveyard: an old sailing ship with her lanterns still lit and gold in the hold, a little submarine that came
// looking for her and stayed, a cargo ship in two halves that spilled a great many bath ducks, eels, a diver made mostly of
// light, and a salt crab who was there when it all happened and will tell you about it.
import { definePlace, defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { MAT, SURF } from '../../world/materials.js';
import { mixCol } from '../../world/kit.js';
import { seabed } from '../../world/isle.js';
import { TAU, lerp, smoothstep, noise2 } from '../../core/math.js';
import { deepScene, floorDisc, bedTop, troubleHerd, glowing, painted, SHINE, MOVE, limb, shapeLimb, blob, weed, fishShape, school, swimSchool, face } from './drowned.js';

const AT = { x: 1900, z: 650 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
const WOOD = { c: 0x7a5238, mat: MAT.WOOD, surf: SURF.WOOD, solid: true }, DARK = { c: 0x503626, mat: MAT.WOOD, surf: SURF.WOOD, solid: true }, PALE = { c: 0x9a7250, mat: MAT.WOOD, surf: SURF.WOOD, solid: true };

/** Wall panels between two cross-sections: each section is a list of [x, y] up one side. */
function skin(b, z0, a, z1, c, styles, skip = -1) {
  for (let i = 0; i + 1 < a.length; i++) if (i !== skip) b.poly([[a[i][0], a[i][1], z0], [c[i][0], c[i][1], z1], [c[i + 1][0], c[i + 1][1], z1], [a[i + 1][0], a[i + 1][1], z0]], styles[i % styles.length]);
}
/** A floor between two cross-sections, its normal upwards so that it holds a diver. */
const deck = (b, z0, x0a, x0b, y0, z1, x1a, x1b, y1, style) => b.poly([[x0a, y0, z0], [x1a, y1, z1], [x1b, y1, z1], [x0b, y0, z0]], style);
/** A ragged sail hanging from a yard at height top: w wide, drop long, full of holes. */
function sail(sc, rand, z, top, w, drop, colour) {
  const g = sc.glass, N = 9, hole = () => rand() < 0.14;
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = (u - 0.5) * w, belly = Math.sin(u * Math.PI) * 1.5, low = top - drop * (0.6 + rand() * 0.45), col = { x, mid: [x, top - drop * 0.45, z + belly], end: [x, low, z + belly * 0.5] };
    if (prev) { if (!hole()) g.poly([[prev.x, top, z], [x, top, z], col.mid, prev.mid], painted(colour), { ao: 0.62 }); if (!hole()) g.poly([prev.mid, col.mid, col.end, prev.end], painted(mixCol(colour, 0x6a7a80, 0.3)), { ao: 0.5 }); }
    prev = col;
  }
}
/** A lantern, glowing, with its halo. (x, y, z) in the builder's current frame. */
function lamp(sc, k, x, y, z, colour, size = 0.32, halo = 1.7) {
  const m = sc.m; blob(m, x, y, z, size, size * 1.3, size, glowing(colour), 8, 5); m.box(x - size * 0.8, y + size * 1.2, z - size * 0.8, x + size * 0.8, y + size * 1.45, z + size * 0.8, painted(0x2a2420), { faces: 'xXyYzZ' }); m.box(x - size * 0.8, y - size * 1.45, z - size * 0.8, x + size * 0.8, y - size * 1.2, z + size * 0.8, painted(0x2a2420), { faces: 'xXyYzZ' });
  const w = m.pt(x, y, z); sc.halo(w[0] - k.x, w[1], w[2] - k.z, halo, colour, 0.8);
}
/** A heap of coins and a few bright things, on (x, y, z). */
function hoard(b, rand, x, y, z, r, n) {
  blob(b, x, y, z, r * 0.8, r * 0.34, r * 0.8, { c: 0xb08612, mat: MAT.GLOW, aux: SHINE.STEADY, solid: false }, 10, 5);
  for (let i = 0; i < n; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * r * 1.3, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, cy = y + Math.max(0.04, r * 0.34 * (1 - d / r)) + rand() * 0.12, s = 0.16 + rand() * 0.09, tip = rand() * 0.14; b.poly(Array.from({ length: 6 }, (_, j) => { const q = j / 6 * TAU; return [cx + Math.cos(q) * s, cy + Math.sin(q) * tip, cz + Math.sin(q) * s]; }), glowing(i % 7 ? 0xb8880c : 0xd8c070, SHINE.TWINKLE)); }
}
function chest(b, rand, x, y, z, yaw) {
  b.at(x, y, z, yaw, () => {
    b.box(-0.7, 0, -0.42, 0.7, 0.62, 0.42, { ...DARK }, { faces: 'xXyzZ' });
    for (const u of [-0.56, 0.5]) b.box(u, -0.02, -0.45, u + 0.1, 0.66, 0.45, painted(0xc8a030), { faces: 'xXYzZ' });
    b.at(0, 0.62, -0.42, () => b.tilt(-58, 0, () => { b.box(-0.72, 0, 0, 0.72, 0.2, 0.86, { ...WOOD, solid: false }, { faces: 'xXyYzZ' }); b.box(-0.06, -0.06, 0.82, 0.06, 0.24, 0.9, painted(0xc8a030), { faces: 'xXyYZ' }); }));
    hoard(b, rand, 0, 0.6, 0, 0.42, 14);
  });
}
/** A bath duck, about size metres long, built into the scenery. */
function duck(b, x, y, z, yaw, size) {
  b.at(x, y, z, yaw, () => {
    const Y = glowing(0xa88410), s = size;
    blob(b, 0, 0.3 * s, 0, 0.36 * s, 0.3 * s, 0.48 * s, Y, 8, 5); blob(b, 0, 0.72 * s, 0.2 * s, 0.23 * s, 0.22 * s, 0.23 * s, Y, 8, 5);
    b.poly([[-0.12 * s, 0.38 * s, -0.42 * s], [0, 0.6 * s, -0.66 * s], [0.12 * s, 0.38 * s, -0.42 * s]], Y);
    b.poly([[-0.12 * s, 0.7 * s, 0.4 * s], [0.12 * s, 0.7 * s, 0.4 * s], [0, 0.66 * s, 0.66 * s]], glowing(0xb85008));
    for (const e of [-1, 1]) b.poly([[e * 0.16 * s, 0.82 * s, 0.36 * s], [e * 0.2 * s, 0.77 * s, 0.37 * s], [e * 0.15 * s, 0.74 * s, 0.4 * s]], painted(0x101018));
  });
}

function duckShape() {
  const s = new Shape({ gloss: 0.8, lamp: LAMP.ALWAYS });
  s.with({ c: 0xa88410 }, () => { s.at(0, 0.3, 0, () => s.ball(0.36, 0.3, 0.48, 8, 5)); s.at(0, 0.72, 0.2, () => s.ball(0.23, 0.22, 0.23, 8, 5)); s.leaf([[-0.12, 0.38, -0.42], [0, 0.62, -0.68], [0.12, 0.38, -0.42]]); });
  s.with({ c: 0xb85008 }, () => s.leaf([[-0.12, 0.7, 0.4], [0.12, 0.7, 0.4], [0, 0.65, 0.66]]));
  s.with({ c: 0x101018, lamp: 0 }, () => { for (const e of [-1, 1]) s.at(e * 0.17, 0.8, 0.36, () => s.ball(0.04, 0.05, 0.04, 4, 3)); });
  return s;
}
/** An eel about 4 m long at scale 1, head at +Z. Slot 1 = skin. */
function eelShape() {
  const s = new Shape({ gloss: 0.9, slot: 1 });
  s.with({ part: MOVE.EEL }, () => {
    s.body([[-3.3, 0.02, -0.03, 0.03], [-2.8, 0.07, -0.09, 0.1], [-2.3, 0.11, -0.13, 0.15], [-1.8, 0.14, -0.17, 0.19], [-1.3, 0.17, -0.2, 0.22], [-0.8, 0.19, -0.21, 0.23], [-0.3, 0.2, -0.22, 0.24], [0.15, 0.2, -0.22, 0.24], [0.5, 0.22, -0.2, 0.27], [0.8, 0.16, -0.12, 0.2], [0.98, 0.07, -0.04, 0.09]], { r: 0.1 });
    for (let i = 0; i < 10; i++) { const z0 = -3.1 + i * 0.36, h = (z) => 0.1 + 0.16 * Math.min(1, (z + 3.3) / 1.8); s.leaf([[0, h(z0), z0], [0, h(z0) + 0.2, z0 + 0.1], [0, h(z0 + 0.36) + 0.2, z0 + 0.4], [0, h(z0 + 0.36), z0 + 0.36]]); }
    s.with({ slot: 0, c: 0xd8ff70, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 8; i++) { const z = -2.4 + i * 0.36, w = 0.115 + 0.09 * Math.min(1, i / 5); for (const e of [-1, 1]) s.leaf([[e * w, -0.02, z - 0.06], [e * (w + 0.012), 0.04, z], [e * w, -0.02, z + 0.06], [e * (w + 0.012), -0.07, z]]); } });
    s.with({ slot: 0, c: 0xfff6a0, lamp: LAMP.ALWAYS }, () => { for (const e of [-1, 1]) s.at(e * 0.17, 0.13, 0.66, () => s.ball(0.065, 0.075, 0.075, 6, 4)); });
    s.with({ slot: 0, c: 0x140c10 }, () => { for (const e of [-1, 1]) s.at(e * 0.215, 0.13, 0.7, () => s.ball(0.03, 0.035, 0.03, 4, 3)); s.rod([-0.1, -0.05, 0.93], [0.1, -0.05, 0.93], 0.022); });
  });
  return s;
}
/** The Lantern Diver: a round helmet, flippers (one), a lamp; all of it half there. */
function ghostDiver() {
  const s = new Shape({ gloss: 0.9, ao: 0.34, lamp: LAMP.ALWAYS }), C = 0x70c8b8;
  s.with({ c: C }, () => { s.at(0, 2.05, 0, () => s.ball(0.55, 0.55, 0.55, 14, 10)); s.at(0, 1.15, 0, () => s.ball(0.5, 0.62, 0.36, 12, 8)); });
  s.with({ c: 0xe8c070, ao: 0.75 }, () => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = (i + 1) / 14 * TAU; s.rod([Math.cos(a) * 0.3, 2.05 + Math.sin(a) * 0.3, 0.5], [Math.cos(c) * 0.3, 2.05 + Math.sin(c) * 0.3, 0.5], 0.05); } s.cyl(1.54, 1.66, 0.46, 0.46, 14, { caps: false }); });
  s.with({ c: 0x102830, ao: 0.7, lamp: 0 }, () => s.at(0, 2.05, 0.47, () => s.ball(0.27, 0.27, 0.1, 10, 6)));
  s.with({ c: 0xeafff8, ao: 0.95 }, () => { for (const e of [-1, 1]) s.at(e * 0.11, 2.07, 0.57, () => s.ball(0.055, 0.075, 0.03, 6, 4)); });
  s.with({ c: C }, () => { for (const e of [-1, 1]) shapeLimb(s, [[e * 0.4, 1.4, 0], [e * 0.72, 1.05, 0.14], [e * 0.66, 0.9, 0.5]], 0.14, 0.1, 6); shapeLimb(s, [[-0.2, 0.65, 0], [-0.26, 0.1, -0.24], [-0.24, -0.42, -0.34]], 0.17, 0.12, 6); shapeLimb(s, [[0.2, 0.65, 0], [0.26, 0.12, 0.06], [0.24, -0.4, 0.04]], 0.17, 0.12, 6); });
  s.with({ c: 0x40a8d8, ao: 0.5, part: MOVE.DRUM }, () => s.leaf([[-0.24, -0.42, -0.34], [-0.55, -0.62, 0.34], [0.02, -0.62, 0.36]]));
  s.with({ c: 0xfff0a8, ao: 0.95 }, () => s.at(0.68, 0.55, 0.58, () => s.ball(0.2, 0.26, 0.2, 10, 7)));
  s.with({ c: 0xc89850, ao: 0.9 }, () => { s.rod([0.66, 0.9, 0.52], [0.68, 0.8, 0.58], 0.03); s.at(0.68, 0.81, 0.58, () => s.cyl(0, 0.06, 0.2, 0.2, 10)); s.at(0.68, 0.24, 0.58, () => s.cyl(0, 0.06, 0.2, 0.2, 10)); });
  return s;
}
/** Old Clacker: a crab who has been to sea, under it mostly. */
function clacker() {
  const s = new Shape({ gloss: 0.55 }), RED = 0xd8503a, DEEPER = 0xa83828;
  s.with({ c: RED }, () => s.at(0, 0.92, 0, () => s.ball(1.25, 0.68, 0.9, 18, 10)));
  s.with({ c: 0xf0c8a0 }, () => s.at(0, 0.7, 0.24, () => s.ball(0.95, 0.44, 0.74, 14, 8)));
  s.with({ c: DEEPER }, () => { for (const [x, y, z] of [[-0.6, 1.45, -0.2], [0.55, 1.47, -0.3], [0, 1.58, -0.1], [-0.2, 1.45, -0.55], [0.8, 1.28, 0.05], [-0.95, 1.2, 0.1]]) s.at(x, y, z, () => s.ball(0.15, 0.11, 0.15, 7, 4)); });
  for (const e of [-1, 1]) {
    for (let i = 0; i < 3; i++) s.with({ c: i % 2 ? RED : DEEPER }, () => shapeLimb(s, [[e * 0.95, 0.75, 0.2 - i * 0.42], [e * 1.65, 0.95, 0.26 - i * 0.6], [e * 1.95, 0.02, 0.34 - i * 0.74]], 0.15, 0.05, 6));
    s.with({ c: DEEPER, part: e > 0 ? MOVE.DRUM : PART.BODY }, () => shapeLimb(s, [[e * 0.95, 0.85, 0.45], [e * 1.5, 0.8, 0.95], [e * 1.25, 1.25, 1.3]], 0.2, 0.18, 7));
    s.with({ c: RED, part: e > 0 ? MOVE.DRUM : PART.BODY }, () => { s.at(e * 1.2, 1.55, 1.42, { roll: e * -0.35 }, () => s.ball(0.34, 0.46, 0.26, 10, 7)); s.at(e * 0.88, 1.66, 1.46, { roll: e * 0.55 }, () => s.ball(0.13, 0.36, 0.13, 8, 5)); });
    s.with({ c: RED }, () => s.rod([e * 0.32, 1.4, 0.56], [e * 0.4, 1.98, 0.7], 0.075));
    s.with({ c: 0xfff6e8, lamp: LAMP.ALWAYS }, () => s.at(e * 0.4, 2.08, 0.72, () => s.ball(0.2, 0.2, 0.17, 10, 7)));
    s.with({ c: 0x141018 }, () => s.at(e * 0.38, 2.06, 0.89, () => s.ball(0.075, 0.085, 0.04, 7, 5)));
    s.with({ c: 0xf0f0f0 }, () => s.rod([e * 0.18, 2.34, 0.82], [e * 0.62, 2.24, 0.8], 0.06));
  }
  s.with({ c: 0x5a1c18 }, () => s.rod([-0.22, 1.02, 1.0], [0.22, 1.02, 1.0], 0.04));
  s.with({ c: 0x1c2858 }, () => s.at(0, 1.6, 0.1, { pitch: -0.1 }, () => { s.cyl(0, 0.36, 0.54, 0.62, 16); s.at(0, 0.36, 0, () => s.ball(0.62, 0.17, 0.62, 16, 5)); s.box(-0.42, -0.02, 0.4, 0.42, 0.05, 0.86); s.with({ c: 0xe8c040 }, () => { s.cyl(0.04, 0.14, 0.575, 0.585, 16, { caps: false }); s.at(0, 0.27, 0.6, () => s.ball(0.1, 0.1, 0.05, 8, 5)); }); }));
  s.with({ c: 0x6a4028 }, () => { s.rod([0.2, 1.0, 1.02], [0.62, 0.92, 1.45], 0.045); s.at(0.66, 0.9, 1.49, () => s.cyl(0, 0.3, 0.1, 0.16, 10)); });
  s.with({ c: 0xffa040, lamp: LAMP.ALWAYS }, () => s.at(0.66, 1.21, 1.49, () => s.ball(0.11, 0.04, 0.11, 8, 3)));
  return s;
}
/** A three bladed screw in the XY plane, to be spun by rolling it. */
function screw() {
  const s = new Shape({ gloss: 0.9 });
  s.with({ c: 0xd8b060 }, () => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, p = (r, da, z) => [Math.cos(a + da) * r, Math.sin(a + da) * r, z]; s.leaf([p(0.2, -0.3, 0), p(1.15, -0.34, 0.14), p(1.35, 0.05, 0), p(1.0, 0.34, -0.14), p(0.2, 0.3, 0)]); } s.ball(0.26, 0.26, 0.34, 10, 7); });
  return s;
}
/** The ship's wheel, turned by nobody. */
function wheel() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: 0x9a6a3a }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = (i + 1) / 12 * TAU; s.rod([Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.cos(c) * 0.8, Math.sin(c) * 0.8, 0], 0.08); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.rod([0, 0, 0], [Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0], 0.045); } s.ball(0.16, 0.16, 0.16, 8, 5); });
  return s;
}
function cannonball() {
  const s = new Shape({ gloss: 1, ao: 0.3, lamp: LAMP.ALWAYS, slot: 1 });
  s.with({ part: PART.PULSE }, () => s.ball(0.85, 0.85, 0.85, 14, 9));
  s.with({ ao: 0.95, slot: 0, c: 0xeafffa }, () => { s.at(-0.34, 0.42, 0.56, () => s.ball(0.16, 0.12, 0.08, 7, 4)); s.at(0.1, 0.02, 0, () => s.ball(0.3, 0.3, 0.3, 8, 5)); });
  return s;
}

export const WRECKS = definePlace({
  id: 'wrecks', name: 'Ship Graveyard', sub: 'Where ships come to have a long lie down', tag: 'Wrecks and gold', kind: 'deep',
  x: AT.x, z: AT.z, r: 150, look: ['#4a6a70', '#ffd23f'], chaos: [],
  dives: [
    { id: 'wrecks', name: 'Ship Graveyard', desc: 'A galleon with gold in her hold, a lost submarine and a crab with stories', x: -22, z: -42, y: bed(-22, -42) + 19, yaw: 0.48 },
    { id: 'wrecks-ducks', name: 'The duck spill', desc: 'A cargo ship in two halves and a great many bath ducks', x: 14, z: -18, y: bed(14, -18) + 13, yaw: 0.8 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand;
    floorDisc(sc, k, 118, { rings: 30, spokes: 52, solid: true, lift: 0.06, height: (x, z) => bedTop(x, z) + 2.4 * Math.exp(-((x - AT.x + 9.8) ** 2 + (z - AT.z + 14.5) ** 2) / 34), colour: (x, z, c) => mixCol(mixCol(c, 0x7a7260, 0.45), 0x2c3a3a, smoothstep(0.5, 0.75, noise2(x / 13, z / 13))) });

    // ================================================================= the old ship, heeled over in the sand
    const gy = bed(0, 0) - 0.4, ship = { yaw: 34, pitch: -6, roll: 9 };
    // cross-sections: z, half width at the deck, half width low down, keel height, deck height
    const ST = [[-18, 4.1, 2.1, 1.4, 7.2], [-12.5, 5.1, 3.3, 0.3, 6.5], [-6, 5.7, 3.9, -0.2, 5.4], [2, 5.7, 3.9, -0.2, 5.2], [9, 5.1, 3.2, 0, 5.5], [15, 3.3, 1.6, 0.9, 6.4], [19.5, 0.4, 0.25, 2.8, 7.4]];
    const section = ([, wd, wl, yk, yd], e) => [[e * wl * 0.3, yk], [e * wl, yk + 0.9], [e * wd * 1.08, yk + (yd - yk) * 0.55], [e * wd, yd], [e * wd * 0.96, yd + 1.15]];
    let wheelAt = null;
    m.at(0, gy, 0, ship.yaw, () => m.tilt(ship.pitch, ship.roll, () => sc.glass.at(0, gy, 0, ship.yaw, () => sc.glass.tilt(ship.pitch, ship.roll, () => {
      for (let i = 0; i + 1 < ST.length; i++) {
        const A = ST[i], B = ST[i + 1], [z0, wd0, wl0, yk0, yd0] = A, [z1, wd1, wl1, yk1, yd1] = B;
        for (const e of [-1, 1]) skin(m, z0, section(A, e), z1, section(B, e), [DARK, WOOD, PALE, DARK], e < 0 && i === 3 ? 1 : -1);      // one plank gone: a way in
        m.poly([[-wl0 * 0.3, yk0, z0], [wl0 * 0.3, yk0, z0], [wl1 * 0.3, yk1, z1], [-wl1 * 0.3, yk1, z1]], DARK);
        // the deck, with a great square hatch left open over the hold
        const boards = { c: i % 2 ? 0x8a6648 : 0x96704e, mat: MAT.WOOD, surf: SURF.WOOD, solid: true };
        if (i === 2 || i === 3) { deck(m, z0, -wd0, -3, yd0, z1, -wd1, -3, yd1, boards); deck(m, z0, 3, wd0, yd0, z1, 3, wd1, yd1, boards); for (const e of [-1, 1]) m.poly([[e * 3, yd0, z0], [e * 3, yd1, z1], [e * 3, yd1 + 0.4, z1], [e * 3, yd0 + 0.4, z0]], PALE); }
        else deck(m, z0, -wd0, wd0, yd0, z1, -wd1, wd1, yd1, boards);
        // the floor of the hold
        if (i >= 1 && i <= 4) deck(m, z0, -wl0 * 0.98, wl0 * 0.98, yk0 + 1, z1, -wl1 * 0.98, wl1 * 0.98, yk1 + 1, DARK);
        for (const e of [-1, 1]) { limb(m, [[e * wd0 * 0.96, yd0 + 1.15, z0], [e * wd1 * 0.96, yd1 + 1.15, z1]], 0.13, 0.13, 5, painted(0xb08850)); limb(m, [[e * wd0 * 1.09, yk0 + (yd0 - yk0) * 0.55, z0], [e * wd1 * 1.09, yk1 + (yd1 - yk1) * 0.55, z1]], 0.16, 0.16, 5, painted(0xc8a030)); }
      }
      for (const z of [-12.5, 15]) { const s = ST.find((q) => q[0] === z); m.poly([[-s[2], s[3] + 1, z], [s[2], s[3] + 1, z], [s[1], s[4], z], [-s[1], s[4], z]], DARK); }
      m.poly([...section(ST[0], -1).slice(0, 4), ...section(ST[0], 1).slice(0, 4).reverse()].map((p) => [p[0], p[1], -18]), WOOD);
      // gun ports and their guns
      for (const e of [-1, 1]) for (const z of [-9, -2.5, 4, 9.5]) { m.box(e * 5.5 - 0.35, 3.5, z - 0.55, e * 5.5 + 0.35, 4.5, z + 0.55, painted(0x140e10), { faces: e > 0 ? 'XyYzZ' : 'xyYzZ' }); limb(m, [[e * 5.2, 3.95, z], [e * 7.1, 3.95, z]], 0.3, 0.24, 8, painted(0x2a2c34)); blob(m, e * 7.12, 3.95, z, 0.06, 0.26, 0.26, painted(0x0a0a0c), 8, 4); }

      // ---- the captain's cabin at the stern, windows still lit
      const cab = { c: 0x8a5a3c, mat: MAT.WOOD, surf: SURF.WOOD, solid: true };
      m.box(-4, 6.4, -18, 4, 10.2, -11.5, cab, { faces: 'xXzZ' });
      m.poly([[-4.5, 10.2, -18.6], [-4.5, 10.2, -11], [4.5, 10.2, -11], [4.5, 10.2, -18.6]], PALE);
      for (const x of [-3, -1.5, 0, 1.5, 3]) for (const y of [7.4, 8.9]) m.poly([[x - 0.45, y, -18.08], [x + 0.45, y, -18.08], [x + 0.45, y + 0.9, -18.08], [x - 0.45, y + 0.9, -18.08]], glowing(0xb08028, 32 + Math.floor(rand() * 223)));
      for (const e of [-1, 1]) for (const z of [-16.6, -14.6, -12.8]) m.poly([[e * 4.06, 7.8, z - 0.5], [e * 4.06, 7.8, z + 0.5], [e * 4.06, 9, z + 0.5], [e * 4.06, 9, z - 0.5]], glowing(0xb08028, 32 + Math.floor(rand() * 223)));
      m.poly([[-0.8, 6.4, -11.44], [0.8, 6.4, -11.44], [0.8, 8.8, -11.44], [-0.8, 8.8, -11.44]], painted(0x241610));
      for (const e of [-1, 1]) for (let z = -18.4; z <= -11.2; z += 1.8) m.box(e * 4.35 - 0.08, 10.2, z - 0.08, e * 4.35 + 0.08, 11.1, z + 0.08, painted(0xb08850), { faces: 'xXYzZ' });
      for (const e of [-1, 1]) limb(m, [[e * 4.35, 11.1, -18.4], [e * 4.35, 11.1, -11.2]], 0.1, 0.1, 5, painted(0xb08850));
      lamp(sc, k, 0, 12.3, -18.3, 0xc89030, 0.62, 3.6); limb(m, [[0, 10.2, -18.3], [0, 11.3, -18.3]], 0.12, 0.12, 6, painted(0x2a2420));
      for (const e of [-1, 1]) lamp(sc, k, e * 4.35, 11.7, -18.4, 0xc89030, 0.3, 1.8);
      for (const z of [-5.6, 2, 9]) for (const e of [-1, 1]) lamp(sc, k, e * (z === 9 ? 4.95 : 5.52), (z === 9 ? 7.25 : z === 2 ? 6.95 : 7.15), z, 0x9ad8a0, 0.2, 1.2);
      // the wheel's post
      limb(m, [[0, 10.2, -12.8], [0, 11.1, -12.8]], 0.14, 0.12, 7, painted(0x6a4a30)); wheelAt = m.pt(0, 11.35, -12.95);

      // ---- masts, yards and what is left of the sails
      const mast = (z, foot, top) => { limb(m, [[0, foot - 4, z], [0, top, z]], 0.5, 0.2, 9, { c: 0x8a6440, mat: MAT.WOOD, surf: SURF.WOOD, solid: true }); };
      const yard = (z, y, w) => limb(m, [[-w / 2, y - 0.1, z], [0, y + 0.1, z], [w / 2, y - 0.1, z]], 0.17, 0.17, 6, painted(0x6a4a30));
      mast(-8.5, 5.6, 27); yard(-8.3, 23, 9); sail(sc, rand, -8.1, 23, 8.6, 5, 0xd8d8b8); yard(-8.3, 16.5, 12.5); sail(sc, rand, -8.1, 16.5, 12, 7, 0xc8d0b0);
      mast(11.5, 5.4, 21); yard(11.7, 18, 8); sail(sc, rand, 11.9, 18, 7.6, 4.6, 0xd0d8c0); yard(11.7, 12.5, 10.5); sail(sc, rand, 11.9, 12.5, 10, 4.6, 0xd8d0b0);
      // the crow's nest and the flag: a doughnut on black
      m.at(0, 20.2, -8.5, () => { m.revolve([[0.55, 0], [1.25, 0.5], [1.3, 1.2]], 10, painted(0x7a5238), { side: 'out' }); });
      for (const [a, c] of [[[0, 26.9, -8.5], [0, 26.9, -12.6]]]) m.leaf([a, c, [c[0], 24.6, c[2] - 0.2], [a[0], 24.6, a[2]]], painted(0x14101a));
      for (const e of [-1, 1]) { const ring = (r) => Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [e * 0.04, 25.75 + Math.sin(a) * r, -10.6 + Math.cos(a) * r]; }), o = ring(0.82), n = ring(0.36); for (let i = 0; i < 12; i++) m.poly([o[i], o[i + 1], n[i + 1], n[i]], glowing(0xb8880c)); }
      blob(m, 0, 27.3, -8.5, 0.3, 0.3, 0.3, glowing(0x40e8b0, SHINE.PULSE), 8, 5);
      // the fallen mizzen, over the side with her canvas
      limb(m, [[1.4, 5.6, 4.5], [-6, 7.2, 5.4], [-17.5, 0.6, 9]], 0.42, 0.24, 8, { c: 0x8a6440, mat: MAT.WOOD, surf: SURF.WOOD, solid: true });
      for (const t of [0.45, 0.72]) { const p = [lerp(-6, -17.5, t), lerp(7.2, 0.6, t), lerp(5.4, 9, t)]; limb(m, [[p[0], p[1] - 0.3, p[2] - 3.4], [p[0], p[1] + 0.3, p[2] + 3.4]], 0.13, 0.13, 5, painted(0x6a4a30)); sc.glass.leaf([[p[0], p[1], p[2] - 3], [p[0], p[1], p[2] + 3], [p[0] - 1.4, p[1] - 3.2, p[2] + 2.2], [p[0] - 0.8, p[1] - 2.2, p[2]], [p[0] - 1.9, p[1] - 3.8, p[2] - 2.4]], painted(0xc0c8a8), { ao: 0.6 }); }
      // ropes
      for (const [a, c] of [[[0, 26.5, -8.5], [0, 10.4, -18.2]], [[0, 26.5, -8.5], [0, 20.5, 11.5]], [[0, 20.5, 11.5], [0, 10.6, 25.6]], [[0, 22, -8.5], [5.4, 6.6, -6]], [[0, 22, -8.5], [-5.4, 6.6, -6]], [[0, 17, 11.5], [4.9, 6.6, 9]], [[0, 17, 11.5], [-4.9, 6.6, 9]]]) limb(m, [a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 0.9, (a[2] + c[2]) / 2], c], 0.045, 0.045, 3, painted(0x8a7a5a));

      // ---- the bowsprit and the lady of the ship, who is a duck
      limb(m, [[0, 7, 18], [0, 10.6, 26]], 0.36, 0.14, 8, painted(0x8a6440, true));
      m.at(0, 4.9, 19.8, () => { const G0 = painted(0xd8a838); blob(m, 0, 0.6, 0.3, 0.85, 0.9, 1.25, G0, 12, 8); blob(m, 0, 2.0, 0.95, 0.62, 0.62, 0.62, G0, 12, 8); for (const e of [-1, 1]) { blob(m, e * 0.36, 2.2, 1.42, 0.13, 0.15, 0.09, glowing(0xfff6d8), 6, 4); blob(m, e * 0.37, 2.2, 1.52, 0.055, 0.07, 0.04, painted(0x14101a), 5, 3); m.leaf([[e * 0.8, 0.9, 0.5], [e * 1.5, 1.7, -0.9], [e * 0.85, 0.3, -0.7]], painted(0xb88828)); } blob(m, 0, 1.82, 1.66, 0.34, 0.14, 0.42, painted(0xe86820), 8, 4); });

      // ---- the hold: the whole point
      const floorAt = (z) => (z < -6 ? lerp(0.3, -0.2, (z + 12.5) / 6.5) : z < 2 ? -0.2 : lerp(-0.2, 0, (z - 2) / 7)) + 1;
      hoard(m, rand, 0.4, floorAt(0), 0, 2.2, 90); hoard(m, rand, -2, floorAt(5), 5, 1.2, 36); hoard(m, rand, 2.2, floorAt(-5.5), -5.5, 1.1, 30);
      chest(m, rand, -2.6, floorAt(-2), -2, 70); chest(m, rand, 2.7, floorAt(3.5), 3.5, -110); chest(m, rand, -0.8, floorAt(7.6), 7.6, 200);
      for (const [x, z] of [[2.9, -8.5], [-3, -9.5], [3.1, 8], [-3.2, 1.5]]) { m.cyl(x, floorAt(z), z, 0.55, floorAt(z) + 1.3, 0.55, 10, { c: 0x8a5a38, mat: MAT.WOOD, solid: true, surf: SURF.WOOD }, { cap: true }); for (const y of [0.25, 1.0]) m.cyl(x, floorAt(z) + y, z, 0.57, floorAt(z) + y + 0.1, 0.57, 10, painted(0x3a3a44)); }
      // the golden crown nobody wants
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, c = (i + 1) / 9 * TAU, P = (q, y, r = 0.42) => [0.4 + Math.cos(q) * r, floorAt(0) + y, Math.sin(q) * r]; m.poly([P(a, 0.82), P(c, 0.82), P(c, 1.06), P((a + c) / 2, 1.34, 0.46), P(a, 1.06)], glowing(0xc8981c, SHINE.TWINKLE)); }
      const w = m.pt(0, floorAt(0) + 2.3, 0.2); sc.gold('hold', w[0] - k.x, w[1], w[2] - k.z);
      sc.light(w[0] - k.x, w[1] + 0.6, w[2] - k.z, 0xffc040, 12, 1.5); sc.halo(w[0] - k.x, w[1] - 0.6, w[2] - k.z, 3.4, 0xffb020, 0.45);
      const bw = m.pt(0, 2.4, 0.5); sc.bubbles(bw[0] - k.x, bw[1], bw[2] - k.z, { n: 10, span: 26, speed: 1.6, r: 0.17, spread: 2.4 });
      const st = m.pt(0, 13, -20); sc.light(st[0] - k.x, st[1], st[2] - k.z, 0xffb048, 17, 1.2);
      // weed and glowing barnacles all over her
      for (let i = 0; i < 70; i++) { const s = ST[1 + Math.floor(rand() * 4)], e = rand() < 0.5 ? -1 : 1, q = section(s, e), t = rand() * 2, j = Math.floor(t), f = t - j, x = lerp(q[j][0], q[j + 1][0], f) * 1.03, y = lerp(q[j][1], q[j + 1][1], f), z = s[0] + rand() * 4; const c = [0x2af0b0, 0x50c8ff, 0xc070ff, 0x80ff60][i % 4]; for (let n = 0; n < 3; n++) blob(m, x, y + rand() * 0.5, z + rand() * 0.6, 0.11 + rand() * 0.1, 0.13 + rand() * 0.12, 0.11 + rand() * 0.1, glowing(mixCol(c, 0x102018, 0.35), SHINE.PULSE), 5, 3); }
      for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1, z = -10 + rand() * 20; weed(m, rand, e * (5 + rand()), 5.2 + rand() * 0.5, z, 1.4 + rand() * 2.4, i % 3 ? 0x2f8a5a : 0x35f0b0, 3, i % 3 === 0); }
    }))));
    for (let i = 0; i < 60; i++) { const a = rand() * TAU, d = 9 + rand() * 11, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x + 12.5, z - 9) < 6.5) continue; weed(m, rand, x, bed(x, z) - 0.2, z, 2 + rand() * 6, i % 2 ? 0x2a7a4a : 0x5a7a2a, 3); }
    const helm = sc.herd(wheel(), 1, { name: 'wheel' });

    // ================================================================= the little submarine
    const sx = -33, sz = -20, sy = bed(sx, sz) + 0.3;
    let screwAt = null;
    m.at(sx, sy, sz, 62, () => m.tilt(-4, -7, () => {
      const R = [[-5.6, 0.25], [-4.6, 1.15], [-2.8, 1.8], [-0.4, 2.05], [2.2, 1.95], [3.9, 1.5], [5, 0.85], [5.55, 0.15]], n = 14, ring = (z, r) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * r, 2 + Math.sin(a) * r, z]; });
      for (let j = 0; j + 1 < R.length; j++) { const p = ring(R[j][0], R[j][1]), q = ring(R[j + 1][0], R[j + 1][1]); for (let i = 0; i < n; i++) m.poly([p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]], { c: j === 3 ? 0xf0c030 : 0xe87828, mat: MAT.PAINT, surf: SURF.METAL, solid: true }); }
      for (const e of [-1, 1]) for (const z of [-2.3, 0, 2.3]) { const x = e * (z === 0 ? 2.04 : 1.93), P = (r) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [x + e * (r < 0.5 ? 0.06 : 0.02), 2.3 + Math.sin(a) * r, z + Math.cos(a) * r]; }); m.poly(P(0.6), painted(0x8a93a8)); m.poly(P(0.43), glowing(z === 0 ? 0xd8b060 : 0x60c8d8, SHINE.PULSE)); }
      m.cyl(0, 3.8, 0.4, 1.15, 5.2, 1.0, 14, { c: 0xe87828, mat: MAT.PAINT, surf: SURF.METAL, solid: true }); m.cyl(0, 5.2, 0.4, 1.14, 5.42, 1.14, 14, painted(0x8a93a8)); m.cyl(0, 5.43, 0.4, 0.86, 5.45, 0.86, 14, glowing(0x807038), { cap: true });
      m.at(0, 5.4, -0.75, () => m.tilt(-62, 0, () => m.cyl(0, 0, -0.9, 0.95, 0.16, 0.95, 12, painted(0xf0c030), { cap: true, base: true })));
      limb(m, [[0.45, 5.2, 0.8], [0.45, 7.8, 0.8], [0.45, 8.0, 1.25]], 0.17, 0.17, 8, painted(0x8a93a8)); blob(m, 0.45, 8, 1.35, 0.2, 0.2, 0.12, glowing(0xc8f8ff), 8, 5);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.leaf([[dx * 0.5, 2 + dy * 0.5, -4.2], [dx * 2.2, 2 + dy * 2.2, -5.4], [dx * 1.9, 2 + dy * 1.9, -6.2], [dx * 0.3, 2 + dy * 0.3, -5.5]], painted(0xf0c030));
      blob(m, 0, 2.2, 5.45, 0.55, 0.55, 0.25, glowing(0xc8d8c0), 10, 6);
      const h = m.pt(0, 2.2, 5.9), p = m.pt(0, 2, -6.45), top = m.pt(0.45, 9.5, 1.1), a = m.pt(0, 2.2, 6), c = m.pt(0, 0.6, 19);
      sc.halo(h[0] - k.x, h[1], h[2] - k.z, 2.6, 0xd8f0c0, 0.75); sc.light(h[0] - k.x + 2, h[1] + 1, h[2] - k.z + 1, 0xb0f0e0, 13, 1.1);
      sc.gold('periscope', top[0] - k.x, top[1], top[2] - k.z); screwAt = p;
      // the headlight's beam, out over the sand
      const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], L = Math.hypot(dx, dy, dz), ex = -dz / Math.hypot(dx, dz), ez = dx / Math.hypot(dx, dz), ux = dy * ez / L, uy = (dz * ex - dx * ez) / L, uz = -dy * ex / L;
      sc.beam.at(-k.x, 0, -k.z, () => sc.beam.grid(12, 7, (u, v) => { const q = u * TAU, r = lerp(0.4, 3.6, v); return [a[0] + dx * v + (ex * Math.cos(q) + ux * Math.sin(q)) * r, a[1] + dy * v + uy * Math.sin(q) * r, a[2] + dz * v + (ez * Math.cos(q) + uz * Math.sin(q)) * r]; }, { c: 0xc0e8c0, mat: MAT.PLAIN, solid: false }, { closeU: true, ao: (u, v) => 0.3 * (1 - v) }));
    }));
    const prop = sc.herd(screw(), 1, { name: 'screw' });
    k.talk({ p: [sx + 3.4, bed(sx + 3.4, sz - 2.6) - 0.2, sz - 2.6], name: 'The Little Submarine', r: 5, lines: ['Beep. I came down to find a big ship. Have you seen one?', 'Periscope up. It has been up for years. It is stuck.', 'My screw turns and I go nowhere. It is mostly for morale.', 'There is a doughnut on my periscope. I cannot see it. I can only smell it.'] });

    // ================================================================= the cargo ship, in two halves
    const BOXES = [0xd85a3a, 0x3a86c8, 0x4fae6a, 0xe8b030, 0x8a5ac8, 0xd84a7a, 0xd8d8e0];
    const crate = (x, y, z, c, L = 5.4, solid = true) => {
      m.box(x - 1.15, y, z - L / 2, x + 1.15, y + 2.4, z + L / 2, painted(c, solid), { faces: 'xXYzZ' });
      for (let i = 1; i < 6; i++) { const u = z - L / 2 + i * L / 6; for (const e of [-1, 1]) m.poly([[x + e * 1.17, y + 0.2, u - 0.12], [x + e * 1.17, y + 0.2, u + 0.12], [x + e * 1.17, y + 2.2, u + 0.12], [x + e * 1.17, y + 2.2, u - 0.12]], painted(mixCol(c, 0x101018, 0.35))); }
    };
    const half = (cx, cz, yaw, pitch, roll, bow) => {
      const y = bed(cx, cz) - 1.5, W = 6, H = 7.4, Z = bow ? [[-11, W], [4, W], [8, 4.2], [11.5, 0.5]] : [[-11.5, 4.4], [-8, W], [11, W]];
      m.at(cx, y, cz, yaw, () => m.tilt(pitch, roll, () => {
        const sec = (w, e) => [[e * w * 0.7, 0], [e * w, 1.6], [e * w, 3.8], [e * w, H]], S = [0x8a2c34, 0x9a3438, 0x2c3858].map((c) => ({ c, mat: MAT.PAINT, surf: SURF.METAL, solid: true }));
        for (let i = 0; i + 1 < Z.length; i++) {
          const [z0, w0] = Z[i], [z1, w1] = Z[i + 1];
          for (const e of [-1, 1]) { skin(m, z0, sec(w0, e), z1, sec(w1, e), S); limb(m, [[e * w0 * 1.01, 3.8, z0], [e * w1 * 1.01, 3.8, z1]], 0.14, 0.14, 4, painted(0xd8d8e0)); }
          deck(m, z0, -w0, w0, H, z1, -w1, w1, H, { c: 0x58627a, mat: MAT.PAINT, surf: SURF.METAL, solid: true }); m.poly([[-w0 * 0.7, 0, z0], [w0 * 0.7, 0, z0], [w1 * 0.7, 0, z1], [-w1 * 0.7, 0, z1]], S[0]);
        }
        if (!bow) m.poly([...sec(Z[0][1], -1), ...sec(Z[0][1], 1).reverse()].map((p) => [p[0], p[1], Z[0][0]]), S[2]);
        // the torn end: twisted plates, and the dark inside
        const tz = bow ? -11 : 11, away = bow ? -1 : 1;
        for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1, onTop = i % 4 < 2, a = onTop ? [(rand() - 0.5) * W * 2, H, tz] : [e * W, 0.6 + rand() * (H - 1), tz], L = 0.8 + rand() * 2.6; m.poly([[a[0] - (onTop ? 0.8 : 0), a[1] - (onTop ? 0 : 0.8), tz], [a[0] + (rand() - 0.5), a[1] + (rand() - 0.5) + (onTop ? 0.4 : 0), tz + away * L], [a[0] + (onTop ? 0.8 : 0), a[1] + (onTop ? 0 : 0.8), tz]], painted(i % 3 ? 0x6a4038 : 0x9a5a40)); }
        m.poly([[-W * 0.7, 0.2, tz - away * 3], [W * 0.7, 0.2, tz - away * 3], [W, H - 0.2, tz - away * 3], [-W, H - 0.2, tz - away * 3]], painted(0x10141c, true));
        // the stacks that stayed on
        const rows = bow ? [-7.6, -1.8] : [0.4, 6.4];
        for (const z of rows) for (let i = 0; i < 4; i++) { const x = -3.75 + i * 2.5, n = Math.floor(rand() * 2.7); for (let j = 0; j < n; j++) crate(x, H + j * 2.45, z + (rand() - 0.5) * 0.3, BOXES[Math.floor(rand() * BOXES.length)]); }
        if (bow) {                                                        // a few portholes still lit, and her running light
          for (const e of [-1, 1]) for (let z = -8; z <= 3; z += 2.2) if (rand() < 0.75) m.poly(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [e * (W + 0.06), 5.4 + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42]; }), glowing(0x8ab8c0, 32 + Math.floor(rand() * 223)));
          limb(m, [[0, H, 9.5], [0, H + 4.5, 9.5]], 0.11, 0.08, 5, painted(0x8a93a8)); blob(m, 0, H + 4.7, 9.5, 0.3, 0.3, 0.3, glowing(0x40ff90, SHINE.PULSE), 8, 5);
          const g = m.pt(0, H + 4.7, 9.5); sc.halo(g[0] - k.x, g[1], g[2] - k.z, 2.4, 0x40ff90, 0.8);
        }
        if (!bow) {                                                       // the bridge, and the funnel with her lights
          const white = painted(0xd8dce4, true);
          m.box(-5, H, -9.6, 5, H + 8, -5, white, { faces: 'xXYzZ' }); m.box(-6.4, H + 8, -9.4, 6.4, H + 10.2, -5.4, white, { faces: 'xXyYzZ' });
          for (let i = -5; i <= 4; i++) for (const z of [-5.34, -9.46]) m.poly([[i * 1.15 + 0.15, H + 8.6, z], [i * 1.15 + 1.05, H + 8.6, z], [i * 1.15 + 1.05, H + 9.6, z], [i * 1.15 + 0.15, H + 9.6, z]], glowing(0xb89848, 32 + Math.floor(rand() * 223)));
          for (const y of [H + 1.4, H + 3.8, H + 6]) for (let i = -2; i <= 2; i++) m.poly([[i * 1.8 - 0.4, y, -4.94], [i * 1.8 + 0.4, y, -4.94], [i * 1.8 + 0.4, y + 0.9, -4.94], [i * 1.8 - 0.4, y + 0.9, -4.94]], rand() < 0.6 ? glowing(0xb89848, 32 + Math.floor(rand() * 223)) : painted(0x1c2a44));
          m.cyl(0, H + 10.2, -7.6, 1.5, H + 14, 1.3, 14, painted(0xd83a3a, true)); m.cyl(0, H + 14, -7.6, 1.35, H + 15, 1.35, 14, painted(0x14141c)); m.cyl(0, H + 12, -7.6, 1.46, H + 12.7, 1.43, 14, glowing(0xd8b030));
          limb(m, [[5.6, H + 10.2, -7.4], [5.6, H + 15, -7.4]], 0.1, 0.08, 5, painted(0x8a93a8)); blob(m, 5.6, H + 15.2, -7.4, 0.3, 0.3, 0.3, glowing(0xff5060, SHINE.BLINK), 8, 5);
          const f = m.pt(0, H + 9, -3.4), g = m.pt(5.6, H + 15.2, -7.4); sc.light(f[0] - k.x, f[1], f[2] - k.z, 0xffd070, 15, 0.9); sc.halo(g[0] - k.x, g[1], g[2] - k.z, 2, 0xff5060, 0.8);
          const bb = m.pt(0, H + 15, -7.6); sc.bubbles(bb[0] - k.x, bb[1], bb[2] - k.z, { n: 14, span: 30, speed: 2.6, r: 0.3, spread: 1.6 });
        }
      }));
    };
    half(32, 33, 68, 2, -9, false); half(55, 9, 104, -5, 7, true);
    for (const [x, z, yaw, p, r] of [[22, 28, 20, 8, 20], [44, 6, -50, -12, 84], [30, 46, 66, 4, -6], [58, 30, 130, 20, 10], [16, 40, -10, 0, 90], [40, -14, 40, -6, 4]]) m.at(x, bed(x, z) - 0.4, z, yaw, () => m.tilt(p, r, () => crate(0, r > 45 ? -1 : 0, 0, BOXES[Math.floor(rand() * BOXES.length)])));

    // ---- the one that burst open: an oversize box with no lid and the whole cargo in it
    const qx = 26, qz = 2, qy = bed(qx, qz) + 0.05;
    m.at(qx, qy, qz, 28, () => {
      const T = painted(0x2a86b8, true), L = 10, W = 2.6, H = 3.2;
      deck(m, -L / 2, -W, W, 0.3, L / 2, -W, W, 0.3, painted(0x1c4a68, true));
      for (const e of [-1, 1]) m.poly([[e * W, -1, -L / 2], [e * W, -1, L / 2], [e * W, H, L / 2], [e * W, H, -L / 2]], T);
      m.poly([[-W, -1, L / 2], [W, -1, L / 2], [W, H, L / 2], [-W, H, L / 2]], T); m.poly([[-W, -1, -L / 2], [W, -1, -L / 2], [W, 0.9, -L / 2], [-W, 0.9, -L / 2]], T);
      for (let i = 0; i <= 10; i++) { const u = -L / 2 + i * L / 10; for (const e of [-1, 1]) m.box(e * W - 0.09, -1, u - 0.09, e * W + 0.09, H, u + 0.09, painted(0x1c5a80), { faces: 'xXzZ' }); }
      for (const e of [-1, 1]) m.box(e * W - 0.14, H, -L / 2, e * W + 0.14, H + 0.18, L / 2, painted(0x9fd0e8), { faces: 'xXyYzZ' });
      for (let i = 0; i < 30; i++) { const u = (i % 5) - 2, v = Math.floor(i / 5); duck(m, u * 0.92 + (rand() - 0.5) * 0.3, 0.3 + (v === 2 || v === 3 ? rand() * 0.5 : 0), -4 + v * 1.6 + (rand() - 0.5) * 0.4, rand() * 360, 0.85 + rand() * 0.25); }
      duck(m, 0.2, 0.6, 2.6, 200, 2.2);
      const g = m.pt(0, 3.1, -1); sc.gold('ducks', g[0] - k.x, g[1], g[2] - k.z); sc.light(g[0] - k.x, g[1] + 1.4, g[2] - k.z, 0xffe060, 11, 1.1);
    });
    for (const [x, z, yaw, s] of [[21, -6, 30, 1], [23, -8, 110, 0.8], [33, 4, 250, 1.2], [19, 8, 300, 0.7], [30, -9, 170, 0.9], [37, -3, 20, 0.8], [15, -2, 80, 0.6]]) duck(m, x, bed(x, z) - 0.05, z, yaw, s);
    const floaters = sc.herd(duckShape(), 14, { name: 'ducks' });
    const DUCKS = Array.from({ length: 14 }, (_, i) => ({ x: qx + (rand() - 0.5) * 9, z: qz + (rand() - 0.5) * 9, f: rand(), v: 0.012 + rand() * 0.012, s: 0.8 + rand() * 0.5, a: i * 2 }));

    // ================================================================= the clam and its pearl, chests in the sand
    const px = -20, pz = 27, py = bed(px, pz);
    m.at(px, py, pz, 30, () => {
      // two ribbed shells meeting at the hinge and at the rim; side -1 lies in the sand, side 1 stands open
      const shell = (side) => {
        const N = 16, P = (i, t) => { const a = -0.25 + i / N * (Math.PI + 0.5), r = t * (3 + (i % 2) * 0.3); return [Math.cos(a) * r, 0.9 + side * Math.sin(t * Math.PI) * (0.82 + (i % 2) * 0.12) + t * (i % 2) * 0.1, Math.sin(a) * r - 1.2]; };
        for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const t0 = j / 4, t1 = (j + 1) / 4, q = j ? [P(i, t0), P(i + 1, t0), P(i + 1, t1), P(i, t1)] : [P(i, 0), P(i + 1, t1), P(i, t1)]; m.poly(q, painted(i % 2 ? 0xe8c8d8 : 0xb890c8, side < 0)); }
      };
      shell(-1); m.at(0, 0.9, -1.2, () => m.tilt(-58, 0, () => m.at(0, -0.9, 1.2, () => shell(1))));
      blob(m, 0, 0.85, 0.2, 0.72, 0.72, 0.72, { c: 0xc8b8c8, mat: MAT.GLOW, aux: SHINE.PULSE, solid: true, surf: SURF.SOFT }, 14, 9);
      const w = m.pt(0, 1.5, 0.2); sc.halo(w[0] - k.x, w[1], w[2] - k.z, 3, 0xf0c8f0, 0.7); sc.light(w[0] - k.x, w[1] + 0.8, w[2] - k.z, 0xe8c0ff, 10, 1);
      hoard(m, rand, 2.6, 0.1, 1.6, 0.9, 24);
    });
    for (const [x, z, yaw] of [[-11, -18, 40], [10, 24, 190], [-38, 10, 100], [6, -30, 300]]) { chest(m, rand, x, bed(x, z) - 0.15, z, yaw); hoard(m, rand, x + 1.2, bed(x + 1.2, z + 0.4) + 0.05, z + 0.4, 0.7, 18); }
    // an anchor, very much at rest
    m.at(-8, bed(-8, 30) + 0.1, 30, 25, () => m.tilt(0, 14, () => { const iron = painted(0x3a4250, true); limb(m, [[0, 0.3, 0], [0, 4.6, 0]], 0.3, 0.26, 8, iron); limb(m, [[-1.5, 3.7, 0], [1.5, 3.7, 0]], 0.17, 0.17, 6, iron); limb(m, Array.from({ length: 9 }, (_, i) => { const a = -1.25 + i * 0.3125; return [Math.sin(a) * 2.2, 2.2 - Math.cos(a) * 2.0, 0]; }), 0.28, 0.28, 7, iron); for (const e of [-1, 1]) m.leaf([[e * 1.75, 1.3, 0], [e * 2.7, 2.2, 0], [e * 2.4, 0.9, 0]], painted(0x3a4250)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = (i + 1) / 12 * TAU; limb(m, [[Math.cos(a) * 0.55, 5.1 + Math.sin(a) * 0.55, 0], [Math.cos(c) * 0.55, 5.1 + Math.sin(c) * 0.55, 0]], 0.11, 0.11, 5, iron); } }));
    // rocks, corals and lamps of their own
    for (let i = 0; i < 36; i++) { const a = rand() * TAU, d = 26 + rand() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bed(x, z); blob(m, x, y, z, 1 + rand() * 3, 0.6 + rand() * 2.2, 1 + rand() * 2.6, painted(0x46505c, true), 7, 4); if (i % 2) { const c = [0xff6a90, 0x40e8d0, 0xffa040, 0xb080ff][i % 4]; for (let j = 0; j < 5; j++) { const q = j / 5 * TAU; limb(m, [[x, y + 0.8, z], [x + Math.cos(q) * 1.1, y + 2.1 + rand(), z + Math.sin(q) * 1.1], [x + Math.cos(q) * 1.5, y + 3 + rand() * 1.4, z + Math.sin(q) * 1.5]], 0.17, 0.07, 4, glowing(mixCol(c, 0x101020, 0.25), SHINE.PULSE)); } } else weed(m, rand, x, y, z, 4 + rand() * 6, 0x2a7a5a, 4); }

    // little lights on the sand, so that the way about can be made out
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU, d = 8 + Math.sqrt(rand()) * 62, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bedTop(AT.x + x, AT.z + z) + 0.16, c = [0xff8a50, 0x40e0c0, 0xc070e0, 0x60a8ff][Math.floor(noise2(x / 16 + 3, z / 16) * 7.9) % 4];
      if (i % 3) { const r = 0.28 + rand() * 0.4, turn = rand() * TAU; m.poly(Array.from({ length: 10 }, (_, j) => { const q = turn + j / 10 * TAU, u = j % 2 ? r * 0.42 : r; return [x + Math.cos(q) * u, y + (j % 2) * 0.05, z + Math.sin(q) * u]; }), glowing(mixCol(c, 0x101820, 0.3), SHINE.TWINKLE)); }
      else for (let j = 0; j < 4; j++) { const q = j / 4 * TAU + rand(), h = 0.5 + rand() * 0.9; limb(m, [[x, y - 0.1, z], [x + Math.cos(q) * 0.2, y + h * 0.6, z + Math.sin(q) * 0.2], [x + Math.cos(q) * 0.45, y + h, z + Math.sin(q) * 0.45]], 0.07, 0.04, 3, glowing(mixCol(c, 0x101820, 0.2), SHINE.PULSE)); }
    }

    // ================================================================= the people
    const ox = -12.5, oz = 9, oy = bed(ox, oz);
    blob(m, ox, oy - 0.2, oz, 2.6, 1.7, 2.4, painted(0x5a5a68, true), 12, 7);
    k.talk({ p: [ox, oy + 1.4, oz - 1.6], name: 'Old Clacker', r: 4.5, lines: ['Aye, I saw the great ship go down. She sank, rose, then sank again out of spite.', 'The little submarine came looking for her. Never found her. She is just there.', 'Gold is overrated. Have you tried eating it? I have.', 'That box is full of ducks. Do not ask. They will not tell you either.', 'When the old guns go off, duck. Not one of those ducks. The verb.', 'I am not grumpy. I am salted.'] });
    const crab = sc.herd(clacker(), 1, { name: 'clacker', wing: 1.1 });
    const pipe = sc.sprites.add(AT.x + ox, oy + 3, AT.z + oz, 0.16, 0x9fe8ff, 0.9, 9, 1.4, 0, 1); for (let i = 1; i < 5; i++) sc.sprites.add(AT.x + ox, oy + 3, AT.z + oz, 0.1 + i * 0.03, 0x9fe8ff, 0.9, 9, 1.4, i / 5, 1);
    const ghost = sc.herd(ghostDiver(), 1, { name: 'lantern-diver', glass: true, wing: 0, hip: 0 });
    const gl = sc.light(0, -76, 24, 0xa0ffe0, 11, 0.9), glow = sc.halo(0, -76, 24, 2.2, 0xfff0a0, 0.8);
    k.talk({ p: [0, -76, 24], name: 'The Lantern Diver', r: 5, lines: ['I am looking for my other flipper. It has been a while.', 'Do not mind me. I am mostly light.', 'The gold in the hold is real. I counted it. Then I lost count.', 'Follow me round if you like. I always end up where I started.'] });
    const T = k.talks[k.talks.length - 1];

    // ================================================================= eels, fish, jellies and specks
    const eels = sc.herd(eelShape(), 9, { name: 'eels' });
    const EELS = [[0, 0, 13, 9, 0.11, 0, 0x4a7a3a], [0, 0, 17, 13, -0.08, 2, 0x6a5a9a], [0, 0, 26, 3, 0.055, 4, 0x3a8a6a], [26, 2, 8, 4, 0.2, 1, 0x8a7a2a], [42, 24, 16, 11, -0.09, 3, 0x4a6a8a], [-33, -20, 9, 4, 0.14, 5, 0x7a4a3a], [-20, 27, 7, 2.5, -0.18, 0.5, 0x5a8a4a], [10, -24, 12, 5, 0.12, 2.6, 0x8a4a6a], [-6, 14, 22, 18, 0.05, 5.5, 0x3a7a8a]].map(([x, z, r, h, w, a, c]) => ({ x, z, r, y: bed(x, z) + h, w, a, c }));
    const shoal = school(rand, 34, AT.x, gy + 28, AT.z, { r: [6, 14], tall: 10, w: [0.16, 0.28], tints: [0xbfe8ff, 0x9dffc8, 0xffe0a0], scale: [0.6, 1] })
      .concat(school(rand, 22, AT.x + qx, qy + 9, AT.z + qz, { r: [5, 10], tall: 5, w: [0.22, 0.36], tints: [0xffd23f, 0xff9a50], way: -1, scale: [0.5, 0.8] }));
    const fish = sc.herd(fishShape(), shoal.length, { name: 'wreck-fish', tail: -0.3 });
    sc.plankton(170, 80, 1, 34, [0x9fffd8, 0x9fd8ff, 0xffe8b0]);

    sc.onLife((dt, t, c) => {
      EELS.forEach((q, i) => {
        const a = q.a + t * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, y = q.y + Math.sin(t * 0.33 + q.a * 3) * 1.6;
        eels.set(i, AT.x + x, y, AT.z + z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: 0.95 + (i % 3) * 0.3, rate: 3.4 + Math.abs(q.w) * 8, amp: 1, phase: q.a * 4, pitch: Math.cos(t * 0.33 + q.a * 3) * 0.12, tint: q.c });
      });
      eels.flush(EELS.length);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
      DUCKS.forEach((q, i) => { const f = (q.f + t * q.v) % 1, y = qy + 1 + f * 34; floaters.set(i, AT.x + q.x + Math.sin(t * 0.5 + q.a) * 1.2, y, AT.z + q.z + Math.cos(t * 0.4 + q.a) * 1.2, q.a + t * 0.3, { scale: q.s * Math.min(1, f * 12, (1 - f) * 6), rate: 0, amp: 0, roll: Math.sin(t * 1.3 + q.a) * 0.22 }); });
      floaters.flush(DUCKS.length);
      helm.set(0, wheelAt[0], wheelAt[1], wheelAt[2], ship.yaw * Math.PI / 180, { roll: Math.sin(t * 0.23) * 2.4, rate: 0, amp: 0 }); helm.flush(1);
      prop.set(0, screwAt[0], screwAt[1], screwAt[2], 62 * Math.PI / 180, { roll: t * 2.6, rate: 0, amp: 0 }); prop.flush(1);
      // the crab turns to whoever is there, bobbing a little, and puffs
      const cy = face(k, c, ox, oz), bob = Math.sin(t * 0.9) * 0.08, yc = oy + 1.35 + bob; crab.set(0, AT.x + ox, yc, AT.z + oz, cy, { rate: 1.8, amp: 0.5, scale: 1.05 }); crab.flush(1);
      const nx = AT.x + ox + Math.cos(cy) * 0.69 + Math.sin(cy) * 1.56, nz = AT.z + oz + Math.cos(cy) * 1.56 - Math.sin(cy) * 0.69; for (let i = 0; i < 5; i++) sc.sprites.move(pipe + i, nx, yc + 1.35, nz);
      // the diver made of light goes round and round, and waits a moment for company
      const near = Math.hypot(c.p[0] - T.p[0], c.p[1] - T.p[1], c.p[2] - T.p[2]) < 7; T.u = (T.u ?? 0.6) + dt * (near ? 0.012 : 0.09);
      const u = T.u, x = Math.cos(u) * 23, z = Math.sin(u) * 29, y = bed(0, 0) + 9.5 + Math.sin(u * 3) * 3.5, yaw = near ? face(k, c, x, z) : Math.atan2(-Math.sin(u) * 23, Math.cos(u) * 29);
      ghost.set(0, AT.x + x, y + Math.sin(t * 1.4) * 0.25, AT.z + z, yaw, { rate: 3, amp: 1, scale: 1.15 }); ghost.flush(1);
      T.p[0] = AT.x + x; T.p[1] = y; T.p[2] = AT.z + z;
      const hx = x + Math.cos(yaw) * 0.78 + Math.sin(yaw) * 0.67, hz = z + Math.cos(yaw) * 0.67 - Math.sin(yaw) * 0.78; sc.sprites.move(glow, AT.x + hx, y + 0.65, AT.z + hz); sc.moveLight(gl, hx, y + 0.8, hz);
    });
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
defineChaos({
  id: 'cannons', title: 'Ghost cannons', sub: 'The old guns still work, sort of', secs: 22, where: ['wrecks'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p; e.balls ||= []; e.next ??= 0.6; e.hit = Math.max(0, (e.hit || 0) - dt);
    const herd = troubleHerd(c, 'balls', cannonball, 40, { glass: true, hip: 0 });
    if ((e.next -= dt) <= 0 && e.t < e.secs - 3 && e.balls.length < 30) {
      // a broadside from the old ship: whichever port is nearest the diver fires
      e.next = 1 + c.rand() * 0.9;
      const yaw = 34 * Math.PI / 180, fx = Math.sin(yaw), fz = Math.cos(yaw), side = (p[0] - AT.x) * fz - (p[2] - AT.z) * fx > 0 ? 1 : -1, along = [-9, -2.5, 4, 9.5][Math.floor(c.rand() * 4)];
      const x = AT.x + fx * along + fz * side * 7, z = AT.z + fz * along - fx * side * 7, y = bed(0, 0) + 3.4, far = Math.hypot(p[0] - x, p[1] - y, p[2] - z), v = 15, T = Math.min(2.6, far / v);
      const wide = c.rand() < 0.45 ? 9 : 2, tx = p[0] + sk.v[0] * T * 0.5 + (c.rand() - 0.5) * wide, ty = p[1] + 1 + (c.rand() - 0.5) * wide * 0.4, tz = p[2] + sk.v[2] * T * 0.5 + (c.rand() - 0.5) * wide, n = Math.hypot(tx - x, ty - y, tz - z) || 1;
      e.balls.push({ x, y, z, vx: (tx - x) / n * v, vy: (ty - y) / n * v, vz: (tz - z) / n * v, age: 0, life: Math.min(6, far / v + 1.6), s: 0.7 + c.rand() * 0.6, tint: c.rand() < 0.5 ? 0x60ffd0 : 0x80c8ff });
      for (let i = 0; i < 6; i++) e.balls.push({ x, y, z, vx: fz * side * (3 + c.rand() * 6) + (c.rand() - 0.5) * 3, vy: (c.rand() - 0.2) * 4, vz: -fx * side * (3 + c.rand() * 6) + (c.rand() - 0.5) * 3, age: 0, life: 0.5 + c.rand() * 0.5, s: 0.25 + c.rand() * 0.45, tint: 0xd8fff0, puff: true });     // the puff at the port
      c.sound('cannon', { speed: 10 }); c.shake(Math.max(0, 0.4 - far * 0.006));
    }
    let n = 0;
    for (const q of e.balls) {
      q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const dx = p[0] - q.x, dy = p[1] + 1 - q.y, dz = p[2] - q.z, d = Math.hypot(dx, dy, dz);
      if (!q.puff && e.hit <= 0 && d < 0.85 * q.s + 0.6 && sk.foot?.swim) {
        e.hit = 2.2; q.age = q.life; const l = Math.hypot(q.vx, q.vz) || 1; sk.v[0] += q.vx / l * 5.5; sk.v[2] += q.vz / l * 5.5; sk.v[1] += 2.5 + c.rand() * 2; c.sound('boing', { speed: 14 }); c.shake(0.55);
        c.toast(['Bubbled!', 'Direct hit!', 'Blub.', 'Broadside!'][Math.floor(c.rand() * 4)], 'back');
      }
      if (q.age < q.life) herd.set(n++, q.x, q.y, q.z, Math.atan2(q.vx, q.vz), { scale: q.s * Math.min(1, q.age * 5, (q.life - q.age) * 4), rate: 14, phase: q.s * 9, amp: 1, tint: q.tint });
    }
    e.balls = e.balls.filter((q) => q.age < q.life); herd.flush(n);
  },
  end() {},
});
