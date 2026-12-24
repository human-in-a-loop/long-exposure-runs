// Owns the WebGL context and the scene. Knows nothing about skating.
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, BufferGeometry, BufferAttribute, Sphere, Box3, Vector3, Group, LinearSRGBColorSpace, NoToneMapping } from '../../vendor/three.min.js';
import { G, applyTime, TIMES } from './globals.js';
import { worldMaterial } from './worldMaterial.js';
import { noiseTexture, paintSigns, poolTextures } from './textures.js';
import { makeSky, makeWater, makeGlows } from './sky.js';
import { Shadows } from './shadows.js';
import { Particles } from './particles.js';

export { TIMES, G };
export { litMaterial } from './litMaterial.js';

export class Renderer {
  /** quality: 'auto' | 'high' | 'low' */
  constructor(canvas, { quality = 'auto', preserve = false } = {}) {
    const gl = this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve, stencil: false });
    gl.outputColorSpace = LinearSRGBColorSpace; gl.toneMapping = NoToneMapping; gl.autoClear = true; gl.setClearColor(0x000000, 1); gl.info.autoReset = false;
    this.canvas = canvas; this.quality = quality; this.scale = 1; this.cap = 2; this.ms = 16; this.slow = 0; this.fast = 0;
    /** Everything drawn on screen. Add moving things here. */
    this.scene = new Scene(); this.scene.matrixAutoUpdate = false;
    /** The skater and board: drawn on screen and into the crisp little shadow map. */
    this.actors = new Group(); this.actorScene = new Scene(); this.scene.add(this.actors);
    this.cityScene = new Scene(); this.cityScene.matrixAutoUpdate = false;         // static chunks only, shared with the shadow maps
    this.camera = new PerspectiveCamera(60, 1, 0.12, 3200);
    this.material = worldMaterial(); this.chunks = []; this.detailFar = 170; this.box = [-430, -556, 466, 466];
    G.uNoise.value = noiseTexture(); this.shadows = new Shadows(gl, quality === 'low' ? { far: 1024, near: 1024, dyn: 256 } : {});
    this.particles = new Particles(); this.scene.add(this.particles.mesh);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.shadows.dirty(); });
    this.setTime('golden'); this.resize();
  }

  /** data: { chunks, signs, glows, waters, box, groundAt } from world/index.js */
  setWorld(d) {
    for (const c of d.chunks) {
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(c.pos, 3)); g.setAttribute('normal', new BufferAttribute(c.nrm, 4, true)); g.setAttribute('tint', new BufferAttribute(c.col, 4, true)); g.setAttribute('uv', new BufferAttribute(c.uv, 2)); g.setAttribute('kind', new BufferAttribute(c.mat, 4)); g.setIndex(new BufferAttribute(c.idx, 1));
      g.boundingBox = new Box3(new Vector3(...c.min), new Vector3(...c.max)); g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
      const m = new Mesh(g, this.material); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.userData.detail = c.detail; this.cityScene.add(m); this.chunks.push(m);
    }
    this.box = d.box || this.box; if (d.waters?.length) this.scene.add(this.water = makeWater([{ x0: -3400, x1: -430, z0: -3000, z1: 3000, y: d.waters[0].y }, { x0: -430, x1: 466, z0: 466, z1: 3000, y: d.waters[0].y - 0.4 }, ...d.waters]));
    this.scene.add(this.sky = makeSky()); if (d.glows?.length) this.scene.add(makeGlows(d.glows));
    if (typeof document !== 'undefined') G.uSigns.value = paintSigns(d.signs || [], Math.min(8, this.gl.capabilities.getMaxAnisotropy()));
    const B = this.box, [a, h] = poolTextures(d.glows || [], B, d.groundAt || (() => 0)); G.uPool.value = a; G.uPoolH.value = h; G.uPoolBox.value.set(B[0], B[1], 1 / (B[2] - B[0]), 1 / (B[3] - B[1])); this.shadows.dirty();
  }
  setTime(id) { this.time = TIMES[id] ? id : 'golden'; const t = applyTime(this.time); this.shadows.dirty(); return t; }

  resize(w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = globalThis.devicePixelRatio || 1) {
    this.w = w; this.h = h; this.dpr = dpr; const r = Math.max(0.6, Math.min(dpr, this.cap) * this.scale); this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); G.uRes.value.set(w * r, h * r);
  }
  /** Lower or raise the resolution to hold the frame rate. ms: time since the last frame. */
  pace(ms) {
    if (ms > 200) return; this.ms += (ms - this.ms) * 0.05; if (this.quality !== 'auto') return;
    if (this.ms > 20.5) { this.fast = 0; if (++this.slow > 50 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale - 0.12); this.slow = 0; this.ms = 17; this.resize(this.w, this.h, this.dpr); } } else { this.slow = 0; if (this.ms < 17.4 && this.scale < 1) { if (++this.fast > 900) { this.scale = Math.min(1, this.scale + 0.1); this.fast = 0; this.resize(this.w, this.h, this.dpr); } } else this.fast = 0; }
  }

  /** focus: Vector3-like point the shadows centre on (the skater). */
  render(dt, focus) {
    if (this.lost) return; const gl = this.gl, cam = this.camera; G.uTime.value = (G.uTime.value + dt) % 3600; gl.info.reset();
    cam.updateMatrixWorld(); G.uEye.value.setFromMatrixPosition(cam.matrixWorld); const e = G.uEye.value, f = _f.set(focus.x, focus.y, focus.z);
    for (const m of this.chunks) if (m.userData.detail) { const s = m.geometry.boundingSphere, x = s.center.x - e.x, z = s.center.z - e.z, r = this.detailFar + s.radius; m.visible = true; m.userData.near = x * x + z * z < r * r; }
    this.particles.update(dt, cam);
    this.actorScene.add(this.actors); this.shadows.update(this.cityScene, f, this.box, this.actors.children.length ? this.actorScene : null, f); this.scene.add(this.actors);
    for (const m of this.chunks) if (m.userData.detail) m.visible = m.userData.near;
    gl.autoClear = true; gl.render(this.cityScene, cam); gl.autoClear = false; gl.render(this.scene, cam); gl.autoClear = true;
  }
  get stats() { const i = this.gl.info.render; return { calls: i.calls, tris: i.triangles, ms: +this.ms.toFixed(1), scale: +this.scale.toFixed(2), px: this.gl.domElement.width + 'x' + this.gl.domElement.height }; }
}
const _f = new Vector3();
