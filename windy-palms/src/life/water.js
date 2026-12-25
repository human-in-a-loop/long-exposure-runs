// Things that float: the river tour boat, sails out on the lake and a few kayaks.
import { WATER_Y } from '../world/layout.js';
import { rng } from '../core/math.js';
import { LAMP, GLASS, DARK } from './shape.js';
import { WAKE } from './decals.js';

const SHIRTS = [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x5a6fd8, 0xff7f3b, 0xf6f1e6, 0xa6d13f], SKINS = [0xe8b48c, 0xb87650, 0x7a4b34, 0xd49a72];
const hull = (s, st, k = 0.06) => s.body(st, { r: k, rb: 0.3, k: 2 });

function tourBoat(s) {
  s.with({ c: 0xf8efdc, gloss: 0.5 }, () => hull(s, [[-6.6, 1.5, -0.5, 1.0, 1.7], [-6, 1.8, -0.7, 1.0, 2.0], [2.5, 1.85, -0.7, 1.05, 2.05], [5, 1.2, -0.6, 1.2, 1.6], [6.6, 0.3, -0.3, 1.42, 0.55], [7.1, 0.06, 0.3, 1.5, 0.1]]));
  s.with({ c: 0xee6f5a, gloss: 0.5 }, () => s.body([[-6.72, 1.6, 0.72, 0.98, 1.72], [-6, 1.98, 0.72, 0.98, 2.08], [2.5, 2.0, 0.76, 1.02, 2.1], [5, 1.5, 0.9, 1.18, 1.66], [6.7, 0.5, 1.1, 1.38, 0.6]], { r: 0.03 })); s.with({ c: 0xb98456, gloss: 0.2 }, () => s.poly([[1.7, 1.07, -5.9], [-1.7, 1.07, -5.9], [-1.8, 1.11, 2.5], [-1.2, 1.24, 4.9], [1.2, 1.24, 4.9], [1.8, 1.11, 2.5]].reverse()));
  s.with({ c: 0x18a79e, gloss: 0.5 }, () => s.body([[1.6, 1.1, 1.0, 2.5, 1.0], [2.9, 1.1, 1.0, 2.5, 0.95]], { r: 0.12 })); s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { s.poly([[0.86, 1.7, 2.92], [0.8, 2.36, 2.92], [-0.8, 2.36, 2.92], [-0.86, 1.7, 2.92]]); for (const d of [1, -1]) { const p = [[2.7, 1.7], [1.8, 1.7], [1.8, 2.3], [2.7, 2.3]].map(([z, y]) => [d * 1.1, y, z]); s.poly(d > 0 ? p : p.reverse()); } });
  for (let i = 0; i < 8; i++) s.with({ c: i % 2 ? 0xf8efdc : 0xee6f5a, gloss: 0.1 }, () => { const z = -5.8 + i * 0.92; s.box(-1.85, 3.0, z, 1.85, 3.09, z + 0.92, false); }); s.with({ c: 0xf8efdc }, () => { for (const z of [-5.6, -2.2, 1.2]) for (const x of [-1.72, 1.72]) s.box(x - 0.04, 1.0, z - 0.04, x + 0.04, 3.02, z + 0.04); for (const x of [-1.8, 1.8]) s.box(x - 0.03, 1.6, -5.8, x + 0.03, 1.66, 1.4); });
  const R = rng(3); for (let i = 0; i < 6; i++) for (const x of [-1.0, 1.0]) { const z = -5.2 + i * 1.05; s.with({ c: 0xb98456 }, () => s.box(x - 0.55, 1.05, z - 0.42, x + 0.55, 1.4, z - 0.1)); if (R() < 0.8) { const q = x + R.range(-0.2, 0.2); s.with({ c: R.pick(SHIRTS), gloss: 0 }, () => s.at(q, 1.68, z - 0.2, () => s.ball(0.24, 0.33, 0.19, 5, 3))); s.with({ c: R.pick(SKINS), gloss: 0 }, () => s.at(q, 2.12, z - 0.18, () => s.ball(0.14, 0.17, 0.15, 6, 3))); if (R() < 0.5) s.with({ c: R.pick(SHIRTS), gloss: 0 }, () => s.at(q, 2.18, z - 0.18, () => s.cyl(0, 0.12, 0.23, 0.1, 6))); } }
  s.with({ c: 0xffd98a, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 8; i++) for (const x of [-1.84, 1.84]) s.at(x, 2.95, -5.5 + i * 0.95, () => s.ball(0.07, 0.07, 0.07, 4, 2)); });
}
function sailBoat(s, a, b) {
  s.with({ c: 0xf8efdc, gloss: 0.6 }, () => hull(s, [[-2.8, 0.7, -0.2, 0.55, 0.85], [-1, 0.95, -0.35, 0.55, 1.1], [1, 0.8, -0.3, 0.6, 1.0], [2.6, 0.2, -0.1, 0.72, 0.35], [3.2, 0.04, 0.3, 0.8, 0.06]])); s.with({ c: a, gloss: 0.4 }, () => s.box(-0.9, 0.3, -2.7, 0.9, 0.38, 0.4)); s.with({ c: 0x9c7048 }, () => { s.cyl(0.4, 8.6, 0.06, 0.04, 6); s.rod([0, 1.3, 0], [0, 1.25, -2.9], 0.05); });
  const cloth = (c, p) => s.with({ c, gloss: 0, ao: 0.95 }, () => s.leaf(p)); cloth(a, [[0, 1.4, -0.1], [0.32, 3.6, -1.1], [0, 8.4, -0.1]]); cloth(b, [[0, 1.4, -0.1], [0.3, 1.45, -1.6], [0.32, 3.6, -1.1]]); cloth(a, [[0.3, 1.45, -1.6], [0, 1.4, -2.85], [0.32, 3.6, -1.1]]); cloth(b, [[0.32, 3.6, -1.1], [0, 1.4, -2.85], [0, 8.4, -0.1]]); cloth(b, [[0, 1.0, 3.0], [0, 7.4, 0.1], [0.3, 1.5, 0.4]]);
  s.with({ c: 0x5a6fd8, gloss: 0 }, () => s.at(0.4, 0.95, -1.9, () => s.ball(0.25, 0.36, 0.2, 6, 4))); s.with({ c: 0xb87650, gloss: 0 }, () => s.at(0.4, 1.42, -1.9, () => s.ball(0.15, 0.17, 0.15, 6, 4)));
}
function kayak(s, c, shirt, skin) {
  s.with({ c, gloss: 0.6 }, () => s.body([[-2.0, 0.03, 0.12, 0.26], [-1.4, 0.2, -0.04, 0.24], [0, 0.36, -0.1, 0.22], [1.4, 0.2, -0.04, 0.25], [2.0, 0.03, 0.14, 0.3]], { r: 0.08 })); s.with(DARK, () => s.at(0, 0.225, -0.1, () => s.cyl(0, 0.01, 0.26, 0.26, 8)));
  s.with({ c: shirt, gloss: 0 }, () => s.at(0, 0.5, -0.1, () => s.ball(0.23, 0.34, 0.18, 7, 5))); s.with({ c: skin, gloss: 0 }, () => s.at(0, 0.97, -0.08, () => s.ball(0.14, 0.17, 0.15, 7, 5))); s.with({ c, gloss: 0.2 }, () => s.at(0, 1.03, -0.08, () => s.cyl(0, 0.13, 0.16, 0.08, 7)));
}
function paddle(s, c, skin) { s.with({ c: 0x4a4652 }, () => s.box(-1.05, -0.02, -0.02, 1.05, 0.02, 0.02)); s.with({ c, gloss: 0.3 }, () => { for (const d of [1, -1]) s.box(d > 0 ? 0.95 : -1.35, -0.09, -0.015, d > 0 ? 1.35 : -0.95, 0.09, 0.015); }); s.with({ c: skin, gloss: 0 }, () => { for (const x of [-0.36, 0.36]) s.rod([x, 0, 0], [x * 0.62, 0.02, -0.34], 0.05); }); }

/** Closed way of two straights and two half circles along x: sets _q = [x, z, yaw]. */
function oval(o, s) {
  const run = o.x1 - o.x0, arc = Math.PI * o.r, L = 2 * (run + arc); s = ((s % L) + L) % L;
  if (s < run) { _q[0] = o.x0 + s; _q[1] = o.z + o.r; _q[2] = Math.PI / 2; } else if ((s -= run) < arc) { const a = s / o.r; _q[0] = o.x1 + o.r * Math.sin(a); _q[1] = o.z + o.r * Math.cos(a); _q[2] = Math.PI / 2 + a; } else if ((s -= arc) < run) { _q[0] = o.x1 - s; _q[1] = o.z - o.r; _q[2] = -Math.PI / 2; } else { const a = (s - run) / o.r; _q[0] = o.x0 - o.r * Math.sin(a); _q[1] = o.z - o.r * Math.cos(a); _q[2] = -Math.PI / 2 + a; }
}
const _q = [0, 0, 0];

export class Boats {
  constructor(rig) {
    this.rig = rig;
    // the river between the bridge piers is 34 m wide; every way keeps to the middle 26 m
    this.list = [
      { way: { x0: -385, x1: 168, z: 0, r: 7.5 }, s: 560, v: 3.4, body: rig.piece(tourBoat), bob: 0.05, wake: [4.2, 9, 1.1], box: { x: 0, y: 0, z: 0, hx: 2, hy: 1.9, hz: 6.6, yaw: 0, vx: 0, vz: 0, kind: 'boat', ref: null, horn: 0 }, top: 1.4 },
      { way: { x0: -505, x1: -455, z: 60, r: 60 }, s: 40, v: 3, body: rig.piece((s) => sailBoat(s, 0xee6f5a, 0xf8efdc)), bob: 0.12, lean: 0.12, wake: [1.4, 4, 0.4] }, { way: { x0: -560, x1: -470, z: -30, r: 80 }, s: 330, v: 3.6, body: rig.piece((s) => sailBoat(s, 0x25c0b7, 0xf2ac2e)), bob: 0.12, lean: -0.1, wake: [1.4, 4, 0.4] },
      ...[[{ x0: -190, x1: -60, z: 0, r: 13 }, 0xff7f3b, 0x5a6fd8, SKINS[1], 30], [{ x0: 20, x1: 120, z: 0, r: 13 }, 0xf2ac2e, 0xff4f8b, SKINS[0], 160], [{ x0: -412, x1: -392, z: -70, r: 16 }, 0x25c0b7, 0xf6f1e6, SKINS[2], 60]].map(([way, c, shirt, skin, s]) => ({ way, s, v: 1.5, body: rig.piece((q) => kayak(q, c, shirt, skin)), paddle: rig.piece((q) => paddle(q, c, skin)), bob: 0.05, wake: [0.9, 2.4, 0.6] })),
    ]; for (const b of this.list) { Object.assign(b, { x: 0, y: WATER_Y, z: 0, yaw: 0, push: 0 }); if (b.box) b.box.ref = b; }
  }
  update(dt, t) {
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i], L = 2 * (b.way.x1 - b.way.x0 + Math.PI * b.way.r); b.s = (b.s + b.v * dt) % L; oval(b.way, b.s); b.x = _q[0]; b.z = _q[1]; b.yaw = _q[2]; const p = t * 0.9 + i * 1.7; b.y = WATER_Y + Math.sin(p) * b.bob;
      this.rig.pose(b.body, b.x, b.y, b.z, b.yaw, Math.sin(p * 1.13) * b.bob * 0.3, (b.lean || 0) + Math.sin(p * 0.8 + 1) * b.bob * 0.5);
      if (b.paddle) { const q = t * 2.4 + i, s = Math.sin(b.yaw), c = Math.cos(b.yaw); this.rig.pose(b.paddle, b.x + s * 0.32, b.y + 0.62, b.z + c * 0.32, b.yaw + Math.cos(q) * 0.45, 0, Math.sin(q) * 0.5); }
      if (b.box) { const o = b.box; o.x = b.x; o.y = b.y + b.top; o.z = b.z; o.yaw = b.yaw; o.vx = Math.sin(b.yaw) * b.v; o.vz = Math.cos(b.yaw) * b.v; }
    }
  }
  seen(seen) { for (const b of this.list) if (seen(b.x, b.z, 9)) return true; return false; }
  decals(put, seen) { for (const b of this.list) { const [w, l, a] = b.wake, k = l + 0.5; if (seen(b.x, b.z, l * 2)) put(b.x - Math.sin(b.yaw) * k, WATER_Y + 0.05, b.z - Math.cos(b.yaw) * k, b.yaw, w, l * 1.35, a, WAKE); } }
  glows(put) { const b = this.list[0], s = Math.sin(b.yaw), c = Math.cos(b.yaw); for (let i = 0; i < 5; i++) for (const d of [1.84, -1.84]) { const z = -5.4 + i * 1.6; put(b.x + s * z + c * d, b.y + 2.95, b.z + c * z - s * d, 0xffc878, 0.7); } }
}
