// The Glow Gardens: a garden on the sea bed that makes its own light. A flower the size of a house opens over it, anemones
// as tall as trees wave about, jellies the size of cars drift through (and bounce you), crystal arches stand in the dark and
// vents send up columns of light that carry you with them.
import { definePlace, defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { MAT, SURF } from '../../world/materials.js';
import { mixCol } from '../../world/kit.js';
import { seabed } from '../../world/isle.js';
import { TAU, lerp, smoothstep, noise2 } from '../../core/math.js';
import { deepScene, floorDisc, troubleHerd, glowing, painted, SHINE, MOVE, limb, shapeLimb, blob, weed, fishShape, jellyShape, school, swimSchool, face } from './drowned.js';

const AT = { x: -2000, z: -600 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
const ROCKY = painted(0x4a4070, true);

/** One petal of the great flower: from the cup's bottom out and up to its tip. */
function petal(b, y0, a, { rise, flare, width, curl, from, to, style, r0 = 1.2, ao }) {
  const P = (u, v) => { const r = r0 + flare * Math.sin(v * Math.PI / 2), w = width * Math.sin(Math.PI * (0.1 + 0.88 * v)), off = w * u / 2, y = y0 + rise * Math.pow(v, 0.85) - curl * Math.max(0, v - 0.66) ** 2 * 14 + u * u * w * 0.14; return [Math.cos(a) * r - Math.sin(a) * off, y, Math.sin(a) * r + Math.cos(a) * off]; };
  const N = 8, M = 4, S = b._s(style), ids = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) {
    const u = i / M * 2 - 1, v = j / N, p = P(u, v), p1 = P(u + 0.05, v), p2 = P(u, v + 0.02), ux = p1[0] - p[0], uy = p1[1] - p[1], uz = p1[2] - p[2], vx = p2[0] - p[0], vy = p2[1] - p[1], vz = p2[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1);
    ids.push(b.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, 0, 0, { ...S, c: mixCol(from, to, v) }, ao));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const k = j * (M + 1) + i; b.tri(ids[k], ids[k + 1], ids[k + M + 2], S); b.tri(ids[k], ids[k + M + 2], ids[k + M + 1], S); }
}
/** A six-sided crystal from p along dir. */
function crystal(b, p, dir, len, r, style) {
  const l = Math.hypot(...dir) || 1, d = dir.map((q) => q / l), a = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]], al = Math.hypot(...a) || 1, e = a.map((q) => q / al), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
  const ring = (t, rad) => Array.from({ length: 6 }, (_, i) => { const q = i / 6 * TAU, c = Math.cos(q) * rad, s = Math.sin(q) * rad; return [0, 1, 2].map((k) => p[k] + d[k] * t * len + e[k] * c + f[k] * s); }), base = ring(0, r * 0.7), mid = ring(0.72, r), tip = [0, 1, 2].map((k) => p[k] + d[k] * len);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; b.poly([base[i], base[j], mid[j], mid[i]], style); b.poly([mid[i], mid[j], tip], style); }
}
/** An arch of crystals to swim through, its span along heading yaw (radians) from the middle (x, z). */
function arch(sc, rand, x, z, yaw, R, H, colours) {
  const m = sc.m, dx = Math.sin(yaw), dz = Math.cos(yaw), y = Math.min(bed(x - dx * R, z - dz * R), bed(x + dx * R, z + dz * R)) - 0.5, at = (t) => [x + dx * Math.cos(t) * R, y + Math.sin(t) * H, z + dz * Math.cos(t) * R];
  limb(m, Array.from({ length: 25 }, (_, i) => at(i / 24 * Math.PI)), 0.75, 0.75, 7, { c: 0x6a5aa0, mat: MAT.ROCK, surf: SURF.ROCK, solid: true });
  for (let i = 0; i <= 18; i++) {
    const t = i / 18 * Math.PI, p = at(t), out = [dx * Math.cos(t), Math.sin(t), dz * Math.cos(t)], c = colours[i % colours.length];
    for (let j = 0; j < 3; j++) {
      const dir = [out[0] + (rand() - 0.5) * 1.5, out[1] + (rand() - 0.3) * 1.2, out[2] + (rand() - 0.5) * 1.5], len = 1.4 + rand() * 3.2 * (j === 0 ? 1 : 0.6);
      if (j === 0) crystal(sc.glass, p, dir, len, 0.42 + rand() * 0.3, { c, mat: MAT.GLOW, aux: SHINE.PULSE, solid: false }); else crystal(m, p, dir, len * 0.6, 0.2 + rand() * 0.2, glowing(mixCol(c, 0xffffff, 0.25), j === 1 ? SHINE.PULSE : SHINE.TWINKLE));
    }
  }
  return { top: [x, y + H, z] };
}
/** An anemone as tall as a tree, all arms. */
function anemone(sc, rand, x, z, h, rad, colour, tip, arms) {
  const m = sc.m, y = bed(x, z) - 0.3;
  m.at(x, y, z, () => m.revolve([[rad * 1.5, -0.6], [rad * 1.08, h * 0.16], [rad * 0.82, h * 0.55], [rad * 1.12, h * 0.94], [rad * 0.85, h], [0.01, h * 0.96]], 12, { c: mixCol(colour, 0x14143a, 0.55), mat: MAT.PAINT, surf: SURF.SOFT, solid: true }, { side: 'out' }));
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rand(); limb(m, [[x + Math.cos(a) * rad * 1.3, y + 0.3, z + Math.sin(a) * rad * 1.3], [x + Math.cos(a + 0.2) * rad * 0.94, y + h * 0.4, z + Math.sin(a + 0.2) * rad * 0.94], [x + Math.cos(a + 0.45) * rad * 0.98, y + h * 0.76, z + Math.sin(a + 0.45) * rad * 0.98]], 0.11, 0.05, 4, glowing(colour, SHINE.PULSE)); }
  for (let i = 0; i < arms; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + 0.5) / arms), rr = rad * (0.15 + 0.82 * q), ox = Math.cos(a), oz = Math.sin(a), L = h * (0.4 + rand() * 0.28), lean = rad * (0.25 + 1.2 * q), bx = x + ox * rr, bz = z + oz * rr, by = y + h - 0.2;
    const pts = [[bx, by, bz], [bx + ox * lean * 0.34, by + L * 0.46, bz + oz * lean * 0.34], [bx + ox * lean * 0.8, by + L * 0.8, bz + oz * lean * 0.8], [bx + ox * lean * 1.3, by + L * (0.98 - q * 0.22), bz + oz * lean * 1.3]];
    limb(m, pts, rad * 0.18, rad * 0.065, 4, glowing(mixCol(colour, tip, q * 0.3), SHINE.SWAY), (t) => t * t * 0.7);
    blob(m, ...pts[3], rad * 0.15, rad * 0.15, rad * 0.15, glowing(tip, SHINE.SWAY), 5, 3, 0.7);
  }
}
/** A vent that sends up a column of light h metres tall. */
function vent(sc, rand, x, z, h, colour) {
  const m = sc.m, y = bed(x, z) - 0.3;
  m.at(x, y, z, () => m.revolve([[3.6, -0.6], [2.7, 0.5], [1.9, 1.5], [1.45, 1.55], [1.1, 0.7], [0.2, 0.5]], 12, { c: 0x4c3c72, mat: MAT.ROCK, surf: SURF.ROCK, solid: true }, { side: 'out' }));
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; blob(m, x + Math.cos(a) * 1.68, y + 1.58, z + Math.sin(a) * 1.68, 0.26, 0.15, 0.26, glowing(colour, SHINE.PULSE), 5, 3); }
  for (let i = 0; i < 6; i++) { const a = rand() * TAU, d = 2.8 + rand() * 1.4; crystal(m, [x + Math.cos(a) * d, y + 0.2, z + Math.sin(a) * d], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.9 + rand() * 1.6, 0.22, glowing(colour, SHINE.TWINKLE)); }
  for (const [r0, r1, k] of [[1.3, 3.0, 0.3], [0.6, 1.5, 0.42]]) sc.beam.grid(12, 8, (u, v) => { const a = u * TAU, r = lerp(r0, r1, v); return [x + Math.cos(a) * r, y + 0.9 + v * h, z + Math.sin(a) * r]; }, { c: colour, mat: MAT.PLAIN, solid: false }, { closeU: true, ao: (u, v) => k * (1 - v) * (0.5 + 0.5 * smoothstep(0, 0.12, v)) });
  sc.bubbles(x, y + 1.2, z, { n: 18, span: h, speed: 4.6, r: 0.2, colour, spread: 1.8 }); sc.halo(x, y + 2.2, z, 3.4, colour, 0.55);
  return { x: AT.x + x, z: AT.z + z, y: y + 0.6, h };
}
/** A toadstool with a lamp of a cap. */
function toadstool(m, x, y, z, h, r, colour, rand) {
  const lx = (rand() - 0.5) * h * 0.4, lz = (rand() - 0.5) * h * 0.4;
  limb(m, [[x, y - 0.3, z], [x + lx * 0.3, y + h * 0.55, z + lz * 0.3], [x + lx, y + h, z + lz]], r * 0.2, r * 0.13, 5, painted(0xc8c0ee));
  m.at(x + lx, y + h - r * 0.15, z + lz, () => { m.revolve([[r, 0], [r * 0.86, r * 0.36], [r * 0.52, r * 0.6], [0.01, r * 0.68]], 9, glowing(colour, SHINE.PULSE), { side: 'out' }); m.revolve([[r, 0], [r * 0.3, r * 0.1]], 9, glowing(mixCol(colour, 0xffffff, 0.45)), { side: 'out' }); });
}

/** A jelly for the big ones: more of everything. */
function greatJelly() {
  const s = new Shape({ gloss: 0.9, ao: 0.24, lamp: LAMP.ALWAYS, slot: 1 }), n = 18, ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n, k = y < 0.05 ? 1 + (i % 2) * 0.06 : 1; return [r * k * Math.cos(a), y, r * k * Math.sin(a)]; });
  s.with({ part: 7 }, () => s.stack([ring(0.52, -0.02), ring(0.54, 0.08), ring(0.52, 0.18), ring(0.45, 0.31), ring(0.33, 0.42), ring(0.18, 0.49), ring(0.02, 0.52)], { top: true }));
  s.with({ part: 7, ao: 0.9 }, () => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; s.at(Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16, () => s.ball(0.11, 0.08, 0.11, 6, 3)); } });
  s.with({ part: MOVE.TENTACLE, ao: 0.6 }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.cos(a) * 0.44, z = Math.sin(a) * 0.44, l = 0.9 + (i % 4) * 0.3; for (let j = 0; j < 5; j++) { const y0 = -j * l / 5, y1 = -(j + 1) * l / 5, w = 0.02 * (1 - j / 7); s.leaf([[x - w, y0, z], [x + w, y0, z], [x + w, y1, z], [x - w, y1, z]]); } } });
  s.with({ part: MOVE.TENTACLE, ao: 0.45 }, () => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12; for (let j = 0; j < 6; j++) { const y0 = -j * 0.17, y1 = -(j + 1) * 0.17, w = 0.085 * (1 - j / 7), k = Math.sin(j * 1.9) * 0.03; s.leaf([[x - w + k, y0, z], [x + w + k, y0, z], [x + w - k, y1, z], [x - w - k, y1, z]]); } } });
  return s;
}
/** Bramwell: a sea snail with a watering can. */
function snail() {
  const s = new Shape({ gloss: 0.65 }), SKIN = 0x8affc8;
  s.with({ c: SKIN }, () => { s.body([[-1.3, 0.14, 0, 0.16], [-0.7, 0.5, 0, 0.5], [0.3, 0.56, 0, 0.62], [1.0, 0.44, 0, 0.66]], { r: 0.25 }); shapeLimb(s, [[0, 0.3, 0.7], [0, 0.95, 1.05], [0, 1.55, 1.1]], 0.36, 0.3, 8); s.at(0, 1.66, 1.1, () => s.ball(0.4, 0.36, 0.38, 12, 8)); });
  for (let i = 0; i < 9; i++) { const a = i * 0.72, q = 1 - i * 0.085; s.with({ c: i % 2 ? 0xff8ac8 : 0xffe0f0 }, () => s.at(0.05 + i * 0.035, 1.32 + Math.sin(a) * 0.55 * q, -0.45 - Math.cos(a) * 0.55 * q, () => s.ball(0.42 * q + 0.12, 0.56 * q + 0.08, 0.56 * q + 0.08, 10, 7))); }
  for (const e of [-1, 1]) {
    s.with({ c: SKIN }, () => s.rod([e * 0.16, 1.9, 1.18], [e * 0.34, 2.5, 1.28], 0.055));
    s.with({ c: 0xfffdf0, lamp: LAMP.ALWAYS }, () => s.at(e * 0.34, 2.58, 1.28, () => s.ball(0.15, 0.15, 0.13, 9, 6)));
    s.with({ c: 0x101820 }, () => s.at(e * 0.33, 2.58, 1.4, () => s.ball(0.065, 0.07, 0.04, 6, 4)));
  }
  s.with({ c: 0x204838 }, () => s.rod([-0.14, 1.56, 1.47], [0.14, 1.56, 1.47], 0.025));
  s.with({ c: 0xffb030, gloss: 0.9 }, () => s.at(0.82, 0.75, 1.05, () => { s.cyl(0, 0.5, 0.26, 0.24, 12); s.rod([0, 0.3, 0.2], [0.05, 0.7, 0.72], 0.05); s.at(0.05, 0.72, 0.74, () => s.ball(0.1, 0.07, 0.07, 8, 4)); s.rod([0, 0.48, -0.2], [0, 0.72, -0.05], 0.035); s.rod([0, 0.72, -0.05], [0, 0.52, 0.14], 0.035); }));
  s.with({ c: SKIN }, () => shapeLimb(s, [[0.3, 0.9, 1.0], [0.6, 1.0, 1.15], [0.8, 1.2, 1.05]], 0.11, 0.08, 6));
  return s;
}
/** Lumen: a lantern fish of the friendly kind, who carries her own light out in front. */
function lantern() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: 0x7a5ad0 }, () => s.at(0, 1.1, -0.1, () => s.ball(0.75, 0.72, 0.95, 16, 11)));
  s.with({ c: 0xc8b0ff }, () => s.at(0, 0.88, 0.14, () => s.ball(0.6, 0.45, 0.72, 14, 8)));
  s.with({ c: 0x5a3ab0, part: 4 }, () => s.leaf([[0, 1.1, -0.95], [0, 1.7, -1.7], [0, 1.15, -1.45], [0, 0.55, -1.65]]));
  s.with({ c: 0x9a7af0, part: 9 }, () => { for (const e of [-1, 1]) s.leaf([[e * 0.7, 1.0, 0.05], [e * 1.25, 0.82, -0.3], [e * 1.12, 0.6, -0.4], [e * 0.68, 0.78, -0.2]]); });
  for (const e of [-1, 1]) { s.with({ c: 0xfff8ea, lamp: LAMP.ALWAYS }, () => s.at(e * 0.3, 1.38, 0.62, () => s.ball(0.2, 0.22, 0.14, 10, 7))); s.with({ c: 0x140c28 }, () => s.at(e * 0.31, 1.36, 0.76, () => s.ball(0.09, 0.1, 0.05, 8, 5))); }
  s.with({ c: 0x3a1858 }, () => { for (let i = -3; i <= 2; i++) s.rod([i * 0.12 + 0.06, 0.88 + (i + 0.5) ** 2 * 0.022, 0.83 - (i + 0.5) ** 2 * 0.03], [(i + 1) * 0.12 + 0.06, 0.88 + (i + 1.5) ** 2 * 0.022, 0.83 - (i + 1.5) ** 2 * 0.03], 0.028); });
  s.with({ c: 0x5a3ab0 }, () => shapeLimb(s, [[0, 1.75, 0.25], [0, 2.35, 0.55], [0, 2.4, 1.2], [0, 2.05, 1.55]], 0.07, 0.035, 6));
  s.with({ c: 0xfff2a0, lamp: LAMP.ALWAYS }, () => s.at(0, 1.9, 1.62, () => s.ball(0.24, 0.27, 0.24, 12, 8)));
  return s;
}

export const GLOW_GARDENS = definePlace({
  id: 'glow', name: 'The Glow Gardens', sub: 'Everything here grew its own night light', tag: 'Bioluminescent', kind: 'deep',
  x: AT.x, z: AT.z, r: 150, look: ['#8a4ac0', '#5affd8'], chaos: [],
  dives: [
    { id: 'glow', name: 'The Glow Gardens', desc: 'A flower as big as a house, giant anemones and jellies to bounce on', x: -4, z: -46, y: bed(-4, -46) + 19, yaw: 0 },
    { id: 'glow-vents', name: 'Glow Gardens light vents', desc: 'Swim into a column of light and ride it up', x: 34, z: -30, y: bed(34, -30) + 7, yaw: 0 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand;
    floorDisc(sc, k, k.r + 80, { rings: 34, spokes: 56, colour: (x, z) => mixCol(mixCol(0x2c2858, 0x1c4a5a, smoothstep(0.35, 0.7, noise2(x / 17, z / 17))), 0x4a2a62, smoothstep(0.55, 0.8, noise2(x / 29 + 5, z / 29))) });
    // moss that glitters, in drifts
    for (let i = 0; i < 260; i++) {
      const a = rand() * TAU, d = 4 + Math.sqrt(rand()) * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bed(x, z) + 0.12, r = 0.25 + rand() * 0.8, c = [0x35f0d0, 0xb06aff, 0xff5fb8, 0x6dff7a][Math.floor(noise2(x / 14, z / 14) * 7.9) % 4];
      m.poly(Array.from({ length: 5 }, (_, j) => { const q = j / 5 * TAU + i; return [x + Math.cos(q) * r, y + (j % 2) * 0.04, z + Math.sin(q) * r]; }), glowing(mixCol(c, 0x101028, 0.45), SHINE.TWINKLE));
    }

    // ---- the Moon Bloom, in the middle of it all
    const by = bed(0, 0) - 0.5, top = by + 17;
    limb(m, [[0, by, 0], [0.9, by + 5, 0.4], [-0.5, by + 11, -0.5], [0, top, 0]], 2.6, 1.3, 12, { c: 0x2f8a78, mat: MAT.PAINT, surf: SURF.SOFT, solid: true });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; limb(m, Array.from({ length: 9 }, (_, j) => { const t = j / 8, q = a + t * 3.4, r = lerp(2.7, 1.42, t) + Math.sin(t * Math.PI) * 0.3; return [Math.cos(q) * r + Math.sin(t * Math.PI) * 0.3, by + t * 17, Math.sin(q) * r]; }), 0.16, 0.09, 5, glowing(0x6dffc0, SHINE.PULSE)); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; limb(m, [[Math.cos(a) * 1.6, by + 0.4, Math.sin(a) * 1.6], [Math.cos(a) * 5, by + 0.9, Math.sin(a) * 5], [Math.cos(a + 0.3) * 8.5, bed(Math.cos(a + 0.3) * 8.5, Math.sin(a + 0.3) * 8.5), Math.sin(a + 0.3) * 8.5]], 1.0, 0.2, 7, { c: 0x2a6a68, mat: MAT.PAINT, surf: SURF.SOFT, solid: true }); }
    for (let i = 0; i < 9; i++) petal(m, top - 1.2, i / 9 * TAU, { rise: 4.5, flare: 9.5, width: 6.2, curl: 0.55, from: 0x1a5a62, to: 0x35b0a0, style: { c: 0, mat: MAT.PAINT, solid: false }, ao: 1 });       // the sepals
    for (let i = 0; i < 10; i++) petal(sc.glass, top - 0.4, i / 10 * TAU + 0.31, { rise: 9, flare: 8.4, width: 6.4, curl: 0.5, from: 0x7a2aa0, to: 0xff8ad8, style: { c: 0, mat: MAT.GLOW, aux: SHINE.PULSE, solid: false }, ao: 0.42 });
    for (let i = 0; i < 7; i++) petal(sc.glass, top, i / 7 * TAU, { rise: 9.6, flare: 4.6, width: 4.6, curl: 0.2, from: 0xb03a9a, to: 0xffd0f0, style: { c: 0, mat: MAT.GLOW, solid: false }, ao: 0.5 });
    blob(m, 0, top + 0.8, 0, 2.3, 1.7, 2.3, { c: 0xffd060, mat: MAT.GLOW, aux: SHINE.PULSE, solid: true, surf: SURF.SOFT }, 14, 8);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 2.0 + (i % 3) * 0.5, L = 4.2 + (i % 4) * 0.8, pts = [[Math.cos(a) * 1.6, top + 1.2, Math.sin(a) * 1.6], [Math.cos(a) * r, top + 1.2 + L * 0.55, Math.sin(a) * r], [Math.cos(a) * r * 1.35, top + 1.2 + L, Math.sin(a) * r * 1.35]]; limb(m, pts, 0.09, 0.05, 4, glowing(0xffe0a0, SHINE.SWAY), (t) => t * 0.3); blob(m, ...pts[2], 0.24, 0.3, 0.24, glowing(i % 2 ? 0xfff6b0 : 0x9ffff0, SHINE.SWAY), 6, 4, 0.3); }
    sc.halo(0, top + 2.4, 0, 6.5, 0xff90c8, 0.6); sc.halo(0, top + 9, 0, 3, 0xffe0a0, 0.5);
    sc.light(0, top + 4, 0, 0xff80c8, 26, 1.15);
    sc.gold('bloom', 0, top + 3.9, 0);
    sc.bubbles(0, top + 3, 0, { n: 14, span: 24, speed: 1.6, r: 0.16, colour: 0xffc0ec, spread: 5 });

    // ---- giant anemones round about
    for (const [x, z, h, rad, c, tip, arms] of [[-22, -18, 7.5, 2.2, 0xff4aa0, 0xffe0f0, 26], [22, -16, 5.5, 1.8, 0x30d8ff, 0xd0fff8, 22], [-28, 14, 9, 2.4, 0x8a5aff, 0xffc0ff, 28], [18, 22, 8, 2.1, 0xff8a30, 0xfff2a0, 24], [34, 6, 4.5, 1.6, 0x5aff70, 0xfffde0, 18], [-6, 34, 6.5, 2.0, 0x30e8c0, 0xffa0d8, 22], [-44, -6, 5, 1.7, 0xffd030, 0xff80b0, 16], [8, -34, 3.4, 1.3, 0xff60d0, 0xc0f8ff, 14], [-14, -34, 2.6, 1.0, 0x60b0ff, 0xffffff, 12], [44, -34, 6, 1.9, 0xc060ff, 0x90ffe8, 18], [-40, 36, 7, 2.0, 0xff5070, 0xffe8b0, 20]]) {
      anemone(sc, rand, x, z, h, rad, c, tip, arms); sc.halo(x, bed(x, z) + h + rad, z, rad * 2.2, c, 0.28);
    }
    sc.light(-22, bed(-22, -18) + 11, -18, 0xff4aa0, 18, 0.9); sc.light(18, bed(18, 22) + 12, 22, 0xffa050, 18, 0.9);

    // ---- the crystal arches
    const tall = arch(sc, rand, -3, -22, Math.PI / 2 + 0.12, 9.5, 13, [0x5ad8ff, 0x8a7aff, 0x6affd0]);
    arch(sc, rand, 33, 30, 0.5, 8, 10, [0xff6ad0, 0xc07aff, 0xff9a80]); arch(sc, rand, -34, -30, 2.3, 7, 8.5, [0xffd23f, 0x6dff7a, 0x35f0d0]);
    sc.gold('arch', tall.top[0], tall.top[1] + 3.2, tall.top[2]);
    sc.light(-3, tall.top[1] + 1, -22, 0x60c0ff, 20, 0.9);
    // loose crystals in clumps
    for (let i = 0; i < 22; i++) { const a = rand() * TAU, d = 16 + rand() * 55, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bed(x, z) - 0.3, c = [0x5ad8ff, 0xb46cff, 0x35f0d0, 0xff5fd0][i % 4]; for (let j = 0; j < 5; j++) crystal(m, [x + rand() * 2 - 1, y, z + rand() * 2 - 1], [rand() - 0.5, 1.2, rand() - 0.5], 0.8 + rand() * 2.8, 0.18 + rand() * 0.24, glowing(c, j % 2 ? SHINE.PULSE : SHINE.STEADY)); }

    // ---- the vents
    const vents = [vent(sc, rand, 34, -14, 34, 0x60ffe0), vent(sc, rand, -20, 2, 26, 0xc090ff), vent(sc, rand, 6, 46, 30, 0xff90d0), vent(sc, rand, -48, 22, 24, 0x80d0ff), vent(sc, rand, 52, 26, 28, 0xffe070)];
    sc.gold('vent', vents[0].x - AT.x, vents[0].y + vents[0].h - 2, vents[0].z - AT.z);

    // ---- toadstools, fans, ribbons and other small wonders
    const HUES = [0x35f0d0, 0xff5fd0, 0xffd23f, 0x8a7bff, 0x6dff7a, 0xff9a50];
    for (let i = 0; i < 52; i++) { const a = rand() * TAU, d = 8 + rand() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d, big = i < 6 ? 3.2 : 1; toadstool(m, x, bed(x, z), z, (0.5 + rand() * 1.6) * big, (0.3 + rand() * 0.6) * big, HUES[Math.floor(noise2(x / 11, z / 11) * 11.9) % 6], rand); }
    for (let i = 0; i < 26; i++) { const a = rand() * TAU, d = 10 + rand() * 66, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bed(x, z), h = 1.6 + rand() * 3, c = HUES[i % 6], yaw = rand() * TAU, cx = Math.cos(yaw), cz = Math.sin(yaw), P = Array.from({ length: 9 }, (_, j) => { const q = -1.2 + j * 0.3, r = h * (j % 2 ? 1 : 0.84); return [x + cx * Math.sin(q) * r, y + Math.cos(q) * r, z + cz * Math.sin(q) * r]; }); for (let j = 0; j + 1 < P.length; j++) m.poly([[x, y - 0.2, z], P[j], P[j + 1]], { c: mixCol(c, 0x201848, 0.3), mat: MAT.GLOW, aux: SHINE.PULSE + SHINE.SWAY, solid: false }, { ao: [0, 0.14, 0.14] }); }
    for (let i = 0; i < 50; i++) { const a = rand() * TAU, d = 9 + rand() * 75, x = Math.cos(a) * d, z = Math.sin(a) * d; weed(m, rand, x, bed(x, z) - 0.2, z, 3 + rand() * 6, HUES[i % 6] & 0xbfbfbf, 3, i % 3 === 0); }
    for (let i = 0; i < 32; i++) { const a = rand() * TAU, d = 30 + rand() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bed(x, z); blob(m, x, y, z, 1 + rand() * 2.6, 0.6 + rand() * 1.9, 1 + rand() * 2.4, ROCKY, 7, 4); }

    // ---- the gardener, the lamp and the dreamer
    const bx = -9, bz = -10, bY = bed(bx, bz) + 0.1;
    k.talk({ p: [bx, bY - 0.2, bz - 1.6], name: 'Bramwell', r: 4, lines: ['I water the garden. Under water. Yes, I have been told.', 'The Moon Bloom opens for anyone polite. Say hello on your way in.', 'Do not bounce on the big jellies. Actually do. They love it.', 'I planted that anemone in the spring. Which spring? The wet one.', 'A gold doughnut rolled into the flower. I am not climbing up there. I am a snail.'] });
    const brammy = sc.herd(snail(), 1, { name: 'bramwell' });
    const lx = 13, lz = -20, ly = bed(lx, lz) + 0.4;
    k.talk({ p: [lx, ly - 0.2, lz], name: 'Lumen', r: 4, lines: ['I am the night light. I am also the night.', 'The light vents go up. It is a lift with no buttons.', 'The first time I saw my own lamp I screamed for a week.', 'Up the tallest arch there is a doughnut. Do not tell the others.', 'If the jellies start dancing, just go with it.'] });
    const lumen = sc.herd(lantern(), 1, { name: 'lumen', tail: -0.95, wing: 0.9 });
    sc.light(lx, ly + 2.4, lz + 1, 0xfff0a0, 13, 1.1); const lamp = sc.halo(lx, ly + 2, lz, 1.5, 0xfff2a0, 0.8);
    const dx0 = -16, dz0 = 12, dy0 = bed(dx0, dz0) + 7.5;
    k.talk({ p: [dx0, dy0 - 3.4, dz0], name: 'The Dreaming Jelly', r: 6, lines: ['Shh. I am dreaming you. Wake me and you will vanish.', 'In my dream you are wearing a very small hat.', 'The flowers hum in C. Nobody else agrees on the key.', 'Ride the light. Bounce the soft ones. Forget your errands.'] });

    // ---- jellies: a few enormous, a lot of little ones
    const great = sc.herd(greatJelly(), 6, { name: 'great-jelly', glass: true, hip: 0 });
    const GREAT = [[-16, 12, 7.5, 7, 0, 0x9ab0ff], [20, -2, 14, 8.5, 9, 0xff8ad8], [-36, -20, 18, 7, 7, 0x70f0e0], [10, 30, 16, 9, 10, 0xc090ff], [-34, -44, 10, 6, 6, 0xffb070], [40, 18, 22, 8, 11, 0x80d8ff]].map(([x, z, up, s, roam, c], i) => ({ x, z, y: bed(x, z) + up, s, roam, c, a: i * 1.7, wx: AT.x + x, wz: AT.z + z, wy: bed(x, z) + up, flash: 0, halo: sc.halo(x, bed(x, z) + up + s * 0.3, z, s * 0.75, c, 0.24) }));
    const small = sc.herd(jellyShape(), 24, { name: 'glow-jellies', glass: true, hip: 0 });
    const SMALL = Array.from({ length: 24 }, (_, i) => { const a = rand() * TAU, d = 6 + rand() * 55, x = Math.cos(a) * d, z = Math.sin(a) * d; return { x, z, y: bed(x, z) + 4 + rand() * 30, s: 0.6 + rand() * 1.5, a: rand() * TAU, c: HUES[i % 6] }; });
    // ---- fish with their lights on
    const shoal = school(rand, 22, AT.x, top + 5, AT.z, { r: [10, 17], tall: 8, w: [0.18, 0.28], tints: [0x5affd8, 0xff7ad8, 0xffe070], scale: [0.5, 0.9] })
      .concat(school(rand, 14, AT.x - 26, bed(-26, 12) + 14, AT.z + 12, { r: [4, 9], tall: 5, w: [0.25, 0.4], tints: [0x80c8ff, 0xc890ff], way: -1, scale: [0.4, 0.7] }))
      .concat(school(rand, 12, AT.x + 22, bed(22, -18) + 10, AT.z - 18, { r: [4, 8], tall: 4, w: [0.25, 0.4], tints: [0xffa050, 0xffe070], scale: [0.4, 0.7] }));
    const fish = sc.herd(fishShape(), shoal.length, { name: 'glow-fish', tail: -0.3 });
    sc.plankton(220, 80, 1, 36, [0x9fffe8, 0xffa8e8, 0xffe890, 0xb8a0ff]);

    let clock = 0;
    sc.onLife((dt, t, c) => {
      clock = t;
      GREAT.forEach((q, i) => {
        const x = q.x + Math.sin(t * 0.05 + q.a) * q.roam, z = q.z + Math.cos(t * 0.043 + q.a) * q.roam, y = q.y + Math.sin(t * 0.17 + q.a * 2) * (q.roam ? 2.4 : 0.4);
        q.wx = AT.x + x; q.wz = AT.z + z; q.wy = y; q.flash = Math.max(0, q.flash - dt * 2);
        great.set(i, q.wx, y, q.wz, q.a + t * 0.05, { scale: q.s * (1 + q.flash * 0.12), rate: 1.25, phase: q.a, tint: q.flash > 0.1 ? 0xffffff : q.c }); sc.sprites.move(q.halo, q.wx, y + q.s * 0.3, q.wz); sc.sprites.power(q.halo, 0.24 + q.flash * 0.8);
      });
      great.flush(GREAT.length);
      SMALL.forEach((q, i) => small.set(i, AT.x + q.x + Math.sin(t * 0.11 + q.a) * 4, q.y + Math.sin(t * 0.4 + q.a) * 2, AT.z + q.z + Math.cos(t * 0.09 + q.a) * 4, q.a, { scale: q.s, rate: 2.6, phase: q.a * 2, tint: q.c })); small.flush(SMALL.length);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
      brammy.set(0, AT.x + bx, bY, AT.z + bz, face(k, c, bx, bz), { rate: 1.1, amp: 0.6 }); brammy.flush(1);
      const bob = Math.sin(t * 1.1) * 0.25, yaw = face(k, c, lx, lz); lumen.set(0, AT.x + lx, ly + bob, AT.z + lz, yaw, { rate: 4, amp: 0.7 }); lumen.flush(1);
      sc.sprites.move(lamp, AT.x + lx + Math.sin(yaw) * 1.62, ly + bob + 1.9, AT.z + lz + Math.cos(yaw) * 1.62);
    });
    // the vents lift whoever swims into them; the big jellies are trampolines
    let boing = 0;
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; if (!sk.foot?.swim) return;
      for (const v of vents) if (Math.hypot(p[0] - v.x, p[2] - v.z) < 3 && p[1] > v.y - 0.5 && p[1] < v.y + v.h - 3 && sk.v[1] < 6.5) sk.v[1] += 30 * dt;
      boing -= dt;
      for (const q of GREAT) {
        const top = q.wy + q.s * 0.5; if (boing > 0 || Math.hypot(p[0] - q.wx, p[2] - q.wz) > q.s * 0.45 || p[1] > top + 0.9 || p[1] < top - 1.6) continue;
        boing = 0.7; q.flash = 1; sk.v[1] = 19; const a = Math.atan2(p[0] - q.wx, p[2] - q.wz); sk.v[0] += Math.sin(a) * 2.5; sk.v[2] += Math.cos(a) * 2.5; c.sound?.('boing', { speed: 14 });
      }
    });
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
const hue = (h) => { const f = (n) => { const q = (n + h * 6) % 6; return Math.round(255 * (1 - 0.72 * Math.max(0, Math.min(q, 4 - q, 1)))); }; return f(5) << 16 | f(3) << 8 | f(1); };
defineChaos({
  id: 'jellyrave', title: 'Jelly rave', sub: 'They heard you can dance', secs: 22, where: ['glow'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p; e.J ||= Array.from({ length: 30 }, (_, i) => ({ a: i * 2.4, h: (i % 10) * 0.75 - 2.6, r: 5 + (i % 5) * 1.3, w: (i % 2 ? 1 : -1) * (0.7 + (i % 3) * 0.35), s: 0.7 + (i % 4) * 0.22 }));
    const herd = troubleHerd(c, 'rave', jellyShape, 30, { glass: true, hip: 0 }), k = smoothstep(0, 4, e.t), gone = smoothstep(e.secs - 3, e.secs, e.t), beat = Math.max(0, Math.sin(e.t * Math.PI * 3.6)) ** 3;
    e.cool = (e.cool || 0) - dt; e.pick ??= 0; e.next = (e.next ?? 4) - dt; if (e.next <= 0) { e.next = 2.2; e.pick = Math.floor(c.rand() * e.J.length); e.lunge = 0; }
    e.lunge = Math.min(2.4, (e.lunge || 0) + dt); e.said = (e.said || 0) - dt;
    const cam = c.game?.r?.camera?.position, ax = cam ? cam.x : p[0], ay = cam ? cam.y : p[1] + 4, az = cam ? cam.z : p[2] - 8, bx = p[0] - ax, by = p[1] + 1 - ay, bz = p[2] - az, bb = bx * bx + by * by + bz * bz || 1;
    e.J.forEach((q, i) => {
      const a = q.a + e.t * q.w, near = i === e.pick && e.t > 4 ? 1 - Math.sin(Math.PI * Math.min(1, e.lunge / 1.8)) : 1, R = lerp(26, q.r * near * (1 + beat * 0.18), k) + gone * 30;
      let x = p[0] + Math.cos(a) * R, z = p[2] + Math.sin(a) * R, y = p[1] + 0.6 + q.h * near + Math.sin(e.t * 2.6 + q.a) * 0.9 * near;
      // nobody dances between the camera and the diver: they part round that line
      const u = Math.max(0, Math.min(0.9, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / bb)), ox = x - ax - bx * u, oy = y - ay - by * u, oz = z - az - bz * u, od = Math.hypot(ox, oy, oz) || 0.01, room = 3.4 - u * 1.6 + q.s * 0.6;
      if (od < room) { const push = (room - od) / od; x += ox * push; y += oy * push; z += oz * push; }
      herd.set(i, x, y, z, a, { scale: q.s * (1 + beat * 0.3), rate: 11.3, phase: q.a * 0.2, tint: hue((e.t * 0.22 + q.a * 0.13) % 1) });
      const d = Math.hypot(p[0] - x, p[1] + 0.8 - y, p[2] - z);
      if (e.cool <= 0 && d < 1.4 && sk.foot?.swim && gone === 0) { e.cool = 1; const n = d || 1; sk.v[0] += (p[0] - x) / n * 6; sk.v[1] += 4; sk.v[2] += (p[2] - z) / n * 6; c.sound('boing', { speed: 10 + c.rand() * 12 }); c.shake(0.2); if (e.said <= 0) { e.said = 4; c.toast(['Boop.', 'Feel the bloop.', 'Jelly hug!', 'Dance with us.'][Math.floor(c.rand() * 4)], 'wave'); } }
    });
    herd.flush(e.J.length);
  },
  end() {},
});
