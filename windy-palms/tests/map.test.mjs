// The three maps are painted on a canvas only when somebody opens them, so nothing else here would notice if one threw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawMap, drawChart, drawBed } from '../src/ui/map.js';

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
