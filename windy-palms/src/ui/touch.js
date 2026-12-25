// Fingers on glass: decides what each touch is for (stick, flick pad, looking around) and draws the two faint sticks.
import { FlickPad } from './flick.js';
import { Stick, REACH } from './stick.js';
import { h } from './dom.js';

const FAN = [['UL', -45], ['U', 0], ['UR', 45], ['L', -90], ['R', 90]];
const LIFT = 56;                                      // pixels up or down for a helicopter's full climb or descent
const now = (e) => { const p = performance.now(), t = e.timeStamp; return t > 0 && Math.abs(t - p) < 1000 ? t : p; };       // very old browsers count from 1970

export class Touch {
  constructor(ui) {
    this.ui = ui; this.stick = new Stick(); this.pad = new FlickPad({ tilt: 6 }); this.role = new Map(); this.upTap = this.jump = false; this.lift = 0; this.seen = false; this.fade = 0;
    this.layer = h('div', { class: 'touch', 'aria-hidden': 'true' },
      this.ring = h('div', { class: 'ring left' }, this.dot = h('i')), this.well = h('div', { class: 'ring right' }, this.pdot = h('i')),
      this.fan = h('div', { class: 'fan', svg: `<svg viewBox="-100 -100 200 200">${FAN.map(([d, a]) => `<path data-d="${d}" transform="rotate(${a})" d="M0 -84l13 19h-8v13h-10v-13h-8z"/>`).join('')}</svg>` }));
    this.arrows = Object.fromEntries([...this.fan.querySelectorAll('path')].map((p) => [p.dataset.d, p]));
    const L = this.layer, o = { passive: false };
    L.addEventListener('touchstart', (e) => this._start(e), o); L.addEventListener('touchmove', (e) => this._move(e), o); L.addEventListener('touchend', (e) => this._end(e), o); L.addEventListener('touchcancel', (e) => this._cancel(e), o);
    addEventListener('blur', () => this.release()); addEventListener('pagehide', () => this.release());
    // a mouse only looks around: skating with one is no fun
    L.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouse = [e.clientX, e.clientY]; if (this.ui.mode === 'bail') this.upTap = true; } }); addEventListener('mousemove', (e) => { if (!this.mouse) return; if (!e.buttons) { this.mouse = null; return; } this._look(e.clientX - this.mouse[0], e.clientY - this.mouse[1], 0.7); this.mouse = [e.clientX, e.clientY]; }); addEventListener('mouseup', () => { this.mouse = null; });
  }

  resize(w, hgt, safe) {
    this.w = w; this.h = hgt; this.safe = safe; this.wide = w > hgt; const y = hgt - safe.b - (this.wide ? 104 : 100), x = this.wide ? 118 : Math.min(96, w * 0.235);
    this.home = { left: [safe.l + x, y], right: [w - safe.r - x, y] }; this.release(); this._place(this.ring, ...this._at('left')); this._place(this.well, ...this._at('right')); this._place(this.fan, ...this._at('right'));
  }
  swap() { this.ui.root.classList.toggle('swap', !!this.ui.g.settings.swap); this.pad.setTilt(this.ui.g.settings.swap ? -6 : 6); this.release(); if (this.w) this.resize(this.w, this.h, this.safe); }
  _at(side) { return this.home[this.ui.g.settings.swap ? (side === 'left' ? 'right' : 'left') : side]; }
  _place(n, x, y) { n.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
  has(role) { for (const r of this.role.values()) if (r.name === role) return r; return null; }

  /** Which job a new finger gets. Left ~45% steers, the rest is the flick pad, the top centre and spare fingers look around. */
  _job(x, y) {
    const top = this.wide ? y < this.h * 0.26 && x > this.w * 0.3 && x < this.w * 0.7 : y < this.h * 0.36, lx = this.ui.g.settings.swap ? this.w - x : x, side = lx < this.w * 0.45 ? 'stick' : 'pad';
    if (this.ui.mode === 'foot') return side === 'stick' && !this.has('stick') ? 'stick' : this.has('look') ? null : 'look';      // walking: one thumb walks, the other looks, a tap jumps
    return !top && !this.has(side) ? side : this.has('look') ? null : 'look';
  }
  _start(e) {
    e.preventDefault(); this._lost(e); this.seen = true; this.ui.using('touch'); if (this.ui.mode === 'bail') this.upTap = true;
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY, name = this._job(x, y); if (!name) continue; this.role.set(t.identifier, { name, x, y, x0: x, y0: y, t0: now(e) });
      if (name === 'stick') { this.stick.start(x, y, { left: x, right: this.w - x, down: this.h - y }); this.ring.classList.add('on'); this._place(this.ring, x, y); this.fade = 0; }
      else if (name === 'pad') { this.pad.start(x, y, now(e), this.h - y); this.well.classList.add('on'); this._place(this.well, x, y); this.fan.classList.add('on'); this.fade = 0; }
    }
  }
  _move(e) {
    e.preventDefault(); this._lost(e); const T = now(e);
    for (const t of e.changedTouches) { const r = this.role.get(t.identifier); if (!r) continue; const x = t.clientX, y = t.clientY; if (r.name === 'stick') this.stick.move(x, y); else if (r.name === 'pad') this.pad.move(x, y, T); else if (this.ui.flies) { r.y0 = Math.max(y - LIFT * 1.25, Math.min(y + LIFT * 1.25, r.y0)); this.lift = Math.max(-1, Math.min(1, (r.y0 - y) / LIFT)); this._look(x - r.x, 0, 1); } else this._look(x - r.x, y - r.y, 1); r.x = x; r.y = y; }
  }
  _end(e) { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) this._drop(t.identifier, t, now(e)); this._lost(e); }
  _cancel(e) { for (const t of e.changedTouches) this._drop(t.identifier); this._lost(e); }
  /** Browsers sometimes swallow a touchend (notifications, edge swipes). Anything no longer listed has gone. */
  _lost(e) { if (!this.role.size) return; const live = new Set(); for (const t of e.touches) live.add(t.identifier); if (e.type === 'touchstart') for (const t of e.changedTouches) live.delete(t.identifier); for (const id of [...this.role.keys()]) if (!live.has(id)) this._drop(id); }
  _drop(id, t, at) {
    const r = this.role.get(id); if (!r) return; this.role.delete(id); if (r.name === 'look') this.lift = 0;
    if (r.name === 'look' && t && this.ui.mode === 'foot' && at - r.t0 < 420) { const dx = t.clientX - r.x0, dy = t.clientY - r.y0; if (Math.hypot(dx, dy) < 18 || dy < -36 && Math.abs(dx) < -dy && !this.ui.flies) this.jump = true; }
    if (r.name === 'stick') { this.stick.end(); this.ring.classList.remove('on'); } else if (r.name === 'pad') { if (t) this.pad.end(t.clientX, t.clientY, at); else this.pad.cancel(); this.well.classList.remove('on'); this.fan.classList.remove('on'); }
  }
  release() { for (const id of [...this.role.keys()]) this._drop(id); this.mouse = null; }
  _look(dx, dy, k) { this.ui.g.cam?.look(dx * 0.0062 * k, dy * 0.0042 * k); }

  /** Light the arrow of the flick that was chosen. */
  lit(f) { const a = this.arrows[f.dir.replace('D', 'U')]; for (const q of Object.values(this.arrows)) q.classList.toggle('lit', q === a); clearTimeout(this.litT); this.litT = setTimeout(() => a?.classList.remove('lit'), 560); }

  frame(dt) {
    const s = this.stick, p = this.pad;
    if (s.on) { this._place(this.ring, s.ax, s.ay); this._place(this.dot, s.nx * REACH * 0.92, -s.ny * REACH * 0.92); } else if (this.wasS) { this._place(this.dot, 0, 0); this._place(this.ring, ...this._at('left')); } this.wasS = s.on;
    if (p.down) {
      const r = this.has('pad'), ax = p.ax * p.c - p.ay * p.s, ay = -p.ay * p.c - p.ax * p.s; this._place(this.well, ax, ay); if (r) { this._place(this.pdot, Math.max(-60, Math.min(60, r.x - ax)), Math.max(-60, Math.min(60, r.y - ay))); const at = p.on && p.oy < -0.45; if (!p.spent) this._place(this.fan, at ? r.x : ax, at ? r.y : ay); }
      const L = p.on && p.oy < -0.45; if (L !== this.loaded) { this.loaded = L; this.fan.classList.toggle('loaded', L); }
    } else if (this.wasP) { this._place(this.pdot, 0, 0); this._place(this.well, ...this._at('right')); this.fanBack = 0.45; this.loaded = false; this.fan.classList.remove('loaded'); } this.wasP = p.down;
    if (this.fanBack > 0 && (p.down || (this.fanBack -= dt) <= 0)) { this.fanBack = 0; if (!p.down) this._place(this.fan, ...this._at('right')); }
    // the ghosts step back once nobody needs them
    this.fade += dt; const idle = !this.role.size && this.fade > 4; if (idle !== this.idle) { this.idle = idle; this.layer.classList.toggle('idle', idle); }
  }
}
