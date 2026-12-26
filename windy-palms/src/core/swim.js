// In the water: float, swim where the thumb points, dive as deep as the sea goes, wade out over a shallow bed, or heave
// yourself out at a wall.
//
// As on foot, `p` is the point between the feet: a swimmer hangs DEPTH below the surface.
import { v3, set, copy, clamp, clamp01, lerp, damp, smoothstep, wrapPi } from './math.js';
import { aim, solid, climb, afoot } from './foot.js';
import { SURF } from '../world/materials.js';
import { CAVE, seabed, caveE, atMouth } from '../world/isle.js';

export const DEPTH = 1.2, SWIM = 3.2;           // metres of leg and body under water; m/s with the thumb pushed all the way
export const HEAVE = 2.8;                       // highest edge, measured from the surface, that a swimmer can climb out over
export const DIVE = 6.5;                        // m/s a diver makes up, down or along; a tap under water is a much harder kick
const LIE = 0.45;                               // how close to the bed a diver can get
const SHALLOW = 0.95, DEEP = 1.12, G = 13;

/** The water has the skater's feet or wheels. Decides between wading, swimming on, and going in. True when nothing else should happen this step. */
export function enter(s, wy) {
  const o = s.foot, { p, v, w } = s; if (o && (o.swim || o.climb || o.horse)) return false; const deep = wy - p[1]; if (o && o.air <= 0 && deep < DEEP) return false;
  const bed = w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + SHALLOW, _h); if (o && bed && o.air > 0) return false; if (o && o.air > 0 && deep < 0.25) return false;
  const speed = s.speed, was = !o; if (was) s._quit(); s.emit('dive', { speed, p: v3(p[0], wy, p[2]), v: v3(...v), board: was, drop: Math.max(0, -v[1]) });
  if (was) { const sp = Math.hypot(v[0], v[2]), yaw = sp > 0.6 ? Math.atan2(v[0], v[2]) : Math.atan2(s.f[0] * s.dir, s.f[2] * s.dir); s._snap(() => { s.mode = 'foot'; s.dir = 1; set(s.f, Math.sin(yaw), 0, Math.cos(yaw)); set(s.up, 0, 1, 0); }); s.foot = afoot(); set(s.n, 0, 1, 0); }
  const k = Math.min(1, 6 / Math.max(6, Math.hypot(v[0], v[2]))); v[0] *= k; v[2] *= k; if (bed) { s.foot.air = 1e-3; return true; } s.foot.swim = 1; s.foot.air = 0; s.foot.skid = 0; s.foot.wy = wy; s.foot.tap = 0; s.foot.burst = 0; s.foot.dive = 0; return true;
}

/** One step in the water. Same thumb as on foot; a tap is a strong stroke, or up and out when there is an edge in front. */
export function swim(s, dt, inp) {
  const { p, v, w, f } = s, o = s.foot; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.2; inp.jump = false; } else o.tap -= dt; if (o.climb) return climb(s, dt);
  const q = w.waterAt(p[0], p[2]); if (q > -1e3) { o.wy = q; o.out = 0; } else if ((o.out = (o.out || 0) + dt) > 0.3) { o.swim = 0; o.air = 1e-3; return; } const wy = o.wy;
  const { x: dx, z: dz, m, go } = aim(inp), lift = clamp(inp.lift || 0, -1, 1), rest = wy - DEPTH + 0.035 * Math.sin(o.t * 2.1);
  // going under: ask for it, or be put there
  if (!o.dive && (lift < -0.2 || p[1] < rest - 3 && v[1] > -1)) { const bed = seabed(p[0], p[2]) + LIE; if (bed < rest - 0.6 || p[1] < rest - 3) { o.dive = 1; if (p[1] > rest - 1) { v[1] = Math.min(v[1], -2.4); s.emit('under', { p: v3(p[0], wy, p[2]) }); } } }
  if (o.tap > 0 && o.burst < 0.35) { o.burst = 1; o.tap = 0; s.emit('stroke', { big: true, speed: s.speed, p: v3(p[0], o.dive ? p[1] + 1 : wy, p[2]) }); if (go && !o.dive && bank(s, dx, dz)) return; } o.burst = Math.max(0, o.burst - dt * (o.dive ? 0.8 : 1.15));
  const top = o.dive ? DIVE : SWIM, want = go ? lerp(0.8, top, smoothstep(0.3, 0.95, m)) : 0, push = o.burst * (o.dive ? 6 : 2.6), flat = Math.hypot(f[0], f[2]) || 1, ux = go ? dx : f[0] / flat, uz = go ? dz : f[2] / flat; let ax = ux * (want + push) - v[0], az = uz * (want + push) - v[2]; const al = Math.hypot(ax, az), grip = (go || push > 0.2 ? 8 : 2.6) * dt; if (al > grip && al > 0) { ax *= grip / al; az *= grip / al; } v[0] += ax; v[2] += az;
  let head = Math.atan2(f[0], f[2]); if (go) { head += wrapPi(Math.atan2(dx, dz) - head) * damp(4.5, dt); set(f, Math.sin(head), 0, Math.cos(head)); }
  const ox = p[0], oy = p[1], oz = p[2], was = caveE(ox, oy + 1, oz);
  p[0] += v[0] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 3, B[2] - 3); p[2] = clamp(p[2], B[1] + 3, B[3] - 3); const wall = solid(s, 0.3, BODY, dx, dz), b = !o.dive && w.boxes.length ? w.boxHit(p[0], wy + 0.2, p[2], 0.45) : null; if (b) { const x = p[0] - b.x, z = p[2] - b.z, l = Math.hypot(x, z) || 1; p[0] += x / l * 0.06; p[2] += z / l * 0.06; } o.press = go && wall > 0.4 && !o.dive ? o.press + dt : 0;
  const pace = Math.hypot(v[0], v[2]);

  if (o.dive) {                                                 // free in the water: hands off and you hang where you are
    v[1] += (lift * DIVE * (1 + o.burst * 0.7) - v[1]) * damp(4, dt); p[1] += v[1] * dt;
    // the walls of the cave: through the door or not at all
    if (!atMouth(p[0], p[1] + 1, p[2])) {
      const now = caveE(p[0], p[1] + 1, p[2]), inner = 1 - 2 / CAVE.r, outer = 1 + 2 / CAVE.r;
      if (was <= inner + 0.02 && now > inner || was >= outer - 0.02 && now < outer) { p[0] = ox; p[1] = now > was ? Math.min(oy, p[1]) : Math.max(oy, p[1]); p[2] = oz; v[0] *= 0.5; v[2] *= 0.5; v[1] = 0; }
    }
    const bed = seabed(p[0], p[2]) + LIE; if (p[1] < bed) { p[1] = Math.min(bed, p[1] + 9 * dt); if (v[1] < 0) v[1] = 0; }
    if (p[1] >= rest && lift > -0.2) { p[1] = rest; o.dive = 0; s.emit('surfaced', { p: v3(p[0], wy, p[2]) }); v[1] = Math.min(v[1], 0.6); }
    else if (p[1] > rest) p[1] = rest;
    if (!o.found && caveE(p[0], p[1] + 1, p[2]) < 0.96) { o.found = true; s.emit('squidCave', {}); }
  } else {                                                      // up and down: falling in, under for a moment, then bobbing
    if (p[1] > rest + 0.3) v[1] -= G * dt; else v[1] += clamp((rest - p[1]) * 15 - v[1] * 5.2, -90, 40) * dt; p[1] += v[1] * dt;
  }
  if ((!o.dive || p[1] > wy - 3.6) && w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + DEPTH + 2.6, _h)) { const y = _h.y; if (y > wy - SHALLOW && v[1] > -3) { o.swim = 0; o.dive = 0; o.air = 0; o.press = 0; s.off[1] += p[1] - y; p[1] = y; v[1] = 0; set(s.n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; set(s.up, 0, 1, 0); set(s.f, Math.sin(head), 0, Math.cos(head)); s.emit('wade', {}); return; } if (p[1] < y) { p[1] = y; if (v[1] < 0) v[1] = 0; } }
  if (o.press > 0.12 && bank(s, dx, dz)) return;

  // arms
  const a = o.phase; o.phase = (a + dt * (0.32 + clamp01(pace / SWIM) * 0.62 + o.burst * 0.3)) % 1; if (!o.dive && pace > 0.7) for (const at of [0.04, 0.54]) if (a < at && o.phase >= at) s.emit('stroke', { speed: pace, side: at < 0.5 ? 1 : -1, p: v3(p[0] + f[0] * 0.7, wy, p[2] + f[2] * 0.7) }); s.airT = 0; copy(s.n, UP);
  // a diver leans the way they are going: head down to dive, up to rise
  const want2 = o.dive ? clamp(Math.atan2(v[1], Math.max(2.5, pace)), -1.15, 1.15) : 0; o.tilt = (o.tilt || 0) + (want2 - (o.tilt || 0)) * damp(5, dt); if (!o.dive && Math.abs(o.tilt) < 0.02) o.tilt = 0;
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), sn = Math.sin(head), cs = Math.cos(head); set(f, sn * c, t, cs * c); set(s.up, -sn * t, c, -cs * t);
}
/** Somewhere to stand straight ahead, over an edge the hands can reach: starts the heave. */
function bank(s, dx, dz) {
  const { p, w, v } = s, o = s.foot, wy = o.wy, most = wy + HEAVE; let top = -Infinity;
  for (let d = 0.4; d < 1.9; d += 0.15) {
    const x = p[0] + dx * d, z = p[2] + dz * d; if (!w.raycast(x, most + 0.5, z, 0, -1, 0, HEAVE + 0.5 - 0.1, _h)) { if (top > -1e3) return false; continue; } if (_h.y > most) return false; const y = _h.y; top = Math.max(top, y);
    if (_h.ny < 0.8 || _h.surf === SURF.NORIDE || y < top - 1.3 || w.waterAt(x, z) > y - 0.05) continue; const surf = _h.surf;
    if (w.raycast(x, y + 0.05, z, 0, 1, 0, 1.6, _g) || w.raycast(p[0], wy + 0.1, p[2], 0, 1, 0, top - wy + 0.9, _g) || w.raycast(p[0], top + 0.4, p[2], dx, 0, dz, d + 0.24, _g) || w.sphere(x, y + 0.75, z, 0.2, _s)) continue;
    const h = top - p[1]; set(s.up, 0, 1, 0); o.tilt = 0; o.climb = { a: v3(...p), b: v3(x, y, z), h, t: 0, dur: 0.5 + 0.18 * h, dx, dz, surf, over: top - y }; o.swim = 0; o.air = 0; o.skid = 0; o.press = 0; set(s.f, dx, 0, dz); set(v, 0, 0, 0); s.emit('swimOut', { h: top - wy, surf, p: v3(p[0], wy, p[2]) }); return true;
  }
  return false;
}
const UP = [0, 1, 0], BODY = [0.62, 1.02, 1.42], _h = {}, _g = {}, _s = {};
