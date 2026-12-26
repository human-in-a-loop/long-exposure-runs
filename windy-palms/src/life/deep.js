// The bottom of the sea off the east side of the island: the slope down, the cave, what grows in it and who lives there.
// All of it is only drawn from under water, lit by its own glow and by whatever light the visitor brings.
import { Mesh, Group, ShaderMaterial, GLSL3, BufferGeometry, BufferAttribute, DoubleSide, SphereGeometry } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape, Batch, LAMP } from './shape.js';
import { BODY } from './fish.js';
import { CAVE, ISLE, radius, seabed } from '../world/isle.js';
import { WATER_Y } from '../world/layout.js';
import { rng, TAU, noise2, clamp } from '../core/math.js';

const VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime, uNight; in vec4 dye; in vec4 part; in vec4 iPos, iTurn; in vec2 iWag; out vec3 vP, vN; out vec3 vCol; out float vGlow;
vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }
void main() { vec3 transformed = position, objectNormal = normal, vEmit = vec3(0.); vec4 vDye = vec4(pow(dye.rgb, vec3(2.2)), dye.a);
` + BODY + /* glsl */`
  vP = transformed; vN = objectNormal; vCol = vDye.rgb * vDye.a; vGlow = part.z > 5.5 ? 1. : 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const FRAG = HEAD + /* glsl */`in vec3 vP, vN; in vec3 vCol; in float vGlow; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); if (dot(n, V) < 0.) n = -n;
  vec3 L = uLamp.xyz - vP; float d = max(length(L), .001), lamp = uLamp.w * (max(dot(n, L / d), 0.) * .8 + .2) / (1. + d * d * .0016);
  vec3 amb = mix(vec3(.018, .04, .075), vec3(.09, .22, .3), n.y * .5 + .5) * (1. + 1.6 * (1. - smoothstep(6., 60., -6. - vP.y)));
  vec3 c = vCol * (amb + vec3(.55, .82, 1.) * lamp * 1.5) + vCol * vGlow * (1.5 + .45 * sin(uTime * 1.7 + vP.x * .31 + vP.z * .23)) + vec3(.02, .09, .12) * pow(1. - max(dot(n, V), 0.), 3.);
  float far = 1. - exp(-length(vP - uEye) * .0082 * uMurk); c = mix(c, deepCol(uEye.y), far * (1. - .72 * vGlow));
#ifdef GLASS
  outCol = vec4(tone(c), clamp(.24 + .62 * pow(1. - abs(dot(n, V)), 1.4) + .3 * vGlow, 0., .93) * (1. - .7 * far));      // you can see through these
#else
  outCol = vec4(tone(c), 1.);
#endif
}`;
/** The light of the deep, for whatever is drawn down there. glass: see-through, for jellies and the like. */
export const material = (glass = false) => new ShaderMaterial({ name: glass ? 'deep-glass' : 'deep', glslVersion: GLSL3, uniforms: G, vertexShader: VERT, fragmentShader: (glass ? '#define GLASS\n' : '') + FRAG, side: DoubleSide, transparent: glass, depthWrite: !glass });
export { FRAG };
export const SPEC = { iPos: [4, 'f32'], iTurn: [4, 'f32'], iWag: [2, 'f32'] };

/** World-sized surfaces are written out triangle by triangle: [x, y, z] corners and a colour each. */
export function sheet(tris, mat) {
  const n = tris.length, pos = new Float32Array(n * 9), nrm = new Float32Array(n * 9), dye = new Uint8Array(n * 12), part = new Uint8Array(n * 12);
  tris.forEach(([a, b, c, col, glow = 0], i) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
    [a, b, c].forEach((p, j) => { const k = i * 3 + j; pos.set(p, k * 3); nrm.set([X, Y, Z], k * 3); dye.set([col >> 16 & 255, col >> 8 & 255, col & 255, 255], k * 4); part.set([0, 0, glow ? LAMP.ALWAYS : 0, 80], k * 4); });
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nrm, 3)); g.setAttribute('dye', new BufferAttribute(dye, 4, true)); g.setAttribute('part', new BufferAttribute(part, 4));
  // one instance that goes nowhere, so it can share the creatures' shader
  g.setAttribute('iPos', new BufferAttribute(Float32Array.from({ length: n * 3 * 4 }, (_, i) => (i % 4 === 3 ? 1 : 0)), 4)); g.setAttribute('iTurn', new BufferAttribute(Float32Array.from({ length: n * 3 * 4 }, (_, i) => (i % 4 === 3 ? 1 : 0)), 4)); g.setAttribute('iWag', new BufferAttribute(new Float32Array(n * 6).fill(0), 2));
  const m = new Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
export const tint = (c, k) => (Math.min(255, (c >> 16 & 255) * k) << 16) | (Math.min(255, (c >> 8 & 255) * k) << 8) | Math.min(255, (c & 255) * k);
const hill = (x, z) => (noise2(x / 9 + 3, z / 9) - 0.5) * 2;

/** The sea bed from where the coast leaves off out into the dark, as a ring round the island. */
function abyss(r) {
  const OUT = [74, 86, 98, 112, 130, 165], N = 132, at = (i, k) => { const a = i / N * TAU, d = radius(a) + OUT[k], x = ISLE.x + Math.cos(a) * d, z = ISLE.z + Math.sin(a) * d; return [x, seabed(x, z) + (Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 40 ? -2 : k ? hill(x, z) * 1.6 : 0), z]; }, out = [];
  for (let i = 0; i < N; i++) for (let k = 0; k + 1 < OUT.length; k++) { const a = at(i, k), b = at((i + 1) % N, k), c = at((i + 1) % N, k + 1), d = at(i, k + 1), col = tint(k < 2 ? 0x9a8a6a : 0x54606a, 0.85 + r() * 0.3); out.push([a, b, c, col], [a, c, d, col]); }
  return out;
}
/** The dome: rock inside and out, with a way in on the side that faces the island. */
function dome(r) {
  const NA = 56, NE = 10, out = [], { x: cx, z: cz, floor, r: R, h: H } = CAVE, gape = CAVE.gape, lip = Math.asin(CAVE.lip);
  const at = (i, j, shell) => { const a = i / NA * TAU, e = j / NE * Math.PI / 2, bump = 1 + (noise2(i * 0.63 + shell * 9, j * 0.71) - 0.5) * 0.16 + shell * 0.075; return [cx + Math.cos(a) * Math.cos(e) * R * bump, floor - 1 + Math.sin(e) * H * bump, cz + Math.sin(a) * Math.cos(e) * R * bump]; };
  const open = (i, j) => { const a = (i + 0.5) / NA * TAU, d = Math.atan2(Math.sin(a - CAVE.mouth), Math.cos(a - CAVE.mouth)), e = (j + 0.5) / NE * Math.PI / 2; return Math.abs(d) < gape * (1 - 0.25 * e / lip) && e < lip; };
  for (const shell of [0, 1]) for (let i = 0; i < NA; i++) for (let j = 0; j < NE; j++) {
    if (open(i, j)) continue; const a = at(i, j, shell), b = at((i + 1) % NA, j, shell), c = at((i + 1) % NA, j + 1, shell), d = at(i, j + 1, shell), col = tint(shell ? 0x43505c : 0x56607a, 0.74 + noise2(i * 0.21 + shell * 7, j * 0.34) * 0.52 + r() * 0.05);
    if (shell) out.push([a, c, b, col], [a, d, c, col]); else out.push([a, b, c, col], [a, c, d, col]);
    // a rim of glowing growth round the way in
    if (!shell) for (const [di, dj, p, q] of [[-1, 0, a, d], [1, 0, b, c], [0, -1, a, b]]) if (open((i + di + NA) % NA, j + dj) && j + dj >= 0) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], s = 0.9 + r() * 0.8, hue = r() < 0.5 ? 0x35f0d0 : 0xb46cff; out.push([[m[0] - 0.4, m[1], m[2] - s / 2], [m[0] - 0.4, m[1] + s, m[2]], [m[0] - 0.4, m[1], m[2] + s / 2], hue, 1]); }
  }
  // the floor inside, and a skirt of it outside the door
  const F = (i, k) => { const a = i / 40 * TAU, d = (R + 4) * k / 6, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; return [x, floor + (k ? Math.max(-0.4, hill(x * 1.7, z * 1.7) * 0.9) : 0.3), z]; };
  for (let i = 0; i < 40; i++) for (let k = 0; k < 6; k++) { const a = F(i, k), b = F(i + 1, k), c = F(i + 1, k + 1), d = F(i, k + 1), col = tint(0x8a7f9a, 0.74 + noise2(a[0] / 9, a[2] / 9) * 0.52 + r() * 0.05); out.push([a, c, b, col], [a, d, c, col]); }
  return out;
}

/** Everything that stays put, drawn about the middle of the cave floor. */
function scenery(r) {
  const s = new Shape({ gloss: 0.35 }), GLOW = (c) => ({ c, lamp: LAMP.ALWAYS, gloss: 0.6 }), ROCK = { c: 0x5a6478, gloss: 0.2 }, HUES = [0x35f0d0, 0xff5fd0, 0xffd23f, 0x8a7bff, 0x6dff7a], put = (d, a, fn) => s.at(Math.cos(a) * d, 0, Math.sin(a) * d, fn), inward = () => { let a; do a = r() * TAU; while (Math.abs(Math.atan2(Math.sin(a - CAVE.mouth), Math.cos(a - CAVE.mouth))) < CAVE.gape + 0.2); return a; };
  // teeth of rock, up and down
  for (let i = 0; i < 30; i++) { const a = r() * TAU, d = 8 + r() * (CAVE.r - 16), top = CAVE.h * Math.sqrt(Math.max(0.05, 1 - (d / CAVE.r) ** 2)) - 1, l = 3 + r() * 8; s.with(ROCK, () => s.at(Math.cos(a) * d, top, Math.sin(a) * d, () => s.cyl(-l, 0.6, 0.05, 0.7 + r() * 1.2, 6, { caps: false }))); }
  for (let i = 0; i < 22; i++) put(CAVE.r * (0.62 + r() * 0.3), inward(), () => s.with(ROCK, () => s.cyl(-0.5, 2 + r() * 6, 0.8 + r() * 1.3, 0.1, 6, { caps: false })));
  // crystals
  for (let i = 0; i < 24; i++) put(CAVE.r * (0.45 + r() * 0.48), inward(), () => { const hue = HUES[i % 5]; for (let k = 0; k < 4; k++) s.at(r() * 1.6 - 0.8, 0, r() * 1.6 - 0.8, { pitch: r() * 0.8 - 0.4, roll: r() * 0.8 - 0.4 }, () => s.with(GLOW(tint(hue, 0.75)), () => { const l = 1 + r() * 3.2, w = 0.16 + r() * 0.3; s.cyl(0, l, w, w * 0.8, 5, { caps: false }); s.cyl(l, l + w * 2.4, w * 0.8, 0.01, 5, { caps: false }); })); });
  // tube worms
  for (let i = 0; i < 12; i++) put(12 + r() * (CAVE.r - 22), inward(), () => { for (let k = 0; k < 5; k++) { const h = 1.4 + r() * 2.6, x = r() * 2 - 1, z = r() * 2 - 1; s.with({ c: 0xe9e4d6, gloss: 0.5 }, () => s.at(x, 0, z, () => s.cyl(0, h, 0.16, 0.13, 6, { caps: false }))); s.with(GLOW(0xd8303c), () => s.at(x, h + 0.3, z, () => s.ball(0.2, 0.46, 0.2, 7, 5))); } });
  // a clam the size of a bed, holding a pearl
  s.at(8, 0.4, 10, () => { s.with({ c: 0xb9a0c8, gloss: 0.7 }, () => { s.ball(3.4, 0.8, 2.6, 14, 6); s.at(0, 1.9, -1.9, { pitch: -0.85 }, () => s.ball(3.4, 0.7, 2.6, 14, 6)); }); s.with(GLOW(0xfff6ff), () => s.at(0, 1.5, 0.2, () => s.ball(0.95, 0.95, 0.95, 12, 8))); });
  // treasure nobody came back for
  s.at(-12, 0, -16, { yaw: 0.7 }, () => { s.with({ c: 0x7b4a2a }, () => { s.box(-1.6, 0, -1, 1.6, 1.3, 1); s.at(0, 1.3, -1, { pitch: -0.9 }, () => s.box(-1.6, 0, 0, 1.6, 0.25, 2)); }); s.with(GLOW(0xd9a520), () => { for (let i = 0; i < 26; i++) s.at(r() * 2.8 - 1.4, 1.34 + r() * 0.35, r() * 1.6 - 0.8, () => s.ball(0.2, 0.08, 0.2, 6, 3)); for (let i = 0; i < 14; i++) s.at(1.9 + r() * 1.8, 0.1, r() * 2.4 - 1.2, () => s.ball(0.22, 0.07, 0.22, 6, 3)); }); });
  // glowing fans and toadstools all about
  for (let i = 0; i < 46; i++) put(6 + r() * (CAVE.r - 10), r() * TAU, () => { const hue = HUES[(i * 3) % 5]; if (i % 2) { const h = 0.4 + r() * 1.3; s.with({ c: 0xd8d0e8 }, () => s.cyl(0, h, 0.09, 0.06, 5, { caps: false })); s.with(GLOW(tint(hue, 0.8)), () => s.at(0, h, 0, () => s.ball(0.35 + r() * 0.35, 0.2, 0.35 + r() * 0.35, 8, 4))); } else s.with(GLOW(tint(hue, 0.55)), () => { for (let k = -3; k <= 3; k++) s.at(0, 0, 0, { roll: k * 0.28 }, () => s.leaf([[-0.05, 0, 0], [0.05, 0, 0], [0.18, 1.2 + r(), 0], [-0.18, 1.2 + r(), 0]])); }); });
  // a ship that went down on its way somewhere, lying outside the door
  s.at(-CAVE.r - 30, 0.6, 34, { yaw: 0.9, roll: 0.34 }, () => { s.with({ c: 0x6a4b38 }, () => s.body([[-13, 2.6, 0, 5.4], [-8, 4, -0.6, 4.6], [2, 4.2, -0.8, 4.2], [9, 3, -0.4, 4.8], [14, 0.3, 2, 5.8]], { r: 0.8 })); s.with({ c: 0x8a6a48 }, () => { s.box(-3, 4.4, -12, 3, 6.6, -7); s.rod([0, 4, -1], [0, 17, -1], 0.28); s.rod([0, 4, 7], [1.6, 11, 7.6], 0.24); s.rod([-4.5, 13, -1], [4.5, 13, -1], 0.14); }); s.with(GLOW(0x9ffff0), () => { for (let z = -11; z < 8; z += 3) for (const e of [-1, 1]) s.at(e * 3.9, 2.4, z, () => s.ball(0.3, 0.3, 0.3, 6, 4)); }); });
  return s;
}

/* The locals. */
const eye = (s, x, y, z, r) => { for (const e of [1, -1]) { s.with({ c: 0xe8fff0, lamp: LAMP.ALWAYS }, () => s.at(e * x, y, z, () => s.ball(r, r, r, 8, 6))); s.with({ c: 0x101018 }, () => s.at(e * (x + r * 0.7), y, z + r * 0.35, () => s.ball(r * 0.45, r * 0.55, r * 0.55, 6, 4))); } };
function angler() {
  const s = new Shape({ part: 1, gloss: 0.4 }); s.with({ c: 0x4a2f3a }, () => s.body([[-1.5, 0.08, -0.1, 0.2], [-0.8, 0.55, -0.6, 0.6], [0.1, 0.95, -1, 1.05], [0.9, 0.8, -0.75, 0.9], [1.25, 0.55, -0.25, 0.75]], { r: 0.5 }));
  s.with({ c: 0x341c28 }, () => { s.leaf([[0, 0, -1.4], [0, 0.75, -2.1], [0, -0.75, -2.1]]); s.leaf([[0, 0.95, 0.1], [0, 1.45, -0.9], [0, 0.7, -0.8]]); for (const e of [1, -1]) s.leaf([[e * 0.85, -0.3, 0.2], [e * 1.7, -0.75, -0.35], [e * 0.85, -0.5, -0.35]]); });
  s.with({ c: 0x2a101c }, () => s.body([[0.7, 0.66, -0.92, -0.35], [1.55, 0.5, -0.8, -0.45]], { r: 0.15 })); s.with({ c: 0xfdf6e0 }, () => { for (let i = -4; i <= 4; i++) { s.at(i * 0.11, -0.45, 1.5, () => s.cyl(0, 0.3 + (i & 1) * 0.16, 0.045, 0.004, 4, { caps: false })); s.at(i * 0.13, -0.2, 1.25, () => s.cyl(-0.32 - (i & 1) * 0.12, 0, 0.004, 0.045, 4, { caps: false })); } });
  eye(s, 0.55, 0.45, 0.95, 0.17); s.with({ c: 0x6a4450 }, () => { s.rod([0, 0.95, 0.6], [0, 1.75, 1.25], 0.035); s.rod([0, 1.75, 1.25], [0, 1.55, 2.05], 0.03); }); s.with({ c: 0x9cff9c, lamp: LAMP.ALWAYS, part: 0 }, () => s.at(0, 1.42, 2.1, () => s.ball(0.24, 0.24, 0.24, 9, 6))); return s;
}
function glow() {
  const s = new Shape({ part: 3, lamp: LAMP.ALWAYS, gloss: 0.9 }), n = 12, ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  s.with({ c: 0x4fd8ff }, () => s.stack([ring(1, 0), ring(0.96, 0.32), ring(0.72, 0.68), ring(0.3, 0.88)], { top: true })); s.with({ c: 0xff7ad9 }, () => s.at(0, 0.38, 0, () => s.ball(0.34, 0.26, 0.34, 8, 5)));
  s.with({ c: 0x8a6cff }, () => { for (let i = 0; i < n; i++) { const a = TAU * i / n, x = Math.cos(a) * 0.82, z = Math.sin(a) * 0.82, l = 1.8 + (i % 3) * 0.9; s.leaf([[x, 0.04, z], [x * 1.14 + 0.06, -l * 0.5, z * 1.14], [x * 0.86, -l, z * 0.86], [x * 1.14 - 0.06, -l * 0.5, z * 1.14]]); } }); return s;
}
function isopod() {
  const s = new Shape({ gloss: 0.55 }); for (let i = 0; i < 7; i++) s.with({ c: i % 2 ? 0xc9b8d8 : 0xd8cae4 }, () => s.at(0, 0.34 - Math.abs(i - 2.6) * 0.022, -0.75 + i * 0.25, () => s.ball(0.56 - Math.abs(i - 3) * 0.055, 0.34, 0.2, 10, 5)));
  s.with({ c: 0x9a86ac }, () => { for (const e of [1, -1]) { for (let i = 0; i < 6; i++) s.rod([e * 0.35, 0.22, -0.55 + i * 0.22], [e * 0.72, 0.02, -0.6 + i * 0.24], 0.026); s.rod([e * 0.2, 0.34, 0.82], [e * 0.75, 0.5, 1.35], 0.016); } });
  eye(s, 0.24, 0.42, 0.84, 0.09); return s;
}
function dumbo() {
  const s = new Shape({ gloss: 0.6 }); s.with({ c: 0xff9ab0, part: 3 }, () => { s.at(0, 0.15, 0, () => s.ball(0.62, 0.72, 0.62, 12, 8)); for (let i = 0; i < 8; i++) { const a = TAU * i / 8; s.leaf([[Math.cos(a) * 0.45, -0.2, Math.sin(a) * 0.45], [Math.cos(a + 0.3) * 0.82, -0.82, Math.sin(a + 0.3) * 0.82], [Math.cos(a + 0.78) * 0.45, -0.2, Math.sin(a + 0.78) * 0.45]]); } });
  s.with({ c: 0xffb8c8, part: 2 }, () => { for (const e of [1, -1]) s.leaf([[e * 0.45, 0.4, 0.1], [e * 1.25, 0.68, 0], [e * 1.15, 0.3, -0.2], [e * 0.5, 0.18, -0.1]]); }); eye(s, 0.3, 0.12, 0.46, 0.13); return s;
}
function nautilus() {
  const s = new Shape({ gloss: 0.75 }); for (let i = 0; i < 12; i++) { const a = i * 0.52, k = 1 - i * 0.062; s.with({ c: i % 2 ? 0xc9602f : 0xf6e8cc }, () => s.at(0, Math.sin(a) * 0.62 * k, -Math.cos(a) * 0.62 * k + 0.05, () => s.ball(0.3 * k + 0.08, 0.42 * k + 0.06, 0.42 * k + 0.06, 9, 6))); }
  s.with({ c: 0xf2b8a0, part: 1 }, () => { for (let i = 0; i < 9; i++) s.rod([(i % 3 - 1) * 0.12, -0.36, 0.55], [(i % 3 - 1) * 0.34, -0.55 - (i / 3 | 0) * 0.1, 1.15 + (i / 3 | 0) * 0.08], 0.028); }); eye(s, 0.28, -0.08, 0.55, 0.12); return s;
}
function oarfish() {
  const s = new Shape({ part: 1, gloss: 0.85 }), n = 26; for (let i = 0; i < n; i++) { const z0 = -9 + i * 0.66, k = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.96, (i + 3) / (n + 3))); s.with({ c: i % 4 ? 0xd8e8f0 : 0x8fb8d8 }, () => s.body([[z0, 0.13 * k, -0.62 * k, 0.62 * k], [z0 + 0.66, 0.15 * k, -0.68 * k, 0.68 * k]], { r: 0.08, caps: i === 0 || i === n - 1 })); s.with({ c: 0xff3a50, lamp: LAMP.ALWAYS }, () => s.leaf([[0, 0.6 * k, z0], [0, 1.05 * k, z0 + 0.2], [0, 0.62 * k, z0 + 0.6]])); }
  s.with({ c: 0xff3a50, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 5; i++) s.rod([0, 0.5, 8], [0, 2 + i * 0.3, 7.4 - i * 0.7], 0.04); }); eye(s, 0.14, 0.14, 8.0, 0.2); return s;
}
function lantern() {
  const s = new Shape({ part: 1, gloss: 0.7 }); s.with({ c: 0x39465e }, () => s.body([[-0.34, 0.02, -0.02, 0.03], [0, 0.09, -0.12, 0.13], [0.34, 0.05, -0.05, 0.06]], { r: 0.05 })); s.with({ c: 0x39465e }, () => s.leaf([[0, 0, -0.3], [0, 0.14, -0.52], [0, -0.14, -0.52]]));
  s.with({ c: 0x7ff8ff, lamp: LAMP.ALWAYS }, () => { for (let i = 0; i < 4; i++) for (const e of [1, -1]) s.at(e * 0.08, -0.05, -0.14 + i * 0.11, () => s.ball(0.022, 0.022, 0.022, 4, 3)); }); eye(s, 0.06, 0.03, 0.24, 0.04); return s;
}

/** kind: [model, how many, how long it is for the wriggle] */
const KIN = { angler: [angler, 5, 3], glow: [glow, 22, 2], isopod: [isopod, 12, 1.6], dumbo: [dumbo, 6, 1.2], nautilus: [nautilus, 6, 1.4], oarfish: [oarfish, 3, 16], lantern: [lantern, 60, 0.7] };

export class Deep {
  constructor(scene) {
    const r = rng(77031), mat = material(); this.t = 0; this.group = new Group(); this.group.visible = false; this.bed = sheet(abyss(r), mat); this.cave = sheet(dome(r), mat);
    this.props = new Batch(scenery(r).geometry(40), mat, 1, SPEC); const P = this.props.data; P.iPos.set([CAVE.x, CAVE.floor, CAVE.z, 1]); P.iTurn.set([0, 0, 0, 1]); this.props.flush(1);
    this.batch = {}; for (const k in KIN) this.batch[k] = new Batch(KIN[k][0]().geometry(50), mat, KIN[k][1], SPEC);
    const bubble = new ShaderMaterial({ name: 'bubble', glslVersion: GLSL3, uniforms: G, transparent: true, depthWrite: false,
      vertexShader: 'precision highp float; out vec3 vN, vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: HEAD + 'in vec3 vN, vP; out vec4 outCol; void main() { float rim = pow(1. - abs(dot(normalize(vN), normalize(uEye - vP))), 2.); vec3 c = vec3(.55, .9, 1.); outCol = vec4(c, .06 + .6 * rim + .5 * smoothstep(.965, .99, dot(normalize(vN), normalize(vec3(.4, .8, .3))))); }' });
    this.helmet = new Mesh(new SphereGeometry(0.46, 18, 12), bubble); this.helmet.visible = false; this.helmet.frustumCulled = false; this.helmet.renderOrder = 6;
    this.group.add(this.bed, this.cave, this.props.mesh, ...Object.values(this.batch).map((b) => b.mesh)); scene?.add(this.group, this.helmet);
    // who is where: [kind, centre x, y, z, circle, speed, size, phase]
    const C = CAVE, who = this.who = [], add = (kind, x, y, z, d, sp, size) => who.push({ kind, x, y, z, d, sp, size, a: r() * TAU });
    for (let i = 0; i < 5; i++) add('angler', C.x, C.floor + 3 + r() * 9, C.z, 33 + r() * 13, (r() < 0.5 ? -1 : 1) * (1.4 + r()), 1 + r() * 0.8);      // round the walls, out of the way of whoever visits
    for (let i = 0; i < 22; i++) { const far = i > 11; add('glow', C.x + (far ? -70 - r() * 80 : (r() - 0.5) * 70), far ? -30 - r() * 34 : C.floor + 12 + r() * 20, C.z + (r() - 0.5) * (far ? 90 : 70), 1 + r() * 4, 0.3 + r() * 0.3, 0.6 + r() * (i % 7 ? 0.9 : 2.6)); }
    for (let i = 0; i < 12; i++) add('isopod', C.x + (r() - 0.5) * 60, C.floor + 0.3, C.z + (r() - 0.5) * 60, 2 + r() * 6, (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.5), 0.9 + r() * 1.1);
    for (let i = 0; i < 6; i++) add('dumbo', C.x + (r() - 0.5) * 50, C.floor + 4 + r() * 18, C.z + (r() - 0.5) * 50, 2 + r() * 5, 0.5 + r() * 0.5, 1 + r() * 0.9);
    for (let i = 0; i < 6; i++) add('nautilus', C.x - 60 + (r() - 0.5) * 90, C.floor + 8 + r() * 24, C.z + (r() - 0.5) * 100, 5 + r() * 9, (r() < 0.5 ? -1 : 1) * (0.7 + r()), 1.2 + r());
    add('oarfish', C.x, C.floor + 27, C.z, 34, 3.2, 1.1); add('oarfish', C.x - 40, C.floor + 16, C.z + 10, 82, -4.4, 1.4); add('oarfish', 120, -40, -840, 40, 4, 1.2);
    for (let i = 0; i < 60; i++) add('lantern', C.x - C.r - 8 + (r() - 0.5) * 14, C.floor + 12 + (r() - 0.5) * 9, C.z + (r() - 0.5) * 14, 3 + r() * 9, 2.2 + r() * 1.4, 1 + r() * 0.6);
  }
  /** eye: where we look from. p: the player. ridden: on the squid. parts: particles, for bubbles. head: a diver's, when the player is one. */
  update(dt, eye, p, ridden, parts, head = null) {
    this.t += dt; const t = this.t, under = eye.y < WATER_Y - 0.2, deep = p[1] < WATER_Y - 1.5;
    this.group.visible = under;
    // a soft light goes wherever the squid does, and a diver carries their own
    G.uLamp.value.set(p[0], p[1] + (ridden ? 2.4 : 1.6), p[2], ridden ? clamp((WATER_Y - 0.6 - p[1]) / 4, 0, 1) : head ? clamp((WATER_Y - 4 - p[1]) / 8, 0, 1) : 0);
    this.helmet.visible = ridden ? deep : !!head; if (this.helmet.visible) { if (ridden) this.helmet.position.set(p[0], p[1] + 2.62, p[2]); else this.helmet.position.set(head[0], head[1], head[2]); this.helmet.scale.setScalar(ridden ? 1 : 0.66); }
    if (parts && dt > 0 && head && Math.random() < dt * 3.5) parts.burst('bubble', [head[0], head[1] + 0.3, head[2]], [0, 0.9, 0], 2, { spread: 0.25, up: 0.5, size: 0.35 });
    if (parts && dt > 0) {
      if (ridden && deep && Math.random() < dt * 14) parts.burst('bubble', [p[0] + (Math.random() - 0.5) * 3, p[1] + 0.6 + Math.random() * 2, p[2] + (Math.random() - 0.5) * 3], [0, 0.6, 0], 1, { spread: 0.5, up: 0.4, size: 0.6 + Math.random() });
      if (under && Math.random() < dt * 8) parts.burst('bubble', [eye.x + (Math.random() - 0.5) * 30, eye.y - 4 - Math.random() * 8, eye.z + (Math.random() - 0.5) * 30], [0, 1, 0], 2, { spread: 0.8, up: 0.3, size: 0.5 + Math.random() });
    }
    if (!under) return;
    const n = {}; for (const k in KIN) n[k] = 0;
    for (const q of this.who) {
      if (Math.hypot(q.x - eye.x, q.z - eye.z) > 260 + q.d) continue;
      const B = this.batch[q.kind], j = n[q.kind]++, i = j * 4, D = B.data, w = q.sp / Math.max(1.5, q.d), th = q.a + t * w;
      let x = q.x + Math.cos(th) * q.d, z = q.z + Math.sin(th) * q.d, y = q.y, yaw = Math.atan2(-Math.sin(th) * w, Math.cos(th) * w), wag = t * 4 + q.a * 3, size = q.size;
      if (q.kind === 'glow' || q.kind === 'dumbo') { y += Math.sin(t * 0.55 + q.a) * 2; yaw = q.a + t * 0.1; wag = t * 3.2 + q.a * 4; }
      else if (q.kind === 'isopod') { y = q.y + Math.abs(Math.sin(t * 7 + q.a)) * 0.03; wag = 0; }
      else { y += Math.sin(t * 0.4 + q.a) * 1.6; if (q.kind === 'oarfish') wag = t * 2.4; else if (q.kind === 'lantern') wag = t * 11 + j; }
      D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = size; D.iTurn[i] = 0; D.iTurn[i + 1] = Math.sin(yaw / 2); D.iTurn[i + 2] = 0; D.iTurn[i + 3] = Math.cos(yaw / 2); D.iWag[j * 2] = wag; D.iWag[j * 2 + 1] = KIN[q.kind][2];
    }
    for (const k in KIN) this.batch[k].flush(n[k]);
  }
}
