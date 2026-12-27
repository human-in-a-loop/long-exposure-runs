// The shape of the island: an uneven oval round the city, with a bay on the west where the beach already was. Plain
// numbers, so the ground, the water, the shader that draws the surf and the map all agree about where the shore is.
import { smoothstep, lerp } from '../core/math.js';
import { seafloor } from './seafloor.js';
import { streamAt } from './stream.js';
import { CRATER, craterBed } from './farsea.js';
import { LANDS } from '../packs/lands.js';

export const ISLE = { x: 30, z: -40, ae: 640, aw: 590, bn: 720, bs: 660 };
/** The bay: the direction it faces (radians, 0 east, turning towards south), how wide it is, and where its sand is. */
export const BAY = { at: 2.97, full: 0.52, none: 0.86, x: -376 };
const WOBBLE = [[3, 0.7, 0.03], [7, 2.1, 0.022], [13, 4, 0.012]];
const TAU = Math.PI * 2;

/** Metres from the middle of the island to its shore in one direction. */
export function radius(a) {
  const c = Math.cos(a), s = Math.sin(a), base = Math.pow(Math.abs(c / (c > 0 ? ISLE.ae : ISLE.aw)) ** 3 + Math.abs(s / (s > 0 ? ISLE.bs : ISLE.bn)) ** 3, -1 / 3);
  let w = 1; for (const [n, p, k] of WOBBLE) w += k * Math.sin(n * a + p);
  const d = Math.abs(((((a - BAY.at) % TAU) + TAU + Math.PI) % TAU) - Math.PI), bay = 1 - smoothstep(BAY.full, BAY.none, d);
  return base * w * (1 - bay) + (ISLE.x - BAY.x) / Math.max(0.3, -c) * bay;
}
/** Metres out to sea, measured along the line from the middle: negative on the island. */
export function beyond(x, z) { const dx = x - ISLE.x, dz = z - ISLE.z; return Math.hypot(dx, dz) - radius(Math.atan2(dz, dx)); }
/** The point `out` metres off the shore in direction a, as [x, z]. */
export function shoreAt(a, out = 0) { const r = radius(a) + out; return [ISLE.x + Math.cos(a) * r, ISLE.z + Math.sin(a) * r]; }
/** The islands round about: the middle of each, how big it is and how its coast wobbles. */
export const ISLES = [
  { id: 'frost', name: 'Frostpeak', tribe: 'the Longscarf Clan', x: 150, z: 3060, r: 440, ph: [1.2, 4, 0.7], off: -0.22, boat: 'Cold Feet' },
  { id: 'moss', name: 'Mossgrove', tribe: 'the Fernfolk', x: -1300, z: -260, r: 335, ph: [3.1, 0.4, 2.2], off: 0, boat: 'Leaf Me Alone' },
  { id: 'ember', name: 'Emberhead', tribe: 'the Cinder Cooks', x: 880, z: 1200, r: 240, ph: [0.3, 2.6, 5.1], off: 0.27, boat: 'Hot Sauce' },
  { id: 'mesa', name: 'Red Kite Mesa', tribe: 'the Kite Riders', x: 2230, z: -1380, r: 420, ph: [5, 1.1, 3.3], off: 0.1, boat: 'Kite Runoff' },
  // one river, all the way down: its ground is cut for it (world/stream.js)
  { id: 'falls', name: 'Tumblewater', sub: 'One river, all the way down', x: -420, z: -2200, r: 340, ph: [2.4, 0.9, 5.5], off: 0, boat: 'Wet Socks', blend: [10, 44] },
  // three small odd ones, with nobody living on them but what grew there. blend: how far in from the beach the land reaches its own height
  { id: 'shell', name: 'Shellback', sub: 'Please do not wake it', x: 420, z: -1380, r: 108, ph: [1.57, 1.2, 0], off: 0, boat: 'Slow Going', blend: [4, 16] },
  { id: 'glim', name: 'Glimmer Key', sub: 'Everything here glows', x: -1060, z: 1370, r: 112, ph: [2.2, 5.3, 1], off: 0.1, boat: 'Shiny Thing', blend: [8, 28] },
  { id: 'bones', name: 'The Boneyard', sub: 'Where old giants rest', x: -1380, z: 440, r: 130, ph: [0.4, 3.2, 4], off: 0, boat: 'Bare Bones', blend: [8, 30] },
  // far to the north on its own: Port Sunflower, and what comes for it now and then (core/war.js)
  { id: 'north', name: 'Northreach', sub: 'Port Sunflower, far to the north', x: 300, z: -3900, r: 420, ph: [1.9, 3.7, 0.8], off: 0, boat: 'Long Way Round' },
  // and farthest the other way: a potato farm, at the end of the Red Line
  { id: 'spud', name: 'Spudmore', sub: 'Potatoes. Far, far away', x: 3900, z: 2700, r: 300, ph: [0.9, 2.1, 4.4], off: 0.55, boat: 'Hot Potato', blend: [6, 26] },
];
/** Those and the add-on islands (packs/lands.js): every bit of land out in the sea. */
export const ALL_ISLES = [...ISLES, ...LANDS];
/** Metres from the middle of one of them to its shore in one direction. */
export function isleRadius(I, a) { return I.r * (1 + 0.1 * Math.sin(2 * a + I.ph[0]) + 0.07 * Math.sin(3 * a + I.ph[1]) + 0.04 * Math.sin(7 * a + I.ph[2])); }
export function isleBeyond(I, x, z) { const dx = x - I.x, dz = z - I.z; return Math.hypot(dx, dz) - isleRadius(I, Math.atan2(dz, dx)); }
/** The point s metres from the middle of an island in direction a, and `cross` to the right of that line. */
export function along(I, a, s, cross = 0) { return [I.x + Math.cos(a) * s - Math.sin(a) * cross, I.z + Math.sin(a) * s + Math.cos(a) * cross]; }
/** Each island's jetty points roughly home: its direction, and how far out it starts and ends. */
export function jetty(I) { const a = Math.atan2(ISLE.z - I.z, ISLE.x - I.x) + I.off, r = isleRadius(I, a); return { a, from: r - 10, to: r + 28 }; }
/** Metres out to sea from whichever land is nearest: negative ashore. */
export function offshore(x, z) { let m = beyond(x, z); for (const I of ALL_ISLES) if (Math.hypot(x - I.x, z - I.z) - I.r * 1.25 < m) m = Math.min(m, isleBeyond(I, x, z)); return m; }
/** The bed round one of the small islands, b metres out from its shore. */
export function shelf(b) { return b <= 0 ? -6.3 : b < 25 ? -6.3 - b * 0.23 : b < 75 ? -12 - (b - 25) * 0.48 : b < 130 ? -36 - (b - 75) * 1.02 : -92; }

/** Everything the map poster has to fit in: x0, z0, x1, z1. */
export const MAPBOX = [-600, -810, 960, 680];

/** The wooden dock in the bay where the boats are tied up: it runs west from the sand at z. */
export const DOCK = { x0: -478, x1: -360, z: 232, w: 5, y: -5.1 };
/** The cave under the sea off the east coast: middle of its floor, and how big it is. */
export const CAVE = { x: 880, z: -210, floor: -88, r: 56, h: 42, mouth: Math.PI, gape: 0.46, lip: 0.56 };

/** Height of the sea bed. Under the beach it follows the coast, then it drops away into the deep. */
export function seabed(x, z) {
  const river = streamAt(x, z); if (river) return river.y - 0.35 - river.deep * (1 - (river.d / river.hw) ** 4);
  // the Great Crater, far out under the end of the boardwalk
  if (x < CRATER.x + CRATER.outer && x > CRATER.x - CRATER.outer && Math.abs(z - CRATER.z) < CRATER.outer) return craterBed(x, z, mainBed(x, z));
  let rise = -1e9; for (const I of ALL_ISLES) if (Math.abs(x - I.x) < I.r * 1.25 + 130 && Math.abs(z - I.z) < I.r * 1.25 + 130) { const s = shelf(isleBeyond(I, x, z)); if (s > -91) rise = Math.max(rise, s); }   // a shelf only lifts the floor, it never fills a hole in it
  return Math.max(rise, mainBed(x, z));
}
function mainBed(x, z) {
  const b = beyond(x, z); if (b < 24) return -6.4 - Math.max(0, b) * 0.254; if (b < 75) return -12.5 - (b - 24) * 0.343;
  const flat = smoothstep(CAVE.r + 8, CAVE.r + 45, Math.hypot(x - CAVE.x, z - CAVE.z));
  const y = lerp(CAVE.floor, lerp(-30, -88 + Math.sin(x * 0.043) * 3.2 + Math.sin(z * 0.057 + x * 0.021) * 3.4, smoothstep(75, 112, b)), Math.max(flat, 1 - smoothstep(90, 112, b)));
  return b > 140 ? seafloor(x, z, y) : y;
}
/** Where a point stands against the cave's dome: under 1 inside, over 1 outside. */
export function caveE(x, y, z) { return Math.hypot((x - CAVE.x) / CAVE.r, Math.max(0, y - CAVE.floor) / CAVE.h, (z - CAVE.z) / CAVE.r); }
/** Is this direction from the middle of the cave, at this height, the way in? */
export function atMouth(x, y, z) { const d = Math.atan2(z - CAVE.z, x - CAVE.x) - CAVE.mouth; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < CAVE.gape && y - CAVE.floor < CAVE.h * CAVE.lip; }

const f = (v) => v.toFixed(4);
/** The same outlines for a fragment shader: isleBeyond(xz) is metres out to sea from the nearest land. */
export const ISLE_GLSL = /* glsl */`
float isleSmall(vec2 p, vec2 at, float R, vec3 ph, float most) {
  vec2 d = p - at; float l = length(d); if (l - R * 1.25 > most) return most;
  float a = atan(d.y, d.x); return min(most, l - R * (1. + .1 * sin(2. * a + ph.x) + .07 * sin(3. * a + ph.y) + .04 * sin(7. * a + ph.z)));
}
float isleBeyond(vec2 p) {
  vec2 d = p - vec2(${f(ISLE.x)}, ${f(ISLE.z)}); float a = atan(d.y, d.x), c = cos(a), s = sin(a);
  float base = pow(pow(abs(c / (c > 0. ? ${f(ISLE.ae)} : ${f(ISLE.aw)})), 3.) + pow(abs(s / (s > 0. ? ${f(ISLE.bs)} : ${f(ISLE.bn)})), 3.), -1. / 3.);
  float w = 1.${WOBBLE.map(([n, q, k]) => ` + ${f(k)} * sin(${f(n)} * a + ${f(q)})`).join('')};
  float e = abs(mod(a - ${f(BAY.at)} + 3.14159265, 6.2831853) - 3.14159265), bay = 1. - smoothstep(${f(BAY.full)}, ${f(BAY.none)}, e);
  float m = length(d) - mix(base * w, ${f(ISLE.x - BAY.x)} / max(.3, -c), bay);
${ALL_ISLES.map((I) => `  m = isleSmall(p, vec2(${f(I.x)}, ${f(I.z)}), ${f(I.r)}, vec3(${I.ph.map(f).join(', ')}), m);`).join('\n')}
  return m;
}`;
