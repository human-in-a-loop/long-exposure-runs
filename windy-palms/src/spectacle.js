// Things to stop and look at: dolphins that race your boat, fireworks over the harbour after dark, a slow striped
// airship, the northern lights over Frostpeak and the odd falling star.
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, AdditiveBlending, DoubleSide, Vector3 } from '../vendor/three.min.js';
import { Herd, Shape, PART } from './packs/herd.js';
import { G } from './render/globals.js';
import { RIDEKIT } from './packs/registry.js';

const TAU = Math.PI * 2, FROST = [150, 3060];
const SHOWS = [[-640, 70, 250], [70, 110, 40], [-420, 80, -160]];
const COLOURS = [0xff5ab0, 0xffd23f, 0x35e0d0, 0x9fe06a, 0xff7a1f, 0x8a9bff, 0xffffff];

/** A dolphin, 2.4 m, facing +Z: the back half beats as it swims. */
function dolphin() {
  const s = new Shape({ gloss: 0.8, part: PART.SWIM });
  s.with({ c: 0x6d8296 }, () => s.body([[-1.1, 0.05, -0.04, 0.06], [-0.6, 0.17, -0.16, 0.2], [0.05, 0.27, -0.26, 0.3], [0.65, 0.21, -0.2, 0.24], [0.95, 0.09, -0.1, 0.1], [1.3, 0.035, -0.06, 0]], { r: 0.2 }));
  s.with({ c: 0xdfe7ea }, () => s.body([[-0.55, 0.12, -0.17, -0.08], [0.05, 0.22, -0.275, -0.1], [0.75, 0.15, -0.2, -0.06]], { r: 0.1 }));
  s.with({ c: 0x55697d }, () => { s.plate([[-0.2, 0.26], [-0.42, 0.62], [0.2, 0.28]], 0.04); for (const x of [-1, 1]) { s.tri([x * 0.2, -0.1, 0.45], [x * 0.62, -0.24, 0.12], [x * 0.2, -0.14, 0.2]); s.tri([x * 0.2, -0.14, 0.2], [x * 0.62, -0.242, 0.12], [x * 0.2, -0.1, 0.45]); s.tri([0, 0.01, -1.05], [x * 0.46, 0.02, -1.4], [0, 0.01, -1.22]); s.tri([0, 0.008, -1.22], [x * 0.46, 0.018, -1.4], [0, 0.008, -1.05]); } });
  s.with({ c: 0x17202a }, () => { for (const x of [-0.2, 0.16]) s.box(x, 0.02, 0.82, x + 0.04, 0.07, 0.88); });
  return s;
}
/** A striped airship, 26 m long, facing +Z. */
function airship() {
  const s = new Shape({ gloss: 0.6 }), N = 16, M = 14, cols = [0xf2477f, 0xfff4e2, 0x2bb8b0, 0xfff4e2];
  const P = (i, j) => { const t = j / M, z = -13 + 26 * t, r = 4.6 * Math.sqrt(Math.max(0, 1 - ((t - 0.56) / 0.56) ** 2)), a = i / N * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) s.with({ c: cols[(i >> 1) % 4] }, () => s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)));
  s.with({ c: 0xf6c738 }, () => { for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const a = [x * 2.2, y * 2.2, -8.5], b = [x * 6, y * 6, -12.5], c = [x * 6, y * 6, -14], d = [x * 1.2, y * 1.2, -12]; s.quad(a, b, c, d); s.quad(d, c, b, a); } });
  s.with({ c: 0x3a3640 }, () => s.box(-1.1, -5.9, -2, 1.1, -4.3, 3));
  s.with({ c: 0x9fd0ff }, () => { for (let z = -1.6; z < 2.6; z += 1) { s.box(-1.13, -5.3, z, -1.1, -4.7, z + 0.6); s.box(1.1, -5.3, z, 1.13, -4.7, z + 0.6); } });
  return s;
}
function aurora() {
  const N = 96, pos = [], uv = [], idx = [], W = 1500, base = 330, tall = 260;
  for (let i = 0; i <= N; i++) { const u = i / N, x = (u - 0.5) * W, z = Math.sin(u * 9.2) * 90 + Math.sin(u * 23) * 24; pos.push(x, base + Math.sin(u * 13) * 26, z, x + 40, base + tall, z + 50); uv.push(u, 0, u, 1); }
  for (let i = 0; i < N; i++) { const v = i * 2; idx.push(v, v + 2, v + 3, v, v + 3, v + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('at', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
  const m = new ShaderMaterial({ name: 'aurora', glslVersion: GLSL3, uniforms: { uTime: G.uTime, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'precision highp float; in vec2 at; out vec2 vAt; uniform float uTime; void main() { vAt = at; vec3 p = position; p.z += sin(at.x * 17. + uTime * .35) * 30. * (.4 + at.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: `precision highp float; uniform float uTime, uK; in vec2 vAt; out vec4 outCol;
void main() {
  float u = vAt.x, v = vAt.y, rays = .55 + .45 * sin(u * 210. + sin(u * 31. + uTime * .7) * 4. + uTime * .9), band = .6 + .4 * sin(u * 14. - uTime * .45);
  float a = uK * smoothstep(0., .12, v) * pow(1. - v, 1.6) * rays * band * smoothstep(0., .08, u) * smoothstep(1., .92, u) * .8;
  vec3 c = mix(vec3(.2, 1., .55), vec3(.6, .3, 1.), smoothstep(.15, .8, v));
  outCol = vec4(c * a, a);
}` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; return mesh;
}
function streak() {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const m = new ShaderMaterial({ name: 'star', glslVersion: GLSL3, uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'precision highp float; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; uniform float uK; out vec4 outCol; void main() { outCol = vec4(vec3(1., .97, .85) * uK, uK); }' });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; return mesh;
}

export class Spectacle {
  /** game: main.js (world, fx, audio, ui, view). scene: where to draw. */
  constructor(game, scene, rand = Math.random) {
    this.g = game; this.rand = rand; this.t = 0; this.pod = []; this.podFor = 0; this.podWait = 8; this.show = null; this.showWait = 40; this.fall = null; this.fallWait = 12; this.side = new Vector3();
    if (!scene) return;
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); h.mesh.frustumCulled = false; scene.add(h.mesh); return h; };
    this.dolphins = herd(dolphin(), 6, { name: 'dolphins', tail: 0.1, hip: 0.6, double: true });
    this.ship = herd(airship(), 1, { name: 'airship', double: true });
    this.lights = aurora(); this.star = streak(); scene.add(this.lights, this.star);
  }

  /** Is there deep water all round (x, z)? */
  _openSea(x, z) {
    const w = this.g.world; if (!(w.waterAt(x, z) > -1e3)) return false;
    const h = {}; return !w.raycast(x, 40, z, 0, -1, 0, 58, h) || h.y < -10;
  }
  _pod(dt, v) {
    const p = v.p, riding = !!v.mount && (v.kind === 'boat' || v.kind === 'surf' || !!RIDEKIT[v.kind]?.floats);
    const fast = riding && v.speed > 6 && p[1] < 0;
    this.podWait -= dt;
    if (!this.pod.length) {
      if (fast && this.podWait <= 0 && this._openSea(p[0] + v.f[0] * 20, p[2] + v.f[2] * 20)) {
        this.pod = Array.from({ length: 3 + Math.floor(this.rand() * 4) }, (_, i) => ({ side: i % 2 ? 1 : -1, out: 4 + i * 1.3 + this.rand() * 2, along: -3 + this.rand() * 9, phase: this.rand(), every: 1.7 + this.rand(), size: 0.8 + this.rand() * 0.35, wet: true }));
        this.podFor = 14 + this.rand() * 12; this.g.ui?.event({ type: 'note', text: 'Dolphins alongside', icon: 'wave' });
      }
      return;
    }
    this.podFor -= dt; if (this.podFor <= 0 || !riding && this.podFor < 10) this.podFor = Math.min(this.podFor, 0);
    if (this.podFor <= -2 || Math.abs(p[1]) > 30) { this.pod = []; this.podWait = 25 + this.rand() * 40; return; }
    const fx = v.f[0], fz = v.f[2], l = Math.hypot(fx, fz) || 1, ax = fx / l, az = fz / l;
    for (const d of this.pod) {
      d.phase = (d.phase + dt / d.every) % 1;
      const along = d.along + Math.sin(this.t * 0.4 + d.out) * 2.5, out = d.out * d.side + (this.podFor < 0 ? d.side * -this.podFor * 8 : 0);
      d.x = p[0] + ax * along - az * out; d.z = p[2] + az * along + ax * out;
      const sea = this.g.world.waterAt(d.x, d.z), arc = d.phase < 0.55 ? Math.sin(d.phase / 0.55 * Math.PI) : -Math.sin((d.phase - 0.55) / 0.45 * Math.PI) * 0.6;
      d.y = (sea > -1e3 ? sea : -6) + arc * 1.7 - 0.2; d.pitch = d.phase < 0.55 ? -Math.cos(d.phase / 0.55 * Math.PI) * 0.75 : 0; d.yaw = Math.atan2(ax, az);
      const wet = d.phase >= 0.55; if (wet !== d.wet) { d.wet = wet; this.g.fx?.p.burst('splash', [d.x, d.y + 0.3, d.z], [ax * 3, 1.6, az * 3], 10, { spread: 1.4, up: 1.8, size: 0.9 }); }
    }
  }
  _fireworks(dt, p, night) {
    if (night < 0.85) { this.show = null; this.showWait = Math.max(this.showWait, 20); return; }
    if (!this.show) {
      if ((this.showWait -= dt) > 0) return;
      const near = SHOWS.filter((s) => Math.hypot(s[0] - p[0], s[2] - p[2]) < 900); this.showWait = 120 + this.rand() * 100;
      if (!near.length) return; this.show = { at: near[Math.floor(this.rand() * near.length)], left: 12 + Math.floor(this.rand() * 8), next: 0 };
      this.g.ui?.event({ type: 'note', text: 'Fireworks over the water', icon: 'flag' }); return;
    }
    const s = this.show; if ((s.next -= dt) > 0) return; s.next = 0.25 + this.rand() * 0.9; s.left--;
    const q = [s.at[0] + (this.rand() - 0.5) * 70, s.at[1] + this.rand() * 45, s.at[2] + (this.rand() - 0.5) * 70];
    this.g.fx?.event({ type: 'skyburst', p: q, color: COLOURS[Math.floor(this.rand() * COLOURS.length)] }, this.g.view); this.g.audio?.life?.({ type: 'skyburst', p: q });
    if (s.left <= 0) this.show = null;
  }
  _star(dt, eye, night) {
    if (!this.star) return;
    if (this.fall) {
      const f = this.fall; f.t += dt; const k = f.t / f.dur; if (k >= 1) { this.fall = null; this.star.visible = false; this.fallWait = 9 + this.rand() * 30; return; }
      const a = this.star.geometry.attributes.position, head = [0, 1, 2].map((i) => f.from[i] + f.vel[i] * f.t), tail = [0, 1, 2].map((i) => f.from[i] + f.vel[i] * Math.max(0, f.t - 0.28));
      a.setXYZ(0, head[0] + eye.x, head[1], head[2] + eye.z); a.setXYZ(1, head[0] + eye.x, head[1] + 7, head[2] + eye.z); a.setXYZ(2, tail[0] + eye.x, tail[1] + 2, tail[2] + eye.z); a.needsUpdate = true;
      this.star.material.uniforms.uK.value = Math.sin(k * Math.PI);
    } else if (night > 0.9 && eye.y > -6 && (this.fallWait -= dt) <= 0) {
      const az = this.rand() * TAU, r = 1500, el = 0.25 + this.rand() * 0.4;
      this.fall = { t: 0, dur: 0.8 + this.rand() * 0.5, from: [Math.sin(az) * r, r * el, Math.cos(az) * r], vel: [Math.cos(az) * 520, -260, -Math.sin(az) * 520] }; this.star.visible = true;
    }
  }

  /** dt: seconds of play. v: the player. eye: the camera. night: 0..1. */
  update(dt, v, eye, night) {
    this.t += dt;
    if (dt > 0) { this._pod(dt, v); this._fireworks(dt, v.p, night); this._star(dt, eye, night); }
    if (!this.ship) return;
    let n = 0; for (const d of this.pod) if (d.x !== undefined) this.dolphins.set(n++, d.x, d.y, d.z, d.yaw, { scale: d.size, pitch: d.pitch, rate: 9, phase: d.phase * 6 });
    this.dolphins.flush(n);
    // the airship takes four minutes to go round the city
    const a = this.t * TAU / 240, R = 560; this.ship.set(0, Math.cos(a) * R - 60, 335 + Math.sin(a * 3) * 9, Math.sin(a) * R * 0.75, Math.atan2(-Math.sin(a), Math.cos(a) * 0.75), {}); this.ship.flush(1);
    // the northern lights stand over Frostpeak; from far off they are drawn nearer so the sky still shows them
    const k = Math.max(0, Math.min(1, (night - 0.75) * 4)), dx = FROST[0] - eye.x, dz = FROST[1] - eye.z, d = Math.hypot(dx, dz) || 1, near = Math.min(d, 1900);
    this.lights.visible = k > 0.01 && eye.y > -6 && d < 6000; if (this.lights.visible) { this.lights.material.uniforms.uK.value = k * Math.min(1, (6000 - d) / 2000); this.lights.position.set(eye.x + dx / d * near, 0, eye.z + dz / d * near); this.lights.rotation.y = Math.atan2(dx, dz); this.lights.updateMatrixWorld(); }
  }
}
