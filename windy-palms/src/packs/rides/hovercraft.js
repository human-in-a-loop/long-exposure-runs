// A hovercraft: it does not care what is under it, so long as something is. Sand, street, open sea, all one. It goes
// where the thumb pushes, a moment late, slides round corners, bounces off walls and hops on a tap.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER, GLASS, DARK, LAMP } from '../../life/shape.js';
import { v3, set, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { aim } from '../../core/foot.js';
import { rig, puffs, icon, below, walls, orient, done, tapped, keepIn, anim, GRAV } from './common.js';
import { rampAt } from './jetski.js';

const TOP = 27, PUSH = 15, NONE = -1e4;

/** What holds it up at (x, z): the street, a roof, the sea or a ramp afloat on it, ignoring anything too tall to climb. */
function under(w, x, z, from, reach) {
  const hit = below(w, x, from, z, reach), ground = hit ? hit.y : NONE, wy = w.waterAt(x, z), R = wy > ground ? rampAt(x, z) : null;
  _u.wet = wy > ground && !R; _u.y = R ? wy + R.h : Math.max(ground, wy > -1e3 ? wy : NONE); _u.ny = hit && !_u.wet ? hit.ny : 1; _u.nx = hit && !_u.wet ? hit.nx : 0; _u.nz = hit && !_u.wet ? hit.nz : 0;
  return _u;
}
const _u = {}, FEET = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1], [0, -1]], _at = [0, 0, 0, 0, 0];

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.vg === undefined) Object.assign(o, { vg: 0, bonk: 0, pitch: 0, bank: 0, wet: false, push: 0 });
  const a = aim(inp), tap = tapped(o, inp), fly = o.air > 0; o.bonk -= dt;
  let sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), push = 0, turned = 0;
  if (a.go) {
    const off = wrapPi(Math.atan2(a.x, a.z) - o.yaw);
    if (Math.abs(off) > 2.4) {               // hauled back: put the fan in reverse, without swinging round
      const sp = v[0] * sn + v[2] * cs, d = Math.min(sp + 7, 17 * a.m * dt); if (d > 0) { v[0] -= sn * d; v[2] -= cs * d; } push = -a.m;
    } else {
      turned = off * damp(3.4, dt) * a.m; o.yaw = wrapPi(o.yaw + turned); sn = Math.sin(o.yaw); cs = Math.cos(o.yaw); push = a.m;
      const k = PUSH * a.m * (fly ? 0.3 : 1) * dt; v[0] += a.x * k; v[2] += a.z * k;
    }
  }
  // hardly any grip: it slides, and only slowly comes round to the way it is pointing
  if (!fly) {
    let sp = v[0] * sn + v[2] * cs, lat = v[0] * cs - v[2] * sn; sp *= Math.exp(-(o.wet ? 0.42 : 0.55) * dt); lat *= Math.exp(-1.35 * dt);
    if (!a.go && Math.abs(sp) < 3) sp *= Math.exp(-2 * dt);
    v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat;
  }
  const flat = Math.hypot(v[0], v[2]); if (flat > TOP) { v[0] *= TOP / flat; v[2] *= TOP / flat; }
  p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
  // walls give it a good bounce and nothing worse
  const bx = v[0], bz = v[2], lost = walls(s, o.yaw, [-1.3, 0.2, 1.5], 0.6, [1.15]);
  if (Math.hypot(v[0] - bx, v[2] - bz) > 4) {
    v[0] += (v[0] - bx) * 0.7; v[2] += (v[2] - bz) * 0.7;
    if (o.bonk <= 0) { o.bonk = 0.5; s.emit('boing', { p: v3(p[0] + sn * 1.6, p[1] + 0.6, p[2] + cs * 1.6), speed: Math.abs(lost) + 4 }); s.squashV -= 2; }
  }
  // what is underneath: the middle, nose, tail and both sides
  let top = NONE, slopeX = 0, slopeZ = 0;
  for (let i = 0; i < FEET.length; i++) {
    const [f, r] = FEET[i], U = under(w, p[0] + sn * f + cs * r, p[2] + cs * f - sn * r, p[1] + 1.1, 60);
    _at[i] = U.y; if (U.y <= p[1] + 0.95 && U.y > top) top = U.y; if (i === 0) { o.wet = U.wet; slopeX = U.nx; slopeZ = U.nz; }
  }
  const was = p[1];
  if (tap && !fly) { v[1] = Math.max(0, o.vg) + 7 + flat * 0.06; o.air = 1e-3; s.squashV += 2; s.emit('boing', { p: v3(...p), speed: 7 }); }
  if (o.air > 0) {
    o.air += dt; v[1] -= GRAV * dt; p[1] += v[1] * dt;
    if (p[1] <= top && v[1] <= 0.5) {
      const hard = -v[1]; p[1] = top; o.air = 0; s.squashV -= Math.min(4, hard * 0.3);
      if (hard > 3) s.emit('touchdown', { speed: hard, wet: o.wet, p: v3(...p) });
      if (hard > 9) { v[1] = hard * 0.32; o.air = 1e-3; s.emit('boing', { p: v3(...p), speed: hard * 0.6 }); } else v[1] = 0;      // a rubber skirt bounces
    }
  } else if (top < p[1] - 0.7) {             // off the edge of something: away it sails with whatever climb it had
    o.air = 1e-3; v[1] = clamp(o.vg, -3, 12);
  } else {
    p[1] += (top - p[1]) * damp(18, dt); o.vg = lerp(o.vg, clamp((p[1] - was) / dt, -14, 16), damp(14, dt)); v[1] = 0;
    // slopes take it downhill
    v[0] += slopeX * GRAV * 0.75 * dt; v[2] += slopeZ * GRAV * 0.75 * dt;
  }
  // lean with the ground, the thrust and the turn
  const tilt = (i, j, run) => (_at[i] > NONE && _at[j] > NONE ? clamp(Math.atan2(clamp(_at[i] - _at[j], -1.2, 1.2), run), -0.4, 0.4) : 0);
  const k = damp(o.air > 0 ? 2.5 : 7, dt), sp = v[0] * sn + v[2] * cs;
  o.pitch += ((o.air > 0 ? clamp(v[1] * 0.025, -0.25, 0.3) : tilt(1, 2, 3) - push * 0.03) - o.pitch) * k;
  o.bank += ((o.air > 0 ? 0 : tilt(4, 3, 2) + clamp(turned / dt * sp * 0.004, -0.14, 0.14)) - o.bank) * k;
  o.sp = sp; o.wheel += (clamp(-turned / dt * 0.6, -1, 1) - o.wheel) * damp(8, dt); orient(s, o.yaw, o.pitch, o.bank);
  A.spin = ((A.spin || 0) + (9 + Math.abs(push) * 24 + Math.abs(sp) * 0.3) * dt) % (Math.PI * 2); A.wheel = o.wheel; A.wet = o.wet; A.sp = sp; A.air = o.air > 0; A.floor = top;
  done(s, o);
}

// ------------------------------------------------------------------ what it looks like

const SKIRT = { c: 0x34303c, gloss: 0.3 }, SKIRT_DARK = { c: 0x232028, gloss: 0.1 };
/** A rounded outline, clockwise seen from above (the way Shape.stack wants it). */
function outline(a, b, y, r = 0.75, n = 5) {
  const out = [], corner = (cx, cz, from) => { for (let i = 0; i <= n; i++) { const t = from - (Math.PI / 2) * i / n; out.push([cx + r * Math.cos(t), y, cz + r * Math.sin(t)]); } };
  corner(a - r, b - r, Math.PI / 2); corner(a - r, -(b - r), 0); corner(-(a - r), -(b - r), -Math.PI / 2); corner(-(a - r), b - r, -Math.PI); return out;
}
function body() {
  const s = new Shape();
  s.with(SKIRT_DARK, () => s.stack([outline(0.95, 1.8, -0.02, 0.6), outline(1.22, 2.05, 0.14, 0.78)], { low: true }));
  s.with(SKIRT, () => s.stack([outline(1.22, 2.05, 0.14, 0.78), outline(1.34, 2.17, 0.34, 0.85), outline(1.22, 2.05, 0.54, 0.8), outline(1.04, 1.86, 0.6, 0.72)]));
  s.with({ slot: 2, gloss: 0.6 }, () => s.stack([outline(1.04, 1.86, 0.6, 0.72), outline(1.0, 1.82, 0.66, 0.7)]));
  s.with({ slot: 1, gloss: 0.75 }, () => s.stack([outline(1.0, 1.82, 0.66, 0.7), outline(0.9, 1.7, 0.72, 0.62)], { top: true }));
  s.with({ slot: 1, gloss: 0.75 }, () => s.body([[0.7, 0.62, 0.68, 0.98, 0.4], [1.2, 0.52, 0.68, 0.9, 0.3], [1.65, 0.24, 0.68, 0.78, 0.12]], { r: 0.12 }));
  s.with(GLASS, () => s.at(0, 0.95, 0.76, { pitch: -0.5 }, () => s.box(-0.42, 0, -0.015, 0.42, 0.34, 0.015)));
  s.with({ c: 0xfff0c0, lamp: LAMP.HEAD, gloss: 0.9 }, () => { for (const x of [-0.3, 0.3]) s.at(x, 0.76, 1.56, () => s.ball(0.1, 0.08, 0.07, 10, 5)); });
  s.with({ c: 0x2b2730, gloss: 0.2 }, () => s.body([[-0.75, 0.2, 0.7, 1.02, 0.17], [-0.1, 0.18, 0.7, 0.98, 0.15], [0.02, 0.1, 0.7, 0.92, 0.08]], { r: 0.08 }));
  s.with(CHROME, () => { s.rod([0, 0.9, 0.62], [0, 1.2, 0.34], 0.045); s.rod([-0.3, 1.2, 0.33], [0.3, 1.2, 0.33], 0.03); });
  s.with(RUBBER, () => { for (const x of [-1, 1]) s.rod([x * 0.19, 1.2, 0.33], [x * 0.33, 1.2, 0.33], 0.045); });
  // the fan's cage and its struts
  s.with({ slot: 2, gloss: 0.6 }, () => { const n = 18, R = 0.86, y = 1.56, z = -1.5; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, b = Math.PI * 2 * (i + 1) / n; for (const dz of [-0.16, 0.16]) s.rod([Math.cos(a) * R, y + Math.sin(a) * R, z + dz], [Math.cos(b) * R, y + Math.sin(b) * R, z + dz], 0.045); if (i % 3 === 0) s.rod([Math.cos(a) * R, y + Math.sin(a) * R, z - 0.16], [Math.cos(a) * R, y + Math.sin(a) * R, z + 0.16], 0.04); } });
  s.with(CHROME, () => { for (const x of [-0.6, 0.6]) s.rod([x, 0.68, -1.42], [x * 0.8, 1.0, -1.5], 0.05); s.rod([0, 0.68, -1.32], [0, 1.56, -1.36], 0.06); });
  s.with(DARK, () => s.body([[-1.34, 0.13, 1.42, 1.7, 0.13], [-1.02, 0.1, 1.46, 1.66, 0.1]], { r: 0.08 }));
  s.with(CHROME, () => s.rod([-0.86, 0.7, -1.62], [-0.86, 2.5, -1.7], 0.018));
  s.with({ slot: 2, gloss: 0.2 }, () => s.leaf([[-0.86, 2.52, -1.7], [-0.86, 2.2, -1.69], [-0.86, 2.37, -2.25]]));
  return s;
}
function blades() {
  const s = new Shape(); s.with({ c: 0xe9e4d8, gloss: 0.6 }, () => { s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => s.cyl(-0.1, 0.06, 0.14, 0.11, 10)); for (let i = 0; i < 4; i++) s.at(0, 0, 0, { roll: i * Math.PI / 2 }, () => s.at(0, 0.43, 0, { yaw: 0.55 }, () => s.box(-0.11, -0.35, -0.012, 0.11, 0.34, 0.012))); }); return s;
}
function rudder() { const s = new Shape(); s.with({ slot: 1, gloss: 0.6 }, () => s.plate([[0, -0.62], [0, 0.62], [-0.34, 0.5], [-0.34, -0.5]], 0.05)); return s; }

function extras(group) {
  const spray = puffs(group, 'pack-hover-spray', 200, 0.2); let last = 0, dt = 0;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; },
    draw(h, t, fade, dist, eye, world, shadow) {
      const A = h.anim; if (!h.on || !A || A.air || dist > 160) return;
      const sp = Math.abs(A.sp || 0), sn = Math.sin(h.dir), cs = Math.cos(h.dir);
      if (A.wet && sp > 3) shadow(h.x - sn * (2 + sp * 0.18), h.y + 0.04, h.z - cs * (2 + sp * 0.18), h.dir, 1.8 + sp * 0.04, 1.4 + sp * 0.18, clamp01(sp / 18), 2);
      // whatever is under the skirt gets blown about: spray off the sea, dust off the sand and streets
      A.debt = (A.debt || 0) + dt * (A.wet ? 8 + sp * 3 : sp * 2.4);
      for (; A.debt >= 1; A.debt--) {
        const q = Math.random() * Math.PI * 2, x = Math.cos(q) * 1.3, z = Math.sin(q) * 2.1, X = h.x + cs * x + sn * z, Z = h.z - sn * x + cs * z, out = 1.5 + Math.random() * 3;
        spray.add(X, h.y + 0.12, Z, (cs * x + sn * z) * out * 0.5, 0.6 + Math.random() * (A.wet ? 2.4 : 1), (-sn * x + cs * z) * out * 0.5, A.wet ? 0.04 + Math.random() * 0.07 : 0.035 + Math.random() * 0.055, 0.45 + Math.random() * 0.4, A.wet ? 0xeefaff : 0xffe6b0, A.wet ? 9 : 2);
      }
    },
    end(t) { spray.update(t); },
  };
}

defineRide({
  kind: 'hovercraft', name: 'Hovercraft', button: 'Take a hovercraft',
  icon: icon('<path d="M3 15.500c0-1.600 1.500-2.500 3-2.500h12c1.500 0 3 .9 3 2.500s-1.500 2.500-3 2.500H6c-1.500 0-3-.9-3-2.500z"/><circle cx="7.500" cy="8" r="3.800"/><path d="M7.500 4.500v7M4 8h7M13 13l1.500-3.500H18l1 3.500"/><path d="M5 21h3M11 21h4M18 21h1"/>'),
  near: ['Board the hovercraft', 'Press H to board. Arrows steer it anywhere, land or sea, Space hops, F gets off', 'RB to board. Left stick drives, A hops, LB gets off', 'Tap the hovercraft button to board'],
  tip: 'It crosses streets, sand and sea alike. Push where you want to go and let it slide. Tap to hop',
  arrive: 'Board it and drive straight off the beach. It will not mind', leave: 'Step off',
  how: 'car', floats: true,
  form: { a: -1.3, b: 1.3, r: 1.3, top: 1.6, reach: 3.6, out: [[2.1, 0], [-2.1, 0], [3, 0], [-3, 0], [0, -2.9], [0, 2.9]] },
  step,
  view: rig('hovercraft', [
    { shape: body, crease: 40, move(M, h, k, t) { M.y = h.on ? 0.14 + Math.sin(t * 9) * 0.015 : -0.08; } },
    { shape: blades, at: [[0, 1.56, -1.5]], move(M, h) { M.roll = h.anim?.spin || 0; M.y = h.on ? 0.14 : -0.08; } },
    { shape: rudder, at: [[-0.3, 1.56, -1.72], [0.3, 1.56, -1.72]], move(M, h) { M.yaw = (h.anim?.wheel || 0) * 0.6; M.y = h.on ? 0.14 : -0.08; } },
  ], { far: 700, size: 6, shadow: [1.2, 2.0], wet: true, beam: [2, 2.2, 8], extras }),
  camera: { dist: 8, portraitDist: 10.4, height: 1.9, pitch: 0.24, follow: 'velocity' },
  pose: { type: 'drive', seat: 1.24, z: -0.36, lean: 0.14, feet: 0.9, footz: 0.3, splay: 0.3, hands: [0.02, -0.42, 0.7] },
  spots: [
    { id: 'whoopee', name: 'The Whoopee', at: [-340, -2.59, -60, 270], c1: 0xf2742b, c2: 0xf6ecd6 },
    { id: 'skirmisher', name: 'Dust Bunny', at: [-295, 0, 128, 270], c1: 0x36b5a2, c2: 0xffd23f },
    { id: 'bog-trotter', name: 'Bog Trotter', at: [-1305, 5, -236, 90], c1: 0x6fae3a, c2: 0xe8c14a },
  ],
});
