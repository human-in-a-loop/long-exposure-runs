// The parade: comes down the nearest street, can be run into, is bounced off from above, makes cars wait, and leaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { Skater, emptyInput, STEP } from '../src/core/physics.js';
import { Chaos } from '../src/chaos.js';
import { TROUBLES } from '../src/packs/registry.js';
import { STREETS, LENGTH, route } from '../src/packs/chaos/parade.js';

const d = await buildWorld({ strict: true }), w = d.world, hit = {};
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('every street it may use is flat road from end to end', () => {
  for (const st of STREETS) for (let a = st.a; a <= st.b; a += 6) for (const off of [-3, 0, 3]) {
    const [x, z] = st.axis === 'x' ? [a, st.c + off] : [st.c + off, a];
    assert.ok(w.raycast(x, 40, z, 0, -1, 0, 60, hit) && Math.abs(hit.y) < 0.6, `${st.axis} ${st.c} at ${a},${off}: ${hit.y}`);
  }
});

test('it takes the nearest street and arrives where you are, or marches past you out of town', () => {
  const r = route([205, 0, -20]); assert.ok(r.street && r.ux === 0 && Math.abs(r.ox - 200) < 1e-9);
  assert.ok(Math.abs(r.oz + r.uz * r.at + 20) < 1e-9, 'it reaches you');
  assert.ok(r.len - r.at >= -1e-9 && r.at >= (r.len - r.at), 'from the longer side');
  const far = route([1500, 3, 1500], 0.4); assert.ok(!far.street && Math.abs(Math.hypot(far.ux, far.uz) - 1) < 1e-9 && far.y === 3);
});

/** A herd that only remembers where its copies were put. */
const herds = () => { const all = new Map(); return { all, make: (key) => { let h = all.get(key); if (!h) all.set(key, h = { at: [], n: 0, set(i, x, y, z) { this.at[i] = [x, y, z]; }, flush(n) { this.n = n; } }); return h; } }; };
const start = (p, seed = 4) => {
  const s = new Skater(w, { lifts: d.lifts, gaps: d.gaps, swims: true, bounds: d.box }); s.reset(p, 0, 0);
  const C = new Chaos(w, { bounds: d.box, whales: { on: false }, rand: dice(seed) }); C.on = false;
  const H = herds(), traffic = { halt: null }, sounds = [];
  C.ctx = { herd: (key) => H.make(key), add: (o) => o, cleared: () => {}, toast: () => {}, sound: (t) => sounds.push(t), shake: () => {}, game: { life: { traffic } } };
  assert.ok(C.start('parade'));
  return { s, C, H, traffic, sounds };
};
const play = ({ s, C }, secs, each) => { const i = emptyInput(); for (let t = 0; t < secs; t += 1 / 60) { for (let k = 0; k < 2; k++) s.step(STEP, i); C.update(1 / 60, s, 0); each?.(t); if (!C.has('parade')) break; } };

test('it marches by, cars hold back, and it is over', { skip: !TROUBLES.parade }, () => {
  const g = start([200 + 9, 0.1, -60]); let most = 0, halted = false, crossed = false;
  play(g, 45, () => {
    const n = [...g.H.all.values()].reduce((a, h) => a + (h.n || 0), 0); most = Math.max(most, n); halted ||= !!g.traffic.halt;
    for (const [key, h] of g.H.all) if (!key.endsWith(':bits')) for (let i = 0; i < h.n; i++) { const [x, y, z] = h.at[i]; assert.ok(Math.abs(x - 200) < 3.5 && y > -0.5 && y < 15 && z > -241 && z < 79, `${key} at ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`); crossed ||= Math.abs(z + 60) < 2; }
  });
  assert.ok(most > 50, `only ${most} drawn at once`); assert.ok(halted && crossed); assert.ok(!g.C.has('parade'), 'still going'); assert.equal(g.traffic.halt, null);
  assert.ok(g.sounds.includes('march'));
  assert.ok(LENGTH > 60);
});

test('running into the band brings you down; dropping on a float throws you up', { skip: !TROUBLES.parade }, () => {
  const g = start([200, 0.1, -60]); let bailed = false;                                  // standing in the middle of the road
  play(g, 30, () => { bailed ||= g.s.mode === 'bail' || g.s.v[1] > 2 || Math.abs(g.s.v[0]) > 2; });
  assert.ok(bailed, 'they walked straight through me');
  const h = start([200, 0.1, -60], 9); let bounced = false;
  play(h, 40, () => {
    const cake = h.H.all.get('parade:cake'); if (bounced || !cake?.n) return;
    const [x, y, z] = cake.at[0]; if (Math.abs(z + 60) > 1) return;
    h.s.reset([x, y, z], 0, 0); h.s.p[1] = y + 2.8; h.s.mode = 'air'; h.s.v[1] = -6; h.C.update(1 / 60, h.s, 0); bounced = h.s.v[1] > 6;
  });
  assert.ok(bounced, 'the float did not throw me back up');
});
