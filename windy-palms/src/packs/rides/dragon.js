// A dragon, mostly friendly. Walk it about, then hold up (or tap) to leap into the air. Push to fly fast, pull back to
// hang there beating its wings, up and down arrows to climb and drop, and tap to let out a great gout of harmless flame.
import { defineRide } from '../registry.js';
import { Shape } from '../../life/shape.js';
import { v3, set, clamp, lerp, damp, wrapPi } from '../../core/math.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle } from './common.js';

const CEIL = 700, FLOAT = 0.9, _s = {};

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.flapT === undefined) Object.assign(o, { sp: 0, flapT: 9, bank: 0, pitch: 0, roar: 9, wheel: 0, air: 0 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = clamp(inp.lift || 0, -1, 1), gas = throttle(inp), tap = tapped(o, inp);
  o.wheel += (x - o.wheel) * damp(8, dt); o.flapT += dt; o.roar += dt;
  const under = below(w, p[0], p[1] + 1.5, p[2], 900), gy = under ? under.y : -1e4, wy = w.waterAt(p[0], p[2]), sea = wy > gy, floor = sea ? wy - FLOAT : gy;
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
  if (tap && o.roar > 0.9) { o.roar = 0; A.roar = (A.roar || 0) + 1; s.emit('roar', { p: v3(p[0] + sn * 3.4, p[1] + 3, p[2] + cs * 3.4) }); }
  if (o.air <= 0) {
    // ---- stomping about, or paddling
    let sp = v[0] * sn + v[2] * cs; const want = gas > 0 ? gas * 8 : gas * 3;
    sp += clamp(want - sp, -16 * dt, 10 * dt);
    o.yaw = wrapPi(o.yaw - o.wheel * 2 * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    v[0] = sn * sp; v[1] = 0; v[2] = cs * sp; p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
    walls(s, o.yaw, [1.3, -1.1], 0.8, [1.4]); o.sp = sp;
    const u = below(w, p[0], p[1] + 1.4, p[2], 8), w2 = w.waterAt(p[0], p[2]), g = u ? u.y : -1e4, f = w2 > g ? w2 - FLOAT : g;
    if (f < p[1] - 1.5) o.air = 1e-3; else p[1] = f + (w2 > g ? Math.sin(o.t * 2) * 0.08 : 0);
    if (lift > 0.3) { o.air = 1e-3; p[1] += 0.3; o.sp = Math.max(sp, 9); v[1] = 10; o.flapT = 0; s.emit('footJump', {}); }
    o.bank += (0 - o.bank) * damp(8, dt); o.pitch += (0 - o.pitch) * damp(8, dt); o.alt = 0;
  } else {
    // ---- on the wing
    const want = y > 0.2 ? lerp(15, 36, (y - 0.2) / 0.8) : y < -0.3 ? 1.5 : clamp(o.sp, 9, 18);
    o.sp += clamp(want - o.sp, -16 * dt, 11 * dt);
    const rise = lift > 0.1 ? 12 * lift : lift < -0.1 ? 16 * lift : o.sp < 5 ? 0 : -0.8;
    v[1] += (rise - v[1]) * damp(3, dt);
    const beat = lift > 0.1 || o.sp < 8 ? 0.6 : 1.7;
    if (o.flapT > beat) { o.flapT = 0; if (p[1] - floor < 250) s.emit('cast', {}); }
    o.yaw = wrapPi(o.yaw - o.wheel * lerp(1.8, 1.05, clamp(o.sp / 36, 0, 1)) * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw);
    if (p[1] > CEIL) v[1] = Math.min(v[1], 0);
    v[0] = sn * o.sp; v[2] = cs * o.sp; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; o.air += dt; keepIn(s);
    // bumping into things: a dragon shoulders them off
    for (const [a, hi, r] of [[2.4, 2.4, 0.8], [0, 1.6, 1.2]]) {
      if (!w.sphere(p[0] + sn * a, p[1] + hi, p[2] + cs * a, r, _s) || _s.y > 0.75) continue;
      const l = Math.hypot(_s.x, _s.y, _s.z) || 1, nx = _s.x / l, ny = _s.y / l, nz = _s.z / l, into = -(v[0] * nx + v[1] * ny + v[2] * nz), k = Math.min(1.2, _s.depth);
      p[0] += nx * k; p[1] += ny * k; p[2] += nz * k;
      if (into > 1) { v[1] += ny * into; o.yaw = wrapPi(o.yaw + (nx * cs - nz * sn > 0 ? 1 : -1) * 0.5); o.sp = Math.max(3, o.sp * 0.55); if (into > 7) { s.emit('crash', { speed: into, kind: 'dragon' }); } }
      break;
    }
    // touching down
    const u = below(w, p[0], p[1] + Math.max(2, -v[1] * dt + 1), p[2], 900), w2 = w.waterAt(p[0], p[2]), g = u ? u.y : -1e4, wet = w2 > g, f = wet ? w2 - FLOAT : g;
    o.alt = Math.max(0, p[1] - (wet ? w2 : g));
    if (p[1] <= f && v[1] <= 0.5) {
      p[1] = f;
      if (wet) s.emit('splashdown', { speed: 3 - v[1], p: v3(p[0], w2, p[2]), v: v3(...v) }); else if (-v[1] > 3) s.emit('touchdown', { speed: -v[1], wet: false, p: v3(...p) });
      s.squashV -= Math.min(3, -v[1] * 0.3); o.air = 0; v[1] = 0; o.sp *= 0.5; v[0] = sn * o.sp; v[2] = cs * o.sp; o.alt = 0;
    }
    o.bank += (o.wheel * 0.5 - o.bank) * damp(4, dt); o.pitch += (clamp(v[1] * 0.035, -0.45, 0.35) - o.pitch) * damp(5, dt);
    if (o.t > 4 && !o.told) { o.told = 1; note(s, 'Tap for dragon fire', 'star'); }
  }
  o.roll = o.bank; orient(s, o.yaw, o.pitch, o.bank);
  A.air = o.air > 0; A.walk = ((A.walk || 0) + Math.abs(o.sp) * dt * 2.2) % (Math.PI * 2); A.pace = o.air > 0 ? 0 : Math.abs(o.sp); A.speed = o.sp; A.beat = o.flapT; A.every = lift > 0.1 || o.sp < 8 ? 0.6 : 1.7;
  done(s, o);
}

// ------------------------------------------------------------------ what it looks like (facing +Z, feet on y = 0)
const SKIN = { slot: 1, gloss: 0.35 }, BELLY = { c: 0xf2d98a, gloss: 0.25 }, SPINE = { c: 0xf07a2e, gloss: 0.4 }, HORN = { c: 0xf6efdc, gloss: 0.5 }, BLACK = { c: 0x1c1a22, gloss: 0.3 }, EYE = { c: 0xffd23f, gloss: 0.8 };
function limb(s, a, b, r0, r1, n = 8) { const dy = b[1] - a[1], dz = b[2] - a[2]; s.at(a[0], a[1], a[2], { pitch: Math.atan2(dz, dy) }, () => s.cyl(0, Math.hypot(dy, dz), r0, r1, n)); }
/** Body, neck and head. `saddle` adds the blanket for a rider. */
export function body(saddle = true) {
  const s = new Shape();
  s.with(SKIN, () => {
    s.body([[-1.7, 0.22, 1.15, 1.65, 0.18], [-1.0, 0.62, 0.8, 1.98, 0.45], [0.1, 0.78, 0.72, 2.08, 0.55], [1.0, 0.6, 0.85, 2.0, 0.42], [1.5, 0.32, 1.12, 1.82, 0.24]], { r: 0.34 });
    limb(s, [0, 1.6, 1.25], [0, 2.45, 1.9], 0.42, 0.27); limb(s, [0, 2.35, 1.85], [0, 2.98, 2.2], 0.29, 0.24);
    s.at(0, 2.45, 1.9, () => s.ball(0.28, 0.28, 0.28, 9, 7));
    s.at(0, 3.06, 2.4, () => s.ball(0.4, 0.34, 0.46, 12, 9));
    s.body([[2.62, 0.25, 2.82, 3.14, 0.18], [3.28, 0.17, 2.84, 3.04, 0.12]], { r: 0.1 });
    for (const x of [-0.11, 0.11]) s.at(x, 3.06, 3.24, () => s.ball(0.06, 0.05, 0.06, 6, 5));
  });
  s.with(BELLY, () => { s.body([[-1.2, 0.46, 0.68, 0.95, 0.4], [0.9, 0.46, 0.74, 1.05, 0.4]], { r: 0.16 }); limb(s, [0, 1.45, 1.45], [0, 2.3, 2.02], 0.3, 0.19); });
  s.with({ c: 0x6a1c1c, gloss: 0.3 }, () => s.body([[2.7, 0.2, 2.76, 2.86], [3.2, 0.14, 2.8, 2.86]], { r: 0.03 }));
  s.with(HORN, () => {
    for (const x of [-0.16, 0.16]) { s.rod([x, 3.3, 2.3], [x * 1.9, 3.72, 1.88], 0.065); s.rod([x * 1.9, 3.72, 1.88], [x * 2.2, 3.86, 1.56], 0.035); }
    for (let i = 0; i < 4; i++) for (const x of [-0.16, 0.16]) s.tri([x, 2.83, 2.75 + i * 0.14], [x * 0.9, 2.74, 2.8 + i * 0.14], [x * 0.8, 2.83, 2.85 + i * 0.14]);
  });
  for (const x of [-1, 1]) {
    s.with(EYE, () => s.at(x * 0.3, 3.16, 2.68, () => s.ball(0.1, 0.11, 0.09, 9, 7)));
    s.with(BLACK, () => s.at(x * 0.37, 3.16, 2.745, () => s.ball(0.035, 0.075, 0.035, 6, 6)));
    s.with(SPINE, () => { s.tri([x * 0.36, 3.14, 2.2], [x * 0.8, 3.45, 1.95], [x * 0.38, 2.9, 2.08]); s.tri([x * 0.8, 3.45, 1.95], [x * 0.36, 3.14, 2.2], [x * 0.38, 2.9, 2.08]); });
  }
  s.with(SPINE, () => { for (const [z, y, k] of [[2.05, 3.32, 0.8], [1.78, 2.7, 0.85], [1.48, 2.24, 0.95], [0.9, 2.02, 1.1], [-1.0, 1.98, 1.1], [-1.55, 1.72, 0.8]]) { s.plate([[z - 0.2 * k, y], [z, y + 0.36 * k], [z + 0.16 * k, y]], 0.08); } });
  if (saddle) {
    s.with({ c: 0xd8433a, gloss: 0.3 }, () => s.body([[-0.55, 0.64, 1.9, 2.14, 0.5], [0.45, 0.62, 1.9, 2.16, 0.48]], { r: 0.08 }));
    s.with({ c: 0x8a5a36, gloss: 0.15 }, () => { s.rod([-0.16, 2.12, 0.55], [-0.1, 2.55, 0.66], 0.03); s.rod([0.16, 2.12, 0.55], [0.1, 2.55, 0.66], 0.03); s.rod([-0.24, 2.55, 0.66], [0.24, 2.55, 0.66], 0.035); });
  }
  return s;
}
/** The tail, from its root, going backwards and down. */
export function tail() {
  const s = new Shape();
  s.with(SKIN, () => { s.body([[-2.4, 0.05, -0.62, -0.52], [-1.5, 0.14, -0.42, -0.14], [-0.6, 0.24, -0.24, 0.24], [0.15, 0.34, -0.34, 0.34]], { r: 0.1 }); });
  s.with(SPINE, () => { for (const [z, y] of [[-0.4, 0.2], [-1.0, 0.02], [-1.6, -0.16]]) s.plate([[z - 0.16, y], [z, y + 0.26], [z + 0.12, y]], 0.06); s.plate([[-2.25, -0.57], [-2.75, -0.25], [-2.95, -0.62], [-2.7, -0.95]], 0.09); });
  return s;
}
/** One wing, out along +x from the shoulder. */
export function wing() {
  const s = new Shape();
  const bone = [[0, 0, 0], [1.5, 0.35, 0.25], [2.9, 0.2, 0.1], [4.3, -0.05, -0.35]];
  s.with(SKIN, () => { for (let i = 0; i < 3; i++) s.rod(bone[i], bone[i + 1], 0.11 - i * 0.025); s.rod(bone[2], [3.3, 0, -1.45], 0.04); s.rod(bone[1], [1.9, 0.05, -1.5], 0.045); });
  s.with({ slot: 2, gloss: 0.2 }, () => {
    const tips = [[0.1, -0.1, -1.0], [1.0, -0.05, -1.05], [1.9, 0.05, -1.5], [2.6, 0, -1.1], [3.3, 0, -1.45], [3.75, -0.03, -0.85], [4.3, -0.05, -0.35]];
    const top = [bone[0], [0.8, 0.19, 0.13], bone[1], [2.3, 0.26, 0.16], bone[2], [3.6, 0.07, -0.12], bone[3]];
    for (let i = 0; i + 1 < tips.length; i++) { s.quad(top[i], top[i + 1], tips[i + 1], tips[i]); s.quad(tips[i], tips[i + 1], top[i + 1], top[i]); }
  });
  return s;
}
const mirrored = (fn) => () => { const s = new Shape(), one = fn(); s.at(0, 0, 0, { sx: -1 }, () => { for (const t of one.t) s.with(t.S, () => s.tri(...t.p)); }); return s; };
export function foot() {
  const s = new Shape();
  s.with(SKIN, () => { limb(s, [0, 0, 0], [0, -0.55, 0.22], 0.27, 0.17); limb(s, [0, -0.55, 0.22], [0, -0.98, 0.05], 0.17, 0.13); });
  s.with(SKIN, () => s.at(0, -1.02, 0.14, () => s.ball(0.19, 0.11, 0.27, 8, 6)));
  s.with(HORN, () => { for (const x of [-0.1, 0, 0.1]) s.rod([x, -1.06, 0.36], [x * 1.2, -1.1, 0.5], 0.03); });
  return s;
}

const flapping = (t, every) => { const u = t / every; return u < 0.22 ? lerp(0.1, 0.75, u / 0.22) : u < 0.55 ? lerp(0.75, -0.55, (u - 0.22) / 0.33) : lerp(-0.55, 0.1, Math.min(1, (u - 0.55) / 0.45)); };
function flap(M, h, side, t) {
  const A = h.anim, air = h.on ? A?.air : h.sky > 0;
  if (!air) { M.roll = side * 0.55; M.yaw = side * 1.35; return; }               // folded back along the sides
  M.roll = side * (h.on ? flapping(A.beat, A.every) : Math.sin(t * 5) * 0.4); M.yaw = 0;
}
const stride = (M, h, side, front) => {
  const A = h.anim, air = h.on ? A?.air : h.sky > 0;
  M.pitch = air ? 0.9 : h.on && A && A.pace > 0.2 ? Math.sin(A.walk + (side > 0) * Math.PI + front * Math.PI) * 0.5 : 0; M.y = air ? 0.25 : 0;
};
const sway = (M, h, k, t) => { M.yaw = Math.sin(t * 1.6) * 0.22; M.pitch = h.on && h.anim?.air ? 0.05 : -0.04; };

function extras(group) {
  const fire = puffs(group, 'pack-dragon-fire', 140, 0.6), seen = new Map();
  return {
    begin() {},
    draw(h) {
      const A = h.anim; if (!A?.roar || seen.get(h) === A.roar) return; seen.set(h, A.roar);
      const sn = Math.sin(h.dir), cs = Math.cos(h.dir), x = h.x + sn * 3.5, y = h.y + 3.0, z = h.z + cs * 3.5, fwd = (A.speed || 0) + 16;
      for (let i = 0; i < 70; i++) {
        const u = fwd * (0.45 + Math.random() * 0.9), j = () => (Math.random() - 0.5) * 9;
        fire.add(x, y, z, sn * u + j(), j() * 0.6 - 0.5, cs * u + j(), 0.45 + Math.random() * 0.7, 0.5 + Math.random() * 0.7, i % 3 === 0 ? 0xfff2a0 : i % 3 === 1 ? 0xffa030 : 0xff5a2a, -1.5);
      }
    },
    end(t) { fire.update(t); },
  };
}

export const PARTS = [
  { shape: () => body(true), crease: 45 },
  { shape: tail, crease: 40, at: [[0, 1.4, -1.6]], move: sway },
  { shape: wing, crease: 30, at: [[0.5, 1.95, 0.35]], move(M, h, k, t) { flap(M, h, 1, t); } },
  { shape: mirrored(wing), crease: 30, at: [[-0.5, 1.95, 0.35]], move(M, h, k, t) { flap(M, h, -1, t); } },
  { shape: foot, at: [[0.55, 1.12, 0.85]], move: (M, h) => stride(M, h, 1, 0) }, { shape: foot, at: [[-0.55, 1.12, 0.85]], move: (M, h) => stride(M, h, -1, 0) },
  { shape: foot, at: [[0.55, 1.12, -0.95]], move: (M, h) => stride(M, h, 1, 1) }, { shape: foot, at: [[-0.55, 1.12, -0.95]], move: (M, h) => stride(M, h, -1, 1) },
];

defineRide({
  kind: 'dragon', name: 'Dragon', button: 'Ride the dragon',
  icon: icon('<path d="M3 12c3-5 7-6 9-3 2-3 6-2 9 3-3-1-4 0-5 1l-1 4-3-2-3 2-1-4c-1-1-2-2-5-1zM12 9V6"/>'),
  near: ['Climb on the dragon', 'Press H to get on. Hold E to take off, arrows steer, Space breathes fire, F gets off', 'RB to get on. Hold RT to take off, A breathes fire, LB gets off', 'Tap the dragon button to get on'],
  tip: 'Hold the up arrow to leap into the sky. Push to fly fast, pull back to hover, tap for fire',
  arrive: 'Hold the up arrow to take off', leave: 'Slide down',
  how: 'heli', flies: true, floats: true, updown: true,
  form: { a: -1.6, b: 2.4, r: 1.1, top: 3.6, reach: 4.4, out: [[2.4, 0], [-2.4, 0], [2.8, 1.6], [-2.8, 1.6], [0, -5]] },
  step,
  view: rig('dragon', PARTS, { extras, far: 900 }),
  camera: { dist: 12, portraitDist: 16, height: 3.6, pitch: -0.18 },
  pose: { type: 'drive', seat: 2.14, z: -0.02, lean: 0.12, feet: 1.55, footz: 0.3, splay: 0.62, hands: [-0.05, -0.3, 0.55] },
  spots: [
    { id: 'dragon-castle', name: 'Old Smoulder', at: [1522, 3.7, 2910, 270], c1: 0x3fae6a, c2: 0xd8533a },
    { id: 'dragon-city', name: 'Pickle', at: [-70, 104.2, -460, 0], c1: 0x7a63d8, c2: 0xf2b12e },
  ],
});
