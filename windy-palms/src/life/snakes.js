// How the rattlesnakes look: where they are and what they want is core/snakes.js.
import { Shape, shapeMaterial, Batch } from './shape.js';
import { TAU } from '../core/math.js';

const HEAD = /* glsl */`in vec4 iPos, iMore;`;      // uTime comes with the shared material
const BODY = /* glsl */`{ vec3 q = transformed; float z = q.z;
  q.x += sin(z * 6.5 - uTime * 7. * iMore.z + iPos.x) * .07 * (.25 + iMore.z) * (1. - smoothstep(.3, .65, z));
  float up = smoothstep(.12, .62, z); q.y += up * iMore.y * .42; q.z += up * iMore.x * .9;              // head up, and then at you
  q.y += sin(uTime * 46.) * .03 * iMore.y * (1. - smoothstep(-.75, -.6, z));                          // the rattle
  q *= iMore.w; q.xz = turn2(q.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed = q + iPos.xyz; }`;

function snake() {
  const s = new Shape({ gloss: 0.35 }), SKIN = { c: 0xc9a267 }, BAND = { c: 0x5c3b25 }, PALE = { c: 0xf0e2bc };
  const N = 14, at = (k) => { const z = -0.66 + k * 1.3 / N, curl = Math.sin(k * 0.85) * 0.13 * (1 - k / (N + 3)); return [curl, z]; };
  const hoop = (k, r) => { const [x, z] = at(k); return Array.from({ length: 6 }, (_, i) => { const a = TAU * i / 6; return [x + Math.cos(a) * r, r * 0.9 + Math.sin(a) * r, z]; }); };
  const girth = (k) => 0.018 + 0.05 * Math.sin(Math.PI * Math.min(0.93, (k + 1.6) / (N + 3)));
  for (let k = 0; k < N; k++) s.with(k % 3 === 1 ? BAND : SKIN, () => s.loft([hoop(k, girth(k)), hoop(k + 1, girth(k + 1))], { caps: false }));
  const [hx, hz] = at(N);
  s.with(SKIN, () => s.at(hx, 0.06, hz + 0.06, () => s.ball(0.075, 0.048, 0.11, 8, 5)));
  s.with({ c: 0x151018, gloss: 0.9 }, () => { for (const e of [1, -1]) s.at(hx + e * 0.05, 0.09, hz + 0.1, () => s.ball(0.016, 0.016, 0.016, 5, 3)); });
  s.with({ c: 0xd4213c }, () => { s.leaf([[hx - 0.008, 0.05, hz + 0.16], [hx - 0.035, 0.05, hz + 0.27], [hx, 0.05, hz + 0.2]]); s.leaf([[hx + 0.008, 0.05, hz + 0.16], [hx + 0.035, 0.05, hz + 0.27], [hx, 0.05, hz + 0.2]]); });
  const [tx, tz] = at(0);
  s.with(PALE, () => { for (let k = 0; k < 4; k++) s.at(tx, 0.035 + k * 0.012, tz - 0.03 - k * 0.04, () => s.ball(0.026 - k * 0.003, 0.024, 0.024, 6, 3)); });
  return s;
}

export class SnakeView {
  constructor(scene, max) { this.b = new Batch(snake().geometry(50), shapeMaterial({ name: 'snake', head: HEAD, body: BODY, wrap: 0.35, rim: 0.3 }), max, { iPos: [4, 'f32'], iMore: [4, 'f32'] }); scene?.add(this.b.mesh); }
  update(eye, list) {
    const D = this.b.data; let n = 0;
    for (const s of list) {
      if (Math.hypot(s.x - eye.x, s.z - eye.z) > 110 || n >= this.b.max) continue; const i = n++ * 4;
      D.iPos[i] = s.x; D.iPos[i + 1] = s.y + 0.02; D.iPos[i + 2] = s.z; D.iPos[i + 3] = s.yaw;
      D.iMore[i] = Math.sin(Math.min(1, s.lunge) * Math.PI); D.iMore[i + 1] = s.raise; D.iMore[i + 2] = s.amp; D.iMore[i + 3] = 1.35 * s.size;
    }
    this.b.flush(n);
  }
}
