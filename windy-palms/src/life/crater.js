// The Great Crater, drawn: its walls all the way down, five waters lying in it one on top of another, and at the bottom
// the sort of company nobody has met before. All of it our own invention, and only built once somebody is near enough.
import { Group, ShaderMaterial, GLSL3, DoubleSide } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape, LAMP } from './shape.js';
import { Soup, sheetMesh, disc } from './floor.js';
import { CRATER, craterRoom } from '../world/farsea.js';
import { DEEPS } from '../world/seafloor.js';
import { seabed } from '../world/isle.js';
import { WATER_Y } from '../world/layout.js';
import { rng, TAU, noise2, clamp, smoothstep } from '../core/math.js';

// dye.a under .93 is how much this corner waves about; .93 and over, it shines
const VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime, uPhase, uWave; in vec4 dye; out vec3 vP, vN, vCol; out float vGlow;
void main() {
  float a = dye.a, sway = a < .93 ? a : 0.; vec3 p = position;
  p.x += sin(uTime * 2.1 + uPhase - p.z * .19) * sway * uWave; p.y += cos(uTime * 1.3 + uPhase - p.z * .15 + p.x * .2) * sway * uWave * .45;
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = pow(dye.rgb, vec3(2.2)); vGlow = a > .93 ? 1. : 0.; gl_Position = projectionMatrix * viewMatrix * w;
}`;
// thinner water than the open sea's: this is a room half a mile across, and it should look like one
const FRAG = HEAD + /* glsl */`in vec3 vP, vN, vCol; in float vGlow; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); if (dot(n, V) < 0.) n = -n;
  vec3 L = uLamp.xyz - vP; float d = max(length(L), .001), lamp = uLamp.w * (max(dot(n, L / d), 0.) * .8 + .2) / (1. + d * d * .00022);
  vec3 amb = mix(vec3(.05, .09, .16), vec3(.2, .38, .46), n.y * .5 + .5);
  vec3 c = vCol * (amb + vec3(.6, .84, 1.) * lamp * 1.1) + vCol * vGlow * (1.7 + .6 * sin(uTime * 1.6 + vP.x * .11 + vP.z * .09 + vP.y * .07)) + vec3(.02, .08, .11) * pow(1. - max(dot(n, V), 0.), 3.);
  float far = 1. - exp(-length(vP - uEye) * .0034 * uMurk); c = mix(c, deepCol(uEye.y), far * (1. - .7 * vGlow));
  outCol = vec4(tone(c), 1.);
}`;
const material = (phase = 0, wave = 0) => new ShaderMaterial({ name: 'crater', glslVersion: GLSL3, uniforms: { ...G, uPhase: { value: phase }, uWave: { value: wave } }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
const GLOW = LAMP.ALWAYS;
const mixc = (a, b, t) => { t = clamp(t, 0, 1); const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };

/** The colour of the wall by how far down it is, and the seam of light that runs through each water. */
const WALL = [[-60, 0x6d7a6a], [-130, 0x3f7a58], [-310, 0x3b4c86], [-500, 0x7a3f4c], [-700, 0x8b93a6], [-880, 0x2f5a62], [-1010, 0x22434a]];
const SEAM = [0x7dffb0, 0x6f9bff, 0xff6a7a, 0xf4f8ff, 0x3ef7d6];
function wallColour(x, y, z) {
  let c = WALL[0][1]; for (let i = 1; i < WALL.length; i++) if (y <= WALL[i - 1][0]) c = mixc(WALL[i - 1][1], WALL[i][1], (WALL[i - 1][0] - y) / (WALL[i - 1][0] - WALL[i][0]));
  return mixc(c, 0x14101c, noise2(x / 31, z / 31 + y / 17) * 0.55);
}
/** The ground: rings out from the middle, close together down the wall. */
export function walls() {
  const soup = new Soup(), C = CRATER, N = 128, R = [0]; for (let r = 40; r < C.floorR; r += 24) R.push(r); for (let r = C.floorR; r < C.rim; r += 6) R.push(r); for (let r = C.rim; r < C.outer; r += 17) R.push(r); for (let r = C.outer; r <= 900; r += 50) R.push(r);
  const V = R.map((r) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; return [x, seabed(x, z), z]; }));
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = V[k][i], b = V[k][j], c = V[k + 1][j], d = V[k + 1][i], mx = (a[0] + c[0]) / 2, my = (a[1] + b[1] + c[1] + d[1]) / 4, mz = (a[2] + c[2]) / 2;
    const band = DEEPS.findIndex((L, n) => Math.abs(my - L.y + 62 + Math.sin(i * 0.31 + n) * 16) < 7), seam = band >= 0 && noise2(mx / 13, mz / 13 + my / 9) > 0.46, spot = !seam && noise2(mx / 7 + 40, mz / 7 - my / 7) > 0.83;
    // on the floor: rings and spokes of light, as if somebody had drawn there
    const floor = R[k] < C.floorR, mark = floor && (Math.abs(R[k] - 88) < 13 && i % 5 < 2 || Math.abs(R[k] - 136) < 13 && i % 3 === 0);
    const col = seam ? SEAM[band] : mark ? 0x35d8ff : spot ? SEAM[Math.max(0, DEEPS.filter((L) => my < L.y).length - 1)] : wallColour(mx, my, mz), glow = seam || mark || spot ? 1 : 0;
    if (k) soup.tri(a, c, b, col, glow); soup.tri(a, d, c, col, glow);
  }
  return soup;
}
const shape = (fn) => { const s = new Shape({ gloss: 0 }); fn(s); return s; };
/** A rod that waves more the further it is from where it grows. */
function frond(soup, p0, p1, r, col, sway, glow = 0) {
  const s = shape((q) => q.with({ c: col }, () => q.rod(p0, p1, r)));
  for (const t of s.t) { const a = t.p[0], b = t.p[1], c = t.p[2]; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = Math.hypot(X, Y, Z) || 1;
    for (const p of t.p) soup.push(p, [X / l, Y / l, Z / l], col, glow ? 1 : sway * clamp(Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) / 8, 0, 1)); }
}

/** Everything that stays put on the floor: towers of glowing cups, shells as big as vans, and pale grass. */
function floorThings() {
  const soup = new Soup(), r = rng(9091), C = CRATER;
  const at = (d, a) => { const x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; return [x, seabed(x, z), z]; };
  for (let i = 0; i < 46; i++) {
    const [x, y, z] = at(45 + r() * 140, r() * TAU), col = SEAM[r() * SEAM.length | 0], h = 4 + r() * 15;
    if (i % 3 === 0) soup.put(shape((s) => s.with({ c: 0x2c4a52 }, () => { s.cyl(-1, h, 1.1, 0.45, 8); s.with({ c: col, lamp: GLOW }, () => { for (let k = 1; k < 4; k++) s.at(0, h * k / 3.4, 0, () => s.cyl(0, 1.1, 0.5, 1.9 - k * 0.3, 8, { caps: false })); s.at(0, h + 1.2, 0, () => s.ball(1.1, 1.1, 1.1, 8, 5)); }); })), x, y, z);
    else if (i % 3 === 1) soup.put(shape((s) => s.with({ c: 0xd8cbe6 }, () => { const k = 2 + r() * 3.5; for (let n = 0; n < 9; n++) { const a = -1.35 + n * 0.34; s.leaf([[0, 0.3, 0], [Math.sin(a - 0.16) * k, 0.3 + Math.cos(a - 0.16) * k, 0.4], [Math.sin(a + 0.16) * k, 0.3 + Math.cos(a + 0.16) * k, -0.4]]); } s.with({ c: col, lamp: GLOW }, () => s.at(0, 1.1, 0.5, () => s.ball(0.7, 0.7, 0.7, 8, 5))); })), x, y, z, { yaw: r() * TAU });
    else for (let n = 0; n < 7; n++) frond(soup, [x + r() * 5 - 2.5, y - 0.4, z + r() * 5 - 2.5], [x + r() * 7 - 3.5, y + 5 + r() * 8, z + r() * 7 - 3.5], 0.13, 0xbfe9df, 0.7);
  }
  return soup;
}

// ------------------------------------------------------------------------------------------------ the company
/** Drawn about its own middle, facing +z. */
function moose() {
  const soup = new Soup();
  soup.put(shape((s) => s.with({ c: 0x5a4a78 }, () => {
    s.ball(4.2, 3.6, 7, 12, 8); s.at(0, 2.2, 7.2, () => s.ball(2.2, 2.1, 2.9, 10, 7)); s.at(0, 1.2, 10, () => s.ball(1.5, 1.3, 1.8, 8, 6));
    for (const x of [-2.6, 2.6]) for (const z of [-4, 4]) s.at(x, -2.5, z, () => s.cyl(-7.5, 0, 0.55, 1, 7));
    for (const e of [-1, 1]) { s.with({ c: 0xffffff, lamp: GLOW }, () => s.at(e * 1.3, 3, 9.4, () => s.ball(0.42, 0.42, 0.42, 6, 4))); }
    s.with({ c: 0xe7d9a8 }, () => { for (const e of [-1, 1]) { s.rod([e, 3.8, 7], [e * 5, 8, 6], 0.34); s.rod([e * 5, 8, 6], [e * 9, 9.5, 5], 0.28); for (const [a, b] of [[0.45, 3.4], [0.75, 4], [1, 2.6]]) { const x = e * (1 + 8 * a), y = 3.8 + 5.7 * a; s.rod([x, y, 7 - 2 * a], [x + e * 0.8, y + b, 7 - 2 * a], 0.2); s.with({ c: 0xffd66b, lamp: GLOW }, () => s.at(x + e * 0.8, y + b, 7 - 2 * a, () => s.ball(0.55, 0.55, 0.55, 6, 4))); } } });
    s.with({ c: 0x8ff5ff, lamp: GLOW }, () => { for (let i = 0; i < 12; i++) for (const e of [-1, 1]) s.at(e * 3.9, 0.6 + Math.sin(i * 1.7) * 1.2, -5 + i * 0.9, () => s.ball(0.24, 0.24, 0.24, 5, 3)); });
  })), 0, 9.8, 0);
  return soup;
}
function umbrella(col) {
  const soup = new Soup();
  soup.put(shape((s) => s.with({ c: 0xcfe4ff }, () => {
    for (let k = 0; k < 4; k++) { const r0 = 6 - k * k * 0.42, r1 = 6 - (k + 1) * (k + 1) * 0.42; s.cyl(k * 1.15, (k + 1) * 1.15, r0, Math.max(0.2, r1), 14, { caps: false }); }
    s.with({ c: col, lamp: GLOW }, () => { s.cyl(-0.35, 0.1, 6.25, 6.1, 14, { caps: false }); s.at(0, 2.2, 0, () => s.ball(1.5, 1.1, 1.5, 9, 6)); });
  })), 0, 0, 0);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.cos(a) * 5.4, z = Math.sin(a) * 5.4; frond(soup, [x, 0, z], [x * 0.75, -13 - (i % 3) * 3, z * 0.75], 0.09, i % 2 ? col : 0xcfe4ff, 0.85, i % 2 === 0); }
  return soup;
}
/** An eel the length of a street, keyed like a piano. */
function pianoEel() {
  const soup = new Soup(), N = 34, ring = (k) => { const z = 24 - k * 1.5, w = 2.2 * Math.sin(Math.PI * clamp((k + 2) / (N + 4), 0, 1)) + 0.15; return Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [Math.cos(a) * w, Math.sin(a) * w * 1.2, z]; }); };
  for (let k = 0; k < N; k++) {
    const A = ring(k), B = ring(k + 1);
    for (let i = 0; i < 10; i++) { const j = (i + 1) % 10, black = i < 5 && k % 7 !== 2 && k % 7 !== 6 && k % 2 === 1, col = black ? 0x14101c : 0xf4efe2, sway = clamp(k / N, 0, 1) * 0.9;
      for (const tri of [[A[i], B[i], B[j]], [A[i], B[j], A[j]]]) for (const p of tri) soup.push(p, [Math.cos((i + 0.5) / 10 * TAU), Math.sin((i + 0.5) / 10 * TAU), 0], col, p[2] === A[0][2] ? sway : clamp((k + 1) / N, 0, 1) * 0.9); }
  }
  for (const e of [-1, 1]) soup.put(shape((s) => s.with({ c: 0xffd66b, lamp: GLOW }, () => s.ball(0.55, 0.55, 0.55, 8, 5))), e * 1.25, 0.9, 23);
  return soup;
}
function stiltLamp(r) {
  const soup = new Soup(), h = 11 + r() * 8;
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; soup.put(shape((s) => s.with({ c: 0x8fa6b8 }, () => s.rod([Math.cos(a) * 4, 0, Math.sin(a) * 4], [0, h, 0], 0.18))), 0, 0, 0); }
  soup.put(shape((s) => s.with({ c: 0xd96f4a }, () => { s.at(0, h, 0, () => s.ball(1.2, 1.1, 2.1, 10, 6)); s.leaf([[0, h, -1.8], [0, h + 1.4, -3.4], [0, h - 1.4, -3.4]]); s.rod([0, h + 0.8, 1], [0, h + 3.4, 2.8], 0.1); s.with({ c: 0xfff0a0, lamp: GLOW }, () => s.at(0, h + 3.4, 2.8, () => s.ball(0.75, 0.75, 0.75, 8, 5))); for (const e of [-1, 1]) s.with({ c: 0xffffff, lamp: GLOW }, () => s.at(e * 0.85, h + 0.3, 1.6, () => s.ball(0.28, 0.28, 0.28, 6, 4))); })), 0, 0, 0);
  return soup;
}
function teapot() {
  const soup = new Soup();
  soup.put(shape((s) => s.with({ c: 0xf2a25c }, () => {
    s.ball(3, 2.6, 3, 14, 9); s.at(0, 2.5, 0, () => s.ball(1.5, 0.7, 1.5, 10, 5)); s.at(0, 3.4, 0, () => s.ball(0.55, 0.55, 0.55, 8, 5));
    s.rod([0, -0.3, 2.6], [0, 1.9, 5], 0.5); s.rod([0, 1.9, -2.6], [0, 1.9, -4.4], 0.3); s.rod([0, 1.9, -4.4], [0, -1, -4.2], 0.3); s.rod([0, -1, -4.2], [0, -1.3, -2.4], 0.3);
    for (const e of [-1, 1]) { s.with({ c: 0xffffff, lamp: GLOW }, () => s.at(e * 1.3, 0.6, 2.55, () => s.ball(0.6, 0.7, 0.4, 8, 6))); s.with({ c: 0x14101c }, () => s.at(e * 1.3, 0.6, 2.95, () => s.ball(0.25, 0.3, 0.12, 6, 4))); }
  })), 0, 0, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a), z = Math.sin(a); frond(soup, [x * 1.6, -2, z * 1.6], [x * 4.4, -6.5 - (i % 2), z * 4.4], 0.34, 0xf2a25c, 0.5); }
  return soup;
}
/** An eye as wide as a house in the middle of the floor. It is shut until somebody comes down to look. */
function sleeper() {
  const ball = new Soup(), pupil = new Soup(), lid = new Soup(), half = (soup, col, rim) => {
    const P = (k, i) => { const u = k / 6 * Math.PI / 2, a = i / 28 * TAU; return [Math.cos(a) * Math.cos(u) * 17, Math.sin(u) * 7, Math.sin(a) * Math.cos(u) * 17]; };
    for (let k = 0; k < 6; k++) for (let i = 0; i < 28; i++) { const q = [P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i)]; soup.tri(q[0], q[2], q[1], k < 1 ? rim : col, k < 1 ? 1 : 0); soup.tri(q[0], q[3], q[2], k < 1 ? rim : col, k < 1 ? 1 : 0); }
  };
  half(ball, 0xcfe9d8, 0x3ef7d6); half(lid, 0x3a2f52, 0x6f9bff);
  pupil.put(shape((s) => { s.with({ c: 0xffc53d, lamp: GLOW }, () => s.ball(6, 1.2, 6, 20, 6)); s.with({ c: 0x0b0712 }, () => s.at(0, 0.9, 0, () => s.ball(1.5, 0.8, 4.4, 14, 6))); }), 0, 0, 0);
  return { ball, pupil, lid };
}

/** Who lives down there: [name, what to say on first meeting]. */
export const FOLK = {
  moose: ['Lantern Moose', 'It grazes on light. The antlers are how you find it'],
  umbrella: ['Parasol Jellies', 'Each one is bigger than a bus stop'],
  piano: ['The Piano Eel', 'Black keys and white keys, and nobody to play them'],
  stilt: ['Stilt Lamps', 'They have been standing there since before the boardwalk'],
  teapot: ['Teapot Octopus', 'Please do not ask it to pour'],
  sleeper: ['The Sleeper', 'It has opened its eye. It seems friendly'],
};

export class CraterView {
  constructor(scene) { this.scene = scene; this.group = null; this.t = 0; this.met = new Set(); this.events = []; }
  _build() {
    const g = this.group = new Group(), C = CRATER, r = rng(4242); g.visible = false; this.scene?.add(g);
    const still = material(), add = (soup, mat = still) => { const m = soup.mesh(mat); m.frustumCulled = false; g.add(m); return m; };
    add(walls()); add(floorThings(), material(0, 0.9));
    this.sheets = DEEPS.map((L) => { const m = sheetMesh(disc(C.x, L.y, C.z, craterRoom(L.y) + 8, true, 10, 72), L.sheet, 0.2); g.add(m); return m; });
    const mover = (kind, soup, mat) => { const m = add(soup, mat); m.matrixAutoUpdate = true; return { kind, m }; }, one = material(0, 0);
    const moo = moose(), lamps = [0, 1, 2].map(() => stiltLamp(r)), pot = teapot();
    this.list = [];
    for (let i = 0; i < 3; i++) this.list.push({ ...mover('moose', moo, one), a: i * 2.2, d: 62 + i * 34, w: 0.012 - i * 0.002 });
    for (let i = 0; i < 7; i++) this.list.push({ ...mover('umbrella', umbrella(SEAM[i % 5]), material(i * 1.9, 1.6)), a: i * 0.93, d: 50 + (i * 61) % 190, y: -930 + i * 47, w: 0.02 });
    for (let i = 0; i < 2; i++) this.list.push({ ...mover('piano', pianoEel(), material(i * 3, 4.2)), a: i * 3.14, d: 108 + i * 62, y: -935 + i * 55, w: (i ? -1 : 1) * 0.055 });
    for (let i = 0; i < 11; i++) this.list.push({ ...mover('stilt', lamps[i % 3], one), a: i * 0.571 + r() * 0.2, d: 104 + r() * 52 });
    for (let i = 0; i < 4; i++) this.list.push({ ...mover('teapot', pot, material(i, 0.9)), a: i * 1.57 + 0.6, d: 40 + i * 22, y: -978 + i * 9, w: 0.03 });
    const S = sleeper(); this.eye = add(S.ball, one); this.pupil = add(S.pupil, one); this.lids = add(S.lid, one); this.open = 0;
    for (const m of [this.eye, this.pupil, this.lids]) m.matrixAutoUpdate = true;
    const ey = seabed(C.x, C.z) - 1; this.eye.position.set(C.x, ey, C.z); this.lids.position.set(C.x, ey + 0.15, C.z); this.lids.scale.set(1.012, 1.05, 1.012);
  }
  /** eye: where we look from. p: the diver or rider. */
  update(dt, eye, p) {
    const C = CRATER, near = Math.hypot(eye.x - C.x, eye.z - C.z) < 1300 && eye.y < WATER_Y - 0.4;
    if (!this.group) { if (!near) return; this._build(); }
    this.group.visible = near; if (!near) return;
    this.t += dt; const meet = (kind, x, y, z, reach) => { if (!this.met.has(kind) && Math.hypot(p[0] - x, p[1] - y, p[2] - z) < reach) { this.met.add(kind); this.events.push({ type: 'place', name: FOLK[kind][0], sub: FOLK[kind][1] }); } };
    for (const q of this.list) {
      const a = q.a + this.t * (q.w || 0), x = C.x + Math.cos(a) * q.d, z = C.z + Math.sin(a) * q.d, floor = seabed(x, z);
      let y = q.y ?? floor; if (q.kind === 'umbrella') { y = q.y + Math.sin(this.t * 0.4 + q.a * 3) * 14; const s = 1 + 0.07 * Math.sin(this.t * 1.8 + q.a * 5); q.m.scale.set(s, 2 - s, s); }
      if (q.kind === 'teapot') y = q.y + Math.sin(this.t * 0.8 + q.a * 2) * 2.5;
      q.m.position.set(x, y, z);
      // heads first round their circles; the ones that stand, look to the middle
      q.m.rotation.y = q.w ? Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w) : Math.atan2(C.x - x, C.z - z);
      meet(q.kind, x, y + (q.kind === 'stilt' || q.kind === 'moose' ? 10 : 0), z, q.kind === 'stilt' ? 45 : 75);
    }
    // the eye: opens for company, and follows it about
    const ex = this.eye.position, d = Math.hypot(p[0] - C.x, p[2] - C.z), want = p[1] < -880 && d < 190 ? 1 : 0; this.open += (want - this.open) * Math.min(1, dt * 0.9);
    this.lids.scale.y = 1.05 * (1 - smoothstep(0, 1, this.open) * 0.98); this.lids.visible = this.open < 0.96;
    const lx = clamp((p[0] - C.x) / 25, -1, 1) * 5.5, lz = clamp((p[2] - C.z) / 25, -1, 1) * 5.5; this.pupil.position.set(C.x + lx, ex.y + 6.1 - (lx * lx + lz * lz) * 0.045, C.z + lz); this.pupil.visible = this.open > 0.25; this.pupil.rotation.y = Math.atan2(lx, lz);
    if (this.open > 0.6) meet('sleeper', C.x, ex.y, C.z, 200);
    for (const m of this.sheets) m.visible = true;
  }
  drain() { const e = this.events; this.events = []; return e; }
}
