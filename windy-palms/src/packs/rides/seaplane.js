// A little float plane. It is a boat until it is going fast enough, and then it is not. Thumbs: the left one turns and
// opens the throttle (or, up there, banks and picks the speed), the right one climbs and dives. A tap barrel rolls.
// Come down gently, wings level, and it is a boat again. Come down any other way and there is a parachute.
import { defineRide } from '../registry.js';
import { Shape, CHROME, DARK, GLASS, LAMP } from '../../life/shape.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { WAKE } from '../../life/decals.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle, spun, GRAV } from './common.js';

const WTOP = 32, CEIL = 1200, TAU = Math.PI * 2;
const _s = {};

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.thrown) return;                                           // already on the way off: physics does the rest
  if (o.bank === undefined) Object.assign(o, { sp: 0, pitch: 0, bank: 0, br: 0, brd: 1, boost: 0, warned: -9, flew: false, far: 0, landed: -9 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), lift = Math.abs(inp.lift || 0) > 0.12 ? clamp(inp.lift, -1, 1) : 0, gas = throttle(inp), tap = tapped(o, inp, true);
  o.wheel += (x - o.wheel) * damp(6, dt); o.boost = Math.max(0, o.boost - dt);
  const under = below(w, p[0], p[1] + 1.5, p[2], 600), gy = under ? under.y : -1e4, wy = w.waterAt(p[0], p[2]);
  let spin = 0;
  if (o.air <= 0) {
    // ---- on the water (or dragging its floats up a beach)
    const wet = wy > gy, sn0 = Math.sin(o.yaw), cs0 = Math.cos(o.yaw); let sp = v[0] * sn0 + v[2] * cs0;
    const want = gas > 0 ? gas * (wet ? WTOP : 7) : gas * (wet ? 4 : 3);
    if (want > sp) sp += Math.min(want - sp, (wet ? lerp(10, 6, clamp01(sp / WTOP)) : 5) * dt);
    else sp -= Math.min(sp - want, (wet ? (gas < 0 ? 11 : 3.5) : 12) * dt);
    o.yaw = wrapPi(o.yaw - o.wheel * lerp(1.15, 0.6, clamp01(Math.abs(sp) / WTOP)) * dt * (sp < -0.3 ? -1 : 1));
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
    v[0] = sn * sp; v[1] = 0; v[2] = cs * sp; p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
    const lost = walls(s, o.yaw, [2.3, -2.6], 0.9, [1.2]);
    if (lost > 5) { s.emit('crash', { speed: lost, kind: 'seaplane' }); s.squashV -= 2; if (lost > 15) return wreck(s, o, A, lost); }
    for (const side of [-3.8, 3.8]) if (w.sphere(p[0] + cs * side, p[1] + 2.9, p[2] - sn * side, 0.5, _s) && Math.abs(_s.y) < 0.7) { const l = Math.hypot(_s.x, _s.z) || 1; p[0] += _s.x / l * Math.min(0.15, _s.depth); p[2] += _s.z / l * Math.min(0.15, _s.depth); sp *= 1 - dt * 3; v[0] = sn * sp; v[2] = cs * sp; }
    o.sp = sp; o.bank += (o.wheel * 0.09 * clamp01(sp / 12) - o.bank) * damp(5, dt); o.pitch += (clamp01((sp - 12) / 16) * 0.07 - o.pitch) * damp(4, dt);
    const u = below(w, p[0], p[1] + 1.3, p[2], 8), floor = Math.max(u ? u.y : -1e4, w.waterAt(p[0], p[2]));
    if (floor < p[1] - 1.3) { o.air = 1e-3; o.pitch = 0; }                                // over an edge
    else p[1] = floor + (wet ? Math.sin(o.t * 4.3) * 0.02 * Math.min(8, Math.abs(sp)) / 8 : 0);
    // up and away
    if (wet && sp > 18 && (lift > 0.25 || sp > 28.5 && gas > 0.5 && o.t - o.landed > 2.5)) {
      o.air = 1e-3; o.pitch = 0.17; v[1] = 4; p[1] += 0.1; s.squashV += 1.5; s.emit('boatAir', { speed: sp });
      if (!o.flew) { o.flew = true; s.emit('zone', { name: 'Lift off', sub: 'The right thumb climbs and dives' }); }
    }
    o.alt = 0;
  } else {
    // ---- flying
    const want = (y > 0.35 ? 46 : y < -0.35 ? 21 : 34) + (o.boost > 0 ? 13 : 0);
    o.sp += clamp(want - o.sp, -7 * dt, (o.boost > 0 ? 18 : 7) * dt) - GRAV * Math.sin(o.pitch) * 0.42 * dt; o.sp = clamp(o.sp, 9, 62);
    const stall = o.sp < 16.5, alt = p[1] - Math.max(gy, wy);
    if (stall && o.t - o.warned > 6) { o.warned = o.t; note(s, 'Stall! Let the nose drop and get your speed back', 'wave'); }
    let aim = stall ? -0.5 : lift * 0.62;
    if (alt < 9 && wy >= gy && !stall) aim = Math.max(aim, -0.13);            // over water the air cushions it: a held thumb still lands
    if (p[1] > CEIL - 60) aim = Math.min(aim, (CEIL - p[1]) / 100);
    o.pitch += (aim - o.pitch) * damp(stall ? 1.6 : 2.6, dt);
    o.bank += (o.wheel * 1.0 - o.bank) * damp(4, dt);
    o.yaw = wrapPi(o.yaw - o.bank * 1.05 * (32 / Math.max(o.sp, 22)) * dt);
    if (tap && !o.br && alt > 4) { o.br = 1e-3; o.brd = x < -0.2 ? -1 : 1; o.boost = 1.5; s.emit('carHop', { speed: o.sp, wet: false }); s.emit('zone', { name: 'Barrel roll', sub: 'And a shove of speed' }); }
    if (o.br) { o.br += dt / 0.95; if (o.br >= 1) o.br = 0; else spin = o.brd * TAU * o.br * o.br * (3 - 2 * o.br); }
    const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), c = Math.cos(o.pitch);
    v[0] = sn * c * o.sp; v[1] = Math.sin(o.pitch) * o.sp - Math.max(0, 22 - o.sp) * 0.45; v[2] = cs * c * o.sp;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; o.air += dt; keepIn(s);
    // things in the way: nose, tail and both wing tips
    const roll = o.bank + spin, lat = Math.cos(roll) * 4, up = Math.sin(roll) * 4;
    for (const [a, side, hi] of [[2.8, 0, 1.4], [-3.2, 0, 1.7], [0.4, lat, 2.9 + up], [0.4, -lat, 2.9 - up], [0, 0, 0.3]]) {
      if (!w.sphere(p[0] + sn * a + cs * side, p[1] + hi, p[2] + cs * a - sn * side, 0.55, _s) || _s.y > 0.7) continue;
      const l = Math.hypot(_s.x, _s.y, _s.z) || 1, nx = _s.x / l, ny = _s.y / l, nz = _s.z / l, into = -(v[0] * nx + v[1] * ny + v[2] * nz);
      p[0] += nx * Math.min(1, _s.depth); p[1] += ny * Math.min(1, _s.depth); p[2] += nz * Math.min(1, _s.depth);
      if (into > 13) return wreck(s, o, A, into);
      if (into > 0.5) { s.emit('crash', { speed: into, kind: 'seaplane' }); o.yaw = wrapPi(o.yaw + (side > 0 ? -0.25 : 0.25)); o.sp *= 0.85; s.squashV -= 1.5; }
      break;
    }
    // coming down
    const d = below(w, p[0], p[1] + Math.max(2, -v[1] * dt + 1), p[2], 600), g2 = d ? d.y : -1e4, w2 = w.waterAt(p[0], p[2]), floor = Math.max(g2, w2);
    o.alt = Math.max(0, p[1] - floor);
    if (p[1] <= floor + 0.02 && (v[1] <= 0.5 || p[1] < floor - 0.4)) {
      const wet = w2 >= g2, tilt = Math.abs(wrapPi(roll)), sink = -v[1];
      p[1] = floor; o.alt = 0;
      if (tilt < 0.65 && o.pitch > -0.42 && sink < 14 && (wet || sink < 9 && o.sp < 40)) {
        if (wet) s.emit('splashdown', { speed: sink + 4, p: v3(p[0], floor, p[2]), v: v3(...v) }); else s.emit('touchdown', { speed: sink, wet: false, p: v3(...p) });
        o.air = 0; o.br = 0; spin = 0; o.pitch = 0; o.bank = 0; v[1] = 0; s.squashV -= Math.min(4, sink * 0.35); o.flew = false; o.landed = o.t;
        if (o.far > 4) s.emit('zone', { name: sink < 4 ? 'Perfect landing' : 'Down safely', sub: wet ? 'Back to being a boat' : 'On the grass, somehow' });
        o.far = 0;
      } else {
        if (wet) s.emit('splashdown', { speed: 20, p: v3(p[0], floor, p[2]), v: v3(...v) });
        o.air = 0; return wreck(s, o, A, Math.max(sink, 16));
      }
    } else o.far += dt;
  }
  s.f[1] = 0; o.roll = o.bank + spin;
  orient(s, o.yaw, o.pitch, o.roll);
  A.prop = ((A.prop || 0) + (o.air > 0 ? 38 : 9 + Math.abs(o.sp) * 1.1) * dt) % TAU; A.sp = o.sp; A.air = o.air > 0; A.rolling = o.br > 0;
  done(s, o);
  if (o.air <= 0 && wy > -1e3) set(s.n, 0, 1, 0);
}

/** A bad arrival. The plane stays where it ends up, smoking; the pilot leaves by parachute, or by swimming. */
function wreck(s, o, A, speed) {
  const { p, v, w } = s; s.emit('crash', { speed, kind: 'seaplane' }); note(s, 'Bent it! The seaplane will need a minute', 'skull');
  if (o.air > 0) { const under = below(w, p[0], p[1] + 1.5, p[2], 600); o.alt = Math.max(0, p[1] - Math.max(under ? under.y : -1e4, w.waterAt(p[0], p[2]))); }
  A.smoke = 6; o.sp = 0; o.br = 0; v[0] *= 0.12; v[2] *= 0.12; v[1] = o.air > 0 ? 5 : 0; o.thrown = true;
  orient(s, o.yaw, 0, 0.25); done(s, o);
}

// ------------------------------------------------------------------ what it looks like

const BODY = { slot: 1, gloss: 0.7 }, TRIM = { slot: 2, gloss: 0.7 };
function hull() {
  const s = new Shape();
  for (const x of [-1.3, 1.3]) s.at(x, 0, 0, () => {
    s.with(BODY, () => s.body([[-2.3, 0.14, -0.08, 0.14, 0.12], [-1.5, 0.24, -0.26, 0.2, 0.2], [0.9, 0.29, -0.3, 0.22, 0.24], [1.95, 0.22, -0.18, 0.24, 0.18], [2.65, 0.05, 0.08, 0.24, 0.04]], { r: 0.12 }));
    s.with(DARK, () => s.body([[-2.0, 0.18, -0.31, -0.16], [0.9, 0.24, -0.36, -0.2], [1.8, 0.16, -0.26, -0.12]], { r: 0.04 }));
    s.with(TRIM, () => s.body([[-1.4, 0.245, 0.0, 0.08], [0.9, 0.295, 0.0, 0.08]], { r: 0.02 }));
  });
  s.with(CHROME, () => {
    for (const x of [-1, 1]) { s.rod([x * 1.3, 0.2, 1.2], [x * 0.45, 1.1, 1.0], 0.055); s.rod([x * 1.3, 0.2, -0.9], [x * 0.4, 1.1, -0.7], 0.055); s.rod([x * 1.3, 0.2, 1.2], [x * 0.4, 1.1, -0.7], 0.035); }
    s.rod([-1.3, 0.2, 1.2], [1.3, 0.2, 1.2], 0.045);
  });
  // fuselage: a long tapered tube with an open cockpit behind the wing
  s.with(BODY, () => {
    s.body([[-3.5, 0.08, 1.52, 1.82, 0.05], [-2.4, 0.26, 1.3, 1.95, 0.18], [-1.15, 0.5, 1.05, 2.02, 0.38]], { r: 0.16, caps: true });
    s.body([[-1.15, 0.5, 1.05, 1.5], [0.15, 0.56, 1.0, 1.5]], { r: 0.16, caps: false });
    for (const x of [-0.45, 0.45]) s.at(x, 0, 0, () => s.body([[-1.15, 0.08, 1.45, 2.02], [0.15, 0.09, 1.45, 2.06]], { r: 0.04 }));
    s.body([[0.15, 0.56, 1.0, 2.08, 0.42], [1.7, 0.54, 0.98, 2.05, 0.4], [2.35, 0.44, 1.05, 1.98, 0.34]], { r: 0.24 });
  });
  s.with(TRIM, () => { s.body([[-2.4, 0.275, 1.5, 1.66], [-1.15, 0.515, 1.42, 1.62], [2.36, 0.56, 1.42, 1.62]], { r: 0.03 }); s.at(0, 1.515, 2.34, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.34, 0.5, 0.42, 14)); });
  s.with(CHROME, () => s.at(0, 1.515, 2.68, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.06, 0.3, 0.3, 12)));
  s.with(DARK, () => { for (let i = 0; i < 7; i++) { const a = TAU * i / 7; s.at(Math.sin(a) * 0.3, 1.515 + Math.cos(a) * 0.3, 2.66, () => s.box(-0.06, -0.06, 0, 0.06, 0.06, 0.04)); } s.at(0, 1.5, -0.55, () => s.box(-0.34, -0.02, -0.4, 0.34, 0.04, 0.6)); });
  s.with(GLASS, () => s.plate([[0.2, 2.06], [0.52, 2.06], [0.26, 2.42], [0.14, 2.42]], 0.78));
  // the wing, a parasol on struts, with round tips
  s.with(BODY, () => {
    s.at(0, 3.0, 0.75, () => s.box(-4.0, -0.07, -0.72, 4.0, 0.07, 0.68));
    for (const x of [-4.0, 4.0]) s.at(x, 3.0, 0.73, () => s.cyl(-0.07, 0.07, 0.7, 0.7, 14));
  });
  s.with(TRIM, () => { for (const x of [-3.55, 3.55]) s.at(x, 3.0, 0.75, () => s.box(-0.42, -0.085, -0.73, 0.42, 0.085, 0.69)); });
  s.with(CHROME, () => { for (const x of [-1, 1]) { s.rod([x * 0.5, 1.8, 1.0], [x * 2.4, 2.95, 0.9], 0.04); s.rod([x * 0.3, 2.0, 1.3], [x * 0.55, 2.95, 1.2], 0.035); } });
  s.with({ c: 0x57f07a, lamp: LAMP.ALWAYS, gloss: 0.8 }, () => s.at(-4.72, 3.0, 0.75, () => s.box(-0.06, -0.05, -0.08, 0.04, 0.05, 0.08)));
  s.with({ c: 0xff4a3a, lamp: LAMP.ALWAYS, gloss: 0.8 }, () => s.at(4.72, 3.0, 0.75, () => s.box(-0.04, -0.05, -0.08, 0.06, 0.05, 0.08)));
  // tail
  s.with(BODY, () => { s.at(0, 1.72, -3.05, () => s.box(-1.55, -0.04, -0.42, 1.55, 0.04, 0.36)); });
  s.with(TRIM, () => { s.plate([[-3.55, 1.75], [-2.75, 1.85], [-3.05, 3.0], [-3.5, 3.05]], 0.1); for (const x of [-1.55, 1.55]) s.at(x, 1.72, -3.07, () => s.cyl(-0.04, 0.04, 0.38, 0.38, 10)); });
  s.with({ c: 0xfff2c8, lamp: LAMP.HEAD, gloss: 0.9 }, () => s.at(0.36, 1.2, 2.34, () => s.box(-0.08, -0.08, 0, 0.08, 0.08, 0.05)));
  return s;
}
function prop() {
  const s = new Shape();
  s.with({ c: 0x3a3340, gloss: 0.5 }, () => { for (const a of [0, Math.PI]) s.at(0, 0, 0, { roll: a }, () => s.body([[-0.03, 0.05, 0.06, 0.5, 0.11], [0.02, 0.05, 0.06, 0.5, 0.11]], { r: 0.02 })); });
  s.with({ c: 0xf2c230, gloss: 0.6 }, () => { for (const a of [0, Math.PI]) s.at(0, 0, 0, { roll: a }, () => s.box(-0.1, 0.47, -0.035, 0.1, 0.62, 0.025)); });
  s.with(TRIM, () => s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => s.cyl(-0.04, 0.26, 0.15, 0.001, 10)));
  return s;
}

const _v = [0, 0, 0];
function extras(group) {
  const spray = puffs(group, 'pack-plane-spray', 150, 0.3), smoke = puffs(group, 'pack-plane-smoke', 90, 0.05); let last = 0, dt = 0;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; },
    draw(h, t, fade, dist, eye, world, shadow) {
      const A = h.anim; if (!A || dist > 260) return;
      if (A.smoke > 0) { A.smoke -= dt; if (Math.random() < dt * 14) smoke.add(h.x, h.y + 2.1, h.z, Math.random() - 0.5, 2.2, Math.random() - 0.5, 0.3 + Math.random() * 0.35, 1.8, Math.random() < 0.5 ? 0x4a4450 : 0x7a7482, -0.6); }
      if (!h.on) return;
      const sn = Math.sin(h.dir), cs = Math.cos(h.dir), sp = Math.abs(A.sp || 0);
      if (A.rolling) for (const x of [-4.6, 4.6]) { spun(_v, h.q, x, 3.0, 0.2); smoke.add(h.x + _v[0], h.y + _v[1], h.z + _v[2], 0, 0.2, 0, 0.22, 1.1, x < 0 ? h.c2 : 0xf4f2ea); }
      if (A.air) return;
      const wy = world.waterAt(h.x, h.z); if (!(wy > h.y - 0.6) || sp < 4) return;
      shadow(h.x - sn * 3, wy + 0.03, h.z - cs * 3, h.dir, 2.3, 3 + sp * 0.25, clamp01(sp / 20), WAKE);
      A.debt = (A.debt || 0) + dt * sp * 2.2;
      for (; A.debt >= 1; A.debt--) {
        const side = Math.random() < 0.5 ? -1.3 : 1.3, j = (Math.random() - 0.5) * 0.5, z = -1.6 - Math.random();
        spray.add(h.x + sn * z + cs * (side + j), wy + 0.1, h.z + cs * z - sn * (side + j), -sn * sp * 0.15 + cs * side * 0.9, 1 + Math.random() * sp * 0.13, -cs * sp * 0.15 - sn * side * 0.9, 0.05 + Math.random() * 0.09, 0.5 + Math.random() * 0.5, 0xeef9ff, 9);
      }
    },
    end(t) { spray.update(t); smoke.update(t); },
  };
}

defineRide({
  kind: 'seaplane', name: 'Seaplane', button: 'Fly the seaplane',
  icon: icon('<path d="M2 10.500h20M12 6v11M8 17h8M12 6c1.800 0 2.600 1.500 2.600 3M12 6c-1.800 0-2.600 1.500-2.600 3M4 21c1.500-1 3-1 4 0s2.500 1 4 0 2.500-1 4 0 2.500 1 4 0"/>'),
  near: ['Climb into the seaplane', 'Press H to get in. Arrows steer and throttle, E climbs, Shift dives, Space barrel rolls, F jumps out', 'RB to get in. RT climbs, LT dives, A barrel rolls, LB jumps out', 'Tap the seaplane button to get in'],
  tip: 'Get fast on open water and ease the right thumb up to take off. Tap to barrel roll. Land gently, wings level',
  arrive: 'Climb in, open her up on the water and pull', leave: 'Jump out',
  flies: true, floats: true, updown: true,
  form: { a: -2.6, b: 2.4, r: 1.5, top: 3.4, reach: 4.3, out: [[2.9, 0], [-2.9, 0], [3.4, -1.6], [-3.4, -1.6], [2.9, 1.8], [-2.9, 1.8], [0, -4.8], [0, 4.4]] },
  step,
  view: rig('seaplane', [
    { shape: hull, crease: 38 },
    { shape: prop, at: [[0, 1.515, 2.8]], move(M, h) { M.roll = h.anim?.prop || 0.4; } },
  ], { far: 900, size: 6, shadow: [2.6, 3.4], wet: true, extras }),
  camera: { dist: 11.5, portraitDist: 15.5, height: 2.3, pitch: 0.17, tip: 0.006 },
  pose: { type: 'drive', seat: 1.72, z: -0.6, lean: 0.02, feet: 1.22, footz: 0.12, splay: 0.17, hands: [0.04, -0.5, 0.62] },
  spots: [
    { id: 'gooney', name: 'The Gooney Bird', at: [-462, -6, 238.7, 345], c1: 0xf6c02c, c2: 0xd8433a },
    { id: 'marmalade-wing', name: 'Ember Flyer', at: [775, -6, 962, 200], c1: 0xf4f2ea, c2: 0xe8632c },
    { id: 'falls-skimmer', name: 'Spray Chaser', at: [-338, -6, -1902, 40], c1: 0x6fd0c0, c2: 0x2b4a7a },
    { id: 'north-goose', name: 'Cold Goose', at: [292, -6, -3492, 0], c1: 0xe9eef5, c2: 0x2f7fd4 },
  ],
});
