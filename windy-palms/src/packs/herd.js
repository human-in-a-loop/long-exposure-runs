// Crowds of living (or moving) things drawn in one go. Model one with life/shape.js, giving moving parts a `part` number,
// then place each copy every frame. The wobbling is done on the graphics card from the time and each one's own phase.
import { Shape, shapeMaterial, Batch } from '../life/shape.js';

/** Which bits move, and how. Set with shape.with({ part: PART.x }, ...). Colour slot 1 takes each copy's own tint. */
export const PART = { BODY: 0, LEG_A: 1, LEG_B: 2, WING: 3, TAIL: 4, HEAD: 5, SPIN: 6, PULSE: 7, SWIM: 8, FLAP_FIN: 9 };

const HEAD = /* glsl */`in vec4 iPos, iRot, iAnim, iTint; uniform vec4 uPivot;
vec2 turnA(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }`;
const BODY = /* glsl */`{
  vec3 q = transformed, n = objectNormal; float p = part.x, t = uTime * iAnim.y + iAnim.x, A = iAnim.z;
  if (part.y > .5 && part.y < 1.5) vDye.rgb = pow(iTint.rgb, vec3(2.2));
  if (part.z > 5.5) vEmit = vDye.rgb * (.6 + uNight * 1.2);
  if (p > .5 && p < 2.5 && q.y < uPivot.x) {                                  // legs: swing from the hip, foot lifts on the way forward
    float s = sin(t + (p > 1.5 ? 3.14159 : 0.)), k = (uPivot.x - q.y) / max(uPivot.x, .001); q.z += s * k * uPivot.x * .42 * A; q.y += max(0., cos(t + (p > 1.5 ? 3.14159 : 0.))) * k * uPivot.x * .16 * A; }
  if (p > 2.5 && p < 3.5) { float a = sin(t) * .75 * A * sign(q.x); vec2 o = vec2(0., uPivot.y); q.xy = o + turnA(q.xy - o, a); n.xy = turnA(n.xy, a); }      // wings
  if (p > 3.5 && p < 4.5) { float a = sin(t * .5) * .45 * A * clamp((uPivot.z - q.z) / max(abs(uPivot.z) + .5, .5), 0., 1.5); vec2 o = vec2(0., uPivot.z); q.xz = o + turnA(q.xz - o, a); n.xz = turnA(n.xz, a); }      // tail
  if (p > 4.5 && p < 5.5) q.y += sin(t * .35) * .24 * A * max(0., q.z - uPivot.w);                                            // head and neck: a slow nod
  if (p > 5.5 && p < 6.5) { float a = t; q.xz = turnA(q.xz, a); n.xz = turnA(n.xz, a); }                                        // spinning
  if (p > 6.5 && p < 7.5) { float s = sin(t); q.xz *= 1. + s * .14 * A; q.y *= 1. - s * .1 * A; }                                // pulsing, as a jelly does
  if (p > 7.5 && p < 8.5) { float w = max(0., uPivot.z - q.z); q.x += sin(t - w * 1.6 / max(uPivot.y, .3)) * w * .16 * A; }      // swimming: the back half beats
  if (p > 8.5) q.y += sin(t * .8) * abs(q.x) * .22 * A;                                                                          // fins
  q *= iPos.w;
  q.xy = turnA(q.xy, iRot.z); n.xy = turnA(n.xy, iRot.z);
  q.yz = turnA(q.yz, -iRot.y); n.yz = turnA(n.yz, -iRot.y);
  q.xz = turn2(q.xz, iRot.x); n.xz = turn2(n.xz, iRot.x);
  transformed = q + iPos.xyz; objectNormal = n;
}`;
const SPEC = { iPos: [4, 'f32'], iRot: [4, 'f32'], iAnim: [4, 'f32'], iTint: [4, 'u8'] };

export class Herd {
  /**
   * shape: a Shape (facing +Z, standing on y = 0). max: how many copies.
   * hip: leg pivot height. wing: wing hinge height. tail: z where the tail starts (also where swimming starts to bend).
   */
  constructor(shape, max, { hip = 1, wing = 1, tail = -0.5, neck = 0, crease = 45, name = 'herd', double = false } = {}) {
    const mat = shapeMaterial({ name, head: HEAD, body: BODY, double, wrap: 0.3, rim: 0.45, uniforms: { uPivot: { value: { x: hip, y: wing, z: tail, w: neck, isVector4: true } } } });
    this.batch = new Batch(shape.geometry(crease), mat, max, SPEC); this.max = max; this.mesh = this.batch.mesh; this.n = 0;
  }
  /** Copy i: position, heading (radians, 0 = +Z), size, and how it moves (rate in radians a second, amount 0..1). */
  set(i, x, y, z, yaw = 0, { scale = 1, pitch = 0, roll = 0, phase = 0, rate = 6, amp = 1, tint = 0xffffff } = {}) {
    const D = this.batch.data, j = i * 4;
    D.iPos[j] = x; D.iPos[j + 1] = y; D.iPos[j + 2] = z; D.iPos[j + 3] = scale;
    D.iRot[j] = yaw; D.iRot[j + 1] = pitch; D.iRot[j + 2] = roll;
    D.iAnim[j] = phase; D.iAnim[j + 1] = rate; D.iAnim[j + 2] = amp;
    D.iTint[j] = tint >> 16 & 255; D.iTint[j + 1] = tint >> 8 & 255; D.iTint[j + 2] = tint & 255; D.iTint[j + 3] = 255;
  }
  /** Send the first n copies to be drawn. */
  flush(n = this.max) { this.n = n; this.batch.flush(n); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
export { Shape };
