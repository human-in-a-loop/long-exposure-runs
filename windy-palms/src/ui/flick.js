// Reads one thumb on the flick pad (or a gamepad's right stick) and decides when it flicked, from where and which way.
// Pure: feed it down / move / up with positions in pixels and times in milliseconds, tick it once a frame, take() the result.
//
// The thumb's recent path is walked backwards from the newest sample until it bends or pauses. Where that swipe began, seen
// from the pad's centre, is the load; the way it went is the direction. It fires in the middle of the swipe, not on lift.

export const RADIUS = 52;            // full pull, CSS pixels
const CALM = 260;                    // px/s: slower than this counts as resting
const DEG = 180 / Math.PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Which way a movement went, by its angle from straight up (or straight down after an upward load). Null if it is no flick. */
export function flickDir(dx, dy, fromTop = false) {
  const a = Math.atan2(-dx, fromTop ? -dy : dy) * DEG, m = Math.abs(a), side = a > 0 ? 'L' : 'R', v = fromTop ? 'D' : 'U';
  return { dir: m <= 25 ? v : m <= 68 ? v + side : m <= 122 ? side : null, edge: Math.min(Math.abs(m - 25), Math.abs(m - 68)) };
}

/** Load zone of a point in pad units (+ y up). Straight down is a wide wedge so an ordinary pull stays an ordinary pull. */
export function loadZone(x, y, dead = 0.4) {
  if (Math.hypot(x, y) < dead) return 'N';
  const a = Math.atan2(x, Math.abs(y)) * DEG, m = Math.abs(a); if (m > 78) return 'N';
  return (y < 0 ? 'D' : 'U') + (m <= 30 ? '' : a < 0 ? 'L' : 'R');
}

export class FlickPad {
  /** tilt: degrees a relaxed "up" leans to the left (a right thumb swings that way); fixed: a sprung stick centred on 0, 0. */
  constructor({ tilt = 0, fixed = false } = {}) { this.fixed = fixed; this.setTilt(tilt); this.flick = null; this.last = null; this.cancel(); }
  setTilt(deg) { this.c = Math.cos(deg / DEG); this.s = Math.sin(deg / DEG); }
  cancel() { this.down = false; this.on = false; this.x = this.y = 0; this.held = 0; this.pts = []; this.spent = this.rested = this.over = this.picked = false; this.maybe = null; this.wait = null; this.calm = false; this.calmFrom = 0; this.calmLen = 0; this.ox = this.oy = 0; }
  /** The flick that fired since the last call, or null: { load, dir, power }. */
  take() { const f = this.flick; this.flick = null; return f; }

  /** room: pixels to the bottom of the screen. Near the edge a shorter pull counts as a full one. */
  start(x, y, t, room = 999) { this.cancel(); const p = this._p(x, y, t); this.down = true; this.pts = [p]; this.ax = this.fixed ? 0 : p.x; this.ay = this.fixed ? 0 : p.y; this.rd = clamp(room - 8, 18, RADIUS); this.calm = true; this.calmFrom = t; this.at = t; }
  move(x, y, t) {
    if (!this.down) return; const P = this.pts, l = P[P.length - 1], p = this._p(x, y, t); if (p.t < l.t) p.t = l.t;
    if (p.t - l.t > 24) P.push({ x: l.x, y: l.y, t: p.t - 17 });                 // no news means it was standing still
    P.push(p); while (P.length > 3 && p.t - P[0].t > 440) P.shift();
    const v = this._speed(p.t); this._calm(v < CALM, p.t);
    if (this.spent) this._follow(p, v); else { const d = Math.hypot(p.x - this.ax, p.y - this.ay), m = RADIUS * 1.5; if (!this.fixed && d > m) { this.ax += (p.x - this.ax) * (1 - m / d); this.ay += (p.y - this.ay) * (1 - m / d); } }
    if (!this.spent) this._look(p.t, false);
    this._offset();
  }
  end(x, y, t) {
    if (!this.down) return; this.move(x, y, t);
    if (this.wait) this._fire(this.wait); else if (!this.spent) this._look(t, true);
    this.cancel();
  }

  /** Once a frame. dt: seconds; air: true while properly airborne, when a quick push that then holds is a grab. */
  tick(t, dt, air = false) {
    this.air = air; if (!this.down) return; const l = this.pts[this.pts.length - 1], still = t - l.t > 40;
    if (still) this._calm(true, l.t + 40);
    if (this.maybe && t - this.maybe.t > 45) this._fire(this.maybe);
    if (this.wait && t - this.wait.t > 105) { if (this.calm) this.wait = null; else this._fire(this.wait); }
    // still on the glass after a flick: slid somewhere new, it is choosing a grab or a grind. Left lying, or only swung back, it may flick again but does not count as a hold for a while
    const q = this.calm ? t - this.calmFrom : 0, x = l.x - this.ax, y = l.y - this.ay, d = Math.hypot(x, y), far = !this.fixed && d > 0.35 * RADIUS; if (this.spent && q > 30) this.rested = true;
    if (this.spent) { const to = far && x * this.fx.x + y * this.fx.y > -0.6 * d; if (q > (to ? 40 : 200)) { this._rearm(); if (!this.fixed && !to) { this.ax = l.x; this.ay = l.y; this.over = true; } } } else if (this.over && (q > 350 || far)) this.over = false;
    this._offset();
    if (this.fixed && Math.hypot(this.ox, this.oy) < 0.25) this.held = 0; else if (this.on && (this.calm || this.held > 0.05)) this.held += dt; else if (!this.on) this.held = 0;
    if (air && this.on && this.held > 0.07) this.picked = true; else if (!air && this.calm && this.oy < 0.2) this.picked = false;      // held up to pick a grab or a grind: pulling down from there loads the next pop, it does not pop off the nose
  }

  _p(x, y, t) { return { x: x * this.c - y * this.s, y: -y * this.c - x * this.s, t }; }        // screen to pad: + y up, natural "up" made vertical
  _speed(t) { const P = this.pts, n = P.length - 1; let i = n; while (i > 0 && t - P[i].t < 32) i--; return i === n ? 0 : Math.hypot(P[n].x - P[i].x, P[n].y - P[i].y) / Math.max(8, t - P[i].t) * 1000; }
  _calm(is, t) { if (is && !this.calm) this.calmFrom = t; else if (!is && this.calm) this.calmLen = t - this.calmFrom; this.calm = is; }
  _offset() { const p = this.pts[this.pts.length - 1], x = (p.x - this.ax) / RADIUS, y = p.y - this.ay; this.ox = clamp(x, -1, 1); this.oy = clamp(y / (y < 0 ? this.rd : RADIUS), -1, 1); this.on = this.down && !this.spent && !this.over && !(this.fixed && Math.hypot(this.ox, this.oy) < 0.25); this.x = this.on ? this.ox : 0; this.y = this.on ? this.oy : 0; }
  _rearm() { this.spent = false; this.held = 0; const n = this.pts.length; this.pts = this.pts.slice(n - 1); }
  /** After a flick the pad's centre rides along to wherever the swipe ends; pulling back down arms the next one. */
  _follow(p, v) {
    if (this.fixed) { const r = Math.hypot(p.x, p.y) / RADIUS; if (r < 0.3 || (p.y < -0.45 * RADIUS && this.fx.y > 0)) this._rearm(); return; }
    const along = (p.x - this.ax) * this.fx.x + (p.y - this.ay) * this.fx.y; if (!this.rested && v > 120 && along > 0.6 * Math.hypot(p.x - this.ax, p.y - this.ay)) { this.ax = p.x; this.ay = p.y; }
    if ((this.ay - p.y) * (this.fx.top ? -1 : 1) > 0.42 * RADIUS) this._rearm();
  }

  _look(t, lift) {
    const P = this.pts, n = P.length - 1, p = P[n]; let q = n; while (q > 0 && p.t - P[q].t < 28) q--;
    let ux = p.x - P[q].x, uy = p.y - P[q].y; const ul = Math.hypot(ux, uy); if (ul < 4) { if (this.maybe) this._fire(this.maybe); return; } ux /= ul; uy /= ul;
    let k = n; for (let i = n - 1; i >= 0; i--) { const dx = P[k].x - P[i].x, dy = P[k].y - P[i].y, l = Math.hypot(dx, dy); if (l < 3) { if (P[k].t - P[i].t > 45) break; continue; } if ((dx * ux + dy * uy) / l < 0.45) break; k = i; }
    const s = P[k], dx = p.x - s.x, dy = p.y - s.y, dist = Math.hypot(dx, dy), v = ul / Math.max(8, p.t - P[q].t) * 1000, sy = s.y - this.ay;
    let load = loadZone((s.x - this.ax) / RADIUS, sy / (sy < 0 ? this.rd : RADIUS)); if (load[0] === 'U' && (this.picked || (this.calm ? t - this.calmFrom : this.calmLen) < 110)) load = 'N';     // an upward load has to be held, or it is just the end of a push
    const aim = this.fixed ? 0.6 : 0, { dir, edge } = flickDir(dx + (s.x - this.ax) * aim, dy + sy * aim, load[0] === 'U'); if (!dir) return;      // lean towards where it is heading as well as how it moves
    const side = dir === 'L' || dir === 'R', low = load[0] === 'D';
    if (this.fixed && (p.x * dx + p.y * dy) / dist < 0.35 * RADIUS) return;                                                      // a sprung stick coming home is not a flick
    const busy = this.air && this.held > 0.12 ? 1.5 : 1, need = (side ? (low ? 28 : 36) : low ? 22 : 25) * busy, fast = (side ? 520 : low ? 400 : 470) * busy, quick = v >= fast && dist >= need;
    const slow = low && !side && dist >= 0.9 * RADIUS && p.t - s.t <= 420 && p.y - this.ay > 0.25 * RADIUS, last = lift && !side && dist >= 11 && v >= (low ? 280 : 450);
    if (!quick && !slow && !last) { if (this.maybe) this._fire(this.maybe); return; }
    const f = { load, dir, power: clamp(0.25 + (v - 400) / 2600, 0.2, 1), t: this.maybe?.t ?? p.t, x: dx / dist, y: dy / dist };
    if (!lift && edge < 8 && dist < 46) { this.maybe = f; return; }                                                              // too close to call: let it run a few more pixels
    if (load === 'N' && !lift && !this.wait && (this.air || !this.fixed && side && Math.atan2(Math.abs(dx), dy) * DEG > 112)) { this.wait = f; this.maybe = null; return; }
    if (this.wait && !lift && (this.air || dist < 78)) { this.wait = { ...f, t: this.wait.t }; return; }
    this._fire(f);
  }
  _fire(f) { this.flick = { load: f.load, dir: f.dir, power: f.power }; this.last = this.flick; this.maybe = this.wait = null; this.spent = true; this.rested = this.over = this.picked = false; this.held = 0; const p = this.pts[this.pts.length - 1]; this.fx = { x: f.x, y: f.y, top: f.y < -0.3 }; if (!this.fixed) { this.ax = p.x; this.ay = p.y; } this._offset(); }
}
