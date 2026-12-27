// A parade: marching band, dancers, two floats and four giant balloons on ropes, coming down whichever street is nearest.
// Out of town it marches straight past you over whatever is there, water included. Run into it and you come off; come down
// on a float or a balloon and it throws you back up.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { TAU, clamp, floorAt, fair, slam, hop } from './tools.js';

/** Flat, clear stretches of street: which way they run, where they are, and how far they go. */
export const STREETS = [
  { axis: 'z', c: 200, a: -240, b: 78 }, { axis: 'z', c: 40, a: -114, b: 114 }, { axis: 'z', c: -280, a: -78, b: 158 }, { axis: 'z', c: 280, a: 2, b: 280 },
  { axis: 'x', c: -200, a: 82, b: 280 }, { axis: 'x', c: -200, a: -280, b: -102 }, { axis: 'x', c: 40, a: -114, b: 78 }, { axis: 'x', c: 280, a: -78, b: 158 },
];
const SPEED = 3.6, BIG = 1.4, BALLOON_AT = 11.2, HANDS = 1.45, CONFETTI = 110, SECS = 38;
const SKIN = [0x8d5a3a, 0xf0c3a0, 0x5a3626, 0xc68a62];
const RED = 0xd5333f, FEATHERS = [0xff4f8b, 0xf6cf5a, 0x25c0b7, 0xb58cf0, 0xff7f3b, 0x9bdc4a];
const BITS = [0xff4f8b, 0xf6cf5a, 0x25c0b7, 0x4f8bff, 0xffffff, 0x9bdc4a, 0xff7f3b];

// ------------------------------------------------------------------ who is marching
function body(s, skin, { arms = 'down', legs = 0x22243a } = {}) {
  for (const [side, part] of [[-1, PART.LEG_A], [1, PART.LEG_B]]) {
    s.with({ c: legs, part }, () => s.at(side * 0.105, 0, 0, {}, () => s.cyl(0.08, 0.88, 0.062, 0.082, 7)));
    s.with({ c: 0x17151f, part }, () => s.at(side * 0.11, 0.055, 0.025, {}, () => s.ball(0.082, 0.065, 0.13, 7, 4)));
  }
  s.with({ c: 0xffffff, slot: 1 }, () => { s.at(0, 0, 0, { sz: 0.66 }, () => { s.cyl(0.84, 1.17, 0.19, 0.175, 9); s.cyl(1.17, 1.36, 0.175, 0.232, 9); }); s.at(0, 1.35, 0, {}, () => s.ball(0.232, 0.11, 0.155, 9, 5)); });
  s.with({ c: 0xf6cf5a }, () => s.at(0, 0, 0, { sz: 0.68 }, () => s.cyl(0.89, 0.97, 0.198, 0.196, 9, { caps: false })));
  s.with({ c: skin }, () => s.at(0, 1.62, 0, {}, () => s.ball(0.13, 0.145, 0.13, 8, 6)));
  s.with({ c: 0x17151f }, () => { for (const x of [-0.045, 0.045]) s.box(x - 0.014, 1.63, 0.118, x + 0.014, 1.66, 0.134); });
  const hand = arms === 'up' ? [0.3, 1.98, 0.05] : arms === 'fore' ? [0.12, 1.22, 0.32] : [0.28, 0.9, 0.02];
  for (const side of [-1, 1]) {
    s.with({ c: 0xffffff, slot: 1 }, () => s.rod([side * 0.25, 1.38, 0], [side * (hand[0] + 0.04), (1.38 + hand[1]) / 2, hand[2] / 2], 0.05));
    s.with({ c: skin }, () => s.rod([side * (hand[0] + 0.04), (1.38 + hand[1]) / 2, hand[2] / 2], [side * hand[0], hand[1], hand[2]], 0.04));
  }
}
function shako(s) {
  s.with({ c: 0x17151f, gloss: 0.8 }, () => s.at(0, 1.73, 0, {}, () => s.cyl(0, 0.27, 0.12, 0.135, 10)));
  s.with({ c: 0xf6cf5a }, () => s.at(0, 2.08, 0, {}, () => s.ball(0.06, 0.1, 0.06, 6, 4)));
  s.with({ c: 0xf6cf5a }, () => s.box(-0.1, 1.73, 0.12, 0.1, 1.78, 0.15));
}
function drummer() {
  const s = new Shape(); body(s, SKIN[0], { arms: 'fore' }); shako(s);
  s.with({ c: 0xf6f1e6 }, () => s.at(0, 1.08, 0.36, { pitch: Math.PI / 2 }, () => s.cyl(-0.13, 0.13, 0.23, 0.23, 12)));
  s.with({ c: RED }, () => { for (const z of [0.23, 0.49]) s.at(0, 1.08, z, { pitch: Math.PI / 2 }, () => s.cyl(-0.02, 0.02, 0.245, 0.245, 12, { caps: false })); });
  return s;
}
function hornist() {
  const s = new Shape(); body(s, SKIN[1], { arms: 'fore' }); shako(s);
  s.with({ c: 0xf2c14a, gloss: 1.2 }, () => { s.rod([0, 1.57, 0.14], [0, 1.45, 0.5], 0.025); s.rod([0, 1.45, 0.5], [0, 1.3, 0.34], 0.03); s.at(0, 1.45, 0.5, { pitch: Math.PI / 2 + 0.25 }, () => s.cyl(0, 0.2, 0.035, 0.15, 10, { caps: false })); });
  return s;
}
function dancer() {
  const s = new Shape(); body(s, SKIN[2], { arms: 'up', legs: SKIN[2] });
  s.with({ c: 0xffffff, slot: 1 }, () => { s.at(0, 0.72, 0, {}, () => s.cyl(0, 0.24, 0.34, 0.2, 10, { caps: false })); for (let k = -4; k <= 4; k++) s.rod([0, 1.72, -0.1], [Math.sin(k * 0.33) * 0.78, 1.72 + Math.cos(k * 0.33) * 0.78, -0.18], 0.05); });
  s.with({ c: 0xf6cf5a }, () => s.at(0, 1.75, 0, {}, () => s.cyl(0, 0.08, 0.14, 0.12, 8)));
  return s;
}
function walker() { const s = new Shape(); body(s, SKIN[3], { arms: 'up' }); s.with({ c: 0xffffff, slot: 1 }, () => s.at(0, 1.73, 0, {}, () => s.cyl(0, 0.1, 0.14, 0.11, 8))); return s; }

// ------------------------------------------------------------------ floats
function bed(s, skirt) {
  s.with({ c: skirt }, () => s.box(-1.55, 0.3, -2.7, 1.55, 1.05, 2.7));
  s.with({ c: 0xf6f1e6 }, () => s.box(-1.65, 1.05, -2.8, 1.65, 1.18, 2.8));
  s.with({ c: 0xf6cf5a }, () => { for (let k = -5; k <= 5; k++) for (const x of [-1.57, 1.57]) s.at(x, 0.66, k * 0.48, {}, () => s.ball(0.07, 0.14, 0.14, 6, 4)); });
  s.with({ c: 0x17151f, gloss: 0.3 }, () => { for (const x of [-1.3, 1.3]) for (const z of [-1.9, 1.9]) s.at(x, 0.36, z, { roll: Math.PI / 2 }, () => s.cyl(-0.18, 0.18, 0.36, 0.36, 10)); });
}
function cake() {
  const s = new Shape(); bed(s, 0x4f3a8c);
  [[1.18, 1.98, 1.3, 0xf7a8c4], [1.98, 2.7, 0.95, 0xfff4e0], [2.7, 3.3, 0.62, 0xf7d25a]].forEach(([y0, y1, r, c]) => {
    s.with({ c }, () => s.cyl(y0, y1, r, r, 16));
    s.with({ c: 0xffffff }, () => { s.cyl(y1 - 0.1, y1 + 0.03, r * 1.04, r * 1.04, 16); for (let k = 0; k < 9; k++) { const a = TAU * k / 9 + r; s.at(Math.cos(a) * r * 1.01, y1 - 0.16 - (k % 3) * 0.07, Math.sin(a) * r * 1.01, {}, () => s.ball(0.08, 0.14, 0.08, 6, 4)); } });
  });
  for (let k = 0; k < 5; k++) { const a = TAU * k / 5, x = Math.cos(a) * 0.36, z = Math.sin(a) * 0.36; s.with({ c: [0x4f8bff, 0xff4f8b, 0x25c0b7][k % 3] }, () => s.box(x - 0.04, 3.3, z - 0.04, x + 0.04, 3.82, z + 0.04)); s.with({ c: 0xffc22e, lamp: 1, gloss: 1.4 }, () => s.at(x, 3.95, z, {}, () => s.ball(0.07, 0.13, 0.07, 6, 4))); }
  return s;
}
function boombox() {
  const s = new Shape(); bed(s, 0x0f6f6a);
  s.with({ c: 0x26232b, gloss: 0.7 }, () => s.box(-1.3, 1.18, -0.75, 1.3, 2.85, 0.75));
  s.with({ c: 0xcdd3dc, gloss: 1.2 }, () => { s.rod([-1.0, 2.85, 0], [-1.0, 3.25, 0], 0.07); s.rod([1.0, 2.85, 0], [1.0, 3.25, 0], 0.07); s.rod([-1.0, 3.25, 0], [1.0, 3.25, 0], 0.09); s.rod([0.9, 2.85, 0.4], [1.7, 4.3, 0.4], 0.025); });
  for (const z of [-0.78, 0.78]) for (const x of [-0.68, 0.68]) {
    s.with({ c: 0x15131a }, () => s.at(x, 1.95, z, { pitch: Math.PI / 2 }, () => s.cyl(-0.04, 0.04, 0.54, 0.54, 14)));
    s.with({ c: 0xf26d5b }, () => s.at(x, 1.95, z + Math.sign(z) * 0.06, { pitch: Math.PI / 2 }, () => s.cyl(-0.04, 0.04, 0.3, 0.3, 14)));
    s.with({ c: 0x15131a }, () => s.at(x, 1.95, z + Math.sign(z) * 0.11, {}, () => s.ball(0.13, 0.13, 0.08, 8, 5)));
  }
  s.with({ c: 0xf6cf5a }, () => { for (const z of [-0.77, 0.77]) s.box(-0.5, 2.55, z - 0.02, 0.5, 2.72, z + 0.02); });
  return s;
}

// ------------------------------------------------------------------ balloons: centred on themselves, ropes hanging to hands
function ropes(s, x, y, z) {
  const low = HANDS - BALLOON_AT + 0.5;
  s.with({ c: 0xf6f1e6, gloss: 0.2 }, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) s.rod([a * x * BIG, y * BIG, b * z * BIG], [a * 2.1, low, b * 2.4], 0.026); });
}
/** The balloon itself, blown up bigger than it was drawn; the ropes are tied on afterwards. */
function blown(style, rope, draw) { const s = new Shape(style); s.at(0, 0, 0, { sx: BIG, sy: BIG, sz: BIG }, () => draw(s)); ropes(s, ...rope); return s; }
function hotdog() {
  return blown({ gloss: 0.9 }, [0.6, -0.9, 1.6], (s) => {
  s.with({ c: 0xc04a32 }, () => { s.at(0, 0.1, 0, { pitch: Math.PI / 2 }, () => s.cyl(-2.9, 2.9, 0.72, 0.72, 14, { caps: false })); for (const z of [-2.9, 2.9]) s.at(0, 0.1, z, {}, () => s.ball(0.72, 0.72, 0.6, 14, 8)); });
  s.with({ c: 0xe4a657 }, () => { for (const x of [-0.6, 0.6]) s.at(x, -0.3, 0, {}, () => s.ball(0.72, 0.78, 3.05, 12, 9)); });
  s.with({ c: 0xffd23f }, () => { for (let k = 0; k < 9; k++) s.rod([k % 2 ? 0.28 : -0.28, 0.84, -2.4 + k * 0.53], [k % 2 ? -0.28 : 0.28, 0.84, -2.4 + (k + 1) * 0.53], 0.09); });
  });
}
function duck() {
  return blown({ gloss: 1 }, [1.1, -1.3, 1.5], (s) => {
  s.with({ c: 0xffd23f }, () => { s.ball(2.1, 1.7, 2.5, 14, 10); s.at(0, 1.95, 1.35, {}, () => s.ball(1.2, 1.2, 1.2, 14, 10)); s.at(0, 0.6, -2.3, { pitch: -0.9 }, () => s.cyl(0, 1.2, 0.8, 0.05, 10)); for (const x of [-2.0, 2.0]) s.at(x, 0.1, -0.2, {}, () => s.ball(0.45, 0.8, 1.4, 10, 7)); });
  s.with({ c: 0xff7a1f }, () => s.at(0, 1.75, 2.35, {}, () => s.ball(0.72, 0.24, 0.66, 12, 6)));
  s.with({ c: 0x17151f }, () => { for (const x of [-0.55, 0.55]) s.at(x, 2.3, 2.34, {}, () => s.ball(0.17, 0.2, 0.12, 8, 5)); });
  });
}
function whale() {
  return blown({ gloss: 0.9 }, [1.0, -1.35, 1.8], (s) => {
  s.with({ c: 0x3f6fb5 }, () => { s.ball(1.9, 1.65, 3.6, 16, 10); s.at(0, 0.2, -3.6, {}, () => s.ball(0.6, 0.55, 1.4, 10, 6)); for (const x of [-1, 1]) s.at(x * 0.95, 0.35, -4.9, { yaw: x * 0.7 }, () => s.ball(1.05, 0.14, 0.55, 10, 5)); for (const x of [-1, 1]) s.at(x * 2.0, -0.6, 0.6, { roll: x * -0.4 }, () => s.ball(0.95, 0.14, 0.5, 10, 5)); });
  s.with({ c: 0xdfe8f2 }, () => s.at(0, -0.5, 0.35, {}, () => s.ball(1.55, 1.25, 3.0, 14, 9)));
  s.with({ c: 0x17151f }, () => { for (const x of [-1.6, 1.6]) s.at(x, 0.25, 2.1, {}, () => s.ball(0.16, 0.2, 0.2, 8, 5)); });
  s.with({ c: 0x9fd8ff }, () => { for (const [x, z] of [[0, 0], [-0.3, -0.2], [0.3, -0.15]]) s.rod([0, 1.6, 1.6], [x, 2.7, 1.6 + z], 0.07); });
  });
}
function doughnut() {
  const R = 2.1, r = 0.95, U = 20, V = 10;
  const P = (i, j) => { const a = TAU * i / U, b = TAU * j / V, d = R + r * Math.cos(b); return [Math.cos(a) * d, r * Math.sin(b), Math.sin(a) * d]; };
  return blown({ gloss: 1.1 }, [1.5, -0.8, 1.6], (s) => {
  for (let j = 0; j < V; j++) s.with({ c: j < V / 2 ? 0xff6fae : 0xe4a657 }, () => { for (let i = 0; i < U; i++) s.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); });
  for (let k = 0; k < 40; k++) { const a = k * 2.4, d = R + Math.sin(k * 1.7) * 0.55, y = Math.sqrt(Math.max(0, r * r - (d - R) ** 2)) + 0.03; s.with({ c: BITS[k % BITS.length] }, () => s.at(Math.cos(a) * d, y, Math.sin(a) * d, { yaw: k }, () => s.box(-0.04, -0.02, -0.14, 0.04, 0.05, 0.14))); }
  });
}
function paper() { const s = new Shape({ gloss: 0.3 }); s.with({ c: 0xffffff, slot: 1, part: PART.SPIN }, () => s.quad([-0.07, 0, -0.04], [0.07, 0.03, -0.04], [0.07, 0.03, 0.04], [-0.07, 0, 0.04])); return s; }

// ------------------------------------------------------------------ the order of march: how far behind the leader, and how far to the side
const LINE = [];
const put = (kind, s, l, more = {}) => LINE.push({ kind, s, l, ...more });
put('horn', 0, 0, { tint: 0xf6f1e6, scale: 1.12 });                                                          // the drum major
for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) put(r < 2 ? 'horn' : 'drum', 4 + r * 2.1, (k - 1.5) * 1.7, { tint: RED });
const balloon = (kind, s, r) => { put(kind, s, 0, { r, air: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) put('walk', s - b * 2.4, a * 2.1, { tint: 0x2a6ad4 }); };
balloon('hotdog', 17, 3.6);
put('cake', 25, 0, { box: [1.7, 2.9, 2.5] });
for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) put('dance', 31 + r * 2.4, (k - 1.5) * 1.9 + (r ? 0.6 : -0.6), { tint: FEATHERS[(r * 4 + k) % FEATHERS.length] });
balloon('duck', 43, 3.6);
put('boom', 52, 0, { box: [1.7, 2.9, 2.85] });
balloon('whale', 62, 4.2);
balloon('doughnut', 77, 3.9);
export const LENGTH = 79;

const MAKE = { drum: drummer, horn: hornist, dance: dancer, walk: walker, cake, boom: boombox, hotdog, duck, whale, doughnut };
const COUNT = Object.fromEntries(Object.keys(MAKE).map((k) => [k, LINE.filter((q) => q.kind === k).length]));

// ------------------------------------------------------------------ the route
/** The nearest street, and which way to come down it so as to arrive where the player is. */
export function route(p, heading = 0) {
  let best = null;
  for (const st of STREETS) {
    const along = st.axis === 'x' ? p[0] : p[2], across = st.axis === 'x' ? p[2] : p[0], m = clamp(along, st.a, st.b), d = Math.hypot(across - st.c, along - m);
    if (!best || d < best.d) best = { st, m, d };
  }
  if (best.d <= 90) {
    const { st, m } = best, dir = m - st.a > st.b - m ? 1 : -1, from = dir > 0 ? st.a : st.b, x = st.axis === 'x';
    return { ox: x ? from : st.c, oz: x ? st.c : from, ux: x ? dir : 0, uz: x ? 0 : dir, len: st.b - st.a, at: (m - from) * dir, y: 0.02, street: true };
  }
  // nowhere near a street: across the way you are looking, a little way in front
  const fx = Math.sin(heading), fz = Math.cos(heading), ux = -fz, uz = fx, len = 140;
  return { ox: p[0] + fx * 11 - ux * len / 2, oz: p[2] + fz * 11 - uz * len / 2, ux, uz, len, at: len / 2, y: p[1], street: false };
}

defineChaos({
  id: 'parade', title: 'Parade!', sub: 'Stand on the kerb like everybody else. Or do not', secs: SECS, button: 'Start the parade',
  where: ['city'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const herds = {}; for (const k in MAKE) herds[k] = c.herd(k, MAKE[k], COUNT[k], { hip: 0.86, double: k === 'doughnut', crease: 40 });
    const bits = c.herd('bits', paper, CONFETTI, { double: true });
    if (!e.r) {
      e.r = route(p, c.heading); e.head = e.r.at - 6 * SPEED; e.cool = 0; e.tune = 0; e.bar = 0; e.cheer = 3;
      e.y = LINE.map(() => e.r.y); e.bits = Array.from({ length: CONFETTI }, () => ({ s: c.rand() * LENGTH, l: (c.rand() - 0.5) * 12, y: c.rand() * 14, v: 0.8 + c.rand(), w: c.rand() * TAU }));
      c.toast(e.r.street ? 'A parade is coming down the street' : 'A parade. Out here', 'flag'); c.sound('cheer', { big: true });
    }
    const R = e.r, yaw = Math.atan2(R.ux, R.uz), sx = R.uz, sz = -R.ux;                 // (sx, sz): to the marchers' left
    e.head += SPEED * dt; e.cool -= dt;
    const at = (s, l) => { const d = e.head - s; return [R.ox + R.ux * d + sx * l, R.oz + R.uz * d + sz * l, d]; };
    const n = Object.fromEntries(Object.keys(MAKE).map((k) => [k, 0]));
    const live = sk.mode !== 'bail' && !sk.foot?.horse && e.cool <= 0;
    let near = 1e9;
    LINE.forEach((q, i) => {
      const [x, z, d] = at(q.s, q.l); if (d < 0 || d > R.len) return;
      if (!R.street && !q.air) { const y = floorAt(c, x, z); if (y !== null) e.y[i] += (y - e.y[i]) * Math.min(1, dt * 8); }
      const ground = R.street ? R.y : e.y[i];
      const dx = p[0] - x, dz = p[2] - z; near = Math.min(near, Math.hypot(dx, dz));
      let y = ground, roll = 0, pitch = 0, spin = yaw;
      if (q.air) {
        q.wob = Math.max(0, (q.wob || 0) - dt);
        y = ground + BALLOON_AT + Math.sin(e.t * 1.3 + i) * 0.35 + Math.sin(q.wob * 18) * q.wob * 0.9; roll = Math.sin(e.t * 0.9 + i) * 0.05 + Math.sin(q.wob * 14) * q.wob * 0.25; pitch = Math.sin(e.t * 0.7 + i * 2) * 0.04;
        const dy = p[1] + 0.9 - y, dist = Math.hypot(dx, dy, dz);
        if (live && dist < q.r + 0.7) {                                                     // off the balloon and away
          const k = 9 / Math.max(dist, 0.5); sk.v[0] = dx * k + R.ux * SPEED; sk.v[2] = dz * k + R.uz * SPEED;
          const up = Math.max(8, Math.abs(sk.v[1]) * 0.8); if (!hop(sk, up)) sk.v[1] = up; sk.v[1] = dy < -1.2 ? -3 : up;
          c.sound('boing', { speed: 6 }); e.cool = 0.5; q.wob = 1.1;
        }
      } else if (q.box) {
        const [hw, hl, high] = q.box, along = dx * R.ux + dz * R.uz, side = dx * sx + dz * sz, up = p[1] - ground;
        if (live && Math.abs(along) < hl && Math.abs(side) < hw + 0.2 && up < high + 0.6 && up > -1) {
          if (sk.v[1] < -1 && up > high * 0.45) { hop(sk, 8.5); c.sound('boing', { speed: 14 }); c.toast('Off the float!', 'up'); e.cool = 0.6; }
          else if (Math.hypot(sk.v[0] - R.ux * SPEED, sk.v[2] - R.uz * SPEED) > 7 && fair(sk)) { slam(sk, x, z, 6, 5, 'parade', 11); c.sound('bonk', { kind: 'train' }); e.cool = 2; }
          else { const out = side >= 0 ? 1 : -1; sk.v[0] = sx * out * 4 + R.ux * SPEED; sk.v[2] = sz * out * 4 + R.uz * SPEED; hop(sk, 3); e.cool = 0.4; }
        }
      } else {
        const beat = e.t * 7.2 + (q.kind === 'walk' ? i : 0);
        y = ground + (q.kind === 'dance' ? Math.abs(Math.sin(beat * 0.5 + i)) * 0.22 : Math.abs(Math.sin(beat * 0.5)) * 0.04) + (q.jump > 0 ? Math.sin(q.jump * Math.PI) * 0.9 : 0);
        if (q.kind === 'dance') spin = yaw + Math.sin(e.t * 2.2 + i) * 0.9;
        q.jump = Math.max(0, (q.jump || 0) - dt * 1.8);
        if (live && dx * dx + dz * dz < 0.62 && p[1] - ground < 1.9 && p[1] - ground > -1 && fair(sk)) {
          const hard = Math.hypot(sk.v[0] - R.ux * SPEED, sk.v[2] - R.uz * SPEED);
          if (hard > 6) { slam(sk, x, z, 5, 5, 'parade', 10); c.sound('crash', { speed: hard }); e.cool = 2; q.jump = 1; } else { q.jump = 1; c.sound('boing', { speed: 4 }); e.cool = 0.5; }
        }
      }
      herds[q.kind].set(n[q.kind]++, x, y, z, spin, { scale: q.scale || 1, roll, pitch, tint: q.tint, phase: q.kind === 'walk' ? i : 0, rate: 7.2, amp: q.air || q.box ? 0 : q.kind === 'dance' ? 0.5 : 0.8 });
    });
    for (const k in MAKE) herds[k].flush(n[k]);
    // cars wait at either end of it
    const T = c.game?.life?.traffic;
    if (T) { const a = clamp(e.head + 8, 0, R.len), b = clamp(e.head - LENGTH - 4, 0, R.len); T.halt = R.street && a > b ? { ax: R.ox + R.ux * a, az: R.oz + R.uz * a, bx: R.ox + R.ux * b, bz: R.oz + R.uz * b, r: 7 } : null; }
    // paper in the air
    let m = 0;
    for (const q of e.bits) {
      q.y -= q.v * dt; if (q.y < 0) { q.y += 14; q.s = c.rand() * LENGTH; q.l = (c.rand() - 0.5) * 12; }
      const [x, z, d] = at(q.s, q.l + Math.sin(e.t * 2 + q.w) * 0.5); if (d < 0 || d > R.len) continue;
      bits.set(m++, x, R.y + q.y, z, q.w, { roll: Math.sin(e.t * 5 + q.w), pitch: Math.cos(e.t * 4 + q.w), tint: BITS[m % BITS.length], phase: q.w, rate: 6 });
    }
    bits.flush(m);
    const loud = clamp(1 - (near - 10) / 70, 0, 1);
    if ((e.tune -= dt) <= 0) { e.tune = 2; if (loud > 0.03) c.sound('march', { bar: e.bar, near: loud }); e.bar++; }
    if ((e.cheer -= dt) <= 0) { e.cheer = 4 + c.rand() * 4; if (loud > 0.3) c.sound('cheer'); }
    if (e.head - LENGTH > R.len) e.done = true;
  },
  end(c) { const T = c.game?.life?.traffic; if (T) T.halt = null; },
});
