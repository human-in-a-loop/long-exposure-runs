// Shared bits for the city's buildings: walls, shopfronts, awnings, roofs and reusable signs.
// Everything works in a block's local frame: origin at the block centre, y = 0 on the pavement.
import { ATLAS, shade, mixCol } from '../kit.js';
import { MAT, SURF, PAL } from '../materials.js';
import { rng } from '../../core/math.js';

export const FLOOR = { [MAT.GLASS]: 3.6, [MAT.OFFICE]: 3.6, [MAT.LOFT]: 3.6, [MAT.DECO]: 3.4 };
export const CORAL = 0xff6248, WARM = 0xffb765;
/** Trim that is only for show. */
export const deco = (c, mat = MAT.PLAIN, o) => ({ c, mat, solid: false, ...o });

/**
 * Run fn in the frame of each wall of a rectangle: +x runs along the wall, +z points out to the street, y = 0 stays.
 * which: any of 'n' 's' 'e' 'w'. fn(length, side).
 */
export function walls(b, [x0, z0, x1, z1], which, fn) {
  const F = { s: [x0, z1, 0, x1 - x0], e: [x1, z1, 90, z1 - z0], n: [x1, z0, 180, x1 - x0], w: [x0, z0, 270, z1 - z0] };
  for (const k of which) { const [x, z, a, L] = F[k]; b.at(x, 0, z, a, () => fn(L, k)); }
}

const TAR = [0x7a6d72, 0x8d7468, 0x5f7a7c, 0x9a7a5c, 0x6a6480];
/** Flat roof with a parapet you can see over from above. out: how far a cornice sticks out below the rim, so the rim covers it too; cap: colour of the rim. */
export function roof(b, [x0, z0, x1, z1], y, { h = 0.9, c = TAR[Math.abs(Math.round(x0 * 3 + z1 + y)) % 5], wall = PAL.concrete, t = 0.3, out = 0, cap = wall } = {}) {
  const S = deco(wall, MAT.CONCRETE);
  b.quad([x0 + t, y, z1 - t], [x1 - t, y, z1 - t], [x1 - t, y, z0 + t], [x0 + t, y, z0 + t], { c, mat: MAT.CONCRETE });
  walls(b, [x0, z0, x1, z1], 'nsew', (L) => { b.quad([-out, y + h, out], [L + out, y + h, out], [L - t, y + h, -t], [t, y + h, -t], deco(cap, MAT.CONCRETE)); b.quad([L - t, y, -t], [t, y, -t], [t, y + h, -t], [L - t, y + h, -t], S); });
}

/** Ring that sticks out of a facade: cornices, bands, neon lines. A band under a roof's rim leaves its top (Y) out, or it would lie over the roof like a lid. */
export const band = (b, [x0, z0, x1, z1], y, h, out, style, faces = 'xXyYzZ') => b.box(x0 - out, y, z0 - out, x1 + out, y + h, z1 + out, { solid: false, ...style }, { faces, aoBase: 1 });

/** Sloped fabric awning in the wall frame. Soft to land on. */
export function awning(b, x0, x1, { y = 2.6, rise = 0.75, out = 1.6, c = PAL.flagRed, c2 = PAL.white, n } = {}) {
  const k = n || Math.max(3, Math.round((x1 - x0) / 0.8) | 1), w = (x1 - x0) / k, S = { mat: MAT.PLAIN, surf: SURF.SOFT };
  b.quad([x0, y, out], [x1, y, out], [x1, y + rise, 0], [x0, y + rise, 0], { ...S, c, vis: false });
  for (let i = 0; i < k; i++) { const a = x0 + i * w, q = a + w, C = i % 2 ? c2 : c; b.quad([a, y, out], [q, y, out], [q, y + rise, 0], [a, y + rise, 0], deco(C)); b.quad([a, y - 0.28, out], [q, y - 0.28, out], [q, y, out], [a, y, out], deco(shade(C, 0.92))); }
  b.quad([x1, y, out], [x0, y, out], [x0, y + rise, 0], [x1, y + rise, 0], deco(shade(c, 0.6)));
  for (const s of [0, 1]) { const x = s ? x1 : x0, P = [[x, y, 0], [x, y, out], [x, y + rise, 0]]; b.leaf(P, deco(shade(c, 0.8))); }
}
/** Door with a frame, standing just proud of the wall. */
export function door(b, x, { w = 1.3, h = 2.35, c = PAL.steelGreen, frame = PAL.white, y = 0 } = {}) {
  b.quad([x - w / 2 - 0.12, y, 0.03], [x + w / 2 + 0.12, y, 0.03], [x + w / 2 + 0.12, y + h + 0.12, 0.03], [x - w / 2 - 0.12, y + h + 0.12, 0.03], deco(frame));
  b.quad([x - w / 2, y, 0.05], [x + w / 2, y, 0.05], [x + w / 2, y + h, 0.05], [x - w / 2, y + h, 0.05], deco(c, MAT.METAL));
  b.quad([x - w * 0.28, y + h * 0.45, 0.065], [x + w * 0.28, y + h * 0.45, 0.065], [x + w * 0.28, y + h * 0.88, 0.065], [x - w * 0.28, y + h * 0.88, 0.065], deco(PAL.glassTeal, MAT.CHROME));
}
/** Roller shutter with hazard posts, for docks and garages. */
export function shutter(b, x, { w = 3.2, h = 3, c = PAL.steel, y = 0 } = {}) {
  b.box(x - w / 2 - 0.18, y, 0, x + w / 2 + 0.18, y + h + 0.3, 0.06, deco(PAL.mustard, MAT.METAL), { faces: 'xXYZ' });
  for (let i = 0, n = 6; i < n; i++) b.quad([x - w / 2, y + h * i / n, 0.09], [x + w / 2, y + h * i / n, 0.09], [x + w / 2, y + h * (i + 1) / n, 0.07], [x - w / 2, y + h * (i + 1) / n, 0.07], deco(shade(c, i % 2 ? 1.12 : 0.92), MAT.METAL));
}

/** Signs share an atlas, so one painted sign can hang in several places. Same options as b.sign plus a key. */
export function sign(b, key, o) {
  const M = b._signKeys ??= new Map(), old = M.get(key);
  if (!old) { b.sign(o); M.set(key, { s: b.signs[b.signs.length - 1], o }); return; }
  const { px } = old.s, { w, h, glow, style } = { ...old.o, ...o }, q = [px[0] / ATLAS, px[1] / ATLAS, (px[0] + px[2]) / ATLAS, (px[1] + px[3]) / ATLAS];
  const S = { c: 0xffffff, mat: MAT.SIGN, surf: SURF.NORIDE, solid: false, aux: glow || style?.neon ? 255 : 0 };
  b.quad([w / 2, 0, 0], [-w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0], S, { uv: [[q[0], q[3]], [q[2], q[3]], [q[2], q[1]], [q[0], q[1]]] });
}
const SHOPS = [
  ['PICKLE PALACE', 0x3f7a4f, 0xf6f1e6], ['SOCK EXCHANGE', 0x2b55c9, 0xffd34d], ['LAKE EFFECT ICES', 0xff8fb8, 0x26222e], ['TACO TUESDAYISH', 0xcf3b25, 0xffe2a0], ['NOT A PHASE RECORDS', 0x6b3f74, 0x7ff0e4], ['SECOND BREAKFAST', 0xf2ac2e, 0x26222e],
  ['DOUGHNUT PANIC', 0xff4f8b, 0xfff3d6], ['HALF A HAIRCUT', 0xf6f1e6, 0xe2413c], ['LAUNDRY OR ELSE', 0x25c0b7, 0x26222e], ['MOSTLY LAMPS', 0x26222e, 0xffd34d], ['GULL & GRAVY', 0x7a4334, 0xf0d9a8], ['CACTUS PRACTICE', 0xa6d13f, 0x26222e],
  ['THE HAT SITUATION', 0x4d6b62, 0xffe2a0], ['NOODLE DEPARTMENT', 0xe2413c, 0xf6f1e6], ['FLAT TIRE BIKES', 0x2f7f86, 0xf6f1e6], ['BIG TINY CHAIRS', 0xf0d9a8, 0x6b2f2a], ['WIGS & WAFFLES', 0x8e5aa8, 0xffe2a0], ['FISH? FISH!', 0x1f5f8a, 0x7ff0e4], ['ONE MORE PANCAKE', 0xff8f3f, 0x26222e],
];
/** Shop name board in the wall frame, centred on x. */
export function shopSign(b, x, y, { w = 6.4, h = 0.8 } = {}) {
  const at = b.pt(x, y, 0), seen = (b.shopSigns ??= []), room = SHOPS.map((_, i) => Math.min(1e6 - i, ...seen.filter((q) => q.i === i).map((q) => Math.hypot(q.at[0] - at[0], q.at[2] - at[2])))), i = room.indexOf(Math.max(...room)), [text, bg, fg] = SHOPS[i]; seen.push({ i, at });      // the name whose nearest twin is farthest away
  b.at(x, y, 0.12, 180, () => sign(b, 'shop' + text, { text, w, h, style: { bg, fg, border: fg }, glow: true, back: false, res: 0.55 }));
}

/** Timber water tank on legs. */
export function tank(b, x, y, z, s = 1) {
  const W = deco(PAL.woodDeck, MAT.WOOD); b.at(x, y, z, () => {
    b.cyl(0, 2.2 * s, 0, 1.6 * s, 5.4 * s, 1.55 * s, 10, W, { cap: false, base: true }); b.cyl(0, 5.4 * s, 0, 1.85 * s, 6.7 * s, 0.05, 10, deco(PAL.steelGreen, MAT.METAL), { cap: false });
    for (const h of [2.7, 3.8, 4.9]) b.cyl(0, h * s, 0, 1.66 * s, (h + 0.12) * s, 1.66 * s, 10, deco(PAL.ink), { cap: false });
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(i * s - 0.09, 0, j * s - 0.09, i * s + 0.09, 2.2 * s, j * s + 0.09, deco(PAL.rust, MAT.METAL), { faces: 'xXzZ' });
  });
}
/** Rooftop clutter: stair hut, cooling boxes, vents. */
export function clutter(b, [x0, z0, x1, z1], y, seed, { hut = true, wall = PAL.concreteWarm } = {}) {
  const r = rng(seed * 977 + 3), W = x1 - x0, D = z1 - z0; if (W < 6 || D < 6) return;
  if (hut) { const x = r.range(x0 + 2, x1 - 5), z = r.range(z0 + 2, z1 - 5); b.box(x, y, z, x + 3.2, y + 2.7, z + 3.4, deco(wall, MAT.CONCRETE)); }
  for (let i = 0, n = Math.min(4, Math.round(W * D / 110)); i < n; i++) { const w = r.range(1.4, 2.6), x = r.range(x0 + 1.2, x1 - 4), z = r.range(z0 + 1.2, z1 - 3.4), h = r.range(0.9, 1.7); b.box(x, y, z, x + w, y + h, z + 1.8, deco(PAL.concreteCool, MAT.METAL)); b.cyl(x + w / 2, y + h, z + 0.9, 0.55, y + h + 0.25, 0.5, 7, deco(PAL.steel, MAT.METAL)); }
}
/** Zigzag fire escape in the wall frame. n floors of height h, first landing at y. */
export function fireEscape(b, x, y, n, h = 3.6, w = 3.4) {
  const S = deco(PAL.ink, MAT.METAL, { detail: false }), d = 1.05;
  for (let i = 0; i < n; i++) {
    const Y = y + i * h; b.box(x, Y - 0.07, 0, x + w, Y, d, S, { faces: 'xXyYZ' }); b.box(x, Y + 0.95, d - 0.05, x + w, Y + 1.02, d, S, { faces: 'yYzZ' });
    for (const p of [x, x + w - 0.05]) b.box(p, Y, d - 0.05, p + 0.05, Y + 1, d, S, { faces: 'xXzZ' });
    if (i < n - 1) { const s = i % 2, a = s ? x + w - 0.4 : x + 0.4, e = s ? x + 0.5 : x + w - 0.5; b.leaf([[a, Y, 0.35], [e, Y + h, 0.35], [e, Y + h + 0.16, 0.35], [a, Y + 0.16, 0.35]], S); b.leaf([[a, Y, 0.9], [e, Y + h, 0.9], [e, Y + h + 0.16, 0.9], [a, Y + 0.16, 0.9]], S); b.leaf([[a, Y + 0.08, 0.35], [e, Y + h + 0.08, 0.35], [e, Y + h + 0.08, 0.9], [a, Y + 0.08, 0.9]], S); }
  }
}

/**
 * A street building: shopfronts at pavement level, floors above, cornice, parapet, roof clutter.
 * rect [x0, z0, x1, z1]; shops: sides with shopfronts, other sides keep the wall material; blank: sides against a neighbour, no doors and plain brick above;
 * bare: plain brick upper wall, for painted adverts.
 */
export function building(b, rect, { n = 6, mat = MAT.OFFICE, c = PAL.brickTan, trim = PAL.white, shops = '', blank = '', bare = '', aux = 0, seed = 1, awn = [PAL.flagRed, PAL.white], cornice = 0.35, tanks = 0, escape = '', glassy = PAL.steelGreen, top = true, doors = true } = {}) {
  const [x0, z0, x1, z1] = rect, h = FLOOR[mat] || 3.6, G = 4, F = { n: 'z', s: 'Z', e: 'X', w: 'x' }, H = G + n * h, r = rng(seed * 71 + 11), sides = (s) => [...s].filter((k) => !blank.includes(k)).map((k) => F[k]).join('');
  const plain = [...'nsew'].filter((k) => !shops.includes(k)).join('');
  b.box(x0, 0, z0, x1, 3.2, z1, { c: glassy, mat: MAT.SHOP, aux }, { faces: sides(shops) }); b.box(x0, 0, z0, x1, G, z1, { c: shade(c, 0.85), mat: MAT.BRICK, surf: SURF.NORIDE }, { faces: sides(plain) });
  b.box(x0, 3.2, z0, x1, G, z1, { c: trim, mat: MAT.CONCRETE, surf: SURF.NORIDE }, { faces: sides(shops), aoBase: 0.9 });
  const dull = [...'nsew'].filter((k) => (blank + bare).includes(k)), f = (l) => l.map((k) => F[k]).join('');
  b.box(x0, G, z0, x1, H + 0.9, z1, { c, mat, aux }, { faces: f([...'nsew'].filter((k) => !dull.includes(k))), aoBase: 0.8 }); if (dull.length) b.box(x0, G, z0, x1, H + 0.9, z1, { c: shade(c, 0.92), mat: MAT.BRICK }, { faces: f(dull), aoBase: 0.8 });
  if (cornice) band(b, rect, H + 0.45, 0.5, cornice, { c: trim, mat: MAT.CONCRETE }, 'xXyzZ');
  if (top) roof(b, rect, H, { wall: shade(c, 0.8), h: 0.95, out: cornice, cap: trim }); if (top) clutter(b, rect, H, seed); for (let i = 0; i < tanks; i++) tank(b, r.range(x0 + 3, x1 - 3), H, r.range(z0 + 3, z1 - 3), r.range(0.95, 1.25));
  walls(b, rect, shops, (L, k) => {
    const bays = Math.floor(L / 4), s0 = seed + k.charCodeAt(0);
    for (let i = 0; i < bays; i++) { const q = (i + s0) % 4; if (q === 0) door(b, i * 4 + 2, { c: awn[0] }); if (q === 1 && i < bays - 1) awning(b, i * 4 + 0.2, i * 4 + 7.8, { c: awn[0], c2: awn[1] }); }
    if (bays >= 3) shopSign(b, Math.min(L - 4, 6 + (s0 % 3) * 4), 3.22);
  });
  if (doors) walls(b, rect, [...plain].filter((k) => !blank.includes(k)).join(''), (L) => { if (L > 8) { door(b, L * 0.3, { c: PAL.rust }); if (L > 14) shutter(b, L * 0.62, { w: 3.2, h: 2.9 }); } });
  if (escape) walls(b, rect, escape, (L) => fireEscape(b, L / 2 - 1.7, G + h, Math.min(n - 1, 6), h));
  return H;
}

export { shade, mixCol };
