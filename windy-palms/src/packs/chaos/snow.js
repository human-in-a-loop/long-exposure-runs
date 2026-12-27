// Snow day. It comes down on Los Angeles and Chicago alike, snowmen pop up and lob snowballs, and skating through one is
// the only polite reply.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { TAU, floorAt, fair, slam } from './tools.js';

const FLAKES = 160, MEN = 6, BALLS = 14, PUFFS = 60, G = 13;

function flake() { const s = new Shape({ lamp: 0, c: 0xffffff, gloss: 0.2 }); s.quad([-0.045, 0, 0], [0, -0.06, 0], [0.045, 0, 0], [0, 0.06, 0]); return s; }
function snowman() {
  const s = new Shape({ gloss: 0.35, c: 0xf4f8ff });
  s.at(0, 0.42, 0, () => s.ball(0.5, 0.46, 0.5, 14, 10)); s.at(0, 1.07, 0, () => s.ball(0.36, 0.34, 0.36, 12, 8)); s.at(0, 1.6, 0, () => s.ball(0.25, 0.25, 0.25, 10, 8));
  s.with({ c: 0x17121c }, () => { for (const x of [-0.09, 0.09]) s.at(x, 1.66, 0.22, () => s.ball(0.035, 0.035, 0.035, 6, 4)); for (const y of [1.2, 1.05, 0.9]) s.at(0, y, 0.34, () => s.ball(0.04, 0.04, 0.03, 6, 4)); });
  s.with({ c: 0xff8a1f }, () => s.at(0, 1.58, 0.23, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.3, 0.055, 0.004, 7)));
  s.with({ c: 0x6b4a2a }, () => { s.rod([-0.3, 1.15, 0], [-0.82, 1.42, 0.05], 0.025); s.rod([0.3, 1.15, 0], [0.8, 1.6, 0.15], 0.025); });
  s.with({ slot: 1 }, () => { s.cyl(1.34, 1.42, 0.27, 0.27, 12, { caps: false }); s.box(0.12, 1.05, 0.22, 0.24, 1.4, 0.3); s.at(0, 1.82, 0, () => s.cyl(0, 0.26, 0.21, 0.19, 12)); s.at(0, 1.82, 0, () => s.cyl(0, 0.03, 0.34, 0.34, 12)); });
  return s;
}
function lump(r) { return () => { const s = new Shape({ gloss: 0.4, c: 0xffffff }); s.ball(r, r, r, 7, 5); return s; }; }

defineChaos({
  id: 'snow', title: 'Snow day', sub: 'Snowmen with good arms. Skate through them', secs: 28, button: 'Start a snowball fight',
  where: ['city', 'spud', 'north', 'moss', 'mesa', 'ember', 'frost', 'lolly', 'toy', 'junk', 'petal', 'dino', 'desert', 'shroom', 'neon'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const flakes = c.herd('flakes', flake, FLAKES, { hip: -99, neck: 99, tail: -99, double: true }), men = c.herd('men', snowman, MEN, { hip: -9, neck: 99, tail: -99 });
    const balls = c.herd('balls', lump(0.19), BALLS, { hip: -99, neck: 99, tail: -99 }), puffs = c.herd('puffs', lump(0.14), PUFFS, { hip: -99, neck: 99, tail: -99 });
    if (!e.men) {
      e.flakes = Array.from({ length: FLAKES }, () => ({ x: (c.rand() - 0.5) * 36, y: c.rand() * 14, z: (c.rand() - 0.5) * 36, w: c.rand() * TAU }));
      e.men = []; e.balls = []; e.puffs = []; e.next = 0.4; e.hits = 0; e.downs = 0; e.told = false;
      c.toast('Snow day', 'trick'); c.sound('frenzy');
    }
    const calm = e.t > e.secs - 3;
    // flakes, in a box that travels with you
    e.flakes.forEach((q, i) => {
      q.y -= (1.1 + (i % 5) * 0.14) * dt; if (q.y < -1) q.y += 14;
      const x = ((q.x - p[0]) % 36 + 54) % 36 - 18, z = ((q.z - p[2]) % 36 + 54) % 36 - 18;
      flakes.set(i, p[0] + x + Math.sin(e.t + q.w) * 0.3, p[1] + q.y, p[2] + z, q.w + e.t, { scale: calm ? Math.max(0, (e.secs - e.t) / 3) : 1 });
    });
    flakes.flush(FLAKES);
    const burst = (x, y, z, n, big) => { for (let i = 0; i < n && e.puffs.length < PUFFS; i++) { const a = c.rand() * TAU, v = c.rand() * big; e.puffs.push({ x, y, z, vx: Math.cos(a) * v, vy: 1 + c.rand() * big, vz: Math.sin(a) * v, t: 0.5 + c.rand() * 0.5, s: 0.6 + c.rand() * 1.1 }); } };
    // snowmen pop up round about, ahead by preference
    if (!calm && (e.next -= dt) <= 0 && e.men.length < MEN) {
      const a = c.heading + (c.rand() - 0.5) * 2.6, d = 7 + c.rand() * 11, x = p[0] + Math.sin(a) * d, z = p[2] + Math.cos(a) * d, y = floorAt(c, x, z, 5, 30);
      if (y !== null && Math.abs(y - p[1]) < 3) { e.men.push({ x, y, z, up: 0, wait: 0.9 + c.rand(), hat: [0xd5333f, 0x2a9a80, 0x8d5fd0, 0x4f63c8, 0xf2ac2e][e.men.length % 5] }); e.next = 1.1; } else e.next = 0.15;
    }
    let n = 0;
    for (let i = e.men.length - 1; i >= 0; i--) {
      const q = e.men[i]; q.up = Math.min(1, q.up + dt * 3); const dx = p[0] - q.x, dz = p[2] - q.z, d = Math.hypot(dx, dz);
      if (d > 42) { e.men.splice(i, 1); continue; }
      if (d < 0.95 && Math.abs(p[1] - q.y) < 1.8 && Math.hypot(sk.v[0], sk.v[2]) > 2 && sk.mode !== 'bail') {
        burst(q.x, q.y + 1, q.z, 16, 6); e.men.splice(i, 1); e.downs++; c.sound('boing', { speed: 7 }); c.event({ type: 'thud', p: [q.x, q.y + 1, q.z], size: 0.7 }); c.toast(e.downs === 1 ? 'Sorry, snowman' : `Snowmen: ${e.downs}`, 'check'); continue;
      }
      if (!calm && (q.wait -= dt) <= 0 && d > 3 && d < 24 && e.balls.length < BALLS) {
        q.wait = 1.7 + c.rand() * 1.4; const T = 0.55 + d / 26, lead = 0.6, tx = p[0] + sk.v[0] * T * lead + (c.rand() - 0.5) * 1.6, tz = p[2] + sk.v[2] * T * lead + (c.rand() - 0.5) * 1.6, ty = p[1] + 1;
        e.balls.push({ x: q.x, y: q.y + 1.5, z: q.z, vx: (tx - q.x) / T, vz: (tz - q.z) / T, vy: (ty - q.y - 1.5 + 0.5 * G * T * T) / T, t: 0 });
      }
      men.set(n++, q.x, q.y - (1 - q.up) * 1.9, q.z, Math.atan2(dx, dz), { tint: q.hat, roll: Math.sin(e.t * 4 + i) * 0.04 });
    }
    men.flush(n);
    n = 0;
    for (let i = e.balls.length - 1; i >= 0; i--) {
      const b = e.balls[i]; b.t += dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const dx = p[0] - b.x, dz = p[2] - b.z, dy = b.y - p[1];
      if (dx * dx + dz * dz < 0.45 && dy > -0.2 && dy < 1.9 && fair(sk)) {
        e.balls.splice(i, 1); e.hits++; burst(b.x, b.y, b.z, 6, 2.5); c.sound('splat'); c.shake(0.3);
        if (e.hits % 5 === 0) { slam(sk, b.x, b.z, 6, 5, 'snow', 8); c.toast('Snowed under', 'back'); } else { sk.v[0] += b.vx * 0.22; sk.v[2] += b.vz * 0.22; }
        continue;
      }
      const f = floorAt(c, b.x, b.z, 8, 40);
      if (b.t > 4 || f !== null && b.y < f + 0.1) { burst(b.x, Math.max(b.y, f ?? b.y), b.z, 4, 1.8); e.balls.splice(i, 1); continue; }
      balls.set(n++, b.x, b.y, b.z, 0);
    }
    balls.flush(n);
    n = 0;
    for (let i = e.puffs.length - 1; i >= 0; i--) {
      const q = e.puffs[i]; if ((q.t -= dt) <= 0) { e.puffs.splice(i, 1); continue; }
      q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; puffs.set(n++, q.x, q.y, q.z, 0, { scale: q.s * Math.min(1, q.t * 2) });
    }
    puffs.flush(n);
    if (!e.told && e.t > e.secs - 0.4) { e.told = true; c.toast(e.downs ? `${e.downs} snowmen flattened` : 'The snowmen win this one', 'check'); }
  },
});
