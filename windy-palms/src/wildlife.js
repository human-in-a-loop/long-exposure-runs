// Island wildlife: every island keeps its own neighbours. Penguins that belly-slide off Frostpeak, chickens scattering
// round Spudmore, sheep on Northreach, parrots over Tumblewater, ducklings in a line behind their mother on Mossgrove,
// tumbleweeds on the mesa, little green visitors on Glimmer Key, ghosts on the Boneyard after dark, and crabs on the beaches.
import { Herd, Shape, PART } from './packs/herd.js';
import { LAMP } from './life/shape.js';
import { ISLES } from './world/isle.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ bodies (facing +Z, feet on y = 0)
const eyes = (s, x, y, z, r = 0.022, c = 0x141218) => s.with({ part: PART.HEAD, c }, () => { for (const k of [-1, 1]) s.at(k * x, y, z, () => s.ball(r, r, r, 6, 4)); });
const legs = (s, x, z, top, r, c, extra = {}) => { for (const [k, part] of [[-1, PART.LEG_A], [1, PART.LEG_B]]) s.with({ part, c, ...extra }, () => s.box(k * x - r, 0, z - r, k * x + r, top, z + r)); };
const quad = (s, x, z0, z1, top, r, style) => { for (const [px, pz, part] of [[-x, z1, PART.LEG_A], [x, z1, PART.LEG_B], [-x, z0, PART.LEG_B], [x, z0, PART.LEG_A]]) s.with({ part, ...style }, () => s.box(px - r, 0, pz - r, px + r, top, pz + r)); };

const BODIES = {
  penguin() {
    const s = new Shape({ gloss: 0.35 });
    s.with({ c: 0x23222c }, () => s.at(0, 0.36, -0.01, () => s.ball(0.17, 0.3, 0.15, 10, 7)));
    s.with({ c: 0xf4f4f0 }, () => s.at(0, 0.33, 0.065, () => s.ball(0.13, 0.25, 0.1, 9, 6)));
    s.with({ part: PART.HEAD, c: 0x23222c }, () => s.at(0, 0.7, 0.01, () => s.ball(0.11, 0.11, 0.11, 9, 6)));
    s.with({ part: PART.HEAD, c: 0xf29a2e }, () => s.at(0, 0.69, 0.13, () => s.ball(0.035, 0.025, 0.07, 6, 4)));
    eyes(s, 0.05, 0.73, 0.095, 0.022, 0xf6f6f2); eyes(s, 0.052, 0.73, 0.116, 0.011);
    for (const k of [-1, 1]) s.with({ part: PART.WING, c: 0x2c2b36 }, () => s.at(k * 0.17, 0.4, 0, { roll: k * 0.22 }, () => s.ball(0.028, 0.16, 0.07, 6, 5)));
    legs(s, 0.07, 0.03, 0.09, 0.03, 0xf29a2e); for (const k of [-1, 1]) s.with({ c: 0xf29a2e }, () => s.box(k * 0.07 - 0.045, 0, 0.02, k * 0.07 + 0.045, 0.025, 0.14));
    return s;
  },
  chicken() {
    const s = new Shape({ gloss: 0.2 });
    s.with({ slot: 1 }, () => { s.at(0, 0.27, -0.02, () => s.ball(0.12, 0.11, 0.17, 9, 6)); });
    s.with({ part: PART.TAIL, slot: 1 }, () => s.plate([[-0.13, 0.3], [-0.29, 0.47], [-0.24, 0.3], [-0.16, 0.24]], 0.05));
    s.with({ part: PART.HEAD, slot: 1 }, () => { s.at(0, 0.43, 0.12, () => s.ball(0.062, 0.062, 0.062, 8, 5)); s.at(0, 0.35, 0.1, () => s.ball(0.05, 0.08, 0.05, 7, 4)); });
    s.with({ part: PART.HEAD, c: 0xe23a2e }, () => { s.plate([[0.09, 0.485], [0.165, 0.485], [0.155, 0.535], [0.135, 0.505], [0.115, 0.545], [0.095, 0.505]], 0.022); s.box(-0.01, 0.35, 0.165, 0.01, 0.4, 0.18); });
    s.with({ part: PART.HEAD, c: 0xf2b12e }, () => s.box(-0.016, 0.41, 0.17, 0.016, 0.44, 0.22));
    eyes(s, 0.052, 0.45, 0.15, 0.012);
    legs(s, 0.05, -0.02, 0.17, 0.011, 0xe0a02e);
    return s;
  },
  pig() {
    const s = new Shape({ gloss: 0.3 });
    s.with({ slot: 1 }, () => s.at(0, 0.42, -0.04, () => s.ball(0.27, 0.25, 0.42, 11, 7)));
    s.with({ part: PART.HEAD, slot: 1 }, () => { s.at(0, 0.5, 0.36, () => s.ball(0.18, 0.17, 0.16, 9, 6)); s.box(-0.085, 0.42, 0.46, 0.085, 0.53, 0.57); for (const k of [-1, 1]) s.tri([k * 0.05, 0.64, 0.36], [k * 0.17, 0.74, 0.34], [k * 0.15, 0.58, 0.38]); for (const k of [-1, 1]) s.tri([k * 0.15, 0.58, 0.38], [k * 0.17, 0.74, 0.34], [k * 0.05, 0.64, 0.36]); });
    s.with({ part: PART.HEAD, c: 0x6a2a36 }, () => { for (const k of [-1, 1]) s.box(k * 0.035 - 0.014, 0.46, 0.57, k * 0.035 + 0.014, 0.49, 0.578); });
    eyes(s, 0.085, 0.57, 0.49, 0.017);
    quad(s, 0.15, -0.28, 0.18, 0.22, 0.055, { slot: 1 });
    s.with({ part: PART.TAIL, slot: 1 }, () => { s.rod([0, 0.52, -0.44], [0.05, 0.6, -0.52], 0.018); s.rod([0.05, 0.6, -0.52], [-0.02, 0.62, -0.55], 0.016); });
    return s;
  },
  sheep() {
    const s = new Shape({ gloss: 0.05 }), wool = 0xf1ede2;
    s.with({ c: wool }, () => { for (const [x, y, z, r] of [[0, 0.62, -0.05, 0.3], [0.13, 0.6, 0.18, 0.2], [-0.13, 0.62, 0.16, 0.2], [0.12, 0.66, -0.26, 0.2], [-0.12, 0.6, -0.27, 0.21], [0, 0.78, 0.02, 0.18]]) s.at(x, y, z, () => s.ball(r, r * 0.9, r, 8, 6)); });
    s.with({ part: PART.HEAD, c: 0x2c2830 }, () => { s.at(0, 0.72, 0.42, () => s.ball(0.11, 0.13, 0.15, 8, 6)); for (const k of [-1, 1]) s.at(k * 0.14, 0.77, 0.37, { roll: k * 0.5 }, () => s.ball(0.075, 0.025, 0.04, 6, 4)); });
    s.with({ part: PART.HEAD, c: wool }, () => s.at(0, 0.84, 0.38, () => s.ball(0.09, 0.07, 0.09, 7, 5)));
    eyes(s, 0.07, 0.76, 0.53, 0.018, 0xf2e6c0);
    quad(s, 0.14, -0.22, 0.18, 0.4, 0.042, { c: 0x2c2830 });
    return s;
  },
  parrot() {
    const s = new Shape({ gloss: 0.35 });
    s.with({ slot: 1 }, () => { s.at(0, 0.18, 0, () => s.ball(0.085, 0.09, 0.15, 8, 6)); });
    s.with({ part: PART.HEAD, slot: 1 }, () => s.at(0, 0.29, 0.13, () => s.ball(0.066, 0.07, 0.066, 8, 5)));
    s.with({ part: PART.HEAD, c: 0xf6f1e6 }, () => { for (const k of [-1, 1]) s.at(k * 0.048, 0.3, 0.16, () => s.ball(0.025, 0.025, 0.025, 6, 4)); });
    eyes(s, 0.066, 0.305, 0.17, 0.01);
    s.with({ part: PART.HEAD, c: 0xf2b12e }, () => s.plate([[0.18, 0.31], [0.255, 0.285], [0.235, 0.22], [0.215, 0.26], [0.18, 0.265]], 0.035));
    for (const k of [-1, 1]) s.with({ part: PART.WING, slot: 1 }, () => { s.tri([k * 0.06, 0.21, 0.09], [k * 0.4, 0.22, -0.06], [k * 0.06, 0.2, -0.1]); s.tri([k * 0.06, 0.208, -0.1], [k * 0.4, 0.218, -0.06], [k * 0.06, 0.208, 0.09]); });
    for (const k of [-1, 1]) s.with({ part: PART.WING, c: 0x1f4fb8 }, () => { s.tri([k * 0.3, 0.217, -0.02], [k * 0.45, 0.225, -0.1], [k * 0.24, 0.213, -0.09]); s.tri([k * 0.24, 0.212, -0.09], [k * 0.45, 0.224, -0.1], [k * 0.3, 0.216, -0.02]); });
    s.with({ slot: 1 }, () => s.plate([[-0.12, 0.2], [-0.46, 0.13], [-0.45, 0.17], [-0.12, 0.23]], 0.04));
    return s;
  },
  frog() {
    const s = new Shape({ gloss: 0.6 });
    s.with({ slot: 1 }, () => { s.at(0, 0.075, 0, () => s.ball(0.085, 0.062, 0.11, 8, 5)); s.at(0, 0.09, 0.085, () => s.ball(0.07, 0.045, 0.06, 8, 4)); for (const k of [-1, 1]) { s.at(k * 0.045, 0.14, 0.085, () => s.ball(0.028, 0.028, 0.028, 6, 4)); s.at(k * 0.09, 0.05, -0.06, { yaw: k * 0.6 }, () => s.ball(0.035, 0.04, 0.09, 6, 4)); s.box(k * 0.055 - 0.012, 0, 0.06, k * 0.055 + 0.012, 0.06, 0.085); } });
    s.with({ c: 0xe8e2a8 }, () => s.at(0, 0.055, 0.03, () => s.ball(0.062, 0.035, 0.085, 7, 4)));
    s.with({ c: 0x141218 }, () => { for (const k of [-1, 1]) s.at(k * 0.052, 0.152, 0.104, () => s.ball(0.012, 0.012, 0.012, 5, 4)); });
    return s;
  },
  duck() {
    const s = new Shape({ gloss: 0.3 });
    s.with({ slot: 1 }, () => { s.at(0, 0.2, -0.02, () => s.ball(0.12, 0.11, 0.19, 9, 6)); s.tri([-0.06, 0.24, -0.16], [0, 0.33, -0.27], [0.06, 0.24, -0.16]); s.tri([0.06, 0.24, -0.16], [0, 0.33, -0.27], [-0.06, 0.24, -0.16]); });
    s.with({ part: PART.HEAD, slot: 1 }, () => { s.at(0, 0.4, 0.13, () => s.ball(0.07, 0.072, 0.075, 8, 5)); s.at(0, 0.31, 0.11, () => s.ball(0.05, 0.085, 0.05, 7, 4)); });
    s.with({ part: PART.HEAD, c: 0xf2952e }, () => s.box(-0.034, 0.37, 0.19, 0.034, 0.394, 0.27));
    eyes(s, 0.056, 0.425, 0.165, 0.012);
    legs(s, 0.055, 0, 0.11, 0.014, 0xf2952e); for (const k of [-1, 1]) s.with({ c: 0xf2952e }, () => s.box(k * 0.055 - 0.032, 0, 0, k * 0.055 + 0.032, 0.014, 0.09));
    return s;
  },
  salamander() {
    const s = new Shape({ gloss: 0.7 }), skin = 0xf0661e;
    s.with({ c: skin }, () => { s.at(0, 0.07, 0, () => s.ball(0.07, 0.05, 0.17, 8, 5)); });
    s.with({ part: PART.HEAD, c: skin }, () => s.at(0, 0.08, 0.2, () => s.ball(0.062, 0.042, 0.08, 7, 4)));
    s.with({ part: PART.TAIL, c: skin }, () => { s.rod([0, 0.065, -0.13], [0, 0.05, -0.29], 0.028); s.rod([0, 0.05, -0.29], [0, 0.035, -0.42], 0.015); });
    s.with({ c: 0xffd23a, lamp: LAMP.ALWAYS }, () => { for (const [x, z] of [[0.025, 0.08], [-0.03, 0], [0.02, -0.08]]) s.at(x, 0.117, z, () => s.ball(0.022, 0.008, 0.03, 5, 3)); });
    eyes(s, 0.038, 0.115, 0.24, 0.014);
    quad(s, 0.092, -0.1, 0.1, 0.07, 0.018, { c: skin });
    return s;
  },
  tumbleweed() {
    const s = new Shape({ gloss: 0 });
    for (let i = 0; i < 34; i++) { const y = 1 - (i + 0.5) / 17, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, b = a + 2.1 + (i % 3), y2 = -y * 0.6 + Math.sin(i * 1.7) * 0.4, r2 = Math.sqrt(Math.max(0, 1 - y2 * y2));
      s.with({ c: i % 3 ? 0xb89456 : 0x8d6a38 }, () => s.rod([Math.cos(a) * r * 0.36, y * 0.36, Math.sin(a) * r * 0.36], [Math.cos(b) * r2 * 0.36, y2 * 0.36, Math.sin(b) * r2 * 0.36], 0.009)); }
    return s;
  },
  vulture() {
    const s = new Shape({ gloss: 0.15 }), dark = 0x2b2426;
    s.with({ c: dark }, () => { s.at(0, 0.2, -0.02, () => s.ball(0.11, 0.12, 0.24, 8, 6)); s.plate([[-0.22, 0.2], [-0.45, 0.19], [-0.44, 0.24], [-0.22, 0.26]], 0.14); });
    s.with({ c: 0xf2efe8 }, () => s.at(0, 0.3, 0.15, () => s.ball(0.07, 0.045, 0.06, 7, 4)));
    s.with({ part: PART.HEAD, c: 0xd2787a }, () => s.at(0, 0.38, 0.24, () => s.ball(0.055, 0.06, 0.07, 7, 5)));
    s.with({ part: PART.HEAD, c: 0xf0d060 }, () => s.box(-0.015, 0.33, 0.29, 0.015, 0.385, 0.34));
    for (const k of [-1, 1]) s.with({ part: PART.WING, c: dark }, () => { s.quad([k * 0.08, 0.25, 0.12], [k * 0.9, 0.27, 0.02], [k * 0.88, 0.27, -0.18], [k * 0.08, 0.25, -0.14]); s.quad([k * 0.08, 0.248, -0.14], [k * 0.88, 0.268, -0.18], [k * 0.9, 0.268, 0.02], [k * 0.08, 0.248, 0.12]); });
    return s;
  },
  turtle() {
    const s = new Shape({ gloss: 0.35 }), skin = 0x7fae5a;
    s.with({ c: 0x57703a }, () => s.at(0, 0.17, -0.03, () => s.ball(0.31, 0.17, 0.37, 11, 6)));
    s.with({ c: 0x6f8c48 }, () => { for (const [x, z] of [[0, 0], [0, 0.2], [0, -0.22], [0.17, 0.08], [-0.17, 0.08], [0.16, -0.13], [-0.16, -0.13]]) s.at(x, 0.17 + 0.155 * Math.sqrt(Math.max(0, 1 - (x / 0.33) ** 2 - ((z) / 0.4) ** 2)), z - 0.03, () => s.ball(0.07, 0.028, 0.08, 6, 3)); });
    s.with({ c: 0xd8c884 }, () => s.at(0, 0.1, -0.03, () => s.ball(0.28, 0.07, 0.33, 10, 4)));
    s.with({ part: PART.HEAD, c: skin }, () => s.at(0, 0.18, 0.4, () => s.ball(0.085, 0.072, 0.115, 8, 5)));
    eyes(s, 0.062, 0.215, 0.46, 0.015);
    for (const [x, z, part, yaw] of [[-0.3, 0.19, PART.LEG_A, -0.6], [0.3, 0.19, PART.LEG_B, 0.6], [-0.26, -0.29, PART.LEG_B, -2.4], [0.26, -0.29, PART.LEG_A, 2.4]]) s.with({ part, c: skin }, () => s.at(x, 0.075, z, { yaw }, () => s.ball(0.065, 0.03, 0.15, 6, 4)));
    return s;
  },
  alien() {
    const s = new Shape({ gloss: 0.55 }), skin = 0x86e86a;
    s.with({ c: 0x5a4ab8 }, () => s.at(0, 0.36, 0, () => s.ball(0.12, 0.16, 0.1, 9, 6)));
    s.with({ part: PART.HEAD, c: skin }, () => s.at(0, 0.66, 0.02, () => s.ball(0.21, 0.19, 0.18, 11, 8)));
    s.with({ part: PART.HEAD, c: 0x0c0a12, gloss: 0.95 }, () => { for (const k of [-1, 1]) s.at(k * 0.08, 0.68, 0.17, { roll: k * 0.45 }, () => s.ball(0.062, 0.042, 0.03, 8, 5)); });
    s.with({ part: PART.HEAD, c: 0x2c6a2a }, () => s.box(-0.04, 0.565, 0.18, 0.04, 0.578, 0.192));
    s.with({ part: PART.HEAD, c: skin }, () => { for (const k of [-1, 1]) s.rod([k * 0.07, 0.82, 0.02], [k * 0.16, 1.0, 0.04], 0.01); });
    s.with({ part: PART.HEAD, c: 0xff6ad8, lamp: LAMP.ALWAYS }, () => { for (const k of [-1, 1]) s.at(k * 0.16, 1.01, 0.04, () => s.ball(0.035, 0.035, 0.035, 6, 4)); });
    for (const k of [-1, 1]) s.with({ part: PART.WING, c: skin }, () => s.at(k * 0.17, 0.4, 0.01, { roll: k * 0.55 }, () => s.ball(0.035, 0.13, 0.035, 6, 4)));
    legs(s, 0.06, 0, 0.24, 0.032, skin); for (const k of [-1, 1]) s.with({ c: 0x3a2f86 }, () => s.box(k * 0.06 - 0.045, 0, -0.04, k * 0.06 + 0.045, 0.045, 0.09));
    return s;
  },
  ghost() {
    const s = new Shape({ gloss: 0.1, lamp: LAMP.ALWAYS }), white = 0x8fb4c8;
    s.with({ c: white }, () => { s.at(0, 0.62, 0, () => s.ball(0.24, 0.26, 0.22, 11, 8)); s.cyl(0.02, 0.62, 0.34, 0.238, 11, { caps: false }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; s.at(Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29, () => s.ball(0.07, 0.09, 0.07, 5, 4)); } });
    s.with({ c: 0x06080c, lamp: LAMP.NONE }, () => { for (const k of [-1, 1]) s.at(k * 0.085, 0.68, 0.212, () => s.ball(0.038, 0.058, 0.022, 6, 5)); s.at(0, 0.55, 0.232, () => s.ball(0.045, 0.06, 0.02, 7, 5)); });
    return s;
  },
  crab() {
    const s = new Shape({ gloss: 0.6 }), red = 0xd9452c;
    s.with({ c: red }, () => s.at(0, 0.09, 0, () => s.ball(0.13, 0.055, 0.095, 9, 5)));
    s.with({ part: PART.HEAD, c: red }, () => { for (const k of [-1, 1]) s.rod([k * 0.04, 0.11, 0.07], [k * 0.055, 0.19, 0.09], 0.008); });
    eyes(s, 0.056, 0.2, 0.09, 0.018);
    for (const k of [-1, 1]) s.with({ c: red }, () => { s.rod([k * 0.1, 0.09, 0.06], [k * 0.17, 0.11, 0.13], 0.016); s.at(k * 0.18, 0.12, 0.17, () => s.ball(0.045, 0.035, 0.055, 6, 4)); s.tri([k * 0.16, 0.13, 0.2], [k * 0.18, 0.12, 0.27], [k * 0.21, 0.13, 0.2]); s.tri([k * 0.21, 0.13, 0.2], [k * 0.18, 0.12, 0.27], [k * 0.16, 0.13, 0.2]); });
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) s.with({ part: (i + (k > 0 ? 1 : 0)) % 2 ? PART.LEG_A : PART.LEG_B, c: 0xb8321e }, () => { s.rod([k * 0.1, 0.085, 0.03 - i * 0.045], [k * 0.19, 0.09, 0.02 - i * 0.055], 0.009); s.rod([k * 0.19, 0.09, 0.02 - i * 0.055], [k * 0.235, 0.0, 0.015 - i * 0.06], 0.008); });
    return s;
  },
};

// ------------------------------------------------------------------------------------------------ manners
/** size: hip (leg pivot), wing hinge, neck, tail start. walk/run m/s. flee: how close you get before it runs. */
export const SPECIES = {
  penguin: { name: 'Penguin', hip: 0.09, wing: 0.52, neck: 0.02, tail: -0.2, walk: 0.55, run: 5, flee: 6, slide: true, rate: 11, say: 'penguin' },
  chicken: { name: 'Chicken', hip: 0.17, wing: 0.3, neck: 0.1, tail: -0.14, walk: 0.7, run: 3.6, flee: 5, peck: true, rate: 13, say: 'cluck', tints: [0xf4efe4, 0x9a5230, 0x3a3440, 0xe0a850] },
  pig: { name: 'Pig', hip: 0.22, wing: 0.4, neck: 0.45, tail: -0.42, walk: 0.55, run: 3, flee: 4, peck: true, rate: 8, say: 'oink', tints: [0xf0a4a0, 0xe8928c, 0xc07468] },
  sheep: { name: 'Sheep', hip: 0.4, wing: 0.6, neck: 0.35, tail: -0.45, walk: 0.5, run: 3.2, flee: 5, peck: true, rate: 8, say: 'baa' },
  parrot: { name: 'Parrot', hip: 0.1, wing: 0.21, neck: 0.1, tail: -0.2, fly: true, height: [6, 13], circle: [8, 22], rate: 15, say: 'squawk', tints: [0xe8412c, 0x2a7ae8, 0x2fb35a, 0xf6c22a] },
  frog: { name: 'Frog', hip: 0.05, wing: 0.1, neck: 0.2, tail: -0.2, walk: 1.1, run: 2.6, flee: 4, hop: 0.3, rate: 0, say: 'ribbit', tints: [0x57b83e, 0x8cc63a, 0x2f9c6a] },
  duck: { name: 'Duck', hip: 0.11, wing: 0.22, neck: 0.06, tail: -0.16, walk: 0.6, run: 2.4, flee: 4, line: true, rate: 11, say: 'quack' },
  salamander: { name: 'Fire salamander', hip: 0.07, wing: 0.1, neck: 0.3, tail: -0.14, walk: 0.8, run: 4, flee: 4, rate: 14 },
  tumbleweed: { name: 'Tumbleweed', hip: -1, wing: 0, neck: 9, tail: -9, drift: true },
  vulture: { name: 'Vulture', hip: 0.1, wing: 0.26, neck: 0.3, tail: -0.3, fly: true, height: [28, 55], circle: [25, 60], glide: true, rate: 4 },
  turtle: { name: 'Turtle', hip: 0.12, wing: 0.2, neck: 0.36, tail: -0.5, walk: 0.18, run: 0.18, flee: 0, rate: 3 },
  alien: { name: 'Little visitor', hip: 0.24, wing: 0.5, neck: 0.3, tail: -0.3, walk: 0.8, run: 3, flee: 0, wave: 7, hop: 0.12, rate: 10, say: 'alien' },
  ghost: { name: 'Ghost', hip: -1, wing: 0, neck: 9, tail: -9, ghost: true, night: true, walk: 0.5, run: 5, flee: 3, say: 'ghost' },
  crab: { name: 'Crab', hip: 0.09, wing: 0.1, neck: 0.05, tail: -0.3, walk: 0.7, run: 2.6, flee: 3.5, sideways: true, rate: 16 },
};
/** [island, species, how many, where: 'spawn' near its landing spot | 'land' anywhere | 'beach', how far to roam] */
export const HOMES = [
  ['frost', 'penguin', 14, 'spawn', 5], ['frost', 'penguin', 8, 'beach', 4],
  ['spud', 'chicken', 14, 'spawn', 5], ['spud', 'pig', 6, 'spawn', 7], ['spud', 'crab', 8, 'beach', 3],
  ['north', 'sheep', 14, 'spawn', 8],
  ['falls', 'parrot', 12, 'spawn', 10], ['falls', 'frog', 10, 'spawn', 3],
  ['moss', 'duck', 9, 'spawn', 9], ['moss', 'frog', 8, 'land', 3], ['moss', 'crab', 8, 'beach', 3],
  ['ember', 'salamander', 14, 'spawn', 4], ['ember', 'salamander', 6, 'land', 4],
  ['mesa', 'tumbleweed', 12, 'land', 90], ['mesa', 'vulture', 6, 'spawn', 1], ['mesa', 'crab', 8, 'beach', 3],
  ['shell', 'turtle', 7, 'beach', 3], ['shell', 'crab', 12, 'beach', 3],
  ['glim', 'alien', 10, 'spawn', 5], ['glim', 'crab', 6, 'beach', 3],
  ['bones', 'ghost', 12, 'land', 7], ['bones', 'crab', 8, 'beach', 3],
];
const NEAR = 240;                                                           // past the shore, nothing on an island is looked after

export class Wildlife {
  /** game: main.js (world, spawns, audio, view). scene: where they are drawn. */
  constructor(game, scene, rand = Math.random) {
    this.g = game; this.rand = rand; this.groups = null; this.herds = {}; this.seen = new Set(); this.quiet = 0; this.scene = scene;
    if (scene) for (const [id, S] of Object.entries(SPECIES)) {
      const max = HOMES.reduce((n, h) => n + (h[1] === id ? h[2] : 0), 0);
      const h = new Herd(BODIES[id](), max, { hip: S.hip, wing: S.wing, neck: S.neck, tail: S.tail, name: `wild-${id}`, double: id === 'parrot' || id === 'vulture' });
      h.mesh.frustumCulled = false; scene.add(h.mesh); this.herds[id] = h;
    }
  }

  /** The floor under (x, z), looking down from `from`: its height, or null if it is water or too steep. */
  _floor(x, z, from, max = from + 12, flat = 0.82) {
    const h = this.hit || (this.hit = {});
    return this.g.world.raycast(x, from, z, 0, -1, 0, max, h) && h.ny >= flat && h.y > -5.6 ? h.y : null;
  }
  _spot(I, where) {
    const R = this.rand;
    if (where === 'spawn') {
      const s = this.g.spawns?.find((q) => q.isle === I.id); if (!s) return this._spot(I, 'land');
      for (let i = 0; i < 40; i++) { const a = R() * TAU, d = 5 + R() * R() * 55, x = s.p[0] + Math.cos(a) * d, z = s.p[2] + Math.sin(a) * d, y = this._floor(x, z, s.p[1] + 14, 40); if (y !== null) return [x, y, z]; }
      return this._spot(I, 'land');
    }
    if (where === 'beach') {
      for (let i = 0; i < 30; i++) {
        const a = R() * TAU, c = Math.cos(a), n = Math.sin(a);
        for (let d = I.r * 1.25; d > I.r * 0.25; d -= 4) { const x = I.x + c * d, z = I.z + n * d, y = this._floor(x, z, 260, 268, 0.6); if (y === null) continue; if (y < -2) return [x - c * R() * 1.5, this._floor(x - c * 1.5, z - n * 1.5, 260, 268, 0.6) ?? y, z - n * R() * 1.5]; break; }
      }
      return null;
    }
    for (let i = 0; i < 60; i++) { const a = R() * TAU, d = Math.sqrt(R()) * I.r * 0.7, x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d, y = this._floor(x, z, 420, 430); if (y !== null) return [x, y, z]; }
    return null;
  }

  /** Everyone's homes, worked out the first time an island is visited. */
  _populate(isle) {
    const I = ISLES.find((q) => q.id === isle), out = [];
    for (const [where, species, count, at, roam] of HOMES) {
      if (where !== isle) continue;
      const S = SPECIES[species], list = [];
      let lead = null;
      for (let i = 0; i < count; i++) {
        // ducklings start behind their mother; friends of a kind start near one another
        const home = S.line && lead ? [lead.x - i * 0.35, lead.y, lead.z] : list.length && !S.drift && !S.fly && i % 3 ? this._beside(list[list.length - 1]) : this._spot(I, at);
        if (!home) continue;
        const c = { x: home[0], y: home[1], z: home[2], home, yaw: this.rand() * TAU, wait: this.rand() * 3, move: null, seed: this.rand() * 100, run: 0, roam, tint: S.tints?.[i % S.tints.length] ?? 0xffffff, size: 0.85 + this.rand() * 0.35 };
        if (S.fly) { c.r = S.circle[0] + this.rand() * (S.circle[1] - S.circle[0]); c.h = S.height[0] + this.rand() * (S.height[1] - S.height[0]); c.a = this.rand() * TAU; c.w = (S.glide ? 5 : 7) / c.r * (i % 2 ? 1 : -1); }
        if (S.line) { if (!lead) { lead = c; c.tint = 0xf6f2e8; c.size = 1.35; c.trail = []; } else { c.lead = lead; c.n = list.length; c.tint = 0xffd83a; c.size = 0.55; } }
        list.push(c);
      }
      out.push({ species, list });
    }
    return out;
  }
  _beside(o) {
    for (let i = 0; i < 6; i++) { const a = this.rand() * TAU, d = 0.7 + this.rand() * 1.8, x = o.home[0] + Math.cos(a) * d, z = o.home[2] + Math.sin(a) * d, y = this._floor(x, z, o.home[1] + 2.5, 6); if (y !== null) return [x, y, z]; }
    return null;
  }

  _say(type, c, gap = 1.2) { if (type && this.quiet <= 0) { this.quiet = gap; this.g.audio?.event({ type, p: [c.x, c.y, c.z] }, this.g.view); } }

  /** Set off towards (x, z) at `speed` if there is a floor there. */
  _go(c, x, z, speed, hop = 0) {
    const y = this._floor(x, z, c.y + 2.5, 7, 0.72); if (y === null || Math.abs(y - c.y) > 2.2) return false;
    const d = Math.hypot(x - c.x, z - c.z); if (d < 0.05) return false;
    c.move = { x0: c.x, y0: c.y, z0: c.z, x1: x, y1: y, z1: z, t: 0, dur: d / speed, hop, speed }; c.yaw = Math.atan2(x - c.x, z - c.z); return true;
  }

  _walker(S, c, dt, p, speed, big) {
    const dx = c.x - p[0], dz = c.z - p[2], d = Math.hypot(dx, dz), level = Math.abs(p[1] - c.y) < 4;
    c.run = Math.max(0, c.run - dt);
    // something is coming: away from it (turtles and visitors stay put)
    if (S.flee && level && c.run <= 0 && (d < S.flee * 0.5 || d < S.flee && speed > 2.5 || big && d < 14)) {
      const a = Math.atan2(dx, dz) + (this.rand() - 0.5) * 1.2, far = 4 + this.rand() * 5;
      for (const turn of [0, 0.9, -0.9, 1.8, -1.8]) if (this._go(c, c.x + Math.sin(a + turn) * far, c.z + Math.cos(a + turn) * far, S.run, S.hop ? S.hop * 1.6 : 0)) { c.run = c.move.dur + 0.2; this._say(S.say, c); break; }
    }
    if (S.wave && level && d < S.wave && speed < 3) { c.waving = 1; c.yaw = Math.atan2(-dx, -dz); if (!c.greeted) { c.greeted = true; this._say(S.say, c); } } else { c.waving = 0; if (d > S.wave * 2) c.greeted = false; }
    if (c.move) {
      const m = c.move; m.t += dt; const u = Math.min(1, m.t / m.dur);
      c.x = m.x0 + (m.x1 - m.x0) * u; c.z = m.z0 + (m.z1 - m.z0) * u; c.y = m.y0 + (m.y1 - m.y0) * u + (m.hop ? Math.sin(Math.PI * u) * m.hop : 0);
      if (u >= 1) { c.move = null; c.y = m.y1; c.wait = (S.drift ? 0 : 0.6) + this.rand() * (S.hop ? 2.5 : 4); }
    } else if (!c.waving && (c.wait -= dt) <= 0) {
      const a = this.rand() * TAU, r = this.rand() * c.roam, ok = this._go(c, c.home[0] + Math.cos(a) * r, c.home[2] + Math.sin(a) * r, S.walk * (0.8 + this.rand() * 0.4), S.hop || 0);
      if (!ok) c.wait = 1 + this.rand() * 2; else if (S.say && this.rand() < 0.05 && d < 25) this._say(S.say, c, 2.5);
    }
  }
  /** A duckling keeps to the path its mother took, a little way behind. */
  _follow(c, dt) {
    const T = c.lead.trail, want = T[Math.max(0, T.length - 1 - c.n * 3)]; if (!want) return;
    const dx = want[0] - c.x, dz = want[2] - c.z, d = Math.hypot(dx, dz);
    c.moving = d > 0.06; if (c.moving) { const s = Math.min(d, dt * Math.max(0.5, d * 3)); c.x += dx / d * s; c.z += dz / d * s; c.yaw = Math.atan2(dx, dz); c.y += (want[1] - c.y) * Math.min(1, dt * 6); }
  }
  _flier(S, c, dt) { c.a += c.w * dt; c.x = c.home[0] + Math.cos(c.a) * c.r; c.z = c.home[2] + Math.sin(c.a) * c.r; c.y = c.home[1] + c.h + Math.sin(c.a * 2.7 + c.seed) * (S.glide ? 3 : 1.4); c.yaw = Math.atan2(-Math.sin(c.a) * c.w, Math.cos(c.a) * c.w); }
  _weed(c, dt) {
    const sp = 2.4 + Math.sin(c.seed) * 0.8 + Math.max(0, Math.sin(this.t * 0.23 + c.seed)) * 3; c.x += 0.85 * sp * dt; c.z += 0.53 * sp * dt; c.roll = (c.roll || 0) + sp * dt / 0.36; c.yaw = Math.atan2(0.85, 0.53);
    if ((c.probe = (c.probe || 0) - dt) <= 0) { c.probe = 0.35; const y = this._floor(c.x, c.z, c.ground === undefined ? c.y + 30 : c.ground + 5, 60, 0.3); if (y === null || Math.hypot(c.x - c.home[0], c.z - c.home[2]) > c.roam) { c.x = c.home[0] - 0.85 * c.roam * 0.7 * this.rand(); c.z = c.home[2] - 0.53 * c.roam * 0.7 * this.rand(); c.ground = this._floor(c.x, c.z, c.home[1] + 40, 80, 0.3) ?? c.home[1]; c.y = c.ground; return; } c.ground = y; }
    c.y += ((c.ground ?? c.home[1]) - c.y) * Math.min(1, dt * 8);
  }
  _ghost(S, c, dt, p) {
    const dx = c.x - p[0], dz = c.z - p[2], d = Math.hypot(dx, dz);
    if (d < S.flee && Math.abs(p[1] - c.y) < 4 && c.run <= 0) { c.run = 1.4; c.dir = Math.atan2(dx, dz) + (this.rand() - 0.5); this._say(S.say, c); }
    c.run = Math.max(0, c.run - dt);
    const sp = c.run > 0 ? S.run : S.walk; c.seed += dt;
    let a = c.run > 0 ? c.dir : c.yaw + Math.sin(c.seed * 0.7) * dt * 1.5;
    if (c.run <= 0 && Math.hypot(c.x - c.home[0], c.z - c.home[2]) > c.roam) a = Math.atan2(c.home[0] - c.x, c.home[2] - c.z);
    c.yaw = a; c.x += Math.sin(a) * sp * dt; c.z += Math.cos(a) * sp * dt;
    c.y += (c.home[1] + 0.5 + Math.sin(c.seed * 1.7) * 0.25 - c.y) * Math.min(1, dt * 2);
  }

  /** dt: seconds of play (0 paused). p: the player; speed; big: in something large. night: 0..1. eye: the camera. */
  update(dt, p, speed, big, night, eye) {
    this.t = (this.t || 0) + dt; this.quiet -= dt; this.night = night;
    this.groups ||= new Map(); this.seen.clear();
    const counts = {};
    for (const I of ISLES) {
      const d = Math.hypot(eye.x - I.x, eye.z - I.z) - I.r; if (d > NEAR) continue;
      let G = this.groups.get(I.id); if (!G) { if (!HOMES.some((h) => h[0] === I.id)) continue; G = this._populate(I.id); this.groups.set(I.id, G); }
      for (const { species, list } of G) {
        const S = SPECIES[species]; if (S.night && night < 0.6) continue;
        if (dt > 0) for (const c of list) {
          if (S.fly) this._flier(S, c, dt); else if (S.drift) this._weed(c, dt); else if (S.ghost) this._ghost(S, c, dt, p); else if (c.lead) this._follow(c, dt); else this._walker(S, c, dt, p, speed, big);
          if (S.line && !c.lead) { const T = c.trail, last = T[T.length - 1]; if (!last || Math.hypot(c.x - last[0], c.z - last[2]) > 0.13) { T.push([c.x, c.y, c.z]); if (T.length > 60) T.shift(); } }
        }
        const H = this.herds[species];
        for (const c of list) {
          const dp = Math.hypot(c.x - p[0], c.z - p[2]); if (dp < (S.fly ? c.r + 30 : S.drift ? 18 : 9) && Math.abs(c.y - p[1]) < (S.fly ? 70 : 6)) this.seen.add(species);
          if (!H || Math.hypot(c.x - eye.x, c.z - eye.z) > (species === 'vulture' ? 320 : species === 'crab' || species === 'frog' || species === 'salamander' ? 70 : 160)) continue;
          const n = counts[species] || 0; counts[species] = n + 1; this._draw(S, species, H, n, c);
        }
      }
    }
    for (const [id, H] of Object.entries(this.herds)) H.flush(counts[id] || 0);
  }
  _draw(S, species, H, n, c) {
    const t = this.t + c.seed, moving = !!c.move || c.moving, running = c.run > 0;
    let { x, y, z, yaw } = c, pitch = 0, roll = 0, rate = 0, phase = 0, amp = 0, scale = c.size;
    if (S.fly) { const glide = S.glide ? (t % 7) > 1.4 : (t % 3.2) > 2.3; rate = glide ? 0 : S.rate; phase = glide ? 0.2 : c.seed; amp = glide ? 0.35 : 0.9; roll = c.w > 0 ? 0.3 : -0.3; scale = species === 'vulture' ? 1.25 * c.size : 1.15 * c.size; }
    else if (S.drift) { y += 0.36 * scale + Math.abs(Math.sin(c.roll * 0.5)) * 0.22; pitch = c.roll; }
    else if (S.ghost) { scale = c.size * 1.3; roll = Math.sin(t * 1.3) * 0.12; pitch = running ? 0.35 : 0; }
    else {
      if (moving) { rate = S.rate * (running ? 1.6 : 1); phase = c.seed; amp = running ? 1.1 : 0.75; }
      if (species === 'penguin') { if (running && S.slide) { pitch = -1.36; y += 0.14 * scale; amp = 0.5; } else if (moving) roll = Math.sin(t * S.rate * 0.5) * 0.16; else if ((t % 9) < 1.2) { rate = 14; phase = 0; amp = 0.9; } }
      if (S.peck && !moving && (t % 5) > 2.6) pitch = -Math.max(0, Math.sin(t * (species === 'chicken' ? 9 : 2.2))) * (species === 'chicken' ? 0.7 : species === 'sheep' ? 0.22 : 0.16);
      if (species === 'frog') { pitch = moving ? 0.4 : 0; if (!moving) scale *= 1 + Math.max(0, Math.sin(t * 5)) * 0.04; }
      if (species === 'alien' && c.waving) { rate = 9; phase = 0; amp = 1.1; roll = Math.sin(t * 4) * 0.08; }
      if (species === 'turtle' && moving) amp = 0.5;
      if (S.sideways) yaw += Math.PI / 2;
    }
    H.set(n, x, y, z, yaw, { scale, pitch, roll, rate, phase, amp, tint: c.tint });
  }
}
