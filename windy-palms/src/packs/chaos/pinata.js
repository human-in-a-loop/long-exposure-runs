// A piñata as big as a van drifts down the road under a balloon. Jump into it: third time lucky, and it rains sweets.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { TAU, floorAt, ahead, hop } from './tools.js';

const HANG = 3.7, SIZE = 1.25, SWEETS = 70, HITS = 3, TINT = [0xff4f8b, 0x25c0b7, 0xf2ac2e, 0x8d5fd0, 0x9bdc4a, 0x4f8bff, 0xffd23f];

/** A round body in stripes with seven fat points and a tassel on each, hung from a balloon. Centred on the middle. */
function pinata() {
  const s = new Shape({ gloss: 0.5 });
  for (let k = 0; k < 6; k++) s.with({ c: TINT[k] }, () => s.cyl(-0.9 + k * 0.3, -0.6 + k * 0.3, Math.sqrt(1 - ((-0.9 + k * 0.3) / 1.0) ** 2), Math.sqrt(Math.max(0.02, 1 - ((-0.6 + k * 0.3) / 1.0) ** 2)), 14, { caps: k === 0 || k === 5 }));
  const tips = [[0, 1, 0], [1, 0.25, 0], [-1, 0.25, 0], [0.55, -0.8, 0.2], [-0.55, -0.8, 0.2], [0, 0.1, 1], [0, 0.1, -1]];
  tips.forEach(([x, y, z], i) => {
    const l = Math.hypot(x, y, z), u = [x / l, y / l, z / l];
    s.with({ c: TINT[(i * 2 + 1) % TINT.length] }, () => { for (let k = 0; k < 4; k++) { const a = 0.82 + k * 0.22, r = 0.42 * (1 - k / 4.3); s.at(u[0] * a, u[1] * a, u[2] * a, () => s.ball(r, r, r, 9, 6)); } });
    for (let t = 0; t < 4; t++) s.with({ c: TINT[(i + t) % TINT.length] }, () => { const e = [u[0] * 1.7, u[1] * 1.7, u[2] * 1.7], a = TAU * t / 4; s.rod(e, [e[0] + Math.cos(a) * 0.16, e[1] - 0.55, e[2] + Math.sin(a) * 0.16], 0.03); });
  });
  s.with({ c: 0x17121c }, () => s.rod([0, 1.6, 0], [0, 3.2, 0], 0.025));
  s.with({ c: 0xd5333f, gloss: 1.2 }, () => s.at(0, 4.0, 0, () => s.ball(0.75, 0.9, 0.75, 14, 10)));
  return s;
}
function sweet() {
  const s = new Shape({ gloss: 1.2, c: 0xffffff, slot: 1 });
  s.ball(0.17, 0.15, 0.17, 8, 5);
  for (const x of [-1, 1]) s.tri([x * 0.14, 0, 0], [x * 0.34, 0.13, 0], [x * 0.34, -0.13, 0]);
  return s;
}

defineChaos({
  id: 'pinata', title: 'Piñata!', sub: 'Jump into it. Three good whacks', secs: 30, button: 'Hang a piñata',
  where: ['city', 'spud', 'north', 'moss', 'mesa', 'ember', 'lolly', 'toy', 'junk', 'petal', 'dino', 'desert', 'shroom', 'neon'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const star = c.herd('star', pinata, 1, { hip: -99, neck: 99, tail: -99 }), candy = c.herd('sweets', sweet, SWEETS, { hip: -99, neck: 99, tail: -99, double: true });
    if (!e.at) {
      let at = null; for (let i = 0; i < 8 && !at; i++) { const [x, z] = ahead(c, 9, 15, i * 0.5), y = floorAt(c, x, z, 4, 30); if (y !== null && Math.abs(y - p[1]) < 2) at = [x, y, z]; }
      at ||= [p[0] + Math.sin(c.heading) * 10, p[1], p[2] + Math.cos(c.heading) * 10];
      e.at = at; e.hits = 0; e.cool = 0; e.swing = 0; e.push = [0, 0]; e.vel = [0, 0]; e.drop = 10; e.candy = null; e.got = 0; e.told = false;
      c.toast('A piñata', 'trick'); c.sound('horn');
    }
    e.cool -= dt; e.swing *= Math.max(0, 1 - dt * 1.2); e.drop = Math.max(0, e.drop - dt * 9);
    for (let i = 0; i < 2; i++) { e.vel[i] += (-e.push[i] * 3 - e.vel[i] * 1.6) * dt; e.push[i] += e.vel[i] * dt; }
    const x = e.at[0] + e.push[0], z = e.at[2] + e.push[1], y = e.at[1] + HANG + e.drop + Math.sin(e.t * 1.4) * 0.18;
    if (!e.candy) {
      star.set(0, x, y, z, e.t * 0.5, { scale: SIZE, roll: Math.sin(e.t * 7) * e.swing, pitch: Math.cos(e.t * 6) * e.swing * 0.6 }); star.flush(1);
      // a whack: your head or your board reaches into it
      const dx = x - p[0], dz = z - p[2], head = p[1] + 1.75;
      if (e.cool <= 0 && !e.drop && dx * dx + dz * dz < (1.55 * SIZE) ** 2 && head > y - 1.15 * SIZE && p[1] < y + 0.6 && sk.mode !== 'bail') {
        e.cool = 0.7; e.hits++; e.swing = 0.7; const d = Math.hypot(dx, dz) || 1; e.vel[0] += dx / d * 5; e.vel[1] += dz / d * 5;
        hop(sk, 5.5); c.sound('boing', { speed: 8 + e.hits * 6 }); c.shake(0.35); c.event({ type: 'thud', p: [x, y, z], size: 0.8 });
        if (e.hits < HITS) c.toast(e.hits === 1 ? 'Whack!' : 'One more!', 'trick');
        else {
          c.toast('It bursts!', 'trick'); c.sound('cheer'); c.game?.fx?.party?.(c.game.view); star.flush(0);
          e.candy = Array.from({ length: SWEETS }, () => { const a = c.rand() * TAU, v = 2 + c.rand() * 7; return { x, y, z, vx: Math.cos(a) * v, vy: 2 + c.rand() * 9, vz: Math.sin(a) * v, spin: c.rand() * TAU, got: false, age: 0, tint: TINT[Math.floor(c.rand() * TINT.length)], still: false }; });
          e.secs = Math.min(e.secs, e.t + 12);
        }
      }
    } else {
      let n = 0;
      for (const q of e.candy) {
        if (q.got) continue;
        q.age += dt;
        if (!q.still) {
          q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.spin += dt * 7;
          const f = floorAt(c, q.x, q.z, 10, 40); if (f !== null && q.y < f + 0.16) { q.y = f + 0.16; q.vy = q.vy < -2 ? -q.vy * 0.45 : 0; q.vx *= 0.7; q.vz *= 0.7; if (!q.vy && Math.hypot(q.vx, q.vz) < 0.4) q.still = true; }
          if (q.y < p[1] - 60) q.got = true;
        }
        const dx = p[0] - q.x, dz = p[2] - q.z, dy = q.y - p[1];
        if (q.age > 0.9 && dx * dx + dz * dz < 1.3 && dy > -0.8 && dy < 2) { q.got = true; e.got++; if (e.got % 4 === 1) c.sound('catch'); continue; }
        candy.set(n++, q.x, q.y + (q.still ? Math.sin(e.t * 3 + q.spin) * 0.03 : 0), q.z, q.spin, { tint: q.tint, roll: q.still ? 0 : q.spin, scale: 1.15 });
      }
      candy.flush(n);
    }
    if (e.candy && !e.told && e.t > e.secs - 0.3) { e.told = true; c.toast(`${e.got} sweets for you`, 'check'); }
  },
});
