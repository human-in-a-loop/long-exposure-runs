// The two CTA lines. The Blue Line runs over the sea on stilts, round the western islands to Northreach; the Red Line
// leaves the other side of town, goes down into a glass tunnel under the sea and comes up at the potato farm, far away.
// Each is one track and one train that goes there and back. Plain numbers here, so the stations, the trains and the
// tunnel agree; the stilts, platforms and ramps are drawn into the world by build() at the bottom.
import { smoothstep, lerp } from '../core/math.js';
import { MAT, SURF, PAL } from './materials.js';
import { ink, inkWidth } from '../life/letters.js';

/** Height of the platforms and train floors over the rail. */
export const FLOOR = 0.7;
/**
 * Each station: where the middle of the platform is beside the track, which way the line runs there, and where its ramp
 * comes ashore. Each line: its stations in order, and the points it is led through between them (via[i] leads from i to i + 1).
 */
export const LINES = [
  {
    id: 'blue', name: 'Blue Line', color: 0x1877c9, speed: 34, deep: 0,
    stations: [
      { name: 'Windy Palms', sub: 'Blue Line, to the islands', at: [-420, -180], tan: [0, -1], foot: [-343, -180] },
      { name: 'Mossgrove', sub: 'Home of the Fernfolk', at: [-915, -330], tan: [0, -1], foot: [-990, -322] },
      { name: 'Tumblewater', sub: 'One river, all the way down', at: [-725, -1895], tan: [-0.707, -0.707], foot: [-664, -1950] },
      { name: 'Northreach', sub: 'Port Sunflower. End of the line', at: [-3, -3575], tan: [0.72, -0.694], foot: [52, -3640] },
    ],
    via: [[[-456, -285], [-570, -292], [-800, -215]], [[-905, -620], [-810, -1120], [-650, -1620]], [[-890, -2100], [-900, -2600], [-600, -3100], [-170, -3410]]],
  },
  {
    id: 'red', name: 'Red Line', color: 0xd4213c, speed: 46, deep: -30,
    stations: [
      { name: 'Windy Palms East', sub: 'Red Line, under the sea', at: [716, 212], tan: [0.79, 0.613], foot: [640, 188] },
      { name: 'Spudmore', sub: 'Potatoes. Far, far away', at: [3612, 2496], tan: [0.816, 0.578], foot: [3639, 2515] },
    ],
    via: [[[913.5, 365], [985, 420.5], [1420, 660], [2200, 1180], [3000, 2000]]],
  },
];
const HALT = 34;                                                  // metres of straight track either side of a station's middle

/** The track of a line as points every few metres: { x, y, z, s (metres from the start) }, and where along it each station is. */
export function track(L) {
  const P = [], halts = [];
  L.stations.forEach((st, i) => {
    const [x, z] = st.at, [tx, tz] = st.tan;
    P.push([x - tx * HALT, z - tz * HALT]); halts.push(P.length); P.push([x, z], [x + tx * HALT, z + tz * HALT]);
    for (const q of L.via[i] || []) P.push(q);
  });
  const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))], pts = [];
  let s = 0, last = null; const stops = [];
  const add = (x, z) => { if (last) { const d = Math.hypot(x - last[0], z - last[1]); if (d < 0.05) return; s += d; } last = [x, z]; pts.push({ x, z, y: 0, s }); };
  for (let i = 0; i + 1 < P.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    // straight through the stations, a smooth curve everywhere else
    const flat = halts.some((h) => i >= h - 1 && i <= h), m1 = [(c[0] - a[0]) / 6, (c[1] - a[1]) / 6], m2 = [(d[0] - b[0]) / 6, (d[1] - b[1]) / 6];
    const k = Math.min(1, Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.45 / Math.max(1e-6, Math.hypot(...m1), Math.hypot(...m2)));
    for (let j = 0; j <= n; j++) {
      const t = j / n, u = 1 - t;
      if (flat) add(lerp(b[0], c[0], t), lerp(b[1], c[1], t));
      else add(u * u * u * b[0] + 3 * u * u * t * (b[0] + m1[0] * k) + 3 * u * t * t * (c[0] - m2[0] * k) + t * t * t * c[0], u * u * u * b[1] + 3 * u * u * t * (b[1] + m1[1] * k) + 3 * u * t * t * (c[1] - m2[1] * k) + t * t * t * c[1]);
      if (j === n && halts.includes(i + 1)) stops.push(s);
    }
  }
  // the tunnelling line goes down once it is clear of the first station, and comes up before the last
  if (L.deep) { const a = stops[0], b = stops[stops.length - 1]; for (const p of pts) p.y = L.deep * Math.min(smoothstep(a + 70, a + 330, p.s), smoothstep(b - 70, b - 330, p.s)); }
  return { pts, stops, length: s };
}
export const TRACKS = LINES.map(track);

/** The point s metres along a track: sets out = { x, y, z, tx, ty, tz (which way it heads) }. */
export function pointAt(T, s, out = {}) {
  const P = T.pts; let lo = 0, hi = P.length - 1; s = Math.max(0, Math.min(T.length, s));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], t = (s - a.s) / (b.s - a.s || 1), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1;
  out.x = a.x + dx * t; out.y = a.y + dy * t; out.z = a.z + dz * t; out.tx = dx / l; out.ty = dy / l; out.tz = dz / l; return out;
}

/** Which side of the track a station's platform is on: the unit vector from the track towards it. */
export function side(st) { const [tx, tz] = st.tan, n = [-tz, tx], k = (st.foot[0] - st.at[0]) * n[0] + (st.foot[1] - st.at[1]) * n[1] >= 0 ? 1 : -1; return [n[0] * k, n[1] * k]; }
/** The middle of the platform, where you stand to get on. */
export function platform(st, along = 0, out = 4.3) { const n = side(st); return [st.at[0] + st.tan[0] * along + n[0] * out, FLOOR, st.at[1] + st.tan[1] * along + n[1] * out]; }
/** The height of the beach where each ramp lands. */
export const SHORE = -3.6;

/**
 * A name board in block letters cut from flat pieces (the sign sheet is full), readable from both sides. Stands on y = 0,
 * centred on x, facing along z. px: metres to a letter's pixel.
 */
export function board(b, text, px, c) {
  const w = inkWidth(text) * px + 0.6, h = 7 * px + 0.4, paint = { c: 0xffffff, mat: MAT.PAINT, surf: SURF.NORIDE, solid: false };
  b.box(-w / 2, 0, -0.04, w / 2, h, 0.04, { c, mat: MAT.PAINT, surf: SURF.NORIDE, solid: false }, { faces: 'xXYzZy' });
  for (const side of [-1, 1]) ink(text, (u0, u1, v0, v1) => {
    const x0 = side * (u0 * px - inkWidth(text) * px / 2), x1 = side * (u1 * px - inkWidth(text) * px / 2), top = h - 0.2 - v0 * px, low = h - 0.2 - v1 * px, z = side * 0.055;
    b.leaf([[x0, low, z], [x1, low, z], [x1, top, z], [x0, top, z]], paint);
  });
}

/** Stilts and track where it runs above the water, and the stations. */
export function build(b) {
  const steel = { c: 0x6d7885, mat: MAT.METAL, surf: SURF.METAL }, leg = { c: 0x4c5660, mat: MAT.METAL, solid: false }, q = {}, r = {};
  LINES.forEach((L, li) => {
    const T = TRACKS[li];
    for (let s = 0; s < T.length; s += 9) {
      const a = pointAt(T, s, q), c = pointAt(T, Math.min(T.length, s + 9), r); if (a.y < -4 && c.y < -4) continue;
      const nx = -a.tz, nz = a.tx, mx = -c.tz, mz = c.tx, W = 2;
      const corner = (p, ux, uz, k, dy) => [p.x + ux * k, p.y + dy, p.z + uz * k];
      b.quad(corner(a, nx, nz, -W, -0.22), corner(a, nx, nz, W, -0.22), corner(c, mx, mz, W, -0.22), corner(c, mx, mz, -W, -0.22), steel);
      for (const k of [-W, W]) b.quad(corner(a, nx, nz, k, -0.22), corner(c, mx, mz, k, -0.22), corner(c, mx, mz, k, -0.75), corner(a, nx, nz, k, -0.75), { ...steel, c: L.color, mat: MAT.PAINT, solid: false });
      for (const k of [-0.72, 0.72]) b.quad(corner(a, nx, nz, k - 0.07, -0.1), corner(a, nx, nz, k + 0.07, -0.1), corner(c, mx, mz, k + 0.07, -0.1), corner(c, mx, mz, k - 0.07, -0.1), { c: 0xd8dde2, mat: MAT.CHROME, solid: false });
      if (Math.round(s / 9) % 3 === 0 && a.y > -3) for (const k of [-1.4, 1.4]) b.cyl(a.x + nx * k, a.y - 17, a.z + nz * k, 0.32, a.y - 0.3, 0.3, 6, leg, { cap: false });
    }
    L.stations.forEach((st, si) => station(b, L, st, si));
  });
}
function station(b, L, st, si) {
  const n = side(st), [tx, tz] = st.tan, wood = { c: 0xb9a084, mat: MAT.WOOD, surf: SURF.WOOD }, P = (along, out, y = FLOOR) => [st.at[0] + tx * along + n[0] * out, y, st.at[1] + tz * along + n[1] * out];
  const slab = (s0, s1, o0, o1, y0, y1, style) => {
    const c = [P(s0, o0, y1), P(s1, o0, y1), P(s1, o1, y1), P(s0, o1, y1)], d = c.map((p) => [p[0], y0, p[2]]);
    // either way round, the top faces up
    const up = (c[1][2] - c[0][2]) * (c[3][0] - c[0][0]) - (c[1][0] - c[0][0]) * (c[3][2] - c[0][2]) > 0, o = up ? [0, 1, 2, 3] : [0, 3, 2, 1];
    b.quad(...o.map((i) => c[i]), style); b.quad(...[...o].reverse().map((i) => d[i]), style);
    for (let i = 0; i < 4; i++) { const k = o[i], m = o[(i + 1) % 4]; b.quad(c[m], c[k], d[k], d[m], style); }
  };
  slab(-22, 22, 1.75, 7, FLOOR - 0.35, FLOOR, wood);
  slab(-22, 22, 1.75, 2.05, FLOOR, FLOOR + 0.012, { c: PAL.laneYellow, mat: MAT.PAINT, solid: false });
  for (const s of [-19, -6, 7, 20]) for (const o of [2.4, 6.4]) { const p = P(s, o); b.cyl(p[0], -18, p[2], 0.28, FLOOR - 0.3, 0.26, 6, { c: 0x4c5660, mat: MAT.METAL, solid: false }, { cap: false }); }
  // a roof over the middle, on posts, and a board with the name in the line's colour
  for (const s of [-10, 10]) { const p = P(s, 6.2); b.cyl(p[0], FLOOR, p[2], 0.12, FLOOR + 3.3, 0.12, 8, { c: 0x2a2f38, mat: MAT.METAL }, { cap: false }); }
  slab(-13, 13, 2.6, 6.8, FLOOR + 3.3, FLOOR + 3.5, { c: L.color, mat: MAT.PAINT, solid: false });
  const yaw = Math.atan2(-n[0], -n[1]) * 180 / Math.PI, m = P(0, 6.75);
  b.at(m[0], FLOOR + 1.55, m[2], yaw, () => board(b, st.name.toUpperCase(), 0.1, L.color));
  b.at(P(-15, 5.6)[0], FLOOR, P(-15, 5.6)[2], Math.atan2(tx, tz) * 180 / Math.PI, () => b.ledge({ w: 0.7, h: 0.45, len: 4, style: { c: L.color, mat: MAT.PAINT } }));
  // the ramp ashore
  const from = P(st.ramp ?? 0, 6.9), to = [st.foot[0], SHORE, st.foot[1]], dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz) || 1, wx = -dz / l * 2.1, wz = dx / l * 2.1;
  const A = [from[0] + wx, from[1], from[2] + wz], B = [from[0] - wx, from[1], from[2] - wz], C = [to[0] - wx, to[1], to[2] - wz], D = [to[0] + wx, to[1], to[2] + wz];
  const up = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]) > 0, deck = up ? [A, B, C, D] : [A, D, C, B];
  b.quad(...deck, wood); b.quad(...[...deck].reverse().map((p) => [p[0], p[1] - 0.25, p[2]]), { ...wood, solid: false });
  for (let k = 1; k * 9 < l; k++) { const t = k * 9 / l; for (const e of [-1, 1]) b.cyl(from[0] + dx * t + wx * e * 0.85, -18, from[2] + dz * t + wz * e * 0.85, 0.22, lerp(from[1], to[1], t) - 0.2, 0.2, 6, { c: 0x5a3f31, mat: MAT.WOOD, solid: false }, { cap: false }); }
}
