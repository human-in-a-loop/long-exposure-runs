// Owns the WebGL context and the scene. Knows nothing about skating. See README.md in this folder for a tour.
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, BufferGeometry, BufferAttribute, Sphere, Box3, Vector3, Group, LinearSRGBColorSpace, NoToneMapping } from '../../vendor/three.min.js';
import { G, applyTime, TIMES, SENDS } from './globals.js';
import { worldMaterials, layerOf } from './worldMaterial.js';
import { noiseTexture, poolTexture } from './textures.js';
import { paintSigns, signFonts } from './signs.js';
import { makeSky, makeWater, makeCoast, makeGlows, Env } from './sky.js';
import { Shadows } from './shadows.js';
import { Particles } from './particles.js';
import { Pacer } from './pacer.js';

export { TIMES, G };
export { litMaterial } from './litMaterial.js';
export { GlowSet } from './sky.js';

const CAPS = { low: 1.25, high: 3, auto: 2 };   // most device pixels per CSS pixel
const DETAIL = { low: 110, high: 230, auto: 170 };   // metres beyond which railings, lamps and other small things are left out

export class Renderer {
  /** quality: 'auto' | 'high' | 'low' */
  constructor(canvas, { quality = 'auto', preserve = false } = {}) {
    const gl = this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve, stencil: false });
    gl.outputColorSpace = LinearSRGBColorSpace; gl.toneMapping = NoToneMapping; gl.autoClear = true; gl.setClearColor(0x000000, 1); gl.info.autoReset = false;
    const first = () => { const x = gl.getContext().getExtension('WEBGL_provoking_vertex'); if (x) x.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL); }; first();      // Apple's graphics chips take flat values from the first corner; asking for the last costs a pass per draw
    this.canvas = canvas; this.quality = quality; this.scale = 1; this.cap = CAPS[quality] || 2; this.ms = 16; this.pacer = new Pacer();
    /** Everything drawn on screen. Add moving things here. */
    this.scene = new Scene(); this.scene.matrixAutoUpdate = false;
    /** The skater and board: drawn on screen and into the crisp little shadow map. */
    this.actors = new Group(); this.actorScene = new Scene(); this.scene.add(this.actors);
    this.cityScene = new Scene(); this.cityScene.matrixAutoUpdate = false;         // static chunks only, shared with the shadow maps
    this.camera = new PerspectiveCamera(60, 1, 0.12, 3200);
    this.materials = worldMaterials(); this.chunks = []; this.detailFar = DETAIL[quality] || DETAIL.auto; this.box = [-430, -556, 466, 466];
    G.uNoise.value = noiseTexture(); this.shadows = new Shadows(gl, quality === 'low' ? { far: 1024, near: 1024, dyn: 256 } : {}); this.env = new Env(); this.stale = true;
    this.particles = new Particles(); this.scene.add(this.particles.mesh); this.scene.add(this.sky = makeSky());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.stale = true; this.shadows.dirty(); first(); });
    this.setTime('golden'); this.resize(); if (typeof document !== 'undefined') signFonts();
    const seed = new BufferGeometry(); seed.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); const early = new Scene(); for (const m of this.materials) early.add(new Mesh(seed, m)); gl.compile(early, this.camera);   // the big shaders build in the background while the city is being put together
  }

  /** data: { chunks, signs, glows, waters, box, groundAt } from world/index.js */
  setWorld(d) {
    this.addChunks(d.chunks);
    this.box = d.box || this.box;
    if (d.waters?.length) {                                                       // an island: the sea on every side, and a coast to stand between it and the city
      const sea = d.waters[0].y, out = sea - 0.4;
      this.scene.add(this.water = makeWater([{ x0: -3400, x1: -430, z0: -3000, z1: 3000, y: sea }, { x0: -430, x1: 466, z0: 466, z1: 3000, y: out }, { x0: -430, x1: 466, z0: -3000, z1: -556, y: out }, { x0: 466, x1: 3400, z0: -3000, z1: 3000, y: out }, ...d.waters], this.box));
      if (d.world) this.scene.add(makeCoast(d.world, this.box, sea));
    }
    if (d.glows?.length) this.scene.add(makeGlows(d.glows));
    if (typeof document !== 'undefined') G.uSigns.value = paintSigns(d.signs || [], Math.min(8, this.gl.capabilities.getMaxAnisotropy()));
    const B = this.box; G.uPool.value = poolTexture(d.glows || [], B, d.groundAt || (() => 0)); G.uPoolBox.value.set(B[0], B[1], 1 / (B[2] - B[0]), 1 / (B[3] - B[1])); this.shadows.dirty();
  }
  /** The city's vertices were moved in place (something heavy landed): send them to the card again. arrays: the Set of position arrays. */
  refresh(arrays) { for (const m of this.chunks) { const a = m.geometry.attributes.position; if (arrays.has(a.array)) a.needsUpdate = true; } this.shadows.dirty(); }
  /** Add static geometry from Builder.chunks(), now or later. Returns a function that takes it away again. */
  addChunks(chunks) {
    const mine = [];
    for (const c of chunks) {
      const at = { position: new BufferAttribute(c.pos, 3), normal: new BufferAttribute(c.nrm, 4, true), tint: new BufferAttribute(c.col, 4, true), uv: new BufferAttribute(c.uv, 2), kind: new BufferAttribute(c.mat, 4) }, box = new Box3(new Vector3(...c.min), new Vector3(...c.max)), ball = box.getBoundingSphere(new Sphere());
      layers(c).forEach((idx, k) => {                       // same vertices, one index list per material
        if (!idx) return; const g = new BufferGeometry(); for (const n in at) g.setAttribute(n, at[n]); g.setIndex(new BufferAttribute(idx, 1)); g.boundingBox = box; g.boundingSphere = ball;
        const m = new Mesh(g, this.materials[k]); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.userData.detail = c.detail; if (k === 2) { m.renderOrder = 7; this.scene.add(m); } else this.cityScene.add(m); this.chunks.push(m); mine.push(m);
      });
    }
    this.shadows.dirty();
    return () => { for (const m of mine) { m.removeFromParent(); m.geometry.dispose(); this.chunks.splice(this.chunks.indexOf(m), 1); } this.shadows.dirty(); };
  }
  /** 'auto' | 'high' | 'low', at any time. */
  setQuality(q) { this.quality = q; this.cap = CAPS[q] || CAPS.auto; this.detailFar = DETAIL[q] || DETAIL.auto; this.scale = 1; this.pacer.reset(); this.resize(this.w, this.h, this.dpr); }
  setTime(id) { this.time = TIMES[id] ? id : 'golden'; const t = applyTime(this.time); this.stale = true; this.shadows.dirty(); return t; }
  /** Call once behind the loading screen, after everything has been added: waits for fonts and shaders and draws one frame, so play starts without hitches. */
  async warm(focus = { x: 0, y: 0, z: 0 }) {
    const gl = this.gl, wait = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);
    await wait(G.uSigns.value?.userData.ready, 2500); await wait(Promise.all([gl.compileAsync(this.cityScene, this.camera), gl.compileAsync(this.scene, this.camera)]), 12000);
    this.render(0, focus);                                  // the shadow pass inside touches every vertex buffer of the city
  }

  resize(w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = globalThis.devicePixelRatio || 1) {
    this.w = w; this.h = h; this.dpr = dpr; const r = Math.max(0.6, Math.min(dpr, this.cap) * this.scale); this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); G.uRes.value.set(w * r, h * r);
  }
  /** Lower or raise the resolution to hold the frame rate. ms: time since the last frame. */
  pace(ms) {
    if (ms > 200) return; this.ms += (ms - this.ms) * 0.05; if (this.quality !== 'auto') { this.pacer.reset(); return; }
    const s = this.pacer.frame(ms); this.detailFar = this.pacer.thin ? DETAIL.low : DETAIL.auto; if (s !== this.scale) { this.scale = s; this.resize(this.w, this.h, this.dpr); }
  }

  /** focus: Vector3-like point the shadows centre on (the skater). */
  render(dt, focus) {
    if (this.lost) return; const gl = this.gl, cam = this.camera; for (const t of SENDS) gl.initTexture(t); SENDS.clear(); G.uTime.value = (G.uTime.value + dt) % 3600; gl.info.reset();
    cam.updateMatrixWorld(); G.uEye.value.setFromMatrixPosition(cam.matrixWorld); const e = G.uEye.value, f = _f.set(focus.x, focus.y, focus.z), acting = this.actors.children.length > 0;
    G.uBlob.value.set(f.x, f.y, f.z, acting && this.actors.visible ? 1 : 0); if (this.stale) { this.env.bake(gl); this.stale = false; }
    for (const m of this.chunks) if (m.userData.detail) { const s = m.geometry.boundingSphere, x = s.center.x - e.x, z = s.center.z - e.z, r = this.detailFar + s.radius; m.visible = true; m.userData.near = x * x + z * z < r * r; }
    this.particles.update(dt, cam);
    this.actorScene.add(this.actors); this.shadows.update(this.cityScene, f, cam.getWorldDirection(_d), this.box, acting ? this.actorScene : null, dt); this.scene.add(this.actors);
    for (const m of this.chunks) if (m.userData.detail) m.visible = m.userData.near;
    gl.autoClear = true; gl.render(this.cityScene, cam); gl.autoClear = false; gl.render(this.scene, cam); gl.autoClear = true;
    const g = gl.getContext(); g.invalidateFramebuffer(g.FRAMEBUFFER, [g.DEPTH]);                     // nobody reads the depth again, so the phone need not store it
  }
  get stats() { const i = this.gl.info.render; return { calls: i.calls, tris: i.triangles, ms: +this.ms.toFixed(1), scale: +this.scale.toFixed(2), px: this.gl.domElement.width + 'x' + this.gl.domElement.height }; }
}
const _f = new Vector3(), _d = new Vector3();

/** Split a chunk's triangles by the material that draws them: [ground, facade, veil], null where there are none. */
function layers({ idx, mat }) {
  const n = [0, 0, 0], of = (i) => layerOf(mat[idx[i] * 4], mat[idx[i] * 4 + 1]); for (let i = 0; i < idx.length; i += 3) n[of(i)] += 3; if (n[0] === idx.length) return [idx, null, null];
  const out = n.map((k) => (k ? new idx.constructor(k) : null)), at = [0, 0, 0]; for (let i = 0; i < idx.length; i += 3) { const k = of(i); out[k][at[k]++] = idx[i]; out[k][at[k]++] = idx[i + 1]; out[k][at[k]++] = idx[i + 2]; } return out;
}
