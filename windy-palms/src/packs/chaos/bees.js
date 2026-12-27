// You poked the hive. They are large, they are cross and they know where you are. Water puts them off.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { TAU, floorAt, fair, slam, hop, ahead } from './tools.js';

const N = 70;
function bee() {
  const s = new Shape({ gloss: 0.5 }), ring = (z, r) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const Z = [[-0.34, 0.02], [-0.24, 0.13], [-0.1, 0.18], [0.02, 0.19], [0.13, 0.15], [0.19, 0.09]];
  for (let i = 0; i < Z.length - 1; i++) s.with({ c: i % 2 ? 0x241c18 : 0xffc414 }, () => s.loft([ring(...Z[i]), ring(...Z[i + 1])], { caps: false }));
  s.with({ c: 0x241c18 }, () => { s.at(0, 0.01, 0.29, () => s.ball(0.12, 0.12, 0.12, 9, 6)); s.at(0, 0, -0.4, { pitch: -Math.PI / 2 }, () => s.cyl(0, 0.13, 0.04, 0.002, 5)); });
  s.with({ c: 0xff3b30, lamp: 6 }, () => { for (const x of [-0.07, 0.07]) s.at(x, 0.06, 0.38, () => s.ball(0.045, 0.04, 0.03, 6, 4)); });
  s.with({ c: 0xeaf6ff, part: PART.WING, gloss: 0.9 }, () => { for (const k of [-1, 1]) s.leaf([[k * 0.06, 0.16, 0.08], [k * 0.42, 0.2, 0.02], [k * 0.46, 0.2, -0.16], [k * 0.2, 0.18, -0.2], [k * 0.05, 0.16, -0.05]]); });
  return s;
}
function hive() {
  const s = new Shape({ gloss: 0.2 });
  for (const [y, r] of [[-0.95, 0.35], [-0.62, 0.7], [-0.25, 0.92], [0.15, 0.95], [0.55, 0.78], [0.9, 0.52], [1.18, 0.22]]) s.with({ c: (y * 3 | 0) % 2 ? 0xc98a2e : 0xe0a63e }, () => s.at(0, y, 0, () => s.ball(r, 0.25, r, 14, 5)));
  s.with({ c: 0x3a2408 }, () => s.at(0, -0.2, 0.86, () => s.ball(0.24, 0.24, 0.1, 10, 6)));
  s.with({ c: 0x6b4a2a }, () => { s.box(-0.09, 1.3, -0.09, 0.09, 1.9, 0.09); s.box(-1.3, 1.82, -0.1, 1.3, 2.0, 0.1); });
  return s;
}

defineChaos({
  id: 'bees', title: 'Angry Bees', sub: 'Somebody poked the hive. It was you', secs: 22, button: 'Poke the hive',
  where: ['city', 'spud', 'moss', 'shell', 'north', 'falls', 'lolly', 'petal', 'shroom', 'dino', 'junk', 'toy', 'driftsky', 'cloudnine'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, swarm = c.herd('swarm', bee, N, { wing: 0.16, crease: 50 }), nest = c.herd('hive', hive, 1, { crease: 50 });
    if (!e.list) {
      const [x, z] = ahead(c, 9, 13, 0.7), floor = floorAt(c, x, z) ?? p[1];
      e.hive = [x, Math.max(floor, p[1] - 4) + 3.1, z]; e.buzz = 0; e.cool = 1.5; e.stings = 0; e.wet = 0; e.out = 0;
      e.list = Array.from({ length: N }, (_, i) => ({ x: e.hive[0], y: e.hive[1], z: e.hive[2], vx: (c.rand() - 0.5) * 6, vy: (c.rand() - 0.3) * 5, vz: (c.rand() - 0.5) * 6, w: c.rand() * TAU, q: 3 + c.rand() * 3.5, r: 0.3 + c.rand() * 2.2, s: 0.85 + c.rand() * 0.6, at: 0.6 + i / N * 1.8 }));
      c.toast('Bees!', 'down'); c.sound('boing', { speed: 3 }); c.event({ type: 'buzz', p: [...e.hive] });
    }
    const swim = !!sk.foot?.swim; e.wet = swim ? e.wet + dt : 0; e.cool -= dt;
    const home = e.t > e.secs - 4 || e.wet > 3.5;
    if (e.wet > 0.4 && !e.said) { e.said = true; c.toast('Bees hate water', 'wave'); }
    const shake = e.t < 2.2 ? Math.sin(e.t * 40) * 0.12 : 0;
    nest.set(0, e.hive[0] + shake, e.hive[1], e.hive[2], 0, { roll: shake * 0.8, rate: 0, amp: 0 }); nest.flush(1);
    const tx = p[0] + sk.v[0] * 0.18, ty = p[1] + (swim ? 2.6 : 1.15), tz = p[2] + sk.v[2] * 0.18;
    let n = 0;
    for (const b of e.list) {
      if (e.t < b.at) continue;
      // each has its own idea of where exactly to be
      const gx = (home ? e.hive[0] : tx) + Math.cos(e.t * b.q + b.w) * b.r * 0.7, gy = (home ? e.hive[1] + (e.t > e.secs - 2 ? (e.t - e.secs + 2) * 14 : 0) : ty) + Math.sin(e.t * b.q * 1.3 + b.w) * 0.55, gz = (home ? e.hive[2] : tz) + Math.sin(e.t * b.q + b.w) * b.r * 0.7;
      const dx = gx - b.x, dy = gy - b.y, dz = gz - b.z, d = Math.hypot(dx, dy, dz) || 1, acc = 34;
      b.vx += dx / d * acc * dt; b.vy += dy / d * acc * dt; b.vz += dz / d * acc * dt;
      const drag = Math.exp(-1.3 * dt); b.vx *= drag; b.vy *= drag; b.vz *= drag;
      const sp = Math.hypot(b.vx, b.vy, b.vz), top = 11.5 + b.r; if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; b.vz *= top / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const sx = p[0] - b.x, sy = p[1] + 1 - b.y, sz = p[2] - b.z;
      if (!home && !swim && e.cool <= 0 && sx * sx + sy * sy + sz * sz < 0.75 && fair(sk)) {
        e.cool = 1.7; e.stings++; b.vx = -sx * 10; b.vz = -sz * 10; b.vy = 4;
        if (e.stings % 5 === 0) { slam(sk, b.x, b.z, 5, 7, 'bees', 8); c.toast('Stung off your board', 'back'); }
        else { hop(sk, 5.5); c.toast(['Ow!', 'Yowch!', 'Right on the ear!', 'Not the nose!', 'Bzz. Ow.'][(e.stings - 1) % 5], 'down'); }
        c.sound('boing', { speed: 2 }); c.shake(0.35);
      }
      if (home && d < 1.2 && e.t < e.secs - 2) continue;       // back indoors
      swarm.set(n++, b.x, b.y, b.z, Math.atan2(b.vx, b.vz), { scale: b.s * 0.52, rate: 46, phase: b.w, pitch: Math.max(-0.5, Math.min(0.5, b.vy * 0.06)) });
    }
    swarm.flush(n);
    if ((e.buzz -= dt) <= 0 && n) { e.buzz = 0.22; const b = e.list[(e.out = (e.out + 17) % N)]; c.event({ type: 'buzz', p: [b.x, b.y, b.z] }); }
    if (e.wet > 3.5 && n < 6) e.done = true;
  },
});
