// Traffic: a lane graph made from ROADS, drivers who keep their distance, and crossings that take turns.
import { ROADS, LANE, ROAD_W } from '../world/layout.js';
import { rng, clamp, wrapPi, approach } from '../core/math.js';
import { KINDS } from './vehicles.js';

const H = ROAD_W / 2, HALF_PI = Math.PI / 2;
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0];            // headings 0 south, 1 east, 2 north, 3 west; +1 is a left turn
const LEFT_R = H + LANE, RIGHT_R = H - LANE, UTURN = 1.5;
const TURN_LEN = [ROAD_W, LEFT_R * HALF_PI, UTURN * 2 + LANE * Math.PI, RIGHT_R * HALF_PI], TURN_V = [99, 6.4, 3.2, 4.2];
export const CYCLE = 24, GREEN = 9.5;                    // seconds; the rest is all-red
const KEEP = 205, NEAR = 62;                              // vehicles further than KEEP are brought back, never closer than NEAR

/** Lanes: { d, x, z (start), len, to, outs: lanes reachable by heading }. Nodes: { x, z, arms, phase }. */
export function buildGraph() {
  const nodes = [], at = new Map(), lanes = [], node = (x, z) => { const k = `${x},${z}`; if (!at.has(k)) { at.set(k, nodes.length); nodes.push({ x, z, i: nodes.length, arms: 0, phase: ((x * 0.37 + z * 0.23) % CYCLE + CYCLE) % CYCLE, out: [null, null, null, null] }); } return nodes[at.get(k)]; };
  for (const r of ROADS) {
    if (r.jump) continue; const A = r.axis === 'z' ? node(r.c, r.a) : node(r.a, r.c), B = r.axis === 'z' ? node(r.c, r.b) : node(r.b, r.c); A.arms++; B.arms++;
    for (const [from, to, d] of [[A, B, r.axis === 'z' ? 0 : 1], [B, A, r.axis === 'z' ? 2 : 3]]) { const L = { i: lanes.length, d, x: from.x + DX[d] * H - DZ[d] * LANE, z: from.z + DZ[d] * H + DX[d] * LANE, len: r.b - r.a - ROAD_W, from, to, bridge: r.bridge }; lanes.push(L); from.out[d] = L; }
  }
  return { nodes, lanes };
}
/** Is heading d shown green at this crossing? Returns seconds left, 0 when red. */
export function green(node, d, t) { const c = (t + node.phase) % CYCLE, g = d % 2 === 0 ? c : (c + CYCLE / 2) % CYCLE; return g < GREEN ? GREEN - g : 0; }

/** Point s metres into a turn, in the frame of the lane that enters it: _t = [forward, left, heading change]. */
function turnPoint(k, s) {
  if (k === 0) { _t[0] = s; _t[1] = 0; _t[2] = 0; } else if (k === 1) { const a = s / LEFT_R; _t[0] = LEFT_R * Math.sin(a); _t[1] = LEFT_R * (1 - Math.cos(a)); _t[2] = a; } else if (k === 3) { const a = s / RIGHT_R; _t[0] = RIGHT_R * Math.sin(a); _t[1] = -RIGHT_R * (1 - Math.cos(a)); _t[2] = -a; }
  else if (s < UTURN) { _t[0] = s; _t[1] = 0; _t[2] = 0; } else if (s > TURN_LEN[2] - UTURN) { _t[0] = TURN_LEN[2] - s; _t[1] = LANE * 2; _t[2] = Math.PI; } else { const a = (s - UTURN) / LANE; _t[0] = UTURN + LANE * Math.sin(a); _t[1] = LANE * (1 - Math.cos(a)); _t[2] = a; }
}
const _t = [0, 0, 0];
/** Which pairs of ways through a crossing cannot be used together: CLASH[in * 4 + turn][in * 4 + turn]. */
const CLASH = (() => {
  const path = (d, k) => Array.from({ length: 25 }, (_, i) => { turnPoint(k, TURN_LEN[k] * i / 24); const f = _t[0], l = _t[1]; return [-DX[d] * H - DZ[d] * LANE + DX[d] * f + DZ[d] * l, -DZ[d] * H + DX[d] * LANE + DZ[d] * f - DX[d] * l]; }), all = []; for (let d = 0; d < 4; d++) for (let k = 0; k < 4; k++) all.push(path(d, k));
  return all.map((p, i) => all.map((q, j) => (i >> 2) !== (j >> 2) && p.some((a) => q.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 3.1))));
})();

export class Traffic {
  /** heightAt(x, z): road surface. n: how many vehicles. */
  constructor({ seed = 11, heightAt = () => 0 } = {}) {
    this.r = rng(seed); this.t = 0; Object.assign(this, buildGraph()); this.cars = []; this.on = true; this.events = null; this.started = false; this.last = [1e9, 0]; this.turnAt = 0;
    for (const L of this.lanes) { L.y = L.bridge ? Array.from({ length: 12 }, (_, i) => { const s = L.len * i / 11; return heightAt(L.x + DX[L.d] * s, L.z + DZ[L.d] * s); }) : null; }
    KINDS.forEach((K, kind) => { for (let i = 0; i < K.n; i++) { const p = K.paint[i % K.paint.length]; this.cars.push({ i: this.cars.length, kind, K, c1: p[0], c2: p[1], hx: 1, hz: 2, wb: K.wheel[1] - K.wheel[2], want: K.v * this.r.range(0.88, 1.1), lane: null, prev: null, pk: 0, turn: 0, next: null, s: 0, v: 0, acc: 0, x: 0, y: 0, z: 0, yaw: 0, steer: 0, roll: 0, dive: 0, lean: 0, up: 0, fall: 0, tip: 0, brake: 0, left: 0, right: 0, seed: this.r(), hold: -1, holdD: 0, holdK: 0, wait: 0, horn: 0, hornGap: 0, honks: 0, vx: 0, vz: 0, blocked: false, seen: false }); } });
  }
  setSizes(fleet) { for (const c of this.cars) { c.hx = fleet[c.kind].hx; c.hz = fleet[c.kind].hz; } }

  _choose(c) {
    const L = c.lane, n = L.to; let sum = 0; for (let k = 0; k < 4; k++) { const w = k === 2 || !n.out[(L.d + k) % 4] ? 0 : k === 0 ? 5 : k === 1 ? 2.2 : c.K.big ? 0.25 : 2.6; _w[k] = w; sum += w; }
    if (!sum) { c.turn = 2; c.next = n.out[(L.d + 2) % 4]; return; } let q = this.r() * sum; for (let k = 0; k < 4; k++) if ((q -= _w[k]) <= 0 && _w[k]) { c.turn = k; c.next = n.out[(L.d + k) % 4]; return; }
  }
  /** World point at distance s along a car's way: sets _p = [x, z, heading]. */
  _point(c, s) {
    let L = c.lane; if (s < 0) { if (!c.prev) return this._lane(L, s); L = c.prev; s += L.len + TURN_LEN[c.pk]; if (s < L.len) return this._lane(L, s); return this._turn(L, c.pk, s - L.len); }
    if (s <= L.len) return this._lane(L, s); s -= L.len; if (s <= TURN_LEN[c.turn]) return this._turn(L, c.turn, s); return this._lane(c.next, s - TURN_LEN[c.turn]);
  }
  _lane(L, s) { _p[0] = L.x + DX[L.d] * s; _p[1] = L.z + DZ[L.d] * s; _p[2] = L.d * HALF_PI; }
  _turn(L, k, s) { turnPoint(k, s); const x = L.x + DX[L.d] * L.len, z = L.z + DZ[L.d] * L.len; _p[0] = x + DX[L.d] * _t[0] + DZ[L.d] * _t[1]; _p[1] = z + DZ[L.d] * _t[0] - DX[L.d] * _t[1]; _p[2] = L.d * HALF_PI + _t[2]; }
  _height(c) { const L = c.lane; if (!L.y || c.s > L.len) return 0; const f = clamp(c.s / L.len, 0, 1) * 11, i = Math.min(10, Math.floor(f)); return L.y[i] + (L.y[i + 1] - L.y[i]) * (f - i); }
  /** Both axles ride on the path; the body is the chord between them. */
  _pose(c, dt) {
    this._point(c, c.s + c.wb / 2); const fx = _p[0], fz = _p[1], fa = _p[2]; this._point(c, c.s - c.wb / 2); const x = (fx + _p[0]) / 2, z = (fz + _p[1]) / 2, yaw = Math.atan2(fx - _p[0], fz - _p[1]);
    c.steer = wrapPi(fa - yaw); c.lean += (clamp(c.v * wrapPi(yaw - c.yaw) / Math.max(dt, 1e-3) * 0.012, -0.06, 0.06) - c.lean) * Math.min(1, dt * 5); c.vx = Math.sin(yaw) * c.v; c.vz = Math.cos(yaw) * c.v; c.x = x; c.z = z; c.yaw = yaw; c.y = this._height(c);
  }

  /** Put a car on a free stretch of road. ok(x, z): is this spot allowed? */
  _drop(c, ok, tries) {
    for (let i = 0; i < tries; i++) {
      const L = this.lanes[Math.floor(this.r() * this.lanes.length)], s = 6 + this.r() * (L.len - 26), x = L.x + DX[L.d] * s, z = L.z + DZ[L.d] * s; if (!ok(x, z, c)) continue;
      let free = true; for (const o of this.cars) { if (o === c || !o.lane) continue; if (o.lane === L ? Math.abs(o.s - s) < o.hz + c.hz + 9 : o.next === L && o.hold >= 0 ? o.lane.len + TURN_LEN[o.turn] - o.s + s < o.hz + c.hz + 14 : (x - o.x) ** 2 + (z - o.z) ** 2 < 100) { free = false; break; } } if (!free) continue;
      c.lane = L; c.prev = null; c.s = s; c.v = c.want * 0.8; c.hold = -1; c.wait = 0; c.horn = 0; c.honks = 0; c.acc = 0; c.brake = 0; c.moved = this.t; this._choose(c); this._pose(c, 1); c.lean = 0; return true;
    }
    return false;
  }

  /** sk: { p, v } of the skater; seen(x, z, r): could the camera see a thing there? */
  update(dt, sk, seen) {
    if (!this.on || dt <= 0) return; this.t += dt; const px = sk.p[0], pz = sk.p[2];
    // after a jump cut (new spawn point) the streets fill up again round the skater
    if ((px - this.last[0]) ** 2 + (pz - this.last[1]) ** 2 > 60 * 60) { const inCity = Math.max(Math.abs(px), Math.abs(pz)) < 340, ok = (x, z) => { const d = (x - px) ** 2 + (z - pz) ** 2; return d > 30 * 30 && (!inCity || d < KEEP * KEEP); }; for (const c of this.cars) { const d = (c.x - px) ** 2 + (c.z - pz) ** 2; if (!c.lane || d < 900 || (inCity && d > KEEP * KEEP)) { c.lane = null; if (!this._drop(c, ok, 60)) this._drop(c, () => true, 200); } } }
    this.last[0] = px; this.last[1] = pz;
    // one look per frame for a car that is far away and unseen
    const c = this.cars[this.turnAt = (this.turnAt + 1) % this.cars.length], d2 = (c.x - px) ** 2 + (c.z - pz) ** 2;
    if (d2 > KEEP * KEEP && c.hold < 0 && !seen(c.x, c.z, 8)) { this._px = px; this._pz = pz; this._seen = seen; this._drop(c, this._ok || (this._ok = (x, z) => { const d = (x - this._px) ** 2 + (z - this._pz) ** 2; return d > NEAR * NEAR && d < 185 * 185 && !this._seen(x, z, 9); }), 5); }
    for (const q of this.cars) this._drive(q, dt, sk); for (const q of this.cars) this._move(q, dt);
  }

  /** Ramps the player leaves in the road are no reason to stop: cars roll up and over them. */
  bumps(dt, world, px, pz) {
    const any = world?.extra?.length > 0; for (const c of this.cars) {
      let y = 0, tip = 0; if (any && c.lane && (c.x - px) ** 2 + (c.z - pz) ** 2 < 90 * 90) { const s = Math.sin(c.yaw) * c.wb / 2, q = Math.cos(c.yaw) * c.wb / 2, f = this._bump(world, c.x + s, c.y, c.z + q), r = this._bump(world, c.x - s, c.y, c.z - q); y = (f + r) / 2; tip = Math.atan2(r - f, c.wb); }
      if (y > c.up) { c.fall = 0; c.up += (y - c.up) * Math.min(1, dt * 22); } else if (c.up > 0) { c.fall += 13 * dt; c.up = Math.max(y, c.up - c.fall * dt); } c.tip += (tip - c.tip) * Math.min(1, dt * 14);
    }
  }
  _bump(world, x, y, z) { return world.raycast(x, y + 2.4, z, 0, -1, 0, 2.4, _hit) ? clamp(_hit.y - y, 0, 1.4) : 0; }

  _drive(c, dt, sk) {
    const L = c.lane, front = c.s + c.hz, toLine = L.len - 0.6 - front; let gap = 1e9, lv = 0;                    // distance to whatever is in front, and its speed
    for (const o of this.cars) {
      if (o === c) continue; let g = 1e9; if (o.lane === L && o.s > c.s) { if (o.s - o.hz > L.len + 1 && o.turn !== c.turn) continue; g = o.s - o.hz - front; } else if (o.lane === c.next && c.next) g = L.len + TURN_LEN[c.turn] - front + o.s - o.hz; else continue; if (g < gap) { gap = g; lv = o.v; }
    }
    let v0 = c.want; if (c.turn && c.s < L.len + TURN_LEN[c.turn]) v0 = Math.min(v0, Math.sqrt(TURN_V[c.turn] ** 2 + 2 * 2.2 * Math.max(0, L.len - c.s - c.wb / 2))); if (c.prev && c.pk && c.s < c.wb / 2) v0 = Math.min(v0, TURN_V[c.pk]);
    // crossing: ask for it in good time, otherwise stop at the line
    if (c.hold < 0 && toLine > -1.5 && toLine < c.v * c.v / 4.4 + 7) { if (gap > toLine && this._enter(c)) { c.hold = L.to.i; c.holdD = L.d; c.holdK = c.turn; } }
    if (c.hold !== L.to.i || c.holdD !== L.d) { if (toLine > -2 && toLine + 1.8 < gap) { gap = toLine + 1.8; lv = 0; } }
    // the skater
    c.blocked = false; const dx = sk.p[0] - c.x, dz = sk.p[2] - c.z;
    if (dx * dx + dz * dz < 900 && Math.abs(sk.p[1] - c.y) < 1.9) {
      const reach = Math.min(c.v * c.v / 7 + 6, 26), ax = sk.p[0] + sk.v[0] * 0.35, az = sk.p[2] + sk.v[2] * 0.35, w = (c.hx + 0.75) ** 2;
      for (let k = 0; k < reach; k += 1) { this._point(c, front + k); if ((sk.p[0] - _p[0]) ** 2 + (sk.p[2] - _p[1]) ** 2 < w || (ax - _p[0]) ** 2 + (az - _p[1]) ** 2 < w) { const g = Math.max(0, k - 0.7); if (g < gap) { gap = g; lv = Math.max(0, sk.v[0] * Math.sin(_p[2]) + sk.v[2] * Math.cos(_p[2])); c.blocked = true; } break; } }
    }
    const s0 = 1.8, star = s0 + Math.max(0, c.v * 1.05 + c.v * (c.v - lv) / (2 * Math.sqrt(c.K.a * 2.8))); let a = c.K.a * (1 - (c.v / Math.max(v0, 0.5)) ** 4 - (star / Math.max(gap, 0.35)) ** 2);
    a = Math.max(a, c.blocked ? -11 : -7); if (gap < 0.5) a = Math.min(a, -8); c.acc = a;
    // horn: a quick toot after a moment, then less and less often
    c.horn = Math.max(0, c.horn - dt); c.hornGap = Math.max(0, c.hornGap - dt); if (c.blocked && (c.v < 1 || a < -6)) c.wait += dt * (a < -6 && c.v > 3 ? 3 : 1); else { c.wait = Math.max(0, c.wait - dt); if (!c.wait) c.honks = 0; }
    if (c.blocked && c.wait > 0.8 && c.hornGap <= 0) { c.horn = 0.22 + this.r() * 0.35; c.hornGap = 2.2 + c.honks * 2.5 + this.r() * 2; c.honks++; if (this.events) this.events('honk', c); }
  }
  /** May this car go into the crossing now? */
  _enter(c) {
    const n = c.lane.to, d = c.lane.d, way = d * 4 + c.turn; if (n.arms > 2) { const g = green(n, d, this.t); if (g < 0.4 && !(c.turn === 3 && c.v < 0.6 && c.wait === 0)) return false; }
    let room = 1e9; for (const o of this.cars) {
      if (o === c || !o.lane) continue; if (o.hold === n.i && CLASH[way][o.holdD * 4 + o.holdK]) return false;
      if (o.lane === c.next && o.s - o.hz < room && o.v < 4) room = o.s - o.hz; if (o.hold === n.i && o.next === c.next && o.lane !== c.next) room -= o.hz * 2 + 2.5;
    }
    return room > c.hz * 2 + 3;
  }
  _move(c, dt) {
    const v = Math.max(0, c.v + c.acc * dt); c.s += (c.v + v) / 2 * dt; c.v = v; c.brake = approach(c.brake, c.acc < -0.9 || v < 0.3 ? 1 : 0, dt * 9); c.dive += (clamp(-c.acc * 0.008, -0.03, 0.05) * (v > 0.2 ? 1 : 0) - c.dive) * Math.min(1, dt * 7); c.roll = (c.roll + v * dt / c.K.wheel[0]) % (Math.PI * 2);
    const near = c.lane.len - c.s < 26, k = c.s > c.lane.len ? c.turn : near ? c.turn : 0; c.left = k === 1 || k === 2 ? 1 : 0; c.right = k === 3 ? 1 : 0;
    const total = c.lane.len + TURN_LEN[c.turn]; if (c.s >= total) { c.s -= total; c.prev = c.lane; c.pk = c.turn; c.lane = c.next; this._choose(c); } if (c.hold >= 0 && c.prev && c.hold === c.prev.to.i && c.s > c.hz + 0.4 && c.lane.to.i !== c.hold) c.hold = -1; this._pose(c, dt);
  }
}
const _hit = {}, _p = [0, 0, 0], _w = [0, 0, 0, 0];
