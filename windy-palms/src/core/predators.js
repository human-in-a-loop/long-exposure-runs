// The things in the sea that want a piece of you: where they are, what they are up to, and what happens when they
// get there. Also the scalding chimneys and the sea's bad moods. Pure logic, so it runs without a screen; the looks
// are in life/predators.js. It never moves the player itself: it says what happened and which way the blow went.
import { seabed, offshore, caveE } from '../world/isle.js';
import { REEF, PEAKS, BRINE, VENTS, KETTLE } from '../world/seafloor.js';
import { WATER_Y } from '../world/layout.js';
import { rng, TAU, clamp, wrapPi } from './math.js';

export const HEARTS = 3;
const FIN = WATER_Y - 0.55;                     // how high a shark rides to show its fin

/** size: scale of the model. roam/charge: m/s. see: how near you must come. bite: hearts it takes. reach: how close is a bite. */
export const KIND = {
  grey: { name: 'Grey shark', size: 1.15, roam: 3.2, charge: 8.4, see: 36, bite: 1, reach: 2.6 },
  maw: { name: 'The Grinner', size: 3, roam: 3.6, charge: 9.6, see: 60, bite: 2, reach: 6, ram: true },
  needle: { name: 'Needlejaw', size: 1, roam: 4.5, charge: 11, see: 26, bite: 1, reach: 1.7 },
  eel: { name: 'Crevice eel', size: 1, roam: 2, charge: 13, see: 16, bite: 1, reach: 2.2, lurk: true },
};

/** Where they live: [kind, x, y, z, radius of its beat, how many]. */
const HOMES = [
  ['grey', REEF.x + 230, -13, REEF.z - 60, 60, 3], ['grey', REEF.x - 40, -15, REEF.z + 260, 70, 2], ['grey', PEAKS[0].x + 40, -18, PEAKS[0].z - 120, 80, 3],
  ['grey', 1150, -16, -300, 70, 2], ['grey', 1180, -20, 640, 60, 2], ['grey', 420, -14, 880, 70, 2], ['grey', -480, -18, -820, 90, 3],
  ['grey', -1180, -14, 700, 60, 2], ['grey', 260, -16, -1120, 70, 2], ['grey', -700, -10, 380, 40, 2], ['grey', 500, -22, 1330, 60, 2],
  ['maw', 820, -12, -1420, 200, 1], ['maw', -520, -30, 1330, 180, 1], ['maw', 1380, -90, 80, 130, 1], ['maw', 380, -24, 1750, 220, 1], ['maw', -1640, -20, -700, 160, 1],
  ['needle', REEF.x + 190, -9, REEF.z - 200, 34, 5], ['needle', -1560, -8, -560, 50, 5], ['needle', 1120, -10, 180, 40, 5], ['needle', 60, -9, -1080, 34, 4], ['needle', 470, -8, 950, 34, 4],
  ['eel', REEF.hole.x + 46, -34, REEF.hole.z, 1, 1], ['eel', REEF.hole.x - 30, -58, REEF.hole.z - 34, 1, 1], ['eel', REEF.x + 110, -16, REEF.z + 90, 1, 1], ['eel', PEAKS[0].x - 28, -27, PEAKS[0].z, 1, 1],
  ['eel', PEAKS[1].x + 20, -48, PEAKS[1].z + 26, 1, 1], ['eel', BRINE.x + 190, -98, BRINE.z, 1, 1], ['eel', 1448, -190, 262, 1, 1], ['eel', 566, -40, -1330, 1, 1],
  // and the Drake, which has more than its share
  ['grey', 200, -14, 2230, 90, 3], ['grey', -900, -15, 2200, 80, 3], ['grey', 1150, -14, 2320, 90, 3], ['maw', -600, -20, 2250, 180, 1], ['maw', 1350, -24, 2200, 200, 1],
];

const water = (y, x, z) => clamp(y, seabed(x, z) + 1.4, FIN);

export function spawn() {
  const r = rng(5150), list = [];
  for (const [kind, x, y, z, radius, n] of HOMES) for (let i = 0; i < n; i++) {
    const a = r() * TAU, q = { kind, hx: x + (i && radius > 1 ? (r() - 0.5) * 24 : 0), hy: y - (radius > 1 ? r() * 4 : 0), hz: z + (i && radius > 1 ? (r() - 0.5) * 24 : 0), radius: radius * (0.8 + r() * 0.4), th: a, turn: r() < 0.5 ? 1 : -1 };
    while (q.radius > 8 && nearest(q) < 16) q.radius *= 0.8;      // no beat brings anybody into the shallows
    home(q); list.push(q);
  }
  return list;
}
/** How close to land this beat ever comes. */
function nearest(q) { let m = 1e9; for (let i = 0; i < 24; i++) m = Math.min(m, offshore(q.hx + Math.cos(i / 24 * TAU) * q.radius, q.hz + Math.sin(i / 24 * TAU) * q.radius)); return m; }
function home(q) {
  q.x = q.hx + (q.radius > 1 ? Math.cos(q.th) * q.radius : 0); q.z = q.hz + (q.radius > 1 ? Math.sin(q.th) * q.radius : 0); q.y = water(q.hy, q.x, q.z);
  q.yaw = 0; q.sp = 0; q.pitch = 0; q.state = 'roam'; q.t = 0; q.cool = 0;
}

/** Swim towards a point: turning no faster than `turn`, picking speed up and losing it like something heavy. */
function steer(q, tx, ty, tz, want, turn, dt) {
  const d = wrapPi(Math.atan2(tx - q.x, tz - q.z) - q.yaw); q.yaw = wrapPi(q.yaw + clamp(d, -turn * dt, turn * dt)); q.sp += clamp(want - q.sp, -10 * dt, 14 * dt);
  const climb = clamp((ty - q.y) * 2, -q.sp * 0.8 - 1, q.sp * 0.8 + 1); q.x += Math.sin(q.yaw) * q.sp * dt; q.z += Math.cos(q.yaw) * q.sp * dt; q.y = water(q.y + climb * dt, q.x, q.z); q.pitch = Math.atan2(climb, Math.max(2, q.sp));
}

export class Predators {
  constructor() {
    this.list = spawn(); this.hearts = HEARTS; this.hurt = 0; this.mend = 0; this.t = 0; this.told = -99; this.scared = -99; this.wild = 30; this.quake = 0; this.gust = null; this.on = true;
    this.events = []; this.r = rng(77);
  }
  /** Back to full health and everyone home. */
  reset() { this.hearts = HEARTS; this.hurt = 0; this.gust = null; this.quake = 0; this.list = this.list.filter((q) => !q.temp); for (const q of this.list) home(q); }
  /** Something bit, burnt or battered the player. (x, y, z): which way the blow goes. */
  _wound(n, type, name, x, y, z, p) {
    if (this.hurt > 0) return false; this.hearts -= n; this.hurt = 1.8; this.mend = 0;
    this.events.push({ type, name, hearts: Math.max(0, this.hearts), x, y, z, p: [...p] });
    if (this.hearts <= 0) { this.events.push({ type: 'chomped', name, p: [...p] }); this.hearts = HEARTS; this.hurt = 4; }
    return true;
  }
  /**
   * prey: { p: [x, y, z] (their feet), how: 'swim' | 'dive' | 'boat' | 'squid' | null when they are out of reach }.
   * guard: where the colossal squid is, if it is about. Returns what happened (the array is reused).
   */
  update(dt, prey, guard = null) {
    const ev = this.events; ev.length = 0; if (dt <= 0) return ev;
    this.t += dt; this.hurt -= dt;
    const p = prey.p, how = prey.how, cx = p[0], cy = p[1] + 0.9, cz = p[2];
    const open = !!how && offshore(cx, cz) > 24 && caveE(cx, cy, cz) > 1.1, soft = open && (how === 'swim' || how === 'dive');   // somebody a shark could get its teeth into
    const guarded = how === 'squid' || !!guard && Math.hypot(guard[0] - cx, guard[1] - cy, guard[2] - cz) < 60;
    // hearts come back when nothing has had a go for a while, quickly once you are out of the water
    if (this.hearts < HEARTS && this.hurt <= 0 && (this.mend += dt) > (how === 'swim' || how === 'dive' ? 9 : 3)) { this.hearts++; this.mend = 0; ev.push({ type: 'mended', hearts: this.hearts }); }
    let hunting = 0; for (const q of this.list) if (q.state === 'stalk' || q.state === 'charge') hunting++;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i], K = KIND[q.kind], dx = cx - q.x, dy = cy - q.y, dz = cz - q.z, d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz);
      q.t += dt; q.cool -= dt;
      if (q.temp && (this.t > q.until && q.state !== 'charge' && d > 30 || !open)) { this.list.splice(i, 1); continue; }
      if (!q.temp && flat > 260 && q.state === 'roam') { q.th += q.turn * K.roam / Math.max(8, q.radius) * dt; if (q.radius > 1) { q.x = q.hx + Math.cos(q.th) * q.radius; q.z = q.hz + Math.sin(q.th) * q.radius; q.yaw = Math.atan2(-Math.sin(q.th) * q.turn, Math.cos(q.th) * q.turn); } continue; }
      const hunted = q.state === 'stalk' || q.state === 'charge';
      // the squid sees them off
      if (guarded && (hunted && d < 90 || q.state !== 'flee' && guard && Math.hypot(guard[0] - q.x, guard[1] - q.y, guard[2] - q.z) < 34)) {
        if (q.state !== 'flee' && this.t - this.scared > 9) { this.scared = this.t; ev.push({ type: 'scared', name: K.name }); }
        q.state = 'flee'; q.t = 0;
      }
      const boat = how === 'boat' && open, game = !guarded && (soft || boat);
      if (q.state === 'roam') {
        if (game && q.cool <= 0 && d < (q.temp ? 80 : K.see) && hunting < (q.temp ? 4 : 2) && !(K.lurk && !soft) && !(boat && q.kind !== 'grey' && q.kind !== 'maw')) {
          q.state = K.lurk ? 'charge' : 'stalk'; q.t = 0; q.wait = 1.4 + this.r() * 2.4; q.ring = 13; hunting++;
          if (this.t - this.told > 8) { this.told = this.t; ev.push({ type: 'stalked', kind: q.kind, name: K.name, p: [q.x, q.y, q.z] }); }
        } else if (q.radius > 1) {
          q.th += q.turn * K.roam / q.radius * dt; const tx = q.hx + Math.cos(q.th + q.turn * 0.25) * q.radius, tz = q.hz + Math.sin(q.th + q.turn * 0.25) * q.radius, far = Math.hypot(tx - q.x, tz - q.z);
          steer(q, tx, q.hy + Math.sin(this.t * 0.3 + q.th) * 1.5, tz, far > 20 ? K.roam * 1.6 : K.roam, 1.4, dt);
        } else { q.x += (q.hx - q.x) * Math.min(1, dt * 2); q.y += (q.hy - q.y) * Math.min(1, dt * 2); q.z += (q.hz - q.z) * Math.min(1, dt * 2); q.sp = 0; if (d < 40) q.yaw = Math.atan2(dx, dz); }
      } else if (q.state === 'stalk') {                        // round and round, closing in: your warning
        if (!game || d > K.see * 2) { q.state = 'roam'; q.t = 0; q.cool = 3; continue; }
        const a = Math.atan2(q.x - cx, q.z - cz) + q.turn * 0.55; q.ring = Math.max(boat ? 9 : 7, q.ring - dt * 2.2);
        steer(q, cx + Math.sin(a) * q.ring * (K.ram ? 1.6 : 1), how === 'dive' ? cy + 0.6 : FIN, cz + Math.cos(a) * q.ring * (K.ram ? 1.6 : 1), K.roam * 1.7, 2.6, dt);
        if (q.t > q.wait && (!boat || K.ram && this.r() < dt * 0.6)) { q.state = 'charge'; q.t = 0; }
        else if (q.t > q.wait + 7) { q.state = 'away'; q.t = 0; }
      } else if (q.state === 'charge') {
        if (!game) { q.state = 'away'; q.t = 0; continue; }
        const lead = K.lurk ? 2.4 : 1.5; steer(q, cx, K.lurk || how === 'dive' ? cy : FIN, cz, K.charge, lead, dt);
        const near = Math.hypot(cx - q.x, (cy - q.y) * 0.8, cz - q.z);
        if (near < K.reach) {
          const l = flat || 1, bx = dx / l, bz = dz / l;
          if (boat) { if (this.hurt <= 0) { this.hurt = 1.2; ev.push({ type: 'ram', name: K.name, x: bx * 9, y: 0, z: bz * 9, p: [...p] }); } }
          else this._wound(K.bite, 'chomp', K.name, bx * (6 + K.size * 2), dy > 0 ? 3 : -3, bz * (6 + K.size * 2), p);
          q.state = 'away'; q.t = 0;
        } else if (q.t > (K.lurk ? 1.3 : 4) || q.t > 0.8 && Math.sin(q.yaw) * dx + Math.cos(q.yaw) * dz < 0 && flat > K.reach + 4) { q.state = 'away'; q.t = 0; }
      } else {                                                  // away (after a go) or fleeing
        const flee = q.state === 'flee', from = flee && guard ? guard : p;
        if (K.lurk) { steer(q, q.hx, q.hy, q.hz, K.charge * 0.6, 6, dt); if (Math.hypot(q.hx - q.x, q.hz - q.z) < 1.5) { q.state = 'roam'; q.t = 0; q.cool = 5; } continue; }
        steer(q, q.x * 2 - from[0], q.hy, q.z * 2 - from[2], flee ? K.charge : K.roam * 1.5, flee ? 3 : 1.6, dt);
        if (q.t > (flee ? 7 : 3.5)) { q.state = 'roam'; q.t = 0; q.cool = 4 + this.r() * 6; }
      }
    }
    this._chimneys(cx, cy, cz, p, how);
    this._moods(dt, cx, cy, cz, p, open && (how === 'swim' || how === 'dive'), guarded);
    return ev;
  }
  /** Hovering over a chimney cooks you. */
  _chimneys(x, y, z, p, how) {
    if (how !== 'dive') return;
    for (const list of [KETTLE, VENTS]) for (const [vx, vz, h = 14] of list) {
      const d = Math.hypot(x - vx, z - vz); if (d > 4.5) continue; const bed = seabed(vx, vz); if (y < bed - 1 || y > bed + h + 9) continue;
      const l = d || 1; this._wound(1, 'scald', 'A boiling chimney', (x - vx) / l * 7, 9, (z - vz) / l * 7, p);
    }
  }
  /** Now and then, far from land, the sea picks a fight: a frenzy, a seaquake or a hard shove. */
  _moods(dt, x, y, z, p, wet, guarded) {
    const ev = this.events;
    if (this.quake > 0) {
      this.quake -= dt;
      if ((this.beat -= dt) <= 0 && wet) { this.beat = 0.45; const a = this.r() * TAU, d = 4 + this.r() * 22; ev.push({ type: 'geyser2', p: [x + Math.cos(a) * d, Math.max(seabed(x, z), y - 14), z + Math.sin(a) * d], x: (this.r() - 0.5) * 9, y: (this.r() - 0.3) * 8, z: (this.r() - 0.5) * 9 }); }
    }
    if (this.gust) { this.gust.t -= dt; if (this.gust.t <= 0 || !wet) this.gust = null; }
    if (!this.on || !wet || (this.wild -= dt) > 0) return;
    this.wild = 40 + this.r() * 50;
    const pick = this.r();
    if (pick < 0.4 && !guarded) {
      ev.push({ type: 'frenzy' });
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = { kind: 'grey', temp: true, until: this.t + 22, hx: x + Math.cos(a) * 26, hy: Math.min(y, FIN - 1), hz: z + Math.sin(a) * 26, radius: 16 + i, th: a, turn: 1 }; home(q); q.cool = i * 0.9; this.list.push(q); }
    } else if (pick < 0.7) { this.quake = 6; this.beat = 0; ev.push({ type: 'quake' }); }
    else { const a = this.r() * TAU, k = 4 + this.r() * 3; this.gust = { x: Math.cos(a) * k, y: (this.r() - 0.6) * 3, z: Math.sin(a) * k, t: 5 }; ev.push({ type: 'gust' }); }
  }
}
