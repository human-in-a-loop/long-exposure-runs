// Five tiny lessons learned by doing. They never stop play, they tick themselves off in any order, and once done stay done.
import { h, text, play, onTap, calm } from './dom.js';

const pull = [[0, 0], [0, 46], [0, 46], [0, -52], [0, -52]], kick = [[0, 0], [0, 46], [0, 46], [-56, -34], [-56, -34]];
const STEPS = [
  { id: 'push', side: 'left', path: [[0, 0], [0, -46], [0, -46], [0, -46], [0, 0]], touch: 'Left thumb: push up to get rolling', keys: 'Hold W to get rolling', pad: 'Left stick up to get rolling' },
  { id: 'steer', side: 'left', path: [[0, -34], [-40, -30], [40, -30], [0, -34]], touch: 'Same thumb: lean to steer, down to brake', keys: 'A and D to steer, S to brake', pad: 'Left stick: lean to steer, down to brake' },
  { id: 'ollie', side: 'right', path: pull, touch: 'Right thumb: pull down, then flick up to ollie', keys: 'Hold space, let go to ollie', pad: 'Right stick: pull down, flick up to ollie' },
  { id: 'flip', side: 'right', path: kick, touch: 'Now flick up and to the side for a flip', keys: 'Tap J for a kickflip, L for a heelflip', pad: 'Now flick up and to the side for a flip' },
  { id: 'send', side: null, touch: 'Find a ramp or a big drop and send it', keys: 'Find a ramp or a big drop and send it', pad: 'Find a ramp or a big drop and send it' },
];

export class Tutor {
  constructor(ui) {
    this.ui = ui; const skip = h('button', { type: 'button', class: 'skip' }, 'Skip'); onTap(skip, () => this.finish());
    this.root = h('div', { class: 'tutor', hidden: true }, h('div', {}, this.line = h('p', { role: 'status' }), h('span', { class: 'dots', 'aria-hidden': 'true' }, STEPS.map(() => h('i')))), skip); this.dots = [...this.root.querySelectorAll('.dots i')];
    this.thumb = h('div', { class: 'thumb', hidden: true, 'aria-hidden': 'true' }, h('i')); this.done = {}; this.on = false; this.t = 0;
  }
  begin() { if (!this.ui.g.settings.tips || this.on) return; this.on = true; this.done = {}; this.root.hidden = false; this._next(); }
  restart() { this.on = false; this.begin(); }
  finish() { this.on = false; this.step = null; this.root.hidden = this.thumb.hidden = true; this.anim?.cancel(); if (this.ui.g.settings.tips) this.ui.g.set('tips', false); }
  _next() {
    this.step = STEPS.find((s) => !this.done[s.id]); this.dots.forEach((d, i) => { d.className = this.done[STEPS[i].id] ? 'ok' : STEPS[i] === this.step ? 'now' : ''; });
    if (!this.step) { this.ui.hud.toast('That is everything we know. Go skate.', 'check'); this.finish(); return; } if (!this.step.side && this.ui.g.settings.tips) this.ui.g.set('tips', false); this.wait = 0; this.draw(); play(this.root, [{ transform: 'translateY(-12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
  }
  /** Text for the controller in hand, and a ghost thumb showing the move until the player has a go. */
  draw() {
    if (!this.on || !this.step) return; const s = this.step, kind = this.ui.root.dataset.input || 'touch'; text(this.line, kind === 'touch' && this.ui.g.settings.swap ? s.touch.replace(/^(Left|Right)/, (w) => (w === 'Left' ? 'Right' : 'Left')) : s[kind] || s.touch); this.anim?.cancel(); this.anim = null; this.thumb.hidden = !s.side || kind !== 'touch'; if (this.thumb.hidden) return;
    const [x, y] = this.ui.touch._at(s.side); this.thumb.style.left = `${x}px`; this.thumb.style.top = `${y}px`; const f = s.side === 'right' && this.ui.g.settings.swap ? -1 : 1;
    this.anim = calm() ? null : this.thumb.firstChild.animate?.(s.path.map(([a, b]) => ({ transform: `translate(${a * f}px,${b}px)` })), { duration: s.side === 'right' ? 1500 : 1900, iterations: Infinity, easing: 'ease-in-out' });
  }
  _tick(id) { if (!this.on || this.done[id]) return; this.done[id] = 1; if (this.step?.id === id) { this.dots[STEPS.indexOf(this.step)].className = 'ok'; text(this.line, 'Nice'); this.anim?.cancel(); this.thumb.hidden = true; this.wait = 0.8; } else if (this.step) this.dots[STEPS.findIndex((s) => s.id === id)].className = 'ok'; }
  event(e) { if (!this.on) return; if (e.type === 'pop') this._tick('ollie'); if (e.type === 'trick' && e.id !== 'ollie') this._tick('flip'); if (e.type === 'land' && (e.height > 1.7 || e.drop > 1.7 || e.vert)) this._tick('send'); }
  frame(dt, v) {
    if (!this.on) return; if (this.wait > 0 && (this.wait -= dt) <= 0) this._next();
    if (v.mode === 'ground' && v.speed > 3.2 && v.push >= 0) this._tick('push'); this.t = Math.abs(v.steer) > 0.35 && v.speed > 1.5 ? this.t + dt : this.t; if (this.t > 0.7) this._tick('steer');
    const busy = this.step?.side && this.ui.touch.has(this.step.side === 'left' ? 'stick' : 'pad'); if (!!busy !== this.busy) { this.busy = !!busy; this.thumb.classList.toggle('away', this.busy); }
  }
}
