// The Gale Force: a rollercoaster from the hill above the city, over the crest, straight down to skim the sea, round
// the bay and home again. Sit in and it goes; get off at the station, or anywhere at all if you have the nerve.
// All original.
import { Shape } from '../../life/shape.js';
import { make } from '../../life/rides.js';
import { defineRide } from '../registry.js';
import { clamp, set } from '../../core/math.js';
import { rig, icon, done, tapped, throttle, anim, note, below, put, GRAV } from './common.js';

/** The line the track follows, as [x, y, z]; the first two are the ends of the station. */
export const PATH = [
  [-88, 105.1, -500], [-66, 105.1, -500], [-40, 110, -506], [-10, 122, -519], [25, 142, -537], [55, 160, -562],
  [74, 172, -594], [86, 171, -622], [93, 156, -650], [96, 112, -676], [96, 58, -695], [95, 18, -718], [93, 0, -750],
  [88, -1, -792], [82, 5, -834], [66, 20, -882], [38, 46, -908], [4, 40, -914], [-30, 12, -902], [-66, -0.5, -876],
  [-92, 9, -836], [-98, 27, -794], [-98, 56, -748], [-104, 83, -700], [-118, 104, -648], [-132, 126, -590],
  [-134, 130, -550], [-130, 128, -526], [-119, 123, -508], [-104, 112, -501],
];
export const STATION = 22, LIFT = 13, TOP = 52, REST = 6;

// a smooth closed curve through the points, cut into even steps
const curve = (i, t) => {
  const n = PATH.length, [a, b, c, d] = [PATH[(i + n - 1) % n], PATH[i % n], PATH[(i + 1) % n], PATH[(i + 2) % n]], t2 = t * t, t3 = t2 * t;
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - 3 * c[k] + d[k] - a[k]) * t3));
};
const fine = [];
for (let i = 0; i < PATH.length; i++) for (let j = 0; j < 40; j++) fine.push(i === 0 ? PATH[0].map((v, k) => v + (PATH[1][k] - v) * j / 40) : curve(i, j / 40));
const far = [0];
for (let i = 1; i <= fine.length; i++) far.push(far[i - 1] + Math.hypot(...fine[i % fine.length].map((v, k) => v - fine[i - 1][k])));
export const LENGTH = far[fine.length];
const STEP = 2, N = Math.ceil(LENGTH / STEP), ds = LENGTH / N;
const points = Array.from({ length: N }, (_, i) => { const u = i * ds; let j = 0; while (far[j + 1] < u) j++; const f = (u - far[j]) / (far[j + 1] - far[j] || 1); return fine[j].map((v, k) => v + (fine[(j + 1) % fine.length][k] - v) * f); });
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const tangents = points.map((_, i) => unit([0, 1, 2].map((k) => points[(i + 1) % N][k] - points[(i + N - 1) % N][k])));
/** How fast it goes where, on a lap of its own. */
const speeds = (() => { let v = 4; return tangents.map((t, i) => { const lift = t[1] > 0.02 && v < LIFT; v += (-GRAV * t[1] - 0.0022 * v * v - 0.25) * ds / Math.max(v, 3); v = clamp(lift ? LIFT : v, i * ds < STATION ? 6 : 8, TOP); return v; }); })();
/** How far the track is tipped into each bend: left side up, in radians. */
const banks = (() => {
  const raw = tangents.map((t, i) => {
    const bend = [0, 1, 2].map((k) => (tangents[(i + 2) % N][k] - tangents[(i + N - 2) % N][k]) / (4 * ds)), left = unit([t[2], 0, -t[0]]);
    return -clamp(Math.atan(speeds[i] ** 2 * (bend[0] * left[0] + bend[2] * left[2]) / GRAV), -0.85, 0.85);
  });
  return raw.map((_, i) => { let sum = 0; for (let k = -5; k <= 5; k++) sum += raw[(i + k + N) % N]; return sum / 11; });
})();

/** The track u metres round from the start: { p, t, left, up, roll }. */
export function at(u) {
  const x = ((u % LENGTH) + LENGTH) % LENGTH / ds, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x);
  const mix = (A) => [0, 1, 2].map((k) => A[i][k] + (A[j][k] - A[i][k]) * f), p = mix(points), t = unit(mix(tangents)), roll = banks[i] + (banks[j] - banks[i]) * f;
  const flat = unit([t[2], 0, -t[0]]), over = [t[1] * flat[2] - t[2] * flat[1], t[2] * flat[0] - t[0] * flat[2], t[0] * flat[1] - t[1] * flat[0]], c = Math.cos(roll), s = Math.sin(roll);
  return { p, t, roll, left: flat.map((v, k) => v * c + over[k] * s), up: over.map((v, k) => v * c - flat[k] * s) };
}
const HOME = STATION / 2;

export function step(s, dt, inp) {
  const { p, v } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.run === undefined) Object.assign(o, { u: HOME, run: 0, going: false, rest: 2.5, laps: 0, gone: 0, check: 0 });
  const thr = throttle(inp), tap = tapped(o, inp);
  if (!o.going) {
    o.rest -= dt; o.run = 0;
    if ((tap && o.t > 0.3) || thr > 0.3 || o.rest <= 0) { o.going = true; o.gone = 0; note(s, 'The Gale Force. Arms up', 'rocket'); s.emit('zip', { p: [...p] }); }
  } else {
    const t = at(o.u).t, climbing = t[1] > 0.02;
    o.run += (-GRAV * t[1] - 0.0022 * o.run * o.run - 0.25) * dt;
    if (climbing && o.run < LIFT) o.run = Math.min(LIFT, o.run + 16 * dt);
    if (thr < 0) o.run += thr * 9 * dt;
    // into the station: ease down and stop where it started
    const left = LENGTH - o.gone;
    o.run = clamp(o.run, climbing ? Math.min(o.run, LIFT) : 3, TOP);
    if (left < 60) o.run = Math.min(o.run, Math.sqrt(2 * 3.5 * Math.max(0, left)) + 1.2);
    const d = o.run * dt; o.u += d; o.gone += d;
    if (o.gone >= LENGTH - 0.05) { o.u = HOME; o.gone = 0; o.run = 0; o.going = false; o.rest = REST; o.laps++; note(s, 'Again? Sit tight, or get off', 'check'); }
    if (!o.whee && t[1] < -0.75) { o.whee = true; s.emit('zip', { p: [...p] }); } else if (o.whee && t[1] > 0) o.whee = false;
  }
  const q = at(o.u);
  set(p, q.p[0] + q.up[0] * 0.3, q.p[1] + q.up[1] * 0.3, q.p[2] + q.up[2] * 0.3); set(v, q.t[0] * o.run, q.t[1] * o.run, q.t[2] * o.run);
  o.yaw = Math.atan2(q.t[0], q.t[2]); set(s.f, q.t[0], q.t[1], q.t[2]); set(s.up, q.up[0], q.up[1], q.up[2]);
  o.sp = o.run; o.air = o.going ? o.air + dt : 0; A.u = o.u;
  // how far down it is to the hill or the sea, for getting out in a hurry
  if ((o.check -= dt) <= 0) { o.check = 0.1; const r = below(s.w, p[0], p[1] + 0.5, p[2], 400), wy = s.w.waterAt(p[0], p[2]); o.alt = p[1] - Math.max(r ? r.y : -1e3, wy > -1e3 ? wy : -1e3); }
  done(s, o);
}

/** Left empty, the car rolls quietly round to the station again. */
export function idle(h, dt, home) {
  const A = anim(h);
  if (A.u === undefined || Math.abs(A.u - HOME) < 0.5) { if (A.u !== undefined) { A.u = undefined; h.p = [...home.p]; h.yaw = home.yaw; h.sky = 0; h.f = [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; h.up = [0, 1, 0]; } return; }
  A.u += 30 * dt; if (A.u >= LENGTH) A.u -= LENGTH;
  if (A.u > HOME - 30 * dt && A.u < HOME + 30 * dt) A.u = HOME;
  const q = at(A.u);
  h.p = [q.p[0] + q.up[0] * 0.3, q.p[1] + q.up[1] * 0.3, q.p[2] + q.up[2] * 0.3]; h.yaw = Math.atan2(q.t[0], q.t[2]); h.f = [...q.t]; h.up = [...q.up]; h.sky = 0;
}

// ------------------------------------------------------------------ what it looks like
function car() {
  const s = new Shape({ gloss: 1, slot: 1, c: 0xffffff });
  s.body([[-1.5, 0.5, 0.0, 0.72], [-0.9, 0.72, 0.0, 0.62], [0.5, 0.74, 0.0, 0.6], [1.2, 0.62, 0.02, 0.86], [1.75, 0.2, 0.2, 0.55]], { r: 0.18 });
  s.with({ slot: 2 }, () => { for (const x of [-0.75, 0.75]) s.box(x - 0.03, 0.34, -1.3, x + 0.03, 0.48, 1.3); });
  s.with({ slot: 0, c: 0x2a2730, gloss: 0.3 }, () => { s.box(-0.5, 0.55, -1.35, 0.5, 1.3, -1.12); s.rod([-0.5, 0.95, 0.55], [0.5, 0.95, 0.55], 0.05); });
  s.with({ slot: 0, c: 0x16141a, gloss: 0.4 }, () => { for (const x of [-0.6, 0.6]) for (const z of [-0.95, 0.95]) s.at(x, -0.06, z, { roll: Math.PI / 2 }, () => s.cyl(-0.09, 0.09, 0.2, 0.2, 10)); });
  return s;
}
/** Rails, sleepers and legs: one mesh, built once. Posts go down to the hill, or into the sea. */
function track() {
  const s = new Shape({ gloss: 0.7 }), ends = (i, side) => { const q = at(i * ds * 2); return q.p.map((v, k) => v + q.left[k] * side * 0.62 - q.up[k] * 0.02); }, M = Math.round(N / 2);
  for (let i = 0; i < M; i++) {
    s.with({ c: 0xf2f4f8 }, () => { for (const side of [-1, 1]) s.rod(ends(i, side), ends(i + 1, side), 0.075); });
    s.with({ c: 0xd8433a }, () => { s.rod(ends(i, -1), ends(i, 1), 0.06); if (i % 6 === 0) { const q = at(i * ds * 2), [x, y, z] = q.p; s.rod([x, -8, z], [x, y - 0.3, z], y > 60 ? 0.42 : 0.26); } });
    s.with({ c: 0x8a2a2a }, () => { const a = at(i * ds * 2), b = at((i + 1) * ds * 2); s.rod(a.p.map((v, k) => v - a.up[k] * 0.32), b.p.map((v, k) => v - b.up[k] * 0.32), 0.14); });
  }
  // the station: a striped roof on four posts
  const [ax, ay, az] = PATH[0], bx = PATH[1][0];
  s.with({ c: 0x25c0b7 }, () => { for (const x of [ax + 2, bx - 2]) for (const z of [az - 2.4, az + 2.4]) s.rod([x, ay - 3, z], [x, ay + 4.2, z], 0.16); });
  for (let i = 0; i < 9; i++) s.with({ c: i % 2 ? 0xfff1d8 : 0xff4f8b }, () => s.box(ax + 1 + i * 2.2, ay + 4.2, az - 3, ax + 3.2 + i * 2.2, ay + 4.45, az + 3));
  return s;
}
function extras(group) {
  const B = make(track(), 'pack-coaster-track', 1, 45); group.add(B.mesh); put(B, 0, 0, 0, 0, 1, undefined, 0xffffff); B.flush(1);
  return {};
}

export default defineRide({
  kind: 'coaster', name: 'The Gale Force', button: 'Ride the coaster',
  icon: icon('<path d="M3 20V9c0-3 2-5 4-5s3 2 4 6 3 8 5 8 4-3 5-8M7 20v-9M16 20v-3"/>'),
  near: ['Ride the coaster', 'Press H to climb in. Down brakes a little, F gets off', 'RB to climb in. Stick down brakes a little, LB gets off', 'Tap the coaster button to climb in'],
  tip: 'Sit back. Get off at the station, or jump out anywhere if you dare (the parachute still works)',
  arrive: 'Keep your arms in', leave: 'Get off',
  how: 'car', flies: true,
  form: { a: -1.4, b: 1.6, r: 0.9, top: 1.6, reach: 3.5, out: [[1.9, 0], [-1.9, 0], [0, -3], [0, 3]] },
  step, idle, bump: () => {},
  view: rig('coaster', [{ shape: car, crease: 50 }], { extras, far: 1600 }),
  camera: { dist: 11, portraitDist: 14, height: 1.8, pitch: 0.26, tip: 0.008, side: 0.6 },
  pose: { type: 'drive', seat: 0.72, z: -0.55, lean: -0.12, feet: 0.35, footz: 0.5, splay: 0.2, hands: [0.1, 0.45, 0.25] },
  spots: [{ id: 'coaster-city', name: 'The Gale Force', at: [(PATH[0][0] + PATH[1][0]) / 2, PATH[0][1] + 0.3, PATH[0][2], 90], c1: 0xffc22e, c2: 0x25c0b7 }],
});
