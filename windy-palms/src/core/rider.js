// Rides a written-down line: a list of thumb moves played into the real physics. No drawing, so tools and tests can use it too.
import { Skater, STEP, emptyInput } from './physics.js';

/**
 * @typedef {Object} Line
 * @property {string} at     the start point it belongs to
 * @property {number[]} p    where it starts
 * @property {number} yaw    which way, in degrees
 * @property {number[]} s    steering: tenths of a second, steer x 10, tenths of a second, steer x 10, ...
 * @property {Array} t       flicks: [step, steps of pulling back before it, where the thumb was pulled to, where it flicked]
 * @property {Array} h       thumb resting: [from step, to step, direction or 'C' for the middle]. A grab in the air, a manual on the ground
 * @property {number} stop   from this step on, brake
 * @property {number[][]} path  where it is after every second, to notice when a ride has gone wrong
 */
export const THUMB = { C: [0, 0], U: [0, 1], D: [0, -1], L: [-1, 0], R: [1, 0], UL: [-0.7, 0.7], UR: [0.7, 0.7], DL: [-0.7, -0.7], DR: [0.7, -0.7] };
export const TENTH = Math.round(0.1 / STEP);

export class Rider {
  constructor(world, opts = {}) { this.sk = new Skater(world, { ...opts, lifts: [], gaps: opts.gaps || [] }); this.inp = emptyInput(); this.line = null; this.i = 0; }
  /** Stand at the start of a line, optionally a little off, as a test of how forgiving it is. */
  start(line, { dx = 0, dz = 0, turn = 0 } = {}) {
    this.line = line; this.i = 0; this.a = 0; this.next = (line.s[0] || 0) * TENTH; this.b = 0; this.c = 0; this.padStart = -1; const p = line.p; this.sk.reset([p[0] + dx, p[1] + 0.05, p[2] + dz], line.yaw * Math.PI / 180 + turn, 0); this.sk.drain();
  }
  /** Rolled out and standing still. */
  get done() { return this.i > this.line.stop && this.sk.mode === 'ground' && this.sk.speed < 0.25; }
  get seconds() { return this.i * STEP; }
  /** Metres from where this ride should be now. */
  get lost() { const k = Math.floor(this.i * STEP), q = this.line.path?.[k], p = this.sk.p; return !q || this.i % 120 ? 0 : Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
  step() {
    const L = this.line, i = this.i++, q = this.inp; q.flick = null; q.padOn = false; q.padX = q.padY = 0;
    if (i >= L.stop) { q.steer = 0; q.drive = this.sk.speed > 0.25 ? -1 : 0; } else {
      while (i >= this.next && this.a + 2 < L.s.length) { this.a += 2; this.next += L.s[this.a] * TENTH; } q.steer = L.s[this.a + 1] / 10; q.drive = 1;
      const h = L.h[this.c]; if (h) { if (i >= h[1]) this.c++; else if (i >= h[0]) this._rest(THUMB[h[2]]); }
      const t = L.t[this.b]; if (t) { if (i >= t[0]) { q.flick = { load: t[2], dir: t[3], power: 0.8 }; q.padOn = false; this.b++; } else if (i >= t[0] - t[1]) this._rest(THUMB[t[2]]); }
    }
    if (q.padOn) { if (this.padStart < 0) this.padStart = i; q.padT = (i - this.padStart) * STEP; } else { this.padStart = -1; q.padT = 0; } this.sk.step(STEP, q);
  }
  _rest([x, y]) { const q = this.inp; q.padOn = true; q.padX = x * 0.9; q.padY = y * 0.9; }
}
