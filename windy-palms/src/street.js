// Street life in town: food carts with somebody selling and somebody waiting, buskers who play when you come near and
// cheer a good trick, and wheelchair skaters doing laps and spins. Run into any of it and you will hear about it.
import { Herd, Shape } from './packs/herd.js';
import { ROADS, ROAD_W } from './world/layout.js';
import { rng, TAU, clamp, wrapPi } from './core/math.js';
import { fair } from './packs/chaos/tools.js';
import { makePeople, stranger, drawPerson, gesture, PROP } from './life/people.js';

const NEAR = 95, FOLK = 48, SKIN = [0x8d5a3a, 0xf0c3a0, 0x5a3626, 0xc68a62];
export const CARTS = [
  { kind: 'elote', who: 'Elote cart', tint: 0xf2ac2e, says: ['Elote! Hot elote!', 'Chilli and lime, no extra charge.'] },
  { kind: 'hotdog', who: 'Hot dog cart', tint: 0xd5333f, says: ['Dogs! Get your dogs!', 'No ketchup. You know why.'] },
  { kind: 'churros', who: 'Churro cart', tint: 0x8d5fd0, says: ['Churros, fresh ones!', 'Cinnamon sugar, straight out of the pan.'] },
  { kind: 'ice', who: 'Shaved ice', tint: 0x25c0b7, says: ['Mango, tamarind, blue!', 'You look like you need a mango one.'] },
  { kind: 'tacos', who: 'Taco stand', tint: 0x4f9a3a, says: ['Al pastor, three to a plate.', 'The red one is hot. They are both the red one.'] },
];
export const BUSKERS = [
  { kind: 'guitar', who: 'Benny Six Strings', every: 1.6, says: ['That one deserves a chorus.', 'In time and everything. Respect.'] },
  { kind: 'buckets', who: 'Buckets', every: 1.2, says: ['Drum roll for that!', 'You skate like I hit things. Loud.'] },
  { kind: 'sax', who: 'Rosa and the sax', every: 1.6, says: ['Oh, smooth. Very smooth.', 'That was a solo.'] },
  { kind: 'dance', who: 'Headspin Teo', every: 1.2, says: ['Okay! Battle me.', 'Your spin, my spin. Call it even.'] },
];
const RIDERS = [
  { tint: 0xff4f8b, says: 'Grinds are better on four wheels. Two of them big.' }, { tint: 0x25c0b7, says: 'Landed it first try. Fine. Ninth.' },
  { tint: 0xf2ac2e, says: 'Deep Dish has the good bowl. Trust me.' }, { tint: 0x4f8bff, says: 'Mind your toes. I mean it kindly.' },
  { tint: 0x9bdc4a, says: 'Flat ground is just a ramp that gave up.' }, { tint: 0xb58cf0, says: 'Race you to the lake. I will win.' },
];

// ------------------------------------------------------------------ where things can stand
const _h = {};
const onRoad = (x, z, r) => ROADS.some((q) => { const o = q.axis === 'z' ? x - q.c : z - q.c, t = q.axis === 'z' ? z : x; return Math.abs(o) < ROAD_W / 2 + r && t > q.a - r && t < q.b + r; });
/** The height of level, open, dry pavement at (x, z) with room for a circle of radius r, or null. */
export function level(world, x, z, r) {
  if (onRoad(x, z, r * 0.6) || !world.raycast(x, 3.2, z, 0, -1, 0, 4, _h) || _h.ny < 0.99 || _h.y < -0.2 || _h.y > 0.6) return null;
  const y = _h.y; if (world.waterAt(x, z) > y - 0.05) return null;
  for (let k = 0; k < 8; k++) {
    const a = TAU * k / 8, cx = Math.cos(a), cz = Math.sin(a);
    if (!world.raycast(x + cx * r, y + 1.2, z + cz * r, 0, -1, 0, 2, _h) || Math.abs(_h.y - y) > 0.07 || world.raycast(x, y + 0.6, z, cx, 0, cz, r + 0.3, _h)) return null;
  }
  return y;
}
/** Carts and buskers beside the pavements, nearest the middle of town first, well apart; laps in open places. */
export function plan(world, ways, R = rng(91)) {
  const spots = [], laps = [], apart = (list, x, z, d) => list.every((q) => (q.x - x) ** 2 + (q.z - z) ** 2 > d * d);
  const order = [...ways].sort((a, b) => Math.hypot(a.ax + a.bx, a.az + a.bz) - Math.hypot(b.ax + b.bx, b.az + b.bz));
  for (const w of order) {
    if (spots.length >= CARTS.length * 2 + BUSKERS.length) break;
    const L = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1, nx = -(w.bz - w.az) / L, nz = (w.bx - w.ax) / L;
    for (const [u, off] of [[0.5, 2.4], [0.5, -2.4], [0.25, 2.4], [0.75, -2.4], [0.3, -3.2], [0.7, 3.2]]) {
      const x = w.ax + (w.bx - w.ax) * u + nx * off, z = w.az + (w.bz - w.az) * u + nz * off, y = level(world, x, z, 1.5);
      if (y === null || !apart(spots, x, z, 34)) continue;
      spots.push({ x, y, z, yaw: Math.atan2(-nx * Math.sign(off), -nz * Math.sign(off)) }); break;                  // facing the pavement
    }
  }
  const open = [];
  for (let x = -270; x <= 270; x += 9) for (let z = -270; z <= 270; z += 9) open.push([x + R() * 4 - 2, z + R() * 4 - 2, R()]);
  for (const [x, z] of open.sort((a, b) => a[2] - b[2])) {
    if (laps.length >= 8) break;
    if (!apart(laps, x, z, 60) || !apart(spots, x, z, 7)) continue;
    const y = level(world, x, z, 3.8); if (y !== null) laps.push({ x, y, z, r: 2.8 });
  }
  return { spots, laps };
}

// ------------------------------------------------------------------ bodies (facing +Z, feet on y = 0; slot 1 is the shirt)
function person(s, skin, { x = 0, z = 0, hands = [0.28, 0.9, 0.04], sit = 0, hat = 0 } = {}) {
  const up = -sit;
  s.at(x, 0, z, {}, () => {
    for (const side of [-1, 1]) {
      if (sit) { s.with({ c: 0x2a3350 }, () => { s.rod([side * 0.11, 0.86 + up, 0], [side * 0.13, 0.86 + up, 0.36], 0.07); s.rod([side * 0.13, 0.86 + up, 0.36], [side * 0.13, 0.06, 0.42], 0.06); }); }
      else s.with({ c: 0x2a3350 }, () => s.at(side * 0.105, 0, 0, {}, () => s.cyl(0.08, 0.88, 0.062, 0.082, 7)));
      s.with({ c: 0x26232b }, () => s.at(side * 0.11, 0.055, sit ? 0.45 : 0.025, {}, () => s.ball(0.082, 0.065, 0.13, 8, 5)));
    }
    s.with({ slot: 1 }, () => { s.at(0, 0, 0, { sz: 0.66 }, () => { s.cyl(0.84 + up, 1.16 + up, 0.185, 0.17, 10); s.cyl(1.16 + up, 1.34 + up, 0.17, 0.228, 10); }); s.at(0, 1.33 + up, 0, {}, () => s.ball(0.228, 0.11, 0.15, 10, 5)); });
    s.with({ c: skin }, () => s.at(0, 1.6 + up, 0, {}, () => s.ball(0.135, 0.15, 0.135, 8, 6)));
    s.with({ c: 0x17151f }, () => { for (const k of [-0.047, 0.047]) s.box(k - 0.015, 1.61 + up, 0.122, k + 0.015, 1.645 + up, 0.138); });
    s.with({ c: hat || 0x2c1c14 }, () => s.at(0, 1.7 + up, -0.015, {}, () => s.ball(0.145, hat ? 0.09 : 0.07, 0.145, 8, 5)));
    for (const side of [-1, 1]) {
      const [hx, hy, hz] = hands, mid = [side * (hx + 0.06), (1.36 + hy) / 2 + up, hz / 2];
      s.with({ slot: 1 }, () => s.rod([side * 0.24, 1.35 + up, 0], mid, 0.052));
      s.with({ c: skin }, () => s.rod(mid, [side * hx, hy + up, hz], 0.042));
    }
  });
}
function cart(goods) {
  return () => {
    const s = new Shape({ gloss: 0.7 });
    s.with({ slot: 1 }, () => s.box(-0.85, 0.42, -0.45, 0.85, 1.02, 0.45));
    s.with({ c: 0xf6f1e6 }, () => { s.box(-0.9, 1.02, -0.5, 0.9, 1.1, 0.5); s.box(-0.6, 0.55, 0.45, 0.6, 0.9, 0.47); });
    s.with({ c: 0x17151f, gloss: 0.3 }, () => { for (const x of [-0.6, 0.6]) for (const z of [-0.48, 0.48]) s.at(x, 0.25, z, { pitch: Math.PI / 2 }, () => s.cyl(-0.04, 0.04, 0.25, 0.25, 10)); });
    s.with({ c: 0xcdd3dc, gloss: 1.2 }, () => { s.rod([0.85, 0.9, -0.3], [1.2, 1.0, -0.3], 0.025); s.rod([0.85, 0.9, 0.3], [1.2, 1.0, 0.3], 0.025); s.rod([1.2, 1.0, -0.3], [1.2, 1.0, 0.3], 0.03); s.rod([-0.6, 1.1, -0.2], [-0.6, 2.35, -0.2], 0.03); });
    // the umbrella, in stripes
    for (let k = 0; k < 10; k++) s.with({ c: 0xf6f1e6, slot: k % 2 }, () => { const a = TAU * k / 10, b = TAU * (k + 1) / 10, R = 1.25; s.tri([-0.6, 2.72, -0.2], [-0.6 + Math.cos(b) * R, 2.34, -0.2 + Math.sin(b) * R], [-0.6 + Math.cos(a) * R, 2.34, -0.2 + Math.sin(a) * R]); });
    s.with({ c: 0xf6f1e6 }, () => s.box(-0.62, 2.7, -0.22, -0.58, 2.85, -0.18));
    goods(s);
    return s;
  };
}
const GOODS = {
  elote: (s) => { for (let k = 0; k < 7; k++) s.with({ c: 0xffd23f }, () => s.at(-0.15 + k * 0.13, 1.17, 0.12 - (k % 2) * 0.16, { pitch: 1.25 }, () => s.cyl(-0.11, 0.11, 0.055, 0.04, 7))); s.with({ c: 0x4f9a3a }, () => s.box(0.55, 1.1, -0.35, 0.8, 1.3, -0.1)); },
  hotdog: (s) => { for (let k = 0; k < 4; k++) { s.with({ c: 0xe4a657 }, () => s.at(-0.1 + k * 0.24, 1.17, 0.05, {}, () => s.ball(0.085, 0.07, 0.26, 8, 5))); s.with({ c: 0xb5432f }, () => s.at(-0.1 + k * 0.24, 1.23, 0.05, {}, () => s.ball(0.05, 0.045, 0.3, 8, 5))); } },
  churros: (s) => { for (let k = 0; k < 14; k++) s.with({ c: 0xc98a3c }, () => s.rod([0.05 + (k % 7) * 0.09, 1.1, -0.1 + (k > 6 ? 0.18 : 0)], [0.02 + (k % 7) * 0.1 + Math.sin(k) * 0.05, 1.55, -0.12 + (k > 6 ? 0.2 : 0)], 0.022)); },
  ice: (s) => { [0xff4f8b, 0xf2ac2e, 0x4f8bff, 0x9bdc4a].forEach((c, k) => { s.with({ c: 0xf6f1e6 }, () => s.at(-0.05 + k * 0.23, 1.1, 0.1, {}, () => s.cyl(0, 0.16, 0.05, 0.085, 8))); s.with({ c }, () => s.at(-0.05 + k * 0.23, 1.3, 0.1, {}, () => s.ball(0.085, 0.085, 0.085, 8, 5))); }); s.with({ c: 0xdfe8f2, gloss: 1.4 }, () => s.box(0.45, 1.1, -0.4, 0.8, 1.4, -0.08)); },
  tacos: (s) => { s.with({ c: 0x26232b }, () => s.box(-0.1, 1.1, -0.35, 0.75, 1.16, 0.3)); for (let k = 0; k < 6; k++) { s.with({ c: 0xf2c95a }, () => s.at(0.05 + (k % 3) * 0.26, 1.22, -0.18 + (k > 2 ? 0.28 : 0), {}, () => s.ball(0.1, 0.085, 0.05, 8, 5))); s.with({ c: 0x4f9a3a }, () => s.at(0.05 + (k % 3) * 0.26, 1.29, -0.18 + (k > 2 ? 0.28 : 0), {}, () => s.ball(0.07, 0.03, 0.04, 6, 4))); } },
};
const INSTRUMENT = {
  guitar() {
    const s = new Shape(); person(s, SKIN[0], { hands: [0.16, 1.1, 0.27], hat: 0x6a2a36 });
    s.with({ c: 0xb5672e, gloss: 0.9 }, () => { s.at(0.1, 1.02, 0.22, {}, () => s.ball(0.19, 0.17, 0.07, 10, 6)); s.at(-0.07, 1.14, 0.22, {}, () => s.ball(0.13, 0.12, 0.065, 10, 6)); });
    s.with({ c: 0x17151f }, () => { s.at(0.08, 1.03, 0.295, {}, () => s.ball(0.05, 0.05, 0.01, 8, 4)); s.rod([-0.12, 1.19, 0.24], [-0.52, 1.46, 0.2], 0.028); });
    return s;
  },
  buckets() {
    const s = new Shape(); person(s, SKIN[2], { sit: 0.34, hands: [0.24, 1.0, 0.42], hat: 0xf2ac2e });
    s.with({ c: 0x8a6a42 }, () => s.box(-0.24, 0, -0.22, 0.24, 0.46, 0.14));
    for (const [x, z] of [[-0.34, 0.6], [0.34, 0.6], [0, 0.78]]) s.with({ c: 0xf6f1e6 }, () => s.at(x, 0, z, {}, () => s.cyl(0, 0.42, 0.19, 0.16, 12)));
    s.with({ c: 0xe9d9b4 }, () => { for (const k of [-1, 1]) s.rod([k * 0.24, 0.66, 0.42], [k * 0.3, 0.55, 0.66], 0.012); });
    return s;
  },
  sax() {
    const s = new Shape(); person(s, SKIN[3], { hands: [0.08, 1.06, 0.28], hat: 0x25222c });
    s.with({ c: 0xf2c14a, gloss: 1.4 }, () => { s.rod([0, 1.54, 0.14], [0, 1.45, 0.28], 0.018); s.rod([0, 1.45, 0.28], [0, 0.98, 0.32], 0.042); s.rod([0, 0.98, 0.32], [0, 0.9, 0.42], 0.055); s.at(0, 0.98, 0.47, { pitch: 0.7 }, () => s.cyl(-0.09, 0.09, 0.055, 0.105, 10, { caps: false })); });
    return s;
  },
  dance() { const s = new Shape(); person(s, SKIN[1], { hands: [0.5, 1.2, 0.06], hat: 0xd5333f }); return s; },
};
/** What lies on the ground by a busker: an open case with the takings, or a mat. */
function pitchKit() {
  const s = new Shape();
  s.with({ slot: 1 }, () => s.box(-0.55, 0, -0.3, 0.55, 0.05, 0.3));
  s.with({ c: 0x26232b }, () => s.box(-0.58, 0, 0.3, 0.58, 0.14, 0.34));
  for (let k = 0; k < 11; k++) s.with({ c: 0xf6cf5a, gloss: 1.3 }, () => s.at(Math.sin(k * 2.3) * 0.42, 0.065, Math.cos(k * 1.7) * 0.2, {}, () => s.cyl(0, 0.012, 0.035, 0.035, 8)));
  return s;
}
function chairRider(skin) {
  return () => {
    const s = new Shape({ gloss: 0.6 }), r = 0.31;
    for (const side of [-1, 1]) {
      const x = side * 0.34;
      s.with({ c: 0x17151f, gloss: 0.3 }, () => { for (let k = 0; k < 14; k++) { const a = TAU * k / 14, b = TAU * (k + 1) / 14; s.rod([x + side * 0.03 * -Math.sin(a), r + Math.sin(a) * r, Math.cos(a) * r - 0.04], [x + side * 0.03 * -Math.sin(b), r + Math.sin(b) * r, Math.cos(b) * r - 0.04], 0.032); } });
      s.with({ c: 0xcdd3dc, gloss: 1.2 }, () => { for (let k = 0; k < 6; k++) { const a = TAU * k / 6; s.rod([x, r, -0.04], [x, r + Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9 - 0.04], 0.009); } });
      s.with({ slot: 1 }, () => { s.rod([side * 0.25, 0.5, -0.2], [side * 0.2, 0.46, 0.3], 0.025); s.rod([side * 0.2, 0.46, 0.3], [side * 0.14, 0.14, 0.46], 0.022); s.rod([side * 0.25, 0.5, -0.2], [side * 0.25, 0.9, -0.27], 0.025); });
      s.with({ c: 0x17151f }, () => s.at(side * 0.19, 0.065, 0.42, { roll: Math.PI / 2 }, () => s.cyl(-0.022, 0.022, 0.065, 0.065, 9)));
      // legs forward to the footplate, arms down to the push rims
      s.with({ c: 0x2a3350 }, () => { s.rod([side * 0.11, 0.57, -0.08], [side * 0.13, 0.6, 0.27], 0.072); s.rod([side * 0.13, 0.6, 0.27], [side * 0.12, 0.2, 0.44], 0.058); });
      s.with({ c: 0x26232b }, () => s.box(side * 0.12 - 0.06, 0.13, 0.4, side * 0.12 + 0.06, 0.22, 0.56));
      s.with({ slot: 1 }, () => s.rod([side * 0.23, 1.04, -0.09], [side * 0.34, 0.83, -0.12], 0.052));
      s.with({ c: skin }, () => s.rod([side * 0.34, 0.83, -0.12], [side * 0.35, 0.64, 0.05], 0.042));
    }
    s.with({ c: 0x26232b }, () => s.box(-0.24, 0.46, -0.22, 0.24, 0.53, 0.16));
    s.with({ c: 0xcdd3dc, gloss: 1.2 }, () => s.box(-0.17, 0.12, 0.42, 0.17, 0.14, 0.56));
    s.with({ slot: 1 }, () => { s.at(0, 0, -0.06, { sz: 0.64 }, () => { s.cyl(0.54, 0.86, 0.18, 0.165, 10); s.cyl(0.86, 1.04, 0.165, 0.222, 10); }); s.at(0, 1.03, -0.06, {}, () => s.ball(0.222, 0.11, 0.145, 10, 5)); });
    s.with({ c: skin }, () => s.at(0, 1.3, -0.04, {}, () => s.ball(0.135, 0.15, 0.135, 9, 6)));
    s.with({ c: 0x17151f }, () => { for (const k of [-0.047, 0.047]) s.box(k - 0.015, 1.31, 0.08, k + 0.015, 1.345, 0.097); });
    s.with({ slot: 1, gloss: 1.2 }, () => s.at(0, 1.39, -0.05, {}, () => s.ball(0.155, 0.1, 0.165, 10, 6)));
    return s;
  };
}

// ------------------------------------------------------------------ the street itself
export class Street {
  /** game: for what is said, heard and felt. ways: the pavements the crowd walks, from life/spots.js. */
  constructor(game, scene, world, ways = [], rand = Math.random) {
    this.g = game; this.rand = rand; this.ways = ways.filter((w) => w.len > 14); this.t = 0; this.cool = 0; this.quiet = 4;
    const P = plan(world, ways); this.laps = P.laps;
    // every third place a busker, the rest carts
    this.carts = []; this.buskers = [];
    P.spots.forEach((s, i) => {
      if (i % 3 === 1 && this.buskers.length < BUSKERS.length) this.buskers.push({ ...s, ...BUSKERS[this.buskers.length], clock: 0, bar: 0, cheer: 0 });
      else if (this.carts.length < CARTS.length * 2) this.carts.push({ ...s, ...CARTS[this.carts.length % CARTS.length], queue: 1 + ((i * 7) % 3 === 0 ? 1 : 0), said: 0 });
    });
    this.riders = RIDERS.map((q, i) => ({ ...q, i, skin: i % 3, lap: this.laps[i % Math.max(1, this.laps.length)] && i < this.laps.length ? this.laps[i] : null, way: null, s: 0, d: 1, a: i * 2, spin: 0, hop: 0, next: 2 + i, off: 0, x: 0, y: 0, z: 0, yaw: 0, seen: false }));
    this.herds = {};
    const herd = (name, make, max) => { const h = this.herds[name] = new Herd(make(), max, { name: `street-${name}`, hip: -9, neck: 99, tail: -99, double: name.startsWith('cart') }); h.mesh.frustumCulled = false; h.mesh.visible = false; scene?.add(h.mesh); };
    for (const k in GOODS) herd(`cart-${k}`, cart(GOODS[k]), 2);
    for (const k in INSTRUMENT) herd(k, INSTRUMENT[k], 1);
    herd('mat', pitchKit, BUSKERS.length);
    // vendors, queues and audiences are townsfolk, each with the same face every time you meet them
    this.folk = makePeople(FOLK); this.folk.mesh.frustumCulled = false; this.folk.mesh.visible = false; scene?.add(this.folk.mesh); this.drawn = 0;
    const R = rng(511); let id = 0;
    const someone = (more = {}) => Object.assign(stranger(R, id++), { x: 0, y: 0, z: 0, yaw: 0, hop: 0, tuck: 0, look: 0, cheer: 0, amp: 0, ph: R() * TAU, prop: PROP.NONE, stance: ['hips', 'crossed', 'idle', 'hip'][id % 4] }, more);
    for (const c of this.carts) { c.vendor = someone({ scale: 1 + R() * 0.06, stance: 'idle' }); c.line = Array.from({ length: c.queue }, () => someone()); }
    for (const b of this.buskers) b.crowd = Array.from({ length: 4 }, () => someone());
    for (let i = 0; i < 3; i++) herd(`chair${i}`, chairRider(SKIN[i]), 2);
  }

  /** Somebody landed something worth looking at. */
  cheer(p, value = 2000) {
    if (value < 1200) return false;
    const b = this.buskers.find((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 20 && Math.abs(q.y - p[1]) < 6);
    if (!b || b.cheer > 0) return false;
    b.cheer = 2.6; this.g.ui?.event({ type: 'talk', who: b.who, text: b.says[Math.floor(this.rand() * b.says.length)] }); this.g.audio?.event({ type: 'cheer' }, this.g.view); this.g.audio?.event({ type: 'busk', kind: b.kind, bar: b.bar++, near: 1 }, this.g.view);
    return true;
  }

  /** dt: seconds of play; p: where the player is. */
  update(dt, p) {
    const g = this.g, sk = g.sk, n = {}; this.t += dt; this.cool -= dt; this.quiet -= dt; let m = 0;
    const stand = (q, x, y, z, yaw, cheer = 0) => { if (m >= FOLK) return; q.x = x; q.y = y; q.z = z; q.yaw = yaw; q.cheer = cheer; gesture(q, dt, this.t); drawPerson(this.folk.data, m++, q, 1); };
    const put = (name, x, y, z, yaw, more) => { const h = this.herds[name], i = n[name] || 0; if (i >= h.max) return; h.set(i, x, y, z, yaw, more); n[name] = i + 1; };
    const near = (q) => Math.abs(q.x - p[0]) < NEAR && Math.abs(q.z - p[2]) < NEAR && Math.abs(q.y - p[1]) < 60;
    const say = (who, text) => { if (this.quiet > 0) return; this.quiet = 14; g.ui?.event({ type: 'talk', who, text }); };
    /** Met something solid-ish of radius r: fast, and off you come; gently, and you are eased round it. */
    const meet = (x, y, z, r, why, fast = 5.5) => {
      const dx = sk.p[0] - x, dz = sk.p[2] - z, d = Math.hypot(dx, dz), up = sk.p[1] - y;
      if (dt <= 0 || d >= r || up > 1.7 || up < -0.8 || this.cool > 0 || !fair(sk)) return false;
      const v = Math.hypot(sk.v[0], sk.v[2]);
      if (v > fast) { const k = 4 / Math.max(d, 0.2); sk.v[0] = dx * k; sk.v[1] = 4; sk.v[2] = dz * k; sk._bail(why, 9); this.cool = 2.5; g.audio?.event({ type: 'crash', speed: v }, g.view); return true; }
      const out = r - d, u = d || 1; sk.p[0] += dx / u * out; sk.p[2] += dz / u * out; return false;
    };
    for (const c of this.carts) {
      if (!near(c)) continue;
      const S = Math.sin(c.yaw), C = Math.cos(c.yaw);
      put(`cart-${c.kind}`, c.x, c.y, c.z, c.yaw, { tint: c.tint });
      stand(c.vendor, c.x - S * 0.85 + C * 0.35, c.y, c.z - C * 0.85 - S * 0.35, c.yaw);
      c.line.forEach((q, k) => { const f = 1.05 + k * 0.6; stand(q, c.x + S * f + C * (k * 0.25), c.y, c.z + C * f - S * (k * 0.25), c.yaw + Math.PI); });
      if (meet(c.x, c.y, c.z, 1.15, 'cart')) { say(c.who, 'My cart!'); g.fx?.party?.(g.view); }
      else if ((c.said -= dt) <= 0 && Math.hypot(c.x - p[0], c.z - p[2]) < 7) { c.said = 26; say(c.who, c.says[Math.floor(this.rand() * c.says.length)]); }
    }
    for (const b of this.buskers) {
      b.cheer = Math.max(0, b.cheer - dt); if (!near(b)) continue;
      const S = Math.sin(b.yaw), C = Math.cos(b.yaw), beat = this.t * TAU / 0.6, far = Math.hypot(b.x - p[0], b.z - p[2]);
      let yaw = b.yaw, y = b.y + Math.abs(Math.sin(beat / 2)) * 0.03, roll = 0;
      if (b.kind === 'dance') {                                                         // up and dancing, then down on his head
        const u = this.t % 7; if (u > 4) { roll = Math.PI; y = b.y + 1.74; yaw = this.t * 11; } else { yaw = b.yaw + Math.sin(this.t * 3) * 1.1 + (u > 3.2 ? (u - 3.2) * TAU / 0.8 : 0); y = b.y + Math.abs(Math.sin(beat / 2)) * 0.18; }
      } else if (b.kind === 'sax') yaw = b.yaw + Math.sin(this.t * 1.3) * 0.25;
      put(b.kind, b.x, y, b.z, yaw, { roll, tint: [0x4f63c8, 0x2a9a80, 0x8d5fd0, 0xf6f1e6][this.buskers.indexOf(b) % 4] });
      put('mat', b.x + S * 0.95, b.y, b.z + C * 0.95, b.yaw, { tint: b.kind === 'dance' ? 0x4f8bff : 0x8c2f3f });
      for (let k = 0; k < 4; k++) {                                                      // an audience in an arc
        const a = b.yaw + (k - 1.5) * 0.55, r = 2.5 + (k % 2) * 0.5, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, hop = b.cheer > 0 ? Math.abs(Math.sin(this.t * 9 + k * 2)) * 0.2 : 0;
        if (Math.hypot(x - p[0], z - p[2]) > 1.1) stand(b.crowd[k], x, b.y + hop, z, a + Math.PI, b.cheer > 0 ? 1 : 0);
      }
      meet(b.x, b.y, b.z, 0.75, 'cart', 6);
      if (dt > 0 && (b.clock -= dt) <= 0) { b.clock = b.every; if (far < 26) g.audio?.event({ type: 'busk', kind: b.kind, bar: b.bar++, near: clamp(1 - (far - 4) / 22, 0, 1) }, g.view); }
    }
    for (const q of this.riders) this._ride(q, dt, p, put, meet, say, near);
    for (const name in this.herds) { const h = this.herds[name]; h.flush(n[name] || 0); h.mesh.visible = (n[name] || 0) > 0; }
    this.folk.flush(m); this.drawn = m;
  }

  /** Laps in an open place, or up and down a pavement wherever you are. */
  _ride(q, dt, p, put, meet, say, near) {
    if (!q.lap) {
      const lost = !q.way || Math.hypot(q.x - p[0], q.z - p[2]) > NEAR + 25;
      if (lost) {
        if (!this.ways.length || dt <= 0) return;
        const w = this.ways[Math.floor(this.rand() * this.ways.length)], mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2, d = Math.hypot(mx - p[0], mz - p[2]);
        if (d < 30 || d > NEAR) return;                                                   // try again next frame: not on top of you, not out of sight
        q.way = w; q.s = this.rand() * w.len; q.d = this.rand() < 0.5 ? 1 : -1;
      }
      const w = q.way; q.s += q.d * 2.6 * dt; if (q.s > w.len) { q.s = w.len; q.d = -1; q.spin = 1; } else if (q.s < 0) { q.s = 0; q.d = 1; q.spin = 1; }
      const u = q.s / w.len, ux = (w.bx - w.ax) / w.len, uz = (w.bz - w.az) / w.len;
      q.x = w.ax + (w.bx - w.ax) * u - uz * q.off; q.y = w.ya + (w.yb - w.ya) * u; q.z = w.az + (w.bz - w.az) * u + ux * q.off;
      q.yaw = wrapPi(q.yaw + wrapPi(Math.atan2(ux * q.d, uz * q.d) - q.yaw) * Math.min(1, dt * 6));
    } else {
      q.a += dt * 2.6 / q.lap.r; const r = q.lap.r + q.off;
      q.x = q.lap.x + Math.sin(q.a) * r; q.y = q.lap.y; q.z = q.lap.z + Math.cos(q.a) * r; q.yaw = q.a + Math.PI / 2;
    }
    if (!near(q)) return;
    if ((q.next -= dt) <= 0) { q.next = 4 + this.rand() * 5; if (this.rand() < 0.5) q.spin = 1; else q.hop = 1; }
    q.spin = Math.max(0, q.spin - dt * 1.3); q.hop = Math.max(0, q.hop - dt * 1.9);
    const dx = q.x - p[0], dz = q.z - p[2], d = Math.hypot(dx, dz);
    if (d < 2.2 && this.g.sk.mode !== 'bail') { q.off = clamp(q.off + dt * 2.5 * (q.off < 0 ? -1 : 1), -1.2, 1.2); if (d < 1.3) say('On wheels', q.says); } else q.off *= 1 - Math.min(1, dt * 0.8);
    meet(q.x, q.y, q.z, 0.7, 'cart', 8);
    put(`chair${q.skin}`, q.x, q.y + Math.sin(q.hop * Math.PI) * 0.32, q.z, q.yaw + (q.spin > 0 ? (1 - q.spin) * TAU : 0), { tint: q.tint, pitch: Math.sin(q.hop * Math.PI) * -0.22 });
  }
}
