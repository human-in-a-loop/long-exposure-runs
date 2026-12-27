// A hot air balloon. Up is the burner, down lets air out, and neither does anything at once. It goes where the wind
// goes, and the wind turns as you climb, so choosing your height is how you steer. A tap drops a sandbag.
import { defineRide } from '../registry.js';
import { Shape, LAMP, CHROME } from '../../life/shape.js';
import { make } from '../../life/rides.js';
import { v3, clamp, clamp01, damp, wrapPi } from '../../core/math.js';
import { aim } from '../../core/foot.js';
import { rig, flame, pin, put, icon, below, walls, orient, done, tapped, keepIn, anim, note, compass, GRAV } from './common.js';

const TAU = Math.PI * 2, R = 4.15, MID = 9.4, CEIL = 900, BASKET = [0.35, 1.0];
/** The wind at a height: which way it blows (a yaw) and how hard. A quarter turn for every hundred metres. */
export function windAt(y, t) { return { a: 2 + Math.max(0, y) * 0.0165 + 0.22 * Math.sin(t * 0.05), sp: 1.6 + Math.min(7.4, Math.max(0, y) * 0.028) }; }

const _s = {};
/** What the basket would come down on: roof, street or sea. */
function floorAt(w, p) {
  const wy = w.waterAt(p[0], p[2]), hit = below(w, p[0], p[1] + 1.2, p[2], 1500), y = hit ? hit.y : -1000;
  return wy - 0.3 > y ? { y: wy - 0.3, wet: true, surf: 0 } : { y, wet: false, surf: hit ? hit.surf : 0 };
}

function drop(s, o) {
  const { p, v } = s;
  if (o.bags <= 0) { note(s, 'No sandbags left. Land to load more', 'balloon'); return; }
  o.bags--; o.sacks.push([p[0] + (o.bags - 1) * 0.9, p[1] + 0.6, p[2] + (o.bags === 1 ? -0.9 : 0.4), v[1]]);
  v[1] = Math.max(v[1], 0) + 4.6; if (o.air <= 0) o.air = 1e-3; s.squashV += 1.5; s.emit('boing', { p: v3(p[0], p[1] + 0.4, p[2]), speed: 5 });
  note(s, o.bags ? `Sandbag away! ${o.bags} to go` : 'That was the last sandbag', 'balloon');
}
/** Whatever was thrown overboard goes on falling, and lands where it lands. */
function sacks(s, o, dt) {
  for (let i = o.sacks.length - 1; i >= 0; i--) {
    const q = o.sacks[i]; q[3] -= GRAV * dt; q[1] += q[3] * dt;
    const r = below(s.w, q[0], q[1] + 1, q[2], 2), y = r ? r.y : -1000, wy = s.w.waterAt(q[0], q[2]), floor = Math.max(y, wy);
    if (q[1] <= floor) { s.emit(wy >= y ? 'plop' : 'thud', { p: v3(q[0], floor, q[2]) }); o.sacks.splice(i, 1); } else if (q[1] < -90) o.sacks.splice(i, 1);
  }
}
/** Each new layer of air is announced, once you have stayed in it a moment. */
function report(s, o, a, alt, dt) {
  const k = compass(Math.sin(a), Math.cos(a));
  if (alt < 9) return;
  if (k !== o.layer) { o.layer = k; o.same = 0; } else o.same += dt;
  if (o.same > 1.2 && o.told !== k && o.t - o.said > 5) { o.told = k; o.said = o.t; note(s, `The wind up here blows ${k}`, 'balloon'); }
}

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.bags === undefined) Object.assign(o, { bags: 3, heat: 0, sacks: [], puff: 0, layer: null, same: 0, said: -99, boing: 0 });
  const lift = clamp(inp.lift || 0, -1, 1), burn = lift > 0.12 ? lift : 0, vent = lift < -0.12 ? -lift : 0, a = aim(inp);
  o.heat += (burn - o.heat) * damp(burn > o.heat ? 3.5 : 2.4, dt); o.boing -= dt;
  if (tapped(o, inp, true)) drop(s, o);
  if (o.air <= 0) {
    const k = Math.exp(-4 * dt); v[0] *= k; v[2] *= k; v[1] = 0; p[0] += v[0] * dt; p[2] += v[2] * dt;
    const f = floorAt(w, p); o.alt = 0;
    if (p[1] > f.y + 0.5) o.air = 1e-3; else p[1] = f.y;
    if (burn > 0.2 && o.heat > 0.35) { o.air = 1e-3; v[1] = 1.4; s.emit('takeoff', { wet: f.wet, p: v3(...p) }); }
  } else {
    o.air += dt;
    const g = floorAt(w, p), alt = p[1] - g.y, W = windAt(p[1], s.time), low = clamp01(alt / 7), k = damp(0.6, dt);
    let want = burn ? 0.4 + o.heat * 7.4 : vent ? -vent * 6.5 : -0.18;
    want = Math.max(want, -(0.8 + Math.max(0, alt) * 0.4));          // never falls harder than the ground is near
    if (p[1] > CEIL) want = Math.min(want, 0);
    v[1] += (want - v[1]) * damp(1.15, dt);
    // the wind, and a little fan on the thumb
    v[0] += (Math.sin(W.a) * W.sp * low + (a.go ? a.x * a.m * 3.4 : 0) - v[0]) * k;
    v[2] += (Math.cos(W.a) * W.sp * low + (a.go ? a.z * a.m * 3.4 : 0) - v[2]) * k;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; o.wind = W.a; report(s, o, W.a, alt, dt);
  }
  keepIn(s, 8);
  // the envelope is big and soft: it bounces off towers
  if (w.sphere(p[0], p[1] + MID, p[2], R, _s)) {
    const d = Math.min(0.25, _s.depth), into = v[0] * _s.x + v[1] * _s.y + v[2] * _s.z;
    p[0] += _s.x * d; p[2] += _s.z * d; if (o.air > 0) p[1] += _s.y * d;
    if (into < 0) {
      v[0] -= _s.x * into * 1.5; v[1] -= _s.y * into * 1.5; v[2] -= _s.z * into * 1.5;
      if (into < -1.6 && o.boing <= 0) { o.boing = 0.7; s.emit('boing', { p: v3(p[0] - _s.x * R, p[1] + MID - _s.y * R, p[2] - _s.z * R), speed: -into }); }
    }
  }
  walls(s, o.yaw, [0], 1.0, BASKET);
  if (o.air > 0) {
    const f = floorAt(w, p); o.alt = Math.max(0, p[1] - f.y);
    if (p[1] <= f.y + 0.001 && v[1] <= 0.3) {
      const hard = Math.max(0, -v[1]); p[1] = f.y; v[1] = 0; o.air = 0; o.alt = 0;
      s.emit('touchdown', { speed: hard, wet: f.wet, surf: f.surf, p: v3(...p) }); s.squashV -= Math.min(3, hard * 0.5);
      if (o.bags < 3) { o.bags = 3; note(s, 'Down safe. Sandbags topped up', 'balloon'); }
    } else if (p[1] < f.y) p[1] = f.y;
  }
  sacks(s, o, dt);
  // the basket turns to face the way the thumb points, and swings a little under the balloon
  if (a.go && o.air > 0) o.yaw = wrapPi(o.yaw + wrapPi(Math.atan2(a.x, a.z) - o.yaw) * damp(0.7, dt));
  const up = o.air > 0 ? 1 : 0; o.sp = Math.hypot(v[0], v[2]); orient(s, o.yaw, 0.022 * Math.sin(o.t * 0.9) * up, 0.022 * Math.sin(o.t * 1.17 + 1) * up);
  if (burn > 0.2 && (o.puff -= dt) <= 0) { o.puff = 0.14; s.emit('flame', { p: v3(p[0], p[1] + 3.15, p[2]), size: 0.15 }); }
  A.burn = burn ? Math.max(0.45, o.heat) : o.heat * 0.4; A.bags = o.bags; A.sacks = o.sacks; A.wind = wrapPi((o.wind ?? 2) - o.yaw);
  done(s, o);
}

// ------------------------------------------------------------------ what it looks like

const WICKER = { c: 0xb07b3f, gloss: 0.12 }, WEAVE = { c: 0x8a5a2a, gloss: 0.1 }, FLOOR = { c: 0x5e3d22, gloss: 0.05 }, ROPE = { c: 0x3a2e28, gloss: 0 }, BRASS = { c: 0xe0a93c, gloss: 0.8 }, CREAM = { c: 0xf6ecd6, gloss: 0.25 };
function basket() {
  const s = new Shape(), a = 0.86, t = 0.09;
  s.with(FLOOR, () => s.box(-a, 0, -a, a, 0.14, a));
  // woven sides: bands of two browns, a little proud of one another
  for (let i = 0; i < 7; i++) s.with(i % 2 ? WEAVE : WICKER, () => {
    const y0 = 0.12 + i * 0.125, y1 = y0 + 0.125, o = i % 2 ? 0 : 0.015;
    s.box(-a - o, y0, a - t, a + o, y1, a + o); s.box(-a - o, y0, -a - o, a + o, y1, -a + t);
    s.box(a - t, y0, -a + t, a + o, y1, a - t); s.box(-a - o, y0, -a + t, -a + t, y1, a - t);
  });
  s.with({ slot: 2, gloss: 0.35 }, () => { for (const [x0, z0, x1, z1] of [[-a, a, a, a], [-a, -a, a, -a], [a, -a, a, a], [-a, -a, -a, a]]) s.rod([x0, 1.04, z0], [x1, 1.04, z1], 0.075); });
  // corner poles up to the burner frame, the frame, the burner
  s.with(CHROME, () => {
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.rod([x * 0.8, 1.02, z * 0.8], [x * 0.5, 2.55, z * 0.5], 0.026);
    for (const [x0, z0, x1, z1] of [[-1, 1, 1, 1], [-1, -1, 1, -1], [1, -1, 1, 1], [-1, -1, -1, 1]]) s.rod([x0 * 0.5, 2.55, z0 * 0.5], [x1 * 0.5, 2.55, z1 * 0.5], 0.03);
    s.rod([-0.5, 2.55, 0], [0.5, 2.55, 0], 0.025);
  });
  s.with(BRASS, () => { s.at(0, 2.46, 0, () => { s.cyl(0, 0.3, 0.17, 0.14, 10); s.cyl(0.3, 0.38, 0.19, 0.19, 10, { caps: false }); }); });
  // ropes up to the mouth of the envelope
  s.with(ROPE, () => { for (let i = 0; i < 8; i++) { const q = TAU * (i + 0.5) / 8, x = Math.cos(q), z = Math.sin(q); s.rod([clamp(x * 1.3, -0.82, 0.82), 1.06, clamp(z * 1.3, -0.82, 0.82)], [x * 1.12, 4.72, z * 1.12], 0.011); } });
  return s;
}
/** Sixteen bulging gores in two colours round a cream band that glows like a lantern after dark. Origin at the mouth. */
function envelope() {
  const s = new Shape(), n = 16, P = [[1.12, 0], [2.2, 0.85], [3.2, 1.95], [3.92, 3.25], [4.2, 4.55], [4.16, 5.0], [3.95, 6.05], [3.38, 7.2], [2.45, 8.2], [1.25, 8.85], [0.02, 9.05]];
  const at = (i, j) => { const a = TAU * i / (n * 2), k = i % 2 ? 1.035 : 1; return [Math.cos(a) * P[j][0] * k, P[j][1], Math.sin(a) * P[j][0] * k]; };
  for (let i = 0; i < n * 2; i++) for (let j = 0; j < P.length - 1; j++) {
    const g = (i >> 1) % 2, style = j === 4 ? { ...CREAM, lamp: LAMP.HEAD, c: 0xffe9b8 } : j === P.length - 2 ? { c: 0x4a3440, gloss: 0.2 } : { slot: g + 1, gloss: 0.22 };
    s.with(style, () => s.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1)));
    if (j < 4) s.with({ slot: g + 1, gloss: 0, ao: 0.55 }, () => s.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)));        // inside, seen from the basket
  }
  // the skirt round the mouth
  s.with({ slot: 2, gloss: 0.15 }, () => { for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n, p = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r]; s.leaf([p(b, 1.12, 0), p(a, 1.12, 0), p((a + b) / 2, 1.34, -0.5)]); } });
  return s;
}
function pennant() {
  const s = new Shape(); s.with(CHROME, () => s.rod([0, 0, 0], [0, 0.85, 0], 0.016)); s.with({ slot: 1, gloss: 0.2 }, () => s.leaf([[0, 0.86, 0], [0, 0.56, 0], [0, 0.7, 0.85]])); s.with(BRASS, () => s.at(0, 0.88, 0, () => s.ball(0.045, 0.045, 0.045, 6, 4))); return s;
}
function sack() {
  const s = new Shape(); s.with({ c: 0xcdb083, gloss: 0.05 }, () => { s.at(0, -0.22, 0, () => s.ball(0.17, 0.2, 0.15, 8, 5)); s.cyl(-0.06, 0.08, 0.07, 0.04, 8); });
  s.with(ROPE, () => s.rod([0, 0.06, 0], [-0.0, 0.42, 0], 0.012)); return s;
}

function extras(group) {
  const fire = flame(0.45, 2.2, 0xffa53a), core = flame(0.2, 1.05, 0x86d4ff), B = make(sack(), 'pack-balloon-drop', 8, 40); group.add(fire, core, B.mesh); let n = 0;
  return {
    begin() { fire.visible = core.visible = false; n = 0; },
    draw(h, t) {
      if (!h.on) return; const b = h.anim?.burn || 0;
      if (b > 0.06) {
        const f = b * (0.9 + 0.12 * Math.sin(t * 37) + 0.08 * Math.sin(t * 23));
        pin(fire, h, 0, 2.86, 0); fire.scale.set(f, f * 1.15, f); fire.visible = true; pin(core, h, 0, 2.86, 0); core.scale.setScalar(f); core.visible = true;
      }
      for (const q of h.anim?.sacks || []) put(B, n++, q[0], q[1], q[2], 1.2);
    },
    end() { B.flush(Math.min(n, B.max)); },
  };
}

defineRide({
  kind: 'balloon', name: 'Hot air balloon', button: 'Fly a balloon',
  icon: icon('<path d="M12 2.5c-4 0-6.8 2.8-6.8 6.4 0 3.9 4.1 6.2 5.2 8.3h3.2c1.100-2.100 5.200-4.400 5.200-8.300 0-3.600-2.800-6.400-6.800-6.400z"/><path d="M10 19.5h4v2.5h-4z"/><path d="M12 2.8c-2 3.800-2 10.500 0 14.200"/>'),
  near: ['Climb into the balloon', 'Press H to climb in. Space fires the burner, Shift lets air out, tap Space twice to drop a sandbag, F climbs out', 'RB to climb in. A or RT burns, B or LT lets air out, LB climbs out', 'Tap the balloon button to climb in'],
  tip: 'Right thumb up fires the burner, down lets air out. Each height has its own wind. Tap to drop a sandbag',
  arrive: 'Climb in, light the burner and see where the wind takes you', leave: 'Climb out',
  flies: true, floats: true, updown: true,
  form: { a: 0, b: 0, r: 1.2, top: 3, reach: 3.4, out: [[2, 0], [-2, 0], [0, 2], [0, -2], [2.8, 0], [-2.8, 0]] },
  step,
  view: rig('balloon', [
    { shape: basket, crease: 35 },
    { shape: envelope, at: [[0, 4.72, 0]], crease: 60, move(M, h, k, t) { M.pitch = 0.016 * Math.sin(t * 0.7 + (h.c1 % 7)); M.roll = 0.016 * Math.sin(t * 0.53 + 1); } },
    { shape: pennant, at: [[0.86, 1.08, -0.86]], move(M, h, k, t) { M.yaw = (h.anim?.wind ?? 0.7) + 0.14 * Math.sin(t * 7); } },
    { shape: sack, at: [[0.97, 0.66, 0.4], [-0.97, 0.66, 0.4], [0, 0.66, -0.97]], move(M, h, k) { M.hide = h.on && (h.anim?.bags ?? 3) <= k; } },
  ], { far: 1600, size: 14, shadow: [2.6, 2.6], wet: true, extras }),
  camera: { dist: 19, portraitDist: 25, height: 5.4, pitch: 0.12, follow: 'none' },
  pose: { type: 'stand', seat: 0.16, z: -0.3, hands: [0.1, 0.3, 0.4] },
  spots: [
    { id: 'marmalade', name: 'The Marmalade', at: [-76, 104.23, -467, 120], c1: 0xf2742b, c2: 0xffd23f },
    { id: 'plum-duff', name: 'Plum Duff', at: [-296, 0, -60, 90], c1: 0x7a4fc0, c2: 0xff8fb0 },
    { id: 'sea-glass', name: 'Sea Glass', at: [-345, 0, 100, 90], c1: 0x2bb8b0, c2: 0xf6ecd6 },
    { id: 'high-noon', name: 'High Noon', at: [2260, 46.02, -1405, 270], c1: 0xe8453c, c2: 0xfff1d2 },
  ],
});
