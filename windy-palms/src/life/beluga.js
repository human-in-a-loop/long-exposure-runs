// The beluga, drawn: a hundred and forty metres of white whale with a round forehead and a small, pleased mouth.
// Our own. It is drawn about the place where the rider stands, on top of its head, nose towards +z.
import { Mesh, ShaderMaterial, GLSL3 } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape } from './shape.js';
import { TAU } from '../core/math.js';

const VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime, uBeat; in vec4 dye; out vec3 vP, vN, vCol;
void main() {
  vec3 p = position, n = normal;
  // the back half beats up and down, harder towards the flukes; the head hardly moves, or the rider would be thrown
  float k = clamp((-22. - p.z) / 95., 0., 1.), w = uTime * uBeat + p.z * .032; p.y += sin(w) * k * k * 9.;
  float e = clamp((abs(p.x) - 13.) / 16., 0., 1.) * step(-40., p.z); p.y += sin(uTime * uBeat * .7) * e * 3.5;
  vec4 q = modelMatrix * vec4(p, 1.); vP = q.xyz; vN = normalize(mat3(modelMatrix) * n); vCol = pow(dye.rgb, vec3(2.2)) * dye.a; gl_Position = projectionMatrix * viewMatrix * q;
}`;
const FRAG = HEAD + /* glsl */`in vec3 vP, vN, vCol; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); if (dot(n, V) < 0.) n = -n;
  float depth = max(0., -6. - vP.y), dark = smoothstep(0., 90., depth);
  vec3 L = uLamp.xyz - vP; float d = max(length(L), .001), lamp = uLamp.w * (max(dot(n, L / d), 0.) * .8 + .2) / (1. + d * d * .0006);
  vec3 above = uAmbSky * (.62 + .3 * n.y) + uSunCol * .3 * max(dot(n, uSunDir), 0.), below = vec3(.1, .2, .3) * (.55 + .45 * n.y) + vec3(.02, .05, .08);
  vec3 c = vCol * (mix(above, below, dark) + lamp * .6) + vec3(.03, .12, .16) * pow(1. - max(dot(n, V), 0.), 3.) * dark;
  float l = length(vP - uEye);
  if (uEye.y < -6.15) c = mix(c, deepCol(uEye.y), (1. - exp(-l * .0026 * uMurk)) * .92);
  else if (vP.y < -6.15) c = mix(c, deepCol(vP.y), (1. - exp(-(-6.15 - vP.y) * .045)) * .9);
  outCol = vec4(tone(c), 1.);
}`;

const SKIN = 0xf2f5fb, PALE = 0xfbf3f4, SHADE = 0xcdd8ea, DARK = 0x1b1e2c;
/** Rings along it: [z, half width, half height, middle height, how far the belly colour comes up]. */
const BODY = [[26, 0.6, 0.6, -15], [24.5, 5, 3.6, -15.4], [21, 7, 5.2, -15.4], [18.5, 8, 7, -13.5], [15, 10, 10, -11], [8, 11.6, 11.6, -11.6], [0, 12.8, 12.7, -12.8], [-14, 15.6, 15.3, -15.6], [-32, 17, 16.6, -17.2], [-52, 14.6, 14.4, -16.2], [-72, 9.8, 10, -14.2], [-90, 5.2, 6, -13.2], [-102, 3, 3.8, -13], [-112, 2, 2, -13]];

export function model() {
  const s = new Shape({ gloss: 0.6 }), N = 28, ring = ([z, rx, ry, cy]) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU; return [Math.cos(a) * rx, cy + Math.sin(a) * ry, z]; });
  // skin, ring by ring, from the tail forwards, paler underneath
  const R = [...BODY].reverse().map(ring);
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N, under = Math.sin((j + 0.5) / N * TAU); s.with({ c: under < -0.75 ? PALE : under < -0.45 ? SHADE : SKIN }, () => s.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j])); }
  s.with({ c: SKIN }, () => { s.poly(R.at(-1)); s.poly([...R[0]].reverse()); });
  // flukes, notched in the middle
  s.with({ c: SKIN }, () => { for (const e of [1, -1]) s.leaf([[0, -12.6, -107], [e * 9, -12.8, -108], [e * 24, -13.4, -119], [e * 20, -13.2, -122], [e * 9, -12.8, -118], [0, -12.8, -114]]); });
  // flippers, short and round
  s.with({ c: SHADE }, () => { for (const e of [1, -1]) s.leaf([[e * 12, -20, 2], [e * 22, -23, -1], [e * 29, -28, -9], [e * 28, -29, -15], [e * 21, -27, -15], [e * 12, -23, -10]]); });
  // eyes with a glint, the mouth turned up at the corners, and the blowhole beside the rider
  for (const e of [1, -1]) {
    s.with({ c: DARK }, () => s.at(e * 10.35, -13, 14.5, () => s.ball(0.9, 1.5, 1.7, 10, 7)));
    s.with({ c: 0xffffff }, () => s.at(e * 11.2, -12.4, 15.2, () => s.ball(0.25, 0.45, 0.45, 6, 4)));
    const lip = [[0.4, -16.4, 25.9], [4.9, -16.8, 24.4], [7.2, -17.4, 21], [8.6, -17.9, 18], [10.4, -17.6, 14.6], [11.3, -15.8, 11.4]];
    s.with({ c: 0x8d6a78 }, () => { for (let i = 0; i + 1 < lip.length; i++) { const a = lip[i], b = lip[i + 1]; s.rod([e * a[0], a[1], a[2]], [e * b[0], b[1], b[2]], 0.34); } });
    s.with({ c: 0xf3b8c4 }, () => s.at(e * 10.9, -15.2, 9.5, () => s.ball(0.55, 1.3, 2, 9, 6)));
  }
  s.with({ c: DARK }, () => s.at(3.2, -0.55, -5, () => s.ball(1.4, 0.35, 0.8, 10, 5)));
  return s;
}

export class BelugaView {
  constructor(scene) {
    const g = model().geometry(64); g.instanceCount = 1;
    this.beat = { value: 1.2 };
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'beluga', glslVersion: GLSL3, uniforms: { ...G, uBeat: this.beat }, vertexShader: VERT, fragmentShader: FRAG }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene?.add(this.mesh);
  }
  /** h: the beluga as the rides list has it (x, y, z, q), or nothing. eye: where we look from. */
  update(h, eye) {
    const show = !!h && !h.gone && h.x !== undefined && Math.hypot(h.x - eye.x, h.z - eye.z) < 3000;
    this.mesh.visible = show; if (!show) return;
    this.mesh.position.set(h.x, h.y, h.z); this.mesh.quaternion.set(h.q[0], h.q[1], h.q[2], h.q[3]);
  }
}
