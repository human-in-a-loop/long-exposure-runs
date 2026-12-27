// Strike: ten pins the size of people stand up ahead and a ball the size of a garden shed comes rolling after you. Skate
// into the pins before it gets there, or let it do the work, but do not be in front of it.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { TAU, floorAt, fair, slam, off } from './tools.js';

export const R = 2.1, PINS = 10, SPEED = 11.5;
const _h = {};

function pin() {
  const s = new Shape({ gloss: 0.8 }), white = 0xf6f1e6;
  s.with({ c: white }, () => { s.cyl(0, 0.45, 0.34, 0.55, 12); s.cyl(0.45, 1.2, 0.55, 0.5, 12, { caps: false }); s.cyl(1.2, 1.75, 0.5, 0.24, 12, { caps: false }); s.cyl(1.75, 2.0, 0.24, 0.22, 12, { caps: false }); s.at(0, 2.28, 0, () => s.ball(0.36, 0.36, 0.36, 12, 8)); });
  s.with({ c: 0xff4f8b }, () => s.cyl(1.66, 1.78, 0.3, 0.27, 12, { caps: false }));
  s.with({ c: 0x25c0b7 }, () => s.cyl(1.84, 1.93, 0.265, 0.26, 12, { caps: false }));
  return s;
}
/** Centred on the origin, so that it can roll. */
function ball() {
  const s = new Shape({ gloss: 1.3 });
  s.with({ c: 0x6b3fc9 }, () => s.ball(R, R, R, 22, 16));
  for (const [a, b, c] of [[0.4, 0.9, 0.55], [2.6, 0.2, 0.4], [4.4, -0.7, 0.5], [1.5, -0.2, 0.35]]) s.with({ c: 0xb06ae8 }, () => s.at(Math.sin(a) * Math.cos(b) * R * 0.9, Math.sin(b) * R * 0.9, Math.cos(a) * Math.cos(b) * R * 0.9, () => s.ball(R * c, R * c * 0.8, R * c, 10, 8)));
  for (const [x, z] of [[-0.45, -0.25], [0.45, -0.25], [0, 0.5]]) s.with({ c: 0x17121c, gloss: 0.1 }, () => s.at(x, R - 0.05, z, () => s.ball(0.26, 0.12, 0.26, 10, 6)));
  return s;
}

/** How far you could roll from where you stand, going that way, before meeting a wall or a drop. */
function clear(c, a) {
  const [x, y, z] = c.p, sn = Math.sin(a), cs = Math.cos(a);
  let d = c.world.raycast(x, y + 1.1, z, sn, 0, cs, 48, _h) ? _h.t ?? Math.hypot(_h.x - x, _h.z - z) : 48;
  for (let k = 6; k <= d; k += 6) { const f = floorAt(c, x + sn * k, z + cs * k, 3, 30); if (f === null || Math.abs(f - y) > 1.6) return k - 6; }
  return d;
}

defineChaos({
  id: 'bowling', title: 'Strike!', sub: 'Ten pins ahead. One very large ball behind', secs: 17, button: 'Bowl yourself a strike',
  where: ['city', 'spud', 'north', 'moss', 'mesa', 'ember', 'frost', 'lolly', 'toy', 'junk', 'petal', 'dino', 'desert', 'shroom', 'neon'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const pins = c.herd('pins', pin, PINS, { hip: -9, neck: 99, tail: -99 }), balls = c.herd('ball', ball, 1, { hip: -99, neck: 99, tail: -99 });
    if (!e.pins) {
      let best = null; for (const turn of [0, 0.5, -0.5, 1.2, -1.2, Math.PI]) { const a = c.heading + turn, d = clear(c, a); if (!best || d > best.d + 4) best = { a, d }; if (d > 40) break; }
      const a = best.a, sn = Math.sin(a), cs = Math.cos(a), at = Math.max(12, Math.min(30, best.d - 9));
      e.a = a; e.pins = [];
      for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
        const along = at + row * 2.0, side = (i - row / 2) * 2.0, x = p[0] + sn * along + cs * side, z = p[2] + cs * along - sn * side, y = floorAt(c, x, z, 3, 30);
        if (y !== null && Math.abs(y - p[1]) < 2.5) e.pins.push({ x, y, z, vx: 0, vy: 0, vz: 0, tilt: 0, turn: 0, down: false, wob: c.rand() * TAU });
      }
      e.ball = { x: p[0] - sn * 26, z: p[2] - cs * 26, y: (floorAt(c, p[0] - sn * 26, p[2] - cs * 26, 6, 40) ?? p[1]) + R, a, roll: 0, wait: 1.6, far: 0, hit: false };
      e.to = [p[0] + sn * (at + 3), p[2] + cs * (at + 3)]; e.downs = 0; e.said = false; e.rumble = 0;
      c.toast('Strike!', 'trick'); c.sound('horn');
    }
    const b = e.ball, knock = (q, vx, vz, up) => {
      if (q.down) return; q.down = true; q.vx = vx + (c.rand() - 0.5) * 3; q.vz = vz + (c.rand() - 0.5) * 3; q.vy = up + c.rand() * 3; q.turn = Math.atan2(q.vx, q.vz); e.downs++;
      c.sound('boing', { speed: 4 + c.rand() * 8 }); c.event({ type: 'thud', p: [q.x, q.y, q.z], size: 0.6 });
    };
    // the ball: heads for you until it has gone by, then for the middle of the pins
    if ((b.wait -= dt) <= 0) {
      const gone = (b.x - p[0]) * Math.sin(e.a) + (b.z - p[2]) * Math.cos(e.a);
      const [tx, tz] = gone < -3 ? [p[0], p[2]] : e.to, want = Math.atan2(tx - b.x, tz - b.z), d = ((want - b.a + 3 * Math.PI) % TAU) - Math.PI;
      if (Math.hypot(tx - b.x, tz - b.z) > 4) b.a += Math.max(-0.9 * dt, Math.min(0.9 * dt, d));
      b.x += Math.sin(b.a) * SPEED * dt; b.z += Math.cos(b.a) * SPEED * dt; b.roll += SPEED * dt / R; b.far += SPEED * dt;
      const f = floorAt(c, b.x, b.z, 8, 60); if (f !== null) b.y += (f + R - b.y) * Math.min(1, dt * 8);
      if ((e.rumble -= dt) <= 0 && off(c, b.x, b.z) < 30) { e.rumble = 0.25; c.shake(0.12 * (1 - off(c, b.x, b.z) / 30)); c.event({ type: 'thud', p: [b.x, b.y - R, b.z], size: 0.4 }); }
      const dx = p[0] - b.x, dz = p[2] - b.z;
      if (!b.hit && dx * dx + dz * dz < (R + 0.3) ** 2 && p[1] < b.y + R - 0.2 && p[1] > b.y - R - 1 && fair(sk)) { b.hit = true; slam(sk, b.x, b.z, 10, 10, 'bowling', 12); c.toast('Bowled over', 'back'); c.shake(1); }
      for (const q of e.pins) if (!q.down && (q.x - b.x) ** 2 + (q.z - b.z) ** 2 < (R + 0.5) ** 2) knock(q, Math.sin(b.a) * SPEED * 0.8 + (q.x - b.x) * 3, Math.cos(b.a) * SPEED * 0.8 + (q.z - b.z) * 3, 5);
    }
    // you, and pins that are already flying, knock the standing ones over
    const sp = Math.hypot(sk.v[0], sk.v[2]);
    for (const q of e.pins) {
      if (!q.down && sp > 2.5 && (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2 < 1 && Math.abs(p[1] - q.y) < 2.2 && sk.mode !== 'bail') knock(q, sk.v[0] * 0.9, sk.v[2] * 0.9, 3);
      if (!q.down) for (const o of e.pins) if (o.down && Math.hypot(o.vx, o.vz) > 4 && (q.x - o.x) ** 2 + (q.z - o.z) ** 2 < 1.6 && Math.abs(q.y - o.y) < 1.5) { knock(q, o.vx * 0.7, o.vz * 0.7, 2); break; }
      if (q.down) {
        q.vy -= 16 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.tilt = Math.min(Math.PI / 2, q.tilt + dt * 7);
        const f = floorAt(c, q.x, q.z, 6, 40); if (f !== null && q.y < f + 0.45 * Math.sin(q.tilt)) { q.y = f + 0.45 * Math.sin(q.tilt); q.vy = q.vy < -3 ? -q.vy * 0.35 : 0; const k = Math.max(0, 1 - dt * 3); q.vx *= k; q.vz *= k; }
      }
    }
    let n = 0; for (const q of e.pins) pins.set(n++, q.x, q.y, q.z, q.down ? q.turn : 0, { pitch: q.tilt, roll: q.down ? 0 : Math.sin(e.t * 3 + q.wob) * 0.012, scale: 1.05 });
    pins.flush(n);
    if (b.far > 0 && b.far < 100) { balls.set(0, b.x, b.y, b.z, b.a, { pitch: b.roll }); balls.flush(1); } else balls.flush(0);
    const all = e.pins.length;
    if (!e.said && all && (e.downs === all || b.far > 75)) {
      e.said = true; e.secs = Math.min(e.secs, e.t + 3.5);
      if (e.downs === all) { c.toast('STRIKE!', 'trick'); c.sound('cheer'); c.game?.fx?.party?.(c.game.view); } else c.toast(`${e.downs} of ${all}. Spare some for later`, 'trick');
    }
  },
});
