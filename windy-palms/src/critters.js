// City wildlife: pigeons that burst into the air when you skate through them, gulls wheeling over the harbour, a few
// strays trotting about their business, cats pretending not to see you, and fireflies after dark.
import { Herd, Shape, PART } from './packs/herd.js';
import { LAMP } from './life/shape.js';

const TAU = Math.PI * 2;

/** A pigeon or a gull, about 0.34 m long at scale 1, facing +Z. Wings hinge at y 0.2. */
function bird({ body, wing, head, beak, legs }) {
  const s = new Shape({ gloss: 0.3 });
  s.with({ c: body }, () => { s.at(0, 0.17, 0, () => s.ball(0.075, 0.072, 0.13, 8, 5)); s.plate([[-0.1, 0.18], [-0.23, 0.17], [-0.22, 0.2], [-0.1, 0.21]], 0.07); });
  s.with({ part: PART.HEAD, c: head }, () => { s.at(0, 0.265, 0.1, () => s.ball(0.043, 0.045, 0.05, 8, 5)); s.at(0, 0.22, 0.085, () => s.ball(0.04, 0.055, 0.045, 7, 4)); });
  s.with({ part: PART.HEAD, c: beak }, () => s.box(-0.012, 0.25, 0.14, 0.012, 0.268, 0.19));
  s.with({ part: PART.HEAD, c: 0x1c1a22 }, () => { for (const x of [-0.042, 0.034]) s.box(x, 0.27, 0.11, x + 0.008, 0.285, 0.126); });
  for (const side of [-1, 1]) s.with({ part: PART.WING, c: wing }, () => { s.tri([side * 0.05, 0.2, 0.08], [side * 0.34, 0.205, -0.03], [side * 0.05, 0.2, -0.09]); s.tri([side * 0.05, 0.198, -0.09], [side * 0.34, 0.203, -0.03], [side * 0.05, 0.198, 0.08]); });
  s.with({ c: legs }, () => { for (const x of [-0.035, 0.022]) s.box(x, 0, 0.0, x + 0.013, 0.11, 0.015); });
  return s;
}
/** A four-legged friend, facing +Z: coat takes each copy's tint. */
function beast({ scale = 1, ears = 1, tail = 1 } = {}) {
  const s = new Shape({ gloss: 0.15 }), k = scale;
  s.with({ slot: 1 }, () => { s.body([[-0.3 * k, 0.12 * k, 0.3 * k, 0.55 * k], [0.24 * k, 0.14 * k, 0.28 * k, 0.58 * k]], { r: 0.08 * k }); });
  s.with({ part: PART.HEAD, slot: 1 }, () => { s.at(0, 0.66 * k, 0.34 * k, () => s.ball(0.13 * k, 0.12 * k, 0.13 * k, 8, 6)); s.box(-0.05 * k, 0.57 * k, 0.42 * k, 0.05 * k, 0.65 * k, 0.53 * k); });
  s.with({ part: PART.HEAD, c: 0x1c1a22 }, () => { s.box(-0.02 * k, 0.615 * k, 0.53 * k, 0.02 * k, 0.645 * k, 0.55 * k); for (const x of [-0.065, 0.035]) s.box(x * k, 0.68 * k, 0.44 * k, (x + 0.03) * k, 0.71 * k, 0.465 * k); });
  s.with({ part: PART.HEAD, slot: 1 }, () => { for (const x of [-0.11, 0.05]) s.box(x * k, 0.73 * k, 0.29 * k, (x + 0.06) * k, (0.73 + 0.1 * ears) * k, 0.34 * k); });
  for (const [x, z, part] of [[-0.09, 0.18, PART.LEG_A], [0.09, 0.18, PART.LEG_B], [-0.09, -0.22, PART.LEG_B], [0.09, -0.22, PART.LEG_A]]) s.with({ part, slot: 1 }, () => s.box((x - 0.035) * k, 0, (z - 0.035) * k, (x + 0.035) * k, 0.34 * k, (z + 0.035) * k));
  s.with({ part: PART.TAIL, slot: 1 }, () => s.rod([0, 0.5 * k, -0.3 * k], [0, (0.62 + 0.14 * tail) * k, -(0.46 + 0.04 * tail) * k], 0.03 * k));
  return s;
}
const firefly = () => { const s = new Shape({ lamp: LAMP.ALWAYS }); s.with({ c: 0xd9ff66 }, () => s.ball(0.03, 0.03, 0.03, 5, 3)); return s; };

/** Where the flocks feed: near these named places. */
const FLOCKS = [['chrome', 9, 4], ['chrome', -8, 10], ['lowend', 6, -6], ['pier', -5, 8], ['pier', 12, -4], ['riverwalk', 8, 2], ['deepdish', 6, 8], ['garage', -8, 6], ['bigshoulders-base', 8, -6], ['lstation', 0, 14], ['glazed', -6, 6], ['sandbar', 8, -4]];
const DOGS = [['chrome', [-10, -8], [8, -12]], ['pier', [4, -14], [-4, 18]], ['lowend', [-12, 2], [10, 12]], ['deepdish', [-10, -6], [-2, 14]], ['riverwalk', [-14, 4], [12, -3]], ['spud', [-6, 10], [14, 8]]];
const CATS = [['glazed', -4, -7], ['chrome', 3, 12], ['lowend', 9, 9], ['garage', 4, -9], ['riverwalk', -3, 6], ['north', -7, 3]];
const COATS = [0xc98e4a, 0x7a5236, 0xe8d8b8, 0x3a3640, 0xb0602e, 0xf4efe4];
/** Gulls wheel round these: [x, y, z, radius]. */
const GULLS = [[-430, 9, 225, 34], [-330, 22, -140, 26], [-355, 14, 70, 22], [-520, 16, 196, 30]];

export class Critters {
  /** game: main.js (world, spawns, audio, view). scene: where they are drawn. */
  constructor(game, scene, rand = Math.random) {
    this.g = game; this.rand = rand; this.seen = new Set(); this.t = 0; this.flocks = []; this.dogs = []; this.cats = []; this.gulls = []; this.flies = [];
    const spot = (id) => game.spawns?.find((s) => s.id === id);
    /** The floor at [right, ahead] of a named place, if it is a proper floor near the place's own height. */
    const floor = (id, r, a) => {
      const s = spot(id); if (!s) return null; const yaw = s.yaw * Math.PI / 180, fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const k of [1, 0.7, 0.45, -0.6]) { const x = s.p[0] - fz * r * k + fx * a * k, z = s.p[2] + fx * r * k + fz * a * k, h = {}; if (game.world.raycast(x, s.p[1] + 2.5, z, 0, -1, 0, 6, h) && h.ny > 0.92 && Math.abs(h.y - s.p[1]) < 0.8) return [x, h.y, z]; }
      return null;
    };
    for (const [id, r, a] of FLOCKS) {
      const c = floor(id, r, a); if (!c) continue;
      const birds = Array.from({ length: 6 + Math.floor(this.rand() * 4) }, () => { const t = this.rand() * TAU, d = Math.sqrt(this.rand()) * 1.9; return { x: c[0] + Math.cos(t) * d, y: c[1], z: c[2] + Math.sin(t) * d, yaw: this.rand() * TAU, v: [0, 0, 0], peck: this.rand() * 9, size: 1.15 + this.rand() * 0.3 }; });
      this.flocks.push({ c, birds, state: 'feed', for: 0 });
    }
    for (const [id, p, q] of DOGS) { const a = floor(id, ...p), b = floor(id, ...q); if (a && b) this.dogs.push({ a, b, at: this.rand(), dir: 1, pos: [...a], yaw: 0, rest: 0, coat: COATS[this.dogs.length % COATS.length] }); }
    for (const [id, r, a] of CATS) { const p = floor(id, r, a); if (p) this.cats.push({ home: p, pos: [...p], yaw: this.rand() * TAU, coat: COATS[(this.cats.length * 2 + 3) % COATS.length], run: 0 }); }
    for (const [x, y, z, r] of GULLS) for (let i = 0; i < 4; i++) this.gulls.push({ c: [x, y + i * 2.2, z], r: r * (0.55 + 0.2 * i), a: this.rand() * TAU, w: (0.22 + 0.08 * this.rand()) * (i % 2 ? 1 : -1), pos: [x, y, z], yaw: 0, flap: this.rand() * 9 });
    for (let i = 0; i < 48; i++) this.flies.push({ x: 0, y: 0, z: 0, seed: this.rand() * 100, set: false });
    if (!scene) return;
    const herd = (shape, max, opts) => { const h = new Herd(shape, Math.max(1, max), opts); h.mesh.frustumCulled = false; scene.add(h.mesh); return h; };
    this.pigeons = herd(bird({ body: 0x8d96a8, wing: 0x6e7690, head: 0x5d8f8a, beak: 0x3a3640, legs: 0xd9707c }), this.flocks.reduce((n, f) => n + f.birds.length, 0), { name: 'pigeons', wing: 0.2, neck: 0.04 });
    this.seabirds = herd(bird({ body: 0xf6f4ee, wing: 0xb9c2cf, head: 0xf6f4ee, beak: 0xf2ac2e, legs: 0xf2ac2e }), this.gulls.length, { name: 'gulls', wing: 0.2, neck: 0.2, double: true });
    this.hounds = herd(beast({ scale: 1, ears: 1, tail: 0 }), this.dogs.length, { name: 'dogs', hip: 0.34, tail: -0.3, neck: 0.6 });
    this.mogs = herd(beast({ scale: 0.55, ears: 1.2, tail: 2 }), this.cats.length, { name: 'cats', hip: 0.19, tail: -0.17, neck: 0.4 });
    this.glows = herd(firefly(), this.flies.length, { name: 'fireflies' });
  }

  _takeOff(f, from) {
    if (f.state === 'fly') return; f.state = 'fly'; f.for = 7 + this.rand() * 6;
    for (const b of f.birds) { const a = Math.atan2(b.x - from[0], b.z - from[2]) + (this.rand() - 0.5) * 1.4, s = 2 + this.rand() * 2.4; b.v = [Math.sin(a) * s, 3.6 + this.rand() * 2.4, Math.cos(a) * s]; b.turn = (this.rand() - 0.5) * 1.6; }
    this.g.audio?.event({ type: 'birds', p: f.c }, this.g.view);
  }
  _flocks(dt, p, speed, big) {
    for (const f of this.flocks) {
      const d = Math.hypot(p[0] - f.c[0], p[2] - f.c[2]), level = Math.abs(p[1] - f.c[1]) < 5;
      if (f.state === 'feed' && level && (d < 2.6 || d < 7 && speed > 3 || big && d < 14)) this._takeOff(f, p);
      if (f.state === 'fly') {
        if ((f.for -= dt) <= 0 && d > 6) f.state = 'land';
        for (const b of f.birds) {
          const c = Math.cos(b.turn * dt), s = Math.sin(b.turn * dt), vx = b.v[0] * c - b.v[2] * s, vz = b.v[0] * s + b.v[2] * c; b.v[0] = vx; b.v[2] = vz;
          const up = f.c[1] + 9 + b.size * 4; b.v[1] += ((b.y < up ? 1.6 : -0.6) - b.v[1]) * Math.min(1, dt * 1.6);
          // keep them over their patch: the further out, the harder they are pulled back
          const ox = b.x - f.c[0], oz = b.z - f.c[2], o = Math.hypot(ox, oz); if (o > 9) { b.v[0] -= ox / o * dt * 6; b.v[2] -= oz / o * dt * 6; }
          b.x += b.v[0] * dt; b.y = Math.max(f.c[1], b.y + b.v[1] * dt); b.z += b.v[2] * dt; b.yaw = Math.atan2(b.v[0], b.v[2]);
        }
      } else if (f.state === 'land') {
        let down = 0;
        for (const b of f.birds) {
          const tx = f.c[0] + Math.sin(b.peck * 7) * 1.6, tz = f.c[2] + Math.cos(b.peck * 5) * 1.6, dx = tx - b.x, dy = f.c[1] - b.y, dz = tz - b.z, l = Math.hypot(dx, dy, dz);
          if (l < 0.15) { b.x = tx; b.y = f.c[1]; b.z = tz; down++; continue; }
          const s = Math.min(l, dt * (2 + l * 0.8)); b.x += dx / l * s; b.y += dy / l * s; b.z += dz / l * s; b.yaw = Math.atan2(dx, dz);
        }
        if (down === f.birds.length) f.state = 'feed';
      } else for (const b of f.birds) {
        b.peck += dt; if (this.rand() < dt * 0.25) b.yaw += (this.rand() - 0.5) * 2.4;
        if ((b.peck % 4) < 1.2) { b.x += Math.sin(b.yaw) * 0.22 * dt; b.z += Math.cos(b.yaw) * 0.22 * dt; if (Math.hypot(b.x - f.c[0], b.z - f.c[2]) > 2.4) b.yaw = Math.atan2(f.c[0] - b.x, f.c[2] - b.z); }
      }
    }
  }
  _strays(dt, p, speed) {
    for (const q of this.dogs) {
      const near = Math.hypot(p[0] - q.pos[0], p[2] - q.pos[2]) < 3.5 && Math.abs(p[1] - q.pos[1]) < 2 && speed < 3;
      const len = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]) || 1;
      if (near) { q.rest = 1.5; q.yaw = Math.atan2(p[0] - q.pos[0], p[2] - q.pos[2]); continue; }
      if (q.rest > 0) { q.rest -= dt; continue; }
      q.at += q.dir * dt * 1.5 / len; if (q.at > 1 || q.at < 0) { q.at = Math.min(1, Math.max(0, q.at)); q.dir = -q.dir; q.rest = 2 + this.rand() * 4; }
      for (let i = 0; i < 3; i++) q.pos[i] = q.a[i] + (q.b[i] - q.a[i]) * q.at;
      q.yaw = Math.atan2((q.b[0] - q.a[0]) * q.dir, (q.b[2] - q.a[2]) * q.dir);
    }
    for (const c of this.cats) {
      const dx = p[0] - c.pos[0], dz = p[2] - c.pos[2], d = Math.hypot(dx, dz), level = Math.abs(p[1] - c.pos[1]) < 3;
      if (level && d < 3 && speed > 4 && c.run <= 0) { c.run = 1.2; c.yaw = Math.atan2(-dx, -dz) + (this.rand() - 0.5); }
      if (c.run > 0) { c.run -= dt; c.pos[0] += Math.sin(c.yaw) * 5 * dt; c.pos[2] += Math.cos(c.yaw) * 5 * dt; }
      else { const hx = c.home[0] - c.pos[0], hz = c.home[2] - c.pos[2], h = Math.hypot(hx, hz); if (h > 0.2 && d > 6) { c.yaw = Math.atan2(hx, hz); c.pos[0] += hx / h * 1.2 * dt; c.pos[2] += hz / h * 1.2 * dt; c.walk = true; } else { c.walk = false; if (level && d < 6) c.yaw = Math.atan2(dx, dz); } }
    }
  }
  _gulls(dt) {
    for (const g of this.gulls) {
      g.a += g.w * dt; g.flap += dt; const x = g.c[0] + Math.cos(g.a) * g.r, z = g.c[2] + Math.sin(g.a) * g.r, y = g.c[1] + Math.sin(g.a * 2.3 + g.r) * 1.6;
      g.pos = [x, y, z]; g.yaw = Math.atan2(-Math.sin(g.a) * g.w, Math.cos(g.a) * g.w);
    }
  }
  _fireflies(dt, p, night) {
    if (night < 0.6 || p[1] < -5 || p[1] > 60) { this.glowing = 0; return; }
    this.glowing = this.flies.length;
    for (const f of this.flies) {
      if (!f.set || Math.hypot(f.x - p[0], f.z - p[2]) > 30) {
        const a = this.rand() * TAU, d = 4 + this.rand() * 24, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d, h = {};
        if (!this.g.world.raycast(x, p[1] + 8, z, 0, -1, 0, 20, h)) { f.set = false; f.x = x; f.z = z; f.y = -100; continue; }
        f.set = true; f.x = x; f.z = z; f.ground = h.y; f.y = h.y + 0.5 + this.rand() * 1.6;
      }
      f.seed += dt; f.x += Math.sin(f.seed * 0.9) * 0.4 * dt; f.z += Math.cos(f.seed * 1.3) * 0.4 * dt; f.y += Math.sin(f.seed * 2.1) * 0.25 * dt;
    }
  }

  /** dt: seconds of play (0 paused). p: the player; speed; big: in something large (a car, a helicopter). eye: the camera. */
  update(dt, p, speed, big, night, eye) {
    this.t += dt;
    const far = (x, z) => Math.hypot(x - eye.x, z - eye.z) > 160;
    if (dt > 0) { this._flocks(dt, p, speed, big); this._strays(dt, p, speed); this._gulls(dt); this._fireflies(dt, p, night); }
    // who the player has met, for the passport
    const by = (q, r, up = 6) => Math.hypot(q[0] - p[0], q[2] - p[2]) < r && Math.abs(q[1] - p[1]) < up; this.seen.clear();
    if (this.flocks.some((f) => by(f.c, 8))) this.seen.add('pigeon'); if (this.gulls.some((q) => by(q.pos, 40, 30))) this.seen.add('gull');
    if (this.dogs.some((q) => by(q.pos, 6))) this.seen.add('dog'); if (this.cats.some((q) => by(q.pos, 6))) this.seen.add('cat'); if (this.glowing) this.seen.add('firefly');
    if (!this.pigeons) return;
    let n = 0;
    for (const f of this.flocks) { if (far(f.c[0], f.c[2])) continue; const flying = f.state !== 'feed'; for (const b of f.birds) {
      const peck = !flying && (b.peck % 4) > 2.4 ? -Math.max(0, Math.sin(b.peck * 9)) * 0.55 : 0;
      this.pigeons.set(n++, b.x, b.y, b.z, b.yaw, flying ? { scale: b.size, rate: 26, phase: b.peck * 3, amp: 1.2 } : { scale: b.size, rate: 0, phase: -Math.PI / 2, amp: 1.9, pitch: peck }); } }
    this.pigeons.flush(n);
    n = 0; for (const g of this.gulls) if (!far(g.pos[0], g.pos[2])) { const glide = (g.flap % 5) > 1.8; this.seabirds.set(n++, g.pos[0], g.pos[1], g.pos[2], g.yaw, { scale: 1.9, rate: glide ? 0 : 9, phase: glide ? 0.25 : g.flap, amp: glide ? 0.5 : 0.8, roll: g.w > 0 ? 0.25 : -0.25 }); }
    this.seabirds.flush(n);
    n = 0; for (const q of this.dogs) if (!far(q.pos[0], q.pos[2])) this.hounds.set(n++, q.pos[0], q.pos[1], q.pos[2], q.yaw, { rate: q.rest > 0 ? 9 : 10, amp: q.rest > 0 ? 0 : 0.9, tint: q.coat });
    this.hounds.flush(n);
    n = 0; for (const c of this.cats) if (!far(c.pos[0], c.pos[2])) this.mogs.set(n++, c.pos[0], c.pos[1], c.pos[2], c.yaw, { rate: c.run > 0 ? 16 : 7, amp: c.run > 0 ? 1.1 : c.walk ? 0.7 : 0.12, tint: c.coat });
    this.mogs.flush(n);
    n = 0; if (this.glowing) for (const f of this.flies) if (f.set) this.glows.set(n++, f.x, f.y, f.z, 0, { scale: 0.55 + 0.55 * Math.max(0, Math.sin(f.seed * 3)) });
    this.glows.flush(n);
  }
}
