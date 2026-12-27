// A human cannon. Climb in, turn it with your thumb, push up or down to send yourself further or nearer, and tap to be
// fired on your board, as far as the islands. Pull the chute on the way down, or do not and find out.
//
// `p` is the ground under the axle. The rider is shut inside the barrel (and hidden) until it goes off.
import { defineRide } from '../registry.js';
import { Shape, CHROME, RUBBER, DARK, LAMP } from '../../life/shape.js';
import { v3, set, clamp, wrapPi } from '../../core/math.js';
import { leave } from '../../core/ride.js';
import { zoneAt } from '../../core/zones.js';
import { rig, puffs, icon, orient, done, tapped, anim, note } from './common.js';

export const ELEV = Math.PI / 4, RANGE = [40, 2600], FIRST = 300;
const MUZ = 1.8, MUZY = 3.55, G = 13, TAU = Math.PI * 2;

export function step(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.range === undefined) Object.assign(o, { range: FIRST, told: '', toldT: -9, check: 0 });
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), tap = tapped(o, inp);
  if (Math.abs(x) > 0.15) o.yaw = wrapPi(o.yaw - x * 1.15 * dt);
  if (Math.abs(y) > 0.3) o.range = clamp(o.range * Math.exp(y * 1.5 * dt), RANGE[0], RANGE[1]);      // up: more powder
  set(v, 0, 0, 0); orient(s, o.yaw, 0, 0); o.sp = 0; o.air = 0;
  // say where it is pointed, when that changes
  if ((o.check -= dt) <= 0) {
    o.check = 0.3; const T = target(s), name = zoneAt(T[0], T[1], 0)?.name || 'open water';
    A.range = o.range;
    if (name !== o.told && o.t - o.toldT > 1.4) { o.told = name; o.toldT = o.t; note(s, `Aimed at ${name}, about ${Math.round(o.range / 10) * 10} m`, 'map'); }
  }
  done(s, o);
  if (tap && o.t > 0.7) fire(s);
}

/** Where it is pointed: [x, z] that far along its heading. */
export function target(s) { const o = s.foot, d = o.range + MUZ; return [s.p[0] + Math.sin(o.yaw) * d, s.p[2] + Math.cos(o.yaw) * d]; }

/** Bang. The rider leaves the muzzle on their board, with a chute to remember, and flies to where it was pointed. */
export function fire(s) {
  const { p } = s, o = s.foot, h = o.horse, A = anim(h), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), D = o.range, T = target(s);
  const mx = p[0] + sn * MUZ, my = p[1] + MUZY, mz = p[2] + cs * MUZ, vh = clamp(D / 11, 22, 190), vy = clamp(G * (D / vh) / 2 + 5, 18, 96);
  const name = zoneAt(T[0], T[1], 0)?.name || 'open water';
  A.boom = (A.boom || 0) + 1; A.at = [mx, my, mz]; A.dir = [sn * Math.cos(ELEV), Math.sin(ELEV), cs * Math.cos(ELEV)];
  leave(s); s.foot = null;
  s._snap(() => { set(s.p, mx, my, mz); set(s.f, sn, 0, cs); });
  s.fling(sn * vh, vy, cs * vh);
  s.shot = { x: T[0], z: T[1], r: clamp(D * 0.035, 2.5, 45), vh, t: 0, name };
  s.emit('cannon', { p: v3(mx, my, mz), name });
}

// ------------------------------------------------------------------ what it looks like
const BLUE = 0x2a3a78, GOLD = 0xf2c33a, RED = 0xd9404a, CREAM = 0xf6ecd6;
function barrel() {
  const s = new Shape({ gloss: 0.8 });
  // along +Z from the breech (z = 0); the rig tips it up to 45 degrees
  s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => {
    s.with({ c: BLUE }, () => { s.cyl(-0.3, 0.9, 0.8, 0.78, 16); s.cyl(0.9, 3.3, 0.74, 0.62, 16, { caps: false }); });
    s.with({ c: GOLD, gloss: 1 }, () => { for (const [y, r] of [[-0.3, 0.86], [0.85, 0.84], [2.1, 0.72], [3.25, 0.72]]) s.cyl(y, y + 0.16, r, r, 16); });
    s.with({ c: 0x17121c, gloss: 0 }, () => s.cyl(3.36, 3.43, 0.55, 0.55, 16));
    s.with({ c: BLUE }, () => s.cyl(3.16, 3.45, 0.63, 0.66, 16, { caps: false }));
    s.with({ c: GOLD }, () => s.cyl(-0.62, -0.3, 0.2, 0.34, 10));
  });
  // painted stars down the sides
  s.with({ c: CREAM }, () => { for (const [z, side] of [[0.45, 1], [0.45, -1], [1.5, 1], [1.5, -1], [2.65, 1], [2.65, -1]]) { const r = 0.78 - z * 0.04; for (let i = 0; i < 5; i++) { const a = i * TAU / 5, b = a + TAU / 10, c = a - TAU / 10; s.leaf([[side * r, 0, z], [side * r, Math.cos(c) * 0.09, z + Math.sin(c) * 0.09], [side * r, Math.cos(a) * 0.22, z + Math.sin(a) * 0.22], [side * r, Math.cos(b) * 0.09, z + Math.sin(b) * 0.09]]); } } });
  s.with({ c: 0xffb040, lamp: LAMP.ALWAYS }, () => s.at(0, 0.95, -0.1, () => s.ball(0.11, 0.11, 0.11, 8, 6)));
  s.with({ c: DARK.c }, () => s.rod([0, 0.75, -0.05], [0, 0.95, -0.1], 0.03));
  return s;
}
function carriage() {
  const s = new Shape({ gloss: 0.5 });
  s.with({ c: 0x8a5a36 }, () => { for (const x of [-0.75, 0.75]) s.body([[-1.4, 0.1, 0.25, 0.55], [-0.2, 0.13, 0.55, 1.5], [0.55, 0.12, 0.7, 1.45], [1.1, 0.09, 0.55, 0.9]].map(([z, w, y0, y1]) => [z, w, y0, y1]), { r: 0.05 }); });
  s.with({ c: RED }, () => { s.rod([-1.05, 0.95, 0.15], [1.05, 0.95, 0.15], 0.1); });
  s.with({ c: 0x6a4024 }, () => { s.rod([-0.6, 0.35, -1.35], [0.6, 0.35, -1.35], 0.12); });
  return s;
}
function wheel() {
  const s = new Shape({ gloss: 0.4 });
  s.at(0, 0, 0, { roll: Math.PI / 2 }, () => {
    s.with({ c: RED }, () => s.cyl(-0.14, 0.14, 0.95, 0.95, 20, { caps: false }));
    s.with(RUBBER, () => s.cyl(-0.1, 0.1, 1.03, 1.03, 20, { caps: false }));
    s.with({ c: GOLD, gloss: 1 }, () => s.cyl(-0.2, 0.2, 0.22, 0.22, 12));
  });
  s.with({ c: CREAM }, () => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8; s.rod([0, 0, 0], [0, Math.cos(a) * 0.93, Math.sin(a) * 0.93], 0.06); } });
  s.with({ c: RED }, () => s.at(0, 0, 0, { roll: Math.PI / 2 }, () => { for (let i = 0; i < 20; i++) { const a = i * TAU / 20, b = (i + 1) * TAU / 20; s.rod([Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [Math.cos(b) * 0.95, 0, Math.sin(b) * 0.95], 0.08); } }));
  return s;
}

function extras(group) {
  const smoke = puffs(group, 'pack-cannon-smoke', 90, 0.02); let seen = new Map();
  return {
    begin() {},
    draw(h) {
      const A = h.anim; if (!A?.boom || seen.get(h) === A.boom) return; seen.set(h, A.boom);
      const [x, y, z] = A.at, [dx, dy, dz] = A.dir;
      for (let i = 0; i < 60; i++) {
        const u = 2 + Math.random() * 12, j = () => (Math.random() - 0.5) * 3.5;
        smoke.add(x, y, z, dx * u + j(), dy * u + j(), dz * u + j(), 0.35 + Math.random() * 0.8, 0.9 + Math.random() * 1.3, i % 5 === 0 ? 0xffc040 : i % 2 ? 0xd8d4cc : 0xa8a4a0, -0.4);
      }
    },
    end(t) { smoke.update(t); },
  };
}

defineRide({
  kind: 'cannon', name: 'Human cannon', button: 'Get shot out of a cannon', wheels: false,
  icon: icon('<circle cx="7.500" cy="17.500" r="3.500"/><path d="M5 12.500L17 4l3 4-11 8M19 3l2.500 1.500M20.500 9l2 0M16 1.500V3"/>'),
  near: ['Get in the cannon', 'Press H to climb in. Left and right aim, up and down set the distance, Space fires, F climbs out', 'RB to climb in. Stick aims and sets the distance, A fires, LB climbs out', 'Tap the cannon button to climb in'],
  tip: 'Turn with your thumb, push up or down to fire further or nearer, then tap. Pull your chute on the way down',
  arrive: 'Climb in, point it somewhere and tap', leave: 'Climb out',
  how: 'car',
  form: { a: -1.4, b: 1.6, r: 1.2, top: 2.6, reach: 3.6, out: [[2.2, 0], [-2.2, 0], [0, -2.8], [3, -1]] },
  step,
  view: rig('cannon', [
    { shape: carriage },
    { shape: barrel, at: [[0, 1.2, -0.45]], move(M) { M.pitch = -ELEV; } },
    { shape: wheel, at: [[-1.05, 1.03, 0.15], [1.05, 1.03, 0.15]] },
  ], { far: 500, size: 4, shadow: [1.3, 1.9], extras }),
  camera: { dist: 9.5, portraitDist: 12.5, height: 3.4, pitch: 0.14 },
  pose: { type: 'hide' },
  spots: [
    { id: 'big-bertram', name: 'Big Bertram', at: [68, 0, 40, -90] },
    { id: 'roof-rocket', name: 'The Roof Popper', at: [-40, 104, -480, 0] },
    { id: 'tin-thunder', name: 'Tin Thunder', at: [3520, 1, 1070, 250] },
    { id: 'toy-mortar', name: 'The Pea Shooter', at: [2520, 1, 1990, 200] },
    { id: 'cold-bang', name: 'Cold Bang', at: [160, 148.5, 3040, 180] },
  ],
});
