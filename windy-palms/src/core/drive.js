// At the wheel: up is gas, sideways steers, down brakes and then backs up. A tap makes the springs jump, and yes, it floats.
//
// `p` is the ground under the middle of the car. o.sp: metres a second forwards, o.wheel: steering -1 left to 1 right, o.roll: left side up (radians).
import { v3, set, copy, clamp, clamp01, lerp, damp, wrapPi } from './math.js';
import { solid } from './foot.js';
import { leave } from './ride.js';

export const TOP = 27, HOP = 5.6, AXLE = 1.45;                  // m/s flat out, m/s straight up from the springs, metres from the middle to either axle
const G = 13, TRACK = 0.78, STEP_UP = 0.55, FLOAT = 0.42, FALL = 24, EJECT = 24.5, R = 0.86, WADE = 6;

/** Thrown out: the car stays, the driver flies on. */
export function eject(s, why, speed) { leave(s); s.foot = null; s._bail(why, speed); }

/** Everything else on wheels and rails: bounce off it. nose: how far the ends reach. */
export function bump(s, ends, r, up) {
  const { p, v, f, w } = s; for (const e of ends) {
    const x = p[0] + f[0] * e, z = p[2] + f[2] * e, b = w.boxHit(x, p[1] + up, z, r); if (!b) continue;
    const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c, px = b.hx + r - Math.abs(lx), pz = b.hz + r - Math.abs(lz), side = px < pz, k = Math.sign(side ? lx : lz) || 1, nx = side ? c * k : sn * k, nz = side ? -sn * k : c * k, out = Math.min(0.2, side ? px : pz);
    p[0] += nx * out; p[2] += nz * out; const rel = (v[0] - b.vx) * nx + (v[2] - b.vz) * nz; if (rel >= 0) continue; v[0] -= nx * rel * 1.25; v[2] -= nz * rel * 1.25; if (rel < -4) { s.emit('crash', { speed: -rel, kind: b.kind }); s.squashV -= 2; if (rel < -EJECT - 6) { eject(s, 'traffic', -rel); return; } }
  }
}

export function drive(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.16; inp.jump = false; } else o.tap -= dt;
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), m = Math.min(1, Math.hypot(x, y)), back = y < -0.35 && -y > Math.abs(x) * 0.6, gas = m < 0.14 ? 0 : back ? -Math.min(1, -y * 1.15) : clamp01((m - 0.1) / 0.8), free = o.air > 0, wy = w.waterAt(p[0], p[2]), wet = !free && p[1] < wy - 0.12;
  o.wheel += (x - o.wheel) * damp(8, dt); let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs;
  // steer: less lock the faster it goes, and a little authority even in the air
  const lock = lerp(0.62, 0.085, clamp01(Math.abs(sp) / TOP) ** 0.6), rate = free ? -o.wheel * 1.1 : clamp(sp * Math.tan(-o.wheel * lock) / (AXLE * 2), -2.2, 2.2) * (wet ? 1.7 : 1); o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; let lat = v[0] * cs - v[2] * sn;
  if (!free) {
    const top = wet ? WADE : TOP; if (gas > 0) { const want = top * gas; sp += sp < -0.3 ? 20 * dt : sp < want ? Math.min(want - sp, lerp(11.5, 3.4, clamp01(sp / TOP)) * dt) : -Math.min(sp - want, (wet ? 9 : 3) * dt); } else if (gas < 0) sp += sp > 0.4 ? -21 * dt : sp > gas * 8 ? -8 * dt : 0; else sp -= clamp(sp, -(wet ? 6 : 4.5) * dt, (wet ? 6 : 4.5) * dt);
    if (Math.abs(o.grade) > 0.03) sp -= G * Math.sin(o.grade) * (gas || Math.abs(o.grade) > 0.3 ? 0.75 : 0) * dt; if (Math.abs(o.roll) > 0.28) lat -= G * Math.sin(o.roll) * dt;
    const grip = (wet ? 6 : Math.abs(o.wheel) > 0.75 && sp > 11 ? 10.5 : 19) * dt, d = clamp(lat, -grip, grip); lat -= d; sp += Math.sign(sp) * Math.abs(d) * 0.3 * (gas > 0 ? 1 : 0);
  }
  o.skid = !free && !wet && (Math.abs(lat) > 2.4 || gas < 0 && sp > 6) ? 1 : 0; v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat; p[0] += v[0] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 5, B[2] - 5); p[2] = clamp(p[2], B[1] + 5, B[3] - 5);

  // bumpers and doors
  const v0 = Math.hypot(v[0], v[2]), t0 = Math.tan(o.grade); for (const e of [1.72, 0, -1.72]) { _hs[0] = STEP_UP + R + e * t0; solid(s, R, _hs, 0, 0, sn * e, cs * e); }
  const lost = v0 - Math.hypot(v[0], v[2]); if (lost > 4.5) { s.emit('crash', { speed: lost }); s.squashV -= 2.5; if (lost > EJECT) return eject(s, 'wall', lost); const k = -0.22 * lost / (v0 || 1); v[0] += sn * sp * k; v[2] += cs * sp * k; }
  sp = v[0] * sn + v[2] * cs;

  // four wheels feel for the ground; the car stands on what is under its middle
  const feel = (a, b) => (w.raycast(p[0] + cs * b + sn * a, p[1] + 1.15, p[2] - sn * b + cs * a, 0, -1, 0, 2.3, _h) && _h.y - p[1] < STEP_UP + 0.15 && _h.ny > 0.35 ? _h.y : NaN), avg = (a, b) => (a === a ? (b === b ? (a + b) / 2 : a) : b);
  const fl = feel(AXLE, TRACK), fr = feel(AXLE, -TRACK), rl = feel(-AXLE, TRACK), rr = feel(-AXLE, -TRACK), mid = feel(0, 0), surf = _h.surf, F = avg(fl, fr), K = avg(rl, rr), L = avg(fl, rl), Q = avg(fr, rr), both = F === F && K === K; let g = mid === mid ? (both ? Math.max((F + K) / 2, mid - 0.12) : mid) : both && Math.abs(F - K) < 1 ? (F + K) / 2 : -Infinity, grade = both ? Math.atan2(F - K, AXLE * 2) : F === F ? Math.atan2(F - (mid === mid ? mid : F), AXLE) : K === K ? Math.atan2((mid === mid ? mid : K) - K, AXLE) : 0, roll = L === L && Q === Q ? Math.atan2(L - Q, TRACK * 2) : 0;
  const afloat = wy - FLOAT > g; if (afloat) { g = wy - FLOAT; grade = 0.02 * Math.sin(o.t * 1.7) + 0.012 * sp; roll = 0.025 * Math.sin(o.t * 1.3 + 1); }
  if (o.tap > 0 && o.air < 0.12 && !o.jumped) { v[1] = Math.max(v[1], 0) + HOP * (afloat ? 0.8 : 1); o.air = Math.max(o.air, 1e-3); o.jumped = true; o.tap = 0; o.peak = p[1]; o.from = p[1]; o.kick = 0.2; s.squashV += 2; s.emit('carHop', { speed: Math.abs(sp), wet: afloat }); }
  const vg = afloat ? 0 : sp * Math.tan(grade), y0 = p[1], was = o.air > 0; v[1] -= G * (s.grav || 1) * dt; const ny = y0 + v[1] * dt;
  if (g > -1e3 && (ny <= g + 0.002 || !was && ny - g < 0.3 && v[1] - vg < 1.7) && !(o.jumped && v[1] > 0.5 && ny > g)) {
    const hard = Math.max(0, vg - v[1]), t = o.air; if (afloat && was && v[1] < -3) s.emit('dive', { speed: -v[1], p: v3(p[0], wy, p[2]), v: v3(...v), horse: true, car: true });
    p[1] = g; if (Math.abs(g - y0 - vg * dt) > 0.025 && !was) s.off[1] -= g - y0 - vg * dt; v[1] = vg; o.air = 0; o.jumped = false; if (!afloat && mid === mid) s.surf = surf;
    if (was && t > 0.12) { s.squashV -= Math.min(5, hard * 0.35); s.emit('carLand', { speed: hard, surf: s.surf, height: Math.max(0, (o.peak ?? g) - g), dist: Math.hypot(p[0] - (o.x0 ?? p[0]), p[2] - (o.z0 ?? p[2])), wet: afloat }); if (hard > FALL && !afloat) return eject(s, 'fall', hard); } o.peak = undefined;
  } else {
    if (!was || o.peak === undefined) { o.peak = y0; o.x0 = p[0]; o.z0 = p[2]; } o.air = Math.max(o.air, 1e-4) + dt; p[1] = ny; o.peak = Math.max(o.peak, ny); if (v[1] > 0 && w.raycast(p[0], p[1] + 0.9, p[2], 0, 1, 0, 1, _h)) { v[1] = 0; p[1] = Math.min(p[1], _h.y - 1.9); }
  }

  // sheet metal follows the road, leans out of bends and lifts its nose after a hop
  const fly = o.air > 0, k = damp(fly ? 2.5 : 13, dt); o.kick = (o.kick || 0) * Math.exp(-3.4 * dt); o.grade += ((fly ? clamp(v[1] * 0.028, -0.42, 0.42) + o.kick : grade) - o.grade) * k; o.roll += ((fly ? 0 : roll + clamp(rate * sp * 0.0042, -0.09, 0.09)) - o.roll) * k;
  const c = Math.cos(o.grade), t = Math.sin(o.grade), a = Math.cos(o.roll), b = Math.sin(o.roll); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); o.sp = sp; s.airT = o.air; copy(h.p, p); h.yaw = o.yaw;
  if (!fly && !afloat && Math.abs(grade) + Math.abs(roll) < 0.12 && (s.safeT += dt) > 0.6 && !w.boxHit(p[0], p[1] + 0.5, p[2], 2)) { set(_f, sn, 0, cs); s.keep(p, _f, true); }
}
const _h = {}, _hs = [0], _f = [0, 0, 1];
