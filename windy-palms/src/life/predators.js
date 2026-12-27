// How the hunters look. Where they are and what they want is core/predators.js; this only draws them.
import { Group } from '../../vendor/three.min.js';
import { Shape, Batch, LAMP } from './shape.js';
import { material, SPEC } from './deep.js';
import { shark } from './ocean.js';
import { KIND } from '../core/predators.js';
import { TAU } from '../core/math.js';
import { WATER_Y } from '../world/layout.js';

const WAG = 1, BONE = 0xfff8ea;
const make = (style, fn) => { const s = new Shape(style); fn(s); return s; };
/** A row of teeth along a jaw: n a side, from (x0, y, z0) back to (x1, y, z1). */
const teeth = (s, n, x0, z0, x1, z1, y, h) => s.with({ c: BONE, part: 0 }, () => { for (const e of [1, -1]) for (let i = 0; i < n; i++) { const k = i / Math.max(1, n - 1); s.at(e * (x0 + (x1 - x0) * k), y, z0 + (z1 - z0) * k, () => s.cyl(Math.min(0, h), Math.max(0, h), h > 0 ? 0.035 : 0.003, h > 0 ? 0.003 : 0.035, 4, { caps: false })); } });
const eye = (s, x, y, z, r, c) => s.with({ c, part: 0, lamp: LAMP.ALWAYS }, () => { for (const e of [1, -1]) s.at(e * x, y, z, () => s.ball(r, r, r, 6, 4)); });

const MODELS = {
  grey: () => make({ part: WAG, gloss: 0.6 }, (s) => { shark(0x647482, 0xe2eaf0, 1.75)(s); teeth(s, 4, 0.11, 1.62, 0.2, 1.25, -0.16, -0.09); eye(s, 0.24, 0.05, 1.42, 0.055, 0xfff2b0); }),
  // the big one: near black, scarred, jaws hanging open
  maw: () => make({ part: WAG, gloss: 0.45 }, (s) => {
    shark(0x2c3844, 0xc4ced6, 1.75)(s); s.with({ c: 0x2c3844, part: 0 }, () => s.body([[0.7, 0.3, -0.62, -0.36], [1.35, 0.24, -0.6, -0.42], [1.72, 0.08, -0.55, -0.46]], { r: 0.08 }));
    s.with({ c: 0x7a1f2c, part: 0 }, () => s.body([[0.75, 0.24, -0.4, -0.26], [1.5, 0.16, -0.46, -0.2]], { r: 0.06 }));
    teeth(s, 7, 0.07, 1.66, 0.26, 0.95, -0.2, -0.16); teeth(s, 6, 0.06, 1.62, 0.22, 1.0, -0.47, 0.14);
    s.with({ c: 0xe8d8c8, part: 0 }, () => { s.rod([0.3, 0.3, 0.9], [0.4, -0.02, 0.45], 0.018); s.rod([0.33, 0.28, 1.02], [0.43, -0.04, 0.6], 0.014); });
    eye(s, 0.25, 0.08, 1.38, 0.07, 0xff3020);
  }),
  needle: () => make({ part: WAG, gloss: 0.9 }, (s) => {
    s.with({ c: 0x9fb6c4 }, () => s.body([[-0.8, 0.02, -0.03, 0.03], [-0.3, 0.09, -0.1, 0.1], [0.4, 0.11, -0.11, 0.12], [0.85, 0.06, -0.06, 0.07], [1.25, 0.012, -0.015, 0.012]], { r: 0.06 }));
    s.with({ c: 0x2c6a5a }, () => { s.leaf([[0, 0, -0.75], [0, 0.26, -1.1], [0, -0.26, -1.1]]); s.leaf([[0, 0.1, -0.2], [0, 0.26, -0.5], [0, 0.08, -0.45]]); for (let i = 0; i < 6; i++) s.at(0, 0.1, -0.35 + i * 0.17, () => s.ball(0.03, 0.03, 0.06, 4, 3)); });
    teeth(s, 6, 0.012, 1.2, 0.05, 0.8, -0.04, -0.05); eye(s, 0.075, 0.035, 0.78, 0.032, 0xffc040);
  }),
  eel: () => make({ part: WAG, gloss: 0.7 }, (s) => {
    const n = 18; for (let i = 0; i < n; i++) { const z = -3.4 + i * 0.24, k = 0.3 + 0.7 * Math.min(1, i / (n * 0.6)); s.with({ c: i % 3 ? 0x5f7a32 : 0x39521f }, () => s.at(0, Math.sin(i * 0.5) * 0.06, z, () => s.ball(0.2 * k, 0.26 * k, 0.24, 8, 5))); }
    s.with({ c: 0x54702c, part: 0 }, () => { s.body([[0.7, 0.24, -0.16, 0.3], [1.25, 0.2, -0.1, 0.22], [1.7, 0.08, -0.04, 0.1]], { r: 0.1 }); s.body([[0.75, 0.2, -0.4, -0.24], [1.55, 0.07, -0.42, -0.34]], { r: 0.06 }); });
    s.with({ c: 0xc9b840 }, () => s.leaf([[0, 0.24, -1.2], [0, 0.46, -0.3], [0, 0.26, 0.5]]));
    teeth(s, 5, 0.05, 1.58, 0.15, 1.0, -0.06, -0.14); teeth(s, 4, 0.04, 1.48, 0.13, 1.0, -0.34, 0.11); eye(s, 0.19, 0.13, 1.25, 0.055, 0xffe23a);
  }),
};
const MOST = { grey: 40, maw: 6, needle: 24, eel: 10 }, LEN = { grey: 3.6, maw: 3.6, needle: 1.8, eel: 4.5 }, BEAT = { grey: 3, maw: 2.2, needle: 8, eel: 3.5 };

export class PredatorView {
  constructor(scene) {
    this.group = new Group(); this.group.visible = false; this.batch = {}; this.t = 0;
    const mat = material(); for (const id in MODELS) { const b = new Batch(MODELS[id]().geometry(50), mat, MOST[id], SPEC); this.batch[id] = b; this.group.add(b.mesh); }
    scene?.add(this.group);
  }
  /** eye: where we look from. list: the hunters. */
  update(dt, eye, list) {
    this.t += dt; this.group.visible = eye.y < WATER_Y + 40; if (!this.group.visible) return;
    const n = { grey: 0, maw: 0, needle: 0, eel: 0 };
    for (const q of list) {
      const far = q.kind === 'maw' ? 300 : 190; if (Math.abs(q.x - eye.x) > far || Math.abs(q.z - eye.z) > far) continue;
      const B = this.batch[q.kind], j = n[q.kind]; if (j >= B.max) continue; n[q.kind]++;
      const i = j * 4, D = B.data, K = KIND[q.kind], cy = Math.cos(q.yaw / 2), sy = Math.sin(q.yaw / 2), cx = Math.cos(-q.pitch / 2), sx = Math.sin(-q.pitch / 2), eager = q.state === 'charge' ? 2 : 1;
      D.iPos[i] = q.x; D.iPos[i + 1] = q.y; D.iPos[i + 2] = q.z; D.iPos[i + 3] = K.size; D.iTurn[i] = cy * sx; D.iTurn[i + 1] = sy * cx; D.iTurn[i + 2] = -sy * sx; D.iTurn[i + 3] = cy * cx;
      q.beat = ((q.beat || j) + dt * BEAT[q.kind] * eager) % (TAU * 64); D.iWag[j * 2] = q.beat; D.iWag[j * 2 + 1] = LEN[q.kind];
    }
    for (const k in n) this.batch[k].flush(n[k]);
  }
}
