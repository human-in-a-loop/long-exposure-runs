// On the back of the beluga. It is five times as long as the squid, about a hundred and forty metres, and you ride on top of
// its head. Up is faster, sideways turns, the other thumb dives and rises, a tap makes it sing. Leave it alone over the
// Great Crater and it goes to the bottom.
//
// `p` is under the rider's feet. o.sp: metres a second forwards, o.auto: it is steering, o.rise: taking you back up.
import { v3, set, clamp, damp, wrapPi } from './math.js';
import { offshore, seabed } from '../world/isle.js';
import { CRATER } from '../world/farsea.js';
import { TRACKS } from '../world/rail.js';
import { WATER_Y } from '../world/layout.js';
import { dismount } from './ride.js';

export const LENGTH = 143, TOP = 36, SURFACE = WATER_Y + 3;
/** How far under the rider its belly hangs, and how far its nose and tail are ahead and behind. */
export const BELLY = 34, NOSE = 26, TAIL = 117;
const SINK = 26, AUTO = 22;

/** The highest floor under any part of it, facing yaw. */
export function footing(x, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw); let top = -Infinity;
  for (const d of [NOSE - 6, -15, -55, -TAIL + 14]) top = Math.max(top, seabed(x + s * d, z + c * d) + (d < -80 ? BELLY * 0.45 : BELLY));
  return top;
}
/** Open water deep and wide enough to hold it, whichever way it faces. */
export function roomy(x, z) {
  if (offshore(x, z) < 210) return false;
  // and well clear of the train bridges
  for (const T of TRACKS) for (let i = 0; i < T.pts.length; i += 8) if (T.pts[i].y > -4 && Math.hypot(x - T.pts[i].x, z - T.pts[i].z) < 170) return false;
  for (let a = 0; a < 6.28; a += 0.7) if (footing(x, z, a) > SURFACE - 6) return false;
  return true;
}
/** Where it takes itself: round and down in the crater, or an easy wander where it is. [turn, speed, climb] */
function idle(s, o) {
  const p = s.p, dx = p[0] - CRATER.x, dz = p[2] - CRATER.z, d = Math.hypot(dx, dz);
  if (d < CRATER.rim + 80) {
    // a circle well inside the walls, leaning in if it has strayed out of it
    const a = Math.atan2(dx, dz), want = a + Math.PI / 2 + clamp((d - 70) / 90, -0.9, 1.2), floor = footing(p[0], p[2], o.yaw) + 6, high = d > 190 && p[1] < -80;
    return [clamp(wrapPi(want - o.yaw) * 1.4, -0.55, 0.55), p[1] > floor + 40 ? 13 : 9, high ? 0 : clamp((floor - p[1]) * 0.4, -AUTO, 10)];
  }
  return [0.05, 7, clamp((SURFACE - p[1]) * 0.25, -4, 6)];
}

export function swimBeluga(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; const tap = inp.jump; inp.jump = false;
  if (o.auto === undefined) { o.auto = true; o.idle = 0; o.vy = 0; o.song = 0; }
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = clamp(inp.lift || 0, -1, 1), steering = Math.hypot(x, y) > 0.14 || Math.abs(lift) > 0.2;
  if (steering) { o.idle = 0; o.auto = false; } else if (!o.auto && (o.idle += dt) > 8) { o.auto = true; s.emit('belugaAuto', { crater: Math.hypot(p[0] - CRATER.x, p[2] - CRATER.z) < CRATER.rim }); }
  if (tap && o.song <= 0) { o.song = 2.6; s.emit('belugaSong', { p: v3(...p) }); }
  o.song = Math.max(0, o.song - dt);
  let turn, want, up;
  if (o.rise) { turn = 0; want = 6; up = SINK * 1.5; }
  else if (o.auto) [turn, want, up] = idle(s, o);
  else { turn = -x * 0.65; want = y > 0 ? TOP * y : 10 * y; up = lift * SINK; }
  const oyaw = o.yaw; o.yaw = wrapPi(o.yaw + turn * dt); o.sp += clamp(want - o.sp, -14 * dt, 11 * dt); o.vy += clamp(up - o.vy, -18 * dt, 18 * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); v[0] = sn * o.sp; v[1] = o.vy; v[2] = cs * o.sp;
  const B = s.bounds, ox = p[0], oy = p[1], oz = p[2];
  p[0] = clamp(p[0] + v[0] * dt, B[0] + 130, B[2] - 130); p[1] += v[1] * dt; p[2] = clamp(p[2] + v[2] * dt, B[1] + 130, B[3] - 130);
  // the bottom lifts it over gentle ground; a wall or a shore stops it, unless it is already on its way out
  let floor = footing(p[0], p[2], o.yaw);
  if (floor > p[1] + 2 || floor > SURFACE) {
    const was = footing(ox, oz, oyaw), dx = CRATER.x - ox, dz = CRATER.z - oz, d = Math.hypot(dx, dz) || 1;
    if (floor > was - 0.05) { p[0] = ox; p[2] = oz; o.yaw = oyaw; o.sp *= Math.exp(-2.5 * dt); floor = was; if (d < CRATER.outer) { p[0] += dx / d * 14 * dt; p[2] += dz / d * 14 * dt; } else o.yaw = wrapPi(oyaw + 0.5 * dt); }
  }
  floor = Math.min(SURFACE, floor); if (p[1] < floor) { p[1] = Math.min(floor, p[1] + 30 * dt); if (o.vy < 0) o.vy = 0; }
  if (p[1] > SURFACE) { p[1] = SURFACE; if (o.vy > 7) s.emit('dive', { speed: o.vy, p: v3(p[0], WATER_Y, p[2]), v: v3(...v), horse: true }); o.vy = Math.min(0, o.vy); }
  else if (oy >= WATER_Y && p[1] < WATER_Y) s.emit('dive', { speed: 9, p: v3(p[0], WATER_Y, p[2]), v: v3(...v), horse: true });
  if (o.rise && p[1] > SURFACE - 0.6) { o.rise = false; p[1] = SURFACE; s.emit('belugaUp', {}); dismount(s); return; }

  const lie = clamp(Math.atan2(o.vy, Math.max(14, Math.abs(o.sp))), -0.6, 0.6); o.tilt += (lie - o.tilt) * damp(1.6, dt); o.roll += (clamp(-turn * o.sp * 0.004, -0.12, 0.12) - o.roll) * damp(1.4, dt);
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t, c, -cs * t); set(s.n, 0, 1, 0); s.airT = 0; o.air = 0; s.surf = 0; h.p[0] = p[0]; h.p[1] = p[1]; h.p[2] = p[2]; h.yaw = o.yaw;
  const deep = WATER_Y - p[1]; if (deep > (o.mark || 0) + 250 - 1) { o.mark = Math.floor((deep + 1) / 250) * 250; s.emit('belugaDeep', { m: o.mark }); } else if (deep < 100) o.mark = 0;
}
