// In a helicopter: one thumb flies forwards, backwards and turns, the other goes up and down. Let go of both and it hangs there.
//
// `p` is under the skids. o.air: seconds off the ground, o.alt: metres above whatever is below, o.spool: the rotor, 0 still to 1.
import { set, copy, clamp, clamp01, damp, wrapPi, v3 } from './math.js';
import { eject } from './drive.js';

export const CRUISE = 27, CLIMB = 10, CEILING = 1750;
/** The higher it is, the faster it climbs and drops: the roofs are a long way up. */
const rush = (y) => 1 + clamp((y - 25) / 50, 0, 5);
const R = [[0, 1.2, 0, 1.05], [0, 2.75, 0, 1.9], [0, 1.45, -2.7, 0.5]], EJECT = 24;      // x, y, z, radius: the bee, its rotor, its tail

/** The ground or the water below, and which of the two. */
function below(s) { const { p, w } = s, wy = w.waterAt(p[0], p[2]), hit = w.raycast(p[0], p[1] + 1, p[2], 0, -1, 0, 2400, _h); _b.y = Math.max(hit ? _h.y : -1e3, wy); _b.wet = !hit || wy > _h.y; _b.ny = _b.wet ? 1 : _h.ny; _b.surf = _b.wet ? 0 : _h.surf; return _b; }

export function fly(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; const tap = inp.jump; inp.jump = false; if (tap) o.tap = 0.5; else o.tap -= dt;
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = clamp((inp.lift || 0) + (o.tap > 0 ? 0.8 : 0), -1, 1), g = below(s); o.spool += (1 - o.spool) * damp(1.6, dt); o.alt = p[1] - g.y;
  if (o.air <= 0) {
    v[0] *= Math.exp(-6 * dt); v[2] *= Math.exp(-6 * dt); v[1] = 0; p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = g.y; s.surf = g.surf; o.rate *= Math.exp(-6 * dt); const k = damp(6, dt); o.tilt -= o.tilt * k; o.roll -= o.roll * k;
    if ((lift > 0.15 || Math.hypot(x, y) > 0.35) && o.spool > 0.62) { o.air = 1e-3; o.rise = true; v[1] = 1.5; s.emit('takeoff', { wet: g.wet, p: v3(...p) }); }
    if (!g.wet && g.ny > 0.985 && (s.safeT += dt) > 0.6) { set(_f, Math.sin(o.yaw), 0, Math.cos(o.yaw)); s.keep(p, _f, true); }
  } else {
    o.air += dt; if (lift < -0.1 || o.alt > 3.6) o.rise = false; let up = (lift > 0 ? lift * CLIMB : lift * 9) * rush(p[1]); if (o.rise && lift < 0.3) up = Math.max(up, 2.6); if (up < 0) up = Math.max(up, -(0.8 + Math.max(0, o.alt) * 1.25)); if (p[1] > CEILING - 100) up = Math.min(up, (CEILING - p[1]) * 0.65);
    v[1] += (up - v[1]) * damp(3.2, dt); o.rate += (-x * 1.7 - o.rate) * damp(4.5, dt); o.yaw = wrapPi(o.yaw + o.rate * dt); const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), F = (y > 0 ? y * CRUISE : y * 10) * clamp01(0.35 + o.alt / 3), q = damp(1.35, dt); v[0] += (sn * F - v[0]) * q; v[2] += (cs * F - v[2]) * q;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 6, B[2] - 6); p[2] = clamp(p[2], B[1] + 6, B[3] - 6);
    const sp = v[0] * sn + v[2] * cs, k = damp(3.2, dt); o.tilt += (clamp(-(F - sp) * 0.016 - sp * 0.0075, -0.5, 0.4) - o.tilt) * k; o.roll += (clamp(-o.rate * (0.08 + Math.abs(sp) * 0.011), -0.55, 0.55) - o.roll) * k;
    let hit = 0; for (const [, ry, rz, r] of R) { if (!w.sphere(p[0] + sn * rz, p[1] + ry, p[2] + cs * rz, r, _s) || _s.y > 0.8 && ry < 2) continue; const d = Math.min(0.3, _s.depth), into = v[0] * _s.x + v[1] * _s.y + v[2] * _s.z; p[0] += _s.x * d; p[1] += _s.y * d; p[2] += _s.z * d; if (into < 0) { hit = Math.max(hit, -into); for (let i = 0; i < 3; i++) v[i] -= [_s.x, _s.y, _s.z][i] * into * 1.4; } }
    if (hit > 4) { s.emit('crash', { speed: hit, air: true }); o.rate += clamp(hit * 0.12, 0, 1.4) * (o.t * 7 % 2 < 1 ? 1 : -1); if (hit > EJECT) { eject(s, 'wall', hit); return; } }
    if (p[1] <= g.y + 0.02 && v[1] <= 0.4) { if (g.ny < 0.84) { v[0] += _h.nx * 9 * dt; v[2] += _h.nz * 9 * dt; p[1] = g.y + 0.02; v[1] = Math.max(0, v[1]); } else { s.emit('touchdown', { speed: -v[1], wet: g.wet, surf: g.surf, p: v3(...p) }); s.squashV -= 1.5; p[1] = g.y; v[1] = 0; o.air = 0; o.rise = false; s.surf = g.surf; s.safeT = 0; } }
  }
  o.sp = Math.hypot(v[0], v[2]); const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), bob = o.air > 0 ? 0.012 * Math.sin(o.t * 1.9) : 0, c = Math.cos(o.tilt + bob), t = Math.sin(o.tilt + bob), a = Math.cos(o.roll), b = Math.sin(o.roll);
  set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); s.airT = o.air; copy(h.p, p); h.yaw = o.yaw;
}
const _h = {}, _s = {}, _b = {}, _f = [0, 0, 1];
