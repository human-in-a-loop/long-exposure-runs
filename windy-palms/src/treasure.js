// Bottles bob off the coasts with a message in each. Read one and a golden X is waiting somewhere: get there, however you
// like, and dig it up.
import { Herd, Shape } from './packs/herd.js';
import { LAMP } from './life/shape.js';
import { beacon } from './jobs.js';
import { WATER_Y } from './world/layout.js';

/** bottle and at are [x, z]; the game finds the nearest water for one and the nearest flat dry ground for the other. */
export const HUNTS = [
  { id: 'beach', bottle: [-520, 180], at: [-360, -60], where: 'the city beach', note: 'My first stash is where the city takes its shoes off. Down on the sand, by the gulls.', find: 'A tin of bus tokens, very old', pay: 120 },
  { id: 'cobs', bottle: [-640, -40], at: [-93, -91], where: 'a Twin Cob', note: 'Hid it higher than the pigeons go. One of the round towers. You will want the lift.', find: 'A brass binocular and a sandwich', pay: 300 },
  { id: 'moss', isle: 'moss', bottle: [-880, -200], at: [-1070, -190], where: 'Mossgrove', note: 'Under Mossgrove, on the side that looks back at the city. Bring a towel.', find: 'Four lucky wheels. One still lucky', pay: 220 },
  { id: 'glim', isle: 'glim', bottle: [-900, 1300], at: [-1030, 1420], where: 'Glimmer Key', note: 'Where everything glows, my stash glows loudest. It is not radioactive. Probably.', find: 'A jar of night-light beetles, free to a good home', pay: 240 },
  { id: 'bones', isle: 'bones', bottle: [-1180, 520], at: [-1440, 500], where: 'the Boneyard', note: 'Big bones, small chest. Go where the old giants rest and count three ribs.', find: 'A tooth the size of a skateboard', pay: 280 },
  { id: 'ember', isle: 'ember', bottle: [700, 1040], at: [1060, 1140], where: 'Emberhead', note: 'The Cinder Cooks never look at their own back door. Emberhead. Do not stand in the lava.', find: 'A bottle of hot sauce, banned in four towns', pay: 260 },
  { id: 'frost', isle: 'frost', bottle: [60, 2460], at: [-150, 3060], where: 'Frostpeak', note: 'Cold feet, warm coins. West of the big white one, where the snow meets the sea.', find: 'A scarf as long as a bus', pay: 320 },
  { id: 'shell', isle: 'shell', bottle: [520, -1280], at: [438, -1384], where: 'Shellback', note: 'On the back of a sleeper. Dig quietly or do not dig at all.', find: 'One polite pearl the size of an orange', pay: 350 },
  { id: 'mesa', isle: 'mesa', bottle: [1900, -1320], at: [2480, -1230], where: 'Red Kite Mesa', note: 'Red rock, rattlers and one very nervous chest. East of the butte.', find: 'A kite made of old race posters', pay: 300 },
  { id: 'falls', isle: 'falls', bottle: [-330, -1830], at: [-190, -2210], where: 'Tumblewater', note: 'Loud water keeps secrets. East shore of Tumblewater, below the trees.', find: 'A paddle signed by a beaver', pay: 300 },
  { id: 'north', isle: 'north', bottle: [240, -3400], at: [500, -3760], where: 'Northreach', note: 'It was cold up north. I left my piggy bank anyway. Look east of the port.', find: 'A piggy bank with strong opinions', pay: 400 },
  { id: 'spud', isle: 'spud', bottle: [3560, 2560], at: [3720, 2800], where: 'Spudmore', note: 'Far, far away, among the potatoes. You know what you did.', find: 'The golden potato. It is mostly a potato', pay: 500 },
];

/** A green bottle with a rolled note in it, lying on the water. */
function bottle() {
  const s = new Shape({ gloss: 0.9 });
  s.at(0, 0, 0, { pitch: Math.PI / 2.2 }, () => {
    s.with({ c: 0x3fa66a }, () => { s.cyl(-0.28, 0.12, 0.13, 0.13, 8); s.cyl(0.12, 0.24, 0.13, 0.05, 8); s.cyl(0.24, 0.36, 0.05, 0.05, 8); });
    s.with({ c: 0xfff1c8, lamp: LAMP.ALWAYS }, () => s.cyl(-0.18, 0.06, 0.07, 0.07, 6));
    s.with({ c: 0xa8743c }, () => s.cyl(0.36, 0.42, 0.055, 0.055, 6));
  });
  return s;
}
function mark() {
  const s = new Shape({ gloss: 0.2 });
  for (const a of [Math.PI / 4, -Math.PI / 4]) { s.with({ c: 0xd8312c }, () => s.at(0, 0.06, 0, { yaw: a }, () => s.box(-0.2, 0, -1.3, 0.2, 0.08, 1.3))); s.with({ c: 0xf6c738, lamp: LAMP.ALWAYS }, () => s.at(0, 0.07, 0, { yaw: a }, () => s.box(-0.07, 0.02, -1.2, 0.07, 0.085, 1.2))); }
  return s;
}
function chest() {
  const s = new Shape({ gloss: 0.4 });
  const wood = { c: 0x8a5a32 }, band = { c: 0xf2c14e, gloss: 0.85 };
  s.with(wood, () => s.box(-0.55, 0, -0.35, 0.55, 0.45, 0.35));
  for (const x of [-0.4, 0.34]) s.with(band, () => s.box(x, -0.01, -0.36, x + 0.08, 0.46, 0.36));
  s.with(wood, () => s.at(0, 0.45, -0.35, { pitch: -1.9 }, () => s.box(-0.55, 0, 0, 0.55, 0.16, 0.7)));
  s.with({ c: 0xffd23f, lamp: LAMP.ALWAYS }, () => { for (const [x, z] of [[-0.3, 0], [0.05, 0.1], [0.3, -0.08], [-0.05, -0.12], [0.18, 0.14]]) s.at(x, 0.46, z, () => s.ball(0.16, 0.08, 0.16, 7, 4)); });
  return s;
}

export class Treasure {
  /** world: to find the water and the ground. scene: where to draw, or null. records: the saved game. spawns: the map's list, which gets the pins. */
  constructor(world, scene, records, spawns) {
    this.world = world; this.records = records; this.spawns = spawns; this.t = 0;
    const h = {}, ground = (x, z, from = 600) => (world.raycast(x, from, z, 0, -1, 0, from + 40, h) ? h : null);
    this.hunts = HUNTS.map((q) => ({ ...q, b: this._water(q.bottle[0], q.bottle[1], ground), x: this._land(q.at[0], q.at[1], ground) }));
    this._pins();
    if (!scene) return;
    const herd = (shape, name, n = this.hunts.length) => { const m = new Herd(shape, n, { hip: -9, neck: 99, tail: -99, name }); m.mesh.frustumCulled = false; scene.add(m.mesh); return m; };
    this.bottles = herd(bottle(), 'bottles'); this.marks = herd(mark(), 'marks'); this.chests = herd(chest(), 'chests');
    this.beam = beacon(60, 1.3); scene.add(this.beam);
  }

  /** The nearest bit of open water to (x, z). */
  _water(x, z, ground) {
    for (let r = 0; r <= 400; r += 12) for (let k = 0; k < (r ? 16 : 1); k++) {
      const a = k / 16 * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, w = this.world.waterAt(X, Z);
      if (w > -1e3 && !(ground(X, Z, w + 30)?.y > w - 1.2)) return [X, w, Z];
    }
    return [x, WATER_Y, z];
  }
  /** The nearest flat, dry, open piece of ground to (x, z). */
  _land(x, z, ground) {
    const flat = (X, Z) => { const g = ground(X, Z); if (!g || g.ny < 0.85 || g.y < WATER_Y + 0.5 || this.world.waterAt(X, Z) > g.y - 0.2) return null; const y = g.y; for (const [dx, dz] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) { const q = ground(X + dx, Z + dz, y + 3); if (!q || Math.abs(q.y - y) > 0.8) return null; } return [X, y, Z]; };
    for (let r = 0; r <= 240; r += 6) for (let k = 0; k < (r ? 20 : 1); k++) { const a = k / 20 * Math.PI * 2, got = flat(x + Math.sin(a) * r, z + Math.cos(a) * r); if (got) return got; }
    return [x, ground(x, z)?.y ?? 0, z];
  }

  state(q) { return this.records.dug?.[q.id] ? 'dug' : this.records.bottles?.[q.id] ? 'marked' : 'floating'; }

  /** A map pin for every X still to be dug up. It puts you a fair walk off, so there is still some finding to do. */
  _pins() {
    for (let i = this.spawns.length - 1; i >= 0; i--) if (this.spawns[i].id.startsWith('treasure-')) this.spawns.splice(i, 1);
    this.hunts.forEach((q, i) => {
      if (this.state(q) !== 'marked') return;
      const [x, y, z] = q.x, p = q.pinned || (q.pinned = this._start(x, y, z));
      this.spawns.push({ id: `treasure-${q.id}`, ...(q.isle ? { isle: q.isle } : {}), name: `Treasure: ${q.where}`, p, yaw: Math.atan2(x - p[0], z - p[2]) * 180 / Math.PI, desc: q.note, icon: 'flag', order: 90 + i, aloft: true });
    });
  }
  _start(x, y, z) {
    const h = {}; for (const r of [40, 28, 18, 8]) for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r;
      if (this.world.raycast(X, y + 14, Z, 0, -1, 0, 24, h) && h.ny > 0.85 && h.y > WATER_Y + 0.5 && Math.abs(h.y - y) < 6) return [X, h.y + 0.05, Z];
    }
    return [x, y + 0.05, z];
  }

  /** One physics step. Returns a bottle read or a chest dug up, if there was one. */
  step(sk) {
    const p = sk.p, o = sk.foot, aloft = sk.mode === 'air' || (o?.air || 0) > 0.05 || !!o?.swim;
    for (const q of this.hunts) {
      const state = this.state(q);
      if (state === 'floating') {
        const [x, y, z] = q.b; if (Math.hypot(p[0] - x, p[2] - z) < 3 && Math.abs(p[1] - y) < 3) { (this.records.bottles ||= {})[q.id] = 1; this._pins(); return { type: 'bottle', id: q.id, note: q.note, where: q.where, p: [x, y, z] }; }
      } else if (state === 'marked' && !aloft && sk.mode !== 'bail') {
        const [x, y, z] = q.x; if (Math.hypot(p[0] - x, p[2] - z) < 2.2 && Math.abs(p[1] - y) < 1.8) { (this.records.dug ||= {})[q.id] = 1; this.records.cash = (this.records.cash || 0) + q.pay; this._pins(); return { type: 'dug', id: q.id, find: q.find, pay: q.pay, p: [x, y, z] }; }
      }
    }
    return null;
  }

  /** dt: seconds of play. eye: the camera. */
  draw(dt, eye) {
    this.t += dt; if (!this.bottles) return;
    let b = 0, m = 0, c = 0, near = null, nd = 1600;
    this.hunts.forEach((q, i) => {
      const state = this.state(q);
      if (state === 'floating') { const [x, y, z] = q.b; this.bottles.set(b++, x, y + 0.05 + Math.sin(this.t * 1.7 + i) * 0.09, z, this.t * 0.4 + i * 2, { scale: 2.4, roll: Math.sin(this.t * 1.3 + i) * 0.25, rate: 0, amp: 0 }); }
      else if (state === 'marked') { const [x, y, z] = q.x; this.marks.set(m++, x, y + 0.02, z, 0, { rate: 0, amp: 0 }); const d = Math.hypot(x - eye.x, z - eye.z); if (d < nd) { nd = d; near = q; } }
      else { const [x, y, z] = q.x; this.chests.set(c++, x, y, z, i, { rate: 0, amp: 0 }); }
    });
    this.bottles.flush(b); this.marks.flush(m); this.chests.flush(c);
    this.beam.visible = !!near; if (near) { this.beam.position.set(near.x[0], near.x[1], near.x[2]); this.beam.updateMatrixWorld(); }
  }
}
