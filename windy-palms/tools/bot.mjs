// Scripted and random riders for headless tests.
import { CollisionWorld } from '../src/core/collision.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { Builder } from '../src/world/kit.js';
import { rng, dist } from '../src/core/math.js';

/** Build a CollisionWorld from a function that draws with a Builder. */
export function makeWorld(fn) {
  const b = new Builder(); fn(b); const w = new CollisionWorld(); w.setGeometry(b.collision()); w.setEdges(b.edges); w.setGuides(b.guides); w.waters = b.waters;
  return { b, w };
}

/**
 * Run a rider. plan(t, sk, inp) mutates inp each step (set inp.flick = {load, dir, power} for one step to flick).
 * Returns { ev (all events with .t), path, minY, maxY, maxV, sk }.
 */
export function ride(sk, seconds, plan, { every = 0.05, stopOnBail = false } = {}) {
  const inp = emptyInput(), ev = [], path = []; let next = 0, minY = Infinity, maxY = -Infinity, maxV = 0, padStart = -1;
  for (let i = 0; i < seconds / STEP; i++) {
    const t = i * STEP; inp.flick = null; plan(t, sk, inp);
    if (inp.padOn) { if (padStart < 0) padStart = t; inp.padT = t - padStart; } else { padStart = -1; inp.padT = 0; }
    sk.step(STEP, inp);
    for (const e of sk.drain()) ev.push({ t: +t.toFixed(3), ...e });
    if (!sk.p.every(Number.isFinite) || !sk.v.every(Number.isFinite) || !sk.f.every(Number.isFinite)) throw new Error(`NaN at t=${t}`);
    minY = Math.min(minY, sk.p[1]); maxY = Math.max(maxY, sk.p[1]); maxV = Math.max(maxV, sk.speed);
    if (t >= next) { next += every; path.push({ t: +t.toFixed(2), p: sk.p.map((v) => +v.toFixed(2)), s: +sk.speed.toFixed(2), m: sk.mode }); }
    if (stopOnBail && sk.mode === 'bail') break;
  }
  return { ev, path, minY, maxY, maxV, sk, has: (type) => ev.filter((e) => e.type === type) };
}

/** Pull the thumb down for `load` seconds before time `at`, then flick. */
export const flickAt = (t, inp, at, dir = 'U', load = 0.3, from = 'D', step = STEP) => {
  const x = from.includes('L') ? -0.6 : from.includes('R') ? 0.6 : 0;
  if (t >= at - load && t < at) { inp.padOn = true; inp.padX = x; inp.padY = -0.9; }
  else if (t >= at && t < at + step) { inp.padOn = false; inp.padX = inp.padY = 0; inp.flick = { load: from, dir, power: 0.8 }; }
};

/** Mashes plausible thumb input. Returns a plan for ride(). */
export function masher(seed, { calm = 0.5 } = {}) {
  const r = rng(seed); let mode = 'roll', until = 0, steer = 0, drive = 1, flick = -1, dir = 'U', from = 'D';
  return (t, sk, inp) => {
    if (t >= until) {
      until = t + r.range(0.3, 1.6); steer = r.chance(calm) ? 0 : r.range(-1, 1); drive = r.chance(0.82) ? 1 : r.chance(0.5) ? 0 : -1;
      mode = r.pick(['roll', 'roll', 'trick', 'trick', 'manual', 'grab']); if (mode === 'trick') { flick = t + 0.28; dir = r.pick(['U', 'UL', 'UR', 'L', 'R']); from = r.pick(['D', 'D', 'DL', 'DR']); }
    }
    inp.steer = steer; inp.drive = drive; inp.padOn = false; inp.padX = inp.padY = 0;
    if (mode === 'trick') flickAt(t, inp, flick, dir, 0.27, from);
    else if (mode === 'manual' || (mode === 'grab' && sk.mode === 'air')) { inp.padOn = true; if (mode === 'grab') { inp.padX = Math.sin(seed + t); inp.padY = Math.cos(seed); } }
    if (sk.mode === 'bail' && sk.bailT > 1) sk.respawn();
  };
}
export { Skater, STEP, dist };
