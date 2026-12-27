// A bubble big enough to run about in. It rolls downhill faster than you would like, bounces when it lands, rolls
// straight across the sea and comes back off walls with interest.
//
// `p` is the bottom of the ball, where it touches the ground.
import { defineRide } from '../registry.js';
import { Shape } from '../../life/shape.js';
import { v3, set, clamp, wrapPi } from '../../core/math.js';
import { rig, bubble, pin, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle, GRAV } from './common.js';

export const R = 1.25;
const TOP = 19, MAX = 34, HOP = 7.5, TAU = Math.PI * 2;
const _f = [0, 0, 1];

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.air === undefined) Object.assign(o, { air: 0, peak: p[1], wet: false });
  const x = clamp(inp.mx || 0, -1, 1), gas = throttle(inp), tap = tapped(o, inp);
  if (Math.abs(x) > 0.1) o.yaw = wrapPi(o.yaw - x * 2.2 * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
  let fwd = v[0] * sn + v[2] * cs, side = v[0] * cs - v[2] * sn;
  const onGround = o.air <= 0;
  // your legs: it takes a while to get going and a while to stop
  if (gas > 0) fwd += fwd < TOP * gas ? Math.min(TOP * gas - fwd, (onGround ? 9 : 3) * dt) : 0;
  else if (gas < 0) fwd += fwd > gas * 6 ? -12 * dt : 0;
  const drag = o.wet ? 0.55 : 0.07; fwd -= fwd * drag * dt * (gas ? 0.3 : 1); side -= side * (onGround ? 2.4 : 0.2) * dt;
  v[0] = sn * fwd + cs * side; v[2] = cs * fwd - sn * side;

  // the ground (or the sea) under the middle of it
  const hit = below(w, p[0], p[1] + R, p[2], R + 2.5 + Math.max(0, -v[1]) * dt * 2), wy = w.waterAt(p[0], p[2]);
  let g = hit ? hit.y : -1e9, nx = hit ? hit.nx || 0 : 0, ny = hit ? hit.ny : 1, nz = hit ? hit.nz || 0 : 0;
  const water = wy > -1e3 && wy - 0.28 > g;
  if (water) { g = wy - 0.28 + Math.sin(o.t * 2.3 + p[0] * 0.3) * 0.07; nx = nz = 0; ny = 1; }
  // a slope rolls it (and rather more than a slope should, which is the fun of it)
  if (onGround && ny > 0.3) { v[0] += GRAV * 1.5 * ny * nx * dt; v[2] += GRAV * 1.5 * ny * nz * dt; }
  const flat = Math.hypot(v[0], v[2]); if (flat > MAX) { v[0] *= MAX / flat; v[2] *= MAX / flat; }
  if (tap && onGround) { v[1] = HOP + Math.min(3, flat * 0.1); o.air = 1e-3; o.peak = p[1]; s.emit('carHop', { speed: flat, wet: false }); }

  p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
  // walls: it comes back off them
  const u0 = v[0], w0 = v[2], lost = walls(s, o.yaw, [0], R * 0.82, [R], 0.6);
  if (lost > 2) {
    v[0] -= (u0 - v[0]) * 0.75; v[2] -= (w0 - v[2]) * 0.75; if (lost > 5) { s.emit('boing', { p: v3(p[0], p[1] + R, p[2]), speed: Math.min(14, lost) }); s.squashV -= 1; }
    o.yaw = wrapPi(Math.atan2(v[0], v[2]));
  }

  // up and down
  v[1] -= GRAV * (s.grav || 1) * dt; const ny2 = p[1] + v[1] * dt;
  const rise = g - p[1];
  if (ny2 <= g && rise < 0.9 + flat * dt * 2) {
    const fall = -v[1]; p[1] = g;
    // the ground climbing under you is not a landing
    const climb = onGround ? clamp(-(v[0] * nx + v[2] * nz) / Math.max(0.3, ny), -12, 12) : 0;
    if (!onGround && fall > 5.5) { v[1] = fall * (water ? 0.3 : 0.55); o.air = 1e-3; o.peak = p[1]; s.squashV -= Math.min(5, fall * 0.3); s.emit('boing', { p: v3(...p), speed: fall }); if (fall > 18) note(s, 'BOING', 'up'); }
    else { v[1] = climb; o.air = 0; }
  } else if (onGround && g > -1e8 && p[1] - g < 0.45 && v[1] <= 0.5) { p[1] = g; v[1] = 0; }
  else { o.air = Math.max(o.air, 1e-4) + dt; p[1] = ny2; o.peak = Math.max(o.peak, p[1]); }
  o.wet = water && o.air <= 0;
  if (o.wet && !A.wasWet && flat > 6) s.emit('dive', { speed: 6, p: v3(p[0], wy, p[2]), v: v3(v[0], 0, v[2]), horse: true });
  A.wasWet = o.wet;

  o.sp = v[0] * sn + v[2] * cs; o.alt = o.air > 0 ? Math.max(0, p[1] - (g > -1e8 ? g : p[1])) : 0;
  orient(s, o.yaw, 0, 0);
  A.spin = ((A.spin || 0) + o.sp / R * dt) % TAU;
  done(s, o);
  if (o.air <= 0 && !o.wet && (s.safeT += dt) > 0.7 && flat < 8 && !w.boxHit(p[0], p[1] + 0.5, p[2], 2)) s.keep(p, set(_f, sn, 0, cs), true);
}

// ------------------------------------------------------------------ what it looks like
/** The seams and dots that let you see it rolling. Centred on the middle. Slot 1 and 2 = the two colours. */
function seams() {
  const s = new Shape({ gloss: 1 }), n = 28;
  const ring = (f, slot, t) => s.with({ slot, c: 0xffffff }, () => { for (let i = 0; i < n; i++) s.rod(f(i / n * TAU), f((i + 1) / n * TAU), t); });
  ring((a) => [Math.cos(a) * R, Math.sin(a) * R, 0], 1, 0.035);
  ring((a) => [Math.cos(a) * R, 0, Math.sin(a) * R], 2, 0.035);
  ring((a) => [Math.cos(a) * R * 0.707, Math.sin(a) * R * 0.707, R * 0.707], 1, 0.025);
  ring((a) => [Math.cos(a) * R * 0.707, Math.sin(a) * R * 0.707, -R * 0.707], 2, 0.025);
  s.with({ slot: 1, c: 0xffffff }, () => { for (const x of [-1, 1]) s.at(x * R, 0, 0, () => s.ball(0.09, 0.2, 0.2, 10, 6)); });
  return s;
}

function extras(group, count) {
  const glass = Array.from({ length: count }, () => bubble(R, 1)); group.add(...glass); let n = 0;
  return {
    begin() { n = 0; },
    draw(h) { const q = glass[n++]; if (!q) return; q.visible = true; pin(q, h, 0, R, 0); },
    end() { for (let i = n; i < glass.length; i++) glass[i].visible = false; },
  };
}

defineRide({
  kind: 'bubble', name: 'Rolling bubble', button: 'Roll in a giant bubble',
  icon: icon('<circle cx="12" cy="12" r="9"/><path d="M12 3c-4 4-4 14 0 18M3.500 14c5 2.500 12 2.500 17 0"/><circle cx="16" cy="8" r="1"/>'),
  near: ['Get in the bubble', 'Press H to get in. Arrows roll it, Space hops, F gets out', 'RB to get in. Stick rolls it, A hops, LB gets out', 'Tap the bubble button to get in'],
  tip: 'Point your thumb to run, tap to hop. It floats, it bounces and it does not like to stop',
  arrive: 'Get in and find a hill', leave: 'Get out',
  how: 'car', floats: true,
  form: { a: -0.6, b: 0.6, r: 1.25, top: 2.5, reach: 3.2, out: [[2, 0], [-2, 0], [0, -2.2], [0, 2.2]] },
  step,
  view: rig('bubble', [
    { shape: seams, at: [[0, R, 0]], move(M, h) { M.pitch = h.anim?.spin || 0; } },
  ], { far: 500, size: 3, shadow: [1.1, 1.1], wet: true, extras }),
  camera: { dist: 6.8, portraitDist: 9, height: 1.6, pitch: 0.2, follow: 'velocity' },
  pose: { type: 'stand', seat: 0.14, z: -0.05, hands: [0.1, -0.12, 0.46] },
  spots: [
    { id: 'soap-opera', name: 'Soap Opera', at: [48, 0, 36, 0], c1: 0xff4f8b, c2: 0x35d0c0 },
    { id: 'gobstopper', name: 'Gobstopper', at: [2520, 1, 2000, 0], c1: 0xffc23f, c2: 0x9b6bff },
    { id: 'high-roller', name: 'High Roller', at: [160, 148.5, 3032, 180], c1: 0x4f9bff, c2: 0xfff0e0 },
    { id: 'tumbleweed', name: 'Tumbleweed', at: [3370, 1, -2590, 90], c1: 0xff7a3f, c2: 0x8ee04a },
    { id: 'wobbler', name: 'The Wobbler', at: [-2200, 3.1, -1560, 0], c1: 0x8ee04a, c2: 0xff4f8b },
  ],
});
