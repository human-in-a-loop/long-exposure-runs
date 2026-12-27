// What else is up on the roofs beside the wing, the rod and the rocket suit: a pair of bounce boots, a cannon that fires
// you at an island, and a box of fireworks. Walk up to one to use it (the cannon wants you to stand in it a moment).
import { set, copy, v3 } from './math.js';

export const BOOTS = 90;                          // seconds a pair of bounce boots lasts
const UP = 80, PAINT = [0xff4f8b, 0x25c0b7, 0xf2ac2e, 0x7a5cff, 0x9fe06a, 0xff7f3b];
/** Where each roof's cannon points, in the order of the pads: outwards, so that no taller roof is in the way. */
export const AIM = ['moss', 'glim', 'frost', 'mesa', 'ember'];
export const roofs = (pads, isles) => pads.map((q, i) => {
  const [x, y, z] = q.p, r = q.r, I = isles.find((J) => J.id === AIM[i % AIM.length]) || isles[i % isles.length];
  return { name: q.name, boots: [x - 2.6, y, z + r - 3.4], cannon: [x + 2.8, y, z - r + 3.2], box: [x - r + 3.4, y, z + 4.4], aim: I, yaw: Math.atan2(I.x - x, I.z - z) };
});
const near = (p, q, r) => (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2 < r * r && Math.abs(p[1] - q[1]) < 1.5;

export class Gear {
  constructor(pads, isles) { this.list = roofs(pads, isles); this.wait = 0; this.armed = true; this.show = null; }
  /** s: the Skater. What happens is emitted on it, so it reaches the screen and the speakers like everything else. */
  step(dt, s) {
    if (this.show) this._show(dt, s);
    const o = s.foot, on = s.mode === 'ground' || s.mode === 'foot' && o && !o.horse && !(o.air > 0); let inside = false;
    if (on) for (const R of this.list) {
      if (!(s.boots > BOOTS - 8) && near(s.p, R.boots, 1.2)) { s.boots = BOOTS; s.emit('boots', { p: v3(...R.boots) }); }
      if (near(s.p, R.cannon, 1.4)) { inside = true; this.wait += dt; if (this.armed && this.wait > 0.7) { this.armed = false; this._fire(s, R); return; } }
      if (!this.show && near(s.p, R.box, 1.3)) { this.show = { p: R.box, t: 0, next: 0.3, k: 0 }; s.emit('fireworks', { p: v3(...R.box) }); }
    }
    if (!inside) { this.wait = 0; this.armed = true; }
  }
  _fire(s, R) {
    const I = R.aim, [x, y, z] = R.cannon, dx = I.x - x, dz = I.z - z, d = Math.hypot(dx, dz) || 1, vh = Math.max(60, Math.min(190, d / 13));
    copy(s.p, [x, y + 1.2, z]); set(s.f, dx / d, 0, dz / d);
    if (!s.fling(dx / d * vh, (y < 250 ? UP + 18 : UP) + Math.max(0, d - 2000) / 55, dz / d * vh)) return;     // the lower roofs and the far islands need the extra charge
    s.shot = { x: I.x, z: I.z, r: I.r * 0.45, vh, t: 0, name: I.name }; s.emit('cannon', { p: v3(x, y + 1.2, z), name: I.name });
  }
  _show(dt, s) {
    const S = this.show; S.t += dt; S.next -= dt;
    if (S.next <= 0 && S.t < 12) {
      S.next = 0.25 + (S.k * 0.37) % 0.45; S.k++; const a = S.k * 2.4, r = 8 + S.k * 7 % 22;
      s.emit('skyburst', { p: v3(S.p[0] + Math.cos(a) * r, S.p[1] + 14 + S.k * 13 % 26, S.p[2] + Math.sin(a) * r), color: PAINT[S.k % PAINT.length] });
    }
    if (S.t > 20) this.show = null;
  }
}
