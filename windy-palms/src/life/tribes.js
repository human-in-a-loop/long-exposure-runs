// Who lives on the islands: four tribes in their own get-up, the animals they share them with (and the ones that have the
// three small islands to themselves), and the things that move there (kites, windmill sails, smoke off the volcano,
// spouting water, fireflies and crystal motes). Nothing on an island runs unless you are near it.
import { Shape, shapeMaterial, Batch } from './shape.js';
import { makePeople, stranger, drawPerson, gesture, PROP } from './people.js';
import { SITES, groundOn } from '../world/isles.js';
import { ISLES } from '../world/isle.js';
import { rng, TAU, clamp, wrapPi, damp } from '../core/math.js';

const NEAR = 260, DOWN = -5.4;       // metres beyond an island's own size at which it wakes; nobody wades deeper than this

// ------------------------------------------------------------------------------------------------ what they wear

const c = (col, o) => ({ c: col, gloss: 0, ...o });
/** The four tribes: what they are called, what they say, the colours of their clothes and the thing that marks them out. */
export const TRIBES = {
  frost: {
    name: 'Longscarf Clan', count: 9, names: ['Pim', 'Orsa', 'Tuft', 'Nell', 'Bruno'],
    say: ['Cold? Never heard of it. Have a scarf.', 'The ice run goes all the way to the sea. So did my hat.', 'Mind the penguins. They mind you right back.', 'I am knitting a scarf for the mountain. Nearly halfway.', 'Lean back on the steep part. Then lean back some more.'],
    shirts: [0x2f5aa8, 0xa8324a, 0x2a7f7a, 0x6b3f8a], trousers: [0x2c2a3a, 0x3a4a6b, 0x5a4636], flags: 4,
    wear(s) {
      s.with(c(0xe8453c), () => { s.at(0, 1.72, -0.005, () => s.cyl(0, 0.1, 0.175, 0.13, 10)); s.at(0, 1.855, -0.01, () => s.ball(0.13, 0.07, 0.13)); s.at(0, 1.33, 0, () => s.cyl(0, 0.11, 0.145, 0.125, 10)); });
      s.with(c(0xfff4e2), () => { s.at(0, 1.71, -0.005, () => s.cyl(0, 0.04, 0.185, 0.18, 10)); s.at(0, 1.97, -0.01, () => s.ball(0.075)); });
      for (let k = 0; k < 6; k++) s.with(c(k % 2 ? 0xfff4e2 : 0xe8453c), () => s.box(-0.04, 1.3 - (k + 1) * 0.11, -0.19, 0.1, 1.3 - k * 0.11, -0.15));
    },
  },
  moss: {
    name: 'Fernfolk', count: 9, names: ['Sorrel', 'Bramble', 'Yew', 'Moth', 'Clover'],
    say: ['Step softly. The mushrooms gossip.', 'Our houses grow a little every spring. So does the climb.', 'The frogs here are large and very polite.', 'Vine lift up, spiral down. Everybody does the spiral down.', 'The fireflies keep the hours. They are usually late.'],
    shirts: [0x4f7a3a, 0x7a5a32, 0x8aa843, 0x35685a], trousers: [0x5a4632, 0x4a5a34, 0x6b5a4c], flags: 2,
    wear(s) {
      s.with(c(0x55913d), () => { s.at(0, 1.72, 0, () => s.cyl(0, 0.045, 0.172, 0.168, 10, { caps: false })); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, x = Math.sin(a) * 0.17, z = Math.cos(a) * 0.17; s.leaf([[x - Math.cos(a) * 0.05, 1.75, z + Math.sin(a) * 0.05], [x * 1.25, 1.89, z * 1.25], [x + Math.cos(a) * 0.05, 1.75, z - Math.sin(a) * 0.05]]); } });
      s.with(c(0xe9d8ae), () => { for (const d of [-1, 1]) { s.rod([d * 0.1, 1.76, 0], [d * 0.27, 2.02, -0.04], 0.018); s.rod([d * 0.19, 1.9, -0.02], [d * 0.34, 1.93, 0], 0.014); } });
      s.with(c(0x3f7a34), () => s.leaf([[-0.19, 1.36, -0.13], [-0.29, 0.66, -0.28], [0, 0.56, -0.31], [0.29, 0.66, -0.28], [0.19, 1.36, -0.13]]));
    },
  },
  ember: {
    name: 'Cinder Cooks', count: 8, names: ['Basil', 'Pepper', 'Sage', 'Nutmeg', 'Ladle'],
    say: ['Soup is on. The mountain does the heating.', 'No skating in the crater. Fine. Skate in the crater.', 'The secret ingredient is ash. It is not much of a secret.', 'If it rumbles, stir faster.', 'The tortoises taste everything. Nobody has stopped them.'],
    shirts: [0xf6f1e6, 0xf3dfb8, 0xe8e0d4], trousers: [0x26222e, 0x4a3038, 0x5a2a2a], flags: 4,
    wear(s) {
      s.with(c(0xfffaf0), () => { s.at(0, 1.73, -0.005, () => s.cyl(0, 0.2, 0.135, 0.15, 10)); s.at(0, 1.97, -0.005, () => s.ball(0.19, 0.11, 0.19, 10, 5)); });
      s.with(c(0xc3322b), () => { s.leaf([[-0.15, 1.12, 0.165], [-0.18, 0.62, 0.175], [0.18, 0.62, 0.175], [0.15, 1.12, 0.165]]); s.box(-0.19, 1.08, -0.16, 0.19, 1.14, 0.16); });
    },
  },
  mesa: {
    name: 'Kite Riders', count: 9, names: ['Gust', 'Zephyra', 'Dusty', 'Flap', 'Skye'],
    say: ['Good wind today. Bad day to be a hat.', 'We race kites at dusk. The llamas judge.', 'The slot is faster if you stop screaming.', 'My kite saw it rain whales once. It has not been the same.', 'Jump off the butte. The ramp is mostly where you want it.'],
    shirts: [0xff7f3b, 0xff4f8b, 0x25c0b7, 0xf2ac2e], trousers: [0x6b5a4c, 0x3a4a6b, 0x8b4a5e], flags: 0,
    wear(s) {
      s.with(c(0x25c0b7), () => s.at(0, 1.71, 0, () => s.cyl(0, 0.05, 0.172, 0.17, 10, { caps: false })));
      for (const d of [-1, 1]) { s.with(c(0xfff4e2), () => s.leaf([[d * 0.15, 1.73, -0.02], [d * 0.27, 2.0, -0.12], [d * 0.18, 1.98, -0.06]])); s.with(c(0xe8453c), () => s.leaf([[d * 0.27, 2.0, -0.12], [d * 0.33, 2.14, -0.19], [d * 0.21, 2.04, -0.09]])); }
      s.with(c(0xf2477f), () => s.at(0, 1.2, 0, () => s.cyl(0, 0.2, 0.25, 0.09, 8, { caps: false }))); s.with(c(0xffd23f), () => s.at(0, 1.06, 0, () => s.cyl(0, 0.14, 0.29, 0.25, 8, { caps: false })));
    },
  },
};

// ------------------------------------------------------------------------------------------------ the animals

const DARK = c(0x1d1a22), leg = (s, part, x, z, hip, r, col, foot) => s.with(c(col, { part }), () => { s.box(x - r, 0.08, z - r, x + r, hip + 0.05, z + r); s.with(c(foot ?? 0x3a3038, { part }), () => s.box(x - r * 1.15, 0, z - r * 1.15, x + r * 1.15, 0.09, z + r * 1.4)); });
const legs = (s, x, lz, hip, r, col, foot) => { leg(s, 1, x, lz, hip, r, col, foot); leg(s, 2, -x, lz, hip, r, col, foot); leg(s, 3, x, -lz, hip, r, col, foot); leg(s, 4, -x, -lz, hip, r, col, foot); };
const eyes = (s, x, y, z, r = 0.025) => { for (const d of [-1, 1]) s.with(DARK, () => s.at(d * x, y, z, () => s.ball(r, r, r, 6, 4))); };
const head = (col, o) => c(col, { part: 5, ...o });

/** Shapes, then how each behaves: top speed, how far off it bolts from you, how much room it keeps, stride. */
export const BEASTS = {
  goat: { n: 8, speed: 1.3, shy: 5, hip: 0.46, lz: 0.26, neck: [0.7, 0.3], stride: 9, draw(s) {
    const w = 0xf1ece0; s.with(c(w), () => s.at(0, 0.64, 0, () => s.ball(0.23, 0.23, 0.42))); legs(s, 0.13, 0.26, 0.5, 0.045, w);
    s.with(head(w), () => { s.rod([0, 0.7, 0.28], [0, 0.98, 0.45], 0.09); s.at(0, 1.02, 0.52, () => s.ball(0.11, 0.12, 0.17)); s.with(head(0x5a4632), () => { for (const d of [-1, 1]) { s.rod([d * 0.06, 1.1, 0.48], [d * 0.12, 1.3, 0.38], 0.025); s.rod([d * 0.12, 1.3, 0.38], [d * 0.14, 1.28, 0.24], 0.018); } }); s.with(head(0xd8d0c0), () => s.rod([0, 0.93, 0.62], [0, 0.82, 0.6], 0.03)); });
    s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.085, 1.05, 0.6, () => s.ball(0.022, 0.022, 0.022, 6, 4)); });
  } },
  penguin: { n: 10, speed: 0.55, shy: 3, hip: 0.14, lz: 0, neck: [0.75, 0], stride: 14, waddle: 0.14, wet: true, draw(s) {
    s.with(c(0x26222e), () => s.at(0, 0.45, 0, () => s.ball(0.23, 0.38, 0.2, 10, 7))); s.with(c(0xfff8ee), () => s.at(0, 0.41, 0.06, () => s.ball(0.17, 0.3, 0.16, 10, 6)));
    for (const [d, p] of [[1, 1], [-1, 2]]) { s.with(c(0xf59a2a, { part: p }), () => s.box(d * 0.04, 0, -0.04, d * 0.17, 0.06, 0.2)); s.with(c(0x26222e), () => s.at(d * 0.24, 0.48, 0, { roll: d * 0.35 }, () => s.ball(0.04, 0.2, 0.09))); }
    s.with(head(0x26222e), () => s.at(0, 0.87, 0.02, () => s.ball(0.15, 0.15, 0.15))); s.with(head(0xf59a2a), () => s.at(0, 0.85, 0.2, () => s.ball(0.035, 0.03, 0.09))); s.with(head(0xfff8ee), () => { for (const d of [-1, 1]) s.at(d * 0.08, 0.91, 0.13, () => s.ball(0.038)); }); s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.085, 0.915, 0.165, () => s.ball(0.018)); });
  } },
  deer: { n: 7, speed: 1.5, shy: 10, hip: 0.76, lz: 0.34, neck: [1.05, 0.38], stride: 6.5, draw(s) {
    const w = 0xa9764a; s.with(c(w), () => s.at(0, 0.98, 0, () => s.ball(0.23, 0.26, 0.54))); legs(s, 0.12, 0.34, 0.8, 0.038, w); s.with(c(0xfff4e2), () => s.at(0, 1.07, -0.53, () => s.ball(0.09, 0.1, 0.07)));
    s.with(head(w), () => { s.rod([0, 1.08, 0.38], [0, 1.52, 0.62], 0.085); s.at(0, 1.57, 0.69, () => s.ball(0.11, 0.11, 0.19)); for (const d of [-1, 1]) s.leaf([[d * 0.08, 1.64, 0.62], [d * 0.24, 1.73, 0.58], [d * 0.1, 1.57, 0.6]]); });
    s.with(head(0xf1e3c0), () => { for (const d of [-1, 1]) { s.rod([d * 0.06, 1.66, 0.65], [d * 0.24, 2.02, 0.54], 0.022); s.rod([d * 0.15, 1.85, 0.6], [d * 0.14, 2.03, 0.72], 0.016); s.rod([d * 0.21, 1.96, 0.56], [d * 0.4, 2.02, 0.52], 0.015); } });
    s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.09, 1.6, 0.76, () => s.ball(0.022)); s.at(0, 1.55, 0.87, () => s.ball(0.035)); });
  } },
  frog: { n: 8, speed: 2.4, shy: 4, hip: 0.2, lz: 0.25, neck: [0.5, 0.3], stride: 3.2, hop: 1.1, draw(s) {
    const w = 0x6fbf3f; s.with(c(w, { gloss: 0.5 }), () => s.at(0, 0.45, 0, () => s.ball(0.52, 0.38, 0.6, 10, 7))); s.with(c(0xd9ec8a), () => s.at(0, 0.36, 0.14, () => s.ball(0.4, 0.27, 0.48)));
    for (const d of [-1, 1]) { s.with(c(0x58a834), () => { s.at(d * 0.46, 0.22, -0.2, () => s.ball(0.2, 0.2, 0.32)); s.box(d * 0.28, 0, 0.36, d * 0.5, 0.1, 0.66); s.box(d * 0.34, 0, -0.1, d * 0.72, 0.08, 0.24); }); s.with(head(w), () => s.at(d * 0.23, 0.78, 0.3, () => s.ball(0.15))); s.with(head(0xfff8d0), () => s.at(d * 0.24, 0.81, 0.4, () => s.ball(0.085))); s.with(head(0x1d1a22), () => s.at(d * 0.25, 0.82, 0.47, () => s.ball(0.04))); }
    s.with(DARK, () => s.box(-0.3, 0.45, 0.585, 0.3, 0.48, 0.6));
  } },
  tortoise: { n: 6, speed: 0.35, shy: 0, hip: 0.42, lz: 0.5, neck: [0.6, 0.7], stride: 7, draw(s) {
    s.with(c(0x5c5a32, { gloss: 0.35 }), () => s.at(0, 0.72, 0, () => s.ball(0.78, 0.55, 0.95, 12, 8))); s.with(c(0x8a7d42), () => { for (const [x, z] of [[0, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) s.at(x, 1.24 - (x || z ? 0.13 : 0), z, () => s.ball(0.24, 0.07, 0.24, 6, 3)); }); s.with(c(0xb7a46a), () => s.at(0, 0.5, 0, () => s.ball(0.7, 0.2, 0.86)));
    legs(s, 0.52, 0.52, 0.45, 0.14, 0x8f8a55, 0x6b6a40); s.with(head(0x8f8a55), () => { s.rod([0, 0.62, 0.75], [0, 0.95, 1.18], 0.12); s.at(0, 1.0, 1.24, () => s.ball(0.17, 0.15, 0.22)); }); s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.13, 1.05, 1.36, () => s.ball(0.028)); });
  } },
  crab: { n: 12, speed: 1.6, shy: 4, hip: 0.2, lz: 0.08, neck: [0.3, 0.1], stride: 16, side: true, wet: true, draw(s) {
    const w = 0xe0432f; s.with(c(w, { gloss: 0.5 }), () => s.at(0, 0.22, 0, () => s.ball(0.3, 0.13, 0.2)));
    for (const d of [-1, 1]) { s.with(c(w), () => { s.rod([d * 0.22, 0.22, 0.14], [d * 0.34, 0.26, 0.34], 0.035); s.at(d * 0.36, 0.28, 0.4, () => s.ball(0.11, 0.08, 0.13)); }); s.rod([d * 0.08, 0.3, 0.12], [d * 0.09, 0.44, 0.16], 0.016); s.with(DARK, () => s.at(d * 0.09, 0.46, 0.165, () => s.ball(0.035)));
      for (let k = 0; k < 3; k++) s.with(c(0xc4362a, { part: 1 + ((k + (d > 0 ? 0 : 1)) % 2) }), () => { s.rod([d * 0.24, 0.2, 0.08 - k * 0.1], [d * 0.45, 0.26, 0.1 - k * 0.13], 0.022); s.rod([d * 0.45, 0.26, 0.1 - k * 0.13], [d * 0.54, 0, 0.1 - k * 0.15], 0.018); }); }
  } },
  llama: { n: 8, speed: 1.1, shy: 3, hip: 0.8, lz: 0.32, neck: [1.15, 0.36], stride: 6, draw(s) {
    const w = 0xf0ddbc; s.with(c(w), () => { s.at(0, 1.05, 0, () => s.ball(0.3, 0.33, 0.55)); s.at(0, 1.2, -0.35, () => s.ball(0.2, 0.2, 0.22)); }); legs(s, 0.15, 0.32, 0.85, 0.055, 0xd8bd92);
    s.with(c(0xf2477f), () => s.box(-0.32, 1.28, -0.2, 0.32, 1.37, 0.2)); s.with(c(0x25c0b7), () => s.box(-0.33, 1.29, -0.07, 0.33, 1.38, 0.07));
    s.with(head(w), () => { s.rod([0, 1.18, 0.36], [0, 1.92, 0.56], 0.13); s.at(0, 1.99, 0.65, () => s.ball(0.13, 0.14, 0.23)); for (const d of [-1, 1]) s.rod([d * 0.07, 2.08, 0.58], [d * 0.11, 2.31, 0.54], 0.032); }); s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.11, 2.03, 0.73, () => s.ball(0.025)); s.at(0, 1.96, 0.87, () => s.ball(0.04, 0.03, 0.02)); });
  } },
  strider: { n: 7, speed: 2.4, shy: 12, hip: 1.18, lz: 0, neck: [1.5, 0.3], stride: 4.2, run: 3, draw(s) {
    const w = 0x2aa59a; s.with(c(w), () => s.at(0, 1.45, -0.05, () => s.ball(0.34, 0.34, 0.52))); for (const [d, p] of [[1, 1], [-1, 2]]) s.with(c(0xf59a2a, { part: p }), () => { s.box(d * 0.14 - 0.035, 0.06, -0.035, d * 0.14 + 0.035, 1.22, 0.035); s.box(d * 0.14 - 0.09, 0, -0.06, d * 0.14 + 0.09, 0.07, 0.2); });
    for (const [col, k] of [[0xf2477f, 0], [0xffd23f, 1], [0x8a4fd0, 2]]) s.with(c(col), () => s.leaf([[-0.08 + k * 0.08, 1.55, -0.42], [-0.34 + k * 0.34, 1.95 + (k === 1 ? 0.12 : 0), -0.95], [0.02 + k * 0.08, 1.42, -0.5]]));
    s.with(head(w), () => { s.rod([0, 1.55, 0.32], [0, 2.3, 0.52], 0.075); s.at(0, 2.38, 0.57, () => s.ball(0.13, 0.13, 0.16)); }); s.with(head(0xf59a2a), () => s.rod([0, 2.35, 0.68], [0, 2.3, 0.98], 0.045)); s.with(head(0xf2477f), () => s.leaf([[0, 2.48, 0.55], [0, 2.72, 0.42], [0, 2.46, 0.42]])); s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.11, 2.42, 0.66, () => s.ball(0.026)); });
  } },
};

// the strange ones, each with an island to itself
Object.assign(BEASTS, {
  mammoth: { n: 5, speed: 0.8, shy: 0, hip: 1.45, lz: 0.85, neck: [2.3, 1.3], stride: 3.6, draw(s) {
    const w = 0x7a5238; s.with(c(w), () => { s.at(0, 2.05, -0.15, () => s.ball(1.05, 1.0, 1.55, 12, 8)); s.at(0, 2.85, 0.45, () => s.ball(0.75, 0.55, 0.8, 10, 6)); }); legs(s, 0.62, 0.85, 1.55, 0.27, w, 0x4a3426);
    s.with(head(0x8a5e42), () => { s.at(0, 2.35, 1.6, () => s.ball(0.66, 0.74, 0.62, 10, 8)); const T = [[0, 2.15, 2.05], [0, 1.45, 2.4], [0, 0.8, 2.38], [0, 0.5, 2.65]]; T.forEach((p, i) => { if (i) s.rod(T[i - 1], p, 0.24 - i * 0.045); }); for (const d of [-1, 1]) s.leaf([[d * 0.55, 2.75, 1.5], [d * 1.2, 2.55, 1.25], [d * 1.05, 1.9, 1.35], [d * 0.55, 2.0, 1.55]]); });
    s.with(head(0xf8f0dc), () => { for (const d of [-1, 1]) { s.rod([d * 0.3, 1.95, 2.05], [d * 0.55, 1.15, 2.6], 0.095); s.rod([d * 0.55, 1.15, 2.6], [d * 0.5, 1.25, 3.25], 0.07); s.rod([d * 0.5, 1.25, 3.25], [d * 0.22, 1.7, 3.45], 0.045); } });
    s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.5, 2.5, 2.08, () => s.ball(0.06)); });
    s.with(c(0xe8453c), () => s.at(0, 2.9, -0.5, () => s.ball(0.9, 0.3, 0.55, 8, 4)));
  } },
  snail: { n: 6, speed: 0.2, shy: 0, hip: 0.1, lz: 0, neck: [0.7, 0.9], stride: 3, wet: true, draw(s) {
    s.with(c(0xd9c46a, { gloss: 0.6 }), () => { s.at(0, 0.32, 0.15, () => s.ball(0.55, 0.34, 1.6, 10, 6)); });
    s.with(c(0x8a4fb8, { gloss: 0.5 }), () => s.at(0, 1.35, -0.45, () => s.ball(0.72, 1.05, 1.05, 14, 10)));
    s.with(c(0xf2a0d0), () => { for (const d of [-1, 1]) for (const [y, z, r] of [[1.35, -0.45, 0.6], [1.5, -0.35, 0.4], [1.58, -0.28, 0.22]]) s.at(d * (0.5 + (0.6 - r) * 0.55), y, z, () => s.ball(0.2, r, r, 10, 6)); });
    s.with(head(0xd9c46a), () => { s.at(0, 0.66, 1.5, () => s.ball(0.34, 0.4, 0.36)); for (const d of [-1, 1]) s.rod([d * 0.14, 0.9, 1.6], [d * 0.32, 1.65, 1.85], 0.055); });
    s.with(head(0x1d1a22), () => { for (const d of [-1, 1]) s.at(d * 0.32, 1.7, 1.86, () => s.ball(0.11)); });
  } },
  salamander: { n: 8, speed: 1.4, shy: 5, hip: 0.3, lz: 0.55, neck: [0.45, 0.6], stride: 11, draw(s) {
    const w = 0x1f1a22; s.with(c(w, { gloss: 0.6 }), () => { s.at(0, 0.42, 0, () => s.ball(0.3, 0.22, 0.8, 10, 6)); s.rod([0, 0.42, -0.6], [0.12, 0.3, -1.3], 0.13); s.rod([0.12, 0.3, -1.3], [-0.1, 0.18, -1.9], 0.07); });
    legs(s, 0.34, 0.52, 0.34, 0.07, 0xff6a1a, 0xffb02a);
    s.with(c(0xff8a1a), () => { for (let i = 0; i < 7; i++) s.at((i % 2 ? 0.13 : -0.13), 0.6 - Math.abs(i - 3) * 0.012, -0.55 + i * 0.18, () => s.ball(0.09, 0.05, 0.1, 6, 4)); });
    s.with(head(w), () => s.at(0, 0.5, 0.92, () => s.ball(0.27, 0.18, 0.34))); s.with(head(0xffd23f), () => { for (const d of [-1, 1]) s.at(d * 0.17, 0.62, 1.06, () => s.ball(0.07)); });
  } },
  beetle: { n: 6, speed: 0.75, shy: 0, hip: 0.6, lz: 0.62, neck: [0.8, 0.6], stride: 6, draw(s) {
    s.with(c(0x1fb8a0, { gloss: 0.9 }), () => s.at(0, 1.05, -0.15, () => s.ball(0.85, 0.66, 1.15, 14, 9))); s.with(c(0x123c38), () => s.box(-0.025, 1.6, -1.05, 0.025, 1.73, 0.6));
    s.with(c(0xb0ff6a, { gloss: 0.8 }), () => { for (const d of [-1, 1]) for (const [y, z] of [[1.58, -0.55], [1.6, 0.05], [1.38, -0.95]]) s.at(d * 0.42, y, z, () => s.ball(0.12, 0.07, 0.15, 7, 4)); });
    legs(s, 0.78, 0.6, 0.68, 0.075, 0x22303a);
    s.with(head(0x22303a), () => { s.at(0, 0.82, 1.1, () => s.ball(0.42, 0.36, 0.4)); s.rod([0, 0.95, 1.4], [0, 1.45, 1.85], 0.09); s.rod([0, 1.45, 1.85], [0, 2.05, 1.75], 0.055); for (const d of [-1, 1]) s.rod([d * 0.2, 0.98, 1.35], [d * 0.55, 1.42, 1.65], 0.03); });
    s.with(head(0xffd23f), () => { for (const d of [-1, 1]) s.at(d * 0.3, 0.92, 1.38, () => s.ball(0.09)); });
  } },
  drumble: { n: 14, speed: 1.9, shy: 3.5, hip: 0.1, lz: 0, neck: [0.4, 0.1], stride: 3.6, hop: 0.8, draw(s) {
    const w = 0xbfa8ff; s.with(c(w), () => { s.at(0, 0.52, 0, () => s.ball(0.44, 0.42, 0.44, 12, 9)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; s.at(Math.cos(a) * 0.38, 0.52 + Math.sin(i * 2) * 0.18, Math.sin(a) * 0.38, () => s.ball(0.15, 0.15, 0.15, 6, 4)); } });
    s.with(c(0xfff4e2), () => { for (const d of [-1, 1]) s.at(d * 0.15, 0.62, 0.38, () => s.ball(0.11, 0.13, 0.08, 8, 6)); }); eyes(s, 0.15, 0.62, 0.46, 0.05);
    s.with(c(0xffd23f), () => { s.rod([0, 0.9, 0], [0, 1.22, -0.06], 0.02); s.at(0, 1.27, -0.07, () => s.ball(0.085)); for (const d of [-1, 1]) s.box(d * 0.08, 0, -0.04, d * 0.26, 0.09, 0.2); });
  } },
  prism: { n: 10, speed: 1.5, shy: 4, hip: 0.24, lz: 0.08, neck: [0.34, 0.1], stride: 15, side: true, wet: true, draw(s) {
    const w = 0x59e0f0; s.with(c(w, { gloss: 0.9 }), () => s.at(0, 0.26, 0, () => s.ball(0.34, 0.16, 0.26)));
    for (const [x, z, h, col] of [[0, -0.02, 0.62, 0xff8ae0], [0.17, -0.08, 0.4, 0xfff06a], [-0.18, 0.02, 0.45, 0x9a8aff], [0.05, -0.16, 0.34, 0x7affc0], [-0.06, 0.1, 0.3, 0xffffff]]) s.with(c(col, { gloss: 0.9 }), () => s.at(x, 0.34, z, () => s.cyl(0, h, 0.09, 0.005, 5, { caps: false })));
    for (const d of [-1, 1]) { s.with(c(w), () => { s.rod([d * 0.25, 0.26, 0.17], [d * 0.4, 0.32, 0.4], 0.04); s.at(d * 0.42, 0.34, 0.48, () => s.ball(0.12, 0.09, 0.14)); }); s.rod([d * 0.09, 0.36, 0.2], [d * 0.11, 0.5, 0.24], 0.02); s.with(DARK, () => s.at(d * 0.11, 0.52, 0.24, () => s.ball(0.04, 0.04, 0.04, 6, 4)));
      for (let k = 0; k < 3; k++) s.with(c(0x35a8c8, { part: 1 + ((k + (d > 0 ? 0 : 1)) % 2) }), () => { s.rod([d * 0.28, 0.24, 0.1 - k * 0.12], [d * 0.52, 0.3, 0.12 - k * 0.15], 0.028); s.rod([d * 0.52, 0.3, 0.12 - k * 0.15], [d * 0.62, 0.02, 0.13 - k * 0.16], 0.022); }); }
  } },
  hermit: { n: 10, speed: 0.6, shy: 3, hip: 0.3, lz: 0.2, neck: [0.45, 0.25], stride: 11, wet: true, draw(s) {
    const w = 0xd9684a; s.with(c(0xf1ead8), () => { s.at(0, 0.72, -0.2, () => s.ball(0.46, 0.42, 0.56, 12, 8)); s.at(0, 0.56, 0.2, () => s.ball(0.3, 0.22, 0.3)); for (const d of [-1, 1]) { s.rod([d * 0.3, 0.98, -0.2], [d * 0.62, 1.28, -0.34], 0.07); s.rod([d * 0.62, 1.28, -0.34], [d * 0.6, 1.56, -0.18], 0.035); } });
    s.with(DARK, () => { for (const d of [-1, 1]) s.at(d * 0.19, 0.76, 0.27, () => s.ball(0.12, 0.13, 0.08, 8, 6)); });
    s.with(c(w), () => s.at(0, 0.28, 0.2, () => s.ball(0.26, 0.13, 0.24)));
    for (const d of [-1, 1]) { s.with(c(w), () => { s.rod([d * 0.18, 0.26, 0.36], [d * 0.28, 0.24, 0.56], 0.045); s.at(d * 0.3, 0.26, 0.64, () => s.ball(0.12, 0.09, 0.15)); }); s.rod([d * 0.07, 0.36, 0.4], [d * 0.11, 0.56, 0.5], 0.022); s.with(DARK, () => s.at(d * 0.11, 0.58, 0.5, () => s.ball(0.045, 0.045, 0.045, 6, 4)));
      for (let k = 0; k < 2; k++) s.with(c(0xc4523a, { part: 1 + ((k + (d > 0 ? 0 : 1)) % 2) }), () => { s.rod([d * 0.2, 0.24, 0.16 - k * 0.2], [d * 0.5, 0.3, 0.2 - k * 0.26], 0.035); s.rod([d * 0.5, 0.3, 0.2 - k * 0.26], [d * 0.58, 0.02, 0.22 - k * 0.28], 0.028); }); }
  } },
});

// iPos x y z heading · iAnim stride phase, stride size, hip height, legs forward and back · iMore size, roll, nod height, nod depth
const VBEAST = /* glsl */`
{ float p = part.x; vec3 q = transformed, n = objectNormal;
  if (p > .5 && p < 4.5) { float fr = p < 2.5 ? 1. : -1., sd = (p < 1.5 || p > 3.5) ? 1. : -1., a = sin(iAnim.x) * sd * iAnim.y * .6, co = cos(a), si = sin(a); vec2 pv = vec2(iAnim.z, fr * iAnim.w), r = vec2(q.y - pv.x, q.z - pv.y);
    q.y = pv.x + r.x * co + r.y * si; q.z = pv.y + r.y * co - r.x * si; n.yz = vec2(n.y * co + n.z * si, n.z * co - n.y * si); }
  else if (p > 4.5) { float a = (1. - iAnim.y) * max(0., sin(uTime * .6 + iPos.x)) * iMore.w, co = cos(a), si = sin(a); vec2 pv = vec2(iMore.z, iAnim.w), r = vec2(q.y - pv.x, q.z - pv.y);
    q.y = pv.x + r.x * co - r.y * si; q.z = pv.y + r.y * co + r.x * si; n.yz = vec2(n.y * co - n.z * si, n.z * co + n.y * si); }
  float co = cos(iMore.y), si = sin(iMore.y); q.xy = vec2(q.x * co - q.y * si, q.x * si + q.y * co);
  transformed = q * iMore.x; objectNormal = n; transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz; }`;
const make = (name, shape, max, extra = {}) => new Batch(shape.geometry(60), shapeMaterial({ name, head: 'in vec4 iPos, iAnim, iMore;', body: VBEAST, wrap: 0.4, rim: 0.6, ...extra }), max, { iPos: [4, 'f32'], iAnim: [4, 'f32'], iMore: [4, 'f32'] });
const shaped = (draw) => { const s = new Shape({ gloss: 0 }); draw(s); return s; };

// things that only need placing: a get-up on somebody's head, a puff of smoke, a firefly
const VPLACE = /* glsl */`
{ vec3 q = transformed * iMore.x; transformed = q; transformed.xz = turn2(q.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz; }`;
const placed = (name, shape, max, o = {}) => new Batch(shape.geometry(60), shapeMaterial({ name, head: 'in vec4 iPos, iMore;', body: VPLACE, wrap: 0.45, rim: 0.6, ...o }), max, { iPos: [4, 'f32'], iMore: [4, 'f32'] });
// a sail wheel turns about its own axle before it is stood on its tower
const VSAIL = /* glsl */`
{ vec3 q = transformed; float a = iMore.y, co = cos(a), si = sin(a); q.xy = vec2(q.x * co - q.y * si, q.x * si + q.y * co); objectNormal.xy = vec2(objectNormal.x * co - objectNormal.y * si, objectNormal.x * si + objectNormal.y * co);
  transformed = q; transformed.xz = turn2(q.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz; }`;
// a kite string: a stick from the hand (iPos) to the kite (iMore.xyz)
const VSTRING = /* glsl */`
{ vec3 d = iMore.xyz; float k = transformed.z; transformed = iPos.xyz + d * k + vec3(transformed.x, transformed.y, 0.) * .012; objectNormal = vec3(0., 1., 0.); }`;

export class Tribes {
  constructor(scene, world) {
    this.w = world; this.t = 0; this.say = 0; this.hot = 0; this.events = []; this._h = {};
    const R = rng(2027); this.r = R;
    this.people = []; this.animals = [];
    for (const I of ISLES) {
      const T = TRIBES[I.id], S = SITES[I.id], spots = S.folk;
      for (let i = 0; i < (T?.count || 0); i++) {
        const spot = spots[i % spots.length], at = this._spot(I.id, spot); if (!at) continue;
        const q = Object.assign(stranger(R, i + this.people.length), { isle: I.id, x: at[0], y: at[1], z: at[2], home: at, yaw: R() * TAU, ph: R() * TAU, amp: 0, tuck: 0, look: 0, hop: 0, cheer: 0, wait: R.range(1, 7), to: null, name: `${T.names[i % T.names.length]} of the ${T.name}`, nth: i });
        q.prop = i % 7 === 3 ? PROP.BOARD : PROP.NONE; q.stance = q.prop === PROP.BOARD ? 'board' : R.pick(['hips', 'crossed', 'idle', 'idle', 'hip']); q.walks = q.prop === PROP.BOARD ? 'board' : 'idle';
        q.gear = 0; q.flags = T.flags; q.col = [R.pick(T.shirts), R.pick(T.trousers), q.col[2], q.col[3], q.col[4]]; q.puff = I.id === 'mesa' ? q.puff : (q.puff < 0 ? -1 : 1); q.base = q.stance;
        q.kite = I.id === 'mesa' && i % 2 === 0 ? { c: R.pick([0xff4f8b, 0xffd23f, 0x25c0b7, 0x8a4fd0]), k: R() * TAU, up: R.range(9, 17), out: R.range(7, 14) } : null;
        this.people.push(q);
      }
      for (const [kind, B] of Object.entries(BEASTS)) if (S[kind]) for (let i = 0; i < B.n; i++) {
        const spot = S[kind][i % S[kind].length], at = this._spot(I.id, spot, B.wet); if (!at) continue;
        this.animals.push({ isle: I.id, kind, x: at[0], y: at[1], z: at[2], spot, yaw: R() * TAU, ph: R() * TAU, amp: 0, hop: 0, wait: R.range(0, 6), tx: at[0], tz: at[2], size: R.range(0.85, 1.15), fled: 0 });
      }
    }
    const n = (k) => this.animals.filter((a) => a.kind === k).length;
    this.folk = makePeople(this.people.length);
    this.wear = Object.fromEntries(ISLES.filter((I) => TRIBES[I.id]).map((I) => [I.id, placed(`wear-${I.id}`, shaped(TRIBES[I.id].wear), this.people.filter((q) => q.isle === I.id).length, { double: true })]));
    this.beasts = Object.fromEntries(Object.entries(BEASTS).map(([k, B]) => [k, make(`beast-${k}`, shaped(B.draw), Math.max(1, n(k)), { double: true })]));
    const kite = new Shape({ gloss: 0.2 }); kite.with(c(0xffffff), () => { kite.leaf([[0, 0.8, 0], [-0.55, 0.15, 0.06], [0, -0.65, 0]]); }); kite.with(c(0xfff4e2), () => kite.leaf([[0, 0.8, 0], [0, -0.65, 0], [0.55, 0.15, 0.06]])); for (let k = 1; k <= 5; k++) kite.with(c(k % 2 ? 0xff4f8b : 0x25c0b7), () => kite.leaf([[-0.14, -0.65 - k * 0.34, 0], [0.14, -0.65 - k * 0.34 + 0.12, 0], [0.14, -0.65 - k * 0.34 - 0.12, 0]]));
    const nk = this.people.filter((q) => q.kite).length;
    // one batch a colour, so that each kite is its own
    this.kites = [0xff4f8b, 0xffd23f, 0x25c0b7, 0x8a4fd0].map((col) => { const k = new Shape({ gloss: 0.2 }); for (const t of kite.t) k.t.push(t.S.c === 0xffffff ? { ...t, S: { ...t.S, c: col } } : t); return Object.assign(placed(`kite${col}`, k, nk, { double: true }), { col }); });
    const line = new Shape({ gloss: 0 }); line.with(c(0x5a4a3a), () => { line.box(-1, -1, 0, 1, 1, 1); });
    this.strings = new Batch(line.geometry(30), shapeMaterial({ name: 'string', head: 'in vec4 iPos, iMore;', body: VSTRING }), nk, { iPos: [4, 'f32'], iMore: [4, 'f32'] });
    const sail = new Shape({ gloss: 0 }); for (let k = 0; k < 4; k++) sail.at(0, 0, 0, { roll: k * Math.PI / 2 }, () => { sail.with(c(0x6d4c33), () => sail.box(-0.09, 0, -0.06, 0.09, 7.6, 0.06)); sail.with(c(k % 2 ? 0xfff4e2 : 0xe8663a), () => sail.leaf([[0.1, 1.6, 0], [1.5, 2.1, 0.12], [1.4, 7.4, 0.12], [0.1, 7.4, 0]])); });
    this.sails = new Batch(sail.geometry(40), shapeMaterial({ name: 'sail', head: 'in vec4 iPos, iMore;', body: VSAIL, double: true }), SITES.mesa.mills.length, { iPos: [4, 'f32'], iMore: [4, 'f32'] });
    this.mills = SITES.mesa.mills.map(([x, z, face]) => [x + Math.sin(face) * 1.8, groundOn('mesa', x, z) + 13.4, z + Math.cos(face) * 1.8, face]);
    const puff = new Shape({ gloss: 0 }); puff.with(c(0x8d8289), () => puff.ball(1, 0.85, 1, 8, 6));
    this.smoke = placed('smoke', puff, 26, { wrap: 0.8, rim: 0.2 });
    const spark = new Shape({ gloss: 0 }); spark.with(c(0xe8ff7a, { lamp: 6 }), () => spark.ball(0.09, 0.09, 0.09, 5, 3));
    this.flies = placed('fireflies', spark, 70, { body: VPLACE + ' vEmit = vec3(.9, 1.2, .25);' });
    this.fly = Array.from({ length: 70 }, () => [R() * TAU, Math.sqrt(R()), R.range(1, 9), R() * TAU]);
    const drop = new Shape({ gloss: 0 }); drop.with(c(0xe8fbff, { lamp: 6 }), () => drop.ball(1, 1, 1, 7, 5));
    this.spouts = SITES.ember.geysers.map(([x, z]) => [x, groundOn('ember', x, z), z]); this.steam = placed('steam', drop, this.spouts.length * 22, { body: VPLACE + ' vEmit = vec3(.22, .3, .34);' });
    const mote = new Shape({ gloss: 0 }); mote.with(c(0x9affea, { lamp: 6 }), () => mote.ball(0.12, 0.12, 0.12, 5, 3));
    this.motes = placed('motes', mote, 60, { body: VPLACE + ' vEmit = vec3(.4, 1.1, 1.);' });
    this.mote = Array.from({ length: 60 }, () => [R() * TAU, Math.sqrt(R()), R.range(3, 24), R() * TAU]);
    const all = [this.steam, this.motes, this.folk, ...Object.values(this.wear), ...Object.values(this.beasts), ...this.kites, this.strings, this.sails, this.smoke, this.flies];
    scene?.add(...all.map((b) => b.mesh)); this.all = all;
  }

  /** A clear bit of ground within a spot [x, z, r, height?]; null if there is none to be had. */
  _spot(id, [x, z, r, up], wet) {
    for (let t = 0; t < 30; t++) {
      const a = this.r() * TAU, d = Math.sqrt(this.r()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = this._stand(px, pz, up ?? groundOn(id, px, pz), wet);
      if (y === null) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.w.raycast(px, y + 0.7, pz, dx, 0, dz, 0.8, this._h))) continue;
      return [px, y, pz];
    }
    return null;
  }
  /** The height to stand at near `y`, or null: inside a wall, over a drop, or out in the water. */
  _stand(x, z, y, wet) {
    if (!this.w.raycast(x, y + 1.4, z, 0, -1, 0, 3.2, this._h) || this._h.y > y + 0.9 || this._h.ny < 0.75) return null;
    return this._h.y < (wet ? -6.2 : DOWN) ? null : this._h.y;
  }
  /** Islands close enough to the eye to be worth looking after. */
  _awake(eye) { const out = new Set(); for (const I of ISLES) if (Math.hypot(eye.x - I.x, eye.z - I.z) < I.r + NEAR) out.add(I.id); return out; }

  /** One physics step: talk when you walk up to someone, and the lava throws you out. */
  step(dt, sk) {
    this.say -= dt; this.hot -= dt; const p = sk.p;
    const L = SITES.ember.lava;
    if (this.hot <= 0 && Math.abs(p[0] - L.p[0]) < L.r && Math.abs(p[2] - L.p[2]) < L.r && Math.hypot(p[0] - L.p[0], p[2] - L.p[2]) < L.r && p[1] < L.p[1] + 1.4 && p[1] > L.p[1] - 3) {
      this.hot = 1.5; const a = this.r() * TAU; if (sk.fling(Math.cos(a) * 9, 31, Math.sin(a) * 9)) this.events.push({ type: 'lava', p: [...p] });
    }
    if (this.hot <= 0) for (const [k, [x, y, z]] of this.spouts.entries()) {
      if (this.spouting(k) <= 0 || Math.abs(p[0] - x) > 2.8 || Math.abs(p[2] - z) > 2.8 || Math.hypot(p[0] - x, p[2] - z) > 2.8 || p[1] < y - 1.5 || p[1] > y + 2) continue;
      this.hot = 1.5; if (sk.fling(sk.v[0] * 0.5, 27, sk.v[2] * 0.5)) this.events.push({ type: 'geyser', p: [...p] });
    }
    if (this.say > 0) return;
    for (const q of this.people) {
      if (Math.abs(q.x - p[0]) > 6 || Math.abs(q.z - p[2]) > 6 || Math.abs(q.y - p[1]) > 2.5 || (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2 > 30) continue;
      const T = TRIBES[q.isle]; this.say = 9; q.cheer = 1.6; this.events.push({ type: 'talk', who: q.name, text: T.say[q.nth++ % T.say.length] }); break;
    }
  }
  /** How hard spout k is going just now, 0 to 1: a second and a half in every eight. */
  spouting(k) { const u = (this.t + k * 2.3) % 8; return u < 1.6 ? Math.sin(u / 1.6 * Math.PI) : 0; }
  drain() { const e = this.events; if (!e.length) return e; this.events = []; return e; }

  /** Move and draw. eye: the camera; me: where the skater is. */
  update(dt, eye, me, speed = 0) {
    this.t += dt; const t = this.t, on = this._awake(eye);
    let n = 0, nk = 0; const D = this.folk.data, W = {}, K = this.kites.map(() => 0); for (const id in this.wear) W[id] = 0;
    for (const q of this.people) {
      if (!on.has(q.isle)) continue;
      const near = Math.hypot(q.x - me[0], q.z - me[2]) < 9 && Math.abs(q.y - me[1]) < 5; if (dt > 0) this._potter(q, dt, near, me);
      const d = Math.hypot(q.x - eye.x, q.z - eye.z), fade = clamp((230 - d) / 12, 0, 1); if (fade <= 0) continue;
      gesture(q, dt, t); drawPerson(D, n++, q, fade);
      const w = this.wear[q.isle], i = W[q.isle]++ * 4, bob = Math.abs(Math.cos(q.ph)) * 0.035 * q.amp * q.scale;
      w.data.iPos[i] = q.x; w.data.iPos[i + 1] = q.y + q.hop + bob; w.data.iPos[i + 2] = q.z; w.data.iPos[i + 3] = q.yaw; w.data.iMore[i] = q.scale * fade;
      if (q.kite) {
        const K0 = q.kite, sway = Math.sin(t * 0.7 + K0.k), kx = q.x + 0.82 * K0.out + Math.sin(t * 0.43 + K0.k) * 2.5, kz = q.z + 0.57 * K0.out + sway * 2.5, ky = q.y + K0.up + Math.sin(t * 1.3 + K0.k) * 0.8;
        const c0 = this.kites.findIndex((k) => k.col === K0.c), kk = this.kites[c0].data, j = K[c0]++ * 4;
        kk.iPos[j] = kx; kk.iPos[j + 1] = ky; kk.iPos[j + 2] = kz; kk.iPos[j + 3] = 0.6 + Math.PI + sway * 0.3; kk.iMore[j] = 1.5;
        const S = this.strings.data, hx = q.x + Math.sin(q.yaw) * 0.3, hz = q.z + Math.cos(q.yaw) * 0.3, hy = q.y + 1.15 * q.scale, s = nk++ * 4;
        S.iPos[s] = hx; S.iPos[s + 1] = hy; S.iPos[s + 2] = hz; S.iMore[s] = kx - hx; S.iMore[s + 1] = ky - 0.6 - hy; S.iMore[s + 2] = kz - hz;
      }
    }
    this.folk.flush(n); for (const id in this.wear) this.wear[id].flush(W[id]); this.kites.forEach((k, i) => k.flush(K[i])); this.strings.flush(nk);

    const count = {}; for (const k in this.beasts) count[k] = 0;
    for (const a of this.animals) {
      if (!on.has(a.isle)) continue; const B = BEASTS[a.kind]; if (dt > 0) this._roam(a, B, dt, me, speed);
      if (Math.hypot(a.x - eye.x, a.z - eye.z) > 240) continue;
      const b = this.beasts[a.kind], i = count[a.kind]++ * 4;
      b.data.iPos[i] = a.x; b.data.iPos[i + 1] = a.y + a.hop; b.data.iPos[i + 2] = a.z; b.data.iPos[i + 3] = B.side ? a.yaw + Math.PI / 2 : a.yaw;
      b.data.iAnim[i] = a.ph; b.data.iAnim[i + 1] = a.amp; b.data.iAnim[i + 2] = B.hip; b.data.iAnim[i + 3] = B.lz;
      b.data.iMore[i] = a.size; b.data.iMore[i + 1] = (B.waddle || 0) * Math.sin(a.ph) * a.amp; b.data.iMore[i + 2] = B.neck[0]; b.data.iMore[i + 3] = a.amp > 0.1 ? 0 : B.neck[1] * 2;
    }
    for (const k in this.beasts) this.beasts[k].flush(count[k]);

    // the sails, the smoke (a landmark: seen from anywhere) and the fireflies
    let ns = 0; if (on.has('mesa')) this.mills.forEach(([x, y, z, face], k) => { const i = ns++ * 4, S = this.sails.data; S.iPos[i] = x; S.iPos[i + 1] = y; S.iPos[i + 2] = z; S.iPos[i + 3] = face; S.iMore[i + 1] = t * 0.9 + k * 2; }); this.sails.flush(ns);
    const [sx, sy, sz] = SITES.ember.smoke, M = this.smoke.data;
    for (let k = 0; k < 26; k++) { const u = (t * 0.035 + k / 26) % 1, i = k * 4; M.iPos[i] = sx + u * u * 70 + Math.sin(k * 7.3 + u * 6) * (2 + u * 9); M.iPos[i + 1] = sy + u * 120; M.iPos[i + 2] = sz + u * u * 30 + Math.cos(k * 3.1 + u * 5) * (2 + u * 9); M.iPos[i + 3] = k; M.iMore[i] = (2.2 + u * 12) * clamp((1 - u) * 4, 0, 1) * clamp(u * 12, 0, 1); }
    this.smoke.flush(26);
    let ne = 0; if (on.has('ember')) for (const [k, [x, y, z]] of this.spouts.entries()) {
      const hard = this.spouting(k), S = this.steam.data;
      for (let j = 0; j < 22; j++) { const u = (t * 1.7 + j / 22 + k * 0.31) % 1, i = ne++ * 4, wide = 0.3 + u * 2.2; S.iPos[i] = x + Math.sin(j * 7.1) * wide * 0.7; S.iPos[i + 1] = y + u * (hard > 0 ? 4 + hard * 15 : 1.6); S.iPos[i + 2] = z + Math.cos(j * 4.3) * wide * 0.7; S.iPos[i + 3] = 0; S.iMore[i] = (0.14 + u * (hard > 0 ? 0.75 : 0.2)) * (1 - u * 0.4); }
    }
    this.steam.flush(ne);
    let nm = 0; if (on.has('glim')) { const [gx, gz, gr] = SITES.glim.motes, M2 = this.motes.data; for (const [a, d, h, k] of this.mote) { const i = nm++ * 4; M2.iPos[i] = gx + Math.cos(a + t * 0.05) * d * gr; M2.iPos[i + 1] = h + Math.sin(t * 0.8 + k) * 1.8; M2.iPos[i + 2] = gz + Math.sin(a + t * 0.05) * d * gr; M2.iPos[i + 3] = 0; M2.iMore[i] = 0.7 + 0.5 * Math.sin(t * 2 + k * 3); } }
    this.motes.flush(nm);
    let nf = 0; if (on.has('moss')) { const [fx, fz, fr] = SITES.moss.fireflies, F = this.flies.data; for (const [a, d, h, k] of this.fly) { const i = nf++ * 4; F.iPos[i] = fx + Math.cos(a) * d * fr + Math.sin(t * 0.6 + k) * 1.6; F.iPos[i + 2] = fz + Math.sin(a) * d * fr + Math.cos(t * 0.5 + k * 2) * 1.6; F.iPos[i + 1] = 4.6 + h + Math.sin(t * 1.1 + k * 3) * 0.7; F.iMore[i] = 0.5 + 0.5 * Math.abs(Math.sin(t * 2.2 + k * 5)); } } this.flies.flush(nf);
  }

  /** Somebody at home: stand about, stroll a few steps, turn to look at a visitor. */
  _potter(q, dt, near, me) {
    q.cheer = Math.max(0, q.cheer - dt); q.near = near; let want = 0;
    if (near) { q.to = null; const face = Math.atan2(me[0] - q.x, me[2] - q.z); q.yaw = wrapPi(q.yaw + wrapPi(face - q.yaw) * damp(5, dt)); q.stance = q.prop === PROP.BOARD ? 'board' : q.cheer > 0 ? 'wave' : q.base; }
    else if (q.to) {
      const dx = q.to[0] - q.x, dz = q.to[1] - q.z, d = Math.hypot(dx, dz), v = q.pace * 0.8;
      if (d < 0.3) { q.to = null; q.wait = this.r.range(3, 10); }
      else { const x = q.x + dx / d * v * dt, z = q.z + dz / d * v * dt, y = this._stand(x, z, q.y); if (y === null || Math.abs(y - q.y) > 0.35 || this.w.raycast(q.x, q.y + 0.7, q.z, dx / d, 0, dz / d, 0.7, this._h)) q.to = null; else { q.x = x; q.y = y; q.z = z; q.yaw = wrapPi(q.yaw + wrapPi(Math.atan2(dx, dz) - q.yaw) * damp(8, dt)); want = 1; } }
    } else if ((q.wait -= dt) <= 0) { q.to = [q.home[0] + this.r.range(-5, 5), q.home[2] + this.r.range(-5, 5)]; q.wait = this.r.range(2, 6); }
    q.amp += (want - q.amp) * damp(6, dt); q.ph += dt * q.pace * 4.6 * q.amp;
  }

  /** An animal: wander, graze, and get out of the way. */
  _roam(a, B, dt, me, speed) {
    const dx0 = a.x - me[0], dz0 = a.z - me[2], d0 = Math.hypot(dx0, dz0);
    a.fled -= dt; if (B.shy && d0 < B.shy && Math.abs(a.y - me[1]) < 3 && speed > 1.5 && a.fled <= 0) { a.fled = 1.5; a.wait = 0; a.tx = a.x + dx0 / (d0 || 1) * 14 + this.r.range(-4, 4); a.tz = a.z + dz0 / (d0 || 1) * 14 + this.r.range(-4, 4); }
    let want = 0;
    if (a.wait > 0) a.wait -= dt;
    else {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), v = B.speed * (a.fled > 0 ? B.run || 2.4 : 1);
      if (d < 0.4) this._next(a, B);
      else {
        const x = a.x + dx / d * v * dt, z = a.z + dz / d * v * dt, y = this._stand(x, z, a.y, B.wet);
        if (y === null || Math.abs(y - a.y) > 0.5) this._next(a, B);
        else { a.x = x; a.y = y; a.z = z; a.yaw = wrapPi(a.yaw + wrapPi(Math.atan2(dx, dz) - a.yaw) * damp(9, dt)); want = 1; }
      }
    }
    a.amp += (want - a.amp) * damp(8, dt); a.ph += dt * B.stride * a.amp * (a.fled > 0 ? 1.8 : 1) * Math.min(1.5, B.speed + 0.4);
    a.hop = B.hop ? Math.abs(Math.sin(a.ph * 0.5)) * B.hop * a.amp : 0;
  }
  _next(a, B) { const [x, z, r] = a.spot, q = this.r() * TAU, d = Math.sqrt(this.r()) * r; a.tx = x + Math.cos(q) * d; a.tz = z + Math.sin(q) * d; a.wait = a.fled > 0 ? 0 : this.r.range(0.5, B.speed > 2 ? 3 : 6); }
}
