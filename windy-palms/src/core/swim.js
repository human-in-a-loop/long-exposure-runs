// In the water: float, swim where the thumb points, dive as deep as the sea goes, wade out over a shallow bed, or heave
// yourself out at a wall.
//
// As on foot, `p` is the point between the feet: a swimmer hangs DEPTH below the surface.
import { v3, set, copy, clamp, clamp01, lerp, damp, smoothstep, wrapPi } from './math.js';
import { aim, solid, climb, afoot } from './foot.js';
import { SURF } from '../world/materials.js';
import { CAVE, seabed, caveE, atMouth } from '../world/isle.js';
import { current, shove, swell } from '../world/seas.js';

export const DEPTH = 1.2, SWIM = 3.2;           // metres of leg and body under water; m/s with the thumb pushed all the way
export const HEAVE = 2.8;                       // highest edge, measured from the surface, that a swimmer can climb out over
export const DIVE = 6.5;                        // m/s a diver makes up, down or along; a tap under water is a much harder kick
const LIE = 0.45;                               // how close to the bed a diver can get
const SHALLOW = 0.95, DEEP = 1.12, G = 13;

/** The water has the skater's feet or wheels. Decides between wading, swimming on, and going in. True when nothing else should happen this step. */
export function enter(s, wy) {
  const o = s.foot, { p, v, w } = s; if (o && (o.swim || o.climb || o.horse)) return false; const deep = wy - p[1], sp = Math.hypot(v[0], v[2]);
  const running = !!o && o.air <= 0 && !s.ranIn && deep > 0.42 && sp > 2.7 && deeper(s, wy);          // flat out down a beach: a running dive
  if (o && o.air <= 0 && deep < DEEP && !running) return false;
  const bed = w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + SHALLOW, _h); if (o && bed && o.air > 0) return false; if (o && o.air > 0 && deep < 0.25) return false;
  if (!o && bed && deep < 0.22 && sp > 2 && v[1] > -4) return false;                   // the wheels run on into the shallows before they catch
  const speed = s.speed, was = !o, drop = Math.max(0, -v[1]); if (was) s._quit(); s.emit('dive', { speed, p: v3(p[0], wy, p[2]), v: v3(...v), board: was, drop });
  if (was) { const yaw = sp > 0.6 ? Math.atan2(v[0], v[2]) : Math.atan2(s.f[0] * s.dir, s.f[2] * s.dir); s._snap(() => { s.mode = 'foot'; s.dir = 1; set(s.f, Math.sin(yaw), 0, Math.cos(yaw)); set(s.up, 0, 1, 0); }); s.foot = afoot(); set(s.n, 0, 1, 0); }
  const F = s.foot, plunges = running || (was ? sp > 2 || drop > 4 : o.air > 0 && (drop > 3.5 || sp > 4.5));
  const most = plunges ? 17 : 6, k = Math.min(1, most / Math.max(most, sp)); v[0] *= k; v[2] *= k; if (bed && !plunges) { F.air = 1e-3; return true; }
  F.swim = 1; F.air = 0; F.skid = 0; F.wy = wy; F.tap = 0; F.burst = 0; F.dive = 0; F.plunge = 0;
  if (plunges) {
    s.ranIn = true;
    F.plunge = 1e-3; F.smack = false; F.skips = 0; F.tilt = 0;
    // off the board or off a run, you leave the ground head first
    if ((was || running) && v[1] > -2) { v[1] = Math.min(5.2, 2.6 + sp * 0.17); const push = running ? 1.25 : 1.05; v[0] *= push; v[2] *= push; }
  }
  return true;
}
/** It goes on getting deeper a few strides ahead: not a puddle, and not the way back out. */
function deeper(s, wy) {
  const { p, v, w } = s, l = Math.hypot(v[0], v[2]) || 1;
  return !w.raycast(p[0] + v[0] / l * 5, wy + 0.4, p[2] + v[2] / l * 5, 0, -1, 0, 3, _g) || _g.y < p[1] - 0.2;
}
/** What a body going under comes to rest on: a beach underfoot, the sea bed, or the little depth of a river through town. */
function floorUnder(w, x, z, wy) {
  if (w.raycast(x, wy + 0.4, z, 0, -1, 0, 3.2, _h)) { _floor.y = _h.y; _floor.solid = true; } else { const y = seabed(x, z); _floor.y = y < wy - 1.5 ? y + LIE : wy - 2.4; _floor.solid = false; }
  return _floor;
}
const _floor = { y: 0, solid: false };
/** Flying into the water: the arc over it, the smack, the long glide under, and back up. A fast flat entry skips off the top first. */
function plunge(s, dt, inp, wy) {
  const { p, v, w, f } = s, o = s.foot, rest = wy - DEPTH; o.plunge += dt;
  const lift = clamp(inp.lift || 0, -1, 1), { x: dx, z: dz, go } = aim(inp), open = seabed(p[0], p[2]) < wy - 3.5;
  let F = floorUnder(w, p[0], p[2], wy); const under = p[1] + clamp(wy - F.y - 0.1, 0.1, 1) < wy;
  if (under && !o.smack && v[1] <= 0) {
    const sp = Math.hypot(v[0], v[2]);
    if (sp > 12 && v[1] > -8 && o.skips < 2 && open) { o.skips++; v[1] = 3 + (sp - 12) * 0.16; v[0] *= 0.8; v[2] *= 0.8; p[1] = wy - 0.95; s.emit('skip', { speed: sp, n: o.skips, p: v3(p[0], wy, p[2]), v: v3(...v) }); }
    else { o.smack = o.plunge; s.emit('splashdown', { speed: Math.hypot(v[0], v[1], v[2]), p: v3(p[0], wy, p[2]), v: v3(...v) }); }
  }
  if (under && o.smack) {                                          // water drags far harder than air, and shoves you up
    const k = Math.exp(-1.25 * dt); v[0] *= k; v[2] *= k; v[1] = v[1] * Math.exp(-2.4 * dt) + 6.5 * dt;
    if (go) { const sp = Math.hypot(v[0], v[2]), t = damp(1.8, dt); v[0] += (dx * sp - v[0]) * t; v[2] += (dz * sp - v[2]) * t; }
  } else v[1] -= G * (s.grav || 1) * dt;
  p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 3, B[2] - 3); p[2] = clamp(p[2], B[1] + 3, B[3] - 3); solid(s, 0.3, BODY, dx, dz);
  F = floorUnder(w, p[0], p[2], wy); if (p[1] < F.y) { p[1] = F.y; if (v[1] < 0) v[1] = 0; const k = Math.exp(-(F.solid ? 3 : 1.5) * dt); v[0] *= k; v[2] *= k; }
  const pace = Math.hypot(v[0], v[2]); let head = Math.atan2(f[0], f[2]); if (pace > 0.6) head += wrapPi(Math.atan2(v[0], v[2]) - head) * damp(6, dt);
  const stand = () => { o.swim = 0; o.plunge = 0; o.dive = 0; o.tilt = 0; o.press = 0; set(s.up, 0, 1, 0); set(s.f, Math.sin(head), 0, Math.cos(head)); };
  // fetched up in the shallows: feet down
  if (o.smack && o.plunge - o.smack > 0.45 && F.solid && F.y > wy - SHALLOW && p[1] <= F.y + 0.02 && (pace < 3.4 || o.plunge > 2.5)) { stand(); o.air = 0; s.off[1] += p[1] - F.y; p[1] = F.y; v[1] = 0; set(s.n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; s.emit('wade', {}); return; }
  const was = o.dive; o.dive = open && o.smack && (p[1] < rest - 0.7 || was && p[1] < rest - 0.1) ? 1 : 0; if (o.dive && !was) s.emit('under', { p: v3(p[0], wy, p[2]) });
  if (o.smack && open && lift < -0.2) { o.plunge = 0; o.dive = 1; if (!was) s.emit('under', { p: v3(p[0], wy, p[2]) }); }                  // hold down and you keep going
  else if (o.smack && o.plunge - o.smack > 0.55 && v[1] >= -0.2 && p[1] >= rest - 0.12 || o.plunge > 9) { o.plunge = 0; o.dive = 0; v[1] = Math.min(v[1], 1.4); if (was) s.emit('surfaced', { p: v3(p[0], wy, p[2]) }); }
  s.airT = 0; copy(s.n, UP);
  const lean = clamp(Math.atan2(v[1], Math.max(2.5, pace)), -1.15, 1.15); o.tilt += (lean - o.tilt) * damp(7, dt);
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), sn = Math.sin(head), cs = Math.cos(head); set(f, sn * c, t, cs * c); set(s.up, -sn * t, c, -cs * t);
}

/** One step in the water. Same thumb as on foot; a tap is a strong stroke, or up and out when there is an edge in front. */
export function swim(s, dt, inp) {
  const { p, v, w, f } = s, o = s.foot; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.2; inp.jump = false; } else o.tap -= dt; if (o.climb) return climb(s, dt);
  const q = w.waterAt(p[0], p[2]); if (q > -1e3) { o.wy = q; o.out = 0; } else if ((o.out = (o.out || 0) + dt) > 0.3) { o.swim = 0; o.plunge = 0; o.air = 1e-3; return; } const wy = o.wy;
  if (o.plunge) return plunge(s, dt, inp, wy);
  const flow = current(p[0], p[1], p[2], _flow), pulled = flow.c && flow.k > 0.15 ? flow.c.id : null; if (pulled !== o.flow) { o.flow = pulled; if (pulled) s.emit('current', { id: pulled, name: flow.c.name, sub: flow.c.sub }); }
  const { x: dx, z: dz, m, go } = aim(inp), lift = clamp(inp.lift || 0, -1, 1), rest = wy - DEPTH + 0.035 * Math.sin(o.t * 2.1);
  // going under: ask for it, or be put there
  if (!o.dive && (lift < -0.2 || p[1] < rest - 3 && v[1] > -1)) { const bed = seabed(p[0], p[2]) + LIE; if (bed < rest - 0.6 || p[1] < rest - 3) { o.dive = 1; if (p[1] > rest - 1) { v[1] = Math.min(v[1], -2.4); s.emit('under', { p: v3(p[0], wy, p[2]) }); } } }
  if (o.tap > 0 && o.burst < 0.35) { o.burst = 1; o.tap = 0; s.emit('stroke', { big: true, speed: s.speed, p: v3(p[0], o.dive ? p[1] + 1 : wy, p[2]) }); if (go && !o.dive && bank(s, dx, dz)) return; } o.burst = Math.max(0, o.burst - dt * (o.dive ? 0.8 : 1.15));
  const top = o.dive ? DIVE : SWIM, want = go ? lerp(0.8, top, smoothstep(0.3, 0.95, m)) : 0, push = o.burst * (o.dive ? 6 : 2.6), flat = Math.hypot(f[0], f[2]) || 1, ux = go ? dx : f[0] / flat, uz = go ? dz : f[2] / flat; let ax = ux * (want + push) - v[0], az = uz * (want + push) - v[2]; const al = Math.hypot(ax, az), grip = (go || push > 0.2 ? 8 : 2.6) * dt; if (al > grip && al > 0) { ax *= grip / al; az *= grip / al; } v[0] += ax; v[2] += az;
  let head = Math.atan2(f[0], f[2]); if (go) { head += wrapPi(Math.atan2(dx, dz) - head) * damp(4.5, dt); set(f, Math.sin(head), 0, Math.cos(head)); }
  const ox = p[0], oy = p[1], oz = p[2], was = caveE(ox, oy + 1, oz);
  p[0] += (v[0] + flow.x) * dt; p[2] += (v[2] + flow.z) * dt;
  if (!o.dive) {                                                // on top the waves have their say as well, and a big one breaks over you
    const sea = shove(p[0], p[2], w.seaT || 0, _wave); p[0] += sea.x * dt; p[2] += sea.z * dt;
    if (flow.y < -1.2) { o.dive = 1; v[1] = flow.y; p[1] -= 0.3; s.emit('under', { p: v3(p[0], wy, p[2]) }); s.emit('dragged', { p: v3(p[0], wy, p[2]) }); }
    else if (sea.amp > 1.15 && o.t - (o.dunked || 0) > 6 && swell(p[0], p[2], w.seaT || 0) > sea.amp * 0.55) { o.dunked = o.t; o.plunge = 1e-3; o.smack = 1e-3; o.skips = 2; v[1] = -3.2 - sea.amp; v[0] += sea.x; v[2] += sea.z; s.emit('dunked', { p: v3(p[0], wy, p[2]), speed: 6 + sea.amp * 3, v: v3(sea.x, -4, sea.z) }); return; }
  }
  const B = s.bounds; p[0] = clamp(p[0], B[0] + 3, B[2] - 3); p[2] = clamp(p[2], B[1] + 3, B[3] - 3); const wall = solid(s, 0.3, BODY, dx, dz), b = !o.dive && w.boxes.length ? w.boxHit(p[0], wy + 0.2, p[2], 0.45) : null; if (b) { const x = p[0] - b.x, z = p[2] - b.z, l = Math.hypot(x, z) || 1; p[0] += x / l * 0.06; p[2] += z / l * 0.06; } o.press = go && wall > 0.4 && !o.dive ? o.press + dt : 0;
  const pace = Math.hypot(v[0], v[2]);

  if (o.dive) {                                                 // free in the water: hands off and you hang where you are
    v[1] += (lift * DIVE * (1 + o.burst * 0.7) - v[1]) * damp(4, dt); p[1] += (v[1] + flow.y) * dt;
    // the walls of the cave: through the door or not at all
    if (!atMouth(p[0], p[1] + 1, p[2])) {
      const now = caveE(p[0], p[1] + 1, p[2]), inner = 1 - 2 / CAVE.r, outer = 1 + 2 / CAVE.r;
      if (was <= inner + 0.02 && now > inner || was >= outer - 0.02 && now < outer) { p[0] = ox; p[1] = now > was ? Math.min(oy, p[1]) : Math.max(oy, p[1]); p[2] = oz; v[0] *= 0.5; v[2] *= 0.5; v[1] = 0; }
    }
    const bed = seabed(p[0], p[2]) + LIE; if (p[1] < bed) { p[1] = Math.min(bed, p[1] + 9 * dt); if (v[1] < 0) v[1] = 0; }
    // whatever stands on the bed (a sunken street, a wreck's deck) holds you up too
    if (v[1] <= 0.2 && w.raycast(p[0], p[1] + 0.7, p[2], 0, -1, 0, 0.7, _h) && _h.ny > 0.6 && p[1] < _h.y + 0.05) { p[1] = _h.y + 0.05; if (v[1] < 0) v[1] = 0; }
    if (p[1] >= rest && lift > -0.2) { p[1] = rest; o.dive = 0; s.emit('surfaced', { p: v3(p[0], wy, p[2]) }); v[1] = Math.min(v[1], 0.6); }
    else if (p[1] > rest) p[1] = rest;
    if (!o.found && caveE(p[0], p[1] + 1, p[2]) < 0.96) { o.found = true; s.emit('squidCave', {}); }
  } else {                                                      // up and down: falling in, under for a moment, then bobbing
    if (p[1] > rest + 0.3) v[1] -= G * dt; else v[1] += clamp((rest - p[1]) * 15 - v[1] * 5.2, -90, 40) * dt; p[1] += v[1] * dt;
  }
  if ((!o.dive || p[1] > wy - 3.6) && w.raycast(p[0], wy + 0.4, p[2], 0, -1, 0, 0.4 + DEPTH + 2.6, _h)) { const y = _h.y; if (y > wy - SHALLOW && v[1] > -3) { o.swim = 0; o.dive = 0; o.air = 0; o.press = 0; s.off[1] += p[1] - y; p[1] = y; v[1] = 0; set(s.n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; set(s.up, 0, 1, 0); set(s.f, Math.sin(head), 0, Math.cos(head)); s.emit('wade', {}); return; } if (p[1] < y) { p[1] = y; if (v[1] < 0) v[1] = 0; } }
  if (o.press > 0.12 && bank(s, dx, dz)) return;

  // arms
  const a = o.phase; o.phase = (a + dt * (0.32 + clamp01(pace / SWIM) * 0.62 + o.burst * 0.3)) % 1; if (!o.dive && pace > 0.7) for (const at of [0.04, 0.54]) if (a < at && o.phase >= at) s.emit('stroke', { speed: pace, side: at < 0.5 ? 1 : -1, p: v3(p[0] + f[0] * 0.7, wy, p[2] + f[2] * 0.7) }); s.airT = 0; copy(s.n, UP);
  // a diver leans the way they are going: head down to dive, up to rise
  const want2 = o.dive ? clamp(Math.atan2(v[1], Math.max(2.5, pace)), -1.15, 1.15) : 0; o.tilt = (o.tilt || 0) + (want2 - (o.tilt || 0)) * damp(5, dt); if (!o.dive && Math.abs(o.tilt) < 0.02) o.tilt = 0;
  const c = Math.cos(o.tilt), t = Math.sin(o.tilt), sn = Math.sin(head), cs = Math.cos(head); set(f, sn * c, t, cs * c); set(s.up, -sn * t, c, -cs * t);
}
/** Somewhere to stand straight ahead, over an edge the hands can reach: starts the heave. */
function bank(s, dx, dz) {
  const { p, w, v } = s, o = s.foot, wy = o.wy, most = wy + HEAVE; let top = -Infinity;
  for (let d = 0.4; d < 1.9; d += 0.15) {
    const x = p[0] + dx * d, z = p[2] + dz * d; if (!w.raycast(x, most + 0.5, z, 0, -1, 0, HEAVE + 0.5 - 0.1, _h)) { if (top > -1e3) return false; continue; } if (_h.y > most) return false; const y = _h.y; top = Math.max(top, y);
    if (_h.ny < 0.8 || _h.surf === SURF.NORIDE || y < top - 1.3 || w.waterAt(x, z) > y - 0.05) continue; const surf = _h.surf;
    if (w.raycast(x, y + 0.05, z, 0, 1, 0, 1.6, _g) || w.raycast(p[0], wy + 0.1, p[2], 0, 1, 0, top - wy + 0.9, _g) || w.raycast(p[0], top + 0.4, p[2], dx, 0, dz, d + 0.24, _g) || w.sphere(x, y + 0.75, z, 0.2, _s)) continue;
    const h = top - p[1]; set(s.up, 0, 1, 0); o.tilt = 0; o.climb = { a: v3(...p), b: v3(x, y, z), h, t: 0, dur: 0.5 + 0.18 * h, dx, dz, surf, over: top - y }; o.swim = 0; o.air = 0; o.skid = 0; o.press = 0; set(s.f, dx, 0, dz); set(v, 0, 0, 0); s.emit('swimOut', { h: top - wy, surf, p: v3(p[0], wy, p[2]) }); return true;
  }
  return false;
}
const UP = [0, 1, 0], BODY = [0.62, 1.02, 1.42], _h = {}, _g = {}, _s = {}, _flow = {}, _wave = {};
