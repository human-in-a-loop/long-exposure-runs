// Fishing. A pole waits on every skyscraper roof and at every shack on the Long Walk; take one, stand at the water (or sit in a boat), cast, wait for the
// float to go under and strike. No hook is ever shown going into anything: what you catch gets a look and goes back.
import { BufferGeometry, BufferAttribute, Line, LineBasicMaterial } from '../vendor/three.min.js';
import { Shape, shapeMaterial, Batch, CHROME, DARK } from './life/shape.js';
import { beyond } from './world/isle.js';
import { reachAt, reachCatch } from './world/reaches.js';
import { quatFromFrame, clamp01, lerp } from './core/math.js';

/** [name, kg from, kg to, odds by the shore, odds far out, which animal comes up, what to say about it] */
export const CATCHES = [
  ['Sardine', 0.1, 0.4, 26, 8, 'sardine', 'One of thousands. This one is yours.'], ['Clownfish', 0.2, 0.6, 16, 2, 'clown', 'Not laughing.'], ['Blue Tang', 0.3, 0.9, 16, 7, 'tang', 'Very blue about it.'], ['Angelfish', 0.4, 1.3, 12, 5, 'angel', 'Behaving, for now.'],
  ['Pufferfish', 0.5, 2.1, 8, 4, 'puffer', 'Extremely offended.'], ['Jellyfish', 0.3, 3, 7, 6, 'jelly', 'Mostly water. Mostly.'], ['Stingray', 8, 42, 3, 10, 'ray', 'Like reeling in a rug.'], ['Swordfish', 45, 190, 0.6, 8, 'sword', 'Mind the pointy end.'], ['Shark', 95, 420, 0.3, 4, 'shark', 'You did not reel it in. It came to see you.'],
  ['Old Boot', 0.6, 1.4, 6, 2, null, 'Size nine. No partner.'], ['Lost Skateboard', 2, 2.6, 3, 1, null, 'Still rolls.'], ['Message in a Bottle', 0.4, 0.5, 2, 3, null, 'It says: the squid knows a way down.'], ['Golden Flip-Flop', 0.2, 0.3, 0.3, 1, null, 'Legendary. Nobody knows why.'],
];
export function pick(far, r) {
  const k = clamp01((far - 25) / 220), odds = CATCHES.map((c) => lerp(c[3], c[4], k)); let q = r() * odds.reduce((a, b) => a + b, 0), i = 0; while (i < odds.length - 1 && (q -= odds[i]) > 0) i++;
  const [name, a, b, , , kind, say] = CATCHES[i]; return { name, kind, say, kg: Math.round(lerp(a, b, r() ** 1.8) * 10) / 10 };
}

function pole() {
  const s = new Shape({ gloss: 0.5 }); s.with({ c: 0xc9955c }, () => s.cyl(-0.28, 0.12, 0.028, 0.028, 7)); s.with({ c: 0x23495c, gloss: 0.8 }, () => { s.cyl(0.12, 1.1, 0.03, 0.02, 6, { caps: false }); s.cyl(1.1, 2.1, 0.02, 0.008, 5, { caps: false }); });
  s.with(CHROME, () => { s.at(0, 0.16, 0.05, { roll: Math.PI / 2 }, () => s.cyl(-0.035, 0.035, 0.05, 0.05, 9)); for (const y of [0.55, 1.1, 1.6, 2.08]) s.box(-0.004, y, 0.004, 0.004, y + 0.008, 0.035); }); s.with(DARK, () => s.cyl(-0.31, -0.28, 0.034, 0.034, 7)); return s;
}
/** A barrel on the roof with poles standing in it, and a float bigger than any fish would take seriously. */
function barrel() {
  const s = new Shape({ gloss: 0.25 }); s.with({ c: 0x9a6b45 }, () => s.cyl(0, 0.85, 0.4, 0.4, 10)); s.with(DARK, () => { for (const y of [0.14, 0.7]) s.cyl(y, y + 0.06, 0.42, 0.42, 10, { caps: false }); });
  for (let i = 0; i < 4; i++) s.at(Math.cos(i * 1.7) * 0.18, 0.85, Math.sin(i * 1.7) * 0.18, { yaw: i * 1.7, pitch: 0.13 }, () => { s.with({ c: 0x23495c, gloss: 0.8 }, () => s.cyl(0, 1.7 + i * 0.12, 0.022, 0.008, 5)); s.with({ c: 0xc9955c }, () => s.cyl(0, 0.3, 0.032, 0.032, 6)); });
  s.with({ c: 0xe8453c, gloss: 0.6, lamp: 6 }, () => s.at(0, 2.9, 0, () => s.ball(0.26, 0.26, 0.26, 10, 6))); s.with({ c: 0xfff4e2, lamp: 6 }, () => s.at(0, 3.1, 0, () => s.ball(0.2, 0.2, 0.2, 10, 5))); return s;
}
function float() { const s = new Shape({ gloss: 0.7 }); s.with({ c: 0xfff4e2 }, () => s.at(0, -0.04, 0, () => s.ball(0.11, 0.1, 0.11, 9, 5))); s.with({ c: 0xe8453c }, () => { s.at(0, 0.06, 0, () => s.ball(0.095, 0.08, 0.095, 9, 4)); s.cyl(0.1, 0.34, 0.014, 0.008, 5); }); return s; }

const HEAD = /* glsl */`in vec4 iPos, iTurn; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const BODY = /* glsl */`{ if (part.z > 5.5) vEmit = vDye.rgb * (.25 + .8 * uNight); transformed = turned(transformed * iPos.w) + iPos.xyz; objectNormal = turned(objectNormal); }`;
const make = (shape, name, max) => new Batch(shape.geometry(45), shapeMaterial({ name, head: HEAD, body: BODY, wrap: 0.3, rim: 0.4 }), max, { iPos: [4, 'f32'], iTurn: [4, 'f32'] });
const SEG = 18, _q = [0, 0, 0, 1], _h = {};
function put(B, j, x, y, z, up, fwd, size = 1) { const i = j * 4, D = B.data; quatFromFrame(_q, up, fwd); D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = size; for (let k = 0; k < 4; k++) D.iTurn[i + k] = _q[k]; }

export class Fishing {
  /** emit: told what happened, for sounds, words and splashes. */
  constructor(world, scene, pads, records, emit = () => {}, sealife = null) {
    this.w = world; this.records = records; this.emit = emit; this.sea = sealife; this.state = 'idle'; this.t = 0; this.spot = null; this.from = [0, 0, 0]; this.bob = [0, 0, 0]; this.seed = 12345; this.look = 0; this.near = false;
    /** Where the barrels stand: one to a roof with a pad. */
    this.stands = pads.map((q) => [q.p[0] + Math.max(0, q.r - 4.5), q.p[1], q.p[2] + 3.2]);
    this.barrels = make(barrel(), 'barrel', Math.max(1, this.stands.length)); this.rod = make(pole(), 'pole', 1); this.float = make(float(), 'float', 1);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array((SEG + 1) * 3), 3)); this.line = new Line(g, new LineBasicMaterial({ color: 0xf4efe2 })); this.line.frustumCulled = false; this.line.visible = false;
    scene?.add(this.barrels.mesh, this.rod.mesh, this.float.mesh, this.line);
    this.stands.forEach(([x, y, z], i) => put(this.barrels, i, x, y, z, [0, 1, 0], [0, 0, 1])); this.barrels.flush(this.stands.length);
  }
  _rand() { this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0; return this.seed / 4294967296; }
  /** Standing or sitting still enough to hold a pole? */
  _can(v) { if (!this.records.rod || v.speed > 1.4) return false; if (v.mode === 'ground') return v.up[1] > 0.9; if (v.mode !== 'foot' || v.swim || v.footAir > 0.1) return false; return !v.mount || v.kind === 'boat'; }
  /** Open water within a cast, ahead of us for choice. */
  _find(v) {
    const [x, y, z] = v.p, yaw = Math.atan2(v.f[0], v.f[2]);
    for (const a of [0.45, -0.45, 0, 1.1, -1.1, 2.1, -2.1, Math.PI]) for (const d of [8, 6, 10.5]) { const X = x + Math.sin(yaw + a) * d, Z = z + Math.cos(yaw + a) * d, wy = this.w.waterAt(X, Z); if (!(wy > -1e3) || y - wy > 9 || y - wy < -0.8) continue; if (this.w.raycast(X, Math.max(y, wy) + 1.5, Z, 0, -1, 0, Math.max(y, wy) + 1.5 - wy - 0.05, _h)) continue; return [X, wy, Z, yaw + a]; }
    return null;
  }
  /** What the button does now, or null when there is nothing to do. */
  get action() { return this.state === 'bite' ? 'strike' : this.state === 'wait' || this.state === 'cast' ? 'reel' : this.near ? 'cast' : null; }
  press(sk) {
    const a = this.action; if (!a) return null;
    if (a === 'cast') { const s = this.spot; this.state = 'cast'; this.t = 0; this.yaw = s[3]; this.from = [...sk.p]; this.bob = [s[0], s[1], s[2]]; if (sk.foot && !sk.foot.horse) { sk.f[0] = Math.sin(s[3]); sk.f[1] = 0; sk.f[2] = Math.cos(s[3]); } this.emit({ type: 'cast' }); }
    else if (a === 'reel') { this.state = 'idle'; this.emit({ type: 'reelIn' }); }
    else this._land(sk);
    return a;
  }
  _land(sk) {
    // out along the Long Walk each stretch has its own seafood
    const rand = () => this._rand(), here = reachAt(this.bob[0], this.bob[2], 140), got = here ? reachCatch(here, rand) : pick(Math.max(0, beyond(this.bob[0], this.bob[2])), rand), R = this.records; if (here) { R.reaches ||= {}; R.reaches[here.id] = (R.reaches[here.id] || 0) + 1; }
    R.catches ||= {}; got.first = !R.catches[got.name]; R.catches[got.name] = (R.catches[got.name] || 0) + 1; R.fish = (R.fish || 0) + 1; got.best = !R.bestFish || got.kg > R.bestFish.kg; if (got.best) R.bestFish = { name: got.name, kg: got.kg };
    this.state = 'idle'; if (got.kind) this.sea?.hoist(got.kind, this.bob, [sk.p[0], sk.p[1] + 1.4, sk.p[2]]); this.emit({ type: 'caught', ...got, p: [...this.bob] });
  }
  /** dt: game time, 0 while paused. v: the view being drawn. live: false in a replay or on the title. */
  update(dt, v, live = true) {
    // picking a pole up
    if (live && !this.records.rod && dt > 0 && (v.mode === 'foot' && !v.mount || v.mode === 'ground')) for (const [x, y, z] of this.stands) if ((v.p[0] - x) ** 2 + (v.p[2] - z) ** 2 < 4.6 && Math.abs(v.p[1] - y) < 1.5) { this.records.rod = 1; this.emit({ type: 'gotRod' }); break; }
    const can = live && this._can(v);
    if (this.state !== 'idle' && (!can || Math.hypot(v.p[0] - this.from[0], v.p[2] - this.from[2]) > 2)) { this.state = 'idle'; this.emit({ type: 'reelIn', lost: true }); }
    if ((this.look -= dt) <= 0) { this.look = 0.25; this.spot = can ? this._find(v) : null; } this.near = can && !!this.spot && this.state === 'idle';
    this.t += dt;
    if (this.state === 'cast' && this.t >= 0.6) { this.state = 'wait'; this.t = 0; this.wait = 2 + this._rand() * 5; this.emit({ type: 'plop', p: [...this.bob] }); }
    else if (this.state === 'wait' && this.t >= this.wait) { this.state = 'bite'; this.t = 0; this.emit({ type: 'bite', p: [...this.bob] }); }
    else if (this.state === 'bite' && this.t > 1.6) { this.state = 'wait'; this.t = 0; this.wait = 2 + this._rand() * 4; this.emit({ type: 'gotAway' }); }
    this._draw(v);
  }
  _draw(v) {
    const out = this.state !== 'idle';
    if (!out) { this.rod.flush(0); this.float.flush(0); this.line.visible = false; return; }
    const yaw = this.yaw, sn = Math.sin(yaw), cs = Math.cos(yaw), seat = v.mount ? 0.5 : 1, hx = v.p[0] + sn * 0.34 - cs * 0.16, hy = v.p[1] + seat * 0.62 + 0.36, hz = v.p[2] + cs * 0.34 + sn * 0.16;
    const swing = this.state === 'cast' ? clamp01(this.t / 0.35) : 1, lean = lerp(-0.7, this.state === 'bite' ? 0.4 + 0.16 * Math.sin(this.t * 30) : 0.72, swing), up = [sn * Math.sin(lean), Math.cos(lean), cs * Math.sin(lean)];
    put(this.rod, 0, hx, hy, hz, up, [-sn, 0.0001, -cs]); this.rod.flush(1);
    const tx = hx + up[0] * 2.1, ty = hy + up[1] * 2.1, tz = hz + up[2] * 2.1, k = this.state === 'cast' ? clamp01((this.t - 0.2) / 0.4) : 1;
    const bx = lerp(tx, this.bob[0], k), bz = lerp(tz, this.bob[2], k), by = lerp(ty, this.bob[1] + (this.state === 'bite' ? -0.14 - 0.1 * Math.sin(this.t * 18) : 0.02 + 0.025 * Math.sin(this.t * 3)), k) + Math.sin(k * Math.PI) * 1.8;
    put(this.float, 0, bx, by, bz, [0, 1, 0], [sn, 0, cs], 2.3); this.float.flush(1);
    const P = this.line.geometry.attributes.position, A = P.array, sag = this.state === 'bite' ? 0.05 : 0.5 * k;
    for (let i = 0; i <= SEG; i++) { const q = i / SEG; A[i * 3] = lerp(tx, bx, q); A[i * 3 + 1] = lerp(ty, by + 0.2, q) - Math.sin(q * Math.PI) * sag; A[i * 3 + 2] = lerp(tz, bz, q); } P.needsUpdate = true; this.line.visible = true;
  }
}
