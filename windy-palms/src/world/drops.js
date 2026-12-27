// Pocket ramps: small obstacles the player can put down anywhere flat enough. Each is its own little collision world.
import { Builder } from './kit.js';
import { MAT, PAL } from './materials.js';
import { CollisionWorld } from '../core/collision.js';
import { DEG } from '../core/math.js';

const paint = (c) => ({ c, mat: MAT.PAINT });
/** Origin is the near edge, +Z leads away from the skater. len and w are the footprint used to test for room. */
export const DROPS = [
  { id: 'kicker', name: 'Kicker', w: 2.4, len: 2.6, build: (b) => b.kicker({ w: 2.4, h: 0.8, angle: 30, style: paint(PAL.tangerine) }) },
  { id: 'big', name: 'Big Kicker', w: 3.4, len: 4.6, build: (b) => b.kicker({ w: 3.4, h: 1.7, angle: 38, style: paint(PAL.hotPink) }) },
  { id: 'rail', name: 'Flat Rail', w: 0.8, len: 6, build: (b) => b.rail([[0, 0.42, 0], [0, 0.42, 6]], { c: PAL.turquoise, posts: 2, r: 0.04 }) },
  { id: 'kink', name: 'Rainbow Rail', w: 0.8, len: 6.4, build: (b) => b.rail(Array.from({ length: 13 }, (_, i) => [0, 0.3 + Math.sin(i / 12 * Math.PI) * 0.75, i / 12 * 6.4]), { c: PAL.mustard, posts: 1.6, r: 0.04 }) },
  { id: 'box', name: 'Ledge', w: 0.9, len: 4, build: (b) => b.ledge({ w: 0.9, h: 0.42, len: 4, style: { c: PAL.concrete, mat: MAT.CONCRETE } }) },
  { id: 'pad', name: 'Manual Pad', w: 2.2, len: 5, build: (b) => b.ledge({ w: 2.2, h: 0.2, len: 5, grind: 'xX', style: paint(PAL.cobalt) }) },
  { id: 'quarter', name: 'Quarter Pipe', w: 5, len: 3.6, build: (b) => b.quarter({ w: 5, R: 2.3, h: 1.8, deck: 1.2, style: { c: PAL.woodPly, mat: MAT.PAINT } }) },
  { id: 'spine', name: 'Spine', w: 4.4, len: 3.8, build: (b) => b.spine({ w: 4.4, R: 2, h: 1.25, style: paint(PAL.lime) }) },
];
const MAX = 8;

export class Drops {
  /** world: the main CollisionWorld; edges: the builder's own grind lines; draw(chunks) must return a function that removes them. */
  constructor(world, edges, draw) { this.w = world; this.base = edges; this.draw = draw; this.items = []; this.more = () => []; }
  get count() { return this.items.length; }

  /** Put `id` down `gap` metres in front of p, facing yaw (radians). Returns the item or null when there is no room. */
  put(id, p, yaw, gap = 5) {
    const D = DROPS.find((d) => d.id === id); if (!D) return null; const s = Math.sin(yaw), c = Math.cos(yaw), at = (x, z) => [p[0] + s * (gap + z) + c * x, p[2] + c * (gap + z) - s * x], h = [];
    for (const x of [-D.w / 2, 0, D.w / 2]) for (const z of [-0.4, D.len / 2, D.len]) { const [X, Z] = at(x, z); if (!this.w.raycast(X, p[1] + 2.2, Z, 0, -1, 0, 6, _h) || _h.ny < 0.8) return null; h.push(_h.y); }
    // the ground may slope, but it must be one flat plane without steps
    const near = (h[0] + h[3] + h[6]) / 3, far = (h[2] + h[5] + h[8]) / 3, left = (h[6] + h[7] + h[8]) / 3, right = (h[0] + h[1] + h[2]) / 3;
    const pz = (far - near) / (D.len + 0.4), px = (left - right) / D.w, mid = h.reduce((a, q) => a + q) / 9; if (Math.abs(pz) > 0.45 || Math.abs(px) > 0.3) return null;
    const zs = [-0.4, D.len / 2, D.len], zm = (zs[0] + zs[1] + zs[2]) / 3, on = (x, z) => mid + px * x + pz * (z - zm);
    for (let i = 0; i < 9; i++) if (Math.abs(h[i] - on((Math.floor(i / 3) - 1) * D.w / 2, zs[i % 3])) > 0.16) return null;
    // nothing solid between the skater and the far end, at shin and chest height (rays cannot see a wall from inside it)
    for (const x of [-D.w / 2, 0, D.w / 2]) for (const up of [0.35, 1.4]) { const [X, Z] = at(x, D.len + 0.6), dx = X - p[0], dy = on(x, D.len + 0.6) - p[1], dz = Z - p[2], l = Math.hypot(dx, dy, dz); if (this.w.raycast(p[0], p[1] + up, p[2], dx / l, dy / l, dz / l, l, _h)) return null; }
    const b = new Builder(), [X, Z] = at(0, 0); b.at(X, on(0, 0), Z, yaw / DEG, () => b.tilt(-Math.atan(pz) / DEG, Math.atan(px) / DEG, () => D.build(b)));
    if (this.items.length >= MAX) this._remove(this.items.shift());
    const w = new CollisionWorld(); w.setGeometry(b.collision()); this.w.extra.push(w); const it = { id, w, edges: b.edges, undraw: this.draw(b.chunks(400, 400)) }; this.items.push(it); this._edges(); return it;
  }
  _remove(it) { this.w.extra.splice(this.w.extra.indexOf(it.w), 1); it.undraw(); }
  // base lines stay first and in order, so a grind already under way keeps valid neighbours
  _edges() { this.w.setEdges([...this.base, ...this.more(), ...this.items.flatMap((i) => i.edges)]); }
  clear() { for (const it of this.items) this._remove(it); this.items = []; this._edges(); }
}
const _h = {};
