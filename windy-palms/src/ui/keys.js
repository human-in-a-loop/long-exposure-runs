// Keyboard. Space crouches and pops; J K L I (alone, together or with Shift) pick the trick; held in the air they grab.
const FLICKS = { J: ['D', 'UL'], L: ['D', 'UR'], K: ['D', 'L'], I: ['D', 'R'], JK: ['DL', 'U'], IL: ['DR', 'U'], IJ: ['DR', 'UL'], KL: ['DL', 'UR'], '^J': ['DL', 'UL'], '^L': ['DR', 'UR'], '^K': ['DL', 'L'], '^I': ['DR', 'R'] };
const MOVE = { KeyJ: 'J', KeyK: 'K', KeyL: 'L', KeyI: 'I' }, WINDOW = 0.05;

export class Keys {
  constructor(ui) {
    this.ui = ui; this.held = new Set(); this.out = { steer: 0, drive: 0, on: false, x: 0, y: 0, held: 0 }; this.flick = null; this.chord = ''; this.wait = 0; this.press = new Map(); this.spaced = false; this.air = false; this.upTap = false;
    addEventListener('keydown', (e) => this._down(e)); addEventListener('keyup', (e) => this._up(e)); addEventListener('blur', () => this.release());
  }
  release() { this.held.clear(); this.press.clear(); this.chord = ''; this.wait = 0; this.spaced = false; }
  has(...c) { return c.some((k) => this.held.has(k)); }
  take() { const f = this.flick; this.flick = null; return f; }

  _down(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const ui = this.ui, g = ui.g, c = e.code, field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '');
    if (g.state !== 'play') { if ((!field || c === 'Escape') && !e.repeat) ui.menuKey(c, e); return; }
    if (c === 'Space' || c.startsWith('Arrow') || c === 'Tab') e.preventDefault(); if (e.repeat) return; ui.using('keys'); this.held.add(c); if (ui.mode === 'bail') this.upTap = true;
    if (c === 'Escape' || c === 'KeyP') g.pause(); else if (c === 'Tab' || c === 'KeyM') { g.pause(); ui.menu.open('map'); } else if (c === 'KeyR') ui.retry(); else if (c === 'KeyG') g.setMarker(); else if (c === 'KeyC') { if (g.spear.can(g.sk)) g.stab(); else g.fishing?.press(g.sk); } else if (c === 'KeyB') ui.hud.drawer(); else if (c === 'KeyV') ui.replayNow();
    else if (c === 'KeyF') this.hop = true; else if (c === 'KeyH') this.ride = true; else if (c === 'Space' && ui.mode === 'foot') this.jump = true; else if (c === 'Space') this.spaced = true; else if (MOVE[c]) { this.press.set(c, 0); if (!this.air) this._chord(MOVE[c]); }
  }
  _up(e) {
    const c = e.code; this.held.delete(c);
    if (c === 'Space') { if (this.spaced && !this.air && this.ui.g.state === 'play') { if (this.chord) this._resolve(); else this._go('D', 'U'); } this.spaced = false; }
    if (this.press.has(c)) { const t = this.press.get(c); this.press.delete(c); if (this.air && t < 0.15) this._chord(MOVE[c]); }     // in the air a tap is a late flip, a hold is a grab
  }
  _chord(k) { if (!this.chord) { this.wait = WINDOW; this.big = this.has('ShiftLeft', 'ShiftRight'); } if (!this.chord.includes(k)) this.chord = [...this.chord + k].sort().join(''); if (this.chord.length > 1) this.wait = Math.min(this.wait, 0.001); }
  _resolve() { const m = (this.big && FLICKS['^' + this.chord[0]]) || FLICKS[this.chord] || ['D', 'U']; this.chord = ''; if (!this.air) for (const k of this.press.keys()) this.press.set(k, -1); this._go(...m); }
  _go(load, dir) { if (this.held.has('KeyQ')) { load = load.replace('D', 'U'); dir = dir.replace('U', 'D'); } this.flick = { load, dir, power: 0.8 }; this.spaced = false; }

  tick(dt, air) {
    const o = this.out, f = (...c) => (this.has(...c) ? 1 : 0), landed = this.air && !air; this.air = air; if (landed) this.press.clear();
    if (this.chord && (this.wait -= dt) <= 0) this._resolve();
    o.steer = f('KeyD', 'ArrowRight') - f('KeyA', 'ArrowLeft'); o.drive = f('KeyW', 'ArrowUp') - f('KeyS', 'ArrowDown');
    o.lift = f('Space', 'KeyE') - f('ShiftLeft', 'ShiftRight', 'KeyQ');
    // crouch, manual, grabs and grinds all go through the same virtual thumb
    let on = f('KeyE'), x = 0, y = 0; for (const [c, t] of this.press) { if (t < 0) continue; this.press.set(c, t + dt); if (on || (air && t > 0.15)) { on = 1; if (c === 'KeyJ') x -= 1; if (c === 'KeyL') x += 1; if (c === 'KeyI') y += 1; if (c === 'KeyK') y -= 1; } }
    if (this.spaced && !air) { on = 1; x = 0; y = -1; }
    o.held = on && o.on ? o.held + dt : 0; o.on = !!on; o.x = x; o.y = y;
  }
}

/** Shown on the controls page. */
export const KEY_HELP = [['W A S D', 'push, steer, brake (arrows work too)'], ['Space', 'hold to crouch, let go to ollie'], ['J / L', 'kickflip, heelflip'], ['K / I', 'shove-it, frontside shove-it'], ['J+K / I+L', 'varial kickflip, varial heelflip'], ['I+J / K+L', 'hardflip, inward heelflip'], ['Shift + J K L I', 'the 360 versions'], ['Q + trick', 'pop off the nose'], ['E', 'manual, grab, 50-50'], ['Hold J K L I in the air', 'other grabs and grinds'], ['R / G', 'back to marker, set marker'], ['F', 'get off and walk, or back on (Space jumps)'], ['H', 'get on a horse or into a car or helicopter next to you, or out'], ['In a car', 'W A S D to drive, Space to hop'], ['In a helicopter', 'Space up, Shift down, W A S D to fly, F to get out'], ['In the water', 'W A S D to swim, Space for a big stroke, F to go back to land'], ['B / V', 'pocket ramps, replay'], ['M / Esc', 'map, pause'], ['Mouse drag', 'look around']];
export const PAD_HELP = [['Left stick', 'steer, up to push, down to brake'], ['Triggers', 'right pushes, left brakes'], ['Right stick', 'pull down, flick up: same tricks as the thumb'], ['A', 'hold to crouch, let go to ollie'], ['B', 'manual, grab, 50-50'], ['LB', 'get off and walk, or back on (A jumps)'], ['RB', 'take the horse, car or helicopter next to you'], ['In a helicopter', 'RT up, LT down, LB gets out'], ['X / Y', 'back to marker, set marker'], ['Start / Back', 'pause, replay']];
