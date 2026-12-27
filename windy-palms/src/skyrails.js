// Sky rails: giant grind rails hung from little balloons, running down off the tall things. Skate or walk into the ring at
// the top and you are on. They are ordinary rails to the board, so you can hop off any time; just mind where you are.
import { Herd, Shape, PART } from './packs/herd.js';
import { LAMP } from './life/shape.js';

/** points: [x, y, z]. The first is where you get on (its height is taken from whatever is under it); the rest are planned heights. */
export const SKYRAILS = [
  { id: 'dipper', name: 'The Big Dipper', sub: 'Off The Stack, round downtown, into the lake', colour: 0xff5a3c, clear: 3.2,
    points: [[80, 0, -92], [86, 478, -140], [150, 455, -205], [245, 410, -110], [262, 362, 55], [180, 318, 205], [10, 275, 268], [-175, 232, 205], [-265, 190, 45], [-245, 150, -135], [-300, 112, -225], [-400, 72, -190], [-470, 36, -65], [-505, 12, 60], [-530, -2.5, 165]] },
  { id: 'crosswind', name: 'Crosswind Drop', sub: 'Straight down off Crosswind Tower. Hold on', colour: 0xf6c22a, clear: 3.2,
    points: [[-14, 0, -92], [-60, 366, -92], [-130, 312, -96], [-215, 236, -105], [-300, 158, -125], [-385, 76, -160], [-440, 30, -205], [-485, 8, -255], [-540, -2.5, -290]] },
  { id: 'frost', isle: 'frost', name: 'Frostpeak Plunge', sub: 'From the summit to the sea', colour: 0x35c8e8, clear: 2.6,
    points: [[145, 0, 3043], [170, 146, 3060], [212, 122, 3102], [222, 92, 3170], [176, 62, 3240], [90, 40, 3285], [0, 24, 3300], [-95, 10, 3335], [-175, -2.5, 3390]] },
];

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** The line of a rail: points every few metres that never climb and stay clear of whatever `ground(x, z)` says is below. */
export function railPath(def, ground, step = 4) {
  const C = def.points.map((p) => [...p]); C[0][1] = ground(C[0][0], C[0][2]) + 0.45;
  const raw = [];
  for (let i = 0; i < C.length - 1; i++) {
    const a = C[Math.max(0, i - 1)], b = C[i], c = C[i + 1], d = C[Math.min(C.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[2] - b[2]) / step));
    for (let k = 0; k < n; k++) raw.push([0, 1, 2].map((j) => catmull(a[j], b[j], c[j], d[j], k / n)));
  }
  raw.push([...C[C.length - 1]]);
  // over the roof we start from, stay just above it; further out keep well clear
  const floor = raw.map((p, i) => ground(p[0], p[2]) + (i * step < 16 ? 0.45 : def.clear));
  for (let i = raw.length - 2; i > 0; i--) raw[i][1] = Math.max(raw[i][1], floor[i], raw[i + 1][1]);
  raw[0][1] = C[0][1];
  for (let i = 1; i < raw.length; i++) raw[i][1] = Math.min(raw[i][1], raw[i - 1][1]);
  for (let pass = 0; pass < 8; pass++) for (let i = 1; i < raw.length - 1; i++) { const y = (raw[i - 1][1] + 2 * raw[i][1] + raw[i + 1][1]) / 4; raw[i][1] = Math.min(raw[i - 1][1], Math.max(y, Math.min(raw[i][1], floor[i] - 0.6))); }
  return raw;
}

const DRAG = 0.0022;                                                        // keeps a long steep grind at motorway speed, not the speed of sound

export class SkyRails {
  /** world: the collision world. scene: where they are drawn, or null. lines: the world's own list of grind lines, which the
      rails join, so they stay put however often pocket ramps and streamed places rebuild it. */
  constructor(world, scene, lines = world.lines) {
    const h = {}, ground = (x, z) => (world.raycast(x, 900, z, 0, -1, 0, 960, h) ? h.y : -40);
    this.rails = SKYRAILS.map((def) => ({ ...def, pts: railPath(def, ground) }));
    lines.push(...this.rails.map((r) => ({ kind: 'rail', closed: false, surf: 3, pts: r.pts, inward: null, drag: DRAG, sky: r.id })));
    world.setEdges(lines); this.world = world; for (const r of this.rails) r.yaw = Math.atan2(r.pts[1][0] - r.pts[0][0], r.pts[1][2] - r.pts[0][2]);
    this.armed = true; this.t = 0; this.herds = [];
    if (!scene) return;
    for (const r of this.rails) scene.add(this._build(r));
    const ring = new Shape({ lamp: LAMP.ALWAYS });
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; ring.with({ part: PART.SPIN, c: i % 2 ? 0xfff4c0 : 0x35e0d0 }, () => ring.at(Math.cos(a) * 1.7, 0.05, Math.sin(a) * 1.7, { yaw: -a }, () => ring.box(-0.09, 0, -0.2, 0.09, 0.07, 0.2))); }
    this.rings = new Herd(ring, this.rails.length, { hip: -1, neck: 99, tail: -99, name: 'railrings' }); this.rings.mesh.frustumCulled = false; scene.add(this.rings.mesh);
    this.rails.forEach((r, i) => this.rings.set(i, r.pts[0][0], r.pts[0][1] - 0.45, r.pts[0][2], 0, { rate: 1.6 })); this.rings.flush(this.rails.length);
  }

  /** The rail itself, its balloons and the arch over the way on. */
  _build(r) {
    const s = new Shape({ gloss: 0.7 }), P = r.pts;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; s.with({ c: r.colour }, () => s.rod([a[0], a[1] - 0.09, a[2]], [b[0], b[1] - 0.09, b[2]], 0.08)); }
    let along = 40, k = 0;
    for (let i = 1; i < P.length; i++) {
      along += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); if (along < 75) continue; along = 0;
      const [x, y, z] = P[i], colour = [0xff4f8b, 0x35c8e8, 0xf6c22a, 0x7ad04a, 0xb58cf0][k++ % 5];
      s.with({ c: 0xf2efe6 }, () => s.rod([x, y - 0.1, z], [x + 1.6, y + 9, z + 0.4], 0.025));
      s.with({ c: colour, gloss: 0.9 }, () => { s.at(x + 1.6, y + 11.6, z + 0.4, () => s.ball(2.1, 2.6, 2.1, 9, 7)); s.at(x + 1.6, y + 8.9, z + 0.4, () => s.cyl(0, 0.35, 0.32, 0.05, 6)); });
    }
    // the arch, side-on to the way you will go
    const [x, y, z] = P[0], yaw = r.yaw, side = [Math.cos(yaw), -Math.sin(yaw)];
    for (const k2 of [-1, 1]) s.with({ c: r.colour }, () => s.rod([x + side[0] * 1.9 * k2, y - 0.5, z + side[1] * 1.9 * k2], [x + side[0] * 1.9 * k2, y + 2.7, z + side[1] * 1.9 * k2], 0.09));
    s.with({ c: 0xfff4c0, lamp: LAMP.ALWAYS }, () => s.rod([x - side[0] * 2, y + 2.75, z - side[1] * 2], [x + side[0] * 2, y + 2.75, z + side[1] * 2], 0.11));
    const h = new Herd(s, 1, { hip: -1, neck: 99, tail: -99, name: `skyrail-${r.id}`, crease: 50 }); h.set(0, 0, 0, 0, 0, { rate: 0, amp: 0 }); h.flush(1); h.mesh.frustumCulled = false; this.herds.push(h); return h.mesh;
  }

  /** A place on the map just short of each rail's ring. */
  spawns() {
    const h = {};
    return this.rails.map((r, i) => {
      const x = r.pts[0][0] - Math.sin(r.yaw) * 6, z = r.pts[0][2] - Math.cos(r.yaw) * 6, y = this.world.raycast(x, r.pts[0][1] + 6, z, 0, -1, 0, 30, h) ? h.y : r.pts[0][1] - 0.45;
      return { id: `rail-${r.id}`, ...(r.isle ? { isle: r.isle } : {}), name: `${r.name} sky rail`, p: [x, y + 0.05, z], yaw: r.yaw * 180 / Math.PI, desc: r.sub, icon: '', order: 70 + i, aloft: true };
    });
  }
  /** The rail whose way on is at p, if any. */
  at(p) { return this.rails.find((r) => Math.hypot(p[0] - r.pts[0][0], p[2] - r.pts[0][2]) < 2.3 && Math.abs(p[1] - r.pts[0][1] + 0.45) < 1.4) || null; }

  /** One physics step: anybody standing in a ring is away. Returns the rail they got onto. */
  step(sk) {
    const near = this.at(sk.p);
    if (!near) { this.armed = true; return null; }
    if (!this.armed || (sk.mode !== 'ground' && sk.mode !== 'air' && sk.mode !== 'foot') || sk.foot?.horse || sk.foot?.swim) return null;
    this.armed = false; this.ride(sk, near); return near;
  }
  /** The first stretch of a rail, as the world has it just now. */
  edge(r) { const W = this.world, li = W.lines.findIndex((L) => L.sky === r.id); return W.edges.find((e) => e.line === li); }
  /** Put a skater on the top of a rail, rolling. */
  ride(sk, r) {
    const e = this.edge(r), v = 8;
    if (!e) return;
    sk.foot = null; sk._quit(); sk.mode = 'air'; sk.airT = 0; sk.high = false; sk.chute = false;
    sk.p[0] = e.ax + e.ex * 0.2; sk.p[1] = e.ay + e.ey * 0.2; sk.p[2] = e.az + e.ez * 0.2;
    sk.v[0] = e.ex * v; sk.v[1] = e.ey * v; sk.v[2] = e.ez * v; sk.f[0] = Math.sin(r.yaw); sk.f[1] = 0; sk.f[2] = Math.cos(r.yaw); sk.dir = 1;
    sk._lockGrind({ e, t: 0.2, dx: 0, dz: 0 }, { padOn: false });
    sk.emit('skyrail', { name: r.name, sub: r.sub, id: r.id });
  }
}
