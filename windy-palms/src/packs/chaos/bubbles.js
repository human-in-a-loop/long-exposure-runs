// Giant soap bubbles drift about. Touch one and it takes you up, then lets you down all at once.
import { defineChaos } from '../registry.js';
import { InstancedMesh, SphereGeometry, ShaderMaterial, GLSL3, Matrix4 } from '../../../vendor/three.min.js';
import { TAU, floorAt, ahead } from './tools.js';

const MAX = 22, _m = new Matrix4();
const VERT = `out vec3 vN, vV; out float vSeed;
void main() { mat4 m = modelViewMatrix * instanceMatrix; vec4 mv = m * vec4(position, 1.); vN = mat3(m) * normal; vV = -mv.xyz; vSeed = fract(instanceMatrix[0][0] * 7.31) + position.y * .35; gl_Position = projectionMatrix * mv; }`;
const FRAG = `in vec3 vN, vV; in float vSeed; out vec4 outCol;
void main() { vec3 n = normalize(vN), v = normalize(vV); float rim = 1. - abs(dot(n, v)), glint = pow(max(dot(reflect(-v, n), normalize(vec3(.35, .75, .5))), 0.), 36.);
  vec3 hue = .6 + .4 * cos(6.2831 * (rim * 1.3 + vSeed + vec3(0., .33, .67)));
  outCol = vec4(mix(hue, vec3(1.), glint), .09 + .72 * rim * rim + glint * .9); }`;

function make() {
  const mesh = new InstancedMesh(new SphereGeometry(1, 20, 14), new ShaderMaterial({ name: 'trouble-bubble', glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }), MAX);
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.count = 0; return mesh;
}
const release = (c) => { const e = c.e; if (e.held && c.sk.beam === e.beam) c.sk.beam = null; e.held = null; e.beam = null; };

defineChaos({
  id: 'bubbles', title: 'Bubble Trouble', sub: 'Touch one. Go on. What could happen', secs: 26, where: '*', button: 'Blow bubbles',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    if (!e.list) { e.list = []; e.next = 0; e.held = null; e.beam = null; e.mesh = make(); c.add(e.mesh); c.toast('Bubbles!', 'up'); c.sound('boing', { speed: 4 }); }
    if (e.t < e.secs - 5 && (e.next -= dt) <= 0 && e.list.length < MAX) {
      e.next = e.list.length < 9 ? 0.12 : 0.5;
      const ring = e.list.length % 3 === 0, [x, z] = ring ? ahead(c, 4, 12, 1.2) : ahead(c, 4, 20, 6.28), floor = floorAt(c, x, z) ?? p[1], r = 1.05 + c.rand() * 0.85;
      e.list.push({ x, z, y: Math.max(floor, p[1] - 3) + r * 0.4, r, vy: 0.25 + c.rand() * 0.5, age: 0, life: 7 + c.rand() * 5, w: c.rand() * TAU, grow: 0 });
      if (e.list.length % 3 === 0) c.sound('boing', { speed: 2 });
    }
    const pop = (q) => { q.dead = true; c.event({ type: 'boing', p: [q.x, q.y, q.z] }); c.event({ type: 'skip', p: [q.x, q.y, q.z], v: [0, 0, 0] }); };
    for (const q of e.list) {
      q.age += dt; q.grow = Math.min(1, q.grow + dt * 2.5);
      if (q === e.held) {
        // up we go: the bubble carries its passenger about, wobbling, and then thinks better of it. Not so high that the
        // landing hurts, unless there is nothing underneath at all.
        q.ride += dt; if ((q.look -= dt) <= 0) { q.look = 0.2; const f = floorAt(c, q.x, q.z, 2); q.top = f === null ? q.y + 9 : f + 6.3; }
        q.y += Math.max(-2, Math.min(4.2, (q.top - q.y) * 1.6)) * dt; q.x += Math.sin(e.t * 1.3 + q.w) * 2.6 * dt; q.z += Math.cos(e.t * 1.1 + q.w) * 2.6 * dt;
        if (sk.beam !== e.beam || sk.mode !== 'air') { release(c); pop(q); continue; }
        e.beam.x = q.x; e.beam.y = q.y - 0.95; e.beam.z = q.z;
        if (q.ride > q.until) { release(c); sk.v[0] = Math.sin(q.w) * 4; sk.v[1] = 1.5; sk.v[2] = Math.cos(q.w) * 4; pop(q); c.toast('Pop!', 'down'); c.sound('boing', { speed: 3 }); c.sound('catch'); c.shake(0.4); }
        continue;
      }
      const dx = p[0] - q.x, dz = p[2] - q.z, dy = p[1] + 0.9 - q.y, d = Math.hypot(dx, dz) || 1, pull = d < 14 && Math.abs(dy) < 6 ? 1.3 : 0.2;
      q.x += (dx / d * pull + Math.sin(e.t * 0.8 + q.w) * 0.6) * dt; q.z += (dz / d * pull + Math.cos(e.t * 0.9 + q.w) * 0.6) * dt;
      q.y += (q.vy * (d < 9 ? 0.3 : 1) + Math.sin(e.t * 2 + q.w) * 0.25 + (d < 9 ? Math.max(-1, Math.min(1, dy)) * 0.7 : 0)) * dt;
      if (q.age > q.life) { pop(q); continue; }
      if (!e.held && sk.mode !== 'bail' && !sk.beam && !sk.foot?.horse && d < q.r + 0.25 && Math.abs(dy) < q.r + 0.5 && q.grow >= 1 && sk.fling(0, 3, 0)) {
        sk.high = false;             // carried, not falling: no parachute nagging
        e.held = q; e.beam = sk.beam = { x: q.x, y: q.y - 0.95, z: q.z }; q.ride = 0; q.look = 0; q.until = 3.4 + c.rand() * 2; q.r = Math.max(q.r, 1.75); c.toast('Bubbled!', 'up'); c.sound('boing', { speed: 26 }); c.event({ type: 'boing', p: [...p] });
      }
    }
    e.list = e.list.filter((q) => !q.dead);
    let n = 0;
    for (const q of e.list) { const s = q.r * q.grow, k = Math.sin(e.t * 3 + q.w) * 0.05; _m.makeScale(s * (1 + k), s * (1 - k), s * (1 + k)).setPosition(q.x, q.y, q.z); e.mesh.setMatrixAt(n++, _m); }
    e.mesh.count = n; e.mesh.instanceMatrix.needsUpdate = true;
    if (e.t > e.secs - 5 && !e.list.length) e.done = true;
  },
  end(c) {
    const e = c.e; release(c);
    if (e.mesh) { e.mesh.removeFromParent(); e.mesh.geometry.dispose(); e.mesh.material.dispose(); e.mesh.dispose?.(); e.mesh = null; }
  },
});
