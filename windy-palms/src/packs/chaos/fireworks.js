// Fireworks night, organised by nobody in particular. Some of the rockets have their own plans.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { Mesh, MeshBasicMaterial, SphereGeometry, BackSide } from '../../../vendor/three.min.js';
import { TAU, floorAt, fair, ahead, off } from './tools.js';

const MAX = 24, COLORS = [0xff4f8b, 0xffd23f, 0x4fd2ff, 0x8be05a, 0xc58bff, 0xff7a2f, 0xffffff];
function rocket() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: 0xffffff, slot: 1 }, () => { s.cyl(-0.3, 0.35, 0.14, 0.14, 8); s.cyl(0.35, 0.68, 0.18, 0.005, 8); });
  s.with({ c: 0xfff1c0, lamp: 6 }, () => s.at(0, -0.42, 0, () => s.ball(0.13, 0.19, 0.13, 7, 5)));
  s.with({ c: 0x8a6a45 }, () => s.box(-0.018, -1.35, 0.14, 0.018, 0.2, 0.17));
  return s;
}
function dusk() {
  // night falls on the whole picture at once (no depth test); the sparks are drawn after it and stay bright
  const m = new Mesh(new SphereGeometry(95, 24, 16), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: BackSide, fog: false }));
  m.material.color.setRGB(0.006, 0.008, 0.04); m.frustumCulled = false; m.renderOrder = 6; return m;
}

defineChaos({
  id: 'fireworks', title: 'Fireworks Night', sub: 'Stand well back. There is nowhere to stand well back', secs: 22, where: '*', button: 'Light the fireworks',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, herd = c.herd('rockets', rocket, MAX);
    if (!e.list) { e.list = []; e.next = 0.2; e.rogue = 3.5; e.finale = false; e.cool = 0; e.dusk = c.add(dusk()); c.toast('Fireworks!', 'dare'); c.sound('fireworks'); }
    const k = Math.min(1, e.t / 2, Math.max(0, (e.secs - e.t) / 2.5));
    e.dusk.position.set(p[0], p[1], p[2]); e.dusk.material.opacity = (c.night > 0.5 ? 0.1 : 0.5) * k;
    const light = (x, z, rogue = false) => {
      if (e.list.length >= MAX) return; const y = floorAt(c, x, z) ?? p[1] - 2, color = COLORS[Math.floor(c.rand() * COLORS.length)];
      if (rogue) e.list.push({ x, y: y + 0.6, z, vx: 0, vy: 0, vz: 0, fuse: 5, color, rogue: true, trail: 0 });
      else e.list.push({ x, y, z, vx: (c.rand() - 0.5) * 7, vy: 12 + c.rand() * 6, vz: (c.rand() - 0.5) * 7, fuse: 0.7 + c.rand() * 0.45, color, trail: 0 });
    };
    const burst = (q) => {
      q.dead = true; const at = [q.x, q.y, q.z];
      c.event({ type: 'skyburst', p: at, color: q.color }); c.event({ type: 'blast', p: at, size: 1.5 });
      if (c.rand() < 0.55) c.sound('skyburst');
    };
    // mostly ahead, and far enough off to be seen whole
    if (e.t < e.secs - 3 && (e.next -= dt) <= 0) { e.next = 0.16 + c.rand() * 0.3; const [x, z] = c.rand() < 0.85 ? ahead(c, 26, 54, 1.2) : ahead(c, 10, 34, 6.28); light(x, z); if (c.rand() < 0.2) c.sound('fireworks'); }
    if (e.t < e.secs - 5 && (e.rogue -= dt) <= 0) { e.rogue = 3.2 + c.rand() * 2; const [x, z] = ahead(c, 13, 19, 1.2); light(x, z, true); c.toast('Loose rocket!', 'down'); c.sound('fireworks'); }
    if (!e.finale && e.t > e.secs - 3.6) { e.finale = true; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; light(p[0] + Math.sin(a) * 34, p[2] + Math.cos(a) * 34); } c.sound('cannon'); c.toast('Grand finale!', 'dare'); }
    e.cool -= dt;
    for (const q of e.list) {
      q.fuse -= dt;
      if (q.rogue) {
        // along the ground, swerving, roughly your way
        const a = Math.atan2(p[0] - q.x, p[2] - q.z) + Math.sin(q.fuse * 9) * 0.75, v = 10.5; q.vx = Math.sin(a) * v; q.vz = Math.cos(a) * v; q.x += q.vx * dt; q.z += q.vz * dt;
        const y = floorAt(c, q.x, q.z, 4); if (y !== null) q.y += (y + 0.6 + Math.abs(Math.sin(q.fuse * 7)) * 0.7 - q.y) * Math.min(1, dt * 12);
        if (off(c, q.x, q.z) < 1.5 && Math.abs(p[1] + 0.6 - q.y) < 2 && e.cool <= 0 && fair(sk)) {
          if (sk.fling(q.vx * 0.5, 27, q.vz * 0.5)) { e.cool = 3; c.toast('Rocket powered!', 'up'); c.sound('cannon'); c.event({ type: 'swept', p: [...p] }); c.shake(0.8); burst(q); }
        }
      } else { q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
      if (!q.dead && q.fuse <= 0) burst(q);
      else if (!q.dead && (q.trail -= dt) <= 0) { q.trail = q.rogue ? 0.05 : 0.09; c.event({ type: 'flame', p: [q.x, q.y - 0.5, q.z], size: q.rogue ? 0.35 : 0.2 }); }
    }
    e.list = e.list.filter((q) => !q.dead);
    let n = 0;
    // (negative pitch tips the top of the rocket forwards, the way it is going)
    for (const q of e.list) herd.set(n++, q.x, q.y, q.z, Math.atan2(q.vx, q.vz), { scale: q.rogue ? 1.5 : 1.2, pitch: q.rogue ? -Math.PI / 2 : -Math.atan2(Math.hypot(q.vx, q.vz), Math.max(1, q.vy)), tint: q.color, rate: 0, amp: 0 });
    herd.flush(n);
    if (e.t > e.secs - 0.2) e.done = true;
  },
  end(c) { const e = c.e; if (e.dusk) { e.dusk.removeFromParent(); e.dusk.geometry.dispose(); e.dusk.material.dispose(); e.dusk = null; } },
});
