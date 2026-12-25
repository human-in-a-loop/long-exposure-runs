// The left thumb: a floating stick that turns a drag into steering, pushing and braking. Pure maths, times and DOM stay outside.
export const REACH = 56;             // pixels for full lock
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Dead zone and curve for steering. Pushing hard forward widens the dead zone, so "straight on" need not be exact. */
export const steerCurve = (x, y = 0) => { const dead = 0.13 + 0.1 * clamp(Math.abs(y), 0, 1), m = Math.abs(x); return m <= dead ? 0 : Math.sign(x) * Math.min(1, (m - dead) / (0.94 - dead)) ** 1.35; };

export class Stick {
  constructor() { this.end(); }
  /** left, right, down: pixels to those screen edges. A thumb that lands close to an edge still gets full travel towards it. */
  start(x, y, { left = 999, right = 999, down = 999 } = {}) { this.on = true; this.ax = this.x = x; this.ay = this.y = y; const r = (d) => clamp(d - 6, 16, REACH); this.rl = r(left); this.rr = r(right); this.rd = r(down); this._read(); }
  move(x, y) {
    if (!this.on) return; this.x = x; this.y = y; const lim = REACH * 1.35, dx = x - this.ax, dy = y - this.ay;
    if (dx > lim) this.ax = x - lim; else if (dx < -lim) this.ax = x + lim;
    if (dy > lim) this.ay = y - lim; else if (dy < -lim) this.ay = y + lim;
    this._read();
  }
  end() { this.on = false; this.nx = this.ny = 0; this.steer = 0; this.drive = 0; }
  _read() { const dx = this.x - this.ax, dy = this.ay - this.y; this.nx = clamp(dx / (dx < 0 ? this.rl : this.rr), -1, 1); this.ny = clamp(dy / (dy < 0 ? this.rd : REACH), -1, 1); this.steer = steerCurve(this.nx, this.ny); this.drive = driveFrom(this.nx, this.ny, this.drive); }
}

/** Up is a push whatever the sideways lean; a brake has to be meant. Both let go later than they catch. */
export function driveFrom(x, y, was = 0) {
  if (y > (was > 0 ? 0.13 : 0.24)) return 1;
  if (y < (was < 0 ? -0.3 : -0.46) && -y > Math.abs(x) * 0.65) return -1;
  return 0;
}
