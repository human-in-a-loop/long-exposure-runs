// Every so often the sea gets up and walks across the island. Get high, or go with it.
//
// One long straight wave from a random quarter. On land it sweeps you off your feet; out on the water you go up and
// over it (world.surge lifts the sea under boats and swimmers); from a rooftop or a helicopter you just watch.
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, DoubleSide, Vector4, Vector2 } from '../vendor/three.min.js';
import { G } from './render/globals.js';
import { HEAD } from './render/glsl.js';
import { ISLE, ISLES, offshore } from './world/isle.js';
import { WATER_Y } from './world/layout.js';
import { smoothstep, damp, TAU } from './core/math.js';

export const TALL = 25, SPEED = 34;                                  // metres above the sea at the crest; metres a second
const START = -1200, END = 1150, FRONT = -16, BACK = 150, HALF = 1500;
const SET = { start: -330, ramp: 160, end: 950 };               // a wave sent for whoever is out on a surfboard
const FIRST = 100, AGAIN = 160, SPREAD = 90;                          // seconds of play before the first one, and between the rest
const NAMES = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
/** The shape of it, front to back: a steep face, then a long slope. s: metres behind the leading edge. */
export const profile = (s) => (s < FRONT || s > BACK ? 0 : s < 6 ? smoothstep(FRONT, 6, s) : 1 - smoothstep(6, BACK, s));

export class Tsunami {
  /** scene may be null (tests). rand: 0..1. */
  constructor(world, scene, rand = Math.random) {
    this.w = world; this.rand = rand; this.on = true; this.active = false; this.wait = FIRST; this.front = START; this.ux = 1; this.uz = 0; this.events = []; this.washed = false; this.told = false; this.again = 0; this.spray = 0; this.drenched = false;
    this.size = 1; this.cx = ISLE.x; this.cz = ISLE.z; this.start = START; this.ramp = 320; this.end = END; this.waiting = 0; this.speed = SPEED; this.uC = { value: new Vector2(ISLE.x, ISLE.z) }; this.uWave = { value: new Vector4(START, 1, 0, 0) }; this.mesh = scene ? this._mesh() : null; if (this.mesh) scene.add(this.mesh);
  }
  _mesh() {
    const NL = 150, rows = [-16, -13, -10, -7, -4, -1, 2, 4, 6, 9, 13, 18, 25, 34, 45, 58, 73, 90, 108, 128, 150], pos = [];
    const at = (i, k) => [(i / NL * 2 - 1) * HALF, 0, rows[k]];
    for (let i = 0; i < NL; i++) for (let k = 0; k + 1 < rows.length; k++) pos.push(...at(i, k), ...at(i + 1, k), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i, k + 1));
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    const f = (v) => v.toFixed(2), m = new ShaderMaterial({ name: 'tsunami', glslVersion: GLSL3, transparent: true, side: DoubleSide, uniforms: { ...G, uWave: this.uWave, uC: this.uC },
      vertexShader: `precision highp float; uniform vec4 uWave; uniform vec2 uC; uniform float uTime; out vec3 vP; out vec3 vN; out float vS; out float vL;
float prof(float s) { return s < 6. ? smoothstep(${f(FRONT)}, 6., s) : 1. - smoothstep(6., ${f(BACK)}, s); }
float high(float l, float s) { float roll = 1. + .09 * sin(l * .031 + uTime * 1.3) + .06 * sin(l * .083 - uTime * 2.1); return ${f(TALL)} * uWave.w * prof(s) * roll * (1. - smoothstep(${f(HALF - 350)}, ${f(HALF)}, abs(l))); }
void main() {
  float l = position.x, s = position.z; vec2 u = uWave.yz, side = vec2(-u.y, u.x); vec2 xz = uC + u * (uWave.x - s) + side * l; float y = high(l, s);
  float ds = (high(l, s + 1.) - y), dl = (high(l + 4., s) - y) / 4.; vN = normalize(vec3(u.x * ds - side.x * dl, 1., u.y * ds - side.y * dl)); vS = s; vL = l;
  vP = vec3(xz.x, ${f(WATER_Y - 0.3)} + y, xz.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      fragmentShader: HEAD + `in vec3 vP; in vec3 vN; in float vS; in float vL; out vec4 outCol;
void main() {
  vec3 V = normalize(uEye - vP), n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec4 a = texture(uNoise, vP.xz * .037 + vec2(uTime * .09, 0.)), b = texture(uNoise, vP.xz * .11 - vec2(0., uTime * .17));
  n = normalize(n + vec3(a.g - .5, 0., b.r - .5) * .5);
  float ndv = abs(dot(V, n)), fres = .03 + .97 * pow(1. - ndv, 5.), up = clamp((vP.y - ${f(WATER_Y)}) / ${f(TALL)}, 0., 1.);
  // green glass: dark at the foot, the light coming through near the lip, and ribs of water running up the face
  float ribs = texture(uNoise, vec2(vL * .031, vS * .012 - uTime * .12)).r;
  vec3 c = mix(uWater * .42, vec3(.02, .36, .31) * (uSunCol * .1 + uAmbSky * .55), smoothstep(.2, .95, up)) * (.72 + .6 * ribs);
  c = mix(c, envCol(reflect(-V, n), 2.6) * .8, fres * .45);
  float lip = smoothstep(.76, .93, up + (b.r - .5) * .22) * (1. - smoothstep(14., 40., vS)), toe = (1. - smoothstep(-12., -5., vS)) * smoothstep(.42, .7, a.a * .5 + b.g * .5);
  float streak = smoothstep(.6, .84, a.r * .6 + b.g * .5) * smoothstep(8., 22., vS) * (1. - smoothstep(30., 130., vS));
  float foam = clamp(lip * smoothstep(.2, .55, a.a * .4 + b.r * .7) + toe * .8 + streak * .8, 0., 1.);
  c = mix(c, (uSunCol * .24 + uAmbSky * .8) * .9, foam); float edge = smoothstep(.0, 1.6, vP.y - ${f(WATER_Y)});
  outCol = finish(c, vP, mix(.86, 1., max(foam, fres)) * edge);
}` });
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 4; mesh.visible = false; return mesh;
  }
  /** How far the wave stands above the sea here, over land or water alike. */
  height(x, z) {
    if (!this.active) return 0; const dx = x - this.cx, dz = z - this.cz, s = this.front - (dx * this.ux + dz * this.uz), k = profile(s); if (!k) return 0;
    const l = -dx * this.uz + dz * this.ux, roll = 1 + 0.09 * Math.sin(l * 0.031 + G.uTime.value * 1.3) + 0.06 * Math.sin(l * 0.083 - G.uTime.value * 2.1);
    return TALL * this.amp * k * roll * (1 - smoothstep(HALF - 350, HALF, Math.abs(l)));
  }
  get amp() { return this.size * smoothstep(this.start, this.start + this.ramp, this.front) * (1 - smoothstep(this.end - 260, this.end, this.front)); }
  /** Metres behind the leading edge at this spot: negative if it has not got here. */
  behind(x, z) { return this.front - ((x - this.cx) * this.ux + (z - this.cz) * this.uz); }
  shoreward(x, z) { return offshore(x, z); }
  /** Seconds until the leading edge gets here; negative once it has passed. */
  eta(x, z) { return -this.behind(x, z) / SPEED; }
  /** Start one now. `from`: the compass angle it comes from, radians, 0 east and turning south; random if not given. */
  summon(from = this.rand() * TAU, at = null, tall = TALL) {
    if (this.active) return false; this.active = true; this.size = tall / TALL;
    this.cx = at ? at[0] : ISLE.x; this.cz = at ? at[1] : ISLE.z; this.start = at ? SET.start : START; this.ramp = at ? SET.ramp : 320; this.end = at ? SET.end : END; this.uC.value.set(this.cx, this.cz); this.front = this.start; this.w.wave = this; this.ux = -Math.cos(from); this.uz = -Math.sin(from); this.washed = false; this.told = false; this.again = 0;
    // boats and swimmers go up and over; near the beach it runs out, and on land it is the wave that does the work
    this.w.surge = (x, z) => this.height(x, z) * smoothstep(4, 26, offshore(x, z));
    this.events.push({ type: 'tsunami', from: NAMES[((Math.round(from / TAU * 8) % 8) + 8) % 8] }); return true;
  }
  /** Somebody is sitting out there on a board: send one in, from the sea side of whatever land is nearest. */
  _set(p) {
    let at = ISLE, best = Math.hypot(p[0] - ISLE.x, p[2] - ISLE.z) - 560;
    for (const I of ISLES) { const d = Math.hypot(p[0] - I.x, p[2] - I.z) - I.r; if (d < best) { best = d; at = I; } }
    if (this.summon(Math.atan2(p[2] - at.z, p[0] - at.x) + 1.22, [p[0], p[2]], 14)) this.events[this.events.length - 1].surf = true;
  }
  /** The Drake Passage keeps one for itself: not so tall, out of nowhere, running with the rest of the sea. */
  rogue(p, yaw) { if (!this.summon(Math.atan2(-Math.cos(yaw), -Math.sin(yaw)), [p[0], p[2]], 20)) return false; this.events[this.events.length - 1] = { type: 'rogue' }; return true; }
  _done() { this.active = false; this.w.surge = null; this.w.wave = null; this.drenched = false; if (this.mesh) this.mesh.visible = false; this.wait = AGAIN + this.rand() * SPREAD; this.events.push({ type: 'tsunamiGone' }); }
  /** Let any wave die away: somebody has got to where the peace is. */
  calm() { this.waiting = 0; if (this.active) this._done(); }
  /** sk: the Skater. eye: the camera, optional. fx: particles, optional. traffic: optional. */
  update(dt, sk, eye, fx, traffic) {
    if (!(dt > 0)) return;
    const board = sk.foot?.horse?.kind === 'surf' && !sk.foot.ashore && !sk.foot.riding && offshore(sk.p[0], sk.p[2]) > 30;
    this.waiting = board && !this.active ? this.waiting + dt : 0; if (this.waiting > 5) { this.waiting = 0; this._set(sk.p); }
    if (!this.active) { if (this.on && (this.wait -= dt) <= 0) this.summon(); return; }
    this.front += SPEED * dt; if (this.front > this.end) { this._done(); return; }
    const u = this.ux, v = this.uz, p = sk.p; this.uWave.value.set(this.front, u, v, this.amp); if (this.mesh) this.mesh.visible = true;
    const eta = this.eta(p[0], p[2]), here = this.height(p[0], p[2]), o = sk.foot, h = o?.horse, under = p[1] < WATER_Y + here - 1.2 && here > 1.5;
    if (!this.told && eta < 3.2 && eta > 0) { this.told = true; this.events.push({ type: 'tsunamiHere' }); }
    this.again -= dt;
    // swept off your feet, out of the car, off the horse
    if (under && !(sk.guard > 0) && this.again <= 0 && !(h && (h.kind === 'boat' || h.kind === 'squid' || h.kind === 'surf' || h.kind === 'train' || h.kind === 'beluga')) && !(o?.swim && (offshore(p[0], p[2]) > 14 || o.dive && p[1] < WATER_Y - 4))) {      // a diver is under all that
      const k = 0.8 + this.rand() * 0.4; if (sk.fling(u * 20 * k + (this.rand() - 0.5) * 8, 8 + here * 0.3 * k, v * 20 * k + (this.rand() - 0.5) * 8)) { sk.high = false; this.again = 0.9; if (!this.washed) { this.washed = true; this.events.push({ type: 'washed', p: [...p] }); } }
    } else if ((h?.kind === 'boat' || o?.swim && !(o.dive && p[1] < WATER_Y - 5)) && here > 3) { const push = 9 * damp(1.5, dt); sk.v[0] += u * push; sk.v[2] += v * push; }
    if (this.told && eta < -5 && !this.washed && !this.safe) { this.safe = true; this.events.push({ type: 'dry' }); }
    if (eta > 0) this.safe = false;
    if (eye) this.drenched = eye.y < WATER_Y + this.height(eye.x, eye.z) - 0.4 && eye.y > WATER_Y;
    // spray off the crest and whatever traffic it meets, near enough to be seen
    const mid = -(p[0] - this.cx) * v + (p[2] - this.cz) * u;
    if ((this.spray += dt) > 0.05) {
      this.spray = 0; const l = mid + (this.rand() - 0.5) * 220, x = this.cx + u * this.front - v * l, z = this.cz + v * this.front + u * l;
      if (Math.abs(eta) < 7) { if (fx) fx.burst('splash', [x - u * 4, WATER_Y + this.height(x - u * 4, z - v * 4), z - v * 4], [u * 12, 5, v * 12], 5, { spread: 7, up: 6, size: 6 }); traffic?.toss(x, z, 16, 13); }
    }
  }
  drain() { const e = this.events; this.events = []; return e; }
}
