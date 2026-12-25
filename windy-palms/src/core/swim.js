// In the water: float, swim where the thumb points, wade out over a shallow bed, or heave yourself out at a wall.
//
// As on foot, `p` is the point between the feet: a swimmer hangs DEPTH below the surface.
import { v3, set, copy, clamp, clamp01, lerp, damp, smoothstep, wrapPi } from './math.js';
import { aim, solid, climb, afoot } from './foot.js';
import { SURF } from '../world/materials.js';

export const DEPTH = 1.2, SWIM = 3.2;           // metres of leg and body under water; m/s with the thumb pushed all the way
export const HEAVE = 2.8;                       // highest edge, measured from the surface, that a swimmer can climb out over
const SHALLOW = 0.95, DEEP = 1.12, G = 13;

/** The water has the skater's feet or wheels. Decides between wading, swimming on, and going in. True when nothing else should happen this step. */
export function enter(s, wy) {
  const o = s.foot, { p, v, w } = s; if (o && (o.swim || o.climb || o.horse)) return false; const deep = wy - p[1]; if (o && o.air <= 0 && deep < DEEP) return false;
  const bed = w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + SHALLOW, _h); if (o && bed && o.air > 0) return false; if (o && o.air > 0 && deep < 0.25) return false;
  const speed = s.speed, was = !o; if (was) s._quit(); s.emit('dive', { speed, p: v3(p[0], wy, p[2]), v: v3(...v), board: was, drop: Math.max(0, -v[1]) });
  if (was) { const sp = Math.hypot(v[0], v[2]), yaw = sp > 0.6 ? Math.atan2(v[0], v[2]) : Math.atan2(s.f[0] * s.dir, s.f[2] * s.dir); s._snap(() => { s.mode = 'foot'; s.dir = 1; set(s.f, Math.sin(yaw), 0, Math.cos(yaw)); set(s.up, 0, 1, 0); }); s.foot = afoot(); set(s.n, 0, 1, 0); }
  const k = Math.min(1, 6 / Math.max(6, Math.hypot(v[0], v[2]))); v[0] *= k; v[2] *= k; if (bed) { s.foot.air = 1e-3; return true; } s.foot.swim = 1; s.foot.air = 0; s.foot.skid = 0; s.foot.wy = wy; s.foot.tap = 0; s.foot.burst = 0; return true;
}

/** One step in the water. Same thumb as on foot; a tap is a strong stroke, or up and out when there is an edge in front. */
export function swim(s, dt, inp) {
  const { p, v, w, f } = s, o = s.foot; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.2; inp.jump = false; } else o.tap -= dt; if (o.climb) return climb(s, dt);
  const q = w.waterAt(p[0], p[2]); if (q > -1e3) { o.wy = q; o.out = 0; } else if ((o.out = (o.out || 0) + dt) > 0.3) { o.swim = 0; o.air = 1e-3; return; } const wy = o.wy;
  const { x: dx, z: dz, m, go } = aim(inp); if (o.tap > 0 && o.burst < 0.35) { o.burst = 1; o.tap = 0; s.emit('stroke', { big: true, speed: s.speed, p: v3(p[0], wy, p[2]) }); if (go && bank(s, dx, dz)) return; } o.burst = Math.max(0, o.burst - dt * 1.15);
  const want = go ? lerp(0.8, SWIM, smoothstep(0.3, 0.95, m)) : 0, push = o.burst * 2.6, ux = go ? dx : f[0], uz = go ? dz : f[2]; let ax = ux * (want + push) - v[0], az = uz * (want + push) - v[2]; const al = Math.hypot(ax, az), grip = (go || push > 0.2 ? 8 : 2.6) * dt; if (al > grip && al > 0) { ax *= grip / al; az *= grip / al; } v[0] += ax; v[2] += az;
  if (go) { const y = Math.atan2(f[0], f[2]), a = y + wrapPi(Math.atan2(dx, dz) - y) * damp(4.5, dt); set(f, Math.sin(a), 0, Math.cos(a)); }
  p[0] += v[0] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 3, B[2] - 3); p[2] = clamp(p[2], B[1] + 3, B[3] - 3); const wall = solid(s, 0.3, BODY, dx, dz), b = w.boxes.length ? w.boxHit(p[0], wy + 0.2, p[2], 0.45) : null; if (b) { const x = p[0] - b.x, z = p[2] - b.z, l = Math.hypot(x, z) || 1; p[0] += x / l * 0.06; p[2] += z / l * 0.06; } o.press = go && wall > 0.4 ? o.press + dt : 0;

  // up and down: falling in, under for a moment, then bobbing
  const pace = Math.hypot(v[0], v[2]), rest = wy - DEPTH + 0.035 * Math.sin(o.t * 2.1); if (p[1] > rest + 0.3) v[1] -= G * dt; else v[1] += clamp((rest - p[1]) * 15 - v[1] * 5.2, -90, 40) * dt; p[1] += v[1] * dt;
  if (w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + DEPTH + 2.6, _h)) { const y = _h.y; if (y > wy - SHALLOW && v[1] > -3) { o.swim = 0; o.air = 0; o.press = 0; s.off[1] += p[1] - y; p[1] = y; v[1] = 0; set(s.n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; s.emit('wade', {}); return; } if (p[1] < y) { p[1] = y; if (v[1] < 0) v[1] = 0; } }
  if (o.press > 0.12 && bank(s, dx, dz)) return;

  // arms
  const a = o.phase; o.phase = (a + dt * (0.32 + clamp01(pace / SWIM) * 0.62 + o.burst * 0.3)) % 1; if (pace > 0.7) for (const at of [0.04, 0.54]) if (a < at && o.phase >= at) s.emit('stroke', { speed: pace, side: at < 0.5 ? 1 : -1, p: v3(p[0] + f[0] * 0.7, wy, p[2] + f[2] * 0.7) }); s.airT = 0; copy(s.up, UP); copy(s.n, UP);
}
/** Somewhere to stand straight ahead, over an edge the hands can reach: starts the heave. */
function bank(s, dx, dz) {
  const { p, w, v } = s, o = s.foot, wy = o.wy, most = wy + HEAVE; let top = -Infinity;
  for (let d = 0.4; d < 1.9; d += 0.15) {
    const x = p[0] + dx * d, z = p[2] + dz * d; if (!w.raycast(x, most + 0.5, z, 0, -1, 0, HEAVE + 0.5 - 0.1, _h)) { if (top > -1e3) return false; continue; } if (_h.y > most) return false; const y = _h.y; top = Math.max(top, y);
    if (_h.ny < 0.8 || _h.surf === SURF.NORIDE || y < top - 1.3 || w.waterAt(x, z) > y - 0.05) continue; const surf = _h.surf;
    if (w.raycast(x, y + 0.05, z, 0, 1, 0, 1.6, _g) || w.raycast(p[0], wy + 0.1, p[2], 0, 1, 0, top - wy + 0.9, _g) || w.raycast(p[0], top + 0.4, p[2], dx, 0, dz, d + 0.24, _g) || w.sphere(x, y + 0.75, z, 0.2, _s)) continue;
    const h = top - p[1]; o.climb = { a: v3(...p), b: v3(x, y, z), h, t: 0, dur: 0.5 + 0.18 * h, dx, dz, surf, over: top - y }; o.swim = 0; o.air = 0; o.skid = 0; o.press = 0; set(s.f, dx, 0, dz); set(v, 0, 0, 0); s.emit('swimOut', { h: top - wy, surf, p: v3(p[0], wy, p[2]) }); return true;
  }
  return false;
}
const UP = [0, 1, 0], BODY = [0.62, 1.02, 1.42], _h = {}, _g = {}, _s = {};
