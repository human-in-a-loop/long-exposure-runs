// What the open sea does when you are out on it: a humpback throws itself clear of the water now and then, and flying
// fish skitter across the bows of anything moving fast.
import { Herd, Shape, PART } from './packs/herd.js';
import { whale } from './life/whale.js';

const TAU = Math.PI * 2, BREACH = 3.6;

/** A flying fish, about half a metre, nose to +Z, with its long fins out. */
function flyer() {
  const s = new Shape({ gloss: 0.85 });
  s.with({ c: 0x3f74b5 }, () => s.body([[-0.22, 0.012, -0.02, 0.02], [-0.05, 0.055, -0.05, 0.06], [0.14, 0.05, -0.05, 0.05], [0.28, 0.008, -0.008, 0.008]], { r: 0.04 }));
  s.with({ c: 0xdfeef7, part: PART.WING }, () => { for (const x of [-1, 1]) { s.tri([x * 0.04, 0.01, 0.1], [x * 0.34, 0.03, -0.08], [x * 0.04, 0.01, -0.05]); s.tri([x * 0.04, 0.01, -0.05], [x * 0.34, 0.03, -0.08], [x * 0.04, 0.01, 0.1]); } });
  s.with({ c: 0x2e5c90 }, () => { s.tri([0, 0.01, -0.2], [0, 0.09, -0.34], [0, -0.07, -0.3]); s.tri([0, 0.01, -0.2], [0, -0.07, -0.3], [0, 0.09, -0.34]); });
  return s;
}

export class OpenSea {
  /** game: main.js (world, fx, audio, ui). scene: where to draw, or null. */
  constructor(game, scene, rand = Math.random) {
    this.g = game; this.rand = rand; this.t = 0; this.jump = null; this.wait = 14 + rand() * 20; this.school = []; this.fishWait = 6; this.told = false;
    if (!scene) return;
    const herd = (shape, max, opts) => { const h = new Herd(shape, max, opts); h.mesh.frustumCulled = false; scene.add(h.mesh); return h; };
    this.whale = herd(whale(), 1, { hip: -9, neck: 99, tail: -99, name: 'humpback' });
    this.fish = herd(flyer(), 24, { hip: -9, wing: 0.02, tail: -99, neck: 99, name: 'flyingfish', double: true });
  }

  /** The height of the water at (x, z) if it is deep open sea there, else null. */
  openSea(x, z, deep = 14) {
    const w = this.g.world, y = w.waterAt(x, z); if (!(y > -1e3)) return null;
    const h = {}; return !w.raycast(x, y - 0.3, z, 0, -1, 0, deep, h) ? y : null;
  }

  /** Somewhere out ahead of the camera to put on a show. look: [x, z] of the camera's way. */
  _spot(p, look, near, far) {
    for (let k = 0; k < 6; k++) {
      const a = Math.atan2(look[0], look[1]) + (this.rand() - 0.5) * 1.2, r = near + this.rand() * (far - near), x = p[0] + Math.sin(a) * r, z = p[2] + Math.cos(a) * r, y = this.openSea(x, z);
      if (y !== null) return { x, y, z, a };
    }
    return null;
  }

  _whale(dt, p, look) {
    const J = this.jump;
    if (!J) {
      if (this.openSea(p[0], p[2], 8) === null || p[1] < -9) return;            // only while out on (or over) the sea, not under it
      if ((this.wait -= dt) > 0) return; const s = this._spot(p, look, 40, 110); if (!s) { this.wait = 4; return; }
      this.jump = { ...s, t: 0, yaw: s.a + Math.PI / 2 + (this.rand() - 0.5) * 0.8, size: 1.4 + this.rand() * 0.6, spin: this.rand() < 0.5 ? -1 : 1, out: false };
      this.wait = 28 + this.rand() * 40; return;
    }
    J.t += dt; const k = J.t / BREACH;
    if (!J.out && k > 0.14) { J.out = true; this._splash(J, 0, 40); this.g.audio?.life?.({ type: 'breach', p: [J.x, J.y, J.z] }); if (!this.told) { this.told = true; this.g.ui?.event({ type: 'note', text: 'A humpback!', icon: 'wave' }); } }
    if (J.out && !J.down && k > 0.8) { J.down = true; this._splash(J, (k - 0.5) * 9, 90); this.g.audio?.life?.({ type: 'breach', p: [J.x, J.y, J.z] }); }
    if (k >= 1) this.jump = null;
  }
  _splash(J, ahead, n) {
    const q = [J.x + Math.sin(J.yaw) * ahead, J.y + 0.4, J.z + Math.cos(J.yaw) * ahead];
    this.g.fx?.p.burst('splash', q, [0, 6, 0], n, { spread: 7, up: 8, size: 3.2 });
  }

  _fish(dt, p, look, speed) {
    for (const f of this.school) { f.t += dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.vy -= 2.4 * dt; if (f.y < f.sea && f.vy < 0) { if (f.hops-- > 0) { f.vy = 1.6 + this.rand(); f.y = f.sea; } else f.gone = true; } }
    this.school = this.school.filter((f) => !f.gone && f.t < 6);
    if (this.school.length || speed < 7 || (this.fishWait -= dt) > 0 || Math.abs(p[1] + 6) > 5) return;
    this.fishWait = 9 + this.rand() * 16; const s = this._spot(p, look, 14, 30); if (!s) return;
    const side = this.rand() < 0.5 ? -1 : 1, a = Math.atan2(look[0], look[1]) + side * 1.3, n = 10 + Math.floor(this.rand() * 14);
    this.school = Array.from({ length: n }, () => ({ x: s.x - Math.sin(a) * 8 + (this.rand() - 0.5) * 9, z: s.z - Math.cos(a) * 8 + (this.rand() - 0.5) * 9, y: s.y, sea: s.y, vx: Math.sin(a) * (9 + this.rand() * 4), vz: Math.cos(a) * (9 + this.rand() * 4), vy: 2.2 + this.rand() * 2, t: -this.rand() * 0.5, hops: 1 + Math.floor(this.rand() * 3), size: 0.9 + this.rand() * 0.6 }));
  }

  /** dt: seconds of play. p: the player. eye: the camera. look: [x, z] the way it faces. speed: the player's. */
  update(dt, p, eye, look, speed) {
    this.t += dt;
    if (dt > 0) { this._whale(dt, p, look); this._fish(dt, p, look, speed); }
    if (!this.whale) return;
    const J = this.jump;
    if (J) {
      // up out of the water nose first, over, and down on its back
      const k = J.t / BREACH, arc = Math.sin(Math.min(1, k * 1.05) * Math.PI), along = (k - 0.5) * 7, pitch = 1.38 - k * k * 2.1, roll = J.spin * Math.max(0, k - 0.3) * 3.2;
      this.whale.set(0, J.x + Math.sin(J.yaw) * along, J.y - 8 * J.size + arc * 12.5 * J.size, J.z + Math.cos(J.yaw) * along, J.yaw, { scale: J.size, pitch, roll, rate: 0, amp: 0, tint: 0x3d5a78 });
    }
    this.whale.flush(J ? 1 : 0);
    let n = 0; for (const f of this.school) if (f.t > 0) this.fish.set(n++, f.x, f.y, f.z, Math.atan2(f.vx, f.vz), { scale: f.size, pitch: f.vy * 0.12, rate: 26, amp: 0.25, phase: n * 1.7 });
    this.fish.flush(n);
  }
}
