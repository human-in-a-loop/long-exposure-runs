// The three maps are painted on a canvas only when somebody opens them, so nothing else here would notice if one threw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawMap, drawChart, drawBed, drawWalk, toLong, LONG_ASPECT } from '../src/ui/map.js';
import { reachX } from '../src/world/reaches.js';
import { WALK } from '../src/world/farsea.js';

/** A canvas that draws nothing and counts what it was asked for. */
function canvas() {
  const calls = {}, set = {};
  const any = new Proxy({}, {
    get: (_, k) => (k in set ? set[k] : (...a) => {
      calls[k] = (calls[k] || 0) + 1;
      for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k} was given ${v}`);
      if (k === 'createImageData' || k === 'getImageData') { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
      if (k === 'measureText') return { width: 10 };
      return { addColorStop() {} };
    }),
    set: (_, k, v) => { set[k] = v; return true; },
  });
  return { width: 0, height: 0, calls, getContext: () => any };
}

test('every map can be painted', () => {
  const had = globalThis.document;
  globalThis.document = { createElement: canvas };
  try {
    for (const [name, draw] of [['city', drawMap], ['islands', drawChart], ['sea floor', drawBed]]) {
      const c = draw();
      assert.ok(c.width > 0 && c.height > 0, name); assert.ok(c.calls.fill > 0 || c.calls.fillRect > 0 || c.calls.drawImage > 0, `${name} is blank`);
    }
  } finally { globalThis.document = had; }
});

test('the Long Walk map shows all twenty miles at one scale', () => {
  const had = globalThis.document; globalThis.document = { createElement: canvas };
  try {
    const c = drawWalk(0.11); assert.ok(c.calls.fillRect >= 7 && c.calls.drawImage === 1, 'stretches and the town'); assert.ok(c.width * c.height < 16e6, 'too big for a phone');
    assert.ok(Math.abs(c.width / c.height - LONG_ASPECT) < 0.01);
    // a metre is the same size both ways, so a mile of planks can be held against the town
    const px = (x, z) => { const [a, b] = toLong(x, z); return [a / 100 * c.width, b / 100 * c.height]; };
    const across = (px(reachX(0), WALK.z)[0] - px(reachX(10), WALK.z)[0]) / 10, down = px(0, 1609.344)[1] - px(0, 0)[1];
    assert.ok(Math.abs(across / down - 1) < 0.01, `${across} across to ${down} down`);
    for (const m of [0, 5, 10, 15, 20]) { const [a] = toLong(reachX(m), WALK.z); assert.ok(a > 1 && a < 99, `mile ${m} is off the sheet`); }
    assert.ok(toLong(0, 0)[0] > toLong(reachX(0.5), 0)[0], 'the town is at the east end');
  } finally { globalThis.document = had; }
});
