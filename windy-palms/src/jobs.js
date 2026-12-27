// Courier jobs: take something somewhere, by any means you like, before the clock runs out. A column of light stands on
// the destination. Some loads have a twist: a cake that does not survive slams, ice that will not wait, lobsters.
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, GLSL3, DoubleSide } from '../vendor/three.min.js';
import { G } from './render/globals.js';

export const CARGO = [
  { id: 'olives', what: 'A jar of extra olives', note: 'They keep. The customer will not' },
  { id: 'cake', what: 'A three tier cake', note: 'Every slam costs a tier', fragile: true },
  { id: 'lobsters', what: 'Two lively lobsters', note: 'They have opinions about your driving', chatter: ['A lobster is out of the bag', 'The lobsters are whispering', 'One lobster waves. Rude'] },
  { id: 'ice', what: 'A block of ice', note: 'It is melting as we speak', melts: true },
  { id: 'piano', what: 'A very small piano', note: 'It plays itself at bumps', fragile: true },
  { id: 'sparklers', what: 'A crate of sparklers', note: 'Do not stand near the rocket people' },
  { id: 'soup', what: 'Grandma soup, still hot', note: 'Spill it and she will know', fragile: true },
  { id: 'letter', what: 'A letter marked URGENT', note: 'It has been urgent since Tuesday', melts: true },
  { id: 'gnome', what: 'A garden gnome', note: 'Do not ask where he has been', chatter: ['The gnome winks', 'The gnome has turned to face you'] },
  { id: 'seeds', what: 'A sack of potato seeds', note: 'Spud business. Very serious' },
];
/** How far out a spot can be for a job: a short hop, or a proper trip across the water. */
const NEAR = 160, FAR = 9000, ARRIVE = 14, HEIGHT = 30;

export class Jobs {
  /** records: saved; jobs done and cash go in records.jobs and records.cash. */
  constructor(records, rand = Math.random) { this.r = records; this.rand = rand; this.now = null; this.offered = null; this.offerT = 0; this.t = 0; }
  get active() { return this.now; }
  /** Something to carry from where the player stands to one of the spots. giver: who is asking. */
  offer(spots, p, giver = 'Dispatch', avoid = null) {
    const far = (s) => Math.hypot(s.p[0] - p[0], s.p[2] - p[2]), open = spots.filter((s) => { const d = far(s); return !s.aloft && d > NEAR && d < FAR && s.id !== avoid; });
    if (!open.length) return null;
    // mostly around town, now and then across the sea
    const near = open.filter((s) => far(s) < 900), pool = near.length && this.rand() < 0.62 ? near : open;
    const to = pool[Math.floor(this.rand() * pool.length)], cargo = CARGO[Math.floor(this.rand() * CARGO.length)], d = far(to);
    const secs = Math.round((45 + d / (d > 900 ? 16 : 9)) * (cargo.melts ? 0.75 : 1) / 5) * 5;
    const pay = Math.round((100 + d * 0.5) * (cargo.fragile ? 1.35 : cargo.melts ? 1.3 : 1) / 10) * 10;
    return { giver, cargo, to: { id: to.id, name: to.name, p: [...to.p] }, dist: Math.round(d), secs, pay };
  }
  /** Accept it. */
  take(offer) { this.now = { ...offer, left: offer.secs, pay: offer.pay, slams: 0, said: this.t + 14 }; this.offered = null; return this.now; }
  drop() { const j = this.now; this.now = null; return j; }
  /**
   * One frame. view: the player as drawn. Returns events: { type: 'delivered' | 'late' | 'shaken' | 'chatter', ... }.
   * A slam (the player has just bailed) is told with slammed().
   */
  update(dt, view) {
    this.t += dt; const j = this.now, out = []; if (!j) return out;
    j.left -= dt; const p = view.p, d = Math.hypot(j.to.p[0] - p[0], j.to.p[2] - p[2]); j.dist = Math.round(d);
    if (d < ARRIVE && Math.abs(p[1] - j.to.p[1]) < HEIGHT && view.mode !== 'bail') {
      const tip = Math.round(j.pay * Math.max(0, j.left / j.secs) / 10) * 10; this.r.jobs = (this.r.jobs || 0) + 1; this.r.cash = (this.r.cash || 0) + j.pay + tip;
      out.push({ type: 'delivered', job: j, tip, total: this.r.cash }); this.now = null; return out;
    }
    if (j.left <= 0) { out.push({ type: 'late', job: j }); this.now = null; return out; }
    if (j.cargo.chatter && this.t > j.said) { j.said = this.t + 16 + this.rand() * 14; out.push({ type: 'chatter', text: j.cargo.chatter[Math.floor(this.rand() * j.cargo.chatter.length)] }); }
    return out;
  }
  /** The player slammed while carrying. */
  slammed() {
    const j = this.now; if (!j?.cargo.fragile) return null; j.slams++; j.pay = Math.max(10, Math.round(j.pay * 0.6 / 10) * 10);
    return { type: 'shaken', job: j, text: j.cargo.id === 'cake' ? 'There goes a tier' : j.cargo.id === 'soup' ? 'Soup everywhere' : 'That sounded expensive' };
  }
}

export const clockText = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const distText = (d) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`);
/** How far round to turn an arrow (degrees clockwise from straight ahead) to point from p to q, the camera facing heading. */
export const bearingDeg = (p, q, heading) => { let a = -(Math.atan2(q[0] - p[0], q[2] - p[2]) - heading) * 180 / Math.PI; return ((a % 360) + 540) % 360 - 180; };

/** The column of light over the destination: a tall open tube that fades upward and pulses. */
export function beacon(height = 160, radius = 3.2) {
  const N = 20, pos = [], up = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a) * radius, z = Math.sin(a) * radius; pos.push(x, 0, z, x, height, z); up.push(0, 1); }
  for (let i = 0; i < N; i++) { const v = i * 2; idx.push(v, v + 2, v + 3, v, v + 3, v + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('up', new BufferAttribute(new Float32Array(up), 1)); g.setIndex(idx);
  const m = new ShaderMaterial({ name: 'beacon', glslVersion: GLSL3, uniforms: { uTime: G.uTime }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'precision highp float; in float up; out float vUp; out vec3 vP; void main() { vUp = up; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; uniform float uTime; in float vUp; in vec3 vP; out vec4 outCol; void main() { float band = .75 + .25 * sin(vP.y * .7 - uTime * 6.); float a = (1. - vUp) * .62 * band; outCol = vec4(1., .74, .08, a); }' });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; return mesh;
}
