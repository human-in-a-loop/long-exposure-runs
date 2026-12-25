// Trick book: what each flick does, how it is named and what it is worth.

/**
 * flip: turns about the board's long axis (+1 = kickflip way), shove: half turns about vertical (+1 = backside way).
 * dur: seconds at normal pace.
 */
export const TRICKS = {
  ollie: { name: 'Ollie', flip: 0, shove: 0, pts: 40, dur: 0.3 },
  kickflip: { name: 'Kickflip', flip: 1, shove: 0, pts: 150, dur: 0.42 },
  heelflip: { name: 'Heelflip', flip: -1, shove: 0, pts: 150, dur: 0.42 },
  shove: { name: 'Pop Shove-it', flip: 0, shove: 1, pts: 110, dur: 0.38 },
  fsshove: { name: 'FS Shove-it', flip: 0, shove: -1, pts: 110, dur: 0.38 },
  shove360: { name: '360 Shove-it', flip: 0, shove: 2, pts: 230, dur: 0.48 },
  fsshove360: { name: 'FS 360 Shove-it', flip: 0, shove: -2, pts: 230, dur: 0.48 },
  varial: { name: 'Varial Kickflip', flip: 1, shove: 1, pts: 220, dur: 0.44 },
  varialheel: { name: 'Varial Heelflip', flip: -1, shove: -1, pts: 220, dur: 0.44 },
  hardflip: { name: 'Hardflip', flip: 1, shove: -1, pts: 280, dur: 0.46 },
  inward: { name: 'Inward Heelflip', flip: -1, shove: 1, pts: 280, dur: 0.46 },
  tre: { name: '360 Flip', flip: 1, shove: 2, pts: 360, dur: 0.5 },
  laser: { name: 'Laser Flip', flip: -1, shove: -2, pts: 420, dur: 0.52 },
  double: { name: 'Double Kickflip', flip: 2, shove: 0, pts: 320, dur: 0.56 },
  doubleheel: { name: 'Double Heelflip', flip: -2, shove: 0, pts: 320, dur: 0.56 },
};

/**
 * Flick map: BOOK[load][dir]. load is where the thumb was pulled to before the flick, dir where it went.
 * N = quick swipe with no pull. Pulling up and flicking down does the same tricks off the nose (nollie), mirrored vertically.
 */
export const BOOK = {
  N: { U: 'ollie', UL: 'kickflip', UR: 'heelflip', L: 'shove', R: 'fsshove' },
  D: { U: 'ollie', UL: 'kickflip', UR: 'heelflip', L: 'shove', R: 'fsshove' },
  DL: { U: 'varial', UL: 'tre', UR: 'inward', L: 'shove360', R: 'fsshove' },
  DR: { U: 'varialheel', UL: 'hardflip', UR: 'laser', L: 'shove', R: 'fsshove360' },
};

/** @returns {{id:string, nollie:boolean}} */
export function pickTrick(load, dir) {
  const up = load[0] === 'U';
  if (up) { load = load.replace('U', 'D'); dir = dir.includes('D') ? dir.replace('D', 'U') : dir; }
  if (dir[0] === 'D') dir = 'U';
  const row = BOOK[load] || BOOK.N;
  return { id: row[dir] || 'ollie', nollie: up };
}

/** Grabs by thumb direction while airborne. C = held still. hand: 'lead' | 'trail', at: board spot, tweak: pose hint. */
export const GRABS = {
  C: { name: 'Indy', hand: 'trail', at: 'toe', pts: 120 },
  U: { name: 'Nosegrab', hand: 'lead', at: 'nose', pts: 140 },
  D: { name: 'Tailgrab', hand: 'trail', at: 'tail', pts: 140 },
  L: { name: 'Melon', hand: 'lead', at: 'heel', pts: 130 },
  R: { name: 'Stalefish', hand: 'trail', at: 'heel', pts: 170 },
  UL: { name: 'Mute', hand: 'lead', at: 'toe', pts: 150 },
  UR: { name: 'Airwalk', hand: 'lead', at: 'nose', pts: 240 },
  DL: { name: 'Method', hand: 'lead', at: 'heel', pts: 200 },
  DR: { name: 'Roastbeef', hand: 'trail', at: 'heel', pts: 200 },
};

/** Grinds by thumb direction while meeting an edge. yaw: board angle to the edge in degrees, pitch: nose up +, shift: metres along the board. */
export const GRINDS = {
  C: { name: '50-50', yaw: 0, pitch: 0, shift: 0, pts: 100 },
  U: { name: 'Nosegrind', yaw: 0, pitch: -14, shift: 0.2, pts: 160 },
  D: { name: '5-0', yaw: 0, pitch: 14, shift: -0.2, pts: 140 },
  L: { name: 'Boardslide', yaw: 90, pitch: 0, shift: 0, pts: 130, slide: true },
  R: { name: 'Boardslide', yaw: 90, pitch: 0, shift: 0, pts: 130, slide: true },
  UL: { name: 'Crooked Grind', yaw: 24, pitch: -13, shift: 0.2, pts: 200 },
  UR: { name: 'Noseslide', yaw: 90, pitch: -5, shift: 0.3, pts: 170, slide: true },
  DL: { name: 'Smith Grind', yaw: 16, pitch: -10, shift: -0.2, pts: 210 },
  DR: { name: 'Tailslide', yaw: 90, pitch: 5, shift: -0.3, pts: 190, slide: true },
};

export const SPIN_PTS = { 180: 100, 360: 300, 540: 650, 720: 1100, 900: 1700, 1080: 2400, 1260: 3200, 1440: 4200 };

/** Eight-way direction name for a thumb offset; C when inside the dead zone. */
export function dir8(x, y, dead = 0.35) {
  if (Math.hypot(x, y) < dead) return 'C';
  const a = Math.round(Math.atan2(y, x) / (Math.PI / 4));
  return ['R', 'UR', 'U', 'UL', 'L', 'DL', 'D', 'DR'][(a + 8) % 8];
}

/** Turns simulation events into named tricks, combos and banked score. Listen with onEvent(e). */
export class Combo {
  constructor() { this.total = 0; this.best = 0; this.reset(); this.onChange = null; this.stats = { bestAir: 0, topSpeed: 0, longGrind: 0, tricks: 0, bails: 0, bill: 0, gaps: {} }; }
  reset() { this.items = []; this.sum = 0; this.timer = 0; this.live = false; this.air = null; }
  get mult() { return Math.min(5, 1 + 0.25 * Math.max(0, this.items.length - 1)); }
  get value() { return Math.round(this.sum * this.mult); }

  add(name, pts, kind = 'trick') {
    const again = this.items.filter((i) => i.name === name).length;
    pts = Math.round(pts * Math.pow(0.7, again));
    this.items.push({ name, pts, kind }); this.sum += pts; this.timer = 1.7; this.live = true; this.stats.tricks++;
    this._fire('add', { name, pts, kind });
  }
  /** Keep the chain alive while something is still going on (grind, manual, big air). */
  hold() { if (this.items.length) this.timer = Math.max(this.timer, 0.9); }
  tick(dt, busy) {
    if (!this.live) return;
    if (busy) { this.hold(); return; }
    this.timer -= dt;
    if (this.timer <= 0) this.bank();
  }
  bank() {
    const v = this.value; if (!v) { this.reset(); return; }
    this.total += v; const isBest = v > this.best; if (isBest) this.best = v;
    this._fire('bank', { value: v, count: this.items.length, isBest, items: this.items }); this.reset();
  }
  lose() { const v = this.value; this.reset(); this._fire('lose', { value: v }); }
  _fire(type, d) { if (this.onChange) this.onChange({ type, ...d }); }

  onEvent(e) {
    const s = this.stats;
    if (e.type === 'land') {
      const parts = [], spin = Math.round(Math.abs(e.spin) / 180) * 180, big = e.height > 1.6;
      const names = e.tricks.map((t) => t.name).filter((n, i, a) => !(n === 'Ollie' && (a.length > 1 || spin || e.grabs.length)));
      let pts = e.tricks.reduce((a, t) => a + t.pts, 0) + e.grabs.reduce((a, g) => a + g.pts + Math.min(500, g.time * 160), 0);
      if (spin >= 180 && (e.popped || big || e.vert || e.airTime > 0.55)) { parts.push(`${e.vert ? '' : e.spinSide + ' '}${spin}`.trim()); pts += SPIN_PTS[Math.min(1440, spin)] || 0; }
      parts.push(...names, ...e.grabs.map((g) => g.name));
      if (big && !e.dropped) pts += 60 * e.height;
      if (e.height > s.bestAir) s.bestAir = e.height;
      if (parts.length && (pts > 45 || e.popped)) this.add((e.sw ? 'Switch ' : '') + parts.join(' + ').replace(/^((?:FS |BS )?\d+) \+ /, '$1 '), pts);
      else if (big && e.airTime > 0.9) this.add(e.vert ? 'Big Air' : 'Send', 80 * e.height, 'air');
    } else if (e.type === 'grindOff') { if (e.dist > 0.6) { this.add(`${e.side} ${e.name}`, e.pts + e.dist * 45, 'grind'); s.longGrind = Math.max(s.longGrind, e.dist); } }
    else if (e.type === 'towOff') { if (e.dist > 6) this.add(e.name, 60 + Math.min(250, e.dist) * 6, 'grind'); s.longTow = Math.max(s.longTow || 0, e.dist); }
    else if (e.type === 'manualOff') { if (e.dist > 2) this.add(e.name, 60 + e.dist * 28, 'manual'); }
    else if (e.type === 'slideOff') { if (e.dist > 3) this.add('Powerslide', 40 + e.dist * 10, 'slide'); }
    else if (e.type === 'wallrideOff') { if (e.dist > 1.5) this.add('Wallride', 120 + e.dist * 60, 'grind'); }
    else if (e.type === 'bonk') this.add('Bonk', 90);
    else if (e.type === 'gap') { this.add(e.name, e.pts, 'gap'); s.gaps[e.name] = (s.gaps[e.name] || 0) + 1; }
    else if (e.type === 'dive') this.lose(); else if (e.type === 'bail' || e.type === 'splash' && !e.after) { this.lose(); s.bails++; }
  }
}
