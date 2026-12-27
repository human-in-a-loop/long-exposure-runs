// The islands round about: a snow mountain, a giant forest, a volcano, red-rock country, a sleeping turtle, a key of
// crystals and a boneyard. Each is a heightfield on a wheel of spokes, with whatever makes it itself built on top: real
// ground, so all of it can be skated and walked.
import { MAT, SURF, PAL } from './materials.js';
import { ISLES, isleRadius, shelf, jetty, along } from './isle.js';
import { mixCol, shade, spline, frames, track, circle } from './kit.js';
import { blob, flag, palm } from './props.js';
import { DENS } from '../core/snakes.js';
import { pine, rock } from './parks/hills/bits.js';
import { frostWilds, mesaWilds, fallsLand, PEAKS, TABLES, RANGES, LAKE } from './wilds.js';
import { northTown, northLand } from './north.js';
import { spudFarm, FARM_Y, FIELDS } from './spud.js';
import { carve, streamAt, STREAM, DROPS_AT, FALLS } from './stream.js';
import { fbm2, noise2, clamp, clamp01, lerp, smoothstep, rng, TAU } from '../core/math.js';

const byId = Object.fromEntries(ISLES.map((I) => [I.id, I]));

// ------------------------------------------------------------------------------------------------ how high the land is

const cone = (d, R, high, power) => high * Math.pow(clamp01(1 - d / R), power);
const PEAK = [0, -40], CRATER = 38, RIM_Y = -3.2 + cone(CRATER, 204, 105, 1.35), BOWL = 17;
/** The turtle's shell (half width, half length, how high), and the bowl in the middle of the crystal key. */
const SHELL = { x: 64, z: 76, h: 21 }, GEODE = 24, GEODE_RIM = 3.8;
const shellAt = (x, z) => Math.hypot(x / SHELL.x, z / SHELL.z), domeY = (q) => -3.2 + (q < 1 ? SHELL.h * Math.pow(1 - q * q, 0.75) : 0);
const BUTTES = [{ x: 40, z: -50, r: 34, h: 42 }, { x: -60, z: -100, r: 22, h: 28 }, { x: 122, z: 42, r: 18, h: 34 }, { x: -20, z: 128, r: 13, h: 22 }, { x: 92, z: -122, r: 11, h: 46 }];

const HEIGHT = {
  frost(x, z) {
    const d = Math.hypot(x - PEAK[0], z - PEAK[1]);
    let h = Math.min(150, -3.2 + cone(d, 230, 200, 1.6));
    h = Math.max(h, -3.2 + cone(Math.hypot(x + 118, z + 62), 112, 92, 1.3));
    return frostWilds(x, z, h + (fbm2(x / 55, z / 55, 4) - 0.5) * 24 * clamp01((d - 38) / 40) * clamp01(h / 30));
  },
  moss(x, z, d) {
    const knoll = Math.max(0, 1 - ((x - 80) ** 2 + (z + 70) ** 2) / 95 ** 2);
    return -3.2 + 8.5 * clamp01((byId.moss.r - d) / 180) + 26 * knoll * knoll + (fbm2(x / 45, z / 45, 3) - 0.5) * 4.6;
  },
  ember(x, z, d) {
    if (d < CRATER) return RIM_Y - BOWL * (1 - (d / CRATER) ** 2);
    return -3.2 + cone(d, 204, 105, 1.35) + (fbm2(x / 30, z / 30, 4) - 0.5) * 10 * smoothstep(CRATER + 6, CRATER + 30, d);
  },
  mesa(x, z) { return mesaWilds(x, z, 3.4 + (fbm2(x / 60, z / 60, 3) - 0.5) * 4); },
  falls: fallsLand,
  north: (x, z) => northLand(x, z, fbm2(x / 50, z / 50, 3) - 0.5),
  spud: (x, z) => FARM_Y + (fbm2(x / 40, z / 40, 3) - 0.5) * 2.2,
  shell(x, z) { return domeY(shellAt(x, z)) + (fbm2(x / 17, z / 17, 2) - 0.5) * 0.6 * smoothstep(0.9, 1.2, shellAt(x, z)); },
  glim(x, z, d) {
    if (d < GEODE) return GEODE_RIM - 8.4 * (1 - (d / GEODE) ** 2);
    return -3.2 + 7 * clamp01((96 - d) / 46) + (fbm2(x / 20, z / 20, 3) - 0.5) * 2.4 * smoothstep(GEODE + 6, GEODE + 24, d);
  },
  bones(x, z) { return -1.6 + (fbm2(x / 26, z / 26, 3) - 0.5) * 3; },
};

/** Places levelled for somebody to live on: x, z from the island's middle, radius, height. */
const FLATS = {
  frost: [{ x: 92, z: 112, r: 32, y: 12 }, { ...LAKE }],
  falls: [{ x: -22, z: -78, r: 13, y: 63.15 }],
  moss: [{ x: -20, z: 15, r: 46, y: 5 }],
  ember: [{ x: 122, z: 62, r: 30, y: 15 }],
  mesa: [{ x: -84, z: 56, r: 36, y: 4 }],
  north: [{ x: 0, z: 90, r: 182, y: 3 }, { x: 0, z: -48, r: 60, y: 2.7 }, { x: -110, z: -48, r: 50, y: 2.7 }, { x: 110, z: -48, r: 50, y: 2.7 }],
  spud: [{ x: 0, z: 0, r: 236, y: FARM_Y }],
  shell: [], glim: [], bones: [{ x: -4, z: 26, r: 60, y: -1.6 }],
};

/** The long steep runs: along one line from (x, z), a side profile of [s, y] and how wide. */
function profile(s0, y0, down, to, R, flat, lip) {
  const t = track(s0 - 6, y0, 0).line(6).line(flat).arc(-down, R[0]).lineToY(to + R[1] * (1 - Math.cos(down * Math.PI / 180))).arc(0, R[1]);
  if (lip) t.line(Math.max(1, lip.at - t.z)).arc(lip.angle, lip.R); else t.line(4);
  return t.pts;
}
const coastAt = (I, a, x = 0, z = 0) => { let s = 0; while (s < I.r * 1.4 && Math.hypot(x + Math.cos(a) * s, z + Math.sin(a) * s) < isleRadius(I, Math.atan2(z + Math.sin(a) * s, x + Math.cos(a) * s))) s += 1; return s; };
const EMBER_WAY = -2.17, MESA_WAY = 2.505;
const RUNS = {
  // a long straight fall off Watch Hill, west, onto the street that runs through town
  north: () => ({ x: 262, z: 40, a: Math.PI, half: 5.5, sink: 0.9, berm: 1.4, pts: profile(12, HEIGHT.north(250, 40), 36, 3.1, [14, 70], 3, null) }),
  frost: (I) => ({ x: PEAK[0], z: PEAK[1], a: Math.PI / 2, half: 9, sink: 1.5, berm: 2.1, pts: profile(28, 150, 40, -2.5, [30, 110], 6, { at: coastAt(I, Math.PI / 2, PEAK[0], PEAK[1]) - 13, angle: 26, R: 11 }) }),
  ember: (I) => ({ x: 0, z: 0, a: EMBER_WAY, half: 8, sink: 1.4, berm: 1.9, pts: profile(CRATER, RIM_Y, 36, -2.9, [16, 115], 2, { at: coastAt(I, EMBER_WAY) - 16, angle: 24, R: 12 }) }),
  mesa: () => ({ x: BUTTES[0].x, z: BUTTES[0].z, a: MESA_WAY, half: 5.5, sink: 0.6, berm: 1.3, pts: profile(BUTTES[0].r - 0.3, HEIGHT.mesa(BUTTES[0].x, BUTTES[0].z) + BUTTES[0].h + 0.05, 46, 4.05, [14, 18], 0.6, null), perched: true }),
};
const runCache = new Map();
function runOf(I) {
  if (!runCache.has(I.id)) { const R = RUNS[I.id]?.(I) || null; if (R) { R.from = R.pts[0][0]; R.to = R.pts[R.pts.length - 1][0]; R.y = (s) => { const P = R.pts; if (s <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (s <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (s - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1)); return P[P.length - 1][1]; }; } runCache.set(I.id, R); }
  return runCache.get(I.id);
}

/** A place to stand at the head of a run, looking down it: [point, yaw in degrees]. */
function head(I, R, s = R.from + 2.5) { const c = Math.cos(R.a), n = Math.sin(R.a); return [[I.x + R.x + c * s, R.y(s) + 0.1, I.z + R.z + n * s], Math.atan2(c, n) * 180 / Math.PI]; }

/** The halfpipe that snakes down through red-rock country from the bottom of the ramp. */
const SLOT = (() => { const a = MESA_WAY, s = 93, x = BUTTES[0].x + Math.cos(a) * s, z = BUTTES[0].z + Math.sin(a) * s; return spline([[x, 4.05, z], [x + Math.cos(a) * 15, 4.05, z + Math.sin(a) * 15], [-50, 4.05, 33], [-32, 4.05, 58], [0, 4.05, 74], [30, 4.05, 94], [30, 4.05, 124], [4, 4.05, 152], [-22, 4.05, 186]], 2.5); })();
const slotDist = (x, z) => { let m = 1e9; for (let i = 0; i < SLOT.length; i += 2) m = Math.min(m, (SLOT[i][0] - x) ** 2 + (SLOT[i][2] - z) ** 2); return Math.sqrt(m); };

/** Height of the ground at (x, z) from the middle of island I. */
export function ground(I, x, z) {
  const d = Math.hypot(x, z), b = d - isleRadius(I, Math.atan2(z, x));
  if (b >= 0) return shelf(b);
  let h = HEIGHT[I.id](x, z, d);
  for (const f of FLATS[I.id]) h = lerp(h, f.y, 1 - smoothstep(f.r, f.r + 18, Math.hypot(x - f.x, z - f.z)));
  const inland = -b;
  const [near, far] = I.blend || [22, 68];
  let y = lerp(-6.3 + 3.1 * clamp01(inland / 26), h, smoothstep(near, far, inland));
  const R = runOf(I);
  if (R && !R.perched) {
    const c = Math.cos(R.a), n = Math.sin(R.a), s = (x - R.x) * c + (z - R.z) * n, side = Math.abs(-(x - R.x) * n + (z - R.z) * c);
    if (s > R.from - 5 && s < R.to - 6) y = lerp(y, R.y(s) - R.sink, 1 - smoothstep(R.half + 9, R.half + 28, side));
  }
  if (I.id === 'mesa' && x > -90 && x < 60 && z > -10 && z < 210) y = lerp(y, 3.55, 1 - smoothstep(12, 24, slotDist(x, z)));
  return I.id === 'falls' ? carve(I.x + x, I.z + z, y) : y;      // the river has the last word
}
/** The same at a point of the world. */
export const groundOn = (id, x, z) => ground(byId[id], x - byId[id].x, z - byId[id].z);

/** Where the life of each island is (world x, z) and what else it needs to know. */
export const SITES = (() => {
  const w = (id, x, z) => [byId[id].x + x, byId[id].z + z];
  return {
    frost: { folk: [[...w('frost', 92, 112), 26], [...w('frost', 4, -56), 10]], goat: [[...w('frost', -70, 45), 38], [...w('frost', 70, -10), 30]], penguin: [[...w('frost', -110, 150), 26]], mammoth: [[...w('frost', -250, 50), 40], [...w('frost', 236, -110), 40]] },
    moss: { folk: [[...w('moss', -20, 34), 24], [...w('moss', 10, -10), 16]], deer: [[...w('moss', -80, -60), 45], [...w('moss', 60, 80), 40]], frog: [[...w('moss', 70, 20), 30], [...w('moss', -110, 70), 30]], snail: [[...w('moss', 225, 70), 40], [...w('moss', -50, 236), 40]], fireflies: [...w('moss', -20, 15), 90] },
    ember: { folk: [[...w('ember', 122, 62), 24]], tortoise: [[...w('ember', 90, 130), 40], [...w('ember', -30, 140), 40]], crab: [[...w('ember', 175, 100), 28], [...w('ember', 40, 205), 26]], lava: { p: [byId.ember.x, RIM_Y - BOWL + 0.15, byId.ember.z], r: 9 }, smoke: [byId.ember.x, RIM_Y + 4, byId.ember.z], salamander: [[...w('ember', -110, -60), 35], [...w('ember', 70, -110), 35]], geysers: [w('ember', 150, -40), w('ember', 126, -86), w('ember', -40, -150), w('ember', 66, 170)] },
    mesa: { folk: [[...w('mesa', -84, 56), 28]], llama: [[...w('mesa', -100, -20), 35], [...w('mesa', 80, 100), 35]], strider: [[...w('mesa', 40, 30), 34], [...w('mesa', -60, 140), 30]], beetle: [[...w('mesa', 128, -36), 34], [...w('mesa', -40, -150), 30]], mills: [[...w('mesa', 112, 96), 0.4], [...w('mesa', -132, -44), -0.9], [...w('mesa', -110, 118), 2.3]] },
    shell: { folk: [], drumble: [[...w('shell', 8, -14), 34], [...w('shell', -18, 36), 30]] },
    glim: { folk: [], prism: [[...w('glim', 46, 36), 28], [...w('glim', -48, -16), 26]], motes: [...w('glim', 0, 0), 92] },
    falls: { folk: [], frog: [[...w('falls', -90, 40), 26], [...w('falls', 60, 130), 30]], deer: [[...w('falls', -130, 120), 45], [...w('falls', 110, 140), 40]] },
    north: { folk: [] },
    spud: { folk: [] },
    bones: { folk: [], hermit: [[...w('bones', 30, 62), 36], [...w('bones', -46, -52), 36]] },
  };
})();

// ------------------------------------------------------------------------------------------------ the ground itself

const SPOKES = 112, IN = 32, OUT = [5, 25, 75, 132];
/** The three small ones need fewer. [spokes, rings on land] */
const FINE = { frost: [150, 48], mesa: [176, 52], shell: [84, 26], glim: [72, 28], bones: [72, 20], north: [128, 40], spud: [128, 36] };
const COLOUR = {
  frost(x, y, z, ny, t) { let c = mixCol(0xf4f8ff, 0xcadcf4, smoothstep(0.45, 0.65, fbm2(x / 30, z / 30, 3))); c = mixCol(c, 0x6b7385, clamp01((0.76 - ny) * 5)); return y < -2.6 ? mixCol(c, 0xaab2bd, smoothstep(-2.6, -4, y)) : shade(c, 0.96 + t * 0.08); },
  moss(x, y, z, ny, t) { let c = mixCol(0x4f8a3a, 0x2c5a2c, smoothstep(0.42, 0.62, fbm2(x / 26, z / 26, 3))); c = mixCol(c, 0x6a4c32, clamp01((0.8 - ny) * 5) + smoothstep(0.66, 0.76, fbm2(x / 14 + 9, z / 14, 2)) * 0.45); return mixCol(shade(c, 0.9 + t * 0.2), PAL.sand, smoothstep(-2.4, -3.8, y)); },
  ember(x, y, z, ny, t) { let c = mixCol(0x4a3c40, 0x6a5552, smoothstep(0.4, 0.66, fbm2(x / 28, z / 28, 3))); c = mixCol(c, 0x8a3b2c, smoothstep(40, 80, y) * smoothstep(0.45, 0.7, fbm2(x / 15 + 3, z / 15, 3))); return mixCol(shade(c, 0.88 + t * 0.24), 0x2b272c, smoothstep(-1.6, -3.4, y)); },
  shell(x, y, z, ny, t) {
    if (shellAt(x, z) >= 1) return shade(mixCol(0xe4d2a4, 0xcdb987, fbm2(x / 16, z / 16, 2)), 0.94 + t * 0.12);
    // plates: a honeycomb, dark where two cells meet
    const S = 19, row = z / (S * 0.866); let a = 1e9, b = 1e9;
    for (let j = Math.floor(row); j <= Math.floor(row) + 1; j++) { const off = (j & 1) * 0.5; for (let i = Math.floor(x / S - off); i <= Math.floor(x / S - off) + 1; i++) { const d = Math.hypot(x - (i + off) * S, z - j * S * 0.866) / S; if (d < a) { b = a; a = d; } else if (d < b) b = d; } }
    return b - a < 0.16 ? 0x34502c : shade(mixCol(0xa8b852, 0x5c7c34, clamp01(a * 1.7)), 0.94 + t * 0.12);
  },
  glim(x, y, z, ny, t) { let c = mixCol(0x584a7a, 0x332e54, smoothstep(0.4, 0.65, fbm2(x / 18, z / 18, 3))); const v = Math.abs(fbm2(x / 13 + 4, z / 13, 3) - 0.5); if (v < 0.045) c = mixCol(0x59f0d8, c, v / 0.045); return y < -2 ? mixCol(c, 0xd8c8ee, smoothstep(-2, -3.6, y)) : shade(c, 0.92 + t * 0.16); },
  bones(x, y, z, ny, t) { let c = mixCol(0xe7d9b4, 0xcfbb8e, smoothstep(0.4, 0.62, fbm2(x / 30, z / 30, 3))); c = mixCol(c, 0x8f8270, smoothstep(0.66, 0.78, fbm2(x / 12 + 7, z / 12, 2))); return shade(c, 0.93 + t * 0.14); },
  mesa(x, y, z, ny, t) { let c = mixCol(0xd2874f, 0xc06a44, smoothstep(0.42, 0.6, fbm2(x / 34, z / 34, 3))); c = mixCol(c, 0xe3b877, smoothstep(0.58, 0.72, fbm2(x / 18 + 5, z / 18, 2))); return mixCol(shade(c, 0.93 + t * 0.14), 0xf2d6a0, smoothstep(-1.8, -3.6, y)); },
};
COLOUR.falls = (x, y, z, ny, t) => {
  if (streamAt(FALLS.x + x, FALLS.z + z)) return shade(mixCol(0x7b8a80, 0x3f5a55, noise2(x / 5, z / 5)), 0.9 + t * 0.14);
  let c = mixCol(0x3f9446, 0x1f6b3a, smoothstep(0.4, 0.62, fbm2(x / 22, z / 22, 3))); c = mixCol(c, 0x8cb04a, smoothstep(0.6, 0.72, fbm2(x / 30 + 4, z / 30, 2)));
  c = mixCol(c, mixCol(0x6a6458, 0x4c4a48, noise2(y / 3, x / 40)), clamp01((0.74 - ny) * 4.5));
  return mixCol(shade(c, 0.9 + t * 0.16), 0xe9d9ac, smoothstep(-1.6, -4, y));
};
COLOUR.north = (x, y, z, ny, t) => {
  let c = mixCol(0x6f9a45, 0x557d38, smoothstep(0.4, 0.62, fbm2(x / 30, z / 30, 3)));
  if (z < -62 && z > -272 && Math.abs(x) > 30 && Math.abs(x) < 214) c = mixCol(c, 0xc9b23c, smoothstep(0.4, 0.55, fbm2(x / 18 + 2, z / 18, 2)));      // the fields
  c = mixCol(c, 0x8a6f4a, smoothstep(0.62, 0.74, fbm2(x / 16 + 7, z / 16, 2)) * 0.6);
  c = mixCol(c, 0x6f6a5e, clamp01((0.76 - ny) * 4));
  return mixCol(shade(c, 0.92 + t * 0.14), 0xd8c8a0, smoothstep(-1.4, -3.6, y));
};
COLOUR.spud = (x, y, z, ny, t) => {
  let c = mixCol(0x86a84a, 0x6f9a3c, smoothstep(0.4, 0.62, fbm2(x / 26, z / 26, 3)));
  if (FIELDS.some(([x0, z0, x1, z1]) => x > x0 - 6 && x < x1 + 6 && z > z0 - 6 && z < z1 + 6)) c = mixCol(0x8a5c38, 0x9a6c42, noise2(x / 6, z / 6));      // turned earth
  return mixCol(shade(c, 0.93 + t * 0.12), 0xd8c8a0, smoothstep(-1.4, -3.6, y));
};
const ice = COLOUR.frost, sandstone = COLOUR.mesa;
COLOUR.frost = (x, y, z, ny, t) => (ny < 0.72 && y < 22 ? shade(mixCol(0x8fd0f4, 0x4f8fd0, noise2(y / 4 + 3, x / 30)), 0.94 + t * 0.1) : ice(x, y, z, ny, t));      // blue walls in the cracks
COLOUR.mesa = (x, y, z, ny, t) => (ny < 0.74 && y > -2 ? shade([0xb85f40, 0xd2844f, 0x8f3a34, 0xe0a868, 0xa9503a, 0xf0c890][Math.floor((y + 40) / 4.5) % 6], 0.92 + t * 0.14) : sandstone(x, y, z, ny, t));      // stripes down every cliff
const GROUND = { spud: [MAT.GRASS, SURF.GRASS], north: [MAT.GRASS, SURF.GRASS], falls: [MAT.GRASS, SURF.GRASS], frost: [MAT.SAND, SURF.SOFT], moss: [MAT.GRASS, SURF.GRASS], ember: [MAT.SAND, SURF.ROCK], mesa: [MAT.SAND, SURF.ROCK], shell: [MAT.SAND, SURF.CONCRETE], glim: [MAT.SAND, SURF.ROCK], bones: [MAT.SAND, SURF.ROCK] };

/** Ground cut on a square grid, three times as fine near the river so that its banks and drops are real. */
function gridTerrain(b, I) {
  const C = 9, R = I.r * 1.24, n = Math.ceil(R * 2 / C), [mat, surf] = GROUND[I.id], soil = b._s({ mat, surf }), sand = b._s({ mat, surf: SURF.SAND }), steep = b._s({ mat, surf: SURF.ROCK });
  const inside = (x, z) => Math.hypot(x, z) - isleRadius(I, Math.atan2(z, x)) < 50;
  const near = (i, j) => { if (i < 0 || j < 0 || i >= n || j >= n) return false; const x = I.x - R + (i + 0.5) * C, z = I.z - R + (j + 0.5) * C; return STREAM.some((q, k) => { const p = STREAM[k + 1]; if (!p) return false; const dx = p.x - q.x, dz = p.z - q.z, t = clamp01(((x - q.x) * dx + (z - q.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - q.x - dx * t, z - q.z - dz * t) < Math.max(q.hw, p.hw) + 24; }); };
  const made = new Map(), heights = new Map(), F = C / 3;
  const high = (gx, gz) => { const k = gx * 4096 + gz; let y = heights.get(k); if (y === undefined) heights.set(k, y = ground(I, gx * F - R, gz * F - R)); return y; };      // gx, gz count thirds of a cell
  const vert = (gx, gz, y, S) => {
    const k = gx * 4096 + gz + (S === sand ? 0.25 : S === steep ? 0.5 : 0); let v = made.get(k); if (v !== undefined) return v;
    const x = gx * F - R, z = gz * F - R, e = 1.4, nx = ground(I, x - e, z) - ground(I, x + e, z), nz = ground(I, x, z - e) - ground(I, x, z + e), l = Math.hypot(nx, 2 * e, nz), ny = 2 * e / l;
    const c = y < -8 ? mixCol(0x9a8f6a, 0x16323c, smoothstep(-8, -50, y)) : COLOUR[I.id](x, y, z, ny, noise2(x / 8 + 3, z / 8));
    v = b.vert(I.x + x, y, I.z + z, nx / l, ny, nz / l, I.x + x, I.z + z, { ...S, c }, 1); made.set(k, v); return v;
  };
  const tri = (A, B, D) => {
    const ux = (B[0] - A[0]) * F, uy = B[2] - A[2], uz = (B[1] - A[1]) * F, wx = (D[0] - A[0]) * F, wy = D[2] - A[2], wz = (D[1] - A[1]) * F, ny = uz * wx - ux * wz;
    const flat = Math.abs(ny) / (Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx) || 1), S = (A[2] + B[2] + D[2]) / 3 < -3.4 ? sand : flat < 0.66 ? steep : soil;
    b.tri(vert(...A, S), vert(...B, S), vert(...D, S), S);
  };
  const fine = new Set(); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (near(i, j)) fine.add(i * 4096 + j);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (!inside((i + 0.5) * C - R, (j + 0.5) * C - R)) continue;
    const s = fine.has(i * 4096 + j) ? 1 : 3;
    // where a fine cell meets a coarse one its edge lies flat along the coarse one, so there is no crack
    const at = (gx, gz) => {
      const u = gx - i * 3, w = gz - j * 3, mid = (q) => q % 3 !== 0;
      if (s === 1 && mid(w) && (u === 0 && !fine.has((i - 1) * 4096 + j) || u === 3 && !fine.has((i + 1) * 4096 + j))) return [gx, gz, lerp(high(gx, j * 3), high(gx, j * 3 + 3), w / 3)];
      if (s === 1 && mid(u) && (w === 0 && !fine.has(i * 4096 + j - 1) || w === 3 && !fine.has(i * 4096 + j + 1))) return [gx, gz, lerp(high(i * 3, gz), high(i * 3 + 3, gz), u / 3)];
      return [gx, gz, high(gx, gz)];
    };
    for (let u = 0; u < 3; u += s) for (let w = 0; w < 3; w += s) {
      const x0 = i * 3 + u, z0 = j * 3 + w, A = at(x0, z0), B = at(x0 + s, z0), D = at(x0 + s, z0 + s), E = at(x0, z0 + s);
      tri(A, D, B); tri(A, E, D);
    }
  }
}

function terrain(b, I) {
  if (I.id === 'falls') return gridTerrain(b, I);
  const [SPOKES_, IN_] = FINE[I.id] || [SPOKES, IN];
  const P = [], N = [], C = [], rows = IN_ + OUT.length + 1;
  for (let i = 0; i < SPOKES_; i++) {
    const a = i / SPOKES_ * TAU, R = isleRadius(I, a);
    for (let k = 0; k < rows; k++) {
      const rim = I.id === 'glim' && k === Math.round(GEODE / R * IN_);
      const d = rim ? GEODE : k <= IN_ ? R * k / IN_ : R + OUT[k - IN_ - 1], x = Math.cos(a) * d, z = Math.sin(a) * d, y = k <= IN_ ? ground(I, x, z) : shelf(OUT[k - IN_ - 1]);
      let n = [0, 1, 0];
      if (k <= IN_) { const e = 2.2, nx = ground(I, x - e, z) - ground(I, x + e, z), nz = ground(I, x, z - e) - ground(I, x, z + e), l = Math.hypot(nx, 2 * e, nz); n = [nx / l, 2 * e / l, nz / l]; }
      else { const m = 0.3; n = [Math.cos(a) * m, 1, Math.sin(a) * m]; const l = Math.hypot(...n); n = n.map((v) => v / l); }
      P.push([I.x + x, y, I.z + z]); N.push(n); C.push(y < -8 ? mixCol(0x9a8f6a, 0x16323c, smoothstep(-8, -50, y)) : COLOUR[I.id](x, y, z, n[1], noise2(x / 8 + 3, z / 8)));
    }
  }
  const [mat, surf] = GROUND[I.id], made = new Map();
  const vert = (i, k, S) => { const id = i * rows + k; let v = made.get(id); if (v === undefined) { const p = P[id], n = N[id]; v = b.vert(p[0], p[1], p[2], n[0], n[1], n[2], p[0], p[2], { ...S, c: C[id] }, 1); made.set(id, v); } return v; };
  // one material an island, so the corners of a triangle always agree; only what it does underfoot differs
  const soil = b._s({ mat, surf }), sand = b._s({ mat, surf: SURF.SAND }), steep = b._s({ mat, surf: SURF.ROCK });
  for (let i = 0; i < SPOKES_; i++) {
    const j = (i + 1) % SPOKES_;
    for (let k = 0; k + 1 < rows; k++) for (const [a, c, d] of [[[i, k], [j, k], [j, k + 1]], [[i, k], [j, k + 1], [i, k + 1]]]) {
      const ys = (P[a[0] * rows + a[1]][1] + P[c[0] * rows + c[1]][1] + P[d[0] * rows + d[1]][1]) / 3, ny = (N[a[0] * rows + a[1]][1] + N[c[0] * rows + c[1]][1] + N[d[0] * rows + d[1]][1]) / 3;
      const S = ys < -3.4 ? sand : ny < 0.66 ? steep : soil;
      b.tri(vert(a[0], a[1], S), vert(c[0], c[1], S), vert(d[0], d[1], S), S);
    }
  }
}

// ------------------------------------------------------------------------------------------------ runs, jetties, bits

/** A long steep run: a trough with rounded sides and a rail along each lip. */
function chute(b, I, R, style, skirt, lip) {
  const pts = R.pts, n = pts.length, c = Math.cos(R.a), sn = Math.sin(R.a);
  const at = (s, cross, y) => [I.x + R.x + c * s - sn * cross, y, I.z + R.z + sn * s + c * cross];
  const on = (v) => { const k = v * (n - 1), i = Math.min(n - 2, Math.floor(k + 1e-6)), f = k - i; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; };
  b.grid(10, n - 1, (u, v) => { const [s, y] = on(v), q = u * 2 - 1; return at(s, q * R.half, y + 0.04 + q * q * q * q * R.berm); }, style);
  for (const sg of [1, -1]) {
    b.grid(1, n - 1, (u, v) => { const [s, y] = on(v); return at(s, sg * (R.half + u * 2.6), y + 0.04 + R.berm - u * (R.berm + 2.6)); }, skirt, { up: [-sn * sg, 0.7, c * sg] });
    const line = pts.map(([s, y]) => at(s, sg * R.half, y + 0.1 + R.berm));
    b.coping(line, line.map(() => [sn * sg, -c * sg]), { c: lip, r: 0.07 });
  }
}

/** A plank jetty on the side of the island that looks home, with a way up and a name board. */
function pier(b, I, lift) {
  const J = jetty(I), wood = { c: 0x9a6f47, mat: MAT.WOOD, surf: SURF.WOOD }, post = { c: 0x6d4c33, mat: MAT.WOOD, solid: false };
  const mid = along(I, J.a, (J.from + J.to) / 2), yaw = Math.atan2(Math.cos(J.a), Math.sin(J.a)) * 180 / Math.PI, len = J.to - J.from;
  b.at(mid[0], 0, mid[1], yaw, () => {
    b.box(-2.2, -5.45, -len / 2, 2.2, -5.1, len / 2, wood, { grind: 'xX' });
    for (let z = -len / 2 + 1; z < len / 2; z += 7) for (const sx of [-2, 2]) b.cyl(sx, -13, z, 0.18, -4.6, 0.18, 6, post);
  });
  const back = along(I, J.a, J.from - 9, 5), y = ground(I, back[0] - I.x, back[1] - I.z);
  b.at(back[0], y, back[1], yaw + 180, () => {
    for (const sx of [-2.6, 2.6]) b.cyl(sx, -1, 0, 0.14, 3.6, 0.14, 6, post);
    b.sign({ text: `${I.name.toUpperCase()}\n${I.tribe ? `Home of ${I.tribe}` : I.sub}`, w: 6.4, h: 2.2, style: { bg: '#f6ecd6', fg: '#26222e', border: '#ff4f8b', font: 'block' }, res: 0.4 });
  });
  if (lift) { const p = along(I, J.a, J.from + 7); b.lift({ p: [p[0], -5.1, p[1]], r: 1.6, to: lift.to, yaw: lift.yaw, label: lift.label }); }
}

/** A spot to put things on the ground of I. x, z from its middle; fn draws round the origin. */
const stand = (b, I, x, z, yaw, fn, sink = 0) => b.at(I.x + x, ground(I, x, z) - sink, I.z + z, yaw, fn);

/** Scatter n things over an island, keeping off homes, runs and paths. fn(x, y, z, r) draws one. */
function scatter(b, I, n, seed, { lo = -1.5, hi = 200, clear = [], flat = 0.7, edge = 34, dry = false }, fn) {
  const r = rng(seed), R = runOf(I); let made = 0;
  for (let t = 0; t < n * 8 && made < n; t++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (isleRadius(I, a) - edge), x = Math.cos(a) * d, z = Math.sin(a) * d, y = ground(I, x, z);
    if (y < lo || y > hi) continue;
    if (FLATS[I.id].some((f) => Math.hypot(x - f.x, z - f.z) < f.r + 5) || clear.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
    if (dry && [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([dx, dz]) => streamAt(I.x + x + dx, I.z + z + dz))) continue;
    if (R) { const c = Math.cos(R.a), sn = Math.sin(R.a), s = (x - R.x) * c + (z - R.z) * sn, side = Math.abs(-(x - R.x) * sn + (z - R.z) * c); if (s > R.from - 8 && s < R.to + 8 && side < R.half + 9) continue; }
    const e = 2, slope = Math.hypot(ground(I, x + e, z) - y, ground(I, x, z + e) - y) / e; if (slope > flat) continue;
    b.at(I.x + x, y, I.z + z, r() * 360, () => fn(x, y, z, r)); made++;
  }
}

// ------------------------------------------------------------------------------------------------ strange things

/** Round the foot of a jetty, to be left clear: [x, z, r] from the island's middle. */
function landing(I) { const J = jetty(I), [x, z] = along(I, J.a, J.from - 9, 2); return [x - I.x, z - I.z, 17]; }
/** A rounded lump: a shell of an ellipsoid. */
const egg = (b, x, y, z, rx, ry, rz, style, seg = 14, rows = 8) => b.grid(seg, rows, (u, v) => { const a = u * TAU, t = v * Math.PI, sx = Math.sin(t) * Math.sin(a), sy = Math.cos(t), sz = Math.sin(t) * Math.cos(a), nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz) || 1; return [x + sx * rx, y + sy * ry, z + sz * rz, nx / l, ny / l, nz / l]; }, style, { closeU: true });
/** A pointed crystal standing on (x, y, z), leaning by (lx, lz) at the tip. */
function shard(b, x, y, z, h, r, lx, lz, style, sides = 5) {
  const low = [], high = [];
  for (let k = 0; k < sides; k++) { const a = k / sides * TAU; low.push([x + Math.cos(a) * r * 0.75, y - 0.4, z + Math.sin(a) * r * 0.75]); high.push([x + lx * 0.72 + Math.cos(a) * r, y + h * 0.72, z + lz * 0.72 + Math.sin(a) * r]); }
  const tip = [x + lx, y + h, z + lz];
  for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; b.leaf([low[k], low[j], high[j], high[k]], style); b.leaf([high[k], high[j], tip], style); }
}
/** A glowing mushroom as tall as a house. */
function lantern(b, h, r, c, seed) {
  const q = rng(seed * 53 + 1), lean = (q() - 0.5) * h * 0.24;
  b.tube([[0, -0.5, 0], [lean * 0.3, h * 0.5, 0], [lean, h, 0]], r * 0.21, { c: 0x86b8a0, mat: MAT.LEAF, surf: SURF.NORIDE }, { seg: 8, caps: false });
  blob(b, 0, 0.3, 0, r * 0.45, 0x6f9a80, seed, 0.6, 7, 4); blob(b, lean * 0.66, h * 0.78, 0, r * 0.34, shade(c, 0.85), seed + 3, 0.45, 8, 4);
  b.grid(14, 4, (u, v) => { const a = u * TAU, t = v * Math.PI / 2 * 0.98; return [lean + Math.sin(a) * Math.cos(t) * r, h + Math.sin(t) * r * 0.62, Math.cos(a) * Math.cos(t) * r]; }, { c: shade(c, 0.6), mat: MAT.PAINT, surf: SURF.SOFT }, { closeU: true, up: (p) => [p[0] - lean, p[1] - h + 0.2, p[2]] });
  b.grid(14, 1, (u, v) => { const a = u * TAU, k = 0.16 + v * 0.84; return [lean + Math.sin(a) * r * k, h + 0.02, Math.cos(a) * r * k]; }, { c, mat: MAT.GLOW, solid: false }, { closeU: true, up: [0, -1, 0] });
  b.glow({ p: [lean, h - 0.6, 0], c, r: r * 0.7, day: true, pool: 0 });
}
/** A jug of a plant with a lid: bigger than the Fernfolk would like. */
function pitcher(b, h, c) {
  const R = [0.34, 0.55, 0.78, 0.66, 0.5, 0.72];
  for (let k = 0; k < 5; k++) b.cyl(0, h * k / 5 - (k ? 0 : 0.4), 0, R[k] * h * 0.36, h * (k + 1) / 5, R[k + 1] * h * 0.36, 9, { c: k % 2 ? c : shade(c, 0.82), mat: MAT.LEAF, solid: false, aux: 30 }, { cap: false });
  b.cyl(0, h * 0.99, 0, h * 0.27, h * 1.05, h * 0.27, 9, { c: 0xb52a4a, mat: MAT.PLAIN, solid: false }, { cap: false });
  b.leaf([[-h * 0.24, h, -h * 0.2], [h * 0.24, h, -h * 0.2], [h * 0.2, h * 1.34, h * 0.06], [-h * 0.2, h * 1.34, h * 0.06]], { c: shade(c, 1.15), mat: MAT.PLAIN });
}
/** A stalk with something soft and round at the end of it. */
function puff(b, h, r, stem, c, seed) {
  const q = rng(seed * 17 + 2), x = (q() - 0.5) * h * 0.4, z = (q() - 0.5) * h * 0.4;
  b.tube([[0, -0.4, 0], [x * 0.3, h * 0.55, z * 0.3], [x, h, z]], Math.max(0.09, r * 0.11), { c: stem, mat: MAT.WOOD, solid: false }, { seg: 5, caps: false });
  blob(b, x, h + r * 0.6, z, r, c, seed, 0.9, 7, 5);
}

// ------------------------------------------------------------------------------------------------ each island

function frost(b) {
  const I = byId.frost, R = runOf(I);
  terrain(b, I);
  chute(b, I, R, { c: 0xbfe3ff, mat: MAT.PAINT, surf: SURF.PAINT }, { c: 0x8fb6dd, mat: MAT.SAND, surf: SURF.ROCK }, 0xff4f8b);
  // pines up to the snow line, each with a cap of snow
  let seed = 500;
  scatter(b, I, 270, 77, { hi: 88, flat: 0.95 }, (x, y, z, r) => { const h = r.range(5, 11); pine(b, { h, seed: seed++, c: 0x2f5a4c }); b.cyl(0, h * 0.82, 0, h * 0.09, h * 1.04, 0.02, 7, { c: 0xf4f8ff, mat: MAT.PLAIN, solid: false }, { cap: false }); });
  scatter(b, I, 90, 79, { lo: 20, hi: 140, flat: 1.6 }, (x, y, z, r) => rock(b, { r: r.range(1.2, 3.4), seed: seed++, c: 0x7b8294, solid: false }));
  // the Longscarf village: snow domes, two tall huts and a fire
  const snow = { c: 0xe6f0fc, mat: MAT.SAND, surf: SURF.SOFT }, dark = { c: 0x2a2630, mat: MAT.PLAIN, solid: false };
  [[92 - 17, 112 - 8], [92 - 6, 112 - 19], [92 + 12, 112 - 16], [92 + 20, 112 + 1], [92 + 10, 112 + 17], [92 - 12, 112 + 15]].forEach(([x, z], i) => {
    const face = Math.atan2(92 - x, 112 - z) * 180 / Math.PI;
    stand(b, I, x, z, face, () => {
      const r = 3.3 + (i % 2) * 0.6;
      b.grid(14, 6, (u, v) => { const a = u * TAU, t = v * Math.PI / 2 * 0.985; return [Math.sin(a) * Math.cos(t) * r, Math.sin(t) * r * 0.85, Math.cos(a) * Math.cos(t) * r]; }, snow, { closeU: true, up: (p) => [p[0], p[1], p[2]] });
      b.box(-0.9, 0, r - 0.6, 0.9, 1.5, r + 0.7, snow); b.box(-0.55, 0, r + 0.68, 0.55, 1.15, r + 0.73, dark, { faces: 'Z' });
    });
  });
  for (const [x, z, yaw] of [[92 + 2, 112 + 3 - 27, 0], [92 + 26, 112 - 14, -70]]) stand(b, I, x, z, yaw, () => {
    const wall = { c: 0x9a5b3d, mat: MAT.WOOD, surf: SURF.WOOD }, roof = { c: 0xc3322b, mat: MAT.WOOD, surf: SURF.WOOD };
    b.box(-3, 0, -3.5, 3, 2.6, 3.5, wall);
    for (const sg of [1, -1]) b.leaf([[sg * 3.6, 2.2, -4], [0, 5.6, -4], [0, 5.6, 4], [sg * 3.6, 2.2, 4]], roof);
    for (const z2 of [-3.5, 3.5]) b.leaf([[-3, 2.6, z2], [3, 2.6, z2], [0, 5.3, z2]], wall);
    b.box(-0.6, 0, 3.5, 0.6, 1.9, 3.56, dark, { faces: 'Z' });
  });
  stand(b, I, 92, 112, 0, () => {
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.box(Math.cos(a) * 1.1 - 0.25, 0, Math.sin(a) * 1.1 - 0.25, Math.cos(a) * 1.1 + 0.25, 0.3, Math.sin(a) * 1.1 + 0.25, { c: 0x6b6570, mat: MAT.CONCRETE, solid: false }); }
    for (const [h, rad, c] of [[1.5, 0.6, 0xff8a2a], [2.1, 0.35, 0xffd23f]]) b.cyl(0, 0.1, 0, rad, h, 0.02, 6, { c, mat: MAT.GLOW, solid: false }, { cap: false });
    b.glow({ p: [0, 1.2, 0], c: 0xff9a3c, r: 2.4, day: true, pool: 0 });
  });
  // the top: flags, and the gondola up from the jetty
  for (const [x, z] of [[-24, -40], [24, -40], [0, -66], [-12, -12], [12, -12]]) stand(b, I, x, z, 0, () => flag(b, { h: 7, colors: [PAL.hotPink, PAL.white, PAL.turquoise] }));
  const [top, face] = head(I, R);
  // the outer ice: a ring of leaning teeth, and a ship that sailed a long way up the beach a long time ago
  const clearF = [landing(I), [-250, 50, 26], [236, -110, 26], [-110, 150, 30], [-190, -170, 34]];
  scatter(b, I, 70, 81, { lo: -4, hi: 3, flat: 0.6, clear: clearF, edge: 24 }, (x, y, z, r) => b.with({ detail: true }, () => { const h = r.range(3, 11); for (let k = 0; k < 3; k++) { const q = h * (1 - k * 0.3); shard(b, (k - 1) * r.range(0.8, 1.8), 0, r.range(-1, 1), q, q * 0.13, r.range(-1.6, 1.6), r.range(-1.6, 1.6), { c: [0x9fd8ff, 0xc8ecff, 0x7ab8f0][k], mat: k === 2 ? MAT.GLOW : MAT.PAINT }, 4); } b.cyl(0, -0.3, 0, h * 0.1, h * 0.55, h * 0.06, 6, { vis: false }); }));
  stand(b, I, -190, -170, 34, () => {
    const hull = { c: 0x6b4630, mat: MAT.WOOD, surf: SURF.WOOD }, rail = { c: 0x4a3020, mat: MAT.WOOD, solid: false };
    b.at(0, 0, 0, () => b.tilt(0, 13, () => {
      // planking seen from outside, and the darker inside of it
      for (const [k, st, s] of [[1, hull, 1], [0.93, { ...hull, c: 0x3e2a1c, solid: false }, -1]]) b.grid(10, 18, (u, v) => { const z = (v - 0.5) * 34, w = 6.6 * k * Math.sin(Math.PI * (0.12 + v * 0.76)), a = (u - 0.5) * Math.PI; return [Math.sin(a) * w, 5 - Math.cos(a) * 6.2 * k, z]; }, st, { up: (p) => [p[0] * s, (p[1] - 5) * s, 0] });
      for (const [v, s] of [[0, -1], [1, 1]]) { const z = (v - 0.5) * 34, w = 6.6 * Math.sin(Math.PI * (0.12 + v * 0.76)); b.leaf(Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * Math.PI; return [Math.sin(a) * w, 5 - Math.cos(a) * 6.2, z]; }), { ...hull, c: 0x57392a }); }
      for (const s of [-1, 1]) b.tube(Array.from({ length: 13 }, (_, i) => { const v = i / 12; return [s * 6.6 * Math.sin(Math.PI * (0.12 + v * 0.76)), 5.1, (v - 0.5) * 34]; }), 0.2, rail, { seg: 4 });
      b.cyl(0, -1, -3, 0.45, 24, 0.25, 8, rail, { cap: false }); b.cyl(0, 0, 9, 0.35, 16, 0.2, 8, rail, { cap: false });
      b.leaf([[-6, 20, -3], [6, 20, -3], [4.4, 11, -1.6], [-2, 13, -2]], { c: 0xe8e0d0, mat: MAT.PLAIN }); b.leaf([[0, 24, -3], [3.6, 22.6, -3], [0, 21.4, -3]], { c: 0xff4f8b, mat: MAT.PLAIN });
    }));
  });
  // out in the new country: a lake to skate on, ice stood up in arches, and more teeth
  b.at(I.x + LAKE.x, 0, I.z + LAKE.z, 0, () => b.deck(circle(LAKE.r, 40), [], LAKE.y + 0.06, { c: 0xbfe6fa, mat: MAT.PAINT, surf: SURF.PAINT }));
  for (const [x, z, yaw, w, h] of [[LAKE.x, LAKE.z - 74, 0, 17, 21], [150, 250, 62, 22, 27], [-120, -325, 28, 14, 17], [330, -90, 90, 19, 24]]) stand(b, I, x, z, yaw, () => {
    for (const [k, c] of [[1, 0x9fd8f6], [0.84, 0xd8f2ff]]) b.tube(Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return [Math.cos(a) * w * k, Math.sin(a) * h * k - 2, (1 - k) * 9]; }), 2.4 * k, { c, mat: MAT.PAINT, surf: SURF.ROCK }, { seg: 7 });
  }, 0.5);
  scatter(b, I, 80, 83, { lo: -3, hi: 30, flat: 0.7, clear: [...clearF, [LAKE.x, LAKE.z, LAKE.r + 4]], edge: 40 }, (x, y, z, r) => b.with({ detail: true }, () => { for (let k = 0; k < 4; k++) { const h = r.range(2, 9) * (1 - k * 0.18); shard(b, r.range(-2.2, 2.2), 0, r.range(-2.2, 2.2), h, h * 0.13, r.range(-1.4, 1.4), r.range(-1.4, 1.4), { c: k % 2 ? 0xbfe8ff : 0x7fc4ee, mat: MAT.PAINT, solid: false }); } }));
  seaStacks(b, I, 11, 611, [0x8f9bb0, 0xdfeaf8]);
  b.spawn({ id: 'frost', name: 'Frostpeak Summit', p: top, yaw: face, desc: 'Down the ice run and off the end into the sea. It is a very long way.', isle: 'frost', order: 90 });
  pier(b, I, { to: top, yaw: face, label: 'Frostpeak gondola' });
}

/** One of the great trees: trunk and a many-lobed crown. */
function giant(b, h, r, seed) {
  const q = rng(seed * 977 + 3), bark = { c: shade(0x6f4a33, 0.85 + q() * 0.3), mat: MAT.WOOD, surf: SURF.NORIDE };
  b.cyl(0, -1.5, 0, r * 1.5, 2.2, r, 10, bark, { cap: false }); b.cyl(0, 2.2, 0, r, h, r * 0.5, 10, bark, { cap: false });
  const leaf = [0x3f7a34, 0x55913d, 0x2f6a3a, 0x6aa043];
  blob(b, 0, h + 2, 0, r * 4.8, leaf[seed % 4], seed, 0.6, 8, 5);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + q() * 1.4; blob(b, Math.cos(a) * r * 3.8, h - 4 - q() * 8, Math.sin(a) * r * 3.8, r * (2.6 + q() * 1.2), leaf[(seed + k + 1) % 4], seed + k * 7, 0.66, 6, 4); }
}

function mushroom(b, h, r, red) {
  b.cyl(0, -0.5, 0, r * 0.26, h, r * 0.18, 9, { c: 0xf1e7cf, mat: MAT.PLAIN, surf: SURF.NORIDE }, { cap: false });
  const cap = { c: red, mat: MAT.PAINT, surf: SURF.SOFT };
  b.grid(14, 5, (u, v) => { const a = u * TAU, t = v * Math.PI / 2 * 0.98; return [Math.sin(a) * Math.cos(t) * r, h + Math.sin(t) * r * 0.55, Math.cos(a) * Math.cos(t) * r]; }, cap, { closeU: true, up: (p) => [p[0], p[1] - h + 0.2, p[2]] });
  b.grid(14, 1, (u, v) => { const a = u * TAU, k = 0.22 + v * 0.78; return [Math.sin(a) * r * k, h + 0.02, Math.cos(a) * r * k]; }, { c: 0xe8d9b8, mat: MAT.PLAIN, solid: false }, { closeU: true, up: [0, -1, 0] });
  for (let k = 0; k < 7; k++) { const a = k * 2.4, t = 0.35 + (k % 3) * 0.33, d = Math.cos(t) * r * 1.01, y = h + Math.sin(t) * r * 0.56; blob(b, Math.sin(a) * d, y, Math.cos(a) * d, r * 0.11, 0xfff4e2, k, 0.5, 4, 2); }
}

function moss(b) {
  const I = byId.moss;
  terrain(b, I);
  const wood = { c: 0xa9794e, mat: MAT.WOOD, surf: SURF.WOOD }, plank = { c: 0x8d6440, mat: MAT.WOOD, surf: SURF.WOOD };
  // the mother tree with a spiral ramp round it, up to the deck
  const hub = [-20, 15], base = 5, top = 27, RI = 6.2, RO = 10.4;
  const houses = [0.45, 1.45, 3.3].map((a) => [hub[0] + Math.cos(a) * 35, hub[1] + Math.sin(a) * 35, a]);
  b.at(I.x + hub[0], 0, I.z + hub[1], 0, () => {
    b.at(0, base, 0, 0, () => giant(b, 58, 4.6, 11));
    const a0 = Math.PI, turns = 1.5, y = (v) => base + 0.03 + v * (top - base - 0.03);
    b.grid(6, 96, (u, v) => { const a = a0 + v * turns * TAU, r = lerp(RI, RO, u); return [Math.cos(a) * r, y(v) + 1.5 * clamp01((u - 0.55) / 0.45) ** 2 * clamp01(v * 8) * clamp01((1 - v) * 8), Math.sin(a) * r]; }, wood);
    b.guide(Array.from({ length: 49 }, (_, i) => { const v = i / 48, a = a0 + v * turns * TAU, r = (RI + RO) / 2; return [Math.cos(a) * r, y(v), Math.sin(a) * r]; }), { r: (RO - RI) / 2 + 0.4, k: 0.9 });
    for (const [r, sg] of [[RO, -1], [RI, 1]]) { const line = Array.from({ length: 73 }, (_, i) => { const v = i / 72, a = a0 + v * turns * TAU; return [Math.cos(a) * r, y(v) + 0.12 + (sg < 0 ? 1.5 * clamp01(v * 8) * clamp01((1 - v) * 8) : 0), Math.sin(a) * r]; }); if (sg < 0) b.coping(line, line.map((p) => [-p[0] / r, -p[2] / r]), { c: 0xf2ac2e }); else b.tube(line, 0.09, { c: 0x6d4c33, mat: MAT.WOOD, solid: false }, { seg: 4 }); }
    // the deck starts where the ramp arrives and leaves the last stretch of it open to the sky
    b.grid(3, 40, (u, v) => { const a = v * Math.PI * 1.3, r = lerp(3, RO, u); return [Math.cos(a) * r, top, Math.sin(a) * r]; }, wood);
    for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 1.3; b.tube([[Math.cos(a) * 4.4, top - 6, Math.sin(a) * 4.4], [Math.cos(a) * (RO - 1), top - 0.2, Math.sin(a) * (RO - 1)]], 0.3, { c: 0x6d4c33, mat: MAT.WOOD, solid: false }, { seg: 4 }); }
    b.glow({ p: [6, top + 2.6, 4], c: 0xc9ff7a, r: 1.6, day: true, pool: 0 });
  });
  for (const [x, z, a] of houses) {
    b.at(I.x + x, 0, I.z + z, 0, () => {
      b.at(0, ground(I, x, z), 0, 0, () => giant(b, 40, 2.4, 20 + Math.round(a * 3)));
      b.grid(3, 24, (u, v) => { const q = v * TAU, r = lerp(1.6, 6.8, u); return [Math.cos(q) * r, top, Math.sin(q) * r]; }, wood, { closeU: false });
      // a little house against the trunk, on the far side from the bridge
      b.at(Math.cos(a) * 4, top, Math.sin(a) * 4, 90 - a * 180 / Math.PI, () => {
        b.box(-1.8, 0, -1.3, 1.8, 2.3, 1.3, { c: 0xc9a067, mat: MAT.WOOD, surf: SURF.WOOD });
        b.cyl(0, 2.3, 0, 2.9, 4.6, 0.05, 8, { c: 0x55913d, mat: MAT.LEAF, surf: SURF.SOFT, aux: 20 }, { cap: false });
        b.box(-0.45, 0, -1.34, 0.45, 1.6, -1.3, { c: 0xffd08a, mat: MAT.GLOW, solid: false }, { faces: 'z' });
      });
    });
    // the rope bridge from the mother tree
    const from = [I.x + hub[0] + Math.cos(a) * (RO - 0.3), I.z + hub[1] + Math.sin(a) * (RO - 0.3)], to = [I.x + x - Math.cos(a) * 6.4, I.z + z - Math.sin(a) * 6.4];
    const side = [-Math.sin(a) * 1.5, Math.cos(a) * 1.5], at = (v, k, up = 0) => [lerp(from[0], to[0], v) + side[0] * k, top + 0.01 - 1.1 * 4 * v * (1 - v) + up, lerp(from[1], to[1], v) + side[1] * k];
    b.grid(1, 18, (u, v) => at(v, u * 2 - 1), plank);
    for (const k of [-1, 1]) { const line = Array.from({ length: 13 }, (_, i) => at(i / 12, k, 1.05)); b.tube(line, 0.06, { c: 0x5a4632, mat: MAT.WOOD, solid: false }, { seg: 4 }); for (let i = 1; i < 12; i += 2) b.tube([at(i / 12, k), at(i / 12, k, 1.05)], 0.04, { c: 0x5a4632, mat: MAT.WOOD, solid: false }, { seg: 3, caps: false }); }
  }
  // the forest: giants, round trees, ferns and mushrooms
  const clear = [[hub[0], hub[1], 52], ...houses.map(([x, z]) => [x, z, 11])];
  let seed = 40;
  scatter(b, I, 56, 101, { flat: 0.6, clear, edge: 40 }, (x, y, z, r) => giant(b, r.range(26, 46), r.range(1.6, 3.2), seed++));
  scatter(b, I, 140, 103, { flat: 0.8, clear, edge: 30 }, (x, y, z, r) => { const h = r.range(5, 11); b.cyl(0, -0.4, 0, 0.22, h * 0.6, 0.14, 5, { c: 0x6f4a33, mat: MAT.WOOD, solid: false, detail: true }, { cap: false }); blob(b, 0, h * 0.7, 0, h * 0.42, [0x4f8a3a, 0x6aa043, 0x3f7a44, 0x84a845][seed++ % 4], seed, 0.9, 6, 3); });
  scatter(b, I, 12, 105, { flat: 0.35, clear, edge: 40 }, (x, y, z, r) => { const s = r.range(2, 4.6); mushroom(b, s * r.range(1, 1.5), s, [0xd4392f, 0xe0602f, 0x8a4fd0][seed++ % 3]); });
  for (const [x, z, s] of [[hub[0] + 26, hub[1] + 30, 3], [hub[0] - 30, hub[1] + 26, 2.4], [hub[0] + 30, hub[1] - 24, 2], [hub[0] - 6, hub[1] - 34, 3.6]]) stand(b, I, x, z, 0, () => { mushroom(b, s * 1.1, s, 0xd4392f); b.glow({ p: [0, s * 1.05, 0], c: 0xffb36b, r: 1, day: false, pool: 0 }); });
  // the lantern wood out past the old trees, and pitcher plants along the damp edge
  const clearM = [...clear, landing(I), [225, 70, 30], [-50, 236, 30]];
  const LIGHT = [0x35f0d0, 0xff6ad5, 0xc9ff5a, 0x8a9bff];
  scatter(b, I, 26, 107, { lo: -3, hi: 9, flat: 0.5, clear: clearM, edge: 46 }, (x, y, z, r) => { if (Math.hypot(x, z) < 170) return; lantern(b, r.range(7, 19), r.range(2.2, 5.4), LIGHT[seed % 4], seed++); });
  scatter(b, I, 34, 109, { lo: -3, hi: 6, flat: 0.4, clear: clearM, edge: 30 }, (x, y, z, r) => { if (Math.hypot(x, z) < 150) return; b.with({ detail: true }, () => pitcher(b, r.range(2, 4.6), [0x7fae3a, 0x9ab83f, 0x4f9a5a][seed++ % 3])); });
  const deck = [I.x + hub[0] + Math.cos(0.12) * 8.3, top + 0.05, I.z + hub[1] + Math.sin(0.12) * 8.3], foot = [I.x + hub[0] - 15, base + 0.1, I.z + hub[1] + 1];
  b.spawn({ id: 'moss', name: 'Fernfolk Treehouses', p: deck, yaw: 173, desc: 'Rope bridges between giant trees, and one long spiral back down.', isle: 'moss', order: 91 });
  pier(b, I, { to: foot, yaw: 90, label: 'Vine lift' });
}

function ember(b) {
  const I = byId.ember, R = runOf(I);
  terrain(b, I);
  chute(b, I, R, { c: 0x3b3440, mat: MAT.PAINT, surf: SURF.PAINT }, { c: 0x2e262c, mat: MAT.ROCK, surf: SURF.ROCK }, 0xff7a2a);
  // the crater: a coping to grind all the way round, and the lava at the bottom of it
  b.at(I.x, 0, I.z, 0, () => {
    const line = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * TAU; return [Math.cos(a) * CRATER, RIM_Y + 0.12, Math.sin(a) * CRATER]; });
    for (let i = 0; i < 72; i += 1) { const a = (i + 0.5) / 72 * TAU; if (Math.abs(Math.atan2(Math.sin(a - EMBER_WAY), Math.cos(a - EMBER_WAY))) < 0.24) continue; const seg = [line[i], line[i + 1]]; b.coping(seg, seg.map((p) => [-p[0] / CRATER, -p[2] / CRATER]), { c: 0xff9a3c, r: 0.09 }); }
    b.grid(20, 4, (u, v) => { const a = u * TAU, r = v * 9.4; return [Math.cos(a) * r, RIM_Y - BOWL + 0.3 + (1 - v) * 0.25, Math.sin(a) * r]; }, { c: 0xff6a1a, mat: MAT.GLOW, solid: false }, { closeU: true });
    for (let k = 0; k < 7; k++) { const a = k * 2.1, r = 2 + (k % 3) * 2.2; blob(b, Math.cos(a) * r, RIM_Y - BOWL + 0.4, Math.sin(a) * r, 0.9, 0x6a2a18, k, 0.4, 6, 3); }
    b.glow({ p: [0, RIM_Y - BOWL + 2, 0], c: 0xff6a1a, r: 9, day: true, pool: 0 });
  });
  // two tongues of lava down the far side
  for (const [a0, seed] of [[0.95, 3], [3.95, 8]]) {
    const path = Array.from({ length: 34 }, (_, i) => { const d = CRATER + 1 + i * 3.6, a = a0 + Math.sin(i * 0.33 + seed) * 0.09; return [Math.cos(a) * d, Math.sin(a) * d, a]; });
    b.grid(3, 33, (u, v) => { const i = Math.min(32, Math.floor(v * 33)), f = v * 33 - i, p = path[i], q = path[i + 1], x = lerp(p[0], q[0], f), z = lerp(p[1], q[1], f), a = p[2], w = (u - 0.5) * (5.5 - v * 3.5), X = x - Math.sin(a) * w, Z = z + Math.cos(a) * w; return [I.x + X, ground(I, X, Z) + 0.5, I.z + Z]; }, { c: 0xff5a14, mat: MAT.GLOW, solid: false });
  }
  let seed = 900;
  scatter(b, I, 46, 201, { lo: -2, hi: 45, flat: 0.8 }, (x, y, z, r) => { const h = r.range(3, 6.5), bare = { c: 0x2c2427, mat: MAT.WOOD, solid: false }; b.cyl(0, -0.5, 0, 0.28, h, 0.07, 5, bare, { cap: false }); for (let k = 0; k < 3; k++) { const y0 = h * (0.4 + k * 0.18), a = k * 2.2 + r() * 2; b.tube([[0, y0, 0], [Math.cos(a) * 1.3, y0 + 0.9, Math.sin(a) * 1.3]], 0.07, bare, { seg: 4, caps: false }); } });
  scatter(b, I, 90, 203, { lo: -3, hi: 90, flat: 1.4, edge: 14 }, (x, y, z, r) => rock(b, { r: r.range(0.6, 2.8), seed: seed++, c: r() < 0.3 ? 0x6a2f28 : 0x3a3238, solid: false }));
  // the Cinder Cooks: round stone kitchens with red roofs, and the big pot
  [[-18, -6], [-8, -19], [12, -17], [20, 2], [6, 19], [-14, 14]].forEach(([dx, dz], i) => stand(b, I, 122 + dx, 62 + dz, Math.atan2(-dx, -dz) * 180 / Math.PI, () => {
    const stone = { c: 0x5a4d52, mat: MAT.BRICK, surf: SURF.NORIDE };
    b.cyl(0, -0.4, 0, 3.2, 2.5, 3, 10, stone, { cap: false }); b.cyl(0, 2.5, 0, 4, 5 + (i % 2), 0.1, 10, { c: [0xc3322b, 0xe8663a, 0x9a2f3f][i % 3], mat: MAT.PLAIN, surf: SURF.SOFT }, { cap: false });
    b.box(-0.6, 0, 2.95, 0.6, 1.7, 3.2, { c: 0xffb35a, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
  }));
  stand(b, I, 122, 62, 0, () => {
    const iron = { c: 0x34303a, mat: MAT.METAL, surf: SURF.METAL };
    b.cyl(0, 0.5, 0, 1.3, 2.3, 2, 12, iron, { cap: false }); b.cyl(0, 2.0, 0, 1.8, 2.05, 1.8, 12, { c: 0xe0602f, mat: MAT.GLOW, solid: false });
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.cyl(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, 0.3, 0.6, 0.05, 5, { c: 0xffa02a, mat: MAT.GLOW, solid: false }, { cap: false }); }
    b.glow({ p: [0, 2.3, 0], c: 0xff8a3c, r: 2.2, day: true, pool: 0 });
  });
  // glass-black spikes, ash flowers that stay lit, and the four spouts (what comes out of them is drawn elsewhere)
  const clearE = [landing(I), ...SITES.ember.geysers.map(([x, z]) => [x - I.x, z - I.z, 9]), [122, 62, 44]];
  scatter(b, I, 30, 205, { lo: -3, hi: 40, flat: 1, clear: clearE, edge: 20 }, (x, y, z, r) => { const h = r.range(3, 10); for (let k = 0; k < 3; k++) shard(b, r.range(-1.6, 1.6), 0, r.range(-1.6, 1.6), h * (1 - k * 0.28), h * 0.11, r.range(-2, 2), r.range(-2, 2), { c: k ? 0x241c30 : 0x3a2a4c, mat: MAT.PAINT }, 4); b.cyl(0, -0.3, 0, h * 0.1, h * 0.5, h * 0.05, 5, { vis: false }); });
  scatter(b, I, 48, 207, { lo: -3, hi: 40, flat: 0.8, clear: clearE, edge: 30 }, (x, y, z, r) => b.with({ detail: true }, () => { const h = r.range(0.8, 2.2), c = [0xff5a2a, 0xffc02a, 0xff3a6a][seed++ % 3]; b.cyl(0, -0.2, 0, 0.09, h, 0.05, 4, { c: 0x4a3a40, mat: MAT.PLAIN, solid: false }, { cap: false }); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.leaf([[0, h, 0], [Math.cos(a - 0.4) * 0.6, h + 0.35, Math.sin(a - 0.4) * 0.6], [Math.cos(a) * 0.9, h + 0.55, Math.sin(a) * 0.9], [Math.cos(a + 0.4) * 0.6, h + 0.35, Math.sin(a + 0.4) * 0.6]], { c, mat: MAT.GLOW }); } }));
  for (const [gx, gz] of SITES.ember.geysers) stand(b, I, gx - I.x, gz - I.z, 0, () => {
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; egg(b, Math.cos(a) * 3, 0.1, Math.sin(a) * 3, 1, 0.55, 1, { c: k % 2 ? 0xd8c8a8 : 0xc4a878, mat: MAT.ROCK, solid: false }, 6, 4); }
    b.cyl(0, -0.3, 0, 2.6, 0.14, 2.6, 16, { c: 0x4ff0e0, mat: MAT.GLOW, solid: false });
  });
  const [lip, face] = head(I, R);
  b.spawn({ id: 'ember', name: 'Emberhead Crater', p: lip, yaw: face, desc: 'A bowl with lava in the bottom, and a glass-black run to the sea.', isle: 'ember', order: 92 });
  pier(b, I, { to: lip, yaw: face, label: 'Ash bucket lift' });
}

function mesa(b) {
  const I = byId.mesa, R = runOf(I), red = { c: 0xc4714a, mat: MAT.ROCK, surf: SURF.ROCK };
  terrain(b, I);
  const BAND = [0xb85f40, 0xd2844f, 0xa9503a, 0xdc9c62, 0xc06a44, 0xe2ad70];
  BUTTES.forEach((q, n) => b.at(I.x + q.x, 0, I.z + q.z, n * 37, () => {
    const g = HEIGHT.mesa(q.x, q.z), top = g + q.h, steps = Math.max(3, Math.round(q.h / 7));
    for (let k = 0; k < steps; k++) {
      const y0 = k ? g + q.h * k / steps : g - 3, y1 = g + q.h * (k + 1) / steps, r0 = q.r + 3 * (1 - k / steps) + (k % 2) * 0.5, r1 = k === steps - 1 ? q.r : q.r + 3 * (1 - (k + 1) / steps);
      b.cyl(0, y0, 0, r0, y1, r1, 18, { c: BAND[(k + n) % 6], mat: MAT.ROCK, surf: SURF.NORIDE }, { cap: false, smooth: false });
    }
    b.deck(circle(q.r, 36), [], top, { ...red, surf: SURF.CONCRETE });
  }));
  // the slickrock ramp off the big butte, and the slot halfpipe it runs into
  chute(b, I, R, { c: 0xd9915a, mat: MAT.PAINT, surf: SURF.PAINT }, { c: 0xa9503a, mat: MAT.ROCK, surf: SURF.ROCK }, 0x25c0b7);
  b.at(I.x, 0, I.z, 0, () => {
    b.channel(frames(SLOT), { w: 6, R: 5, h: 3.2, deck: 1.3, skirt: 3.6, style: { c: 0xcf8350, mat: MAT.PAINT, surf: SURF.PAINT }, deckStyle: { c: 0xe2ad70, mat: MAT.SAND, surf: SURF.ROCK }, wallStyle: { c: 0xa9503a, mat: MAT.ROCK, surf: SURF.NORIDE }, guide: 0.3 });
    // a rock arch straddles it
    const k = Math.floor(SLOT.length * 0.46), p = SLOT[k], q = SLOT[k + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, sx = -(q[2] - p[2]) / l, sz = (q[0] - p[0]) / l;
    b.tube(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [p[0] + sx * Math.cos(a) * 13, 1.5 + Math.sin(a) * 15, p[2] + sz * Math.cos(a) * 13]; }), 2.1, { c: 0xb85f40, mat: MAT.ROCK, surf: SURF.ROCK }, { seg: 8 });
  });
  let seed = 1300;
  const clear = [...BUTTES.map((q) => [q.x, q.z, q.r + 7]), ...SLOT.filter((_, i) => i % 6 === 0).map((p) => [p[0], p[2], 14]), ...TABLES.map(([x, z, r]) => [x, z, r + 8]), ...RANGES.map(([x, z, r]) => [x, z, r * 0.7])];
  scatter(b, I, 170, 301, { flat: 0.4, clear }, (x, y, z, r) => {
    const h = r.range(2.6, 5.6), green = { c: 0x5f8a55, mat: MAT.PLAIN, solid: false };
    b.cyl(0, -0.3, 0, 0.36, h, 0.3, 7, green);
    for (const [sg, k] of [[1, 0.45], [-1, 0.6]]) if (r() < 0.75) b.tube([[0, h * k, 0], [sg * 0.9, h * k, 0], [sg * 0.9, h * k + r.range(0.7, 1.6), 0]], 0.2, green, { seg: 5 });
  });
  scatter(b, I, 140, 303, { flat: 1, clear, edge: 16 }, (x, y, z, r) => rock(b, { r: r.range(0.6, 2.4), seed: seed++, c: 0xb86a48, solid: false }));
  // the Kite Riders: flat-roofed mud-brick houses, some stacked, all of them skateable
  const walls = [0xd9a06a, 0xc98756, 0xe4b47e];
  [[-24, -10, 8, 7, 1], [-8, -24, 7, 6, 2], [14, -20, 9, 6, 1], [22, 4, 6, 8, 2], [6, 22, 10, 6, 1], [-18, 18, 7, 7, 2]].forEach(([dx, dz, wx, wz, floors], i) => stand(b, I, -84 + dx, 56 + dz, (i % 3 - 1) * 8, () => {
    const s = { c: walls[i % 3], mat: MAT.CONCRETE, surf: SURF.CONCRETE };
    b.box(-wx / 2, -0.3, -wz / 2, wx / 2, 2.7, wz / 2, s, { grind: 'xXzZ' });
    if (floors > 1) b.box(-wx / 2 + 1.6, 2.7, -wz / 2 + 1.4, wx / 2, 5.3, wz / 2, { ...s, c: walls[(i + 1) % 3] }, { grind: 'xXzZ' });
    b.box(-0.55, -0.1, wz / 2, 0.55, 1.8, wz / 2 + 0.04, { c: 0x25c0b7, mat: MAT.PLAIN, solid: false }, { faces: 'Z' });
    b.box(wx / 4, 1.2, wz / 2, wx / 4 + 0.7, 1.9, wz / 2 + 0.05, { c: 0xffd08a, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
  }));
  for (const [dx, dz] of [[-30, 24], [30, -12], [0, -36], [-32, -26]]) stand(b, I, -84 + dx, 56 + dz, 0, () => flag(b, { h: 9, colors: [PAL.tangerine, PAL.white, PAL.turquoise] }));
  // balancing rocks on necks that should not hold, balloon plants tugging at their roots
  const clearR = [...clear, landing(I), [128, -36, 24], [-40, -150, 24], [-84, 56, 46], ...SITES.mesa.mills.map(([x, z]) => [x - I.x, z - I.z, 9])];
  scatter(b, I, 56, 305, { flat: 0.35, clear: clearR, edge: 30 }, (x, y, z, r) => {
    const h = r.range(4, 12), big = r.range(1.6, 3.6);
    b.cyl(0, -0.4, 0, big * 0.8, h * 0.55, big * 0.26, 8, { c: 0xb85f40, mat: MAT.ROCK, surf: SURF.NORIDE }, { cap: false }); b.cyl(0, h * 0.55, 0, big * 0.26, h, big * 0.5, 8, { c: 0xd2844f, mat: MAT.ROCK, surf: SURF.NORIDE }, { cap: false });
    egg(b, r.range(-0.4, 0.4), h + big * 0.62, r.range(-0.4, 0.4), big * 1.25, big * 0.72, big, { c: 0xa9503a, mat: MAT.ROCK, solid: false }, 8, 5);
  });
  scatter(b, I, 30, 307, { flat: 0.6, clear: clearR, edge: 26 }, (x, y, z, r) => b.with({ detail: true }, () => { const h = r.range(4, 9), c = [0xff6f91, 0x35c8c0, 0xffd166, 0xa06ae0][seed % 4]; puff(b, h, r.range(0.9, 1.8), 0x6a8a4a, c, seed++); b.leaf([[0, 0, 0], [1.3, 0.9, 0.3], [0.5, 1.5, 0.1]], { c: 0x6a8a4a, mat: MAT.PLAIN }); }));
  // windmill towers: the sails turn elsewhere
  for (const [wx, wz, face] of SITES.mesa.mills) b.at(wx, ground(I, wx - I.x, wz - I.z), wz, face * 180 / Math.PI, () => {
    b.cyl(0, -0.5, 0, 2.2, 13, 1.1, 8, { c: 0xf3e3c3, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { cap: false }); b.cyl(0, 13, 0, 1.5, 15, 0.1, 8, { c: 0xc3322b, mat: MAT.PLAIN, surf: SURF.NORIDE }, { cap: false });
  });
  const q = BUTTES[0], y = HEIGHT.mesa(q.x, q.z) + q.h + 0.05, c = Math.cos(MESA_WAY), s = Math.sin(MESA_WAY), top = [I.x + q.x + c * (q.r - 13), y, I.z + q.z + s * (q.r - 13)], face = Math.atan2(c, s) * 180 / Math.PI;
  for (const a of [0.9, 2.3, -0.9, -2.3]) b.at(I.x + q.x + Math.cos(MESA_WAY + a) * 27, y, I.z + q.z + Math.sin(MESA_WAY + a) * 27, 0, () => flag(b, { h: 6, colors: [PAL.hotPink, PAL.white, PAL.tangerine] }));
  // the far country: rock bridges, snake dens and somewhere nobody ever managed to keep a horse
  for (const [x, z, yaw, w, h] of [[-205, -40, 40, 24, 22], [150, 205, -30, 30, 30], [40, -225, 75, 18, 17], [-300, -60, 10, 15, 19]]) stand(b, I, x, z, yaw, () => {
    b.tube(Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return [Math.cos(a) * w, Math.sin(a) * h - 2.5, Math.sin(a * 3) * 1.2]; }), 3.1, { c: 0xb85f40, mat: MAT.ROCK, surf: SURF.ROCK }, { seg: 8 });
  }, 0.5);
  for (const [x, z] of DENS) stand(b, I, x - I.x, z - I.z, 0, () => { for (let k = 0; k < 5; k++) egg(b, Math.cos(k * 1.9) * (1 + k * 0.35), 0.2, Math.sin(k * 1.9) * (1 + k * 0.35), 0.9, 0.55, 0.8, { c: k % 2 ? 0x8f4a34 : 0xa85a3a, mat: MAT.ROCK, solid: false }, 6, 4); });
  stand(b, I, -72, -232, 0, () => {
    const rail = { c: 0x7a5232, mat: MAT.WOOD, surf: SURF.WOOD };
    for (let k = 0; k < 22; k++) { if (k >= 4 && k <= 8) continue; const a = k / 22 * TAU, x = Math.cos(a) * 26, z = Math.sin(a) * 26, y = ground(I, -72 + x, -232 + z) - ground(I, -72, -232); b.cyl(x, y - 0.4, z, 0.22, y + 1.5, 0.2, 5, rail); if (k !== 3) { const a2 = (k + 1) / 22 * TAU, x2 = Math.cos(a2) * 26, z2 = Math.sin(a2) * 26, y2 = ground(I, -72 + x2, -232 + z2) - ground(I, -72, -232); b.tube([[x, y + 1.1, z], [x2, y2 + 1.1, z2]], 0.1, { ...rail, solid: false }, { seg: 4 }); } }
    b.sign({ text: 'WILD HORSES\nHold on tight', w: 5, h: 1.8, style: { bg: '#f6ecd6', fg: '#26222e', border: '#ff4f8b', font: 'block' }, res: 0.4 });
  });
  seaStacks(b, I, 10, 613, [0xb85f40, 0xe0a868]);
  b.spawn({ id: 'mesa', name: 'Red Kite Mesa', p: top, yaw: face, desc: 'Off the top of the butte, down the slickrock and into the slot.', isle: 'mesa', order: 93 });
  pier(b, I, { to: top, yaw: face, label: 'Rope hoist' });
}

function shell(b) {
  const I = byId.shell, skin = { c: 0x6f8f6a, mat: MAT.PLAIN, surf: SURF.SOFT }, dark = { c: 0x23301f, mat: MAT.PLAIN, solid: false };
  terrain(b, I);
  b.at(I.x, 0, I.z, 0, () => {
    // the head asleep on the sand to the east, four flippers, a stub of a tail
    const spot = { c: 0x4f7255, mat: MAT.PLAIN, solid: false }, lid = { c: 0x17220f, mat: MAT.PLAIN, solid: false };
    b.tube([[60, -5, 0], [72, -1, 0], [84, 0.6, 0]], 6.2, skin, { seg: 12, caps: false });
    egg(b, 95, 2.4, 0, 13.5, 9, 11, skin, 20, 12); egg(b, 106, 0.2, 0, 6.5, 4.4, 6.2, { c: 0xc9bd7a, mat: MAT.PLAIN, surf: SURF.SOFT }, 14, 8);   // and a beak
    for (const s of [-1, 1]) {
      // shut eyes: a heavy lid with three lashes under it
      egg(b, 99, 6.4, s * 8.6, 4.2, 2.6, 2.4, { ...skin, solid: false }, 12, 7);
      b.tube([[95.6, 5.2, s * 10.6], [99.2, 4.2, s * 11.2], [102.6, 5.2, s * 9.8]], 0.55, lid, { seg: 5 });
      for (const [x, z] of [[97, 11], [99.4, 11.3], [101.6, 10.6]]) b.tube([[x, 4.6, s * z], [x + 0.5, 2.8, s * (z + 0.7)]], 0.26, lid, { seg: 4 });
      egg(b, 112, 1.6, s * 2.2, 0.7, 0.55, 0.7, lid, 7, 5);
      for (const [x, y, z, r] of [[90, 10.4, 4, 2], [97, 10.9, 2, 1.4], [86, 9, 7, 1.5]]) egg(b, x, y, s * z, r, 0.7, r, spot, 8, 4);
      for (const [fx, fz, yaw, len] of [[54, 66, -42, 24], [-50, 66, 44, 19]]) b.at(fx, -3.6, s * fz, s * yaw, () => {
        egg(b, 0, 0, -len * 0.25, 8.5, 2.8, len * 0.62, skin, 14, 6); egg(b, s * 2.2 * Math.sign(fx), -0.3, len * 0.42, 5.2, 2.1, len * 0.58, skin, 12, 6);
        for (const [x, z, r] of [[0, -8, 2.6], [2, -1, 2], [-1, 6, 1.6], [1, 12, 1.2]]) egg(b, x, 2.5 - Math.abs(z) * 0.05, z, r, 0.55, r, spot, 7, 4);
      });
    }
    b.tube([[96, -0.6, -10.4], [105, -1.2, -6], [112.4, -1.2, 0], [105, -1.2, 6], [96, -0.6, 10.4]], 0.42, lid, { seg: 4 });
    egg(b, -68, -3, 0, 12, 3, 4.6, skin, 10, 6);
    // a rim to grind, broken where the neck comes out and at the head of the landing
    const q = 0.84, ring = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * TAU; return [Math.cos(a) * SHELL.x * q, domeY(q) + 0.12, Math.sin(a) * SHELL.z * q]; });
    for (let i = 0; i < 72; i++) { if (i % 12 > 7) continue; const seg = [ring[i], ring[i + 1]]; b.coping(seg, seg.map((p) => { const l = Math.hypot(p[0], p[2]) || 1; return [-p[0] / l, -p[2] / l]; }), { c: 0xf4e2a8, r: 0.1 }); }
  });
  // a tree grown on its back, and puff bushes where the plates meet
  stand(b, I, -12, 14, 0, () => {
    b.tube([[0, -0.6, 0], [1.4, 5, 0.6], [0.4, 10, 2], [2.6, 14, 1.4]], 0.9, { c: 0x8a6a4a, mat: MAT.WOOD, surf: SURF.NORIDE }, { seg: 8, caps: false });
    b.grid(16, 4, (u, v) => { const a = u * TAU, t = v * Math.PI / 2; return [2.6 + Math.sin(a) * Math.cos(t) * 10, 13.4 + Math.sin(t) * 3.4, 1.4 + Math.cos(a) * Math.cos(t) * 10]; }, { c: 0xff8ab0, mat: MAT.LEAF, solid: false, aux: 60 }, { closeU: true, up: (p) => [p[0] - 2.6, p[1] - 12, p[2] - 1.4] });
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; b.tube([[2.6 + Math.cos(a) * 9, 13.5, 1.4 + Math.sin(a) * 9], [2.6 + Math.cos(a) * 9.6, 10 - (k % 3), 1.4 + Math.sin(a) * 9.6]], 0.1, { c: 0xe8b8d0, mat: MAT.PLAIN, solid: false }, { seg: 3, caps: false }); blob(b, 2.6 + Math.cos(a) * 9.6, 9.6 - (k % 3), 1.4 + Math.sin(a) * 9.6, 0.55, 0xffd23f, k, 1, 5, 3); }
  });
  let seed = 2100;
  const clear = [landing(I), [-12, 14, 11], [0, -2, 9]];
  scatter(b, I, 34, 401, { lo: -3.6, flat: 1.1, clear, edge: 12 }, (x, y, z, r) => b.with({ detail: true }, () => { for (let k = 0; k < 3; k++) { const h = r.range(0.7, 2.6); b.at((k - 1) * 0.8, 0, (k % 2) * 0.7, () => puff(b, h, r.range(0.35, 0.75), 0x7a9a5a, [0xff6f91, 0x8ae0c0, 0xffd166, 0xc9a0ff][seed % 4], seed++)); } }));
  const top = [I.x, ground(I, 0, -2) + 0.1, I.z - 2];
  b.spawn({ id: 'shell', name: 'Shellback Summit', p: top, yaw: 90, desc: 'An island that breathes. Roll down the shell towards its nose.', isle: 'shell', order: 94 });
  pier(b, I, { to: top, yaw: 90, label: 'Turtle taxi' });
}

function glim(b) {
  const I = byId.glim, HUE = [0xff6ad5, 0x35f0e0, 0x9a7aff, 0xfff06a, 0x6ab8ff];
  terrain(b, I);
  b.at(I.x, 0, I.z, 0, () => {
    // the geode: a bowl with a bright rim to grind and points of light in the bottom
    const line = Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return [Math.cos(a) * GEODE, GEODE_RIM + 0.12, Math.sin(a) * GEODE]; });
    for (let i = 0; i < 48; i++) { const seg = [line[i], line[i + 1]]; b.coping(seg, seg.map((p) => [-p[0] / GEODE, -p[2] / GEODE]), { c: HUE[(i / 6 | 0) % 5], r: 0.1 }); }
    for (let k = 0; k < 14; k++) { const a = k * 2.4, d = 2 + (k % 5) * 2.2, y = GEODE_RIM - 8.4 * (1 - (d / GEODE) ** 2); shard(b, Math.cos(a) * d, y, Math.sin(a) * d, 0.5 + (k % 3) * 0.25, 0.14, 0, 0, { c: HUE[k % 5], mat: MAT.GLOW, detail: true }, 4); }
    b.glow({ p: [0, 1, 0], c: 0x59f0d8, r: 7, day: true, pool: 0 });
  });
  // five great crystals that can be seen from the city, and a crop of little ones
  [[-48, -40, 36, 0], [52, -44, 26, 1], [-58, 34, 24, 2], [20, 62, 31, 3], [-6, -66, 21, 4]].forEach(([x, z, h, n]) => stand(b, I, x, z, n * 55, () => {
    shard(b, 0, 0, 0, h, h * 0.13, h * 0.16, h * 0.08, { c: HUE[n], mat: MAT.PAINT }, 6);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + n; shard(b, Math.cos(a) * h * 0.17, 0, Math.sin(a) * h * 0.17, h * (0.22 + (k % 3) * 0.1), h * 0.05, Math.cos(a) * h * 0.1, Math.sin(a) * h * 0.1, { c: HUE[(n + k + 1) % 5], mat: k % 2 ? MAT.GLOW : MAT.PAINT }, 5); }
    b.cyl(0, -0.5, 0, h * 0.11, h * 0.6, h * 0.08, 6, { vis: false }); b.glow({ p: [h * 0.12, h * 0.8, h * 0.06], c: HUE[n], r: h * 0.12, day: true, pool: 0 });
  }));
  let seed = 3100;
  const clear = [landing(I), [0, 0, GEODE + 7], [-48, -40, 14], [52, -44, 12], [-58, 34, 12], [20, 62, 13], [-6, -66, 11]];
  scatter(b, I, 46, 403, { lo: -3.6, flat: 1, clear, edge: 14 }, (x, y, z, r) => b.with({ detail: true }, () => { const c = HUE[seed++ % 5]; for (let k = 0; k < 3; k++) shard(b, r.range(-0.8, 0.8), 0, r.range(-0.8, 0.8), r.range(0.7, 3.2), r.range(0.18, 0.4), r.range(-0.7, 0.7), r.range(-0.7, 0.7), { c, mat: k ? MAT.PAINT : MAT.GLOW }, 4); }));
  scatter(b, I, 22, 405, { lo: -3.6, flat: 0.8, clear, edge: 18 }, (x, y, z, r) => b.with({ detail: true }, () => { const h = r.range(2.4, 5.4), c = HUE[seed++ % 5]; b.tube([[0, -0.3, 0], [0.5, h * 0.7, 0], [1.3, h, 0], [1.9, h - 0.5, 0]], 0.09, { c: 0x8ad8c8, mat: MAT.PLAIN, solid: false }, { seg: 4, caps: false }); egg(b, 1.9, h - 0.95, 0, 0.42, 0.52, 0.42, { c, mat: MAT.GLOW, solid: false }, 7, 5); }));
  const rim = [I.x - GEODE - 1.4, GEODE_RIM + 0.08, I.z];
  b.spawn({ id: 'glim', name: 'Glimmer Geode', p: rim, yaw: 90, desc: 'A bowl of crystal. Drop in and go round and round.', isle: 'glim', order: 95 });
  pier(b, I, { to: rim, yaw: 90, label: 'Glow lift' });
}

function bones(b) {
  const I = byId.bones, bone = { c: 0xe8e0c8, mat: MAT.CONCRETE, surf: SURF.NORIDE }, dark = { c: 0x2a2430, mat: MAT.PLAIN, solid: false };
  terrain(b, I);
  // a rib cage long enough to skate the length of, with the skull looking out at the far end
  b.at(I.x, 0, I.z, 0, () => {
    const Z = -28, g = -1.6;
    for (let i = 0; i < 9; i++) {
      const x = -46 + i * 10, k = 0.62 + 0.38 * Math.sin(Math.PI * (i + 1) / 10);
      egg(b, x - 1.2, g + 0.2, Z + 9.4 * k, 1.6, 0.9, 1.6, { ...bone, solid: false }, 7, 4); egg(b, x - 1.2, g + 0.2, Z - 9.4 * k, 1.6, 0.9, 1.6, { ...bone, solid: false }, 7, 4);
      for (const s of [-1, 1]) b.tube([[x, g - 1, Z + s * 9.4 * k], [x, g + 6 * k, Z + s * 10.6 * k], [x - 0.6, g + 12 * k, Z + s * 7.4 * k], [x - 1.2, g + 15 * k, Z + s * 2.6 * k], [x - 1.2, g + 15.4 * k, Z]], 1.15 * k + 0.2, bone, { seg: 7, caps: false });
      egg(b, x - 1.2, g + 15.6 * k, Z, 2.4, 1.3, 1.5, { ...bone, solid: false }, 8, 5);
    }
    egg(b, 56, g + 3.4, Z, 9, 6, 7, { ...bone, surf: SURF.CONCRETE }, 16, 10);
    for (const s of [-1, 1]) { egg(b, 59, g + 5.4, Z + s * 5.7, 2.2, 1.9, 1.5, dark, 8, 6); b.tube([[58, g + 1, Z + s * 5.4], [68, g + 0.6, Z + s * 3.4], [77, g + 1.6, Z + s * 0.6]], 1.9, bone, { seg: 8 }); for (let k = 0; k < 6; k++) b.cyl(62 + k * 2.6, g + 1, Z + s * (4.6 - k * 0.66), 0.42, g + 3.8 - k * 0.14, 0.04, 5, { ...bone, solid: false }, { cap: false }); }
    egg(b, -58, g + 1.4, Z, 3, 1.6, 2.4, bone, 8, 5); egg(b, -66, g + 0.8, Z + 1, 2, 1.1, 1.6, bone, 8, 5);
    // half a pipe made out of an old boat
    b.channel(frames(spline([[-52, g + 0.5, 32], [-26, g + 0.5, 28], [0, g + 0.5, 32], [26, g + 0.5, 36], [48, g + 0.5, 32]], 2.5)), { w: 6, R: 4.6, h: 3, deck: 1.5, skirt: 3.2, style: { c: 0xb9976a, mat: MAT.PAINT, surf: SURF.PAINT }, deckStyle: { c: 0x8a6a48, mat: MAT.WOOD, surf: SURF.WOOD }, wallStyle: { c: 0x6b4a32, mat: MAT.WOOD, surf: SURF.NORIDE }, guide: 0.3 });
  });
  let seed = 4100;
  const clear = [landing(I), [-4, 32, 20], [-44, 32, 18], [42, 32, 18], [2, -28, 14], [-40, -28, 14], [40, -28, 14], [66, -28, 16]];
  scatter(b, I, 40, 407, { lo: -3.6, flat: 0.8, clear, edge: 16 }, (x, y, z, r) => b.with({ detail: true }, () => {
    const h = r.range(1.2, 3.6), c = [0xf1ead8, 0xe0d0b8, 0xd9b8b0][seed++ % 3], w = { c, mat: MAT.PLAIN, solid: false };
    b.tube([[0, -0.3, 0], [0.2, h * 0.5, 0], [-0.3, h, 0.2]], 0.13, w, { seg: 4 }); for (let k = 0; k < 3; k++) { const y0 = h * (0.25 + k * 0.22), a = k * 2.3 + r() * 2; b.tube([[0.1, y0, 0], [Math.cos(a) * 0.8, y0 + 0.5, Math.sin(a) * 0.8], [Math.cos(a) * 1.1, y0 + 1.1, Math.sin(a) * 1.1]], 0.08, w, { seg: 3 }); }
  }));
  scatter(b, I, 16, 409, { lo: -3.6, flat: 0.8, clear, edge: 20 }, (x, y, z, r) => b.with({ detail: true }, () => { const R = r.range(0.7, 1.5); for (let k = 0; k < 6; k++) { const q = k * 1.05; b.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return [Math.cos(a) * Math.cos(q) * R, R + Math.sin(a) * R, Math.cos(a) * Math.sin(q) * R]; }), 0.045, { c: 0x9a7a48, mat: MAT.PLAIN, solid: false }, { seg: 3, caps: false }); } }));
  const start = [I.x - 50, -1.0, I.z + 32];
  b.spawn({ id: 'bones', name: 'The Boneyard', p: start, yaw: 101, desc: 'A boat-shaped half pipe, and ribs to skate under.', isle: 'bones', order: 96 });
  pier(b, I, { to: start, yaw: 101, label: 'Gull line' });
}

/** [x, z, radius, height above the water]. None sits on the straight run from town to Frostpeak's jetty. */
export const BERGS = [[-1490, 2060, 34, 30], [-1210, 2350, 18, 12], [-960, 2150, 26, 24], [-700, 2420, 12, 8], [-520, 2040, 20, 17], [-330, 2300, 30, 36], [-160, 2120, 10, 6], [300, 2180, 24, 20], [430, 2440, 14, 10], [640, 2010, 16, 9], [820, 2290, 38, 42], [1060, 2130, 12, 7], [1240, 2420, 22, 18], [1450, 2080, 28, 27], [1700, 2320, 15, 11], [-1650, 2300, 14, 9], [1930, 2150, 20, 14], [-60, 2500, 9, 6],
  [820, 2470, 11, 30], [420, 2160, 15, 34], [1760, 2140, 18, 13], [1000, 2020, 16, 27], [1220, 2040, 22, 26], [1600, 2250, 24, 42], [750, 2190, 12, 35], [290, 2050, 13, 15], [-20, 2340, 13, 35],
  [-1070, 2440, 18, 20], [1940, 2390, 25, 39], [1060, 2420, 33, 26], [-1190, 2140, 31, 15], [510, 2500, 13, 19], [-270, 2460, 17, 37], [230, 2430, 31, 12], [1210, 2320, 11, 20], [-1040, 2310, 32, 31]];
/** Columns of rock standing in the sea off an island: somewhere for a boat to have trouble. */
function seaStacks(b, I, n, seed, [low, high]) {
  const r = rng(seed), J = jetty(I);
  for (let i = 0; i < n; i++) {
    let a = (i + r() * 0.6) / n * TAU; if (Math.abs(Math.atan2(Math.sin(a - J.a), Math.cos(a - J.a))) < 0.34) a += 0.7;      // never across the way in
    const out = r.range(34, 96), big = r.range(3.5, 8), tall = r.range(6, 26), [x, z] = along(I, a, isleRadius(I, a) + out);
    b.cyl(x, -34, z, big * 1.5, -5, big, 8, { c: low, mat: MAT.ROCK, surf: SURF.ROCK }, { cap: false });
    b.cyl(x, -5, z, big, -6 + tall * 0.6, big * 0.62, 8, { c: low, mat: MAT.ROCK, surf: SURF.ROCK }, { cap: false });
    b.cyl(x, -6 + tall * 0.6, z, big * 0.66, -6 + tall, big * 0.4, 7, { c: high, mat: MAT.ROCK, surf: SURF.ROCK });
  }
}

function falls(b) {
  const I = byId.falls, at = (x, z) => [x - I.x, z - I.z];
  terrain(b, I);
  const r = rng(4040), stone = (c) => ({ c, mat: MAT.ROCK, surf: SURF.NORIDE });
  // rocks in every rapid, always leaving a way through on one side or the other
  STREAM.slice(0, -1).forEach((q, i) => {
    const p = STREAM[i + 1], dx = p.x - q.x, dz = p.z - q.z, len = Math.hypot(dx, dz); if (q.name || p.name || len < 14 || q.y - p.y > 4) return;
    for (let s = 7, k = i; s < len - 5; s += 11, k++) { const t = s / len, side = (k % 2 ? 1 : -1) * r.range(0.3, 0.6), hw = lerp(q.hw, p.hw, t), y = lerp(q.y, p.y, t), x = q.x + dx * t - dz / len * hw * side, z = q.z + dz * t + dx / len * hw * side, big = r.range(0.8, 1.35);
      egg(b, x, y - 0.15, z, big, big * 0.85, big * 1.1, stone(k % 3 ? 0x56646a : 0x6f7d74), 7, 5); }
  });
  // red flags either side of the lip of every drop
  for (const D of DROPS_AT) { const q = STREAM[D.i], p = STREAM[D.i + 1], l = Math.hypot(p.x - q.x, p.z - q.z) || 1, sx = -(p.z - q.z) / l, sz = (p.x - q.x) / l;
    for (const sg of [1, -1]) { const x = q.x + sx * sg * (q.hw + 3.5), z = q.z + sz * sg * (q.hw + 3.5); b.at(x, ground(I, ...at(x, z)), z, 0, () => flag(b, { h: 6, colors: [0xd4213c, PAL.white, 0xd4213c] })); }
    b.glow({ p: [D.x, D.foot + 2, D.z], c: 0xbfeaff, r: 3, pool: 0 }); }
  // a rope bridge over the gorge, below the Cauldron
  { const q = STREAM[11], p = STREAM[12], mx = (q.x + p.x) / 2, mz = (q.z + p.z) / 2, yaw = Math.atan2(-(p.z - q.z), p.x - q.x), half = (q.hw + p.hw) / 2 + 7, y = Math.max((q.y + p.y) / 2 + 2.6, ground(I, ...at(mx + Math.sin(yaw) * half, mz + Math.cos(yaw) * half)) + 0.4, ground(I, ...at(mx - Math.sin(yaw) * half, mz - Math.cos(yaw) * half)) + 0.4);      // its length runs across the river: (sin yaw, cos yaw)
    b.at(mx, y, mz, yaw * 180 / Math.PI, () => { b.box(-1.3, -0.25, -half, 1.3, 0, half, { c: 0x9a6f47, mat: MAT.WOOD, surf: SURF.WOOD }, { grind: 'xX' }); for (const sg of [-1.3, 1.3]) for (let z = -half; z <= half + 0.1; z += half / 3) b.cyl(sg, -0.25, z, 0.09, 1.3, 0.09, 5, { c: 0x6d4c33, mat: MAT.WOOD, solid: false }); }); }
  // the put-in: planks down to the Spring, a hut and the board with the rules
  stand(b, I, -22, -78, 0, () => {
    const wall = { c: 0x9a5b3d, mat: MAT.WOOD, surf: SURF.WOOD }, roof = { c: 0x2bb8b0, mat: MAT.WOOD, surf: SURF.WOOD };
    b.box(-9, 0, -7, -3, 3, -1, wall); for (const sg of [1, -1]) b.leaf([[-6 + sg * 3.8, 2.7, -7.8], [-6, 5.4, -7.8], [-6, 5.4, -0.2], [-6 + sg * 3.8, 2.7, -0.2]], roof);
    b.at(-2, 0, 6, -40, () => b.sign({ text: 'PUT IN HERE\nThree big drops. Hold on', w: 5.4, h: 2, style: { bg: '#f6ecd6', fg: '#26222e', border: '#25c0b7', font: 'block' }, res: 0.5 }));
  });
  b.box(I.x - 9, 62.05, I.z - 75, I.x + 1, 62.3, I.z - 71.5, { c: 0xb98a5c, mat: MAT.WOOD, surf: SURF.WOOD });
  // the jungle: tall palms, giant ferns, boulders, and lantern mushrooms where the spray keeps everything wet
  let seed = 1700; const keep = [landing(I), [-22, -78, 20]];
  scatter(b, I, 190, 701, { lo: -3, hi: 86, flat: 1.1, clear: keep, dry: true, edge: 18 }, (x, y, z, q) => b.with({ detail: true }, () => { if (q() < 0.55) pine(b, { h: q.range(7, 15), seed: seed++, c: q() < 0.5 ? 0x1f7a44 : 0x3a8f3c }); else palm(b, { h: q.range(6, 12), seed: seed++ }); }));
  scatter(b, I, 120, 703, { lo: -3, hi: 90, flat: 1.3, clear: keep, dry: true, edge: 16 }, (x, y, z, q) => b.with({ detail: true }, () => { const h = q.range(1.4, 3.4); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; b.leaf([[0, 0.1, 0], [Math.cos(a - 0.22) * h * 0.6, h * 0.66, Math.sin(a - 0.22) * h * 0.6], [Math.cos(a) * h * 1.3, h * 0.42, Math.sin(a) * h * 1.3], [Math.cos(a + 0.22) * h * 0.6, h * 0.66, Math.sin(a + 0.22) * h * 0.6]], { c: k % 2 ? 0x3fae52 : 0x2c8a4a, mat: MAT.LEAF, solid: false }); } }));
  scatter(b, I, 60, 705, { lo: -3, hi: 100, flat: 1.8, clear: keep, dry: true, edge: 14 }, (x, y, z, q) => rock(b, { r: q.range(0.8, 3), seed: seed++, c: 0x66706a, solid: false }));
  scatter(b, I, 26, 707, { lo: 0, hi: 60, flat: 0.8, clear: keep, dry: true }, (x, y, z, q) => b.with({ detail: true }, () => lantern(b, q.range(2.5, 6), q.range(1.2, 2.4), [0xff6f91, 0x35e0d0, 0xffd166][seed % 3], seed++)));
  seaStacks(b, I, 9, 617, [0x55615c, 0x3f8a52]);
  const put = [I.x - 18, ground(I, -18, -75), I.z - 75];
  b.spawn({ id: 'falls', name: 'Tumblewater', p: put, yaw: 90, desc: 'A kayak, one river and three big drops into deep pools.', isle: 'falls', order: 97 });
  pier(b, I, { to: put, yaw: 90, label: 'Porter’s rope' });
}

/** The Drake Passage: ice that has come up from further south and has nowhere to be. Solid, as ice is. */
function drake(b) {
  for (const [i, [x, z, R, H]] of BERGS.entries()) {
    const q = rng(i * 311 + 7), white = { c: 0xeaf6ff, mat: MAT.SAND, surf: SURF.ROCK }, blue = { c: 0x86cdf0, mat: MAT.PAINT, surf: SURF.ROCK }, n = 7 + i % 3;
    const hoop = (k, y, off) => Array.from({ length: n }, (_, j) => { const a = TAU * (j + off) / n, r = R * k * (0.72 + q() * 0.5); return [x + Math.cos(a) * r, y + (q() - 0.5) * H * 0.14, z + Math.sin(a) * r]; });
    const rings = [hoop(0.95, -13, 0), hoop(1.06, -5.6, 0.3), hoop(0.82, -6 + H * 0.45, 0), hoop(0.42, -6 + H * (0.7 + q() * 0.3), 0.4)];
    for (let k = 0; k < 3; k++) for (let j = 0; j < n; j++) { const a = rings[k], c = rings[k + 1], m = (j + 1) % n, st = k === 0 || (j + k + i) % 5 === 0 ? blue : white; b.poly([a[j], c[j], a[m]], st); b.poly([a[m], c[j], c[m]], st); }
    b.poly([...rings[3]].reverse(), white);
  }
}

/** The potato farm: see world/spud.js. */
function spud(b) { spudFarm(b, byId.spud, { terrain, ground, pier, scatter, landing }); }
/** The far north: see world/north.js. */
function north(b) {
  northTown(b, byId.north, { terrain, ground, pier, scatter, landing });
  const R = runOf(byId.north);
  chute(b, byId.north, R, { c: 0x66626c, mat: MAT.ASPHALT, surf: SURF.ASPHALT }, { c: 0x8a9a5a, mat: MAT.GRASS, surf: SURF.GRASS }, PAL.steelCoping);
}

export function build(b) {
  for (const f of [frost, moss, ember, mesa, shell, glim, bones, falls, north, spud, drake]) f(b);
  for (const I of ISLES) { const R = I.r * 1.18; b.zone({ name: I.name, sub: I.tribe ? `Home of ${I.tribe}` : I.sub, box: [I.x - R, -12, I.z - R, I.x + R, 420, I.z + R] }); }
}
