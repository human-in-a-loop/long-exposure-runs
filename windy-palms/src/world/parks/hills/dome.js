// The Dome: observatory plaza at the top of the city, where the game starts.
import { MAT, SURF, PAL } from '../../materials.js';
import { DOME } from '../../layout.js';
import { circle } from '../../kit.js';
import { palm, lights } from '../../props.js';
import { RED } from './serpent.js';
import { skyline, connector } from './roads.js';
import { agave, post, rim, reach, RIM } from './bits.js';
import { DEG, lerp } from '../../../core/math.js';

const CREAM = 0xf6e7c4, MINT = 0x72cdb4, MINT2 = 0x58b39c, COPPER = 0xd98a54, TILE = 0xe6d3b0, ROSE = 0xe9a48f;
const on = (deg, r) => [r * Math.sin(deg * DEG), r * Math.cos(deg * DEG)];   // plaza-local [x, z], degrees from south towards east
const local = (p) => [p[0] - DOME.x, p[2] - DOME.z], ang = (p) => Math.atan2(p[0], p[1]) / DEG;

/**
 * Plaza outline: a round plaza with a straight front. South of z = EDGE it is cut away, so that the start point stands right at the edge with
 * the whole city open below it; the two corners are rounded off, and the edge is squared off where the two roads meet it.
 * Points run from the east side of the Serpent's mouth round by east, north and west; `off` moves them inwards.
 */
export const EDGE = 18, MOUTH = 9;
const FIL = 8, CX = Math.sqrt((DOME.r - FIL) ** 2 - (EDGE - FIL) ** 2), A1 = Math.atan2(CX, EDGE - FIL) / DEG;   // corner circle: centre (+-CX, EDGE - FIL), meets the big one at A1 degrees
const sweepArc = (a0, a1, step, f) => { const n = Math.max(1, Math.round(Math.abs(a1 - a0) / step)); return Array.from({ length: n + 1 }, (_, i) => f(lerp(a0, a1, i / n))); };
const corner = (sg, off) => sweepArc(0, A1, 23, (a) => [sg * (CX + (FIL - off) * Math.sin(a * DEG)), EDGE - FIL + (FIL - off) * Math.cos(a * DEG)]);
const mouths = () => [connector, skyline].map((rb) => { const g = [1, -1].map((sg) => local(rb.lipAt(0, sg))), a = g.map(ang); return a[0] < a[1] ? { g, a } : { g: g.reverse(), a: a.reverse() }; });
function outline() {
  const [c, k] = mouths(), arc = (a0, a1) => sweepArc(a0, a1, 5, (a) => on(a, DOME.r));
  return [[MOUTH, EDGE], ...corner(1, 0), ...c.g, ...arc(c.a[1], k.a[0]).slice(1, -1), ...k.g, ...arc(k.a[1], 360 - A1).slice(1, -1), ...corner(-1, 0).reverse(), [-MOUTH, EDGE]];
}
/** The three stretches of rim between the exits, as lines `off` metres inside the edge. At the Serpent they turn the corner and run into its walls, `in` metres inside those. */
function shores(off, inn) {
  const [c, k] = mouths(), arc = (a0, a1) => sweepArc(a0 + 0.3, a1 - 0.3, 7, (a) => on(a, DOME.r - off)), front = (sg) => [...sweepArc(0, 90, 30, (a) => [sg * (MOUTH - inn + off * (1 - Math.cos(a * DEG))), EDGE - off * Math.sin(a * DEG)]), ...[14, 20].map((x) => [sg * x, EDGE - off])];
  return [[...front(1), ...corner(1, off), on(c.a[0] - 3, DOME.r - off), on(c.a[0] - 0.3, DOME.r - off)], [on(c.a[1] + 0.3, DOME.r - off), on(c.a[1] + 3, DOME.r - off), ...arc(c.a[1] + 6, k.a[0])], [...arc(k.a[1], 360 - A1 + 0.3), ...corner(-1, off).reverse().slice(1), ...front(-1).reverse()]];
}

/** The observatory on its low terrace. Everything about it can be ridden: the terrace is one bank all the way round and the drum flares out into a
 * quarter pipe at its foot, so a first-timer who wanders in here goes round it instead of into it. */
function observatory(b) {
  const H = 1.02, R0 = 12.5, R1 = 16, a0 = Math.asin(4 / R0) / DEG, a1 = Math.asin(4 / R1) / DEG, front = R0 * Math.cos(a0);
  b.deck([...Array.from({ length: 37 }, (_, i) => on(lerp(a0, 360 - a0, i / 36), R0)), [-4, 13], [4, 13]], [], H, { c: CREAM, mat: MAT.CONCRETE });
  b.grid(36, 1, (u, v) => { const a = lerp(a1, a0, v), p = on(lerp(a, 360 - a, u), lerp(R1, R0, v)); return [p[0], H * v, p[1]]; }, { c: PAL.stuccoButter, mat: MAT.PAINT });
  for (const s of [-1, 1]) { const q = [[s * 4, 0, 13], [s * 4, 0, front], [s * 4, H, front], [s * 4, H, 13]]; b.poly(s > 0 ? q : q.reverse(), { c: ROSE, mat: MAT.CONCRETE }); }
  b.at(0, 0, 13, 0, () => b.stairs({ w: 7, n: 6, rails: [0], hubba: true, hubbaH: 0.23, style: { c: CREAM }, hubbaStyle: { c: PAL.turquoise, mat: MAT.PAINT }, sides: false }));
  // drum, cornice, and a dome with an open slot
  b.at(0, H, -1, 0, () => {
    b.cyl(0, 0, 0, 7.02, 6.8, 7.02, 20, { c: CREAM, mat: MAT.DECO, surf: SURF.NORIDE }, { cap: false }); const st = { mat: MAT.PLAIN, solid: false };
    const R = 2.2, h = 1.5, th = Math.acos(1 - h / R), foot = 7.02 + R * Math.sin(th); b.revolve(Array.from({ length: 8 }, (_, i) => { const a = th * i / 7; return [foot - R * Math.sin(a), R * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]; }), 20, { c: PAL.turquoise, mat: MAT.PAINT });
    b.coping(circle(7.04, 20).map(([x, z]) => [x, h, z]), circle(1, 20), { closed: true, draw: false });
    b.cyl(0, 6.8, 0, 7.7, 7.5, 7.7, 20, { ...st, c: PAL.stuccoCoral }, { base: true }); b.cyl(0, 7.5, 0, 7.3, 7.9, 7.3, 20, { ...st, c: CREAM });
    const D = 7, prof = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI / 2; return [D * Math.cos(a), 7.9 + D * 0.96 * Math.sin(a), Math.cos(a), Math.sin(a)]; }), slot = 17;
    for (let i = 0; i < 9; i++) { const w = (360 - slot * 2) / 9, p = slot + i * w; b.revolve(prof, 2, { mat: MAT.METAL, solid: false, c: i & 1 ? MINT2 : MINT }, { a0: p * DEG, a1: (p + w) * DEG }); }
    b.revolve(prof.slice(0, 7).map(([x, y, n, m]) => [x * 0.93, 7.9 + (y - 7.9) * 0.93, n, m]), 6, { ...st, c: 0x2c2740 }, { a0: -0.45, a1: 0.45 });
    for (const s of [-1, 1]) b.tube(prof.map(([x, y]) => [x * 1.01 * Math.sin(s * slot * DEG), y + 0.02, x * 1.01 * Math.cos(slot * DEG)]), 0.2, { ...st, mat: MAT.METAL, c: COPPER }, { seg: 5 });
    b.tube([[0, 10.2, 1], [0, 13.2, 6.6]], 0.95, { ...st, c: PAL.white, mat: MAT.PAINT }, { seg: 8 }); b.tube([[0, 13.1, 6.4], [0, 13.75, 7.6]], 1.2, { ...st, c: COPPER, mat: MAT.METAL }, { seg: 8 }); b.tube([[0, 13.72, 7.58], [0, 13.78, 7.68]], 0.95, { ...st, c: PAL.flagBlue, mat: MAT.GLOW }, { seg: 8 });
    b.cyl(0, 14.5, 0, 0.16, 16.6, 0.05, 5, { ...st, mat: MAT.METAL, c: COPPER }); b.at(0, 15.6, 0, () => b.revolve([[0.05, -0.4], [0.4, 0], [0.05, 0.4]], 8, { ...st, mat: MAT.CHROME, c: PAL.white }, { side: 'out' }));
    b.glow({ p: [0, 13.9, 7.9], c: 0x9fe3ff, r: 3.4, pool: 0 });
    b.revolve([[7.08, 1.75], [7.08, 3.05]], 3, { c: 0xffd08a, mat: MAT.GLOW, solid: false }, { a0: -0.2, a1: 0.2, side: 'out' }); b.glow({ p: [0, 2.7, 8.2], r: 1.6, pool: 13 });
    b.at(0, 3.35, 7.62, 180, () => b.sign({ text: 'THE DOME', w: 6.4, h: 1.25, style: { bg: '#1f6f6b', fg: '#ffe2a8', border: '#ffe2a8', font: 'block', neon: true }, back: false }));
  });
}

export function buildDome(b) {
  b.at(DOME.x, DOME.y, DOME.z, 0, () => {
    // the Serpent's forked tongue, licking up from the edge to where you start: that way. It is set into the floor, not painted on top, because this is the first thing anybody sees
    const ring = outline(), tongue = [[-1.8, EDGE], [-1.8, 12.4], [-4.9, 8.4], [-3.9, 7.5], [0, 10.8], [3.9, 7.5], [4.9, 8.4], [1.8, 12.4], [1.8, EDGE]], inlay = { mat: MAT.LANE, surf: SURF.CONCRETE };
    const chevrons = [11.8, 14.6].map((z) => [[-1.35, z], [0, z + 1.35], [1.35, z], [1.35, z + 0.75], [0, z + 2.1], [-1.35, z + 0.75]]);
    b.deck([...ring, ...tongue], [], 0, { c: TILE, mat: MAT.CONCRETE }); b.deck(tongue, chevrons, 0, { ...inlay, c: RED }); for (const c of chevrons) b.deck(c, [], 0, { ...inlay, c: PAL.white }); b.prism(ring, -5, 0, { c: ROSE, mat: MAT.CONCRETE }, { top: false });
    // and a sun
    const paint = { mat: MAT.LANE, solid: false }, up = (pts, c) => b.deck(pts, [], 0.02, { ...paint, c }), SUN = 1.5;
    up(circle(2.1, 20, 0, SUN), PAL.mustard); b.deck(circle(4.3, 30, 0, SUN), [circle(3.7, 30, 0, SUN)], 0.02, { ...paint, c: PAL.stuccoCoral });
    for (let i = 1; i < 12; i++) { const a = i * 30, p = on(a - 7, 4.8), q = on(a + 7, 4.8), t = on(a, i % 3 ? 6 : 6.8); up([p, q, t].map(([x, z]) => [x, SUN + z]), i % 3 ? PAL.mustard : PAL.stuccoCoral); }
    b.at(0, 0, -17.5, 0, () => observatory(b));
    // the rim curls up into a little quarter pipe, so nobody rolls off the edge by accident; it sinks away at the two roads and turns into the walls of the Serpent
    for (const line of shores(0.45 + reach(RIM.h), reach(RIM.h))) {
      const U = [0]; for (let i = 1; i < line.length; i++) U.push(U[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      const road = (i) => line.at(i)[1] < EDGE - 1; rim(b, line, { h: (u, k) => RIM.h * Math.min(1, road(0) ? U[k] / 1.4 : 1, road(-1) ? (U.at(-1) - U[k]) / 1.4 : 1), c: MINT, top: CREAM });
    }
    // manual pads and a rail down the west side, kerb-high ledges down the east side; the middle stays empty for first pushes and first ollies
    const pad = (x, z, yaw, len, c) => b.at(x, 0, z, yaw, () => b.ledge({ w: 2.7, h: 0.23, len, style: { c, mat: MAT.PAINT }, trim: PAL.white }));
    pad(-17, -10, 0, 7, PAL.turquoise); pad(-17, 0.5, 0, 7, PAL.stuccoCoral); pad(-24.5, -9, 0, 9, PAL.mustard);
    b.at(17, 0, 1, 0, () => b.ledge({ w: 0.9, h: 0.23, len: 8, style: { c: PAL.concrete } })); b.at(22, 0, -5, 0, () => b.ledge({ w: 0.9, h: 0.23, len: 6, style: { c: PAL.stuccoCoral, mat: MAT.PAINT } }));
    b.at(-24.5, 0, 3, 0, () => b.rail([[0, 0.34, 0], [0, 0.34, 7]], { c: PAL.hotPink, posts: 3.4 }));
    // round planters with agaves and leaning palms, tucked against the rim; their sides slope, so you roll up instead of stopping dead
    for (const [x, z, s, p] of [[-29.5, 9, 1, 1], [-27, -18, 5, 1], [26, -20, 6, 1]]) b.at(x, 0, z, s * 40, () => {
      b.cyl(0, 0, 0, 2.7, 0.46, 1.7, 12, { c: PAL.white, mat: MAT.CONCRETE }, { cap: false, grind: true }); b.at(0, 0.4, 0, () => b.deck(circle(1.7, 12), [], 0, { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS }));
      b.at(0, 0.4, 0, () => { if (p) palm(b, { h: 7 + (s % 3) * 1.3, seed: s, lean: 1.5, solid: true, fronds: 9 }); for (let k = 0; k < 3; k++) { const q = on(k * 120 + 20, 1); b.at(q[0], 0, q[1], k * 50, () => agave(b, { r: 0.6, seed: s * 7 + k })); } });
    });
    for (const a of [130, 230]) { const [x, z] = on(a, DOME.r - 1.7); b.at(x, 0, z, a + 180, () => post(b, { h: 4.6, c: MINT2 })); }
    for (const [x, z, a] of [[-31.6, 14.6, 114], [31.6, 14.6, 246], [-13, EDGE + 0.5, 160], [13, EDGE + 0.5, 200]]) b.at(x, -1.6, z, a, () => post(b, { h: 6.2, c: MINT2 }));       // these stand outside the rim, out of everybody's way
    b.at(0, 0, -18.5, () => { for (const s of [-1, 1]) lights(b, [s * 7.2, 7.6, 3], [s * 24.5, 6.6, 22], { n: 7, sag: 1.6 }); });
    for (const s of [-1, 1]) b.cyl(s * 24.5, 0, 3.5, 0.09, 6.7, 0.06, 6, { c: MINT2, mat: MAT.METAL, solid: false });
    b.spawn({ id: 'dome', name: 'The Dome', p: [0, 0.02, EDGE - 1], yaw: 0, desc: 'Top of the city. Push once and the red run does the rest.', icon: 'dome', order: 1 });
    b.zone({ name: 'The Dome', sub: 'Best view, worst brakes', box: [-37, -3, -37, 37, 30, 36] });
  });
}
