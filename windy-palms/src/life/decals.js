// Soft shadows under everything that moves, headlight pools and wakes: one draw call of flat quads.
import { InstancedBufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Batch } from './shape.js';

export const SHADOW = 0, BEAM = 1, WAKE = 2, GLOW = 3;
/** Each decal: spot = x y z heading, size = half width, half length, height of the caster (or strength), kind. */
export function makeDecals(max) {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ name: 'life-decal', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`precision highp float; uniform vec3 uSunDir; uniform vec3 uEye; in vec4 spot, size; out vec3 vP; out vec2 vQ; flat out vec4 vS; flat out vec2 vSun; out float vF;
void main() {
  float c = cos(spot.w), s = sin(spot.w); vec2 sun = -uSunDir.xz / max(uSunDir.y, .3) * size.z; vSun = vec2(sun.x * c - sun.y * s, sun.x * s + sun.y * c); vS = size;
  vec2 lo, hi, q = position.xz * .5 + .5; float k = size.w;
  if (k < .5) { lo = min(vec2(0.), vSun) - size.xy - .35; hi = max(vec2(0.), vSun) + size.xy + .35; } else { lo = -size.xy; hi = size.xy; }
  vQ = mix(lo, hi, q); vP = spot.xyz + vec3(vQ.x * c + vQ.y * s, 0., vQ.y * c - vQ.x * s); float l = distance(vP, uEye); vF = 1. - smoothstep(110., 170., l); vP.y += .012 + l * .0007; gl_Position = vF > 0. ? projectionMatrix * viewMatrix * vec4(vP, 1.) : vec4(0., 0., -9., 1.);
}`,
    fragmentShader: HEAD + /* glsl */`in vec3 vP; in vec2 vQ; flat in vec4 vS; flat in vec2 vSun; in float vF; out vec4 outCol;
float slab(vec2 p, vec2 h, float r) { vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main() {
  outCol = vec4(0.);
  if (vS.w < .5) {
    float l2 = max(dot(vSun, vSun), 1e-4), b = clamp(min(vS.x, vS.y) * 1.6, .1, 1.), t = clamp(dot(vQ, vSun) / l2, 0., 1.), r = min(vS.x, vS.y) * .8, cs = 1. - smoothstep(-.06 * b, (.1 + t * .28) * b, slab(vQ - vSun * t, vS.xy * (1. - t * .22), r));
    float under = 1. - smoothstep(-min(vS.x, .45), .3 * b, slab(vQ, vS.xy, r)); float sun = uSunCol.x / (uSunCol.x + 1.2); if (cs * sun > .01) cs *= sunShade(vP, vec3(0., 1., 0.)) * sun; float a = max(cs * .78, under * .62); outCol = vec4(vec3(.09, .05, .15) * a * .35 * (1. - uNight * .7), a);
  } else if (vS.w < 1.5) {   // two beams that widen and fade; vQ.y runs from the bumper forward
    float y = (vQ.y / vS.y * .5 + .5), w = mix(.16, .5, y), x = abs(vQ.x) / vS.x, a = (exp(-pow((x - mix(.2, .12, y)) / w, 2.)) * smoothstep(1., .7, x)) * smoothstep(-.02, .22, y) * pow(1. - y, 1.6) * vS.z; outCol = vec4(vec3(1., .68, .32) * a * .62 * uNight, 0.);
  } else if (vS.w < 2.5) {   // wake: two foam lines opening behind the stern, broken up by drifting noise
    float y = 1. - (vQ.y / vS.y * .5 + .5), x = abs(vQ.x) / vS.x, n = texture(uNoise, vP.xz * .16 + vec2(uTime * .02, 0.)).g; float a = (exp(-pow((x - .22 - y * .7) / (.07 + y * .1), 2.)) + exp(-pow(x / .22, 2.)) * .55 * (1. - y)) * smoothstep(0., .1, y) * pow(1. - y, 1.2) * smoothstep(.3, .56, n + .14) * vS.z; vec3 f = tone((uSunCol * .22 + uAmbSky) * .85); outCol = vec4(f * a, a);
  } else { float d = 1. - min(length(vQ / vS.xy), 1.); outCol = vec4(vec3(1., .16, .1) * d * d * vS.z * uNight, 0.); }
  outCol *= vF;
}` });
  const b = new Batch(g, m, max, { spot: [4, 'f32'], size: [4, 'f32'] }); b.mesh.renderOrder = 4;
  /** Queue one decal; b.at is reset by the owner each frame. */
  b.at = 0; b.put = (x, y, z, yaw, hx, hz, h, kind) => { if (b.at >= max) return; const i = b.at++ * 4, p = b.data.spot, s = b.data.size; p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = yaw; s[i] = hx; s[i + 1] = hz; s[i + 2] = h; s[i + 3] = kind; };
  return b;
}
