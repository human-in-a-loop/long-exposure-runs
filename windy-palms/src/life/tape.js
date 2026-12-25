// Remembers where the traffic was for the last seconds, so an instant replay shows the same cars in the same places.
import { wrapPi } from '../core/math.js';

/** groups: [{ list: objects, keys: numbers to keep, turns: which of them are angles }]. slots: how many moments to hold. */
export class Tape {
  constructor(groups, slots = 420) {
    this.groups = groups.map((g) => ({ ...g, turn: g.keys.map((k) => (g.turns || []).includes(k)) })); this.size = this.groups.reduce((a, g) => a + g.list.length * g.keys.length, 0); this.slots = slots;
    this.data = new Float32Array(this.size * slots); this.when = new Float64Array(slots); this.live = new Float64Array(this.size); this.n = 0; this.held = false;
  }
  clear() { this.n = 0; }
  _each(fn) { let i = 0; for (const g of this.groups) for (const o of g.list) for (let k = 0; k < g.keys.length; k++) fn(o, g.keys[k], i++, g.turn[k]); }
  /** Note this moment. at: any clock that only runs forward (the replay's own frame count). Moments closer than two ticks are skipped. */
  put(at) {
    if (this.held || (this.n && at - this.when[(this.n - 1) % this.slots] < 2 && at >= this.when[(this.n - 1) % this.slots])) return; const s = this.n++ % this.slots, d = this.data, b = s * this.size; this.when[s] = at; this._each((o, k, i) => { d[b + i] = o[k]; });
  }
  /** Put the present aside until end(). */
  begin() { if (this.held) return; this.held = true; this._each((o, k, i) => { this.live[i] = o[k]; }); }
  end() { if (!this.held) return; this.held = false; this._each((o, k, i) => { o[k] = this.live[i]; }); }
  /** Set everything to where it was at that moment. False when nothing was kept from so far back. */
  show(at) {
    if (!this.n) return false; let lo = Math.max(0, this.n - this.slots), hi = this.n - 1; if (at < this.when[lo % this.slots]) hi = lo;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.when[m % this.slots] <= at) lo = m; else hi = m; }
    const a = lo % this.slots, b = hi % this.slots, d = this.data, A = a * this.size, B = b * this.size, w = this.when[b] - this.when[a], k = w > 0 ? Math.min(1, Math.max(0, (at - this.when[a]) / w)) : 0, far = w > 20;
    this._each((o, key, i, turn) => { const p = d[A + i], q = d[B + i]; o[key] = far || (key === 'x' || key === 'z') && Math.abs(q - p) > 6 ? (k < 0.5 ? p : q) : turn ? p + wrapPi(q - p) * k : p + (q - p) * k; }); return true;
  }
}
