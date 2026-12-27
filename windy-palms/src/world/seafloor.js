// The bottom of the open sea: what stands up off the plain and what cuts down into it. Plain numbers, so the diver, the
// squid, the camera, the drawn floor and the chart all agree about how deep it is anywhere.
import { smoothstep, lerp, clamp01, noise2 } from '../core/math.js';
import { CRATER } from './farsea.js';

/** A coral plateau south-west of the city, with a round hole in the middle of it that goes a long way down. */
export const REEF = { x: -880, z: 760, r: 300, top: -17, hole: { x: -930, z: 790, r: 50, floor: -82 } };
/** A crack in the plain east of the city: the points it runs through, how wide each side of its middle, how deep. */
export const CRACK = { path: [[1340, -440], [1420, -150], [1500, 90], [1410, 360], [1390, 560], [1520, 900]], half: 70, floor: -232 };
/** Three mountains standing on the floor to the south, none of them tall enough to be seen from a boat. */
export const PEAKS = [{ x: -90, z: 1390, r: 250, top: -26 }, { x: 262, z: 1520, r: 170, top: -46 }, { x: -380, z: 1590, r: 150, top: -54 }];
/** A hollow to the north-west where water too salty to mix lies in pools on the bottom. y: the top of each. */
export const BRINE = { x: -1120, z: -1150, r: 240, floor: -106, pools: [[0, 0, 62, -105], [96, 54, 34, -103.5], [-86, -70, 40, -104], [-60, 92, 26, -102], [80, -96, 30, -103]] };
/** Chimneys of hot black water, on the floor of the crack. */
export const VENTS = [[1488, 40], [1472, 140], [1505, 84], [1400, 430], [1392, 505]];
/** A field of smaller ones off Emberhead, shallow enough to stumble into: [x, z, height]. */
export const KETTLE = [[566, 1168, 8], [544, 1196, 6], [592, 1194, 9], [570, 1224, 5], [538, 1158, 5], [602, 1150, 7]];

/** The names to print on a chart and on the screen, and the middle of each place. */
export const PLACES = [
  { id: 'reef', name: 'Candy Reef', sub: 'Coral, fish and a very blue hole', x: REEF.x, z: REEF.z, r: REEF.r },
  { id: 'hole', name: 'The Blue Hole', sub: 'Mind the cloud half way down', x: REEF.hole.x, z: REEF.hole.z, r: REEF.hole.r * 1.6 },
  { id: 'crack', name: 'The Long Crack', sub: 'The deepest water there is', x: 1455, z: 100, r: 0 },
  { id: 'peaks', name: 'The Drowned Sisters', sub: 'Three mountains nobody has climbed, only swum', x: -90, z: 1420, r: 330 },
  { id: 'pools', name: 'The Mirror Pools', sub: 'Lakes at the bottom of the sea', x: BRINE.x, z: BRINE.z, r: BRINE.r },
  { id: 'kettle', name: 'The Kettle', sub: 'Boiling vents. Do not hover over a chimney', x: 570, z: 1185, r: 70 },
  { id: 'crater', name: 'The Great Crater', sub: 'A thousand metres, straight down', x: CRATER.x, z: CRATER.z, r: CRATER.rim },
];

/** Places to go over the side: where on the chart, and how far under the diver starts. */
export const DIVES = [
  { id: 'reef', name: 'Candy Reef', desc: 'Coral gardens, turtles, mantas and seahorses.', x: -840, z: 700, y: -12 },
  { id: 'hole', name: 'The Blue Hole', desc: 'Straight down, through a yellow cloud.', x: -930, z: 790, y: -24 },
  { id: 'crack', name: 'The Long Crack', desc: 'Black chimneys, violet water and Old Ribbon.', x: 1484, z: 100, y: -138, yaw: -0.32 },
  { id: 'peaks', name: 'The Drowned Sisters', desc: 'Ruins on top, sharks and whales around.', x: -90, z: 1450, y: -18 },
  { id: 'pools', name: 'The Mirror Pools', desc: 'Lakes of brine, and a garden that swims.', x: -1100, z: -1150, y: -74 },
  { id: 'bloom', name: 'Jellyfish Bloom', desc: 'Hundreds of moons off the west dock.', x: -640, z: 330, y: -12 },
  { id: 'crater', name: 'The Great Crater', desc: 'Twenty miles out. A thousand metres deep.', x: CRATER.x + 40, z: CRATER.z + 70, y: -40 },
];

/** Metres from (x, z) to the middle line of the crack, and how far along it that is, 0 to 1. */
export function crackAt(x, z) {
  let best = 1e9, at = 0; const P = CRACK.path;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; at = (i + t) / (P.length - 1); }
  }
  return { d: best, at };
}
/** Half the width of the crack where it is `at` of the way along: pinched at both ends. */
export function crackHalf(at) { return CRACK.half * smoothstep(0, 0.16, at) * smoothstep(0, 0.16, 1 - at) * (0.85 + 0.3 * noise2(at * 23, 4.5)); }

/** Metres from the middle of the reef or a mountain to its edge, which wanders. */
const wander = (x, z, o, R, k) => Math.hypot(x - o.x, z - o.z) / (R * (1 + k * Math.sin(3 * Math.atan2(z - o.z, x - o.x) + o.x) + k * 0.6 * Math.sin(7 * Math.atan2(z - o.z, x - o.x) + o.z)));

/** The bed at (x, z), given what it would be on the bare plain. Only ever called well away from any shore. */
export function seafloor(x, z, plain) {
  let y = plain;
  // the reef: a steep wall up to a lumpy table, and the hole in it
  if (Math.abs(x - REEF.x) < REEF.r * 1.3 && Math.abs(z - REEF.z) < REEF.r * 1.3) {
    const d = wander(x, z, REEF, REEF.r, 0.09);
    if (d < 1.12) {
      const bumps = (noise2(x / 17, z / 17) - 0.5) * 9 + (noise2(x / 6 + 4, z / 6) - 0.5) * 2.6;
      y = lerp(y, REEF.top + bumps, 1 - smoothstep(0.72, 1.12, d));
      const H = REEF.hole, q = Math.hypot(x - H.x, z - H.z) / H.r; if (q < 1.25) y = lerp(H.floor + (noise2(x / 9, z / 9) - 0.5) * 3, y, smoothstep(0.82, 1.18, q));
    }
  }
  // the mountains: ridged cones
  for (const m of PEAKS) {
    if (Math.abs(x - m.x) > m.r * 1.3 || Math.abs(z - m.z) > m.r * 1.3) continue;
    const d = wander(x, z, m, m.r, 0.14); if (d >= 1) continue;
    const k = Math.pow(1 - d, 1.35), rough = (noise2(x / 23 + 9, z / 23) - 0.5) * 13 * clamp01(d * 3) * clamp01((1 - d) * 3);
    y = Math.max(y, plain + (m.top - plain) * k + rough);
  }
  // the crack: sheer sides, jagged at the lip
  if (x > 1220 && x < 1640 && z > -520 && z < 980) {
    const c = crackAt(x, z), half = crackHalf(c.at), d = c.d + (noise2(x / 11, z / 11) - 0.5) * 16;
    if (d < half) y = lerp(y, CRACK.floor + (noise2(x / 27, z / 27) - 0.5) * 14, 1 - smoothstep(0.3, 1, d / half));
  }
  // the pools: a shallow bowl with a rim round each one
  if (Math.abs(x - BRINE.x) < BRINE.r && Math.abs(z - BRINE.z) < BRINE.r) {
    const d = Math.hypot(x - BRINE.x, z - BRINE.z) / BRINE.r;
    if (d < 1) {
      y = lerp(y, BRINE.floor + 4 + (noise2(x / 14, z / 14) - 0.5) * 2, 1 - smoothstep(0.7, 1, d));
      for (const [px, pz, r, top] of BRINE.pools) { const q = Math.hypot(x - BRINE.x - px, z - BRINE.z - pz) / r; if (q < 1.4) y = q < 1 ? top - 3.5 * (1 - q * q) - 0.6 : lerp(top + 1.4, y, smoothstep(1, 1.4, q)); }
    }
  }
  return y;
}

/** Which named stretch of water (x, z) is in, or null out on the open plain. */
export function placeAt(x, z) {
  if (Math.hypot(x - CRATER.x, z - CRATER.z) < CRATER.rim) return PLACES[6];
  const H = REEF.hole; if (Math.hypot(x - H.x, z - H.z) < H.r * 1.3) return PLACES[1];
  if (Math.hypot(x - REEF.x, z - REEF.z) < REEF.r) return PLACES[0];
  const c = crackAt(x, z); if (c.d < CRACK.half * 1.5) return PLACES[2];
  if (PEAKS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r * 0.9)) return PLACES[3];
  if (Math.hypot(x - BRINE.x, z - BRINE.z) < BRINE.r) return PLACES[4];
  if (Math.hypot(x - PLACES[5].x, z - PLACES[5].z) < PLACES[5].r) return PLACES[5];
  return null;
}

/**
 * Where the water lies in layers: at height y the colour and thickness change. out gets the colour the water turns
 * (r, g, b), how much of the way it has turned (k) and how much thicker it is to see through (murk).
 */
export const LAYERS = [
  { id: 'cloud', place: 'hole', x: REEF.hole.x, z: REEF.hole.z, r: 66, y: -46, name: 'The yellow cloud', color: [0.085, 0.105, 0.02], murk: 3.2, sheet: 0xc9d86a },
  { id: 'brine', place: 'pools', x: BRINE.x, z: BRINE.z, r: 250, y: -80, name: 'The salt line', color: [0.012, 0.075, 0.052], murk: 1.7, sheet: 0x6fe0b8 },
  { id: 'cold', place: 'peaks', x: -90, z: 1450, r: 420, y: -52, name: 'The cold layer', color: [0.004, 0.014, 0.075], murk: 1.35, sheet: 0x6a86ff },
  { id: 'violet', place: 'crack', x: 1440, z: 220, r: 0, y: -112, name: 'The violet deep', color: [0.028, 0.003, 0.05], murk: 1.25, sheet: 0xc07aff },
];
/** The five waters of the Great Crater, one on top of another, from the roof down. */
export const DEEPS = [
  { id: 'green', name: 'The green roof', y: -130, color: [0.012, 0.072, 0.036], murk: 1.15, sheet: 0x58e08a },
  { id: 'blue', name: 'The blue hour', y: -310, color: [0.004, 0.012, 0.085], murk: 1, sheet: 0x5a7cff },
  { id: 'red', name: 'The red dusk', y: -500, color: [0.066, 0.006, 0.018], murk: 1.15, sheet: 0xff5a6a },
  { id: 'milk', name: 'The milk layer', y: -700, color: [0.075, 0.082, 0.095], murk: 1.3, sheet: 0xdfe8ff },
  { id: 'lantern', name: 'The lantern floor', y: -880, color: [0.002, 0.03, 0.038], murk: 0.7, sheet: 0x3ef0d0 },
];
/** Inside the crater each water takes over from the one above, over a few metres. */
function deeps(x, y, z, out) {
  const near = 1 - smoothstep(CRATER.rim, CRATER.outer, Math.hypot(x - CRATER.x, z - CRATER.z));
  for (const L of DEEPS) {
    const t = smoothstep(L.y + 9, L.y - 9, y); if (t <= 0) break;
    if (!out.layer) { out.r = L.color[0]; out.g = L.color[1]; out.b = L.color[2]; out.k = t * near; out.murk = 1 + (L.murk - 1) * t; }
    else { out.r = lerp(out.r, L.color[0], t); out.g = lerp(out.g, L.color[1], t); out.b = lerp(out.b, L.color[2], t); out.murk = lerp(out.murk, L.murk, t); }
    if (t > 0.5 || !out.layer) out.layer = L;
  }
  return out;
}
export function strata(x, y, z, out) {
  out.r = out.g = out.b = out.k = 0; out.murk = 1; out.layer = null;
  if (Math.abs(x - CRATER.x) < CRATER.outer && Math.abs(z - CRATER.z) < CRATER.outer) return deeps(x, y, z, out);
  for (const L of LAYERS) {
    let near; if (L.id === 'violet') near = 1 - smoothstep(CRACK.half * 1.1, CRACK.half * 2, crackAt(x, z).d); else near = 1 - smoothstep(L.r * 0.9, L.r * 1.25, Math.hypot(x - L.x, z - L.z));
    const under = smoothstep(L.y + 2.5, L.y - 2.5, y), k = near * under; if (k <= out.k) continue;
    out.k = k; out.r = L.color[0]; out.g = L.color[1]; out.b = L.color[2]; out.murk = 1 + (L.murk - 1) * k; out.layer = L;
  }
  return out;
}
