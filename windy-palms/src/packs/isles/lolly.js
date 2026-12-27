// Lollipop Isle: everything is made of sweets. A candy chute drops off a sundae mountain, over a chocolate river,
// with a waffle bowl, a giant doughnut, candy cane rails, marshmallows to bounce on and gummy bears underfoot.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person, stall, around } from '../things.js';
import { frames, resample, track, circle } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.js';

const PINK = 0xf6a6c6, CREAM = 0xfff0d4, CHOC = 0x6b3a22, MINT = 0x9fe6c6, RED = 0xe5324e, WHITE = 0xfbf7f2, BLUE = 0x6fc3ff, YELLOW = 0xffd23f, PURPLE = 0xb48cf2, ORANGE = 0xff9a45, WAFFLE = 0xd9a35b;
const SWEETS = [PINK, RED, BLUE, YELLOW, PURPLE, ORANGE, MINT];

// the chute: from the summit, south, down to the plaza
const CHUTE = track(-44, 48.3, 0).line(3).arc(-36, 10).lineToY(18).arc(-10, 60).lineToY(1.6).arc(0, 30).line(6).pts;
const floorAt = (z) => { if (z <= CHUTE[0][0]) return CHUTE[0][1]; for (let i = 1; i < CHUTE.length; i++) if (z <= CHUTE[i][0]) { const a = CHUTE[i - 1], b = CHUTE[i]; return lerp(a[1], b[1], (z - a[0]) / Math.max(1e-3, b[0] - a[0])); } return CHUTE.at(-1)[1]; };

function height(x, z) {
  const base = 2.6 + 1.4 * Math.sin(x * 0.045) * Math.cos(z * 0.038) + 0.8 * Math.sin(x * 0.11 + z * 0.07);
  const t = clamp01((Math.hypot(x, z + 60) - 16) / 84), mount = 48 * (1 - t * t * (3 - 2 * t));
  let h = Math.max(base, mount);
  if (z > -50 && z < 90) h = lerp(h, Math.min(h, floorAt(z) - 0.75), 1 - smoothstep(8, 15, Math.abs(x)));        // the cut the chute lies in
  const flat = (1 - smoothstep(42, 58, Math.abs(x))) * smoothstep(58, 72, z) * (1 - smoothstep(186, 204, z));          // the plaza and where you land
  h = lerp(h, 0.9, flat);
  const bowl = (1 - smoothstep(20, 32, Math.hypot(x - 70, z - 100)));
  return lerp(h, 0.9, bowl);
}
const colour = (x, y, z, ny) => {
  if (ny < 0.7) return CHOC;
  if (y > 40) return CREAM;                                                                 // the ice cream on top
  if (y > 30) return Math.sin(x * 0.21) + Math.cos(z * 0.19) > 0.4 ? CREAM : PINK;
  return Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.083) > 0.42 ? MINT : Math.sin(x * 0.047 - z * 0.061) > 0.7 ? CREAM : PINK;
};

/** A lollipop as tall as a house, faces turned by yaw. */
function lolly(b, x, y, z, h, r, yaw, c1, c2) {
  b.at(x, y, z, yaw, () => {
    b.cyl(0, 0, 0, 0.16, h - r * 0.8, 0.14, 7, { c: WHITE, mat: MAT.PAINT }, { cap: false });
    const n = 16, P = (i, k) => { const a = i / n * TAU + k * 2.2; return [Math.cos(a) * r * k, h + Math.sin(a) * r * k, 0]; };
    for (let i = 0; i < n; i++) for (const [k0, k1] of [[0, 0.45], [0.45, 1]]) b.leaf([P(i, k0), P(i, k1), P(i + 1, k1), P(i + 1, k0)], { c: (i + (k0 ? 1 : 0)) % 2 ? c1 : c2, mat: MAT.PAINT });
  });
}
/** A sugared dome you can roll over. */
function gumdrop(b, x, y, z, r, c) { b.at(x, y - 0.1, z, () => b.revolve([[r, 0], [r * 0.97, r * 0.36], [r * 0.82, r * 0.66], [r * 0.52, r * 0.88], [0, r * 0.96]], 18, { c, mat: MAT.PAINT }, { side: 'out' })); }

/** A giant doughnut lying on the ground, pink on top. */
function doughnut(b, x, y, z, R, r) {
  const f = (u, v) => { const t = u * TAU, p = -v * TAU, c = Math.cos(p); return [x + (R + r * c) * Math.cos(t), y + r * Math.sin(p), z + (R + r * c) * Math.sin(t), c * Math.cos(t), Math.sin(p), c * Math.sin(t)]; };
  b.grid(40, 8, (u, v) => f(u, 0.5 + v * 0.5), { c: PINK, mat: MAT.PAINT });
  b.grid(40, 8, (u, v) => f(u, v * 0.5), { c: WAFFLE, mat: MAT.PAINT });
  for (let i = 0; i < 70; i++) { const t = i * 2.39, p = 0.45 + (i % 7) * 0.33, c = Math.cos(p), a = [x + (R + (r + 0.03) * c) * Math.cos(t), y + (r + 0.03) * Math.sin(p), z + (R + (r + 0.03) * c) * Math.sin(t)]; b.box(a[0] - 0.22, a[1] - 0.03, a[2] - 0.07, a[0] + 0.22, a[1] + 0.05, a[2] + 0.07, { c: SWEETS[i % SWEETS.length], mat: MAT.PAINT, solid: false }); }
}

/** A striped candy rail along points (given at grind height), posts to the ground. */
function canes(b, pts, ground) {
  const P = resample(pts, 1.4);
  for (let i = 0; i + 1 < P.length; i++) b.tube([[P[i][0], P[i][1] - 0.05, P[i][2]], [P[i + 1][0], P[i + 1][1] - 0.05, P[i + 1][2]]], 0.055, { c: i % 2 ? WHITE : RED, mat: MAT.PAINT, solid: false, detail: false }, { caps: false });
  for (let i = 0; i < P.length; i += 2) { const g = ground(P[i][0], P[i][2]); if (P[i][1] - g > 0.2) b.cyl(P[i][0], g, P[i][2], 0.04, P[i][1] - 0.08, 0.04, 6, { c: WHITE, mat: MAT.PAINT, solid: false }); }
  b.edge(P, { kind: 'rail' });
}

function gummy() {
  const s = new Shape({ slot: 1, gloss: 0.92 });
  s.body([[-0.2, 0.2, 0.3, 0.85], [0.2, 0.2, 0.3, 0.85]], { r: 0.14 });
  s.with({ part: PART.HEAD }, () => s.at(0, 1.1, 0.02, () => { s.ball(0.27, 0.25, 0.23, 10, 6); for (const x of [-0.18, 0.18]) s.at(x, 0.21, 0, () => s.ball(0.09, 0.09, 0.06, 8, 4)); s.at(0, -0.05, 0.2, () => s.ball(0.1, 0.08, 0.08, 8, 4)); }));
  for (const x of [-0.27, 0.27]) s.at(x, 0.68, 0.08, { pitch: -0.5 }, () => s.ball(0.08, 0.2, 0.08, 8, 4));
  for (const [x, part] of [[-0.14, PART.LEG_A], [0.14, PART.LEG_B]]) s.with({ part }, () => s.at(x, 0.18, 0.02, () => s.ball(0.11, 0.19, 0.14, 8, 4)));
  return s;
}

export const LOLLY = definePlace({
  id: 'lolly', name: 'Lollipop Isle', sub: 'Everything here is made of sweets', tag: 'Sugar rush', kind: 'island',
  look: ['#ff9ec4', '#fff2a8'], chaos: ['bounce', 'duck'],
  chart(g, S, disc) { disc(S.x, S.z - 60, 62, '#fff0d4'); g.strokeStyle = '#e5324e'; g.lineWidth = 20; g.beginPath(); g.moveTo(S.x, S.z - 45); g.lineTo(S.x, S.z + 80); g.stroke(); disc(S.x + 70, S.z + 100, 22, '#d9a35b'); },
  spawns: [
    { id: 'lolly-top', name: 'Sundae Summit', desc: 'A candy chute from the very top, over a chocolate river', p: [0, 48.5, -55], yaw: 0 },
    { id: 'lolly-plaza', name: 'Gumdrop Plaza', desc: 'A waffle bowl, candy canes and a giant doughnut', p: [26, 1.3, 140], yaw: 180 },
  ],
  land: () => ({ height, blend: [14, 44], colour, sand: 0xfbe7b5, mat: MAT.PLAIN, surf: SURF.CONCRETE }),
  build(b, k) {
    const g = k.ground;
    // ---- the summit: a wafer deck, a flag made of a cherry and the chute
    const wafer = { c: WAFFLE, mat: MAT.WOOD, surf: SURF.WOOD };
    b.box(-9, 46.8, -66, 9, 48.3, -44, wafer, { faces: 'xXYzZ' });
    b.cyl(-6.5, 48.3, -63, 0.12, 52.5, 0.1, 6, { c: WHITE, mat: MAT.PAINT });
    b.at(-6.5, 53.4, -63, () => b.revolve([[0, -1.1], [0.8, -0.8], [1.15, 0], [0.8, 0.8], [0, 1.0]], 14, { c: RED, mat: MAT.PAINT, solid: false }, { side: 'out' }));
    const path = resample(CHUTE.map(([z, y]) => [0, y, z]), 1.6), F = frames(path);
    b.channel(F, { w: 7, R: 3, h: 1.4, deck: 0.8, skirt: 2.6, style: { c: WHITE, mat: MAT.PAINT }, deckStyle: { c: PINK }, wallStyle: { c: PINK }, guide: 0.5 });
    for (let i = 0; i < F.length - 1;) { if (Math.floor(F[i].s / 5) % 2 === 0) { i++; continue; } let j = i; while (j + 1 < F.length && Math.floor(F[j].s / 5) === Math.floor(F[i].s / 5)) j++; b.sweep(F.slice(i, j + 1), [[3.46, 0.015], [-3.46, 0.015]], { c: RED, mat: MAT.PAINT, solid: false }); i = j; }
    // ---- the plaza: one slab of fudge, the river and the leap over it
    b.box(-40, 0.4, 73.4, 40, 1.14, 150, { c: 0xe9c9a0, mat: MAT.CONCRETE });
    b.at(0, 1.14, 88, 0, () => b.kicker({ w: 5.5, h: 0.9, angle: 22, style: { c: CHOC, mat: MAT.PAINT } }));
    b.quad([-40, 1.15, 105], [40, 1.15, 105], [40, 1.15, 96], [-40, 1.15, 96], { c: 0x4a2414, mat: MAT.PAINT, solid: false });
    for (let i = 0; i < 16; i++) b.quad([-38 + i * 5, 1.16, 99 + (i % 3)], [-35.5 + i * 5, 1.16, 99.6 + (i % 3)], [-35.8 + i * 5, 1.16, 99 + (i % 3) - 0.5], [-37.6 + i * 5, 1.16, 98.4 + (i % 3)], { c: 0x7a4a2e, mat: MAT.PAINT, solid: false });
    b.gap({ name: 'Chocolate River', pts: 700, a: [-8, 0.5, 84, 8, 4, 93], b: [-30, 0.5, 106, 30, 9, 185] });
    for (const [x, z, len] of [[-24, 118, 9], [14, 122, 12], [30, 82, 7]]) b.at(x, 1.14, z, () => { b.ledge({ w: 1.4, h: 0.45, len, style: { c: CHOC, mat: MAT.PAINT }, trim: null }); for (let i = 1; i < len / 1.5; i++) b.box(-0.7, 0.45, i * 1.5 - 0.03, 0.7, 0.456, i * 1.5 + 0.03, { c: 0x4a2414, mat: MAT.PAINT, solid: false }); });
    // ---- the waffle bowl, on a cake of its own
    const hole = circle(9, undefined, 70, 100);
    b.deck([[56, 88], [56, 112], [84, 112], [84, 88]], [hole], 3.4, { c: PINK, mat: MAT.PAINT, surf: SURF.CONCRETE });
    b.bowl({ outline: hole, R: 2.4, depth: 2.3, lipY: 3.4, style: { c: WAFFLE, mat: MAT.WOOD, surf: SURF.WOOD }, floor: { c: CREAM }, copingStyle: { c: RED } });
    for (const [x, z, yaw, w] of [[70, 84, 0, 28], [70, 116, 180, 28], [52, 100, 90, 24], [88, 100, 270, 24]]) b.at(x, 0.9, z, yaw, () => b.bank({ w, len: 4, h: 2.5, back: false, style: { c: CREAM, mat: MAT.PAINT } }));
    // ---- the giant doughnut and the ring you grind round it
    doughnut(b, -62, 2.4, 100, 5, 1.6);
    canes(b, [...around(40, 9.4, -62, 100).map(([x, z]) => [x, 1.55, z]), [-52.6, 1.55, 100]], g);
    // ---- candy canes: two long rails from the plaza out over the meadows
    canes(b, [[-10, 1.75, 112], [-14, 1.85, 132], [-22, 1.85, 150], [-36, 1.8, 164], [-52, 2.1, 168]], g);
    canes(b, [[34, 1.75, 126], [38, 1.85, 144], [30, 1.85, 160], [14, 1.8, 170]], g);
    // ---- marshmallows: stand on one and up you go
    for (const [x, z] of [[-30, 82], [46, 150], [-44, 138], [24, 186]]) { const y = Math.max(g(x, z), z < 150 && Math.abs(x) < 40 ? 1.14 : -9); b.cyl(x, y - 0.3, z, 2.1, y + 0.55, 2.1, 20, { c: WHITE, mat: MAT.PAINT }); b.cyl(x, y + 0.55, z, 2.1, y + 0.8, 1.7, 20, { c: 0xffe1ec, mat: MAT.PAINT }); k.bounce({ p: [x, y + 0.8, z], r: 2, power: 19 }); }
    // ---- lollipops, gumdrops and candy hearts over the hills
    for (const [x, y, z] of k.scatter(70, { inland: 16, keep: (x, y, z) => !(Math.abs(x) < 46 && z > -70 && z < 190) && Math.hypot(x - 70, z - 100) > 26 && Math.hypot(x + 62, z - 100) > 16 && y < 34 })) {
      if (k.rand() < 0.6) lolly(b, x, y - 0.2, z, 3.5 + k.rand() * 4, 0.9 + k.rand() * 1.2, k.rand() * 180, SWEETS[Math.floor(k.rand() * SWEETS.length)], WHITE);
      else gumdrop(b, x, y, z, 0.7 + k.rand() * 1.7, SWEETS[Math.floor(k.rand() * SWEETS.length)]);
    }
    // ---- Pip the candy maker
    b.at(38, 1.14, 143, 205, () => stall(b, { a: PINK, c: WHITE }));
    const pip = new Herd(person({ apron: WHITE, hat: WHITE, pants: 0x6b3a22 }), 1, { name: 'pip', hip: 0.82 });
    k.add(pip.mesh); k.onDispose(() => pip.dispose());
    const P = [38.4, 1.14, 144.2]; k.talk({ p: P, name: 'Pip', lines: ['Welcome to Lollipop Isle. Please do not lick the mountain.', 'The chute off the top is pure candy cane. Hit the jump at the bottom!', 'Marshmallows are for bouncing on. Trust me.', 'A golden doughnut fell into my waffle bowl. Finders keepers.'] });
    // ---- the gummy bears, out for a stroll
    const bears = new Herd(gummy(), 26, { name: 'gummies', hip: 0.34 }); k.add(bears.mesh); k.onDispose(() => bears.dispose());
    const B = k.scatter(26, { inland: 24, keep: (x, y) => y < 8 }).map(([x, , z], i) => ({ x, z, a: i * 2.4, r: 3 + (i % 5) * 2, w: (i % 2 ? 1 : -1) * (0.12 + (i % 3) * 0.05), tint: SWEETS[i % SWEETS.length], s: 0.8 + (i % 4) * 0.2 }));
    k.onLife((dt, t, c) => {
      pip.set(0, k.x + P[0], P[1], k.z + P[2], Math.atan2(c.p[0] - k.x - P[0], c.p[2] - k.z - P[2]), { rate: 1.4, amp: 0.3, tint: PINK }); pip.flush(1);
      let n = 0; for (const q of B) { const a = q.a + t * q.w, x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r, hop = Math.abs(Math.sin(t * 3 + q.a)) * 0.18; bears.set(n++, k.x + x, g(x, z) + hop, k.z + z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { rate: 9, phase: q.a, scale: q.s, tint: q.tint }); }
      bears.flush(n);
    });
    // ---- golden doughnuts
    k.secret('summit', [6, 49.6, -64]); k.secret('bowl', [70, 2.1, 100]); k.secret('ring', [-62, 5.6, 100]);
    // lamps for after dark
    for (const [x, z] of [[-38, 76], [38, 76], [-38, 148], [38, 148]]) { b.cyl(x, 1.14, z, 0.1, 4.2, 0.08, 6, { c: WHITE, mat: MAT.PAINT }); b.glow({ p: [x, 4.5, z], c: 0xffd1e8, r: 1.6 }); b.at(x, 4.5, z, () => b.revolve([[0, -0.35], [0.3, -0.25], [0.42, 0], [0.3, 0.25], [0, 0.35]], 10, { c: 0xffd1e8, mat: MAT.GLOW, solid: false }, { side: 'out' })); }
  },
});
