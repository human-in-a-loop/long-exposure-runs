// Hamper Isle: somebody very large left their lunch out, and it turns out to be a skate park. A long chute off a
// three-layer cake into a jelly, a teacup you can carve round, a toaster that fires you into the sky, a straw to grind
// from the top of the cake to the ground, a loop, and the ants, who were here first. All original.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { person } from '../things.js';
import { frames, resample, track, circle } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.js';

const RED = 0xd8454c, PINK = 0xf4a8b0, CREAM = 0xfff1d8, SPONGE = 0xe8b465, CHOC = 0x6b3a22, WHITE = 0xfbf7f2, BLUE = 0x4a86c8, CHROME = 0xc8ced6, GREEN = 0x7aa84a, BERRY = 0xe0283e;
export const CAKE = { x: 0, z: -30, top: 27.2 }, TOASTER = { x: 46, z: 16, top: 7.2 }, JELLY = { x: 0, z: 70 }, CUP = { x: -50, z: 20 };
// the long slice: off the top of the cake, southwards, down to the blanket
export const SLICE = track(-30, CAKE.top, 0).line(12).arc(-30, 8).lineToY(6.6).arc(0, 22).line(8).pts;

function height(x, z) {
  const roll = 3.4 + 2.4 * Math.sin(x * 0.037) * Math.cos(z * 0.031) + 1.3 * Math.sin(x * 0.083 + z * 0.061);
  const flat = 1 - smoothstep(82, 108, Math.max(Math.abs(x), Math.abs(z)));                        // the blanket lies flat
  return lerp(Math.max(1.6, roll), 2.4, flat);
}
const colour = (x, y, z, ny) => ny < 0.7 ? CHOC : Math.sin(x * 0.09 + 2) * Math.cos(z * 0.11) > 0.35 ? 0x8fbf5a : GREEN;

/** An ant the size of a dog, carrying a crumb. */
function ant() {
  const s = new Shape({ gloss: 0.9, c: 0x3a2620 });
  s.at(0, 0.62, -0.62, () => s.ball(0.42, 0.34, 0.55, 10, 7));
  s.at(0, 0.55, 0.02, () => s.ball(0.24, 0.22, 0.3, 8, 6));
  s.with({ part: PART.HEAD }, () => {
    s.at(0, 0.66, 0.48, () => s.ball(0.3, 0.28, 0.3, 10, 7));
    for (const x of [-1, 1]) { s.with({ c: WHITE }, () => s.at(x * 0.15, 0.76, 0.72, () => s.ball(0.085, 0.1, 0.06, 6, 4))); s.rod([x * 0.12, 0.88, 0.6], [x * 0.34, 1.2, 0.86], 0.022); s.rod([x * 0.34, 1.2, 0.86], [x * 0.4, 1.14, 1.1], 0.022); }
  });
  for (const [z, side, part] of [[0.3, 1, PART.LEG_A], [0.3, -1, PART.LEG_B], [0, 1, PART.LEG_B], [0, -1, PART.LEG_A], [-0.3, 1, PART.LEG_A], [-0.3, -1, PART.LEG_B]]) {
    s.with({ part }, () => { s.rod([side * 0.16, 0.52, z], [side * 0.56, 0.7, z * 1.5], 0.035); s.rod([side * 0.56, 0.7, z * 1.5], [side * 0.72, 0.03, z * 1.9], 0.03); });
  }
  s.with({ slot: 1, c: 0xffffff }, () => s.at(0, 1.18, -0.3, { yaw: 0.5, roll: 0.3 }, () => s.box(-0.36, -0.22, -0.3, 0.36, 0.22, 0.3)));
  return s;
}
/** The way the ants go: round the blanket and back, as [x, z]. */
export const TRAIL = [[-92, 62], [-30, 66], [-18, 34], [12, 36], [30, 2], [66, -4], [86, 34], [70, 78], [20, 90], [-60, 88]];
const legs = TRAIL.map((a, i) => { const b = TRAIL[(i + 1) % TRAIL.length]; return { a, dx: b[0] - a[0], dz: b[1] - a[1], len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
const ROUND = legs.reduce((n, q) => n + q.len, 0);
/** Where s metres along the trail is: [x, z, yaw]. */
export function trail(s) {
  let u = ((s % ROUND) + ROUND) % ROUND;
  for (const q of legs) { if (u <= q.len) return [q.a[0] + q.dx * u / q.len, q.a[1] + q.dz * u / q.len, Math.atan2(q.dx, q.dz)]; u -= q.len; }
  return [TRAIL[0][0], TRAIL[0][1], 0];
}

export const PICNIC = definePlace({
  id: 'picnic', name: 'Hamper Isle', sub: 'Somebody very large left their lunch out', tag: 'Lunch for giants', kind: 'island',
  look: ['#e5656c', '#fff1d0'], chaos: ['bounce', 'bees'],
  chart(g, S, disc) { disc(S.x, S.z, 74, '#e8747a'); disc(S.x, S.z - 30, 28, '#fff1d8'); disc(S.x, S.z - 30, 12, '#f4a8b0'); disc(S.x - 50, S.z + 20, 13, '#fbf7f2'); disc(S.x, S.z + 70, 10, '#8fd68a'); },
  spawns: [
    { id: 'picnic-cake', name: 'Top of the Cake', desc: 'The long slice: a chute off three layers of cake, into a jelly', p: [0, 27.3, -31], yaw: 0 },
    { id: 'picnic-blanket', name: 'The Blanket', desc: 'A teacup bowl, a toaster that fires you, a loop and the ants', p: [14, 3.2, 68], yaw: 180 },
  ],
  land: () => ({ height, blend: [14, 40], colour, sand: 0xf4dca0, mat: MAT.PLAIN, surf: SURF.CONCRETE }),
  build(b, k) {
    const g = k.ground, paint = (c) => ({ c, mat: MAT.PAINT, surf: SURF.CONCRETE }), show = (c) => ({ c, mat: MAT.PAINT, solid: false });
    // ---- the blanket: a checked top and a hem. The checks are the surface itself, so that nothing lies on anything
    b.box(-72, 1.8, -72, 72, 3.0, 72, paint(RED), { faces: 'xXzZ' });
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const x = -72 + i * 12, z = -72 + j * 12; b.quad([x, 3.0, z + 12], [x + 12, 3.0, z + 12], [x + 12, 3.0, z], [x, 3.0, z], paint([CREAM, PINK, RED][(i % 2) + (j % 2)]));
    }
    // ---- the cake: three layers with icing between, strawberries round the edges and candles on top
    const C = CAKE;
    for (const [y0, y1, r, c, seg] of [[3, 12, 26, SPONGE, 40], [12, 20, 18, PINK, 32], [20, C.top, 11, SPONGE, 26]]) {
      b.cyl(C.x, y0, C.z, r, y1 - 0.7, r, seg, paint(c), { cap: false });
      b.cyl(C.x, y1 - 0.7, C.z, r + 0.35, y1, r + 0.35, seg, paint(CREAM));
      b.cyl(C.x, (y0 + y1) / 2 - 0.3, C.z, r + 0.16, (y0 + y1) / 2 + 0.3, r + 0.16, seg, show(CHOC), { cap: false });
      for (let i = 0; i < 14; i++) {
        const a = (i + 0.5) / 14 * TAU, x = C.x + Math.cos(a) * (r - 1.5), z = C.z + Math.sin(a) * (r - 1.5);
        if (Math.abs(x) < 6 && z > C.z) continue;                                                  // not in the chute
        b.cyl(x, y1, z, 0.75, y1 + 1.15, 0.08, 8, show(BERRY)); b.cyl(x, y1 + 1.1, z, 0.4, y1 + 1.3, 0.02, 6, show(GREEN));
      }
    }
    for (const [x, z] of [[-6, -34], [6, -34], [0, -39]]) {
      b.cyl(x, C.top, z, 0.28, C.top + 3.2, 0.28, 8, { c: BLUE, mat: MAT.PAINT }); b.cyl(x, C.top + 3.2, z, 0.2, C.top + 3.95, 0.02, 6, { c: 0xffd23f, mat: MAT.GLOW, solid: false }); b.glow({ p: [x, C.top + 3.7, z], c: 0xffc860, r: 1.1 });
    }
    // ---- the long slice, the kicker and the jelly
    const F = frames(resample(SLICE.map(([z, y]) => [0, y, z]), 1.6));
    b.channel(F, { w: 7, R: 3, h: 1.4, deck: 0.8, skirt: 2.2, style: paint(CREAM), deckStyle: { c: SPONGE }, wallStyle: { c: PINK }, guide: 0.5 });
    b.at(0, 3.0, 34, 0, () => b.kicker({ w: 6, h: 1.0, angle: 24, style: paint(CHOC) }));
    b.gap({ name: 'Into the Jelly', pts: 800, a: [-6, 2.5, 33, 6, 6, 40], b: [-9, 2.5, 48, 9, 12, 90] });
    b.at(JELLY.x, 3.0, JELLY.z, () => b.revolve([[7.6, 0], [7.1, 0.34], [5, 0.52], [0, 0.56]], 32, { c: 0x6fd67a, mat: MAT.PAINT }, { side: 'out' }));
    // ---- the straw: a grind rail from the top of the cake all the way to the blanket
    b.rail([[-10.6, C.top + 0.7, C.z], [-22, 17.6, C.z], [-37, 4.2, C.z], [-46, 3.7, C.z]], { r: 0.14, c: RED, posts: 0 });
    for (let i = 1; i < 12; i++) { const t = i / 12, x = lerp(-11.5, -36, t), y = lerp(C.top + 0.05, 4.3, t); b.cyl(x, y - 0.42, C.z, 0.18, y - 0.1, 0.18, 8, show(WHITE)); }
    // ---- the teacup: a bowl you can carve, on its saucer, with a handle
    const U = CUP, hole = circle(9, undefined, U.x, U.z);
    b.cyl(U.x, 3.0, U.z, 22, 3.06, 22, 36, show(WHITE));
    b.deck([[U.x - 14, U.z - 12], [U.x - 14, U.z + 12], [U.x + 14, U.z + 12], [U.x + 14, U.z - 12]], [hole], 5.4, paint(WHITE));
    b.bowl({ outline: hole, R: 2.4, depth: 2.3, lipY: 5.4, style: paint(0xe6eef8), floor: { c: 0xa8673a }, copingStyle: { c: BLUE } });
    for (const [x, z, yaw, w] of [[U.x, U.z - 16, 0, 28], [U.x, U.z + 16, 180, 28], [U.x - 18, U.z, 90, 24], [U.x + 18, U.z, 270, 24]]) b.at(x, 3.0, z, yaw, () => b.bank({ w, len: 4, h: 2.4, back: false, style: paint(BLUE) }));
    b.tube(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + i / 12 * Math.PI; return [U.x - 19 - Math.cos(a) * 6, 8.5 + Math.sin(a) * 4.5, U.z]; }), 0.9, show(BLUE), { seg: 10 });
    // ---- the toaster: ride up either side and drop on to the toast
    const T = TOASTER;
    b.box(T.x - 6, 3, T.z - 4.5, T.x + 6, T.top, T.z + 4.5, { c: CHROME, mat: MAT.METAL, surf: SURF.CONCRETE }, { faces: 'xXYzZ' });
    for (const [x, yaw] of [[T.x - 14, 90], [T.x + 14, 270]]) b.at(x, 3.0, T.z, yaw, () => b.bank({ w: 9, len: 8, h: T.top - 3, back: false, style: paint(RED) }));
    b.box(T.x - 1, 4.6, T.z + 4.5, T.x + 1, 5.4, T.z + 5.6, show(0x2a2730));
    for (const z of [T.z - 2.2, T.z + 2.2]) {
      b.box(T.x - 4, T.top - 0.1, z - 0.9, T.x + 4, T.top + 0.05, z + 0.9, show(0x3a2420), { faces: 'xXYzZ' });
      for (const s of [-1, 1]) b.glow({ p: [T.x + s * 3.2, T.top + 0.35, z], c: 0xff8a3a, r: 0.9 });
    }
    // ---- a loop of pretzel, with something to get you up to speed
    b.at(52, 3.0, -30, 0, () => b.loop({ R: 4, w: 3.6, drift: 3.8, style: paint(0xb26a2c), shellStyle: { c: 0x8a4a1c } }));
    b.box(50.2, 2.9, -53, 53.8, 3.05, -47, show(0xffd23f), { faces: 'xXYzZ' });
    k.boost({ p: [52, 3.05, -50], r: 2.6, yaw: 0, speed: 19 });
    // ---- cutlery lying about, to grind
    for (const [x, z, yaw, len] of [[24, 46, 40, 18], [-24, 50, -24, 16]]) b.at(x, 3.0, z, yaw, () => { b.ledge({ w: 1.5, h: 0.5, len, style: { c: CHROME, mat: MAT.METAL } }); b.box(-1.6, 0, len, 1.6, 0.3, len + 4, { c: CHROME, mat: MAT.METAL }); });
    // ---- bread rolls, peas and sugar lumps out in the grass
    for (const [x, y, z] of k.scatter(52, { inland: 14, keep: (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) > 80 })) {
      const n = k.rand(), r = 1 + k.rand() * 2.4;
      if (n < 0.5) b.at(x, y - 0.2, z, () => b.revolve([[r, 0], [r * 0.96, r * 0.34], [r * 0.7, r * 0.62], [0, r * 0.74]], 14, paint(0xd99a4a), { side: 'out' }));
      else if (n < 0.75) b.at(x, y, z, () => b.revolve([[0, -0.2], [r * 0.5, 0.05], [r * 0.62, r * 0.5], [r * 0.4, r * 0.95], [0, r * 1.05]], 12, paint(0x6fbf3a), { side: 'out' }));
      else b.at(x, y, z, k.rand() * 90, () => b.box(-r * 0.5, -0.2, -r * 0.5, r * 0.5, r * 0.8, r * 0.5, paint(WHITE)));
    }
    // ---- lamps for after dark
    for (const [x, z] of [[-30, 66], [30, 66], [-68, -40], [68, -52], [66, 40]]) { b.cyl(x, 3.0, z, 0.12, 6.4, 0.09, 6, show(WHITE)); b.cyl(x, 6.4, z, 0.45, 7.2, 0.45, 10, { c: 0xffe0a0, mat: MAT.GLOW, solid: false }); b.glow({ p: [x, 6.8, z], c: 0xffd890, r: 1.7 }); }
    // ---- Tansy, who keeps count of the ants
    const P = [11, 3.0, 60];
    const tansy = new Herd(person({ apron: 0x8fbf5a, hat: CREAM, pants: 0x6b3a22 }), 1, { name: 'tansy', hip: 0.82 }); k.add(tansy.mesh); k.onDispose(() => tansy.dispose());
    k.talk({ p: P, name: 'Tansy', lines: [
      'Somebody very big left their lunch out. We have decided to live on it.',
      'The long slice off the cake goes straight into the jelly. Nobody has complained. Out loud.',
      'Drop on to the toaster slots. Do not ask what happens to the toast.',
      'The ants are friendly. The ants are also in charge.',
    ] });
    // ---- the jelly soaks up your speed and wobbles you back into the air; the toaster fires you and lets you down gently
    let jellied = 0, toasted = 0;
    const up = (sk, speed, c) => {
      if (sk.foot) { sk.v[1] = speed; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = sk.p[1]; } else { sk._launch?.(false); sk.v[1] = speed; }
      c.sound?.('boing', { speed }); c.kick?.(0.25);
    };
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p, v = sk.v, x = p[0] - k.x, z = p[2] - k.z; jellied = Math.max(0, jellied - dt); toasted = Math.max(0, toasted - dt);
      if (sk.mode === 'bail' || sk.foot?.horse) return;
      if (toasted > 0 && toasted < 3.6 && v[1] < -10.5) v[1] = -10.5;
      if (v[1] > 1) return;
      if (!jellied && p[1] > 3 && p[1] < 4.4 && Math.hypot(x - JELLY.x, z - JELLY.z) < 7) { v[0] *= 0.25; v[2] *= 0.25; up(sk, 9, c); jellied = 2.5; }
      else if (!toasted && Math.abs(p[1] - TOASTER.top) < 0.7 && Math.abs(x - TOASTER.x) < 4 && Math.abs(Math.abs(z - TOASTER.z) - 2.2) < 1.1) { v[0] *= 0.3; v[2] *= 0.3; up(sk, 24, c); toasted = 6; c.toast?.('Pop!', 'rocket'); }
    });
    // ---- the ants
    const ants = new Herd(ant(), 36, { name: 'ants', hip: 0.55 }); k.add(ants.mesh); k.onDispose(() => ants.dispose());
    k.onLife((dt, t, c) => {
      tansy.set(0, k.x + P[0], P[1], k.z + P[2], Math.atan2(c.p[0] - k.x - P[0], c.p[2] - k.z - P[2]), { rate: 1.4, amp: 0.3, tint: PINK }); tansy.flush(1);
      for (let i = 0; i < 36; i++) {
        const [x, z, yaw] = trail(i * ROUND / 36 + t * 1.7), y = Math.max(Math.abs(x), Math.abs(z)) < 72 ? 3.0 : g(x, z);
        ants.set(i, k.x + x, y, k.z + z, yaw, { scale: 1.1 + (i % 3) * 0.18, rate: 7, amp: 0.8, phase: i * 1.7, tint: [CREAM, BERRY, SPONGE, 0x6fbf3a][i % 4] });
      }
      ants.flush(36);
    });
    // ---- golden doughnuts
    k.secret('cake', [0, C.top + 1.6, -41]); k.secret('cup', [U.x, 4.4, U.z]); k.secret('toast', [T.x, 19, T.z - 2.2]);
  },
});
