// A sea serpent: humps through the water offshore, roars, and now and then lunges for a closer look. Inland it flies.
import { defineChaos } from '../registry.js';
import { Shape } from '../herd.js';
import { TAU, clamp, floorAt, wetAt, fair, slam, off } from './tools.js';

const SEG = 30, GAP = 1.35, HIDE = 0x1f9e8a, BELLY = 0xf2d36b, FIN = 0xff7a3d;
/** One ring of the hide: hide on top, belly underneath. */
function tube(s, stations) {
  const n = 12, ring = ([z, rx, ry, y = 0]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * rx, y + Math.sin(a) * ry, z]; });
  const R = stations.map(ring);
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.with(i >= 7 && i <= 10 ? { c: BELLY, slot: 0 } : { c: 0xffffff, slot: 1 }, () => s.quad(R[k][i], R[k][j], R[k + 1][j], R[k + 1][i])); }
}
function segment() {
  const s = new Shape({ gloss: 0.7 });
  tube(s, [[-0.95, 0.72, 0.7], [-0.45, 0.92, 0.88], [0.45, 0.92, 0.88], [0.95, 0.72, 0.7]]);
  s.with({ c: FIN }, () => s.leaf([[0, 0.8, -0.7], [0, 1.85, -0.45], [0, 0.85, 0.6]]));
  return s;
}
function fluke() {
  const s = new Shape({ gloss: 0.7 });
  tube(s, [[-2.2, 0.12, 0.12], [-0.8, 0.42, 0.4], [0.9, 0.74, 0.72]]);
  s.with({ c: FIN }, () => s.leaf([[0, 0, -1.8], [-2.0, 0.1, -3.6], [0, 0.1, -2.7], [2.0, 0.1, -3.6]]));
  return s;
}
function head() {
  const s = new Shape({ gloss: 0.75 });
  tube(s, [[-1.2, 0.95, 0.9], [0, 1.2, 1.0, 0.15], [1.1, 1.05, 0.72, 0.28], [2.3, 0.72, 0.42, 0.22], [2.95, 0.3, 0.2, 0.2]]);
  for (const k of [-1, 1]) {
    s.with({ c: 0xfff3a0, lamp: 6 }, () => s.at(k * 0.82, 0.82, 0.8, () => s.ball(0.3, 0.32, 0.3, 10, 7)));
    s.with({ c: 0x1d1a22 }, () => s.at(k * 0.98, 0.84, 1.03, () => s.ball(0.1, 0.22, 0.09, 8, 5)));
    s.with({ c: 0xf2ead8 }, () => s.at(k * 0.62, 0.95, -0.2, { pitch: -0.9, roll: -k * 0.45 }, () => s.cyl(0, 1.5, 0.22, 0.01, 7)));
    s.with({ c: FIN }, () => s.leaf([[k * 1.05, 0.5, -0.6], [k * 2.3, 1.1, -1.7], [k * 2.0, 0.1, -1.5], [k * 1.9, -0.7, -1.3], [k * 0.95, -0.2, -0.5]]));
    s.with({ c: 0x123f38 }, () => s.at(k * 0.24, 0.55, 2.62, () => s.ball(0.1, 0.07, 0.14, 7, 4)));
  }
  s.with({ c: 0xfbf6e6 }, () => { for (const k of [-1, 1]) for (const [z, x] of [[2.55, 0.42], [2.05, 0.62], [1.5, 0.8], [0.95, 0.92]]) s.at(k * x, -0.12, z, { pitch: Math.PI }, () => s.cyl(0, 0.36, 0.09, 0.005, 5)); });
  s.with({ c: FIN }, () => s.leaf([[0, 1.05, 0.3], [0, 2.3, -0.9], [0, 1.0, -1.1]]));
  return s;
}
function jaw() {
  const s = new Shape({ gloss: 0.6 });
  tube(s, [[0, 0.82, 0.3], [1.3, 0.62, 0.24], [2.6, 0.24, 0.12, 0.05]]);
  s.with({ c: 0xd8445e }, () => s.box(-0.4, 0.2, 0.2, 0.4, 0.3, 1.9));
  s.with({ c: 0xfbf6e6 }, () => { for (const k of [-1, 1]) for (const [z, x] of [[2.25, 0.3], [1.75, 0.45], [1.2, 0.58], [0.6, 0.68]]) s.at(k * x, 0.18, z, () => s.cyl(0, 0.34, 0.08, 0.005, 5)); });
  return s;
}

/** Sea near enough to live in: a spot with plenty of water round it, not too far from the player. */
function findSea(c) {
  let best = null, score = 0;
  for (let i = 0; i < 48; i++) {
    const a = c.heading + i * 2.39996, d = 24 + (i % 6) * 17, x = c.p[0] + Math.sin(a) * d, z = c.p[2] + Math.cos(a) * d; if (!wetAt(c, x, z, 4)) continue;
    let n = 1 - d * 0.012; for (const [ox, oz] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) if (wetAt(c, x + ox, z + oz, 4)) n++;
    if (n > score) { score = n; best = [x, z]; }
  }
  return best;
}

defineChaos({
  id: 'serpent', title: 'Sea Serpent', sub: 'It only wants a little look at you', secs: 30, button: 'Wake the serpent',
  where: ['city', 'shell', 'bones', 'glim', 'north', 'ember', 'moss', 'mesa', 'frost', 'spud', 'lolly', 'junk', 'petal', 'desert', 'dino'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const H = c.herd('head', head, 1, { crease: 55 }), J = c.herd('jaw', jaw, 1, { crease: 55 }), B = c.herd('body', segment, SEG, { crease: 55 }), T = c.herd('tail', fluke, 1, { crease: 55 });
    if (!e.trail) {
      const sea = findSea(c); e.fly = !sea;
      const [hx, hz] = sea || [p[0] + Math.sin(c.heading) * 26, p[2] + Math.cos(c.heading) * 26];
      e.home = [hx, hz]; e.wy = sea ? c.world.waterAt(hx, hz) : p[1] + 7;
      e.x = hx; e.z = hz; e.y = e.fly ? e.wy + 20 : e.wy - 8; e.yaw = Math.atan2(p[0] - hx, p[2] - hz) + Math.PI / 2; e.ang = Math.atan2(hz - p[2], hx - p[0]); e.go = 0;
      e.trail = Array.from({ length: 400 }, (_, i) => [e.x - Math.sin(e.yaw) * i * 0.2, e.y, e.z - Math.cos(e.yaw) * i * 0.2]);
      e.lunge = 0; e.next = 5.5; e.splash = 0; e.cool = 0; e.wet = []; e.open = 0;
      c.toast(e.fly ? 'A sky serpent!' : 'Sea serpent!', 'wave'); c.sound('belugaSong'); c.shake(0.6);
    }
    const leaving = e.t > e.secs - 4; e.cool -= dt;
    // where it wants its head to be: circling, rising and sinking, and every so often straight at you
    if (!leaving && (e.next -= dt) <= 0) { e.next = 7 + c.rand() * 3; const far = off(c, e.home[0], e.home[1]); if (far < 125 && sk.mode !== 'bail' && !sk.foot?.horse) { e.lunge = 2.6 + far / 24; c.sound('belugaSong'); c.shake(0.4); c.toast('It has seen you', 'wave'); } }
    e.lunge = Math.max(0, e.lunge - dt); if ((e.seek = (e.seek ?? 2) - dt) <= 0 && off(c, e.home[0], e.home[1]) > 112) { e.seek = 2; const s = findSea(c); if (s) e.home = s; else if (e.fly) e.home = [p[0], p[2]]; }
    e.ang += dt * 0.52;
    let tx = e.home[0] + Math.cos(e.ang) * 15, tz = e.home[1] + Math.sin(e.ang) * 15, ty = e.wy + (e.fly ? 3 + Math.sin(e.t * 1.6) * 4 : 1.2 + Math.sin(e.t * 1.5) * 4.6), speed = 12;
    if (e.lunge > 0) { tx = p[0]; tz = p[2]; ty = Math.max(e.wy + 1, p[1] + 1.2 + Math.max(0, off(c, e.x, e.z) - 5) * 0.35); speed = 19; }
    if (leaving) { ty = e.fly ? e.wy + 60 : e.wy - 14; speed = 10; }
    const want = Math.atan2(tx - e.x, tz - e.z), turn = (e.lunge > 0 ? 2.6 : 1.5) * dt; e.yaw += clamp(Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw)), -turn, turn);
    e.x += Math.sin(e.yaw) * speed * dt; e.z += Math.cos(e.yaw) * speed * dt; const was = e.y; e.y += clamp(ty - e.y, -11 * dt, 12 * dt) + 0;
    const rise = (e.y - was) / Math.max(dt, 1e-3);
    // the body follows exactly where the head has been
    const last = e.trail[0]; if (Math.hypot(e.x - last[0], e.y - last[1], e.z - last[2]) >= 0.2) { e.trail.unshift([e.x, e.y, e.z]); e.trail.length = Math.min(e.trail.length, 420); }
    const along = (dist) => { let d = dist, a = [e.x, e.y, e.z]; for (const b of e.trail) { const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l >= d && l > 0) { const k = d / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } d -= l; a = b; } return a; };
    const pitch = Math.atan2(rise, speed); e.splash -= dt;
    H.set(0, e.x, e.y, e.z, e.yaw, { pitch, scale: 1.15, tint: HIDE, rate: 0, amp: 0 }); H.flush(1);
    e.open = e.lunge > 0 ? Math.min(0.75, e.open + dt * 2.5) : Math.max(0.1 + 0.08 * Math.sin(e.t * 3), e.open - dt * 2);
    const fw = 0.25, dn = -0.62; J.set(0, e.x + Math.sin(e.yaw) * (fw * Math.cos(pitch) - dn * Math.sin(pitch)) * 1.15, e.y + (dn * Math.cos(pitch) + fw * Math.sin(pitch)) * 1.15, e.z + Math.cos(e.yaw) * (fw * Math.cos(pitch) - dn * Math.sin(pitch)) * 1.15, e.yaw, { pitch: pitch - e.open, scale: 1.15, tint: HIDE, rate: 0, amp: 0 }); J.flush(1);
    let prev = [e.x, e.y, e.z];
    for (let i = 0; i <= SEG; i++) {
      const at = along(2.1 + i * GAP), taper = i < SEG ? 1 - 0.55 * Math.max(0, (i - SEG * 0.45) / (SEG * 0.55)) : 0.45;
      const dx = prev[0] - at[0], dy = prev[1] - at[1], dz = prev[2] - at[2], yaw = Math.atan2(dx, dz), tilt = Math.atan2(dy, Math.hypot(dx, dz));
      if (i < SEG) B.set(i, at[0], at[1], at[2], yaw, { pitch: tilt, scale: taper * 1.05, tint: i % 4 === 0 ? 0x17806f : HIDE, rate: 0, amp: 0 });
      else T.set(0, at[0], at[1], at[2], yaw, { pitch: tilt, scale: 0.75, tint: HIDE, rate: 0, amp: 0 });
      // where a bit of it goes through the surface, the water hears about it
      if (!e.fly && i % 5 === 0) { const under = at[1] < e.wy; if (e.wet[i] !== undefined && e.wet[i] !== under && e.splash <= 0) { e.splash = 0.12; c.event({ type: 'whaleSplash', p: [at[0], e.wy, at[2]], size: 1.1, wet: true, up: !under }); } e.wet[i] = under; }
      prev = at;
    }
    B.flush(SEG); T.flush(1);
    if ((e.go -= dt) <= 0) { e.go = e.lunge > 0 ? 0.3 : 1.1; if (!e.fly && e.y < e.wy + 1) c.event({ type: 'spout', p: [e.x, e.wy, e.z], size: 1.4 }); }
    // close enough to be a problem
    if (!leaving && e.cool <= 0 && fair(sk)) {
      const bite = Math.hypot(p[0] - e.x, p[1] + 0.9 - e.y, p[2] - e.z);
      if (bite < 3.6) { e.cool = 4; e.lunge = 0; const dx = p[0] - e.x, dz = p[2] - e.z, d = Math.hypot(dx, dz) || 1; c.sound('chomp'); c.shake(0.8);
        if (sk.fling(dx / d * 8 + Math.sin(e.yaw) * 8, 22, dz / d * 8 + Math.cos(e.yaw) * 8)) { c.toast('Flicked by a serpent', 'up'); c.event({ type: 'swept', p: [...p] }); } else slam(sk, e.x, e.z, 9, 9, 'serpent', 12); }
    }
    if (leaving && e.t > e.secs - 0.3) e.done = true;
  },
});
