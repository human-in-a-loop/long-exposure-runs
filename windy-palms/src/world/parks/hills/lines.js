// Centre lines and side profiles of everything that runs down the hills. The terrain is cut to fit these, so it reads them too.
import { track, spline } from '../../kit.js';
import { RIBBONS, GRAVITY_TOP } from '../../layout.js';
import { DEG, smoothstep, lerp } from '../../../core/math.js';

/**
 * Gravity Ave, from the top. Each crest rolls over on a wide arc (R) to `tilt` degrees before the pitch falls away at `pitch`,
 * which keeps a flat-out rider's flight short enough to come down on the same block; `foot` is the radius at the bottom.
 */
const CRESTS = [
  { z: -412, tilt: 12, R: 20, pitch: 31, foot: 13, y: 64 }, { gap: 2, tilt: 16, R: 34, pitch: 33, foot: 13, y: 41 },
  { gap: 2, tilt: 16, R: 46, pitch: 33, foot: 15, y: 16 }, { gap: 2, tilt: 19.5, R: 64, pitch: 30, foot: 18, y: 0 },
];
export const GRAVITY = (() => {
  const pen = track(-431, GRAVITY_TOP.y, 0), blocks = [];
  for (const c of CRESTS) {
    c.z ??= pen.z + c.gap;
    pen.lineToZ(c.z).arc(-c.tilt, c.R); const lip = pen.z; pen.arc(-c.pitch, 6);
    pen.lineToY(c.y + c.foot * (1 - Math.cos(c.pitch * DEG))); const foot = pen.z; pen.arc(0, c.foot);
    blocks.push({ crest: c.z, lip, foot, flat: pen.z, y: c.y, pitch: c.pitch });
  }
  pen.lineToZ(-207); const same = (p, q) => Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) < 1e-6, pts = pen.pts.filter((p, i, a) => i === 0 || i === a.length - 1 || !(same(p, a[i - 1]) && same(p, a[i + 1])));   // long straights need no points in between
  const y = (z) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < z) i++; const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0] || 1)))); };
  // crash-mat crossings: from just above the foot of each pitch to the brow of the next
  const mats = blocks.map((b, i) => [b.foot - 8, i < 3 ? blocks[i + 1].lip - 2 : -207]);
  return { x: GRAVITY_TOP.x, pts, blocks, mats, y, isMat: (z) => mats.some(([a, b]) => z > a && z < b) };
})();

/** Path from the Dome to the head of Gravity Ave: leaves the plaza level, then drops. */
export const CONNECTOR = spline([[-25.2, 104, -461.8], [-19, 103.9, -459.2], [-8, 102.4, -454.6], [6, 98.4, -448], [19, 92.2, -439], [26, 88, -433.8], [33.1, 86, -428.8]], 2);
/** Skyline Drive: the layout's route with its two sharpest bends opened out for speed, level where it leaves the plaza. */
export const SKYLINE = (() => {
  const P = RIBBONS.skyline.pts, head = P.slice(0, 1 + P.findIndex((p) => p[1] < 53)).filter((_, i) => i % 8 === 0).map((p, i) => [p[0], i < 3 ? lerp(104, p[1], smoothstep(0, 3, i)) : p[1], p[2]]);
  return spline([...head, [230, 50.4, -385.5], [210, 48.2, -379], [192, 45.6, -369.5], [177, 42.8, -359], [168, 40.2, -343.5], [172, 37.2, -327], [186, 34, -317.5], [206, 31, -314.5], [236, 27.2, -314.5], [264, 23.6, -312], [287, 19.9, -303.5], [305, 16.4, -290], [313.5, 13, -272], [312, 9.6, -254], [301, 5.7, -240.8], [289.8, 2.9, -230], [284.3, 1.25, -223], [281.1, 0.3, -215.3], [280, 0, -207]], 2);
})();

/** The runaway-truck lane: up a gravel ramp off the tight bend of Skyline Drive, over the top and down a dirt chute to Halsted. */
export const TRUCK = { up: spline([[156.9, 44.05, -347.2], [152, 45.5, -343], [146.5, 47.1, -338.5], [141.5, 48.4, -334.3]], 2), down: spline([[140.5, 46.6, -333.4], [132, 42, -326], [122.5, 33, -313], [118.5, 23.5, -290], [120, 15, -264], [119.8, 7, -242], [120, 1.9, -224], [120, 0.15, -212], [120, 0, -207]], 4.2) };

/** Scruffy skate trail along the feet of the letters, rolling west to the head of Gravity Ave. */
export const TRAIL = (() => { const pts = spline([[168, 98, -419], [150, 97.6, -418], [130, 97, -418], [110, 96, -418], [90, 94.2, -418], [76, 91.8, -418], [68, 89, -416.5], [63.5, 86.8, -414.6], [60.5, 86, -414]], 2.2); return { pts, y: (x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] <= x) return pts[i][1]; return pts.at(-1)[1]; } }; })();

/** Everything the terrain has to stay under: [x, y, z, half width]. */
export const CUTS = [
  ...RIBBONS.serpent.pts.filter((_, i) => i % 2 === 0).map((p) => [...p, 9]), ...SKYLINE.filter((_, i) => i % 2 === 0).map((p) => [...p, 6.5]),
  ...CONNECTOR.filter((_, i) => i % 2 === 0).map((p) => [...p, 4]), ...TRUCK.up.map((p) => [...p, 3]), ...TRUCK.down.map((p) => [...p, 3]),
  ...TRAIL.pts.map((p) => [p[0], p[1], p[2] - 2, 5]),
  ...Array.from({ length: 52 }, (_, i) => { const z = -411 + i * 4; return [40, GRAVITY.y(z), z, 14.5]; }),
];
