// Boots the real game in plain Node: nothing is drawn or heard, and a script takes the place of the interface. Needs Node 22.15 or newer.
// const { boot, run } = await import('../tools/stage.mjs'), g = await boot({ parts: ['terrain', 'city'] }); g.start(); run(g, 5, (inp) => { inp.drive = 1; });
import * as mod from 'node:module';
import { Scene, Group, PerspectiveCamera } from '../vendor/three.min.js';
import { Particles } from '../src/render/particles.js';
import { applyTime, TIMES } from '../src/render/globals.js';
export { TIMES };
export const ready = typeof mod.registerHooks === 'function';
const MAIN = new URL('../src/main.js', import.meta.url).href;
if (ready) mod.registerHooks({ resolve: (spec, ctx, next) => (ctx.parentURL === MAIN && (spec === './render/index.js' || spec === './ui/index.js') ? { url: import.meta.url, shortCircuit: true } : next(spec, ctx)) });

/** Scene, camera and particles are the real ones, so a test can ask what would have been drawn. */
export class Renderer {
  constructor(canvas, { quality } = {}) { Object.assign(this, { canvas, quality, scene: new Scene(), actors: new Group(), camera: new PerspectiveCamera(60, 2, 0.12, 3200), particles: new Particles(), chunks: [], pacer: {}, gl: {}, frames: 0, paced: 0 }); this.scene.add(this.actors, this.particles.mesh); this.resize(); this.setTime('golden'); }
  setWorld(d) { this.addChunks(d.chunks); }
  refresh() { this.redrawn = (this.redrawn || 0) + 1; }
  addChunks(c) { const mine = [...c]; this.chunks.push(...mine); return () => { for (const m of mine) this.chunks.splice(this.chunks.indexOf(m), 1); }; }
  setQuality(q) { this.quality = q; }
  setTime(id) { this.time = TIMES[id] ? id : 'golden'; applyTime(this.time); }
  async warm() { /* no shaders here */ }
  resize(w = globalThis.innerWidth, h = globalThis.innerHeight) { this.w = w; this.h = h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  pace() { this.paced++; }
  render(dt, f) { this.frames++; this.camera.updateMatrixWorld(); this.particles.update(dt, this.camera); if (![f.x, f.y, f.z].every(Number.isFinite)) throw new Error('nowhere to look'); }
}
/** Scripted input in (`plan(inp, view, dt)`), a log of events out. */
export class UI {
  constructor(g, root) { this.g = g; this.root = root; this.log = []; this.up = false; this.plan = null; }
  progress() {} ready(s) { if (s?.playing) this.g.start(); } input(inp, dt, view) { this.plan?.(inp, view, dt); }
  wantsUp() { const u = this.up; this.up = false; return u; }
  event(e) { this.log.push(e); if (this.log.length > 6000) this.log.splice(0, 3000); } combo(e) { this.event({ ...e, type: 'combo:' + e.type }); }
  frame() {} paused() {} resize() {}
}

class Param { constructor(v) { this.value = v; } _set(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) throw new Error(`bad sound value ${v} at ${t}`); this.value = v; } setValueAtTime(v, t) { this._set(v, t); } setTargetAtTime(v, t) { this._set(v, t); } exponentialRampToValueAtTime(v, t) { this._set(v, t); } linearRampToValueAtTime(v, t) { this._set(v, t); } cancelScheduledValues() {} }
/** Web Audio that keeps count of what is playing instead of making a sound. */
class Sound {
  constructor() { Object.assign(this, { currentTime: 0, sampleRate: 48000, state: 'suspended', playing: new Set(), destination: {} }); }
  _n(p = {}) { const n = { connect: (to) => to, disconnect() {} }; for (const k in p) n[k] = new Param(p[k]); return n; }
  _s(p) { const c = this, n = this._n(p); n.end = Infinity; n.start = (t = 0) => { n.at = Math.max(t, c.currentTime); c.playing.add(n); if (n.buffer && !n.loop) n.end = n.at + n.buffer.duration / n.playbackRate.value; }; n.stop = (t = 0) => { n.end = Math.min(n.end, Math.max(t, c.currentTime)); }; return n; }
  createGain() { return this._n({ gain: 1 }); } createBiquadFilter() { return this._n({ frequency: 350, Q: 1, gain: 0, detune: 0 }); } createStereoPanner() { return this._n({ pan: 0 }); } createDelay() { return this._n({ delayTime: 0 }); } createConvolver() { return this._n(); } createWaveShaper() { return this._n(); } createDynamicsCompressor() { return this._n({ threshold: 0, knee: 0, ratio: 1, attack: 0, release: 0 }); }
  createOscillator() { return this._s({ frequency: 440, detune: 0 }); } createBufferSource() { return this._s({ playbackRate: 1 }); }
  createBuffer(ch, n, rate) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { duration: n / rate, length: n, sampleRate: rate, getChannelData: (i) => d[i] }; }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); }
  tick(dt) { if (this.state !== 'running') return; this.currentTime += dt; for (const n of [...this.playing]) if (n.end <= this.currentTime) { this.playing.delete(n); n.onended?.(); } }
}

export const store = new Map(), on = { window: {}, document: {} };
let next = null;                                            // what the game asked to be called for the next frame
const listen = (o) => (t, f) => { (o[t] ||= []).push(f); };
const pen = () => new Proxy({}, { set(t, k, v) { t[k] = v; return true; }, get(t, k) { if (k in t) return t[k]; if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 5, actualBoundingBoxDescent: 2 }); if (/ImageData$/.test(String(k))) return (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)), width: w, height: h }); if (/^create/.test(String(k))) return () => ({ addColorStop() {}, setTransform() {} }); return () => {}; } });
const el = () => ({ style: {}, dataset: {}, hidden: false, textContent: '', classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, removeEventListener() {}, append() {}, prepend() {}, setAttribute() {}, querySelector: () => el(), getContext: pen, width: 0, height: 0, clientWidth: 844, clientHeight: 390 });
function stand() {
  Object.assign(globalThis, { innerWidth: 844, innerHeight: 390, devicePixelRatio: 3, addEventListener: listen(on.window), removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame: (f) => { next = f; return 1; }, AudioContext: Sound, location: { search: '' }, localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => store.delete(k) } });
  globalThis.self = globalThis.top = globalThis; globalThis.document = { hidden: false, getElementById: el, createElement: el, createElementNS: el, addEventListener: listen(on.document), removeEventListener() {}, body: el(), documentElement: el(), fonts: { load: async () => [], ready: Promise.resolve() } };
}
/** parts: names from src/world/parts.js, or the whole city. Call it again for a reload: `store` is what the browser kept. */
export async function boot({ parts } = {}) {
  let g = globalThis.__wp; if (g) { g = new g.constructor(); globalThis.__wp = g; g.boot(); } else { stand(); if (parts) globalThis.location.search = '?parts=' + parts.join(','); await import(MAIN); g = globalThis.__wp; }
  const wait = setInterval(() => { const f = next; next = null; f?.(0); }, 4); try { for (let i = 0; g.state === 'loading'; i++) { if (i > 6000) throw new Error('the game never started'); await new Promise((r) => setTimeout(r, 10)); } } finally { clearInterval(wait); } g.audio.bank.flush(); return g;
}
/** One frame as the browser would ask for it, through the game's own loop. */
export function frame(g, ms) { const f = next; next = null; f(ms); g.audio.ctx?.tick(1 / 60); }
/** Play for some seconds, sixty frames each. */
export function run(g, secs, plan) { if (plan !== undefined) g.ui.plan = plan; let t = g.last || 1000; for (let i = 0; i < secs * 60; i++) frame(g, t += 1000 / 60); }
