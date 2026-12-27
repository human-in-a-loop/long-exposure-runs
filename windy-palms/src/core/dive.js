// Jumping off the tall things: a free fall that can be steered, and a parachute that stays shut until you pull it.
import { clamp, damp, wrapPi, set, reject, norm } from './math.js';

/** DIVE: fastest fall, m/s. SHOUT: how low, falling with the chute shut, before somebody yells. CUT: an open chute may be dropped again while this high. */
export const DIVE = 52, SHOUT = 260, CUT = 105;
const hit = {};

/** Height over whatever is straight below: a roof, the street or the water. */
export function height(s) {
  const { p, w } = s, wy = w.waterAt(p[0], p[2]), h = w.raycast(p[0], p[1] + 0.5, p[2], 0, -1, 0, 2400, hit) ? Math.max(0, hit.t - 0.5) : p[1] + 6;
  return wy > -1e3 ? Math.min(h, Math.max(0, p[1] - wy)) : h;
}

/** The button: open the chute, or drop it again while there is still a long way down. Nobody opens it for you. */
export function pull(s) {
  if (!s.chute) { s.chute = true; s.pred = null; s.emit('chute', { alt: s.alt }); } else if (s.high && s.alt > CUT) s.chute = false;
}

/** One step in the air. True when the fall or the chute has the steering. */
export function sky(s, dt, inp) {
  const { p, v } = s;
  s.altT -= dt; if (s.altT <= 0) { s.altT = 0.08; s.alt = height(s); } else s.alt = Math.max(0, s.alt + v[1] * dt);
  // out of a cannon: straight at the island until over it, or until the chute opens
  const K = s.shot; if (K) {
    const dx = K.x - p[0], dz = K.z - p[2], d = Math.hypot(dx, dz); K.t += dt;
    if (!s.chute && d > K.r && K.t < 40) { v[0] = dx / d * K.vh; v[2] = dz / d * K.vh; return true; }
    s.shot = null; if (d <= K.r * 1.6) { v[0] *= 0.1; v[2] *= 0.1; s.emit('arrived', { name: K.name, alt: s.alt }); }
  }
  if (!s.high && !s.vertAir && v[1] < -17 && s.alt > 55) { s.high = true; s.shouted = false; s.emit('skydive', { alt: s.alt }); }
  if (s.high && !s.chute && !s.shouted && s.alt < SHOUT && v[1] < -22) { s.shouted = true; s.emit('pullup', { alt: s.alt }); }
  if (!s.high && !s.chute) return false;
  steer(s, dt, inp); return true;
}

function steer(s, dt, inp) {
  const { v, f, up } = s, chute = s.chute, go = clamp(inp.drive || 0, -1, 1);
  let sp = Math.hypot(v[0], v[2]), a = sp > 0.6 ? Math.atan2(v[0], v[2]) : Math.atan2(f[0], f[2]);
  const back = sp > 0.6 && f[0] * v[0] + f[2] * v[2] < 0, turn = -clamp(inp.steer || 0, -1, 1) * (chute ? 1.8 : 1.5) * dt;
  a += turn;
  const want = go > 0.2 ? (chute ? 7.2 : 26) : go < -0.2 ? 0 : chute ? clamp(sp, 2.5, 6) : Math.min(sp, 26);
  sp += (want - sp) * damp(chute ? 1.8 : 1.1, dt); v[0] = Math.sin(a) * sp; v[2] = Math.cos(a) * sp;
  // the board comes round to face the way we are going, forwards or switch, so the landing is a clean one
  const to = back ? a + Math.PI : a, now = Math.atan2(f[0], f[2]), y = now + turn + wrapPi(to - now - turn) * damp(5, dt);
  set(f, Math.sin(y), f[1], Math.cos(y)); reject(f, f, up); norm(f); s.spin = 0; s.spinV = 0; s.miss = 0;
}
