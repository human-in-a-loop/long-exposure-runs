// Crumbleton's old catapult, restored by somebody who should not have been allowed. It aims like the cannon (turn it,
// wind it for a longer or shorter throw, tap), and then the arm comes over and off you go, sitting in the bucket one moment
// and high over the sea the next.
import { defineRide } from '../registry.js';
import { Shape } from '../../life/shape.js';
import { rig, puffs, icon } from './common.js';
import { step as cannonStep } from './cannon.js';

export const step = cannonStep;
const WOOD = { c: 0x9a6a3e, gloss: 0.15 }, DARKW = { c: 0x6a4626, gloss: 0.15 }, IRON = { c: 0x3a3a44, gloss: 0.6 }, ROPE = { c: 0xd8c08a, gloss: 0.1 };

function frame() {
  const s = new Shape();
  s.with(WOOD, () => { for (const x of [-0.95, 0.75]) s.box(x, 0.35, -2.6, x + 0.2, 0.62, 2.1); for (const z of [-2.4, -0.4, 1.8]) s.box(-0.95, 0.4, z, 0.95, 0.56, z + 0.2); });
  s.with(DARKW, () => { for (const x of [-0.9, 0.78]) { s.rod([x + 0.06, 0.5, -0.7], [x + 0.06, 2.05, 0.3], 0.1); s.rod([x + 0.06, 0.5, 1.4], [x + 0.06, 2.05, 0.3], 0.1); } });
  s.with(IRON, () => s.rod([-1.05, 1.9, 0.3], [1.05, 1.9, 0.3], 0.07));
  for (const x of [-1.15, 1.0]) for (const z of [-2.0, 1.5]) { s.with(DARKW, () => s.at(x, 0.42, z, { roll: Math.PI / 2 }, () => s.cyl(-0.09, 0.09, 0.42, 0.42, 12))); s.with(IRON, () => s.at(x, 0.42, z, () => s.ball(0.13, 0.1, 0.1, 6, 5))); }
  return s;
}
/** The throwing arm, drawn about its axle: the bucket behind and low, the weight ahead. */
function arm() {
  const s = new Shape();
  s.with(WOOD, () => { s.rod([0, -0.75, -2.3], [0, 0.22, 0.6], 0.12); });
  s.with(DARKW, () => { s.box(-0.55, -0.95, -2.75, 0.55, -0.85, -1.85); for (const x of [-0.55, 0.45]) s.box(x, -0.95, -2.75, x + 0.1, -0.55, -1.85); s.box(-0.55, -0.95, -2.75, 0.55, -0.45, -2.65); });
  s.with(IRON, () => s.box(-0.45, -0.3, 0.55, 0.45, 0.45, 1.35));
  s.with(ROPE, () => { s.rod([-0.3, -0.3, 0.9], [0, 0.2, 0.55], 0.03); s.rod([0.3, -0.3, 0.9], [0, 0.2, 0.55], 0.03); });
  return s;
}

/** 0 cocked, then over in a quarter of a second, a pause, and wound slowly back. */
const swing = (dt) => (dt < 0.2 ? (dt / 0.2) ** 2 * 1.9 : dt < 0.9 ? 1.9 - Math.sin((dt - 0.2) * 18) * 0.12 * Math.max(0, 1 - (dt - 0.2) * 2) : Math.max(0, 1.9 * (1 - (dt - 0.9) / 1.6)));
function throwing(M, h, k, t) {
  const A = h.anim; if (!A) return;
  if (A.boom && A.seen !== A.boom) { A.seen = A.boom; A.t0 = t; }
  M.pitch = A.t0 === undefined ? 0 : swing(t - A.t0);
}

function extras(group) {
  const dust = puffs(group, 'pack-catapult-dust', 60, 0.02), seen = new Map();
  return {
    begin() {},
    draw(h) {
      const A = h.anim; if (!A?.boom || seen.get(h) === A.boom) return; seen.set(h, A.boom);
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, u = 2 + Math.random() * 4; dust.add(h.x + Math.cos(a), h.y + 0.3, h.z + Math.sin(a), Math.cos(a) * u, 0.5 + Math.random() * 1.5, Math.sin(a) * u, 0.25 + Math.random() * 0.4, 0.8 + Math.random() * 0.8, 0xc8b48a, 0.5); }
    },
    end(t) { dust.update(t); },
  };
}

defineRide({
  kind: 'catapult', name: 'Catapult', button: 'Sit in the catapult',
  icon: icon('<path d="M4 20h16M7 20l5-8 5 8M12 12L4 6M3 4.500a2.500 2.500 0 1 0 3 3M16 9h4v4"/>'),
  near: ['Sit in the catapult', 'Press H to climb on. Left and right aim, up and down set the distance, Space lets go, F climbs off', 'RB to climb on. Stick aims and sets the distance, A lets go, LB climbs off', 'Tap the catapult button to climb on'],
  tip: 'Turn with your thumb, push up or down to throw further or nearer, then tap. Pull your chute on the way down',
  arrive: 'Hop in the bucket', leave: 'Climb off',
  how: 'car', flies: false,
  form: { a: -2.4, b: 1.9, r: 1.0, top: 2.2, reach: 3.6, out: [[2, 0], [-2, 0], [0, -3.8], [0, 3.6]] },
  step,
  view: rig('catapult', [{ shape: frame, crease: 40 }, { shape: arm, crease: 40, at: [[0, 1.9, 0.3]], move: throwing }], { extras }),
  camera: { dist: 10, portraitDist: 13, height: 3.2, pitch: -0.2 },
  pose: { type: 'drive', seat: 1.25, z: -2.0, lean: -0.35, feet: 0.95, footz: -1.45, splay: 0.16, hands: [-0.05, -0.35, 0.35] },
  spots: [
    { id: 'catapult-castle', name: 'Mad Marjorie', at: [1400, 4.2, 3022, 180], c1: 0x9a6a3e, c2: 0x3a3a44 },
    { id: 'catapult-city', name: 'The Flinger', at: [-16, 104.2, -477, 0], c1: 0x9a6a3e, c2: 0x3a3a44 },
  ],
});
