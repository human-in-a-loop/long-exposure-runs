// One mesh of many stiff pieces, each with its own matrix: wheel, boats, blimp and kites in a single draw call.
import { Mesh } from '../../vendor/three.min.js';
import { Shape, shapeMaterial } from './shape.js';

export const PIECES = 34;
const VBODY = /* glsl */`{
  mat4 B = uB[int(part.x + .5)]; vec3 q = transformed;
  if (part.y > 1.5) { float t = max(0., -q.z), k = min(1., t * .06); q.x += sin(uTime * 2.6 - t * .32) * .6 * k; q.y += sin(uTime * 1.7 - t * .21) * .35 * k; }      // cloth towed behind
  else if (part.y > .5) q += vec3(sin(uTime * 7. + q.y * 5.), 0., cos(uTime * 6. + q.y * 4.)) * .12 * clamp(-q.y, 0., 1.);                                  // kite tail
  transformed = (B * vec4(q, 1.)).xyz; objectNormal = normalize(mat3(B) * objectNormal);
  if (part.z > 7.5) vEmit = vDye.rgb * uNight * (.5 + 2.2 * pow(.5 + .5 * sin(position.y * .38 + position.z * .21 - uTime * 3.), 3.)); else if (part.z > 5.5) vEmit = vDye.rgb * mix(.12, 1.7, uNight); else if (part.z > 4.5) vEmit = vec3(1., .7, .38) * uNight * .8;
}`;

export class Rig {
  constructor() { this.shape = new Shape(); this.m = new Float32Array(PIECES * 16); for (let i = 0; i < PIECES; i++) this.m[i * 16 + 15] = 1; this.n = 0; this.marks = []; }
  /** Reserve a piece and model it: fn(shape). Returns its number. */
  piece(fn) { const i = this.n++; if (i >= PIECES) throw new Error('too many rig pieces'); this.shape.with({ part: i }, fn); return i; }
  /** Everything modelled since the last call belongs to this group; see show(). */
  mark() { this.marks.push(this.shape.count); }
  /** Draw only from the first to the last group that is on. */
  show(...on) { const a = on.indexOf(true), b = on.lastIndexOf(true); this.mesh.visible = a >= 0; if (a >= 0) { const s = a ? this.marks[a - 1] : 0; this.mesh.geometry.setDrawRange(s * 3, (this.marks[b] - s) * 3); } }
  build() { const S = this.shape, g = S.geometry(); this.marks = this.marks.map((m) => S.t.reduce((n, t, i) => n + (i < m && t.l > 1e-10 ? 1 : 0), 0)); this.shape = null; this.tris = g.index.count / 3; this.mesh = new Mesh(g, shapeMaterial({ name: 'rig', head: `uniform mat4 uB[${PIECES}];`, body: VBODY, uniforms: { uB: { value: this.m } } })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; return this.mesh; }
  /** Place piece i. Angles in radians; positive pitch dips the nose, positive roll lifts the left side. sz stretches along the piece. */
  pose(i, x, y, z, yaw = 0, pitch = 0, roll = 0, sz = 1) {
    const m = this.m, o = i * 16, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), e = Math.cos(roll), f = Math.sin(roll);
    m[o] = a * e + b * d * f; m[o + 1] = c * f; m[o + 2] = -b * e + a * d * f; m[o + 4] = -a * f + b * d * e; m[o + 5] = c * e; m[o + 6] = b * f + a * d * e; m[o + 8] = b * c * sz; m[o + 9] = -d * sz; m[o + 10] = a * c * sz; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z;
  }
}
