// The moods of the sea: where it heaves and where it lies flat, and where the water is on the move. Pure maths, with
// the same swell written out again for the shaders, so what floats agrees with what is drawn.
import { offshore } from './isle.js';
import { streamAt } from './stream.js';
import { peaceful } from './farsea.js';
import { smoothstep } from '../core/math.js';

/** How far an ordinary day's waves stand above and below the level, out in the open. */
const EASY = 0.62;
export const ROUGH = [
  { id: 'gale', name: 'The Gale Reach', sub: 'Big seas. Hold on', x: 820, z: -1420, r: 380, amp: 2.9 },
  { id: 'race', name: 'Widow’s Race', sub: 'Steep water and a whirlpool', x: -520, z: 1240, r: 340, amp: 2.4 },
  { id: 'chop', name: 'The Chop', sub: 'Short, mean waves over the crack', x: 1520, z: 330, r: 300, amp: 2.1 },
  { id: 'roll', name: 'The Long Roll', sub: 'Slow, tall swell from the west', x: -1640, z: -680, r: 320, amp: 2.3 },
];
export const CALM = [
  { id: 'glass', name: 'The Glass Lagoon', sub: 'Not a ripple', x: -880, z: 760, r: 320 },
  { id: 'still', name: 'The Dead Calm', sub: 'Nothing moves on top', x: -1120, z: -1150, r: 300 },
];
/** The wildest water there is: a band across the whole south, between the city's side of the sea and the ice. It is under
 * a storm of its own, and nothing else in the sea comes near it. */
export const DRAKE = { id: 'drake', name: 'The Drake Passage', sub: 'Storms, icebergs, sharks and walls of water. Point into the waves', x0: -1800, x1: 2100, z0: 1930, z1: 2540, edge: 170, amp: 9.2 };
/** 1 well inside the passage, 0 outside it. */
export function inDrake(x, z) { const d = Math.min(x - DRAKE.x0, DRAKE.x1 - x, z - DRAKE.z0, DRAKE.z1 - z); return d <= 0 ? 0 : smoothstep(0, DRAKE.edge, d); }
/** The named stretch of surface water here, or null. */
export function moodAt(x, z) {
  if (inDrake(x, z) > 0.25) return DRAKE;
  for (const q of ROUGH) if (Math.hypot(x - q.x, z - q.z) < q.r * 0.8) return q;
  for (const q of CALM) if (Math.hypot(x - q.x, z - q.z) < q.r * 0.8) return q;
  return null;
}
/** 1 well inside a round patch, 0 outside, fading over its outer third. */
const within = (q, x, z) => 1 - smoothstep(q.r * 0.66, q.r, Math.hypot(x - q.x, z - q.z));

/** Height of the waves here, in metres either side of the level. Nothing in town or against a beach. */
export function seaRough(x, z) {
  if (x > -330 && x < 460 && z > -520 && z < 480) return 0;
  let amp = EASY; for (const q of ROUGH) { const k = within(q, x, z); if (k > 0) amp = Math.max(amp, EASY + (q.amp - EASY) * k); }
  const d = inDrake(x, z); if (d > 0) amp = Math.max(amp, EASY + (DRAKE.amp - EASY) * d);
  for (const q of CALM) amp *= 1 - 0.93 * within(q, x, z);
  return amp * smoothstep(8, 80, offshore(x, z));
}
// trains of waves: [direction x, z, length, share of the height]. The first is the long one that carries everything
const TRAINS = [[0.99, 0.14, 88, 0.3], [0.94, 0.34, 46, 0.3], [0.62, 0.78, 31, 0.18], [-0.37, 0.93, 23, 0.13], [0.75, -0.66, 14, 0.09]].map(([dx, dz, len, a]) => { const k = Math.PI * 2 / len; return [dx * k, dz * k, Math.sqrt(9.8 * k), a]; });
/** The way the long waves run, as a heading: a boat pointed into this (or dead away from it) is safe. */
export const WAVE_YAW = Math.atan2(TRAINS[0][0], TRAINS[0][1]);
/** Where the surface is above the level at this spot and moment. */
export function swell(x, z, t) {
  const amp = seaRough(x, z); let h = 0;
  if (amp >= 0.01) {                                  // crests bent out of true, and coming in groups, so it never looks ruled
    const u = x + 8 * Math.sin(z * 0.043 + x * 0.011), v = z + 8 * Math.sin(x * 0.037 - z * 0.017);
    for (const [kx, kz, w, a] of TRAINS) h += a * Math.sin(kx * u + kz * v - w * t); h *= amp * (0.95 + 0.3 * Math.sin(x * 0.019 + z * 0.012 - t * 0.35));
  }
  const d = Math.hypot(x - POOL.x, z - POOL.z); return d < FUNNEL ? h - DIP * (1 - smoothstep(0, FUNNEL, d)) ** 2 : h;
}
/** The whirlpool's dish in the surface: how wide and how deep. */
const POOL = { x: -520, z: 1240 }, FUNNEL = 62, DIP = 4.2;

/** The way the waves shove somebody afloat: back and forth with the longest of them, harder the bigger they are. */
export function shove(x, z, t, out) {
  const amp = seaRough(x, z), [kx, kz, w] = TRAINS[0], k = Math.hypot(kx, kz), v = amp > 0.5 ? amp * w * 1.1 * Math.sin(kx * x + kz * z - w * t) : 0;
  out.x = kx / k * v; out.z = kz / k * v; out.amp = amp; return out;
}

// ------------------------------------------------------------------------------------------------ currents

/**
 * Water on the move. A run is a band between two points; a column goes straight up or down; a pool turns. `flow` is in
 * metres a second: x east, y up, z south. A diver gets all of it, somebody on top only the flat part, and a downward
 * pull takes them under.
 */
export const CURRENTS = [
  { id: 'east', name: 'The Eastway', sub: 'Sweeping you east', a: [-640, 940], b: [520, 1010], r: 95, flow: [3.6, 0, 0] },
  { id: 'back', name: 'The Backwash', sub: 'Sweeping you west', a: [740, -940], b: [-520, -880], r: 95, flow: [-3.4, 0, 0] },
  { id: 'north', name: 'The Northbound', sub: 'Carrying you north', a: [-740, 420], b: [-800, -620], r: 80, flow: [0, 0, -3] },
  { id: 'south', name: 'The Southerly', sub: 'Carrying you south', a: [1080, -520], b: [1060, 520], r: 85, flow: [0, 0, 3] },
  { id: 'chimney', name: 'The Chimney', sub: 'Hot water rising. It lifts you', x: 1486, z: 92, r: 50, flow: [0, 5, 0], top: -12 },
  { id: 'lift', name: 'The Elevator', sub: 'An updraught off the drowned mountains', x: -330, z: 1540, r: 60, flow: [0, 3.6, 0], top: -9 },
  { id: 'drain', name: 'The Drain', sub: 'The water is going down. So are you', x: 1520, z: 760, r: 75, flow: [0, -4, 0], top: 0 },
  { id: 'kettle', name: 'Kettle updraught', sub: 'Warm water pushing you up', x: 570, z: 1185, r: 56, flow: [0, 2.2, 0], top: -9 },
  { id: 'sink', name: 'The Plughole', sub: 'It pulls straight down', x: 90, z: 1640, r: 65, flow: [0, -3.4, 0], top: 0 },
  { id: 'circumpolar', name: 'The Circumpolar', sub: 'The great current. Carrying you east', a: [-1700, 2230], b: [2000, 2230], r: 250, flow: [6.4, 0, 0] },
  { id: 'maelstrom', name: 'The Maelstrom', sub: 'Round and down. Swim hard', x: -520, z: 1240, r: 120, spin: 6.2, pull: 1.6, down: 2.6, top: 0 },
];
const RIVER_FLOW = { id: 'river', name: 'Tumblewater', sub: 'White water. Keep her straight', river: true };
/** The flow at a point. out: {x, y, z, k (0 to 1, how much of it), c (the current or null)}. */
export function current(x, y, z, out) {
  out.x = out.y = out.z = out.k = 0; out.c = null;
  const r = streamAt(x, z);      // the river has a current of its own, high above the sea's
  if (r && y > r.y - r.deep - 1.5 && y < r.y + 2) { const k = 0.4 + 0.6 * r.k; out.x = r.ux * r.speed * k; out.z = r.uz * r.speed * k; out.k = 1; out.c = RIVER_FLOW; return out; }
  if (peaceful(x, z)) return out;             // nothing drags anybody away from the Long Walk
  for (const c of CURRENTS) {
    let k;
    if (c.a) {                                                                  // a band: how far off its middle line
      const ax = c.a[0], az = c.a[1], bx = c.b[0] - ax, bz = c.b[1] - az, u = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz))), d = Math.hypot(x - ax - bx * u, z - az - bz * u);
      if (d >= c.r) continue; k = 1 - smoothstep(c.r * 0.55, c.r, d);
    } else { const d = Math.hypot(x - c.x, z - c.z); if (d >= c.r || y > (c.top ?? 0) && c.flow && c.flow[1] > 0) continue; k = 1 - smoothstep(c.r * 0.6, c.r, d); }
    if (k <= out.k) continue;
    out.k = k; out.c = c;
    if (c.spin) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1, grip = k * Math.min(1, d / 18); out.x = (-dz / d * c.spin - dx / d * c.pull) * grip; out.z = (dx / d * c.spin - dz / d * c.pull) * grip; out.y = -c.down * (1 - smoothstep(10, c.r * 0.7, d)); }
    else { out.x = c.flow[0] * k; out.y = c.flow[1] * k; out.z = c.flow[2] * k; }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ for the shaders

const f = (v) => v.toFixed(5);
/** `float seaAmp(vec2 p)`, `float seaRough(vec2 p, float off)`, `float seaDip(vec2 p)` and `vec3 seaSwell(vec2 p, float t)` (height for amp 1, slope x, slope z). */
export const SEA_GLSL = /* glsl */`
float seaAmp(vec2 p) {
  float amp = ${f(EASY)}, k;
${ROUGH.map((q) => `  k = 1. - smoothstep(${f(q.r * 0.66)}, ${f(q.r)}, distance(p, vec2(${f(q.x)}, ${f(q.z)}))); amp = max(amp, ${f(EASY)} + ${f(q.amp - EASY)} * k);`).join('\n')}
  k = smoothstep(0., ${f(DRAKE.edge)}, min(min(p.x - ${f(DRAKE.x0)}, ${f(DRAKE.x1)} - p.x), min(p.y - ${f(DRAKE.z0)}, ${f(DRAKE.z1)} - p.y))); amp = max(amp, ${f(EASY)} + ${f(DRAKE.amp - EASY)} * k);
${CALM.map((q) => `  amp *= 1. - .93 * (1. - smoothstep(${f(q.r * 0.66)}, ${f(q.r)}, distance(p, vec2(${f(q.x)}, ${f(q.z)}))));`).join('\n')}
  return amp;
}
float seaRough(vec2 p, float off) { return seaAmp(p) * smoothstep(8., 80., off); }
float seaDip(vec2 p) { float k = 1. - smoothstep(0., ${f(FUNNEL)}, distance(p, vec2(${f(POOL.x)}, ${f(POOL.z)}))); return ${f(DIP)} * k * k; }
vec3 seaSwell(vec2 p, float t) {
  vec3 o = vec3(0.); float a, many = .95 + .3 * sin(p.x * .019 + p.y * .012 - t * .35);
  p += 8. * vec2(sin(p.y * .043 + p.x * .011), sin(p.x * .037 - p.y * .017));
${TRAINS.map(([kx, kz, w, a]) => `  a = dot(p, vec2(${f(kx)}, ${f(kz)})) - ${f(w)} * t; o += ${f(a)} * vec3(sin(a), cos(a) * vec2(${f(kx)}, ${f(kz)}));`).join('\n')}
  return o * many;
}`;
