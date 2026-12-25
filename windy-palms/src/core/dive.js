// Jumping off the tall things: a free fall that can be steered, and a parachute that opens itself near the ground.
import { clamp, damp, wrapPi, set, reject, norm } from './math.js';

/** DIVE: fastest fall, m/s. The chute opens itself OPEN metres over the street, ROOF over a high roof, and lets go again past HIGH. */
export const DIVE = 52, OPEN = 80, ROOF = 30, HIGH = 170;
const hit = {};

/** Height over whatever is straight below: a roof, the street or the water. */
export function height(s) {
  const { p, w } = s, wy = w.waterAt(p[0], p[2]), h = w.raycast(p[0], p[1] + 0.5, p[2], 0, -1, 0, 2400, hit) ? Math.max(0, hit.t - 0.5) : p[1] + 6;
  return wy > -1e3 ? Math.min(h, Math.max(0, p[1] - wy)) : h;
}

function open(s, byHand) { s.chute = true; s.byHand = byHand; s.pred = null; s.emit('chute', { alt: s.alt }); }

/** The button: open the chute, or drop it again while there is still a long way down. */
export function pull(s) {
  if (!s.chute) open(s, true);
  else if (s.high && s.alt > OPEN + 25) { s.chute = false; s.byHand = false; }
}

/** One step in the air. True when the fall or the chute has the steering. */
export function sky(s, dt, inp) {
  const { p, v } = s;
  s.altT -= dt; if (s.altT <= 0) { s.altT = 0.08; s.alt = height(s); } else s.alt = Math.max(0, s.alt + v[1] * dt);
  if (!s.high && !s.vertAir && v[1] < -17 && s.alt > 55) { s.high = true; s.byHand = false; s.emit('skydive', { alt: s.alt }); }
  if (s.chute && !s.byHand && s.alt > HIGH) { s.chute = false; s.high = true; }
  if (s.high && !s.chute && s.alt < (p[1] - s.alt > 45 ? ROOF : OPEN)) open(s, false);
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
