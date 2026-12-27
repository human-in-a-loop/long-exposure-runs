// How a skater moves. Every frame a target pose is written from the snapshot, layer by layer, and springs chase it.
//
// Everything here is authored once, for a regular rider rolling towards +Z: left foot forward, chest towards -X, toes at -X.
// Goofy is a mirror image; rolling tail first is a mirror along the board. The view applies those mirrors at the end.
import { RIDEKIT } from '../packs/registry.js';
import { clamp, clamp01, lerp, smooth, smoothstep as ss, damp, wrapPi } from '../core/math.js';
import { TRICKS, GRINDS } from '../core/tricks.js';
import { DECK, deckY } from './board.js';
import { stride } from '../core/foot.js';
import { gait, spring } from '../core/ride.js';
import { DEPTH } from '../core/swim.js';
import { hullOf } from '../core/hulls.js';

const names = [
  'hx', 'hh', 'hz', 'hyaw', 'hpitch', 'hroll', 'cyaw', 'cpitch', 'croll', 'lyaw', 'lpitch', 'lroll', 'leanx', 'leanz',      // hips (hh: height in leg lengths), chest over hips, gaze, whole-body lean
  'lx', 'ly', 'lz', 'lyw', 'lpt', 'lrl', 'rx', 'ry', 'rz', 'ryw', 'rpt', 'rrl',                                           // ball of each foot on the deck: across, lifted, along; toes, heel lift, tilt
  'lo', 'lu', 'lf', 'le', 'ro', 'ru', 'rf', 're', 'lcurl', 'rcurl', 'flare',                                               // hands from the shoulder in arm lengths: out, up, forward, elbow out
  'bx', 'by', 'bz', 'bpitch', 'broll', 'byaw', 'py', 'pz', 'lid',                                                        // board offset and tilt about the pivot (0, py, pz)
];
export const C = Object.fromEntries(names.map((n, i) => [n, i])), N = names.length;
const OMEGA = new Float64Array(N).fill(15), ZETA = new Float64Array(N).fill(0.95);
for (const n of ['lx', 'ly', 'lz', 'lyw', 'lpt', 'lrl', 'rx', 'ry', 'rz', 'ryw', 'rpt', 'rrl']) { OMEGA[C[n]] = 36; ZETA[C[n]] = 1; }
for (const n of ['bx', 'by', 'bz', 'bpitch', 'broll', 'byaw', 'py', 'pz']) { OMEGA[C[n]] = 30; ZETA[C[n]] = 1; }
for (const n of ['lo', 'lu', 'lf', 'ro', 'ru', 'rf']) { OMEGA[C[n]] = 13; ZETA[C[n]] = 0.62; }
for (const n of ['hh', 'hx', 'hz']) { OMEGA[C[n]] = 21; ZETA[C[n]] = 0.8; }
for (const n of ['cyaw', 'cpitch', 'croll']) { OMEGA[C[n]] = 14; ZETA[C[n]] = 0.72; }
for (const n of ['lyaw', 'lpitch']) { OMEGA[C[n]] = 12; ZETA[C[n]] = 0.9; }
for (const n of ['leanx', 'leanz']) OMEGA[C[n]] = 10; OMEGA[C.lid] = 40; OMEGA[C.byaw] = 13;

const layer = (o) => { const a = new Float64Array(N).fill(NaN); for (const k in o) a[C[k]] = o[k]; return a; };

const RIDE = layer({ hx: 0.012, hh: 0.93, hz: -0.01, hyaw: -1.12, hpitch: 0.1, hroll: 0, cyaw: 0.2, cpitch: 0.1, croll: 0, lyaw: 0, lpitch: 0.06, lroll: 0, leanx: 0, leanz: 0, lx: -0.032, ly: 0, lz: 0.195, lyw: -1.12, lpt: 0, lrl: 0, rx: -0.04, ry: 0, rz: -0.25, ryw: -1.62, rpt: 0, rrl: 0, lo: 0.4, lu: -0.8, lf: 0.18, le: 0.35, ro: 0.42, ru: -0.8, rf: 0.02, re: 0.35, lcurl: 0.45, rcurl: 0.45, flare: 0.15, bx: 0, by: 0, bz: 0, bpitch: 0, broll: 0, byaw: 0, py: 0.03, pz: 0, lid: 0 });
const FAST = layer({ hx: 0.04, hh: 0.8, hpitch: 0.3, cpitch: 0.24, cyaw: 0.32, lo: 0.62, lu: -0.62, lf: 0.34, ro: 0.68, ru: -0.55, rf: -0.12, flare: 0.3 });
const TUCK = layer({ hx: 0.075, hh: 0.62, hpitch: 0.46, cpitch: 0.44, cyaw: 0.42, lpitch: -0.04, lz: 0.2, rz: -0.22, lo: 0.3, lu: -0.4, lf: 0.55, ro: 0.42, ru: -0.42, rf: -0.4, le: 0.5, re: 0.6, lcurl: 0.8, rcurl: 0.8, flare: 0 });
const LOAD = layer({ hx: 0.085, hh: 0.545, hz: -0.02, hyaw: -1.24, hpitch: 0.42, cyaw: 0.24, cpitch: 0.44, lpitch: 0.12, lx: -0.03, lz: 0.1, lyw: -1.3, lpt: 0.12, rx: -0.012, rz: -0.33, ryw: -1.6, rpt: 0.3, lo: 0.5, lu: -0.62, lf: 0.55, ro: 0.66, ru: -0.42, rf: -0.5, flare: 0.3 });
const STAND = layer({ hx: 0.0, hh: 0.975, hz: 0.0, hyaw: -1.0, hpitch: 0.02, cyaw: 0.24, cpitch: 0.06, lo: 0.24, lu: -0.92, lf: 0.12, ro: 0.26, ru: -0.92, rf: 0.06, flare: 0, lcurl: 0.55, rcurl: 0.55 });
const AIR = layer({ hx: 0.03, hh: 0.66, hz: 0, hyaw: -1.2, hpitch: 0.3, cyaw: 0.28, cpitch: 0.34, lpitch: 0.3, lz: 0.215, rz: -0.255, lyw: -1.18, lo: 0.78, lu: -0.2, lf: 0.3, ro: 0.86, ru: -0.02, rf: -0.12, le: 0.5, re: 0.5, flare: 0.45, lcurl: 0.25, rcurl: 0.25 });
const OPEN = layer({ hx: 0.02, hh: 0.74, hpitch: 0.18, cpitch: 0.14, cyaw: 0.42, lpitch: 0.34, lo: 0.88, lu: 0.2, lf: 0.2, ro: 0.92, ru: 0.32, rf: -0.18, flare: 0.6, lcurl: 0.12, rcurl: 0.12 });
const REACH = layer({ hx: 0.02, hh: 0.88, hpitch: 0.16, cpitch: 0.22, lpitch: 0.38, lo: 0.7, lu: -0.42, lf: 0.4, ro: 0.74, ru: -0.3, rf: 0, flare: 0.4 });
const POP = layer({ hx: 0.015, hh: 0.99, hpitch: 0.08, cpitch: 0.08, lpitch: 0.24, lo: 0.6, lu: 0.05, lf: 0.45, ro: 0.72, ru: 0.12, rf: -0.12, rz: -0.325, rx: -0.012, rpt: 0.35, flare: 0.5 });
const MANUAL = layer({ hx: 0.03, hh: 0.8, hpitch: 0.22, cpitch: 0.26, cyaw: 0.26, lpitch: 0.14, lo: 0.92, lu: -0.05, lf: 0.18, ro: 0.95, ru: 0.02, rf: -0.12, flare: 0.65, lcurl: 0.15, rcurl: 0.15, rz: -0.31, lz: 0.2 });
const GRIND = layer({ hx: 0.02, hh: 0.74, hpitch: 0.24, cpitch: 0.24, cyaw: 0.3, lpitch: 0.28, lo: 0.86, lu: -0.1, lf: 0.3, ro: 0.92, ru: 0.08, rf: -0.1, flare: 0.55, lcurl: 0.18, rcurl: 0.18, py: 0.045 });
const SLIDE = layer({ hx: 0.045, hh: 0.68, hpitch: 0.3, cpitch: 0.26, cyaw: 0.0, lpitch: 0.18, lo: 0.88, lu: -0.05, lf: 0.35, ro: 0.95, ru: -0.3, rf: 0.0, flare: 0.6, leanz: -0.34, lcurl: 0.2, rcurl: 0.15 });
const BRAKE = layer({ hx: -0.05, hh: 0.86, hz: 0.04, hyaw: -0.7, hpitch: 0.1, cyaw: 0.2, cpitch: 0.18, lx: -0.012, lz: 0.17, lyw: -0.7, rx: -0.185, ry: -0.113, rz: 0.03, ryw: -0.42, rpt: -0.2, lo: 0.66, lu: -0.45, lf: 0.45, ro: 0.72, ru: -0.4, rf: -0.15, leanz: -0.1, flare: 0.4 });
const PUSH = layer({ hx: -0.055, hh: 0.88, hz: 0.09, hyaw: -0.42, hpitch: 0.22, cyaw: -0.05, cpitch: 0.26, lx: 0.004, lz: 0.215, lyw: -0.3, lo: 0.36, lu: -0.62, ro: 0.36, ru: -0.62, le: 0.5, re: 0.5, flare: 0.1 });
// holding on to a bumper: front arm out, everything else hanging off it
const TOW = layer({ hx: 0.04, hh: 0.72, hz: -0.1, hyaw: -0.82, hpitch: 0.24, cpitch: 0.26, cyaw: 0.42, croll: 0.05, lpitch: 0.02, lz: 0.22, rz: -0.25, lo: 0.02, lu: -0.36, lf: 0.93, le: 0.12, lcurl: 1.1, ro: 0.72, ru: -0.42, rf: -0.3, re: 0.45, rcurl: 0.3, leanz: -0.17, flare: 0.3 });
// off the board: standing at ease, the board under the right arm. The soles are one deck lower than usual.
const FLOOR = -DECK.top, EASE = layer({ hx: 0, hh: 0.9, hz: 0, hyaw: 0, hpitch: 0.03, hroll: 0, cyaw: 0, cpitch: 0.05, croll: 0, lyaw: 0, lpitch: 0.02, lroll: 0, leanx: 0, leanz: 0, lx: 0.1, ly: FLOOR, lz: 0.03, lyw: 0.22, lpt: 0, lrl: 0, rx: -0.1, ry: FLOOR, rz: -0.05, ryw: -0.26, rpt: 0, rrl: 0, lo: 0.17, lu: -0.95, lf: 0.05, le: 0.15, ro: 0.25, ru: -0.87, rf: 0.05, re: 0.2, lcurl: 0.5, rcurl: 1.05, flare: 0, bx: 0, by: 0, bz: 0, bpitch: 0, broll: 0, byaw: 0, py: 0, pz: 0 });
const LEAP = layer({ hh: 0.87, hpitch: 0.16, cpitch: 0.12, lpitch: 0.08, lx: 0.09, ly: FLOOR + 0.2, lz: 0.2, lyw: 0.05, lpt: 0.1, rx: -0.09, ry: FLOOR + 0.05, rz: -0.2, ryw: -0.08, rpt: 0.75, lo: 0.62, lu: 0.12, lf: 0.32, le: 0.4, ro: 0.34, ru: -0.78, rf: 0.2, lcurl: 0.2 });
const DROP = layer({ hh: 0.89, hpitch: 0.06, cpitch: 0.14, lpitch: 0.4, lx: 0.1, ly: FLOOR + 0.05, lz: 0.09, lpt: 0.3, rx: -0.1, ry: FLOOR + 0.07, rz: -0.06, rpt: 0.35, lo: 0.8, lu: 0.35, lf: 0.05, le: 0.3, ro: 0.42, ru: -0.72, rf: -0.05, lcurl: 0.15 });
const SKID = layer({ hh: 0.6, hyaw: -0.75, hpitch: 0.12, cyaw: 0.45, cpitch: 0.12, leanz: -0.12, lx: 0.05, lz: 0.22, lyw: -0.5, rx: -0.1, rz: -0.17, ryw: -0.9, lo: 0.85, lu: -0.05, lf: 0.35, le: 0.3, ro: 0.5, ru: -0.62, rf: -0.2, lcurl: 0.15 });
// back foot through one push: p, across, height, along, toes, heel lift
const STRIDE = [[0, -0.1, 0.12, -0.13, -0.8, 0.2], [0.13, -0.175, 0.03, 0.13, -0.32, -0.15], [0.25, -0.195, -0.112, 0.235, -0.22, -0.16], [0.32, -0.2, -0.113, 0.16, -0.18, 0], [0.55, -0.2, -0.113, -0.13, -0.15, 0.1], [0.72, -0.195, -0.112, -0.37, -0.12, 0.62], [0.85, -0.16, 0.04, -0.4, -0.3, 0.75], [1, -0.1, 0.12, -0.13, -0.8, 0.2]];

/**
 * Grabs. hand -1 left (front) or 1 right, at [across, along] on the deck, then what the body and board do for style.
 * wild: feet leave the board (airwalk).
 */
export const GRAB = {
  C: { hand: 1, at: [-1, -0.03], pose: layer({ hx: 0.06, hh: 0.5, hyaw: -1.3, hpitch: 0.62, cpitch: 0.62, cyaw: 0.16, croll: 0.16, by: 0.03, bz: 0.02, broll: 0.16, lo: 0.95, lu: 0.55, lf: -0.1, le: 0.6 }) },
  U: { hand: -1, at: [0, 0.4], pose: layer({ hx: 0.05, hh: 0.5, hz: -0.05, hyaw: -1.0, hpitch: 0.55, cpitch: 0.55, cyaw: 0.45, by: 0.05, bpitch: 0.42, rz: -0.24, lz: 0.16, lpt: 0.1, ro: 0.95, ru: 0.6, rf: -0.25, re: 0.6 }) },
  D: { hand: 1, at: [0, -0.4], pose: layer({ hx: 0.05, hh: 0.5, hz: 0.05, hyaw: -1.45, hpitch: 0.5, cpitch: 0.5, cyaw: -0.42, by: 0.05, bpitch: -0.36, lz: 0.24, rz: -0.18, rpt: 0.1, lo: 0.95, lu: 0.62, lf: 0.25, le: 0.6 }) },
  L: { hand: -1, at: [1, 0.05], pose: layer({ hx: 0.13, hh: 0.47, hyaw: -1.15, hpitch: 0.5, hroll: -0.05, cpitch: 0.4, cyaw: 0.5, croll: -0.42, by: 0.05, broll: -0.32, bpitch: 0.1, ro: 0.95, ru: 0.6, rf: 0.0, re: 0.6 }) },
  R: { hand: 1, at: [1, -0.05], pose: layer({ hx: 0.13, hh: 0.47, hyaw: -1.45, hpitch: 0.5, cpitch: 0.4, cyaw: -0.5, croll: 0.42, by: 0.05, broll: -0.3, bpitch: -0.12, lo: 0.95, lu: 0.62, lf: 0.15, le: 0.6 }) },
  UL: { hand: -1, at: [-1, 0.06], pose: layer({ hx: 0.06, hh: 0.48, hyaw: -1.5, hpitch: 0.65, cpitch: 0.6, cyaw: -0.2, croll: -0.1, by: 0.05, broll: 0.18, byaw: -0.3, bpitch: 0.16, ro: 0.95, ru: 0.65, rf: -0.2, re: 0.6 }) },
  UR: { hand: -1, at: [0, 0.4], wild: 1, pose: layer({ hx: 0.03, hh: 0.62, hz: -0.06, hyaw: -1.05, hpitch: 0.45, cpitch: 0.5, cyaw: 0.4, by: 0.13, bz: 0.02, bpitch: 0.3, ro: 0.95, ru: 0.75, rf: -0.2, re: 0.6 }) },
  DL: { hand: -1, at: [1, 0.04], pose: layer({ hx: -0.06, hh: 0.8, hyaw: -1.3, hpitch: -0.2, cpitch: -0.22, cyaw: 0.5, croll: -0.42, lpitch: 0.12, bx: 0.25, by: 0.27, broll: 0.95, bpitch: 0.1, ro: 0.8, ru: 0.95, rf: 0.25, re: 0.5 }) },
  DR: { hand: 1, at: [1, 0.0], pose: layer({ hx: 0.12, hh: 0.45, hyaw: -1.3, hpitch: 0.72, cpitch: 0.7, cyaw: -0.1, croll: 0.1, by: 0.04, broll: -0.12, lo: 0.95, lu: 0.5, lf: 0.0, le: 0.6, lyw: -0.8, lz: 0.24, ryw: -2.0 }) },
};
/** The nose of a Smith hangs below the edge; every other tilt comes from the trick book. */

const clearance = (f) => DECK.half * Math.abs(Math.sin(f)) + 0.1 * (1 - Math.cos(f)) * 0.5;

export class Poser {
  constructor() {
    this.T = new Float64Array(N); this.X = new Float64Array(N); this.V = new Float64Array(N); this.G = new Float64Array(N);
    this.carry = this.back = 0; this.leg = 0.9; this.trunk = 0.49; this.w = { foot: 0, push: 0, slide: 0, brake: 0, manual: 0, nose: 0, grind: 0, tow: 0, air: 0, still: 0, grab: 0, load: 0, fly: 0 }; this.acc = [0, 0, 0]; this.vp = [0, 0, 0]; this.qp = [0, 0, 0, 1];
    this.hand = 0; this.handAt = [0, 0]; this.gk = 0; this.wild = 0; this.flip = 0; this.shove = 0; this.fresh = true; this.dir = 1; this.reset();
  }
  reset() { this.fresh = true; this.carry = this.back = 0; this.wet = this.sit = 0; this.gk = this.wild = this.sd = this.pp = this.restF = this.restS = 0; this.mn = 1; this.gp = null; this.gid = 'C'; for (const k in this.w) this.w[k] = 0; }
  /** The feet stop the board: remember how far it still had to go. */
  caught(id) { const d = TRICKS[id]; if (!d) return; const odd = d.shove % 2 ? -1 : 1; this.restF = d.flip ? (this.flip + d.flip * Math.PI * 2) * odd : 0; this.restS = d.shove ? this.shove + d.shove * Math.PI : 0; if (Math.abs(this.restF) > 3) this.restF = 0; if (Math.abs(this.restS) > 3) this.restS = 0; }
  /** Same picture, described from the other end of the board. */
  _turn() {
    const flipZ = (A, vel) => { const q = _s; q.set(A); const k = vel ? 0 : -Math.PI, g = (n) => q[C[n]]; for (const n of ['hz', 'hroll', 'cyaw', 'croll', 'lroll', 'leanz', 'bz', 'bpitch', 'byaw', 'pz']) A[C[n]] = -g(n); A[C.hyaw] = k - g('hyaw'); A[C.lyaw] = k - g('lyaw'); for (const [a, b] of [['l', 'r'], ['r', 'l']]) { for (const n of ['x', 'y', 'pt', 'o', 'u', 'f', 'e', 'curl']) A[C[a + n]] = g(b + n); A[C[a + 'z']] = -g(b + 'z'); A[C[a + 'yw']] = k - g(b + 'yw'); A[C[a + 'rl']] = -g(b + 'rl'); } };
    flipZ(this.X, false); flipZ(this.V, true);
  }
  mix(L, w) { if (w <= 0.001) return; const T = this.T; for (let i = 0; i < N; i++) if (L[i] === L[i]) T[i] += (L[i] - T[i]) * w; }

  /** v: snapshot. dt in seconds. After this X holds the pose, flip and shove the board's free spin. */
  update(dt, v) {
    const { T, w, X } = this, ground = v.mode === 'ground', air = v.mode === 'air', gr = v.mode === 'grind', dir = gr ? v.grindBack : v.dir, mx = v.goofy ? -1 : 1, t = v.time;
    if (dir !== this.dir) { this.dir = dir; if (!this.fresh) this._turn(); } const m = mx * dir;
    // what the rider feels: smoothed acceleration, and how fast the ground is curling up
    const q = v.q, a = this.acc, vp = this.vp, jump = this.fresh || dt <= 0;
    if (!jump) { const same = this.mode === v.mode && v.groundT > 0.05, k = damp(11, dt); for (let i = 0; i < 3; i++) { const d = same ? clamp((v.v[i] - vp[i]) / dt, -40, 40) : 0; a[i] += (d - a[i]) * k; } } else a[0] = a[1] = a[2] = 0;
    const qq = this.qp, dq = qq[3] * q[0] - qq[0] * q[3] - qq[1] * q[2] + qq[2] * q[1], cu = jump ? 0 : clamp(Math.abs(dq * 2 / dt), 0, 9); this.curl = jump ? 0 : this.curl + (cu - this.curl) * damp(10, dt); for (let i = 0; i < 4; i++) qq[i] = q[i]; for (let i = 0; i < 3; i++) vp[i] = v.v[i]; this.mode = v.mode;
    const go = (n, on, up, dn) => { w[n] = this.fresh ? +on : w[n] + (on - w[n]) * damp(on > w[n] ? up : dn, dt); return w[n]; };
    const sp = v.speed, s01 = clamp01(sp / 13), upy = v.up[1], steep = clamp01((1 - upy) * 1.5), steer = v.steer * m, spin = v.spinV * m, wind = v.wind * m, big = air ? clamp01((v.airT + Math.max(0, v.landIn) - 0.75) / 0.8) : 0, pushing = v.push >= 0;
    const idle = ground && sp < 0.35 && !pushing && v.crouch < 0.1 && v.brake < 0.4;

    T.set(RIDE); this.mix(FAST, s01); if (ground) this.mix(TUCK, ss(14, 23, sp) * (1 - clamp01(Math.abs(steer) * 1.3))); this.mix(STAND, go('still', idle ? 1 : 0, 4, 9));
    const breathe = Math.sin(t * 1.9), sway = Math.sin(t * 0.83) * 0.6 + Math.sin(t * 0.37 + 1) * 0.4; T[C.hh] += breathe * 0.004; T[C.cpitch] += breathe * 0.012; T[C.hz] += sway * 0.018; T[C.hroll] += sway * 0.03; T[C.croll] -= sway * 0.035; T[C.lyaw] += Math.sin(t * 0.61) * 0.1; T[C.lu] += breathe * 0.012; T[C.ru] += breathe * 0.012;

    if (ground) this._ground(v, steer, steep, sp);
    this._idle(w.still, t, v);
    const ld = clamp01(v.crouch * 1.06); this.mix(LOAD, go('load', ground || gr ? ld : 0, 30, 20) * (gr ? 0.7 : 1));
    if (w.load > 0.01) { T[C.cyaw] -= wind * 0.75 * w.load; T[C.hyaw] -= wind * 0.22 * w.load; T[C.lf] += wind * 0.4 * w.load; T[C.rf] -= wind * 0.4 * w.load; }

    // pushing: the back foot walks the ground
    const pu = go('push', ground && pushing ? 1 : 0, 16, 9); if (pushing) this.pp = v.push;
    if (pu > 0.002) this._push(pu, sp);
    // stopping
    const sl = go('slide', v.slide ? 1 : 0, 13, 9); if (v.slide) this.sd = v.slide * m; if (sl > 0.002) { this.mix(SLIDE, sl); const y = this.sd * 1.28 * sl; T[C.byaw] += y; T[C.hyaw] += y * 0.92; T[C.croll] += this.sd * -0.12 * sl; T[C.rrl] += 0.06 * sl; T[C.lu] += 0.05 * Math.sin(t * 21) * sl; }
    const br = go('brake', ground && !v.slide ? clamp01(v.brake) : 0, 10, 8); this.mix(BRAKE, br * (1 - sl)); if (br > 0.01 && sp > 0.6) { const j = Math.sin(t * 46) * 0.006 * br; T[C.ry] += Math.abs(j); T[C.hh] += j * 0.5; }
    // balancing on two wheels
    const mt = go('manual', v.manual !== 0 && ground ? 1 : 0, 15, 14); if (v.manual) this.mn = v.manual;
    if (mt > 0.002) {
      const n = this.mn, b = Math.sin(t * 5.3) * 0.5 + Math.sin(t * 8.9 + 1) * 0.35; this.mix(MANUAL, mt); T[C.bpitch] += n * (0.215 + b * 0.028) * mt; T[C.pz] += -n * DECK.truck * mt; T[C.py] += (DECK.wheel - T[C.py]) * mt; T[C.hz] += (-n * 0.165 + b * 0.02) * mt; T[C.croll] += n * -0.05 * mt + b * 0.06 * mt; T[C.hroll] += b * 0.05 * mt;
      T[C.lu] += b * 0.2 * mt; T[C.ru] -= b * 0.2 * mt; if (n < 0) { T[C.lz] += 0.09 * mt; T[C.rz] += 0.09 * mt; T[C.cpitch] += 0.08 * mt; T[C.hyaw] += 0.15 * mt; }
    }
    const tw = go('tow', v.tow ? 1 : 0, 13, 9); if (v.tow) this.tside = v.towX * m; if (tw > 0.002) { this.mix(TOW, tw); const b = Math.sin(t * 7.3) * 0.5 + Math.sin(t * 12.1 + 1) * 0.3; T[C.hz] += b * 0.012 * tw; T[C.ru] += b * 0.1 * tw; T[C.lo] -= clamp(this.tside || 0, -1.5, 1.5) * 0.24 * tw; T[C.hyaw] -= clamp(this.tside || 0, -1.5, 1.5) * 0.12 * tw; }
    const gd = go('grind', gr ? 1 : 0, 22, 14); if (gr) { this.gid = v.grind; this.gside = v.grindSide * m; } if (gd > 0.002) this._grind(gd, v, gr, t);
    const ar = go('air', air ? 1 : 0, 26, 12); if (ar > 0.002) this._air(ar, v, spin, big, dt); else this.gk = this.wild = 0;

    const on = v.mode === 'foot', ft = go('foot', on ? 1 : 0, 15, 11); this.carry = this.fresh ? +on : clamp01(this.carry + (on ? dt / 0.34 : -dt / 0.2)); const pack = on && (v.swim || v.mount && v.kind !== 'train' && v.kind !== 'beluga'); this.back = this.fresh ? +!!pack : clamp01(this.back + (pack ? dt / 0.35 : -dt / 0.3)); if (ft > 0.002) this._foot(ft, v);

    // landings press the whole body down, sketchy ones shake it
    const sq = v.squash; T[C.hh] += clamp(sq, -0.33, 0.12) * (ground ? 1.05 : 0.5); if (sq < 0) { T[C.cpitch] -= sq * 0.9; T[C.hx] -= sq * 0.16; T[C.lu] += sq * 0.9; T[C.ru] += sq * 0.9; T[C.lpitch] -= sq * 0.5; }
    if (v.sketch > 0 && !air) { const k = v.sketch * v.sketch, s = Math.sin(t * 19), c = Math.sin(t * 14 + 1); T[C.croll] += k * 0.42 * s; T[C.hroll] += k * 0.18 * c; T[C.hz] += k * 0.07 * c; T[C.lu] += k * (0.75 + 0.5 * s); T[C.ru] += k * (0.75 - 0.5 * s); T[C.lo] += k * 0.3; T[C.ro] += k * 0.3; T[C.broll] += k * 0.05 * s; T[C.hh] -= k * 0.05; }
    this._gaze(v, mx, dir, air, gr);

    // chase the target
    const snap = this.fresh ? 0 : air && v.airT < 0.34 ? 1.75 : air ? 1.25 : ground && v.groundT < 0.22 && v.time > 0.3 ? 1.35 : 1, V = this.V;
    if (!snap) { X.set(T); V.fill(0); this.fresh = false; } else for (let left = Math.min(dt, 0.1); left > 1e-5;) { const h = Math.min(left, 1 / 120); left -= h; for (let i = 0; i < N; i++) { const o = OMEGA[i] * (w.foot > 0.6 && i >= C.lx && i <= C.rrl ? 2.1 : i === C.byaw || i === C.lyaw ? 1 : i >= C.lo && i <= C.re ? Math.min(snap, 1.25) : snap); V[i] += ((T[i] - X[i]) * o * o - 2 * ZETA[i] * o * V[i]) * h; X[i] += V[i] * h; } }

    // the free spin of the board, always the way the trick's name says; what was left at an early catch dies away fast
    const def = v.trick && TRICKS[v.trick], fade = Math.exp(-28 * dt); this.restF *= fade; this.restS *= fade; this.flip = def ? -Math.sign(def.flip) * Math.abs(v.flip) : this.restF; this.shove = def ? -Math.sign(def.shove) * Math.abs(v.shove) : this.restS;
    this.lift = clearance(this.flip) + 0.055 * Math.sqrt(Math.abs(Math.sin(this.shove))) * (def ? 1 : 0);
  }

  _ground(v, steer, steep, sp) {
    const { T, acc } = this, q = v.q, mx = v.goofy ? -1 : 1, ax = acc[0], ay = acc[1] + 13, az = acc[2];
    // stand along the pull you actually feel: into carves, upright on banks, square to the wall when it presses back
    const x = -q[0], y = -q[1], z = -q[2], qw = q[3], tx = 2 * (y * az - z * ay), ty = 2 * (z * ax - x * az), tz = 2 * (x * ay - y * ax), lx = (ax + qw * tx + y * tz - z * ty) * mx, ly = ay + qw * ty + z * tx - x * tz, lz = (az + qw * tz + x * ty - y * tx) * this.dir, soft = v.wallride ? 0.8 : 0.72;
    T[C.leanx] += clamp(Math.atan2(lx, Math.max(3, ly)) * soft, -0.62, 0.62); T[C.leanz] += clamp(Math.atan2(lz, Math.max(3, ly)) * soft, -0.6, 0.6);
    const s = clamp(steer, -1, 1), k = clamp01(sp / 5), c = Math.abs(s) * k; T[C.hh] -= c * 0.09; T[C.cyaw] -= s * k * 0.3; T[C.hyaw] -= s * k * 0.1; T[C.hx] -= s * k * 0.05; T[C.cpitch] += s * k * 0.16; T[C.broll] += s * k * 0.13;      // toe side turns fold forward, heel side turns sit back
    T[C.lo] += c * 0.3; T[C.ro] += c * 0.3; T[C.lu] += c * 0.24 + s * k * -0.05; T[C.ru] += c * 0.3; T[C.lyaw] -= s * k * 0.38; T[C.lrl] += s * k * 0.05;
    const press = clamp01((this.curl - 0.6) / 3.2); T[C.hh] += -0.13 * steep * (1 - press) + press * 0.05 * (steep > 0.03 ? 1 : 0); T[C.lu] += steep * 0.22 - press * 0.12; T[C.ru] += steep * 0.3 - press * 0.12; T[C.lo] += steep * 0.2; T[C.ro] += steep * 0.2;
    if (v.wallride) { T[C.hh] -= 0.1; T[C.lo] = 0.9; T[C.ro] = 0.95; T[C.lu] = 0.25; T[C.ru] = 0.1; } if (v.liftT > 0) T[C.lpitch] -= 0.35;
  }

  /** Standing about: look round, stretch, tap the tail, scratch the head. Chosen by the clock, so replays agree. */
  _idle(k, t, v) {
    const { T } = this; if (k < 0.01) return; const P = 6.5, n = Math.floor(t / P), u = t / P - n, r = (Math.imul(n + 3, 2654435761) >>> 0) / 4294967296, id = Math.floor(r * 4), e = ss(0.1, 0.24, u) * (1 - ss(0.68, 0.82, u)) * k * clamp01((v.groundT - 1.2) * 2), s = Math.sin;
    T[C.hz] += s(t * 0.9) * 0.028 * k; T[C.hroll] += s(t * 0.9) * 0.06 * k;
    if (id === 0) { T[C.lyaw] += s(u * 13) * 0.85 * e - 0.4 * e; T[C.lpitch] += 0.05 * e; T[C.cyaw] += s(u * 13 - 0.4) * 0.2 * e; }
    else if (id === 1) { T[C.lo] += (0.12 - T[C.lo]) * e; T[C.lu] += (0.96 - T[C.lu]) * e; T[C.lf] += (0.1 - T[C.lf]) * e; T[C.ro] += (0.12 - T[C.ro]) * e; T[C.ru] += (0.96 - T[C.ru]) * e; T[C.rf] += (0.1 - T[C.rf]) * e; T[C.cpitch] -= 0.24 * e; T[C.lpitch] -= 0.3 * e; T[C.croll] += s(t * 2.4) * 0.16 * e; T[C.lid] += 0.7 * e; T[C.hh] += 0.012 * e; }
    else if (id === 2) { const b = Math.max(0, s(t * 9)) ** 2 * e; T[C.bpitch] += 0.24 * b; T[C.pz] -= DECK.truck * e; T[C.rz] -= 0.07 * e; T[C.rpt] += 0.1 * b; T[C.hz] -= 0.02 * e; T[C.lpitch] += 0.42 * e; T[C.lyaw] -= 0.6 * e; }
    else { T[C.ro] += (0.05 - T[C.ro]) * e; T[C.ru] += (0.72 - T[C.ru]) * e; T[C.rf] += (0.3 + s(t * 15) * 0.05 - T[C.rf]) * e; T[C.re] += 0.8 * e; T[C.lroll] += 0.2 * e; T[C.lpitch] += 0.16 * e; T[C.rcurl] += 0.3 * e; }
  }

  _push(k, sp) {
    const { T, G } = this, p = this.pp, S = STRIDE; G.set(PUSH); let i = 0; while (i < S.length - 2 && S[i + 1][0] < p) i++; const a = S[i], b = S[i + 1], u = (p - a[0]) / (b[0] - a[0]), e = i === 3 || i === 4 ? u : smooth(u);
    G[C.rx] = lerp(a[1], b[1], e); G[C.ry] = lerp(a[2], b[2], e); G[C.rz] = lerp(a[3], b[3], e); G[C.ryw] = lerp(a[4], b[4], e); G[C.rpt] = lerp(a[5], b[5], e); G[C.rrl] = 0;
    const sw = Math.cos((p - 0.24) * Math.PI * 2), drive = ss(0.26, 0.5, p) * (1 - ss(0.62, 0.86, p)); G[C.lf] = 0.16 + 0.5 * sw; G[C.rf] = 0.12 - 0.5 * sw; G[C.lu] += 0.14 * Math.max(0, sw); G[C.ru] += 0.14 * Math.max(0, -sw); G[C.cyaw] = -0.05 - 0.26 * sw; G[C.hyaw] = -0.42 + 0.14 * sw; G[C.croll] = 0.05 * sw;
    G[C.hh] = 0.87 - 0.045 * sw + 0.03 * drive; G[C.cpitch] = 0.24 + 0.12 * drive + 0.1 * clamp01(sp / 9); G[C.hz] = 0.07 + 0.05 * drive; G[C.lyaw] = 0; G[C.lpitch] = 0.02; this.mix(G, k);
  }

  /** Walking and running from one phase; jumping, sliding down ramps and climbing on top of it. */
  _foot(k, v) {
    const { T, G } = this, live = v.mode === 'foot', t = v.time, m = v.goofy ? -1 : 1, n = v.n, f = v.f; if (live) { this.fs = Math.hypot(v.v[0], v.v[2]); this.fp = v.walk; } const sp = this.fs || 0, ph = this.fp || 0, run = ss(2, 4.8, sp), mv = ss(0.2, 1, sp), c = Math.cos(ph * Math.PI * 2);
    G.set(EASE); const breathe = Math.sin(t * 1.9), look = Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1), still = 1 - mv; G[C.hx] += Math.sin(t * 0.6) * 0.03 * still; G[C.hroll] = Math.sin(t * 0.6) * 0.035 * still; G[C.croll] = -Math.sin(t * 0.6) * 0.04 * still; G[C.cpitch] += breathe * 0.012; G[C.lu] += breathe * 0.012; G[C.lyaw] = look * 0.75 * still; G[C.cyaw] = look * 0.16 * still;
    if (mv > 0) {
      const duty = lerp(0.62, 0.37, run), A = stride(sp) * duty / 2, high = lerp(0.075, 0.2, run);
      for (const [s, u0] of [[1, 0], [-1, 0.5]]) {
        const u = (ph + u0) % 1, i = s > 0 ? C.lx : C.rx; let z, y = 0, heel;
        if (u < duty) { const q = u / duty; z = A * (1 - 2 * q); heel = 0.75 * ss(0.62, 1, q) - lerp(0.3, 0.12, run) * (1 - ss(0, 0.2, q)); } else { const q = (u - duty) / (1 - duty); z = lerp(-A, A, smooth(q)); y = high * Math.sin(Math.PI * q ** lerp(0.85, 0.62, run)); heel = lerp(0.75, 1.15, run) * (1 - ss(0.05, 0.7, q)) - lerp(0.3, 0.12, run) * ss(0.7, 1, q); }
        G[i] = lerp(G[i], s * lerp(0.085, 0.055, run), mv); G[i + 1] += y * mv; G[i + 2] = lerp(G[i + 2], z - 0.02 * run, mv); G[i + 3] = lerp(G[i + 3], s * 0.08, mv); G[i + 4] = heel * mv;
      }
      G[C.hh] = lerp(G[C.hh], lerp(0.888, 0.838 + 0.03 * Math.cos((ph - 0.43) * Math.PI * 4), run), mv); G[C.hyaw] -= c * lerp(0.13, 0.2, run) * mv; G[C.cyaw] += c * lerp(0.2, 0.36, run) * mv; G[C.hroll] += Math.sin(ph * Math.PI * 2) * 0.05 * mv; G[C.hx] += Math.sin(ph * Math.PI * 2) * 0.018 * (1 - run) * mv; G[C.hpitch] += 0.17 * run; G[C.cpitch] += 0.1 * run; G[C.lpitch] -= 0.04 * run;
      G[C.lf] = lerp(G[C.lf], lerp(0.05 - 0.34 * c, 0.26 - 0.5 * c, run), mv); G[C.lu] = lerp(G[C.lu], lerp(-0.92, -0.6 + 0.12 * Math.max(0, -c), run), mv); G[C.lo] = lerp(G[C.lo], lerp(0.17, 0.3, run), mv); G[C.lcurl] = lerp(G[C.lcurl], lerp(0.5, 1, run), mv); G[C.rf] += c * lerp(0.07, 0.12, run) * mv; G[C.ro] += 0.03 * run;
    }
    this.T = G; const air = live && v.footAir > 0 && !v.mount; this.leap = this.fresh ? +air : (this.leap || 0) + (air - (this.leap || 0)) * 0.25; if (this.leap > 0.01) { this.mix(LEAP, this.leap * ss(-2, 1.5, v.v[1])); this.mix(DROP, this.leap * (1 - ss(-4, 0.5, v.v[1]))); const w = this.leap * clamp01((-v.v[1] - 7) / 4); G[C.lu] += w * 0.6 * Math.sin(t * 13); G[C.lf] += w * 0.6 * Math.cos(t * 13); }
    this.slip = this.fresh ? v.skid : (this.slip || 0) + ((live ? v.skid : 0) - (this.slip || 0)) * 0.2; if (this.slip > 0.01) { this.mix(SKID, this.slip); G[C.lu] += Math.sin(t * 11) * 0.12 * this.slip; }
    if (live && v.climb > 0) {                              // hands on the edge, one knee up, press, stand
      const u = v.climb, e = Math.min(1, u * 6) * (1 - ss(0.8, 1, u)), y = v.climbH * (1 - smooth(u / 0.72)), up = clamp((y - 1.2) / 0.47, -0.95, 1.1), kn = ss(0.2, 0.55, u); G[C.hh] = lerp(G[C.hh], 0.74, e); G[C.hpitch] = lerp(G[C.hpitch], 0.15 + 0.5 * kn, e); G[C.cpitch] = lerp(G[C.cpitch], 0.35, e); G[C.lpitch] = lerp(G[C.lpitch], -0.2, e);
      for (const a of ['l', 'r']) { G[C[a + 'u']] = lerp(G[C[a + 'u']], a === 'l' ? up : Math.max(-0.85, up - 0.25), e); G[C[a + 'f']] = lerp(G[C[a + 'f']], 0.62 * (1 - 0.6 * kn), e); G[C[a + 'o']] = lerp(G[C[a + 'o']], 0.2, e); } G[C.lcurl] = lerp(G[C.lcurl], 0.7, e); G[C.ly] = lerp(G[C.ly], FLOOR + 0.42 * kn, e); G[C.lz] = lerp(G[C.lz], 0.08 + 0.2 * kn, e); G[C.ry] = lerp(G[C.ry], FLOOR + 0.05, e); G[C.rz] = lerp(G[C.rz], -0.1, e); G[C.rpt] = lerp(G[C.rpt], 0.6, e); G[C.lpt] = lerp(G[C.lpt], 0, e);
    } else if (live && !air && !v.swim && !v.mount) {       // soles follow the slope
      const sz = -(n[0] * f[0] + n[2] * f[2]) / Math.max(0.35, n[1]), sx = -(n[0] * f[2] - n[2] * f[0]) / Math.max(0.35, n[1]) * m; for (const i of [C.lx, C.rx]) { G[i + 1] += clamp(sz * G[i + 2] + sx * G[i], -0.24, 0.24); G[i + 4] -= clamp(Math.atan(sz), -0.6, 0.6) * (1 - this.slip) * 0.8; } G[C.hpitch] += clamp(sz, -0.5, 0.7) * 0.22; G[C.hh] -= Math.abs(clamp(sz, -0.6, 0.6)) * 0.05;
    }
    const step = (n, on, r) => (this[n] = this.fresh ? +on : (this[n] || 0) + (on - (this[n] || 0)) * r); if (step('wet', live && v.swim && !v.climb ? 1 : 0, 0.13) > 0.01) this._swim(this.wet, v, sp, ph, t); if (live && v.mount) this.seat = v.kind; if (step('sit', live && v.mount && !v.ashore && v.kind !== 'train' && v.kind !== 'beluga' ? 1 : 0, 0.2) > 0.01) { const R = RIDEKIT[this.seat]?.pose, as = R?.type || this.seat; if (as === 'stand') this._stand(this.sit, v, t, R || {}); else if (as === 'surf') this._surf(this.sit, v, t); else if (as === 'horse' || as === 'ride' || !as) this._ride(this.sit, v, t); else if (as === 'glider' || as === 'glide' || as === 'jet') this._glide(this.sit, v, t); else this._drive(this.sit, v, t); }
    this.T = T; for (let i = 0; i < N; i++) T[i] += (G[i] - T[i]) * k;
  }
  /** Arms are posed from the shoulders' own tilt: this asks for a hand by the world's up and forward instead. */
  _hand(G, a, o, up, fw, tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); G[C[a + 'o']] = o; G[C[a + 'u']] = up * c + fw * s; G[C[a + 'f']] = fw * c - up * s; }
  /** Treading water when still, front crawl when going somewhere. */
  _swim(k, v, sp, ph, t) {
    const H = _w; H.set(this.G); const go = Math.max(ss(0.5, 1.9, sp), clamp01(v.burst * 1.6), v.dive ? 0.86 : 0, v.plunge ? 1 : 0), w = (v.dive && sp < 1 ? t * 0.55 : ph) * Math.PI * 2, top = DEPTH - DECK.top, tr = t * 3.4;
    // upright: sculling hands, bicycle legs
    const A = {}, F = {}; A.hh = (top + 0.09 - this.trunk + 0.025 * Math.sin(tr)) / this.leg; A.hz = -0.04; A.hpitch = 0.12; A.cpitch = 0.08; A.lpitch = -0.12; A.hyaw = 0; A.cyaw = 0.06 * Math.sin(tr * 0.5); A.croll = 0; A.lyaw = 0.4 * Math.sin(t * 0.5);
    // prone: hips just under the surface
    F.hh = (top - 0.02 + 0.03 * Math.sin(w * 2)) / this.leg; F.hz = -0.3; F.hpitch = 1.32; F.cpitch = 0.1; F.lpitch = 0.42; F.hyaw = 0; F.cyaw = -0.42 * Math.sin(w); F.croll = 0; F.lyaw = 0;
    for (const n in A) H[C[n]] = lerp(A[n], F[n], go); H[C.hroll] = 0;
    for (const [a, s, q] of [['l', 1, w], ['r', -1, w + Math.PI]]) {
      const c = Math.cos(tr + s), d = Math.sin(tr + s), y = Math.sin(q), up = y > 0 ? -0.62 * y : -0.5 * y, tilt = 0.45 * lerp(0.2, 1.42, go); this._hand(H, a, lerp(0.72 + 0.16 * c, y > 0 ? 0.1 : 0.12 - 0.3 * y, go), lerp(-0.36 + 0.07 * d, up, go), lerp(0.34 + 0.2 * d, 0.9 * Math.cos(q) + 0.05, go), tilt); H[C[a + 'e']] = lerp(0.3, 0.5, go); H[C[a + 'curl']] = 0.12;
      const e = tr * 0.9 + (s > 0 ? 0 : Math.PI), kick = Math.sin(w * 3 + (s > 0 ? 0 : Math.PI)); H[C[a + 'x']] = s * lerp(0.13, 0.075, go); H[C[a + 'y']] = lerp(top + 0.09 - this.trunk - 0.84 * this.leg + 0.13 * Math.max(-0.2, Math.sin(e)), top - 0.16 + 0.12 * kick, go); H[C[a + 'z']] = lerp(0.02 + 0.17 * Math.cos(e), -1.02, go); H[C[a + 'yw']] = s * 0.1; H[C[a + 'pt']] = lerp(0.35, 1.25 + 0.2 * kick, go); H[C[a + 'rl']] = 0;
    }
    if (v.dive && !v.plunge) {                                 // the sword hand leads: held forward, and thrust out
      const jab = v.stab > 0 ? Math.sin((1 - v.stab / 0.4) * Math.PI) : 0; this._hand(H, 'r', 0.14, lerp(-0.12, 0.06, jab), lerp(0.55, 1.05, jab), 0.45 * 1.42); H[C.re] = lerp(0.6, 0.05, jab); H[C.rcurl] = 1.3; }
    if (v.plunge) {                                            // going in: a straight line from fingertips to toes
      H[C.cyaw] = 0; H[C.lpitch] = 0.25; for (const [a, s] of [['l', 1], ['r', -1]]) { this._hand(H, a, 0.09, 0.1, 1.05, 0.45 * 1.42); H[C[a + 'e']] = 0.05; H[C[a + 'x']] = s * 0.07; H[C[a + 'y']] = top - 0.14; H[C[a + 'z']] = -1.05; H[C[a + 'pt']] = 1.35; }
    }
    H[C.flare] = 0.1; const { G } = this; for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }
  /** Under the wing: hands on the frame and legs running on the ground, stretched out flat in the air. */
  _glide(k, v, t) {
    const H = _w, { G } = this, live = !!v.mount, suit = this.seat === 'jet'; H.set(G); if (live) { this.gliding = v.footAir > 0.12 ? (suit ? Math.min(1, 0.25 + Math.abs(v.pace) / 30) : 1) : 0; this.pace0 = v.pace; }
    this.flat = this.fresh ? this.gliding || 0 : (this.flat || 0) + ((this.gliding || 0) - (this.flat || 0)) * 0.12; const f = this.flat, sp = Math.abs(this.pace0 || 0), mv = clamp01(sp / 1.5) * (1 - f), ph = t * (4 + sp * 1.1);
    H[C.hx] = 0; H[C.hh] = lerp(0.88, (1.05 - DECK.top) / this.leg, f); H[C.hz] = lerp(-0.02, -0.28, f); H[C.hyaw] = 0; H[C.hpitch] = lerp(0.1 + 0.03 * sp, 1.34, f); H[C.hroll] = 0; H[C.cyaw] = 0; H[C.cpitch] = lerp(0.08, 0.08, f); H[C.croll] = 0; H[C.lyaw] = Math.sin(t * 0.43) * 0.35 * (1 - mv); H[C.lpitch] = lerp(0.02, 0.5, f); H[C.lroll] = 0; H[C.leanx] = H[C.leanz] = 0;
    for (const [a, s] of [['l', 1], ['r', -1]]) {
      const step = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * mv; H[C[a + 'x']] = s * lerp(0.11, 0.09, f); H[C[a + 'y']] = lerp(FLOOR + 0.13 * Math.max(0, Math.cos(ph + (s > 0 ? 0 : Math.PI))) * mv, 1.02 - DECK.top + 0.02 * Math.sin(t * 2 + s), f); H[C[a + 'z']] = lerp(0.3 * step, -1.02, f); H[C[a + 'yw']] = s * 0.12; H[C[a + 'pt']] = lerp(0, 1.25, f); H[C[a + 'rl']] = 0;
      this._hand(H, a, lerp(0.24, 0.18, f), lerp(-0.05, -0.42, f), lerp(0.56, 0.52, f), 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = 0.4; H[C[a + 'curl']] = 1.15;
      if (suit) { this._hand(H, a, lerp(0.3, s > 0 ? 0.1 : 0.34, f), lerp(-0.5, s > 0 ? 0.08 : -0.1, f), lerp(0.08, s > 0 ? 1.05 : -0.75, f), 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = lerp(0.25, 0.06, f); H[C[a + 'curl']] = 1.3; }     // one fist out in front
    }
    H[C.flare] = 0; for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }
  /** Side on and low over the board, arms out for balance; lower still when the wave has them. */
  _surf(k, v, t) {
    const H = _w, { G } = this, live = !!v.mount; H.set(G); if (live) { this.up0 = v.surfing; this.whl = (this.whl || 0) + (v.wheel - (this.whl || 0)) * 0.2; }
    const w = this.whl || 0, up = this.up0 ? 1 : 0, b = Math.sin(t * 2.3) * 0.015, top = 0.12 - DECK.top;
    H[C.hx] = 0.02; H[C.hh] = (top + lerp(0.82, 0.64, up) + b) / this.leg; H[C.hz] = -0.02; H[C.hyaw] = -1.2; H[C.hpitch] = 0.2 + 0.1 * up; H[C.hroll] = w * 0.16; H[C.cyaw] = -0.12; H[C.cpitch] = 0.18 + 0.12 * up; H[C.croll] = w * 0.24; H[C.lyaw] = 1.2; H[C.lpitch] = -0.08; H[C.lroll] = 0; H[C.leanx] = H[C.leanz] = 0;
    for (const [a, s] of [['l', 1], ['r', -1]]) { H[C[a + 'x']] = -0.01; H[C[a + 'y']] = top; H[C[a + 'z']] = s * 0.38; H[C[a + 'yw']] = s > 0 ? -1.2 : -1.55; H[C[a + 'pt']] = 0; H[C[a + 'rl']] = 0; this._hand(H, a, 0.62, -0.22 - 0.1 * s * w + b * 4, s > 0 ? 0.12 : -0.08, 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = 0.22; H[C[a + 'curl']] = 0.6; }
    H[C.flare] = 0.3 * up; for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }
  /** Behind the wheel or at the stick: sat back, feet forward, hands busy. */
  _drive(k, v, t) {
    const H = _w, { G } = this, R = RIDEKIT[this.seat]?.pose, on = this.seat === 'squid', boat = on || this.seat === 'boat' || R?.type === 'boat', car = boat || this.seat === 'car' || R?.type === 'car', m = car && !boat ? (v.goofy ? -1 : 1) : 0, live = !!v.mount; H.set(G); if (live) { this.whl = (this.whl || 0) + (v.wheel * (v.goofy ? -1 : 1) - (this.whl || 0)) * 0.3; this.hv = car && !boat ? spring(v) : 0; } const hull = boat && !on && live ? hullOf(v) : null; if (hull) this.hs = hull.paddles ? 0.2 : 0.66; const w = this.whl || 0, up = this.hv || 0, x = R?.x ?? (car ? 0.38 * m : 0), pad = boat && !on && hull?.paddles ? 1 : 0, stroke = (v.walk || 0) * Math.PI * 2, seat = R?.seat ?? (on ? 1.82 : boat ? (this.hs ?? 0.66) : car ? 0.55 : 1.09), b = Math.sin(t * 1.9) * 0.012;
    H[C.hx] = x; H[C.hh] = (seat - DECK.top + up) / this.leg; H[C.hz] = R?.z ?? (car ? -0.2 : 0.2); H[C.hyaw] = 0; H[C.hpitch] = R?.lean ?? -0.2; H[C.hroll] = 0; H[C.cyaw] = 0; H[C.cpitch] = 0.06 + b; H[C.croll] = w * 0.12; H[C.lyaw] = -w * 0.35 + (Math.abs(v.pace) < 1 ? Math.sin(t * 0.43) * 0.45 : 0); H[C.lpitch] = car ? 0.06 : 0.14; H[C.lroll] = w * 0.08; H[C.leanx] = H[C.leanz] = 0;
    for (const [a, s] of [['l', 1], ['r', -1]]) { H[C[a + 'x']] = x + s * (R?.splay ?? 0.11); H[C[a + 'y']] = (R?.feet ?? (on ? 1.5 : boat ? 0.4 : car ? 0.3 : 0.78)) - DECK.top + up; H[C[a + 'z']] = R?.footz ?? (car ? 0.5 : 0.76); H[C[a + 'yw']] = s * 0.12; H[C[a + 'pt']] = -0.45; H[C[a + 'rl']] = 0; const q = car ? w * 0.2 * s : 0; const dig = pad ? Math.sin(stroke + (s > 0 ? 0 : Math.PI)) : 0; this._hand(H, a, R?.hands?.[0] ?? (pad ? 0.08 : car ? -0.08 : -0.1), R?.hands?.[1] ?? (pad ? -0.3 - 0.22 * dig : car ? -0.27 - q : -0.42), R?.hands?.[2] ?? (pad ? 0.56 + 0.16 * Math.cos(stroke + (s > 0 ? 0 : Math.PI)) : car ? 0.66 : 0.6), 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = 0.3; H[C[a + 'curl']] = 1.15; } H[C.flare] = 0;
    for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }
  /** Stood up in something: a basket, a gondola, a footplate. Hands on the rail or the wheel. */
  _stand(k, v, t, R) {
    const H = _w, { G } = this; H.set(G); const top = (R.seat ?? 0) - DECK.top, b = Math.sin(t * 1.7) * 0.008, x = R.x ?? 0, z = R.z ?? 0, h = R.hands || [0.02, -0.22, 0.42];
    H[C.hx] = x; H[C.hh] = (top + 0.86 + b) / this.leg; H[C.hz] = z; H[C.hyaw] = 0; H[C.hpitch] = R.lean ?? 0.06; H[C.hroll] = 0; H[C.cyaw] = 0; H[C.cpitch] = 0.06 + b; H[C.croll] = 0; H[C.lyaw] = Math.sin(t * 0.43) * 0.4; H[C.lpitch] = 0.02; H[C.lroll] = 0; H[C.leanx] = H[C.leanz] = 0;
    for (const [a, s] of [['l', 1], ['r', -1]]) { H[C[a + 'x']] = x + s * 0.14; H[C[a + 'y']] = top; H[C[a + 'z']] = z + s * 0.04; H[C[a + 'yw']] = s * 0.2; H[C[a + 'pt']] = 0; H[C[a + 'rl']] = 0; this._hand(H, a, h[0], h[1], h[2], 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = 0.35; H[C[a + 'curl']] = 1.1; }
    H[C.flare] = 0; for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }
  /** In the saddle: seat follows the back, stirrups follow the ribs, hands stay at the reins. */
  _ride(k, v, t) {
    const H = _w, { G } = this; H.set(G); const live = !!v.mount; if (live) { this.gp0 = v.pace; this.gp1 = v.walk; } const g = gait(this.gp0 || 0, this.gp1 || 0), fly = live && v.footAir > 0.04 ? 1 : 0; this.jmp = this.fresh ? fly : (this.jmp || 0) + (fly - (this.jmp || 0)) * 0.16; const j = this.jmp, bob = g.bob * (1 - fly), rock = g.rock * (1 - fly), lean = lerp(0.03, 0.5, g.run) + 0.32 * j, breathe = Math.sin(t * 1.9);
    H[C.hx] = 0; H[C.hh] = (1.605 - DECK.top + bob + 0.055 * g.run + 0.1 * j) / this.leg; H[C.hz] = -0.13 - 0.5 * rock - 0.06 * g.run; H[C.hyaw] = 0; H[C.hpitch] = lean * 0.8 - rock * 0.5; H[C.hroll] = 0; H[C.cyaw] = 0; H[C.cpitch] = 0.06 + lean * 0.35 + breathe * 0.012; H[C.croll] = 0; H[C.lyaw] = (1 - g.on) * Math.sin(t * 0.43) * 0.5; H[C.lpitch] = 0.05; H[C.lroll] = 0; H[C.leanx] = H[C.leanz] = 0;
    for (const [a, s] of [['l', 1], ['r', -1]]) { H[C[a + 'x']] = s * 0.345; H[C[a + 'y']] = Math.max(0.835, 1.6 - 0.86 * this.leg) - DECK.top + bob; H[C[a + 'z']] = 0.06; H[C[a + 'yw']] = s * 0.32; H[C[a + 'pt']] = -0.12; H[C[a + 'rl']] = 0; this._hand(H, a, -0.13, -0.5 - 0.1 * lean, 0.62 - 0.38 * lean, 0.45 * (H[C.hpitch] + H[C.cpitch])); H[C[a + 'e']] = 0.35; H[C[a + 'curl']] = 1.15; } H[C.flare] = 0;
    for (let i = 0; i < N; i++) G[i] += (H[i] - G[i]) * k;
  }

  _grind(k, v, live, t) {
    const { T, G } = this, id = this.gid, d = GRINDS[id] || GRINDS.C, pitch = d.pitch * Math.PI / 180, z = d.shift, side = d.slide ? 1 : 0, bal = Math.sin(t * 6.1) * 0.5 + Math.sin(t * 9.7 + 2) * 0.4;
    G.set(GRIND); const yc = side ? deckY(0, z) - 0.0155 : 0.05; G[C.py] = yc; G[C.pz] = z; G[C.by] = -yc + (side ? -0.012 : 0.015); G[C.bz] = -z; G[C.bpitch] = pitch; G[C.broll] = bal * 0.02; G[C.hz] = -z * 0.25 + bal * 0.015; G[C.hh] = side ? 0.72 : 0.76; G[C.croll] = bal * 0.08; G[C.lu] += bal * 0.16; G[C.ru] -= bal * 0.16; G[C.bx] = 0; G[C.byaw] = 0;
    if (z > 0) { G[C.lz] = 0.25; G[C.rz] = -0.2; G[C.cpitch] += 0.08; } else if (z < 0) { G[C.rz] = -0.31; G[C.lz] = 0.17; G[C.hh] -= 0.03; }
    if (side && live) { const s = this.tx || 0; G[C.cyaw] = clamp(0.28 + s * -0.6, -0.55, 0.85); G[C.leanx] = clamp(-s * 0.16, -0.2, 0.2); G[C.hyaw] = -1.3; }
    if (v.grindT < 0.18 && live) G[C.hh] -= 0.1 * (1 - v.grindT / 0.18); this.mix(G, k);
  }

  _air(k, v, spin, big, dt) {
    const { T, G } = this, t = v.airT, L = v.landIn < 0 ? 3 : v.landIn, live = v.mode === 'air'; if (!live) { this.mix(AIR, k * 0.5); this._grab(0, v, dt); return; }
    G.set(T); this.T = G;                                           // build the flight pose apart, then fade it in
    const tuck = v.popped ? ss(0.07, 0.2, t) : ss(0, 0.22, t); if (v.popped && !v.vert) this.mix(POP, ss(0, 0.03, t)); this.mix(AIR, tuck); this.mix(OPEN, big * ss(0.18, 0.5, t));
    G[C.leanx] *= 1 - tuck; G[C.leanz] *= 1 - tuck; const nol = v.nollie ? -1 : 1, flipping = v.trick && v.trick !== 'ollie';
    if (v.popped && !v.vert) {
      const quick = flipping ? 0.13 : 0.25, up = Math.min(ss(0, 0.05, t), 1) * (1 - ss(0.07, 0.07 + quick, t)), cap = Math.asin(clamp((Math.max(0, v.height) + 0.05) / DECK.len, 0, 0.62)); G[C.bpitch] = nol * Math.min(cap, (flipping ? 0.5 : 0.66) * up); const drag = 1 - ss(0.05, 0.2, t);
      if (nol > 0) { G[C.lz] = lerp(0.215, 0.09, drag); G[C.lrl] = 0.42 * up; G[C.lpt] = 0.25 * up; } else { G[C.lz] = lerp(0.24, 0.32, drag); G[C.rz] = lerp(-0.25, -0.1, drag); G[C.rrl] = -0.42 * up; G[C.lpt] = 0.3 * up; G[C.rpt] = 0.1; }
      G[C.hz] += nol * 0.03 * up;
    }
    if (flipping) this._flick(v);
    // spins: shoulders lead, hips follow, arms gather in
    const s = clamp(spin / 7, -1, 1), hold = 1 - (1 - ss(0.04, 0.24, L)) * 1.35, a = Math.abs(s); G[C.cyaw] += s * 0.6 * hold; G[C.croll] += s * 0.12; G[C.lf] += -s * 0.55 * hold; G[C.rf] += s * 0.55 * hold; G[C.lo] -= a * 0.22; G[C.ro] -= a * 0.22; G[C.lu] -= a * 0.1; G[C.hh] -= a * 0.03;
    // a long way down: windmill
    const fall = clamp01((-v.v[1] - 12) / 6) * ss(0.3, 0.7, L); if (fall > 0) { const c = v.time * 13; G[C.lu] += fall * (0.35 + 0.65 * Math.sin(c)); G[C.lf] += fall * 0.7 * Math.cos(c); G[C.ru] += fall * (0.35 + 0.65 * Math.sin(c + 2.2)); G[C.rf] += fall * 0.7 * Math.cos(c + 2.2); G[C.hh] += fall * 0.06; }
    this._grab(v.grab && live ? v.grabK : 0, v, dt);
    const land = 1 - ss(0.05, 0.3, L); if (land > 0) this.mix(REACH, land * (1 - 0.6 * this.gk) * (v.popped && t < 0.16 ? 0 : 1));
    this.T = T; for (let i = 0; i < N; i++) T[i] += (G[i] - T[i]) * k;
  }
  /** Feet leave a spinning board: one kicks it round, the knees come up, both come back down onto it. */
  _flick(v) {
    const { T } = this, d = TRICKS[v.trick], u = v.trickT, kick = ss(0.02, 0.16, u) * (1 - ss(0.26, 0.6, u)), up = ss(0.03, 0.2, u) * (1 - ss(0.7, 0.94, u)), out = d.flip ? Math.sign(d.flip) : 0, late = ss(0.55, 0.8, u) * (1 - ss(0.8, 0.98, u));
    T[C.lx] += out * 0.15 * kick; T[C.lz] += (d.flip ? 0.09 : 0.03) * kick + 0.03 * up; T[C.ly] += 0.03 * up + 0.05 * kick; T[C.lrl] += out * -0.45 * kick; T[C.lpt] += 0.3 * kick;
    const sc = d.shove ? Math.sign(d.shove) * Math.min(1.6, Math.abs(d.shove)) : 0; T[C.rx] += -sc * 0.09 * kick; T[C.rz] += -0.02 * kick; T[C.ry] += 0.045 * up + 0.06 * late; T[C.rpt] += 0.3 * kick; T[C.hh] -= 0.09 * up; T[C.lpitch] += 0.26 * up; T[C.cpitch] += 0.1 * up; T[C.lu] += 0.16 * up; T[C.ru] += 0.2 * up; T[C.cyaw] += sc * 0.12 * kick;
  }
  _grab(k, v, dt) {
    const g = v.grab && GRAB[v.grab]; if (g) { if (this.hand !== g.hand && this.gk > 0.05) this.gk = Math.max(0, this.gk - dt * 14); else { this.hand = g.hand; const e = this.gk < 0.05 ? 1 : damp(16, dt); this.handAt[0] += (g.at[0] - this.handAt[0]) * e; this.handAt[1] += (g.at[1] - this.handAt[1]) * e; } this.gp = g; } else k = 0;
    this.gk += (k - this.gk) * damp(k > this.gk ? 24 : 16, dt); const w = this.gk; this.wild += ((g && g.wild ? k : 0) - this.wild) * damp(13, dt); if (w < 0.003 || !this.gp) return; this.mix(this.gp.pose, w); const { T } = this, t = v.time;
    if (this.wild > 0.003) { const s = Math.sin(t * 7.5) * this.wild; T[C.lx] += (0.05 + 0.1 * s) * this.wild; T[C.lz] += (-0.12 + 0.2 * s) * this.wild; T[C.ly] += 0.16 * this.wild; T[C.rx] += (-0.1 - 0.12 * s) * this.wild; T[C.rz] += (0.06 - 0.26 * s) * this.wild; T[C.ry] += 0.12 * this.wild; T[C.lyw] += 0.4 * this.wild; T[C.ryw] += 0.6 * this.wild; }
    T[C.broll] += Math.sin(t * 3.1) * 0.03 * w;
  }
  /** Eyes on where we are going; in the air, on where we will land. */
  _gaze(v, mx, dir, air, gr) {
    const { T } = this, q = v.q, a = v.v; if (v.speed < 1.2 || (!air && !gr)) { this.tx = 0; return; } const x = -q[0], y = -q[1], z = -q[2], w = q[3], tx = 2 * (y * a[2] - z * a[1]), ty = 2 * (z * a[0] - x * a[2]), tz = 2 * (x * a[1] - y * a[0]), lx = (a[0] + w * tx + y * tz - z * ty) * mx, lz = (a[2] + w * tz + x * ty - y * tx) * dir, h = Math.hypot(lx, lz); if (h < 0.8) return;
    this.tx = lx / h; const body = T[C.hyaw] + T[C.cyaw], rel = clamp(wrapPi(Math.atan2(lx, lz) - body), -1.25, 1.25); T[C.lyaw] = body + rel;
  }
}
const _s = new Float64Array(N), _w = new Float64Array(N);
