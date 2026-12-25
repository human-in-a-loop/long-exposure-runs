// Big Shoulders: the biggest ramp in town. Three roll-ins on the east side of Halsted throw riders over the street, down a
// landing hill, up onto the Skyway and into a giant quarter pipe at the far west end.
//
// Everything is laid out in one long frame, L(): s runs west along +Z from the east fence (s = 273 - x) and local +X is south.
// Speeds, arcs and landing slopes were worked out with scripted riders; change a number here and ride it again.
import { track, transition, shade, mixCol } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { palm, lamp, flag, lights, bush, bench, cone } from '../props.js';
import { PLOTS } from '../layout.js';
import { DEG, clamp, lerp, smoothstep } from '../../core/math.js';

const X0 = 273, ZB = 236, ZM = 215, ZS = 262;                       // east fence, then the middle of the big, medium and small lanes
const L = (b, z, fn) => b.at(X0, 0, z, 270, fn);
const QF = 424;                                                     // foot of the giant quarter
const WARM = [PAL.plum, PAL.hotPink, PAL.tangerine, PAL.mustard, PAL.white, PAL.mustard, PAL.tangerine, PAL.hotPink, PAL.plum];
const COOL = [PAL.cobalt, PAL.turquoise, PAL.lime, PAL.white, PAL.lime, PAL.turquoise, PAL.cobalt];
const CANDY = [PAL.hotPink, PAL.stuccoButter, PAL.turquoise, PAL.stuccoButter, PAL.hotPink];
const STEEL = { c: PAL.cobalt, mat: MAT.METAL, solid: false }, YELLOW = { c: PAL.mustard, mat: MAT.METAL, solid: false }, TIMBER = { c: PAL.woodDeck, mat: MAT.WOOD, solid: false };

// ---------------------------------------------------------------- side profiles
/** Bend a level-ish pen down to height y1: round over with radius Rc to at most `slope` degrees, straight if there is room, then swoop out with radius Rk. */
export function down(pen, y1, Rc, slope, Rk) {
  const a0 = -pen.a, H = pen.y - y1, need = (a) => Rc * (Math.cos(a0) - Math.cos(a)) + Rk * (1 - Math.cos(a)); let a = slope * DEG;
  if (need(a) > H) { let lo = a0; for (let i = 0; i < 40; i++) { const m = (lo + a) / 2; if (need(m) > H) a = m; else lo = m; } a = lo; }
  pen.arc(-a / DEG, Rc); const y = y1 + Rk * (1 - Math.cos(a)); if (pen.y > y + 0.01) pen.lineToY(y); return pen.arc(0, Rk);
}
/** Deck, roll-in, swoop and kicker, shifted so the lip lands on s = lip. */
export function rollIn({ top, deck, base, Rc, slope, Rk, th, Rl, up, lip }) {
  const p = down(track(0, top, 0).line(deck), base, Rc, slope, Rk).line(3).arc(th, Rl).line(up), d = lip - p.z; for (const q of p.pts) q[0] += d; return p.pts;
}
const BIG = rollIn({ top: 58, deck: 14, base: 10.5, Rc: 14, slope: 52, Rk: 60, th: 19, Rl: 30, up: 4, lip: 143 });
const MED = rollIn({ top: 31, deck: 11, base: 5, Rc: 12, slope: 48, Rk: 36, th: 20, Rl: 24, up: 3.6, lip: 144.3 });
const SML = rollIn({ top: 12, deck: 9, base: 2.6, Rc: 9, slope: 33, Rk: 22, th: 15, Rl: 16, up: 2.4, lip: 50 });
export const lipOf = (p) => p[p.length - 1];
const BIG_LAND = down(track(163.2, lipOf(BIG)[1] + 1.1, -0.3), 0, 122, 45, 47).pts;
const MED_LAND = down(track(161.2, lipOf(MED)[1] - 0.3, -0.5), 0, 100, 45, 24).pts;
const SML_LAND = down(track(50, lipOf(SML)[1] - 0.35, -1).line(6), 0, 80, 40, 22).pts;
const KICK2 = track(lipOf(BIG_LAND)[0], 0, 0).arc(26, 38).line(11).pts;
const SKY = (() => { const [z, y] = lipOf(KICK2), t = track(z + 7, y - 1.1, 24).line(4).arc(-4, 16).line(20).arc(0, 80); t.lineToZ(QF - 54); return down(t, 0, 45, 30, 35).pts; })();
/** Height of a profile at s. */
const yOf = (pts, s) => { for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) { const a = pts[i - 1], c = pts[i]; return lerp(a[1], c[1], clamp((s - a[0]) / (c[0] - a[0] || 1), 0, 1)); } return pts[pts.length - 1][1]; };

// ---------------------------------------------------------------- building blocks
/** Quads between consecutive rows [a, b, normal]. */
export function strip(b, rows, S) {
  let u = 0, prev = null, pa = null;
  for (const [p, q, n] of rows) {
    if (pa) u += Math.hypot(p[0] - pa[0], p[1] - pa[1], p[2] - pa[2]); pa = p; const w = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const r = [b.vert(...p, ...n, 0, u, S), b.vert(...q, ...n, w, u, S)]; if (prev) { b.tri(prev[0], prev[1], r[1], S); b.tri(prev[0], r[1], r[0], S); } prev = r;
  }
}
export const bar = (b, p, q, r, st) => b.tube([p, q], r, st, { seg: 4, caps: false });
const TH = 0.55, LOW = 3.6;                                          // slab thickness; below LOW the sides are boarded to the ground
/** Striped riding surface on a thin slab. Boarded in where it comes close to the ground, open above so people can skate underneath. */
export function slab(b, w, pts, stripes, fascia, { kerb = 0, start = true, end = true } = {}) {
  const x = w / 2, sw = w / stripes.length, S0 = b._s({ mat: MAT.PAINT }), F = b._s({ c: fascia, mat: MAT.METAL, surf: SURF.NORIDE });
  stripes.forEach((c, i) => b.profile(-x + i * sw, -x + (i + 1) * sw, pts, { style: { ...S0, c }, sides: false, ends: false, nu: 1 }));
  const low = (i) => Math.min(pts[i][1], pts[i + 1][1]) < LOW, under = b._s({ c: shade(PAL.woodDeck, 0.8), mat: MAT.WOOD, solid: false, ao: 0.6 });
  const face = (z, y, s) => b.quad([-x * s, 0, z], [x * s, 0, z], [x * s, y, z], [-x * s, y, z], F, { ao: [0.6, 0.6, 1, 1] });
  for (let i = 0, j; i < pts.length - 1; i = j) {                    // runs of open or boarded side
    j = i + 1; while (j < pts.length - 1 && low(j) === low(i)) j++; const run = pts.slice(i, j + 1), closed = low(i);
    for (const s of [-1, 1]) strip(b, run.map(([z, y]) => [[s * x, closed ? 0 : y - TH, z], [s * x, y, z], [s, 0, 0]]), F);
    if (!closed) { strip(b, run.filter((_, k) => k % 2 === 0 || k === run.length - 1).map(([z, y]) => [[-x, y - TH, z], [x, y - TH, z], [0, -1, 0]]), under); if (j < pts.length - 1) face(pts[j][0], pts[j][1] - TH, -1); if (i > 0) face(pts[i][0], pts[i][1] - TH, 1); }
  }
  const cap = (q, s, isLow) => { const g = isLow ? 0 : q[1] - TH; if (q[1] - g > 0.01) b.quad([-x * s, g, q[0]], [x * s, g, q[0]], [x * s, q[1], q[0]], [-x * s, q[1], q[0]], F); };
  if (start) cap(pts[0], -1, low(0)); if (end) cap(pts[pts.length - 1], 1, low(pts.length - 2));
  if (kerb) {                                                        // chunky bumpers that keep a drifting rider on the roll-in
    const K = b._s({ c: PAL.white, mat: MAT.PAINT, surf: SURF.NORIDE }), run = pts.filter((p) => p[0] <= kerb), h = 0.6, t = 0.28;
    for (const s of [-1, 1]) { strip(b, run.map(([z, y]) => [[s * x, y, z], [s * x, y + h, z], [-s, 0, 0]]), K); strip(b, run.map(([z, y]) => [[s * x, y + h, z], [s * (x + t), y + h, z], [0, 1, 0]]), K); strip(b, run.map(([z, y]) => [[s * (x + t), y - TH, z], [s * (x + t), y + h, z], [s, 0, 0]]), F); const [z, y] = run[run.length - 1]; b.quad([Math.min(s * x, s * (x + t)), y - TH, z], [Math.max(s * x, s * (x + t)), y - TH, z], [Math.max(s * x, s * (x + t)), y + h, z], [Math.min(s * x, s * (x + t)), y + h, z], F); }
  }
}
/** Scaffold under a slab: posts, cross-braces and side trusses at the given stations. */
export function scaffold(b, w, pts, S, { bay = 8, st = STEEL, brace = YELLOW, r = 0.2 } = {}) {
  const x = w / 2 - 0.35, tops = S.map((s) => yOf(pts, s) - TH).map((y, i) => [S[i], y]).filter((q) => q[1] > LOW - TH);
  tops.forEach(([s, y], i) => {
    const n = Math.max(1, Math.round(y / bay)), lv = (k, h = y) => h * k / n;
    for (const e of [-x, x]) { bar(b, [e, 0, s], [e, y, s], r, st); b.box(e - 0.22, 0, s - 0.22, e + 0.22, 2.6, s + 0.22, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.box(e - 0.5, 0, s - 0.5, e + 0.5, 0.05, s + 0.5, { c: PAL.concreteDark, mat: MAT.CONCRETE, solid: false, detail: true }); }
    bar(b, [-x, y - 0.12, s], [x, y - 0.12, s], r, TIMBER);
    for (let k = 0; k < n; k++) { if (k) bar(b, [-x, lv(k), s], [x, lv(k), s], r * 0.6, st); if (lv(k + 1) > 5) { const y0 = Math.max(k ? lv(k) : 3.2, lv(k)); bar(b, [-x, y0, s], [x, lv(k + 1), s], r * 0.5, brace); bar(b, [x, y0, s], [-x, lv(k + 1), s], r * 0.5, brace); } }
    const next = tops[i + 1]; if (!next || next[0] - s > 13) return; const [s2, y2] = next, m = Math.max(1, Math.round(Math.min(y, y2) / bay));
    for (const e of [-x, x]) for (let k = 0; k < m; k++) { const a = Math.min(y, y2) * k / m, c = Math.min(y, y2) * (k + 1) / m; if (c < 5) continue; if (k) bar(b, [e, a, s], [e, a, s2], r * 0.6, st); const lo = Math.max(a, 3.2); bar(b, (i + k) % 2 ? [e, lo, s] : [e, c, s], (i + k) % 2 ? [e, c, s2] : [e, lo, s2], r * 0.5, brace); }
  });
}
/** Small quarter in the dead end where a slab comes down to the ground, so riders exploring underneath roll back out. */
function nook(b, w, pts, dir = 1) {
  const P = dir > 0 ? pts : [...pts].reverse(), i = P.findIndex((p, k) => k > 0 && p[1] < LOW && P[k - 1][1] >= LOW), s = P[i - 1][0];
  b.at(0, 0, s - dir * 2.1, dir > 0 ? 0 : 180, () => b.quarter({ w: w - 0.1, R: 2.1, h: 1.5, deck: 0.3, back: false, style: { c: PAL.hotPink, mat: MAT.PAINT } }));
}
export const stations = (a, z, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, z, i / n));
/** Solid handrail around the open sides of a starting deck. */
export function deckRail(b, w, [z0, y], z1, back = true) {
  const x = w / 2 + 0.14, h = 1.15, st = { c: PAL.white, mat: MAT.METAL, solid: false }, P = [[-x, z1], [-x, z0], [x, z0], [x, z1]];
  for (let i = 0; i < 3; i++) { if (i === 1 && !back) continue; const [ax, az] = P[i], [cx, cz] = P[i + 1]; for (const k of [0.6, h]) bar(b, [ax, y + k, az], [cx, y + k, cz], 0.05, st); const n = Math.max(1, Math.round(Math.hypot(cx - ax, cz - az) / 2.4)); for (let j = 0; j <= n; j++) bar(b, [lerp(ax, cx, j / n), y, lerp(az, cz, j / n)], [lerp(ax, cx, j / n), y + h, lerp(az, cz, j / n)], 0.04, st);
    b.box(Math.min(ax, cx) - 0.05, y, Math.min(az, cz) - 0.05, Math.max(ax, cx) + 0.05, y + 2.6, Math.max(az, cz) + 0.05, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
}
export const guideLine = (b, pts, r, k) => b.guide(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map((q) => [0, q[1], q[0]]), { r, k });
/** Checkered warning band painted across a slab, following its slope. */
export function checker(b, w, pts, s0, len, cols = [PAL.ink, PAL.white]) {
  const n = Math.round(w / 1), d = len / 2; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const x0 = -w / 2 + w * i / n, x1 = x0 + w / n, a = s0 + j * d, c = a + d; b.quad([x0, yOf(pts, a) + 0.015, a], [x0, yOf(pts, c) + 0.015, c], [x1, yOf(pts, c) + 0.015, c], [x1, yOf(pts, a) + 0.015, a], { c: cols[(i + j) % 2], mat: MAT.LANE, solid: false }); }
}

export function build(b) {
  ground(b); big(b); medium(b); small(b); skyway(b); quarter(b); northLine(b); southLine(b); lifts(b); dressing(b); names(b);
}

/** Where ramp feet touch down the floor is left open, so the two never fight over the same pixels. */
function ground(b) {
  const D = PLOTS.bigDrop, G = PLOTS.bigLand, W = (p) => X0 - p, hole = (zc, w, a, c) => [[W(c), zc - w / 2], [W(a), zc - w / 2], [W(a), zc + w / 2], [W(c), zc + w / 2]];
  const toe = (p, up) => { const q = up ? p.find((v) => v[1] > 0.6) : [...p].reverse().find((v) => v[1] > 0.6); return q[0]; }, rect = (p) => [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]];
  b.with({ c: PAL.concreteWarm, mat: MAT.CONCRETE }, () => {
    b.deck(rect(D), [hole(ZS, 8, toe(SML_LAND), lipOf(SML_LAND)[0])]);
    b.deck(rect(G), [hole(ZB, 16, toe(BIG_LAND), toe(KICK2, true)), hole(ZB, 15, toe(SKY), lipOf(SKY)[0]), hole(ZM, 10, toe(MED_LAND), lipOf(MED_LAND)[0]), hole(240, 61, QF, QF + 3)]);
  });
  const paint = (x0, z0, x1, z1, c) => b.quad([x0, 0.012, z1], [x1, 0.012, z1], [x1, 0.012, z0], [x0, 0.012, z0], { c, mat: MAT.LANE, solid: false });
  const run = (zc, w, cols, a, c) => cols.forEach((k, i) => paint(W(c), zc - w / 2 + w * i / cols.length, W(a), zc - w / 2 + w * (i + 1) / cols.length, k));
  run(ZB, 15, WARM, lipOf(SKY)[0] + 0.05, QF - 0.1);   // painted lanes tie the ramps together
  run(ZM, 4.4, COOL, lipOf(MED_LAND)[0] + 0.05, 232); run(ZS, 3.6, CANDY, lipOf(SML_LAND)[0] + 0.05, 145.9); run(ZS, 3.6, CANDY, 160.1, 172);
}

// ---------------------------------------------------------------- the three roll-ins
function big(b) {
  L(b, ZB, () => {
    slab(b, 16, BIG, WARM, PAL.cobalt, { kerb: 128 }); guideLine(b, BIG, 9, 0.5); checker(b, 16, BIG, 141, 1.8);
    slab(b, 16, BIG_LAND, WARM, PAL.cobalt); guideLine(b, BIG_LAND, 9, 0.35); checker(b, 16, BIG_LAND, 163.3, 3);
    const s0 = BIG[0][0], y = BIG[0][1];
    scaffold(b, 16, BIG, [s0 + 0.6, s0 + 7.2, ...stations(s0 + 14, 142.4, 10)], { r: 0.26 });
    scaffold(b, 16, BIG_LAND, stations(163.6, 214, 6), { r: 0.22, bay: 7 });
    nook(b, 16, BIG_LAND); deckRail(b, 16, BIG[0], s0 + 11);
    // the shoulders: two padded lumps flanking the deck, and the long arms that hold the tower up from behind
    for (const e of [-1, 1]) {
      const R = [6.4, 4.6, 8.6], C = [e * 12.6, y - 2.2, s0 + 7], pad = [PAL.hotPink, PAL.tangerine, PAL.mustard, PAL.tangerine, PAL.hotPink];
      pad.forEach((c, i) => b.grid(12, 3, (u, v) => { const t = Math.PI * (i + v) / pad.length, a = u * Math.PI * 2, q = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)], n = [q[0] / R[0], q[1] / R[1], q[2] / R[2]], l = Math.hypot(...n); return [C[0] + q[0] * R[0], C[1] + q[1] * R[1], C[2] + q[2] * R[2], n[0] / l, n[1] / l, n[2] / l]; }, { c, mat: MAT.FROST, solid: false }, { closeU: true, uv: (u, v) => [u * 9, v * 3] }));
      const top = [e * 11, y - 5, s0 + 3], foot = [e * 15, 0, 9], off = [e * 1.6, 0, 5], N = 9, at = (t, k) => [0, 1, 2].map((q) => lerp(top[q], foot[q], t) + off[q] * k * lerp(1, 0.35, t));
      for (const k of [0, 1]) bar(b, at(0, k), at(1, k), 0.5, { ...STEEL, c: PAL.flagRed }); b.at(foot[0], 0, foot[2], () => b.box(-1, 0, -0.8, 1.4, 1, 2.2, { c: PAL.concreteDark, mat: MAT.CONCRETE }));
      for (let i = 0; i < N; i++) bar(b, at(i / N, i % 2), at((i + 1) / N, (i + 1) % 2), 0.24, YELLOW);
      bar(b, at(0.33, 0), [e * 7.6, at(0.33, 0)[1], s0 + 0.6], 0.2, STEEL); bar(b, at(0.66, 0), [e * 7.6, at(0.66, 0)[1], s0 + 0.6], 0.2, STEEL);
    }
    // name in lights on a frame behind the deck, readable from downtown and from the canyon side
    for (const e of [-13, -4.5, 4.5, 13]) { bar(b, [e, y - 6, s0 - 0.8], [e, y + 13.4, s0 - 0.8], 0.24, STEEL); if (e > 0) bar(b, [e, y + 4.6, s0 - 0.8], [-e, y + 4.6, s0 - 0.8], 0.16, STEEL); }
    b.at(0, y + 5, s0 - 0.5, 180, () => b.sign({ text: 'BIG SHOULDERS', w: 36, h: 8.6, style: { bg: '#1b1f4b', fg: '#ffcf3f', border: '#ff4f8b', font: 'block' }, both: true, glow: true }));
    for (let i = 0; i <= 12; i++) b.glow({ p: [lerp(-18, 18, i / 12), y + 13.9, s0 - 0.6], c: i % 2 ? PAL.hotPink : PAL.mustard, r: 1.6, day: true, pool: 0 });
    for (const [e, c] of [[-17, PAL.hotPink], [17, PAL.turquoise]]) b.at(e, y + 4.4, s0 - 0.8, 0, () => flag(b, { h: 13, w: 5, colors: [c, PAL.white, c] }));
    b.spawn({ id: 'bigshoulders', name: 'Big Shoulders', p: [0, y, s0 + 11.4], yaw: 0, desc: 'Fifty-eight metres up. Point it west and hold on.', icon: 'ramp', order: 2 });
    // red warning lights down both edges of the drop
    for (let i = 0; i < 5; i++) for (const e of [-8.15, 8.15]) { const s = lerp(s0 + 13, 126, i / 4); b.glow({ p: [e, yOf(BIG, s) + 0.7, s], c: PAL.tangerine, r: 1.1, day: true, pool: 6 }); }
    // the wall you clear, seen from the ramp and from the street
    b.at(0, 1.2, 163.12, 0, () => b.sign({ text: 'THINK FLUFFY\nTHOUGHTS', w: 14.5, h: 9.5, style: { bg: '#ff7f3b', fg: '#fff6de', border: '#6b3f74', font: 'block' }, back: false, solid: true }));
  });
}
function medium(b) {
  L(b, ZM, () => {
    slab(b, 10, MED, COOL, PAL.turquoise, { kerb: 132 }); guideLine(b, MED, 6, 0.5); checker(b, 10, MED, 142.6, 1.5);
    slab(b, 10, MED_LAND, COOL, PAL.turquoise); guideLine(b, MED_LAND, 6, 0.35); checker(b, 10, MED_LAND, 161.3, 2);
    scaffold(b, 10, MED, [MED[0][0] + 0.5, ...stations(MED[0][0] + 11, 143.7, 6)], { st: { ...STEEL, c: PAL.hotPink }, brace: { ...STEEL, c: PAL.white } }); scaffold(b, 10, MED_LAND, stations(161.6, 180, 2), { st: { ...STEEL, c: PAL.hotPink }, brace: { ...STEEL, c: PAL.white } });
    nook(b, 10, MED_LAND); deckRail(b, 10, MED[0], MED[0][0] + 8);
  });
}
function small(b) {
  L(b, ZS, () => {
    slab(b, 8, SML, CANDY, PAL.mustard, { kerb: 41, end: false }); guideLine(b, SML, 5, 0.5);
    slab(b, 8, SML_LAND, CANDY, PAL.mustard, {}); guideLine(b, SML_LAND, 5, 0.35); checker(b, 8, SML_LAND, 50.1, 1.2);
    const [z, y] = lipOf(SML); b.quad([-4, y - 0.36, z], [4, y - 0.36, z], [4, y, z], [-4, y, z], { c: PAL.ink, mat: MAT.PLAIN });
    scaffold(b, 8, SML, [SML[0][0] + 0.4, SML[0][0] + 8.6, SML[0][0] + 14], { st: { ...STEEL, c: PAL.turquoise }, r: 0.16, bay: 5 }); deckRail(b, 8, SML[0], SML[0][0] + 6);
  });
}

/** Step-up jump onto a raised boulevard: the height it stores is what gets you up the giant quarter. */
function skyway(b) {
  L(b, ZB, () => {
    slab(b, 16, KICK2, WARM, PAL.flagRed); checker(b, 16, KICK2, lipOf(KICK2)[0] - 1.8, 1.6); guideLine(b, KICK2, 9, 0.35);
    slab(b, 16, SKY, WARM.map((c) => mixCol(c, PAL.white, 0.12)), PAL.flagRed);   // no steering guide up here: the rail and ledges are off to the sides
    const s0 = SKY[0][0]; scaffold(b, 16, KICK2, [lipOf(KICK2)[0] - 0.5, lipOf(KICK2)[0] - 7], { st: { ...STEEL, c: PAL.plum } }); scaffold(b, 16, SKY, [s0 + 1.2, ...stations(s0 + 10, QF - 40, 8)], { st: { ...STEEL, c: PAL.plum }, r: 0.24, bay: 9 }); nook(b, 16, SKY); nook(b, 16, KICK2, -1);
    // foam in the hole between the two, for anyone who comes up short or arrives from the wrong side
    const p0 = lipOf(KICK2)[0] - 2; b.at(0, 0, p0, 0, () => { b.funbox({ w: 10, h: 0.7, up: 1.7, top: 8.4, down: 1.7, side: 1.7, style: { c: PAL.turquoise, mat: MAT.FROST, surf: SURF.SOFT } }); for (let i = 0; i < 12; i++) { const x = -4.2 + (i % 4) * 2.8, z = 2.4 + Math.floor(i / 4) * 2.7, h = 0.7 + ((i * 7) % 5) * 0.09; b.at(x, h - 0.25, z, i * 37, () => b.box(-0.8, 0, -0.8, 0.8, 0.5, 0.8, { c: CANDY[(i * 3) % 5], mat: MAT.FROST, solid: false, detail: true })); } });
    // fat rainbow rail over the deck, with one long bench-high ledge along the other side
    const a = 318, n = 20, len = 30, hue = [PAL.flagRed, PAL.tangerine, PAL.mustard, PAL.lime, PAL.turquoise, PAL.cobalt, PAL.plum], R = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = a + len * t; return [-4.6, yOf(SKY, s) + 0.5 + 1.9 * Math.sin(Math.PI * t) ** 2, s]; });
    hue.forEach((c, k) => { const P = R.slice(Math.round(n * k / 7), Math.round(n * (k + 1) / 7) + 1); b.tube(P.map((p) => [p[0], p[1] - 0.2, p[2]]), 0.2, { c, mat: MAT.FROST, solid: false }, { seg: 10, caps: k === 0 || k === 6 }); }); b.edge(R, { kind: 'rail' });
    for (const i of [1, 5, 10, 15, 19]) bar(b, [R[i][0], yOf(SKY, R[i][2]), R[i][2]], [R[i][0], R[i][1] - 0.3, R[i][2]], 0.09, { ...STEEL, c: PAL.white });
    b.at(4.9, yOf(SKY, 330), 316, 0, () => b.ledge({ w: 1.3, h: 0.42, len: 28, style: { c: PAL.concreteCool, mat: MAT.CONCRETE } }));
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const s = 306 + i * 28; bar(b, [e * 8.3, yOf(SKY, s) - 0.5, s], [e * 8.3, yOf(SKY, s) + 6, s], 0.09, STEEL); b.glow({ p: [e * 8.3, yOf(SKY, s) + 6.1, s], c: 0xffc987, r: 1.8, pool: 13 }); }
  });
}

/** One continuous quarter pipe whose lip climbs from beginner height to a full 10.5 m in the middle. */
const lipH = (x) => 10.5 - 5.7 * smoothstep(-9, -18.5, x) - 7.3 * smoothstep(11, 22, x);
function quarter(b) {
  const R = 8.6, x0 = -26.5, x1 = 34.5, nu = 44, deck = 4.2, nv = transition(R, 10.5).length - 1, S = b._s({ mat: MAT.PAINT }), dS = b._s({ c: PAL.woodPly, mat: MAT.WOOD });
  L(b, ZB, () => b.at(0, 0, QF, 0, () => {
    const lip = (x) => { const h = lipH(x); return [h >= R ? R : Math.sqrt(R * R - (R - h) ** 2), h]; }, X = Array.from({ length: nu + 1 }, (_, i) => lerp(x0, x1, i / nu)), back = lip(0)[0] + deck;
    const p = (x, v) => { const h = lipH(x), th = h >= R ? Math.PI / 2 : Math.acos(1 - h / R), arc = R * th, tot = arc + Math.max(0, h - R), d = v * tot, a = Math.min(d, arc) / R; return [x, R * (1 - Math.cos(a)) + Math.max(0, d - arc), R * Math.sin(a), 0, Math.cos(a), -Math.sin(a), d]; };
    const col = (x) => { const d = Math.abs(x) / 1.7; return d < 5 ? [PAL.white, PAL.mustard, PAL.tangerine, PAL.hotPink, PAL.plum][Math.floor(d)] : x < 0 ? (Math.floor(-x / 1.9) % 2 ? PAL.cobalt : PAL.turquoise) : Math.floor(x / 1.9) % 2 ? PAL.stuccoButter : PAL.turquoise; };
    for (let i = 0; i < nu; i++) {
      const xa = X[i], xb = X[i + 1], st = { ...S, c: col((xa + xb) / 2) };
      b.grid(1, nv, (u, v) => p(u ? xb : xa, v).slice(0, 6), st, { uv: (u, v) => [u ? xb : xa, p(xa, v)[6]] });
      const [da, ha] = lip(xa), [dc, hc] = lip(xb), sl = Math.atan2(hc - ha, xb - xa), nrm = [-Math.sin(sl), Math.cos(sl), 0], q = [[xa, ha, da], [xb, hc, dc], [xb, hc, back], [xa, ha, back]].map((v) => b.vert(...v, ...nrm, v[2], v[0], dS)); b.tri(q[0], q[1], q[2], dS); b.tri(q[0], q[2], q[3], dS);
      b.quad([xa, 0, back], [xb, 0, back], [xb, hc, back], [xa, ha, back], { c: i % 4 < 2 ? PAL.cobalt : shade(PAL.cobalt, 0.82), mat: MAT.METAL, surf: SURF.NORIDE }, { ao: [0.6, 0.6, 1, 1] });
    }
    for (const x of [x0, x1]) { const s = x === x0 ? -1 : 1, P = Array.from({ length: nv + 1 }, (_, i) => p(x, i / nv)).map((q) => [[x, 0, q[2]], [x, q[1], q[2]], [s, 0, 0]]); strip(b, [...P, [[x, 0, back], [x, lip(x)[1], back], [s, 0, 0]]], b._s({ c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE })); }
    b.coping(X.map((x) => { const [d, h] = lip(x); return [x, h, d]; }), [0, -1], { r: 0.07 });
    // safety rail along the back of the deck
    const rl = { c: PAL.white, mat: MAT.METAL, solid: false }; for (const k of [0.6, 1.2]) b.tube(X.filter((_, i) => i % 2 === 0).map((x) => [x, lipH(x) + k, back - 0.1]), 0.05, rl, { seg: 4 }); for (let i = 0; i <= nu; i += 2) bar(b, [X[i], lipH(X[i]), back - 0.1], [X[i], lipH(X[i]) + 1.2, back - 0.1], 0.04, rl);
    for (let i = 0; i < nu; i++) b.quad([X[i], lipH(X[i]), back - 0.08], [X[i + 1], lipH(X[i + 1]), back - 0.08], [X[i + 1], lipH(X[i + 1]) + 2.6, back - 0.08], [X[i], lipH(X[i]) + 2.6, back - 0.08], { vis: false, surf: SURF.NORIDE });
    // scoreboard
    for (const e of [-7.4, 7.4]) { bar(b, [e, 0, back + 2.4], [e, 27, back + 2.4], 0.34, { ...STEEL, c: PAL.flagRed }); bar(b, [e, 0, back + 8], [e, 21, back + 2.6], 0.24, YELLOW); b.box(e - 0.4, 0, back + 2, e + 0.4, 2.6, back + 2.8, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
    b.box(-9.4, 17.4, back + 1.9, 9.4, 27.6, back + 2.9, { c: PAL.plum, mat: MAT.METAL, solid: false }, { faces: 'xXyYzZ' });
    b.at(0, 18, back + 1.86, 0, () => b.sign({ text: 'HOME 3\nGRAVITY 9000', w: 18, h: 9, style: { bg: '#26222e', fg: '#ffb52e', border: '#ff4f8b', font: 'block' }, back: false, glow: true }));
    for (let i = 0; i <= 8; i++) b.glow({ p: [lerp(-9, 9, i / 8), 28, back + 2.3], c: i % 2 ? PAL.turquoise : PAL.mustard, r: 1.1, day: true, pool: 0 });
    for (const [x, c] of [[-25, PAL.turquoise], [-16, PAL.hotPink], [16, PAL.mustard], [33, PAL.turquoise]]) b.at(x, lipH(x), back - 0.5, 0, () => flag(b, { h: 7, w: 2.6, colors: [c, PAL.white, c] }));
    for (const x of [-12, 12]) b.glow({ p: [x, 13.5, back - 0.6], c: 0xffd9a0, r: 2, pool: 18 });
  }));
}

/** Straight table-top: kicker, flat, rounded landing. Origin at the foot, rider along +Z. */
export function table(b, { w, th, R, up, len, Rc, Rk, cols, side }) {
  const k = track(0, 0, 0).arc(th, R).line(up), t = down(track(k.z, k.y - 0.12, 0).line(len), 0, Rc, 40, Rk), S = { mat: MAT.PAINT }, sw = w / cols.length, Q = { c: side, mat: MAT.METAL, surf: SURF.NORIDE };
  cols.forEach((c, i) => { for (const p of [k.pts, t.pts]) b.profile(-w / 2 + i * sw, -w / 2 + (i + 1) * sw, p, { style: { ...S, c }, sides: false, ends: false, nu: 1 }); });
  for (const p of [k.pts, t.pts]) for (const s of [-1, 1]) strip(b, p.map(([z, y]) => [[s * w / 2, 0, z], [s * w / 2, y, z], [s, 0, 0]]), b._s(Q));
  b.quad([-w / 2, k.y - 0.12, k.z], [w / 2, k.y - 0.12, k.z], [w / 2, k.y, k.z], [-w / 2, k.y, k.z], { c: PAL.ink, mat: MAT.PLAIN }); return { lip: k.z, y: k.y, end: t.z };
}
const N_TABLE = { w: 9, th: 14, R: 24, up: 2.2, len: 9, Rc: 45, Rk: 24, cols: COOL, side: PAL.cobalt }, S_TABLE = { w: 9, th: 14, R: 22, up: 2, len: 8, Rc: 40, Rk: 22, cols: CANDY, side: PAL.hotPink };

/** Medium line west of its landing: ledges, a table, a long manual pad, then the left wing of the quarter. */
function northLine(b) {
  L(b, ZM, () => {
    for (const x of [-4.4, 4.4]) b.at(x, 0, 238, 0, () => b.ledge({ w: 0.8, h: 0.45, len: 12, style: { c: PAL.stuccoMint, mat: MAT.CONCRETE } }));
    b.at(0, 0, 268, 0, () => table(b, N_TABLE)); b.profile(-3.2, 1.2, [[332, 0], [334.4, 0.36], [350, 0.36], [352.4, 0]], { style: { c: PAL.turquoise, mat: MAT.PAINT }, grind: 'xX' });
    b.at(-4.2, 0, 336, 0, () => b.rail([[0, 0.55, 0], [0, 0.55, 12]], { r: 0.06, c: PAL.hotPink }));
    b.at(0, 0, 372, 0, () => b.funbox({ w: 5, h: 0.7, up: 3.4, top: 5, down: 4, side: 1.6, style: { c: PAL.stuccoCoral, mat: MAT.PAINT }, rail: true }));
  });
}
/** Ground-level lane along the south side: mellow westbound for beginners, and the way home for riders coming off the quarter. */
function southLine(b) {
  L(b, ZS, () => {                                                   // between the small landing and the street
    b.at(-2.6, 0, 96, 0, () => b.ledge({ w: 0.9, h: 0.38, len: 10, style: { c: PAL.stuccoButter, mat: MAT.CONCRETE } }));
    b.at(1.2, 0, 116, 0, () => b.funbox({ w: 4, h: 0.6, up: 3.2, top: 4, down: 3.6, side: 1.5, style: { c: PAL.turquoise, mat: MAT.PAINT } })); b.at(-4.6, 0, 116, 0, () => b.rail([[0, 0.4, 0], [0, 0.4, 9]], { r: 0.05, c: PAL.hotPink }));
  });
  b.at(X0 - 392, 0, 254.5, 90, () => table(b, S_TABLE));              // eastbound table for the trip home
  L(b, 254.5, () => {                                                // rollers, then a quarter that turns you round again
    const n = 48, len = 24, h = 0.7; b.at(0, 0, 282, 0, () => { const P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI * 2 * 3 * t, y = h * (1 - Math.cos(a)) / 2, dy = h * Math.PI * 3 / len * Math.sin(a), l = Math.hypot(1, dy); return [len * t, y, -dy / l, 1 / l]; }); CANDY.forEach((c, i) => b.profile(-4.5 + i * 1.8, -2.7 + i * 1.8, P, { style: { c, mat: MAT.PAINT }, sides: false, ends: false, nu: 1 })); for (const s of [-1, 1]) strip(b, P.map(([z, y]) => [[s * 4.5, 0, z], [s * 4.5, y, z], [s, 0, 0]]), b._s({ c: PAL.hotPink, mat: MAT.METAL, surf: SURF.NORIDE })); });
    b.at(0, 0, 241, 0, () => b.rail(Array.from({ length: 11 }, (_, i) => [0, 0.45 + 0.7 * Math.sin(Math.PI * i / 10), i * 1.6]), { r: 0.09, c: PAL.tangerine, posts: 4 }));
    for (const x of [-3.6, 3.6]) b.at(x, 0, 216, 0, () => b.ledge({ w: 0.8, h: 0.42, len: 11, style: { c: PAL.stuccoSky, mat: MAT.CONCRETE } }));
    b.at(0, 0, 196, 180, () => b.quarter({ w: 11, R: 4.2, h: 3.4, deck: 3, style: { c: PAL.turquoise, mat: MAT.PAINT }, deckStyle: { c: PAL.woodPly, mat: MAT.WOOD }, sideStyle: { c: PAL.cobalt, mat: MAT.METAL, surf: SURF.NORIDE } }));
  });
  L(b, 266.5, () => { for (const [s, h] of [[186, 0.35], [214, 0.45]]) b.at(0, 0, s, 0, () => b.funbox({ w: 3, h, up: 2.6, top: 3.4, down: 2.8, side: 1.2, style: { c: PAL.stuccoCoral, mat: MAT.PAINT } })); b.at(0, 0, 250, 0, () => b.ledge({ w: 2.6, h: 0.22, len: 8, style: { c: PAL.stuccoMint, mat: MAT.CONCRETE } })); });
}

function lifts(b) {
  const deck = (pts, z, d = 4) => [X0 - pts[0][0] - d, pts[0][1], z], up = [['Big deck', deck(BIG, ZB)], ['Medium deck', deck(MED, ZM)], ['Small deck', deck(SML, ZS, 3)]];
  const row = (x, z, dz) => up.forEach(([label, to], i) => b.lift({ p: [x, 0, z + dz * i], to, yaw: 270, label }));
  row(262, 231.5, 4.5); b.lift({ p: [122 - 87, 0, 224.2], to: up[0][1], yaw: 270, label: 'Big deck' }); b.lift({ p: [122 - 94, 0, 224.2], to: up[1][1], yaw: 270, label: 'Medium deck' });
  b.lift({ p: [180, 0, 250.5], to: up[2][1], yaw: 270, label: 'Small deck' });
  b.lift({ p: [X0 - 408, 0, 223.6], to: up[0][1], yaw: 270, label: 'Big deck' }); b.lift({ p: [X0 - 408, 0, 247.4], to: [X0 - QF - 11, 10.5, ZB], yaw: 90, label: 'Quarter deck' });
  b.spawn({ id: 'bigshoulders-base', name: 'Big Shoulders base', p: [269, 0, 245], yaw: 270, desc: 'Lifts to all three decks, and flat ground to warm up on.', icon: 'ramp', order: 20 });
  b.zone({ name: 'Big Shoulders', sub: 'Mind the street', box: [127, -1, 207, 273, 90, 273] }); b.zone({ name: 'Big Shoulders', sub: 'Landing side', box: [-193, -1, 207, 113, 90, 273] });
}

function bleachers(b, w, rows, c) {
  for (let i = 0; i < rows; i++) { b.box(-w / 2, 0, i * 0.85, w / 2, 0.45 * (i + 1), (i + 1) * 0.85, { c: i % 2 ? c : PAL.white, mat: MAT.PAINT, surf: SURF.WOOD }, { faces: i === rows - 1 ? 'xXYzZ' : 'xXYz', grind: i === 0 ? 'z' : '' }); }
  for (const x of [-w / 2, w / 2]) bar(b, [x, 0, rows * 0.85], [x, 0.45 * rows + 4, rows * 0.85], 0.1, STEEL); b.quad([-w / 2, 0.45 * rows + 3, 0], [w / 2, 0.45 * rows + 3, 0], [w / 2, 0.45 * rows + 4, rows * 0.85], [-w / 2, 0.45 * rows + 4, rows * 0.85].map((v) => v), { c, mat: MAT.PAINT, solid: false }); b.quad([w / 2, 0.45 * rows + 2.98, 0], [-w / 2, 0.45 * rows + 2.98, 0], [-w / 2, 0.45 * rows + 3.98, rows * 0.85], [w / 2, 0.45 * rows + 3.98, rows * 0.85], { c: shade(c, 0.7), mat: MAT.PAINT, solid: false });
}
function dressing(b) {
  b.at(140, 0, 247.4, 0, () => bleachers(b, 16, 5, PAL.hotPink)); b.at(-150, 0, 265.2, 0, () => bleachers(b, 14, 5, PAL.turquoise));
  for (const [x, z, s] of [[268, 211, 1], [255, 212, 3], [268, 222, 4], [-190, 211, 5], [-181, 270.5, 7], [-190, 252, 8], [96, 270.8, 9], [214, 270.8, 11]]) b.at(x, 0, z, 0, () => palm(b, { h: 9 + (s % 3) * 1.6, seed: s }));
  for (const [x, z] of [[250, 225], [170, 226], [-60, 224], [100, 226]]) b.at(x, 0, z, 0, () => lamp(b, { h: 8 })); for (const [x, z] of [[205, 271.5], [150, 271.5], [70, 271.5], [10, 271.5], [-50, 271.5], [-110, 271.5]]) b.at(x, 0, z, 180, () => lamp(b, { h: 8 }));
  for (const [x, z] of [[250, 222], [258, 272], [-187, 228], [-187, 240], [-130, 271.5]]) b.at(x, 0, z, 0, () => bush(b, { r: 0.9, seed: x }));
  for (const [x, z, y] of [[256, 246, 90], [256, 226, 90], [28, 271.6, 0], [-20, 271.6, 0]]) b.at(x, 0, z, y, () => bench(b)); for (const [x, z] of [[111.6, 226], [111.6, 247], [128.6, 226], [128.6, 247], [111.6, 222]]) b.at(x, 0, z, 0, () => cone(b));
  for (const z of [ZB - 8.2, ZB + 8.2]) lights(b, [X0 - 166, yOf(BIG_LAND, 166) + 0.7, z], [X0 - 214, yOf(BIG_LAND, 214) + 0.7, z], { sag: 0.2, n: 5 });
}
function names(b) {
  const at = (x0, y0, z0, x1, y1, z1) => [Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1], sx = (s) => X0 - s;
  b.gap({ name: 'Over Halsted', pts: 1500, a: at(150, 10, 226, 127, 30, 246), b: at(112, 3, 226, 72, 30, 246) }); b.gap({ name: 'Halsted to Go', pts: 2500, a: at(150, 10, 226, 127, 30, 246), b: at(72, -1, 226, 20, 20, 246) });
  b.gap({ name: 'Crosstown Transfer', pts: 1000, a: at(150, 4, 208, 127, 20, 221), b: at(112, -1, 208, 60, 12, 221) }); b.gap({ name: 'Training Wheels', pts: 250, a: at(sx(38), 2, 256, sx(51), 8, 268), b: at(sx(56), -1, 256, sx(90), 6, 268) });
  b.gap({ name: 'Shoulder Press', pts: 800, a: at(sx(lipOf(KICK2)[0] - 8), 3, 226, sx(lipOf(KICK2)[0] + 0.5), 14, 246), b: at(sx(lipOf(KICK2)[0] + 8), 6, 226, sx(330), 16, 246) }); b.gap({ name: 'Second Lunch', pts: 350, a: at(sx(268), 0.6, 208, sx(279), 6, 222), b: at(sx(284), -1, 208, sx(320), 6, 222) });
  b.gap({ name: 'Ride Home', pts: 350, a: at(sx(392), 0.5, 248, sx(382), 6, 261), b: at(sx(378), -1, 248, sx(340), 6, 261) }); b.gap({ name: 'Off the Clock', pts: 900, a: at(sx(330), 6, 226, sx(384), 12, 246), b: at(sx(384), -1, 208, sx(QF), 7, 268) });
}
