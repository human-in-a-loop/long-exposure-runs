// Builds the add-on places as somebody gets near and takes them down again once they are far behind, so that a phone only
// ever holds what is round about. Far off, each island is a cheap silhouette. See GUIDE.md for what a place may do.
import { Builder } from '../world/kit.js';
import { CollisionWorld } from '../core/collision.js';
import { PLACES, TROUBLES } from './registry.js';
import { islandGround, islandTerrain, onLand } from './terrain.js';
import { LANDS } from './lands.js';
import { isleRadius } from '../world/isle.js';
import { rng, TAU } from '../core/math.js';

/** Metres past a place's own radius at which it is built, and at which it is taken down again. */
const NEAR = { island: 600, sky: 500, deep: 320 }, SPARE = 250;

/** Where a place stands, from lands.js for islands or its own x, z, r otherwise. */
export const spotOf = (P) => (P.kind === 'island' ? LANDS.find((l) => l.id === P.id) : P);

/** What a place is handed while it is built. Coordinates are its own: (0, 0) is its middle, y is world height. */
export class Kit {
  constructor(P, far = false) {
    const S = spotOf(P); this.P = P; this.x = S.x; this.z = S.z; this.r = S.r; this.spot = S; this.far = far; this.rand = rng([...P.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991 + 1);
    this.bounces = []; this.boosts = []; this.updrafts = []; this.talks = []; this.secrets = []; this.lives = []; this.steps = []; this.meshes = []; this.disposers = []; this.ground = () => 0;
  }
  _w([x, y, z]) { return [x + this.x, y, z + this.z]; }
  /** Level the island's ground from a height function (see terrain.js). Returns ground(x, z). */
  island(height, opts) { this.ground = islandGround(this.spot, height, opts); return this.ground; }
  /** Draw that ground. */
  terrain(b, opts) { islandTerrain(b, this.spot, this.ground, this.far ? { ...opts, spokes: 44, rings: 9, solid: false } : opts); }
  /** Is (x, z) on the island, at least `inland` metres in from the beach? */
  onLand(x, z, inland = 4) { return onLand(this.spot, x, z, inland); }
  /** The shore's distance from the middle in direction a (radians, atan2(z, x)). */
  shore(a) { return isleRadius(this.spot, a); }
  /** n random spots on land, at least `inland` in, as [x, y, z]. keep(x, y, z) may refuse one. */
  scatter(n, { inland = 12, from = 0, keep } = {}) {
    const out = []; for (let i = 0; i < n * 8 && out.length < n; i++) {
      const a = this.rand() * TAU, d = from + Math.sqrt(this.rand()) * (this.shore(a) - inland - from), x = Math.cos(a) * d, z = Math.sin(a) * d, y = this.ground(x, z);
      if (d > from && (!keep || keep(x, y, z))) out.push([x, y, z]);
    }
    return out;
  }
  /** Step on it and up you go, at `power` m/s. */
  bounce({ p, r = 2, power = 16 }) { this.bounces.push({ p: this._w(p), r, power }); }
  /** A strip that shoves whatever crosses it along heading yaw (degrees), up to `speed` m/s. */
  boost({ p, r = 3, yaw = 0, speed = 28 }) { this.boosts.push({ p: this._w(p), r, yaw: yaw * Math.PI / 180, speed }); }
  /** A column of rising air: radius r, h metres tall from p, lifting at up to `power` m/s. Good under a parachute or a glider. */
  updraft({ p, r = 8, h = 60, power = 9 }) { this.updrafts.push({ p: this._w(p), r, h, power }); }
  /** Somebody to talk to: come close and slow and they say the next line. */
  talk({ p, name, lines, r = 2.6 }) { this.talks.push({ p: this._w(p), name, lines, r, at: 0, cool: 0 }); }
  /** A golden donut to find. Each needs an id of its own within the place. */
  secret(id, p) { this.secrets.push({ id: `${this.P.id}:${id}`, p: this._w(p) }); }
  /** Something to draw that the place made itself (a three.js Object3D, positions in world coordinates); disposed with it. */
  add(obj) { this.meshes.push(obj); return obj; }
  /** Called every drawn frame while the place stands: fn(dt, t, c). c: {eye, p (player, world), sk, night, game}. */
  onLife(fn) { this.lives.push(fn); }
  /** Called every physics step: fn(dt, c). c: {sk, p, toast, sound, kick}. */
  onStep(fn) { this.steps.push(fn); }
  onDispose(fn) { this.disposers.push(fn); }
}

export class Places {
  /**
   * world: the main CollisionWorld. host: { draw(chunks) -> remover, add(obj), remove(obj), glows(list) -> mesh, changed() }.
   * All of host may be left out (tests).
   */
  constructor(world, host = {}) {
    this.w = world; this.host = { draw: () => () => {}, add: () => {}, remove: () => {}, glows: () => null, changed: () => {}, ...host };
    this.built = new Map(); this.silhouettes = new Map(); this.baseGuides = world.guides || []; this.t = 0;
  }
  /** Draw every island's silhouette, and collect the places to travel to. */
  boot() { for (const P of PLACES) this._silhouette(P); }
  /** Spawns for the map, in world coordinates. */
  spawns() {
    const out = []; for (const P of PLACES) { const S = spotOf(P); for (const s of P.spawns || []) out.push({ id: s.id, name: s.name, desc: s.desc, isle: P.id, yaw: s.yaw || 0, p: [S.x + s.p[0], s.p[1], S.z + s.p[2]], pack: true }); }
    return out;
  }
  /** Places to go over the side into, in world coordinates. */
  dives() {
    const out = []; for (const P of PLACES) { const S = spotOf(P); for (const d of P.dives || []) out.push({ id: d.id, name: d.name, desc: d.desc, x: S.x + d.x, z: S.z + d.z, y: d.y, yaw: d.yaw || 0 }); }
    return out;
  }
  _silhouette(P) {
    if (this.silhouettes.has(P.id) || !P.far && !P.land) return;
    const b = new Builder(), S = spotOf(P), kit = new Kit(P, true); b.T = [S.x, 0, S.z];
    if (P.land) this._ground(P, b, kit);
    P.far?.(b, kit);
    if (b.triCount) this.silhouettes.set(P.id, this.host.draw(b.chunks(2000, 2000)));
  }
  /** An island's ground: land(k) says how high and what colour. */
  _ground(P, b, kit) { const L = P.land(kit); kit.island(L.height, { flats: L.flats, blend: L.blend }); kit.terrain(b, L); }
  _distance(P, x, z) { const S = spotOf(P); return Math.hypot(x - S.x, z - S.z) - S.r; }
  _start(P) {
    const b = new Builder(), S = spotOf(P), kit = new Kit(P); b.T = [S.x, 0, S.z]; const q = { P, kit, b, job: null };
    if (P.land) this._ground(P, b, kit);
    const out = P.build?.(b, kit); if (out && typeof out.next === 'function') q.job = out;
    this.built.set(P.id, q); return q;
  }
  /** Carry a long build on by one step, or to the end. True when there is nothing left to do. */
  _run(q, all) { if (!q.job) return true; do { if (q.job.next().done) { q.job = null; return true; } } while (all); return false; }
  /** Turn what was built into something solid and drawn. */
  _finish(q) {
    const { P, kit, b } = q; q.b = null;
    const w = new CollisionWorld(); w.setGeometry(b.collision()); this.w.extra.push(w); q.w = w; q.edges = b.edges; q.guides = b.guides; q.lifts = b.lifts; q.gaps = b.gaps;
    q.undraw = this.host.draw(b.chunks(128, 96)); q.glow = b.glows.length ? this.host.glows(b.glows) : null; if (q.glow) this.host.add(q.glow);
    for (const m of kit.meshes) this.host.add(m);
    q.ready = true; this.silhouettes.get(P.id)?.(); this.silhouettes.delete(P.id);
  }
  _drop(id) {
    const q = this.built.get(id); if (!q) return; this.built.delete(id); if (!q.ready) return;
    this.w.extra.splice(this.w.extra.indexOf(q.w), 1); q.undraw(); if (q.glow) { this.host.remove(q.glow); q.glow.geometry?.dispose(); q.glow.material?.dispose(); }
    for (const m of q.kit.meshes) { this.host.remove(m); m.traverse?.((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
    for (const f of q.kit.disposers) f();
    this._silhouette(q.P);
  }
  /** Somebody is at p. all: build everything in range this moment (after a jump there). True when anything changed. */
  update(p, all = false) {
    const x = p[0], z = p[2]; let changed = false;
    for (const [id, q] of this.built) if (this._distance(q.P, x, z) > NEAR[q.P.kind] + SPARE) { this._drop(id); changed = true; }
    const near = PLACES.filter((P) => !this.built.has(P.id) && this._distance(P, x, z) < NEAR[P.kind]).sort((a, b) => this._distance(a, x, z) - this._distance(b, x, z));
    if (all) {
      for (const P of near) this._start(P);
      for (const q of this.built.values()) if (!q.ready) { this._run(q, true); this._finish(q); changed = true; }
    } else {
      // one thing a frame: carry on whatever is half built, or else begin the nearest
      const busy = [...this.built.values()].find((q) => !q.ready);
      if (busy) { if (this._run(busy)) { this._finish(busy); changed = true; } }
      else if (near.length) this._start(near[0]);
    }
    if (changed) this._changed(); return changed;
  }
  _changed() {
    const up = [...this.built.values()].filter((q) => q.ready);
    this.w.setGuides?.(this.baseGuides.concat(up.flatMap((q) => q.guides)));
    this.lifts = up.flatMap((q) => q.lifts);
    this.gaps = up.flatMap((q) => q.gaps);
    this.host.changed();
  }
  /** The grind lines of every place that stands. */
  edges() { return [...this.built.values()].filter((q) => q.ready).flatMap((q) => q.edges); }
  /** Build one by name and leave it standing (tests and tools). */
  force(id) { if (!this.built.has(id)) { const q = this._start(PLACES.find((x) => x.id === id)); this._run(q, true); this._finish(q); this._changed(); } return this.built.get(id); }
  clear() { for (const id of [...this.built.keys()]) this._drop(id); this._changed(); }
  get count() { return this.built.size; }

  /**
   * One physics step for the skater: pads, strips, rising air. c: { sk, toast(text, icon), sound(name, o), kick(k), records, save() }.
   */
  step(dt, c) {
    const sk = c.sk, p = sk.p, v = sk.v, foot = sk.foot, veh = foot?.horse; this.t += dt;
    for (const q of this.built.values()) {
      if (!q.ready) continue; const K = q.kit;
      for (const s of K.steps) s(dt, c);
      for (const B of K.bounces) {
        if (Math.abs(p[1] - B.p[1]) > 1.6 || Math.hypot(p[0] - B.p[0], p[2] - B.p[2]) > B.r || sk.mode === 'bail' || veh || v[1] > B.power * 0.5) continue;
        if (foot) { v[1] = B.power; foot.air = 1e-3; foot.jumped = true; foot.peak = p[1]; } else sk._launch?.(false), v[1] = B.power, sk.sprung = B.power;
        c.sound?.('boing', { speed: B.power }); c.kick?.(0.25);
      }
      for (const B of K.boosts) {
        if (Math.abs(p[1] - B.p[1]) > 2.2 || Math.hypot(p[0] - B.p[0], p[2] - B.p[2]) > B.r || sk.mode === 'bail') continue;
        const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), along = v[0] * fx + v[2] * fz; if (along < B.speed) { const push = Math.min(B.speed - along, 60 * dt); v[0] += fx * push; v[2] += fz * push; if (!q.boosted || this.t - q.boosted > 1) { q.boosted = this.t; c.sound?.('lift'); } }
      }
      for (const U of K.updrafts) {
        const h = p[1] - U.p[1]; if (h < -1 || h > U.h || Math.hypot(p[0] - U.p[0], p[2] - U.p[2]) > U.r) continue;
        if (sk.mode === 'air' || veh?.kind === 'glider' || veh?.kind === 'balloon') { const want = U.power * (1 - h / U.h * 0.5); if (v[1] < want) v[1] += Math.min(want - v[1], 30 * dt); if (veh && foot.air <= 0) foot.air = 1e-3; }
      }
      for (const T of K.talks) {
        T.cool -= dt; if (T.cool > 0 || sk.speed > 4 || Math.abs(p[1] - T.p[1]) > 2 || Math.hypot(p[0] - T.p[0], p[2] - T.p[2]) > T.r) continue;
        c.say?.(T.name, T.lines[T.at++ % T.lines.length]); T.cool = 4.5;
      }
      for (const S of K.secrets) {
        if (c.records?.secrets?.[S.id] || Math.hypot(p[0] - S.p[0], p[1] + 0.9 - S.p[1], p[2] - S.p[2]) > (veh ? 4 : 2.2)) continue;
        c.found?.(S.id, S.p);
      }
    }
  }
  /** Every drawn frame: whatever the places animate. c: { eye, p, sk, night, game }. */
  frame(dt, t, c) { for (const q of this.built.values()) if (q.ready) for (const f of q.kit.lives) f(dt, t, c); }
  /** The golden donuts standing in built places, for drawing and counting. */
  secrets() { return [...this.built.values()].filter((q) => q.ready).flatMap((q) => q.kit.secrets); }
}
export { PLACES, TROUBLES };
