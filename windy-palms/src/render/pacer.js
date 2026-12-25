// Decides how sharp the picture can be while holding the frame rate. Pure arithmetic, so tools can test it without a GPU.
// It judges whole windows of frames, never single ones, and remembers what did not work:
//  - too slow: step down until it helps (frame times come in whole screen refreshes, so several steps may show nothing at first).
//    If even the bottom does not help, the GPU is not the problem, or the phone caps its frame rate to save power: go back to
//    where it last made a difference and leave it alone, for longer each time.
//  - at the bottom and still too slow: also ask for a thinner scene (`thin`: small far things are left out). Kept only if it helped.
//  - comfortable for a while: try one step up. If that turns out too slow, go back and wait twice as long before the next try.
export const LEVELS = [1, 0.88, 0.77, 0.67, 0.58, 0.5];
const WINDOW = 30, SLOW = 19.2, GOOD = 17.6;

export class Pacer {
  constructor() { this.reset(); }
  reset() { this.i = 0; this.sum = 0; this.n = 0; this.base = null; this.calm = 0; this.patience = 12; this.hold = 0; this.rest = 120; this.trial = 0; this.skip = 0; this.bad = 0; this.thin = this.saver = false; this.kept = 99; this.held = 0; }
  /** ms since the last frame. Returns the wanted scale. */
  frame(ms) {
    if (ms > 200 || ms <= 0) return LEVELS[this.i];                 // tab was hidden, or a one-off stall
    if (this.skip > 0) { this.skip--; return LEVELS[this.i]; }      // the frames right after a change pay for new buffers
    this.sum += Math.min(ms, 60); if (++this.n < WINDOW) return LEVELS[this.i];
    const avg = this.sum / this.n, secs = this.sum / 1000; this.sum = this.n = 0; this.hold = Math.max(0, this.hold - secs); this.trial = Math.max(0, this.trial - secs);
    if (this.saver && avg < 32) { this.saver = false; this.hold = 0; }   // more than 30 frames a second again: the phone has stopped saving power
    if (avg > SLOW) {
      this.calm = 0; if (this.hold > 0) return LEVELS[this.i]; if (++this.bad < 2 && !this.trial) return LEVELS[this.i]; this.bad = 0; this.kept = 99;
      if (this.trial > 0) { this.patience = Math.min(240, this.patience * 2); this.trial = 0; if (this.refill) { this.thin = true; this.refill = false; return this.go(this.i); } return this.go(this.i + 1); }
      if (this.base === null || avg <= this.base.ms * 0.93) this.base = { i: this.i, ms: avg };
      if (this.i === LEVELS.length - 1 && !this.thin) { this.thin = true; return this.go(this.i); }
      if (this.i === LEVELS.length - 1) { const up = this.base.i; if (up < this.i) this.thin = false; this.base = null; this.saver = Math.abs(avg - 33.3) < 0.7; this.hold = this.saver ? 1800 : this.rest; this.rest = Math.min(960, this.rest * 4); return this.go(up); }
      if (avg > 27) this.i++;                                       // far off: take two steps at once
      return this.go(this.i + 1);
    }
    this.bad = 0; this.base = null; this.held += secs; if (this.kept < 20 && (this.kept += secs) >= 20) this.patience = Math.max(12, this.patience / 2);      // the last step up has held: be quicker to try the next one
    if (this.i > 0 || this.thin) { this.calm = Math.max(0, this.calm + (avg < GOOD ? secs : -secs)); if (this.calm > this.patience) { this.calm = this.kept = 0; this.trial = 6; this.refill = this.i === 0; if (this.refill) this.thin = false; return this.go(this.i - 1); } }
    return LEVELS[this.i];
  }
  go(i) { this.held = 0; this.i = Math.max(0, Math.min(LEVELS.length - 1, i)); this.skip = 12; const k = this.i; return LEVELS[k]; }
}
