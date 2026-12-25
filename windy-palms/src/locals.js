// The other skaters in town: the characters you are not playing. They ride written-down lines with the same physics as you,
// wait their turn, say a word now and then, and fall over if you run into them.
import { Group, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector3, Quaternion } from '../vendor/three.min.js';
import { Rider } from './core/rider.js';
import { STEP, emptyInput } from './core/physics.js';
import { SkaterView, LOOKS } from './skater/index.js';
import { Replay, blend } from './replay.js';
import { makeDecals, SHADOW } from './life/decals.js';
import { G } from './render/globals.js';
import { BOUNDS } from './world/layout.js';
import { LINES } from './world/lines.js';

const COUNT = 3, SHOW = 120, FAR = 170, IDLE = emptyInput();
/** go: setting off, fall: after a slam, bump: you ran into them, cheer: you landed something big. */
const TALK = {
  marz: { go: ['Race you down.', 'Watch this. Or do not. But watch this.'], fall: ['I meant to check the floor.', 'Loudest landing wins.'], bump: ['Rude. Effective, but rude.', 'I was using that space!'], cheer: ['Louder! Land it louder!', 'Okay. That was mean.'] },
  dot: { go: ['Last one down is a parked car!', 'Too slow!'], fall: ['Again! Again!', 'I bounced! Did you see?'], bump: ['Hey! Small people have right of way!', 'Do that again and I am telling Frank.'], cheer: ['Do it again do it again!', 'Teach me! No wait, I know it.'] },
  pete: { go: ['In 1987 this was all wood.', 'Hold my nachos.'], fall: ['My knees filed a complaint.', 'That one goes in the scrapbook.'], bump: ['That is a foul. Somewhere.', 'Watch the shins!'], cheer: ['Now that is league night stuff.', 'I am buying you a nacho. One.'] },
  echo: { go: ['...', 'Mm.'], fall: ['...ow.'], bump: ['...really?'], cheer: ['...nice.', '...huh.'] },
  abuela: { go: ['Eat something before you try this.', 'I have soup on. Quick lap.'], fall: ['The ground and I are old friends.', 'I have had worse at weddings.'], bump: ['I know where you live. I bring you soup.', 'Elbows in!'], cheer: ['That deserves seconds.', 'I taught you that.'] },
  frank: { go: ['The bun adds speed. Probably.', 'Mustard is aerodynamic.'], fall: ['Five second rule!', 'The bun took most of it.'], bump: ['No cutting the line!', 'You squashed my relish!'], cheer: ['That was extra large!', 'Put that on the menu.'] },
};

/** A soft patch of shade that lies on slopes. */
function patch() {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ name: 'local-shade', uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * .42, .015, position.z * .62, 1.); }', fragmentShader: 'uniform float uK; varying vec2 vQ; void main() { float d = length(vQ); gl_FragColor = vec4(.05, .03, .09, uK * (1. - smoothstep(.15, 1., d))); }' });
  const s = new Mesh(g, m); s.visible = false; s.renderOrder = 4; return s;
}

export class Locals {
  constructor(renderer, data, { look, count = COUNT } = {}) {
    this.r = renderer; this.w = data.world; this.group = new Group(); this.sun = makeDecals(count); renderer.scene?.add(this.group, this.sun.mesh); this.on = true; this.at = null; this.checkT = 0; this.calm = 8;
    /** Told about sounds {type:'local', what, p, k} and words {type:'talk', who, text}. */
    this.onEvent = () => {}; this.mine = look || LOOKS[0].id; this.list = LOOKS.filter((l) => l.id !== this.mine).slice(0, count).map((l, i) => this._make(l, i));
  }
  _make(look, i) {
    const rider = new Rider(this.w, { bounds: BOUNDS, goofy: i % 2 === 1 }), sk = rider.sk, body = new SkaterView({ actors: this.group }, this.w, { look: look.id }), shade = patch(); body.root.visible = false; this.group.add(shade);
    return { look, i, rider, sk, body, shade, prev: sk.snapshot({}), cur: sk.snapshot({}), view: sk.snapshot({}), rec: new Replay(sk, this.w, true), state: 'gone', t: 0, wait: 0, pause: 0, line: null, last: null, hid: 0, grace: 0 };
  }
  /** You changed who you are: nobody meets themselves. */
  me(id) { this.mine = id; const l = this.list.find((q) => q.look.id === id); if (!l) return; l.look = LOOKS.find((q) => q.id !== id && !this.list.some((o) => o.look === q)); l.body.setLook(l.look.id); }
  enable(on) { this.on = on; if (!on) { for (const l of this.list) { this._leave(l); l.body.root.visible = l.shade.visible = false; } this.sun.flush(this.sun.at = 0); } this.at = null; }

  // ------------------------------------------------------------------ once per physics step
  step(me) {
    if (this.calm > 0) this.calm -= STEP;
    for (const l of this.list) {
      l.t += STEP; if (l.state !== 'gone') {
        const q = l.prev; l.prev = l.cur; l.cur = q; const { sk, rider } = l;
        if (l.state === 'wait') { sk.step(STEP, IDLE); sk.drain(); if (l.t > l.wait) { rider.start(l.line); l.state = 'ride'; l.t = 0; this._say(l, 'go', me); } }
        else if (l.state === 'down') { if (l.t > (sk.wet ? 2.2 : 2.8) && (l.body.settled() || l.t > 6)) { if (sk.wet) this._leave(l); else this._up(l); } }
        else { rider.step(); this._events(l, me); if (l.state === 'ride') { if (rider.lost > 9) rider.i = Math.max(rider.i, l.line.stop); if (rider.done) { l.state = 'rest'; l.t = 0; } } }
        sk.snapshot(l.cur); if (me && l.state !== 'gone' && l.state !== 'down') this._bump(l, me);
      }
      const n = l.rec.n; l.rec.record(); if (l.rec.n !== n) l.rec.ring[n % l.rec.ring.length].gone = l.state === 'gone';
    }
  }
  /** Back on their feet, where they came to lie if that is a fair place to stand. */
  _up(l) {
    const { sk, body } = l, f = body.focus, w = this.w; if (w.raycast(f[0], f[1] + 0.6, f[2], 0, -1, 0, 2, _h) && _h.ny > 0.9 && w.waterAt(f[0], f[2]) < _h.y && d2(f, sk.p) < 900) sk.respawn({ p: [f[0], _h.y, f[2]], yaw: Math.atan2(sk.f[0], sk.f[2]) }); else sk.respawn('here');
    sk.drain(); body.reset(); sk.snapshot(l.prev); l.rec.cut(); l.rider.i = Math.max(l.rider.i, l.line.stop); l.state = 'rest'; l.t = 0; l.grace = 3;
  }
  _events(l, me) {
    for (const e of l.sk.drain()) {
      l.rec.event(e); l.body.event(e, l.cur); const t = e.type;
      if (t === 'bail' || t === 'splash') { l.state = 'down'; l.t = 0; this._say(l, 'fall', me, 1.2); } else if (t === 'lost') { this._leave(l); return; }
      if (t === 'pop' || t === 'bail' || t === 'splash' || t === 'grindOn' || (t === 'land' && e.airTime > 0.25)) this.onEvent({ type: 'local', what: t, p: l.sk.p, k: e.speed || 3, surf: e.surf });
    }
  }
  /** You and a local want the same spot: the local loses. */
  _bump(l, me) {
    if (l.grace > 0) { l.grace -= STEP; return; } const p = l.sk.p, q = me.p, dx = p[0] - q[0], dz = p[2] - q[2]; if (me.mode === 'bail' || Math.abs(p[1] - q[1]) > 1.1 || dx * dx + dz * dz > 0.56) return; const v = l.sk.v, rel = Math.hypot(v[0] - me.v[0], v[2] - me.v[2]);
    if (rel < 3.2) { const d = Math.hypot(dx, dz) || 1; p[0] += dx / d * 0.012; p[2] += dz / d * 0.012; return; }
    for (const i of [0, 2]) v[i] = v[i] * 0.3 + me.v[i] * 0.85; v[1] = Math.max(v[1], 0) + 2.2; l.sk._bail('bump', rel); this._events(l, null); this.calm = 0; this._say(l, 'bump', me, 0.6);
  }
  /** One of them says something, if you are close enough to hear it and nobody has just spoken. */
  _say(l, kind, me, after = 0) {
    if (!me || this.calm > 0 || Math.hypot(l.sk.p[0] - me.p[0], l.sk.p[1] - me.p[1], l.sk.p[2] - me.p[2]) > (kind === 'cheer' ? 30 : 15)) return false; const T = TALK[l.look.id][kind]; l.nth = (l.nth || 0) + 1; this.calm = 16; this.onEvent({ type: 'talk', who: l.look.name, text: T[l.nth % T.length], after }); return true;
  }
  /** You landed something good. */
  cheer(me) { const l = this.list.filter((q) => q.state === 'wait' || q.state === 'rest' || q.state === 'ride').sort((a, b) => d2(a.sk.p, me.p) - d2(b.sk.p, me.p))[0]; if (l) { this.calm = Math.min(this.calm, 0); this._say(l, 'cheer', me); } }

  // ------------------------------------------------------------------ who rides what, a few times a second
  _leave(l, puff) { if (puff) this.r.particles?.burst('smoke', [l.sk.p[0], l.sk.p[1] + 0.7, l.sk.p[2]], [0, 0.8, 0], 12, { spread: 1.1, color: 0xf6f1e6 }); l.state = 'gone'; l.t = 0; l.pause = 0.8 + Math.random() * 3.5; }
  _seen(p, cam) {
    const e = cam.position, m = cam.matrixWorld.elements, dx = p[0] - e.x, dy = p[1] + 1 - e.y, dz = p[2] - e.z, d = Math.hypot(dx, dy, dz) || 1; return d < 110 && -(dx * m[8] + dy * m[9] + dz * m[10]) / d > 0.5 && !this.w.raycast(e.x, e.y, e.z, dx / d, dy / d, dz / d, d - 0.6, _h);
  }
  _direct(v, cam) {
    const jumped = !this.at || Math.sqrt(d2(this.at, v.p)) > 45; this.at = [...v.p]; if (jumped) { for (const l of this.list) { l.state = 'gone'; l.body.root.visible = l.shade.visible = false; } for (const l of this.list) this._cast(l, v, cam, true); return; }
    for (const l of this.list) {
      if (l.state === 'gone') { if (l.t > l.pause) this._cast(l, v, cam, false); continue; } const d = Math.sqrt(d2(l.sk.p, v.p));
      if (d > FAR) this._leave(l); else if (l.state === 'rest' && l.t > 5) { const seen = d < 90 && this._seen(l.sk.p, cam); if (!seen || l.t > 15) this._leave(l, seen); }
    }
  }
  /** Give a rider a line that passes near you. fresh: you have only just arrived, so they may already be there. */
  _cast(l, v, cam, fresh) {
    let best = null, top = 0; for (const L of LINES) {
      if (this.list.some((o) => o !== l && o.state !== 'gone' && (o.line === L || o.line.at === L.at && (o.state === 'wait' || o.t < 4)))) continue;
      const ds = Math.sqrt(d2(L.p, v.p)); let near = ds; for (const q of L.path) near = Math.min(near, Math.sqrt(d2(q, v.p))); if (near > 60 || (!fresh && (ds < 10 || ds < 70 && this._seen(L.p, cam)))) continue;
      const k = (0.5 + Math.random()) / (10 + near) * (L === l.last ? 0.1 : 1) * (fresh && l.i === 0 && ds < 8 ? 9 : 1); if (k > top) { top = k; best = L; }
    }
    if (!best) { l.t = 0; l.pause = 2; return; } const ds = Math.sqrt(d2(best.p, v.p)); l.line = l.last = best; l.rider.start(best); l.state = 'wait'; l.t = 0; l.wait = fresh && ds < 14 ? 2.4 + l.i * 3 : 0.6 + Math.random() * 2;
    if (fresh && ds >= 14) { l.state = 'ride'; for (let i = Math.floor(120 * (1.5 + Math.random() * 5)); i > 0 && l.state === 'ride'; i--) { l.rider.step(); for (const e of l.sk.drain()) if (e.type === 'bail' || e.type === 'splash' || e.type === 'lost') l.state = 'gone'; } l.t = l.rider.seconds; if (l.state === 'gone') return; }
    l.sk.snapshot(l.prev); l.sk.snapshot(l.cur); l.body.reset(); l.rec.cut();
  }

  // ------------------------------------------------------------------ once per picture
  /** k: how far between the last two steps we are. */
  update(dt, k, v, cam) {
    if (!this.on) return; if ((this.checkT -= dt) <= 0 || !this.at) { this.checkT = 0.3; this._direct(v, cam); } this.sun.at = 0;
    for (const l of this.list) { if (l.state !== 'gone') blend(l.view, l.prev, l.cur, k); this._draw(l, l.view, dt, cam, l.state === 'gone'); } this.sun.flush(this.sun.at);
  }
  _draw(l, v, dt, cam, gone) {
    const { body, shade } = l, root = body.root, P = v.mode === 'bail' && body.focus[1] ? body.focus : v.p, e = cam.position, m = cam.matrixWorld.elements, dx = P[0] - e.x, dy = P[1] + 0.8 - e.y, dz = P[2] - e.z, d = Math.hypot(dx, dy, dz), front = -(dx * m[8] + dy * m[9] + dz * m[10]);
    const show = !gone && d < SHOW && (d < 5 || front > d * 0.35); root.visible = show; shade.visible = false; if (!show) { l.hid += dt; if (!gone && v.mode === 'bail' && d < 200) body.update(dt, v); return; }
    if (l.hid > 0.4 && v.mode !== 'bail') body.reset(); l.hid = 0; body.update(dt, v); if (d > 70 || !this.w.raycast(P[0], P[1] + 0.4, P[2], 0, -1, 0, 14, _h)) return; const h = Math.max(0, P[1] - _h.y);
    if (_h.ny > 0.985) { const s = G.uSunDir.value, q = h / Math.max(0.3, s.y), low = v.mode === 'bail'; this.sun.put(P[0] - s.x * q, _h.y, P[2] - s.z * q, Math.atan2(v.f[0], v.f[2]), low ? 0.4 : 0.17, low ? 0.4 : 0.36, low ? 0.3 : 1.6, SHADOW); }
    else { shade.visible = true; shade.material.uniforms.uK.value = 0.55 / (1 + h * 0.8); shade.position.set(P[0], _h.y, P[2]); shade.quaternion.setFromUnitVectors(UP, _n.set(_h.nx, _h.ny, _h.nz)).multiply(_q.setFromAxisAngle(UP, Math.atan2(v.f[0], v.f[2]))); shade.scale.setScalar(1 + h * 0.15); }
  }

  // ------------------------------------------------------------------ instant replay: they were there too
  startReplay() { for (const l of this.list) l.rec.start({ reset: () => l.body.reset(), event: (e, v) => l.body.event(e, v) }); }
  replaySet(o) { const { cam, ...rest } = o; void cam; for (const l of this.list) l.rec.set(rest); }
  drawReplay(dt, cam) { if (!this.on) return; this.sun.at = 0; for (const l of this.list) { const s = l.rec.state, v = l.rec.update(dt); this._draw(l, v, s.playing ? dt * s.speed : 0, cam, v.gone); } this.sun.flush(this.sun.at); }
  stopReplay() { for (const l of this.list) l.body.reset(); }
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, _h = {}, UP = new Vector3(0, 1, 0), _n = new Vector3(), _q = new Quaternion();
