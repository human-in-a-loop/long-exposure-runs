// Instant replay: keeps the last 12 seconds of snapshots and events, then feeds them back to the same drawing code.
import { mix3, copy, quatSlerp, clamp, damp, lerp, wrapPi } from './core/math.js';

const RATE = 60, SECONDS = 12, N = RATE * SECONDS;
export const REPLAY_CAMS = [{ id: 'chase', name: 'Chase' }, { id: 'fisheye', name: 'Fisheye' }, { id: 'tripod', name: 'Tripod' }, { id: 'orbit', name: 'Orbit' }, { id: 'drone', name: 'Drone' }];

/** Interpolate two snapshots into `o` (everything that is not a vector comes from b). */
export function blend(o, a, b, k) {
  const { q, p, v, up, f, n } = o; Object.assign(o, b);
  o.q = quatSlerp(q, a.q, b.q, k); o.p = mix3(p, a.p, b.p, k); o.v = mix3(v, a.v, b.v, k); o.up = mix3(up, a.up, b.up, k); o.f = copy(f, b.f); o.n = copy(n, b.n);
  if (a.mode === 'foot' && b.mode === 'foot') { const d = b.walk - a.walk; o.walk = (a.walk + (d < -0.5 ? d + 1 : d) * k) % 1; if (a.climb > 0 && b.climb > a.climb) o.climb = lerp(a.climb, b.climb, k); } return o;
}

export class Replay {
  constructor(skater, world, strict) { this.strict = strict; this.sk = skater; this.w = world; this.ring = Array.from({ length: N }, () => skater.snapshot({})); this.view = skater.snapshot({}); this.events = []; this.clear(); this.state = { t: 0, length: 0, cam: 'chase', playing: true, speed: 1 }; }
  clear() { this.n = 0; this.odd = 0; this.cuts = new Set(); this.events.length = 0; }
  get length() { return Math.max(0, Math.min(this.n, N) - 1) / RATE; }
  get _first() { return Math.max(0, this.n - N); }

  /** Call after every 120 Hz step; every second one is kept. */
  record() { if (this.odd ^= 1) this.sk.snapshot(this.ring[this.n++ % N]); }
  /** The skater was moved, not ridden: do not draw a line between the two places. */
  cut() { this.cuts.add(this.n); if (this.cuts.size > 40) this.cuts = new Set([...this.cuts].filter((i) => i > this._first)); }
  /** The moment on screen, counted in kept snapshots. k: how far the picture is between the last two steps. */
  clock(k) { return this.n - (this.odd ? 1.5 : 1) + k / 2; }
  event(e) { this.events.push({ i: this.n, e }); if (this.events.length > 600) this.events.splice(0, 200); }

  // ------------------------------------------------------------------ playback
  /** Where a horse, car or helicopter stood at the moment on screen, or nothing when it stands there still. */
  steed(h) {
    let last = null, next = null; for (const { i, e } of this.events) { if (e.id !== h.id || e.type !== 'mount' && e.type !== 'dismount') continue; if (i <= this.i) last = e; else { next = e; break; } }
    const q = last?.type === 'dismount' ? last.at : !last && next?.type === 'mount' ? next.from : null; if (!q) return null; let at = 0; for (const { i, e } of this.events) if (e === last) at = i; return { p: q, yaw: q[3], sky: last?.sky ? Math.max(0, last.sky - (this.i - at) / RATE) : 0 };
  }
  /** out: { reset(), event(e, view) } called when playback jumps or passes a recorded event. */
  start(out) { this.out = out; this.at = this._first; this.end = this.n - 1; const s = this.state; s.length = this.length; s.t = 0; s.playing = true; s.speed = 1; this.camT = 0; this._seek(0); }
  set(o) { const s = this.state; if (o.cam && o.cam !== s.cam) { s.cam = o.cam; this.fresh = true; } if (o.speed) s.speed = clamp(o.speed, 0.1, 2); if (o.playing !== undefined) { s.playing = o.playing; if (s.playing && s.t >= s.length - 0.02 && o.t === undefined) this._seek(0); } if (o.t !== undefined) this._seek(o.t); }
  /** A tumble has to be played from its first moment, so a jump into one lands on its start. */
  _seek(t) {
    let i = clamp(Math.round(t * RATE) + this.at, this.at, this.end); while (!this.strict && i > this.at && this.ring[i % N].mode === 'bail' && !this.cuts.has(i)) i--;
    this.i = i; this.state.t = (i - this.at) / RATE; copyView(this.view, this.ring[i % N]); this.out.reset(); this.fresh = true;
  }
  /** Advance and return the view to draw. */
  update(dt) {
    const s = this.state; if (!s.playing) return this.view; const from = this.i; s.t = Math.min(s.length, s.t + dt * s.speed); this.i = this.at + s.t * RATE;
    const a = Math.floor(this.i), b = Math.min(this.end, a + 1); let cut = false; for (let i = Math.floor(from) + 1; i <= a; i++) if (this.cuts.has(i)) cut = true;
    if (cut) { this.out.reset(); this.fresh = true; } if (this.cuts.has(b)) copyView(this.view, this.ring[a % N]); else blend(this.view, this.ring[a % N], this.ring[b % N], this.i - a);
    for (const { i, e } of this.events) if (i > from && i <= this.i) this.out.event(e, this.view); if (s.t >= s.length) s.playing = false; return this.view;
  }

  /** Place the camera. The chase camera is the game's own; the others are worked out here. focus: what to watch in a tumble. */
  camera(cam, chase, dt, focus, portrait) {
    const s = this.state, v = this.view, P = focus || v.p, id = s.cam; if (id === 'chase') { if (this.fresh) chase.snap(v); this.fresh = false; chase.update(s.playing ? dt * s.speed : 0, v, { focus, portrait }); return; }
    const T = this.T ||= [0, 0, 0], E = this.E ||= [0, 0, 0], live = s.playing ? dt * Math.max(0.4, s.speed) : 0, vh = Math.hypot(v.v[0], v.v[2]); let fov = portrait ? 72 : 55;
    if (this.fresh) { this.yaw = vh > 1 ? Math.atan2(v.v[0], v.v[2]) : Math.atan2(v.f[0], v.f[2]); this.fix = null; } else if (vh > 1.5) this.yaw = wrapPi(this.yaw + wrapPi(Math.atan2(v.v[0], v.v[2]) - this.yaw) * damp(2, live));
    let x, y, z, aim = 0.9; this.camT += live;
    if (id === 'fisheye') { const side = v.goofy ? 1 : -1, a = this.yaw + side * 0.95, d = 1.75; x = P[0] + Math.sin(a) * d; z = P[2] + Math.cos(a) * d; y = P[1] + 0.42; fov = 102; aim = 0.62; }
    else if (id === 'orbit') { const a = this.camT * 0.55, d = 4.6; x = P[0] + Math.sin(a) * d; z = P[2] + Math.cos(a) * d; y = P[1] + 1.5; }
    else if (id === 'drone') { const a = this.yaw + Math.PI; x = P[0] + Math.sin(a) * 8.5; z = P[2] + Math.cos(a) * 8.5; y = P[1] + 8; fov += 4; aim = 0.5; }
    else {
      // a camera on legs: choose a spot beside the coming path, stay until the skater has gone by
      if (!this.fix || Math.hypot(P[0] - this.fix[0], P[1] - this.fix[1], P[2] - this.fix[2]) > this.reach) { this._spot(P); this.cutTo = true; }
      [x, y, z] = this.fix; const d = Math.hypot(P[0] - x, P[1] - y, P[2] - z); fov = clamp((portrait ? 95 : 72) - d * 2.3, 26, 85);
    }
    // stay on this side of walls and above the ground
    if (id !== 'tripod') { const dx = x - P[0], dy = y - (P[1] + aim), dz = z - P[2], l = Math.hypot(dx, dy, dz); if (this.w.raycast(P[0], P[1] + aim, P[2], dx / l, dy / l, dz / l, l + 0.3, _h)) { const k = Math.max(0.5, _h.t - 0.3) / l; x = P[0] + dx * k; y = P[1] + aim + dy * k; z = P[2] + dz * k; } if (this.w.raycast(x, y + 1, z, 0, -1, 0, 1.3, _h)) y = Math.max(y, _h.y + 0.3); }
    const k = this.fresh || this.cutTo ? 1 : damp(id === 'fisheye' ? 14 : 7, live); E[0] = lerp(E[0], x, k); E[1] = lerp(E[1], y, k); E[2] = lerp(E[2], z, k); const h = this.fresh || this.cutTo ? 1 : damp(id === 'tripod' ? 9 : 18, live); T[0] = lerp(T[0], P[0], h); T[1] = lerp(T[1], P[1] + aim, h); T[2] = lerp(T[2], P[2], h);
    this.fresh = this.cutTo = false; cam.position.set(E[0], E[1], E[2]); cam.up.set(0, 1, 0); cam.lookAt(T[0], T[1], T[2]); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  _spot(P) {
    const ahead = this.ring[Math.min(this.end, Math.floor(this.i) + Math.round(RATE * 0.9)) % N], q = ahead.mode === 'bail' ? P : ahead.p, vx = q[0] - P[0], vz = q[2] - P[2], l = Math.hypot(vx, vz), nx = l > 0.5 ? vz / l : 1, nz = l > 0.5 ? -vx / l : 0; let best = null, far = 0;
    for (const side of [1, -1]) for (const [d, up] of [[5, 1.1], [7, 2.4], [3.4, 1.5], [4, 4.5]]) {
      const dx = nx * side * d, dz = nz * side * d, y0 = q[1] + 1, L = Math.hypot(dx, up, dz); const open = this.w.raycast(q[0], y0, q[2], dx / L, up / L, dz / L, L + 0.4, _h) ? _h.t - 0.4 : L; if (open > far + 0.6) { far = open; best = [q[0] + dx / L * open, y0 + up / L * open, q[2] + dz / L * open]; }
    }
    if (this.w.raycast(best[0], best[1], best[2], 0, -1, 0, 0.6, _h)) best[1] = _h.y + 0.6; this.fix = best; this.reach = Math.max(9, Math.hypot(P[0] - best[0], P[1] - best[1], P[2] - best[2]) + 3);
  }
}
const copyView = (o, a) => blend(o, a, a, 0), _h = {};
