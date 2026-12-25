// The L: a loop of steel and timber above four streets, 816 m of deck you can ride all the way round, its two stations, and the quick way down.
import { MAT, SURF, PAL } from '../materials.js';
import { frames, shade, track } from '../kit.js';
import { bench } from '../props.js';
import { EL, EL_POSTS, KERB } from '../layout.js';
import { spanCuts, span, bar, railing, mark, face, arrow, patch } from './util.js';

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
  ties(b, F); parapets(b, F); runningRails(b); posts(b); safeLine(b); slide(b);
  EL.stations.forEach((s, i) => b.at(s.x, 0, s.z, i ? 180 : 90, () => station(b, s, i)));
  for (const s of [-1, 1]) { b.zone({ name: 'The L', sub: 'Stand clear of the closing doors', box: [-127.2, 6.6, s * 120 - 7.2, 127.2, 11, s * 120 + 7.2] }); b.zone({ name: 'The L', sub: 'Stand clear of the closing doors', box: [s * 120 - 7.2, 6.6, -127.2, s * 120 + 7.2, 11, 127.2] }); }
}
function ties(b, F) {
  const S = b._s({ mat: MAT.WOOD, c: shade(PAL.palmTrunk, 0.62), solid: false, detail: true }), n = F.length;
  for (let i = 0; i < n; i++) { const f = F[i], g = F[(i + 1) % n], L = Math.hypot(g.p[0] - f.p[0], g.p[2] - f.p[2]), k = Math.max(1, Math.round(L / 1.9)); for (let j = 0; j < k; j++) { const V = []; for (const t of [(j + 0.35) / k, (j + 0.65) / k]) for (const a of [3.1, -3.1]) V.push(b.vert(f.p[0] + (g.p[0] - f.p[0]) * t + (f.l[0] + (g.l[0] - f.l[0]) * t) * a, TOP + 0.016, f.p[2] + (g.p[2] - f.p[2]) * t + (f.l[2] + (g.l[2] - f.l[2]) * t) * a, 0, 1, 0, t * L, a, S)); b.tri(V[0], V[1], V[3], S); b.tri(V[0], V[3], V[2], S); } }
}
/** Low painted steel sides with a grindable top, open at the platforms. */
function parapets(b, F) {
  const n = F.length, h = 0.6, open = F.map((f, i) => atStation(f.p, F[(i + 1) % n].p)), start = open.findIndex((o, i) => o && !open[(i + 1) % n]) + 1; let run = [];
  const flush = () => { if (run.length > 1) for (const s of [1, -1]) { const a = s * (HW - 0.14), c = s * HW, q = [[c, 0], [c, h], [a, h], [a, 0]]; b.sweep(run, s > 0 ? q : q.slice().reverse(), { mat: MAT.METAL, c: PAL.turquoise }, { smooth: false }); b.edge(run.map((f) => [f.p[0] + f.l[0] * s * (HW - 0.07), TOP + h, f.p[2] + f.l[2] * s * (HW - 0.07)]), { kind: 'rail' }); } run = []; };
  for (let k = 0; k <= n; k++) { const i = (start + k) % n; run.push(F[i]); if (open[i] || k === n) flush(); }
}
function runningRails(b) {
  const P = loopPath(70), F = frames(P, { closed: true }); for (const t of EL.tracks) for (const g of [-EL.gauge / 2, EL.gauge / 2]) { const o = t + g; b.sweep(F, [[o + 0.065, 0], [o, 0.17], [o - 0.065, 0]], { mat: MAT.METAL, c: 0xcfc4b8, solid: false }, { closed: true, smooth: false }); b.edge(F.map((f) => [f.p[0] + f.l[0] * o, EL.y, f.p[2] + f.l[2] * o]), { kind: 'rail', closed: true }); }
}
/** How far the guide cuts a corner, from its ends to its middle: a rider lags behind a bending line, and there are only centimetres between two trains. */
export const SHIFT = [0.05, 0.24, 0.32, 0.32, 0.32, 0.32];
/** The trains of both tracks leave the middle of the deck free: a painted band and a guide keep you in it all the way round. */
function safeLine(b) {
  const P = loopPath(70), F = frames(P, { closed: true }); b.sweep(F, [[0.62, 0.036], [-0.62, 0.036]], { mat: MAT.LANE, c: PAL.hotPink, solid: false, detail: true }, { closed: true, smooth: false });
  const c = 120 - 17; b.guide(P.map((p) => { const x = Math.abs(p[0]) - c, z = Math.abs(p[2]) - c; if (x < -1e-6 || z < -1e-6) return p; const l = Math.hypot(x, z), k = SHIFT[Math.round(5 - Math.abs(Math.atan2(x, z) / Math.PI * 20 - 5))] / l; return [p[0] - Math.sign(p[0]) * x * k, p[1], p[2] - Math.sign(p[2]) * z * k]; }), { r: 1.5, k: 1, h: 2, closed: true });
  // From the platforms along the walkway, past the nose of a waiting train, and only then across to the middle; sooner where a corner comes right after the platform.
  // These stop short of the middle line, because a guide pulls both ways: whoever comes round in the middle must not be led off it, beside a train.
  const c0 = [0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; c0.push(c0[i] + Math.hypot(q[0] - p[0], q[2] - p[2])); });
  const on = (v, o) => { v = (v + c0.at(-1)) % c0.at(-1); const i = c0.findIndex((_, k) => v < c0[k + 1]), p = F[i], q = F[(i + 1) % F.length], t = (v - c0[i]) / (c0[i + 1] - c0[i]); return [0, 1, 2].map((k) => p.p[k] + (q.p[k] - p.p[k]) * t + (p.l[k] + (q.l[k] - p.l[k]) * t) * o); };
  for (const s of EL.stations) { let m = 0, near = 1e9; for (let v = 0; v < c0.at(-1); v += 0.25) { const p = on(v, 0), d = Math.hypot(p[0] - s.x, p[2] - s.z); if (d < near) { near = d; m = v; } }
    for (const e of [-1, 1]) { const q = on(m + e * 30, 0), bends = Math.min(Math.abs(q[0] - s.x), Math.abs(q[2] - s.z)) > 0.5; for (const sd of [-1, 1]) b.guide([[3, 5.5], [10, 5.4], [16, 4.4], [20.5, 3.86], ...(bends ? [[24, 3.4], [31, 1.9], [34, 1.25]] : [[25, 3.7], [36, 3.66], [45, 1.9], [48.5, 1.2]])].map(([v, o]) => on(m + e * v, sd * o)), { r: 1.6, k: 0.9, h: 2 }); } }
}

/**
 * The express way out: a trough from the west end of the platform, left round the corner high over the lane, then down into the middle of
 * Melrose, where it lets you go straight at the opened bridge. Nobody has to steer. World coordinates.
 */
const SLIDE = { x: -STOP, z: -120 + (HW + OUT) / 2, R: 10.5, to: -40, half: 1.36 };
function slide(b) {
  const { x, z, R, to, half } = SLIDE, cx = to + R, cz = z + R, s1 = x - cx, s2 = s1 + R * Math.PI / 2, D = Math.PI / 180, T = track(0, PLAT, 0).arc(-10, 16).lineToZ(16.9).arc(-26, 14).lineToY(0.012 + 9 * (Math.cos(1.5 * D) - Math.cos(26 * D))).arc(-1.5, 9).lineToY(0.012).pts, end = T.at(-1)[0];
  const y = (s) => { for (let i = 1; i < T.length; i++) if (s <= T[i][0]) { const p = T[i - 1], q = T[i]; return p[1] + (q[1] - p[1]) * (s - p[0]) / (q[0] - p[0]); } return T.at(-1)[1]; };
  const at = (s) => { if (s <= s1) return [x - s, y(s), z]; const a = (s - s1) / R; return s < s2 ? [cx - R * Math.sin(a), y(s), cz - R * Math.cos(a)] : [to, y(s), cz + s - s2]; }, ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const S = [...new Set([...span(0, s1, 2.2), ...span(s1, s2, 1.65), ...T.map((p) => p[0]).filter((v) => v > s2 + 0.4), end].map((v) => +v.toFixed(3)))].sort((p, q) => p - q), F = frames(S.map(at), { bank: (s, i) => 13 * ease((S[i] - s1 + 3) / 5) * ease((s2 + 2 - S[i]) / 5) }), up = (s) => ease(s / 2.5) * ease((end - s) / 3.2), wide = (s) => half + 0.1 * ease((s - 5) / 4);
  // left and right edge of the trough; the outside of the bend rises like a wave, because a jump in there goes straight on
  const rim = F.map((_, i) => { const u = up(S[i]); return [0.72 * u, (0.72 + 1.9 * ease((S[i] - 3.5) / 6) * ease((s2 + 4 - S[i]) / 7)) * u]; });
  b.sweep(F, (_, i) => { const u = up(S[i]), w = wide(S[i]), [l, r] = rim[i]; return [[w, l], [w - 0.22, 0.3 * u], [w - 0.66, 0], [0.66 - w, 0], [0.22 - w, 0.3 * u], [-w, r]]; }, { mat: MAT.PAINT, c: PAL.hotPink });
  b.sweep(F, (_, i) => { const w = wide(S[i]), d = Math.min(0.34, F[i].p[1] - 0.005), [l, r] = rim[i]; return [[-w, r], [-w, -d], [w, -d], [w, l]]; }, { mat: MAT.METAL, c: PAL.turquoise }, { smooth: false });
  const lip = (q) => F.map((f, i) => { const w = (q ? -1 : 1) * wide(S[i]); return [0, 1, 2].map((k) => f.p[k] + f.l[k] * w + f.u[k] * rim[i][q]); }), part = (V, p, q) => V.filter((_, i) => S[i] > p && S[i] < q);
  b.edge(part(lip(0), 7.5, end - 3), { kind: 'rail' }); b.edge(part(lip(1), s2 + 1.4, end - 3), { kind: 'rail' });   // starts clear of the railway's own parapet
  b.coping(part(lip(1), 4, s2 + 1.6), part(F, 4, s2 + 1.6).map((f) => [f.l[0], f.l[2]]), { draw: false });         // whoever carves right up the wave hangs there and drops back in, instead of landing in the street
  b.guide([...[24, 16, 8].map((k) => [x + k, PLAT, z]), ...F.map((f) => f.p), [to, 0, cz + end - s2 + 8]], { r: 1.6, k: 1, h: 2.5 });
  for (const [i, c] of [[2, PAL.white], [Math.round(F.length * 0.45), PAL.mustard], [Math.round(F.length * 0.72), PAL.white]]) { const f = F[i], g = F[i + 1], P = (o, t) => [0, 1, 2].map((k) => f.p[k] + (g.p[k] - f.p[k]) * t + f.l[k] * o + f.u[k] * 0.02); for (const q of [-1, 1]) patch(b, [P(0, 0.95), P(0, 0.55), P(q * 0.6, 0.1), P(q * 0.6, 0.5)], { mat: MAT.LANE, c, solid: false, detail: true }); }
  b.guide([[0, -196], [0, -156], [-1.4, -139], [-3.2, -125], [-3.2, cz - 3], [-3.2, cz + 13], [-1.4, cz + 21], [0, cz + 29]].map(([o, v]) => [to + o, 0, v]), { r: 4.5, k: 0.4, h: 1.2 });     // riders who come down Melrose from the north pass beside it, not under it
  const st = { mat: MAT.METAL, c: STEEL, surf: SURF.NORIDE }; b.box(to - 0.2, 0, cz + 0.8, to + 0.2, y(s2 + 1) - 0.3, cz + 1.2, st, { faces: 'xXzZ' }); bar(b, [-31.6, KERB, -111.7], [cx - R * Math.sin(0.3), y(s1 + 3.15) - 0.3, cz - R * Math.cos(0.3)], 0.3, { c: STEEL });   // a post in the median and a strut off the corner
}

/** Street posts, the beams that sit on them, and knee braces. */
function posts(b) {
  const st = { mat: MAT.METAL, c: STEEL }, has = new Set(EL_POSTS.map((p) => p.map((v) => v.toFixed(1)).join())), key = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  for (const [x, z] of EL_POSTS) {
    b.box(x - 0.25, 0, z - 0.25, x + 0.25, UNDER, z + 0.25, { ...st, surf: SURF.NORIDE }, { faces: 'xXzZ' }); b.box(x - 0.36, 0, z - 0.36, x + 0.36, 0.5, z + 0.36, { mat: MAT.CONCRETE, c: GOLD, solid: false, detail: true }, { faces: 'xXzZY' });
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
    const stair = sd > 0 || !i, out = sd < 0 && !i, flat = (z) => Math.abs(z) <= END || (out && z < 0), X = (z) => sd * (flat(z) ? OUT : HW + (OUT - HW) * (STOP - Math.abs(z)) / (STOP - END)), yo = (z) => (flat(z) ? PLAT : Math.abs(z) >= FOOT ? TOP : TOP + 0.48 * (FOOT - Math.abs(z)) / (FOOT - END)), Z = [-STOP, -FOOT, -END, END, FOOT, STOP], I = sd * HW, up = (V) => (sd > 0 ? V : V.reverse());
    for (let k = 0; k < 5; k++) { const p = Z[k], q = Z[k + 1]; b.poly(up([[I, yo(p), p], [I, yo(q), q], [X(q), yo(q), q], [X(p), yo(p), p]].filter((v, j) => !(j === 2 && k === 4) && !(j === 3 && k === 0 && !out))), floor); face(b, [[X(p) + sd * 0.012, p], [X(q) + sd * 0.012, q]], UNDER, (x, z) => yo(z), { mat: MAT.METAL, c: stripes[0] }, -sd); if (yo(p) + yo(q) > 2 * TOP) face(b, [[I, p], [I, q]], TOP, (x, z) => yo(z), { mat: MAT.METAL, c: stripes[0] }, sd); }
    b.poly(up([[I, UNDER, STOP], [I, UNDER, -STOP], [X(-END), UNDER, -END], [X(END), UNDER, END]]), { mat: MAT.METAL, c: UNDERSIDE, solid: false }); mark(b, Math.min(sd * 4.32, sd * 4.72), -END, Math.max(sd * 4.32, sd * 4.72), END, GOLD, PLAT + 0.014); b.edge([out ? 0 : -FOOT + 1, ...(out ? [] : [-END]), END, FOOT - 1].map((z) => [I, yo(z), z]), { kind: 'ledge' });
    const rail = (z0, z1) => railing(b, [z0, ...Z.filter((v) => v > z0 && v < z1), z1].map((z) => [X(z) - sd * 0.1, yo(z), z]), { c: stripes[0], h: 0.62, post: 4.5 });
    if (stair) { rail(-STOP, 4); rail(9.2, STOP); stairs(b, sd, stripes); } else rail(-STOP, STOP);
    // canopy
    for (const z of [-11, -4, 3.6, 11]) bar(b, [sd * 6.6, PLAT, z], [sd * 6.6, 10.7, z], 0.16, { c: STEEL }); for (let k = 0; k < 7; k++) { const z0 = -12.25 + k * 3.5, z1 = z0 + 3.5, S = { mat: MAT.METAL, c: stripes[k & 1], solid: false }, A = [sd * 4.5, 11.25], M = [sd * 6.3, 10.75], O = [sd * 7.5, 11.05]; for (const [p, q] of [[A, M], [M, O]]) { const V = [[p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0]]; b.poly(sd > 0 ? V : V.slice().reverse(), S); b.poly((sd > 0 ? V.slice().reverse() : V).map((v) => [v[0], v[1] - 0.05, v[2]]), { ...S, c: shade(S.c, 0.75) }); } }
    b.at(sd * 6.78, 9.0, -5, sd > 0 ? 90 : 270, () => b.sign({ text: s.name.toUpperCase(), w: 8, h: 1.15, style: { bg: i ? '#ff4f8b' : '#1f6f73', fg: '#fff3d8', border: '#fff3d8' }, both: true, glow: true, res: 0.8 })); b.glow({ p: [sd * 5.8, 10.5, 0], c: 0xffd9a0, r: 2, pool: 15 });
    b.at(sd * 6.35, PLAT, out ? 12 : -8, sd > 0 ? 90 : 270, () => bench(b, { len: 2.4, c: stripes[0], frame: STEEL }));
    if (out) {     // the run-up to the slide: a fence keeps you off the tracks, arrows and a sign say where it goes
      railing(b, [[-HW - 0.1, PLAT, -1], [-HW - 0.1, PLAT, -STOP]], { c: GOLD, h: 0.62, post: 4.5 }); for (const z of [-9, -14, -19]) b.at(-(HW + OUT) / 2, PLAT, z, 180, () => arrow(b, PAL.hotPink, 0.8, 0.03));
      for (const x of [-HW - 0.1, -OUT + 0.1]) bar(b, [x, PLAT, -STOP + 0.4], [x, PLAT + 3.4, -STOP + 0.4], 0.12, { c: STEEL }); b.at(-(HW + OUT) / 2, PLAT + 2.9, -STOP + 0.4, 0, () => b.sign({ text: 'EXPRESS EXIT', w: 2.6, h: 0.7, style: { bg: '#ff4f8b', fg: '#fff3d8', border: '#fff3d8' }, both: true, res: 0.8 }));
    }
  }
  if (i) b.lift({ p: [8.6, KERB, -4], r: 1.2, to: [5.5, PLAT, -12.5], yaw: 0, label: `Up to ${s.name}` }); else b.lift({ p: [-8.6, KERB, -4], r: 1.2, to: [-(HW + OUT) / 2, PLAT, -2], yaw: 180, label: `Up to ${s.name}` });
  // on the lip of the slide, where even a board nobody touches starts to roll
  if (!i) b.spawn({ id: 'lstation', name: 'Up on the L', p: [-(HW + OUT) / 2, PLAT - 0.01, -STOP - 0.4], yaw: 180, desc: 'Slide off the station, jump the bridge', icon: 'train', order: 17 });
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
