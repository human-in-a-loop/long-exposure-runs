// GLSL shared by all materials: sky colour, shadows, lamp pools, lighting, fog and tone curve.
// Include HEAD in a fragment shader, then call lit(...) and finish(...).

export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec3 uSunDir, uSunCol, uSunGlow, uSkyTop, uSkyMid, uSkyLow, uAmbSky, uAmbGnd, uEye, uWater;
uniform float uFogD, uExposure, uNight, uTime;
uniform sampler2D uNoise, uPool, uPoolH; uniform vec4 uPoolBox;
uniform sampler2DShadow uShFar, uShNear, uShDyn; uniform mat4 uShFarM, uShNearM, uShDynM; uniform vec4 uShNearC; uniform vec3 uShOn;

float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

/** Sky radiance in direction d, without clouds. Also used for reflections and fog. */
vec3 skyCol(vec3 d) {
  float h = max(d.y, 0.); vec3 c = mix(uSkyLow, uSkyMid, smoothstep(0., .2, h)); c = mix(c, uSkyTop, smoothstep(.1, .75, h));
  float s = max(dot(d, uSunDir), 0.); float s2 = s * s, s8 = s2 * s2 * s2 * s2; c += uSunGlow * (s8 * .3 + s8 * s8 * s8 * s8 * .55);
  return c;
}

float shMap(sampler2DShadow m, vec3 q, float r) {
  float a = texture(m, q + vec3(-r, -r * .4, 0.)) + texture(m, q + vec3(r * .4, -r, 0.)) + texture(m, q + vec3(r, r * .4, 0.)) + texture(m, q + vec3(-r * .4, r, 0.));
  return a * .25;
}
/** 1 in full sun, 0 in shade. */
float sunShade(vec3 p, vec3 n) {
  float s = 1., k = 1. - max(dot(n, uSunDir), 0.);
  vec2 e = abs(p.xz - uShNearC.xy); float edge = max(e.x, e.y), near = (1. - smoothstep(uShNearC.z * .8, uShNearC.z * .96, edge)) * uShOn.y;
  if (near > 0.) { vec3 q = (uShNearM * vec4(p + n * (.03 + .09 * k), 1.)).xyz; q.z -= .0004; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) s = shMap(uShNear, q, .00045); else near = 0.; }
  if (near < 1. && uShOn.x > 0.) { vec3 q = (uShFarM * vec4(p + n * (.35 + .9 * k), 1.)).xyz; q.z -= .0012; float f = (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z < 1.) ? shMap(uShFar, q, .00035) : 1.; s = mix(f, s, near); }
  if (uShOn.z > 0.) { vec3 q = (uShDynM * vec4(p + n * .012, 1.)).xyz; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z > 0.) { q.z = min(q.z - .0035, .9995); s = min(s, shMap(uShDyn, q, .0016)); } }   // beyond the far plane still counts, so jumps cast a shadow on ground far below
  return s;
}
/** Street-lamp and neon light at a point after dark. */
vec3 lamps(vec3 p, vec3 n) {
  if (uNight <= 0.) return vec3(0.);
  vec2 q = (p.xz - uPoolBox.xy) * uPoolBox.zw; vec3 c = texture(uPool, q).rgb; float dh = p.y - (texture(uPoolH, q).r * 180. - 20.);
  return c * c * 3.2 * uNight * exp(-max(dh, 0.) * .2) * smoothstep(-9., -1., dh) * (.4 + .6 * max(n.y, 0.));
}
/** Diffuse light arriving at a surface. wrap 0-1 softens the terminator (cloth, leaves). */
vec3 lightAt(vec3 p, vec3 n, float ao, float sh, float wrap) {
  float d = max((dot(n, uSunDir) + wrap) / (1. + wrap), 0.);
  vec3 amb = mix(uAmbGnd, uAmbSky, n.y * .5 + .5) + uSunCol * .045 * max(0., .4 - dot(n, uSunDir) * .5);
  return uSunCol * d * sh + (amb + lamps(p, n)) * ao;
}
vec3 tone(vec3 c) { c *= uExposure; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); c = pow(c, vec3(1. / 2.2)); float l = dot(c, vec3(.3, .55, .15)); c = mix(vec3(l), c, 1.1); c += vec3(.012, .004, .022) * (1. - l) * (1. - l); return c; }
/** Aerial haze, tone curve and output encoding. */
vec4 finish(vec3 c, vec3 p, float a) {
  vec3 d = p - uEye; float l = length(d); d /= max(l, 1e-4);
  float k = 1. - exp(-l * uFogD * mix(1., .45, clamp((p.y + uEye.y) * .004, 0., 1.)));
  vec3 f = skyCol(normalize(vec3(d.x, max(d.y, 0.) * .5 + .02, d.z))); c = mix(c, f, k * k * (3. - 2. * k) * .35 + k * .6);
  return vec4(tone(c), a);
}
`;

export const VERT_COMMON = /* glsl */`
precision highp float; precision highp int;
uniform float uTime;
`;
