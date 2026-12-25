// Chrome Plaza: a polished granite square around the Big Bearing, a chrome skate wheel 11 m tall sunk into the paving and tilted back.
// The main line runs south down the middle: terrace, twelve steps, through the wheel, seven steps, sunken square.
import { spline, frames, circle, track, transition } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { palm, tree, bench, lamp, blob } from '../props.js';
import { TAU, DEG, lerp, smooth, clamp01 } from '../../core/math.js';

const C = { x: -80, z: 80 }, NO = SURF.NORIDE;                                     // everything below is measured from the middle of the plot
const TOP = 12 * 0.17, PIT = 7 * 0.17;                                            // terrace above, sunken square below
const GRANITE = [0xb9b2ae, 0xa49da0], DARK = 0x5f5a66, MARBLE = 0xf3ece0;
const WHEEL = { R: 5.5, r: 3, len: 6.8, tilt: 10 * DEG, y: 4.135, z: -1.7 };      // y, z: middle of the front face

const cells = (b, xs, zs, y, fn) => { for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const s = fn((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2, i, j); if (s) b.quad([xs[i], y, zs[j + 1]], [xs[i + 1], y, zs[j + 1]], [xs[i + 1], y, zs[j]], [xs[i], y, zs[j]], s); } };
const granite = (i, j) => ({ c: GRANITE[(i + j) % 2], mat: MAT.CONCRETE });
/** Painted ribbon on the ground, 1.5 cm up, to show where a line goes. */
const ribbon = (b, pts, w, c, y = 0.015) => b.sweep(frames(spline(pts.map((p) => [p[0], y, p[1]]), 1.6)), [[w / 2, 0], [-w / 2, 0]], { c, mat: MAT.LANE, solid: false });

/** Marble ledge along +Z with a light strip at its foot. Both ends run out in a wedge: ride at one head on and you are up on it, not on your face. */
function ledge(b, x, z, yaw, { w = 0.7, h = 0.45, len = 6, c = MARBLE, y = 0, light = PAL.turquoise } = {}) {
  const e = h * 3; b.at(x, y, z, yaw, () => {
    b.profile(-w / 2, w / 2, [[-e, 0], [0, h], [len, h], [len + e, 0]], { style: { c, mat: MAT.CONCRETE }, grind: 'xX' });
    for (const s of [-1, 1]) b.box(s * w / 2 - 0.012, 0.03, 0.12, s * w / 2 + 0.012, 0.08, len - 0.12, { c: light, mat: MAT.GLOW, solid: false, detail: true }, { faces: s < 0 ? 'xY' : 'XY' });
  });
}
/** Ledge that bends round an arc. a0..a1 degrees. */
function arcLedge(b, x, z, r, a0, a1, { w = 0.7, h = 0.45, c = MARBLE, light = PAL.hotPink } = {}) {
  const n = Math.ceil(Math.abs(a1 - a0) / 7), P = Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * DEG; return [r * Math.sin(a), 0, r * Math.cos(a)]; }), F = frames(P), S = { c, mat: MAT.CONCRETE };
  b.at(x, 0, z, () => {
    b.sweep(F, [[w / 2, 0], [w / 2, h], [-w / 2, h], [-w / 2, 0]], S, { smooth: false });
    for (const s of [-1, 1]) { const line = F.map((f) => [f.p[0] + f.l[0] * s * w / 2, h, f.p[2] + f.l[2] * s * w / 2]); b.edge(line, { kind: 'ledge' }); b.tube(line.map((p) => [p[0], h - 0.012, p[2]]), 0.02, { c: PAL.steelCoping, mat: MAT.METAL, solid: false }, { seg: 3, caps: false }); }
    b.tube(F.map((f) => [f.p[0] + f.l[0] * (w / 2 + 0.01), 0.05, f.p[2] + f.l[2] * (w / 2 + 0.01)]), 0.03, { c: light, mat: MAT.GLOW, solid: false, detail: true }, { seg: 3, caps: false });
    for (const [f, s] of [[F[0], -1], [F.at(-1), 1]]) { const q = (a, y) => [f.p[0] + f.l[0] * a, y, f.p[2] + f.l[2] * a], G = [q(w / 2, 0), q(-w / 2, 0), q(-w / 2, h), q(w / 2, h)]; b.poly(s > 0 ? G : G.reverse(), S); }
  });
}

/** The Big Bearing. Its bore is a six metre pipe you ride through, its sides blend into quarter pipes. */
function wheel(b) {
  const { R, r, len: L, tilt: t, y: oy, z: oz } = WHEEL, chrome = { c: 0xf2f4f6, mat: MAT.CHROME, surf: SURF.METAL }, sn = Math.sin(t), cs = Math.cos(t);
  const round = (cr, cy, q, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * DEG; return [cr + q * Math.cos(a), cy + q * Math.sin(a)]; });
  b.at(0, oy, oz, () => b.tilt(90 + t / DEG, 0, () => {
    const st = { ...chrome }, out = { side: 'out' };
    b.revolve([[r, L - 0.35], [r, 0.35], ...round(r + 0.35, 0.35, 0.35, 180, 270, 3).slice(1)], 48, st, { side: 'out' });
    b.revolve([[3.35, 0], [3.9, 0]], 48, { ...st, c: PAL.hotPink, mat: MAT.PAINT }, out);                 // the core shows as a painted ring
    b.revolve([[3.9, 0], [4.05, 0.16], [4.4, 0.16], ...round(R - 1.1, 1.1, 1.1, 270, 360, 7).slice(1), ...round(R - 1.1, L - 1.1, 1.1, 0, 90, 5), [4.05, L - 0.16], [3.9, L]], 48, st, out);
    b.revolve([[3.9, L], [3.35, L]], 48, { ...st, c: PAL.hotPink, mat: MAT.PAINT }, out);
    b.revolve([...round(r + 0.35, L - 0.35, 0.35, 90, 180, 3)], 48, st, out);
    for (const [y, d] of [[0, -0.07], [L, 0.07]]) { const P = [[3.86, y], [3.97, y + d], [4.09, y + 0.02 * Math.sign(d)]]; b.revolve(d < 0 ? P : P.reverse(), 40, { c: PAL.turquoise, mat: MAT.GLOW, solid: false }, out); }     // neon in the groove round the core
  }));
  // quarter pipes that rise to meet the tread where it stands vertical
  const s0 = 1.1, s1 = L - 1.1, eq = (s) => [oy - s * sn, oz + s * cs], n = 12;
  for (const g of [-1, 1]) {
    // the foot starts 2 cm under the paving for a clean edge, the top is tucked 3 cm into the tread so no light shows through the join
    const at = (u, v) => { const [q, z] = eq(lerp(s0, s1, v)), a = u * Math.PI / 2; return [g * (R - 0.03 + (q + 0.03) * (1 - Math.sin(a))), q * (1 - Math.cos(a)) - 0.02 * (1 - u), z, g * Math.sin(a), Math.cos(a), 0]; };
    b.grid(n, 5, at, chrome);
    b.coping([0, 0.25, 0.5, 0.75, 1].map((v) => { const p = at(1, v); return [p[0], p[1], p[2]]; }), [g, 0], { draw: false });
    // wings: the same curve unrolling to nothing at both ends, so you can carve on from the side
    for (const v of [0, 1]) {
      const [q, z] = eq(v ? s1 : s0), k = 5.5, w = (u, t) => { const A = lerp(4, 90, smooth(1 - t)) * DEG, a = u * A; return [g * (R - 0.03 + (q + 0.03) * (Math.sin(A) - Math.sin(a))), q * (1 - Math.cos(a)) - 0.02 * (1 - u), z + (v ? 1 : -1) * t * k]; };
      b.grid(8, 9, w, chrome); for (let i = 0; i < 9; i++) { const a = w(1, i / 9), c = w(1, (i + 1) / 9), P = [[a[0], 0, a[2]], [c[0], 0, c[2]], c, a]; b.poly((g > 0) === (v === 1) ? P : P.reverse(), { c: PAL.hotPink, mat: MAT.PAINT, surf: NO }); }
      const P = [[g * (R - 0.9), 0, z], [g * R, 0, z], [g * R, q, z], [g * (R - 0.9), q, z]]; b.poly((g > 0) === (v === 1) ? P : P.reverse(), { c: PAL.hotPink, mat: MAT.PAINT, surf: NO });
    }
  }
  // Aprons before and behind. The middle rolls into the bore and has its curve at the crest; further out the same sheet stands up into a small quarter,
  // so whoever arrives a little off line gets handed back instead of meeting the rim head on
  const X = [0, 0.7, 1.3, 1.9, 2.4, 2.9, 3.5, R - 0.03], hOut = 1.73, up = (x) => Math.sqrt(r * r - x * x), rim = (at, x) => [oy - at * sn - up(x) * cs, oz + at * cs - up(x) * sn];
  const apron = (g, at, run, lipZ, nv, roll) => {
    const h0 = rim(at, 0)[0], f = (u, v) => {
      const q = (u * 2 - 1) * 7, i = Math.min(6, Math.floor(Math.abs(q))), x = lerp(X[i], X[i + 1], Math.abs(q) - i), [hr, zr] = rim(at, Math.min(x, 2.7)), o = clamp01((x - 2.7) / 0.7), h = lerp(hr, hOut, o), m = smooth(clamp01((x - 0.6) / 2.6)), a = v * Math.PI / 2;
      return [Math.sign(q) * x, lerp(h0 * roll(v) + (h - h0) * smooth(v), h * (1 - Math.cos(a)), m) - 0.02 * (1 - v), lerp(zr, lipZ, o) + g * lerp(run * (1 - v), h * (1 - Math.sin(a)), m)];
    };
    b.grid(14, nv, f, { c: PAL.turquoise, mat: MAT.PAINT }, { uv: (u, v) => [u * 11, v * run] });
    for (const s of [-1, 1]) { b.coping([[s * 3.4, hOut, lipZ], [s * X[7], hOut, lipZ]], [0, g], { c: PAL.hotPink }); const P = [[s * 2.7, hOut, lipZ], [s * X[7], hOut, lipZ], [s * X[7], hOut, lipZ - g], [s * 2.7, hOut, lipZ - g]]; b.poly(s * g > 0 ? P : P.reverse(), { c: PAL.hotPink, mat: MAT.PAINT }); }
    return [h0, rim(at, 0)[1]];
  };
  const run = 5.4, crest = apron(-1, 0.35, run, -2.15, 9, (v) => v * v * (1.6 - 0.6 * v)); apron(1, L - 0.35, 4.4, 4.8, 8, smooth);
  // from the foot of the steps the middle leads into the bore, the outsides lead round it and up the chrome flanks
  b.guide([[0, TOP, -24], [0, TOP, -17], [0, 0, -12], [0, 0, crest[1] - run], [0, crest[0], crest[1]], [0, 0, 4.6], [0, 0, 12]], { r: 4.5, k: 0.7 });
  for (const g of [-1, 1]) b.guide([[g * 6.4, 0, -13], [g * 8.6, 0, -8.5], [g * 9.8, 0, -3], [g * 9.8, 0, 4], [g * 10.6, 0, 11]], { r: 2.6, k: 0.5 });
  b.glow({ p: [0, 7.6, -1.9], c: 0x25c0b7, r: 3, pool: 16 }); b.glow({ p: [0, 5.4, 6.3], c: 0xff4f8b, r: 2.6, pool: 15 });
}

function terrace(b) {
  const Z0 = -28, Z1 = -17, X = 23, foot = Z0 + 0.35 + Math.sqrt(1.5 * 1.5 - 0.5 * 0.5);
  cells(b, [-X, -19, -14, -9, -5, -2, 2, 5, 9, 14, 19, X], [foot, -23.8, -20.4, Z1], TOP, (x, z, i, j) => (i === 5 ? { c: PAL.hotPink, mat: MAT.PAINT } : { c: (i + j) % 2 ? MARBLE : 0xe3cfc0, mat: MAT.CONCRETE }));
  b.box(-X, 0, Z0, X, TOP, Z1, { c: DARK, mat: MAT.CONCRETE }, { faces: 'xXzZ' });
  const L = 12 * 0.32, S = { c: MARBLE, mat: MAT.CONCRETE }, wedge = (x, w, P) => b.at(x, 0, 0, () => b.profile(-w / 2, w / 2, P, { base: (z) => (z < Z1 ? TOP : 0), style: S, grind: 'xX' }));
  for (const g of [-1, 1]) {
    b.edge([[g * 20.2, TOP, Z1], [g * X, TOP, Z1]], { kind: 'ledge' });
    b.at(g * 32.6, 0, -22.5, g < 0 ? 90 : 270, () => b.bank({ w: 11, len: 9.6, h: TOP, back: false, style: S, sideStyle: { c: DARK } }));
    b.at(g * 14, 0, -12, 180, () => b.bank({ w: 12, len: 5, h: TOP, back: false, style: { c: g < 0 ? PAL.turquoise : PAL.mustard, mat: MAT.PAINT }, sideStyle: { c: DARK, mat: MAT.CONCRETE } }));
    // ledges down the banks and beside the steps, low enough to roll over for people who wander across
    wedge(g * 14, 0.7, [[-19.6, TOP], [-18.4, TOP + 0.22], [Z1, TOP + 0.22], [-12, 0.23], [-10.4, 0.23], [-9.6, 0]]);
    wedge(g * 7.75, 0.5, [[-18.8, TOP], [-17.6, TOP + 0.22], [Z1, TOP + 0.22], [Z1 + L, 0.23], [Z1 + L + 0.8, 0]]);
  }
  // steps from bank to bank. Down the middle a pink ramp: from above its lip throws you over all twelve, from below it is the way back up
  b.at(0, 0, Z1, () => b.stairs({ w: 15, n: 12, rise: 0.17, run: 0.32, rails: [-2.9, 2.9], sides: false, style: { c: 0xd8d0c8, mat: MAT.CONCRETE } }));
  const up = track(Z1 - 2.474, TOP, 0).arc(12, 11.9).pts, down = track(Z1, up.at(-1)[1], -26.5).lineToY(0.53).arc(0, 5).pts;
  b.profile(-2, 2, [...up, ...down], { base: (z) => (z < Z1 + 0.01 ? TOP : Math.max(0, TOP * (1 - (z - Z1) / L) - 0.17)), style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: { c: DARK, mat: MAT.CONCRETE } });
  // the back of the terrace is one long chrome quarter: turn round and it hands you back to the steps. Low enough for the camera at the start to see the board over it
  b.at(0, TOP, foot, 180, () => b.quarter({ w: X * 2, R: 1.5, h: 1, deck: 0.35, style: { c: 0xf2f4f6, mat: MAT.CHROME }, sideStyle: { c: DARK, mat: MAT.CONCRETE }, deckStyle: S }));
  // its ends, and those of the flower beds, run out in slopes: people come flying across from the corkscrew
  const Q = transition(1.5, 1); for (const g of [-1, 1]) {
    const o = (t) => [g * (X + 3.5 * t.y), TOP - 3.5 * t.y * TOP / 9.6, foot - t.d], n = (t) => [g * X, TOP + t.y, foot - t.d], C = { c: 0xf2f4f6, mat: MAT.CHROME }, both = (P, s) => b.poly(g > 0 ? P : P.reverse(), s);
    for (let i = 0; i < Q.length - 1; i++) both(i ? [n(Q[i + 1]), n(Q[i]), o(Q[i]), o(Q[i + 1])] : [n(Q[1]), n(Q[0]), o(Q[1])], C);
    const e = Q.at(-1), back = (p) => [p[0], p[1], Z0]; both([back(n(e)), n(e), o(e), back(o(e))], C); const F = [back(n(e)), back(o(e)), [g * X, TOP, Z0]]; b.poly(g > 0 ? F : F.reverse(), { c: DARK, mat: MAT.CONCRETE });
    for (const [x, d] of [[X, 1.5], [8, -1.5]]) { const P = [[g * x, 0.5, Z0 - 1.2], [g * x, 0.5, Z0], [g * (x + d), 0, Z0], [g * (x + d), 0, Z0 - 1.2]]; b.poly(g * d > 0 ? P : P.reverse(), S); }
  }
  b.box(-7.6, TOP + 0.82, Z0 - 1.1, 7.6, TOP + 1, Z0, S, { faces: 'xXyYz' });      // balcony over the name: fills the foot of the first picture
  // flower beds and palms at its foot on the street side
  for (const g of [-1, 1]) {
    b.box(Math.min(g * 8, g * X), 0, Z0 - 1.2, Math.max(g * 8, g * X), 0.5, Z0, S, { faces: 'xXYz', grind: 'z', top: { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS } });
    for (let i = 0; i < 5; i++) blob(b, g * (9.4 + i * 3), 0.68, Z0 - 0.62, 0.5, i % 3 ? PAL.hedge : 0xd9628f, i, 0.75);
    for (const x of [10.9, 19.9]) b.at(g * x, 0.45, Z0 - 0.62, () => palm(b, { h: 9.2 + x % 1.3, seed: x + 40 }));
  }
  for (const x of [-11, 6.4]) ledge(b, x, -22.4, 90, { y: TOP, h: 0.22, len: 4.6, w: 0.8, light: PAL.mustard });
  b.at(0, 0.32, Z0 - 0.03, () => b.sign({ text: 'CHROME PLAZA', w: 13, h: 1.5, back: false, glow: true, style: { bg: '#5f5a66', fg: '#f6f1e6', border: '#25c0b7' } }));
}

function square(b) {
  const x = 11, z0 = 13 + 7 * 0.32, z1 = 29.4, zb = 26, y = -PIT, wall = { c: DARK, mat: MAT.CONCRETE };
  cells(b, [-7.6, -6, -2, 2, 6, x], [z0, 18.5, 21.75, 25, zb], y, (u, w, i, j) => (Math.abs(u) < 6 && w > 25 ? null : { c: (i + j) % 2 ? 0x8f7f9c : 0xcdbfd0, mat: MAT.CONCRETE }));
  b.at(0, y, 13, () => b.stairs({ w: 8, n: 7, rise: 0.17, run: 0.32, rails: [0], sides: false, style: { c: 0xd8d0c8, mat: MAT.CONCRETE } }));
  // rideable all round: banks either side of the steps, to the south and to the west. Only the east has a wall, with seats to grind
  const S = { c: PAL.mustard, mat: MAT.PAINT }, W = { c: PAL.stuccoCoral, mat: MAT.PAINT }, N = { c: PAL.turquoise, mat: MAT.PAINT };
  b.quad([-7.6, y, zb], [-x, 0, z1], [x, 0, z1], [x, y, zb], S); b.quad([-x, 0, z0], [-x, 0, z1], [-7.6, y, zb], [-7.6, y, z0], W);
  b.quad([-7.6, y, z0], [-4, y, z0], [-4, 0, 13], [-7.6, 0, 13], N); b.quad([4, y, z0], [x, y, z0], [x, 0, 13], [4, 0, 13], N); b.poly([[-7.6, y, z0], [-7.6, 0, 13], [-x, 0, 13]], N); b.poly([[-7.6, y, z0], [-x, 0, 13], [-x, 0, z0]], W);
  for (const g of [-1, 1]) b.at(g * 4.25, 0, 0, () => b.profile(-0.25, 0.25, [[11.4, 0], [12.6, 0.22], [13, 0.22], [z0, y + 0.23], [z0 + 0.3, y + 0.23], [z0 + 1.2, y]], { base: (z) => (z < 13 ? 0 : y), style: { c: MARBLE, mat: MAT.CONCRETE }, grind: 'xX' }));
  b.poly([[x, y, zb], [x, 0, z1], [x, 0, 13], [x, y, z0]], wall);
  for (const [h, d] of [[0.42, 2.4], [0.8, 1.3]]) b.profile(x - d, x, [[z0 + 0.1, y], [z0 + 0.1 + h * 3, y + h], [zb - 0.3 - h * 3, y + h], [zb - 0.3, y]], { base: y, style: { c: MARBLE, mat: MAT.CONCRETE }, grind: 'x' });
  b.edge([[x, 0, 13], [x, 0, z1]], { kind: 'ledge' });
  b.box(-5.4, y, 18.6, -2.6, y + 0.22, 23.4, { c: PAL.hotPink, mat: MAT.PAINT }, { grind: 'xXzZ' }); ledge(b, 5.2, 18.9, 0, { y, h: 0.45, len: 3.4 });
  for (const u of [-6, 6]) b.glow({ p: [u, y + 0.6, 20], c: 0xffb469, r: 0.8, pool: 11 });
  // the end of the main line: a quarter that sends you up and back towards the bearing instead of out into the traffic. From the street it is a ramp in
  const q = 6, h = 2.6, H = y + h;
  b.at(0, y, 25, () => b.quarter({ w: q * 2, R: h, h, deck: 1, back: false, style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: wall, deckStyle: { c: MARBLE, mat: MAT.CONCRETE } }));
  b.quad([q, 0, 32.2], [q, H, 28.6], [-q, H, 28.6], [-q, 0, 32.2], { c: PAL.turquoise, mat: MAT.PAINT }); for (const g of [-1, 1]) { const P = [[g * q, 0, 28.6], [g * q, 0, 32.2], [g * q, H, 28.6]]; b.poly(g > 0 ? P.reverse() : P, wall); }
}

/** Round fountain, dry enough to skate: shallow bank up to a grindable rim, tiled dish inside. */
function fountain(b, x, z) {
  b.at(x, 0, z, () => {
    b.revolve([[4.7, 0.55], [6.2, 0]], 40, { c: PAL.mustard, mat: MAT.PAINT }, { side: 'in', uv: (a, w) => [a * 6, w] }); b.revolve([[4.1, 0.55], [4.7, 0.55]], 40, { c: MARBLE, mat: MAT.CONCRETE }, { side: 'in' });
    b.revolve([[0, 0.12], [2.6, 0.12], [4.1, 0.55]], 40, { c: 0x5cc9cf, mat: MAT.TILE }, { side: 'in' });
    for (const r of [4.7, 4.1]) b.edge(circle(r, 40).map((p) => [p[0], 0.55, p[1]]), { kind: 'ledge', closed: true });
    b.revolve([[0.34, 0.9], [2.3, 0.12]], 16, { c: MARBLE, mat: MAT.CONCRETE }); b.cyl(0, 0.8, 0, 0.34, 2.3, 0.3, 10, { c: PAL.flagBlue, mat: MAT.WATERFALL, solid: false }, { cap: false });     // a cone to hop over, straight through the water
    b.cyl(0, 2.3, 0, 0.5, 2.5, 1.1, 16, { c: 0xf2f4f6, mat: MAT.CHROME, solid: false }, { base: true }); b.at(0, 3.1, 0, () => b.grid(16, 10, (u, v) => { const a = u * TAU, q = v * Math.PI, n = [Math.sin(q) * Math.sin(a), Math.cos(q), Math.sin(q) * Math.cos(a)]; return [...n.map((k) => k * 0.75), ...n]; }, { c: 0xf2f4f6, mat: MAT.CHROME, solid: false }, { closeU: true }));
    b.glow({ p: [0, 1.5, 0], c: 0x59d9ff, r: 2.2, pool: 13 });
  });
}

function east(b) {
  // three heights, three lines, all rideable north to south or back
  ledge(b, 14.8, -5.5, 0, { h: 0.23, len: 7, w: 1 }); ledge(b, 20, -7, 0, { h: 0.42, len: 6, w: 0.8, light: PAL.hotPink }); ledge(b, 20, 4.5, 0, { h: 0.42, len: 5, w: 0.8, light: PAL.hotPink }); ledge(b, 25.4, -5, 0, { h: 0.62, len: 5, w: 0.8, light: PAL.mustard });
  b.box(13.2, 0, 6, 15.8, 0.22, 12.5, { c: PAL.cobalt, mat: MAT.PAINT }, { grind: 'xXzZ' }); b.box(24, 0, 5, 26.8, 0.22, 10.5, { c: PAL.hotPink, mat: MAT.PAINT }, { grind: 'xXzZ' });
  b.at(21, 0, 17, () => b.funbox({ w: 4, h: 0.95, up: 3.2, top: 3.6, down: 3.2, side: 2.4, ledge: true, style: { c: PAL.turquoise, mat: MAT.PAINT } }));
}
function west(b) {
  fountain(b, -20.5, 0.5);
  // two arcs round a tree, open towards the main line, so whoever drifts over here rides in between them; the bed in the middle is a hump, not a kerb
  arcLedge(b, -21.5, 21, 7, 112, 248, { h: 0.23 }); arcLedge(b, -21.5, 21, 7, 292, 428, { h: 0.23, light: PAL.turquoise });
  b.at(-21.5, 0, 21, () => { b.revolve([[0, 0.62], [2.2, 0.55], [3.9, -0.02]], 24, { c: PAL.grass, mat: MAT.GRASS, surf: SURF.CONCRETE }); b.at(0, 0.55, 0, () => tree(b, { h: 6.5, r: 2.4, seed: 5, c: 0xc98a3c })); for (let i = 0; i < 6; i++) { const a = TAU * (i + 0.5) / 6; blob(b, 1.1 * Math.sin(a), 0.8, 1.1 * Math.cos(a), 0.45, i % 2 ? PAL.hedge : 0xd9628f, i + 20, 0.8); } });
}

export function build(b) {
  b.at(C.x, 0, C.z, () => {
    cells(b, [-33, -28, -23, -17, -11, -4, 4, 11, 17, 23, 28, 33], [-33, -28, -20, -17, -12, -6, 0, 6, 13, 13 + 7 * 0.32, 22, 29.4, 33], 0, (x, z, i, j) => {
      if (Math.abs(x) < 11 && z > 13 && z < 29.4 || Math.abs(x) < 23 && z > -28 && z < -17) return null;
      return granite(i, j);
    });
    terrace(b); wheel(b); square(b); east(b); west(b);
    for (const g of [-1, 1]) ribbon(b, [[g * 31, -11], [g * 27, -9.6], [g * 12, -9.6], [g * 10.8, -2], [g * 11, 8], [g * 13, 13.6], [g * 13, 24], [g * 16, 31], [g * 32, 31]], 0.45, g < 0 ? PAL.hotPink : PAL.mustard);
    ribbon(b, [[-32, -30.4], [0, -30.4], [32, -30.4]], 0.45, PAL.turquoise);
    for (const [x, z, yaw] of [[-30.5, -15, 90], [30.5, -15, 270], [-31, 10, 90], [31, 10, 270], [-13, 30.6, 180], [13, 30.6, 180]]) b.at(x, 0, z, yaw, () => lamp(b, { h: 6, kind: 'globe', c: DARK }));
    for (const [x, z, yaw] of [[-29.5, -4, 90], [-29.5, 3, 90], [30, -4, 270], [30, 3, 270], [-9, 31.6, 0], [9, 31.6, 0]]) b.at(x, 0, z, yaw, () => bench(b, { c: PAL.woodDeck }));
    for (const [x, z, s] of [[-31, 15, 1], [-31, 27, 2], [31, 15, 3], [31, 27, 4], [-31, -8, 5], [31, -8, 6]]) b.at(x, 0, z, () => { b.box(-0.9, 0, -0.9, 0.9, 0.23, 0.9, { c: MARBLE, mat: MAT.CONCRETE }, { grind: 'xXzZ', top: { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS } }); b.at(0, 0.18, 0, () => palm(b, { h: 8.5 + s % 3, seed: s + 60 })); });
    b.at(21.6, 0.55, -16.96, 180, () => b.sign({ text: 'THE BIG BEARING\nplease spin responsibly', w: 2.4, h: 1.1, res: 0.5, back: false, style: { bg: '#f3ece0', fg: '#26222e', font: 'sans' } }));
    b.spawn({ id: 'chrome', name: 'Chrome Plaza', p: [0, TOP, -24.9], yaw: 0, order: 10, icon: 'wheel', desc: 'Granite ledges, two stair sets and a chrome wheel you can ride through.' });
    b.zone({ name: 'Chrome Plaza', sub: 'Shiny side up', box: [-33, -3, -33, 33, 30, 33] });
    b.gap({ name: 'The Whole Dozen', pts: 500, a: [-7.5, TOP - 0.3, -19, 7.5, TOP + 3, -16.4], b: [-7.5, -0.2, -13.6, 7.5, 2, -3] });
    b.gap({ name: 'Lucky Seven', pts: 300, a: [-5, -0.2, 11, 5, 3, 13.6], b: [-6, -PIT - 0.1, 15, 6, -PIT + 0.6, 27] });
    b.gap({ name: 'Loose Bearing', pts: 700, a: [-3.5, 0.5, -4.5, 3.5, 3, 0], b: [-6, -0.2, 0.5, 6, 2, 12] });
    b.gap({ name: 'Off the Rim', pts: 400, a: [-26, 0.3, -6, -15, 2, 7], b: [-33, -0.2, -13, -10, 0.2, 14] });
  });
}
