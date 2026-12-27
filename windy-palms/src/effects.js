// Turns simulation events into sparks, dust, splashes, confetti and streaks of wind.
import { SURF } from './world/materials.js';
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, ShaderMaterial, Vector3 } from '../vendor/three.min.js';
import { clamp01 } from './core/math.js';
import { current } from './world/seas.js';

const _flow = {};
/** Threads of air that hang still in the world, so the faster you go the faster they whip past. */
class Streaks {
  constructor(scene, n = 44) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', this.at = new InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = n; this.n = n;
    this.u = { uDir: { value: new Vector3(0, 0, 1) }, uEye: { value: new Vector3() }, uA: { value: 0 }, uLen: { value: 2 } };
    this.mesh = new Mesh(g, new ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: 2,
      vertexShader: 'attribute vec4 at; uniform vec3 uDir, uEye; uniform float uLen; varying vec2 vK; varying float vD; void main() { vec3 p = at.xyz + uDir * (position.y - 0.5) * uLen * (0.5 + at.w); vec3 e = uEye - p; vD = length(e); p += normalize(cross(uDir, e)) * position.x * (0.007 + vD * 0.0019); vK = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform float uA; varying vec2 vK; varying float vD; void main() { float a = uA * sin(vK.y * 3.1416) * (1.0 - vK.x * vK.x) * smoothstep(0.8, 3.0, vD) * smoothstep(42.0, 22.0, vD); gl_FragColor = vec4(1.0, 0.98, 0.94, a); }',
    })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  update(v, cam) {
    const sp = v.speed, k = v.mode === 'bail' ? 0 : clamp01((sp - 13) / 15), was = this.mesh.visible; this.mesh.visible = k > 0.01; if (!this.mesh.visible) return;
    const d = this.u.uDir.value.set(v.v[0] / sp, v.v[1] / sp, v.v[2] / sp), e = this.u.uEye.value.copy(cam.position), A = this.at.array; this.u.uA.value = 0.1 + k * 0.3; this.u.uLen.value = 1.2 + k * 3.4;
    const lx = d.z, lz = -d.x, l = Math.hypot(lx, lz) || 1, sx = lx / l, sz = lz / l, ux = d.y * sz, uy = d.z * sx - d.x * sz, uz = -d.y * sx;
    for (let i = 0; i < this.n; i++) {
      const j = i * 4, x = A[j] - e.x, y = A[j + 1] - e.y, z = A[j + 2] - e.z, f = x * d.x + y * d.y + z * d.z; if (was && f > -1 && f < 46 && x * x + y * y + z * z < 2300) continue;
      const a = Math.random() * 6.283, r = 2.2 + Math.random() * 7, c = Math.cos(a) * r, h = Math.abs(Math.sin(a)) * r * 0.8 - 0.4, ahead = was ? 24 + Math.random() * 20 : Math.random() * 44;
      A[j] = e.x + d.x * ahead + sx * c + ux * h; A[j + 1] = e.y + d.y * ahead + uy * h; A[j + 2] = e.z + d.z * ahead + sz * c + uz * h; A[j + 3] = Math.random();
    }
    this.at.needsUpdate = true;
  }
}

export class Effects {
  constructor(renderer) { this.p = renderer.particles; this.cam = renderer.camera; this.wind = new Streaks(renderer.scene); this.t = 0; }
  event(e, v) {
    const b = this.p, p = v.p;
    if (e.type === 'skyburst') { b.burst('star', e.p, [0, 1, 0], 60, { spread: 13, up: 6, size: 6, color: e.color }); b.burst('spark', e.p, [0, 2, 0], 40, { spread: 17, up: 8, size: 9, color: e.color }); }
    else if (e.type === 'cannon') { b.burst('smoke', e.p, [0, 2, 0], 50, { spread: 4, up: 3, size: 3 }); b.burst('fire', e.p, [0, 6, 0], 24, { spread: 3, up: 4, size: 2.4 }); b.burst('confetti', e.p, [0, 8, 0], 60, { spread: 6, up: 8, size: 1.6 }); }
    else if (e.type === 'boing') { b.burst('dust', e.p, [0, 0.5, 0], 18, { spread: 3, size: 1.6 }); b.burst('star', e.p, [0, 2, 0], 10, { spread: 2, up: 3 }); }
    else if (e.type === 'boots') b.burst('star', [e.p[0], e.p[1] + 1, e.p[2]], [0, 2, 0], 20, { spread: 2, up: 3, size: 1.4 });
    else if (e.type === 'whale') { const q = e.p, k = e.size; b.burst('splash', [q[0], q[1] + 0.6, q[2]], [0, 5, 0], 70, { spread: 9 * k, up: 8, size: 3 * k }); b.burst(e.wet ? 'smoke' : 'dust', q, [0, 1, 0], 44, { spread: 11 * k, up: 2.5, size: 5 * k }); if (!e.wet) b.burst('chip', [q[0], q[1] + 0.5, q[2]], [0, 7, 0], 46, { spread: 8 * k, up: 7, size: 3 }); }
    else if (e.type === 'whaleSplash') { b.burst('splash', [e.p[0], e.p[1] + 0.2, e.p[2]], [0, 3, 0], 16, { spread: 3 * e.size, up: 3.5, size: 2 }); if (!e.wet) b.burst('dust', e.p, [0, 0.4, 0], 6, { spread: 3, size: 2.4 }); }
    else if (e.type === 'spout') b.burst('splash', e.p, [0, 8, 0], 30, { spread: 1.1, up: 3.5, size: 2.2 });
    else if (e.type === 'boom') { const q = e.p, k = e.size; b.burst('spark', [q[0], q[1] + 0.6, q[2]], [0, 7, 0], 36, { spread: 12 * k, up: 9, size: 2 * k, color: 0xffa53a }); b.burst('fire', [q[0], q[1] + 1.2, q[2]], [0, 3, 0], 26, { spread: 5 * k, up: 4, size: 5 * k }); b.burst('smoke', [q[0], q[1] + 1, q[2]], [0, 3, 0], 18, { spread: 4 * k, up: 3, size: 4 * k }); b.burst('chip', q, [0, 4, 0], 16, { spread: 7 * k, up: 6 }); }
    else if (e.type === 'flame') { b.burst('fire', e.p, [0, 0, 0], 3, { spread: 1, up: 0.5, size: 3.6 * e.size }); b.burst('smoke', e.p, [0, 0.6, 0], 1, { spread: 0.6, size: 2.6 * e.size }); }
    else if (e.type === 'exhaust') { b.burst('spark', e.p, [v.v[0] * 0.5, 0.3, v.v[2] * 0.5], 4, { spread: 1.4, up: 0.6, size: 1.4, color: 0xffb13d }); b.burst('fire', e.p, [v.v[0] * 0.85, 0.2, v.v[2] * 0.85], 2, { spread: 0.25, up: 0.2, size: 0.8 }); b.burst('smoke', e.p, [0, 0.4, 0], 1, { spread: 0.3 }); }
    else if (e.type === 'thud') b.burst('dust', e.p, [0, 1, 0], 34, { spread: 11, up: 2.5, size: 3 });
    else if (e.type === 'swept' || e.type === 'boing') b.burst(e.type === 'boing' ? 'star' : 'leaf', e.p, [0, 3, 0], e.type === 'boing' ? 6 : 30, { spread: 3, up: 3 });
    else if (e.type === 'chute') b.burst('smoke', [p[0], p[1] + 2.4, p[2]], [0, 0, 0], 4, { spread: 1.4 });
    else if (e.type === 'land' && !e.onGrind && e.speed > 2) b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [v.v[0] * 0.25, 0.2, v.v[2] * 0.25], Math.min(16, 3 + e.speed * 1.4), { spread: 1.6, up: 0.7 });
    else if (e.type === 'footLand' && e.speed > 5 || e.type === 'hopOn') b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [0, 0.2, 0], 5, { spread: 1, up: 0.5, size: 0.8 }); else if (e.type === 'step' && e.surf === SURF.SAND) b.burst('sand', p, [0, 0.4, 0], 2, { spread: 0.6 });
    else if (e.type === 'dive') { const k = clamp01(((e.drop || 0) + e.speed * 0.4) / 14) * (e.horse ? 1.3 : 1), n = 10 + 40 * k; b.burst('splash', e.p, [e.v[0] * 0.15, 1.6 + 2.2 * k, e.v[2] * 0.15], n, { spread: 1.4 + 1.8 * k, up: 1.8 + 3 * k, size: 0.9 + 0.8 * k }); if (k > 0.3) b.burst('smoke', e.p, [0, 1, 0], 8 * k, { spread: 1.4, color: 0xe8f6fc }); }
    else if (e.type === 'splashdown') { const k = clamp01(e.speed / 20); b.burst('splash', e.p, [e.v[0] * 0.18, 2.6 + 4 * k, e.v[2] * 0.18], 30 + 60 * k, { spread: 1.8 + 3 * k, up: 2.6 + 5 * k, size: 1 + 1.3 * k }); b.burst('smoke', e.p, [0, 1.2, 0], 6 + 12 * k, { spread: 1.6 + 2 * k, color: 0xe8f6fc }); }
    else if (e.type === 'skip') b.burst('splash', e.p, [e.v[0] * 0.4, 2, e.v[2] * 0.4], 26, { spread: 1.8, up: 2.2, size: 0.9 });
    else if (e.type === 'ink') b.burst('ink', [e.p[0] - e.v[0] * 0.15, e.p[1] - 0.4, e.p[2] - e.v[2] * 0.15], [-e.v[0] * 0.2, 0, -e.v[2] * 0.2], 34, { spread: 4.5, up: 1.5, size: 2.2 });
    else if (e.type === 'plop' || e.type === 'bite' || e.type === 'caught') { const k = e.type === 'plop' ? 1 : e.type === 'bite' ? 1.5 : 2.6; b.burst('splash', [e.p[0], e.p[1] + 0.05, e.p[2]], [0, 1 + k * 0.5, 0], Math.round(7 * k), { spread: 0.4 * k, up: 0.8 + 0.4 * k, size: 0.35 + 0.12 * k }); }
    else if (e.type === 'stroke') b.burst('splash', e.p, [v.v[0] * 0.2, e.big ? 1.6 : 0.9, v.v[2] * 0.2], e.big ? 20 : 7, { spread: e.big ? 1.5 : 0.8, up: e.big ? 1.7 : 1.2, size: 0.8 });
    else if (e.type === 'swimOut') b.burst('splash', e.p, [0, 1.4, 0], 14, { spread: 1, up: 1.4, size: 0.7 }); else if (e.type === 'step' && e.wet) b.burst('splash', [p[0], p[1] + 0.25, p[2]], [v.v[0] * 0.3, 0.9, v.v[2] * 0.3], 3, { spread: 0.7, up: 0.8, size: 0.5 });
    else if (e.type === 'hoof') { if (e.deep) b.burst('splash', [p[0], p[1] + 0.4, p[2]], [v.v[0] * 0.4, 1.4, v.v[2] * 0.4], 5, { spread: 1.2, up: 1.2, size: 0.8 }); else if (e.run || e.surf === SURF.SAND) b.burst(e.surf === SURF.SAND ? 'sand' : 'dust', p, [v.v[0] * 0.1, 0.4, v.v[2] * 0.1], e.surf === SURF.SAND ? 3 : 1, { spread: 0.9, up: 0.5, size: 0.8 }); }
    else if (e.type === 'horseLand' || e.type === 'whoa' || e.type === 'dismount' && !e.fell) b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [0, 0.4, 0], e.type === 'horseLand' ? 12 : 6, { spread: 1.7, up: 0.8 });
    else if (e.type === 'carHop' || e.type === 'carLand' && e.speed > 3 || e.type === 'touchdown') { const k = e.type === 'carHop' ? 0.5 : Math.min(1.4, 0.4 + e.speed * 0.07); if (e.wet) b.burst('splash', p, [v.v[0] * 0.3, 2.4 * k, v.v[2] * 0.3], 30 * k, { spread: 3, up: 2.6, size: 1.1 }); else { b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [v.v[0] * 0.15, 0.4, v.v[2] * 0.15], 18 * k, { spread: 3.2, up: 0.9 }); if (e.speed > 11 && e.type === 'carLand') b.burst('spark', p, [v.v[0] * 0.5, 0.9, v.v[2] * 0.5], 16, { spread: 2.6, up: 1.4 }); } }
    else if (e.type === 'crash') { const f = v.f, at = [p[0] + f[0] * 2, p[1] + 0.7, p[2] + f[2] * 2], k = Math.min(1, e.speed / 18); b.burst('spark', at, [0, 1, 0], 8 + 20 * k, { spread: 3, up: 2 }); b.burst('dust', at, [0, 0.6, 0], 8 + 8 * k, { spread: 2, up: 1 }); if (k > 0.5) b.burst('star', at, [0, 1.6, 0], 5, { spread: 2, up: 1.6 }); }
    else if (e.type === 'takeoff') { if (e.wet) b.burst('splash', p, [0, 1.2, 0], 16, { spread: 3, up: 1 }); }
    else if (e.type === 'pop') b.burst('dust', p, [0, 0.1, 0], 3, { spread: 0.6, up: 0.3, size: 0.7 });
    else if (e.type === 'bail') { b.burst('dust', p, [v.v[0] * 0.3, 0.6, v.v[2] * 0.3], 14, { spread: 2.4, up: 1.6 }); b.burst('star', [p[0], p[1] + 0.8, p[2]], [0, 1.5, 0], 7, { spread: 2.2, up: 1.6 }); if (e.impact > 9) b.burst('chip', p, [0, 2, 0], 9, { spread: 2.5, up: 2.5 }); }
    else if (e.type === 'splash') { b.burst('splash', e.p || p, [v.v[0] * 0.15, 3.2, v.v[2] * 0.15], 46, { spread: 2.8, up: 4.2, size: 1.5 }); b.burst('smoke', e.p || p, [0, 1, 0], 8, { spread: 1.6, color: 0xe8f6fc }); }
    else if (e.type === 'grindOn' && e.surf === SURF.METAL) b.burst('spark', p, [v.v[0] * 0.4, 0.8, v.v[2] * 0.4], 12, { spread: 1.5, up: 1.6 });
    else if (e.type === 'curb' && e.speed > 5) b.burst('dust', p, [0, 0.2, 0], 3, { spread: 0.6 }); else if (e.type === 'gap') this.party(v);
  }
  party(v) { this.p.burst('confetti', [v.p[0], v.p[1] + 1.4, v.p[2]], [v.v[0] * 0.7, 2.6, v.v[2] * 0.7], 44, { spread: 2.6, up: 2.8 }); }
  /** Where the water is moving, bits stream past to say which way. */
  _drift(dt, p) {
    const c = current(p[0], p[1], p[2], _flow); if (c.k < 0.1) return; const speed = Math.hypot(c.x, c.y, c.z); this.owed = (this.owed || 0) + dt * 14 * speed;
    for (; this.owed >= 1; this.owed--) { const at = [p[0] - c.x * 0.7 + (Math.random() - 0.5) * 13, p[1] + 0.8 - c.y * 0.7 + (Math.random() - 0.5) * 8, p[2] - c.z * 0.7 + (Math.random() - 0.5) * 13]; if (at[1] < -6.2) this.p.burst('drift', at, [c.x, c.y, c.z], 1, { spread: 0.25, up: 0 }); }
  }
  update(dt, v) {
    this.wind.update(v, this.cam); if (!dt) return; if (v.mode === 'foot' && v.swim && v.dive) this._drift(dt, v.p); this.t += dt; if (this.t < 0.03) return; const n = Math.round(this.t / 0.03); this.t = 0; const p = v.p, b = this.p;
    if (v.mode === 'grind') { if (v.surf === SURF.METAL || v.grindKind === 'coping') b.burst('spark', p, [v.v[0] * 0.35, 0.5, v.v[2] * 0.35], n, { spread: 1.1, up: 1.3 }); else b.burst('dust', p, [0, 0.1, 0], n, { spread: 0.5, size: 0.6 }); }
    else if (v.mode === 'foot' && v.plunge) { b.burst('bubble', [p[0], p[1] + 0.9, p[2]], [0, 0.6, 0], 3 * n, { spread: 0.9, up: 0.4 }); }
    else if (v.mode === 'foot' && v.swim && v.speed > 1.2) { const f = v.f; b.burst('splash', [p[0] - f[0] * 0.9, p[1] + 1.2, p[2] - f[2] * 0.9], [0, 1, 0], Math.random() < 0.5 * n ? 1 + (v.burst > 0.3 ? 2 : 0) : 0, { spread: 0.5, up: 0.8, size: 0.5 }); }
    else if (v.mode === 'foot' && v.kind === 'boat') { if (v.speed > 2 && !(v.footAir > 0.1)) { const f = v.f; b.burst('splash', [p[0] - f[0] * 2.9, p[1] + 0.1, p[2] - f[2] * 2.9], [-v.v[0] * 0.12, 1 + v.speed * 0.07, -v.v[2] * 0.12], Math.min(7, 1 + Math.round(v.speed * 0.3)) * n, { spread: 1.2, up: 0.9, size: 0.7 + v.speed * 0.035 }); if (v.speed > 8) b.burst('splash', [p[0] + f[0] * 2.2, p[1] + 0.2, p[2] + f[2] * 2.2], [0, 1.2, 0], 2 * n, { spread: 2.4, up: 1, size: 0.7 }); } }
    else if (v.mode === 'foot' && v.kind === 'car') { if (v.skid) { const f = v.f; b.burst('smoke', [p[0] - f[0] * 1.5, p[1] + 0.1, p[2] - f[2] * 1.5], [v.v[0] * 0.2, 0.4, v.v[2] * 0.2], 2 * n, { spread: 1.6 }); } else if (v.speed > 5 && !(v.footAir > 0) && (v.surf === SURF.SAND || v.surf === SURF.GRASS || v.surf === SURF.ROCK)) b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [0, 0.8, 0], n, { spread: 2 }); }
    else if (v.mode === 'foot' && v.kind === 'jet' && v.footAir > 0) {                 // two thrusters and two boots' worth of fire
      const f = v.f, flat = Math.min(1, 0.25 + Math.abs(v.pace) / 30), back = 0.3 + flat * 1.0, y = p[1] + 0.95 + flat * 0.15, x = p[0] - f[0] * back, z = p[2] - f[2] * back, out = [v.v[0] * 0.75 - f[0] * 7, v.v[1] * 0.75 - 6 * (1 - flat), v.v[2] * 0.75 - f[2] * 7];
      for (let i = 0; i < 4; i++) { const k = i / 240; b.burst('fire', [x - v.v[0] * k, y - v.v[1] * k, z - v.v[2] * k], out, n, { spread: 0.25, up: 0, size: 0.75 }); } b.burst('smoke', [x - f[0] * 0.8, y - 0.2, z - f[2] * 0.8], [out[0] * 0.3, out[1] * 0.2, out[2] * 0.3], n, { spread: 0.35, up: 0.1, size: 0.8 }); }
    else if (v.mode === 'foot' && v.kind === 'heli') { if (v.pace > 0.6 && v.alt < 9 && Math.random() < 1 - v.alt / 10) { const a = Math.random() * 6.283, wet = v.surf === 0 && v.p[1] - v.alt < -5.5; b.burst(wet ? 'splash' : 'dust', [p[0] + Math.sin(a) * 2.6, p[1] - v.alt + 0.1, p[2] + Math.cos(a) * 2.6], [Math.sin(a) * 4, 0.6, Math.cos(a) * 4], wet ? 2 * n : n, { spread: 1, up: 0.5, size: wet ? 0.6 : 1 }); } }
    else if (v.mode === 'ground' && v.speed > 2) { if (v.slide) b.burst('smoke', p, [v.v[0] * 0.2, 0.3, v.v[2] * 0.2], n, { spread: 0.7 }); else if (v.surf === SURF.SAND) b.burst('sand', p, [0, 0.8, 0], n, { spread: 0.8 }); else if (v.surf === SURF.GRASS || v.surf === SURF.ROCK) { if (Math.random() < 0.5) b.burst('dust', p, [0, 0.3, 0], n, { spread: 0.7 }); } }
  }
}
