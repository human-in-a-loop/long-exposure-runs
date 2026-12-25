// The L: a loop of steel and timber above four streets, 816 m of deck you can ride all the way round, and its two stations.
import { MAT, SURF, PAL } from '../materials.js';
import { frames, shade } from '../kit.js';
import { bench } from '../props.js';
import { EL, EL_POSTS, KERB } from '../layout.js';
import { spanCuts, bar, railing, mark, face } from './util.js';

const TOP = EL.y - 0.17, UNDER = 6.4, HW = EL.halfWidth, STEEL = PAL.steelGreen, STOP = 22.9;   // STOP: half length of the opening at a station
const PLAT = TOP + 0.48, OUT = 6.95, END = 14, FOOT = 17.6, GOLD = PAL.mustard, UNDERSIDE = 0x9be0cf;

/** The loop as corner arcs joined by straights cut every `step` metres and at both ends of each station. */
function loopPath(step) {
  const out = []; for (let k = 0; k < 4; k++) {
    const arc = EL.pts.slice(k * 11, k * 11 + 11), a = arc[10], q = EL.pts[(k * 11 + 11) % 44]; out.push(...arc); const ax = Math.abs(q[0] - a[0]) > 1 ? 0 : 2, sg = Math.sign(q[ax] - a[ax]);
    const st = EL.stations.filter((s) => Math.abs((ax ? s.x : s.z) - a[2 - ax]) < 1).flatMap((s) => { const c = ax ? s.z : s.x; return [c - STOP, c + STOP]; }), V = spanCuts(Math.min(a[ax], q[ax]), Math.max(a[ax], q[ax]), step, st); if (sg < 0) V.reverse();
    for (const v of V.slice(1, -1)) out.push(ax ? [a[0], EL.y, v] : [v, EL.y, a[2]]);
  } return out.map((p) => [p[0], TOP, p[2]]);
}
const atStation = (p, q) => EL.stations.some((s) => { const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2; return Math.abs(x - s.x) < STOP - 0.5 && Math.abs(z - s.z) < 1 || Math.abs(z - s.z) < STOP - 0.5 && Math.abs(x - s.x) < 1; });

export function buildRailway(b) {
  const P = loopPath(13), F = frames(P, { closed: true }), cl = { closed: true, smooth: false };
  b.sweep(F, [[3.3, 0], [-3.3, 0]], { mat: MAT.WOOD, c: shade(PAL.woodDeck, 0.82) }, cl); for (const s of [1, -1]) b.sweep(F, s > 0 ? [[HW, 0], [3.3, 0]] : [[-3.3, 0], [-HW, 0]], { mat: MAT.METAL, c: PAL.concreteCool }, cl);
  b.sweep(F, [[-HW, UNDER - TOP], [HW, UNDER - TOP]], { mat: MAT.METAL, c: UNDERSIDE, solid: false }, cl); for (const s of [1, -1]) b.sweep(F, s > 0 ? [[HW, UNDER - TOP], [HW, 0]] : [[-HW, 0], [-HW, UNDER - TOP]], { mat: MAT.METAL, c: STEEL }, cl);
  ties(b, F); parapets(b, F); runningRails(b); posts(b);
  EL.stations.forEach((s, i) => b.at(s.x, 0, s.z, i ? 180 : 90, () => station(b, s, i)));
  for (const s of [-1, 1]) { b.zone({ name: 'The L', sub: 'Stand clear of the closing doors', box: [-125, 6.6, s * 120 - 5, 125, 11, s * 120 + 5] }); b.zone({ name: 'The L', sub: 'Stand clear of the closing doors', box: [s * 120 - 5, 6.6, -125, s * 120 + 5, 11, 125] }); }
}
function ties(b, F) {
  const S = b._s({ mat: MAT.WOOD, c: shade(PAL.palmTrunk, 0.62), solid: false, detail: true }), n = F.length;
  for (let i = 0; i < n; i++) { const f = F[i], g = F[(i + 1) % n], L = Math.hypot(g.p[0] - f.p[0], g.p[2] - f.p[2]), k = Math.max(1, Math.round(L / 1.45)); for (let j = 0; j < k; j++) { const V = []; for (const t of [(j + 0.35) / k, (j + 0.65) / k]) for (const a of [3.1, -3.1]) V.push(b.vert(f.p[0] + (g.p[0] - f.p[0]) * t + (f.l[0] + (g.l[0] - f.l[0]) * t) * a, TOP + 0.016, f.p[2] + (g.p[2] - f.p[2]) * t + (f.l[2] + (g.l[2] - f.l[2]) * t) * a, 0, 1, 0, t * L, a, S)); b.tri(V[0], V[1], V[3], S); b.tri(V[0], V[3], V[2], S); } }
}
/** Low painted steel sides with a grindable top, open at the platforms. */
function parapets(b, F) {
  const n = F.length, h = 0.6, open = F.map((f, i) => atStation(f.p, F[(i + 1) % n].p)), start = open.findIndex((o, i) => o && !open[(i + 1) % n]) + 1; let run = [];
  const flush = () => { if (run.length > 1) for (const s of [1, -1]) { const a = s * (HW - 0.14), c = s * HW, q = [[c, 0], [c, h], [a, h], [a, 0]]; b.sweep(run, s > 0 ? q : q.slice().reverse(), { mat: MAT.METAL, c: PAL.turquoise }, { smooth: false }); b.edge(run.map((f) => [f.p[0] + f.l[0] * s * (HW - 0.07), TOP + h, f.p[2] + f.l[2] * s * (HW - 0.07)]), { kind: 'rail' }); } run = []; };
  for (let k = 0; k <= n; k++) { const i = (start + k) % n; run.push(F[i]); if (open[i] || k === n) flush(); }
}
function runningRails(b) {
  const P = loopPath(70), F = frames(P, { closed: true }); for (const t of EL.tracks) for (const g of [-EL.gauge / 2, EL.gauge / 2]) { const o = t + g; b.sweep(F, [[o + 0.055, 0], [o + 0.055, 0.17], [o - 0.055, 0.17], [o - 0.055, 0]], { mat: MAT.CHROME, c: 0xcfc4b8, solid: false }, { closed: true, smooth: false }); b.edge(F.map((f) => [f.p[0] + f.l[0] * o, EL.y, f.p[2] + f.l[2] * o]), { kind: 'rail', closed: true }); }
}
/** Street posts, the beams that sit on them, and knee braces. */
function posts(b) {
  const st = { mat: MAT.METAL, c: STEEL }, has = new Set(EL_POSTS.map((p) => p.map((v) => v.toFixed(1)).join())), key = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  for (const [x, z] of EL_POSTS) {
    b.box(x - 0.25, 0, z - 0.25, x + 0.25, UNDER, z + 0.25, { ...st, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.box(x - 0.36, 0, z - 0.36, x + 0.36, 0.5, z + 0.36, { mat: MAT.CONCRETE, c: GOLD, solid: false, detail: true });
    const along = Math.abs(Math.abs(x) - 120) === 5.4 || Math.abs(Math.abs(Math.abs(x) - 120) - 5.4) < 1e-6 ? 'x' : 'z', c = along === 'x' ? Math.sign(x) * 120 : Math.sign(z) * 120, v = along === 'x' ? x : z, s = Math.sign(v - c), q = along === 'x' ? [x - s * 1.5, UNDER - 0.45, z] : [x, UNDER - 0.45, z - s * 1.5]; bar(b, [x, UNDER - 2, z], q, 0.16, { c: STEEL, detail: true });
    if (s > 0 && has.has(along === 'x' ? key(x - 10.8, z) : key(x, z - 10.8))) { if (along === 'x') b.box(c - 5.9, UNDER - 0.5, z - 0.22, c + 5.9, UNDER, z + 0.22, { ...st, solid: false }, { faces: 'xXyYzZ' }); else b.box(x - 0.22, UNDER - 0.5, c - 5.9, x + 0.22, UNDER, c + 5.9, { ...st, solid: false }, { faces: 'xXyYzZ' }); }
  }
  // corners lean on one stout column standing on the pavement inside the bend
  for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1]]) { const k = 110.4, x = sx * k, z = sz * k; b.cyl(x, KERB, z, 0.5, UNDER, 0.38, 8, { ...st, surf: SURF.NORIDE }, { cap: false }); bar(b, [x - sx * 0.4, UNDER - 0.3, z - sz * 0.4], [sx * 117.6, UNDER - 0.3, sz * 117.6], 0.6, { c: STEEL }); }
}

/** One station in the track's frame: +Z along the line, +X outside the loop. */
function station(b, s, i) {
  const stripes = i ? [PAL.hotPink, PAL.stuccoCream] : [PAL.turquoise, PAL.mustard], floor = { mat: MAT.CONCRETE, c: PAL.stuccoCream, surf: SURF.CONCRETE };
  for (const sd of [1, -1]) {
    // platform with sloping ends that taper away, so a rider who keeps rolling is eased back on to the deck
    const stair = sd > 0 || !i, X = (z) => sd * (Math.abs(z) <= END ? OUT : HW + (OUT - HW) * (STOP - Math.abs(z)) / (STOP - END)), yo = (z) => (Math.abs(z) <= END ? PLAT : Math.abs(z) >= FOOT ? TOP : TOP + 0.48 * (FOOT - Math.abs(z)) / (FOOT - END)), Z = [-STOP, -FOOT, -END, END, FOOT, STOP], I = sd * HW, up = (V) => (sd > 0 ? V : V.reverse());
    for (let k = 0; k < 5; k++) { const p = Z[k], q = Z[k + 1]; b.poly(up([[I, yo(p), p], [I, yo(q), q], [X(q), yo(q), q], [X(p), yo(p), p]].filter((v, j) => !(j === 2 && k === 4) && !(j === 3 && k === 0))), floor); face(b, [[X(p), p], [X(q), q]], UNDER, (x, z) => yo(z), { mat: MAT.METAL, c: stripes[0] }, -sd); if (yo(p) + yo(q) > 2 * TOP) face(b, [[I, p], [I, q]], TOP, (x, z) => yo(z), { mat: MAT.METAL, c: stripes[0] }, sd); }
    b.poly(up([[I, UNDER, STOP], [I, UNDER, -STOP], [X(-END), UNDER, -END], [X(END), UNDER, END]]), { mat: MAT.METAL, c: UNDERSIDE, solid: false }); mark(b, Math.min(sd * 4.32, sd * 4.72), -END, Math.max(sd * 4.32, sd * 4.72), END, GOLD, PLAT + 0.014); b.edge([-FOOT + 1, -END, END, FOOT - 1].map((z) => [I, yo(z), z]), { kind: 'ledge' });
    const rail = (z0, z1) => railing(b, [z0, ...Z.filter((v) => v > z0 && v < z1), z1].map((z) => [X(z) - sd * 0.1, yo(z), z]), { c: stripes[0], h: 0.62, post: 4.5 });
    if (stair) { rail(-STOP, 4); rail(9.2, STOP); stairs(b, sd, stripes); } else rail(-STOP, STOP);
    // canopy
    for (const z of [-11, -4, 3.6, 11]) bar(b, [sd * 6.6, PLAT, z], [sd * 6.6, 10.7, z], 0.16, { c: STEEL }); for (let k = 0; k < 7; k++) { const z0 = -12.25 + k * 3.5, z1 = z0 + 3.5, S = { mat: MAT.METAL, c: stripes[k & 1], solid: false }, A = [sd * 4.5, 11.25], M = [sd * 6.3, 10.75], O = [sd * 7.5, 11.05]; for (const [p, q] of [[A, M], [M, O]]) { const V = [[p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0]]; b.poly(sd > 0 ? V : V.slice().reverse(), S); b.poly((sd > 0 ? V.slice().reverse() : V).map((v) => [v[0], v[1] - 0.05, v[2]]), { ...S, c: shade(S.c, 0.75) }); } }
    b.at(sd * 6.78, 9.0, -5, sd > 0 ? 90 : 270, () => b.sign({ text: s.name.toUpperCase(), w: 8, h: 1.15, style: { bg: i ? '#ff4f8b' : '#1f6f73', fg: '#fff3d8', border: '#fff3d8' }, both: true, glow: true, res: 0.8 })); b.glow({ p: [sd * 5.8, 10.5, 0], c: 0xffd9a0, r: 2, pool: 15 });
    b.at(sd * 6.35, PLAT, -8, sd > 0 ? 90 : 270, () => bench(b, { len: 2.4, c: stripes[0], frame: STEEL }));
  }
  b.lift({ p: [8.6, KERB, -4], r: 1.2, to: [5.5, PLAT, -12.5], yaw: 0, label: `Up to ${s.name}` });
  if (!i) b.spawn({ id: 'lstation', name: 'Up on the L', p: [5.45, PLAT, -12.5], yaw: 0, desc: 'Ride the railway loop above the streets', icon: 'train', order: 17 });
}
/** Two flights from the platform down to the pavement, beside the street so the lanes stay clear. */
function stairs(b, sd, stripes) {
  const x0 = OUT, x1 = 9.4, m = sd * (x0 + x1) / 2, n = 22, rise = (PLAT - KERB) / (2 * n), run = 0.32, L = n * run, mid = KERB + n * rise, z0 = 9, z1 = z0 + L, z2 = z1 + 2, z3 = z2 + L, lo = Math.min(sd * x0, sd * x1), hi = Math.max(sd * x0, sd * x1), st = { mat: MAT.CONCRETE, c: PAL.concreteWarm, surf: SURF.CONCRETE }, steel = { mat: MAT.METAL, c: STEEL };
  b.box(lo, PLAT - 0.35, 4, hi, PLAT, z0, steel, { faces: 'xXyYz', top: st }); b.box(lo, mid - 0.3, z1, hi, mid, z2, steel, { faces: 'xXyYzZ', top: st });
  for (const [y, z] of [[mid, z0], [KERB, z2]]) {
    b.at(m, y, z, 0, () => b.stairs({ w: x1 - x0, n, rise, run, style: st, sides: false }));
    for (const x of [lo, hi]) { const T = [[x, y - 0.3, z + L], [x, y + n * rise, z], [x, y + n * rise - 0.5, z]]; b.poly(x === lo ? T : T.reverse(), { ...steel, c: stripes[0] }); }
    b.quad([hi, y - 0.05, z + L], [lo, y - 0.05, z + L], [lo, y + n * rise - 0.5, z], [hi, y + n * rise - 0.5, z], { ...steel, c: shade(STEEL, 0.7), solid: false });
  }
  for (const x of [lo + 0.25, hi - 0.25]) b.box(x - 0.14, KERB, z1 + 0.86, x + 0.14, mid - 0.3, z1 + 1.14, { ...steel, surf: SURF.NORIDE }, { faces: 'xXzZ' });
  for (const x of [sd * (x0 + 0.08), sd * (x1 - 0.08)]) railing(b, [[x, PLAT, x === sd * (x1 - 0.08) ? 4.1 : z0 + 0.2], [x, PLAT, z0], [x, mid, z1], [x, mid, z2], [x, KERB, z3], [x, KERB, z3 + 0.6]].filter((p, i, a) => i === 0 || Math.hypot(p[1] - a[i - 1][1], p[2] - a[i - 1][2]) > 0.3), { c: GOLD, h: 0.62, post: 7 });
  railing(b, [[sd * (x0 + 0.1), PLAT, 4.1], [sd * (x1 - 0.1), PLAT, 4.1]], { c: GOLD, h: 0.62 });
}
