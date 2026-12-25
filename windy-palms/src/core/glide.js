// The hang glider: run it off something tall and height turns into distance. Push forward to dive, pull back to slow down and balloon up.
import { set, copy, clamp, damp, wrapPi, v3 } from './math.js';
import { dismount } from './ride.js';
import { eject } from './drive.js';

/** m/s: hands off, flat on the bar, pushed right out, and the fastest run on foot. */
export const TRIM = 16, FAST = 38, SLOW = 11, RUN = 6;
const SPOTS = [[0, 1.2, 0.3, 0.6], [0, 1.9, -0.9, 0.5], [3.6, 2.2, -0.8, 0.3], [-3.6, 2.2, -0.8, 0.3]];      // x (left), y, z, radius: pilot, keel, wingtips
const _h = {}, _s = {}, _g = {}, _f = [0, 0, 1];

function below(s) {
  const { p, w } = s, wy = w.waterAt(p[0], p[2]), hit = w.raycast(p[0], p[1] + 1, p[2], 0, -1, 0, 2400, _h);
  _g.y = Math.max(hit ? _h.y : -1e3, wy); _g.wet = !hit || wy > _h.y; _g.ny = _g.wet ? 1 : _h.ny; _g.surf = _g.wet ? 0 : _h.surf; return _g;
}

/** Out of walls. Returns how hard they were met. */
function walls(s, sn, cs, count) {
  const { p, v, w } = s; let hit = 0;
  for (let k = 0; k < count; k++) {
    const [x, y, z, r] = SPOTS[k]; if (!w.sphere(p[0] + cs * x + sn * z, p[1] + y, p[2] - sn * x + cs * z, r, _s) || _s.y > 0.8 && y < 1.5) continue;
    const d = Math.min(0.3, _s.depth), into = v[0] * _s.x + v[1] * _s.y + v[2] * _s.z; p[0] += _s.x * d; p[1] += _s.y * d; p[2] += _s.z * d;
    if (into < 0) { hit = Math.max(hit, -into); v[0] -= _s.x * into * 1.3; v[1] -= _s.y * into * 1.3; v[2] -= _s.z * into * 1.3; }
  }
  return hit;
}

export function glide(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.2; inp.jump = false; } else o.tap -= dt;
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1); let g = below(s), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), pitch = 0; o.alt = p[1] - g.y;
  if (o.air <= 0) {
    // on foot, the wing on our shoulders
    o.rate += (-x * 2.2 - o.rate) * damp(6, dt); o.yaw = wrapPi(o.yaw + o.rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    const want = y > 0.14 ? y * RUN : y < -0.35 ? -1.5 : 0; o.sp += (want - o.sp) * damp(want ? 1.8 : 4, dt);
    v[0] = sn * o.sp; v[1] = 0; v[2] = cs * o.sp; p[0] += v[0] * dt; p[2] += v[2] * dt; if (walls(s, sn, cs, 2) > 0.5) o.sp *= 0.7; g = below(s);
    if (o.tap > 0) { o.tap = 0; o.air = 1e-3; v[1] = 5.4; p[1] += 0.05; o.sp = Math.max(o.sp, 7.5); s.emit('takeoff', { glider: true, p: v3(...p) }); }
    else if (p[1] - g.y > 0.9) { o.air = 1e-3; v[1] = 0.6; o.sp = Math.max(o.sp, 5); s.emit('takeoff', { glider: true, p: v3(...p) }); }
    else { p[1] = g.y; s.surf = g.surf; if (!g.wet && g.ny > 0.985 && (s.safeT += dt) > 0.6) { set(_f, sn, 0, cs); s.keep(p, _f, true); } }
  } else {
    o.air += dt;
    const want = y > 0.15 ? TRIM + (FAST - TRIM) * y : y < -0.15 ? TRIM + (TRIM - SLOW) * y : TRIM; o.sp += (want - o.sp) * damp(want > o.sp ? 0.9 : 0.6, dt);
    let up = -(1.5 + 0.008 * (o.sp - 13) ** 2 + (y > 0.15 ? 13 * y : 0)); if (y < -0.15 && o.sp > TRIM) up += (o.sp - TRIM) * 0.6; if (o.sp < 9) up -= (9 - o.sp) * 1.1;
    v[1] += (up - v[1]) * damp(2.2, dt); o.rate += (-x * 1.1 - o.rate) * damp(3.5, dt); o.yaw = wrapPi(o.yaw + o.rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    v[0] = sn * o.sp; v[2] = cs * o.sp; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    const B = s.bounds; p[0] = clamp(p[0], B[0] + 8, B[2] - 8); p[2] = clamp(p[2], B[1] + 8, B[3] - 8);
    const hit = walls(s, sn, cs, SPOTS.length);
    if (hit > 8) { s.emit('crash', { speed: hit, air: true }); g = below(s); if (p[1] - g.y > 2.2) { o.alt = p[1] - g.y; dismount(s); } else eject(s, 'wall', hit); return; }
    if (hit > 0) o.sp = Math.max(SLOW, o.sp * 0.92);
    g = below(s);
    if (p[1] <= g.y + 0.02 && v[1] <= 0.4) {
      const down = -v[1]; if (down > 9 || g.ny < 0.8) { p[1] = g.y; eject(s, 'drop', down); return; }
      s.emit('touchdown', { speed: down, glider: true, wet: g.wet, surf: g.surf, p: v3(...p) }); s.squashV -= 1.5; p[1] = g.y; v[1] = 0; o.air = 0; o.sp = Math.min(o.sp, 8); s.surf = g.surf; s.safeT = 0;
    }
    pitch = clamp(Math.atan2(v[1], Math.max(o.sp, 6)) - y * 0.12, -0.7, 0.45);
  }
  o.tilt += (pitch - o.tilt) * damp(4, dt); o.roll += ((o.air > 0 ? clamp(-o.rate * 0.55, -0.6, 0.6) : 0) - o.roll) * damp(4, dt);
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), a = Math.cos(o.roll), b = Math.sin(o.roll);
  set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); s.airT = o.air; copy(h.p, p); h.yaw = o.yaw;
}
