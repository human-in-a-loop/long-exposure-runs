// A pogo stick. It never stops hopping; the trick is the beat. Tap just as you land and the next hop is bigger, five times
// over, until you are clearing houses. Miss a few and it settles down again.
//
// `p` is the tip of the stick.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER } from '../../life/shape.js';
import { v3, set, clamp, damp, wrapPi } from '../../core/math.js';
import { rig, icon, below, walls, orient, done, tapped, keepIn, anim, note, throttle, GRAV } from './common.js';

export const HOPS = [5.2, 8, 11, 13.6, 16, 18.4], BEAT = 0.2;
const _f = [0, 0, 1];

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.level === undefined) Object.assign(o, { air: 0, peak: p[1], level: 0, rest: 0, tapped: -9, landed: -9, spring: 0 });
  const x = clamp(inp.mx || 0, -1, 1), gas = throttle(inp);
  if (tapped(o, inp)) {
    o.tapped = o.t;
    // just after the beat counts as much as just before it
    if (o.t - o.landed < BEAT && !o.paid) { o.paid = true; o.level = Math.min(HOPS.length - 1, o.level + 1); o.missed = 0; v[1] = Math.max(v[1], HOPS[o.level]); }
  }
  if (Math.abs(x) > 0.1) o.yaw = wrapPi(o.yaw - x * 2.6 * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), onGround = o.air <= 0;
  // lean the way you want to go: there is not much steering in the air, and none standing on the spring
  const top = 7 + o.level * 1.4, want = gas > 0 ? top * gas : gas * 4;
  let fwd = v[0] * sn + v[2] * cs, side = v[0] * cs - v[2] * sn;
  fwd += clamp(want - fwd, -7 * dt, 7 * dt) * (onGround ? 0 : 1); side -= side * damp(onGround ? 14 : 2, dt);
  v[0] = sn * fwd + cs * side; v[2] = cs * fwd - sn * side;

  if (onGround) {
    // on the spring, for a moment, and then away
    o.rest += dt; o.spring = Math.min(1, o.rest / 0.1); v[0] -= v[0] * damp(3, dt); v[2] -= v[2] * damp(3, dt);
    if (o.rest >= 0.12) {
      const early = o.t - o.tapped < BEAT + 0.12;
      if (early && !o.paid) { o.paid = true; o.level = Math.min(HOPS.length - 1, o.level + 1); o.missed = 0; }
      v[1] = HOPS[o.level]; o.air = 1e-3; o.peak = p[1]; o.spring = 0; s.emit('boing', { p: v3(...p), speed: v[1] });
      if (o.level === HOPS.length - 1 && !A.high) { A.high = true; note(s, 'SKY HIGH', 'up'); }
    }
  }
  p[0] += v[0] * dt; p[2] += v[2] * dt; keepIn(s);
  if (walls(s, o.yaw, [0], 0.4, [0.7, 1.5], 0.6) > 3) { v[0] *= -0.5; v[2] *= -0.5; }

  if (o.air > 0) {
    const hit = below(w, p[0], p[1] + 1.2, p[2], 3 + Math.max(0, -v[1]) * dt * 2), wy = w.waterAt(p[0], p[2]);
    let g = hit ? hit.y : -1e9; const water = wy > -1e3 && wy > g; if (water) g = wy;
    v[1] -= GRAV * (s.grav || 1) * dt; o.air += dt; const ny = p[1] + v[1] * dt;
    if (v[1] <= 0 && ny <= g && g - p[1] < 1.2) {
      const fall = -v[1]; p[1] = g; v[1] = 0; o.air = 0; o.rest = 0; o.landed = o.t; s.squashV -= Math.min(5, fall * 0.3);
      // a hop that nobody kept time to: one is let off, after that it sags
      if (!o.paid) { o.missed = (o.missed || 0) + 1; if (o.missed > 1 && o.level > 0) o.level--; if (o.level < HOPS.length - 1) A.high = false; }
      o.paid = false;
      if (water) { o.level = Math.max(0, o.level - 2); s.emit('dive', { speed: Math.min(12, fall), p: v3(p[0], wy, p[2]), v: v3(v[0], -fall, v[2]), horse: true }); }
    } else { p[1] = ny; o.peak = Math.max(o.peak, p[1]); }
  }
  A.squish = o.air <= 0 ? o.spring : 0;
  o.sp = v[0] * sn + v[2] * cs; o.alt = o.air > 0 ? Math.max(0, p[1] - (below(w, p[0], p[1], p[2], 60)?.y ?? p[1])) : 0;
  orient(s, o.yaw, clamp(-o.sp * 0.012, -0.16, 0.16), -x * 0.1);
  done(s, o);
  if (o.air <= 0 && (s.safeT += dt) > 0.05 && !(w.waterAt(p[0], p[2]) > p[1] - 0.05) && !w.boxHit(p[0], p[1] + 0.5, p[2], 1)) s.keep(p, set(_f, sn, 0, cs), true);
}

// ------------------------------------------------------------------ what it looks like
/** The part you hold and stand on. Slot 1 = paint. */
function frame() {
  const s = new Shape({ gloss: 1.2, slot: 1, c: 0xffffff });
  s.rod([0, 0.55, 0], [0, 1.85, 0], 0.075);
  s.box(-0.36, 0.56, -0.08, 0.36, 0.66, 0.08);
  s.rod([-0.34, 1.82, 0], [0.34, 1.82, 0], 0.045);
  s.with({ slot: 2 }, () => { for (const side of [-1, 1]) s.rod([side * 0.2, 1.82, 0], [side * 0.36, 1.82, 0], 0.062); });
  s.with({ ...CHROME, slot: 0 }, () => { s.at(0, 1.2, 0, () => s.cyl(-0.12, 0.12, 0.11, 0.11, 10)); });
  return s;
}
/** The spring and foot, which shorten as it lands. */
function leg() {
  const s = new Shape({ ...CHROME });
  s.rod([0, 0.1, 0], [0, 0.56, 0], 0.04);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 8, b = (i + 1) / 18 * Math.PI * 8; s.rod([Math.cos(a) * 0.1, 0.12 + i / 18 * 0.42, Math.sin(a) * 0.1], [Math.cos(b) * 0.1, 0.12 + (i + 1) / 18 * 0.42, Math.sin(b) * 0.1], 0.02); }
  s.with({ ...RUBBER }, () => s.cyl(0, 0.12, 0.09, 0.07, 10));
  return s;
}
const press = (M, h) => { M.y = -(h.anim?.squish || 0) * 0.18; };

defineRide({
  kind: 'pogo', name: 'Pogo stick', button: 'Hop on the pogo stick',
  icon: icon('<path d="M8 3h8M12 3v11M7 14h10M12 14v3M9.500 17.500l5 1.500-5 1.500h5M12 22v0"/>'),
  near: ['Hop on the pogo stick', 'Press H to hop on. Space just as you land for a bigger hop, F gets off', 'RB to hop on. A just as you land, LB gets off', 'Tap the pogo button to hop on'],
  tip: 'Tap just as you land and you go higher. Keep the beat and you will clear the houses',
  arrive: 'Boing', leave: 'Hop off',
  how: 'car', flies: false,
  form: { a: -0.3, b: 0.3, r: 0.3, top: 1.9, reach: 3.5, out: [[1.2, 0], [-1.2, 0], [0, -1.3], [0, 1.3]] },
  step,
  view: rig('pogo', [{ shape: frame, crease: 40, move: press }, { shape: leg, crease: 40 }], {}),
  camera: { dist: 7, portraitDist: 9.5, height: 2.2, pitch: 0.05 },
  pose: { type: 'stand', seat: 0.66, z: 0, lean: 0.12, hands: [0.0, -0.3, 0.2] },
  spots: [
    { id: 'pogo-city', name: 'Boing', at: [-44, 104.2, -458, 0], c1: 0xff4f8b, c2: 0x35d0c0 },
    { id: 'pogo-castle', name: 'Sir Bounce', at: [1388, 4.4, 3040, 180], c1: 0x8ee04a, c2: 0xffc23f },
  ],
});
