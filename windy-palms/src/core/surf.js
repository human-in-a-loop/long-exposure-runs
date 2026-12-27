// The surfboard. On land it is carried; on the water it is paddled; and when the big wave arrives it is what you ride it
// on. Up on the wave the thumb carves: sideways along the face, forward down it and back up towards the lip; a tap off
// the lip is a jump. o.riding: up and on it. o.sb: metres behind the leading edge, so the crest is at 6.
import { set, copy, clamp, lerp, damp, wrapPi } from './math.js';
import { aim, solid } from './foot.js';
import { WATER_Y } from '../world/layout.js';

const G = 13, BODY = [0.95, 1.5], WALK = 6.6, PADDLE = 5.5, LOW = -9, HIGH = 7;

export function surf(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.16; inp.jump = false; } else o.tap -= dt;
  const wave = w.wave?.active ? w.wave : null, mx = clamp(inp.mx || 0, -1, 1), my = clamp(inp.my || 0, -1, 1);
  let wy = w.waterAt(p[0], p[2]); if (!(wy > -1e3)) wy = -1e4;
  const ground = w.raycast(p[0], p[1] + 1.1, p[2], 0, -1, 0, 4.5, _h) ? _h.y : -1e4, wet = wy > ground + 0.35 && p[1] < wy + 0.8;
  o.wheel += (mx - o.wheel) * damp(6, dt);

  // the wave has arrived under it: up you get
  if (!o.riding && wave && wet && !(o.wiped > 0)) {
    const back = wave.behind(p[0], p[2]); if (back > -13 && back < 9 && wave.height(p[0], p[2]) > 2.5 && wave.shoreward(p[0], p[2]) > 16) { o.riding = true; o.sb = clamp(back, LOW, HIGH); o.ride = 0; o.airs = 0; s.emit('surfUp', {}); }
  }
  o.wiped = Math.max(0, (o.wiped || 0) - dt);

  if (o.riding) {
    if (!wave || wave.amp < 0.22 || wave.shoreward(p[0], p[2]) < 9) return finish(s, o, h);
    o.ride += dt; const ux = wave.ux, uz = wave.uz, sx = -uz, sz = ux;
    o.sb = clamp(o.sb - my * 9 * dt, LOW, HIGH); if (Math.abs(my) < 0.2) o.sb -= o.sb * damp(1.2, dt);      // left alone, the board finds the high part of the face
    o.side = lerp(o.side || 0, mx * 15, damp(3, dt));
    const back = wave.behind(p[0], p[2]), along = (o.sb - back) * -damp(4, dt), vx = ux * wave.speed + sx * o.side, vz = uz * wave.speed + sz * o.side;
    p[0] += vx * dt + ux * along; p[2] += vz * dt + uz * along; v[0] = vx; v[2] = vz; o.sp = Math.hypot(vx, vz);
    o.yaw = wrapPi(Math.atan2(ux, uz) - (o.side / 15) * 0.95);
    let y = w.waterAt(p[0], p[2]); if (!(y > -1e3)) y = WATER_Y;
    if (o.tap > 0 && !(o.air > 0)) { v[1] = 8 + Math.max(0, o.sb - 2) * 0.6; o.air = 1e-3; o.tap = 0; p[1] = y; s.emit('carHop', { speed: o.sp, wet: true }); }
    if (o.air > 0) {
      o.air += dt; v[1] -= G * (s.grav || 1) * dt; p[1] += v[1] * dt;
      if (p[1] <= y && v[1] < 0) { p[1] = y; if (o.air > 0.55) { o.airs++; s.emit('surfAir', { time: o.air }); } o.air = 0; v[1] = 0; s.squashV -= 2; }
    } else { p[1] = y; v[1] = 0; }
    solid(s, 0.4, BODY, 0, 0, ux * 0.9, uz * 0.9);
    o.ashore = false;
  } else {
    const { x: dx, z: dz, m, go } = aim(inp), turn = go ? wrapPi(Math.atan2(dx, dz) - o.yaw) : 0, want = go ? lerp(1.5, wet ? PADDLE : WALK, m) : 0;
    o.yaw = wrapPi(o.yaw + clamp(turn * 6, -3.2, 3.2) * dt); o.sp += clamp(want * (Math.abs(turn) > 2 ? 0.3 : 1) - o.sp, -10 * dt, (wet ? 4 : 16) * dt);
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), B = s.bounds; v[0] = sn * o.sp; v[2] = cs * o.sp;
    p[0] = clamp(p[0] + v[0] * dt, B[0] + 6, B[2] - 6); p[2] = clamp(p[2] + v[2] * dt, B[1] + 6, B[3] - 6);
    solid(s, 0.34, BODY, dx, dz);
    let top = w.waterAt(p[0], p[2]); if (!(top > -1e3)) top = -1e4;
    const floor = w.raycast(p[0], p[1] + 1.1, p[2], 0, -1, 0, 2.6, _h) ? _h.y : -1e4;
    if (floor > top - 0.35 && floor > -1e3) { if (Math.abs(floor - p[1]) > 0.05) s.off[1] -= floor - p[1]; p[1] = floor; o.ashore = true; s.surf = _h.surf; }
    else if (top > -1e3 && p[1] < top + 0.9) { p[1] += (top - p[1]) * damp(10, dt); o.ashore = false; }
    else { o.fall = (o.fall || 0) + G * dt; p[1] -= o.fall * dt; o.ashore = true; }
    if (o.ashore && floor > -1e3) o.fall = 0;
    v[1] = 0; o.air = 0;
    o.phase = ((o.phase || 0) + o.sp * dt / lerp(1.5, 2.4, o.sp / WALK)) % 1;
  }
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), y = p[1], ahead = w.waterAt(p[0] + sn * 1.4, p[2] + cs * 1.4), astern = w.waterAt(p[0] - sn * 1.4, p[2] - cs * 1.4);
  const lie = o.ashore || !(ahead > -1e3) || !(astern > -1e3) ? 0 : clamp(Math.atan2(ahead - astern, 2.8), -0.6, 0.6);
  o.tilt += (lie - o.tilt) * damp(6, dt);
  const roll = o.riding ? -(o.side || 0) / 15 * 0.42 : 0, c = Math.cos(o.tilt), t = Math.sin(o.tilt), a = Math.cos(roll), b = Math.sin(roll);
  set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); s.airT = o.air; copy(h.p, p); h.p[1] = y; h.yaw = o.yaw;
}

/** The wave has gone by, or has run up the beach: how long was that? */
function finish(s, o, h) {
  o.riding = false; o.air = 0; o.side = 0; o.wiped = 2; o.sp = Math.min(o.sp, PADDLE); s.v[1] = 0;
  s.emit('surfEnd', { time: o.ride, airs: o.airs || 0 }); copy(h.p, s.p); h.yaw = o.yaw;
}
const _h = {};
