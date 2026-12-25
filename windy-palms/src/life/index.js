// Everything in the city that moves by itself: traffic, trains, the big wheel, boats, birds, blimp, kites, people and their dogs.
// Budget: at most 14 draw calls and 60k triangles, well under a millisecond per frame, nothing allocated while running.
import { G } from '../render/globals.js';
import { GlowSet } from '../render/sky.js';
import { WATER_Y, WHEEL } from '../world/layout.js';
import { Traffic, green } from './traffic.js';
import { makeFleet } from './vehicles.js';
import { Trains } from './trains.js';
import { Rig } from './rig.js';
import { Wheel } from './wheel.js';
import { Boats } from './water.js';
import { Sky } from './sky.js';
import { Birds } from './birds.js';
import { Crowd } from './crowd.js';
import { makeDecals, SHADOW, BEAM, WAKE, GLOW } from './decals.js';
import { Tape } from './tape.js';

const HALOS = 190, DRAW = 330;
const BUILD_STILL = { p: [0, 0, 0], v: [0, 0, 0] };

export class Life {
  /** renderer: Renderer (or null in tests); data: what buildWorld returned. onEvent: optional listener for { type, p, v, kind, n }. */
  constructor(renderer, data) {
    this.r = renderer; this.d = data; this.t = 0; this.on = true; this.cull = true; this.onEvent = null; this.msg = { type: '', kind: '', p: [0, 0, 0], v: [0, 0, 0], n: 0 };
    const world = data.world, ground = data.groundAt || (() => 0), near = (x, z) => { const y = ground(x, z, 3); return y > -1.2 && y < 1.2 ? y : 0; }, spot = (x, z) => { const y = ground(x, z, 5); return y > WATER_Y + 0.02 ? y : null; };
    this.fleet = makeFleet(); this.traffic = new Traffic({ heightAt: near }); this.traffic.world = world; this.traffic.setSizes(this.fleet); this.trains = new Trains(); this.rig = new Rig(); this.wheel = new Wheel(this.rig); this.rig.mark(); this.boats = new Boats(this.rig); this.rig.mark(); this.sky = new Sky(this.rig); this.rig.mark(); this.birds = new Birds(spot); this.crowd = new Crowd(world, ground, data); this.decals = makeDecals(150); this.halos = new GlowSet(HALOS); this.spots = this.halos.a.array; this.hues = this.halos.c.array;
    for (const c of this.traffic.cars) { const K = this.fleet[c.kind]; c.box = { x: 0, y: 0, z: 0, hx: K.hx, hy: K.h / 2, hz: K.hz, yaw: 0, vx: 0, vz: 0, kind: K.box || 'car', ref: c, horn: 0 }; }
    for (const s of [this.traffic, this.trains, this.birds, this.crowd]) s.events = (type, o) => this._say(type, o);
    this.eye = { x: 0, y: 0, z: 0, fx: 0, fz: 1, k: 1.5, on: false }; this._seen = (x, z, r) => this._inView(x, z, r); this._shadow = (x, y, z, yaw, hx, hz, h, k) => this.decals.put(x, y, z, yaw, hx, hz, h, k); this._halo = (x, y, z, c, r, day) => this._glow(x, y, z, c, r, day);
    this.signals = []; import('../world/dressing.js').then((m) => this._hang(m.SIGNALS || [])).catch(() => { /* no street furniture, no lights to switch */ });
    this.tape = new Tape([{ list: this.traffic.cars, keys: ['x', 'y', 'z', 'yaw', 'up', 'tip', 'roll', 'steer', 'dive', 'lean', 'brake', 'left', 'right', 'vx', 'vz'], turns: ['yaw'] }, { list: this.trains.trains.flatMap((t) => t.cars), keys: ['x', 'z', 'yaw', 'vx', 'vz'], turns: ['yaw'] }]);
    this.air = { t: 0, h: 0, bail: false }; this.told = false; this.was = '';
    if (renderer?.scene) renderer.scene.add(...this.fleet.map((k) => k.batch.mesh), this.trains.batch.mesh, this.rig.build(), this.birds.batch.mesh, this.crowd.batch.mesh, this.crowd.dogs.batch.mesh, this.decals.mesh, this.halos.mesh); else this.rig.build();
  }
  /** Remember where cars and trains are. at: the replay's clock. */
  note(at) { this.tape.put(at); }
  /** Instant replay: put them back to where they were at that moment. Without a moment the present returns. */
  rewind(at) {
    const T = this.tape; if (at === undefined) T.end(); else { T.begin(); T.show(at); }
    for (const t of this.trains.trains) for (const c of t.cars) { const b = c.box; b.x = c.x; b.z = c.z; b.yaw = c.yaw; b.vx = c.vx; b.vz = c.vz; }
  }
  /** Show or hide the traffic. Everything else stays. */
  enable(on) { this.on = this.traffic.on = !!on; }
  /** Optional: the game may forward simulation events and { type: 'bank', value }. Until it does, big landings are read off the view. */
  event(e, v) {
    this.told = true; const p = e.p || v.p; if (e.type === 'land' && !e.sketchy) { const worth = (e.height || 0) + (e.tricks?.length || 0) * 0.5 + Math.abs(e.spin || 0) / 300; if (worth > 1.7) this.crowd.applause(p, Math.min(30, 12 + worth * 3), Math.min(3.4, 1 + worth * 0.35)); } else if (e.type === 'bank' && e.value > 1500) this.crowd.applause(p, 28, 3); else if (e.type === 'gap') this.crowd.applause(p, 34, 3);
  }
  _say(type, o) { if (!this.onEvent) return; const m = this.msg; m.type = type; m.kind = o.K?.id || ''; m.p[0] = o.x; m.p[1] = o.y; m.p[2] = o.z; m.v[0] = o.vx || 0; m.v[1] = 0; m.v[2] = o.vz || 0; m.n = o.n || 1; this.onEvent(m); }

  _look() { const c = this.r?.camera, e = this.eye; e.on = !!c && this.cull; if (!c) return; const m = c.matrixWorld.elements; e.x = c.position.x; e.y = c.position.y; e.z = c.position.z; const l = Math.hypot(m[8], m[10]) || 1; e.fx = -m[8] / l; e.fz = -m[10] / l; e.tilt = Math.min(1, Math.abs(m[9])); const P = c.projectionMatrix?.elements, half = P?.[0] ? (1 + Math.abs(P[8])) / P[0] : Math.tan((c.fov || 60) * Math.PI / 360) * (c.aspect || 1); e.k = half * 1.12 + 0.12 + e.tilt * 1.5; }   // from the lens itself, because menus slide the picture sideways
  /** Generous test from above: could a thing of radius r at (x, z) be in the picture? Steep views count as seeing all around. */
  _inView(x, z, r) { const e = this.eye; if (!e.on || e.tilt > 0.8) return true; const dx = x - e.x, dz = z - e.z, f = dx * e.fx + dz * e.fz; return f > -r - 3 && Math.abs(dx * e.fz - dz * e.fx) < Math.max(f, 0) * e.k + r + 4; }
  _glow(x, y, z, c, r, day) { if (this.nGlow >= HALOS) return; const i = this.nGlow++ * 4, a = this.spots, h = this.hues; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = r; h[i] = c >> 16 & 255; h[i + 1] = c >> 8 & 255; h[i + 2] = c & 255; h[i + 3] = day ? 255 : 0; }

  update(dt, view) {
    const v = view || BUILD_STILL; dt = Math.min(dt, 0.1); this.t += dt; const night = G.uNight.value, parts = this.r?.particles || null; this._look();
    if (dt > 0) { if (!this.told) this._guess(dt, v); if (!this.tape.held) { this.traffic.update(dt, v, this._seen); this.traffic.bumps(dt, this.d.world, v.p[0], v.p[2]); this.trains.update(dt, night, parts, v); } this.wheel.update(dt, this.t); this.boats.update(dt, this.t); this.sky.update(dt, this.t, v.p, parts); this.birds.update(dt, this.t, v, this._seen); this.crowd.update(dt, v, this._seen); }
    if (this.was === 'bail' && v.mode !== 'bail') this._spare(v.p); this.was = v.mode; this._boxes(v.p); this._draw(night, v);
  }
  /** Whoever gets up right where a car or train has come to a stop may walk out of it, instead of being knocked over again. */
  _spare(p) { for (const c of this.traffic.cars) c.box.pass = within(c.box, p, 1); for (const t of this.trains.trains) for (const c of t.cars) c.box.pass = within(c.box, p, 1); }
  /** Spot a big landing from the view alone. */
  _guess(dt, v) { const a = this.air; if (v.mode === 'air') { a.t += dt; a.h = Math.max(a.h, v.height || 0); a.trick = a.trick || !!v.trick || !!v.grab; } else { if (v.mode === 'ground' && a.t > 0 && (a.h > 1.7 || (a.trick && a.h > 1.1))) this.crowd.applause(v.p, Math.min(30, 12 + a.h * 3), Math.min(3.4, 1 + a.h * 0.35)); a.t = 0; a.h = 0; a.trick = false; } }
  _boxes(p) {
    const list = this.d.world?.boxes; if (!list) return; let n = 0;
    if (this.on) for (const c of this.traffic.cars) { if (!c.lane) continue; const b = c.box; b.x = c.x; b.y = c.y + c.up + b.hy; b.z = c.z; b.yaw = c.yaw; b.vx = c.vx; b.vz = c.vz; b.horn = c.horn; if (b.tow) { const q = c.swing * (b.hz + 0.6); b.vx -= Math.cos(c.yaw) * q; b.vz += Math.sin(c.yaw) * q; }      // the tail of a long car swings out in a bend, and whoever hangs on has to go with it
      if (near(b, p, 60) && !(b.pass && (b.pass = within(b, p, 0.6)))) list[n++] = b; }
    for (const t of this.trains.trains) for (const { box: b } of t.cars) if (near(b, p, 145) && !(b.pass && (b.pass = within(b, p, 0.6)))) list[n++] = b;   // listed from further off, because they can be heard
    for (const b of this.boats.list) if (b.box && near(b.box, p, 60)) list[n++] = b.box; list.length = n; this.pod?.boxes(list, p); this.extra?.boxes(list, p);
  }
  /** Foam behind whoever is swimming, on two legs or four. */
  _foam(v) { if (v.mode !== 'foot' || v.climb) return; const wy = this.d.world.waterAt(v.p[0], v.p[2]); if (!(wy > v.p[1] + 0.35) || wy > v.p[1] + 1.7 || v.speed < 0.7) return; const car = v.kind === 'car', l = car ? 4.4 : v.mount ? 2.8 : 1.9, k = Math.hypot(v.f[0], v.f[2]) || 1, on = v.mount ? 1 : 0.7, x = v.f[0] / k, z = v.f[2] / k; this.decals.put(v.p[0] + x * (on - l), wy + 0.03, v.p[2] + z * (on - l), Math.atan2(x, z), car ? 2.1 : v.mount ? 1.5 : 0.95, l, Math.min(1.5, 0.45 + v.speed * 0.3), WAKE); }
  _draw(night, v) {
    const e = this.eye, seen = this._seen, D = this.decals; D.at = 0; this.nGlow = 0; const dark = night > 0.05, halo = this._halo;
    for (const k of this.fleet) k.count = 0;
    if (this.on) for (const c of this.traffic.cars) {
      if (!c.lane) continue; const dx = c.x - e.x, dz = c.z - e.z, d = Math.sqrt(dx * dx + dz * dz); if (e.on && (d > DRAW || !seen(c.x, c.z, c.hz + 1))) continue;
      const K = this.fleet[c.kind], A = K.batch.data, i = K.count++ * 4, s = Math.sin(c.yaw), q = Math.cos(c.yaw); A.iPos[i] = c.x; A.iPos[i + 1] = c.y + c.up; A.iTip[i >> 2] = c.tip; A.iPos[i + 2] = c.z; A.iPos[i + 3] = c.yaw; A.iPose[i] = c.roll; A.iPose[i + 1] = c.steer; A.iPose[i + 2] = c.dive; A.iPose[i + 3] = c.lean; A.iLamp[i] = c.brake; A.iLamp[i + 1] = c.left; A.iLamp[i + 2] = c.right; A.iLamp[i + 3] = c.seed;
      A.iC1[i] = c.c1 >> 16 & 255; A.iC1[i + 1] = c.c1 >> 8 & 255; A.iC1[i + 2] = c.c1 & 255; A.iC2[i] = c.c2 >> 16 & 255; A.iC2[i + 1] = c.c2 >> 8 & 255; A.iC2[i + 2] = c.c2 & 255;
      if (d < 170) D.put(c.x, c.y + 0.025, c.z, c.yaw, K.hx * 0.96, K.hz * 0.97, K.h * 0.95, SHADOW);
      if (!dark) continue; const face = -(dx * s + dz * q) / (d || 1), h = K.head, t = K.tail;                              // 1 when the car looks straight at us
      if (d < 130) { const l = 7.5; D.put(c.x + s * (K.hz + l - 0.4), c.y + 0.05, c.z + q * (K.hz + l - 0.4), c.yaw, 3.1, l, 1, BEAM); if (d < 70) D.put(c.x - s * (K.hz + 0.7), c.y + 0.05, c.z - q * (K.hz + 0.7), c.yaw, 1.5, 1.5, 0.22 + c.brake * 0.4, GLOW); }
      if (face > 0.05) for (let o = -1; o <= 1; o += 2) halo(c.x + s * h[2] + q * h[0] * o, c.y + h[1], c.z + q * h[2] - s * h[0] * o, 0xffe9c0, 0.5 + face * 1.1); else if (face < -0.05) for (let o = -1; o <= 1; o += 2) halo(c.x + s * t[2] + q * t[0] * o, c.y + t[1], c.z + q * t[2] - s * t[0] * o, 0xff2c20, 0.4 + c.brake * 0.55);
    }
    for (const k of this.fleet) k.batch.flush(k.count);
    this.rig.show(seen(WHEEL.x, WHEEL.z, WHEEL.r), this.boats.seen(seen), this.sky.seen(seen)); this.trains.draw(seen); this.birds.draw(seen, e, this._shadow); this.crowd.draw(seen, e, this._shadow); this.boats.decals(this._shadow, seen); this.stable?.draw(seen, e, this._shadow); this.garage?.draw(seen, e, this._shadow); this.sea?.draw(seen, e, this._shadow); this._foam(v); D.flush(D.at);
    if (dark) { this.wheel.glows(halo); this.boats.glows(halo); this.sky.glows(halo, this.t); for (const t of this.trains.trains) { const c = t.cars[0], s = Math.sin(c.yaw), q = Math.cos(c.yaw); if (-(c.x - e.x) * s - (c.z - e.z) * q > 0) for (let o = -1; o <= 1; o += 2) halo(c.x + s * 5.4 + q * 0.78 * o, c.y + 0.98, c.z + q * 5.4 - s * 0.78 * o, 0xffe9c0, 1.5); if (t.flash > 0) halo(t.sx, c.y + 0.2, t.sz, 0x9fd4ff, 5); } }
    this._signals(halo, e, dark); this.halos.mesh.visible = this.nGlow > 0; if (this.nGlow) { this.halos.mesh.geometry.instanceCount = this.nGlow; this.halos.flush(); }
  }
  /** Tie every signal head to its crossing. */
  _hang(list) { this.signals = list.map(({ p, yaw, axis }) => { let node = null, bd = 400; for (const n of this.traffic.nodes) { const d = (n.x - p[0]) ** 2 + (n.z - p[2]) ** 2; if (d < bd) { bd = d; node = n; } } const a = yaw * Math.PI / 180; return { node, d: axis === 'z' ? 0 : 1, x: p[0] + Math.sin(a) * 0.05, y: p[1], z: p[2] + Math.cos(a) * 0.05, s: Math.sin(a), c: Math.cos(a) }; }).filter((q) => q.node); }
  /** Light the lens that matches what the drivers are doing. */
  _signals(put, e, dark) {
    for (const q of this.signals) {
      const dx = e.x - q.x, dz = e.z - q.z; if (dx * dx + dz * dz > 14400 || dx * q.s + dz * q.c < 1 || !this._seen(q.x, q.z, 1)) continue; const left = q.node.arms > 2 ? green(q.node, q.d, this.traffic.t) : 9, k = left <= 0 ? 0 : left < 2.2 ? 1 : 2;
      for (let i = dark ? 1 : 0; i < 2; i++) put(q.x, q.y + 0.33 - k * 0.33, q.z, LENS[k], dark ? 0.8 : 0.45, true);   // twice by day, when a halo shows at a third of its strength
    }
  }
}
const near = (b, p, r) => (b.x - p[0]) ** 2 + (b.z - p[2]) ** 2 < r * r;
/** Is a skater standing at p inside this box, or closer than m to it? */
const within = (b, p, m) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), x = p[0] - b.x, z = p[2] - b.z; return Math.abs(x * c - z * s) < b.hx + m && Math.abs(x * s + z * c) < b.hz + m && Math.abs(p[1] + 0.9 - b.y) < b.hy + 1; };
const LENS = [0xff3a2c, 0xffb02a, 0x35f08a];
