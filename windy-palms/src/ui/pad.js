// Gamepad. The right stick goes through the same flick reader as a thumb on glass.
import { FlickPad, RADIUS } from './flick.js';
import { steerCurve, driveFrom } from './stick.js';

const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, BACK = 8, START = 9;
export class Pad {
  constructor(ui) { this.ui = ui; this.fp = new FlickPad({ fixed: true }); this.fp.start(0, 0, 0); this.out = { steer: 0, drive: 0, on: false, x: 0, y: 0, held: 0 }; this.was = []; this.flick = null; this.upTap = false; addEventListener('gamepadconnected', () => { this.live = true; }); }
  take() { const f = this.flick || this.fp.take(); this.flick = null; return f; }
  release() { this.fp.start(0, 0, performance.now()); this.fp.flick = null; this.crouch = false; }
  _get() { if (!this.live) return null; try { for (const p of navigator.getGamepads()) if (p?.connected && p.axes.length >= 4) return p; } catch { this.live = false; } return null; }

  /** Buttons that work in every state; called once a frame. */
  poll() {
    const p = this._get(); this.p = p; if (!p) return; const b = p.buttons, g = this.ui.g; this.edge = b.map((q, i) => q.pressed && !this.was[i]); this.was = b.map((q) => q.pressed);
    if (this.edge.some(Boolean) || Math.abs(p.axes[0]) + Math.abs(p.axes[1]) > 0.6) this.ui.using('pad'); if (this.edge.some(Boolean) && this.ui.mode === 'bail') this.upTap = true;
    if (g.state === 'title') { if (this.edge[A] || this.edge[START]) this.ui.begin(); } else if (g.state === 'pause') { if (this.edge[START] || this.edge[B]) this.ui.resume(); } else if (g.state === 'replay') { if (this.edge[B] || this.edge[BACK] || this.edge[START]) g.stopReplay(); else if (this.edge[A]) g.replaySet({ playing: !g.replay.playing }); }
    else if (g.state === 'play') { if (this.edge[START]) g.pause(); else if (this.edge[RB] && (g.view.near || g.view.mount)) this.ride = true; else if (this.edge[LB] || this.edge[RB]) this.hop = true; else if (this.edge[X]) this.ui.retry(); else if (this.edge[Y]) { if (g.spear.can(g.sk)) g.stab(); else if (g.fishing?.action) g.fishing.press(g.sk); else g.setMarker(); } else if (this.edge[BACK]) this.ui.replayNow(); }
  }
  tick(t, dt, air) {
    const p = this.p, o = this.out; if (!p) { o.steer = o.drive = 0; o.on = false; return; } const ax = p.axes, b = p.buttons, down = b[A]?.pressed;
    o.steer = steerCurve(ax[0]); const trig = (b[RT]?.value > 0.2 ? 1 : 0) - (b[LT]?.value > 0.2 ? 1 : 0); o.drive = trig || (this.d = driveFrom(ax[0], -ax[1], this.d));
    const dead = (x) => (Math.abs(x) < 0.12 ? 0 : x); o.mx = dead(ax[0]); o.my = dead(-ax[1]); o.lift = this.ui.flies || this.ui.sinks ? Math.max(-1, Math.min(1, (b[RT]?.value || 0) - (b[LT]?.value || 0) + (down ? 1 : 0) - (b[B]?.pressed ? 1 : 0) || dead(-ax[3]))) : 0; if (this.ui.mode === 'foot') { this.crouch = false; this.release(); o.on = false; if (this.edge?.[A]) this.jump = true; this.ui.g.cam?.look(-dead(ax[2]) * 2.6 * dt, this.ui.flies ? 0 : dead(ax[3]) * 1.5 * dt); return; }
    this.fp.move(ax[2] * RADIUS, ax[3] * RADIUS, t); this.fp.tick(t, dt, air);
    if (this.crouch && !down && !air) this.flick = { load: 'D', dir: 'U', power: 0.8 }; this.crouch = !!down;
    if (down && !air) { o.held += dt; o.on = true; o.x = 0; o.y = -1; } else if (b[B]?.pressed) { o.held = o.on ? o.held + dt : 0; o.on = true; o.x = this.fp.ox; o.y = this.fp.oy; } else { o.on = this.fp.on; o.x = this.fp.x; o.y = this.fp.y; o.held = this.fp.held; }
  }
}
