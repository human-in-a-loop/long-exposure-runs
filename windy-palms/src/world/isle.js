// The shape of the island: an uneven oval round the city, with a bay on the west where the beach already was. Plain
// numbers, so the ground, the water, the shader that draws the surf and the map all agree about where the shore is.
import { smoothstep, lerp } from '../core/math.js';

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
/** Everything the map poster has to fit in: x0, z0, x1, z1. */
export const MAPBOX = [-600, -810, 960, 680];

/** The wooden dock in the bay where the boats are tied up: it runs west from the sand at z. */
export const DOCK = { x0: -478, x1: -360, z: 232, w: 5, y: -5.1 };
/** The cave under the sea off the east coast: middle of its floor, and how big it is. */
export const CAVE = { x: 880, z: -210, floor: -88, r: 56, h: 42, mouth: Math.PI, gape: 0.46, lip: 0.56 };

/** Height of the sea bed. Under the beach it follows the coast, then it drops away into the deep. */
export function seabed(x, z) {
  const b = beyond(x, z); if (b < 24) return -6.4 - Math.max(0, b) * 0.254; if (b < 75) return -12.5 - (b - 24) * 0.343;
  const flat = smoothstep(CAVE.r + 8, CAVE.r + 45, Math.hypot(x - CAVE.x, z - CAVE.z));
  return lerp(CAVE.floor, lerp(-30, -88 + Math.sin(x * 0.043) * 3.2 + Math.sin(z * 0.057 + x * 0.021) * 3.4, smoothstep(75, 112, b)), Math.max(flat, 1 - smoothstep(90, 112, b)));
}
/** Where a point stands against the cave's dome: under 1 inside, over 1 outside. */
export function caveE(x, y, z) { return Math.hypot((x - CAVE.x) / CAVE.r, Math.max(0, y - CAVE.floor) / CAVE.h, (z - CAVE.z) / CAVE.r); }
/** Is this direction from the middle of the cave, at this height, the way in? */
export function atMouth(x, y, z) { const d = Math.atan2(z - CAVE.z, x - CAVE.x) - CAVE.mouth; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < CAVE.gape && y - CAVE.floor < CAVE.h * CAVE.lip; }

const f = (v) => v.toFixed(4);
/** The same outline for a fragment shader: isleBeyond(xz) is metres out to sea. */
export const ISLE_GLSL = /* glsl */`
float isleBeyond(vec2 p) {
  vec2 d = p - vec2(${f(ISLE.x)}, ${f(ISLE.z)}); float a = atan(d.y, d.x), c = cos(a), s = sin(a);
  float base = pow(pow(abs(c / (c > 0. ? ${f(ISLE.ae)} : ${f(ISLE.aw)})), 3.) + pow(abs(s / (s > 0. ? ${f(ISLE.bs)} : ${f(ISLE.bn)})), 3.), -1. / 3.);
  float w = 1.${WOBBLE.map(([n, q, k]) => ` + ${f(k)} * sin(${f(n)} * a + ${f(q)})`).join('')};
  float e = abs(mod(a - ${f(BAY.at)} + 3.14159265, 6.2831853) - 3.14159265), bay = 1. - smoothstep(${f(BAY.full)}, ${f(BAY.none)}, e);
  return length(d) - mix(base * w, ${f(ISLE.x - BAY.x)} / max(.3, -c), bay);
}`;
