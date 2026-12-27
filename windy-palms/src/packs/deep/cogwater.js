// Cogwater Deep: a clockmaker's quarter that slid into the sea with every clock still wound. The great clock keeps the
// game's own time and strikes the hours, the cogs turn and carry whoever stands on them, a pendulum swings across the way
// in, and clockwork crabs go round on their errands. All of it is original.
import { definePlace, defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { LAMP } from '../../life/shape.js';
import { seabed } from '../../world/isle.js';
import { DAY } from '../../weather.js';
import { TAU, clamp, lerp } from '../../core/math.js';
import { deepScene, floorDisc, troubleHerd, shelter, glowing, painted, SHINE, limb, blob, neon, fishShape, jellyShape, school, swimSchool, face } from './drowned.js';

const AT = { x: 1150, z: -120 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
export const TOWER = { x: 0, z: 24 };
/** The cogs that make a stair up beside the tower: across, along, and how high over the floor. */
export const STAIRS = [[-13, 8, 6], [-17, 24, 12], [-12, 40, 18], [4, 45, 24]];
export const COG = { r: 5, spin: 0.24 };
export const PEND = { x: 0, z: -14, high: 17, len: 12.5, swing: 0.85, rate: 1.25 };
const BRASS = 0xc89a3a, COPPER = 0xb8643a, STEEL = 0x8a9ab0, IVORY = 0xcdbf96, WOOD = 0x7a5238, INK = 0x2a2030;

const HOUR_AT = { golden: 16.5, dusk: 19.5, night: 21.5, dawn: 29, noon: 35 }, FIXED = { golden: 17.5, dusk: 20, night: 0, dawn: 6, noon: 12 };
/** What the great clock reads, 0 to 24: `setting` is the player's choice of time, `clock` the seconds the day has run. */
export function hourOf(setting, clock = 0) {
  if (setting !== 'cycle') return FIXED[setting] ?? 10 + 10 / 60;
  const total = DAY.reduce((a, [, hold, turn]) => a + hold + turn, 0); let s = ((clock % total) + total) % total;
  for (let i = 0; i < DAY.length; i++) {
    const [id, hold, turn] = DAY[i], span = hold + turn;
    if (s < span) { const from = HOUR_AT[id]; let to = HOUR_AT[DAY[(i + 1) % DAY.length][0]]; while (to <= from) to += 24; return lerp(from, to, s / span) % 24; }
    s -= span;
  }
  return 12;
}
/** The pendulum's lean at time t, radians from hanging straight. */
export const swingAt = (t) => PEND.swing * Math.sin(t * PEND.rate);
const WORDS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

// ------------------------------------------------------------------------------------------------ the shapes
/** A cog wheel of radius r standing in the XY plane, so a roll turns it. Slot 1 = metal. */
function cogShape(r, teeth, t = 0.45) {
  const s = new Shape({ gloss: 1.1, slot: 1, c: 0xffffff }), n = teeth * 2;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; s.rod([Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, 0], [Math.cos(b) * r * 0.84, Math.sin(b) * r * 0.84, 0], t * 0.75); }
  for (let i = 0; i < teeth; i++) s.at(0, 0, 0, { roll: i / teeth * TAU }, () => s.box(-r * 0.085, r * 0.84, -t * 0.75, r * 0.085, r * 1.08, t * 0.75));
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.rod([0, 0, 0], [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 0], t * 0.4); }
  s.with({ slot: 0, c: 0x4a3a28 }, () => s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => s.cyl(-t * 1.2, t * 1.2, r * 0.2, r * 0.2, 12)));
  return s;
}
/** A clock hand pointing up from its pivot. */
function handShape(len, w) {
  const s = new Shape({ gloss: 0.5, c: INK });
  s.box(-w, -len * 0.16, -0.07, w, len * 0.82, 0.07);
  s.leaf([[-w * 2.6, len * 0.78, 0.08], [w * 2.6, len * 0.78, 0.08], [0, len, 0.08]]); s.leaf([[-w * 2.6, len * 0.78, -0.08], [w * 2.6, len * 0.78, -0.08], [0, len, -0.08]]);
  s.with({ c: BRASS, gloss: 1.2 }, () => s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => s.cyl(-0.12, 0.12, 0.42, 0.42, 12)));
  return s;
}
function pendShape() {
  const s = new Shape({ gloss: 1.2, c: BRASS });
  s.rod([0, 0, 0], [0, -PEND.len, 0], 0.22);
  s.at(0, -PEND.len, 0, { pitch: Math.PI / 2 }, () => s.cyl(-0.4, 0.4, 2.2, 2.2, 22));
  s.with({ c: 0xfff0a0, lamp: LAMP.ALWAYS }, () => s.at(0, -PEND.len, 0, () => s.ball(0.75, 0.75, 0.55, 10, 6)));
  return s;
}
/** A fish with a ring of cog teeth round its middle. */
function cogfishShape() {
  const s = fishShape();
  s.with({ slot: 0, c: BRASS, gloss: 1.2 }, () => { for (let i = 0; i < 10; i++) s.at(0, 0, 0.04, { roll: i / 10 * TAU }, () => s.box(-0.035, 0.17, -0.06, 0.035, 0.31, 0.06)); });
  return s;
}
/** A clockwork crab, facing +Z, with a key in its back that goes round. Slot 1 = tin. */
function crabShape() {
  const s = new Shape({ gloss: 1.1, slot: 1, c: 0xffffff });
  s.at(0, 0.52, 0, () => s.ball(0.62, 0.3, 0.46, 12, 7));
  for (const side of [-1, 1]) for (let k = 0; k < 3; k++) s.with({ part: (k + (side > 0 ? 1 : 0)) % 2 ? PART.LEG_A : PART.LEG_B, slot: 0, c: 0x4a3a30 }, () => {
    const knee = [side * 0.92, 0.42, -0.38 + k * 0.36]; s.rod([side * 0.46, 0.48, -0.24 + k * 0.24], knee, 0.07); s.rod(knee, [side * 1.06, 0.02, -0.4 + k * 0.4], 0.055);
  });
  for (const side of [-1, 1]) { s.rod([side * 0.3, 0.56, 0.32], [side * 0.56, 0.68, 0.74], 0.08); s.at(side * 0.62, 0.72, 0.9, () => s.ball(0.17, 0.12, 0.24, 8, 5)); s.rod([side * 0.14, 0.72, 0.34], [side * 0.17, 0.98, 0.42], 0.035); }
  s.with({ slot: 0, c: 0xfff8ee, lamp: LAMP.ALWAYS }, () => { for (const side of [-1, 1]) s.at(side * 0.17, 1.02, 0.43, () => s.ball(0.085, 0.085, 0.085, 7, 5)); });
  s.with({ slot: 0, c: BRASS, gloss: 1.3, part: PART.SPIN }, () => { s.rod([0, 0.74, 0], [0, 1.08, 0], 0.045); s.box(-0.3, 1.04, -0.04, -0.06, 1.3, 0.04); s.box(0.06, 1.04, -0.04, 0.3, 1.3, 0.04); });
  return s;
}
/** Old Tock: a sea turtle in a flat cap with a watchmaker's glass in one eye, facing +Z. */
function turtleShape() {
  const s = new Shape({ gloss: 0.7 });
  s.with({ c: 0x4a7a5a }, () => s.at(0, 0.95, -0.25, () => s.ball(1.15, 0.78, 1.3, 14, 8)));
  s.with({ c: 0xd8c890 }, () => s.at(0, 0.72, -0.2, () => s.ball(1.0, 0.44, 1.16, 12, 6)));
  s.with({ c: 0x39604a }, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.at(Math.cos(a) * 0.62, 1.5, -0.25 + Math.sin(a) * 0.7, () => s.ball(0.3, 0.16, 0.34, 8, 4)); } s.at(0, 1.66, -0.25, () => s.ball(0.36, 0.14, 0.4, 8, 4)); });
  s.with({ c: 0x8ab86a }, () => {
    s.rod([0, 0.95, 0.8], [0, 1.45, 1.3], 0.22); s.at(0, 1.58, 1.42, () => s.ball(0.36, 0.33, 0.42, 10, 7));
    for (const side of [-1, 1]) { s.at(side * 1.12, 0.55, 0.5, { yaw: side * 0.6 }, () => s.ball(0.56, 0.1, 0.24, 9, 5)); s.at(side * 0.86, 0.45, -1.15, { yaw: -side * 0.7 }, () => s.ball(0.36, 0.09, 0.19, 8, 4)); }
  });
  s.with({ c: 0x171020 }, () => { for (const side of [-1, 1]) s.at(side * 0.16, 1.68, 1.78, () => s.ball(0.055, 0.065, 0.04, 6, 4)); });
  s.with({ c: BRASS, gloss: 1.4 }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; s.rod([0.16 + Math.cos(a) * 0.14, 1.68 + Math.sin(a) * 0.14, 1.83], [0.16 + Math.cos(b) * 0.14, 1.68 + Math.sin(b) * 0.14, 1.83], 0.018); } s.rod([0.3, 1.68, 1.82], [0.36, 1.3, 1.5], 0.008); });
  s.with({ c: 0x8a3a3a }, () => { s.at(0, 1.89, 1.34, () => s.ball(0.33, 0.11, 0.34, 10, 5)); s.box(-0.16, 1.84, 1.58, 0.16, 1.89, 1.78); });
  return s;
}

// ------------------------------------------------------------------------------------------------ the place
export const COGWATER = definePlace({
  id: 'cogwater', name: 'Cogwater Deep', sub: 'Somebody left every clock wound', tag: 'Sunken clockworks', kind: 'deep',
  x: AT.x, z: AT.z, r: 130, look: ['#7a5a2a', '#ffd27a'], chaos: [],
  dives: [
    { id: 'cogwater', name: 'Cogwater Deep', desc: 'Sunken clockworks: ride the cogs, mind the pendulum', x: 0, z: -44, y: bed(0, -44) + 11, yaw: 0 },
    { id: 'cogwater-clock', name: 'Cogwater, at the clock face', desc: 'Up by the great clock, which keeps your time of day', x: 0, z: -2, y: bed(TOWER.x, TOWER.z) + 31, yaw: 0 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand, T = TOWER, by = bed(T.x, T.z);
    // the floor is laid out like a dial round the tower
    floorDisc(sc, k, 112, { rings: 26, spokes: 48, solid: true, lift: 0.05, colour: (x, z, c) => {
      const d = Math.hypot(x - T.x, z - T.z), h = (Math.atan2(x - T.x, z - T.z) / TAU * 12 + 12.5) % 1;
      return d > 31 && d < 34.5 || d > 23 && d <= 31 && Math.abs(h - 0.5) < 0.09 ? 0x9a7a3a : c;
    } });

    // ---- the clock tower
    m.box(T.x - 7.5, by - 3, T.z - 7.5, T.x + 7.5, by + 1.2, T.z + 7.5, painted(0x5a4a3a, true), { faces: 'xXYzZ' });
    m.box(T.x - 4.5, by + 1.2, T.z - 4.5, T.x + 4.5, by + 26, T.z + 4.5, painted(WOOD, true), { faces: 'xXzZ' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.cyl(T.x + sx * 4.5, by + 1.2, T.z + sz * 4.5, 0.6, by + 26, 0.6, 8, painted(BRASS, true));
    for (const y of [7, 14, 21]) m.box(T.x - 4.75, by + y, T.z - 4.75, T.x + 4.75, by + y + 0.45, T.z + 4.75, painted(COPPER), { faces: 'xXyYzZ' });
    m.box(T.x - 1.5, by + 1.2, T.z - 4.62, T.x + 1.5, by + 5.4, T.z - 4.52, painted(0x2a1a12), { faces: 'z' });
    for (const y of [9.4, 16.4, 23]) m.box(T.x - 3.6, by + y, T.z - 4.6, T.x - 2.2, by + y + 2.2, T.z - 4.52, glowing(0xffd27a), { faces: 'z' });
    m.box(T.x - 6.2, by + 26, T.z - 5.6, T.x + 6.2, by + 39.5, T.z + 5.6, painted(0x8a5a38, true), { faces: 'xXyYzZ' });
    m.cyl(T.x, by + 39.5, T.z, 9.4, by + 47, 0.15, 4, painted(COPPER, true));
    blob(m, T.x, by + 47.5, T.z, 0.75, 0.75, 0.75, glowing(0xffd23f, SHINE.PULSE), 10, 6);
    sc.halo(T.x, by + 47.5, T.z, 2.6, 0xffd23f, 0.7);
    // the face: cream, a brass rim, twelve marks (hand angles run clockwise for somebody looking at it)
    const fy = by + 32.8, fz = T.z - 5.66, ring = (r) => Array.from({ length: 41 }, (_, i) => [T.x + Math.cos(i / 40 * TAU) * r, fy + Math.sin(i / 40 * TAU) * r, fz - 0.06]);
    m.poly(ring(5.3).slice(0, 40), glowing(IVORY));
    limb(m, ring(5.45), 0.4, 0.4, 6, painted(BRASS));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = i % 3 ? 0.2 : 0.38; blob(m, T.x - Math.sin(a) * 4.45, fy + Math.cos(a) * 4.45, fz - 0.14, s, s, 0.08, painted(INK), 8, 5); }
    sc.light(T.x, fy, fz - 7, 0xffe0a0, 22, 1.15);
    const hourHand = sc.herd(handShape(3.1, 0.22), 1, { name: 'hour-hand' }), minuteHand = sc.herd(handShape(4.6, 0.13), 1, { name: 'minute-hand' });
    sc.gold('spire', T.x, by + 50.4, T.z);

    // ---- cogs on the walls of the tower, meshing and turning: [x, y, z, heading, size, speed]
    const WALL = [
      [T.x + 2.2, by + 11.4, T.z - 4.98, 0, 0.8, 0.5], [T.x - 0.9, by + 13.6, T.z - 4.98, 0, 0.48, -0.83],
      [T.x - 4.98, by + 18, T.z - 1.2, Math.PI / 2, 1, 0.36], [T.x - 4.98, by + 13.6, T.z + 1.8, Math.PI / 2, 0.6, -0.6],
      [T.x + 4.98, by + 9.6, T.z + 1.2, Math.PI / 2, 0.9, -0.44], [T.x + 4.98, by + 13.4, T.z - 1.9, Math.PI / 2, 0.62, 0.64],
    ];
    const wall = sc.herd(cogShape(3, 14, 0.4), WALL.length, { name: 'wall-cogs' });

    // ---- the stair: four flat cogs on posts, turning, to stand on and ride
    const stairs = STAIRS.map(([x, z, h], i) => ({ x, z, top: bed(x, z) + h, way: i % 2 ? -1 : 1 }));
    for (const q of stairs) {
      m.cyl(q.x, bed(q.x, q.z) - 1, q.z, 1.1, q.top - 1, 0.7, 8, painted(STEEL, true));
      m.cyl(q.x, q.top - 0.9, q.z, COG.r * 0.8, q.top, COG.r * 0.8, 20, painted(0x6a5230, true), { base: true });
      sc.halo(q.x, q.top + 0.6, q.z, 1.2, 0xffd27a, 0.45);
    }
    const flat = sc.herd(cogShape(COG.r, 16, 0.45), stairs.length, { name: 'stair-cogs' });
    sc.gold('stair', stairs[3].x, stairs[3].top + 2.6, stairs[3].z);
    sc.light(stairs[1].x + 4, stairs[1].top + 4, stairs[1].z, 0x9fe8ff, 17, 0.7);

    // ---- the way in: an arch with the name, and the pendulum hanging in it
    const py = bed(PEND.x, PEND.z) + PEND.high;
    for (const e of [-1, 1]) { const y = bed(e * 9.5, PEND.z); limb(m, [[e * 9.5, y - 0.6, PEND.z], [e * 9.5, py + 0.6, PEND.z]], 0.75, 0.55, 8, painted(BRASS, true)); blob(m, e * 9.5, py + 1.5, PEND.z, 0.7, 0.7, 0.7, glowing(0x6fe8ff, SHINE.PULSE), 9, 6); }
    limb(m, [[-9.5, py + 0.6, PEND.z], [9.5, py + 0.6, PEND.z]], 0.55, 0.55, 8, painted(COPPER, true));
    m.at(0, py + 1.5, PEND.z, () => neon(m, 'COGWATER', 0.17, 0xffd23f));
    const pend = sc.herd(pendShape(), 1, { name: 'pendulum' });
    sc.gold('arch', 0, py + 4.6, PEND.z);
    sc.light(0, py - 6, PEND.z - 5, 0xffc880, 18, 0.9);

    // ---- loose wheels half buried about the place
    const LAIN = Array.from({ length: 16 }, () => { const a = rand() * TAU, d = 16 + rand() * 62, x = Math.cos(a) * d, z = T.z + Math.sin(a) * d; return { x, z, y: bed(x, z) + 0.15, s: 0.3 + rand() * 0.9, a: rand() * TAU, tip: (rand() - 0.5) * 0.7, tint: [BRASS, COPPER, STEEL, 0x7a8a6a][Math.floor(rand() * 4)] }; });
    const lain = sc.herd(cogShape(3, 12, 0.4), LAIN.length, { name: 'lain-cogs' });

    // ---- the keeper
    const tx = -9, tz = 2, ty = bed(tx, tz);
    const keeper = sc.herd(turtleShape(), 1, { name: 'keeper' });
    sc.halo(tx, ty + 3.4, tz, 1.3, 0xffe070, 0.6);
    k.talk({ p: [tx, ty + 0.8, tz], name: 'Old Tock', r: 4, lines: [
      'Wound it this morning. Or last century. Down here they feel much the same.',
      'The big clock keeps your time, not mine. Look up, then go and be somewhere.',
      'Stand on a cog and it will take you round. Do not stand on two at once.',
      'The pendulum has the right of way. It has never once given it up.',
    ] });

    // ---- crabs on their rounds, fish, jellies, bubbles
    const CRABS = Array.from({ length: 9 }, (_, i) => ({ r: 13 + (i % 3) * 7 + rand() * 3, a: i / 9 * TAU, w: (i % 2 ? -1 : 1) * (0.07 + rand() * 0.06), s: 0.8 + rand() * 0.7, tint: [0xd8663a, BRASS, 0x5ab0a0, 0xc86a8a][i % 4] }));
    const crabs = sc.herd(crabShape(), CRABS.length, { name: 'crabs', hip: 0.5 });
    const shoal = school(rand, 34, AT.x + T.x, by + 24, AT.z + T.z, { r: [10, 22], tall: 20, w: [0.12, 0.24], tints: [BRASS, COPPER, STEEL, 0xffd27a] });
    const fish = sc.herd(cogfishShape(), shoal.length, { name: 'cogfish', tail: -0.3 });
    const jellies = sc.herd(jellyShape(), 10, { name: 'cog-jellies', glass: true, hip: 0 });
    const J = Array.from({ length: 10 }, (_, i) => ({ x: (rand() - 0.5) * 60, z: -26 + rand() * 56, h: 6 + rand() * 24, s: 0.8 + rand(), a: rand() * TAU, c: i % 2 ? 0xffc23f : 0xff9a6a }));
    for (const q of J) q.halo = sc.halo(q.x, bed(q.x, q.z) + q.h, q.z, q.s * 0.9, q.c, 0.35);
    for (const [x, z] of [[-24, -8], [22, 12], [-6, 52], [16, 38]]) sc.bubbles(x, bed(x, z) + 0.5, z, { n: 9, span: 34, speed: 2.4 });
    sc.plankton(110, 70, 1.5, 36, [0xffd27a, 0x9fe8ff, 0xfff0e0]);

    // ---- time. The rides go by the clock they are drawn with, so follow the frame clock once there is one
    let now = 0, drawn = null, hour = hourOf('golden'), struck = -1, knock = 0;
    k.onLife((dt, t, c) => { drawn = t; hour = hourOf(c.game?.settings.time ?? 'golden', c.game?.weather?.clock ?? 0); });
    k.onStep((dt, c) => {
      const was = now; now = drawn ?? now + dt; const step = now - was;
      const sk = c.sk, p = sk.p, px = p[0] - AT.x, pz = p[2] - AT.z, near = Math.hypot(px - T.x, pz - T.z) < 130 && p[1] < -6;
      // the hours strike
      const h = Math.floor(hour);
      if (h !== struck) { if (struck >= 0 && near) { c.sound?.('chime'); c.toast?.(`The great clock strikes ${WORDS[h % 12]}`, 'wave'); } struck = h; }
      knock = Math.max(0, knock - dt);
      if (step < 0 || step > 0.5 || !sk.foot?.swim) return;
      // the pendulum bats whoever is in its way
      const a = swingAt(now), bx = PEND.x + Math.sin(a) * PEND.len, bob = py - Math.cos(a) * PEND.len;
      if (knock <= 0 && Math.abs(pz - PEND.z) < 1.6 && Math.hypot(px - bx, p[1] + 0.9 - bob) < 2.8) {
        const way = Math.sign(Math.cos(now * PEND.rate)) || 1; sk.v[0] += way * 13; sk.v[1] += 3; knock = 1.4; c.sound?.('bonk', { kind: 'car' }); c.kick?.(0.35); c.toast?.('DONG', 'back');
      }
      // and the flat cogs carry whoever is standing on them
      if (sk.v[1] > 3) return;
      for (const q of stairs) {
        const dx = px - q.x, dz = pz - q.z;
        if (dx * dx + dz * dz > (COG.r * 1.05) ** 2 || p[1] < q.top - 0.35 || p[1] > q.top + 1.5) continue;
        const d = q.way * COG.spin * step, cs = Math.cos(d), sn = Math.sin(d);
        p[0] = AT.x + q.x + dx * cs + dz * sn; p[2] = AT.z + q.z + dz * cs - dx * sn;
        break;
      }
    });

    sc.onLife((dt, t, c) => {
      const h = hour % 12;
      hourHand.set(0, AT.x + T.x, fy, AT.z + fz - 0.28, 0, { roll: h / 12 * TAU }); hourHand.flush(1);
      minuteHand.set(0, AT.x + T.x, fy, AT.z + fz - 0.46, 0, { roll: (hour % 1) * TAU }); minuteHand.flush(1);
      WALL.forEach(([x, y, z, yaw, s, w], i) => wall.set(i, AT.x + x, y, AT.z + z, yaw, { scale: s, roll: t * w, tint: [BRASS, COPPER, STEEL][i % 3] })); wall.flush(WALL.length);
      stairs.forEach((q, i) => flat.set(i, AT.x + q.x, q.top - 0.3, AT.z + q.z, q.way * COG.spin * t, { pitch: Math.PI / 2, tint: i % 2 ? COPPER : BRASS })); flat.flush(stairs.length);
      pend.set(0, AT.x + PEND.x, py, AT.z + PEND.z, 0, { roll: swingAt(t) }); pend.flush(1);
      LAIN.forEach((q, i) => lain.set(i, AT.x + q.x, q.y, AT.z + q.z, q.a, { scale: q.s, pitch: Math.PI / 2 + q.tip, tint: q.tint })); lain.flush(LAIN.length);
      keeper.set(0, AT.x + tx, ty + 0.5 + Math.sin(t * 0.9) * 0.18, AT.z + tz, face({ x: AT.x, z: AT.z }, c, tx, tz), { scale: 1.25 }); keeper.flush(1);
      CRABS.forEach((q, i) => { const a = q.a + t * q.w, x = T.x + Math.cos(a) * q.r, z = T.z + Math.sin(a) * q.r; crabs.set(i, AT.x + x, bed(x, z) + 0.05, AT.z + z, Math.atan2(-Math.sin(a) * q.w, Math.cos(a) * q.w), { scale: q.s, rate: 9, phase: i, tint: q.tint }); }); crabs.flush(CRABS.length);
      J.forEach((q, i) => { const y = bed(q.x, q.z) + q.h + Math.sin(t * 0.45 + q.a) * 1.4; jellies.set(i, AT.x + q.x, y, AT.z + q.z, q.a, { scale: q.s, rate: 1.3, phase: q.a, tint: q.c }); sc.sprites.move(q.halo, AT.x + q.x, y, AT.z + q.z); }); jellies.flush(J.length);
      fish.flush(swimSchool(fish, 0, shoal, t, c));
    });
    shelter(k, k.r);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
defineChaos({
  id: 'cogs', title: 'Loose cogs', sub: 'Something up there has come undone', secs: 22, where: ['cogwater'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = sk.p; e.list ||= []; e.next ??= 0.2; e.hit = Math.max(0, (e.hit || 0) - dt);
    const herd = troubleHerd(c, 'cogs', () => cogShape(1.5, 10, 0.34), 16);
    if ((e.next -= dt) <= 0 && e.t < e.secs - 4 && e.list.length < 16) {
      e.next = 0.35 + c.rand() * 0.5;
      const x = p[0] + (c.rand() - 0.5) * 18, z = p[2] + (c.rand() - 0.5) * 18;
      e.list.push({ x, y: p[1] + 13 + c.rand() * 7, z, vx: (p[0] - x) * 0.14, vz: (p[2] - z) * 0.14, fall: 5 + c.rand() * 4, spin: (c.rand() - 0.5) * 7, yaw: c.rand() * TAU, s: 0.6 + c.rand() * 0.8, age: 0, tint: [BRASS, COPPER, STEEL][Math.floor(c.rand() * 3)] });
    }
    let n = 0;
    for (const q of e.list) {
      q.age += dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y -= q.fall * dt;
      if (e.hit <= 0 && sk.foot?.swim && Math.hypot(p[0] - q.x, p[2] - q.z) < 1.1 + q.s && Math.abs(p[1] + 0.9 - q.y) < 1.3 + q.s) {
        e.hit = 0.9; const a = Math.atan2(p[0] - q.x, p[2] - q.z); sk.v[0] += Math.sin(a) * 7; sk.v[2] += Math.cos(a) * 7; sk.v[1] -= 4; q.spin *= -1;
        c.sound('bonk', { kind: 'car' }); c.shake(0.3); c.toast(['Clonk!', 'Mind the works!', 'Cogged!', 'That one had teeth'][Math.floor(c.rand() * 4)], 'back');
      }
      if (q.age < 6) herd.set(n++, q.x, q.y, q.z, q.yaw, { scale: q.s * clamp(Math.min(q.age * 3, (6 - q.age) * 3), 0, 1), roll: q.age * q.spin, pitch: Math.sin(q.age * 2 + q.yaw) * 0.6, tint: q.tint });
    }
    e.list = e.list.filter((q) => q.age < 6); herd.flush(n);
  },
  end() {},
});
