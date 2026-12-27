// In a boat: up is throttle, sideways steers, down brakes and backs up, a tap hops the wake. It rides whatever the water
// is doing, and if the water drops away underneath it, so much the better. Each hull handles its own way (core/hulls.js):
// a yacht can be laid over by the sea, a kayak by the rocks, and a tanker by nothing at all.
//
// `p` is the middle of the boat at the waterline. o.sp: metres a second forwards, o.wheel: steering -1 left to 1 right.
import { v3, set, copy, clamp, clamp01, lerp, damp, wrapPi } from './math.js';
import { solid } from './foot.js';
import { hullOf, HULLS } from './hulls.js';
import { WATER_Y } from '../world/layout.js';
import { current, seaRough, WAVE_YAW } from '../world/seas.js';

export const TOP = HULLS.runabout.top, HOP = HULLS.runabout.hop;
const G = 13, HEIGHTS = [0.45], BACK = 6;

/** Is there water enough to float in at this spot? Somewhere well below is a drop to go over, not ground. */
function floats(w, x, z, draft, from) {
  const wy = w.waterAt(x, z); if (!(wy > -1e3)) return false;
  return wy < from - 0.5 || !w.raycast(x, wy + 0.3, z, 0, -1, 0, 0.3 + draft, _h);
}

/** Over it goes: whoever is aboard is in the water, and the boat comes up again by itself in a while. */
function over(s, o, h, why) {
  h.capsized = 12; o.thrown = true; o.risk = 0; s.emit('capsize', { name: h.name, hull: h.hull, why, p: v3(...s.p) });
}

export function sail(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, H = hullOf(h); o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.16; inp.jump = false; } else o.tap -= dt;
  // a kayak on its back: tap to roll it up again, and be quick
  if (o.flip > 0) { o.flip += dt; if (o.tap > 0 && o.flip > 0.45) { o.flip = 0; o.tap = 0; o.roll = 1.4; s.emit('rolled', {}); } else if (o.flip > 3) { o.flip = 0; over(s, o, h, 'swim'); } }
  const down = o.flip > 0, x = down ? 0 : clamp(inp.mx || 0, -1, 1), y = down ? 0 : clamp(inp.my || 0, -1, 1), m = Math.min(1, Math.hypot(x, y)), back = y < -0.35 && -y > Math.abs(x) * 0.6, gas = m < 0.14 ? 0 : back ? -Math.min(1, -y * 1.15) : clamp01((m - 0.1) / 0.8), free = o.air > 0;
  if (H.paddles) o.phase = ((o.phase || 0) + dt * (down ? 0 : gas !== 0 ? 0.6 + Math.abs(v[0] * Math.sin(o.yaw) + v[2] * Math.cos(o.yaw)) * 0.07 : 0.03)) % 1;
  o.wheel += (x - o.wheel) * damp(6, dt); let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs;
  // a boat answers its helm when it has way on, and only grudgingly when it has not
  const rate = free ? -o.wheel * 0.4 : -o.wheel * lerp(H.turn[0], H.turn[1], clamp01(Math.abs(sp) / (H.top * 0.43))) * (sp < -0.5 ? -1 : 1) * (1 - 0.3 * clamp01((Math.abs(sp) - 12) / 9)); o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; let lat = v[0] * cs - v[2] * sn;
  if (!free) {
    if (gas > 0) { const want = H.top * gas; sp += sp < want ? Math.min(want - sp, lerp(H.acc[0], H.acc[1], clamp01(sp / H.top)) * dt) : -Math.min(sp - want, 4 * dt); } else if (gas < 0) sp += sp > 0.3 ? -(H.freight ? 2.4 : 12) * dt : sp > gas * BACK ? -4 * dt : 0; else { const slow = H.freight ? 0.7 : 3.2; sp -= clamp(sp, -slow * dt, slow * dt); }
    lat -= clamp(lat, -6 * dt, 6 * dt);
  }
  v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat;
  let sea = w.waterAt(p[0], p[2]); if (!(sea > -1e3)) sea = WATER_Y;
  const flow = current(p[0], sea, p[2], _flow), pulled = flow.c && flow.k > 0.15 ? flow.c.id : null; if (pulled !== o.flow) { o.flow = pulled; if (pulled) s.emit('current', { id: pulled, name: flow.c.name, sub: flow.c.sub }); }
  const fx = free ? 0 : flow.x * H.drift, fz = free ? 0 : flow.z * H.drift, river = flow.c?.river;
  // a river turns a boat to run with it
  if (river && !free && !down) o.yaw = wrapPi(o.yaw + wrapPi(Math.atan2(flow.x, flow.z) - o.yaw) * (sp > -0.5 ? 0.55 : 0) * dt);
  const B = s.bounds, X = clamp(p[0] + (v[0] + fx) * dt, B[0] + 6, B[2] - 6), Z = clamp(p[2] + (v[2] + fz) * dt, B[1] + 6, B[3] - 6);
  if (flow.c?.spin) o.yaw = wrapPi(o.yaw - flow.k * 0.9 * dt);      // the whirlpool slews a boat round
  // the shallows stop it: feel ahead under whichever end is leading
  const lead = sp >= 0 ? H.len : -H.len;
  if (!free && !floats(w, X + sn * lead, Z + cs * lead, H.draft, sea) && floats(w, p[0], p[2], H.draft, sea)) { if (Math.abs(sp) > 5) { s.emit('crash', { speed: Math.abs(sp) * 0.6, kind: 'shore' }); s.squashV -= 1.5; } v[0] *= -0.18; v[2] *= -0.18; } else { p[0] = X; p[2] = Z; }
  const v0 = Math.hypot(v[0], v[2]), px = p[0], pz = p[2]; for (const e of H.probes) solid(s, H.r, HEIGHTS, 0, 0, sn * e, cs * e);
  const lost = v0 - Math.hypot(v[0], v[2]), shoved = Math.hypot(p[0] - px, p[2] - pz) / dt; if (lost > 5) { s.emit('crash', { speed: lost, kind: 'dock' }); s.squashV -= 2; }
  // a rock met hard, by the paddle or by the river, puts a kayak over
  o.bump = Math.max(0, (o.bump || 0) - dt);
  if (H.paddles && !down && !free && o.bump <= 0 && (lost > 2.6 || shoved > 3.6)) { o.bump = 1.6; o.flip = 1e-3; s.emit('flipped', { why: 'rock' }); }
  sp = v[0] * sn + v[2] * cs;

  // the water under it. It goes where the water goes, unless it is going up faster than the water can follow.
  sea = w.waterAt(p[0], p[2]); if (!(sea > -1e3)) sea = WATER_Y;
  if (o.tap > 0 && !free && H.hop && !down) { v[1] = H.hop + Math.abs(sp) * 0.06; o.air = 1e-3; o.tap = 0; o.peak = p[1]; s.squashV += 2; s.emit('carHop', { speed: Math.abs(sp), wet: true }); }
  const rose = o.sea === undefined ? 0 : (sea - o.sea) / dt; o.sea = sea;
  if (o.air > 0) {
    o.air += dt; v[1] -= G * (s.grav || 1) * dt; p[1] += v[1] * dt; o.peak = Math.max(o.peak ?? p[1], p[1]);
    if (p[1] <= sea && v[1] <= Math.max(-4, rose)) {
      const hard = Math.max(0, rose - v[1]), t = o.air, fell = Math.max(0, o.peak - sea); p[1] = sea; o.air = 0; v[1] = 0;
      if (t > 0.15) { s.squashV -= Math.min(4, hard * 0.3); s.emit('dive', { speed: Math.min(12, hard), p: v3(p[0], sea, p[2]), v: v3(...v), horse: true, boat: true }); s.emit('carLand', { speed: hard, surf: s.surf, height: fell, dist: Math.abs(sp) * t, wet: true }); }
      // off a waterfall: land it straight or go over
      if (fell > 4) { const crooked = river && Math.abs(wrapPi(Math.atan2(flow.x, flow.z) - o.yaw)) > 1.05; if (H.paddles && crooked) { o.flip = 1e-3; o.bump = 1.6; s.emit('flipped', { why: 'fall' }); } else s.emit('bigDrop', { height: fell }); }
      o.peak = undefined;
    }
  } else if (rose < -5 && p[1] > sea - 0.1) {
    // the water has gone from under it: over the lip, with whatever it was carrying
    o.air = 1e-3; v[0] += flow.x * H.drift; v[2] += flow.z * H.drift; v[1] = 0.6; o.peak = p[1];
  } else {
    const lift = o.lift ?? 0; o.lift = clamp(rose, -25, 25);
    // the face of a big wave throws it clear over the top
    if (lift > 3 && o.lift < lift - 0.5 && p[1] > WATER_Y + 1 && H.hop) { o.air = 1e-3; v[1] = lift * 0.95; o.peak = p[1]; s.emit('boatAir', { speed: lift }); } else { p[1] = sea; v[1] = 0; }
  }

  // a hull that can be laid over: broadside to a big sea is asking for it, head on to it is not
  const amp = H.capsizes ? seaRough(p[0], p[2]) : 0, side = Math.abs(Math.sin(o.yaw - WAVE_YAW));
  if (H.capsizes) {
    // past what any other sea throws up, each extra metre counts for less: head on is still the way through the Drake
    const push = Math.max(0, Math.min(amp, 4.6) + Math.max(0, amp - 4.6) * 0.35 - (H.paddles ? 2.6 : 1.5)) * (0.12 + side * side * 0.8) + (!H.paddles && amp > 0.4 && Math.abs(sp) > 7.5 && Math.abs(o.wheel) > 0.75 ? 1.5 : 0) + (!H.paddles && w.surge && w.surge(p[0], p[2]) > 5 && side > 0.55 ? 6 : 0);
    o.risk = clamp((o.risk || 0) + (push - 0.8) * dt, 0, H.capsizes + 1);
    if (o.risk > 1.6 && !o.warned) { o.warned = true; s.emit('heeling', { paddles: !!H.paddles }); } else if (o.risk < 0.3) o.warned = false;
    if (o.risk >= H.capsizes && !o.thrown) { if (H.paddles) { o.risk = 0; o.flip = 1e-3; s.emit('flipped', { why: 'sea' }); } else over(s, o, h, 'sea'); }
  }

  // nose up on the throttle, leaning into the turn, never quite still
  const fly = o.air > 0, k = damp(fly ? 2 : H.freight ? 1.6 : 7, dt), level = (x, z) => { const y = w.waterAt(x, z); return y > -1e3 && Math.abs(y - p[1]) < 6 ? y : p[1]; }, reach = Math.max(2.5, H.len * 0.8), ahead = level(p[0] + sn * reach, p[2] + cs * reach), astern = level(p[0] - sn * reach, p[2] - cs * reach), list = fly ? 0 : clamp(Math.atan2(level(p[0] + cs * 1.4, p[2] - sn * 1.4) - level(p[0] - cs * 1.4, p[2] + sn * 1.4), 2.8), -0.4, 0.4) * (H.freight ? 0.15 : 1), lie = clamp(Math.atan2(ahead - astern, reach * 2), -0.55, 0.55);
  const heel = H.capsizes ? side * amp * 0.07 * Math.sin(o.t * 1.5) + (o.risk || 0) * 0.13 * (Math.sin(o.yaw - WAVE_YAW) > 0 ? 1 : -1) : 0;
  o.grade += ((fly ? clamp(v[1] * 0.04, -0.6, 0.4) : lie + (H.freight ? 0 : 0.11 * clamp01(Math.abs(sp) / 12)) + (H.freight ? 0.006 : 0.018) * Math.sin(o.t * 1.9)) - o.grade) * k; o.roll += ((o.flip > 0 ? 3.1 : fly ? 0 : clamp(-rate * sp * 0.012, -0.2, 0.2) + list + heel + (H.freight ? 0.008 : 0.025) * Math.sin(o.t * 1.3 + 1)) - o.roll) * (o.flip > 0 ? damp(9, dt) : k);
  const c = Math.cos(o.grade), t = Math.sin(o.grade), a = Math.cos(o.roll), b = Math.sin(o.roll); set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b); set(s.n, 0, 1, 0); o.sp = sp; s.airT = o.air; s.surf = 0; copy(h.p, p); h.yaw = o.yaw;
}
const _h = {}, _flow = {};
