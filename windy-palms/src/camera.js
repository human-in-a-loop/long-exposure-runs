// The follow camera: low and wide behind the skater, calm on the ground, further back in big air.
import { RIDEKIT } from './packs/registry.js';
import { clamp, clamp01, damp, lerp, wrapPi, smoothstep } from './core/math.js';
import { seabed, caveE } from './world/isle.js';
import { WATER_Y } from './world/layout.js';
import { hullOf } from './core/hulls.js';
import { CRATER, craterRoom } from './world/farsea.js';

const hit = {}, UP = [0, 1, 0];
export class FollowCamera {
  /** cam: three PerspectiveCamera; world: CollisionWorld */
  constructor(cam, world) { this.gawp = 0; this.up = 0; this.cam = cam; this.w = world; this.yaw = 0; this.pitch = 0.2; this.dist = 4.2; this.p = [0, 2, -4]; this.t = [0, 1, 0]; this.fov = 62; this.shake = 0; this.orbit = 0; this.lift = 0; this.orbitT = 0; this.style = 'follow'; this.ready = false; this.time = 0; this.hang = 0; this.roll = 0; this.clear = 1; this.climb = 0; this.soft = false; }
  /** Jump straight behind the skater. */
  snap(v) { this.yaw = Math.atan2(v.f[0], v.f[2]) + (v.dir < 0 ? Math.PI : 0); this.ready = false; this.orbit = 0; this.lift = 0; this.hang = 0; }
  /** Player is dragging to look around: radians. */
  look(dx, dy) { this.orbit = clamp(this.orbit + dx, -Math.PI, Math.PI); this.lift = clamp(this.lift + dy, -0.5, 0.9); this.orbitT = 1.6; }
  /** The way the picture faces: what "forward" means to someone on foot. */
  get heading() { return this.yaw + this.orbit; }
  /** A jolt. soft: the phone asks for less motion, so no shaking, no leaning, less zoom. */
  kick(a) { if (!this.soft) this.shake = Math.min(1, this.shake + a); }
  /** How far back the camera could stand at this angle. */
  _room(yaw, pitch) { const T = this.t, c = Math.cos(pitch); return this.w.raycast(T[0], T[1], T[2], -Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c, this.dist + 0.35, hit) ? Math.max(0.9, hit.t - 0.3) : this.dist; }

  /** v: Skater.snapshot() output (interpolated), dt: seconds. focus overrides the point looked at (used for bails). */
  update(dt, v, { focus, portrait = false } = {}) {
    this.time += dt; dt = Math.min(dt, 0.05); const P = focus || v.p, sp = v.speed, air = v.mode === 'air', bail = v.mode === 'bail', foot = v.mode === 'foot', rides = foot && !!v.mount, sq = rides && v.kind === 'squid', bw = rides && v.kind === 'beluga', cta = rides && v.kind === 'train', car = rides && (v.kind === 'car' || v.kind === 'boat'), heli = rides && (v.kind === 'heli' || v.kind === 'jet'), wing = rides && v.kind === 'glider', swims = foot && !!v.swim, K = rides ? RIDEKIT[v.kind] : null, KC = K?.camera;
    // which way are we going? Ignore the wall's direction while hanging over a coping.
    const vx = v.v[0], vz = v.v[2], vh = Math.hypot(vx, vz), steep = 1 - clamp01(v.up[1]);
    if (foot) {                                              // walking: dragging turns the picture for good, otherwise it drifts round behind you
      this.yaw = wrapPi(this.yaw + this.orbit); this.orbit = 0; const d = wrapPi((KC?.follow === 'velocity' && v.footAir > 0 && vh > 4 ? Math.atan2(vx, vz) : car || heli || wing || sq || bw || cta || K ? Math.atan2(v.f[0], v.f[2]) : Math.atan2(vx, vz)) - this.yaw); if (car || heli || wing || sq || bw || cta || K) { if (this.orbitT <= 0 && KC?.follow !== 'none') this.yaw = wrapPi(this.yaw + d * damp(car ? 3.4 : 2.6, dt)); } else if (vh > 0.8 && this.orbitT <= 0 && Math.abs(d) < 2.5) this.yaw = wrapPi(this.yaw + clamp(d * (rides ? 1.7 : 0.95), rides ? -1.9 : -1.05, rides ? 1.9 : 1.05) * clamp01(vh / (swims ? 2.6 : 5)) * dt);
    } else if (vh > 1.1 && !bail) {
      const want = Math.atan2(vx, vz), d = wrapPi(want - this.yaw), flip = Math.abs(d) > 2.2;
      let rate = lerp(1.6, 4.6, clamp01(vh / 9)) * (air ? 0.35 : 1) * (v.vert ? 0.12 : 1) * lerp(1, 0.4, steep);
      if (flip) { this.hang += dt; rate *= this.hang > (steep > 0.15 ? 0.75 : 0.3) ? 0.75 : 0.04; } else this.hang = Math.max(0, this.hang - dt * 2);
      this.yaw = wrapPi(this.yaw + d * damp(rate, dt));
    } else if (v.mode === 'ground' && !bail && vh < 1.1) { const sheer = v.up[1] < 0.35 && v.v[1] < 0, w = sheer ? Math.atan2(v.up[0], v.up[2]) : Math.atan2(v.f[0], v.f[2]) + (v.dir < 0 ? Math.PI : 0), d = wrapPi(w - this.yaw); if (Math.abs(d) < 2.4) this.yaw = wrapPi(this.yaw + d * damp(1.2, dt)); }
    if (this.orbitT > 0) this.orbitT -= dt; else { this.orbit *= Math.exp(-2.6 * dt); this.lift *= Math.exp((foot ? -0.35 : -2.6) * dt); }

    const fall = clamp01(-v.v[1] / 22), rise = clamp01(v.v[1] / 12), big = clamp01((v.height || 0) / 7), fast = clamp01((sp - 6) / 22);
    const slope = clamp(-Math.atan2(v.v[1], Math.max(vh, 3)), -0.6, 1.0) * (foot ? 0.3 : air ? 0.35 : 0.62) * (v.vert ? 0 : 1);
    const drop = v.high && !v.chute && !v.shot;                   // free fall: looked down on, so the city is in the picture
    const wantD = KC ? (portrait ? KC.portraitDist ?? KC.dist * 1.2 : KC.dist) + fast * 0.5 : bw ? (portrait ? 168 : 128) : cta ? (portrait ? 13 : 10.5) : sq ? (portrait ? 23 : 19) : drop ? (portrait ? 7.4 : 6.2) : v.chute ? (portrait ? 9 : 7.4) : (portrait ? 5 : 4.25) * (heli ? (v.kind === 'jet' ? 1.55 : 2.15) : wing ? 2 : v.kind === 'boat' && car ? hullOf(v).cam : car ? 1.62 : rides ? 1.42 : swims ? (v.dive ? 1.15 : 0.84) : foot ? 0.88 : 1) + big * 3.4 + fast * 0.5 + (bail ? 1.4 : 0) + steep * 1.3, wantP = KC ? clamp((KC.pitch ?? 0.24) - v.v[1] * (KC.tip ?? 0) + this.lift, -0.5, 1.3) : bw ? clamp(0.3 - v.v[1] * 0.012 + this.lift, -0.3, 1.15) : cta ? clamp(0.2 + this.lift, -0.1, 0.9) : sq ? clamp(0.56 - v.v[1] * 0.018 + this.lift, -0.3, 1.15) : v.dive ? clamp(0.3 - v.v[1] * 0.07 + this.lift * 1.3, -0.65, 1.2) : drop ? clamp(1.25 + this.lift, 0.3, 1.42) : v.chute ? (v.high ? 0.3 : 0.1) + this.lift : clamp((portrait ? 0.3 : 0.21) + slope + (air ? 0.12 + fall * 0.22 : 0) + steep * 0.22 + (swims ? 0.16 : heli ? 0.1 : wing ? 0.14 : 0) + (heli || wing ? (wing ? 0.45 : 0.3) * clamp01((P[1] - 130) / 500) : 0) + this.lift, -0.25, 1.35);
    this.dist += (wantD - this.dist) * damp(3, dt); this.pitch += (wantP - this.pitch) * damp(air ? 2.2 : 3.4, dt);
    const U = v.mode === 'ground' ? v.up : UP, ty = P[1] + (KC ? KC.height ?? 1.6 : bw ? -4 : cta ? 2 : sq ? 2.4 : bail ? 0.4 : heli ? 1.7 : wing ? 1.7 : car ? 1.2 : rides ? 1.75 : swims ? 1.5 : 0.95 * U[1]) + (air ? rise * 0.2 : 0) + (v.chute ? 1.1 : 0), k = this.ready ? 1 : 0, sx = damp(22, dt), sy = drop || v.shot || v.chute && v.high ? 1 : damp(air ? 12 : 16, dt), lead = v.shot ? 0 : 0.075 * clamp01(0.3 + 0.7 * U[1]);      // upside down in a loop, the skater's middle hangs below the wheels
    const tx = P[0] + (bw ? -v.f[0] * 30 : bail ? 0 : vx * lead + 0.95 * U[0]), tz = P[2] + (bw ? -v.f[2] * 30 : bail ? 0 : vz * lead + 0.95 * U[2]);      // the whale is looked at about its shoulders, so that more of it fits
    if (!k) { this.t[0] = tx; this.t[1] = ty; this.t[2] = tz; this.dist = wantD; this.pitch = wantP; } else { this.t[0] += (tx - this.t[0]) * sx; this.t[1] += (ty - this.t[1]) * sy; this.t[2] += (tz - this.t[2]) * sx; }
    const cam = this.cam, T = this.t, yaw = this.yaw + this.orbit + (KC?.side ?? 0);      // a ride may want to be seen from a little to one side
    // the point we look at runs ahead of the skater: never let it slip through a tight wall
    if (!bail && !swims) { const u = v.up, bx = P[0] + u[0] * 0.5, by = P[1] + u[1] * 0.5, bz = P[2] + u[2] * 0.5, qx = T[0] - bx, qy = T[1] - by, qz = T[2] - bz, ql = Math.hypot(qx, qy, qz); if (ql > 0.05 && this.w.raycast(bx, by, bz, qx / ql, qy / ql, qz / ql, ql + 0.15, hit)) { const s = Math.max(0, hit.t - 0.15) / ql; T[0] = bx + qx * s; T[1] = by + qy * s; T[2] = bz + qz * s; } }

    // keep out of walls and above the ground; rather look over what stands behind us than be pushed into the skater's back
    let climb = 0, room = this._room(yaw, this.pitch); if (room < this.dist * 0.75) { let best = room / this.dist; for (const e of [0.2, 0.42, 0.7]) { const s = this._room(yaw, this.pitch + e) / this.dist - e * 0.35; if (s > best + 0.05) { best = s; climb = e; } } }
    this.climb = k ? this.climb + (climb - this.climb) * damp(climb > this.climb ? 6 : 1.4, dt) : climb; const pitch = Math.min(v.mode === 'ground' && v.up[1] < 0.35 && v.v[1] < 0 ? 1.5 : 1.4, this.pitch + this.climb), cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
    let D = this.climb > 0.01 ? this._room(yaw, pitch) : room;
    this.clear = k ? (D < this.clear ? D : Math.min(D, this.clear + dt * 5)) : D; D = Math.min(D, this.clear);
    let x = T[0] + dx * D, y = T[1] + dy * D, z = T[2] + dz * D; const free = this.w.raycast(x, y, z, 0, 1, 0, 1.2, hit) ? Math.max(0, hit.t - 0.1) : 1.2; if (this.w.raycast(x, y + free, z, 0, -1, 0, free + 0.35, hit)) y = Math.max(y, hit.y + 0.35); if (!sq && !bw && !v.dive && !cta && !K?.under) y = Math.max(y, this.w.waterAt(x, z) + 0.4);
    else if (cta) { if (P[1] > WATER_Y) y = Math.max(y, this.w.waterAt(x, z) + 0.6); else y = Math.min(y, P[1] + 3.6); }      // in the tunnel it stays inside the glass
    else {                                                   // follow it under: below the surface, clear of the bottom, and on the same side of the cave wall
      const deep = clamp01((WATER_Y - 1.5 - P[1]) / 4); y = lerp(y, Math.min(y, WATER_Y - 1.2), deep);
      const inside = caveE(P[0], P[1], P[2]) < 1; for (let i = 0; i < 12 && (inside ? caveE(x, y, z) > 0.9 : caveE(x, y, z) < 1.14); i++) { x += (T[0] - x) * 0.16; y += (T[1] - y) * 0.16; z += (T[2] - z) * 0.16; }
      // down in the crater it keeps inside the walls
      const cx = x - CRATER.x, cz = z - CRATER.z, out = Math.hypot(cx, cz);
      if (P[1] < CRATER.lip && Math.hypot(P[0] - CRATER.x, P[2] - CRATER.z) < CRATER.rim) { const room = craterRoom(Math.max(y, CRATER.floor + 8)) - 8; if (out > room) { x = CRATER.x + cx * room / out; z = CRATER.z + cz * room / out; } }
      if (P[1] < WATER_Y - 1.5) y = Math.max(y, seabed(x, z) + 1.6);
    }
    this.ready = true; this.p[0] = x; this.p[1] = y; this.p[2] = z;
    this.shake *= Math.exp(-6 * dt); const soft = this.soft ? 0 : 1, q = this.shake * 0.09 + fast * fast * 0.008 * soft, a = this.time * 34; x += Math.sin(a) * q; y += Math.sin(a * 1.31 + 2) * q;
    this.fov += ((portrait ? 74 : 60) + fast * (soft ? 17 : 6) + big * (soft ? 5 : 2) - this.fov) * damp(4, dt); this.roll += (clamp(-(v.steer || 0) * fast * 0.05, -0.05, 0.05) * soft - this.roll) * damp(4, dt);
    // held sideways, the skater rides a little high in the picture, clear of the trick names
    this.up += ((v.mode === 'ground' || v.mode === 'foot' || v.mode === 'grind' ? this.gawp : 0) - this.up) * damp(1.8, dt);      // something worth looking up at
    cam.position.set(x, y, z); cam.up.set(Math.cos(yaw) * Math.sin(this.roll), 1, -Math.sin(yaw) * Math.sin(this.roll)); cam.lookAt(T[0], T[1] + (portrait ? 0.15 : -0.14) + this.up * D * (portrait ? 0.42 : 0.3), T[2]); if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
void smoothstep;
