// Placeholder interface: keyboard only. Replaced by the real UI module.
export class UI {
  constructor(game, root) { this.g = game; this.root = root; this.k = new Set(); root.textContent = 'Loading'; addEventListener('keydown', (e) => { this.k.add(e.code); }); addEventListener('keyup', (e) => { this.k.delete(e.code); if (e.code === 'Space') this.fl = { load: 'D', dir: 'U', power: 0.8 }; }); }
  progress(k, label) { this.root.textContent = `${Math.round(k * 100)}% ${label}`; } ready() { this.root.textContent = ''; this.g.start(); }
  input(i, dt) { const k = this.k, h = (c) => (k.has(c) ? 1 : 0); i.steer = h('KeyD') - h('KeyA'); i.drive = h('KeyW') - h('KeyS'); const c = h('Space'); i.padOn = !!c; i.padX = 0; i.padY = c ? -1 : 0; i.padT = c ? i.padT + dt : 0; if (this.fl) { i.flick = this.fl; this.fl = null; } }
  wantsUp() { return this.k.size > 0; } event() {} combo() {} frame() {} paused() {} resize() {}
}
