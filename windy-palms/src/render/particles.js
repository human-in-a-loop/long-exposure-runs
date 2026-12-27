// Dust, sparks, splashes, confetti: one instanced draw call, simulated on the CPU.
import { InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, GLSL3, Mesh, NormalBlending, DynamicDrawUsage } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD } from './glsl.js';

const KIND = { // life s, size m, grow, gravity, drag, colour, glow, alpha, streak (seconds of travel drawn as a tail)
  dust: [0.8, 0.13, 0.55, -0.4, 2.5, 0xcbb9a0, 0, 0.4, 0], spark: [0.42, 0.014, 0, 9, 0.6, 0xffa03c, 3.4, 1, 0.045], splash: [0.9, 0.055, 0.03, 11, 0.5, 0xdff2fa, 0, 0.85, 0.05], sand: [0.8, 0.09, 0.3, 5, 1.5, 0xe6cb98, 0, 0.6, 0],
  confetti: [2.6, 0.075, 0, 2.2, 1.6, 0, 0, 1, 0], star: [0.75, 0.17, -0.1, 1, 2, 0xffc21f, 0.4, 1, 0], chip: [0.8, 0.04, 0, 12, 0.3, 0xa9825c, 0, 1, 0], leaf: [2.2, 0.08, 0, 1.2, 1.4, 0x9a8a4c, 0, 1, 0], smoke: [1.4, 0.2, 0.9, -1, 1.6, 0xd8d2cc, 0, 0.2, 0],
  fire: [0.45, 0.24, 0.5, -2, 1.5, 0xff5200, 0.25, 0.9, 0],
  // big ones, for things that go off: size is given in metres
  flash: [0.6, 1, 1.6, -1, 2.4, 0xff5a08, 0.3, 0.95, 0], soot: [3.6, 1, 1.5, -0.6, 1.1, 0x35302c, 0, 0.62, 0], trail: [2.4, 1, 1.2, 0, 1.6, 0xe4e0da, 0, 0.5, 0], tracer: [0.4, 0.1, 0, 0, 0.1, 0xffcf6a, 3, 1, 0.06], bubble: [2.2, 0.06, 0.04, -1.5, 1.6, 0xbfeaf5, 0.3, 0.55, 0], ink: [2.6, 0.45, 1.7, -0.25, 2.4, 0x140f22, 0, 0.88, 0], drift: [1.4, 0.07, 0.01, 0, 0, 0xcdf2f4, 0.25, 0.7, 0],
};
const PARTY = [0xff4f8b, 0x25c0b7, 0xf2ac2e, 0x2b55c9, 0xf6f1e6, 0xff7f3b], SHAPE = { confetti: 1, chip: 1, leaf: 1, star: 2 };   // 0 soft puff, 1 flat scrap, 2 five-pointed star

export class Particles {
  constructor(max = 420) {
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 0, k: KIND.dust, c: 0, s: 0, r: 0, shape: 0 })); this.next = 0;
    const g = this.g = new InstancedBufferGeometry(), att = (name, k) => { const a = new InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.a = att('spot', 4); this.b = att('hue', 4); this.c = att('extra', 3); this.d = att('tail', 3); g.instanceCount = 0;
    const m = new ShaderMaterial({ name: 'particles', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, blending: NormalBlending,
      vertexShader: /* glsl */`precision highp float; in vec4 spot, hue; in vec3 extra, tail; out vec2 vQ; out vec4 vC; flat out vec2 vG; out vec3 vP; flat out float vR;
void main() {
  vec4 c = viewMatrix * vec4(spot.xyz, 1.); vec3 t = mat3(viewMatrix) * tail; float s = sin(extra.y), k = cos(extra.y), l = length(t.xy);
  if (l > .001) { vec2 a = t.xy / l; c.xy += a * position.y * (spot.w + l) + vec2(a.y, -a.x) * position.x * spot.w; } else c.xy += mat2(k, s, -s, k) * position.xy * spot.w;
  vQ = position.xy; vC = vec4(pow(hue.rgb, vec3(2.2)), hue.a); vG = vec2(extra.x, extra.z); vR = extra.y; vP = spot.xyz; gl_Position = projectionMatrix * c;
}`,
      fragmentShader: HEAD + /* glsl */`
in vec2 vQ; in vec4 vC; flat in vec2 vG; in vec3 vP; flat in float vR; out vec4 outCol;
void main() {
  float d = length(vQ), a = 1.; vec3 up = vec3(0., 1., 0.), light = uSunCol * .42 + uAmbSky * .9 + uAmbSide + lamps(vP, up);
  if (vG.y < .5) { if (vG.x <= 0.) { a = 1. - smoothstep(.15, 1., d + (texture(uNoise, vQ * .06 + vR * .3).g - .5) * .7); light *= .8 + .3 * vQ.y; } else a = 1. - smoothstep(.2, 1., d); }
  else if (vG.y > 1.5) { float an = abs(fract(atan(vQ.x, vQ.y) / 1.2566 + .5) - .5) * 1.2566, r = d * (cos(an) * .375 + sin(an) * .927); a = 1. - smoothstep(.32, .36, r); }
  else light *= .55 + .6 * abs(sin(vR * 1.3));
  outCol = finish(vC.rgb * (light * .8 + max(vG.x, 0.) * 2.), vP, a * vC.a);
}` });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.matrixAutoUpdate = false;
  }
  /** kind: dust | spark | splash | sand | confetti | star | chip | leaf | smoke. p, v: [x,y,z]. opts: { spread, up, size, color } */
  burst(kind, p, v = [0, 0, 0], n = 8, { spread = 1, up = 0.6, size = 1, color } = {}) {
    const K = KIND[kind] || KIND.dust, shape = SHAPE[kind] || 0;
    for (let i = 0; i < n; i++) { const q = this.p[this.next]; this.next = (this.next + 1) % this.max; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0] + Math.cos(a) * r; q.vz = v[2] + Math.sin(a) * r; q.vy = v[1] + Math.random() * up; q.t = 0; q.life = K[0] * (0.6 + Math.random() * 0.7); q.k = K; q.s = K[1] * size * (0.6 + Math.random() * 0.8); q.r = Math.random() * 6; q.c = color ?? (kind === 'confetti' ? PARTY[Math.random() * PARTY.length | 0] : K[5]); q.shape = shape; }
  }
  update(dt) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array, D = this.d.array; dt = Math.min(dt, 0.05);
    for (const q of this.p) {
      if (q.t >= q.life) continue; q.t += dt; const K = q.k, f = Math.exp(-K[4] * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - K[3] * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += dt * (q.shape === 1 ? 7 : 1); const u = q.t / q.life; if (u >= 1) continue;
      const i = n * 4, j = n * 3; A[i] = q.x; A[i + 1] = q.y; A[i + 2] = q.z; A[i + 3] = Math.max(0.005, q.s + K[2] * u) * (q.shape === 1 ? Math.abs(Math.cos(q.r * 1.3)) * 0.8 + 0.2 : 1);
      B[i] = (q.c >> 16 & 255) / 255; B[i + 1] = (q.c >> 8 & 255) / 255; B[i + 2] = (q.c & 255) / 255; B[i + 3] = K[7] * (q.shape ? Math.min(1, (1 - u) * 4) : 1 - u) * Math.min(1, u * 12); C[j] = K[6]; C[j + 1] = q.r; C[j + 2] = q.shape; D[j] = q.vx * K[8]; D[j + 1] = q.vy * K[8]; D[j + 2] = q.vz * K[8]; n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const q of [this.a, this.b, this.c, this.d]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; }
  }
}
