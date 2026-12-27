// The skater without a screen: feet on the board, hands on the board, no jumps between frames, slams that behave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SkaterView, LOOKS } from '../src/skater/index.js';
import { figure } from '../src/skater/looks.js';
import { boardMesh, deckY, DECK } from '../src/skater/board.js';
import { B, BONES, ARM, PALM, qRot } from '../src/skater/rig.js';
import { GRABS, GRINDS } from '../src/core/tricks.js';
import { makeWorld, masher, Skater, STEP } from '../tools/bot.mjs';
import { emptyInput } from '../src/core/physics.js';

const flat = makeWorld((b) => b.box(-300, -1, -300, 300, 0, 300, {})).w, stage = { actors: { add() {} } }, hyp = Math.hypot;
const view = (look, world = flat) => new SkaterView(stage, world, { look });
const SNAP = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], up: [0, 1, 0], f: [0, 0, 1], n: [0, 1, 0], mode: 'ground', speed: 0, dir: 1, goofy: false, steer: 0, surf: 0, time: 3, crouch: 0, squash: 0, push: -1, brake: 0, slide: 0, sketch: 0, airT: 0, groundT: 5, popped: false, vert: false, landIn: -1, height: 0, spinV: 0, wind: 0, trick: null, trickT: 0, flip: 0, shove: 0, nollie: false, grab: null, grabK: 0, manual: 0, manualT: 0, grind: null, grindKind: null, grindSide: 1, grindBack: 1, grindT: 1, bailT: 0, wet: 0, wallride: false, liftT: 0 };
const snap = (o) => ({ ...structuredClone(SNAP), v: [0, 0, (o.speed || 0) * (o.dir || 1)], ...o });
const hold = (s, o, secs = 1) => { s.reset(); const v = snap(o); for (let i = 0; i < secs * 60; i++) { v.time += 1 / 60; s.update(1 / 60, v); } return v; };
const air = (o) => ({ mode: 'air', airT: 0.7, landIn: 0.8, height: 2, speed: 7, v: [0, 0, 7], ...o });
/** Point fixed to a bone (offset from its joint), in the frame of the drawn deck. */
const onBoard = (s, b, x, y, z) => { const o = [0, 0, 0], q = s.bq; qRot(o, 0, s.R, b * 4, x, y, z); for (let i = 0; i < 3; i++) o[i] += s.O[b * 3 + i] - s.bp[i]; qRot(o, 0, [-q[0], -q[1], -q[2], q[3]], 0, o[0], o[1], o[2]); return o; };
const soleGap = (s, side) => { const h = s.rig.h, p = onBoard(s, B['foot' + side], 0, -0.09 * h, 0.095 * h); return { gap: p[1] - deckY(Math.max(-DECK.half, Math.min(DECK.half, p[0])), p[2]), p }; };
const palmAt = (s, side) => { const h = s.rig.h, k = side === 'L' ? 1 : -1, r = 0.072 * h, g = 0.019 * h; return onBoard(s, B['hand' + side], k * (ARM[0] * r + PALM[0] * g), ARM[1] * r + PALM[1] * g, 0); };

const PAIRS = ['L', 'R'].flatMap((k) => [['thigh', 'shin'], ['shin', 'foot'], ['arm', 'fore'], ['fore', 'hand'], ['foot', 'toe'], ['clav', 'arm']].map(([a, c]) => [B[a + k], B[c + k]]));
const stretch = (s) => { let w = 0; const b = s.rig.bind, o = s.O; for (const [i, j] of PAIRS) w = Math.max(w, Math.abs(hyp(o[i * 3] - o[j * 3], o[i * 3 + 1] - o[j * 3 + 1], o[i * 3 + 2] - o[j * 3 + 2]) - hyp(b[i * 3] - b[j * 3], b[i * 3 + 1] - b[j * 3 + 1], b[i * 3 + 2] - b[j * 3 + 2]))); return w; };

test('nine different skaters and four earned outfits, light enough for a phone', () => {
  const free = LOOKS.filter((l) => !l.unlock);
  assert.equal(free.length, 9); assert.equal(new Set(free.map((l) => JSON.stringify(l.board))).size, 9, 'two riders share a board'); assert.equal(LOOKS.length, 13); assert.equal(new Set(LOOKS.map((l) => l.id)).size, 13);
  for (const top of ['holiday', 'own']) for (const l of LOOKS) { const m = figure(l, top).mesh, tris = m.idx.length / 3 + boardMesh(l.board).idx.length / 3; assert.ok(l.id && l.name && l.tag); assert.ok(!/[\u2013\u2014]/.test(l.name + l.tag)); assert.ok(tris < 12000, `${l.id} ${tris}`); assert.ok(m.pos.every(Number.isFinite)); }
});

test('both feet stand on the grip in every riding state', () => {
  const states = { still: {}, ride: { speed: 5 }, fast: { speed: 14 }, crouch: { speed: 6, crouch: 1 }, wound: { speed: 6, crouch: 1, wind: 1 }, left: { speed: 7, steer: -1 }, right: { speed: 7, steer: 1 }, slide: { speed: 8, slide: 1 }, manual: { speed: 5, manual: 1 }, nose: { speed: 5, manual: -1 }, squash: { speed: 5, squash: -0.3 }, air: air({}), ...Object.fromEntries(Object.keys(GRINDS).map((g) => ['grind ' + g, { mode: 'grind', grind: g, speed: 6 }])) }; let worst = 0;
  for (const l of LOOKS) { const s = view(l.id); for (const goofy of [false, true]) for (const dir of [1, -1]) for (const n in states) { hold(s, { ...states[n], goofy, dir, grindBack: dir }); for (const side of ['L', 'R']) { const { gap, p } = soleGap(s, side); worst = Math.max(worst, Math.abs(gap)); assert.ok(Math.abs(gap) < 0.03, `${l.id} ${n} ${side} gap ${gap.toFixed(3)}`); assert.ok(Math.abs(p[0]) < 0.12 && Math.abs(p[2]) < DECK.len + 0.02, `${l.id} ${n} ${side} off the deck ${p}`); } } }
  console.log('  worst sole gap', (worst * 1000).toFixed(1), 'mm');
});

test('every grab really holds the board, at the right place', () => {
  const hand = { lead: 'L', trail: 'R' }, spots = { toe: (p) => p[0] < -0.07, heel: (p) => p[0] > 0.07, nose: (p) => p[2] > 0.36, tail: (p) => p[2] < -0.36 }; let worst = 0;
  for (const l of LOOKS) { const s = view(l.id); for (const g in GRABS) { hold(s, air({ grab: g, grabK: 1 }), 0.8); const p = palmAt(s, hand[GRABS[g].hand]); assert.ok(spots[GRABS[g].at](p), `${l.id} ${GRABS[g].name} at ${p.map((v) => v.toFixed(2))}`); const x = Math.min(Math.abs(p[0]), DECK.half), z = Math.min(Math.abs(p[2]), DECK.len), gap = hyp(Math.abs(p[0]) - x, p[1] - deckY(x * Math.sign(p[0]), z * Math.sign(p[2])), Math.abs(p[2]) - z); worst = Math.max(worst, gap); assert.ok(gap < 0.015, `${l.id} ${GRABS[g].name} gap ${gap.toFixed(3)}`); } }
  console.log('  worst hand gap', (worst * 1000).toFixed(1), 'mm');
});

test('the pushing foot reaches the ground and sweeps back', () => {
  for (const l of LOOKS) { const s = view(l.id), v = snap({ speed: 3 }), low = [], h = s.rig.h; for (let i = 0; i < 150; i++) { v.time += 1 / 60; v.push = (i / 60 % 0.62) / 0.62; s.update(1 / 60, v); if (i > 75) { const o = [0, 0, 0]; qRot(o, 0, s.R, B.footR * 4, 0, -0.09 * h, 0.095 * h); low.push([v.push, s.O[B.footR * 3 + 1] + o[1], s.O[B.footR * 3 + 2] + o[2]]); } } const d = low.filter((p) => p[1] < 0.03); assert.ok(d.length > 12, `${l.id} on the ground for ${d.length} frames`); assert.ok(Math.min(...low.map((p) => p[1])) > -0.035, `${l.id} foot under the floor ${Math.min(...low.map((p) => p[1]))}`); assert.ok(Math.max(...d.map((p) => p[2])) - Math.min(...d.map((p) => p[2])) > 0.4); }
});

test('goofy is a true mirror', () => {
  const a = view('marz'), b = view('marz'), M = (v) => [-v[0], v[1], v[2]];
  for (const o of [{ speed: 6, steer: 0.7 }, { speed: 7, slide: 1 }, air({ grab: 'L', grabK: 1, spinV: 3 })]) { hold(a, o); hold(b, { ...o, goofy: true, steer: -(o.steer || 0), slide: -(o.slide || 0), spinV: -(o.spinV || 0) }); for (const [l, r] of [['handL', 'handR'], ['footR', 'footL'], ['head', 'head']]) { const p = M([...a.O.slice(B[l] * 3, B[l] * 3 + 3)]), q = [...b.O.slice(B[r] * 3, B[r] * 3 + 3)]; assert.ok(hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6, l); } }
});

const course = makeWorld((b) => { b.box(-300, -1, -300, 300, 0, 300, {}); for (let i = 0; i < 24; i++) { const x = (i % 6) * 18 - 45, z = Math.floor(i / 6) * 22 - 33; if (i % 3 === 0) b.box(x - 4, 0, z - 1, x + 4, 0.45, z + 1, {}); else if (i % 3 === 1) b.box(x - 1, 0, z - 4, x + 1, 0.8, z + 4, {}); } }).w;
test('random riding never makes a limb jump', () => {
  const s = view('echo', course), prev = new Float64Array(BONES * 3); let worst = 0, at = '', long = 0, snapAt = 0, where = '';
  for (let seed = 1; seed <= 12; seed++) {
    const sk = new Skater(course), plan = masher(seed), inp = emptyInput(); sk.goofy = seed % 2 === 0; const v = sk.snapshot({}); s.reset(); let skip = 2, old = 'ground'; const bq = [0, 0, 0, 1];
    for (let i = 0; i < 30 / STEP; i++) { inp.flick = null; const slammed = sk.mode === 'bail'; plan(i * STEP, sk, inp); sk.step(STEP, inp); sk.snapshot(v); for (const e of sk.drain()) s.event(e, v); if (slammed && sk.mode !== 'bail') { s.reset(); skip = 2; } if (i % 2) continue; s.update(STEP * 2, v); long = Math.max(long, stretch(s)); assert.ok(s.O.every(Number.isFinite) && s.R.every(Number.isFinite)); for (let b = 0; b < BONES; b++) { const d = hyp(s.O[b * 3] - prev[b * 3], s.O[b * 3 + 1] - prev[b * 3 + 1], s.O[b * 3 + 2] - prev[b * 3 + 2]); if (skip <= 0 && v.mode !== 'bail' && d > worst) { worst = d; at = `seed ${seed} t ${(i * STEP).toFixed(2)} bone ${b} ${old}>${v.mode} ${v.trick} ${v.grab} groundT ${v.groundT.toFixed(2)} airT ${v.airT.toFixed(2)} dir ${v.dir}`; } } const dot = Math.abs(bq[0] * s.bq[0] + bq[1] * s.bq[1] + bq[2] * s.bq[2] + bq[3] * s.bq[3]), turn = 2 * Math.acos(Math.min(1, dot)); if (skip <= 0 && v.mode !== 'bail' && !(v.trick && v.trickT > 0.1 && v.trickT < 0.9) && turn > snapAt) { snapAt = turn; where = `seed ${seed} t ${(i * STEP).toFixed(2)} ${old}>${v.mode} ${v.trick} ${v.trickT.toFixed(2)}`; } for (let k = 0; k < 4; k++) bq[k] = s.bq[k]; prev.set(s.O); skip--; old = v.mode; }
  }
  console.log('  fastest joint', (worst * 60).toFixed(1), 'm/s relative to the board,', at, 'worst bone stretch', (long * 1000).toFixed(1), 'mm'); assert.ok(worst < 0.28, at); assert.ok(long < 0.012);
  console.log('  fastest board', snapAt.toFixed(2), 'radians in a frame,', where); assert.ok(snapAt < 0.5, where);
});

const slam = (world, look, p, v, why, secs = 3) => { const s = view(look, world); hold(s, { speed: hyp(...v), p, v }, 0.4); s.event({ type: 'bail', why, p, v, speed: hyp(...v) }, {}); const m = snap({ mode: 'bail', p, v }), st = { s, low: 9, spread: 0, t: 0, fast: 0 }; let last = null; for (let i = 0; i < secs * 60; i++) { s.update(1 / 60, m); const d = s.doll; for (let j = 0; j < d.p.length; j += 3) { st.low = Math.min(st.low, d.p[j + 1]); st.spread = Math.max(st.spread, hyp(d.p[j] - d.p[0], d.p[j + 1] - d.p[1], d.p[j + 2] - d.p[2])); assert.ok(Number.isFinite(d.p[j])); } if (!st.t && s.settled(m)) st.t = (i + 1) / 60; if (last) st.fast = Math.max(st.fast, hyp(s.focus[0] - last[0], s.focus[1] - last[1], s.focus[2] - last[2]) * 60); last = [...s.focus]; } return st; };
test('slams stay in one piece, above the floor, and come to rest', () => {
  let low = 9, spread = 0, late = 0;
  for (const l of LOOKS) for (const [v, why, y] of [[[0, 0, 4], 'trick', 0], [[9, 0, 9], 'wall', 0], [[0, -14, 8], 'drop', 0.2], [[-20, 0, 3], 'traffic', 0], [[0, 2, 0], 'trick', 1]]) { const r = slam(course, l.id, [2, y, 2], v, why); low = Math.min(low, r.low); spread = Math.max(spread, r.spread / r.s.rig.h); late = Math.max(late, r.t || 9); assert.ok(r.low > -0.02, `${l.id} ${why} sank to ${r.low}`); assert.ok(r.spread < 1.45 * r.s.rig.h, `${l.id} ${why} stretched to ${r.spread}`); assert.ok(r.t && r.t < 2.55, `${l.id} ${why} settled at ${r.t}`); const b = r.s.doll.b.c; assert.ok(b.every(Number.isFinite) && b[1] > -0.12, `board at ${b}`); }
  console.log('  lowest point', low.toFixed(3), 'widest', spread.toFixed(2), 'slowest to settle', late.toFixed(2), 's');
});

test('falling in the water floats', () => {
  const w = { raycast: () => false, sphere: () => false, waterAt: () => 0 }, s = view('frank', w); hold(s, { speed: 6 }, 0.3); s.event({ type: 'splash', speed: 6, p: [0, 0, 0] }, { v: [0, -14, 9] }); const m = snap({ mode: 'bail', wet: 1 }), y = []; for (let i = 0; i < 240; i++) { s.update(1 / 60, m); if (i > 60) y.push(s.doll.p[19]); } assert.ok(Math.min(...y) > -0.12 && Math.max(...y) < 0.6, `head between ${Math.min(...y)} ${Math.max(...y)}`); assert.ok(s.doll.b.c[1] > -0.4); assert.ok(s.settled(m));
});

test('getting up starts clean, and a replay looks the same', () => {
  const a = view('dot'), b = view('dot'); a.event({ type: 'bail', why: 'trick', p: [0, 0, 0], v: [3, 0, 5] }, {}); const m = snap({ mode: 'bail' }); for (let i = 0; i < 50; i++) a.update(1 / 60, m); for (const s of [a, b]) { s.solver.jig = { x: 0, z: 0, vx: 0, vz: 0, hx: 0, hz: 0, hvx: 0, hvz: 0 }; hold(s, { speed: 5, steer: 0.4 }, 0.7); } for (let i = 0; i < 9; i++) assert.ok(Math.abs(a.O[i] - b.O[i]) < 1e-9); assert.ok(a.settled(m));
});

test('cheap enough', () => {
  const s = view('marz', course), v = snap({ speed: 6, steer: 0.4 }), run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { v.time += 1 / 60; s.update(1 / 60, v); } return (performance.now() - t) / n; }; run(1500); const ride = run(3000); s.event({ type: 'bail', why: 'trick', p: [0, 0, 0], v: [3, 0, 5] }, {}); const m = snap({ mode: 'bail' }), t = performance.now(); for (let i = 0; i < 150; i++) s.update(1 / 60, m); const slam = (performance.now() - t) / 150;
  console.log(`  riding ${ride.toFixed(3)} ms, slamming ${slam.toFixed(3)} ms per frame`); assert.ok(ride < 0.6); assert.ok(slam < 2);
});
