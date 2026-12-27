// A dirt bike. Thumb to go; right thumb up lifts the front wheel and has to be fed carefully, down locks the back one
// for a skid. It flies off anything with a lip, and in the air it can be whipped round and flipped.
//
// `p` is the ground under the BACK wheel, so that a wheelie turns about it. The front wheel is BASE metres ahead.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER, DARK, LAMP } from '../../life/shape.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { eject } from '../../core/drive.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle, somersault, landingIn, GRAV } from './common.js';

const TOP = 31, BASE = 1.45, STEP = 0.55, LOOP = 1.34, FALL = 32, STEEP = 0.35, TAU = Math.PI * 2;

/** The ground under a point `a` metres ahead of the back wheel, if the bike can get on to it. */
function feel(w, p, sn, cs, a, up) {
  const hit = below(w, p[0] + sn * a, p[1] + 1.2 + up, p[2] + cs * a, 3.4 + up);
  return hit && hit.y - p[1] < STEP + 0.15 + up && hit.ny > STEEP ? hit.y : NaN;
}
/** Over the handlebars (or off the back). The bike stays where it falls, on its side. */
function crash(s, o, why, speed, words) {
  orient(s, o.yaw, o.ground, 1.32); o.air = 0; if (words) note(s, words, 'skull'); eject(s, why, speed);
}

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.thrown) return;                                           // already on the way off: physics does the rest
  if (o.whl === undefined) Object.assign(o, { whl: 0, wt: 0, wd: 0, ground: 0, flip: 0, spin: 0, turning: 0, freshY: false, freshL: false, boost: 0, peak: 0, skidT: 0, vert: 0 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = Math.abs(inp.lift || 0) > 0.12 ? clamp(inp.lift, -1, 1) : 0, gas = throttle(inp), tap = tapped(o, inp), free = o.air > 0;
  o.wheel += (x - o.wheel) * damp(9, dt); o.boost = Math.max(0, o.boost - dt);
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs;
  const skid = !free && lift < -0.3 && Math.abs(sp) > 3, up = o.whl > 0.2;
  const rate = free ? (Math.abs(x) > 0.55 ? -x * 5.2 : -x * 0.5) : -o.wheel * lerp(2.6, 1.05, clamp01(Math.abs(sp) / TOP)) * clamp01(Math.abs(sp) / 4) * (sp < 0 ? -1 : 1) * (skid ? 1.55 : up ? 0.6 : 1);
  o.yaw = wrapPi(o.yaw + rate * dt); if (free) o.spin += rate * dt; sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; let lat = v[0] * cs - v[2] * sn;
  if (!free) {
    const top = TOP + (o.boost > 0 ? 7 : 0);
    if (gas > 0) { const want = top * gas; sp += sp < -0.3 ? 20 * dt : sp < want ? Math.min(want - sp, lerp(14, 5.5, clamp01(sp / top)) * dt) : -Math.min(sp - want, 4 * dt); }
    else if (gas < 0) sp += sp > 0.4 ? -22 * dt : sp > gas * 4 ? -7 * dt : 0;
    else sp -= clamp(sp, -4 * dt, 4 * dt);
    if (skid) sp -= clamp(sp, -10 * dt, 10 * dt);
    if (Math.abs(o.ground) > 0.04) sp -= GRAV * Math.sin(o.ground) * (gas || Math.abs(o.ground) > 0.25 ? 0.7 : 0) * dt;
    const grip = (skid ? 7 : 24) * dt, d = clamp(lat, -grip, grip); lat -= d; if (gas > 0) sp += Math.sign(sp) * Math.abs(d) * 0.3;
    o.skidT = skid || Math.abs(lat) > 2.5 ? 1 : 0;
  }
  v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat; p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);

  // walls, felt for at both wheels. Anything you could not ride up counts
  const t0 = Math.tan(clamp(o.ground, 0, 1.2)), sp0 = sp, lost = o.vert > 0 ? 0 : walls(s, o.yaw, [0], 0.36, [STEP + 0.4], STEEP) + walls(s, o.yaw, [BASE], 0.36, [STEP + 0.4 + t0 * BASE], STEEP);
  o.vert = Math.max(0, o.vert - dt);
  if (lost > 0.3 && !free && o.ground > 0.72 && sp0 > 7) {      // the steep top of a quarter pipe: straight up and, with enough speed, over
    const surf = Math.min(30, sp0 / Math.cos(o.ground)), on = surf > 15 ? surf * 0.28 : 0;
    takeoff(o, p, p[1]); o.air = 1e-4; o.vert = 0.45; v[0] = sn * on; v[2] = cs * on; v[1] = Math.min(25, surf * 0.92); s.squashV += 2; s.emit('carHop', { speed: surf, wet: false });
  } else if (lost > 5) { s.emit('crash', { speed: lost }); s.squashV -= 2.5; if (lost > 13) return crash(s, o, 'wall', lost); }
  sp = v[0] * sn + v[2] * cs;

  // the ground under both wheels
  const B = feel(w, p, sn, cs, 0, t0 * Math.max(0, sp) * dt * 1.5); let F = feel(w, p, sn, cs, BASE, t0 * BASE + 0.1), M = feel(w, p, sn, cs, BASE / 2, t0 * BASE / 2);
  // the front wheel out over an edge (a step down, or the lip of a ramp) must not point the bike down, or it would leave with no lift at all
  if (!free && (F < B - 0.45 && (Math.abs(M - B) < 0.15 || Math.abs(M - F) < 0.15) || o.ground > 0.12 && F < B + Math.tan(o.ground) * BASE - 0.5)) { F = NaN; if (M < B - 0.2) M = NaN; }
  let g = -Infinity, grade = 0;
  if (B === B && F === F) { g = B; grade = Math.atan2(F - B, BASE); if (M === M && M > (F + B) / 2 + 0.05) g += M - (F + B) / 2; }
  else if (B === B) { g = B; grade = M === M ? Math.atan2(M - B, BASE / 2) : free ? 0 : o.ground * Math.exp(-2.5 * dt); }
  else if (F === F) { g = F - 0.2; } else if (M === M) g = M;
  const wy = w.waterAt(p[0], p[2]);
  if (wy > -1e3 && wy - 0.45 > g && p[1] < wy - 0.2) {          // bikes do not float
    p[1] = wy - 0.55; s.emit('dive', { speed: 12, p: v3(p[0], wy, p[2]), v: v3(...v), horse: true }); note(s, 'Splash! Dirt bikes do not float', 'wave'); o.thrown = true; o.air = 0; orient(s, o.yaw, -0.2, 0.3); done(s, o); return;
  }
  if (tap && o.air < 0.1 && v[1] < 4) { v[1] = Math.max(v[1], 0) + 5.6; o.air = 1e-3; o.peak = p[1]; s.squashV += 2; s.emit('carHop', { speed: Math.abs(sp), wet: false }); }
  // the speed is along the ground: on a steep bank less of it goes forwards, and the rest goes up
  if (!free && o.air <= 0 && g > -1e3) { const k = clamp(Math.cos(grade) / Math.cos(o.ground), 0.6, 1.5); v[0] *= k; v[2] *= k; sp *= k; }
  const vg = sp * Math.tan(grade), y0 = p[1], was = o.air > 0; v[1] -= GRAV * (s.grav || 1) * dt; const ny = y0 + v[1] * dt;
  if (g > -1e3 && !(o.vert > 0) && (ny <= g + 0.002 || !was && ny - g < 0.3 && v[1] - vg < 1.6) && !(was && v[1] > 1 && ny > g)) {
    const hard = Math.max(0, vg - v[1]);
    p[1] = g; if (!was && Math.abs(g - y0 - vg * dt) > 0.025) s.off[1] -= g - y0 - vg * dt;
    v[1] = vg; o.ground = grade;
    if (was) { o.air = 0; if (land(s, o, hard, grade)) return; }
  } else {
    if (!was) takeoff(o, p, y0);
    o.air = Math.max(o.air, 1e-4) + dt; p[1] = ny; o.peak = Math.max(o.peak, ny); o.ground = 0;
    // pull back (or right thumb up) to backflip, the other way for a front flip. Holding the throttle or a wheelie
    // over the lip does not count: the thumb has to come away first
    if (Math.abs(y) < 0.3) o.freshY = true; if (!lift) o.freshL = true;
    const want = o.air < 0.12 ? 0 : y < -0.45 || lift > 0.45 && o.freshL ? -1 : y > 0.45 && o.freshY || lift < -0.45 && o.freshL ? 1 : 0;
    const down = below(w, p[0], ny + 0.6, p[2], 300);
    o.alt = down ? Math.max(0, ny - down.y) : 30; somersault(o, want, landingIn(v[1], o.alt), dt);
    // off the throttle and level it comes slowly back to flat
    if (!o.turning) { const flat = Math.round(o.flip / TAU) * TAU; o.flip += clamp(flat - o.flip, -1.6 * dt, 1.6 * dt); }
  }

  // the wheelie: ask for it gently; the longer it is held the more it wanders
  if (o.air <= 0) {
    const on = lift > 0 && sp > 3;
    if (o.whl > 0.3) { o.wt += dt; o.wd += Math.abs(sp) * dt; }
    const wob = (0.19 * Math.sin(o.t * 3.1) + 0.1 * Math.sin(o.t * 7.3 + 1)) * clamp01((o.wt - 0.8) / 2.5) * (1 + clamp01((o.wt - 4) / 4));
    const target = on ? Math.max(0, lift * 1.02 + (gas > 0 ? 0.08 : 0) + wob * lift - Math.max(0, o.ground) * 0.9) : 0;     // less to spare on a climb
    o.whl += (target - o.whl) * damp(target > o.whl ? 4.2 : 6.5, dt);
    if (o.whl < 0.12) { if (o.wt > 1.6) s.emit('zone', { name: `Wheelie ${Math.round(o.wd)} m`, sub: o.wt > 5 ? 'Outrageous' : 'On the back wheel' }); o.wt = 0; o.wd = 0; }
    if (o.whl > LOOP) return crash(s, o, 'traffic', 7, 'Looped it! Too much wheelie');
  }
  const lean = o.air > 0 ? 0 : clamp(-rate * sp * 0.036, -0.72, 0.72) * (skid ? 1.15 : 1);
  o.roll += (lean - o.roll) * damp(9, dt);
  o.grade += ((o.air > 0 ? clamp(v[1] * 0.022, -0.3, 0.35) : grade) - o.grade) * damp(o.air > 0 ? 3 : 14, dt);
  o.sp = sp; if (o.air <= 0) o.alt = 0;
  orient(s, o.yaw, o.grade + o.whl - o.flip, o.roll);
  A.spin = ((A.spin || 0) + sp / 0.36 * dt) % TAU; A.wheel = o.wheel; A.sp = sp; A.air = o.air > 0; A.skid = o.skidT;
  done(s, o);
  if (o.air <= 0 && Math.abs(grade) < 0.1 && o.whl < 0.1 && (s.safeT += dt) > 0.7 && !w.boxHit(p[0], p[1] + 0.5, p[2], 2)) s.keep(p, set(_f, sn, 0, cs), true);
}
const _f = [0, 0, 1];

/** Leaving the ground. */
function takeoff(o, p, y) { o.peak = y; o.x0 = p[0]; o.z0 = p[2]; o.flip = -o.whl; o.turning = 0; o.spin = 0; o.freshY = o.freshL = false; o.whl = 0; o.wt = 0; }

/** Down. Wheels first and pointing the right way, or it is a tumble. True if the rider came off. */
function land(s, o, hard, grade) {
  const { p, v } = s, hs = Math.hypot(v[0], v[2]), flips = Math.round(o.flip / TAU), tilt = Math.abs(wrapPi(o.flip + (o.grade - grade) * 0.5));
  const off = hs > 7 ? Math.abs(wrapPi(o.yaw - Math.atan2(v[0], v[2]))) : 0, spins = Math.round(Math.abs(o.spin) / Math.PI), t = o.peak - p[1], long = Math.hypot(p[0] - (o.x0 ?? p[0]), p[2] - (o.z0 ?? p[2]));
  o.turning = 0; s.squashV -= Math.min(5, hard * 0.32); if (hard > 3) s.emit('touchdown', { speed: hard, wet: false, p: v3(...p) });
  if (hard > FALL) { crash(s, o, 'fall', hard); return true; }
  if (tilt > 1.05 || (off > 1.1 && off < 2.05)) { crash(s, o, 'traffic', Math.max(6, hs * 0.5), tilt > 1.05 ? 'Not quite round' : 'Landed it sideways'); return true; }
  if (off >= 2.05) { o.yaw = wrapPi(o.yaw + Math.PI); }
  o.flip = 0; o.grade = grade;
  if (flips || spins) {
    const names = []; if (flips) names.push(`${Math.abs(flips) > 1 ? 'Double ' : ''}${flips < 0 ? 'Backflip' : 'Front flip'}`); if (spins) names.push(`${spins * 180}`);
    o.boost = 3; v[0] += Math.sin(o.yaw) * 5; v[2] += Math.cos(o.yaw) * 5; s.emit('zone', { name: names.join(' + '), sub: 'Stuck it. Boost!' });
    if (Math.abs(flips) + spins > 1) s.emit('skyburst', { p: v3(p[0], p[1] + 9, p[2]), color: 0xffb03a });
  } else if (t > 3.5 && long > 16) s.emit('zone', { name: `Big air ${t.toFixed(1)} m`, sub: `${Math.round(long)} m of nothing` });
  return false;
}

// ------------------------------------------------------------------ what it looks like

const TYRE = { c: 0x26232b, gloss: 0.05 }, FORKS = { c: 0xd6b25a, gloss: 0.85 };
function wheel(r) {
  return () => {
    const s = new Shape();
    s.with(TYRE, () => { s.at(0, 0, 0, { roll: Math.PI / 2 }, () => s.cyl(-0.085, 0.085, r - 0.03, r - 0.03, 18)); for (let i = 0; i < 14; i++) s.at(0, 0, 0, { pitch: TAU * i / 14 }, () => s.box(-0.095, r - 0.06, -0.045, 0.095, r, 0.045)); });
    s.with(CHROME, () => s.at(0, 0, 0, { roll: Math.PI / 2 }, () => s.cyl(-0.095, 0.095, r * 0.62, r * 0.62, 16)));
    s.with(DARK, () => { s.at(0, 0, 0, { roll: Math.PI / 2 }, () => s.cyl(-0.1, 0.1, r * 0.5, r * 0.5, 16)); });
    s.with(CHROME, () => { for (let i = 0; i < 3; i++) s.at(0, 0, 0, { pitch: TAU * i / 6 }, () => s.box(-0.105, -r * 0.56, -0.016, 0.105, r * 0.56, 0.016)); s.at(0, 0, 0, { roll: Math.PI / 2 }, () => s.cyl(-0.13, 0.13, 0.055, 0.055, 8)); });
    return s;
  };
}
function frame() {
  const s = new Shape();
  s.with(CHROME, () => { for (const x of [-0.11, 0.11]) s.rod([x, 0.36, 0], [x, 0.52, 0.56], 0.035); s.rod([0.15, 0.42, 0.42], [0.17, 0.62, -0.1], 0.055); s.rod([0.17, 0.62, -0.1], [0.17, 0.72, -0.36], 0.065); });
  s.with({ c: 0x4a4652, gloss: 0.55 }, () => { s.body([[0.46, 0.13, 0.32, 0.66, 0.11], [0.92, 0.12, 0.34, 0.62, 0.08]], { r: 0.07 }); s.at(0, 0.62, 0.68, () => s.box(-0.1, 0, -0.1, 0.1, 0.14, 0.1)); });
  s.with(DARK, () => { s.rod([0, 0.52, 0.56], [0, 1.0, 1.12], 0.045); s.rod([0, 0.52, 0.56], [0, 0.84, 0.05], 0.04); for (const x of [-0.19, 0.19]) s.box(x - 0.07, 0.4, 0.58, x + 0.07, 0.44, 0.68); });
  s.with({ slot: 1, gloss: 0.8 }, () => {
    s.body([[0.5, 0.17, 0.72, 0.96, 0.12], [0.82, 0.19, 0.66, 1.04, 0.11], [1.1, 0.12, 0.72, 0.96, 0.07]], { r: 0.08 });
    for (const x of [-0.17, 0.17]) s.plate([[0.56, 0.5], [1.06, 0.66], [1.12, 0.92], [0.7, 0.84]], 0.035, x);
    s.body([[-0.46, 0.09, 0.9, 0.98, 0.07], [0.0, 0.14, 0.78, 0.9, 0.11], [0.3, 0.13, 0.74, 0.86, 0.1]], { r: 0.04 });
  });
  s.with({ c: 0x2a2730, gloss: 0.15 }, () => s.body([[-0.12, 0.09, 0.9, 0.97, 0.07], [0.2, 0.11, 0.84, 0.96, 0.09], [0.56, 0.09, 0.86, 1.0, 0.07]], { r: 0.04 }));
  s.with({ slot: 2, gloss: 0.6 }, () => { for (const x of [-0.19, 0.19]) s.box(x - 0.006, 0.7, 0.66, x + 0.006, 0.86, 0.92); });
  s.with({ c: 0xff4a3a, lamp: LAMP.TAIL, gloss: 0.6 }, () => s.box(-0.07, 0.9, -0.49, 0.07, 0.97, -0.455));
  return s;
}
/** Forks, bars, number plate and front mudguard, about the steering head (model z 1.12). */
function front() {
  const s = new Shape(), z = 0.33;
  s.with(FORKS, () => { for (const x of [-0.12, 0.12]) s.rod([x, 0.38, z], [x, 0.86, 0.1], 0.035); });
  s.with(CHROME, () => { for (const x of [-0.12, 0.12]) s.rod([x, 0.86, 0.1], [x, 1.1, -0.01], 0.045); s.rod([-0.37, 1.22, -0.07], [0.37, 1.22, -0.07], 0.022); s.rod([0, 1.06, 0.0], [0, 1.22, -0.07], 0.035); });
  s.with(RUBBER, () => { for (const x of [-1, 1]) s.rod([x * 0.27, 1.22, -0.07], [x * 0.43, 1.22, -0.075], 0.036); });
  s.with({ slot: 1, gloss: 0.8 }, () => s.body([[0.02, 0.09, 0.8, 0.84, 0.07], [0.36, 0.12, 0.82, 0.87, 0.1], [0.72, 0.07, 0.76, 0.79, 0.05]], { r: 0.015 }));
  s.with({ slot: 2, gloss: 0.6 }, () => s.at(0, 1.03, 0.1, { pitch: -0.3 }, () => s.box(-0.14, -0.12, -0.03, 0.14, 0.14, 0.03)));
  s.with({ c: 0xfff2c8, lamp: LAMP.HEAD, gloss: 0.9 }, () => s.at(0, 1.03, 0.14, { pitch: -0.3 }, () => s.box(-0.06, -0.05, 0, 0.06, 0.05, 0.012)));
  return s;
}

function extras(group) {
  const dust = puffs(group, 'pack-bike-dust', 140, 0.02); let last = 0, dt = 0;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; },
    draw(h, t, fade, dist) {
      const A = h.anim; if (!h.on || !A || A.air || dist > 120) return; const sp = Math.abs(A.sp || 0); if (sp < 6 && !A.skid) return;
      A.debt = (A.debt || 0) + dt * (A.skid ? 40 : sp * 0.9);
      const sn = Math.sin(h.dir), cs = Math.cos(h.dir);
      for (; A.debt >= 1; A.debt--) { const j = Math.random() - 0.5; dust.add(h.x - sn * 0.35 + cs * j * 0.3, h.y + 0.1, h.z - cs * 0.35 - sn * j * 0.3, -sn * sp * 0.08 + j * 2, 0.7 + Math.random() * 1.4, -cs * sp * 0.08 + j * 2, A.skid ? 0.09 + Math.random() * 0.12 : 0.05 + Math.random() * 0.06, 0.5 + Math.random() * 0.4, A.skid ? 0xd9d2c8 : 0xe8d2a4, 1.5); }
    },
    end(t) { dust.update(t); },
  };
}

const turn = (M, h) => { M.yaw = h.on ? -(h.anim?.wheel || 0) * 0.42 : 0.35; };
defineRide({
  kind: 'dirtbike', name: 'Dirt bike', button: 'Ride a dirt bike', wheels: true,
  icon: icon('<circle cx="5.500" cy="16.500" r="3.500"/><circle cx="18.500" cy="16.500" r="3.500"/><path d="M5.500 16.500l4-5.500h5l4 5.500M9.500 11L8 9H4.500M14.500 11L16 7h2.500M10 11l2.500 5h-7"/>'),
  near: ['Get on the dirt bike', 'Press H to get on. Arrows ride, E lifts a wheelie, Shift skids, Space hops, F gets off', 'RB to get on. RT wheelies, LT skids, A hops, LB gets off', 'Tap the dirt bike button to get on'],
  tip: 'Ease the right thumb up to wheelie, down to skid. In the air pull back to backflip. Tap to hop',
  arrive: 'Get on and find something with a lip on it', leave: 'Get off',
  how: 'car', updown: true,
  form: { a: 0, b: BASE, r: 0.6, top: 1.3, reach: 3.2, out: [[1.3, 0.6], [-1.3, 0.6], [2.2, 0.6], [-2.2, 0.6], [0, -1.4], [0, 2.8]] },
  step,
  view: rig('dirtbike', [
    { shape: frame, crease: 40 },
    { shape: front, at: [[0, 0, 1.12]], move: turn },
    { shape: wheel(0.36), at: [[0, 0.36, 0]], move(M, h) { M.pitch = h.anim?.spin || 0; } },
    { shape: wheel(0.38), at: [[0, 0.38, BASE]], move(M, h) { M.pitch = h.anim?.spin || 0; M.yaw = h.on ? -(h.anim?.wheel || 0) * 0.42 : 0.35; } },
  ], { far: 500, size: 3, shadow: [0.45, 1.2], beam: [1.8, 1.6, 7], extras }),
  camera: { dist: 5.6, portraitDist: 7.4, height: 1.35, pitch: 0.2, follow: 'velocity' },
  pose: { type: 'drive', seat: 1.08, z: 0.34, lean: 0.46, feet: 0.45, footz: 0.64, splay: 0.22, hands: [0.1, -0.52, 0.8] },
  spots: [
    { id: 'gadfly', name: 'The Gadfly', at: [-44, 104, -469, 0], c1: 0xff7a1a, c2: 0xf4f2ea },
    { id: 'mud-puppy', name: 'Mud Puppy', at: [24, 0, 311, 0], c1: 0x3fbf4a, c2: 0xffd23f },
    { id: 'sidewinder', name: 'Sidewinder', at: [2240, 46.02, -1430, 90], c1: 0xe8453c, c2: 0xf4f2ea },
    { id: 'tater-trail', name: 'Tater Trail', at: [3760, 2, 2600, 270], c1: 0x3a7bd5, c2: 0xffd23f },
  ],
});
