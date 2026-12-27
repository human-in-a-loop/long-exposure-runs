// Off the board: walk, run, jump and climb with it under one arm. Pure maths on the skater it is given: same world, same 120 Hz.
//
// `p` is the point between the feet, `f` the way the body faces (always level), `v` the walking speed.
import { v3, set, copy, scale, clamp, clamp01, lerp, damp, smooth, smoothstep, wrapPi } from './math.js';
import { SURF } from '../world/materials.js';

export const RUN = 5.6, HOP = 4.9;              // m/s: flat out, and straight up when jumping
export const STRIDE_UP = 0.46;                  // metres taken in one stride; anything higher is climbed
export const CATCH = 1.4;                       // highest ledge the hands reach from where the feet are
const R = 0.26, G = 13, STEEP = 0.6, TOO_FAST = 9, FALL = 12.8, BODY = [STRIDE_UP + R, 1.08, 1.42];

/** The state of somebody on their feet. In the water it also has `swim`, in the saddle `horse`. */
export const afoot = () => ({ air: 0, jumped: false, phase: 0.1, skid: 0, climb: null, press: 0, t: 0, tap: 0 });
/** Where the thumb points, seen from the camera: a direction on the ground, how far it is pushed, and whether that counts. */
export function aim(inp) { const x = clamp(inp.mx || 0, -1, 1), z = clamp(inp.my || 0, -1, 1), l = Math.hypot(x, z), go = l > 0.14, cy = inp.yaw || 0, sn = Math.sin(cy), cs = Math.cos(cy), k = go ? 1 / l : 0; _aim.x = (sn * z - cs * x) * k; _aim.z = (cs * z + sn * x) * k; _aim.m = Math.min(1, l); _aim.go = go; return _aim; }
/** Out of anything solid between the given heights, optionally at a point ahead of the feet. Returns how squarely (dx, dz) runs into it. */
export function solid(s, r, heights, dx, dz, ox = 0, oz = 0) {
  const { p, v, w } = s; let wall = 0;
  for (let i = 0; i < 2; i++) for (const h of heights) {
    if (!w.sphere(p[0] + ox, p[1] + h, p[2] + oz, r, _s) || Math.abs(_s.y) > 0.75) continue; const l = Math.hypot(_s.x, _s.z), nx = _s.x / l, nz = _s.z / l, out = Math.min(0.12, _s.depth / l); p[0] += nx * out; p[2] += nz * out; if (out > 0.03) { s.off[0] -= nx * out; s.off[2] -= nz * out; }
    const into = v[0] * nx + v[2] * nz; if (into < 0) { v[0] -= nx * into; v[2] -= nz * into; } wall = Math.max(wall, -(dx * nx + dz * nz));
  }
  return wall;
}

/** Step off. Only from the ground, on something you could stand on, and not at full speed. */
export function hopOff(s) {
  if (s.mode !== 'ground' || s.n[1] < 0.55 || s.speed > TOO_FAST) return false;
  if (s.tow) s._letGo(0); if (s.manual) s._endManual(); if (s.slide) { s.emit('slideOff', { dist: s.slideD }); s.slide = 0; }
  const sp = Math.hypot(s.v[0], s.v[2]), yaw = sp > 0.6 ? Math.atan2(s.v[0], s.v[2]) : Math.atan2(s.f[0] * s.dir, s.f[2] * s.dir);
  s._snap(() => { s.mode = 'foot'; s.dir = 1; set(s.f, Math.sin(yaw), 0, Math.cos(yaw)); set(s.up, 0, 1, 0); });
  s.trick = s.grab = s.near = s.gr = null; s.crouch = s.brake = s.steer = s.loadT = s.wind = s.pushT = s.wallride = 0; s.pushing = false; s.airT = 0; s.groundT = 0; s.squashV -= 1;
  s.foot = afoot(); s.emit('hopOff', { speed: sp }); return true;
}

/** Back on, rolling the way we were going. In the air the board goes under the feet, so a jump becomes a drop-in. */
export function hopOn(s) {
  const o = s.foot; if (s.mode !== 'foot' || o.climb) return false; const { v, f } = s, sp = Math.hypot(v[0], v[2]), high = o.air > 0.05;
  if (sp > 0.6) set(f, v[0] / sp, 0, v[2] / sp); s.mode = 'ground'; s.dir = 1; s.foot = null; s.groundT = 0; s.kappa = 0; s.squashV -= 2;
  s.emit('hopOn', { speed: sp, high }); if (high) { set(s.n, 0, 1, 0); s.y0 = s.p[1]; s._launch(false); } else if (sp > 0.6) { scale(v, f, Math.max(sp, 1.6)); v[1] = 0; }
  return true;
}

/** One step on foot. inp: mx right, my forward (as seen on the screen), yaw the way the camera looks, jump. */
export function walk(s, dt, inp) {
  const { p, v, w, f, n } = s, o = s.foot; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.14; inp.jump = false; } else o.tap -= dt;
  if (o.climb) return climb(s, dt);

  // where the thumb points, seen from the camera
  const { x: dx, z: dz, m, go } = aim(inp), deep = s.swims ? clamp01((w.waterAt(p[0], p[2]) - p[1]) / 1.1) : 0; if (deep <= 0) s.ranIn = false;
  const soft = (s.surf === SURF.SAND ? 0.72 : 1) * (1 - 0.5 * deep), up = clamp(-(n[0] * dx + n[2] * dz) / Math.max(0.3, n[1]), -0.6, 1.2), want = go ? lerp(1.15, RUN, smoothstep(0.35, 0.96, m)) * soft * (1 - 0.42 * clamp01(up)) : 0;
  const free = o.air > 0, slip = o.skid > 0, grip = (free ? (go ? 8 : 0) : slip ? (go ? 3 : 0) : go ? 27 : 17) * dt; let ax = dx * want - v[0], az = dz * want - v[2]; const al = Math.hypot(ax, az); if (al > grip && al > 0) { ax *= grip / al; az *= grip / al; } v[0] += ax; v[2] += az;
  const sp = Math.hypot(v[0], v[2]), face = slip ? (sp > 0.5 ? Math.atan2(v[0], v[2]) : null) : go ? Math.atan2(dx, dz) : null; if (face !== null) { const y = Math.atan2(f[0], f[2]), a = y + wrapPi(face - y) * damp(free ? 5 : 15, dt); set(f, Math.sin(a), 0, Math.cos(a)); }

  // along the ground, then out of anything solid between the knees and the head
  p[0] += v[0] * dt; p[2] += v[2] * dt; const wall = solid(s, R, BODY, dx, dz);
  o.press = go && wall > 0.45 ? o.press + dt : 0;

  // up: jump, fall, bump the head
  if (o.tap > 0 && (o.air < 0.1 && !o.jumped)) { v[1] = s.boots > 0 ? HOP * 2.8 : HOP; o.air = Math.max(o.air, 1e-3); o.jumped = true; o.skid = 0; o.tap = 0; o.peak = p[1]; s.squashV += 2; s.emit('footJump', { speed: sp, surf: s.surf }); }
  if (o.air > 0) {
    o.air += dt; v[1] -= G * (s.grav || 1) * dt; const y0 = p[1]; p[1] += v[1] * dt; o.peak = Math.max(o.peak ?? y0, p[1]); if (v[1] > 0 && w.raycast(p[0], p[1] + 1, p[2], 0, 1, 0, 0.72, _h)) { v[1] = 0; p[1] = Math.min(p[1], _h.y - 1.72); }
    if (v[1] <= 0.5 && w.raycast(p[0], y0 + 0.6, p[2], 0, -1, 0, 0.6 + (y0 - p[1]) + 0.01, _h)) { const hard = Math.max(0, -(v[0] * _h.nx + v[1] * _h.ny + v[2] * _h.nz)); if (land(s, _h, hard, o)) return; }
    else if (go && v[1] < 3 && ledge(s, dx, dz, CATCH)) return;
  } else if (w.raycast(p[0], p[1] + STRIDE_UP + 0.1, p[2], 0, -1, 0, STRIDE_UP + 0.62, _h)) {
    const d = _h.y - p[1]; if (_h.ny < STEEP && d < -0.12 && o.skid <= 0) fall(o); else { if (Math.abs(d) > 0.02 + sp * dt * 1.3) s.off[1] -= d; p[1] = _h.y; set(n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; }
    if (n[1] < STEEP) {                                  // too steep to stand: slide down it on the soles
      o.skid += dt; const g = G * n[1]; v[0] += n[0] * g * dt; v[2] += n[2] * g * dt; const q = Math.hypot(v[0], v[2]), top = Math.max(0, Math.min(7 * n[1], q - 3 * n[1] * n[1] * dt)); if (q > top) { v[0] *= top / q; v[2] *= top / q; }
    } else o.skid = Math.max(0, Math.min(0.16, o.skid) - dt);
    v[1] = o.air > 0 ? 0 : -(n[0] * v[0] + n[2] * v[2]) / Math.max(0.25, n[1]);
    if (o.press > 0.09 && ledge(s, dx, dz, 1.18)) return;
  } else fall(o);

  // legs
  const pace = Math.hypot(v[0], v[2]); if (o.air <= 0 && o.skid <= 0) { const q = o.phase; if (pace > 0.25) { o.phase = (q + pace * dt / stride(pace)) % 1; for (const at of [0.02, 0.52]) if (q < at && o.phase >= at) s.emit('step', { speed: pace, surf: s.surf, side: at < 0.5 ? 1 : -1, wet: deep > 0.03 }); } else if (o.phase > 0) o.phase = Math.abs(q - 0.25) < 0.02 || Math.abs(q - 0.75) < 0.02 ? q : (q + dt * 0.8) % 1; }
  s.airT = o.air;
  if (o.air <= 0 && n[1] > 0.97 && (s.safeT += dt) > 0.45 && s.surf !== SURF.STAIRS && s.surf !== SURF.NORIDE && deep <= 0 && !w.boxHit(p[0], p[1] + 0.5, p[2], 1.5)) s.keep(p, f, true);
}
/** Metres covered by a left and a right step together. */
export const stride = (sp) => lerp(1.05, 2.7, clamp01((sp - 0.8) / (RUN - 0.8)));

const fall = (o) => { o.air = 1e-3; o.jumped = false; o.skid = 0; o.peak = undefined; };
/** Feet on the ground again. True when that was too far to stay on them. */
function land(s, h, hard, o) {
  const { p, v } = s;
  if (s.boots > 0 && hard > 9) { set(p, p[0], h.y, p[2]); v[1] = Math.min(24, hard * 0.5); o.air = 1e-3; o.jumped = true; o.peak = h.y; s.squashV -= 4; s.emit('boing', { speed: hard, p: [...p] }); return false; }     // bounce boots: never a slam, only up again
  if (hard > FALL) { s.foot = null; s._bail('fall', hard); return true; } set(p, p[0], h.y, p[2]); set(s.n, h.nx, h.ny, h.nz); s.surf = h.surf; const t = o.air; o.air = 0; o.jumped = false; s.squashV -= Math.min(5, hard * 0.45);
  const soft = 1 - 0.45 * clamp01((hard - 5) / 7); v[0] *= soft; v[2] *= soft; v[1] = 0; if (t > 0.12) s.emit('footLand', { speed: hard, surf: h.surf, height: Math.max(0, (o.peak ?? h.y) - h.y) }); return false;
}

/** Something to climb onto straight ahead: a flat top within reach, with room to stand and nothing in the way. */
export function ledge(s, dx, dz, reach) {
  const { p, w, v } = s, o = s.foot; if (v[0] * dx + v[2] * dz < -0.5) return false;
  for (const d of [0.44, 0.62]) {
    const x = p[0] + dx * d, z = p[2] + dz * d; if (!w.raycast(x, p[1] + reach + 0.15, z, 0, -1, 0, reach + 0.15 - STRIDE_UP * 0.9, _h) || _h.ny < 0.8) continue;
    const y = _h.y, h = y - p[1]; if (h < STRIDE_UP * 0.9 || h > reach || _h.surf === SURF.WATER) continue;
    if (w.raycast(x, y + 0.05, z, 0, 1, 0, 1.6, _g) || w.raycast(p[0], p[1] + 1, p[2], 0, 1, 0, Math.max(0.6, h - 0.1), _g) || w.raycast(p[0], y + 0.35, p[2], dx, 0, dz, d + 0.24, _g) || w.sphere(x, y + 0.75, z, 0.2, _s) || w.waterAt(x, z) > y - 0.05) continue;
    o.climb = { a: v3(...p), b: v3(x, y, z), h, t: 0, dur: 0.24 + 0.24 * h, dx, dz, surf: _h.surf }; o.air = 0; o.skid = 0; o.press = 0; set(s.f, dx, 0, dz); set(v, 0, 0, 0); s.emit('climb', { h, surf: _h.surf }); return true;
  }
  return false;
}
/** Hands on the edge, up, then over it. */
export function climb(s, dt) {
  const { p, v } = s, o = s.foot, c = o.climb, u = Math.min(1, (c.t += dt) / c.dur), y0 = p[1], x0 = p[0], z0 = p[2], up = smooth(u / 0.72), on = smooth((u - 0.42) / 0.58); set(p, lerp(c.a[0], c.b[0], on), lerp(c.a[1], c.b[1], up), lerp(c.a[2], c.b[2], on)); if (c.over > 0) p[1] += c.over * Math.sin(Math.PI * clamp01((u - 0.25) / 0.75)); set(v, (p[0] - x0) / dt, (p[1] - y0) / dt, (p[2] - z0) / dt);
  if (u < 1) return; o.climb = null; o.jumped = false; copy(p, c.b); set(v, c.dx * 1.4, 0, c.dz * 1.4); set(s.n, 0, 1, 0); s.surf = c.surf; s.emit('step', { speed: 1.4, surf: c.surf, side: 1 });
}
const _h = {}, _g = {}, _s = {}, _aim = { x: 0, z: 0, m: 0, go: false };
