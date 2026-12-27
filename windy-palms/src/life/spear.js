// The sword in a diver's hand: a long leaf blade, a guard and a wrapped grip, drawn just ahead of their head.
import { Shape, shapeMaterial, Batch, CHROME, DARK } from './shape.js';
import { quatFromFrame } from '../core/math.js';
import { THRUST } from '../core/spear.js';

const HEAD = /* glsl */`in vec4 iPos, iTurn; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const BODY = /* glsl */`{ if (part.z > 5.5) vEmit = vDye.rgb * (.25 + .8 * uNight); transformed = turned(transformed * iPos.w) + iPos.xyz; objectNormal = turned(objectNormal); }`;

/** Along +z, the grip at the origin. */
function sword() {
  const s = new Shape({ gloss: 0.8 }), BLADE = { c: 0xdfeaf0, gloss: 0.95 };
  s.with(DARK, () => s.box(-0.028, -0.028, -0.2, 0.028, 0.028, 0.08)); s.with({ c: 0xf2ac2e, gloss: 0.8 }, () => { s.box(-0.14, -0.035, 0.08, 0.14, 0.035, 0.13); s.at(0, 0, -0.22, () => s.ball(0.05, 0.05, 0.05, 8, 5)); });
  s.with(BLADE, () => { s.box(-0.045, -0.012, 0.13, 0.045, 0.012, 0.95); s.leaf([[-0.07, 0, 0.95], [0, 0, 1.3], [0.07, 0, 0.95]]); });
  s.with(CHROME, () => { s.leaf([[0.045, 0, 0.86], [0.13, 0, 0.78], [0.045, 0, 0.98]]); });      // the barb that keeps the fish on
  return s;
}

const _q = [0, 0, 0, 1], _head = [0, 0, 0], _fwd = [0, 0, 1];
export class SpearView {
  constructor(scene) { this.b = new Batch(sword().geometry(45), shapeMaterial({ name: 'sword', head: HEAD, body: BODY, wrap: 0.3, rim: 0.5 }), 1, { iPos: [4, 'f32'], iTurn: [4, 'f32'] }); scene?.add(this.b.mesh); }
  /** v: the skater snapshot. body: SkaterView, for where the head is. */
  update(v, body) {
    if (!(v.swim && v.dive) || v.mount) { this.b.flush(0); return; }
    const h = body.headAt(_head), f = v.f, l = Math.hypot(f[0], f[2]) || 1, fx = f[0] / l, fz = f[2] / l, k = v.stab > 0 ? Math.sin((1 - v.stab / THRUST) * Math.PI) : 0, out = 0.25 + k * 0.75, D = this.b.data;
    // held a little out to the side and point up, or from behind there is nothing to see but the pommel; a thrust lines it up
    const a = 0.5 * (1 - k); _fwd[0] = fx * Math.cos(a) - fz * Math.sin(a); _fwd[1] = 0.28 * (1 - k) + Math.max(-0.5, Math.min(0.5, v.v[1] / 8)); _fwd[2] = fz * Math.cos(a) + fx * Math.sin(a); quatFromFrame(_q, [0, 1, 0], _fwd);
    D.iPos[0] = h[0] + fx * out - fz * 0.46; D.iPos[1] = h[1] - 0.18 + 0.08 * k; D.iPos[2] = h[2] + fz * out + fx * 0.46; D.iPos[3] = 1.35; for (let i = 0; i < 4; i++) D.iTurn[i] = _q[i]; this.b.flush(1);
  }
}
