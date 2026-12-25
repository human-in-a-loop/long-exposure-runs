// Turns baked figures into one skinned mesh each, with a cloth, skin and hair finish on top of the shared city light.
import { SkinnedMesh, Skeleton, Bone, BufferGeometry, BufferAttribute, Matrix4, DataTexture, RGBAFormat, FloatType } from '../../vendor/three.min.js';
import { litMaterial } from '../render/index.js';
import { SENDS } from '../render/globals.js';
import { printTexture, REPEAT } from './print.js';

/** A skeleton whose matrices are written directly by the animation code, relative to the mesh. Three textures take turns, so a new pose never goes into one the graphics chip is still reading. */
class Rack extends Skeleton {
  constructor(n) {
    super(Array.from({ length: n }, () => new Bone())); this.computeBoneTexture(); const { data, width, height } = this.boneTexture.image, more = () => new DataTexture(data, width, height, RGBAFormat, FloatType);
    this.ring = [this.boneTexture, more(), more()]; this.turn = 0;
  }
  update() { /* three.js asks before every pass; once a frame is enough, see send */ }
  /** The pose changed: the renderer uploads it before the first pass of the next picture. */
  send() { this.turn = (this.turn + 1) % 3; this.boneTexture = this.ring[this.turn]; this.boneTexture.needsUpdate = true; SENDS.add(this.boneTexture); }
  dispose() { for (const t of this.ring) { SENDS.delete(t); t.dispose(); } }
}

/** m: output of Sculpt.bake(). */
export function geometry(m) {
  const g = new BufferGeometry(), put = (n, a, k, norm) => g.setAttribute(n, new BufferAttribute(a, k, norm)); put('position', m.pos, 3); put('normal', m.nrm, 3); put('tint', m.tint, 4, true); put('uv', m.uv, 2); put('fab', m.fab, 4); put('skinIndex', m.bone, 4); put('skinWeight', m.wt, 4); g.setIndex(new BufferAttribute(m.idx, 1)); return g;
}
export function skinned(geo, mat, bones) { const s = new SkinnedMesh(geo, mat); s.bindMode = 'detached'; s.bind(new Rack(bones), new Matrix4()); s.frustumCulled = false; s.matrixAutoUpdate = false; return s; }

const BODY = /* glsl */`
  int fm = int(vFab.x + .5); float fold = vFab.y / 255., px = fwidth(vUv.x) + fwidth(vUv.y), near = 1. - smoothstep(.0035, .014, px), hgt = 0.;
  if (fm == 0) { gloss = .24; refl = .03; emit += alb * uSunCol * .035 * (1. - near * .3); }
  else if (fm == 1 || fm == 3 || fm == 7 || fm == 11) {                          // cloth: soft creases that run mostly round the limb
    float a = texture(uNoise, vUv * vec2(1.1, 2.6) + .13).g, b = texture(uNoise, vUv * vec2(2.7, 5.2) + a * .25).g; hgt = (a * .65 + b * .35 - .5) * fold; alb *= 1. + hgt * .55;
    float w = fm == 3 ? texture(uNoise, vUv * vec2(9., 5.)).r - .5 : texture(uNoise, vUv * 7.).a - .5; alb *= 1. + w * (fm == 3 ? .5 : .1) * near; hgt *= .016; if (fm == 7) { gloss = .62; refl = .22; } else gloss = 0.;
    if (fm == 11) alb *= pow(texture(uPrint, vUv / REPEAT).rgb, vec3(2.2));
  }
  else if (fm == 2) { float r = .5 + .5 * sin(vUv.x * 480.); alb *= mix(.86, .72 + .28 * r, near); }
  else if (fm == 4) { gloss = .5; refl = .06; }
  else if (fm == 5) { gloss = .85; refl = .75; }
  else if (fm == 6) { float s = texture(uNoise, vUv * vec2(9., .7)).r - .5; alb *= 1. + s * .8 * mix(.35, 1., near) * min(1., fold * 1.6); gloss = .1 + fold * .5; refl = .04; }
  else if (fm == 8) { gloss = .95; refl = .12; ao = 1.; }
  else if (fm == 10) { float b = texture(uNoise, vUv * 1.7).g - .5; alb *= 1. + b * fold * .7; gloss = .5; refl = .06; }
  if (near > 0. && hgt != 0.) { vec3 dx = dFdx(vP), dy = dFdy(vP), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); if (abs(det) > 1e-12) { vec3 g = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); n = normalize(mix(n, normalize(abs(det) * n - g), near * .9)); } }
`.replace('REPEAT', REPEAT.toFixed(3));
export const bodyMaterial = () => litMaterial({ name: 'skater', tint: true, gloss: 0.3, refl: 0.05, wrap: 0.3, rim: 0.85, vertexHead: 'in vec4 fab; out vec4 vFab;', vertexBody: 'vFab = fab;', fragmentHead: 'in vec4 vFab; uniform sampler2D uPrint;', fragmentBody: BODY, uniforms: { uPrint: { value: printTexture() } } });
export const boardMaterial = (map) => litMaterial({ name: 'board', tint: true, map, gloss: 0.4, refl: 0.08, wrap: 0.1, rim: 0.5, vertexHead: 'in vec4 fab; out vec4 vFab;', vertexBody: 'vFab = fab;', fragmentHead: 'in vec4 vFab;', fragmentBody: 'int fm = int(vFab.x + .5); if (fm == 5) { gloss = .8; refl = .6; } else if (fm == 1) { gloss = 0.; }' });
