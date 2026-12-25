// Where people may be: clear stretches of pavement to walk on, and level places with a view of the skating to stand about on.
// Everything is measured from the finished world, so when somebody moves a ramp the crowd moves with it.
import { BLOCKS, RIVER, BEACH, PIER, KERB, XR, EL, ROADS, ROAD_W, beachY } from '../world/layout.js';
import { rng } from '../core/math.js';

const STEP = 3;

/** Clear stretches to walk on: { ax, az, bx, bz, y, len, a, b } where a and b are links { w, end } to the next stretch round the corner. keep(x, y, z): true where nobody should be. */
export function findWays(world, groundAt, keep = () => false) {
  const ways = [], hit = {}, blocked = (x0, y, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); return !!world.raycast?.(x0, y, z0, (x1 - x0) / l, 0, (z1 - z0) / l, l, hit); };
  /** Longest clear run along a line; h(x, z) is the height the floor should have. */
  const run = (ax, az, bx, bz, h) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / STEP)), at = (i) => [ax + (bx - ax) * i / n, az + (bz - az) * i / n]; let best = null, from = -1, px = 0, py = 0, pz = 0;
    for (let i = 0; i <= n + 1; i++) {
      let ok = i <= n, x, z, y; if (ok) { [x, z] = at(i); const want = h(x, z); y = groundAt(x, z, want + 1.6); ok = Math.abs(y - want) < 0.28 && !keep(x, y, z); if (ok && from >= 0) ok = Math.abs(y - py) < 0.4 && !blocked(px, py + 0.45, pz, x, z) && !blocked(px, py + 1.3, pz, x, z); }
      if (!ok && from >= 0) { if (!best || i - 1 - from > best[1] - best[0]) best = [from, i - 1]; from = -1; } if (ok && from < 0) from = i; px = x; py = y; pz = z;
    }
    if (!best || (best[1] - best[0]) * len / n < 8) return null; const [x0, z0] = at(best[0]), [x1, z1] = at(best[1]); return { ax: x0, az: z0, bx: x1, bz: z1, ya: groundAt(x0, z0, h(x0, z0) + 1.6), yb: groundAt(x1, z1, h(x1, z1) + 1.6), len: Math.hypot(x1 - x0, z1 - z0), full: best[0] === 0 && best[1] === n, a: null, b: null };
  };
  const pick = (lines, h) => { let best = null; for (const l of lines) { const w = run(...l, h); if (w && (!best || w.len > best.len + 4)) best = w; if (best?.full) break; } if (best) ways.push(best); return best; };
  for (const B of BLOCKS) {
    const kerb = () => KERB, side = (k) => pick([1.5, 2.6, 0.8, 3.3].map((o) => { const x0 = B.x0 + o, x1 = B.x1 - o, z0 = B.z0 + o, z1 = B.z1 - o; return [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]][k]; }), kerb), S = [0, 1, 2, 3].map(side);
    for (let k = 0; k < 4; k++) { const p = S[k], q = S[(k + 1) % 4]; if (p && q && p.full && q.full && Math.hypot(p.bx - q.ax, p.bz - q.az) < 3 && !blocked(p.bx, KERB + 0.5, p.bz, q.ax + 1e-3, q.az)) { p.b = { w: q, end: 0 }; q.a = { w: p, end: 1 }; } }
  }
  const flat = (y) => () => y, long = (x0, z0, x1, z1, h, piece = 70) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / piece)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; pick([[x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b]], h); } };
  for (const x of [-301, -298, -293, -290]) { long(x, BEACH.z0 + 4, x, RIVER.z0 - 3, flat(0)); long(x, RIVER.z1 + 3, x, BEACH.z1 - 4, flat(0)); } for (const z of [24.4, 27, 30.5]) for (const s of [-1, 1]) long(RIVER.x0 + 6, z * s, RIVER.x1 - 6, z * s, flat(RIVER.walkY)); for (const z of [PIER.z0 + 4, PIER.z1 - 4, (PIER.z0 + PIER.z1) / 2]) long(PIER.x1, z, PIER.x0 + 5, z, flat(0));
  for (const x of [-311, -322, -340]) { long(x, BEACH.z0 + 6, x, RIVER.z0 - 6, beachY); long(x, RIVER.z1 + 6, x, 44, beachY); long(x, 192, x, BEACH.z1 - 6, beachY); }
  // spectators on the road shoulder beside the big jump and along the rim of the Ditch, clear of both lanes
  long(-268, 286.2, 268, 286.2, flat(0), 60); for (let i = 1; i < XR.length - 1; i++) pick([[XR[i] + 10, 206.3, XR[i + 1] - 10, 206.3]], flat(0));
  return ways;
}

/** Test for the strip every newcomer rolls down first: from behind a start point to 27 m ahead of it, however steeply it falls away. */
export function startLanes(spawns = []) {
  const L = spawns.map((s) => { const a = s.yaw * Math.PI / 180; return { x: s.p[0], y: s.p[1], z: s.p[2], s: Math.sin(a), c: Math.cos(a) }; });
  return (x, y, z, wide = 3) => { for (const l of L) { const dx = x - l.x, dz = z - l.z, f = dx * l.s + dz * l.c; if (f > -5 && f < 27 && Math.abs(dx * l.c - dz * l.s) < wide && y < l.y + 4 && y > l.y - 4 - Math.max(0, f) * 1.2) return true; } return false; };
}

/** Square buckets of points that must stay clear: guide lines, grind edges, flight paths. */
class Busy {
  constructor() { this.m = new Map(); }
  add(x, y, z, r) { const k = Math.floor(x / 4) * 8192 + Math.floor(z / 4); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(x, y, z, r); }
  line(pts, r, closed = false) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(l / 1.2)); for (let k = 0; k <= n; k++) { const t = k / n; this.add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r); } } }
  hits(x, y, z, k0 = 1) { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = this.m.get((i + a) * 8192 + j + b); if (L) for (let k = 0; k < L.length; k += 4) if (Math.abs(L[k + 1] - y) < 3 && (L[k] - x) ** 2 + (L[k + 2] - z) ** 2 < (L[k + 3] * k0) ** 2) return true; } return false; }
}
const mid = (b) => [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];

/** Places to stand and watch: { x, y, z, yaw, home } round every start point (home: its number), beside every named gap and on the decks behind the coping. */
export function findStands({ world, spawns = [], gaps = [], b }, keep = startLanes(spawns)) {
  const out = [], H = {}, R = rng(77), busy = new Busy(); if (!world?.raycast || !world.tri) return out;
  for (const g of b?.guides || []) busy.line(g.pts, Math.min(3, (g.r || 3) * 0.7), g.closed); for (const e of b?.edges || []) busy.line(e.pts, e.kind === 'curb' ? 0.7 : 1.5, e.closed);
  for (const g of gaps) { const p = mid(g.a), q = mid(g.b); p[1] = g.a[1]; q[1] = g.b[1]; busy.line([p, q], 2.8); }
  const boxed = (x, y, z) => gaps.some((g) => [g.a, g.b].some((q) => x > q[0] - 0.8 && x < q[3] + 0.8 && z > q[2] - 0.8 && z < q[5] + 0.8 && y > q[1] - 1.5 && y < q[4] + 1));
  const road = (x, y, z) => y > -1 && y < 0.7 && ROADS.some((r) => { const o = r.axis === 'z' ? x - r.c : z - r.c, t = r.axis === 'z' ? z : x; return Math.abs(o) < ROAD_W / 2 + 0.5 && t > r.a - 8 && t < r.b + 8; }), rails = (x, y, z) => y > 6 && y < 9.5 && Math.abs(Math.max(Math.abs(x), Math.abs(z)) - 120) < EL.halfWidth + 0.5;
  /** Floor under (x, z) a person can stand on, looking down from `from`; null when it is sloping, crowded, low or in the way. */
  const floor = (x, from, z, deep, tight = 1) => {
    if (!world.raycast(x, from, z, 0, -1, 0, deep, H) || H.ny < 0.985 || H.surf === 9) return null; const y = H.y; if (world.waterAt && world.waterAt(x, z) > y - 0.05) return null; if (road(x, y, z) || rails(x, y, z) || keep(x, y, z, 3.4) || boxed(x, y, z) || busy.hits(x, y, z, tight)) return null;
    for (const [i, j] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { if (!world.raycast(x + i, y + 0.5, z + j, 0, -1, 0, 0.8, H) || Math.abs(H.y - y) > 0.07) return null; } for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; if (world.raycast(x, y + 0.55, z, Math.cos(a), 0, Math.sin(a), 0.75, H) || world.raycast(x, y + 1.35, z, Math.cos(a), 0, Math.sin(a), 0.6, H)) return null; }
    return world.raycast(x, y + 0.2, z, 0, 1, 0, 2.1, H) ? null : y;
  };
  const apart = (x, y, z, d) => out.every((o) => Math.abs(o.y - y) > 3 || (o.x - x) ** 2 + (o.z - z) ** 2 > d * d), put = (x, y, z, tx, tz, home) => out.push({ x, y, z, yaw: Math.atan2(tx - x, tz - z) + R.range(-0.3, 0.3), home, who: -1 });
  /** One group: somebody, and often a friend a metre away. */
  const group = (x, y, z, tx, tz, home, n) => { put(x, y, z, tx, tz, home); const a = Math.atan2(tx - x, tz - z); for (const s of [1, -1]) { if (--n <= 0) return; const u = x + Math.cos(a) * s * R.range(0.85, 1.1), w = z - Math.sin(a) * s * R.range(0.85, 1.1), h = floor(u, y + 0.6, w, 1.2); if (h !== null) put(u, h, w, tx, tz, home); } };
  // start points: a loose welcome party either side of the first run, where the camera behind the skater can see their faces
  spawns.forEach((s, i) => {
    const yaw = s.yaw * Math.PI / 180, S = Math.sin(yaw), C = Math.cos(yaw), [sx, sy, sz] = s.p, ex = sx - S * 4, ey = sy + 2.1, ez = sz - C * 4; let n = 0;
    // cramped roofs get a second look with smaller margins; tall runs get another party at the foot, where everybody arrives at full speed
    const tall = world.raycast(sx + S * 40, sy + 2, sz + C * 40, 0, -1, 0, 75, H) && H.y < sy - 12;
    for (const [f0, f1, best, tight, deep] of [[4, 34, 11, 1, 13], [-3, 34, 11, 0.6, 13], [26, 84, 48, 1, 70]]) {
      if (f0 > 20 ? !tall : f0 < 0 && n > 1) continue; const list = []; for (let f = f0; f <= f1; f += 1.7) for (let o = f0 > 20 ? 6 : 3.6; o <= 13; o += 1.5) for (const d of [1, -1]) {
        const g = f + R.range(-0.5, 0.5), q = (o + R.range(-0.4, 0.4)) * d, x = sx + S * g + C * q, z = sz + C * g - S * q, y = floor(x, sy + 5, z, deep + 5, tight); if (y === null) continue;
        if (f0 > 20) { if (y > sy - 12 || !world.raycast(sx + S * g, sy + 2, sz + C * g, 0, -1, 0, deep + 5, H) || Math.abs(H.y - y) > 2.5) continue; }                  // beside the run-out, not under the ramp
        else { const dx = x - ex, dy = y + 1.35 - ey, dz = z - ez, l = Math.hypot(dx, dy, dz); if (world.raycast(ex, ey, ez, dx / l, dy / l, dz / l, l - 0.3, H)) continue; } list.push({ x, y, z, w: Math.abs(g - best) * 0.5 + (o > g * 0.95 ? 6 : 0) + o * (f0 > 20 ? -0.35 : 0.35) + (f0 > 20 ? 0 : Math.abs(y - sy) * 0.6) + R() * 3 });
      }
      list.sort((p, q) => p.w - q.w); let m = 0; for (const q of list) { if (m >= 5) break; if (!apart(q.x, q.y, q.z, 3.4)) continue; group(q.x, q.y, q.z, sx + S * 2, sz + C * 2, i, 1 + Math.floor(R() * 2.6)); m++; n++; }
    }
  });
  // named gaps: somebody has heard about it
  for (const g of gaps) { const t = mid(g.b), f = mid(g.a), vx = t[0] - f[0], vz = t[2] - f[2], l = Math.hypot(vx, vz) || 1; let n = 0; for (let k = 0; k < 22 && n < 2; k++) { const r = R.range(3.4, 8.5) * (k % 2 ? 1 : -1), a = R.range(-0.5, 1.4) * Math.max(l, 5), x = f[0] + vx / l * a + vz / l * r, z = f[2] + vz / l * a - vx / l * r, y = floor(x, Math.max(g.a[4], g.b[4]) + 2, z, 14); if (y === null || !apart(x, y, z, 4.5)) continue; group(x, y, z, t[0], t[2], -1, 1 + Math.floor(R() * 2.4)); n++; } }
  // decks behind the coping: the queue that never drops in
  for (const e of b?.edges || []) { if (e.kind !== 'coping') continue; let s = 4; for (let i = 0; i < e.pts.length - 1; i++) { const p = e.pts[i], q = e.pts[i + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]); for (; s < l; s += 9) { const x = p[0] + (q[0] - p[0]) * s / l, z = p[2] + (q[2] - p[2]) * s / l, y = p[1] + (q[1] - p[1]) * s / l, nx = (q[2] - p[2]) / l, nz = -(q[0] - p[0]) / l; for (const d of [2.4, -2.4, 3.6, -3.6]) { const u = x + nx * d, w = z + nz * d, h = floor(u, y + 1.2, w, 1.6); if (h === null || Math.abs(h - y) > 0.5 || !apart(u, h, w, 5)) continue; group(u, h, w, x, z, -1, 1 + Math.floor(R() * 2)); break; } } s -= l; } }
  return out;
}
