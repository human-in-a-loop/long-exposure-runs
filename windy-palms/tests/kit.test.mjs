// Geometry checks: no inside-out faces, no holes, and transitions that match the true curve.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Builder, circle, roundRect, traceField, smin, frames, spline, track, transition } from '../src/world/kit.js';
import { CollisionWorld } from '../src/core/collision.js';
import { rng } from '../src/core/math.js';

const build = (fn) => { const b = new Builder(); fn(b); const w = new CollisionWorld(); w.setGeometry(b.collision()); w.setEdges(b.edges); return { b, w }; };

/** Rays from outside towards a solid: the nearest triangle hit, counting both sides, must be front-facing. */
function backfaces(w, [x0, y0, z0, x1, y1, z1], n = 1500, minY = 0.01) {
  const r = rng(7), out = {}; let bad = 0, hits = 0; const where = [];
  for (let i = 0; i < n; i++) {
    const t = [r.range(x0, x1), r.range(Math.max(y0, minY), y1), r.range(z0, z1)];
    const a = r() * 6.283, e = r.range(0.05, 1.5), D = 60, o = [t[0] + Math.cos(a) * Math.cos(e) * D, t[1] + Math.sin(e) * D, t[2] + Math.sin(a) * Math.cos(e) * D];
    const l = Math.hypot(t[0] - o[0], t[1] - o[1], t[2] - o[2]), d = [(t[0] - o[0]) / l, (t[1] - o[1]) / l, (t[2] - o[2]) / l];
    const f = w.raycast(...o, ...d, l + 5, out) ? out.t : Infinity;
    // reverse ray finds faces that point the other way
    const far = [o[0] + d[0] * (l + 5), o[1] + d[1] * (l + 5), o[2] + d[2] * (l + 5)];
    let back = Infinity, s = 0;
    while (s < l + 5 && w.raycast(far[0] - d[0] * s, far[1] - d[1] * s, far[2] - d[2] * s, -d[0], -d[1], -d[2], l + 5 - s, out)) { back = l + 5 - (s + out.t); s += out.t + 1e-3; }
    if (f < Infinity || back < Infinity) hits++;
    const y = o[1] + d[1] * back;
    if (back < f - 0.02 && y > minY) { bad++; if (where.length < 4) where.push([o[0] + d[0] * back, y, o[2] + d[2] * back].map((v) => +v.toFixed(2)).join(',')); }
  }
  return { bad, hits, where };
}
const solid = (name, fn, box) => test(`${name} is closed and faces outward`, () => {
  const { w } = build(fn), r = backfaces(w, box);
  assert.ok(r.hits > 100, 'rays reached the shape');
  assert.ok(r.bad <= r.hits * 0.004, `${r.bad}/${r.hits} rays saw an inside face near ${r.where.join(' | ')}`);
});

solid('box', (b) => b.box(-1, 0, -1, 1, 1, 1), [-1, 0, -1, 1, 1, 1]);
solid('prism', (b) => b.prism([[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]], 0, 2), [0, 0, 0, 4, 2, 3]);
solid('cylinder', (b) => b.cyl(0, 0, 0, 1, 2), [-1, 0, -1, 1, 2, 1]);
solid('bank', (b) => b.bank({ deck: 1 }), [-2, 0, 0, 2, 1, 4]);
solid('kicker', (b) => b.kicker({}), [-1.5, 0, 0, 1.5, 1, 4]);
solid('quarter', (b) => b.quarter({}), [-3, 0, 0, 3, 1.8, 4]);
solid('vert quarter', (b) => b.quarter({ R: 2, h: 3 }), [-3, 0, 0, 3, 3, 3.4]);
solid('spine', (b) => b.spine({}), [-3, 0, 0, 3, 1.8, 4.6]);
solid('funbox', (b) => b.funbox({}), [-2, 0, 0, 2, 0.9, 8.2]);
solid('hipped funbox', (b) => b.funbox({ side: 1.5 }), [-3.5, 0, 0, 3.5, 0.9, 8.2]);
solid('hubba stairs', (b) => b.at(0, 0, 0, 0, () => { b.stairs({ hubba: true }); b.box(-4, 0, -3, 4, 6 * 0.17, 0); }), [-3, 0, -2, 3, 1.4, 2.4]);
solid('plain stairs', (b) => { b.stairs({}); b.box(-4, 0, -3, 4, 6 * 0.17, 0); }, [-3, 0, -2, 3, 1.4, 2.4]);
solid('ledge', (b) => b.ledge({}), [-0.3, 0, 0, 0.3, 0.45, 4]);
solid('tube', (b) => b.tube([[0, 1, 0], [2, 1.5, 3], [2, 2, 8]], 0.3), [-0.3, 0.7, 0, 2.3, 2.3, 8]);
solid('long ramp profile', (b) => b.profile(-3, 3, track(0, 20).line(3).arc(-50, 5).lineToY(6).arc(0, 14).line(6).arc(24, 16).pts), [-3, 0, 0, 3, 20, 40]);
solid('channel with walls', (b) => b.channel(frames(spline([[0, 5, 0], [4, 4, 14], [-3, 3, 28], [0, 2, 42]], 1)), { skirt: 9 }), [-6, 1, 2, 7, 8, 40]);

test('bowls have no holes: every downward ray inside the lip lands on the bowl or deck', () => {
  const kidney = traceField((x, z) => smin(Math.hypot(x + 4, z) - 5, Math.hypot(x - 5, z - 2) - 4, 3), [-14, -10, 14, 12]);
  const cases = {
    circle: [circle(9), {}], square: [roundRect(16, 11, 1.2), {}], kidney: [kidney, { R: 3, depth: 2.7 }], vert: [circle(7), { R: 2.2, depth: 3.2 }],
    neck: [traceField((x, z) => smin(smin(Math.hypot(x + 7, z) - 4, Math.hypot(x - 7, z) - 4, 0.5), Math.max(Math.abs(z) - 1.6, Math.abs(x) - 7), 0.8), [-16, -8, 16, 8]), { R: 2.6, depth: 2.4 }],
    bumpy: [circle(9), { bump: (x, z) => 0.4 * (1 + Math.cos(x) * Math.cos(z)) }],
  };
  for (const [name, [outline, o]] of Object.entries(cases)) {
    const { w } = build((b) => { b.bowl({ outline, ...o }); b.deck([[-30, -30], [30, -30], [30, 30], [-30, 30]], [outline], 0); });
    const r = rng(3), h = {}; let miss = 0, steep = 0;
    for (let i = 0; i < 6000; i++) {
      const x = r.range(-16, 16), z = r.range(-14, 14);
      if (!w.raycast(x, 5, z, 0, -1, 0, 20, h)) { miss++; continue; }
      assert.ok(h.y > -(o.depth ?? 2.2) - 0.02 && h.y < 0.02, `${name}: height ${h.y} at ${x},${z}`);
      if (h.gx * h.nx + h.gy * h.ny + h.gz * h.nz < 0.8) steep++;
    }
    assert.ok(miss <= 6, `${name}: ${miss} rays fell through`);
    assert.ok(steep < 60, `${name}: ${steep} faces disagree with their smooth normal`);
  }
});

test('quarter pipe follows its circle', () => {
  const { w } = build((b) => b.quarter({ w: 8, R: 3, h: 2.6 })), h = {};
  for (let z = 0.1; z < 2.9; z += 0.13) {
    assert.ok(w.raycast(1.3, 5, z, 0, -1, 0, 9, h));
    if (3 - Math.sqrt(9 - z * z) > 2.55) break;
    assert.ok(Math.abs(Math.hypot(z, h.y - 3) - 3) < 0.015, `z ${z}: off the arc by ${Math.hypot(z, h.y - 3) - 3}`);
    assert.ok(Math.abs(h.nz + z / 3) < 0.03 && h.ny > 0, 'smooth normal points at the centre of the arc');
  }
});

test('coping inward vectors point into the ramp', () => {
  const { w } = build((b) => { b.at(10, 0, 5, 90, () => b.quarter({})); b.at(-20, 0, 0, () => b.bowl({ outline: circle(8) })); });
  const q = w.edges.find((e) => e.kind === 'coping' && e.ax > 0); assert.ok(q.mx < -0.9, 'quarter facing east opens to the west');
  for (const e of w.edges.filter((k) => k.ax < 0)) assert.ok(e.mx * (e.ax + 20) + e.mz * e.az < 0, 'bowl lip points to the middle');
});

test('transition reaches exactly the requested height', () => {
  for (const [R, h] of [[2, 1], [2, 2], [2, 3.5], [10, 9]]) assert.ok(Math.abs(transition(R, h).at(-1).y - h) < 1e-9);
});
