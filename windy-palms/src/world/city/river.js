// The river cut: brick walls, two riverwalks at y -4.5 that meet at the basin, ramps, stairs, quarter pipes, inlets and barges.
//
// Everything here is placed by side (-1 north bank, 1 south bank), x, and d = metres out from the river wall (0) towards the water (11).
import { MAT, SURF, PAL } from '../materials.js';
import { track, transition, shade, mixCol } from '../kit.js';
import { bench } from '../props.js';
import { RIVER, XR } from '../layout.js';
import { sheet, spanCuts, span, minus, mark, markPoly, markWave, disc, face, railing, lantern } from './util.js';

const W = RIVER.walkW, Y = RIVER.walkY, BED = -8.2, WALL = 33, BASIN = 181, BOWL = 172, TR = 4.7;
const LIP = 0.15, RISE = 4.5 / 26;                                                   // two flights of thirteen steps each
export const zOf = (side, d) => side * (WALL - d);
/** Local frame on a bank: +Z runs along x in direction dir, the origin sits d metres from the wall. */
export const lane = (b, side, x, dir, d, fn, y = Y) => b.at(x, y, zOf(side, d), dir > 0 ? 90 : 270, fn);
const wallSign = (side, dir) => -dir * side;                                         // which way the wall lies on local X

/** x: street end of the landing (six of them touch a bridge, so you can roll straight on to it), dir: way down. */
export const RAMPS = [
  { side: -1, x: -273, dir: 1, c: PAL.hotPink }, { side: -1, x: -47, dir: -1, c: PAL.turquoise }, { side: -1, x: 47, dir: 1, c: PAL.mustard }, { side: -1, x: 168, dir: -1, c: PAL.tangerine },
  { side: 1, x: -193, dir: 1, c: PAL.tangerine }, { side: 1, x: 33, dir: -1, c: PAL.hotPink }, { side: 1, x: 47, dir: 1, c: PAL.turquoise }, { side: 1, x: 168, dir: -1, c: PAL.mustard }];
const STAIRS = [{ side: -1, x: -131, dir: -1 }, { side: -1, x: 2, dir: 1 }, { side: 1, x: -211, dir: -1 }, { side: 1, x: -110, dir: 1 }];
/** Street-high quarters with a low one facing them at the water's edge: the walk runs through as a half-pipe. */
const TALL = [{ side: -1, x0: -191, x1: -173, c: PAL.turquoise }, { side: 1, x0: -270, x1: -252, c: PAL.cobalt }, { side: 1, x0: -71, x1: -52, c: PAL.tangerine }];
const SMALL = [{ side: -1, x0: -30, x1: -10, c: PAL.hotPink }];
const BANKS = [{ side: -1, x0: -226, x1: -208.5, c: PAL.mustard }, { side: -1, x0: 91, x1: 109, c: PAL.stuccoSky }, { side: 1, x0: -31, x1: -13, c: PAL.stuccoCoral }, { side: 1, x0: -145, x1: -128, c: PAL.lime }];
export const INLETS = [{ side: -1, x0: -104, x1: -100, name: 'Inlet Outlet', pts: 300 }, { side: 1, x0: 97, x1: 103.5, name: 'The Long Drink', pts: 700, kick: true }];
const INNER = 4.6;                                                                   // inlets stop here, a dry way round stays open by the wall
const LANDING = 12, STAIR_LANDING = 8, FLIGHT = 13 * 0.32, MID = 7.5;

export function buildRiver(b) {
  for (const side of [-1, 1]) bank(b, side);
  basin(b);
  for (const r of RAMPS) ramp(b, r); for (const s of STAIRS) stairs(b, s);
  for (const q of TALL) b.at((q.x0 + q.x1) / 2, Y, q.side * (WALL - transition(TR, 4.5).at(-1).d), q.side < 0 ? 180 : 0, () => b.quarter({ w: q.x1 - q.x0, R: TR, h: 4.5, deck: 0, back: false, style: { c: q.c, mat: MAT.PAINT } }));
  for (const q of TALL) b.at((q.x0 + q.x1) / 2, Y, zOf(q.side, 8.5), q.side < 0 ? 0 : 180, () => b.quarter({ w: q.x1 - q.x0, R: 2.2, h: 1.3, deck: 0.5, style: { c: PAL.stuccoCream, mat: MAT.PAINT }, sideStyle: { c: q.c, mat: MAT.PAINT } }));
  for (const q of SMALL) { const d = transition(2.6, 2).at(-1).d + 1.2; b.at((q.x0 + q.x1) / 2, Y, zOf(q.side, d), q.side < 0 ? 180 : 0, () => b.quarter({ w: q.x1 - q.x0, R: 2.6, h: 2, deck: 1.2, back: false, style: { c: q.c, mat: MAT.PAINT }, deckStyle: { c: PAL.concrete, mat: MAT.CONCRETE } })); }
  for (const q of BANKS) wedge(b, q);
  for (const i of INLETS) inlet(b, i);
  furniture(b); partyBarge(b); pancakeBarge(b);
  b.spawn({ id: 'riverwalk', name: 'The Riverwalk', p: [-156, Y, zOf(1, 7.4)], yaw: 90, desc: 'Half a kilometre of smooth path at the waterline', icon: 'water', order: 16 });
  b.zone({ name: 'The Riverwalk', sub: 'Mind the wet bit', box: [-303, -7, -33, BASIN, -1, 33] }); b.zone({ name: 'The Basin', sub: 'Where the river gives up', box: [BASIN, -7, -33, 193, 1, 33] });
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
const openings = (side) => [...onSide(RAMPS, side).map((r) => [r.x, r.x + r.dir * (LANDING - 0.4)]), ...onSide(STAIRS, side).map((r) => [r.x, r.x + r.dir * (STAIR_LANDING - 0.4)]), ...onSide(TALL, side).map((q) => [q.x0, q.x1])].map(([p, q]) => [Math.min(p, q), Math.max(p, q)]);

function bank(b, side) {
  const cut = onSide(INLETS, side), xs = spanCuts(RIVER.x0, RIVER.x1, 11, [BASIN, BOWL, ...XR.flatMap((x) => [x - 7, x + 7]), ...cut.flatMap((i) => [i.x0, i.x1])]), D = [0, INNER, 8.7, W], Z = D.map((d) => zOf(side, d)).sort((p, q) => p - q);
  const tones = [PAL.concreteWarm, PAL.concrete, mixCol(PAL.stuccoCoral, PAL.concreteWarm, 0.55)], alt = shade(tones[2], 0.88);
  sheet(b, xs, Z, Y, { mat: MAT.CONCRETE, surf: SURF.CONCRETE }, { color: (i, j) => { const k = side < 0 ? j : 2 - j; return k === 2 && i & 1 ? alt : tones[k]; }, skip: (x0, z0, x1, z1) => { const m = (x0 + x1) / 2, d = WALL - Math.abs(z0 + z1) / 2; return d > INNER && cut.some((i) => m > i.x0 && m < i.x1); } });
  const holes = cut.map((i) => [i.x0, i.x1]), stone = { mat: MAT.CONCRETE, c: PAL.concreteDark, surf: SURF.CONCRETE }, zw = zOf(side, W + 0.03);            // the quay face stands just inside the water, so sliding down it is a splash
  // quay face, curb lip along the water, ribbon of paint
  for (const [p, q] of minus(RIVER.x0, BASIN, holes)) {
    const X = span(p, q, 24); face(b, X.map((x) => [x, zw]), BED, Y + LIP, stone, -side);
    b.box(p, Y, Math.min(zw, zw + side * 0.41), q, Y + LIP, Math.max(zw, zw + side * 0.41), { mat: MAT.CONCRETE, c: PAL.white }, { faces: side < 0 ? 'xXzY' : 'xXZY' }); b.edge(X.map((x) => [x, Y + LIP, zOf(side, W - 0.16)]), { kind: 'curb' });
    [[PAL.turquoise, 0], [PAL.white, 0.42], [PAL.hotPink, 0.84]].forEach(([c, o]) => b.at(0, 0, 0, 90, () => markWave(b, p, q, 5.5, (x) => -zOf(side, 6.9 + o + Math.sin(x / 17) * 1.05), 0.42, c, Y + 0.012)));
  }
  // river wall, with a stone cap at street level
  const X = (p, q) => span(p, q, 13).map((x) => [x, side * WALL]);
  for (const [p, q] of minus(RIVER.x0, BOWL, onSide(TALL, side).map((t) => [t.x0, t.x1]))) { const k = spanCuts(p, q, 500, XR.flatMap((x) => [x - 7, x + 7])); for (const [u, v] of k.slice(1).map((e, i) => [k[i], e])) {
    const under = XR.some((x) => Math.abs((u + v) / 2 - x) < 7), n = XR.findIndex((x) => x > (u + v) / 2); face(b, X(u, v), Y, -0.45, { mat: MAT.BRICK, surf: SURF.CONCRETE, c: under ? PAL.brickDark : [PAL.brickTan, PAL.brickRed, PAL.brickBrown][(n + (side > 0 ? 1 : 0)) % 3] }, -side); face(b, X(u, v), -0.45, 0, { mat: MAT.CONCRETE, c: PAL.concrete }, -side);
    if (!under) arcade(b, side, u, v);
  } }
  for (let i = 0; i < XR.length; i++) {
    const p = i ? XR[i - 1] + 7 : RIVER.x0, q = XR[i] - 7; if (p > BOWL) break;
    for (const [u, v] of minus(p, Math.min(q, BOWL), [...openings(side), [-300.2, -293.8]])) parapet(b, side, u, v);
  }
}
function parapet(b, side, p, q) { const z = side * WALL, o = side * 0.36; b.box(p, 0, Math.min(z, z + o), q, 0.5, Math.max(z, z + o), { mat: MAT.CONCRETE, c: PAL.concreteWarm }, { grind: 'zZ' }); }
/** Painted blind arches: the colours run through the palette as you roll past. */
function arcade(b, side, u, v) {
  const n = Math.floor((v - u) / 6); for (let i = 0; i < n; i++) { const x = u + (v - u) * (i + 0.5) / n; blindArch(b, side, x, 3.75, Math.abs(Math.round(x / 6))); }
}
const HUES = [PAL.turquoise, PAL.cobalt, PAL.plum, PAL.hotPink, PAL.tangerine, PAL.mustard, PAL.lime];
export function blindArch(b, side, x, h, k) {
  const arch = (w, H, z, c) => { const r = w / 2, P = [[-r, 0.1], [r, 0.1]]; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI; P.push([Math.cos(a) * r, H - r + Math.sin(a) * r]); } b.poly(P.map(([q, y]) => [q, y, z]), { c, mat: MAT.CONCRETE, solid: false }); };
  b.at(x, Y, side * WALL, side < 0 ? 0 : 180, () => { arch(Math.min(3.7, h), h, 0.015, PAL.stuccoCream); arch(Math.min(3.7, h) - 0.6, h - 0.35, 0.03, mixCol(HUES[k % 7], PAL.brickDark, 0.18)); });
}

function ramp(b, { side, x, dir, c }) {
  const s = wallSign(side, dir), drop = 12 * (1 - Math.cos(Math.PI / 15)), T = track(0, 0, 0).line(LANDING).arc(-12, 12).lineToY(Y + drop).arc(0, 12).pts, rx = -s * 2.4;
  lane(b, side, x, dir, 2.2, () => {
    b.profile(-2.2, 2.2, T, { base: Y, style: { mat: MAT.PAINT, c }, sideStyle: { mat: MAT.BRICK, surf: SURF.CONCRETE, c: PAL.brickBrown } });
    b.profile(rx - 0.2, rx + 0.2, T.map((p) => [p[0], p[1] + 0.36, p[2], p[3]]), { base: Y, style: { mat: MAT.CONCRETE, c: PAL.white }, sideStyle: { mat: MAT.CONCRETE, c: PAL.concreteWarm }, grind: 'xX' });
    const g = Math.tan(Math.PI / 15), P = (px, pz) => [px, 0.27 - (pz - LANDING) * g + 0.016, pz];                  // chevrons on the straight part
    for (let k = 0; k < 4; k++) for (const q of [-1, 1]) { const z = LANDING + 5 + k * 4, V = [P(0, z), P(0, z + 0.6), P(q, z - 0.3), P(q, z - 0.9)]; b.poly(q > 0 ? V : V.reverse(), { c: PAL.white, mat: MAT.LANE, solid: false, detail: true }); }
    mark(b, -2.2, 0.15, 2.2, 0.45, PAL.white, 0.014);
  }, 0);
}
function stairs(b, { side, x, dir }) {
  const st = { mat: MAT.CONCRETE, c: PAL.concreteWarm }, hub = { mat: MAT.CONCRETE, c: PAL.stuccoCoral }, brick = { mat: MAT.BRICK, surf: SURF.CONCRETE, c: PAL.brickTan }, top = { mat: MAT.CONCRETE, c: PAL.concreteWarm, surf: SURF.CONCRETE };
  lane(b, side, x, dir, 2.5, () => {
    b.box(-2.5, 0, 0, 2.5, 4.5, STAIR_LANDING, brick, { top }); b.box(-2.5, 0, STAIR_LANDING, 2.5, 2.25, STAIR_LANDING + FLIGHT + MID, brick, { top });
    const flight = (y, z) => b.at(0, y, z, () => b.stairs({ w: 4, n: 13, rise: RISE, rails: [0], hubba: true, style: st, hubbaStyle: hub })); flight(2.25, STAIR_LANDING); flight(0, STAIR_LANDING + FLIGHT + MID);
    for (const [y, z] of [[4.5, STAIR_LANDING], [2.25, STAIR_LANDING + FLIGHT + MID]]) mark(b, -2, z - 0.4, 2, z - 0.05, PAL.mustard, y + 0.014);
    b.gap({ name: 'Lucky Thirteen', pts: 400, a: [-2.5, 4, 0, 2.5, 7, STAIR_LANDING + 0.6], b: [-2.5, 1.9, STAIR_LANDING + 3.4, 2.5, 2.9, STAIR_LANDING + FLIGHT + MID + 0.4] });
    b.gap({ name: 'Unlucky Thirteen', pts: 400, a: [-2.5, 2, STAIR_LANDING + 2, 2.5, 5, STAIR_LANDING + FLIGHT + MID + 0.6], b: [-3, -0.3, STAIR_LANDING + 2 * FLIGHT + MID - 1, 4, 0.7, STAIR_LANDING + 2 * FLIGHT + MID + 14] });
  });
}
function inlet(b, { side, x0, x1, name, pts, kick }) {
  const zi = zOf(side, INNER), zo = zOf(side, W), z0 = Math.min(zi, zo), z1 = Math.max(zi, zo), st = { mat: MAT.CONCRETE, c: PAL.concreteDark };
  face(b, [[x0, z0], [x0, z1]], BED, Y, st, -1); face(b, [[x1, z0], [x1, z1]], BED, Y, st, 1); face(b, [[x0, zi], [x1, zi]], BED, Y, st, -side); b.waters.push({ x0: x0 - 0.03, x1: x1 + 0.03, z0: z0 - 0.03, z1: z1 + 0.03, y: -6 });
  for (const [x, dir] of [[x0, 1], [x1, -1]]) lane(b, side, x, dir, 7.5, () => {
    if (kick) { const L = 0.6 / (1 - Math.cos(18 * Math.PI / 180)) * Math.sin(18 * Math.PI / 180); b.at(0, 0, -L, 0, () => b.kicker({ w: 4.4, h: 0.6, angle: 18, style: { mat: MAT.PAINT, c: PAL.hotPink }, sideStyle: { mat: MAT.PAINT, c: PAL.white } })); }
    else for (let k = 0; k < 6; k++) markPoly(b, [[-2.6 + k * 0.9, -0.1], [-2.1 + k * 0.9, -0.1], [-1.7 + k * 0.9, -0.8], [-2.2 + k * 0.9, -0.8]], PAL.mustard, 0.014);
  });
  const g = [Y - 0.3, Y + 3], A = [x0 - 6, g[0], z0 - 0.4, x0 + 0.8, g[1], z1 + 0.4], C = [x1 - 0.8, g[0], z0 - 0.4, x1 + 14, g[1], z1 + 0.4], A2 = [x0 - 14, g[0], z0 - 0.4, x0 + 0.8, g[1], z1 + 0.4], C2 = [x1 - 0.8, g[0], z0 - 0.4, x1 + 6, g[1], z1 + 0.4];
  b.gap({ name, pts, a: A, b: C }); b.gap({ name, pts, a: C2, b: A2 });
}

/** East end: the quay turns the corner and the wall becomes one long quarter pipe with street-level coping. */
function basin(b) {
  const path = [], put = (x, z, nx, nz) => path.push([x, z, nx, nz]), T = transition(TR, 4.5), n = T.length - 1, r = 8, cx = 193 - r, cz = WALL - r;
  for (const x of span(BOWL, cx, 6.5)) put(x, -WALL, 0, 1); for (let i = 1; i <= 11; i++) { const a = i / 11 * Math.PI / 2; put(cx + r * Math.sin(a), -cz - r * Math.cos(a), -Math.sin(a), Math.cos(a)); }
  for (const z of span(-cz, cz, 6.3).slice(1)) put(193, z, -1, 0); for (let i = 1; i <= 11; i++) { const a = i / 11 * Math.PI / 2; put(cx + r * Math.cos(a), cz + r * Math.sin(a), -Math.cos(a), -Math.sin(a)); } for (const x of span(cx, BOWL, 6.5).slice(1)) put(x, WALL, 0, -1);
  const run = T[n].d, m = path.length - 1, arc = [0]; T.forEach((p, i) => { if (i) arc.push(arc[i - 1] + Math.hypot(p.d - T[i - 1].d, p.y - T[i - 1].y)); }); const along = [0]; path.forEach((p, i) => { if (i) along.push(along[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])); });
  const fn = (u, v) => { const p = path[Math.round(u * m)], t = T[Math.round(v * n)], k = run - t.d; return [p[0] + p[2] * k, Y + t.y, p[1] + p[3] * k, -p[2] * t.nd, t.ny, -p[3] * t.nd]; }, uv = (u, v) => [along[Math.round(u * m)], arc[Math.round(v * n)]];
  const k0 = Math.round(n * 0.36), k1 = Math.round(n * 0.55), k2 = Math.round(n * 0.73);                       // painted in bands like a sunset, foot to lip
  for (const [p, q, c] of [[0, k0, PAL.turquoise], [k0, k1, PAL.cobalt], [k1, k2, PAL.hotPink], [k2, n, PAL.mustard]]) b.grid(m, q - p, (u, v) => fn(u, (p + v * (q - p)) / n), { mat: MAT.PAINT, c }, { uv: (u, v) => uv(u, (p + v * (q - p)) / n) });
  b.coping(path.map((p) => [p[0], 0, p[1]]), path.map((p) => [p[2], p[3]]));
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const P = [T[i], T[i + 1]].map((t) => [BOWL, Y + t.y, s * (WALL - run + t.d)]), q = [[BOWL, Y, P[0][2]], [BOWL, Y, P[1][2]], P[1], P[0]], S = b._s({ mat: MAT.PAINT, c: shade(PAL.turquoise, 0.75) }), v = q.map((p) => b.vert(...p, -1, 0, 0, p[2], p[1], S)); b.tri(v[0], v[1], v[2], S); b.tri(v[0], v[2], v[3], S); }
    const a = path.filter((p) => p[0] >= cx - 1e-6 && Math.sign(p[1]) === s && Math.abs(p[1]) >= cz - 1e-6).map((p) => [p[0], p[1]]); b.deck([...a, [193, s * WALL]], [], 0, { mat: MAT.TILE, surf: SURF.CONCRETE, c: PAL.hotPink }); }
  // floor over the end of the water, its lip, and a wind rose painted on it
  sheet(b, [BASIN, 187, 193], span(-22, 22, 11), Y, { mat: MAT.CONCRETE, c: PAL.concrete }); face(b, [[BASIN, -22], [BASIN, 0], [BASIN, 22]], BED, Y + LIP, { mat: MAT.CONCRETE, c: PAL.concreteDark }, 1);
  b.box(BASIN, Y, -22, BASIN + 0.38, Y + LIP, 22, { mat: MAT.CONCRETE, c: PAL.white }, { faces: 'XYzZ' }); b.edge([[BASIN + 0.16, Y + LIP, -22], [BASIN + 0.16, Y + LIP, 22]], { kind: 'curb' });
  b.at(185, Y, 0, 0, () => { markPoly(b, disc(3.2, 24), PAL.white, 0.012); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i & 1 ? 2 : 3; for (const q of [-1, 1]) markPoly(b, [[0, 0], [Math.sin(a + q * 0.39) * 0.8, Math.cos(a + q * 0.39) * 0.8], [Math.sin(a) * L, Math.cos(a) * L]], q > 0 ? PAL.hotPink : PAL.plum, 0.024); } });
  for (const z of [-16, 16]) b.at(BASIN + 0.9, Y, z, 90, () => lantern(b, { c: PAL.plum, pool: 14 }));
}

function furniture(b) {
  const pad = (side, x, d, o) => lane(b, side, x, 1, d, () => b.ledge(o)), con = (c) => ({ mat: MAT.CONCRETE, c }), plank = (c) => ({ mat: MAT.PAINT, c });
  pad(-1, -247, 7.6, { w: 0.9, h: 0.42, len: 9, style: con(PAL.stuccoButter) }); pad(-1, -167, 7.8, { w: 2, h: 0.28, len: 9, style: plank(PAL.tangerine) }); pad(-1, -82, 7.8, { w: 0.9, h: 0.42, len: 10, style: con(PAL.stuccoMint) }); pad(-1, 70, 7.6, { w: 2, h: 0.28, len: 10, style: plank(PAL.hotPink) }); pad(-1, 140, 7.8, { w: 0.9, h: 0.42, len: 10, style: con(PAL.stuccoPink) });
  pad(1, -228, 7.8, { w: 2, h: 0.28, len: 9, style: plank(PAL.mustard) }); pad(1, -46, 7.6, { w: 0.9, h: 0.42, len: 10, style: con(PAL.stuccoSky) }); pad(1, 12, 7.8, { w: 2, h: 0.28, len: 9, style: plank(PAL.lime) }); pad(1, 138, 7.8, { w: 0.9, h: 0.42, len: 10, style: con(PAL.stuccoCoral) });
  for (const [side, x, c] of [[-1, -148, PAL.hotPink], [1, -108, PAL.turquoise], [1, -176, PAL.mustard], [-1, 116, PAL.turquoise]]) lane(b, side, x, 1, 7.8, () => b.rail([[0, 0.5, 0], [0, 0.5, 8]], { c, square: true, r: 0.04, posts: 3.5 }));
  const skip = (side, x) => TALL.some((q) => q.side === side && x > q.x0 - 1 && x < q.x1 + 1) || INLETS.some((i) => i.side === side && x > i.x0 - 1 && x < i.x1 + 1) || (side < 0 && x > -24 && x < 18) || (side > 0 && x > 50 && x < 78);
  XR.slice(0, 6).forEach((c, i) => { for (const side of [-1, 1]) for (const o of [18, 40, 62]) { const x = c + o; if (!skip(side, x)) lane(b, side, x, 1, 10.1, () => lantern(b, { h: 4.2, c: i & 1 ? PAL.plum : PAL.steelGreen, light: (o === 40) === (side < 0) ? 0xffc987 : 0xffb0a0 })); if (o === 40 && !skip(side, x + 4)) lane(b, side, x + 4, side > 0 ? 1 : -1, 9.9, () => b.at(0, 0, 0, 90, () => bench(b, { c: PAL.woodPly }))); } });
  b.at(-150, Y + 1.5, -WALL + 0.05, 180, () => b.sign({ text: 'THE RIVERWALK', w: 9, h: 1.6, style: { bg: '#1f6f73', fg: '#ffe3a6', border: '#ffe3a6' }, back: false, res: 0.8 }));
  b.at(-20, Y + 2.2, WALL - 0.05, 0, () => b.sign({ text: 'NO DIVING\nNO FISHING\nYES SKATING', w: 5, h: 2.1, style: { bg: '#f6f1e6', fg: '#a8443a', border: '#a8443a' }, back: false, res: 0.5 }));
}

/** Flat hull tied up against the quay, its deck level with the curb lip so you can roll straight on. */
function hull(b, x0, x1, z0, z1, c, top) {
  const y = Y + LIP; b.box(x0, y - 0.35, z0, x1, y, z1, { mat: MAT.METAL, c: PAL.white }, { top }); b.box(x0 + 0.02, -7, z0 + 0.02, x1 - 0.02, y - 0.35, z1 - 0.02, { mat: MAT.METAL, c });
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
