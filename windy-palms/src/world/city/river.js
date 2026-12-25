// The river cut: brick walls, two riverwalks at y -4.5 that meet at the basin, ramps, stairs, quarter pipes, inlets and barges.
//
// Everything here is placed by side (-1 north bank, 1 south bank), x, and d = metres out from the river wall (0) towards the water (11).
import { MAT, SURF, PAL } from '../materials.js';
import { track, transition, shade, mixCol } from '../kit.js';
import { bench } from '../props.js';
import { RIVER, XR } from '../layout.js';
import { sheet, spanCuts, span, minus, mark, markPoly, markWave, ribbon, arrow, bend, loft, patch, nose, disc, face, bar, railing, lantern, kerbWall } from './util.js';

const W = RIVER.walkW, Y = RIVER.walkY, BED = -8.2, WALL = 33, BASIN = 181, BOWL = 172, TR = 4.7;
export const LIP = 0.42;                                                             // low wall along the water: you slide along it, grind it or hop it, but you do not roll in by accident
const LOW = { R: 2.2, h: 1.5, from: 174.5 };                                           // the low quarter at the basin starts here
const SILL = 0.15, RISE = 4.5 / 26;                                                  // the wall drops to a sill beside the barges; two flights of thirteen steps each
export const zOf = (side, d) => side * (WALL - d);
/** The painted line down each walk, clear of everything solid. A rider who only pushes is eased along it from the lake to the basin. */
export const lineD = (x) => 6.7 + 0.55 * Math.sin(x / 17);
/** Local frame on a bank: +Z runs along x in direction dir, the origin sits d metres from the wall. */
export const lane = (b, side, x, dir, d, fn, y = Y) => b.at(x, y, zOf(side, d), dir > 0 ? 90 : 270, fn);
const wallSign = (side, dir) => -dir * side;                                         // which way the wall lies on local X

/** x: street end of the landing (six of them touch a bridge, so you can roll straight on to it), dir: way down, open: metres of landing without a parapet (all of it unless given), on: the guide runs straight on to this x before it joins the walk. */
export const RAMPS = [
  { side: -1, x: -273, dir: 1, c: PAL.hotPink }, { side: -1, x: -47, dir: -1, c: PAL.turquoise }, { side: -1, x: 47, dir: 1, c: PAL.mustard }, { side: -1, x: 168, dir: -1, c: PAL.tangerine },
  { side: 1, x: -193, dir: 1, c: PAL.tangerine }, { side: 1, x: 33, dir: -1, c: PAL.hotPink }, { side: 1, x: 47, dir: 1, c: PAL.turquoise, open: 5.5, on: 96 }, { side: 1, x: 168, dir: -1, c: PAL.mustard }];
const STAIRS = [{ side: -1, x: -131, dir: -1 }, { side: -1, x: 2, dir: 1 }, { side: 1, x: -211, dir: -1 }, { side: 1, x: -110, dir: 1 }];
/** Street-high quarters with a low one facing them at the water's edge: the walk runs through as a half-pipe. */
const TALL = [{ side: -1, x0: -191, x1: -173, c: PAL.turquoise }, { side: 1, x0: -270, x1: -252, c: PAL.cobalt }, { side: 1, x0: -71, x1: -52, c: PAL.tangerine }];
const SMALL = [{ side: -1, x0: -30, x1: -10, c: PAL.hotPink }];
const BANKS = [{ side: -1, x0: -226, x1: -208.5, c: PAL.mustard }, { side: -1, x0: 91, x1: 109, c: PAL.stuccoSky }, { side: 1, x0: -31, x1: -13, c: PAL.stuccoCoral }, { side: 1, x0: -145, x1: -128, c: PAL.lime }];
/**
 * Water to jump, with a kicker on both sides, d0..d1 metres out from the wall. The short one lies across the walk and clears on pushing
 * speed. The long one lies at the foot of a ramp off Gravity Ave, straight ahead, with a dry way round beside it.
 */
export const INLETS = [{ side: -1, x0: -103.6, x1: -100.4, d0: 4.6, d1: W, name: 'Inlet Outlet', pts: 300, h: 0.5, angle: 30 }, { side: 1, x0: 87.2, x1: 92.4, d0: 0, d1: 4.6, name: 'The Long Drink', pts: 700, h: 0.65, angle: 30, slope: 1.9 }];
const BARGES = [[-1, -23, 17], [1, 52, 76]];
/** Stretches by the wall that end at something tall, as [side, from, to]: the line is offered in good time. */
const BLIND = [[1, -209, -198], [1, -127, -114], [1, -34, -46], [-1, -300, -280], [-1, -207, -195], [-1, -46, -34], [-1, -9, -1], [-1, 1, -7], [-1, -31, -43], [-1, -106, -122]];
for (const i of INLETS) { const a = i.angle * Math.PI / 180; i.run = i.h / (1 - Math.cos(a)) * Math.sin(a); }   // length of its kickers
const PLATE = 13, INNER = 4.6;
const ACROSS = INLETS.filter((i) => i.d1 === W);                                     // these cut the quay lip and the painted line
const KERB_UP = 0.2;                                                                 // the rim on the water side of a ramp is low enough to roll over: drifting off is a drop, not a slam
const LANDING = 12, STAIR_LANDING = 8, FLIGHT = 13 * 0.32, MID = 7.5, STAIR_RUN = STAIR_LANDING + 2 * FLIGHT + MID;
/** Side view of a ramp from the street end. It stops at 2 degrees, not level, so that the last strip does not lie in the floor. */
const RAMP = (() => { const a = 12 * Math.PI / 180, e = 2 * Math.PI / 180; return track(0, 0, 0).line(LANDING).arc(-12, 12).lineToY(Y + 0.008 + 14 * (Math.cos(e) - Math.cos(a)) + 0.25 * Math.sin(e)).arc(-2, 14).line(0.25).pts; })(), RAMP_RUN = RAMP.at(-1)[0];

export function buildRiver(b) {
  for (const side of [-1, 1]) bank(b, side);
  basin(b);
  for (const r of RAMPS) ramp(b, r); for (const s of STAIRS) stairs(b, s);
  for (const q of TALL) b.at((q.x0 + q.x1) / 2, Y, q.side * (WALL - transition(TR, 4.5).at(-1).d), q.side < 0 ? 180 : 0, () => b.quarter({ w: q.x1 - q.x0, R: TR, h: 4.5, deck: 0, back: false, style: { c: q.c, mat: MAT.PAINT } }));
  for (const q of TALL) lowQuarter(b, [[q.x0 - 6, 0], [q.x0 - 3.5, LIP / LOW.h], [q.x0, 1], [q.x1, 1], [q.x1 + 3.5, LIP / LOW.h], [q.x1 + 6, 0]].map(([x, f]) => [x, zOf(q.side, W), 0, q.side, f]), PAL.stuccoCream);
  for (const q of SMALL) { const d = transition(2.6, 2).at(-1).d + 1.2; b.at((q.x0 + q.x1) / 2, Y, zOf(q.side, d), q.side < 0 ? 180 : 0, () => b.quarter({ w: q.x1 - q.x0, R: 2.6, h: 2, deck: 1.2, back: false, style: { c: q.c, mat: MAT.PAINT }, deckStyle: { c: PAL.concrete, mat: MAT.CONCRETE } })); }
  for (const q of BANKS) wedge(b, q);
  for (const i of INLETS) inlet(b, i);
  furniture(b); partyBarge(b); pancakeBarge(b); flow(b); for (const r of RAMPS) merge(b, r);
  // on the crest of a ramp off Gravity Ave: let go and it still rolls you down and over the water, push and you get the big wall as well
  b.spawn({ id: 'riverwalk', name: 'The Riverwalk', p: [60, -0.04, zOf(1, 2.2)], yaw: 90, desc: 'Down the ramp, over the drink, up the wall', icon: 'water', order: 16 });
  b.zone({ name: 'The Riverwalk', sub: 'Mind the wet bit', box: [-303, -7, -33, BASIN, -1, 33] }); b.zone({ name: 'The Riverwalk', sub: 'Mind the wet bit', box: [47, -2, 28, 66, 3, 33] }); b.zone({ name: 'The Basin', sub: 'Where the river gives up', box: [BASIN, -7, -33, 193, 1, 33] });
}

/** Soft guide lines: along each walk, round from the foot of every ramp and stair, and away from the ends you cannot see past. */
function flow(b) {
  for (const side of [-1, 1]) {
    const at = (P) => P.map(([x, d]) => [x, Y + 0.1, zOf(side, d)]), to = (x0, d0, x1) => at(bend(x0, d0, x1, lineD(x1)));
    b.guide(at(span(RIVER.x0 - 90, 168, 5.5).map((x) => [x, x < RIVER.x0 ? 5.6 : lineD(x)])), { r: 1.9, k: 0.4, h: 1.6 });
    for (const { x, dir, run, d, on } of [...onSide(RAMPS, side).map((r) => ({ ...r, run: RAMP_RUN, d: 2.2 })), ...onSide(STAIRS, side).map((r) => ({ ...r, run: STAIR_RUN, d: 2.5 }))]) b.guide([...(d > 2.3 ? [] : RAMP.filter((p) => p[0] > 2 && p[0] < run - 1).map((p) => [x + dir * p[0], p[1], zOf(side, d)])), ...to(on || x + dir * (run - 0.5), d, on ? on + 18 : x + dir * (run + (d > 2.3 ? 14 : 18)))], { r: 2.6, k: 1, h: 1.6 });
    b.guide(to(191, 8.6, 166), { r: 2.6, k: 0.9, h: 1.6 });                             // coming back off the big wall: along the walk, past the end of the low quarter
    for (const [, x0, x1] of BLIND.filter((q) => q[0] === side)) b.guide(to(x0, 2.2, x1), { r: 2.4, k: 0.8, h: 1.6 });
  }
}
/** Where a ramp comes up level with a bridge, a painted bend carries you round on to it and not across into the far side. */
function merge(b, { side, x, dir, c }) {
  const X = XR.find((v) => Math.abs(x - v - dir * 7) < 0.1); if (X === undefined || RAMPS.some((r) => r.side === side && r.x === X - dir * 7)) return;
  const R = 6.5, z = zOf(side, 2.2), arc = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI / 2; return [x - dir * R * Math.sin(a), z - side * R * (1 - Math.cos(a))]; }), P = [[x + dir * 7, z], ...arc, [x - dir * R, z - side * (R + 9)]];
  b.guide(P.map((p) => [p[0], 0, p[1]]), { r: 2.8, k: 1, h: 1.5 }); ribbon(b, P.slice(1, -1), 0.5, c, 0.03, dir * side * 0.3); ribbon(b, P.slice(1, -1), 0.22, PAL.white, 0.03, -dir * side * 0.2);
  b.at(x - dir * R, 0, z - side * (R + 2), side > 0 ? 180 : 0, () => arrow(b, c, 1, 0.03));
}

/**
 * Low vertical quarter along the water, facing a street-high one: whoever drops off the big wall is sent up again and not into the river.
 * rows: [x, z, dx, dz, f] is a point of its lip, the way it faces and its size from 0 to 1. The ends shrink evenly, so they stay as steep as the rest
 * and turn riders back instead of throwing them over, down to the quay lip and then into the floor.
 */
function lowQuarter(b, rows, c) {
  const T = transition(LOW.R, LOW.h), run = T.at(-1).d, top = rows.filter((r) => r[4]); loft(b, rows.map(([x, z, dx, dz, f]) => T.map((q) => [x + dx * (run - q.d) * f, Y + Math.max(q.y * f, 0.008), z + dz * (run - q.d) * f])), { mat: MAT.PAINT, c }, [0, 1, 0]);
  b.coping(top.map(([x, z, , , f]) => [x, Y + LOW.h * f, z]), top.map((r) => [r[2], r[3]]));
  const S = b._s({ mat: MAT.PAINT, c: PAL.white }); top.slice(1).forEach((q, i) => { const p = top[i], V = (r, y) => b.vert(r[0], y, r[1], -r[2], 0, -r[3], r[0] + r[1], y, S), v = [V(p, Y), V(q, Y), V(q, Y + LOW.h * q[4]), V(p, Y + LOW.h * p[4])]; b.tri(v[0], v[1], v[2], S); b.tri(v[0], v[2], v[3], S); });
}

/** Bank against the wall with sloping ends, so a rider coming fast along the wall goes over it and not into it. */
function wedge(b, { side, x0, x1, c }) {
  b.at((x0 + x1) / 2, Y, zOf(side, 4), side < 0 ? 180 : 0, () => {
    const w = (x1 - x0) / 2, h = 1.6, e = 3.4, st = { c, mat: MAT.PAINT }, top = { c: PAL.white, mat: MAT.PAINT }, F = [[-w, 0, 0], [w, 0, 0], [w - e, h, 3], [-w + e, h, 3]], B = [[-w, 0, 4], [w, 0, 4], [w - e, h, 4], [-w + e, h, 4]];
    b.quad(F[1], F[0], F[3], F[2], st); b.quad(F[3], B[3], B[2], F[2], top); b.quad(F[0], B[0], B[3], F[3], { ...st, c: shade(c, 0.88) }); b.quad(B[1], F[1], F[2], B[2], { ...st, c: shade(c, 0.88) }); b.edge([F[3], F[2]], { kind: 'ledge' });
  });
}

const onSide = (list, side) => list.filter((q) => q.side === side);
/** Stretches of the street edge without a parapet: landings, stairs and full-height quarters. */
const openings = (side) => [...onSide(RAMPS, side).map((r) => [r.x, r.x + r.dir * (r.open || LANDING - 0.4)]), ...onSide(STAIRS, side).map((r) => [r.x, r.x + r.dir * (STAIR_LANDING - 0.4)]), ...onSide(TALL, side).map((q) => [q.x0, q.x1])].map(([p, q]) => [Math.min(p, q), Math.max(p, q)]);

function bank(b, side) {
  const cut = onSide(INLETS, side), xs = spanCuts(RIVER.x0, RIVER.x1, 11, [BASIN, BOWL, ...XR.flatMap((x) => [x - 7, x + 7]), ...cut.flatMap((i) => [i.x0, i.x1])]), D = [0, INNER, 8.7, W], Z = D.map((d) => zOf(side, d)).sort((p, q) => p - q);
  const tones = [PAL.concreteWarm, PAL.concrete, mixCol(PAL.stuccoCoral, PAL.concreteWarm, 0.55)], alt = shade(tones[2], 0.88);
  sheet(b, xs, Z, Y, { mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { color: (i, j) => { const k = side < 0 ? j : 2 - j; return k === 2 && i & 1 ? alt : tones[k]; }, skip: (x0, z0, x1, z1) => { const m = (x0 + x1) / 2, d = WALL - Math.abs(z0 + z1) / 2; return cut.some((i) => m > i.x0 && m < i.x1 && d > i.d0 && d < i.d1); } });
  const holes = onSide(ACROSS, side).map((i) => [i.x0, i.x1]), stone = { mat: MAT.CONCRETE, c: PAL.concreteDark, surf: SURF.CONCRETE }, zw = zOf(side, W + 0.03);            // the quay face stands just inside the water, so sliding down it is a splash
  // quay face, curb lip along the water, ribbon of paint
  const moor = BARGES.filter((g) => g[0] === side).map((g) => [g[1], g[2]]), ends = [LOW.from, ...onSide(TALL, side).flatMap((t) => [t.x0 - 3.5, t.x1 + 3.5])];
  for (const [p, q] of minus(RIVER.x0, BASIN, [...holes, ...onSide(TALL, side).map((t) => [t.x0 - 3.5, t.x1 + 3.5]), [LOW.from, BASIN]])) for (const [u, v, h] of [...minus(p, q, moor).map((r) => [...r, LIP]), ...moor.filter((r) => r[0] >= p && r[1] <= q).map((r) => [...r, SILL])]) {
    // where a low quarter shrinks into the lip, the lip starts with a slope: no square end for anyone rolling along the quarter
    const tail = h === LIP ? ends.map((q) => (Math.abs(q - u) < 0.01 ? 0 : Math.abs(q - v) < 0.01 ? 1 : -1)) : [], p0 = tail.includes(0) ? u + 1.2 : u, p1 = tail.includes(1) ? v - 1.2 : v, zi = zw + side * 0.41, white = { mat: MAT.CONCRETE, c: PAL.white };
    b.box(p0, Y, Math.min(zw, zi), p1, Y + h, Math.max(zw, zi), white, { faces: h === SILL ? (side < 0 ? 'zY' : 'ZY') : (p0 > u ? '' : 'x') + (p1 < v ? '' : 'X') + (side < 0 ? 'zY' : 'ZY') }); b.edge(span(p0, p1, 24).map((x) => [x, Y + h, zOf(side, W - 0.2)]), { kind: h === SILL ? 'curb' : 'ledge' });
    for (const [x, e] of [[p0, u], [p1, v]]) if (x !== e) { patch(b, [[e, Y + 0.008, zw], [e, Y + 0.008, zi], [x, Y + h, zi], [x, Y + h, zw]], white, [0, 1, 0]); patch(b, [[e, Y, zi], [x, Y, zi], [x, Y + h, zi]], white, [0, 0, side]); }
  }
  for (const [p, q] of minus(RIVER.x0, BASIN, holes)) for (const [u, v, h] of [...minus(p, q, moor).map((r) => [...r, LIP]), ...moor.filter((r) => r[0] >= p && r[1] <= q).map((r) => [...r, SILL])]) face(b, span(u, v, 24).map((x) => [x, zw]), BED, Y + h, stone, -side);
  for (const [p, q] of minus(RIVER.x0, BASIN, onSide(ACROSS, side).map((i) => [i.x0 - i.run - PLATE, i.x1 + i.run + PLATE]))) [[PAL.turquoise, -0.42], [PAL.white, 0], [PAL.hotPink, 0.42]].forEach(([c, o]) => b.at(0, 0, 0, 90, () => markWave(b, p, q, 9, (x) => -zOf(side, lineD(x) + o), 0.42, c, Y + 0.012)));
  // river wall, with a stone cap at street level
  const X = (p, q) => span(p, q, 13).map((x) => [x, side * WALL]);
  for (const [p, q] of minus(RIVER.x0, BOWL, onSide(TALL, side).map((t) => [t.x0, t.x1]))) { const k = spanCuts(p, q, 500, XR.flatMap((x) => [x - 7, x + 7])); for (const [u, v] of k.slice(1).map((e, i) => [k[i], e])) {
    const under = XR.some((x) => Math.abs((u + v) / 2 - x) < 7), n = XR.findIndex((x) => x > (u + v) / 2); face(b, X(u, v), Y, -0.45, { mat: MAT.BRICK, surf: SURF.CONCRETE, c: under ? PAL.brickDark : [PAL.brickTan, PAL.brickRed, PAL.brickBrown][(n + (side > 0 ? 1 : 0)) % 3] }, -side); face(b, X(u, v), -0.45, 0, { mat: MAT.CONCRETE, c: PAL.concrete }, -side);
    if (!under) arcade(b, side, u, v);
  } }
  for (let i = 0; i < XR.length; i++) {
    const p = i ? XR[i - 1] + 6.76 : RIVER.x0, q = XR[i] - 6.76; if (p > BOWL) break;            // right up against the sides of the bridges: no slot to roll through
    for (const [u, v] of minus(p, Math.min(q, BOWL), [...openings(side), [-300.2, -293.8]])) if (v - u > 1) parapet(b, side, u, v);
  }
}
function parapet(b, side, p, q) { b.at(0, 0, side * (WALL + 0.18), 90, () => kerbWall(b, -0.18, 0.18, p, q, 0.5, { style: { mat: MAT.CONCRETE, c: PAL.concreteWarm }, grind: 'xX', nose: 1.2 })); }
/** Painted blind arches: the colours run through the palette as you roll past. */
function arcade(b, side, u, v) {
  const n = Math.floor((v - u) / 6); for (let i = 0; i < n; i++) { const x = u + (v - u) * (i + 0.5) / n; blindArch(b, side, x, 3.75, Math.abs(Math.round(x / 6))); }
}
const HUES = [PAL.turquoise, PAL.cobalt, PAL.plum, PAL.hotPink, PAL.tangerine, PAL.mustard, PAL.lime];
export function blindArch(b, side, x, h, k) {
  const arch = (w, H, z, c) => { const r = w / 2, P = [[-r, 0.1], [r, 0.1]]; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI; P.push([Math.cos(a) * r, H - r + Math.sin(a) * r]); } b.poly(P.map(([q, y]) => [q, y, z]), { c, mat: MAT.CONCRETE, solid: false }); };
  b.at(x, Y, side * WALL, side < 0 ? 0 : 180, () => { arch(Math.min(3.7, h), h, 0.015, PAL.stuccoCream); arch(Math.min(3.7, h) - 0.6, h - 0.35, 0.03, mixCol(HUES[k % 7], PAL.brickDark, 0.18)); });
}

function ramp(b, { side, x, dir, c, open }) {
  const s = wallSign(side, dir), T = RAMP, rx = -s * 2.4, end = [RAMP_RUN + 1.2, Y + 0.02, 0.29, 0.957];
  lane(b, side, x, dir, 2.2, () => {
    b.profile(-2.2, 2.2, T, { base: Y, style: { mat: MAT.PAINT, c }, sideStyle: { mat: MAT.BRICK, surf: SURF.CONCRETE, c: PAL.brickBrown } });
    b.profile(rx - 0.2, rx + 0.2, [...T.map((p) => [p[0], p[1] + KERB_UP, p[2], p[3]]), end], { base: Y, style: { mat: MAT.CONCRETE, c: PAL.white }, sideStyle: { mat: MAT.CONCRETE, c: PAL.concreteWarm }, grind: 'xX' });
    const g = Math.tan(Math.PI / 15), P = (px, pz) => [px, 0.27 - (pz - LANDING) * g + 0.016, pz];                  // chevrons on the straight part
    for (let k = 0; k < 4; k++) for (const q of [-1, 1]) { const z = LANDING + 5 + k * 4, V = [P(0, z), P(0, z + 0.6), P(q, z - 0.3), P(q, z - 0.9)]; b.poly(q > 0 ? V : V.reverse(), { c: PAL.white, mat: MAT.LANE, solid: false, detail: true }); }
    mark(b, -2.2, 0.15, 2.2, 0.45, PAL.white, 0.014);
    if (open) {     // the wall side curls up like a bob run, so a wobbly start is steered back instead of stopped
      const Q = [[open, 0, 0, 1], [open + 2.5, 0, 0, 1], [open + 5, 0, 0, 1], ...T.filter((p) => p[0] > open + 5.5)], n = Q.length - 1, C = [[1.15, 0], [0.62, 0.17], [0.22, 0.55], [0.02, 1.05]], f = (i) => Math.min(1, i / 3, (n - i) / 3);
      loft(b, Q.map((q, i) => C.map((k) => [s * (2.2 - k[0]), q[1] + 0.012 + k[1] * f(i), q[0]])), { mat: MAT.PAINT, c: PAL.stuccoCream }, [-s * 0.5, 1, 0]);
    }
  }, 0);
}
function stairs(b, { side, x, dir }) {
  const st = { mat: MAT.CONCRETE, c: PAL.concreteWarm }, hub = { mat: MAT.CONCRETE, c: PAL.stuccoCoral }, brick = { mat: MAT.BRICK, surf: SURF.CONCRETE, c: PAL.brickTan }, top = { mat: MAT.CONCRETE, c: PAL.concreteWarm, surf: SURF.CONCRETE };
  lane(b, side, x, dir, 2.5, () => {
    b.box(-2.5, 0, 0, 2.5, 4.5, STAIR_LANDING, brick, { top }); b.box(-2.5, 0, STAIR_LANDING, 2.5, 2.25, STAIR_LANDING + FLIGHT + MID, brick, { top });
    const flight = (y, z) => b.at(0, y, z, () => b.stairs({ w: 4, n: 13, rise: RISE, rails: [0], hubba: true, style: st, hubbaStyle: hub })); flight(2.25, STAIR_LANDING); flight(0, STAIR_LANDING + FLIGHT + MID);
    for (const [y, z] of [[4.5, STAIR_LANDING], [2.25, STAIR_LANDING + FLIGHT + MID]]) mark(b, -2, z - 0.4, 2, z - 0.05, PAL.mustard, y + 0.014);
    // both boxes stop just short of the edge: rolling down the steps leaves the ground at the edge or after it, a real jump before it
    b.gap({ name: 'Lucky Thirteen', pts: 400, a: [-2.5, 4, 0, 2.5, 7, STAIR_LANDING - 0.02], b: [-2.5, 1.9, STAIR_LANDING + 3.4, 2.5, 2.9, STAIR_LANDING + FLIGHT + MID + 0.4] });
    b.gap({ name: 'Unlucky Thirteen', pts: 400, a: [-2.5, 2, STAIR_LANDING + 2, 2.5, 5, STAIR_LANDING + FLIGHT + MID - 0.02], b: [-3, -0.3, STAIR_LANDING + 2 * FLIGHT + MID - 1, 4, 0.7, STAIR_LANDING + 2 * FLIGHT + MID + 14] });
  });
}
function inlet(b, { side, x0, x1, d0, d1, name, pts, h, angle, run, slope }) {
  const zi = zOf(side, d0), zo = zOf(side, d1), z0 = Math.min(zi, zo), z1 = Math.max(zi, zo), st = { mat: MAT.CONCRETE, c: PAL.concreteDark }, in0 = d0 + (d0 ? 0 : 0.1), in1 = d1 === W ? W - 0.4 : d1 - 0.1, wide = in1 - in0;
  face(b, [[x0, z0], [x0, z1]], BED, Y, st, -1); face(b, [[x1, z0], [x1, z1]], BED, Y, st, 1); face(b, [[x0, zi], [x1, zi]], BED, Y, st, -side); if (d1 < W) face(b, [[x0, zo], [x1, zo]], BED, Y, st, side);
  b.waters.push({ x0: x0 - 0.03, x1: x1 + 0.03, z0: z0 - 0.03, z1: z1 + 0.03, y: -6 });
  // each kicker is also the way down for whoever comes over from the other side
  for (const [x, dir] of [[x0, 1], [x1, -1]]) lane(b, side, x - dir * run, dir, (in0 + in1) / 2, () => {
    b.kicker({ w: wide, h, angle, back: !slope, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.PAINT, c: PAL.white } }); if (!slope || dir < 0) booster(b, wide, PLATE);
    if (slope) b.at(0, 0, run, 0, () => { // the far bank slopes: come up short and you still ride out over the top
      const w = wide / 2, t = slope * h / (h + 1.7), q = { mat: MAT.PAINT, c: PAL.white }; patch(b, [[-w, h, 0], [w, h, 0], [w, -1.7, slope], [-w, -1.7, slope]], { mat: MAT.PAINT, c: PAL.mustard }); for (const m of [-1, 1]) patch(b, [[m * w, 0, 0], [m * w, h, 0], [m * w, 0, t]], q, [m, 0, 0]);
      for (const k of [0.25, 0.95]) for (const m of [-1, 1]) { const P = (x, u) => [x, h - u * (h + 1.7) / slope + 0.02, u]; patch(b, [P(0, k), P(m * 1.4, k + 0.55), P(m * 1.4, k + 0.2), P(0, k - 0.2)], { mat: MAT.LANE, solid: false, detail: true, c: PAL.hotPink }); }
    });
    if (slope && dir > 0) { for (const q of [-1, 1]) bar(b, [q * 2.4, 0, run - 0.6], [q * 2.4, 4.4, run - 0.6], 0.14, { c: PAL.white }); b.at(0, 3.9, run - 0.6, 180, () => b.sign({ text: name.toUpperCase(), w: 4.8, h: 1, style: { bg: '#1f6f73', fg: '#ffe3a6', border: '#ffe3a6' }, both: true, res: 0.7 })); }
  });
  const g = [Y - 0.3, Y + 3], A = [x0 - 6, g[0], z0 - 0.4, x0 + 0.8, g[1], z1 + 0.4], C = [x1 - 0.8, g[0], z0 - 0.4, x1 + 14, g[1], z1 + 0.4], A2 = [x0 - 14, g[0], z0 - 0.4, x0 + 0.8, g[1], z1 + 0.4], C2 = [x1 - 0.8, g[0], z0 - 0.4, x1 + 6, g[1], z1 + 0.4];
  b.gap({ name, pts, a: A, b: C }); b.gap({ name, pts, a: C2, b: A2 });
}

/**
 * Slick steel run-up laid on the ground in front of a jump, ending at the origin: it hurries you along by itself, and nobody is stood up on
 * it again after a splash, so a second try always has the whole plate to gather speed.
 */
function booster(b, w, len) {
  b.quad([-w / 2, 0.015, 0], [w / 2, 0.015, 0], [w / 2, 0.015, -len], [-w / 2, 0.015, -len], { mat: MAT.PAINT, surf: SURF.NORIDE, c: PAL.turquoise });
  for (let k = 0; k < 4; k++) b.at(0, 0, -1.8 - k * (len - 2.6) / 3, 0, () => arrow(b, k & 1 ? PAL.white : PAL.hotPink, 1.3, 0.032));
}

/** East end: the quay turns the corner and the wall becomes one long quarter pipe with street-level coping. */
function basin(b) {
  const path = [], put = (x, z, nx, nz) => path.push([x, z, nx, nz]), T = transition(TR, 4.5), n = T.length - 1, r = 8, cx = 193 - r, cz = WALL - r;
  for (const x of span(BOWL, cx, 6.5)) put(x, -WALL, 0, 1); for (let i = 1; i <= 11; i++) { const a = i / 11 * Math.PI / 2; put(cx + r * Math.sin(a), -cz - r * Math.cos(a), -Math.sin(a), Math.cos(a)); }
  for (const z of span(-cz, cz, 6.3).slice(1)) put(193, z, -1, 0); for (let i = 1; i <= 11; i++) { const a = i / 11 * Math.PI / 2; put(cx + r * Math.cos(a), cz + r * Math.sin(a), -Math.cos(a), -Math.sin(a)); } for (const x of span(cx, BOWL, 6.5).slice(1)) put(x, WALL, 0, -1);
  const run = T[n].d, m = path.length - 1, arc = [0]; T.forEach((p, i) => { if (i) arc.push(arc[i - 1] + Math.hypot(p.d - T[i - 1].d, p.y - T[i - 1].y)); }); const along = [0]; path.forEach((p, i) => { if (i) along.push(along[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])); });
  const fn = (u, v) => { const p = path[Math.round(u * m)], t = T[Math.round(v * n)], k = run - t.d; return [p[0] + p[2] * k, Y + Math.max(t.y, 0.008), p[1] + p[3] * k, -p[2] * t.nd, t.ny, -p[3] * t.nd]; }, uv = (u, v) => [along[Math.round(u * m)], arc[Math.round(v * n)]];
  const k0 = Math.round(n * 0.36), k1 = Math.round(n * 0.55), k2 = Math.round(n * 0.73);                       // painted in bands like a sunset, foot to lip
  for (const [p, q, c] of [[0, k0, PAL.turquoise], [k0, k1, PAL.cobalt], [k1, k2, PAL.hotPink], [k2, n, PAL.mustard]]) b.grid(m, q - p, (u, v) => fn(u, (p + v * (q - p)) / n), { mat: MAT.PAINT, c }, { uv: (u, v) => uv(u, (p + v * (q - p)) / n) });
  b.coping(path.map((p) => [p[0], 0, p[1]]), path.map((p) => [p[2], p[3]]));
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const P = [T[i], T[i + 1]].map((t) => [BOWL, Y + t.y, s * (WALL - run + t.d)]), q = [[BOWL, Y, P[0][2]], [BOWL, Y, P[1][2]], P[1], P[0]], S = b._s({ mat: MAT.PAINT, c: shade(PAL.turquoise, 0.75) }), v = q.map((p) => b.vert(...p, -1, 0, 0, p[2], p[1], S)); b.tri(v[0], v[1], v[2], S); b.tri(v[0], v[2], v[3], S); }
    const a = path.filter((p) => p[0] >= cx - 1e-6 && Math.sign(p[1]) === s && Math.abs(p[1]) >= cz - 1e-6).map((p) => [p[0], p[1]]); b.deck([...a, [193, s * WALL]], [], 0, { mat: MAT.TILE, surf: SURF.CONCRETE, c: PAL.hotPink }); }
  // floor over the end of the water, its lip, and a wind rose painted on it
  sheet(b, [BASIN, 187, 193], span(-22, 22, 11), Y, { mat: MAT.CONCRETE, c: PAL.concrete }); face(b, [[BASIN, -22], [BASIN, 0], [BASIN, 22]], BED, Y, { mat: MAT.CONCRETE, c: PAL.concreteDark }, 1);
  const half = [[LOW.from - 2.5, 0], [LOW.from, LIP / LOW.h], [LOW.from + 3.5, 1]].map(([x, f]) => [x, 22, 0, 1, f]).concat([0, 30, 60, 90].map((a) => [BASIN, 22, Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180), 1]));
  lowQuarter(b, [...half.map(([x, z, p, q, f]) => [x, -z, p, -q, f]), ...half.slice().reverse()], PAL.turquoise);
  b.at(185.6, Y, 0, 0, () => { markPoly(b, disc(2.6, 20), PAL.white, 0.012); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i & 1 ? 1.6 : 2.45; for (const q of [-1, 1]) markPoly(b, [[0, 0], [Math.sin(a + q * 0.39) * 0.65, Math.cos(a + q * 0.39) * 0.65], [Math.sin(a) * L, Math.cos(a) * L]], q > 0 ? PAL.hotPink : PAL.plum, 0.024); } });
  for (const z of [-16, 16]) b.at(BASIN - 0.4, Y, z, 90, () => lantern(b, { c: PAL.plum, pool: 14, base: -3 }));
}

function furniture(b) {
  // ledges, pads and rails stand between the painted line and the water, with sloping ends: a rider who drifts into one ends up on top of it
  const con = (c) => ({ mat: MAT.CONCRETE, c }), ply = (c) => ({ mat: MAT.PAINT, c }), box = (side, x, len, w, h, style) => lane(b, side, x, 1, w > 1 ? 9.3 : 9.45, () => { const n = h * 2.8; b.at(0, 0, n, 0, () => b.ledge({ w, h, len: len - 2 * n, style })); nose(b, w, h, n, style); b.at(0, 0, len, 180, () => nose(b, w, h, n, style)); });
  for (const [side, x, c] of [[-1, -236.5, con(PAL.stuccoButter)], [-1, -76, con(PAL.stuccoMint)], [-1, 141, con(PAL.stuccoPink)], [1, -52, con(PAL.stuccoSky)], [1, 141, con(PAL.stuccoCoral)]]) box(side, x, 15, 0.8, 0.42, c);
  for (const [side, x, c] of [[-1, -158.5, ply(PAL.tangerine)], [-1, 63, ply(PAL.hotPink)], [1, -232, ply(PAL.mustard)], [1, 7, ply(PAL.lime)]]) box(side, x, 12, 1.6, 0.28, c);
  for (const [side, x, c] of [[-1, -148, PAL.hotPink], [1, -98, PAL.turquoise], [1, -176, PAL.mustard], [-1, 116, PAL.turquoise]]) lane(b, side, x, 1, 9.3, () => b.rail([[0, 0.5, 0], [0, 0.5, 8]], { c, square: true, r: 0.04, posts: 3.5 }));
  const skip = (side, x) => TALL.some((q) => q.side === side && x > q.x0 - 1 && x < q.x1 + 1) || ACROSS.some((i) => i.side === side && x > i.x0 - i.run - 6 && x < i.x1 + i.run + 6) || (side < 0 && x > -24 && x < 18) || (side > 0 && x > 50 && x < 78);
  XR.slice(0, 6).forEach((c, i) => { for (const side of [-1, 1]) for (const o of [18, 40, 62]) { const x = c + o; if (!skip(side, x) && x < BASIN) lane(b, side, x, 1, W + 0.4, () => lantern(b, { h: 4.2, base: -3, c: i & 1 ? PAL.plum : PAL.steelGreen, light: (o === 40) === (side < 0) ? 0xffc987 : 0xffb0a0 })); if (o === 40 && x < 150 && !skip(side, x + 4) && !TALL.some((q) => q.side === side && x + 4 > q.x0 - 9 && x + 4 < q.x1 + 9)) lane(b, side, x + 4, side > 0 ? 1 : -1, 9.9, () => b.at(0, 0, 0, 90, () => bench(b, { c: PAL.woodPly }))); } });
  b.at(-150, Y + 1.5, -WALL + 0.05, 180, () => b.sign({ text: 'THE RIVERWALK', w: 9, h: 1.6, style: { bg: '#1f6f73', fg: '#ffe3a6', border: '#ffe3a6' }, back: false, res: 0.8 }));
  b.at(-20, Y + 2.2, WALL - 0.05, 0, () => b.sign({ text: 'NO DIVING\nNO FISHING\nYES SKATING', w: 5, h: 2.1, style: { bg: '#f6f1e6', fg: '#a8443a', border: '#a8443a' }, back: false, res: 0.5 }));
}

/** Flat hull tied up against the quay, its deck level with the sill so you can roll straight on. */
function hull(b, x0, x1, z0, z1, c, top) {
  const y = Y + SILL; b.box(x0, y - 0.35, z0, x1, y, z1, { mat: MAT.METAL, c: PAL.white }, { top }); b.box(x0 + 0.02, -7, z0 + 0.02, x1 - 0.02, y - 0.35, z1 - 0.02, { mat: MAT.METAL, c });
  return y;
}
function partyBarge(b) {
  const x0 = -23, x1 = 17, z0 = -22, z1 = -14, y = hull(b, x0, x1, z0, z1, PAL.bridgeRed, { mat: MAT.WOOD, c: PAL.woodPly });
  b.at(0, y, 0, 0, () => {
    railing(b, [[x0 + 0.1, 0, z1 - 0.1], [x1 - 0.1, 0, z1 - 0.1]], { c: PAL.turquoise });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) mark(b, -8 + i * 1.5, -20.6 + j * 1.5, -6.5 + i * 1.5, -19.1 + j * 1.5, (i + j) & 1 ? PAL.hotPink : [PAL.mustard, PAL.turquoise][(i >> 1) & 1], 0.014, { mat: MAT.PAINT });
    for (const x of [-10, 2.5]) for (const z of [-21.4, -14.5]) { b.cyl(x, 0, z, 0.09, 3.4, 0.09, 6, { c: PAL.white, mat: MAT.METAL, solid: false }); b.box(x - 0.1, 0, z - 0.1, x + 0.1, 2.4, z + 0.1, { vis: false, surf: SURF.NORIDE }, { faces: 'xXzZ' }); }
    const N = 14; for (let i = 0; i < N; i++) { const a = -10.8 + 14.1 * i / N, c = -10.8 + 14.1 * (i + 1) / N, S = { c: i & 1 ? PAL.white : PAL.hotPink, mat: MAT.PLAIN, solid: false }; b.grid(1, 6, (u, v) => { const t = v * 2 - 1; return [a + (c - a) * u, 3.4 + (1 - t * t) * 1.1, -17.95 + t * 4.1]; }, S); b.grid(1, 3, (u, v) => { const t = v * 2 - 1; return [a + (c - a) * u, 3.38 + (1 - t * t) * 1.05, -17.95 + t * 4.1]; }, { ...S, c: shade(S.c, 0.7) }, { up: [0, -1, 0] }); }
    b.at(-3.75, 3.3, -17.95, () => b.grid(10, 7, (u, v) => { const p = u * Math.PI * 2, t = v * Math.PI, n = [Math.sin(t) * Math.sin(p), Math.cos(t), Math.sin(t) * Math.cos(p)]; return [n[0] * 0.6, n[1] * 0.6, n[2] * 0.6, ...n]; }, { mat: MAT.CHROME, c: 0xffffff, solid: false }, { closeU: true })); b.glow({ p: [-3.75, 2.6, -17.95], c: PAL.hotPink, r: 2.4, pool: 13 });
    for (const x of [-13.4, 4.2]) { b.box(x, 0, -15.8, x + 1.3, 2.3, -14.5, { c: PAL.ink, mat: MAT.METAL, surf: SURF.NORIDE }); for (const yy of [0.65, 1.65]) b.at(x + 0.65, yy, -15.82, 180, () => b.poly(disc(0.42, 12).map(([p, q]) => [p, q, 0]).reverse(), { c: PAL.steel, mat: MAT.PLAIN, solid: false, detail: true })); }
    b.at(x1, 0, (z0 + z1) / 2, 0, () => { const L = transition(2, 1.1).at(-1).d; b.at(-L - 0.9, 0, 0, 90, () => b.quarter({ w: 7.6, R: 2, h: 1.1, deck: 0.9, style: { c: PAL.turquoise, mat: MAT.PAINT } })); });
    b.at(-18.5, 0, -18, 90, () => b.ledge({ w: 0.8, h: 0.42, len: 5, style: { c: PAL.mustard, mat: MAT.PAINT } }));
    b.at(8, -0.02, z1 + 0.04, 0, () => b.at(0, -1.7, 0, 180, () => b.sign({ text: 'BARGE RIGHT IN', w: 10, h: 1.15, style: { bg: '#a8443a', fg: '#f6f1e6', font: 'block' }, back: false, res: 0.6 })));
  });
}
function pancakeBarge(b) {
  const x0 = 52, x1 = 76, z0 = 14.5, z1 = 22, y = hull(b, x0, x1, z0, z1, PAL.cobalt, { mat: MAT.PAINT, c: PAL.stuccoCream });
  b.at(68, y, 18, 0, () => {
    b.cyl(0, 0, 0, 3.4, 0.16, 3.6, 20, { c: PAL.white, mat: MAT.TILE });
    [[2.9, 0, 0.1], [2.8, 0.15, -0.1], [2.85, -0.1, 0.05], [2.7, 0.05, 0.15]].forEach(([r, x, z], i) => { const h = 0.16 + i * 0.55; b.cyl(x, h, z, r, h + 0.14, r + 0.12, 18, { c: PAL.dough, mat: MAT.PLAIN, surf: SURF.SOFT }, { cap: false }); b.cyl(x, h + 0.14, z, r + 0.12, h + 0.5, r + 0.02, 18, { c: shade(PAL.crust, 0.78), mat: MAT.PLAIN, surf: SURF.SOFT }); });
    b.cyl(0.05, 2.3, 0.15, 2, 2.4, 1.85, 16, { c: PAL.crust, mat: MAT.FROST, solid: false }); b.box(-0.55, 2.38, -0.5, 0.55, 2.85, 0.6, { c: PAL.cheese, mat: MAT.FROST, solid: false });
    for (let i = 0; i < 5; i++) { const a = i * 1.27 + 0.4, L = [1.2, 0.6, 1.5, 0.8, 1.35][i], k = [0.16, 0.26, 0.14, 0.2, 0.18][i]; b.at(0.05, 0, 0.15, a * 57.3, () => b.box(-k, 2.36 - L, 1.7, k, 2.4, 3, { c: PAL.crust, mat: MAT.FROST, solid: false })); }
  });
  b.at(0, y, 0, 0, () => { railing(b, [[x0 + 0.1, 0, z0 + 0.1], [x1 - 0.1, 0, z0 + 0.1]], { c: PAL.mustard }); b.at(55, 0, 18.2, 90, () => b.funbox({ w: 4, h: 0.55, up: 2, top: 2, down: 2, style: { mat: MAT.PAINT, c: PAL.hotPink } })); });
}
