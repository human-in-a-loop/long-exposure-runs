// Penthouse Lines: six downtown buildings whose roofs step down 46 > 40 > 35 > 30 > 24.5 > 19 m, joined by jumps, chutes and a corkscrew ramp,
// and the Elevator Shaft, a dead drop down the front of the tallest one that fires you north onto Gravity Ave.
import { track, transition, traceField, smin, circle, shade } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { palm, lights, bench, lamp } from '../props.js';
import { wayOut, downhill } from './lowend.js';
import { TAU, DEG, lerp, clamp } from '../../core/math.js';

const NO = SURF.NORIDE, DECOR = { solid: false, detail: true };
const SHAFT = { x: 22.8, z: 100, yaw: 163, top: 46, R: 13, half: 4.5 };          // lip centre; the run leaves the plot 17 degrees east of north
const START = { p: [20.75, SHAFT.top, 106.7], up: [20.75, SHAFT.top + 0.05, 106.7] };                // 7 m from the lip, so the camera behind you clears the back wall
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
/** Turn an outline round but keep its first corner: poly() fans out from there, and a hollow shape only fills properly from the corner that sees all the others. */
const flip = (P) => [P[0], ...P.slice(1).reverse()];
/** Low wall along a roof edge, from a to c with the roof on the +X side (the left hand as you go). Its inside is a small quarter pipe: ride into it and it sends you up and hands you back, instead of tripping you 40 m above the street. */
function parapet(b, y, a, c, k, R = 0.7, n = 3, from = 0, surf = SURF.CONCRETE) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), yaw = Math.atan2(c[0] - a[0], c[1] - a[1]) / DEG, T = 0.28, S = { c: k, mat: MAT.PLAIN, surf };
  b.at(a[0], y, a[1], yaw, () => {
    const q = (i) => { const t = i / n * Math.PI / 2; return [T + R * (1 - Math.sin(t)), i ? R * (1 - Math.cos(t)) : -0.02, Math.sin(t), Math.cos(t)]; };
    b.grid(1, n, (u, v) => { const p = q(Math.round(v * n)); return [p[0], p[1], (1 - u) * L, p[2], p[3], 0]; }, S, { uv: (u, v) => [u * L, v] });
    b.quad([0, R, 0], [0, R, L], [T, R, L], [T, R, 0], S); b.quad([0, 0, 0], [0, 0, L], [0, R, L], [0, R, 0], S);
    for (const z of [0, L]) { const P = [[0, 0, z], [0, R, z], ...Array.from({ length: n + 1 }, (_, i) => n - i).map((i) => [q(i)[0], q(i)[1], z])]; b.poly(z ? P : flip(P), S); }
    b.coping([[T, R, 0], [T, R, L - from]], [1, 0], { draw: false });
  });
}
/** Painted arrow head on a floor, pointing along yaw. */
const arrow = (b, x, y, z, yaw, c) => b.at(x, y + 0.015, z, yaw, () => { for (const g of [-0.9, 0.9]) { const P = [[0, 0, 1], [g, 0, 0.1], [g, 0, -0.6], [0, 0, 0.3]]; b.poly(g > 0 ? P : P.reverse(), { c, mat: MAT.LANE, solid: false }); } });
/** Take-off at a roof edge, flowing along yaw. Its sides run out in slopes, so clipping one lifts you instead of stopping you. */
function kick(b, x, y, z, yaw, w = 4, a = 14.4, c = PAL.hotPink) {
  const P = track(-3.95, 0.012, 0).arc(a, 3.95 / Math.sin(a * DEG)).pts, end = P.at(-1)[0], D = { c: PAL.ink, mat: MAT.PLAIN };
  b.at(x, y, z, yaw, () => {
    b.profile(-w / 2, w / 2, P, { style: { c, mat: MAT.PAINT }, sides: false });
    for (const g of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const X = g * w / 2, o = (p) => [X + g * 1.6 * p[1], 0, p[0]], G = [[X, P[i][1], P[i][0]], [X, P[i + 1][1], P[i + 1][0]], o(P[i + 1]), ...(i ? [o(P[i])] : [])]; b.poly(g > 0 ? G : G.reverse(), D); }
    const h = P.at(-1)[1]; for (const g of [-1, 1]) { const T = [[g * w / 2, 0, end], [g * (w / 2 + 1.6 * h), 0, end], [g * w / 2, h, end]]; b.poly(g > 0 ? T : T.reverse(), D); }
  });
}
/** Sloped landing: tall at the roof edge, easing out into the roof. */
function landing(b, x, y, z, yaw, { w = 4.4, h = 2.4, a = 21, c = PAL.turquoise, side = PAL.ink, surf = SURF.PAINT, lip = 0 } = {}) {
  const t = (lip ? track(0, h, -90).arc(-a, lip) : track(0, h, -a)).lineToY(8 * (1 - Math.cos(a * DEG))).arc(0, 8);
  b.at(x, y, z, yaw, () => { b.profile(-w / 2, w / 2, t.pts, { style: { c, mat: MAT.PAINT, surf }, sideStyle: { c: side, mat: MAT.PLAIN, surf: NO } }); if (lip) b.coping([[-w / 2, h, 0], [w / 2, h, 0]], [0, 1], { c: PAL.white }); for (const s of [1, 2, 3]) b.quad([-w / 2, yOn(t.pts, s * 1.5 + 0.35) + 0.015, s * 1.5 + 0.35], [w / 2, yOn(t.pts, s * 1.5 + 0.35) + 0.015, s * 1.5 + 0.35], [w / 2, yOn(t.pts, s * 1.5) + 0.015, s * 1.5], [-w / 2, yOn(t.pts, s * 1.5) + 0.015, s * 1.5], { c: PAL.white, mat: MAT.LANE, solid: false }); });
}
/** Plank ramp from one roof down to the next, soft at both ends. */
function chute(b, x, y, z, yaw, { w = 2.6, drop = 5, a = 24, c = PAL.woodPly, guard = 0 } = {}) {
  const t = track(0, drop, 0).arc(-a, 5).lineToY(5 * (1 - Math.cos(a * DEG))).arc(0, 5), P = t.pts, u = (p) => Math.max(-0.02, p[1] - 0.24);
  b.at(x, y - drop, z, yaw, () => {
    b.profile(-w / 2, w / 2, P, { base: (q) => Math.max(0, yOn(P, q) - 0.24), style: { c, mat: MAT.WOOD }, sideStyle: { c: PAL.mustard, mat: MAT.METAL, surf: NO } });
    for (let i = 0; i < P.length - 1; i++) if (P[i][1] > 0.3) b.quad([-w / 2, u(P[i]), P[i][0]], [w / 2, u(P[i]), P[i][0]], [w / 2, u(P[i + 1]), P[i + 1][0]], [-w / 2, u(P[i + 1]), P[i + 1][0]], { c: PAL.woodDeck, mat: MAT.WOOD, solid: false });
    if (guard) for (const g of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], x = g * w / 2, G = [[x, p[1] - 0.24, p[0]], [x, q[1] - 0.24, q[0]], [x, q[1] + guard, q[0]], [x, p[1] + guard, p[0]]], S = { c: PAL.mustard, mat: MAT.METAL, surf: NO }; b.poly(G, S); b.poly(G.slice().reverse(), S); }
  });
  return t.z;
}
/** Striped canvas across an alley: soft to land on, tilted so you roll off the low end. */
function awning(b, x0, z0, x1, z1, y0, y1, axis, c) {
  const n = 6; for (let i = 0; i < n; i++) { const s = { c: i % 2 ? PAL.white : c, mat: MAT.LEAF, aux: 0, surf: SURF.SOFT }, p = (t, k) => axis === 'z' ? [lerp(x0, x1, k ? (i + 1) / n : i / n), lerp(y0, y1, t), lerp(z0, z1, t)] : [lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, k ? (i + 1) / n : i / n)];
    const q = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)]; const up = axis === 'z' ? (z1 > z0) === (x1 > x0) : (z1 > z0) !== (x1 > x0), o = up ? q : q.reverse(); b.quad(...o, s); b.quad(...o.slice().reverse(), { ...s, solid: false }); }
}

function shaft(b) {
  const { R, top, half } = SHAFT, t = track(0, top, -90), W = 1.7, flat = 3.4; t.line(top - R).arc(0, R); const wall = t.pts;
  // cross-section of the two gutters: the wall curls up into the fins like a bobsled run, so drifting sideways turns you back instead of throwing you out
  const curl = [0, 30, 60, 90].map((d) => { const a = d * DEG, nx = 1.5 * Math.sin(a), nh = (half - flat) * Math.cos(a), l = Math.hypot(nx, nh); return { x: flat + (half - flat) * Math.sin(a), h: 1.5 * (1 - Math.cos(a)), nx: nx / l, nh: nh / l }; });
  b.at(SHAFT.x, 0, SHAFT.z, SHAFT.yaw, () => {
    // the drop itself, one colour per column: doors, plum, neon line
    const X = [-flat, -1.3, -0.22, 0.22, 1.3, flat], C = [0x453a5e, 0x5b4a78, PAL.hotPink, 0x5b4a78, 0x453a5e], ys = [[top, 1]];
    for (let f = Math.floor((top - 2.7) / 4); f * 4 >= R + 1; f--) ys.push([f * 4 + 2.6, 0], [f * 4, 1]);
    const rows = [...ys.map(([y], i) => ({ z: 0, y, nz: 1, ny: 0, door: ys[i + 1]?.[1] === 1 && ys[i][1] === 0 })), ...wall.filter((p) => p[1] < ys.at(-1)[0] - 0.05).map((p) => ({ z: p[0], y: p[1], nz: p[2], ny: p[3] }))];
    // people who hop off the wall on the way down come back to it here, hard: this band of the curve is padded
    const pad = (r) => (r.z > 0.3 && r.z < 6 ? SURF.SOFT : SURF.PAINT);
    let s = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      const p = rows[i], q = rows[i + 1], L = Math.hypot(p.z - q.z, p.y - q.y);
      for (let k = 0; k < 5; k++) {
        const door = p.door && (k === 0 || k === 4), glow = k === 2, S = b._s({ c: door ? PAL.steelCoping : C[k], mat: door ? MAT.METAL : glow ? MAT.GLOW : MAT.PAINT, surf: pad(p) });
        const v = (r, x, w) => b.vert(x, r.y, r.z, 0, r.ny, r.nz, x, w, S), a = v(p, X[k], s), c = v(p, X[k + 1], s), d = v(q, X[k + 1], s + L), e = v(q, X[k], s + L); b.tri(a, c, d, S); b.tri(a, d, e, S);
        if (door) b.box((X[k] + X[k + 1]) / 2 - 0.04, q.y, 0.01, (X[k] + X[k + 1]) / 2 + 0.04, p.y, 0.03, { c: PAL.stuccoButter, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
      }
      const S = b._s({ c: i % 2 ? PAL.ink : PAL.mustard, mat: MAT.PAINT, surf: pad(p) });
      for (const g of [-1, 1]) { const v = (r, u, w) => b.vert(g * u.x, r.y + r.ny * u.h, r.z + r.nz * u.h, -g * u.nx, r.ny * u.nh, r.nz * u.nh, u.x + u.h, w, S), A = curl.map((u) => v(p, u, s)), B = curl.map((u) => v(q, u, s + L)); for (let k = 0; k < 3; k++) { b.tri(A[k], A[k + 1], B[k + 1], S); b.tri(A[k], B[k + 1], B[k], S); } }
      s += L;
    }
    // front and outside of the fins
    const S = { c: PAL.turquoise, mat: MAT.PAINT, surf: NO }, K = { c: 0x453a5e, mat: MAT.PAINT, surf: NO }, o = (p) => [p[0] + p[2] * 1.5, p[1] + p[3] * 1.5];
    for (const g of [-1, 1]) for (let i = 0; i < wall.length - 1; i++) {
      const P = o(wall[i]), Q = o(wall[i + 1]), xi = g * half, xo = g * (half + W), low = (r) => (r[0] > 1.51 ? 0 : r[1]);
      b.quad([Math.min(xi, xo), P[1], P[0]], [Math.min(xi, xo), Q[1], Q[0]], [Math.max(xi, xo), Q[1], Q[0]], [Math.max(xi, xo), P[1], P[0]], i % 2 ? S : { ...S, c: PAL.white });
      const side = [[xo, low(P), i && P[0] > 1.51 ? P[0] : 0], [xo, low(Q), Q[0] > 1.51 ? Q[0] : 0], [xo, Q[1], Q[0]], [xo, P[1], P[0]]]; b.poly(g > 0 ? side.reverse() : side, K);
    }
    for (const g of [-1, 1]) { const z = wall.at(-1)[0], P = [[half + W, 0], [half + W, 1.5], ...curl.slice().reverse().map((u) => [u.x, u.h])].map(([x, y]) => [g * x, y, z]); b.poly(g > 0 ? P : flip(P), { c: PAL.hotPink, mat: MAT.GLOW, surf: NO }); }
    // the lip follows the curl, so there is a way in wherever you roll over the edge
    const lip = [...curl.map((u) => [-u.x, u.h, u.nx, u.nh]).reverse(), ...curl.map((u) => [u.x, u.h, -u.nx, u.nh])]; b.coping(lip.map((u) => [u[0], top, u[1]]), lip.map((u) => [u[2], u[3]]), { r: 0.07, c: PAL.mustard });
    // tower body, roof and machine room
    const x = half + W, z = -11; b.box(-x, 0, z, x, top, 0, { c: PAL.stuccoCoral, mat: MAT.DECO, aux: 40, surf: NO }, { faces: 'xXz', aoBase: 0.85 });
    b.box(-x - 0.15, top - 1.1, z - 0.15, x + 0.15, top - 0.4, 0, { c: PAL.turquoise, mat: MAT.PLAIN, solid: false }, { faces: 'xXyYz' });
    cells(b, [-x, -2, -0.22, 0.22, 2, x], [z, -7, -0.9, 0], top, (i, j) => ({ c: j === 2 ? (i % 2 ? PAL.mustard : PAL.ink) : i === 2 ? PAL.hotPink : i === 1 || i === 3 ? 0x5b4a78 : PAL.concreteWarm, mat: i === 2 && j < 2 ? MAT.GLOW : MAT.PAINT, surf: SURF.PAINT }));
    for (const g of [-1, 1]) { const P = [[g * half, top, 0], ...curl.slice(0, 4).map((u) => [g * u.x, top, u.h])]; b.poly(g > 0 ? flip(P) : P, { c: PAL.ink, mat: MAT.PAINT }); }
    // the machine room hangs on a post in the corner, high enough to ride underneath: people who turn right round up here come along the back wall
    b.box(-x, top, z, -x + 0.45, top + 2.6, z + 0.45, { c: PAL.bridgeRed, mat: MAT.METAL, surf: NO }, { faces: 'xXzZ' }); b.box(-x - 0.1, top + 2.6, z - 0.1, -x + 3.2, top + 4.8, z + 1.7, { c: PAL.stuccoButter, mat: MAT.PLAIN, solid: false }, { faces: 'xXYyzZ' });
    b.box(-x + 0.5, top + 3, z + 1.7, -x + 2.6, top + 4.4, z + 1.73, { c: PAL.stuccoButter, mat: MAT.GLOW, solid: false }, { faces: 'Z' });
    // walls round the roof, each with a sloped kerb at its foot: ride into one and it hands you back
    const rim = { c: PAL.turquoise, mat: MAT.PLAIN, surf: NO }, cove = { c: PAL.mustard, mat: MAT.PAINT }, par = (x0, z0, x1, z1) => b.box(x0, top, z0, x1, top + 1, z1, rim, { faces: 'xXYzZ' }); par(-x, z, -x + 0.3, -4); par(x - 0.3, z, x, -7.6); par(-x, z, x, z + 0.3);
    for (const q of [2.6, 4.2]) arrow(b, q, top, -5.8, 90, PAL.turquoise);           // the other way down: over the bridge to the roofs
    const u = x - 0.3, w = z + 0.3; b.quad([-u, top + 0.5, w], [-u, top + 0.5, -4.2], [-u + 0.8, top, -4.2], [-u + 0.8, top, w], cove); b.quad([u - 0.8, top, w], [u - 0.8, top, -7.6], [u, top + 0.5, -7.6], [u, top + 0.5, w], cove); b.quad([-u, top + 0.5, w], [-u, top, w + 0.8], [u, top, w + 0.8], [u, top + 0.5, w], cove);
    // the last four metres narrow towards the lip, so a wobbly push still ends up over the edge and not against a wall
    for (const g of [-1, 1]) { b.prism([[g * x, -4.2], [g * (half + 0.06), 1.5], [g * x, 1.5]], top, top + 1, rim); const P = [[g * u, top + 0.5, -4.2], [g * (u - 0.8), top, -4.2], [g * 4.6, top, 0]]; b.poly(g > 0 ? P : P.reverse(), cove); if (g > 0) b.poly([[u, top + 0.5, -4.2], [u, top, -4.2], [u - 0.8, top, -4.2]], rim); }
    // winding gear over the lip, with the cage that never came back
    for (const g of [-1, 1]) b.box(g * 5.6 - 0.25, top, 0.95, g * 5.6 + 0.25, top + 5, 1.45, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, { faces: 'xXzZ' });
    b.box(-5.9, top + 5, 0.9, 5.9, top + 5.6, 1.5, { c: PAL.bridgeRed, mat: MAT.METAL, solid: false }, { faces: 'xXYyzZ' }); b.at(0, top + 6.8, 1.2, () => b.tilt(90, 0, () => b.cyl(0, -0.2, 0, 1.3, 0.2, 1.3, 16, { c: PAL.mustard, mat: MAT.METAL, solid: false }, { base: true })));
    b.at(0, top + 3.3, 1.05, 0, () => b.sign({ text: 'GOING DOWN', w: 9, h: 1.6, both: true, glow: true, style: { bg: '#26222e', fg: '#ff4f8b', border: '#f2ac2e', neon: true } }));
    net(b);
    // the ramp at the end of the drop: thirty metres a second sends you over the oncoming lane instead of through it. The far side slopes away too, so nobody rides into a wall
    b.at(0, 0, 16.9, 0, () => {
      const w = 3.25, h = 0.6, side = { c: PAL.ink, mat: MAT.PLAIN }, z = b.kicker({ w: w * 2, h, angle: 12.5, back: false, style: { c: PAL.mustard, mat: MAT.PAINT }, sideStyle: side }).len;
      b.quad([w, 0, z + 2.3], [w, h, z], [-w, h, z], [-w, 0, z + 2.3], { c: PAL.hotPink, mat: MAT.PAINT }); for (const g of [-1, 1]) { const P = [[g * w, 0, z], [g * w, 0, z + 2.3], [g * w, h, z]]; b.poly(g > 0 ? P.reverse() : P, side); }
    });
    b.gap({ name: 'Lost Your Floor', pts: 1500, a: [-5, 0.1, 19, 5, 2.4, 25], b: [-8, -0.2, 34, 8, 1, 76] });
    for (const y of [12, 24, 36, 45]) for (const g of [-1, 1]) b.glow({ p: [g * 5.3, y, 1.8], c: y % 24 ? 0x25c0b7 : 0xff4f8b, r: 2.4, pool: y < 13 ? 16 : 0 });
    // arrows running out across the ground, either side of the ramp and not past the kerb
    for (const z0 of [13.7, 25.3, 28.3]) for (const g of [-1.6, 1.6]) { const P = [[0, 0.015, z0 + 2.4], [g, 0.015, z0 + 0.8], [g, 0.015, z0], [0, 0.015, z0 + 1.6]]; b.poly(g > 0 ? P : P.reverse(), { c: PAL.hotPink, mat: MAT.LANE, solid: false }); }
  });
  const f = [Math.sin(SHAFT.yaw * DEG), Math.cos(SHAFT.yaw * DEG)], bend = Math.tan(1.75 * DEG);
  // the shaft points 17 degrees off the avenue. A hint of a left turn in the curve at the bottom, where the wheels bite hardest, and you come down up the middle of the road instead of sliding across into the right hand lane
  const on = (s, y) => { const l = bend * Math.max(0, s - 4); return [SHAFT.x + f[0] * s + f[1] * l, y, SHAFT.z + f[1] * s - f[0] * l]; };
  b.guide([...wall.filter((_, i) => i % 2 === 0).map((p) => on(p[0], p[1])), ...[13, 20, 27, 34, 41].map((s) => on(s, 0))], { r: 5, k: 1 });
  // landing: gather people in the middle of the avenue, between the two lanes, wherever they come down
  b.guide([on(41, 0), on(48, 0), [39.4, 0, 47], [39.7, 0, 36], [40, 0, 24], [40, 0, 10], [40, 0, -36], [40, 0, -108]], { r: 7, k: 1 });
}
/**
 * Safety net below the lip, for everybody who hits the trick thumb at the edge (most people, the first time). It hangs clear of the wall,
 * takes the fall, and tips you back in towards the shaft: a detour, not a slam. Drawn as webbing, ridden as a soft sheet.
 */
function net(b) {
  // a funnel: wide where people come down, just the width of the shaft where they leave it, with the sides curled up
  const { top, half } = SHAFT, near = [3.4, top - 24], far = [12.8, top - 2.6], W0 = 4.6, W1 = 6.8, hw = (t) => lerp(W0, W1, t), at = (u, t) => [u * hw(t), lerp(near[1], far[1], t) + 0.95 * u * u, lerp(near[0], far[0], t)];
  b.grid(6, 1, (u, v) => at(u * 2 - 1, v), { c: PAL.mustard, vis: false, surf: SURF.SOFT });
  const strap = (P, w, c) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], q = P[i + 1], d = [q[0] - a[0], q[2] - a[2]], l = Math.hypot(...d), e = Math.abs(d[0]) > Math.abs(d[1]) ? [0, w / 2 * (far[1] - near[1]) / 16, w / 2 * (far[0] - near[0]) / 16] : [w / 2 * d[1] / l, 0, 0]; b.leaf([[a[0] - e[0], a[1] - e[1], a[2] - e[2]], [a[0] + e[0], a[1] + e[1], a[2] + e[2]], [q[0] + e[0], q[1] + e[1], q[2] + e[2]], [q[0] - e[0], q[1] - e[1], q[2] - e[2]]], { c, mat: MAT.LANE }); } };
  for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; strap([at(u, 0), at(u, 1)], i % 8 ? 0.09 : 0.22, i % 8 ? PAL.mustard : PAL.hotPink); }
  for (let i = 0; i <= 10; i++) strap([-1, -0.5, 0, 0.5, 1].map((u) => at(u, i / 10)), i % 10 ? 0.09 : 0.22, i % 10 ? PAL.mustard : PAL.hotPink);
  // booms out from the fins, stays down from the winding gear
  const boom = { c: PAL.bridgeRed, mat: MAT.METAL, solid: false, detail: false }, wire = { c: PAL.ink, mat: MAT.METAL, solid: false };
  for (const g of [-1, 1]) { const tip = at(g, 1), foot = at(g, 0); b.tube([[g * 5.6, top - 3.4, 1.5], [tip[0], tip[1] - 0.15, tip[2] + 0.3]], 0.13, boom, { seg: 5, caps: false }); b.tube([[g * 5.6, top + 5.2, 1.2], tip], 0.03, wire, { seg: 3, caps: false }); b.tube([[g * 5.6, foot[1] + 0.6, 1.5], foot], 0.05, boom, { seg: 3, caps: false }); }
  b.gap({ name: 'Missed the Lift', pts: 400, a: [-6, top - 0.3, -8, 6, top + 1.2, 2], b: [-W1 - 1, near[1] - 0.5, near[0] - 0.4, W1 + 1, far[1] + 2, far[0] + 1] });
}

/** Bobsled ramp wound round a striped silo: leaves the E roof heading east, reaches the street heading west. */
function corkscrew(b) {
  const { x: cx, z: cz, r0, r1, R, lip, turns } = HELIX, H = Y.E, n = Math.round(turns * 36), arc = 6;
  const sect = (phi) => { const a = phi * DEG, foot = r1 - R * Math.sin(a), out = [[r0, 0, 0, 1], [foot, 0, 0, 1]]; for (let i = 1; i <= arc; i++) { const q = a * i / arc; out.push([foot + R * Math.sin(q), R * (1 - Math.cos(q)), -Math.sin(q), Math.cos(q)]); } return out; };
  // height by distance along the middle: the slope sets in on the way over from the roof, so even a slow roll gets carried down
  const len = 6.3 * TAU * turns, m = H / (len + 3.1), slope = (w) => m * Math.min(1, (w + 9.2) / 12.2), yAt = (w) => H - m * (w < 3 ? (w + 9.2) ** 2 / 24.4 : w + 3.1);
  const stations = []; for (let i = 0; i <= 5; i++) { const w = lerp(-9.2, 0, i / 5); stations.push({ o: [lerp(12, cx, i / 5), yAt(w), cz], d: [0, 1], t: sect(Math.max(4, lip * Math.min(1, i / 4))), s: w, lead: true }); }
  for (let i = 1; i <= n; i++) { const a = TAU * turns * i / n; stations.push({ o: [cx, yAt(6.3 * a), cz], d: [Math.sin(a), Math.cos(a)], t: sect(lip), s: 6.3 * a }); }
  // normals lean downhill as well as inwards: gravity goes by them, and without that nobody rolls down
  const rows = stations.map((q, i) => {
    const S = b._s({ c: [PAL.turquoise, 0x1fa8a0][(i >> 2) & 1], mat: MAT.PAINT }), at = (r, y, nr, ny, w) => { const k = ny * slope(q.s) * (q.lead ? 1 : 6.3 / r), l = Math.hypot(1, k), x = q.d[0], z = q.d[1]; return b.vert(q.o[0] + x * r, q.o[1] + y, q.o[2] + z * r, (x * nr + z * k) / l, ny / l, (z * nr - x * k) / l, w, q.s, S); };
    return { S, ids: q.t.map((p) => at(p[0], p[1], p[2], p[3], p[0])) };
  });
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
  const t = track(0, 0, 0).arc(14, 24), top = t.pts.at(-1); b.at(13, 0, 49.1, 270, () => b.profile(-2.05, 1.3, [...t.pts, [top[0] + 3.4, 0]], { style: { c: PAL.hotPink, mat: MAT.PAINT }, sideStyle: { c: PAL.ink, mat: MAT.PLAIN } }));
  // and on down the street between the two lanes, like the foot of the shaft
  b.guide([[-4, 0, 49], [-16, 0, 47], [-28, 0, 43.4], [-38, 0, 40.8], [-48, 0, 40], [-112, 0, 40]], { r: 7, k: 1 });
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
  parapet(b, y, [-9, 111], [11, 111], PAL.cobalt); parapet(b, y, [11, 101.6], [11, 92], PAL.cobalt); parapet(b, y, [11, 111], [11, 107.6], PAL.cobalt); parapet(b, y, [11, 92], [-3, 92], PAL.cobalt); parapet(b, y, [-9, 99.4], [-9, 111], PAL.cobalt);
  // the diving board: a platform off the corner that points at the next roof but one and shortens the leap for people who come in slowly
  { const D = { c: PAL.hotPink, mat: MAT.PAINT }, A = [[-9, 92], [-5.5, 92], [-8.5, 89], [-12, 92.5], [-9, 95.5]], lay = (h) => A.map((p) => [p[0], y + h, p[1]]);
    b.poly(lay(0), D); b.poly(flip(lay(-0.3)), { c: PAL.ink, mat: MAT.PLAIN, solid: false }); for (let i = 1; i < 4; i++) { const p = A[i], q = A[i + 1]; b.quad([p[0], y - 0.3, p[1]], [q[0], y - 0.3, q[1]], [q[0], y, q[1]], [p[0], y, p[1]], { c: PAL.white, mat: MAT.PAINT, surf: NO }); } }
  arrow(b, -2.6, y, 98.2, 265, PAL.turquoise); arrow(b, -4.4, y, 95.4, 229, PAL.hotPink);      // two take-offs, each with an arrow in its own colour
  kick(b, -9, y, 97.3, 270, 4, 14.4, PAL.turquoise);
  hut(b, 8.6, y, 96.2, 180, PAL.stuccoSky);
  // vents as low manual boxes
  for (const [x, z] of [[4.4, 108.2], [8.2, 108]]) b.box(x, y, z, x + 1.2, y + 0.45, z + 2.6, { c: PAL.steelCoping, mat: MAT.METAL }, { grind: 'xXzZ' });
}
function roofB(b) {                                                              // helipad
  const y = Y.B; block(b, -31, 92, -14, 111, y, { mat: MAT.LOFT, c: PAL.brickRed, trim: PAL.mustard, aux: 20 });
  cells(b, [-31, -14], [92, 111], y, () => roof(0xc9b7a2));
  landing(b, -14, y, 95.9, 270, { w: 7.3, h: 2.6, lip: 0.6, side: PAL.brickRed }); kick(b, -23.5, y, 92, 180, 4.6, 12);
  // the wall opposite bends round the corner: whoever comes over from next door and just keeps rolling is swung north, to the ramp, instead of being sent straight back. Both its ends run out in the floor
  const T = transition(2.2, 2.5), N = 9, cols = Array.from({ length: N + 1 }, (_, i) => { const a = lerp(107, 28, i / N) * DEG, s = Math.min(1, 0.02 + i / 1.5, 0.02 + (N - i) / 2); return [-20 - 6.4 * Math.sin(a), 94 + 6.4 * Math.cos(a), -Math.sin(a), Math.cos(a), s]; });
  b.grid(N, T.length - 1, (u, v) => { const [x, z, ox, oz, s] = cols[Math.round(u * N)], t = T[Math.round(v * (T.length - 1))]; return [x + ox * t.d * s, y + t.y * s, z + oz * t.d * s, ox * t.nd, t.ny, oz * t.nd]; }, { c: PAL.mustard, mat: MAT.PAINT, surf: SURF.SOFT });
  // behind its lip the corner of the roof is filled up, further round it is only a rim
  const lip = cols.map(([x, z, ox, oz, s]) => [x + ox * 2.2 * s, y + 2.5 * s, z + oz * 2.2 * s]), out = lip.map((q, i) => cols[i][3] < 0.7 ? [-31, q[1], Math.max(92.05, q[2])] : [q[0], q[1], q[2] + 0.4]), dark = { c: shade(PAL.mustard, 0.72), mat: MAT.PLAIN };
  b.coping(lip, cols.map((c) => [-c[2], -c[3]]), { draw: false }); let zW = 0;
  for (let i = 0; i < N; i++) {
    const p = out[i], q = out[i + 1], turn = p[0] === -31 && q[0] !== -31, C = [-31, p[1], q[2]]; if (turn) zW = q[2];
    b.poly([lip[i], p, ...(turn ? [C] : []), q, lip[i + 1]], { c: shade(PAL.mustard, 1.08), mat: MAT.PAINT }); for (const [g, h] of turn ? [[p, C], [C, q]] : [[p, q]]) b.poly([[g[0], y, g[2]], [h[0], y, h[2]], h, g], dark);
  }
  b.at(-19, y, 106, () => {
    b.cyl(0, 0, 0, 4.75, 0.32, 4.1, 28, { c: PAL.cobalt, mat: MAT.PAINT }, { grind: true });
    const ring = (r, w, c, m = MAT.LANE) => b.revolve([[r, 0.335, 0, 1], [r + w, 0.335, 0, 1]], 28, { c, mat: m, solid: false }); ring(3.5, 0.25, PAL.mustard); ring(0, 2.5, PAL.hotPink);
    for (const [x0, z0, x1, z1] of [[-1.3, -1.6, -0.7, 1.6], [0.7, -1.6, 1.3, 1.6], [-0.7, -0.3, 0.7, 0.3]]) b.quad([x0, 0.35, z1], [x1, 0.35, z1], [x1, 0.35, z0], [x0, 0.35, z0], { c: PAL.white, mat: MAT.LANE, solid: false });
    for (let i = 0; i < 4; i++) { const a = TAU * (i + 0.5) / 4; b.glow({ p: [Math.sin(a) * 4.4, 0.4, Math.cos(a) * 4.4], c: 0x25c0b7, r: 0.9, pool: i % 2 ? 6 : 0 }); }
  });
  b.glow({ p: [-25, y + 2, 98], c: 0xffc987, r: 0.1, pool: 12 }); hut(b, -29.3, y, 110.7, 180, PAL.brickDark);
  parapet(b, y, [-31, zW], [-31, 111], PAL.mustard); parapet(b, y, [-31, 111], [-14, 111], PAL.mustard); parapet(b, y, [-14, 111], [-14, 99.6], PAL.mustard); parapet(b, y, [-14, 92], [-20.5, 92], PAL.mustard);
}
function roofC(b) {                                                              // the pool
  const y = Y.C, f = (x, z) => smin(Math.hypot(x + 17.3, z - 74.2) - 3.3, Math.hypot(x + 15.4, z - 72.6) - 2.3, 1.6), O = traceField(f, [-24, 68, -11, 82], 0.62);
  block(b, -31, 69, -12, 87, y, { mat: MAT.DECO, c: PAL.stuccoPink, trim: PAL.turquoise, aux: 120 });
  b.deck([[-21.4, 69], [-12, 69], [-12, 78.2], [-21.4, 78.2]], [O], y, { c: PAL.stuccoCream, mat: MAT.TILE, surf: SURF.SOFT });      // people arrive here from ten metres up: everything they can come down on gives
  b.bowl({ outline: O, R: 1.75, depth: 1.75, lipY: y, style: { c: 0x6fd6d2, mat: MAT.TILE, surf: SURF.SOFT }, floor: { c: 0x49b9c4, mat: MAT.TILE, surf: SURF.SOFT }, tile: { c: PAL.cobalt, mat: MAT.TILE, surf: SURF.SOFT }, coping: false });
  wayOut(b, { x: -17.3, y, z: 74.2, r: 3.3, back: 1.4, yaw: 270, flat: 14, far: 40, a: 32, R: 1.75, depth: 1.75, wall: { c: 0x6fd6d2, mat: MAT.TILE, surf: SURF.SOFT }, lane: { c: PAL.hotPink, mat: MAT.TILE, surf: SURF.SOFT }, arrow: { c: PAL.white, mat: MAT.PAINT, solid: false }, rim: O.slice(0, -1), inwards: downhill(f), copingStyle: { c: PAL.white, r: 0.06 } });
  const soft = () => ({ c: PAL.mustard, mat: MAT.PLAIN, surf: SURF.SOFT }); cells(b, [-31, -21.4], [69, 78.2], y, soft); cells(b, [-31, -12], [78.2, 87], y, soft); landing(b, -19.75, y, 87, 180, { w: 14.9, c: PAL.stuccoCoral, side: PAL.stuccoPink, surf: SURF.SOFT }); kick(b, -25, y, 69, 180, 4, 4);
  parapet(b, y, [-31, 69], [-31, 87], PAL.white); parapet(b, y, [-12, 80], [-12, 69], PAL.white); parapet(b, y, [-12, 69], [-22.2, 69], PAL.white);
  parapet(b, y, [-31, 87], [-27.2, 87], PAL.white);      // beside the landing: without it you roll out underneath the canvas and down the alley
  for (const [x, z, s] of [[-20.7, 70.3, 3], [-13.2, 70.4, 5]]) b.at(x, y, z, () => { b.cyl(0, 0, 0, 0.55, 0.6, 0.7, 10, { c: PAL.hotPink, mat: MAT.PLAIN, surf: NO }); palm(b, { h: 4.6, seed: s, solid: false, lean: 0.4, fronds: 11 }); });
  b.glow({ p: [-18, y - 1, 75.4], c: 0x45d6ff, r: 3.4, pool: 9 });
}
function roofD(b) {                                                              // billboard wall
  const y = Y.D; block(b, -31, 52, -14, 64, y, { mat: MAT.LOFT, c: PAL.brickTan, trim: PAL.hotPink, aux: 200 });
  cells(b, [-31, -14], [52, 64], y, () => ({ ...roof(0xb9bcc2), surf: SURF.SOFT })); landing(b, -23.8, y, 64, 180, { w: 13.6, h: 2.7, lip: 0.7, c: PAL.mustard, side: PAL.brickTan });
  // the big wall runs round the corner and down the west side, so a carve along it swings you back east, towards the next gap, and never out over the street
  const T = transition(2.2, 5.2), cx = -25.8, cz = 57.25, cols = [[-15, 54.75, 0, -1], ...Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI / 2; return [cx - 2.5 * Math.sin(a), cz - 2.5 * Math.cos(a), -Math.sin(a), -Math.cos(a)]; }), [-28.3, 64, -1, 0]], S = { c: PAL.plum, mat: MAT.PAINT }, dark = { c: shade(PAL.plum, 0.8), mat: MAT.PLAIN };
  b.grid(cols.length - 1, T.length - 1, (u, v) => { const [x, z, ox, oz] = cols[Math.round(u * (cols.length - 1))], t = T[Math.round(v * (T.length - 1))]; return [x + ox * t.d, y + t.y, z + oz * t.d, ox * t.nd, t.ny, oz * t.nd]; }, { ...S, surf: SURF.SOFT });
  const lip = cols.map((c) => [c[0] + c[2] * 2.2, y + 5.2, c[1] + c[3] * 2.2]); b.coping(lip, cols.map((c) => [-c[2], -c[3]]), { draw: false });
  b.poly([[-31, y + 5.2, 52.05], [-31, y + 5.2, 64], ...lip.slice().reverse(), [-15, y + 5.2, 52.05]], { c: PAL.hotPink, mat: MAT.PAINT });
  b.quad([-15, y, 52.05], [-31, y, 52.05], [-31, y + 5.2, 52.05], [-15, y + 5.2, 52.05], dark); b.quad([-31, y, 52.05], [-31, y, 64], [-31, y + 5.2, 64], [-31, y + 5.2, 52.05], dark);
  b.poly([[-31, y, 64], [-28.3, y, 64], ...T.slice(1).map((t) => [-28.3 - t.d, y + t.y, 64]), [-31, y + 5.2, 64]], dark); b.poly([[-15, y, 52.05], [-15, y + 5.2, 52.05], ...T.slice().reverse().map((t) => [-15, y + t.y, 54.75 - t.d])], dark);
  b.at(-20.4, y + 2.3, 52.58, 180, () => b.sign({ text: 'SOUP OF THE YEAR\nTASTES LIKE TUESDAY', w: 10, h: 2.5, back: false, style: { bg: '#f2ac2e', fg: '#26222e', border: '#ee8468' } }));
  b.at(-23, y + 0.5, 52.02, 0, () => b.sign({ text: 'PENTHOUSE LINES', w: 15.4, h: 4.2, back: false, glow: true, style: { bg: '#26222e', fg: '#f6f1e6', border: '#25c0b7', neon: true } }));
  parapet(b, y, [-17, 64], [-14, 64], PAL.hotPink); parapet(b, y, [-14, 54.4], [-14, 52], PAL.hotPink);
  chute(b, -14, y, 61.2, 90, { drop: 5.5, a: 29 }); b.glow({ p: [-17, y + 2, 62], c: 0xffc987, r: 0.1, pool: 11 }); for (const x of [-28, -18]) b.glow({ p: [x, y + 5.4, 51.4], c: 0xffe0a0, r: 1.5, pool: 0 });
}
const mat = (b, x0, z0, x1, z1, y) => cells(b, [x0, (x0 + x1) / 2, x1], [z0, (z0 + z1) / 2, z1], y, (i, j) => ({ c: (i + j) % 2 ? PAL.hotPink : PAL.mustard, mat: MAT.PLAIN, surf: SURF.SOFT }));
function roofE(b) {                                                              // crash mats, way down
  const y = Y.E; block(b, -9.5, 52, 12, 64, y, { mat: MAT.OFFICE, c: PAL.stuccoMint, trim: PAL.bridgeRed, aux: 160 });
  const X = [-9.5, -2.5, 0.5, 6.5, 12], Z = [52, 54.4, 57, 60.4, 64]; cells(b, X, Z, y, (i, j) => (i === 0 && j < 3) || (i === 2 && j > 1) ? null : roof(0xc4bbae));
  mat(b, -9.5, 52, -2.5, 60.4, y); mat(b, 0.5, 57, 6.5, 64, y);
  b.glow({ p: [2, y + 2, 59], c: 0xff9fc0, r: 0.1, pool: 11 }); b.glow({ p: [17, y + 2, 62.2], c: 0x25c0b7, r: 1, pool: 8 });
  parapet(b, y, [12, 52], [-9.5, 52], PAL.cobalt, 1.1, 4, 12.5); parapet(b, y, [-9.5, 52], [-9.5, 59.8], PAL.hotPink, 0.7, 3, 0, SURF.SOFT); parapet(b, y, [-9.5, 64], [14.6, 64], PAL.bridgeRed, 1.1, 4); parapet(b, y, [12, 60.1], [12, 52], PAL.bridgeRed);
  parapet(b, y, [20.4, 60.1], [12, 60.1], PAL.bridgeRed);
  // carve off the end of the big wall next door and you come down on this kerb. Its grind line leaves the edge half way along and swings in as a rail, towards the corkscrew
  const bend = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * 65 * DEG; return [2.8 + 5 * Math.sin(a), y + 1.1 - 0.5 * Math.max(0, i / 6 - 0.4), 57.28 - 5 * Math.cos(a), -Math.sin(a), Math.cos(a)]; });
  b.coping([[-9.5, y + 1.1, 52.28], ...bend.map((p) => p.slice(0, 3))], [[0, 1], ...bend.map((p) => p.slice(3))], { draw: false }); b.tube(bend.map((p) => [p[0], p[1] - 0.04, p[2]]), 0.045, { c: PAL.hotPink, mat: MAT.METAL, solid: false }, { seg: 4 }); for (const i of [3, 6]) b.cyl(bend[i][0], y, bend[i][2], 0.04, bend[i][1] - 0.04, 0.04, 4, { c: PAL.hotPink, mat: MAT.METAL, solid: false }, { cap: false });
  b.gap({ name: 'Soup to Nuts', pts: 900, a: [-20, Y.D + 0.5, 52, -14, Y.D + 7, 54.4], b: [-9.6, y + 0.4, 52, 4, y + 2, 53] });
  b.at(9.6, y, 56.4, 90, () => b.quarter({ w: 6, R: 2.2, h: 1.7, deck: 0.1, style: { c: PAL.bridgeRed, mat: MAT.PAINT } }));
}
function roofF(b) {                                                              // water tank and skylights
  const y = Y.F, x1 = 15; block(b, -7, 69, x1, 88, y, { mat: MAT.LOFT, c: PAL.brickBrown, trim: PAL.turquoise, aux: 70 });
  cells(b, [-7, 0, x1], [69, 80, 87, 88], y, (i, j) => (i === 0 && j === 1 ? null : roof(0xa9a39c))); mat(b, -7, 80, 0, 87, y);
  parapet(b, y, [-7, 69], [-7, 88], PAL.turquoise); parapet(b, y, [-7, 88], [x1, 88], PAL.turquoise); parapet(b, y, [x1, 88], [x1, 69], PAL.turquoise); parapet(b, y, [x1, 69], [5.4, 69], PAL.turquoise); parapet(b, y, [1, 69], [-7, 69], PAL.turquoise);
  b.at(10, y, 76.4, () => {
    const P = transition(2.2, 5.6).map((p) => [4.6 - p.d, p.y, -p.nd, p.ny]); b.revolve(P.slice(0, -2), 36, { c: PAL.tangerine, mat: MAT.PAINT }, { side: 'in' }); b.revolve(P.slice(-3), 36, { c: PAL.woodDeck, mat: MAT.WOOD, surf: SURF.WOOD }, { side: 'in' });
    b.revolve([[2.75, 5.6], [0.15, 7.3]], 18, { c: PAL.bridgeRed, mat: MAT.METAL, surf: NO }, { side: 'out' }); for (const h of [3, 4.6]) b.tube(circle(2.44, 20).map((p) => [p[0], h, p[1]]), 0.05, { c: PAL.steel, mat: MAT.METAL, solid: false }, { seg: 4, closed: true });
  });
  b.at(12.6, y, 85, 90, () => b.quarter({ w: 5.4, R: 2.2, h: 1.7, deck: 0.2, style: { c: PAL.cobalt, mat: MAT.PAINT } }));
  b.at(-3.6, y, 71.2, () => b.funbox({ w: 1.6, h: 0.6, up: 1.5, top: 2.6, down: 1.5, side: 0.9, style: { c: 0x9fd8dc, mat: MAT.CHROME, surf: SURF.METAL } }));
  b.glow({ p: [10, y + 7.6, 76.4], c: 0xff7f3b, r: 1.8, pool: 0 }); b.glow({ p: [-4, y + 1, 74], c: 0xffe0a0, r: 1.4, pool: 9 }); b.glow({ p: [4, y + 2, 80], c: 0xff9f5a, r: 0.1, pool: 12 });
}
/** Chute from the tower's west edge, at the tower's own angle, down to the dish roof. */
function bridgeA(b) { b.at(SHAFT.x, 0, SHAFT.z, SHAFT.yaw, () => chute(b, SHAFT.half + 1.7, SHAFT.top, -5.8, 90, { w: 3.4, drop: SHAFT.top - Y.G, a: 23, c: PAL.woodPly, guard: 0.5 })); }

function alleys(b) {
  // whatever they catch they tip out over the rubber floor of the alleys, never over the street
  awning(b, -14, 110, -9, 96, 21, 17, 'z', PAL.hotPink); awning(b, -14, 94, -9, 108, 6, 2.4, 'z', PAL.turquoise);
  awning(b, -31, 92, -14, 87, Y.B - 0.8, Y.C + 2.45, 'z', PAL.tangerine);      // right under the jump from B to C: too slow or too crooked still ends on the next roof, not in the alley
  awning(b, -29, 87, -16, 92, 5.6, 2.2, 'x', PAL.cobalt);
  awning(b, -30, 64, -16, 69, 14, 10, 'x', PAL.turquoise); awning(b, -16, 64, -29, 69, 5, 1.8, 'x', PAL.hotPink);
  awning(b, -12, 86, -7, 72, 16, 12, 'z', PAL.mustard); awning(b, -12, 70, -7, 84, 5, 1.8, 'z', PAL.hotPink);
  awning(b, 11, 64, -5, 69, 11, 7, 'x', PAL.tangerine); awning(b, -14, 59.9, -9.5, 52, 22, 19.75, 'x', PAL.cobalt);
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
  b.at(-11.7, 0, 54.6, () => b.lift({ to: b_pt(-11.7, 54.6, ...START.up), yaw: SHAFT.yaw, label: 'Top floor' })); b.lift({ p: [-28.5, 0, 66.5], to: [-20.5, Y.C + 0.05, 83.5], yaw: 90, label: 'Pool deck' });
  b.lift({ p: [-6.4, Y.E, 56.5 - 3.2 + 0.4], r: 1.1, to: START.up, yaw: SHAFT.yaw, label: 'Top floor' }); b.lift({ p: [16.8, 0, 90], to: START.up, yaw: SHAFT.yaw, label: 'Top floor' });
  for (const [x, z, yaw] of [[-31.6, 49, 90], [8, 51.6, 180], [31.8, 90, 270], [-31.9, 112, 90]]) b.at(x, 0, z, yaw, () => lamp(b, { h: 6.5, kind: 'deco' }));
  for (const z of [60, 74]) b.at(-32.2, 0, z, 90, () => bench(b));            // not under the front, where the corkscrew spits people out
  for (const [x, z, s] of [[-32, 60, 1], [-32, 89.5, 2], [30.8, 107, 4], [5, 112, 6]]) b.at(x, 0, z, () => palm(b, { h: 9 + s % 3, seed: s }));
  for (const [x, z, c] of [[-9, 90.7, 0xffb14e], [8, 90, 0x25c0b7], [-11.5, 60, 0xff4f8b], [-9.6, 80, 0xffb14e]]) b.glow({ p: [x, 5.5, z], c, r: 1.2, pool: 12 });
}
const b_pt = (ox, oz, x, y, z) => [x - ox, y, z - oz];                          // lift targets are local to the pad

export function build(b) {
  street(b); shaft(b); bridgeA(b); roofG(b); roofB(b); roofC(b); roofD(b); roofE(b); roofF(b); corkscrew(b); alleys(b);
  lights(b, [-31, Y.B + 4, 100], [-14, Y.B + 3, 110], { n: 5 });
  // the roof line. Turn left at the start and this takes over: bridge, off the corner of the first roof, down onto the mat, and on to the big wall
  const e = [Math.sin((SHAFT.yaw + 90) * DEG), Math.cos((SHAFT.yaw + 90) * DEG)], at = (s, y) => [15.2 + e[0] * s, y, 103.7 + e[1] * s];
  b.guide([at(-4.5, 46), at(0, 46), at(3, 45.4), at(8, 43), at(12, 41), at(15, 40), [-3.5, Y.G, 96.6], [-6.8, Y.G, 93.8], [-9.5, Y.G, 91.2]], { r: 2.6, k: 1 });
  b.guide([[-16.5, Y.B + 1, 97.2], [-19.5, Y.B, 97], [-22.3, Y.B, 95.5], [-23.5, Y.B, 93], [-23.7, Y.B, 90]], { r: 4, k: 1.5 });      // people come down here at 12 m/s with ten metres of roof left, so this one pulls harder than the others
  b.guide([[1, Y.G, 99.2], [-2, Y.G, 98.2], [-5, Y.G, 97.5], [-9, Y.G, 97.3]], { r: 1.8, k: 1 });      // two take-offs, two lines: a touch of left coming off the bridge gives you the helipad roof, and never the slot in between
  b.guide([[-20, Y.C, 79], [-22.5, Y.C, 75.5], [-24.6, Y.C, 71.5], [-25, Y.C, 67]], { r: 5, k: 1 });
  b.guide([[-25.2, Y.D + 2, 62.6], [-24.4, Y.D + 0.4, 59.6], [-22.2, Y.D, 57.6], [-18.5, Y.D, 57.4], [-14, Y.D, 57.8]], { r: 4, k: 1.5 });      // off the landing and round to the next jump in good time: left alone, most people ran out of roof on the far side
  for (const x of [-16.3, -14.9]) arrow(b, x, Y.D, 58, 90, PAL.hotPink); for (const [x, z] of [[8.2, 61.7], [10.4, 61.9]]) arrow(b, x, Y.E, z, 86, PAL.hotPink);
  b.guide([[-4, Y.E, 59.4], [2, Y.E, 60.4], [8, Y.E, 61.7], [13, Y.E, 62.05], [19, Y.E, 62.05]], { r: 4, k: 0.9 });
  b.spawn({ id: 'rooftops', name: 'Penthouse Lines', p: START.p, yaw: SHAFT.yaw, order: 7, icon: 'tower', desc: 'Roof to roof on the left, or straight on down the Elevator Shaft.' });
  b.zone({ name: 'Penthouse Lines', sub: 'Mind the gap. All of them.', box: [-33, -1, 47, 33, 70, 113] });
  b.gap({ name: 'Signal Lost', pts: 600, a: [-10, Y.G - 0.5, 94, -6, Y.G + 3, 100], b: [-31, Y.B - 0.5, 92, -14, Y.B + 4, 111] });
  b.gap({ name: 'Cutting Corners', pts: 900, a: [-12.6, Y.G - 0.5, 88.4, -4, Y.G + 3, 96], b: [-31, Y.C - 0.5, 69, -12, Y.C + 4, 87.1] });
  b.gap({ name: 'Double Dip', pts: 600, a: [-29, Y.B - 0.5, 91, -20.5, Y.B + 3, 97], b: [-31, Y.C - 0.5, 69, -12, Y.C + 4, 87.1] });
  b.gap({ name: 'Second Helping', pts: 600, a: [-28, Y.C - 0.5, 68, -22, Y.C + 3, 74], b: [-31, Y.D - 0.5, 52, -14, Y.D + 4, 64.1] });
  b.gap({ name: 'Laundry Day', pts: 700, a: [-14, Y.C - 0.5, 79, -11, Y.C + 3, 88], b: [-7.1, Y.F - 0.5, 69, 15, Y.F + 4, 88] });
  b.gap({ name: 'Mattress Money', pts: 700, a: [-16, Y.D - 0.5, 54, -13, Y.D + 3, 64], b: [-9.6, Y.E - 0.5, 52, 12, Y.E + 4, 64] });
  b.gap({ name: 'Tank Drop', pts: 600, a: [0, Y.F - 0.5, 68, 6, Y.F + 3, 72], b: [-9.6, Y.E - 0.5, 52, 12, Y.E + 4, 64.1] });
}
