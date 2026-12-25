import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater, flickAt, STEP } from '../tools/bot.mjs';
import { emptyInput } from '../src/core/physics.js';
import { Replay, REPLAY_CAMS } from '../src/replay.js';
import { MAT } from '../src/world/materials.js';

const ground = (b, s = 200) => { b.quad([-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s], { mat: MAT.CONCRETE }); b.box(3, 0, 30, 4, 6, 60, { mat: MAT.CONCRETE }); };
const record = (secs, script) => { const { w } = makeWorld(ground), sk = new Skater(w), r = new Replay(sk, w); sk.reset([0, 0, 0], 0, 6); const live = []; for (let i = 0; i < secs / STEP; i++) { const inp = emptyInput(); script?.(i * STEP, sk, inp, r); sk.step(STEP, inp); for (const e of sk.drain()) r.event(e); r.record(); live.push([sk.p[0], sk.p[2]]); } return { r, sk, live, w }; };
const sink = () => { const o = { events: [], resets: 0, reset() { o.resets++; }, event(e) { o.events.push(e.type); } }; return o; };

test('a replay retraces the ride and repeats its events once', () => {
  const { r, live } = record(6, (t, s, i) => flickAt(t, i, 1)), out = sink(); r.start(out); assert.ok(Math.abs(r.state.length - 6) < 0.05);
  let worst = 0, n = 0; while (r.state.playing && n++ < 2000) { const v = r.update(1 / 50), k = Math.min(live.length - 1, Math.round(r.state.t / STEP) + 1); worst = Math.max(worst, Math.hypot(v.p[0] - live[k][0], v.p[2] - live[k][1])); }
  assert.ok(worst < 0.12, `off by ${worst}`); assert.equal(out.events.filter((e) => e === 'pop').length, 1); assert.equal(r.state.t, r.state.length);
});
test('only the last 12 seconds are kept, without gaps where the ring wraps', () => {
  const { r } = record(31), out = sink(); r.start(out); assert.ok(Math.abs(r.state.length - 12) < 0.05); let last = null; while (r.state.playing) { const v = r.update(1 / 60); if (last) assert.ok(Math.hypot(v.p[0] - last[0], v.p[2] - last[1]) < 0.4); last = [v.p[0], v.p[2]]; }
});
test('moving the skater is a cut, not a streak across the map', () => {
  const { r } = record(5, (t, s, i, rec) => { if (Math.abs(t - 2) < STEP / 2) { s.reset([90, 0, 90], 0, 6); rec.cut(); } }), out = sink(); r.start(out); const resets = out.resets; let mid = 0; while (r.state.playing) { const v = r.update(1 / 144); if (v.p[0] > 1 && v.p[0] < 89) mid++; } assert.equal(mid, 0); assert.equal(out.resets, resets + 1);
});
test('scrubbing, slow motion and pausing behave', () => {
  const { r } = record(6), out = sink(); r.start(out); r.set({ t: 3 }); assert.ok(Math.abs(r.state.t - 3) < 0.02); r.set({ speed: 0.25 }); r.update(1); assert.ok(Math.abs(r.state.t - 3.25) < 0.02); r.set({ playing: false }); r.update(1); assert.ok(Math.abs(r.state.t - 3.25) < 0.02); r.set({ t: 99 }); r.set({ playing: true }); assert.equal(r.state.t, 0);
});
test('every camera stays out of walls and keeps the skater ahead of it', () => {
  const { r, w } = record(8), cam = { position: { set(x, y, z) { this.p = [x, y, z]; } }, up: { set() {} }, lookAt(x, y, z) { this.at = [x, y, z]; }, updateProjectionMatrix() {}, fov: 60 };
  for (const { id } of REPLAY_CAMS) { if (id === 'chase') continue; r.start(sink()); r.set({ cam: id }); while (r.state.playing) { const v = r.update(1 / 60); r.camera(cam, null, 1 / 60, null, false); const [x, y, z] = cam.position.p; assert.ok([x, y, z, cam.fov].every(Number.isFinite), id); assert.ok(y > 0.2, `${id} below ground`); assert.ok(!(x > 3 && x < 4 && z > 30 && z < 60 && y < 6), `${id} inside the wall`); assert.ok(Math.hypot(x - v.p[0], z - v.p[2]) < 30, `${id} lost the skater`); } }
  void w;
});
test('walking replays with an even stride in slow motion, and climbs once', () => {
  const { w } = makeWorld((b) => { ground(b); b.box(-4, 0, 6, 4, 0.9, 12, { mat: MAT.CONCRETE }); }), sk = new Skater(w), r = new Replay(sk, w), out = sink(); sk.reset([0, 0, 0], 0, 0);
  for (let i = 0; i < 5 / STEP; i++) { const inp = emptyInput(); inp.hop = i === 5; inp.my = 1; sk.step(STEP, inp); for (const e of sk.drain()) r.event(e); r.record(); }
  r.start(out); r.set({ speed: 0.2 }); let last = null, most = 0, climbed = 0; while (r.state.playing) { const v = r.update(1 / 60); if (last && v.mode === 'foot' && last.mode === 'foot') { let d = v.walk - last.walk; if (d < -0.5) d += 1; most = Math.max(most, Math.abs(d)); climbed = Math.max(climbed, v.climb); } last = { mode: v.mode, walk: v.walk }; }
  assert.ok(most > 0.003 && most < 0.012, `one frame moves the stride by ${most}`); assert.ok(climbed > 0.9); assert.equal(out.events.filter((e) => e === 'climb').length, 1); assert.equal(out.events.filter((e) => e === 'hopOff').length, 1);
});
