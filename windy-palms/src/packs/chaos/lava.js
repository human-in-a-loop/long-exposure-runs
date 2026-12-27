// The floor is lava. Not all of it: patches of it, all round you, and more wherever you go. Touch one and you will be
// leaving it in a hurry.
import { defineChaos } from '../registry.js';
import { InstancedMesh, CircleGeometry, ShaderMaterial, GLSL3, Matrix4 } from '../../../vendor/three.min.js';
import { TAU, fair, hop } from './tools.js';

const MAX = 34, _m = new Matrix4(), _h = {};
const VERT = `out vec2 vP; out float vSeed;
void main() { vP = position.xz; vSeed = fract(instanceMatrix[3][0] * .137 + instanceMatrix[3][2] * .291); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`;
const FRAG = `uniform float uTime; in vec2 vP; in float vSeed; out vec4 outCol;
void main() { float r = length(vP), a = atan(vP.y, vP.x), t = uTime + vSeed * 40.;
  float edge = .86 + .07 * sin(a * 5. + t * 1.7) + .05 * sin(a * 11. - t * 2.3); if (r > edge) discard;
  float n = sin(vP.x * 7. + t * 1.3) * sin(vP.y * 6. - t) + .5 * sin((vP.x + vP.y) * 13. + t * 2.1);
  vec3 hot = mix(vec3(.92, .18, .03), vec3(1., .72, .1), smoothstep(-.35, .8, n));
  hot = mix(hot, vec3(.2, .05, .04), smoothstep(edge - .16, edge - .02, r));
  outCol = vec4(hot, 1.); }`;

function make() {
  const g = new CircleGeometry(1, 30); g.rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(g, new ShaderMaterial({ name: 'trouble-lava', glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 } } }), MAX);
  mesh.frustumCulled = false; mesh.count = 0; return mesh;
}

defineChaos({
  id: 'lava', title: 'The floor is lava', sub: 'Do not touch the orange bits. Obviously', secs: 24, where: '*', button: 'Make the floor lava',
  update(c, dt) {
    const e = c.e, p = c.p, sk = c.sk;
    if (!e.list) { e.list = []; e.next = 0; e.hits = 0; e.cool = 0; e.mesh = make(); c.add(e.mesh); c.toast('The floor is lava!', 'up'); c.sound('flame'); }
    // fresh patches round wherever they are now, a few at a time, never right under their feet
    if (e.t < e.secs - 3 && (e.next -= dt) <= 0) {
      e.next = 0.12; if (e.list.length >= MAX) { const far = e.list.findIndex((q) => Math.hypot(q.x - p[0], q.z - p[2]) > 30 || Math.abs(q.y - p[1]) > 9); if (far >= 0) e.list.splice(far, 1); }
      if (e.list.length < MAX) {
        const a = c.rand() < 0.6 ? c.heading + (c.rand() - 0.5) * 2 : c.rand() * TAU, d = 4 + c.rand() * 20, x = p[0] + Math.sin(a) * d, z = p[2] + Math.cos(a) * d, r = 1.1 + c.rand() * 1.5;
        if (c.world.raycast(x, p[1] + 5, z, 0, -1, 0, 16, _h) && _h.ny > 0.985 && !(c.world.waterAt(x, z) > _h.y) && !e.list.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) e.list.push({ x, y: _h.y, z, r, age: 0 });
      }
    }
    e.cool -= dt; let n = 0;
    for (const q of e.list) {
      q.age += dt; const grow = Math.min(1, q.age * 2, Math.max(0, (e.secs - e.t) / 1.5));
      _m.makeScale(q.r * grow, 1, q.r * grow).setPosition(q.x, q.y + 0.035, q.z); e.mesh.setMatrixAt(n++, _m);
      if (e.cool <= 0 && grow >= 1 && fair(sk) && Math.hypot(p[0] - q.x, p[2] - q.z) < q.r * 0.82 && p[1] - q.y > -0.3 && p[1] - q.y < 0.35 && hop(sk, 8.5)) {
        e.cool = 0.9; e.hits++; c.sound('flame'); c.shake(0.35); if (e.hits <= 3 || e.hits % 3 === 0) c.toast(['Hot!', 'Hot hot hot!', 'Yeowch!'][e.hits % 3], 'up');
      }
    }
    e.mesh.count = n; e.mesh.instanceMatrix.needsUpdate = true; e.mesh.material.uniforms.uTime.value = e.t;
  },
  end(c) {
    const e = c.e;
    if (e.mesh) {
      if (e.t >= e.secs - 0.2) c.toast(e.hits ? `The floor cools. You toasted your wheels ${e.hits} ${e.hits === 1 ? 'time' : 'times'}` : 'Not one toe in the lava. Outstanding', e.hits ? 'down' : 'up');
      e.mesh.removeFromParent(); e.mesh.geometry.dispose(); e.mesh.material.dispose(); e.mesh.dispose?.(); e.mesh = null;
    }
  },
});
