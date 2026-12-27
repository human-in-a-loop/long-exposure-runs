// The floor of the open sea, drawn: the ground itself all the way out, what grows and lies on it, the lakes of brine,
// and the layers the water lies in. Built a square at a time, only when somebody gets near enough under water to see it.
import { Mesh, Group, ShaderMaterial, GLSL3, BufferGeometry, BufferAttribute, DoubleSide } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape } from './shape.js';
import { FRAG } from './deep.js';
import { CAVE, ISLES, beyond, isleBeyond, seabed } from '../world/isle.js';
import { REEF, CRACK, PEAKS, BRINE, VENTS, KETTLE, LAYERS, crackAt, crackHalf, strata } from '../world/seafloor.js';
import { WATER_Y } from '../world/layout.js';
import { rng, TAU, noise2, clamp, clamp01, lerp, smoothstep } from '../core/math.js';

export const SIDE = 192, X0 = -1920, Z0 = -1968, ACROSS = 21;
const SEEN = 440, CLOSE = 200;                                       // metres at which a square of floor, and what stands on it, are lost in the water

const VERT = /* glsl */`precision highp float; precision highp int; uniform float uTime; in vec4 dye; out vec3 vP, vN, vCol; out float vGlow;
void main() {
  vec3 p = position; float a = dye.a, sway = a < .93 ? a : 0.;
  p.x += sin(uTime * .8 + p.y * .23 + p.z * .31) * sway * 1.5; p.z += cos(uTime * .63 + p.y * .19 + p.x * .27) * sway * 1.1;
  vP = p; vN = normal; vCol = pow(dye.rgb, vec3(2.2)); vGlow = a > .93 ? 1. : 0.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

// ------------------------------------------------------------------------------------------------ soup

/** Triangles with their own corners, colours and normals, gathered into one mesh. */
export class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; }
  push(p, n, col, a) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.c.push(col >> 16 & 255, col >> 8 & 255, col & 255, a * 255); }
  tri(a, b, c, col, glow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = Math.hypot(X, Y, Z) || 1, n = [X / l, Y / l, Z / l];
    for (const p of [a, b, c]) this.push(p, n, col, glow);
  }
  /** A shape drawn about its own origin, stood at (x, y, z). sway: how tall something that waves is. */
  put(shape, x, y, z, { yaw = 0, sway = 0 } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const t of shape.t) {
      const pts = t.p.map((q) => [x + q[0] * c + q[2] * s, y + q[1], z - q[0] * s + q[2] * c]), [a, b, d] = pts;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = Math.hypot(X, Y, Z); if (l < 1e-9) continue;
      const n = [X / l, Y / l, Z / l]; for (let i = 0; i < 3; i++) this.push(pts[i], n, t.S.c, t.S.lamp ? 1 : sway ? clamp01(t.p[i][1] / sway) * 0.85 : 0);
    }
  }
  mesh(material) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('dye', new BufferAttribute(new Uint8Array(this.c), 4, true)); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    const m = new Mesh(g, material); m.matrixAutoUpdate = false; return m;
  }
  get tris() { return this.p.length / 9; }
}
const shape = (fn) => { const s = new Shape({ gloss: 0 }); fn(s); return s; };
const GLOW = 6;

// ------------------------------------------------------------------------------------------------ what grows and lies about

const CORAL = [0xff6f91, 0xff9f45, 0xffd166, 0xb56cff, 0x4ecdc4, 0xef476f, 0x57d68d, 0xf4a261];
const PROPS = {
  brain: (r, c) => shape((s) => s.with({ c }, () => { const k = 0.7 + r() * 1.5; s.at(0, k * 0.25, 0, () => s.ball(k, k * 0.62, k * (0.8 + r() * 0.4), 8, 5)); s.with({ c: tint(c, 0.72) }, () => { for (let i = 0; i < 4; i++) { const a = r() * TAU; s.at(Math.cos(a) * k * 0.55, k * 0.6, Math.sin(a) * k * 0.55, () => s.ball(k * 0.22, k * 0.16, k * 0.22, 4, 2)); } }); })),
  antler: (r, c) => shape((s) => s.with({ c }, () => {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r(), h = 1 + r() * 2.2, m = [Math.cos(a) * h * 0.3, h * 0.62, Math.sin(a) * h * 0.3], e = [m[0] * 1.9, h * (1 + r() * 0.4), m[2] * 1.9]; s.rod([0, 0, 0], m, 0.13); s.rod(m, e, 0.085); s.rod(m, [m[0] + (r() - 0.5), e[1] * 0.9, m[2] + (r() - 0.5)], 0.06); s.with({ c: 0xfff4e2 }, () => s.at(e[0], e[1], e[2], () => s.ball(0.11, 0.11, 0.11, 4, 2))); }
  })),
  fan: (r, c) => shape((s) => s.with({ c }, () => { const h = 1.4 + r() * 2.4, P = [[0, 0.2, 0]]; for (let i = 0; i <= 8; i++) { const a = -1.25 + i * 0.3125; P.push([Math.sin(a) * h * 0.85, 0.2 + Math.cos(a) * h * (i % 2 ? 1 : 0.86), Math.sin(i * 1.9) * 0.12]); } for (let i = 1; i < P.length - 1; i++) s.leaf([P[0], P[i], P[i + 1]]); s.with({ c: tint(c, 0.6) }, () => s.cyl(-0.2, h * 0.5, 0.11, 0.04, 5, { caps: false })); })),
  tubes: (r, c) => shape((s) => { for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.6, h = 0.7 + r() * 2, q = 0.16 + r() * 0.18; s.at(x, 0, z, { pitch: (r() - 0.5) * 0.3, roll: (r() - 0.5) * 0.3 }, () => { s.with({ c }, () => s.cyl(-0.2, h, q * 0.7, q, 7, { caps: false })); s.with({ c: 0x2a1830 }, () => s.cyl(h - 0.05, h, q * 0.8, q * 0.8, 7)); s.with({ c: 0xfff0d0 }, () => s.cyl(h - 0.02, h + 0.07, q * 1.08, q * 1.02, 7, { caps: false })); }); } }),
  anemone: (r, c) => shape((s) => { s.with({ c: tint(c, 0.6) }, () => s.cyl(-0.2, 0.55, 0.6, 0.45, 8)); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 0.25 + (i % 4) * 0.13, e = [Math.cos(a) * (k + 0.55), 1.15 + r() * 0.6, Math.sin(a) * (k + 0.55)]; s.with({ c }, () => s.rod([Math.cos(a) * k * 0.7, 0.45, Math.sin(a) * k * 0.7], e, 0.055)); s.with({ c: 0xfff4ff, lamp: GLOW }, () => s.at(e[0], e[1], e[2], () => s.ball(0.1, 0.1, 0.1, 4, 2))); } }),
  star: (r, c) => shape((s) => s.with({ c }, () => { const k = 0.45 + r() * 0.4, P = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i % 2 ? k * 0.38 : k; P.push([Math.cos(a) * q, 0.08, Math.sin(a) * q]); } for (let i = 0; i < 10; i++) s.leaf([[0, 0.22, 0], P[i], P[(i + 1) % 10]]); })),
  grass: (r, c) => shape((s) => s.with({ c }, () => { for (let i = 0; i < 14; i++) { const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 2.4, h = 0.5 + r() * 1.1; s.leaf([[x - 0.06, 0, z], [x + 0.06, 0, z], [x + (r() - 0.5) * 0.5, h, z + (r() - 0.5) * 0.5]]); } })),
  kelp: (r, c, h) => shape((s) => { for (let k = 0; k < 4; k++) { const x = (r() - 0.5) * 3, z = (r() - 0.5) * 3, H = h * (0.6 + r() * 0.4), n = Math.ceil(H / 2); for (let i = 0; i < n; i++) { const y0 = i * H / n, y1 = (i + 1) * H / n, w = 0.09; s.with({ c: 0x6b7a2a }, () => s.leaf([[x - w, y0, z], [x + w, y0, z], [x + w, y1, z], [x - w, y1, z]])); const sg = i % 2 ? 1 : -1; s.with({ c }, () => s.leaf([[x, y0 + 0.3, z], [x + sg * 0.95, y0 + 1.1, z + 0.2], [x + sg * 1.25, y0 + 2.1, z], [x + sg * 0.3, y0 + 1.5, z - 0.1]])); } s.with({ c: 0xc8b84a }, () => s.at(x, H, z, () => s.ball(0.24, 0.32, 0.24, 6, 4))); } }),
  rock: (r, c, k = 1.5) => shape((s) => s.with({ c }, () => { for (let i = 0; i < 3; i++) { const q = k * (1 - i * 0.28); s.at((r() - 0.5) * k * 1.4, q * 0.25, (r() - 0.5) * k * 1.4, { yaw: r() * TAU, pitch: (r() - 0.5) * 0.6, roll: (r() - 0.5) * 0.6 }, () => s.ball(q, q * (0.55 + r() * 0.5), q * (0.6 + r() * 0.5), 6, 4)); } })),
  spire: (r, c) => shape((s) => s.with({ c }, () => { for (let i = 0; i < 3; i++) { const h = (3 + r() * 9) * (1 - i * 0.25); s.at((r() - 0.5) * 3, -0.5, (r() - 0.5) * 3, { pitch: (r() - 0.5) * 0.3, roll: (r() - 0.5) * 0.3 }, () => s.cyl(0, h, h * 0.17, 0.12, 6, { caps: false })); } })),
  crystal: (r, c) => shape((s) => { s.with({ c: 0x2a2632 }, () => s.ball(0.9, 0.35, 0.9, 6, 3)); s.with({ c, lamp: GLOW }, () => { for (let k = 0; k < 5; k++) { const h = 0.8 + r() * 2.2; s.at(r() * 1.2 - 0.6, 0, r() * 1.2 - 0.6, { pitch: r() * 1 - 0.5, roll: r() * 1 - 0.5 }, () => s.cyl(0, h, 0.2, 0.01, 5, { caps: false })); } }); }),
  pen: (r, c) => shape((s) => { const h = 1.2 + r() * 1.6; s.with({ c: 0xb8a8c8 }, () => s.rod([0, -0.2, 0], [0, h, 0], 0.05)); s.with({ c, lamp: GLOW }, () => { for (let i = 0; i < 7; i++) { const y = h * (0.35 + i * 0.09), w = 0.42 * (1 - Math.abs(i - 3) / 5); for (const e of [1, -1]) s.leaf([[0, y, 0], [e * w, y + 0.18, 0.04], [e * w * 0.4, y - 0.04, 0]]); } }); }),
  worms: (r) => shape((s) => { for (let k = 0; k < 7; k++) { const h = 1 + r() * 2.8, x = r() * 2.4 - 1.2, z = r() * 2.4 - 1.2; s.with({ c: 0xe9e4d6 }, () => s.at(x, 0, z, () => s.cyl(-0.3, h, 0.14, 0.12, 6, { caps: false }))); s.with({ c: 0xff3a3a, lamp: GLOW }, () => s.at(x, h + 0.25, z, () => s.ball(0.18, 0.36, 0.18, 6, 4))); } }),
  mussels: (r, c) => shape((s) => { for (let i = 0; i < 22; i++) { const a = r() * TAU, d = r() * 1.6; s.with({ c: i % 3 ? c : 0x3a3450 }, () => s.at(Math.cos(a) * d, 0.1, Math.sin(a) * d, { yaw: r() * TAU, pitch: r() - 0.5 }, () => s.ball(0.14, 0.1, 0.3, 5, 3))); } }),
  bones: (r) => shape((s) => s.with({ c: 0xd9d2c0 }, () => { s.rod([-1.6, 0.15, 0], [1.6, 0.15, 0], 0.09); for (let i = -3; i <= 3; i++) { const k = 1 - Math.abs(i) * 0.18; for (const e of [1, -1]) { s.rod([i * 0.45, 0.15, 0], [i * 0.45, 0.6 * k + 0.1, e * 0.55 * k], 0.045); s.rod([i * 0.45, 0.6 * k + 0.1, e * 0.55 * k], [i * 0.45, 0.2, e * 0.95 * k], 0.035); } } s.at(2.1, 0.25, 0, () => s.ball(0.5, 0.28, 0.34, 7, 4)); })),
};
function tint(c, k) { return (Math.min(255, (c >> 16 & 255) * k) << 16) | (Math.min(255, (c >> 8 & 255) * k) << 8) | Math.min(255, (c & 255) * k); }
const mix = (a, b, t) => { t = clamp01(t); return (lerp(a >> 16 & 255, b >> 16 & 255, t) << 16) | (lerp(a >> 8 & 255, b >> 8 & 255, t) << 8) | lerp(a & 255, b & 255, t); };

/** A whale that came to rest on the lip of the crack a long time ago. */
function skeleton() {
  return shape((s) => s.with({ c: 0xe4ddc8 }, () => {
    for (let i = 0; i < 26; i++) { const z = -15 + i * 1.15, k = Math.sin(Math.PI * (i + 4) / 34); s.at(0, 0.7 + k * 0.5, z, () => s.ball(0.55 * k + 0.2, 0.5 * k + 0.18, 0.45, 7, 4)); if (i > 4 && i < 20) for (const e of [1, -1]) { let a = [e * 0.4, 1 + k * 0.5, z]; for (const [x, y] of [[2.6, 3.4], [3.8, 2], [3.5, 0.2]]) { const b = [e * x * k, y * k, z - 0.25]; s.rod(a, b, 0.14); a = b; } } }
    s.at(0, 1.4, 17.5, () => { s.ball(1.9, 1.3, 2.6, 10, 6); s.body([[1.6, 1.4, -0.7, 0.3], [6.6, 0.25, -0.9, -0.4]], { r: 0.3 }); });
    for (const e of [1, -1]) { s.rod([e * 1.6, -0.2, 16], [e * 0.3, -0.5, 23.5], 0.28); for (let i = 0; i < 4; i++) s.rod([e * 1.4, 0.9, 10 - i * 0.6], [e * (3 + i * 0.8), 0.1, 8.5 - i * 1.1], 0.12); }
  }));
}
/** A ring of old stones on the tallest Sister, and a stone skateboard nobody will own up to. */
function ruin(r) {
  return shape((s) => {
    const stone = { c: 0x8f95a8 };
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = i % 4 === 2 ? 2.6 : 6.5; s.at(Math.cos(a) * 14, -2.5, Math.sin(a) * 14, { yaw: -a, pitch: (r() - 0.5) * 0.14 }, () => { s.with(stone, () => { s.cyl(0, 0.8, 1.5, 1.5, 9); s.cyl(0.8, h + 2.5, 0.95, 0.8, 9); if (h > 5) s.box(-1.4, h + 2.5, -1.4, 1.4, h + 3.3, 1.4); }); s.with({ c: 0x57d6c8, lamp: GLOW }, () => s.cyl(h * 0.55, h * 0.55 + 0.22, 1.0, 1.0, 9, { caps: false })); }); }
    s.with(stone, () => { s.box(-3.5, -2.5, -3.5, 3.5, 1.2, 3.5); s.at(0, 4.2, 0, { pitch: -0.28, roll: 0.12 }, () => { s.body([[-5.5, 1.1, 0.5, 0.9], [-4, 1.7, 0, 0.45], [4, 1.7, 0, 0.45], [5.5, 1.1, 0.6, 1.0]], { r: 0.2 }); for (const z of [-3.6, 3.6]) for (const x of [-1.3, 1.3]) s.at(x, -0.55, z, { roll: Math.PI / 2 }, () => s.cyl(-0.45, 0.45, 0.62, 0.62, 10)); }); });
    s.with({ c: 0xffd23f, lamp: GLOW }, () => s.at(0, 7.4, 0, () => s.ball(0.6, 0.6, 0.6, 8, 5)));
  });
}
function chimney(r, h) {
  return shape((s) => {
    for (let k = 0; k < 6; k++) { const y0 = k * h / 6 - 1, y1 = (k + 1) * h / 6 - 1; s.with({ c: k % 2 ? 0x4a3a44 : 0x34303c }, () => s.at((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7, () => s.cyl(y0, y1 + 0.2, 2.1 - k * 0.24, 1.75 - k * 0.22 + r() * 0.3, 8, { caps: false }))); }
    s.with({ c: 0xff7a2a, lamp: GLOW }, () => s.cyl(h - 1.15, h - 0.8, 0.62, 0.55, 8));
    s.with({ c: 0xffc04a, lamp: GLOW }, () => { for (let i = 0; i < 9; i++) { const a = r() * TAU, y = r() * h * 0.7; s.at(Math.cos(a) * (1.9 - y / h), y, Math.sin(a) * (1.9 - y / h), () => s.ball(0.16, 0.34, 0.16, 5, 3)); } });
  });
}

// ------------------------------------------------------------------------------------------------ the ground

/** Is the ground here drawn by somebody else: the island's own shelf, the slope round the city, the cave floor. */
function hidden(x, z) {
  if (beyond(x, z) < 150) return true;
  for (const I of ISLES) if (Math.abs(x - I.x) < I.r * 1.25 + 130 && Math.abs(z - I.z) < I.r * 1.25 + 130 && isleBeyond(I, x, z) < 128) return true;
  return false;
}
/** So far out that no shore, street or island can be seen from under the water. */
export function openWater(x, z) { return beyond(x, z) > 240 && ISLES.every((I) => isleBeyond(I, x, z) > 220); }
/** Does anything worth a closer look stand in the square from (x, z)? */
export function detailed(x, z) {
  const near = (px, pz, r) => Math.hypot(clamp(px, x, x + SIDE) - px, clamp(pz, z, z + SIDE) - pz) < r;
  if (near(REEF.x, REEF.z, REEF.r * 1.2) || PEAKS.some((m) => near(m.x, m.z, m.r * 1.1)) || near(BRINE.x, BRINE.z, BRINE.r)) return true;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (crackAt(x + i * SIDE / 4, z + j * SIDE / 4).d < CRACK.half + SIDE / 5) return true;
  return false;
}
/** The colour of the bed at a point. ny: how level it is there. */
export function bedColour(x, y, z, ny) {
  let c = mix(0x56646c, 0x3f4a58, noise2(x / 41 + 7, z / 41)); c = tint(c, 0.9 + 0.2 * noise2(x / 7, z / 7) + 0.05 * Math.sin(x * 0.35 + noise2(x / 23, z / 23) * 9));
  const rd = Math.hypot(x - REEF.x, z - REEF.z) / REEF.r;
  if (rd < 1.15 && y > -48) {
    // pale sand, with broad soft patches where something has crept over it
    const n = noise2(x / 34 + 3, z / 34), m = noise2(x / 27 - 5, z / 27 + 2);
    c = mix(0xc9b98e, 0xa99a76, noise2(x / 19, z / 19)); if (n > 0.62) c = mix(c, 0xa87682, (n - 0.62) * 3.5); if (n < 0.34) c = mix(c, 0x6d7f66, (0.34 - n) * 4); if (m > 0.7) c = mix(c, 0x8d6f9a, (m - 0.7) * 3);
  } else if (rd < 1.2) c = mix(0x6a5a6a, 0x54485e, noise2(x / 9, z / 9 + y / 6));
  const H = REEF.hole, q = Math.hypot(x - H.x, z - H.z) / H.r; if (q < 1.15 && y < -24) c = mix(c, y < -60 ? 0x4a5230 : 0x52606a, 0.8);
  for (const m of PEAKS) { const d = Math.hypot(x - m.x, z - m.z) / m.r; if (d < 1) { const up = clamp01((y + 88) / (m.top + 88)); c = mix(c, mix(0x4a4462, 0x9a9ac0, up), 1 - smoothstep(0.75, 1, d)); if (y > m.top - 14 && noise2(x / 6, z / 6) > 0.62) c = mix(c, 0x5aa8a0, 0.7); } }
  if (ny < 0.62) c = mix(c, tint(0x5a5466, 0.8 + 0.4 * noise2(x / 5 + y / 4, z / 5)), (0.62 - ny) * 4);
  if (x > 1200 && x < 1700 && y < -96) { const deep = clamp01((-96 - y) / 90); c = mix(c, 0x1c1824, deep); if (y < -205 && noise2(x / 9 + 11, z / 9) > 0.72) return [noise2(x / 40, z / 40) > 0.5 ? 0xff6a2a : 0x9a4aff, 1]; }
  const bd = Math.hypot(x - BRINE.x, z - BRINE.z) / BRINE.r;
  if (bd < 1) { c = mix(c, 0x47655c, 1 - smoothstep(0.8, 1, bd)); for (const [px, pz, r] of BRINE.pools) { const k = Math.hypot(x - BRINE.x - px, z - BRINE.z - pz) / r; if (k < 1.35) c = k > 0.96 ? mix(0xd9e4d2, c, smoothstep(1.1, 1.35, k)) : 0x1f3a34; } }
  return [c, 0];
}

function ground(soup, x0, z0, cells) {
  const step = SIDE / cells, n = cells + 3, Y = new Float32Array(n * n), hid = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i - 1) * step, z = z0 + (j - 1) * step, k = j * n + i; hid[k] = hidden(x, z) ? 1 : 0;
    Y[k] = hid[k] ? -97 : seabed(x, z); if (Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 16) Y[k] = CAVE.floor - 1.6;
  }
  const V = [];
  for (let j = 1; j <= cells + 1; j++) for (let i = 1; i <= cells + 1; i++) {
    const k = j * n + i, x = x0 + (i - 1) * step, z = z0 + (j - 1) * step, y = Y[k], nx = Y[k - 1] - Y[k + 1], nz = Y[k - n] - Y[k + n], l = Math.hypot(nx, 2 * step, nz), nm = [nx / l, 2 * step / l, nz / l], [c, glow] = bedColour(x, y, z, nm[1]);
    V.push({ p: [x, y, z], n: nm, c, glow, hid: hid[k] });
  }
  const at = (i, j) => V[j * (cells + 1) + i], tri = (a, b, c) => { if (a.hid && b.hid && c.hid) return; for (const v of [a, b, c]) soup.push(v.p, v.n, v.c, v.glow); };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { tri(at(i, j), at(i + 1, j + 1), at(i + 1, j)); tri(at(i, j), at(i, j + 1), at(i + 1, j + 1)); }
  // a short curtain down each side, so that squares cut to different finenesses never show a crack between them
  const hem = (a, b) => { if (a.hid && b.hid) return; const c = [a.p[0], a.p[1] - 5, a.p[2]], d = [b.p[0], b.p[1] - 5, b.p[2]]; soup.push(a.p, a.n, a.c, 0); soup.push(b.p, b.n, b.c, 0); soup.push(d, b.n, b.c, 0); soup.push(a.p, a.n, a.c, 0); soup.push(d, b.n, b.c, 0); soup.push(c, a.n, a.c, 0); };
  for (let i = 0; i < cells; i++) { hem(at(i, 0), at(i + 1, 0)); hem(at(i, cells), at(i + 1, cells)); hem(at(0, i), at(0, i + 1)); hem(at(cells, i), at(cells, i + 1)); }
}

/** What stands on a square. */
function dress(soup, x0, z0, r, fine) {
  const inside = (x, z) => x >= x0 && x < x0 + SIDE && z >= z0 && z < z0 + SIDE;
  const stand = (x, z, what, opt, sink = 0.25) => soup.put(what, x, seabed(x, z) - sink, z, { yaw: r() * TAU, ...opt });
  const anywhere = () => [x0 + r() * SIDE, z0 + r() * SIDE];
  const H = REEF.hole, rd = (x, z) => Math.hypot(x - REEF.x, z - REEF.z) / REEF.r, hq = (x, z) => Math.hypot(x - H.x, z - H.z) / H.r;
  // coral gardens: a patch of one thing with others round it
  const little = CORAL.map((c, k) => shape((s) => s.with({ c }, () => {
    if (k % 2) { for (let i = 0; i < 6; i++) { const a = i * 2.4, h = 0.8 + (i % 3) * 0.5; s.leaf([[-0.17, 0, 0], [0.17, 0, 0], [Math.cos(a) * 0.9, h, Math.sin(a) * 0.9]]); } }
    else for (let i = 0; i < 3; i++) s.at(Math.cos(i * 2.1) * 0.6, 0.28 + (i % 2) * 0.18, Math.sin(i * 2.1) * 0.6, () => s.ball(0.6, 0.5, 0.6, 4, 2));
  })));
  if (Math.hypot(x0 + SIDE / 2 - REEF.x, z0 + SIDE / 2 - REEF.z) < REEF.r + SIDE) {
    for (let g = 0; g < 46; g++) {
      const [gx, gz] = anywhere(); if (rd(gx, gz) > 0.86 || hq(gx, gz) < 1.25) continue;
      const main = ['brain', 'antler', 'fan', 'tubes', 'anemone'][(g + (r() * 5 | 0)) % 5], colour = CORAL[r() * CORAL.length | 0];
      for (let i = 0; i < 5; i++) { const x = gx + (r() - 0.5) * 13, z = gz + (r() - 0.5) * 13; if (hq(x, z) < 1.22) continue; const kind = i < 3 ? main : ['brain', 'antler', 'fan', 'tubes', 'star', 'grass'][r() * 6 | 0]; stand(x, z, PROPS[kind](r, kind === 'grass' ? 0x4f9a5a : i < 3 ? colour : CORAL[r() * CORAL.length | 0]), kind === 'grass' ? { sway: 1.6 } : {}); }
    }
    for (let i = 0; i < 620; i++) { const [x, z] = anywhere(); if (rd(x, z) > 0.95 || hq(x, z) < 1.22) continue; stand(x, z, little[r() * little.length | 0], {}, 0.1); }
    for (let i = 0; i < 60; i++) { const [x, z] = anywhere(), d = rd(x, z); if (d < 0.8 || d > 0.98 || hq(x, z) < 1.3) continue; const h = 6 + r() * 7; if (seabed(x, z) + h < WATER_Y - 3) stand(x, z, PROPS.kelp(r, 0x9aa832, h), { sway: h }, 0.6); }
  }
  // the lip of the blue hole glows, and its walls drip stone
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, x = H.x + Math.cos(a) * H.r * 1.2, z = H.z + Math.sin(a) * H.r * 1.2; if (!inside(x, z)) continue; stand(x, z, PROPS[i % 3 ? 'anemone' : 'crystal'](r, i % 2 ? 0x35f0d0 : 0xffd23f), {});
    const wx = H.x + Math.cos(a) * H.r * 0.97, wz = H.z + Math.sin(a) * H.r * 0.97, l = 3 + r() * 9; soup.put(shape((s) => s.with({ c: 0x6a6472 }, () => s.cyl(-l, 0, 0.05, 1.1, 6, { caps: false }))), wx, REEF.top - 8 - r() * 26, wz); }
  // boulders, spires and glowing sponges up the Sisters
  for (const [n, m] of PEAKS.entries()) {
    if (Math.hypot(x0 + SIDE / 2 - m.x, z0 + SIDE / 2 - m.z) > m.r + SIDE) continue;
    for (let i = 0; i < 46; i++) { const [x, z] = anywhere(), d = Math.hypot(x - m.x, z - m.z) / m.r; if (d > 0.95 || n === 0 && d < 0.09) continue; if (i < 20) stand(x, z, PROPS.rock(r, 0x5c566e, 1 + r() * 2.6), {}, 0.6); else if (i < 27) stand(x, z, PROPS.spire(r, 0x6e688a), {}, 0.8); else if (d < 0.55) stand(x, z, PROPS[['tubes', 'anemone', 'fan', 'pen'][r() * 4 | 0]](r, [0x57d6c8, 0xb0a0ff, 0xff9ac0, 0x8ad0ff][r() * 4 | 0]), {}); }
    if (n === 0 && inside(m.x, m.z)) stand(m.x, m.z, ruin(r), { yaw: 0.4 }, -0.4);
  }
  // the Kettle: a field of little chimneys off Emberhead
  for (const [vx, vz, h] of KETTLE) if (inside(vx, vz)) { stand(vx, vz, chimney(r, h), {}, 0); for (let i = 0; i < 4; i++) stand(vx + (r() - 0.5) * 12, vz + (r() - 0.5) * 12, PROPS.worms(r), {}); }
  // the crack: crystals in the walls, worms round the chimneys, a whale on the lip
  if (x0 + SIDE > 1220 && x0 < 1640 && z0 + SIDE > -520 && z0 < 980) {
    for (let i = 0; i < 70; i++) { const [x, z] = anywhere(), c = crackAt(x, z), half = crackHalf(c.at); if (c.d > half || half < 6) continue; const y = seabed(x, z); if (i % 3 === 0 && y < -180) stand(x, z, PROPS.pen(r, r() < 0.5 ? 0xc07aff : 0x5ad8ff), {}); else if (i % 3 === 1) stand(x, z, PROPS.crystal(r, [0x9a6aff, 0x35f0d0, 0xff5fd0][r() * 3 | 0]), {}, 0.5); else stand(x, z, PROPS.rock(r, 0x2c2836, 1.4 + r() * 2.4), {}, 0.8); }
    for (const [vx, vz] of VENTS) if (inside(vx, vz)) { stand(vx, vz, chimney(r, 7 + r() * 8), {}, 0); for (let i = 0; i < 5; i++) stand(vx + (r() - 0.5) * 16, vz + (r() - 0.5) * 16, PROPS.worms(r), {}); }
    if (inside(1345, 60)) stand(1345, 60, skeleton(), { yaw: 0.5 }, 0.3);
  }
  // round the lakes of brine
  if (Math.hypot(x0 + SIDE / 2 - BRINE.x, z0 + SIDE / 2 - BRINE.z) < BRINE.r + SIDE) {
    for (const [px, pz, pr] of BRINE.pools) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * 0.2, x = BRINE.x + px + Math.cos(a) * pr * (1.04 + r() * 0.14), z = BRINE.z + pz + Math.sin(a) * pr * (1.04 + r() * 0.14); if (!inside(x, z)) continue; stand(x, z, i % 7 === 3 ? PROPS.bones(r) : i % 7 === 5 ? PROPS.crystal(r, 0x8affc8) : PROPS.mussels(r, 0x6a5a86), {}, 0.1); }
  }
  // and something here and there on the bare plain
  for (let i = 0; i < (fine ? 4 : 9); i++) {
    const [x, z] = anywhere(); if (hidden(x, z) || rd(x, z) < 1.15 || Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 30 || crackAt(x, z).d < CRACK.half * 1.3) continue;
    const k = r(); if (k < 0.45) stand(x, z, PROPS.rock(r, 0x4c5464, 0.8 + r() * 2.2), {}, 0.5); else if (k < 0.75) stand(x, z, PROPS.pen(r, [0x35f0d0, 0xff8ad8, 0xffd23f][r() * 3 | 0]), {}); else if (k < 0.9) stand(x, z, PROPS.star(r, 0xc9602f), {}, 0); else stand(x, z, PROPS.bones(r), {});
  }
}

/** One square of floor, with everything on it. */
export function square(i, j) {
  const x0 = X0 + i * SIDE, z0 = Z0 + j * SIDE, fine = detailed(x0, z0), bed = new Soup(), things = new Soup(), r = rng(5003 + i * 61 + j * 977);
  ground(bed, x0, z0, fine ? 24 : 6); if (bed.p.length) dress(things, x0, z0, r, fine);
  return { bed, things, get tris() { return bed.tris + things.tris; } };
}

// ------------------------------------------------------------------------------------------------ layers and lakes

const SHEET_V = /* glsl */`precision highp float; uniform float uTime; in vec2 edge; out vec3 vP; out vec2 vE;
void main() { vec3 p = position; p.y += (sin(p.x * .07 + uTime * .5) + sin(p.z * .053 - uTime * .37)) * .55; vP = p; vE = edge; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const SHEET_F = HEAD + /* glsl */`uniform vec3 uTint; uniform float uAlpha, uRim; in vec3 vP; in vec2 vE; out vec4 outCol;
void main() {
  float t = uTime * .011, a = texture(uNoise, vP.xz * .012 + vec2(t, -t * .6)).g, b = texture(uNoise, vP.xz * .041 - vec2(t * 1.7, t)).r, clump = smoothstep(.34, .74, a * .6 + b * .4);
  float l = length(vP - uEye), far = 1. - exp(-l * .0085), rim = smoothstep(.82, .99, vE.y) * uRim;
  vec3 c = uTint * (.2 + .65 * clump + rim * (1.2 + .5 * sin(uTime * 2. + vP.x * .4 + vP.z * .3))); c = mix(c, deepCol(uEye.y), far * .9);
  outCol = vec4(tone(c), clamp(uAlpha * (.4 + .6 * clump) + rim * .5, 0., .95) * vE.x * (1. - far * .75));
}`;
const linear = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255].map((v) => Math.pow(v, 2.2));
export function sheetMesh(tris, hex, alpha, rim = 0) {
  const pos = [], edge = []; for (const t of tris) for (const [p, e] of t) { pos.push(...p); edge.push(...e); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2)); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
  const m = new Mesh(g, new ShaderMaterial({ name: 'layer', glslVersion: GLSL3, uniforms: { ...G, uTint: { value: linear(hex) }, uAlpha: { value: alpha }, uRim: { value: rim } }, vertexShader: SHEET_V, fragmentShader: SHEET_F, side: DoubleSide, transparent: true, depthWrite: false }));
  m.matrixAutoUpdate = false; m.renderOrder = 4; return m;
}
export function disc(cx, y, cz, R, fade, rings = 8, n = 48) {
  const at = (i, k) => { const a = i / n * TAU, d = R * k / rings; return [[cx + Math.cos(a) * d, y, cz + Math.sin(a) * d], [fade ? 1 - smoothstep(0.7, 1, k / rings) : 1, k / rings]]; }, out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < rings; k++) { if (k) out.push([at(i, k), at(i + 1, k + 1), at(i + 1, k)]); out.push([at(i, k), at(i, k + 1), at(i + 1, k + 1)]); }
  return out;
}
/** The violet layer follows the crack. */
function ribbon(y) {
  const out = [], P = CRACK.path, pts = [];
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 6; k++) pts.push([lerp(P[i][0], P[i + 1][0], k / 6), lerp(P[i][1], P[i + 1][1], k / 6)]);
  pts.push(P[P.length - 1]);
  const at = (i, side) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = CRACK.half * 1.15 * side, t = i / (pts.length - 1); return [[pts[i][0] - dz / l * w, y, pts[i][1] + dx / l * w], [(side ? 0 : 1) * Math.min(1, Math.min(t, 1 - t) * 8), 0]]; };
  for (let i = 0; i + 1 < pts.length; i++) for (const s of [-1, 1]) out.push([at(i, 0), at(i + 1, 0), at(i + 1, s)], [at(i, 0), at(i + 1, s), at(i, s)]);
  return out;
}

export class SeaFloor {
  constructor(scene) {
    this.group = new Group(); this.group.visible = false; this.squares = new Map(); this.t = 0; this.water = {};
    this.material = new ShaderMaterial({ name: 'seafloor', glslVersion: GLSL3, uniforms: G, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
    this.sheets = LAYERS.map((L) => ({ m: sheetMesh(L.id === 'violet' ? ribbon(L.y) : disc(L.x, L.y, L.z, L.r, true), L.sheet, L.id === 'cloud' ? 0.72 : L.id === 'cold' ? 0.24 : 0.34), x: L.x, z: L.z, r: L.id === 'violet' ? 800 : L.r }));
    for (const [px, pz, r, top] of BRINE.pools) this.sheets.push({ m: sheetMesh(disc(BRINE.x + px, top, BRINE.z + pz, r, false, 6, 36), 0x4fb89a, 0.78, 1), x: BRINE.x + px, z: BRINE.z + pz, r });
    for (const s of this.sheets) this.group.add(s.m); scene?.add(this.group);
  }
  _build(i, j) {
    const q = square(i, j), pair = [q.bed, q.things].map((soup) => (soup.p.length ? soup.mesh(this.material) : null));
    for (const m of pair) if (m) this.group.add(m);
    this.squares.set(i * ACROSS + j, pair);
  }
  /** eye: where we look from. parts: particles, for what the chimneys put out. */
  update(dt, eye, parts) {
    this.open = eye.y < WATER_Y - 1 && openWater(eye.x, eye.z);
    this.t += dt; const under = eye.y < WATER_Y - 0.2;
    // the water takes the colour of whatever layer the eye is in
    const s = strata(eye.x, under ? eye.y : 0, eye.z, this.water); G.uStrata.value.set(s.r, s.g, s.b, s.k); G.uMurk.value = s.murk;
    this.group.visible = under; if (!under) return;
    // squares near by, the nearest first, a couple a frame
    const want = [];
    for (let i = 0; i < ACROSS; i++) for (let j = 0; j < ACROSS; j++) {
      const d = Math.hypot(X0 + (i + 0.5) * SIDE - eye.x, Z0 + (j + 0.5) * SIDE - eye.z) - SIDE * 0.7, key = i * ACROSS + j, q = this.squares.get(key);
      if (q) { if (q[0]) q[0].visible = d < SEEN; if (q[1]) q[1].visible = d < CLOSE; } else if (d < SEEN) want.push([d, i, j]);
    }
    want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want.slice(0, dt > 0 ? 2 : want.length)) this._build(i, j);
    for (const q of this.sheets) q.m.visible = Math.hypot(q.x - eye.x, q.z - eye.z) < q.r + 420;
    if (parts && dt > 0) for (const list of [VENTS, KETTLE]) for (const [vx, vz, h = 10] of list) if (Math.abs(vx - eye.x) < 130 && Math.abs(vz - eye.z) < 130) {
      if (Math.random() < dt * 9) parts.burst('ink', [vx + (Math.random() - 0.5), seabed(vx, vz) + h - 1 + Math.random() * 3, vz + (Math.random() - 0.5)], [0, 4.2, 0], 1, { spread: 0.7, up: 1.6, size: 2.2 });
      if (Math.random() < dt * 14) parts.burst('bubble', [vx, seabed(vx, vz) + h - 1, vz], [0, 5, 0], 2, { spread: 1, up: 1.5, size: 1.6 });
    }
  }
}
