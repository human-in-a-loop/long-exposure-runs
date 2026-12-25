// What the trouble looks like: the saucer and its beam, the twister, burning rocks and the duck.
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, AdditiveBlending, NormalBlending, DoubleSide } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape, Batch, shapeMaterial } from './shape.js';

const TAU = Math.PI * 2, SPEC = { iPos: [4, 'f32'], iTurn: [4, 'f32'], iC1: [4, 'u8'] };
const VHEAD = /* glsl */`in vec4 iPos, iTurn, iC1; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const VBODY = /* glsl */`{ vec3 q = transformed, n = objectNormal; if (part.y > .5) vDye.rgb = pow(iC1.rgb, vec3(2.2)); if (part.z > .5) vEmit = vDye.rgb * (1.3 + .5 * sin(uTime * 9. + position.x * 2.));
  transformed = turned(q * iPos.w) + iPos.xyz; objectNormal = turned(n); }`;

function saucer() {
  const s = new Shape(), STEEL = { c: 0xb9c2cc, gloss: 0.85 }, DARK = { c: 0x4a5260, gloss: 0.6 };
  s.with(DARK, () => s.cyl(-1.1, -0.2, 2.6, 6.4, 24)); s.with(STEEL, () => { s.cyl(-0.2, 0.25, 6.6, 6.6, 24); s.cyl(0.25, 1.15, 6.4, 3, 24); });
  s.with({ c: 0x8ff7e4, gloss: 0.95, lamp: 1 }, () => s.at(0, 1.05, 0, () => s.ball(2.5, 1.9, 2.5, 16, 8)));
  for (let i = 0; i < 12; i++) s.with({ c: i % 2 ? 0xff5da2 : 0xffe45c, lamp: 1 }, () => s.at(Math.sin(TAU * i / 12) * 6.45, 0.02, Math.cos(TAU * i / 12) * 6.45, () => s.ball(0.38)));
  return s;
}
function duck() {
  const s = new Shape(), Y = { c: 0xffcf1f, gloss: 0.8 }, O = { c: 0xff7a1a, gloss: 0.7 }, K = { c: 0x17151c, gloss: 0.9 }, W = { c: 0xfffdf5, gloss: 0.9 };
  s.with(Y, () => { s.at(0, 4.2, -0.6, () => s.ball(4.6, 4.2, 6, 20, 12)); s.at(0, 9.4, 3.2, () => s.ball(3.1, 3, 3.1, 18, 10)); s.at(0, 6.4, -5.6, { pitch: 0.7 }, () => s.ball(1.6, 0.9, 2.4)); for (const e of [1, -1]) s.at(e * 4.1, 4.6, -1.2, { pitch: -0.18 }, () => s.ball(1.1, 2.2, 3.6, 12, 8)); });
  s.with(O, () => { s.at(0, 8.9, 6.4, () => s.ball(1.7, 0.55, 1.6, 14, 6)); s.at(0, 8.1, 6, () => s.ball(1.3, 0.4, 1.2, 12, 6)); });
  for (const e of [1, -1]) { s.with(W, () => s.at(e * 1.5, 10.4, 5.5, () => s.ball(0.75))); s.with(K, () => s.at(e * 1.72, 10.45, 6.1, () => s.ball(0.42))); }
  return s;
}
function rock() {
  const s = new Shape(), R = { c: 0x4a2a22, gloss: 0.2 }, HOT = { c: 0xff8a2a, lamp: 1 };
  s.with(R, () => s.ball(1.5, 1.3, 1.4, 10, 7));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 9, r = Math.sqrt(1 - y * y); s.with(i % 2 ? HOT : R, () => s.at(Math.cos(a) * r * 1.25, y * 1.1, Math.sin(a) * r * 1.2, () => s.ball(0.55, 0.5, 0.55, 6, 4))); }
  return s;
}
const lump = () => { const s = new Shape(); s.with({ slot: 1, gloss: 0.3 }, () => s.box(-0.5, -0.18, -0.3, 0.5, 0.18, 0.3)); return s; };

/** An open tube from y = 0 to 1, radius r0 at the foot and r1 at the top, for things made of air or light. */
function cone(r0, r1, color, alpha, blending) {
  const n = 28, m = 14, pos = [], uv = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const h = (j + dj) / m, a = TAU * (i + di) / n, r = r0 + (r1 - r0) * h; pos.push(Math.sin(a) * r, h, Math.cos(a) * r); uv.push((i + di) / n, h); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mat = new ShaderMaterial({ name: 'air', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, side: DoubleSide, blending,
    vertexShader: `precision highp float; out vec3 vP; out vec2 vU; uniform float uTime; void main() { vec3 q = position; q.x += sin(uv.y * 5. - uTime * 3.) * ${blending === NormalBlending ? '2.2' : '0.'} * uv.y; vec4 w = modelMatrix * vec4(q, 1.); vP = w.xyz; vU = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: HEAD + `in vec3 vP; in vec2 vU; out vec4 outCol; void main() { float band = .55 + .45 * sin((vU.x * 3. + vU.y * 2.4 - uTime * ${blending === NormalBlending ? '2.6' : '1.2'}) * 6.2832); outCol = finish(vec3(${color}), vP, ${alpha} * (.45 + .55 * band) * (1. - smoothstep(.82, 1., vU.y))); }` });
  const mesh = new Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; return mesh;
}

export class MayhemView {
  constructor() {
    const mat = shapeMaterial({ name: 'mayhem', head: VHEAD, body: VBODY, wrap: 0.3, rim: 0.5 }), make = (shape, max, crease) => new Batch(shape.geometry(crease), mat, max, SPEC);
    this.ufo = make(saucer(), 1, 48); this.duck = make(duck(), 1, 62); this.rock = make(rock(), 24, 50); this.bits = make(lump(), 240, 30);
    this.beam = cone(5.2, 1.6, '.3, 1.0, .8', '.17', AdditiveBlending); this.funnel = cone(1.6, 13, '.42, .34, .3', '.62', NormalBlending);
    this.meshes = [this.ufo.mesh, this.duck.mesh, this.rock.mesh, this.bits.mesh, this.beam, this.funnel]; this.chaos = null; this.t = 0;
  }
  _put(batch, n, x, y, z, size, yaw, pitch = 0, c = 0xffffff) {
    const D = batch.data, i = n * 4, cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = size; D.iTurn[i] = cy * sp; D.iTurn[i + 1] = sy * cp; D.iTurn[i + 2] = -sy * sp; D.iTurn[i + 3] = cy * cp; D.iC1[i] = c >> 16 & 255; D.iC1[i + 1] = c >> 8 & 255; D.iC1[i + 2] = c & 255; D.iC1[i + 3] = 255;
  }
  draw() {
    const C = this.chaos, u = C?.get('ufo'), d = C?.get('duck'), m = C?.get('meteors'), w = C?.get('twister'), t = C ? (this.t = C.now.reduce((a, e) => Math.max(a, e.t), 0)) : 0;
    let n = 0; if (u?.stage) { this._put(this.ufo, n++, u.x, u.y, u.z, 1, u.yaw, Math.sin(u.t * 2) * 0.06); } this.ufo.flush(n);
    this.beam.visible = !!u && u.beam > 0.02; if (this.beam.visible) { const h = Math.min(u.y - 1, 260); this.beam.position.set(u.x, u.y - 0.6 - h, u.z); this.beam.scale.set(u.beam, h, u.beam); }
    n = 0; if (d?.x !== undefined) this._put(this.duck, n++, d.x, d.y - d.squash * 0.8, d.z, 1 + d.squash * 0.05, d.yaw, (d.hop - 0.5) * 0.3); this.duck.flush(n);
    n = 0; for (const r of m?.rocks || []) if (n < 24) this._put(this.rock, n++, r.x, r.y, r.z, r.size, r.t * 5, r.t * 7); this.rock.flush(n);
    n = 0; this.funnel.visible = w?.x !== undefined;
    if (this.funnel.visible) {
      const grow = Math.min(1, w.t / 2, (w.secs - w.t) / 2); this.funnel.position.set(w.x, w.y, w.z); this.funnel.scale.set(grow, 62 * grow, grow);
      for (let i = 0; i < 240; i++) {
        const k = (i * 0.618 + t * (0.1 + (i % 7) * 0.012)) % 1, a = i * 2.4 + t * (7 - k * 3.5), r = (2 + k * 12 + (i % 5) * 0.7) * grow, size = (0.5 + (i % 9) * 0.17) * grow;
        this._put(this.bits, n++, w.x + Math.sin(a) * r + Math.sin(k * 5 - t * 3) * 2.2 * k, w.y + k * 58 + 0.4, w.z + Math.cos(a) * r, size, a * 2 + i, a + i * 0.7, [0x8a7560, 0x5e5a63, 0xb59a78, 0x3f7d5c, 0xc4554a, 0xe0d2b8][i % 6]);
      }
    }
    this.bits.flush(n);
  }
}
