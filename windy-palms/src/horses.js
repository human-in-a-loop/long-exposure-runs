// The horses of Windy Palms: where they stand, what they do while they wait, and how they are drawn, ridden or not.
import { herd } from './life/horse.js';
import { gait } from './core/ride.js';
import { ISLES } from './world/isle.js';
import { clamp01, damp, TAU } from './core/math.js';

const MESA = ISLES.find((I) => I.id === 'mesa');
/** id, name, where it waits [x, y, z, yaw in degrees], coat, mane, socks and blaze, size. */
export const HORSES = [
  { id: 'biscuit', name: 'Biscuit', at: [-57.1, 104, -447.6, 215], coat: 0xd49a52, mane: 0xfff0d2, sock: 0xfff6e8 },
  { id: 'taffy', name: 'Taffy', at: [-314, 0, -128, 200], coat: 0xc98d84, mane: 0x7c4a50, sock: 0xfff6e8 },
  { id: 'captain', name: 'Captain', at: [-335, 0, 50, 300], coat: 0xb8b4ba, mane: 0x5d5866, sock: 0xe9e5e3 },
  { id: 'pickles', name: 'Pickles', at: [-270, 0.15, 225, 90], coat: 0x8a4726, mane: 0x2a1c1c, sock: 0x2a1c1c },
  { id: 'mustard', name: 'Mustard', at: [-129, 0, 177, 0], coat: 0xe0b063, mane: 0x3a2622, sock: 0x3a2622 },
  { id: 'nickel', name: 'Nickel', at: [-89, 0, 71, 120], coat: 0xefe7dc, mane: 0xcfc6bd, sock: 0xffffff },
  { id: 'duchess', name: 'Duchess', at: [66, 0.15, 50, 180], coat: 0x35303a, mane: 0x18151b, sock: 0xfff6e8 },
  { id: 'cobbler', name: 'Cobbler', at: [-50, 0.15, -60, 60], coat: 0xa9502a, mane: 0xd08a4a, sock: 0xfff6e8 },
  { id: 'turbo', name: 'Turbo', at: [53, 86, -412, 210], coat: 0x6b3524, mane: 0x1f1716, sock: 0xfff6e8 },
  { id: 'gouda', name: 'Gouda', at: [267, 0, 249, 240], coat: 0xe6b96e, mane: 0xfff4da, sock: 0xfff6e8 },
  { id: 'professor', name: 'Professor', at: [367, 50, 332, 290], coat: 0x9b9aa3, mane: 0xe8e4e0, sock: 0x4a4652 },
  // Red Kite Mesa's wild ones: nobody's, until somebody stays on
  ...[['Tumbleweed', -82, -228, 0xc98a52, 0x3a2622], ['Hellfire', -64, -240, 0x8f2f22, 0x1f1716], ['Old Scratch', -76, -250, 0x2d2830, 0xb8b4ba], ['Sidewinder', 188, 132, 0xe0c59a, 0x6b4a32], ['Mirage', 200, 120, 0xf2ece2, 0xc9a267], ['Dust Devil', -170, 128, 0xa8603a, 0xf0e2bc], ['Thunder Egg', 120, -88, 0x5d5866, 0x18151b]]
    .map(([name, x, z, coat, mane], i) => ({ id: `wild${i}`, name, at: [MESA.x + x, 40, MESA.z + z, (i * 97) % 360], coat, mane, sock: coat, wild: true })),
];
const FAR = 190, STRAY = 70, ROAM = 46;

export class Horses {
  /** life: draws them along with everything else that moves. */
  constructor(world, life) {
    this.w = world; this.life = life; this.batch = herd(HORSES.length); this.t = 0; this.home = new Map();
    /** What the skater can get on. */
    this.list = HORSES.map((h, i) => { const q = { ...h, p: h.wild ? this._down(h.at) : this._ground(h.at), yaw: h.at[3] * Math.PI / 180, graze: 0.5, ph: 0, amp: 0, run: 0, tuck: 0, tilt: 0, seed: i * 2.7, hand: 0 }; this.home.set(q.id, { p: [...q.p], yaw: q.yaw }); return q; });
    life?.r?.scene?.add(this.batch.mesh); if (life) life.stable = this;
  }
  _ground([x, y, z]) { return this.w.raycast(x, y + 1.5, z, 0, -1, 0, 5, _h) ? [x, _h.y, z] : [x, y, z]; }
  _down([x, y, z]) { return this.w.raycast(x, y + 40, z, 0, -1, 0, 90, _h) ? [x, _h.y, z] : [x, y, z]; }
  get(id) { return this.list.find((h) => h.id === id); }
  /** A wild horse left alone ambles about its range, and takes off if anyone comes at it in a hurry. */
  _wander(h, dt, v) {
    const home = this.home.get(h.id).p, dx = h.p[0] - v.p[0], dz = h.p[2] - v.p[2], d = Math.hypot(dx, dz);
    if (d > 320) return 0;
    h.wait = (h.wait ?? h.seed % 4) - dt; h.bolt = Math.max(0, (h.bolt || 0) - dt);
    if (d < 13 && Math.hypot(v.v[0], v.v[2]) > 4.5 && h.bolt <= 0) { h.bolt = 1.6; h.head = Math.atan2(dx, dz); }
    if (h.wait <= 0 && h.bolt <= 0) { h.wait = 3 + (h.seed * 7 + this.t) % 6; h.stroll = !h.stroll; h.head = (h.seed * 13 + this.t * 2.3) % TAU; }
    let speed = h.bolt > 0 ? 8.5 : h.stroll && d > 4.5 ? 1.3 : 0;
    if (!speed) return 0;
    // never off its range: turn for home at the edge of it
    if (Math.hypot(h.p[0] - home[0], h.p[2] - home[2]) > ROAM) h.head = Math.atan2(home[0] - h.p[0], home[2] - h.p[2]);
    h.yaw += Math.atan2(Math.sin((h.head ?? h.yaw) - h.yaw), Math.cos((h.head ?? h.yaw) - h.yaw)) * damp(3, dt);
    const x = h.p[0] + Math.sin(h.yaw) * speed * dt, z = h.p[2] + Math.cos(h.yaw) * speed * dt;
    if (this.w.raycast(x, h.p[1] + 1.4, z, 0, -1, 0, 3.4, _h) && _h.ny > 0.75 && !this.w.sphere(x, _h.y + 1.1, z, 0.55, _s)) { h.p[0] = x; h.p[1] = _h.y; h.p[2] = z; } else { h.head = h.yaw + 2.4; speed = 0; }
    return speed;
  }
  /** Nearest one that is not being ridden. */
  nearest(p, not) { let best = null, d = Infinity; for (const h of this.list) { if (h.id === not) continue; const q = (h.p[0] - p[0]) ** 2 + (h.p[2] - p[2]) ** 2; if (q < d) { d = q; best = h; } } return best; }
  /** Beside a horse, facing it. */
  beside(h) { for (const [a, r] of [[Math.PI / 2, 2], [-Math.PI / 2, 2], [0.8, 2.6], [-0.8, 2.6], [2.4, 2.6], [-2.4, 2.6]]) { const y = h.yaw + a, x = h.p[0] + Math.sin(y) * r, z = h.p[2] + Math.cos(y) * r; if (this.w.raycast(x, h.p[1] + 1, z, 0, -1, 0, 1.6, _h) && _h.ny > 0.9 && !this.w.sphere(x, h.p[1] + 1, z, 0.4, _s)) return { p: [x, _h.y, z], yaw: y + Math.PI }; } return { p: [...h.p], yaw: h.yaw }; }
  /** A horse left somewhere finds its own way home once nobody is looking. */
  stray(v) { for (const h of this.list) { const o = this.home.get(h.id); if (h.id === v.mount || (h.p[0] === o.p[0] && h.p[2] === o.p[2]) || h.wild && Math.hypot(h.p[0] - o.p[0], h.p[2] - o.p[2]) < ROAM + 24) continue; const d = Math.hypot(h.p[0] - v.p[0], h.p[2] - v.p[2]), e = Math.hypot(o.p[0] - v.p[0], o.p[2] - v.p[2]); if (d > STRAY && e > STRAY) { h.p = [...o.p]; h.yaw = o.yaw; } } }

  /** dt 0 while paused. v: the view being drawn. where(h): place in an instant replay, or nothing for the present. */
  update(dt, v, where) {
    this.t += dt; if (dt > 0 && !where) this.stray(v); for (const h of this.list) {
      const on = v.mode === 'foot' && v.mount === h.id, k = (r) => damp(r, dt); h.on = on;
      if (on) { const g = gait(v.pace, v.walk), air = v.footAir > 0.04; h.x = v.p[0]; h.y = v.p[1]; h.z = v.p[2]; h.dir = Math.atan2(v.f[0], v.f[2]); h.ph = v.walk * TAU; h.run = g.run; h.amp += ((air ? 0.35 : g.on) - h.amp) * k(14); h.bob = air ? 0 : g.bob; h.rock = air ? 0 : g.rock; h.tuck += ((air ? 1 : 0) - h.tuck) * k(air ? 11 : 15); h.tilt = Math.atan2(v.f[1], Math.hypot(v.f[0], v.f[2])); h.graze += (0 - h.graze) * k(6); h.hand += (1 - h.hand) * k(8); }
      else { const gone = h.wild && dt > 0 && !where ? this._wander(h, dt, v) : 0; if (gone) { const g = gait(gone, h.walk = ((h.walk || 0) + dt * gone / (gone > 5 ? 4.2 : 1.9)) % 1); h.ph = h.walk * TAU; h.amp += (g.on - h.amp) * k(10); h.run += (g.run - h.run) * k(10); h.bob = g.bob; h.rock = g.rock; h.x = h.p[0]; h.y = h.p[1]; h.z = h.p[2]; h.dir = h.yaw; h.graze += (0 - h.graze) * k(5); continue; } const q = where?.(h) || h, look = Math.hypot(q.p[0] - v.p[0], q.p[2] - v.p[2]) < 7; h.x = q.p[0]; h.y = q.p[1]; h.z = q.p[2]; h.dir = q.yaw; h.amp += (0 - h.amp) * k(8); h.run += (0 - h.run) * k(8); h.bob = h.rock = 0; h.tuck += (0 - h.tuck) * k(12); h.tilt += (0 - h.tilt) * k(8); const c = (this.t + h.seed * 5) % 19; h.graze += ((c < 11 && !look ? 1 : 0) - h.graze) * k(1.6); h.hand = 0; const wy = this.w.waterAt(h.x, h.z); if (wy > h.y + 0.3) h.y = wy - 1.28 + Math.sin(this.t * 1.6 + h.seed) * 0.03; }
    }
  }
  draw(seen, eye, shadow) {
    const D = this.batch.data; let n = 0; for (const h of this.list) {
      if (h.x === undefined) continue; const d = Math.hypot(h.x - eye.x, h.z - eye.z), fade = clamp01((FAR - d) / 14); if (fade <= 0 || !seen(h.x, h.z, 2.5)) continue; const i = n++ * 4;
      D.iPos[i] = h.x; D.iPos[i + 1] = h.y; D.iPos[i + 2] = h.z; D.iPos[i + 3] = h.dir; D.iMove[i] = h.ph; D.iMove[i + 1] = h.amp; D.iMove[i + 2] = h.run; D.iMove[i + 3] = h.tuck; D.iPose[i] = h.bob; D.iPose[i + 1] = h.rock; D.iPose[i + 2] = h.graze; D.iPose[i + 3] = h.on ? 1.78 + h.bob : 0; D.iTilt[i] = Math.cos(h.tilt); D.iTilt[i + 1] = Math.sin(h.tilt); D.iTilt[i + 2] = fade; D.iTilt[i + 3] = 0;
      dye(D.iC1, i, h.coat); dye(D.iC2, i, h.mane); dye(D.iC3, i, h.sock); if (d < 110) { const up = this.w.raycast(h.x, h.y + 0.5, h.z, 0, -1, 0, 9, _h) ? h.y - _h.y : 0; if (_h.ny > 0.9) shadow(h.x, h.y - up + 0.012, h.z, h.dir, 0.3 * fade, 0.95 * fade, 1.35 + up, 0); }
    } this.batch.flush(n);
  }
}
const dye = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; }, _h = {}, _s = {};
