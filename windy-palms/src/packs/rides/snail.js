// A very large snail. It is in no hurry, but it does not care which way up the ground is: glide into a wall and keep
// going and it walks straight up it, over the top and on. Tap for a slimy dash on the flat, or to let go of a wall.
//
// `p` is where its foot meets the ground, or the wall when it is on one.
import { defineRide } from '../registry.js';
import { Shape } from '../../life/shape.js';
import { v3, set, clamp, damp, wrapPi } from '../../core/math.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, throttle, GRAV } from './common.js';

export const TOP = 6.5, DASH = 17, CLIMB = 7, SIDE = 3.5;
const OFF = 0.3, REACH = 1.9, TAU = Math.PI * 2;
const _a = {}, _b = {}, _f = [0, 0, 1];

/** A wall (something too steep to walk on) within `reach` along (sn, cs) at height y, or null. */
function wall(w, x, y, z, sn, cs, reach, out) { return w.raycast(x, y, z, sn, 0, cs, reach, out) && Math.abs(out.ny) < 0.35 ? out : null; }

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.dash === undefined) Object.assign(o, { air: 0, peak: p[1], wall: null, dash: 0, hold: 0 });      // (walking has its own `climb`: ladders)
  const x = clamp(inp.mx || 0, -1, 1), gas = throttle(inp), tap = tapped(o, inp);
  o.dash = Math.max(0, o.dash - dt); o.hold = Math.max(0, o.hold - dt);
  if (o.wall) climbing(s, o, A, dt, x, gas, tap); else gliding(s, o, A, dt, x, gas, tap);
  keepIn(s);
  A.trail = o.wall ? 1 : o.air <= 0 && Math.hypot(v[0], v[2]) > 1 ? 1 : 0; A.climbing = !!o.wall;
  done(s, o);
  if (!o.wall && o.air <= 0 && (s.safeT += dt) > 0.7 && !w.boxHit(p[0], p[1] + 0.5, p[2], 2)) s.keep(p, set(_f, Math.sin(o.yaw), 0, Math.cos(o.yaw)), true);
}

function gliding(s, o, A, dt, x, gas, tap) {
  const { p, v, w } = s;
  if (Math.abs(x) > 0.1) o.yaw = wrapPi(o.yaw - x * 2.1 * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), onGround = o.air <= 0;
  if (tap && onGround && o.dash <= 0) { o.dash = 2.2; s.squashV += 2; s.emit('boing', { p: v3(...p), speed: 9 }); }
  const top = o.dash > 0 ? DASH : TOP;
  let fwd = v[0] * sn + v[2] * cs, side = v[0] * cs - v[2] * sn;
  if (onGround) { const want = o.dash > 0 ? DASH : gas > 0 ? top * gas : gas * 3; fwd += clamp(want - fwd, -14 * dt, (o.dash > 0 ? 30 : 7) * dt); side -= side * damp(8, dt); }
  v[0] = sn * fwd + cs * side; v[2] = cs * fwd - sn * side;

  // a wall ahead, and pushing on at it: up we go
  if (onGround && gas > 0.3 && o.hold <= 0) {
    const hit = wall(w, p[0], p[1] + 0.75, p[2], sn, cs, REACH, _a);
    if (hit) {
      let nx = hit.nx, nz = hit.nz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * sn + nz * cs > 0) { nx = -nx; nz = -nz; }
      o.wall = { nx, nz }; o.dash = 0; o.air = 0; p[0] = hit.x + nx * OFF; p[2] = hit.z + nz * OFF; p[1] += 1.0; set(v, 0, 0, 0); o.yaw = Math.atan2(-nx, -nz); orient(s, o.yaw, Math.PI / 2, 0); s.squashV += 1.5; s.emit('splat', { p: v3(...p) });
      return;
    }
  }
  p[0] += v[0] * dt; p[2] += v[2] * dt;
  const lost = walls(s, o.yaw, [0, 0.9], 0.55, [0.75], 0.35);
  if (lost > 8) s.squashV -= 1.5;

  const hit = below(w, p[0], p[1] + 1.3, p[2], 3.5 + Math.max(0, -v[1]) * dt * 2), wy = w.waterAt(p[0], p[2]);
  let g = hit ? hit.y : -1e9; const water = wy > -1e3 && wy - 0.35 > g;
  if (water) g = wy - 0.35 + Math.sin(o.t * 1.7 + p[2] * 0.2) * 0.05;              // it floats, shell up, and paddles
  if (water && onGround) { const k = Math.hypot(v[0], v[2]); if (k > 3.2) { const d = damp(2, dt); v[0] -= v[0] * d; v[2] -= v[2] * d; } }
  v[1] -= GRAV * (s.grav || 1) * dt; const ny = p[1] + v[1] * dt;
  if (ny <= g && g - p[1] < 0.8) {
    if (!onGround && v[1] < -9) { s.squashV -= Math.min(5, -v[1] * 0.25); s.emit('splat', { p: v3(...p) }); }
    p[1] = g; v[1] = 0; o.air = 0;
  } else if (onGround && g > -1e8 && p[1] - g < 0.5 && v[1] <= 0.5) { p[1] = g; v[1] = 0; }
  else { o.air = Math.max(o.air, 1e-4) + dt; p[1] = ny; o.peak = Math.max(o.peak, p[1]); }
  if (o.air <= 0) o.peak = p[1];
  o.sp = v[0] * sn + v[2] * cs; o.alt = o.air > 0 && g > -1e8 ? Math.max(0, p[1] - g) : 0;
  orient(s, o.yaw, 0, 0);
}

function climbing(s, o, A, dt, x, gas, tap) {
  const { p, v, w } = s; let { nx, nz } = o.wall;
  const tx = nz, tz = -nx;                                        // to the right, facing the wall
  if (tap) { o.wall = null; o.hold = 0.8; o.air = 1e-3; o.peak = p[1]; v[0] = nx * 5; v[2] = nz * 5; v[1] = 4; o.yaw = Math.atan2(nx, nz); orient(s, o.yaw, 0, 0); s.emit('splat', { p: v3(...p) }); return; }
  const up = gas > 0.05 ? CLIMB * gas : gas < -0.05 ? CLIMB * gas : 0;
  // nothing comes through an overhang
  const roof = up > 0 && w.raycast(p[0] + nx * 0.4, p[1] + 0.6, p[2] + nz * 0.4, 0, 1, 0, 1.2, _b);
  const vy = roof ? 0 : up, vs = x * SIDE * (Math.abs(x) > 0.1 ? 1 : 0);
  p[1] += vy * dt; p[0] += tx * vs * dt; p[2] += tz * vs * dt; set(v, tx * vs, vy, tz * vs);
  // hold on: look back into the wall at the middle, at the head and at the tail
  const probe = (dy, out) => wall(w, p[0] + nx * 1.0, p[1] + dy, p[2] + nz * 1.0, -nx, -nz, 2.4, out);
  const head = probe(0.9, _a), mid = probe(0, _b) || probe(-0.8, _b);
  if (!head && vy > 0) {                                           // the top: over the edge and on to whatever is there
    const ox = p[0] - nx * 1.7, oz = p[2] - nz * 1.7, top = below(w, ox, p[1] + 2.2, oz, 4.5);
    if (top && top.y < p[1] + 2.0 && top.ny > 0.6) { o.wall = null; p[0] = ox; p[1] = top.y; p[2] = oz; set(v, -nx * 2.5, 0, -nz * 2.5); o.air = 0; o.peak = p[1]; o.hold = 0.5; orient(s, o.yaw, 0, 0); s.squashV += 2; return; }
    o.wall = null; o.hold = 0.5; o.air = 1e-3; o.peak = p[1]; set(v, -nx * 4, 6, -nz * 4); p[1] += 0.3; orient(s, o.yaw, 0, 0); return;      // a thin one: hop it
  }
  const hit = head && !mid ? head : mid;
  if (!hit) { o.wall = null; o.hold = 0.6; o.air = 1e-3; o.peak = p[1]; v[0] = nx * 1.5; v[2] = nz * 1.5; orient(s, o.yaw, 0, 0); return; }
  // stay the same way off it, and turn with it if it curves
  let mx = hit.nx, mz = hit.nz; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; if (mx * nx + mz * nz < 0) { mx = -mx; mz = -mz; }
  const out = (p[0] - hit.x) * mx + (p[2] - hit.z) * mz; p[0] += mx * (OFF - out); p[2] += mz * (OFF - out);
  nx += (mx - nx) * damp(10, dt); nz += (mz - nz) * damp(10, dt); const n = Math.hypot(nx, nz) || 1; o.wall.nx = nx / n; o.wall.nz = nz / n;
  o.yaw = Math.atan2(-nx, -nz); o.air = 0; o.peak = p[1]; o.sp = vy; o.alt = 0;
  orient(s, o.yaw, Math.PI / 2, 0);
  // back down on the ground
  if (vy < 0) { const g = below(w, p[0] + nx * 0.5, p[1] + 0.4, p[2] + nz * 0.5, 1.6); if (g && p[1] - g.y < 1.1) { o.wall = null; o.hold = 0.3; p[1] = g.y; p[0] += nx * 1.2; p[2] += nz * 1.2; set(v, 0, 0, 0); orient(s, o.yaw, 0, 0); } }
}

// ------------------------------------------------------------------ what it looks like
/** The soft part: foot, neck and head with its eyes out on stalks. Slot 2 = skin. */
function body() {
  const s = new Shape({ gloss: 1.1, slot: 2, c: 0xffffff });
  s.body([[-1.75, 0.06, 0.0, 0.14], [-1.3, 0.4, 0.0, 0.34], [-0.4, 0.58, 0.0, 0.52], [0.6, 0.52, 0.0, 0.58], [1.15, 0.4, 0.04, 0.82], [1.5, 0.3, 0.3, 1.04], [1.72, 0.12, 0.55, 0.94]], { r: 0.2 });
  s.at(0, 1.02, 1.45, () => s.ball(0.38, 0.36, 0.38, 12, 8));
  for (const side of [-1, 1]) {
    s.rod([side * 0.16, 1.28, 1.52], [side * 0.34, 1.96, 1.74], 0.07);
    s.with({ slot: 0, c: 0xfff8ee }, () => s.at(side * 0.35, 2.05, 1.76, () => s.ball(0.17, 0.17, 0.17, 10, 7)));
    s.with({ slot: 0, c: 0x171020 }, () => s.at(side * 0.36, 2.07, 1.92, () => s.ball(0.075, 0.09, 0.06, 7, 5)));
    s.rod([side * 0.14, 0.88, 1.76], [side * 0.22, 0.8, 2.02], 0.04);
  }
  s.with({ slot: 0, c: 0x3a2030 }, () => { s.rod([-0.14, 0.93, 1.8], [-0.05, 0.89, 1.83], 0.025); s.rod([-0.05, 0.89, 1.83], [0.05, 0.89, 1.83], 0.025); s.rod([0.05, 0.89, 1.83], [0.14, 0.93, 1.8], 0.025); });
  s.with({ slot: 0, c: 0xff8a9a }, () => { for (const side of [-1, 1]) s.at(side * 0.3, 0.99, 1.68, () => s.ball(0.085, 0.06, 0.05, 7, 5)); });
  return s;
}
/** The house: a coil wound in the upright plane, with a saddle cloth on top. Slot 1 = shell. */
function shell() {
  const s = new Shape({ gloss: 1.2, slot: 1, c: 0xffffff }), n = 46;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = 2.5 - t * TAU * 2.15, R = 0.78 * (1 - t) ** 1.15, r = 0.56 * (1 - t * 0.78);
    const y = 1.14 + Math.sin(a) * R, z = -0.45 + Math.cos(a) * R;
    s.with(i % 6 < 2 ? { slot: 0, c: 0xfff0d8 } : {}, () => s.at(0, y, z, () => s.ball(r * 0.94 + 0.04, r, r, 11, 7)));
  }
  s.with({ slot: 0, c: 0xd8433a, gloss: 0.3 }, () => s.at(0, 2.42, -0.45, () => s.ball(0.42, 0.09, 0.5, 10, 5)));
  return s;
}
/** The body breathes a little along the ground and wobbles as it climbs. */
const wobble = (M, h, k, t) => { M.z = Math.sin(t * 5) * 0.06 * (h.anim?.trail || 0); };

function extras(group) {
  const slime = puffs(group, 'pack-snail-slime', 90, 1.6), last = new Map();
  return {
    begin() {},
    draw(h, t) {
      const A = h.anim; if (!A?.trail) return; if (t - (last.get(h) || 0) < 0.09) return; last.set(h, t);
      slime.add(h.x, h.y + 0.04, h.z, 0, 0, 0, 0.2 + Math.random() * 0.12, 2.6, 0xbff0d0, 0);
    },
    end(t) { slime.update(t); },
  };
}

defineRide({
  kind: 'snail', name: 'Giant snail', button: 'Ride the snail',
  icon: icon('<path d="M3 18h15c2 0 3-2 3-5V7M19 7l-1.500-3M21 7l1-3"/><circle cx="10" cy="11" r="6"/><circle cx="10" cy="11" r="2.500"/>'),
  near: ['Ride the snail', 'Press H to climb on. Glide into a wall to go up it, Space dashes or lets go, F gets off', 'RB to climb on. Stick into a wall to climb, A dashes or lets go, LB gets off', 'Tap the snail button to climb on'],
  tip: 'Glide into any wall and keep going: straight up it. Pull back to come down, tap to dash or let go',
  arrive: 'No hurry', leave: 'Climb off',
  how: 'car', flies: false,
  form: { a: -1.2, b: 1.2, r: 0.8, top: 2.2, reach: 3.5, out: [[1.9, 0], [-1.9, 0], [0, -2.8], [0, 2.8]] },
  step,
  view: rig('snail', [{ shape: body, crease: 50, move: wobble }, { shape: shell, crease: 50 }], { extras }),
  camera: { dist: 8.5, portraitDist: 11.5, height: 2.6, pitch: -0.05 },
  pose: { type: 'drive', seat: 2.45, z: -0.45, lean: 0.12, feet: 1.95, footz: -0.05, splay: 0.42, hands: [-0.05, -0.3, 0.5] },
  spots: [
    { id: 'snail-city', name: 'Marmalade', at: [-32, 104.2, -470, 0], c1: 0xf28a5a, c2: 0x7ad8a8 },
    { id: 'snail-castle', name: 'Dumpling', at: [1440, 4.4, 3040, 180], c1: 0x9b6bff, c2: 0xffc23f },
  ],
});
