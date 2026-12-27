// Big Pinchy, a very large crab: comes up out of the ground (or the sea), stomps over to see you, snaps, nips and tramples, then goes home.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { TAU, clamp, wrap, floorAt, fair, slam, ahead } from './tools.js';

const RED = 0xd8432f, DEEP = 0xa92f22, CREAM = 0xf4b58d;
/** A tapering round limb from a to b. */
function limb(s, a, b, r0, r1, n = 6) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  s.at(a[0], a[1], a[2], { yaw: Math.atan2(d[0], d[2]), pitch: Math.acos(clamp(d[1] / l, -1, 1)) }, () => s.cyl(0, l, r0, r1, n));
}
/** A curved horn along +Z: stations [z, y, radius]. */
function horn(s, st) { s.loft(st.map(([z, y, r]) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.8, z]; }))); }

function body() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: RED }, () => s.at(0, 3.6, 0, () => s.ball(3.7, 1.5, 2.7, 18, 10)));
  s.with({ c: CREAM }, () => s.at(0, 3.0, 0.1, () => s.ball(3.2, 1.0, 2.3, 16, 7)));
  for (const [x, z, r] of [[-1.8, -0.6, 0.5], [1.5, -1.0, 0.6], [0.2, 0.1, 0.45], [-0.8, -1.7, 0.4], [2.4, 0.5, 0.35], [-2.5, 0.6, 0.4], [1.0, 1.2, 0.3]]) {
    const y = 3.6 + 1.5 * Math.sqrt(Math.max(0, 1 - (x / 3.7) ** 2 - (z / 2.7) ** 2));
    s.with({ c: 0xff8a5c }, () => s.at(x, y - 0.12, z, () => s.ball(r, r * 0.45, r, 8, 4)));
  }
  for (let i = 0; i < 11; i++) { const a = -1.9 + i * 0.38; s.with({ c: DEEP }, () => s.at(Math.sin(a) * 3.5, 3.6, Math.cos(a) * 2.55, { yaw: a, pitch: Math.PI / 2 }, () => s.cyl(0, 0.75, 0.28, 0.01, 6))); }
  // mouth
  s.with({ c: 0x3a1c18 }, () => s.box(-0.8, 2.85, 2.3, 0.8, 3.25, 2.55));
  for (const x of [-0.5, -0.17, 0.17, 0.5]) s.with({ c: 0xfff4e0 }, () => s.box(x - 0.11, 3.08, 2.5, x + 0.11, 3.27, 2.62));
  // eyes on stalks, with cross little eyebrows
  for (const k of [-1, 1]) {
    s.with({ c: RED }, () => limb(s, [k * 0.8, 4.4, 1.9], [k * 1.2, 5.9, 2.35], 0.3, 0.2));
    s.with({ c: 0xfdfaf2, gloss: 0.8 }, () => s.at(k * 1.2, 6.15, 2.4, () => s.ball(0.56, 0.56, 0.5, 12, 8)));
    s.with({ c: 0x1d1a22, gloss: 0.9 }, () => s.at(k * 1.1, 6.1, 2.86, () => s.ball(0.24, 0.26, 0.12, 9, 6)));
    s.with({ c: DEEP }, () => s.at(k * 1.2, 6.78, 2.66, { roll: k * 0.42 }, () => s.box(-0.55, -0.11, -0.14, 0.55, 0.11, 0.14)));
  }
  // eight legs, stepping in two sets
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
    const z = -1.7 + i * 0.95, part = (i + (k > 0 ? 1 : 0)) % 2 ? PART.LEG_A : PART.LEG_B;
    const hip = [k * 2.7, 3.0, z], knee = [k * 4.9, 4.5, z + (i - 1.5) * 0.55], foot = [k * 6.1, 0, z + (i - 1.5) * 1.0];
    s.with({ c: RED, part }, () => { limb(s, hip, knee, 0.45, 0.34); s.at(...knee, () => s.ball(0.42, 0.42, 0.42, 8, 5)); });
    s.with({ c: DEEP, part }, () => limb(s, knee, foot, 0.36, 0.03));
  }
  // the arms the claws are on
  for (const k of [-1, 1]) s.with({ c: RED }, () => { limb(s, [k * 2.6, 3.3, 1.7], [k * 4.5, 3.7, 2.9], 0.55, 0.45, 8); s.at(k * 4.5, 3.7, 2.9, () => s.ball(0.55, 0.55, 0.55, 8, 5)); limb(s, [k * 4.5, 3.7, 2.9], [k * 3.8, 4.2, 4.3], 0.45, 0.55, 8); });
  return s;
}
/** The fixed half of a claw, hung from its wrist. */
function claw() {
  const s = new Shape({ gloss: 0.65, c: RED });
  s.at(0, 0, 1.0, () => s.ball(1.15, 0.95, 1.45, 14, 8));
  s.with({ c: 0xff8a5c }, () => s.at(0, 0.72, 0.7, () => s.ball(0.5, 0.3, 0.6, 8, 5)));
  horn(s, [[1.7, -0.35, 0.62], [2.6, -0.62, 0.45], [3.4, -0.52, 0.26], [3.95, -0.2, 0.04]]);
  s.with({ c: CREAM }, () => { for (const z of [2.3, 2.75, 3.2]) s.at(0, -0.22, z, () => s.cyl(0, 0.3, 0.12, 0.01, 6)); });
  return s;
}
/** The moving half, hinged where it joins the palm. */
function jaw() {
  const s = new Shape({ gloss: 0.65, c: RED });
  horn(s, [[0, 0.25, 0.68], [0.9, 0.5, 0.52], [1.8, 0.32, 0.3], [2.4, -0.15, 0.04]]);
  s.with({ c: CREAM }, () => { for (const z of [0.7, 1.15, 1.6]) s.at(0, 0.12, z, { roll: Math.PI }, () => s.cyl(0, 0.3, 0.12, 0.01, 6)); });
  return s;
}

defineChaos({
  id: 'crab', title: 'Big Pinchy', sub: 'Something large and pinchy', secs: 30, button: 'Summon Big Pinchy',
  where: ['city', 'shell', 'bones', 'ember', 'spud', 'mesa', 'moss', 'lolly', 'dino', 'desert', 'junk', 'toy', 'petal'],
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p;
    const hull = c.herd('body', body, 1, { hip: 3.2, crease: 50 }), claws = c.herd('claws', claw, 2, { crease: 50 }), jaws = c.herd('jaws', jaw, 2, { crease: 50 });
    if (e.x === undefined) {
      const [x, z] = ahead(c, 30, 40, 0.8); e.x = x; e.z = z; e.y = e.to = floorAt(c, x, z, 30) ?? p[1];
      e.yaw = Math.atan2(p[0] - x, p[2] - z); e.rise = 0; e.stride = 0; e.cool = 2.5; e.look = 0; e.clack = 1; e.puff = 0; e.nips = 0;
      c.toast('Big Pinchy!', 'wave'); c.sound('ram'); c.sound('belugaSong'); c.shake(0.8);
    }
    const leaving = e.t > e.secs - 3.5; e.rise = leaving ? Math.max(0, e.rise - dt / 3) : Math.min(1, e.rise + dt / 1.6);
    const dx = p[0] - e.x, dz = p[2] - e.z, d = Math.hypot(dx, dz) || 1;
    if (!leaving) e.yaw += clamp(wrap(Math.atan2(dx, dz) - e.yaw), -1.3 * dt, 1.3 * dt);
    const pace = leaving || e.rise < 0.9 || d < 6.5 ? 0 : d > 45 ? 14 : 7;
    if (pace) {
      const x = e.x + Math.sin(e.yaw) * pace * dt, z = e.z + Math.cos(e.yaw) * pace * dt;
      if ((e.look -= dt) <= 0) { e.look = 0.15; const y = floorAt(c, x, z, 30); if (y !== null) e.to = y; }
      if (e.to - e.y < 16) { e.x = x; e.z = z; }
      if ((e.stride += pace * dt) > 3.4) { e.stride = 0; c.event({ type: 'thud', p: [e.x, e.y, e.z], size: 1.3 }); c.event({ type: 'smash', p: [e.x, e.y, e.z], size: 1.6 }); }
    }
    e.y += (e.to - e.y) * Math.min(1, dt * 4);
    if (e.rise < 1 && (e.puff -= dt) <= 0) { e.puff = 0.16; const a = c.rand() * TAU; c.event({ type: 'thud', p: [e.x + Math.cos(a) * 4, e.y, e.z + Math.sin(a) * 4], size: 0.8 }); }

    // draw: the body bobs as it walks; the claws wave about and snap
    const y = e.y - (1 - e.rise) * 7.5, bob = pace ? Math.abs(Math.sin(e.t * 7)) * 0.25 : Math.sin(e.t * 2) * 0.12, cs = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    const at = (lx, ly, lz) => [e.x + lx * cs + lz * sn, y + bob + ly, e.z - lx * sn + lz * cs];
    hull.set(0, e.x, y + bob, e.z, e.yaw, { rate: 9, amp: pace ? 0.8 : 0.08, roll: Math.sin(e.t * 3.5) * (pace ? 0.04 : 0.015) }); hull.flush(1);
    const lunge = Math.max(0, (e.grab || 0) - dt); e.grab = lunge;
    [1, -1].forEach((k, i) => {
      const lift = Math.sin(e.t * 2.3 + i * 2.1) * 0.6 + lunge * 2.2, w = at(k * 3.8, 4.2 + lift, 4.3 + lunge * 1.6), yaw = e.yaw - k * 0.28;
      const open = lunge > 0 ? 0.05 : 0.12 + 0.55 * Math.max(0, Math.sin(e.t * 4.1 + i * 1.9));
      claws.set(i, w[0], w[1], w[2], yaw, { pitch: 0.1 + lunge * 0.6 });
      const h = 0.35, f = 1.75, p2 = 0.1 + lunge * 0.6, up = h * Math.cos(p2) + f * Math.sin(p2), fw = f * Math.cos(p2) - h * Math.sin(p2);
      jaws.set(i, w[0] + Math.sin(yaw) * fw, w[1] + up, w[2] + Math.cos(yaw) * fw, yaw, { pitch: p2 + open });
    });
    claws.flush(2); jaws.flush(2);
    if ((e.clack -= dt) <= 0 && d < 45) { e.clack = 0.55 + c.rand() * 0.9; c.event({ type: 'shot', p: at(c.rand() < 0.5 ? 3.8 : -3.8, 4, 6) }); }

    // and the harm
    e.cool -= dt; const up = p[1] - e.y;
    if (!leaving && e.rise > 0.95 && e.cool <= 0 && d < 9.5 && up > -4 && up < 9 && fair(sk)) {
      if (d < 4.5) { slam(sk, e.x, e.z, 11, 12, 'crab', 14); c.toast('Trampled by a crab', 'back'); c.sound('ram'); e.cool = 4; }
      else if (sk.fling(dx / d * 10, 24, dz / d * 10)) { e.cool = 5.5; e.grab = 1; c.toast(e.nips++ ? 'Nipped again!' : 'Nip!', 'wave'); c.sound('chomp'); c.event({ type: 'swept', p: [...p] }); c.shake(0.7); }
    }
    if (leaving && e.rise <= 0) e.done = true;
  },
});
