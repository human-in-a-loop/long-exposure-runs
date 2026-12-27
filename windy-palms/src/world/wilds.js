// The wild country: what was added when Frostpeak and Red Kite Mesa moved off and grew, and all of Tumblewater. Heights
// here are from an island's own middle; world/isles.js lays them into the ground and builds on top.
import { fbm2, clamp01, smoothstep, lerp } from '../core/math.js';

const cone = (x, z, px, pz, R, high, power) => -3.2 + high * Math.pow(clamp01(1 - Math.hypot(x - px, z - pz) / R), power);
/** Metres from a point to a run of straight pieces. */
function along(line, x, z) {
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

// ------------------------------------------------------------------------------------------------ Frostpeak

/** The Shattered Range: [x, z, how wide, how high]. */
export const PEAKS = [[-285, -110, 140, 104], [-225, -250, 95, 70], [262, 160, 125, 82], [305, 30, 95, 58], [185, -285, 140, 92], [-180, 290, 90, 46]];
export const CREVASSES = [[[110, -205], [205, -122]], [[175, -215], [280, -130]], [[-140, 60], [-215, 130], [-290, 140]]];
export const LAKE = { x: -200, z: 215, r: 62, y: 1.6 };
export function frostWilds(x, z, h) {
  for (const [px, pz, R, high] of PEAKS) if (Math.abs(x - px) < R && Math.abs(z - pz) < R) h = Math.max(h, cone(x, z, px, pz, R, high, 1.25) + (fbm2(x / 30 + 7, z / 30, 3) - 0.5) * 18 * clamp01(1 - Math.hypot(x - px, z - pz) / R));
  for (const line of CREVASSES) { const d = along(line, x, z); if (d < 17) h -= 15 * (1 - smoothstep(5, 17, d)); }
  return h;
}

// ------------------------------------------------------------------------------------------------ Red Kite Mesa

/** Table mountains out on the plain: [x, z, radius, height]. */
export const TABLES = [[-262, -150, 72, 36], [-160, -300, 58, 24], [222, -225, 82, 46], [318, 66, 52, 30], [118, 306, 70, 34], [-288, 72, 46, 52], [52, -322, 34, 62]];
export const CANYONS = [[[-360, -20], [-222, 40], [-236, 180], [-128, 300], [-135, 395]], [[180, -360], [78, -262], [62, -180], [-20, -150]], [[380, 130], [230, 160], [205, 232], [238, 352]]];
/** Where the wild herds run: [x, z, radius]. */
export const RANGES = [[-72, -232, 62], [190, 130, 55], [-170, 130, 40], [120, -90, 40]];
export function mesaWilds(x, z, h) {
  const d0 = Math.hypot(x, z); if (d0 < 150) return h;
  const out = smoothstep(150, 200, d0); h += (fbm2(x / 45 + 3, z / 45, 3) - 0.5) * 9 * out;
  for (const [px, pz, R, high] of TABLES) { const d = Math.hypot(x - px, z - pz) + (fbm2(x / 22, z / 22, 2) - 0.5) * 16; if (d < R + 12) h = Math.max(h, 3.4 + high * (1 - smoothstep(R - 10, R + 12, d))); }
  for (const line of CANYONS) { const d = along(line, x, z); if (d < 27) h = lerp(h, -1.5, (1 - smoothstep(9, 27, d)) * out); }
  return h;
}

// ------------------------------------------------------------------------------------------------ Tumblewater

/** The mountain the river comes off, and its two shoulders. */
export const HUMPS = [[10, -130, 300, 90, 1.3], [-175, -40, 170, 74, 1.2], [196, 50, 165, 60, 1.2], [160, -190, 130, 66, 1.3]];
export function fallsLand(x, z) {
  let h = -0.5 + (fbm2(x / 60, z / 60, 3) - 0.5) * 6;
  for (const [px, pz, R, high, power] of HUMPS) if (Math.abs(x - px) < R && Math.abs(z - pz) < R) h = Math.max(h, cone(x, z, px, pz, R, high, power));
  return h + (fbm2(x / 26 + 11, z / 26, 4) - 0.5) * 9 * clamp01(h / 12);
}
