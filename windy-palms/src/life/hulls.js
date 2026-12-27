// How the other boats look: the fast one, the yacht, the freighter and the kayak with its paddle. All invented shapes.
// Nose towards +Z, waterline at y = 0, like the runabout in life/rides.js. Slot 1 is the paint, slot 2 the trim.
import { Shape, LAMP, GLASS, CHROME, DARK } from './shape.js';

const TAU = Math.PI * 2, PAINT = { slot: 1, gloss: 0.74 }, TRIM = { slot: 2, gloss: 0.6 }, WHITE = { c: 0xf6f2e8, gloss: 0.6 }, TEAK = { c: 0xa9774c, gloss: 0.15 }, DECK = { c: 0x7d8189, gloss: 0.1 };
const HEAD = { c: 0xfff1d2, lamp: LAMP.HEAD, gloss: 0.5 }, PANE = { c: 0xffe2a0, lamp: LAMP.WINDOW, gloss: 0.8 }, RED = { c: 0xe02a22, lamp: LAMP.BEACON, gloss: 0.5 };
/** A closed hull from stations [z, half width, keel, sheer]: keel, chine, side and deck edge each side. */
function hull(s, st, side, band, deck) {
  const ring = ([z, w, keel, top]) => [[0, keel, z], [w * 0.72, keel * 0.6, z], [w * 0.97, 0.06, z], [w, top - (top - 0.1) * 0.3, z], [w, top, z], [-w, top, z], [-w, top - (top - 0.1) * 0.3, z], [-w * 0.97, 0.06, z], [-w * 0.72, keel * 0.6, z]];
  const R = st.map(ring), n = R[0].length;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; s.with(j === 4 ? deck : j === 3 || j === 5 ? band : side, () => s.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j])); }
  s.with(side, () => { s.poly([...R[0]].reverse()); s.poly(R.at(-1)); });
}
/** A rail on posts along one side and across, at height y. */
function rail(s, pts, y, h = 0.85) { s.with(CHROME, () => { pts.forEach(([x, z], i) => { s.rod([x, y, z], [x, y + h, z], 0.03); if (i) s.rod([pts[i - 1][0], y + h, pts[i - 1][1]], [x, y + h, z], 0.035); }); }); }

export function speedboat() {
  const s = new Shape();
  hull(s, [[-2.9, 1.12, -0.22, 0.6], [-1.4, 1.2, -0.4, 0.58], [0.6, 1.12, -0.42, 0.6], [2.2, 0.66, -0.26, 0.68], [3.3, 0.04, 0.2, 0.74]], PAINT, TRIM, { slot: 1, gloss: 0.8 });
  s.with(TRIM, () => { s.box(-0.14, 0.6, 0.75, 0.14, 0.63, 2.1); s.box(-1.05, 0.95, -2.75, 1.05, 1.02, -2.4); for (const x of [-0.9, 0.9]) s.box(x - 0.05, 0.55, -2.65, x + 0.05, 0.98, -2.5); });
  s.with(DARK, () => s.box(-0.8, 0.56, -1.5, 0.8, 0.61, 0.55));
  s.with({ c: 0xf6ecd6, gloss: 0.3 }, () => { for (const x of [-0.42, 0.42]) { s.box(x - 0.28, 0.6, -0.95, x + 0.28, 0.76, -0.4); s.box(x - 0.28, 0.6, -1.12, x + 0.28, 1.16, -0.94); } });
  s.with({ ...GLASS, gloss: 0.9 }, () => s.leaf([[0.86, 0.62, 0.95], [0.6, 1.02, 0.55], [-0.6, 1.02, 0.55], [-0.86, 0.62, 0.95]]));
  for (const x of [-0.55, 0.55]) { s.with(DARK, () => { s.box(x - 0.2, 0.55, -3.45, x + 0.2, 1.12, -2.9); s.box(x - 0.07, -0.5, -3.3, x + 0.07, 0.6, -3.12); }); s.with(TRIM, () => s.box(x - 0.215, 0.88, -3.46, x + 0.215, 0.97, -2.9)); }
  s.with(HEAD, () => { for (const x of [-0.3, 0.3]) s.at(x, 0.72, 2.65, () => s.ball(0.07, 0.06, 0.07, 6, 4)); });
  return s;
}

export function yacht() {
  const s = new Shape();
  hull(s, [[-8.6, 2.3, -0.6, 1.25], [-5, 2.6, -0.85, 1.25], [0, 2.6, -0.9, 1.3], [4.6, 2.05, -0.75, 1.55], [7.4, 0.95, -0.4, 1.8], [8.9, 0.05, 0.6, 2.05]], WHITE, TRIM, TEAK);
  s.with(PAINT, () => s.body([[-5.2, 2.5, -0.02, 0.26], [0, 2.63, -0.02, 0.26], [4.6, 2.09, -0.02, 0.26]], { r: 0.02, k: 1 }));      // the boot stripe
  // saloon, windows right round, and the flybridge on top of it
  s.with(WHITE, () => { s.body([[-3.2, 1.9, 1.28, 3.1], [1.4, 1.8, 1.28, 3.1], [3.4, 1.1, 1.4, 2.3]], { r: 0.25, k: 2 }); s.body([[-3.4, 2, 3.1, 3.28], [1.6, 1.85, 3.1, 3.28]], { r: 0.05, k: 1 }); s.body([[-2.2, 1.35, 3.28, 3.85], [0.4, 1.2, 3.28, 3.85]], { r: 0.2, k: 2 }); });
  s.with(PANE, () => { for (const e of [1, -1]) for (let z = -2.7; z < 0.9; z += 1.15) s.leaf([[e * 1.9, 2.05, z], [e * 1.88, 2.05, z + 0.85], [e * 1.86, 2.75, z + 0.85], [e * 1.88, 2.75, z]]); });
  s.with({ ...GLASS, gloss: 0.9 }, () => { s.leaf([[1.5, 2.2, 2.55], [-1.5, 2.2, 2.55], [-1.6, 2.95, 1.55], [1.6, 2.95, 1.55]]); s.leaf([[1.1, 3.85, 0.45], [-1.1, 3.85, 0.45], [-1, 4.3, 0.1], [1, 4.3, 0.1]]); });
  // mast, radar and a flag that has seen weather
  s.with(CHROME, () => { s.rod([0, 3.85, -1.2], [0, 7.4, -1.7], 0.07); s.rod([-0.9, 5.6, -1.45], [0.9, 5.6, -1.45], 0.05); s.at(0, 6.1, -1.5, () => s.ball(0.45, 0.12, 0.45, 10, 4)); });
  s.with(TRIM, () => s.leaf([[0, 7.4, -1.7], [0, 7.0, -3.0], [0, 6.6, -1.62]]));
  s.with(RED, () => s.at(0, 7.45, -1.7, () => s.ball(0.09, 0.09, 0.09, 6, 4)));
  // the aft deck, where whoever is in charge sits
  s.with(WHITE, () => { s.box(-1.5, 1.25, -6.2, 1.5, 1.55, -3.3); });
  s.with(TEAK, () => s.box(-1.45, 1.55, -6.15, 1.45, 1.59, -3.35));
  s.with({ c: 0xf6ecd6, gloss: 0.3 }, () => s.box(-0.9, 1.59, -5.95, 0.9, 1.9, -5.35));
  s.with({ ...CHROME }, () => { s.rod([0, 1.55, -4.55], [0, 2.3, -4.7], 0.05); for (let i = 0; i < 10; i++) { const a = TAU * i / 10, b = TAU * (i + 1) / 10; s.rod([Math.cos(a) * 0.3, 2.3 + Math.sin(a) * 0.3, -4.72], [Math.cos(b) * 0.3, 2.3 + Math.sin(b) * 0.3, -4.72], 0.025); } });
  for (const e of [1, -1]) rail(s, [[e * 2.35, -8.4], [e * 2.52, -5], [e * 2.52, 0], [e * 2.0, 4.5], [e * 0.92, 7.3], [0, 8.6]], 1.4);
  s.with(HEAD, () => { for (const x of [-0.7, 0.7]) s.at(x, 1.85, 7.2, () => s.ball(0.11, 0.09, 0.11, 6, 4)); });
  return s;
}

export function tanker() {
  const s = new Shape(), BOXES = [0xd4423c, 0x2f7fd6, 0xf2ac2e, 0x3f9a4c, 0x8a5fd0, 0xe86f2c, 0x2bb8b0, 0xd9d4c4];
  hull(s, [[-30, 5, -1.1, 4.6], [-24, 5.8, -1.4, 4.6], [0, 5.8, -1.4, 4.6], [20, 5.6, -1.4, 4.6], [27, 3.6, -1, 5], [31, 0.2, 0.6, 5.6]], PAINT, TRIM, DECK);
  s.with({ c: 0x8f2a24, gloss: 0.3 }, () => s.body([[-30, 5.04, -0.3, 0.9], [-24, 5.85, -0.3, 0.9], [20, 5.66, -0.3, 0.9], [27, 3.65, -0.3, 0.9]], { r: 0.02, k: 1 }));
  // freight, stacked two and three high in whatever order it came
  let k = 3;
  for (let z = -14.5; z < 19; z += 5.6) for (const x of [-3.5, 0, 3.5]) { const high = 1 + ((k * 7) % 3 === 0 ? 2 : (k * 5) % 2); for (let n = 0; n < high; n++, k++) s.with({ c: BOXES[(k * 5 + n * 3) % BOXES.length], gloss: 0.25 }, () => { const y = 4.62 + n * 1.75; s.box(x - 1.6, y, z, x + 1.6, y + 1.68, z + 5.2); s.with({ c: 0x2a2730 }, () => { for (const q of [0.9, 2.6, 4.3]) s.box(x - 1.63, y + 0.05, z + q, x + 1.63, y + 1.63, z + q + 0.1); }); }); k++; }
  // the bridge: a white block right aft, windows all round, and the open deck on top
  s.with(WHITE, () => { s.body([[-26, 4.2, 4.6, 9.9], [-18.6, 4.2, 4.6, 9.9]], { r: 0.2, k: 1 }); s.box(-5.4, 9.9, -22.6, 5.4, 10.25, -18.4); });
  s.with(PANE, () => { for (const y of [6.2, 8.2]) for (const e of [1, -1]) { for (let z = -25.2; z < -19.6; z += 1.4) s.leaf([[e * 4.23, y, z], [e * 4.23, y, z + 0.9], [e * 4.23, y + 0.8, z + 0.9], [e * 4.23, y + 0.8, z]]); for (let x = 0.3; x < 3.6; x += 1.2) s.leaf([[e * x, y, -18.56], [e * (x + 0.8), y, -18.56], [e * (x + 0.8), y + 0.8, -18.56], [e * x, y + 0.8, -18.56]]); } });
  for (const e of [1, -1]) rail(s, [[e * 5.3, -18.5], [e * 5.3, -22.5]], 10.25, 0.9);
  rail(s, [[-5.3, -18.5], [0, -18.5], [5.3, -18.5]], 10.25, 0.9);
  s.with({ c: 0xf6ecd6, gloss: 0.3 }, () => s.box(-0.9, 10.25, -21.1, 0.9, 10.56, -20.5));
  s.with(TRIM, () => s.at(0, 0, -24.6, () => s.cyl(9.9, 14.4, 1.35, 1.05, 12)));
  s.with(DARK, () => s.at(0, 0, -24.6, () => s.cyl(14.4, 15, 1.08, 1.08, 12)));
  s.with(CHROME, () => { s.rod([0, 4.6, 26], [0, 12, 26], 0.14); s.rod([-2, 10, 26], [2, 10, 26], 0.08); });
  s.with(RED, () => { s.at(0, 12.1, 26, () => s.ball(0.25, 0.25, 0.25, 6, 4)); s.at(0, 15.2, -24.6, () => s.ball(0.25, 0.25, 0.25, 6, 4)); });
  s.with(HEAD, () => { for (const x of [-2.4, 2.4]) s.at(x, 5.6, 27.2, () => s.ball(0.3, 0.26, 0.3, 6, 4)); });
  return s;
}

export function kayak() {
  const s = new Shape(), st = [[-1.75, 0.02, 0.12, 0.2], [-1.2, 0.27, -0.08, 0.27], [-0.4, 0.38, -0.14, 0.29], [0.4, 0.38, -0.14, 0.29], [1.2, 0.26, -0.08, 0.28], [1.8, 0.02, 0.14, 0.25]];
  hull(s, st, PAINT, TRIM, PAINT);
  // the cockpit, a black hoop in the deck, and lines to hang on to
  s.with(DARK, () => s.poly(Array.from({ length: 12 }, (_, i) => { const a = -TAU * i / 12; return [Math.cos(a) * 0.27, 0.3, -0.12 + Math.sin(a) * 0.5]; })));
  s.with(TRIM, () => { for (let i = 0; i < 12; i++) { const a = TAU * i / 12, b = TAU * (i + 1) / 12; s.rod([Math.cos(a) * 0.29, 0.31, -0.12 + Math.sin(a) * 0.53], [Math.cos(b) * 0.29, 0.31, -0.12 + Math.sin(b) * 0.53], 0.035); } });
  s.with(DARK, () => { for (const [a, b] of [[0.6, 1.3], [-1.3, -0.75]]) for (const e of [1, -1]) s.rod([e * 0.18, 0.31, a], [-e * 0.1, 0.31, b], 0.012); });
  return s;
}

/** A long board with a fin, its deck a hand above the water. Slot 1 is the paint, slot 2 the stripe. */
export function surfboard() {
  const s = new Shape();
  s.with(PAINT, () => s.body([[-1.25, 0.12, 0.02, 0.09], [-0.9, 0.27, 0, 0.11], [0, 0.31, 0, 0.12], [0.75, 0.25, 0.01, 0.12], [1.25, 0.12, 0.05, 0.14], [1.5, 0.015, 0.11, 0.17]], { r: 0.05, k: 2 }));
  s.with(TRIM, () => { s.box(-0.04, 0.118, -1.2, 0.04, 0.125, 1.1); s.box(-0.27, 0.116, -0.75, 0.27, 0.123, -0.6); s.box(-0.29, 0.116, -0.5, 0.29, 0.123, -0.44); });
  s.with(DARK, () => { s.leaf([[0, 0, -0.8], [0, -0.3, -1.12], [0, 0, -1.15]]); s.box(-0.015, 0.12, -1.18, 0.015, 0.14, -1.1); });
  return s;
}
/** A paddle with a blade at each end, held across the middle: it is drawn on its own so that it can dig. */
export function paddle() {
  const s = new Shape();
  s.with(DARK, () => s.box(-0.95, -0.022, -0.022, 0.95, 0.022, 0.022));
  for (const e of [1, -1]) s.with(TRIM, () => { s.leaf([[e * 0.92, 0, -0.02], [e * 1.05, 0.14, 0], [e * 1.32, 0.11, 0], [e * 1.35, -0.09, 0], [e * 1.08, -0.13, 0]]); });
  return s;
}
