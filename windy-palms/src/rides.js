// The cars and helicopters anyone may take: where they stand, how they move while driven, left alone or shown again in a replay, and how they are drawn.
import { G } from './render/globals.js';
import { garage, AXLES } from './life/rides.js';
import { RIDEKIT } from './packs/registry.js';
import { packViews, packSpots } from './packs/garage.js';
import { SHADOW, BEAM } from './life/decals.js';
import { ISLES, jetty, along } from './world/isle.js';
import { SINK, spring } from './core/ride.js';
import { hullOf } from './core/hulls.js';
import { clamp01, damp, quatFromFrame } from './core/math.js';
import { qMul } from './skater/rig.js';

/** id, name, kind, where it waits [x, y, z, yaw in degrees], paint and trim. The first of each kind stands beside the very first start. */
export const RIDES = [
  { id: 'lowrider', name: 'Low Expectations', kind: 'car', at: [-64.4, 104, -455.1, 235], c1: 0xd4213c, c2: 0xfff0d2 },
  { id: 'minty', name: 'Minty Fresh', kind: 'car', at: [-313, 0, -141, 85], c1: 0x35c2a0, c2: 0xfff4e2 },
  { id: 'grape', name: 'Grape Escape', kind: 'car', at: [-84, 2.04, 58, 90], c1: 0x7a3fc4, c2: 0xf7c9e4 },
  { id: 'gravy', name: 'Sunday Gravy', kind: 'car', at: [57, 0, 37, 90], c1: 0xf08a24, c2: 0x3a2438 },
  { id: 'butter', name: 'Butter Churner', kind: 'car', at: [-124, 0, 183, 0], c1: 0xf6c738, c2: 0xc3322b },
  { id: 'blueberry', name: 'Blueberry Muffler', kind: 'car', at: [276, 0, 243, 0], c1: 0x2f6fd6, c2: 0xf3ead8 },
  { id: 'planbee', name: 'Plan Bee', kind: 'heli', at: [-55.6, 104, -452.6, 0], c1: 0xffc52e, c2: 0xf2477f },
  { id: 'honeybun', name: 'Honey Bun', kind: 'heli', at: [-300, 0, -139, 60], c1: 0xff9fc0, c2: 0x2bb8b0 },
  { id: 'sirhovers', name: 'Sir Hovers', kind: 'heli', at: [368, 50, 340, 270], c1: 0x9fe06a, c2: 0x7a3fc4 },
  { id: 'cityhum', name: 'City Hum', kind: 'heli', at: [61, 2.19, 97, 90], c1: 0x66c8f2, c2: 0xf58a2c },
  // tied up at the dock in the bay
  { id: 'noodle', name: 'Wet Noodle', kind: 'boat', at: [-409.3, -6, 222, 180], c1: 0xe8453c, c2: 0xfff4e2 },
  { id: 'reelestate', name: 'Reel Estate', kind: 'boat', at: [-441.3, -6, 242, 0], c1: 0x2f6fd6, c2: 0xf3b63a },
  { id: 'quacksalot', name: 'Sir Quacksalot', kind: 'boat', at: [-472.8, -6, 222, 180], c1: 0xffd23f, c2: 0xff7a1f },
  { id: 'buoy', name: 'Nauti Buoy', kind: 'boat', at: [-414.7, -6, 242, 0], c1: 0x2bb8b0, c2: 0xf2477f },
  { id: 'zoomies', name: 'Zoomies', kind: 'boat', hull: 'speed', at: [-446.7, -6, 222, 180], c1: 0xd4213c, c2: 0xfff4e2 },
  { id: 'mortgage', name: 'Second Mortgage', kind: 'boat', hull: 'yacht', at: [-487.5, -6, 232, 270], c1: 0x1f3f6a, c2: 0xf2ac2e },
  { id: 'overdue', name: 'Overdue Delivery', kind: 'boat', hull: 'tanker', at: [-640, -6, 352, 270], c1: 0x24323e, c2: 0xf6c738 },
  { id: 'limeade', name: 'Limeade', kind: 'boat', hull: 'kayak', at: [-478.7, -6, 242, 0], c1: 0x7ac943, c2: 0xf6ecd6 },
  // the Tsunami Surf Club, such as it is, on Emberhead's home beach
  { id: 'hangfive', name: 'Hang Five', kind: 'surf', at: [904.6, -4.4, 997.5, 195], c1: 0xf6c738, c2: 0xd4213c },
  { id: 'mellow', name: 'Second Wind', kind: 'surf', at: [911, -4.4, 998.5, 180], c1: 0x35c2a0, c2: 0xff9fc0 },
  // Tumblewater's two: one at the top of the river and one waiting at the bottom
  { id: 'banana', name: 'Banana Split', kind: 'boat', hull: 'kayak', at: [-416, 62, -2274, 30], c1: 0xffd23f, c2: 0xd4213c },
  { id: 'plum', name: 'Plum Loco', kind: 'boat', hull: 'kayak', at: [-506, -6, -1879, 210], c1: 0x8a4fd0, c2: 0x35e0d0 },
  // one tied up at each island's jetty, to get home in
  ...ISLES.map((I, i) => { const J = jetty(I), [x, z] = along(I, J.a, J.to - 6, 4.4); return { id: `boat_${I.id}`, name: I.boat, kind: 'boat', at: [x, -6, z, Math.atan2(Math.cos(J.a), Math.sin(J.a)) * 180 / Math.PI], c1: [0x3fa9ff, 0x7ac943, 0xff5a2a, 0xf2ac2e, 0x2f6fd6, 0x8ab84a, 0xc07aff, 0xf1ead8, 0x2f6fd6, 0xc9975a][i], c2: 0xfff4e2 }; }),
  // only there when called for
  { id: 'tiny', name: 'Tiny', kind: 'squid', at: [-520, -40, 180, 90], c1: 0xc4405a, c2: 0xf49a86 },
  { id: 'marshmallow', name: 'Marshmallow', kind: 'beluga', at: [-900, -40, 600, 270], c1: 0xf2f5fb, c2: 0xcdd8ea },
];
const FAR = { car: 260, heli: 420, glider: 600, boat: 900, speed: 900, yacht: 1500, tanker: 2600, kayak: 320, surf: 340, squid: 700, jet: 420 }, STRAY = 70, SHIRT = [0x1f8a5a, 0xf3b63a];
/** One wing is left on every roof with a pad on it. */
const WINGS = [['Sunday Kite', 0xff6248, 0xffd23f], ['Paper Falcon', 0x2bb8b0, 0xf6ecd6], ['Big Moth', 0x8a4fd0, 0xff9fc0], ['Mango Wing', 0xff9b2e, 0x3f9a4c], ['Night Heron', 0x2f6fd6, 0xf2477f]];
export const gliders = (pads) => pads.map((q, i) => ({ id: `wing${i}`, name: WINGS[i % 5][0], kind: 'glider', at: [q.p[0] - (q.r - 5.2), q.p[1], q.p[2] - 1.5, 270], c1: WINGS[i % 5][1], c2: WINGS[i % 5][2] }));

/** And a rocket suit on a stand, on the other side of the H. */
const SUITS = [['Hot Pepper', 0xe8453c, 0xffd23f], ['Comet', 0x2f6fd6, 0xf6ecd6], ['Firefly', 0x3f9a4c, 0xf2b63a], ['Bluebottle', 0x2bb8b0, 0x8a4fd0], ['Roadrunner', 0xff9b2e, 0x2a2730]];
/** How far over the rider in a rocket suit is stretched out: 0 stood up, 1 flat. */
export const laidOut = (v) => (v.footAir > 0.12 ? Math.min(1, 0.25 + Math.abs(v.pace) / 30) : 0);
/** Turn a parked thing nose-down by `a` about a point `y` above its foot, in place. */
function tip(h, a, y) {
  const [qx, qy, qz, qw] = h.q, s = Math.sin(a / 2), c = Math.cos(a / 2), ux = 2 * (qx * qy - qw * qz), uy = 1 - 2 * (qx * qx + qz * qz), uz = 2 * (qy * qz + qw * qx);
  h.q[0] = qw * s + qx * c; h.q[1] = qy * c + qz * s; h.q[2] = qz * c - qy * s; h.q[3] = qw * c - qx * s;
  const [nx, ny, nz, nw] = h.q, vx = 2 * (nx * ny - nw * nz), vy = 1 - 2 * (nx * nx + nz * nz), vz = 2 * (ny * nz + nw * nx);
  h.x += (ux - vx) * y; h.y += (uy - vy) * y; h.z += (uz - vz) * y;
}
export const suits = (pads) => pads.map((q, i) => ({ id: `jet${i}`, name: SUITS[i % 5][0], kind: 'jet', at: [q.p[0] + (q.r - 4.2), q.p[1], q.p[2] - 2.6, 270], c1: SUITS[i % 5][1], c2: SUITS[i % 5][2] }));

export class Rides {
  constructor(world, life, pads = []) {
    const all = [...RIDES, ...gliders(pads), ...suits(pads), ...packSpots()], count = (k) => all.filter((r) => r.kind === k).length;
    this.w = world; this.life = life; this.t = 0; this.home = new Map(); const hulls = (k) => all.filter((r) => r.hull === k).length; this.batch = garage(count('car'), count('heli'), count('glider'), count('boat') - all.filter((r) => r.hull).length, count('jet'), { speed: hulls('speed'), yacht: hulls('yacht'), tanker: hulls('tanker'), kayak: hulls('kayak'), surf: count('surf') }); this.chute = null;
    /** What the skater can get into. */
    this.list = all.map((r) => { const q = { ...r, gone: r.kind === 'squid' || r.kind === 'beluga' || !!r.gone, p: r.kind === 'boat' || r.kind === 'squid' || r.kind === 'beluga' || RIDEKIT[r.kind]?.floats || RIDEKIT[r.kind]?.air ? r.at.slice(0, 3) : this._ground(r.kind === 'surf' ? [r.at[0], r.at[1] + 2, r.at[2]] : r.at), yaw: r.at[3] * Math.PI / 180, f: null, up: null, sky: 0, roll: 0, turn: 0, hum: 0, heave: 0, was: 0, brake: 0, q: [0, 0, 0, 1] }; this._rest(q); this.home.set(q.id, { p: [...q.p], yaw: q.yaw }); return q; });
    life?.r?.scene?.add(...Object.values(this.batch).map((q) => q.mesh)); if (life) life.garage = this;
    this.views = packViews(this.list); for (const v of this.views) life?.r?.scene?.add(v.mesh);
    // nobody stands about where something is parked
    const free = (q) => this.list.every((h) => (q.x - h.p[0]) ** 2 + (q.z - h.p[2]) ** 2 > 20 || Math.abs(q.y - h.p[1]) > 3), C = life?.crowd; if (C?.stands) { C.stands = C.stands.filter(free); C.posts = C.posts.filter(free); }
  }
  _ground([x, y, z]) { return this.w.raycast(x, y + 1.5, z, 0, -1, 0, 5, _h) ? [x, _h.y, z] : [x, y, z]; }
  _rest(h) { h.f = [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; h.up = [0, 1, 0]; h.sky = 0; }
  get(id) { return this.list.find((h) => h.id === id); }
  /** Nearest one of a kind that nobody sits in. */
  nearest(p, not, kind) { let best = null, d = Infinity; for (const h of this.list) { if (h.id === not || h.kind !== kind) continue; const q = (h.p[0] - p[0]) ** 2 + (h.p[2] - p[2]) ** 2; if (q < d) { d = q; best = h; } } return best; }
  /** Bring the squid up from underneath, here. */
  summon(x, z, yaw, level) { const h = this.get('tiny'); h.gone = false; h.p = [x, level - 16, z]; h.yaw = yaw; this._rest(h); h.rising = level; return h; }
  /** The beluga, here, with its back just out of the water (or wherever y says). */
  summonBeluga(x, y, z, yaw) { const h = this.get('marshmallow'); h.gone = false; h.p = [x, y, z]; h.x = x; h.y = y; h.z = z; h.yaw = yaw; this._rest(h); return h; }
  /** Beside it, facing it. */
  beside(h) { const wide = h.hull ? hullOf(h).r - 1.2 : 0; for (const r of [2.7 + wide, 3.4 + wide]) for (const a of [Math.PI / 2, -Math.PI / 2, 1.1, -1.1, 2.1, -2.1]) { const y = h.yaw + a, x = h.p[0] + Math.sin(y) * r, z = h.p[2] + Math.cos(y) * r; if (this.w.raycast(x, h.p[1] + 1.2, z, 0, -1, 0, 1.8, _h) && _h.ny > 0.9 && !this.w.sphere(x, _h.y + 1, z, 0.4, _s)) return { p: [x, _h.y, z], yaw: y + Math.PI }; } return { p: [...h.p], yaw: h.yaw }; }
  /** Left somewhere far away it is brought back: the valet is very good, and never seen. */
  stray(v) { for (const h of this.list) { const o = this.home.get(h.id), up = h.kind === 'glider' || h.kind === 'jet'; if (h.kind === 'beluga') { if (!h.gone && h.id !== v.mount && Math.hypot(h.p[0] - v.p[0], h.p[2] - v.p[2]) > 900) h.gone = true; continue; } if (h.kind === 'squid') { if (!h.gone && h.id !== v.mount && Math.hypot(h.p[0] - v.p[0], h.p[2] - v.p[2]) > STRAY * 1.6) h.gone = true; continue; }      // it goes off about its business
 if (h.id === v.mount || h.sky > 0 || (h.p[0] === o.p[0] && h.p[2] === o.p[2])) continue; const d = Math.hypot(h.p[0] - v.p[0], up ? h.p[1] - v.p[1] : 0, h.p[2] - v.p[2]), e = Math.hypot(o.p[0] - v.p[0], o.p[2] - v.p[2]); if (d > STRAY && (up ? e > 12 : e > STRAY)) { h.p = [...o.p]; h.yaw = o.yaw; this._rest(h); } } }

  /** dt 0 while paused. v: the view being drawn. where(h): place in an instant replay, or nothing for the present. */
  update(dt, v, where) {
    this.t += dt; if (dt > 0 && !where) this.stray(v); for (const h of this.list) {
      const on = v.mode === 'foot' && v.mount === h.id, car = h.kind === 'car', boat = h.kind === 'boat', k = (r) => damp(r, dt); h.on = on; if (on) h.crush = 0;
      if (on) {
        h.x = v.p[0]; h.y = v.p[1]; h.z = v.p[2]; for (let a = 0; a < 4; a++) h.q[a] = v.q[a]; h.dir = Math.atan2(v.f[0], v.f[2]); h.alt = v.alt || 0;
        if (h.kind === 'jet') { h.flat = (h.flat || 0) + (laidOut(v) - (h.flat || 0)) * (dt > 0 ? 0.12 : 0); tip(h, h.flat * 1.34, 1.05); }
        if (car) { h.roll = (h.roll + v.pace * dt / AXLES.r) % 6283; h.turn = -v.wheel * 0.55; h.heave = spring(v); h.brake += ((v.pace < h.was - 0.02 && dt > 0 && v.pace > 0.5 || v.pace < -0.3 ? 1 : 0) - h.brake) * k(9); h.was = v.pace; } else h.hum = v.pace;
      } else {
        if (dt > 0 && !where) RIDEKIT[h.kind]?.idle?.(h, dt, this.home.get(h.id));
        if (h.rising !== undefined && dt > 0 && !where) { h.p[1] = Math.min(h.rising, h.p[1] + dt * 8); if (h.p[1] >= h.rising) h.rising = undefined; }
        const q = where?.(h) || h; h.x = q.p[0]; h.y = q.p[1] + (q.sky ?? 0) * (h.sink || SINK); h.z = q.p[2]; h.dir = q.yaw ?? h.yaw; h.alt = (q.sky ?? 0) * (h.sink || SINK); if (q.f && q.f.length) quatFromFrame(h.q, q.up, q.f); else { const a = h.dir / 2; h.q[0] = h.q[2] = 0; h.q[1] = Math.sin(a); h.q[3] = Math.cos(a); }
        h.turn += (0 - h.turn) * k(3); h.heave += (0 - h.heave) * k(8); h.brake = 0; h.was = 0; h.hum += ((q.sky > 0 ? 1 : 0) - h.hum) * k(1.3); const wy = this.w.waterAt(h.x, h.z); if (boat && wy > -1e3 && !where) h.y = h.p[1] = wy; if (wy > h.y - 0.1 && h.y > wy - 1.2) h.y += Math.sin(this.t * 1.5 + h.c1 % 7) * (boat ? 0.09 : 0.04); if (h.crush > 0) { h.crush -= dt; h.y -= 0.4; quatFromFrame(h.q, [0.24, 0.97, 0], [Math.sin(h.dir), 0, Math.cos(h.dir)]); }
      }
      if (on) { h.gone = false; h.rising = undefined; h.capsized = 0; h.walk = v.walk; h.over = v.over; }
      if (on && h.kind === 'surf' && v.ashore) {                       // on its edge, tucked under the right arm
        const a = h.dir, c = Math.cos(a / 2), s2 = Math.sin(a / 2), r = 1.45, cr = Math.cos(r / 2), sr = Math.sin(r / 2);
        h.x += -Math.cos(a) * 0.36; h.z += Math.sin(a) * 0.36; h.y += 0.95; h.q[0] = s2 * sr; h.q[1] = s2 * cr; h.q[2] = c * sr; h.q[3] = c * cr;
      }
      else if (h.capsized > 0) {
        if (dt > 0 && !where) h.capsized -= dt;
        const k2 = clamp01((12 - h.capsized) * 1.4) * clamp01(h.capsized * 0.8), a = h.dir / 2, r = Math.PI * k2 / 2, cy = Math.cos(a), sy = Math.sin(a), cr = Math.cos(r), sr = Math.sin(r);      // over, and in time back again
        h.q[0] = sy * sr; h.q[1] = sy * cr; h.q[2] = cy * sr; h.q[3] = cy * cr; h.y += k2 * (h.hull === 'yacht' ? 1.1 : 0.25);
      }
      if (!car && !boat) { h.roll = (h.roll + h.hum * dt * 27) % 6283; h.turn = (h.turn2 = ((h.turn2 || 0) + h.hum * dt * 41) % 6283); }
    }
    this.chute = v.mode === 'air' && v.chute ? v : null; this.open = this.chute ? Math.min(1, (this.open || 0) + dt * 3.2) : 0;
  }
  /** In hand it digs one side and then the other; left alone it lies across the deck. */
  _paddle(h, j) {
    const D = this.batch.paddle.data, i = j * 4, a = (h.walk || 0) * Math.PI * 2, on = h.on && !(h.over > 0), lie = on ? Math.sin(a) * 0.62 : 0.04, swing = on ? Math.cos(a) * 0.3 : 0, fwd = on ? 0.45 : 0.35, up = on ? 0.62 : 0.34;
    const [x, y, z, w] = h.q, fx = 2 * (x * z + w * y), fy = 2 * (y * z - w * x), fz = 1 - 2 * (x * x + y * y), ux = 2 * (x * y - w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + w * x);
    D.iPos[i] = h.x + fx * fwd + ux * up; D.iPos[i + 1] = h.y + fy * fwd + uy * up; D.iPos[i + 2] = h.z + fz * fwd + uz * up; D.iPos[i + 3] = 1;
    mulQuat(_q, h.q, [0, Math.sin(swing / 2), 0, Math.cos(swing / 2)]); mulQuat(_p, _q, [0, 0, Math.sin(lie / 2), Math.cos(lie / 2)]); for (let k = 0; k < 4; k++) D.iTurn[i + k] = _p[k];
    D.iSpin[i] = D.iSpin[i + 1] = D.iSpin[i + 2] = D.iSpin[i + 3] = 0; D.iGlow[j * 2] = 0; dye(D.iC1, i, h.c1); dye(D.iC2, i, h.c2);
  }
  draw(seen, eye, shadow) {
    const n = { car: 0, heli: 0, glider: 0, boat: 0, surf: 0, speed: 0, yacht: 0, tanker: 0, kayak: 0, paddle: 0, squid: 0, jet: 0, chute: 0 }, dark = G.uNight.value > 0.05; for (const h of this.list) {
      if (h.x === undefined || h.gone || h.kind === 'beluga' || RIDEKIT[h.kind]) continue; const look = h.hull || h.kind, far = FAR[look], d = Math.hypot(h.x - eye.x, h.z - eye.z), fade = clamp01((far - d) / 14); if (fade <= 0 || !seen(h.x, h.z, h.kind === 'squid' ? 16 : h.hull ? hullOf(h).len + 4 : 3.4)) continue; const D = this.batch[look].data, j = n[look]++, i = j * 4;
      D.iPos[i] = h.x; D.iPos[i + 1] = h.y; D.iPos[i + 2] = h.z; D.iPos[i + 3] = fade; for (let a = 0; a < 4; a++) D.iTurn[i + a] = h.q[a]; D.iSpin[i] = h.roll; D.iSpin[i + 1] = h.kind === 'car' ? h.turn : 0; D.iSpin[i + 2] = h.kind === 'heli' ? h.turn : 0; D.iSpin[i + 3] = h.kind === 'car' ? h.heave : 0; D.iGlow[j * 2] = h.brake; D.iGlow[j * 2 + 1] = h.kind === 'heli' ? h.hum : 0; dye(D.iC1, i, h.c1); dye(D.iC2, i, h.c2);
      if (d < 200 && h.kind !== 'boat' && h.kind !== 'squid' && this.w.raycast(h.x, h.y + 0.8, h.z, 0, -1, 0, 60, _h) && _h.ny > 0.86) { const up = Math.max(0, h.y - _h.y), s = fade * clamp01(1.15 - up / 60); if (h.kind === 'car') shadow(h.x, _h.y + 0.02, h.z, h.dir, 0.93 * s, 2.7 * s, 0.75 + up, SHADOW); else if (h.kind === 'glider') shadow(h.x, _h.y + 0.02, h.z, h.dir, 3.6 * s, 1.3 * s, 1.4 + up, SHADOW); else { shadow(h.x, _h.y + 0.02, h.z, h.dir, 0.85 * s, 1.7 * s, 1.2 + up, SHADOW); if (h.hum > 0.4) shadow(h.x, _h.y + 0.022, h.z, h.dir, 2.1 * s, 2.1 * s, 2.7 + up, SHADOW); } }
      if (dark && h.on && _h.ny > 0.9 && h.alt < 6) { const a = Math.sin(h.dir), b = Math.cos(h.dir), l = 8; shadow(h.x + a * (l + 2.3), h.y - h.alt + 0.05, h.z + b * (l + 2.3), h.dir, 3.2, l, 1, BEAM); }
    }
    for (const h of this.list) if (h.hull === 'kayak' && h.x !== undefined && !h.capsized && Math.hypot(h.x - eye.x, h.z - eye.z) < 320) this._paddle(h, n.paddle++);
    if (this.chute) { const v = this.chute, D = this.batch.chute.data, k = this.open * this.open * (3 - 2 * this.open); quatFromFrame(_q, [v.v[0] * -0.02, 1, v.v[2] * -0.02], [Math.sin(this.t * 0.7) * 0.05, 0, 1]); D.iPos[0] = v.p[0]; D.iPos[1] = v.p[1] + 0.1; D.iPos[2] = v.p[2]; D.iPos[3] = Math.max(0.05, k); for (let a = 0; a < 4; a++) { D.iTurn[a] = _q[a]; D.iSpin[a] = 0; } D.iGlow[0] = D.iGlow[1] = 0; dye(D.iC1, 0, SHIRT[0]); dye(D.iC2, 0, SHIRT[1]); n.chute = 1; }
    for (const k in n) this.batch[k].flush(n[k]);
    for (const v of this.views) v.draw(this.list, eye, seen, shadow, this.w, this.t);
  }
}
const _p = [0, 0, 0, 1], mulQuat = (o, a, b) => { qMul(o, 0, a, 0, b, 0); return o; };
const dye = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; }, _h = {}, _s = {}, _q = [0, 0, 0, 1];
