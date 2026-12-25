// The person under the clothes: head and face, neck, hands, shins and shoes.
import { Sculpt, FAB, vec, mixHex } from './sculpt.js';
import { B, SWAP, ARM, PALM, makeRig } from './rig.js';

const { sin, cos, PI, max, min, abs, hypot } = Math;
export const S = (c, m = FAB.CLOTH, f = 0.5) => ({ c, m, f });
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };
export const step = (a, b, x) => ease((x - a) / (b - a));
/** Weights that walk along a list of [position, bone] stops, blending smoothly between neighbours. */
export const chain = (stops) => (s) => { if (s <= stops[0][0]) return [[stops[0][1], 1]]; for (let i = 1; i < stops.length; i++) if (s < stops[i][0]) { const t = ease((s - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])); return [[stops[i - 1][1], 1 - t], [stops[i][1], t]]; } return [[stops.at(-1)[1], 1]]; };

// Skull profile: height, half width, front, back, centre offset; in units of the head's half sizes.
const SKULL = [[-1, 0, 0, 0, 0.3], [-0.97, 0.26, 0.3, 0.14, 0.3], [-0.87, 0.5, 0.54, 0.32, 0.25], [-0.68, 0.72, 0.74, 0.56, 0.15], [-0.42, 0.9, 0.86, 0.78, 0.06], [-0.12, 0.98, 0.91, 0.93, 0], [0.18, 1, 0.95, 1, 0], [0.48, 0.96, 0.93, 1, -0.02], [0.74, 0.79, 0.77, 0.86, -0.04], [0.91, 0.5, 0.51, 0.56, -0.05], [1, 0, 0, 0, -0.05]];

const SHOE = 1.1;

/** Shared state while one character is being built. */
export class Figure {
  constructor(look) {
    this.look = look; this.rig = makeRig(look.body); this.m = new Sculpt(); const j = this.j = this.rig.j, k = this.k = look.body?.head ?? 1;
    this.bulk = look.body?.bulk ?? 1; this.belly = look.body?.belly ?? 0; this.wide = look.body?.sh ?? 1; this.hipW = look.body?.hip ?? 1;
    this.hc = [0, j.head[1] + 0.145 * k, 0.012]; this.hs = [0.108 * k, 0.15 * k, 0.125 * k]; this.skin = S(look.skin, FAB.SKIN, 0.2); this.hairC = S(look.hair, FAB.HAIR, 0.6);
    const J = (n) => j[n][1]; this.trunk = chain([[J('hips') - 0.02, B.hips], [J('spine'), B.spine], [J('chest') + 0.02, B.chest], [J('neck') - 0.02, B.chest], [J('neck') + 0.05, B.neck], [J('head') + 0.03, B.head]]);
    this.armLen = this.rig.upper / this.rig.h; this.foreLen = this.rig.fore / this.rig.h; this.wrist = this.armLen + this.foreLen;
    this.armW = chain([[-0.09, B.chest], [-0.03, B.clavL], [0.045, B.armL], [this.armLen - 0.055, B.armL], [this.armLen + 0.05, B.foreL], [this.wrist - 0.02, B.foreL], [this.wrist + 0.02, B.handL]]);
    this.legW = chain([[-J('hips') - 0.0, B.hips], [-J('thighL') + 0.1, B.thighL], [-J('shinL') - 0.075, B.thighL], [-J('shinL') + 0.075, B.shinL], [-0.1, B.shinL], [-0.06, B.footL]]);
  }
  /** Point along the left arm: s metres from the shoulder, plus offsets towards the palm side and the front. */
  arm(s, n = 0, z = 0) { const a = this.j.armL; return [a[0] + ARM[0] * s + PALM[0] * n, a[1] + ARM[1] * s + PALM[1] * n, a[2] + z]; }
  both(part) { this.m.mirror(part, SWAP); return part; }

  // ------------------------------------------------------------------ head
  /** Surface of the skull at angle th (0 left, quarter turn = front) and height y (-1 chin, 1 crown), pushed out by `off` metres. */
  onHead(th, y, off = 0, o = [0, 0, 0]) {
    const L = SKULL, f = this.look.face || {}, i = max(0, min(L.length - 2, L.findIndex((r) => r[0] > y) - 1)), q = y >= 1 ? L.length - 2 : i, a = L[max(0, q - 1)], b = L[q], c = L[q + 1], d = L[min(L.length - 1, q + 2)], t = max(0, min(1, (y - b[0]) / (c[0] - b[0])));
    const g = (n) => { const m1 = (c[n] - a[n]) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (d[n] - b[n]) / (d[0] - b[0]) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[n] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[n] + (t3 - t2) * m2; };
    const jaw = lerp(f.jaw ?? 1, 1, ease((y + 0.75) / 0.6)), rx = max(0, g(1)) * jaw, s = sin(th), zr = max(0, s > 0 ? g(2) : g(3)), e = 2 / 2.3; let x = Math.sign(cos(th)) * abs(cos(th)) ** e * rx, z = Math.sign(s) * abs(s) ** e * zr + g(4);
    const cheek = Math.exp(-(((y + 0.36) / 0.24) ** 2)) * Math.exp(-(((abs(th - PI / 2) - 0.75) / 0.34) ** 2)) * (f.cheek ?? 0.5); x *= 1 + cheek * 0.1; z *= 1 + cheek * 0.1;
    const X = x * this.hs[0], Y = y * this.hs[1], Z = z * this.hs[2], l = hypot(X, Y * 0.8, Z) || 1; o[0] = this.hc[0] + X + X / l * off; o[1] = this.hc[1] + Y + Y * 0.8 / l * off; o[2] = this.hc[2] + Z + Z / l * off; return o;
  }
  /** Point on the face: x in metres, y in head units. */
  onFace(x, y, off = 0) { let lo = 0, hi = PI / 2; for (let i = 0; i < 14; i++) { const t = (lo + hi) / 2; this.onHead(PI / 2 - t, y, off)[0] < abs(x) ? lo = t : hi = t; } const p = this.onHead(PI / 2 - lo, y, off); if (x < 0) p[0] *= -1; return p; }
  /** A cap of hair or cloth that follows the skull above a hairline. line(th) and top in head units; puff(th, t) in metres. */
  shell({ line, top = 1, puff, rows = 7, seg = 26, c, bone = B.head, skin, paint, under = 0.004 }) {
    const at = (i, j, o) => { const th = j / seg * PI * 2, y0 = line(th); if (i === 0) return this.onHead(th, y0 + 0.02, -under - 0.006, o); const t = (i - 1) / (rows - 2); return this.onHead(th, lerp(y0, top, t ** 0.85), puff(th, t), o); };
    return this.m.grid({ rows, seg, at, skin: skin || (() => [[bone, 1]]), paint: paint || (() => c), uv: (i, j) => [j / seg * 0.6, i / rows * 0.22] });
  }

  head() {
    const { m, k, hc, look } = this, f = look.face || {}, sk = this.skin, H = () => [[B.head, 1]], seg = 22, ys = [-1, -0.96, -0.84, -0.66, -0.45, -0.24, -0.02, 0.2, 0.42, 0.64, 0.83, 0.95, 1], rosy = (x, y, z, c) => mixHex(c, 0xe05040, 0.2 * (f.cheek ?? 0.5) * Math.exp(-(((abs(x) - 0.066 * k) / 0.024) ** 2) - (((y - hc[1] + 0.045 * k) / 0.024) ** 2)));
    const skull = m.loft({ seg, capA: 0, keys: ys.map((y) => { const p = this.onHead(0, y), z = this.onHead(PI / 2, y), b = this.onHead(-PI / 2, y); return { p: [0, p[1], (z[2] + b[2]) / 2], rx: max(0, p[0]), rz: (z[2] - b[2]) / 2, n: 1, c: sk }; }), shape: (o, th, i) => { this.onHead(th, ys[Math.round(i)], 0, o); }, shade: rosy, skin: H });
    const ear = this.both(m.ball({ p: [this.hs[0] * 0.99, hc[1] - 0.02 * k, hc[2] - 0.012 * k], r: [0.014 * k, 0.034 * k, 0.022 * k], seg: 8, rows: 6, c: S(mixHex(look.skin, 0xd8503c, 0.14), FAB.SKIN, 0.2), skin: H })); m.fuse(ear, skull, 0.02); m.fuse(m.parts.at(-1), skull, 0.02);
    const N = { w: 0.021, h: 0.026, l: 0.03, y: -0.27, ...(f.nose || {}) }, np = this.onFace(0, N.y); np[2] += N.l * k * 0.25;
    const nose = m.loft({ seg: 10, fwd: [0, 0, 1], sub: 1, keys: [[-1, 0, 0.55], [-0.8, 0.62, 0.9], [-0.35, 1, 1.1], [0.15, 0.92, 1], [0.8, 0.6, 0.62], [1.7, 0.42, 0.3], [2.4, 0.2, 0.1]].map(([y, w, z]) => ({ p: [0, np[1] + y * N.h * k * 0.7, np[2] - 0.008 * k], rx: w * N.w * k, rz: z * N.l * k, zb: 0.012 * k, n: 1, c: y < -0.2 && f.nose?.red ? S(mixHex(look.skin, 0xd8402e, 0.3), FAB.SKIN, 0.2) : sk })), skin: H }); m.fuse(nose, skull, 0.022); m.fuse(skull, nose, 0);
    if (!f.shades) this._eyes(f);
    this._brows(f); this._mouth(f); if (f.moustache) this._moustache(f); if (f.freckles) for (const [x, y] of [[0.03, -0.24], [0.047, -0.2], [0.04, -0.33], [0.058, -0.3]]) for (const s of [-1, 1]) m.ball({ p: this.onFace(x * k * s, y + s * 0.02, 0), r: [0.0035 * k, 0.0035 * k, 0.0018 * k], seg: 5, rows: 3, c: S(mixHex(look.skin, 0x7a3014, 0.4), FAB.SKIN, 0), skin: H, ao: false });
    const nk = look.neck ?? 0.05; m.loft({ seg: 14, keys: [{ p: [0, this.j.neck[1] - 0.07, -0.012], rx: nk * 1.35, rz: nk * 1.25, c: sk }, { p: [0, this.j.neck[1], -0.006], rx: nk, rz: nk * 1.02 }, { p: [0, this.j.head[1] + 0.045, 0.004], rx: nk * 0.98, rz: nk }], skin: (p) => this.trunk(p[1]) });
    return skull;
  }
  _eyes(f) {
    const { m, k, look } = this, x = 0.044 * k, r = 0.031 * k, c = this.onFace(x, 0.0), z = c[2] - r + 0.0125 * k, y = this.j.lids[1], p = [x, y, z], lidS = S(f.lidC || mixHex(look.skin, 0x5a2a3a, 0.22), FAB.SKIN, 0.1), H = (b) => () => [[b, 1]];
    this.both(m.ball({ p, r: [r, r, r], along: [0, 0, 1], fwd: [0, 1, 0], seg: 14, rows: 7, c: S(0xfbf6ee, FAB.EYE, 0), paint: (i) => (i < 3 ? null : undefined), skin: H(B.head), ao: false }));
    const iris = (d, w, dep, col, dx = 0, dy = 0, seg = 12) => m.ball({ p: [x + dx * k, y + dy * k, z + d * k], r: [w * k, dep * k, w * k], along: [0, 0, 1], fwd: [0, 1, 0], seg, rows: 4, paint: (i) => (i < 2 ? null : undefined), c: S(col, FAB.EYE, 0), skin: H(B.eyes), ao: false });
    const look1 = (dx) => { iris(0.0262, 0.0168, 0.0065, f.eye || 0x4a2c1c); iris(0.0285, 0.0092, 0.0063, 0x15101a); iris(0.0335, 0.0042, 0.0025, 0xffffff, dx, 0.0065, 6); };
    const n0 = m.parts.length; look1(-0.0045); const made = m.parts.slice(n0); made.forEach((q, i) => { const o = m.mirror(q, SWAP); if (i === 2) for (let a = 0; a < o.P.length; a += 3) o.P[a] -= 0.009 * k; });
    const lid = (b, from, to, c2, thick) => { const seg = 7, rows = 8, R = r + thick * k; return m.grid({ rows, seg, open: true, ao: false, at: (i, j, o) => { const lat = (i / (rows - 1) - 0.5) * PI * 0.93, a = lerp(from, to, j / (seg - 1)), rr = j === 0 || j === seg - 1 ? R - 0.0025 * k : R; o[0] = x - sin(lat) * rr; o[1] = y + cos(lat) * sin(a) * rr; o[2] = z + cos(lat) * cos(a) * rr; }, skin: H(b), paint: (i, j) => (f.lash && b === B.lids && j === 0 ? S(0x241820, FAB.HAIR, 0) : c2) }); };
    this.both(lid(B.lids, 0.62, 2.0, lidS, 0.0042)); this.both(lid(B.head, -1.7, -0.78, S(mixHex(look.skin, 0x8a3a3a, 0.14), FAB.SKIN, 0.1), 0.003));
    if (f.lash) this.both(m.tube({ pts: [[x + r * 0.62, y + r * 0.62, z + r * 0.55], [x + r * 1.0, y + r * 0.72, z + r * 0.34], [x + r * 1.22, y + r * 0.98, z + r * 0.16]], r: (t) => 0.0032 * k * (1 - t * 0.7), seg: 5, sub: 1, c: S(0x241820, FAB.HAIR, 0), skin: H(B.lids), ao: false }));
  }
  _brows(f) {
    const b = { tilt: 0.1, arch: 0.05, w: 0.0075, y: 0.3, ...(f.brow || {}) }, k = this.k, col = S(b.c ?? mixHex(this.look.hair, 0x1a1218, 0.25), FAB.HAIR, 0.5);
    for (const s of [-1, 1]) { const up = s === 1 ? b.cock || 0 : 0, pts = [0, 0.35, 0.7, 1].map((t) => this.onFace(s * lerp(0.02, 0.071, t) * k, b.y + up * 0.12 + b.tilt * (t - 0.4) * 1.2 + b.arch * sin(PI * t), 0.002)); this.m.tube({ pts, r: (t) => b.w * k * (0.75 + 0.5 * sin(PI * min(1, t * 1.15))) * (t > 0.95 ? 0.55 : 1), flat: 0.7, seg: 6, c: col, skin: () => [[B.head, 1]], ao: false }); }
  }
  _mouth(f) {
    const { m, k } = this, q = { kind: 'smirk', w: 0.034, y: -0.6, c: 0x7c2f35, ...(f.mouth || {}) }, H = () => [[B.head, 1]], curve = (t, d = 0) => { const u = t * 2 - 1, sm = q.kind === 'smirk' ? 0.07 * u + 0.1 * u * u + (u > 0.6 ? (u - 0.6) * 0.16 : 0) : q.kind === 'pout' ? -0.05 * u * u : 0.16 * u * u; return this.onFace(u * q.w * k, q.y + sm - d, 0.0012); };
    if (q.kind === 'grin') {
      const cols = 11, dep = (t) => 0.02 + 0.19 * (1 - (t * 2 - 1) ** 2) ** 0.7; m.grid({ rows: 4, seg: cols, open: true, ao: false, at: (i, j, o) => { const t = 1 - j / (cols - 1), p = curve(t, dep(t) * i / 3); for (let a = 0; a < 3; a++) o[a] = p[a]; o[2] += 0.001; }, skin: H, paint: (i) => (i < 2 ? S(0xfdf8ee, FAB.EYE, 0) : S(0x7a2230, FAB.SKIN, 0)) });
      const rim = []; for (let i = 0; i <= 6; i++) rim.push(curve(i / 6)); for (let i = 6; i >= 0; i--) rim.push(curve(i / 6, dep(i / 6))); rim.push(rim[0].slice()); m.tube({ pts: rim, r: 0.0036 * k, seg: 5, sub: 1, c: S(q.c, FAB.SKIN, 0), skin: H, ao: false });
    } else {
      m.tube({ pts: [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => curve(t)), r: (t) => 0.0042 * k * (0.55 + 0.75 * sin(PI * t)), seg: 6, sub: 1, c: S(q.c, FAB.SKIN, 0), skin: H, ao: false });
      if (q.lip) m.ball({ p: this.onFace(0.003, q.y - 0.085, -0.002), r: [q.w * 0.62 * k, 0.0085 * k, 0.007 * k], seg: 10, rows: 5, c: S(q.lip, FAB.SKIN, 0.3), skin: H, ao: false });
    }
  }
  _moustache() {
    const { m, k } = this, pts = [[0.0, -0.45], [0.02, -0.455], [0.042, -0.53], [0.06, -0.6], [0.075, -0.56], [0.083, -0.46]].map(([x, y], i) => this.onFace(x * k, y, [0.013, 0.015, 0.011, 0.008, 0.007, 0.007][i] * k)); this.both(m.tube({ pts, r: (t) => k * [0.011, 0.0165, 0.0165, 0.012, 0.0075, 0.003][Math.round(t * 5)], seg: 8, c: this.hairC, skin: () => [[B.head, 1]], ao: false }));
  }

  // ------------------------------------------------------------------ hands, arms and legs
  hands(col = this.skin, size = 1) {
    const { m } = this, w = this.wrist, g = size, H = () => [[B.handL, 1]], fw = chain([[0.078, B.handL], [0.1, B.fingL], [0.12, B.fingL], [0.142, B.tipL]]);
    const palm = m.loft({ seg: 10, sub: 1, keys: [[-0.02, 0.018, 0.024], [0.012, 0.0185, 0.03], [0.045, 0.02, 0.043], [0.078, 0.018, 0.046], [0.096, 0.013, 0.042]].map(([s, a, b]) => ({ p: this.arm(w + s), rx: a * g, rz: b * g, e: 2.7, c: col })), capB: 0.008, skin: (p, i) => (i < 0.6 ? [[B.foreL, 0.4], [B.handL, 0.6]] : [[B.handL, 1]]) });
    const add = (part, k) => { m.fuse(part, palm, k); m.mirror(part, SWAP); };
    for (const [z, l, r] of [[0.0335, 0.07, 0.0128], [0.0115, 0.08, 0.0135], [-0.0115, 0.076, 0.013], [-0.033, 0.062, 0.0118]]) add(m.tube({ pts: [[0.075, 0], [0.098, 0.001], [0.13, 0.004], [0.09 + l, 0.012]].map(([s, n]) => this.arm(w + s, n, z * g * (1 + (s - 0.08) * 1.4))), r: (t) => r * g * (1.02 - t * 0.12), seg: 6, sub: 1, cap: 2, fwd: PALM, c: col, skin: (p) => fw((p[0] - this.arm(w)[0]) * ARM[0] + (p[1] - this.arm(w)[1]) * ARM[1]), ao: false }), 0.012);
    add(m.tube({ pts: [[0.012, 0.004, 0.018], [0.035, 0.01, 0.044], [0.062, 0.016, 0.062], [0.088, 0.017, 0.07]].map(([s, n, z]) => this.arm(w + s, n, z * g)), r: (t) => 0.0158 * g * (1.05 - t * 0.15), seg: 7, sub: 1, cap: 2, fwd: PALM, c: col, skin: H, ao: false }), 0.02);
    m.mirror(palm, SWAP);
  }
  bareArm(from, col = this.skin) {
    const L = this.armLen, W = this.wrist, b = 0.5 + this.bulk * 0.5, a0 = this.arm(0); this.both(this.m.loft({ seg: 11, sub: 2, keys: [[from, 0.048], [L * 0.6, 0.047], [L, 0.041], [L + 0.05, 0.043], [L + 0.12, 0.039], [W - 0.02, 0.028], [W + 0.012, 0.0265]].filter((a, i) => !i || a[0] > from).map(([s, r]) => ({ p: this.arm(s), rx: r * b, rz: r * b * 1.02, c: col })), skin: (p) => this.armW((p[0] - a0[0]) * ARM[0] + (p[1] - a0[1]) * ARM[1]) }));
  }
  /** Bare or socked leg from height y0 down into the shoe. bands: [[height, style], ...] top to bottom. */
  bareLeg(y0, bands) {
    const j = this.j, x = j.shinL[0], K = j.shinL[1], b = 0.5 + this.bulk * 0.5, prof = [[K + 0.3, 0.076], [K + 0.12, 0.063], [K + 0.02, 0.054], [K - 0.05, 0.05], [K - 0.13, 0.054], [K - 0.24, 0.041], [0.13, 0.037], [0.07, 0.04]].filter((a) => a[0] < y0 - 0.02), R = (y) => { let r = prof[0][1]; for (let i = 1; i < prof.length; i++) if (y <= prof[i - 1][0] && y >= prof[i][0]) r = lerp(prof[i - 1][1], prof[i][1], (prof[i - 1][0] - y) / (prof[i - 1][0] - prof[i][0])); return r; };
    const ys = [y0, ...prof.map((a) => a[0])].concat(bands.slice(1).map((q) => q[0])).sort((a, c) => c - a).filter((y, i, a) => !i || a[i - 1] - y > 0.004), st = (y) => { let s = bands[0][1]; for (const q of bands) if (y <= q[0] + 1e-6) s = q[1]; return s; };
    this.both(this.m.loft({ seg: 12, sub: 2, keys: ys.map((y) => { const r = R(y) * b * (st(y) !== bands[0][1] ? 1.06 : 1); return { p: [x, y, y < K && y > 0.16 ? -0.008 : 0], rx: r, rz: r, zb: r * (y < K - 0.05 && y > 0.18 ? 1.22 : 1), c: st(y), hard: bands.slice(1).some((q) => abs(q[0] - y) < 1e-6) }; }), skin: (p) => this.legW(-p[1]) }));
  }
  /** Chunky skate shoe. o: { up, toe, sole, lace, sock, stripe, high } colours */
  shoes(o) {
    const { m } = this, first = m.parts.length, x = this.j.footL[0], up = S(o.up, FAB.RUBBER, 0.35), toe = S(o.toe ?? o.up, FAB.RUBBER, 0.3), sole = S(o.sole ?? 0xf6f1e6, FAB.RUBBER, 0.15), band = S(o.band ?? mixHex(o.sole ?? 0xf6f1e6, 0x26222e, 0.35), FAB.RUBBER, 0.1), lace = S(o.lace ?? 0xf6f1e6, FAB.CLOTH, 0.1), W = (p) => { const t = step(0.09, 0.16, p[2]); return [[B.footL, 1 - t], [B.toeL, t]]; };
    const line = (o3) => { const t = (o3[2] - 0.056) / 0.158, q = x + 0.006 * sin(t * 2.4 + 0.4); o3[0] = q + (o3[0] - x) * (1 - 0.17 * step(0.1, -0.9, t) - 0.06 * step(0.5, 1, t) - 0.07 * Math.exp(-(((t + 0.2) / 0.28) ** 2))); };
    const slab = (y, r, c, hard = true) => ({ p: [x, y, 0.056], rx: 0.0615 * r, rz: 0.158 * r, e: 2.5, c, hard, n: 1 });
    this.both(m.loft({ seg: 18, sub: 1, keys: [{ ...slab(0.0, 0, S(0x4a4048, FAB.RUBBER, 0)), hard: false }, slab(0.0, 0.93, sole), slab(0.007, 1.0, sole, false), slab(0.017, 1.005, band), slab(0.0225, 1.005, sole), slab(0.036, 1.0, sole), slab(0.038, 0.86, sole)], shape: (q) => { line(q); q[1] += 0.022 * step(0.13, 0.216, q[2]) * (1 - q[1] * 6); }, skin: W }));
    const kz = [[-0.088, 0.026, 0.03], [-0.074, 0.044, 0.052], [-0.045, 0.052, 0.07], [0, 0.052, 0.074], [0.035, 0.0535, 0.066], [0.075, 0.0565, 0.05], [0.115, 0.058, 0.039], [0.155, 0.055, 0.033], [0.185, 0.043, 0.026], [0.2, 0.024, 0.017]];
    this.both(m.loft({ seg: 14, sub: 1, fwd: [0, 1, 0], capA: 0.006, capB: 0.006, keys: kz.map(([z, w, h], i) => ({ p: [x, 0.036, z], rx: w, rz: h, zb: 0.014, e: 2.35, c: i >= 7 ? toe : i <= 1 ? toe : up, hard: i === 7 })).filter((q, i) => i !== 3 && i !== 5), shape: (q) => { const y = q[1]; q[1] = 0; line(q); q[1] = y + 0.016 * step(0.14, 0.21, q[2]); }, paint: (i, th) => (o.stripe && i > 2.9 && i < 3.9 && (abs(th - 0.5) < 0.42 || abs(th - PI + 0.5) < 0.42) ? S(o.stripe, FAB.RUBBER, 0.1) : undefined), skin: W }));
    const top = (z) => { let i = 0; while (i < kz.length - 2 && kz[i + 1][0] < z) i++; const t = (z - kz[i][0]) / (kz[i + 1][0] - kz[i][0]); return 0.036 + lerp(kz[i][2], kz[i + 1][2], t); };
    for (const z of [0.045, 0.067, 0.089]) this.both(m.tube({ pts: [[-0.031, -0.0085], [-0.016, 0.0005], [0.0, 0.003], [0.016, 0.0005], [0.031, -0.0085]].map(([a, h]) => [x + 0.004 + a, top(z) + h, z + a * 0.18]), r: 0.0052, seg: 5, sub: 1, cap: 0, fwd: [0, 0, 1], c: lace, skin: () => [[B.footL, 1]], ao: false }));
    const hi = o.high ? 0.035 : 0; this.both(m.loft({ seg: 12, sub: 1, keys: [[0.075, 0.049, 0.052], [0.1, 0.05, 0.055, 1], [0.112 + hi, 0.0505, 0.056], [0.119 + hi, 0.046, 0.05], [0.113 + hi, 0.038, 0.042]].map(([y, a, b]) => ({ p: [x, y, -0.004], rx: a, rz: b, c: S(o.collar ?? mixHex(o.up, 0xffffff, 0.12), FAB.CLOTH, 0.2) })), skin: () => [[B.footL, 1]] }));
    this.both(m.loft({ seg: 8, sub: 1, fwd: [0, 0.5, 1], capB: 0.006, keys: [[0.088, 0.052], [0.112, 0.053], [0.138 + hi, 0.062]].map(([y, z], i) => ({ p: [x + 0.002, y, z], rx: 0.026 - i * 0.001, rz: 0.008, e: 2.8, c: S(o.tongue ?? mixHex(o.up, 0xffffff, 0.12), FAB.CLOTH, 0.2) })), skin: () => [[B.footL, 1]], ao: false }));
    for (const p of m.parts.slice(first)) p.grow([p.map ? -x : x, 0, 0], SHOE);                    // big feet read better from far away
  }
}
export { B, SWAP, vec, mixHex, FAB };
