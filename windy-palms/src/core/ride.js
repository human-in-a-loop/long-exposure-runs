// On a horse: it goes where the thumb points, turns the way horses do (slowly when fast), takes low steps in its stride and jumps.
//
// `p` is the ground under the saddle. A steed is a plain object the game owns: { id, name, p: [x, y, z], yaw, kind }. Without a kind it is a horse;
// 'car' (drive.js), 'heli' (fly.js) and 'glider' (glide.js) are got into and out of here too. sky: seconds until an empty helicopter has come down by itself.
import { v3, set, copy, clamp, clamp01, lerp, damp, smoothstep, wrapPi } from './math.js';
import { aim, solid, afoot } from './foot.js';
import { HULLS } from './hulls.js';
import { LINES, platform } from '../world/rail.js';
import { RIDEKIT } from '../packs/registry.js';

export const GALLOP = 13.5, LEAP = 7.4, REACH = 3.3;             // m/s flat out, m/s straight up, and how near you have to be to get on
const G = 13, STEP_UP = 0.62, FALL = 17, FLOAT = 1.28, R = 0.42, BODY = [STEP_UP + R, 1.5], RIDER = [STEP_UP + R, 1.6, 2.2];

/** What the back does at this moment of the stride: bob up and down (m), rock nose up (rad). Shared by the horse's shader, the rider's hips and nobody else. */
export function gait(speed, phase) { const run = smoothstep(4.5, 8.5, speed), on = smoothstep(0.2, 1.4, speed), a = phase * Math.PI * 2; return { run, on, bob: on * lerp(0.022 * Math.sin(a * 2), 0.075 * Math.sin(a), run), rock: on * run * 0.085 * Math.cos(a + 0.5) }; }
/** Metres per stride. */
const strideOf = (sp) => lerp(1.7, 5.4, clamp01((sp - 1.2) / 11));

/** How long and wide each is for whoever bumps into it, how high to clear it, how near to get in, and where to step out: metres to the left, metres ahead. */
const SIDES = [[1, 0], [-1, 0], [1, -0.7], [-1, -0.7], [0, -1.7], [0, 1.9]], WIDE = [[1.75, 0], [-1.75, 0], [1.75, -1], [-1.75, -1], [0, -3.4], [0, 3.4]];
const FORM = { horse: { a: -0.8, b: 1, r: 0.66, top: 1.5, reach: REACH, out: SIDES }, car: { a: -1.75, b: 1.75, r: 1.28, top: 1.15, reach: 3.4, out: WIDE }, heli: { a: -1, b: 0.8, r: 1.45, top: 2, reach: 3.4, out: WIDE }, glider: { a: -0.6, b: 0.8, r: 1.1, top: 2.4, reach: 3.2, out: WIDE }, jet: { a: -0.3, b: 0.3, r: 0.6, top: 2, reach: 2.6, out: SIDES }, boat: { a: -1.7, b: 1.7, r: 1.3, top: 1.1, reach: 4.3, out: [[2.4, 0], [-2.4, 0], [3.3, 0], [-3.3, 0], [2.4, -1.6], [-2.4, -1.6], [0, -4], [0, 4]] }, surf: { a: -0.9, b: 0.9, r: 0.5, top: 0.9, reach: 3, out: SIDES }, squid: { a: -6, b: 2, r: 2.5, top: 2.2, reach: 7, out: [[4.2, 0], [-4.2, 0], [4.2, -3], [-4.2, -3], [0, 5]] }, beluga: { a: -90, b: 22, r: 17, top: 6, reach: 24, out: [[24, 0], [-24, 0]] }, train: { a: -20, b: 20, r: 1.8, top: 3, reach: 6.5, out: SIDES } }, form = (h) => RIDEKIT[h.kind]?.form || (h.kind === 'boat' && h.hull ? AFLOAT[h.hull] : FORM[h.kind] || FORM.horse);
/** The same for each boat: a tanker is got on to from a long way off, and left well clear of its side. */
const AFLOAT = Object.fromEntries(Object.entries(HULLS).map(([k, H]) => [k, { a: -H.len * 0.75, b: H.len * 0.75, r: H.r + 0.15, top: k === 'tanker' ? 5 : k === 'yacht' ? 2.2 : 1.1, reach: k === 'tanker' ? 9 : k === 'kayak' ? 3.4 : 4.3, out: [[1, 0], [-1, 0], [1, -0.55], [-1, -0.55], [0, -1], [0, 1]].flatMap(([x, z]) => [1.2, 2.4].map((m) => [x * (H.r + m), z * (H.len + m)])) }]));

/** What you could climb onto or into from here, or null. */
export function steedNear(s) {
  if (!s.steeds.length || s.mode !== 'ground' && s.mode !== 'foot' || s.speed > 6 || s.foot && (s.foot.horse || s.foot.climb)) return null; let best = null, d = 1e9;
  for (const h of s.steeds) { if (h.capsized > 0) continue; const F = form(h), x = s.p[0] - h.p[0], z = s.p[2] - h.p[2], sn = Math.sin(h.yaw), cs = Math.cos(h.yaw), a = h.kind ? clamp(x * sn + z * cs, F.a, F.b) : 0, q = (x - sn * a) ** 2 + (z - cs * a) ** 2; if (q < d && q < form(h).reach ** 2 && Math.abs(h.p[1] - s.p[1]) < 1.6 && !(h.sky > 0) && !h.gone) { d = q; best = h; } } return best;
}
export function mount(s) {
  const h = steedNear(s); if (!h) return false; const board = !s.foot; if (board) s._quit(); s.emit('mount', { id: h.id, name: h.name, kind: h.kind || 'horse', wild: !!h.wild && !h.tamed, board, from: [...h.p, h.yaw] });
  s._snap(() => { s.mode = 'foot'; s.dir = 1; copy(s.p, h.p); set(s.f, Math.sin(h.yaw), 0, Math.cos(h.yaw)); set(s.up, 0, 1, 0); }); set(s.v, 0, 0, 0); set(s.n, 0, 1, 0); s.foot = Object.assign(afoot(), { horse: h, sp: 0, yaw: h.yaw, tilt: 0, slip: 0, wheel: 0, grade: 0, roll: 0, rate: 0, spool: 0, alt: 0 }); s.squashV -= 1.5; return true;
}
/** Out on whichever side has room. Out of a flying helicopter: board under the feet, good luck. */
export function dismount(s) {
  const o = s.foot, h = o?.horse; if (!h) return false; const { p, w, v } = s, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), wy = w.waterAt(p[0], p[2]);
  const K = RIDEKIT[h.kind]; if (K?.dismount) { const done = K.dismount(s, h); if (done !== undefined) return done; }
  // nobody gets off at the bottom of the sea: it takes you up first
  if (h.kind === 'squid' && p[1] < wy - 2.5) { if (!o.rise) { o.rise = true; s.emit('squidRise', {}); } return false; }
  // a train lets you off at stations and nowhere else
  if (h.kind === 'train') {
    if (h.at === null) { s.emit('trainWait', { at: LINES[h.line].stations[h.next].name }); return false; }
    const q = platform(LINES[h.line].stations[h.at]); s._snap(() => { copy(p, q); set(s.f, sn, 0, cs); set(s.up, 0, 1, 0); }); set(v, 0, 0, 0); s.foot = afoot(); set(s.n, 0, 1, 0); s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw] }); return true;
  }
  // the beluga too comes up first; then you slide down its side into the sea
  if (h.kind === 'beluga') {
    if (p[1] < wy - 0.5) { if (!o.rise) { o.rise = true; s.emit('belugaRise', {}); } return false; }
    settle(s); s._snap(() => { p[0] += cs * 22; p[2] -= sn * 22; p[1] = wy - 0.9; set(s.f, sn, 0, cs); set(s.up, 0, 1, 0); }); set(v, 0, 0, 0); s.foot = afoot(); set(s.n, 0, 1, 0); s.foot.swim = 1; s.foot.wy = wy; s.foot.burst = 0; s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw] }); return true;
  }
  const wet = p[1] < wy - (h.kind ? -0.2 : 0.9); let to = null;
  if ((h.kind === 'heli' || h.kind === 'glider' || h.kind === 'jet' || K?.flies) && o.air > 0 && o.alt > 2.2) { settle(s); const m = w.sphere(p[0] + cs * 1.7, p[1] + 1, p[2] - sn * 1.7, 0.5, _s) ? 0 : 1.7; s._snap(() => { p[0] += cs * m; p[2] -= sn * m; set(s.f, sn, 0, cs); set(s.up, 0, 1, 0); s.mode = 'ground'; }); s.foot = null; s.dir = 1; s.groundT = 0; s.kappa = 0; set(s.n, 0, 1, 0); s.y0 = p[1]; s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw], drop: o.alt, sky: h.sky }); s._launch(false); if (o.alt > 7) { s.high = true; s.shouted = false; s.emit('skydive', { alt: o.alt }); } return true; }
  // out of a boat and up on to a dock, if there is one alongside
  if (h.kind === 'boat' || h.kind === 'squid' || K?.floats) for (const [x, z] of form(h).out) { const X = p[0] + cs * x + sn * z, Z = p[2] - sn * x + cs * z; if (w.raycast(X, p[1] + 2.4, Z, 0, -1, 0, 2.2, _h) && _h.ny > 0.7 && _h.y > wy + 0.3 && !w.sphere(X, _h.y + 1, Z, 0.3, _s)) { to = [X, _h.y, Z]; break; } }
  const dry = !!to;
  if (!dry) for (const [x, z] of form(h).out) { const X = p[0] + cs * x + sn * z, Z = p[2] - sn * x + cs * z; if (w.sphere(X, p[1] + 1.1, Z, 0.3, _s) || w.raycast(p[0], p[1] + 1.4, p[2], (X - p[0]), 0, (Z - p[2]), 1, _h)) continue; if (wet) { to = [X, Math.min(p[1], wy - 0.9), Z]; break; } if (w.raycast(X, p[1] + 1, Z, 0, -1, 0, 2.2, _h) && _h.ny > 0.7) { to = [X, _h.y, Z]; break; } }
  settle(s); if (!to) to = [...p]; s._snap(() => { copy(p, to); set(s.f, sn, 0, cs); set(s.up, 0, 1, 0); }); const k = o.sp > 1 ? 0.35 : 0; v[0] *= k; v[2] *= k; s.foot = afoot(); set(s.n, 0, 1, 0); if (o.air > 0 && !dry) { s.foot.air = 1e-3; s.foot.jumped = true; } else v[1] = 0; if (wet && !dry) { s.foot.swim = 1; s.foot.wy = wy; s.foot.burst = 0; } s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw] }); return true;
}
/** Leave the horse standing where it is, on the ground below if it was in the air. */
export function settle(s) { const o = s.foot, h = o?.horse; if (!h) return; copy(h.p, s.p); h.yaw = wrapPi(o.yaw); h.f = [...s.f]; h.up = [...s.up]; if (o.air > 0) { const y = s.p[1], wy = s.w.waterAt(s.p[0], s.p[2]); h.p[1] = Math.max(s.w.raycast(s.p[0], y + 0.5, s.p[2], 0, -1, 0, 2400, _h) ? _h.y : wy, h.kind === 'heli' || h.kind === 'glider' || h.kind === 'boat' || RIDEKIT[h.kind]?.floats || RIDEKIT[h.kind]?.flies ? wy : h.kind ? wy - 0.42 : -1e3); if (h.kind) { h.f = [Math.sin(o.yaw), 0, Math.cos(o.yaw)]; h.up = [0, 1, 0]; h.sink = Math.max(SINK, (y - h.p[1]) / 25); h.sky = (y - h.p[1]) / h.sink; } } }
/** What is left in the air comes down by itself, at least this fast and never for much more than 25 seconds. */
export const SINK = 7;
/** How far the car's body stands above its usual place on the springs, for whoever draws the car and whoever sits in it. */
export const spring = (v) => clamp(v.squash * 0.55, -0.12, 0.16) + 0.09 * Math.min(1, v.footAir * 7);

/** The rider is gone, by falling or by magic: the horse stays, and everybody is told where. */
export function leave(s) { const h = s.foot?.horse; if (!h) return; settle(s); s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw], fell: true }); }
/** Nobody rolls or walks through a horse, but you may fly over one. */
export function round(s) {
  const { p, v } = s, on = s.foot?.horse; for (const h of s.steeds) {
    const x = p[0] - h.p[0], z = p[2] - h.p[2], y = p[1] - h.p[1], F = form(h); if (h === on || h.kind === 'beluga' || h.kind === 'train' || h.sky > 0 || x * x + z * z > Math.max(14, (F.b + F.r + 1) ** 2) || y > F.top || y < -1.4) continue; const sn = Math.sin(h.yaw), cs = Math.cos(h.yaw), a = clamp(x * sn + z * cs, F.a, F.b), dx = x - sn * a, dz = z - cs * a, d = Math.hypot(dx, dz), r = F.r + (on ? (on.kind ? 0.9 : 0.44) : 0); if (d >= r || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, k = Math.min(0.1, r - d), into = v[0] * nx + v[2] * nz; p[0] += nx * k; p[2] += nz * k; if (into < 0) { v[0] -= nx * into; v[2] -= nz * into; }
  }
}

/**
 * A horse that nobody has ridden has other ideas. It takes the reins: every second or so it throws its back up, and a
 * tap answers it. Miss twice and you are off; see five of them out and it is yours.
 */
const BUCKS = 5, EVERY = 1.25;
function buck(s, dt, o, h) {
  if (o.bucks === undefined) { o.bucks = o.missed = 0; o.next = 0.9; o.held = false; o.head = o.yaw; s.emit('wild', { name: h.name }); }
  // a tap in the half second before the kick or just after it holds on
  if (o.tap > 0) { o.tap = 0; if (o.next < 0.55 || o.next > EVERY - 0.45) o.held = true; }
  const before = o.next; o.next -= dt;
  if (before > EVERY - 0.45 && o.next <= EVERY - 0.45 && o.bucks > 0) {
    if (o.held) s.emit('held', { left: BUCKS - o.bucks }); else o.missed++;
    o.held = false;
    if (o.missed >= 2) { o.thrown = o.bucked = true; s.emit('bucked', { name: h.name }); }
    else if (o.bucks >= BUCKS) { h.tamed = true; o.bucks = undefined; s.emit('tamed', { name: h.name }); return { x: 0, z: 0, m: 0, go: false }; }
  }
  if (o.next <= 0) { o.next += EVERY; o.bucks++; o.head = o.yaw + (o.bucks % 2 ? 1.7 : -2.1); s.squashV += 3.4; if (o.air <= 0) { s.v[1] = 4.6; o.air = 1e-3; o.jumped = true; o.peak = s.p[1]; } s.emit('buck', {}); }
  return { x: Math.sin(o.head), z: Math.cos(o.head), m: 0.8, go: true };
}

/** One step in the saddle. */
export function ride(s, dt, inp) {
  const { p, v, w, f, n } = s, o = s.foot, h = o.horse; o.t += dt; s.groundT += dt; if (inp.jump) { o.tap = 0.16; inp.jump = false; } else o.tap -= dt;
  const wild = h.wild && !h.tamed, A = wild ? buck(s, dt, o, h) : aim(inp);
  const { x: dx, z: dz, m, go } = A, free = o.air > 0, turn = go ? wrapPi(Math.atan2(dx, dz) - o.yaw) : 0, at = Math.abs(turn), wy = w.waterAt(p[0], p[2]), deep = clamp01((wy - p[1]) / FLOAT), sp0 = o.sp;
  // the thumb asks, the horse decides: round first, then on
  let want = go ? lerp(1.7, GALLOP, smoothstep(0.34, 0.97, m)) : 0; want = at > 2.1 ? Math.min(want, 1.4) : want * (1 - 0.5 * clamp01((at - 0.5) / 1.4)); want = Math.min(want, lerp(GALLOP, 3.8, deep)); const up = clamp(-(n[0] * f[0] + n[2] * f[2]) / Math.max(0.3, n[1]), -0.8, 1.5); if (!free) want *= 1 - 0.38 * clamp01(up);
  const rate = free ? 0.7 : lerp(3.8, 1.75, clamp01(o.sp / GALLOP)); o.yaw = wrapPi(o.yaw + clamp(turn * 6, -rate, rate) * dt); const dv = want - o.sp; if (!free) o.sp += clamp(dv, -(go ? 13 : 10) * dt, lerp(8.5, 4.5, clamp01(o.sp / GALLOP)) * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); v[0] = sn * o.sp; v[2] = cs * o.sp; if (o.slip > 0) { o.slip = Math.max(0, o.slip - dt * 9); v[0] += o.sx * o.slip; v[2] += o.sz * o.slip; } p[0] += v[0] * dt; p[2] += v[2] * dt; const B = s.bounds; p[0] = clamp(p[0], B[0] + 4, B[2] - 4); p[2] = clamp(p[2], B[1] + 4, B[3] - 4);
  // chest and nose first, then the rider
  solid(s, R, BODY, dx, dz, sn * 0.72, cs * 0.72); solid(s, R, BODY, dx, dz, -sn * 0.6, -cs * 0.6); solid(s, 0.3, RIDER, dx, dz); const along = v[0] * sn + v[2] * cs; if (o.slip <= 0) o.sp = clamp(along, 0, o.sp); if (sp0 - o.sp > 5 && !free) { s.emit('whoa', { speed: sp0 }); s.squashV -= 3; }

  if (!wild && o.tap > 0 && o.air < 0.12 && !o.jumped) { const wet = deep > 0.6; v[1] = wet ? 9.4 : LEAP; o.air = Math.max(o.air, 1e-3); o.jumped = true; o.tap = 0; o.peak = p[1]; s.squashV += 2.2; s.emit('horseJump', { speed: o.sp, wet }); if (o.sp < 2.4 && go) o.sp = 2.4; }
  if (o.air > 0) {
    o.air += dt; v[1] -= G * (s.grav || 1) * dt; const y0 = p[1]; p[1] += v[1] * dt; o.peak = Math.max(o.peak ?? y0, p[1]); if (v[1] > 0 && w.raycast(p[0], p[1] + 1, p[2], 0, 1, 0, 1.6, _h)) { v[1] = 0; p[1] = Math.min(p[1], _h.y - 2.6); }
    if (v[1] <= 0.5 && w.raycast(p[0], y0 + 0.9, p[2], 0, -1, 0, 0.9 + (y0 - p[1]) + 0.01, _h)) {
      const hard = Math.max(0, -(v[0] * _h.nx + v[1] * _h.ny + v[2] * _h.nz)); p[1] = _h.y; set(n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; const t = o.air; o.air = 0; o.jumped = false; v[1] = 0; s.squashV -= Math.min(5, hard * 0.4); if (hard > FALL) { leave(s); s.foot = null; s._bail('fall', hard); return; }
      if (t > 0.12) s.emit('horseLand', { speed: hard, surf: s.surf, height: Math.max(0, (o.peak ?? p[1]) - p[1]), dist: o.sp * t }); o.peak = undefined;
    } else if (p[1] < wy - FLOAT && v[1] < 0) { if (v[1] < -3) s.emit('dive', { speed: -v[1], p: v3(p[0], wy, p[2]), v: v3(...v), horse: true }); o.air = 0; o.jumped = false; }
  } else if (w.raycast(p[0], p[1] + STEP_UP + 0.2, p[2], 0, -1, 0, STEP_UP + 0.85, _h) && _h.y > wy - FLOAT) {
    const d = _h.y - p[1]; if (d < -0.34 && o.sp > 3) { o.air = 1e-3; o.jumped = false; v[1] = Math.min(0, v[1]); o.peak = p[1]; } else { if (Math.abs(d) > 0.02 + o.sp * dt * 1.2) s.off[1] -= d; p[1] = _h.y; set(n, _h.nx, _h.ny, _h.nz); s.surf = _h.surf; v[1] = -(n[0] * v[0] + n[2] * v[2]) / Math.max(0.3, n[1]); }
    if (n[1] < 0.66) { const l = Math.hypot(n[0], n[2]) || 1; o.sx = n[0] / l; o.sz = n[2] / l; o.slip = Math.min(5, o.slip + 34 * dt); o.sp = Math.max(0, o.sp - 30 * dt * clamp01(up)); }      // too steep for hooves
  } else if (p[1] < wy + 0.3 && wy > -1e3) { const rest = wy - FLOAT; p[1] += (rest - p[1]) * damp(7, dt); v[1] = 0; set(n, 0, 1, 0); o.jumped = false; } else { o.air = 1e-3; o.jumped = false; v[1] = Math.min(0, v[1]); o.peak = p[1]; }

  // the body follows the hill, and rears a little into a jump
  const slope = o.air > 0 ? clamp(v[1] * 0.05, -0.32, 0.38) : Math.atan(clamp(-(n[0] * sn + n[2] * cs) / Math.max(0.3, n[1]), -0.8, 0.8)); o.tilt += (slope - o.tilt) * damp(o.air > 0 ? 6 : 9, dt); const c = Math.cos(o.tilt), t = Math.sin(o.tilt); set(f, sn * c, t, cs * c); set(s.up, -sn * t, c, -cs * t);
  const a = o.phase; if (o.air <= 0) { if (o.sp > 0.25) { o.phase = (a + o.sp * dt / strideOf(o.sp)) % 1; const run = o.sp > 6.5; for (const b of run ? BEATS.gallop : BEATS.walk) if (a < b && o.phase >= b || o.phase < a && (b > a || b <= o.phase)) s.emit('hoof', { speed: o.sp, surf: s.surf, run, first: b === 0.02, deep: deep > 0.05 }); } }
  s.airT = o.air; copy(h.p, p); h.yaw = o.yaw; if (o.air <= 0 && n[1] > 0.97 && deep <= 0 && (s.safeT += dt) > 0.6 && !w.boxHit(p[0], p[1] + 0.5, p[2], 1.5)) { set(_f, sn, 0, cs); s.keep(p, _f, true); }
}
const BEATS = { walk: [0.02, 0.27, 0.52, 0.77], gallop: [0.02, 0.17, 0.32] }, _h = {}, _s = {}, _f = [0, 0, 1];
