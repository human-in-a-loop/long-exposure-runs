// The Serpent: 589 m of banked concrete channel from the Dome to the plaza at the foot of the hill.
import { MAT, SURF, PAL } from '../../materials.js';
import { DOME } from '../../layout.js';
import { SERPENT } from './lines.js';
import { Ribbon, rowsFor, table } from './ribbon.js';
import { frames } from '../../kit.js';
import { post, RIM } from './bits.js';
import { clamp, lerp, smoothstep, smooth } from '../../../core/math.js';

/** The first jump: straight after the drop-in, everybody flies a little. Low and wide, with a long way down behind it. */
const BITE = table(25, { R: 11, ang: 20, h: 0.85, deck: 4.4, land: 8 });
/** Side hits: a pair of small kickers on the feet of the walls, [lip, side]. */
const HITS = [[441, -1], [441, 1]].map(([lip, sg]) => ({ sg, ...table(lip, { R: 24, ang: 9, h: 0.75, deck: 3, land: 9 }) }));
export const TABLES = [BITE, table(229, {}), table(397, { R: 28, ang: 10, h: 1.25, deck: 11, land: 16 })];
const waves = (s, s0, L, n, A) => (s <= s0 || s >= s0 + L * n ? 0 : A * 0.5 * (1 - Math.cos((s - s0) / L * Math.PI * 2)));
export const SPINE = { s0: 77, s1: 121, h: 1, w: 3.2 };
const spine = (s, a) => (Math.abs(a) >= SPINE.w ? 0 : SPINE.h * smoothstep(SPINE.s0, SPINE.s0 + 13, s) * (1 - smoothstep(SPINE.s1 - 13, SPINE.s1, s)) * Math.cos(a / SPINE.w * Math.PI / 2) ** 2);

const END = 597;
/** The walls start as the rim of the Dome plaza (RIM, in bits.js), which simply turns the corner and runs down with the floor, then grow to
 * full size; the outside of each hairpin is taller and stays tall well past the bend, because a rider still high on the wall there would
 * otherwise slide out over a sinking lip. */
const wall = (rb, s, sg) => {
  const out = Math.max(0, ...[-66, -56, -46, -36, -26, -18, -10, 0, 8].map((d) => clamp(-rb.curve(clamp(s + d, 0, END)) * sg * 24, 0, 1) * smoothstep(-74, -30, d)));
  return Math.max(0.03, lerp(RIM.h, 2.05 + 1.3 * smooth(out) * smoothstep(12, 34, s), smoothstep(0, 16, s)) * (sg > 0 ? 1 : 1 - smoothstep(564, 594, s)));
};
export const serpent = new Ribbon(SERPENT, {
  lip: 9, R: (s) => lerp(RIM.R, 4, smoothstep(0, 16, s)), hl: (s) => wall(serpent, s, 1), hr: (s) => wall(serpent, s, -1), bank: (s) => clamp(serpent.curve(s) * 24, -1, 1) * 12 * smoothstep(30, 52, s) * (1 - smoothstep(539, 579, s)),
  bump: (s, a) => {
    let y = waves(s, 545, 14, 2, 0.42); for (const t of TABLES) y += t.y(s);
    return (y ? y * (1 - smoothstep(4.8, 9.2, Math.abs(a))) : 0) + spine(s, a) + HITS.reduce((h, t) => { const k = t.y(s); return k && a * t.sg > 4.6 ? h + k * smoothstep(4.6, 6.4, a * t.sg) * (1 - smoothstep(7.6, 8.9, a * t.sg)) : h; }, 0);
  },
});
export const S_END = serpent.L;
/** The colour of the run: the one red ribbon on the hill, so that nobody has to ask where it goes. */
export const RED = 0xd9483a;
const BAND = 13, WALLS = [PAL.turquoise, PAL.white, PAL.stuccoCoral, PAL.white, PAL.mustard, PAL.white];

export function buildSerpent(b) {
  const bands = Array.from({ length: 44 }, (_, i) => 15 + i * BAND).filter((s) => s < END - 14), cuts = new Set([...bands, ...[...TABLES, ...HITS].flatMap((t) => [t.foot, t.lip, t.knee])]);
  const near = (s, a, c) => s >= a && s < c, step = (s) => (near(s, 0, 14) ? 2 : near(s, BITE.foot - 1, BITE.lip) ? 1 : near(s, 0, 42) ? 2.3 : TABLES.some((t) => near(s, t.foot - 2, t.lip + 4)) ? 1.8 : TABLES.some((t) => near(s, t.lip, t.end)) ? 3.4 : near(s, 543, 575) ? 2.3 : near(s, SPINE.s0 - 1, SPINE.s1) ? 3.4 : 4.4);
  const rows = rowsFor([0, 0.7, 1.8, ...cuts, ...[...TABLES, ...HITS].flatMap((t) => [t.arcEnd, t.end]), SPINE.s0, SPINE.s1, 545, 573, 588, S_END], step);
  // pink is foam. Both walls are padded beside the spine and behind the two big jumps, for everybody who takes off sideways; so is the top half
  // of the outside wall in the hairpins, for flat-out riders who carve too high
  const band = (s) => Math.floor((s - 15) / BAND), foam = (s) => ({ mat: MAT.PAINT, surf: SURF.SOFT, c: band(s) & 1 ? PAL.hotPink : 0xffb3c7 }), beside = [[SPINE.s0 + 13, SPINE.s1 - 2], ...TABLES.slice(1).map((t) => [t.lip, t.lip + 32])];
  const walls = (s) => { const m = 15 + (band(s) + 0.5) * BAND; return beside.some(([a, c]) => m > a - 4 && m < c) ? foam(s) : { mat: MAT.PAINT, c: WALLS[Math.max(0, band(s) + 1) % WALLS.length] }; };
  const pads = (sg) => (s) => (-serpent.curve(clamp(s - 8, 0, END)) * sg > 1 / 40 && s > 60 ? foam(s) : walls(s));
  const arc = (sg, a, n) => { const t = Array.from({ length: n + 1 }, (_, i) => sg * lerp(a, a + 0.25, i / n)); return sg > 0 ? t : t.reverse(); };
  const jump = (s) => TABLES.find((t) => near(s, t.foot, t.lip));
  serpent.draw(b, rows, cuts, [
    { t: arc(-1, 0.75, 3), style: pads(-1) }, { t: arc(-1, 0.5, 3), style: walls },
    ...[[-0.5, -0.28], [-0.28, -0.14, 0, 0.14, 0.28], [0.28, 0.5]].map((t, i) => ({ t, style: (s) => ({ mat: MAT.CONCRETE, c: jump(s) ? PAL.mustard : i === 1 && near(s, SPINE.s0 + 8, SPINE.s1 - 8) ? 0xf0dcb8 : RED }) })),
    { t: arc(1, 0.5, 3), style: walls }, { t: arc(1, 0.75, 3), style: pads(1) },
  ]);
  for (const sg of [1, -1]) {
    serpent.shoulder(b, rows.filter((s) => s <= (sg > 0 ? S_END : 593) - 3), sg, { cap: 0.55, reach: 5, capStyle: { c: PAL.concrete, mat: MAT.CONCRETE } });
    const e = sg > 0 ? S_END : 570; b.edge(serpent.lips(sg, 0, e), { kind: 'coping', inward: serpent.inwards(sg, 0, e) });
  }
  // The run-out's wall on the street side stands across the pavement. Its back, which the earth bank leaves open, and a curved bank in front: from the street you ride up and drop in.
  b.quad([-71, -0.7, -202.9], [-71.42, -0.7, -210.4], [-71.42, 3.36, -210.4], [-71, 3.33, -202.9], { c: PAL.concrete, mat: MAT.CONCRETE });
  const face = [[-210.2, -71.36, 3.35, 1], [-207, -71.22, 3.27, 1], [-204.2, -71.08, 3.21, 1], [-203.1, -69.9, 3.3, 1], [-202.2, -68.42, 3.35, 1], [-198, -68.2, 3.35, 1], [-195, -67.66, 3.35, 1], [-192, -66.71, 3.35, 1], [-189.5, -65.68, 3.38, 0.8], [-187, -64.4, 3.51, 0.42], [-184.6, -62.8, 3.7, 0]], bow = [[0, 1], [0.3, 0.52], [0.62, 0.18], [1, 0]];
  const at = ([z, x, top, k], [o, h]) => { const y = z < -206 ? -0.6 : -0.02; return [x + o * 2.9 * k, y + (top * k - y) * h, z]; };
  for (let i = 1; i < face.length; i++) for (let j = 1; j < bow.length; j++) b.quad(at(face[i], bow[j - 1]), at(face[i], bow[j]), at(face[i - 1], bow[j]), at(face[i - 1], bow[j - 1]), { c: j === 3 ? PAL.white : PAL.hotPink, mat: MAT.PAINT });
  // twin rails down the straight after the first table, standing clear of the middle line
  for (const [a, c] of [[-3.7, PAL.turquoise], [3.7, PAL.hotPink]]) {
    const at = (s, h) => { const f = serpent.frame(s), p = serpent.floorAt(s, a); return p.map((v, q) => v + f.u[q] * h); }, pts = Array.from({ length: 9 }, (_, i) => at(259 + i * 3, 0.42));
    b.rail(pts, { c, r: 0.045, posts: 0 }); for (let i = 0; i < 9; i += 2) { const p = at(259 + i * 3, 0); b.cyl(p[0], p[1] - 0.02, p[2], 0.045, p[1] + 0.36, 0.045, 5, { c, mat: MAT.METAL, solid: false }, { cap: false }); }
  }
  // the snake's back: diamonds down the middle, bigger towards the bends
  const mark = { mat: MAT.LANE, solid: false, detail: true }, lay = serpent.lay(rows, [-0.5, -0.28, -0.14, 0, 0.14, 0.28, 0.5]), flat = (s) => !TABLES.some((t) => near(s, t.foot - 3, t.end + 2)) && !near(s, SPINE.s0 - 3, SPINE.s1 + 3) && !near(s, 542, 576);
  for (let s = 53.5, i = 0; s < END - 10; s += 6.5, i++) if (flat(s)) { const w = 0.55 + 0.35 * clamp(Math.abs(serpent.curve(s)) * 28, 0, 1), q = (d, a) => lay(s + d, a, 0.045); b.poly([q(-1.5, 0), q(0, w), q(1.5, 0), q(0, -w)].reverse(), { ...mark, c: i & 1 ? PAL.white : PAL.mustard }); }
  // big chevrons down the drop-in and up the first jump, so the way down reads from the plaza
  for (const [i, s] of [3.4, 8, 12.6].entries()) { const q = (d, a) => lay(s + d, a, 0.04); for (const e of [1, -1]) for (const [u, v] of [[0, 0.5], [0.5, 1]]) { const m = (k) => 4.4 * e * (1 - k), P = [q(2.8 * u, m(u)), q(2.8 * u + 1.6, m(u)), q(2.8 * v + 1.6, m(v)), q(2.8 * v, m(v))]; b.poly(e > 0 ? P.reverse() : P, { ...mark, c: [PAL.white, PAL.mustard, PAL.white][i] }); } }
  for (let s = 57, i = 0; s < END - 20; s += 48, i++) { const { p, yaw } = serpent.side(s, i & 1 ? -1 : 1, 0.9); b.at(...p, yaw, () => post(b, { h: 5.2, pool: 21, arm: 1.3 })); }
  // striped gate over the drop-in: its posts stand on the hillside, so there is nothing to run into, and the name hangs clear of the view
  { const at = 11, y = DOME.y + 2.95, [P, Q] = [1, -1].map((sg) => serpent.side(at, sg, 2.2).p); for (const p of [P, Q]) { const n = 6, h = (y + 1.6 - p[1]) / n; for (let k = 0; k < n; k++) b.cyl(p[0], p[1] + k * h, p[2], 0.34 - k * 0.03, p[1] + (k + 1) * h, 0.31 - k * 0.03, 8, { c: k & 1 ? PAL.white : [PAL.turquoise, 0, PAL.stuccoCoral, 0, PAL.mustard][k], mat: MAT.PAINT, surf: SURF.NORIDE }, { cap: k === n - 1 }); b.glow({ p: [p[0], y + 1.8, p[2]], c: 0xffc987, r: 1.1, pool: 9 }); }
    b.tube([[P[0], y + 1.42, P[2]], [Q[0], y + 1.42, Q[2]]], 0.05, { c: PAL.steelGreen, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); b.at((P[0] + Q[0]) / 2, y, (P[2] + Q[2]) / 2, 0, () => b.sign({ text: 'THE SERPENT', w: 9, h: 1.3, both: true, glow: true, style: { bg: '#ff6f61', fg: '#fff3d6', border: '#fff3d6', font: 'block' } })); }
  // named gaps over the three tables: leave at the lip, land past the deck
  TABLES.forEach((t, i) => { const box = (s0, s1, y0, y1) => { const q = [s0, (s0 + s1) / 2, s1].flatMap((s) => [serpent.lipAt(s, 1), serpent.lipAt(s, -1), serpent.frame(s).p]), m = (k, f) => f(...q.map((p) => p[k])); return [m(0, Math.min), m(1, Math.min) + y0, m(2, Math.min), m(0, Math.max), m(1, Math.max) + y1, m(2, Math.max)]; }; b.gap({ name: ['First Bite', 'Shed Skin', 'Big Swallow'][i], pts: [200, 400, 600][i], a: box(t.lip - 3, t.lip + 5, -1, 6), b: box(t.lip + (i ? 12 : 5.5), t.end + 14, -1, 4) }); });
  b.guide([[-60, DOME.y, -462], [-60, DOME.y, -456], ...Array.from({ length: 147 }, (_, i) => serpent.point(1 + i * 4, 0))], { r: 9.5, k: 0.6 });
}
