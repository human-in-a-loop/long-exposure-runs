// It rains doughnuts the size of paddling pools. They land, they stay for a bit, and they are extremely bouncy.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { TAU, floorAt, fair, hop, off } from './tools.js';

const R = 1.8, T = 0.78;                 // middle of the ring to middle of the dough, and the thickness of the dough
function doughnut() {
  const s = new Shape({ gloss: 0.18 }), n = 24, m = 12;
  const P = (i, j, k = T) => { const a = i / n * TAU, b = j / m * TAU, q = R + Math.cos(b) * k; return [Math.cos(a) * q, Math.sin(b) * k, Math.sin(a) * q]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const iced = j >= (i % 4 === 1 ? 0 : 1) && j < (i % 5 === 2 ? 7 : 6);
    s.with(iced ? { slot: 1, gloss: 0.35 } : { c: j === 8 || j === 9 ? 0xb9773a : 0xe0a35c }, () => s.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)));
  }
  // sprinkles, lying on the icing whichever way it curves there
  const C = [0xff4f8b, 0xffe14d, 0x4fd2ff, 0x8be05a, 0xffffff, 0xc58bff], L = 0.14, W = 0.035, H = 0.06;
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996, b = 0.9 + (i * 7 % 30) / 30 * 1.5, turn = i * 1.7, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const at = P(a / TAU * n, b / TAU * m, T - 0.01), N = [cb * ca, sb, cb * sa], U = [-sa, 0, ca], V = [-sb * ca, cb, -sb * sa], D = U.map((u, k) => u * Math.cos(turn) + V[k] * Math.sin(turn));
    const S = [N[1] * D[2] - N[2] * D[1], N[2] * D[0] - N[0] * D[2], N[0] * D[1] - N[1] * D[0]], q = (d, w, h) => at.map((v, k) => v + D[k] * d * L + S[k] * w * W + N[k] * h * H);
    s.with({ c: C[i % C.length] }, () => { s.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)); s.quad(q(1, -1, 0), q(1, 1, 0), q(1, 1, 1), q(1, -1, 1)); s.quad(q(-1, 1, 0), q(-1, -1, 0), q(-1, -1, 1), q(-1, 1, 1));
      s.quad(q(-1, 1, 0), q(-1, 1, 1), q(1, 1, 1), q(1, 1, 0)); s.quad(q(1, -1, 0), q(1, -1, 1), q(-1, -1, 1), q(-1, -1, 0)); });
  }
  return s;
}
/** A ring on the ground where one is about to land. */
function mark() {
  const s = new Shape({ lamp: 6, slot: 1 }), n = 28, P = (i, r) => [Math.cos(i / n * TAU) * r, 0.06, Math.sin(i / n * TAU) * r];
  for (let i = 0; i < n; i += 2) s.quad(P(i, 2.7), P(i, 2.3), P(i + 1, 2.3), P(i + 1, 2.7));
  return s;
}
const ICING = [0xff7fb0, 0x6b3a22, 0x7fd0ff, 0xa6f0c0, 0xffd23f, 0xc58bff, 0xfbf3e2], MAX = 24;

defineChaos({
  id: 'doughnuts', title: 'Doughnut Downpour', sub: 'Look up. Then jump on them', secs: 24, where: '*', button: 'Order doughnuts',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, rain = c.herd('rain', doughnut, MAX, { crease: 50 }), marks = c.herd('marks', mark, MAX);
    if (!e.list) { e.list = []; e.next = 0.1; e.cool = 0; e.said = 0; c.toast('Doughnuts incoming', 'down'); c.sound('frenzy'); }
    e.cool -= dt;
    if (e.t < e.secs - 7 && (e.next -= dt) <= 0 && e.list.length < MAX) {
      e.next = e.list.length < 8 ? 0.16 : 0.55;
      // most land round about, mostly where they can be seen; every few, one is aimed at where the player is going
      const aimed = e.list.length % 6 === 3, a = c.heading + (c.rand() - 0.5) * (aimed ? 0.5 : 3.4), d = aimed ? 3.5 : 7 + c.rand() * 22;
      const x = p[0] + Math.sin(a) * d + (aimed ? sk.v[0] * 2 : 0), z = p[2] + Math.cos(a) * d + (aimed ? sk.v[2] * 2 : 0), floor = floorAt(c, x, z);
      const s = 0.85 + c.rand() * 0.55;
      e.list.push({ x, z, y: (floor ?? p[1]) + 34 + c.rand() * 14, floor, vy: -7, s, tint: ICING[Math.floor(c.rand() * ICING.length)], yaw: c.rand() * TAU, spin: (c.rand() - 0.5) * 3, rest: 0, squash: 0 });
    }
    let n = 0, m = 0;
    for (const q of e.list) {
      const half = T * q.s;
      if (!q.down) {
        q.vy = Math.max(-21, q.vy - 8 * dt); q.y += q.vy * dt; q.yaw += q.spin * dt;
        if (q.floor !== null && q.y - half <= q.floor) {
          q.down = true; q.y = q.floor + half; q.squash = 1;
          c.event({ type: 'thud', p: [q.x, q.floor, q.z], size: q.s }); c.event({ type: 'smash', p: [q.x, q.floor, q.z], size: q.s * 1.2 });
          if (off(c, q.x, q.z) < 30) c.sound('boing', { speed: 30 + q.s * 8 });
        } else if (off(c, q.x, q.z) < R * q.s + 0.6 && Math.abs(q.y - p[1] - 1) < half + 0.7 && e.cool <= 0 && fair(sk)) {
          e.cool = 0.8; const dx = p[0] - q.x || 0.3, dz = p[2] - q.z || 0.2, d = Math.hypot(dx, dz); sk.v[0] += dx / d * 7; sk.v[2] += dz / d * 7; hop(sk, 6); c.toast('Doughnut on the head', 'down'); c.sound('boing', { speed: 8 });
        }
      } else {
        q.rest += dt; q.squash = Math.max(0, q.squash - dt * 2.4);
        // run into one or land on one and up you go
        const d = off(c, q.x, q.z), top = q.y + half;
        const inHole = d < (R - T) * q.s && p[1] < top - 0.7;       // standing in the middle of one is allowed
        if (e.cool <= 0 && q.rest < 9 && d < (R + T) * q.s - 0.1 && !inHole && p[1] < top + 0.55 && p[1] > q.floor - 0.6 && sk.v[1] <= 4 && hop(sk, 10)) {
          e.cool = 0.5; q.squash = 1; c.sound('boing', { speed: 16 }); c.shake(0.2); c.event({ type: 'boing', p: [q.x, top, q.z] }); if (e.said++ < 2) c.toast('Boing!', 'up');
        }
      }
      const wob = q.down ? Math.sin(q.rest * 16) * q.squash * 0.14 : 0, shrink = q.rest > 9 ? Math.max(0, 1 - (q.rest - 9)) : 1;
      if (shrink <= 0) continue;
      rain.set(n++, q.x, q.y - (q.down ? q.squash * 0.18 : 0), q.z, q.yaw, { scale: q.s * shrink, pitch: q.down ? wob : Math.sin(e.t * 2 + q.yaw) * 0.35, roll: q.down ? wob * 0.6 : Math.cos(e.t * 1.7 + q.yaw) * 0.3, tint: q.tint });
      if (!q.down && q.floor !== null) marks.set(m++, q.x, q.floor, q.z, e.t * 2, { scale: q.s * (0.5 + 0.5 * Math.min(1, (q.y - q.floor) / 30)), tint: q.tint });
    }
    rain.flush(n); marks.flush(m);
    e.list = e.list.filter((q) => (q.down ? q.rest < 10 : q.y > p[1] - 70));
    if (e.t > e.secs - 7 && !e.list.length) e.done = true;
  },
});
