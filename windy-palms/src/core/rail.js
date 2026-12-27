// The two CTA trains: where each one is, when it stops, and riding on its open back deck.
//
// Each is a steed like the others (id, p: the deck under your feet, yaw, kind 'train'), moved along its track here.
// h.at: the station it stands at, or null while it is moving. h.next: the one it is heading for.
import { set, copy, clamp } from './math.js';
import { LINES, TRACKS, pointAt, platform, FLOOR } from '../world/rail.js';

export const DWELL = 11, CALL = 230;
const ACCEL = 6, BRAKE = 8, _q = {};

export class Rail {
  constructor() {
    this.events = [];
    this.list = LINES.map((L, i) => ({ id: `train-${L.id}`, name: L.name, kind: 'train', line: i, s: TRACKS[i].stops[0], v: 0, dir: 1, at: 0, next: null, wait: DWELL, cool: 0, gone: false, p: [0, 0, 0], yaw: 0, t: [0, 0, 1] }));
    for (const h of this.list) this._put(h);
  }
  emit(type, o) { this.events.push({ type, ...o }); }
  drain() { const e = this.events; this.events = []; return e; }
  get(line) { return this.list.find((h) => h.id === `train-${line}`); }
  /** The station of h's line that p is standing on the platform of, or -1. */
  onPlatform(h, p) { return LINES[h.line].stations.findIndex((st) => { const q = platform(st); return Math.abs(p[1] - q[1]) < 2 && Math.hypot(p[0] - q[0], p[2] - q[2]) < 21; }); }
  _put(h) { const q = pointAt(TRACKS[h.line], h.s, _q); set(h.p, q.x, q.y + FLOOR, q.z); set(h.t, q.tx * h.dir, q.ty * h.dir, q.tz * h.dir); h.yaw = Math.atan2(h.t[0], h.t[2]); h.gone = h.at === null; }
  /** Standing at station k with its doors open, this very moment. */
  park(h, k) { h.s = TRACKS[h.line].stops[k]; h.at = k; h.next = null; h.v = 0; h.wait = DWELL + 4; h.dir = k === TRACKS[h.line].stops.length - 1 ? -1 : 1; this._put(h); }
  /** Bring it in to station k from a little way off. */
  call(h, k) {
    const T = TRACKS[h.line], n = T.stops.length; h.dir = k === 0 ? -1 : k === n - 1 ? 1 : h.s <= T.stops[k] ? 1 : -1;
    h.s = clamp(T.stops[k] - h.dir * CALL, 0, T.length); h.next = k; h.at = null; h.v = LINES[h.line].speed * 0.7; this._put(h); this.emit('trainCome', { name: h.name });
  }
  step(dt, sk) {
    for (const h of this.list) {
      const L = LINES[h.line], T = TRACKS[h.line], aboard = sk.foot?.horse === h, k = aboard ? -1 : this.onPlatform(h, sk.p);
      if (h.cool > 0) h.cool -= dt;
      // somebody waiting is not made to wait long
      if (k >= 0 && h.cool <= 0 && h.next !== k && h.at !== k && Math.abs(h.s - T.stops[k]) > CALL + 40) this.call(h, k);
      if (h.at !== null) {
        if (k === h.at && !h.boarded) h.wait = Math.max(h.wait, 3);      // it holds the doors while you make your mind up
        if (aboard) h.boarded = true;
        if ((h.wait -= dt) <= 0) {
          if (h.at === T.stops.length - 1) h.dir = -1; else if (h.at === 0) h.dir = 1;
          h.next = h.at + h.dir; h.at = null; h.cool = 14; h.boarded = false; if (aboard) this.emit('trainNext', { at: L.stations[h.next].name });
        }
      } else {
        const to = T.stops[h.next], left = (to - h.s) * h.dir, want = Math.min(L.speed, Math.sqrt(2 * BRAKE * Math.max(0, left)) + 1.5);
        h.v += clamp(want - h.v, -BRAKE * 1.6 * dt, ACCEL * dt); const d = h.v * dt;
        if (left - d < 0.05) { h.s = to; h.at = h.next; h.next = null; h.v = 0; h.wait = DWELL; if (aboard) { const st = L.stations[h.at]; this.emit('trainAt', { at: st.name, sub: st.sub }); } } else h.s += h.dir * d;
      }
      this._put(h);
    }
  }
}

/** Standing on the back deck while it goes. */
export function rideTrain(s, dt, inp) {
  const o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; inp.jump = false;
  copy(s.p, h.p); set(s.v, h.t[0] * h.v, h.t[1] * h.v, h.t[2] * h.v); set(s.f, h.t[0], h.t[1], h.t[2]); set(s.up, 0, 1, 0); set(s.n, 0, 1, 0); s.airT = 0; o.air = 0; s.surf = 0; o.yaw = h.yaw; o.sp = h.v;
}
