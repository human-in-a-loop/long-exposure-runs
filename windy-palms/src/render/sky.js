// Sky dome, lake and river water, and lamp halos.
import { Mesh, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, ShaderMaterial, GLSL3, BackSide, AdditiveBlending, SphereGeometry } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD } from './glsl.js';

export function makeSky() {
  const m = new ShaderMaterial({ name: 'sky', glslVersion: GLSL3, uniforms: G, side: BackSide, depthWrite: false, depthTest: true,
    vertexShader: `precision highp float; uniform vec3 uEye; out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 100. + uEye, 1.); gl_Position = p.xyww; }`,
    fragmentShader: HEAD + /* glsl */`
in vec3 vD; out vec4 outCol;
void main() {
  vec3 d = normalize(vD); vec3 c = skyCol(d); float s = dot(d, uSunDir);
  // two layers of flat cloud, lit from the sun side
  if (d.y > .015) { vec2 q = d.xz / (d.y + .13); float t = uTime * .0025; vec4 a = texture(uNoise, q * .085 + vec2(t, 0.)), b = texture(uNoise, q * .23 + vec2(t * 1.7, .3)); float k = a.g * .72 + b.g * .28; float cov = smoothstep(.5, .74, k) * smoothstep(.015, .16, d.y) * .8; float lit = clamp(.5 + (k - texture(uNoise, (q + uSunDir.xz * .16) * .085 + vec2(t, 0.)).g) * 3.2, 0., 1.);
    vec3 cl = mix(mix(uSkyMid, uAmbSky, .5) * .8, uSkyLow * .85 + uSunCol * .17 + uSunGlow * .25 * pow(max(s, 0.), 4.), lit); c = mix(c, cl, cov * .82); }
  c += uSunCol * smoothstep(.9994, .99965, s) * 3. * (1. - uNight * .4);
  if (uNight > .3 && d.y > 0.) { vec2 g = d.xz / (1. + d.y) * 90., id = floor(g); float h = hash21(id); vec2 o = fract(g) - .5 - (vec2(hash21(id + 3.), hash21(id + 9.)) - .5) * .7; c += vec3(.8, .85, 1.) * step(.93, h) * smoothstep(.09, .0, length(o)) * (uNight - .3) * smoothstep(.02, .3, d.y) * (.7 + .3 * sin(uTime * 2. + h * 90.)); }
  // far ridges on the horizon to the south and east
  float az = atan(d.x, d.z), r1 = .018 + .05 * texture(uNoise, vec2(az * .35, .11)).g * smoothstep(-.75, .15, az) * smoothstep(3.3, 2.4, az), r2 = .008 + .03 * texture(uNoise, vec2(az * .8, .61)).g * smoothstep(-.6, .3, az) * smoothstep(3.3, 2.4, az);
  c = mix(c, mix(uSkyLow, uAmbSky * .6, .45) * .82, smoothstep(.0025, -.0015, d.y - r1)); c = mix(c, mix(uSkyLow, uAmbSky * .5, .62) * .68, smoothstep(.002, -.001, d.y - r2));
  outCol = vec4(tone(c), 1.);
}` });
  const mesh = new Mesh(new SphereGeometry(1, 24, 16), m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.matrixAutoUpdate = false; return mesh;
}

/** Flat water sheets. list: [{x0, x1, z0, z1, y}]; the first also reaches out to the horizon in the west and south. */
export function makeWater(list) {
  const pos = [], quad = (x0, z0, x1, z1, y) => pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  for (const w of list) quad(w.x0, w.z0, w.x1, w.z1, w.y);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const m = new ShaderMaterial({ name: 'water', glslVersion: GLSL3, uniforms: G,
    vertexShader: `precision highp float; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: HEAD + /* glsl */`
in vec3 vP; out vec4 outCol;
void main() {
  vec3 V = uEye - vP; float l = length(V); V /= l; float t = uTime * .035, k = 1. / (1. + l * .012);
  vec4 a = texture(uNoise, vP.xz * .045 + vec2(t, t * .6)), b = texture(uNoise, vP.xz * .11 - vec2(t * 1.3, -t)), c0 = texture(uNoise, vP.xz * .009 + vec2(t * .15, 0.));
  vec3 n = normalize(vec3((a.g + b.r - 1.) * .34 * k + (c0.g - .5) * .05, 1., (a.r + b.g - 1.) * .34 * k + (c0.r - .5) * .05));
  float f = .03 + .97 * pow(1. - max(dot(V, n), 0.), 5.); vec3 r = reflect(-V, n); r.y = abs(r.y); vec3 c = mix(uWater * (.8 + .5 * c0.g), skyCol(normalize(r)), f * .92);
  float sh = sunShade(vP, vec3(0., 1., 0.)); c += uSunCol * pow(max(dot(r, uSunDir), 0.), 180.) * 2.2 * sh; c += lamps(vP + vec3(n.x, 0., n.z) * 5., n) * .22;
  float shore = smoothstep(-377., -371.5, vP.x + sin(vP.z * .13 + uTime * .4) * 1.2 + a.g * 3.) * step(vP.x, -340.) * step(-207., vP.z) * step(vP.z, 287.) * (1. - step(-33., vP.z) * step(vP.z, 33.)); float foam = shore * smoothstep(.35, .7, b.r + .2 * sin(uTime * .8 - vP.x * .5)); c = mix(c, (uSunCol * .25 * sh + uAmbSky) * .9, foam * .85);
  outCol = finish(c, vP, 1.);
}` });
  const mesh = new Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}

/** One draw call for every lamp and neon halo. */
export function makeGlows(glows) {
  const n = glows.length, g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  const a = new Float32Array(n * 4), c = new Uint8Array(n * 4); glows.forEach((q, i) => { a.set([q.p[0], q.p[1], q.p[2], q.r], i * 4); c.set([q.c >> 16 & 255, q.c >> 8 & 255, q.c & 255, q.day ? 255 : 0], i * 4); });
  g.setAttribute('spot', new InstancedBufferAttribute(a, 4)); g.setAttribute('hue', new InstancedBufferAttribute(c, 4, true)); g.instanceCount = n;
  const m = new ShaderMaterial({ name: 'glow', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */`precision highp float; uniform float uNight, uFogD; uniform vec3 uEye; in vec4 spot, hue; out vec2 vQ; out vec3 vC;
void main() { vec4 c = viewMatrix * vec4(spot.xyz, 1.); float l = -c.z, k = max(uNight, hue.a * .3) * smoothstep(420., 220., l) * smoothstep(.6, 2.5, l); c.xyz *= 1. - min(.9, spot.w * .5) / max(l, 1.); c.xy += position.xy * spot.w * (1. + l * .004); vQ = position.xy; vC = pow(hue.rgb, vec3(2.2)) * k * exp(-l * uFogD); gl_Position = k > .001 ? projectionMatrix * c : vec4(0., 0., -9., 1.); }`,
    fragmentShader: `precision highp float; in vec2 vQ; in vec3 vC; out vec4 outCol; void main() { float d = 1. - min(length(vQ), 1.); outCol = vec4(vC * (d * d * d * .75 + pow(d, 14.) * 1.5), 1.); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 8; return mesh;
}
