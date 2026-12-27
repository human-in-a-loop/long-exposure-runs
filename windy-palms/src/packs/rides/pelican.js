// A pelican big enough to ride. Nothing is held down to make it go up: every tap is one beat of the wings. In between
// it glides, faster nose down and slower with the thumb pulled back, and a dive can be traded for height again. Low
// over the sea at a good clip it skims along and scoops up fish, and a full pouch is a heavy thing to flap about.
import { defineRide } from '../registry.js';
import { Shape } from '../../life/shape.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { WAKE } from '../../life/decals.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle } from './common.js';

const FLOAT = 0.55, CEIL = 650, TAU = Math.PI * 2, FULL = 8;
const _s = {};

function beat(s, o, power) {
  const { v } = s; o.flapT = 0; v[1] = Math.min(Math.max(v[1], -2.5) + 6.8 * power, 9 * power); s.squashV += 1.6; s.emit('footJump', {}); s.emit('cast', {});
}
const splash = (s, x, y, z, speed) => s.emit('splashdown', { speed, p: v3(x, y, z), v: v3(...s.v) });

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.flapT === undefined) Object.assign(o, { sp: 0, flapT: 9, bank: 0, pitch: 0, fish: 0, skim: 0, told: 0, plunge: -9 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), gas = throttle(inp), tap = tapped(o, inp);
  o.wheel += (x - o.wheel) * damp(8, dt); o.flapT += dt;
  const under = below(w, p[0], p[1] + 1.2, p[2], 700), gy = under ? under.y : -1e4, wy = w.waterAt(p[0], p[2]), sea = wy > gy, floor = sea ? wy - FLOAT : gy, power = 1 - o.fish * 0.04;
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
  if (o.air <= 0) {
    // ---- waddling about, or paddling
    let sp = v[0] * sn + v[2] * cs; const want = gas > 0 ? gas * (sea ? 7 : 5.5) : gas * 2;
    sp += clamp(want - sp, -14 * dt, 9 * dt);
    o.yaw = wrapPi(o.yaw - o.wheel * 2.5 * dt * (sp < -0.3 ? -1 : 1)); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    v[0] = sn * sp; v[1] = 0; v[2] = cs * sp; p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
    walls(s, o.yaw, [1.1, -0.9], 0.6, [1.0]); o.sp = sp;
    const u = below(w, p[0], p[1] + 1.15, p[2], 6), w2 = w.waterAt(p[0], p[2]), g = u ? u.y : -1e4, f = w2 > g ? w2 - FLOAT : g;
    if (f < p[1] - 1.2) o.air = 1e-3;                                                       // walked off the edge of something
    else p[1] = f + (w2 > g ? Math.sin(o.t * 2.3) * 0.05 : 0);
    if (tap && o.flapT > 0.24) { o.air = 1e-3; p[1] += 0.12; o.sp = Math.max(sp, 7); v[0] = sn * o.sp; v[2] = cs * o.sp; beat(s, o, power); v[1] = 8.4 * power; if (sea) splash(s, p[0], wy, p[2], 6); }
    // whatever is in the pouch goes down on dry land
    if (!sea && o.fish > 0 && Math.abs(sp) < 1) { o.skim += dt; if (o.skim > 0.8) { o.skim = 0; o.fish--; s.emit('plop', { p: v3(p[0] + sn * 1.6, p[1] + 0.2, p[2] + cs * 1.6) }); s.squashV -= 0.8; if (!o.fish) note(s, 'Gulp. All gone', 'wave'); } }
    o.bank += (0 - o.bank) * damp(8, dt); o.pitch += (0 - o.pitch) * damp(8, dt);
    o.alt = 0;
  } else {
    // ---- on the wing
    const dive = clamp01((y - 0.35) / 0.5), flare = clamp01((-y - 0.35) / 0.5), want = lerp(lerp(15.5, 28, dive), 8.5, flare);
    const sink = -lerp(lerp(2.1, o.flapT > 0.6 ? 10.5 : 2.4, dive), 1.0, flare);           // flapping forwards climbs; thumb forward with still wings dives
    if (o.sp < want) o.sp = Math.min(want, o.sp + (dive ? 11 : 4) * dt); else o.sp = Math.max(want, o.sp - (flare ? 8 : 2.5) * dt);
    const zoom = flare > 0 && o.sp > 11;
    if (zoom) { const give = (o.sp - 11) * 2.6 * flare * dt; v[1] += give * 1.2; o.sp -= give * 0.5; }                    // pull up: speed into height
    if (tap && o.flapT > 0.24) { beat(s, o, power); o.sp = Math.min(o.sp + 2.3, 28); }
    v[1] += (sink - v[1]) * damp(v[1] > sink ? (zoom ? 0.6 : 1.45) : 2.6, dt);
    const low = p[1] - wy, skimming = sea && o.sp > 10 && dive < 0.5 && low < 1.6 && v[1] < 2 && v[1] > -7 && o.flapT > 0.4;
    if (skimming) v[1] += ((0.2 - low) * 4 - v[1]) * damp(6, dt);                            // a cushion of air over the sea
    o.yaw = wrapPi(o.yaw - o.wheel * lerp(1.9, 1.25, clamp01(o.sp / 28)) * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    if (p[1] > CEIL) v[1] = Math.min(v[1], 0);
    v[0] = sn * o.sp; v[2] = cs * o.sp; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; o.air += dt; keepIn(s);
    // bumping into things: pelicans bounce
    for (const [a, hi, r] of [[1.6, 1.6, 0.6], [0, 1.0, 0.85]]) {
      if (!w.sphere(p[0] + sn * a, p[1] + hi, p[2] + cs * a, r, _s) || _s.y > 0.75) continue;
      const l = Math.hypot(_s.x, _s.y, _s.z) || 1, nx = _s.x / l, ny = _s.y / l, nz = _s.z / l, into = -(v[0] * nx + v[1] * ny + v[2] * nz), k = Math.min(1, _s.depth);
      p[0] += nx * k; p[1] += ny * k; p[2] += nz * k;
      if (into > 1) { v[1] += ny * into; o.yaw = wrapPi(o.yaw + (nx * cs - nz * sn > 0 ? 1 : -1) * 0.5); o.sp = Math.max(4, o.sp * 0.6); if (into > 6) { s.emit('crash', { speed: into, kind: 'pelican' }); s.squashV -= 2; A.feathers = 1; } }
      break;
    }
    // touching down
    const u = below(w, p[0], p[1] + Math.max(1.5, -v[1] * dt + 1), p[2], 700), w2 = w.waterAt(p[0], p[2]), g = u ? u.y : -1e4, wet = w2 > g, f = wet ? w2 - FLOAT : g;
    o.alt = Math.max(0, p[1] - (wet ? w2 : g));
    if (p[1] <= f && v[1] <= 0.5) {
      p[1] = f;
      if (wet && dive > 0.5 && v[1] < -5) {          // a plunge: in head first, and up again with a mouthful
        splash(s, p[0], w2, p[2], 16); v[1] = 7; p[1] = f + 0.1; o.sp *= 0.7; o.fish = Math.min(FULL, o.fish + 2); if (o.t - o.plunge > 3) s.emit('zone', { name: 'Plunge dive', sub: 'Two for the pouch' }); o.plunge = o.t;
      } else {
        if (wet) splash(s, p[0], w2, p[2], 3 - v[1]); else if (-v[1] > 3) s.emit('touchdown', { speed: -v[1], wet: false, p: v3(...p) });
        s.squashV -= Math.min(3, -v[1] * 0.3); o.air = 0; v[1] = 0; o.sp *= wet ? 0.5 : 0.55; v[0] = sn * o.sp; v[2] = cs * o.sp; o.alt = 0; o.skim = 0;
      }
    } else if (wet && p[1] - w2 < 0.75 && o.sp > 10 && o.fish < FULL) {
      o.skim += dt;
      if (o.skim > 0.75) { o.skim = 0; o.fish++; const at = v3(p[0] + sn * 2.5, w2, p[2] + cs * 2.5); s.emit('stroke', { big: false, speed: o.sp, p: at }); s.emit('plop', { p: at }); if (!o.told) { o.told = 1; note(s, 'Gulp! Skim the sea to fill the pouch', 'wave'); } if (o.fish === FULL) s.emit('zone', { name: 'A full pouch', sub: 'Heavy going. Land and swallow' }); }
    }
    o.bank += (o.wheel * 0.55 - o.bank) * damp(4, dt); o.pitch += ((o.air > 0 ? clamp(v[1] * 0.04, -0.55, 0.34) : 0) - o.pitch) * damp(6, dt);
  }
  o.roll = o.bank; orient(s, o.yaw, o.pitch, o.bank);
  // what the drawing shows
  A.air = o.air > 0; A.walk = ((A.walk || 0) + Math.abs(o.sp) * dt * 3.2) % TAU; A.pace = o.air > 0 ? 0 : Math.abs(o.sp); A.sea = sea && o.air <= 0; A.fish = o.fish; A.speed = o.sp;
  A.dive = o.air > 0 ? clamp01((y - 0.35) / 0.5) : 0; A.flare = o.air > 0 ? clamp01((-y - 0.35) / 0.5) : 0; A.beat = o.flapT;
  done(s, o);
}

// ------------------------------------------------------------------ what it looks like

const WHITE = { c: 0xf6f3ec, gloss: 0.25 }, SHADE = { c: 0xcfccd6, gloss: 0.2 }, BLACK = { c: 0x2c2833, gloss: 0.2 }, BILL = { c: 0xf2922a, gloss: 0.55 }, POUCH = { c: 0xf8c04a, gloss: 0.3 }, LEG = { c: 0xee8a2c, gloss: 0.3 };
/** A round tapering limb between two points in the y-z plane. */
function limb(s, a, b, r0, r1, n = 9) { const dy = b[1] - a[1], dz = b[2] - a[2]; s.at(a[0], a[1], a[2], { pitch: Math.atan2(dz, dy) }, () => s.cyl(0, Math.hypot(dy, dz), r0, r1, n)); }
function body() {
  const s = new Shape();
  s.with(WHITE, () => {
    s.body([[-1.9, 0.08, 1.06, 1.2, 0.05], [-1.35, 0.36, 0.86, 1.38, 0.24], [-0.55, 0.58, 0.64, 1.5, 0.38], [0.35, 0.62, 0.6, 1.52, 0.4], [1.05, 0.46, 0.74, 1.48, 0.3], [1.45, 0.22, 0.95, 1.42, 0.16]], { r: 0.34, k: 3 });
    limb(s, [0, 1.12, 1.18], [0, 1.72, 1.72], 0.28, 0.17); limb(s, [0, 1.66, 1.7], [0, 2.3, 1.66], 0.18, 0.14); limb(s, [0, 2.25, 1.65], [0, 2.52, 1.92], 0.15, 0.17);
    s.at(0, 1.7, 1.71, () => s.ball(0.18, 0.18, 0.18, 9, 6)); s.at(0, 2.28, 1.66, () => s.ball(0.155, 0.155, 0.155, 9, 6));
    s.at(0, 2.52, 1.98, () => s.ball(0.23, 0.22, 0.29, 11, 8));
  });
  s.with(SHADE, () => { for (const [a, x] of [[-0.35, -0.22], [0, 0], [0.35, 0.22]]) s.at(x * 0.5, 1.12, -1.75, { yaw: -a * 0.8, pitch: -0.12 }, () => s.body([[-0.75, 0.16, -0.025, 0.025], [0, 0.1, -0.04, 0.04]], { r: 0.02 })); });
  for (const x of [-1, 1]) {
    s.with({ c: 0xf9e27a, gloss: 0.3 }, () => s.at(x * 0.17, 2.57, 2.1, () => s.ball(0.075, 0.085, 0.085, 8, 6)));
    s.with(BLACK, () => s.at(x * 0.232, 2.575, 2.13, () => s.ball(0.035, 0.05, 0.05, 7, 5)));
  }
  s.with({ slot: 2, gloss: 0.3 }, () => { for (const [z, y, tilt] of [[1.84, 2.72, -0.5], [1.72, 2.68, -0.9], [1.66, 2.6, -1.25]]) s.at(0, y, z, { pitch: tilt }, () => s.body([[-0.02, 0.035, 0, 0.2], [0.02, 0.035, 0, 0.2]], { r: 0.015 })); });
  // the upper bill, long and straight, with the little hook at the end
  s.with(BILL, () => { s.body([[2.18, 0.14, 2.38, 2.53, 0.09], [2.7, 0.11, 2.3, 2.42, 0.07], [3.4, 0.07, 2.19, 2.27, 0.04]], { r: 0.05 }); limb(s, [0, 2.24, 3.38], [0, 2.08, 3.45], 0.06, 0.015, 7); });
  // a saddle blanket and something to hold on to
  s.with({ slot: 1, gloss: 0.35 }, () => s.body([[-0.55, 0.45, 1.44, 1.555, 0.36], [0.45, 0.47, 1.44, 1.565, 0.38]], { r: 0.05 }));
  s.with({ slot: 2, gloss: 0.35 }, () => { for (const z of [-0.52, 0.42]) s.body([[z - 0.04, 0.49, 1.4, 1.575, 0.4], [z + 0.04, 0.49, 1.4, 1.575, 0.4]], { r: 0.04 }); });
  s.with({ c: 0x8a5a36, gloss: 0.1 }, () => { s.rod([-0.14, 1.56, 0.56], [-0.08, 2.0, 0.66], 0.025); s.rod([0.14, 1.56, 0.56], [0.08, 2.0, 0.66], 0.025); s.rod([-0.2, 2.0, 0.66], [0.2, 2.0, 0.66], 0.03); });
  return s;
}
/** The pouch hangs from the bill; drawn about the hinge of the jaw so that it can swell. */
function pouch() {
  const s = new Shape();
  s.with(POUCH, () => s.body([[0, 0.12, -0.17, 0, 0.11], [0.3, 0.13, -0.38, -0.05, 0.1], [0.75, 0.085, -0.3, -0.11, 0.07], [1.18, 0.035, -0.22, -0.18, 0.03]], { r: 0.07 }));
  return s;
}
/** One wing, out along +x from the shoulder. */
function wing() {
  const s = new Shape();
  // [x, top, thick, leading edge z, trailing edge z]
  const panel = (A, B, top, under) => {
    const [x0, y0, t0, l0, r0] = A, [x1, y1, t1, l1, r1] = B;
    s.with(top, () => { s.quad([x0, y0, l0], [x1, y1, l1], [x1, y1, r1], [x0, y0, r0]); s.quad([x0, y0, l0], [x0, y0 - t0, l0], [x1, y1 - t1, l1], [x1, y1, l1]); });
    s.with(under, () => { s.quad([x0, y0 - t0, r0], [x1, y1 - t1, r1], [x1, y1 - t1, l1], [x0, y0 - t0, l0]); s.quad([x1, y1, r1], [x1, y1 - t1, r1], [x0, y0 - t0, r0], [x0, y0, r0]); s.quad([x1, y1, l1], [x1, y1 - t1, l1], [x1, y1 - t1, r1], [x1, y1, r1]); });
  };
  const a = [0, 0, 0.18, 0.45, -0.65], b = [1.1, 0.06, 0.13, 0.55, -0.62], c = [2.2, 0.04, 0.08, 0.42, -0.6], d = [3.1, 0.0, 0.05, 0.18, -0.55];
  panel(a, b, WHITE, SHADE); panel(b, c, WHITE, SHADE);
  panel([1.1, 0.05, 0.05, -0.55, -0.9], [2.2, 0.03, 0.04, -0.52, -0.92], BLACK, BLACK);          // secondaries
  panel(c, d, BLACK, BLACK);
  for (let i = 0; i < 4; i++) { const z = 0.14 - i * 0.2; panel([3.05, -0.01 - i * 0.004, 0.03, z, z - 0.14], [3.75 - i * 0.12, 0.0, 0.015, z - 0.2 - i * 0.05, z - 0.27 - i * 0.05], BLACK, BLACK); }   // finger feathers
  return s;
}
const mirrored = (fn) => () => { const s = new Shape(), one = fn(); s.at(0, 0, 0, { sx: -1 }, () => { for (const t of one.t) s.with(t.S, () => s.tri(...t.p)); }); return s; };
function folded() {
  const s = new Shape();
  for (const x of [-1, 1]) {
    s.with(SHADE, () => s.at(x * 0.57, 1.17, -0.05, { yaw: x * 0.09 }, () => s.body([[-1.15, 0.035, -0.1, 0.1], [-0.3, 0.09, -0.24, 0.24], [0.55, 0.09, -0.22, 0.2], [0.9, 0.03, -0.08, 0.08]], { r: 0.07 })));
    s.with(BLACK, () => s.at(x * 0.46, 1.17, -1.38, { yaw: x * 0.22, pitch: -0.08 }, () => s.body([[-0.55, 0.01, -0.03, 0.03], [0.25, 0.06, -0.12, 0.1]], { r: 0.03 })));
  }
  return s;
}
function leg() {
  const s = new Shape();
  s.with(LEG, () => {
    limb(s, [0, 0, 0], [0, -0.62, 0.02], 0.085, 0.055, 8);
    s.tri([0, -0.6, -0.04], [-0.24, -0.66, 0.42], [0.24, -0.66, 0.42]); s.tri([0.24, -0.66, 0.42], [-0.24, -0.66, 0.42], [0, -0.6, -0.04]);
    for (const x of [-0.22, 0, 0.22]) s.rod([0, -0.62, 0], [x, -0.655, 0.44], 0.022);
  });
  return s;
}

/** How high the wings are (radians), from how long ago the last beat was. */
const flapping = (beat) => (beat < 0.11 ? lerp(0.25, 0.85, beat / 0.11) : beat < 0.3 ? lerp(0.85, -0.6, (beat - 0.11) / 0.19) : beat < 0.55 ? lerp(-0.6, 0.12, (beat - 0.3) / 0.25) : 0.12);
function pose(M, h, side, t) {
  const A = h.anim, air = h.on ? A?.air : h.sky > 0;
  if (!air) { M.hide = true; return; }
  const up = h.on ? flapping(A.beat) + Math.sin(t * 2.6) * 0.035 + A.flare * 0.3 - A.dive * 0.12 : Math.sin(t * 5) * 0.35;
  M.roll = side * up; M.yaw = side * (h.on ? A.dive * 0.75 - A.flare * 0.3 : 0);
}
const grounded = (h) => !(h.on ? h.anim?.air : h.sky > 0);
const bob = (h) => (h.on && h.anim && !h.anim.air ? Math.abs(Math.sin(h.anim.walk)) * 0.07 * Math.min(1, h.anim.pace / 2) : 0);
const waddle = (M, h, side) => {
  if (!grounded(h)) { M.pitch = 1.38; M.y = 0.18; return; }
  const A = h.anim; M.pitch = h.on && A && !A.sea ? Math.sin(A.walk + (side > 0 ? 0 : Math.PI)) * 0.65 * Math.min(1, A.pace / 2) : 0;
};
const whole = (M, h) => { M.y = bob(h); M.roll = h.on && h.anim && !h.anim.air && !h.anim.sea ? Math.sin(h.anim.walk) * 0.07 * Math.min(1, h.anim.pace / 2) : 0; };

function extras(group) {
  const spray = puffs(group, 'pack-pelican-spray', 90, 0.3), down = puffs(group, 'pack-pelican-down', 50, 0.05); let last = 0, dt = 0;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; },
    draw(h, t, fade, dist, eye, world, shadow) {
      const A = h.anim; if (!A || dist > 200) return;
      if (A.feathers > 0) { for (let i = 0; i < 14; i++) down.add(h.x, h.y + 1.3, h.z, (Math.random() - 0.5) * 9, Math.random() * 4, (Math.random() - 0.5) * 9, 0.06 + Math.random() * 0.08, 1.4 + Math.random(), 0xf6f3ec, 4); A.feathers = 0; }
      if (!h.on) return;
      const wy = world.waterAt(h.x, h.z), sn = Math.sin(h.dir), cs = Math.cos(h.dir), sp = Math.abs(A.speed || 0);
      if (!(wy > -1e3) || h.y - wy > 1.0 || sp < 2) return;
      shadow(h.x - sn * 2, wy + 0.03, h.z - cs * 2, h.dir, 1.5, 2 + sp * 0.2, clamp01(sp / 14), WAKE);
      A.debt = (A.debt || 0) + dt * sp * (A.air ? 2 : 1);
      for (; A.debt >= 1; A.debt--) { const j = (Math.random() - 0.5) * 1.1, z = A.air ? 2.2 : -0.6; spray.add(h.x + sn * z + cs * j, wy + 0.05, h.z + cs * z - sn * j, sn * sp * 0.1 + cs * j * 2, 0.8 + Math.random() * sp * 0.12, cs * sp * 0.1 - sn * j * 2, 0.04 + Math.random() * 0.08, 0.4 + Math.random() * 0.4, 0xeef9ff, 9); }
    },
    end(t) { spray.update(t); down.update(t); },
  };
}

defineRide({
  kind: 'pelican', name: 'Giant pelican', button: 'Ride the giant pelican',
  icon: icon('<path d="M3 20c2-1 3.500-1 5.500 0s4 1 6 0M8 17c-3-1-4-4-3-6 3 1 7 0 8-3 0-3 1.500-4.500 3.500-4.500S19 5 19 6.500l3 5c-2 0-4.500-.800-5.500-2.500-.500 4-1.500 8-8.500 8zM16.500 6h.100"/>'),
  near: ['Climb on the pelican', 'Press H to get on. Space flaps, arrows steer, up dives, down flares, F gets off', 'RB to get on. A flaps, the left stick steers and dives, LB gets off', 'Tap the pelican button to get on'],
  tip: 'Every tap is a beat of the wings. Push to dive, pull back to soar. Skim the sea to catch fish',
  arrive: 'Climb on and tap to flap', leave: 'Slide off',
  how: 'car', flies: true, floats: true,
  form: { a: -1.2, b: 1.5, r: 0.85, top: 2.8, reach: 3.6, out: [[1.7, 0], [-1.7, 0], [2.4, 0.8], [-2.4, 0.8], [0, -2.8], [0, 4]] },
  step,
  view: rig('pelican', [
    { shape: body, crease: 50, move: whole },
    { shape: pouch, crease: 55, at: [[0, 2.37, 2.2]], move(M, h) { whole(M, h); M.s = 1 + (h.anim?.fish || 0) * 0.07; } },
    { shape: wing, crease: 30, at: [[0.46, 1.38, 0.2]], move(M, h, k, t) { pose(M, h, 1, t); M.y += bob(h); } },
    { shape: mirrored(wing), crease: 30, at: [[-0.46, 1.38, 0.2]], move(M, h, k, t) { pose(M, h, -1, t); M.y += bob(h); } },
    { shape: folded, crease: 45, move(M, h) { whole(M, h); M.hide = !grounded(h); } },
    { shape: leg, at: [[0.27, 0.68, -0.12]], move(M, h) { waddle(M, h, 1); } },
    { shape: leg, at: [[-0.27, 0.68, -0.12]], move(M, h) { waddle(M, h, -1); } },
  ], { far: 700, size: 5, shadow: [1.9, 2.1], wet: true, extras }),
  camera: { dist: 9, portraitDist: 12, height: 1.9, pitch: 0.2, tip: 0.012 },
  pose: { type: 'ride' },
  spots: [
    { id: 'pouch', name: 'Mister Pouch', at: [-425, -5.1, 232, 90], c1: 0xe8453c, c2: 0xf6c02c },
    { id: 'auntie', name: 'Auntie Scoop', at: [-283, 0, -100, 20], c1: 0x2a9d8f, c2: 0xff7ab0 },
    { id: 'flaps', name: 'Sir Flaps', at: [-440, 63, -2262, 180], c1: 0x3a7bd5, c2: 0xf6c02c },
    { id: 'gravy-boat', name: 'Gravy Boat', at: [3742, 2, 2580, 0], c1: 0x7a4fc4, c2: 0x8fe05a },
  ],
});
