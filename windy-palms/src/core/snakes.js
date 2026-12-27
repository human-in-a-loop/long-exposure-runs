// The rattlesnakes of Red Kite Mesa. They keep near their dens and mind their own business; walk or skate up to one and
// it rattles, keep coming and it strikes. Nobody on a horse or in anything gets bitten.
import { ISLES } from '../world/isle.js';
import { rng, wrapPi, damp } from './math.js';

const M = ISLES.find((I) => I.id === 'mesa');
/** Where they live, in the world. */
export const DENS = [[-60, -300], [128, -312], [280, -80], [250, 190], [60, 342], [-222, 236], [-336, -84], [-116, -178], [196, 96], [-44, 262]].map(([x, z]) => [M.x + x, M.z + z]);
const EACH = 3, NEAR = 7, STRIKE = 1.9, FAR = 600;

export class Snakes {
  constructor(world, rand = rng(913)) {
    this.w = world; this.rand = rand; this.events = []; this.t = 0; this._h = {};
    this.list = DENS.flatMap(([hx, hz]) => Array.from({ length: EACH }, () => { const a = rand() * 6.283, r = 2 + rand() * 6, x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r; return { hx, hz, x, z, y: this._ground(x, z, 0), yaw: rand() * 6.283, tx: x, tz: z, wait: rand() * 4, state: 'rest', cool: 0, lunge: 0, raise: 0, amp: 0, ph: rand() * 6.283, size: 0.8 + rand() * 0.6, told: false }; }));
  }
  _ground(x, z, or) { return this.w.raycast(x, 140, z, 0, -1, 0, 170, this._h) ? this._h.y : or; }
  /** sk: the Skater. Returns what happened; the array is reused. */
  update(dt, sk) {
    const ev = this.events; ev.length = 0; if (!(dt > 0)) return ev;
    const p = sk.p; this.t += dt; if (Math.hypot(p[0] - M.x, p[2] - M.z) > FAR) return ev;
    const afoot = sk.mode !== 'bail' && !sk.foot?.horse;
    for (const s of this.list) {
      s.cool -= dt; s.lunge = Math.max(0, s.lunge - dt * 3); const dx = p[0] - s.x, dz = p[2] - s.z, d = Math.hypot(dx, dz), close = d < NEAR && Math.abs(p[1] - s.y) < 3;
      if (close && afoot) {
        s.state = 'rattle'; s.yaw = wrapPi(s.yaw + wrapPi(Math.atan2(dx, dz) - s.yaw) * damp(8, dt)); s.amp += (0.15 - s.amp) * damp(6, dt);
        if (!s.told) { s.told = true; ev.push({ type: 'rattle', p: [s.x, s.y, s.z] }); }
        if (d < STRIKE && Math.abs(p[1] - s.y) < 1.6 && s.cool <= 0) {
          s.cool = 6; s.lunge = 1; const ux = dx / (d || 1), uz = dz / (d || 1);
          sk.v[0] = ux * 6; sk.v[1] = 6.5; sk.v[2] = uz * 6; sk._bail('snake', 8); ev.push({ type: 'snakebite', p: [...p] });
        }
      } else {
        s.state = 'rest'; if (d > NEAR + 4) s.told = false;
        if ((s.wait -= dt) <= 0) { s.wait = 3 + this.rand() * 6; const a = this.rand() * 6.283, r = this.rand() * 8; s.tx = s.hx + Math.cos(a) * r; s.tz = s.hz + Math.sin(a) * r; }
        const tx = s.tx - s.x, tz = s.tz - s.z, far = Math.hypot(tx, tz), go = far > 0.3 ? 1 : 0;
        if (go) { s.yaw = wrapPi(s.yaw + wrapPi(Math.atan2(tx, tz) - s.yaw) * damp(3, dt)); s.x += Math.sin(s.yaw) * 0.7 * dt; s.z += Math.cos(s.yaw) * 0.7 * dt; if (d < 120) s.y = this._ground(s.x, s.z, s.y); }
        s.amp += (go - s.amp) * damp(4, dt);
      }
      s.raise += ((s.state === 'rattle' ? 1 : 0) - s.raise) * damp(7, dt);
    }
    return ev;
  }
}
