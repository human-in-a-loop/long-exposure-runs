// Dust, sparks, splashes, confetti: one instanced draw call, simulated on the CPU.
import { InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, GLSL3, Mesh, NormalBlending, DynamicDrawUsage } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD } from './glsl.js';

const KIND = { // life s, size m, grow, gravity, drag, colour, glow, alpha
  dust: [0.7, 0.12, 0.5, -0.4, 2.5, 0xcbb9a0, 0, 0.42], spark: [0.45, 0.035, 0, 9, 0.6, 0xffb050, 3, 1], splash: [0.9, 0.11, 0.12, 11, 0.5, 0xdff2fa, 0, 0.8], sand: [0.8, 0.09, 0.3, 5, 1.5, 0xe6cb98, 0, 0.7],
  confetti: [2.6, 0.08, 0, 2.2, 1.6, 0, 0, 1], star: [0.7, 0.2, -0.1, 1, 2, 0xffd94a, 1.4, 1], chip: [0.8, 0.04, 0, 12, 0.3, 0xa9825c, 0, 1], leaf: [2.2, 0.08, 0, 1.2, 1.4, 0x9a8a4c, 0, 1], smoke: [1.4, 0.2, 0.9, -1, 1.6, 0xd8d2cc, 0, 0.22],
};
const PARTY = [0xff4f8b, 0x25c0b7, 0xf2ac2e, 0x2b55c9, 0xf6f1e6, 0xff7f3b];

export class Particles {
  constructor(max = 420) {
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 0, k: KIND.dust, c: 0, s: 0, r: 0 })); this.next = 0;
    const g = this.g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.a = new InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new InstancedBufferAttribute(new Float32Array(max * 2), 2); for (const q of [this.a, this.b, this.c]) q.setUsage(DynamicDrawUsage); g.setAttribute('spot', this.a); g.setAttribute('hue', this.b); g.setAttribute('extra', this.c); g.instanceCount = 0;
    const m = new ShaderMaterial({ name: 'particles', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, blending: NormalBlending,
      vertexShader: `precision highp float; in vec4 spot, hue; in vec2 extra; out vec2 vQ; out vec4 vC; out float vG; out vec3 vP; void main() { vec4 c = viewMatrix * vec4(spot.xyz, 1.); float s = sin(extra.y), k = cos(extra.y); c.xy += mat2(k, s, -s, k) * position.xy * spot.w; vQ = position.xy; vC = hue; vG = extra.x; vP = spot.xyz; gl_Position = projectionMatrix * c; }`,
      fragmentShader: HEAD + `in vec2 vQ; in vec4 vC; in float vG; in vec3 vP; out vec4 outCol; void main() { float d = length(vQ), a = vC.a * (vG < 0. ? 1. : smoothstep(1., vG > 0. ? .2 : .1, d)); if (a < .01) discard; vec3 c = pow(vC.rgb, vec3(2.2)); c = c * (uSunCol * .3 + uAmbSky + lamps(vP, vec3(0., 1., 0.))) * .8 + c * max(vG, 0.) * 2.; outCol = finish(c, vP, a); }` });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.matrixAutoUpdate = false;
  }
  /** kind: dust | spark | splash | sand | confetti | star | chip | leaf | smoke. p, v: [x,y,z]. opts: { spread, up, size, color } */
  burst(kind, p, v = [0, 0, 0], n = 8, { spread = 1, up = 0.6, size = 1, color } = {}) {
    const K = KIND[kind] || KIND.dust;
    for (let i = 0; i < n; i++) { const q = this.p[this.next]; this.next = (this.next + 1) % this.max; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0] + Math.cos(a) * r; q.vz = v[2] + Math.sin(a) * r; q.vy = v[1] + Math.random() * up; q.t = 0; q.life = K[0] * (0.6 + Math.random() * 0.7); q.k = K; q.s = K[1] * size * (0.6 + Math.random() * 0.8); q.r = Math.random() * 6; q.c = color ?? (kind === 'confetti' ? PARTY[Math.random() * PARTY.length | 0] : K[5]); q.flat = kind === 'confetti' || kind === 'chip' || kind === 'leaf'; }
  }
  update(dt) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array; dt = Math.min(dt, 0.05);
    for (const q of this.p) { if (q.t >= q.life) continue; q.t += dt; const K = q.k, f = Math.exp(-K[4] * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - K[3] * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += dt * (q.flat ? 7 : 1); const u = q.t / q.life; if (u >= 1) continue;
      A[n * 4] = q.x; A[n * 4 + 1] = q.y; A[n * 4 + 2] = q.z; A[n * 4 + 3] = Math.max(0.005, q.s + K[2] * u) * (q.flat ? Math.abs(Math.cos(q.r * 1.3)) * 0.8 + 0.2 : 1); B[n * 4] = (q.c >> 16 & 255) / 255; B[n * 4 + 1] = (q.c >> 8 & 255) / 255; B[n * 4 + 2] = (q.c & 255) / 255; B[n * 4 + 3] = K[7] * (1 - u) * Math.min(1, u * 12); C[n * 2] = q.flat ? -1 : K[6]; C[n * 2 + 1] = q.r; n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const q of [this.a, this.b, this.c]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; }
  }
}
