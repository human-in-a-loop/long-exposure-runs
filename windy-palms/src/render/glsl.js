// GLSL shared by all materials: sky colour, reflections, shadows, lamp pools, lighting, haze and tone curve.
// Include HEAD in a fragment shader, then: sunShade, lightAt, finish. Never use `discard`: it switches off hidden-surface
// removal on phone GPUs, which costs more than anything else in these shaders.

export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp samplerCube;
uniform vec3 uSunDir, uSunCol, uSunGlow, uSkyTop, uSkyMid, uSkyLow, uSkyAnti, uAmbSky, uAmbGnd, uAmbSide, uEye, uWater, uShadeTint;
uniform float uFogD, uExposure, uNight, uTime, uMurk; uniform vec4 uStrata;
uniform sampler2D uNoise, uPool; uniform vec4 uPoolBox, uBlob, uLamp; uniform samplerCube uEnv;
uniform sampler2DShadow uShFar, uShNear, uShDyn; uniform mat4 uShFarM, uShNearM, uShDynM; uniform vec4 uShNearC; uniform vec3 uShOn;

float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sq(float x) { return x * x; }

/** Sky at the horizon: warm under the sun, violet opposite it. s: cosine of the angle to the sun. */
vec3 horizon(float s) { return mix(uSkyAnti, uSkyLow, smoothstep(-.7, .8, s)); }
vec3 sunBloom(float s) { s = max(s, 0.); float s2 = s * s, s8 = s2 * s2 * s2 * s2; return uSunGlow * (s8 * .26 + s8 * s8 * s8 * s8 * .5); }
/** Sky radiance in direction d, without clouds. */
vec3 skyCol(vec3 d) {
  float h = max(d.y, 0.), s = dot(d, uSunDir); vec3 c = mix(horizon(s), uSkyMid, smoothstep(0., .22, h)); c = mix(c, uSkyTop, smoothstep(.1, .75, h));
  return c + sunBloom(s);
}
/** Reflected surroundings (sky, clouds, skyline, ground), baked into a small cube map whenever the light changes. blur: mip levels to add. */
vec3 envCol(vec3 r, float blur) { vec3 e = texture(uEnv, r, blur).rgb; return e * e * 6.; }

float shMap(sampler2DShadow m, vec3 q, float r) {
  return .25 * (texture(m, q + vec3(-r, -r * .4, 0.)) + texture(m, q + vec3(r * .4, -r, 0.)) + texture(m, q + vec3(r, r * .4, 0.)) + texture(m, q + vec3(-r * .4, r, 0.)));
}
/** 1 in full sun, 0 in shade. Costs nothing on surfaces that face away. */
float sunShade(vec3 p, vec3 n) {
  float nl = dot(n, uSunDir), k = 1. - max(nl, 0.), s = 1.; if (nl < -.45) return 0.;
  vec3 e = p - uEye; float far = dot(e, e), near = (1. - smoothstep(uShNearC.w * .84, uShNearC.w, distance(p, uShNearC.xyz))) * uShOn.y;
  if (near > 0.) { vec3 q = (uShNearM * vec4(p + n * (.012 + .1 * k), 1.)).xyz; q.z -= .00012; if (k <= .45) s = shMap(uShNear, q, .0005); else {   // wider where the light only grazes, or curved ramps get a ragged edge
    const float r = .0018; vec4 o = vec4(texture(uShNear, q + vec3(-r, -r * .4, 0.)), texture(uShNear, q + vec3(r * .4, -r, 0.)), texture(uShNear, q + vec3(r, r * .4, 0.)), texture(uShNear, q + vec3(-r * .4, r, 0.))); float c = texture(uShNear, q), i = texture(uShNear, q + vec3(.00044, -.0011, 0.)), w = dot(o, vec4(.25)), t = smoothstep(.45, .75, k);
    if (c + w + i < .001) s = 0.; else if (min(min(c, i), min(o.x, min(o.z, o.w))) > .999) s = mix(1., .5 + .5 * w, t);   // all dark, or all lit: no need to look closer
    else s = mix(shMap(uShNear, q, .0005), .5 * (shMap(uShNear, q, .0011) + w), t); } }
  if (near < 1. && uShOn.x > 0.) { vec3 q = (uShFarM * vec4(p + n * (.3 + .7 * k), 1.)).xyz; q.z -= .0005; float f = far < 22500. ? shMap(uShFar, q, .0004) : texture(uShFar, q); if (max(abs(q.x - .5), abs(q.y - .5)) > .5) f = 1.; s = mix(f, s, near); }
  if (uShOn.z > 0.) { vec3 q = (uShDynM * vec4(p + n * .012, 1.)).xyz, a = abs(q - .5); if (max(a.x, a.y) < .5 && q.z > 0.) { q.z = min(q.z - .0035, .9995); s = min(s, shMap(uShDyn, q, .0014)); } }   // beyond the far plane still counts, so jumps cast a shadow on ground far below
  return s;
}
/** Street-lamp and neon light at a point after dark. The map holds colour and the height of the lit ground. */
vec3 lamps(vec3 p, vec3 n) {
  if (uNight <= 0.) return vec3(0.);
  vec4 q = texture(uPool, (p.xz - uPoolBox.xy) * uPoolBox.zw); float dh = p.y - q.a;
  return q.rgb * 2.9 * uNight * exp(-max(dh - 1.2, 0.) * .2) * smoothstep(-14., -5., dh) * (.42 + .58 * max(n.y, 0.));
}
/** Soft dark spot straight below the skater: grounds the feet and shows where a jump will come down. */
float footSpot(vec3 p, vec3 n) {
  vec3 d = uBlob.xyz - p; float h = max(d.y, 0.), r = .34 + min(h * .06, .5), k = 1. - smoothstep(.2, 1., length(d.xz) / r);
  return 1. - k * uBlob.w * max(n.y, 0.) * smoothstep(-.12, -.02, d.y) * (1. - smoothstep(8., 30., h)) * .5;
}
/** Diffuse light arriving at a surface. wrap 0-1 softens the terminator (cloth, leaves). */
vec3 lightAt(vec3 p, vec3 n, float ao, float sh, float wrap) {
  float nl = dot(n, uSunDir), d = max((nl + wrap) / (1. + wrap), 0.), side = dot(n.xz, uSunDir.xz) * .5 + .5;
  vec3 amb = mix(uAmbGnd, uAmbSky, n.y * .5 + .5) + uAmbSide * side * side + uSunCol * .02 * (1. - side);   // the last term is light bounced back off sunny walls
  return (uSunCol * d * sh + (amb + lamps(p, n)) * ao) * footSpot(p, n);
}
/** Paint under that light. Blue light turns yellow and orange paint olive, so strong warm colours get as much red as green. */
vec3 paint(vec3 a, vec3 l) { l.r = mix(l.r, max(l.r, l.g * 1.08), smoothstep(.45, .9, (a.r - a.b) / max(a.r, 1e-3))); return a * l; }
/** Keeps hues true while highlights roll off to warm white, then lifts a little violet into the deepest tones. */
vec3 tone(vec3 c) {
  c = max(c * uExposure, 0.); float pk = max(c.r, max(c.g, c.b)), q = pk < .5 ? pk : .5 + .5 * (1. - exp(-(pk - .5) * 1.55)); c *= q / max(pk, 1e-4);
  c = mix(c, vec3(q) * vec3(1., .985, .95), .72 * smoothstep(.9, 4., pk)); c = pow(c, vec3(.4545));
  float l = dot(c, vec3(.3, .55, .15)); c = mix(c, c * c * (3. - 2. * c), .32); return c + uShadeTint * sq(1. - l);
}
/** The colour of the water round about at this height. */
vec3 deepCol(float y) { return mix(mix(uWater * .62 + vec3(0., .02, .034), vec3(.001, .006, .016), smoothstep(0., 62., -6. - y)), uStrata.rgb, uStrata.a); }
/** Aerial haze, tone curve and output encoding. */
vec4 finish(vec3 c, vec3 p, float a) {
  float under = -6.15 - p.y; if (under > 0.) c = mix(c, deepCol(p.y), (1. - exp(-under * .07)) * (1. - .84 * (1. - smoothstep(9., 30., distance(p, uLamp.xyz))) * uLamp.w));      // below the sea all goes blue, then black, except near a light
  vec3 d = p - uEye; float l = length(d); d /= max(l, 1e-4);
  if (uEye.y < -6.15) return vec4(tone(mix(c, deepCol(uEye.y), 1. - exp(-l * .0105 * uMurk))), a);      // looking about under water
  float k = 1. - exp(-l * uFogD * mix(1., .45, clamp((p.y + uEye.y) * .004, 0., 1.)) * (1. - .55 * clamp((uEye.y - 120.) * .0011, 0., 1.))), s = dot(d, uSunDir);
  return vec4(tone(mix(c, horizon(s) + sunBloom(s) * .8, k * (.62 + .33 * k))), a);
}
`;

/** Drifting clouds over skyCol, for the dome and the reflection map. */
export const CLOUDS = /* glsl */`
vec3 cloudy(vec3 d, vec3 c) {
  if (d.y < .012) return c;
  vec2 q = d.xz / (d.y + .14); float t = uTime * .0022, s = dot(d, uSunDir);
  float a = texture(uNoise, q * .075 + vec2(t, 0.)).g, b = texture(uNoise, q * .21 + vec2(t * 1.7, .3)).g, e = texture(uNoise, q * .55 + vec2(t * 2.3, .7)).g, k = a * .62 + b * .27 + e * .11;
  float a2 = texture(uNoise, (q + uSunDir.xz * .2) * .075 + vec2(t, 0.)).g, cov = smoothstep(.5, .68, k) * smoothstep(.012, .13, d.y), lit = clamp(.42 + (a - a2) * 3. + (e - .5) * .5, 0., 1.);
  vec3 shade = mix(uSkyMid, uAmbSky, .55) * .72, sun = horizon(s) * .72 + uSunCol * .13 + sunBloom(s) * .5;
  vec3 cl = mix(shade, sun, lit * mix(1., .72, cov)); c = mix(c, cl, cov * .86);
  float wisp = smoothstep(.55, .9, texture(uNoise, q * vec2(.03, .13) + vec2(t * .6, .1)).g) * smoothstep(.08, .4, d.y); return mix(c, sun, wisp * .28);   // thin high streaks
}
`;

export const VERT_COMMON = /* glsl */`
precision highp float; precision highp int;
uniform float uTime;
`;
