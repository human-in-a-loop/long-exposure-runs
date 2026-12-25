// The materials that draw the whole city. Each vertex carries a MAT id and the shader switches on it, so a block of city is one
// or two draw calls. Two programs share the work: `ground` (everything skated on, plus props) and `facade` (walls with windows),
// so the ground never pays for the windows. `veil` draws the few see-through things: chain-link and light beams.
import { ShaderMaterial, GLSL3 } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD, VERT_COMMON } from './glsl.js';

const VERT = VERT_COMMON + /* glsl */`
in vec4 tint; in vec4 kind;
out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vUv; flat out ivec2 vM; flat out float vSeed;
void main() {
  vec3 p = position; ivec2 m = ivec2(kind.xy + .5);
  if (m.x == 15) { float k = float(m.y) / 255.; p.x += sin(uTime * 1.3 + p.x * .35 + p.z * .2) * .09 * k; p.z += sin(uTime * 1.7 + p.z * .4) * .06 * k; p.y += sin(uTime * 2.1 + p.x * .9 + p.z * .7) * .035 * k; }
  vP = p; vN = normal; vC = vec4(pow(tint.rgb, vec3(2.2)), tint.a); vUv = uv; vM = m; vSeed = float(m.y) + floor(dot(tint.rgb, vec3(37., 71., 113.)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const COMMON = /* glsl */`
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vUv; flat in ivec2 vM; flat in float vSeed;
out vec4 outCol;
vec3 alb, emit; float gloss, refl, wrapL, blurL, sheen;

/** Filtered rectangle and repeating line: they fade to their average instead of shimmering. w: metres per pixel. */
float box(vec2 p, vec2 c, vec2 h, vec2 w) { vec2 d = (h - abs(p - c)) / w + .5; return clamp(d.x, 0., 1.) * clamp(d.y, 0., 1.); }
float lineAt(float x, float period, float h, float w) { float d = abs(fract(x / period + .5) - .5) * period; return mix(clamp((h - d) / w + .5, 0., 1.) * min(1., 2. * h / w + .35), 2. * h / period, clamp(w / period * 3. - .5, 0., 1.)); }
vec3 brick(vec3 c, vec2 uv, vec2 fw) {
  float k = 1. - smoothstep(.02, .09, max(fw.x, fw.y)); c *= .8 + .4 * texture(uNoise, uv * .045).g; if (k <= 0.) return c * .96;
  vec2 q = uv / vec2(.24, .08); float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 id = floor(q), g = abs(fract(q) - .5);
  float joint = max(smoothstep(.47 - fw.x * 2.1, .48, g.x), smoothstep(.41 - fw.y * 6., .44, g.y));
  return mix(c * .96, mix(c * (.76 + .46 * hash21(id)), c * .5 + .1, joint * .75), k);
}
void shine(vec3 n, vec3 V, float sh, inout vec3 c) {
  float ndv = max(dot(V, n), 0.);
  if (gloss > 0.) {
    vec3 h = normalize(V + uSunDir); if (sh > 0. && dot(n, h) > .8) {              // the sun in a floor: a worn sheen with a brighter core, not a disc
      vec2 q = (texture(uNoise, vP.xz * .17 + vP.y * .1).rg - .5) * .075 + (texture(uNoise, vP.xz * 1.1).gb - .5) * .04; float s = max(dot(n, normalize(h + vec3(q.x, 0., q.y))), 0.), e = mix(18., 240., gloss * gloss);
      c += uSunCol * sh * (.05 + refl * .9) * (pow(s, e) * (e * .0045 + .12) + pow(s, e * .13) * (e * .001 + .08));
    }
    if (refl > 0.) { float f = pow(1. - ndv, 5.); vec3 r = reflect(-V, n); c = mix(c, envCol(r, blurL + 1.), (refl + (1. - refl) * f * .5) * .62 * vC.a); }
  }
  c += uSunCol * (alb + .02) * (sheen * sh * pow(max(dot(-V, uSunDir), 0.), 5.) * sq(1. - ndv));   // low sun skimming over rough ground
}
`;

const GROUND = HEAD + COMMON + /* glsl */`
uniform sampler2D uSigns;
/** Curved wheel mark in some of the cells of a coarse grid. odds: share of cells that have one. */
float skid(vec2 uv, float size, float odds, float w) {
  vec2 id = floor(uv / size), q = uv / size - id - .5; float h = hash21(id + 3.1); if (h > odds) return 0.;
  float a = hash21(id + 7.7) * 6.28, R = .5 + 1.8 * hash21(id + 1.3); vec2 d = vec2(cos(a), sin(a)); float r = abs(length(q - d * R) - R) * size, along = abs(dot(q, vec2(-d.y, d.x)));
  return clamp((.006 + .016 * h / odds - r) / w + .5, 0., 1.) * (1. - smoothstep(.2, .44, along)) * smoothstep(-.4, .3, sin(along * 40. + h * 60.) + 1.2);
}
void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); vec2 uv = vUv, fw = max(fwidth(uv), vec2(1e-4)); float w = max(fw.x, fw.y); int m = vM.x; float seed = float(vM.y);
  alb = vC.rgb; emit = vec3(0.); gloss = 0.; refl = 0.; wrapL = 0.; blurL = 1.; sheen = 0.;
  float close = 1. - smoothstep(.012, .07, w), slope = 1. - abs(n.y);          // fine patterns melt away with distance

  if (m == 1) {                                             // concrete: clouds of tone, joints, trowel speckle, form lines and drips where it curves up
    vec4 b = texture(uNoise, uv * .043 + .2); alb *= .72 + .44 * b.g; sheen = .5;
    alb *= 1. - .3 * max(lineAt(uv.x, 4., .011, fw.x), lineAt(uv.y, 4., .011, fw.y));
    if (close > 0.) { vec4 a = texture(uNoise, uv * .37); alb *= mix(1., .86 + .2 * a.r + .07 * a.g, close); alb *= 1. - .3 * skid(uv + .7, 2.3, .22, w) * close; }
    if (slope > .06) { float s = smoothstep(.06, .3, slope); alb *= 1. - .13 * s * lineAt(uv.y, 1.2, .009, fw.y); alb *= 1. - .16 * s * smoothstep(.5, .85, texture(uNoise, vec2(uv.x * .21, uv.y * .03 + .4)).g * .7 + .3 * b.g); }
  } else if (m == 2) {                                      // asphalt: grain, patches, hairline cracks
    vec4 b = texture(uNoise, uv * .05); alb *= .92 + .4 * b.g; sheen = 1.; alb = mix(alb, alb * .72, smoothstep(.6, .63, texture(uNoise, uv * .021 + .37).g) * .7);
    if (close > 0.) { vec4 a = texture(uNoise, uv * .9); alb *= mix(1., .74 + .5 * a.r, close); alb *= 1. - .45 * smoothstep(.975, 1., texture(uNoise, uv * .13).b) * smoothstep(.58, .74, b.g) * close; }
  } else if (m == 3) { alb = brick(alb, uv, fw);
  } else if (m == 13) {                                     // ramp paint: panel seams, screws, scuffs and board skids
    vec4 b = texture(uNoise, uv * vec2(.05, .031) + .13); alb *= .9 + .2 * b.g; gloss = .62; refl = .06; blurL = 2.;
    alb *= 1. - .24 * max(lineAt(uv.x, 2.4, .007, fw.x), lineAt(uv.y, 1.2, .007, fw.y));
    if (close > 0.) { vec4 a = texture(uNoise, uv * vec2(.23, .05)); alb = mix(alb, alb * .4 + .012, max(skid(uv, 1.9, .5, w), skid(uv + 5.3, 1.1, .25, w)) * .55 * close); vec2 s = abs(fract(uv / vec2(.8, .6) + .5) - .5) * vec2(.8, .6); alb *= 1. - .3 * close * (1. - smoothstep(.012, .012 + w, length(s - vec2(.03)))); alb = mix(alb, alb * .82 + .06, smoothstep(.55, .85, a.r) * .28 * close); gloss -= .25 * b.g; }
  } else if (m == 11 || m == 18) {                          // lawn, hillside
    vec2 g1 = mat2(.8, -.6, .6, .8) * vP.xz, g2 = mat2(.38, .925, -.925, .38) * vP.xz; vec4 b = texture(uNoise, g1 * .0067), d = texture(uNoise, g2 * .029 + b.g * .2), a = mix(vec4(.5), texture(uNoise, vP.xz * .17), 1. - smoothstep(.15, .9, w)); wrapL = .2; float l = dot(alb, vec3(.3, .55, .15));
    alb = mix(vec3(l), alb, .82) * vec3(1.02, .97, 1.12);
    if (m == 11) alb *= (.5 + .34 * a.r + .3 * d.g + .42 * b.g) * mix(vec3(1.06, .96, .8), vec3(.94, 1., .96), d.g);
    else {                                                  // dry earth with sage and olive scrub in clumps, bare strata where it is steep
      float brush = smoothstep(.36, .58, a.g * .3 + d.g * .45 + b.g * .25) * smoothstep(.62, .86, n.y); vec3 earth = mix(alb * vec3(.98, .96, .92), alb * vec3(1.05, .84, .72), smoothstep(.45, .9, b.b));
      earth *= mix(1., .62 + .66 * texture(uNoise, vec2(b.g * .4 + d.g * .08, vP.y * .03 + d.g * .1 + b.r * .05)).g, 1. - smoothstep(.72, .95, n.y));
      alb = mix(earth * (.76 + .4 * a.r), mix(vec3(.15, .165, .085), vec3(.27, .285, .175), a.r * .6 + d.r * .4), brush * .85); n = normalize(n + vec3(d.g - .5, 0., d.r - .5) * .45 + vec3(a.g - .5, 0., a.r - .5) * .3);
    }
  } else if (m == 12) {                                     // sand with wind ripples
    vec4 a = texture(uNoise, vP.xz * .23), b = texture(uNoise, vP.xz * .021); alb *= .74 + .2 * a.r + .34 * b.g; wrapL = .15; sheen = .4; alb *= 1. + .06 * sin((uv.x + b.g * 9.) * 5.) * (1. - smoothstep(.1, .6, w)); alb *= 1. - .2 * smoothstep(.62, .8, a.b * a.g * 1.5) * close;
  } else if (m == 19) {                                     // road paint, rubbed through in places
    alb *= .9 + .12 * texture(uNoise, vP.xz * .7).r; alb = mix(alb, vec3(.1), smoothstep(.62, .8, texture(uNoise, vP.xz * .31).r) * .5 * (1. - smoothstep(.02, .2, w))); sheen = .8;
  } else if (m == 4) {                                      // planks
    float k = floor(uv.x / .16), t = hash21(vec2(k, vSeed + floor(uv.y / 2.4 + hash21(vec2(k, 3.))))), f = clamp(1.4 - w * 6., 0., 1.); alb *= mix(.92, .76 + .36 * t, f) * (.88 + .26 * texture(uNoise, vec2(uv.x * 1.6 + t, uv.y * .12)).r); alb *= 1. - .55 * lineAt(uv.x, .16, .006, fw.x); alb *= 1. - .3 * close * lineAt(uv.y + 2.4 * hash21(vec2(k, 3.)), 2.4, .006, fw.y); sheen = .3;
  } else if (m == 9) {                                      // painted steel
    alb *= .9 + .2 * texture(uNoise, uv * .4).g; gloss = .55; refl = .07; blurL = 3.4;
  } else if (m == 10) {                                     // chrome: all reflection, tinted by its colour
    gloss = 1.; vec3 r = reflect(-V, n); vec3 e = envCol(r, 1.6) + uSunCol * (1. - step(.9, uNight)) * smoothstep(.9955, .999, dot(r, uSunDir)) * 1.4; e *= e / (e + .22) * 1.22; emit += e * mix(vec3(1.), alb, .8) * (.45 + .55 * vC.a); alb *= .05;
  } else if (m == 14) { float core = sq(max(dot(V, n), 0.)); emit += mix(alb, vec3(1.), .25 * core) * mix(.95, 2.7, uNight) * (1. - seed / 255.); alb *= .3 + seed / 365.;   // lamp and neon; aux dims it
  } else if (m == 15) {                                     // leaves: sage and olive, glowing when the sun is behind them
    float l = dot(alb, vec3(.3, .55, .15)); alb = mix(vec3(l), alb, .8) * vec3(.98, .96, 1.1) * (.95 + .55 * texture(uNoise, vP.xz * .4 + vP.y * .13).r); wrapL = .55; emit += alb * vec3(1.05, 1., .5) * uSunCol * .2 * pow(max(dot(-V, uSunDir), 0.), 3.) * vC.a;
  } else if (m == 16) {                                     // sign
    vec3 s = texture(uSigns, uv).rgb; s *= s * (.35 + .65 * s); alb = s * vC.rgb; emit += s * mix(.2 * uNight, mix(.3, 1.3, uNight), step(128., seed)); gloss = .4;
  } else if (m == 17) {                                     // pool tile
    vec2 c = floor(uv / .15); alb *= mix(.8 + .4 * hash21(c), 1., smoothstep(.05, .15, w)); alb = mix(alb, vec3(.6, .62, .58), max(lineAt(uv.x, .15, .007, fw.x), lineAt(uv.y, .15, .007, fw.y)) * .6); gloss = .9; refl = .1; blurL = .5;
  } else if (m == 20) {                                     // icing: wet gloss over soft sugar
    alb *= .94 + .12 * texture(uNoise, uv * .3).g; gloss = .92; refl = .12; wrapL = .3; blurL = 1.5; emit += alb * alb * uAmbSky * .22;
  } else if (m == 21) {                                     // falling water
    float s = texture(uNoise, vec2(uv.x * .35, uv.y * .06 - uTime * .55)).r * .6 + texture(uNoise, vec2(uv.x * .9 + .3, uv.y * .12 - uTime * .9)).r * .5; alb = mix(uWater * 1.6 + .03, vec3(.86, .93, 1.), smoothstep(.35, .75, s)); gloss = .5; refl = .1; wrapL = .4;
  }

  float sh = sunShade(vP, n); vec3 c = paint(alb, lightAt(vP, n, vC.a, sh, wrapL)) + emit;
  shine(n, V, sh, c); outCol = finish(c, vP, 1.);
}`;

const FACADE = HEAD + COMMON + /* glsl */`
/** A little box room behind the glass, traced from the pane. q: 0-1 across the bay, rd: view ray with the room scaled to 1 x 1 x 1. */
vec3 room(vec2 q, vec3 rd, vec4 h, float on, float shop) {
  vec2 t2 = (step(0., rd.xy) - q) / (rd.xy + sign(rd.xy) * 1e-4 + 1e-5); float tz = 1. / rd.z, t = min(min(t2.x, t2.y), tz); vec3 at = vec3(q, 0.) + rd * t;
  vec3 wall = mix(mix(vec3(.62, .5, .38), vec3(.42, .5, .52), h.x), vec3(.66, .4, .36), step(.72, h.y)), c = wall * (t < t2.x ? 1. : .72), lamp = mix(vec3(1., .6, .27), vec3(.6, .84, 1.), step(.8, h.z));
  if (t2.y <= t) c = rd.y > 0. ? wall * .8 + lamp * on * 1.6 * step(.35, fract(at.z * 2.)) * step(abs(at.x - .5), .3) : wall * .32;
  if (tz <= t) {                                            // back wall: shelves of stock, or cabinets and pictures
    vec2 g = at.xy * (shop > 0. ? h.y > .45 ? vec2(17., 6.) : vec2(3., 1.35) : vec2(5., 2.5)), id = floor(g), f = fract(g); float k = hash21(id + h.xy * 91.), full = step(f.y, .35 + .6 * k) * step(abs(f.x - .5), .42) * step(at.y, .82);
    c = mix(c, .16 + .6 * vec3(k, hash21(id + 5.), hash21(id + 11.)), full * (shop > 0. ? .85 : .45));
  }
  if (shop > 0.) { vec2 d = q + rd.xy * (.16 / rd.z); vec2 g = vec2(d.x * 7., 0.), id = floor(g); float k = hash21(id + h.zw * 57.), top = .16 + .3 * k * k; float s = step(d.y, top) * step(abs(fract(g.x) - .5), .2 + .24 * hash21(id + 3.)); if (s > 0. && d.x > .03 && d.x < .97) { c = mix(vec3(.85, .3, .25), vec3(.2, .6, .62), k) * (.45 + .8 * d.y); at.z = .1; } }   // window display
  float depth = 1. - at.z * .5; return c * (uAmbSky * .3 * depth * depth + uAmbSide * depth + lamp * (.16 * shop + on * (.55 + .5 * depth)));
}

void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); vec2 uv = vUv, fw = max(fwidth(uv), vec2(1e-4)); int m = vM.x; float seed = vSeed, w = max(fw.x, fw.y), grime = texture(uNoise, uv * vec2(.06, .021) + seed * .13).g;
  alb = vC.rgb; emit = vec3(0.); gloss = 0.; refl = 0.; wrapL = 0.; blurL = 0.; sheen = 0.;

  // Each kind of wall describes its bay (size s), the opening (centre wc, half size wh), its bars and its glass.
  vec2 s, wc, wh; float bars = 0., share = .4, shop = 0., f0 = .16, style = fract(seed * .381966); vec3 tintG = vec3(.42, .5, .52);
  if (m == 5) { s = vec2(4.5, 3.6); wc = vec2(2.25, 2.05); wh = vec2(2.25, 1.5); tintG = clamp(alb * 2.1 + .04, 0., 1.); f0 = .42; }
  else if (m == 6) { s = vec2(3., 3.6); wc = vec2(1.5, 1.95); wh = style < .4 ? vec2(.95, 1.1) : style < .75 ? vec2(1.28, .95) : vec2(.72, 1.3); share = .36; }
  else if (m == 7) { s = vec2(3., 3.6); wc = vec2(1.5, 1.9); wh = vec2(1.1, 1.2); share = .34; f0 = .12; }
  else if (m == 8) { s = vec2(4., 3.4); wc = vec2(2., 1.75); wh = vec2(1.15, .82); share = .46; }
  else { s = vec2(4., 3.2); wc = vec2(2., 1.36); wh = vec2(1.84, 1.06); shop = 1.; f0 = .1; share = .92; }
  vec2 cell = floor(uv / s), p = uv - cell * s; vec4 h = vec4(hash21(cell + seed), hash21(cell * 1.7 + seed + 9.1), hash21(cell * 2.3 + seed + 3.7), hash21(cell.yx + seed * 1.9 + 5.3));
  float far = smoothstep(.22, .75, max(fw.x / s.x, fw.y / s.y));      // bays smaller than a few pixels turn into their average

  if (m == 5) {                                             // curtain wall: slab band, mullions, fins on some towers
    float mull = max(lineAt(uv.x, 1.5, style > .6 ? .09 : .04, fw.x), lineAt(uv.y, 3.6, .06, fw.y)), band = box(p, vec2(2.25, .3), vec2(4., .3), fw); vec3 frame = alb * .5 + (style > .3 ? .06 : .16);
    alb = mix(alb * .35, frame, mull); bars = mull; gloss = .5; refl = .1; wh.y += .02; alb = mix(alb, vC.rgb * .3, band * (1. - mull)); if (band > 0.) { vec3 r = reflect(-V, n); emit += envCol(r, 1.) * tintG * .3 * band * (1. - mull); }
  } else if (m == 6) {                                      // masonry: piers, sills, a lintel shadow
    alb *= .82 + .34 * grime; float pier = 1. - box(p, vec2(1.5, 1.8), vec2(1.32, 1.8), fw), sill = box(p, vec2(1.5, wc.y - wh.y - .09), vec2(wh.x + .14, .08), fw), course = lineAt(uv.y, 3.6, .1, fw.y);
    alb *= 1. + .12 * pier; alb = mix(alb, alb * 1.25 + .02, max(sill, course * .6)); alb *= 1. - .22 * box(p, vec2(1.5, wc.y - wh.y - .3), vec2(wh.x, .16), fw) * (.4 + grime); alb *= 1. - .16 * lineAt(uv.y, .6, .01, fw.y) * (1. - far); bars = max(lineAt(p.x - 1.5, 9., .03, fw.x), box(p, vec2(1.5, wc.y + .25), vec2(2., .03), fw));
  } else if (m == 7) {                                      // brick loft with steel sash
    alb = brick(alb, uv, fw); float sill = box(p, vec2(1.5, .63), vec2(1.26, .08), fw), arch = box(p, vec2(1.5, 3.21), vec2(1.26, .13), fw); alb = mix(alb, vec3(.5, .45, .37), max(sill, arch) * .85); bars = max(lineAt(p.x - .4, .733, .024, fw.x), lineAt(p.y - .7, .6, .024, fw.y));
  } else if (m == 8) {                                      // deco stucco: speed lines, eyebrow, rounded corners
    alb *= .86 + .28 * grime; float lines = box(p, vec2(2., 2.96), vec2(3., .05), fw) + box(p, vec2(2., 3.12), vec2(3., .05), fw) + box(p, vec2(2., 3.28), vec2(3., .05), fw), brow = box(p, vec2(2., 2.66), vec2(1.42, .07), fw), under = box(p, vec2(2., 2.5), vec2(1.36, .09), fw);
    alb *= 1. - .22 * lines; alb = mix(alb, vec3(.86, .8, .7), max(brow, box(p, vec2(2., .86), vec2(1.3, .06), fw)) * .8); alb *= 1. - .45 * under * uSunDir.y; bars = max(lineAt(p.x - 2., 1.15, .022, fw.x), lineAt(p.y - 1.75, 9., .02, fw.y));
  } else {                                                  // shopfront: fascia, glazing, stall riser, a door in some bays
    float door = step(.66, h.w), panel = box(p, vec2(2., 2.86), vec2(1.9, .26), fw); alb *= .84 + .24 * grime; alb = mix(alb, mix(alb * .55, vec3(.8, .74, .64), step(.6, h.y)), panel * .7);
    if (door > 0.) { wc.y = 1.26; wh.y = 1.16; } bars = max(lineAt(p.x - 2. + (door > 0. ? .55 : 0.), door > 0. ? 1.1 : 1.84, .035, fw.x), box(p, vec2(2., 2.08), vec2(2., .03), fw)); alb *= 1. - .3 * box(p, vec2(2., .15), vec2(1.9, .12), fw) * (1. - door);
  }

  vec2 e = abs(p - wc); float hole = box(p, wc, wh, fw); if (m == 8) hole *= clamp((.3 - length(max(e - wh + .3, 0.))) / w + .5, 0., 1.);
  hole = mix(hole, 4. * wh.x * wh.y / (s.x * s.y), far); float glass = hole * (1. - clamp(bars, 0., 1.));
  if (hole > .003) {
    float ndv = max(dot(V, n), .06), reveal = 1. - .55 * (1. - smoothstep(0., .22, wc.y + wh.y - p.y)) * step(e.x, wh.x) * (1. - far), lit = mix(step(1. - share * uNight, h.x), share * uNight, far), on = lit * uNight;
    // interior: blinds or curtains, then the room; far away just its average
    vec3 lamp = mix(mix(vec3(1., .5, .17), vec3(1., .68, .34), h.y), vec3(.55, .78, 1.), step(.8, h.z)), inside = tintG * (.06 + .16 * h.y) * (uAmbSky + uAmbSide) * 1.4 + lamp * on * (.3 + .7 * h.w);
    float near = 1. - smoothstep(.02, .07, w), drop = m == 5 || shop > 0. ? step(.6, h.z) * h.w * .7 * (1. - shop) : h.z * h.z * .85, y = (p.y - wc.y + wh.y) / (2. * wh.y); vec3 cloth = mix(vec3(.72, .66, .55), vec3(.5, .42, .4), step(.7, h.y));
    if (near > 0.) { vec3 T = vec3(n.z, 0., -n.x), rd = vec3(dot(-V, T) / s.x, -V.y / s.y, ndv / (shop > 0. ? 4.5 : 3.8)); inside = mix(inside, room(p / s, rd, h, on, shop) * (shop > 0. ? 1.25 : 1.), near); }
    float blind = clamp((y - 1. + drop) / max(fw.y / (2. * wh.y), 1e-3) + .5, 0., 1.) * step(.001, drop); if (m == 8) blind = max(blind, step(.55, h.y) * smoothstep(.62, .66, e.x / wh.x)); blind *= 1. - far * .6;
    vec3 slat = cloth * (.86 + .14 * (m == 8 ? sin(p.x * 60.) : sin(p.y * 80.)) * near) * (uAmbSky * .42 + uAmbSide * .5 + lamp * on * .85 + uSunCol * .12 * max(dot(n, uSunDir), 0.)); inside = mix(inside, slat, blind);
    // reflection: every pane sits a touch crooked and bulges a little, so the sunset breaks up across a wall
    vec3 r = reflect(-V, normalize(n + ((h.zwx - .5) * .02 + vec3(p.x - wc.x, p.y - wc.y, wc.x - p.x) * .008) * (1. - far))); float f = f0 + (1. - f0) * pow(1. - ndv, 4.); f *= 1. - .45 * on;
    vec3 back = envCol(r, .2 + far) * mix(vec3(1.), tintG, m == 5 ? .72 : .25); emit = mix(emit, (inside * (1. - f) + back * f) * reveal, glass); alb = mix(alb, m == 5 ? alb : vec3(.045, .045, .05), hole); alb *= 1. - glass; gloss = max(gloss, .95 * step(.5, glass)); refl = mix(refl, .3, glass);
    if (shop > 0. && h.x > .45) { vec2 q = abs(p - vec2(2., 2.2)) - vec2(1.7, .0); float tube = 1. - smoothstep(.02, .035 + w, abs(q.y) + max(q.x, 0.)); emit += mix(vec3(1., .16, .42), vec3(.1, .85, .8), step(.72, h.x)) * tube * (.25 + 2.6 * uNight) * (1. - far); }   // a neon strip over some windows
  }

  float sh = sunShade(vP, n); vec3 c = paint(alb, lightAt(vP, n, vC.a, sh, 0.)) + emit;
  if (gloss > 0.) { vec3 hv = normalize(V + uSunDir); c += uSunCol * pow(max(dot(n, hv), 0.), 200.) * sh * refl * 5.; }
  outCol = finish(c, vP, 1.);
}`;

const VEIL = HEAD + COMMON + /* glsl */`
void main() {
  float k = float(vM.y) / 255., w = max(fwidth(vUv.x), fwidth(vUv.y)); vec3 c = vC.rgb; float a;
  if (k > .9) {                                             // chain-link: two sets of wires, a soft grey sheet from afar
    float u = vUv.x + vUv.y, v = vUv.x - vUv.y, g = .1, h = .0065; vec2 d = abs(fract(vec2(u, v) / g) - .5) * g; a = max(clamp((h - d.x) / w + .5, 0., 1.), clamp((h - d.y) / w + .5, 0., 1.)); a = mix(a, .2, smoothstep(.02, .07, w)) * .9;
    c *= uAmbSky + uSunCol * .35 + lamps(vP, vec3(0., 1., 0.));
  } else { a = (1. - k) * .5 * max(0., 1. - vUv.y / 2.7) * (.75 + .25 * sin(vUv.y * 9. - uTime * 3.)); c *= mix(1.6, 2.6, uNight); }   // light beam fading upwards
  outCol = finish(c, vP, a);
}`;

const make = (name, fragmentShader, o) => new ShaderMaterial({ name, glslVersion: GLSL3, vertexShader: VERT, fragmentShader, uniforms: G, ...o });
/** Which of the three materials draws a MAT id. GLOW with aux 40 is a light beam, 240 and up chain-link; anything between is just a dimmer lamp. */
export const layerOf = (mat, aux) => (mat >= 5 && mat <= 8 || mat === 22 ? 1 : mat === 14 && (aux === 40 || aux >= 240) ? 2 : 0);
/** [ground, facade, veil] */
export const worldMaterials = () => [make('ground', GROUND), make('facade', FACADE), make('veil', VEIL, { transparent: true, depthWrite: false })];
