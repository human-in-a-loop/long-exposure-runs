// The Park It Garage: five levels joined by ramps that all turn left on the way up. A roll-in on the roof feeds a leap onto a big bank in the yard.
// Block frame: x -28..28, z -29..12 is the building; the bank fills the yard to the south.
import { MAT, SURF, PAL } from '../materials.js';
import { track } from '../kit.js';
import { deco, walls, awning, sign } from './common.js';
import { lamp, palm } from '../props.js';

const LV = 3, N = 4, X0 = -28, X1 = 28, Z0 = -29, Z1 = 12, RX = 18, T = 0.3, IN = 0.25, H = N * LV, OUT = 13;      // OUT: half the width of the way off the roof
const COL = [PAL.turquoise, PAL.mustard, PAL.hotPink, PAL.cobalt];
/** Ramp k climbs from level k to k + 1: even ones along the south wall heading east, odd ones along the north wall heading west. */
const strip = (k) => (k % 2 ? [Z0 + IN, Z0 + 7.5] : [Z1 - 7.5, Z1 - IN]);

export function garage(b) {
  const floor = { c: PAL.concrete, mat: MAT.CONCRETE }, out = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]];
  for (let k = 1; k <= N; k++) {
    const [a, e] = strip(k - 1), d = k % 2 ? 1 : -1, h = [[-12 * d, a], [RX * d, a], [RX * d, e], [-12 * d, e]], y = k * LV;
    b.prism(out, y - T, y, { ...floor, c: k === N ? PAL.concreteWarm : PAL.concrete }, { holes: [h], bottom: true });
    // low walls round the hole: sit on them, grind them, hop them
    const g = d > 0 ? a - 0.3 : e, L = { c: COL[(k + 1) % 4], mat: MAT.PAINT, surf: SURF.CONCRETE }, q = [Math.min(-12 * d, RX * d), Math.max(-12 * d, RX * d)]; b.box(q[0], y, g, q[1], y + 0.45, g + 0.3, L, { grind: 'zZ' }); const x = -12 * d - (d > 0 ? 0.3 : 0); b.box(x, y, a, x + 0.3, y + 0.45, e, L); b.at(-12.3 * d, y, (a + e) / 2, 90 * d, () => b.profile((a - e) / 2, (e - a) / 2, [[-1.5, 0], [0, 0.46]], { style: L, sideStyle: L, ends: false }));      // a wedge up to the end wall: hop in from here
  }
  for (let k = 0; k < N; k++) ramp(b, k);
  shell(b); columns(b); paint(b); rollIn(b); leap(b); scoop(b); spiral(b); valet(b); dress(b);
}
function ramp(b, k) {
  const [a, e] = strip(k), d = k % 2 ? -1 : 1, y0 = k * LV, y1 = y0 + LV, S = { c: PAL.concreteCool, mat: MAT.CONCRETE }, M = { c: COL[k], mat: MAT.PAINT, surf: SURF.CONCRETE };
  const P = (t, z, dy = 0) => [lerpX(t, d), y0 + t * LV + dy, z];
  const turn = (q) => (d > 0 ? q : q.reverse()); b.poly(turn([P(0, e), P(1, e), P(1, a), P(0, a)]), S); b.poly(turn([P(0.1, a, -T), P(1, a, -T), P(1, e, -T), P(0.1, e, -T)]), { ...S, c: PAL.concreteDark, solid: false });
  const inner = d > 0 ? a : e, outer = d > 0 ? e : a, face = (z, s) => { const p = [[-RX * d, y0, z], [RX * d, y0, z], [RX * d, y1, z]]; b.poly((s > 0) === (d > 0) ? p : p.reverse(), M); }; face(inner, d > 0 ? -1 : 1); face(outer, d > 0 ? 1 : -1);
  b.quad([RX * d, y0, d > 0 ? e : a], [RX * d, y0, d > 0 ? a : e], [RX * d, y1 - T, d > 0 ? a : e], [RX * d, y1 - T, d > 0 ? e : a], M);
  // sloping guard on the street side
  const zo = d > 0 ? Z1 - IN : Z0 + IN, zi = d > 0 ? Z1 : Z0, W = { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE }, wall = (z, s) => { const p = [P(0, z, -T), P(1, z, -T), P(1, z, 0.95), P(0, z, 0.95)]; b.poly((s > 0) === (d > 0) ? p : p.reverse(), W); }; wall(zo, d > 0 ? -1 : 1); wall(zi, d > 0 ? 1 : -1); { const p = [P(0, Math.max(zo, zi), 0.95), P(1, Math.max(zo, zi), 0.95), P(1, Math.min(zo, zi), 0.95), P(0, Math.min(zo, zi), 0.95)]; b.poly(d > 0 ? p : p.reverse(), W); }
}
const lerpX = (t, d) => (-RX + 2 * RX * t) * d;

/** Street walls: cream bands with coloured lines. Openings: ways in on the ground, the valet jump on level 1, the leap off the roof. */
function shell(b) {
  const open = (k, s) => (k === 0 ? (s === 'w' ? [[4.4, 11.9], [-19, -11]] : s === 'e' ? [[-14, -4], [4.4, 11.9]] : s === 'n' ? [[-26, -20], [20, 26]] : [[20, 26]]) : k === 1 && s === 'w' ? [[-13, -4]] : k === N && s === 's' ? [[-OUT, OUT]] : k === N && s === 'n' ? [[-14, 11.6]] : []);      // above the scoop there is no parapet: it would catch the board and tip people into the street
  walls(b, [X0, Z0, X1, Z1], 'nsew', (L, s) => {
    const to = { s: (v) => v - X0, n: (v) => X1 - v, e: (v) => Z1 - v, w: (v) => v - Z0 }[s];
    for (let k = 0; k <= N; k++) {
      const y = k * LV, cuts = open(k, s).map((q) => q.map(to).sort((p, r) => p - r)).sort((p, r) => p[0] - r[0]); let x = 0;
      for (const [p, q] of [...cuts, [L, L]]) { if (p - x > 0.05) { b.box(x, y, -IN, p, y + 0.95, 0, { c: PAL.stuccoCream, mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { grind: 'z' }); b.box(x, y + 0.5, 0, p, y + 0.72, 0.05, deco(COL[k % 4], MAT.PLAIN), { faces: 'ZYyxX' }); } x = q; }
      if (k) b.quad([0, y - T, 0.02], [L, y - T, 0.02], [L, y, 0.02], [0, y, 0.02], deco(PAL.white, MAT.CONCRETE));
    }
  });
}
function columns(b) {
  const C = { c: PAL.white, mat: MAT.CONCRETE, surf: SURF.NORIDE };
  for (const x of [-18.4, -6, 6, 18.4]) for (const z of [Z0 + 7.9, Z1 - 7.9]) for (let k = 0; k < N; k++) { b.box(x - 0.22, k * LV, z - 0.22, x + 0.22, (k + 1) * LV - T, z + 0.22, C, { faces: 'xXzZ' }); b.box(x - 0.24, k * LV + 0.5, z - 0.24, x + 0.24, k * LV + 1.3, z + 0.24, deco(COL[k], MAT.PLAIN, { detail: true }), { faces: 'xXzZ' }); }
  for (const x of [X0 + 0.3, X1 - 0.3]) for (const z of [Z0 + 0.3, -2, Z1 - 0.3]) b.box(x - 0.3, 0, z - 0.3, x + 0.3, H - T, z + 0.3, C, { faces: 'xXzZ' });
}
function paint(b) {
  const L = deco(PAL.white, MAT.LANE, { detail: true }), A = deco(PAL.mustard, MAT.LANE, { detail: true });
  for (let k = 0; k <= N; k++) { const y = k * LV + 0.014; for (const z of [Z0 + 9, Z1 - 13.5]) for (let i = 0; i < 9; i++) { const x = -14 + i * 3.4; if (k === N && Math.abs(x) < 9) continue; b.quad([x, y, z + 4.6], [x + 0.12, y, z + 4.6], [x + 0.12, y, z], [x, y, z], L); } }
  for (let k = 0; k < N; k++) { const [a, e] = strip(k), d = k % 2 ? -1 : 1, z = (a + e) / 2; for (let i = 0; i < 4; i++) { const t = 0.15 + i * 0.2, x = lerpX(t, d), y = (k + t) * LV + 0.02, s = 1.6 * d, dy = 1.6 / (2 * RX) * LV, p = [[x, y, z - 1], [x, y, z - 0.6], [x + s, y + dy, z], [x, y, z + 0.6], [x, y, z + 1], [x + s * 1.5, y + dy * 1.5, z]]; for (const q of [[p[1], p[0], p[5], p[2]], [p[2], p[5], p[4], p[3]]]) b.poly(d > 0 ? q.slice().reverse() : q, A); } }
  for (let i = 0; i < 4; i++) { const z = -9.4 + i * 4.2, y = H + 0.016, w = 2.6 + i * 0.9; b.poly([[-w, y, z + 0.9], [0, y, z + 3.1], [0, y, z + 1.9], [-w, y, z - 0.3]], deco(PAL.hotPink, MAT.PAINT)); b.poly([[0, y, z + 3.1], [w, y, z + 0.9], [w, y, z - 0.3], [0, y, z + 1.9]], deco(PAL.hotPink, MAT.PAINT)); }
}
/** Where you start: a small hill, so gravity does the first push and nobody stands about wondering. Its back edge hangs over the ramp hole. */
function rollIn(b) {
  const w = 3.6, z = Z0 + 7.85, S = { c: PAL.mustard, mat: MAT.PAINT }, side = { c: PAL.turquoise, mat: MAT.BRICK }, P = track(z, H + 1.5, 0).line(4).arc(-19, 5).lineToY(H + 0.38).arc(0, 7).pts; P[P.length - 1][1] = H + 0.005;
  b.profile(-w, w, P, { base: H, style: S, sideStyle: side, sides: false });
  for (const s of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const at = ([zz, y], k) => [s * (w + k * (y - H) * 1.5), k ? H : y, zz], q = [at(P[i], 0), at(P[i], 1), at(P[i + 1], 1), at(P[i + 1], 0)]; b.poly(s > 0 ? q.reverse() : q, { ...side, mat: MAT.PAINT }); }      // sloping sides: you can ride up them from the roof
  for (const s of [-1, 1]) for (let i = 1; i < P.length - 1; i++) { const a = P[i], e = P[i + 1], x = s * (w - 0.35); b.quad([x - 0.2, a[1] + 0.015, a[0]], [x - 0.2, e[1] + 0.015, e[0]], [x + 0.2, e[1] + 0.015, e[0]], [x + 0.2, a[1] + 0.015, a[0]], deco(PAL.white, MAT.PAINT, { detail: true })); }
  b.guide([[0, H, -10], [0, H, Z1]], { r: 14, k: 0.6 });
}
/** Roof to bank: a kicker, a short hole and 2 m of drop, then 38 degrees all the way down. The bottom is a mattress for people who overcook it. */
function leap(b) {
  const w = OUT, kick = 0.35, y = H - 2, z = Z1 + 2.2, t = track(z, y, 0).line(0.5).arc(-38, 3); t.lineToY(1.75).arc(0, 8).lineToZ(31.4);
  const P = t.pts, soft = P.findIndex((p) => p[1] < 3.2), end = P[P.length - 1]; for (const p of P) p[1] = Math.max(0.02, p[1] - end[1] + 0.02);
  const S = { c: PAL.stuccoSky, mat: MAT.PAINT }, side = { c: PAL.turquoise, mat: MAT.BRICK };
  b.profile(-w, w, P.slice(0, soft + 1), { style: S, sideStyle: side, ends: false }); b.profile(-w, w, P.slice(soft), { style: { c: PAL.hotPink, mat: MAT.PAINT, surf: SURF.SOFT }, sideStyle: { c: PAL.plum, mat: MAT.PLAIN }, ends: false });
  const [z0, y0] = P[0]; b.quad([w, 0, z0], [-w, 0, z0], [-w, y0, z0], [w, y0, z0], { c: PAL.turquoise, mat: MAT.BRICK }); for (const s of [-1, 1]) b.edge(P.slice(0, -8).map((p) => [s * w, p[1], p[0]]), { kind: 'ledge' });
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], e = P[i + 1]; for (const x of [-w, w - 0.5, -0.25]) b.quad([x, a[1] + 0.015, a[0]], [x, e[1] + 0.015, e[0]], [x + 0.5, e[1] + 0.015, e[0]], [x + 0.5, a[1] + 0.015, a[0]], deco(PAL.white, MAT.PAINT)); }
  // the take-off: a pink band across the roof, so you can see it coming from the start
  b.profile(-w, w, [[Z1 - 4.5, H + 0.004], [Z1, H + kick]], { base: H, style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: side, ends: true }); b.box(-w - 0.05, H + kick - 0.2, Z1 - 0.05, w + 0.05, H + kick + 0.014, Z1 + 0.05, deco(PAL.mustard, MAT.METAL), { faces: 'YZ' });
  // the walls beside it curve, so whoever misses the middle is turned round instead of stopped
  for (const s of [-1, 1]) b.at(s * (OUT + X1 - IN) / 2, H, Z1 - IN - 0.03 - 1.9, () => b.quarter({ w: X1 - IN - OUT, R: 1.9, h: 2.8, deck: 0, coping: false, style: { c: PAL.turquoise, mat: MAT.PAINT }, sideStyle: { c: PAL.stuccoCream, mat: MAT.CONCRETE } }));
  for (const s of [-1, 1]) b.box(s * (OUT + 0.35) - 0.14, H + 2.8, Z1 - 0.4, s * (OUT + 0.35) + 0.14, H + 6.6, Z1 - 0.12, deco(PAL.plum, MAT.METAL), { faces: 'xXzZ' });
  b.box(-OUT - 0.5, H + 6.6, Z1 - 0.44, OUT + 0.5, H + 6.95, Z1 - 0.08, deco(PAL.plum, MAT.METAL)); b.at(0, H + 5.3, Z1 - 0.5, () => sign(b, 'roofExit', { text: 'EXIT\nDO NOT BRAKE', w: 8.4, h: 2.4, style: { bg: '#f2ac2e', fg: '#26222e', border: '#26222e' }, glow: true, res: 0.6 }));
  b.gap({ name: 'Exit Through the Roof', pts: 2000, a: [-w - 0.5, H - 0.3, Z1 - 5, w + 0.5, H + 2, Z1 + 0.6], b: [-w, -0.3, z0, w, y0 + 0.5, 34] });
  b.gap({ name: 'Wrong Turn', pts: 700, a: [-RX - 1, H - 0.3, Z0 + 0.1, RX, H + 2.6, Z0 + 13.5], b: [-RX, LV * 3 - 0.1, Z0, 14, H + 0.6, Z0 + 7.7] });
  // across the road the ditch begins: straight on there are stairs with walls, a little to the right a long easy slope. Lean everybody that way
  b.guide([[0, 0, 20], [-3, 0, 33], [-11, 0, 47], [-15, 0, 56], [-17, 0, 75]], { r: 11, k: 0.8 });
}
/** Whoever jumps off the back of the start hill lands on the last ramp with the street wall right in front of them. It curves up, so they are turned round instead of stopped. */
function scoop(b) {
  const R = 1.9, top = 2.8, n = 6, z = Z0 + IN + 0.03, xs = [-14, 11.6], P = Array.from({ length: n + 1 }, (_, i) => { const a = i * Math.PI / 2 / n; return [z + R - R * Math.sin(a), R - R * Math.cos(a) + 0.01]; }); P.push([z, top]);
  const at = (x, [zz, h]) => [x, (N - 1) * LV + (0.5 - x / (2 * RX)) * LV + h, zz], S = { c: PAL.turquoise, mat: MAT.PAINT }, E = { c: PAL.stuccoCream, mat: MAT.CONCRETE }, [l, r] = xs;      // it leans with the ramp
  for (let i = 0; i < P.length - 1; i++) b.quad(at(l, P[i]), at(r, P[i]), at(r, P[i + 1]), at(l, P[i + 1]), S);
  for (const x of xs) { const q = [at(x, [z, 0]), ...P.map((p) => at(x, p))]; for (let i = 1; i < q.length - 1; i++) { const t = [q[0], q[i], q[i + 1]]; b.poly(x > 0 ? t : t.reverse(), E); } }
  b.quad(at(r, [Z0 + 0.03, 0.9]), at(l, [Z0 + 0.03, 0.9]), at(l, [Z0 + 0.03, top]), at(r, [Z0 + 0.03, top]), { ...S, c: PAL.hotPink }); b.quad(at(l, [z, top]), at(r, [z, top]), at(r, [Z0 + 0.03, top]), at(l, [Z0 + 0.03, top]), E);
}
/** One soft line down all the ramps: keep pushing and the garage takes you round and round and out to the beach road. Ride in from there and it takes you up to the leap. */
function spiral(b) {
  const zn = Z0 + (IN + 7.5) / 2, zs = Z1 - (IN + 7.5) / 2, end = (x, y, a, e) => { const s = Math.sign(e - a); return [[18 * x, y, a], [21.5 * x, y, a + 1.1 * s], [23.3 * x, y, a + 4.6 * s], [23.3 * x, y, e - 4.6 * s], [21.5 * x, y, e - 1.1 * s], [18 * x, y, e]]; };
  const P = [[-8, H, -1.5], [-13, H, -5], [-19, H, -10], [-22.6, H, -15.4], ...end(-1, H, zs, zn).slice(4)];      // on the roof it bends towards the big leap
  for (let k = N - 1; k > 0; k--) P.push(...(k % 2 ? end(1, k * LV, zn, zs) : end(-1, k * LV, zs, zn))); P.push([-18, 0, zs], [-29, 0, zs]);
  b.guide(P, { r: 3.4, k: 1.3, h: 1.4 }); b.guide([[-29, 0, zs], [-33, 0, zs + 1.2], [-36, 0, zs + 4.6], [-37, 0, zs + 9.5]], { r: 2.4, k: 1 });
  b.at(X0 - 0.12, LV - 0.26, zs, 90, () => sign(b, 'roofUp', { text: 'UP TO THE ROOF\nKEEP TURNING LEFT', w: 7.2, h: 1.25, style: { bg: '#f2ac2e', fg: '#26222e', border: '#26222e' }, glow: true, res: 0.6, back: false }));
  b.guide([[3, 9.6, -21.3], [3.6, 9, -15], [6.5, 9, -9.4], [12, 9, -6.2], [18, 9, -4.6], [21, 9, -3]], { r: 7, k: 1.3, h: 1.4 });      // from the Wrong Turn into it
}
/** Level 1, west side: roll out over the doorman's awning. */
function valet(b) {
  walls(b, [X0, Z0, X1, Z1], 'w', () => { awning(b, 15.4, 25.4, { y: 1.9 + 0.35, rise: 0.6, out: 3.6, c: PAL.cobalt, c2: PAL.stuccoCream, n: 13 }); });
  b.gap({ name: 'Valet Parking', pts: 700, a: [X0 - 4, 2, -13.9, X0 + 8, LV + 1.2, -3.1], b: [X0 - 14, -0.4, -18, X0 - 3, 1, 1] });      // you may touch the awning on the way
}
function dress(b) {
  const y = H, neon = { bg: '#26222e', fg: '#ffd34d', border: '#ff4f8b', neon: true }; b.at(X0 - 0.2, 0, 7.5, 90, () => { b.box(-2.7, y + 1.4, -0.35, 2.7, y + 8.4, -0.05, deco(PAL.ink, MAT.METAL)); b.at(0, y + 1.6, -0.37, () => sign(b, 'parkIt', { text: 'PARK\nIT', w: 5, h: 6.6, style: neon, back: false })); }); b.box(X0, y, 5, X0 + 0.4, y + 8, 10, deco(PAL.steel, MAT.METAL), { faces: 'Xz' }); b.at(X0 + 0.43, y + 1.2, 7.5, 270, () => sign(b, 'parkIt', {})); b.glow({ p: [X0 - 1, y + 5, 7.5], c: PAL.mustard, r: 9, pool: 0 });
  for (const [x, z, a] of [[-26.5, -8, 90], [26.5, -8, 270]]) b.at(x, y, z, a, () => lamp(b, { h: 5.5, kind: 'cobra', c: PAL.steel })); for (let k = 0; k < N; k++) for (const x of [-22, 22]) { b.box(x - 1, (k + 1) * LV - T - 0.08, -8.7, x + 1, (k + 1) * LV - T, -8.3, deco(0xfff0c8, MAT.GLOW, { detail: true }), { faces: 'xXzZy' }); }
  for (const [x, yy] of [[-22, 0], [22, LV], [-22, 2 * LV]]) b.glow({ p: [x, yy + 2.5, -8.5], c: 0xfff0c8, r: 1.4, pool: 14 }); for (const s of [-1, 1]) b.at(s * 17.5, 0, 18, () => palm(b, { h: 9, seed: 71 + s })); b.glow({ p: [0, 1, 27], c: PAL.hotPink, r: 0.01, pool: 14 }); b.lift({ p: [18, 0, 24], to: [0, H + 1.5, -18.5], yaw: 0, label: 'Back up to the roof' });
  b.box(20, y, -26, 27, y + 3, -22, { c: PAL.stuccoCream, mat: MAT.CONCRETE, surf: SURF.NORIDE }); b.box(19.8, y + 3, -26.2, 27.2, y + 3.25, -21.8, deco(COL[2]));
  b.spawn({ id: 'garage', name: 'Park It Garage', p: [0, y + 1.46, -16.4], yaw: 0, desc: 'Top deck. Push, then lean back.', icon: 'garage', order: 19 }); b.zone({ name: 'Park It Garage', sub: 'First hour free, last hour free', box: [X0 - 1, -0.5, Z0 - 1, X1 + 1, 22, 31] });
}
