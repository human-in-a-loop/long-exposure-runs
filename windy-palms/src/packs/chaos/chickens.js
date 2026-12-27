// A stampede of rubber chickens, with one golden one that is worth catching.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { TAU, floorAt, fair, slam, hop } from './tools.js';

function chicken(gold = false) {
  const s = new Shape({ gloss: gold ? 0.93 : 0.62 }), body = gold ? { c: 0xffbf12 } : { c: 0xffffff, slot: 1 }, orange = 0xff8a1f, red = 0xe8333c;
  s.with(body, () => {
    s.at(0, 0.6, -0.02, () => s.ball(0.25, 0.24, 0.34, 9, 6));
    s.at(0, 0.74, -0.3, { pitch: -0.9 }, () => s.cyl(0, 0.26, 0.12, 0.01, 6));
  });
  s.with({ ...body, part: PART.HEAD }, () => { s.at(0, 0.68, 0.18, { pitch: 0.34 }, () => s.cyl(0, 0.44, 0.1, 0.075, 7)); s.at(0, 1.14, 0.35, () => s.ball(0.135, 0.13, 0.15, 8, 6)); });
  s.with({ part: PART.HEAD }, () => {
    s.with({ c: orange }, () => { s.at(0, 1.13, 0.47, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.17, 0.062, 0.004, 6)); });
    s.with({ c: red }, () => { for (const [z, r] of [[0.42, 0.05], [0.35, 0.065], [0.28, 0.048]]) s.at(0, 1.27, z, () => s.ball(0.028, r, r, 6, 4)); s.at(0, 1.04, 0.45, () => s.ball(0.032, 0.06, 0.038, 6, 4)); });
    s.with({ c: 0x1d1a22 }, () => { for (const x of [-0.12, 0.12]) s.at(x, 1.18, 0.41, () => s.ball(0.028, 0.032, 0.028, 6, 4)); });
  });
  for (const x of [-0.27, 0.27]) s.with({ ...body, part: PART.WING }, () => s.at(x, 0.63, -0.04, () => s.ball(0.06, 0.13, 0.25, 8, 5)));
  for (const [x, part] of [[-0.1, PART.LEG_A], [0.1, PART.LEG_B]]) s.with({ c: orange, part }, () => { s.box(x - 0.025, 0.02, -0.025, x + 0.025, 0.46, 0.025); s.box(x - 0.09, 0, -0.04, x + 0.09, 0.035, 0.18); });
  return s;
}
const N = 84, TINTS = [0xffe14d, 0xffd61f, 0xfff08a, 0xf7c928, 0xffe866];

defineChaos({
  id: 'chickens', title: 'Stampede', sub: 'Rubber chickens. Thousands of them. Well, lots', secs: 22, button: 'Release the chickens',
  where: ['city', 'spud', 'north', 'moss', 'mesa', 'lolly', 'toy', 'junk', 'petal', 'dino', 'desert', 'shroom', 'neon'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const flock = c.herd('flock', () => chicken(), N, { hip: 0.46, wing: 0.66, neck: 0.1 }), golden = c.herd('golden', () => chicken(true), 1, { hip: 0.46, wing: 0.66, neck: 0.1 });
    if (!e.list) {
      e.dir = c.heading + Math.PI + (c.rand() - 0.5) * 0.7; e.cluck = 0; e.cool = 0; e.hits = 0; e.pick = 0; e.gold = null; e.golds = 0;
      const fx = Math.sin(e.dir), fz = Math.cos(e.dir);
      e.list = Array.from({ length: N }, (_, i) => {
        const back = 16 + c.rand() * 34, side = (c.rand() - 0.5) * 30, x = p[0] - fx * back + fz * side, z = p[2] - fz * back - fx * side, y = floorAt(c, x, z) ?? p[1];
        return { x, z, y, to: y, v: 6.5 + c.rand() * 4.5, w: c.rand() * TAU, s: 1.25 + c.rand() * 0.5, jump: 0, vy: 0, tint: TINTS[i % TINTS.length], wait: c.rand() * 0.25 };
      });
      c.toast('Rubber chickens!', 'skater'); c.sound('frenzy'); c.event({ type: 'birds', p: [...p] });
    }
    const fx = Math.sin(e.dir), fz = Math.cos(e.dir), calm = e.t > e.secs - 5; e.cool -= dt; let n = 0;
    const run = (q, i) => {
      const weave = Math.sin(e.t * 2.3 + q.w) * 0.55, a = e.dir + weave;
      q.x += Math.sin(a) * q.v * dt; q.z += Math.cos(a) * q.v * dt;
      // one in six has it in for you
      if (i % 6 === 0 && (q.x - p[0]) * fx + (q.z - p[2]) * fz < -2) { const k = Math.min(1, dt * 0.9); q.x += (p[0] - q.x) * k; q.z += (p[2] - q.z) * k; }
      if ((q.wait -= dt) <= 0) { q.wait = 0.25; const y = floorAt(c, q.x, q.z); if (y !== null) q.to = y; }
      q.y += (q.to - q.y) * Math.min(1, dt * 10);
      if (q.jump > 0 || q.vy > 0) { q.vy -= 14 * dt; q.jump = Math.max(0, q.jump + q.vy * dt); if (!q.jump) q.vy = 0; } else if (c.rand() < dt * 0.45) q.vy = 2.5 + c.rand() * 3.5;
      // gone past: round again from the far end, until it is time to stop
      const gone = (q.x - p[0]) * fx + (q.z - p[2]) * fz;
      if (gone > 22 && !calm) { const back = 26 + c.rand() * 24, side = (c.rand() - 0.5) * 26; q.x = p[0] - fx * back + fz * side; q.z = p[2] - fz * back - fx * side; q.y = q.to = floorAt(c, q.x, q.z) ?? p[1]; }
      const dx = p[0] - q.x, dz = p[2] - q.z, dy = p[1] - (q.y + q.jump);
      if (dx * dx + dz * dz < (0.45 * q.s) ** 2 + 0.2 && dy > -1.4 && dy < 1.4 && sk.mode !== 'bail' && !sk.foot?.horse) {
        q.vy = 6; q.jump = 0.1;
        if (e.cool <= 0 && fair(sk)) {
          e.cool = 0.35; e.hits++; sk.v[0] += fx * 2.6; sk.v[2] += fz * 2.6; c.event({ type: 'cluck', p: [q.x, q.y + 1, q.z] }); c.sound('boing', { speed: 6 });
          if (e.hits % 9 === 0) { slam(sk, q.x, q.z, 7, 7, 'chickens', 9); c.toast('Pecked off your board', 'back'); } else if (e.hits % 4 === 0) { hop(sk, 6); c.toast(['Bok!', 'Squeak!', 'Bawk bawk!'][e.hits / 4 % 3 | 0], 'skater'); }
        }
      }
      return a;
    };
    for (let i = 0; i < N; i++) {
      const q = e.list[i], a = run(q, i), gone = (q.x - p[0]) * fx + (q.z - p[2]) * fz; if (calm && gone > 22) continue;
      flock.set(n++, q.x, q.y + q.jump, q.z, a, { scale: q.s, rate: 15 + (i % 5), phase: q.w, amp: q.jump ? 1 : 0.85, tint: q.tint, roll: Math.sin(e.t * 11 + q.w) * 0.12 });
    }
    flock.flush(n);
    // the golden one
    if (!e.gold && e.golds < 2 && e.t > 4 + e.golds * 8) { const x = p[0] - fx * 26, z = p[2] - fz * 26, y = floorAt(c, x, z) ?? p[1]; e.gold = { x, z, y, to: y, v: 7, w: 0, s: 2.2, jump: 0, vy: 0, wait: 0 }; e.golds++; c.toast('A golden chicken!', 'dare'); c.sound('gap', { name: 'Golden chicken', pts: 0 }); }
    if (e.gold) {
      const g = e.gold, a = e.dir + Math.sin(e.t * 1.6) * 0.3; g.x += Math.sin(a) * g.v * dt; g.z += Math.cos(a) * g.v * dt;
      if ((g.wait -= dt) <= 0) { g.wait = 0.2; const y = floorAt(c, g.x, g.z); if (y !== null) g.to = y; }
      g.y += (g.to - g.y) * Math.min(1, dt * 10); const hopY = Math.abs(Math.sin(e.t * 5)) * 0.9;
      golden.set(0, g.x, g.y + hopY, g.z, a, { scale: g.s, rate: 14, phase: 0 }); golden.flush(1);
      if (Math.hypot(p[0] - g.x, p[2] - g.z) < 1.7 && Math.abs(p[1] - g.y - hopY) < 2.4 && fair(sk)) { if (sk.fling(fx * 6, 24, fz * 6)) { c.toast('Chicken powered!', 'up'); c.sound('boing', { speed: 30 }); c.event({ type: 'swept', p: [...p] }); e.gold = null; } }
      else if ((g.x - p[0]) * fx + (g.z - p[2]) * fz > 30) e.gold = null;
    }
    if (!e.gold) golden.flush(0);
    if ((e.cluck -= dt) <= 0 && !calm) { e.cluck = 0.11; const q = e.list[(e.pick = (e.pick + 23) % N)]; c.event({ type: c.rand() < 0.12 ? 'quack' : 'cluck', p: [q.x, q.y + 1, q.z] }); }
  },
});
