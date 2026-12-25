// Off the board: walking, running, jumping, climbing, falling, and getting back on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, ride, Skater } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { RUN, CATCH } from '../src/core/foot.js';
import { SkaterView, LOOKS } from '../src/skater/index.js';
import { B, BONES, qRot } from '../src/skater/rig.js';
import { emptyInput, STEP } from '../src/core/physics.js';

const ground = (b, s = 200) => b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE });
const block = (b, x0, x1, y1, z0, z1, y0 = 0) => b.box(x0, y0, z0, x1, y1, z1, { mat: MAT.CONCRETE }, { faces: 'xXyYzZ' });
const at = (w, x, y, z, yaw = 0, v = 0, o) => { const s = new Skater(w, o); s.reset([x, y, z], yaw * Math.PI / 180, v); return s; };
/** On foot from the start; fwd(t, s, i) moves the thumb. The camera looks along +Z unless told otherwise. */
const walk = (sk, secs, f) => ride(sk, secs, (t, s, i) => { i.hop = t === 0; f(t, s, i); });
const go = (t, s, i) => { i.my = 1; };

test('hop off, run, stop, hop on again and keep rolling', () => {
  const { w } = makeWorld(ground), s = at(w, 0, 0, 0, 0, 4), r = walk(s, 2, go); assert.equal(s.mode, 'foot'); assert.equal(r.has('hopOff').length, 1); assert.ok(Math.abs(s.speed - RUN) < 0.1, `running at ${s.speed}`); assert.ok(r.has('step').length > 6 && r.has('step').length < 14, `${r.has('step').length} steps in 2 s`); assert.ok(Math.abs(s.p[1]) < 1e-6);
  ride(s, 0.05, (t, q, i) => { i.my = 1; i.hop = t === 0; }); assert.equal(s.mode, 'ground'); assert.ok(s.speed > 5); const z = s.p[2]; ride(s, 1, () => {}); assert.ok(s.p[2] > z + 4, 'keeps rolling');
  const q = at(w, 0, 0, 0), k = walk(q, 1, go); k.has('step'); ride(q, 0.6, () => {}); assert.ok(q.speed < 0.05, `stands still: ${q.speed}`);
});
test('the thumb means what the screen shows, whichever way the camera looks', () => {
  const { w } = makeWorld(ground); for (const yaw of [0, 1.1, -2.4, 3]) for (const [mx, my] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const s = at(w, 0, 0, 0); walk(s, 1, (t, q, i) => { i.mx = mx; i.my = my; i.yaw = yaw; }); const along = s.p[0] * Math.sin(yaw) + s.p[2] * Math.cos(yaw), right = -s.p[0] * Math.cos(yaw) + s.p[2] * Math.sin(yaw); assert.ok(Math.abs(along - my * 4.9) < 0.9 && Math.abs(right - mx * 4.9) < 0.9, `${yaw} ${mx},${my}: ${along.toFixed(1)} ${right.toFixed(1)}`);
  }
  const s = at(w, 0, 0, 0); walk(s, 1.5, (t, q, i) => { i.my = 0.4; }); assert.ok(s.speed > 1 && s.speed < 2.2, `a small push is a stroll: ${s.speed}`);
});
test('not while racing, and not on a wall', () => {
  const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 10, 0, () => b.quarter({ w: 60, R: 3, h: 3, deck: 6 })); }); const s = at(w, 0, 0, -30, 0, 12); walk(s, 0.2, () => {}); assert.equal(s.mode, 'ground');
});
test('steps, kerbs and stairs are walked up and down without a hop', () => {
  const { w } = makeWorld((b) => { ground(b); for (let i = 0; i < 10; i++) block(b, -4, 4, 0.17 * (i + 1), 4 + i * 0.32, 14); }), s = at(w, 0, 0, 0), r = walk(s, 2.4, go); assert.ok(Math.abs(s.p[1] - 1.7) < 1e-3, `top of the stairs: ${s.p[1]}`); assert.equal(r.has('climb').length, 0);
  let air = 0; ride(s, 2.6, (t, q, i) => { i.my = -1; air = Math.max(air, q.foot.air); }); assert.ok(Math.abs(s.p[1]) < 1e-3, `down again: ${s.p[1]}`); assert.equal(air, 0, 'never left the steps');
});
test('walls stop you, a waist-high ledge is climbed, a jump reaches higher, a house does not budge', () => {
  for (const [h, jump, on] of [[0.8, false, true], [1.1, false, true], [1.7, false, false], [1.7, true, true], [2.1, true, true], [3, true, false]]) {
    const { w } = makeWorld((b) => { ground(b); block(b, -5, 5, h, 4, 12); }), s = at(w, 0, 0, 0), r = walk(s, 3.4, (t, q, i) => { i.my = q.p[1] > h - 0.01 && !q.foot.air ? 0 : 1; i.jump = jump && Math.abs(t - 1.2) < 0.005; }); assert.equal(s.p[1] > h - 0.01, on, `${h} m, jump ${jump}: at ${s.p.map((x) => x.toFixed(2))}`); assert.equal(r.has('climb').length, on ? 1 : 0); assert.equal(r.has('bail').length, 0); if (!on) assert.ok(s.p[2] < 3.76, `outside the wall: ${s.p[2]}`);
  }
  assert.ok(CATCH > 1);
});
test('no climbing through railings, under a low roof or into a crack', () => {
  const { w } = makeWorld((b) => { ground(b); block(b, -5, 5, 1, 4, 12); block(b, -5, 5, 5, 4, 12, 2.1); }), s = at(w, 0, 0, 0), r = walk(s, 3, go); assert.equal(r.has('climb').length, 0); assert.ok(s.p[1] < 0.01);
});
test('a small drop is landed, a tall one is a slam, water is a splash', () => {
  for (const [h, out] of [[1.5, 'footLand'], [4.5, 'footLand'], [9, 'bail']]) { const { w } = makeWorld((b) => { ground(b); block(b, -5, 5, h, -12, 0); }), s = at(w, 0, h, -4), r = walk(s, 3.4, go); assert.equal(r.has(out).length, 1, `${h} m`); assert.equal(s.mode, out === 'bail' ? 'bail' : 'foot'); }
});
test('down a quarter pipe on your feet, and out of the bowl again', () => {
  const { w } = makeWorld((b) => { ground(b); b.at(0, 0, 10, 0, () => b.quarter({ w: 60, R: 2.4, h: 2, deck: 6 })); }), s = at(w, 0, 2, 14); s.f[2] = -1; const r = walk(s, 3, (t, q, i) => { i.my = -1; }); assert.equal(r.has('bail').length, 0); assert.ok(s.p[1] < 0.02 && s.p[2] < 9, `down: ${s.p.map((x) => x.toFixed(2))}`);
  const u = ride(s, 6, (t, q, i) => { i.my = q.p[1] > 1.95 && !q.foot.air ? 0 : 1; if (t > 1 && q.p[1] < 1.9 && Math.floor(t * 120) % 60 === 0) i.jump = true; }); assert.ok(Math.abs(s.p[1] - 2) < 0.02, `up and over the coping: ${s.p.map((x) => x.toFixed(2))} climbs ${u.has('climb').length}`);
});
test('jump off a deck and put the board under your feet in mid-air', () => {
  const { w } = makeWorld((b) => { ground(b); block(b, -5, 5, 2, -12, 0); }), s = at(w, 0, 2, -6), r = walk(s, 4, (t, q, i) => { i.my = 1; if (q.foot && q.p[2] > -0.6 && !q.foot.jumped) i.jump = true; if (q.foot && q.p[2] > 0.8) i.hop = true; }); assert.equal(r.has('hopOn').length, 1); assert.ok(r.has('hopOn')[0].high); assert.equal(r.has('bail').length, 0); assert.equal(r.has('land').length, 1); assert.equal(s.mode, 'ground'); assert.ok(s.speed > 3);
});
test('shoes meet the ground and stay put while they carry the weight, for everybody', () => {
  const { w } = makeWorld(ground), out = [];
  for (const l of LOOKS) for (const my of [0.45, 1]) {
    const s = at(w, 0, 0, 0), b = new SkaterView({ actors: { add() {} } }, w, { look: l.id }), h = b.rig.h, i = emptyInput(), v = s.snapshot({}); b.reset(); let low = 9, high = 0, slip = 0, slips = 0, was = null; const o = [0, 0, 0], last = new Float64Array(BONES * 3); let jump = 0;
    for (let n = 0; n < 5 / STEP; n++) {
      i.hop = n === 0; i.my = my; s.step(STEP, i); s.snapshot(v); for (const e of s.drain()) b.event(e, v); if (n % 2) continue; b.update(STEP * 2, v); assert.ok(b.O.every(Number.isFinite) && b.R.every(Number.isFinite) && b.bp.every(Number.isFinite), l.id);
      for (let k = 0; k < BONES * 3; k++) { const q = b.O[k]; if (n > 60) jump = Math.max(jump, Math.abs(q - last[k])); last[k] = q; } if (n < 1.5 / STEP) continue;
      const f = ['L', 'R'].map((q) => { qRot(o, 0, b.R, B['foot' + q] * 4, 0, -0.09 * h, 0.095 * h); return [0, 1, 2].map((k) => o[k] + b.O[B['foot' + q] * 3 + k]); }), k = f[0][1] < f[1][1] ? 0 : 1; low = Math.min(low, f[k][1]); high = Math.max(high, f[k][1]); if (was && was.k === k && f[k][1] < 0.03) { slip += Math.hypot(f[k][0] - was.p[0] + v.p[0] - was.b[0], f[k][2] - was.p[2] + v.p[2] - was.b[2]) / (STEP * 2); slips++; } was = { k, p: f[k], b: [...v.p] };
    }
    const run = my === 1; slip /= slips; assert.ok(low > -0.02 && high < (run ? 0.15 : 0.02), `${l.id}: lowest shoe between ${low} and ${high}`); assert.ok(slip < (run ? 1.6 : 0.12), `${l.id} slides at ${slip} m/s`); assert.ok(jump < 0.17, `${l.id}: a joint jumps ${jump} m in a frame`);
    out.push(`${l.id} ${my < 1 ? 'walk' : 'run '} lowest ${(low * 100).toFixed(1)} cm, both off the ground by ${(high * 100).toFixed(1)} cm, slip ${slip.toFixed(2)} of ${s.speed.toFixed(1)} m/s, jump ${(jump * 100).toFixed(1)} cm`);
  }
  console.log('  ' + out.join('\n  '));
});
