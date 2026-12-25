// Dares: optional goals, judged from the same events and positions the HUD sees. Nothing is locked behind them.
import { PLOTS, RIBBONS, DAM, EL, RIVER } from './world/layout.js';

const rect = (r, y0 = -20, y1 = 200) => [r.x0, y0, r.z0, r.x1, y1, r.z1];
const inside = (p, b) => p[0] > b[0] && p[1] > b[1] && p[2] > b[2] && p[0] < b[3] && p[1] < b[4] && p[2] < b[5];
const around = (p, r, h = 12) => [p[0] - r, p[1] - h, p[2] - r, p[0] + r, p[1] + h, p[2] + r];
/** Close to the railway line, seen from above. */
const onTracks = (p) => EL.pts.some((a, i) => { const b = EL.pts[(i + 1) % EL.pts.length], dx = b[0] - a[0], dz = b[2] - a[2], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * k, p[2] - a[2] - dz * k) < 6; });
const ends = (id) => { const l = RIBBONS[id].pts; return [l[Math.min(l.length - 1, 8)], l[l.length - 1]]; };

// Each maker returns { event?(m, e, v), tick?(m, v) }; m is the dare's own scratch memory. Returning true completes it.
const broke = (e) => e.type === 'bail' || e.type === 'splash' || e.type === 'placed' || e.type === 'respawn' || e.type === 'lift' || e.type === 'lost' || e.type === 'hopOff' || e.type === 'dive' || e.type === 'mount';
/** A clean run from one box to another. */
const run = (from, to) => ({ event(m, e) { if (broke(e)) m.on = false; return false; }, tick(m, v) { if (v.mode === 'foot') m.on = false; else if (inside(v.p, from)) m.on = true; return !!m.on && v.mode !== 'bail' && inside(v.p, to); } });
const land = (ok, where) => ({ event: (m, e, v) => e.type === 'land' && (!where || inside(v.p, where)) && ok(e, v) });
/** Any one of these named gaps. `gaps` lets the tests check that the names exist in the city. */
const gap = (...names) => ({ gaps: names, event: (m, e) => e.type === 'gap' && names.includes(e.name) });
/** Several named gaps in one go without falling. */
const chain = (...names) => ({ gaps: names, event(m, e) { if (broke(e)) m.got = new Set(); if (e.type !== 'gap' || !names.includes(e.name)) return false; (m.got ||= new Set()).add(e.name); return m.got.size === names.length; } });
const over = (type, key, n, where) => ({ event: (m, e, v) => e.type === type && e[key] >= n && (!where || inside(v.p, where)) });
/** Up one side of a loop, over the top with wheels on, and out again. */
const looped = (where) => ({ event(m, e) { if (broke(e) || e.type === 'launch') m.top = false; return false; }, tick(m, v) { if (!inside(v.p, where) || v.mode !== 'ground') return false; if (v.up[1] < -0.75) m.top = true; return !!m.top && v.up[1] > 0.9; } });
/** From a box to a named gap without a fall between. */
const then = (from, name) => ({ gaps: [name], event(m, e) { if (broke(e)) m.on = false; return !!m.on && e.type === 'gap' && e.name === name; }, tick(m, v) { if (v.mode === 'foot') m.on = false; else if (inside(v.p, from)) m.on = true; return false; } });
/** Laps round a centre without falling, counted by angle. y: not lower than this. */
const laps = (x, z, r0, r1, n, y = -99) => ({
  event(m, e) { if (broke(e)) m.sum = 0; return false; },
  tick(m, v) { const dx = v.p[0] - x, dz = v.p[2] - z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx); if (d < r0 || d > r1 || v.p[1] < y || v.mode === 'foot') { m.sum = 0; m.a = undefined; return false; } if (m.a !== undefined) { let k = a - m.a; if (k > Math.PI) k -= Math.PI * 2; else if (k < -Math.PI) k += Math.PI * 2; m.sum = (m.sum || 0) + k; } m.a = a; return Math.abs(m.sum || 0) >= n * Math.PI * 2; },
});

/** Metres at a gallop without slowing to a walk. */
const gallop = (n) => ({ tick(m, v) { if (!v.mount || v.kind && v.kind !== 'horse' || v.mode !== 'foot' || v.pace < 6) { m.way = 0; m.p = null; return false; } if (m.p) m.way = (m.way || 0) + Math.min(20, Math.hypot(v.p[0] - m.p[0], v.p[2] - m.p[2])); m.p = [...v.p]; return m.way >= n; } });
/** Out of the door that high up, and down on four small wheels. */
const skydive = (n) => ({ event(m, e) { if (e.type === 'dismount') m.out = e.drop >= n; else if (e.type === 'land' && m.out) { m.out = false; return true; } else if (e.type === 'dive' || broke(e)) m.out = false; return false; } });
/** In on one bank of the river, out on the other, under your own steam. */
const across = () => ({ event(m, e) { const p = e.p, river = p && p[0] > RIVER.x0 && p[0] < RIVER.x1 && Math.abs(p[2]) < 24; if (e.type === 'dive' && river && !e.horse) m.side = Math.sign(p[2]); else if (e.type === 'swimOut') { const ok = river && m.side && Math.sign(p[2]) === -m.side; m.side = 0; return !!ok; } else if (e.type !== 'dive' && e.type !== 'splash' && broke(e)) m.side = 0; return false; } });

const serpent = ends('serpent'), skyline = ends('skyline'), mid = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2], flip = (e) => e.tricks.some((t) => /flip/i.test(t.name));
const ON_THE_L = [-6, 7.25, -118.1, 270];
// at: where the menu takes you to try it, a start point or [x, y, z, degrees, speed]. Dares without one work wherever you are.
export const DARES = [
  { id: 'serpent', at: 'dome', place: 'The Serpent', text: 'Ride from the Dome to the bottom without falling.', ...run(around(serpent[0], 22), rect(PLOTS.serpentPlaza, -3, 14)) },
  { id: 'bottom', at: 'dome', place: 'The Serpent', text: 'Get 6 m of air off the wall at the very bottom.', ...land((e) => e.height >= 6, [-113, -1, -207, -47, 40, -127]) },
  { id: 'skyline', at: 'skyline', place: 'Skyline Drive', text: 'Take the canyon road top to bottom in one go.', ...run(around(skyline[0], 20), around(skyline[1], 24)) },
  { id: 'humps', at: 'skyline', place: 'Skyline Drive', text: 'Jump Speed Hump, No Overtaking and Low Flying in one ride.', ...chain('Speed Hump', 'No Overtaking', 'Low Flying') },
  { id: 'truck', at: 'skyline', place: 'Skyline Drive', text: 'Take the runaway truck lane. You are the truck.', ...gap('Runaway Truck') },
  { id: 'gravity', at: 'gravity', place: 'Gravity Ave', text: 'Link all three jumps down the hill without falling.', ...chain('Second Thoughts', 'Third Degree', 'Last Chance') },
  { id: 'lights', at: 'gravity', place: 'Gravity Ave', text: 'From the top to Low End Street without falling. The lights are with you.', ...run([28, 84, -425, 52, 92, -405], [32, -1, 106, 48, 6, 134]) },
  { id: 'letters', at: [166, 98.05, -419, 270], place: 'The Letters', text: 'Ride from the giant letters to the bottom of Gravity Ave without falling.', ...run([158, 96, -425, 170, 104, -413], [26, -2, -225, 54, 12, -205]) },
  { id: 'spillway', at: 'spillway', place: 'The Spillway', text: 'Hit 30 m/s down the dam. That is a motorway.', tick: (m, v) => v.mode === 'ground' && v.speed >= 30 && inside(v.p, [150, -9, 280, DAM.crestX + 6, 60, 395]) },
  { id: 'monsoon', at: 'spillway', place: 'The Spillway', text: 'Clear the big jump and the next one in one go.', ...chain('Monsoon Gap', 'High Water Mark') },
  { id: 'ditch', at: 'spillway', place: 'The Ditch', text: 'Dam to lake: 500 m of ditch in one run.', ...run([150, -9, 287, 380, 60, 387], [-380, -9, 287, -270, 6, 387]) },
  { id: 'gate', at: 'ditch', place: 'The Ditch', text: 'Diving board to lake gate. Stay on your feet.', ...chain('No Lifeguard', 'Gate Crasher') },
  { id: 'nowhere', at: 'nowhere', place: 'The Nowhere Ramp', text: 'Leave the motorway where it ends.', ...gap('Exit Only') },
  { id: 'return', at: 'nowhere', place: 'The Nowhere Ramp', text: 'Leave the motorway, then get air off the wall that catches you.', ...chain('Exit Only', 'Return to Sender') },
  { id: 'halsted', at: 'bigshoulders', place: 'Big Shoulders', text: 'Jump Halsted Street. All four lanes.', ...gap('Over Halsted', 'Halsted to Go') },
  { id: 'halflip', at: 'bigshoulders', place: 'Big Shoulders', text: 'Flip over Halsted Street. Any flip counts.', ...land((e) => e.dist >= 35 && flip(e), [20, -1, 207, 113, 40, 273]) },
  { id: 'quarter', at: 'bigshoulders', place: 'Big Shoulders', text: 'Pop off the giant quarter: 10 m of air.', ...land((e) => e.height >= 10, [-193, -1, 207, -140, 60, 273]) },
  { id: 'rainbow', at: 'bigshoulders', place: 'Big Shoulders', text: 'Grind the rainbow. 20 metres of it.', ...over('grindOff', 'dist', 20, [-75, 5, 226, -30, 20, 236]) },
  { id: 'loop', at: 'loop', place: 'Loop-de-Loop', text: 'Go all the way round a loop.', ...looped(rect(PLOTS.loop, -2, 60)) },
  { id: 'longwall', at: 'loop', place: 'Loop-de-Loop', text: 'Spin a 1080 off the long wall. You have three seconds.', ...land((e) => Math.abs(e.spin) >= 1000, [170, -2, 47, 207, 60, 113]) },
  { id: 'dish', at: 'deepdish', place: 'Deep Dish', text: 'Get 4 m of air out of the pizza.', ...land((e) => e.height >= 4, rect(PLOTS.deepDish, -9, 40)) },
  { id: 'crust', at: [128, 0.15, 160, 90], place: 'Deep Dish', text: 'Use the front door. Fly the crust into the pizza.', ...run([126.5, -1, 153, 131.5, 4, 167], [145, -6, 146, 168, -1, 174]) },
  { id: 'courses', at: [274, 0.15, 160.5, 270], place: 'Deep Dish', text: 'Two courses, no spills: Cheese Pull, then Personal Space.', ...chain('Cheese Pull', 'Personal Space') },
  { id: 'donut', at: 'glazed', place: 'The Glazed', text: 'Two laps of the donut without falling off.', ...laps(...mid(PLOTS.glazed), 11, 31, 2) },
  { id: 'coffee', at: 'glazed', place: 'The Glazed', text: 'Do the Coffee Run. Mind the spill.', ...gap('Coffee Run') },
  { id: 'dogs', at: [-122, 0.15, 190.4, 90], place: "Frank's", text: 'Extra Relish, then the Foot Long. No napkins.', ...chain('Extra Relish', 'Foot Long') },
  { id: 'shaft', at: 'rooftops', place: 'The Rooftops', text: 'Take the elevator shaft. The elevator is out.', ...gap('Lost Your Floor') },
  { id: 'roofs', at: 'rooftops', place: 'The Rooftops', text: 'Four roofs, one corkscrew, no falling. Steer left at the start.', ...chain('Signal Lost', 'Double Dip', 'Second Helping', 'Mattress Money', 'Cork Popped') },
  { id: 'net', at: 'rooftops', place: 'The Rooftops', text: 'Miss the lift. On purpose.', ...gap('Missed the Lift') },
  { id: 'lap', at: 'lowend', place: 'The Low End', text: 'One lap: over the humps, then over the clover. No spills.', ...chain('Hump Day', 'Clover Clearance') },
  { id: 'shine', at: 'chrome', place: 'Chrome Plaza', text: 'Get 3.5 m of air off the pink quarter.', ...land((e) => e.height >= 3.5, [-88, -2, 100, -72, 9, 112]) },
  { id: 'chrome', at: 'chrome', place: 'Chrome Plaza', text: 'The whole line: the dozen, the bearing and the seven.', ...chain('The Whole Dozen', 'Loose Bearing', 'Lucky Seven') },
  { id: 'commute', at: ON_THE_L, place: 'Up on the L', text: 'Take the L from State & Sunset to Chrome Plaza. On your board.', ...run([-27, 6.5, -128, 27, 12, -112], [-128, 6.5, 57, -112, 12, 103]) },
  { id: 'round', at: ON_THE_L, place: 'Up on the L', text: 'Ride the L all the way round. Mind the trains.', ...laps(0, 0, 105, 175, 1, 6) },
  { id: 'rail', at: ON_THE_L, place: 'Up on the L', text: 'Grind 30 m of railway track.', event: (m, e, v) => e.type === 'grindOff' && e.dist >= 30 && v.p[1] > 6 && v.p[1] < 10 && onTracks(v.p) },
  { id: 'slide', at: 'lstation', place: 'State & Sunset', text: 'Take the slide off the L and jump the bridge without falling.', ...then([-27, 6.5, -118, -19, 11, -111], 'Mind the Gap Bridge') },
  { id: 'bridge', at: [-40, 0.05, -60, 0], place: 'Melrose Street', text: 'Jump the half open bridge.', ...gap('Mind the Gap Bridge') },
  { id: 'drink', at: 'riverwalk', place: 'The Riverwalk', text: 'Jump the wet bit.', ...gap('The Long Drink') },
  { id: 'thirteen', at: [-204, 0.05, 37, 256, 5], place: 'The Riverwalk', text: 'Pop both flights of thirteen in one go.', ...chain('Lucky Thirteen', 'Unlucky Thirteen') },
  { id: 'pier', at: 'pier', place: 'Pacifigan Pier', text: 'Run out of pier.', ...gap('Long Walk, Short Pier') },
  { id: 'barrel', at: 'sandbar', place: 'The Sandbar', text: 'Get barrelled at 13 m/s.', tick: (m, v) => v.mode !== 'bail' && v.speed >= 13 && inside(v.p, [-356, -1, 94, -347, 6, 108]) },
  { id: 'valet', at: [-271, 0.15, 248, 90], place: 'Park It Garage', text: 'Ride in from the beach road, up all four floors and out over the edge. One go.', ...run([-272, -0.5, 243, -266, 2.5, 253.5], [-254, 6, 254, -226, 13, 262]) },
  { id: 'cob', at: [-108, 0.15, -82, 90], place: 'The Twin Cobs', text: 'Get popped out of a cob.', ...gap('Kernel Panic') },
  { id: 'bean', at: 'pool', place: 'The Kidney Bean', text: 'Get 4 m of air out of the pool. Dry landing please.', ...land((e) => e.height >= 4, [149, -4, -171, 171, 20, -141]) },
  { id: 'swim', at: [-100, -4.4, -26, 0], place: 'The river', text: 'Swim from one bank to the other.', ...across() },
  { id: 'horse', at: [-60, 104, -453, 0], place: 'On a horse', text: 'Gallop 300 metres without slowing down.', ...gallop(300) },
  { id: 'lowride', at: [-60, 104, -453, 0], place: 'In a car', text: 'Fly 30 metres in one jump. In a car.', ...over('carLand', 'dist', 30) },
  { id: 'sky', at: [-60, 104, -453, 0], place: 'In a helicopter', text: 'Jump out 60 metres up and land it on your board.', ...skydive(60) },
  { id: 'skitch', place: 'In traffic', text: 'Hold on behind a car for 100 metres.', tick: (m, v) => v.tow && v.towD >= 100 },
  { id: 'bus', place: 'In traffic', text: 'Hold on behind a bus for 250 metres.', event: (m, e) => e.type === 'towOff' && e.kind === 'bus' && e.dist >= 250 },
  { id: 'spin', place: 'Anywhere', text: 'Land a 720.', ...land((e) => Math.abs(e.spin) >= 700) },
  { id: 'air', place: 'Anywhere', text: 'Get 10 m off the ground and ride away.', ...land((e) => e.height >= 10) },
  { id: 'manual', place: 'Anywhere', text: 'Hold a manual for 40 m.', ...over('manualOff', 'dist', 40) },
  { id: 'switch', place: 'Anywhere', text: 'Land a flip trick switch (rolling backwards).', ...land((e) => e.sw && flip(e)) },
  { id: 'combo', place: 'Anywhere', text: 'Bank a 15,000 point combo.', ...over('bank', 'value', 15000) },
  { id: 'crash', place: 'Anywhere', text: 'Hit the ground at 25 m/s. Ouch.', ...over('bail', 'impact', 25) },
];

export class Dares {
  /** done: { [id]: 1 }, kept in the player's records and changed in place. */
  constructor(done, list = DARES) { this.done = done; this.all = list; this.mem = new Map(list.map((d) => [d.id, {}])); this._list(); }
  _list() { this.list = this.all.map((d) => ({ id: d.id, at: d.at, place: d.place, text: d.text, done: !!this.done[d.id] })); this.left = this.list.filter((d) => !d.done).length; }
  _check(hook, args) { let won = null; for (const d of this.all) if (d[hook] && !this.done[d.id] && d[hook](this.mem.get(d.id), ...args)) { this.done[d.id] = 1; (won ||= []).push(d); } if (!won) return NONE; this._list(); return won.map((d) => ({ type: 'dare', id: d.id, text: d.text, place: d.place, left: this.left })); }
  /** Feed one event (or combo change). Returns the 'dare' events it completes. */
  event(e, v) { return this._check('event', [e, v]); }
  /** Call a few times a second with the current view. */
  tick(v) { return this._check('tick', [v]); }
  reset() { for (const k in this.done) delete this.done[k]; for (const m of this.mem.values()) for (const k in m) delete m[k]; this._list(); }
}
const NONE = [];
