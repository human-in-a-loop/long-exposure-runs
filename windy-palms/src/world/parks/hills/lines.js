// Centre lines and side profiles of everything that runs down the hills. The terrain is cut to fit these, so it reads them too.
import { track, spline } from '../../kit.js';
import { RIBBONS, GRAVITY_TOP, DOME } from '../../layout.js';
import { DEG, smoothstep, lerp } from '../../../core/math.js';

/**
 * Gravity Ave, from the top. Each crest rolls over on a wide arc (R) to `tilt` degrees before the pitch falls away at `pitch`,
 * which keeps a flat-out rider's flight short enough to come down on the same block; `foot` is the radius at the bottom.
 */
const CRESTS = [
  { z: -412, tilt: 12, R: 20, pitch: 31, foot: 13, y: 64 }, { gap: 2, tilt: 16, R: 34, pitch: 33, foot: 13, y: 41, lean: 4 },
  { gap: 2, tilt: 16, R: 46, pitch: 33, foot: 15, y: 16, lean: 4 }, { gap: 2, tilt: 19.5, R: 64, pitch: 30, foot: 18, y: 0 },
];
export const GRAVITY = (() => {
  const pen = track(-431, GRAVITY_TOP.y, 0), blocks = [];
  for (const c of CRESTS) {
    c.z ??= pen.z + c.gap;
    pen.lineToZ(c.z).arc(-c.tilt, c.R); const lip = pen.z; pen.arc(-c.pitch, 6);
    pen.lineToY(c.y + c.foot * (1 - Math.cos(c.pitch * DEG))); const foot = pen.z; pen.arc(-(c.lean || 0), c.foot);
    blocks.push({ crest: c.z, lip, foot, flat: pen.z, y: c.y, pitch: c.pitch });
  }
  pen.lineToZ(-207); const same = (p, q) => Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) < 1e-6, pts = pen.pts.filter((p, i, a) => i === 0 || i === a.length - 1 || !(same(p, a[i - 1]) && same(p, a[i + 1])));   // long straights need no points in between
  const y = (z) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < z) i++; const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0] || 1)))); };
  // crash-mat crossings: from just above the foot of each pitch to the brow of the next
  const mats = blocks.map((b, i) => [b.foot - 8, i < 3 ? blocks[i + 1].lip - 2 : -207]);
  return { x: GRAVITY_TOP.x, pts, blocks, mats, y, isMat: (z) => mats.some(([a, b]) => z > a && z < b) };
})();

/** Heights along a route from its grades: keys are [metres along, fall per metre], straight lines in between. */
const fall = (y0, K) => (at) => { let h = y0; for (let j = 1; j < K.length && at > K[j - 1][0]; j++) { const [a, p] = K[j - 1], [b, q] = K[j], x = Math.min(at, b) - a; h -= x * (p + (q - p) * x / (b - a) / 2); } return h; };
/** The same with one grade left open: keys(even) comes back as heights that reach y1 at `end`. */
const level = (y0, y1, end, keys) => { const h0 = fall(y0, keys(0))(end), h1 = fall(y0, keys(1))(end); return fall(y0, keys((h0 - y1) / (h0 - h1))); };
const metres = (P) => { const u = [0]; for (let i = 1; i < P.length; i++) u.push(u[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return u; };

/**
 * The Serpent: the layout's route with its own heights, starting four metres earlier at the edge of the Dome plaza. A drop-in right at the
 * edge, so that the very first push already pays; then gentler, so that the run ahead rises into view under the city; then one even grade
 * that eases out into the plaza at the bottom.
 */
export const SERPENT = (() => {
  const P = [[-60, 0, -452], [-60, 0, -450], ...RIBBONS.serpent.pts, [-80, 0, -205], [-80, 0, -203]], u = metres(P), end = u.at(-3);
  const y = level(DOME.y, 0, end, (even) => [[0.6, 0], [2.4, 0.46], [11, 0.46], [18, 0.24], [54, 0.24], [74, even], [end - 48, even], [end, 0]]); return P.map((p, i) => [p[0], y(u[i]), p[2]]);
})();

/** Path from the Dome to the head of Gravity Ave: leaves the plaza level, then drops. */
export const CONNECTOR = spline([[-25.2, 104, -461.8], [-19, 103.9, -459.2], [-8, 102.4, -454.6], [6, 98.4, -448], [19, 92.2, -439], [26, 88, -433.8], [33.1, 86, -428.8]], 2);
/**
 * Skyline Drive: the layout's route with its two sharpest bends opened out for speed, and its own heights down to the first of them: level where
 * it leaves the plaza, a drop-in where you start (four seconds to 14 m/s), then an even grade that keeps the speed up between the humps.
 */
export const SKYLINE = (() => {
  const P = RIBBONS.skyline.pts, head = P.slice(0, 1 + P.findIndex((p) => p[1] < 53)).filter((_, i) => i % 8 === 0);
  const line = spline([...head, [230, 50.4, -385.5], [210, 48.2, -379], [192, 45.6, -369.5], [177, 42.8, -359], [168, 40.2, -343.5], [172, 37.2, -327], [186, 34, -317.5], [206, 31, -314.5], [236, 27.2, -314.5], [264, 23.6, -312], [287, 19.9, -303.5], [305, 16.4, -290], [313.5, 13, -272], [312, 9.6, -254], [301, 5.7, -240.8], [289.8, 2.9, -230], [284.3, 1.25, -223], [281.1, 0.3, -215.3], [280, 0, -207]], 2);
  const u = metres(line), j = u.findIndex((v) => v >= 400), g = (line[j - 2][1] - line[j + 2][1]) / (u[j + 2] - u[j - 2]), y = level(DOME.y, line[j][1], u[j], (even) => [[24, 0], [30, 0.3], [47, 0.3], [64, even], [u[j] - 50, even], [u[j], g]]);
  return line.map((p, i) => (i < j ? [p[0], y(u[i]), p[2]] : p));
})();

/** The runaway-truck lane: up a gravel ramp off the tight bend of Skyline Drive, over the top and down a dirt chute to Halsted. */
export const TRUCK = { up: spline([[156.9, 44.05, -347.2], [152, 45.5, -343], [146.5, 47.1, -338.5], [141.5, 48.4, -334.3]], 2), down: spline([[140.5, 46.6, -333.4], [132, 42, -326], [122.5, 33, -313], [118.5, 23.5, -290], [120, 15, -264], [119.8, 7, -242], [120, 1.9, -224], [120, 0.15, -212], [120, 0, -207]], 4.2) };

/** Extra width of the chute towards its outside, u metres down: the flights off the ramp come down there, and fast riders fly straight on. */
TRUCK.wide = (u) => 11 * smoothstep(3, 17, u) * (1 - smoothstep(48, 92, u));

/** Scruffy skate trail along the feet of the letters, rolling west to the head of Gravity Ave. */
export const TRAIL = (() => { const pts = spline([[168, 98, -419], [150, 97.6, -418], [130, 97, -418], [110, 96, -418], [90, 94.2, -418], [76, 91.8, -418], [68, 89, -417], [63.5, 86.8, -415.5], [60.5, 86, -415]], 2.2); return { pts, y: (x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] <= x) return pts[i][1]; return pts.at(-1)[1]; } }; })();

/** Everything the terrain has to stay under: [x, y, z, half width]. */
export const CUTS = [
  ...SERPENT.filter((_, i) => i % 2 === 0).map((p) => [...p, 9]), ...SKYLINE.filter((_, i) => i % 2 === 0).map((p) => [...p, 6.5]),
  ...CONNECTOR.filter((_, i) => i % 2 === 0).map((p) => [...p, 4]), ...TRUCK.up.map((p) => [...p, 3]), ...TRUCK.down.map((p) => [...p, p[2] > -222 ? 7 : 3]),
  ...TRUCK.down.flatMap((p, i, P) => { const w = TRUCK.wide(i * 4.2), a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]); return w > 1 ? [[p[0] - (b[2] - a[2]) / l * (3 + w * 0.6), p[1], p[2] + (b[0] - a[0]) / l * (3 + w * 0.6), 2 + w * 0.5]] : []; }),
  ...TRAIL.pts.map((p) => [p[0], p[1], p[2] - 2, 5]),
  ...Array.from({ length: 52 }, (_, i) => { const z = -411 + i * 4; return [40, GRAVITY.y(z), z, 14.5]; }),
];
