// People out and about. Some stroll along clear stretches of pavement, the rest stand where the skating is, with a phone, an ice cream or a dog.
// They stare, film, hop out of the way and cheer a good landing.
import { rng, TAU, clamp, wrapPi } from '../core/math.js';
import { G } from '../core/physics.js';
import { FLYERS } from './sky.js';
import { findWays, findStands, startLanes } from './spots.js';
import { makePeople, stranger, drawPerson, gesture, PROP } from './people.js';
import { Dogs } from './dogs.js';

export const PEOPLE = 46;
const FAR = 94, WALKERS = 0.36, OWNERS = [4, 9, 15, 20, 26, 31, 37, 42];

export class Crowd {
  /** data: what buildWorld returned; only its start points, gaps, edges and guide lines are read. */
  constructor(world, groundAt, data = {}) {
    const spawns = (data.spawns || []).filter((s) => !s.isle), R = this.r = rng(404), keep = startLanes(spawns); data = { ...data, spawns }; this.w = world; this.ground = groundAt; this.ways = findWays(world, groundAt, keep); this.stands = findStands({ ...data, world }, keep); this.events = null; this.posts = []; this.last = [1e9, 0]; this.turn = 0; this.t = 0; this.hit = {};
    for (const w of this.ways) for (let s = 3; s < w.len; s += 7) this.posts.push({ w, s, x: w.ax + (w.bx - w.ax) * s / w.len, y: w.ya + (w.yb - w.ya) * s / w.len, z: w.az + (w.bz - w.az) * s / w.len });
    this.batch = makePeople(PEOPLE);
    this.people = Array.from({ length: PEOPLE }, (_, i) => {
      const q = Object.assign(stranger(R, i), { w: null, spot: null, s: 0, d: 1, v: 0, x: 0, y: 0, z: 0, yaw: 0, ox: 0, oz: 0, tx: 0, tz: 0, hop: 0, vh: 0, tuck: 0, safe: 0, cool: 0, ph: R() * TAU, amp: 0, look: 0, cheer: 0, rest: 0, on: false, still: null });
      if (i < FLYERS.length) { q.still = FLYERS[i]; q.x = FLYERS[i].x; q.y = groundAt(q.x, FLYERS[i].z, FLYERS[i].y + 3); q.z = FLYERS[i].z; q.yaw = Math.PI / 2; q.on = true; q.pace = 0; q.prop = PROP.NONE; q.stance = 'kite'; } return q;
    });
    for (const i of OWNERS) { const q = this.people[i]; if (q.prop !== PROP.PACK) q.prop = PROP.NONE; q.stance = q.walks = 'idle'; } this.dogs = new Dogs(OWNERS.map((i) => this.people[i]));
  }

  /** After a jump cut everybody takes a new place: watchers close by first, then walkers on the same level. */
  _fill(px, py, pz) {
    const free = this.people.filter((q) => !q.still), near = (o, lift, far) => { const d = (o.x - px) ** 2 + (o.z - pz) ** 2 + ((o.y - py) * lift) ** 2; return d > 9 && d < far * far ? d : 0; };
    for (const s of this.stands) s.who = -1; const stands = this.stands.map((s) => ({ s, d: near(s, 0.7, 88) })).filter((e) => e.d).sort((a, b) => a.d - b.d), posts = this.posts.map((s) => ({ s, d: near(s, 3, 78) * this.r.range(0.4, 1.6) })).filter((e) => e.d).sort((a, b) => a.d - b.d);
    const walk = Math.min(posts.length, Math.max(Math.round(free.length * WALKERS), free.length - stands.length)); free.forEach((q, i) => { q.on = false; q.spot = null; const w = Math.floor((i + 1) * walk / free.length) > Math.floor(i * walk / free.length); if (w) this._walk(q, posts.shift().s); else if (stands.length) this._watch(q, stands.shift().s); });
  }
  /** Give one person a new place: near enough to matter, out of sight or a good way off. */
  _place(q, px, py, pz, seen) {
    let pick = null, sum = 0; for (const [list, k, lift] of [[this.stands, 3, 26], [this.posts, 1, 12]]) for (const p of list) { const dx = p.x - px, dz = p.z - pz, d = dx * dx + dz * dz; if (d > 8100 || d < 900 || p.who >= 0 || Math.abs(p.y - py) > lift || (d < 6724 && seen(p.x, p.z, 2))) continue; const w = k / (400 + d); sum += w; if (this.r() * sum < w) pick = p; }
    if (q.spot) { q.spot.who = -1; q.spot = null; } q.on = false; if (!pick) return; if (pick.w) this._walk(q, pick); else this._watch(q, pick);
  }
  _reset(q) { q.on = true; q.ox = q.oz = q.tx = q.tz = q.hop = q.vh = q.tuck = q.cheer = q.rest = q.v = q.amp = 0; }
  _walk(q, post) { this._reset(q); q.spot = null; q.w = post.w; q.s = clamp(post.s + (this.r() - 0.5) * 6, 0, post.w.len); q.d = this.r() < 0.5 ? 1 : -1; q.v = q.pace; q.amp = 1; q.yaw = this._heading(q); this._stand(q); }
  _watch(q, spot) { this._reset(q); spot.who = q.i; q.spot = spot; q.w = null; q.yaw = spot.yaw; this._stand(q); }
  _heading(q) { return Math.atan2((q.w.bx - q.w.ax) * q.d, (q.w.bz - q.w.az) * q.d); }
  _stand(q) { if (q.spot) { q.x = q.spot.x + q.ox; q.y = q.spot.y; q.z = q.spot.z + q.oz; return; } const w = q.w, k = q.s / w.len; q.x = w.ax + (w.bx - w.ax) * k + q.ox; q.z = w.az + (w.bz - w.az) * k + q.oz; q.y = w.ya + (w.yb - w.ya) * k; }
  /** Everyone within r of p throws their arms up. */
  applause(p, r, time) { let n = 0; for (const q of this.people) if (q.on && (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2 < r * r && Math.abs(q.y - p[1]) < 14) { q.cheer = time * (0.7 + this.r() * 0.6); n++; } if (n && this.events) this.events('cheer', { x: p[0], y: p[1], z: p[2], n }); return n; }

  update(dt, sk, seen) {
    this.wide = sk.kind === 'car' ? 1 : sk.kind === 'heli' ? 1.2 : 0; const px = sk.p[0], py = sk.p[1], pz = sk.p[2], lie = sk.mode === 'bail' && sk.bailT > 0.6, vx = lie ? 0 : sk.v[0], vy = lie ? 0 : sk.v[1], vz = lie ? 0 : sk.v[2], v2 = vx * vx + vz * vz, sp = Math.sqrt(v2), air = sk.mode === 'air'; this.t += dt;
    if ((px - this.last[0]) ** 2 + (pz - this.last[1]) ** 2 > 50 * 50) this._fill(px, py, pz); this.last[0] = px; this.last[1] = pz;
    const c = this.people[this.turn = (this.turn + 1) % PEOPLE]; if (!c.still && (!c.on || (c.x - px) ** 2 + (c.z - pz) ** 2 > FAR * FAR || Math.abs(c.y - py) > 50)) this._place(c, px, py, pz, seen);
    for (const q of this.people) {
      if (!q.on) continue; const dx = q.x - px, dz = q.z - pz, d2 = dx * dx + dz * dz, up = py - q.y; q.cool = Math.max(0, q.cool - dt); q.cheer = Math.max(0, q.cheer - dt); q.safe = Math.max(0, q.safe - dt);
      if (d2 < 1600 && (q.cool <= 0 || (d2 < 3.2 && q.cool < 0.3)) && up > -2.6 && up < 40) { if (up < 2.6) { if (d2 < 484) this._watchOut(q, dx, dz, d2, vx, vz, v2, sp); } else if (air) { const t = (vy + Math.sqrt(vy * vy + 2 * G * up)) / G; if (t < 1.1) this._watchOut(q, dx - vx * t, dz - vz * t, 0, vx, vz, v2, sp); } }
      if (q.safe <= 0 && d2 > 9) { q.tx *= Math.exp(-1.5 * dt); q.tz *= Math.exp(-1.5 * dt); } const k = Math.min(1, dt * (q.safe > 0 ? 9 : 4)); q.ox += (q.tx - q.ox) * k; q.oz += (q.tz - q.oz) * k;
      if (q.hop > 0 || q.vh > 0) { q.hop += q.vh * dt; q.vh -= 11 * dt; if (q.hop <= 0) { q.hop = 0; q.vh = q.cheer > 0.3 ? 2 : 0; } } else if (q.cheer > 0.3) q.vh = 1.7 + (q.i % 5) * 0.16; q.tuck += ((q.hop > 0 && q.cheer <= 0 ? 1 : 0) - q.tuck) * Math.min(1, dt * 14);
      // walk, rest at the end of a stretch, turn round or carry on round the corner
      const fixed = q.still || q.spot; q.rest = Math.max(0, q.rest - dt); const stop = fixed || q.rest > 0 || q.cheer > 0 || q.safe > 0.2; q.v += ((stop ? 0 : q.pace) - q.v) * Math.min(1, dt * 5);
      if (q.spot) this._stand(q); else if (!q.still) { q.s += q.d * q.v * dt; const w = q.w, end = q.s >= w.len ? w.b : q.s <= 0 ? w.a : undefined; if (end !== undefined) { if (end && this.r() < 0.94) { q.w = end.w; q.d = end.end ? -1 : 1; q.s = end.end ? end.w.len : 0; const nx = end.end ? end.w.bx : end.w.ax, nz = end.end ? end.w.bz : end.w.az; q.ox += q.x - q.ox - nx; q.oz += q.z - q.oz - nz; q.tx = 0; q.tz = 0; } else { q.s = clamp(q.s, 0.05, w.len - 0.05); q.d = -q.d; q.rest = 1.5 + this.r() * 5; } } this._stand(q); }
      const near = d2 < 24 * 24 && Math.abs(up) < 11, at = Math.atan2(-dx, -dz); q.near = near && sp > 2 && !!q.spot; const face = near && (q.cheer > 0 || q.safe > 0 || (q.spot && sp > 2)) ? at : q.spot ? q.spot.yaw : q.still || q.rest > 0.4 ? q.yaw : this._heading(q); q.yaw = wrapPi(q.yaw + wrapPi(face - q.yaw) * Math.min(1, dt * (q.spot && q.safe <= 0 ? 3 : 6)));
      const want = near && (sp > 2 || q.cheer > 0) ? clamp(wrapPi(at - q.yaw), -1.25, 1.25) : Math.sin(q.ph * 0.13 + q.i) * 0.35; q.look += (want - q.look) * Math.min(1, dt * 6); q.amp += (Math.min(1, q.v / 1.1) - q.amp) * Math.min(1, dt * 7); q.ph = (q.ph + dt * (0.5 + q.v * 4.6 / q.scale)) % (TAU * 100); gesture(q, dt, this.t);
    }
    this.dogs.update(dt, sk);
  }
  /** Step aside from where the skater is heading; a leap straight up when there is no room either side. */
  _watchOut(q, dx, dz, d2, vx, vz, v2, sp) {
    const W = this.wide || 0; let side = 0, need = 0; if (sp > 1.4) { const tc = (dx * vx + dz * vz) / v2, off = (dz * vx - dx * vz) / sp; if (tc > -0.05 && tc < 0.5 + 4 / Math.max(sp, 4) && Math.abs(off) < 1.35 + W) { side = off >= 0 ? 1 : -1; need = 1.75 + W - Math.abs(off); } }
    let nx, nz; if (side) { nx = -vz / sp * side; nz = vx / sp * side; } else if (d2 > 0 && d2 < (1 + W) * (1 + W)) { const l = Math.sqrt(d2) || 1; nx = l > 0.05 ? dx / l : 1; nz = l > 0.05 ? dz / l : 0; need = 1.3 + W - l; } else return;
    if (!this._room(q, nx, nz, need)) { nx = -nx; nz = -nz; need = side ? 3.5 + 2 * W - need : need; if (!this._room(q, nx, nz, need)) need = 0; } q.tx += nx * need; q.tz += nz * need; q.vh = side ? (need ? 2.9 + sp * 0.05 : 6.4) : 1.2; q.hop = Math.max(q.hop, 0.01); q.safe = 1.3; q.cool = 0.55; q.cheer = 0; if (side && sp > 5 && this.events) this.events('dodge', q);
  }
  _room(q, nx, nz, need) { return !this.w.raycast?.(q.x, q.y + 0.6, q.z, nx, 0, nz, need + 0.35, this.hit) && Math.abs(this.ground(q.x + nx * need, q.z + nz * need, q.y + 1.2) - q.y) < 0.6; }

  draw(seen, eye, shadow) {
    const D = this.batch.data; let n = 0; for (const q of this.people) {
      if (!q.on) continue; const d = Math.sqrt((q.x - eye.x) ** 2 + (q.z - eye.z) ** 2), fade = clamp((FAR + 4 - d) / 8, 0, 1); if (fade <= 0 || !seen(q.x, q.z, 1.2)) continue; drawPerson(D, n++, q, fade); if (d < 60) shadow(q.x, q.y + 0.012, q.z, q.yaw, 0.17 * q.scale, 0.13 * q.scale, 1.5 * q.scale, 0);
    } this.batch.flush(n); this.dogs.draw(seen, eye, shadow, FAR);
  }
}
