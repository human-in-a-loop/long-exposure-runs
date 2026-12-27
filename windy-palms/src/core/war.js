// The invasion of Northreach. Most of the time there is nobody here but the town. Every few minutes, while somebody is near
// enough to see it, Russian warships come down from the north: cruise missiles and attack drones ahead of them, landing
// craft, tanks and infantry behind. Ukrainian defenders man the sandbags and put up drones of their own, a lot of them:
// small ones that dive, big ones that drop things, interceptors, and fast boats with nobody aboard. The town holds, the
// attackers go back, and it is quiet again. Nobody is shown hurt: soldiers who are driven off run for their boats.
//
// Only numbers live here; life/war.js draws them.
import { ISLES } from '../world/isle.js';
import { WATER_Y } from '../world/layout.js';
import { TARGETS, PADS, LINE_Z, TOWN_Y } from '../world/north.js';
import { rng, clamp01, lerp, smoothstep, TAU } from './math.js';

const I = ISLES.find((q) => q.id === 'north');
export const FRONT = { x: I.x, z: I.z };
/** Seconds: before the first raid once someone is near, between raids, and the parts of one. reach: metres. */
export const RAID = { first: 12, again: 140, spread: 80, reach: 1400, attack: 92, retreat: 116, over: 136 };
const SEA = WATER_Y, GRACE = 7, TANKS_EACH = 2, MEN_EACH = 8, QUADS = 40, BOMBERS = 8, BOATS = 6, DEFENDERS = 24;
const L = (x, z) => [I.x + x, I.z + z];

export class War {
  constructor(world, rand = rng(2041)) {
    this.w = world; this.rand = rand; this.on = true; this.forced = false; this.wait = RAID.first; this.events = []; this.grace = 0; this._h = {}; this._clear(); this.active = false; this.t = 0; this.beach = null;
  }
  _clear() { this.ships = []; this.landers = []; this.tanks = []; this.ru = []; this.ua = []; this.missiles = []; this.drones = []; this.inter = []; this.quads = []; this.bombers = []; this.bombs = []; this.boats = []; this.fires = []; this.queue = []; this.shells = []; }
  _ground(x, z, or = SEA) { return this.w.raycast(x, 40, z, 0, -1, 0, 60, this._h) ? this._h.y : or; }
  /** Start one now, whether or not raids are switched on. */
  call() { this.forced = true; if (this.active) return false; this._begin(); return true; }
  drain() { const e = this.events; this.events = []; return e; }

  _begin() {
    const r = this.rand; this._clear(); this.active = true; this.t = 0; this.salvo = 6; this.wave = 2; this.shot = 0; this.side = 0; this.told = { landing: false, repelled: false };
    // where each landing craft will touch: walk in from the north until the ground comes up
    this.beach ||= [-105, 4, 112].map((lx) => { let z = -470; while (z < -240 && this._ground(I.x + lx, I.z + z, -90) < SEA + 0.7) z += 3; return [lx, z]; });
    for (const s of [-1, 1]) this.ships.push({ x: I.x + s * 185, y: SEA, z: I.z - 930 - (s > 0 ? 40 : 0), yaw: 0, hp: 8, list: 0, home: I.z - 640 - (s > 0 ? 30 : 0) });
    this.beach.forEach(([lx, bz], k) => this.landers.push({ x: I.x + lx, y: SEA, z: I.z - 780 - k * 24, yaw: 0, stop: I.z + bz - 7, at: 22 + k * 2.5, ramp: 0, hp: 5, st: 'sail', out: 0, men: 0 }));
    for (let i = 0; i < DEFENDERS; i++) { const lx = -138 + i * 12 + (Math.abs(-138 + i * 12) < 9 ? 14 : 0) + r() * 3; this.ua.push({ x: I.x + lx, y: TOWN_Y, z: I.z + LINE_Z + 26 + r() * 14, goal: [I.x + lx, I.z + LINE_Z + 1.9], yaw: Math.PI, phase: r(), crouch: 0, move: 0, duck: 0, st: 'move' }); }
    for (let i = 0; i < QUADS; i++) this.quads.push({ x: 0, y: -50, z: 0, yaw: Math.PI, pitch: 0, st: 'wait', t: 1 + i * 0.9, tgt: null, seed: r() });
    for (let i = 0; i < BOMBERS; i++) this.bombers.push({ x: 0, y: -50, z: 0, yaw: Math.PI, pitch: 0, st: 'wait', t: 24 + i * 4, tgt: null, seed: r(), drop: 2 });
    for (let i = 0; i < BOATS; i++) this.boats.push({ x: 0, y: -50, z: 0, yaw: 0, st: 'wait', t: 12 + i * 7, runs: 2, tgt: null, seed: r() });
    this.events.push({ type: 'raid' });
  }
  _end(quiet) { this.active = false; this.forced = false; this._clear(); this.wait = quiet ? 25 : RAID.again + this.rand() * RAID.spread; this.events.push({ type: 'raidOver' }); }

  /** sk: the Skater. */
  update(dt, sk) {
    if (!(dt > 0)) return;
    this.grace -= dt; const far = Math.hypot(sk.p[0] - I.x, sk.p[2] - I.z);
    if (!this.active) { if (this.on && far < RAID.reach && (this.wait -= dt) <= 0) this._begin(); return; }
    if (far > RAID.reach + 900 || (!this.on && !this.forced)) { this._end(true); return; }
    this.t += dt; if (this.t >= RAID.over) { this._end(false); return; }
    if (!this.told.landing && this.t > this.landers[0].at) { this.told.landing = true; this.events.push({ type: 'landing' }); }
    if (!this.told.repelled && this.t > RAID.retreat) { this.told.repelled = true; this.events.push({ type: 'repelled' }); }
    this._ships(dt); this._landers(dt); this._tanks(dt, sk); this._men(dt); this._sky(dt, sk); this._quads(dt, sk); this._bombers(dt, sk); this._boats(dt, sk); this._fire(dt, sk);
    for (let i = this.fires.length - 1; i >= 0; i--) if ((this.fires[i].t -= dt) <= 0) this.fires.splice(i, 1);
  }

  // ------------------------------------------------------------------ what goes off
  /** Something goes off at (x, y, z). size 1 a small drone, 2 a shell or a drone's load, 3 a missile. */
  _blast(x, y, z, size, sk) {
    this.events.push({ type: 'blast', p: [x, y, z], size });
    for (const m of this.ru) if (m.st !== 'gone' && m.st !== 'flee' && Math.hypot(m.x - x, m.z - z) < size * 3 && Math.abs(m.y - y) < 6 && --m.hp <= 0) m.st = 'flee';
    for (const m of this.ua) if (Math.hypot(m.x - x, m.z - z) < size * 5) m.duck = 2 + this.rand() * 2;
    if (size >= 2 && y > SEA + 1 && this.fires.length < 14 && this.rand() < 0.45) this.fires.push({ x, y, z, t: 12 + this.rand() * 12 });
    // and whoever is on a board too close to it goes over
    const dx = sk.p[0] - x, dz = sk.p[2] - z, d = Math.hypot(dx, dz), reach = 2 + size * 2.2;
    if (d < reach && Math.abs(sk.p[1] - y) < 5 && this.grace <= 0 && sk.mode !== 'bail' && !(sk.guard > 0)) {
      this.grace = GRACE; const nx = d > 0.1 ? dx / d : 1, nz = d > 0.1 ? dz / d : 0; sk.v[0] = nx * (5 + size * 2); sk.v[1] = 6 + size; sk.v[2] = nz * (5 + size * 2); if (!sk.foot?.swim) sk._bail('blast', 14); this.events.push({ type: 'blasted' });
    }
  }
  /** A drone or a charge has found something. */
  _hit(o) {
    if (!o) return;
    if (o.kind === 'tank') { if (--o.ref.hp <= 0 && o.ref.st !== 'wreck') { o.ref.st = 'wreck'; this.events.push({ type: 'knockedOut' }); } }
    else if (o.kind !== 'man') o.ref.hp--;      // a man close enough is seen to by the blast itself
  }
  /** Something of theirs worth going for, or null. */
  _quarry(seed, menToo = true) {
    const list = [];
    for (const q of this.tanks) if (q.st !== 'wreck' && q.st !== 'gone') list.push({ kind: 'tank', ref: q, up: 2 }, { kind: 'tank', ref: q, up: 2 });
    if (!menToo) for (const q of this.landers) if (q.st !== 'gone' && q.hp > 0 && q.z > I.z - 640) list.push({ kind: 'lander', ref: q, up: 2.4 });
    if (menToo) for (const q of this.ru) if (q.st === 'move' || q.st === 'fire') list.push({ kind: 'man', ref: q, up: 1.2 });
    return list.length ? list[Math.floor(((seed * 997 + this.rand() * 3) % 1) * list.length)] : null;
  }
  _alive(o) { return o && (o.kind === 'man' ? o.ref.st === 'move' || o.ref.st === 'fire' : o.kind === 'tank' ? o.ref.st !== 'wreck' && o.ref.st !== 'gone' : o.kind === 'ship' ? o.ref.hp > 0 : o.ref.st !== 'gone' && o.ref.hp > 0); }

  // ------------------------------------------------------------------ the attackers
  _ships(dt) {
    const leaving = this.t > RAID.attack;
    for (const s of this.ships) {
      const sunk = s.hp <= 0;
      if (sunk) { s.list = Math.min(1, s.list + dt / 14); s.y = SEA - s.list * 9; continue; }
      if (leaving) { s.z -= 13 * dt; s.yaw += (Math.PI - s.yaw) * Math.min(1, dt * 0.5); } else s.z += Math.max(0, Math.min(22 * dt, (s.home - s.z) * dt * 0.45));
      s.list = (8 - s.hp) * 0.025;
    }
    // salvoes, one ship and then the other
    if (this.t > this.salvo && this.t < RAID.attack - 5) {
      this.salvo += 2.5; this.side ^= 1; const s = this.ships[this.side].hp > 0 ? this.ships[this.side] : this.ships[this.side ^ 1];
      if (s.hp > 0) for (let k = 0; k < 3; k++) this.queue.push({ at: this.t + k * 0.28, ship: s, k });
    }
    while (this.queue.length && this.queue[0].at <= this.t) {
      const { ship: s, k } = this.queue.shift(), r = this.rand, [tx, th, tz] = TARGETS[Math.floor(r() * TARGETS.length)];
      const from = [s.x + (k - 1) * 3, SEA + 8, s.z + 8], to = [I.x + tx + r() * 10 - 5, TOWN_Y + th + 0.4, I.z + tz + r() * 8 - 4], d = Math.hypot(to[0] - from[0], to[2] - from[2]) / (78 + r() * 14);
      const m = { x: from[0], y: from[1], z: from[2], yaw: 0, pitch: 0, s: 0, d, from, to, high: 46 + r() * 40, weave: (r() - 0.5) * 90, stop: 1 }; this.missiles.push(m); this.events.push({ type: 'missile', p: from });
      if (r() < 0.4) this._intercept(m, 0.55 + r() * 0.25);
    }
    // the drones come on their own, from all along the north
    if (this.t > this.wave && this.t < RAID.attack - 12) {
      const r = this.rand; this.wave += 0.75; const [tx, th, tz] = TARGETS[Math.floor(r() * TARGETS.length)], from = [I.x + (r() - 0.5) * 520, 38 + r() * 30, I.z - 620 - r() * 80], to = [I.x + tx + r() * 8 - 4, TOWN_Y + th + 0.4, I.z + tz + r() * 8 - 4];
      const m = { x: from[0], y: from[1], z: from[2], yaw: 0, pitch: 0, s: 0, d: Math.hypot(to[0] - from[0], to[2] - from[2]) / 34, from, to, stop: 1 }; this.drones.push(m);
      if (r() < 0.55) this._intercept(m, 0.45 + r() * 0.35);
    }
  }
  /** Where a missile or an attack drone is, s of the way there. */
  _along(m, s, out) {
    const bend = m.weave ? Math.sin(s * Math.PI) * m.weave : 0, dive = m.high === undefined;
    out[0] = lerp(m.from[0], m.to[0], s) + bend;
    out[1] = dive ? lerp(m.from[1], m.to[1], smoothstep(0.72, 1, s)) : lerp(m.from[1], m.to[1], s) + m.high * smoothstep(0, 0.2, s) * (1 - smoothstep(0.76, 1, s));
    out[2] = lerp(m.from[2], m.to[2], s); return out;
  }
  /** Send a drone up to meet it. */
  _intercept(m, s) {
    const meet = this._along(m, s, []); let best = PADS[0], d = 1e9; for (const p of PADS) { const q = Math.hypot(I.x + p[0] - meet[0], I.z + p[2] - meet[2]) + this.rand() * 30; if (q < d) { d = q; best = p; } }
    m.stop = s; const from = [I.x + best[0], TOWN_Y + best[1], I.z + best[2]]; this.inter.push({ m, from, to: meet, x: from[0], y: from[1], z: from[2], yaw: 0, pitch: 0 });
  }
  _sky(dt, sk) {
    const P = this._p ||= [0, 0, 0], N = this._n ||= [0, 0, 0];
    for (const list of [this.missiles, this.drones]) for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i]; m.s += dt / m.d;
      if (m.s >= m.stop) { this._along(m, m.stop, P); this._blast(P[0], P[1], P[2], list === this.missiles ? 3 : 2, sk); list.splice(i, 1); continue; }
      this._along(m, m.s, P); this._along(m, Math.min(1, m.s + 0.01), N); m.x = P[0]; m.y = P[1]; m.z = P[2]; m.yaw = Math.atan2(N[0] - P[0], N[2] - P[2]); m.pitch = Math.atan2(N[1] - P[1], Math.hypot(N[0] - P[0], N[2] - P[2]));
    }
    for (let i = this.inter.length - 1; i >= 0; i--) {
      const q = this.inter[i], k = clamp01(q.m.s / q.m.stop), e = k * k; if (k >= 1 || q.m.s >= q.m.stop) { this.inter.splice(i, 1); continue; }
      const x = lerp(q.from[0], q.to[0], e), y = lerp(q.from[1], q.to[1], e) + Math.sin(e * Math.PI) * 12, z = lerp(q.from[2], q.to[2], e);
      q.yaw = Math.atan2(x - q.x, z - q.z); q.pitch = Math.atan2(y - q.y, Math.hypot(x - q.x, z - q.z) + 1e-4); q.x = x; q.y = y; q.z = z;
    }
  }
  _landers(dt) {
    for (const c of this.landers) {
      if (c.st === 'gone') continue;
      if (c.hp <= 0) { c.list = Math.min(1, (c.list || 0) + dt / 9); c.y = SEA - c.list * 1.6; continue; }
      if (c.st === 'sail') { const left = c.stop - c.z, time = Math.max(dt, c.at - this.t); c.z += Math.min(left, left / time * dt); if (this.t >= c.at) c.st = 'down'; }
      else if (c.st === 'down') {
        c.ramp = Math.min(1, c.ramp + dt / 1.4);
        const since = this.t - c.at, k = this.landers.indexOf(c);
        if (c.out < TANKS_EACH && since > 1.6 + c.out * 6) { const lane = (k - 1) * 62 + (c.out ? 30 : -26) + this.rand() * 12; this.tanks.push({ x: c.x, y: this._ground(c.x, c.z + 9, SEA), z: c.z + 9, yaw: 0, turret: 0, hp: 4, st: 'drive', cool: 4 + this.rand() * 3, goal: [I.x + lane, I.z + LINE_Z - 62 - this.rand() * 62], home: c }); c.out++; }
        if (c.men < MEN_EACH && since > 2.2 + c.men * 0.8) { const lane = (k - 1) * 76 + (this.rand() - 0.5) * 72; this.ru.push({ x: c.x + (c.men % 2 ? 1.3 : -1.3), y: SEA + 1, z: c.z + 8, yaw: 0, phase: this.rand(), crouch: 0, move: 1, hp: 2, st: 'move', goal: [I.x + lane, I.z + LINE_Z - 38 - this.rand() * 84], home: c }); c.men++; }
        if (this.t > RAID.attack + 17) c.st = 'back';
      } else { c.ramp = Math.max(0, c.ramp - dt); c.z -= 11 * dt; if (c.z < I.z - 760) c.st = 'gone'; }
    }
  }
  /** One step along the ground towards (gx, gz). Returns true on arriving. */
  _step(o, gx, gz, speed, dt, floor) {
    const dx = gx - o.x, dz = gz - o.z, d = Math.hypot(dx, dz); if (d < 0.6) return true;
    const k = Math.min(d, speed * dt) / d; o.x += dx * k; o.z += dz * k; o.yaw = Math.atan2(dx, dz); o.y = Math.max(floor, this._ground(o.x, o.z, floor)); return false;
  }
  _tanks(dt, sk) {
    for (const q of this.tanks) {
      if (q.st === 'gone' || q.st === 'wreck') continue;
      if (this.t > RAID.attack) { q.st = 'back'; if (this._step(q, q.home.x, q.home.z + 9, 8, dt, SEA)) q.st = 'gone'; continue; }
      if (q.st === 'drive' && this._step(q, q.goal[0], q.goal[1], 6, dt, SEA)) q.st = 'hold';
      // the gun comes round on the town and fires
      const [ax, az] = q.aim || [q.x, I.z + 100], want = Math.atan2(ax - q.x, az - q.z) - q.yaw; q.turret += Math.atan2(Math.sin(want - q.turret), Math.cos(want - q.turret)) * Math.min(1, dt * 2);
      if ((q.cool -= dt) <= 0) {
        q.cool = 3.8 + this.rand() * 3; q.aim = [q.x + (this.rand() - 0.5) * 70, I.z + LINE_Z + (this.rand() - 0.6) * 22];
        const a = q.yaw + q.turret, mx = q.x + Math.sin(a) * 4.6, mz = q.z + Math.cos(a) * 4.6, tx = q.aim[0], tz = q.aim[1], l = Math.hypot(tx - mx, tz - mz) || 1;
        this.events.push({ type: 'gun', p: [mx, q.y + 2.1, mz], v: [(tx - mx) / l * 110, 3, (tz - mz) / l * 110] }); this.shells.push({ at: this.t + l / 110, to: [tx, this._ground(tx, tz, TOWN_Y) + 0.3, tz] });
      }
    }
    for (let i = this.shells.length - 1; i >= 0; i--) { const q = this.shells[i]; if (q.at <= this.t) { this.shells.splice(i, 1); this._blast(...q.to, 2, sk); } }
  }
  _men(dt) {
    const over = this.t > RAID.attack;
    for (const m of this.ru) {
      if (m.st === 'gone') continue;
      if (over) m.st = 'flee';
      if (m.st === 'move') { if (this._step(m, m.goal[0], m.goal[1], 3.4, dt, SEA)) m.st = 'fire'; }
      else if (m.st === 'flee') { if (this._step(m, m.home.x, m.home.z + 7, 5.6, dt, SEA)) m.st = 'gone'; }
      else m.yaw = 0;
      m.move = m.st === 'fire' ? 0 : 1; m.phase = (m.phase + dt * (m.st === 'flee' ? 2.4 : m.move * 1.6)) % 1; m.crouch += ((m.st === 'fire' ? 1 : 0) - m.crouch) * Math.min(1, dt * 6);
    }
    for (let i = this.ua.length - 1; i >= 0; i--) {
      const m = this.ua[i]; m.duck = Math.max(0, m.duck - dt);
      if (this.t > RAID.retreat + 6) { if (this._step(m, m.x, I.z + LINE_Z + 34, 4, dt, TOWN_Y - 1)) { this.ua.splice(i, 1); continue; } m.st = 'move'; }
      else if (m.st === 'move') { if (this._step(m, m.goal[0], m.goal[1], 5, dt, TOWN_Y - 1)) m.st = 'fire'; }
      else m.yaw = Math.PI;
      m.move = m.st === 'move' ? 1 : 0; m.phase = (m.phase + dt * m.move * 2) % 1; m.crouch += ((m.duck > 0 ? 1.6 : m.st === 'fire' ? 0.75 : 0) - m.crouch) * Math.min(1, dt * 7);
    }
  }
  /** Small arms, both ways: only the tracers are told. */
  _fire(dt, sk) {
    if (this.t > RAID.attack) return;
    this.shot -= dt;
    while (this.shot <= 0) {
      this.shot += 0.07; const theirs = this.rand() < 0.5, from = theirs ? this.ru : this.ua; if (!from.length) continue; const m = from[Math.floor(this.rand() * from.length)];
      if (m.st !== 'fire' || m.duck > 0) continue;
      const tz = theirs ? I.z + LINE_Z : m.z - 80, vx = (this.rand() - 0.5) * 14, vz = Math.sign(tz - m.z) * 95;
      this.events.push({ type: 'shot', p: [m.x, m.y + 1.15, m.z + Math.sign(vz) * 0.8], v: [vx, 2.6, vz] });
    }
  }

  // ------------------------------------------------------------------ the defenders' drones
  /** Fly o towards (x, y, z). Returns the distance left. */
  _fly(o, x, y, z, speed, dt) {
    const dx = x - o.x, dy = y - o.y, dz = z - o.z, d = Math.hypot(dx, dy, dz) || 1e-4, k = Math.min(1, speed * dt / d);
    o.x += dx * k; o.y += dy * k; o.z += dz * k; if (Math.hypot(dx, dz) > 0.5) o.yaw = Math.atan2(dx, dz); o.pitch = -0.3 * clamp01(d / 20); return d * (1 - k);
  }
  _launch(o) { const p = PADS[Math.floor(this.rand() * PADS.length)]; o.x = I.x + p[0]; o.y = TOWN_Y + p[1]; o.z = I.z + p[2]; o.top = o.y + 9 + o.seed * 12; o.st = 'rise'; o.tgt = null; o.doom = this.rand() < 0.5 ? 8 + this.rand() * 40 : 0; this.events.push({ type: 'buzz', p: [o.x, o.y, o.z] }); }
  _quads(dt, sk) {
    for (const q of this.quads) {
      if (q.st === 'wait') { if ((q.t -= dt) <= 0 && this.t < RAID.attack) this._launch(q); continue; }
      if (q.st === 'rise') { q.y += 13 * dt; if (q.y >= q.top) q.st = 'seek'; continue; }
      if (!this._alive(q.tgt)) q.tgt = this._quarry(q.seed);
      if (!q.tgt) {
        // nothing to go for: hold over the line, and go home once it is all over
        const a = this.t * (0.5 + q.seed) + q.seed * TAU, home = this.t > RAID.retreat;
        this._fly(q, I.x + Math.sin(a) * (30 + q.seed * 110), home ? TOWN_Y : 16 + q.seed * 18, I.z + LINE_Z + (home ? 70 : Math.cos(a) * 30 - 25), 18, dt); if (home && q.y < TOWN_Y + 2) { q.st = 'wait'; q.t = 1e9; q.y = -50; }
        continue;
      }
      const o = q.tgt.ref, flat = Math.hypot(o.x - q.x, o.z - q.z), left = this._fly(q, o.x + (flat > 22 ? Math.sin(this.t * 3 + q.seed * 9) * 5 : 0), o.y + (flat > 22 ? 13 + q.seed * 9 : q.tgt.up), o.z, flat > 22 ? 34 : 27, dt);
      const downed = q.doom && flat < q.doom;
      if (downed || (flat < 22 && left < 1.6)) { this._blast(q.x, q.y, q.z, 1, sk); if (!downed) this._hit(q.tgt); q.st = 'wait'; q.t = 3 + this.rand() * 5; q.y = -50; }
    }
  }
  _bombers(dt, sk) {
    for (const q of this.bombers) {
      if (q.st === 'wait') { if ((q.t -= dt) <= 0 && this.t < RAID.attack) this._launch(q); continue; }
      if (q.st === 'rise') { q.y += 9 * dt; if (q.y >= q.top + 12) q.st = 'seek'; continue; }
      if (!this._alive(q.tgt) || q.tgt.kind === 'man') q.tgt = this._quarry(q.seed, false);
      const home = this.t > RAID.retreat, o = q.tgt?.ref;
      if (!o) { this._fly(q, I.x + (q.seed - 0.5) * 240, home ? TOWN_Y : 34, I.z + LINE_Z + (home ? 70 : -20), 16, dt); if (home && q.y < TOWN_Y + 2) { q.st = 'wait'; q.t = 1e9; q.y = -50; } continue; }
      this._fly(q, o.x + Math.sin(this.t + q.seed * 7) * 1.5, o.y + 24 + q.seed * 6, o.z, 20, dt); q.pitch = 0;
      if (Math.hypot(o.x - q.x, o.z - q.z) < 4 && (q.drop -= dt) <= 0) { q.drop = 3.2 + this.rand() * 2; this.bombs.push({ x: q.x, y: q.y - 1, z: q.z, v: 0, floor: o.y + 1.2, tgt: q.tgt, yaw: 0, pitch: 0 }); }
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) { const b = this.bombs[i]; b.v += 13 * dt; b.y -= b.v * dt; if (b.y <= b.floor) { this.bombs.splice(i, 1); this._blast(b.x, b.floor, b.z, 2, sk); if (this._alive(b.tgt) && Math.hypot(b.tgt.ref.x - b.x, b.tgt.ref.z - b.z) < 4) this._hit(b.tgt); } }
  }
  /** Boats with nobody in them, in from both sides at the ships and the landing craft. */
  _boats(dt, sk) {
    for (const [i, q] of this.boats.entries()) {
      if (q.st === 'wait') {
        if ((q.t -= dt) <= 0 && q.runs > 0 && this.t < RAID.attack) { const side = i % 2 ? 1 : -1; q.x = I.x + side * 520; q.y = SEA; q.z = I.z - 520 - this.rand() * 220; q.st = 'run'; q.runs--; q.tgt = null; q.doom = this.rand() < 0.4 ? 30 + this.rand() * 90 : 0; }
        continue;
      }
      if (!q.tgt || !this._alive(q.tgt)) { const list = [...this.ships.filter((s) => s.hp > 0).map((ref) => ({ kind: 'ship', ref })), ...this.landers.filter((c) => c.st !== 'gone' && c.hp > 0).map((ref) => ({ kind: 'lander', ref }))]; q.tgt = list.length ? list[(i + Math.floor(q.seed * 7)) % list.length] : null; }
      if (!q.tgt) { q.st = 'wait'; q.t = 6; q.y = -50; continue; }
      const o = q.tgt.ref, dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) || 1;
      q.yaw = Math.atan2(dx, dz) + Math.sin(this.t * 2.2 + q.seed * 9) * 0.35 * clamp01((d - 30) / 80); q.x += Math.sin(q.yaw) * 31 * dt; q.z += Math.cos(q.yaw) * 31 * dt;
      if (d < 9 || d < q.doom) { this._blast(q.x, SEA + 1.2, q.z, d < 9 ? 3 : 2, sk); if (d < 9) this._hit(q.tgt); q.st = 'wait'; q.t = 8 + this.rand() * 8; q.y = -50; }
    }
  }
}
