// The thumb recogniser and the stick, fed with synthetic thumbs: sloppy, slow, fast, jittery, 60 and 120 Hz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FlickPad, flickDir, loadZone, RADIUS } from '../src/ui/flick.js';
import { Stick, steerCurve, REACH } from '../src/ui/stick.js';
import { spread, toMap, ASPECT } from '../src/ui/map.js';
import { rng } from '../src/core/math.js';

/** Screen vectors by name: y grows downwards. */
const V = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], UL: [-0.71, -0.71], UR: [0.71, -0.71], DL: [-0.71, 0.71], DR: [0.71, 0.71] };
const ease = (k) => k * k * (3 - 2 * k);

/**
 * Plays a path of [ms, x, y] corner points through the pad the way a browser would: samples only while the thumb moves,
 * ticks at 60 fps. lift: thumb leaves at the end. Returns the flicks and what the pad reported each frame.
 */
function play(path, { hz = 60, jitter = 0, lift = true, seed = 1, air = false, tail = 0, tilt = 0, phase = 0, fixed = false, pad = new FlickPad({ tilt, fixed }) } = {}) {
  const r = rng(seed), out = [], frames = [], T = path[path.length - 1][0], step = 1000 / hz; let last = null, tk = 0;
  const at = (t) => { let i = 1; while (i < path.length - 1 && t > path[i][0]) i++; const a = path[i - 1], b = path[i], k = ease(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const wob = () => (jitter ? r.range(-jitter, jitter) : 0), read = (t) => { const f = pad.take(); if (f) out.push({ ...f, at: t }); };
  const s = at(0); pad.start(300 + s[0], 300 + s[1], 1000); last = s;
  for (let t = step * (1 - phase); t <= T + tail; t += step) {
    while (tk <= t) { pad.tick(1000 + tk, 1 / 60, air); read(tk); frames.push({ t: tk, on: pad.on, x: pad.x, y: pad.y, held: pad.held }); tk += 1000 / 60; }
    if (t <= T) { const p = at(t); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.3 || jitter) { pad.move(300 + p[0] + wob(), 300 + p[1] + wob(), 1000 + t); last = p; read(t); } }
  }
  const e = path[path.length - 1]; if (lift) { pad.end(300 + e[1], 300 + e[2], 1000 + T + tail); read(T + tail); }
  return { out, frames, pad };
}
/** Pull towards `load`, hold, swipe `len` px towards `dir` in `ms`. */
const swipe = (load, dir, { pull = 52, pullMs = 110, hold = 200, len = 90, ms = 90 } = {}) => {
  const a = load === 'N' ? [0, 0] : V[load].map((v) => v * pull), b = V[dir]; const t0 = load === 'N' ? 0 : pullMs, t1 = t0 + (load === 'N' ? 0 : hold);
  return [[0, 0, 0], ...(load === 'N' ? [] : [[t0, ...a], [t1, ...a]]), [t1 + ms, a[0] + b[0] * len, a[1] + b[1] * len]];
};
const only = (r, load, dir, msg = '') => { assert.equal(r.out.length, 1, `${msg} one flick, got ${JSON.stringify(r.out)}`); assert.equal(r.out[0].load + '>' + r.out[0].dir, `${load}>${dir}`, msg); };

test('directions and load zones', () => {
  assert.equal(flickDir(0, 1).dir, 'U'); assert.equal(flickDir(-1, 1).dir, 'UL'); assert.equal(flickDir(1, 0.05).dir, 'R'); assert.equal(flickDir(0, -1).dir, null); assert.equal(flickDir(0, -1, true).dir, 'D');
  assert.equal(loadZone(0, 0.1), 'N'); assert.equal(loadZone(0.2, -0.9), 'D'); assert.equal(loadZone(-0.6, -0.7), 'DL'); assert.equal(loadZone(0.9, 0), 'N'); assert.equal(loadZone(0, 0.9), 'U');
});

for (const hz of [60, 120]) for (const lift of [true, false]) test(`every load and direction, ${hz} Hz, ${lift ? 'lifting' : 'thumb stays down'}`, () => {
  for (const load of ['N', 'D', 'DL', 'DR']) for (const dir of ['U', 'UL', 'UR', 'L', 'R']) for (const phase of [0, 0.3, 0.7]) only(play(swipe(load, dir), { hz, lift, phase, tail: lift ? 0 : 400 }), load, dir, `${load}>${dir}`);
});

test('fires during the swipe, not on lift', () => {
  const p = swipe('D', 'U', { ms: 120, len: 100 }), r = play(p, { hz: 60, tail: 300 }); only(r, 'D', 'U'); assert.ok(r.out[0].at < 310 + 75, `fired ${r.out[0].at - 310} ms into the swipe`);
});

test('ollies survive sloppy thumbs', () => {
  const r = rng(7); let miss = 0, wrong = 0, N = 2000;
  for (let i = 0; i < N; i++) {
    const hz = r.chance(0.5) ? 60 : 120, len = r.range(34, 130), ms = r.range(35, 190), lean = r.range(-13, 13) / 57.3, pull = r.range(26, 74), off = r.range(-9, 9);
    const path = [[0, 0, 0]]; let t = 0, x = 0, y = 0; if (r.chance(0.8)) { t = r.range(50, 220); x = off; y = pull; path.push([t, x, y]); if (r.chance(0.7)) { t += r.range(20, 700); path.push([t, x + r.range(-3, 3), y + r.range(-3, 3)]); [, x, y] = path[path.length - 1]; } }
    path.push([t + ms, x + Math.sin(lean) * len, y - Math.cos(lean) * len]);
    const v = len / ms * 1000; if (v < 420) continue;
    const q = play(path, { hz, jitter: 0.8, lift: r.chance(0.6), tail: 0, phase: r.next?.() ?? 0.4, seed: i + 1 });
    if (!q.out.length) miss++; else if (q.out.length > 1 || q.out[0].dir !== 'U') wrong++;
  }
  assert.ok(miss <= N * 0.002, `missed ${miss} of ${N}`); assert.ok(wrong <= N * 0.012, `wrong ${wrong} of ${N}`);
});

test('kickflips and heelflips survive sloppy thumbs', () => {
  const r = rng(9); let bad = 0; const N = 1000;
  for (let i = 0; i < N; i++) { const dir = r.chance(0.5) ? 'UL' : 'UR', a = r.range(33, 60) / 57.3 * (dir === 'UL' ? -1 : 1), len = r.range(45, 120), ms = r.range(40, 130), pull = r.range(30, 65), q = play([[0, 0, 0], [120, 0, pull], [120 + r.range(20, 400), 2, pull + 2], [560 + ms, 2 + Math.sin(a) * len, pull + 2 - Math.cos(a) * len]].map((p, k, A) => (k === 3 ? [A[2][0] + ms, p[1], p[2]] : p)), { hz: r.chance(0.5) ? 60 : 120, jitter: 0.8, seed: i + 1 }); if (q.out.length !== 1 || q.out[0].dir !== dir) bad++; }
  assert.ok(bad <= N * 0.015, `wrong ${bad} of ${N}`);
});

test('a slow but clear push up from a crouch still pops', () => { only(play([[0, 0, 0], [150, 0, 50], [500, 0, 50], [840, 0, -36]], { lift: false, tail: 200 }), 'D', 'U'); });
test('a tiny quick lift-off flick from a crouch still pops', () => { only(play([[0, 0, 0], [120, 0, 50], [400, 0, 50], [436, 0, 34]]), 'D', 'U'); });
test('a curved thumb arc reads as its first intention', () => { only(play([[0, 0, 0], [120, 4, 52], [350, 4, 52], [385, 0, 12], [420, -12, -34]]), 'D', 'U'); });

test('resting is a manual, never a flick', () => {
  for (let s = 1; s < 60; s++) { const r = play([[0, 0, 0], [400, 5, 6], [900, -7, 9], [1500, 3, -8], [2200, 0, 0]], { jitter: 1.6, seed: s, hz: s % 2 ? 60 : 120 }); assert.equal(r.out.length, 0); assert.ok(r.frames.at(-1).on && r.frames.at(-1).held > 1.5 && r.frames.at(-1).y > -0.3); }
});
test('a tap, and lifting out of a crouch, do nothing', () => {
  assert.equal(play([[0, 0, 0], [70, 1, 2]]).out.length, 0); assert.equal(play([[0, 0, 0], [120, 0, 50], [600, 0, 51], [640, 1, 49]]).out.length, 0);
  assert.equal(play([[0, 0, 0], [60, 0, 60]], { lift: false, tail: 300 }).out.length, 0, 'a fast pull down is only a crouch');
});
test('easing a crouch back to the middle is not a pop', () => { assert.equal(play([[0, 0, 0], [120, 0, 50], [500, 0, 50], [900, 0, 0]], { lift: false, tail: 300 }).out.length, 0); });

test('pull reports a crouch, and the pad goes quiet after the flick until the thumb rests', () => {
  const r = play(swipe('D', 'U'), { lift: false, tail: 700 }), before = r.frames.filter((f) => f.t > 130 && f.t < 300), f = r.out[0].at;
  assert.ok(before.every((q) => q.on && q.y < -0.9)); assert.ok(r.frames.filter((q) => q.t > f + 20 && q.t < f + 180).every((q) => !q.on)); const e = r.frames.at(-1); assert.ok(e.on && Math.hypot(e.x, e.y) < 0.2 && e.held > 0.1, 'holding on afterwards becomes a centred hold');
});

test('pumping ollies without ever lifting', () => {
  const path = [[0, 0, 0]]; let t = 0; for (let i = 0; i < 5; i++) { path.push([t += 110, 0, 50], [t += 150, 0, 50], [t += 80, 0, -30], [t += 60, 0, -32]); }
  const r = play(path, { lift: false }); assert.deepEqual(r.out.map((f) => f.load + f.dir), Array(5).fill('DU'));
});
test('the thumb springing back after a sideways flick is not a second trick', () => { only(play([[0, 0, 0], [120, 0, 50], [300, 0, 50], [370, -80, 48], [450, 0, 20]], { lift: true }), 'D', 'L'); });

test('nollie: push up, hold, flick down', () => { only(play([[0, 0, 0], [260, 0, -46], [520, 0, -46], [600, 0, 40]], { lift: false, tail: 200 }), 'U', 'D'); });

test('in the air a push that holds is a grab, a swipe that leaves is a late flip', () => {
  const g = play([[0, 0, 0], [70, -45, 0]], { air: true, lift: false, tail: 400 }); assert.equal(g.out.length, 0); assert.ok(g.frames.at(-1).x < -0.7 && g.frames.at(-1).held > 0.1);
  only(play([[0, 0, 0], [80, -50, -50]], { air: true }), 'N', 'UL');
  for (let s = 1; s < 30; s++) assert.equal(play([[0, 0, 0], [90, 0, 40], [500, 14, 30], [900, -10, 44], [1300, 6, 38]], { air: true, lift: false, jitter: 1.5, seed: s }).out.length, 0, 'moving about in a grab');
});

test('a thumb that lands near the bottom edge can still load', () => { const p = new FlickPad(); p.start(300, 300, 0, 34); p.move(300, 324, 40); p.tick(120, 0.016); assert.ok(p.y < -0.85); p.move(300, 312, 200); p.move(300, 280, 216); p.move(300, 250, 232); assert.equal(p.take()?.dir, 'U'); });

test('right-thumb tilt makes the natural swing straight', () => { const a = 20 / 57.3, r = play([[0, 0, 0], [110, 0, 50], [300, 0, 50], [390, -Math.sin(a) * 90, 50 - Math.cos(a) * 90]], { tilt: 7 }); only(r, 'D', 'U'); only(play(swipe('D', 'UL'), { tilt: 7 }), 'D', 'UL'); only(play(swipe('D', 'UR'), { tilt: 7 }), 'D', 'UR'); });

test('gamepad stick: springing home is not a flick, crossing over is', () => {
  const stick = (seq) => { const pad = new FlickPad({ fixed: true }), out = []; pad.start(0, 0, 0); let t = 0; for (const [ms, x, y] of seq) { const n = Math.max(1, Math.round(ms / 16)), [x0, y0] = [pad._sx || 0, pad._sy || 0]; for (let i = 1; i <= n; i++) { t += 16; pad.move((x0 + (x - x0) * i / n) * RADIUS, -(y0 + (y - y0) * i / n) * RADIUS, t); pad.tick(t, 0.016); const f = pad.take(); if (f) out.push(f.load + f.dir); } pad._sx = x; pad._sy = y; } return { out, pad }; };
  assert.deepEqual(stick([[64, 0, -1], [300, 0, -1], [32, 0, 0], [300, 0, 0]]).out, []); assert.deepEqual(stick([[64, 0, -1], [300, 0, -1], [48, 0, 1], [48, 0, 0], [300, 0, 0]]).out, ['DU']);
  assert.deepEqual(stick([[64, 0, -1], [300, 0, -1], [48, -0.7, 0.7], [48, 0, 0], [200, 0, 0], [48, 0, 1], [48, 0, 0], [200, 0, 0]]).out, ['DUL', 'NU']);
});

test('stick: pushing needs no aim, steering works with it, brakes are deliberate', () => {
  const s = new Stick(); s.start(100, 300); s.move(106, 285); assert.equal(s.drive, 1); assert.equal(s.steer, 0); s.move(140, 270); assert.equal(s.drive, 1); assert.ok(s.steer > 0.4); s.move(156, 296); assert.equal(s.drive, 0); assert.ok(s.steer > 0.9);
  s.move(100, 330); assert.equal(s.drive, -1); s.move(150, 322); assert.equal(s.drive, 0); s.end(); assert.equal(s.steer, 0);
  assert.equal(steerCurve(0.1), 0); assert.ok(steerCurve(0.5) < 0.5 && steerCurve(0.5) > 0.2); assert.equal(steerCurve(1), 1);
});
test('stick: the base follows a long drag, and edges do not steal travel', () => {
  const s = new Stick(); s.start(100, 300); s.move(300, 300); s.move(300 - REACH * 0.9 - 80, 300); assert.ok(s.steer < 0); s.start(24, 300, { left: 24 }); s.move(5, 300); assert.ok(s.steer < -0.9);
});
test('map: crowded pins end up side by side, lonely ones stay put', () => {
  const pts = [[50, 50], [50, 50], [53, 51], [97, 97], [97, 97], [10, 20]], out = spread(pts, 9.8), far = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) / ASPECT);
  for (let i = 0; i < out.length; i++) { for (let j = 0; j < i; j++) assert.ok(far(out[i], out[j]) > 9, `${i} and ${j}`); assert.ok(out[i].every((v) => v >= 2 && v <= 98)); }
  assert.deepEqual(out[5].map(Math.round), [10, 20]); assert.ok(toMap(1e6, -1e6).every((v) => v >= 0 && v <= 100));
});
