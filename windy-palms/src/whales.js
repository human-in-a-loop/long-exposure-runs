// It occasionally rains whales. They flatten what they land on, then swim about in the street as if it were the bay.
import { peaceful } from './world/farsea.js';
import { clamp, damp, wrapPi } from './core/math.js';
import { Craters } from './core/crater.js';

/** Seconds of play before the first shower, between showers, and whales in one: sixty to ninety of them in about five seconds. CRATERS: most holes in the city at once. */
export const FIRST = 40, EVERY = [90, 150], MANY = [60, 90], MOST = 120, GIANTS = 2, CRATERS = 30;
const G = 13, WARNING = 1.6, REBUILD = 45, _h = {}, _a = {}, HOLES = [-460, -556, 466, 466];

export class Whales {
  /** world: CollisionWorld; chunks: the drawn city; bounds: [x0, z0, x1, z1] the whales stay inside. */
  constructor(world, { chunks = [], bounds = [-400, -520, 440, 440], rand = Math.random } = {}) {
    this.w = world; this.rand = rand; this.bounds = bounds; this.craters = new Craters(world, chunks);
    this.list = []; this.events = []; this.frame = 0; this.giants = 0; this.grav = 1; this.on = true; this.wait = FIRST; this.queue = 0; this.next = 0; this.id = 0;
  }
  _between([a, b]) { return a + (b - a) * this.rand(); }

  /** Where the player is now: a zone (core/zones.js) or null out at sea. A shower already falling is left to finish. */
  moveTo(zone, p) {
    if (zone !== this.zone) { this.zone = zone; this.here = !!zone?.whales; if (this.here) { this.every = zone.whales; this.wait = Math.min(this.wait, this.every[0] * 0.5); } }
    if (!this.queue && !this.list.length) this.bounds = zone?.box || [p[0] - 120, p[2] - 120, p[0] + 120, p[2] + 120];
  }
  /** Somebody (at p) has got to where the peace is: no more come, and none stays near them or over the Long Walk. */
  hush(p) { this.queue = 0; if (this.list.length) this.list = this.list.filter((f) => !peaceful(f.x, f.z) && Math.hypot(f.x - p[0], f.z - p[2]) > 60); }
  /** Start a shower now, unless one is on its way down already. */
  summon() {
    if (this.queue || this.list.some((f) => f.state === 'fall')) return false;
    this.queue = Math.round(this._between(MANY)); this.giants = GIANTS; this.first = true; this.next = WARNING; this.wait = this._between(this.every || EVERY); this.events.push({ type: 'whales' }); return true;
  }

  /** sk: the player's Skater; heading: the way the camera looks. */
  update(dt, sk, heading = 0) {
    if (dt <= 0) return;
    if (this.on && this.here !== false && !this.list.length && !this.queue && (this.wait -= dt) <= 0) this.summon();
    this.frame++; if (this.queue) this.next -= dt;
    for (let i = 0; i < 4 && this.queue && this.next <= 0; i++) { if (this.list.length < MOST && this._spawn(sk, heading)) { this.first = false; this.queue--; this.next += (0.3 + this.rand() * 0.55) / 10; } else this.next += 0.05; if (this.list.length >= MOST) this.queue = 0; }
    for (const f of this.list) { if (f.state === 'fall') this._fall(f, dt, sk); else if (f.state === 'swim') this._swim(f, dt, sk); else this._sink(f, dt); }
    if (this.list.some((f) => f.state === 'gone')) this.list = this.list.filter((f) => f.state !== 'gone');
    const C = this.craters; for (const c of C.list) c.age += dt;
    const old = C.list.find((c) => c.age > REBUILD && Math.hypot(sk.p[0] - c.x, sk.p[2] - c.z) > c.r + 8);
    if (old) { C.remove(old); if (!C.list.length) this.events.push({ type: 'rebuilt' }); }
  }

  /** A place for the next one: ahead of the camera, on something with the sky above it. */
  _spawn(sk, heading) {
    const p = sk.p, B = this.bounds, high = p[1] > 150, giant = this.giants > 0 && !this.first && (this.queue <= this.giants || this.rand() < 0.05), size = giant ? 2.3 + this.rand() * 0.9 : 0.6 + this.rand() * 0.7;
    for (let k = 0; k < 16; k++) {
      let x, z; if (!this.first && this.rand() < 0.3) { x = B[0] + 6 + this.rand() * (B[2] - B[0] - 12); z = B[1] + 6 + this.rand() * (B[3] - B[1] - 12); }      // three in ten fall anywhere in the city
      else { const a = heading + (this.rand() - 0.5) * (this.first ? 0.5 : 3), d = this.first ? 15 + this.rand() * 8 : 9 + this.rand() ** 1.4 * 80; x = clamp(p[0] + Math.sin(a) * d, B[0] + 6, B[2] - 6); z = clamp(p[2] + Math.cos(a) * d, B[1] + 6, B[3] - 6); }
      if (k < 8 && this.list.some((f) => f.state === 'fall' && (f.x - x) ** 2 + (f.z - z) ** 2 < 30)) continue;
      const wy = this.w.waterAt(x, z), hit = this.w.raycast(x, 2400, z, 0, -1, 0, 2500, _h); let gy = hit ? _h.y : -1e9; const wet = wy > gy; if (wet) gy = wy;
      if (gy < -50 || gy > 60 && Math.abs(gy - p[1]) > 10) continue;                  // not on top of a tower nobody is on
      if (k < 6 && Math.abs(gy - p[1]) > 14 && !high) continue;
      const y = high ? p[1] + 30 + this.rand() * 30 : Math.max(gy, p[1]) + 34 + this.rand() * 40;
      this.list.push({ id: ++this.id, state: 'fall', x, y, z, gy, wet, size, yaw: this.rand() * 6.283, want: 0, pitch: 0, roll: 0, spin: (this.rand() - 0.5) * 1.6, vy: -6, vx: 0, vz: 0, t: 0, life: 28 + this.rand() * 12, speed: 3.5 + this.rand() * 2.5, phase: -1.2, wag: this.rand() * 6, look: 0, spout: 1.5 + this.rand() * 3, above: false, hue: this.id % 5, cap: y - gy > 180 ? 55 : 34, box: null });
      if (giant) this.giants--;
      return true;
    }
    return false;
  }

  /** A hole in the city, unless there is one here already or there are too many to keep up with. */
  crater(x, y, z, r) {
    const C = this.craters; if (C.list.length >= CRATERS || C.list.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (r * 0.6) ** 2 && Math.abs(c.y - y) < 3)) return false; C.add(x, y, z, r); return true;
  }

  _fall(f, dt, sk) {
    f.t += dt; f.vy = Math.max(-f.cap, f.vy - G * this.grav * dt); f.y += f.vy * dt; f.yaw = wrapPi(f.yaw + f.spin * dt); f.pitch = Math.sin(f.t * 1.7) * 0.3 - 0.15; f.roll = Math.sin(f.t * 1.1 + f.id) * 0.35; f.wag += dt * 9;
    if (f.vy > 0 || f.y - 1.3 * f.size > f.gy) return;
    f.state = 'swim'; f.t = 0; f.y = f.gy; f.roll = 0; f.spin = 0; f.want = f.yaw; f.above = false;
    if (!f.wet && f.x > HOLES[0] && f.x < HOLES[2] && f.z > HOLES[1] && f.z < HOLES[3]) this.crater(f.x, f.gy, f.z, 7 * f.size);      // only the city's streets break
    this.events.push({ type: 'whale', p: [f.x, f.gy, f.z], size: f.size, wet: f.wet, id: f.id });
    this._knock(f, sk);
  }

  /** Anybody standing about where one comes down is sent flying. */
  _knock(f, sk) {
    if (!sk || sk.mode === 'bail' || sk.high || sk.guard > 0) return; const dx = sk.p[0] - f.x, dz = sk.p[2] - f.z, d = Math.hypot(dx, dz), up = sk.p[1] - f.gy;
    if (d > 3.8 * f.size + 1.5 || up > 6 || up < -3) return; const nx = d > 0.1 ? dx / d : 1, nz = d > 0.1 ? dz / d : 0;
    sk.v[0] = nx * 8; sk.v[1] = 7; sk.v[2] = nz * 8; if (sk.foot?.swim) return; sk._bail('whale', 16);
  }

  /** Is there room to carry on that way? */
  _clear(f, yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw), L = 4.6 * f.size + 2.5, x = f.x + s * L, z = f.z + c * L, B = this.bounds;
    if (x < B[0] || z < B[1] || x > B[2] || z > B[3]) return false;
    if (this.w.raycast(f.x, f.gy + 1.4, f.z, s, 0, c, L, _a)) return false;
    const wy = this.w.waterAt(x, z), hit = this.w.raycast(x, f.gy + 2.5, z, 0, -1, 0, 6, _h), y = Math.max(hit ? _h.y : -1e9, wy);
    return y > f.gy - 1.8 && y < f.gy + 1.1;
  }

  _swim(f, dt, sk) {
    f.t += dt; f.wag += dt * (3 + f.speed); const near = !sk || (f.x - sk.p[0]) ** 2 + (f.z - sk.p[2]) ** 2 < 6400;      // far ones think less often and keep quiet
    if ((f.look -= dt) <= 0) {
      f.look = near ? 0.25 : 0.7;
      if (!this._clear(f, f.want)) { const side = f.id % 2 ? 1 : -1; f.want = wrapPi(f.yaw + Math.PI); for (const t of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) if (this._clear(f, f.yaw + t * side)) { f.want = wrapPi(f.yaw + t * side); break; } }
      else if (this.rand() < 0.08) f.want = wrapPi(f.want + (this.rand() - 0.5) * 2);
    }
    const turn = clamp(wrapPi(f.want - f.yaw), -2 * dt, 2 * dt); f.yaw = wrapPi(f.yaw + turn); f.roll += (-turn / dt * 0.12 - f.roll) * damp(3, dt);
    const stuck = Math.abs(wrapPi(f.want - f.yaw)) > 1.5, v = f.speed * (stuck ? 0.15 : 1); f.vx = Math.sin(f.yaw) * v; f.vz = Math.cos(f.yaw) * v; f.x += f.vx * dt; f.z += f.vz * dt;
    // what is under us now: the street, the bay, or whatever is left of a skate park
    if (near || (this.frame + f.id) % 5 === 0) { const wy = this.w.waterAt(f.x, f.z), hit = this.w.raycast(f.x, f.gy + 2.5, f.z, 0, -1, 0, 8, _h), ground = hit ? _h.y : -1e9; if (hit || wy > -1e3) { f.wet = wy > ground; f.to = Math.max(ground, wy); } }
    if (f.to !== undefined) f.gy += (f.to - f.gy) * damp(8, dt);
    f.phase += dt * 1.9; const bob = Math.sin(f.phase) * 0.95 * f.size; f.y = f.gy + (f.wet ? -0.45 : 0.1) * f.size + bob; f.pitch = Math.cos(f.phase) * 0.3;
    const above = bob > 0; if (above !== f.above) { f.above = above; if (near) this.events.push({ type: 'whaleSplash', p: [f.x + Math.sin(f.yaw) * 2.5 * f.size, f.gy, f.z + Math.cos(f.yaw) * 2.5 * f.size], size: f.size, wet: f.wet, up: above }); }
    if ((f.spout -= dt) <= 0 && bob > 0.4 * f.size) { f.spout = 3 + this.rand() * 4; if (near) this.events.push({ type: 'spout', p: [f.x + Math.sin(f.yaw) * 2 * f.size, f.y + 1.4 * f.size, f.z + Math.cos(f.yaw) * 2 * f.size], size: f.size }); }
    if (f.t > f.life) { f.state = 'dive'; f.t = 0; this.events.push({ type: 'whaleSplash', p: [f.x, f.gy, f.z], size: f.size, wet: f.wet, up: false }); }
  }

  _sink(f, dt) { f.t += dt; f.wag += dt * 8; f.x += f.vx * dt; f.z += f.vz * dt; f.pitch = Math.max(-0.9, f.pitch - dt * 1.4); f.y -= (1 + f.t * 3) * dt; if (f.t > 1.8) f.state = 'gone'; }

  /** Solid backs for whoever rides into one or jumps on. Appends to the world's moving boxes. */
  boxes(list, p) {
    for (const f of this.list) {
      if (f.state !== 'swim' || (f.x - p[0]) ** 2 + (f.z - p[2]) ** 2 > 3600) continue; const b = f.box || (f.box = { kind: 'whale', ref: f, horn: 0 });
      b.x = f.x; b.y = f.y; b.z = f.z; b.hx = 1.2 * f.size; b.hy = 1.15 * f.size; b.hz = 4 * f.size; b.yaw = f.yaw; b.vx = f.vx; b.vz = f.vz; list.push(b);
    }
  }

  /** Everything else that moves and is under a landing: cars are crumpled, people and skaters thrown, parked things knocked askew. */
  flatten(e, { traffic, crowd, locals, rides } = {}) {
    const [x, y, z] = e.p, near = (qx, qy, qz, r) => (qx - x) ** 2 + (qz - z) ** 2 < r * r && Math.abs(qy - y) < 6, out = (qx, qz) => { const d = Math.hypot(qx - x, qz - z) || 1; return [(qx - x) / d, (qz - z) / d]; };
    for (const c of traffic?.cars || []) if (c.lane && near(c.x, c.y, c.z, 6.5 * e.size)) { c.smash = 16 + this.rand() * 8; c.askew = (this.rand() - 0.5) * 0.5; c.v = 0; }
    for (const q of crowd?.people || []) if (q.on && near(q.x, q.y, q.z, 9 * e.size)) { const [nx, nz] = out(q.x, q.z); q.vh = 6 + this.rand() * 3; q.hop = Math.max(q.hop, 0.1); q.tx += nx * 5; q.tz += nz * 5; q.safe = 4; }
    for (const l of locals?.list || []) { const s = l.sk; if (s && s.mode !== 'bail' && near(s.p[0], s.p[1], s.p[2], 4 * e.size + 2)) { const [nx, nz] = out(s.p[0], s.p[2]); s.v[0] = nx * 7; s.v[1] = 6; s.v[2] = nz * 7; s._bail('whale', 12); } }
    for (const h of rides?.list || []) if (!h.on && !(h.sky > 0) && near(h.p[0], h.p[1], h.p[2], 4.5 * e.size)) h.crush = 40;
  }

  /** The events since last asked. */
  drain() { const e = this.events; this.events = []; return e; }
}
