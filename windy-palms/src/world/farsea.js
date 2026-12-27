// Far out to the west: the Long Walk, a boardwalk twenty miles long, and the Great Crater it ends over. Plain numbers, so the
// planks, the diver, the whale, the camera and the drawn walls all agree about where everything is.
import { smoothstep, lerp, noise2 } from '../core/math.js';

export const MILE = 1609.344;
/** The boardwalk runs west (towards -x) along z, from the bay beach at x0 to x1, twenty miles out. seg: how much of it is built at a time. */
export const WALK = { z: 196, y: -2.2, x0: -336, miles: 20, half: 4, seg: 240 };
WALK.len = WALK.miles * MILE;
WALK.x1 = WALK.x0 - WALK.len;

/**
 * The crater, under the far end. floor: its bottom, a thousand metres under the surface. floorR: how wide the flat part is,
 * rim: where the wall reaches the lip, outer: where the lip has sunk back into the plain.
 */
export const CRATER = { x: WALK.x1 - 40, z: WALK.z, floor: -1006, floorR: 160, rim: 430, outer: 600, lip: -54 };

/** The bed at (x, z) near the crater, given what the bare plain would be. */
export function craterBed(x, z, plain) {
  const C = CRATER, dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz);
  if (d >= C.outer) return plain;
  if (d >= C.rim) return lerp(plain, C.lip + (noise2(x / 19, z / 19) - 0.5) * 8, smoothstep(0, 1, (C.outer - d) / (C.outer - C.rim)));
  if (d <= C.floorR) return C.floor + (noise2(x / 23, z / 23) - 0.5) * 6;
  const t = (d - C.floorR) / (C.rim - C.floorR), a = Math.atan2(dz, dx);
  // ledges all the way down, and the wall wanders in and out
  const y = lerp(C.floor, C.lip, Math.pow(t, 1.5));
  return y + Math.sin(y * 0.052 + Math.sin(a * 5) * 2) * 9 * t * (1 - t) * 4 + (noise2(a * 14, y / 40) - 0.5) * 22 * t * (1 - t);
}
/** How far from the middle of the crater something at height y may be before it is inside the wall. */
export function craterRoom(y) {
  const C = CRATER, t = Math.max(0, Math.min(1, (y - C.floor) / (C.lip - C.floor)));
  return C.floorR + (C.rim - C.floorR) * Math.pow(t, 1 / 1.5);
}
export const inCrater = (x, z) => Math.hypot(x - CRATER.x, z - CRATER.z) < CRATER.rim;

/**
 * The Long Walk, the water beside it and the crater it ends over keep the peace: no bubbles or other trouble, no storms
 * or big waves, and nothing that bites, stings or drops on you.
 */
export const PEACE = 100;                                              // metres of water either side of the planks
export const peaceful = (x, z) => (x <= WALK.x0 + 4 && x >= CRATER.x - CRATER.outer && Math.abs(z - WALK.z) <= PEACE) || Math.hypot(x - CRATER.x, z - CRATER.z) <= CRATER.outer;

/** On the boardwalk's planks: how many miles out, or -1. */
export function mileAt(x, y, z) {
  if (x > WALK.x0 || x < WALK.x1 - 20 || Math.abs(z - WALK.z) > WALK.half + 14 || y < WALK.y - 1.5 || y > WALK.y + 12) return -1;
  return Math.min(WALK.miles, (WALK.x0 - x) / MILE);
}
