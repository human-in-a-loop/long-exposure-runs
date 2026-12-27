// Old Windy: a district of the city that went under a long time ago and never quite switched off. Leaning towers with the
// lights still on, an avenue full of cars, a clock that runs backwards, a statue, the number 9 bus and an octopus who is
// still waiting for it.
//
// This file also holds the little underwater drawing kit that the other deep places share (the part headed "the kit").
import { definePlace, defineChaos } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { ink, inkWidth } from '../../life/letters.js';
import { bedColour, detailed, SIDE, X0, Z0, ACROSS } from '../../life/floor.js';
import { Builder } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { seabed } from '../../world/isle.js';
import { current } from '../../world/seas.js';
import { HEAD } from '../../render/glsl.js';
import { G } from '../../render/globals.js';
import { ShaderMaterial, GLSL3, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, DynamicDrawUsage, Mesh, Vector3, Vector4, DoubleSide, AdditiveBlending } from '../../../vendor/three.min.js';
import { TAU, clamp, clamp01, lerp, smoothstep } from '../../core/math.js';

// =================================================================================================== the kit
// Why draw by hand: with the eye well under in open water the city scene (and so every pack's builder geometry) is not
// drawn, and the built-in materials are lost in the blue thirty metres from the diver. So static scenery is modelled with a
// Builder of our own and turned into meshes; whatever is solid in it is copied, unseen, into the place's builder to stand on.

/** What MAT.GLOW's aux byte does. 32 to 255: a window with that seed, lit most of the time. SWAY is added to any other. */
export const SHINE = { STEADY: 0, PULSE: 1, TWINKLE: 2, HUE: 3, BLINK: 4, RED: 5, AMBER: 6, GREEN: 7, SWAY: 8 };
/** Style of something that gives off its own light. */
export const glowing = (c, aux = 0) => ({ c, mat: MAT.GLOW, aux, solid: false });
/** Style of an ordinary lit surface. */
export const painted = (c, solid = false) => ({ c, mat: MAT.PAINT, solid });

const LIGHTS = 6;
const FRAG = HEAD + /* glsl */`
uniform vec4 uPL[${LIGHTS}]; uniform vec3 uPC[${LIGHTS}];
in vec3 vP, vN, vC; in float vGlow, vAlpha, vFade; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = uEye - vP; float d = length(V); V /= max(d, 1e-3); float ndv = dot(n, V); if (ndv < 0.) { n = -n; ndv = -ndv; }
  vec3 L = uLamp.xyz - vP; float l2 = dot(L, L);
  vec3 light = mix(vec3(.034, .056, .1), vec3(.15, .31, .43), n.y * .5 + .5) + vec3(.075, .135, .19) * max(dot(n, vec3(.44, .74, -.5)), 0.)
    + vec3(.62, .82, 1.) * (uLamp.w * (max(dot(n, L * inversesqrt(l2 + .01)), 0.) * .75 + .25) / (1. + l2 * .0024));
  for (int i = 0; i < ${LIGHTS}; i++) { vec3 q = uPL[i].xyz - vP; float s = dot(q, q), a = max(1. - s * uPL[i].w, 0.); light += uPC[i] * (a * a * (max(dot(n, q * inversesqrt(s + .01)), 0.) * .7 + .3)); }
  vec3 c = vC * light + vec3(.012, .05, .085) * pow(1. - ndv, 3.);
  c = mix(c, vC * (1.55 + .2 * sin(uTime * 1.7 + vP.x * .31 + vP.z * .23)), vGlow);
  float far = 1. - exp(-d * .0085 * uMurk);
  c = mix(c, deepCol(uEye.y) + vec3(0., .004, .009), max(far * (1. - .72 * vGlow), vFade));
#ifdef GLASS
  outCol = vec4(tone(c), clamp(vAlpha + .55 * pow(1. - ndv, 1.6) + .22 * vGlow, 0., .95) * (1. - .65 * far));
#else
  outCol = vec4(tone(c), 1.);
#endif
}`;

const STATIC_VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime; in vec4 tint, kind;
out vec3 vP, vN, vC; out float vGlow, vAlpha, vFade;
float h1(float n) { return fract(sin(n * 91.7) * 4375.85); }
void main() {
  vec3 p = position, c = pow(tint.rgb, vec3(2.2)); float m = kind.x, x = kind.y, a = tint.a, glow = 0., sway = 0.; vAlpha = a; vFade = 0.;
  if (abs(m - ${MAT.GLOW}.) < .5) {
    glow = 1.;
    if (x > 31.5) {                                                            // a window: mostly on, now and then off, a few gutter
      float s = x / 255., on = step(.14, h1(s * 13. + floor(uTime * (.06 + .08 * h1(s)) + s * 7.)));
      if (h1(s * 3.) > .93) on *= step(.35, fract(sin(floor(uTime * 11.) + s * 99.) * 43.7));
      c *= .13 + .87 * on; glow = on;
    } else {
      if (x > 7.5) { sway = a; x -= 8.; }
      if (x > .5 && x < 1.5) c *= .64 + .36 * sin(uTime * 1.6 + p.x * .21 + p.y * .17 + p.z * .19);
      else if (x > 1.5 && x < 2.5) c *= .55 + .7 * pow(abs(sin(uTime * 2.1 + p.x * 3.1 + p.y * 2.3 + p.z * 2.7)), 4.);
      else if (x > 2.5 && x < 3.5) c = dot(c, vec3(.45)) * (vec3(.6) + .6 * cos(uTime * .55 + (p.x + p.y * 2. + p.z) * .13 + vec3(0., 2.09, 4.19))) * 1.7;
      else if (x > 3.5 && x < 4.5) { float on = step(0., sin(uTime * 5.5 + floor(p.x * .13) * 2.1)); c *= .15 + .85 * on; glow = on; }
      else if (x > 4.5 && x < 7.5) { float t = mod(uTime + floor(p.x / 9.) * 3.7 + floor(p.z / 9.) * 1.9, 10.), on = x < 5.5 ? step(t, 4.6) : x < 6.5 ? step(4.6, t) * step(t, 5.6) : step(5.6, t); c *= .1 + 1.1 * on; glow = .15 + .85 * on; }
    }
  } else if (abs(m - ${MAT.LEAF}.) < .5) { sway = a; vAlpha = 1.; }
  else if (abs(m - ${MAT.SAND}.) < .5) vFade = 1. - a;
#ifndef GLASS
  else c *= a;                                                                // baked shade; for see-through things the same byte is how solid they are
#endif
  if (sway > 0.) { p.x += sin(uTime * .8 + p.y * .17 + p.z * .31) * sway * 1.6; p.z += cos(uTime * .63 + p.y * .21 + p.x * .27) * sway * 1.2; }
  vP = p; vN = normal; vC = c; vGlow = glow; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

// herd.js's moving parts, and a few more for sea things: 10 dangling tentacles, 11 an eel, 12 an otter, 13 drumming arms
// (about y = wing), 14 a swaying stem, 15 flippers (beyond |x| = hip), 16 an octopus's arms (beyond radius hip)
export const MOVE = { TENTACLE: 10, EEL: 11, UNDULATE: 12, DRUM: 13, STEM: 14, FLIPPER: 15, ARMS: 16 };
const CRIT_VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime; uniform vec4 uPivot;
in vec4 dye, part, iPos, iRot, iAnim, iTint; out vec3 vP, vN, vC; out float vGlow, vAlpha, vFade;
vec2 turnA(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
void main() {
  vec3 q = position, n = normal; float p = part.x, t = uTime * iAnim.y + iAnim.x, A = iAnim.z;
  vec3 col = part.y > .5 && part.y < 1.5 ? pow(iTint.rgb, vec3(2.2)) : pow(dye.rgb, vec3(2.2));
  if (p < .5) {}
  else if (p < 2.5) { if (q.y < uPivot.x) { float s = sin(t + (p > 1.5 ? 3.14159 : 0.)), k = (uPivot.x - q.y) / max(uPivot.x, .001); q.z += s * k * uPivot.x * .42 * A; q.y += max(0., cos(t + (p > 1.5 ? 3.14159 : 0.))) * k * uPivot.x * .16 * A; } }
  else if (p < 3.5) { float a = sin(t) * .75 * A * sign(q.x); vec2 o = vec2(0., uPivot.y); q.xy = o + turnA(q.xy - o, a); n.xy = turnA(n.xy, a); }
  else if (p < 4.5) { float a = sin(t * .5) * .45 * A * clamp((uPivot.z - q.z) / max(abs(uPivot.z) + .5, .5), 0., 1.5); vec2 o = vec2(0., uPivot.z); q.xz = o + turnA(q.xz - o, a); n.xz = turnA(n.xz, a); }
  else if (p < 5.5) q.y += sin(t * .35) * .24 * A * max(0., q.z - uPivot.w);
  else if (p < 6.5) { q.xz = turnA(q.xz, t); n.xz = turnA(n.xz, t); }
  else if (p < 7.5) { float s = sin(t); q.xz *= 1. + s * .14 * A; q.y *= 1. - s * .1 * A; }
  else if (p < 8.5) { float w = max(0., uPivot.z - q.z); q.x += sin(t - w * 1.6 / max(uPivot.y, .3)) * w * .16 * A; }
  else if (p < 9.5) q.y += sin(t * .8) * abs(q.x) * .22 * A;
  else if (p < 10.5) { float w = max(0., uPivot.x - q.y); q.x += sin(t + q.y * 2.2 + q.z * 1.3) * w * .2 * A; q.z += cos(t * .83 + q.y * 1.9 + q.x * 1.1) * w * .2 * A; }
  else if (p < 11.5) q.x += sin(t - q.z * 1.9) * .34 * A;
  else if (p < 12.5) q.y += sin(t - q.z * 2.2) * .12 * A;
  else if (p < 13.5) { float a = sin(t + (q.x > 0. ? 0. : 3.14159)) * .5 * A; vec2 o = vec2(uPivot.y, 0.); q.yz = o + turnA(q.yz - o, a); n.yz = turnA(n.yz, a); }
  else if (p < 14.5) q.x += sin(t + q.y * .8) * q.y * .07 * A;
  else if (p < 15.5) q.y += sin(t + q.z * .25) * max(0., abs(q.x) - uPivot.x) * .34 * A;
  else { float r = max(0., length(q.xz) - uPivot.x); q.y += sin(t + r * 2.4 + atan(q.z, q.x) * 3.) * r * .15 * A; }
  q *= iPos.w; q.xy = turnA(q.xy, iRot.z); n.xy = turnA(n.xy, iRot.z); q.yz = turnA(q.yz, -iRot.y); n.yz = turnA(n.yz, -iRot.y);
  float cy = cos(iRot.x), sy = sin(iRot.x); q.xz = vec2(q.x * cy + q.z * sy, q.z * cy - q.x * sy); n.xz = vec2(n.x * cy + n.z * sy, n.z * cy - n.x * sy);
  q += iPos.xyz; vP = q; vN = n; vGlow = part.z > 5.5 ? 1. : 0.; vAlpha = dye.a; vFade = 0.;
#ifdef GLASS
  vC = col;
#else
  vC = col * (vGlow > .5 ? 1. : dye.a);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;

// soft halos, bubbles that rise and start again, and specks of plankton: one set of camera-facing squares
const SPRITE_VERT = /* glsl */`precision highp float; uniform float uTime, uMurk; in vec4 spot, path, hue; out vec2 vQ; out vec3 vC; out float vKind;
void main() {
  vec3 p = spot.xyz; float r = spot.w, k = hue.a * 2.;
  if (path.x > 0.) {
    float f = fract(uTime * path.y / path.x + path.z); p.y += f * path.x; p.x += sin(uTime * 1.3 + path.z * 40.) * .35; p.z += cos(uTime * 1.1 + path.z * 27.) * .35;
    k *= smoothstep(0., .08, f) * (1. - smoothstep(.85, 1., f));
  } else k *= 1. + .14 * sin(uTime * 1.9 + p.x * 1.7 + p.z * 2.3);
  vec4 c = viewMatrix * vec4(p, 1.); float l = -c.z;
  k *= smoothstep(.6, 2.6, l) * exp(-max(l, 0.) * .0068 * uMurk);
  if (path.w < .5) c.xyz *= 1. - min(.9, r * .45) / max(l, 1.);          // halos are pulled forward so that what they sit on does not cut them
  c.xy += position.xy * r * (1. + l * .004);
  vQ = position.xy; vC = hue.rgb * k; vKind = path.w; gl_Position = r > .001 && k > .003 ? projectionMatrix * c : vec4(0., 0., -9., 1.);
}`;
const SPRITE_FRAG = /* glsl */`precision highp float; in vec2 vQ; in vec3 vC; in float vKind; out vec4 outCol;
void main() {
  float r = length(vQ), d = max(1. - r, 0.);
  float v = vKind < .5 ? d * d * .5 + pow(d, 10.) * .7 : vKind < 1.5 ? smoothstep(.5, .82, r) * smoothstep(1., .9, r) * .75 + .1 * d + smoothstep(.3, 0., length(vQ - vec2(-.3, .34))) : d * d;
  outCol = vec4(vC * v, 1.);
}`;

const BEAM_VERT = /* glsl */`precision highp float; in vec4 tint; out vec3 vP, vN; out vec4 vT; void main() { vP = position; vN = normal; vT = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BEAM_FRAG = /* glsl */`precision highp float; uniform float uTime, uMurk; uniform vec3 uEye; in vec3 vP, vN; in vec4 vT; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = uEye - vP; float d = length(V); V /= max(d, 1e-3);
  float k = pow(abs(dot(n, V)), 2.) * vT.a * (.75 + .25 * sin(uTime * 1.2 + vP.x * .5 + vP.z * .37 - vP.y * .1)) * exp(-d * .0055 * uMurk) * smoothstep(1.5, 10., d);
  outCol = vec4(vT.rgb * k, 1.);
}`;

const lin = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255].map((v) => Math.pow(v, 2.2));

/** Camera-facing squares: halos (kind 0), bubbles (1) and specks (2). */
export class Sprites {
  constructor(max) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.spot = new InstancedBufferAttribute(new Float32Array(max * 4), 4); this.path = new InstancedBufferAttribute(new Float32Array(max * 4), 4); this.hue = new InstancedBufferAttribute(new Uint8Array(max * 4), 4, true);
    for (const [name, a] of [['spot', this.spot], ['path', this.path], ['hue', this.hue]]) { a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); }
    g.instanceCount = 0; this.g = g; this.max = max; this.n = 0; this.dirty = false;
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'deep-sprites', glslVersion: GLSL3, uniforms: G, vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 8;
  }
  /** World position, radius, colour, strength 0 to 2, and for risers: height climbed, speed, phase 0 to 1, kind. */
  set(i, x, y, z, r, colour, power = 1, span = 0, speed = 0, phase = 0, kind = 0) {
    this.spot.array.set([x, y, z, r], i * 4); this.path.array.set([span, speed, phase, kind], i * 4); this.hue.array.set([colour >> 16 & 255, colour >> 8 & 255, colour & 255, clamp01(power / 2) * 255], i * 4); this.dirty = true;
  }
  add(...q) { if (this.n >= this.max) return -1; this.set(this.n, ...q); this.g.instanceCount = ++this.n; return this.n - 1; }
  move(i, x, y, z) { if (i < 0) return; const a = this.spot.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; this.dirty = true; }
  power(i, p) { if (i < 0) return; const v = Math.round(clamp01(p / 2) * 255), a = this.hue.array; if (a[i * 4 + 3] !== v) { a[i * 4 + 3] = v; this.dirty = true; } }
  flush() { if (this.dirty) { this.spot.needsUpdate = this.path.needsUpdate = this.hue.needsUpdate = true; this.dirty = false; } }
}

/** A Builder's triangles as one mesh of our own. */
function meshOf(src, material) {
  const vis = src.vis.view(), idx = src.idx.view(); let n = 0; for (let i = 0; i < vis.length; i++) if (vis[i]) n++;
  if (!n) return null;
  const I = new Uint32Array(n * 3); let k = 0; for (let i = 0; i < vis.length; i++) if (vis[i]) { I[k++] = idx[i * 3]; I[k++] = idx[i * 3 + 1]; I[k++] = idx[i * 3 + 2]; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(src.pos.view().slice(), 3)); g.setAttribute('normal', new BufferAttribute(src.nrm.view().slice(), 3)); g.setAttribute('tint', new BufferAttribute(src.col.view().slice(), 4, true)); g.setAttribute('kind', new BufferAttribute(src.mt.view().slice(), 4)); g.setIndex(new BufferAttribute(I, 1));
  g.computeBoundingSphere(); g.boundingSphere.radius += 4; const m = new Mesh(g, material); m.matrixAutoUpdate = false; return m;
}
/** Copy what is solid in our own Builder into the place's, unseen: that is what a diver stands on and bumps into. */
function mirror(src, b, kx, kz) {
  const idx = src.idx.view(), surf = src.surf.view(), P = src.pos.view(), N = src.nrm.view(), map = new Map();
  for (let i = 0; i < surf.length; i++) {
    if (surf[i] === 255) continue;
    const S = { ...b.S, vis: false, solid: true, surf: surf[i] }, ids = [0, 1, 2].map((q) => { const v = idx[i * 3 + q]; let w = map.get(v); if (w === undefined) { w = b.vert(P[v * 3] - kx, P[v * 3 + 1], P[v * 3 + 2] - kz, N[v * 3], N[v * 3 + 1], N[v * 3 + 2], 0, 0, S); map.set(v, w); } return w; });
    b.tri(ids[0], ids[1], ids[2], S);
  }
}

const creature = (glass, U, pivot) => new ShaderMaterial({ name: glass ? 'deep-jelly' : 'deep-critter', glslVersion: GLSL3, uniforms: { ...U, uPivot: { value: pivot } }, vertexShader: (glass ? '#define GLASS\n' : '') + CRIT_VERT, fragmentShader: (glass ? '#define GLASS\n' : '') + FRAG, side: DoubleSide, transparent: glass, depthWrite: !glass });
/** A herd.js Herd lit like everything else down here. opts as Herd's, plus glass: true for see-through ones. */
export function deepHerd(shape, max, U, opts = {}) {
  const h = new Herd(shape, max, opts); h.mesh.material.dispose();
  h.mesh.material = creature(!!opts.glass, U, new Vector4(opts.hip ?? 1, opts.wing ?? 1, opts.tail ?? -0.5, opts.neck ?? 0));
  if (opts.glass) h.mesh.renderOrder = 6;
  return h;
}
const noLights = () => ({ ...G, uPL: { value: Array.from({ length: LIGHTS }, () => new Vector4(0, -999, 0, 1)) }, uPC: { value: Array.from({ length: LIGHTS }, () => new Vector3()) } });
const TROUBLE_LIGHT = noLights();
/** The same for a crowd that belongs to a piece of trouble (c.herd makes it once and keeps it). */
export function troubleHerd(c, name, make, max, opts = {}) {
  const h = c.herd(name, make, max, opts);
  if (h.mesh?.material && !h.deep) { h.deep = true; h.mesh.material.dispose(); h.mesh.material = creature(!!opts.glass, TROUBLE_LIGHT, new Vector4(opts.hip ?? 1, opts.wing ?? 1, opts.tail ?? -0.5, opts.neck ?? 0)); if (opts.glass) h.mesh.renderOrder = 6; }
  return h;
}

/**
 * Everything one deep place draws. m, glass and beam are Builders in the place's own coordinates (y is world height):
 * solid scenery, see-through scenery, and shafts of light. Call finish() last.
 */
export function deepScene(k, b) {
  const U = noLights(), lights = U.uPL.value, cols = U.uPC.value, m = new Builder(), glass = new Builder(), beam = new Builder();
  for (const q of [m, glass, beam]) q.T = [k.x, 0, k.z];
  const sprites = new Sprites(700), herds = [], meshes = [], lives = []; let used = 0;
  const sc = {
    m, glass, beam, sprites, U,
    /** A lamp of the place's own (six at most). */
    light(x, y, z, colour, reach = 14, power = 1) { if (used >= LIGHTS) return -1; const c = lin(colour); lights[used].set(k.x + x, y, k.z + z, 1 / (reach * reach)); cols[used].set(c[0] * power, c[1] * power, c[2] * power); return used++; },
    moveLight(i, x, y, z) { if (i >= 0) { lights[i].x = k.x + x; lights[i].y = y; lights[i].z = k.z + z; } },
    halo(x, y, z, r, colour, power = 1) { return sprites.add(k.x + x, y, k.z + z, r, colour, power); },
    /** n bubbles climbing `span` metres from about (x, y, z). */
    bubbles(x, y, z, { n = 10, span = 30, speed = 2.2, r = 0.2, colour = 0x9fe8ff, spread = 0.8 } = {}) {
      for (let i = 0; i < n; i++) sprites.add(k.x + x + (k.rand() - 0.5) * spread, y, k.z + z + (k.rand() - 0.5) * spread, r * (0.5 + k.rand()), colour, 0.9, span * (0.7 + k.rand() * 0.5), speed * (0.7 + k.rand() * 0.6), k.rand(), 1);
    },
    /** Specks drifting in the water, here and there within radius R between two heights above the bed. */
    plankton(n, R, lo, hi, colours) {
      for (let i = 0; i < n; i++) { const a = k.rand() * TAU, d = Math.sqrt(k.rand()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d, y = seabed(k.x + x, k.z + z) + lo + k.rand() * (hi - lo); sprites.add(k.x + x, y, k.z + z, 0.07 + k.rand() * 0.12, colours[i % colours.length], 0.8, 3 + k.rand() * 5, 0.15 + k.rand() * 0.3, k.rand(), 2); }
    },
    herd(shape, max, opts) { const h = deepHerd(shape, max, U, opts); herds.push(h); return h; },
    onLife(fn) { lives.push(fn); },
    /** A golden donut with a golden halo, which goes out once it has been found. */
    gold(id, x, y, z) {
      k.secret(id, [x, y, z]); const i = sc.halo(x, y, z, 2.1, 0xffbf30, 0.7), key = `${k.P.id}:${id}`;
      lives.push((dt, t, c) => sprites.power(i, c.game?.records?.secrets?.[key] ? 0 : 0.7)); const s = k.secrets[k.secrets.length - 1]; s.halo = i; return s;   // move s.p and the halo together
    },
    finish() {
      const solid = new ShaderMaterial({ name: 'deep-scene', glslVersion: GLSL3, uniforms: U, vertexShader: STATIC_VERT, fragmentShader: FRAG, side: DoubleSide });
      const see = new ShaderMaterial({ name: 'deep-scene-glass', glslVersion: GLSL3, uniforms: U, vertexShader: '#define GLASS\n' + STATIC_VERT, fragmentShader: '#define GLASS\n' + FRAG, side: DoubleSide, transparent: true, depthWrite: false });
      const shaft = new ShaderMaterial({ name: 'deep-beam', glslVersion: GLSL3, uniforms: G, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending });
      for (const q of [meshOf(m, solid), meshOf(glass, see), meshOf(beam, shaft), sprites.mesh]) if (q) meshes.push(k.add(q));
      if (meshes.length > 1) { const g = meshes.find((q) => q.material === see); if (g) g.renderOrder = 6; const s = meshes.find((q) => q.material === shaft); if (s) s.renderOrder = 7; }
      for (const h of herds) k.add(h.mesh);
      mirror(m, b, k.x, k.z);
      let shown = null;
      k.onLife((dt, t, c) => {
        const under = c.eye.y < -1;                    // from above the sea none of it can be made out, so none of it is drawn
        if (under !== shown) { shown = under; for (const q of meshes) q.visible = under; if (!under) for (const h of herds) h.flush(0); }
        if (!under) return;
        for (const f of lives) f(dt, t, c); sprites.flush();
      });
      return sc;
    },
  };
  return sc;
}

/** How high the drawn sea floor lies here (it is coarser than the true bed, and only so far out is it drawn at all). */
export function drawnBed(x, z) {
  const i = Math.floor((x - X0) / SIDE), j = Math.floor((z - Z0) / SIDE); if (i < 0 || j < 0 || i >= ACROSS || j >= ACROSS) return -1e9;
  const x0 = X0 + i * SIDE, z0 = Z0 + j * SIDE, cells = detailed(x0, z0) ? 24 : 6, s = SIDE / cells, ci = Math.min(cells - 1, Math.floor((x - x0) / s)), cj = Math.min(cells - 1, Math.floor((z - z0) / s)), u = (x - x0) / s - ci, v = (z - z0) / s - cj;
  const at = (a, c) => seabed(x0 + (ci + a) * s, z0 + (cj + c) * s), y00 = at(0, 0), y11 = at(1, 1);
  if (u >= v) { const y10 = at(1, 0); return y00 + (y10 - y00) * u + (y11 - y10) * v; }
  const y01 = at(0, 1); return y00 + (y01 - y00) * v + (y11 - y01) * u;
}
/** The top of the bed as it is seen: whichever of the true bed and the drawn floor is higher. World coordinates. */
export const bedTop = (x, z) => Math.max(seabed(x, z), drawnBed(x, z));

/**
 * The bed round a place, fading into the dark at the rim: for places past the edge of the drawn floor, and as a skin over
 * the drawn floor where a diver ought to stand on what they see. colour(x, z, c) may repaint it (local coordinates).
 */
export function floorDisc(sc, k, R, { rings = 30, spokes = 56, lift = 0, solid = false, colour, height = bedTop } = {}) {
  const m = sc.m, ids = [];
  for (let i = 0; i <= rings; i++) {
    const d = R * Math.pow(i / rings, 1.2), a = 1 - smoothstep(0.7, 1, i / rings);
    ids.push(Array.from({ length: i ? spokes : 1 }, (_, j) => {
      const q = (j + (i % 2) * 0.5) / spokes * TAU, x = Math.cos(q) * d, z = Math.sin(q) * d, wx = k.x + x, wz = k.z + z, y = height(wx, wz) + lift - (i === rings ? 1.5 : 0);
      const nx = height(wx - 1.5, wz) - height(wx + 1.5, wz), nz = height(wx, wz - 1.5) - height(wx, wz + 1.5), l = Math.hypot(nx, 3, nz), base = bedColour(wx, y, wz, 1)[0];
      return m.vert(x, y, z, nx / l, 3 / l, nz / l, 0, 0, { ...m.S, c: colour ? colour(x, z, base) : base, mat: MAT.SAND, surf: SURF.SAND, solid }, a);
    }));
  }
  const S = { ...m.S, mat: MAT.SAND, surf: SURF.SAND, solid };
  for (let j = 0; j < spokes; j++) m.tri(ids[0][0], ids[1][(j + 1) % spokes], ids[1][j], S);
  for (let i = 1; i < rings; i++) for (let j = 0; j < spokes; j++) {
    const a = ids[i][j], b = ids[i][(j + 1) % spokes], c = ids[i + 1][(j + 1) % spokes], d = ids[i + 1][j];
    m.tri(a, b, c, S); m.tri(a, c, d, S);
  }
}

/** Rings of points round a path, tapering from r0 to r1: arms, stalks and tentacles. Each point carries its normal. */
function rings(pts, r0, r1, seg) {
  const n = pts.length; let l = null;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)]; let tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    l ||= Math.abs(ty) > 0.9 ? [1, 0, 0] : [tz, 0, -tx]; const d = l[0] * tx + l[1] * ty + l[2] * tz; l = [l[0] - tx * d, l[1] - ty * d, l[2] - tz * d]; const ll = Math.hypot(...l) || 1; l = l.map((v) => v / ll);
    const u = [ty * l[2] - tz * l[1], tz * l[0] - tx * l[2], tx * l[1] - ty * l[0]], r = lerp(r0, r1, n > 1 ? i / (n - 1) : 0);
    return Array.from({ length: seg }, (_, k) => { const q = TAU * k / seg, co = Math.cos(q), si = Math.sin(q), nx = l[0] * co + u[0] * si, ny = l[1] * co + u[1] * si, nz = l[2] * co + u[2] * si; return [p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz]; });
  });
}
/** A tapering round limb in a Builder. ao: a number, or a function of 0 to 1 along it (sway, or see-through). */
export function limb(b, pts, r0, r1, seg, style, ao) {
  const S = b._s(style), R = rings(pts, r0, r1, seg), ids = R.map((ring, i) => ring.map((v) => b.vert(v[0], v[1], v[2], v[3], v[4], v[5], 0, 0, S, typeof ao === 'function' ? ao(i / (R.length - 1)) : ao)));
  for (let i = 0; i + 1 < ids.length; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; b.tri(ids[i][k], ids[i][j], ids[i + 1][j], S); b.tri(ids[i][k], ids[i + 1][j], ids[i + 1][k], S); }
}
/** The same in a Shape. */
export function shapeLimb(s, pts, r0, r1, seg = 6) {
  const R = rings(pts, r0, r1, seg);
  for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; s.quad(R[i][k], R[i][j], R[i + 1][j], R[i + 1][k]); }
}
/** An ellipsoid in a Builder. */
export function blob(b, x, y, z, rx, ry, rz, style, seg = 10, levels = 6, ao) {
  const S = b._s(style), ids = [];
  for (let j = 0; j <= levels; j++) { const t = Math.PI * j / levels, st = Math.sin(t), ct = -Math.cos(t); ids.push(Array.from({ length: seg + 1 }, (_, i) => { const a = TAU * i / seg, ca = Math.cos(a), sa = Math.sin(a), nx = st * ca / rx, ny = ct / ry, nz = st * sa / rz, l = Math.hypot(nx, ny, nz); return b.vert(x + rx * st * ca, y + ry * ct, z + rz * st * sa, nx / l, ny / l, nz / l, 0, 0, S, ao); })); }
  for (let j = 0; j < levels; j++) for (let i = 0; i < seg; i++) { b.tri(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], S); b.tri(ids[j][i], ids[j + 1][i + 1], ids[j + 1][i], S); }
}
/** A few ribbons of weed that wave, from (x, y, z). */
export function weed(b, rand, x, y, z, h, c, blades = 4, glow = false) {
  const S = glow ? { c, mat: MAT.GLOW, aux: SHINE.SWAY, solid: false } : { c, mat: MAT.LEAF, solid: false };
  for (let i = 0; i < blades; i++) {
    const bx = x + (rand() - 0.5) * 1.4, bz = z + (rand() - 0.5) * 1.4, H = h * (0.55 + rand() * 0.6), w = 0.12 + rand() * 0.14, a = rand() * TAU, wx = Math.cos(a) * w, wz = Math.sin(a) * w, lx = (rand() - 0.5) * H * 0.25, lz = (rand() - 0.5) * H * 0.25, N = 4;
    for (let s = 0; s < N; s++) {
      const t0 = s / N, t1 = (s + 1) / N, p = (t, e) => [bx + lx * t * t + wx * (1 - t * 0.7) * e, y + H * t, bz + lz * t * t + wz * (1 - t * 0.7) * e], a0 = t0 * t0 * H * 0.09, a1 = t1 * t1 * H * 0.09;
      b.poly([p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1)], S, { ao: [a0, a0, a1, a1] });
    }
  }
}
/** Glowing lettering on a dark board, centred on (0, 0, 0), readable from both sides. Call inside b.at(). */
export function neon(b, text, px, colour, back = 0x1a2438) {
  const w = inkWidth(text) * px, h = 7 * px;
  if (back !== null) b.box(-w / 2 - px * 1.5, -px * 1.5, -0.08, w / 2 + px * 1.5, h + px * 1.5, 0.08, painted(back), { faces: 'xXYyzZ' });
  for (const side of [-1, 1]) ink(text, (u0, u1, v0, v1) => {
    const x0 = side * (u0 * px - w / 2), x1 = side * (u1 * px - w / 2), y1 = h - v0 * px, y0 = h - v1 * px, z = side * 0.1;
    b.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], glowing(colour));
  });
}
/** A small fish, about 1.1 m at scale 1, facing +Z. Slot 1 = body. */
export function fishShape() {
  const s = new Shape({ gloss: 0.85, slot: 1 });
  s.body([[-0.34, 0.03, -0.05, 0.05], [-0.12, 0.11, -0.16, 0.18], [0.2, 0.14, -0.19, 0.22], [0.42, 0.09, -0.12, 0.14], [0.5, 0.02, -0.02, 0.03]], { r: 0.08 });
  s.with({ part: PART.TAIL }, () => s.leaf([[0, 0, -0.3], [0, 0.24, -0.66], [0, 0.02, -0.55], [0, -0.22, -0.64]]));
  s.leaf([[0, 0.2, 0.12], [0, 0.38, -0.2], [0, 0.14, -0.22]]);
  s.with({ slot: 0, c: 0x0d0c14 }, () => { for (const e of [-1, 1]) s.at(e * 0.12, 0.05, 0.3, () => s.ball(0.035, 0.045, 0.045, 5, 3)); });
  s.with({ slot: 0, c: 0xbff8ff, lamp: LAMP.ALWAYS }, () => { for (const e of [-1, 1]) s.leaf([[e * 0.11, -0.03, -0.2], [e * 0.155, 0, 0.06], [e * 0.135, -0.03, 0.3], [e * 0.155, -0.065, 0.06]]); });
  return s;
}
/** A jellyfish about 1 m across; its bell is at y = 0 and the tentacles hang below. Slot 1 = colour. Draw with glass: true. */
export function jellyShape() {
  const s = new Shape({ gloss: 0.9, ao: 0.34, lamp: LAMP.ALWAYS, slot: 1 }), n = 12, ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  s.with({ part: PART.PULSE }, () => { s.stack([ring(0.5, 0), ring(0.52, 0.16), ring(0.42, 0.34), ring(0.2, 0.46), ring(0.02, 0.5)], { top: true }); });
  s.with({ ao: 0.8 }, () => s.at(0, 0.18, 0, () => s.ball(0.16, 0.11, 0.16, 6, 3)));
  s.with({ part: MOVE.TENTACLE, ao: 0.55 }, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4, l = 0.9 + (i % 3) * 0.45; for (let j = 0; j < 3; j++) { const y0 = -j * l / 3, y1 = -(j + 1) * l / 3, w = 0.035 * (1 - j / 4); s.leaf([[x - w, y0, z], [x + w, y0, z], [x + w * 0.8, y1, z], [x - w * 0.8, y1, z]]); } } });
  return s;
}
/** Fish that wheel about a point (world coordinates) and part round a diver. */
export function school(rand, n, cx, cy, cz, { r = [5, 11], tall = 4, w = [0.16, 0.3], tints = [0xbfe8ff, 0xffd23f, 0xff8ab0, 0x9dffc8], scale = [0.6, 1.1], way = 1 } = {}) {
  return Array.from({ length: n }, (_, i) => ({ cx, cy: cy + (rand() - 0.5) * tall, cz, r: lerp(r[0], r[1], rand()), a: rand() * TAU, w: way * lerp(w[0], w[1], rand()), bob: 0.3 + rand() * 1.1, s: lerp(scale[0], scale[1], rand()), tint: tints[i % tints.length] }));
}
export function swimSchool(h, n, list, t, c) {
  const px = c.p[0], py = c.p[1] + 1, pz = c.p[2];
  for (const q of list) {
    const a = q.a + t * q.w; let x = q.cx + Math.cos(a) * q.r, z = q.cz + Math.sin(a) * q.r, y = q.cy + Math.sin(t * 0.7 + q.a * 5) * q.bob;
    const dx = x - px, dy = y - py, dz = z - pz, d = Math.hypot(dx, dy, dz); if (d < 4.5 && d > 0.01) { const k = (4.5 - d) / d * 0.8; x += dx * k; y += dy * k; z += dz * k; }
    h.set(n++, x, y, z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: q.s, phase: q.a * 3, rate: 9 + q.s * 3, amp: 0.9, tint: q.tint, pitch: Math.cos(t * 0.7 + q.a * 5) * q.bob * 0.1 });
  }
  return n;
}
/** Sheltered water: whatever runs through here (the Circumpolar, say) is mostly broken up below `top`. */
export function shelter(k, r, top = -30, strength = 0.92) {
  const flow = {};
  k.onStep((dt, c) => {
    const sk = c.sk, p = sk.p; if (!sk.foot?.swim || p[1] > top) return;
    const d = Math.hypot(p[0] - k.x, p[2] - k.z); if (d > r + 45) return;
    current(p[0], p[1], p[2], flow); if (!flow.c) return;
    const a = strength * (1 - smoothstep(r - 5, r + 45, d)) * (1 - smoothstep(top - 12, top, p[1])); p[0] -= flow.x * a * dt; p[2] -= flow.z * a * dt;
  });
}
/** The heading that turns somebody at (x, z), in the place's coordinates, towards the diver. */
export const face = (k, c, x, z) => Math.atan2(c.p[0] - k.x - x, c.p[2] - k.z - z);

// =================================================================================================== Old Windy
const WARM = 0xffd27a, COLD = 0x9fe8ff, ROOF = 0x56607a;
// towers: x, z, width, depth, height, yaw, lean forward, lean sideways, colour, what is on top
const BLOCKS = [
  [-19, -50, 11, 12, 22, 0, 3, -4, 0x8d97b0, 'tank'], [19, -45, 12, 10, 16, 0, -4, 6, 0xb08088, 'broken'], [-20, -28, 10, 10, 33, 8, 2, 3, 0x7ea89a, 'mast'], [20, -24, 11, 12, 26, -6, -5, -3, 0xb8a488, 'flat'],
  [-22, 22, 12, 11, 19, 0, -6, 4, 0xa58aa8, 'open'], [20, 26, 10, 10, 37, 0, 3, -5, 0x8a9fc0, 'mast'], [-20, 45, 11, 10, 24, -10, 4, 5, 0xb99d7c, 'tank'], [22, 50, 12, 12, 15, 12, -4, 7, 0x7f9a8a, 'flat'],
  [-40, -17, 12, 10, 21, 0, 2, 6, 0xa2848c, 'flat'], [-48, 17, 10, 12, 29, 0, -3, -4, 0x8a93a8, 'mast'], [39, -18, 10, 11, 17, 0, 5, -2, 0x93a98c, 'tank'], [47, 16, 12, 10, 23, 0, -4, 4, 0xab917e, 'broken'],
  [-68, -16, 9, 9, 13, 15, 6, 8, 0x8b84a8, 'broken'], [66, 17, 9, 10, 12, -12, -7, -5, 0x9c8a9a, 'flat'],
];
const FAR = [[-92, 52, 12, 30], [-64, -78, 10, 20], [78, -62, 13, 34], [94, 42, 11, 22], [-24, 104, 12, 27], [52, 92, 10, 18], [-108, -28, 11, 24], [30, -96, 9, 15]];
const CARS = [[2.6, -41, 4, 0xd8504a, 0, 0], [-2.4, 13, 186, 0xe8c040, 180, 0], [2.8, 31, -9, 0x3a7bd0, 0, 1], [-14, 2.8, 94, 0x4fae6a, 0, 0], [25, -2.6, 266, 0xe8e4dc, 0, 1], [-33, 2.4, 78, 0xe8803a, 90, 0], [13.5, -6.3, 232, 0x9a6ad0, 0, 0], [6.6, 41, 36, 0xe8e4dc, 0, 2]];

function carShape(b, c, lights = 0) {
  const P = painted(c, true), dark = painted(0x1b2c44);
  b.box(-0.95, 0.34, -2.1, 0.95, 1.02, 2.1, P, { faces: 'xXyYzZ' });
  const low = [[-0.9, 1.02, -1.25], [0.9, 1.02, -1.25], [0.9, 1.02, 0.95], [-0.9, 1.02, 0.95]], top = [[-0.74, 1.72, -0.85], [0.74, 1.72, -0.85], [0.74, 1.72, 0.4], [-0.74, 1.72, 0.4]];
  for (let i = 0; i < 4; i++) b.poly([low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]], i % 2 ? dark : painted(0x2a4666));
  b.poly(top, P);
  for (const x of [-0.93, 0.93]) for (const z of [-1.35, 1.35]) b.at(x, 0.38, z, () => b.tilt(0, 90, () => b.cyl(0, -0.16, 0, 0.4, 0.16, 0.4, 9, painted(0x14121a), { cap: true, base: true })));
  for (const x of [-0.6, 0.6]) {
    b.poly([[x - 0.18, 0.68, 2.11], [x + 0.18, 0.68, 2.11], [x + 0.18, 0.84, 2.11], [x - 0.18, 0.84, 2.11]], lights === 2 ? glowing(0xfff2c0) : painted(0xcfd6e0));
    b.poly([[x - 0.18, 0.68, -2.11], [x + 0.18, 0.68, -2.11], [x + 0.18, 0.84, -2.11], [x - 0.18, 0.84, -2.11]], lights === 1 ? glowing(0xff9a30, SHINE.BLINK) : glowing(0x7a1a24));
  }
}
/** A tower, leaning, with its lights still on. */
function tower(sc, rand, floor, [x, z, w, d, h, yaw, lf, ls, colour, top]) {
  const b = sc.m, base = Math.min(floor(x - w / 2, z - d / 2), floor(x + w / 2, z + d / 2), floor(x, z)) - 0.4, wall = { c: colour, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, open = top === 'open';
  b.at(x, base, z, yaw, () => b.tilt(lf, ls, () => {
    if (open) {                                                          // the roof is gone: you can swim down inside
      b.box(-w / 2, -2, -d / 2, -w / 2 + 0.6, h, d / 2, wall, { faces: 'xXYzZ' }); b.box(w / 2 - 0.6, -2, -d / 2, w / 2, h * 0.7, d / 2, wall, { faces: 'xXYzZ' });
      b.box(-w / 2 + 0.6, -2, d / 2 - 0.6, w / 2 - 0.6, h * 0.86, d / 2, wall, { faces: 'xXYzZ' }); b.box(-w / 2 + 0.6, -2, -d / 2, w / 2 - 0.6, h * 0.45, -d / 2 + 0.6, wall, { faces: 'xXYzZ' });
      b.box(-w / 2 + 0.6, 6, -d / 2 + 0.6, 0.6, 6.4, d / 2 - 0.6, painted(0x6a5a72, true), { faces: 'xXyYzZ' });
    } else b.box(-w / 2, -2, -d / 2, w / 2, h, d / 2, wall, { faces: 'xXYzZ', top: { c: ROOF } });
    // bands and the cornice
    if (!open) { b.box(-w / 2 - 0.3, h - 0.5, -d / 2 - 0.3, w / 2 + 0.3, h + 0.15, d / 2 + 0.3, painted(0xd8d2c8), { faces: 'xXyYzZ' }); b.box(-w / 2 - 0.2, 3.1, -d / 2 - 0.2, w / 2 + 0.2, 3.5, d / 2 + 0.2, painted(0xd8d2c8), { faces: 'xXyYzZ' }); }
    // windows, on all four sides
    const hue = rand() < 0.3 ? COLD : WARM;
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? d : w, half = (side % 2 ? w : d) / 2 + 0.07, cols = Math.max(2, Math.floor((len - 1) / 2.3)), tall = open ? h * [0.45, 0.7, 0.86, 0.95][[0, 1, 2, 3][side]] : h, rows = Math.floor((tall - 4.4) / 3);
      b.at(0, 0, 0, side * 90, () => {
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const u = (i - (cols - 1) / 2) * (len / (cols + 0.3)), y = 4.2 + j * 3, q = rand(), pts = [[u - 0.55, y, half], [u + 0.55, y, half], [u + 0.55, y + 1.6, half], [u - 0.55, y + 1.6, half]];
          b.poly(pts, q < 0.22 ? painted(0x1c2942) : glowing(q < 0.34 ? (hue === WARM ? COLD : WARM) : q < 0.37 ? 0xff8ac0 : hue, 32 + Math.floor(rand() * 223)));
        }
        b.poly([[-1, -0.3, half], [1, -0.3, half], [1, 2.5, half], [-1, 2.5, half]], painted(0x20243a));      // the door
        if (side === 0) { b.poly([[-1.6, 2.6, half + 0.01], [1.6, 2.6, half + 0.01], [1.6, 3.0, half + 0.01], [-1.6, 3.0, half + 0.01]], glowing(0xff5fa0, SHINE.PULSE)); }
      });
    }
    if (top === 'tank') { for (const [px, pz] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) b.box(px - 0.12, h, pz - 0.12, px + 0.12, h + 2, pz + 0.12, painted(0x3a3440)); b.cyl(0, h + 2, 0, 2.2, h + 5, 2.2, 12, { c: 0x9a6a50, mat: MAT.WOOD }, { base: true }); b.cyl(0, h + 5, 0, 2.5, h + 6.6, 0.1, 12, painted(0x5a4a5a)); }
    if (top === 'mast') { b.box(-1.8, h, -1.8, 1.8, h + 2.4, 1.8, { c: colour, mat: MAT.CONCRETE }); b.cyl(0, h + 2.4, 0, 0.16, h + 9, 0.05, 6, painted(0x8a93a8)); for (const y of [h + 4.5, h + 6.5]) b.box(-1.2, y, -0.05, 1.2, y + 0.1, 0.05, painted(0x8a93a8)); blob(b, 0, h + 9.2, 0, 0.28, 0.28, 0.28, glowing(0xff4a5a, SHINE.BLINK), 8, 5); }
    if (top === 'broken') for (let i = 0; i < 9; i++) { const e = i % 4, t = rand() - 0.5, px = e % 2 ? (e === 1 ? 1 : -1) * w / 2 * 0.86 : t * w * 0.8, pz = e % 2 ? t * d * 0.8 : (e ? 1 : -1) * d / 2 * 0.86; b.at(px, h, pz, rand() * 90, () => b.tilt(rand() * 24 - 12, rand() * 24 - 12, () => b.box(-0.8, -0.4, -0.35, 0.8, 0.6 + rand() * 3, 0.35, { c: colour, mat: MAT.CONCRETE }))); }
    // things that have taken root
    if (!open) for (let i = 0; i < 4; i++) { const px = (rand() - 0.5) * (w - 2), pz = (rand() - 0.5) * (d - 2), col = [0xff5fa8, 0x35f0d0, 0xffa040, 0xb07aff][Math.floor(rand() * 4)]; if (i % 2) weed(b, rand, px, h, pz, 2 + rand() * 2.6, 0x3fae7a); else for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; limb(b, [[px, h, pz], [px + Math.cos(a) * 0.45, h + 0.7, pz + Math.sin(a) * 0.45], [px + Math.cos(a) * 0.7, h + 1.25, pz + Math.sin(a) * 0.7]], 0.13, 0.06, 5, glowing(col, SHINE.PULSE)); } }
  }));
}

function octopus() {
  const s = new Shape({ gloss: 0.55 }), SKIN = 0xe0708a, DEEPER = 0xb84a6c;
  s.with({ c: SKIN }, () => { s.at(0, 1.92, -0.22, { pitch: -0.3 }, () => s.ball(0.86, 1.04, 0.9, 16, 10)); s.at(0, 1.12, 0.04, () => s.ball(0.66, 0.5, 0.62, 14, 8)); });
  s.with({ c: 0xf2a0b4 }, () => { for (const [x, y, z] of [[0.5, 2.5, 0.1], [-0.62, 2.2, -0.2], [0.1, 2.85, -0.45]]) s.at(x, y, z, () => s.ball(0.13, 0.1, 0.13, 6, 4)); });
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * TAU, curl = i % 2 ? 1 : -1, pts = [];
    for (let j = 0; j <= 7; j++) { const d = 0.3 + j * 0.33, q = a + curl * Math.max(0, j - 3) * 0.16; pts.push([Math.sin(q) * d, [1.0, 0.56, 0.3, 0.2, 0.17, 0.22, 0.4, 0.62][j], Math.cos(q) * d]); }
    s.with({ c: i % 2 ? SKIN : DEEPER, part: MOVE.ARMS }, () => shapeLimb(s, pts, 0.27, 0.05, 7));
    s.with({ c: 0xffd8e0, part: MOVE.ARMS }, () => { for (let j = 2; j < 7; j++) s.at(pts[j][0] * 1.02, pts[j][1] - 0.12 + j * 0.008, pts[j][2] * 1.02, () => s.ball(0.07, 0.05, 0.07, 5, 3)); });
  }
  for (const e of [-1, 1]) {
    s.with({ c: 0xfff6ec, lamp: LAMP.ALWAYS }, () => s.at(e * 0.34, 1.74, 0.6, () => s.ball(0.23, 0.26, 0.15, 10, 7)));
    s.with({ c: 0x141018 }, () => s.at(e * 0.33, 1.72, 0.76, () => s.ball(0.09, 0.11, 0.05, 8, 5)));
    s.with({ c: 0xffd23f, gloss: 0.95 }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = (i + 1) / 12 * TAU; s.rod([e * 0.34 + Math.cos(a) * 0.3, 1.74 + Math.sin(a) * 0.3, 0.8], [e * 0.34 + Math.cos(c) * 0.3, 1.74 + Math.sin(c) * 0.3, 0.8], 0.025); } });
    s.with({ c: 0x6a2a40 }, () => s.rod([e * 0.14, 2.19, 0.66], [e * 0.54, 2.09, 0.55], 0.035));
  }
  s.with({ c: 0xffd23f }, () => s.rod([-0.05, 1.76, 0.8], [0.05, 1.76, 0.8], 0.022));
  s.with({ c: 0x2b2838 }, () => s.at(0.12, 2.86, -0.42, { roll: -0.2, pitch: -0.3 }, () => { s.cyl(0, 0.07, 0.62, 0.62, 16); s.cyl(0.07, 0.42, 0.4, 0.37, 14); s.at(0, 0.42, 0, () => s.ball(0.37, 0.17, 0.37, 14, 5)); s.with({ c: 0xd8504a }, () => s.cyl(0.08, 0.18, 0.41, 0.41, 14, { caps: false })); }));
  return s;
}
/** A parking warden who happens to be a fish. */
function warden() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: 0x6ac0e8 }, () => { s.at(0, 1.15, 0, () => s.ball(0.42, 0.66, 0.34, 12, 9)); });
  s.with({ c: 0xf0f4f8 }, () => s.at(0, 1.0, 0.14, () => s.ball(0.3, 0.42, 0.24, 10, 7)));
  s.with({ c: 0x4a98c8, part: MOVE.UNDULATE }, () => { s.at(0, 0.42, -0.06, () => s.ball(0.17, 0.3, 0.14, 8, 5)); s.leaf([[0, 0.24, -0.08], [-0.42, -0.06, -0.14], [0, 0.08, -0.1], [0.42, -0.06, -0.14]]); });
  for (const e of [-1, 1]) {
    s.with({ c: 0xfff6ec, lamp: LAMP.ALWAYS }, () => s.at(e * 0.17, 1.42, 0.27, () => s.ball(0.12, 0.13, 0.08, 8, 6)));
    s.with({ c: 0x141018 }, () => s.at(e * 0.17, 1.42, 0.35, () => s.ball(0.05, 0.06, 0.03, 6, 4)));
    s.with({ c: 0x4a98c8, part: e > 0 ? PART.BODY : MOVE.DRUM }, () => s.leaf([[e * 0.38, 1.18, 0], [e * 0.74, 0.98, 0.18], [e * 0.66, 0.82, 0.3], [e * 0.36, 0.96, 0.06]]));
  }
  s.with({ c: 0xe86080 }, () => s.at(0, 1.18, 0.33, () => s.ball(0.14, 0.05, 0.05, 8, 4)));
  s.with({ c: 0x1c2a58 }, () => { s.at(0, 1.72, -0.02, () => { s.cyl(0, 0.2, 0.33, 0.36, 12); s.cyl(0.2, 0.24, 0.36, 0.1, 12); }); s.box(-0.24, 1.72, 0.22, 0.24, 1.77, 0.52); });
  s.with({ c: 0xffd23f, lamp: LAMP.ALWAYS }, () => s.at(0, 1.82, 0.35, () => s.ball(0.06, 0.06, 0.03, 6, 4)));
  s.with({ c: 0xfdf6e0, lamp: LAMP.ALWAYS }, () => s.box(0.52, 0.8, 0.22, 0.84, 1.14, 0.27));
  return s;
}
function clockHand() {
  const s = new Shape({ gloss: 0.3 }); s.with({ c: 0x17233c }, () => { s.box(-0.14, -0.55, 0, 0.14, 2.3, 0.08); s.poly([[-0.34, 2.2, 0.04], [0.34, 2.2, 0.04], [0, 3.0, 0.04]]); s.at(0, 0, 0.04, { pitch: Math.PI / 2 }, () => s.cyl(-0.08, 0.1, 0.34, 0.34, 10)); });
  return s;
}
function ghostCar() {
  const s = new Shape({ gloss: 0.8, ao: 0.28, lamp: LAMP.ALWAYS, slot: 1 });
  s.body([[-2.1, 0.8, 0.2, 0.9], [-1.5, 0.95, 0.1, 1.05], [1.5, 0.95, 0.1, 1.0], [2.15, 0.75, 0.2, 0.75]], { r: 0.3 });
  s.body([[-1.3, 0.8, 1.0, 1.2], [-0.8, 0.78, 1.0, 1.75], [0.35, 0.76, 1.0, 1.75], [1.0, 0.8, 1.0, 1.15]], { r: 0.2 });
  s.with({ ao: 0.95, slot: 0, c: 0xfff6c8 }, () => { for (const x of [-0.6, 0.6]) s.at(x, 0.6, 2.14, () => s.ball(0.2, 0.16, 0.1, 8, 5)); });
  s.with({ ao: 0.95, slot: 0, c: 0xff4060 }, () => { for (const x of [-0.6, 0.6]) s.at(x, 0.66, -2.12, () => s.ball(0.17, 0.12, 0.08, 6, 4)); });
  s.with({ ao: 0.6 }, () => { for (const x of [-0.95, 0.95]) for (const z of [-1.3, 1.3]) s.at(x, 0.26, z, { roll: Math.PI / 2 }, () => s.cyl(-0.14, 0.14, 0.36, 0.36, 9)); });
  return s;
}

export const DROWNED = definePlace({
  id: 'drowned', name: 'Old Windy', sub: 'The part of town that went for a swim', tag: 'Drowned city', kind: 'deep',
  x: -350, z: 2200, r: 170, look: ['#3a6a9a', '#ffd27a'], chaos: [],
  dives: [
    { id: 'drowned', name: 'Old Windy', desc: 'A sunken avenue: lit windows, a statue and a clock that runs backwards', x: 0, z: -64, y: -70, yaw: 0 },
    { id: 'drowned-clock', name: 'Old Windy clock tower', desc: 'The top of the tower, with fish going round it', x: 9, z: 28, y: -50, yaw: 0 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, floor = (x, z) => seabed(k.x + x, k.z + z), rand = k.rand;
    floorDisc(sc, k, k.r + 90, { colour: (x, z, c) => (Math.abs(x) < 80 && Math.abs(z) < 80 ? 0x4b5668 : c) });

    // ---- the streets, the pavements and their paint
    const ribbon = (x0, z0, x1, z1, lift, c, glow) => {
      const nu = Math.max(1, Math.round((x1 - x0) / 3)), nv = Math.max(1, Math.round((z1 - z0) / 3));
      m.grid(nu, nv, (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v); return [x, floor(x, z) + lift, z, 0, 1, 0]; }, glow ? glowing(c) : { c, mat: MAT.ASPHALT, solid: false });
    };
    ribbon(-5.4, -72, 5.4, 53, 0.14, 0x3a4254); ribbon(-72, -5.4, -5.4, 5.4, 0.14, 0x3a4254); ribbon(5.4, -5.4, 72, 5.4, 0.14, 0x3a4254);
    for (const [x0, z0, x1, z1] of [[-9, -72, -5.4, -5.4], [5.4, -72, 9, -5.4], [-9, 5.4, -5.4, 53], [5.4, 5.4, 9, 53], [-72, -9, -9, -5.4], [-72, 5.4, -9, 9], [9, -9, 72, -5.4], [9, 5.4, 72, 9]]) ribbon(x0, z0, x1, z1, 0.34, 0x7c8698);
    for (let z = -70; z < 52; z += 5) if (Math.abs(z + 1) > 7) ribbon(-0.16, z, 0.16, z + 2.4, 0.2, 0x7a6a24, true);
    for (let x = -70; x < 70; x += 5) if (Math.abs(x + 1) > 7) ribbon(x, -0.16, x + 2.4, 0.16, 0.2, 0x7a6a24, true);
    for (const e of [-1, 1]) for (let i = -3; i <= 3; i++) { ribbon(i * 1.35 - 0.4, e * 10.6 - 1.4, i * 1.35 + 0.4, e * 10.6 + 1.4, 0.2, 0x8a93a8, true); ribbon(e * 10.6 - 1.4, i * 1.35 - 0.4, e * 10.6 + 1.4, i * 1.35 + 0.4, 0.2, 0x8a93a8, true); }
    // manholes, with something breathing underneath
    for (const [x, z] of [[1.6, -34], [-2, 21], [-13, -1.4], [23, 1.8]]) { m.cyl(x, floor(x, z) + 0.1, z, 0.85, floor(x, z) + 0.22, 0.85, 14, painted(0x22283a)); sc.bubbles(x, floor(x, z) + 0.4, z, { n: 12, span: 34, r: 0.18 }); }

    // ---- the towers
    for (const q of BLOCKS) tower(sc, rand, floor, q);
    for (const [x, z, w, h] of FAR) {
      const y = floor(x, z) - 1; m.at(x, y, z, rand() * 40 - 20, () => m.tilt(rand() * 14 - 7, rand() * 14 - 7, () => {
        m.box(-w / 2, -2, -w / 2, w / 2, h, w / 2, { c: 0x68789c, mat: MAT.CONCRETE, solid: false });
        for (let side = 0; side < 4; side++) m.at(0, 0, 0, side * 90, () => { for (let j = 0; j < h / 3.4 - 1; j++) for (let i = -1; i <= 1; i++) if (rand() < 0.55) m.poly([[i * 2.8 - 0.6, 2 + j * 3.4, w / 2 + 0.08], [i * 2.8 + 0.6, 2 + j * 3.4, w / 2 + 0.08], [i * 2.8 + 0.6, 3.8 + j * 3.4, w / 2 + 0.08], [i * 2.8 - 0.6, 3.8 + j * 3.4, w / 2 + 0.08]], glowing(rand() < 0.3 ? COLD : WARM, 32 + Math.floor(rand() * 223))); });
      }));
    }
    // rubble and weed round their feet
    for (let i = 0; i < 90; i++) { const [bx, bz, w, d] = BLOCKS[i % BLOCKS.length], a = rand() * TAU, x = bx + Math.cos(a) * (w / 2 + 1 + rand() * 2.6), z = bz + Math.sin(a) * (d / 2 + 1 + rand() * 2.6); if (Math.abs(x) < 9.5 || Math.abs(z) < 9.5) continue; const y = floor(x, z); if (i % 3 === 0) weed(m, rand, x, y - 0.2, z, 3 + rand() * 5, i % 2 ? 0x2f9a6a : 0x6a9a3a); else m.at(x, y, z, rand() * 180, () => m.tilt(rand() * 40 - 20, rand() * 40 - 20, () => m.box(-0.3 - rand() * 0.9, -0.3, -0.3 - rand() * 0.6, 0.3 + rand() * 0.9, 0.2 + rand() * 0.7, 0.4, { c: [0x8d97b0, 0xb08088, 0x7ea89a, 0xb8a488][i % 4], mat: MAT.CONCRETE, solid: false }))); }

    // ---- cars, wherever they ended up
    for (const [x, z, yaw, c, roll, lights] of CARS) {
      const y = floor(x, z) + 0.1; m.at(x, y + (roll === 180 ? 2.05 : roll ? 0.95 : 0), z, yaw, () => m.tilt(rand() * 5 - 2.5, roll || rand() * 5 - 2.5, () => carShape(m, c, lights)));
    }

    // ---- the number 9, open topped and going nowhere
    const busX = -3.1, busZ = -21, busY = floor(busX, busZ) + 0.1;
    m.at(busX, busY, busZ, () => {
      const red = painted(0xe0453c, true), cream = painted(0xf4e6c4, true);
      m.box(-1.4, 0.45, -5.6, 1.4, 0.75, 5.6, painted(0x6a3a3a, true), { faces: 'xXyYzZ' });
      for (const x of [-1.4, 1.24]) { m.box(x, 0.75, -5.6, x + 0.16, 1.7, x > 0 ? 2.6 : 5.6, red, { faces: 'xXYzZ' }); if (x > 0) m.box(x, 0.75, 4.2, x + 0.16, 1.7, 5.6, red, { faces: 'xXYzZ' }); for (let z = -5.5; z < 5.5; z += 1.82) { if (x > 0 && z > 2 && z < 4) continue; m.box(x, 1.7, z, x + 0.16, 2.85, z + 0.14, cream, { faces: 'xXzZ' }); } m.box(x - 0.02, 2.85, -5.6, x + 0.18, 3.05, 5.6, cream, { faces: 'xXyYzZ' }); m.box(x - 0.03, 1.4, -5.5, x + 0.19, 1.55, x > 0 ? 2.5 : 5.5, glowing(0xfff0c8), { faces: 'xX' }); }
      for (const z of [-5.6, 5.44]) { m.box(-1.24, 0.75, z, 1.24, 1.7, z + 0.16, red, { faces: 'YzZ' }); m.box(-1.24, 2.85, z, 1.24, 3.05, z + 0.16, cream, { faces: 'yYzZ' }); }
      for (let z = -4.2; z < 2; z += 1.9) for (const x of [-0.75, 0.55]) { m.box(x - 0.35, 0.75, z, x + 0.35, 1.2, z + 0.5, painted(0x3a6ad0)); m.box(x - 0.35, 1.2, z - 0.05, x + 0.35, 1.85, z + 0.08, painted(0x3a6ad0)); }
      for (const x of [-1.34, 1.34]) for (const z of [-3.7, 3.7]) m.at(x, 0.55, z, () => m.tilt(0, 90, () => m.cyl(0, -0.2, 0, 0.55, 0.2, 0.55, 11, painted(0x14121a), { cap: true, base: true })));
      for (const x of [-0.85, 0.85]) blob(m, x, 1.05, 5.62, 0.18, 0.14, 0.06, glowing(0xfff6c0), 8, 4);
      m.at(0, 3.2, 5.6, () => { m.box(-0.55, 0, -0.1, 0.55, 1.05, 0.1, painted(0x14182a)); for (const e of [1, -1]) { const q = (x0, y0, x1, y1) => m.poly([[e * x0, y0, e * 0.12], [e * x1, y0, e * 0.12], [e * x1, y1, e * 0.12], [e * x0, y1, e * 0.12]], glowing(0xffe060)); q(-0.22, 0.82, 0.22, 0.94); q(-0.28, 0.5, -0.16, 0.86); q(0.16, 0.12, 0.28, 0.86); q(-0.22, 0.46, 0.2, 0.58); q(-0.22, 0.1, 0.22, 0.22); } });
    });
    sc.light(busX, busY + 2.3, busZ, 0xffc060, 11, 1.1);
    sc.gold('bus', busX, busY + 1.75, busZ - 1.4);

    // ---- the bus stop, its bench and the octopus
    const ox = 7.3, oz = -17, oy = floor(ox, oz) + 0.34;
    m.at(ox + 1.6, oy, oz, () => { m.box(-0.45, 0.45, -1.4, 0.45, 0.62, 1.4, { c: 0x9a6a48, mat: MAT.WOOD, solid: true }, { faces: 'xXyYzZ' }); m.box(0.35, 0.62, -1.4, 0.5, 1.4, 1.4, { c: 0x9a6a48, mat: MAT.WOOD }, { faces: 'xXyYzZ' }); for (const z of [-1.2, 1.2]) m.box(-0.3, 0, z - 0.08, 0.3, 0.45, z + 0.08, painted(0x3a3a4a)); });
    m.cyl(ox + 0.9, oy, oz + 2.6, 0.09, oy + 3.4, 0.09, 7, painted(0x8a93a8));
    m.at(ox + 0.9, oy + 3.4, oz + 2.6, 90, () => neon(m, 'BUS STOP', 0.085, 0x9fe8ff));
    m.cyl(ox + 1.8, oy, oz - 2.4, 0.08, oy + 3.6, 0.06, 7, painted(0x55606c)); blob(m, ox + 1.8, oy + 3.75, oz - 2.4, 0.3, 0.36, 0.3, glowing(0xffd79a), 8, 5);
    sc.halo(ox + 1.8, oy + 3.75, oz - 2.4, 2.2, 0xffc070, 0.8); sc.light(ox + 1.2, oy + 3.4, oz - 1.2, 0xffc880, 12, 1.2);
    k.talk({ p: [ox - 0.6, oy - 0.2, oz], name: 'Old Inkwell', r: 4, lines: ['Waiting for the number 9. It is running about forty years late.', 'Eight arms, and not one of them can work a parking meter.', 'This was a lovely neighbourhood before it got so damp.', 'The clock runs backwards now. I am getting younger. It is a worry.', 'Somebody left a golden doughnut on the open topped bus. Not me. I only licked it.', 'At rush hour, look both ways. Then look up and down.'] });
    const octo = sc.herd(octopus(), 1, { name: 'inkwell', hip: 0.45 });

    // ---- the phone box, and who lives in it
    const hx = -7.6, hz = -37, hy = floor(hx, hz) + 0.34;
    sc.glass.at(hx, hy, hz, 90, () => { for (const s of [90, 180, 270]) sc.glass.at(0, 0, 0, s, () => sc.glass.poly([[-0.66, 0.9, 0.7], [0.66, 0.9, 0.7], [0.66, 2.6, 0.7], [-0.66, 2.6, 0.7]], painted(0x9fd8ff), { ao: 0.2 })); });
    m.at(hx, hy, hz, 90, () => {                                               // the open side looks onto the street
      const red = painted(0xe8403a, true);
      for (const x of [-0.78, 0.64]) for (const z of [-0.78, 0.64]) m.box(x, 0, z, x + 0.14, 2.7, z + 0.14, red, { faces: 'xXzZ' });
      for (const s of [90, 180, 270]) m.at(0, 0, 0, s, () => { m.box(-0.66, 0, 0.64, 0.66, 0.9, 0.76, red, { faces: 'xXYzZ' }); m.box(-0.66, 1.72, 0.66, 0.66, 1.8, 0.74, red, { faces: 'yYzZ' }); m.box(-0.04, 0.9, 0.67, 0.04, 2.6, 0.73, red, { faces: 'xXzZ' }); });
      m.box(-0.9, 2.6, -0.9, 0.9, 3.05, 0.9, red, { faces: 'xXyYzZ' }); blob(m, 0, 3.1, 0, 0.62, 0.24, 0.62, painted(0xe8403a), 10, 4);
      for (const s of [0, 90, 180, 270]) m.at(0, 2.66, 0, s, () => m.at(0, 0, 0.82, () => neon(m, 'PHONE', 0.042, 0xfff0c0, null)));
      m.box(-0.62, 2.54, -0.62, 0.62, 2.58, 0.62, glowing(0xfff0c8), { faces: 'y' });
      // the lodger: a hermit crab in a snail's hand-me-down
      for (let i = 0; i < 6; i++) { const a = i * 0.9, q = 1 - i * 0.13; blob(m, Math.cos(a) * i * 0.05, 0.45 + i * 0.16, -0.12 + Math.sin(a) * i * 0.05, 0.42 * q, 0.34 * q, 0.42 * q, painted(i % 2 ? 0xf2d8b0 : 0xd0905a), 9, 5); }
      blob(m, 0, 0.34, 0.26, 0.26, 0.2, 0.22, painted(0xff7a50), 8, 5);
      for (const e of [-1, 1]) { limb(m, [[e * 0.18, 0.3, 0.3], [e * 0.42, 0.34, 0.5], [e * 0.34, 0.56, 0.62]], 0.07, 0.06, 5, painted(0xff7a50)); blob(m, e * 0.34, 0.66, 0.66, 0.13, 0.15, 0.09, painted(0xff8a60), 7, 4); limb(m, [[e * 0.08, 0.48, 0.36], [e * 0.13, 0.82, 0.44]], 0.025, 0.02, 4, painted(0xff7a50)); blob(m, e * 0.13, 0.86, 0.45, 0.06, 0.06, 0.06, glowing(0xeafff2), 6, 4); }
    });
    sc.halo(hx, hy + 2.2, hz, 1.6, 0xffd890, 0.45);
    k.talk({ p: [hx + 1.5, hy - 0.2, hz], name: 'Nipper', r: 3.4, lines: ['Ring ring. It is for you. It is always for you.', 'I moved in for the privacy. The windows were a mistake.', 'Hello, operator? Yes. Still under water.'] });

    // ---- the statue in the middle of the square
    const sy = floor(0, 0) + 0.1, bronze = painted(0x5fc0a0, true), darkBronze = painted(0x3f8a78);
    m.at(0, sy, 0, () => {
      m.cyl(0, -0.3, 0, 3.6, 0.9, 3.4, 20, { c: 0x9aa4b8, mat: MAT.CONCRETE }); m.cyl(0, 0.9, 0, 2.5, 2.4, 2.3, 20, { c: 0x7c86a0, mat: MAT.CONCRETE });
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; blob(m, Math.sin(a) * 3.55, 0.45, Math.cos(a) * 3.55, 0.13, 0.13, 0.13, glowing(0x35f0d0, SHINE.PULSE), 6, 4); }
      for (const s of [0, 180]) m.at(0, 1.45, 0, s, () => m.at(0, 0, 2.5, () => neon(m, 'FIRST PUSH', 0.052, 0xffd23f, 0x2a3048)));
      m.at(0, 2.4, 0, () => {
        for (const e of [-1, 1]) { limb(m, [[e * 0.4, 1.9, 0], [e * 0.66, 1.05, e * 0.28], [e * 0.72, 0.12, e * 0.1]], 0.32, 0.2, 8, bronze); blob(m, e * 0.74, 0.16, e * 0.1 + 0.12, 0.28, 0.18, 0.46, darkBronze, 8, 5); limb(m, [[e * 0.55, 3.15, 0], [e * 1.2, 3.85, 0.1], [e * 0.95, 4.95, 0.1]], 0.22, 0.13, 7, bronze); blob(m, e * 0.95, 5.02, 0.1, 0.17, 0.14, 0.2, darkBronze, 8, 4); }
        limb(m, [[0, 1.75, 0], [0, 2.5, -0.04], [0, 3.2, 0]], 0.46, 0.6, 12, bronze); blob(m, 0, 3.22, 0, 0.66, 0.34, 0.46, bronze, 12, 6);
        blob(m, 0, 3.98, 0.04, 0.42, 0.46, 0.42, bronze, 12, 8); blob(m, 0, 4.22, -0.02, 0.45, 0.24, 0.45, darkBronze, 12, 5); m.box(-0.22, 4.2, -0.72, 0.22, 4.28, -0.3, darkBronze);
        for (const e of [-1, 1]) blob(m, e * 0.16, 4.02, 0.42, 0.05, 0.06, 0.03, painted(0x1a3a34), 6, 4);
        // the board, held up for all to see
        m.box(-1.9, 5.14, -0.42, 1.9, 5.3, 0.52, painted(0x6fd0b0, true), { faces: 'xXyYzZ' }); for (const e of [-1, 1]) { m.cyl(e * 1.9, 5.14, 0.05, 0.47, 5.3, 0.47, 12, painted(0x6fd0b0), { base: true }); for (const z of [-0.32, 0.42]) m.at(e * 1.35, 4.98, z, () => m.tilt(90, 0, () => m.cyl(0, -0.11, 0, 0.17, 0.11, 0.17, 9, glowing(0x35f0d0), { cap: true, base: true }))); }
        m.box(-1.7, 5.3, -0.05, 1.7, 5.315, 0.15, glowing(0x35f0d0, SHINE.PULSE), { faces: 'Y' });
      });
    });
    sc.light(0, sy + 4.5, 4.5, 0x35f0d0, 14, 0.85);
    sc.gold('statue', 0, sy + 8.9, 0.05);
    k.talk({ p: [0, sy - 0.1, -4.4], name: 'The Statue', r: 3.6, lines: ['Psst. I am only a statue. Tell nobody.', 'I have held this board up for a hundred years. My arms are very tired.', 'Please take that doughnut. It is making me hungry.', 'First push in the city. Then the city went under. Coincidence.'] });

    // ---- the clock tower at the end of the avenue
    const cx = 0, cz = 59, cy = floor(cx, cz) - 0.4;
    m.at(cx, cy, cz, () => {
      const stone = { c: 0xa8a0b8, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, trim = painted(0xe8dcc8);
      m.box(-5.4, -2, -5.4, 5.4, 4, 5.4, { c: 0x827a96, mat: MAT.CONCRETE }, { faces: 'xXYzZ' }); m.box(-4.2, 4, -4.2, 4.2, 26, 4.2, stone, { faces: 'xXzZ' });
      for (const y of [4, 13, 21.6]) m.box(-4.5, y, -4.5, 4.5, y + 0.5, 4.5, trim, { faces: 'xXyYzZ' });
      for (let side = 0; side < 4; side++) m.at(0, 0, 0, side * 90, () => {
        for (let y = 6; y < 20; y += 4.4) for (const u of [-1.6, 1.6]) m.poly([[u - 0.5, y, 4.27], [u + 0.5, y, 4.27], [u + 0.5, y + 2.2, 4.27], [u, y + 2.9, 4.27], [u - 0.5, y + 2.2, 4.27]], glowing(WARM, 32 + Math.floor(rand() * 223)));
        // the face
        const ring = (r, z, n = 28) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.sin(a) * r, 30.5 + Math.cos(a) * r, z]; });
        m.poly(ring(4.1, 5.04), painted(0xffd23f)); m.poly(ring(3.6, 5.08), glowing(0x9fc8d8));
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = Math.sin(a), c = Math.cos(a), w = i % 3 ? 0.09 : 0.18, r0 = i % 3 ? 3.05 : 2.75, p = (r, e) => [s * r + c * e, 30.5 + c * r - s * e, 5.12]; m.poly([p(r0, -w), p(r0, w), p(3.42, w), p(3.42, -w)], painted(0x17233c)); }
      });
      m.box(-5, 25.6, -5, 5, 35.6, 5, stone, { faces: 'xXyYzZ' }); m.box(-5.5, 35.6, -5.5, 5.5, 36.3, 5.5, trim, { faces: 'xXyYzZ' });
      const tip = [0, 43, 0]; for (let i = 0; i < 4; i++) { const q = [[-5, 36.3, 5], [5, 36.3, 5], [5, 36.3, -5], [-5, 36.3, -5]]; m.poly([q[i], q[(i + 1) % 4], tip], painted(0x4a8a88, true)); }
      m.cyl(0, 42.4, 0, 0.3, 45.6, 0.08, 7, painted(0xffd23f)); blob(m, 0, 45.9, 0, 0.55, 0.55, 0.55, glowing(0x9fe8ff, SHINE.PULSE), 10, 6);
    });
    sc.halo(cx, cy + 45.9, cz, 4, 0x6fd0ff, 0.9); for (const [x, z] of [[0, -5.4], [-5.4, 0], [5.4, 0]]) sc.halo(cx + x, cy + 30.5, cz + z, 5.2, 0x5a9ad0, 0.42);
    sc.light(cx, cy + 30, cz - 9, 0x9fd8ff, 22, 0.9);
    sc.gold('clock', cx, cy + 48.3, cz);
    const hands = sc.herd(clockHand(), 8, { name: 'hands' });

    // ---- traffic lights that nobody is obeying
    for (const [x, z, yaw] of [[-7.4, -7.4, 0], [7.4, -7.4, 270], [7.4, 7.4, 180], [-7.4, 7.4, 90]]) {
      const y = floor(x, z) + 0.3; m.at(x, y, z, yaw, () => { m.cyl(0, 0, 0, 0.12, 4.4, 0.1, 7, painted(0x39404c)); m.box(-0.32, 4.4, -0.24, 0.32, 6.0, 0.24, painted(0x1c2028), { faces: 'xXyYzZ' }); for (const [i, c, aux] of [[0, 0xff3040, SHINE.RED], [1, 0xffb020, SHINE.AMBER], [2, 0x30ff80, SHINE.GREEN]]) for (const e of [1, -1]) blob(m, 0, 5.65 - i * 0.45, e * 0.26, 0.17, 0.17, 0.07, glowing(c, aux), 8, 4); });
    }
    // ---- street lamps, some still lit, one leaning
    let n = 0; for (const [x, z] of [[-7.4, -54], [7.4, -44], [-7.4, -30], [7.4, -30], [7.4, 16], [-7.4, 30], [7.4, 44], [-24, 7.4], [24, -7.4], [-54, -7.4], [54, 7.4]]) {
      const y = floor(x, z) + 0.3, lit = n++ % 3 !== 2; m.at(x, y, z, Math.abs(x) > 9 ? (z > 0 ? 180 : 0) : x > 0 ? 270 : 90, () => m.tilt(rand() * 8 - 4, n === 5 ? 16 : rand() * 6 - 3, () => { m.cyl(0, 0, 0, 0.14, 5.6, 0.09, 7, painted(0x6a7a8c)); limb(m, [[0, 5.5, 0], [0, 6.0, 0.5], [0, 5.95, 1.3]], 0.08, 0.07, 6, painted(0x6a7a8c)); blob(m, 0, 5.82, 1.35, 0.3, 0.2, 0.36, lit ? glowing(0xffd79a) : painted(0x3a3a4c), 8, 5); }));
      if (lit) { const dx = Math.abs(x) > 9 ? 0 : (x > 0 ? -1.35 : 1.35), dz = Math.abs(x) > 9 ? (z > 0 ? -1.35 : 1.35) : 0; sc.halo(x + dx, y + 5.8, z + dz, 1.9, 0xffb860, 0.75); if (n === 1) sc.light(x + dx, y + 5, z + dz, 0xffc070, 14, 1); if (n === 5) sc.light(x + dx, y + 5, z + dz, 0xffc070, 14, 1); }
    }
    // a hydrant that never got turned off
    const fy = floor(-7.6, -44) + 0.3; m.at(-7.6, fy, -44, () => { m.cyl(0, 0, 0, 0.26, 0.8, 0.22, 10, painted(0xffc030, true)); blob(m, 0, 0.84, 0, 0.24, 0.18, 0.24, painted(0xffc030), 8, 4); for (const e of [1, -1]) m.box(e * 0.2, 0.42, -0.09, e * 0.36, 0.6, 0.09, painted(0xffc030), { faces: 'xXyYzZ' }); });
    sc.bubbles(-7.2, fy + 0.6, -44, { n: 16, span: 26, speed: 3.2, r: 0.14, spread: 0.4 });

    // ---- the warden
    const wx = -6.4, wz = 14, wy = floor(wx, wz) + 0.34;
    k.talk({ p: [wx, wy - 0.2, wz], name: 'Warden Sprat', r: 3.8, lines: ['Nobody has fed a meter in years. I am still writing tickets.', 'That yellow one is upside down. That is two fines.', 'I would tow it, but I have no legs.', 'Do not park a skateboard here. I am watching you.'] });
    const sprat = sc.herd(warden(), 1, { name: 'sprat', wing: 1.1 });

    // ---- fish, round the tower and along the avenue; jellies overhead
    const shoal = school(rand, 56, k.x + cx, cy + 27, k.z + cz, { r: [8, 16], tall: 22, w: [0.14, 0.24] })
      .concat(school(rand, 34, k.x, floor(0, -30) + 12, k.z - 30, { r: [6, 13], tall: 9, w: [0.18, 0.32], tints: [0xff9a50, 0xffd23f, 0xfff0e0], way: -1 }))
      .concat(school(rand, 4, k.x, floor(0, 4) + 7, k.z + 4, { r: [17, 24], tall: 5, w: [0.05, 0.08], tints: [0x7ad0b0, 0xc090ff], scale: [3.2, 4.2] }));
    const fish = sc.herd(fishShape(), shoal.length, { name: 'fish', tail: -0.3 });
    const jellies = sc.herd(jellyShape(), 16, { name: 'jellies', glass: true, hip: 0 });
    const J = Array.from({ length: 16 }, (_, i) => { const a = rand() * TAU, d = 10 + rand() * 60; return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: -52 - rand() * 26, s: 1.2 + rand() * 2.2, a: rand() * TAU, c: [0xff7ad9, 0x6fd8ff, 0xc89aff, 0x7affc0][i % 4] }; });
    for (const q of J) q.halo = sc.halo(q.x, q.y, q.z, q.s * 1.1, q.c, 0.4);
    sc.plankton(150, 90, 1.5, 34, [0x9fe8ff, 0x35f0d0, 0xc89aff]);

    sc.onLife((dt, t, c) => {
      fish.flush(swimSchool(fish, 0, shoal, t, c));
      J.forEach((q, i) => { const y = q.y + Math.sin(t * 0.21 + q.a) * 4, x = q.x + Math.sin(t * 0.07 + q.a) * 6, z = q.z + Math.cos(t * 0.06 + q.a) * 6; jellies.set(i, k.x + x, y, k.z + z, q.a, { scale: q.s, rate: 1.7, phase: q.a, tint: q.c }); sc.sprites.move(q.halo, k.x + x, y + 0.1, k.z + z); });
      jellies.flush(J.length);
      for (let i = 0; i < 8; i++) { const side = i >> 1, hour = i & 1, yaw = side * Math.PI / 2, off = 5.2 + hour * 0.09; hands.set(i, k.x + cx + Math.sin(yaw) * off, cy + 30.5, k.z + cz + Math.cos(yaw) * off, yaw, { roll: hour ? t * 0.035 + 1.1 : t * 0.42, scale: hour ? 0.72 : 1.02, rate: 0, amp: 0 }); }
      hands.flush(8);
      octo.set(0, k.x + ox - 0.3, oy - 0.05, k.z + oz, face(k, c, ox, oz), { rate: 1.6, amp: 1, scale: 1.1 }); octo.flush(1);
      sprat.set(0, k.x + wx, wy + Math.sin(t * 1.3) * 0.12, k.z + wz, face(k, c, wx, wz), { rate: 2.6, amp: 0.8, scale: 1.05 }); sprat.flush(1);
    });
    shelter(k, k.r);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
defineChaos({
  id: 'rushhour', title: 'Rush hour', sub: 'The ghosts are late for work', secs: 22, where: ['drowned'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p; e.cars ||= []; e.next ??= 0.2; e.hit = Math.max(0, (e.hit || 0) - dt);
    const herd = troubleHerd(c, 'cars', ghostCar, 12, { glass: true });
    if ((e.next -= dt) <= 0 && e.t < e.secs - 4 && e.cars.length < 12) {
      e.next = 0.5 + c.rand() * 0.7;
      const yaw = Math.floor(c.rand() * 4) * Math.PI / 2, dx = Math.sin(yaw), dz = Math.cos(yaw), off = (c.rand() - 0.5) * 7, v = 13 + c.rand() * 8;
      e.cars.push({ x: p[0] - dx * 46 - dz * off, z: p[2] - dz * 46 + dx * off, y: p[1] + (c.rand() - 0.62) * 3, dx, dz, v, yaw, age: 0, tint: [0x6fe8ff, 0xc89aff, 0x8affc0, 0xff9ad8, 0xffe070][Math.floor(c.rand() * 5)] });
    }
    let n = 0;
    for (const q of e.cars) {
      q.age += dt; q.x += q.dx * q.v * dt; q.z += q.dz * q.v * dt;
      const qx = p[0] - q.x, qz = p[2] - q.z, along = qx * q.dx + qz * q.dz, side = qx * q.dz - qz * q.dx;
      if (e.hit <= 0 && Math.abs(along) < 2.4 && Math.abs(side) < 1.5 && Math.abs(p[1] - q.y - 0.4) < 1.7 && sk.foot?.swim) {
        e.hit = 1.1; sk.v[0] += q.dx * 7 + (side > 0 ? q.dz : -q.dz) * 3; sk.v[2] += q.dz * 7 + (side > 0 ? -q.dx : q.dx) * 3; sk.v[1] += 2.5; c.sound('bonk', { kind: 'car' }); c.shake(0.35);
        c.toast(['Beep beep!', 'Indicate, would you?', 'Mind the ghost bus!', 'Rude.'][Math.floor(c.rand() * 4)], 'back');
      }
      if (q.age < 7) herd.set(n++, q.x, q.y, q.z, q.yaw, { scale: 1.1 * Math.min(1, q.age * 3, (7 - q.age) * 3), rate: 0, amp: 0, tint: q.tint });
    }
    e.cars = e.cars.filter((q) => q.age < 7); herd.flush(n);
  },
  end() {},
});
