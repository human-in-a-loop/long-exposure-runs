// Twenty miles of boardwalk, of which only what is near anybody is ever built. Each stretch is its own little collision
// world, put alongside the main one and taken away again once it is far behind.
import { Builder } from '../world/kit.js';
import { CollisionWorld } from './collision.js';
import { walkSegment, stretch, SEGMENTS } from '../world/boardwalk.js';
import { WALK } from '../world/farsea.js';

const NEAR = 720, FAR = 900;                                    // metres: built inside one, taken down outside the other

export class Boardwalk {
  /** world: the main CollisionWorld; draw(chunks) must return a function that removes them; changed: the grind lines moved. */
  constructor(world, draw = () => () => {}, changed = () => {}) { this.w = world; this.draw = draw; this.changed = changed; this.built = new Map(); }
  /** Metres from (x, z) to stretch k. */
  _away(k, x, z) { const [xa, xb] = stretch(k); return Math.hypot(x > xa ? x - xa : x < xb ? xb - x : 0, z - WALK.z); }
  /** The grind lines of every stretch that stands. */
  edges() { return [...this.built.values()].flatMap((q) => q.edges); }
  _build(k) {
    const b = new Builder(); walkSegment(b, k);
    const w = new CollisionWorld(); w.setGeometry(b.collision()); this.w.extra.push(w); this.built.set(k, { w, edges: b.edges, undraw: this.draw(b.chunks(400, 400)) });
  }
  _drop(k) { const q = this.built.get(k); this.w.extra.splice(this.w.extra.indexOf(q.w), 1); q.undraw(); this.built.delete(k); }
  /** Somebody is at p. One new stretch a call, or all of them at once after a jump there. True when anything changed. */
  update(p, all = false) {
    const x = p[0], z = p[2]; let changed = false;
    for (const k of this.built.keys()) if (this._away(k, x, z) > FAR) { this._drop(k); changed = true; }
    if (Math.abs(z - WALK.z) < NEAR && x < WALK.x0 + NEAR && x > WALK.x1 - NEAR) {
      const mid = Math.floor((WALK.x0 - x) / WALK.seg), span = Math.ceil(NEAR / WALK.seg) + 1;
      // nearest first, so that what is underfoot is never the one still waiting
      for (let d = 0; d <= span; d++) {
        for (const k of d ? [mid - d, mid + d] : [mid]) {
          if (k < 0 || k >= SEGMENTS || this.built.has(k) || this._away(k, x, z) > NEAR) continue;
          this._build(k); changed = true; if (!all) { this.changed(); return true; }
        }
      }
    }
    if (changed) this.changed(); return changed;
  }
  /** Take the whole walk down. */
  clear() { for (const k of [...this.built.keys()]) this._drop(k); this.changed(); }
  /** How far off the nearest standing stretch is. */
  near(x, z) { let best = Infinity; for (const k of this.built.keys()) best = Math.min(best, this._away(k, x, z)); return best; }
}
