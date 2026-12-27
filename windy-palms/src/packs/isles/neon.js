// Arcade Key: a synthwave skate city on a dark grid. A corkscrew drop off the Spire runs straight into a loop; past it a
// laser moat to jump, a mega vert ramp, three giant arcade cabinets with original games, holograms and robot skaters.
import { definePlace } from '../registry.js';
import { Herd, Shape, PART } from '../herd.js';
import { frames, resample, circle, mixCol } from '../../world/kit.js';
import { MAT, SURF } from '../../world/materials.js';
import { palm } from '../../world/props.js';
import { board } from '../../world/rail.js';
import { ink, inkWidth } from '../../life/letters.js';
import { TAU, clamp, clamp01, lerp, smoothstep, rng } from '../../core/math.js';
import { Mesh, MeshBasicMaterial, BufferGeometry, Float32BufferAttribute, AdditiveBlending, DoubleSide, IcosahedronGeometry } from '../../../vendor/three.min.js';

const PINK = 0xff3fae, CYAN = 0x35ecff, VIOLET = 0x8a4bff, YELLOW = 0xffd23f, ORANGE = 0xff8a3c, LIME = 0xa8ff4a, WHITE = 0xf2eeff;
const NIGHT = 0x1b1442, DARK = 0x130e30, RAMP = 0x3a2478, RAMP2 = 0x2b1a5e, DECKC = 0x4a3790;
const glow = (c, aux = 0) => ({ c, mat: MAT.GLOW, solid: false, aux });
const ramp = { c: RAMP, mat: MAT.PAINT }, decks = { c: DECKC, mat: MAT.CONCRETE }, sides = { c: DARK, mat: MAT.PAINT };

// ---- the Spire and the corkscrew round it
const TX = 0, TZ = -118, RH = 18;                         // the tower, and the radius of the run round it
const GY = 1, DECK = 55.8, FLOOR = 54;                    // street level; the deck on top; where the chute levels off before falling
const APP = 18, SWEEP = TAU * 1.25, HEL = RH * SWEEP, OUT = 22, LEN = APP + HEL + OUT;
/** Where the chute is after s metres of plan view: west off the deck, one and a quarter turns round the tower, then south. */
function plan(s) {
  if (s <= APP) return [TX + APP - s, TZ - RH];
  if (s <= APP + HEL) { const f = Math.PI * 1.5 - (s - APP) / RH; return [TX + RH * Math.cos(f), TZ + RH * Math.sin(f)]; }
  return [TX - RH, TZ + (s - APP - HEL)];
}
/** Its height: a gentle roll off the deck, a long steady fall, and a soft landing at street level. */
const DROP = (() => {
  const n = 800, K = new Float64Array(n + 1), slope = (s) => smoothstep(12, 30, s) * (1 - smoothstep(APP + HEL - 14, APP + HEL + 12, s));
  for (let i = 1; i <= n; i++) K[i] = K[i - 1] + slope((i - 0.5) * LEN / n) * LEN / n;
  return (s) => { const u = clamp(s / LEN * n, 0, n), i = Math.min(n - 1, Math.floor(u)), k = lerp(K[i], K[i + 1], u - i) / K[n]; return DECK - (DECK - FLOOR) * smoothstep(0, 10, s) - (FLOOR - GY - 0.03) * k; };
})();
const towerR = (y) => lerp(7.2, 5.6, clamp01((y - GY) / (DECK - GY)));
/** After a bounce off one of these pads ([x, y, z, r, most], local) the rider floats down, so a big bounce never ends in a crash.
 *  most: the fastest they may still drift sideways, so that the pad throws them up, not off into the scenery. */
function floatDown(k, pads) {
  let floating = false;
  k.onStep((dt, c) => {
    const sk = c.sk;
    if (sk.mode !== 'air') { floating = false; return; }
    if (!floating) {
      const pad = sk.v[1] > 8 && pads.find(([x, y, z, r]) => Math.abs(sk.p[1] - y) < 2.5 && Math.hypot(sk.p[0] - k.x - x, sk.p[2] - k.z - z) < r + 1);
      const side = pad ? Math.hypot(sk.v[0], sk.v[2]) : 0;
      if (pad && pad[4] && side > pad[4]) { sk.v[0] *= pad[4] / side; sk.v[2] *= pad[4] / side; }
      floating = !!pad;
    } else if (sk.v[1] < -9) sk.v[1] = -9;
  });
}

/** A neon rail you can grind: a glowing bar on slim posts. */
function neonRail(b, pts, c, ground = () => GY) {
  b.tube(pts.map((p) => [p[0], p[1] - 0.07, p[2]]), 0.075, glow(c), { seg: 6 });
  for (const p of resample(pts, 2.6)) { const g = ground(p[0], p[2]); if (p[1] - g > 0.15) b.cyl(p[0], g, p[2], 0.05, p[1] - 0.1, 0.05, 6, { c: 0x7b6fb0, mat: MAT.METAL, solid: false }, { cap: false }); }
  b.edge(pts, { kind: 'rail' });
}
/** A dark ledge with lit edges, along +Z from the local origin. */
function neonLedge(b, len, c, w = 1.1, h = 0.45) {
  b.ledge({ w, h, len, style: { c: 0x241a58, mat: MAT.CONCRETE }, trim: null });
  for (const x of [-w / 2, w / 2]) b.box(x - 0.045, h - 0.09, 0.02, x + 0.045, h + 0.006, len - 0.02, glow(c), { faces: 'xXYzZ' });
}
/** A glowing chevron lying flat, pointing towards +Z. */
function chevron(b, x, y, z, w, c, yaw = 0) {
  b.at(x, y, z, yaw, () => {
    for (const s of [-1, 1]) b.leaf([[0, 0, 0.7], [s * w / 2, 0, -0.5], [s * w / 2, 0, 0.1], [0, 0, 1.3]], glow(c));
  });
}
/** A pointed mountain, wire-framed in light, as the old arcade skylines had them. */
function mountain(b, x, y, z, r, h, c, seed) {
  const R = rng(seed), n = 5 + Math.floor(R() * 2), a0 = R() * TAU, base = Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU, k = 0.8 + R() * 0.4; return [x + Math.cos(a) * r * k, y - 0.4, z + Math.sin(a) * r * k]; }), top = [x + (R() - 0.5) * r * 0.3, y + h, z + (R() - 0.5) * r * 0.3];
  for (let i = 0; i < n; i++) {
    const p = base[i], q = base[(i + 1) % n], mx = (p[0] + q[0]) / 2 - x, mz = (p[2] + q[2]) / 2 - z, out = (top[1] - y) / r, l = Math.hypot(mx, mz) || 1;
    const nx = mx / l * out, nz = mz / l * out, m = Math.hypot(nx, 1, nz);
    const ids = [p, q, top].map((v) => b.vert(v[0], v[1], v[2], nx / m, 1 / m, nz / m, v[0], v[2], b._s({ c: i % 2 ? 0x221652 : 0x1a1042, mat: MAT.PLAIN })));
    b.tri(ids[0], ids[1], ids[2], b._s({ c: 0x1a1042, mat: MAT.PLAIN }));
    b.tube([p, top], 0.14, glow(c), { seg: 3, caps: false });
  }
}

// ---- arcade cabinets, each with a game nobody else has ever made
const ART = {
  snail: { p: { '.': 0, k: 0x0d0a26, y: YELLOW, o: ORANGE, g: LIME, w: WHITE, r: 0xff4060, c: CYAN }, rows: [
    '.........cc.....', '.........cc.....', '.oooo...g.g.....', 'oyyyyo..g.g.....', 'oyooyyo..gg.....', 'oyoyoyo..ggg....', 'oyoyyyo.ggwgg...', 'oyoooyogggkgg...', 'rroyyyyogggggg..', 'rr.oooogggggggg.'] },
  moth: { p: { '.': 0, w: WHITE, v: 0xb48cff, y: YELLOW, o: ORANGE, c: CYAN }, rows: [
    '....y......y....', '.....y....y.....', '.vv...yy....vv..', 'vwwv..yy...vwwv.', 'vwwwv.yy..vwwwv.', 'vvwwwvyyvwwwvv..', '.vvvwwyywwvvv...', '...vvyyyyvv.....', '.....oooo.......', '......oo........'] },
  cat: { p: { '.': 0, o: ORANGE, k: 0x0d0a26, w: WHITE, p: PINK, b: CYAN }, rows: [
    'o..o.....b.b.b..', 'oooo....bbbbb...', 'okok.....bbb....', 'oopo......b.....', 'oooooooooo......', '.oooooooooo...oo', '.oooooooooooooo.', '.o.o.....o.o....', 'ww.ww...ww.ww...'] },
};
function screen(b, art, x0, y0, w, h, z) {
  const rows = art.rows, cols = rows[0].length, px = Math.min(w / cols, h / rows.length), ox = x0 + (w - cols * px) / 2, oy = y0 + (h + rows.length * px) / 2;
  rows.forEach((line, r) => { let c = 0; while (c < line.length) { const k = line[c]; let n = 1; while (line[c + n] === k) n++; if (art.p[k]) b.quad([ox + c * px, oy - (r + 1) * px, z], [ox + (c + n) * px, oy - (r + 1) * px, z], [ox + (c + n) * px, oy - r * px, z], [ox + c * px, oy - r * px, z], glow(art.p[k], 80)); c += n; } });
}
function words(b, text, cx, y, px, z, c) {
  const w = inkWidth(text) * px;
  ink(text, (u0, u1, v0, v1) => b.quad([cx - w / 2 + u0 * px, y - v1 * px, z], [cx - w / 2 + u1 * px, y - v1 * px, z], [cx - w / 2 + u1 * px, y - v0 * px, z], [cx - w / 2 + u0 * px, y - v0 * px, z], glow(c, 60)));
}
/** A cabinet as tall as a house facing +Z, with its control shelf, joystick and buttons. */
function cabinet(b, title, art, accent) {
  const body = { c: 0x1c1344, mat: MAT.PAINT }, side = { c: accent, mat: MAT.PAINT }, steel = { c: 0xcfd3e6, mat: MAT.METAL };
  b.box(-3.6, 0, -4.2, 3.6, 3, 0, body, { faces: 'xXzZ' });                                       // the base
  b.box(-3.6, 3, -4.2, 3.6, 10.8, -1.05, body, { faces: 'xXYzZ' });                               // the back of the screen recess
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -4.05 : 3.6, x1 = s < 0 ? -3.6 : 4.05;
    b.box(x0, 0, -4.4, x1, 11.3, 0.25, side, { faces: 'xXYzZ' });
    for (const z of [0.27]) b.box(x0 + 0.17, 0.15, z - 0.02, x1 - 0.17, 11.15, z, glow(s < 0 ? PINK : CYAN), { faces: 'Z' });
  }
  // the control shelf, sloping towards the player, a joystick and three fat buttons
  b.quad([-3.6, 3.05, 1.55], [3.6, 3.05, 1.55], [3.6, 3.75, -1.05], [-3.6, 3.75, -1.05], { c: 0x2a1d66, mat: MAT.PAINT });
  b.quad([-3.6, 2.55, 1.55], [3.6, 2.55, 1.55], [3.6, 3.05, 1.55], [-3.6, 3.05, 1.55], side);
  b.quad([3.6, 2.55, 0], [3.6, 2.55, 1.55], [-3.6, 2.55, 1.55], [-3.6, 2.55, 0], body);
  for (const s of [-1, 1]) b.poly(s < 0 ? [[-3.6, 2.55, 0], [-3.6, 3.75, -1.05], [-3.6, 3.05, 1.55], [-3.6, 2.55, 1.55]].reverse() : [[3.6, 2.55, 0], [3.6, 3.75, -1.05], [3.6, 3.05, 1.55], [3.6, 2.55, 1.55]], side);
  b.cyl(-1.9, 3.2, 0.4, 0.14, 4.15, 0.11, 8, { ...steel, solid: false });
  b.at(-1.9, 4.35, 0.4, () => b.revolve([[0, -0.36], [0.27, -0.25], [0.36, 0], [0.27, 0.25], [0, 0.36]], 12, { c: 0xff3050, mat: MAT.PAINT, solid: false }, { side: 'out' }));
  [[0.2, PINK], [1.35, YELLOW], [2.5, CYAN]].forEach(([x, c]) => { b.cyl(x, 3.34, 0.25, 0.46, 3.5, 0.42, 14, glow(c, 30), { cap: true }); });
  // the coin door
  b.box(-0.9, 0.5, 0.01, 0.9, 1.9, 0.06, { c: 0x0d0a22, mat: MAT.METAL, solid: false }, { faces: 'ZxXY' });
  for (const x of [-0.45, 0.45]) b.box(x - 0.09, 1.05, 0.07, x + 0.09, 1.55, 0.08, glow(ORANGE), { faces: 'Z' });
  // the screen
  b.quad([-3.2, 4.0, -1.03], [3.2, 4.0, -1.03], [3.2, 8.75, -1.03], [-3.2, 8.75, -1.03], glow(0x10183c, 150));
  screen(b, art, -3.0, 4.15, 6, 4.45, -1.0);
  for (const [x0, y0, x1, y1] of [[-3.6, 3.75, -3.2, 8.95], [3.2, 3.75, 3.6, 8.95], [-3.2, 8.75, 3.2, 8.95], [-3.2, 3.75, 3.2, 4.0]]) b.box(x0, y0, -1.05, x1, y1, -0.6, { c: 0x0d0a22, mat: MAT.PAINT, solid: false }, { faces: 'xXYZy' });
  // the marquee
  b.box(-3.6, 8.95, -1.05, 3.6, 10.8, 0.15, { c: 0x120d30, mat: MAT.PAINT, solid: false }, { faces: 'xXYZy' });
  b.quad([-3.45, 9.1, 0.17], [3.45, 9.1, 0.17], [3.45, 10.65, 0.17], [-3.45, 10.65, 0.17], glow(accent, 110));
  words(b, title, 0, 10.32, Math.min(0.12, 6.4 / inkWidth(title)), 0.2, WHITE);
  b.box(-4.1, 11.3, -4.45, 4.1, 11.5, 0.3, { c: accent, mat: MAT.PAINT }, { faces: 'xXYzZ' });
}
/** A giant arcade button set in the floor: land on it and up you go. */
function button(b, x, z, c) {
  b.cyl(x, GY - 0.2, z, 2.25, GY + 0.1, 2.25, 22, { c: 0x2b2545, mat: MAT.METAL });
  b.cyl(x, GY + 0.1, z, 1.85, GY + 0.27, 1.6, 22, glow(c, 90));
}

// ---- creatures: robot skaters on boards, and Tokki who minds the cabinets
function robot() {
  const s = new Shape({ gloss: 0.75, c: 0x9aa6c8 }), lit = { c: 0x35ecff, lamp: 6 };
  s.with({ c: 0x1d1336, gloss: 0.4 }, () => s.box(-0.2, 0.09, -0.66, 0.2, 0.15, 0.66));
  for (const z of [-0.42, 0.42]) s.with({ c: 0x151028 }, () => { s.box(-0.23, 0, z - 0.09, -0.13, 0.09, z + 0.09); s.box(0.13, 0, z - 0.09, 0.23, 0.09, z + 0.09); });
  s.with({ ...lit, c: 0xff3fae }, () => s.box(-0.19, 0.075, -0.55, 0.19, 0.088, 0.55));
  for (const [x, z, part] of [[-0.14, -0.3, PART.LEG_A], [0.14, 0.3, PART.LEG_B]]) s.with({ part }, () => { s.box(x - 0.08, 0.15, z - 0.08, x + 0.08, 0.85, z + 0.08); s.with({ c: 0x3c2f66 }, () => s.box(x - 0.11, 0.15, z - 0.14, x + 0.11, 0.27, z + 0.14)); });
  s.with({ slot: 1 }, () => s.body([[-0.24, 0.3, 0.82, 1.45, 0.26], [0.24, 0.3, 0.82, 1.45, 0.26]], { r: 0.1 }));
  s.with(lit, () => s.box(-0.1, 1.1, 0.243, 0.1, 1.28, 0.25));
  for (const x of [-0.42, 0.42]) { s.box(x - 0.07, 0.95, -0.07, x + 0.07, 1.4, 0.07); s.with({ c: 0x3c2f66 }, () => s.at(x, 0.9, 0, () => s.ball(0.11, 0.11, 0.11, 8, 4))); }
  s.with({ part: PART.HEAD }, () => s.at(0, 1.68, 0.02, () => {
    s.body([[-0.2, 0.25, -0.18, 0.2, 0.2], [0.2, 0.25, -0.18, 0.2, 0.2]], { r: 0.09 });
    s.with(lit, () => { s.box(-0.17, -0.04, 0.2, 0.17, 0.07, 0.215); });
    s.with({ c: 0x151028 }, () => { s.box(-0.02, 0.2, -0.02, 0.02, 0.44, 0.02); });
    s.with({ c: 0xffd23f, lamp: 6 }, () => s.at(0, 0.48, 0, () => s.ball(0.07, 0.07, 0.07, 8, 4)));
  }));
  return s;
}
function tokki() {
  const s = new Shape({ gloss: 0.8, c: 0xd9ddf5 }), lit = { c: 0x35ecff, lamp: 6 };
  s.at(0, 0, 0, () => s.cyl(0, 0.24, 0.55, 0.5, 14));
  s.with({ c: 0x2a2050 }, () => s.cyl(0.24, 0.34, 0.42, 0.4, 14));
  s.body([[-0.34, 0.42, 0.34, 1.55, 0.34], [0.34, 0.42, 0.34, 1.55, 0.34]], { r: 0.18 });
  s.with({ c: 0x1b1340 }, () => s.box(-0.26, 0.78, 0.335, 0.26, 1.28, 0.35));
  s.with({ c: 0xff3fae, lamp: 6 }, () => { s.box(-0.18, 1.08, 0.351, -0.06, 1.2, 0.36); s.box(0.06, 1.08, 0.351, 0.18, 1.2, 0.36); s.box(-0.18, 0.88, 0.351, 0.18, 0.94, 0.36); });
  for (const x of [-0.56, 0.56]) s.with({ part: x < 0 ? PART.LEG_A : PART.LEG_B }, () => { s.box(x - 0.07, 0.72, -0.07, x + 0.07, 1.3, 0.07); s.with({ c: 0xffd23f }, () => s.at(x, 0.66, 0, () => s.ball(0.12, 0.14, 0.12, 8, 5))); });
  s.with({ part: PART.HEAD }, () => s.at(0, 1.98, 0.02, () => {
    s.body([[-0.3, 0.4, -0.32, 0.34, 0.34], [0.3, 0.4, -0.32, 0.34, 0.34]], { r: 0.14 });
    s.with({ c: 0x120c30 }, () => s.box(-0.3, -0.18, 0.3, 0.3, 0.22, 0.31));
    s.with(lit, () => { s.box(-0.2, 0.02, 0.311, -0.08, 0.14, 0.32); s.box(0.08, 0.02, 0.311, 0.2, 0.14, 0.32); s.box(-0.12, -0.11, 0.311, 0.12, -0.06, 0.32); });
    for (const x of [-0.22, 0.22]) s.with({ c: 0xd9ddf5 }, () => s.at(x, 0.62, -0.05, { roll: -x }, () => s.ball(0.07, 0.3, 0.07, 8, 5)));
  }));
  return s;
}

// ---- holograms: glowing wireframes you can see through
function beams(edges, r) {
  const pos = [], idx = [];
  for (const [a, c] of edges) {
    let dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let ux = -dz, uy = 0, uz = dx; if (Math.hypot(ux, uz) < 1e-3) { ux = 1; uz = 0; } const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, base = pos.length / 3;
    for (const p of [a, c]) for (const [s, t] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) pos.push(p[0] + (ux * s + vx * t) * r, p[1] + (uy * s + vy * t) * r, p[2] + (uz * s + vz * t) * r);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; idx.push(base + k, base + j, base + 4 + j, base + k, base + 4 + j, base + 4 + k); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
function holo(edges, r, c, opacity = 0.75) {
  const m = new Mesh(beams(edges, r), new MeshBasicMaterial({ color: c, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  m.renderOrder = 8; return m;
}
const loopOf = (n, f) => Array.from({ length: n }, (_, i) => [f(i / n * TAU), f((i + 1) / n * TAU)]);
function planetEdges(R) {
  const g = new IcosahedronGeometry(R, 0), P = g.attributes.position.array, seen = new Set(), E = [];
  for (let i = 0; i < P.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const p = [P[i + a], P[i + a + 1], P[i + a + 2]], q = [P[i + b], P[i + b + 1], P[i + b + 2]], k = [p, q].map((v) => v.map((x) => x.toFixed(2)).join()).sort().join('|'); if (!seen.has(k)) { seen.add(k); E.push([p, q]); } }
  g.dispose(); E.push(...loopOf(36, (a) => [Math.cos(a) * R * 1.75, Math.sin(a) * R * 0.34, Math.sin(a) * R * 1.75]));
  return E;
}
function fishEdges(L) {
  const E = [];
  for (const [z, ry] of [[0.3, 0.9], [-0.15, 1], [-0.55, 0.66]]) E.push(...loopOf(10, (a) => [Math.cos(a) * L * 0.16 * ry, Math.sin(a) * L * 0.24 * ry, z * L]));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), P = [[0, 0, 0.55], [c * 0.144, s * 0.216, 0.3], [c * 0.16, s * 0.24, -0.15], [c * 0.105, s * 0.158, -0.55], [0, 0, -0.8]].map(([x, y, z]) => [x * L, y * L, z * L]); for (let i = 0; i + 1 < P.length; i++) E.push([P[i], P[i + 1]]); }
  const t = [[0, 0, -0.8], [0, 0.32, -1.12], [0, 0, -0.98], [0, -0.32, -1.12], [0, 0, -0.8]].map(([x, y, z]) => [x * L, y * L, z * L]); for (let i = 0; i + 1 < t.length; i++) E.push([t[i], t[i + 1]]);
  for (const x of [-0.13, 0.13]) E.push([[x * L, 0.09 * L, 0.36 * L], [x * L, 0.13 * L, 0.36 * L]]);
  return E;
}
const octa = (r) => { const V = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]], T = [0, r * 1.5, 0], B = [0, -r * 1.5, 0]; return V.flatMap((v, i) => [[v, V[(i + 1) % 4]], [v, T], [v, B]]); };
function starEdges(R) {
  const P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? R * 0.45 : R; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), E = [];
  P.forEach((p, i) => { E.push([p, P[(i + 1) % 10]]); if (i % 2 === 0) E.push([p, [0, 0, R * 0.3]], [p, [0, 0, -R * 0.3]]); });
  return E;
}

/** A dark tower block edged in light, its windows coming on at dusk. */
function block(b, x, y, z, w, d, h, c, mat, yaw = 0) {
  b.at(x, y, z, yaw, () => {
    const x1 = w / 2, z1 = d / 2;
    b.box(-x1, -1, -z1, x1, h, z1, { c: mat === MAT.GLASS ? 0x34286e : 0x2a2060, mat }, { faces: 'xXzZ' });
    b.box(-x1, h, -z1, x1, h + 0.3, z1, { c: DARK, mat: MAT.PAINT }, { faces: 'xXYzZ' });
    for (const [px, pz] of [[-x1, -z1], [x1, -z1], [x1, z1], [-x1, z1]]) b.tube([[px, 0, pz], [px, h + 0.3, pz]], 0.13, glow(c), { seg: 3, caps: false });
    b.tube([[-x1, h + 0.34, -z1], [x1, h + 0.34, -z1], [x1, h + 0.34, z1], [-x1, h + 0.34, z1], [-x1, h + 0.34, -z1]], 0.14, glow(c), { seg: 3, caps: false });
    if (h > 18) { b.cyl(0, h + 0.3, 0, 0.12, h + 5, 0.06, 5, { c: 0x7b6fb0, mat: MAT.METAL, solid: false }, { cap: false }); b.glow({ p: [0, h + 5.2, 0], c: 0xff3050, r: 0.8, pool: 0 }); }
  });
}
/** [direction from the middle in degrees, metres out, width, depth, height] */
const BLOCKS = [[186, 172, 13, 11, 26], [199, 160, 9, 9, 16], [210, 178, 12, 12, 34], [226, 176, 10, 14, 22], [236, 190, 15, 10, 14], [253, 200, 11, 11, 30], [281, 182, 14, 12, 18], [303, 165, 10, 10, 28], [318, 176, 12, 9, 13], [351, 168, 9, 12, 21], [8, 180, 13, 13, 32], [22, 166, 10, 9, 15], [38, 190, 12, 12, 24], [147, 172, 11, 11, 20], [163, 160, 9, 9, 12]];
const RING = 146;                                                   // the speed ring that goes right round the city

/** The huge striped sunset that stands in the sea off the south shore. */
function sunset(b, x, y, z, R) {
  const bands = 13;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands, gap = 0.5 * Math.pow(1 - t0, 1.6), y0 = R * (t0 + (t1 - t0) * gap), y1 = R * t1;
    const w0 = Math.sqrt(Math.max(0, R * R - y0 * y0)), w1 = Math.sqrt(Math.max(0, R * R - y1 * y1)), c = mixCol(0xff2a8a, 0xffd23f, smoothstep(0, 1, (t0 + t1) / 2));
    b.leaf([[x - w0, y + y0, z], [x + w0, y + y0, z], [x + w1, y + y1, z], [x - w1, y + y1, z]], glow(c, 110));
  }
}
const MOUNTAINS = [[200, 20, 22], [221, 24, 34], [243, 17, 24], [266, 26, 40], [291, 19, 28], [316, 22, 30], [343, 18, 22], [10, 16, 20], [128, 15, 18], [155, 18, 24]];

export const NEON = definePlace({
  id: 'neon', name: 'Arcade Key', sub: 'Insert coin, then insert skateboard', tag: 'Neon nights', kind: 'island',
  look: ['#3b1d7a', '#ff4fc3'], chaos: ['rocket', 'moon'],
  chart(g, S, disc) {
    disc(S.x, S.z, 150, '#241759');
    g.strokeStyle = '#35ecff'; g.lineWidth = 9; g.beginPath(); g.moveTo(S.x - 14, S.z - 60); g.lineTo(S.x - 14, S.z + 130); g.moveTo(S.x + 26, S.z + 20); g.lineTo(S.x + 50, S.z + 20); g.stroke();
    g.strokeStyle = '#ff3fae'; g.beginPath(); g.arc(S.x + TX, S.z + TZ, RH, 0, TAU); g.stroke(); disc(S.x + TX, S.z + TZ, 7, '#ffd23f');
    for (const z of [-8, 20, 48]) disc(S.x - 62, S.z + z, 8, '#8a4bff');
    disc(S.x, S.z + 262, 30, '#ff8a3c');
  },
  spawns: [
    { id: 'neon-spire', name: 'The Spire', desc: 'A corkscrew drop straight into a loop. Push off and hold on', p: [TX + 26, DECK, TZ - RH], yaw: 270 },
    { id: 'neon-plaza', name: 'Neon Boulevard', desc: 'Rails, funboxes, stairs and a jump into the sunset', p: [-14, GY + 0.05, 40], yaw: 0 },
    { id: 'neon-vert', name: 'Mega Vert', desc: 'Drop in off the deck and go for the moon', p: [48.6, GY + 4.45, 20], yaw: 270 },
  ],
  land: () => ({ height: () => GY - 0.04, blend: [10, 34], colour: (x, y, z, ny) => (ny < 0.8 ? 0x231650 : NIGHT), sand: 0x6b4a8c, mat: MAT.PLAIN, surf: SURF.CONCRETE }),
  far(b, k) {
    b.cyl(TX, -0.5, TZ, 7.2, DECK, 5.6, 8, { c: 0x2a1d60, mat: MAT.PLAIN, solid: false });
    for (let y = 10; y < DECK; y += 12) b.cyl(TX, y, TZ, towerR(y) + 0.6, y + 1, towerR(y) + 0.6, 8, glow(y % 24 < 12 ? CYAN : PINK), { cap: false });
    b.cyl(TX, DECK, TZ, 9.5, DECK + 0.8, 9.5, 10, glow(YELLOW, 100)); b.cyl(TX, DECK + 1, TZ, 1.4, DECK + 20, 0.1, 5, glow(PINK), { cap: false });
    sunset(b, 0, -6, 262, 44);
    for (const [deg, r, h] of MOUNTAINS.slice(0, 7)) { const a = deg * Math.PI / 180, d = k.shore(a) - 40; b.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, r, h, 0.3, 4, { c: 0x2a1b63, mat: MAT.PLAIN, solid: false }, { cap: false }); }
    BLOCKS.forEach(([deg, d, w, , h], i) => { if (i % 2) return; const a = deg * Math.PI / 180; b.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, w * 0.55, h, w * 0.55, 4, { c: 0x34286e, mat: MAT.PLAIN, solid: false }); });
  },
  build(b, k) {
    const g = k.ground;
    // ---------------------------------------------------------------- the grid underfoot
    const flatEnough = (x, z) => k.onLand(x, z, 40);
    for (const [axis, c] of [[0, CYAN], [1, VIOLET]]) for (let u = -192; u <= 192; u += 12) {
      let lo = null, hi = null; for (let v = -230; v <= 230; v += 4) { const x = axis ? v : u, z = axis ? u : v; if (flatEnough(x, z)) { if (lo === null) lo = v; hi = v; } }
      if (lo === null || hi - lo < 8) continue;
      const P = (v, o) => (axis ? [v, GY - 0.025, u + o] : [u + o, GY - 0.025, v]);
      b.leaf([P(lo, -0.09), P(lo, 0.09), P(hi, 0.09), P(hi, -0.09)], glow(c, 190));
    }
    // ---------------------------------------------------------------- the Spire
    b.cyl(TX, -0.5, TZ, 7.2, DECK - 0.6, 5.6, 18, { c: 0x2c2068, mat: MAT.GLASS }, { cap: false });
    for (let y = 8; y < DECK - 4; y += 8) b.cyl(TX, y, TZ, towerR(y) + 0.14, y + 0.3, towerR(y) + 0.14, 18, glow(y % 16 ? PINK : CYAN), { cap: false });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; b.tube([[TX + Math.sin(a) * 7.25, 0.5, TZ + Math.cos(a) * 7.25], [TX + Math.sin(a) * 5.65, DECK - 1, TZ + Math.cos(a) * 5.65]], 0.1, glow(VIOLET), { seg: 3, caps: false }); }
    // the deck round the top, the start platform and the way between them
    const deck = { c: DECKC, mat: MAT.CONCRETE }, under = { c: DARK, mat: MAT.PAINT, solid: false };
    b.prism(circle(9.5, 36, TX, TZ), DECK - 0.6, DECK, deck);
    b.box(TX + 18, DECK - 0.6, TZ - RH - 8, TX + 36, DECK, TZ - RH + 9, deck);
    b.box(TX + 7, DECK - 0.6, TZ - RH + 9, TX + 24, DECK - 0.005, TZ + 5, deck);
    for (const [x0, z0, x1, z1] of [[18, -RH - 8, 36, -RH + 9], [7, -RH + 9, 24, 5]]) b.quad([TX + x0, DECK - 0.62, TZ + z0], [TX + x1, DECK - 0.62, TZ + z0], [TX + x1, DECK - 0.62, TZ + z1], [TX + x0, DECK - 0.62, TZ + z1], under);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, y = DECK - 7; b.tube([[TX + Math.sin(a) * 5.6, y, TZ + Math.cos(a) * 5.6], [TX + Math.sin(a) * 9, DECK - 0.6, TZ + Math.cos(a) * 9]], 0.22, { c: 0x2a2060, mat: MAT.METAL, solid: false }, { seg: 5, caps: false }); }
    for (const [x, z] of [[33, -RH - 5], [33, -RH + 6]]) b.tube([[TX + x, DECK - 0.6, TZ + z], [TX + 6, DECK - 16, TZ + z * 0.2]], 0.28, { c: 0x2a2060, mat: MAT.METAL, solid: false }, { seg: 5, caps: false });
    neonRail(b, [[TX + 35.6, DECK + 0.62, TZ - RH - 7.6], [TX + 35.6, DECK + 0.62, TZ - RH + 8.6]], PINK, () => DECK);
    neonRail(b, [[TX + 19, DECK + 0.62, TZ - RH - 7.6], [TX + 35.2, DECK + 0.62, TZ - RH - 7.6]], CYAN, () => DECK);
    for (const [a0, a1] of [[-1.5, 0.9], [2.8, 4.55]]) neonRail(b, Array.from({ length: 14 }, (_, i) => { const a = lerp(a0, a1, i / 13); return [TX + Math.sin(a) * 9.2, DECK + 0.62, TZ + Math.cos(a) * 9.2]; }), CYAN, () => DECK);
    // the spire itself
    b.cyl(TX, DECK, TZ, 1.9, DECK + 9, 1.2, 10, { c: 0x2c2068, mat: MAT.PAINT }, { cap: false });
    for (const h of [2.5, 5.5, 8.8]) b.cyl(TX, DECK + h, TZ, 2.0 - h * 0.075, DECK + h + 0.28, 2.0 - h * 0.075, 10, glow(YELLOW), { cap: false });
    b.cyl(TX, DECK + 9, TZ, 1.2, DECK + 19, 0.06, 8, glow(PINK, 80), { cap: false });
    b.glow({ p: [TX, DECK + 19.4, TZ], c: PINK, r: 3, day: true, pool: 0 });
    // the arch over the drop-in
    for (const z of [-RH - 5, -RH + 5]) b.cyl(TX + 17.5, DECK, TZ + z, 0.16, DECK + 4.2, 0.16, 8, { c: 0x2a2060, mat: MAT.METAL });
    b.at(TX + 17.5, DECK + 3.2, TZ - RH, 90, () => board(b, 'DROP IN', 0.14, PINK));
    b.tube([[TX + 17.5, DECK + 4.4, TZ - RH - 5], [TX + 17.5, DECK + 4.4, TZ - RH + 5]], 0.11, glow(CYAN), { seg: 5 });
    // ---------------------------------------------------------------- the corkscrew
    const path = resample(Array.from({ length: Math.ceil(LEN / 0.5) + 1 }, (_, i) => { const s = Math.min(LEN, i * 0.5), [x, z] = plan(s); return [x, DROP(s), z]; }), 1.5);
    const bankAt = (s) => 14 * smoothstep(14, 34, s) * (1 - smoothstep(LEN - OUT - 16, LEN - OUT + 4, s));
    const F = frames(path, { bank: bankAt }), end = F.at(-1).s;
    const hOf = (s) => (s < 12 ? clamp(DECK - DROP(s), 0.02, 1.8) : lerp(1.8, 0.04, smoothstep(end - 16, end - 3, s)));
    b.channel(F, { w: 7, R: 3, h: hOf, deck: 0.8, skirt: (s) => (s > end - 24 ? 0 : 2.4), style: { c: RAMP, mat: MAT.PAINT }, deckStyle: { c: DECKC }, wallStyle: { c: DARK }, guide: 1 });
    const side = (s) => { const H = hOf(s); return [3.5 + 3 * Math.sin(Math.acos(1 - H / 3)) + 0.8, H]; };
    const at = (f, a, y) => [f.p[0] + f.l[0] * a + f.u[0] * y, f.p[1] + f.l[1] * a + f.u[1] * y, f.p[2] + f.l[2] * a + f.u[2] * y];
    // lights down the middle, chevrons, bright lines on the outside walls and a glow under the belly
    for (let i = 2; i + 1 < F.length; i++) {
      const f = F[i];
      if (i % 3 === 0) b.sweep(F.slice(i, i + 2), [[0.16, 0.02], [-0.16, 0.02]], glow(CYAN, 100));
      if (i % 8 === 4 && f.s < end - 12) { const t = F[i + 1]; for (const s of [-1, 1]) b.leaf([at(f, s * 2.7, 0.025), at(t, 0, 0.025), at(F[Math.min(F.length - 1, i + 2)], 0, 0.025), at(t, s * 2.7, 0.025)], glow(PINK, 80)); }
    }
    for (const s of [1, -1]) b.sweep(F.filter((f) => f.s < end - 20), (q) => { const [x, H] = side(q); const a = [s * (x + 0.02), H - 0.55], c = [s * (x + 0.02), H - 0.3]; return s > 0 ? [a, c] : [c, a]; }, glow(s > 0 ? CYAN : PINK));
    const belly = F.filter((f) => f.s < end - 25);
    b.sweep(belly, (s) => { const [x, H] = side(s); return [[-x, H - 2.4], [x, H - 2.4]]; }, { c: DARK, mat: MAT.PAINT, solid: false });
    b.tube(belly.filter((_, i) => i % 2 === 0).map((f) => at(f, 0, hOf(f.s) - 2.5)), 0.13, glow(PINK), { seg: 4 });
    for (let i = 4; i < F.length; i += 6) {
      const f = F[i]; if (f.s < 16 || f.p[1] < 6 || f.s > end - 30) continue;
      const [x, H] = side(f.s), dx = f.p[0] - TX, dz = f.p[2] - TZ, l = Math.hypot(dx, dz) || 1, y = f.p[1] - 4.5, r = towerR(y) - 0.2, inner = at(f, x - 0.4, H - 2.4);
      b.tube([[TX + dx / l * r, y, TZ + dz / l * r], inner], 0.2, { c: 0x2a2060, mat: MAT.METAL, solid: false }, { seg: 5, caps: false });
      b.tube([inner, at(f, -x + 0.6, H - 2.4)], 0.2, { c: 0x2a2060, mat: MAT.METAL, solid: false }, { seg: 5, caps: false });
    }
    // slow down on the last bend: a pair of tall posts to aim between on the way to the loop
    for (const x of [-4.4, 4.4]) { b.cyl(TX - RH + x, GY - 0.05, TZ + OUT + 2, 0.2, GY + 3.4, 0.2, 8, { c: 0x2a2060, mat: MAT.METAL, solid: false }); b.glow({ p: [TX - RH + x, GY + 3.6, TZ + OUT + 2], c: x < 0 ? CYAN : PINK, r: 1.4, day: true, pool: 6 }); }
    for (let z = TZ + OUT + 3; z < -73; z += 4) chevron(b, TX - RH, GY + 0.005, z, 3.4, z % 8 < 4 ? PINK : CYAN);
    // ---------------------------------------------------------------- the loop
    const LR = 5.5, LW = 3.8, drift = 3.6, xAt = (v) => drift * (v - Math.sin(TAU * v) / TAU * 0.6);
    b.at(-18, GY + 0.015, -66, 0, () => {
      b.loop({ R: LR, w: LW, drift, style: { c: RAMP, mat: MAT.PAINT }, shellStyle: { c: DARK } });
      for (const s of [-1, 1]) b.tube(Array.from({ length: 49 }, (_, i) => { const v = i / 48, a = v * TAU, r = LR + 0.3; return [xAt(v) + s * (LW / 2 + 0.08), LR - r * Math.cos(a), r * Math.sin(a)]; }).slice(2, -2), 0.12, glow(s < 0 ? PINK : CYAN), { seg: 5 });
      for (const x of [-3.4, drift + 3.4]) b.cyl(x, -0.1, 0, 0.28, 2 * LR + 0.9, 0.22, 10, { c: 0x2a2060, mat: MAT.METAL });
      b.box(-3.6, 2 * LR + 0.7, -0.2, drift + 3.6, 2 * LR + 1.05, 0.2, { c: 0x2a2060, mat: MAT.METAL, solid: false });
      b.at(drift / 2, 2 * LR + 1.25, 0, () => board(b, 'LOOP', 0.26, VIOLET));
    });
    // ---------------------------------------------------------------- boost, the laser moat and the boulevard
    k.boost({ p: [-14.4, GY, -50], r: 3.2, yaw: 0, speed: 26 });
    for (let z = -54; z < -44; z += 2.4) chevron(b, -14.4, GY + 0.005, z, 4.6, YELLOW);
    b.at(-14.4, GY, -32, 0, () => b.kicker({ w: 6, h: 0.9, angle: 20, style: { c: 0x552f9e, mat: MAT.PAINT }, sideStyle: sides }));
    for (const x of [-17.45, -11.35]) b.box(x - 0.05, GY + 0.01, -31.9, x + 0.05, GY + 0.04, -27, glow(CYAN));
    b.quad([-23, GY - 0.012, -13], [-5.8, GY - 0.012, -13], [-5.8, GY - 0.012, -25.6], [-23, GY - 0.012, -25.6], { c: 0x0a0618, mat: MAT.PLAIN, solid: false });
    for (let z = -25; z < -13; z += 2.4) b.box(-23, GY - 0.01, z, -5.8, GY + 0.02, z + 0.16, glow(z % 4.8 < 2.4 ? 0xff2060 : PINK), { faces: 'Y' });
    for (const x of [-23.4, -5.4]) for (const z of [-25.6, -13]) { b.cyl(x, GY - 0.1, z, 0.18, GY + 2.2, 0.14, 8, { c: 0x2a2060, mat: MAT.METAL, solid: false }); b.glow({ p: [x, GY + 2.4, z], c: 0xff2060, r: 1.1, pool: 5 }); }
    const moat = { name: 'Laser Moat', pts: 800, a: [-22, 0, -40, -6, 6, -26.5], b: [-32, 0, -12.8, 4, 9, 44] };
    b.gap(moat);
    neonRail(b, [[-25.5, GY + 0.6, -6], [-25.5, GY + 0.6, 26]], CYAN);
    neonRail(b, [[-2.8, GY + 0.6, 6], [-2.8, GY + 0.6, 38]], PINK);
    neonRail(b, [[-27, GY + 0.7, 66], [-29, GY + 0.95, 82], [-27, GY + 0.7, 98]], YELLOW);
    b.at(-14, GY, 58, 0, () => { b.funbox({ w: 6, h: 0.75, up: 2.8, top: 4.6, down: 2.8, side: 1.1, style: { c: 0x46309a, mat: MAT.PAINT }, rail: true }); for (const s of [-3, 3]) b.box(s - 0.05, 0.75, 2.8, s + 0.05, 0.77, 7.4, glow(PINK), { faces: 'Y' }); });
    b.at(-36, GY, 86, 135, () => b.kicker({ w: 3.2, h: 1, angle: 28, style: ramp, sideStyle: sides }));
    for (const [x, z, yaw, len, c] of [[6.5, 44, 0, 9, CYAN], [-31, 62, 0, 8, PINK], [2, 76, 90, 7, YELLOW], [-40, -14, 0, 7, LIME]]) b.at(x, GY, z, yaw, () => neonLedge(b, len, c));
    b.at(16, GY, 58, 0, () => b.funbox({ w: 4, h: 0.55, up: 2, top: 4.5, down: 2, side: 0.8, style: { c: 0x46309a, mat: MAT.PAINT }, ledge: true }));
    // the wall at the end of the boulevard: ride up and fly
    b.at(-14, GY, 132, 0, () => {
      b.quarter({ w: 18, R: 3.2, h: 2.8, deck: 2, style: ramp, deckStyle: decks, sideStyle: sides });
      b.box(-9, 2.56, 3.2, 9, 2.62, 3.3, glow(CYAN), { faces: 'zY' });
    });
    for (let z = 112; z < 130; z += 5) chevron(b, -14, GY + 0.005, z, 6, z % 10 < 5 ? PINK : YELLOW);
    // ---------------------------------------------------------------- the mega vert
    b.at(38, GY + 0.015, 20, 90, () => {
      b.half({ w: 22, R: 4.2, h: 4.4, flat: 10, deck: 3.2, style: ramp, deckStyle: decks, sideStyle: sides });
      for (const s of [-1, 1]) { const z = s * (5 + 4.2); for (const x of [-11.02, 11.02]) b.tube([[x, 0.02, s * 5], [x, 0.6, s * 7.6], [x, 2.2, s * 8.9], [x, 4.4, z]], 0.09, glow(s < 0 ? PINK : CYAN), { seg: 4 }); b.box(-11, 3.9, z + s * 3.25 - 0.04, 11, 4.0, z + s * 3.25 + 0.04, glow(s < 0 ? PINK : CYAN), { faces: 'zZ' }); }
      for (let x = -9; x <= 9; x += 6) b.box(x - 0.1, 0.004, -4.6, x + 0.1, 0.02, 4.6, glow(VIOLET, 100), { faces: 'Y' });
    });
    b.at(62.1, GY - 0.02, 20, 270, () => b.bank({ w: 8, len: 11.7, h: 4.44, style: ramp, sideStyle: sides }));
    neonRail(b, [[50.2, GY + 5.02, 9.4], [50.2, GY + 5.02, 15.6]], PINK, () => GY + 4.42);
    neonRail(b, [[50.2, GY + 5.02, 24.4], [50.2, GY + 5.02, 30.6]], PINK, () => GY + 4.42);
    // ---------------------------------------------------------------- the stage, its stairs and its banks
    b.box(6, GY - 0.3, 96, 40, GY + 1.7, 116, { c: 0x2b1d66, mat: MAT.CONCRETE }, { grind: 'xXZ' });
    b.at(23, GY, 96, 180, () => b.stairs({ w: 8, n: 10, rise: 0.17, run: 0.34, rails: [0], hubba: true, style: { c: 0x46309a, mat: MAT.CONCRETE }, hubbaStyle: { c: DARK, mat: MAT.CONCRETE } }));
    b.at(-0.6, GY - 0.02, 106, 90, () => b.bank({ w: 14, len: 6.6, h: 1.72, style: ramp, sideStyle: sides }));
    b.at(46.6, GY - 0.02, 106, 270, () => b.bank({ w: 14, len: 6.6, h: 1.72, style: ramp, sideStyle: sides }));
    for (let x = 8; x <= 38; x += 5) b.box(x - 0.2, GY + 1.5, 95.95, x + 0.2, GY + 1.62, 96.0, glow(x % 10 < 5 ? PINK : CYAN), { faces: 'z' });
    for (const x of [10, 35]) { b.box(x - 2, GY + 1.7, 111, x + 2, GY + 5.4, 113.5, { c: 0x161030, mat: MAT.PAINT }); for (const [y, r] of [[2.7, 0.85], [4.4, 0.55]]) b.at(x, GY + y, 110.98, () => b.tilt(-90, 0, () => b.cyl(0, 0, 0, r, 0.12, r * 0.8, 14, glow(y < 3 ? VIOLET : CYAN, 60)))); }
    b.at(23, GY + 1.7, 110, 180, () => { b.box(-3, 0, 0, 3, 1.1, 1.4, { c: 0x1a1142, mat: MAT.PAINT }); b.box(-3.02, 0.8, -0.03, 3.02, 0.92, 0, glow(PINK), { faces: 'z' }); });
    // ---------------------------------------------------------------- the arcade: three cabinets and their buttons
    [[-8, 'SNAIL TURBO', ART.snail, 0x7b2fe0], [20, 'MOTH NIGHT', ART.moth, 0xd61e83], [48, 'CAT DASH', ART.cat, 0x0e9bc4]].forEach(([z, title, art, accent], i) => {
      b.at(-64, GY, z, 90, () => cabinet(b, title, art, accent));
      button(b, -58.6, z, [PINK, CYAN, YELLOW][i]);
      k.bounce({ p: [-58.6, GY + 0.27, z], r: 1.9, power: i === 1 ? 22 : 18 });
      b.glow({ p: [-61, GY + 12.2, z], c: accent, r: 2.4, pool: 9 });
    });
    floatDown(k, [-8, 20, 48].map((z) => [-58.6, GY + 0.27, z, 1.9, 2.5]));
    for (let z = -26; z <= 66; z += 4) b.box(-52.1, GY - 0.02, z, -51.9, GY - 0.005, z + 2, glow(YELLOW, 100), { faces: 'Y' });
    // ---------------------------------------------------------------- the neon bowl, up on a deck of its own
    const bx = 96, bz = -38, top = GY + 2.6, hole = circle(10, undefined, bx, bz);
    b.deck([[bx - 15, bz - 13], [bx - 15, bz + 13], [bx + 15, bz + 13], [bx + 15, bz - 13]], [hole], top, decks);
    b.prism([[bx - 15, bz - 13], [bx - 15, bz + 13], [bx + 15, bz + 13], [bx + 15, bz - 13]], GY - 0.4, top - 0.01, sides, { top: false });
    b.bowl({ outline: hole, R: 2.5, depth: 2.55, lipY: top, style: ramp, floor: { c: RAMP2 }, copingStyle: { c: PINK } });
    b.tube(circle(10.55, 60, bx, bz).concat([circle(10.55, 60, bx, bz)[0]]).map(([x, z]) => [x, top + 0.02, z]), 0.07, glow(CYAN), { seg: 4, caps: false });
    for (const [x, z, yaw, w] of [[bx, bz - 18.6, 0, 30], [bx, bz + 18.6, 180, 30], [bx - 20.6, bz, 90, 26], [bx + 20.6, bz, 270, 26]]) b.at(x, GY - 0.03, z, yaw, () => b.bank({ w, len: 5.6, h: 2.63, back: false, style: ramp, sideStyle: sides }));
    for (let i = 0; i < 4; i++) b.glow({ p: [bx + (i < 2 ? -14 : 14), top + 2.6, bz + (i % 2 ? 12 : -12)], c: i % 2 ? CYAN : PINK, r: 1.4, pool: 9 });
    for (const [x, z] of [[bx - 14, bz - 12], [bx + 14, bz - 12], [bx - 14, bz + 12], [bx + 14, bz + 12]]) b.cyl(x, top, z, 0.09, top + 2.5, 0.07, 6, { c: 0x7b6fb0, mat: MAT.METAL, solid: false });
    // ---------------------------------------------------------------- the speed ring
    const ringAt = (a, off = 0) => [Math.cos(a) * (RING + off), Math.sin(a) * (RING + off)];
    for (let i = 0; i < 120; i++) {
      const a0 = i / 120 * TAU, a1 = (i + 1) / 120 * TAU, P = (a, o, y) => { const [x, z] = ringAt(a, o); return [x, y, z]; };
      b.quad(P(a0, -4.2, GY - 0.02), P(a1, -4.2, GY - 0.02), P(a1, 4.2, GY - 0.02), P(a0, 4.2, GY - 0.02), { c: 0x0e0a26, mat: MAT.ASPHALT, solid: false });
      for (const [o, c] of [[-4.35, CYAN], [4.35, PINK]]) b.leaf([P(a0, o - 0.14, GY - 0.012), P(a1, o - 0.14, GY - 0.012), P(a1, o + 0.14, GY - 0.012), P(a0, o + 0.14, GY - 0.012)], glow(c, 60));
      if (i % 3 === 0) b.leaf([P(a0, -0.1, GY - 0.012), P(a0 + 0.028, -0.1, GY - 0.012), P(a0 + 0.028, 0.1, GY - 0.012), P(a0, 0.1, GY - 0.012)], glow(WHITE, 150));
    }
    b.guide(Array.from({ length: 180 }, (_, i) => { const [x, z] = ringAt(i / 180 * TAU); return [x, GY, z]; }), { r: 4.5, k: 0.85, closed: true });
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * TAU, [x, z] = ringAt(a), yaw = Math.atan2(-Math.sin(a), Math.cos(a)) * 180 / Math.PI;
      k.boost({ p: [x, GY, z], r: 3.6, yaw, speed: 24 });
      for (let j = -1; j <= 1; j++) { const [cx, cz] = ringAt(a + j * 0.016); chevron(b, cx, GY - 0.005, cz, 6.4, j ? ORANGE : YELLOW, yaw + j * 0.9); }
    }
    // gates over the ring, one for each quarter of the way round
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.2, [ix, iz] = ringAt(a, -5.2), [ox, oz] = ringAt(a, 5.2), c = [PINK, CYAN, YELLOW, LIME][i];
      b.cyl(ix, GY - 0.2, iz, 0.2, GY + 5.2, 0.18, 8, { c: 0x2a2060, mat: MAT.METAL }); b.cyl(ox, GY - 0.2, oz, 0.2, GY + 5.2, 0.18, 8, { c: 0x2a2060, mat: MAT.METAL });
      b.tube([[ix, GY + 5.2, iz], [(ix + ox) / 2, GY + 6, (iz + oz) / 2], [ox, GY + 5.2, oz]], 0.16, glow(c), { seg: 5 });
    }
    // ---------------------------------------------------------------- the skyline
    BLOCKS.forEach(([deg, d, w, dp, h], i) => { const a = deg * Math.PI / 180, x = Math.cos(a) * d, z = Math.sin(a) * d; block(b, x, g(x, z), z, w, dp, h, [PINK, CYAN, VIOLET, YELLOW][i % 4], i % 3 === 2 ? MAT.OFFICE : MAT.GLASS, -deg); });
    // ---------------------------------------------------------------- palms, lamps and the far mountains
    const pinks = [0xff4fb0, 0xb05cff, 0x3fd8c8];
    for (let i = 0, z = -40; z <= 86; z += 14, i++) { b.at(-32.5, GY - 0.05, z, () => palm(b, { h: 8 + (i % 3), seed: 11 + i, c: pinks[i % 3] })); if (z < 46) b.at(8.6, GY - 0.05, z + 5, () => palm(b, { h: 7 + (i % 2) * 2, seed: 31 + i, c: pinks[(i + 1) % 3] })); }
    for (const x of [-30.5, -0.5]) for (let z = -36; z <= 90; z += 21) { b.cyl(x, GY - 0.05, z, 0.09, GY + 3.6, 0.07, 6, { c: 0x5a4a98, mat: MAT.METAL, solid: false }); b.box(x - 0.18, GY + 3.6, z - 0.18, x + 0.18, GY + 3.95, z + 0.18, glow(x < -10 ? CYAN : PINK)); b.glow({ p: [x, GY + 3.8, z], c: x < -10 ? CYAN : PINK, r: 1.3, pool: 7 }); }
    MOUNTAINS.forEach(([deg, r, h], i) => { const a = deg * Math.PI / 180, d = k.shore(a) - r - 20; mountain(b, Math.cos(a) * d, g(Math.cos(a) * d, Math.sin(a) * d), Math.sin(a) * d, r, h, i % 2 ? CYAN : PINK, 41 + i); });
    sunset(b, 0, -6, 262, 44);
    // ---------------------------------------------------------------- holograms
    const hol = (mesh, x, y, z) => { mesh.position.set(k.x + x, y, k.z + z); k.add(mesh); return mesh; };
    const planet = hol(holo(planetEdges(5.2), 0.09, CYAN, 0.7), 16, 27, 48);
    const fish = hol(holo(fishEdges(8), 0.1, PINK, 0.75), TX + 34, 34, TZ);
    const star = hol(holo(starEdges(3), 0.14, YELLOW, 0.9), TX, DECK + 23, TZ);
    const gems = [-8, 20, 48].map((z, i) => hol(holo(octa(1.1), 0.09, [PINK, CYAN, YELLOW][i], 0.8), -64, GY + 15, z));
    // ---------------------------------------------------------------- Tokki, the doughnuts and the robot skaters
    const T = [-50.5, GY, 6];
    const host = new Herd(tokki(), 1, { name: 'tokki', hip: 0.9, neck: 0 }); k.add(host.mesh); k.onDispose(() => host.dispose());
    k.talk({ p: T, name: 'Tokki', r: 3, lines: [
      'Welcome to Arcade Key. Please insert coin. No coin? Doughnuts are also accepted.',
      'The corkscrew off the Spire was designed by a very dizzy robot. It was me. I am still dizzy.',
      'The loop needs speed. The loop does not need your feelings.',
      'Those giant buttons bounce you. We tried to fix it. Then we tried bouncing on it.',
      'I have the high score in standing still. Nobody has ever beaten me.',
      'Please do not ask the hologram fish for directions. It only knows round.',
    ] });
    k.secret('spire', [TX - 6, DECK + 1, TZ + 6]); k.secret('loop', [-18 + drift / 2, GY + 10.2, -66]); k.secret('button', [-58.6, GY + 14.5, 20]);
    const bots = new Herd(robot(), 10, { name: 'robots', hip: 0.85, neck: 0 }); k.add(bots.mesh); k.onDispose(() => bots.dispose());
    const laps = [[-14, 58, 14, 20, 0.34], [-14, 58, 11, 17, -0.4], [23, 76, 13, 11, 0.5], [-42, 20, 8, 25, 0.28], [-14, 8, 9, 30, -0.25], [18, 46, 7, 9, 0.7], [-20, 100, 14, 12, -0.45], [38, 52, 9, 12, 0.55]];
    const tints = [PINK, CYAN, YELLOW, LIME, VIOLET, ORANGE];
    let bumpCool = 0, botT = 0;
    k.onStep((dt, c) => {
      bumpCool -= dt; if (bumpCool > 0 || !c.sk || c.sk.mode !== 'ground') return;
      const p = c.sk.p; if (p[1] > GY + 1.2) return;
      for (const [cx, cz, rx, rz, w] of laps) { const a = w * botT + cx, x = k.x + cx + Math.cos(a) * rx, z = k.z + cz + Math.sin(a) * rz, dx = p[0] - x, dz = p[2] - z, d = Math.hypot(dx, dz); if (d < 0.9) { c.sk.v[0] += dx / (d || 1) * 3; c.sk.v[2] += dz / (d || 1) * 3; c.sound?.('boing', { speed: 6 }); c.toast?.(['Beep. Sorry.', 'Beep. My fault.', 'Boop. Personal space.'][Math.floor(Math.abs(a)) % 3]); bumpCool = 3; break; } }
    });
    k.onLife((dt, t, c) => {
      botT = t;
      let n = 0;
      for (const [cx, cz, rx, rz, w] of laps) {
        const a = w * t + cx, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz, vx = -Math.sin(a) * rx * w, vz = Math.cos(a) * rz * w;
        bots.set(n++, k.x + x, GY + 0.0, k.z + z, Math.atan2(vx, vz), { roll: clamp(-w * 0.35, -0.3, 0.3), phase: cx, rate: 7, amp: Math.sin(t * 0.7 + cx) > 0.2 ? 0.7 : 0, tint: tints[n % tints.length] });
      }
      bots.flush(n);
      host.set(0, k.x + T[0], T[1], k.z + T[2], Math.atan2(c.p[0] - k.x - T[0], c.p[2] - k.z - T[2]), { rate: 2, amp: 0.25 }); host.flush(1);
      planet.rotation.y = t * 0.22; planet.rotation.z = Math.sin(t * 0.13) * 0.25; planet.position.y = 27 + Math.sin(t * 0.5) * 1.2;
      const fa = t * 0.17; fish.position.set(k.x + TX + Math.cos(fa) * 36, 33 + Math.sin(t * 0.9) * 2.5, k.z + TZ + Math.sin(fa) * 36); fish.rotation.y = Math.atan2(-Math.sin(fa), Math.cos(fa)); fish.rotation.z = Math.sin(t * 1.6) * 0.1;
      star.rotation.y = t * 1.1; gems.forEach((m, i) => { m.rotation.y = t * (0.9 + i * 0.2); m.position.y = GY + 14.6 + Math.sin(t * 1.4 + i * 2) * 0.5; });
    });
  },
});
