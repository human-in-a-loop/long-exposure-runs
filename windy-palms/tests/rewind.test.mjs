import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Skater, STEP } from '../tools/bot.mjs';
import { emptyInput } from '../src/core/physics.js';
import { Replay } from '../src/replay.js';
import { Life } from '../src/life/index.js';
import { MAT } from '../src/world/materials.js';

test('in a replay cars and trains are where they were, and afterwards back in the present', () => {
  const { w } = makeWorld((b) => b.quad([-300, 0, 300], [300, 0, 300], [300, 0, -300], [-300, 0, -300], { mat: MAT.CONCRETE })), sk = new Skater(w), rec = new Replay(sk, w), life = new Life(null, { world: w, groundAt: () => 0, spawns: [], zones: [] }), view = sk.snapshot({}), was = [];
  sk.reset([4, 0, 0], 0, 5); const cars = life.traffic.cars, train = life.trains.trains[0].cars[0], spot = () => [...cars.map((c) => [c.x, c.z, c.yaw]), [train.x, train.z, train.yaw]];
  for (let i = 0, k = 0; i < 15 * 60; i++) {
    for (let s = 0; s < 2; s++, k++) { const inp = emptyInput(); inp.drive = 1; sk.step(STEP, inp); sk.drain(); rec.record(); }
    sk.snapshot(view); life.update(1 / 60, view); const at = rec.clock(1); life.note(at); was.push([at, spot()]);
  }
  const now = spot(), box = train.box, home = box.x; rec.start({ reset() {}, event() {} }); let worst = 0, seen = 0, moved = 0;
  while (rec.state.playing) {
    const v = rec.update(1 / 47); life.rewind(rec.i); life.update(1 / 47, v); const then = was.reduce((a, b) => (Math.abs(b[0] - rec.i) < Math.abs(a[0] - rec.i) ? b : a)), here = spot(); if (Math.abs(then[0] - rec.i) > 0.25) continue;
    here.forEach((p, i) => { const d = Math.hypot(p[0] - then[1][i][0], p[1] - then[1][i][1]); if (d < 6) worst = Math.max(worst, d); else moved++; seen++; }); assert.equal(box.x, train.x);
  }
  assert.ok(seen > 3000, `${seen}`); assert.ok(worst < 0.35, `a car was ${worst} m off`); assert.ok(moved < seen * 0.002, `${moved} of ${seen} far off`);
  life.rewind(); assert.deepEqual(spot(), now); assert.equal(box.x, home);
  life.update(1 / 60, view); assert.ok(Math.hypot(train.x - now.at(-1)[0], train.z - now.at(-1)[1]) < 0.4, 'and it drives on from there');
});
