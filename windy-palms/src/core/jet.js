// In the rocket suit: the left thumb goes and turns, the two buttons go up and down, a tap is a kick upwards. Flat out it
// is 200 miles an hour. Let go and it hangs there on its flames.
//
// `p` is under the boots. o.air: seconds off the ground, o.alt: metres above whatever is below, o.sp: metres a second.
import { set, copy, clamp, damp, wrapPi, v3 } from './math.js';

export const TOP = 89.4, CLIMB = 40, CEILING = 1750;        // 89.4 m/s is 200 miles an hour
const HOVER = 0.7;                                          // how far over the water the flames hold you

export function jet(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; const tap = inp.jump; inp.jump = false; if (tap) o.tap = 0.45; else o.tap -= dt;
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = clamp((inp.lift || 0) + (o.tap > 0 ? 0.9 : 0), -1, 1);
  const wy = w.waterAt(p[0], p[2]), hit = w.raycast(p[0], p[1] + 1, p[2], 0, -1, 0, 2400, _h), wet = !hit || wy > _h.y, floor = Math.max(hit ? _h.y : -1e3, wet ? wy + HOVER : -1e3);
  o.alt = p[1] - floor; o.rate += (-x * (1.9 - Math.min(0.8, Math.abs(o.sp || 0) / TOP)) - o.rate) * damp(5, dt); o.yaw = wrapPi(o.yaw + o.rate * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); let fwd = v[0] * sn + v[2] * cs;
  if (o.air <= 0) {                                         // on its own two feet, with something loud on its back
    fwd += (y * 4 - fwd) * damp(8, dt); v[0] = sn * fwd; v[2] = cs * fwd; v[1] = 0; p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = floor; s.surf = hit ? _h.surf : 0; o.sp = fwd;
    if (lift > 0.15) { o.air = 1e-3; v[1] = 12; s.emit('takeoff', { wet, p: v3(...p), jet: true }); }
  } else {
    o.air += dt; const want = y > 0.05 ? y * TOP : y * 16; fwd += clamp(want - fwd, -60 * dt, (y > 0.05 ? 36 : 22) * dt);
    let side = v[0] * cs - v[2] * sn; side *= Math.exp(-3 * dt); v[0] = sn * fwd + cs * side; v[2] = cs * fwd - sn * side;
    v[1] += (lift * CLIMB - v[1]) * damp(3.5, dt);
    // a wall in the way at this speed is not to be stepped through: look along the whole step first
    const step = Math.hypot(v[0], v[1], v[2]) * dt;
    if (step > 0.05) {
      const l = step / dt, dx = v[0] / l, dy = v[1] / l, dz = v[2] / l;
      if (w.raycast(p[0], p[1] + 1, p[2], dx, dy, dz, step + 0.7, _g)) {
        const into = -(v[0] * _g.nx + v[1] * _g.ny + v[2] * _g.nz);
        if (into > 0) { v[0] += _g.nx * into * 1.25; v[1] += _g.ny * into * 1.25; v[2] += _g.nz * into * 1.25; fwd = v[0] * sn + v[2] * cs; if (into > 24 && !(_g.ny > 0.8)) s.emit('crash', { speed: into * 0.5, air: true }); }
      }
    }
    p[0] += v[0] * dt; p[1] = Math.min(CEILING, p[1] + v[1] * dt); p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 6, B[2] - 6); p[2] = clamp(p[2], B[1] + 6, B[3] - 6);
    if (w.sphere(p[0], p[1] + 1, p[2], 0.55, _s)) { const d = Math.min(0.4, _s.depth); p[0] += _s.x * d; p[1] += _s.y * d; p[2] += _s.z * d; }
    if (p[1] <= floor + 0.02 && v[1] <= 0.5) {
      p[1] = floor; v[1] = 0;
      if (!wet && lift <= 0.1 && _h.ny > 0.8) { s.emit('touchdown', { speed: Math.abs(fwd), wet: false, surf: _h.surf }); o.air = 0; fwd = Math.min(fwd, 6); v[0] = sn * fwd; v[2] = cs * fwd; }
    }
    o.sp = fwd;
  }
  // upright in its own frame (the pose lays the rider out flat); it banks into a turn and noses up and down with the climb
  const k = damp(5, dt); o.tilt += ((o.air > 0 ? clamp(Math.atan2(v[1], Math.max(18, Math.abs(fwd))), -0.8, 0.8) : 0) - o.tilt) * k; o.roll += ((o.air > 0 ? clamp(-o.rate * Math.abs(fwd) * 0.012, -0.7, 0.7) : 0) - o.roll) * k;
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), a = Math.cos(o.roll), b = Math.sin(o.roll); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); s.airT = o.air; copy(h.p, p); h.yaw = o.yaw;
}
const _h = {}, _g = {}, _s = {};
