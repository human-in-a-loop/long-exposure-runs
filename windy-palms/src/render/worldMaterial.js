// The one material that draws the whole city: a single shader that switches on the MAT id carried by each vertex.
import { ShaderMaterial, GLSL3 } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD, VERT_COMMON } from './glsl.js';

const VERT = VERT_COMMON + /* glsl */`
in vec4 tint; in vec4 kind;
out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vUv; flat out ivec2 vM;
void main() {
  vec3 p = position; ivec2 m = ivec2(kind.xy + .5);
  if (m.x == 15) { float k = float(m.y) / 255.; p.x += sin(uTime * 1.3 + p.x * .35 + p.z * .2) * .09 * k; p.z += sin(uTime * 1.7 + p.z * .4) * .06 * k; p.y += sin(uTime * 2.1 + p.x * .9 + p.z * .7) * .035 * k; }
  vP = p; vN = normal; vC = vec4(pow(tint.rgb, vec3(2.2)), tint.a); vUv = uv; vM = m;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const FRAG = HEAD + /* glsl */`
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vUv; flat in ivec2 vM;
out vec4 outCol;
uniform sampler2D uSigns;

vec3 alb, emit; float gloss, refl, wrapL;

float box(vec2 p, vec2 c, vec2 h, vec2 w) { vec2 d = (h - abs(p - c)) / max(w, vec2(1e-4)) + .5; return clamp(d.x, 0., 1.) * clamp(d.y, 0., 1.); }
float lineAt(float x, float period, float half_, float w) { float d = abs(fract(x / period + .5) - .5) * period; float a = clamp((half_ - d) / max(w, 1e-4) + .5, 0., 1.); return a * clamp(period / max(w, 1e-4) * .25, 0., 1.) + (1. - clamp(period / max(w, 1e-4) * .25, 0., 1.)) * (2. * half_ / period); }

/** Colour of a lit or dark window pane. */
void pane(vec2 cell, float mask, vec3 V, vec3 n, vec3 tint, float litShare) {
  float h = hash21(cell + float(vM.y) * 1.7), h2 = hash21(cell * 1.3 + 7.1 + float(vM.y));
  vec3 r = reflect(-V, n); r = normalize(r + (vec3(h, h2, h) - .5) * .035); vec3 e = r.y > 0. ? skyCol(r) : mix(uSkyLow, uAmbGnd, .6) * .55;
  float city = smoothstep(.16, .02, r.y - .1 * texture(uNoise, vec2(atan(r.x, r.z) * .9, .3)).g); e = mix(e, uAmbSky * .22 + uAmbGnd * .2, city * .55);
  float f = .28 + .72 * pow(1. - max(dot(V, n), 0.), 4.);
  vec3 inside = tint * (.22 + .3 * h2);
  float on = step(1. - litShare, h) * uNight; vec3 lamp = mix(vec3(1., .72, .38), vec3(.75, .88, 1.), step(.8, h2)) * (.5 + h2 * .9);
  alb = mix(alb, inside, mask); refl = mix(refl, f, mask); gloss = mix(gloss, 1., mask); emit += (e * f * tint * 1.5 + lamp * on * (1. - f * .5) * 1.25) * mask;
}

void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); vec2 uv = vUv, fw = max(fwidth(uv), vec2(1e-4)); float w = max(fw.x, fw.y), ao = vC.a; int m = vM.x; float seed = float(vM.y);
  alb = vC.rgb; emit = vec3(0.); gloss = 0.; refl = 0.; wrapL = 0.;
  float far = smoothstep(.35, 1.6, w);                      // fine patterns melt away with distance

  if (m == 1) {                                             // concrete
    vec4 a = texture(uNoise, uv * .31), b = texture(uNoise, uv * .037 + .2); alb *= .87 + .17 * a.r + .26 * (b.g - .5) + .1 * (a.b - .5);
    alb *= 1. - .34 * max(lineAt(uv.x, 4., .012, fw.x), lineAt(uv.y, 4., .012, fw.y));
  } else if (m == 2) {                                      // asphalt
    vec4 a = texture(uNoise, uv * .9), b = texture(uNoise, uv * .05); alb *= .78 + .34 * a.r + .3 * (b.g - .5); alb *= 1. - .35 * smoothstep(.62, .7, texture(uNoise, uv * .11 + .37).b) * (1. - far);
  } else if (m == 3 || m == 7) {                            // brick, brick with factory windows
    vec2 q = uv / vec2(.24, .08); float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 c = floor(q), g = abs(fract(q) - .5); float joint = max(smoothstep(.5 - .03 - fw.x * 2.1, .5 - .02, g.x), smoothstep(.5 - .09 - fw.y * 6., .5 - .06, g.y)); float k = smoothstep(.09, .02, w);
    vec3 base = alb * (.9 + .2 * (texture(uNoise, uv * .06).g - .5)); alb = mix(base * .97, mix(base * (.8 + .42 * hash21(c)), base * .55 + .12, joint * .8), k);
    if (m == 7) { vec2 cell = floor(uv / vec2(3., 3.6)), p = uv - cell * vec2(3., 3.6); float hole = box(p, vec2(1.5, 1.9), vec2(1.05, 1.15), fw), sill = box(p, vec2(1.5, .68), vec2(1.2, .09), fw), arch = box(p, vec2(1.5, 3.13), vec2(1.2, .12), fw);
      alb = mix(alb, vec3(.55, .5, .42), max(sill, arch) * .8); float bars = max(lineAt(p.x - .45, .7, .028, fw.x), lineAt(p.y - .75, .575, .028, fw.y)); alb = mix(alb, vec3(.03, .04, .045), hole); pane(cell, hole * (1. - bars), V, n, vec3(.5, .62, .6), .34); }
  } else if (m == 5) {                                      // glass curtain wall
    vec2 s = vec2(1.5, 3.6), cell = floor(uv / s), p = uv - cell * s; float band = box(p, vec2(.75, .35), vec2(2., .35), fw), mull = max(lineAt(uv.x, 1.5, .045, fw.x), lineAt(uv.y, 3.6, .07, fw.y)); vec3 t = alb * 2.; alb *= .5; pane(floor(uv / vec2(4.5, 3.6)), (1. - mull) * (1. - band * .55), V, n, t, .3); alb = mix(alb, vC.rgb * .55 + .05, mull);
  } else if (m == 6 || m == 8) {                            // masonry offices, deco stucco
    vec2 s = m == 6 ? vec2(3., 3.6) : vec2(4., 3.4), cell = floor(uv / s), p = uv - cell * s; vec4 a = texture(uNoise, uv * .12); alb *= .92 + .16 * a.g;
    float hole, sh; if (m == 6) { hole = box(p, vec2(1.5, 1.95), vec2(.95, 1.1), fw); sh = box(p, vec2(1.5, 2.95), vec2(.95, .12), fw); float pier = 1. - box(p, vec2(1.5, 1.8), vec2(1.18, 1.8), fw); alb *= 1. + .1 * pier; alb *= 1. - .25 * box(p, vec2(1.5, .62), vec2(1.15, .1), fw); }
    else { hole = box(p, vec2(2., 1.75), vec2(1.15, .8), fw); sh = box(p, vec2(2., 2.45), vec2(1.15, .1), fw); float stripe = box(p, vec2(2., 3.05), vec2(3., .07), fw) + box(p, vec2(2., 3.27), vec2(3., .05), fw); alb *= 1. - .22 * stripe; alb = mix(alb, vec3(.85, .8, .7), box(p, vec2(2., .84), vec2(1.35, .08), fw) * .7); }
    alb = mix(alb, vec3(.035), hole); float bars = m == 6 ? lineAt(p.x - 1.5, 9., .03, fw.x) + lineAt(p.y - 2.2, 9., .03, fw.y) : lineAt(p.x - 2., 1.15, .025, fw.x); pane(cell, hole * (1. - clamp(bars, 0., 1.)) * (1. - sh), V, n, vec3(.42, .52, .6), m == 6 ? .38 : .5);
  } else if (m == 22) {                                     // shopfront
    vec2 s = vec2(4., 3.2), cell = floor(uv / s), p = uv - cell * s; float hole = box(p, vec2(2., 1.5), vec2(1.86, 1.2), fw), h = hash21(cell + seed);
    alb *= .9 + .2 * h; float mull = max(lineAt(p.x - 2., 1.86, .035, fw.x), box(p, vec2(2., 2.2), vec2(2., .04), fw));
    vec2 v2 = p + (V.xz * n.zx * vec2(1., -1.)).xx * .0 ; float shelf = texture(uNoise, vec2(v2.x * .33 + h, floor(v2.y * 2.4) * .13)).r; vec3 warm = mix(vec3(1., .74, .42), vec3(.7, .9, 1.), step(.72, h)); vec3 ins = warm * (.1 + .3 * shelf) * (.45 + .55 * uNight * 2.2);
    alb = mix(alb, vec3(.03), hole); pane(cell + 40., hole * (1. - mull), V, n, vec3(.32, .36, .36), 0.); emit += ins * hole * (1. - mull) * .7;
  } else if (m == 4) {                                      // planks
    float k = floor(uv.x / .16), t = hash21(vec2(k, seed + floor(uv.y / 2.4 + hash21(vec2(k, 3.)) ))); alb *= (.78 + .34 * t) * (.9 + .24 * texture(uNoise, vec2(uv.x * 1.6, uv.y * .12)).r); alb *= 1. - .5 * lineAt(uv.x, .16, .006, fw.x);
  } else if (m == 9) {                                      // painted steel
    alb *= .92 + .16 * texture(uNoise, uv * .4).g; gloss = .5; refl = .1;
  } else if (m == 10) {                                     // chrome
    vec3 r = reflect(-V, n); float hz = smoothstep(-.02, .05, r.y); vec3 e = mix(uAmbGnd * (.35 + .4 * smoothstep(-.7, 0., r.y)) + uSunCol * .03, skyCol(r) * 1.05, hz); float sil = smoothstep(.02, .0, r.y - .13 * texture(uNoise, vec2(atan(r.x, r.z) * .55, .1)).g - .015) * hz; e = mix(e, uAmbSky * .25, sil * .8); emit += e * mix(vec3(1.), alb * 1.25, .6) * .92; alb *= .08; gloss = 1.; refl = .9;
  } else if (m == 11 || m == 18 || m == 12) {               // grass, hillside, sand
    vec4 a = texture(uNoise, vP.xz * .23), b = texture(uNoise, vP.xz * .021); alb *= .74 + .36 * a.r + .42 * (b.g - .5); wrapL = .15;
    if (m == 12) alb *= 1. + .05 * sin((uv.x + b.g * 9.) * 5.) * (1. - far); else alb = mix(alb, alb * vec3(1.12, .98, .72), smoothstep(.45, .7, a.b) * .55);
  } else if (m == 13) {                                     // ramp paint
    alb *= .95 + .1 * texture(uNoise, uv * .2).g; alb *= 1. - .22 * max(lineAt(uv.x, 2.4, .008, fw.x), lineAt(uv.y, 1.2, .008, fw.y)); alb = mix(alb, alb * .8 + .05, smoothstep(.6, .72, texture(uNoise, uv * vec2(.35, .05)).r) * .3); gloss = .6; refl = .07;
  } else if (m == 14) {                                     // light
    float a = 1. - seed / 255.; emit += alb * mix(1.15, 2.6, uNight) * a; alb *= .3 * a;
    if (seed > 0. && fract((gl_FragCoord.x + gl_FragCoord.y) * .25) < seed / 255. * 5.5) discard;
  } else if (m == 15) { alb *= .82 + .36 * texture(uNoise, vP.xz * .4 + vP.y * .13).r; wrapL = .7; emit += alb * uSunCol * .16 * pow(max(dot(-V, uSunDir), 0.), 3.) * vC.a;
  } else if (m == 16) { vec4 s = texture(uSigns, uv); vec3 c = pow(s.rgb, vec3(2.2)); alb = c * vC.rgb; emit += c * step(.5, seed / 255.) * mix(.25, 1.9, uNight); gloss = .3; refl = .04;
  } else if (m == 17) {                                     // pool tile
    vec2 c = floor(uv / .15); alb *= mix(.86 + .28 * hash21(c), 1., smoothstep(.05, .15, w)); alb = mix(alb, vec3(.72, .74, .7), max(lineAt(uv.x, .15, .008, fw.x), lineAt(uv.y, .15, .008, fw.y)) * .65); gloss = .9; refl = .12;
  } else if (m == 19) { alb *= .84 + .3 * texture(uNoise, vP.xz * .7).r; alb = mix(alb, vec3(.13), smoothstep(.6, .74, texture(uNoise, vP.xz * .31).b) * .4);
  } else if (m == 20) { alb *= .96 + .08 * texture(uNoise, uv * .3).g; gloss = 1.; refl = .16; wrapL = .25;
  } else if (m == 21) { float s = texture(uNoise, vec2(uv.x * .35, uv.y * .06 - uTime * .55)).r * .6 + texture(uNoise, vec2(uv.x * .9 + .3, uv.y * .12 - uTime * .9)).r * .5; alb = mix(uWater * 1.6, vec3(.9, .96, 1.), smoothstep(.35, .75, s)); gloss = .5; refl = .1;
  }

  float sh = sunShade(vP, n);
  vec3 L = lightAt(vP, n, ao, sh, wrapL), c = alb * L + emit;
  if (gloss > 0.) {
    vec3 h = normalize(V + uSunDir); float e = mix(18., 260., gloss * gloss); c += uSunCol * pow(max(dot(n, h), 0.), e) * sh * (.05 + refl * .9) * (e * .012 + .25);
    if (m != 5 && m != 10 && refl > 0.) { float f = pow(1. - max(dot(V, n), 0.), 5.); vec3 r = reflect(-V, n); c = mix(c, skyCol(vec3(r.x, abs(r.y), r.z)), (refl + (1. - refl) * f * .5) * .55 * ao); }
  }
  outCol = finish(c, vP, 1.);
}`;

export function worldMaterial() {
  return new ShaderMaterial({ name: 'world', glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: G });
}
