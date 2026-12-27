// The skater simulation. Pure maths: runs the same in the browser and in Node tests.
//
// One rigid "board frame" slides over the triangle world. `p` is the point under the middle of the board, `up` the board's
// normal, `f` its nose direction. Rider's left is up x f. Fixed step, 120 Hz.
import {
  v3, set, copy, add, sub, scale, addS, dot, len, cross, norm, reject, rotAxis, alignUp, signedAngle, mix3,
  clamp, clamp01, lerp, damp, approach, smooth, quatFromFrame, quatSlerp, TAU,
} from './math.js';
import { SURF, SURF_INFO } from '../world/materials.js';
import { TRICKS, GRABS, GRINDS, pickTrick, dir8 } from './tricks.js';
import { hopOff, hopOn, walk } from './foot.js';
import { enter, swim } from './swim.js';
import { mount, dismount, ride, leave, round, steedNear } from './ride.js';
import { RIDEKIT } from '../packs/registry.js';
import { swimBeluga } from './beluga.js';
import { rideTrain } from './rail.js';
import { drive, bump } from './drive.js';
import { fly } from './fly.js';
import { glide } from './glide.js';
import { jet } from './jet.js';
import { sail } from './boat.js';
import { hullOf } from './hulls.js';
import { surf } from './surf.js';
import { dive } from './squid.js';
import { DIVE, sky, pull, height } from './dive.js';

export const G = 13;              // slightly heavy gravity: snappy pops, honest drops
export const STEP = 1 / 120;
const H = 0.55;                   // contact ray starts this far above the wheels
const PUSH_TOP = 9.6;             // fastest you can get by pushing on the flat (m/s)
const Y = [0, 1, 0];

export const emptyInput = () => ({ steer: 0, drive: 0, padOn: false, padX: 0, padY: 0, padT: 0, flick: null, mx: 0, my: 0, lift: 0, yaw: 0, jump: false, hop: false, ride: false });

export class Skater {
  /**
   * @param {import('./collision.js').CollisionWorld} world
   * @param {{lifts?:Array, gaps?:Array, bounds?:number[], assist?:number, goofy?:boolean, swims?:boolean, steeds?:Array}} opts  swims: water is somewhere to go, not the end of the ride; steeds: horses to get on
   */
  constructor(world, opts = {}) {
    this.w = world; this.lifts = opts.lifts || []; this.gaps = opts.gaps || [];
    this.bounds = opts.bounds || [-1e4, -1e4, 1e4, 1e4];
    this.assist = opts.assist ?? 1;       // 1 = forgiving landings, 0 = you land what you land
    this.goofy = !!opts.goofy; this.swims = !!opts.swims; this.steeds = opts.steeds || []; this.steed = null; this.grav = 1; this.guard = 0; this.beam = null;
    this.p = v3(); this.v = v3(); this.up = v3(0, 1, 0); this.f = v3(0, 0, 1); this.n = v3(0, 1, 0);
    this.events = [];
    this.off = v3(); this.qoff = [0, 0, 0, 1];           // decaying visual offsets that hide position / rotation snaps
    this.q = [0, 0, 0, 1]; this.view = {};
    const spot = () => ({ p: v3(), f: v3(0, 0, 1) }); this.safe = spot(); this.safe2 = spot(); this.dry = spot(); this.dry2 = spot(); this.safeT = 0;      // places to stand up again: the last and the one before; dry: the same on level ground only
    this.time = 0;
    this.reset(v3(0, 0.05, 0), 0);
  }

  /** Put the skater down at a point facing yaw (radians). */
  reset(p, yaw = 0, speed = 0) {
    if (this.foot?.horse) leave(this);
    copy(this.p, p); set(this.f, Math.sin(yaw), 0, Math.cos(yaw)); set(this.up, 0, 1, 0); set(this.n, 0, 1, 0); scale(this.v, this.f, speed);
    const h = _hit; if (this.w.raycast(p[0], p[1] + 1.2, p[2], 0, -1, 0, 6, h)) { this.p[1] = h.y; set(this.n, h.nx, h.ny, h.nz); this.surf = h.surf; alignUp(this.up, this.f, this.n); }
    this.mode = 'ground'; this.surf ??= 0; this.dir = 1; this.steer = 0; this.kappa = 0;
    this.airT = 0; this.groundT = 0; this.popped = false; this.vertAir = null; this.pred = null; this.predT = 0;
    this.spinV = 0; this.spin = 0; this.trick = null; this.done = []; this.grabs = []; this.grab = null; this.trickQueue = null;
    this.crouch = 0; this.loadT = 0; this.wind = 0; this.pushT = 0; this.pushing = false; this.brake = 0; this.slide = 0; this.slideD = 0;
    if (this.tow) this.tow.b.tow = false;
    this.foot = null; this.tow = null; this.near = null; this.manual = null; this.gr = null; this.noGrind = 0; this.lastLine = -1; this.steerT = 0; this.lipPop = 0;
    this.squash = 0; this.squashV = 0; this.y0 = this.p[1]; this.peak = this.p[1]; this.lowY = this.p[1]; this.highY = this.p[1];
    this.bailT = 0; this.wet = 0; this.liftT = 0; this.wallride = 0; this.aim = null; this.startP = v3(...this.p); this.nollie = false; this.sketch = 0;
    this.ownAir = false; this.stillT = 0;
    set(this.off, 0, 0, 0); this.qoff = [0, 0, 0, 1];
    for (const s of [this.safe, this.safe2, this.dry, this.dry2]) { copy(s.p, this.p); copy(s.f, this.f); }
    quatFromFrame(this.q, this.up, this.f);
  }

  emit(type, d) { this.events.push({ type, ...d }); }
  /** Take and clear pending events. */
  drain() { const e = this.events; this.events = []; return e; }
  get speed() { return len(this.v); }
  /** True when riding the "wrong" way round for the rider's stance. */
  get sw() { return this.dir < 0; }
  get airborne() { return this.mode === 'air' && this.airT > 0.05; }

  // ------------------------------------------------------------------------------------------------ step
  step(dt, inp) {
    this.time += dt;
    const k = Math.exp(-13 * dt); scale(this.off, this.off, k);
    quatSlerp(this.qoff, this.qoff, ID, 1 - Math.exp(-13 * dt));
    this.squashV += (-240 * this.squash - 22 * this.squashV) * dt; this.squash += this.squashV * dt;
    this.sketch = Math.max(0, this.sketch - dt * 1.4);
    if (this.noGrind > 0) this.noGrind -= dt;
    if (this.mode === 'bail') { this.bailT += dt; return; }
    if ((inp.ride || inp.hop) && this.mode === 'air' && (this.high || this.chute)) { inp.ride = inp.hop = false; pull(this); }
    if (inp.ride) { inp.ride = false; if (this.foot?.horse) dismount(this); else mount(this); }
    if (inp.hop) { inp.hop = false; const o = this.foot; if (!o) hopOff(this); else if (o.horse) dismount(this); else if (o.swim || this.swims && !o.climb && this.w.waterAt(this.p[0], this.p[2]) > this.p[1] + 0.03) { this.wet = 1; this.respawn('here'); return; } else hopOn(this); }
    if (this.stabT > 0) this.stabT -= dt;
    if (this.boots > 0 && (this.boots -= dt) <= 0) { this.boots = 0; this.emit('bootsOff', {}); }
    if (this.mode === 'foot' && this.foot.air > 0 && !this.foot.horse && !(this.boots > 0) && this.v[1] < -16 && height(this) > 55) hopOn(this);    // too far to fall on foot: the board goes under the feet
    if (this.mode !== 'air') { this.shot = null; this.chute = false; this.high = false; this.shouted = false; this.beam = null; this.altT = 0; } if (this.guard > 0) this.guard -= dt; for (const h of this.steeds) if (h.sky > 0) h.sky -= dt; this.steed = this.steeds.length ? steedNear(this) : null;
    if (this.foot) { const n = clamp(Math.ceil(this.speed * dt / 0.12), 1, 4); for (let i = 0; i < n && this.foot; i++) { const o = this.foot; (o.horse ? RIDE[o.horse.kind] || RIDEKIT[o.horse.kind]?.step || ride : o.swim ? swim : walk)(this, dt / n, inp); } if (this.foot?.thrown) { const hurt = this.foot.bucked, side = Math.sin(this.foot.yaw); this.foot.thrown = this.foot.bucked = false; dismount(this); if (hurt) this.fling(side * 5 + 2, 7.5, Math.cos(this.foot?.yaw || 0) * 5); } this._world(dt); return; }

    const load = inp.padOn && (this.mode !== 'air') && inp.padY < -0.3 ? clamp01((-inp.padY - 0.2) / 0.6) : 0;
    this.crouch += (load - this.crouch) * damp(load > this.crouch ? 16 : 10, dt);
    this.loadT = load > 0.25 ? this.loadT + dt : Math.max(0, this.loadT - dt * 3);
    this.wind += (((load > 0.25 ? inp.steer : 0)) - this.wind) * damp(load > 0.25 ? 9 : 3, dt);
    if (inp.flick) this._flick(inp.flick, inp);

    if (this.boost && this.mode === 'ground' && this.speed < 27) addS(this.v, this.v, this.f, this.dir * 17 * dt);      // rockets
    if (this.bouncy && this.mode === 'ground' && this.groundT > 0.4) { addS(this.v, this.v, this.n, 9.5); addS(this.p, this.p, this.n, 0.02); this._launch(true); this.emit('boing', { p: v3(...this.p), speed: 9.5 }); }
    const n = this.mode === 'grind' ? 1 : clamp(Math.ceil(this.speed * dt / 0.12), 1, 4), h = dt / n;
    for (let i = 0; i < n && this.mode !== 'bail'; i++) {
      if (this.mode === 'ground') this._ground(h, inp); else if (this.mode === 'air') this._air(h, inp); else if (this.mode === 'grind') this._grind(h, inp);
    }
    this._trickTick(dt, inp);
    this._world(dt);
  }

  /** Change the frame abruptly without the eye noticing: the drawn position and rotation glide to the new ones. */
  _snap(fn) {
    const p0 = _s0, q0 = [0, 0, 0, 1]; copy(p0, this.p); quatFromFrame(q0, this.up, this.f); qmul(q0, this.qoff, q0);
    fn();
    this.off[0] += p0[0] - this.p[0]; this.off[1] += p0[1] - this.p[1]; this.off[2] += p0[2] - this.p[2];
    const q1 = [0, 0, 0, 1]; quatFromFrame(q1, this.up, this.f); qmul(this.qoff, q0, qconj(q1));
  }

  // ------------------------------------------------------------------------------------------------ ground
  _ground(dt, inp) {
    const { p, v, up, f, n } = this, info = SURF_INFO[this.surf] || SURF_INFO[0], hit = _hit;
    this.groundT += dt; if (this.tow || inp.padOn) this._reach(inp);
    addS(v, v, n, -dot(v, n));
    const l = cross(_l, n, f);
    let vf = dot(v, f), vl = dot(v, l);
    if (Math.abs(vf) > 0.3) this.dir = vf > 0 ? 1 : -1;
    const sp0 = Math.hypot(vf, vl), flat = n[1] > 0.94, steep = n[1] < 0.8;

    // steering: the wheels carry the velocity round with the board
    this.steer += (clamp(inp.steer, -1, 1) - this.steer) * damp(13, dt);
    const slow = this.tow ? 0.12 : this.manual ? 0.55 : this.crouch > 0.3 ? 0.8 : 1;
    let w = -this.steer * Math.min(2.7, 15 / Math.max(sp0, 1)) * slow;
    if (this.slide) w *= 1.5;
    if (sp0 < 1.2 && n[1] < 0.985 && Math.abs(inp.steer) < 0.2) {        // stalled on a slope: let the board swing to the fall line
      set(_a, 0, -1, 0); reject(_a, _a, n); if (len(_a) > 0.1) { norm(_a); let a = signedAngle(f, _a, n); if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI; w += clamp(a * 3, -1.6, 1.6) * (1 - sp0 / 1.2); }
    }
    if (this.assist && sp0 > 2.5 && !this.tow) w += this._guide(sp0, vf, w);
    rotAxis(f, f, n, w * dt); reject(f, f, n); norm(f); cross(l, n, f);

    // forces along and across the board
    const gf = -G * f[1], gl = -G * l[1];
    const press = Math.max(0, G * n[1] + sp0 * sp0 * this.kappa) + 3, grip = 1.25 * press;
    vf += gf * dt;
    const slip = Math.abs(gl) - grip; if (slip > 0) vl += Math.sign(gl) * slip * dt;
    const bite = Math.min(Math.abs(vl), Math.max(1.5, grip - Math.abs(gl)) * dt * 1.4);
    if (bite > 0) { const a = Math.abs(vl) - bite, gain = vl * vl - a * a; vl = Math.sign(vl) * a; vf = (Math.abs(vf) > 0.02 ? Math.sign(vf) : Math.sign(gf) || this.dir) * Math.sqrt(vf * vf + gain * 0.55); }
    if (Math.abs(vl) > 0.4) { const a = Math.atan2(vl, Math.abs(vf)) * Math.sign(vf || 1); rotAxis(f, f, n, clamp(a, -1, 1) * 5 * dt); }

    // rolling and air drag
    const tuck = this.crouch > 0.3 ? 0.0024 : 0.0036;
    let drag = (info.drag > 2 ? info.drag * (0.3 + 0.7 * Math.min(1, sp0 / 3.5)) : info.drag) + tuck * sp0 * sp0 + (this.manual ? 0.12 : 0);
    if (this.surf === SURF.STAIRS && sp0 > 2.5) drag += 2;
    const s = Math.abs(vf); vf = Math.sign(vf) * Math.max(0, s - drag * dt);

    // push, pump, brake
    const wantPush = inp.drive > 0.3 && this.crouch < 0.3 && !this.manual && !this.slide && !this.tow;
    this.pushT = Math.max(0, this.pushT - dt);
    if (wantPush && n[1] > 0.8 && s < PUSH_TOP - 0.5 && this.pushT <= 0) {
      if (s < 0.8 && vf < 0.8 && gf > -1.5) { this.dir = 1; if (vf < 0) vf = 0; }
      this.pushT = 0.62; this.pushDV = 2.3 * Math.max(0.15, 1 - (s / PUSH_TOP) ** 2) * (1 + Math.max(0, -gf * this.dir) * 0.12); this.pushed = false;
    }
    if (this.pushT > 0.18 && this.pushT < 0.44 && !this.manual) { vf += this.dir * this.pushDV * dt / 0.26; if (!this.pushed) { this.pushed = true; this.emit('push', { speed: s }); } }
    this.pushing = this.pushT > 0;
    this.lowY = Math.min(this.lowY + dt * 0.12, p[1]); this.highY = Math.max(this.highY - dt * 0.25, p[1]);
    if (inp.drive > 0.3 && !this.manual && (steep || Math.abs(this.kappa) > 0.04) && s > 0.6) {
      const cap = Math.max(5, this.highY - this.lowY + 2.4);
      if (0.5 * s * s + G * (p[1] - this.lowY) < G * cap) vf += Math.sign(vf) * 3.4 * dt;
    }
    const braking = inp.drive < -0.35 && this.crouch < 0.3;
    this.brake += ((braking ? 1 : 0) - this.brake) * damp(12, dt);
    if (braking) {
      if (s > 5.2 && n[1] > 0.85 && !this.slide) { this.slide = Math.abs(inp.steer) > 0.25 ? -Math.sign(inp.steer) : (this.goofy ? -1 : 1); this.slideD = 0; this.emit('slideOn', {}); }
      vf = Math.sign(vf) * Math.max(0, Math.abs(vf) - (this.slide ? 8.5 : 6.5) * dt);
    }
    if (this.slide) { this.slideD += s * dt; if (!braking || s < 1.6) { this.emit('slideOff', { dist: this.slideD }); this.slide = 0; } }
    if (this.surf === SURF.NORIDE && n[1] > 0.3) vf += Math.sign(vf || 1) * 2 * dt;

    // manual: thumb resting on the pad
    const near = this.groundT > 0.03 && flat && Math.abs(vf) > 1.2 && !this.slide;
    const wantM = inp.padOn && inp.padT > 0.1 && this.crouch < 0.25 && inp.padY > -0.3 && !this.tow;
    if (wantM && near && !this.manual && (inp.padT < 0.6 || this.groundT < 0.25) && (inp.drive <= 0.3 || Math.abs(vf) > 4.5)) { this.manual = { nose: inp.padY > 0.35, d: 0, t: 0 }; this.emit('manualOn', { name: this.manual.nose ? 'Nose Manual' : 'Manual' }); }
    if (this.manual && !this.manual.nose && this.manual.t < 1 && wantM && inp.padY > 0.45) { this.manual.nose = true; this.emit('manualOn', { name: 'Nose Manual' }); }
    if (this.manual) { this.manual.d += Math.abs(vf) * dt; this.manual.t += dt; if (!wantM || !flat || Math.abs(vf) < (inp.drive > 0.3 ? 3 : 0.8)) this._endManual(); }

    scale(v, f, vf); addS(v, v, l, vl);
    if (this.tow) this._pull(dt, inp);
    const sp = len(v), hx = _d; if (sp > 1e-3) scale(hx, v, 1 / sp); else copy(hx, f);

    // obstacles ahead: curbs are climbed, walls are not
    if (sp > 0.05) {
      const o = 0.13, reach = 0.36 + sp * dt;
      if (this.w.raycast(p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o, hx[0], hx[1], hx[2], reach, hit) && hit.gx * n[0] + hit.gy * n[1] + hit.gz * n[2] < 0.52) {
        if (this._obstacle(hit, hx, sp)) return;
      }
    }
    // shoulders against walls, posts and overhangs
    if (this.w.sphere(p[0] + n[0] * 0.95, p[1] + n[1] * 0.95, p[2] + n[2] * 0.95, 0.3, _sph)) {
      set(_a, _sph.x, _sph.y, _sph.z); reject(_a, _a, n);
      if (len(_a) > 0.35) { norm(_a); const vi = -dot(v, _a); addS(p, p, _a, _sph.depth * 0.8); if (vi > 0) { if (vi > 6.5) return this._bail('wall', vi); addS(v, v, _a, vi * 1.1); this._faceAlong(v); if (vi > 2) this.emit('wall', { speed: vi }); } }
    }

    addS(p, p, v, dt);
    this._stick(dt, hx, sp);
    if (this.mode !== 'ground') return;
    if (this.wallride) { this.wallride += sp * dt; if (n[1] > 0.5) { this.emit('wallrideOff', { dist: this.wallride }); this.wallride = 0; } }

    // remember somewhere sensible to stand up after a slam
    this.safeT += dt;
    if (this.safeT > 0.45 && n[1] > 0.93 && this.groundT > (sp < 16 ? 0.35 : 0.5) && this.surf !== SURF.STAIRS && this.surf !== SURF.NORIDE && !this.w.boxHit(p[0], p[1] + 0.5, p[2], 1.5)) {
      this.keep(p, scale(_a, f, this.dir), n[1] > 0.985 && sp < 16);
    }
  }

  /** Remember a place to stand up again. level: good enough to stand on after a swim, too. */
  keep(p, f, level) { this.safeT = 0; for (const [a, b] of [[this.safe, this.safe2], [this.dry, this.dry2]]) { copy(b.p, a.p); copy(b.f, a.f); copy(a.p, p); copy(a.f, f); if (!level) return; } }

  /** Extra yaw rate that eases the board back to a guide line (loops, snake runs) unless the player, turning at rate w, is steering the other way. */
  _guide(sp, vf, w) {
    const { p, f, n } = this, g = this.w.guideNear(p[0], p[1], p[2], _gd); if (!g) return 0;
    const sg = Math.sign(vf || 1), al = (f[0] * g.ex + f[1] * g.ey + f[2] * g.ez) * sg; if (Math.abs(al) < 0.35) return 0;
    const dir = al > 0 ? 1 : -1, k = 2.2 / Math.max(3, sp);
    set(_a, g.ex * dir + g.dx * k, g.ey * dir + g.dy * k, g.ez * dir + g.dz * k); reject(_a, _a, n); if (len(_a) < 1e-3) return 0; norm(_a); scale(_b, f, sg);
    const h = clamp(signedAngle(_b, _a, n) * 5, -1.8, 1.8) * g.k; return h * w >= 0 ? h : h * (1 - Math.min(1, Math.abs(this.steer) * 1.1));
  }

  /** Keep the wheels on the surface, or decide that we have left it. */
  _stick(dt, hx, sp) {
    const { p, v, up, f, n, w } = this, hit = _hit;
    let ok = w.raycast(p[0] + n[0] * H, p[1] + n[1] * H, p[2] + n[2] * H, -n[0], -n[1], -n[2], H + 0.45, hit);
    if (!ok || hit.t - H > 0.03) {                    // look either side of a hairline seam before giving up
      for (const o of [0.05, -0.05]) { const x = p[0] + n[0] * H + hx[0] * o, y = p[1] + n[1] * H + hx[1] * o, z = p[2] + n[2] * H + hx[2] * o; if (w.raycast(x, y, z, -n[0], -n[1], -n[2], H + 0.035, _hit2) && _hit2.nx * n[0] + _hit2.ny * n[1] + _hit2.nz * n[2] > 0.94) { Object.assign(hit, _hit2); hit.x -= hx[0] * o; hit.y -= hx[1] * o; hit.z -= hx[2] * o; ok = true; break; } }
    }
    if (!ok) return this._launch(false);
    const gap = hit.t - H; set(_a, hit.nx, hit.ny, hit.nz);
    if (gap > 0.03) return this._launch(false);
    if (hit.surf === SURF.NORIDE && hit.ny < 0.5) { addS(v, v, _a, Math.max(0, -dot(v, _a)) + 0.4); return this._launch(false); }     // a fence, not a wall to carve
    const c = clamp(dot(_a, n), -1, 1), ds = Math.max(1e-4, sp * dt);
    if (c < 0.52) return;                             // a wall under the board: the obstacle probe deals with it
    const ang = Math.acos(c), rise = -(dot(_a, hx) - dot(n, hx));   // > 0 when the surface curls up towards us
    const kap = ang < 1e-4 ? 0 : Math.sign(rise) * ang / ds;
    if (rise < 0 && ang > 1e-4) {
      if (ang > 0.26) { if (sp * Math.sin(ang) > 1.1) return this._launch(false); }
      else if (G * hit.ny + 9 - sp * sp * Math.min(-this.kappa, 3) < 0 && this.kappa < 0) { this.kappa = 0; return this._launch(false); }
    } else if (G * hit.ny + 3 + sp * sp * Math.max(this.kappa, kap) < 0) return this._launch(false);        // fell off a ceiling
    this.kappa += (clamp(kap, -4, 4) - this.kappa) * Math.min(1, ds / 0.12 + 0.06);
    set(p, hit.x, hit.y, hit.z); this.surf = hit.surf;
    if (ang > 1e-5) {
      const s0 = len(v); if (ang > 0.2) this._crease(ang, rise, s0);
      cross(_b, n, _a); if (len(_b) > 1e-7) { norm(_b); rotAxis(v, v, _b, ang); }
      const keep = ang > 0.2 && rise > 0 ? Math.max(0.55, Math.cos((ang - 0.2) * 0.8)) : 1; reject(v, v, _a); const s1 = len(v); if (s1 > 1e-6) scale(v, v, s0 * keep / s1);
      if (ang > 0.12) this._snap(() => alignUp(up, f, _a)); else alignUp(up, f, _a);
      copy(n, _a);
    }
  }
  _crease(ang, rise, s) { if (rise > 0 && s > 2) { this.squashV -= Math.min(3, s * ang * 0.5); this.emit('bump', { speed: s * Math.sin(ang) }); } }

  /** Returns true when the step has been fully handled. */
  _obstacle(hit, hx, sp) {
    const { p, v, n } = this, ox = hit.x, oy = hit.y, oz = hit.z, on = set(_c, hit.gx, hit.gy, hit.gz), t = hit.t;
    // step up onto kerbs and low lips
    const q = 0.5; set(_b, ox + hx[0] * 0.07 + n[0] * (q - 0.13), oy + hx[1] * 0.07 + n[1] * (q - 0.13), oz + hx[2] * 0.07 + n[2] * (q - 0.13));
    if (this.w.raycast(_b[0], _b[1], _b[2], -n[0], -n[1], -n[2], q, _hit2) && _hit2.nx * n[0] + _hit2.ny * n[1] + _hit2.nz * n[2] > 0.75) {
      const h = q - _hit2.t;
      if (h > 0.05 && h < 0.24) {
        if (t > 0.2 + sp / 240) return false;
        this._snap(() => { set(p, _hit2.x, _hit2.y, _hit2.z); });
        const k = 1 - h * 0.55; scale(v, v, k); this.surf = _hit2.surf; this.squashV -= h * 9; this.kappa = 0;
        this.emit('curb', { h, speed: sp }); return true;
      }
    }
    const vi = -dot(v, on);
    if (n[1] < 0.5 && on[1] > 0.7) {                                    // came down a wall onto the floor
      if (vi > 8.5) { this._bail('floor', vi); return true; }
      this._snap(() => { copy(n, on); alignUp(this.up, this.f, n); set(p, ox, oy, oz); }); const s0 = len(v); reject(v, v, n); const s1 = len(v); if (s1 > 0.1) scale(v, v, Math.min(s0, s1 + vi * 0.35) / s1); this.kappa = 0; this.squashV -= vi * 0.6; this.emit('land', this._landInfo(vi, true)); return true;
    }
    if (vi <= 0) return false;
    if (vi > 6.2) { this._bail('wall', vi); return true; }
    addS(v, v, on, vi * 1.15); addS(p, p, on, Math.max(0, 0.36 - t) * 0.5); reject(v, v, n); this._faceAlong(v); if (vi > 1.2) this.emit('wall', { speed: vi });
    return false;
  }
  _faceAlong(d) { const { f, n } = this; if (len(d) < 0.4) return; let a = signedAngle(f, norm(_e, d), n); if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI; if (Math.abs(a) > 0.02) this._snap(() => { rotAxis(f, f, n, a); reject(f, f, n); norm(f); }); }
  _endManual() { const m = this.manual; this.manual = null; this.emit('manualOff', { name: m.nose ? 'Nose Manual' : 'Manual', dist: m.d, time: m.t }); }

  // ------------------------------------------------------------------------------------------------ holding on to cars
  /** The back of a moving vehicle within arm's reach, if any. Kept in this.near, so the screen can offer it. */
  _bumper() {
    const { p, v } = this; let best = 2; this.near = null;
    for (const b of this.w.boxes) {
      const dx = p[0] - b.x, dz = p[2] - b.z; if (b.kind === 'train' || b.kind === 'boat' || b.vx * b.vx + b.vz * b.vz < 5 || dx * dx + dz * dz > (b.hz + 3) ** 2 || Math.abs(p[1] + 0.5 - b.y) > b.hy + 0.6) continue;
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), lx = dx * c - dz * s, back = -(dx * s + dz * c) - b.hz; if (back < -0.6 || Math.hypot(v[0] - b.vx, v[2] - b.vz) > 7.5) continue;
      const d = Math.hypot(Math.max(0, back - 0.5), Math.max(0, Math.abs(lx) - b.hx) * 1.6); if (d < best) { best = d; this.near = b; this.nearX = lx; }
    }
    return this.near;
  }
  /** Thumb resting on the pad behind a car: take hold. Thumb off, brakes, or a car that stops: let go. */
  _reach(inp) {
    const t = this.tow; if (t) { const b = t.b; if (!inp.padOn || inp.drive < -0.35) this._letGo(Math.abs(t.x) > b.hx + 0.3 ? 2.5 : 0); else if (b.vx * b.vx + b.vz * b.vz < 1 || !this.w.boxes.includes(b)) this._letGo(0); return; }
    if (inp.padT < 0.05 || inp.padY < -0.3 || inp.drive < -0.35 || this.slide || this.n[1] < 0.9 || this.groundT < 0.05) return; const b = this._bumper(); if (!b) return; if (this.manual) this._endManual();
    this.tow = { b, name: b.kind === 'bus' ? 'Bus Skitch' : 'Skitch', x: clamp(this.nearX, 0.25 - b.hx, b.hx - 0.25), d: 0, t: 0, bx: b.x, bz: b.z, age: 0 }; b.tow = true; this.emit('towOn', { name: this.tow.name, kind: b.kind });
  }
  /** boost: the last tug past the car in m/s, for those who swung out beside it first. */
  _letGo(boost = 0) { const t = this.tow; if (!t) return; this.tow = null; t.b.tow = false; if (boost) addS(this.v, this.v, this.f, boost * this.dir); this.emit('towOff', { name: t.name, kind: t.b.kind, dist: t.d, time: t.t, speed: this.speed }); }
  /** The car leads us to a spot behind its bumper, further left or right with the steering. */
  _pull(dt, inp) {
    const { p, v, f, n } = this, t = this.tow, b = t.b, c = Math.cos(b.yaw), s = Math.sin(b.yaw), lz = -b.hz - 0.62;
    if (b.x !== t.bx || b.z !== t.bz) { t.bx = b.x; t.bz = b.z; t.age = 0; } else t.age = Math.min(0.05, t.age + dt);      // cars move once per picture, the board more often
    t.x = clamp(t.x - inp.steer * 2.2 * dt, -b.hx - 0.5, b.hx + 0.5); const ex = b.x + b.vx * t.age + c * t.x + s * lz - p[0], ez = b.z + b.vz * t.age - s * t.x + c * lz - p[2]; if (ex * ex + ez * ez > 12) return this._letGo(0);
    set(_a, b.vx + ex * 5 - v[0], 0, b.vz + ez * 5 - v[2]); reject(_a, _a, n); const l = len(_a); if (l > 1e-4) addS(v, v, _a, Math.min(l, 26 * dt) / l);
    // the board points along the car, and carves across when there is some way to go sideways
    const side = clamp((ex * c - ez * s) * 3, -5, 5), go = Math.max(4, Math.hypot(b.vx, b.vz)); set(_b, (s * go + c * side) * this.dir, 0, (c * go - s * side) * this.dir); reject(_b, _b, n); norm(_b); rotAxis(f, f, n, clamp(signedAngle(f, _b, n) * 9, -4, 4) * dt); reject(f, f, n); norm(f); t.d += len(v) * dt; t.t += dt;
  }

  // ------------------------------------------------------------------------------------------------ leaving the ground
  _launch(popped, info) {
    const { p, v, n } = this; if (this.tow) this._letGo(0);
    if (this.mode === 'ground' && this.w.raycast(p[0] + n[0] * 0.3, p[1] + n[1] * 0.3, p[2] + n[2] * 0.3, -n[0], -n[1], -n[2], 0.3, _hit2)) set(p, _hit2.x + _hit2.nx * 0.004, _hit2.y + _hit2.ny * 0.004, _hit2.z + _hit2.nz * 0.004);
    if (this.manual) this._endManual();
    if (this.slide) { this.emit('slideOff', { dist: this.slideD }); this.slide = 0; }
    if (this.wallride) { this.emit('wallrideOff', { dist: this.wallride }); this.wallride = 0; }
    this.mode = 'air'; this.airT = 0; this.popped = popped; this.spin = 0; this.spinV = -this.wind * 4.5; this.done = []; this.grabs = []; this.pred = null; this.predT = 0; this.vertAir = null; this.aim = null; this.aimT = 0;
    this.y0 = this.peak = p[1]; copy(this.startP, p); this.pushT = 0; this.pushing = false; this.launchV = len(v); this.ownAir = popped || v[1] > 1.2; this.kappa = 0;
    const lip = this._lip();
    if (lip) this._leaveLip(lip);
    if (this.mode === 'ground') return;
    if (this.lipPop > 0 && !popped) { this.popped = true; this.ownAir = true; if (n[1] < 0.55) v[1] += this.lipPop * 0.55; else addS(v, v, n, this.lipPop * 0.8); this.lipPop = 0; this.emit('pop', { power: 0.8 }); if (this.trickQueue) { this._startTrick(this.trickQueue); this.trickQueue = null; } if (this.vertAir) this._leaveLip(lip); }
    this._predict();
    if (this.trick && !this.trick.fit) this._fitTrick();
    this.emit('launch', { popped, speed: this.launchV, vert: !!this.vertAir, hang: this.pred ? this.pred.t : 5, ...info });
  }

  /** The coping we have just reached, if any. */
  _lip() {
    const { p, v, n } = this; let best = null, bd = 0.75;
    for (const e of this.w.edgesNear(p[0], p[2])) {
      if (e.kind !== 'coping') continue;
      const t = clamp((p[0] - e.ax) * e.ex + (p[1] - e.ay) * e.ey + (p[2] - e.az) * e.ez, 0, e.len);
      const d = Math.hypot(p[0] - e.ax - e.ex * t, p[1] - e.ay - e.ey * t, p[2] - e.az - e.ez * t);
      if (d < bd) { bd = d; best = { e, t }; }
    }
    if (best) { const u = best.t / best.e.len; best.mx = lerp(best.e.mx, best.e.nx, u); best.mz = lerp(best.e.mz, best.e.nz, u); const l = Math.hypot(best.mx, best.mz) || 1; best.mx /= l; best.mz /= l; best.y = best.e.ay + best.e.ey * best.t; }
    return best;
  }

  _leaveLip(lip) {
    const { p, v, n, up, f } = this, { e } = lip, m = set(_m, lip.mx, 0, lip.mz), out = -(v[0] * m[0] + v[2] * m[2]);
    if (n[1] < 0.62 && Math.abs(v[1]) <= 0.6 && dot(n, m) > 0.3 && !this.popped) {
      // Only just made it to the coping: stall and rock back in.
      set(_a, 0, -1, 0); reject(_a, _a, n); norm(_a); const al = (v[0] * e.ex + v[2] * e.ez) * 0.7;
      addS(p, p, _a, 0.06); scale(v, _a, 0.7); v[0] += e.ex * al; v[2] += e.ez * al; reject(v, v, n); this.mode = 'ground'; this.groundT = 0; this.squashV -= 1.5; this.emit('stall', {});
    } else if (n[1] < 0.62 && v[1] > 0.6 && dot(n, m) > 0.3) {
      // Up and out of a transition: hang over the coping and come back down the same face.
      const along = v[0] * e.ex + v[2] * e.ez, k = 0.3; let T = 0, q = null, ly = lip.y;
      for (let i = 0; i < 4; i++) { T = (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * G * (p[1] - ly + 0.2)))) / G; q = this._walkEdge(e, lip.t, along * T, _q); ly = q.y; }     // the lip may rise or fall along the way
      const side = Math.abs(along) > 0.6 ? Math.sign(along * (q.e.ez * q.mx - q.e.ex * q.mz)) : 0, a = q.d / T, m1 = [q.mx, 0, q.mz];      // side: which way a natural turn goes
      this._walkEdge(e, lip.t, 0, q); const k0 = (p[0] - q.x) * q.mx + (p[2] - q.z) * q.mz;
      this.vertAir = { m: m1, side, e, t: lip.t, along: a, T, k0, k }; this._followLip(1 / 120); this.ownAir = true;
    } else if (n[1] > 0.8 && v[1] < 0.6 && out < -0.05 && len(v) < 7.5 && !this.popped) {
      // Rolling off a deck over the coping: tip in and take the transition.
      const x = p[0] + m[0] * 0.5, z = p[2] + m[2] * 0.5, y = lip.y - 0.14;
      if (this.w.raycast(x, y, z, -m[0], 0, -m[2], 0.9, _hit2) && _hit2.ny < 0.75 && _hit2.nx * m[0] + _hit2.nz * m[2] > 0.3) {
        const sp = Math.max(1.8, len(v)), al = (v[0] * e.ex + v[2] * e.ez) * 0.8, d = _hit2;
        this._snap(() => {
          set(p, d.x, d.y, d.z); set(n, d.nx, d.ny, d.nz); set(_a, 0, -1, 0); reject(_a, _a, n); norm(_a);
          const wasDir = this.dir; scale(v, _a, sp); v[0] += e.ex * al; v[1] += e.ey * al; v[2] += e.ez * al; reject(v, v, n);
          alignUp(up, f, n); norm(_b, v); copy(f, _b); if (wasDir < 0) scale(f, f, -1);
        });
        this.surf = d.surf; this.mode = 'ground'; this.groundT = 0; this.kappa = 0; this.dropT = 0.5; this.emit('dropin', { speed: sp });
      }
    }
  }
  /** Steer a vert air so that it stays over the lip, however the coping bends, and comes down just inside it. */
  _followLip(dt) {
    const { p, v } = this, a = this.vertAir, at = this.airT + dt, u = Math.min(1, at / a.T), q = this._walkEdge(a.e, a.t, a.along * Math.min(at, a.T), _q), k = lerp(a.k0, a.k, u);
    if (at >= a.T) return;                             // nearly down: keep the last heading
    const x = (q.x + q.mx * k - p[0]) / dt, z = (q.z + q.mz * k - p[2]) / dt, l = Math.hypot(x, z), cap = Math.abs(a.along) * 1.3 + 3, c = l > cap ? cap / l : 1; v[0] = x * c; v[2] = z * c;
  }
  /** Point `d` metres along an edge polyline from segment e at t. o.d is how far it could really go. */
  _walkEdge(e, t, d, o) {
    const E = this.w.edges; let s = t + d, guard = 0; o.d = d;
    while (guard++ < 400) { if (s < 0) { if (e.prev < 0) { o.d = d - s; s = 0; break; } e = E[e.prev]; s += e.len; } else if (s > e.len) { if (e.next < 0) { o.d = d - (s - e.len); s = e.len; break; } s -= e.len; e = E[e.next]; } else break; }
    const u = s / e.len; o.x = e.ax + e.ex * s; o.y = e.ay + e.ey * s; o.z = e.az + e.ez * s; o.mx = lerp(e.mx, e.nx, u); o.mz = lerp(e.mz, e.nz, u); const l = Math.hypot(o.mx, o.mz) || 1; o.mx /= l; o.mz /= l; o.e = e; o.t = s; return o;
  }

  // ------------------------------------------------------------------------------------------------ air
  _air(dt, inp) {
    const { p, v, up, f, w } = this, hit = _hit;
    if (this.vertAir && this.vertAir.e) this._followLip(dt);
    this.airT += dt;
    if (this.beam) { const b = this.beam; v[0] = (b.x - p[0]) * 2.5; v[2] = (b.z - p[2]) * 2.5; v[1] = clamp((b.y - p[1]) * 2.5, -8, 55); addS(p, p, v, dt); this.alt = height(this); this.pred = null; return; }
    v[1] -= G * this.grav * dt; const sp = len(v); addS(v, v, v, -0.0011 * sp * dt); const held = sky(this, dt, inp);
    if (this.chute && v[1] < -GLIDE) v[1] += (-GLIDE - v[1]) * Math.min(1, (this.high ? 3.5 : 5) * dt); else if (this.high && !this.chute && v[1] < -DIVE) v[1] += (-DIVE - v[1]) * Math.min(1, 3 * dt);
    if (p[1] > this.peak) this.peak = p[1];
    this.predT -= dt; if (this.predT <= 0 || !this.pred) this._predict(); else this.pred.t -= dt;
    const L = this.pred, tl = L ? Math.max(0, L.t) : 9;

    // level the board towards the landing
    copy(_a, L && tl < 6 ? L.n : Y); const c = clamp(dot(up, _a), -1, 1), ang = Math.acos(c);
    if (ang > 1e-3) {
      const rate = this.airT < 0.1 && !this.popped ? 0 : ang / Math.max(0.05, tl * 0.72);
      cross(_b, up, _a); if (len(_b) < 1e-5) copy(_b, f); norm(_b); const r = Math.min(ang, rate * dt, 9 * dt);
      rotAxis(_e, up, _b, r); alignUp(up, f, _e);
    }

    if (!held) {
    // body spin
    const st = clamp(inp.steer, -1, 1), max = this.vertAir || tl + this.airT > 1.4 ? 7.6 : 6.2;
    let want = null;
    if (L && len(L.d) > 0.5) {
      copy(_c, L.d); cross(_b, L.n, up); const s = len(_b); if (s > 1e-5) { scale(_b, _b, 1 / s); rotAxis(_c, _c, _b, Math.atan2(s, clamp(dot(L.n, up), -1, 1))); }
      const phi = signedAngle(f, _c, up); let target;                                  // turn needed to land rolling straight
      if (this.vertAir && !this.free && Math.abs(this.spin) < 0.6 && L.t + this.airT > 0.55) { target = phi; if (Math.abs(phi) > 2.4) target = Math.abs(phi) * (this.vertAir.side || (this.goofy ? 1 : -1)); }
      else { const free = phi - this.spinV * Math.min(tl, 0.32); target = phi - Math.round(free / Math.PI) * Math.PI; }
      want = target / Math.max(0.04, tl * 0.9); this.miss = target;
    } else this.miss = 0;
    if (Math.abs(st) > 0.25) { this.free = true; this.spinV = approach(this.spinV, -st * max, 34 * dt); }
    if (want !== null && this.assist > 0 && (Math.abs(st) <= 0.25 || (Math.abs(st) < 0.7 ? tl < 0.28 : tl < 0.2 && Math.abs(this.miss) < 1.2))) { const lim = tl < 0.25 ? 11 : 7; this.spinV += (clamp(want, -lim, lim) - this.spinV) * damp(tl < 0.25 ? 40 : 12, dt); }
    else if (Math.abs(st) <= 0.25) this.spinV *= Math.exp(-2 * dt);
    rotAxis(f, f, up, this.spinV * dt); reject(f, f, up); norm(f); this.spin += this.spinV * dt;

    }

    if (this.airT > 0.05 && !(this.high && !this.chute) && this._tryGrind(dt, inp, tl)) return;
    if (this.mode !== 'air') return;

    // move, sweeping the wheels through the world
    const s = len(v); if (s < 1e-6) return; const d = scale(_d, v, 1 / s), reach = s * dt;
    if (w.raycast(p[0] - d[0] * 0.08, p[1] - d[1] * 0.08, p[2] - d[2] * 0.08, d[0], d[1], d[2], reach + 0.08, hit)) { set(p, hit.x, hit.y, hit.z); return this._touch(hit, inp); }
    addS(p, p, v, dt);
    // body against walls and ledges while flying
    if (this.airT > 0.08 && w.sphere(p[0] + up[0] * 0.9, p[1] + up[1] * 0.9, p[2] + up[2] * 0.9, 0.28, _sph)) {
      set(_a, _sph.x, _sph.y, _sph.z); const vi = -dot(v, _a);
      if (vi > 0 && !(L && tl < 0.15 && dot(_a, L.n) > 0.5)) { if (vi > (_sph.surf === SURF.SOFT ? 16 : 7.5)) return this._bail('wall', vi); addS(p, p, _a, _sph.depth); addS(v, v, _a, vi * 1.05); this.pred = null; if (vi > 2.5) this.emit('wall', { speed: vi }); }
    }
  }

  /** Fly the current arc forward and find where it ends. */
  _predict() {
    const { p, v, w } = this, h = _hit3; this.predT = 0.075; let x = p[0], y = p[1], z = p[2], vx = v[0], vy = v[1], vz = v[2], t = 0; const dt = 1 / 24;
    for (let i = 0; i < 190; i++) {
      const nx = x + vx * dt, ny = y + vy * dt - 0.5 * G * this.grav * dt * dt, nz = z + vz * dt, dx = nx - x, dy = ny - y, dz = nz - z, l = Math.hypot(dx, dy, dz);
      if (l > 1e-6 && w.raycast(x, y, z, dx / l, dy / l, dz / l, l, h) && !(t + dt * h.t / l < 0.03)) {
        const k = h.t / l, o = this.pred || (this.pred = { n: v3(), d: v3(), p: v3() }); o.t = t + dt * k; set(o.n, h.nx, h.ny, h.nz); set(o.p, h.x, h.y, h.z); o.surf = h.surf;
        set(o.d, vx, vy - G * this.grav * dt * k, vz); o.vi = -dot(o.d, o.n); reject(o.d, o.d, o.n); return o;
      }
      x = nx; y = ny; z = nz; vy -= G * this.grav * dt; t += dt; if (y < -80) break;
    }
    this.pred = null; return null;
  }

  /** The wheels met something. */
  _touch(hit, inp) {
    const { p, v, up, f, n, w } = this;
    // came up just short of a kerb: the wheels climb on, as they do when rolling
    let climbed = false; if (!this.vertAir && Math.abs(hit.ny) < 0.35 && !w.raycast(p[0] + hit.nx * 0.05, p[1] + 0.25, p[2] + hit.nz * 0.05, -hit.nx, 0, -hit.nz, 0.13, _hit2) && w.raycast(p[0] - hit.nx * 0.06, p[1] + 0.25, p[2] - hit.nz * 0.06, 0, -1, 0, 0.25, _hit2) && _hit2.ny > 0.7) { climbed = true; Object.assign(hit, _hit2); set(p, hit.x, hit.y, hit.z); }
    const m = set(_c, hit.nx, hit.ny, hit.nz), vi = -dot(v, m), s = len(v);
    if (this.bouncy && m[1] > 0.7 && vi > 2) {                                         // rubber city: nothing lands, everything goes back up
      addS(p, p, m, 0.02); v[1] = clamp(vi * 0.82, 9.5, 36); this.sprung = v[1]; this.pred = null; this.vertAir = null; this.trick = null; this.chute = this.high = false; this.popped = true; this.spin = this.spinV = 0; this.airT = 0.06; this.y0 = this.peak = p[1]; this.emit('boing', { p: v3(...p), speed: vi }); return;
    }
    if (hit.surf === SURF.NORIDE && m[1] < 0.5) { if (vi > 8) return this._bail('wall', vi); addS(v, v, m, vi * 1.2 + 0.2); addS(p, p, m, 0.02); this.pred = null; this.vertAir = null; if (vi > 1.5) this.emit('wall', { speed: vi }); return; }
    if (m[1] < 0.35 && !(this.vertAir && dot(m, up) > 0.3)) {                         // a wall, not a landing
      const tang = Math.sqrt(Math.max(0, s * s - vi * vi));
      if (vi > 3 && (vi > tang * 0.95 || m[1] < -0.2)) { if (vi > 8) return this._bail('wall', vi); addS(v, v, m, vi * 1.2); addS(p, p, m, 0.02); this.pred = null; this.emit('wall', { speed: vi }); return; }
      if (m[1] < 0.2 && m[1] > -0.2 && tang > 2.5) { this.wallride = 0.01; this.emit('wallrideOn', {}); }
    }
    // Is the board pointing somewhere sensible?
    reject(_a, v, m); const vt = len(_a); let yaw = 0;
    if (vt > 0.8) { norm(_a); copy(_b, f); reject(_b, _b, m); if (len(_b) > 0.05) { norm(_b); yaw = signedAngle(_b, _a, m); if (Math.abs(yaw) > Math.PI / 2) yaw -= Math.sign(yaw) * Math.PI; } }
    const tr = this.trick, done = tr ? tr.t / tr.dur : 1, silent = !this.popped && this.airT < 0.13 && vi < 4; let open = done < 0.8;
    // what a bounce pad threw up may come down as fast as it went: the landing after one is forgiven
    const limit = Math.max(hit.surf === SURF.SOFT ? 25 : 13.6, this.sprung ? this.sprung + 4 : 0); this.sprung = 0;
    if (vi > limit) return this._bail(vi > 30 ? 'splat' : 'drop', vi);
    if (dot(up, m) < 0.25 && !silent && !climbed) return this._bail('sideways', vi);
    // The ground came up before the board was round. With help on, a near miss (or a hop too short for any trick) is snatched down: no points, a wobble.
    const snatched = open && this.airT > 0.12 && this.assist > 0 && (done > 0.5 || this.airT < 0.3); if (snatched) { this.trick = null; open = false; }
    if (open && this.airT > 0.12) return this._bail('trick', vi);
    if (Math.abs(yaw) > (this.assist ? 1.05 : 0.7) && vt > 3 && this.popped) return this._bail('sideways', vi);
    if (this.trick) this._finishTrick();
    const info = this._landInfo(vi, false); info.sketchy = snatched || Math.abs(yaw) > 0.45 || vi > 9;
    copy(n, m);
    const turn = Math.abs(yaw) > 0.01, go = () => { alignUp(up, f, n); if (turn && vt > 0.8) { rotAxis(f, f, n, yaw); reject(f, f, n); norm(f); } };
    if (dot(up, n) < 0.995 || turn) this._snap(go); else go();
    reject(v, v, n); if (info.sketchy) { scale(v, v, 0.86); this.sketch = 1; } else if (vi > 6) scale(v, v, 0.95);
    if (vt > 0.3) this.dir = dot(v, f) >= 0 ? 1 : -1;
    this.mode = 'ground'; this.groundT = 0; this.surf = hit.surf; this.kappa = 0; this.grab = null; this.vertAir = null; this.free = false; this.spinV = 0; this.wind = 0; this.lipPop = 0; this.trickQueue = null;
    this.squashV -= Math.min(9, vi * 0.75);
    if (!silent) this.emit('land', info); else this.emit('settle', { speed: vi, surf: hit.surf });
    this._gapCheck(); this.popped = false;
  }
  _landInfo(vi, floor) {
    const fs = (this.goofy ? 1 : -1) * (this.spin > 0 ? 1 : -1) * (this.airDir ?? this.dir) < 0;
    return { speed: vi, surf: this.surf, popped: this.popped, tricks: floor ? [] : this.done, grabs: floor ? [] : this.grabs, spin: floor ? 0 : this.spin * 180 / Math.PI, spinSide: fs ? 'FS' : 'BS', height: this.chute ? 0 : Math.max(0, this.peak - Math.min(this.y0, this.p[1])) - (this.p[1] < this.y0 ? (this.y0 - this.p[1]) * 0.6 : 0), drop: this.y0 - this.p[1], dropped: !this.ownAir, airTime: this.airT, vert: !!this.vertAir, sw: this.airSw, dist: Math.hypot(this.p[0] - this.startP[0], this.p[2] - this.startP[2]) };
  }
  _gapCheck() { if (this.airT < 0.35) return; const a = this.startP, b = this.p; for (const g of this.gaps) if (inBox(a, g.a) && inBox(b, g.b)) this.emit('gap', { name: g.name, pts: g.pts }); }

  // ------------------------------------------------------------------------------------------------ flicks and flips
  _flick(k, inp) {
    const t = pickTrick(k.load, k.dir), power = clamp01(this.loadT / 0.3) * 0.75 + clamp01(k.power ?? 0.6) * 0.25;
    this.nollie = t.nollie; this.airSw = this.dir < 0; this.airDir = this.dir;
    if (this.mode === 'ground') {
      const { v, n, p } = this, vp = 3.5 + 1.9 * power;
      if (n[1] < 0.55 && v[1] > 0.8) {                                                 // on the way up a wall: save it for the lip
        const lip = this._lipAhead(); if (lip) { this.lipPop = vp; this.trickQueue = t.id; this.loadT = 0; return; }
      }
      set(_a, n[0], n[1] + (n[1] > 0.6 ? 0.35 : 0), n[2]); norm(_a); const vn = dot(v, n); if (vn < 0) addS(v, v, n, -vn);
      addS(v, v, _a, vp * (n[1] < 0.55 ? 0.7 : 1)); addS(this.p, p, n, 0.01);
      this.trick = null; this._launchTrick(t.id, power);
    } else if (this.mode === 'grind') this._grindOut(t.id, 3.4 + 1.3 * power, inp);
    else if (this.mode === 'air') {
      if (!this.popped && this.airT < 0.16) {                                          // a hair late off the lip still counts
        this.popped = true; this.ownAir = true; this.v[1] += (3.5 + 1.9 * power) * (this.vertAir ? 0.5 : 0.85); this.emit('pop', { power }); this.pred = null; this._predict(); this._startTrick(t.id);
      } else if (this.trick && this.trick.t / this.trick.dur > 0.55) this.trickQueue = t.id;
      else if (!this.trick) { const id = t.id === 'ollie' ? null : t.id; if (id && this.pred && this.pred.t > 0.24) this._startTrick(id, true); }
    }
    this.loadT = 0;
  }
  _launchTrick(id, power) { this.trick = null; this._launch(true); if (this.mode !== 'air') return; this.emit('pop', { power, nollie: this.nollie }); this._startTrick(id); }
  _lipAhead() { const { p, v } = this, t = 0.16; set(_e, p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t); for (const e of this.w.edgesNear(_e[0], _e[2])) { if (e.kind !== 'coping') continue; const y = e.ay + e.ey * clamp((_e[0] - e.ax) * e.ex + (_e[2] - e.az) * e.ez, 0, e.len); if (y - p[1] < Math.max(2, v[1] * 0.3) && y - p[1] > -0.2) return e; } return null; }
  _startTrick(id, late = false) {
    const def = TRICKS[id]; if (this.grab) this._endGrab();
    const st = this.goofy ? 1 : -1, side = st * (this.airDir ?? this.dir);             // stance mirrors both; rolling tail first turns the shove round, but not the flip
    this.trick = { id, def, t: 0, dur: def.dur, flip: def.flip * st, shove: def.shove * side, late, nollie: this.nollie, fit: false };
    this._fitTrick(); this.emit('trick', { id, name: def.name, late });
  }
  _fitTrick() { const k = this.trick, tl = this.pred ? this.pred.t : 9; if (!k) return; k.fit = true; if (tl < k.dur * 1.12) k.dur = Math.max(this.assist ? 0.2 : 0.32, tl * 0.84); }
  _finishTrick() { const k = this.trick; if (!k) return; this.trick = null; this.done.push({ id: k.id, name: (k.nollie ? 'Nollie ' : '') + (k.late ? 'Late ' : '') + k.def.name, pts: k.def.pts * (k.late ? 1.2 : 1) * (k.nollie ? 1.15 : 1) }); this.emit('catch', { id: k.id }); if (Math.abs(k.shove) % 2 === 1) { /* board has turned end for end: symmetric, nothing to do */ } if (this.trickQueue && this.mode === 'air' && this.pred && this.pred.t > 0.26) { const q = this.trickQueue; this.trickQueue = null; if (q !== 'ollie') this._startTrick(q, true); } }
  _trickTick(dt, inp) {
    if (this.lipPop > 0) { this.lipT = (this.lipT || 0) + dt; if (this.lipT > 0.5) { this.lipPop = 0; this.trickQueue = null; } } else this.lipT = 0;
    if (this.trick) { this.trick.t += dt; if (this.trick.t >= this.trick.dur) this._finishTrick(); }
    if (this.mode !== 'air') { if (this.grab) this._endGrab(); return; }
    const tl = this.pred ? this.pred.t : 9;
    if (inp.padOn && !this.trick && this.airT > 0.12 && inp.padT > 0.07 && tl > (this.grab ? 0.16 : 0.32)) {
      const d = dir8(inp.padX, inp.padY);
      if (!this.grab) { this.grab = { id: d, def: GRABS[d], time: 0, k: 0 }; this.emit('grab', { id: d, name: GRABS[d].name }); }
      else if (d !== this.grab.id && d !== 'C' && this.grab.time < 0.25) { this.grab.id = d; this.grab.def = GRABS[d]; }
      this.grab.time += dt; this.grab.k = Math.min(1, this.grab.k + dt * 6);
    } else if (this.grab) this._endGrab();
  }
  _endGrab() { const g = this.grab; this.grab = null; if (g.time > 0.16) this.grabs.push({ name: g.def.name, pts: g.def.pts, time: g.time }); this.emit('grabOff', { name: g.def.name, time: g.time }); }

  // ------------------------------------------------------------------------------------------------ grinds
  _tryGrind(dt, inp, tl) {
    const { p, v } = this, vh = Math.hypot(v[0], v[2]); if (vh < 1.4 || this.noGrind > 0) return false;
    if (this.vertAir && !(inp.padOn && tl < 0.3)) return false;
    let best = null, bd = 9;
    for (const e of this.w.edgesNear(p[0], p[2])) {
      if (e.kind === 'curb' && !this.popped) continue;
      const eh = Math.hypot(e.ex, e.ez), al = Math.abs(v[0] * e.ex + v[2] * e.ez) / (vh * (eh || 1)); if (al < 0.5) continue;
      const t = clamp((p[0] - e.ax) * e.ex + (p[1] - e.ay) * e.ey + (p[2] - e.az) * e.ez, 0, e.len), dx = e.ax + e.ex * t - p[0], dz = e.az + e.ez * t - p[2], dy = p[1] - e.ay - e.ey * t, d = Math.hypot(dx, dz);
      if (d < 0.42 && dy < 0.2 && dy > -0.32 && v[1] - Math.sign(v[0] * e.ex + v[2] * e.ez) * e.ey / (eh || 1) * vh < 0.9 && (e.line !== this.lastLine || this.airT > 0.3)) { const c = d + Math.abs(dy) * 0.5; if (c < bd) { bd = c; best = { e, t, dx, dz }; } }
    }
    if (best) { this._lockGrind(best, inp); return true; }
    // a nudge towards an edge we are clearly aiming for
    if (this.popped && this.assist && v[1] < 3.2) {
      this.aimT = (this.aimT || 0) - dt; if (this.aimT <= 0) { this.aimT = 0.05; this.aim = this._findAim(vh); }
      const a = this.aim; if (a) { const k = Math.min(10, a.miss / Math.max(0.06, a.t) / Math.max(0.06, a.t)); v[0] += a.nx * k * dt; v[2] += a.nz * k * dt; a.t -= dt; if (a.t < 0) this.aim = null; }
    }
    return false;
  }
  _findAim(vh) {
    const { p, v } = this; let best = null, bs = 1.05;
    for (let t = 0.06; t < 0.75; t += 0.06) {
      const x = p[0] + v[0] * t, y = p[1] + v[1] * t - 0.5 * G * this.grav * t * t, z = p[2] + v[2] * t;
      for (const e of this.w.edgesNear(x, z)) {
        if (e.kind === 'curb' || e.line === this.lastLine && this.airT < 0.5) continue;
        const al = Math.abs(v[0] * e.ex + v[2] * e.ez) / vh; if (al < 0.78) continue;
        const s = clamp((x - e.ax) * e.ex + (z - e.az) * e.ez, 0, e.len), dx = e.ax + e.ex * s - x, dz = e.az + e.ez * s - z, d = Math.hypot(dx, dz), dy = y - e.ay - e.ey * s;
        if (Math.abs(dy) < 0.22 && v[1] - G * this.grav * t < 0.6 && d < bs) { bs = d; best = { nx: dx / (d || 1), nz: dz / (d || 1), miss: Math.max(0, d - 0.05), t }; }
      }
    }
    return best;
  }
  _lockGrind({ e, t, dx, dz }, inp) {
    const { p, v, up, f } = this, along = v[0] * e.ex + v[1] * e.ey + v[2] * e.ez, sg = along >= 0 ? 1 : -1, vh = Math.hypot(v[0], v[2]);
    const land = this._landInfo(Math.max(0, -v[1]), false); if (this.trick) { if (this.trick.t / this.trick.dur < 0.6 && this.airT > 0.2) return this._bail('trick', 3); this._finishTrick(); } land.tricks = this.done; if (this.grab) this._endGrab(); land.grabs = this.grabs;
    if (land.tricks.length || land.grabs.length || Math.abs(land.spin) > 150) this.emit('land', { ...land, onGrind: true, speed: 0 }); this._gapCheck();
    const tx = e.ex * sg, tz = e.ez * sg, hl = Math.hypot(tx, tz) || 1, left = (dx * tz - dz * tx) / hl;      // + when the edge was on the rider's left
    let a = signedAngle(f, norm(_a, set(_a, tx, 0, tz)), Y), back = Math.abs(a) > Math.PI / 2 ? -1 : 1; const off = Math.abs(Math.abs(a) > Math.PI / 2 ? Math.PI - Math.abs(a) : a);
    let id = inp.padOn ? dir8(inp.padX, inp.padY) : 'C'; if (id === 'C' && off > 0.75) id = 'L';
    const def = GRINDS[id], chest = (this.goofy ? 1 : -1) * back, side = Math.abs(left) < 0.02 ? 'FS' : (Math.sign(left) === chest ? 'FS' : 'BS');
    this._snap(() => {
      set(p, e.ax + e.ex * t, e.ay + e.ey * t, e.az + e.ez * t);
      set(_b, tx, e.ey * sg, tz); addS(up, Y, _b, -e.ey * sg); norm(up);
      const y = def.yaw * Math.PI / 180 * (left >= 0 ? -1 : 1) * (id === 'L' ? 1 : id === 'R' ? -1 : 1); rotAxis(f, _b, up, y + (back < 0 ? Math.PI : 0)); reject(f, f, up); norm(f);
    });
    this.sprung = 0; this.mode = 'grind'; this.gr = { e, t, sg, id, def, side, s: Math.max(Math.abs(along), vh * 0.92, 2.2), d: 0, time: 0, kind: e.kind, left: left >= 0 ? 1 : -1, back };
    this.lastLine = e.line; this.vertAir = null; this.done = []; this.grabs = []; this.steerT = 0; this.surf = e.surf; this.squashV -= 2.5; this.popped = false; this.free = false; this.trickQueue = null;
    this.emit('grindOn', { name: def.name, side, kind: e.kind, surf: e.surf, speed: this.gr.s });
  }
  _grind(dt, inp) {
    const g = this.gr, { p, v, up, f } = this; let e = g.e; g.time += dt;
    g.s += -G * e.ey * g.sg * dt; g.s -= (g.kind === 'rail' ? 0.55 : g.kind === 'coping' ? 0.8 : 1.0) * dt; g.d += g.s * dt; g.t += g.s * g.sg * dt;
    if (e.drag) g.s -= e.drag * g.s * g.s * dt;                                   // the long sky rails have some wind to them
    while (g.t < 0 || g.t > e.len) {
      const nx = g.t < 0 ? e.prev : e.next; if (!this.w.edges[nx]) return this._endGrind('end');
      const e2 = this.w.edges[nx], over = g.t < 0 ? -g.t : g.t - e.len, dotE = e.ex * e2.ex + e.ey * e2.ey + e.ez * e2.ez;
      if (dotE < 0.7) return this._endGrind('end');
      g.t = g.sg > 0 ? over : e2.len - over; if (dotE < 0.995) this._snap(() => { set(_a, e.ex, e.ey, e.ez); set(_b, e2.ex, e2.ey, e2.ez); cross(_c, _a, _b); const s = len(_c); if (s > 1e-6) { scale(_c, _c, 1 / s); const a = Math.atan2(s, dotE); rotAxis(f, f, _c, a); } addS(up, Y, _b, -e2.ey); norm(up); reject(f, f, up); norm(f); });
      g.e = e = e2; if (++g.guard > 50) break;
    }
    g.guard = 0;
    set(p, e.ax + e.ex * g.t, e.ay + e.ey * g.t, e.az + e.ez * g.t); set(v, e.ex * g.s * g.sg, e.ey * g.s * g.sg, e.ez * g.s * g.sg);
    const dx = e.ex * g.sg, dy = e.ey * g.sg, dz = e.ez * g.sg;
    if (this.w.raycast(p[0], p[1] + 0.35, p[2], dx, dy, dz, 0.3 + g.s * dt, _hit) && -(_hit.gx * dx + _hit.gy * dy + _hit.gz * dz) > 0.6) { if (g.s > 6) return this._bail('wall', g.s); return this._endGrind('blocked'); }
    const st = inp.steer; this.steerT = Math.abs(st) > 0.7 ? this.steerT + dt : 0;
    if (g.s < 0.8) return this._endGrind('stall'); if (this.steerT > 0.22 && g.time > 0.2) return this._endGrind('steer', st);
  }
  _grindInfo() { const g = this.gr; return { name: g.def.name, side: g.side, dist: g.d, time: g.time, pts: g.def.pts, kind: g.kind }; }
  _offGrind(vy, side) {
    const g = this.gr, { p, v, up, f } = this, e = g.e, tx = e.ex * g.sg, tz = e.ez * g.sg, h = Math.hypot(tx, tz) || 1;
    this.emit('grindOff', this._grindInfo()); set(v, e.ex * g.s * g.sg, e.ey * g.s * g.sg, e.ez * g.s * g.sg); v[1] += vy; v[0] += tz / h * side; v[2] -= tx / h * side; p[1] += 0.03;
    // square the board up with travel if it was sliding sideways
    if (g.def.yaw) this._snap(() => { set(_a, tx, 0, tz); norm(_a); let a = signedAngle(f, _a, up); if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI; rotAxis(f, f, up, a); reject(f, f, up); norm(f); });
    this.dir = dot(v, f) >= 0 ? 1 : -1; this.gr = null; this.noGrind = 0.22; set(this.n, 0, 1, 0);
  }
  _endGrind(why, st = 0) {
    const g = this.gr; let side = 0;
    if (why === 'steer') side = -Math.sign(st) * 1.7; else if (why !== 'end') side = g.left * 1.0;
    if (g.kind === 'coping' && why !== 'steer') { const u = g.t / g.e.len, mx = lerp(g.e.mx, g.e.nx, u), mz = lerp(g.e.mz, g.e.nz, u), tx = g.e.ex * g.sg, tz = g.e.ez * g.sg; side = Math.sign(mx * tz - mz * tx) * 0.9; }
    this._offGrind(why === 'end' ? 0.7 : 1, side); this._launch(false, { fromGrind: true });
  }
  _grindOut(id, vp, inp) { this._offGrind(vp, -clamp(inp.steer, -1, 1) * 1.8); this._launchTrick(id, 0.7); }

  // ------------------------------------------------------------------------------------------------ slams, water, lifts
  /** Something picked us up and threw us: off whatever we were on and into the air, with a parachute to remember. */
  fling(vx, vy, vz) {
    if (this.mode === 'bail') return false;
    if (this.foot?.horse) leave(this); this.foot = null; this._quit(); this.mode = 'air'; this.p[1] += 0.4; this.spin = 0; this.done = []; this.grabs = []; this.predT = 0; this.aim = null; this.y0 = this.peak = this.p[1]; copy(this.startP, this.p);
    set(this.v, vx, vy, vz); set(this.up, 0, 1, 0); set(this.n, 0, 1, 0); reject(this.f, this.f, this.up); if (len(this.f) < 0.1) set(this.f, 0, 0, 1); norm(this.f);
    this.high = true; this.chute = false; this.shouted = false; this.altT = 0; this.alt = height(this); this.emit('fling', { p: v3(...this.p) }); return true;
  }
  /** Drop everything that needs a board under the feet. */
  _quit() {
    if (this.tow) this._letGo(0); this.trick = this.grab = this.manual = this.gr = this.near = this.trickQueue = this.vertAir = this.pred = null;
    this.wallride = this.slide = this.crouch = this.brake = this.steer = this.loadT = this.wind = this.pushT = this.sketch = this.airT = this.groundT = this.spinV = 0; this.pushing = this.popped = false; this.sprung = 0;
  }
  _bail(why, impact) {
    this.sprung = 0;
    if (this.tow) this._letGo(0); if (this.foot?.horse) leave(this);
    if (this.manual) this.manual = null; if (this.wallride) this.wallride = 0; this.slide = 0; this.gr = null;
    this.mode = 'bail'; this.foot = null; this.bailT = 0; this.trick = null; this.grab = null; this.crouch = 0; this.pushing = false; this.bailV = v3(...this.v);
    this.emit('bail', { why, impact, speed: this.speed, p: v3(...this.p), v: v3(...this.v) });
  }
  /**
   * Stand back up. where: 'here' uses the last calm ground, or pass {p, yaw}. Out of the water, or back from beyond the edge of the map, one stands a
   * little further back and turned round, or a thumb still pushing rolls straight in again. Nose to a wall nobody gets going either: turn to the first side with room.
   */
  respawn(where = 'here') {
    if (where === 'here') {
      const turn = this.wet ? Math.PI : 0, blocked = (s, a) => {      // a wall within three metres, looking along the ground
        const { w } = this, n = w.raycast(s.p[0], s.p[1] + 0.5, s.p[2], 0, -1, 0, 1.5, _hit2) && _hit2.ny > 0.5 ? [_hit2.nx, _hit2.ny, _hit2.nz] : [0, 1, 0], x = Math.sin(a), z = Math.cos(a), y = -(n[0] * x + n[2] * z) / n[1], l = Math.hypot(x, y, z);
        return w.raycast(s.p[0] + n[0] * 0.6, s.p[1] + n[1] * 0.6, s.p[2] + n[2] * 0.6, x / l, y / l, z / l, 3, _hit2);
      };
      let s = turn ? this.dry2 : this.safe, yaw = Math.atan2(s.f[0], s.f[2]) + turn;
      if (blocked(s, yaw)) { if (!turn) s = this.safe2; yaw = Math.atan2(s.f[0], s.f[2]) + turn; for (const t of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) if (!blocked(s, yaw + t)) { yaw += t; break; } }
      this.reset(v3(...s.p), yaw, 0);
    } else this.reset(where.p, where.yaw, where.speed || 0);
    this.guard = 5; this.emit('respawn', { p: v3(...this.p) });
  }
  _world(dt) {
    const { p, v, w } = this; if (this.mode === 'bail') return;
    const on = this.foot?.horse; if (on?.kind) { const own = RIDEKIT[on.kind]?.bump; if (own) own(this); else { if (w.boxes.length) { if (on.kind === 'car') bump(this, ENDS, 0.95, 0.75); else bump(this, MIDDLE, 1.5, 1.4); } if (this.foot && this.steeds.length) round(this); } this.near = null; return; }
    const wy = w.waterAt(p[0], p[2]); if (this.swims) { if (p[1] < wy + 0.05 && enter(this, wy) || this.foot?.swim) return; } else if (p[1] < wy + 0.05) { this.emit('splash', { speed: this.speed, p: v3(...p), v: v3(...v) }); this.mode = 'bail'; this.foot = null; this.bailT = 0; this.wet = 1; this.trick = null; this.grab = null; this.gr = null; this.manual = null; return; }
    if (p[1] < -70 && !this.foot?.swim || p[0] < this.bounds[0] || p[2] < this.bounds[1] || p[0] > this.bounds[2] || p[2] > this.bounds[3]) { this.emit('lost', {}); this.wet = 1; this.respawn(); return; }
    if (this.steeds.length) round(this);
    const b = w.boxes.length ? w.boxHit(p[0], p[1] + 0.45, p[2], 0.3) : null;
    if (b) {
      const top = b.y + b.hy, rvx = v[0] - b.vx, rvz = v[2] - b.vz, rel = Math.hypot(rvx, rvz);
      const feet = this.foot, soft = this.guard > 0 && (b.kind === 'whale' || b.kind === 'duck'); if (p[1] > top - 0.45 && (this.mode === 'air' || feet && feet.air > 0)) { p[1] = top + 0.02; v[1] = Math.max(3.4, -v[1] * 0.35); this.pred = null; this.emit('bonk', { kind: b.kind }); }
      else if (!soft && (feet ? Math.hypot(b.vx, b.vz) : rel) > 3.8 || (b.kind === 'train' && b.vx * b.vx + b.vz * b.vz > 4)) { v[0] = v[0] * 0.3 + b.vx * 0.9; v[2] = v[2] * 0.3 + b.vz * 0.9; v[1] += 2 + Math.min(5, rel * 0.25); this._bail(b.kind === 'whale' || b.kind === 'duck' ? b.kind : 'traffic', rel); }
      else { const dx = p[0] - b.x, dz = p[2] - b.z, l = Math.hypot(dx, dz) || 1; v[0] = b.vx + dx / l * 2; v[2] = b.vz + dz / l * 2; p[0] += dx / l * 0.12; p[2] += dz / l * 0.12; }
    }
    if (this.tow || this.mode !== 'ground' || !w.boxes.length) this.near = null; else this._bumper();
    if (this.mode === 'ground' || this.foot && !this.foot.air && !this.foot.climb && !this.foot.horse) {
      let on = null; for (const l of this.lifts) if (Math.abs(p[1] - l.p[1]) < 1.2 && Math.hypot(p[0] - l.p[0], p[2] - l.p[2]) < l.r) on = l;
      this.liftT = on ? this.liftT + dt : 0; this.lift = on;
      if (on && this.liftT > 0.3) { const yaw = on.yaw * Math.PI / 180, to = v3(...on.to), walks = !!this.foot; this.reset(to, yaw, 0); if (walks) { hopOff(this); this.events.pop(); } this.emit('lift', { label: on.label }); }
    }
  }

  // ------------------------------------------------------------------------------------------------ what the renderer sees
  /** Fill and return a plain snapshot for drawing. Rotations are quaternions [x,y,z,w] with local +Z = nose, +Y = up, +X = rider's left. */
  snapshot(o = this.view) {
    quatFromFrame(this.q, this.up, this.f); o.q = qmul(o.q || [0, 0, 0, 1], this.qoff, this.q);
    o.p = o.p || v3(); add(o.p, this.p, this.off); o.v = copy(o.v || v3(), this.v); o.up = copy(o.up || v3(), this.up); o.f = copy(o.f || v3(), this.f); o.n = copy(o.n || v3(), this.n);
    o.mode = this.mode; o.speed = this.speed; o.dir = this.dir; o.goofy = this.goofy; o.steer = this.steer; o.surf = this.surf; o.time = this.time;
    o.crouch = this.crouch; o.squash = this.squash; o.push = this.pushing ? 1 - this.pushT / 0.62 : -1; o.brake = this.brake; o.slide = this.slide; o.sketch = this.sketch;
    o.airT = this.airT; o.groundT = this.groundT; o.popped = this.popped; o.vert = !!this.vertAir; o.landIn = this.mode === 'air' && this.pred ? this.pred.t : -1; o.height = this.mode === 'air' ? this.p[1] - Math.min(this.y0, this.pred ? this.pred.p[1] : this.y0) : 0; o.spinV = this.spinV; o.wind = this.wind;
    const k = this.trick; o.trick = k ? k.id : null; o.trickT = k ? clamp01(k.t / k.dur) : 0; o.flip = k ? k.flip * TAU * ease(o.trickT) : 0; o.shove = k ? k.shove * Math.PI * ease(o.trickT) : 0; o.nollie = this.nollie;
    o.grab = this.grab ? this.grab.id : null; o.grabK = this.grab ? smooth(this.grab.k) : 0;
    o.manual = this.manual ? (this.manual.nose ? -1 : 1) : 0; o.manualT = this.manual ? this.manual.t : 0;
    const g = this.gr; o.grind = g ? g.id : null; o.grindKind = g ? g.kind : null; o.grindSide = g ? g.left : 0; o.grindBack = g ? g.back : 1; o.grindT = g ? g.time : 0;
    o.high = this.mode === 'air' && !!this.high; o.tow = this.tow ? 1 : 0; o.towD = this.tow ? this.tow.d : 0; o.towX = this.tow ? clamp(this.tow.x / this.tow.b.hx, -1.5, 1.5) : 0; o.bailT = this.bailT; o.wet = this.wet; o.wallride = this.wallride > 0; o.liftT = this.liftT;
    const w = this.foot; o.walk = w ? w.phase : 0; o.footAir = w ? w.air : 0; o.skid = w && w.skid > 0.05 ? 1 : 0; o.climb = w && w.climb ? w.climb.t / w.climb.dur : 0; o.climbH = w && w.climb ? w.climb.h : 0;
    o.boots = this.boots || 0; o.stab = this.stabT > 0 ? this.stabT : 0; o.shot = !!this.shot; o.swim = w && w.swim ? 1 : 0; o.dive = w && w.swim && w.dive ? 1 : 0; o.plunge = w && w.swim && w.plunge ? 1 : 0; o.burst = w && w.swim ? w.burst : 0; o.mount = w && w.horse ? w.horse.id : null; o.pace = w && w.horse ? (w.horse.kind === 'heli' ? w.spool : w.sp) : 0; o.kind = w && w.horse ? w.horse.kind || 'horse' : null; o.wheel = w && w.horse ? w.wheel : 0; o.alt = w && w.horse ? w.alt : 0; o.hull = w && w.horse ? w.horse.hull || null : null; o.surfing = w && w.horse && w.riding ? 1 : 0; o.ashore = w && w.horse?.kind === 'surf' && w.ashore ? 1 : 0; o.over = w && w.horse ? w.flip || 0 : 0; o.chute = !!this.chute; o.urgent = this.mode === 'air' && !!this.shouted && !!this.high && !this.chute; o.near = this.steed ? this.steed.id : null; o.nearHull = this.steed ? this.steed.hull || null : null; o.nearKind = this.steed ? this.steed.kind || 'horse' : null; if (this.mode === 'air' && this.high) { const cut = this.chute && this.alt > 105; if (!this.chute || cut) { o.near = 'chute'; o.nearKind = cut ? 'cut' : 'chute'; } } return o;
  }
}

// flips start fast and settle into the feet
const ease = (t) => { t = clamp01((t - 0.06) / 0.86); return t < 0.5 ? 2 * t * t * 0.9 + t * 0.1 : 1 - (2 * (1 - t) * (1 - t) * 0.9 + (1 - t) * 0.1); };
const inBox = (p, b) => p[0] > b[0] && p[1] > b[1] && p[2] > b[2] && p[0] < b[3] && p[1] < b[4] && p[2] < b[5];
const GLIDE = 8.4;                                               // m/s down under the parachute that opens for whoever jumps out of a helicopter: brisk, but a landing
const ID = [0, 0, 0, 1], RIDE = { car: drive, heli: fly, glider: glide, jet, boat: sail, squid: dive, beluga: swimBeluga, train: rideTrain, surf }, ENDS = [1.55, -1.55], MIDDLE = [0];
export const qmul = (o, a, b) => { const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o; };
const qconj = (q) => [-q[0], -q[1], -q[2], q[3]];

// scratch
const _hit = {}, _hit2 = {}, _hit3 = {}, _sph = {}, _q = {}, _gd = {};
const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), _l = v3(), _m = v3(), _s0 = v3();
void sub; void mix3;
