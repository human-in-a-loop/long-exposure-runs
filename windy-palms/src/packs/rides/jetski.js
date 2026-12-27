// A jet ski: fast, twitchy and keen to leave the water. It jumps off waves, off the floating ramps and on a tap.
// In the air, steer hard to spin, pull the stick back to flip, and try to come down the right way up.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER, GLASS, LAMP } from '../../life/shape.js';
import { make } from '../../life/rides.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { WATER_Y } from '../../world/layout.js';
import { current } from '../../world/seas.js';
import { rig, puffs, put, euler, icon, orient, done, tapped, keepIn, walls, below, floatable, throttle, anim, note, somersault, landingIn, GRAV } from './common.js';

const TAU = Math.PI * 2, TOP = 31, HALF = 1.6;
/** Floating ramps, ridge in the middle, rideable from either end: [x, z, yaw]. */
export const RAMPS = [[-540, 150, 1.57], [-575, 300, 0.5], [-520, 212, 1.57], [-430, 300, 1.57], [-915, -215, 0.9], [60, 2630, 0], [3790, 2372, 2.4]];
const LEN = 5.5, WIDE = 1.9, HIGH = 1.55;

/** Where (x, z) is on a ramp: how high its deck is there and how far along. Null when clear of them all. */
export function rampAt(x, z) {
  for (let i = 0; i < RAMPS.length; i++) {
    const [rx, rz, a] = RAMPS[i], dx = x - rx, dz = z - rz; if (Math.abs(dx) > LEN + 1 || Math.abs(dz) > LEN + 1) continue;
    const sn = Math.sin(a), cs = Math.cos(a), u = dx * sn + dz * cs, q = dx * cs - dz * sn;
    if (Math.abs(u) < LEN && Math.abs(q) < WIDE) return { i, u, h: HIGH * (1 - Math.abs(u) / LEN), sn, cs };
  }
  return null;
}

const _flow = {};
function wipeout(s, o, speed, text = 'Wipeout! Swim back to it') {
  o.thrown = true; s.emit('dive', { speed: 12, p: v3(...s.p), v: v3(...s.v), horse: true }); note(s, text, 'wave');
}

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.thrown) return;                                           // already on the way off: physics does the rest
  if (o.flip === undefined) Object.assign(o, { flip: 0, spin: 0, sea: undefined, lift: 0, deck: 0, ramp: null, boost: 0, fresh: false, shore: 0 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), gas = throttle(inp), fly = o.air > 0, tap = tapped(o, inp);
  o.wheel += (x - o.wheel) * damp(9, dt); o.boost = Math.max(0, o.boost - dt); o.shore -= dt;
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs, lat = v[0] * cs - v[2] * sn, rate = 0;
  if (!fly && o.dry) {                  // run up the beach: it grinds to a stop, and can only be nudged along
    rate = -o.wheel * 1.3; o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    sp = v[0] * sn + v[2] * cs; sp += clamp(gas * 5 - sp, -18 * dt, 11 * dt); v[0] = sn * sp; v[2] = cs * sp;
  } else if (!fly) {
    rate = -o.wheel * lerp(1.2, 2.45, clamp01(Math.abs(sp) / 9)) * (1 - 0.3 * clamp01((Math.abs(sp) - 19) / 12)) * (sp < -0.5 ? -1 : 1);
    o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; lat = v[0] * cs - v[2] * sn;
    const top = TOP + (o.boost > 0 ? 8 : 0);
    if (gas > 0) { const want = top * gas; sp += sp < want ? Math.min(want - sp, lerp(19, 7, clamp01(sp / top)) * dt) : -Math.min(sp - want, 6 * dt); }
    else if (gas < 0) sp += sp > 0.3 ? -16 * dt : Math.max(-6 * -gas - sp, -7 * dt);
    else sp -= Math.sign(sp) * Math.min(Math.abs(sp), (2.5 + sp * sp * 0.008) * dt);
    lat *= Math.exp(-6.5 * dt);
    v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat;
  }
  // the sea, whatever is flowing in it, and the shore
  let sea = w.waterAt(p[0], p[2]); if (!(sea > -1e3)) sea = WATER_Y;
  const flow = current(p[0], sea, p[2], _flow), fx = fly ? 0 : flow.x, fz = fly ? 0 : flow.z;
  const X = p[0] + (v[0] + fx) * dt, Z = p[2] + (v[2] + fz) * dt, lead = sp >= 0 ? HALF : -HALF;
  if (!fly && !o.dry && !floatable(w, X + sn * lead, Z + cs * lead, 0.45) && floatable(w, p[0], p[2], 0.45)) {      // once aground there is nothing to stop it being nudged
    if (Math.abs(sp) > 8 && o.shore <= 0) { o.shore = 0.6; s.emit('crash', { speed: Math.abs(sp) * 0.5, kind: 'shore' }); s.squashV -= 1.5; }
    v[0] *= -0.25; v[2] *= -0.25;
  } else { p[0] = X; p[2] = Z; }
  keepIn(s);
  const lost = walls(s, o.yaw, [-1.1, 0.1, 1.2], 0.55, [0.45]);
  if (lost > 17) { s.emit('crash', { speed: lost, kind: 'dock' }); wipeout(s, o, lost); }
  else if (lost > 6) { s.emit('crash', { speed: lost, kind: 'dock' }); s.squashV -= 2; }
  sp = v[0] * sn + v[2] * cs;

  // up and down: it follows the water, or a ramp on it, until something throws it clear
  sea = w.waterAt(p[0], p[2]); if (!(sea > -1e3)) sea = WATER_Y;
  const ground = below(w, p[0], p[1] + 1.2, p[2], 60), dry = !!ground && ground.y > sea - 0.3; o.dry = dry && !(o.air > 0);
  const R = dry ? null : rampAt(p[0], p[2]), deck = dry ? ground.y : sea + (R ? R.h : 0), rose = o.sea === undefined ? 0 : (sea - o.sea) / dt; o.sea = sea;
  const launch = (vy) => { v[1] = vy; o.air = 1e-3; o.flip = 0; o.turning = 0; o.spin = 0; o.fresh = Math.abs(y) < 0.3; o.ramp = null; };
  if (tap && o.air <= 0) { launch(6.4 + Math.abs(sp) * 0.085); s.squashV += 2; s.emit('carHop', { speed: Math.abs(sp), wet: true }); }
  if (o.air > 0) {
    o.air += dt; v[1] -= GRAV * (s.grav || 1) * dt; p[1] += v[1] * dt;
    // tricks: spin with a hard steer, flip by pulling back (or forward, having let go first); let go and it rights itself
    if (Math.abs(y) < 0.3) o.fresh = true;
    const hs = Math.hypot(v[0], v[2]), travel = hs > 5 ? Math.atan2(v[0], v[2]) : o.yaw, turn = Math.abs(x) > 0.55 ? -x * 6.4 : 0;
    if (turn) { o.yaw = wrapPi(o.yaw + turn * dt); o.spin += turn * dt; }
    else if (o.air > 0.3) { const e = wrapPi(o.yaw - travel), want = Math.abs(e) < Math.PI / 2 ? 0 : Math.sign(e) * Math.PI, k = clamp(want - e, -3.2 * dt, 3.2 * dt); o.yaw = wrapPi(o.yaw + k); o.spin += k; }
    somersault(o, o.air < 0.1 ? 0 : y < -0.45 ? -1 : y > 0.45 && o.fresh ? 1 : 0, landingIn(v[1], p[1] - deck), dt);
    if (p[1] <= deck && v[1] <= Math.max(0, rose)) land(s, o, deck, dry);
  } else if (R && o.ramp === R.i && Math.sign(R.u) !== Math.sign(o.u) && Math.abs(v[0] * R.sn + v[2] * R.cs) > 7) {
    launch(Math.abs(v[0] * R.sn + v[2] * R.cs) * (HIGH / LEN) + 2.4); p[1] = deck; s.squashV += 2; s.emit('boatAir', { speed: v[1] });
  } else {
    const lift = o.lift; o.lift = clamp(rose, -25, 25);
    if (!R && !dry && lift > 1.7 && o.lift < lift - 0.35 && Math.abs(sp) > 11) { launch(lift * 1.3 + Math.abs(sp) * 0.07); s.emit('boatAir', { speed: v[1] }); }
    else { p[1] += (deck - p[1]) * damp(R ? 30 : 16, dt); v[1] = 0; }
  }
  o.ramp = R ? R.i : null; o.u = R ? R.u : 0;

  // how it sits: nose up on the throttle, over into the turns, and whatever the flip has got to
  const ahead = w.waterAt(p[0] + sn * 2, p[2] + cs * 2), astern = w.waterAt(p[0] - sn * 2, p[2] - cs * 2), lie = ahead > -1e3 && astern > -1e3 ? clamp(Math.atan2(ahead - astern, 4), -0.35, 0.35) : 0;
  const slope = R ? Math.atan(-Math.sign(R.u) * (HIGH / LEN) * Math.sign(sn * R.sn + cs * R.cs)) : 0;
  const k = damp(o.air > 0 ? 6 : 8, dt);
  o.grade += ((o.air > 0 ? clamp(v[1] * 0.035, -0.35, 0.4) : lie + slope + 0.12 * clamp01(sp / 14) + 0.02 * Math.sin(o.t * 2.2)) - o.grade) * k;
  o.roll += ((o.air > 0 ? 0 : clamp(-rate * sp * 0.012, -0.5, 0.5) + 0.02 * Math.sin(o.t * 1.6)) - o.roll) * damp(6, dt);
  o.sp = sp; orient(s, o.yaw, o.grade - o.flip, o.roll);
  A.air = o.air > 0; A.sp = sp; A.wheel = o.wheel; A.sea = sea; A.boost = o.boost;
  done(s, o);
}

/** Down again. Straight and level is a splash and, after a trick, a cheer; anything else is a swim. */
function land(s, o, deck, dry) {
  const { p, v } = s, hard = Math.max(0, -v[1]), t = o.air, flips = Math.round(o.flip / TAU), tilt = Math.abs(wrapPi(o.flip)), hs = Math.hypot(v[0], v[2]);
  const off = hs > 8 ? Math.abs(wrapPi(o.yaw - Math.atan2(v[0], v[2]))) : 0, spins = Math.round(Math.abs(o.spin) / Math.PI);
  p[1] = deck; v[1] = 0; o.air = 0; o.turning = 0;
  if (dry) {                              // came down on something hard
    s.squashV -= 4; o.flip = 0; s.emit('thud', { p: v3(p[0], deck, p[2]) });
    if (hs > 14 || tilt > 1.05) { s.emit('crash', { speed: hs, kind: 'shore' }); wipeout(s, o, hs, 'Wipeout! Climb on and nudge it back to the sea'); } else { v[0] *= 0.4; v[2] *= 0.4; }
    return;
  }
  if (t > 0.2) { s.squashV -= Math.min(4, hard * 0.3); s.emit('dive', { speed: Math.min(12, hard), p: v3(p[0], deck, p[2]), v: v3(...v), horse: true }); s.emit('touchdown', { speed: hard, wet: true, p: v3(p[0], deck, p[2]) }); }
  if (t > 0.55 && (tilt > 1.05 || (off > 1.15 && off < 2))) { o.flip = 0; wipeout(s, o, hard); return; }
  // landed backwards: swing round to face the way it is going
  if (off >= 2) s._snap(() => { o.yaw = wrapPi(o.yaw + Math.PI); set(s.f, Math.sin(o.yaw), 0, Math.cos(o.yaw)); });
  o.flip = 0; o.grade = 0;
  if ((flips || spins) && t > 0.5) {
    const names = [];
    if (flips) names.push(`${Math.abs(flips) > 1 ? 'Double ' : ''}${flips < 0 ? 'Backflip' : 'Front flip'}`);
    if (spins) names.push(`${spins * 180}`);
    o.boost = 2.6; const fwd = [Math.sin(o.yaw), Math.cos(o.yaw)]; v[0] += fwd[0] * 6; v[2] += fwd[1] * 6;
    s.emit('zone', { name: names.join(' + '), sub: 'Landed it. Boost!' });
    if (Math.abs(flips) + spins > 1) s.emit('skyburst', { p: v3(p[0], deck + 9, p[2]), color: 0x7fe8ff });
  }
}

// ------------------------------------------------------------------ what it looks like

const WHITE = { c: 0xf4f2ea, gloss: 0.85 }, SEAT = { c: 0x26232b, gloss: 0.15 };
function hull() {
  const s = new Shape();
  s.with(WHITE, () => s.body([[-1.45, 0.4, -0.04, 0.22, 0.44], [-0.9, 0.5, -0.2, 0.22, 0.58], [0.3, 0.5, -0.22, 0.24, 0.58], [1.1, 0.34, -0.12, 0.3, 0.46], [1.62, 0.07, 0.12, 0.36, 0.1], [1.78, 0.01, 0.3, 0.38, 0.02]], { r: 0.1, rb: 0.16 }));
  s.with({ slot: 1, gloss: 0.85 }, () => s.body([[-1.45, 0.44, 0.22, 0.42, 0.4], [-0.9, 0.58, 0.22, 0.46, 0.5], [0.3, 0.58, 0.24, 0.48, 0.5], [1.1, 0.46, 0.3, 0.56, 0.3], [1.62, 0.1, 0.36, 0.5, 0.06], [1.78, 0.02, 0.38, 0.44, 0.01]], { r: 0.11 }));
  // the cowl in front of the knees, its little screen, and the saddle behind
  s.with({ slot: 1, gloss: 0.85 }, () => s.body([[0.12, 0.27, 0.42, 0.86, 0.18], [0.55, 0.3, 0.44, 0.94, 0.19], [1.05, 0.2, 0.46, 0.72, 0.12], [1.32, 0.07, 0.46, 0.58, 0.04]], { r: 0.13 }));
  s.with({ slot: 2, gloss: 0.7 }, () => { s.body([[0.5, 0.11, 0.9, 0.965, 0.08], [1.06, 0.07, 0.7, 0.745, 0.05]], { r: 0.02 }); for (const x of [-0.575, 0.575]) s.box(x - 0.012, 0.3, -1.2, x + 0.012, 0.37, 0.9); });
  s.with(GLASS, () => { s.at(0, 0.98, 0.66, { pitch: -0.62 }, () => s.box(-0.2, 0, -0.014, 0.2, 0.2, 0.014)); });
  s.with(SEAT, () => s.body([[-1.2, 0.17, 0.42, 0.7, 0.13], [-0.75, 0.21, 0.42, 0.76, 0.17], [-0.2, 0.19, 0.42, 0.72, 0.15], [0.14, 0.14, 0.42, 0.8, 0.09]], { r: 0.09 }));
  s.with(RUBBER, () => { for (const x of [-0.44, 0.44]) s.box(x - 0.13, 0.46, -0.85, x + 0.13, 0.485, 0.55); });
  s.with(CHROME, () => { s.rod([0, 0.86, 0.52], [0, 1.08, 0.42], 0.05); s.at(0, 0.18, -1.52, { pitch: Math.PI / 2 }, () => s.cyl(-0.1, 0.12, 0.13, 0.1, 10)); });
  s.with({ c: 0xff5a4a, lamp: LAMP.TAIL, gloss: 0.6 }, () => s.box(-0.2, 0.3, -1.475, 0.2, 0.37, -1.452));
  return s;
}
/** Handlebar, about the top of its column. */
function bars() {
  const s = new Shape();
  s.with(CHROME, () => { s.rod([-0.36, 0, 0], [0.36, 0, 0], 0.028); s.rod([0, -0.02, 0], [0, 0.02, 0.06], 0.07); });
  s.with(RUBBER, () => { for (const x of [-1, 1]) s.rod([x * 0.25, 0, 0], [x * 0.41, 0, -0.01], 0.043); });
  s.with({ slot: 2, gloss: 0.6 }, () => s.at(0, 0.035, 0.03, () => s.box(-0.09, -0.02, -0.05, 0.09, 0.02, 0.05)));
  return s;
}
function ramp() {
  const s = new Shape();
  for (let i = 0; i < 8; i++) {
    const u0 = -LEN + i * LEN / 4, u1 = u0 + LEN / 4, y0 = HIGH * (1 - Math.abs(u0) / LEN) + 0.06, y1 = HIGH * (1 - Math.abs(u1) / LEN) + 0.06;
    s.with({ c: i % 2 ? 0xffd23f : 0xff5a4a, gloss: 0.3 }, () => {
      s.quad([-WIDE, y0, u0], [-WIDE, y1, u1], [WIDE, y1, u1], [WIDE, y0, u0]);
      s.quad([WIDE, y0, u0], [WIDE, y1, u1], [WIDE, -0.05, u1], [WIDE, -0.05, u0]); s.quad([-WIDE, -0.05, u0], [-WIDE, -0.05, u1], [-WIDE, y1, u1], [-WIDE, y0, u0]);
    });
  }
  s.with({ c: 0x2bb8b0, gloss: 0.5 }, () => { for (const x of [-WIDE - 0.22, WIDE + 0.22]) s.at(x, 0, 0, { pitch: Math.PI / 2 }, () => { s.cyl(-LEN, LEN, 0.27, 0.27, 9); s.cyl(LEN, LEN + 0.45, 0.27, 0.05, 9); s.cyl(-LEN - 0.45, -LEN, 0.05, 0.27, 9); }); });
  s.with({ c: 0xf4f2ea, gloss: 0.4 }, () => { for (const x of [-WIDE - 0.22, WIDE + 0.22]) { s.rod([x, 0.2, 0], [x, HIGH + 0.9, 0], 0.035); } });
  s.with({ c: 0xff5a4a, gloss: 0.2 }, () => { for (const x of [-WIDE - 0.22, WIDE + 0.22]) s.leaf([[x, HIGH + 0.92, 0], [x, HIGH + 0.56, 0], [x, HIGH + 0.74, 0.62]]); });
  return s;
}

const _q = [0, 0, 0, 1];
function extras(group) {
  const spray = puffs(group, 'pack-jetski-spray', 220, 0.4), B = make(ramp(), 'pack-jetski-ramps', RAMPS.length, 40); group.add(B.mesh); let last = 0, dt = 0;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; },
    draw(h, t, fade, dist, eye, world, shadow) {
      const A = h.anim; if (!h.on || !A || dist > 200) return;
      const sp = Math.abs(A.sp || 0), sn = Math.sin(h.dir), cs = Math.cos(h.dir), wy = A.sea ?? -6;
      if (A.air || sp < 3) return;
      shadow(h.x - sn * (1.4 + sp * 0.2), wy + 0.04, h.z - cs * (1.4 + sp * 0.2), h.dir, 1.1 + sp * 0.04, 1.4 + sp * 0.2, clamp01(sp / 16) * 1.2, 2);
      // a rooster tail off the stern
      A.debt = (A.debt || 0) + dt * sp * (A.boost > 0 ? 6 : 3.6);
      for (; A.debt >= 1; A.debt--) {
        const j = Math.random() - 0.5, k = Math.random();
        spray.add(h.x - sn * 1.6 + cs * j * 0.3, h.y + 0.1, h.z - cs * 1.6 - sn * j * 0.3, -sn * sp * 0.2 + cs * j * 4, 2.4 + sp * 0.13 * (0.4 + k), -cs * sp * 0.2 - sn * j * 4, 0.035 + k * 0.06, 0.4 + k * 0.3, A.boost > 0 ? 0xbff6ff : 0xf2fbff, 15);
      }
    },
    end(t, eye, world) {
      let n = 0;
      for (const [x, z, a] of RAMPS) { if (Math.hypot(x - eye.x, z - eye.z) > 420) continue; const y = world.waterAt(x, z); put(B, n++, x, (y > -1e3 ? y : WATER_Y) + Math.sin(t * 1.3 + x) * 0.03, z, 1, euler(_q, a, 0, 0)); }
      B.flush(n); spray.update(t);
    },
  };
}

defineRide({
  kind: 'jetski', name: 'Jet ski', button: 'Ride a jet ski',
  icon: icon('<path d="M3 16.500h13.500c2.500 0 4.500-2.500 4.500-4.500-2 0-3.500 1-5.500 1H9l-2-3H5l.8 3.500C4 14 3.2 15.200 3 16.500z"/><path d="M13 12.800l1.500-4.800H17"/><path d="M3 20c2 1.500 4 1.500 6 0 2 1.500 4 1.500 6 0 2 1.500 4 1.500 6 0"/>'),
  near: ['Hop on the jet ski', 'Press H to hop on. Arrows drive, Space jumps, A and D spin in the air, S flips, F gets off', 'RB to hop on. Left stick drives, A jumps, LB gets off', 'Tap the jet ski button to hop on'],
  tip: 'Tap to jump. In the air steer hard to spin and pull back to backflip. Try the striped ramps',
  arrive: 'Hop on and go and find a ramp', leave: 'Jump off',
  how: 'boat', floats: true,
  form: { a: -1, b: 1.1, r: 0.8, top: 1.4, reach: 3.5, out: [[1.6, 0], [-1.6, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]] },
  step,
  view: rig('jetski', [
    { shape: hull, crease: 40 },
    { shape: bars, at: [[0, 1.1, 0.41]], move(M, h) { M.yaw = h.on ? -(h.anim?.wheel || 0) * 0.5 : 0; } },
  ], { far: 700, size: 6, shadow: [0.6, 1.5], wet: true, extras }),
  camera: { dist: 6.6, portraitDist: 8.6, height: 1.55, pitch: 0.2, follow: 'velocity' },
  pose: { type: 'drive', seat: 0.9, z: -0.3, lean: 0.34, feet: 0.53, footz: 0.12, splay: 0.3, hands: [0.04, -0.4, 0.74] },
  spots: [
    { id: 'skipjack', name: 'Skipjack', at: [-440.9, -6, 222, 180], c1: 0x2bd1c4, c2: 0xffd23f },
    { id: 'sea-wasp', name: 'Sea Wasp', at: [-408.9, -6, 242, 0], c1: 0xffc400, c2: 0x26232b },
    { id: 'icebreaker-jr', name: 'Snow Flea', at: [40.5, -6, 2663.5, 195], c1: 0xe8453c, c2: 0xf4f2ea },
    { id: 'marsh-hopper', name: 'Puddle Jumper', at: [-941.1, -6, -205.1, 81], c1: 0x8bd13f, c2: 0x2b6a4a },
    { id: 'chip-pan', name: 'Hot Chip', at: [3765, -6, 2396, 157], c1: 0xff7a2a, c2: 0x7a4fc0 },
  ],
});
