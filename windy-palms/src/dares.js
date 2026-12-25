// Dares: optional goals, judged from the same events and positions the HUD sees. Nothing is locked behind them.
import { PLOTS, RIBBONS, DAM } from './world/layout.js';

const rect = (r, y0 = -20, y1 = 200) => [r.x0, y0, r.z0, r.x1, y1, r.z1];
const inside = (p, b) => p[0] > b[0] && p[1] > b[1] && p[2] > b[2] && p[0] < b[3] && p[1] < b[4] && p[2] < b[5];
const around = (p, r, h = 12) => [p[0] - r, p[1] - h, p[2] - r, p[0] + r, p[1] + h, p[2] + r];
const ends = (id) => { const l = RIBBONS[id].pts; return [l[Math.min(l.length - 1, 8)], l[l.length - 1]]; };

// Each maker returns { event?(m, e, v), tick?(m, v) }; m is the dare's own scratch memory. Returning true completes it.
const broke = (e) => e.type === 'bail' || e.type === 'splash' || e.type === 'placed' || e.type === 'respawn' || e.type === 'lift' || e.type === 'lost' || e.type === 'hopOff';
/** A clean run from one box to another. */
const run = (from, to) => ({ event(m, e) { if (broke(e)) m.on = false; return false; }, tick(m, v) { if (inside(v.p, from)) m.on = true; return !!m.on && v.mode !== 'bail' && inside(v.p, to); } });
const land = (ok, where) => ({ event: (m, e, v) => e.type === 'land' && (!where || inside(v.p, where)) && ok(e, v) });
/** Any one of these named gaps. `gaps` lets the tests check that the names exist in the city. */
const gap = (...names) => ({ gaps: names, event: (m, e) => e.type === 'gap' && names.includes(e.name) });
/** Several named gaps in one go without falling. */
const chain = (...names) => ({ gaps: names, event(m, e) { if (broke(e)) m.got = new Set(); if (e.type !== 'gap' || !names.includes(e.name)) return false; (m.got ||= new Set()).add(e.name); return m.got.size === names.length; } });
const over = (type, key, n, where) => ({ event: (m, e, v) => e.type === type && e[key] >= n && (!where || inside(v.p, where)) });
/** Up one side of a loop, over the top with wheels on, and out again. */
const looped = (where) => ({ event(m, e) { if (broke(e) || e.type === 'launch') m.top = false; return false; }, tick(m, v) { if (!inside(v.p, where) || v.mode !== 'ground') return false; if (v.up[1] < -0.75) m.top = true; return !!m.top && v.up[1] > 0.9; } });
/** Laps round a centre without falling, counted by angle. */
const laps = (x, z, r0, r1, n) => ({
  event(m, e) { if (broke(e)) m.sum = 0; return false; },
  tick(m, v) { const dx = v.p[0] - x, dz = v.p[2] - z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx); if (d < r0 || d > r1) { m.sum = 0; m.a = undefined; return false; } if (m.a !== undefined) { let k = a - m.a; if (k > Math.PI) k -= Math.PI * 2; else if (k < -Math.PI) k += Math.PI * 2; m.sum = (m.sum || 0) + k; } m.a = a; return Math.abs(m.sum || 0) >= n * Math.PI * 2; },
});

const serpent = ends('serpent'), skyline = ends('skyline'), mid = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
export const DARES = [
  { id: 'serpent', place: 'The Serpent', text: 'Ride from the Dome to the bottom without falling.', ...run(around(serpent[0], 22), rect(PLOTS.serpentPlaza, -3, 14)) },
  { id: 'skyline', place: 'Skyline Drive', text: 'Take the canyon road top to bottom in one go.', ...run(around(skyline[0], 20), around(skyline[1], 24)) },
  { id: 'spillway', place: 'The Spillway', text: 'Hit 30 m/s down the dam. That is a motorway.', tick: (m, v) => v.mode === 'ground' && v.speed >= 30 && inside(v.p, [150, -9, 280, DAM.crestX + 6, 60, 395]) },
  { id: 'dish', place: 'Deep Dish', text: 'Get 4 m of air out of the pizza.', ...land((e) => e.height >= 4, rect(PLOTS.deepDish, -9, 40)) },
  { id: 'donut', place: 'The Glazed', text: 'Two laps of the donut without falling off.', ...laps(...mid(PLOTS.glazed), 11, 31, 2) },
  { id: 'pier', place: 'Pacifigan Pier', text: 'Run out of pier.', ...gap('Long Walk, Short Pier') },
  { id: 'halsted', place: 'Big Shoulders', text: 'Jump Halsted Street. All four lanes.', ...gap('Over Halsted', 'Halsted to Go') },
  { id: 'gravity', place: 'Gravity Ave', text: 'Link all three jumps down the hill without falling.', ...chain('Second Thoughts', 'Third Degree', 'Last Chance') },
  { id: 'shaft', place: 'The Rooftops', text: 'Take the elevator shaft. The elevator is out.', ...gap('Lost Your Floor') },
  { id: 'nowhere', place: 'The Nowhere Ramp', text: 'Leave the motorway where it ends.', ...gap('Exit Only') },
  { id: 'bridge', place: 'Melrose Street', text: 'Jump the half open bridge.', ...gap('Mind the Gap Bridge') },
  { id: 'loop', place: 'Loop-de-Loop', text: 'Go all the way round a loop.', ...looped(rect(PLOTS.loop, -2, 60)) },
  { id: 'chrome', place: 'Chrome Plaza', text: 'The whole line: the dozen, the bearing and the seven.', ...chain('The Whole Dozen', 'Loose Bearing', 'Lucky Seven') },
  { id: 'rail', place: 'Up on the L', text: 'Grind 30 m of railway track.', event: (m, e, v) => e.type === 'grindOff' && e.dist >= 30 && v.p[1] > 6 && Math.abs(v.p[0]) < 130 && Math.abs(v.p[2]) < 130 },
  { id: 'ditch', place: 'The Ditch', text: 'Dam to lake: 500 m of ditch in one run.', ...run([150, -9, 287, 380, 60, 387], [-380, -9, 287, -270, 6, 387]) },
  { id: 'skitch', place: 'In traffic', text: 'Hold on behind a car for 100 metres.', tick: (m, v) => v.tow && v.towD >= 100 },
  { id: 'spin', place: 'Anywhere', text: 'Land a 720.', ...land((e) => Math.abs(e.spin) >= 700) },
  { id: 'air', place: 'Anywhere', text: 'Get 10 m off the ground and ride away.', ...land((e) => e.height >= 10) },
  { id: 'manual', place: 'Anywhere', text: 'Hold a manual for 40 m.', ...over('manualOff', 'dist', 40) },
  { id: 'switch', place: 'Anywhere', text: 'Land a flip trick switch (rolling backwards).', ...land((e) => e.sw && e.tricks.some((t) => /flip/i.test(t.name))) },
  { id: 'combo', place: 'Anywhere', text: 'Bank a 15,000 point combo.', ...over('bank', 'value', 15000) },
  { id: 'crash', place: 'Anywhere', text: 'Hit the ground at 25 m/s. Ouch.', ...over('bail', 'impact', 25) },
];

export class Dares {
  /** done: { [id]: 1 }, kept in the player's records and changed in place. */
  constructor(done, list = DARES) { this.done = done; this.all = list; this.mem = new Map(list.map((d) => [d.id, {}])); this._list(); }
  _list() { this.list = this.all.map((d) => ({ id: d.id, place: d.place, text: d.text, done: !!this.done[d.id] })); this.left = this.list.filter((d) => !d.done).length; }
  _check(hook, args) { let won = null; for (const d of this.all) if (d[hook] && !this.done[d.id] && d[hook](this.mem.get(d.id), ...args)) { this.done[d.id] = 1; (won ||= []).push(d); } if (!won) return NONE; this._list(); return won.map((d) => ({ type: 'dare', id: d.id, text: d.text, place: d.place, left: this.left })); }
  /** Feed one event (or combo change). Returns the 'dare' events it completes. */
  event(e, v) { return this._check('event', [e, v]); }
  /** Call a few times a second with the current view. */
  tick(v) { return this._check('tick', [v]); }
  reset() { for (const k in this.done) delete this.done[k]; for (const m of this.mem.values()) for (const k in m) delete m[k]; this._list(); }
}
const NONE = [];
