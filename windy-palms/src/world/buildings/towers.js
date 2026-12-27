// The downtown skyline: The Stack, Crosswind Tower, the Twin Cobs and the glass cluster. Each draws in its block's frame.
import { MAT, SURF, PAL } from '../materials.js';
import { TAU, lerp, clamp, rng } from '../../core/math.js';
import { deco, shade, mixCol, band, CORAL, WARM, walls, door, roof } from './common.js';

const hex = (cx, cz, R, turn = 0) => Array.from({ length: 6 }, (_, i) => { const a = (i + 0.5) * TAU / 6 + turn; return [cx + R * Math.sin(a), cz + R * Math.cos(a)]; });

/** The skyline is this many times as tall as it was first drawn: about 200 to 480 m, the height of real towers. */
export const TALL = 3;

/** A deck with an H on it for the top of the tall things, and no railing: that is the point. x, y, z: the middle of its surface. */
export function helipad(b, x, y, z, r, name) {
  const at = (R, i) => { const a = (i + 0.5) * TAU / 16; return [x + R * Math.sin(a), z + R * Math.cos(a)]; };
  b.prism(Array.from({ length: 16 }, (_, i) => at(r, i)), y - 0.9, y, { c: PAL.concreteDark, mat: MAT.CONCRETE }, { bottom: true, top: { c: 0x4c4a57, mat: MAT.CONCRETE } });
  const flat = (x0, z0, x1, z1, c) => b.quad([x0, y + 0.03, z1], [x1, y + 0.03, z1], [x1, y + 0.03, z0], [x0, y + 0.03, z0], deco(c, MAT.LANE));
  for (let i = 0; i < 16; i++) { const o = at(r * 0.82, i), p = at(r * 0.82, i + 1), q = at(r * 0.73, i + 1), s = at(r * 0.73, i); b.quad([o[0], y + 0.02, o[1]], [p[0], y + 0.02, p[1]], [q[0], y + 0.02, q[1]], [s[0], y + 0.02, s[1]], deco(PAL.mustard, MAT.LANE)); }
  const k = r * 0.3; for (const s of [-1, 1]) flat(x + s * k - k * 0.2, z - k * 1.3, x + s * k + k * 0.2, z + k * 1.3, PAL.white); flat(x - k * 0.8, z - k * 0.22, x + k * 0.8, z + k * 0.22, PAL.white);
  for (let i = 0; i < 8; i++) { const [px, pz] = at(r - 0.3, i * 2), c = i % 2 ? CORAL : PAL.turquoise; b.box(px - 0.14, y, pz - 0.14, px + 0.14, y + 0.16, pz + 0.14, deco(c, MAT.GLOW), { faces: 'xXzZY' }); b.glow({ p: [px, y + 0.3, pz], c, r: 1.6, pool: 0 }); }
  b.pad({ p: [x, y, z], r, name });
}
/** The express lift: a lit ring on the pavement that puts whoever stands on it on the roof. Block frame, like everything else here. */
export function elevator(b, [x, y, z], to, name) {
  b.lift({ p: [x, y, z], r: 1.5, to, label: `${name}: the roof` }); b.glow({ p: [x, y + 0.6, z], c: PAL.turquoise, r: 3, pool: 7 });
  b.cyl(x + 2.1, y, z, 0.09, y + 3, 0.09, 6, deco(PAL.white, MAT.METAL)); b.at(x + 2.1, y + 3, z, 0, () => b.sign({ text: 'HELIPAD', w: 2.6, h: 0.75, both: true, glow: true }));
}

/** The Stack: seven dark hexagonal tubes, a spiral staircase of a skyline, under a coral crown. */
export function stack(b) {
  const R = 7.5, step = R * Math.sqrt(3), floors = [19, 24, 29, 33, 37, 41].map((n) => n * TALL), glass = [0x33323c, 0x3a3436, 0x2f3540];
  const tube = (cx, cz, n, i) => {
    const O = hex(cx, cz, R), H = 5 + n * 3.6;
    b.prism(O, 5, H, { c: glass[i % 3], mat: MAT.GLASS, aux: i * 23 }, { top: { c: PAL.ink, mat: MAT.CONCRETE } });
    b.prism(O, 0, 5, { c: 0x8a6a4c, mat: MAT.GLASS, aux: 90 }, { top: false }); b.prism(hex(cx, cz, R + 0.35), 4.5, 5.3, deco(CORAL, MAT.GLOW), { bottom: true });
    for (const f of [Math.round(n * 0.38), Math.round(n * 0.72)]) b.prism(hex(cx, cz, R + 0.12), 5 + f * 3.6, 5 + (f + 1) * 3.6, deco(0x55484a, MAT.METAL), { top: false });
    for (let f = 40; f < n - 12; f += 40) b.prism(hex(cx, cz, R + 0.08), 5 + f * 3.6, 5.7 + f * 3.6, deco(CORAL, MAT.GLOW), { top: false });
    b.prism(hex(cx, cz, R + 0.22), H - 0.9, H + 0.5, deco(CORAL, MAT.GLOW), { bottom: true, top: { c: PAL.ink, mat: MAT.CONCRETE } }); return H;
  };
  let last = 0; floors.forEach((n, i) => { const a = (i + 3.5) * TAU / 6 + TAU / 12; const x = step * Math.sin(a), z = step * Math.cos(a), H = tube(x, z, n, i); const o = [x * 1.555, z * 1.555]; b.box(o[0] - 0.14, 5, o[1] - 0.14, o[0] + 0.14, H, o[1] + 0.14, deco(CORAL, MAT.GLOW), { faces: 'xXzZ' }); last = H; });
  const top = tube(0, 0, 44 * TALL, 6), crown = top - 14;
  // crown: six fins leaning out round a floating ring, slung under the helipad
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6, s = Math.sin(a), c = Math.cos(a), t = [c * 0.35, -s * 0.35], P = (r, y, q) => [s * r + t[0] * q, y, c * r + t[1] * q]; const S = deco(CORAL, MAT.GLOW); b.leaf([P(6.5, crown, 1), P(8.4, crown + 9, 1), P(7.2, crown + 9, 1), P(4.6, crown, 1)], S); b.quad(P(6.5, crown, -1), P(6.5, crown, 1), P(8.4, crown + 9, 1), P(8.4, crown + 9, -1), S); }
  b.revolve([[7.3, crown + 6.2], [7.3, crown + 7.2], [8.1, crown + 7.2], [8.1, crown + 6.2], [7.3, crown + 6.2]], 18, deco(0xff8a6a, MAT.GLOW), { side: 'out' });
  b.glow({ p: [0, crown + 6.7, 0], c: CORAL, r: 20, pool: 0 }); helipad(b, 0, top + 1.6, 0, 12.5, 'The Stack'); elevator(b, [0, 0, 25], [0, top + 1.6, 3], 'The Stack'); for (const [x, z] of [[0, 22], [20, -10], [-20, -10]]) b.glow({ p: [x, 5, z], c: CORAL, r: 3, pool: 15 });
  for (let i = 0; i < 6; i++) b.at(0, 0, 0, i * 60 + 30, () => { for (const x of [-1.2, 1.2]) b.at(x, 0, step + step / 2, () => door(b, 0, { w: 1.9, h: 2.9, c: PAL.ink, frame: CORAL })); });
  return { top, last };
}

/** Crosswind Tower: a tapering slab wrapped in a woven basket of cream and teal straps that carries on above the roof. */
export function crosswind(b, { y0 = 0, H = 126 * TALL } = {}) {
  const A = 15, B = 9, half = (y) => lerp(A, B, y / H), rows = 40, cols = 5, top = 1 + 2 / H;   // the weave stops just past the roof, under the helipad
  const face = (fn) => { for (let k = 0; k < 4; k++) b.at(0, y0, 0, k * 90, () => fn(k)); };
  face((k) => { const n = 7; for (let i = 0; i < n; i++) { const a = i ? 5 + (H - 5) * i / n : 5, e = 5 + (H - 5) * (i + 1) / n, p = half(a), q = half(e); b.quad([-p, a, p], [p, a, p], [q, e, q], [-q, e, q], { c: 0x3f6f78, mat: MAT.GLASS, aux: 40 + k }, { uv: [[-p + 30, a - 5], [p + 30, a - 5], [q + 30, e - 5], [-q + 30, e - 5]] }); }
    b.quad([-A, 0, A], [A, 0, A], [half(5), 5, half(5)], [-half(5), 5, half(5)], { c: 0xb7a27c, mat: MAT.GLASS, aux: 9 }, { uv: [[0, 0], [30, 0], [30, 3.6], [0, 3.6]] }); });
  b.deck([[-B, -B], [B, -B], [B, B], [-B, B]], [], y0 + H, { c: PAL.concreteDark, mat: MAT.CONCRETE });
  // point on a face: u across -1..1, t up the weave 0..1, out from the glass
  const pt = (u, t, out) => { const y = 5 + (H * top - 5) * t, h = half(Math.min(y, H)) - Math.max(0, y - H) * 0.05; return [u * h, y, h + out]; }, strap = 0.085;
  face(() => {
    for (let s = 0; s < 2; s++) for (let c = -rows * 2; c < cols + rows * 2; c++) for (let r = 0; r <= rows * 2; r++) {     // each strap goes over one, under one
      const d = s ? -1 : 1, u = (q) => 2 * (c + 0.5) / cols - 1 + d * q / cols; let q0 = Math.max(0, r - 0.5), q1 = Math.min(rows * 2, r + 0.5);
      const lo = Math.min(cols * (-1 - u(0)) * d, cols * (1 - u(0)) * d), hi = Math.max(cols * (-1 - u(0)) * d, cols * (1 - u(0)) * d); q0 = Math.max(q0, lo); q1 = Math.min(q1, hi); if (q1 - q0 < 0.01) continue;   // clip at the corners
      const out = ((r + s) & 1) === 0 ? 0.6 : 0.2, col = s ? PAL.turquoise : PAL.stuccoCream, t0 = q0 / (rows * 2), t1 = q1 / (rows * 2), k = (v) => clamp(v, -1.03, 1.03);
      const P = [pt(k(u(q0) - strap), t0, out), pt(k(u(q0) + strap), t0, out), pt(k(u(q1) + strap), t1, out), pt(k(u(q1) - strap), t1, out)]; b.quad(...P, deco(col, MAT.METAL));
      if (t1 > 0.9) b.quad(...P.map((p) => [p[0], p[1], p[2] - 0.1]).reverse(), deco(shade(col, 0.6), MAT.METAL));
    }
    for (const [t, h] of [[0, 1.6], [1, 1.4]]) { const p = pt(-1, t, 0.7), q = pt(1, t, 0.7); b.quad([p[0] - 0.7, p[1], p[2]], [q[0] + 0.7, q[1], q[2]], [q[0] + 0.7, q[1] + h, q[2]], [p[0] - 0.7, p[1] + h, p[2]], deco(PAL.stuccoCream, MAT.METAL)); b.quad([q[0] + 0.7, q[1] + h, q[2] - 0.8], [p[0] - 0.7, p[1] + h, p[2] - 0.8], [p[0] - 0.7, p[1], p[2] - 0.8], [q[0] + 0.7, q[1], q[2] - 0.8], deco(shade(PAL.stuccoCream, 0.7), MAT.METAL)); b.quad([p[0] - 0.7, p[1] + h, p[2]], [q[0] + 0.7, q[1] + h, q[2]], [q[0] + 0.7, q[1] + h, q[2] - 0.8], [p[0] - 0.7, p[1] + h, p[2] - 0.8], deco(PAL.stuccoCream, MAT.METAL)); }
    for (const x of [-3.2, 0, 3.2]) b.at(x, 0, A + 0.02, () => door(b, 0, { w: 2.2, h: 3, c: PAL.steelGreen, frame: PAL.stuccoCream }));
  });
  b.cyl(0, y0 + H, 0, 4.4, y0 + H + 4, 3.4, 10, { ...deco(0x7ff0e4, MAT.GLOW) }); b.glow({ p: [0, y0 + H + 2, 0], c: PAL.turquoise, r: 16, pool: 0 });
  for (const x of [-6, 6]) for (const z of [-6, 6]) b.cyl(x, y0 + H, z, 0.35, y0 + H + 4.2, 0.35, 6, deco(PAL.white, MAT.METAL));
  helipad(b, 0, y0 + H + 5, 0, 12.5, 'Crosswind Tower'); elevator(b, [0, y0, A + 4], [0, y0 + H + 5, 3], 'Crosswind Tower');
  for (const z of [A + 1, -A - 1]) b.glow({ p: [0, y0 + 5, z], c: WARM, r: 3, pool: 14 });
}

/** One of the Twin Cobs: kernels of flats over an open helical car ramp, with husks peeling off at the waist. */
export function cob(b, { floors = 15, turns = 4, hue = 0, seed = 1, a0 = 0 } = {}) {
  const r = rng(seed * 31 + 2), petals = 16, per = 3.4, lift = 3.2, Rout = 13, Rin = 5, base = turns * lift + 2.8, n = Math.round((TALL * (base + floors * per) - base) / per), H = base + n * per;
  const C = hue ? [0xf7b58c, 0xf3c9a0, 0xef9f7e] : [0xf8d27c, 0xf6dfa4, 0xf2bf62], steps = turns * 28, at = (R, a, y) => [R * Math.sin(a), y, R * Math.cos(a)];
  // the ramp winds up anticlockwise from its mouth at angle a0; one quarter turn of flat at the top
  const yAt = (v) => Math.min(turns * lift, Math.max(0, (v * (turns + 0.25) - 0.03) * lift)), A = (v) => a0 + v * (turns + 0.25) * TAU, S = { c: PAL.concreteWarm, mat: MAT.CONCRETE };
  b.grid(3, steps, (u, v) => at(lerp(Rin, Rout, u), A(v), yAt(v) + 0.02), S, { uv: (u, v) => [u * 8, A(v) * 9] });
  b.grid(1, steps, (u, v) => at(lerp(Rin, Rout, u), A(v), yAt(v) - 0.32), { ...S, c: shade(S.c, 0.7) }, { up: [0, -1, 0], uv: (u, v) => [u * 8, A(v) * 9], ao: () => 0.55 });
  // one bay of the outer wall is missing near the end of the first turn: keep going straight there and the cob pops you out
  const deg = (d) => d / 360 / (turns + 0.25), OUT = [deg(297), deg(333)], LAPS = [[0, OUT[0]], [OUT[1], 1]], band = (u0, u1, f, st, o = {}) => b.grid(Math.round(steps * (u1 - u0)), 1, (u, w) => f(lerp(u0, u1, u), w), st, o);
  const wall = (R, sg, lo, hi, st, [u0, u1]) => band(u0, u1, (u, w) => { const p = at(R, A(u), yAt(u) + (w ? hi : lo)), q = at(sg, A(u), 0); return [p[0], Math.max(0, p[1]), p[2], q[0], 0, q[2]]; }, st, { uv: (u, w) => [A(lerp(u0, u1, u)) * R, w] });
  const P = { c: C[1], mat: MAT.CONCRETE, surf: SURF.NORIDE }; const lipS = { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.CONCRETE }; for (const l of LAPS) { wall(Rout + 0.25, 1, -0.45, 0.72, { ...P, c: C[0] }, l); wall(Rout, -1, 0, 0.72, P, l); } wall(Rout + 0.25, 1, -0.45, 0.02, lipS, OUT);
  const cap = { ...P, c: PAL.white, surf: SURF.CONCRETE }, top = (y) => (u, w) => at(Rout + w * 0.25, A(u), yAt(u) + y); band(...OUT, top(0.02), lipS);
  for (const [u0, u1] of LAPS) { band(u0, u1, top(0.72), cap); const n = Math.round(steps * (u1 - u0)); b.edge(Array.from({ length: n + 1 }, (_, i) => { const u = lerp(u0, u1, i / n); return at(Rout, A(u), yAt(u) + 0.74); }), { kind: 'ledge' }); }
  OUT.forEach((u, i) => { const E = [at(Rout, A(u), yAt(u)), at(Rout + 0.25, A(u), yAt(u)), at(Rout + 0.25, A(u), yAt(u) + 0.72), at(Rout, A(u), yAt(u) + 0.72)]; b.poly(i ? E.reverse() : E, lipS); });      // ends of the wall either side of the way out
  for (let i = 0; i < 4; i++) { const u = deg(281 + i * 11), v = deg(285 + i * 11), Q = (r, w) => at(r, A(w), yAt(w) + 0.05); b.quad(Q(8.9 + i * 0.8, u), Q(12.1 + i * 0.25, u), Q(12.1 + i * 0.25, v), Q(8.9 + i * 0.8, v), deco(PAL.hotPink, MAT.LANE)); }      // stripes point the way
  { const a = A(1), y = turns * lift; b.leaf([at(Rin, a, y - 0.3), at(Rout, a, y - 0.3), at(Rout, a, y + 3), at(Rin, a, y + 3)], deco(C[2], MAT.CONCRETE)); b.quad(at(Rin, a, y), at(Rout, a, y), at(Rout, a, y + 3), at(Rin, a, y + 3), { vis: false, surf: SURF.NORIDE }); }
  // straight in at the mouth, once round, out through the gap and on to the pavement; steer in towards the middle before the gap to keep climbing
  const ride = (d) => at(9.3, a0 + d / 360 * TAU, yAt(deg(d))), go = (x, y, z) => [x * Math.cos(a0) + z * Math.sin(a0), y, z * Math.cos(a0) - x * Math.sin(a0)];
  b.guide([go(-20, 0, 9.3), go(-8, 0, 9.3), ...Array.from({ length: 28 }, (_, i) => ride(i * 10))], { r: 3.4, k: 0.85 });
  b.guide([ride(268), go(-9.2, 2.6, 4), go(-9.15, 2.7, 9.3)], { r: 3, k: 0.7 });
  b.guide([go(-16.4, 0, 44), go(-16.4, 0, 41), go(-14, 0, 35), go(-10.6, 0, 26), go(-9.8, 0, 21), go(-10.6, 0, 16.5), go(-13, 0, 11), go(-14.7, 0, 5), go(-15.1, 0, -4)], { r: 3, k: 0.7 });      // from the landing out to the street. Whoever comes the other way is led round the cob, not under it
  b.guide(Array.from({ length: 48 }, (_, i) => { const v = lerp(deg(262), 1, i / 47); return at(7.6, A(v), yAt(v)); }), { r: 3, k: 0.6 });
  // the wedge under the first turn is boarded up where it gets too low to stand in. The boards slant, so whoever rolls in under there is turned back out instead of stopped
  { const v1 = deg(262), k = 17, G = { c: 0x7fae4a, mat: MAT.PAINT, surf: SURF.CONCRETE }; b.grid(k, 1, (u, w) => { const v = u * v1, p = at(Rout + 0.19, A(v), w * Math.max(0, yAt(v) - 0.44)); return [...p, Math.sin(A(v)), 0, Math.cos(A(v))]; }, G); const w = [[Rout + 0.19, 262], [9.7, 285], [9.2, 318], [Rin, 350]].map(([r, d]) => [0, yAt(deg(d)) - 0.3].map((y) => at(r, A(deg(d)), y))); for (let i = 0; i < 3; i++) b.quad(w[i][0], w[i + 1][0], w[i + 1][1], w[i][1], G); }
  b.cyl(0, 0, 0, Rin, base, Rin, 20, { c: shade(C[1], 0.9), mat: MAT.CONCRETE, surf: SURF.NORIDE }, { cap: false });
  for (let i = 0; i < 8; i++) { const a = a0 + (i + 0.5) * TAU / 8, x = 13.7 * Math.sin(a), z = 13.7 * Math.cos(a); b.box(x - 0.3, 0, z - 0.3, x + 0.3, base, z + 0.3, { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
  b.deck(Array.from({ length: 24 }, (_, i) => [12.6 * Math.sin(i * TAU / 24), 12.6 * Math.cos(i * TAU / 24)]), [], base, deco(shade(C[1], 0.6)), true);
  const Rf = (y) => { const t = (y - base) / (H - base); return t > 0.72 ? lerp(12.4, 7.2, ((t - 0.72) / 0.28) ** 2) : lerp(11.6, 12.4, Math.sin(t / 0.72 * Math.PI / 2)); };
  b.revolve(Array.from({ length: 13 }, (_, i) => { const y = lerp(base, H, i / 12); return [Rf(y) - 0.15, y]; }), 20, deco(shade(C[2], 0.62), MAT.PLAIN), { side: 'out' });
  // kernels: every flat bulges on its own balcony
  for (let f = 0; f < n; f++) for (let k = 0; k < petals; k++) {
    const y = base + f * per, a = (k + (f & 1) * 0.5) * TAU / petals, w = TAU / petals * 0.5, R0 = Rf(y), R1 = Rf(y + per), m = 1.25, c = r.pick(C), Q = (q, rr, yy) => at(rr, a + q * w, yy), st = { c, mat: MAT.DECO, aux: (f * 7 + k) & 255, solid: false };
    for (const s of [-1, 1]) { const na = a + s * w * 0.9, uv = s < 0 ? [[0, 0], [2, 0], [2, per], [0, per]] : [[2, 0], [4, 0], [4, per], [2, per]], p = s < 0 ? [Q(-1, R0 - 0.2, y), Q(0, R0 + m, y), Q(0, R1 + m, y + per * 0.86), Q(-1, R1 - 0.2, y + per * 0.86)] : [Q(0, R0 + m, y), Q(1, R0 - 0.2, y), Q(1, R1 - 0.2, y + per * 0.86), Q(0, R1 + m, y + per * 0.86)]; const i = p.map((q, j) => b.vert(...q, Math.sin(na), 0.05, Math.cos(na), ...uv[j], { ...b.S, ...st }, j < 2 ? 0.7 : 1)); b.tri(i[0], i[1], i[2], st); b.tri(i[0], i[2], i[3], st); }
    b.poly([Q(-1, R1 - 0.2, y + per * 0.86), Q(0, R1 + m, y + per * 0.86), Q(1, R1 - 0.2, y + per * 0.86), Q(0, R1 - 1.6, y + per)], deco(shade(c, 1.08)));
  }
  const rt = Rf(H); b.cyl(0, H, 0, rt, H + 1.6, rt * 0.9, 16, deco(C[2], MAT.CONCRETE)); b.revolve([[rt * 0.75, H + 1.6], [rt * 0.7, H + 4], [rt * 0.4, H + 6], [0.05, H + 6.8]], 16, deco(PAL.stuccoCream, MAT.FROST), { side: 'out' });
  // husks
  for (let i = 0; i < 7; i++) {
    const a = a0 + (i + 0.5) * TAU / 7, L = r.range(17, 27), w0 = 7.4, g = mixCol(0x7fae4a, 0xb7cf6a, r()), f = (u, v) => { const t = v, out = 13.6 + 4.6 * t * t, ww = w0 * Math.sqrt(1 - t) * (0.8 + t * 0.8), y = base - 4 + L * t - (t > 0.8 ? (t - 0.8) * 12 : 0), q = (u - 0.5) * ww, s = Math.sin(a), c = Math.cos(a), dip = out - Math.abs(u - 0.5) * 1.6; return [s * dip + c * q, y, c * dip - s * q]; };
    b.grid(2, 5, f, deco(g, MAT.LEAF), { up: [Math.sin(a), 0, Math.cos(a)] }); b.grid(2, 5, f, deco(shade(g, 0.75), MAT.LEAF), { up: [-Math.sin(a), 0, -Math.cos(a)] });
  }
  b.glow({ p: [0, H + 6, 0], c: WARM, r: 10, pool: 0 }); b.glow({ p: at(15, a0, 4), c: WARM, r: 2, pool: 16 });
  b.cyl(0, base, 0, 11.4, H, 7.4, 16, { vis: false, surf: SURF.NORIDE }, { cap: false });      // nothing flies through the flats
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4; b.cyl(5.6 * Math.sin(a), H + 1.4, 5.6 * Math.cos(a), 0.3, H + 7.2, 0.3, 6, deco(PAL.white, MAT.METAL)); }
  helipad(b, 0, H + 8, 0, 11, 'Twin Cobs'); elevator(b, at(18.5, a0 + Math.PI, 0), [0, H + 8, 3], 'Twin Cobs');
  return H;
}

/** A glass shaft whose roof is one tilted plane: h gives the height at each corner of the rectangle (nw, ne, se, sw). */
function slant(b, x0, z0, x1, z1, h, { c, aux = 0, y0 = 0, glow = PAL.turquoise } = {}) {
  const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], S = { c, mat: MAT.GLASS, aux };
  for (let i = 0; i < 4; i++) { const a = P[(i + 1) % 4], q = P[i], ha = h[(i + 1) % 4], hq = h[i], L = Math.hypot(a[0] - q[0], a[1] - q[1]); b.quad([a[0], y0, a[1]], [q[0], y0, q[1]], [q[0], hq, q[1]], [a[0], ha, a[1]], S, { uv: [[0, 0], [L, 0], [L, hq - y0], [0, ha - y0]], ao: [0.6, 0.6, 1, 1] }); }
  const T = P.map((p, i) => [p[0], h[i], p[1]]); b.poly([T[3], T[2], T[1], T[0]], deco(shade(c, 1.25), MAT.GLASS)); b.tube([...T, T[0]].map((p) => [p[0], p[1] + 0.1, p[2]]), 0.35, deco(glow, MAT.GLOW), { seg: 4 });
  band(b, [x0, z0, x1, z1], y0 + 4.6, 0.8, 0.5, { c: PAL.white, mat: MAT.METAL });
}
/** Four sails of teal and bronze glass leaning into the wind. y0 is the height of the plaza they stand on. */
export function glassCluster(b, y0 = 0) {
  // every sail keeps its own slope and stands TALL times as high
  const tall = (h) => { const m = (h[0] + h[1] + h[2] + h[3]) / 4; return h.map((v) => Math.round(m * TALL + v - m)); }, A = tall([118, 106, 98, 110]), peak = Math.max(...A) + 3;
  slant(b, 4.5, -10.5, 22.5, 7.5, A, { c: PAL.glassTeal, aux: 11, y0 });
  slant(b, -22.5, -7.5, -6, 9, tall([90, 98, 88, 80]), { c: PAL.glassBronze, aux: 50, y0, glow: CORAL });
  slant(b, 9, 12, 27, 27, tall([80, 88, 72, 66]), { c: 0x3f7f7a, aux: 120, y0 });
  slant(b, -18, 13.5, 1.5, 27, tall([94, 76, 68, 84]), { c: 0x7c654c, aux: 170, y0, glow: CORAL });
  // a fin runs up the tallest one, past its roof
  b.box(3.4, y0, -3, 4.6, peak - 8, -0.6, deco(PAL.white, MAT.METAL)); b.box(3.1, peak - 40, -3.2, 4.9, peak - 7, -0.4, deco(PAL.turquoise, MAT.GLOW), { faces: 'xXzZY' });
  b.glow({ p: [4, peak - 11, -2], c: PAL.turquoise, r: 9, pool: 0 });
  for (const x of [8, 19]) for (const z of [-6, 3]) b.cyl(x, peak - 30, z, 0.4, peak - 0.8, 0.4, 6, deco(PAL.white, MAT.METAL), { cap: false });
  helipad(b, 13.5, peak, -1.5, 11, 'The Glass Sail'); elevator(b, [-1, y0, 2], [13.5, peak, 1.5], 'The Glass Sail'); b.glow({ p: [2, y0 + 5, -13], c: 0x9fe8e0, r: 2.4, pool: 15 });
  for (const [r, w] of [[[4.5, -10.5, 22.5, 7.5], 'nw'], [[-22.5, -7.5, -6, 9], 'nw'], [[9, 12, 27, 27], 'ws'], [[-18, 13.5, 1.5, 27], 'ns']]) b.at(0, y0, 0, () => walls(b, r, w, (L) => { door(b, L / 2 - 1.2, { w: 2, h: 3, c: PAL.ink }); door(b, L / 2 + 1.2, { w: 2, h: 3, c: PAL.ink }); }));
}
export { roof };
