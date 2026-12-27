// The day goes by and the weather changes. With the time of day set to move, noon turns to golden hour, neon dusk, night
// and sunrise; now and then a shower, a thunderstorm or a sea mist blows over, with a rainbow after the rain; and on
// Frostpeak it never quite stops snowing. Whatever is chosen, this works out the light each frame and hands it to the
// shared uniforms (render/globals.js). The shadows and the reflections are only redrawn now and then: they are costly.
import { Vector3, Mesh, InstancedBufferGeometry, BufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, GLSL3, AdditiveBlending, DoubleSide, Quaternion } from '../vendor/three.min.js';
import { G, TIMES } from './render/globals.js';
import { inDrake } from './world/seas.js';

/** The day, in order: [time, seconds it stays, seconds it takes to turn into the next]. */
export const DAY = [['golden', 90, 60], ['dusk', 45, 45], ['night', 110, 60], ['dawn', 35, 60], ['noon', 140, 70]];
export const DAY_LENGTH = DAY.reduce((a, [, hold, turn]) => a + hold + turn, 0);
/** Where the day stands t seconds in: [from, to, how far 0..1]. */
export function dayAt(t) {
  t = ((t % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  for (let i = 0; i < DAY.length; i++) {
    const [id, hold, turn] = DAY[i]; if (t < hold) return [id, id, 0]; t -= hold;
    if (t < turn) { const k = t / turn; return [id, DAY[(i + 1) % DAY.length][0], k * k * (3 - 2 * k)]; } t -= turn;
  }
  return [DAY[0][0], DAY[0][0], 0];
}

/** Spells of weather: how long they last, how often they come (out of one). */
export const SPELLS = { rain: { secs: [50, 90], odds: 0.42, name: 'A shower', sub: 'Mind the slippery bits' }, storm: { secs: [45, 70], odds: 0.2, name: 'Thunderstorm', sub: 'Stay off the tall things. Or do not' }, mist: { secs: [50, 80], odds: 0.38, name: 'Sea mist', sub: 'Somewhere out there, a foghorn' } };
/** What drifts in the air of particular places: colour, how it moves (m/s), flake size, how much it swirls, glow. */
export const AIR = {
  frost: { colour: [0.95, 0.97, 1], drift: [0.6, -1.6, 0.35], size: [0.05, 0.05], swirl: 0.45, glow: 0, amount: 1 },
  ember: { colour: [0.2, 0.17, 0.19], drift: [1.4, -0.9, 0.6], size: [0.11, 0.1], swirl: 0.7, glow: 0, amount: 0.95 },
  petal: { colour: [1, 0.62, 0.78], drift: [1.1, -0.8, 0.5], size: [0.09, 0.07], swirl: 1.1, glow: 0, amount: 0.6 },
  shroom: { colour: [0.55, 1, 0.7], drift: [0.15, 0.35, 0.1], size: [0.045, 0.045], swirl: 0.9, glow: 1, amount: 0.45 },
  desert: { colour: [0.93, 0.76, 0.48], drift: [9, -0.5, 3], size: [0.16, 0.016], swirl: 0.15, glow: 0, amount: 0.55 },
  spud: { colour: [0.86, 0.8, 0.55], drift: [1.6, -0.25, 0.7], size: [0.03, 0.03], swirl: 0.8, glow: 0, amount: 0.25 },
};
/** Seconds of clear sky between spells. */
const CALM = [100, 220];
const COLOURS = ['top', 'mid', 'low', 'anti', 'ambSky', 'ambGnd', 'ambSide', 'sun', 'glow', 'water'], TARGET = { top: 'uSkyTop', mid: 'uSkyMid', low: 'uSkyLow', anti: 'uSkyAnti', ambSky: 'uAmbSky', ambGnd: 'uAmbGnd', ambSide: 'uAmbSide', sun: 'uSunCol', glow: 'uSunGlow', water: 'uWater' };
const DEG = Math.PI / 180;
const dirOf = (az, el, out) => out.set(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));
const lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => ((a % 360) + 540) % 360 - 180;

/**
 * The light between two times of day, k of the way. The sun sets and rises in its place rather than sliding straight
 * from one side of the sky to the other: after dusk it goes down, and the moon takes over once it is dark.
 */
export function between(a, b, k, out) {
  const A = TIMES[a], B = TIMES[b];
  for (const c of COLOURS) out[c].copy(A[c]).lerp(B[c], k);
  out.shade.copy(A.shade).lerp(B.shade, k);
  for (const n of ['fog', 'exposure', 'night']) out[n] = lerp(A[n], B[n], k);
  let [az, el] = A.at; const [bz, bl] = B.at, dark = out.night > 0.9;
  if (a !== b) {
    if (b === 'night') { if (dark) [az, el] = B.at; else { az += wrap(266 - az) * k; el = lerp(el, 2, Math.min(1, k * 1.6)); } }
    else if (a === 'night') { if (dark) [az, el] = A.at; else { const s = Math.min(1, Math.max(0, (k - 0.2) / 0.8)); az = bz; el = lerp(2, bl, s); } }
    else { az += wrap(bz - az) * k; el = lerp(el, bl, k); }
  }
  out.az = az; out.el = Math.max(2, el); return out;
}
const blank = () => ({ ...Object.fromEntries(COLOURS.map((c) => [c, new Vector3()])), shade: new Vector3(), fog: 0.001, exposure: 1, night: 0, az: 248, el: 24 });

// ---------------------------------------------------------------- rain, snow, lightning and the rainbow
const RAIN_VERT = `precision highp float; uniform vec3 uEye, uDrift; uniform vec2 uSize; uniform float uTime, uAmount, uSnow, uSwirl;
in vec4 seed; out float vA; out vec2 vQ;
void main() {
  vec3 box = vec3(36., 24., 36.), drift = uSnow > .5 ? uDrift : vec3(2.6, -19., 1.4);
  vec3 p = seed.xyz * box + drift * (.8 + .4 * seed.w) * uTime; p = mod(p - uEye + box * .5, box) - box * .5 + uEye;
  if (uSnow > .5) p.x += sin(uTime * 1.3 + seed.w * 40.) * uSwirl;
  vec3 look = normalize(uEye - p), axis = uSnow > .5 ? vec3(0., 1., 0.) : normalize(drift), side = normalize(cross(axis, look));
  vec2 size = uSnow > .5 ? uSize : vec2(.012, .6);
  vec3 q = p + side * position.x * size.x + axis * position.y * size.y;
  vQ = position.xy; vA = step(seed.w, uAmount) * smoothstep(1., 3., length(p - uEye)) * step(-5.9, p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;
const RAIN_FRAG = `precision highp float; uniform float uSnow, uNight, uGlow; uniform vec3 uColour; in float vA; in vec2 vQ; out vec4 outCol;
void main() {
  if (vA <= 0.) discard;
  float soft = uSnow > .5 ? smoothstep(1., .3, length(vQ * vec2(2., 2.) - vec2(0., 1.))) : 1. - abs(vQ.x * 2.);
  vec3 c = uSnow > .5 ? uColour : vec3(.72, .8, .92);
  outCol = vec4(c * (1. - .55 * uNight * (1. - uGlow)), (uSnow > .5 ? .85 : .45) * vA * soft);
}`;
function precipitation(n) {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(n * 4); let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < s.length; i++) s[i] = rnd();
  g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new ShaderMaterial({ name: 'rain', glslVersion: GLSL3, uniforms: { uEye: G.uEye, uTime: G.uTime, uNight: G.uNight, uAmount: { value: 0 }, uSnow: { value: 0 }, uDrift: { value: new Vector3(0.6, -1.6, 0.35) }, uSize: { value: { x: 0.05, y: 0.05, isVector2: true } }, uSwirl: { value: 0.45 }, uGlow: { value: 0 }, uColour: { value: new Vector3(0.95, 0.97, 1) } }, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthWrite: false, side: DoubleSide });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 8; return mesh;
}
/** The rainbow: a band round the line from the sun through the eye, 41 to 43 degrees out. Built about +Z, turned each frame. */
function rainbow(dist = 1400) {
  const COL = [[0.55, 0.2, 0.75], [0.25, 0.3, 0.95], [0.1, 0.65, 0.9], [0.2, 0.85, 0.3], [1, 0.9, 0.2], [1, 0.55, 0.1], [1, 0.18, 0.15]], pos = [], col = [], idx = [], N = 72;
  COL.forEach((c, j) => {
    const a0 = (40.2 + j * 0.34) * DEG, a1 = (40.2 + (j + 1) * 0.34) * DEG, base = pos.length / 3;
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2; for (const a of [a0, a1]) { pos.push(Math.sin(a) * Math.cos(t) * dist, Math.sin(a) * Math.sin(t) * dist, Math.cos(a) * dist); col.push(...c); } }
    for (let i = 0; i < N; i++) { const v = base + i * 2; idx.push(v, v + 2, v + 3, v, v + 3, v + 1); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
  const m = new ShaderMaterial({ name: 'rainbow', glslVersion: GLSL3, uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `precision highp float; in vec3 tint; out vec3 vC; out float vY;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; vC = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; uniform float uK; in vec3 vC; in float vY; out vec4 outCol;
void main() { float a = uK * .22 * smoothstep(-6., 120., vY); if (a <= .002) discard; outCol = vec4(vC, a); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7; return mesh;
}
/** A forked bolt from the clouds to a point on the ground, as a thin ribbon facing the eye. */
function bolt() {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(3 * 6 * 80), 3));
  const m = new ShaderMaterial({ name: 'bolt', glslVersion: GLSL3, uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'precision highp float; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; uniform float uK; out vec4 outCol; void main() { outCol = vec4(.75, .82, 1., uK); }' });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 9; return mesh;
}
function drawBolt(mesh, from, to, eye, rand) {
  const pts = [from.slice()], N = 12; for (let i = 1; i < N; i++) { const t = i / N, j = 26 * Math.sin(t * Math.PI); pts.push([lerp(from[0], to[0], t) + (rand() - 0.5) * j, lerp(from[1], to[1], t) + (rand() - 0.5) * 8, lerp(from[2], to[2], t) + (rand() - 0.5) * j]); }
  pts.push(to.slice());
  const lines = [[pts, 1.6]]; for (let b = 0; b < 3; b++) { const s = 2 + Math.floor(rand() * (N - 4)), fork = [pts[s]]; let p = pts[s]; for (let i = 0; i < 4; i++) { p = [p[0] + (rand() - 0.5) * 30, p[1] - 8 - rand() * 14, p[2] + (rand() - 0.5) * 30]; fork.push(p); } lines.push([fork, 0.6]); }
  const a = mesh.geometry.attributes.position, A = a.array; let n = 0;
  for (const [line, w] of lines) for (let i = 0; i + 1 < line.length && n + 18 <= A.length; i++) {
    const p = line[i], q = line[i + 1], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e = [eye.x - p[0], eye.y - p[1], eye.z - p[2]];
    let sx = d[1] * e[2] - d[2] * e[1], sy = d[2] * e[0] - d[0] * e[2], sz = d[0] * e[1] - d[1] * e[0]; const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l;
    for (const v of [[p, -1], [p, 1], [q, 1], [p, -1], [q, 1], [q, -1]]) { A[n++] = v[0][0] + sx * v[1]; A[n++] = v[0][1] + sy * v[1]; A[n++] = v[0][2] + sz * v[1]; }
  }
  mesh.geometry.setDrawRange(0, n / 3); a.needsUpdate = true;
}

export class Weather {
  /** game: main.js (settings, r, zone, ui, audio, world). scene: where rain and the rest are drawn. */
  constructor(game, scene, rand = Math.random) {
    this.g = game; this.rand = rand; this.clock = 0; this.kind = 'clear'; this.k = 0; this.goal = 0; this.left = this._between(CALM); this.snow = 0; this.air = 'frost';
    this.flash = 0; this.strike = 3; this.thunder = []; this.bow = 0; this.bowFor = 0; this.wild = 0;      // wild: how deep into the Drake, where it always storms
    this.base = blank(); this.envAt = -10; this.shadowDir = new Vector3(); this.dir = new Vector3(); this.envKey = '';
    this.rain = precipitation(900); this.arc = rainbow(); this.bolt = bolt(); scene?.add(this.rain, this.arc, this.bolt);
    this.boltT = 0; this._q = new Quaternion();
  }
  _between([a, b]) { return a + (b - a) * this.rand(); }
  get moving() { return this.g.settings.time === 'cycle'; }
  /** Something to do with the sky: 'rain', 'storm', 'mist' or 'clear'. */
  call(kind) {
    if (kind === 'clear') { this.goal = 0; this.left = 0; return true; }
    if (!SPELLS[kind] || (this.g.peace && kind !== 'mist')) return false;           // no rain or thunder out on the Long Walk
    this.kind = kind; this.goal = 1; this.left = this._between(SPELLS[kind].secs); this.bowFor = 0;
    this.g.ui?.event({ type: 'note', text: `${SPELLS[kind].name}. ${SPELLS[kind].sub}`, icon: 'wave' }); return true;
  }
  /** The next kind of weather after this one, for the map's button. */
  next() { const order = this.g.peace ? ['mist', 'clear'] : ['rain', 'storm', 'mist', 'clear'], at = order.indexOf(this.goal ? this.kind : 'clear'), kind = order[(at + 1) % order.length]; this.call(kind); return kind; }

  _spells(dt) {
    const on = this.g.settings.weather !== false;
    if (!on && this.goal && this.kind !== 'clear') { this.goal = 0; this.left = 0; }
    // on the Long Walk a shower or a thunderstorm clears in a moment, and nothing new blows up
    if (this.g.peace) { if (this.kind === 'rain' || this.kind === 'storm') { this.goal = 0; this.left = 0; this.k = Math.max(0, this.k - dt * 0.6); } else if (this.kind === 'clear') this.left = Math.max(this.left, 20); }
    this.left -= dt;
    if (this.kind === 'clear') {
      if (on && this.left <= 0) { let r = this.rand(); for (const [id, s] of Object.entries(SPELLS)) { r -= s.odds; if (r <= 0) { this.call(id); break; } } if (this.kind === 'clear') this.call('rain'); }
    } else if (this.left <= 0) this.goal = 0;
    this.k += (this.goal - this.k) * (1 - Math.exp(-dt / 4));
    if (!this.goal && this.kind !== 'clear' && this.k < 0.02) { if (this.kind !== 'mist') this.bowFor = 50; this.kind = 'clear'; this.k = 0; this.left = this._between(CALM); }
  }

  /** The light for this moment, with the weather on top. */
  _light() {
    const t = this.g.settings.time, [a, b, f] = this.moving ? dayAt(this.clock) : TIMES[t] ? [t, t, 0] : ['golden', 'golden', 0];
    const L = between(a, b, f, this.base), k = this.k, kind = this.kind;
    const wet = Math.max(kind === 'rain' || kind === 'storm' ? k : 0, this.wild), mist = kind === 'mist' ? k * (1 - this.wild) : 0, dark = 1 - 0.85 * L.night;
    if (wet > 0) {
      const storm = kind === 'storm' || this.wild > k, grey = (storm ? _g.set(0.085, 0.1, 0.15) : _g.set(0.2, 0.23, 0.3)).multiplyScalar(dark);
      for (const c of ['top', 'mid', 'low', 'anti']) L[c].lerp(grey, 0.8 * wet);
      L.sun.multiplyScalar(1 - (storm ? 0.85 : 0.72) * wet); L.glow.multiplyScalar(1 - 0.9 * wet); L.ambSky.multiplyScalar(1 - (storm ? 0.4 : 0.18) * wet); L.ambGnd.multiplyScalar(1 - (storm ? 0.45 : 0.22) * wet); L.ambSide.multiplyScalar(1 - 0.6 * wet);
      L.water.lerp(_g.set(0.03, 0.055, 0.075).multiplyScalar(dark), 0.6 * wet); L.fog *= 1 + (storm ? 1.6 : 1.1) * wet; L.exposure *= 1 - (storm ? 0.14 : 0.06) * wet;
    }
    if (mist > 0) {
      const white = _g.set(0.62, 0.66, 0.72).multiplyScalar(dark);
      for (const c of ['mid', 'low', 'anti']) L[c].lerp(white, 0.7 * mist); L.top.lerp(white, 0.4 * mist);
      L.sun.multiplyScalar(1 - 0.5 * mist); L.fog *= 1 + 4.5 * mist;
    }
    if (this.flash > 0) { const f = this.flash * this.flash; L.exposure *= 1 + 0.9 * f; L.ambSky.lerp(_g.set(1.2, 1.3, 1.8), f * 0.7); L.mid.lerp(_g.set(0.8, 0.85, 1.2), f * 0.6); }
    return L;
  }
  _put(L) {
    for (const c of COLOURS) G[TARGET[c]].value.copy(L[c]);
    G.uShadeTint.value.copy(L.shade); G.uFogD.value = L.fog; G.uExposure.value = L.exposure; G.uNight.value = L.night; dirOf(L.az, L.el, G.uSunDir.value);
  }

  _storm(dt, eye) {
    this.flash = Math.max(0, this.flash - dt * 5); this.boltT -= dt; if (this.boltT <= 0) this.bolt.visible = false; else this.bolt.material.uniforms.uK.value = this.boltT > 0.14 || this.boltT < 0.08 ? 1 : 0.25;
    if ((this.kind === 'storm' && this.k > 0.5 || this.wild > 0.5) && (this.strike -= dt) <= 0) {
      this.strike = 3 + this.rand() * 9; const a = this.rand() * Math.PI * 2, d = 90 + this.rand() * 420, x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
      const hit = {}, y = this.g.world?.raycast(x, 600, z, 0, -1, 0, 620, hit) ? hit.y : -6;
      drawBolt(this.bolt, [x + (this.rand() - 0.5) * 60, 420, z + (this.rand() - 0.5) * 60], [x, y, z], eye, this.rand); this.bolt.visible = true; this.boltT = 0.22; this.flash = 1;
      this.thunder.push({ in: d / 340, near: 1 - d / 600 });
    }
    for (const t of this.thunder) if ((t.in -= dt) <= 0) { this.g.audio?.event({ type: 'thunder', near: t.near }, this.g.view); if (t.near > 0.6) this.g.cam?.kick(0.35); }
    this.thunder = this.thunder.filter((t) => t.in > 0);
  }

  /** dt: seconds of play that passed (0 when paused). eye: the camera. */
  update(dt, eye) {
    if (dt > 0) {
      if (this.moving) this.clock += dt; this._spells(dt);
      const there = this.g.settings.weather !== false && eye.y > -6.1 && eye.y < 160 ? inDrake(eye.x, eye.z) : 0; this.wild += (there - this.wild) * (1 - Math.exp(-dt / 1.6)); if (this.wild < 0.01) this.wild = 0;
      this._storm(dt, eye);
    }
    const L = this._light(); this._put(L);
    // the reflections and the shadows only when the light has moved on far enough
    const key = `${this.g.settings.time}|${this.kind}|${Math.round(this.k * 4)}|${Math.round(this.wild * 4)}|${Math.round(L.night * 8)}`, r = this.g.r; this.envAt += dt;
    dirOf(L.az, L.el, this.dir);
    if (key !== this.envKey || this.moving && this.envAt > 6) { this.envKey = key; this.envAt = 0; r.stale = true; }
    if (this.dir.angleTo(this.shadowDir) > 0.06) { this.shadowDir.copy(this.dir); r.shadows?.dirty(); }
    // what falls from the sky
    const under = eye.y < -6.1, here = under ? null : AIR[this.g.zoneWas?.id];
    // drifting stuff fades in as you arrive; one place's does not turn into another's in mid air
    const want = here && this.g.zoneWas.id === this.air ? here.amount : 0; if (here && this.snow < 0.03) this.air = this.g.zoneWas.id;
    this.snow += (want - this.snow) * (1 - Math.exp(-dt / 2.5));
    const raining = Math.max(this.kind === 'rain' || this.kind === 'storm' ? this.k : 0, this.wild), stormy = this.kind === 'storm' || this.wild > 0.3, falling = raining * (stormy ? 1 : 0.7), amount = Math.max(falling, this.snow);
    this.rain.visible = !under && amount > 0.02; const U = this.rain.material.uniforms; U.uAmount.value = amount; U.uSnow.value = this.snow > falling ? 1 : 0;
    const A = AIR[this.air]; U.uColour.value.set(...A.colour); U.uDrift.value.set(...A.drift); U.uSize.value.x = A.size[0]; U.uSize.value.y = A.size[1]; U.uSwirl.value = A.swirl; U.uGlow.value = A.glow;
    // a rainbow once it has passed, when the sun is low enough to make one
    if (dt > 0 && this.bowFor > 0) this.bowFor -= dt;
    this.bow += ((this.bowFor > 0 && L.night < 0.3 && L.el < 42 ? 1 : 0) - this.bow) * (1 - Math.exp(-dt / 3));
    this.arc.visible = !under && this.bow > 0.02; if (this.arc.visible) { this.arc.material.uniforms.uK.value = this.bow; this.arc.position.copy(eye); this.arc.quaternion.setFromUnitVectors(_z, _g.copy(G.uSunDir.value).negate().normalize()); this.arc.updateMatrixWorld(); }
    this.g.audio?.sfx?.weather?.(under ? 0 : raining, stormy ? raining : 0);
  }
}
const _g = new Vector3(), _z = new Vector3(0, 0, 1);
