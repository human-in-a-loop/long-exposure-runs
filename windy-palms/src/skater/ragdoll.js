// Slams. The body becomes seventeen points on strings, starting exactly where the pose was, and the board goes its own way.
import { clamp, clamp01, smooth } from '../core/math.js';
import { B, BONES, ARM, qMul, qRot, qAxis, qSlerp, qAim } from './rig.js';
import { DECK } from './board.js';

const H = 1 / 120, GRAV = 13, NAMES = ['hips', 'thighL', 'thighR', 'neck', 'armL', 'armR', 'skull', 'foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR', 'footL', 'footR', 'ballL', 'ballR'], I = Object.fromEntries(NAMES.map((n, i) => [n, i])), N = NAMES.length;
const RAD = [0.13, 0.1, 0.1, 0.1, 0.085, 0.085, 0.135, 0.06, 0.06, 0.06, 0.06, 0.075, 0.075, 0.075, 0.075, 0.045, 0.045], ARM_R = [-ARM[0], ARM[1], 0], BACK = [0, 0, -1], X0 = [1, 0, 0], Y0 = [0, 1, 0], Z0 = [0, 0, 1], DOWN = [0, -1, 0];
// board: four wheels, two tips and the two edges
const RIG = [[DECK.wx, 0.029, DECK.truck, 0.029], [-DECK.wx, 0.029, DECK.truck, 0.029], [DECK.wx, 0.029, -DECK.truck, 0.029], [-DECK.wx, 0.029, -DECK.truck, 0.029], [0, 0.145, 0.39, 0.02], [0, 0.145, -0.39, 0.02], [0.095, 0.1, 0, 0.02], [-0.095, 0.1, 0, 0.02]];
const _h = {}, _s = {};

export class Ragdoll {
  constructor(world) { this.w = world; this.p = new Float64Array(N * 3); this.o = new Float64Array(N * 3); this.P = new Float64Array(BONES * 3); this.Q = new Float64Array(BONES * 4); this.D = new Float64Array(BONES * 4); this.q = new Float64Array(16); this.t = new Float64Array(24); this.pole = new Float64Array(12); this.b = { p: new Float64Array(24), o: new Float64Array(24), c: [0, 0, 0], q: new Float64Array([0, 0, 0, 1]), v: 0 }; this.on = false; }

  setRig(rig, par) {
    this.rig = rig; this.par = Int8Array.from(par); this.d = new Float64Array(BONES * 3); for (const s of ['L', 'R']) { this.par[B['fore' + s]] = B['arm' + s]; this.par[B['hand' + s]] = B['fore' + s]; this.par[B['shin' + s]] = B['thigh' + s]; this.par[B['foot' + s]] = B['shin' + s]; } for (let b = 1; b < BONES; b++) for (let a = 0; a < 3; a++) this.d[b * 3 + a] = rig.bind[b * 3 + a] - rig.bind[this.par[b] * 3 + a];
    const at = (n) => { if (n === 'skull') return [0, 1, 2].map((a) => rig.bind[B.head * 3 + a] + (a === 1 ? 0.14 * rig.headS * rig.h : 0)); if (n.startsWith('ball')) { const f = B['foot' + n.at(-1)] * 3; return [rig.bind[f], 0.04 * rig.h, 0.13 * rig.h]; } const b = B[n] * 3; return [rig.bind[b], rig.bind[b + 1], rig.bind[b + 2]]; };
    this.rest = NAMES.map(at); const d = (a, b) => Math.hypot(...this.rest[I[a]].map((v, i) => v - this.rest[I[b]][i])), L = this.links = [], fix = (a, b, lo = 1, hi = 1, k = 1) => L.push([I[a], I[b], d(a, b) * lo, d(a, b) * hi, k]), away = (a, b, m) => L.push([I[a], I[b], m * rig.h, 9, 0.6]);
    fix('hips', 'thighL'); fix('hips', 'thighR'); fix('thighL', 'thighR'); fix('neck', 'armL'); fix('neck', 'armR'); fix('armL', 'armR'); fix('hips', 'neck', 0.86, 1); fix('neck', 'skull'); fix('skull', 'armL', 0.82, 1.14, 0.7); fix('skull', 'armR', 0.82, 1.14, 0.7); fix('skull', 'hips', 0.82, 1, 0.7);
    for (const [s, o] of [['L', 'R'], ['R', 'L']]) { fix('arm' + s, 'fore' + s); fix('fore' + s, 'hand' + s); fix('thigh' + s, 'shin' + s); fix('shin' + s, 'foot' + s); fix('foot' + s, 'ball' + s); fix('shin' + s, 'ball' + s, 0.86, 1.1, 0.7); fix('arm' + s, 'thigh' + s, 0.72, 1.06, 0.5); fix('arm' + s, 'thigh' + o, 0.72, 1.06, 0.5); fix('thigh' + s, 'foot' + s, 0.42, 1, 0.8); fix('arm' + s, 'hand' + s, 0.35, 1, 0.8); away('hand' + s, 'hips', 0.2); away('hand' + s, 'neck', 0.18); away('shin' + s, 'neck', 0.3); away('fore' + s, 'hips', 0.17); away('foot' + s, 'hips', 0.3); away('hand' + s, 'skull', 0.17); }
    away('shinL', 'shinR', 0.14); away('footL', 'footR', 0.13); away('handL', 'handR', 0.12);
  }

  /** out: function(bone, x, y, z, o) giving the world position of a point fixed to a bone in its bind place. Q: world bone rotations. */
  start(out, Q, e, board) {
    const { p, o, t } = this, v = e.v, sp = Math.hypot(v[0], v[1], v[2]), why = e.why || 'splash', seed = Math.abs(Math.sin(e.p[0] * 12.9898 + e.p[2] * 78.233 + sp * 37.7)), k = seed * 2 - 1; this.on = true; this.time = 0; this.acc = 0; this.calm = 0; this.wet = 0; this.sleep = false; this.dizzy = why !== 'splash';
    NAMES.forEach((n, i) => { const r = this.rest[i], b = n === 'skull' ? B.head : n.startsWith('ball') ? B['foot' + n.at(-1)] : B[n]; out(b, r[0], r[1], r[2], t); for (let a = 0; a < 3; a++) p[i * 3 + a] = t[a]; });
    // trip: the feet stop or shoot out, the rest carries on, with some roll so that no two slams look alike
    const vh = Math.hypot(v[0], v[2]), fx = vh > 0.3 ? v[0] / vh : Math.sin(seed * 6), fz = vh > 0.3 ? v[2] / vh : Math.cos(seed * 6), slip = (why === 'trick' || why === 'sideways') && seed > 0.55 ? -1 : 1, rate = Math.min(7, 1.6 + sp * 0.36) * slip * (why === 'drop' ? 0.45 : 1), wx = fz * rate, wz = -fx * rate, wy = k * 2.6, hop = why === 'drop' ? 0.4 : why === 'splash' ? 0.5 : 1.2 + Math.min(1.6, sp * 0.1), c = [p[0], p[1] - 0.25, p[2]];
    for (let i = 0; i < N; i++) { const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2], u = [v[0] * 0.96 + wy * z - wz * y, v[1] * (why === 'drop' ? 0.8 : 1) + hop + wz * x - wx * z, v[2] * 0.96 + wx * y - wy * x]; for (let a = 0; a < 3; a++) o[i * 3 + a] = p[i * 3 + a] - clamp(u[a], -34, 34) * H; }
    // the board keeps its speed, plus whatever the feet did to it
    const b = this.b; for (let i = 0; i < 4; i++) b.q[i] = board.q[i]; const kick = why === 'splash' ? 0.5 : 1; RIG.forEach((r, i) => { qRot(t, 0, b.q, 0, r[0], r[1], r[2]); const x = t[0], y = t[1], z = t[2], w = 3.2 * k * kick, wr = (seed - 0.5) * 9 * kick; for (let a = 0; a < 3; a++) b.p[i * 3 + a] = board.p[a] + t[a]; b.o[i * 3] = b.p[i * 3] - (v[0] * (1.02 + 0.12 * seed) - fz * k * 1.6 * kick + w * z + wr * fz * y) * H; b.o[i * 3 + 1] = b.p[i * 3 + 1] - (Math.max(v[1], -6) * 0.6 + 1.2 * kick + wr * (fx * z - fz * x) * 0.5) * H; b.o[i * 3 + 2] = b.p[i * 3 + 2] - (v[2] * (1.02 + 0.12 * seed) + fx * k * 1.6 * kick - w * x - wr * fx * y) * H; }); this._rigid();
    this.pole.fill(0); this._skeleton(true); for (let i = 0; i < BONES; i++) { const s = i * 4, D = this.D; D[s] = -this.Q[s]; D[s + 1] = -this.Q[s + 1]; D[s + 2] = -this.Q[s + 2]; D[s + 3] = this.Q[s + 3]; qMul(D, s, D, s, Q, s); }
  }

  update(dt) {
    this.acc = Math.min(this.acc + dt, 0.1); while (this.acc >= H) { this.acc -= H; this.time += H; if (!this.sleep) this._step(); }
    this._skeleton(false); const k = 1 - smooth(this.time / 0.3); if (k > 0) { ID4[3] = 1; for (let i = 0; i < BONES; i++) { qSlerp(this.q, 0, ID4, 0, this.D, i * 4, k); qMul(this.Q, i * 4, this.Q, i * 4, this.q, 0); } this._hangAll(); }
  }
  get settled() { return this.time > 2.35 || (this.time > 0.7 && this.calm > 0.25); }

  _step() {
    const { p, o, links, w, time } = this, late = this.wet ? 0 : clamp01((time - 1.1) / 1.2), keep = 1 - (0.12 + 5.5 * late * late) * H, wy = w.waterAt(p[0], p[2]); let fast = 0, wet = 0;
    for (let i = 0; i < N; i++) {
      const j = i * 3; let vx = (p[j] - o[j]) * keep, vy = (p[j + 1] - o[j + 1]) * keep, vz = (p[j + 2] - o[j + 2]) * keep, g = -GRAV; const deep = wy + 0.06 * Math.sin(time * 2.6 + p[j] * 1.5) - p[j + 1];
      if (deep > -0.05) { wet = 1; const lift = i === I.skull ? 4 : i === I.neck || i === I.armL || i === I.armR ? 3 : i === I.hips ? 2.4 : 1.7; g += GRAV * lift * clamp01((deep + 0.05) / 0.22); const d = 1 - Math.min(0.5, (3 + Math.hypot(vx, vy, vz) / H * 1.2) * H); vx *= d; vy *= d; vz *= d; }
      if (time < 0.6 && (i === I.handL || i === I.handR)) { const a = (0.6 - time) * 60, q = time * 26 + i * 2; vx += Math.sin(q) * a * H * H; vy += (0.5 + Math.cos(q)) * a * H * H; vz += Math.sin(q * 1.3 + 1) * a * H * H; }      // last-second flailing
      const l = Math.hypot(vx, vy, vz), m = 0.3; if (l > m) { vx *= m / l; vy *= m / l; vz *= m / l; } fast = Math.max(fast, l); o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; p[j] += vx; p[j + 1] += vy + g * H * H; p[j + 2] += vz;
    }
    this.wet = wet; this._joints(); for (let k = 0; k < 7; k++) for (const c of links) { const a = c[0] * 3, b = c[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, e = d < c[2] ? (d - c[2]) / d : d > c[3] ? (d - c[3]) / d : 0; if (!e) continue; const s = e * 0.5 * c[4]; p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; p[b] -= dx * s; p[b + 1] -= dy * s; p[b + 2] -= dz * s; }
    const h = this.rig.h; for (let i = 0; i < N; i++) this._collide(p, o, i * 3, RAD[i] * h, 0.42, 0.18, null);
    this.calm = fast / H < 0.55 ? this.calm + H : 0; if (time > 3 && fast / H < 0.2 && !wet) this.sleep = true; this._board();
  }
  /** Knees and elbows only fold one way. */
  _joints() {
    const { p, t, Q } = this; for (let s = 0; s < 4; s++) { const leg = s < 2, a = (leg ? (s ? I.thighR : I.thighL) : s === 2 ? I.armL : I.armR) * 3, m = (leg ? (s ? I.shinR : I.shinL) : s === 2 ? I.foreL : I.foreR) * 3, b = (leg ? (s ? I.footR : I.footL) : s === 2 ? I.handL : I.handR) * 3; qRot(t, 0, Q, (leg ? B.hips : B.chest) * 4, 0, 0, leg ? 1 : -1); const k = (p[m] - (p[a] + p[b]) / 2) * t[0] + (p[m + 1] - (p[a + 1] + p[b + 1]) / 2) * t[1] + (p[m + 2] - (p[a + 2] + p[b + 2]) / 2) * t[2]; if (k < 0.02) { const f = (0.02 - k) * 0.35; for (let q = 0; q < 3; q++) { p[m + q] += t[q] * f; p[a + q] -= t[q] * f * 0.4; p[b + q] -= t[q] * f * 0.4; } } }
  }
  /** Sweep from the last good place, push out of surfaces, rub and bounce a little. roll: direction in which wheels are free. */
  _collide(p, o, j, r, mu, bounce, roll) {
    const w = this.w; let dx = p[j] - o[j], dy = p[j + 1] - o[j + 1], dz = p[j + 2] - o[j + 2]; const l = Math.hypot(dx, dy, dz); let nx = 0, ny = 0, nz = 0, hit = false;
    if (l > 1e-6 && w.raycast(o[j], o[j + 1], o[j + 2], dx / l, dy / l, dz / l, l + r * 0.5, _h)) { const s = Math.max(0, _h.t - r * 0.5) / l; if (s < 1) { p[j] = o[j] + dx * s; p[j + 1] = o[j + 1] + dy * s; p[j + 2] = o[j + 2] + dz * s; } nx = _h.gx; ny = _h.gy; nz = _h.gz; hit = s < 1; }
    if (w.sphere(p[j], p[j + 1], p[j + 2], r, _s)) { p[j] += _s.x * _s.depth; p[j + 1] += _s.y * _s.depth; p[j + 2] += _s.z * _s.depth; nx = _s.x; ny = _s.y; nz = _s.z; hit = true; }
    if (!hit) return false; const vn = dx * nx + dy * ny + dz * nz, into = Math.max(0, -vn); dx -= vn * nx; dy -= vn * ny; dz -= vn * nz; let f = Math.hypot(dx, dy, dz), k = f > 1e-9 ? Math.max(0, 1 - (into * mu + 0.03 * H) / f) : 0;
    if (roll) { const a = dx * roll[0] + dy * roll[1] + dz * roll[2], sx = dx - roll[0] * a, sy = dy - roll[1] * a, sz = dz - roll[2] * a; k = 0.88; const q = 1 - 0.12 * H; dx = roll[0] * a * q + sx * k; dy = roll[1] * a * q + sy * k; dz = roll[2] * a * q + sz * k; k = 1; }
    const b = into > 0.012 ? into * bounce : 0; o[j] = p[j] - dx * k - nx * b; o[j + 1] = p[j + 1] - dy * k - ny * b; o[j + 2] = p[j + 2] - dz * k - nz * b; return true;
  }

  _board() {
    const b = this.b, { p, o } = b, wy = this.w.waterAt(p[0], p[2]); for (let j = 0; j < 24; j += 3) { let vx = (p[j] - o[j]) * 0.9992, vy = (p[j + 1] - o[j + 1]) * 0.9992, vz = (p[j + 2] - o[j + 2]) * 0.9992, g = -GRAV; if (p[j + 1] < wy) { g += GRAV * 2.2 * clamp01((wy - p[j + 1]) / 0.1); vx *= 0.985; vy *= 0.95; vz *= 0.985; } const l = Math.hypot(vx, vy, vz); if (l > 0.3) { vx *= 0.3 / l; vy *= 0.3 / l; vz *= 0.3 / l; } o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; p[j] += vx; p[j + 1] += vy + g * H * H; p[j + 2] += vz; }
    this._rigid(); const z = this.t; qRot(z, 0, b.q, 0, 0, 0, 1); qRot(z, 3, b.q, 0, 0, 1, 0); ROLL[0] = z[0]; ROLL[1] = z[1]; ROLL[2] = z[2]; const up = z[4] > 0.6; let near = 0; for (let i = 0; i < 8; i++) if (this._collide(p, o, i * 3, RIG[i][3], 0.45, 0.32, i < 4 && up ? ROLL : null)) near++; if (near) this._rigid(); b.v = ((p[0] - o[0]) * ROLL[0] + (p[1] - o[1]) * ROLL[1] + (p[2] - o[2]) * ROLL[2]) / H;
  }
  /** Snap the board's points back to its true shape. */
  _rigid() {
    const b = this.b, { p } = b, t = this.t; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < 24; i += 3) { cx += p[i] / 8; cy += p[i + 1] / 8; cz += p[i + 2] / 8; } const s = (i, a) => p[i * 3 + a];
    for (let a = 0; a < 3; a++) { t[a] = s(0, a) + s(1, a) - s(2, a) - s(3, a) + (s(4, a) - s(5, a)); t[3 + a] = s(0, a) - s(1, a) + s(2, a) - s(3, a) + (s(6, a) - s(7, a)); } const w = this.q; qAim(w, 0, Z0, X0, t[0], t[1], t[2], t[3], t[4], t[5]); for (let i = 0; i < 4; i++) b.q[i] = w[i];
    qRot(t, 0, b.q, 0, 0, RIG_Y, 0); b.c[0] = cx - t[0]; b.c[1] = cy - t[1]; b.c[2] = cz - t[2]; for (let i = 0; i < 8; i++) { qRot(t, 0, b.q, 0, RIG[i][0], RIG[i][1], RIG[i][2]); for (let a = 0; a < 3; a++) p[i * 3 + a] = b.c[a] + t[a]; }
  }

  /** Bone rotations from the points; lengths always come from the skeleton, so nothing stretches. */
  _skeleton(first) {
    const { p, Q, t, q, pole } = this, d = (o, a, b) => { for (let i = 0; i < 3; i++) t[o + i] = p[I[a] * 3 + i] - p[I[b] * 3 + i]; }; d(0, 'thighL', 'thighR'); d(3, 'neck', 'hips'); qAim(Q, 0, X0, Y0, t[0], t[1], t[2], t[3], t[4], t[5]); d(0, 'armL', 'armR'); qAim(Q, B.chest * 4, X0, Y0, t[0], t[1], t[2], t[3], t[4], t[5]); qSlerp(Q, B.spine * 4, Q, 0, Q, B.chest * 4, 0.5);
    const c = B.chest * 4; qRot(t, 3, Q, c, 0, 0, 1); d(0, 'skull', 'neck'); qAim(Q, B.head * 4, Y0, Z0, t[0], t[1], t[2], t[3], t[4], t[5]); qSlerp(Q, B.neck * 4, Q, c, Q, B.head * 4, 0.45);
    for (let s = 0; s < 2; s++) {
      const S = s ? 'R' : 'L', sg = s ? -1 : 1, D = s ? ARM_R : ARM; for (let i = 0; i < 4; i++) Q[B['clav' + S] * 4 + i] = Q[c + i];
      // which way knee and elbow point: from the bend when there is one, else as before
      for (let leg = 0; leg < 2; leg++) { const a = I[(leg ? 'thigh' : 'arm') + S] * 3, m = I[(leg ? 'shin' : 'fore') + S] * 3, b = I[(leg ? 'foot' : 'hand') + S] * 3, o = (s * 2 + leg) * 3; if (leg) qRot(t, 6, Q, 0, 0, 0, 0.05); else qRot(t, 6, Q, c, 0, 0, -0.05); for (let i = 0; i < 3; i++) { const w = p[m + i] - (p[a + i] + p[b + i]) / 2 + t[6 + i]; pole[o + i] += (w - pole[o + i]) * (first ? 1 : 0.35); } }
      const oa = s * 6, ol = s * 6 + 3; d(0, 'fore' + S, 'arm' + S); qAim(Q, B['arm' + S] * 4, D, BACK, t[0], t[1], t[2], pole[oa], pole[oa + 1], pole[oa + 2]); d(0, 'hand' + S, 'fore' + S); const f = B['fore' + S] * 4; qAim(Q, f, D, BACK, t[0], t[1], t[2], pole[oa], pole[oa + 1], pole[oa + 2]); qAxis(q, 4, 0, 0, 1, -sg * 0.25); qMul(Q, f + 4, Q, f, q, 4); qMul(Q, f + 8, Q, f + 4, q, 4); qMul(Q, f + 12, Q, f + 8, q, 4);
      d(0, 'shin' + S, 'thigh' + S); qAim(Q, B['thigh' + S] * 4, s ? THR(this.rig) : this.rig.dir.thigh, Z0, t[0], t[1], t[2], pole[ol], pole[ol + 1], pole[ol + 2]); d(0, 'foot' + S, 'shin' + S); const h = B['shin' + S] * 4; qAim(Q, h, DOWN, Z0, t[0], t[1], t[2], pole[ol], pole[ol + 1], pole[ol + 2]); d(3, 'ball' + S, 'foot' + S); const L = this.rest[I['ball' + S]], K = this.rest[I['foot' + S]]; FT[0] = 0; FT[1] = L[1] - K[1]; FT[2] = L[2] - K[2]; qAim(Q, h + 4, FT, Y0, t[3], t[4], t[5], -t[0], -t[1], -t[2]); for (let i = 0; i < 4; i++) Q[h + 8 + i] = Q[h + 4 + i];
    }
    for (const b of [B.lids, B.eyes, B.hair]) for (let i = 0; i < 4; i++) Q[b * 4 + i] = Q[B.head * 4 + i]; qAxis(q, 0, 1, 0, 0, this.squint ?? 0.4); qMul(Q, B.lids * 4, Q, B.lids * 4, q, 0); for (let i = 0; i < 4; i++) Q[B.hood * 4 + i] = Q[c + i]; this._hangAll();
  }
  _hangAll() { const { P, p, par, d } = this; P[0] = p[0]; P[1] = p[1]; P[2] = p[2]; for (let b = 1; b < BONES; b++) { const a = par[b]; qRot(P, b * 3, this.Q, a * 4, d[b * 3], d[b * 3 + 1], d[b * 3 + 2]); for (let i = 0; i < 3; i++) P[b * 3 + i] += P[a * 3 + i]; } }
}
const ID4 = new Float64Array(4), ROLL = [0, 0, 0], FT = [0, 0, 1], RIG_Y = RIG.reduce((a, r) => a + r[1], 0) / RIG.length, _thr = [0, -1, 0], THR = (r) => { _thr[0] = -r.dir.thigh[0]; _thr[1] = r.dir.thigh[1]; return _thr; };
