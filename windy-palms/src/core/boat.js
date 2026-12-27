// In a boat: up is throttle, sideways steers, down brakes and backs up, a tap hops the wake. It rides whatever the sea
// is doing, and if the sea drops away underneath it, so much the better.
//
// `p` is the middle of the boat at the waterline. o.sp: metres a second forwards, o.wheel: steering -1 left to 1 right.
import { v3, set, copy, clamp, clamp01, lerp, damp, wrapPi } from './math.js';
import { solid } from './foot.js';
import { WATER_Y } from '../world/layout.js';
import { current } from '../world/seas.js';

export const TOP = 21, HOP = 5.2;
const G = 13, R = 1.15, HEIGHTS = [0.45], BACK = 6, DRAFT = 0.45, LEN = 2.3;

/** Is there water enough to float in at this spot? */
function floats(w, x, z, wy) {
  if (!(w.waterAt(x, z) > -1e3)) return false;
  return !w.raycast(x, wy + 0.3, z, 0, -1, 0, 0.3 + DRAFT, _h);
}

export function sail(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.16; inp.jump = false; } else o.tap -= dt;
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), m = Math.min(1, Math.hypot(x, y)), back = y < -0.35 && -y > Math.abs(x) * 0.6, gas = m < 0.14 ? 0 : back ? -Math.min(1, -y * 1.15) : clamp01((m - 0.1) / 0.8), free = o.air > 0;
  o.wheel += (x - o.wheel) * damp(6, dt); let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs;
  // a boat answers its helm when it has way on, and only grudgingly when it has not
  const rate = free ? -o.wheel * 0.4 : -o.wheel * lerp(0.45, 1.25, clamp01(Math.abs(sp) / 9)) * (sp < -0.5 ? -1 : 1) * (1 - 0.3 * clamp01((Math.abs(sp) - 12) / 9)); o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; let lat = v[0] * cs - v[2] * sn;
  if (!free) {
    if (gas > 0) { const want = TOP * gas; sp += sp < want ? Math.min(want - sp, lerp(8, 3.2, clamp01(sp / TOP)) * dt) : -Math.min(sp - want, 4 * dt); } else if (gas < 0) sp += sp > 0.3 ? -12 * dt : sp > gas * BACK ? -4 * dt : 0; else sp -= clamp(sp, -3.2 * dt, 3.2 * dt);
    lat -= clamp(lat, -6 * dt, 6 * dt);
  }
  v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat;
  const flow = current(p[0], WATER_Y, p[2], _flow), pulled = flow.c && flow.k > 0.15 ? flow.c.id : null; if (pulled !== o.flow) { o.flow = pulled; if (pulled) s.emit('current', { id: pulled, name: flow.c.name, sub: flow.c.sub }); }
  const B = s.bounds, X = clamp(p[0] + (v[0] + flow.x) * dt, B[0] + 6, B[2] - 6), Z = clamp(p[2] + (v[2] + flow.z) * dt, B[1] + 6, B[3] - 6);
  if (flow.c?.spin) o.yaw = wrapPi(o.yaw - flow.k * 0.9 * dt);      // the whirlpool slews a boat round
  // the shallows stop it: feel ahead under whichever end is leading
  const lead = sp >= 0 ? LEN : -LEN, wy = WATER_Y;
  if (!free && !floats(w, X + sn * lead, Z + cs * lead, wy) && floats(w, p[0], p[2], wy)) { if (Math.abs(sp) > 5) { s.emit('crash', { speed: Math.abs(sp) * 0.6, kind: 'shore' }); s.squashV -= 1.5; } v[0] *= -0.18; v[2] *= -0.18; } else { p[0] = X; p[2] = Z; }
  const v0 = Math.hypot(v[0], v[2]); for (const e of [1.7, 0, -1.7]) solid(s, R, HEIGHTS, 0, 0, sn * e, cs * e);
  const lost = v0 - Math.hypot(v[0], v[2]); if (lost > 5) { s.emit('crash', { speed: lost, kind: 'dock' }); s.squashV -= 2; }
  sp = v[0] * sn + v[2] * cs;

  // the sea under it. It goes where the water goes, unless it is going up faster than the water can follow.
  let sea = w.waterAt(p[0], p[2]); if (!(sea > -1e3)) sea = WATER_Y;
  if (o.tap > 0 && !free) { v[1] = HOP + Math.abs(sp) * 0.06; o.air = 1e-3; o.tap = 0; o.peak = p[1]; s.squashV += 2; s.emit('carHop', { speed: Math.abs(sp), wet: true }); }
  const rose = o.sea === undefined ? 0 : (sea - o.sea) / dt; o.sea = sea;
  if (o.air > 0) {
    o.air += dt; v[1] -= G * (s.grav || 1) * dt; p[1] += v[1] * dt; o.peak = Math.max(o.peak ?? p[1], p[1]);
    if (p[1] <= sea && v[1] <= rose) { const hard = Math.max(0, rose - v[1]), t = o.air; p[1] = sea; o.air = 0; v[1] = 0; if (t > 0.15) { s.squashV -= Math.min(4, hard * 0.3); s.emit('dive', { speed: Math.min(12, hard), p: v3(p[0], sea, p[2]), v: v3(...v), horse: true, boat: true }); s.emit('carLand', { speed: hard, surf: s.surf, height: Math.max(0, o.peak - sea), dist: Math.abs(sp) * t, wet: true }); } o.peak = undefined; }
  } else {
    const lift = o.lift ?? 0; o.lift = clamp(rose, -25, 25);
    // the face of a big wave throws it clear over the top
    if (lift > 3 && o.lift < lift - 0.5 && p[1] > WATER_Y + 1) { o.air = 1e-3; v[1] = lift * 0.95; o.peak = p[1]; s.emit('boatAir', { speed: lift }); } else { p[1] = sea; v[1] = 0; }
  }

  // nose up on the throttle, leaning into the turn, never quite still
  const fly = o.air > 0, k = damp(fly ? 2 : 7, dt), level = (x, z) => { const y = w.waterAt(x, z); return y > -1e3 ? y : WATER_Y; }, ahead = level(p[0] + sn * 2.5, p[2] + cs * 2.5), astern = level(p[0] - sn * 2.5, p[2] - cs * 2.5), list = fly ? 0 : clamp(Math.atan2(level(p[0] + cs * 1.4, p[2] - sn * 1.4) - level(p[0] - cs * 1.4, p[2] + sn * 1.4), 2.8), -0.4, 0.4), lie = clamp(Math.atan2(ahead - astern, 5), -0.55, 0.55);
  o.grade += ((fly ? clamp(v[1] * 0.04, -0.4, 0.4) : lie + 0.11 * clamp01(Math.abs(sp) / 12) + 0.018 * Math.sin(o.t * 1.9)) - o.grade) * k; o.roll += ((fly ? 0 : clamp(-rate * sp * 0.012, -0.2, 0.2) + list + 0.025 * Math.sin(o.t * 1.3 + 1)) - o.roll) * k;
  const c = Math.cos(o.grade), t = Math.sin(o.grade), a = Math.cos(o.roll), b = Math.sin(o.roll); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); o.sp = sp; s.airT = o.air; s.surf = 0; copy(h.p, p); h.yaw = o.yaw;
}
const _h = {}, _flow = {};
