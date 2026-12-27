// Companions. Walk or roll up to one slowly and it is yours: it comes everywhere with you, on the board, in a car, through
// the sea and out of the sky, and the dog has a nose for golden doughnuts. Stand still where you met it to leave it there.
import { Herd, Shape, PART } from './packs/herd.js';

export const PETS = [
  { id: 'biscuit', name: 'Biscuit', what: 'a scruffy dog', at: ['chrome', 2.5, 6], gait: 'run', say: 'woof', nose: true, lag: 1.7 },
  { id: 'mango', name: 'Mango', what: 'a parrot', at: ['pier', -3, 5], gait: 'fly', say: 'squawk' },
  { id: 'pebble', name: 'Pebble', what: 'a penguin chick', at: ['frost', 3, 5], gait: 'run', say: 'penguin', lag: 2.1, dives: true },
  { id: 'bolt', name: 'Bolt', what: 'a little hovering robot', at: ['junk-gate', 3, 4], gait: 'hover', say: 'alien' },
  { id: 'inky', name: 'Inky', what: 'a baby octopus', p: [1204, -80, -1045], gait: 'float', say: 'squeak', dives: true },
];
const SEA = -6, STEP = 0.3, TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export class Pets {
  /** game: main.js (world, sk, settings, records, places, spawns, ui, audio). scene: where they are drawn, or null. */
  constructor(game, scene) {
    this.g = game; this.t = 0; this.trail = []; this.armed = true; this.near = 0; this.stay = 0; this.smell = null; this.sniff = 0; this.woof = 0; this.told = new Set();
    this.homes = PETS.map((q) => ({ ...q, home: this._home(q) })).filter((q) => q.home);
    this.me = { p: [0, 0, 0], last: [0, 0, 0], yaw: 0, moving: 0, air: false, id: null, still: 0 };
    this.meshes = null;
    if (!scene) return;
    const herd = (shape, name, opts) => { const h = new Herd(shape, 1, { name: `pet-${name}`, ...opts }); h.mesh.frustumCulled = false; scene.add(h.mesh); h.flush(0); return h; };
    this.meshes = {
      biscuit: herd(dog(), 'biscuit', { hip: 0.3, tail: -0.3, neck: 0.3 }), mango: herd(parrot(), 'mango', { hip: 0.06, wing: 0.2, tail: -0.1, double: true }),
      pebble: herd(chick(), 'pebble', { hip: 0.08, wing: 0.34, neck: 0.02 }), bolt: herd(robot(), 'bolt', { neck: 9, double: true }), inky: herd(octopus(), 'inky', {}),
      lift: herd(balloon(), 'lift', {}), hearts: new Herd(heart(), PETS.length, { name: 'pet-hearts' }),
    };
    this.meshes.hearts.mesh.frustumCulled = false; scene.add(this.meshes.hearts.mesh);
  }

  _home(q) {
    if (q.p) return [...q.p];
    const [id, r, a] = q.at, s = this.g.spawns?.find((x) => x.id === id); if (!s) return null;
    const yaw = s.yaw * Math.PI / 180, fx = Math.sin(yaw), fz = Math.cos(yaw), h = {};
    for (const k of [1, 0.6, 0.3, 0]) {
      const x = s.p[0] - fz * r * k + fx * a * k, z = s.p[2] + fx * r * k + fz * a * k;
      if (this.g.world.raycast(x, s.p[1] + 2.5, z, 0, -1, 0, 6, h) && h.ny > 0.9 && Math.abs(h.y - s.p[1]) < 1.5) return [x, h.y, z];
    }
    return [...s.p];
  }

  /** The one that is coming with you, or null. */
  get pet() { return this.homes.find((q) => q.id === this.g.settings.pet) || null; }
  /** Its own noise, from where it is (the sounds with a place to them: audio.life). */
  _say(q) { this.g.audio?.life({ type: q.say, p: (this.me.id === q.id && this.me.p) || q.home }); }
  _toast(text) { this.g.ui?.event({ type: 'note', text, icon: 'paw' }); }

  adopt(q, v) {
    this.g.settings.pet = q.id; this.armed = false; this.near = 0; this.g.save?.();
    this._start(v?.p || q.home, q.home); this._say(q);
    this._toast(`${q.name}, ${q.what}, is coming with you. Stand still back here to leave ${q.name} again`);
  }
  home(v) {
    const q = this.pet; if (!q) return;
    this.g.settings.pet = ''; this.armed = false; this.stay = 0; this.me.id = null; this.g.save?.(); this._say(q); this._toast(`${q.name} is staying here`);
  }
  _start(p, from) {
    const P = this.me; P.id = this.g.settings.pet; P.p = [...(from || [p[0] + 1.2, p[1], p[2]])]; P.last = [...p]; P.moving = 0; P.still = 0; this.trail = [[...p]];
  }

  update(dt, v) {
    if (!(dt > 0)) return;
    this.t += dt; const p = v.p, speed = this.g.sk.speed, q = this.pet;
    let near = null, anywhere = false;
    for (const h of this.homes) { const d = flat(p, h.home); if (d < 5) anywhere = true; if (h !== q && d < 2.4 && Math.abs(p[1] - h.home[1]) < 2.8) near = h; }
    if (near && speed < 4 && this.armed) { if ((this.near += dt) > 0.6) this.adopt(near, v); } else this.near = 0;
    if (q && this.armed && flat(p, q.home) < 2.4 && Math.abs(p[1] - q.home[1]) < 2.8 && speed < 0.6 && !v.mount) { if ((this.stay += dt) > 3) this.home(v); } else this.stay = 0;
    if (!this.armed && !anywhere) this.armed = true;
    const now = this.pet; if (now) this._follow(now, dt, v);
  }

  /** The point d metres back along the way you came. */
  _back(p, d) {
    let a = p;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const b = this.trail[i], l = dist(a, b);
      if (l >= d) { const k = d / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      d -= l; a = b;
    }
    return [...a];
  }
  _smell(p) {
    const found = this.g.records.secrets || {}; let best = null, d = 90;
    for (const s of this.g.places?.secrets?.() || []) { const e = flat(p, s.p); if (!found[s.id] && e < d && Math.abs(s.p[1] - p[1]) < 60) { best = s; d = e; } }
    return best;
  }

  _follow(q, dt, v) {
    const P = this.me, p = v.p, sk = this.g.sk, yaw = Math.atan2(v.f?.[0] ?? 0, v.f?.[2] ?? 1);
    if (P.id !== q.id || dist(p, P.last) > 30) this._start(p);        // a new friend, or you were somewhere else a moment ago
    const step = dist(p, P.last); P.still = step / dt < 0.4 ? P.still + dt : 0; P.last = [p[0], p[1], p[2]];
    const end = this.trail[this.trail.length - 1];
    if (dist(p, end) > STEP) { this.trail.push([p[0], p[1], p[2]]); if (this.trail.length > 80) this.trail.shift(); }
    const wet = !!v.swim || !!v.dive, top = sk.foot?.wy ?? SEA, riding = !!v.mount;
    let T;
    if (q.gait === 'fly') {
      if (P.still > 1.4 && !riding && !wet) T = [p[0] + Math.cos(yaw) * 0.31, p[1] + 1.3, p[2] - Math.sin(yaw) * 0.31];      // on the shoulder
      else { const a = this.t * 1.7; T = [p[0] + Math.cos(a) * 1.3, p[1] + 2 + Math.sin(this.t * 2.3) * 0.25, p[2] + Math.sin(a) * 1.3]; if (wet) T[1] = Math.max(T[1], top + 1.2); }
    } else {
      T = this._back(p, (q.lag || 1.9) + (riding ? 2.4 : 0));
      if (flat(T, p) < 0.8 && !riding) { T[0] = p[0] - Math.sin(yaw) * 0.9 + Math.cos(yaw) * 0.7; T[2] = p[2] - Math.cos(yaw) * 0.9 - Math.sin(yaw) * 0.7; }
      else if (!riding) { T[0] += Math.cos(yaw) * 0.6; T[2] -= Math.sin(yaw) * 0.6; }      // a little to one side, so you can both be seen
      if (q.gait === 'hover') T[1] += 1.35 + Math.sin(this.t * 3) * 0.12;
      else if (q.gait === 'float') T[1] += (wet ? 0.3 : 1.05) + Math.sin(this.t * 2) * 0.18;
      if (wet && !(q.dives && v.dive)) T[1] = q.gait === 'run' ? top - 0.35 : Math.max(T[1], top + 0.3);      // paddling on top
    }
    // the nose: something golden nearby, and off it goes ahead of you to show the way
    if (q.nose && !riding && !wet) { if ((this.sniff -= dt) <= 0) { this.sniff = 0.7; this.smell = this._smell(p); } } else this.smell = null;
    const s = this.smell;
    if (s && !(this.g.records.secrets || {})[s.id]) {
      const d = flat(s.p, p);
      if (d > 3) { const k = Math.min(5, d - 2) / d, x = p[0] + (s.p[0] - p[0]) * k, z = p[2] + (s.p[2] - p[2]) * k, h = {}; if (this.g.world.raycast(x, p[1] + 2.5, z, 0, -1, 0, 7, h)) T = [x, h.y, z]; }
      if ((this.woof -= dt) <= 0) { this.woof = d < 15 ? 2.2 : 4.5; this._say(q); }
      if (!this.told.has(s.id)) { this.told.add(s.id); this._toast(`${q.name} can smell something sweet, ${Math.round(d)} m away. Follow!`); }
    }
    const k = 1 - Math.exp(-(s ? 5 : 11) * dt), was = [P.p[0], P.p[1], P.p[2]];
    for (let i = 0; i < 3; i++) P.p[i] += (T[i] - P.p[i]) * k;
    const went = Math.hypot(P.p[0] - was[0], P.p[2] - was[2]) / dt;
    P.moving += (went - P.moving) * Math.min(1, dt * 8);
    const face = went > 0.6 ? Math.atan2(P.p[0] - was[0], P.p[2] - was[2]) : Math.atan2(p[0] - P.p[0], p[2] - P.p[2]);
    P.yaw += Math.atan2(Math.sin(face - P.yaw), Math.cos(face - P.yaw)) * Math.min(1, dt * 9);
    // a walker with nothing under its feet gets a balloon to hang from
    const h = this.hit || (this.hit = {});
    P.air = q.gait === 'run' && !(wet) && !this.g.world.raycast(P.p[0], P.p[1] + 0.4, P.p[2], 0, -1, 0, 4.5, h);
  }

  /** eye: the camera. p: where you are. */
  draw(eye, p) {
    const M = this.meshes; if (!M) return;
    const cur = this.pet, t = this.t; let hearts = 0, lift = 0;
    for (const q of this.homes) {
      const h = M[q.id];
      if (q === cur && this.me.id === q.id) {
        const P = this.me, sits = q.gait === 'run' && P.moving < 0.4;
        h.set(0, P.p[0], P.p[1], P.p[2], P.yaw, { rate: q.gait === 'run' ? Math.min(24, 7 + P.moving * 2.2) : q.gait === 'fly' ? (P.still > 1.4 ? 2 : 17) : 6, amp: q.gait === 'run' ? (sits ? 0.15 : 1) : q.gait === 'fly' && P.still > 1.4 ? 0.12 : 0.9, tint: q.id === 'biscuit' ? 0xd99a52 : 0xffffff });
        h.flush(1);
        if (P.air) { M.lift.set(0, P.p[0], P.p[1], P.p[2], 0, { rate: 2 }); lift = 1; }
        continue;
      }
      if (Math.hypot(eye.x - q.home[0], eye.y - q.home[1], eye.z - q.home[2]) > 150) { h.flush(0); continue; }
      const [x, y, z] = q.home, high = q.gait === 'fly' ? 1.4 + Math.sin(t * 2.2) * 0.25 : q.gait === 'hover' ? 1.1 + Math.sin(t * 3) * 0.1 : q.gait === 'float' ? 0.6 + Math.sin(t * 2) * 0.2 : 0;
      h.set(0, x, y + high, z, Math.atan2(p[0] - x, p[2] - z), { rate: q.gait === 'fly' ? 15 : 7, amp: q.gait === 'run' ? 0.15 : 0.8, tint: q.id === 'biscuit' ? 0xd99a52 : 0xffffff });
      h.flush(1);
      M.hearts.set(hearts, x, y + high + 1.15 + Math.sin(t * 2.6 + hearts) * 0.08, z, Math.atan2(eye.x - x, eye.z - z) + Math.sin(t * 2 + hearts) * 0.5, { scale: 1.1 }); hearts++;      // "I am looking for a friend"
    }
    M.hearts.flush(hearts); M.lift.flush(lift);
  }
  hide() { if (this.meshes) for (const h of Object.values(this.meshes)) h.flush(0); }
}

// ------------------------------------------------------------------ what they look like (all facing +Z, feet on y = 0)
function eyes(s, x, y, z, r, c = 0x1c1a22) { s.with({ part: PART.HEAD, c }, () => { for (const k of [-1, 1]) s.at(k * x, y, z, () => s.ball(r, r, r, 6, 5)); }); }
function dog() {
  const s = new Shape({ gloss: 0.15 });
  s.with({ slot: 1 }, () => s.body([[-0.3, 0.12, 0.26, 0.52], [0.22, 0.135, 0.25, 0.56]], { r: 0.09 }));
  s.with({ c: 0xf4ead6 }, () => s.at(0, 0.36, 0.2, () => s.ball(0.11, 0.12, 0.1, 8, 6)));
  s.with({ part: PART.HEAD, slot: 1 }, () => s.at(0, 0.68, 0.32, () => s.ball(0.15, 0.135, 0.14, 10, 8)));
  s.with({ part: PART.HEAD, c: 0xf4ead6 }, () => s.at(0, 0.63, 0.45, () => s.ball(0.075, 0.062, 0.09, 8, 6)));
  s.with({ part: PART.HEAD, c: 0x1c1a22 }, () => s.at(0, 0.66, 0.535, () => s.ball(0.03, 0.025, 0.022, 6, 5)));
  eyes(s, 0.065, 0.72, 0.445, 0.02);
  s.with({ part: PART.HEAD, c: 0x7a4a2a }, () => { for (const k of [-1, 1]) s.at(k * 0.15, 0.68, 0.3, { roll: k * 0.35 }, () => s.ball(0.04, 0.105, 0.065, 7, 6)); });
  s.with({ part: PART.HEAD, c: 0xf06a8a }, () => s.at(0, 0.575, 0.475, () => s.ball(0.025, 0.012, 0.045, 6, 4)));
  s.with({ c: 0xe0423a }, () => { s.at(0, 0.555, 0.27, () => s.ball(0.125, 0.045, 0.115, 10, 4)); s.tri([-0.08, 0.55, 0.36], [0.08, 0.55, 0.36], [0, 0.42, 0.37]); s.tri([0.08, 0.55, 0.362], [-0.08, 0.55, 0.362], [0, 0.42, 0.372]); });
  for (const [x, z, part] of [[-0.085, 0.17, PART.LEG_A], [0.085, 0.17, PART.LEG_B], [-0.085, -0.22, PART.LEG_B], [0.085, -0.22, PART.LEG_A]]) {
    s.with({ part, slot: 1 }, () => s.box(x - 0.035, 0.06, z - 0.035, x + 0.035, 0.32, z + 0.035));
    s.with({ part, c: 0xf4ead6 }, () => s.box(x - 0.042, 0, z - 0.038, x + 0.042, 0.065, z + 0.06));
  }
  s.with({ part: PART.TAIL, slot: 1 }, () => s.rod([0, 0.48, -0.29], [0, 0.72, -0.44], 0.032));
  s.with({ part: PART.TAIL, c: 0xf4ead6 }, () => s.at(0, 0.73, -0.445, () => s.ball(0.042, 0.042, 0.042, 6, 5)));
  return s;
}
function parrot() {
  const s = new Shape({ gloss: 0.35 });
  s.with({ c: 0x23b86a }, () => s.at(0, 0.17, 0, () => s.ball(0.095, 0.125, 0.11, 10, 7)));
  s.with({ c: 0xf6c22a }, () => s.at(0, 0.14, 0.055, () => s.ball(0.07, 0.085, 0.065, 8, 6)));
  s.with({ part: PART.HEAD, c: 0xe8412c }, () => s.at(0, 0.32, 0.03, () => s.ball(0.078, 0.078, 0.08, 9, 7)));
  s.with({ part: PART.HEAD, c: 0xf6c22a }, () => { s.at(0, 0.31, 0.115, () => s.ball(0.032, 0.034, 0.048, 7, 5)); s.plate([[-0.02, 0.385], [-0.06, 0.47], [0.01, 0.41], [0.03, 0.46], [0.04, 0.385]], 0.02); });
  eyes(s, 0.052, 0.34, 0.085, 0.016);
  for (const k of [-1, 1]) {
    s.with({ part: PART.WING, c: 0x2a7ae8 }, () => { s.tri([k * 0.07, 0.21, 0.06], [k * 0.34, 0.2, -0.03], [k * 0.07, 0.19, -0.09]); });
    s.with({ part: PART.WING, c: 0x23b86a }, () => { s.tri([k * 0.07, 0.213, 0.06], [k * 0.2, 0.212, 0.015], [k * 0.07, 0.195, -0.06]); });
  }
  s.with({ part: PART.TAIL, c: 0x2a7ae8 }, () => { s.tri([-0.04, 0.13, -0.08], [0.04, 0.13, -0.08], [0, 0.05, -0.34]); });
  s.with({ c: 0x6b5a4a }, () => { for (const x of [-0.035, 0.02]) s.box(x, 0, 0, x + 0.016, 0.07, 0.03); });
  return s;
}
function chick() {
  const s = new Shape({ gloss: 0.2 });
  s.with({ c: 0x8a93a8 }, () => s.at(0, 0.23, 0, () => s.ball(0.16, 0.2, 0.14, 11, 8)));
  s.with({ c: 0xeef0f6 }, () => s.at(0, 0.2, 0.065, () => s.ball(0.11, 0.15, 0.095, 10, 7)));
  s.with({ part: PART.HEAD, c: 0x2c2b36 }, () => s.at(0, 0.49, 0, () => s.ball(0.118, 0.112, 0.112, 10, 8)));
  s.with({ part: PART.HEAD, c: 0xf6f6f2 }, () => { for (const k of [-1, 1]) s.at(k * 0.05, 0.48, 0.07, () => s.ball(0.056, 0.062, 0.05, 8, 6)); });
  s.with({ part: PART.HEAD, c: 0xf29a2e }, () => s.at(0, 0.455, 0.125, () => s.ball(0.03, 0.022, 0.05, 6, 5)));
  eyes(s, 0.048, 0.5, 0.118, 0.018);
  for (const k of [-1, 1]) s.with({ part: PART.WING, c: 0x666f86 }, () => s.at(k * 0.17, 0.26, 0, { roll: k * 0.4 }, () => s.ball(0.028, 0.11, 0.06, 7, 5)));
  s.with({ part: PART.LEG_A, c: 0xf29a2e }, () => s.box(-0.11, 0, -0.02, -0.02, 0.04, 0.13)); s.with({ part: PART.LEG_B, c: 0xf29a2e }, () => s.box(0.02, 0, -0.02, 0.11, 0.04, 0.13));
  return s;
}
function robot() {
  const s = new Shape({ gloss: 0.6 });
  s.with({ c: 0x35c6c0 }, () => s.at(0, 0.3, 0, () => s.ball(0.19, 0.165, 0.165, 12, 9)));
  s.with({ c: 0x1c2440 }, () => s.at(0, 0.31, 0.11, () => s.ball(0.135, 0.095, 0.07, 10, 7)));
  eyes(s, 0.055, 0.32, 0.178, 0.028, 0xffe14a);
  s.with({ c: 0xf29a2e }, () => { for (const k of [-1, 1]) s.at(k * 0.2, 0.28, 0, () => s.ball(0.045, 0.07, 0.045, 7, 5)); });
  s.with({ c: 0x9aa3b8 }, () => s.rod([0, 0.45, 0], [0, 0.6, 0], 0.012));
  s.with({ part: PART.SPIN, c: 0xe0423a }, () => { s.plate([[-0.26, 0.6], [0.26, 0.6], [0.26, 0.612], [-0.26, 0.612]], 0.04); });
  s.with({ c: 0xff8c3a }, () => s.at(0, 0.1, 0, () => s.ball(0.05, 0.075, 0.05, 7, 5)));
  return s;
}
function octopus() {
  const s = new Shape({ gloss: 0.5 });
  s.with({ part: PART.PULSE, c: 0xb46ad8 }, () => s.at(0, 0.33, 0, () => s.ball(0.17, 0.19, 0.17, 12, 9)));
  s.with({ c: 0xf6f6f2 }, () => { for (const k of [-1, 1]) s.at(k * 0.07, 0.34, 0.14, () => s.ball(0.05, 0.058, 0.035, 8, 6)); });
  s.with({ c: 0x1c1a22 }, () => { for (const k of [-1, 1]) s.at(k * 0.068, 0.335, 0.172, () => s.ball(0.026, 0.032, 0.012, 6, 5)); });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.2, c = Math.cos(a), d = Math.sin(a);
    s.with({ part: PART.PULSE, c: i % 2 ? 0xa257c8 : 0xc47ae6 }, () => { s.rod([c * 0.09, 0.2, d * 0.09], [c * 0.19, 0.08, d * 0.19], 0.038); s.rod([c * 0.19, 0.08, d * 0.19], [c * 0.29, 0.07, d * 0.29], 0.024); });
  }
  return s;
}
function balloon() {
  const s = new Shape({ gloss: 0.7 });
  s.with({ c: 0xff4f6b }, () => s.at(0, 1.55, 0, () => s.ball(0.24, 0.29, 0.24, 12, 9)));
  s.with({ c: 0xf4efe4 }, () => s.rod([0, 0.62, 0], [0, 1.27, 0], 0.008));
  return s;
}
function heart() {
  const s = new Shape({ gloss: 0.5 });
  s.with({ c: 0xff5a7a }, () => {
    for (const k of [-1, 1]) s.at(k * 0.07, 0.07, 0, () => s.ball(0.092, 0.092, 0.05, 9, 7));
    s.tri([-0.155, 0.045, 0.03], [0.155, 0.045, 0.03], [0, -0.13, 0.03]); s.tri([0.155, 0.045, -0.03], [-0.155, 0.045, -0.03], [0, -0.13, -0.03]);
    s.tri([0.155, 0.045, 0.03], [-0.155, 0.045, 0.03], [0, -0.13, 0.03]); s.tri([-0.155, 0.045, -0.03], [0.155, 0.045, -0.03], [0, -0.13, -0.03]);
  });
  return s;
}
