// Development viewer: draws chosen parts of the world from chosen cameras. Driven by tools/shots.mjs.
import { Renderer } from '../render/index.js';
import { buildWorld } from '../world/index.js';
import { Vector3 } from '../../vendor/three.min.js';

const q = new URLSearchParams(location.search), parts = q.get('parts');
const r = new Renderer(document.getElementById('view'), { quality: 'high', preserve: true });
const d = await buildWorld({ only: parts ? parts.split(',') : undefined }); r.setWorld(d);
globalThis.viewer = {
  report: d.report, tris: d.b.triCount, chunks: d.chunks.length,
  shot({ from, to, fov = 60, tod = 'golden', far = 170 }) { if (r.time !== tod) r.setTime(tod); r.detailFar = far; r.resize(innerWidth, innerHeight, devicePixelRatio); const c = r.camera; c.fov = fov; c.updateProjectionMatrix(); c.up.set(0, 1, 0); if (Math.abs(to[0] - from[0]) + Math.abs(to[2] - from[2]) < 1) c.up.set(0, 0, -1); c.position.set(...from); c.lookAt(...to); const f = new Vector3(...to).lerp(new Vector3(...from), Math.max(0, 1 - 30 / new Vector3(...to).distanceTo(new Vector3(...from)))); r.render(0.016, f); return r.stats; },
};
globalThis.ready = true;
