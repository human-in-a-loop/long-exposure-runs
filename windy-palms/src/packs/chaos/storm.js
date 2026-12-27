// A thunderstorm: the light goes, the rain comes sideways, and the lightning takes a personal interest.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { Mesh, MeshBasicMaterial, BufferGeometry, BufferAttribute, SphereGeometry, AdditiveBlending, DoubleSide, BackSide } from '../../../vendor/three.min.js';
import { TAU, floorAt, fair, slam, off } from './tools.js';

const DROPS = 300, CLOUDS = 12, KINKS = 22, FORKS = 3;
function drop() { const s = new Shape({ gloss: 0.9, c: 0xd8ecff, lamp: 6 }); s.box(-0.016, -0.55, -0.016, 0.016, 0.55, 0.016); return s; }
function cloud() {
  const s = new Shape({ gloss: 0 });
  for (const [x, y, z, rx, ry, c] of [[0, 0.4, 0, 6.5, 2.8, 0x3d4358], [-5.5, -0.3, 1, 4.6, 2.1, 0x333a4e], [5.4, -0.2, -0.8, 5, 2.3, 0x333a4e], [1.8, 2.2, 0.6, 4.2, 2.4, 0x565d74], [-2.6, 1.7, -1.2, 3.8, 2.1, 0x4a5168], [0.5, -0.8, 2.8, 4.4, 1.6, 0x2d3346]])
    s.with({ c }, () => s.at(x, y, z, () => s.ball(rx, ry, rx * 0.75, 12, 7)));
  return s;
}
function ring() { const s = new Shape({ lamp: 6, c: 0x9fd8ff }), n = 24, P = (i, r) => [Math.cos(i / n * TAU) * r, 0.07, Math.sin(i / n * TAU) * r]; for (let i = 0; i < n; i += 2) s.quad(P(i, 3.3), P(i, 2.8), P(i + 1, 2.8), P(i + 1, 3.3)); return s; }

/** A forked bolt, rebuilt for every strike. (The dome below is drawn over everything, so this is drawn after it.) */
function boltMesh() {
  const quads = KINKS * 2 * (1 + FORKS), g = new BufferGeometry(), idx = [];
  g.setAttribute('position', new BufferAttribute(new Float32Array(quads * 12), 3));
  for (let q = 0; q < quads; q++) { const i = q * 4; idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  g.setIndex(idx);
  const m = new Mesh(g, new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  m.material.color.setRGB(0.82, 0.9, 1); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; return m;
}
function shapeBolt(mesh, rand, x, y, z, top) {
  const a = mesh.geometry.attributes.position.array; let n = 0;
  const bar = (p, q, w) => { for (const [ox, oz] of [[w, 0], [0, w]]) { a.set([p[0] - ox, p[1], p[2] - oz, p[0] + ox, p[1], p[2] + oz, q[0] + ox, q[1], q[2] + oz, q[0] - ox, q[1], q[2] - oz], n); n += 12; } };
  const path = (from, to, wide, spread) => { let was = from; const pts = [from]; for (let i = 1; i <= KINKS; i++) { const u = i / KINKS, k = i < KINKS ? spread * Math.sin(Math.PI * u) : 0, is = [from[0] + (to[0] - from[0]) * u + (rand() - 0.5) * k, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u + (rand() - 0.5) * k]; bar(was, is, wide * (1 - u * 0.3)); was = is; pts.push(is); } return pts; };
  const main = path([x + (rand() - 0.5) * 14, top, z + (rand() - 0.5) * 14], [x, y, z], 0.6, 7);
  for (let f = 0; f < FORKS; f++) { const from = main[4 + f * 5]; path(from, [from[0] + (rand() - 0.5) * 22, from[1] - 6 - rand() * 12, from[2] + (rand() - 0.5) * 22], 0.22, 4); }
  mesh.geometry.attributes.position.needsUpdate = true;
}
function dome() {
  // no depth test: it is the light going out, over the street as much as over the sky
  const m = new Mesh(new SphereGeometry(70, 24, 16), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: BackSide, fog: false }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

defineChaos({
  id: 'storm', title: 'Thunderstorm', sub: 'Do not be the tallest thing', secs: 24, where: '*', button: 'Call a storm',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const rain = c.herd('rain', drop, DROPS), clouds = c.herd('clouds', cloud, CLOUDS, { crease: 60 }), aim = c.herd('aim', ring, 1);
    if (!e.drops) {
      e.wind = c.heading + Math.PI / 2 * (c.rand() < 0.5 ? 1 : -1); e.drops = Array.from({ length: DROPS }, () => [(c.rand() - 0.5) * 46, c.rand() * 26 - 6, (c.rand() - 0.5) * 46]);
      e.clouds = Array.from({ length: CLOUDS }, (_, i) => ({ x: i ? (c.rand() - 0.5) * 100 : 0, z: i ? (c.rand() - 0.5) * 100 : 0, y: 30 + c.rand() * 14, s: 1 + c.rand() * 0.9 }));
      e.next = 1.6; e.bolt = 0; e.flash = 0; e.gust = 0; e.level = p[1]; e.mesh = c.add(boltMesh()); e.dome = c.add(dome()); e.hits = 0;
      c.toast('Storm!', 'down'); c.sound('thunder', { near: 0.35 }); c.sound('gust');
    }
    const k = Math.min(1, e.t / 2.5, Math.max(0, (e.secs - e.t) / 3)), wx = Math.sin(e.wind), wz = Math.cos(e.wind);
    e.level += (p[1] - e.level) * Math.min(1, dt * 0.8);
    // rain, clouds, gloom
    const fall = 27, drift = 11; let n = 0;
    for (const d of e.drops) {
      d[1] -= fall * dt; d[0] += wx * drift * dt; d[2] += wz * drift * dt;
      if (d[1] < -6) { d[1] += 26; d[0] = (c.rand() - 0.5) * 46; d[2] = (c.rand() - 0.5) * 46; }
      if (n < DROPS * k) rain.set(n++, p[0] + d[0], p[1] + d[1], p[2] + d[2], e.wind, { pitch: Math.atan2(drift, fall), rate: 0, amp: 0 });
    }
    rain.flush(n);
    e.clouds.forEach((q, i) => { q.x += wx * 3 * dt; q.z += wz * 3 * dt; if (Math.abs(q.x) > 60) q.x *= -0.98; if (Math.abs(q.z) > 60) q.z *= -0.98; clouds.set(i, p[0] + q.x, e.level + q.y + (1 - k) * 30, p[2] + q.z, i * 2.4, { scale: q.s * (0.2 + 0.8 * k), rate: 0, amp: 0 }); });
    clouds.flush(CLOUDS);
    e.flash = Math.max(0, e.flash - dt);
    e.dome.position.set(p[0], p[1], p[2]); const m = e.dome.material;
    if (e.flash > 0) { m.color.setRGB(0.75, 0.82, 1); m.opacity = 0.28 * (e.flash / 0.14); } else { m.color.setRGB(0.012, 0.018, 0.05); m.opacity = 0.42 * k; }
    // the wind
    if (sk.mode === 'ground' || sk.mode === 'air') { sk.v[0] += wx * 1.6 * k * dt; sk.v[2] += wz * 1.6 * k * dt; }
    if ((e.gust -= dt) <= 0 && k > 0.5) { e.gust = 3.5 + c.rand() * 3; c.sound('gust'); }
    // lightning: a ring shows where, and then it arrives
    e.next -= dt;
    if (!e.aim && e.next <= 0 && e.t < e.secs - 2.5) {
      const keen = c.rand() < 0.4, a = c.heading + (c.rand() - 0.5) * 2.2, d = 9 + c.rand() * 24, x = keen ? p[0] + sk.v[0] * 0.8 + (c.rand() - 0.5) * 3 : p[0] + Math.sin(a) * d, z = keen ? p[2] + sk.v[2] * 0.8 + (c.rand() - 0.5) * 3 : p[2] + Math.cos(a) * d;
      e.aim = { x, z, y: floorAt(c, x, z) ?? p[1] - 4, t: keen ? 0.95 : 0.6 };
    }
    if (e.aim) {
      const q = e.aim; q.t -= dt;
      aim.set(0, q.x, q.y, q.z, e.t * 5, { scale: 0.35 + Math.max(0, q.t) }); aim.flush(1);
      c.fx?.p?.burst('spark', [q.x, q.y + 0.2, q.z], [0, 3, 0], 2, { spread: 2.5, up: 2, size: 1.1, color: 0x9fd8ff });
      if (q.t <= 0) {
        e.aim = null; e.next = 0.5 + c.rand() * 1.5; e.bolt = 0.3; e.flash = 0.14; shapeBolt(e.mesh, c.rand, q.x, q.y, q.z, q.y + 55);
        const near = Math.max(0.15, 1 - off(c, q.x, q.z) / 45);
        c.sound('thunder', { near }); c.event({ type: 'boom', p: [q.x, q.y, q.z], size: 0.9 }); c.event({ type: 'smash', p: [q.x, q.y, q.z], size: 1.4 }); c.shake(near * 0.8);
        if (off(c, q.x, q.z) < 3.8 && Math.abs(p[1] - q.y) < 6 && fair(sk)) { slam(sk, q.x, q.z, 8, 13, 'lightning', 14); c.toast(e.hits++ ? 'Zapped again!' : 'Zapped!', 'back'); }
      }
    } else aim.flush(0);
    e.bolt = Math.max(0, e.bolt - dt); e.mesh.visible = e.bolt > 0.2 || (e.bolt > 0 && e.bolt < 0.14);
  },
  end(c) {
    const e = c.e;
    for (const key of ['mesh', 'dome']) if (e[key]) { e[key].removeFromParent(); e[key].geometry.dispose(); e[key].material.dispose(); e[key] = null; }
  },
});
