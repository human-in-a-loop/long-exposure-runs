// On the squid. Up is faster, sideways turns, the other thumb dives and rises, a tap is a squirt of ink. Leave it
// alone and it takes you home with it, to a cave at the bottom of the sea.
//
// `p` is the middle of its head. o.sp: metres a second forwards, o.auto: it is steering, o.rise: taking you back up.
import { v3, set, copy, clamp, damp, wrapPi } from './math.js';
import { CAVE, ISLE, ALL_ISLES, beyond, isleBeyond, seabed, caveE, atMouth, radius } from '../world/isle.js';
import { WATER_Y } from '../world/layout.js';
import { dismount } from './ride.js';

export const TOP = 34, SURFACE = WATER_Y - 0.5;                    // twice the squid it was
const PACE = 2, FASTEST = 46;                                         // how much quicker it takes itself home
const CLEAR = 3.2;                                                   // how far off the bottom its belly stays

/** How far from the shore it must keep at this depth, so that it never swims into the island. */
export const keep = (y) => { const d = WATER_Y - y; return d < 6.5 ? 13 + d * 1.6 : Math.min(92, 24 + (d - 6.5) * 2.9); };
/** Somewhere to make for next, on the way home (or out of the cave and up, when rise). Returns [x, y, z, speed]. */
export function route(p, rise) {
  const [x, y, z] = p, dx = x - CAVE.x, dz = z - CAVE.z, flat = Math.hypot(dx, dz), inside = caveE(x, y, z) < 1.04, door = CAVE.x - CAVE.r;
  if (rise) return inside ? (Math.abs(dz) > 14 && x > door + 20 ? [x - 6, CAVE.floor + 12, CAVE.z, 9] : [door - 18, CAVE.floor + 12, CAVE.z, 14]) : [x - (dx < 0 ? 8 : 0), SURFACE + 3, z, 6];
  if (inside) return [CAVE.x + 6, CAVE.floor + 14, CAVE.z, flat < 9 ? 0 : 9];
  // in line with the door: straight in
  if (x < door + 4 && x > door - 110 && Math.abs(dz) < 26 && y < CAVE.floor + 34) return [CAVE.x - 20, CAVE.floor + 13, CAVE.z, 13];
  if (Math.hypot(x - (door - 60), dz) < 150 && x < door) return [door - 30, CAVE.floor + 14, CAVE.z, x > door - 120 ? 14 : 24];
  // otherwise round the island, well out, going down as it goes
  const a = Math.atan2(z - ISLE.z, x - ISLE.x), home = Math.atan2(CAVE.z - ISLE.z, door - 70 - ISLE.x), turn = wrapPi(home - a);
  if (Math.abs(turn) < 0.2) return [door - 75, CAVE.floor + 20, CAVE.z, 26];
  const next = a + Math.sign(turn) * 0.16, r = radius(next) + 150; return [ISLE.x + Math.cos(next) * r, Math.max(-46, y - 4), ISLE.z + Math.sin(next) * r, 34];
}

export function dive(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; const burst = inp.jump; inp.jump = false;
  if (o.auto === undefined) { o.auto = true; o.idle = 0; o.vy = 0; o.ink = 0; }
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = clamp(inp.lift || 0, -1, 1), steering = Math.hypot(x, y) > 0.14 || Math.abs(lift) > 0.2;
  if (steering) { o.idle = 0; if (o.auto) { o.auto = false; s.emit('squidYours', {}); } } else if (!o.auto && (o.idle += dt) > 9) { o.auto = true; s.emit('squidAuto', {}); }
  if (burst && o.ink <= 0) { o.ink = 2.4; s.emit('ink', { p: v3(...p), v: v3(...v) }); }
  o.ink = Math.max(0, o.ink - dt); const boost = o.ink > 1 ? 1.7 : 1;
  let want, up, turn;
  if (o.rise || o.auto) { const [tx, ty, tz, fast] = route(p, o.rise), d = wrapPi(Math.atan2(tx - p[0], tz - p[2]) - o.yaw), flat = Math.hypot(tx - p[0], tz - p[2]); turn = clamp(d * 2.2, -1.7, 1.7); want = Math.min(FASTEST, fast * PACE) * (caveE(p[0], p[1], p[2]) < 1.5 ? 0.6 : 1) * boost * (Math.abs(d) > 1.6 ? 0.25 : 1) * (flat < 4 ? flat / 4 : 1); up = clamp((ty - p[1]) * 0.7, -11, o.rise ? 15 : 9); }
  else { turn = -x * 1.6; want = (y > 0 ? TOP * y : 12 * y) * boost; up = lift * 18; }
  o.yaw = wrapPi(o.yaw + turn * dt); o.sp += clamp(want - o.sp, -32 * dt, (boost > 1 ? 60 : 22) * dt); o.vy += clamp(up - o.vy, -36 * dt, 36 * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); v[0] = sn * o.sp; v[1] = o.vy; v[2] = cs * o.sp;
  const was = caveE(p[0], p[1], p[2]), B = s.bounds, ox = p[0], oy = p[1], oz = p[2];
  p[0] = clamp(p[0] + v[0] * dt, B[0] + 8, B[2] - 8); p[1] += v[1] * dt; p[2] = clamp(p[2] + v[2] * dt, B[1] + 8, B[3] - 8);
  // the walls of the cave: through the door or not at all
  const now = caveE(p[0], p[1], p[2]), inner = 1 - 3.5 / CAVE.r, outer = 1 + 3.5 / CAVE.r;
  if (!atMouth(p[0], p[1], p[2])) {
    if (was <= inner + 0.02 && now > inner) { p[0] = ox; p[1] = Math.min(oy, p[1]); p[2] = oz; const k = 0.4 * dt; p[0] += (CAVE.x - p[0]) * k; p[2] += (CAVE.z - p[2]) * k; o.sp *= 0.9; o.vy = Math.min(o.vy, 0); }
    else if (was >= outer - 0.02 && now < outer) { p[0] = ox; p[1] = Math.max(oy, p[1]); p[2] = oz; const k = -0.4 * dt; p[0] += (CAVE.x - p[0]) * k; p[2] += (CAVE.z - p[2]) * k; p[1] += 4 * dt; o.sp *= 0.9; }
  }
  // the island, the bottom and the top
  const b = beyond(p[0], p[2]), least = keep(p[1]); if (b < least) { const dx = p[0] - ISLE.x, dz = p[2] - ISLE.z, l = Math.hypot(dx, dz) || 1, k = Math.min(least - b, 72 * dt); p[0] += dx / l * k; p[2] += dz / l * k; if (b < least - 6) { p[1] += 7 * dt; o.sp *= 0.96; } }
  for (const I of ALL_ISLES) {
    const dx = p[0] - I.x, dz = p[2] - I.z; if (Math.abs(dx) > I.r + 250 || Math.abs(dz) > I.r + 250) continue;
    const ib = isleBeyond(I, p[0], p[2]), room = keep(p[1]); if (ib < room) { const l = Math.hypot(dx, dz) || 1, k = Math.min(room - ib, 72 * dt); p[0] += dx / l * k; p[2] += dz / l * k; o.sp *= 0.98; }
  }
  const floor = Math.min(SURFACE - 0.2, seabed(p[0], p[2]) + CLEAR); if (p[1] < floor) { p[1] += Math.min(floor - p[1], 36 * dt); o.vy = Math.max(o.vy, 0); }
  if (p[1] > SURFACE) { if (oy < SURFACE - 0.4 && o.vy > 3) s.emit('dive', { speed: o.vy, p: v3(p[0], WATER_Y, p[2]), v: v3(...v), horse: true }); p[1] = SURFACE; o.vy = Math.min(0, o.vy); }
  else if (oy >= SURFACE - 0.05 && p[1] < SURFACE - 0.05) s.emit('dive', { speed: 6, p: v3(p[0], WATER_Y, p[2]), v: v3(...v), horse: true });

  if (o.rise && p[1] > SURFACE - 0.25 && caveE(p[0], p[1], p[2]) > 1.1) { o.rise = false; s.emit('squidUp', {}); dismount(s); return; }

  const lie = clamp(Math.atan2(o.vy, Math.max(6, Math.abs(o.sp))), -0.7, 0.7); o.tilt += (lie - o.tilt) * damp(4, dt); o.roll += (clamp(-turn * o.sp * 0.012, -0.3, 0.3) - o.roll) * damp(3, dt);
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), a = Math.cos(o.roll), q = Math.sin(o.roll); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * q, c * a, -cs * t * a + sn * q); set(s.n, 0, 1, 0); s.airT = 0; o.air = 0; s.surf = 0; copy(h.p, p); h.yaw = o.yaw;
  if (!o.found && caveE(p[0], p[1], p[2]) < 0.96) { o.found = true; s.emit('squidCave', {}); }
}
