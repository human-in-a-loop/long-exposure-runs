// Shopping trolleys, loose. Hit one fast and you come off; catch one gently and you are in it, going wherever it goes.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { TAU, clamp, floorAt, fair, slam, ahead, off } from './tools.js';

const MAX = 18;
function trolley() {
  const s = new Shape({ gloss: 0.9, c: 0xe4eaf0 }), r = 0.026;
  const low = (x, z) => [x * 0.3, 0.52, z > 0 ? 0.44 : -0.4], high = (x, z) => [x * 0.44, 1.02, z > 0 ? 0.58 : -0.5];
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  C.forEach(([x, z], i) => { const [x2, z2] = C[(i + 1) % 4]; s.rod(low(x, z), low(x2, z2), r); s.rod(high(x, z), high(x2, z2), r * 1.3); s.rod(low(x, z), high(x, z), r);
    for (let k = 1; k < 4; k++) { const u = k / 4, mix = (a, b) => a.map((v, j) => v + (b[j] - v) * u); s.rod(mix(low(x, z), low(x2, z2)), mix(high(x, z), high(x2, z2)), r * 0.7); } });
  for (let k = 0; k <= 4; k++) { const x = -0.3 + 0.15 * k; s.rod([x, 0.52, -0.4], [x, 0.52, 0.44], r * 0.7); }
  for (const x of [-0.34, 0.34]) { s.rod([x, 0.52, -0.38], [x, 0.2, -0.46], r * 1.2); s.rod([x, 0.2, -0.46], [x * 0.85, 0.2, 0.46], r * 1.2); s.rod([x * 0.85, 0.2, 0.46], [x * 0.85, 0.52, 0.34], r * 1.2); s.rod([x * 1.29, 1.02, -0.5], [x * 1.29, 1.13, -0.68], r * 1.2); }
  s.with({ c: 0xe8333c }, () => s.box(-0.47, 1.1, -0.73, 0.47, 1.17, -0.66));
  s.with({ c: 0xe8333c }, () => s.box(-0.3, 0.8, 0.575, 0.3, 0.96, 0.6));
  s.with({ c: 0x26232b, gloss: 0.3 }, () => { for (const x of [-0.34, 0.34]) for (const z of [-0.46, 0.46]) s.at(x * (z > 0 ? 0.85 : 1), 0.1, z, { roll: Math.PI / 2 }, () => s.cyl(-0.035, 0.035, 0.1, 0.1, 8)); });
  return s;
}
const out = (c) => { const e = c.e; if (e.rider && c.sk.beam === e.beam) c.sk.beam = null; e.rider = null; e.beam = null; };

defineChaos({
  id: 'trolleys', title: 'Trolley Dash', sub: 'Every trolley in town, all at once', secs: 22, button: 'Loose the trolleys',
  where: ['city', 'spud', 'north', 'mesa', 'junk', 'neon', 'toy', 'lolly', 'petal', 'desert'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, herd = c.herd('carts', trolley, MAX, { crease: 30 });
    const send = (q) => {
      // from somewhere round about, aimed more or less at the player
      const [x, z] = ahead(c, 20, 34, 2.6), y = floorAt(c, x, z) ?? p[1], a = Math.atan2(p[0] + sk.v[0] - x, p[2] + sk.v[2] - z) + (c.rand() - 0.5) * 0.24, v = 7 + c.rand() * 6;
      Object.assign(q, { x, z, y, to: y, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 0, yaw: a, spin: (c.rand() - 0.5) * 0.8, look: c.rand() * 0.1, bump: 0, gx: 0, gz: 0, age: 0, dead: false });
      return q;
    };
    if (!e.list) { e.list = []; e.next = 0; e.cool = 0; e.rider = null; e.beam = null; e.rides = 0; c.toast('Trolleys!', 'down'); c.sound('crash', { speed: 8 }); }
    const ending = e.t > e.secs - 4.5;
    if (!ending && (e.next -= dt) <= 0 && e.list.length < MAX) { e.next = e.list.length < 9 ? 0.18 : 0.6; e.list.push(send({})); }
    e.cool -= dt;
    for (const q of e.list) {
      q.age += dt; q.bump -= dt;
      if ((q.look -= dt) <= 0) {
        q.look = 0.1; const y = floorAt(c, q.x, q.z, Math.max(4, q.y - p[1] + 2)); if (y !== null) q.to = y; else q.to = -1e9;
        // with somebody aboard it has just enough sense not to go off anything tall
        if (q === e.rider && y !== null && Math.abs(q.y - q.to) < 0.5) {
          const u = Math.max(1, Math.hypot(q.vx, q.vz)), ahead3 = floorAt(c, q.x + q.vx / u * 3, q.z + q.vz / u * 3, Math.max(4, q.y - p[1] + 2));
          if (ahead3 === null || y - ahead3 > 3) { q.vx = -q.vx; q.vz = -q.vz; q.spin = 6; q.x += q.vx * 0.05; q.z += q.vz * 0.05; }
        }
        // downhill is downhill
        const hx = floorAt(c, q.x + 1, q.z, Math.max(4, q.y - p[1] + 2)), hz = floorAt(c, q.x, q.z + 1, Math.max(4, q.y - p[1] + 2)); q.gx = hx === null || y === null || Math.abs(hx - y) > 0.8 ? 0 : hx - y; q.gz = hz === null || y === null || Math.abs(hz - y) > 0.8 ? 0 : hz - y;
      }
      const onFloor = q.y <= q.to + 0.05;
      if (onFloor) { q.vx -= q.gx * 9 * dt; q.vz -= q.gz * 9 * dt; q.vx *= 1 - 0.12 * dt; q.vz *= 1 - 0.12 * dt; }
      // they pull towards people, as trolleys do
      const tx = p[0] - q.x, tz = p[2] - q.z, near = Math.hypot(tx, tz);
      if (onFloor && !e.rider && q.bump <= 0 && near < 15 && near > 1 && (q.vx * tx + q.vz * tz) > 0) { const turn = Math.atan2(q.vz * tx - q.vx * tz, q.vx * tx + q.vz * tz), k = clamp(-turn, -0.9 * dt, 0.9 * dt), cs = Math.cos(k), sn = Math.sin(k), vx = q.vx; q.vx = vx * cs - q.vz * sn; q.vz = vx * sn + q.vz * cs; }
      const v = Math.hypot(q.vx, q.vz); if (v > 17) { q.vx *= 17 / v; q.vz *= 17 / v; }
      if (v > 0.5 && c.world.raycast(q.x, q.y + 0.6, q.z, q.vx / v, 0, q.vz / v, 0.8 + v * dt, {})) {
        q.vx *= -0.75; q.vz *= -0.75; const a = (c.rand() - 0.5) * 1.4, cs = Math.cos(a), sn = Math.sin(a), vx = q.vx; q.vx = vx * cs + q.vz * sn; q.vz = q.vz * cs - vx * sn; q.spin = (c.rand() - 0.5) * 9;
        if (off(c, q.x, q.z) < 30) c.sound('bonk', { kind: 'train' });
      } else { q.x += q.vx * dt; q.z += q.vz * dt; }
      q.vy -= 13 * dt; q.y += q.vy * dt;
      if (q.y <= q.to) { if (q.vy < -5) { q.vy *= -0.3; c.event({ type: 'thud', p: [q.x, q.to, q.z], size: 0.4 }); } else q.vy = 0; q.y = q.to; }
      else if (q.to - q.y > 0.05 && q.to - q.y < 0.7) { q.y = q.to; q.vy = 0; }
      // kerbs make them jump; every so often one takes off for no reason
      if (onFloor && q.vy === 0 && c.rand() < dt * 0.12) q.vy = 4.5;
      q.spin *= 1 - 0.9 * dt; q.yaw += q.spin * dt; if (v > 2) q.yaw += Math.atan2(Math.sin(Math.atan2(q.vx, q.vz) - q.yaw), Math.cos(Math.atan2(q.vx, q.vz) - q.yaw)) * Math.min(1, dt * 1.5);
      if (q !== e.rider && (off(c, q.x, q.z) > 55 || q.y < p[1] - 40 || (v < 1.2 && q.age > 6))) { if (ending) q.dead = true; else send(q); continue; }
      // meeting one
      const dx = p[0] - q.x, dz = p[2] - q.z, dy = p[1] - q.y;
      if (q !== e.rider && !e.rider && q.bump <= 0 && e.cool <= 0 && dx * dx + dz * dz < 0.8 && dy > -1 && dy < 1.5 && fair(sk) && !sk.beam) {
        const hard = Math.hypot(q.vx - sk.v[0], q.vz - sk.v[2]); q.bump = 1.2; c.sound('crash', { speed: hard }); c.event({ type: 'thud', p: [q.x, q.y, q.z], size: 0.6 });
        if ((hard > 11 || sk.mode === 'grind') && e.rides % 2 === 1) { slam(sk, q.x, q.z, 7, 7, 'trolley', 11); c.toast('Trolleyed', 'back'); e.rides++; e.cool = 2; q.vx *= -0.4; q.vz *= -0.4; }
        else if (sk.mode !== 'grind' && sk.fling(q.vx, 2.5, q.vz)) { sk.high = false; e.rider = q; e.beam = sk.beam = { x: q.x, y: q.y + 0.55, z: q.z }; q.ride = 2.6 + c.rand(); e.rides++; e.cool = 1; q.vy = 3; c.toast('All aboard!', 'skater'); }
      }
    }
    if (e.rider) {
      const q = e.rider, v = Math.hypot(q.vx, q.vz); q.ride -= dt;
      if (v < 9) { const k = 9 / Math.max(v, 0.5); if (v > 0.5) { q.vx *= k; q.vz *= k; } else { q.vx = Math.sin(q.yaw) * 9; q.vz = Math.cos(q.yaw) * 9; } }
      if (sk.beam !== e.beam || sk.mode !== 'air') out(c);
      else {
        e.beam.x = q.x + q.vx * 0.4; e.beam.y = q.y + 0.55; e.beam.z = q.z + q.vz * 0.4;         // lead it, as the follower lags behind
        // time to get out, but not while it is in mid air or half way down something tall (it hangs on for a bit)
        const floor = q.ride <= 0 ? floorAt(c, p[0] + q.vx, p[2] + q.vz, 2) : null, level = floor !== null && p[1] - floor < 2.5 && q.y - q.to < 0.3;
        if (q.ride <= 0 && (level || q.ride < -4)) {
          out(c); sk.v[0] = q.vx * 1.15; sk.v[1] = level ? 9 : 1; sk.v[2] = q.vz * 1.15; c.toast('Tipped out!', 'up'); c.sound('boing', { speed: 18 }); q.vx *= 0.3; q.vz *= 0.3; q.spin = 8; q.bump = 2; e.cool = 2;
        }
      }
    }
    e.list = e.list.filter((q) => !q.dead);
    let n = 0;
    for (const q of e.list) herd.set(n++, q.x, q.y, q.z, q.yaw, { scale: 1.25, roll: Math.abs(q.spin) > 3 ? Math.sin(q.age * 14) * 0.25 : 0, pitch: clamp(q.vy * 0.04, -0.3, 0.3), rate: 0, amp: 0 });
    herd.flush(n);
    if (ending && e.t > e.secs - 0.2) e.done = true;
  },
  end(c) { out(c); },
});
