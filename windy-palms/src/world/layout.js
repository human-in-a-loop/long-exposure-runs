// The map of Windy Palms. +X east, +Z south, metres. Lake to the west, hills north and east, dry channel to the south.
//
//            N hills: Dome, Serpent, Gravity Ave, letters, Skyline Drive
//   lake | beach | C1 | C2 | C3 | C4 | C5 | C6 | C7 | E hills, dam
//            river row between R2 and R3; Big Shoulders in R5; the Ditch below R5
import { spline } from './kit.js';
import { clamp, smoothstep, fbm2, noise2, lerp } from '../core/math.js';

export const ROAD_W = 14;            // kerb to kerb
export const KERB = 0.15;            // blocks sit this high; park plots are flush with the road (y = 0)
export const WATER_Y = -6;           // lake and river surface
export const XR = [-280, -200, -120, -40, 40, 120, 200, 280];   // north-south road centre lines
export const ZR = [-200, -120, -40, 40, 120, 200, 280];         // east-west road centre lines
export const CITY = { x0: -287, x1: 287, z0: -207, z1: 287 };   // everything flat at y = 0
export const BOUNDS = [-460, -556, 466, 466];                   // x0, z0, x1, z1: the city and its hills; the coast and the sea carry on beyond
export const OCEAN = [-34000, -4750, 4600, 3750];                // as far out as anyone may go before being brought back
export const RIVER = { x0: -303, x1: 193, z0: -33, z1: 33, walkY: -4.5, walkW: 11 };   // water between the two riverwalks
export const BEACH = { x0: -430, x1: -303, z0: -207, z1: 287 }; // sand; promenade is x -303..-287 at y = 0
export const SOUTH = { x0: -372, x1: 300, z0: 387, z1: 466 };   // flat strip beyond the Ditch: freeway, warehouses, pylons

const col = (i) => [XR[i] + 7, XR[i + 1] - 7];
const ROWS = { R1: [-193, -127], R2: [-113, -47], RV: [-33, 33], R3: [47, 113], R4: [127, 193], R5: [207, 273] };
const R = (c0, c1, row, o = {}) => ({ x0: col(c0 - 1)[0], x1: col(c1 - 1)[1], z0: ROWS[row][0], z1: ROWS[row][1], ...o });

/** Park plots: the city leaves these rectangles completely empty and the park draws everything inside, ground included, flush at y = 0 on every edge. */
export const PLOTS = {
  serpentPlaza: { x0: -113, x1: -47, z0: -207, z1: -127 },
  chrome: R(3, 3, 'R3'),
  rooftops: R(4, 4, 'R3'),
  loop: R(6, 6, 'R3'),
  glazed: R(2, 2, 'R4'),
  lowEnd: { x0: 47, x1: 113, z0: 113, z1: 160 },               // includes the closed street under the L
  deepDish: R(6, 7, 'R4'),
  bigDrop: R(6, 7, 'R5'),                                      // tower and kicker; rider travels west
  bigLand: R(2, 5, 'R5'),                                      // landing hill, run-out and giant quarter
  sandbar: { x0: -359, x1: -303, z0: 47, z1: 187 },            // concrete plinth on the beach, y = 0
  ditch: { x0: -380, x1: 296, z0: 287, z1: 387 },              // river channel; y = 0 along z = 287 and z = 387
};
/** Ordinary city blocks: raised KERB, pavement ring 4 m wide, then buildings of the given type. */
export const BLOCKS = [
  R(1, 1, 'R1', { id: 'C1R1', type: 'hotel' }), R(2, 2, 'R1', { id: 'C2R1', type: 'lofts' }), R(4, 4, 'R1', { id: 'C4R1', type: 'midrise' }), R(5, 5, 'R1', { id: 'C5R1', type: 'midrise' }), R(6, 6, 'R1', { id: 'C6R1', type: 'bungalows' }), R(7, 7, 'R1', { id: 'C7R1', type: 'bungalows' }),
  R(1, 1, 'R2', { id: 'C1R2', type: 'deco' }), R(2, 2, 'R2', { id: 'C2R2', type: 'lofts' }), R(3, 3, 'R2', { id: 'C3R2', type: 'corncobs' }), R(4, 4, 'R2', { id: 'C4R2', type: 'xbrace' }), R(5, 5, 'R2', { id: 'C5R2', type: 'blackstep' }), R(6, 6, 'R2', { id: 'C6R2', type: 'midrise' }), R(7, 7, 'R2', { id: 'C7R2', type: 'lowrise' }),
  R(7, 7, 'RV', { id: 'C7RV', type: 'market' }),
  R(1, 1, 'R3', { id: 'C1R3', type: 'deco' }), R(2, 2, 'R3', { id: 'C2R3', type: 'midrise' }), R(5, 5, 'R3', { id: 'C5R3', type: 'glass' }), R(7, 7, 'R3', { id: 'C7R3', type: 'theatre' }),
  R(1, 1, 'R4', { id: 'C1R4', type: 'beachshops' }), R(3, 3, 'R4', { id: 'C3R4', type: 'diner' }), R(4, 4, 'R4', { id: 'C4R4', type: 'lowrise' }), { x0: 47, x1: 113, z0: 160, z1: 193, id: 'C5R4', type: 'lowrise' },
  R(1, 1, 'R5', { id: 'C1R5', type: 'parking' }),
];

/**
 * Road pieces between neighbouring crossings. axis 'z' runs north-south at x = c, axis 'x' runs east-west at z = c.
 * jump: the Melrose bridge is stuck half open. Skaters jump it; traffic keeps off that piece.
 */
export const ROADS = (() => {
  const gone = new Set(['z-120@200', 'z-40@200', 'z40@200', 'z200@200', 'z200@120', 'x-200@-120', 'x120@40']), out = [];
  for (const c of XR) for (let i = 0; i < ZR.length - 1; i++) if (!gone.has(`z${c}@${ZR[i]}`)) out.push({ axis: 'z', c, a: ZR[i], b: ZR[i + 1], bridge: ZR[i] === -40 && c < 193, jump: ZR[i] === -40 && c === -40 });
  for (const c of ZR) for (let i = 0; i < XR.length - 1; i++) if (!gone.has(`x${c}@${XR[i]}`)) out.push({ axis: 'x', c, a: XR[i], b: XR[i + 1], bridge: false });
  return out;
})();
export const hasRoad = (axis, c, a) => ROADS.some((r) => r.axis === axis && r.c === c && r.a === a);
export const STREETS = { x: { '-200': 'Skyline Ave', '-120': 'Wacker & Vine', '-40': 'Upper River Dr', 40: 'Lower River Dr', 120: 'Low End St', 200: 'Pulaski Palms Blvd', 280: 'Levee Rd' }, z: { '-280': 'Lakeshore Blvd', '-200': 'Rush St', '-120': 'Wabash Way', '-40': 'Melrose', 40: 'Gravity Ave', 120: 'Halsted', 200: 'Fairfax', 280: 'Canyon Rd' } };

/** Elevated railway: closed loop above the streets x = +-120 and z = +-120. y is the top of the running rails. */
export const EL = (() => {
  const y = 7.4, h = 120, r = 17, pts = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 10; i++) { const a = (a0 + i / 10) * Math.PI / 2; pts.push([sx * (h - r) + r * Math.cos(a), y, sz * (h - r) + r * Math.sin(a)]); }
  return { y, halfWidth: 4.2, gauge: 1.5, tracks: [-1.9, 1.9], pts, stations: [{ x: 0, z: -120, name: 'State & Sunset' }, { x: -120, z: 80, name: 'Chrome Plaza' }] };
})();

/**
 * Feet of the elevated railway: [x, z] pairs either side of the track, clear of every crossing. city.js draws them (0.5 m square
 * steel posts from the ground to the deck underside at y 6.4); anything built below the tracks should work around or with them.
 */
export const EL_POSTS = (() => {
  const out = [], near = (v) => XR.some((r) => Math.abs(v - r) < 10.5);
  for (let v = -96; v <= 96.1; v += 12.8) { if (near(v)) continue; for (const s of [-120, 120]) for (const o of [-5.4, 5.4]) { out.push([v, s + o]); if (Math.abs(v) > 34) out.push([s + o, v]); } }
  return out.filter(([x, z]) => !(x > 113 && z > 113) && !(Math.abs(z) < 47 && Math.abs(x) > 100));
})();

// ---------------------------------------------------------------- hills
export const DOME = { x: -60, z: -470, y: 104, r: 36 };          // observatory plaza: build a floor at y over this disc, bare ground sits 0.8 m or more below
export const GRAVITY_TOP = { x: 40, z: -418, y: 86, r: 13 };     // head of Gravity Ave, flat
/**
 * Hillside ribbons: centre line sampled every 2 m, half width, and how the ground should hug them.
 * Terrain is cut or filled to stay just under these, so whatever is built on them has solid ground alongside.
 */
export const RIBBONS = {
  serpent: { hw: 9, pts: serpentLine() },
  skyline: { hw: 6.5, pts: spline([[-26, 104, -478], [14, 103.4, -488], [74, 100.5, -490], [138, 95, -474], [208, 87.5, -490], [284, 77.5, -482], [324, 67, -436], [292, 57.5, -392], [222, 49.5, -384], [174, 41, -352], [198, 32, -318], [266, 23.5, -312], [314, 14.5, -286], [308, 7, -252], [286, 1.8, -230], [280, 0, -207]], 2) },
  gravity: { hw: 9, pts: gravityLine() },
  connector: { hw: 4, pts: spline([[-26, 104, -462], [6, 98, -448], [28, 90, -432], [40, 86, -424]], 2) },
};
/** The Serpent: long traverses joined by round hairpins, steepest in the middle, easing out into the plaza. */
function serpentLine() {
  const bend = (cx, cz, r, a0, a1) => { const n = Math.max(2, Math.round(Math.abs(a1 - a0) / 30)); return Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.sin(a), 0, cz + r * Math.cos(a)]; }); };
  const plan = spline([[-60, 0, -448], [-60, 0, -436], ...bend(-84, -418, 24, 90, 0).slice(1), [-111, 0, -394], ...bend(-134, -370, 24, 180, 360), [-112, 0, -346], [-84, 0, -338], ...bend(-42, -310, 25, 180, 0), [-72, 0, -284.6], [-100, 0, -283], ...bend(-122, -257, 25, 180, 360), ...bend(-105, -207, 25, 180, 90)], 2);
  const L = (plan.length - 1), ease = 0.085;                                       // height falls at a constant grade with soft ends
  const g = (t) => { const k = 1 / (1 - ease); return t < ease ? k * t * t / (2 * ease) : t > 1 - ease ? 1 - k * (1 - t) * (1 - t) / (2 * ease) : k * (t - ease / 2); };
  return plan.map((p, i) => [p[0], 104 * (1 - g(i / L)), p[2]]);
}
/** Gravity Ave side profile from the top: steep pitches with flat cross-streets between them. */
export function gravityProfile() { return { top: -405, drops: [{ z0: -405, z1: -363, y0: 86, y1: 64 }, { z0: -353, z1: -312, y0: 64, y1: 42 }, { z0: -302, z1: -258, y0: 42, y1: 18 }, { z0: -249, z1: -212, y0: 18, y1: 0 }] }; }
function gravityLine() { const g = gravityProfile(), out = []; for (let z = -418; z <= -207; z += 2) { let y = 86; for (const d of g.drops) { if (z >= d.z1) y = d.y1; else if (z > d.z0) y = lerp(d.y0, d.y1, (z - d.z0) / (d.z1 - d.z0)); } out.push([40, y, z]); } return out; }

/** Dam at the east end of the Ditch. The spillway runs west (towards -X) from the crest down to the channel floor. */
export const DAM = { crestX: 372, crestY: 50, footX: 296, footY: -5.6, z0: 311, z1: 363, lakeY: 47.5, backX: 384 };
export const DITCH_FLOOR = (x) => lerp(-5.75, -5.6, clamp((x + 360) / 650, 0, 1));   // channel floor height, just above lake level at the mouth
export const LETTERS = { x0: 66, x1: 170, z: -426, text: 'WINDY PALMS', h: 13 };         // big white letters, facing south

/** Pacifigan Pier: timber deck at y = 0 on piles, west of the promenade. */
export const PIER = { x0: -424, x1: -303, z0: -160, z1: -112 };
/** Ferris wheel near the end of the pier. It turns in the plane x = const. city.js draws the legs, life/ draws the turning wheel. */
export const WHEEL = { x: -396, y: 20.5, z: -136, r: 16.5, cabins: 14 };

/** Beach profile west of the promenade. */
export const beachY = (x) => (x >= BEACH.x1 ? 0 : x > -372 ? -6 * Math.pow((BEACH.x1 - x) / 69, 1.35) : -6 - (-372 - x) * 0.07);

function wild(x, z) {
  const dn = Math.max(0, CITY.z0 - z), de = Math.max(0, x - CITY.x1), hn = 122 * smoothstep(0, 285, dn), he = 84 * smoothstep(0, 175, de);
  let h = Math.cbrt(hn * hn * hn + he * he * he); const far = Math.max(dn, de), A = smoothstep(8, 130, far);
  h += A * (30 * (fbm2(x / 95 + 3.1, z / 95 - 7.7, 4) - 0.5) + 16 * (0.5 - Math.abs(noise2(x / 46 + 40, z / 46) - 0.5) * 2) - 6);
  h = Math.max(h, 0);
  if (x < -300) h = lerp(-9, h, smoothstep(-404, -300, x));                               // cliffs into the lake
  return h;
}
const SAMPLES = (() => { const s = []; for (const k in RIBBONS) RIBBONS[k].pts.forEach((p, i) => { if (i % 2 === 0) s.push([p[0], p[1], p[2], RIBBONS[k].hw + 5]); }); for (let x = DAM.crestX + 2; x >= 288; x -= 6) { const t = clamp((DAM.crestX - x) / (DAM.crestX - DAM.footX), 0, 1), y = lerp(DAM.crestY, DAM.footY, t); for (let z = DAM.z0; z <= DAM.z1; z += 13) s.push([x, Math.min(y, DAM.crestY * (1 - t) ** 1.7 + DAM.footY), z, 14]); } return s; })();

/**
 * Hillside height. 0 over the whole flat city. Use hillY() for anything standing on the hills and beachY() on the sand.
 */
export function hillY(x, z) {
  if (x >= CITY.x0 && x <= CITY.x1 && z >= CITY.z0 && z <= CITY.z1) return 0;
  let h = wild(x, z), hi = Infinity, lo = -Infinity;
  for (const s of SAMPLES) {
    const dx = x - s[0], dz = z - s[2]; if (dx > 150 || dx < -150 || dz > 150 || dz < -150) continue;
    const d = Math.max(0, Math.sqrt(dx * dx + dz * dz) - s[3]); const a = s[1] - 1.3 + d * 1.15, b = s[1] - 3.2 - d * 0.85; if (a < hi) hi = a; if (b > lo) lo = b;
  }
  for (const p of [DOME, GRAVITY_TOP]) { const d = Math.hypot(x - p.x, z - p.z); h = lerp(p.y - 0.8, h, smoothstep(p.r + 2, p.r + 26, d)); }
  h = clamp(h, Math.min(lo, hi), hi);
  if (x > DAM.backX - 6 && z > 250) { const d = Math.max(0, DAM.z0 - 26 - z, z - DAM.z1 - 26); h = Math.min(h, 38 + d * 1.1 + Math.max(0, DAM.backX - x) * 4); }   // reservoir basin
  return h;
}

/** Streets, lanes and spots for the traffic system: right-hand traffic, lane centres 3.3 m from the middle. */
export const LANE = 3.3;
/** Area names shown when you roll into them: first match wins. y0 / y1 optional. */
export const AREAS = [
  { name: 'Halsted Hills', sub: 'Downhill from here', box: [-430, 8, -556, 466, 400, -207] }, { name: 'The Loop', sub: 'You always end up back here', box: [-127, -2, -207, 127, 400, 47] }, { name: 'The Riverwalk', sub: 'Mind the wet bit', box: [-303, -7, -33, 193, -1, 33] },
  { name: 'Pulaski Palms', sub: 'More ramps than parking', box: [-287, -2, 113, 287, 60, 207] }, { name: 'Lakeshore', sub: 'Lake effect, no snow', box: [-303, -7, -207, -193, 60, 287] }, { name: 'Sandbar Beach', sub: 'Technically a lake', box: [-430, -7, -207, -303, 40, 287] },
  { name: 'Fairfax Flats', sub: 'Dry pools, warm nights', box: [113, -2, -207, 287, 90, 113] }, { name: 'The Ditch', sub: 'No swimming', box: [-380, -8, 287, 300, 40, 387] }, { name: 'Chrome District', sub: 'Shiny on purpose', box: [-207, -2, 33, 127, 120, 127] },
];
