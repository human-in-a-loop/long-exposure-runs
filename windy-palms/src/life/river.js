// The water on Tumblewater: one ribbon laid down the line in world/stream.js, running where the river runs, white where
// it hurries, and hung in three sheets where it falls, with spray at the foot of each.
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, DoubleSide } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { STREAM, DROPS_AT, FALLS, streamAt } from '../world/stream.js';
import { lerp, smoothstep } from '../core/math.js';

const ACROSS = 8, TUCK = 0.9;      // columns of the ribbon, and how far its edges slide in under the banks

function ribbon() {
  const rows = [];                 // [x, y, z, sideX, sideZ, halfWidth, metres along, hurry]
  let run = 0;
  const dir = (i) => { const a = STREAM[Math.max(0, i)], b = STREAM[Math.min(STREAM.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  for (let i = 0; i + 1 < STREAM.length; i++) {
    const a = STREAM[i], b = STREAM[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), drop = a.y - b.y, n = Math.max(2, Math.ceil(Math.max(len, drop) / 2.5));
    const [px, pz] = dir(i - 1), [cx, cz] = dir(i), [nx, nz] = dir(i + 1), quiet = a.name || b.name;
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, w = t < 0.5 ? 0.5 - t : t - 0.5;      // halfway between this piece and its neighbour at each end
      let ux = lerp(cx, t < 0.5 ? px : nx, w), uz = lerp(cz, t < 0.5 ? pz : nz, w); const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
      const s = run + Math.hypot(len, drop) * t, hurry = drop > 4 ? 1 : quiet ? (a.name && t < 0.35 ? 0.5 : 0.18) : 0.34 + smoothstep(0, 0.2, drop / len) * 0.5;
      rows.push([lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), -uz, ux, lerp(a.hw, b.hw, t) + TUCK, s, hurry]);
    }
    run += Math.hypot(len, drop);
  }
  const pos = new Float32Array(rows.length * (ACROSS + 1) * 3), way = new Float32Array(rows.length * (ACROSS + 1) * 3), idx = [];
  rows.forEach(([x, y, z, sx, sz, hw, s, hurry], j) => {
    for (let c = 0; c <= ACROSS; c++) { const f = c / ACROSS * 2 - 1, o = (j * (ACROSS + 1) + c) * 3; pos[o] = x + sx * hw * f; pos[o + 1] = y + 0.02; pos[o + 2] = z + sz * hw * f; way[o] = f; way[o + 1] = s; way[o + 2] = hurry; }
  });
  for (let j = 0; j + 1 < rows.length; j++) for (let c = 0; c < ACROSS; c++) { const a = j * (ACROSS + 1) + c, b = a + ACROSS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('way', new BufferAttribute(way, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export class RiverView {
  constructor(scene) {
    const m = new ShaderMaterial({
      name: 'river', glslVersion: GLSL3, transparent: true, side: DoubleSide, depthWrite: false, uniforms: { ...G },
      vertexShader: `precision highp float; in vec3 way; out vec3 vP; out vec3 vW;
void main() { vW = way; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: HEAD + `in vec3 vP; in vec3 vW; out vec4 outCol;
void main() {
  float f = vW.x, s = vW.y, h = vW.z;
  vec3 V = normalize(uEye - vP);
  vec4 a = texture(uNoise, vec2(f * .9, s * .045 - uTime * (.1 + h * .5))), b = texture(uNoise, vec2(f * 2.3 + .4, s * .11 - uTime * (.22 + h)));
  vec3 n = normalize(vec3((a.g - .5) * .5, 1., (b.r - .5) * .5));
  float fres = .04 + .96 * pow(1. - abs(dot(V, n)), 4.);
  // clear green fresh water, deeper in the middle
  vec3 c = mix(vec3(.04, .42, .36), vec3(.01, .2, .24), 1. - f * f) * (uSunCol * .12 + uAmbSky * .75);
  c = mix(c, envCol(reflect(-V, n), 2.2) * .85, fres * .5);
  float white = smoothstep(.66 - h * .4, .9 - h * .25, a.r * .55 + b.g * .55) * smoothstep(.05, .5, h) + smoothstep(.78, .98, abs(f)) * .5 * b.a;
  white = clamp(white + smoothstep(.9, 1., h) * (.35 + .65 * b.r), 0., 1.);
  c = mix(c, (uSunCol * .25 + uAmbSky * .85) * .95, white);
  outCol = finish(c, vP, clamp(.72 + fres * .2 + white * .3, 0., 1.));
}`,
    });
    this.mesh = new Mesh(ribbon(), m); this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 3; scene?.add(this.mesh); this.t = 0;
  }
  /** Spray at the foot of the falls, for whoever is near enough to see it. Returns true if the eye is under the river. */
  update(dt, eye, fx) {
    const far = Math.hypot(eye.x - FALLS.x, eye.z - FALLS.z); this.mesh.visible = far < 2600; if (far > 900) return false;
    if (dt > 0 && fx && (this.t += dt) > 0.07) {
      this.t = 0;
      for (const D of DROPS_AT) { if (Math.hypot(eye.x - D.x, eye.z - D.z) > 240) continue; const q = STREAM[D.i + 1]; fx.burst('splash', [q.x + (Math.random() - 0.5) * q.hw, q.y + 0.3, q.z + (Math.random() - 0.5) * q.hw], [0, 3.2, 0], 3, { spread: 2.6, up: 3.4, size: 2.6 }); }
    }
    const w = streamAt(eye.x, eye.z); return !!w && eye.y < w.y - 0.1 && eye.y > w.y - w.deep - 1;
  }
}
