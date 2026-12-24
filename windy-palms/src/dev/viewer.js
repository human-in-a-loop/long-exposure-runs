// Development viewer: draws chosen parts of the world, plus optional scratch scenes, from chosen cameras. Driven by tools/shots.mjs.
import { Renderer } from '../render/index.js';
import { buildWorld } from '../world/index.js';
import { Vector3 } from '../../vendor/three.min.js';

const q = new URLSearchParams(location.search), parts = q.get('parts');
const r = new Renderer(document.getElementById('view'), { quality: 'high', preserve: true });
const extra = await Promise.all((q.get('extra') || '').split(',').filter(Boolean).map((f) => import(`../../${f}`)));
const d = await buildWorld({ only: parts ? parts.split(',') : undefined, extra: extra.map((m) => m.build).filter(Boolean) }); r.setWorld(d); for (const m of extra) await m.setup?.({ renderer: r, data: d });
globalThis.viewer = {
  report: d.report, tris: d.b.triCount, chunks: d.chunks.length,
  /** Extra scene modules may export build(b) (world geometry), setup({renderer, data}) and step(dt, t) (called before each picture). */
  step(dt, n = 1) { for (let i = 0; i < n; i++) for (const m of extra) m.step?.(dt, (this.t = (this.t || 0) + dt)); },
  shot({ from, to, fov = 60, tod = 'golden', far = 170 }) { if (r.time !== tod) r.setTime(tod); r.detailFar = far; r.resize(innerWidth, innerHeight, devicePixelRatio); const c = r.camera; c.fov = fov; c.updateProjectionMatrix(); c.up.set(0, 1, 0); if (Math.abs(to[0] - from[0]) + Math.abs(to[2] - from[2]) < 1) c.up.set(0, 0, -1); c.position.set(...from); c.lookAt(...to); const f = new Vector3(...to).lerp(new Vector3(...from), Math.max(0, 1 - 30 / new Vector3(...to).distanceTo(new Vector3(...from)))); r.render(0.016, f); return r.stats; },
};
globalThis.ready = true;
