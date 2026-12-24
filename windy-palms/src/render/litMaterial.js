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
#ifdef USE_INSTANCING_COLOR
in vec3 instanceColor;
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
  vec4 t = texture(uMap, vUv); alb *= pow(t.rgb, vec3(2.2)); alpha *= t.a; if (alpha < .02) discard;
  #endif
  FRAGMENT_BODY
  float sh = sunShade(vP, n); vec3 c = alb * lightAt(vP, n, ao, sh, uLook.z) + emit;
  #ifdef HAS_GLOW
  c += vC.rgb * vGlow * mix(.35, 2.2, uNight);
  #endif
  float f = pow(1. - max(dot(V, n), 0.), 4.); c += (uSunCol * .2 * sh + uAmbSky * .55) * f * uLook.w * (.35 + .65 * max(n.y, 0.)) * (alb + .08);
  if (gloss > 0.) { vec3 h = normalize(V + uSunDir); float e = mix(14., 220., gloss * gloss); c += uSunCol * pow(max(dot(n, h), 0.), e) * sh * (.04 + refl * .8) * (e * .012 + .3); vec3 r = reflect(-V, n); c = mix(c, r.y > 0. ? skyCol(r) : uAmbGnd * .6, clamp((refl + (1. - refl) * f * .6) * .6 * gloss, 0., 1.)); }
  outCol = finish(c, vP, alpha);
}`;

/**
 * @param {object} o
 *   color hex · tint true when the geometry has a normalised RGBA `tint` attribute (alpha = ambient occlusion)
 *   map texture · gloss 0-1 · refl 0-1 · wrap 0-1 (cloth, skin) · rim 0-1 · glow true when the geometry has a float `glow` attribute
 *   masked: instance colour only tints where tint.a is 1 (car paint versus glass and tyres) · double · opacity, transparent
 *   vertexHead / vertexBody (may edit `transformed`, `objectNormal`) · fragmentHead / fragmentBody (may edit alb, emit, gloss, refl, ao, alpha)
 *   uniforms: extra uniforms
 */
export function litMaterial(o = {}) {
  const defines = {}; if (o.tint) defines.HAS_TINT = 1; if (o.map) defines.HAS_MAP = 1; if (o.glow) defines.HAS_GLOW = 1; if (o.masked) defines.MASKED = 1;
  const put = (s, a, b) => s.replace(a + '_HEAD', o[b + 'Head'] || '').replace(a + '_BODY', o[b + 'Body'] || '');
  const m = new ShaderMaterial({
    name: o.name || 'lit', glslVersion: GLSL3, defines, vertexShader: put(VERT, 'VERTEX', 'vertex'), fragmentShader: put(FRAG, 'FRAGMENT', 'fragment'), side: o.double ? DoubleSide : FrontSide, transparent: !!o.transparent, depthWrite: !o.transparent,
    uniforms: { ...G, ...(o.uniforms || {}), uColor: { value: new Color(o.color ?? 0xffffff) }, uLook: { value: [o.gloss ?? 0, o.refl ?? 0, o.wrap ?? 0.15, o.rim ?? 0.4] }, uOpacity: { value: o.opacity ?? 1 }, uMap: { value: o.map || null } },
  });
  return m;
}
