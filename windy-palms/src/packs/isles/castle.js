// Crumbleton: a small castle that has seen better days, and is now mostly a skate park. A long stone chute drops off the
// tall tower, a ramp runs out of the gatehouse over the dry moat, knights practise jousting on skateboards, and a dragon
// circles overhead. Another one will let you ride it.
import { definePlace, defineChaos } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person, stall } from '../things.js';
import { flag } from '../../world/props.js';
import { frames, resample, spline } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, lerp, smoothstep } from '../../core/math.js';
import { body as dragonBody, tail as dragonTail, wing as dragonWing } from '../rides/dragon.js';

const STONE = 0xb9b2a6, DARK = 0x8d867c, PALE = 0xd8d0c2, ROOF = 0xc0493a, WOODC = 0x9a6a3e, THATCH = 0xd9b45a, BANNERS = [0xc0392b, 0x2a6ad8, 0xf2b12e, 0x3f9a4c];
const MOTTE = { x: 0, z: -40, top: 20, flat: 44, foot: 80 };
const stone = { c: STONE, mat: MAT.BRICK, surf: SURF.BRICK }, flagstone = { c: PALE, mat: MAT.TILE, surf: SURF.CONCRETE }, wood = { c: WOODC, mat: MAT.WOOD, surf: SURF.WOOD };

// the long chute: off the tall tower, round the outside of the walls and down the hill
export const CHUTE = [[-31, 40, -68], [-44, 37, -73], [-60, 32, -68], [-71, 27, -53], [-73, 21.5, -34], [-68, 15, -16], [-57, 9.5, -1], [-44, 6, 9], [-30, 4.9, 15], [-18, 4.9, 24], [-12, 4.9, 34]];

function height(x, z) {
  let h = 4 + 0.9 * Math.sin(x * 0.051) * Math.cos(z * 0.043) + 0.5 * Math.sin(x * 0.12 + z * 0.09);
  const d = Math.hypot(x - MOTTE.x, z - MOTTE.z), up = 1 - smoothstep(MOTTE.flat, MOTTE.foot, d);
  h = lerp(h, MOTTE.top, up);
  // the dry moat, with a causeway left across it to the south
  const ring = Math.max(0, 1 - Math.abs(d - 93) / 11);
  if (ring > 0) h = lerp(h, 1.1, ring * ring * (3 - 2 * ring) * smoothstep(5, 13, Math.abs(x) + (z < MOTTE.z ? 99 : 0)));
  // flat ground for the village and the jousting
  const village = (1 - smoothstep(30, 48, Math.abs(x - 62))) * (1 - smoothstep(30, 48, Math.abs(z - 112)));
  const lists = (1 - smoothstep(10, 20, Math.abs(x + 122))) * (1 - smoothstep(44, 60, Math.abs(z - 4)));
  return lerp(h, 4, Math.max(village, lists));
}
const colour = (x, y, z, ny) => {
  if (ny < 0.72) return 0x8a7f6c;
  const d = Math.hypot(x, z - MOTTE.z);
  if (y > 19.3 && d < 46) return 0xb6ad9a;                                    // the trodden top of the hill
  if (d > 84 && d < 102 && y < 2.6) return 0x9a8660;                          // the bottom of the moat
  return Math.sin(x * 0.063 + 2) * Math.cos(z * 0.071) > 0.4 ? 0x7fae4e : Math.sin(x * 0.033 - z * 0.05) > 0.75 ? 0x9ab95a : 0x6d9e47;
};

/** A stretch of castle wall from a to b (local x, z) with battlements along the outer side. */
function wall(b, x0, z0, x1, z1, out) {
  b.box(Math.min(x0, x1), 18, Math.min(z0, z1), Math.max(x0, x1), 28, Math.max(z0, z1), stone, { faces: 'xXYzZ' });
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  for (let s = 1.2; s < len - 0.8; s += 2.8) {
    const x = along ? Math.min(x0, x1) + s : out > 0 ? Math.max(x0, x1) - 0.6 : Math.min(x0, x1), z = along ? (out > 0 ? Math.max(z0, z1) - 0.6 : Math.min(z0, z1)) : Math.min(z0, z1) + s;
    b.box(x, 28, z, x + (along ? 1.3 : 0.6), 28.75, z + (along ? 0.6 : 1.3), stone);
  }
}
/** A round tower with a pointed red roof, or flat on top. */
function tower(b, x, z, top, roof = true) {
  b.cyl(x, 17, z, 6.2, top, 5.8, 18, stone, { cap: !roof, grind: !roof });
  if (roof) {
    b.cyl(x, top, z, 7, top + 9, 0.15, 18, { c: ROOF, mat: MAT.PAINT }, { cap: false });
    b.cyl(x, top + 9, z, 0.1, top + 12, 0.08, 5, { c: DARK, mat: MAT.METAL, solid: false });
    b.leaf([[x, top + 12, z], [x + 2.4, top + 11.4, z], [x, top + 10.8, z]], { c: BANNERS[Math.abs(Math.round(x)) % 4], mat: MAT.PAINT });
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; b.at(x + Math.cos(a) * 6, top - 4, z + Math.sin(a) * 6, -a * 180 / Math.PI + 90, () => { b.box(-0.45, 0, -0.1, 0.45, 1.6, 0.12, { c: 0x3a3440, mat: MAT.PLAIN, solid: false }); }); }
}
function hut(b, x, z, yaw, wallC) {
  b.at(x, 4, z, yaw, () => {
    b.box(-3, -0.4, -2.4, 3, 2.8, 2.4, { c: wallC, mat: MAT.PLAIN, surf: SURF.CONCRETE });
    b.box(-0.7, 0, 2.4, 0.7, 2.1, 2.46, { c: 0x5a3a24, mat: MAT.WOOD, solid: false });
    const R = [[-3.5, 2.7, -2.9], [3.5, 2.7, -2.9], [3.5, 2.7, 2.9], [-3.5, 2.7, 2.9]], P = [[-1.2, 5.4, 0], [1.2, 5.4, 0]];
    b.poly([R[0], P[0], P[1], R[1]], { c: THATCH, mat: MAT.LEAF }); b.poly([R[2], P[1], P[0], R[3]], { c: THATCH, mat: MAT.LEAF });
    b.poly([R[1], P[1], R[2]], { c: 0xc9a24c, mat: MAT.LEAF }); b.poly([R[3], P[0], R[0]], { c: 0xc9a24c, mat: MAT.LEAF });
  });
}

/** A knight on a skateboard: armour, a helmet with a plume, and a long soft lance. */
function knight() {
  const s = new Shape({ gloss: 0.7 });
  s.with({ c: 0x3a3440 }, () => s.box(-0.14, 0.09, -0.42, 0.14, 0.13, 0.42));
  s.with({ c: 0xf2b12e }, () => { for (const z of [-0.3, 0.3]) for (const x of [-0.12, 0.12]) s.at(x, 0.05, z, () => s.ball(0.05, 0.05, 0.05, 6, 4)); });
  for (const [x, part] of [[-0.11, PART.LEG_A], [0.11, PART.LEG_B]]) s.with({ part, c: 0x9aa3b8 }, () => s.box(x - 0.07, 0.13, -0.07, x + 0.07, 0.86, 0.07));
  s.with({ c: 0xc4ccdc }, () => s.body([[-0.15, 0.2, 0.84, 1.45, 0.24], [0.15, 0.2, 0.84, 1.45, 0.24]], { r: 0.08 }));
  s.with({ slot: 1 }, () => s.box(-0.13, 0.9, 0.15, 0.13, 1.32, 0.17));
  s.with({ part: PART.HEAD, c: 0xc4ccdc }, () => s.at(0, 1.66, 0, () => s.ball(0.19, 0.21, 0.19, 10, 8)));
  s.with({ part: PART.HEAD, c: 0x23222c }, () => s.box(-0.13, 1.65, 0.16, 0.13, 1.69, 0.2));
  s.with({ part: PART.HEAD, slot: 1 }, () => s.plate([[-0.22, 1.84], [-0.06, 2.12], [0.14, 2.04], [0.04, 1.86]], 0.05));
  s.with({ c: 0xf6ecd6 }, () => s.rod([0.3, 1.05, -0.3], [0.3, 1.2, 1.5], 0.04));
  s.with({ slot: 1 }, () => s.at(0.3, 1.21, 1.52, () => s.ball(0.11, 0.11, 0.13, 7, 5)));
  s.with({ slot: 1 }, () => s.box(-0.36, 0.95, -0.16, -0.3, 1.38, 0.2));
  return s;
}
/** The dragon that circles the towers: the riding one, with wings that flap by themselves. */
function skyDragon() {
  const s = dragonBody(false);
  const add = (shape, part, x, y, z, sx = 1) => s.at(x, y, z, { sx }, () => { for (const t of shape.t) s.with({ ...t.S, part }, () => s.tri(...t.p)); });
  const W = dragonWing(); add(W, PART.WING, 0.5, 1.95, 0.35); add(W, PART.WING, -0.5, 1.95, 0.35, -1); add(dragonTail(), PART.TAIL, 0, 1.4, -1.6);
  return s;
}

export const CASTLE = definePlace({
  id: 'castle', name: 'Crumbleton', sub: 'A castle that is mostly a skate park', tag: 'Knights on wheels', kind: 'island',
  look: ['#c9c2b4', '#c0493a'], chaos: ['pies'],
  chart(g, S, disc) { disc(S.x, S.z - 40, 40, '#b9b2a6'); for (const [dx, dz] of [[-26, -66], [26, -66], [-26, -14], [26, -14]]) disc(S.x + dx, S.z + dz, 12, '#c0493a'); },
  spawns: [
    { id: 'castle-tower', name: 'The Tall Tower', desc: 'Off the top, round the walls and down the hill', p: [-27.5, 40.2, -67], yaw: 270 },
    { id: 'castle-yard', name: 'Crumbleton Courtyard', desc: 'Ramps, a quarter pipe and the way up onto the walls', p: [4, 20.2, -26], yaw: 180 },
    { id: 'castle-village', name: 'Crumbleton Village', desc: 'Thatched huts, a pie stall and the dry moat', p: [44, 4.3, 108], yaw: 90 },
  ],
  land: () => ({ height, blend: [12, 40], colour, sand: 0xe6d6a8, mat: MAT.PLAIN, surf: SURF.GRASS }),
  build(b, k) {
    // ---- the courtyard floor and the walls, with a gate to the south
    b.box(-24, 19.4, -64, 24, 20.02, -16, flagstone);
    wall(b, -24, -68, 24, -64, -1);
    wall(b, -28, -62, -24, -18, -1); wall(b, 24, -62, 28, -18, 1);
    wall(b, -24, -16, -5.5, -12, 1); wall(b, 5.5, -16, 24, -12, 1);
    b.box(-5.5, 25.4, -16, 5.5, 28, -12, stone);                                                   // over the gate
    for (let x = -4.5; x <= 4.5; x += 1.5) b.box(x - 0.09, 24.2, -12.3, x + 0.09, 25.4, -12.1, { c: 0x3a3440, mat: MAT.METAL, solid: false });
    for (const x of [-5.7, 5.3]) b.box(x, 20, -16, x + 0.4, 25.4, -12, { c: DARK, mat: MAT.BRICK });
    tower(b, 26, -66, 33); tower(b, -26, -14, 32); tower(b, 26, -14, 32);
    tower(b, -26, -66, 40, false);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.15; if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.7) continue; b.box(-26 + Math.cos(a) * 5.2 - 0.4, 40, -66 + Math.sin(a) * 5.2 - 0.4, -26 + Math.cos(a) * 5.2 + 0.4, 40.9, -66 + Math.sin(a) * 5.2 + 0.4, stone); }
    // ---- up onto the walls: a long bank in the courtyard, and a quarter pipe against the north wall
    b.at(-9, 20, -38, 270, () => b.bank({ w: 9, len: 15, h: 8, deck: 0.1, style: flagstone }));
    b.at(8, 20, -55, 180, () => b.quarter({ w: 18, R: 3.4, h: 2.8, deck: 0.9, style: flagstone }));
    b.at(12, 20, -34, 25, () => b.funbox({ w: 4.2, h: 0.8, top: 3.4, angle: 24, style: wood }));
    for (const [x, z, len, yaw] of [[-16, -26, 7, 90], [19, -30, 8, 0]]) b.at(x, 20, z, yaw, () => b.ledge({ w: 1.1, h: 0.5, len, style: { c: THATCH, mat: MAT.LEAF, surf: SURF.WOOD }, trim: null }));
    // the well
    b.at(-2, 20, -46, () => { b.revolve([[1.5, 0], [1.5, 0.75], [1.15, 0.75], [1.15, 0.2]], 16, stone, { side: 'out' }); for (const x of [-1.4, 1.4]) b.box(x - 0.08, 0, -0.08, x + 0.08, 2.3, 0.08, wood); b.box(-1.7, 2.3, -0.12, 1.7, 2.5, 0.12, wood); });
    // ---- the drawbridge and the long ramp down from the gate to the causeway
    b.quad([-4.5, 20.02, -12], [-4.5, 4.45, 46], [4.5, 4.45, 46], [4.5, 20.02, -12], wood);
    for (const x of [-4.5, 4.25]) for (let i = 0; i < 9; i++) { const z = -10 + i * 6.6, y = 20 - (z + 12) * 15.57 / 58; b.box(x, Math.min(y - 0.3, 3.5), z, x + 0.25, y + 0.12, z + 0.3, { c: 0x6a4a2a, mat: MAT.WOOD }); }
    for (const x of [-4.2, 4.2]) b.rail([[x, 21.0, -11], [x, 5.4, 45]], { r: 0.07, c: 0x3a3440, posts: 9, ground: null });
    b.box(-4.5, 3.6, 45.6, 4.5, 4.45, 62, wood, { faces: 'xXYzZ' });
    b.gap({ name: 'Over the Moat', pts: 600, a: [-30, 3, 34, 30, 14, 60], b: [-40, 0.5, 68, 40, 9, 100] });
    b.at(0, 4.45, 56, 0, () => b.kicker({ w: 6, h: 0.9, angle: 22, style: wood }));
    // ---- the long chute off the tall tower
    const path = resample(spline(CHUTE, 1.4), 1.6), F = frames(path);
    b.channel(F, { w: 4.6, R: 2.4, h: 1.2, deck: 0.45, skirt: 1.4, style: flagstone, deckStyle: stone, wallStyle: stone, guide: 0.5 });
    for (let i = 6; i < path.length - 4; i += 7) { const [x, y, z] = path[i], g = k.ground(x, z); if (y - g > 3) b.cyl(x, g - 1, z, 1.1, y - 1.5, 0.8, 8, stone, { cap: false }); }
    b.gap({ name: 'The Whole Chute', pts: 900, a: [-52, 30, -86, -28, 44, -56], b: [-34, 3, 6, -4, 9, 44] });
    // ---- village: huts, a pie stall and banners
    hut(b, 62, 92, 200, 0xf0e2c4); hut(b, 82, 108, 260, 0xe8cfae); hut(b, 72, 132, 330, 0xf4ead8); hut(b, 46, 134, 20, 0xe2d0b0);
    b.at(58, 4, 106, 215, () => stall(b, { a: 0xc0392b, c: 0xf6ecd6 }));
    for (const [x, z, i] of [[50, 92, 0], [88, 94, 1], [90, 130, 2], [8, 64, 3], [-8, 64, 0]]) b.at(x, k.ground(x, z), z, 30, () => flag(b, { h: 7, w: 2, colors: [BANNERS[i], 0xf6ecd6, BANNERS[i]] }));
    for (const [x, z, len, yaw] of [[68, 118, 8, 40], [52, 122, 6, 110]]) b.at(x, 4, z, yaw, () => b.ledge({ w: 0.9, h: 0.45, len, style: wood, trim: null }));
    b.at(80, 4, 80, 45, () => b.quarter({ w: 8, R: 2.6, h: 2, deck: 0.8, style: wood }));
    // ---- the lists: two long rails for jousting, a fence between, and a stand to watch from
    for (const x of [-124.2, -119.8]) { b.rail([[x, 4.75, -36], [x, 4.75, 44]], { r: 0.07, c: x < -122 ? 0xc0392b : 0x2a6ad8, posts: 17, ground: 4 }); }
    for (let z = -32; z <= 40; z += 6) { b.box(-122.15, 4, z, -121.85, 5.3, z + 0.3, wood); b.box(-122.1, 5.0, z, -121.9, 5.12, Math.min(40.3, z + 6), { c: z % 12 ? 0xf6ecd6 : 0xc0392b, mat: MAT.PAINT }); }
    for (let i = 0; i < 4; i++) b.box(-114 + i * 1.6, 4, -14, -112.4 + i * 1.6, 4.7 + i * 0.7, 22, wood);
    for (const z of [-40, 48]) b.at(-122, 4, z, 0, () => flag(b, { h: 9, w: 2.6, colors: [0xf2b12e, 0xc0392b, 0xf2b12e] }));
    // ---- trees round about
    for (const [x, y, z] of k.scatter(60, { inland: 18, keep: (x, y, z) => Math.hypot(x, z - MOTTE.z) > 106 && Math.hypot(x - 122, z + 40) > 12 && Math.hypot(x, z - 72) > 12 && !(x > 24 && x < 104 && z > 64 && z < 152) && !(x < -100 && x > -140 && z > -52 && z < 60) && y > 3 })) {
      const h = 4 + k.rand() * 4;
      b.cyl(x, y - 0.4, z, 0.35, y + h * 0.45, 0.22, 6, { c: 0x6a4a2a, mat: MAT.WOOD }, { cap: false });
      b.cyl(x, y + h * 0.3, z, h * 0.34, y + h, 0.05, 8, { c: k.rand() < 0.5 ? 0x3f8a46 : 0x57a04a, mat: MAT.LEAF, surf: SURF.SOFT }, { cap: false });
    }
    // ---- torches by the gate and along the walls
    for (const [x, y, z] of [[-6, 25, -11.6], [6, 25, -11.6], [-20, 29, -65], [20, 29, -65], [-25, 29, -40], [25, 29, -40]]) { b.cyl(x, y - 0.8, z, 0.06, y, 0.1, 5, { c: 0x3a3440, mat: MAT.METAL, solid: false }); b.glow({ p: [x, y + 0.2, z], c: 0xffa040, r: 1.3 }); }
    // ---- people about the place
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); k.add(h.mesh); k.onDispose(() => h.dispose()); h.mesh.frustumCulled = false; return h; };
    const sir = herd(person({ pants: 0x9aa3b8, hat: 0xc4ccdc }), 1, { name: 'sirwobbleton', hip: 0.82 }), dame = herd(person({ apron: 0xf6ecd6, hat: 0xf6ecd6, pants: 0x8a4a6a }), 1, { name: 'damecrumb', hip: 0.82 });
    const SIR = [6, 20.02, -20], DAME = [58.6, 4, 107.4];
    k.talk({ p: SIR, name: 'Sir Wobbleton', lines: ['Halt! Actually do not halt. It is better if you keep rolling.', 'The tall tower has a chute. I went down it once. In armour. Never again.', 'There is a dragon in the east meadow. It only breathes fire when asked.'] });
    k.talk({ p: DAME, name: 'Dame Crumb', lines: ['Fresh pies! Mind the ones coming over the wall.', 'The knights joust on rails now. Fewer dents.', 'The moat has been dry for years. Skates beautifully.'] });
    const knights = herd(knight(), 7, { name: 'knights', hip: 0.8, neck: 0.1 }), flyer = herd(skyDragon(), 1, { name: 'skydragon', wing: 1.95, tail: -1.6, hip: 0.2, neck: 3, double: true });
    k.onLife((dt, t, c) => {
      for (const [h, P, tint] of [[sir, SIR, 0x2a6ad8], [dame, DAME, 0x8a4a6a]]) { h.set(0, k.x + P[0], P[1], k.z + P[2], Math.atan2(c.p[0] - k.x - P[0], c.p[2] - k.z - P[2]), { rate: 1.3, amp: 0.3, tint }); h.flush(1); }
      let n = 0;
      for (let i = 0; i < 2; i++) {      // two jousters going up and down the lists, never quite touching
        const u = (t * 0.09 + i * 0.5) % 1, way = u < 0.5 ? 1 : -1, z = -32 + 72 * (u < 0.5 ? u * 2 : 2 - u * 2), x = i ? -116.9 : -127.1;
        knights.set(n++, k.x + (i ? (way > 0 ? -117.4 : -117) : -126.8), 4, k.z + (i ? 8 - z : z), (way > 0) === !i ? 0 : Math.PI, { tint: BANNERS[i], rate: 3, amp: 0.15, roll: Math.sin(t * 2.2 + i) * 0.05 });
      }
      for (let i = 0; i < 5; i++) {      // and the rest doing laps of the courtyard walls
        const a = t * (0.16 + i * 0.012) + i * TAU / 5, x = Math.cos(a) * 33, z = MOTTE.z + Math.sin(a) * 33;
        knights.set(n++, k.x + x, k.ground(x, z) > 19 ? 20 : k.ground(x, z), k.z + z, Math.atan2(-Math.sin(a), Math.cos(a)), { tint: BANNERS[(i + 2) % 4], rate: 4, amp: 0.2, roll: -0.08 });
      }
      knights.flush(n);
      const a = t * 0.19, r = 74 + Math.sin(t * 0.07) * 18, x = Math.cos(a) * r, z = MOTTE.z + Math.sin(a) * r, y = 58 + Math.sin(t * 0.31) * 7;
      flyer.set(0, k.x + x, y, k.z + z, Math.atan2(-Math.sin(a), Math.cos(a)), { rate: 4.2, amp: 0.9, roll: -0.22, scale: 1.35, tint: 0x8a5ad0 }); flyer.flush(1);
    });
    k.secret('moat', [-74, 2.4, -96]); k.secret('lists', [-122, 6.4, 4]); k.secret('wall', [0, 29.2, -66]);
  },
});

// ------------------------------------------------------------------ pie fight
const FILLING = [0xc0392b, 0xf2b12e, 0x7a3a9a, 0x57b83e, 0xf6a6c6];
function pie() {
  const s = new Shape({ gloss: 0.4 });
  s.with({ c: 0xd9a35b }, () => s.cyl(0, 0.3, 0.62, 0.8, 14));
  s.with({ slot: 1 }, () => s.at(0, 0.3, 0, () => s.ball(0.7, 0.24, 0.7, 14, 6)));
  s.with({ c: 0xfbf7f2 }, () => s.at(0, 0.52, 0, () => s.ball(0.24, 0.18, 0.24, 8, 5)));
  return s;
}
function splat() { const s = new Shape({ gloss: 0.6 }); s.with({ slot: 1 }, () => { s.cyl(0, 0.05, 1.3, 1.1, 14); for (let i = 0; i < 6; i++) { const a = i * 1.1; s.at(Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45, () => s.cyl(0, 0.04, 0.34, 0.3, 8)); } }); return s; }

defineChaos({
  id: 'pies', title: 'Pie fight!', sub: 'Incoming. Do not get sat on', secs: 30, where: ['castle', 'city'], button: 'Start a pie fight',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p;
    e.flying ||= []; e.down ||= []; e.next = (e.next ?? 0.6) - dt; e.hits ||= 0;
    if (e.next <= 0 && e.t < e.secs - 4 && e.flying.length < 14) {
      e.next = 0.5 + c.rand() * 0.45;
      // aim near where the skater is going; launch from well off to one side
      const lead = 1.4, tx = p[0] + sk.v[0] * lead + (c.rand() - 0.5) * 12, tz = p[2] + sk.v[2] * lead + (c.rand() - 0.5) * 12, a = c.rand() * TAU, d = 34 + c.rand() * 20;
      const ty = c.ground(tx, tz, p[1]), sx = tx + Math.cos(a) * d, sz = tz + Math.sin(a) * d, sy = ty + 9, T = 1.7 + c.rand() * 0.6;
      e.flying.push({ x: sx, y: sy, z: sz, vx: (tx - sx) / T, vy: (ty - sy + 6.5 * T * T) / T, vz: (tz - sz) / T, t: 0, T, tint: FILLING[Math.floor(c.rand() * FILLING.length)], ty });
      c.sound?.('thud');
    }
    for (let i = e.flying.length - 1; i >= 0; i--) {
      const q = e.flying[i]; q.t += dt; q.vy -= 13 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const near = Math.hypot(q.x - p[0], q.z - p[2]), hit = near < 1.5 && Math.abs(q.y - (p[1] + 0.9)) < 1.5;
      if (hit || q.t >= q.T) {
        e.flying.splice(i, 1); const y = hit ? p[1] : q.ty;
        e.down.push({ x: q.x, y, z: q.z, tint: q.tint, age: 0, yaw: c.rand() * TAU }); if (e.down.length > 24) e.down.shift();
        c.sound?.('splash');
        if (hit || Math.hypot(q.x - p[0], q.z - p[2]) < 2.6 && Math.abs(p[1] - y) < 2) {
          e.hits++; c.shake?.(0.5); if (sk.fling((p[0] - q.x) * 1.5, 8 + c.rand() * 3, (p[2] - q.z) * 1.5)) c.sound?.('boing');
          if (e.hits === 1) c.toast?.('Splat! That one was cherry, probably', 'star');
        }
      }
    }
    for (const q of e.down) q.age += dt;
    const F = c.herd('pies:flying', pie, 16), S = c.herd('pies:splats', splat, 24);
    let n = 0; for (const q of e.flying) F.set(n++, q.x, q.y, q.z, q.t * 4, { tint: q.tint, pitch: q.t * 5 }); F.flush(n);
    n = 0; for (const q of e.down) S.set(n++, q.x, q.y + 0.02, q.z, q.yaw, { tint: q.tint, scale: Math.min(1, q.age * 6) }); S.flush(n);
  },
  end(c) {
    const e = c.e; c.herd('pies:flying', pie, 16).flush(0); c.herd('pies:splats', splat, 24).flush(0);
    if (e.hits === 0 && e.t > 5) c.toast?.('Not a crumb on you', 'check'); else if (e.hits > 0) c.toast?.(`Pied ${e.hits} ${e.hits === 1 ? 'time' : 'times'}`, 'star');
  },
});
