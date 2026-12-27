// A monster truck. It climbs kerbs and low walls as if they were not there, bounces on its great soft springs, wades,
// floats, and drives over traffic, which stays flat for a while. A tap makes it jump. Only a train can argue with it.
//
// Traffic does not push it about: the pack entry has its own `bump`, which core/physics.js calls in place of the usual one.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER, DARK, GLASS, LAMP } from '../../life/shape.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { WAKE } from '../../life/decals.js';
import { bump } from '../../core/drive.js';
import { rig, puffs, flame, pin, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle, GRAV } from './common.js';

const TOP = 25, R = 1.15, X = 1.5, Z = 1.75, WADE = 1.55, STEP = 1.3, TAU = Math.PI * 2;
const AT = [[X, Z], [-X, Z], [X, -Z], [-X, -Z]];           // front left, front right, back left, back right (+X is the left)
const SQUASHABLE = { car: 1, heli: 1, glider: 1, surf: 1, dirtbike: 1, hovercraft: 1, jetski: 1 };
const ENDS = [-1.9, 1.9];

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.sus === undefined) Object.assign(o, { sus: 0, bounce: 0, grade: 0, lean: 0, nod: 0, sp: 0, peak: 0, flat: 0, told: -9, wheelie: 0, idle: 0, wet: false, boost: 0 });
  const x = clamp(inp.mx || 0, -1, 1), gas = throttle(inp), tap = tapped(o, inp), free = o.air > 0;
  o.wheel += (x - o.wheel) * damp(7, dt); o.wheelie = Math.max(0, o.wheelie - dt);
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), sp = v[0] * sn + v[2] * cs, lat = v[0] * cs - v[2] * sn;
  const before = sp, rate = free ? -o.wheel * 0.7 : -o.wheel * lerp(2.0, 0.95, clamp01(Math.abs(sp) / TOP)) * clamp01(Math.abs(sp) / 3.5) * (sp < -0.2 ? -1 : 1);
  o.yaw = wrapPi(o.yaw + rate * dt); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); sp = v[0] * sn + v[2] * cs; lat = v[0] * cs - v[2] * sn;
  if (!free) {
    const top = o.wet ? 8 : TOP, want = gas > 0 ? gas * top : gas * 7;
    if (gas > 0 && sp > -0.5) sp += sp < want ? Math.min(want - sp, lerp(13, 6, clamp01(sp / TOP)) * dt) : -Math.min(sp - want, 5 * dt);
    else if (gas < 0 && sp < 0.5) sp += sp > want ? -Math.min(sp - want, 7 * dt) : 3 * dt;
    else if (gas) sp += Math.sign(gas) * 24 * dt;                    // brakes
    else sp -= clamp(sp, -5 * dt, 5 * dt);
    if (o.grade && !o.wet) sp -= GRAV * Math.sin(o.grade) * 0.3 * dt;
    const grip = 16 * dt, d = clamp(lat, -grip, grip); lat -= d; if (gas > 0) sp += Math.abs(d) * 0.4 * Math.sign(sp);
    if (gas > 0.85 && Math.abs(before) < 2.5 && o.idle > 0.3) { o.wheelie = 0.9; o.boost = 1.2; }       // a standing start stands it up
    o.idle = Math.abs(sp) < 2.5 && gas < 0.4 ? o.idle + dt : 0;
  }
  o.boost = Math.max(0, o.boost - dt);
  v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat; p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
  const lost = walls(s, o.yaw, ENDS, 1.25, [STEP + 1.3], 0.6);
  if (lost > 4) { s.emit('crash', { speed: lost, kind: 'monster' }); o.bounce -= Math.min(3, lost * 0.18); v[0] -= sn * lost * 0.25 * Math.sign(sp); v[2] -= cs * lost * 0.25 * Math.sign(sp); }
  sp = v[0] * sn + v[2] * cs;

  // the ground under each of the four wheels
  const lead = Math.max(0, Math.tan(o.grade)) * 2.2, H = AT.map(([a, b]) => {
    const hit = below(w, p[0] + sn * b + cs * a, p[1] + STEP + lead, p[2] + cs * b - sn * a, STEP + lead + 4);
    return hit && hit.ny > 0.4 ? hit.y : -1e4;
  });
  const top = Math.max(...H), on = H.map((q) => Math.max(q, top - 1.1));            // a wheel over a drop hangs, so far
  let g = top > -1e3 ? (on[0] + on[1] + on[2] + on[3]) / 4 : -1e4, grade = top > -1e3 ? Math.atan2((on[0] + on[1] - on[2] - on[3]) / 2, 2 * Z) : 0, roll = top > -1e3 ? Math.atan2((on[0] + on[2] - on[1] - on[3]) / 2, 2 * X) : 0;
  const wy = w.waterAt(p[0], p[2]), deep = wy > -1e3 && wy - WADE > g;
  if (deep) { g = wy - WADE + Math.sin(o.t * 2.1) * 0.06; grade = Math.sin(o.t * 1.7) * 0.02; roll = Math.sin(o.t * 1.3) * 0.025; }
  o.wet = deep || wy > p[1] + 0.3;
  if (tap && o.air < 0.08) { v[1] = Math.max(v[1], 0) + (o.wet ? 5 : 8.6); o.air = 1e-3; o.peak = p[1]; o.bounce -= 1.4; s.emit('carHop', { speed: Math.abs(sp), wet: o.wet }); }
  const vg = o.air > 0 ? 0 : sp * Math.tan(clamp(grade, -0.8, 0.8)), y0 = p[1], was = o.air > 0;
  v[1] -= GRAV * (s.grav || 1) * dt; const ny = y0 + v[1] * dt;
  if (g > -1e3 && (ny <= g + 0.002 || !was && ny - g < 0.55 && v[1] - vg < 3.5) && !(was && v[1] > 1 && ny > g)) {
    const hard = Math.max(0, (was ? 0 : vg) - v[1]);
    // a kerb is climbed, not teleported up: the body takes up what the wheels jump
    const rise = g - y0 - (was ? 0 : vg * dt); if (!was && Math.abs(rise) > 0.04) o.sus = clamp(o.sus - rise, -0.6, 0.6);
    p[1] = g; v[1] = was ? 0 : vg;
    if (was) {
      o.air = 0; o.bounce -= Math.min(4.5, hard * 0.34);
      if (hard > 4) { if (deep) s.emit('splashdown', { speed: hard, p: v3(p[0], wy, p[2]), v: v3(...v) }); else { s.emit('touchdown', { speed: hard, wet: false, p: v3(...p) }); s.emit('thud', { p: v3(...p), size: 0.8 }); } A.thump = hard; }
      const t = o.peak - p[1]; if (t > 4) s.emit('zone', { name: `Big air ${t.toFixed(1)} m`, sub: 'Several tonnes of it' });
    }
  } else {
    if (!was) o.peak = y0;
    o.air = Math.max(o.air, 1e-4) + dt; p[1] = ny; o.peak = Math.max(o.peak, ny);
    if (g > -1e3 && p[1] < g - 1.5) { p[1] = g; v[1] = 0; o.air = 0; }          // never under the world
  }
  o.alt = o.air > 0 && g > -1e3 ? Math.max(0, p[1] - g) : 0;
  o.grade += ((o.air > 0 ? clamp(v[1] * 0.02, -0.25, 0.3) : grade) - o.grade) * damp(o.air > 0 ? 2.5 : 9, dt);
  o.lean += ((o.air > 0 ? 0 : roll) - o.lean) * damp(8, dt);
  // the springs: the body carries on when the wheels stop, rocks back when it sets off and dips when it brakes
  o.bounce += (-o.sus * 55 - o.bounce * 5.5) * dt; o.sus = clamp(o.sus + o.bounce * dt, -0.6, 0.5);
  o.nod += (clamp((sp - before) / Math.max(dt, 1e-3) * 0.007, -0.12, 0.12) - o.nod) * damp(5, dt);
  o.sp = sp; h.crush = 0;
  s.off[1] = o.sus;                                                               // rider and truck ride it together; the wheels are drawn back down
  orient(s, o.yaw, o.grade + Math.min(1, o.wheelie * 2) * 0.17 * Math.sin(Math.min(1, (0.9 - o.wheelie) * 2.2) * Math.PI / 2), o.lean - o.wheel * sp * 0.0035);
  A.spin = ((A.spin || 0) + sp / R * dt) % TAU; A.wheel = o.wheel; A.sus = o.sus; A.nod = o.nod; A.sp = sp; A.air = o.air > 0; A.boost = o.boost; A.wet = o.wet;
  A.drop = on.map((q, i) => (o.air > 0 || deep ? -0.18 : clamp(q - (g + (AT[i][1] > 0 ? 1 : -1) * Math.tan(grade) * Z + (AT[i][0] > 0 ? 1 : -1) * Math.tan(roll) * X), -0.45, 0.45)));
  done(s, o);
  if (o.air <= 0 && !o.wet && Math.abs(o.grade) < 0.1 && (s.safeT += dt) > 0.7 && !w.boxHit(p[0], p[1] + 0.5, p[2], 3)) s.keep(p, set(_f, sn, 0, cs), true);
}
const _f = [0, 0, 1];

/** In place of the usual bouncing off traffic (see core/physics.js): cars go under the wheels, bigger things do not. */
export function crush(s) {
  const { p, v, w } = s, o = s.foot, h = o.horse, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), moving = Math.abs(o.sp || 0) > 1.5 || o.air > 0 || v[1] < -2;
  let big = false, n = 0;
  const under = (x, z, y, hx, hz, top) => { const dx = x - p[0], dz = z - p[2], a = dx * sn + dz * cs, b = dx * cs - dz * sn; return Math.abs(a) < 2.7 + hz * 0.6 && Math.abs(b) < 1.8 + hx * 0.6 && p[1] < top + 0.6 && p[1] > y - 2.5; };
  for (const b of w.boxes) {
    if (b.kind !== 'car') { big = true; continue; }
    const c = b.ref; if (!c || c.smash > 0 || !moving || !under(b.x, b.z, b.y - b.hy, b.hx, b.hz, b.y + b.hy)) continue;
    c.smash = 16 + Math.random() * 8; c.askew = (Math.random() - 0.5) * 0.5; c.v = 0; n++;
  }
  for (const q of s.steeds) if (q !== h && SQUASHABLE[q.kind] && !q.gone && !(q.sky > 0) && !(q.crush > 0) && moving && under(q.p[0], q.p[2], q.p[1], 0.8, 1.6, q.p[1] + 1.4)) { q.crush = 30; n++; }
  if (n) {
    o.flat += n; o.bounce += 2.2 * n; v[1] = Math.max(v[1], o.air > 0 ? 3 : 1.5); if (o.air <= 0) { o.air = 1e-3; o.peak = p[1]; }
    s.emit('crash', { speed: 9, kind: 'car' }); s.emit('thud', { p: v3(...p), size: 1.1 }); anim(h).crunch = (anim(h).crunch || 0) + n;
    if (o.t - o.told > 1.2) { o.told = o.t; s.emit('zone', { name: o.flat === 1 ? 'Crunch!' : `${o.flat} flattened`, sub: o.flat === 1 ? 'They will pop back up' : 'Nobody was hurt. Much' }); }
  }
  if (big) { const all = w.boxes, hard = all.filter((b) => b.kind !== 'car'); w.boxes = hard; bump(s, ENDS, 1.9, 1.6); if (w.boxes === hard) w.boxes = all; }   // trains and ships still win
}

// ------------------------------------------------------------------ what it looks like

const TYRE = { c: 0x26232b, gloss: 0.04 };
function wheel() {
  const s = new Shape(), side = (fn) => s.at(0, 0, 0, { roll: Math.PI / 2 }, fn);
  s.with(TYRE, () => {
    side(() => { s.cyl(-0.34, 0.34, R - 0.13, R - 0.13, 20); s.cyl(-0.42, -0.34, R - 0.34, R - 0.13, 20, { caps: false }); s.cyl(0.34, 0.42, R - 0.13, R - 0.34, 20, { caps: false }); });
    for (let i = 0; i < 14; i++) s.at(0, 0, 0, { pitch: TAU * i / 14 }, () => { s.at(0, R - 0.08, 0, { yaw: i % 2 ? 0.25 : -0.25 }, () => s.box(-0.43, -0.09, -0.13, 0.43, 0.08, 0.13)); });
  });
  s.with(CHROME, () => side(() => s.cyl(-0.44, 0.44, 0.55, 0.55, 18)));
  s.with({ slot: 2, gloss: 0.7 }, () => side(() => s.cyl(-0.46, 0.46, 0.38, 0.38, 14)));
  s.with(DARK, () => { for (let i = 0; i < 5; i++) s.at(0, 0, 0, { pitch: TAU * i / 5 }, () => s.box(-0.47, 0.2, -0.05, 0.47, 0.33, 0.05)); });
  s.with(CHROME, () => side(() => s.cyl(-0.54, 0.54, 0.13, 0.13, 8)));
  return s;
}
function chassis() {
  const s = new Shape();
  s.with(DARK, () => { for (const x of [-0.6, 0.6]) s.box(x - 0.1, 1.3, -2.1, x + 0.1, 1.55, 2.1); for (const z of [-Z, Z]) { s.rod([-1.3, R, z], [1.3, R, z], 0.12); s.at(0, R, z, () => s.ball(0.34, 0.3, 0.34, 10, 7)); } });
  s.with({ slot: 2, gloss: 0.6 }, () => { for (const z of [-Z, Z]) for (const x of [-0.85, 0.85]) { s.rod([x, R, z], [x * 0.75, 1.75, z * 0.8], 0.07); for (let i = 0; i < 4; i++) s.at(x * (1 - 0.06 * i), R + 0.14 * i + 0.1, z * (1 - 0.045 * i), () => s.cyl(-0.035, 0.035, 0.17, 0.17, 8)); } });
  return s;
}
function body() {
  const s = new Shape(), paint = { slot: 1, gloss: 0.85 };
  s.with(paint, () => {
    s.body([[-2.6, 1.12, 1.72, 2.3, 1.08], [-2.3, 1.22, 1.62, 2.36, 1.18], [2.35, 1.22, 1.62, 2.36, 1.16], [2.75, 1.08, 1.74, 2.28, 1.02]], { r: 0.16 });
    s.body([[0.75, 1.1, 2.3, 2.86, 0.94], [2.3, 1.04, 2.3, 2.72, 0.86], [2.66, 0.94, 2.3, 2.52, 0.8]], { r: 0.2 });               // hood
    for (const x of [-1.11, 1.11]) { s.at(x, 0, 0, () => s.body([[-1.1, 0.07, 2.3, 2.74], [0.75, 0.07, 2.3, 2.8]], { r: 0.05 })); s.at(x, 0, 0, () => s.body([[-2.5, 0.07, 2.3, 2.62], [-1.25, 0.07, 2.3, 2.62]], { r: 0.05 })); }
    s.box(-1.15, 2.3, -2.58, 1.15, 2.6, -2.48); s.box(-1.12, 2.3, -1.26, 1.12, 3.05, -1.08);
    for (const [x, z] of [[-1.28, Z], [1.28, Z], [-1.28, -Z], [1.28, -Z]]) s.at(x, 0, z, () => s.body([[-1.0, 0.34, 2.14, 2.26], [-0.45, 0.36, 2.34, 2.48], [0.45, 0.36, 2.34, 2.48], [1.0, 0.34, 2.14, 2.26]], { r: 0.04 }));   // arches
  });
  // flames down the sides, hottest at the front: [z, y] outlines, each a simple shape
  for (const x of [-1.235, 1.235]) {
    s.with({ c: 0xffc21f, gloss: 0.6 }, () => { s.plate([[2.72, 2.26], [2.0, 2.26], [2.0, 1.74], [2.72, 1.74]], 0.02, x); s.plate([[2.0, 2.26], [2.0, 2.08], [0.1, 2.2]], 0.02, x); s.plate([[2.0, 2.08], [2.0, 1.9], [-0.7, 1.96]], 0.02, x); s.plate([[2.0, 1.9], [2.0, 1.74], [0.5, 1.75]], 0.02, x); });
    s.with({ c: 0xff5a1f, gloss: 0.6 }, () => { const y = x * 1.008; s.plate([[2.73, 2.18], [2.25, 2.18], [2.25, 1.82], [2.73, 1.82]], 0.02, y); s.plate([[2.25, 2.18], [2.25, 2.02], [1.1, 2.12]], 0.02, y); s.plate([[2.25, 2.02], [2.25, 1.82], [0.7, 1.93]], 0.02, y); });
  }
  s.with(CHROME, () => {
    for (let i = 0; i < 4; i++) s.box(-0.62, 1.9 + i * 0.1, 2.74, 0.62, 1.945 + i * 0.1, 2.79);
    s.box(-1.2, 1.6, 2.72, 1.2, 1.78, 2.95); s.box(-1.2, 1.6, -2.82, 1.2, 1.78, -2.62);                       // bumpers
    for (const x of [-0.95, 0.95]) { s.at(x, 0, -1.45, () => s.cyl(2.3, 3.75, 0.13, 0.13, 10)); s.at(x, 3.75, -1.45, () => s.cyl(0, 0.07, 0.17, 0.17, 10)); }   // stacks
  });
  s.with({ c: 0x3a3742, gloss: 0.5 }, () => {
    for (const x of [-1.05, 1.05]) { s.rod([x, 2.75, 0.75], [x * 0.92, 3.72, 0.25], 0.065); s.rod([x * 0.92, 3.72, 0.25], [x * 0.92, 3.72, -0.95], 0.065); s.rod([x * 0.92, 3.72, -0.95], [x, 2.7, -1.15], 0.065); }
    s.rod([-0.97, 3.72, 0.25], [0.97, 3.72, 0.25], 0.065); s.rod([-0.97, 3.72, -0.95], [0.97, 3.72, -0.95], 0.065);
    s.at(0, 2.3, -0.55, () => { s.box(-0.42, 0, -0.3, 0.42, 0.16, 0.34); s.box(-0.42, 0.16, -0.34, 0.42, 0.95, -0.18); });                         // seat
    s.rod([0, 2.7, 0.7], [0, 2.95, 0.38], 0.04); s.at(0, 2.97, 0.36, { pitch: -0.9 }, () => { for (let i = 0; i < 10; i++) { const a = TAU * i / 10, b = TAU * (i + 1) / 10; s.rod([Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], [Math.cos(b) * 0.26, 0, Math.sin(b) * 0.26], 0.03); } });
  });
  s.with(GLASS, () => s.plate([[0.74, 2.86], [0.86, 2.86], [0.62, 3.25], [0.54, 3.25]], 1.9));
  for (const x of [-0.72, -0.24, 0.24, 0.72]) { s.with(DARK, () => s.at(x, 3.86, 0.25, () => s.box(-0.17, -0.11, -0.1, 0.17, 0.11, 0.06))); s.with({ c: 0xfff0c0, lamp: LAMP.HEAD, gloss: 0.9 }, () => s.at(x, 3.86, 0.31, () => s.box(-0.13, -0.08, 0, 0.13, 0.08, 0.03))); }
  s.with({ c: 0xfff2c8, lamp: LAMP.HEAD, gloss: 0.9 }, () => { for (const x of [-0.85, 0.85]) s.at(x, 2.1, 2.76, () => s.box(-0.17, -0.11, 0, 0.17, 0.11, 0.04)); });
  s.with({ c: 0xff4a3a, lamp: LAMP.TAIL, gloss: 0.6 }, () => { for (const x of [-0.9, 0.9]) s.at(x, 2.12, -2.66, () => s.box(-0.18, -0.08, -0.03, 0.18, 0.08, 0)); });
  return s;
}

const nodded = (M, h) => { M.pitch = h.on ? h.anim?.nod || 0 : 0; };
const roller = (M, h, i) => {                              // one mesh, four wheels: i is which
  const A = h.anim, live = h.on && A; M.pitch = live ? A.spin : 0; M.y = live ? (A.drop?.[i] || 0) - A.sus : 0;
  M.yaw = i < 2 ? (live ? -A.wheel * 0.4 : 0.28) : 0;
};

function extras(group) {
  const dirt = puffs(group, 'pack-monster-dirt', 130, 0.02), junk = puffs(group, 'pack-monster-junk', 60, 0.5), fire = [0, 1].map(() => flame(0.2, 1.0, 0xff9a2a)); for (const f of fire) group.add(f); let last = 0, dt = 0, used = false;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; used = false; },
    draw(h, t, fade, dist, eye, world, shadow) {
      const A = h.anim; if (!A || dist > 220) return;
      if (A.crunch) { for (let i = 0; i < 18 * Math.min(3, A.crunch); i++) junk.add(h.x + (Math.random() - 0.5) * 4, h.y + 0.6, h.z + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 14, 3 + Math.random() * 6, (Math.random() - 0.5) * 14, 0.07 + Math.random() * 0.12, 0.8 + Math.random() * 0.6, [0x9fb4c4, 0xd8dde2, 0x35303c, 0xe8453c, 0xf6c02c][i % 5], 13); A.crunch = 0; }
      if (!h.on) return;
      const sn = Math.sin(h.dir), cs = Math.cos(h.dir), sp = Math.abs(A.sp || 0);
      if (!used && A.boost > 0 || !used && sp > 22) { used = true; for (let i = 0; i < 2; i++) { const f = fire[i]; f.visible = true; pin(f, h, i ? -0.95 : 0.95, 3.8, -1.45, 0, -0.5, 0); f.scale.set(1, 0.6 + Math.random() * 0.7, 1); } }
      const wy = world.waterAt(h.x, h.z), wet = wy > h.y + 0.15;
      if (wet && sp > 1) { shadow(h.x - sn * 3.4, wy + 0.03, h.z - cs * 3.4, h.dir, 2.4, 3 + sp * 0.2, clamp01(sp / 8), WAKE); }
      if (A.air || sp < 4) return;
      A.debt = (A.debt || 0) + dt * sp * (wet ? 2 : 0.9);
      for (; A.debt >= 1; A.debt--) {
        const side = Math.random() < 0.5 ? -X : X, j = (Math.random() - 0.5) * 0.7, y = wet ? wy + 0.1 : h.y + 0.2;
        dirt.add(h.x - sn * (Z + 0.6) + cs * (side + j), y, h.z - cs * (Z + 0.6) - sn * (side + j), -sn * sp * 0.12 + (Math.random() - 0.5) * 2, 1 + Math.random() * 2.2, -cs * sp * 0.12 + (Math.random() - 0.5) * 2, wet ? 0.08 + Math.random() * 0.1 : 0.09 + Math.random() * 0.14, 0.5 + Math.random() * 0.4, wet ? 0xeef9ff : 0xd9c09a, wet ? 9 : 2.5);
      }
    },
    end(t) { dirt.update(t); junk.update(t); if (!used) for (const f of fire) f.visible = false; },
  };
}

defineRide({
  kind: 'monster', name: 'Monster truck', button: 'Drive the monster truck', wheels: true,
  icon: icon('<circle cx="6" cy="17" r="4.200"/><circle cx="18" cy="17" r="4.200"/><circle cx="6" cy="17" r="1"/><circle cx="18" cy="17" r="1"/><path d="M2.500 11.500V8.500h5L10 4.500h6l1.500 4h4v3M9.500 11.500h5M12 8.500h5.500"/>'),
  near: ['Climb up into the monster truck', 'Press H to get in. Arrows drive, Space jumps, F gets out', 'RB to get in. The left stick drives, A jumps, LB gets out', 'Tap the monster truck button to climb in'],
  tip: 'Drive over things. Tap to jump. The traffic will recover',
  arrive: 'Climb in and go and find some traffic', leave: 'Climb down',
  how: 'car',
  form: { a: -1.8, b: 1.8, r: 1.9, top: 4, reach: 4.4, out: [[3, 0], [-3, 0], [3, -1.6], [-3, -1.6], [0, -4.2], [0, 4.2]] },
  step, bump: crush,
  view: rig('monster', [
    { shape: body, move: nodded },
    { shape: chassis },
    { shape: wheel, at: AT.map(([x, z]) => [x, R, z]), move: roller },
  ], { far: 800, size: 5, shadow: [2.2, 3.0], beam: [2.8, 3, 11], extras }),
  camera: { dist: 11, portraitDist: 14.5, height: 3.0, pitch: 0.24 },
  pose: { type: 'drive', seat: 2.6, z: -0.55, lean: -0.04, feet: 2.05, footz: 0.3, splay: 0.17, hands: [0.05, -0.4, 0.68] },
  spots: [
    { id: 'mabel', name: 'Big Mabel', at: [-300, 0, -150, 0], c1: 0x2fb35a, c2: 0xf6c02c },
    { id: 'mangle', name: 'The Mangle', at: [-60, 0, 230, 90], c1: 0x7a4fc4, c2: 0x8fe05a },
    { id: 'mesa-muncher', name: 'Mesa Muncher', at: [2262, 46.02, -1432, 90], c1: 0xe8632c, c2: 0x2b4a7a },
    { id: 'mash', name: 'The Masher', at: [300, 3.06, -3775, 180], c1: 0xd8433a, c2: 0xf4f2ea },
  ],
});
