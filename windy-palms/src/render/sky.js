// Sky dome, the baked reflection map, lake and river water, and lamp halos.
import { Mesh, Scene, Camera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, ShaderMaterial, GLSL3, BackSide, AdditiveBlending, SphereGeometry, WebGLCubeRenderTarget, LinearMipmapLinearFilter, NoColorSpace, Vector3 } from '../../vendor/three.min.js';
import { G } from './globals.js';
import { HEAD, CLOUDS } from './glsl.js';

export function makeSky() {
  const m = new ShaderMaterial({ name: 'sky', glslVersion: GLSL3, uniforms: G, side: BackSide, depthWrite: false, depthTest: true,
    vertexShader: `precision highp float; uniform vec3 uEye; out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 100. + uEye, 1.); gl_Position = p.xyww; }`,
    fragmentShader: HEAD + CLOUDS + /* glsl */`
in vec3 vD; out vec4 outCol;
void main() {
  vec3 d = normalize(vD); float s = dot(d, uSunDir), o = max(1. - s, 0.); vec3 c = cloudy(d, skyCol(d));
  if (uNight > .3 && d.y > 0.) {
    vec2 g = d.xz / (1. + d.y) * 80., id = floor(g), q = fract(g) - .5 - (vec2(hash21(id + 3.), hash21(id + 9.)) - .5) * .7; float h = hash21(id);
    c += mix(vec3(.7, .8, 1.), vec3(1., .85, .7), hash21(id + 17.)) * step(.9, h) * (1. - smoothstep(0., .05 + .07 * hash21(id + 5.), length(q))) * (uNight - .3) * 1.7 * smoothstep(.02, .35, d.y) * (.75 + .25 * sin(uTime * 2. + h * 90.));
    vec3 a = normalize(cross(uSunDir, vec3(0., 1., 0.))), b = cross(a, uSunDir); vec2 k = vec2(dot(d, a), dot(d, b)) / .032; float r = length(k);   // the moon, with a few seas
    if (uNight > .9 && s > 0.) c = mix(c, vec3(1.25, 1.28, 1.4) * (.72 + .28 * smoothstep(.35, .6, texture(uNoise, k * .13 + .3).g)) * (.8 + .2 * sqrt(max(1. - r * r, 0.))), 1. - smoothstep(.96, 1.03, r));
  }
  float day = 1. - step(.9, uNight); c += uSunCol * day * ((1. - smoothstep(.00036, .00052, o)) * 3.2 + .5 * exp(-o * 420.) + .1 * exp(-o * 42.));   // disc, corona, wide bloom
  // far ridges on the horizon to the south and east; the west is open lake
  if (d.y < .07) { float az = atan(d.x, d.z), side = smoothstep(-.75, .15, az) * (1. - smoothstep(2.4, 3.3, az)), r1 = (.014 + .05 * texture(uNoise, vec2(az * .35, .11)).g) * side, r2 = (.005 + .034 * texture(uNoise, vec2(az * .8, .61)).g) * side, r3 = .03 * texture(uNoise, vec2(az * 1.3, .27)).g * side - .003; vec3 hz = horizon(s), sh = uAmbSky * .5; side = smoothstep(0., .3, side) * smoothstep(-.02, .004, d.y);
  c = mix(c, mix(hz, sh, .3) * .86, (1. - smoothstep(-.0015, .0025, d.y - r1)) * side); c = mix(c, mix(hz, sh, .5) * .74, (1. - smoothstep(-.001, .002, d.y - r2)) * side); c = mix(c, mix(hz, sh, .6) * .7, (1. - smoothstep(-.001, .0015, d.y - r3)) * side); }
  outCol = vec4(tone(c) + (hash21(gl_FragCoord.xy) - .5) / 200., 1.);   // the grain hides banding in the gradients
}` });
  const mesh = new Mesh(new SphereGeometry(1, 24, 16), m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.matrixAutoUpdate = false; return mesh;
}

/** Cube map of the surroundings for every reflection in the game: sky, clouds, a made-up skyline (none towards the lake) and warm ground. Redrawn only when the light changes. */
export class Env {
  constructor(size = 128) {
    this.rt = new WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, colorSpace: NoColorSpace, depthBuffer: false }); G.uEnv.value = this.rt.texture;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.X = new Vector3(); this.Y = new Vector3(); this.Z = new Vector3(); const { uEnv, ...rest } = G; void uEnv;
    this.mat = new ShaderMaterial({ name: 'env', glslVersion: GLSL3, uniforms: { ...rest, uEnv: { value: null }, uX: { value: this.X }, uY: { value: this.Y }, uZ: { value: this.Z } }, depthTest: false, depthWrite: false,
      vertexShader: 'uniform vec3 uX, uY, uZ; out vec3 vD; void main() { vD = uZ + uX * position.x + uY * position.y; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: HEAD + CLOUDS + /* glsl */`
in vec3 vD; out vec4 outCol;
void main() {
  vec3 d = normalize(vD), c = min(cloudy(d, skyCol(d)), vec3(5.)); float s = dot(d, uSunDir), day = 1. - step(.9, uNight); c += uSunCol * day * (smoothstep(.9965, .9985, s) * .25 + .3 * exp((s - 1.) * 40.));      // hardly any disc: floors would show it as a white coin. Metal adds its own glint
  float az = atan(d.x, d.z) / 6.2832 + .5, west = smoothstep(.35, .95, -d.x), e = d.y / max(length(d.xz), 1e-3);
  for (int i = 0; i < 2; i++) {                             // two rows of towers
    float n = i == 0 ? 23. : 41., x = az * n, id = floor(x), h = hash21(vec2(id, float(i) * 7. + 2.)), top = (i == 0 ? .16 + .5 * h * h : .07 + .2 * h) * (1. - .93 * west), edge = smoothstep(0., .04, fract(x)) * (1. - smoothstep(.86, .9, fract(x)));
    vec3 face = mix(vec3(.55, .42, .36), vec3(.34, .42, .48), step(.5, hash21(vec2(id, 4.)))) * (uAmbSky * .8 + uAmbSide * .8 + uSunCol * .3 * step(.45, h)); vec2 q = vec2(fract(x) * 7., e * 34.), k = floor(q); float win = step(.3, fract(q.x)) * step(.4, fract(q.y));
    face = mix(face, face * .55 + vec3(1., .68, .36) * uNight * 1.5 * step(.6, hash21(k + id)), win); c = mix(c, mix(face, horizon(s), i == 0 ? .22 : .06), edge * (1. - smoothstep(top - .01, top, e)));
  }
  vec3 gnd = (uAmbSky * .5 + uSunCol * uSunDir.y * .55) * vec3(.56, .47, .4) + uNight * vec3(.1, .055, .03); gnd *= mix(.95, .3, smoothstep(-.75, -.12, d.y)); gnd = mix(gnd, horizon(s) * .55, .5 * smoothstep(-.12, -.02, d.y)); c = mix(c, gnd, 1. - smoothstep(-.03, .0, d.y));
  c = sqrt(clamp(c / 6., 0., 1.)); outCol = vec4(c + (hash21(gl_FragCoord.xy + d.xy * 99.) - .5) / 255., 1.);
}` });
    this.scene = new Scene(); const mesh = new Mesh(g, this.mat); mesh.frustumCulled = false; this.scene.add(mesh); this.cam = new Camera();
  }
  bake(gl) {
    const was = gl.getRenderTarget(), F = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];   // face axes as the hardware expects them
    F.forEach((f, i) => { this.X.set(f[0], f[1], f[2]); this.Y.set(f[3], f[4], f[5]); this.Z.set(f[6], f[7], f[8]); this.rt.texture.generateMipmaps = i === 5; gl.setRenderTarget(this.rt, i); gl.render(this.scene, this.cam); }); gl.setRenderTarget(was);
  }
}

/** Flat water sheets. list: [{x0, x1, z0, z1, y}]; the first also reaches out to the horizon in the west and south. */
/** The rest of the basin, seen from the roofs: flat blocks and streets out to the haze, with no detail and nothing to stand on. */
export function makeSprawl(list) {
  const pos = []; for (const w of list) pos.push(w.x0, w.y, w.z0, w.x0, w.y, w.z1, w.x1, w.y, w.z1, w.x0, w.y, w.z0, w.x1, w.y, w.z1, w.x1, w.y, w.z0);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const m = new ShaderMaterial({ name: 'sprawl', glslVersion: GLSL3, uniforms: G,
    vertexShader: `precision highp float; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: HEAD + /* glsl */`
in vec3 vP; out vec4 outCol;
float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 V = uEye - vP; float l = length(V); V /= l; float near = 1. / (1. + l * .0012);
  vec2 q = vP.xz / 44., cell = floor(q), f = fract(q), sub = floor(f * 3.); float h = dice(cell), h2 = dice(cell * 7.31 + sub);
  vec3 roof = h < .16 ? vec3(.07, .11, .035) : h2 < .3 ? vec3(.3, .11, .07) : h2 < .65 ? vec3(.3, .25, .17) : vec3(.16, .15, .16);
  float street = 1. - step(.11, f.x) * step(.11, f.y); vec3 base = mix(vec3(.19, .15, .1), mix(roof, vec3(.055, .05, .06), street), near);
  vec3 c = base * (uSunCol * max(uSunDir.y, .12) * .9 + uAmbSky * .85);
  c += vec3(1.6, .8, .3) * uNight * near * street * step(.86, fract((f.x + f.y) * 5.));
  float s = -dot(V, uSunDir); c = mix(c, horizon(s) + sunBloom(s) * .8, smoothstep(1100., 2900., l));
  outCol = finish(c, vP, 1.);
}` });
  const mesh = new Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}
export function makeWater(list) {
  const pos = [], quad = (x0, z0, x1, z1, y) => pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  for (const w of list) quad(w.x0, w.z0, w.x1, w.z1, w.y);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const m = new ShaderMaterial({ name: 'water', glslVersion: GLSL3, uniforms: G,
    vertexShader: `precision highp float; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: HEAD + /* glsl */`
in vec3 vP; out vec4 outCol;
void main() {
  vec3 V = uEye - vP; float l = length(V); V /= l; float t = uTime * .035, k = 1. / (1. + l * .009), lake = step(vP.x, -340.);
  vec4 a = texture(uNoise, vP.xz * vec2(.05, .034) + vec2(t, t * .4)), b = texture(uNoise, vP.xz * vec2(.13, .09) - vec2(t * 1.3, -t)), c0 = texture(uNoise, vP.xz * .009 + vec2(t * .15, 0.));
  vec2 slope = vec2(a.g + b.r - 1., a.r + b.g - 1.); vec3 n = normalize(vec3(slope.x * .36 * k + (c0.g - .5) * .06, 1., slope.y * .36 * k + (c0.r - .5) * .06));
  float ndv = max(dot(V, n), 0.), f = .025 + .975 * pow(1. - ndv, 5.); vec3 r = reflect(-V, n); r.y = abs(r.y) + .07 + .45 * smoothstep(100., 900., l); float sh = sunShade(vP, vec3(0., 1., 0.));
  vec3 deep = uWater * (.7 + .7 * c0.g) + vec3(.2, .55, .5) * (uSunCol * .012 + uAmbSky * .05) * smoothstep(.5, .8, a.g + slope.x * .3); vec3 c = mix(deep, envCol(r, 2.6) * .95, f * .94);
  // glitter: a broad glow along the sun's path plus sparks that wink on and off
  vec3 H = normalize(V + uSunDir); float g = max(dot(n, H), 0.), spark = texture(uNoise, vP.xz * .31 + vec2(t * 3., -t * 2.)).a * texture(uNoise, vP.xz * .17 - vec2(t * 2.4, t)).a; c += uSunCol * sh * (pow(g, 160.) * .45 + pow(g, 30.) * 7. * smoothstep(.5, .72, spark) * (1. - smoothstep(60., 400., l) * .8));
  c += lamps(vP + vec3(slope.x, 0., slope.y) * 6., vec3(0., 1., 0.)) * .3 * (.4 + a.g);
  float d = vP.x + 374. + sin(vP.z * .13 + uTime * .4) * 1.1 + a.g * 3., in_ = smoothstep(-222., -205., vP.z) * (1. - smoothstep(280., 296., vP.z)) * smoothstep(36., 58., abs(vP.z)) * lake, wash = smoothstep(-4., 0., d) * (1. - smoothstep(5., 9., d)) + .8 * smoothstep(.55, 1., sin(d * .55 - uTime * .7 + c0.g * 5.)) * smoothstep(-20., -5., d);   // foam lines rolling up the beach
  if (in_ > 0.) c = mix(c, (uSunCol * .3 * sh + uAmbSky) * .85, in_ * clamp(wash, 0., 1.) * smoothstep(.4, .62, b.r * .7 + a.r * .3) * .85);
  float s = -dot(V, uSunDir); c = mix(c, horizon(s) + sunBloom(s) * .8, smoothstep(1100., 2900., l));   // melts into the sky before the far plane cuts it off
  outCol = finish(c, vP, 1.);
}` });
  const mesh = new Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}

/** Halos for lights that move (headlights, train windows): fixed size, one draw call. Add .mesh to renderer.scene. */
export class GlowSet {
  constructor(max) { this.mesh = makeGlows(Array.from({ length: max }, () => ({ p: [0, -99, 0], c: 0, r: 0.01 }))); this.a = this.mesh.geometry.getAttribute('spot'); this.c = this.mesh.geometry.getAttribute('hue'); }
  /** p: [x,y,z], c: hex, r: metres, day: also visible by day. Call flush() once after a batch of changes. */
  set(i, p, c, r, day = false) { this.a.array.set([p[0], p[1], p[2], r], i * 4); this.c.array.set([c >> 16 & 255, c >> 8 & 255, c & 255, day ? 255 : 0], i * 4); }
  flush() { this.a.needsUpdate = true; this.c.needsUpdate = true; }
}
/** One draw call for every lamp and neon halo. */
export function makeGlows(glows) {
  const n = glows.length, g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  const a = new Float32Array(n * 4), c = new Uint8Array(n * 4); glows.forEach((q, i) => { a.set([q.p[0], q.p[1], q.p[2], q.r], i * 4); c.set([q.c >> 16 & 255, q.c >> 8 & 255, q.c & 255, q.day ? 255 : 0], i * 4); });
  g.setAttribute('spot', new InstancedBufferAttribute(a, 4)); g.setAttribute('hue', new InstancedBufferAttribute(c, 4, true)); g.instanceCount = n;
  const m = new ShaderMaterial({ name: 'glow', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false, blending: AdditiveBlending,
    // pulled towards the camera so the lamp housing does not cut the halo; squeezed to nothing where it would not show, which saves fill
    vertexShader: /* glsl */`precision highp float; uniform float uNight, uFogD; in vec4 spot, hue; out vec2 vQ; out vec3 vC;
void main() { vec4 c = viewMatrix * vec4(spot.xyz, 1.); float l = -c.z, k = max(uNight, hue.a * .3) * (1. - smoothstep(260., 460., l)) * smoothstep(.6, 2.5, l); c.xyz *= 1. - min(.9, spot.w * .5) / max(l, 1.); c.xy += position.xy * spot.w * (1. + l * .005); vQ = position.xy; vC = pow(hue.rgb, vec3(2.2)) * k * exp(-l * uFogD); gl_Position = k > .001 ? projectionMatrix * c : vec4(0., 0., -9., 1.); }`,
    fragmentShader: `precision highp float; in vec2 vQ; in vec3 vC; out vec4 outCol; void main() { float r = length(vQ), d = max(1. - r, 0.), star = exp(-abs(vQ.y) * 26.) * d * d * .3; float core = pow(d, 16.); outCol = vec4(vC * (d * d * d * .55 + star + core) + vec3(.8, .75, .7) * dot(vC, vec3(.4)) * core, 1.); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 8; return mesh;
}
