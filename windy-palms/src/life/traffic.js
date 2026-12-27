// Traffic: a lane graph made from ROADS, drivers who keep their distance and watch out for skaters, and crossings that take turns.
import { ROADS, LANE, ROAD_W } from '../world/layout.js';
import { rng, clamp, wrapPi, approach } from '../core/math.js';
import { KINDS } from './vehicles.js';

const H = ROAD_W / 2, HALF_PI = Math.PI / 2;
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0];            // headings 0 south, 1 east, 2 north, 3 west; +1 is a left turn
const LEFT_R = H + LANE, RIGHT_R = H - LANE, UTURN = 1.5;
const TURN_LEN = [ROAD_W, LEFT_R * HALF_PI, UTURN * 2 + LANE * Math.PI, RIGHT_R * HALF_PI], TURN_V = [99, 6.4, 3.2, 4.2];
export const CYCLE = 24, GREEN = 9.5;                    // seconds; the rest is all-red
const KEEP = 205, NEAR = 62;                              // vehicles further than KEEP are brought back, never closer than NEAR
const RUSH = 18, CLEAR = 85, LOOK = 2.5;                  // from this speed, falling included, the lights ahead turn green for a skater, at least this many metres before the crossing; seconds a driver thinks ahead, half as long again for the fast ones

/** Where a big drop throws people across a street between two crossings, with no lights to help them: nobody queues on x0..x1 of the road at z, and while somebody comes down through `from` (x0, y0, z0, x1, y1, z1) nobody drives in and whoever is in hurries out. */
const LEAPS = [{ from: [-256, 2, 228, -224, 20, 276], z: 280, x0: -258, x1: -228 }];      // off the roof of the Park It Garage

/** Lanes: { d, x, z (start), len, to, outs: lanes reachable by heading }. Nodes: { x, z, arms, phase }. */
export function buildGraph() {
  const nodes = [], at = new Map(), lanes = [], node = (x, z) => { const k = `${x},${z}`; if (!at.has(k)) { at.set(k, nodes.length); nodes.push({ x, z, i: nodes.length, arms: 0, phase: ((x * 0.37 + z * 0.23) % CYCLE + CYCLE) % CYCLE, rush: -1, way: 0, only: -1, out: [null, null, null, null] }); } return nodes[at.get(k)]; };
  for (const r of ROADS) {
    if (r.jump) continue; const A = r.axis === 'z' ? node(r.c, r.a) : node(r.a, r.c), B = r.axis === 'z' ? node(r.c, r.b) : node(r.b, r.c); A.arms++; B.arms++;
    for (const [from, to, d] of [[A, B, r.axis === 'z' ? 0 : 1], [B, A, r.axis === 'z' ? 2 : 3]]) { const L = { i: lanes.length, d, x: from.x + DX[d] * H - DZ[d] * LANE, z: from.z + DZ[d] * H + DX[d] * LANE, len: r.b - r.a - ROAD_W, from, to, bridge: r.bridge }; lanes.push(L); from.out[d] = L; }
  }
  return { nodes, lanes };
}
/** Is heading d shown green at this crossing? Returns seconds left, 0 when red. While a crossing is in a rush, only the way of the rush has green. */
export function green(node, d, t) { if (t < node.rush) return (node.only < 0 ? d % 2 === node.way : d === node.only) ? GREEN : 0; const c = (t + node.phase) % CYCLE, g = d % 2 === 0 ? c : (c + CYCLE / 2) % CYCLE; return g < GREEN ? GREEN - g : 0; }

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

/** Is (x, z) within reach P.r + more of the line from P.a to P.b? */
function across(P, x, z, more) {
  const dx = P.bx - P.ax, dz = P.bz - P.az, t = clamp(((x - P.ax) * dx + (z - P.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return (x - P.ax - dx * t) ** 2 + (z - P.az - dz * t) ** 2 < (P.r + more) ** 2;
}

export class Traffic {
  /** heightAt(x, z): road surface. n: how many vehicles. */
  constructor({ seed = 11, heightAt = () => 0 } = {}) {
    this.r = rng(seed); this.t = 0; Object.assign(this, buildGraph()); this.cars = []; this.on = true; this.events = null; this.started = false; this.last = [1e9, 0]; this.turnAt = 0; this.sp = 0; this.fallen = { p: null, v: [0, 0, 0], mode: 'bail' }; this.k = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t0: 0, drop: 0 };
    for (const L of this.lanes) { L.y = L.bridge ? Array.from({ length: 12 }, (_, i) => { const s = L.len * i / 11; return heightAt(L.x + DX[L.d] * s, L.z + DZ[L.d] * s); }) : null; }
    KINDS.forEach((K, kind) => { for (let i = 0; i < K.n; i++) { const p = K.paint[i % K.paint.length]; this.cars.push({ i: this.cars.length, kind, K, c1: p[0], c2: p[1], hx: 1, hz: 2, top: 2, wb: K.wheel[1] - K.wheel[2], want: K.v * this.r.range(0.88, 1.1), lane: null, prev: null, pk: 0, turn: 0, next: null, s: 0, v: 0, acc: 0, x: 0, y: 0, z: 0, yaw: 0, steer: 0, roll: 0, dive: 0, lean: 0, up: 0, fall: 0, tip: 0, brake: 0, left: 0, right: 0, seed: this.r(), hold: -1, holdD: 0, holdK: 0, wait: 0, horn: 0, hornGap: 0, honks: 0, act: 0, actT: 0, actM: 0.7, side: 0, tail: 0, aim: 0, slide: 0, aimT: 0, swing: 0, vx: 0, vz: 0, blocked: false, seen: false }); } });
  }
  setSizes(fleet) { for (const c of this.cars) { const K = fleet[c.kind]; c.hx = K.hx; c.hz = K.hz; c.top = K.h; } }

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
  /** Both axles ride on the path; the body is the chord between them. To pull over, the front wheels leave the path by c.side metres (to the left) and the back ones follow. */
  _pose(c, dt) {
    this._point(c, c.s + c.wb / 2); let fx = _p[0], fz = _p[1]; const fa = _p[2]; this._point(c, c.s - c.wb / 2);
    if (c.aim || c.side || c.tail) {
      const out = Math.abs(c.aim) > Math.abs(c.side), top = Math.min(out ? 2.8 : 1.5, c.v * (out ? 0.4 : 0.2)); c.slide = approach(c.slide, clamp((c.aim - c.side) * Math.min(3, c.v / 2.2), -top, top), dt * 10); c.side += c.slide * dt; c.tail += (c.side - c.tail) * Math.min(1, dt * c.v / c.wb); if (!c.aim && Math.abs(c.side) + Math.abs(c.tail) < 0.02) c.side = c.tail = c.slide = 0;      // back into the lane gently, because the tail swings out
      fx += Math.cos(fa) * c.side; fz -= Math.sin(fa) * c.side; _p[0] += Math.cos(_p[2]) * c.tail; _p[1] -= Math.sin(_p[2]) * c.tail;
    }
    const x = (fx + _p[0]) / 2, z = (fz + _p[1]) / 2, yaw = Math.atan2(fx - _p[0], fz - _p[1]);
    c.steer = wrapPi(fa - yaw); if (dt > 0) c.swing = wrapPi(yaw - c.yaw) / Math.max(dt, 1e-3); c.lean += (clamp(c.v * c.swing * 0.012, -0.06, 0.06) - c.lean) * Math.min(1, dt * 5); c.vx = Math.sin(yaw) * c.v; c.vz = Math.cos(yaw) * c.v; c.x = x; c.z = z; c.yaw = yaw; c.y = this._height(c);
  }

  /** Put a car on a free stretch of road. ok(x, z): is this spot allowed? */
  _drop(c, ok, tries) {
    for (let i = 0; i < tries; i++) {
      const L = this.lanes[Math.floor(this.r() * this.lanes.length)], s = 6 + this.r() * (L.len - 26), x = L.x + DX[L.d] * s, z = L.z + DZ[L.d] * s; if (!ok(x, z, c)) continue;
      let free = true; for (const o of this.cars) { if (o === c || !o.lane) continue; if (o.lane === L ? Math.abs(o.s - s) < o.hz + c.hz + 9 : o.next === L && o.hold >= 0 ? o.lane.len + TURN_LEN[o.turn] - o.s + s < o.hz + c.hz + 14 : (x - o.x) ** 2 + (z - o.z) ** 2 < 100) { free = false; break; } } if (!free) continue;
      c.smash = 0; c.lane = L; c.prev = null; c.s = s; c.v = c.want * 0.8; c.hold = -1; c.wait = 0; c.horn = 0; c.honks = 0; c.acc = 0; c.brake = 0; c.side = c.tail = c.aim = c.slide = c.aimT = 0; c.moved = this.t; this._choose(c); this._pose(c, 1); c.lean = 0; return true;
    }
    return false;
  }

  /** sk: { p, v } of the skater; seen(x, z, r): could the camera see a thing there? */
  update(dt, sk, seen) {
    if (!this.on || dt <= 0) return; if (sk.mode === 'bail') { this.fallen.p = sk.p; sk = this.fallen; } this.t += dt; const px = sk.p[0], pz = sk.p[2];      // somebody lying in the road is going nowhere
    // after a jump cut (new spawn point) the streets fill up again round the skater
    if ((px - this.last[0]) ** 2 + (pz - this.last[1]) ** 2 > 60 * 60) { const inCity = Math.max(Math.abs(px), Math.abs(pz)) < 340, ok = (x, z) => { const d = (x - px) ** 2 + (z - pz) ** 2; return d > 30 * 30 && (!inCity || d < KEEP * KEEP); }; for (const c of this.cars) { const d = (c.x - px) ** 2 + (c.z - pz) ** 2; if (!c.lane || d < 900 || (inCity && d > KEEP * KEEP)) { c.lane = null; if (!this._drop(c, ok, 60)) this._drop(c, () => true, 200); } } }
    this.last[0] = px; this.last[1] = pz;
    // one look per frame for a car that is far away and unseen
    const c = this.cars[this.turnAt = (this.turnAt + 1) % this.cars.length], d2 = (c.x - px) ** 2 + (c.z - pz) ** 2;
    if (d2 > KEEP * KEEP && c.hold < 0 && !seen(c.x, c.z, 8)) { this._px = px; this._pz = pz; this._seen = seen; this._drop(c, this._ok || (this._ok = (x, z) => { const d = (x - this._px) ** 2 + (z - this._pz) ** 2; return d > NEAR * NEAR && d < 185 * 185 && !this._seen(x, z, 9); }), 5); }
    this._track(sk); this._rush(sk); this._leaps(sk); for (const q of this.cars) if (q.smash > 0) this._wreck(q, dt, sk, seen); for (const q of this.cars) if (q.lane && !(q.smash > 0)) this._drive(q, dt, sk); for (const q of this.cars) if (q.lane && !(q.smash > 0)) this._move(q, dt);
  }

  /** Where the skater is about to be: straight on, falling if in the air, or, halfway down a wall, shooting out along the ground from its foot. */
  _track(sk) {
    const k = this.k, p = sk.p, v = sk.v, n = sk.n, l = n ? Math.hypot(n[0], n[2]) : 0; k.x = p[0]; k.y = p[1]; k.z = p[2]; k.vx = v[0]; k.vy = v[1]; k.vz = v[2]; k.t0 = 0; k.drop = sk.mode === 'air' ? 6.5 : 0; this.sp = Math.hypot(k.vx, k.vz);
    if (l > 0.75 && sk.mode === 'ground' && k.vy < -4 && k.y > 4) { const s = Math.hypot(this.sp, k.vy), out = Math.sqrt(s * s + 26 * k.y) * 0.95; k.t0 = 2 * k.y / (s + out); k.vx = n[0] / l * out; k.vz = n[2] / l * out; k.vy = 0; k.y = 0; this.sp = out; }
  }
  /** Is somebody on the way down one of the big drops? */
  _leaps(sk) {
    const p = sk.p; for (const l of LEAPS) { const f = l.from; if (sk.v[2] > 2 && p[0] > f[0] && p[1] > f[1] && p[2] > f[2] && p[0] < f[3] && p[1] < f[4] && p[2] < f[5]) { this.leap = l; this.leapT = this.t + 1.6; } }
    if (this.leap && this.t > this.leapT) this.leap = null;
  }
  /** Green lights for anybody at full tilt: whoever would cut across waits at the line until they are through. A car with a skater hanging on gets one too, all to its own lane, so that whoever stands in front of it can get going. */
  _rush(sk) {
    const k = this.k, sp = this.sp, open = (n, way, only) => { n.rush = this.t + 1.5; n.way = way; n.only = only; };
    for (const c of this.cars) if (c.box?.tow && c.lane && c.lane.len - c.s < 70) open(c.lane.to, c.lane.d % 2, c.lane.d);
    if (sp > 5 && Math.hypot(sp, k.vy) > RUSH) for (const n of this.nodes) { const dx = n.x - k.x, dz = n.z - k.z, on = (dx * k.vx + dz * k.vz) / sp; if (on > -9 && on < Math.max(CLEAR, sp * 6) && Math.abs(dx * k.vz - dz * k.vx) / sp < 9 + Math.max(0, on) * 0.22) open(n, Math.abs(k.vz) > Math.abs(k.vx) ? 0 : 1, -1); }
  }
  /** Must this car stay at the line until such a rush is over? */
  _held(c, n, d) { return this.t < n.rush && !c.box?.tow && (n.only < 0 ? c.turn > 0 || d % 2 !== n.way : d !== n.only); }
  /** Would this car come within m metres of the skater in the next seconds if both carry on, the car speeding up or slowing down by a? Looks at the whole way between one moment and the next: somebody fast covers metres in between, and a driver who misses that now and then keeps changing their mind. */
  _meets(c, a, m = 0.7) {
    const k = this.k, end = LOOK * (this.sp > RUSH ? 1.5 : 1) + k.t0 * 0.7, more = a < 0 ? c.v / -a : 4 / Math.max(a, 0.1); let X = 0, Z = 0, Y = 99;
    for (let t = k.t0; t < end; t += 0.12) {
      const w = t - k.t0, y = k.y + k.vy * w - k.drop * w * w - c.y, u = Math.min(t, more), s = (c.v + a * u / 2) * u + (a > 0 ? (c.v + a * u) * (t - u) : 0); if (y > 9) { Y = 99; continue; } this._point(c, c.s + s);
      const dx = k.x + k.vx * w - _p[0], dz = k.z + k.vz * w - _p[1], S = Math.sin(_p[2]), C = Math.cos(_p[2]), x = dx * C - dz * S - c.side - clamp(c.aim - c.side, -2 * t, 2 * t), z = dx * S + dz * C; if (Y > 9) { X = x; Z = z; Y = y; }
      const q = sweep(X, Z, x, z, c.hx + (c.aim ? Math.min(m, 0.45) : m), c.hz + m); if (q >= 0) return t > 0 && Y + (y - Y) * q < c.top - 0.4;      // side by side already, or about to bounce off the roof: nothing to decide
      X = x; Z = z; Y = y;
    }
    return false;
  }
  /** What to do about it: whatever was decided a moment ago if that still works, or brake as gently as will do, or get out of the way (first choice for a car already inside a crossing, or with the skater racing up behind it). When nothing leaves plenty of room a close shave has to do, carrying on first, because stopping across somebody's path is the worst of all. Null when nothing helps. */
  _dodge(c, a, free, chased) {
    if (c.actT > 0 && c.act && !this._meets(c, c.act, c.actM)) return c.act; const inside = chased || c.s + c.hz > c.lane.len + 0.5; c.actT = 0.6;
    for (const m of ROOM) { c.actM = m; if (m < 0.7 && !this._meets(c, a, m)) { c.act = 0; return a; } for (const b of inside ? GO : STOP) if ((b < 0 ? b < a : free) && !this._meets(c, b, m)) return c.act = b; }
    c.act = 0; return null;
  }

  /** Somebody races along this lane, up from behind or head on: pull over to whichever side leaves them more room, the kerb if nothing is parked there or a little towards the middle of the road. */
  _aside(c, dt) {
    if ((c.aimT -= dt) > 0) return; const k = this.k, L = c.lane, X = DX[L.d], Z = DZ[L.d], far = (k.x - c.x) * X + (k.z - c.z) * Z, on = k.vx * X + k.vz * Z, ahead = far > 0, v = ahead ? c.v - on : on - c.v, T = (Math.abs(far) - c.hz) / v; c.aimT = 0.2;
    if (c.box?.tow || (c.turn && c.s > L.len - (c.turn === 3 ? 18 : 0)) || (c.pk && c.s < c.wb / 2)) { c.aim = 0; return; }      // round a corner there is no room for that
    if (c.aim) c.aim = c.aim < 0 ? Math.max(c.aim, -this._room(c, -1)) : Math.min(c.aim, this._room(c, 1));
    if (!(ahead ? on < -3 : (on > c.want + 7 && v > 1) || (v > 5 && c.acc < -0.8)) || !(T < 4.2) || T < -0.3 || k.y - c.y > 2.5) { if (!(T < 5) || T < -0.3) c.aim = 0; return; }
    const p = (k.x - L.x) * Z - (k.z - L.z) * X + (k.vx * Z - k.vz * X) * clamp(T, 0, 1.2), gap = (o) => Math.abs(p - o) - c.hx; if (gap(0) > 1.4 && !c.aim) return;
    if (!c.aim || (T > 1.3 && gap(c.aim) < 0.5)) { const r = -this._room(c, -1), l = this._room(c, 1), to = gap(r) >= gap(l) ? r : l; if (gap(to) > gap(0)) c.aim = to; } if (c.aim) c.aimT = 0.3;      // no second thoughts at the last moment
  }
  /** Free metres beside the lane, m = -1 for the kerb side, 1 for the middle of the road. Short looks across find walls, long ones down the road find posts, planters and parked cars, early enough to slide back in time. */
  _room(c, m) {
    const L = c.lane, S = DX[L.d], C = DZ[L.d], X = L.x + S * c.s, Z = L.z + C * c.s, w = this.world, spare = 0.1 + c.hz * 0.08, n = c.hz * 4 + c.v * 2.2; let r = m > 0 ? 0.95 : H - LANE - spare - c.hx; if (!w) return r; const far = r + spare + c.hx;
    for (let y = 0.3; y < 1.5; y += 0.8) for (let q = -c.hz; q < n - c.hz; q += 5) if (w.raycast(X + S * q, c.y + y, Z + C * q, C * m, 0, -S * m, far, _hit)) r = Math.min(r, ((_hit.x - X) * C - (_hit.z - Z) * S) * m - c.hx - spare);
    for (let o = 0.2; o < r + spare + 0.3; o += 0.4) for (let y = 0.3; y < 1.5; y += 0.8) { const q = (c.hx + o) * m; if (w.raycast(X + C * q - S * (c.hz + 1), c.y + y, Z - S * q - C * (c.hz + 1), S, 0, C, n, _hit)) return Math.max(0, Math.min(r, o - 0.4 - spare)); }
    return Math.max(0, r);
  }

  /** Ramps the player leaves in the road are no reason to stop: cars roll up and over them. */
  bumps(dt, world, px, pz) {
    const any = world?.extra?.length > 0; for (const c of this.cars) {
      if (c.smash > 0) { c.up = -0.55; c.fall = 0; c.tip = c.askew || 0.2; continue; }
      let y = 0, tip = 0; if (any && c.lane && (c.x - px) ** 2 + (c.z - pz) ** 2 < 90 * 90) { const s = Math.sin(c.yaw) * c.wb / 2, q = Math.cos(c.yaw) * c.wb / 2, f = this._bump(world, c.x + s, c.y, c.z + q), r = this._bump(world, c.x - s, c.y, c.z - q); y = (f + r) / 2; tip = Math.atan2(r - f, c.wb); }
      if (this.riot && c.up <= 0.01 && this.r() < dt * 0.35) { c.up = 0.03; c.fall = -5 - this.r() * 5; }
      if (y > c.up && c.fall >= 0) { c.fall = 0; c.up += (y - c.up) * Math.min(1, dt * 22); } else if (c.up > 0) { c.fall += 13 * (this.grav || 1) * dt; c.up = Math.max(y, c.up - c.fall * dt); } c.tip += (tip - c.tip) * Math.min(1, dt * 14);
    }
  }
  _bump(world, x, y, z) { return world.raycast(x, y + 2.4, z, 0, -1, 0, 2.4, _hit) ? clamp(_hit.y - y, 0, 1.4) : 0; }

  /** Thrown in the air: down they come again. */
  toss(x, z, r, v) { for (const c of this.cars) if (c.lane && !(c.smash > 0) && c.up < 0.3 && (c.x - x) ** 2 + (c.z - z) ** 2 < r * r) { c.up = 0.35; c.fall = -v * (0.7 + this.r() * 0.6); } }
  /** A car a whale sat on stays where it is, then is quietly towed away. */
  _wreck(c, dt, sk, seen) {
    c.v = c.vx = c.vz = c.acc = c.horn = 0; c.brake = 1; if ((c.smash -= dt) > 0) return;
    if (!c.lane || !this._drop(c, (x, z) => { const d = (x - sk.p[0]) ** 2 + (z - sk.p[2]) ** 2; return d > NEAR * NEAR && d < 185 * 185 && !seen(x, z, 9); }, 8)) c.smash = 1.5;
  }
  _drive(c, dt, sk) {
    const L = c.lane, front = c.s + c.hz, toLine = L.len - 0.6 - front; let gap = 1e9, lv = 0;                    // distance to whatever is in front, and its speed
    for (const o of this.cars) {
      if (o === c) continue; let g = 1e9; if (o.lane === L && o.s > c.s) { if (o.s - o.hz > L.len + 1 && o.turn !== c.turn) continue; g = o.s - o.hz - front; } else if (o.lane === c.next && c.next) g = L.len + TURN_LEN[c.turn] - front + o.s - o.hz; else continue; if (g < gap) { gap = g; lv = o.v; }
    }
    let v0 = c.want * (this.riot ? 2.8 : 1); if (c.turn && c.s < L.len + TURN_LEN[c.turn]) v0 = Math.min(v0, Math.sqrt(TURN_V[c.turn] ** 2 + 2 * 2.2 * Math.max(0, L.len - c.s - c.wb / 2))); if (c.prev && c.pk && c.s < c.wb / 2) v0 = Math.min(v0, TURN_V[c.pk]);
    const n = L.to; if (this.t < n.rush && n.only < 0 && c.turn && L.d % 2 === n.way && n.out[L.d] && toLine > 0 && c.hold !== n.i) { c.turn = 0; c.next = n.out[L.d]; }      // with somebody racing down the avenue nobody stops in front of them to turn off
    const rush = this._held(c, n, L.d); if (c.box?.tow) v0 *= 1.15; if (rush && c.hold === n.i && c.holdD === L.d) { if (toLine > c.v * c.v / 12 + 0.3) c.hold = -1; else v0 *= 1.4; }
    // crossing: ask for it in good time, otherwise stop at the line
    if (c.hold < 0 && toLine > -1.5 && toLine < c.v * c.v / 4.4 + 7) { if (gap > toLine && this._enter(c)) { c.hold = L.to.i; c.holdD = L.d; c.holdK = c.turn; } }
    if (c.hold !== L.to.i || c.holdD !== L.d) { if (toLine > -2 && toLine + 1.8 < gap) { gap = toLine + 1.8; lv = 0; } }
    // the foot of a big drop: never stop on it; wait outside, or hurry out, while somebody is on the way down
    let out = false; if (L.d % 2) for (const J of LEAPS) if (Math.abs(L.z - J.z) < H) {
      const a = (J.x0 - L.x) * DX[L.d], b = (J.x1 - L.x) * DX[L.d], s0 = Math.min(a, b), s1 = Math.max(a, b);
      if (front < s0 + 0.5) { if ((this.leap === J || (lv < 4 && front + gap < s1 + c.hz * 2 + 2.5)) && s0 - front + 1.8 < gap) { gap = Math.max(0.6, s0 - front + 1.8); lv = 0; } } else if (c.s - c.hz < s1 && this.leap === J) { out = true; v0 *= 1.5; }
    }
    // the skater
    c.blocked = false; const dx = sk.p[0] - c.x, dz = sk.p[2] - c.z;
    if (dx * dx + dz * dz < 900 && Math.abs(sk.p[1] - c.y) < (sk.mode === 'air' ? 1.1 : 1.9)) {
      const reach = Math.min(c.v * c.v / 7 + 6, 26), ax = sk.p[0] + sk.v[0] * 0.35, az = sk.p[2] + sk.v[2] * 0.35, w = (c.hx + 0.75) ** 2;
      for (let k = 0; k < reach; k += 1) { this._point(c, front + k); const x = _p[0] + Math.cos(_p[2]) * c.aim, z = _p[1] - Math.sin(_p[2]) * c.aim; if ((sk.p[0] - x) ** 2 + (sk.p[2] - z) ** 2 < w || (ax - x) ** 2 + (az - z) ** 2 < w) { const g = Math.max(0, k - 0.7); if (g < gap) { gap = g; lv = Math.max(0, sk.v[0] * Math.sin(_p[2]) + sk.v[2] * Math.cos(_p[2])); c.blocked = true; } break; } }
    }
    // something in the road (a parade): wait short of it. A car already in among it drives on out.
    const P = this.halt; if (P && !across(P, c.x, c.z, 0) && across(P, c.x, c.z, 34)) for (let k = 0; k < 28; k += 1.5) { this._point(c, front + k); if (across(P, _p[0], _p[1], 0)) { if (k < gap) { gap = k; lv = 0; } break; } }
    const s0 = 1.8, star = s0 + Math.max(0, c.v * 1.05 + c.v * (c.v - lv) / (2 * Math.sqrt(c.K.a * 2.8))); let a = c.K.a * (1 - (c.v / Math.max(v0, 0.5)) ** 4 - (star / Math.max(gap, 0.35)) ** 2);
    a = Math.max(a, c.blocked ? -11 : -7); if (gap < 0.5) a = Math.min(a, -8);
    // about to cross each other: brake as gently as will do, otherwise get out of the way, otherwise stand on it. Somebody coming up behind only wants the bumper, or is so fast that braking would be the worst thing to do
    c.actT = Math.max(0, c.actT - dt); const see = 30 + this.sp * (this.sp > RUSH ? 2.6 : 1.6); if (this.sp > 2 && dx * dx + dz * dz < see * see) this._aside(c, dt); else c.aim = 0; if (this.sp > 2 && !out && !c.box?.tow && dx * dx + dz * dz < see * see) {
      const S = Math.sin(c.yaw), C = Math.cos(c.yaw), on = sk.v[0] * S + sk.v[2] * C, chased = dx * S + dz * C < 1 - c.hz && on > this.sp * 0.75, behind = chased && Math.abs(dx * C - dz * S) < c.hx + 1.5 && on < c.v + 7;
      if (behind) { if (on > c.v + 3 && dx * S + dz * C > -c.hz - 14 && gap > 12 && c.v < 13) a = Math.max(a, 3.5); }      // let them catch up gently
      else if ((c.actT > 0 && c.act) || this._meets(c, a)) { const b = this._dodge(c, a, gap > 12, chased); if (chased && (b === null || b > 0)) { if (gap > 12) a = Math.max(a, c.v < 12 ? 4.5 : 0); } else if (b === null) { a = -11; c.blocked = true; } else if (b > 0 || b < a) { a = b; if (b < -3) c.blocked = true; } }
    }
    if (sk.mode === 'bail' && dx * dx + dz * dz < 100) { const S = Math.sin(c.yaw), C = Math.cos(c.yaw), l = dx * S + dz * C; if (Math.abs(dx * C - dz * S) < c.hx + 1.4 && l > -c.hz - 1 && l < c.hz + 5) { a = -11; c.blocked = false; } }      // stand still, and no horn: they feel bad enough
    c.acc = a;
    // horn: a quick toot after a moment, then less and less often
    c.horn = Math.max(0, c.horn - dt); c.hornGap = Math.max(0, c.hornGap - dt); if (c.blocked && (c.v < 1 || a < -6)) c.wait += dt * (a < -6 && c.v > 3 ? 3 : 1); else if (c.blocked && c.v < c.want * 0.6) c.wait = Math.min(1.2, c.wait + dt * 0.25); else { c.wait = Math.max(0, c.wait - dt); if (!c.wait) c.honks = 0; }      // stuck behind somebody slow, patience runs out too
    if (this.riot && c.hornGap <= 0 && this.r() < dt * 0.3) { c.horn = 0.3; c.hornGap = 1.5; if (this.events) this.events('honk', c); }
    if (c.blocked && c.wait > 0.8 && c.hornGap <= 0) { c.horn = 0.22 + this.r() * 0.35; c.hornGap = 2.2 + c.honks * 2.5 + this.r() * 2; c.honks++; if (this.events) this.events('honk', c); }
  }
  /** May this car go into the crossing now? */
  _enter(c) {
    const n = c.lane.to, d = c.lane.d, way = d * 4 + c.turn; if (this._held(c, n, d)) return false; if (n.arms > 2) { const g = green(n, d, this.t); if (g < 0.4 && !(c.turn === 3 && c.v < 0.6 && c.wait === 0)) return false; }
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
/** How far along the way from (a, b) to (x, z), 0 to 1, a box of half size w by l round the middle is reached. -1: it is not. */
function sweep(a, b, x, z, w, l) {
  let lo = 0, hi = 1; const dx = x - a, dz = z - b; if (Math.abs(dx) < 1e-6) { if (Math.abs(a) > w) return -1; } else { const p = (-w - a) / dx, q = (w - a) / dx; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); }
  if (Math.abs(dz) < 1e-6) { if (Math.abs(b) > l) return -1; } else { const p = (-l - b) / dz, q = (l - b) / dz; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } return lo <= hi ? lo : -1;
}
const _hit = {}, _p = [0, 0, 0], _w = [0, 0, 0, 0], STOP = [-3, -7, -11, 4.5], GO = [4.5, -3, -7, -11], ROOM = [0.7, 0.38];
