// The islands round about: a snow mountain, a giant forest, a volcano and red-rock country. Each is a heightfield on a
// wheel of spokes, with whatever makes it itself built on top: real ground, so all of it can be skated and walked.
import { MAT, SURF, PAL } from './materials.js';
import { ISLES, isleRadius, shelf, jetty, along } from './isle.js';
import { mixCol, shade, spline, frames, track, circle } from './kit.js';
import { blob, flag } from './props.js';
import { pine, rock } from './parks/hills/bits.js';
import { fbm2, noise2, clamp, clamp01, lerp, smoothstep, rng, TAU } from '../core/math.js';

const byId = Object.fromEntries(ISLES.map((I) => [I.id, I]));

// ------------------------------------------------------------------------------------------------ how high the land is

const cone = (d, R, high, power) => high * Math.pow(clamp01(1 - d / R), power);
const PEAK = [0, -40], CRATER = 38, RIM_Y = -3.2 + cone(CRATER, 204, 105, 1.35), BOWL = 17;
const BUTTES = [{ x: 40, z: -50, r: 34, h: 42 }, { x: -60, z: -100, r: 22, h: 28 }, { x: 122, z: 42, r: 18, h: 34 }, { x: -20, z: 128, r: 13, h: 22 }, { x: 92, z: -122, r: 11, h: 46 }];

const HEIGHT = {
  frost(x, z) {
    const d = Math.hypot(x - PEAK[0], z - PEAK[1]);
    let h = Math.min(150, -3.2 + cone(d, 230, 200, 1.6));
    h = Math.max(h, -3.2 + cone(Math.hypot(x + 118, z + 62), 112, 92, 1.3));
    return h + (fbm2(x / 55, z / 55, 4) - 0.5) * 24 * clamp01((d - 38) / 40) * clamp01(h / 30);
  },
  moss(x, z, d) {
    const knoll = Math.max(0, 1 - ((x - 80) ** 2 + (z + 70) ** 2) / 95 ** 2);
    return -3.2 + 8.5 * clamp01((250 - d) / 140) + 26 * knoll * knoll + (fbm2(x / 45, z / 45, 3) - 0.5) * 6;
  },
  ember(x, z, d) {
    if (d < CRATER) return RIM_Y - BOWL * (1 - (d / CRATER) ** 2);
    return -3.2 + cone(d, 204, 105, 1.35) + (fbm2(x / 30, z / 30, 4) - 0.5) * 10 * smoothstep(CRATER + 6, CRATER + 30, d);
  },
  mesa(x, z) { return 3.4 + (fbm2(x / 60, z / 60, 3) - 0.5) * 4; },
};

/** Places levelled for somebody to live on: x, z from the island's middle, radius, height. */
const FLATS = {
  frost: [{ x: 92, z: 112, r: 32, y: 12 }],
  moss: [{ x: -20, z: 15, r: 46, y: 5 }],
  ember: [{ x: 122, z: 62, r: 30, y: 15 }],
  mesa: [{ x: -84, z: 56, r: 36, y: 4 }],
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
  let y = lerp(-6.3 + 3.1 * clamp01(inland / 26), h, smoothstep(22, 68, inland));
  const R = runOf(I);
  if (R && !R.perched) {
    const c = Math.cos(R.a), n = Math.sin(R.a), s = (x - R.x) * c + (z - R.z) * n, side = Math.abs(-(x - R.x) * n + (z - R.z) * c);
    if (s > R.from - 5 && s < R.to - 6) y = lerp(y, R.y(s) - R.sink, 1 - smoothstep(R.half + 9, R.half + 28, side));
  }
  if (I.id === 'mesa' && x > -90 && x < 60 && z > -10 && z < 210) y = lerp(y, 3.55, 1 - smoothstep(12, 24, slotDist(x, z)));
  return y;
}
/** The same at a point of the world. */
export const groundOn = (id, x, z) => ground(byId[id], x - byId[id].x, z - byId[id].z);

/** Where the life of each island is (world x, z) and what else it needs to know. */
export const SITES = (() => {
  const w = (id, x, z) => [byId[id].x + x, byId[id].z + z];
  return {
    frost: { folk: [[...w('frost', 92, 112), 26], [...w('frost', 4, -56), 10]], goat: [[...w('frost', -70, 45), 38], [...w('frost', 70, -10), 30]], penguin: [[...w('frost', -110, 150), 26]] },
    moss: { folk: [[...w('moss', -20, 34), 24], [...w('moss', 10, -10), 16]], deer: [[...w('moss', -80, -60), 45], [...w('moss', 60, 80), 40]], frog: [[...w('moss', 70, 20), 30], [...w('moss', -110, 70), 30]], fireflies: [...w('moss', -20, 15), 90] },
    ember: { folk: [[...w('ember', 122, 62), 24]], tortoise: [[...w('ember', 90, 130), 40], [...w('ember', -30, 140), 40]], crab: [[...w('ember', 175, 100), 28], [...w('ember', 40, 205), 26]], lava: { p: [byId.ember.x, RIM_Y - BOWL + 0.15, byId.ember.z], r: 9 }, smoke: [byId.ember.x, RIM_Y + 4, byId.ember.z] },
    mesa: { folk: [[...w('mesa', -84, 56), 28]], llama: [[...w('mesa', -100, -20), 35], [...w('mesa', 80, 100), 35]], strider: [[...w('mesa', 40, 30), 34], [...w('mesa', -60, 140), 30]], mills: [[...w('mesa', 112, 96), 0.4], [...w('mesa', -132, -44), -0.9], [...w('mesa', -110, 118), 2.3]] },
  };
})();

// ------------------------------------------------------------------------------------------------ the ground itself

const SPOKES = 112, IN = 32, OUT = [5, 25, 75, 132];
const COLOUR = {
  frost(x, y, z, ny, t) { let c = mixCol(0xf4f8ff, 0xcadcf4, smoothstep(0.45, 0.65, fbm2(x / 30, z / 30, 3))); c = mixCol(c, 0x6b7385, clamp01((0.76 - ny) * 5)); return y < -2.6 ? mixCol(c, 0xaab2bd, smoothstep(-2.6, -4, y)) : shade(c, 0.96 + t * 0.08); },
  moss(x, y, z, ny, t) { let c = mixCol(0x4f8a3a, 0x2c5a2c, smoothstep(0.42, 0.62, fbm2(x / 26, z / 26, 3))); c = mixCol(c, 0x6a4c32, clamp01((0.8 - ny) * 5) + smoothstep(0.66, 0.76, fbm2(x / 14 + 9, z / 14, 2)) * 0.45); return mixCol(shade(c, 0.9 + t * 0.2), PAL.sand, smoothstep(-2.4, -3.8, y)); },
  ember(x, y, z, ny, t) { let c = mixCol(0x4a3c40, 0x6a5552, smoothstep(0.4, 0.66, fbm2(x / 28, z / 28, 3))); c = mixCol(c, 0x8a3b2c, smoothstep(40, 80, y) * smoothstep(0.45, 0.7, fbm2(x / 15 + 3, z / 15, 3))); return mixCol(shade(c, 0.88 + t * 0.24), 0x2b272c, smoothstep(-1.6, -3.4, y)); },
  mesa(x, y, z, ny, t) { let c = mixCol(0xd2874f, 0xc06a44, smoothstep(0.42, 0.6, fbm2(x / 34, z / 34, 3))); c = mixCol(c, 0xe3b877, smoothstep(0.58, 0.72, fbm2(x / 18 + 5, z / 18, 2))); return mixCol(shade(c, 0.93 + t * 0.14), 0xf2d6a0, smoothstep(-1.8, -3.6, y)); },
};
const GROUND = { frost: [MAT.SAND, SURF.SOFT], moss: [MAT.GRASS, SURF.GRASS], ember: [MAT.SAND, SURF.ROCK], mesa: [MAT.SAND, SURF.ROCK] };

function terrain(b, I) {
  const P = [], N = [], C = [], rows = IN + OUT.length + 1;
  for (let i = 0; i < SPOKES; i++) {
    const a = i / SPOKES * TAU, R = isleRadius(I, a);
    for (let k = 0; k < rows; k++) {
      const d = k <= IN ? R * k / IN : R + OUT[k - IN - 1], x = Math.cos(a) * d, z = Math.sin(a) * d, y = k <= IN ? ground(I, x, z) : shelf(OUT[k - IN - 1]);
      let n = [0, 1, 0];
      if (k <= IN) { const e = 2.2, nx = ground(I, x - e, z) - ground(I, x + e, z), nz = ground(I, x, z - e) - ground(I, x, z + e), l = Math.hypot(nx, 2 * e, nz); n = [nx / l, 2 * e / l, nz / l]; }
      else { const m = 0.3; n = [Math.cos(a) * m, 1, Math.sin(a) * m]; const l = Math.hypot(...n); n = n.map((v) => v / l); }
      P.push([I.x + x, y, I.z + z]); N.push(n); C.push(y < -8 ? mixCol(0x9a8f6a, 0x16323c, smoothstep(-8, -50, y)) : COLOUR[I.id](x, y, z, n[1], noise2(x / 8 + 3, z / 8)));
    }
  }
  const [mat, surf] = GROUND[I.id], made = new Map();
  const vert = (i, k, S) => { const id = i * rows + k; let v = made.get(id); if (v === undefined) { const p = P[id], n = N[id]; v = b.vert(p[0], p[1], p[2], n[0], n[1], n[2], p[0], p[2], { ...S, c: C[id] }, 1); made.set(id, v); } return v; };
  // one material an island, so the corners of a triangle always agree; only what it does underfoot differs
  const soil = b._s({ mat, surf }), sand = b._s({ mat, surf: SURF.SAND }), steep = b._s({ mat, surf: SURF.ROCK });
  for (let i = 0; i < SPOKES; i++) {
    const j = (i + 1) % SPOKES;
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
    b.sign({ text: `${I.name.toUpperCase()}\nHome of ${I.tribe}`, w: 6.4, h: 2.2, style: { bg: '#f6ecd6', fg: '#26222e', border: '#ff4f8b', font: 'block' }, res: 0.5 });
  });
  if (lift) { const p = along(I, J.a, J.from + 7); b.lift({ p: [p[0], -5.1, p[1]], r: 1.6, to: lift.to, yaw: lift.yaw, label: lift.label }); }
}

/** A spot to put things on the ground of I. x, z from its middle; fn draws round the origin. */
const stand = (b, I, x, z, yaw, fn, sink = 0) => b.at(I.x + x, ground(I, x, z) - sink, I.z + z, yaw, fn);

/** Scatter n things over an island, keeping off homes, runs and paths. fn(x, y, z, r) draws one. */
function scatter(b, I, n, seed, { lo = -1.5, hi = 200, clear = [], flat = 0.7, edge = 34 }, fn) {
  const r = rng(seed), R = runOf(I); let made = 0;
  for (let t = 0; t < n * 8 && made < n; t++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (isleRadius(I, a) - edge), x = Math.cos(a) * d, z = Math.sin(a) * d, y = ground(I, x, z);
    if (y < lo || y > hi) continue;
    if (FLATS[I.id].some((f) => Math.hypot(x - f.x, z - f.z) < f.r + 5) || clear.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
    if (R) { const c = Math.cos(R.a), sn = Math.sin(R.a), s = (x - R.x) * c + (z - R.z) * sn, side = Math.abs(-(x - R.x) * sn + (z - R.z) * c); if (s > R.from - 8 && s < R.to + 8 && side < R.half + 9) continue; }
    const e = 2, slope = Math.hypot(ground(I, x + e, z) - y, ground(I, x, z + e) - y) / e; if (slope > flat) continue;
    b.at(I.x + x, y, I.z + z, r() * 360, () => fn(x, y, z, r)); made++;
  }
}

// ------------------------------------------------------------------------------------------------ each island

function frost(b) {
  const I = byId.frost, R = runOf(I);
  terrain(b, I);
  chute(b, I, R, { c: 0xbfe3ff, mat: MAT.PAINT, surf: SURF.PAINT }, { c: 0x8fb6dd, mat: MAT.SAND, surf: SURF.ROCK }, 0xff4f8b);
  // pines up to the snow line, each with a cap of snow
  let seed = 500;
  scatter(b, I, 190, 77, { hi: 88, flat: 0.95 }, (x, y, z, r) => { const h = r.range(5, 11); pine(b, { h, seed: seed++, c: 0x2f5a4c }); b.cyl(0, h * 0.82, 0, h * 0.09, h * 1.04, 0.02, 7, { c: 0xf4f8ff, mat: MAT.PLAIN, solid: false }, { cap: false }); });
  scatter(b, I, 46, 79, { lo: 20, hi: 140, flat: 1.6 }, (x, y, z, r) => rock(b, { r: r.range(1.2, 3.4), seed: seed++, c: 0x7b8294, solid: false }));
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
  const clear = [...BUTTES.map((q) => [q.x, q.z, q.r + 7]), ...SLOT.filter((_, i) => i % 6 === 0).map((p) => [p[0], p[2], 14])];
  scatter(b, I, 70, 301, { flat: 0.4, clear }, (x, y, z, r) => {
    const h = r.range(2.6, 5.6), green = { c: 0x5f8a55, mat: MAT.PLAIN, solid: false };
    b.cyl(0, -0.3, 0, 0.36, h, 0.3, 7, green);
    for (const [sg, k] of [[1, 0.45], [-1, 0.6]]) if (r() < 0.75) b.tube([[0, h * k, 0], [sg * 0.9, h * k, 0], [sg * 0.9, h * k + r.range(0.7, 1.6), 0]], 0.2, green, { seg: 5 });
  });
  scatter(b, I, 60, 303, { flat: 1, clear, edge: 16 }, (x, y, z, r) => rock(b, { r: r.range(0.6, 2.4), seed: seed++, c: 0xb86a48, solid: false }));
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
  // windmill towers: the sails turn elsewhere
  for (const [wx, wz, face] of SITES.mesa.mills) b.at(wx, ground(I, wx - I.x, wz - I.z), wz, face * 180 / Math.PI, () => {
    b.cyl(0, -0.5, 0, 2.2, 13, 1.1, 8, { c: 0xf3e3c3, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { cap: false }); b.cyl(0, 13, 0, 1.5, 15, 0.1, 8, { c: 0xc3322b, mat: MAT.PLAIN, surf: SURF.NORIDE }, { cap: false });
  });
  const q = BUTTES[0], y = HEIGHT.mesa(q.x, q.z) + q.h + 0.05, c = Math.cos(MESA_WAY), s = Math.sin(MESA_WAY), top = [I.x + q.x + c * (q.r - 13), y, I.z + q.z + s * (q.r - 13)], face = Math.atan2(c, s) * 180 / Math.PI;
  for (const a of [0.9, 2.3, -0.9, -2.3]) b.at(I.x + q.x + Math.cos(MESA_WAY + a) * 27, y, I.z + q.z + Math.sin(MESA_WAY + a) * 27, 0, () => flag(b, { h: 6, colors: [PAL.hotPink, PAL.white, PAL.tangerine] }));
  b.spawn({ id: 'mesa', name: 'Red Kite Mesa', p: top, yaw: face, desc: 'Off the top of the butte, down the slickrock and into the slot.', isle: 'mesa', order: 93 });
  pier(b, I, { to: top, yaw: face, label: 'Rope hoist' });
}

export function build(b) {
  for (const f of [frost, moss, ember, mesa]) f(b);
  for (const I of ISLES) { const R = I.r * 1.18; b.zone({ name: I.name, sub: `Home of ${I.tribe}`, box: [I.x - R, -12, I.z - R, I.x + R, 420, I.z + R] }); }
}
