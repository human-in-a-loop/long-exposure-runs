// Skateable street furniture that city blocks are built round. Each draws in its own frame, rider approaching along +Z.
import { MAT, SURF, PAL } from '../materials.js';
import { shade, deco } from './common.js';

const STONE = { c: PAL.concreteWarm, mat: MAT.CONCRETE };
/**
 * Raised plaza x0..x1, z0..z1 at height h with a wide ramp up its -X or +X end (ramp: metres, sign gives the end) and stairs down +Z.
 * sets: [{ x, w, n, flat, rails, hubba, kink }]: n steps, then `flat` metres and n more when flat is given.
 */
export function plaza(b, { x0, x1, z0, z1, h, ramp = -16, style = STONE, faces = 'xXYzZ', sets = [], grind = true, rampStyle } = {}) {
  b.box(x0, 0, z0, x1, h, z1, style, { faces: faces.replace(ramp < 0 ? 'x' : 'X', ''), aoBase: 0.8 });
  if (ramp) { const L = Math.abs(ramp), sg = Math.sign(ramp), X = sg < 0 ? x0 : x1; b.at(X + sg * L, 0, (z0 + z1) / 2, sg < 0 ? 90 : 270, () => b.bank({ w: z1 - z0, len: L, h, back: false, style: rampStyle || style })); }
  const cut = [];
  for (const s of sets) {
    const rise = h / (s.flat ? 2 * s.n : s.n), run = 0.32, L = s.n * run, half = h / 2, T = { ...style, c: shade(style.c, 1.08) }, O = { w: s.w, n: s.n, rise, run, style: T, hubbaStyle: { c: s.hc || PAL.concreteDark, mat: MAT.FROST, surf: SURF.CONCRETE } };
    b.at(s.x, 0, z1, 0, () => {
      if (!s.flat) b.stairs({ ...O, rails: s.rails || [], hubba: !!s.hubba });
      else {
        b.at(0, half, 0, () => b.stairs({ ...O, sides: false })); b.box(-s.w / 2, 0, 0, s.w / 2, half, L + s.flat, style, { faces: 'xXYZ' }); b.at(0, 0, L + s.flat, () => b.stairs(O));
        for (const k of [-1, 1]) { const x = k * s.w / 2, P = [[x, half, 0], [x, half, L], [x, h, 0]]; b.poly(k < 0 ? P : P.reverse(), style); }
        const y = 0.62, Z = 2 * L + s.flat; for (const x of s.rails || []) b.rail([[x, h + y, -0.7], [x, h + y, 0], [x, half + y, L], [x, half + y, L + s.flat], [x, y, Z], [x, y, Z + 0.7]], { c: s.rc || PAL.mustard, r: 0.045, posts: 1.6, ground: (px, pz) => (pz <= 0 ? h : pz < L ? h - pz / L * half : pz < L + s.flat ? half : Math.max(0, half - (pz - L - s.flat) / L * half)) });
      }
      b.at(0, h, 0, () => topOf(b, s.w));
    });
    const e = s.w / 2 + (s.hubba ? 0.5 : 0); cut.push([s.x - e, s.x + e]);
  }
  if (grind) { let x = x0; for (const [a, e] of [...cut.sort((p, q) => p[0] - q[0]), [x1, x1]]) { if (a - x > 1.5) { b.edge([[x, h, z1], [a, h, z1]], { kind: 'ledge' }); lip(b, [[x, h, z1], [a, h, z1]], [0, 1]); } x = e; } }
}
/** From up here steps are invisible until you are on them, so the edge gets a painted line and two arrows. Edge at z = 0, drop on +Z. */
export function topOf(b, w, c = PAL.hotPink) {
  const y = 0.015, S = deco(c, MAT.LANE); b.quad([-w / 2, y, -0.4], [w / 2, y, -0.4], [w / 2, y, -0.8], [-w / 2, y, -0.8], S);
  for (const z of [-2.6, -4.6]) { b.quad([0, y, z + 0.9], [1.1, y, z], [1.1, y, z - 0.6], [0, y, z + 0.3], S); b.quad([-1.1, y, z], [0, y, z + 0.9], [0, y, z + 0.3], [-1.1, y, z - 0.6], S); }
}
/** Metal strip across an edge: pts along the edge, [ox, oz] the way it faces. It cuts the corner at a slant, so it never lies flat on the stone and flickers. */
export function lip(b, pts, [ox, oz], c = PAL.steelCoping, o = { detail: true }) {
  for (let i = 0; i < pts.length - 1; i++) {
    const L = (p, k, dy) => [p[0] + ox * k, p[1] + dy, p[2] + oz * k], [p, q] = [pts[i], pts[i + 1]], F = [L(p, 0.042, -0.028), L(q, 0.042, -0.028), L(q, -0.028, 0.042), L(p, -0.028, 0.042)];
    b.poly((q[0] - p[0]) * oz - (q[2] - p[2]) * ox > 0 ? F : F.reverse(), deco(c, MAT.METAL, o));
  }
}
/**
 * Stone ledge along +Z. Both ends are little ramps, so a board that rolls into it rides up and drops into a grind instead of stopping dead,
 * and the flat top flicks up at each end to throw you at the next one. z = 0 is where the top begins; the ramps stick out k metres past both ends.
 */
export function loaf(b, { w = 0.9, h = 0.45, len = 6, k = 1.8, kick = 0.16, c = 0x3a3640, ramp = PAL.hotPink } = {}) {
  const run = Math.min(1.2, len / 3), P = [[0, h + kick], [run, h], [len - run, h], [len, h + kick]], S = { c, mat: MAT.FROST, surf: SURF.CONCRETE }, R = { c: ramp, mat: MAT.PAINT, surf: SURF.CONCRETE };
  b.profile(-w / 2, w / 2, P, { style: S, ends: false }); b.profile(-w / 2, w / 2, [[-k, 0], P[0]], { style: R, sideStyle: S, ends: false }); b.profile(-w / 2, w / 2, [P[3], [len + k, 0]], { style: R, sideStyle: S, ends: false });
  for (const s of [-1, 1]) { const E = P.map(([z, y]) => [s * w / 2, y, z]); b.edge(E, { kind: 'ledge' }); lip(b, E, [s, 0]); }
}
/** Row of ledges along +Z with holes between them. len: flat top, gap: from one top to the next. Just rolling off one clears most of the hole, a hop lands you on top. */
export function ledgeLine(b, { n = 3, len = 6, gap = 4.2, k = 1.8, name, pts = 600, ...o } = {}) {
  const h = o.h ?? 0.45, S = len + gap; for (let i = 0; i < n; i++) b.at(0, 0, i * S, () => loaf(b, { len, k, ...o }));
  if (name) for (let i = 0; i < n - 1; i++) { const A = i * S, on = (z) => [-1.7, 0.15, z - 0.4, 1.7, h + 1.1, z + len + 0.6], hit = (z) => [-1.7, -0.1, z - k - 0.3, 1.7, h + 1.1, z + len + k + 0.3]; b.gap({ name, pts, a: on(A), b: hit(A + S) }); b.gap({ name, pts, a: on(A + S), b: hit(A) }); }
}
/**
 * The pavement's soft line (dressing.js) swings over a row of ledges here: hands off the stick and you ride the row.
 * a, e: where the row starts and ends along the pavement, q: how far from the middle of the block it lies, on: along x or z, s: which side.
 */
export function swing(b, a, e, q, { on = 'x', s = 1, from = -31, to = 31, k = 0.7 } = {}) {
  const m = 30.4 - q, P = [[a - 10, 1], [a - 7.5, 0.84], [a - 3, 0.16], [a - 0.5, 0], [e + 0.5, 0], [e + 3, 0.16], [e + 7.5, 0.84], [e + 10, 1]]; if (a - 10 > from) P.unshift([from, 1]); if (e + 10 < to) P.push([to, 1]);
  b.guide(P.map(([u, t]) => { const w = s * (q + m * t); return on === 'x' ? [u, 0.1, w] : [w, 0.1, u]; }), { r: 2.4, k });
}
/** Low platform. Just under kerb height, so you can roll on without a hop. */
export function manualPad(b, { w = 3, len = 7, h = 0.22, c = PAL.concreteCool, trim = PAL.steelCoping } = {}) {
  b.box(-w / 2, 0, 0, w / 2, h, len, { c, mat: MAT.CONCRETE }, { grind: 'xXzZ' }); for (const s of [-1, 1]) lip(b, [[s * w / 2, h, 0], [s * w / 2, h, len]], [s, 0], trim);
}

/**
 * Loading dock: bank up one end, platform against a wall, a hole in the middle, bank down the other end. Rider along +Z, wall on -X, or on +X with open: -1.
 * The platform flicks up before the hole and both sides of the hole slope, so rolling off fast clears it and coming up short rides out.
 */
export function dock(b, { w = 4.5, h = 1.1, up = 4.2, deck = 9, gap = 4.5, name, pts = 800, c = PAL.concreteDark, stripes = PAL.mustard, open = 1 } = {}) {
  const S = { c, mat: MAT.CONCRETE }, Z1 = up + deck, Z2 = Z1 + gap, L = Z2 + Z1, kick = 0.18, face = 1.2, P = [[0, 0], [up, h], [Z1 - 1.6, h], [Z1, h + kick]];
  for (const a of [0, 180]) b.at(0, 0, a ? L : 0, a, () => {
    const bright = { style: { c: stripes, mat: MAT.PAINT, surf: SURF.CONCRETE }, sideStyle: S, ends: false };      // painted ramps say: this way up
    b.profile(-w / 2, w / 2, P.slice(1), { style: S, ends: false }); for (const F of [P.slice(0, 2), [P[3], [Z1 + face, 0]]]) b.profile(-w / 2, w / 2, F, bright);
    const x = (a ? -w / 2 : w / 2) * open, E = P.slice(1).map(([z, y]) => [x, y, z]); b.edge(E, { kind: 'ledge' }); lip(b, E, [Math.sign(x), 0], stripes);
  });
  if (name) { const A = [-w / 2, h - 0.3, 0, w / 2, h + 1.2, Z1 + 0.6], B = [-w / 2, 0.05, Z2 - face - 0.1, w / 2, h + 0.9, Z2 + deck + 1]; b.gap({ name, pts, a: A, b: B }); const m = (q) => [q[0], q[1], L - q[5], q[3], q[4], L - q[2]]; b.gap({ name, pts, a: m(A), b: m(B) }); }
  return L;
}
/** Two wedges with a slot between them and a bar over the slot. The same from both sides, so nobody meets its back. */
export function bumpToBar(b, { w = 3.6, h = 0.8, len = 2.8, slot = 2.8, bar = 0.34, c = PAL.concreteCool, rc = PAL.hotPink, name, pts = 500 } = {}) {
  const Z = 2 * len + slot, m = Z / 2, y = h - 0.16;
  const S = { c, mat: MAT.CONCRETE }, bright = { style: { c: PAL.mustard, mat: MAT.PAINT, surf: SURF.CONCRETE }, sideStyle: S, ends: false };
  b.profile(-w / 2, w / 2, [[len, h], [len + 0.1, y], [Z - len - 0.1, y], [Z - len, h]], { style: S, ends: false }); for (const F of [[[0, 0], [len, h]], [[Z - len, h], [Z, 0]]]) b.profile(-w / 2, w / 2, F, bright);
  b.rail([[-w / 2 + 0.1, h + bar, m], [w / 2 - 0.1, h + bar, m]], { c: rc, r: 0.05, posts: w - 0.2, ground: y });
  if (name) { const A = [-w / 2, -0.1, 0.6, w / 2, h + 0.4, m], B = [-w, -0.2, m + 0.1, w, h + 0.3, Z + 10], f = (q) => [q[0], q[1], Z - q[5], q[3], q[4], Z - q[2]]; b.gap({ name, pts, a: A, b: B }); b.gap({ name, pts, a: f(A), b: f(B) }); }
}
/** Bank running up to a wall that stands `wall` metres above it. Rider along +Z. */
export function bankToWall(b, { w = 10, len = 3.4, h = 1.5, wall = 2.4, c = PAL.concrete, wc = PAL.turquoise, t = 0.4 } = {}) {
  b.bank({ w, len, h, back: false, style: { c, mat: MAT.CONCRETE } });
  b.box(-w / 2, 0, len, w / 2, h + wall, len + t, { c: wc, mat: MAT.PAINT, surf: SURF.CONCRETE }, { grind: 'z' }); b.box(-w / 2 - 0.05, h + wall, len - 0.05, w / 2 + 0.05, h + wall + 0.02, len + t + 0.05, deco(PAL.steelCoping, MAT.METAL));
}
