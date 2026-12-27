// A very large goose has taken against you in particular. It runs, it flaps, it shouts. Outrun it or be honked over.
import { defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { floorAt, fair, slam, off } from './tools.js';

export const RUN = 7.6, REACH = 1.9;

function goose() {
  const s = new Shape({ gloss: 0.5 }), back = 0x8a6a48, belly = 0xd8c8a8, black = 0x17151a, white = 0xf6f1e6;
  s.with({ c: back }, () => { s.at(0, 0.78, -0.05, () => s.ball(0.34, 0.3, 0.56, 12, 8)); s.at(0, 0.88, -0.56, { pitch: -0.5 }, () => s.cyl(0, 0.34, 0.16, 0.02, 7)); });
  s.with({ c: belly }, () => s.at(0, 0.68, 0.06, () => s.ball(0.28, 0.22, 0.44, 10, 7)));
  s.with({ c: white }, () => s.at(0, 0.72, -0.5, () => s.ball(0.17, 0.13, 0.14, 8, 6)));
  s.with({ part: PART.HEAD }, () => {
    s.with({ c: black }, () => { s.rod([0, 0.86, 0.36], [0, 1.28, 0.58], 0.1); s.rod([0, 1.26, 0.57], [0, 1.62, 0.56], 0.085); s.at(0, 1.66, 0.61, () => s.ball(0.13, 0.12, 0.17, 10, 7)); });
    s.with({ c: white }, () => s.at(0, 1.62, 0.6, () => s.ball(0.137, 0.07, 0.09, 10, 6)));
    s.with({ c: 0x23202a }, () => { s.at(0, 1.64, 0.76, { pitch: Math.PI / 2 }, () => s.cyl(0, 0.2, 0.072, 0.012, 7)); });
    s.with({ c: 0xffd21f }, () => { for (const x of [-0.115, 0.115]) s.at(x, 1.71, 0.66, () => s.ball(0.03, 0.03, 0.03, 6, 4)); });
    s.with({ c: black }, () => { for (const x of [-0.14, 0.14]) { s.at(x, 1.71, 0.67, () => s.ball(0.013, 0.017, 0.013, 5, 4)); s.rod([x * 0.45, 1.78, 0.72], [x * 1.1, 1.74, 0.6], 0.016); } });
  });
  for (const x of [-0.34, 0.34]) s.with({ c: back, part: PART.WING }, () => { s.at(x, 0.83, -0.08, () => s.ball(0.07, 0.16, 0.42, 8, 6)); });
  for (const [x, part] of [[-0.15, PART.LEG_A], [0.15, PART.LEG_B]]) s.with({ c: black, part }, () => { s.rod([x, 0.54, -0.02], [x, 0.04, 0.02], 0.038); s.box(x - 0.1, 0, -0.04, x + 0.1, 0.04, 0.2); });
  return s;
}

defineChaos({
  id: 'goose', title: 'Goose on the loose', sub: 'It has seen you. It does not like what it saw', secs: 24, where: '*', button: 'Upset the goose',
  update(c, dt) {
    const e = c.e, sk = c.sk, p = c.p, herd = c.herd('goose', goose, 1, { hip: 0.54, wing: 0.86, neck: 0.95 });
    if (!e.g) {
      const x = p[0] - Math.sin(c.heading) * 9, z = p[2] - Math.cos(c.heading) * 9;
      e.g = { x, z, y: floorAt(c, x, z) ?? p[1], yaw: c.heading, sulk: 1.2, step: 0, honk: 0 }; e.hits = 0; c.toast('HONK', 'up'); c.sound('honk');
    }
    const g = e.g, leaving = e.t > e.secs - 4;
    let d = off(c, g.x, g.z);
    if (d > 45 && !leaving) { g.x = p[0] - Math.sin(c.heading) * 16; g.z = p[2] - Math.cos(c.heading) * 16; g.y = p[1] + 6; d = 16; c.sound('honk'); }      // it flew
    g.sulk -= dt;
    const want = leaving ? Math.atan2(g.x - p[0], g.z - p[2]) : Math.atan2(p[0] - g.x, p[2] - g.z), turn = ((want - g.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    g.yaw += Math.max(-3 * dt, Math.min(3 * dt, turn));
    const run = g.sulk > 0 ? 0 : leaving ? RUN * 0.6 : RUN * Math.min(1, 0.5 + d / 12);
    g.x += Math.sin(g.yaw) * run * dt; g.z += Math.cos(g.yaw) * run * dt; g.step += run * dt * 2.1;
    const floor = floorAt(c, g.x, g.z, 6); if (floor !== null) g.y = floor > g.y ? floor : Math.max(floor, g.y - 9 * dt);
    if (run > 1 && (g.honk -= dt) <= 0) { g.honk = 1.4 + c.rand() * 1.6; c.sound('honk'); }
    if (!leaving && g.sulk <= 0 && d < REACH && Math.abs(p[1] - g.y) < 1.8 && fair(sk)) {
      slam(sk, g.x, g.z, 7, 6, 'Honked', 9); e.hits++; g.sulk = 3; c.sound('honk'); c.sound('thud'); c.shake(0.5); c.toast(e.hits === 1 ? 'Honked!' : `Honked ${e.hits} times`, 'down');
    }
    herd.set(0, g.x, g.y, g.z, g.yaw, { scale: 2.1, phase: g.step, rate: 0, amp: run > 0 ? 1 : 0.15 });
    herd.flush(1);
    if (e.t > e.secs - 1.2 && !e.bye) { e.bye = true; c.toast(e.hits ? 'The goose considers the matter closed' : 'You outran the goose. It will remember this', e.hits ? 'down' : 'up'); }
  },
});
