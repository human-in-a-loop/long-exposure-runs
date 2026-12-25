// Two small things iOS 15 does not have yet. Imported before everything else.
const def = (o, k, f) => { if (o && !o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); };
for (const T of [Array, Object.getPrototypeOf(Int8Array), String]) def(T.prototype, 'at', function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; });
/** r: one radius, or four as in CSS (top left, top right, bottom right, bottom left). */
def(globalThis.CanvasRenderingContext2D?.prototype, 'roundRect', function (x, y, w, h, r = 0) {
  if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
  const m = Math.min(w, h) / 2, a = (Array.isArray(r) ? r : [r]).map((q) => Math.max(0, Math.min(q, m))), tl = a[0], tr = a[1] ?? tl, br = a[2] ?? tl, bl = a[3] ?? tr;
  this.moveTo(x + tl, y); this.arcTo(x + w, y, x + w, y + h, tr); this.arcTo(x + w, y + h, x, y + h, br); this.arcTo(x, y + h, x, y, bl); this.arcTo(x, y, x + w, y, tl); this.closePath();
});
