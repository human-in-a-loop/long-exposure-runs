// Asphalt, paint, crossings, and the raised pavement blocks with their dropped kerbs.
import { MAT, SURF, PAL } from '../materials.js';
import { shade, mixCol } from '../kit.js';
import { rng } from '../../core/math.js';
import { ROADS, BLOCKS, XR, ZR, KERB } from '../layout.js';
import { sheet, spanCuts, span, mark, markPoly, disc, arrow } from './util.js';

const TAR = { mat: MAT.ASPHALT, c: PAL.asphalt }, Y1 = 0.012, Y2 = 0.022;
const POP = [PAL.hotPink, PAL.mustard, PAL.turquoise, PAL.tangerine, PAL.lime, PAL.cobalt];
/** Streets below the railway keep their edge lanes clear for its posts. */
export const underEl = (r) => Math.abs(r.c) === 120 && Math.min(r.a, r.b) >= -120 && Math.max(r.a, r.b) <= 120;

export function buildStreets(b) {
  ROADS.forEach((r, i) => { if (!r.bridge) roadFrame(b, r, () => { sheet(b, [-7, 7], span(0, 66, 13.2), 0, { ...TAR, c: shade(PAL.asphalt, 0.95 + (i * 7 % 5) * 0.025) }); roadPaint(b, r, i); }); });
  for (const x of XR) for (const z of ZR) b.at(x, 0, z, 0, () => { sheet(b, [-7, 7], [-7, 7], 0, TAR); crossingArt(b, x, z); });
  for (const B of BLOCKS) block(b, B);
  middle(b);
}
/** Blocks with a speed hump in the middle of the road: [axis, line, low end]. None on Melrose, on Gravity Ave or where a big park lets its riders out. */
const HUMPS = [['x', -200, 40], ['x', -120, -200], ['x', -40, -200], ['x', -40, -40], ['x', -40, 120], ['x', 40, -200], ['x', 40, 40], ['x', 120, 120], ['x', 200, -40], ['x', 280, -120], ['x', 280, 120], ['z', -280, -120], ['z', -280, 120], ['z', -200, -200], ['z', -200, 40], ['z', 120, -200], ['z', 200, 40], ['z', 280, -40]];
/**
 * The middle of the road is the one strip no car touches. A very soft line keeps idle hands on it, and here and there a hump stands on it:
 * low enough to roll over from either side, steep enough to throw you when you are quick.
 */
function middle(b) {
  // It stops short of the two crossings in front of the open bridge: the nearest line wins, and there the bridge has to be the one that pulls.
  const cut = (axis, c, v) => (axis === 'x' && Math.abs(c) === 40 && v === -40 ? 12 : 0);
  for (const { axis, c, a, b: e, jump } of ROADS) if (!jump && !(axis === 'z' && c === -40 && e < 0)) b.guide([a + cut(axis, c, a), e - cut(axis, c, e)].map((v) => (axis === 'x' ? [v, 0, c] : [c, 0, v])), { r: 5, k: 0.22, h: 1.2 });      // Melrose has the slide and the jump, and lines of its own
  HUMPS.forEach(([axis, c, a], i) => roadFrame(b, { axis, c, a }, () => b.at(0, 0, 33, 0, () => hump(b, POP[[0, 1, 3, 4, 5][i % 5]]))));
}
export const HUMP = { w: 1.8, h: 0.8, run: 1.35, top: 0.6, side: 0.7, plate: 10 };
function hump(b, c) {
  const { w, h, run, top, side, plate } = HUMP, L = run + top / 2; b.at(0, 0, -L, 0, () => b.funbox({ w, h, up: run, top, down: run, side, style: { mat: MAT.PAINT, c } }));
  for (const yaw of [0, 180]) b.at(0, 0, 0, yaw, () => { mark(b, -1.5, -L - plate, 1.5, -L, PAL.turquoise, 0.03, { mat: MAT.PAINT, surf: SURF.NORIDE, solid: true, detail: false }); b.at(0, 0, -L - 3, 0, () => arrow(b, c, 1.05, 0.045)); });
}
/** Local frame of a road piece: +Z runs from its low end to its high end over 66 m, traffic going that way keeps to -X. */
export function roadFrame(b, r, fn) { if (r.axis === 'z') b.at(r.c, 0, r.a + 7, 0, fn); else b.at(r.a + 7, 0, r.c, 90, fn); }

export function roadPaint(b, r, i, { ends = true } = {}) {
  const R = rng(i * 131 + 9), el = underEl(r), funky = i % 9 === 4, W = PAL.lane;
  if (!r.bridge) for (const s of [-1, 1]) mark(b, s < 0 ? -7 : 6.55, 0, s < 0 ? -6.55 : 7, 66, shade(PAL.asphaltDark, 0.85), 0.01, { mat: MAT.ASPHALT });
  // middle of the road
  if (i % 3 === 1) for (let z = 9; z < 56; z += 7) mark(b, -0.07, z, 0.07, z + 3.4, PAL.laneYellow, Y2); else for (const x of [-0.17, 0.17]) mark(b, x - 0.055, 7, x + 0.055, 59, PAL.laneYellow, Y2);
  if (el || i % 2) for (const s of [-1, 1]) mark(b, s * 4.72 - 0.05, 7, s * 4.72 + 0.05, 59, W, Y2);
  else if (i % 4 === 0 && !r.bridge) for (const s of [-1, 1]) {                            // painted bike lanes with chevrons
    mark(b, s * 5.6 - 0.85, 7, s * 5.6 + 0.85, 59, mixCol(PAL.turquoise, PAL.asphalt, 0.25), Y1); mark(b, s * 4.7 - 0.05, 7, s * 4.7 + 0.05, 59, W, Y2);
    for (const z of [16, 34, 50]) for (const k of [0, 0.7]) b.at(s * 5.6, 0, z, s < 0 ? 0 : 180, () => { for (const q of [-1, 1]) markPoly(b, [[0, 0.5 + k], [0, 0.85 + k], [q * 0.5, 0.35 + k], [q * 0.5, k]], W, Y2); });
  }
  if (!ends) return;
  for (const e of [0, 1]) b.at(0, 0, e * 66, e ? 180 : 0, () => {                         // looking away from the crossing, incoming traffic is on +X
    for (let k = 0; k < 7; k++) mark(b, -6.2 + k * 1.92, 0.7, -5.32 + k * 1.92, 3.5, funky ? POP[(k + i) % 6] : W, Y2);
    mark(b, 0.3, 4.4, 4.5, 4.85, W, Y2);
    if ((i + e) % 2) b.at(3.3 * 0.78, 0, 9, 0, () => { mark(b, -0.09, 0.9, 0.09, 3, W, Y2); markPoly(b, [[-0.42, 0.95], [0, -0.1], [0.42, 0.95]], W, Y2); });
  });
  if (r.bridge) return;
  for (let k = 0; k < 2; k++) { const x = R.range(-3.6, 1.6), z = R.range(10, 21) + k * 27, w = R.range(1.1, 2.6), d = R.range(1.6, 7); mark(b, x, z, x + w, z + d, mixCol(PAL.asphalt, PAL.asphaltDark, R.range(0.3, 0.55)), 0.011, { mat: MAT.ASPHALT }); }
  if (i % 3) { const x = R.pick([-2.4, 2.4]), z = R.range(14, 52); markPoly(b, disc(0.5, 10, x, z), 0x3a3a40, 0.024, { mat: MAT.METAL }); markPoly(b, disc(0.38, 8, x, z), 0x6d6a6c, 0.034, { mat: MAT.METAL }); }
}

/** Street paintings in the middle of some crossings. */
function crossingArt(b, x, z) {
  const k = Math.round((x + 280) / 80) + Math.round((z + 200) / 80) * 8, art = Math.abs(x) === 120 && Math.abs(z) === 120 ? null : { 10: 'sun', 22: 'pie', 28: 'waves', 35: 'dots', 39: 'sun', 46: 'pie', 13: 'dots', 41: 'waves', 25: 'dots' }[k];
  if (!art && k % 3 === 1) { markPoly(b, disc(0.55, 10, 2.6, -2.2), 0x3a3a40, Y1, { mat: MAT.METAL }); mark(b, -5, -1.2, -1, 3.4, mixCol(PAL.asphalt, PAL.asphaltDark, 0.45), 0.01, { mat: MAT.ASPHALT }); }
  if (!art) return;
  const c = Array.from({ length: 3 }, (_, i) => POP[(k + i * 2) % 6]);
  if (art === 'sun') { for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, w = 0.2; markPoly(b, [[Math.sin(a - w) * 2.7, Math.cos(a - w) * 2.7], [Math.sin(a) * (i & 1 ? 4.6 : 5.6), Math.cos(a) * (i & 1 ? 4.6 : 5.6)], [Math.sin(a + w) * 2.7, Math.cos(a + w) * 2.7]], c[i & 1], Y1); } markPoly(b, disc(2.4, 18), PAL.mustard, Y1); markPoly(b, disc(1.3, 14), c[2], 0.03); }
  else if (art === 'pie') { markPoly(b, disc(5.4, 24), PAL.crust, Y1); markPoly(b, disc(4.7, 24), PAL.cheese, 0.026); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = i === 6 ? 0.2 : 3.1; markPoly(b, disc(0.72, 9, Math.sin(a) * r, Math.cos(a) * r), PAL.sauce, 0.04); } }
  else if (art === 'waves') for (let i = 0; i < 5; i++) { const S = b._s({ mat: MAT.LANE, solid: false, detail: true, c: [c[0], PAL.white, c[1], PAL.white, c[2]][i] }); let L = null; for (const u of span(-5.6, 5.6, 0.8)) { const y = -3.6 + i * 1.8 + Math.sin(u * 1.1) * 0.6, r = [b.vert(u, Y1, y - 0.55, 0, 1, 0, 0, u, S), b.vert(u, Y1, y + 0.55, 0, 1, 0, 1, u, S)]; if (L) { b.tri(L[0], L[1], r[1], S); b.tri(L[0], r[1], r[0], S); } L = r; } }
  else for (let i = 0; i < 9; i++) markPoly(b, disc(1.45, 14, (i % 3 - 1) * 3.6, ((i / 3 | 0) - 1) * 3.6), POP[(i * 2 + k + (i / 3 | 0)) % 6], Y1);
}

const BAND = 1.4;
/** One block: kerb with ramps down at every corner and mid-block, 4 m pavement ring, plain middle. */
function block(b, B) {
  const w = B.x1 - B.x0, d = B.z1 - B.z0, seed = [...B.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0, tone = [PAL.sidewalk, PAL.concreteWarm, PAL.concrete, mixCol(PAL.sidewalk, PAL.stuccoCoral, 0.16)][seed % 4], pave = { mat: MAT.CONCRETE, c: tone };
  const sides = [[B.x0, B.z0, 0, d], [B.x0, B.z1, 90, w], [B.x1, B.z1, 180, d], [B.x1, B.z0, 270, w]];     // walk round with the block on the left (+X)
  sides.forEach(([x, z, yaw, L], q) => b.at(x, 0, z, yaw, () => {
    const m = L / 2, brk = [BAND, 3, 3.9, m - 2.6, m - 1.7, m + 1.7, m + 2.6, L - 3.9, L - 3, L - BAND], Z = spanCuts(BAND, L - BAND, 14, brk), edge = Z.map((s) => (s <= 3 || s >= L - 3 || Math.abs(s - m) < 1.71 ? 0 : KERB));
    b.poly([[0, 0, 0], [0, 0, BAND], [BAND, KERB, BAND]], pave); b.poly([[0, 0, 0], [BAND, KERB, BAND], [BAND, 0, 0]], pave);
    const paint = (seed >> q) % 3 === 0 ? (q & 1 ? PAL.mustard : PAL.hotPink) : null, stone = { mat: MAT.CONCRETE, c: PAL.curb }; let run = [];
    for (let i = 0; i < Z.length - 1; i++) {
      const s = Z[i], t = Z[i + 1], e = edge[i], f = edge[i + 1];
      b.poly([[0, e, s], [0, f, t], [BAND, KERB, t], [BAND, KERB, s]], pave);
      if (e + f > 0) { const F = { ...stone, c: paint && s > m ? paint : PAL.curb }, a = b._s(F), v = (y, k) => b.vert(0, y, k, -1, 0, 0, k, y, a, 0.8), p = [v(0, s), v(0, t), v(f, t), v(e, s)]; b.tri(p[0], p[1], p[2], a); b.tri(p[0], p[2], p[3], a); }
      if (e > 0) run.push([0, KERB, s]); if (e > 0 && f === 0) { b.edge(run, { kind: 'curb' }); run = []; }
    }
    sheet(b, [BAND, 4], spanCuts(BAND, L - 4, 14, brk), KERB, pave);
    for (const [s, t] of [[1.6, 3], [m - 1.6, m + 1.6], [L - 3, L - 1.6]]) mark(b, BAND + 0.1, s, BAND + 0.6, t, PAL.mustard, KERB + 0.014);
  }));
  const hard = { mat: MAT.CONCRETE, c: B.type === 'parking' ? PAL.concreteCool : shade(tone, 0.93) };
  sheet(b, span(B.x0 + 4, B.x1 - 4, 14.5), span(B.z0 + 4, B.z1 - 4, 14.5), KERB, hard);
}
