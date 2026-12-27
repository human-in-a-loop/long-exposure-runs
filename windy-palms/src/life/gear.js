// The models for core/gear.js: bounce boots on a plinth, a striped cannon leaning towards its island, a crate of rockets.
import { Shape, shapeMaterial, Batch, CHROME, DARK } from './shape.js';
import { quatFromFrame } from '../core/math.js';

const HEAD = /* glsl */`in vec4 iPos, iTurn; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const BODY = /* glsl */`{ if (part.z > 5.5) vEmit = vDye.rgb * (.25 + .8 * uNight); transformed = turned(transformed * iPos.w) + iPos.xyz; objectNormal = turned(objectNormal); }`;
const make = (shape, name, max) => new Batch(shape.geometry(45), shapeMaterial({ name, head: HEAD, body: BODY, wrap: 0.3, rim: 0.4 }), max, { iPos: [4, 'f32'], iTurn: [4, 'f32'] });
const RED = { c: 0xe8453c, gloss: 0.7 }, CREAM = { c: 0xfff4e2, gloss: 0.5 }, TEAL = { c: 0x2bb8b0, gloss: 0.5 }, GOLD = { c: 0xf2ac2e, gloss: 0.75 }, WOOD = { c: 0x9a6b45, gloss: 0.2 }, LIT = { c: 0x7ff0e6, lamp: 6 };

function boots() {
  const s = new Shape({ gloss: 0.4 }); s.with(TEAL, () => s.cyl(0, 0.3, 0.75, 0.66, 12)); s.with(LIT, () => s.cyl(0.3, 0.32, 0.55, 0.55, 12));
  for (const e of [1, -1]) {
    for (let i = 0; i < 4; i++) s.with(CHROME, () => s.at(e * 0.24, 0.34 + i * 0.09, 0, () => s.cyl(0, 0.04, 0.15, 0.15, 9)));
    s.with(RED, () => { s.box(e * 0.24 - 0.16, 0.7, -0.18, e * 0.24 + 0.16, 0.84, 0.34); s.box(e * 0.24 - 0.14, 0.84, -0.18, e * 0.24 + 0.14, 1.28, 0.1); }); s.with(CREAM, () => s.box(e * 0.24 - 0.15, 1.18, -0.19, e * 0.24 + 0.15, 1.26, 0.11));
  }
  s.with(LIT, () => s.at(0, 2.0, 0, () => s.ball(0.16, 0.16, 0.16, 9, 5))); return s;
}
function cannon() {
  const s = new Shape({ gloss: 0.5 });
  s.at(0, 0.75, 0, { pitch: 0.72 }, () => {
    for (let i = 0; i < 6; i++) s.with(i % 2 ? CREAM : RED, () => s.cyl(-0.55 + i * 0.4, -0.15 + i * 0.4, 0.86 - i * 0.022, 0.84 - i * 0.022, 14, { caps: false }));
    s.with(GOLD, () => { s.cyl(1.85, 2.02, 0.82, 0.82, 14, { caps: false }); s.cyl(-0.72, -0.55, 0.6, 0.9, 14); });
  });
  for (const e of [1, -1]) { s.with(WOOD, () => s.at(e * 1.0, 0.55, -0.1, { roll: Math.PI / 2 }, () => s.cyl(-0.09, 0.09, 0.55, 0.55, 14))); s.with(GOLD, () => s.at(e * 1.11, 0.55, -0.1, { roll: Math.PI / 2 }, () => s.cyl(-0.04, 0.04, 0.16, 0.16, 8))); }
  s.with(DARK, () => s.box(-0.95, 0.42, -0.2, 0.95, 0.58, 0)); return s;
}
function crate() {
  const s = new Shape({ gloss: 0.25 }); s.with(WOOD, () => s.box(-0.55, 0, -0.4, 0.55, 0.55, 0.4)); s.with(DARK, () => { for (const y of [0.08, 0.42]) s.box(-0.57, y, -0.42, 0.57, y + 0.05, 0.42); });
  for (let i = 0; i < 7; i++) {
    const x = (i % 4 - 1.5) * 0.24, z = i < 4 ? -0.16 : 0.18, c = [RED, TEAL, GOLD, CREAM][i % 4], h = 0.95 + (i * 0.17) % 0.4;
    s.with(WOOD, () => s.box(x - 0.012, 0.5, z - 0.012, x + 0.012, h, z + 0.012)); s.with(c, () => { s.at(x, h, z, () => s.cyl(0, 0.32, 0.07, 0.07, 8)); s.at(x, h + 0.32, z, () => s.cyl(0, 0.16, 0.1, 0.004, 8)); });
  }
  s.with({ c: 0xff7f3b, lamp: 6 }, () => s.at(0, 2.1, 0, () => s.ball(0.14, 0.14, 0.14, 9, 5))); return s;
}

const _q = [0, 0, 0, 1], _f = [0, 0, 1];
function put(B, j, [x, y, z], yaw) { const i = j * 4, D = B.data; _f[0] = Math.sin(yaw); _f[2] = Math.cos(yaw); quatFromFrame(_q, [0, 1, 0], _f); D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = 1; for (let k = 0; k < 4; k++) D.iTurn[i + k] = _q[k]; }

/** They never move: placed once. `list` is Gear.list. */
export class GearView {
  constructor(scene, list) {
    const n = Math.max(1, list.length); this.boots = make(boots(), 'boots', n); this.cannon = make(cannon(), 'cannon', n); this.crate = make(crate(), 'crate', n);
    list.forEach((R, i) => { put(this.boots, i, R.boots, 0); put(this.cannon, i, R.cannon, R.yaw); put(this.crate, i, R.box, 0.4); });
    for (const B of [this.boots, this.cannon, this.crate]) { B.flush(list.length); scene?.add(B.mesh); }
  }
}
