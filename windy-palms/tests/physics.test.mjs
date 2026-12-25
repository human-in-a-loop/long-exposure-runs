import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, ride, flickAt, masher, Skater } from '../tools/bot.mjs';
import { circle, roundRect, track, frames, spline } from '../src/world/kit.js';
import { MAT } from '../src/world/materials.js';
import { Combo } from '../src/core/tricks.js';

const ground = (b, s = 200) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const at = (w, x, y, z, yaw = 0, v = 0, o) => { const s = new Skater(w, o); s.reset([x, y, z], yaw * Math.PI / 180, v); return s; };
const push = (t, s, i) => { i.drive = 1; };
const none = () => {};

test('pushing on the flat builds to a sensible cruising speed', () => {
  const { w } = makeWorld(ground), r = ride(at(w, 0, 0, 0), 8, push);
  assert.ok(r.sk.speed > 7.5 && r.sk.speed < 9.8, `speed ${r.sk.speed}`); assert.ok(Math.abs(r.sk.p[1]) < 1e-3);
});

test('steering right turns right and keeps speed', () => {
  const { w } = makeWorld(ground), r = ride(at(w, 0, 0, 0, 0, 7), 0.8, (t, s, i) => { i.steer = 1; });
  assert.ok(r.sk.v[0] < -3, `heading +Z, right is -X: vx ${r.sk.v[0]}`); assert.ok(r.sk.speed > 6.4);
});

test('braking stops you, and you can turn on the spot', () => {
  const { w } = makeWorld(ground), r = ride(at(w, 0, 0, 0, 0, 7), 2, (t, s, i) => { i.drive = -1; }); assert.ok(r.sk.speed < 0.2);
  const f0 = r.sk.f.slice(); ride(r.sk, 0.6, (t, s, i) => { i.drive = 0; i.steer = 1; }); assert.ok(r.sk.f[0] * f0[0] + r.sk.f[2] * f0[2] < 0.5);
});

for (const [dir, from, name] of [['U', 'D', 'Ollie'], ['UL', 'D', 'Kickflip'], ['UR', 'D', 'Heelflip'], ['UL', 'DL', '360 Flip'], ['UR', 'DR', 'Laser Flip'], ['L', 'D', 'Pop Shove-it']])
  test(`${name} on flat pops, completes and lands`, () => {
    const { w } = makeWorld(ground), r = ride(at(w, 0, 0, 0, 0, 6), 2, (t, s, i) => flickAt(t, i, 0.4, dir, 0.3, from));
    const land = r.has('land')[0]; assert.ok(land, 'landed'); assert.equal(r.has('bail').length, 0); assert.equal(land.tricks[0].name, name);
    assert.ok(r.maxY > 0.6 && r.maxY < 1.3, `height ${r.maxY}`); assert.ok(r.sk.speed > 5);
  });

test('spins land square', () => {
  for (const hold of [0.2, 0.35, 0.5, 0.8, 1.2]) for (const wind of [0, 1]) {
    const { w } = makeWorld(ground), r = ride(at(w, 0, 0, 0, 0, 6), 2.4, (t, s, i) => { flickAt(t, i, 0.5, 'U'); i.steer = (wind && t < 0.5) || (t > 0.52 && t < 0.52 + hold) ? 0.99 : 0; });
    assert.equal(r.has('bail').length, 0, `hold ${hold} wind ${wind}`); const s = Math.abs(r.has('land')[0].spin); assert.ok(Math.abs(s / 180 - Math.round(s / 180)) < 0.25, `spin ${s}`);
  }
});

test('quarter pipe: up, over the coping, back down the same ramp', () => {
  for (const [R, h] of [[2.4, 1.8], [2.4, 2.4], [3, 3.4], [2, 1.2]]) for (const v of [7.5, 9, 11, 14]) for (const yaw of [0, 18, -30]) {
    const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 10, 0, () => b.quarter({ w: 60, R, h, deck: 6 })); });
    const r = ride(at(w, 0, 0, 0, yaw, v), 6, none);
    assert.equal(r.has('bail').length, 0, `bail R${R} h${h} v${v} yaw${yaw}: ${JSON.stringify(r.has('bail')[0])}`);
    if (v * v / 26 > h + 0.6 && h / R > 0.65) assert.ok(r.maxY > h, `reaches the lip, maxY ${r.maxY}`);
    if (h / R > 0.65) assert.ok(r.sk.p[2] < 9, `comes back: z ${r.sk.p[2]} for R${R} h${h} v${v} yaw${yaw}`);
    assert.ok(r.sk.speed > v * 0.5, `keeps speed: ${r.sk.speed} of ${v}`);
  }
});

test('pumping a half pipe grows, and never throws you off', () => {
  const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 0, 0, () => b.half({ w: 80, R: 3, h: 3.2, flat: 5, deck: 5 })); });
  const r = ride(at(w, 0, 0, 0, 0, 5), 40, push); assert.equal(r.has('bail').length, 0); assert.ok(r.maxY > 4.2, `max ${r.maxY}`); assert.ok(r.maxY < 9, `max ${r.maxY}`);
  assert.ok(Math.abs(r.sk.p[2]) < 6.2);
});

test('dropping in from the deck follows the transition', () => {
  for (const v of [1.2, 2.5, 5]) for (const [R, h] of [[2.4, 2.4], [3, 3.6], [6, 9]]) {
    const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 12, 0, () => b.quarter({ w: 20, R, h, deck: 6 })); });
    const r = ride(at(w, 0, h, 12 + R + 2, 180, v), 4, none); assert.equal(r.has('bail').length, 0, `v${v} R${R}`); assert.equal(r.has('dropin').length, 1); assert.ok(r.maxV > Math.sqrt(2 * 13 * h) * 0.85, `v ${r.maxV}`); assert.ok(r.sk.p[2] < 8);
  }
});

test('carving bowls at random for a while never leaks through the floor', () => {
  const shapes = [[circle(9), { R: 3, depth: 2.8 }], [roundRect(18, 12, 2.4), { R: 2.6, depth: 2.6 }], [circle(14), { R: 4, depth: 6 }]];
  shapes.forEach(([outline, o], k) => {
    const { w } = makeWorld((b) => { b.bowl({ outline, ...o }); b.deck([[-600, -600], [600, -600], [600, 600], [-600, 600]], [outline], 0); });
    let bails = 0; for (let s = 1; s <= 4; s++) { const sk = at(w, 0, -o.depth, 0, 40 * s, 6), r = ride(sk, 45, masher(s * 7 + k)); bails += r.has('bail').length; assert.ok(r.minY > -o.depth - 0.1, `min ${r.minY}`); assert.equal(r.has('lost').length, 0); }
    assert.ok(bails < 40, `${bails} bails in 3 minutes`);
  });
});

test('fifty metre roll-in, gap and landing', () => {
  const { w, b } = makeWorld((b) => {
    ground(b, 600);
    const t = track(0, 50).line(6).arc(-52, 9).lineToY(14).arc(0, 26).line(10).arc(23, 34), lip = t.pts.at(-1); b.profile(-6, 6, t.pts);
    b.lipZ = lip[0]; b.lipY = lip[1];
    const s = track(lip[0] + 26, lip[1] + 1).line(4).arc(-24, 30).lineToY(4).arc(0, 40); b.profile(-8, 8, s.pts, { sides: true });
  });
  void b; const r = ride(at(w, 0, 50, 1, 0, 2), 14, (t, s, i) => { i.padOn = s.mode === 'ground'; i.padY = -0.9; });
  assert.equal(r.has('bail').length, 0, JSON.stringify(r.has('bail'))); assert.ok(r.maxV > 27, `top speed ${r.maxV}`); const big = r.has('land').sort((a, b2) => b2.airTime - a.airTime)[0]; assert.ok(big.airTime > 1.2, `hang ${big.airTime}`);
});

test('ollie onto a rail grinds it and comes off riding', () => {
  for (const yaw of [0, 8, -10]) for (const [pad, name] of [[null, '50-50'], [[0, 1], 'Nosegrind'], [[1, 0], 'Boardslide']]) {
    const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 8, 0, () => b.rail([[0, 0.5, 0], [0, 0.5, 9]])); });
    const r = ride(at(w, Math.tan(yaw * Math.PI / 180) * -8, 0, 0, yaw, 6.5), 4, (t, s, i) => { flickAt(t, i, 1.0, 'U'); if (pad && t > 1.05 && s.mode !== 'ground') { i.padOn = true; i.padX = pad[0]; i.padY = pad[1]; } else if (t > 1.05) i.padOn = false; });
    const g = r.has('grindOff')[0]; assert.ok(g, `locks on (yaw ${yaw} ${name})`); assert.equal(g.name, name); assert.ok(g.dist > 4, `dist ${g.dist}`); assert.equal(r.has('bail').length, 0, `yaw ${yaw} ${name} ${JSON.stringify(r.has('bail')[0])}`); assert.equal(r.sk.mode, 'ground');
  }
});

test('stairs: clear them, or roll down and slow', () => {
  const { w } = makeWorld((b) => { b.quad([-50, 0, 80], [50, 0, 80], [50, 0, 10], [-50, 0, 10]); b.at(0, 0, 10, 0, () => { b.box(-50, -1, -60, 50, 1.02, 0); b.stairs({ w: 6, n: 6, rails: [2] }); }); });
  const a = ride(at(w, 0, 1.02, -2, 0, 7), 4, (t, s, i) => flickAt(t, i, 1.55, 'UL')); assert.equal(a.has('bail').length, 0); assert.ok(a.sk.p[2] > 14 && Math.abs(a.sk.p[1]) < 0.01);
  const c = ride(at(w, 0, 1.02, 2, 0, 5), 4, none); assert.equal(c.has('bail').length, 0); assert.ok(Math.abs(c.sk.p[1]) < 0.01);
});

test('kerbs roll up, walls bounce or slam', () => {
  const mk = (h) => makeWorld((b) => { ground(b); b.box(-20, 0, 8, 20, h, 30); }).w;
  for (const v of [2, 5, 9, 13]) { const r = ride(at(mk(0.15), 0, 0, 0, 12, v), 3.2, none); assert.equal(r.has('bail').length, 0, `kerb at ${v}`); if (v > 3) assert.ok(Math.abs(r.sk.p[1] - 0.15) < 0.01 || r.sk.p[2] > 30, `on top: ${r.sk.p}`); }
  const soft = ride(at(mk(3), 0, 0, 0, 0, 4), 3, none); assert.equal(soft.has('bail').length, 0); assert.ok(soft.sk.p[2] < 8);
  assert.equal(ride(at(mk(3), 0, 0, 0, 0, 10), 2, none, { stopOnBail: true }).has('bail').length, 1);
  const glance = ride(at(mk(3), 0, 0, 0, 65, 9), 3, none); assert.equal(glance.has('bail').length, 0); assert.ok(glance.sk.speed > 4);
});

test('a full loop holds you at speed and drops you without it', () => {
  for (const [R, v] of [[4, 18.5], [6, 22.5], [5, 24]]) {
    const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 10, 0, () => b.loop({ R })); });
    const fast = ride(at(w, 0.3, 0, 0, 1, v), 4, none); assert.ok(fast.maxY > 2 * R - 0.1, `top ${fast.maxY}`); assert.equal(fast.has('bail').length, 0, JSON.stringify(fast.has('bail')[0])); assert.ok(fast.sk.p[2] > 18, `leaves forwards, z ${fast.sk.p[2]}`);
    const slow = ride(at(w, 0, 0, 0, 0, v * 0.45), 4, none); assert.ok(slow.maxY < 2 * R - 1);
  }
});

test('snake channel down a hill: hands-off riders make it to the bottom', () => {
  const { w } = makeWorld((b) => { b.quad([-300, -60, 400], [300, -60, 400], [300, -60, -300], [-300, -60, -300]); const P = spline([[0, 40, 0], [10, 34, 40], [-14, 27, 80], [16, 19, 125], [-10, 12, 165], [0, 8, 210], [0, 8, 240]], 1.5); b.channel(frames(P), { w: 6, R: 4, h: 3.4, deck: 2 }); b.box(-30, 0, 240, 30, 7.98, 300); });
  let done = 0; const log = [];
  for (let s = 0; s < 6; s++) { const r = ride(at(w, 0, 40, 2, 0, 3 + s), 30, (t, sk, i) => { i.drive = s % 2; i.steer = 0; }, { stopOnBail: true }); if (r.path.some((q) => q.p[2] > 225)) done++; else log.push(`${s}: ${r.sk.p.map((x) => x.toFixed(0))} ${r.has('bail').map((e) => e.why)}`); }
  assert.ok(done >= 5, `${done}/6 finished; ${log.join(' | ')}`);
});

test('combo adds up and banks', () => {
  const { w } = makeWorld(ground), c = new Combo(), got = []; c.onChange = (e) => got.push(e);
  const sk = at(w, 0, 0, 0, 0, 7), r = ride(sk, 2.2, (t, s, i) => { if (t < 1) flickAt(t, i, 0.4, 'UL'); else flickAt(t, i, 1.4, 'UL', 0.3, 'DL'); }); for (const e of r.ev) c.onEvent(e); c.tick(3, false);
  assert.deepEqual(got.filter((g) => g.type === 'add').map((g) => g.name), ['Kickflip', '360 Flip']); assert.ok(c.total > 500);
});

test('airs over the lip turn the way you were carving, whichever way the coping was drawn', () => {
  for (const flip of [false, true]) for (const yaw of [22, -22]) {
    const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 10, 0, () => b.quarter({ w: 80, R: 2.6, h: 2.6, deck: 6 })); });
    if (flip) { const L = w.lines[0]; L.pts.reverse(); L.inward.reverse(); w.setEdges(w.lines); }
    const sk = at(w, 0, 0, 0, yaw, 12); let along = 0, n = 0;
    ride(sk, 3, (t, s) => { if (s.mode === 'air' && s.vertAir && s.pred && Math.abs(s.f[1]) < 0.35) { along += s.f[0] * Math.sign(s.v[0]); n++; } });
    assert.ok(n > 3 && along / n > 0.5, `flip ${flip} yaw ${yaw}: nose vs travel ${(along / n).toFixed(2)} over ${n} steps`);
  }
});

test('shove-its and flips turn the right way for each stance', () => {
  for (const goofy of [false, true]) for (const [dir, key] of [['L', 'shove'], ['UL', 'flip']]) {
    const { w } = makeWorld(ground), sk = at(w, 0, 0, 0, 0, 6, { goofy }); let mid = 0;
    ride(sk, 1.2, (t, s, i) => { flickAt(t, i, 0.4, dir); const o = s.snapshot(); if (o.trick && o.trickT > 0.3 && o.trickT < 0.6) mid = o[key]; });
    // regular: chest to the right (-X). Backside shove turns the nose right (negative yaw); a kickflip lifts the toe edge (negative roll).
    assert.ok(goofy ? mid > 0.3 : mid < -0.3, `${dir} goofy ${goofy}: ${mid}`);
  }
});

test('a flip the ground cuts short is snatched down with help on, and only a slam without it', () => {
  // a low ceiling of time: pop into a steep up-slope that arrives before the board is round
  const ramp = (b) => { ground(b); b.quad([-6, 0, 4], [-6, 2.6, 9], [6, 2.6, 9], [6, 0, 4], { mat: MAT.CONCRETE }); b.quad([-6, 2.6, 9], [-6, 2.6, 40], [6, 2.6, 40], [6, 2.6, 9], { mat: MAT.CONCRETE }); };
  const go = (assist, at0) => { const { w } = makeWorld(ramp); return ride(at(w, 0, 0, -4, 0, 9, { assist }), 1.6, (t, s, i) => flickAt(t, i, at0, 'UL')); };
  let helped = 0, slammed = 0;
  for (let t = 0.5; t < 0.95; t += 0.03) { const a = go(1, t), b = go(0, t); if (b.has('bail').some((e) => e.why === 'trick')) { slammed++; if (!a.has('bail').length) { helped++; const l = a.has('land')[0]; assert.ok(l, 'still a landing'); } } }
  assert.ok(slammed >= 2, `the set-up should cut some flips short without help, got ${slammed}`); assert.ok(helped >= slammed - 1, `help saved ${helped} of ${slammed}`);
});

// a car that drives along +Z, moved once per picture like the real ones
const withCar = (o = {}) => { const { w } = makeWorld(ground), c = { x: 0, y: 0.75, z: 5, hx: 0.9, hy: 0.75, hz: 2.1, yaw: 0, vx: 0, vz: 10, kind: 'car', ...o }; w.boxes.push(c); let n = 0; return { w, c, drive: (f) => (t, s, i) => { if (n++ % 2 === 0) { c.x += c.vx / 60; c.z += c.vz / 60; } f(t, s, i); } }; };
const rest = (t, s, i) => { i.drive = 1; i.padOn = true; i.padX = i.padY = 0; i.padT = 1; };

test('resting the thumb behind a car takes hold of it, and lifting it lets go with a tug', () => {
  const { w, c, drive } = withCar({ yaw: 0 }), r = ride(at(w, 0.5, 0, 1.6, 0, 8), 3, drive(rest)); assert.equal(r.has('towOn').length, 1); assert.ok(r.sk.tow, 'still holding'); assert.ok(Math.abs(r.sk.speed - 10) < 0.3, `speed ${r.sk.speed}`); assert.ok(Math.abs(c.z - 2.72 - r.sk.p[2]) < 0.25, `gap ${c.z - r.sk.p[2]}`); assert.equal(c.tow, true);
  const q = ride(r.sk, 0.5, drive((t, s, i) => { i.drive = 0; i.padOn = false; })); assert.equal(q.has('towOff').length, 1); assert.ok(q.has('towOff')[0].dist > 25); assert.equal(c.tow, false); assert.equal(q.has('bail').length, 0);
});
test('swing out to the side, let go, and the tug takes you past the car', () => {
  const { w, c, drive } = withCar(), r = ride(at(w, 0, 0, 1.8, 0, 9), 1.5, drive((t, s, i) => { rest(t, s, i); i.steer = 1; })), x = r.sk.p[0], held = !!r.sk.tow, q = ride(r.sk, 2.5, drive((t, s, i) => { i.drive = 1; i.steer = 0; i.padOn = false; }));
  assert.ok(held && x < -1.2, `x ${x}`); assert.equal(q.has('bail').length, 0); assert.ok(q.sk.p[2] > c.z - 1, `skater ${q.sk.p[2].toFixed(1)}, car ${c.z.toFixed(1)}`);
});
test('a towed skater slides across the bumper with the steering, follows a turning car and can pop off', () => {
  const { w, c, drive } = withCar(), r = ride(at(w, 0, 0, 1.8, 0, 9), 1.5, drive((t, s, i) => { rest(t, s, i); i.steer = 1; })); assert.ok(r.sk.p[0] < -0.5, `x ${r.sk.p[0]}`);
  const q = ride(r.sk, 2, drive((t, s, i) => { rest(t, s, i); i.steer = 0; c.yaw += 0.6 / 120; c.vx = Math.sin(c.yaw) * 8; c.vz = Math.cos(c.yaw) * 8; })); assert.ok(q.sk.tow, 'holds on round the bend'); assert.equal(q.has('bail').length, 0); assert.ok(Math.abs(Math.atan2(q.sk.f[0], q.sk.f[2]) - c.yaw) < 0.35);
  const o = ride(q.sk, 0.2, drive((t, s, i) => { rest(t, s, i); if (t < 0.02) i.flick = { load: 'D', dir: 'UL', power: 0.8 }; })); assert.equal(o.sk.mode, 'air'); assert.equal(o.has('towOff').length, 1); assert.equal(o.has('trick')[0].id, 'kickflip');
});
test('no towing by trains, by parked cars or from too far away', () => { for (const [o, z] of [[{ kind: 'train' }, 1.8], [{ vz: 0 }, 1.8], [{}, -2]]) { const { w, drive } = withCar(o); assert.equal(ride(at(w, 0, 0, z, 0, 8), 0.3, drive(rest)).has('towOn').length, 0); } });
test('a long tow is worth points, a short one is not', () => { const c = new Combo(); c.onEvent({ type: 'towOff', name: 'Skitch', dist: 3 }); assert.equal(c.items.length, 0); c.onEvent({ type: 'towOff', name: 'Skitch', dist: 50 }); assert.equal(c.items[0].pts, 360); });
test('an ollie that comes up short of a kerb climbs on, whatever the take-off point', () => {
  for (const h of [0.06, 0.22]) for (const [v, from] of [[9, 9.95], [12, 13.24]]) for (let d = from; d < from + 0.3; d += 0.02) { const { w } = makeWorld((b) => { ground(b); b.box(-60, 0, 14, 60, h, 60, { mat: MAT.CONCRETE }); }), r = ride(at(w, 0, 0.02, 14 - d, 0, v), 2, (t, s, i) => flickAt(t, i, 0.35)); assert.equal(r.has('bail').length, 0, `${h} m at ${v} m/s from ${d} m`); assert.ok(r.sk.p[1] > h - 0.03); }
});
test('a thin wall across a curved ramp cannot be ridden through', () => {
  const R = 20, y = (z) => R - Math.sqrt(R * R - z * z); for (const h of [0.3, 0.45, 0.6]) for (const v of [6, 9, 12]) {
    const { w } = makeWorld((b) => { for (let i = 0; i < 24; i++) { const a = -6 + i / 2, c = a + 0.5; b.quad([-9, y(c), c], [9, y(c), c], [9, y(a), a], [-9, y(a), a], { mat: MAT.CONCRETE }); } b.quad([-9, y(6), -6], [9, y(6), -6], [9, y(6), -26], [-9, y(6), -26], { mat: MAT.CONCRETE }); b.box(-9, 0, 2.7, 9, y(2.8) + h, 2.8, { mat: MAT.CONCRETE }); });
    const r = ride(at(w, 0, y(6) + 0.02, -9, 0, v), 2.5, none); assert.ok(r.has('bail').length || !r.path.some((q) => q.p[2] > 3.1), `through a wall of ${h} m at ${v} m/s`);
  }
});
test('out of the water one stands up a little further back, facing away from it, and a thumb still pushing does not splash again', () => {
  const { w } = makeWorld((b) => b.quad([-40, 0, 20], [40, 0, 20], [40, 0, -60], [-40, 0, -60], { mat: MAT.CONCRETE })); w.waterAt = (x, z) => (z > 20 ? -2 : -1e9); const sk = at(w, 0, 0, -6, 0, 6), r = ride(sk, 5, push); assert.equal(r.has('splash').length, 1); sk.respawn('here');
  assert.ok(sk.f[2] < -0.99, 'turned round'); assert.ok(sk.p[2] < 17, `z ${sk.p[2]}`); assert.equal(ride(sk, 5, push).has('splash').length, 0);
});
test('after a slam on a long fast hill one stands up near the spot, not back at the top', () => {
  const { w } = makeWorld((b) => { b.quad([-9, -60, 600], [9, -60, 600], [9, 60, 0], [-9, 60, 0], { mat: MAT.ASPHALT }); b.box(-9, -24, 400, 9, -16, 401, { mat: MAT.CONCRETE }); }), sk = at(w, 0, 60, 2, 0, 9), r = ride(sk, 40, push, { stopOnBail: true }); assert.equal(r.has('bail').length, 1); const z = sk.p[2]; assert.ok(z > 390, `z ${z}`);
  sk.respawn('here'); assert.ok(z - sk.p[2] < 40, `${(z - sk.p[2]).toFixed(0)} m back`);
});
test('where two guide lines lie on top of each other the stronger one leads, whichever was built first', () => {
  for (const flip of [0, 1]) { const { w } = makeWorld((b) => { ground(b); const one = () => b.guide([[0, 0, -20], [0, 0, 20]], { k: 0.2, r: 3 }), two = () => b.guide([[0, 0, -20], [0, 0, 20]], { k: 0.9, r: 3 }); if (flip) { two(); one(); } else { one(); two(); } }), o = {}; assert.ok(w.guideNear(0.5, 0, 3, o)); assert.ok(o.k > 0.8, `${o.k}`); }
});
test('after a slam with the nose to a wall one stands up facing open space', () => {
  const { w } = makeWorld((b) => { ground(b); b.box(-20, 0, 10, 20, 4, 11, { mat: MAT.CONCRETE }); }), sk = at(w, 0, 0, -9, 0, 9), r = ride(sk, 6, push, { stopOnBail: true }); assert.equal(r.has('bail').length, 1); sk.respawn('here');
  const q = ride(sk, 3, push); assert.equal(q.has('bail').length, 0); assert.ok(q.sk.speed > 4, `speed ${q.sk.speed}`);
});
