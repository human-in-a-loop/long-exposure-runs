// People out for a stroll. They keep to clear stretches of pavement, stare at skaters, hop out of the way and cheer a good landing.
import { BLOCKS, RIVER, BEACH, PIER, KERB, XR, beachY } from '../world/layout.js';
import { rng, TAU, clamp, wrapPi } from '../core/math.js';
import { Shape, shapeMaterial, Batch } from './shape.js';
import { FLYERS } from './sky.js';

export const PEOPLE = 46;
const FAR = 94, STEP = 3, HIP = 0.82, KNEE = 0.43, SHOULDER = 1.33;
const SHIRTS = [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x4f63c8, 0xff7f3b, 0xf6f1e6, 0xa6d13f, 0x6b3f74, 0xee8468, 0x9cc7dd, 0xf6cf7a, 0xcf3b25], PANTS = [0x3a4a6b, 0x26222e, 0xd9c6a4, 0x6b5a4c, 0x25c0b7, 0xf6f1e6, 0x8b4a5e, 0x5f7f58, 0xff7f3b], SKINS = [0xf2c6a2, 0xe0a57c, 0xc58658, 0x9a623f, 0x6e432d, 0x4f3024], HAIRS = [0x2a1d1a, 0x5a3522, 0x9c6a34, 0xd9b36a, 0xb8482c, 0x8d8a90, 0x1c1a24], HATS = [0xf6f1e6, 0xf2ac2e, 0xff4f8b, 0x25c0b7, 0x2b55c9, 0xcf3b25, 0xe6cb98];

const P = { TORSO: 0, LEGL: 1, LEGR: 2, ARML: 3, ARMR: 4, HEAD: 5, VISOR: 6, BRIM: 7, LONG: 8, SKIRT: 9, BUN: 10, CROWN: 11 };
function person() {
  const s = new Shape({ gloss: 0 }), oval = (y, rx, rz, z = 0, n = 8) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [Math.cos(a) * rx, y, z + Math.sin(a) * rz]; }), skin = (R, cap0, cap1) => { const n = R[0].length; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) s.quad(R[j][i], R[j][(i + 1) % n], R[j + 1][(i + 1) % n], R[j + 1][i]); if (cap1) s.poly(R.at(-1)); if (cap0) s.poly([...R[0]].reverse()); };
  s.with({ slot: 1 }, () => skin([0, 1, 2, 3, 4].map((i) => oval([0.8, 0.94, 1.18, 1.33, 1.41][i], [0.155, 0.165, 0.19, 0.185, 0.08][i], [0.115, 0.125, 0.13, 0.11, 0.075][i], 0, 7)), false, true)); s.with({ slot: 2 }, () => skin([oval(0.74, 0.13, 0.11, 0, 7), oval(0.93, 0.17, 0.13, 0, 7)], true)); s.with({ slot: 3 }, () => skin([oval(1.38, 0.06, 0.06, 0, 5), oval(1.5, 0.055, 0.055, 0, 5)]));
  for (const [d, leg, arm] of [[1, P.LEGL, P.ARML], [-1, P.LEGR, P.ARMR]]) {
    const at = (R, x) => R.map((r) => r.map(([a, b, c]) => [a + x * d, b, c]));
    s.with({ slot: 2, part: leg }, () => skin(at([oval(KNEE, 0.066, 0.07, 0, 5), oval(0.62, 0.078, 0.085, 0, 5), oval(0.86, 0.088, 0.1, 0, 5)], 0.085))); s.with({ slot: 5, part: leg }, () => skin(at([oval(0.06, 0.045, 0.05, 0, 5), oval(0.26, 0.058, 0.062, 0, 5), oval(KNEE, 0.066, 0.07, 0, 5)], 0.085))); s.with({ c: 0xf6f1e6, part: leg, ao: 0.9 }, () => s.at(0.085 * d, 0.0, 0.045, () => s.loft([[-0.12, 0.045, 0.1], [0.03, 0.056, 0.1], [0.14, 0.045, 0.05]].map(([z, w, h]) => [[w, 0, z], [w * 0.8, h, z], [-w * 0.8, h, z], [-w, 0, z]]))));
    s.with({ slot: 1, part: arm }, () => skin(at([oval(1.12, 0.058, 0.06, 0, 5), oval(1.26, 0.062, 0.066, 0, 5), oval(1.375, 0.03, 0.035, 0, 5)], 0.215), false, true)); s.with({ slot: 3, part: arm }, () => { skin(at([oval(0.84, 0.032, 0.035, 0.02, 5), oval(1.13, 0.043, 0.045, 0, 5)], 0.225)); s.at(0.226 * d, 0.79, 0.025, () => s.ball(0.05, 0.065, 0.055, 5, 3)); });
  }
  s.with({ part: P.HEAD }, () => {
    s.with({ slot: 3 }, () => { s.at(0, 1.6, 0.005, () => s.ball(0.145, 0.17, 0.155, 8, 5)); s.at(0, 1.585, 0.158, () => s.ball(0.024, 0.03, 0.03, 4, 2)); }); s.with({ c: 0x211a22 }, () => { for (const x of [-0.055, 0.055]) s.at(x, 1.625, 0.151, () => s.poly([[0.018, 0, -0.004], [0, 0.03, -0.004], [-0.018, 0, -0.004], [0, -0.03, 0.002]])); }); s.with({ c: 0x8a3a38 }, () => s.at(0, 1.522, 0.15, () => s.poly([[0.042, 0.012, -0.01], [-0.042, 0.012, -0.01], [0, -0.016, -0.004]])));
    s.with({ slot: 4 }, () => { s.at(0, 1.665, -0.022, () => s.ball(0.16, 0.13, 0.16, 7, 4)); s.at(0, 1.59, -0.075, () => s.ball(0.145, 0.13, 0.1, 6, 3)); });
  });
  s.with({ part: P.CROWN, slot: 6 }, () => skin([oval(1.655, 0.168, 0.174, -0.005, 7), oval(1.74, 0.152, 0.157, -0.005, 7), oval(1.8, 0.075, 0.075, -0.005, 7)], false, true)); s.with({ part: P.VISOR, slot: 6 }, () => s.leaf([[0.12, 1.672, 0.13], [0.09, 1.66, 0.29], [-0.09, 1.66, 0.29], [-0.12, 1.672, 0.13]])); s.with({ part: P.BRIM, slot: 6 }, () => { const R = oval(1.665, 0.33, 0.33, 0, 9); s.poly(R); s.poly([...R].reverse()); });
  s.with({ part: P.LONG, slot: 4 }, () => s.loft([[-0.19, 0.1, 1.3, 1.64], [-0.08, 0.155, 1.34, 1.68], [0.02, 0.15, 1.42, 1.66]].map(([z, w, y0, y1]) => [[w, y0 + 0.05, z], [w * 0.95, y1, z], [-w * 0.95, y1, z], [-w, y0 + 0.05, z], [0, y0, z]]))); s.with({ part: P.BUN, slot: 4 }, () => s.at(0, 1.79, -0.06, () => s.ball(0.075, 0.07, 0.075, 6, 3))); s.with({ part: P.SKIRT, slot: 2 }, () => skin([oval(0.42, 0.25, 0.22, 0, 7), oval(0.7, 0.205, 0.18, 0, 7), oval(0.95, 0.172, 0.135, 0, 7)]));
  return s;
}
// iPos x y z heading · iMove stride phase, stride size, hop, head turn · iKind height, build, headgear (0 none 1 cap 2 sun hat 3 long hair 4 bun; +8 with skirt; +16 bare calves), arms up
const VBODY = /* glsl */`
if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : part.y < 2.5 ? iC2 : part.y < 3.5 ? iC3 : part.y < 4.5 ? iC4 : part.y < 5.5 ? (iKind.z > 7.5 ? iC3 : iC2) : iC5).rgb, vec3(2.2));
{ float p = part.x, gear = mod(iKind.z, 8.), ph = iMove.x, amp = iMove.y, hop = iMove.z, up = iKind.w; vec3 q = transformed, n = objectNormal;
  bool show = p < 5.5 || (p < 6.5 && gear > .5 && gear < 1.5) || (p > 6.5 && p < 7.5 && gear > 1.5 && gear < 2.5) || (p > 7.5 && p < 8.5 && gear > 2.5 && gear < 3.5) || (p > 8.5 && p < 9.5 && iKind.z > 7.5 && iKind.z < 15.5) || (p > 9.5 && p < 10.5 && gear > 3.5) || (p > 10.5 && gear > .5 && gear < 2.5);
  if (!show) q = vec3(0., 1.6, 0.); else {
  if (p > .5 && p < 2.5) { float d = p < 1.5 ? 1. : -1., s = sin(ph) * d, bend = max(0., cos(ph) * d) * 1.1 * amp + hop * 1.3; if (q.y < KNEE_Y + .001) { vec2 r = vec2(q.y - KNEE_Y, q.z); float c = cos(bend), e = sin(bend); q.yz = vec2(KNEE_Y + r.x * c + r.y * e, r.y * c - r.x * -e); n.yz = vec2(n.y * c + n.z * e, n.z * c + n.y * e); }
    float a = s * .52 * amp + hop * .7, c = cos(a), e = sin(a); vec2 r = vec2(q.y - HIP_Y, q.z); q.y = HIP_Y + r.x * c + r.y * e; q.z = r.y * c - r.x * e; n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); q.x += d * hop * (HIP_Y - min(q.y, HIP_Y)) * .5; }
  else if (p > 2.5 && p < 4.5) { float d = p < 3.5 ? 1. : -1., swing = -sin(ph) * d * .55 * amp - up * .25, out_ = .1 + up * (2.5 + .3 * sin(uTime * 11. + ph + d)) + hop * 1.5 * (1. - up); vec3 o = vec3(d * .2, SHOULDER_Y, 0.); q -= o; float c = cos(swing), e = sin(swing); q.yz = vec2(q.y * c + q.z * e, q.z * c - q.y * e); n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e);
    c = cos(out_); e = sin(out_) * d; q.xy = vec2(q.x * c - q.y * e, q.x * e + q.y * c); n.xy = vec2(n.x * c - n.y * e, n.x * e + n.y * c); q += o; }
  else if (p > 4.5 && p < 8.5 || p > 9.5) { q.xz = turn2(q.xz, iMove.w); n.xz = turn2(n.xz, iMove.w); }
  if (p > 8.5 && p < 9.5) q.z += sin(ph) * .05 * amp * (1. - q.y);
  if (p < .5 || p > 2.5) { q.x *= p < .5 ? iKind.y : 1.; q.z += (q.y - HIP_Y) * .06 * amp; } q.y += abs(cos(ph)) * .035 * amp; }
  transformed = q * iKind.x; objectNormal = n;
  transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz; }`.replaceAll('KNEE_Y', KNEE.toFixed(2)).replaceAll('HIP_Y', HIP.toFixed(2)).replaceAll('SHOULDER_Y', SHOULDER.toFixed(2));

/** Clear stretches to walk on: { ax, az, bx, bz, y, len, a, b } where a and b are links { w, end } to the next stretch round the corner. */
export function findWays(world, groundAt) {
  const ways = [], hit = {}, blocked = (x0, y, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); return !!world.raycast?.(x0, y, z0, (x1 - x0) / l, 0, (z1 - z0) / l, l, hit); };
  /** Longest clear run along a line; h(x, z) is the height the floor should have. */
  const run = (ax, az, bx, bz, h) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / STEP)), at = (i) => [ax + (bx - ax) * i / n, az + (bz - az) * i / n]; let best = null, from = -1, px = 0, py = 0, pz = 0;
    for (let i = 0; i <= n + 1; i++) {
      let ok = i <= n, x, z, y; if (ok) { [x, z] = at(i); const want = h(x, z); y = groundAt(x, z, want + 1.6); ok = Math.abs(y - want) < 0.28; if (ok && from >= 0) ok = Math.abs(y - py) < 0.4 && !blocked(px, py + 0.45, pz, x, z) && !blocked(px, py + 1.3, pz, x, z); }
      if (!ok && from >= 0) { if (!best || i - 1 - from > best[1] - best[0]) best = [from, i - 1]; from = -1; } if (ok && from < 0) from = i; px = x; py = y; pz = z;
    }
    if (!best || (best[1] - best[0]) * len / n < 8) return null; const [x0, z0] = at(best[0]), [x1, z1] = at(best[1]); return { ax: x0, az: z0, bx: x1, bz: z1, ya: groundAt(x0, z0, h(x0, z0) + 1.6), yb: groundAt(x1, z1, h(x1, z1) + 1.6), len: Math.hypot(x1 - x0, z1 - z0), full: best[0] === 0 && best[1] === n, a: null, b: null };
  };
  const pick = (lines, h) => { let best = null; for (const l of lines) { const w = run(...l, h); if (w && (!best || w.len > best.len + 4)) best = w; if (best?.full) break; } if (best) ways.push(best); return best; };
  for (const B of BLOCKS) {
    const kerb = () => KERB, side = (k) => pick([1.5, 2.6, 0.8, 3.3].map((o) => { const x0 = B.x0 + o, x1 = B.x1 - o, z0 = B.z0 + o, z1 = B.z1 - o; return [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]][k]; }), kerb), S = [0, 1, 2, 3].map(side);
    for (let k = 0; k < 4; k++) { const p = S[k], q = S[(k + 1) % 4]; if (p && q && p.full && q.full && Math.hypot(p.bx - q.ax, p.bz - q.az) < 3 && !blocked(p.bx, KERB + 0.5, p.bz, q.ax + 1e-3, q.az)) { p.b = { w: q, end: 0 }; q.a = { w: p, end: 1 }; } }
  }
  const flat = (y) => () => y, long = (x0, z0, x1, z1, h, piece = 70) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / piece)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; pick([[x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b]], h); } };
  for (const x of [-301, -298, -293, -290]) { long(x, BEACH.z0 + 4, x, RIVER.z0 - 3, flat(0)); long(x, RIVER.z1 + 3, x, BEACH.z1 - 4, flat(0)); } for (const z of [24.4, 27, 30.5]) for (const s of [-1, 1]) long(RIVER.x0 + 6, z * s, RIVER.x1 - 6, z * s, flat(RIVER.walkY)); for (const z of [PIER.z0 + 4, PIER.z1 - 4, (PIER.z0 + PIER.z1) / 2]) long(PIER.x1, z, PIER.x0 + 5, z, flat(0));
  for (const x of [-311, -322, -340]) { long(x, BEACH.z0 + 6, x, RIVER.z0 - 6, beachY); long(x, RIVER.z1 + 6, x, 44, beachY); long(x, 192, x, BEACH.z1 - 6, beachY); }
  // spectators on the road shoulder beside the big jump and along the rim of the Ditch, clear of both lanes
  long(-268, 286.2, 268, 286.2, flat(0), 60); for (let i = 1; i < XR.length - 1; i++) pick([[XR[i] + 10, 206.3, XR[i + 1] - 10, 206.3]], flat(0));
  return ways;
}

export class Crowd {
  constructor(world, groundAt) {
    const R = this.r = rng(404); this.w = world; this.ground = groundAt; this.ways = findWays(world, groundAt); this.events = null; this.posts = []; this.last = [1e9, 0]; this.turn = 0; this.hit = {};
    for (const w of this.ways) for (let s = 3; s < w.len; s += 7) this.posts.push({ w, s, x: w.ax + (w.bx - w.ax) * s / w.len, z: w.az + (w.bz - w.az) * s / w.len });
    this.batch = new Batch(person().geometry(), shapeMaterial({ name: 'person', head: 'in vec4 iPos, iMove, iKind, iC1, iC2, iC3, iC4, iC5;', body: VBODY, wrap: 0.4, rim: 0.7 }), PEOPLE, { iPos: [4, 'f32'], iMove: [4, 'f32'], iKind: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'], iC3: [4, 'u8'], iC4: [4, 'u8'], iC5: [4, 'u8'] });
    this.people = Array.from({ length: PEOPLE }, (_, i) => {
      const kid = R() < 0.14, dress = R() < 0.28, gear = [0, 0, 1, 1, 2, 3, 3, 4][Math.floor(R() * 8)]; const q = { i, w: null, s: 0, d: 1, v: 0, pace: R.range(0.95, 1.6) * (kid ? 1.15 : 1), x: 0, y: 0, z: 0, yaw: 0, ox: 0, oz: 0, tx: 0, tz: 0, hop: 0, vh: 0, tuck: 0, safe: 0, cool: 0, ph: R() * TAU, amp: 0, look: 0, up: 0, cheer: 0, rest: 0, on: false, still: null, scale: kid ? R.range(0.62, 0.74) : R.range(0.92, 1.1), build: R.range(0.9, 1.25), kind: gear + (dress ? 8 : R() < 0.35 ? 16 : 0), col: [R.pick(SHIRTS), R.pick(PANTS), R.pick(SKINS), R.pick(HAIRS), R.pick(HATS)] };
      if (i < FLYERS.length) { q.still = FLYERS[i]; q.x = FLYERS[i].x; q.y = groundAt(q.x, FLYERS[i].z, FLYERS[i].y + 3); q.z = FLYERS[i].z; q.yaw = Math.PI / 2; q.on = true; q.pace = 0; } return q;
    });
  }
  /** Give someone a new place to walk: near enough to matter, out of sight or a good way off. fill: straight after a jump cut, anywhere will do. */
  _place(q, px, pz, seen, fill) {
    let pick = null, n = 0; for (const p of this.posts) { const dx = p.x - px, dz = p.z - pz, d = dx * dx + dz * dz; if (d > 90 * 90 || d < (fill ? 16 : 900) || (!fill && d < 82 * 82 && seen(p.x, p.z, 2))) continue; if (this.r() * ++n < 1) pick = p; }
    if (!pick) { q.on = false; return false; } q.on = true; q.w = pick.w; q.s = clamp(pick.s + (this.r() - 0.5) * 6, 0, pick.w.len); q.d = this.r() < 0.5 ? 1 : -1; q.ox = q.oz = q.tx = q.tz = q.hop = q.vh = q.tuck = q.up = q.cheer = q.rest = 0; q.yaw = this._heading(q); this._stand(q); return true;
  }
  _heading(q) { return Math.atan2((q.w.bx - q.w.ax) * q.d, (q.w.bz - q.w.az) * q.d); }
  _stand(q) { const w = q.w, k = q.s / w.len; q.x = w.ax + (w.bx - w.ax) * k + q.ox; q.z = w.az + (w.bz - w.az) * k + q.oz; q.y = w.ya + (w.yb - w.ya) * k; }
  /** Everyone within r of p throws their arms up. */
  applause(p, r, time) { let n = 0; for (const q of this.people) if (q.on && (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2 < r * r && Math.abs(q.y - p[1]) < 14) { q.cheer = time * (0.7 + this.r() * 0.6); n++; } if (n && this.events) this.events('cheer', { x: p[0], y: p[1], z: p[2], n }); return n; }

  update(dt, sk, seen) {
    const px = sk.p[0], py = sk.p[1], pz = sk.p[2], vx = sk.v[0], vz = sk.v[2], v2 = vx * vx + vz * vz, sp = Math.sqrt(v2);
    if ((px - this.last[0]) ** 2 + (pz - this.last[1]) ** 2 > 50 * 50) for (const q of this.people) if (!q.still) this._place(q, px, pz, seen, true); this.last[0] = px; this.last[1] = pz;
    const c = this.people[this.turn = (this.turn + 1) % PEOPLE]; if (!c.still && (!c.on || (c.x - px) ** 2 + (c.z - pz) ** 2 > FAR * FAR)) this._place(c, px, pz, seen, false);
    for (const q of this.people) {
      if (!q.on) continue; const dx = q.x - px, dz = q.z - pz, d2 = dx * dx + dz * dz, level = Math.abs(q.y - py) < 2.6; q.cool = Math.max(0, q.cool - dt); q.cheer = Math.max(0, q.cheer - dt); q.safe = Math.max(0, q.safe - dt);
      if (d2 < 484 && level && q.cool <= 0) this._watchOut(q, dx, dz, d2, vx, vz, v2, sp);
      if (q.safe <= 0 && d2 > 9) { q.tx *= Math.exp(-1.5 * dt); q.tz *= Math.exp(-1.5 * dt); } const k = Math.min(1, dt * (q.safe > 0 ? 9 : 4)); q.ox += (q.tx - q.ox) * k; q.oz += (q.tz - q.oz) * k;
      if (q.hop > 0 || q.vh > 0) { q.hop += q.vh * dt; q.vh -= 11 * dt; if (q.hop <= 0) { q.hop = 0; q.vh = q.cheer > 0.3 ? 2 : 0; } } else if (q.cheer > 0.3) q.vh = 1.7 + (q.i % 5) * 0.16; q.tuck += ((q.hop > 0 && q.cheer <= 0 ? 1 : 0) - q.tuck) * Math.min(1, dt * 14);
      // walk, rest at the end of a stretch, turn round or carry on round the corner
      q.rest = Math.max(0, q.rest - dt); const stop = q.still || q.rest > 0 || q.cheer > 0 || q.safe > 0.2; q.v += ((stop ? 0 : q.pace) - q.v) * Math.min(1, dt * 5);
      if (!q.still) { q.s += q.d * q.v * dt; const w = q.w, end = q.s >= w.len ? w.b : q.s <= 0 ? w.a : undefined; if (end !== undefined) { if (end && this.r() < 0.94) { q.w = end.w; q.d = end.end ? -1 : 1; q.s = end.end ? end.w.len : 0; const nx = end.end ? end.w.bx : end.w.ax, nz = end.end ? end.w.bz : end.w.az; q.ox += q.x - q.ox - nx; q.oz += q.z - q.oz - nz; q.tx = 0; q.tz = 0; } else { q.s = clamp(q.s, 0.05, w.len - 0.05); q.d = -q.d; q.rest = 1.5 + this.r() * 5; } } this._stand(q); }
      const near = d2 < 18 * 18 && Math.abs(q.y - py) < 9, face = near && (q.cheer > 0 || q.safe > 0) ? Math.atan2(-dx, -dz) : q.still || q.rest > 0.4 ? q.yaw : this._heading(q); q.yaw = wrapPi(q.yaw + wrapPi(face - q.yaw) * Math.min(1, dt * 6));
      const want = near && (sp > 2.5 || q.cheer > 0) ? clamp(wrapPi(Math.atan2(-dx, -dz) - q.yaw), -1.25, 1.25) : Math.sin(q.ph * 0.13 + q.i) * 0.35; q.look += (want - q.look) * Math.min(1, dt * 6); q.up += ((q.cheer > 0 ? 1 : 0) - q.up) * Math.min(1, dt * 9); q.amp += (Math.min(1, q.v / 1.1) - q.amp) * Math.min(1, dt * 7); q.ph = (q.ph + dt * (0.5 + q.v * 4.6 / q.scale)) % (TAU * 100);
    }
  }
  /** Step aside from where the skater is heading; a leap straight up when there is no room either side. */
  _watchOut(q, dx, dz, d2, vx, vz, v2, sp) {
    let side = 0, need = 0; if (sp > 1.4) { const tc = (dx * vx + dz * vz) / v2, off = (dz * vx - dx * vz) / sp; if (tc > -0.05 && tc < 0.42 + 4 / Math.max(sp, 4) && Math.abs(off) < 1.35) { side = off >= 0 ? 1 : -1; need = 1.75 - Math.abs(off); } }
    let nx, nz; if (side) { nx = -vz / sp * side; nz = vx / sp * side; } else if (d2 < 1.0) { const l = Math.sqrt(d2) || 1; nx = l > 0.05 ? dx / l : 1; nz = l > 0.05 ? dz / l : 0; need = 1.3 - l; } else return;
    if (!this._room(q, nx, nz, need)) { nx = -nx; nz = -nz; need = side ? 3.5 - need : need; if (!this._room(q, nx, nz, need)) need = 0; } q.tx += nx * need; q.tz += nz * need; q.vh = side ? (need ? 2.9 + sp * 0.05 : 6.4) : 1.2; q.hop = Math.max(q.hop, 0.01); q.safe = 1.3; q.cool = 0.55; q.cheer = 0; if (side && sp > 5 && this.events) this.events('dodge', q);
  }
  _room(q, nx, nz, need) { return !this.w.raycast?.(q.x, q.y + 0.6, q.z, nx, 0, nz, need + 0.35, this.hit) && Math.abs(this.ground(q.x + nx * need, q.z + nz * need, q.y + 1.2) - q.y) < 0.6; }

  draw(seen, eye, shadow) {
    const D = this.batch.data; let n = 0; for (const q of this.people) {
      if (!q.on) continue; const d = Math.sqrt((q.x - eye.x) ** 2 + (q.z - eye.z) ** 2), fade = clamp((FAR + 4 - d) / 8, 0, 1); if (fade <= 0 || !seen(q.x, q.z, 1.2)) continue; const i = n++ * 4; D.iPos[i] = q.x; D.iPos[i + 1] = q.y + q.hop; D.iPos[i + 2] = q.z; D.iPos[i + 3] = q.yaw; D.iMove[i] = q.ph; D.iMove[i + 1] = q.amp; D.iMove[i + 2] = q.tuck; D.iMove[i + 3] = q.look; D.iKind[i] = q.scale * fade; D.iKind[i + 1] = q.build; D.iKind[i + 2] = q.kind; D.iKind[i + 3] = q.still ? 0.55 : q.up;
      put(D.iC1, i, q.col[0]); put(D.iC2, i, q.col[1]); put(D.iC3, i, q.col[2]); put(D.iC4, i, q.col[3]); put(D.iC5, i, q.col[4]); if (d < 60) shadow(q.x, q.y + 0.012, q.z, q.yaw, 0.17 * q.scale, 0.13 * q.scale, 1.5 * q.scale, 0);
    } this.batch.flush(n);
  }
}
const put = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; };
