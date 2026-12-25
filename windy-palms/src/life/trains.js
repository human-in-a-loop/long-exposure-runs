// The elevated railway: two four-car trains, one each way round the loop, that ease into every station. They are shy: whoever skates on their
// track is followed at a polite distance, and whoever skates at them makes them back away.
import { EL } from '../world/layout.js';
import { rng, TAU } from '../core/math.js';
import { Shape, shapeMaterial, Batch, LAMP, GLASS, CHROME, DARK } from './shape.js';
import { ink, inkWidth } from './letters.js';

const CARS = 4, LEN = 10.4, GAP = 0.8, PITCH = LEN + GAP, BOGIE = 3.3, HALF = 120, R = 17, STRAIGHT = 2 * (HALF - R);
const CRUISE = 13, CORNER = 9, DWELL = 8, SOFT = 1.15, HARD = 4.2, SIGHT = 62, FLEE = -11;      // metres and seconds; HARD is for skaters on the line
const CREAM = 0xf8efdc, MANGO = [0xf8a92c, 0xd9367c], GRAPE = [0x5f45a0, 0x49d3bd];         // body and wave of the two trains

const X = 1.312;                                          // just proud of the side walls
/** One car: a painted wave from end to end, portholes instead of windows and one enormous round one to drive through. */
function car() {
  const s = new Shape(), W = 1.3, L = LEN / 2, Y = 0.62, WAVE = { slot: 2, gloss: 0.6 }, RIM = { c: CREAM, gloss: 0.6 }, side = (d, x, pts) => { const p = pts.map(([z, y]) => [d * x, y, z]); s.poly(d > 0 ? p : p.reverse()); }, rect = (z0, y0, z1, y1) => [[z1, y0], [z0, y0], [z0, y1], [z1, y1]], disc = (z, y, r, n) => Array.from({ length: n }, (_, i) => { const a = TAU * (i + 0.5) / n; return [z - r * Math.cos(a), y + r * Math.sin(a)]; });
  s.with({ slot: 1, gloss: 0.62 }, () => s.body([[-L, 1.16, Y + 0.06, 3.3, 1.06], [-L + 0.12, W, Y, 3.42, 1.2], [L - 0.12, W, Y, 3.42, 1.2], [L, 1.16, Y + 0.06, 3.3, 1.06]], { r: 0.42, rb: 0.08, k: 3 }));
  s.with(WAVE, () => { for (const d of [1, -1]) { const n = 14, z = (i) => -L + 0.13 + (LEN - 0.26) * i / n, lo = (i) => 0.86 + 0.13 * Math.sin(i * TAU / 7 + 0.6), hi = (i) => 1.42 + 0.2 * Math.sin(i * TAU / 7); for (let i = 0; i < n; i++) side(d, X, [[z(i + 1), lo(i + 1)], [z(i), lo(i)], [z(i), hi(i)], [z(i + 1), hi(i + 1)]]); side(d, X, rect(-L + 0.14, 2.9, L - 0.14, 2.99)); } s.body([[-L + 0.8, 0.7, 3.38, 3.6], [-1.4, 0.7, 3.38, 3.6]], { r: 0.09 }); s.body([[1.4, 0.7, 3.38, 3.6], [L - 0.8, 0.7, 3.38, 3.6]], { r: 0.09 }); });
  for (const d of [1, -1]) {
    s.with(RIM, () => { for (const z of [-2.72, 2.72]) side(d, X + 0.013, [[z + 0.7, 0.7], [z - 0.7, 0.7], [z - 0.7, 2.44], [z - 0.44, 2.76], [z + 0.44, 2.76], [z + 0.7, 2.44]]); for (const z of [-4.3, -1.15, 0, 1.15, 4.3]) side(d, X + 0.013, disc(z, 2.2, 0.51, 10)); });
    s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (const z of [-4.3, -1.15, 0, 1.15, 4.3]) side(d, X + 0.026, disc(z, 2.2, 0.42, 10)); for (const z of [-2.72, 2.72]) for (const h of [-0.31, 0.31]) side(d, X + 0.026, [[z + h + 0.26, 0.86], [z + h - 0.26, 0.86], [z + h - 0.26, h > 0 ? 2.62 : 2.42], [z + h + 0.26, h > 0 ? 2.42 : 2.62]]); });
  }
  // the cab is at the nose only: the last car of a train is drawn back to front, with its lamps turned red
  const eye = (y, r, z, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(TAU * i / n), y + r * Math.sin(TAU * i / n), z]), pane = { ...GLASS, lamp: LAMP.WINDOW }; s.with(RIM, () => s.poly(eye(2.24, 0.86, L + 0.01, 14))); s.with(pane, () => s.poly(eye(2.24, 0.74, L + 0.022, 14)));
  s.with(DARK, () => s.poly([[-0.56, 1.0, L + 0.012], [0.56, 1.0, L + 0.012], [0.56, 1.3, L + 0.012], [-0.56, 1.3, L + 0.012]])); s.with({ c: 0xffc24a, lamp: LAMP.ALWAYS }, () => ink('LOOPY', (a, b, c, d) => { const q = (u) => (u - inkWidth('LOOPY') / 2) * 0.031, y = (v) => 1.26 - v * 0.031; s.poly([[q(a), y(d), L + 0.024], [q(b), y(d), L + 0.024], [q(b), y(c), L + 0.024], [q(a), y(c), L + 0.024]]); }));
  s.with({ c: 0xfff1d2, lamp: LAMP.HEAD }, () => { for (const x of [-0.84, 0.84]) s.at(x, 1.12, L, () => s.ball(0.12, 0.2, 0.06, 7, 4)); }); s.with(pane, () => s.poly(eye(2.1, 0.4, -L - 0.012, 8).reverse())); s.with(DARK, () => { for (const e of [1, -1]) s.box(-0.12, 0.5, e * (L + 0.11) - 0.31, 0.12, 0.66, e * (L + 0.11) + 0.31); });
  s.with(DARK, () => { for (const z of [-BOGIE, BOGIE]) { s.box(-1.0, 0.24, z - 1.15, 1.0, 0.62, z + 1.15); } s.box(-0.9, 0.36, -1.6, 0.9, 0.62, 1.6); }); s.with({ ...CHROME, c: 0x6b6870 }, () => { for (const z of [-BOGIE - 0.7, -BOGIE + 0.7, BOGIE - 0.7, BOGIE + 0.7]) for (const x of [-0.75, 0.75]) s.at(x, 0.36, z, { roll: -Math.PI / 2 }, () => s.cyl(-0.07, 0.07, 0.36, 0.36, 9)); });
  return s;
}
const VBODY = /* glsl */`if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
if (part.z > 4.5 && part.z < 5.5) { vEmit = vec3(1., .74, .42) * uNight * (.62 + .2 * sin(position.z * 2.3 + iLit.y)) * iLit.x; vGloss = mix(vGloss, .5, uNight); } else if (part.z > 5.5) vEmit = vDye.rgb * mix(.4, 1.8, uNight); else if (part.z > .5) { if (iLit.w > .5) vDye.rgb = vec3(.75, .02, .015); vEmit = vDye.rgb * mix(.2, iLit.w > .5 ? 1.2 : 2.4, uNight) * max(iLit.z, iLit.w); }
transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz;`;

/** Rounded square of the loop at a sideways offset, walked clockwise as EL.pts are listed: sets _q = [x, z, heading]. */
export function loopPoint(s, off, L = loopLength(off)) {
  s = ((s % L) + L) % L; const r = R + off, arc = r * Math.PI / 2, side = arc + STRAIGHT, k = Math.min(3, Math.floor(s / side)); s -= k * side; const a0 = k * Math.PI / 2;
  // corner k is centred on (+,+), (-,+), (-,-), (+,-); after it comes a straight
  const cx = (k === 0 || k === 3 ? 1 : -1) * (HALF - R), cz = (k < 2 ? 1 : -1) * (HALF - R), a = a0 + Math.min(s, arc) / r, t = Math.max(0, s - arc), tx = -Math.sin(a), tz = Math.cos(a); _q[0] = cx + Math.cos(a) * r + tx * t; _q[1] = cz + Math.sin(a) * r + tz * t; _q[2] = Math.atan2(tx, tz); return _q;
}
export const loopLength = (off) => 4 * STRAIGHT + TAU * (R + off);
/** The other way round: how far along the loop is (x, z), and how far to the side of this track? Sets _at = [s, sideways]. */
export function loopAt(x, z, off) {
  const C = HALF - R, r = R + off, side = r * Math.PI / 2 + STRAIGHT, k = Math.abs(x) > C && Math.abs(z) > C ? (x > 0 ? (z > 0 ? 0 : 3) : z > 0 ? 1 : 2) : Math.abs(z) > Math.abs(x) ? (z > 0 ? 0 : 2) : x < 0 ? 1 : 3, c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), u = x * c + z * s - C, w = z * c - x * s - C;      // turned so that every quarter looks like the first
  if (u > 0 && w > 0) { _at[0] = k * side + Math.atan2(w, u) * r; _at[1] = Math.hypot(u, w) - r; } else { _at[0] = k * side + r * Math.PI / 2 - u; _at[1] = w - r; } return _at;
}
const _q = [0, 0, 0], _at = [0, 0];

export class Trains {
  constructor() {
    this.r = rng(5); this.events = null;
    this.batch = new Batch(car().geometry(), shapeMaterial({ name: 'train', head: 'in vec4 iPos, iLit, iC1, iC2;', body: VBODY }), CARS * 2, { iPos: [4, 'f32'], iLit: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] });
    this.trains = [[EL.tracks[0], 1, ...MANGO], [EL.tracks[1], -1, ...GRAPE]].map(([off, dir, a, b], i) => {
      const L = loopLength(off), stops = EL.stations.map((st) => { let best = 0, bd = 1e9; for (let s = 0; s < L; s += 0.5) { loopPoint(s, off, L); const d = Math.hypot(_q[0] - st.x, _q[1] - st.z); if (d < bd) { bd = d; best = s; } } return best; });
      // start just short of the second station so there is something to see soon
      return { i, off, dir, L, stops, s: stops[i] - dir * (60 + 160 * i), v: 6, wait: 0, stop: -1, skip: -1, spark: 4, held: false, toot: 0, mercy: 4, cars: Array.from({ length: CARS }, (_, k) => ({ x: 0, y: EL.y, z: 0, yaw: 0, vx: 0, vz: 0, box: { x: 0, y: EL.y + 1.95, z: 0, hx: 1.3, hy: 1.7, hz: LEN / 2, yaw: 0, vx: 0, vz: 0, kind: 'train', ref: null, horn: 0 } })), c1: a, c2: b };
    });
    for (const t of this.trains) { for (const c of t.cars) c.box.ref = t; this._pose(t); }
    const D = this.batch.data; for (const t of this.trains) for (let k = 0; k < CARS; k++) { const i = (t.i * CARS + k) * 4, put = (a, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; }; put(D.iC1, t.c1); put(D.iC2, t.c2); D.iLit[i] = 1; D.iLit[i + 1] = t.i * 9 + k * 4; D.iLit[i + 2] = k === 0 ? 1 : 0; D.iLit[i + 3] = k === CARS - 1 ? 1 : 0; }
  }
  /** Metres still to run to a stop, in the direction of travel. */
  _ahead(t, stop) { const d = (stop - t.s) * t.dir; return ((d % t.L) + t.L) % t.L; }
  _pose(t) {
    for (let k = 0; k < CARS; k++) {
      const c = t.cars[k], s = t.s + t.dir * ((CARS - 1) / 2 - k) * PITCH; loopPoint(s + t.dir * BOGIE, t.off, t.L); const x = _q[0], z = _q[1]; loopPoint(s - t.dir * BOGIE, t.off, t.L);
      c.yaw = Math.atan2(x - _q[0], z - _q[1]); c.x = (x + _q[0]) / 2; c.z = (z + _q[1]) / 2; c.vx = Math.sin(c.yaw) * t.v; c.vz = Math.cos(c.yaw) * t.v; const b = c.box; b.x = c.x; b.z = c.z; b.yaw = c.yaw; b.vx = c.vx; b.vz = c.vz;
    }
  }
  /** The speed that keeps this train clear of a skater on its rails, backwards if they are coming at it; far more than it ever goes when nobody is there.
   *  Whoever lies under the nose gets a few seconds to get up, then it carries on, or it would stand on the spot where they get up for ever. */
  _mind(t, sk, dt) {
    const p = sk.p, off = Math.abs(p[1] - EL.y) > 2.4; if (!off) loopAt(p[0], p[2], t.off); if (off || Math.abs(_at[1]) > (p[1] < EL.y ? 2.6 : 1.75)) { t.mercy = 4; return 99; }      // a platform is higher than the track bed, and standing on it is fine
    const nose = (CARS * PITCH - GAP) / 2, d = ((((_at[0] - t.s) * t.dir + t.L / 2) % t.L) + t.L) % t.L - t.L / 2 - nose; if (d < 0 && d > -2 * nose - 1) return (t.mercy -= dt) > 0 ? 0 : 99; t.mercy = 4; if (d < 0 || d > SIGHT) return 99;
    loopPoint(_at[0], t.off, t.L); const on = sk.mode === 'bail' ? 0 : (sk.v[0] * Math.sin(_q[2]) + sk.v[2] * Math.cos(_q[2])) * t.dir, come = Math.max(0, -on), v = Math.sqrt(2 * HARD * 0.8 * Math.max(0, d - 5 - come * Math.max(0, t.v) / HARD)) + Math.max(0, on) * 0.9;
    if (come > 1) return d < 7 + come * come / 8 ? Math.max(FLEE, -come - Math.max(0, 6 - d)) : come > 3 ? 0 : Math.min(v, Math.max(0, t.v)); return d < 4.5 ? (d - 4.5) * 1.2 : v;
  }
  update(dt, night, particles, sk) {
    const p = sk.p; for (const t of this.trains) {
      const mind = this._mind(t, sk, dt); t.held = mind < 20 && mind < t.v + 1.5; t.toot = Math.max(0, t.toot - dt); const horn = t.cars[0].box; horn.horn = Math.max(0, horn.horn - dt); if (t.held && t.toot <= 0 && t.wait <= 0) { t.toot = 3.2; horn.horn = 0.5; if (this.events) this.events('honk', t.cars[0]); }
      if (t.wait > 0 && mind < -0.5) { t.wait = 0; t.skip = t.stop; }
      if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait <= 0) { t.skip = t.stop; if (this.events) this.events('trainGo', t.cars[1]); } } else {
        let d = 1e9, n = -1; for (let i = 0; i < t.stops.length; i++) { const q = this._ahead(t, t.stops[i]); if (i === t.skip) { if (q > 40 && q < t.L - 40) t.skip = -1; continue; } if (q < d) { d = q; n = i; } }
        let want = CRUISE; for (const c of [t.cars[0], t.cars[CARS - 1]]) if (Math.abs(c.x) > HALF - R - 6 && Math.abs(c.z) > HALF - R - 6) want = CORNER;
        const brake = Math.sqrt(2 * SOFT * Math.max(0, d)); t.v = Math.min(t.v + 0.9 * dt, brake + 0.04); if (t.v > want) t.v = Math.max(want, t.v - 1.1 * dt); if (t.v > mind) t.v = Math.max(mind, t.v - (HARD + 0.9) * dt); else if (t.v < 0) t.v = Math.min(0, mind, t.v + HARD * dt); const step = Math.min(t.v * dt, d); t.s += t.dir * step;
        if (d - step < 0.002) { t.stop = n; t.wait = DWELL; t.v = 0; if (this.events) this.events('trainStop', t.cars[1]); }
      }
      this._pose(t);
      if (night > 0.5 && particles && t.v > 5 && (t.spark -= dt) < 0) { t.spark = 2.5 + this.r() * 6; t.flash = 0.12; const c = t.cars[Math.floor(this.r() * CARS)]; _s[0] = c.x + Math.cos(c.yaw) * 1.1; _s[1] = EL.y + 0.2; _s[2] = c.z - Math.sin(c.yaw) * 1.1; t.sx = _s[0]; t.sz = _s[2]; if ((c.x - p[0]) ** 2 + (c.z - p[2]) ** 2 < 150 * 150) { _v[0] = c.vx * 0.4; _v[1] = 0.5; _v[2] = c.vz * 0.4; particles.burst('spark', _s, _v, 12, SPARK); } }
      t.flash = Math.max(0, (t.flash || 0) - dt);
    }
  }
  /** Write the instances; seen(x, z, r) hides cars behind the camera. */
  draw(seen) {
    const D = this.batch.data; let any = false; for (const t of this.trains) for (let k = 0; k < CARS; k++) { const c = t.cars[k], i = (t.i * CARS + k) * 4; D.iPos[i] = c.x; D.iPos[i + 1] = c.y; D.iPos[i + 2] = c.z; D.iPos[i + 3] = k === CARS - 1 ? c.yaw + Math.PI : c.yaw; if (!any && seen(c.x, c.z, 7)) any = true; }
    this.batch.flush(any ? CARS * 2 : 0);
  }
}
const _s = [0, 0, 0], _v = [0, 0, 0], SPARK = { spread: 2.4, up: 2.2, size: 1.6, color: 0xbfe4ff };
export const CAR_LEN = LEN;
