// Material for everything that moves: skater, board, cars, trains, birds. Same light, shadows and fog as the city.
import { ShaderMaterial, GLSL3, Color, FrontSide, DoubleSide } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD } from './glsl.js';

const VERT = /* glsl */`
precision highp float; precision highp int;
#include <common>
#include <skinning_pars_vertex>
uniform float uTime;
#ifdef HAS_TINT
in vec4 tint;
#endif
#ifdef HAS_GLOW
in float glow; out float vGlow;
#endif
out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vUv;
VERTEX_HEAD
void main() {
  vec3 objectNormal = normal, transformed = position;
  VERTEX_BODY
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
  mm = modelMatrix * instanceMatrix;
  #endif
  vec4 wp = mm * vec4(transformed, 1.); vP = wp.xyz; vN = normalize(mat3(mm) * objectNormal); vUv = uv; vC = vec4(1.);
  #ifdef HAS_TINT
  vC = vec4(pow(tint.rgb, vec3(2.2)), tint.a);
  #endif
  #ifdef USE_INSTANCING_COLOR
  #ifdef MASKED
  vC.rgb = mix(vC.rgb, vC.rgb * instanceColor, vC.a); vC.a = 1.;
  #else
  vC.rgb *= instanceColor;
  #endif
  #endif
  #ifdef HAS_GLOW
  vGlow = glow;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FRAG = HEAD + /* glsl */`
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vUv; out vec4 outCol;
#ifdef HAS_GLOW
in float vGlow;
#endif
#ifdef HAS_MAP
uniform sampler2D uMap;
#endif
uniform vec3 uColor; uniform vec4 uLook;   // gloss, reflect, wrap, rim
uniform float uOpacity;
FRAGMENT_HEAD
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 V = normalize(uEye - vP), alb = uColor * vC.rgb, emit = vec3(0.); float gloss = uLook.x, refl = uLook.y, ao = vC.a, alpha = uOpacity;
  #ifdef HAS_MAP
  vec4 t = texture(uMap, vUv); alb *= pow(t.rgb, vec3(2.2)); alpha *= t.a;
  #ifndef SEE_THROUGH
  if (alpha < .4) discard;   // cut-out stickers and leaves on small moving things only
  #endif
  #endif
  FRAGMENT_BODY
  float sh = sunShade(vP, n), ndv = max(dot(V, n), 0.), edge = 1. - ndv; vec3 c = paint(alb, lightAt(vP, n, ao, sh, uLook.z)) + emit;
  #ifdef HAS_GLOW
  c += vC.rgb * vGlow * mix(.35, 2.2, uNight);
  #endif
  // rim: warm where the sun grazes, sky blue from above, so people and cars stand out from the street in any light
  vec3 rim = uSunCol * .3 * sh * smoothstep(-.35, .5, dot(n, uSunDir)) + uAmbSky * .5 * (n.y * .5 + .5) + uAmbSide * .8 * (dot(n.xz, uSunDir.xz) * .5 + .5); c += rim * edge * edge * edge * uLook.w * (alb * .85 + .07) * ao; c += alb * (uAmbSky + uAmbSide) * (.34 * uLook.w * ndv * ao);   // a little fill from the camera's side keeps backlit faces readable
  if (gloss > 0.) { vec3 h = normalize(V + uSunDir); float e = mix(14., 220., gloss * gloss), f = pow(edge, 4.); c += uSunCol * pow(max(dot(n, h), 0.), e) * sh * (.04 + refl * .8) * (e * .012 + .3); c = mix(c, envCol(reflect(-V, n), (1. - gloss) * 5.), clamp((refl + (1. - refl) * f * .55) * .75 * gloss, 0., 1.) * ao); }
  outCol = finish(c, vP, alpha);
}`;

/**
 * @param {object} o
 *   color hex · tint true when the geometry has a normalised RGBA `tint` attribute (alpha = ambient occlusion)
 *   map texture · gloss 0-1 · refl 0-1 · wrap 0-1 (cloth, skin) · rim 0-1 · glow true when the geometry has a float `glow` attribute
 *   masked: instance colour only tints where tint.a is 1 (car paint versus glass and tyres) · double · opacity, transparent
 *   vertexHead / vertexBody (may edit `transformed`, `objectNormal`) · fragmentHead / fragmentBody (may edit alb, emit, gloss, refl, ao, alpha)
 *   uniforms: extra uniforms. Snippets can use everything in glsl.js (uNight, uTime, envCol, hash21 ...) and vP, vN, vUv, n, V
 */
export function litMaterial(o = {}) {
  const defines = {}; if (o.tint) defines.HAS_TINT = 1; if (o.map) defines.HAS_MAP = 1; if (o.glow) defines.HAS_GLOW = 1; if (o.masked) defines.MASKED = 1; if (o.transparent) defines.SEE_THROUGH = 1;
  const put = (s, a, b) => s.replace(a + '_HEAD', () => o[b + 'Head'] || '').replace(a + '_BODY', () => o[b + 'Body'] || '');
  const m = new ShaderMaterial({
    name: o.name || 'lit', glslVersion: GLSL3, defines, vertexShader: put(VERT, 'VERTEX', 'vertex'), fragmentShader: put(FRAG, 'FRAGMENT', 'fragment'), side: o.double ? DoubleSide : FrontSide, transparent: !!o.transparent, depthWrite: !o.transparent,
    uniforms: { ...G, ...(o.uniforms || {}), uColor: { value: new Color(o.color ?? 0xffffff) }, uLook: { value: [o.gloss ?? 0, o.refl ?? 0, o.wrap ?? 0.15, o.rim ?? 0.4] }, uOpacity: { value: o.opacity ?? 1 }, uMap: { value: o.map || null } },
  });
  return m;
}
