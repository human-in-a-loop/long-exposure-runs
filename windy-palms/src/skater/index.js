// The skater you see: figure, board, poses and slams, driven only by simulation snapshots and events.
import { RIDEKIT } from '../packs/registry.js';
import { Group } from '../../vendor/three.min.js';
import { TRICKS } from '../core/tricks.js';
import { clamp, clamp01, damp } from '../core/math.js';
import { LOOKS, TOPS, figure } from './looks.js';
import { geometry, skinned, bodyMaterial, boardMaterial } from './mesh.js';
import { boardMesh, boardTexture, BD, DECK } from './board.js';
import { B, BONES, SWAP, qMul, qRot, qAxis } from './rig.js';
import { Poser, C } from './poses.js';
import { Solver } from './solve.js';
import { Ragdoll } from './ragdoll.js';

export { LOOKS, TOPS };

export class SkaterView {
  constructor(renderer, world, { look, top } = {}) {
    this.root = new Group(); renderer.actors.add(this.root); this.world = world; this.poser = new Poser(); this.doll = new Ragdoll(world); this.mat = bodyMaterial();
    this.focus = [0, 0, 0]; this.p = [0, 0, 0]; this.q = new Float64Array([0, 0, 0, 1]); this.t = new Float64Array(12); this.R = new Float64Array(BONES * 4); this.O = new Float64Array(BONES * 3); this.bp = [0, 0, 0]; this.bq = new Float64Array([0, 0, 0, 1]); this.s = new Float64Array(16); this.wheel = 0; this.turned = false; this.pv = [0, 0, 0];
    this.setLook(look, top);
  }

  /** look: an entry of LOOKS or its id. top: the id of one of TOPS, or nothing for their own clothes. */
  setLook(look, top = this.top) {
    const L = LOOKS.find((l) => l === look || l.id === look) || LOOKS[0]; if (this.look === L && this.top === top) return; this.look = L; this.top = top; if (this.body) { for (const m of [this.body, this.deck]) { this.root.remove(m); m.geometry.dispose(); m.skeleton.dispose(); } this.deck.material.uniforms.uMap.value?.dispose(); this.deck.material.dispose(); }
    const f = figure(L, top); this.rig = f.rig; this.solver = new Solver(f.rig); this.poser.leg = f.rig.legLen; this.poser.trunk = f.rig.neckY - f.rig.legLen; this.doll.setRig(f.rig, this.solver.par); this.body = skinned(geometry(f.mesh), this.mat, BONES); this.deck = skinned(geometry(boardMesh(L.board)), boardMaterial(boardTexture(L.board)), BD.count); this.root.add(this.body, this.deck); this.reset();
  }
  reset() { this.doll.on = false; this.turned = false; this.roll = 0; this.poser.reset(); this.solver.started = false; }

  event(e, v) {
    if (e.type === 'catch') { this.poser.caught(e.id); if ((TRICKS[e.id]?.shove || 0) % 2) this.turned = !this.turned; }
    else if (e.type === 'bail' || e.type === 'splash' && !e.after) this._slam({ p: e.p, v: e.v || v.v, why: e.why || 'splash' });
    else if (e.type === 'respawn' || e.type === 'lift') this.reset();
  }
  settled() { return !this.doll.on || this.doll.settled; }
  /** Where the middle of the head is in the world, as last posed. */
  headAt(out) {
    const i = B.head * 3, { t, R, O, q } = this, up = 0.13 * this.rig.headS; qRot(t, 0, R, B.head * 4, 0, up, 0); qRot(t, 3, q, 0, O[i] + t[0], O[i + 1] + t[1], O[i + 2] + t[2]); const p = this.root.position; out[0] = p.x + t[3]; out[1] = p.y + t[4]; out[2] = p.z + t[5]; return out;
  }
  /** The falling body has reached water. */
  get wet() { return this.doll.on && !!this.doll.wet; }

  update(dt, v) {
    if (v.mode === 'bail') { if (!this.doll.on) this._slam({ p: v.p, v: v.v, why: v.wet ? 'splash' : 'trick' }); return this._fall(dt); }
    if (this.doll.on) this.reset();
    this.root.visible = !(v.mount && RIDEKIT[v.kind]?.pose?.type === 'hide');      // shut inside something
    const ps = this.poser, so = this.solver, mx = v.goofy, t = v.time, was = ps.fresh; ps.update(dt, v); const X = ps.X;
    // blinks, sleepy or wide eyes
    const rest = this.look.face.lid ?? 0.2, blink = Math.max(0, 1 - Math.abs(((t * 0.31 + 0.13) % 1) - 0.5) * 60), air = v.mode === 'air' ? clamp01(v.airT * 3) : 0; X[C.lid] = Math.max(blink, rest * (1 - 0.7 * air) - 0.15 * air + ps.w.push * 0.1) ; const g = so.gaze; g[0] = clamp((ps.T[C.lyaw] - X[C.lyaw]) * 1.6 + Math.sin(t * 0.7) * 0.2, -1, 1); g[1] = clamp((X[C.lpitch] - ps.T[C.lpitch]) * 1.5, -1, 1);
    // the pull of the frame's own acceleration on hair and hood
    if (dt > 0) { const q = v.q, a = this.s; a[0] = -q[0]; a[1] = -q[1]; a[2] = -q[2]; a[3] = q[3]; const f = (i) => clamp((v.v[i] - this.pv[i]) / dt, -70, 70); qRot(this.t, 0, a, 0, f(0), f(1), f(2)); const flip = ps.dir < 0; for (let i = 0; i < 3; i++) { so.push[i] = was ? 0 : this.t[i] * 0.5; this.pv[i] = v.v[i]; } if (mx) so.push[0] *= -1; if (flip) so.push[2] *= -1; }
    so.solve(ps, dt); this._mirror(mx, ps.dir < 0);
    for (let i = 0; i < 3; i++) { this.p[i] = v.p[i]; this.q[i] = v.q[i]; } this.q[3] = v.q[3]; this.root.position.set(v.p[0], v.p[1], v.p[2]); this.root.quaternion.set(v.q[0], v.q[1], v.q[2], v.q[3]);
    if (v.mode === 'ground') this.roll = v.speed * v.dir * (v.slide ? 0.2 : 1); else if (v.mode === 'grind') this.roll = 0; else this.roll *= 1 - damp(0.5, dt); this.wheel += this.roll / DECK.wheel * dt; this._write(X[C.broll] * (mx ? -1 : 1) * 0.9); qRot(this.t, 0, this.q, 0, this.O[0], this.O[1], this.O[2]); for (let i = 0; i < 3; i++) this.focus[i] = this.p[i] + this.t[i];
  }

  /** Poses are authored regular and nose first: goofy mirrors across the board, tail first mirrors along it. */
  _mirror(mx, back) {
    const { P, Q, fp, fq } = this.solver, { R, O } = this, swap = mx !== back;
    for (let b = 0; b < BONES; b++) {
      const s = swap ? SWAP[b] : b; let x = Q[s * 4], y = Q[s * 4 + 1], z = Q[s * 4 + 2]; const w = Q[s * 4 + 3]; if (swap) { y = -y; z = -z; } const o = b * 4;
      if (back) { R[o] = z; R[o + 1] = w; R[o + 2] = -x; R[o + 3] = -y; } else { R[o] = x; R[o + 1] = y; R[o + 2] = z; R[o + 3] = w; } O[b * 3] = P[s * 3] * (mx ? -1 : 1); O[b * 3 + 1] = P[s * 3 + 1]; O[b * 3 + 2] = P[s * 3 + 2] * (back ? -1 : 1);
    }
    const a = mx ? -1 : 1, c = back ? -1 : 1, { bq, bp } = this; bp[0] = fp[0] * a; bp[1] = fp[1]; bp[2] = fp[2] * c; bq[0] = fq[0] * c; bq[1] = fq[1] * a * c; bq[2] = fq[2] * a; bq[3] = fq[3];
    if (this.turned) { const x = bq[0], y = bq[1], z = bq[2], w = bq[3]; bq[0] = -z; bq[1] = w; bq[2] = x; bq[3] = -y; }
  }
  /** Rotations and joints to skinning matrices. steer: how far the trucks turn. */
  _write(steer) {
    this.body.skeleton.send(); this.deck.skeleton.send();
    const M = this.body.skeleton.boneMatrices, D = this.deck.skeleton.boneMatrices, { bind } = this.rig, { R, O, s, bq, bp } = this; for (let b = 0; b < BONES; b++) put(M, b, R, b * 4, O[b * 3], O[b * 3 + 1], O[b * 3 + 2], bind[b * 3], bind[b * 3 + 1], bind[b * 3 + 2]);
    put(D, 0, bq, 0, bp[0], bp[1], bp[2], 0, 0, 0); for (let i = 0; i < 2; i++) {
      const z = i ? -DECK.truck : DECK.truck, sg = i ? -1 : 1, y = DECK.wheel, t = this.t; qAxis(s, 0, 0, 1, 0, -steer * sg * 1.4); qMul(s, 4, bq, 0, s, 0); qRot(t, 0, bq, 0, 0, y, z); const cx = bp[0] + t[0], cy = bp[1] + t[1], cz = bp[2] + t[2]; put(D, BD.truckF + i, s, 4, cx, cy, cz, 0, y, z);
      qAxis(s, 0, 1, 0, 0, this.turned ? -this.wheel : this.wheel); qMul(s, 8, s, 4, s, 0); for (let k = 0; k < 2; k++) { const x = k ? -DECK.wx : DECK.wx; qRot(t, 3, s, 4, x, 0, 0); put(D, BD.wheels + i * 2 + k, s, 8, cx + t[3], cy + t[4], cz + t[5], x, y, z); }
    }
  }

  _slam(e) {
    const { q, p, O, R, s, bq, bp, doll } = this, bind = this.rig.bind, W = new Float64Array(BONES * 4); for (let b = 0; b < BONES; b++) qMul(W, b * 4, q, 0, R, b * 4);
    const out = (b, x, y, z, o) => { qRot(o, 0, R, b * 4, x - bind[b * 3], y - bind[b * 3 + 1], z - bind[b * 3 + 2]); qRot(o, 0, q, 0, o[0] + O[b * 3], o[1] + O[b * 3 + 1], o[2] + O[b * 3 + 2]); for (let i = 0; i < 3; i++) o[i] += p[i]; };
    qMul(s, 0, q, 0, bq, 0); qRot(this.t, 0, q, 0, bp[0], bp[1], bp[2]); doll.start(out, W, e, { p: [p[0] + this.t[0], p[1] + this.t[1], p[2] + this.t[2]], q: [s[0], s[1], s[2], s[3]] });
  }
  _fall(dt) {
    const { doll, p, O, R, bp, bq, root } = this, t = doll.time; doll.squint = t < 0.5 ? 0.9 : 0.25; doll.update(dt); for (let i = 0; i < 3; i++) p[i] = doll.P[i]; root.position.set(p[0], p[1], p[2]); root.quaternion.set(0, 0, 0, 1); this.q.fill(0); this.q[3] = 1; R.set(doll.Q); for (let b = 0; b < BONES * 3; b++) O[b] = doll.P[b] - p[b % 3];
    if (doll.dizzy) { const g = 0.008 * this.rig.h, h = B.head * 4, a = t * 9; qRot(this.t, 0, R, h, Math.cos(a) * g, Math.sin(a) * g, 0); for (let i = 0; i < 3; i++) O[B.eyes * 3 + i] += this.t[i]; }
    for (let i = 0; i < 3; i++) { bp[i] = doll.b.c[i] - p[i]; this.focus[i] += (p[i] - this.focus[i]) * (t < 0.02 ? 1 : damp(16, dt)); } for (let i = 0; i < 4; i++) bq[i] = doll.b.q[i]; this.wheel += doll.b.v / DECK.wheel * dt; this._write(0);
  }
}
/** Matrix that takes the bind pose to rotation q (at offset j) with the joint moved from (bx,by,bz) to (x,y,z). */
function put(M, b, q, j, x, y, z, bx, by, bz) {
  const i = b * 16, a = q[j], c = q[j + 1], d = q[j + 2], w = q[j + 3], x2 = a + a, y2 = c + c, z2 = d + d, xx = a * x2, xy = a * y2, xz = a * z2, yy = c * y2, yz = c * z2, zz = d * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const m0 = 1 - yy - zz, m1 = xy + wz, m2 = xz - wy, m4 = xy - wz, m5 = 1 - xx - zz, m6 = yz + wx, m8 = xz + wy, m9 = yz - wx, m10 = 1 - xx - yy;
  M[i] = m0; M[i + 1] = m1; M[i + 2] = m2; M[i + 3] = 0; M[i + 4] = m4; M[i + 5] = m5; M[i + 6] = m6; M[i + 7] = 0; M[i + 8] = m8; M[i + 9] = m9; M[i + 10] = m10; M[i + 11] = 0; M[i + 12] = x - m0 * bx - m4 * by - m8 * bz; M[i + 13] = y - m1 * bx - m5 * by - m9 * bz; M[i + 14] = z - m2 * bx - m6 * by - m10 * bz; M[i + 15] = 1;
}
