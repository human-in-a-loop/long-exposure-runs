// The Dome: observatory plaza at the top of the city, where the game starts.
import { MAT, SURF, PAL } from '../../materials.js';
import { DOME } from '../../layout.js';
import { frames, circle } from '../../kit.js';
import { palm, bench, lights } from '../../props.js';
import { serpent, LEAVE } from './serpent.js';
import { skyline, connector } from './roads.js';
import { agave, post } from './bits.js';
import { DEG, lerp } from '../../../core/math.js';

const CREAM = 0xf6e7c4, MINT = 0x72cdb4, MINT2 = 0x58b39c, COPPER = 0xd98a54, TILE = 0xe6d3b0, ROSE = 0xe9a48f;
const on = (deg, r) => [r * Math.sin(deg * DEG), r * Math.cos(deg * DEG)];   // plaza-local [x, z], degrees from south towards east
const local = (p) => [p[0] - DOME.x, p[2] - DOME.z], ang = (p) => Math.atan2(p[0], p[1]) / DEG;

/** Plaza outline: the circle, let in where the Serpent sinks away and squared off where the two roads meet it. */
function outline() {
  const mouth = (rb) => [1, -1].map((sg) => local(rb.lipAt(0, sg))), gaps = [mouth(connector), mouth(skyline)];
  const notch = (i, sg) => Array.from({ length: 9 }, (_, k) => local(serpent.lipAt(LEAVE[i] * k / 8, sg))), L = notch(0, 1), R = notch(1, -1), stops = gaps.map((g) => g.map(ang));
  const arc = (a0, a1) => { const n = Math.max(1, Math.round((a1 - a0) / 5)); return Array.from({ length: n + 1 }, (_, i) => on(lerp(a0, a1, i / n), DOME.r)); };
  const east = ang(L[8]), west = ang(R[8]) + 360, sorted = gaps.map((g, i) => (stops[i][0] < stops[i][1] ? g : g.slice().reverse())), s = stops.map((q) => q.slice().sort((a, c) => a - c));
  const arcs = [[east, s[0][0]], [s[0][1], s[1][0]], [s[1][1], west]];
  return { arcs, ring: [...arc(...arcs[0]).slice(0, -1), ...sorted[0], ...arc(...arcs[1]).slice(1, -1), ...sorted[1], ...arc(...arcs[2]).slice(1), ...R.slice(0, 8).reverse(), ...L.slice(0, 8)] };
}

function observatory(b) {
  const H = 1.02, r = 12.5, a0 = Math.asin(4 / r) / DEG, rim = [...Array.from({ length: 37 }, (_, i) => on(lerp(a0, 360 - a0, i / 36), r)), [-4, 13], [4, 13]];
  b.prism(rim, 0, H, { c: ROSE, mat: MAT.CONCRETE }, { top: { c: CREAM }, grind: true });
  b.at(0, 0, 13, 0, () => b.stairs({ w: 7, n: 6, rails: [0], hubba: true, style: { c: CREAM }, hubbaStyle: { c: PAL.turquoise, mat: MAT.PAINT }, sides: false }));
  for (const s of [-1, 1]) b.at(s * 15.9, 0, 0, s > 0 ? 270 : 90, () => b.bank({ w: 4.4, len: 3.5, h: H - 0.006, deck: 0.35, back: false, style: { c: PAL.stuccoButter, mat: MAT.PAINT } }));
  // drum, cornice, and a dome with an open slot
  b.at(0, H, -1, 0, () => {
    b.cyl(0, 0, 0, 7.02, 6.8, 7.02, 20, { c: CREAM, mat: MAT.DECO, surf: SURF.NORIDE }, { cap: false }); const st = { mat: MAT.PLAIN, solid: false };
    b.cyl(0, 6.8, 0, 7.7, 7.5, 7.7, 20, { ...st, c: PAL.stuccoCoral }, { base: true }); b.cyl(0, 7.5, 0, 7.3, 7.9, 7.3, 20, { ...st, c: CREAM });
    const R = 7, prof = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI / 2; return [R * Math.cos(a), 7.9 + R * 0.96 * Math.sin(a), Math.cos(a), Math.sin(a)]; }), slot = 17;
    for (let i = 0; i < 9; i++) { const w = (360 - slot * 2) / 9, p = slot + i * w; b.revolve(prof, 2, { mat: MAT.METAL, solid: false, c: i & 1 ? MINT2 : MINT }, { a0: p * DEG, a1: (p + w) * DEG }); }
    b.revolve(prof.slice(0, 7).map(([x, y, n, m]) => [x * 0.93, 7.9 + (y - 7.9) * 0.93, n, m]), 6, { ...st, c: 0x2c2740 }, { a0: -0.45, a1: 0.45 });
    for (const s of [-1, 1]) b.tube(prof.map(([x, y]) => [x * 1.01 * Math.sin(s * slot * DEG), y + 0.02, x * 1.01 * Math.cos(slot * DEG)]), 0.2, { ...st, mat: MAT.METAL, c: COPPER }, { seg: 5 });
    b.tube([[0, 10.2, 1], [0, 13.2, 6.6]], 0.95, { ...st, c: PAL.white, mat: MAT.PAINT }, { seg: 8 }); b.tube([[0, 13.1, 6.4], [0, 13.75, 7.6]], 1.2, { ...st, c: COPPER, mat: MAT.METAL }, { seg: 8 }); b.tube([[0, 13.72, 7.58], [0, 13.78, 7.68]], 0.95, { ...st, c: PAL.flagBlue, mat: MAT.GLOW }, { seg: 8 });
    b.cyl(0, 14.5, 0, 0.16, 16.6, 0.05, 5, { ...st, mat: MAT.METAL, c: COPPER }); b.at(0, 15.6, 0, () => b.revolve([[0.05, -0.4], [0.4, 0], [0.05, 0.4]], 8, { ...st, mat: MAT.CHROME, c: PAL.white }, { side: 'out' }));
    b.glow({ p: [0, 13.9, 7.9], c: 0x9fe3ff, r: 3.4, pool: 0 });
    b.box(-1.3, 0, 6.8, 1.3, 2.9, 7.4, { c: PAL.turquoise, mat: MAT.PAINT, surf: SURF.NORIDE }, { faces: 'xXYZ' }); b.quad([-0.95, 0, 7.42], [0.95, 0, 7.42], [0.95, 2.5, 7.42], [-0.95, 2.5, 7.42], { c: 0xffd08a, mat: MAT.GLOW, solid: false }); b.glow({ p: [0, 2.7, 8.2], r: 1.6, pool: 13 });
    b.at(0, 3.35, 7.62, 180, () => b.sign({ text: 'THE DOME', w: 6.4, h: 1.25, style: { bg: '#1f6f6b', fg: '#ffe2a8', border: '#ffe2a8', font: 'block', round: 0.3, neon: true }, back: false }));
  });
}

export function buildDome(b) {
  b.at(DOME.x, DOME.y, DOME.z, 0, () => {
    const { ring, arcs } = outline();
    b.deck(ring, [], 0, { c: TILE, mat: MAT.CONCRETE }); b.prism(ring, -5, 0, { c: ROSE, mat: MAT.CONCRETE }, { top: false });
    // a compass sun painted on the floor, pointing down the hill
    const paint = { mat: MAT.LANE, solid: false }, up = (pts, c) => b.poly(pts.map(([x, z]) => [x, 0.012, z]), { ...paint, c }, {});
    b.with({ ...paint, c: PAL.stuccoCoral }, () => b.deck(circle(5.2, 30, 0, 6), [circle(4.5, 30, 0, 6)], 0.012)); b.with({ ...paint, c: PAL.mustard }, () => b.deck(circle(2.6, 20, 0, 6), [], 0.012));
    for (let i = 0; i < 12; i++) { const a = i * 30, p = on(a - 7, 5.8), q = on(a + 7, 5.8), t = on(a, i % 3 ? 7.6 : 9.6); up([[p[0], 6 + p[1]], [q[0], 6 + q[1]], [t[0], 6 + t[1]]], i % 3 ? PAL.mustard : PAL.stuccoCoral); }
    b.at(0, 0, -17.5, 0, () => observatory(b));
    // the rim curls up into a little quarter pipe, so nobody rolls off the edge by accident; it sinks away at the three exits
    for (const [a0, a1] of arcs) {
      const n = Math.max(6, Math.round((a1 - a0) / 7)), R = 1.3, H = (k) => 0.012 + 0.9 * Math.min(1, k / 2.5, (n - k) / 2.5), d = (h) => Math.sqrt(2 * R * h - h * h), rim = DOME.r - 0.45, F = frames(Array.from({ length: n + 1 }, (_, k) => { const q = on(lerp(a0 + 0.3, a1 - 0.3, k / n), rim - 1.24); return [q[0], 0, q[1]]; }));
      // F runs anticlockwise from above, so the outside of the plaza is on its right
      const curl = (s, k) => { const h = H(k), th = Math.acos(1 - h / R); return Array.from({ length: 5 }, (_, i) => { const a = th * i / 4; return [-R * Math.sin(a), R * (1 - Math.cos(a))]; }); };
      b.sweep(F, curl, { c: MINT, mat: MAT.PAINT }); b.sweep(F, (s, k) => { const h = H(k), x = -d(h); return [[x, h], [x - 0.35, h], [x - 0.35, 0]]; }, { c: CREAM, mat: MAT.CONCRETE }, { smooth: false });
      b.coping(F.slice(3, -3).map((f, k) => { const h = H(k + 3); return [f.p[0] - f.l[0] * d(h), h, f.p[2] - f.l[2] * d(h)]; }), F.slice(3, -3).map((f) => [f.l[0], f.l[2]]), { draw: false });
    }
    // manual pads, west side, and ledges, east side
    const pad = (x, z, yaw, len, c) => b.at(x, 0, z, yaw, () => b.ledge({ w: 2.7, h: 0.23, len, style: { c, mat: MAT.PAINT }, trim: PAL.white }));
    pad(-17, -10, 0, 7, PAL.turquoise); pad(-17, 0.5, 0, 7, PAL.stuccoCoral); pad(-24.5, -4, 0, 9, PAL.mustard);
    b.at(17, 0, 1, 0, () => b.ledge({ w: 0.9, h: 0.42, len: 8, style: { c: PAL.concrete } })); b.at(22, 0, -5, 0, () => b.ledge({ w: 0.9, h: 0.32, len: 6, style: { c: PAL.stuccoCoral, mat: MAT.PAINT } }));
    b.at(-9.8, 0, 13, 0, () => b.rail([[0, 0.34, 0], [0, 0.34, 7]], { c: PAL.hotPink, posts: 3.4 }));
    // round planters with agaves and leaning palms
    for (const [x, z, s, p] of [[-29, 9, 1, 1], [-22, 20, 2, 0], [27, 17, 3, 1], [19, 25.5, 4, 0], [-27, -18, 5, 1], [26, -20, 6, 1]]) b.at(x, 0, z, s * 40, () => {
      b.cyl(0, 0, 0, 1.7, 0.46, 1.7, 12, { c: PAL.white, mat: MAT.CONCRETE }, { cap: false, grind: true }); b.at(0, 0.4, 0, () => b.deck(circle(1.7, 12), [], 0, { c: PAL.dirt, mat: MAT.GRASS, surf: SURF.GRASS }));
      b.at(0, 0.4, 0, () => { if (p) palm(b, { h: 7 + (s % 3) * 1.3, seed: s, lean: 1.5, solid: true, fronds: 9 }); for (let k = 0; k < 3; k++) { const q = on(k * 120 + 20, 1); b.at(q[0], 0, q[1], k * 50, () => agave(b, { r: 0.6, seed: s * 7 + k })); } });
    });
    for (const [x, z, y] of [[-12.5, 25.5, 20], [12.5, 25.5, -20]]) b.at(x, 0, z, y, () => bench(b, { c: PAL.woodDeck }));
    for (const a of [22, 58, 130, 230, 300, 338]) { const [x, z] = on(a, DOME.r - 1.7); b.at(x, 0, z, a + 180, () => post(b, { h: 4.6, c: MINT2 })); }
    b.at(0, 0, -18.5, () => { for (const s of [-1, 1]) lights(b, [s * 7.2, 7.6, 3], [s * 24.5, 6.6, 22], { n: 7, sag: 1.6 }); });
    for (const s of [-1, 1]) b.cyl(s * 24.5, 0, 3.5, 0.09, 6.7, 0.06, 6, { c: MINT2, mat: MAT.METAL, solid: false });
    // striped gateposts at the drop into the Serpent
    for (const s of [-1, 1]) b.at(s * 9.9, 0, 21.4, () => { for (let k = 0; k < 5; k++) b.cyl(0, k * 0.55, 0, 0.36 - k * 0.03, (k + 1) * 0.55, 0.33 - k * 0.03, 10, { c: k & 1 ? PAL.white : [PAL.turquoise, 0, PAL.stuccoCoral, 0, PAL.mustard][k], mat: MAT.PAINT, surf: SURF.NORIDE }, { cap: k === 4 }); b.glow({ p: [0, 3, 0], c: 0xffc987, r: 1.1, pool: 9 }); });
    b.at(0, 5.1, 21.4, 0, () => { for (const s of [-1, 1]) b.cyl(s * 9.9, -2.4, 0, 0.1, 1.9, 0.08, 6, { c: MINT2, mat: MAT.METAL, solid: false }, { cap: false }); b.tube([[-9.9, 1.75, 0], [9.9, 1.75, 0]], 0.05, { c: MINT2, mat: MAT.METAL, solid: false }, { seg: 4, caps: false }); b.sign({ text: 'THE SERPENT', w: 11, h: 1.6, both: true, glow: true, style: { bg: '#ff6f61', fg: '#fff3d6', border: '#fff3d6', font: 'block', round: 0.35 } }); });
    b.spawn({ id: 'dome', name: 'The Dome', p: [0, 0.02, 11.5], yaw: 0, desc: 'Top of the city. The Serpent starts right in front of you.', icon: 'dome', order: 1 });
    b.zone({ name: 'The Dome', sub: 'Observatory plaza', box: [-37, -3, -37, 37, 30, 36] });
  });
}
