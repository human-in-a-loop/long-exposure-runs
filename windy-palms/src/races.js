// Gate runs: courses of glowing rings against the clock. Go through a green ring to start the clock, then take the gold
// ones in turn, getting round the way that course asks for.
import { Herd, Shape } from './packs/herd.js';
import { LAMP } from './life/shape.js';
import { RIDEKIT } from './packs/registry.js';
import { WATER_Y } from './world/layout.js';

const BOATS = new Set(['boat', 'surf']), FLIERS = new Set(['glider', 'heli', 'jet']);
/** What the player is getting about on just now. */
export const kindOf = (sk) => { const o = sk.foot; return o?.horse ? o.horse.kind || 'horse' : o?.swim ? 'swim' : o ? 'foot' : 'board'; };
/** Ways round a course. */
export const BY = {
  board: { text: 'on your board or on foot', ok: (sk) => !sk.foot?.horse && !sk.foot?.swim },
  drive: { text: 'in a car or on a bike', ok: (sk) => { const k = kindOf(sk); return k === 'car' || !!RIDEKIT[k]?.wheels; } },
  boat: { text: 'on the water, in something that floats', ok: (sk) => { const k = kindOf(sk); return BOATS.has(k) || !!RIDEKIT[k]?.floats; } },
  air: { text: 'in the air', ok: (sk) => { const k = kindOf(sk); return FLIERS.has(k) || !!RIDEKIT[k]?.flies || (k === 'board' || k === 'foot') && (sk.mode === 'air' || (sk.foot?.air || 0) > 0); } },
  swim: { text: 'under the water', ok: (sk) => { const k = kindOf(sk); return !!sk.foot?.swim && !!sk.foot.dive || k === 'squid' || k === 'beluga' || k === 'submarine'; } },
};

/** gates: [x, z] on the ground, or [x, y, z]. The first is the start and the last the finish. Times in seconds.
    from: where the map puts you, when it is not simply just short of the first ring. */
export const COURSES = [
  { id: 'loop', name: 'Loop Sprint', sub: 'Round the north blocks on a board', by: 'board', r: 4, gold: 128, silver: 170,
    gates: [[-200, -120], [-120, -120], [-40, -120], [-40, -200], [40, -200], [120, -200], [120, -120], [200, -120], [200, -40], [120, -40], [40, -40], [-40, -40], [-120, -40], [-200, -40], [-200, -120]] },
  { id: 'cabbie', name: "Cabbie's Dozen", sub: 'Once round the edge of town. Park where you like', by: 'drive', r: 5.5, gold: 120, silver: 160,
    gates: [[-200, 200], [-280, 200], [-280, 40], [-280, -120], [-280, -200], [-200, -200], [-200, -120], [40, -120], [200, -120], [280, -120], [280, 40], [280, 200], [280, 280], [40, 280], [-200, 280], [-200, 200]], from: [-121.5, 0.05, 183] },
  { id: 'harbour', isle: 'sea', name: 'Harbour Dash', sub: 'Buoys, spray and no brakes', by: 'boat', r: 7, gold: 95, silver: 145, at: WATER_Y + 1.8,
    from: [-468, -5.05, 232], gates: [[-520, 262], [-600, 170], [-560, 30], [-640, -110], [-560, -240], [-720, -300], [-800, -150], [-720, 30], [-800, 200], [-660, 300], [-520, 262]] },
  { id: 'sky', name: 'Sky Slalom', sub: 'Off The Stack and down between the towers', by: 'air', r: 10, gold: 50, silver: 85, from: [80, 482.1, -80],
    gates: [[106, 481, -80], [172, 450, -28], [140, 420, 62], [44, 390, 46], [-78, 360, 92], [-152, 322, 14], [-108, 288, -62], [-184, 248, -148], [-262, 200, -62], [-238, 150, 80], [-330, 100, 150], [-420, 52, 122], [-520, 6, 62]] },
  { id: 'reef', isle: 'sea', name: 'Reef Gates', sub: 'Round Candy Reef with your breath held', by: 'swim', r: 4.5, gold: 80, silver: 120,
    gates: [[-822, -11, 692], [-862, -12, 722], [-902, -13, 748], [-928, -22, 792], [-964, -14, 836], [-924, -12, 880], [-870, -12, 872], [-828, -12, 822], [-812, -11, 762], [-822, -11, 692]] },
];

const TINT = { start: 0x5dff9a, next: 0xffd23f, then: 0x9fd8ff };
/** A ring a metre in radius, standing up and facing +Z, lit all the time. It takes its colour from each copy. */
function ring() {
  const s = new Shape({ lamp: LAMP.ALWAYS, slot: 1 }), N = 28;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; s.rod([Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], 0.045); }
  return s;
}

/** A fat arrow pointing down, a metre tall with its point at the bottom: hangs over the gate to make for. */
function pointer() {
  const s = new Shape({ lamp: LAMP.ALWAYS, slot: 1 });
  s.cyl(0, 0.6, 0.02, 0.5, 4); s.cyl(0.6, 1, 0.2, 0.2, 4);
  return s;
}

export class Races {
  /** world: for the heights of the gates on the ground. scene: where to draw, or null. */
  constructor(world, scene) {
    const h = {}, ground = (x, z) => (world.raycast(x, 5.5, z, 0, -1, 0, 60, h) ? h.y : 0);
    this.courses = COURSES.map((c) => {
      const gates = c.gates.map((g) => (g.length === 3 ? [...g] : [g[0], c.at ?? ground(g[0], g[1]) + c.r * 0.62, g[1]]));
      const yaw = gates.map((g, i) => { const a = gates[Math.max(0, i - 1)], b = gates[Math.min(gates.length - 1, i + 1)]; return i === 0 ? Math.atan2(gates[1][0] - g[0], gates[1][2] - g[2]) : Math.atan2(b[0] - a[0], b[2] - a[2]); });
      return { ...c, gates, yaw };
    });
    this.run = null; this.inStart = new Set(); this.last = null; this.hint = 0; this.t = 0; this.out = [];
    if (!scene) return;
    this.rings = new Herd(ring(), this.courses.length + 2, { hip: -9, neck: 99, tail: -99, name: 'gates', double: true }); this.rings.mesh.frustumCulled = false; scene.add(this.rings.mesh);
    this.arrow = new Herd(pointer(), 1, { hip: -9, neck: 99, tail: -99, name: 'gatearrow' }); this.arrow.mesh.frustumCulled = false; scene.add(this.arrow.mesh);
  }

  /** A place on the map just short of each start. */
  spawns() {
    return this.courses.map((c, i) => {
      const [x, y, z] = c.gates[0];
      let p = c.from ? [...c.from] : [x - Math.sin(c.yaw[0]) * 10, c.by === 'board' ? y - c.r * 0.62 + 0.05 : y, z - Math.cos(c.yaw[0]) * 10];
      if (c.by === 'swim') p[1] = WATER_Y - 0.4;
      return { id: `race-${c.id}`, ...(c.isle ? { isle: c.isle } : {}), name: `Gate run: ${c.name}`, p, yaw: Math.atan2(x - p[0], z - p[2]) * 180 / Math.PI, desc: c.sub, icon: 'flag', order: 80 + i, aloft: true };
    });
  }

  /** Is p in the ring at gate g? */
  _in(c, g, p, under) { return Math.hypot(p[0] - g[0], p[2] - g[2]) < c.r && Math.abs(p[1] + (under ? 0 : 0.9) - g[1]) < c.r + 0.4; }

  stop() { if (!this.run) return; this.run = null; this.out.push({ type: 'race-off' }); }

  /** One physics step. Returns what happened, to be passed on to the sounds and the screen. */
  step(sk, dt) {
    const p = sk.p, out = this.out; this.out = []; this.t += dt; if (this.hint > 0) this.hint -= dt;
    const moved = this.last ? Math.hypot(p[0] - this.last[0], p[1] - this.last[1], p[2] - this.last[2]) : 0; this.last = [p[0], p[1], p[2]];
    const R = this.run;
    if (R) {
      R.time += dt; const c = R.c, g = c.gates[R.i];
      // off somewhere else altogether, or long gone: forget it
      if (moved > 40 || R.time > 600 || Math.hypot(p[0] - g[0], p[2] - g[2]) > 900) { this.run = null; out.push({ type: 'race-off' }); return out; }
      if (this._in(c, g, p, c.by === 'swim')) {
        if (!BY[c.by].ok(sk)) { if (this.hint <= 0) { this.hint = 4; out.push({ type: 'race-kind', text: BY[c.by].text }); } return out; }
        R.i++;
        if (R.i === c.gates.length) {
          const time = R.time, medal = time <= c.gold ? 'gold' : time <= c.silver ? 'silver' : 'bronze'; this.run = null; this.inStart.add(c.id);
          out.push({ type: 'race-done', id: c.id, name: c.name, time, medal, p: [g[0], g[1], g[2]] });
        } else out.push({ type: 'race-gate', i: R.i, n: c.gates.length, p: [g[0], g[1], g[2]] });
      }
      return out;
    }
    for (const c of this.courses) {
      const inside = this._in(c, c.gates[0], p, c.by === 'swim');
      if (!inside) { this.inStart.delete(c.id); continue; }
      if (this.inStart.has(c.id)) continue;
      if (!BY[c.by].ok(sk)) { if (this.hint <= 0) { this.hint = 5; out.push({ type: 'race-kind', text: BY[c.by].text, name: c.name }); } continue; }
      this.inStart.add(c.id); this.run = { c, i: 1, time: 0 }; out.push({ type: 'race-start', id: c.id, name: c.name, gold: c.gold, by: BY[c.by].text });
    }
    return out;
  }

  /** What the screen should show of a run under way, or null. */
  status() {
    const R = this.run; if (!R) return null;
    return { name: R.c.name, i: R.i, n: R.c.gates.length - 1, time: R.time, gold: R.c.gold, silver: R.c.silver, to: R.c.gates[R.i] };
  }

  /** Green rings at every start; during a run, the next gate in gold and the one after it pale. eye: the camera. */
  draw(eye) {
    if (!this.rings) return;
    let n = 0; const R = this.run, pulse = 1 + Math.sin(this.t * 6) * 0.035;
    const put = (c, i, tint, k) => { const g = c.gates[i]; this.rings.set(n++, g[0], g[1], g[2], c.yaw[i], { scale: c.r * k, rate: 0, amp: 0, tint }); };
    if (R) { put(R.c, R.i, TINT.next, pulse); if (R.i + 1 < R.c.gates.length) put(R.c, R.i + 1, TINT.then, 0.92); } else for (const c of this.courses) put(c, 0, TINT.start, pulse);
    this.rings.flush(n);
    if (R) { const g = R.c.gates[R.i], far = eye ? Math.hypot(g[0] - eye.x, g[1] - eye.y, g[2] - eye.z) : 0, k = Math.max(R.c.r * 0.5, far * 0.04); this.arrow.set(0, g[0], g[1] + R.c.r + 0.6 + Math.sin(this.t * 5) * 0.4, g[2], this.t * 2, { scale: k, rate: 0, amp: 0, tint: TINT.next }); }
    this.arrow.flush(R ? 1 : 0);
  }
}
