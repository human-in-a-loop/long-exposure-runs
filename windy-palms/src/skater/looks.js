// The six locals: who they are, what they wear and what they ride.
import { Figure, S, FAB } from './body.js';
import { hoodie, tee, bowling, puffer, trackTop, holiday, bottoms, dungarees, kneePads, hotdog, HAIR, HATS } from './clothes.js';

export const LOOKS = [
  {
    id: 'marz', name: 'Marz', tag: 'Loud hoodie, louder landings', skin: 0xa8683f, hair: 0x3a2018, accent: 0xff6f5e,
    body: { h: 1, head: 1.04, sh: 1, bulk: 1 }, face: { eye: 0x5a3216, cheek: 0.8, lash: 1, mouth: { kind: 'grin', w: 0.036, y: -0.55, c: 0x6e2a2c }, brow: { tilt: 0.12, arch: 0.07, cock: 1 }, freckles: 1, lid: 0.12 },
    board: { art: 'orbit', a: 0x2b2f7a, b: 0xff7f5c, c: 0xf6cf5a, wheel: 0x25c0b7, ply: 0xf2ac2e, truck: 0xcdd3dc },
    wear(F, top = hoodie) { top(F, { c: 0xf26d5b, lining: 0xf2ac2e, cord: 0xfff4e0 }); bottoms(F, { c: 0x2f7f86, m: FAB.CLOTH, wide: 1.1, pocket: 0x2a7078, taper: 1.02 }); F.shoes({ up: 0xf6cf5a, toe: 0xfff4e0, sole: 0xfff4e0, stripe: 0xf26d5b, collar: 0x2f7f86, lace: 0xffffff }); F.hands(); HAIR.curls(F, { tip: 0x7a3f22 }); HATS.band(F, { c: 0x25c0b7 }); },
  },
  {
    id: 'dot', name: 'Dot', tag: 'Small, wired, unstoppable', skin: 0xf0c3a0, hair: 0x26202e, accent: 0x57d0c0,
    body: { h: 0.84, head: 1.2, leg: 0.94, torso: 0.95, sh: 0.9, hip: 0.95, bulk: 0.92, arm: 0.98 }, neck: 0.044, face: { eye: 0x2d5c4a, cheek: 1.1, jaw: 0.95, lash: 1, mouth: { kind: 'smirk', w: 0.024, y: -0.58, c: 0xb5545a }, brow: { tilt: 0.0, arch: 0.05, y: 0.27, w: 0.0062 }, nose: { w: 0.016, h: 0.018, l: 0.022, y: -0.26 }, lid: 0.0 },
    board: { art: 'dots', a: 0x57d0c0, b: 0xffffff, c: 0xff4f8b, wheel: 0xff4f8b, ply: 0x57d0c0, truck: 0xf6f1e6 },
    wear(F, top) { const st = S(0xfff4e0, FAB.CLOTH, 0.5), t = (top || tee)(F, { tuck: true, hem: F.j.hips[1] + 0.045, c: 0xf6b93b, trim: 0xf26d3b, len: 0.2, paint: (k) => (k < 6.2 && Math.floor(k * 2) % 2 ? st : undefined) }); dungarees(F, { c: 0x3f62b8, wide: 1.14, cuff: 0xa9c0ea, len: 0.1, button: 0xf6cf5a }, t); F.shoes({ up: 0xff4f8b, toe: 0xffffff, sole: 0xffffff, collar: 0xffb3cf, high: 1, lace: 0x57d0c0 }); F.hands(F.skin, 1.05); HAIR.bob(F, {}); HATS.headphones(F, { c: 0x57d0c0, pad: 0x2a2433, dot: 0xf6cf5a }); },
  },
  {
    id: 'pete', name: 'Pilsen Pete', tag: 'League night legend, 1987 to now', skin: 0xd79a70, hair: 0x4a2f22, accent: 0xf2ac2e,
    body: { h: 0.99, head: 1.02, leg: 0.97, torso: 1.04, sh: 1.12, bulk: 1.16, belly: 0.42, hip: 1.05 }, neck: 0.06, face: { eye: 0x3f6b8a, cheek: 0.9, jaw: 1.12, moustache: 1, nose: { w: 0.027, h: 0.03, l: 0.036, y: -0.25, red: 1 }, mouth: { kind: 'smirk', y: -0.72, w: 0.026 }, brow: { tilt: -0.02, arch: 0.06, w: 0.0105, cock: 1 }, lid: 0.42 },
    board: { art: 'pins', a: 0x7a1f2b, b: 0xf6f1e6, c: 0xf2ac2e, wheel: 0xf2ac2e, ply: 0xcf3b25, truck: 0x3a3640 },
    wear(F, top = bowling) { top(F, { c: 0x1f9c93, panel: 0xf8e7c0, badge: 0xf8e7c0, collar: 0xf2ac2e, button: 0xf2ac2e, hem: F.j.hips[1] - 0.1 }); bottoms(F, { c: 0xb5432f, m: FAB.CLOTH, len: F.j.thighL[1] - 0.185, wide: 1.0, trim: 0xf8e7c0 }); const K = F.j.shinL[1], w = S(0xf8f3e6, FAB.RIB, 0.3), r = S(0xf2ac2e, FAB.RIB, 0.2), r2 = S(0xb5432f, FAB.RIB, 0.2); F.bareLeg(F.j.thighL[1] - 0.12, [[2, F.skin], [K - 0.07, w], [K - 0.095, r], [K - 0.115, w], [K - 0.13, r2], [K - 0.15, w]]); F.shoes({ up: 0xf8e7c0, toe: 0xb5432f, sole: 0xc98744, stripe: 0x1f9c93, collar: 0x1f9c93, lace: 0xb5432f }); F.hands(F.skin, 1.08); HAIR.slick(F); HATS.visor(F, { c: 0xf2ac2e, brim: 0xf6cf5a }); },
  },
  {
    id: 'echo', name: 'Echo', tag: 'Says nothing. Lands everything', skin: 0x5a3626, hair: 0xe9dcc0, accent: 0xb58cf0,
    body: { h: 1.075, head: 0.94, leg: 1.07, torso: 1.0, sh: 1.06, bulk: 0.98, hip: 0.96, arm: 1.05 }, neck: 0.047, face: { eye: 0x2a1a14, cheek: 0.4, jaw: 1.04, nose: { w: 0.025, h: 0.025, l: 0.027 }, mouth: { kind: 'smirk', w: 0.032, y: -0.6, c: 0x3a1a1c, lip: 0x7c4640 }, brow: { tilt: 0.06, arch: 0.04, w: 0.0065, c: 0xd8c8a4 }, lid: 0.5 },
    board: { art: 'rings', a: 0x17151f, b: 0xb58cf0, c: 0xeef2f6, wheel: 0xb58cf0, ply: 0x8d5fd0, truck: 0x25222c },
    wear(F, top = puffer) { top(F, { c: 0xa9b8cc, seam: 0x5d6a86, rib: 0x4c4a5a, lining: 0x8d5fd0, zip: 0x8d5fd0 }); bottoms(F, { c: 0x5b4a86, m: FAB.CLOTH, wide: 1.16, stack: 1.5, len: 0.06 }); F.shoes({ up: 0x2b2733, toe: 0x2b2733, sole: 0xf6f1e6, stripe: 0xc3ccd8, lace: 0xb58cf0, collar: 0x5b4a86, high: 1 }); F.hands(); HAIR.buzz(F); HATS.hoops(F, { c: 0xe8ecf2 }); },
  },
  {
    id: 'abuela', name: 'Abuela Fuego', tag: 'Dropped in before you were born', skin: 0xc08560, hair: 0xf3eee6, accent: 0xff4f8b,
    body: { h: 0.93, head: 1.08, leg: 0.95, torso: 0.98, sh: 0.97, bulk: 1.06, belly: 0.16, hip: 1.1 }, neck: 0.047, face: { eye: 0x3a2214, cheek: 1.2, lash: 1, nose: { w: 0.021, h: 0.025, l: 0.03 }, mouth: { kind: 'smirk', w: 0.031, y: -0.6, c: 0xc02848, lip: 0xe0405e }, brow: { tilt: 0.2, arch: 0.05, c: 0xb8aea4, cock: 1 }, lid: 0.3, lidC: 0x9a6a9a },
    board: { art: 'flames', a: 0x231a2c, b: 0xff5a2c, c: 0xf6cf5a, wheel: 0xf6f1e6, ply: 0xff4f8b, truck: 0xf2ac2e },
    wear(F, top = trackTop) { top(F, { c: 0xc72b6c, stripe: 0xffd45e, rib: 0x8f1f58 }); bottoms(F, { c: 0xc72b6c, m: FAB.CLOTH, stripe: 0xffd45e, wide: 1.04, taper: 0.86, stack: 0.8 }); kneePads(F, 0x2c2833, 0xffd45e); F.shoes({ up: 0xffffff, toe: 0xffffff, sole: 0xffd45e, stripe: 0xc72b6c, collar: 0xff9ac0, lace: 0xc72b6c }); F.hands(); HAIR.bun(F, { tie: 0xffd45e, sticks: 0x25c0b7 }); HATS.glasses(F, { c: 0x25c0b7, r: 0.041, e: 2.8 }); HATS.hoops(F, { c: 0xf2c14e }); },
  },
  {
    id: 'frank', name: 'Frank Jr.', tag: 'Lost a bet. Kept the costume', skin: 0xeab48c, hair: 0xb5622e, accent: 0xffc22e,
    body: { h: 1.0, head: 1, leg: 1.02, torso: 1, sh: 1.04, bulk: 1, hip: 1 }, face: { eye: 0x4f7a3a, cheek: 1.0, freckles: 1, nose: { w: 0.021, h: 0.022, l: 0.028 }, mouth: { kind: 'grin', w: 0.038, y: -0.5, c: 0x7c2f35 }, brow: { tilt: -0.16, arch: 0.07, w: 0.0085 }, lid: 0.0 },
    board: { art: 'mustard', a: 0xe0432e, b: 0xffc22e, c: 0x6da544, wheel: 0x6da544, ply: 0xe9b56a, truck: 0xcdd3dc },
    wear(F, top) { top?.(F, { under: true }); hotdog(F, { sausage: 0xc7452f, bun: 0xdf9c4e, crumb: 0xf8dfae, mustard: 0xffc22e }); if (!top) F.bareArm(-0.03, S(0xf8f3e6, FAB.CLOTH, 0.5)); bottoms(F, { c: 0x8c2f28, m: FAB.CLOTH, wide: 0.86, taper: 0.8, stack: 0.8, len: 0.085 }); F.shoes({ up: 0x6da544, toe: 0xffc22e, sole: 0xf6f1e6, stripe: 0xffffff, collar: 0xffc22e, lace: 0xffffff }); F.hands(S(0xffffff, FAB.CLOTH, 0.3), 1.14); },
  },
  // ------------------------------------------------------------ outfits earned from the passport; they keep their own clothes on
  {
    id: 'cosmo', name: 'Cosmo', tag: 'Been up. Liked it', unlock: { rank: 0.2 }, skin: 0x8d5a3a, hair: 0x1f1a1c, accent: 0xff7a1f,
    body: { h: 1.02, head: 1.06, sh: 1.04, bulk: 1.08 }, face: { eye: 0x2a1a14, cheek: 0.7, mouth: { kind: 'grin', w: 0.034, y: -0.55, c: 0x5a2628 } },
    board: { art: 'orbit', a: 0x0d0f24, b: 0xe8ecf4, c: 0xff7a1f, wheel: 0xff7a1f, ply: 0xcdd3dc, truck: 0xf6f1e6 },
    wear(F) { puffer(F, { c: 0xf2f4f8, seam: 0xff7a1f, rib: 0x8a93a6, lining: 0xff7a1f, zip: 0xff7a1f }); bottoms(F, { c: 0xe4e8f0, m: FAB.CLOTH, wide: 1.2, stack: 1.4, len: 0.08, stripe: 0xff7a1f }); F.shoes({ up: 0xb9c2d0, toe: 0x8a93a6, sole: 0x4a5266, stripe: 0xff7a1f, high: true }); F.hands(S(0xf2f4f8, FAB.CLOTH, 0.3), 1.15); HAIR.buzz(F); HATS.headphones(F, { c: 0xff7a1f, pad: 0xf2f4f8, dot: 0x25c0b7 }); },
  },
  {
    id: 'marina', name: 'Marina Tide', tag: 'Smells faintly of kelp', unlock: { rank: 0.4 }, skin: 0xd9a27a, hair: 0x243a4a, accent: 0x25c0b7,
    body: { h: 0.98, head: 1.03, leg: 1.04, sh: 0.95, bulk: 0.94, hip: 1.02 }, face: { eye: 0x1f7a8a, cheek: 0.9, lash: 1, mouth: { kind: 'smirk', w: 0.026, y: -0.55, c: 0x7a3a48 } },
    board: { art: 'rings', a: 0x0a3a4a, b: 0x35e0d0, c: 0xf6f1e6, wheel: 0x35e0d0, ply: 0x1f7a8a, truck: 0xcdd3dc },
    wear(F) { trackTop(F, { c: 0x17303c, stripe: 0x35e0d0, rib: 0x0c1c26, zip: 0x35e0d0 }); bottoms(F, { c: 0x17303c, m: FAB.CLOTH, stripe: 0x35e0d0, wide: 0.9, taper: 0.8, stack: 0.2 }); F.shoes({ up: 0x25c0b7, toe: 0x17303c, sole: 0xf6f1e6, stripe: 0xf6f1e6 }); F.hands(S(0x17303c, FAB.RUBBER, 0.2)); HAIR.bun(F, {}); HATS.glasses(F, { c: 0x35e0d0, lens: 0x9fe8ff, r: 0.042, e: 2.2 }); },
  },
  {
    id: 'courier', name: 'Speedy Sal', tag: 'Your parcel is nearly there', unlock: { jobs: 5 }, skin: 0xc68a62, hair: 0x6a2a1a, accent: 0xf6c738,
    body: { h: 0.96, head: 1.05, leg: 1.02, sh: 1.0, bulk: 1.0 }, face: { eye: 0x3a2214, cheek: 1.0, freckles: 1, mouth: { kind: 'grin', w: 0.036, y: -0.55, c: 0x6e2a2c } },
    board: { art: 'pins', a: 0x1f5a3a, b: 0xf6c738, c: 0xf6f1e6, wheel: 0xf6c738, ply: 0x2f8a5a, truck: 0x3a3640 },
    wear(F) { tee(F, { c: 0xf6c738, trim: 0x1f5a3a }); F.bareArm(-0.03); bottoms(F, { c: 0x1f5a3a, m: FAB.CLOTH, len: F.j.thighL[1] - 0.2, wide: 1.05, trim: 0xf6c738, pocket: 0x17462d }); F.bareLeg(F.j.thighL[1] - 0.14, [[2, F.skin], [F.j.shinL[1] - 0.1, S(0xf6f1e6, FAB.RIB, 0.3)]]); F.shoes({ up: 0x3a3640, toe: 0xf6c738, sole: 0xf6f1e6, stripe: 0xf6c738, high: true }); F.hands(); HAIR.slick(F); HATS.visor(F, { c: 0x1f5a3a, brim: 0xf6c738 }); },
  },
  {
    id: 'mayor', name: 'The Mayor', tag: 'Ran unopposed. Still nervous', unlock: { rank: 0.62 }, skin: 0xe0ac84, hair: 0xd9d4cc, accent: 0xf2c02e,
    body: { h: 1.0, head: 1.02, torso: 1.05, sh: 1.08, bulk: 1.12, belly: 0.3 }, face: { eye: 0x2f4a7a, cheek: 1.1, moustache: 1, mouth: { kind: 'grin', w: 0.034, y: -0.55, c: 0x6e2a2c } },
    board: { art: 'flames', a: 0x3a2a08, b: 0xf2c02e, c: 0xfff4c0, wheel: 0xf2c02e, ply: 0xd9a520, truck: 0xf2e6b0 },
    wear(F) { trackTop(F, { c: 0xe0ac20, stripe: 0xfff4c0, rib: 0x9a7410, zip: 0xfff4c0 }); bottoms(F, { c: 0xe0ac20, m: FAB.CLOTH, stripe: 0xfff4c0, wide: 1.08, taper: 0.9, stack: 0.8 }); F.shoes({ up: 0xf2c02e, toe: 0xfff4c0, sole: 0xfff4e0, stripe: 0x9a7410 }); F.hands(); HAIR.slick(F); HATS.glasses(F, { c: 0xf2c02e, lens: 0x3a2a08, r: 0.038 }); },
  },
];

/** What the player can put on over anybody's trousers. */
export const TOPS = [{ id: 'holiday', name: 'Holiday shirt', top: holiday }, { id: 'own', name: 'Their own clothes' }];
/** Build the mesh data and skeleton for a look (worked out once per look and top). */
export function figure(look, top) { const T = TOPS.find((t) => t.id === top)?.top, k = look.id + (T ? top : ''); let f = cache.get(k); if (!f) { const F = new Figure(look); F.head(); look.wear(F, T); cache.set(k, f = { rig: F.rig, mesh: F.m.bake(F.rig.h) }); } return f; }
const cache = new Map();
