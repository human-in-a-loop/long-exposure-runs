// Ziplines: a trolley handle at the top of a cable strung from a skyscraper roof a very long way down. Get on and it
// takes you, feet dangling, as fast as the slope allows. Push to tuck, pull back to brake, tap to let go over whatever
// you fancy. The trolley winds itself back up afterwards. All original.
import { Shape } from '../../life/shape.js';
import { make } from '../../life/rides.js';
import { defineRide } from '../registry.js';
import { clamp, set } from '../../core/math.js';
import { leave } from '../../core/ride.js';
import { rig, icon, orient, done, tapped, throttle, anim, note, below, put, GRAV } from './common.js';

/** Metres from the rider's feet up to the cable, seconds it waits before setting off by itself, and flat out (m/s). */
export const HANG = 2.7, GO_AFTER = 3, TOP = 44, REWIND = 60;

const line = (id, name, from, to, colour) => {
  const A = [from[0], from[1] + HANG, from[2]], B = [to[0], to[1] + HANG + 0.6, to[2]], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], len = Math.hypot(...d), u = d.map((v) => v / len);
  return { id, name, from, to, colour, A, B, len, u, yaw: Math.atan2(d[0], d[2]), fall: -u[1] };
};
/** Roof to ground, each one checked clear of the buildings in between (tests/zipline.test.mjs looks again). */
export const LINES = [
  line('zip-long', 'The Long Goodbye', [76.9, 482, -89.5], [-44, 104, -458], 0xff4f8b),
  line('zip-chrome', 'The Chrome Drop', [-6.5, 384.7, -83.1], [-80, 2.1, 62], 0x25c0b7),
  line('zip-sand', 'Sandbar Express', [58, 337.1, 92.8], [-340, 1.5, 62], 0xf6c738),
  line('zip-lunch', 'The Lunch Run', [-96.5, 197.1, -83.3], [-236, 13.2, 224], 0x8a5ad8),
];
const lineOf = (h) => LINES.find((L) => L.id === h.id) || LINES[0];
const along = (L, u) => [L.A[0] + L.u[0] * u, L.A[1] + L.u[1] * u - HANG, L.A[2] + L.u[2] * u];

export function step(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse, A = anim(h), L = lineOf(h); o.t += dt; s.groundT += dt;
  if (o.run === undefined) Object.assign(o, { run: 0, u: 0, going: false, swing: 0, alt: 0, check: 0, air: 0 });
  const thr = throttle(inp), tap = tapped(o, inp);
  if (!o.going) {
    // hung up at the top: a push, a tap or a moment's patience sets off
    set(v, 0, 0, 0); o.yaw = L.yaw; orient(s, L.yaw, 0, 0); o.sp = 0; o.air = 0;
    if ((tap && o.t > 0.3) || thr > 0.3 || o.t > GO_AFTER) { o.going = true; note(s, `${L.name}. Hold on`, 'rocket'); s.emit('zip', { p: [...p] }); }
    done(s, o); return;
  }
  const left = L.len - o.u;
  o.run += (GRAV * L.fall - 0.35 - (thr > 0.3 ? 0.0036 : 0.0058) * o.run * o.run) * dt;
  if (thr < 0) o.run += thr * 18 * dt;
  // the brake block at the bottom eases you in whatever you are doing
  o.run = clamp(o.run, thr < 0 ? 0 : 3, Math.min(TOP, Math.sqrt(2 * 13 * Math.max(0, left)) + 3));
  o.u = Math.min(L.len, o.u + o.run * dt); o.air += dt; o.sp = o.run; A.u = o.u;
  const q = along(L, o.u); set(p, q[0], q[1], q[2]); set(v, L.u[0] * o.run, L.u[1] * o.run, L.u[2] * o.run);
  o.swing += (clamp(inp.mx || 0, -1, 1) * 0.3 + Math.sin(o.t * 2.7) * 0.035 - o.swing) * Math.min(1, dt * 4);
  o.yaw = L.yaw; orient(s, L.yaw, 0, o.swing);
  if ((o.check -= dt) <= 0) { o.check = 0.1; const r = below(s.w, p[0], p[1] + 0.5, p[2], 700); o.alt = r ? p[1] - r.y : p[1]; }
  done(s, o);
  if (L.len - o.u < 0.4) letGo(s, 4, 1.5);
  else if (tap && o.t > 0.6) letGo(s, o.run, 4);
}

/** Off the trolley and into the air on the board, going the same way. */
function letGo(s, speed, up) {
  const L = lineOf(s.foot.horse), at = [...s.p];
  leave(s); s.foot = null;
  s._snap(() => { set(s.p, at[0], at[1], at[2]); set(s.f, Math.sin(L.yaw), 0, Math.cos(L.yaw)); });
  s.fling(Math.sin(L.yaw) * speed * Math.hypot(L.u[0], L.u[2]), L.u[1] * speed * 0.5 + up, Math.cos(L.yaw) * speed * Math.hypot(L.u[0], L.u[2]));
}

/** With nobody on it, the trolley winds back up to the top. */
export function idle(h, dt, home) {
  const A = anim(h), L = lineOf(h);
  if (!(A.u > 0) && h.p[0] === home.p[0] && h.p[1] === home.p[1] && h.p[2] === home.p[2]) return;
  A.u = Math.max(0, (A.u || 0) - REWIND * dt); h.sky = 0; h.yaw = home.yaw; h.f = [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; h.up = [0, 1, 0];
  h.p = A.u > 0 ? along(L, A.u) : [...home.p];
}

// ------------------------------------------------------------------ what it looks like
function trolley() {
  const s = new Shape({ gloss: 0.9, slot: 1, c: 0xffffff });
  s.box(-0.13, HANG - 0.16, -0.26, 0.13, HANG + 0.1, 0.26);
  s.with({ slot: 0, c: 0x2a2730 }, () => {
    for (const z of [-0.17, 0.17]) s.at(0, HANG + 0.13, z, { roll: Math.PI / 2 }, () => s.cyl(-0.07, 0.07, 0.12, 0.12, 10));
    s.rod([0, HANG - 0.16, 0], [0, 2.12, 0.1], 0.035);
  });
  s.with({ slot: 0, c: 0xd8dde2 }, () => s.rod([-0.44, 2.1, 0.1], [0.44, 2.1, 0.1], 0.045));
  s.with({ slot: 1 }, () => { for (const x of [-0.36, 0.36]) s.rod([x - 0.1, 2.1, 0.1], [x + 0.1, 2.1, 0.1], 0.065); });
  return s;
}
/** The cables, the posts at both ends and a string of little flags at the top of each: one mesh, built once. */
function rigging() {
  const s = new Shape({ gloss: 0.5 });
  for (const L of LINES) {
    s.with({ c: 0x2b2e38 }, () => s.rod(L.A, L.B, 0.048));
    for (const [end, back, floor] of [[L.A, -0.4, L.from[1]], [L.B, 0.4, L.to[1]]]) {
      // off to one side, so that it is not in the way of the view down the cable
      const x = end[0] + Math.sin(L.yaw) * back + Math.cos(L.yaw) * 2.2, z = end[2] + Math.cos(L.yaw) * back - Math.sin(L.yaw) * 2.2;
      s.with({ c: 0x8a8f9c }, () => { s.rod([x, floor - 0.2, z], [x, end[1] + 0.35, z], 0.17); s.rod([x, end[1], z], end, 0.07); });
      s.with({ c: L.colour }, () => s.at(x, end[1] + 0.65, z, () => s.ball(0.34, 0.34, 0.34, 10, 7)));
    }
    for (let i = 1; i <= 9; i++) {
      const q = along(L, i * 4), x = q[0], y = q[1] + HANG, z = q[2], sn = Math.sin(L.yaw) * 0.45, cs = Math.cos(L.yaw) * 0.45;
      s.with({ c: i % 2 ? L.colour : 0xf6f1e6 }, () => s.leaf([[x - sn, y - 0.06, z - cs], [x + sn, y - 0.06, z + cs], [x, y - 0.75, z]]));
    }
  }
  return s;
}
function extras(group) {
  const B = make(rigging(), 'pack-zip-rigging', 1, 45); group.add(B.mesh); put(B, 0, 0, 0, 0, 1, undefined, 0xffffff); B.flush(1);
  return {};
}

export default defineRide({
  kind: 'zip', name: 'Zipline', button: 'Grab the zipline',
  icon: icon('<path d="M2 4l20 8M12 8v5M7 13h10M12 13v3"/><circle cx="12" cy="19" r="2.500"/>'),
  near: ['Grab the zipline', 'Press H to hang on. Up tucks, down brakes, Space lets go', 'RB to hang on. Stick up tucks, down brakes, A lets go', 'Tap the zipline button to hang on'],
  tip: 'Push up to go faster, pull back to brake, tap to let go (the parachute still works)',
  arrive: 'Hang on tight', leave: 'Let go',
  how: 'car', flies: true,
  form: { a: -0.4, b: 0.4, r: 0.5, top: 2.4, reach: 3.5, out: [[1.6, 0], [-1.6, 0], [0, -2], [0, 1.6]] },
  step, idle, bump: () => {},
  view: rig('zip', [{ shape: trolley, crease: 45 }], { extras, far: 900 }),
  camera: { dist: 9.5, portraitDist: 12.5, height: 2.2, pitch: 0.34, tip: 0.006 },
  pose: { type: 'stand', seat: 0, z: 0, lean: 0.02, hands: [0.04, 0.5, 0.1] },
  spots: LINES.map((L) => ({ id: L.id, name: L.name, at: [...L.from, L.yaw * 180 / Math.PI], c1: L.colour, c2: 0xd8dde2 })),
});
