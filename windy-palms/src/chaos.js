// Trouble, at no particular time: a twister, a flying saucer, burning rocks, a rubber duck the size of a house, moon gravity,
// rockets on the board, rubber streets and drivers who have had enough. Usually one thing at a time, sometimes two.
import { TROUBLES } from './packs/registry.js';
import { clamp, damp, wrapPi } from './core/math.js';

/** Seconds of play before the first trouble, and between one lot and the next. */
export const FIRST = 16, EVERY = [13, 26];
export const TROUBLE = {
  twister: { title: 'Twister!', sub: 'Hold on to your hat', secs: 22 },
  ufo: { title: 'Visitors', sub: 'Do not stand under the saucer', secs: 30 },
  meteors: { title: 'Incoming', sub: 'Space rocks. Mind your head', secs: 12 },
  duck: { title: 'The Duck', sub: 'Very large, very pleased with itself', secs: 16 },
  moon: { title: 'Moon gravity', sub: 'Go on, jump', secs: 16 },
  rocket: { title: 'Rocket board', sub: 'Who strapped those on?', secs: 9 },
  bounce: { title: 'Rubber city', sub: 'Everything bounces', secs: 14 },
  riot: { title: 'Road rage', sub: 'The drivers have had enough', secs: 18 },
};
const HOP = 1.15, _h = {}, NO_HERD = { set() {}, flush() {}, mesh: { visible: false } };
/** Anything that can happen, by name: the ones here and the add-on packs'. */
const info = (id) => TROUBLE[id] || TROUBLES[id];
/** The add-on troubles that belong in a zone, besides its own. where: zone ids, or '*' for anywhere there is a zone. */
const packsIn = (zone) => Object.values(TROUBLES).filter((t) => t.where === '*' || t.where?.includes(zone.id)).map((t) => t.id);

export class Chaos {
  /** world: CollisionWorld; bounds: [x0, z0, x1, z1]; whales: the Whales, whose craters are shared. */
  constructor(world, { bounds = [-400, -520, 440, 440], whales = null, rand = Math.random } = {}) {
    this.w = world; this.bounds = bounds; this.whales = whales; this.rand = rand; this.now = []; this.events = []; this.bag = []; this.on = true; this.wait = FIRST; this.box = { kind: 'duck', horn: 0 };
  }
  has(id) { return this.now.some((e) => e.id === id); }
  get(id) { return this.now.find((e) => e.id === id); }
  _between([a, b]) { return a + (b - a) * this.rand(); }
  /** Out of a shuffled bag, so that everything gets its turn before anything comes back. */
  _pick() {
    if (!this.bag.length) { this.bag = Object.keys(TROUBLE).concat(Object.keys(TROUBLES)); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    return this.bag.pop();
  }
  /** Start this one, or whichever comes out of the bag. zone: where it belongs, if it started by itself; it stops when you leave. */
  start(id, zone = null) {
    id ||= this._pick(); if (!id || this.has(id) || !info(id)) return false; this.now.push({ id, t: 0, secs: info(id).secs, zone: zone?.id });
    this.events.push({ type: 'chaos', id, title: info(id).title, sub: info(id).sub, where: zone && zone.id !== 'city' ? zone.name : '' }); return true;
  }
  /** Where the player is now: a zone (core/zones.js), null out at sea, or left alone for anything anywhere. */
  moveTo(zone) {
    if (zone === this.zone) return; const fresh = this.zone !== undefined && zone && (zone.chaos.length || packsIn(zone).length); this.zone = zone; if (fresh) this.wait = Math.min(this.wait, 5);
    for (const e of this.now) if (e.zone && e.zone !== zone?.id) e.done = true;
  }
  /** One of the things that happen here. */
  _local() { const all = this.zone.chaos.concat(packsIn(this.zone)), list = all.filter((id) => !this.has(id)); return list[Math.floor(this.rand() * list.length)] || all[0]; }
  /** Everything off at once. */
  stop(sk) { for (const e of this.now) this._end(e, sk); this.now = []; if (sk) { sk.grav = 1; sk.bouncy = sk.boost = false; sk.beam = null; } }

  /** sk: the player's Skater; heading: the way the camera looks. */
  update(dt, sk, heading = 0) {
    if (dt <= 0) return;
    if (this.on && this.zone !== null && (this.wait -= dt) <= 0) {
      this.wait = this._between(EVERY); const Z = this.zone, one = () => { if (!Z) return this.start(); const id = this._local(); return !!id && this.start(id, Z); }; one(); if (this.rand() < 0.25) one(); }
    for (const e of this.now) { if (e.done) continue; e.t += dt; if (TROUBLES[e.id]) TROUBLES[e.id].update?.(this._c(e, sk, heading), dt); else this[`_${e.id}`]?.(e, dt, sk, heading); if (e.t >= e.secs) e.done = true; }
    if (this.now.some((e) => e.done)) { if (this.now.some((e) => e.done && e.id === 'ufo')) sk.beam = null; for (const e of this.now) if (e.done) this._end(e, sk); this.now = this.now.filter((e) => !e.done); }
    sk.grav = this.has('moon') ? 0.27 : 1; sk.bouncy = this.has('bounce'); sk.boost = this.has('rocket');
  }

  /** What an add-on trouble is handed: the event's own state (e), the skater, the ground, and the game's side (this.ctx). */
  _c(e, sk, heading = 0) {
    const game = this.ctx || {};
    return { toast: () => {}, sound: () => {}, shake: () => {}, add: (o) => o, ...game, e, sk, p: sk?.p, world: this.w, rand: this.rand, heading, bounds: this.zone?.box || this.bounds,
      ground: (x, z, or) => this._y(x, z, or), event: (ev) => this.events.push(ev), herd: (name, make, max = 16, opts) => game.herd?.(`${e.id}:${name}`, make, max, opts) || NO_HERD };
  }
  _end(e, sk) { const T = TROUBLES[e.id]; if (!T) return; const c = this._c(e, sk); T.end?.(c); c.cleared?.(e.id); }
  /** The height of whatever is on top at (x, z): roof, street or water. */
  _y(x, z, or) { const hit = this.w.raycast(x, 420, z, 0, -1, 0, 520, _h), wy = this.w.waterAt(x, z), y = Math.max(hit ? _h.y : -1e9, wy); return y > -1e3 ? y : or; }
  _in(x, i) { const B = this.zone?.box || this.bounds; return clamp(x, B[i] + 6, B[i + 2] - 6); }

  _twister(e, dt, sk, heading) {
    if (e.x === undefined) { const a = heading + (this.rand() - 0.5) * 1.1; e.x = this._in(sk.p[0] + Math.sin(a) * 55, 0); e.z = this._in(sk.p[2] + Math.cos(a) * 55, 1); e.y = e.to = this._y(e.x, e.z, sk.p[1]); e.again = 0; e.tick = 0; }
    const dx = e.x - sk.p[0], dz = e.z - sk.p[2], d = Math.hypot(dx, dz) || 1, a = Math.atan2(-dx, -dz) + Math.sin(e.t * 1.7) * 1.15, v = d < 4 ? 2 : 8;
    e.x = this._in(e.x + Math.sin(a) * v * dt, 0); e.z = this._in(e.z + Math.cos(a) * v * dt, 1); e.y += (e.to - e.y) * damp(3, dt);
    if ((e.tick -= dt) <= 0) { e.tick = 0.4; e.to = this._y(e.x, e.z, e.y); this.events.push({ type: 'smash', p: [e.x, e.y, e.z], size: 1 }); }
    const up = sk.p[1] - e.y; e.again -= dt;
    if (d < 6 && up > -4 && up < 55 && e.again <= 0 && !sk.beam) { const b = this.rand() * 6.283; e.again = 9; if (sk.fling(Math.sin(b) * 9, 44 + this.rand() * 16, Math.cos(b) * 9)) this.events.push({ type: 'swept', p: [...sk.p] }); }
    else if (d < 22 && up < 25 && sk.mode === 'ground') { sk.v[0] += dx / d * 7 * dt; sk.v[2] += dz / d * 7 * dt; }
    // whales that wander in go round again
    for (const f of this.whales?.list || []) if (f.state === 'swim' && (f.x - e.x) ** 2 + (f.z - e.z) ** 2 < 140) { f.state = 'fall'; f.vy = 28 + this.rand() * 16; f.t = 0; f.y = f.gy + 2; f.spin = (this.rand() - 0.5) * 7; }
  }

  _ufo(e, dt, sk, heading) {
    if (!e.stage) { const a = heading + (this.rand() < 0.5 ? 0.8 : -0.8); e.x = sk.p[0] + Math.sin(a) * 90; e.z = sk.p[2] + Math.cos(a) * 90; e.y = sk.p[1] + 55; e.stage = 'come'; e.s = 0; e.beam = 0; e.yaw = 0; }
    e.s += dt; e.yaw += dt * 2.4; const dx = sk.p[0] - e.x, dz = sk.p[2] - e.z, d = Math.hypot(dx, dz);
    const chase = (speed) => { if (d > 0.01) { const k = Math.min(d, speed * dt) / d; e.x += dx * k; e.z += dz * k; } };
    if (e.stage === 'come') {
      chase(40); e.y += (sk.p[1] + 17 - e.y) * damp(1.6, dt);
      if ((d < 3 && e.s > 1.5) || e.s > 9) { e.stage = 'beam'; e.s = 0; this.events.push({ type: 'beamOn', p: [e.x, e.y, e.z] }); }
    } else if (e.stage === 'beam') {
      e.beam = Math.min(1, e.beam + dt * 3); chase(4);
      if (d < 4.5 && !sk.high && sk.p[1] < e.y - 3 && e.s > 0.6 && sk.fling(0, 4, 0)) { sk.beam = { x: e.x, y: e.y - 5, z: e.z }; e.stage = 'lift'; e.s = 0; e.top = e.y + 230; this.events.push({ type: 'abducted', p: [...sk.p] }); }
      else if (e.s > 6.5) { e.stage = 'leave'; e.s = 0; }
    } else if (e.stage === 'lift') {
      e.beam = 1; e.y = Math.min(e.top, e.y + 46 * dt); if (sk.beam) { sk.beam.x = e.x; sk.beam.y = e.y - 5; sk.beam.z = e.z; }
      if (e.s > 5.8 || !sk.beam) {
        if (sk.beam) { sk.beam = null; sk.v[0] = (this.rand() - 0.5) * 18; sk.v[1] = 5; sk.v[2] = (this.rand() - 0.5) * 18; this.events.push({ type: 'dropped', p: [...sk.p] }); }
        e.stage = 'leave'; e.s = 0;
      }
    } else { e.beam = Math.max(0, e.beam - dt * 4); e.y += 48 * dt; e.x += 34 * dt; if (e.s > 2.5) e.done = true; }
  }

  _meteors(e, dt, sk, heading) {
    e.rocks ||= []; e.next ??= 0.7;
    if (e.t < 9 && (e.next -= dt) <= 0) {
      e.next = 0.25 + this.rand() * 0.4; const a = heading + (this.rand() - 0.5) * 2.4, d = 7 + this.rand() * 38, x = this._in(sk.p[0] + Math.sin(a) * d, 0), z = this._in(sk.p[2] + Math.cos(a) * d, 1), b = this.rand() * 6.283, size = 0.8 + this.rand() * 1.1;
      const y = this._y(x, z, sk.p[1]), from = [x + Math.sin(b) * 36, Math.max(y, sk.p[1]) + 85, z + Math.cos(b) * 36]; e.rocks.push({ x: from[0], y: from[1], z: from[2], from, to: [x, y, z], t: 0, size, trail: 0 });
    }
    for (const r of e.rocks) {
      r.t += dt; const k = Math.min(1, r.t / 1.5); r.x = r.from[0] + (r.to[0] - r.from[0]) * k; r.y = r.from[1] + (r.to[1] - r.from[1]) * k * k; r.z = r.from[2] + (r.to[2] - r.from[2]) * k;
      if ((r.trail -= dt) <= 0) { r.trail = 0.05; this.events.push({ type: 'flame', p: [r.x, r.y, r.z], size: r.size }); }
      if (k < 1) continue; r.hit = true; const [x, y, z] = r.to;
      this.events.push({ type: 'boom', p: [x, y, z], size: r.size }, { type: 'smash', p: [x, y, z], size: r.size }); if (this.w.waterAt(x, z) < y - 0.01) this.whales?.crater(x, y, z, 3.6 * r.size);
      const qx = sk.p[0] - x, qz = sk.p[2] - z, q = Math.hypot(qx, qz);
      if (sk.mode !== 'bail' && !sk.high && !(sk.guard > 0) && !sk.foot?.swim && q < 4.5 * r.size && Math.abs(sk.p[1] - y) < 6) { sk.v[0] = qx / (q || 1) * 11; sk.v[1] = 13; sk.v[2] = qz / (q || 1) * 11; sk._bail('meteor', 16); }
    }
    e.rocks = e.rocks.filter((r) => !r.hit); if (e.t > 9 && !e.rocks.length) e.done = true;
  }

  _duck(e, dt, sk, heading) {
    if (e.x === undefined) { const a = heading + (this.rand() < 0.5 ? 0.45 : -0.45); e.x = this._in(sk.p[0] + Math.sin(a) * 55, 0); e.z = this._in(sk.p[2] + Math.cos(a) * 55, 1); e.gy = e.to = this._y(e.x, e.z, sk.p[1]); e.y = e.gy; e.yaw = a + Math.PI; e.hop = 0; e.squash = 0; e.bored = 0; this.events.push({ type: 'quack', p: [e.x, e.y + 8, e.z] }); }
    // it comes to see you, overshoots, thinks about it and comes back
    const ox = sk.p[0] - e.x, oz = sk.p[2] - e.z, off = Math.hypot(ox, oz); e.bored = Math.max(0, e.bored - dt); if (off < 7) e.bored = 2.5;
    const want = e.bored ? e.yaw + Math.sin(e.t * 0.9) * 0.3 : Math.atan2(ox, oz); e.yaw = wrapPi(e.yaw + clamp(wrapPi(want - e.yaw), -1.4 * dt, 1.4 * dt));
    const pace = e.bored ? 9 : clamp(off * 0.6, 10, 17), vx = Math.sin(e.yaw) * pace, vz = Math.cos(e.yaw) * pace; e.x = this._in(e.x + vx * dt, 0); e.z = this._in(e.z + vz * dt, 1); e.vx = vx; e.vz = vz;
    e.hop += dt / HOP; e.gy += (e.to - e.gy) * damp(5, dt); e.squash = Math.max(0, e.squash - dt * 3);
    if (e.hop >= 1) {
      e.hop -= 1; e.squash = 1; e.to = e.gy = this._y(e.x, e.z, e.gy); const p = [e.x, e.gy, e.z];
      this.events.push({ type: 'thud', p, size: 1 }, { type: 'smash', p, size: 1.2 }, { type: 'quack', p }); if (this.w.waterAt(e.x, e.z) < e.gy - 0.01) this.whales?.crater(e.x, e.gy, e.z, 7);
      const qx = sk.p[0] - e.x, qz = sk.p[2] - e.z, q = Math.hypot(qx, qz);
      if (sk.mode !== 'bail' && !sk.high && !(sk.guard > 0) && !sk.foot?.swim && q < 6 && Math.abs(sk.p[1] - e.gy) < 8) { sk.v[0] = qx / (q || 1) * 10; sk.v[1] = 11; sk.v[2] = qz / (q || 1) * 10; sk._bail('duck', 16); }
    }
    e.y = e.gy + Math.sin(Math.PI * e.hop) * 9;
  }

  _rocket(e, dt, sk) {
    const o = sk.foot; if (o?.horse?.kind === 'car' && o.sp > 1) o.sp = Math.min(34, o.sp + 20 * dt);
    if ((e.puff = (e.puff || 0) - dt) <= 0 && sk.mode !== 'bail' && sk.speed > 2) { e.puff = 0.04; this.events.push({ type: 'exhaust', p: [sk.p[0] - sk.f[0] * sk.dir * 0.6, sk.p[1] + 0.15, sk.p[2] - sk.f[2] * sk.dir * 0.6] }); }
  }

  /** The duck is as solid as a duck that size should be. */
  boxes(list, p) {
    const e = this.get('duck'); if (!e || e.x === undefined || (e.x - p[0]) ** 2 + (e.z - p[2]) ** 2 > 3600) return;
    const b = this.box; b.x = e.x; b.y = e.y + 5; b.z = e.z; b.hx = 4.2; b.hy = 4.6; b.hz = 5.5; b.yaw = e.yaw; b.vx = e.vx; b.vz = e.vz; list.push(b);
  }

  /** The events since last asked. */
  drain() { const e = this.events; this.events = []; return e; }
}
