// From a pose (a few dozen numbers) to a full skeleton: feet planted on the board, hands on the board in grabs, no limb overstretched.
import { clamp, clamp01 } from '../core/math.js';
import { B, BONES, SWAP, ARM, PALM, qMul, qRot, qYPR, qAxis, qSlerp, qAim, limb } from './rig.js';
import { C } from './poses.js';
import { DECK, deckY } from './board.js';

const BACK = [0, 0, -1], FWD = [0, 0, 1], DOWN = [0, -1, 0], ARM_R = [-ARM[0], ARM[1], 0], PALM_R = [-PALM[0], PALM[1], 0], BALL = 0.095, SOLE = 0.09;
const quat = (n = 1) => { const q = new Float64Array(n * 4); for (let i = 0; i < n; i++) q[i * 4 + 3] = 1; return q; };

export class Solver {
  constructor(rig) {
    this.rig = rig; this.P = new Float64Array(BONES * 3); this.Q = quat(BONES); this.d = new Float64Array(BONES * 3);
    /** Board the feet stand on, and the board as drawn (with its flip). */
    this.flat = 0; this.bp = [0, 0, 0]; this.bq = quat(); this.fp = [0, 0, 0]; this.fq = quat(); this.q = quat(12); this.t = new Float64Array(24); this.dThighR = [-rig.dir.thigh[0], rig.dir.thigh[1], 0]; this.push = [0, 0, 0]; this.gaze = [0, 0]; this.last = new Float64Array(9); this.jig = { x: 0, z: 0, vx: 0, vz: 0, hx: 0, hz: 0, hvx: 0, hvz: 0 };
    const parent = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lids: 'head', eyes: 'head', hair: 'head', hood: 'chest', clavL: 'chest', clavR: 'chest', armL: 'clavL', armR: 'clavR', thighL: 'hips', thighR: 'hips', fingL: 'handL', fingR: 'handR', tipL: 'fingL', tipR: 'fingR', toeL: 'footL', toeR: 'footR' }; this.par = new Int8Array(BONES).fill(-1);
    for (const k in parent) { const b = B[k], p = B[parent[k]]; this.par[b] = p; for (let a = 0; a < 3; a++) this.d[b * 3 + a] = rig.bind[b * 3 + a] - rig.bind[p * 3 + a]; }
  }
  /** Hang bone b from its parent at the bind offset. */
  _hang(b) { const p = this.par[b] * 3, d = this.d, P = this.P; qRot(P, b * 3, this.Q, this.par[b] * 4, d[b * 3], d[b * 3 + 1], d[b * 3 + 2]); P[b * 3] += P[p]; P[b * 3 + 1] += P[p + 1]; P[b * 3 + 2] += P[p + 2]; }
  /** Point on the standing board, height above the grip. */
  onDeck(o, i, x, y, z) { const d = deckY(clamp(x, -DECK.half, DECK.half), z); qRot(o, i, this.bq, 0, x, y + d + (DECK.top - d) * this.flat, z); o[i] += this.bp[0]; o[i + 1] += this.bp[1]; o[i + 2] += this.bp[2]; }

  solve(ps, dt) {
    const { X } = ps, { P, Q, q, t, rig, bp, bq } = this, h = rig.h;
    // board
    qAxis(q, 0, 0, 1, 0, X[C.byaw]); qAxis(q, 4, 1, 0, 0, -X[C.bpitch]); qMul(q, 0, q, 0, q, 4); qAxis(q, 4, 0, 0, 1, X[C.broll]); qMul(bq, 0, q, 0, q, 4); qRot(t, 0, bq, 0, 0, X[C.py], X[C.pz]); bp[0] = X[C.bx] - t[0]; bp[1] = X[C.by] + X[C.py] - t[1]; bp[2] = X[C.bz] + X[C.pz] - t[2];
    qAxis(q, 0, 0, 1, 0, ps.shove); qAxis(q, 4, 0, 0, 1, ps.flip); qMul(q, 0, q, 0, q, 4); qMul(this.fq, 0, bq, 0, q, 0); qRot(t, 0, bq, 0, 0, DECK.mid, 0); qRot(t, 3, this.fq, 0, 0, DECK.mid, 0); for (let i = 0; i < 3; i++) this.fp[i] = bp[i] + t[i] - t[3 + i];

    this.flat = ps.w.foot;
    // trunk
    const lx = X[C.leanx], lz = X[C.leanz], la = Math.hypot(lx, lz); if (la > 1e-5) qAxis(q, 8, lz / la, 0, -lx / la, la); else { q[8] = q[9] = q[10] = 0; q[11] = 1; }
    qYPR(q, 0, X[C.hyaw], X[C.hpitch], X[C.hroll]); qMul(Q, 0, q, 8, q, 0); qYPR(q, 0, X[C.cyaw], X[C.cpitch], X[C.croll]); qMul(Q, B.chest * 4, Q, 0, q, 0); qSlerp(Q, B.spine * 4, Q, 0, Q, B.chest * 4, 0.5);
    qRot(t, 0, q, 8, X[C.hx] * h, X[C.hh] * rig.legLen, X[C.hz]); P[0] = t[0]; P[1] = t[1] + DECK.top; P[2] = t[2];
    qYPR(q, 0, X[C.lyaw], X[C.lpitch], X[C.lroll]); qAxis(q, 4, 0, 0, 1, 0); qSlerp(q, 4, q, 4, q, 8, 0.35); qMul(q, 0, q, 4, q, 0); const c4 = B.chest * 4, dot = Math.min(1, Math.abs(q[0] * Q[c4] + q[1] * Q[c4 + 1] + q[2] * Q[c4 + 2] + q[3] * Q[c4 + 3])), ang = 2 * Math.acos(dot), lim = 1.42; if (ang > lim) qSlerp(q, 0, Q, c4, q, 0, lim / ang); for (let i = 0; i < 4; i++) Q[B.head * 4 + i] = q[i]; qSlerp(Q, B.neck * 4, Q, c4, Q, B.head * 4, 0.42);

    // feet
    this._foot(X, C.lx, B.footL, ps.lift); this._foot(X, C.rx, B.footR, ps.lift);
    const gw = ps.gk, side = ps.hand; if (gw > 0.002) this._grip(ps, side);
    // slide the hips until both legs, and a grabbing arm, can reach
    for (let k = 0; k < 8; k++) {
      this._trunk(); let mx = 0, my = 0, mz = 0; for (const s of SIDES) {
        const a = s.thigh * 3, b = s.foot * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1, full = (rig.thigh + rig.shin) * 0.996, low = (rig.thigh + rig.shin) * 0.4, e = d > full ? (d - full) / d : d < low ? (d - low) / d : 0; mx += dx * e; my += dy * e; mz += dz * e;
        if (gw > 0.002 && s.sign === -side) { const r = s.arm * 3, gx = t[12] - P[r], gy = t[13] - P[r + 1], gz = t[14] - P[r + 2], g = Math.hypot(gx, gy, gz) || 1, m = (rig.upper + rig.fore) * 0.95, f = g > m ? (g - m) / g * gw : 0; if (f > 0) { mx += gx * f * 0.45; my += gy * f * 0.45; mz += gz * f * 0.45; this._bend(P[r] - P[3], P[r + 1] - P[4], P[r + 2] - P[5], gx, gy, gz, f * g * 1.3); } }
      }
      if (Math.abs(mx) + Math.abs(my) + Math.abs(mz) < 1e-4) break; P[0] += mx * 0.9; P[1] += my * 0.9; P[2] += mz * 0.9;
    }
    this._trunk();
    for (const s of SIDES) { this._leg(s); this._arm(s, X, gw > 0.002 && s.sign === -side ? gw : 0); }
    if (ps.carry > 0) this._carry(X, ps.carry * ps.carry * (3 - 2 * ps.carry), ps.back * ps.back * (3 - 2 * ps.back));
    this._loose(ps, dt, X);
  }
  /** Off the board it goes under the right arm: wheels out, nose a little up, its lower edge in the hand. back: strapped across the back instead, to have both hands free. */
  _carry(X, k, back) {
    const { P, q, t, fp, fq, rig } = this, h = rig.h, w = B.handR * 3; qYPR(q, 0, X[C.hyaw] + X[C.cyaw] * 0.5, -0.1 - X[C.rf] * 0.5 + X[C.hpitch] * 0.4, 0); qAxis(q, 4, 0, 0, 1, -Math.PI / 2 + 0.1); qMul(q, 0, q, 0, q, 4); qYPR(q, 4, X[C.hyaw] + X[C.cyaw] * 0.5, 0, 0); qRot(t, 0, q, 4, -0.062 * h, 0.03, 0.035);
    for (let i = 0; i < 3; i++) t[i] += P[w + i]; if (back > 0) { const c = B.chest, Q = this.Q; qAxis(q, 4, 0, 0, 1, 0.42); q[8] = 0; q[9] = q[10] = Math.SQRT1_2; q[11] = 0; qMul(q, 4, q, 4, q, 8); qMul(q, 4, Q, c * 4, q, 4); qRot(t, 3, Q, c * 4, 0, 0.03 * h, -0.245 * h); for (let i = 0; i < 3; i++) t[i] += (P[c * 3 + i] + t[3 + i] - t[i]) * back; qSlerp(q, 0, q, 0, q, 4, back); }
    for (let i = 0; i < 3; i++) fp[i] += (t[i] - fp[i]) * k; fp[1] += Math.sin(k * Math.PI) * 0.12; qSlerp(fq, 0, fq, 0, q, 0, k);
  }
  /** Fold the back so that a point at (ax,ay,az) from the spine moves towards (bx,by,bz). */
  _bend(ax, ay, az, bx, by, bz, a) {
    const { Q, q } = this, c = B.chest * 4, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z); if (l < 1e-6) return; qAxis(q, 40, x / l, y / l, z / l, Math.min(a, 0.2)); qMul(Q, c, q, 40, Q, c); qSlerp(Q, B.spine * 4, Q, 0, Q, c, 0.5);
  }
  _trunk() { this._hang(B.spine); this._hang(B.chest); this._hang(B.neck); this._hang(B.head); for (const s of SIDES) { this._hang(s.thigh); const c = s.clav * 4; for (let i = 0; i < 4; i++) this.Q[c + i] = this.Q[B.chest * 4 + i]; this._hang(s.clav); this._hang(s.arm); } }
  _foot(X, c, b, lift) {
    const { P, Q, t, bq, rig } = this, h = rig.h, i = b * 4; qYPR(this.q, 0, X[c + 3], X[c + 4], X[c + 5]); qMul(Q, i, bq, 0, this.q, 0); this.onDeck(t, 0, X[c], X[c + 1] + lift, X[c + 2]); qRot(t, 3, Q, i, 0, SOLE * h, -BALL * h); for (let a = 0; a < 3; a++) P[b * 3 + a] = t[a] + t[3 + a];
    const toe = b + 1; qAxis(this.q, 0, 1, 0, 0, -clamp(X[c + 4], -0.2, 0.75)); qMul(Q, toe * 4, Q, i, this.q, 0); this._hang(toe);
  }
  /** Where the wrist goes when this hand holds the board, and how the hand is turned: t[12..] wrist, q[8..] hand. */
  _grip(ps, side) {
    const { t, q, bq, rig } = this, [ax, az] = ps.handAt, tip = Math.abs(az) > 0.3, ex = tip ? 0 : ax * DECK.half, ez = tip ? Math.sign(az) * (DECK.len - 0.006) : az, l = Math.hypot(tip ? 0 : ax, tip ? az : 0) || 1, nx = tip ? 0 : ax / l, nz = tip ? az / l : 0, right = side > 0;
    const y = deckY(ex, ez) - 0.006, r = 0.072 * rig.h, g = 0.019 * rig.h; qRot(t, 0, bq, 0, nx * 0.42, -0.9, nz * 0.42); qRot(t, 3, bq, 0, -nx * 0.9, -0.42, -nz * 0.9); qRot(t, 6, bq, 0, ex, y, ez); qAim(q, 8, right ? ARM_R : ARM, right ? PALM_R : PALM, t[0], t[1], t[2], t[3], t[4], t[5]);
    for (let a = 0; a < 3; a++) t[12 + a] = this.bp[a] + t[6 + a] - t[a] * r - t[3 + a] * g;
  }
  _leg(s) {
    const { P, Q, t, rig } = this, f = s.foot * 4; qRot(t, 0, Q, f, 0, 0, 1); qRot(t, 3, Q, 0, s.sign * 0.32, 0, 1); limb(P, s.thigh * 3, s.shin * 3, s.foot * 3, rig.thigh, rig.shin, t[0] * 0.75 + t[3], t[1] * 0.9 + t[4] + 0.35, t[2] * 0.75 + t[5]);
    const a = s.thigh * 3, b = s.shin * 3, c = s.foot * 3, px = t[0] * 0.75 + t[3], py = t[1] * 0.9 + t[4] + 0.35, pz = t[2] * 0.75 + t[5]; qAim(Q, s.thigh * 4, s.sign > 0 ? rig.dir.thigh : this.dThighR, FWD, P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2], px, py, pz); qAim(Q, s.shin * 4, DOWN, FWD, P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2], px, py, pz);
    // a short leg moves the foot with it
    const toe = s.foot + 1; this._hang(toe);
  }
  _arm(s, X, gw) {
    const { P, Q, q, t, rig } = this, L = rig.upper + rig.fore, sg = s.sign, c = s.c, ch = B.chest * 4; let ou = X[c], up = X[c + 1], fw = X[c + 2];
    // arms hang from the shoulders' heading, only half following the lean of the chest; shoulders shrug with a raised arm
    qRot(t, 0, Q, ch, 0, 0, 1); qYPR(q, 0, Math.atan2(t[0], t[2]), 0, 0); qSlerp(q, 0, q, 0, Q, ch, 0.45); const lift = clamp(up * 0.32 + 0.12, 0, 0.45) * sg; qAxis(q, 4, 0, 0, 1, lift); qMul(Q, s.clav * 4, Q, ch, q, 4); this._hang(s.arm); const S = s.arm * 3, W = s.hand * 3, E = s.fore * 3;
    qRot(t, 6, q, 0, ou * sg * L, up * L, fw * L); let tx = P[S] + t[6], ty = P[S + 1] + t[7], tz = P[S + 2] + t[8]; const e = X[c + 3]; qRot(t, 9, q, 0, sg * (0.15 + e), -0.8 + clamp01(up) * 0.5, -0.75);
    if (gw > 0) { const k = gw * gw * (3 - 2 * gw); tx += (t[12] - tx) * k; ty += (t[13] - ty) * k; tz += (t[14] - tz) * k; t[9] += (P[S] - P[0]) * 2 * k; t[11] += (P[S + 2] - P[2]) * 2 * k; }
    // keep the elbow a little soft and the hand out of the ribs
    let dx = tx - P[S], dy = ty - P[S + 1], dz = tz - P[S + 2], d = Math.hypot(dx, dy, dz) || 1; const mx = L * (0.965 + 0.02 * gw), mn = L * 0.34, r = d > mx ? mx / d : d < mn ? mn / d : 1; P[W] = P[S] + dx * r; P[W + 1] = P[S + 1] + dy * r; P[W + 2] = P[S + 2] + dz * r; limb(P, S, E, W, rig.upper, rig.fore, t[9], t[10], t[11]);
    const D = sg > 0 ? ARM : ARM_R; qAim(Q, s.arm * 4, D, BACK, P[E] - P[S], P[E + 1] - P[S + 1], P[E + 2] - P[S + 2], t[9], t[10], t[11]); qAim(Q, s.fore * 4, D, BACK, P[W] - P[E], P[W + 1] - P[E + 1], P[W + 2] - P[E + 2], t[9], t[10], t[11]);
    qAxis(q, 4, 0, 0, 1, sg * X[C.flare] * 0.9); qMul(Q, s.hand * 4, Q, s.fore * 4, q, 4); if (gw > 0) qSlerp(Q, s.hand * 4, Q, s.hand * 4, q, 8, gw);
    // the forearm takes half of the wrist's twist
    const f = s.fore * 4, H = s.hand * 4; q[0] = -Q[f]; q[1] = -Q[f + 1]; q[2] = -Q[f + 2]; q[3] = Q[f + 3]; qMul(q, 0, q, 0, Q, H); let tw = 2 * Math.atan2(q[0] * D[0] + q[1] * D[1] + q[2] * D[2], q[3]); if (tw > Math.PI) tw -= Math.PI * 2; else if (tw < -Math.PI) tw += Math.PI * 2; qAxis(q, 4, D[0], D[1], D[2], tw * 0.5); qMul(Q, f, Q, f, q, 4);
    let curl = X[sg > 0 ? C.lcurl : C.rcurl]; curl += (1.25 - curl) * gw; const fing = s.hand + 1; qAxis(q, 4, 0, 0, 1, -sg * curl * 0.85); qMul(Q, fing * 4, Q, H, q, 4); this._hang(fing); qMul(Q, fing * 4 + 4, Q, fing * 4, q, 4); this._hang(fing + 1);
  }
  _sway(a, v, f, dt) { const j = this.jig; j[v] += (f - j[a] * 210 - j[v] * 9) * dt; j[a] = clamp(j[a] + j[v] * dt, -0.32, 0.32); }
  /** Hair, hood, eyes and lids: small things that follow late. push: acceleration of the whole frame, in its own axes. */
  _loose(ps, dt, X) {
    const { P, Q, q, t, jig, last: n, push: g, gaze } = this, h = B.head * 4, c = B.chest * 4; this._hang(B.lids); this._hang(B.eyes); this._hang(B.hair); this._hang(B.hood);
    if (dt > 0) {
      const k = Math.min(dt, 0.033); for (let i = 0; i < 3; i++) { const p = P[B.head * 3 + i], v = clamp((p - n[i]) / k, -6, 6); n[i + 6] = this.started ? clamp((v - n[i + 3]) / k, -60, 60) + g[i] : 0; n[i + 3] = v; n[i] = p; } this.started = true;
      q[0] = -Q[h]; q[1] = -Q[h + 1]; q[2] = -Q[h + 2]; q[3] = Q[h + 3]; qRot(t, 0, q, 0, n[6], n[7], n[8]); this._sway('x', 'vx', -t[2] * 1.5, k); this._sway('z', 'vz', t[0] * 1.5, k); q[0] = -Q[c]; q[1] = -Q[c + 1]; q[2] = -Q[c + 2]; q[3] = Q[c + 3]; qRot(t, 0, q, 0, n[6], n[7], n[8]); this._sway('hx', 'hvx', t[1] * 2.2 - t[2], k); this._sway('hz', 'hvz', t[0] * 0.8, k);
    }
    qYPR(q, 0, 0, jig.x, jig.z); qMul(Q, B.hair * 4, Q, h, q, 0); qYPR(q, 0, 0, jig.hx, jig.hz); qMul(Q, B.hood * 4, Q, c, q, 0); qAxis(q, 0, 1, 0, 0, clamp(X[C.lid], -0.3, 1) * 0.92); qMul(Q, B.lids * 4, Q, h, q, 0);
    for (let i = 0; i < 4; i++) Q[B.eyes * 4 + i] = Q[h + i]; const r = 0.0075 * this.rig.h; qRot(t, 0, Q, h, gaze[0] * r, gaze[1] * r, 0); for (let i = 0; i < 3; i++) P[B.eyes * 3 + i] += t[i];
  }
}
const SIDES = [1, -1].map((s) => { const n = s > 0 ? 'L' : 'R', b = (k) => B[k + n]; return { sign: s, clav: b('clav'), arm: b('arm'), fore: b('fore'), hand: b('hand'), thigh: b('thigh'), shin: b('shin'), foot: b('foot'), c: s > 0 ? C.lo : C.ro }; });
export { SIDES, SWAP };
