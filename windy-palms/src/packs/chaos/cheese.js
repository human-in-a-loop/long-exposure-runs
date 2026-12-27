// A cheese wheel taller than a house gets loose and rolls about, with a small and upset crowd behind it.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { person } from '../things.js';
import { TAU, clamp, wrap, floorAt, wetAt, fair, hop, ahead, off } from './tools.js';

const R = 3.4, W = 1.3;                  // radius, and half the thickness
function wheel() {
  const s = new Shape({ gloss: 0.4 }), n = 30, P = (i, x, r) => [x, Math.sin(i / n * TAU) * r, Math.cos(i / n * TAU) * r];
  // the rind, rounded, and the two faces
  for (const [x0, r0, x1, r1, c] of [[-W, R - 0.35, -W * 0.7, R, 0xf2a81f], [-W * 0.7, R, W * 0.7, R, 0xf6b526], [W * 0.7, R, W, R - 0.35, 0xf2a81f]]) for (let i = 0; i < n; i++) s.with({ c }, () => s.quad(P(i, x0, r0), P(i, x1, r1), P(i + 1, x1, r1), P(i + 1, x0, r0)));
  for (const x of [-W, W]) for (let i = 0; i < n; i++) s.with({ c: 0xffd94a }, () => (x > 0 ? s.tri([x, 0, 0], P(i + 1, x, R - 0.35), P(i, x, R - 0.35)) : s.tri([x, 0, 0], P(i, x, R - 0.35), P(i + 1, x, R - 0.35))));
  // holes, and a red wax seal
  for (const k of [-1, 1]) {
    for (const [y, z, r] of [[1.7, 0.5, 0.55], [-0.4, -1.9, 0.7], [-1.8, 0.9, 0.45], [0.7, -0.5, 0.32], [-0.6, 1.9, 0.38], [2.0, -1.2, 0.28], [-2.3, -0.5, 0.25]]) s.with({ c: 0xc98a10 }, () => s.at(k * W, y * k, z, () => s.ball(0.09, r, r, 12, 6)));
    s.with({ c: 0xd6313a }, () => s.at(k * (W + 0.02), 0.45 * k, 0.55, () => s.ball(0.1, 0.55, 0.55, 14, 6)));
  }
  s.with({ c: 0xd6313a }, () => { for (let i = 0; i < n; i++) s.quad(P(i, -0.22, R + 0.03), P(i, 0.22, R + 0.03), P(i + 1, 0.22, R + 0.03), P(i + 1, -0.22, R + 0.03)); });
  return s;
}
const CRIES = ['Stop that cheese!', 'It is my birthday cheese!', 'Somebody sit on it!', 'That was aged nine years!', 'Come back, Wheelbert!'], COATS = [0xe8453c, 0x2a9fd6, 0x8be05a, 0xc58bff, 0xff9ac0];

defineChaos({
  id: 'cheese', title: 'The Big Cheese', sub: 'Runaway dairy. Do not try to catch it', secs: 24, button: 'Roll the cheese',
  where: ['city', 'falls', 'mesa', 'spud', 'moss', 'frost', 'ember', 'lolly', 'shroom', 'petal', 'dino', 'junk', 'toy'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, cheese = c.herd('wheel', wheel, 1, { crease: 40 }), crowd = c.herd('crowd', () => person({ pants: 0x2f3b52, hat: 0xfbf3e2, apron: 0xfbf3e2 }), 5, { hip: 0.82 });
    const launch = () => {
      const [x, z] = ahead(c, 32, 44, 0.9), floor = floorAt(c, x, z) ?? p[1]; e.x = x; e.z = z; e.y = floor + R + 6; e.vy = 0; e.floor = floor; e.yaw = Math.atan2(p[0] - x, p[2] - z) + (c.rand() - 0.5) * 0.25; e.sunk = 0; e.look = 0;
      c.sound('ram'); c.event({ type: 'thud', p: [x, floor, z], size: 1.4 });
    };
    if (e.x === undefined) {
      e.spin = 0; e.hopT = 3; e.smash = 0; e.cool = 0; e.shout = 1.2; e.said = 0; e.speed = 12; launch(); c.toast('Loose cheese!', 'down');
      e.chasers = Array.from({ length: 5 }, (_, i) => ({ x: e.x - Math.sin(e.yaw) * (7 + i * 2) + (c.rand() - 0.5) * 6, z: e.z - Math.cos(e.yaw) * (7 + i * 2) + (c.rand() - 0.5) * 6, y: e.floor, to: e.floor, look: 0, v: 5.2 + c.rand() * 1.8, yaw: e.yaw }));
    }
    const ending = e.t > e.secs - 2.5, size = ending ? Math.max(0, (e.secs - e.t) / 2.5) : 1;
    e.cool -= dt;
    if (e.sunk > 0) { e.sunk -= dt; if (e.sunk <= 0) launch(); }
    else {
      // it has a mind of its own, and the mind is made up about you
      const want = Math.atan2(p[0] - e.x, p[2] - e.z); e.yaw += clamp(wrap(want - e.yaw), -0.75 * dt, 0.75 * dt);
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), v = e.speed * (0.4 + 0.6 * size), x = e.x + fx * v * dt, z = e.z + fz * v * dt;
      if ((e.look -= dt) <= 0) { e.look = 0.08; const y = floorAt(c, x + fx * R * 0.5, z + fz * R * 0.5, 14); e.floor = y === null ? -1e9 : y; }
      const hit = e.cool <= 0 && c.world.raycast(e.x, e.y - R * 0.35, e.z, fx, 0, fz, R + 0.4, {});
      if (hit || e.floor - (e.y - R) > 3.2) { e.yaw += Math.PI + (c.rand() - 0.5) * 1.2; e.cool = 0.5; c.sound('bonk', { kind: 'train' }); c.event({ type: 'thud', p: [e.x + fx * R, e.y - R, e.z + fz * R], size: 1 }); }
      else { e.x = x; e.z = z; e.spin += v * dt / R; }
      e.vy -= 16 * dt; e.y += e.vy * dt;
      const rest = e.floor + R * size;
      if (e.y <= rest) {
        if (e.vy < -5) { c.event({ type: 'thud', p: [e.x, e.floor, e.z], size: 1.5 }); c.event({ type: 'smash', p: [e.x, e.floor, e.z], size: 2 }); }
        e.y = e.y > rest - 2.5 ? Math.min(rest, e.y + 14 * dt) : rest; e.vy = e.vy < -9 ? -e.vy * 0.35 : 0;
        if ((e.hopT -= dt) <= 0) { e.hopT = 2.6 + c.rand() * 3; e.vy = 7 + c.rand() * 4; }
        if (wetAt(c, e.x, e.z) && !ending) { c.event({ type: 'splashdown', p: [e.x, e.floor, e.z], v: [fx * v, 0, fz * v], speed: 20 }); c.sound('splash', { speed: 12 }); e.sunk = 1.6; }
      }
      if (e.y < p[1] - 60) launch();
      if ((e.smash -= dt) <= 0) { e.smash = 0.22; c.event({ type: 'smash', p: [e.x, e.y - R, e.z], size: 1.6 }); if (off(c, e.x, e.z) < 40) c.event({ type: 'thud', p: [e.x - fx * R * 0.6, e.y - R, e.z - fz * R * 0.6], size: 0.45 }); }
      // flattened by cheese
      const dx = p[0] - e.x, dz = p[2] - e.z, along = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (!ending && Math.abs(side) < W + 0.5 && along > -1.5 && along < R * 0.95 && p[1] - (e.y - R) < 3.4 && p[1] - (e.y - R) > -1.5 && e.cool <= 0 && fair(sk)) {
        e.cool = 1.2; sk.v[0] = fx * 15 - fz * side; sk.v[1] = 10; sk.v[2] = fz * 15 + fx * side; sk._bail('cheese', 15); c.toast(e.said++ ? 'Cheesed again' : 'Flattened by cheese', 'back'); c.sound('ram'); c.shake(1);
      }
    }
    cheese.set(0, e.x, e.sunk > 0 ? -1e4 : e.y, e.z, e.yaw, { pitch: -e.spin, scale: size, roll: Math.sin(e.spin * 0.7) * 0.05, rate: 0, amp: 0 }); cheese.flush(e.sunk > 0 ? 0 : 1);
    // the crowd, doing their best
    e.chasers.forEach((q, i) => {
      // each one has a side of the cheese that they are making for
      const side = (i - 2) * 2.1, dx = e.x + Math.cos(e.yaw) * side - q.x, dz = e.z - Math.sin(e.yaw) * side - q.z, d = Math.hypot(dx, dz) || 1; q.yaw = Math.atan2(dx, dz);
      const v = d > 5 ? q.v : 0; q.x += Math.sin(q.yaw) * v * dt; q.z += Math.cos(q.yaw) * v * dt;
      if (d > 55) { q.x = e.x - dx / d * 24 + (i - 2) * 2; q.z = e.z - dz / d * 24; }
      if ((q.look -= dt) <= 0) { q.look = 0.25 + i * 0.03; const y = floorAt(c, q.x, q.z); if (y !== null) q.to = y; }
      q.y += (q.to - q.y) * Math.min(1, dt * 9);
      crowd.set(i, q.x, q.y + (v ? 0 : Math.abs(Math.sin(e.t * 7 + i)) * 0.35), q.z, q.yaw, { rate: 13, phase: i, amp: v ? 1 : 0.1, tint: COATS[i], scale: ending ? size : 1.1 });
      if (Math.hypot(p[0] - q.x, p[2] - q.z) < 0.9 && Math.abs(p[1] - q.y) < 1.5 && e.cool <= 0 && sk.speed > 2 && fair(sk)) { e.cool = 0.6; hop(sk, 5); c.say('Cheese chaser', 'Out of the way! Cheese coming!'); c.sound('boing', { speed: 6 }); }
    });
    crowd.flush(5);
    if ((e.shout -= dt) <= 0 && !ending) { e.shout = 5.5 + c.rand() * 2; if (e.chasers.some((q) => Math.hypot(p[0] - q.x, p[2] - q.z) < 45)) { c.say('Cheese chaser', CRIES[Math.floor(c.rand() * CRIES.length)]); c.event({ type: 'dodge', p: [e.chasers[0].x, e.chasers[0].y + 1, e.chasers[0].z] }); } }
  },
});
