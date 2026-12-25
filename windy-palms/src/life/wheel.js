// The turning part of the Ferris wheel on Pacifigan Pier. city.js draws the legs it hangs between.
import { WHEEL } from '../world/layout.js';
import { TAU } from '../core/math.js';
import { LAMP } from './shape.js';

const { x: X, y: Y, z: Z, r: R, cabins: N } = WHEEL, SPEED = 0.075, SIDE = 1.12;
const COLORS = [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x5a6fd8, 0xff7f3b, 0xa6d13f, 0xb58ae0];

export class Wheel {
  constructor(rig) {
    this.rig = rig; this.a = 0;
    this.rim = rig.piece((s) => {
      const pt = (r, a, x) => [x, r * Math.sin(a), r * Math.cos(a)], M = 42;
      const hoop = (r, x, w) => { const rings = Array.from({ length: M + 1 }, (_, i) => { const a = TAU * i / M; return [pt(r + w, a, x - w), pt(r + w, a, x + w), pt(r - w, a, x + w), pt(r - w, a, x - w)]; }); s.loft(rings, { caps: false }); };
      s.with({ c: 0xf6f1e6, gloss: 0.5 }, () => { hoop(R, SIDE, 0.17); hoop(R, -SIDE, 0.17); }); s.with({ c: 0x25c0b7, gloss: 0.5 }, () => { hoop(R - 2, SIDE, 0.1); hoop(R - 2, -SIDE, 0.1); });
      for (let i = 0; i < N; i++) { const a = TAU * i / N, b = TAU * (i + 0.5) / N, c = { c: i % 2 ? 0xee6f5a : 0xf6f1e6, gloss: 0.4 }; for (const x of [-SIDE, SIDE]) { s.with(c, () => s.rod(pt(0.8, a, x), pt(R, a, x), 0.075)); s.with({ c: 0x25c0b7 }, () => { s.rod(pt(R - 2, a, x), pt(R, b, x), 0.05); s.rod(pt(R, b, x), pt(R - 2, a + TAU / N, x), 0.05); }); } s.with({ c: 0x25c0b7 }, () => s.rod(pt(R, a, -SIDE), pt(R, a, SIDE), 0.07)); }
      s.with({ c: 0xee6f5a, gloss: 0.6 }, () => s.at(0, 0, 0, { roll: -Math.PI / 2 }, () => { s.cyl(-1.3, 1.3, 1.0, 1.0, 14); })); s.with({ c: 0xffd98a, lamp: LAMP.ALWAYS }, () => { for (const d of [1, -1]) s.at(d * 1.31, 0, 0, () => { const p = Array.from({ length: 14 }, (_, i) => { const a = TAU * i / 14, r = i % 2 ? 0.34 : 0.86; return [0, r * Math.sin(a), r * Math.cos(a)]; }), q = d > 0 ? p.reverse() : p; q.forEach((v, i) => s.tri([0, 0, 0], v, q[(i + 1) % 14])); }); });
      for (let i = 0; i < N * 4; i++) { const a = TAU * (i + 0.5) / (N * 4); s.with({ c: COLORS[i % 7], lamp: LAMP.BULB }, () => { for (const d of [1, -1]) { const x = d * (SIDE + 0.2), q = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([u, v]) => pt(R + v * 0.17, a + u * 0.0105, x)); s.poly(d > 0 ? q.reverse() : q); } }); }
    });
    this.cabins = Array.from({ length: N }, (_, i) => rig.piece((s) => {
      const c = COLORS[i % 7], T = (y, r) => Array.from({ length: 8 }, (_, k) => { const a = -TAU * k / 8; return [r * 0.92 * Math.cos(a), y, r * Math.sin(a)]; }), skin = (st) => { for (let j = 0; j < st.length - 1; j++) { const A = T(...st[j]), B = T(...st[j + 1]); for (let k = 0; k < 8; k++) s.quad(A[k], A[(k + 1) % 8], B[(k + 1) % 8], B[k]); } };
      s.with({ c, gloss: 0.6 }, () => { skin([[-2.75, 0.3], [-2.62, 0.72], [-2.2, 0.94], [-1.72, 0.98]]); skin([[-0.86, 1.06], [-0.6, 0.86], [-0.34, 0.45], [-0.26, 0.02]]); }); s.with({ c: 0xf6f1e6, gloss: 0.5 }, () => { skin([[-1.72, 1.0], [-1.6, 1.0]]); s.poly(T(-1.6, 1.0)); s.poly(T(-0.86, 1.06).reverse()); for (const q of [0.4, 2.0, 3.54, 5.1]) s.rod([Math.cos(q) * 0.82, -1.65, Math.sin(q) * 0.86], [Math.cos(q) * 0.84, -0.84, Math.sin(q) * 0.88], 0.04); s.rod([-SIDE, -0.27, 0], [SIDE, -0.27, 0], 0.05); for (const x of [-SIDE, SIDE]) s.rod([x, -0.3, 0], [x, 0.05, 0], 0.035); });
      if (i % 3 !== 1) for (const [q, hue, skinC] of [[0.35, 0x5a6fd8, 0xb87650], [-0.35, 0xf2ac2e, 0xe8b48c]]) { s.with({ c: hue, gloss: 0 }, () => s.at(0, -1.52, q, () => s.ball(0.22, 0.26, 0.2, 5, 3))); s.with({ c: skinC, gloss: 0 }, () => s.at(0, -1.16, q, () => s.ball(0.14, 0.16, 0.14, 6, 3))); }
    }));
  }
  update(dt, t) { this.a = (this.a + SPEED * dt) % TAU; this.rig.pose(this.rim, X, Y, Z, 0, -this.a); for (let i = 0; i < N; i++) { const a = this.a + TAU * i / N; this.rig.pose(this.cabins[i], X, Y + Math.sin(a) * R, Z + Math.cos(a) * R, 0, Math.sin(t * 1.3 + i * 2.1) * 0.05); } }
  /** Coloured halos on the rim after dark. */
  glows(put) { for (let i = 0; i < 28; i++) { const a = this.a + TAU * (i + 0.5) / 28; put(X + SIDE + 0.3, Y + Math.sin(a) * R, Z + Math.cos(a) * R, COLORS[i % 7], 1.15); } put(X + 1.6, Y, Z, 0xffd98a, 3); }
}
