// The elevated railway: two four-car trains, one each way round the loop, that ease into every station.
import { EL } from '../world/layout.js';
import { rng, TAU } from '../core/math.js';
import { Shape, shapeMaterial, Batch, LAMP, GLASS, CHROME, DARK } from './shape.js';

const CARS = 4, LEN = 10.4, GAP = 0.8, PITCH = LEN + GAP, BOGIE = 3.3, HALF = 120, R = 17, STRAIGHT = 2 * (HALF - R);
const CRUISE = 13, CORNER = 9, DWELL = 8, SOFT = 1.15;
const TEAL = 0x18b0a6, CORAL = 0xf0785c, CREAM = 0xf8efdc;

function car() {
  const s = new Shape(), W = 1.3, L = LEN / 2, Y = 0.62, X = W + 0.012, side = (d, x, pts) => { const p = pts.map(([z, y]) => [d * x, y, z]); s.poly(d > 0 ? p : p.reverse()); }, rect = (z0, y0, z1, y1) => [[z1, y0], [z0, y0], [z0, y1], [z1, y1]];
  s.with({ slot: 1, gloss: 0.62 }, () => s.body([[-L, 1.16, Y + 0.06, 3.3, 1.06], [-L + 0.12, W, Y, 3.42, 1.2], [L - 0.12, W, Y, 3.42, 1.2], [L, 1.16, Y + 0.06, 3.3, 1.06]], { r: 0.42, rb: 0.08, k: 3 }));
  s.with({ c: CREAM, gloss: 0.5 }, () => { for (const d of [1, -1]) side(d, X - 0.004, rect(-L + 0.14, 1.56, L - 0.14, 2.84)); });
  s.with({ slot: 2, gloss: 0.62 }, () => { for (const d of [1, -1]) { side(d, X, rect(-L + 0.14, 1.1, L - 0.14, 1.32)); side(d, X, rect(-L + 0.14, 2.92, L - 0.14, 3.0)); } s.body([[-L + 0.8, 0.7, 3.38, 3.6], [-1.4, 0.7, 3.38, 3.6]], { r: 0.09 }); s.body([[1.4, 0.7, 3.38, 3.6], [L - 0.8, 0.7, 3.38, 3.6]], { r: 0.09 }); });
  s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (const d of [1, -1]) { for (const z of [-4.3, -1.05, 1.05, 4.3]) side(d, X + 0.004, rect(z - (Math.abs(z) > 4 ? 0.44 : 0.9), 1.78, z + (Math.abs(z) > 4 ? 0.44 : 0.9), 2.62)); for (const z of [-2.72, 2.72]) for (const h of [-0.35, 0.35]) side(d, X + 0.006, rect(z + h - 0.3, 1.5, z + h + 0.3, 2.66)); } });
  s.with({ slot: 2, gloss: 0.5 }, () => { for (const d of [1, -1]) for (const z of [-2.72, 2.72]) side(d, X + 0.002, rect(z - 0.74, 0.7, z + 0.74, 2.8)); });
  for (const e of [1, -1]) s.at(0, 0, 0, { yaw: e > 0 ? 0 : Math.PI }, () => {              // both ends look like a cab
    s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (const x of [-0.6, 0.6]) s.poly([[x + 0.38, 1.8, L + 0.012], [x + 0.36, 2.66, L + 0.012], [x - 0.36, 2.66, L + 0.012], [x - 0.38, 1.8, L + 0.012]]); }); s.with({ slot: 2, gloss: 0.6 }, () => s.poly([[1.02, 1.1, L + 0.012], [1.02, 1.4, L + 0.012], [-1.02, 1.4, L + 0.012], [-1.02, 1.1, L + 0.012]]));
    s.with({ c: 0xffc24a, lamp: LAMP.ALWAYS }, () => s.at(0, 2.98, L + 0.02, () => s.cyl(-0.02, 0.16, 0.2, 0.2, 8))); s.with({ c: e > 0 ? 0xfff1d2 : 0xe02a22, lamp: e > 0 ? LAMP.HEAD : LAMP.TAIL }, () => { for (const x of [-0.78, 0.78]) s.at(x, 0.98, L, () => s.ball(0.13, 0.13, 0.06, 7, 4)); }); s.with(DARK, () => s.box(-0.12, 0.5, L - 0.2, 0.12, 0.66, L + 0.42));
  });
  s.with(DARK, () => { for (const z of [-BOGIE, BOGIE]) { s.box(-1.0, 0.24, z - 1.15, 1.0, 0.62, z + 1.15); } s.box(-0.9, 0.36, -1.6, 0.9, 0.62, 1.6); }); s.with({ ...CHROME, c: 0x6b6870 }, () => { for (const z of [-BOGIE - 0.7, -BOGIE + 0.7, BOGIE - 0.7, BOGIE + 0.7]) for (const x of [-0.75, 0.75]) s.at(x, 0.36, z, { roll: -Math.PI / 2 }, () => s.cyl(-0.07, 0.07, 0.36, 0.36, 9)); });
  return s;
}
const VBODY = /* glsl */`if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
if (part.z > 4.5 && part.z < 5.5) { vEmit = vec3(1., .74, .42) * uNight * (.62 + .2 * sin(position.z * 2.3 + iLit.y)) * iLit.x; vGloss = mix(vGloss, .5, uNight); } else if (part.z > 5.5) vEmit = vDye.rgb * mix(.4, 1.8, uNight); else if (part.z > .5) vEmit = vDye.rgb * mix(.2, part.z < 1.5 ? 2.4 : 1.2, uNight) * (part.z < 1.5 ? iLit.z : iLit.w);
transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz;`;

/** Rounded square of the loop at a sideways offset, walked clockwise as EL.pts are listed: sets _q = [x, z, heading]. */
export function loopPoint(s, off, L = loopLength(off)) {
  s = ((s % L) + L) % L; const r = R + off, arc = r * Math.PI / 2, side = arc + STRAIGHT, k = Math.min(3, Math.floor(s / side)); s -= k * side; const a0 = k * Math.PI / 2;
  // corner k is centred on (+,+), (-,+), (-,-), (+,-); after it comes a straight
  const cx = (k === 0 || k === 3 ? 1 : -1) * (HALF - R), cz = (k < 2 ? 1 : -1) * (HALF - R), a = a0 + Math.min(s, arc) / r, t = Math.max(0, s - arc), tx = -Math.sin(a), tz = Math.cos(a); _q[0] = cx + Math.cos(a) * r + tx * t; _q[1] = cz + Math.sin(a) * r + tz * t; _q[2] = Math.atan2(tx, tz); return _q;
}
export const loopLength = (off) => 4 * STRAIGHT + TAU * (R + off);
const _q = [0, 0, 0];

export class Trains {
  constructor() {
    this.r = rng(5); this.events = null;
    this.batch = new Batch(car().geometry(), shapeMaterial({ name: 'train', head: 'in vec4 iPos, iLit, iC1, iC2;', body: VBODY }), CARS * 2, { iPos: [4, 'f32'], iLit: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] });
    this.trains = [[EL.tracks[0], 1, TEAL, CORAL], [EL.tracks[1], -1, CORAL, TEAL]].map(([off, dir, a, b], i) => {
      const L = loopLength(off), stops = EL.stations.map((st) => { let best = 0, bd = 1e9; for (let s = 0; s < L; s += 0.5) { loopPoint(s, off, L); const d = Math.hypot(_q[0] - st.x, _q[1] - st.z); if (d < bd) { bd = d; best = s; } } return best; });
      // start just short of the second station so there is something to see soon
      return { i, off, dir, L, stops, s: stops[i] - dir * (60 + 160 * i), v: 6, wait: 0, stop: -1, skip: -1, spark: 4, cars: Array.from({ length: CARS }, (_, k) => ({ x: 0, y: EL.y, z: 0, yaw: 0, vx: 0, vz: 0, box: { x: 0, y: EL.y + 1.95, z: 0, hx: 1.3, hy: 1.7, hz: LEN / 2, yaw: 0, vx: 0, vz: 0, kind: 'train', ref: null, horn: 0 } })), c1: a, c2: b };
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
  update(dt, night, particles, p) {
    for (const t of this.trains) {
      if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait <= 0) { t.skip = t.stop; if (this.events) this.events('trainGo', t.cars[1]); } } else {
        let d = 1e9, n = -1; for (let i = 0; i < t.stops.length; i++) { const q = this._ahead(t, t.stops[i]); if (i === t.skip) { if (q > 40 && q < t.L - 40) t.skip = -1; continue; } if (q < d) { d = q; n = i; } }
        let want = CRUISE; for (const c of [t.cars[0], t.cars[CARS - 1]]) if (Math.abs(c.x) > HALF - R - 6 && Math.abs(c.z) > HALF - R - 6) want = CORNER;
        const brake = Math.sqrt(2 * SOFT * Math.max(0, d)); t.v = Math.min(t.v + 0.9 * dt, brake + 0.04); if (t.v > want) t.v = Math.max(want, t.v - 1.1 * dt); const step = Math.min(t.v * dt, d); t.s += t.dir * step;
        if (d - step < 0.002) { t.stop = n; t.wait = DWELL; t.v = 0; if (this.events) this.events('trainStop', t.cars[1]); }
      }
      this._pose(t);
      if (night > 0.5 && particles && t.v > 5 && (t.spark -= dt) < 0) { t.spark = 2.5 + this.r() * 6; t.flash = 0.12; const c = t.cars[Math.floor(this.r() * CARS)]; _s[0] = c.x + Math.cos(c.yaw) * 1.1; _s[1] = EL.y + 0.2; _s[2] = c.z - Math.sin(c.yaw) * 1.1; t.sx = _s[0]; t.sz = _s[2]; if ((c.x - p[0]) ** 2 + (c.z - p[2]) ** 2 < 150 * 150) { _v[0] = c.vx * 0.4; _v[1] = 0.5; _v[2] = c.vz * 0.4; particles.burst('spark', _s, _v, 12, SPARK); } }
      t.flash = Math.max(0, (t.flash || 0) - dt);
    }
  }
  /** Write the instances; seen(x, z, r) hides cars behind the camera. */
  draw(seen) {
    const D = this.batch.data; let any = false; for (const t of this.trains) for (let k = 0; k < CARS; k++) { const c = t.cars[k], i = (t.i * CARS + k) * 4; D.iPos[i] = c.x; D.iPos[i + 1] = c.y; D.iPos[i + 2] = c.z; D.iPos[i + 3] = c.yaw; if (!any && seen(c.x, c.z, 7)) any = true; }
    this.batch.flush(any ? CARS * 2 : 0);
  }
}
const _s = [0, 0, 0], _v = [0, 0, 0], SPARK = { spread: 2.4, up: 2.2, size: 1.6, color: 0xbfe4ff };
export const CAR_LEN = LEN;
