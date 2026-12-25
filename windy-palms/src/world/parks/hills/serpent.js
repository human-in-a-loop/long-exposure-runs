// The Serpent: 589 m of banked concrete channel from the Dome to the plaza at the foot of the hill.
import { MAT, SURF, PAL } from '../../materials.js';
import { RIBBONS, DOME } from '../../layout.js';
import { Ribbon, rowsFor } from './ribbon.js';
import { frames } from '../../kit.js';
import { post } from './bits.js';
import { clamp, lerp, smoothstep, smooth } from '../../../core/math.js';

/** Table: a curved kicker that peaks at `lip`, a lower deck behind it and a long landing. Heights are relative to the falling floor. */
function table(lip, { R = 26, ang = 9.5, h = 1.1, deck = 9, land = 14 }) {
  const a = ang * Math.PI / 180, arc = R * Math.sin(a), H0 = R * (1 - Math.cos(a)), str = (h - H0) / Math.tan(a), foot = lip - arc - str, low = h * 0.42, d1 = 4.6;
  return { foot, lip, arcEnd: foot + arc, knee: lip + d1, end: lip + deck + land, y: (s) => { if (s <= foot || s >= lip + deck + land) return 0; if (s < foot + arc) return R - Math.sqrt(R * R - (s - foot) ** 2); if (s <= lip) return H0 + (s - foot - arc) * Math.tan(a); if (s < lip + d1) return lerp(h, low, (s - lip) / d1); if (s < lip + deck) return low; return low * (1 - smooth((s - lip - deck) / land)); } };
}
/** Side hits: a pair of small kickers on the feet of the walls, [lip, side]. */
const HITS = [[436, -1], [436, 1]].map(([lip, sg]) => ({ sg, ...table(lip, { R: 24, ang: 9, h: 0.75, deck: 3, land: 9 }) }));
export const TABLES = [table(224, {}), table(392, { R: 28, ang: 10, h: 1.25, deck: 11, land: 16 })];
const waves = (s, s0, L, n, A) => (s <= s0 || s >= s0 + L * n ? 0 : A * 0.5 * (1 - Math.cos((s - s0) / L * Math.PI * 2)));
export const SPINE = { s0: 72, s1: 116, h: 1, w: 3.2 };
const spine = (s, a) => (Math.abs(a) >= SPINE.w ? 0 : SPINE.h * smoothstep(SPINE.s0, SPINE.s0 + 13, s) * (1 - smoothstep(SPINE.s1 - 13, SPINE.s1, s)) * Math.cos(a / SPINE.w * Math.PI / 2) ** 2);

// the last bend is carried a little way into the plaza so it finishes dead straight
const line = [...RIBBONS.serpent.pts, [-80, 0, -205], [-80, 0, -203]], END = 593;
/** Walls start as nothing, level with the plaza, and grow as the floor sinks; the outside of each hairpin is taller and stays
 * tall well past the bend, because a rider still high on the wall there would otherwise slide out over a sinking lip. */
const wall = (rb, s, sg) => {
  const drop = DOME.y - rb.frame(s).p[1], out = Math.max(0, ...[-66, -56, -46, -36, -26, -18, -10, 0, 8].map((d) => clamp(-rb.curve(clamp(s + d, 0, END)) * sg * 24, 0, 1) * smoothstep(-74, -30, d)));
  return Math.max(0.03, Math.min(drop, 2.05 + 1.3 * smooth(out)) * (sg > 0 ? 1 : 1 - smoothstep(560, 590, s)));
};
export const serpent = new Ribbon(line, {
  lip: 9, R: 4, hl: (s) => wall(serpent, s, 1), hr: (s) => wall(serpent, s, -1), bank: (s) => clamp(serpent.curve(s) * 24, -1, 1) * 12 * smoothstep(30, 60, s) * (1 - smoothstep(535, 575, s)),
  bump: (s, a) => {
    let y = waves(s, 17, 12, 2, 0.32) + waves(s, 541, 14, 2, 0.42); for (const t of TABLES) y += t.y(s);
    return (y ? y * (1 - smoothstep(4.8, 9.2, Math.abs(a))) : 0) + spine(s, a) + HITS.reduce((h, t) => { const k = t.y(s); return k && a * t.sg > 4.6 ? h + k * smoothstep(4.6, 6.4, a * t.sg) * (1 - smoothstep(7.6, 8.9, a * t.sg)) : h; }, 0);
  },
});
export const S_END = serpent.L;
const BAND = 13, WALLS = [PAL.turquoise, PAL.white, PAL.stuccoCoral, PAL.white, PAL.mustard, PAL.white];
/** Where the lip leaves the round plaza, one value per side: from here the ribbon has its own shoulders. */
export const LEAVE = [1, -1].map((sg) => { let s = 6; while (Math.hypot(serpent.lipAt(s, sg)[0] - DOME.x, serpent.lipAt(s, sg)[2] - DOME.z) < DOME.r && s < 20) s += 0.05; return s; });

export function buildSerpent(b) {
  const bands = Array.from({ length: 43 }, (_, i) => 24 + i * BAND).filter((s) => s < END - 14), cuts = new Set([...bands, ...[...TABLES, ...HITS].flatMap((t) => [t.foot, t.lip, t.knee])]);
  const near = (s, a, c) => s >= a && s < c, step = (s) => (near(s, 0, 42) ? 2.3 : TABLES.some((t) => near(s, t.foot - 2, t.lip + 4)) ? 1.8 : TABLES.some((t) => near(s, t.lip, t.end)) ? 3.4 : near(s, 539, 571) ? 2.3 : near(s, SPINE.s0 - 1, SPINE.s1) ? 3.4 : 4.4);
  const rows = rowsFor([0, ...LEAVE, ...cuts, ...[...TABLES, ...HITS].flatMap((t) => [t.arcEnd, t.end]), SPINE.s0, SPINE.s1, 541, 569, 584, S_END], step);
  const walls = (s) => ({ mat: MAT.PAINT, c: WALLS[Math.max(0, Math.floor((s - 24) / BAND) + 1) % WALLS.length] });
  // the top half of the outside wall in the hairpins is padded: flat-out riders who carve too high come down on foam
  const pads = (sg) => (s) => (-serpent.curve(clamp(s - 8, 0, END)) * sg > 1 / 40 && s > 60 ? { mat: MAT.PAINT, surf: SURF.SOFT, c: Math.floor((s - 24) / BAND) & 1 ? PAL.hotPink : 0xffb3c7 } : walls(s));
  const arc = (sg, a, n) => { const t = Array.from({ length: n + 1 }, (_, i) => sg * lerp(a, a + 0.25, i / n)); return sg > 0 ? t : t.reverse(); };
  const jump = (s) => TABLES.find((t) => near(s, t.foot, t.lip));
  serpent.draw(b, rows, cuts, [
    { t: arc(-1, 0.75, 3), style: pads(-1) }, { t: arc(-1, 0.5, 3), style: walls },
    { t: [-0.5, -0.28, -0.14, 0, 0.14, 0.28, 0.5], style: (s) => ({ mat: MAT.CONCRETE, c: jump(s) ? PAL.hotPink : near(s, SPINE.s0 + 8, SPINE.s1 - 8) ? 0xe7d6b4 : PAL.concreteWarm }) },
    { t: arc(1, 0.5, 3), style: walls }, { t: arc(1, 0.75, 3), style: pads(1) },
  ]);
  for (const [i, sg] of [1, -1].entries()) {
    serpent.shoulder(b, [LEAVE[i], ...rows.filter((s) => s > LEAVE[i] + 0.4 && s <= (sg > 0 ? S_END : 589) - 3)], sg, { cap: 0.55, reach: 5, capStyle: { c: PAL.concrete, mat: MAT.CONCRETE } });
    const e = sg > 0 ? S_END : 566; b.edge(serpent.lips(sg, 36, e), { kind: 'coping', inward: serpent.inwards(sg, 36, e) });
  }
  // twin rails down the straight after the first table, standing clear of the middle line
  for (const [a, c] of [[-3.7, PAL.turquoise], [3.7, PAL.hotPink]]) {
    const at = (s, h) => { const f = serpent.frame(s), p = serpent.floorAt(s, a); return p.map((v, q) => v + f.u[q] * h); }, pts = Array.from({ length: 9 }, (_, i) => at(254 + i * 3, 0.42));
    b.rail(pts, { c, r: 0.045, posts: 0 }); for (let i = 0; i < 9; i += 2) { const p = at(254 + i * 3, 0); b.cyl(p[0], p[1] - 0.02, p[2], 0.045, p[1] + 0.36, 0.045, 5, { c, mat: MAT.METAL, solid: false }, { cap: false }); }
  }
  // the snake's back: diamonds down the middle, bigger towards the bends
  const mark = { mat: MAT.LANE, solid: false, detail: true }, flat = (s) => !TABLES.some((t) => near(s, t.foot - 3, t.end + 2)) && !near(s, SPINE.s0 - 3, SPINE.s1 + 3) && !near(s, 14, 44) && !near(s, 538, 572);
  for (let s = 47, i = 0; s < END - 10; s += 6.5, i++) if (flat(s)) { const w = 0.55 + 0.35 * clamp(Math.abs(serpent.curve(s)) * 28, 0, 1), q = (d, a) => { const f = serpent.frame(s + d), p = serpent.floorAt(s + d, a); return p.map((v, k) => v + f.u[k] * 0.025); }; b.poly([q(-1.5, 0), q(0, w), q(1.5, 0), q(0, -w)].reverse(), { ...mark, c: i & 1 ? PAL.turquoise : PAL.hotPink }); }
  // big chevrons on the way in, so the way down reads from the plaza
  for (const [i, s] of [2.5, 7, 11.5].entries()) { const q = (d, a) => { const p = serpent.floorAt(s + d, a); return [p[0], p[1] + 0.03, p[2]]; }; for (const e of [1, -1]) { const P = [q(0, 4.4 * e), q(1.6, 4.4 * e), q(4.4, 0), q(2.8, 0)]; b.poly(e > 0 ? P.reverse() : P, { ...mark, c: [PAL.mustard, PAL.stuccoCoral, PAL.hotPink][i] }); } }
  for (let s = 52, i = 0; s < END - 20; s += 48, i++) { const { p, yaw } = serpent.side(s, i & 1 ? 1 : -1, 0.9); b.at(...p, yaw, () => post(b, { h: 5.2, pool: 21, arm: 1.3 })); }
  // named gaps over both tables: leave at the lip, land past the deck
  TABLES.forEach((t, i) => { const box = (s0, s1, y0, y1) => { const q = [s0, (s0 + s1) / 2, s1].flatMap((s) => [serpent.lipAt(s, 1), serpent.lipAt(s, -1), serpent.frame(s).p]), m = (k, f) => f(...q.map((p) => p[k])); return [m(0, Math.min), m(1, Math.min) + y0, m(2, Math.min), m(0, Math.max), m(1, Math.max) + y1, m(2, Math.max)]; }; b.gap({ name: ['Shed Skin', 'Big Swallow'][i], pts: 400 + i * 200, a: box(t.lip - 3, t.lip + 5, -1, 6), b: box(t.lip + 12, t.end + 14, -1, 4) }); });
  b.guide(Array.from({ length: 145 }, (_, i) => serpent.point(4 + i * 4, 0)), { r: 9.5, k: 0.6 });
}
