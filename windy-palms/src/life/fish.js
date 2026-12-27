// Everything that lives in the shallows and out past them: schools that circle, jellyfish that bob, a shark that minds
// its own business and now and then somebody leaping clear of the water. Invented little animals, drawn in one batch per kind.
import { Shape, shapeMaterial, Batch, DARK } from './shape.js';
import { WATER_Y, RIVER } from '../world/layout.js';
import { shoreAt, DOCK, ISLES, isleRadius, along } from '../world/isle.js';
import { rng, TAU, lerp, clamp } from '../core/math.js';
import { SMALL, inReach } from '../core/spear.js';

/** How a vertex moves: tail side to side, wings up and down, a pulsing bell, tail up and down. */
const WAG = 1, FLAP = 2, PULSE = 3, FLUKE = 4;

/** A fish nose towards +z. bands: colours of the five slices from tail to nose. */
function fin({ L, h, w, bands, fins, tail = 0.5, eye = 0.09, part = WAG }) {
  const s = new Shape({ gloss: 0.6, part }), at = [[-L * 0.42, w * 0.2, -h * 0.13, h * 0.13], [-L * 0.24, w * 0.66, -h * 0.33, h * 0.36], [-L * 0.06, w * 0.94, -h * 0.48, h * 0.5], [L * 0.13, w, -h * 0.5, h * 0.5], [L * 0.33, w * 0.76, -h * 0.36, h * 0.36], [L * 0.5, w * 0.16, -h * 0.08, h * 0.06]];
  bands.forEach((c, i) => s.with({ c }, () => s.body([at[i], at[i + 1]], { r: h * 0.3, caps: i === 0 || i === bands.length - 1 })));
  s.with({ c: fins }, () => { s.leaf([[0, 0, -L * 0.38], [0, h * tail, -L * 0.68], [0, 0, -L * 0.56], [0, -h * tail, -L * 0.68]]); s.leaf([[0, h * 0.4, L * 0.16], [0, h * 0.82, -L * 0.14], [0, h * 0.34, -L * 0.24]]); s.leaf([[0, -h * 0.4, L * 0.04], [0, -h * 0.72, -L * 0.16], [0, -h * 0.34, -L * 0.2]]); for (const e of [-1, 1]) s.leaf([[e * w * 0.8, -h * 0.1, L * 0.14], [e * w * 2.2, -h * 0.34, -L * 0.06], [e * w * 0.8, -h * 0.2, -L * 0.04]]); });
  for (const e of [-1, 1]) { s.with({ c: 0xffffff }, () => s.at(e * w * 0.7, h * 0.1, L * 0.3, () => s.ball(L * eye * 0.45, L * eye * 0.55, L * eye * 0.55, 6, 4))); s.with(DARK, () => s.at(e * w * 0.86, h * 0.1, L * 0.31, () => s.ball(L * eye * 0.28, L * eye * 0.34, L * eye * 0.34, 5, 4))); }
  return s;
}
const sardine = () => fin({ L: 0.6, h: 0.14, w: 0.05, bands: [0x6f8fa8, 0xb9ccd8, 0xdfe9ee, 0xdfe9ee, 0x7d9bb4], fins: 0x8fa9bd, tail: 0.75 });
const clown = () => fin({ L: 0.55, h: 0.25, w: 0.08, bands: [0xff7a1f, 0xfff6e8, 0xff7a1f, 0xfff6e8, 0xff7a1f], fins: 0xff9a3c });
const tang = () => fin({ L: 0.66, h: 0.36, w: 0.07, bands: [0xffd23f, 0x1f6fe0, 0x2a2f6a, 0x1f6fe0, 0x2a7fe8], fins: 0xffd23f, tail: 0.42 });
function angel() { const s = fin({ L: 0.58, h: 0.44, w: 0.06, bands: [0xf2c12e, 0x2b2830, 0xffe36a, 0x2b2830, 0xffe36a], fins: 0xffe36a, tail: 0.4 }); s.with({ c: 0xfff0b0, part: WAG }, () => { s.leaf([[0, 0.2, 0.05], [0, 0.62, -0.34], [0, 0.14, -0.2]]); s.leaf([[0, -0.2, 0.05], [0, -0.58, -0.32], [0, -0.14, -0.2]]); }); return s; }
function puffer() {
  const s = new Shape({ gloss: 0.35, part: WAG }); s.with({ c: 0xd9b45a }, () => s.ball(0.24, 0.22, 0.27, 10, 7)); s.with({ c: 0xfff0d0 }, () => s.at(0, -0.06, 0.02, () => s.ball(0.215, 0.17, 0.23, 8, 5)));
  s.with({ c: 0x8a6a30 }, () => { for (let i = 0; i < 16; i++) { const a = i * 2.4, y = -0.8 + 1.6 * ((i * 7) % 16) / 15, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r]; s.rod([d[0] * 0.22, d[1] * 0.2, d[2] * 0.25], [d[0] * 0.33, d[1] * 0.31, d[2] * 0.36], 0.008); } s.leaf([[0, 0, -0.24], [0, 0.13, -0.4], [0, -0.13, -0.4]]); });
  for (const e of [-1, 1]) { s.with({ c: 0xffffff }, () => s.at(e * 0.15, 0.08, 0.19, () => s.ball(0.075, 0.08, 0.06, 7, 5))); s.with(DARK, () => s.at(e * 0.175, 0.08, 0.235, () => s.ball(0.04, 0.045, 0.03, 6, 4))); }
  s.with({ c: 0xd9685a }, () => s.at(0, -0.04, 0.27, () => s.ball(0.05, 0.035, 0.03, 6, 4))); return s;
}
function jelly() {
  const s = new Shape({ gloss: 0.9, part: PULSE, lamp: 6 }), n = 10, ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  s.with({ c: 0xff8fd0 }, () => s.stack([ring(0.34, 0), ring(0.33, 0.1), ring(0.25, 0.22), ring(0.11, 0.29)], { top: true }));
  s.with({ c: 0xd060c0 }, () => { for (let i = 0; i < n; i += 1) { const a = TAU * i / n, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27, l = 0.55 + (i % 3) * 0.2; s.leaf([[x, 0.02, z], [x * 1.12 + 0.025, -l * 0.5, z * 1.12], [x * 0.9, -l, z * 0.9], [x * 1.12 - 0.025, -l * 0.5, z * 1.12]]); } });
  return s;
}
function ray() {
  const s = new Shape({ gloss: 0.4, part: FLAP }), P = [[0, 0.62], [0.55, 0.28], [1.35, -0.06], [0.5, -0.3], [0, -0.58]];
  for (const e of [1, -1]) { const top = P.map(([x, z]) => [e * x, x > 1 ? 0 : 0.03, z]), mid = [0, 0.19, 0], low = [0, -0.09, 0]; for (let i = 0; i + 1 < top.length; i++) { const a = top[i], b = top[i + 1]; s.with({ c: 0x4a5a78 }, () => (e > 0 ? s.tri(mid, a, b) : s.tri(mid, b, a))); s.with({ c: 0xe9eef5 }, () => (e > 0 ? s.tri(low, b, a) : s.tri(low, a, b))); } }
  s.with({ c: 0x39465e, part: WAG }, () => s.rod([0, 0.04, -0.55], [0, 0.04, -1.7], 0.024)); for (const e of [-1, 1]) s.with(DARK, () => s.at(e * 0.13, 0.17, 0.3, () => s.ball(0.05, 0.05, 0.05, 6, 4)));
  return s;
}
function shark() {
  const s = new Shape({ gloss: 0.45, part: WAG }), at = [[-1.9, 0.07, -0.08, 0.1], [-1.1, 0.24, -0.24, 0.26], [-0.2, 0.42, -0.42, 0.44], [0.8, 0.43, -0.4, 0.42], [1.6, 0.3, -0.24, 0.28], [2.2, 0.08, -0.05, 0.09]];
  for (let i = 0; i + 1 < at.length; i++) s.with({ c: 0x6c7d8c }, () => s.body([at[i], at[i + 1]], { r: 0.2, caps: i === 0 || i === at.length - 2 }));
  s.with({ c: 0xf0f2f4 }, () => s.body([[-1.1, 0.2, -0.27, -0.08], [-0.2, 0.36, -0.46, -0.16], [0.8, 0.37, -0.44, -0.16], [1.6, 0.26, -0.27, -0.1], [2.08, 0.1, -0.1, -0.02]], { r: 0.1 }));
  s.with({ c: 0x5b6c7a }, () => { s.leaf([[0, 0.38, 0.5], [0, 1.12, -0.22], [0, 0.36, -0.3]]); s.leaf([[0, 0, -1.8], [0, 0.9, -2.55], [0, 0.1, -2.2], [0, -0.5, -2.42]]); for (const e of [-1, 1]) s.leaf([[e * 0.36, -0.2, 0.75], [e * 1.25, -0.52, -0.05], [e * 0.36, -0.26, 0.15]]); });
  for (const e of [-1, 1]) s.with(DARK, () => s.at(e * 0.33, 0.1, 1.5, () => s.ball(0.055, 0.055, 0.055, 6, 4)));
  return s;
}
function sword() { const s = fin({ L: 2.4, h: 0.5, w: 0.17, bands: [0x2c4f86, 0x3566a8, 0x5d8fc4, 0x6f9fd0, 0x3566a8], fins: 0x2c4f86, tail: 0.95, eye: 0.04 }); s.with({ c: 0x39506a, part: WAG }, () => { s.rod([0, 0, 1.16], [0, 0.02, 2.2], 0.022); s.leaf([[0, 0.22, 0.6], [0, 0.82, 0.2], [0, 0.62, -0.25], [0, 0.2, -0.6]]); }); return s; }
function dolphin() {
  const s = new Shape({ gloss: 0.75, part: FLUKE }), at = [[-1.2, 0.06, -0.06, 0.08], [-0.65, 0.17, -0.18, 0.2], [0, 0.3, -0.3, 0.33], [0.6, 0.27, -0.27, 0.29], [0.95, 0.17, -0.17, 0.18], [1.35, 0.045, -0.09, 0.0]];
  for (let i = 0; i + 1 < at.length; i++) s.with({ c: 0x7b93ad }, () => s.body([at[i], at[i + 1]], { r: 0.15, caps: i === 0 || i === at.length - 2 }));
  s.with({ c: 0xeef2f6 }, () => s.body([[-0.6, 0.14, -0.21, -0.06], [0, 0.25, -0.33, -0.1], [0.6, 0.23, -0.3, -0.09], [1.0, 0.12, -0.18, -0.07]], { r: 0.08 }));
  s.with({ c: 0x66809b }, () => { s.leaf([[0, 0.28, 0.12], [0, 0.68, -0.34], [0, 0.27, -0.34]]); s.leaf([[0, 0, -1.12], [0.48, 0, -1.55], [0, 0, -1.34], [-0.48, 0, -1.55]]); for (const e of [-1, 1]) s.leaf([[e * 0.24, -0.16, 0.45], [e * 0.7, -0.34, 0.05], [e * 0.26, -0.2, 0.18]]); });
  for (const e of [-1, 1]) s.with(DARK, () => s.at(e * 0.21, 0.05, 0.86, () => s.ball(0.035, 0.035, 0.035, 6, 4)));
  return s;
}

/** n in a school, how wide they circle (m), how fast (m/s), how far under (m), whether they leap. */
export const KINDS = {
  sardine: { make: sardine, n: 22, r: 3.6, speed: 2, depth: [0.45, 1.5], leap: 1.3, far: 90 }, clown: { make: clown, n: 8, r: 2.4, speed: 0.9, depth: [0.4, 1.3], far: 90 },
  tang: { make: tang, n: 9, r: 3, speed: 1.3, depth: [0.45, 1.5], leap: 1, far: 90 }, angel: { make: angel, n: 7, r: 2.8, speed: 0.8, depth: [0.5, 1.4], far: 90 },
  puffer: { make: puffer, n: 3, r: 2.2, speed: 0.5, depth: [0.35, 1.1], far: 80 }, jelly: { make: jelly, n: 10, r: 6, speed: 0.22, depth: [0.5, 2.6], far: 110 },
  ray: { make: ray, n: 2, r: 9, speed: 1.6, depth: [0.8, 1.8], far: 130 }, shark: { make: shark, n: 1, r: 15, speed: 3.2, depth: [0.15, 1.6], far: 220 },
  sword: { make: sword, n: 2, r: 18, speed: 6.5, depth: [0.6, 1.8], leap: 3.6, far: 220 }, dolphin: { make: dolphin, n: 5, r: 14, speed: 6, depth: [0.3, 1.1], leap: 3, far: 260 },
};

/** Where the schools live: [kind, x, z, floor]. Round the dock, all along the shore, up the river and out in the deep. */
function homes(world) {
  const r = rng(40487), out = [], hit = {}, add = (kind, x, z) => { const floor = world.raycast(x, WATER_Y - 0.05, z, 0, -1, 0, 24, hit) ? hit.y : WATER_Y - 24; if (floor < WATER_Y - 0.4) out.push({ kind, x, z, floor, seed: r(), turn: r() < 0.5 ? -1 : 1 }); };
  for (const [k, dx, dz] of [['clown', -404, -13], ['tang', -428, 17], ['sardine', -452, -19], ['angel', -462, 14], ['puffer', -420, -24], ['jelly', -488, 6]]) add(k, dx, DOCK.z + dz);
  const near = ['sardine', 'tang', 'clown', 'jelly', 'angel', 'sardine', 'puffer', 'tang', 'ray'];
  for (let i = 0; i < 45; i++) { const [x, z] = shoreAt((i + r() * 0.6) / 45 * TAU, 12 + r() * 26); add(near[i % near.length], x, z); }
  const far = ['dolphin', 'sardine', 'shark', 'jelly', 'ray', 'sword', 'tang'];
  for (let i = 0; i < 35; i++) { const [x, z] = shoreAt((i + 0.4) / 35 * TAU + r() * 0.1, 90 + ((i * 131) % 7) * 85 + r() * 40); add(far[i % far.length], x, z); }
  // and round the other islands
  const reef = ['clown', 'tang', 'angel', 'sardine', 'ray', 'puffer', 'jelly', 'dolphin'];
  ISLES.forEach((I, n) => { const many = I.sub ? 4 : 8; for (let i = 0; i < many; i++) { const a = (i + r() * 0.7) / many * TAU, [x, z] = along(I, a, isleRadius(I, a) + 14 + r() * 34); add(reef[(i + n * 3) % reef.length], x, z); } });
  for (const [k, x] of [['tang', -230], ['sardine', -140], ['clown', -60], ['puffer', 20], ['angel', 110], ['sardine', 165]]) add(k, x, (RIVER.z0 + RIVER.z1) / 2);
  return out;
}

const HEAD = /* glsl */`in vec4 iPos, iTurn; in vec2 iWag; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
export const BODY = /* glsl */`{ vec3 q = transformed, n = objectNormal; float p = part.x, a = iWag.x, len = iWag.y;
  if (p > .5 && p < 1.5) { float back = clamp(.25 - q.z / len, 0., 1.2); q.x += sin(a + q.z / len * 4.) * back * back * len * .16; }
  else if (p < 2.5 && p > 1.5) { float w = max(1., len * .5); q.y += sin(a * .5 - abs(q.x) * 1.4 / w) * q.x * q.x * .24 / (w * w); }
  else if (p < 3.5 && p > 2.5) { float k = 1. + .22 * sin(a * .6); q.xz *= k; q.y *= q.y > 0. ? 2. - k : 1. + .12 * sin(a * .6 - 1.6); }
  else if (p > 3.5) { float back = clamp(.2 - q.z / len, 0., 1.2); q.y += sin(a + q.z / len * 3.4) * back * back * len * .12; }
  if (part.z > 5.5) vEmit = vDye.rgb * (.12 + .9 * uNight);
  transformed = turned(q * iPos.w) + iPos.xyz; objectNormal = turned(n); }`;
/** Drawn a little larger than life, so they read on a small screen. */
const BIG = { sardine: 1.4, clown: 1.6, tang: 1.5, angel: 1.5, puffer: 1.5, jelly: 1.5, ray: 1.15, shark: 1, sword: 1.1, dolphin: 1.1 };
const LEN = { sardine: 0.6, clown: 0.55, tang: 0.66, angel: 0.6, puffer: 0.5, jelly: 0.6, ray: 2, shark: 4.4, sword: 2.6, dolphin: 2.5 };

export class SeaLife {
  constructor(world, scene) {
    this.w = world; this.t = 0; this.schools = homes(world); this.batch = {}; this.leaps = []; this.flying = []; this.wait = 1; this.shown = 0; this.r = rng(9001);
    for (const k in KINDS) { const many = Math.min(9, this.schools.filter((s) => s.kind === k).length); this.batch[k] = new Batch(KINDS[k].make().geometry(50), shapeMaterial({ name: `fish-${k}`, head: HEAD, body: BODY, wrap: 0.4, rim: 0.5 }), Math.max(1, many * KINDS[k].n + 6), { iPos: [4, 'f32'], iTurn: [4, 'f32'], iWag: [2, 'f32'] }); scene?.add(this.batch[k].mesh); }
  }
  /** Where fish `i` of a school is just now. */
  _at(s, i) {
    const K = KINDS[s.kind], t = this.t, lo = Math.max(s.floor + 0.15, WATER_Y - K.depth[1]), hi = WATER_Y - K.depth[0];
    const a = (i * 0.618 + s.seed) % 1, b = (i * 0.414 + s.seed * 7) % 1, c = (i * 0.732 + s.seed * 3) % 1, R = K.r * (0.45 + 0.75 * a) * (1 + (s.shy || 0) * 1.4), w = s.turn * K.speed / (K.r * (0.9 + 0.2 * b)), th = t * w + b * (K.n > 4 ? 2.6 : TAU) + s.seed * TAU;
    return { a, c, x: s.x + Math.cos(th) * R, z: s.z + Math.sin(th) * R * 0.72, vx: -Math.sin(th) * w, vz: Math.cos(th) * w * 0.72, y: lo < hi ? lerp(lo, hi, c) + Math.sin(t * (0.6 + a) + b * 9) * 0.12 : hi };
  }
  /** For the sword: the nearest small fish in the way of a thrust, and how to take it. */
  spear(chest, f) {
    let best = null;
    for (const s of this.schools) {
      const K = KINDS[s.kind]; if (!SMALL[s.kind] || Math.hypot(s.x - chest[0], s.z - chest[2]) > K.r * 3 + 5) continue;
      for (let i = 0; i < K.n; i++) { if (s.gone?.[i] > this.t) continue; const q = this._at(s, i), d = inReach(chest, f, q.x, q.y, q.z); if (d < (best ? best.d : Infinity)) best = { kind: s.kind, d, p: [q.x, q.y, q.z], take: () => { (s.gone ||= [])[i] = this.t + 45; } }; }
    }
    return best;
  }
  _put(kind, x, y, z, yaw, pitch, size, wag) {
    const B = this.batch[kind]; if (this.n[kind] >= B.max) return; const j = this.n[kind]++, i = j * 4, D = B.data, cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(-pitch / 2), sx = Math.sin(-pitch / 2);
    D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = size * BIG[kind]; D.iTurn[i] = cy * sx; D.iTurn[i + 1] = sy * cx; D.iTurn[i + 2] = -sy * sx; D.iTurn[i + 3] = cy * cx; D.iWag[j * 2] = wag; D.iWag[j * 2 + 1] = LEN[kind]; this.shown++;
  }
  /** Somebody comes up on the end of a line, for a look, and drops back. */
  hoist(kind, from, to) { this.flying.push({ kind, from: [...from], to: [...to], t: 0 }); }
  /** eye: where we are looking from. p: the player, whom small fish keep clear of. parts: for the splashes. */
  update(dt, eye, p, parts) {
    this.t += dt; const t = this.t; this.n = {}; this.shown = 0; for (const k in KINDS) this.n[k] = 0;
    const near = [];
    // high above there is nothing to see of them; deep below, only what is near
    if (eye.y < 140) for (const s of this.schools) {
      const K = KINDS[s.kind], d = Math.hypot(s.x - eye.x, s.z - eye.z) - K.r; if (d > K.far) continue; near.push(s); const fade = clamp((K.far - d) / 12, 0, 1);
      const fright = s.kind !== 'shark' && s.kind !== 'jelly' && p && p[1] < WATER_Y + 0.5 ? clamp(1 - Math.hypot(p[0] - s.x, p[2] - s.z) / (K.r + 5), 0, 1) : 0; s.shy = lerp(s.shy || 0, fright, 1 - Math.exp(-3 * dt));
      for (let i = 0; i < K.n; i++) {
        if (s.gone?.[i] > t) continue;                       // on the end of somebody's sword
        const { a, c, x, y, z, vx, vz } = this._at(s, i);
        this._put(s.kind, x, y, z, s.kind === 'jelly' ? a * TAU : Math.atan2(vx, vz), 0, (0.8 + 0.45 * c) * fade, t * (s.kind === 'jelly' ? 3 : 4 + K.speed * 1.6) + i * 1.7);
      }
    }
    // now and then somebody jumps
    if (dt > 0 && (this.wait -= dt) <= 0) {
      this.wait = 0.5 + this.r() * 1.6; const keen = near.filter((s) => KINDS[s.kind].leap);
      if (keen.length && this.leaps.length < 6) { const s = keen[(this.r() * keen.length) | 0], K = KINDS[s.kind], a = this.r() * TAU, x = s.x + Math.cos(a) * K.r, z = s.z + Math.sin(a) * K.r, yaw = a + Math.PI * (0.6 + this.r() * 0.8), high = K.leap * (0.6 + this.r() * 0.7), many = s.kind === 'dolphin' ? 2 : 1; for (let i = 0; i < many; i++) this.leaps.push({ kind: s.kind, x: x + i * 2.2, z: z + i, yaw, high, T: 2 * Math.sqrt(2 * (high + 0.6) / 13), v: Math.min(K.speed, 7), t: -i * 0.28, out: false, in: false }); }
    }
    for (let i = this.leaps.length - 1; i >= 0; i--) {
      const q = this.leaps[i]; q.t += dt; if (q.t < 0) continue; if (q.t > q.T) { this.leaps.splice(i, 1); continue; }
      const up = 13 * q.T / 2, y = WATER_Y - 0.6 + up * q.t - 6.5 * q.t * q.t, x = q.x + Math.sin(q.yaw) * q.v * q.t, z = q.z + Math.cos(q.yaw) * q.v * q.t, big = LEN[q.kind];
      if (parts) { if (!q.out && y > WATER_Y) { q.out = true; parts.burst('splash', [x, WATER_Y + 0.05, z], [0, 2, 0], 6 + big * 6, { spread: big, up: 1.6, size: 0.4 + big * 0.35 }); } else if (q.out && !q.in && y < WATER_Y) { q.in = true; parts.burst('splash', [x, WATER_Y + 0.05, z], [0, 2.4, 0], 8 + big * 9, { spread: big * 1.4, up: 2, size: 0.45 + big * 0.45 }); } }
      this._put(q.kind, x, y, z, q.yaw, Math.atan2(up - 13 * q.t, q.v), 1, t * 11);
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const q = this.flying[i]; q.t += dt; if (q.t > 2.4) { this.flying.splice(i, 1); continue; }
      const up = clamp(q.t / 0.7, 0, 1), down = clamp((q.t - 1.7) / 0.7, 0, 1), k = up * (1 - down), size = Math.min(1, 1.6 / LEN[q.kind]) / BIG[q.kind] * 1.1;
      this._put(q.kind, lerp(q.from[0], q.to[0], k * 0.72), lerp(q.from[1], q.to[1] + 0.4, k) + Math.sin(k * Math.PI) * 1.2, lerp(q.from[2], q.to[2], k * 0.72), Math.atan2(q.to[0] - q.from[0], q.to[2] - q.from[2]) + 1.57, Math.sin(q.t * 9) * 0.5, size * 1.4, q.t * 16);
    }
    for (const k in KINDS) this.batch[k].flush(this.n[k]);
  }
}
