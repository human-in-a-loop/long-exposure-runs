// Penthouse Lines: six downtown buildings whose roofs step down 46 > 40 > 35 > 30 > 24.5 > 19 m, joined by jumps, chutes and a corkscrew ramp,
// and the Elevator Shaft, a dead drop down the front of the tallest one that fires you north onto Gravity Ave.
import { track, transition, traceField, smin, circle, shade } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { palm, lights, bench, lamp } from '../props.js';
import { TAU, DEG, lerp, clamp } from '../../core/math.js';

const NO = SURF.NORIDE, DECOR = { solid: false, detail: true };
const SHAFT = { x: 22.8, z: 100, yaw: 163, top: 46, R: 13, half: 4.5 };          // lip centre; the run leaves the plot 17 degrees east of north
const HELIX = { x: 21.2, z: 55.8, r0: 4.4, r1: 8.19, R: 1.9, lip: 70, turns: 3.5 };
const Y = { G: 40, B: 35, C: 30, D: 24.5, F: 24.5, E: 19 };

/** Colour-by-cell flat floor: no seams, no overlaps. fn(i, j) returns a style or null for a hole. */
const cells = (b, xs, zs, y, fn) => { for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const s = fn(i, j); if (s) b.quad([xs[i], y, zs[j + 1]], [xs[i + 1], y, zs[j + 1]], [xs[i + 1], y, zs[j]], [xs[i], y, zs[j]], s); } };
/** Height along a side profile, used for the underside of thin ramps. */
const yOn = (P, z) => { for (let i = 1; i < P.length; i++) if (z <= P[i][0] + 1e-6) { const a = P[i - 1], c = P[i]; return lerp(a[1], c[1], clamp((z - a[0]) / Math.max(1e-6, c[0] - a[0]), 0, 1)); } return P.at(-1)[1]; };

/** Facade: shopfronts on the pavement, windows above, a cornice in the trim colour. Roofs are drawn separately. */
function block(b, x0, z0, x1, z1, y, { mat, c, trim, aux = 0, shop = 'xXzZ' }) {
  b.box(x0, 3.2, z0, x1, y, z1, { c, mat, aux, surf: NO }, { faces: 'xXzZ', aoBase: 0.85 });
  for (const f of 'xXzZ') b.box(x0, 0, z0, x1, 3.2, z1, shop.includes(f) ? { c: trim, mat: MAT.SHOP, surf: NO } : { c: shade(c, 0.7), mat: MAT.BRICK, surf: NO }, { faces: f });
  for (const [h, d] of [[3.2, 0.22], [y - 0.7, 0.16]]) b.prism([[x0 - d, z0 - d], [x1 + d, z0 - d], [x1 + d, z1 + d], [x0 - d, z1 + d]], h, h + 0.5, { c: trim, mat: MAT.PLAIN, solid: false }, { holes: [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]], bottom: true });   // a ring, so bowls sunk in the roof stay clear
}
/** Stair hut with a lit door on its -Z side. */
function hut(b, x, y, z, yaw, c) { b.at(x, y, z, yaw, () => { b.box(-1.3, 0, 0, 1.3, 2.6, 2.4, { c, mat: MAT.BRICK, surf: NO }, { faces: 'xXYzZ' }); b.box(-1.5, 2.6, -0.4, 1.5, 2.75, 2.6, { c: PAL.ink, mat: MAT.PLAIN, solid: false }, { faces: 'xXYyzZ' }); b.quad([0.5, 0.02, -0.02], [-0.5, 0.02, -0.02], [-0.5, 2.1, -0.02], [0.5, 2.1, -0.02], { c: PAL.stuccoButter, mat: MAT.GLOW, ...DECOR }); b.glow({ p: [0, 2.3, -0.5], c: 0xffc987, r: 1.1, pool: 6 }); }); }
/** Zigzag fire escape hung on a facade, facing -Z. */
function escape(b, x, z, yaw, floors, c) { b.at(x, 0, z, yaw, () => { const S = { c, mat: MAT.METAL, ...DECOR }; for (let i = 0; i < floors; i++) { const y = 5 + i * 3.6, g = i % 2 ? 1 : -1; b.box(-2.4, y, -1.1, 2.4, y + 0.1, 0, S, { faces: 'xXYyz' }); b.box(-2.4, y + 0.95, -1.1, 2.4, y + 1.02, -1.05, S, { faces: 'Yzy' }); for (const q of [-2.4, -0.8, 0.8, 2.35]) b.box(q, y, -1.1, q + 0.05, y + 1, -1.05, S, { faces: 'xz' }); if (i < floors - 1) b.leaf([[g * 1.7, y + 0.1, -0.9], [g * 1.7, y + 0.1, -0.3], [-g * 1.7, y + 3.6, -0.3], [-g * 1.7, y + 3.6, -0.9]], S); } }); }
/** Low wall along a roof edge from a to b, with its inside rim grindable. */
function parapet(b, y, a, c, k) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), yaw = Math.atan2(c[0] - a[0], c[1] - a[1]) / DEG;
  b.at(a[0], y, a[1], yaw, () => { b.box(0, 0, 0, 0.28, 0.5, L, { c: k, mat: MAT.PLAIN, surf: SURF.CONCRETE }, { faces: 'xXYzZ', grind: 'xX' }); });
}
/** Take-off at a roof edge, flowing along yaw. */
const kick = (b, x, y, z, yaw, w = 4) => b.at(x, y, z, yaw, () => b.at(0, 0, -3.95, () => b.kicker({ w, h: 0.5, angle: 14.4, style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: { c: PAL.ink, mat: MAT.PLAIN } })));
/** Sloped landing: tall at the roof edge, easing out into the roof. */
function landing(b, x, y, z, yaw, { w = 4.4, h = 2.4, a = 21, c = PAL.turquoise } = {}) {
  const t = track(0, h, -a).lineToY(8 * (1 - Math.cos(a * DEG))).arc(0, 8);
  b.at(x, y, z, yaw, () => { b.profile(-w / 2, w / 2, t.pts, { style: { c, mat: MAT.PAINT }, sideStyle: { c: PAL.ink, mat: MAT.PLAIN, surf: NO } }); for (const s of [1, 2, 3]) b.quad([-w / 2, yOn(t.pts, s * 1.5 + 0.35) + 0.015, s * 1.5 + 0.35], [w / 2, yOn(t.pts, s * 1.5 + 0.35) + 0.015, s * 1.5 + 0.35], [w / 2, yOn(t.pts, s * 1.5) + 0.015, s * 1.5], [-w / 2, yOn(t.pts, s * 1.5) + 0.015, s * 1.5], { c: PAL.white, mat: MAT.LANE, solid: false }); });
}
/** Plank ramp from one roof down to the next, soft at both ends. */
function chute(b, x, y, z, yaw, { w = 2.6, drop = 5, a = 24, c = PAL.woodPly } = {}) {
  const t = track(0, drop, 0).arc(-a, 5).lineToY(5 * (1 - Math.cos(a * DEG))).arc(0, 5), P = t.pts, u = (p) => Math.max(-0.02, p[1] - 0.24);
  b.at(x, y - drop, z, yaw, () => {
    b.profile(-w / 2, w / 2, P, { base: (q) => Math.max(0, yOn(P, q) - 0.24), style: { c, mat: MAT.WOOD }, sideStyle: { c: PAL.mustard, mat: MAT.METAL, surf: NO } });
    for (let i = 0; i < P.length - 1; i++) if (P[i][1] > 0.3) b.quad([-w / 2, u(P[i]), P[i][0]], [w / 2, u(P[i]), P[i][0]], [w / 2, u(P[i + 1]), P[i + 1][0]], [-w / 2, u(P[i + 1]), P[i + 1][0]], { c: PAL.woodDeck, mat: MAT.WOOD, solid: false });
  });
  return t.z;
}
/** Striped canvas across an alley: soft to land on, tilted so you roll off the low end. */
function awning(b, x0, z0, x1, z1, y0, y1, axis, c) {
  const n = 6; for (let i = 0; i < n; i++) { const s = { c: i % 2 ? PAL.white : c, mat: MAT.LEAF, aux: 0, surf: SURF.SOFT }, p = (t, k) => axis === 'z' ? [lerp(x0, x1, k ? (i + 1) / n : i / n), lerp(y0, y1, t), lerp(z0, z1, t)] : [lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, k ? (i + 1) / n : i / n)];
    const q = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)]; const up = axis === 'z' ? (z1 > z0) === (x1 > x0) : (z1 > z0) !== (x1 > x0), o = up ? q : q.reverse(); b.quad(...o, s); b.quad(...o.slice().reverse(), { ...s, solid: false }); }
}

function shaft(b) {
  const { R, top, half } = SHAFT, t = track(0, top, -90), W = 1.7; t.line(top - R).arc(0, R); const wall = t.pts;
  b.at(SHAFT.x, 0, SHAFT.z, SHAFT.yaw, () => {
    // the drop itself, one colour per column: ink, doors, plum, neon line
    const X = [-half, -3.4, -1.3, -0.22, 0.22, 1.3, 3.4, half], C = [PAL.mustard, 0x453a5e, 0x5b4a78, PAL.hotPink, 0x5b4a78, 0x453a5e, PAL.mustard], ys = [[top, 1]];
    for (let f = Math.floor((top - 0.6) / 4); f * 4 >= R + 1; f--) ys.push([f * 4 + 2.6, 0], [f * 4, 1]);
    const rows = [...ys.map(([y], i) => ({ z: 0, y, nz: 1, ny: 0, door: ys[i + 1]?.[1] === 1 && ys[i][1] === 0 })), ...wall.filter((p) => p[1] < ys.at(-1)[0] - 0.05).map((p) => ({ z: p[0], y: p[1], nz: p[2], ny: p[3] }))];
    let s = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      const p = rows[i], q = rows[i + 1], L = Math.hypot(p.z - q.z, p.y - q.y);
      for (let k = 0; k < 7; k++) {
        const door = p.door && (k === 1 || k === 5), glow = k === 3, S = b._s({ c: door ? PAL.steelCoping : glow ? C[k] : k === 0 || k === 6 ? (i % 2 ? PAL.ink : C[k]) : C[k], mat: door ? MAT.METAL : glow ? MAT.GLOW : MAT.PAINT, surf: SURF.PAINT });
        const v = (r, x, w) => b.vert(x, r.y, r.z, 0, r.ny, r.nz, x, w, S), a = v(p, X[k], s), c = v(p, X[k + 1], s), d = v(q, X[k + 1], s + L), e = v(q, X[k], s + L); b.tri(a, c, d, S); b.tri(a, d, e, S);
        if (door) b.box((X[k] + X[k + 1]) / 2 - 0.04, q.y, 0.01, (X[k] + X[k + 1]) / 2 + 0.04, p.y, 0.03, { c: PAL.stuccoButter, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
      }
      s += L;
    }
    // fins that hold you in: inner face, front edge, outer face
    for (const g of [-1, 1]) for (let i = 0; i < wall.length - 1; i++) {
      const o = (p) => [p[0] + p[2] * 1.5, p[1] + p[3] * 1.5], p = wall[i], q = wall[i + 1], P = o(p), Q = o(q), xi = g * half, xo = g * (half + W), S = { c: PAL.turquoise, mat: MAT.PAINT, surf: NO }, K = { c: 0x453a5e, mat: MAT.PAINT, surf: NO };
      const f = (a, on, st) => b.poly(on ? a : a.reverse(), st);
      f([[xi, p[1], p[0]], [xi, P[1], P[0]], [xi, Q[1], Q[0]], [xi, q[1], q[0]]], g > 0, K);
      b.quad([Math.min(xi, xo), P[1], P[0]], [Math.min(xi, xo), Q[1], Q[0]], [Math.max(xi, xo), Q[1], Q[0]], [Math.max(xi, xo), P[1], P[0]], i % 2 ? S : { ...S, c: PAL.white });
      const low = (r, R2) => (R2[0] > 1.51 ? 0 : R2[1]); f([[xo, low(p, P), i && P[0] > 1.51 ? P[0] : 0], [xo, low(q, Q), Q[0] > 1.51 ? Q[0] : 0], [xo, Q[1], Q[0]], [xo, P[1], P[0]]], g > 0, K);
    }
    for (const g of [-1, 1]) { const e = wall.at(-1), x0 = Math.min(g * half, g * (half + W)); b.quad([x0, 0, e[0]], [x0 + W, 0, e[0]], [x0 + W, 1.5, e[0]], [x0, 1.5, e[0]], { c: PAL.hotPink, mat: MAT.GLOW, surf: NO }); }
    b.coping([[-half, top, 0], [half, top, 0]], [0, 1], { r: 0.07, c: PAL.mustard });
    // tower body, roof and machine room
    const x = half + W, z = -11; b.box(-x, 0, z, x, top, 0, { c: PAL.stuccoCoral, mat: MAT.DECO, aux: 40, surf: NO }, { faces: 'xXz', aoBase: 0.85 });
    b.box(-x - 0.15, top - 1.1, z - 0.15, x + 0.15, top - 0.4, 0, { c: PAL.turquoise, mat: MAT.PLAIN, solid: false }, { faces: 'xXyYz' });
    for (const g of [-1, 1]) b.quad([Math.min(g * half, g * x), top, 1.5], [Math.max(g * half, g * x), top, 1.5], [Math.max(g * half, g * x), top, 0], [Math.min(g * half, g * x), top, 0], { c: PAL.turquoise, mat: MAT.PAINT });
    cells(b, [-x, -2, -0.22, 0.22, 2, x], [z, -7, -0.9, 0], top, (i, j) => ({ c: j === 2 ? (i % 2 ? PAL.mustard : PAL.ink) : i === 2 ? PAL.hotPink : i === 1 || i === 3 ? 0x5b4a78 : PAL.concreteWarm, mat: i === 2 && j < 2 ? MAT.GLOW : MAT.PAINT, surf: SURF.PAINT }));
    b.box(-2.2, top, z, 2.2, top + 3.2, z + 1, { c: PAL.stuccoButter, mat: MAT.PLAIN, surf: NO }, { faces: 'xXYzZ' }); b.box(-1.1, top + 0.05, z + 1, 1.1, top + 2.4, z + 1.03, { c: PAL.stuccoButter, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
    const par = (x0, z0, x1, z1) => b.box(x0, top, z0, x1, top + 0.9, z1, { c: PAL.turquoise, mat: MAT.PLAIN, surf: NO }, { faces: 'xXYzZ' }); par(-x, z, -x + 0.3, 1.5); par(x - 0.3, -4, x, 1.5); par(x - 0.3, z, x, -7.6); par(-x, z, x, z + 0.3); for (const g of [-1, 1]) par(Math.min(g * half, g * x), 0.9, Math.max(g * half, g * x), 1.5);
    // winding gear over the lip, with the cage that never came back
    for (const g of [-1, 1]) b.box(g * 5.35 - 0.25, top, 0.95, g * 5.35 + 0.25, top + 5, 1.45, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, { faces: 'xXzZ' });
    b.box(-5.9, top + 5, 0.9, 5.9, top + 5.6, 1.5, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, { faces: 'xXYyzZ' }); b.at(0, top + 6.8, 1.2, () => b.tilt(90, 0, () => b.cyl(0, -0.2, 0, 1.3, 0.2, 1.3, 16, { c: PAL.mustard, mat: MAT.METAL, solid: false }, { base: true })));
    b.at(0, top + 3.3, 1.05, 0, () => b.sign({ text: 'GOING DOWN', w: 9, h: 1.6, both: true, glow: true, style: { bg: '#26222e', fg: '#ff4f8b', border: '#f2ac2e', neon: true } }));
    // a lip in the run-out: barely a kerb, but at thirty metres a second it sends you
    b.at(0, 0, 15, () => b.kicker({ w: 7, h: 0.2, angle: 6, style: { c: PAL.mustard, mat: MAT.PAINT }, sideStyle: { c: PAL.ink, mat: MAT.PLAIN } }));
    b.gap({ name: 'Lost Your Floor', pts: 1500, a: [-5, -0.2, 16, 5, 1.2, 21], b: [-8, -0.2, 27, 8, 1, 50] });
    for (const y of [12, 24, 36, 45]) for (const g of [-1, 1]) b.glow({ p: [g * 5.3, y, 1.8], c: y % 24 ? 0x25c0b7 : 0xff4f8b, r: 2.4, pool: y < 13 ? 16 : 0 });
    // arrows running out across the ground
    for (let z0 = 20.5; z0 < 30; z0 += 3) for (const g of [-1.6, 1.6]) { const P = [[0, 0.015, z0 + 2.4], [g, 0.015, z0 + 0.8], [g, 0.015, z0], [0, 0.015, z0 + 1.6]]; b.poly(g > 0 ? P : P.reverse(), { c: PAL.hotPink, mat: MAT.LANE, solid: false }); }
  });
  const f = [Math.sin(SHAFT.yaw * DEG), Math.cos(SHAFT.yaw * DEG)], on = (s, y) => [SHAFT.x + f[0] * s, y, SHAFT.z + f[1] * s];
  b.guide([...wall.filter((_, i) => i % 2 === 0).map((p) => on(p[0], p[1])), ...[13, 20, 27, 34, 41, 48].map((s) => on(s, 0)), [38.4, 0, 47], [39.6, 0, 40], [40, 0, 32], [40, 0, 10], [40, 0, -36]], { r: 5, k: 1 });
}

/** Bobsled ramp wound round a striped silo: leaves the E roof heading east, reaches the street heading west. */
function corkscrew(b) {
  const { x: cx, z: cz, r0, r1, R, lip, turns } = HELIX, H = Y.E, n = Math.round(turns * 36), arc = 6;
  const sect = (phi) => { const a = phi * DEG, foot = r1 - R * Math.sin(a), out = [[r0, 0, 0, 1], [foot, 0, 0, 1]]; for (let i = 1; i <= arc; i++) { const q = a * i / arc; out.push([foot + R * Math.sin(q), R * (1 - Math.cos(q)), -Math.sin(q), Math.cos(q)]); } return out; };
  const stations = []; for (let i = 0; i <= 5; i++) stations.push({ o: [lerp(12, cx, i / 5), H, cz], d: [0, 1], t: sect(Math.max(4, lip * Math.min(1, i / 4))), s: lerp(-9.2, 0, i / 5) });
  const yAt = (k) => H * (1 - (k < 0.04 ? k * k / 0.08 : k - 0.02) / 0.98);
  for (let i = 1; i <= n; i++) { const a = TAU * turns * i / n; stations.push({ o: [cx, yAt(i / n), cz], d: [Math.sin(a), Math.cos(a)], t: sect(lip), s: 6.3 * a }); }
  const rows = stations.map((q, i) => { const S = b._s({ c: [PAL.turquoise, 0x1fa8a0][(i >> 2) & 1], mat: MAT.PAINT }), at = (r, y, nr, ny, w) => b.vert(q.o[0] + q.d[0] * r, q.o[1] + y, q.o[2] + q.d[1] * r, q.d[0] * nr, ny, q.d[1] * nr, w, q.s, S); return { S, ids: q.t.map((p) => at(p[0], p[1], p[2], p[3], p[0])) }; });
  const P = (q, r, y) => [q.o[0] + q.d[0] * r, Math.max(0, q.o[1] + y), q.o[2] + q.d[1] * r];
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i], B = rows[i + 1], p = stations[i], q = stations[i + 1]; for (let k = 0; k < A.ids.length - 1; k++) { b.tri(A.ids[k], A.ids[k + 1], B.ids[k + 1], A.S); b.tri(A.ids[k], B.ids[k + 1], B.ids[k], A.S); }
    const l = p.t.at(-1), m = q.t.at(-1), K = { c: (i >> 1) % 2 ? PAL.hotPink : PAL.white, mat: MAT.PAINT, surf: NO };
    b.quad(P(p, r1 + 0.1, -0.35), P(q, r1 + 0.1, -0.35), P(q, r1 + 0.1, m[1] + 0.03), P(p, r1 + 0.1, l[1] + 0.03), K); b.quad(P(p, l[0], l[1]), P(p, r1 + 0.1, l[1] + 0.03), P(q, r1 + 0.1, m[1] + 0.03), P(q, m[0], m[1]), { c: PAL.turquoise, mat: MAT.GLOW, solid: false }); if (p.o[1] > 0.5) b.quad(P(p, r1 + 0.13, -0.36), P(q, r1 + 0.13, -0.36), P(q, r1 + 0.13, -0.2), P(p, r1 + 0.13, -0.2), { c: PAL.mustard, mat: MAT.GLOW, solid: false });
    if (p.o[1] > 0.4) b.quad(P(p, r0, -0.35), P(q, r0, -0.35), P(q, r1 + 0.1, -0.35), P(p, r1 + 0.1, -0.35), { c: PAL.plum, mat: MAT.PAINT, solid: false });
  }
  const up = stations.slice(4); b.coping(up.map((q) => P(q, q.t.at(-1)[0], q.t.at(-1)[1])), up.map((q) => [-q.d[0], -q.d[1]]), { draw: false });
  b.guide(stations.filter((_, i) => i % 3 === 0 || i === stations.length - 1).map((q) => P(q, 6.1, 0)).concat([[14, 0, 49.1], [4, 0, 49.1]]), { r: 3, k: 1 });
  { const q = stations.at(-1), T = q.t.slice(1).map((p) => P(q, p[0], p[1])); b.poly([P(q, r1 + 0.1, 0), ...T.slice().reverse()].reverse(), { c: PAL.hotPink, mat: MAT.GLOW, surf: NO }); }
  // the silo: barber-pole stripes by cell, neon crown
  const seg = 24, rw = 9, cap = H + 3.5; for (let j = 0; j < rw; j++) for (let i = 0; i < seg; i++) { const a = TAU * i / seg, c = TAU * (i + 1) / seg, y0 = cap * j / rw, y1 = cap * (j + 1) / rw, S = b._s({ c: [PAL.mustard, PAL.mustard, PAL.white, PAL.tangerine, PAL.tangerine, PAL.white][(i + j * 2) % 6], mat: MAT.PAINT, surf: NO }), v = (t, y) => b.vert(cx + r0 * Math.sin(t), y, cz + r0 * Math.cos(t), Math.sin(t), 0, Math.cos(t), t * r0, y, S), q = [v(a, y0), v(c, y0), v(c, y1), v(a, y1)]; b.tri(q[0], q[1], q[2], S); b.tri(q[0], q[2], q[3], S); }
  b.at(cx, cap, cz, () => { b.revolve([[r0, 0], [0.4, 2]], seg, { c: PAL.turquoise, mat: MAT.METAL, surf: NO }, { side: 'out' }); b.tube(circle(r0 + 0.12, 24).map((p) => [p[0], -0.3, p[1]]), 0.1, { c: PAL.hotPink, mat: MAT.GLOW, solid: false }, { seg: 4, closed: true }); b.cyl(0, 1.9, 0, 0.1, 5, 0.03, 6, { c: PAL.white, mat: MAT.METAL, solid: false }); b.glow({ p: [0, 5, 0], c: 0xff4f8b, r: 2, pool: 0 }); });
  for (const y of [3, 9, 15]) b.glow({ p: [cx, y, cz + 8.6], c: 0x25c0b7, r: 2, pool: y < 4 ? 14 : 0 });
  const t = track(0, 0, 0).arc(14, 24), top = t.pts.at(-1); b.at(13, 0, 49.1, 270, () => b.profile(-1.3, 1.3, [...t.pts, [top[0] + 3.4, 0]], { style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: { c: PAL.ink, mat: MAT.PLAIN } }));
  b.gap({ name: 'Cork Popped', pts: 800, a: [5, 0.2, 47, 10.5, 3, 52], b: [-33, -0.2, 46, 4.4, 1, 52] });
}

const roof = (c, mat = MAT.CONCRETE) => ({ c, mat, surf: SURF.CONCRETE });
function roofG(b) {                                                              // satellite dish
  const y = Y.G, D = { x: -2.8, z: 105.4, r: 5.2, R: 4.5, d: 2.2 }, rim = circle(D.r, 48, D.x, D.z);
  block(b, -9, 92, 11, 111, y, { mat: MAT.OFFICE, c: PAL.stuccoSky, trim: PAL.cobalt, aux: 90 });
  b.deck([[-9, 92], [11, 92], [11, 111], [-9, 111]], [rim], y, roof(0xd9cbb4));
  b.bowl({ outline: rim, R: D.R, depth: D.d, lipY: y, coping: false, style: { c: PAL.white, mat: MAT.PAINT }, floor: { c: PAL.hotPink, mat: MAT.PAINT } });
  // the back half of the dish keeps curling up past the roof
  b.at(D.x, y, D.z, () => {
    const a0 = -60 * DEG, a1 = 60 * DEG, off = D.r - transition(D.R, D.d).at(-1).d, th0 = Math.acos(1 - D.d / D.R), pr = Array.from({ length: 5 }, (_, i) => { const a = lerp(th0, 86 * DEG, i / 4); return [off + D.R * Math.sin(a), -D.d + D.R * (1 - Math.cos(a)), -Math.sin(a), Math.cos(a)]; }), t = pr.at(-1);
    b.revolve(pr, 16, { c: PAL.white, mat: MAT.PAINT }, { a0, a1 }); b.revolve(pr.map((p) => [p[0] + 0.2, p[1], -p[2], -p[3]]), 16, { c: PAL.steelCoping, mat: MAT.PAINT, surf: NO }, { a0, a1 });
    const arc = (r, h, p, q, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(p, q, i / n); return [r * Math.sin(a), h, r * Math.cos(a)]; }), inn = (P) => P.map((p) => [-p[0], -p[2]]);
    const up = arc(t[0], t[1], a0, a1, 16), low = arc(D.r, 0, a1, TAU + a0, 32); b.coping(up, inn(up), { r: 0.07, c: PAL.cobalt }); b.coping(low, inn(low), { r: 0.05, c: PAL.cobalt });
    for (const a of [a0, 0, a1]) b.tube([[t[0] * Math.sin(a), t[1], t[0] * Math.cos(a)], [0, 4.4, 0.6]], 0.05, { c: PAL.steel, mat: MAT.METAL, solid: false }, { seg: 4, caps: false });
    b.cyl(0, 4, 0.6, 0.42, 4.9, 0.2, 10, { c: PAL.flagRed, mat: MAT.METAL, solid: false }, { base: true }); b.glow({ p: [0, 3.9, 0.6], c: 0xff7a5a, r: 1.6, pool: 9 });
  });
  parapet(b, y, [-9, 111], [11, 111], PAL.cobalt); parapet(b, y, [11, 101.6], [11, 92], PAL.cobalt); parapet(b, y, [11, 111], [11, 107.6], PAL.cobalt); parapet(b, y, [11, 92], [-9, 92], PAL.cobalt); parapet(b, y, [-9, 99.4], [-9, 111], PAL.cobalt);
  kick(b, -9, y, 97.3, 270, 4); chute(b, -9, y, 93.8, 270);
  hut(b, 8.6, y, 96.2, 180, PAL.stuccoSky);
  // vents as low manual boxes
  for (const [x, z] of [[4.4, 108.2], [8.2, 108]]) b.box(x, y, z, x + 1.2, y + 0.45, z + 2.6, { c: PAL.steelCoping, mat: MAT.METAL }, { grind: 'xXzZ' });
}
function roofB(b) {                                                              // helipad
  const y = Y.B; block(b, -31, 92, -14, 111, y, { mat: MAT.LOFT, c: PAL.brickRed, trim: PAL.mustard, aux: 20 });
  cells(b, [-31, -14], [92, 111], y, () => roof(0xc9b7a2));
  landing(b, -14, y, 97.3, 270); kick(b, -25, y, 92, 180);
  chute(b, -29.6, y, 92, 180, { w: 2.5 });
  b.at(-28.3, y, 101, 270, () => b.quarter({ w: 7.6, R: 2.4, h: 2, deck: 0.35, style: { c: PAL.mustard, mat: MAT.PAINT } }));
  b.at(-30.9, y, 94.6, 270, () => { b.quarter({ w: 5.2, R: 2, h: 1.7, deck: 0.1, style: { c: PAL.mustard, mat: MAT.PAINT } }); b.quad([-2.6, 0, 0], [2.6, 0, 0], [2.6, -1.6, 0], [-2.6, -1.6, 0], { c: PAL.ink, mat: MAT.PLAIN, solid: false }); for (const g of [-2.6, 0, 2.6]) b.leaf([[g, 0, 0], [g, 0, 2], [g, -1.6, 0]], { c: PAL.ink, mat: MAT.PLAIN }); b.quad([-2.6, 0, 0], [2.6, 0, 0], [2.6, 0, 2.05], [-2.6, 0, 2.05], { c: PAL.brickDark, mat: MAT.PLAIN, solid: false }); });
  b.at(-19, y, 106, () => {
    b.cyl(0, 0, 0, 4.1, 0.32, 4.1, 28, { c: PAL.cobalt, mat: MAT.PAINT }, { grind: true });
    const ring = (r, w, c, m = MAT.LANE) => b.revolve([[r, 0.335, 0, 1], [r + w, 0.335, 0, 1]], 28, { c, mat: m, solid: false }); ring(3.5, 0.25, PAL.mustard); ring(0, 2.5, PAL.hotPink);
    for (const [x0, z0, x1, z1] of [[-1.3, -1.6, -0.7, 1.6], [0.7, -1.6, 1.3, 1.6], [-0.7, -0.3, 0.7, 0.3]]) b.quad([x0, 0.35, z1], [x1, 0.35, z1], [x1, 0.35, z0], [x0, 0.35, z0], { c: PAL.white, mat: MAT.LANE, solid: false });
    for (let i = 0; i < 4; i++) { const a = TAU * (i + 0.5) / 4; b.glow({ p: [Math.sin(a) * 4.4, 0.4, Math.cos(a) * 4.4], c: 0x25c0b7, r: 0.9, pool: i % 2 ? 6 : 0 }); }
  });
  b.glow({ p: [-25, y + 2, 98], c: 0xffc987, r: 0.1, pool: 12 }); hut(b, -29.3, y, 110.7, 180, PAL.brickDark);
  parapet(b, y, [-31, 97.2], [-31, 111], PAL.mustard); parapet(b, y, [-31, 111], [-14, 111], PAL.mustard); parapet(b, y, [-14, 111], [-14, 99.6], PAL.mustard); parapet(b, y, [-14, 92], [-22.8, 92], PAL.mustard);
}
function roofC(b) {                                                              // the pool
  const y = Y.C, f = (x, z) => smin(Math.hypot(x + 18.7, z - 75.8) - 3.5, Math.hypot(x + 15.4, z - 74) - 2.6, 1.6), O = traceField(f, [-24, 69, -11, 82], 0.62);
  block(b, -31, 69, -12, 87, y, { mat: MAT.DECO, c: PAL.stuccoPink, trim: PAL.turquoise, aux: 120 });
  b.deck([[-31, 69], [-12, 69], [-12, 87], [-31, 87]], [O], y, { c: PAL.stuccoCream, mat: MAT.TILE, surf: SURF.CONCRETE });
  b.bowl({ outline: O, R: 1.75, depth: 1.75, lipY: y, style: { c: 0x6fd6d2, mat: MAT.TILE }, floor: { c: 0x49b9c4, mat: MAT.TILE }, tile: { c: PAL.cobalt, mat: MAT.TILE }, copingStyle: { c: PAL.white, r: 0.06 } });
  landing(b, -25, y, 87, 180, { c: PAL.stuccoCoral }); kick(b, -25, y, 69, 180); chute(b, -29.6, y, 69, 180, { w: 2.5, drop: 5.5, a: 29 });
  parapet(b, y, [-31, 69], [-31, 87], PAL.white); parapet(b, y, [-22.8, 87], [-12, 87], PAL.white); parapet(b, y, [-12, 80], [-12, 69], PAL.white); parapet(b, y, [-12, 69], [-22.8, 69], PAL.white);
  for (const [i, x] of [-20.6, -17.9, -15.2].entries()) b.at(x, y, 85.3, 20 * (i - 1), () => { b.box(-0.35, 0.22, -0.9, 0.35, 0.3, 0.5, { c: [PAL.hotPink, PAL.mustard, PAL.turquoise][i], ...DECOR }); b.poly([[-0.35, 0.3, 0.5], [0.35, 0.3, 0.5], [0.35, 0.85, 1.1], [-0.35, 0.85, 1.1]], { c: PAL.white, ...DECOR }); });
  b.box(-13.6, y, 70.6, -12.6, y + 0.35, 72, { c: PAL.white, mat: MAT.PLAIN }, {}); b.box(-16.2, y + 0.42, 71, -12.7, y + 0.5, 71.6, { c: PAL.turquoise, mat: MAT.WOOD, solid: false }, { faces: 'xXYyzZ' });
  for (const [x, z, s] of [[-22.6, 70.2, 3], [-13, 85.8, 5]]) b.at(x, y, z, () => { b.cyl(0, 0, 0, 0.55, 0.6, 0.7, 10, { c: PAL.hotPink, mat: MAT.PLAIN, surf: NO }); palm(b, { h: 4.6, seed: s, solid: false, lean: 0.4, fronds: 11 }); });
  b.glow({ p: [-18, y - 1, 75.4], c: 0x45d6ff, r: 3.4, pool: 9 });
}
function roofD(b) {                                                              // billboard wall
  const y = Y.D; block(b, -31, 52, -14, 64, y, { mat: MAT.LOFT, c: PAL.brickTan, trim: PAL.hotPink, aux: 200 });
  cells(b, [-31, -14], [52, 64], y, () => roof(0xb9bcc2)); landing(b, -25, y, 64, 180, { h: 2.6, c: PAL.mustard });
  b.at(-23, y, 54.75, 180, () => { b.quarter({ x0: -8, x1: 8, R: 2.2, h: 5.2, deck: 0.5, style: { c: PAL.plum, mat: MAT.PAINT } }); b.at(0, 2.3, 2.17, 0, () => b.sign({ text: 'SOUP OF THE YEAR\nTASTES LIKE TUESDAY', w: 14, h: 2.5, back: false, style: { bg: '#f2ac2e', fg: '#26222e', border: '#ee8468' } })); });
  b.at(-23, y + 0.5, 52.02, 0, () => b.sign({ text: 'PENTHOUSE LINES', w: 15.4, h: 4.2, back: false, glow: true, style: { bg: '#26222e', fg: '#f6f1e6', border: '#25c0b7', neon: true } }));
  parapet(b, y, [-31, 55], [-31, 64], PAL.hotPink); parapet(b, y, [-22.8, 64], [-14, 64], PAL.hotPink); parapet(b, y, [-14, 54.4], [-14, 52], PAL.hotPink);
  chute(b, -14, y, 62.2, 90, { drop: 5.5, a: 29 }); b.glow({ p: [-17, y + 2, 62], c: 0xffc987, r: 0.1, pool: 11 }); for (const x of [-28, -18]) b.glow({ p: [x, y + 5.4, 51.4], c: 0xffe0a0, r: 1.5, pool: 0 });
}
const mat = (b, x0, z0, x1, z1, y) => cells(b, [x0, (x0 + x1) / 2, x1], [z0, (z0 + z1) / 2, z1], y, (i, j) => ({ c: (i + j) % 2 ? PAL.hotPink : PAL.mustard, mat: MAT.PLAIN, surf: SURF.SOFT }));
function roofE(b) {                                                              // crash mats, way down
  const y = Y.E; block(b, -9.5, 52, 12, 64, y, { mat: MAT.OFFICE, c: PAL.stuccoMint, trim: PAL.bridgeRed, aux: 160 });
  const X = [-9.5, -2.5, 0.5, 6.5, 12], Z = [52, 54.4, 57, 60.4, 64]; cells(b, X, Z, y, (i, j) => (i === 0 && (j === 1 || j === 2)) || (i === 2 && j > 1) ? null : roof(0xc4bbae));
  mat(b, -9.5, 54.4, -2.5, 60.4, y); mat(b, 0.5, 57, 6.5, 64, y);
  b.glow({ p: [2, y + 2, 59], c: 0xff9fc0, r: 0.1, pool: 11 }); b.glow({ p: [17, y + 2, 62.2], c: 0x25c0b7, r: 1, pool: 8 });
  b.at(4.5, y, 55, 180, () => b.quarter({ w: 9, R: 2.3, h: 1.9, deck: 0.7, style: { c: PAL.cobalt, mat: MAT.PAINT } }));
  parapet(b, y, [0, 52], [-9.5, 52], PAL.bridgeRed); parapet(b, y, [-9.5, 52], [-9.5, 54.4], PAL.bridgeRed); parapet(b, y, [0.5, 64], [-9.5, 64], PAL.bridgeRed); parapet(b, y, [12, 64], [6.5, 64], PAL.bridgeRed); parapet(b, y, [12, 60.1], [12, 52], PAL.bridgeRed);
  parapet(b, y, [20.4, 60.1], [12, 60.1], PAL.bridgeRed); 
  b.at(9.6, y, 56.2, 90, () => b.quarter({ w: 6.4, R: 2.2, h: 1.7, deck: 0.1, style: { c: PAL.bridgeRed, mat: MAT.PAINT } }));
}
function roofF(b) {                                                              // water tank and skylights
  const y = Y.F, x1 = 15; block(b, -7, 69, x1, 88, y, { mat: MAT.LOFT, c: PAL.brickBrown, trim: PAL.turquoise, aux: 70 });
  cells(b, [-7, 0, x1], [69, 80, 87, 88], y, (i, j) => (i === 0 && j === 1 ? null : roof(0xa9a39c))); mat(b, -7, 80, 0, 87, y);
  parapet(b, y, [-7, 69], [-7, 80], PAL.turquoise); parapet(b, y, [-7, 88], [x1, 88], PAL.turquoise); parapet(b, y, [x1, 88], [x1, 69], PAL.turquoise); parapet(b, y, [x1, 69], [5.4, 69], PAL.turquoise); parapet(b, y, [1, 69], [-7, 69], PAL.turquoise);
  b.at(10, y, 76.4, () => {
    const P = transition(2.2, 5.6).map((p) => [4.6 - p.d, p.y, -p.nd, p.ny]); b.revolve(P.slice(0, -2), 36, { c: PAL.tangerine, mat: MAT.PAINT }, { side: 'in' }); b.revolve(P.slice(-3), 36, { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.WOOD }, { side: 'in' });
    b.revolve([[2.75, 5.6], [0.15, 7.3]], 18, { c: PAL.bridgeRed, mat: MAT.METAL, surf: NO }, { side: 'out' }); for (const h of [3, 4.6]) b.tube(circle(2.44, 20).map((p) => [p[0], h, p[1]]), 0.05, { c: PAL.steel, mat: MAT.METAL, solid: false }, { seg: 4, closed: true });
  });
  b.at(12.6, y, 85, 90, () => b.quarter({ w: 5.4, R: 2.2, h: 1.7, deck: 0.2, style: { c: PAL.cobalt, mat: MAT.PAINT } }));
  b.at(-3.6, y, 71.2, () => b.funbox({ w: 1.6, h: 0.6, up: 1.5, top: 2.6, down: 1.5, side: 0.9, style: { c: 0x9fd8dc, mat: MAT.CHROME, surf: SURF.METAL } }));
  b.glow({ p: [10, y + 7.6, 76.4], c: 0xff7f3b, r: 1.8, pool: 0 }); b.glow({ p: [-4, y + 1, 74], c: 0xffe0a0, r: 1.4, pool: 9 }); b.glow({ p: [4, y + 2, 80], c: 0xff9f5a, r: 0.1, pool: 12 });
}
/** Chute from the tower's west edge, at the tower's own angle, down to the dish roof. */
function bridgeA(b) { b.at(SHAFT.x, 0, SHAFT.z, SHAFT.yaw, () => chute(b, SHAFT.half + 1.7, SHAFT.top, -5.8, 90, { w: 3.4, drop: SHAFT.top - Y.G, a: 23, c: PAL.woodPly })); }

function alleys(b) {
  awning(b, -14, 110, -9, 96, 21, 17, 'z', PAL.hotPink); awning(b, -14, 94, -9, 108, 6, 2.4, 'z', PAL.turquoise);
  awning(b, -15, 87, -30, 92, 19, 15, 'x', PAL.tangerine); awning(b, -29, 87, -16, 92, 5.6, 2.2, 'x', PAL.cobalt);
  awning(b, -30, 64, -16, 69, 14, 10, 'x', PAL.turquoise); awning(b, -16, 64, -29, 69, 5, 1.8, 'x', PAL.hotPink);
  awning(b, -12, 86, -7, 72, 16, 12, 'z', PAL.mustard); awning(b, -12, 70, -7, 84, 5, 1.8, 'z', PAL.hotPink);
  awning(b, 11, 64, -5, 69, 11, 7, 'x', PAL.tangerine); awning(b, -14, 63, -9.5, 53, 7, 3, 'z', PAL.cobalt);
  // washing lines
  const cs = [PAL.white, PAL.hotPink, PAL.mustard, PAL.stuccoSky, PAL.stuccoCoral, PAL.turquoise];
  const line = (p, q, k) => { b.tube([p, [(p[0] + q[0]) / 2, p[1] - 0.25, (p[2] + q[2]) / 2], q], 0.015, { c: PAL.ink, mat: MAT.PLAIN, ...DECOR }, { seg: 3, caps: false }); const L = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.floor(L / 1.1); for (let i = 0; i < n; i++) { const f = (t) => [lerp(p[0], q[0], t), p[1] - 0.22 * 4 * t * (1 - t), lerp(p[2], q[2], t)], a = f((i + 0.18) / n), c = f((i + 0.8) / n), h = 0.7 + ((i * 7 + k) % 3) * 0.3; b.leaf([[a[0], a[1] - h, a[2]], [c[0], c[1] - h, c[2]], c, a], { c: cs[(i + k) % 6], mat: MAT.LEAF, aux: 160, detail: true }); } };
  line([-14, 25, 109], [-9, 25, 109], 0); line([-14, 12, 100], [-9, 12, 100], 2); line([-20, 22, 87], [-20, 22, 92], 1); line([-12, 21, 74], [-7, 21, 74], 3); line([-18, 9, 64], [-18, 9, 69], 4); line([4, 14, 64], [4, 14, 69], 5); line([1, 20, 88], [1, 20, 92], 2);
}
function street(b) {
  // the alleys are paved in rubber crumb: a forgiving end to a long fall
  cells(b, [-33, -31, 16, 33], [47, 52, 113], 0, (i, j) => (j === 1 && i === 1 ? { c: 0x7c5a80, mat: MAT.ASPHALT, surf: SURF.SOFT } : { c: j ? PAL.sidewalk : PAL.concreteWarm, mat: MAT.CONCRETE }));
  for (const [x, y, z, yaw, w, c] of [[-22.5, 3.1, 52, 180, 13, PAL.hotPink], [2, 3.1, 52, 180, 9, PAL.bridgeRed], [-31, 3.1, 78, 270, 13, PAL.turquoise], [-31, 3.1, 101, 270, 13, PAL.mustard]]) b.at(x, y, z, yaw, () => { const n = Math.round(w); for (let i = 0; i < n; i++) { const p = -w / 2 + w * i / n, q = p + w / n, s = { c: i % 2 ? PAL.white : c, mat: MAT.LEAF, aux: 0, solid: false }; b.quad([p, -0.5, 1.3], [q, -0.5, 1.3], [q, 0, 0.05], [p, 0, 0.05], s); } });
  escape(b, 7.5, 52, 0, 4, PAL.bridgeRed); escape(b, -31, 94.5, 90, 8, PAL.ink); escape(b, -31, 82, 90, 6, PAL.white); escape(b, 15, 80, 270, 5, PAL.turquoise);
  // ways back up
  b.at(-11.7, 0, 54.6, () => b.lift({ to: b_pt(-11.7, 54.6, 20.3, SHAFT.top + 0.05, 108.1), yaw: SHAFT.yaw, label: 'Top floor' })); b.lift({ p: [-28.5, 0, 66.5], to: [-20.5, Y.C + 0.05, 83.5], yaw: 90, label: 'Pool deck' });
  b.lift({ p: [-6.4, Y.E, 56.5 - 3.2 + 0.4], r: 1.1, to: [20.3, SHAFT.top + 0.05, 108.1], yaw: SHAFT.yaw, label: 'Top floor' }); b.lift({ p: [16.8, 0, 90], to: [20.3, SHAFT.top + 0.05, 108.1], yaw: SHAFT.yaw, label: 'Top floor' });
  for (const [x, z, yaw] of [[-31.6, 49, 90], [8, 51.6, 180], [31.8, 90, 270], [-31.9, 112, 90]]) b.at(x, 0, z, yaw, () => lamp(b, { h: 6.5, kind: 'deco' }));
  for (const [x, z] of [[-26, 51], [-1, 51]]) b.at(x, 0, z, () => bench(b));
  for (const [x, z, s] of [[-32, 60, 1], [-32, 89.5, 2], [30.8, 107, 4], [5, 112, 6]]) b.at(x, 0, z, () => palm(b, { h: 9 + s % 3, seed: s }));
  for (const [x, z, c] of [[-9, 90.7, 0xffb14e], [8, 90, 0x25c0b7], [-11.5, 60, 0xff4f8b], [-9.6, 80, 0xffb14e]]) b.glow({ p: [x, 5.5, z], c, r: 1.2, pool: 12 });
}
const b_pt = (ox, oz, x, y, z) => [x - ox, y, z - oz];                          // lift targets are local to the pad

export function build(b) {
  street(b); shaft(b); bridgeA(b); roofG(b); roofB(b); roofC(b); roofD(b); roofE(b); roofF(b); corkscrew(b); alleys(b);
  lights(b, [-31, Y.B + 4, 100], [-14, Y.B + 3, 110], { n: 5 });
  b.spawn({ id: 'rooftops', name: 'Penthouse Lines', p: [20.3, SHAFT.top, 108.1], yaw: SHAFT.yaw, order: 7, icon: 'tower', desc: 'Roof to roof on the left, or straight on down the Elevator Shaft.' });
  b.zone({ name: 'Penthouse Lines', sub: 'Mind the gap. All of them.', box: [-33, -1, 47, 33, 70, 113] });
  b.gap({ name: 'Signal Lost', pts: 600, a: [-10, Y.G - 0.5, 94, -6, Y.G + 3, 100], b: [-31, Y.B - 0.5, 92, -14, Y.B + 4, 111] });
  b.gap({ name: 'Double Dip', pts: 600, a: [-28, Y.B - 0.5, 91, -22, Y.B + 3, 97], b: [-31, Y.C - 0.5, 69, -12, Y.C + 4, 87.1] });
  b.gap({ name: 'Second Helping', pts: 600, a: [-28, Y.C - 0.5, 68, -22, Y.C + 3, 74], b: [-31, Y.D - 0.5, 52, -14, Y.D + 4, 64.1] });
  b.gap({ name: 'Laundry Day', pts: 700, a: [-14, Y.C - 0.5, 79, -11, Y.C + 3, 88], b: [-7.1, Y.F - 0.5, 69, 15, Y.F + 4, 88] });
  b.gap({ name: 'Mattress Money', pts: 700, a: [-16, Y.D - 0.5, 54, -13, Y.D + 3, 64], b: [-9.6, Y.E - 0.5, 52, 12, Y.E + 4, 64] });
  b.gap({ name: 'Tank Drop', pts: 600, a: [0, Y.F - 0.5, 68, 6, Y.F + 3, 72], b: [-9.6, Y.E - 0.5, 52, 12, Y.E + 4, 64.1] });
}
